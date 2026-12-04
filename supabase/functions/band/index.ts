// Flagstick — BAND (band.us) as a communications channel (deploy as `band`, JWT on). integrations-setup.sql holds the rows.
//
// BAND's Open API (developers.band.us/develop/guide/api, read Dec 1, 2026):
//   authorize  GET  https://auth.band.us/oauth2/authorize?response_type=code&client_id=…&redirect_uri=…   → redirect_uri?code=…
//   token      GET  https://auth.band.us/oauth2/token?grant_type=authorization_code&code=…   Authorization: Basic base64(client_id:client_secret)
//              → {access_token, refresh_token, expires_in (≈10 years), user_key, scope}
//   profile    GET  https://openapi.band.us/v2/profile?access_token=…                        → result_data {user_key, name, profile_image_url}
//   bands      GET  https://openapi.band.us/v2.1/bands?access_token=…                        → result_data.bands[] {name, band_key, cover, member_count}
//   permission GET  https://openapi.band.us/v2/band/permissions?access_token&band_key&permissions=posting → result_data.permissions[]
//   post       POST https://openapi.band.us/v2.2/band/post/create  access_token, band_key, content, do_push → result_data {band_key, post_key}
//   every answer carries result_code (1 = success); failures carry result_data.message (10401 = token gone, 3001 = too long, 60400 = no write permission).
//
// Flagstick registers ONE app on developers.band.us (My Apps → the domain app.flagstickhub.com as the redirect); its client id and secret
// are the house `band` row in `integrations` (scope 'flagstick', entered in the portal). Each organization connects a BAND account of its
// own — a board member's — and picks one of that account's bands: the token rides the organization's `band` row (scope = tenant, org).
//
//   POST {action, tenant, org, …}
//   status                          {connected, name, band_key, band_name, client_id (the house app's, so the hub can build the authorize link), app (the house app is set up)}
//   connect  {code, redirect_uri}   exchange the code → store the token → answer the bands to pick from
//   token    {access_token}         the token pasted from My Apps → "Connect BAND account" (BAND gives the app's owner one without OAuth)
//   bands                           the account's bands
//   choose   {band_key, band_name}  the band this organization posts to (checked for the posting permission)
//   post     {content, do_push}     write a post to the chosen band
//   disconnect
// Who: a staff login of the club, a board login for its own organization, a Flagstick admin.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const API = "https://openapi.band.us", AUTH = "https://auth.band.us";

// one BAND call; a result_code other than 1 is an error with BAND's own words
async function band(path: string, params: Record<string, string>, method = "GET"): Promise<any> {
  const qs = new URLSearchParams(params).toString();
  const r = method === "GET" ? await fetch(API + path + "?" + qs) : await fetch(API + path, { method, headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: qs });
  const out = await r.json().catch(() => ({}));
  if (!r.ok && !out.result_code) throw new Error("BAND answered " + r.status);
  if (out.result_code !== 1) { const m = out?.result_data?.message || out?.result_data?.detail || ("result " + out.result_code); const e: any = new Error(String(m)); e.code = out.result_code; throw e; }
  return out.result_data || {};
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
    const action = String(b.action || ""), tenant = String(b.tenant || ""), org = String(b.org || "club");
    if (!tenant) return json({ error: "No club" });
    const { data: isAdminRow } = await admin.from("flagstick_admins").select("user_id").eq("user_id", me.user.id).maybeSingle();
    const grant = (await admin.from("tenant_users").select("role, orgs").eq("user_id", me.user.id).eq("tenant", tenant).maybeSingle()).data;
    const isStaff = !!isAdminRow || grant?.role === "staff";
    const canOrg = isStaff || (grant?.role === "org" && Array.isArray(grant.orgs) && grant.orgs.includes(org));
    if (!canOrg) return json({ error: "Your login may not change this organization's BAND connection" }, 403);
    const who = String(me.user.email || "").toLowerCase(), now = new Date().toISOString();
    const { data: house } = await admin.from("integrations").select("data").eq("scope", "flagstick").eq("org", "club").eq("provider", "band").maybeSingle();
    const app = { id: String(house?.data?.client_id || Deno.env.get("BAND_CLIENT_ID") || ""), secret: String(house?.data?.client_secret || Deno.env.get("BAND_CLIENT_SECRET") || "") };
    const { data: row } = await admin.from("integrations").select("*").eq("scope", tenant).eq("org", org).eq("provider", "band").maybeSingle();
    const d: any = row?.data || {};
    const save = async (data: any, status: string, message: string) => {
      const label = data.band_name ? String(data.band_name) : data.name ? "as " + data.name : "connected";
      const rec = { scope: tenant, org, provider: "band", data, label, status, message, checked_at: now, updated_at: now, updated_by: who };
      const { error } = await admin.from("integrations").upsert(rec, { onConflict: "scope,org,provider" }); if (error) throw new Error(error.message); };
    const state = (extra: any = {}) => json({ ok: true, connected: !!d.access_token, name: d.name || "", band_key: d.band_key || "", band_name: d.band_name || "", client_id: app.id, app: !!(app.id && app.secret), status: row?.status || "", message: row?.message || "", ...extra });
    const gone = async (e: any) => { if (e?.code === 10401 && row) { await save({ ...d, access_token: "" }, "failed", "BAND no longer accepts the token — connect again"); } return json({ error: "BAND: " + String(e?.message || e), code: e?.code || null }); };

    if (action === "status") return state();
    if (action === "disconnect") { if (row) await admin.from("integrations").delete().eq("id", row.id); return json({ ok: true, connected: false }); }

    if (action === "connect" || action === "token") {
      let tok: any = {};
      if (action === "connect") {
        if (!app.id || !app.secret) return json({ error: "Flagstick's BAND app is not set up yet (the portal's API keys)" });
        const code = String(b.code || ""); if (!code) return json({ error: "No authorization code" });
        const r = await fetch(AUTH + "/oauth2/token?" + new URLSearchParams({ grant_type: "authorization_code", code }).toString(), { headers: { Authorization: "Basic " + btoa(app.id + ":" + app.secret) } });
        tok = await r.json().catch(() => ({}));
        if (!r.ok || !tok.access_token) return json({ error: "BAND refused the sign-in: " + (tok.error_description || tok.error || r.status) });
      } else { tok = { access_token: String(b.access_token || "").trim() }; if (!tok.access_token) return json({ error: "Paste the access token" }); }
      let prof: any = {};
      try { prof = await band("/v2/profile", { access_token: tok.access_token }); } catch (e) { return json({ error: "BAND did not accept that token: " + String((e as Error).message) }); }
      const data = { access_token: tok.access_token, refresh_token: tok.refresh_token || null, user_key: tok.user_key || prof.user_key || null, expires_at: tok.expires_in ? new Date(Date.now() + Number(tok.expires_in) * 1000).toISOString() : null, name: prof.name || "", band_key: "", band_name: "", connected_at: now, connected_by: who };
      let bands: any[] = [];
      try { bands = (await band("/v2.1/bands", { access_token: tok.access_token })).bands || []; } catch (_) { bands = []; }
      await save(data, "ok", "Connected as " + (prof.name || "a BAND account") + " — pick the band to post to");
      return json({ ok: true, connected: true, name: data.name, bands, band_key: "", band_name: "", client_id: app.id, app: true });
    }

    if (!d.access_token) return json({ error: "BAND is not connected for this organization yet" });
    if (action === "bands") { try { const r = await band("/v2.1/bands", { access_token: d.access_token }); return json({ ok: true, bands: r.bands || [] }); } catch (e) { return gone(e); } }
    if (action === "choose") {
      const band_key = String(b.band_key || ""), band_name = String(b.band_name || ""); if (!band_key) return json({ error: "Pick a band" });
      let perms: string[] = [];
      try { const r = await band("/v2/band/permissions", { access_token: d.access_token, band_key, permissions: "posting" }); perms = r.permissions || r.permission || []; } catch (e) { return gone(e); }
      const can = perms.includes("posting");
      await save({ ...d, band_key, band_name }, can ? "ok" : "failed", can ? "Posting to " + band_name + " as " + (d.name || "the connected account") : (d.name || "This account") + " may not post in " + band_name + " — a leader must allow it in the band's settings");
      return json({ ok: true, connected: true, band_key, band_name, posting: can, message: can ? "" : "That account may not post in " + band_name + " (the band's settings decide who writes)" });
    }
    if (action === "post") {
      if (!d.band_key) return json({ error: "Pick the band to post to first (Settings → Communications)" });
      const content = String(b.content || "").trim(); if (!content) return json({ error: "Nothing to post" });
      try { const r = await band("/v2.2/band/post/create", { access_token: d.access_token, band_key: d.band_key, content, do_push: b.do_push ? "true" : "false" }, "POST");
        return json({ ok: true, post_key: r.post_key || "", band_key: r.band_key || d.band_key, band_name: d.band_name }); } catch (e) { return gone(e); }
    }
    return json({ error: "Unknown action" });
  } catch (e) { console.error("band:", String((e as Error)?.message || e)); return json({ error: String((e as Error)?.message || e) }, 500); }
});
