// Flagstick — API keys entered in the software (deploy as `integrations`, JWT on). integrations-setup.sql.
//
// The keys live in the `integrations` table, which only the service role reads; this function writes them, checks them live
// against the provider, and answers the hub a masked label and a status — never the secret.
//
//   POST {action, tenant?, org?, provider, …}
//   list   {tenant?}                        the rows the caller may see, masked (no tenant = Flagstick's house keys, admins only)
//   set    {tenant?, org?, provider, data}  store + check: resend {api_key} · twilio {account_sid, auth_token} · m365 {secret, tenant_id?, client_id?}
//                                           · band {client_id, client_secret} (Flagstick's BAND app, house only; an organization's own band row is written by the `band` function)
//                                           (an m365 row also writes the ids onto mail_settings and clears the legacy m365_secret column)
//   test   {tenant?, org?, provider}        re-run the check on what is stored
//   clear  {tenant?, org?, provider}        delete the row
//
// Who: a Flagstick admin (any scope), a staff login of the club (its tenant, any organization), a board login for its own
// organization's m365 / resend. Twilio is a club-level account (org 'club').
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const PROVIDERS = new Set(["resend", "twilio", "m365", "band"]);
const tail = (s: string, n = 4) => s.length > n ? s.slice(-n) : s;
const labelOf = (provider: string, d: any) => provider === "resend" ? "re_…" + tail(String(d.api_key || "")) : provider === "twilio" ? "AC…" + tail(String(d.account_sid || "")) : provider === "band" ? "app " + String(d.client_id || "") : "secret ending " + tail(String(d.secret || ""));
const mask = (r: any) => r ? ({ id: r.id, scope: r.scope, org: r.org, provider: r.provider, label: r.label, status: r.status, message: r.message, checked_at: r.checked_at, updated_at: r.updated_at, updated_by: r.updated_by, has: true }) : null;

// the live checks — a key that cannot reach the provider is kept but marked failed, so the page says what is wrong
async function check(provider: string, d: any, ctx: { m365_tenant?: string; m365_client?: string }): Promise<{ ok: boolean; message: string }> {
  try {
    if (provider === "resend") {
      if (!/^re_[A-Za-z0-9_]{8,}$/.test(String(d.api_key || ""))) return { ok: false, message: "That does not look like a Resend API key (re_…)" };
      const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: "Bearer " + d.api_key } });
      if (!r.ok) { const e = await r.json().catch(() => ({})); return { ok: false, message: "Resend refused the key: " + (e?.message || r.status) }; }
      const out = await r.json().catch(() => ({})); const n = (out?.data || []).length;
      return { ok: true, message: "Connected · " + n + " domain" + (n === 1 ? "" : "s") + " on the account" };
    }
    if (provider === "twilio") {
      const sid = String(d.account_sid || ""), tok = String(d.auth_token || "");
      if (!/^AC[0-9a-f]{32}$/i.test(sid)) return { ok: false, message: "The Account SID starts with AC and is 34 characters" };
      if (tok.length < 16) return { ok: false, message: "The auth token is missing" };
      const r = await fetch("https://api.twilio.com/2010-04-01/Accounts/" + sid + ".json", { headers: { Authorization: "Basic " + btoa(sid + ":" + tok) } });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, message: "Twilio refused the credentials: " + (out?.message || r.status) };
      return { ok: true, message: "Connected · " + (out.friendly_name || sid) + (out.status && out.status !== "active" ? " (" + out.status + ")" : "") };
    }
    if (provider === "band") {
      // BAND has no call that checks an app without a user signing in; the shape is checked here, the first Connect proves it
      if (!/^\d{3,}$/.test(String(d.client_id || ""))) return { ok: false, message: "The client ID is the number on developers.band.us → My Apps" };
      if (String(d.client_secret || "").length < 8) return { ok: false, message: "The client secret is missing" };
      return { ok: true, message: "Saved · proven the first time an organization connects a BAND account" };
    }
    if (provider === "m365") {
      const t = String(ctx.m365_tenant || ""), c = String(ctx.m365_client || ""), s = String(d.secret || "");
      if (!t || !c) return { ok: false, message: "The Azure tenant id and the app (client) id are needed first" };
      if (!s) return { ok: false, message: "The client secret is missing" };
      const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(t)}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: c, client_secret: s, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || !out.access_token) return { ok: false, message: "Microsoft 365 sign-in failed: " + (out.error_description || out.error || r.status).toString().split("\n")[0].slice(0, 200) };
      return { ok: true, message: "Connected · the app signs in (Mail.Send must be granted with admin consent)" };
    }
    return { ok: false, message: "Unknown provider" };
  } catch (e) { return { ok: false, message: "Could not reach the provider: " + String((e as Error).message || e) }; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: me, error: e0 } = await admin.auth.getUser(jwt);
    if (e0 || !me?.user) return json({ error: "Not signed in" }, 401);
    const b = await req.json();
    const action = String(b.action || ""), tenant = b.tenant ? String(b.tenant) : "", org = b.org ? String(b.org) : "club", provider = String(b.provider || "");
    const scope = tenant || "flagstick";
    const { data: isAdminRow } = await admin.from("flagstick_admins").select("user_id").eq("user_id", me.user.id).maybeSingle();
    const isAdmin = !!isAdminRow;
    const grant = tenant ? (await admin.from("tenant_users").select("role, orgs").eq("user_id", me.user.id).eq("tenant", tenant).maybeSingle()).data : null;
    const isStaff = isAdmin || grant?.role === "staff";
    const canOrg = (o: string) => isStaff || (grant?.role === "org" && Array.isArray(grant.orgs) && grant.orgs.includes(o));
    if (!tenant && !isAdmin) return json({ error: "Flagstick administrators only" }, 403);
    const who = String(me.user.email || "").toLowerCase(), now = new Date().toISOString();

    if (action === "list") {
      if (tenant && !(isStaff || grant?.role === "org")) return json({ error: "Not allowed" }, 403);
      const { data } = await admin.from("integrations").select("*").eq("scope", scope);
      const rows = (data || []).filter((r: any) => isStaff || canOrg(r.org)).map(mask);
      // what the house holds, so a club's page can say "Flagstick's account" with confidence
      const { data: houseRows } = tenant ? await admin.from("integrations").select("provider,status").eq("scope", "flagstick") : { data: null };
      const house: Record<string, string> = {}; (houseRows || []).forEach((r: any) => { house[r.provider] = r.status; });
      if (!house.resend && Deno.env.get("RESEND_API_KEY")) house.resend = "env";
      if (!house.twilio && Deno.env.get("TWILIO_ACCOUNT_SID") && Deno.env.get("TWILIO_AUTH_TOKEN")) house.twilio = "env";
      const hm = tenant ? (await admin.from("fs_settings").select("value").eq("key", "mail").maybeSingle()).data?.value || {} : {};
      const houseMail = hm.provider === "m365" ? (hm.mailbox ? "Microsoft 365 · " + hm.mailbox : "Microsoft 365") : (hm.from_email ? "Resend · " + hm.from_email : "");
      return json({ ok: true, rows, house, houseMail });
    }

    if (!PROVIDERS.has(provider)) return json({ error: "Unknown provider" });
    if (provider === "twilio" && org !== "club") return json({ error: "A Twilio account belongs to the club" });
    if (provider === "band" && tenant) return json({ error: "An organization connects BAND under Settings → Communications; the app itself is Flagstick's" });
    if (!canOrg(org)) return json({ error: "Your login may not change this organization's keys" }, 403);
    const { data: existing } = await admin.from("integrations").select("*").eq("scope", scope).eq("org", org).eq("provider", provider).maybeSingle();
    const msRow = async () => tenant ? (await admin.from("mail_settings").select("*").eq("tenant", tenant).eq("org", org).maybeSingle()).data : null;

    if (action === "clear") {
      if (existing) await admin.from("integrations").delete().eq("id", existing.id);
      return json({ ok: true });
    }

    if (action === "set" || action === "test") {
      const d: any = action === "set" ? (b.data || {}) : (existing?.data || {});
      if (action === "test" && !existing) return json({ error: "Nothing saved to test" });
      let data: any = {};
      if (provider === "resend") data = { api_key: String(d.api_key || "").trim() };
      else if (provider === "twilio") data = { account_sid: String(d.account_sid || "").trim(), auth_token: String(d.auth_token || "").trim() };
      else if (provider === "band") data = { client_id: String(d.client_id || "").trim(), client_secret: String(d.client_secret || "").trim() };
      else data = { secret: String(d.secret || "").trim() };
      // a blank box keeps the stored secret
      if (action === "set" && existing) { for (const k of Object.keys(data)) if (!data[k] && existing.data?.[k]) data[k] = existing.data[k]; }
      let ctx: any = {};
      if (provider === "m365") {
        // the ids ride on the organization's mail_settings row, or on fs_settings 'mail' for Flagstick's own house mailbox
        const ms = tenant ? await msRow() : (await admin.from("fs_settings").select("value").eq("key", "mail").maybeSingle()).data?.value || {};
        ctx = { m365_tenant: String(d.tenant_id || ms?.m365_tenant || ""), m365_client: String(d.client_id || ms?.m365_client || "") };
        if (action === "set" && tenant) {
          const patch: any = { tenant, org, provider: "m365", m365_tenant: ctx.m365_tenant || null, m365_client: ctx.m365_client || null, m365_secret: null, updated_at: now, updated_by: who };
          await admin.from("mail_settings").upsert({ ...(ms || {}), ...patch }, { onConflict: "tenant,org" });
        } else if (action === "set") {
          const v = { ...(ms || {}), provider: "m365", m365_tenant: ctx.m365_tenant || null, m365_client: ctx.m365_client || null, ...(d.mailbox ? { mailbox: String(d.mailbox) } : {}) };
          await admin.from("fs_settings").upsert({ key: "mail", value: v, updated_at: now }, { onConflict: "key" });
        }
      }
      const res = await check(provider, data, ctx);
      const row = { scope, org, provider, data, label: labelOf(provider, data), status: res.ok ? "ok" : "failed", message: res.message, checked_at: now, updated_at: now, updated_by: who };
      const { data: saved, error } = await admin.from("integrations").upsert(row, { onConflict: "scope,org,provider" }).select("*");
      if (error) return json({ error: error.message });
      return json({ ok: true, row: mask(saved?.[0] || row), connected: res.ok, message: res.message });
    }
    return json({ error: "Unknown action" });
  } catch (e) { console.error("integrations:", String((e as Error)?.message || e)); return json({ error: String((e as Error)?.message || e) }, 500); }
});
