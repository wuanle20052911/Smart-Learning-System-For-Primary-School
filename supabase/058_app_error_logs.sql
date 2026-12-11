-- Nhật ký lỗi người dùng gặp phải (lỗi server 5xx, lỗi kỹ thuật bị ẩn, lỗi giao diện bị sập).
-- Chỉ server (service_role) được ghi và đọc; admin xem qua API /api/admin/error-logs.
create table if not exists public.app_error_logs (
  id bigint generated always as identity primary key,
  source text not null default 'server' check (source in ('server', 'client')),
  status integer,
  method text not null default '',
  path text not null default '',
  user_id uuid references auth.users(id) on delete set null,
  user_name text not null default '',
  user_email text not null default '',
  user_role text not null default '',
  message text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists app_error_logs_created_at_idx
  on public.app_error_logs (created_at desc);

alter table public.app_error_logs enable row level security;
revoke all on public.app_error_logs from public, anon, authenticated;
grant select, insert on public.app_error_logs to service_role;
grant usage, select on sequence public.app_error_logs_id_seq to service_role;

notify pgrst, 'reload schema';
