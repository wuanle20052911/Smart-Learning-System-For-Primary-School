alter table public.admin_audit_logs
  add column if not exists decision text not null default 'permitted';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'admin_audit_logs_decision_check'
      and conrelid = 'public.admin_audit_logs'::regclass
  ) then
    alter table public.admin_audit_logs
      add constraint admin_audit_logs_decision_check
      check (decision in ('permitted', 'denied'));
  end if;
end;
$$;

create index if not exists admin_audit_logs_decision_created_at_idx
  on public.admin_audit_logs (decision, created_at desc);

notify pgrst, 'reload schema';
