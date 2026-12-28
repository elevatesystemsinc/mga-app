-- Flagstick — Notices filed under a tournament (the owner, Dec 11, 2026: "a communications hub inside the tournament… communications for just that
-- event with templates curated for that event. Those communications should show up in the main hub but only comms about that tournament should show
-- up in the tournament hub"). Run once after notices-setup.sql / notices-channels.sql. Idempotent.
--   tid   the tournament a notice is about (the id inside the organization's document; null = a notice to the membership at large).
--         The Communications hub lists every notice of the organization; a tournament's Communications tab only the rows carrying its id.
alter table public.notices add column if not exists tid text;
create index if not exists notices_tenant_org_tid on public.notices (tenant, org, tid, created_at desc) where tid is not null;
