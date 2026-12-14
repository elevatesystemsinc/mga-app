-- Flagstick — API keys entered in the software, never in Render / Supabase secrets (the owner, Dec 1, 2026: "all the email
-- integrations for Flagstick and for each MGA hub or club itself needs the ability to throw API keys into the software itself…
-- I also don't want to set up render variables for every single club whenever they onboard").
-- Run once in the Supabase SQL Editor after comms-setup.sql. Idempotent.
--
--   integrations   one row per scope / organization / provider:
--                    scope     'flagstick' = the house keys (Flagstick's own Resend and Twilio accounts), else a tenant slug
--                    org       'club', or an organization id (an association's own Microsoft 365 or Resend account)
--                    provider  'resend' (an API key) | 'twilio' (account SID + auth token) | 'm365' (the Azure app's client secret)
--                    data      the secret itself, jsonb — read by the Edge Functions only
--                    label     what the hub may show: "re_…ab12", "AC…1234", "secret ending 9f3Q"
--                    status    ok | failed — the last live check (Resend GET /domains, Twilio GET the account, a Microsoft token)
--   The table has NO policies: only the service role reads it. The Edge Function `integrations` (JWT) writes and checks it for
--   Flagstick admins (any scope), a club's staff (their tenant) and a board login (its organization's m365 / resend); the hub only
--   ever sees the masked label and the status it answers. `mail`, `sms` and `sms-inbound` resolve a key as: the organization's
--   own → the club's → Flagstick's row → the Edge Function secret (RESEND_API_KEY / TWILIO_*), so nothing need be set on the
--   functions once the house keys are entered in the portal.
--   sms_numbers.account_sid  the Twilio account that holds the number (a club's own, or Flagstick's), so a send and the inbound
--                            signature use the right credentials.

create table if not exists public.integrations (
  id          uuid primary key default gen_random_uuid(),
  scope       text not null,                       -- 'flagstick' | a tenant slug
  org         text not null default 'club',
  provider    text not null,                       -- resend | twilio | m365
  data        jsonb not null default '{}'::jsonb,  -- the secret(s)
  label       text not null default '',            -- masked, safe to show
  status      text not null default 'untested',    -- ok | failed | untested
  message     text not null default '',
  checked_at  timestamptz,
  updated_at  timestamptz not null default now(),
  updated_by  text,
  unique (scope, org, provider)
);
alter table public.integrations enable row level security;   -- no policies on purpose: the service role only
revoke all on public.integrations from public, anon, authenticated;

alter table public.sms_numbers add column if not exists account_sid text;
