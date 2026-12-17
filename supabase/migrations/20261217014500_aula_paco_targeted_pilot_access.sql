create table if not exists public.aula_paco_pilot_access (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table public.aula_paco_pilot_access enable row level security;
revoke all on public.aula_paco_pilot_access from public, anon, authenticated;
grant select on public.aula_paco_pilot_access to authenticated;
grant select, insert, update, delete on public.aula_paco_pilot_access to service_role;
create policy "paco_pilot_read_own" on public.aula_paco_pilot_access
  for select to authenticated using ((select auth.uid()) = user_id);
