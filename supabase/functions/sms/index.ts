// Flagstick — text messaging through Twilio. Deploy as the Edge Function `sms` (JWT on).
//
// A club texts from its own verified toll-free number, else from Flagstick's house number (tenant null in sms_numbers);
// every message opens with the organization's name. Consent is per club per phone (sms_consent): nothing goes to a phone
// without an 'in' row, except a reply to someone who texted us. Credentials (integrations-setup.sql, entered in the software):
// a club's own Twilio account (its 'twilio' row) for its own number, else Flagstick's house account (scope 'flagstick'), else
// the TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN secrets; a number remembers the account that holds it (sms_numbers.account_sid).
//
//   POST {action, tenant?, org?, …} — the caller is a Flagstick admin, a staff login of the club, a board login of the
//   organization (send / reply / read within its organization), or a member of the club (consent, by the directory e-mail).
//   house                                   admin: the house number and whether Twilio is configured
//   buy        {tenant|null}                admin, or staff for their club: buy a toll-free number (SmsUrl → sms-inbound)
//   verify     {tenant|null, form}          submit the toll-free verification (Twilio Tollfree Verifications)
//   status     {tenant|null}                refresh the verification's status
//   test       {tenant|null, to}            admin / staff: one test text to one phone from the scope's number, verified or not (Twilio's answer comes back)
//   send       {tenant, org, to:[{person_id, phone, name}], body, template?, test?}   one text per recipient, consent checked
//   reply      {message_id, body}           answer an inbound text in its thread (consent not needed: they wrote to us)
//   consent    {tenant, ok, phone?, person_id?, source?}   a member sets their own (by e-mail); staff set anyone's
//   my_consent {tenant}                     a member: their phone and whether texts are on
//   mark_read  {ids}                        staff / board: the inbox
//   route      {message_id, tenant, org?}   admin: file an unrouted text under a club
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const e164 = (v: unknown) => { const d = String(v || "").replace(/\D/g, ""); if (d.length === 10) return "+1" + d; if (d.length === 11 && d[0] === "1") return "+" + d; if (d.length > 10 && String(v).trim().startsWith("+")) return "+" + d; return ""; };
type Creds = { sid: string; tok: string; own: boolean } | null;
const envCreds = (): Creds => { const sid = Deno.env.get("TWILIO_ACCOUNT_SID") || "", tok = Deno.env.get("TWILIO_AUTH_TOKEN") || ""; return sid && tok ? { sid, tok, own: false } : null; };
async function twilio(c: Creds, path: string, form?: Record<string, string | string[]>) {
  if (!c) throw new Error("not configured: add the Twilio account under Communications");
  const url = path.startsWith("https://") ? path : "https://api.twilio.com/2010-04-01/Accounts/" + c.sid + path;
  const body = form ? new URLSearchParams() : undefined;
  if (form && body) for (const [k, v] of Object.entries(form)) { if (Array.isArray(v)) v.forEach((x) => body.append(k, x)); else if (v !== undefined && v !== null && v !== "") body.append(k, v); }
  const r = await fetch(url, { method: form ? "POST" : "GET", headers: { Authorization: "Basic " + btoa(c.sid + ":" + c.tok), ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) }, body });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((out?.message || ("Twilio " + r.status)) + (out?.code ? " (error " + out.code + ")" : ""));
  return out;
}
const STATUS_MAP: Record<string, string> = { TWILIO_APPROVED: "verified", TWILIO_REJECTED: "rejected", PENDING_REVIEW: "pending", IN_REVIEW: "pending", TWILIO_PENDING: "pending" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: me, error: e0 } = await admin.auth.getUser(jwt);
    if (e0 || !me?.user) return json({ error: "Not signed in" }, 401);
    const b = await req.json();
    const action = String(b.action || ""), tenant = b.tenant == null ? null : String(b.tenant), org = b.org ? String(b.org) : "club";
    const { data: isAdminRow } = await admin.from("flagstick_admins").select("user_id").eq("user_id", me.user.id).maybeSingle();
    const isAdmin = !!isAdminRow;
    const grant = tenant ? (await admin.from("tenant_users").select("role, orgs").eq("user_id", me.user.id).eq("tenant", tenant).maybeSingle()).data : null;
    const isStaff = isAdmin || grant?.role === "staff";
    const canOrg = (o: string) => isStaff || (grant?.role === "org" && Array.isArray(grant.orgs) && grant.orgs.includes(o));
    const email = String(me.user.email || "").toLowerCase();
    const who = email;
    const now = new Date().toISOString();

    // the club document and the organizations' names (the prefix on every message)
    const clubDoc = async (t: string) => (await admin.from("mga_hub").select("data").eq("tenant", t).eq("id", "club").maybeSingle()).data?.data || null;
    const orgName = (doc: any, o: string) => { if (o === "club" || !o) return doc?.short || doc?.name || "Club"; const x = (doc?.orgs || []).find((y: any) => y.id === o); return x ? (x.short || x.name) : o; };
    const numberFor = async (t: string | null) => {
      if (t) { const { data } = await admin.from("sms_numbers").select("*").eq("tenant", t).eq("status", "verified").limit(1); if (data && data[0]) return data[0]; }
      const { data: h } = await admin.from("sms_numbers").select("*").is("tenant", null).eq("status", "verified").limit(1); return h && h[0] || null;
    };
    const inboundUrl = url + "/functions/v1/sms-inbound";
    // the credentials: a club's own account (integrations, scope = the tenant), Flagstick's house account, else the function's secrets
    const integ = async (scope: string) => { const { data } = await admin.from("integrations").select("data").eq("scope", scope).eq("org", "club").eq("provider", "twilio").maybeSingle(); const d = data?.data; return d?.account_sid && d?.auth_token ? { sid: String(d.account_sid), tok: String(d.auth_token), own: scope !== "flagstick" } as Creds : null; };
    const houseCreds = async (): Promise<Creds> => (await integ("flagstick")) || envCreds();
    const credsFor = async (t: string | null): Promise<Creds> => (t ? await integ(t) : null) || (await houseCreds());
    const credsForNumber = async (n: any): Promise<Creds> => { const cands = [n?.tenant ? await integ(n.tenant) : null, await houseCreds()].filter(Boolean) as Creds[]; return cands.find((c) => c && n?.account_sid && c.sid === n.account_sid) || cands[0] || null; };
    const configured = async (t: string | null = null) => !!(await credsFor(t));

    if (action === "house") { if (!isAdmin) return json({ error: "Flagstick administrators only" }, 403); const { data } = await admin.from("sms_numbers").select("*").is("tenant", null).limit(1); return json({ ok: true, configured: await configured(null), number: data && data[0] || null }); }

    if (action === "buy") {
      if (!(isAdmin || (tenant && isStaff))) return json({ error: "Not allowed" }, 403);
      const c = await credsFor(tenant); if (!c) return json({ error: "not configured: add the Twilio account under Communications" + (tenant ? " in the Flagstick portal, or the club's own here" : "") });
      const have = await admin.from("sms_numbers").select("id").filter("tenant", tenant ? "eq" : "is", tenant).limit(1);
      if (have.data && have.data[0]) return json({ error: "There is already a number here" });
      let avail: any, bought: any;
      try {
        avail = await twilio(c, "/AvailablePhoneNumbers/US/TollFree.json?PageSize=1" + (b.contains ? "&Contains=" + encodeURIComponent(String(b.contains)) : ""));
        const pick = avail?.available_phone_numbers?.[0]; if (!pick) return json({ error: "No toll-free number available right now" });
        bought = await twilio(c, "/IncomingPhoneNumbers.json", { PhoneNumber: pick.phone_number, SmsUrl: inboundUrl, SmsMethod: "POST", FriendlyName: tenant ? "Flagstick · " + tenant : "Flagstick house" });
      } catch (e) { return json({ error: "Twilio: " + String((e as Error).message || e) + (c.own ? "" : " (the house account, AC…" + c.sid.slice(-4) + ")") }); }
      const row = { tenant, number: bought.phone_number, sid: bought.sid, account_sid: c.sid, kind: "tollfree", status: "unverified", note: "", created_at: now, updated_at: now };
      const { data, error } = await admin.from("sms_numbers").insert(row).select("*"); if (error) return json({ error: error.message });
      return json({ ok: true, number: data?.[0] || row });
    }

    if (action === "verify") {
      if (!(isAdmin || (tenant && isStaff))) return json({ error: "Not allowed" }, 403);
      const { data: rows } = await admin.from("sms_numbers").select("*").filter("tenant", tenant ? "eq" : "is", tenant).limit(1); const n = rows?.[0];
      if (!n) return json({ error: "Buy a number first" });
      const c = await credsForNumber(n); if (!c) return json({ error: "not configured: add the Twilio account under Communications" });
      const f = b.form || {};
      const form: Record<string, string | string[]> = {
        BusinessName: String(f.business_name || ""), BusinessWebsite: String(f.website || ""), NotificationEmail: String(f.contact_email || email),
        UseCaseCategories: Array.isArray(f.use_cases) && f.use_cases.length ? f.use_cases.map(String) : ["CUSTOMER_CARE", "DELIVERY_NOTIFICATIONS"],
        UseCaseSummary: String(f.use_case || ""), ProductionMessageSample: String(f.sample || ""), OptInType: String(f.optin_type || "WEB_FORM"),
        OptInImageUrls: Array.isArray(f.optin_urls) ? f.optin_urls.map(String) : (f.optin_url ? [String(f.optin_url)] : []),
        MessageVolume: String(f.volume || "1,000"), TollfreePhoneNumberSid: String(n.sid || ""),
        BusinessStreetAddress: String(f.street || ""), BusinessCity: String(f.city || ""), BusinessStateProvinceRegion: String(f.state || ""), BusinessPostalCode: String(f.zip || ""), BusinessCountry: "US",
        BusinessContactFirstName: String(f.contact_first || ""), BusinessContactLastName: String(f.contact_last || ""), BusinessContactEmail: String(f.contact_email || email), BusinessContactPhone: e164(f.contact_phone) || "",
        AdditionalInformation: String(f.additional || ""),
      };
      if (f.ein) { form.BusinessRegistrationNumber = String(f.ein).replace(/\D/g, ""); form.BusinessRegistrationAuthority = "EIN"; }
      let out: any; try { out = await twilio(c, "https://messaging.twilio.com/v1/Tollfree/Verifications", form); } catch (e) { return json({ error: String((e as Error).message || e) }); }
      const status = STATUS_MAP[String(out.status || "")] || "pending";
      const patch = { status, verification_sid: out.sid || null, verification: { submitted: f, at: now, by: who, twilio: { sid: out.sid, status: out.status, rejection_reason: out.rejection_reason || null } }, updated_at: now };
      await admin.from("sms_numbers").update(patch).eq("id", n.id);
      return json({ ok: true, number: { ...n, ...patch } });
    }

    if (action === "status") {
      if (!(isAdmin || (tenant && isStaff))) return json({ error: "Not allowed" }, 403);
      const { data: rows } = await admin.from("sms_numbers").select("*").filter("tenant", tenant ? "eq" : "is", tenant).limit(1); const n = rows?.[0];
      if (!n) return json({ ok: true, number: null });
      const c = await credsForNumber(n); if (!c) return json({ ok: true, number: n });
      let out: any;
      try {
        if (n.verification_sid) out = await twilio(c, "https://messaging.twilio.com/v1/Tollfree/Verifications/" + n.verification_sid);
        else {   // submitted in Twilio's console rather than here: find the verification by the number
          const list = await twilio(c, "https://messaging.twilio.com/v1/Tollfree/Verifications?TollfreePhoneNumberSid=" + encodeURIComponent(n.sid || "") + "&PageSize=20");
          const vs = (list?.verifications || []).slice().sort((a: any, b: any) => String(b.date_created || "").localeCompare(String(a.date_created || "")));
          out = vs[0]; if (!out) return json({ ok: true, number: n, note: "No verification submitted for this number yet" });
        }
      } catch (e) { return json({ error: String((e as Error).message || e) }); }
      const status = STATUS_MAP[String(out.status || "")] || n.status;
      const patch = { status, verification_sid: out.sid || n.verification_sid || null, verification: { ...(n.verification || {}), twilio: { sid: out.sid, status: out.status, rejection_reason: out.rejection_reason || null, edit_expiration: out.edit_expiration || null }, checked: now }, updated_at: now };
      await admin.from("sms_numbers").update(patch).eq("id", n.id);
      return json({ ok: true, number: { ...n, ...patch } });
    }

    if (action === "test") {
      if (!(isAdmin || (tenant && isStaff))) return json({ error: "Not allowed" }, 403);
      const to = e164(b.to); if (!to) return json({ error: "A ten-digit mobile number is needed" });
      // the scope's number whatever its status: a club's own, else the house number — an unverified toll-free may be refused by Twilio, and that answer is the point of the test
      const { data: ownRows } = tenant ? await admin.from("sms_numbers").select("*").eq("tenant", tenant).limit(1) : { data: null };
      const { data: houseRows } = await admin.from("sms_numbers").select("*").is("tenant", null).limit(1);
      const n = (ownRows && ownRows[0]) || (houseRows && houseRows[0]); if (!n) return json({ error: "No number to test from yet" });
      const c = await credsForNumber(n); if (!c) return json({ error: "not configured: add the Twilio account under Communications" });
      const doc = tenant ? await clubDoc(tenant) : null; const name = doc ? (doc.short || doc.name || "Club") : "Flagstick";
      const body = name + ": This is a test text from Flagstick — the number " + n.number + " is " + (n.status === "verified" ? "verified and " : "") + "working. Reply STOP to opt out.";
      const row: any = { tenant, org: "club", person_id: null, dir: "out", from_n: n.number, to_n: to, body, status: "queued", template: "test", by: who, created_at: now };
      try { const out = await twilio(c, "/Messages.json", { From: n.number, To: to, Body: body }); row.provider_sid = out.sid; row.status = out.status === "failed" || out.status === "undelivered" ? "failed" : "sent"; row.raw = { sid: out.sid, status: out.status, error_code: out.error_code || null, error_message: out.error_message || null, test: true }; }
      catch (e) { row.status = "failed"; row.raw = { error: String((e as Error).message || e), test: true }; }
      await admin.from("sms_messages").insert(row);
      if (row.status === "failed") return json({ error: "Twilio did not take it: " + (row.raw.error || row.raw.error_message || "failed") + (n.status !== "verified" ? " — the number is " + n.status + "; carriers block toll-free traffic until the verification is approved" : ""), number: n.number, status: n.status });
      return json({ ok: true, number: n.number, numberStatus: n.status, sid: row.provider_sid, twilio: row.raw.status, note: n.status !== "verified" ? "Accepted by Twilio; an unverified toll-free number may still be filtered by the carrier before it reaches the phone." : "" });
    }

    if (action === "send") {
      if (!tenant) return json({ error: "No club" });
      if (!canOrg(org)) return json({ error: "Your login may not text for this organization" }, 403);
      const doc = await clubDoc(tenant); const prefix = orgName(doc, org) + ": ";
      const n = await numberFor(tenant); if (!n) return json({ error: "No verified number yet — the house number or the club's own must be verified first" });
      const text = String(b.body || "").trim(); if (!text) return json({ error: "Nothing to send" });
      const to = (Array.isArray(b.to) ? b.to : []).slice(0, 500).map((x: any) => ({ person_id: x.person_id || null, phone: e164(x.phone), name: x.name || "" })).filter((x: any) => x.phone);
      if (!to.length) return json({ error: "No one with a mobile number" });
      const { data: cons } = await admin.from("sms_consent").select("phone,status").eq("tenant", tenant).in("phone", to.map((x: any) => x.phone));
      const okPhones = new Set((cons || []).filter((c: any) => c.status === "in").map((c: any) => c.phone));
      const results: any[] = []; let sent = 0, skipped = 0, failed = 0; const c = await credsForNumber(n);
      for (const r of to) {
        if (!b.test && !okPhones.has(r.phone)) { skipped++; continue; }
        const row: any = { tenant, org, person_id: r.person_id, dir: "out", from_n: n.number, to_n: r.phone, body: prefix + text, status: "queued", template: b.template || null, by: who, created_at: now };
        if (c) {
          try { const out = await twilio(c, "/Messages.json", { From: n.number, To: r.phone, Body: prefix + text }); row.provider_sid = out.sid; row.status = out.status === "failed" || out.status === "undelivered" ? "failed" : "sent"; row.raw = { sid: out.sid, status: out.status, error_code: out.error_code || null }; }
          catch (e) { row.status = "failed"; row.raw = { error: String((e as Error).message || e) }; }
        } else row.status = "sent";   // nothing configured: the row records it (local and test use)
        const { data } = await admin.from("sms_messages").insert(row).select("id,status"); results.push(data?.[0] || row); if (row.status === "failed") failed++; else sent++;
      }
      return json({ ok: true, sent, skipped, failed, from: n.number, prefix, results });
    }

    if (action === "reply") {
      const { data: m } = await admin.from("sms_messages").select("*").eq("id", String(b.message_id || "")).maybeSingle();
      if (!m) return json({ error: "No such message" });
      const t = m.tenant || tenant; if (!t) return json({ error: "Route the message to a club first" });
      const g2 = t === tenant ? grant : (await admin.from("tenant_users").select("role, orgs").eq("user_id", me.user.id).eq("tenant", t).maybeSingle()).data;
      const ok = isAdmin || g2?.role === "staff" || (g2?.role === "org" && Array.isArray(g2.orgs) && g2.orgs.includes(m.org || "club"));
      if (!ok) return json({ error: "Not allowed" }, 403);
      const { data: c } = await admin.from("sms_consent").select("status").eq("tenant", t).eq("phone", m.from_n).maybeSingle();
      if (c && c.status === "out") return json({ error: "They have opted out — no texts to this number until they text START" });
      const doc = await clubDoc(t); const prefix = orgName(doc, m.org || "club") + ": ";
      const text = String(b.body || "").trim(); if (!text) return json({ error: "Nothing to send" });
      const from = m.dir === "in" ? m.to_n : m.from_n, toN = m.dir === "in" ? m.from_n : m.to_n;
      const row: any = { tenant: t, org: m.org || "club", person_id: m.person_id, dir: "out", from_n: from, to_n: toN, body: prefix + text, status: "queued", reply_to: m.id, by: who, created_at: now };
      const { data: nr } = await admin.from("sms_numbers").select("*").eq("number", from).limit(1); const cr = await credsForNumber(nr?.[0] || { tenant: t });
      if (cr) { try { const out = await twilio(cr, "/Messages.json", { From: from, To: toN, Body: prefix + text }); row.provider_sid = out.sid; row.status = "sent"; row.raw = { sid: out.sid, status: out.status }; } catch (e) { row.status = "failed"; row.raw = { error: String((e as Error).message || e) }; } }
      else row.status = "sent";
      const { data } = await admin.from("sms_messages").insert(row).select("*");
      await admin.from("sms_messages").update({ read_at: now }).eq("id", m.id);
      return json({ ok: true, message: data?.[0] || row });
    }

    if (action === "mark_read") {
      const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, 500); if (!ids.length) return json({ ok: true });
      // the RLS on the hub's own client would do this too; through the function the org check is explicit
      const { data: ms } = await admin.from("sms_messages").select("id,tenant,org").in("id", ids);
      const okIds = (ms || []).filter((m: any) => isAdmin || (m.tenant === tenant && canOrg(m.org || "club"))).map((m: any) => m.id);
      if (okIds.length) await admin.from("sms_messages").update({ read_at: now }).in("id", okIds);
      return json({ ok: true, n: okIds.length });
    }

    if (action === "route") {
      if (!isAdmin) return json({ error: "Flagstick administrators only" }, 403);
      const { data: m } = await admin.from("sms_messages").select("*").eq("id", String(b.message_id || "")).maybeSingle(); if (!m) return json({ error: "No such message" });
      const t = String(b.tenant || ""); if (!t) return json({ error: "Choose a club" });
      const { data: hits } = await admin.rpc("sms_phone_lookup", { p_digits: m.from_n.replace(/\D/g, "") });
      const person = (hits || []).find((h: any) => h.tenant === t);
      await admin.from("sms_messages").update({ tenant: t, org: b.org ? String(b.org) : "club", person_id: person?.person_id || null, raw: { ...(m.raw || {}), routed_by: who, routed_at: now } }).eq("id", m.id);
      return json({ ok: true });
    }

    // the opt-in confirmation (what the carriers expect to see go out the moment someone says yes)
    const confirmOptIn = async (t: string, phone: string, personId: string | null, source: string) => {
      const n = await numberFor(t); if (!n) return;
      const doc = await clubDoc(t); const name = doc?.short || doc?.name || "The club";
      const body = name + ": You're signed up for texts from Flagstick on behalf of " + name + " and its organizations: tee times, pairings, scoring links, registration confirmations and account notices. Msg & data rates may apply, frequency varies. Reply STOP to opt out, HELP for help.";
      const row: any = { tenant: t, org: "club", person_id: personId, dir: "out", from_n: n.number, to_n: phone, body, status: "queued", template: "optin", by: source, created_at: now };
      const c = await credsForNumber(n);
      if (c) { try { const out = await twilio(c, "/Messages.json", { From: n.number, To: phone, Body: body }); row.provider_sid = out.sid; row.status = "sent"; row.raw = { sid: out.sid, status: out.status, optin: true }; } catch (e) { row.status = "failed"; row.raw = { error: String((e as Error).message || e), optin: true }; } }
      else row.status = "sent";
      await admin.from("sms_messages").insert(row);
    };
    if (action === "my_consent" || (action === "consent" && !isStaff && !b.person_id)) {
      if (!tenant) return json({ error: "No club" });
      const doc = await clubDoc(tenant); const m = (doc?.members || []).find((x: any) => String(x.email || "").toLowerCase() === email && email);
      if (!m) return json({ error: "Not a member of this club" }, 403);
      const phone = e164(b.phone || m.phone);
      if (action === "my_consent") { if (!phone) return json({ ok: true, phone: "", status: null, name: doc?.short || doc?.name }); const { data: c } = await admin.from("sms_consent").select("*").eq("tenant", tenant).eq("phone", phone).maybeSingle(); return json({ ok: true, phone, status: c?.status || null, name: doc?.short || doc?.name }); }
      if (!phone) return json({ error: "Add a mobile number to your record first — ask the office" });
      const { data: before } = await admin.from("sms_consent").select("status").eq("tenant", tenant).eq("phone", phone).maybeSingle();
      const row = { tenant, phone, person_id: m.id, status: b.ok ? "in" : "out", source: "portal", org: "club", at: now };
      const { error } = await admin.from("sms_consent").upsert(row, { onConflict: "tenant,phone" }); if (error) return json({ error: error.message });
      if (row.status === "in" && before?.status !== "in") await confirmOptIn(tenant, phone, m.id, "portal");
      return json({ ok: true, phone, status: row.status });
    }

    if (action === "consent") {
      if (!tenant || !canOrg(org)) return json({ error: "Not allowed" }, 403);
      const phone = e164(b.phone); if (!phone) return json({ error: "A ten-digit mobile number is needed" });
      const { data: before } = await admin.from("sms_consent").select("status").eq("tenant", tenant).eq("phone", phone).maybeSingle();
      const row = { tenant, phone, person_id: b.person_id ? String(b.person_id) : null, status: b.ok ? "in" : "out", source: String(b.source || "staff"), org, at: now };
      const { error } = await admin.from("sms_consent").upsert(row, { onConflict: "tenant,phone" }); if (error) return json({ error: error.message });
      if (row.status === "in" && before?.status !== "in") await confirmOptIn(tenant, phone, row.person_id, row.source);
      return json({ ok: true, phone, status: row.status });
    }

    return json({ error: "Unknown action" });
  } catch (e) { console.error("sms:", String((e as Error)?.message || e)); return json({ error: String((e as Error)?.message || e) }, 500); }
});
