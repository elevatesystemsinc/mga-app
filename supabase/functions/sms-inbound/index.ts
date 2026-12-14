// Flagstick — Twilio's inbound webhook (deploy as `sms-inbound`, JWT OFF: Twilio signs each request with the auth token).
//
// Every text that arrives on a Flagstick number lands here. In order: the request is checked against X-Twilio-Signature;
// the carrier keywords (STOP, START, HELP…) are recorded on the club's consent; the message is routed — the number it
// came to names the club when it is a club's own number; on the house number the sender's phone is matched to the last
// text we sent it (14 days), else to the one club directory that knows the phone; a phone two clubs know gets a prompt
// ("Reply 1 for X, 2 for Y") and the message waits in Flagstick's inbox (tenant null) until a digit arrives or an
// administrator routes it. The reply is TwiML; Twilio's own STOP / HELP auto-replies stay on.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const twiml = (msg?: string) => new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${msg ? "<Message>" + msg.replace(/[<&>]/g, (c) => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;" }[c] as string)) + "</Message>" : ""}</Response>`, { headers: { "Content-Type": "text/xml" } });
const STOP = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]), START = new Set(["START", "UNSTOP", "YES"]), HELP = new Set(["HELP", "INFO"]);
const DAY_MS = 86400000;

async function validSignature(req: Request, params: Record<string, string>, token: string, url: string) {
  const sig = req.headers.get("X-Twilio-Signature") || ""; if (!sig || !token) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(token), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const b64 = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return b64 === sig;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  try {
    const url = Deno.env.get("SUPABASE_URL")!, svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
    const form = await req.formData(); const p: Record<string, string> = {}; form.forEach((v, k) => { p[k] = String(v); });
    const selfUrl = url + "/functions/v1/sms-inbound";
    // the auth token of the account that holds the number (integrations-setup.sql: the club's own, Flagstick's house account), else the secret
    const { data: numRows } = await admin.from("sms_numbers").select("*").eq("number", String(p.To || "")).limit(1); const num = numRows?.[0] || null;
    // the clubs the house number is opened for (their staff write and answer on it): no "notices only" note for those
    const openTo: string[] = num && !num.tenant && Array.isArray(num.open_to) ? num.open_to : [];
    const tokens: string[] = [];
    const integTok = async (scope: string) => { const { data } = await admin.from("integrations").select("data").eq("scope", scope).eq("org", "club").eq("provider", "twilio").maybeSingle(); const d = data?.data; if (d?.auth_token && (!num?.account_sid || d.account_sid === num.account_sid)) tokens.push(String(d.auth_token)); };
    if (num?.tenant) await integTok(num.tenant);
    await integTok("flagstick");
    if (Deno.env.get("TWILIO_AUTH_TOKEN")) tokens.push(Deno.env.get("TWILIO_AUTH_TOKEN")!);
    let signed = false; for (const token of tokens) { if ((await validSignature(req, p, token, selfUrl)) || (await validSignature(req, p, token, req.url))) { signed = true; break; } }
    if (!signed) return new Response("forbidden", { status: 403 });
    const from = p.From || "", to = p.To || "", body = String(p.Body || "").trim(), now = new Date().toISOString();
    const media = Number(p.NumMedia || 0) > 0 ? Array.from({ length: Number(p.NumMedia) }, (_, i) => ({ url: p["MediaUrl" + i], type: p["MediaContentType" + i] })) : null;
    const raw = { sid: p.MessageSid, from, to, opt: p.OptOutType || null, city: p.FromCity || null, state: p.FromState || null };
    const house = !num || !num.tenant; const digits = from.replace(/\D/g, "");

    // keywords: STOP / START / HELP — recorded on every club that holds this phone on this number
    const word = body.toUpperCase().replace(/[^A-Z]/g, "");
    const kw = p.OptOutType ? p.OptOutType.toUpperCase() : (STOP.has(word) ? "STOP" : START.has(word) ? "START" : HELP.has(word) ? "HELP" : "");
    if (kw === "STOP" || kw === "START") {
      let tenants: string[] = [];
      if (!house) tenants = [num.tenant];
      else { const { data: c } = await admin.from("sms_consent").select("tenant").eq("phone", from); tenants = [...new Set((c || []).map((x: any) => x.tenant))];
        if (!tenants.length) { const { data: hits } = await admin.rpc("sms_phone_lookup", { p_digits: digits }); tenants = [...new Set((hits || []).map((h: any) => h.tenant))]; } }
      for (const t of tenants) { const { data: hits } = await admin.rpc("sms_phone_lookup", { p_digits: digits }); const person = (hits || []).find((h: any) => h.tenant === t);
        await admin.from("sms_consent").upsert({ tenant: t, phone: from, person_id: person?.person_id || null, status: kw === "STOP" ? "out" : "in", source: "keyword", org: "club", at: now }, { onConflict: "tenant,phone" }); }
      await admin.from("sms_messages").insert({ tenant: tenants[0] || null, org: "club", dir: "in", from_n: from, to_n: to, body, status: "received", provider_sid: p.MessageSid || null, read_at: now, raw: { ...raw, keyword: kw, tenants }, created_at: now });
      return twiml();   // Twilio's own confirmation goes out
    }
    if (kw === "HELP") { await admin.from("sms_messages").insert({ tenant: house ? null : num.tenant, org: "club", dir: "in", from_n: from, to_n: to, body, status: "received", provider_sid: p.MessageSid || null, read_at: now, raw: { ...raw, keyword: kw }, created_at: now }); return twiml(); }

    // a digit answering a routing prompt
    if (/^[1-9]$/.test(body)) {
      const since = new Date(Date.now() - DAY_MS).toISOString();
      const { data: pend } = await admin.from("sms_messages").select("*").is("tenant", null).eq("from_n", from).eq("dir", "in").gte("created_at", since).order("created_at", { ascending: false }).limit(1);
      const m = pend?.[0]; const cands = m?.raw?.candidates || [];
      if (m && cands.length) { const c = cands[Number(body) - 1]; if (c) { await admin.from("sms_messages").update({ tenant: c.tenant, org: "club", person_id: c.person_id || null, raw: { ...(m.raw || {}), routed: "prompt" } }).eq("id", m.id);
          await admin.from("sms_messages").insert({ tenant: c.tenant, org: "club", person_id: c.person_id || null, dir: "in", from_n: from, to_n: to, body, status: "received", provider_sid: p.MessageSid || null, read_at: now, raw: { ...raw, prompt_answer: true }, created_at: now }); return twiml("Flagstick Golf: Thanks — your message was passed to " + c.club + (openTo.includes(c.tenant) ? "." : ". This number sends notices only; contact the club for a reply.")); } }
    }

    // routing
    let tenant: string | null = null, org = "club", person: string | null = null, reply_to: string | null = null; const extra: any = {};
    const since = new Date(Date.now() - 14 * DAY_MS).toISOString();
    let q = admin.from("sms_messages").select("id,tenant,org,person_id").eq("to_n", from).eq("dir", "out").gte("created_at", since).order("created_at", { ascending: false }).limit(1);
    if (!house) q = q.eq("tenant", num.tenant);
    const { data: last } = await q; const l = last?.[0];
    if (l && l.tenant) { tenant = l.tenant; org = l.org || "club"; person = l.person_id || null; reply_to = l.id; extra.routed = "thread"; }
    else {
      const { data: hits } = await admin.rpc("sms_phone_lookup", { p_digits: digits }); const H = (hits || []) as any[];
      if (!house) { tenant = num.tenant; const h = H.find((x) => x.tenant === tenant); person = h?.person_id || null; extra.routed = "number"; }
      else { const byT = [...new Map(H.map((h) => [h.tenant, h])).values()];
        if (byT.length === 1) { tenant = byT[0].tenant; person = byT[0].person_id; extra.routed = "directory"; }
        else if (byT.length > 1) { extra.candidates = byT.map((h) => ({ tenant: h.tenant, person_id: h.person_id, club: h.club })); } }
    }
    await admin.from("sms_messages").insert({ tenant, org, person_id: person, dir: "in", from_n: from, to_n: to, body, media, status: "received", provider_sid: p.MessageSid || null, reply_to, raw: { ...raw, ...extra }, created_at: now });
    if (extra.candidates) return twiml("Flagstick Golf: which club is this for? " + extra.candidates.map((c: any, i: number) => "Reply " + (i + 1) + " for " + c.club).join(", ") + ".");
    // the house number sends Flagstick's own notices and takes no typed reply from a club: say so, once a day per phone
    // … unless the number is opened for that club (sms_numbers.open_to): its staff answer in the thread
    if (house && tenant && !openTo.includes(tenant)) {
      const day = new Date(Date.now() - DAY_MS).toISOString();
      const { data: told } = await admin.from("sms_messages").select("id").eq("to_n", from).eq("from_n", to).eq("template", "noreply").gte("created_at", day).limit(1);
      if (!(told && told[0])) { const note = "Flagstick Golf: Thanks — your message was passed to your club. This number sends notices only; contact the club for a reply. Reply STOP to opt out.";
        await admin.from("sms_messages").insert({ tenant, org, person_id: person, dir: "out", from_n: to, to_n: from, body: note, status: "sent", template: "noreply", by: "auto", created_at: now });
        return twiml(note); }
    }
    return twiml();
  } catch (e) { return new Response(String((e as Error)?.message || e), { status: 500 }); }
});
