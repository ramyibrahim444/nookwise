// Mirrors the marketplace store to Supabase (table market_records) when the
// site is configured with Supabase. Row-level security decides what each
// visitor can read and write; this hook only pushes records the signed-in user
// is allowed to change, so a refused write is a real error worth showing.
// Contact details (email, phone, WhatsApp, alert choices) are kept in a separate
// private record that only the member and admins can read.
import { useEffect } from "react";
import { toast } from "sonner";
import { cloudEnabled, deleteMarket, insertMarket, listMarket, offerCounts, patchMarket, useAuth, type MarketKind, type MarketRow } from "@/lib/cloud";
import {
  DEFAULT_CATS, DEFAULT_SERVICES, DEFAULT_SETTINGS, MARKET_VERSION, questionsFor, sampleMarket,
  type Account, type AppNotification, type Job, type MarketData, type Merchant, type Offer, type OpenRequest, type Product, type QuoteTemplate, type Rating, type Service, type ServiceCat, type SiteSettings,
} from "@/lib/market-data";
import { mergeCatalogue, upgrade, useMarket } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { useNook } from "@/lib/nook-store";

type Settings = SiteSettings & { id: string };
type Contact = { id: string; email: string; phone: string; whatsapp: string; notify?: Account["notify"] };
type Rec = ServiceCat | Service | Account | Job | Rating | OpenRequest | Offer | QuoteTemplate | AppNotification | Product | Merchant | Settings | Contact;
type ListKey = "cats" | "services" | "accounts" | "requests" | "offers" | "jobs" | "ratings" | "templates" | "notifications" | "products" | "merchants";
// Order matters: an accepted offer is saved before the job it creates.
const KINDS: [MarketKind, ListKey][] = [
  ["cat", "cats"], ["service", "services"], ["account", "accounts"], ["request", "requests"], ["offer", "offers"], ["job", "jobs"], ["rating", "ratings"], ["template", "templates"],
  ["product", "products"], ["merchant", "merchants"], ["notification", "notifications"],
];
const SETTINGS_ID = "site-settings";

let synced = new Map<string, string>();
/** Kind of each stored record (notifications, contacts and settings are never deleted from here). */
let kinds = new Map<string, MarketKind>();
let pulling = false;
let pushing = false;
/** A change arrived while a push was running: push again when it ends. */
let again = false;

const sampleId = (id: string | null | undefined) => !!id && /^s[pc]-/.test(id);
const isSample = (kind: MarketKind, r: Rec) =>
  (kind === "account" && !!(r as Account).sample) || (kind === "job" && r.id.startsWith("sj")) || (kind === "rating" && r.id.startsWith("sr-"))
  || (kind === "request" && r.id.startsWith("sq-")) || (kind === "offer" && (r.id.startsWith("so-") || (r as Offer).requestId.startsWith("sq-")))
  || (kind === "notification" && (r.id.startsWith("sn-") || sampleId((r as AppNotification).to) || sampleId((r as AppNotification).from)))
  || (kind === "job" && (sampleId((r as Job).providerId) || sampleId((r as Job).customerId))) || (kind === "offer" && sampleId((r as Offer).providerId));

/** Public part of an account (no email, phone, WhatsApp or alert choices). */
const publicAccount = (a: Account) => {
  const { email: _e, phone: _p, notify: _n, pass: _pw, salt: _s, ...rest } = a;
  void _e; void _p; void _n; void _pw; void _s;
  return { ...rest, email: "", phone: "", ...(rest.provider ? { provider: { ...rest.provider, whatsapp: "" } } : {}) };
};
const contactOf = (a: Account): Contact => ({ id: `c-${a.id}`, email: a.email, phone: a.phone, whatsapp: a.provider?.whatsapp ?? "", notify: a.notify });

function rowOf(kind: MarketKind, r: Rec): MarketRow {
  if (kind === "account") return { id: r.id, kind, owner: r.id, party: null, data: publicAccount(r as Account) };
  if (kind === "contact") return { id: r.id, kind, owner: r.id.slice(2), party: null, data: r };
  if (kind === "job") return { id: r.id, kind, owner: (r as Job).customerId, party: (r as Job).providerId, data: r };
  if (kind === "rating") return { id: r.id, kind, owner: (r as Rating).from, party: (r as Rating).to, data: r };
  if (kind === "request") return { id: r.id, kind, owner: (r as OpenRequest).customerId, party: null, data: r };
  if (kind === "offer") return { id: r.id, kind, owner: (r as Offer).providerId, party: (r as Offer).customerId, data: r };
  if (kind === "template") return { id: r.id, kind, owner: (r as QuoteTemplate).providerId, party: null, data: r };
  if (kind === "notification") return { id: r.id, kind, owner: (r as AppNotification).from, party: (r as AppNotification).to, data: r };
  if (kind === "product") return { id: r.id, kind, owner: (r as Product).owner ?? null, party: null, data: r };
  return { id: r.id, kind, owner: null, party: null, data: r };
}

function allowed(kind: MarketKind, r: Rec, me: string | null, admin: boolean, isNew: boolean): boolean {
  if (admin) return true;
  if (kind === "cat" || kind === "service" || kind === "merchant" || kind === "settings") return false;
  if (kind === "account") return r.id === me;
  if (kind === "contact") return r.id === `c-${me}`;
  // Homeowners create jobs (never signed-out visitors); both sides update them.
  if (kind === "job") { const j = r as Job; return !!me && (isNew ? j.customerId === me : j.customerId === me || j.providerId === me); }
  if (kind === "request") return (r as OpenRequest).customerId === me;
  if (kind === "offer") { const o = r as Offer; return o.providerId === me || (!isNew && o.customerId === me); }
  if (kind === "template") return (r as QuoteTemplate).providerId === me;
  if (kind === "notification") { const n = r as AppNotification; return !!me && (isNew ? n.from === me : n.to === me); }
  if (kind === "product") return !!me && (r as Product).owner === me;
  const x = r as Rating;
  return x.from === me || (!isNew && x.to === me);
}

export async function pullMarket() {
  const rows = await listMarket();
  let counts: Record<string, number> = {};
  try { counts = Object.fromEntries((await offerCounts()).map((c) => [c.request_id, Number(c.n) || 0])); } catch { /* counts are optional */ }
  // Everything below runs without awaiting, so local changes made meanwhile are seen.
  const by: Record<MarketKind, unknown[]> = { cat: [], service: [], account: [], job: [], rating: [], request: [], offer: [], template: [], notification: [], product: [], merchant: [], settings: [], contact: [] };
  rows.forEach((r) => by[r.kind]?.push(r.data));
  const settings: SiteSettings = { ...DEFAULT_SETTINGS, ...((by.settings[0] as SiteSettings | undefined) ?? {}) };
  // Demo providers, homeowners and requests show until an admin turns them off.
  const samples = settings.demo === false ? { accounts: [], jobs: [], ratings: [], requests: [], offers: [], notifications: [] } : sampleMarket();
  // Keep local changes that haven't reached the database yet (new, edited or deleted records),
  // so a refresh never overwrites them; they are pushed right after.
  const { session, profile } = useAuth.getState();
  const me = session?.userId ?? null;
  const admin = !!profile?.isAdmin;
  const local = useMarket.getState();
  const serverIds = new Set(rows.map((r) => r.id));
  let dirty = false;
  for (const [kind, key] of KINDS) {
    const localList = local[key] as Rec[];
    const localIds = new Set(localList.map((r) => r.id));
    const pending = localList.filter((r) => !isSample(kind, r) && allowed(kind, r, me, admin, !synced.has(r.id))
      && (synced.has(r.id) ? JSON.stringify(rowOf(kind, r).data) !== synced.get(r.id) : !serverIds.has(r.id)));
    const deleted = new Set([...synced.keys()].filter((id) => !localIds.has(id) && serverIds.has(id) && rows.find((x) => x.id === id)?.kind === kind));
    if (pending.length || deleted.size) dirty = true;
    const pendingIds = new Set(pending.map((r) => r.id));
    by[kind] = [...(by[kind] as Rec[]).filter((r) => !pendingIds.has(r.id) && !deleted.has(r.id)), ...pending];
  }
  // Contact details: mine (and every member's, for admins) come back from the private records.
  const contacts = new Map((by.contact as Contact[]).map((c) => [c.id.slice(2), c]));
  const mine = local.accounts.find((a) => a.id === me);
  const accounts = (by.account as Account[]).map((a) => {
    const c = contacts.get(a.id) ?? (a.id === me && mine ? contactOf(mine) : undefined);
    return c ? { ...a, email: c.email, phone: c.phone, notify: c.notify, ...(a.provider ? { provider: { ...a.provider, whatsapp: c.whatsapp } } : {}) } : a;
  });
  const catalogue = by.cat.length ? mergeCatalogue(by.cat as ServiceCat[], by.service.length ? (by.service as Service[]) : DEFAULT_SERVICES) : { cats: DEFAULT_CATS, services: by.service.length ? (by.service as Service[]) : DEFAULT_SERVICES };
  const next: MarketData = {
    version: MARKET_VERSION,
    cats: catalogue.cats,
    services: catalogue.services.map((s) => ({ ...s, spots: s.spots ?? [], questions: Array.isArray(s.questions) ? s.questions : questionsFor(s.id) })),
    accounts: [...accounts, ...samples.accounts],
    jobs: [...(by.job as Job[]), ...samples.jobs],
    ratings: [...(by.rating as Rating[]), ...samples.ratings],
    requests: [...(by.request as OpenRequest[]), ...samples.requests],
    offers: [...(by.offer as Offer[]), ...samples.offers],
    templates: by.template as QuoteTemplate[],
    notifications: [...(by.notification as AppNotification[]), ...samples.notifications].sort((a, b) => b.at.localeCompare(a.at)),
    products: by.product as Product[],
    merchants: by.merchant as Merchant[],
    settings,
  };
  pulling = true;
  try { useMarket.getState().update(() => upgrade(next)); useMarket.setState({ counts }); } finally { pulling = false; }
  synced = new Map(rows.map((r) => [r.id, JSON.stringify(r.data)]));
  kinds = new Map(rows.map((r) => [r.id, r.kind]));
  if (dirty) void pushMarket();
}

async function pushOne(kind: MarketKind, r: Rec, me: string | null, admin: boolean, seen: Set<string>): Promise<boolean> {
  seen.add(r.id);
  const row = rowOf(kind, r);
  const json = JSON.stringify(row.data);
  const prev = synced.get(r.id);
  if (prev === json) return true;
  // Catalogue never stored yet: only an admin's first edit pushes the defaults.
  if (!allowed(kind, r, me, admin, prev === undefined)) return true;
  try {
    if (prev === undefined) await insertMarket(row); else await patchMarket(row);
    synced.set(r.id, json);
    kinds.set(r.id, kind);
    return true;
  } catch { return false; }
}

async function pushMarket() {
  if (pulling) return;
  if (pushing) { again = true; return; }
  const m = useMarket.getState();
  // Admins viewing as a test account, and demo sign-ins, stay on this device.
  if (m.simulating !== null) return;
  pushing = true;
  const { session, profile } = useAuth.getState();
  const me = session?.userId ?? null;
  const admin = !!profile?.isAdmin;
  const seen = new Set<string>();
  let failed = false;
  try {
    for (const [kind, key] of KINDS) {
      for (const r of m[key] as Rec[]) {
        if (isSample(kind, r)) continue;
        if (!(await pushOne(kind, r, me, admin, seen))) failed = true;
      }
    }
    const meAcc = m.accounts.find((a) => a.id === me && !a.sample);
    if (meAcc && !(await pushOne("contact", contactOf(meAcc), me, admin, seen))) failed = true;
    for (const a of admin ? m.accounts.filter((x) => !x.sample && x.id !== me) : []) seen.add(`c-${a.id}`);
    if ((admin && JSON.stringify(m.settings) !== JSON.stringify(DEFAULT_SETTINGS)) || synced.has(SETTINGS_ID)) {
      if (!(await pushOne("settings", { ...m.settings, id: SETTINGS_ID }, me, admin, seen))) failed = true;
    }
    seen.add(SETTINGS_ID);
    for (const id of [...synced.keys()]) {
      const k = kinds.get(id);
      if (seen.has(id) || k === "contact" || k === "settings" || k === "notification") continue;
      try { await deleteMarket(id); synced.delete(id); } catch { failed = true; }
    }
  } finally {
    pushing = false;
  }
  if (again) { again = false; void pushMarket(); }
  if (failed) toast.error(pick(useNook.getState().lang, ["Some marketplace changes couldn't be saved. Check your connection and sign-in.", "تعذّر حفظ بعض تغييرات سوق الخدمات. تحقق من الاتصال وتسجيل الدخول."]));
}

export function useMarketSync() {
  const userId = useAuth((s) => s.session?.userId ?? null);
  const isAdmin = useAuth((s) => !!s.profile?.isAdmin);

  useEffect(() => {
    if (!cloudEnabled) return;
    if (!userId && useMarket.getState().me && useMarket.getState().simulating === null) useMarket.getState().setMe(null);
    pullMarket().catch(() => { /* keep cached data */ });
  }, [userId, isAdmin]);

  useEffect(() => {
    if (!cloudEnabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const keys: (keyof MarketData)[] = ["cats", "services", "accounts", "jobs", "ratings", "requests", "offers", "templates", "notifications", "products", "merchants", "settings"];
    const unsub = useMarket.subscribe((next, prev) => {
      if (pulling) return;
      if (keys.every((k) => next[k] === prev[k])) return;
      clearTimeout(timer);
      timer = setTimeout(() => { void pushMarket(); }, 800);
    });
    const refresh = () => { if (!pushing && useMarket.getState().simulating === null) pullMarket().catch(() => undefined); };
    const iv = setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { unsub(); clearTimeout(timer); clearInterval(iv); window.removeEventListener("focus", refresh); };
  }, []);
}
