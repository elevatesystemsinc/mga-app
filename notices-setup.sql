-- Flagstick — Notices: the communications hub under Membership (the owner, Dec 1, 2026: "a communications hub under membership…
-- allow any board member to send out notifications, whether it be via text message or email to the membership… a rich HTML
-- email, just like Outlook… go out using the notification template… sign off using a signature of the board member that sent it").
-- Run once in the Supabase SQL Editor after comms-setup.sql. Idempotent.
--
--   notices   one row per blast an organization sent: kind email | sms, the subject, the body as sent (HTML and text), who it went to
--             (the audience in words and the count), how many landed / failed, the sender's signature as it went out, who sent it.
--             RLS can_org: a board login sees its organization's notices, staff the club's.
--   bucket    `notices` (public): the pictures placed in an e-mail, under <tenant>/<org>/<id>.jpg — e-mail clients load them by URL.

create table if not exists public.notices (
  id          uuid primary key default gen_random_uuid(),
  tenant      text not null references public.tenants(slug) on delete cascade,
  org         text not null default 'club',
  kind        text not null default 'email',       -- email | sms
  subject     text not null default '',
  html        text,
  text        text,
  audience    jsonb,                                -- {kind, label, ids?}
  to_count    int not null default 0,
  sent        int not null default 0,
  failed      int not null default 0,
  errors      jsonb,
  signature   jsonb,                                -- {name, title, org, phone, email}
  sent_by     text,                                 -- the login's e-mail
  sent_name   text,
  created_at  timestamptz not null default now()
);
create index if not exists notices_tenant_org on public.notices (tenant, org, created_at desc);
alter table public.notices enable row level security;
drop policy if exists "notices: org" on public.notices;
create policy "notices: org" on public.notices for all to authenticated using (can_org(tenant, org)) with check (can_org(tenant, org));
grant select, insert, update, delete on public.notices to authenticated;

insert into storage.buckets (id, name, public) values ('notices', 'notices', true) on conflict (id) do nothing;
drop policy if exists "notices images" on storage.objects;
create policy "notices images" on storage.objects for all to authenticated
  using (bucket_id = 'notices' and can_tenant((storage.foldername(name))[1]))
  with check (bucket_id = 'notices' and can_tenant((storage.foldername(name))[1]));
drop policy if exists "notices images public" on storage.objects;
create policy "notices images public" on storage.objects for select to anon using (bucket_id = 'notices');
