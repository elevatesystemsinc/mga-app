-- Side games on the Ledger (Dec 19, 2026). Run after side-setup.sql and admin-links-setup.sql.
-- The hub snapshots each cart's side-game money onto the game so the season Ledger counts it. A signed-in login reads
-- golf_side directly; an admin link reads its own organization's rows through this function.
--   hub_key_side(key, events[])   the side-game rows of the key's organization, for the events asked for
create or replace function public.hub_key_side(p_key text, p_events text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('event_id', s.event_id, 'group_id', s.group_id, 'data', s.data, 'v', s.v)), '[]'::jsonb)
  from golf_side s join golf_events e on e.id = s.event_id
  where hub_key_org(p_key) is not null
    and e.public ->> 'org' = hub_key_org(p_key)
    and e.tenant is not distinct from hub_key_tenant(p_key)
    and s.event_id = any(p_events) and s.data is not null;
$$;
revoke all on function public.hub_key_side(text, text[]) from public;
grant execute on function public.hub_key_side(text, text[]) to anon, authenticated;
