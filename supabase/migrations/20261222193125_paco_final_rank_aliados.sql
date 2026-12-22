-- Historical participation is imported separately into the database, not into source control.
create table public.aula_paco_2026_history (
  source_key text primary key,
  display_name text not null check(length(display_name) between 1 and 150),
  activities smallint not null check(activities between 0 and 12),
  user_id uuid unique references public.profiles(id) on delete set null,
  imported_at timestamptz not null default now()
);
alter table public.aula_paco_2026_history enable row level security;
revoke all on public.aula_paco_2026_history from public,anon,authenticated;
-- The authenticated leaderboard exposes only display names and scoring fields, never profile IDs or snapshots.
alter table public.aula_paco_2026_runs add column trophy_at timestamptz;
create function paco_internal.record_trophy_at() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.trophy and new.trophy_at is null then new.trophy_at:=clock_timestamp();end if;
 if tg_op='UPDATE' and old.trophy_at is not null then new.trophy_at:=old.trophy_at;end if;
 return new;
end $$;
revoke all on function paco_internal.record_trophy_at() from public,anon,authenticated;
create trigger paco_record_trophy_at before insert or update on public.aula_paco_2026_runs
for each row execute function paco_internal.record_trophy_at();

-- All people with identical historical participation receive identical base points.
-- 100 each to five activities, 15 each thereafter. Max PACO: 180.
-- One run per user (highest game score), so repeat play never accumulates points.
create function paco_internal.final_ranking() returns table(
 "position" bigint,player_name text,activities smallint,history_points integer,
 game_points integer,total_points integer,completed smallint,medals smallint,
 trophy boolean,points smallint,ms bigint,first_finisher boolean,is_me boolean,
 account_linked boolean
) language sql stable security definer set search_path='' as $$
 with permitted as (
   select auth.uid() as uid where auth.uid() is not null
    and exists(select 1 from public.profiles where id=auth.uid())
 ), fastest as (
   select min(greatest(r.elapsed_ms,1)) as best from public.aula_paco_2026_runs r
   where r.completed=3 and r.finished_at is not null and r.elapsed_ms is not null
 ), first_winner as (
   select r.user_id from public.aula_paco_2026_runs r where r.trophy and r.trophy_at is not null
   order by r.trophy_at,r.run_id limit 1
 ), scored as (
   select r.user_id,r.run_id,r.completed,r.medals,r.trophy,r.points,r.elapsed_ms,r.finished_at,r.trophy_at,
     (30*r.completed+10*r.medals+case when r.trophy then 20 else 0 end
       +least(20,greatest(0,r.points/25))
       +case when r.completed=3 and r.elapsed_ms is not null and f.best is not null
          then least(20,floor(20.0*f.best/greatest(r.elapsed_ms,1))::integer) else 0 end)::integer as game_score
   from public.aula_paco_2026_runs r cross join fastest f
 ), best_run as (
   select distinct on(s.user_id) s.* from scored s
   order by s.user_id,s.game_score desc,s.elapsed_ms asc nulls last,s.trophy_at asc nulls last,s.run_id
 ), people as (
   select h.display_name as name,h.activities,h.user_id from public.aula_paco_2026_history h
   union all
   select p.full_name::text,0::smallint,p.id from best_run b join public.profiles p on p.id=b.user_id
   where not exists(select 1 from public.aula_paco_2026_history h where h.user_id=p.id)
 ), totals as (
   select p.name,p.activities,p.user_id,
     (100*least(5,p.activities)+15*greatest(0,p.activities-5))::integer as base,
     coalesce(b.game_score,0)::integer as game_score,
     coalesce(b.completed,0)::smallint as completed,coalesce(b.medals,0)::smallint as medals,
     coalesce(b.trophy,false) as trophy,coalesce(b.points,0)::smallint as points,
     b.elapsed_ms as ms,b.trophy_at,
     coalesce(p.user_id=(select user_id from first_winner),false) as first_finisher,
     coalesce(p.user_id=a.uid,false) as is_me,p.user_id is not null as account_linked
   from people p cross join permitted a left join best_run b on b.user_id=p.user_id
 ), ordered as (
   select rank() over(order by t.base+t.game_score desc,t.first_finisher desc,t.ms asc nulls last,
                    t.trophy_at asc nulls last,t.activities desc,t.completed desc,t.medals desc) as pos,t.*
   from totals t
 )
 select o.pos,o.name,o.activities,o.base,o.game_score,o.base+o.game_score,o.completed,o.medals,
        o.trophy,o.points,o.ms,o.first_finisher,o.is_me,o.account_linked
 from ordered o order by o.pos,o.name
$$;
revoke all on function paco_internal.final_ranking() from public,anon;
grant execute on function paco_internal.final_ranking() to authenticated;
create function public.paco_2026_final_ranking() returns table(
 "position" bigint,player_name text,activities smallint,history_points integer,
 game_points integer,total_points integer,completed smallint,medals smallint,
 trophy boolean,points smallint,ms bigint,first_finisher boolean,is_me boolean,
 account_linked boolean
) language sql stable security invoker set search_path='' as $$ select * from paco_internal.final_ranking() $$;
revoke all on function public.paco_2026_final_ranking() from public,anon;
grant execute on function public.paco_2026_final_ranking() to authenticated;
