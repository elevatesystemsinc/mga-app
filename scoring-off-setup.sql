-- Live scoring is a switch (Dec 10, 2026). An event's public status: 'live' = on, 'final' = closed, anything else ('draft') = OFF.
-- While it is off the scoring page shows one sentence — "Live scoring is not active yet for this event." — and these functions
-- refuse whatever a phone sends: nobody joins a group, enters a score, marks a tee box, sets up a side game or wraps a game up.
-- Run after golf-setup.sql, wrap-setup.sql, side-setup.sql and tee-box-setup.sql. Safe to run again.

create or replace function public.golf_off(p jsonb) returns boolean
language sql immutable as $$ select coalesce(p ->> 'status', '') not in ('live', 'final') $$;

-- a group ID opens nothing while live scoring is off
create or replace function public.golf_join(p_slug text, p_code text, p_tenant text default null)
returns text language sql stable security definer set search_path to 'public' as $$
  select case when public.golf_off(e.public) then null else e.codes ->> upper(trim(p_code)) end from golf_events e
   where lower(slug) = lower(trim(p_slug)) and (p_tenant is null or tenant = p_tenant)
   order by updated_at desc limit 1;
$$;

create or replace function public.golf_submit(p_event text, p_code text, p_player text, p_hole integer, p_strokes integer)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare gid text; st text; tn text; closed boolean; ok boolean;
begin
  select codes ->> upper(trim(p_code)), public ->> 'status', tenant, coalesce(wrap ? 'closedAt', false) into gid, st, tn, closed from golf_events where id = p_event;
  if gid is null then raise exception 'Unknown group ID'; end if;
  if coalesce(st, '') not in ('live', 'final') then raise exception 'Live scoring is not active yet for this event'; end if;
  if st is distinct from 'live' or closed then raise exception 'Scoring is closed for this event'; end if;
  select exists (
    select 1 from golf_events e, jsonb_array_elements(e.public -> 'groups') g, jsonb_array_elements(g -> 'players') p
    where e.id = p_event and g ->> 'id' = gid and p ->> 'id' = p_player) into ok;
  if not ok then raise exception 'That player is not in this group'; end if;
  if p_hole < 1 or p_hole > 18 then raise exception 'Hole must be 1–18'; end if;
  if p_strokes is null then
    delete from golf_scores where event_id = p_event and player_id = p_player and hole = p_hole;
  else
    if p_strokes < 1 or p_strokes > 20 then raise exception 'Score must be 1–20'; end if;
    insert into golf_scores (event_id, player_id, hole, strokes, group_id, tenant, updated_at)
    values (p_event, p_player, p_hole, p_strokes, gid, tn, now())
    on conflict (event_id, player_id, hole) do update set strokes = excluded.strokes, group_id = excluded.group_id, tenant = excluded.tenant, updated_at = now();
  end if;
  return true;
end $$;

create or replace function public.golf_tee(p_event text, p_code text, p_unit text, p_hole integer, p_tee text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e golf_events%rowtype; gid text; mix jsonb; tee text; lim int; lo int; hi int; mine jsonb; used int; ok boolean;
begin
  select * into e from golf_events where id = p_event for update;
  if not found then raise exception 'Unknown event'; end if;
  gid := e.codes ->> upper(trim(p_code));
  if gid is null then raise exception 'Unknown group ID'; end if;
  if public.golf_off(e.public) then raise exception 'Live scoring is not active yet for this event'; end if;
  if e.public ->> 'status' is distinct from 'live' or coalesce(e.wrap ? 'closedAt', false) then raise exception 'Scoring is closed for this event'; end if;
  mix := e.public -> 'teeMix';
  if mix is null or jsonb_typeof(mix -> 'tees') is distinct from 'array' or (mix ->> 'track') is distinct from 'true' then
    raise exception 'Tee boxes are not tracked for this event'; end if;
  if p_hole is null or p_hole < 1 or p_hole > 18 then raise exception 'Hole must be 1–18'; end if;
  select exists (
    select 1 from jsonb_array_elements(e.public -> 'groups') g, jsonb_array_elements(g -> 'players') p
    where g ->> 'id' = gid and coalesce(nullif(p ->> 'team', ''), 'solo:' || (p ->> 'id')) = p_unit) into ok;
  if not ok then raise exception 'That team is not in this group'; end if;
  mine := coalesce(e.tee_picks -> p_unit, '{}'::jsonb);
  if p_tee is null or trim(p_tee) = '' then
    mine := mine - p_hole::text;
  else
    select x ->> 'name', (x ->> 'n')::int into tee, lim from jsonb_array_elements(mix -> 'tees') x
     where lower(x ->> 'name') = lower(trim(p_tee)) limit 1;
    if tee is null then raise exception 'That tee box is not part of this event'; end if;
    if coalesce(mix ->> 'per', 'nine') = 'round' then lo := 1; hi := 18; elsif p_hole <= 9 then lo := 1; hi := 9; else lo := 10; hi := 18; end if;
    select count(*) into used from jsonb_each_text(mine) k
     where k.key ~ '^[0-9]+$' and k.key::int between lo and hi and k.key::int <> p_hole and lower(k.value) = lower(tee);
    if used >= coalesce(lim, 0) then
      raise exception 'No % tee boxes left %', tee, case when lo = 1 and hi = 18 then 'in the round' when lo = 1 then 'on the front nine' else 'on the back nine' end;
    end if;
    mine := mine || jsonb_build_object(p_hole::text, tee);
  end if;
  update golf_events set tee_picks = coalesce(tee_picks, '{}'::jsonb) || jsonb_build_object(p_unit, mine) where id = p_event;
  return mine;
end $$;

create or replace function public.golf_side_put(p_event text, p_code text, p_data jsonb, p_rev integer)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare gid text; tn text; who text; cur int; nv int; pb jsonb;
begin
  who := upper(trim(p_code));
  select codes ->> who, tenant, public into gid, tn, pb from golf_events where id = p_event;
  if gid is null then raise exception 'Unknown group ID'; end if;
  if public.golf_off(pb) then raise exception 'Live scoring is not active yet for this event'; end if;
  if p_data is not null and pg_column_size(p_data) > 60000 then raise exception 'Too large'; end if;
  select v into cur from golf_side where event_id = p_event and group_id = gid for update;
  if coalesce(cur, 0) <> coalesce(p_rev, 0) then raise exception 'conflict'; end if;
  if p_data is null then
    delete from golf_side where event_id = p_event and group_id = gid;
    return jsonb_build_object('group', gid, 'data', null, 'v', 0);
  end if;
  nv := coalesce(cur, 0) + 1;
  insert into golf_side (event_id, group_id, tenant, data, v, by, updated_at) values (p_event, gid, coalesce(tn, 'wccc'), p_data, nv, who, now())
    on conflict (event_id, group_id) do update set data = excluded.data, v = excluded.v, by = excluded.by, updated_at = now();
  return jsonb_build_object('group', gid, 'data', p_data, 'v', nv);
end $$;

create or replace function public.golf_wrap(p_event text, p_code text, p_action text, p_data jsonb, p_rev integer)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e record; gid text; w jsonb; cur int; closed boolean; k text; who text;
begin
  select id, codes, public, wrap into e from golf_events where id = p_event for update;
  if e.id is null then raise exception 'Unknown event'; end if;
  who := upper(trim(p_code)); gid := e.codes ->> who;
  if gid is null then raise exception 'Unknown group ID'; end if;
  if public.golf_off(e.public) then raise exception 'Live scoring is not active yet for this event'; end if;
  w := coalesce(e.wrap, '{}'::jsonb); cur := coalesce((w ->> 'v')::int, 0);
  if cur <> coalesce(p_rev, -1) then raise exception 'conflict'; end if;
  if p_data is not null and pg_column_size(p_data) > 120000 then raise exception 'Too large'; end if;
  closed := (w ? 'closedAt') or (e.public ->> 'status') = 'final';
  if p_action = 'close' then
    if w ? 'closedAt' then raise exception 'conflict'; end if;
    w := w || jsonb_build_object('closedAt', now(), 'closedBy', who);
    update golf_events set public = public || '{"status":"final"}'::jsonb where id = p_event;
  elsif p_action in ('draw', 'callout') then
    if not closed then raise exception 'Close scoring first'; end if;
    k := p_data ->> 'comp'; if k is null or k = '' then raise exception 'Which competition?'; end if;
    if p_action = 'draw' then
      w := jsonb_set(w, '{draws}', coalesce(w -> 'draws', '{}'::jsonb) || jsonb_build_object(k, (p_data - 'comp') || jsonb_build_object('at', now(), 'by', who)));
    else
      w := jsonb_set(w, '{callouts}', coalesce(w -> 'callouts', '{}'::jsonb) || jsonb_build_object(k, jsonb_build_object('at', now(), 'by', who)));
    end if;
  elsif p_action = 'payouts' then
    if not closed then raise exception 'Close scoring first'; end if;
    if w ? 'payouts' then raise exception 'conflict'; end if;
    if p_data is null or jsonb_typeof(p_data -> 'comps') <> 'object' then raise exception 'Nothing to record'; end if;
    w := w || jsonb_build_object('payouts', p_data || jsonb_build_object('at', now(), 'by', who));
  else
    raise exception 'Unknown action';
  end if;
  w := w || jsonb_build_object('v', cur + 1);
  update golf_events set wrap = w, updated_at = now() where id = p_event;
  return w;
end $$;

grant execute on function public.golf_off(jsonb) to anon, authenticated, service_role;
