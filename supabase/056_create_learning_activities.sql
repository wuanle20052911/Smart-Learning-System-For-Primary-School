-- Nhật ký hoạt động học tập chung: mỗi việc học sinh làm (mở bài, làm quiz, nộp bài,
-- hoàn thành bài, chơi trò chơi, hỏi trợ lý AI) là một dòng. Quiz, bài nộp và hoàn thành
-- bài được trigger ghi tự động; xem bài, trò chơi và hỏi AI do server ghi.
create table if not exists public.learning_activities (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users(id) on delete cascade,
  activity_type text not null check (activity_type in (
    'lesson_view', 'lesson_complete', 'quiz_attempt', 'assignment_submit', 'game_play', 'ai_chat'
  )),
  lesson_id uuid references public.lessons(id) on delete set null,
  source_id uuid,
  title text not null default '' check (char_length(title) <= 300),
  duration_seconds integer check (duration_seconds between 0 and 14400),
  score numeric(6,2),
  total numeric(6,2),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists learning_activities_student_time_idx
  on public.learning_activities (student_id, created_at desc);

-- Một lượt quiz / bài nộp chỉ ghi một lần, kể cả khi chạy lại phần nạp dữ liệu cũ.
create unique index if not exists learning_activities_source_once
  on public.learning_activities (activity_type, source_id)
  where source_id is not null;

create unique index if not exists learning_activities_lesson_complete_once
  on public.learning_activities (student_id, lesson_id)
  where activity_type = 'lesson_complete';

alter table public.learning_activities enable row level security;
revoke all on table public.learning_activities from anon, authenticated;

create or replace function public.log_quiz_attempt_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.learning_activities
    (student_id, activity_type, lesson_id, source_id, title, score, total, metadata, created_at)
  values
    (new.student_id, 'quiz_attempt', new.lesson_id, new.id, left(new.title, 300), new.score, new.total,
     jsonb_build_object('chapter', new.chapter), new.created_at)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists quiz_attempts_log_activity on public.quiz_attempts;
create trigger quiz_attempts_log_activity
  after insert on public.quiz_attempts
  for each row execute function public.log_quiz_attempt_activity();

create or replace function public.log_assignment_submission_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.learning_activities
    (student_id, activity_type, source_id, title, duration_seconds, score, total, metadata, created_at)
  select
    new.student_id, 'assignment_submit', new.id, left(coalesce(assignment.title, 'Bài tập'), 300),
    least(14400, greatest(0, extract(epoch from (new.submitted_at - new.started_at))::integer)),
    new.correct_count, new.total_questions,
    jsonb_build_object('assignment_id', new.assignment_id, 'percent', new.score, 'attempt_number', new.attempt_number),
    new.submitted_at
  from (select 1) as one
  left join public.assignments as assignment on assignment.id = new.assignment_id
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists assignment_submissions_log_activity on public.assignment_submissions;
create trigger assignment_submissions_log_activity
  after insert on public.assignment_submissions
  for each row execute function public.log_assignment_submission_activity();

create or replace function public.log_lesson_completion_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.learning_activities (student_id, activity_type, lesson_id, title, created_at)
  select new.student_id, 'lesson_complete', new.lesson_id, left(coalesce(lesson.title, 'Bài học'), 300), new.completed_at
  from (select 1) as one
  left join public.lessons as lesson on lesson.id = new.lesson_id
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists student_lesson_completions_log_activity on public.student_lesson_completions;
create trigger student_lesson_completions_log_activity
  after insert on public.student_lesson_completions
  for each row execute function public.log_lesson_completion_activity();

revoke all on function public.log_quiz_attempt_activity() from public;
revoke all on function public.log_assignment_submission_activity() from public;
revoke all on function public.log_lesson_completion_activity() from public;

-- Nạp dữ liệu đã có để nhật ký không bắt đầu trống.
insert into public.learning_activities
  (student_id, activity_type, lesson_id, source_id, title, score, total, metadata, created_at)
select student_id, 'quiz_attempt', lesson_id, id, left(title, 300), score, total,
  jsonb_build_object('chapter', chapter), created_at
from public.quiz_attempts
on conflict do nothing;

insert into public.learning_activities
  (student_id, activity_type, source_id, title, duration_seconds, score, total, metadata, created_at)
select submission.student_id, 'assignment_submit', submission.id, left(coalesce(assignment.title, 'Bài tập'), 300),
  least(14400, greatest(0, extract(epoch from (submission.submitted_at - submission.started_at))::integer)),
  submission.correct_count, submission.total_questions,
  jsonb_build_object('assignment_id', submission.assignment_id, 'percent', submission.score, 'attempt_number', submission.attempt_number),
  submission.submitted_at
from public.assignment_submissions as submission
left join public.assignments as assignment on assignment.id = submission.assignment_id
on conflict do nothing;

insert into public.learning_activities (student_id, activity_type, lesson_id, title, created_at)
select completion.student_id, 'lesson_complete', completion.lesson_id, left(coalesce(lesson.title, 'Bài học'), 300), completion.completed_at
from public.student_lesson_completions as completion
left join public.lessons as lesson on lesson.id = completion.lesson_id
on conflict do nothing;
