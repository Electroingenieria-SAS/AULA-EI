-- New official campaign. Pilot and unrelated Aula records remain intact.
create table public.aula_paco_2026_runs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  run_id uuid not null,
  is_current boolean not null default true,
  revision bigint not null check (revision > 0),
  snapshot jsonb not null,
  started_at timestamptz,
  finished_at timestamptz,
  elapsed_ms bigint check (elapsed_ms >= 0),
  completed smallint not null default 0 check (completed between 0 and 3),
  medals smallint not null default 0 check (medals between 0 and 3),
  trophy boolean not null default false,
  points smallint not null default 0 check (points between 0 and 500),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id,run_id)
);
create unique index aula_paco_2026_current on public.aula_paco_2026_runs(user_id) where is_current;
create index aula_paco_2026_rank on public.aula_paco_2026_runs(elapsed_ms,finished_at) where finished_at is not null and completed=3;
alter table public.aula_paco_2026_runs enable row level security;
revoke all on public.aula_paco_2026_runs from public,anon,authenticated;
grant select on public.aula_paco_2026_runs to authenticated;
create policy paco_view_own_runs on public.aula_paco_2026_runs for select to authenticated using ((select auth.uid())=user_id);
create schema if not exists paco_internal;
revoke all on schema paco_internal from public,anon;
grant usage on schema paco_internal to authenticated;

create function paco_internal.save_run(p_snapshot jsonb,p_revision bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid:=auth.uid(); r jsonb:=p_snapshot->'run'; rid uuid;
  prev public.aula_paco_2026_runs%rowtype; had_prev boolean;
  n_completed integer:=0; n_medals integer:=0; n_points integer:=0; trophy_ok boolean;
  mission text; m jsonb; now_at timestamptz:=clock_timestamp(); start_at timestamptz; finish_at timestamptz; ms bigint; next_rev bigint;
begin
  if uid is null or not exists(select 1 from public.profiles where id=uid) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
  if p_snapshot is null or pg_column_size(p_snapshot)>160000 or p_snapshot->>'v' is distinct from '1'
    or r->'practice' is distinct from 'false'::jsonb or jsonb_typeof(r->'missions') is distinct from 'object'
    or jsonb_typeof(p_snapshot->'log') is distinct from 'object' or jsonb_typeof(p_snapshot->'office') is distinct from 'object'
    or length(coalesce(r->>'name','')) not between 1 and 80 then raise exception 'Partida oficial no válida'; end if;
  rid:=(r->>'id')::uuid;
  if rid is null then raise exception 'Identificador no válido'; end if;
  foreach mission in array array['library','workshop','office'] loop
    m:=r->'missions'->mission;
    if jsonb_typeof(m) is distinct from 'object' then raise exception 'Misión no válida'; end if;
    if jsonb_typeof(m->'end')='number' then
      if jsonb_typeof(m->'start') is distinct from 'number' or (m->>'end')::numeric < (m->>'start')::numeric then raise exception 'Tiempo de misión inválido'; end if;
      n_completed:=n_completed+1;
      if m->'claimed'='true'::jsonb then n_medals:=n_medals+1; end if;
    elsif m->'claimed'='true'::jsonb then raise exception 'Medalla sin misión'; end if;
  end loop;
  trophy_ok:=coalesce(r->'grandClaimed'='true'::jsonb,false);
  if trophy_ok and n_medals<>3 then raise exception 'Trofeo sin medallas'; end if;
  if n_completed=3 and jsonb_typeof(r->'finished') is distinct from 'number' then raise exception 'Falta cierre de partida'; end if;
  if n_completed>0 and jsonb_typeof(r->'started') is distinct from 'number' then raise exception 'Falta inicio de partida'; end if;
  if jsonb_typeof(r->'exploration'->'found')='array' then
    n_points:= (case when r->'exploration'->'found' ? 'campus-seal' then 80 else 0 end)
      +(case when r->'exploration'->'found' ? 'library-page' then 60 else 0 end)
      +(case when r->'exploration'->'found' ? 'workshop-token' then 80 else 0 end)
      +(case when r->'exploration'->'found' ? 'office-pin' then 80 else 0 end);
  end if;
  if coalesce(r->'exploration'->>'catches','') ~ '^[0-5]$' then n_points:=n_points+40*(r->'exploration'->>'catches')::integer; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,2026));
  select * into prev from public.aula_paco_2026_runs where user_id=uid and is_current for update;
  had_prev:=found;
  if coalesce(prev.revision,0)<>coalesce(p_revision,-1) then raise exception 'PACO_CONFLICT' using errcode='40001'; end if;
  next_rev:=coalesce(prev.revision,0)+1;
  if not had_prev or prev.run_id<>rid then
    if n_completed<>0 or n_medals<>0 or trophy_ok or exists(select 1 from public.aula_paco_2026_runs where user_id=uid and run_id=rid) then raise exception 'Una nueva partida debe comenzar desde cero'; end if;
    if had_prev then update public.aula_paco_2026_runs set is_current=false where user_id=uid and run_id=prev.run_id; end if;
    if jsonb_typeof(r->'started')='number' then start_at:=now_at; end if;
    insert into public.aula_paco_2026_runs(user_id,run_id,revision,snapshot,started_at,points) values(uid,rid,next_rev,p_snapshot,start_at,n_points);
  else
    if n_completed<prev.completed or n_completed>prev.completed+1 or n_medals<prev.medals or (prev.trophy and not trophy_ok) then raise exception 'Avance de misión no coherente'; end if;
    start_at:=prev.started_at;
    if start_at is null and jsonb_typeof(r->'started')='number' then start_at:=now_at; end if;
    finish_at:=prev.finished_at; ms:=prev.elapsed_ms;
    if n_completed=3 and finish_at is null then
      if start_at is null or prev.completed<>2 then raise exception 'Faltan misiones previas'; end if;
      finish_at:=now_at; ms:=greatest(0,(extract(epoch from (finish_at-start_at))*1000)::bigint);
    end if;
    update public.aula_paco_2026_runs set revision=next_rev,snapshot=p_snapshot,started_at=start_at,finished_at=finish_at,elapsed_ms=ms,completed=n_completed,medals=n_medals,trophy=trophy_ok,points=n_points,updated_at=now_at where user_id=uid and run_id=rid;
  end if;
  return next_rev;
end $$;
revoke all on function paco_internal.save_run(jsonb,bigint) from public,anon;
grant execute on function paco_internal.save_run(jsonb,bigint) to authenticated;
create function public.paco_2026_save(p_snapshot jsonb,p_revision bigint) returns bigint language sql security invoker set search_path='' as $$ select paco_internal.save_run(p_snapshot,p_revision) $$;
revoke all on function public.paco_2026_save(jsonb,bigint) from public,anon;
grant execute on function public.paco_2026_save(jsonb,bigint) to authenticated;

create function paco_internal.ranking(p_explore boolean) returns table("position" bigint,player_name text,ms bigint,points smallint,medals smallint,trophy boolean)
language sql stable security definer set search_path='' as $$
  with ranked_runs as (
    select r.*,row_number() over(partition by r.user_id order by case when p_explore then -r.points else 0 end,r.elapsed_ms,r.finished_at,r.run_id) as per_user
    from public.aula_paco_2026_runs r
    where auth.uid() is not null and exists(select 1 from public.profiles where id=auth.uid()) and r.completed=3 and r.finished_at is not null
  ), best as (
    select r.*,p.full_name from ranked_runs r join public.profiles p on p.id=r.user_id where r.per_user=1
  )
  select row_number() over(order by case when p_explore then -best.points else 0 end,best.elapsed_ms,best.finished_at,best.run_id),best.full_name::text,best.elapsed_ms,best.points,best.medals,best.trophy
  from best order by case when p_explore then -best.points else 0 end,best.elapsed_ms,best.finished_at,best.run_id limit 100
$$;
revoke all on function paco_internal.ranking(boolean) from public,anon;
grant execute on function paco_internal.ranking(boolean) to authenticated;
create function public.paco_2026_ranking(p_explore boolean default false) returns table("position" bigint,player_name text,ms bigint,points smallint,medals smallint,trophy boolean)
language sql stable security invoker set search_path='' as $$ select * from paco_internal.ranking(p_explore) $$;
revoke all on function public.paco_2026_ranking(boolean) from public,anon;
grant execute on function public.paco_2026_ranking(boolean) to authenticated;
