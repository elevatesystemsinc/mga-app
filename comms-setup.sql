-- Flagstick — Communications: e-mail per club and organization with a consent for the club's domain, and text messaging
-- through Twilio from the Flagstick house number or a club's own toll-free number. Run once in the Supabase SQL Editor
-- after mail-setup.sql and flagstick-office-setup.sql. Idempotent.
--
--   mail_settings  gains `mode` (where an organization sends from: 'flagstick' = Flagstick's house address, 'club' = the
--                  club's domain — only while the club's own row says `share_domain` —, 'own' = its own domain through
--                  Flagstick's mailer or its own Microsoft 365) and the Resend domain the organization verified
--                  (`domain`, `domain_id`, `domain_status`, `dns`). The house address is fs_settings key 'mail'.
--   sms_numbers    the numbers: tenant null = Flagstick's house number, else a club's own; Twilio's sid; the toll-free
--                  verification (unverified | pending | verified | rejected) and what was submitted
--   sms_consent    one row per club per phone: in | out, who it is, how it was collected (portal, staff, registration, keyword)
--   sms_messages   every text in or out: the club and organization it belongs to, the person, the thread (`reply_to`),
--                  delivery status, the provider's id and raw payload; tenant null = unrouted, in Flagstick's inbox
-- The Edge Function `sms` sends, buys and verifies numbers and records consent; `sms-inbound` is Twilio's webhook
-- (keywords, routing); both run as the service role. The hub and the portal only read these tables.

alter table public.mail_settings add column if not exists mode          text not null default 'flagstick';   -- flagstick | club | own
alter table public.mail_settings add column if not exists share_domain  boolean not null default false;      -- the club's row: organizations may send from its domain
alter table public.mail_settings add column if not exists domain        text;
alter table public.mail_settings add column if not exists domain_id     text;
alter table public.mail_settings add column if not exists domain_status text;                                -- pending | verified | failed
alter table public.mail_settings add column if not exists dns           jsonb;                               -- the records Resend asks for
-- rows from before the modes: a sender of its own was 'own'
update public.mail_settings set mode = 'own' where mode = 'flagstick' and (coalesce(from_email, '') <> '' or provider = 'm365');

create table if not exists public.sms_numbers (
  id               uuid primary key default gen_random_uuid(),
  tenant           text references public.tenants(slug) on delete cascade,   -- null = the Flagstick house number
  number           text not null unique,                                      -- E.164
  sid              text,                                                      -- Twilio IncomingPhoneNumber sid
  kind             text not null default 'tollfree',
  status           text not null default 'unverified',                        -- unverified | pending | verified | rejected
  verification_sid text,
  verification     jsonb,                                                     -- what was submitted, and Twilio's last answer
  note             text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
alter table public.sms_numbers enable row level security;
drop policy if exists "numbers: read" on public.sms_numbers;
drop policy if exists "numbers: admin" on public.sms_numbers;
create policy "numbers: read"  on public.sms_numbers for select to authenticated using (tenant is null or can_tenant(tenant));
create policy "numbers: admin" on public.sms_numbers for all to authenticated using (is_flagstick_admin()) with check (is_flagstick_admin());

create table if not exists public.sms_consent (
  id         uuid primary key default gen_random_uuid(),
  tenant     text not null references public.tenants(slug) on delete cascade,
  phone      text not null,                      -- E.164
  person_id  text,
  status     text not null default 'in',         -- in | out
  source     text not null default '',           -- portal | staff | registration | keyword
  org        text,                               -- the organization that collected it
  at         timestamptz not null default now(),
  unique (tenant, phone)
);
alter table public.sms_consent enable row level security;
drop policy if exists "consent: tenant" on public.sms_consent;
create policy "consent: tenant" on public.sms_consent for all to authenticated using (can_tenant(tenant)) with check (can_tenant(tenant));

create table if not exists public.sms_messages (
  id           uuid primary key default gen_random_uuid(),
  tenant       text,                             -- null = unrouted (Flagstick's inbox)
  org          text,
  person_id    text,
  dir          text not null,                    -- in | out
  from_n       text not null,
  to_n         text not null,
  body         text not null default '',
  media        jsonb,
  status       text not null default 'queued',   -- queued | sent | delivered | failed | received
  provider_sid text,
  reply_to     uuid,
  template     text,
  by           text,                             -- who sent it (a login's e-mail)
  read_at      timestamptz,
  raw          jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists sms_messages_tenant_org on public.sms_messages (tenant, org, created_at desc);
create index if not exists sms_messages_to on public.sms_messages (to_n, created_at desc);
create index if not exists sms_messages_from on public.sms_messages (from_n, created_at desc);
alter table public.sms_messages enable row level security;
drop policy if exists "messages: read" on public.sms_messages;
drop policy if exists "messages: mark" on public.sms_messages;
create policy "messages: read" on public.sms_messages for select to authenticated
  using ((tenant is null and is_flagstick_admin()) or (tenant is not null and can_org(tenant, coalesce(org, 'club'))));
create policy "messages: mark" on public.sms_messages for update to authenticated
  using ((tenant is null and is_flagstick_admin()) or (tenant is not null and can_org(tenant, coalesce(org, 'club'))))
  with check ((tenant is null and is_flagstick_admin()) or (tenant is not null and can_org(tenant, coalesce(org, 'club'))));
grant select, insert, update, delete on public.sms_numbers, public.sms_consent, public.sms_messages to authenticated;

-- which clubs know a phone (the inbound webhook routes a reply on the house number with it): the club documents' directories
create or replace function public.sms_phone_lookup(p_digits text)
returns table (tenant text, person_id text, name text, club text)
language sql stable security definer set search_path = public as $$
  select m.tenant, p ->> 'id', trim(coalesce(p ->> 'first', '') || ' ' || coalesce(p ->> 'last', '')), m.data ->> 'name'
  from mga_hub m, jsonb_array_elements(coalesce(m.data -> 'members', '[]'::jsonb)) p
  where m.id = 'club' and m.tenant is not null
    and right(regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g'), 10) = right(p_digits, 10)
    and length(right(regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g'), 10)) = 10;
$$;
revoke all on function public.sms_phone_lookup(text) from public, anon, authenticated;

-- ---------- the house number, opened per club (Dec 10, 2026) ----------
-- sms_numbers.open_to (on the house row): the clubs whose staff and boards may write their own texts on Flagstick Golf's number, answer
-- replies and record a consent that is on file. Every other club sends Flagstick's fixed notices only. Flagstick sets it in the portal.
alter table public.sms_numbers add column if not exists open_to text[] not null default '{}';
-- where a consent came from, in words ("MGA membership sign-up form"), and who recorded it
alter table public.sms_consent add column if not exists note text;
alter table public.sms_consent add column if not exists by text;
