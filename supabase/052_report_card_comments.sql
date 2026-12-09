-- Nhận xét chung của giáo viên trên phiếu điểm học sinh.
-- Mỗi giáo viên có một nhận xét cho mỗi học sinh trong một lớp; sửa lại thì ghi đè.
create table if not exists public.report_card_comments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  teacher_id uuid not null references public.users(id) on delete cascade,
  strengths text not null default '' check (char_length(strengths) <= 1000),
  improvements text not null default '' check (char_length(improvements) <= 1000),
  parent_note text not null default '' check (char_length(parent_note) <= 1000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (class_id, student_id, teacher_id)
);

-- Chỉ backend (service role) đọc/ghi; quyền giáo viên với lớp được kiểm tra trong API.
alter table public.report_card_comments enable row level security;
revoke all on public.report_card_comments from public, anon, authenticated;
grant select, insert, update, delete on public.report_card_comments to service_role;
