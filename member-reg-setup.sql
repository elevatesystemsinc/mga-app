-- Flagstick — New member registration for an association (the owner, Dec 1, 2026: "a MGA New Member registration page… customizable from
-- the settings in the org… set the annual dues, force SMS opt in, send a band invite via text message and make them fill out all their
-- info. They can search when registering for MGA from the Club Roster to find their name… wccc.flagstickhub.com/mga/register").
-- Run once in the Supabase SQL Editor. Idempotent.
--
--   member_reg          one row per organization while registration is on: what the page shows — the dues, the wording, which fields are
--                       required, the roster as NAMES ONLY (id, first, last, whether a contact is on file, whether already a member).
--   member_reg_entries  one row per registration from the page, pending until the board approves or declines it in the hub.
--   mreg_get(tenant, org)                          anon: the page's copy
--   mreg_unlock(tenant, org, person, proof)        anon: a roster name + the e-mail or mobile on file → that person's details for editing;
--                                                  a wrong proof answers nothing (never a hint). The club document is read here, in SQL.
--   mreg_submit(tenant, org, person, proof, data)  anon: file a registration (the proof checked again for a roster person)

create table if not exists public.member_reg (
  tenant     text not null,
  org        text not null,
  status     text not null default 'open',   -- open | closed
  doc        jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant, org)
);
create table if not exists public.member_reg_entries (
  id         uuid primary key default gen_random_uuid(),
  tenant     text not null,
  org        text not null,
  person_id  text,                            -- the roster person (unlocked with their proof), or null for someone new
  data       jsonb not null,                  -- {first,last,email,phone,ghin,dob,address1,city,state,zip, agree, sms}
  status     text not null default 'pending', -- pending | approved | declined
  note       text,                            -- the board's reason on a decline
  at         timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text
);
create index if not exists member_reg_entries_org on public.member_reg_entries (tenant, org, status);
alter table public.member_reg enable row level security;
alter table public.member_reg_entries enable row level security;
drop policy if exists "board manages registration" on public.member_reg;
create policy "board manages registration" on public.member_reg for all to authenticated using (can_org(tenant, org)) with check (can_org(tenant, org));
drop policy if exists "board reads registrations" on public.member_reg_entries;
create policy "board reads registrations" on public.member_reg_entries for select to authenticated using (can_org(tenant, org));
drop policy if exists "board decides registrations" on public.member_reg_entries;
create policy "board decides registrations" on public.member_reg_entries for update to authenticated using (can_org(tenant, org)) with check (can_org(tenant, org));
drop policy if exists "board clears registrations" on public.member_reg_entries;
create policy "board clears registrations" on public.member_reg_entries for delete to authenticated using (can_org(tenant, org));
grant select, insert, update, delete on public.member_reg to authenticated;
grant select, update, delete on public.member_reg_entries to authenticated;   -- entries are only ever inserted through mreg_submit

create or replace function public.mreg_get(p_tenant text, p_org text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('status', r.status, 'doc', r.doc) from member_reg r where r.tenant = p_tenant and r.org = p_org;
$$;

-- does the proof match the person on file? the e-mail (any case) or the mobile's ten digits
create or replace function public.mreg_proof_ok(p jsonb, p_proof text) returns boolean
language sql immutable as $$
  select p_proof is not null and length(trim(p_proof)) >= 5 and (
    (coalesce(p ->> 'email', '') <> '' and lower(trim(p_proof)) = lower(p ->> 'email'))
    or (length(right(regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g'), 10)) = 10
        and right(regexp_replace(p_proof, '\D', '', 'g'), 10) = right(regexp_replace(p ->> 'phone', '\D', '', 'g'), 10)));
$$;

create or replace function public.mreg_unlock(p_tenant text, p_org text, p_person text, p_proof text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; club jsonb; p jsonb;
begin
  select status into r from member_reg where tenant = p_tenant and org = p_org;
  if r.status is null or r.status <> 'open' then raise exception 'closed'; end if;
  select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club';
  select x into p from jsonb_array_elements(coalesce(club -> 'members', '[]'::jsonb)) x where x ->> 'id' = p_person limit 1;
  if p is null then raise exception 'not on the roster'; end if;
  if not mreg_proof_ok(p, p_proof) then raise exception 'no match'; end if;
  return jsonb_build_object('id', p ->> 'id', 'first', p ->> 'first', 'last', p ->> 'last', 'email', p ->> 'email', 'phone', p ->> 'phone', 'ghin', p ->> 'ghin',
    'dob', p ->> 'dob', 'address1', p ->> 'address1', 'address2', p ->> 'address2', 'city', p ->> 'city', 'state', p ->> 'state', 'zip', p ->> 'zip', 'memberNo', p ->> 'memberNo');
end $$;

create or replace function public.mreg_submit(p_tenant text, p_org text, p_person text, p_proof text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; club jsonb; p jsonb; v_id uuid; v_email text;
begin
  select status, doc into r from member_reg where tenant = p_tenant and org = p_org;
  if r.status is null or r.status <> 'open' then raise exception 'closed'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 6000 then raise exception 'Nothing to send'; end if;
  if coalesce(p_data ->> 'first', '') = '' or coalesce(p_data ->> 'last', '') = '' or coalesce(p_data ->> 'email', '') = '' or coalesce(p_data ->> 'phone', '') = '' then raise exception 'Name, e-mail and mobile are needed'; end if;
  if coalesce((p_data ->> 'agree')::boolean, false) is not true then raise exception 'Agree to the dues'; end if;
  if coalesce((r.doc ->> 'sms')::boolean, false) and coalesce((p_data ->> 'sms')::boolean, false) is not true then raise exception 'Texts are needed'; end if;
  if p_person is not null and p_person <> '' then
    select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club';
    select x into p from jsonb_array_elements(coalesce(club -> 'members', '[]'::jsonb)) x where x ->> 'id' = p_person limit 1;
    if p is null or not mreg_proof_ok(p, p_proof) then raise exception 'no match'; end if;
    if exists (select 1 from member_reg_entries e where e.tenant = p_tenant and e.org = p_org and e.status = 'pending' and e.person_id = p_person) then raise exception 'already registered'; end if;
  end if;
  v_email := lower(p_data ->> 'email');
  if exists (select 1 from member_reg_entries e where e.tenant = p_tenant and e.org = p_org and e.status = 'pending' and lower(e.data ->> 'email') = v_email) then raise exception 'already registered'; end if;
  insert into member_reg_entries (tenant, org, person_id, data) values (p_tenant, p_org, nullif(p_person, ''), p_data) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

revoke all on function public.mreg_get(text, text), public.mreg_unlock(text, text, text, text), public.mreg_submit(text, text, text, text, jsonb), public.mreg_proof_ok(jsonb, text) from public;
grant execute on function public.mreg_get(text, text), public.mreg_unlock(text, text, text, text), public.mreg_submit(text, text, text, text, jsonb) to anon, authenticated;

-- The board approves: the member's details go onto the club directory here, in SQL — a board login may not change directory records
-- itself (scoped_people only adds), but these details came from the member and were confirmed with their contact on file.
-- Updates the roster record (person_id) or adds a new person; bumps the club document's _rev; marks the entry. Returns {person_id}.
create or replace function public.mreg_approve(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e record; cur jsonb; d jsonb; p jsonb; i int; v_pid text; members jsonb; em text;
begin
  select * into e from member_reg_entries where id = p_id;
  if e.id is null then raise exception 'No such registration'; end if;
  if not can_org(e.tenant, e.org) then raise exception 'not allowed' using errcode = '42501'; end if;
  if e.status <> 'pending' then raise exception 'Already decided'; end if;
  em := lower(coalesce(auth.jwt() ->> 'email', ''));
  select data into cur from mga_hub where tenant = e.tenant and id = 'club' for update;
  if cur is null then raise exception 'No club document'; end if;
  members := coalesce(cur -> 'members', '[]'::jsonb);
  d := jsonb_strip_nulls(jsonb_build_object('first', e.data ->> 'first', 'last', e.data ->> 'last', 'email', e.data ->> 'email', 'phone', e.data ->> 'phone',
         'ghin', nullif(e.data ->> 'ghin', ''), 'dob', nullif(e.data ->> 'dob', ''), 'address1', nullif(e.data ->> 'address1', ''), 'address2', nullif(e.data ->> 'address2', ''),
         'city', nullif(e.data ->> 'city', ''), 'state', nullif(e.data ->> 'state', ''), 'zip', nullif(e.data ->> 'zip', '')));
  v_pid := e.person_id;
  if v_pid is not null then
    select ord - 1 into i from jsonb_array_elements(members) with ordinality as t(x, ord) where x ->> 'id' = v_pid limit 1;
  end if;
  if v_pid is not null and i is not null then
    members := jsonb_set(members, array[i::text], (members -> i) || d);
  else
    v_pid := coalesce(nullif(v_pid, ''), 'r' || replace(gen_random_uuid()::text, '-', ''));
    members := members || jsonb_build_array(jsonb_build_object('id', v_pid, 'status', 'Active') || d);
  end if;
  update mga_hub set data = jsonb_set(jsonb_set(cur, '{members}', members), '{_rev}', to_jsonb(coalesce((cur ->> '_rev')::int, 0) + 1)), updated_at = now()
   where tenant = e.tenant and id = 'club';
  update member_reg_entries set status = 'approved', decided_at = now(), decided_by = em, person_id = v_pid where id = p_id;
  return jsonb_build_object('person_id', v_pid);
end $$;
revoke all on function public.mreg_approve(uuid) from public;
grant execute on function public.mreg_approve(uuid) to authenticated;
