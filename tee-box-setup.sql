-- Tee boxes played, marked on the scoring page (Dec 2026).
-- A tournament with a tee box challenge (t.teeMix: "1 Gold, 3 Red, 3 White, 2 Blue on each nine") can ask the
-- teams to mark the tee box they played on every hole. The picks live beside the event, never in `public`
-- (the hub rewrites `public` on every publish): golf_events.tee_picks = { "<unit>": { "<hole>": "<tee>" } },
-- unit = the team's key (T5) or 'solo:<player id>' for a player on their own.
-- golf_tee() is the one writer: anyone holding the group's ID, while scoring is open, and never more often
-- than the rule allows on that nine (or over the round).
-- Run after golf-setup.sql and wrap-setup.sql. Safe to run again.

alter table golf_events add column if not exists tee_picks jsonb not null default '{}'::jsonb;

create or replace function public.golf_event(p_slug text, p_tenant text default null)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select public || jsonb_build_object('id', id, 'tenant', tenant, 'wrap', wrap, 'teePicks', tee_picks) from golf_events
   where lower(slug) = lower(trim(p_slug)) and (p_tenant is null or tenant = p_tenant)
   order by updated_at desc limit 1;
$$;

create or replace function public.golf_tee(p_event text, p_code text, p_unit text, p_hole integer, p_tee text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e golf_events%rowtype; gid text; mix jsonb; tee text; lim int; lo int; hi int; mine jsonb; used int; ok boolean;
begin
  select * into e from golf_events where id = p_event for update;
  if not found then raise exception 'Unknown event'; end if;
  gid := e.codes ->> upper(trim(p_code));
  if gid is null then raise exception 'Unknown group ID'; end if;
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

revoke all on function public.golf_tee(text, text, text, integer, text) from public;
grant execute on function public.golf_tee(text, text, text, integer, text) to anon, authenticated, service_role;
