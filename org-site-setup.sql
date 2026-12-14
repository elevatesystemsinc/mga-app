-- Flagstick — an organization's public website (the owner, Dec 1, 2026: "a web page for the MGA. You'll navigate to www.wcccmga.org.
-- Every organization and every club should have this option… the current board members… upload the bylaws and code of conduct and a
-- membership directory, as well as upcoming events, the year calendar… a new members registration link").
-- Run once in the Supabase SQL Editor. Idempotent.
--
--   org_sites        one row per organization (or the club itself) with a website: on / off, the extra host names that open it
--                    (www.wcccmga.org), and the page's copy as one document — the board (names and roles), the documents, the events,
--                    the year's calendar, the registration link; never an e-mail, GHIN or phone unless the board chose to show it.
--   site_get(tenant, org)   anon: the page's copy by address (<slug>.flagstickhub.com/<org>/site)
--   site_by_host(host)      anon: the page's copy by host name (www.wcccmga.org)
--   bucket `sites`          public: the uploaded documents (bylaws, code of conduct, the directory…) under <tenant>/<org>/<id>.<ext>

create table if not exists public.org_sites (
  tenant     text not null,
  org        text not null,
  status     text not null default 'off',    -- on | off
  hosts      jsonb not null default '[]'::jsonb,   -- ["www.wcccmga.org", "wcccmga.org"]
  doc        jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant, org)
);
create index if not exists org_sites_hosts on public.org_sites using gin (hosts);
alter table public.org_sites enable row level security;
drop policy if exists "board manages the website" on public.org_sites;
create policy "board manages the website" on public.org_sites for all to authenticated using (can_org(tenant, org)) with check (can_org(tenant, org));
grant select, insert, update, delete on public.org_sites to authenticated;

create or replace function public.site_get(p_tenant text, p_org text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tenant', s.tenant, 'org', s.org, 'status', s.status, 'doc', s.doc)
  from org_sites s where s.tenant = p_tenant and s.org = p_org;
$$;

-- the host name, with or without www., matched against each site's extra hosts
create or replace function public.site_by_host(p_host text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tenant', s.tenant, 'org', s.org, 'status', s.status, 'doc', s.doc)
  from org_sites s
  where s.hosts ? lower(split_part(coalesce(p_host, ''), ':', 1))
     or s.hosts ? regexp_replace(lower(split_part(coalesce(p_host, ''), ':', 1)), '^www\.', '')
     or s.hosts ? ('www.' || regexp_replace(lower(split_part(coalesce(p_host, ''), ':', 1)), '^www\.', ''))
  limit 1;
$$;
grant execute on function public.site_get(text, text) to anon, authenticated;
grant execute on function public.site_by_host(text) to anon, authenticated;

insert into storage.buckets (id, name, public) values ('sites', 'sites', true) on conflict (id) do nothing;
drop policy if exists "site documents" on storage.objects;
create policy "site documents" on storage.objects for all to authenticated
  using (bucket_id = 'sites' and can_org((storage.foldername(name))[1], (storage.foldername(name))[2]))
  with check (bucket_id = 'sites' and can_org((storage.foldername(name))[1], (storage.foldername(name))[2]));
drop policy if exists "site documents public" on storage.objects;
create policy "site documents public" on storage.objects for select to anon using (bucket_id = 'sites');
