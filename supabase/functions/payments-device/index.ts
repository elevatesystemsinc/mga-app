// Flagstick — the CALLBACK for card-present sales on a cloud terminal (Deluxe EMV). `payments` fires a sale to a terminal with
// callbackUrl = this function + ?k=<the 16-hex secret written on that row's response.cb> (Deluxe caps callbackUrl at 100 characters,
// so the row is found by the key alone); Deluxe POSTs the outcome here
// once the card has been tapped (or refused). Deploy as `payments-device` with JWT verification OFF — the secret on the row is the
// check (a wrong or reused one is refused; nothing is read from the request before it matches). The raw payload is kept on the row
// (`response.callback`) whatever it says, so the first real callback's shape can be read back; the status is derived from it:
// responseCode 0 / '00', or a status word with approv / success / complete, and no decline / fail / cancel / error word → approved.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const pick = (o: Record<string, unknown>, keys: string[]): unknown => { for (const k of keys) { if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k]; } return undefined; };
const flat = (o: unknown, out: Record<string, unknown> = {}, depth = 0): Record<string, unknown> => {   // every key at every level, the shallowest wins
  if (!o || typeof o !== "object" || depth > 4) return out;
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) { if (out[k] === undefined && (v === null || typeof v !== "object")) out[k] = v; }
  for (const v of Object.values(o as Record<string, unknown>)) { if (v && typeof v === "object") flat(v, out, depth + 1); }
  return out;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const u = new URL(req.url), k = u.searchParams.get("k") || "";
  if (!/^[0-9a-f]{16,64}$/.test(k)) return new Response("missing", { status: 400 });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: row } = await admin.from("payments").select("id, status, response, payment_id").eq("response->>cb", k).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!row) return new Response("unknown sale", { status: 404 });
  const resp = (row.response || {}) as Record<string, unknown>;
  const raw = await req.text(); let body: Record<string, unknown> = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { body = { raw }; }
  // SEEN on the sandbox, Dec 4, 2026: {body: "<a JSON string>", headers: {…}, statusCode: 200} where the string is
  // {iConnRESTResponse: {transactionId, posAccessKey, terminalAccessKey}, response: [{status: 'timeout_on_user_input'}]} — the
  // terminal's own answer rides as text inside `body`, so it is parsed again and read with the outer payload
  let inner: unknown = null; if (typeof body.body === "string") { try { inner = JSON.parse(body.body); } catch { inner = null; } }
  const f = flat(inner ? { ...(inner as Record<string, unknown>), outer: body } : body);
  if (f.posAccessKey) delete f.posAccessKey; if (f.terminalAccessKey) delete f.terminalAccessKey;
  const code = String(pick(f, ["responseCode", "response_code", "resultCode"]) ?? "").trim().toUpperCase();
  const word = String(pick(f, ["transactionStatus", "paymentStatus", "status", "result", "responseMessage", "message", "authResponse"]) ?? "");
  const bad = /declin|fail|cancel|error|void|timeout|abort|denied/i.test(word), good = /approv|success|complet|captur|sale/i.test(word);
  const approved = code === "0" || code === "00" || (!code && good && !bad) || (code === "" && !bad && !!pick(f, ["authCode", "authResponse", "approvalCode"]));
  const status = approved ? "approved" : /timeout/i.test(word) ? "timeout" : /cancel|abort/i.test(word) ? "cancelled" : "declined";   // timeout_on_user_input: nobody tapped
  const brand = String(pick(f, ["cardType", "cardBrand", "brand", "cardScheme"]) ?? ""), last4 = String(pick(f, ["maskedPan", "maskedCard", "last4", "lastFour", "cardNumber", "card"]) ?? "").replace(/\D/g, "").slice(-4);
  const label = brand ? `${brand} ·${last4 || "····"}` : last4 ? `Card ·${last4}` : "Terminal";
  const pid = String(pick(f, ["paymentId", "payment_id", "transactionId", "id"]) ?? "") || row.payment_id;
  const message = String(pick(f, ["responseMessage", "message", "statusMessage"]) ?? word ?? "").replace(/_/g, " ").slice(0, 300);
  const prior = row.status;   // a cancelled wait still records what the terminal did — money that moved is never dropped
  await admin.from("payments").update({ status, label, payment_id: pid || null, response: { ...resp, callback: body, callback_at: new Date().toISOString(), prior, message } }).eq("id", row.id);
  return Response.json({ ok: true, status });
});
