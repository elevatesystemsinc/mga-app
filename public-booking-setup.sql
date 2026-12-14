-- Public booking with a card payment (the owner, Dec 6, 2026: Shady Valley's new racket facility "available to non-members… a
-- credit card page to pay for their booking and reservation"; semi-private courses need it for their tee sheet too; prepaid,
-- refundable inside a club-set cancellation window; no account for the public — a confirmation e-mail with a management link;
-- the club sets the days and time windows that are open to the public). Run after blocks-setup.sql and family-setup.sql.
--
-- A facility carries `pub = {on, price:{amount, per booking|player}, lead (days ahead), cancelHours, lateRefund (%), windows:[{days:[0..6], from, to}]}`
-- in the club document; `booking.tz` is the club's time zone and `booking.pubIntro` the page's welcome. The page (book.html?c=<slug>)
-- reads `public_booking_doc` and `public_slots` (names never leave the server); the Edge Function `payments` holds the slot
-- (`public_hold`, a `pending` row that expires in 10 minutes), charges the card, marks the row booked and e-mails the manage link;
-- `public_manage` shows a booking to whoever holds its link and the function's `public_cancel` refunds by the policy.

alter table public.bookings add column if not exists guest jsonb;        -- {name, email, phone} on a public booking
alter table public.bookings add column if not exists paid numeric;       -- charged to the card
alter table public.bookings add column if not exists payment_id text;    -- the processor's payment id (payments.payment_id)
alter table public.bookings add column if not exists pay_log uuid;       -- the payments row
alter table public.bookings add column if not exists refunded numeric;   -- sent back to the card
alter table public.bookings add column if not exists manage_hash text;   -- sha256 of the manage token in the confirmation e-mail
create index if not exists bookings_manage on public.bookings (tenant, manage_hash) where manage_hash is not null;

-- a row that holds its slot: booked, checked in, or a public hold less than 10 minutes old
create or replace function public.booking_live(st text, at timestamptz) returns boolean
language sql stable as $$ select st in ('booked','checked_in') or (st = 'pending' and at > now() - interval '10 minutes'); $$;

-- the page's copy: the club, the public facilities with their rules, never a name
create or replace function public.public_booking_doc(p_tenant text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tenant', t.slug, 'club', t.name, 'brand', h.data -> 'brand' ->> 'logo', 'tz', coalesce(h.data -> 'booking' ->> 'tz', 'America/Chicago'),
    'intro', coalesce(h.data -> 'booking' ->> 'pubIntro', ''), 'online', pay_online(t.slug),
    'facilities', coalesce((select jsonb_agg(jsonb_build_object('id', f ->> 'id', 'name', f ->> 'name', 'kind', f ->> 'kind', 'units', greatest(1, coalesce((f ->> 'units')::int, 1)),
        'unitNames', coalesce(f -> 'unitNames', '[]'::jsonb), 'open', coalesce(f ->> 'open', '07:00'), 'close', coalesce(f ->> 'close', '19:00'), 'slot', greatest(5, coalesce((f ->> 'slot')::int, 60)),
        'cap', greatest(1, coalesce((f ->> 'cap')::int, 1)), 'pub', f -> 'pub') order by f ->> 'name')
      from jsonb_array_elements(coalesce(h.data -> 'booking' -> 'facilities', '[]'::jsonb)) f where coalesce((f -> 'pub' ->> 'on')::boolean, false)), '[]'::jsonb))
  from tenants t left join mga_hub h on h.tenant = t.slug and h.id = 'club' where t.slug = p_tenant and t.status in ('active', 'trial');
$$;
revoke all on function public.public_booking_doc(text) from public;
grant execute on function public.public_booking_doc(text) to anon, authenticated, service_role;

-- a day's taken times (count only) and closures, for the public page
create or replace function public.public_slots(p_tenant text, p_facility text, p_date date) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'taken', coalesce((select jsonb_agg(jsonb_build_object('time', b.time, 'unit', b.unit, 'n', greatest(1, jsonb_array_length(b.players))))
                       from bookings b where b.tenant = p_tenant and b.facility = p_facility and b.date = p_date and booking_live(b.status, b.created_at)), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('from', k.from_t, 'to', k.to_t, 'units', k.units))
                         from booking_blocks k where k.tenant = p_tenant and k.facility = p_facility and k.date = p_date), '[]'::jsonb));
$$;
revoke all on function public.public_slots(text, text, date) from public;
grant execute on function public.public_slots(text, text, date) to anon, authenticated, service_role;

-- is this time inside one of the facility's public windows? (no windows = every open hour)
create or replace function public.public_window_ok(f jsonb, p_date date, p_time text) returns boolean
language sql immutable as $$
  select coalesce(jsonb_array_length(f -> 'pub' -> 'windows'), 0) = 0
      or exists (select 1 from jsonb_array_elements(f -> 'pub' -> 'windows') w
                  where (coalesce(jsonb_array_length(w -> 'days'), 0) = 0 or w -> 'days' @> to_jsonb(extract(dow from p_date)::int))
                    and p_time >= coalesce(w ->> 'from', '00:00') and p_time < coalesce(w ->> 'to', '24:00'));
$$;

-- the hold: every rule checked, a pending row that keeps the slot for 10 minutes while the card is charged (the function only)
create or replace function public.public_hold(p_tenant text, p_facility text, p_date date, p_time text, p_unit int, p_players jsonb, p_guest jsonb, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare club jsonb; f jsonb; n int; cap int; lead int; used int; bid uuid; price numeric; per text; why text; amt numeric; tz text; nm text;
begin
  select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club';
  select x into f from jsonb_array_elements(coalesce(club -> 'booking' -> 'facilities', '[]'::jsonb)) x where x ->> 'id' = p_facility;
  if f is null or coalesce((f -> 'pub' ->> 'on')::boolean, false) = false then raise exception 'This facility is not open to public booking'; end if;
  nm := trim(coalesce(p_guest ->> 'name', '')); if nm = '' then raise exception 'Your name is needed'; end if;
  if coalesce(p_guest ->> 'email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'A valid e-mail is needed for the confirmation'; end if;
  tz := coalesce(club -> 'booking' ->> 'tz', 'America/Chicago'); lead := coalesce((f -> 'pub' ->> 'lead')::int, 7);
  if p_date < (now() at time zone tz)::date then raise exception 'That day has passed'; end if;
  if p_date > (now() at time zone tz)::date + lead then raise exception 'Bookings open % days ahead', lead; end if;
  if p_time !~ '^[0-2][0-9]:[0-5][0-9]$' then raise exception 'Bad time'; end if;
  if p_date = (now() at time zone tz)::date and p_time <= to_char(now() at time zone tz, 'HH24:MI') then raise exception 'That time has passed'; end if;
  if p_time < coalesce(f ->> 'open', '00:00') or p_time >= coalesce(f ->> 'close', '24:00') then raise exception 'Outside the hours'; end if;
  if ((extract(hour from p_time::time) * 60 + extract(minute from p_time::time))::int - (extract(hour from (f ->> 'open')::time) * 60 + extract(minute from (f ->> 'open')::time))::int) % greatest(1, coalesce((f ->> 'slot')::int, 60)) <> 0 then raise exception 'Not a bookable time'; end if;
  if not public_window_ok(f, p_date, p_time) then raise exception 'That time is not open to the public'; end if;
  if p_unit < 1 or p_unit > greatest(1, coalesce((f ->> 'units')::int, 1)) then raise exception 'Bad unit'; end if;
  select coalesce(k.reason, 'closed') into why from booking_blocks k where k.tenant = p_tenant and k.facility = p_facility and k.date = p_date and p_time >= k.from_t and p_time < k.to_t and (k.units is null or k.units @> to_jsonb(p_unit)) limit 1;
  if why is not null then raise exception 'That time is not available — %', why; end if;
  delete from bookings where tenant = p_tenant and status = 'pending' and created_at <= now() - interval '10 minutes';   -- holds that were never paid
  n := greatest(1, coalesce(jsonb_array_length(p_players), 1)); cap := greatest(1, coalesce((f ->> 'cap')::int, 1));
  if n > cap then raise exception 'At most % per booking', cap; end if;
  select coalesce(sum(greatest(1, jsonb_array_length(b.players))), 0) into used from bookings b where b.tenant = p_tenant and b.facility = p_facility and b.date = p_date and b.time = p_time and b.unit = p_unit and booking_live(b.status, b.created_at);
  if (f ->> 'kind') = 'tee' then
    if used + n > cap then raise exception 'That tee time is full'; end if;
  elsif used > 0 then raise exception 'That time is taken'; end if;
  price := coalesce((f -> 'pub' -> 'price' ->> 'amount')::numeric, 0); per := coalesce(f -> 'pub' -> 'price' ->> 'per', 'booking');
  amt := case when per = 'player' then price * n else price end;
  insert into bookings (tenant, facility, date, time, unit, member_id, name, players, note, status, source, created_by, guest)
    values (p_tenant, p_facility, p_date, p_time, p_unit, null, nm, coalesce(p_players, '[]'::jsonb), left(coalesce(p_note, ''), 300), case when amt > 0 then 'pending' else 'booked' end, 'public', 'public',
            jsonb_build_object('name', nm, 'email', lower(trim(p_guest ->> 'email')), 'phone', left(coalesce(p_guest ->> 'phone', ''), 40)))
    returning bookings.id into bid;
  return jsonb_build_object('id', bid, 'amount', amt, 'facility', f ->> 'name', 'players', n);
end $$;
revoke all on function public.public_hold(text, text, date, text, int, jsonb, jsonb, text) from public;
grant execute on function public.public_hold(text, text, date, text, int, jsonb, jsonb, text) to service_role;

-- what a cancellation would give back now: the whole payment at or before the cut-off, the late share after it, nothing once it has started
create or replace function public.public_refund_due(club jsonb, b bookings) returns jsonb
language plpgsql stable as $$
declare f jsonb; tz text; hrs numeric; cut numeric; late numeric; paid numeric; back numeric; startat timestamptz;
begin
  select x into f from jsonb_array_elements(coalesce(club -> 'booking' -> 'facilities', '[]'::jsonb)) x where x ->> 'id' = b.facility;
  tz := coalesce(club -> 'booking' ->> 'tz', 'America/Chicago');
  startat := (b.date::text || ' ' || b.time)::timestamp at time zone tz;
  hrs := extract(epoch from (startat - now())) / 3600.0;
  cut := coalesce((f -> 'pub' ->> 'cancelHours')::numeric, 24); late := greatest(0, least(100, coalesce((f -> 'pub' ->> 'lateRefund')::numeric, 0)));
  paid := coalesce(b.paid, 0) - coalesce(b.refunded, 0);
  back := case when hrs <= 0 then 0 when hrs >= cut then paid else round(paid * late / 100, 2) end;
  return jsonb_build_object('hours', round(hrs, 1), 'cutoff', cut, 'late', late, 'refund', greatest(0, back), 'started', hrs <= 0, 'full', hrs >= cut);
end $$;

-- the manage page: the booking behind a confirmation link, with what a cancellation gives back now
create or replace function public.public_manage(p_tenant text, p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b bookings; club jsonb; f jsonb;
begin
  select * into b from bookings where tenant = p_tenant and manage_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') limit 1;
  if b.id is null then return null; end if;
  select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club';
  select x into f from jsonb_array_elements(coalesce(club -> 'booking' -> 'facilities', '[]'::jsonb)) x where x ->> 'id' = b.facility;
  return jsonb_build_object('id', b.id, 'facility', coalesce(f ->> 'name', b.facility), 'kind', f ->> 'kind', 'unitName', coalesce(f -> 'unitNames' ->> (b.unit - 1), ''), 'unit', b.unit, 'date', b.date, 'time', b.time,
    'players', b.players, 'name', b.guest ->> 'name', 'email', b.guest ->> 'email', 'status', b.status, 'paid', b.paid, 'refunded', b.refunded, 'note', b.note, 'cancel', public_refund_due(club, b));
end $$;
revoke all on function public.public_manage(text, text) from public;
grant execute on function public.public_manage(text, text) to anon, authenticated, service_role;

-- the member functions count a public hold as taken
create or replace function public.member_slots(p_tenant text, p_facility text, p_date date) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'taken', coalesce((select jsonb_agg(jsonb_build_object('time', b.time, 'unit', b.unit, 'n', greatest(1, jsonb_array_length(b.players)), 'mine', b.member_id = member_id_of(p_tenant)))
                       from bookings b where b.tenant = p_tenant and b.facility = p_facility and b.date = p_date and booking_live(b.status, b.created_at)), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('from', k.from_t, 'to', k.to_t, 'units', k.units, 'reason', k.reason))
                         from booking_blocks k where k.tenant = p_tenant and k.facility = p_facility and k.date = p_date), '[]'::jsonb),
    'mine', coalesce((select jsonb_agg(to_jsonb(b) order by b.date, b.time) from bookings b
                      where b.tenant = p_tenant and b.member_id = member_id_of(p_tenant) and b.status in ('booked','checked_in') and b.date >= current_date), '[]'::jsonb));
$$;

-- member_book, with a public hold counted as taken (otherwise as in blocks-setup.sql)
create or replace function public.member_book(p_tenant text, p_facility text, p_date date, p_time text, p_unit int, p_players jsonb, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare mid text; club jsonb; f jsonb; n int; cap int; lead int; used int; bid uuid; aid uuid; fee numeric; item jsonb; per text; m jsonb; nm text; why text;
begin
  mid := member_id_of(p_tenant); if mid is null then raise exception 'Your e-mail is not on the club directory'; end if;
  select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club';
  select x into f from jsonb_array_elements(club -> 'booking' -> 'facilities') x where x ->> 'id' = p_facility;
  if f is null then raise exception 'Unknown facility'; end if;
  if coalesce((f ->> 'members')::boolean, true) = false then raise exception 'This facility is booked by the club office'; end if;
  select x into m from jsonb_array_elements(club -> 'members') x where x ->> 'id' = mid;
  if (m -> 'billing' ->> 'status') = 'suspended' then raise exception 'Your account is suspended — please see the club office'; end if;
  lead := coalesce((f ->> 'lead')::int, 7);
  if p_date < current_date then raise exception 'That day has passed'; end if;
  if p_date > current_date + lead then raise exception 'Members may book up to % days ahead', lead; end if;
  if p_time !~ '^[0-2][0-9]:[0-5][0-9]$' then raise exception 'Bad time'; end if;
  if p_time < coalesce(f ->> 'open', '00:00') or p_time >= coalesce(f ->> 'close', '24:00') then raise exception 'Outside the hours'; end if;
  if ((extract(hour from p_time::time) * 60 + extract(minute from p_time::time))::int - (extract(hour from (f ->> 'open')::time) * 60 + extract(minute from (f ->> 'open')::time))::int) % greatest(1, coalesce((f ->> 'slot')::int, 60)) <> 0 then raise exception 'Not a bookable time'; end if;
  if p_unit < 1 or p_unit > greatest(1, coalesce((f ->> 'units')::int, 1)) then raise exception 'Bad unit'; end if;
  select coalesce(k.reason, 'closed') into why from booking_blocks k where k.tenant = p_tenant and k.facility = p_facility and k.date = p_date and p_time >= k.from_t and p_time < k.to_t and (k.units is null or k.units @> to_jsonb(p_unit)) limit 1;
  if why is not null then raise exception 'That time is not available — %', why; end if;
  n := greatest(1, coalesce(jsonb_array_length(p_players), 1)); cap := greatest(1, coalesce((f ->> 'cap')::int, 1));
  if n > cap then raise exception 'At most % per booking', cap; end if;
  select coalesce(sum(greatest(1, jsonb_array_length(b.players))), 0) into used from bookings b where b.tenant = p_tenant and b.facility = p_facility and b.date = p_date and b.time = p_time and b.unit = p_unit and booking_live(b.status, b.created_at);
  if (f ->> 'kind') = 'tee' then
    if used + n > cap then raise exception 'That tee time is full'; end if;
  elsif used > 0 then raise exception 'That time is taken'; end if;
  if exists (select 1 from bookings b where b.tenant = p_tenant and b.facility = p_facility and b.date = p_date and b.member_id = mid and b.status in ('booked','checked_in')) and coalesce((f ->> 'onePerDay')::boolean, true) then raise exception 'You already have a booking here that day'; end if;
  nm := trim(coalesce(m ->> 'first', '') || ' ' || coalesce(m ->> 'last', ''));
  insert into bookings (tenant, facility, date, time, unit, member_id, name, players, note, status, source, created_by)
    values (p_tenant, p_facility, p_date, p_time, p_unit, mid, nm, coalesce(p_players, '[]'::jsonb), left(coalesce(p_note, ''), 300), 'booked', 'member', 'member') returning bookings.id into bid;
  fee := coalesce((f -> 'fee' ->> 'amount')::numeric, 0); per := coalesce(f -> 'fee' ->> 'per', 'booking');
  if fee > 0 then
    select x into item from jsonb_array_elements(club -> 'billing' -> 'items') x where x ->> 'id' = coalesce(f -> 'fee' ->> 'item', 'facility');
    insert into acct_items (tenant, member_id, kind, source, item, gl, ref, descr, amount, posted, created_by)
      values (p_tenant, mid, 'charge', coalesce(item ->> 'source', 'facility'), coalesce(item ->> 'id', 'facility'), item ->> 'gl', 'bk:' || bid::text,
              (f ->> 'name') || ' · ' || to_char(p_date, 'Mon DD') || ' ' || p_time || case when per = 'player' then ' · ' || n || ' players' else '' end,
              case when per = 'player' then fee * n else fee end, current_date, 'member')
      returning acct_items.id into aid;
    update bookings set acct_item = aid where bookings.id = bid;
  end if;
  return jsonb_build_object('ok', true, 'id', bid);
end $$;
