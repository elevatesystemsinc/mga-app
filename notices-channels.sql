-- Flagstick — Notices, second pass (the owner, Dec 1, 2026: "send new notice… checkboxes for whether it should be email, text message, or
-- both… a separate field for entry for the text message… build a band integration as an extra communications option"). Idempotent.
--   channels  the channels the notice went out on: ["email","sms","band"]  (kind keeps them joined with + for the old readers)
--   results   per channel: {email:{sent,failed,errors}, sms:{sent,skipped,failed}, band:{post_key, band_name, error?}}
--   sms_text  the text message as typed (the organization's name goes in front when it is sent)
--   band_text the BAND post as posted
alter table public.notices add column if not exists channels jsonb;
alter table public.notices add column if not exists results jsonb;
alter table public.notices add column if not exists sms_text text;
alter table public.notices add column if not exists band_text text;
