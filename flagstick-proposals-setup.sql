-- Flagstick — proposals, the item library, bundles and promotions (Dec 8, 2026). Run once in the Supabase SQL Editor
-- after flagstick-office-setup.sql. Idempotent. Flagstick's own tables: row level security = is_flagstick_admin().
--
--   fs_catalog   the ITEM library: a platform area (kind 'module', no price — it is what a plan includes), set-up, a
--                service by the day or hour, a recurring add-on. `code` names it, `includes` is what the client reads,
--                `packages` are the hub packages it switches on, `term_prices` a list price per contract length.
--   fs_bundles   items sold together at a price: a plan (Club, Course, Nonprofit Plus…) lists its items and carries a
--                fixed price — per contract length in `term_prices` — or the sum of its items less `discount_pct`.
--   fs_promos    promotional pricing: a percentage off the subscription and / or the one-time lines, a rate card
--                (`prices`: {bundle or item code: {"12": n, "24": n, "36": n} | {"0": n}}), free or introductory months,
--                a price lock, an early opt-out, what the client receives and what it gives in return; open between
--                `starts_on` and `ends_on`.
--   fs_estimates a proposal: `deal` holds what was chosen (the term and the terms offered, the promotions, the go-live
--                date, the opt-out, the price rise, the steps), `pub` is the copy the client's page and both PDFs are
--                drawn from, `token` its link, `accept` who accepted it online (name, title, e-mail, term, when, from where).
--   fs_contracts the term: `term_months`, `notice_days`, the promotions that still apply by billing cycle.
-- The price book itself (the items, plans and promotions with their prices) is DATA: it is entered in the portal's
-- Library, never committed here — this file is served with the site.

alter table public.fs_catalog add column if not exists code        text  not null default '';
alter table public.fs_catalog add column if not exists segment     text  not null default '';          -- club | course | organization | nonprofit | golf | ''
alter table public.fs_catalog add column if not exists includes    jsonb not null default '[]'::jsonb;  -- ["One record for each member and family", …]
alter table public.fs_catalog add column if not exists packages    jsonb not null default '[]'::jsonb;  -- ["golf","facility","billing","fund","pos"]
alter table public.fs_catalog add column if not exists term_prices jsonb;                               -- {"12": 0, "24": 0, "36": 0}

create table if not exists public.fs_bundles (
  id           uuid primary key default gen_random_uuid(),
  code         text not null default '',
  name         text not null,
  descr        text not null default '',
  segment      text not null default '',
  fits         text not null default '',               -- "Up to about 400 memberships, 18 holes"
  recurring    boolean not null default true,
  every        text not null default 'month',          -- month | year
  price_mode   text not null default 'fixed',          -- fixed | sum (its items' prices less discount_pct)
  unit_price   numeric(12,2) not null default 0,       -- the list price (the longest term's, or the only one)
  term_prices  jsonb,                                  -- {"12": n, "24": n, "36": n}
  discount_pct numeric(5,2) not null default 0,
  unit         text not null default '',
  items        jsonb not null default '[]'::jsonb,     -- [{code, qty}]
  includes     jsonb not null default '[]'::jsonb,     -- what the price covers beyond the items
  packages     jsonb not null default '[]'::jsonb,
  taxable      boolean not null default false,
  active       boolean not null default true,
  sort         integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.fs_promos (
  id            uuid primary key default gen_random_uuid(),
  code          text not null default '',
  name          text not null,
  descr         text not null default '',
  active        boolean not null default true,
  starts_on     date,
  ends_on       date,
  rec_pct       numeric(5,2) not null default 0,        -- % off the subscription lines
  once_pct      numeric(5,2) not null default 0,        -- % off the one-time lines (100 = waived)
  prices        jsonb not null default '{}'::jsonb,     -- a rate card: wins over rec_pct for the codes it names
  free_months   integer not null default 0,
  intro_pct     numeric(5,2) not null default 0,
  intro_months  integer not null default 0,
  lock          boolean not null default false,         -- the price is locked: no rise at the anniversary or on renewal
  optout_months integer not null default 0,             -- the client may leave at the end of month n with no fee
  perks         jsonb not null default '[]'::jsonb,     -- what the client receives
  duties        jsonb not null default '[]'::jsonb,     -- what the client gives in return
  sort          integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.fs_estimates add column if not exists deal         jsonb not null default '{}'::jsonb;
alter table public.fs_estimates add column if not exists token        text;
alter table public.fs_estimates add column if not exists pub          jsonb;
alter table public.fs_estimates add column if not exists published_at timestamptz;
alter table public.fs_estimates add column if not exists viewed_at    timestamptz;
alter table public.fs_estimates add column if not exists views        integer not null default 0;
alter table public.fs_estimates add column if not exists accept       jsonb;
create unique index if not exists fs_estimates_token on public.fs_estimates (token) where token is not null;

alter table public.fs_contracts add column if not exists term_months integer;
alter table public.fs_contracts add column if not exists notice_days integer;
alter table public.fs_contracts add column if not exists promos      jsonb not null default '[]'::jsonb;   -- [{name, pct, cycles}]
alter table public.fs_contracts add column if not exists deal        jsonb not null default '{}'::jsonb;

do $$ declare t text; begin
  foreach t in array array['fs_bundles','fs_promos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "flagstick admins" on public.%I', t);
    execute format('create policy "flagstick admins" on public.%I for all to authenticated using (is_flagstick_admin()) with check (is_flagstick_admin())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- the client's page (proposal.html?k=TOKEN)
-- No sign-in: the token is the key. The page reads the published copy and nothing else of the row.
create or replace function public.fs_proposal_get(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e fs_estimates;
begin
  if coalesce(p_token,'') = '' then return null; end if;
  select * into e from fs_estimates where token = p_token;
  if not found or e.pub is null then return null; end if;
  if auth.uid() is null then update fs_estimates set views = coalesce(views,0) + 1, viewed_at = now() where id = e.id; end if;
  return e.pub || jsonb_build_object('status', e.status, 'accept', e.accept,
    'expired', (e.expires_on is not null and e.expires_on < current_date and e.status in ('draft','sent')));
end $$;

-- Acceptance: a name, a title and an e-mail typed by the person accepting, the term chosen from those offered. Recorded
-- once with the time and where it came from; the hub turns it into the contract.
create or replace function public.fs_proposal_accept(p_token text, p_name text, p_title text, p_email text, p_term integer default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e fs_estimates; hdr json; a jsonb;
begin
  select * into e from fs_estimates where token = p_token for update;
  if not found or e.pub is null then raise exception 'This proposal is no longer available'; end if;
  if e.status in ('accepted','converted') then return jsonb_build_object('ok', true, 'already', true, 'accept', e.accept); end if;
  if e.status <> 'sent' then raise exception 'This proposal is not open for acceptance'; end if;
  if e.expires_on is not null and e.expires_on < current_date then raise exception 'This proposal has expired — ask Flagstick for a fresh one'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'Type your full name'; end if;
  if length(trim(coalesce(p_title,''))) < 2 then raise exception 'Add your title'; end if;
  if position('@' in coalesce(p_email,'')) < 2 then raise exception 'Add your e-mail'; end if;
  if p_term is not null and not exists (select 1 from jsonb_array_elements(coalesce(e.pub->'terms','[]'::jsonb)) t where (t->>'months')::int = p_term) then
    raise exception 'Choose one of the terms offered'; end if;
  begin hdr := current_setting('request.headers', true)::json; exception when others then hdr := null; end;
  a := jsonb_build_object('name', trim(p_name), 'title', trim(p_title), 'email', lower(trim(p_email)),
    'term', coalesce(p_term, nullif(e.pub->>'term','')::int), 'at', now(),
    'ip', split_part(coalesce(hdr->>'x-forwarded-for',''), ',', 1), 'ua', left(coalesce(hdr->>'user-agent',''), 200));
  update fs_estimates set status = 'accepted', accepted_at = now(), accepted_by = trim(p_name) || ', ' || trim(p_title), accept = a, updated_at = now() where id = e.id;
  return jsonb_build_object('ok', true, 'accept', a);
end $$;
revoke all on function public.fs_proposal_get(text) from public;
revoke all on function public.fs_proposal_accept(text, text, text, text, integer) from public;
grant execute on function public.fs_proposal_get(text) to anon, authenticated;
grant execute on function public.fs_proposal_accept(text, text, text, text, integer) to anon, authenticated;
