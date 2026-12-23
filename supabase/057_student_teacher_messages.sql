-- Tin nhắn hai chiều giữa học sinh và giáo viên đang dạy lớp của học sinh.
-- Mỗi cuộc trò chuyện = (học sinh, giáo viên). Server (service role) kiểm tra quan hệ lớp học
-- trước khi đọc/ghi; người dùng đăng nhập chỉ được SELECT tin của chính mình (để nhận Realtime).
-- Đính kèm: ảnh JPG/PNG/WEBP/GIF, PDF, TXT, ghi âm WEBM/OGG/M4A/WAV, tối đa 5 MB, bucket riêng tư.
create table if not exists public.student_teacher_messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users(id) on delete cascade,
  teacher_id uuid not null references public.users(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  body text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  read_at timestamptz,
  attachment_path text,
  attachment_name text,
  attachment_type text,
  attachment_size integer,
  constraint student_teacher_messages_sender_check check (sender_id = student_id or sender_id = teacher_id),
  constraint student_teacher_messages_distinct_check check (student_id <> teacher_id),
  constraint student_teacher_messages_body_check check (char_length(btrim(body)) between 0 and 2000),
  constraint student_teacher_messages_body_or_attachment_check
    check (char_length(btrim(body)) > 0 or attachment_path is not null),
  constraint student_teacher_messages_attachment_fields_check
    check (
      (attachment_path is null and attachment_name is null and attachment_type is null and attachment_size is null)
      or (
        attachment_path is not null
        and attachment_name is not null
        and attachment_type is not null
        and attachment_type in (
          'image/jpeg', 'image/png', 'image/webp', 'image/gif',
          'application/pdf', 'text/plain',
          'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'
        )
        and attachment_size is not null
        and attachment_size between 1 and 5242880
      )
    )
);

create index if not exists student_teacher_messages_thread_idx
  on public.student_teacher_messages (student_id, teacher_id, created_at desc);

create index if not exists student_teacher_messages_teacher_idx
  on public.student_teacher_messages (teacher_id, created_at desc);

create index if not exists student_teacher_messages_unread_idx
  on public.student_teacher_messages (student_id, teacher_id)
  where read_at is null;

alter table public.student_teacher_messages enable row level security;
revoke all on public.student_teacher_messages from public, anon, authenticated;
grant select on public.student_teacher_messages to authenticated;
grant all on public.student_teacher_messages to service_role;

-- Chỉ học sinh hoặc giáo viên trong cuộc trò chuyện đọc được, và chỉ khi giáo viên
-- vẫn đang dạy (người được phân công hoặc người tạo) một lớp có học sinh đó.
drop policy if exists "Class student and teacher can read their messages" on public.student_teacher_messages;
create policy "Class student and teacher can read their messages"
  on public.student_teacher_messages for select
  using (
    (auth.uid() = student_id or auth.uid() = teacher_id)
    and exists (
      select 1
      from public.class_members
      join public.classes on classes.id = class_members.class_id
      where class_members.student_id = student_teacher_messages.student_id
        and (classes.assigned_teacher_id = student_teacher_messages.teacher_id
          or classes.created_by = student_teacher_messages.teacher_id)
    )
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'student_teacher_messages'
    ) then
    alter publication supabase_realtime add table public.student_teacher_messages;
  end if;
end
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-teacher-chat-attachments',
  'student-teacher-chat-attachments',
  false,
  5242880,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain',
    'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
