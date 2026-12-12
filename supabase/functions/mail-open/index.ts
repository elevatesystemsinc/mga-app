// Flagstick — the open pixel for the Communications hub's notices (deploy as `mail-open`, JWT OFF: mail clients fetch it).
// GET ?n=<notice id>&r=<recipient row id> → a 1×1 GIF; the recipient's row counts an open (notice-tracking.sql). Nothing else is
// recorded — no address, no device. A mail client that blocks images simply never calls it, so opens are a floor, not a count.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const GIF = Uint8Array.from([71,73,70,56,57,97,1,0,1,0,128,0,0,0,0,0,255,255,255,33,249,4,1,0,0,0,0,44,0,0,0,0,1,0,1,0,0,2,2,68,1,0,59]);
const gif = () => new Response(GIF, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0", "Pragma": "no-cache", "Expires": "0" } });
Deno.serve(async (req) => {
  try {
    const u = new URL(req.url); const n = u.searchParams.get("n") || "", r = u.searchParams.get("r") || "";
    if (/^[0-9a-f-]{36}$/i.test(n) && /^[0-9a-f-]{36}$/i.test(r)) {
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: row } = await admin.from("notice_recipients").select("id, opens, opened_at").eq("id", r).eq("notice_id", n).maybeSingle();
      if (row) await admin.from("notice_recipients").update({ opens: (row.opens || 0) + 1, opened_at: row.opened_at || new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", r);
    }
  } catch (e) { console.error("mail-open:", String((e as Error)?.message || e)); }
  return gif();
});
