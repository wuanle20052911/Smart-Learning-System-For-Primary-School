-- Private two-way chat for each linked parent and student.
create table if not exists public.parent_student_messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users(id) on delete cascade,
  parent_id uuid not null references public.users(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now()),
  read_at timestamptz,
  check (sender_id = student_id or sender_id = parent_id),
  check (parent_id <> student_id)
);

create index if not exists parent_student_messages_thread_idx
  on public.parent_student_messages (student_id, parent_id, created_at desc);

create index if not exists parent_student_messages_parent_idx
  on public.parent_student_messages (parent_id, created_at desc);

create index if not exists parent_student_messages_unread_idx
  on public.parent_student_messages (student_id, parent_id)
  where read_at is null;

alter table public.parent_student_messages enable row level security;
revoke all on public.parent_student_messages from public, anon, authenticated;
grant select on public.parent_student_messages to authenticated;
grant all on public.parent_student_messages to service_role;

drop policy if exists "Linked family can read their messages" on public.parent_student_messages;
create policy "Linked family can read their messages"
  on public.parent_student_messages for select
  using (
    (auth.uid() = parent_id or auth.uid() = student_id)
    and exists (
      select 1
      from public.parent_student_links
      where parent_student_links.parent_id = parent_student_messages.parent_id
        and parent_student_links.student_id = parent_student_messages.student_id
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
        and tablename = 'parent_student_messages'
    ) then
    alter publication supabase_realtime add table public.parent_student_messages;
  end if;
end
$$;
