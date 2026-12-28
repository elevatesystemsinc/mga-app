-- Flagstick — the budget change log (Dec 11, 2026; the owner: "a logging feature for budget changes. We need to see the changes and who made them").
-- One row per change to a budget figure: a tournament's lines, its entry and skins fees, planned players, typed actuals and sponsors pledged;
-- an organization's own lines and dues; a fundraising event's goal, stream plans and expense lines. The hub writes the rows when a save lands
-- (src/budgetlog.js: the difference between the copy last saved and the copy just saved); the DATABASE stamps who and when, and nobody can
-- change or delete a row from the hub: there is no update or delete policy, and those rights are revoked.
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.budget_log (
  id uuid primary key default gen_random_uuid(),
  tenant text not null,
  org text not null,                       -- the organization's row id in mga_hub: club, mga, lga, a group id
  at timestamptz not null default now(),
  by_email text,                           -- the login that saved it (stamped by the trigger below, never taken from the browser)
  by_name text,                            -- the person behind the login as the directory names them, or "Admin link · <label>"
  year text,                               -- the season / year the change belongs to
  scope text not null default 'org',       -- tournament | event | org
  scope_id text, scope_name text,          -- the tournament or event
  line text,                               -- "Prizes", "Sponsor · Acme Bank", "Entry fee"
  what text,                               -- the figure: Budget, Actual, Per player, Quantity, Unit cost, Pledged, Name…
  action text not null default 'change',   -- change | add | remove
  old_v text, new_v text,
  money boolean not null default false,    -- old_v / new_v are dollar amounts
  rev int                                  -- the document revision that carried the change
);
create index if not exists budget_log_org on public.budget_log (tenant, org, at desc);

alter table public.budget_log enable row level security;
drop policy if exists "budget log: read" on public.budget_log;
create policy "budget log: read" on public.budget_log for select to authenticated using (public.can_org(tenant, org));
drop policy if exists "budget log: add" on public.budget_log;
create policy "budget log: add" on public.budget_log for insert to authenticated with check (public.can_org(tenant, org));
revoke all on public.budget_log from anon, authenticated;
grant select, insert on public.budget_log to authenticated;
grant select, insert, update, delete on public.budget_log to service_role;

-- who and when are the database's: the login's own e-mail and the server's clock, whatever the browser sent
create or replace function public.budget_log_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.by_email := lower(coalesce(auth.jwt() ->> 'email', ''));
    new.at := now();
  end if;
  return new;
end $$;
drop trigger if exists budget_log_stamp on public.budget_log;
create trigger budget_log_stamp before insert on public.budget_log for each row execute function public.budget_log_stamp();

-- an admin link (a small group's organizer, no login): the rows are written and read through the key, signed with the link's label
create or replace function public.hub_key_budget_log(p_key text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_org text; v_tn text; v_lab text; n int := 0; r jsonb;
begin
  v_org := hub_key_org(p_key); v_tn := hub_key_tenant(p_key);
  if v_org is null then raise exception 'invalid key' using errcode = '42501'; end if;
  select label into v_lab from hub_keys where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex') and revoked_at is null limit 1;
  for r in select value from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) limit 100 loop
    insert into budget_log (tenant, org, at, by_email, by_name, year, scope, scope_id, scope_name, line, what, action, old_v, new_v, money, rev)
    values (coalesce(v_tn, 'wccc'), v_org, now(), null, 'Admin link' || coalesce(' · ' || nullif(v_lab, ''), ''),
      left(r ->> 'year', 8), coalesce(nullif(left(r ->> 'scope', 20), ''), 'org'), left(r ->> 'scope_id', 80), left(r ->> 'scope_name', 200),
      left(r ->> 'line', 200), left(r ->> 'what', 60), coalesce(nullif(left(r ->> 'action', 12), ''), 'change'),
      left(r ->> 'old_v', 300), left(r ->> 'new_v', 300), coalesce((r ->> 'money')::boolean, false), nullif(r ->> 'rev', '')::int);
    n := n + 1;
  end loop;
  return n;
end $$;
create or replace function public.hub_key_budget_log_read(p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
  from (select * from budget_log b where b.org = hub_key_org(p_key) and b.tenant = coalesce(hub_key_tenant(p_key), 'wccc') order by b.at desc limit 500) x;
$$;
revoke all on function public.hub_key_budget_log(text, jsonb), public.hub_key_budget_log_read(text) from public;
grant execute on function public.hub_key_budget_log(text, jsonb), public.hub_key_budget_log_read(text) to anon, authenticated;
