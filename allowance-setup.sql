-- Spending allowances on a family account (the owner, Dec 7, 2026: "a customizable allowance program… the parent controls spending by
-- children, spouses, partners… I would refuse the transaction… the allowance can cover anything billable; the parent should have check
-- boxes on what the allowance can be used for… a checkbox on every sub-account on whether they have charge privileges… charge privileges
-- with no allowance set = a free spender; with an allowance, the allowance sets how much charging privileges they have").
-- Run after family-setup.sql and public-booking-setup.sql.
--
-- A sub-account (person.account.of = the holder) may carry `account.allowance = {amount, per 'day'|'week'|'month', sources:[…]}`: the amount
-- they may charge in the period (the club's day, the week from Monday, the calendar month — in `booking.tz`), and what it may be used for
-- (fnb, proshop, tee, facility, lesson, guest; [] = anything billable). The spend is their own charges (`acct_items.by_member`) of those
-- sources in the period. The trigger acct_items_family refuses a charge that would go past it, or of a kind not ticked, on every path
-- (a station's pos_close / pos_pay, member_book, the hub's own posts); nothing is ever trimmed to fit. Dues, office charges and payments
-- are never gated. The holder — or a family member who may manage the account (`account.pay`) — sets it in the portal through
-- member_allowance_set; staff set it in the hub (the Directory editor's Billing block).

-- a sub-account's allowance, normalised; null when none
create or replace function public.allowance_of(club jsonb, mid text) returns jsonb
language sql immutable as $$
  select case when account_holder(club, mid) <> mid and coalesce((x -> 'account' -> 'allowance' ->> 'amount')::numeric, 0) > 0
    then jsonb_build_object('amount', round((x -> 'account' -> 'allowance' ->> 'amount')::numeric, 2),
                            'per', case when x -> 'account' -> 'allowance' ->> 'per' in ('day', 'week', 'month') then x -> 'account' -> 'allowance' ->> 'per' else 'week' end,
                            'sources', coalesce((select jsonb_agg(s) from jsonb_array_elements_text(coalesce(x -> 'account' -> 'allowance' -> 'sources', '[]'::jsonb)) s
                                                 where s in ('fnb', 'proshop', 'tee', 'facility', 'lesson', 'guest')), '[]'::jsonb))
    else null end
  from jsonb_array_elements(coalesce(club -> 'members', '[]'::jsonb)) x where x ->> 'id' = mid;
$$;

-- the period's first day in the club's time zone
create or replace function public.allowance_from(club jsonb, per text) returns date
language sql stable as $$
  select case per when 'day' then d when 'month' then date_trunc('month', d::timestamp)::date else date_trunc('week', d::timestamp)::date end
  from (select (now() at time zone coalesce(club -> 'booking' ->> 'tz', 'America/Chicago'))::date d) q;
$$;

-- the allowance with the period's spend and what is left; null when the member has none
create or replace function public.allowance_left(p_tenant text, club jsonb, mid text) returns jsonb
language plpgsql stable as $$
declare al jsonb; fr date; sp numeric;
begin
  al := allowance_of(club, mid); if al is null then return null; end if;
  fr := allowance_from(club, al ->> 'per');
  select coalesce(round(sum(i.amount), 2), 0) into sp from acct_items i
   where i.tenant = p_tenant and i.by_member = mid and i.kind = 'charge' and i.void_at is null
     and coalesce(i.source, '') in ('fnb', 'proshop', 'tee', 'facility', 'lesson', 'guest') and i.posted >= fr;
  return al || jsonb_build_object('spent', sp, 'left', greatest(0, round((al ->> 'amount')::numeric - sp, 2)), 'from', fr);
end $$;

-- the words for the refusal
create or replace function public.allowance_source_name(s text) returns text
language sql immutable as $$ select case s when 'fnb' then 'food & beverage' when 'proshop' then 'the pro shops' when 'tee' then 'tee times' when 'facility' then 'courts, cabanas & rooms' when 'lesson' then 'lessons' when 'guest' then 'guest fees' else coalesce(s, '') end; $$;
create or replace function public.allowance_period_word(per text) returns text
language sql immutable as $$ select case per when 'day' then 'today' when 'month' then 'this month' else 'this week' end; $$;

-- the trigger (family-setup.sql), now with the allowance: refused on every path, never trimmed
create or replace function public.acct_items_family() returns trigger
language plpgsql as $$
declare club jsonb; h text; nm text; me jsonb; hm jsonb; al jsonb;
begin
  if new.member_id is null then return new; end if;
  select data into club from mga_hub where tenant = new.tenant and id = 'club';
  if club is null then return new; end if;
  h := account_holder(club, new.member_id);
  select x into me from jsonb_array_elements(club -> 'members') x where x ->> 'id' = new.member_id;
  select x into hm from jsonb_array_elements(club -> 'members') x where x ->> 'id' = h;
  nm := trim(coalesce(me ->> 'first', '') || ' ' || coalesce(me ->> 'last', ''));
  if new.kind = 'charge' and coalesce(new.source, '') in ('fnb', 'proshop', 'tee', 'facility', 'lesson', 'guest') then
    if coalesce((me -> 'account' ->> 'charge')::boolean, true) = false or coalesce((hm -> 'account' ->> 'charge')::boolean, true) = false then
      raise exception 'No charge privileges — % cannot charge to the account', coalesce(nullif(nm, ''), new.member_id);
    end if;
    al := allowance_left(new.tenant, club, new.member_id);
    if al is not null then
      if jsonb_array_length(al -> 'sources') > 0 and not (al -> 'sources' ? new.source) then
        raise exception '%', format('%s’s allowance doesn’t cover %s', coalesce(nullif(nm, ''), new.member_id), allowance_source_name(new.source));
      end if;
      if new.amount > (al ->> 'left')::numeric + 0.004 then
        raise exception '%', format('Over %s’s allowance — $%s of $%s left %s', coalesce(nullif(nm, ''), new.member_id), to_char((al ->> 'left')::numeric, 'FM999999990.00'), to_char((al ->> 'amount')::numeric, 'FM999999990.00'), allowance_period_word(al ->> 'per'));
      end if;
    end if;
  end if;
  if h <> new.member_id then
    new.by_member := new.member_id; new.member_id := h;
    if nm <> '' and coalesce(new.descr, '') not like nm || ' · %' then new.descr := left(nm || ' · ' || coalesce(new.descr, ''), 180); end if;
  end if;
  return new;
end $$;
create or replace trigger acct_items_family before insert on public.acct_items for each row execute function public.acct_items_family();

-- the register's member search carries the allowance (what is left) so the station can say it
create or replace function public.pos_members(p_key text, p_q text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m ->> 'id', 'name', trim(coalesce(m ->> 'first', '') || ' ' || coalesce(m ->> 'last', '')), 'memberNo', m ->> 'memberNo',
           'suspended', (coalesce(hm, m) -> 'billing' ->> 'status') = 'suspended',
           'nocharge', coalesce((m -> 'account' ->> 'charge')::boolean, true) = false or coalesce((hm -> 'account' ->> 'charge')::boolean, true) = false,
           'family', case when hm is null then null else trim(coalesce(hm ->> 'first', '') || ' ' || coalesce(hm ->> 'last', '')) end,
           'allow', allowance_left(tn, club, m ->> 'id'))), '[]'::jsonb)
  from (select m, club, tn, (select h from jsonb_array_elements(club -> 'members') h where h ->> 'id' = account_holder(club, m ->> 'id') and h ->> 'id' <> m ->> 'id') hm
        from (select h.data club, h.tenant tn, m from pos_station(p_key) s, mga_hub h, jsonb_array_elements(h.data -> 'members') m
               where h.tenant = s.tenant and h.id = 'club' and coalesce(m ->> 'status', 'Active') <> 'Inactive' and length(coalesce(p_q, '')) >= 2
                 and (lower(coalesce(m ->> 'first', '') || ' ' || coalesce(m ->> 'last', '')) like '%' || lower(p_q) || '%' or lower(coalesce(m ->> 'last', '')) like lower(p_q) || '%' or coalesce(m ->> 'memberNo', '') = p_q)
               order by m ->> 'last', m ->> 'first' limit 8) q) q2;
$$;

-- the portal: a sub-account sees their allowance; the holder (or a family member who may manage the account) sees everyone's
drop function if exists public.member_family(jsonb, jsonb);
create or replace function public.member_family(p_tenant text, club jsonb, m jsonb) returns jsonb
language plpgsql stable as $$
declare hid text; h jsonb; fam jsonb; acct jsonb; manage boolean;
begin
  hid := account_holder(club, m ->> 'id');
  if hid = m ->> 'id' then h := m; else select x into h from jsonb_array_elements(club -> 'members') x where x ->> 'id' = hid; end if;
  select coalesce(jsonb_agg(trim(coalesce(x ->> 'first', '') || ' ' || coalesce(x ->> 'last', ''))), '[]'::jsonb) into fam
    from jsonb_array_elements(club -> 'members') x where x ->> 'id' <> hid and account_holder(club, x ->> 'id') = hid and coalesce(x ->> 'status', 'Active') <> 'Inactive';
  manage := hid = m ->> 'id' or coalesce((m -> 'account' ->> 'pay')::boolean, false);
  if manage then
    select coalesce(jsonb_agg(jsonb_build_object('id', x ->> 'id', 'first', x ->> 'first', 'last', x ->> 'last', 'rel', x -> 'account' ->> 'rel', 'memberNo', x ->> 'memberNo',
             'charge', coalesce((x -> 'account' ->> 'charge')::boolean, true), 'pay', coalesce((x -> 'account' ->> 'pay')::boolean, false), 'me', x ->> 'id' = m ->> 'id',
             'allowance', allowance_left(p_tenant, club, x ->> 'id')) order by x ->> 'first', x ->> 'last'), '[]'::jsonb) into acct
      from jsonb_array_elements(club -> 'members') x where x ->> 'id' <> hid and account_holder(club, x ->> 'id') = hid and coalesce(x ->> 'status', 'Active') <> 'Inactive';
  end if;
  return jsonb_build_object('holder', h,
    'extra', jsonb_build_object('family', fam, 'holderName', trim(coalesce(h ->> 'first', '') || ' ' || coalesce(h ->> 'last', '')),
      'sub', case when hid = m ->> 'id' then null else jsonb_build_object('id', m ->> 'id', 'first', m ->> 'first', 'last', m ->> 'last', 'rel', m -> 'account' ->> 'rel') end,
      'canPay', case when hid = m ->> 'id' then true else coalesce((m -> 'account' ->> 'pay')::boolean, false) end,
      'canCharge', coalesce((m -> 'account' ->> 'charge')::boolean, true) and coalesce((h -> 'account' ->> 'charge')::boolean, true),
      'allowance', case when hid = m ->> 'id' then null else allowance_left(p_tenant, club, m ->> 'id') end,
      'familyAcct', acct));
end $$;

create or replace function public.member_me(p_tenant text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare em text; m jsonb; mid text; club jsonb; f jsonb;
begin
  em := lower(coalesce(auth.jwt() ->> 'email', ''));
  if em = '' then return jsonb_build_object('member', null, 'reason', 'not signed in'); end if;
  select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club';
  if club is null then return jsonb_build_object('member', null, 'reason', 'no club'); end if;
  select x into m from jsonb_array_elements(club -> 'members') x where lower(x ->> 'email') = em order by (x ->> 'status') = 'Active' desc limit 1;
  if m is null then return jsonb_build_object('member', null, 'reason', 'not a member', 'club', club ->> 'name'); end if;
  mid := m ->> 'id';
  insert into member_users (tenant, member_id, email, user_id, last_seen) values (p_tenant, mid, em, auth.uid(), now())
    on conflict (tenant, member_id) do update set user_id = excluded.user_id, email = excluded.email, last_seen = now();
  f := member_family(p_tenant, club, m);
  return member_portal_doc(p_tenant, f -> 'holder', club) || (f -> 'extra');
end $$;

create or replace function public.member_me_as(p_tenant text, p_member text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m jsonb; club jsonb; f jsonb;
begin
  if not can_staff(p_tenant) then raise exception 'not allowed' using errcode = '42501'; end if;
  select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club';
  if club is null then return jsonb_build_object('member', null, 'reason', 'no club'); end if;
  select x into m from jsonb_array_elements(club -> 'members') x where x ->> 'id' = p_member limit 1;
  if m is null then return jsonb_build_object('member', null, 'reason', 'not a member', 'club', club ->> 'name'); end if;
  f := member_family(p_tenant, club, m);
  return member_portal_doc(p_tenant, f -> 'holder', club) || (f -> 'extra') || jsonb_build_object('staffView', true, 'signedIn', (select coalesce(u.last_seen::text, '') from member_users u where u.tenant = p_tenant and u.member_id = p_member));
end $$;

-- the holder (or a family member who may manage the account) sets a family member's allowance and charge privileges from the portal;
-- written straight into the club document (a member may not change directory records; the hub picks the bumped _rev up on its next poll)
create or replace function public.member_allowance_set(p_tenant text, p_member text, p_allowance jsonb, p_charge boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare em text; me jsonb; club jsonb; hid text; tgt jsonb; acc jsonb; members jsonb; al jsonb;
begin
  em := lower(coalesce(auth.jwt() ->> 'email', '')); if em = '' then raise exception 'Not signed in'; end if;
  select h.data into club from mga_hub h where h.tenant = p_tenant and h.id = 'club'; if club is null then raise exception 'No club'; end if;
  select x into me from jsonb_array_elements(club -> 'members') x where lower(x ->> 'email') = em order by (x ->> 'status') = 'Active' desc limit 1;
  if me is null then raise exception 'Your e-mail is not on the club directory'; end if;
  hid := account_holder(club, me ->> 'id');
  if hid <> (me ->> 'id') and coalesce((me -> 'account' ->> 'pay')::boolean, false) = false then raise exception 'Only the account holder manages allowances'; end if;
  if p_member = (me ->> 'id') then raise exception 'Your own allowance is set by the account holder'; end if;
  select x into tgt from jsonb_array_elements(club -> 'members') x where x ->> 'id' = p_member;
  if tgt is null or account_holder(club, p_member) <> hid or account_holder(club, p_member) = p_member then raise exception 'Not a member of this family account'; end if;
  acc := coalesce(tgt -> 'account', '{}'::jsonb);
  if p_charge is not null then if p_charge then acc := acc - 'charge'; else acc := acc || jsonb_build_object('charge', false); end if; end if;
  if p_allowance is null or coalesce((p_allowance ->> 'amount')::numeric, 0) <= 0 then acc := acc - 'allowance';
  else al := jsonb_build_object('amount', round((p_allowance ->> 'amount')::numeric, 2),
         'per', case when p_allowance ->> 'per' in ('day', 'week', 'month') then p_allowance ->> 'per' else 'week' end,
         'sources', coalesce((select jsonb_agg(s) from jsonb_array_elements_text(coalesce(p_allowance -> 'sources', '[]'::jsonb)) s where s in ('fnb', 'proshop', 'tee', 'facility', 'lesson', 'guest')), '[]'::jsonb),
         'setBy', me ->> 'id', 'setAt', now());
    acc := acc || jsonb_build_object('allowance', al); end if;
  select jsonb_agg(case when x ->> 'id' = p_member then jsonb_set(x, '{account}', acc) else x end order by ord) into members from jsonb_array_elements(club -> 'members') with ordinality t(x, ord);
  update mga_hub set data = jsonb_set(jsonb_set(data, '{members}', members), '{_rev}', to_jsonb(coalesce((data ->> '_rev')::int, 0) + 1)), updated_at = now() where tenant = p_tenant and id = 'club';
  return jsonb_build_object('ok', true, 'charge', coalesce((acc ->> 'charge')::boolean, true), 'allowance', allowance_left(p_tenant, jsonb_set(club, '{members}', members), p_member));
end $$;
revoke all on function public.member_allowance_set(text, text, jsonb, boolean) from public;
grant execute on function public.member_allowance_set(text, text, jsonb, boolean) to authenticated;
