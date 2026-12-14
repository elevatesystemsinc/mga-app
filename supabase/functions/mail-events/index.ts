// Flagstick — Resend's event webhook (deploy as `mail-events`, JWT OFF: Resend signs each delivery with the Svix scheme).
// Set the endpoint on resend.com → Webhooks: <project>/functions/v1/mail-events, events email.delivered, email.bounced,
// email.complained, email.opened; the signing secret (whsec_…) goes in fs_settings 'mail' as `resend_webhook_secret` (the portal's
// House e-mail drawer) or the RESEND_WEBHOOK_SECRET secret. Each event names the message id Resend answered at send; the matching
// `notice_recipients` row (notice-tracking.sql) is marked delivered / bounced (with the reason) / complained, or counts an open.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function verify(raw: string, headers: Headers, secret: string): Promise<boolean> {
  const id = headers.get("svix-id") || "", ts = headers.get("svix-timestamp") || "", sigs = headers.get("svix-signature") || "";
  if (!id || !ts || !sigs || !secret) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", b64(secret.replace(/^whsec_/, "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${raw}`)));
  const expected = btoa(String.fromCharCode(...mac));
  return sigs.split(" ").some((s) => s.split(",")[1] === expected);
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    const raw = await req.text();
    const h = (await admin.from("fs_settings").select("value").eq("key", "mail").maybeSingle()).data?.value || {};
    const secret = String(h.resend_webhook_secret || Deno.env.get("RESEND_WEBHOOK_SECRET") || "");
    if (!(await verify(raw, req.headers, secret))) return new Response("bad signature", { status: 401 });
    const ev = JSON.parse(raw); const type = String(ev.type || ""), id = String(ev.data?.email_id || "");
    if (!id) return new Response("ok");
    const { data: row } = await admin.from("notice_recipients").select("id, status, opens, opened_at").eq("message_id", id).maybeSingle();
    if (!row) return new Response("ok");
    const now = new Date().toISOString(); const patch: any = { updated_at: now };
    if (type === "email.delivered") { if (row.status !== "bounced") patch.status = "delivered"; }
    else if (type === "email.bounced") { patch.status = "bounced"; patch.error = String(ev.data?.bounce?.message || ev.data?.bounce?.subType || "Bounced").slice(0, 300); }
    else if (type === "email.complained") { patch.status = "complained"; }
    else if (type === "email.opened") { patch.opens = (row.opens || 0) + 1; patch.opened_at = row.opened_at || now; }
    else return new Response("ok");
    await admin.from("notice_recipients").update(patch).eq("id", row.id);
    return new Response("ok");
  } catch (e) { console.error("mail-events:", String((e as Error)?.message || e)); return new Response("error", { status: 500 }); }
});
