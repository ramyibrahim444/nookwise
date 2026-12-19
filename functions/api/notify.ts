// Cloudflare Function: /api/notify — sends a portal notification by email,
// WhatsApp or SMS. The caller must be signed in, must be the sender, and must
// share the job, offer, request or rating the notification is about with the
// recipient. The recipient's own channel choices are checked again here.
//
// Settings (Cloudflare → Worker → Settings → Variables and Secrets):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   (required; the service key is a secret)
//   RESEND_API_KEY, NOTIFY_FROM               (email via resend.com, e.g. "Architectly <alerts@yourdomain.com>")
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN     (SMS and WhatsApp via twilio.com)
//   TWILIO_SMS_FROM, TWILIO_WHATSAPP_FROM     (sender numbers, e.g. +15551234567)
//   SITE_URL                                  (link in messages; defaults to the request's site)
// A channel without its keys is answered "simulated", so the app keeps working.

interface Env {
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  RESEND_API_KEY?: string;
  NOTIFY_FROM?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_SMS_FROM?: string;
  TWILIO_WHATSAPP_FROM?: string;
  SITE_URL?: string;
}

type Bi = [string, string];
interface Note { id: string; to: string; from: string; event: string; title: Bi; body: Bi; at: string; ref?: { kind: string; id: string }; channels: Record<string, string> }
type Channel = "email" | "whatsapp" | "sms";
const GROUPS: Record<string, string[]> = {
  requests: ["request_new", "visit_requested", "visit_proposed", "visit_confirmed", "visit_declined", "open_request_match"],
  offers: ["quote_sent", "quote_accepted", "offer_new", "offer_updated", "offer_shortlisted", "offer_declined", "offer_accepted"],
  messages: ["message_new"], status: ["job_started", "job_completed", "job_cancelled", "job_declined"], reviews: ["rating_new", "rating_reply"],
};

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const clean = (s: unknown, max = 300) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, " ").slice(0, max);

/** Egyptian mobile numbers to international format (01xxxxxxxxx → +201xxxxxxxxx). */
function e164(phone: string): string | null {
  const d = phone.replace(/[^\d+]/g, "");
  if (/^\+\d{8,15}$/.test(d)) return d;
  if (/^01\d{9}$/.test(d)) return `+2${d}`;
  if (/^20\d{10}$/.test(d)) return `+${d}`;
  return null;
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  let body: { notification?: Note; channels?: string[] };
  try { body = await request.json(); } catch { return json({ error: "Bad request" }, 400); }
  const n = body.notification;
  if (!n || typeof n.id !== "string" || typeof n.to !== "string" || !Array.isArray(n.title) || !Array.isArray(n.body)) return json({ error: "Bad request" }, 400);
  const wanted = (body.channels ?? []).filter((c): c is Channel => c === "email" || c === "whatsapp" || c === "sms");
  const simulated = () => json({ channels: Object.fromEntries(wanted.map((c) => [c, "simulated"])) });
  if (!url || !key) return simulated();

  // Who is calling?
  const auth = request.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Sign in first" }, 401);
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: auth } });
  if (!who.ok) return json({ error: "Sign in first" }, 401);
  const caller = ((await who.json()) as { id?: string }).id;
  if (!caller || caller !== n.from || n.to === caller) return json({ error: "Not allowed" }, 403);

  const sb = async <T,>(path: string): Promise<T[]> => {
    const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    return r.ok ? ((await r.json()) as T[]) : [];
  };
  type Row = { id: string; kind: string; owner: string | null; party: string | null; is_provider?: boolean; data: Record<string, unknown> };

  // Each notification is sent once.
  const existing = await sb<Row>(`market_records?id=eq.${encodeURIComponent(n.id)}&select=id,data`);
  const prior = existing[0]?.data?.channels as Record<string, string> | undefined;
  if (prior && Object.values(prior).some((s) => s === "sent")) return json({ channels: prior });

  // The record it is about must link the sender and the recipient.
  const ref = n.ref;
  if (!ref || !/^(job|offer|request|rating)$/.test(ref.kind)) return json({ error: "Not allowed" }, 403);
  const rec = (await sb<Row>(`market_records?id=eq.${encodeURIComponent(ref.id)}&kind=eq.${ref.kind}&select=id,kind,owner,party,data`))[0];
  if (!rec) return json({ error: "Not saved yet" }, 409);
  let linked = false;
  if (ref.kind === "request") {
    if (rec.owner === caller) {
      const acc = (await sb<Row>(`market_records?id=eq.${encodeURIComponent(n.to)}&kind=eq.account&select=id,data,is_provider`))[0];
      const p = acc?.data?.provider as { core?: string; extra?: string[] } | undefined;
      linked = !!acc?.is_provider && !!p && (p.core === rec.data.serviceId || (p.extra ?? []).includes(String(rec.data.serviceId)));
    } else if (rec.owner === n.to) {
      linked = (await sb<Row>(`market_records?kind=eq.offer&owner=eq.${caller}&data->>requestId=eq.${encodeURIComponent(ref.id)}&select=id`)).length > 0;
    }
  } else {
    linked = (rec.owner === caller && rec.party === n.to) || (rec.owner === n.to && rec.party === caller);
  }
  if (!linked) return json({ error: "Not allowed" }, 403);

  // The recipient's contact details and choices (private record).
  const contact = (await sb<Row>(`market_records?id=eq.c-${encodeURIComponent(n.to)}&kind=eq.contact&select=data`))[0]?.data as
    { email?: string; phone?: string; whatsapp?: string; notify?: { email?: boolean; whatsapp?: boolean; sms?: boolean; events?: Record<string, boolean> } } | undefined;
  const prefs = { email: true, whatsapp: false, sms: false, events: {} as Record<string, boolean>, ...(contact?.notify ?? {}) };
  const group = Object.entries(GROUPS).find(([, evs]) => evs.includes(n.event))?.[0];
  const groupOn = !group || prefs.events?.[group] !== false;

  const site = env.SITE_URL || new URL(request.url).origin;
  const title = `${clean(n.title[0], 120)} | ${clean(n.title[1], 120)}`;
  const text = `${clean(n.body[0])}\n${clean(n.body[1])}\n\n${site}/#/account`;
  const out: Record<string, string> = {};
  for (const ch of wanted) {
    if (!groupOn || !prefs[ch]) { out[ch] = "off"; continue; }
    try {
      if (ch === "email") {
        if (!env.RESEND_API_KEY || !env.NOTIFY_FROM || !contact?.email) { out[ch] = "simulated"; continue; }
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: env.NOTIFY_FROM, to: [contact.email], subject: title, text }),
        });
        out[ch] = r.ok ? "sent" : "failed";
      } else {
        const from = ch === "sms" ? env.TWILIO_SMS_FROM : env.TWILIO_WHATSAPP_FROM;
        const to = e164((ch === "whatsapp" ? contact?.whatsapp || contact?.phone : contact?.phone) ?? "");
        if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !from || !to) { out[ch] = "simulated"; continue; }
        const form = new URLSearchParams({ To: ch === "whatsapp" ? `whatsapp:${to}` : to, From: ch === "whatsapp" ? `whatsapp:${from}` : from, Body: text.slice(0, 1500) });
        const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
          method: "POST",
          headers: { Authorization: `Basic ${btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
          body: form,
        });
        out[ch] = r.ok ? "sent" : "failed";
      }
    } catch {
      out[ch] = "failed";
    }
  }
  return json({ channels: out });
}

export async function onRequestGet({ env }: { env: Env }): Promise<Response> {
  return json({
    database: !!((env.SUPABASE_URL || env.VITE_SUPABASE_URL) && env.SUPABASE_SERVICE_ROLE_KEY),
    email: !!(env.RESEND_API_KEY && env.NOTIFY_FROM),
    sms: !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_SMS_FROM),
    whatsapp: !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_WHATSAPP_FROM),
  });
}
