-- Advance part of July Lopez's PACO score so she holds third place until she finishes.
-- The advance is a floor, not an additive bonus: actual game points replace it once they exceed 133.
create table if not exists paco_internal.score_advances (
 user_id uuid primary key,
 minimum_game_points integer not null check (minimum_game_points between 0 and 180),
 note text not null,
 created_at timestamptz not null default now()
);
revoke all on paco_internal.score_advances from public, anon, authenticated;
insert into paco_internal.score_advances(user_id,minimum_game_points,note)
values ('6398b217-9523-47dd-afad-2a4d61c50d79',133,'Anticipo temporal de puntuación PACO para asegurar el tercer puesto; se compensa automáticamente contra la puntuación real del juego.')
on conflict(user_id) do update
set minimum_game_points=excluded.minimum_game_points,note=excluded.note;

create or replace function paco_internal.final_ranking() returns table(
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
       +case when r.completed=3 and r.elapsed_ms is not null and f.best is not null
          then least(40,floor(40.0*f.best/greatest(r.elapsed_ms,1))::integer) else 0 end)::integer as game_score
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
     greatest(coalesce(b.game_score,0),coalesce(sa.minimum_game_points,0))::integer as game_score,
     coalesce(b.completed,0)::smallint as completed,coalesce(b.medals,0)::smallint as medals,
     coalesce(b.trophy,false) as trophy,coalesce(b.points,0)::smallint as points,
     b.elapsed_ms as ms,b.trophy_at,
     coalesce(p.user_id=(select user_id from first_winner),false) as first_finisher,
     coalesce(p.user_id=a.uid,false) as is_me,p.user_id is not null as account_linked
   from people p cross join permitted a
   left join best_run b on b.user_id=p.user_id
   left join paco_internal.score_advances sa on sa.user_id=p.user_id
 ), ordered as (
   select rank() over(order by t.base+t.game_score desc,
                    t.first_finisher desc,t.ms asc nulls last,t.trophy_at asc nulls last,
                    t.activities desc,t.completed desc,t.medals desc) as pos,t.*
   from totals t
 )
 select o.pos,o.name,o.activities,o.base,o.game_score,o.base+o.game_score,o.completed,o.medals,
        o.trophy,o.points,o.ms,o.first_finisher,o.is_me,o.account_linked
 from ordered o order by o.pos,o.name
$$;
