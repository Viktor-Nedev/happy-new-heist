-- Players are random numbers made by the game. Nobody can read or write these tables from outside:
-- everything goes through the function "heist", which replays each line before it is kept.
create table public.heist_players (
  id text primary key check (id ~ '^[0-9a-f]{16}$'),
  secret text not null,
  at timestamptz not null default now()
);
create table public.heist_runs (
  level text not null,
  live boolean not null,
  player text not null references public.heist_players (id) on delete cascade,
  stars smallint not null,
  loot smallint not null,
  steps smallint not null,
  line text not null,
  at timestamptz not null default now(),
  primary key (level, live, player)
);
create index heist_runs_order on public.heist_runs (level, live, stars desc, steps, at);
alter table public.heist_players enable row level security;
alter table public.heist_runs enable row level security;
revoke all on public.heist_players, public.heist_runs from anon, authenticated;

create function public.heist_place(p_level text, p_live boolean, p_player text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('rank', m.rank, 'of', m.n) from (
    select player, rank() over (order by stars desc, steps, at) as rank, count(*) over () as n
    from public.heist_runs where level = p_level and live = p_live) m
  where m.player = p_player
$$;

create function public.heist_submit(p_level text, p_live boolean, p_player text, p_secret text, p_stars int, p_loot int, p_steps int, p_line text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare kind boolean;
begin
  insert into public.heist_players (id, secret) values (p_player, p_secret) on conflict (id) do nothing;
  if not exists (select 1 from public.heist_players where id = p_player and secret = p_secret) then return null; end if;
  -- a live heist counts in both rankings
  foreach kind in array (case when p_live then array[false, true] else array[false] end) loop
    insert into public.heist_runs as r (level, live, player, stars, loot, steps, line) values (p_level, kind, p_player, p_stars, p_loot, p_steps, p_line)
    on conflict (level, live, player) do update set stars = excluded.stars, loot = excluded.loot, steps = excluded.steps, line = excluded.line, at = now()
    where (excluded.stars, -excluded.steps) > (r.stars, -r.steps);
  end loop;
  return public.heist_place(p_level, p_live, p_player);
end $$;

create function public.heist_top(p_level text, p_player text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('rows', coalesce((select jsonb_agg(jsonb_build_object('player', t.player, 'loot', t.loot, 'steps', t.steps) order by t.stars desc, t.steps, t.at)
    from (select * from public.heist_runs where level = p_level and not live order by stars desc, steps, at limit 7) t), '[]'::jsonb),
    'of', (select count(*) from public.heist_runs where level = p_level and not live))
    || coalesce(public.heist_place(p_level, false, p_player), '{}'::jsonb)
$$;

create function public.heist_watch(p_level text, p_player text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('line', line) from public.heist_runs where level = p_level and player = p_player and not live
$$;

create function public.heist_ping() returns jsonb
language sql stable security invoker set search_path = '' as $$ select jsonb_build_object('runs', count(*)) from public.heist_runs $$;

revoke all on function public.heist_place(text, boolean, text), public.heist_submit(text, boolean, text, text, int, int, int, text),
  public.heist_top(text, text), public.heist_watch(text, text), public.heist_ping() from public, anon, authenticated;
grant all on public.heist_players, public.heist_runs to service_role;
grant execute on function public.heist_place(text, boolean, text), public.heist_submit(text, boolean, text, text, int, int, int, text),
  public.heist_top(text, text), public.heist_watch(text, text), public.heist_ping() to service_role;
