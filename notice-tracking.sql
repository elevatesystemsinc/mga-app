-- Flagstick — delivery tracking for the Communications hub (the owner, Dec 1, 2026: "some kind of email tracking to see how many have
-- been delivered, how many got rejected, etc."). Idempotent.
--   notice_recipients  one row per recipient of a notice's e-mail: status sent (handed to the mailer) | failed (refused at send, `error`)
--                      | delivered (Resend confirmed) | bounced (Resend's bounce webhook, or an NDR found in the Microsoft 365 mailbox);
--                      opens from the tracking pixel (mail-open) and Resend's open events. RLS can_org to read; the functions write.
create table if not exists public.notice_recipients (
  id         uuid primary key default gen_random_uuid(),
  tenant     text not null,
  org        text not null,
  notice_id  uuid not null,
  email      text not null,
  status     text not null default 'sent',
  error      text,
  message_id text,                 -- Resend's id, when it answered one
  opens      int not null default 0,
  opened_at  timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists notice_recipients_notice on public.notice_recipients (notice_id);
create index if not exists notice_recipients_msg on public.notice_recipients (message_id);
alter table public.notice_recipients enable row level security;
drop policy if exists "board reads delivery" on public.notice_recipients;
create policy "board reads delivery" on public.notice_recipients for select to authenticated using (can_org(tenant, org));
grant select on public.notice_recipients to authenticated;
