// Flagstick — outgoing e-mail for a club or an organization, white-labelled. Deploy as the Edge Function `mail`.
//
// Who sends: a staff login of the tenant, a Flagstick admin, or an organization (board) login for its own org.
// From whom: the organization's row in mail_settings (Settings → Outgoing e-mail), falling back to the club's row,
// then to Flagstick (MAIL_FROM). How: provider 'resend' (https://resend.com — secret RESEND_API_KEY; a club's own
// domain once verified there) or 'm365' (the organization's Microsoft 365: an Azure app registration with the Graph
// application permission Mail.Send, client credentials stored on the row; the mail goes out of `mailbox`).
//
//   POST {tenant, org?, to, subject, text, html?, reply_to?, attachments?: [{filename, content (base64)}]} → {ok, id, from} | {error}
//   reply_to (single and broadcast): replies to this message go there instead of the organization's reply address
//   POST {action:'broadcast', tenant, org?, to:[{email, name?}] (≤ 200 a call), subject, text, html?, notice_id?} → {ok, sent, failed, errors:[{to, error}], from, via}
//        the Communications hub's notices: one message per recipient through the organization's sender (Resend in batches of 100, Graph one by one).
//        With a notice_id every recipient gets a `notice_recipients` row (notice-tracking.sql) and a tracking pixel (mail-open) in the HTML;
//        Resend's message ids are kept so mail-events (its webhook) can mark delivered / bounced / opened.
//   POST {action:'bounces', tenant, org, notice_id} → {ok, bounced, checked}: an organization on Microsoft 365 — the mailbox's inbox is read
//        for non-delivery reports since the notice went out (Graph, application permission Mail.Read) and the bounced recipients marked.
//
// Where an organization sends from (comms-setup.sql, mail_settings.mode): 'flagstick' = the house address (fs_settings 'mail',
// else MAIL_FROM), 'club' = the club's own sender — allowed only while the club's row says share_domain —, 'own' = its own
// domain through Flagstick's mailer (a Resend domain it verified: `domain` / `domain_status`) or its own Microsoft 365.
// Domain actions (Resend): {action:'domain_add', tenant, org, domain} → the DNS records to add; 'domain_status' / 'domain_verify';
// 'house_domain' / 'house_status' (Flagstick admins; the house domain lives in fs_settings 'mail').
// Keys (integrations-setup.sql, entered in the software): a Resend key is the organization's own row in `integrations` → the
// club's → Flagstick's house row → the RESEND_API_KEY secret; a Microsoft 365 client secret is the organization's m365 row,
// else the legacy mail_settings.m365_secret column. Nothing need be set on the function once the house key is in the portal.
// The house e-mail (fs_settings 'mail') goes out through Flagstick's own Microsoft 365 when `provider` is 'm365' (mailbox, the
// Azure ids on the row, the secret in the integrations row scope 'flagstick' / m365), else through Resend as before.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
type Att = { filename: string; content: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const internal = !!jwt && jwt === svc;   // another Edge Function (payments: a public booking's confirmation) calling as the service role
    const { data: me, error: e0 } = internal ? { data: { user: { id: "" } }, error: null } : await admin.auth.getUser(jwt);
    if (e0 || !me?.user) return json({ error: "Not signed in" }, 401);
    const b = await req.json();
    const tenant = String(b.tenant || ""), org = String(b.org || "club"), action = String(b.action || "");
    const { data: isAdmin } = internal ? { data: { user_id: "" } } : await admin.from("flagstick_admins").select("user_id").eq("user_id", me.user.id).maybeSingle();
    if (!isAdmin) {
      const { data: g } = await admin.from("tenant_users").select("role, orgs").eq("user_id", me.user.id).eq("tenant", tenant).maybeSingle();
      const ok = g?.role === "staff" || (g?.role === "org" && Array.isArray(g.orgs) && g.orgs.includes(org));
      if (!ok) return json({ error: "Your login may not send e-mail for this organization" }, 403);
    }
    // ---- the keys, from the integrations table (the hub's Communications pages), falling back to the function's secrets
    const integ = async (scope: string, o: string, provider: string) => (await admin.from("integrations").select("data,status").eq("scope", scope).eq("org", o).eq("provider", provider).maybeSingle()).data;
    const houseKey = async () => (await integ("flagstick", "club", "resend"))?.data?.api_key || Deno.env.get("RESEND_API_KEY") || "";
    const keyFor = async (tn: string, o: string) => { if (!tn) return houseKey(); const own = await integ(tn, o, "resend"); if (own?.data?.api_key) return own.data.api_key; if (o !== "club") { const c = await integ(tn, "club", "resend"); if (c?.data?.api_key) return c.data.api_key; } return houseKey(); };
    const resend = async (key: string, path: string, method = "GET", body?: unknown) => { if (!key) throw new Error("not configured: add Flagstick's Resend API key under Communications in the portal"); const r = await fetch("https://api.resend.com" + path, { method, headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); const out = await r.json().catch(() => ({})); if (!r.ok) throw new Error(out?.message || ("Resend " + r.status)); return out; };
    const dnsOf = (d: any) => (d?.records || []).map((r: any) => ({ type: r.type, name: r.name, value: r.value, ttl: r.ttl, status: r.status, record: r.record }));
    const house = async () => (await admin.from("fs_settings").select("value").eq("key", "mail").maybeSingle()).data?.value || {};
    // ---- bounces: the Microsoft 365 mailbox's non-delivery reports since the notice went out → notice_recipients.status 'bounced'
    if (action === "bounces") {
      if (!tenant) return json({ error: "No club" });
      const nid = String(b.notice_id || ""); if (!nid) return json({ error: "No notice" });
      const { data: n } = await admin.from("notices").select("id, created_at, org").eq("id", nid).eq("tenant", tenant).maybeSingle();
      if (!n) return json({ error: "No such notice" });
      const { data: rcpts } = await admin.from("notice_recipients").select("id, email, status").eq("notice_id", nid);
      const { data: own0 } = await admin.from("mail_settings").select("*").eq("tenant", tenant).eq("org", org).maybeSingle();
      const { data: club0 } = org !== "club" ? await admin.from("mail_settings").select("*").eq("tenant", tenant).eq("org", "club").maybeSingle() : { data: own0 };
      const mode0 = (r: any) => r ? (r.mode || ((r.from_email || r.provider === "m365") ? "own" : "flagstick")) : "flagstick";
      let c: any = null;
      if (mode0(own0) === "own" && own0?.provider === "m365") c = own0; else if (mode0(own0) === "club" && club0?.share_domain && club0?.provider === "m365") c = club0;
      if (!c) { const H0 = await house(); if (H0.provider === "m365") c = { ...H0, org: "club", house: true }; }
      if (!c) return json({ ok: true, bounced: 0, checked: 0, via: "resend", note: "Bounces for a Resend sender arrive through its webhook" });
      const secret = c.house ? (await integ("flagstick", "club", "m365"))?.data?.secret || "" : ((await integ(tenant, c.org, "m365"))?.data?.secret || c.m365_secret || "");
      if (!c.m365_tenant || !c.m365_client || !secret || !c.mailbox) return json({ error: "Microsoft 365 is not fully set up" });
      const tok = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(c.m365_tenant)}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: c.m365_client, client_secret: secret, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }) });
      const tj = await tok.json().catch(() => ({})); if (!tok.ok || !tj.access_token) return json({ error: "Microsoft 365 sign-in failed: " + (tj.error_description || tj.error || tok.status) });
      const since = new Date(new Date(n.created_at).getTime() - 60000).toISOString();
      const q = `$filter=receivedDateTime ge ${since}&$orderby=receivedDateTime desc&$top=100&$select=subject,bodyPreview,receivedDateTime,from`;
      const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(c.mailbox)}/mailFolders/inbox/messages?${q}`, { headers: { Authorization: "Bearer " + tj.access_token } });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: "Could not read the mailbox: " + (out?.error?.message || r.status) + (r.status === 403 ? " — the Azure app needs the application permission Mail.Read (admin consent)" : "") });
      const ndrs = (out.value || []).filter((m: any) => /^(undeliverable|delivery has failed|delivery status notification|mail delivery failed|returned mail)/i.test(String(m.subject || "")) || /postmaster|mailer-daemon/i.test(String(m.from?.emailAddress?.address || "")));
      const byEmail = new Map((rcpts || []).map((x: any) => [String(x.email).toLowerCase(), x]));
      let bounced = 0; const hit = new Set<string>();
      for (const m of ndrs) { const txt = String(m.subject || "") + " " + String(m.bodyPreview || ""); const found = txt.toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g) || [];
        for (const e of found) { const x = byEmail.get(e); if (x && !hit.has(e)) { hit.add(e); if (x.status !== "bounced") { bounced++; await admin.from("notice_recipients").update({ status: "bounced", error: String(m.subject || "Undeliverable").slice(0, 200), updated_at: new Date().toISOString() }).eq("id", x.id); } } } }
      return json({ ok: true, bounced, checked: ndrs.length, via: "m365" });
    }
    // ---- the domain actions (Resend): a club's or an organization's own domain, or Flagstick's house domain
    if (action && action !== "broadcast") {
      const now = new Date().toISOString();
      if (action === "house_domain" || action === "house_status") {
        if (!isAdmin) return json({ error: "Flagstick administrators only" }, 403);
        const h = await house(); let d: any; const hk = await houseKey();
        try { if (action === "house_domain") { const name = String(b.domain || "").trim().toLowerCase(); if (!name) return json({ error: "A domain is needed" }); d = await resend(hk, "/domains", "POST", { name }); }
          else { if (!h.domain_id) return json({ ok: true, house: h }); if (b.verify) await resend(hk, "/domains/" + h.domain_id + "/verify", "POST"); d = await resend(hk, "/domains/" + h.domain_id); } }
        catch (e) { return json({ error: String((e as Error).message || e) }); }
        const v = { ...h, domain: d.name || h.domain, domain_id: d.id || h.domain_id, domain_status: d.status === "verified" ? "verified" : (d.status || "pending"), dns: dnsOf(d), checked: now };
        await admin.from("fs_settings").upsert({ key: "mail", value: v, updated_at: now }, { onConflict: "key" });
        return json({ ok: true, house: v });
      }
      if (!tenant) return json({ error: "No club" });
      const { data: row } = await admin.from("mail_settings").select("*").eq("tenant", tenant).eq("org", org).maybeSingle();
      const ok2 = await keyFor(tenant, org);
      if (action === "domain_add") {
        const name = String(b.domain || "").trim().toLowerCase(); if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(name)) return json({ error: "That is not a domain" });
        let d: any; try { d = await resend(ok2, "/domains", "POST", { name }); } catch (e) { return json({ error: String((e as Error).message || e) }); }
        const patch = { tenant, org, mode: "own", provider: "resend", domain: d.name || name, domain_id: d.id, domain_status: d.status === "verified" ? "verified" : "pending", dns: dnsOf(d), updated_at: now };
        const { error } = await admin.from("mail_settings").upsert({ ...(row || {}), ...patch }, { onConflict: "tenant,org" }); if (error) return json({ error: error.message });
        return json({ ok: true, row: { ...(row || {}), ...patch } });
      }
      if (action === "domain_status" || action === "domain_verify") {
        if (!row?.domain_id) return json({ error: "No domain on this organization yet" });
        let d: any; try { if (action === "domain_verify") await resend(ok2, "/domains/" + row.domain_id + "/verify", "POST"); d = await resend(ok2, "/domains/" + row.domain_id); } catch (e) { return json({ error: String((e as Error).message || e) }); }
        const patch = { domain_status: d.status === "verified" ? "verified" : (d.status || "pending"), dns: dnsOf(d), updated_at: now };
        await admin.from("mail_settings").update(patch).eq("tenant", tenant).eq("org", org);
        return json({ ok: true, row: { ...row, ...patch } });
      }
      return json({ error: "Unknown action" });
    }
    const { data: t } = await admin.from("tenants").select("name, login_email").eq("slug", tenant).maybeSingle();
    const okAddr = (x: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x);
    const broadcast = action === "broadcast";
    const tos: string[] = broadcast ? [...new Set((Array.isArray(b.to) ? b.to : []).slice(0, 200).map((x: any) => String((x && x.email) || x || "").trim().toLowerCase()).filter(okAddr))] : [String(b.to || "").trim()];
    const to = tos[0] || "";
    if (!broadcast && !okAddr(to)) return json({ error: "Bad address" });
    if (broadcast && !tos.length) return json({ error: "No valid addresses" });
    // the sender: the organization's own (mode 'own'), the club's when the club shares its domain (mode 'club'), else Flagstick's house address
    const { data: own } = tenant ? await admin.from("mail_settings").select("*").eq("tenant", tenant).eq("org", org).maybeSingle() : { data: null };
    const { data: clubRow } = tenant && org !== "club" ? await admin.from("mail_settings").select("*").eq("tenant", tenant).eq("org", "club").maybeSingle() : { data: own };
    const modeOf = (r: any) => r ? (r.mode || ((r.from_email || r.provider === "m365") ? "own" : "flagstick")) : "flagstick";
    // the Microsoft 365 secret: the integrations row (entered in the hub), else the legacy column
    const secretOf = async (r: any) => r ? ((await integ(tenant, r.org, "m365"))?.data?.secret || r.m365_secret || "") : "";
    if (own && own.provider === "m365") own.m365_secret = await secretOf(own);
    if (clubRow && clubRow !== own && clubRow.provider === "m365") clubRow.m365_secret = await secretOf(clubRow);
    const ready = (r: any) => !!r && (r.provider === "m365" ? !!(r.m365_tenant && r.m365_client && r.m365_secret && r.mailbox) : !!(r.from_email && (!r.domain || r.domain_status === "verified")));
    let ms: any = null, viaClub = false;
    if (modeOf(own) === "own" && ready(own)) ms = own;
    else if (modeOf(own) === "club" && org !== "club" && clubRow && clubRow.share_domain && modeOf(clubRow) === "own" && ready(clubRow)) { ms = { ...clubRow, from_name: own?.from_name || clubRow.from_name, reply_to: own?.reply_to || clubRow.reply_to, from_email: own?.from_email && own.from_email.split("@")[1] === (clubRow.from_email || "").split("@")[1] ? own.from_email : clubRow.from_email, mailbox: own?.mailbox || clubRow.mailbox }; viaClub = true; }
    const H = ms ? null : await house();
    const subject = String(b.subject || (t?.name || "Flagstick")).slice(0, 200), text = String(b.text || ""), html = b.html ? String(b.html) : undefined;
    const atts: Att[] = Array.isArray(b.attachments) ? b.attachments.slice(0, 5).map((a: Att) => ({ filename: String(a.filename || "file.pdf"), content: String(a.content || "") })) : [];
    // reply_to on the call = where replies to THIS message go (the sender typed it: a pro sending the pairings from someone else's login); else the organization's
    const askedReply = String(b.reply_to || "").trim();
    if (askedReply && !okAddr(askedReply)) return json({ error: "The reply-to address does not look right" });
    const fromName = ms?.from_name || (H && H.from_name) || t?.name || "Flagstick", replyTo = askedReply || ms?.reply_to || own?.reply_to || (H && H.reply_to) || t?.login_email || undefined;
    // delivery tracking (notice-tracking.sql): a row per recipient and a pixel per message when the hub names the notice
    const noticeId = broadcast && /^[0-9a-f-]{36}$/i.test(String(b.notice_id || "")) ? String(b.notice_id) : "";
    const rcptId: Record<string, string> = {};
    if (noticeId) { const rows = tos.map((e) => ({ tenant, org, notice_id: noticeId, email: e, status: "sent" })); const { data: ins } = await admin.from("notice_recipients").insert(rows).select("id, email"); (ins || []).forEach((x: any) => { rcptId[x.email] = x.id; }); }
    const htmlFor = (addr: string) => { if (!html || !noticeId || !rcptId[addr]) return html; const px = `<img src="${url}/functions/v1/mail-open?n=${noticeId}&r=${rcptId[addr]}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0">`; return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, px + "</body>") : html + px; };
    const markFailed = async (addr: string, err: string) => { if (rcptId[addr]) await admin.from("notice_recipients").update({ status: "failed", error: err.slice(0, 300), updated_at: new Date().toISOString() }).eq("id", rcptId[addr]); };
    const markId = async (addr: string, id: string) => { if (rcptId[addr] && id) await admin.from("notice_recipients").update({ message_id: id }).eq("id", rcptId[addr]); };

    // Microsoft 365 (Graph, client credentials): an organization's own, or Flagstick's house mailbox
    const viaM365 = async (c: any, house: boolean) => {
      if (!c.m365_tenant || !c.m365_client || !c.m365_secret || !c.mailbox) return json({ error: (house ? "Flagstick's Microsoft 365" : "Microsoft 365") + " is not fully set up: tenant id, client id, secret and the sending mailbox are needed" });
      const tok = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(c.m365_tenant)}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: c.m365_client, client_secret: c.m365_secret, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }) });
      const tj = await tok.json().catch(() => ({}));
      if (!tok.ok || !tj.access_token) return json({ error: "Microsoft 365 sign-in failed: " + (tj.error_description || tj.error || tok.status) });
      const fromAddr = c.from_email || c.mailbox;
      const one = async (addr: string): Promise<string> => {   // "" = sent, else the reason
        const h1 = htmlFor(addr); const message = { subject, body: { contentType: h1 ? "HTML" : "Text", content: h1 || text }, toRecipients: [{ emailAddress: { address: addr } }],
          from: { emailAddress: { address: fromAddr, name: fromName } }, replyTo: replyTo ? [{ emailAddress: { address: replyTo } }] : undefined,
          attachments: atts.map((a) => ({ "@odata.type": "#microsoft.graph.fileAttachment", name: a.filename, contentType: a.filename.endsWith(".pdf") ? "application/pdf" : "application/octet-stream", contentBytes: a.content })) };
        const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(c.mailbox)}/sendMail`, { method: "POST", headers: { Authorization: "Bearer " + tj.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ message, saveToSentItems: !broadcast }) });
        if (!r.ok) { const e = await r.json().catch(() => ({})); return "Microsoft 365 refused the message: " + (e?.error?.message || r.status); }
        return "";
      };
      if (!broadcast) { const err = await one(to); if (err) return json({ error: err }); return json({ ok: true, id: "m365", via: "m365", from: fromAddr, viaClub, house }); }
      let sent = 0; const errors: any[] = [];
      for (let i = 0; i < tos.length; i += 4) { const part = tos.slice(i, i + 4); const rs = await Promise.all(part.map((a) => one(a).catch((e) => String(e?.message || e)))); for (let j = 0; j < rs.length; j++) { const err = rs[j]; if (err) { errors.push({ to: part[j], error: err }); await markFailed(part[j], err); } else sent++; } }
      return json({ ok: true, sent, failed: errors.length, errors, via: "m365", from: fromAddr, viaClub, house, tracked: !!noticeId });
    };
    if (ms?.provider === "m365") return viaM365(ms, false);
    if (H && H.provider === "m365") { const secret = (await integ("flagstick", "club", "m365"))?.data?.secret || ""; return viaM365({ ...H, m365_secret: secret }, true); }
    const key = ms ? await keyFor(tenant, viaClub ? "club" : org) : await houseKey();
    if (!key) return json({ error: "not configured: add Flagstick's Resend API key under Communications in the portal" });
    const houseFrom = H && H.from_email && (!H.domain || H.domain_status === "verified") ? `${String(H.from_name || "Flagstick").replace(/[<>"]/g, "")} <${H.from_email}>` : (Deno.env.get("MAIL_FROM") || "Flagstick <statements@flagstickhub.com>");
    const from = ms?.from_email ? `${fromName.replace(/[<>"]/g, "")} <${ms.from_email}>` : houseFrom;
    if (broadcast) {   // Resend's batch endpoint takes up to 100 messages a call
      let sent = 0; const errors: any[] = [];
      for (let i = 0; i < tos.length; i += 100) { const part = tos.slice(i, i + 100);
        const r = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(part.map((addr) => ({ from, to: [addr], subject, text, html: htmlFor(addr), reply_to: replyTo }))) });
        const out = await r.json().catch(() => ({}));
        if (!r.ok) { for (const addr of part) { const e = out?.message || ("Mail failed (" + r.status + ")"); errors.push({ to: addr, error: e }); await markFailed(addr, e); } }
        else { sent += part.length; const ids = (out?.data || []); for (let j = 0; j < part.length; j++) await markId(part[j], String(ids[j]?.id || "")); } }
      return json({ ok: true, sent, failed: errors.length, errors, via: "resend", from, viaClub, tracked: !!noticeId });
    }
    const payload: Record<string, unknown> = { from, to: [to], subject, text, html, reply_to: replyTo, attachments: atts.length ? atts : undefined };
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: out?.message || ("Mail failed (" + r.status + ")") });
    return json({ ok: true, id: out?.id, via: "resend", from, viaClub });
  } catch (e) { console.error("mail:", String((e as Error)?.message || e)); return json({ error: String((e as Error)?.message || e) }, 500); }
});
