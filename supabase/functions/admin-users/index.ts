// Flagstick — privileged account actions for the client portal. Deploy as the Edge Function `admin-users`
// (Supabase dashboard → Edge Functions → Deploy new function → paste this file; or `supabase functions deploy admin-users`).
// Every call carries the caller's own session token. A Flagstick admin may do everything. A club's STAFF login may
// create / invite / reset / unlink board logins of its own club; a board ADMINISTRATOR (an org login with `manage`)
// may do the same for board logins inside its own organizations. Nobody else gets past the first check.
//
// Actions (POST JSON {action, ...} → {ok, data} | {error}):
//   create       {email, password, name?, tenant?, role?, orgs?, manage?, admin?}  create a login with a password the caller sets
//   invite       {email, name?, tenant?, role?, orgs?, manage?, admin?, redirect}  create the login and e-mail an invite (they set a password)
//                The invite is OUR e-mail, not Supabase's: the link comes from auth.admin.generateLink and goes out through the `mail`
//                function — Flagstick's house sender (Microsoft 365) for the team and for staff logins made in the portal, the club's own
//                sender (else the house) for a board login a club invites. If `mail` cannot send, Supabase's own invite is the fallback.
//   reinvite     {user_id|email, tenant?, admin?, redirect}                        a fresh invite e-mail for a login that never set a password (same senders)
//   reset        {user_id|email, tenant?, admin?, redirect}                        a password-reset e-mail, OUR message through the same senders (the owner, Dec 1: Supabase's own
//                went out from its mailer and its link landed on localhost — the project's Site URL); the link is <redirect>#reset=<token>, the hub verifies it
//   set_password {user_id, password, tenant?}                                     set / reset a password (within the caller's scope)
//   delete       {user_id}                                                        delete the login everywhere (Flagstick only)
//   sso          {redirect}                                                       a one-time sign-in link for the caller (Flagstick only)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: me, error: e0 } = await admin.auth.getUser(jwt);
    if (e0 || !me?.user) return json({ error: "Not signed in" }, 401);
    const { data: isAdmin } = await admin.from("flagstick_admins").select("user_id").eq("user_id", me.user.id).maybeSingle();
    const b = await req.json();
    const email = String(b.email || "").trim().toLowerCase();
    const role = b.role === "org" ? "org" : "staff", orgs: string[] = Array.isArray(b.orgs) ? b.orgs.map(String) : [];
    // what may this caller do? Flagstick: everything. Otherwise their grant on b.tenant decides.
    let may = !!isAdmin, callerRole = isAdmin ? "admin" : "";
    if (!may && b.tenant && !b.admin && ["create", "invite", "reinvite", "reset", "set_password"].includes(b.action)) {
      const { data: g } = await admin.from("tenant_users").select("role, orgs, manage").eq("user_id", me.user.id).eq("tenant", b.tenant).maybeSingle();
      callerRole = g?.role || "";
      const sub = (a: string[], of: string[]) => a.every((x) => of.includes(x));
      if (g?.role === "staff") may = true;
      else if (g?.role === "org" && g.manage && role === "org" && orgs.length && sub(orgs, g.orgs || [])) may = true;
      if (may && (b.action === "set_password" || (b.action === "reset" && b.user_id))) {   // the target must be a login of this club inside the caller's scope
        const { data: tgt } = await admin.from("tenant_users").select("role, orgs").eq("user_id", b.user_id).eq("tenant", b.tenant).maybeSingle();
        may = !!tgt && (g?.role === "staff" ? tgt.role === "org" || tgt.role === "staff" : tgt.role === "org" && sub(tgt.orgs || [], g!.orgs || []));
      }
    }
    if (!may) return json({ error: isAdmin ? "Not allowed" : "Your login may not manage these logins" }, 403);
    const link = async (userId: string) => {   // attach the login to a tenant and/or the Flagstick team
      if (b.tenant) {
        const { error } = await admin.from("tenant_users").upsert({ user_id: userId, tenant: b.tenant, role, orgs, manage: role === "org" && !!b.manage, email, name: b.name || "", invited_at: b.action === "invite" ? new Date().toISOString() : null }, { onConflict: "user_id,tenant" });
        if (error) throw error;
      }
      if (b.admin) { const { error } = await admin.from("flagstick_admins").upsert({ user_id: userId, email }); if (error) throw error; }
    };
    // the invite e-mail: our own message through the house (or the club's / the organization's) sender; `fallback` sends Supabase's own when it cannot
    const sendInvite = async (email: string, actionLink: string, fallback: () => Promise<string>, kind = "invite"): Promise<{ sent: string; mailErr: string; error?: string }> => {
        const reset = kind === "reset";
        // whose sender: Flagstick's house for the team and for logins the portal makes; a club's own for its staff; a board administrator's organization for its board
        const mailTenant = b.admin || !b.tenant || isAdmin ? "" : String(b.tenant), mailOrg = callerRole === "org" ? (orgs[0] || "club") : "club";
        const tn = b.tenant ? (await admin.from("tenants").select("name").eq("slug", String(b.tenant)).maybeSingle()).data : null;
        const clubDoc = b.tenant && role === "org" ? (await admin.from("mga_hub").select("data").eq("tenant", String(b.tenant)).eq("id", "club").maybeSingle()).data?.data : null;
        const orgNames = orgs.map((o) => (clubDoc?.orgs || []).find((x: any) => x.id === o)?.name || o);
        const what = b.admin ? "the Flagstick team" : role === "org" ? (orgNames.length ? orgNames.join(", ") + " at " + (tn?.name || b.tenant) : (tn?.name || String(b.tenant))) : (tn?.name || String(b.tenant));
        const subject = reset ? "Reset your password" + (b.admin ? " for Flagstick" : " for " + what) : b.admin ? "You're invited to Flagstick" : "Your login for " + what + " on Flagstick";
        const esc = (x: string) => x.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c] as string));
        const who = me.user.user_metadata?.name || me.user.email || "Flagstick";
        const intro = reset ? `${esc(String(who))} sent you this link to choose a new password for <b>${esc(b.admin ? "Flagstick" : what)}</b>. Your old password keeps working until you set a new one.`
          : b.admin ? `${esc(String(who))} has added you to the Flagstick team. Set a password and you are in.`
          : `${esc(String(who))} has set up your login for <b>${esc(what)}</b> on Flagstick. Set a password and you are in.`;
        const html = `<!doctype html><html><body style="margin:0;background:#FBFAF5;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBFAF5;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #E1D9C6;border-radius:12px;overflow:hidden">
<tr><td style="background:#0F2A38;padding:18px 24px"><span style="font:800 15px/1 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:.18em;color:#fff">FLAGSTICK</span><br><span style="font:600 10px/1.8 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:.2em;color:#C7A13A">GOLF SOFTWARE</span></td></tr>
<tr><td style="padding:26px 24px 8px"><h1 style="margin:0 0 12px;font:700 24px/1.2 Georgia,'Times New Roman',serif;color:#0F2A38">${reset ? "Reset your password" : b.admin ? "Welcome to the team" : "Your login is ready"}</h1><p style="margin:0 0 16px;font-size:15px;line-height:1.55">${intro}</p>
<p style="margin:0 0 20px"><a href="${esc(actionLink)}" style="display:inline-block;background:#0F2A38;color:#fff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:9px">${reset ? "Choose a new password" : "Set my password"}</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#5B6770">If the button does not open, copy this link into your browser:</p><p style="margin:0 0 18px;font-size:12px;word-break:break-all;color:#5B6770">${esc(actionLink)}</p>
<p style="margin:0;font-size:13px;color:#5B6770">The link is good for ${reset ? "one hour" : "24 hours"}. If you were not expecting this, you can ignore it${reset ? " — nothing changes" : ""}.</p></td></tr>
<tr><td style="padding:14px 24px 22px;border-top:1px solid #E1D9C6;font-size:12px;color:#8A9399">Flagstick · flagstickhub.com</td></tr></table></td></tr></table></body></html>`;
        const text = reset ? `A link to choose a new password for ${b.admin ? "Flagstick" : what}: ${actionLink}\n\nThe link is good for one hour. If you were not expecting this, ignore it.`
          : `${b.admin ? "You have been added to the Flagstick team." : "Your login for " + what + " on Flagstick is ready."}\n\nSet your password here: ${actionLink}\n\nThe link is good for 24 hours.`;
        let sent = "house"; let mailErr = "";
        try {
          const r = await fetch(url + "/functions/v1/mail", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + jwt, apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" }, body: JSON.stringify({ tenant: mailTenant, org: mailOrg, to: email, subject, text, html }) });
          const out = await r.json().catch(() => ({}));
          if (!r.ok || out?.error) { mailErr = String(out?.error || r.status); sent = ""; } else sent = out?.via === "m365" ? "house-m365" : out?.viaClub ? "club" : out?.from || "house";
        } catch (e) { mailErr = String((e as Error).message || e); sent = ""; }
        if (!sent) {   // the house sender could not: Supabase's own e-mail still goes out, and the caller is told
          const e2 = await fallback();
          if (e2) return { sent: "", mailErr, error: "The " + (reset ? "reset" : "invite") + " could not be sent (" + mailErr + "; " + e2 + ")" };
          sent = "supabase";
        }
        return { sent, mailErr };
    };

    switch (b.action) {
      case "create": {
        if (!email || !b.password || String(b.password).length < 8) return json({ error: "E-mail and a password of at least 8 characters" }, 400);
        const { data, error } = await admin.auth.admin.createUser({ email, password: String(b.password), email_confirm: true, user_metadata: { name: b.name || "" } });
        if (error) return json({ error: error.message }, 400);
        await link(data.user.id);
        return json({ ok: true, data: { id: data.user.id, email } });
      }
      case "invite": {
        if (!email) return json({ error: "E-mail required" }, 400);
        // the link, without Supabase's e-mail; then our own message through the house (or the club's) sender
        const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email, options: { redirectTo: b.redirect || undefined, data: { name: b.name || "" } } });
        if (error) return json({ error: error.message }, 400);
        await link(data.user.id);
        // the link opens OUR page with the token (#invite=<hash>; the hub verifies it there) — never GoTrue's redirect, which falls back
        // to the project's Site URL (localhost:3000 out of the box) whenever the address is not on the allow-list
        const actionLink = b.redirect ? String(b.redirect).replace(/#.*$/, "") + "#invite=" + encodeURIComponent(String(data.properties?.hashed_token || "")) : (data.properties?.action_link || "");
        const out = await sendInvite(email, actionLink, async () => { const { error: e2 } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: b.redirect || undefined, data: { name: b.name || "" } }); return e2?.message || ""; });
        if (out.error) return json({ error: out.error }, 400);
        return json({ ok: true, data: { id: data.user.id, email, sent: out.sent, mailErr: out.mailErr || undefined } });
      }
      case "reinvite": {
        // the login exists but nobody has signed in: a fresh link (magiclink: 'invite' is refused for a registered user) and the same e-mail
        let target: any = null;
        if (b.user_id) target = (await admin.auth.admin.getUserById(String(b.user_id))).data?.user || null;
        else if (email) { const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 }); target = (list?.users || []).find((u: any) => String(u.email || "").toLowerCase() === email) || null; }
        if (!target) return json({ error: "No such login" }, 404);
        if (target.last_sign_in_at) return json({ error: "They have signed in already — send a password reset instead" }, 400);
        const tEmail = String(target.email || "").toLowerCase();
        const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: tEmail, options: { redirectTo: b.redirect || undefined } });
        if (error) return json({ error: error.message }, 400);
        const link2 = b.redirect ? String(b.redirect).replace(/#.*$/, "") + "#reinvite=" + encodeURIComponent(String(data.properties?.hashed_token || "")) : (data.properties?.action_link || "");
        if (b.tenant) await admin.from("tenant_users").update({ invited_at: new Date().toISOString() }).eq("user_id", target.id).eq("tenant", String(b.tenant));
        const out = await sendInvite(tEmail, link2, async () => { const { error: e2 } = await admin.auth.resetPasswordForEmail(tEmail, { redirectTo: b.redirect || undefined }); return e2?.message || ""; });
        if (out.error) return json({ error: out.error }, 400);
        return json({ ok: true, data: { id: target.id, email: tEmail, sent: out.sent, mailErr: out.mailErr || undefined } });
      }
      case "reset": {
        // a password reset as OUR e-mail: a recovery token from generateLink, the link opens the hub at #reset=<token> (never GoTrue's redirect)
        let target: any = null;
        if (b.user_id) target = (await admin.auth.admin.getUserById(String(b.user_id))).data?.user || null;
        else if (email) { const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 }); target = (list?.users || []).find((u: any) => String(u.email || "").toLowerCase() === email) || null; }
        if (!target) return json({ error: "No such login" }, 404);
        const tEmail = String(target.email || "").toLowerCase();
        const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email: tEmail, options: { redirectTo: b.redirect || undefined } });
        if (error) return json({ error: error.message }, 400);
        const link3 = b.redirect ? String(b.redirect).replace(/#.*$/, "") + "#reset=" + encodeURIComponent(String(data.properties?.hashed_token || "")) : (data.properties?.action_link || "");
        const out = await sendInvite(tEmail, link3, async () => { const { error: e2 } = await admin.auth.resetPasswordForEmail(tEmail, { redirectTo: b.redirect || undefined }); return e2?.message || ""; }, "reset");
        if (out.error) return json({ error: out.error }, 400);
        return json({ ok: true, data: { id: target.id, email: tEmail, sent: out.sent, mailErr: out.mailErr || undefined } });
      }

      case "set_password": {
        if (!b.user_id || !b.password || String(b.password).length < 8) return json({ error: "A password of at least 8 characters" }, 400);
        const { error } = await admin.auth.admin.updateUserById(b.user_id, { password: String(b.password) });
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }
      case "delete": {
        if (!b.user_id) return json({ error: "user_id required" }, 400);
        if (b.user_id === me.user.id) return json({ error: "You cannot delete your own login" }, 400);
        const { error } = await admin.auth.admin.deleteUser(b.user_id);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }
      case "sso": {   // one-time link for the caller themselves; the hub verifies it and signs them in there
        const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: me.user.email!, options: { redirectTo: b.redirect || undefined } });
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true, data: { token_hash: data.properties.hashed_token } });
      }
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) { return json({ error: String((e as Error)?.message || e) }, 500); }
});
