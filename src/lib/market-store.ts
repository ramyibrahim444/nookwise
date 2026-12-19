import { create } from "zustand";
import { KEY as STORE_KEY, uid } from "@/lib/nook-store";
import {
  DEFAULT_CATS, DEFAULT_PREFS, DEFAULT_SERVICES, DEFAULT_SETTINGS, DEFAULT_TEMPLATES, EVENT_GROUPS, MARKET_VERSION, OLD_NAMES, fillTemplate, questionsFor, sampleMarket,
  type Account, type AppNotification, type Job, type JobStatus, type MarketData, type Merchant, type Offer, type OfferStatus, type OpenRequest, type Product, type Quote, type QuoteTemplate,
  type Rating, type RatingDir, type Role, type Service, type ServiceCat, type SiteSettings, type Visit,
} from "@/lib/market-data";
import { deliverExternal } from "@/lib/notify-delivery";
import { addDays, quoteTotals, today } from "@/lib/market-schedule";

// Marketplace store: kept in this browser; the hosted version can mirror it to
// a shared database (see market-sync). The signed-in account id is kept apart
// from the shared data so it never syncs.
export const MARKET_KEY = `${STORE_KEY}:market`;
const SESSION_KEY = `${STORE_KEY}:me`;

interface MarketState extends MarketData {
  me: string | null;
  /** Admin is viewing the portal as a test account; nothing is sent or synced. */
  simulating: string | null;
  saveError: boolean;
  /** Offer counts per open request reported by the shared database (providers can't see rival offers). */
  counts: Record<string, number>;
  update: (fn: (m: MarketData) => MarketData) => void;
  setMe: (id: string | null) => void;
  reload: () => void;
}

function valid(v: unknown): v is MarketData {
  if (!v || typeof v !== "object") return false;
  const m = v as Partial<MarketData>;
  return [m.cats, m.services, m.accounts, m.jobs, m.ratings].every(Array.isArray);
}

/** Older saved quotes were just an amount, a note and a start date. */
export function upgradeQuote(q: unknown): Quote | undefined {
  if (!q || typeof q !== "object") return undefined;
  const o = q as Partial<Quote> & { amount?: number; note?: string; start?: string };
  if (Array.isArray(o.lines)) return { discount: 0, vat: "exempt", materials: "excluded", days: 1, visitFirst: false, milestones: [{ label: "On completion", pct: 100 }], warrantyMonths: 0, validUntil: addDays(today(), 14), note: "", exclusions: "", start: "", ...o, lines: o.lines } as Quote;
  const amount = Number(o.amount) || 0;
  return {
    lines: [{ id: "l1", text: o.note || "Quoted price", qty: 1, unit: "job", price: amount, kind: "other" }], discount: 0, vat: "exempt", materials: "excluded",
    start: o.start ?? "", days: 1, visitFirst: false, milestones: [{ label: "On completion", pct: 100 }], warrantyMonths: 0, validUntil: addDays(today(), 14), note: o.note ?? "", exclusions: "", amount,
  };
}

/** Brings saved or downloaded marketplace data up to the current shape. */
/** Adds new default categories and services, and renames ones still carrying an old default name. */
export function mergeCatalogue(cats: ServiceCat[], services: Service[]): { cats: ServiceCat[]; services: Service[] } {
  const rename = <T extends { id: string; name: readonly [string, string] }>(x: T, def: T | undefined) => (def && OLD_NAMES[x.id] && x.name[0] === OLD_NAMES[x.id][0] ? { ...x, name: def.name, ...("desc" in def ? { desc: (def as unknown as { desc: unknown }).desc } : {}) } : x);
  return {
    cats: [...cats.map((c) => rename(c, DEFAULT_CATS.find((d) => d.id === c.id))), ...DEFAULT_CATS.filter((d) => !cats.some((c) => c.id === d.id))],
    services: [...services.map((x) => rename(x, DEFAULT_SERVICES.find((d) => d.id === x.id))), ...DEFAULT_SERVICES.filter((d) => !services.some((x) => x.id === d.id))],
  };
}

export function upgrade(v: MarketData): MarketData {
  const samples = !Array.isArray((v as Partial<MarketData>).requests) ? sampleMarket() : null;
  const old = (v.version ?? 1) < MARKET_VERSION;
  const fresh = old ? sampleMarket() : null;
  if (fresh) {
    // New wording (finishing offices, consultancy offices), new services and categories; samples refreshed.
    v = {
      ...v,
      ...mergeCatalogue(v.cats, v.services),
      accounts: [...v.accounts.filter((a) => !a.sample), ...fresh.accounts],
      jobs: [...(v.jobs ?? []).filter((j) => !j.id.startsWith("sj")), ...fresh.jobs],
      ratings: [...(v.ratings ?? []).filter((r) => !r.id.startsWith("sr-")), ...fresh.ratings],
      requests: [...((v as Partial<MarketData>).requests ?? []).filter((r) => !r.id.startsWith("sq-")), ...fresh.requests],
      offers: [...((v as Partial<MarketData>).offers ?? []).filter((o) => !o.id.startsWith("so-")), ...fresh.offers],
    };
  }
  return {
    ...v,
    version: MARKET_VERSION,
    notifications: Array.isArray(v.notifications) ? v.notifications : fresh?.notifications ?? [],
    merchants: Array.isArray(v.merchants) ? v.merchants : [],
    products: Array.isArray(v.products) ? v.products : [],
    settings: { ...DEFAULT_SETTINGS, ...(v.settings ?? {}), home: { ...DEFAULT_SETTINGS.home, ...(v.settings?.home ?? {}) }, channels: { ...DEFAULT_SETTINGS.channels, ...(v.settings?.channels ?? {}) } },
    services: v.services.map((s) => ({ ...s, spots: Array.isArray(s.spots) ? s.spots : [], questions: Array.isArray(s.questions) ? s.questions : questionsFor(s.id) })),
    accounts: samples ? v.accounts.map((a) => (a.sample && a.provider && !a.provider.availability ? { ...a, provider: { ...a.provider, availability: samples.accounts.find((x) => x.id === a.id)?.provider?.availability } } : a)) : v.accounts,
    jobs: v.jobs.map((j) => (j.quote ? { ...j, quote: upgradeQuote(j.quote) } : j)),
    requests: samples ? samples.requests : v.requests,
    offers: samples ? samples.offers : Array.isArray(v.offers) ? v.offers : [],
    templates: Array.isArray(v.templates) ? v.templates : [],
  };
}

function read(): MarketData {
  try {
    const raw = window.localStorage.getItem(MARKET_KEY);
    if (raw) {
      const v = JSON.parse(raw) as unknown;
      if (valid(v)) return upgrade(v);
    }
  } catch { /* fall through to samples */ }
  return sampleMarket();
}

function readMe(): string | null {
  try { return window.localStorage.getItem(SESSION_KEY); } catch { return null; }
}

const pickData = (s: MarketData): MarketData => ({
  version: s.version, cats: s.cats, services: s.services, accounts: s.accounts, jobs: s.jobs, ratings: s.ratings, requests: s.requests, offers: s.offers, templates: s.templates,
  notifications: s.notifications, merchants: s.merchants, products: s.products, settings: s.settings,
});

export const useMarket = create<MarketState>((set, get) => ({
  ...read(),
  me: readMe(),
  simulating: null,
  saveError: false,
  counts: {},
  update: (fn) => {
    const next = fn(pickData(get()));
    set({ ...next });
    try {
      window.localStorage.setItem(MARKET_KEY, JSON.stringify(next));
      set({ saveError: false });
    } catch {
      set({ saveError: true });
    }
  },
  setMe: (id) => {
    set({ me: id });
    try { if (id) window.localStorage.setItem(SESSION_KEY, id); else window.localStorage.removeItem(SESSION_KEY); } catch { /* session lasts for this page */ }
  },
  reload: () => set({ ...read() }),
}));

if (typeof window !== "undefined") {
  try {
    window.addEventListener("storage", (e) => { if (e.key === MARKET_KEY) useMarket.getState().reload(); });
  } catch { /* no storage events */ }
}

// ---------- reads ----------

export function useMe(): Account | null {
  return useMarket((s) => (s.me ? s.accounts.find((a) => a.id === s.me) ?? null : null));
}
export const accountById = (id: string | null | undefined) => (id ? useMarket.getState().accounts.find((a) => a.id === id) ?? null : null);
export const serviceById = (id: string) => useMarket.getState().services.find((s) => s.id === id) ?? null;

// ---------- device-only accounts ----------

export class AuthError extends Error {}

async function hash(salt: string, password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type NewAccount = Omit<Account, "id" | "createdAt" | "pass" | "salt">;

export async function localSignUp(data: NewAccount, password: string, id?: string): Promise<string> {
  const email = data.email.trim().toLowerCase();
  const m = useMarket.getState();
  if (!id && m.accounts.some((a) => a.email.toLowerCase() === email && !a.sample)) throw new AuthError("exists");
  const salt = uid("s");
  const acc: Account = { ...data, email, id: id ?? uid("u"), createdAt: new Date().toISOString(), ...(id ? {} : { salt, pass: await hash(salt, password) }) };
  m.update((d) => ({ ...d, accounts: [...d.accounts.filter((a) => a.id !== acc.id), acc] }));
  m.setMe(acc.id);
  return acc.id;
}

export async function localSignIn(email: string, password: string): Promise<string> {
  const e = email.trim().toLowerCase();
  const acc = useMarket.getState().accounts.find((a) => a.email.toLowerCase() === e && a.pass && a.salt);
  if (!acc || (await hash(acc.salt!, password)) !== acc.pass) throw new AuthError("wrong");
  useMarket.getState().setMe(acc.id);
  return acc.id;
}

export function saveAccount(id: string, fn: (a: Account) => Account) {
  useMarket.getState().update((d) => ({ ...d, accounts: d.accounts.map((a) => (a.id === id ? fn(a) : a)) }));
}

/** Removes an account and its listing; past jobs and ratings stay, shown as a former member. */
export function deleteAccount(id: string) {
  const m = useMarket.getState();
  m.update((d) => ({
    ...d,
    accounts: d.accounts.filter((a) => a.id !== id),
    jobs: d.jobs.map((j) => (j.providerId === id && ["requested", "quoted", "accepted"].includes(j.status) ? { ...j, status: "cancelled" as JobStatus } : j)),
    requests: d.requests.map((r) => (r.customerId === id && r.status === "open" ? { ...r, status: "cancelled" as const } : r)),
    offers: d.offers.map((o) => (o.providerId === id && (o.status === "submitted" || o.status === "shortlisted") ? { ...o, status: "withdrawn" as OfferStatus } : o)),
    templates: d.templates.filter((t) => t.providerId !== id),
  }));
  if (m.me === id) m.setMe(null);
}

// ---------- jobs ----------

export interface JobInput { customerId: string | null; guest?: Job["guest"]; serviceId: string; stepId: string; bundleId: string; details: string; area: string; startBy: string; budget: string; rooms: string; visit?: Visit }

export function requestJobs(providerIds: string[], input: JobInput): string[] {
  const at = new Date().toISOString();
  const by = input.customerId ?? "guest";
  const jobs: Job[] = providerIds.map((pid) => ({ ...input, id: uid("j"), providerId: pid, status: "requested", history: [{ status: "requested", at, by }], createdAt: at }));
  useMarket.getState().update((d) => ({ ...d, jobs: [...jobs, ...d.jobs] }));
  for (const j of jobs) {
    if (j.visit) notify(j.providerId, "visit_requested", { from: nameOf(j.customerId), date: j.visit.date, time: j.visit.from, service: svcName(j.serviceId) }, { tab: "jobs" }, { kind: "job", id: j.id });
    else notify(j.providerId, "request_new", { from: nameOf(j.customerId), service: svcName(j.serviceId) }, { tab: "jobs" }, { kind: "job", id: j.id });
  }
  return jobs.map((j) => j.id);
}

export function setJobStatus(jobId: string, status: JobStatus, by: string, quote?: Quote) {
  const at = new Date().toISOString();
  useMarket.getState().update((d) => ({
    ...d,
    jobs: d.jobs.map((j) => {
      if (j.id !== jobId) return j;
      const next: Job = { ...j, status, ...(quote ? { quote: { ...quote, amount: quoteTotals(quote).total } } : {}), history: [...j.history, { status, at, by }] };
      // Accepting a quote books the work dates in the provider's calendar.
      if (status === "accepted" && next.quote) next.schedule = { start: next.quote.start || j.startBy || addDays(today(), 7), days: Math.max(1, next.quote.days || 1) };
      if (status === "completed" && next.visit && next.visit.status !== "declined") next.visit = { ...next.visit, status: "done" };
      return next;
    }),
  }));
  const j = useMarket.getState().jobs.find((x) => x.id === jobId);
  if (!j) return;
  const other = by === j.providerId ? j.customerId : j.providerId;
  const vars = { from: nameOf(by), service: svcName(j.serviceId), amount: j.quote ? money(j.quote.amount) : "" };
  const ev: Partial<Record<JobStatus, string>> = { quoted: "quote_sent", accepted: "quote_accepted", in_progress: "job_started", completed: "job_completed", cancelled: "job_cancelled", declined: "job_declined" };
  if (ev[status]) notify(other, ev[status]!, vars, { tab: "jobs" }, { kind: "job", id: j.id });
}

/** Messages on a job (all contact between homeowner and provider happens here). */
export function addJobMessage(jobId: string, from: string, text: string) {
  const t = text.trim().slice(0, 1000);
  if (!t) return;
  const at = new Date().toISOString();
  useMarket.getState().update((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === jobId ? { ...j, thread: [...(j.thread ?? []), { from, text: t, at }].slice(-100) } : j)) }));
  const j = useMarket.getState().jobs.find((x) => x.id === jobId);
  if (j) notify(from === j.providerId ? j.customerId : j.providerId, "message_new", { from: nameOf(from), text: t.slice(0, 120) }, { tab: "jobs" }, { kind: "job", id: j.id });
}

export function setVisit(jobId: string, visit: Visit) {
  useMarket.getState().update((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === jobId ? { ...j, visit } : j)) }));
  const j = useMarket.getState().jobs.find((x) => x.id === jobId);
  const me = useMarket.getState().me;
  if (!j || !me) return;
  const other = me === j.providerId ? j.customerId : j.providerId;
  const ev = visit.status === "proposed" ? "visit_proposed" : visit.status === "confirmed" ? "visit_confirmed" : visit.status === "declined" ? "visit_declined" : visit.status === "requested" ? "visit_requested" : null;
  if (ev) notify(other, ev, { from: nameOf(me), date: visit.date, time: visit.from }, { tab: "jobs" }, { kind: "job", id: j.id });
}

/** Which statuses each side may move a job to next. */
export function nextSteps(j: Job, side: "customer" | "provider"): JobStatus[] {
  if (side === "provider") {
    if (j.status === "requested") return ["quoted", "declined"];
    if (j.status === "quoted") return ["quoted", "declined"];
    if (j.status === "accepted") return ["in_progress", "cancelled"];
    if (j.status === "in_progress") return ["completed"];
    return [];
  }
  if (j.status === "requested") return ["cancelled"];
  if (j.status === "quoted") return ["accepted", "cancelled"];
  if (j.status === "accepted") return ["cancelled"];
  if (j.status === "in_progress") return ["completed"];
  return [];
}

// ---------- ratings ----------

export function canRate(j: Job, me: string): RatingDir | null {
  if (j.status !== "completed") return null;
  if (j.customerId === me) return "c2p";
  if (j.providerId === me && j.customerId) return "p2c";
  return null;
}

export function rate(j: Job, from: string, dir: RatingDir, stars: number, aspects: Record<string, number>, comment: string) {
  const to = dir === "c2p" ? j.providerId : j.customerId!;
  const existing = useMarket.getState().ratings.find((r) => r.jobId === j.id && r.dir === dir && r.from === from);
  const r: Rating = { id: existing?.id ?? uid("rt"), jobId: j.id, from, to, dir, stars, aspects, comment: comment.trim(), reply: existing?.reply ?? "", createdAt: existing?.createdAt ?? new Date().toISOString() };
  useMarket.getState().update((d) => ({ ...d, ratings: [r, ...d.ratings.filter((x) => x.id !== r.id)] }));
  if (!existing) notify(to, "rating_new", { from: nameOf(from), stars }, { tab: "reviews" }, { kind: "rating", id: r.id });
}

export function replyRating(id: string, reply: string) {
  updateRating(id, (r) => ({ ...r, reply: reply.trim() }));
  const r = useMarket.getState().ratings.find((x) => x.id === id);
  if (r && reply.trim()) notify(r.from, "rating_reply", { from: nameOf(r.to) }, { tab: "reviews" }, { kind: "rating", id });
}

export function updateRating(id: string, fn: (r: Rating) => Rating) {
  useMarket.getState().update((d) => ({ ...d, ratings: d.ratings.map((r) => (r.id === id ? fn(r) : r)) }));
}
export function deleteRating(id: string) {
  useMarket.getState().update((d) => ({ ...d, ratings: d.ratings.filter((r) => r.id !== id) }));
}

// ---------- admin: catalogue ----------

export function upsertService(s: Service) {
  useMarket.getState().update((d) => ({ ...d, services: d.services.some((x) => x.id === s.id) ? d.services.map((x) => (x.id === s.id ? s : x)) : [...d.services, s] }));
}
export function removeService(id: string) {
  useMarket.getState().update((d) => ({ ...d, services: d.services.filter((x) => x.id !== id) }));
}
export function upsertCat(c: ServiceCat) {
  useMarket.getState().update((d) => ({ ...d, cats: d.cats.some((x) => x.id === c.id) ? d.cats.map((x) => (x.id === c.id ? c : x)) : [...d.cats, c] }));
}
export function removeCat(id: string) {
  useMarket.getState().update((d) => ({ ...d, cats: d.cats.filter((x) => x.id !== id), services: d.services.filter((s) => s.cat !== id) }));
}
export function moveService(id: string, dir: -1 | 1) {
  useMarket.getState().update((d) => {
    const list = [...d.services].sort((a, b) => a.order - b.order);
    const i = list.findIndex((s) => s.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return d;
    [list[i], list[j]] = [list[j], list[i]];
    return { ...d, services: list.map((s, k) => ({ ...s, order: k + 1 })) };
  });
}
export function restoreCatalogue() {
  useMarket.getState().update((d) => ({ ...d, cats: DEFAULT_CATS, services: DEFAULT_SERVICES }));
}
export function removeSamples() {
  useMarket.getState().update((d) => {
    const ids = new Set(d.accounts.filter((a) => a.sample).map((a) => a.id));
    const reqIds = new Set(d.requests.filter((r) => ids.has(r.customerId)).map((r) => r.id));
    return {
      ...d, accounts: d.accounts.filter((a) => !a.sample), jobs: d.jobs.filter((j) => !ids.has(j.providerId) && !(j.customerId && ids.has(j.customerId))), ratings: d.ratings.filter((r) => !ids.has(r.from) && !ids.has(r.to)),
      requests: d.requests.filter((r) => !reqIds.has(r.id)), offers: d.offers.filter((o) => !reqIds.has(o.requestId) && !ids.has(o.providerId)),
      notifications: d.notifications.filter((n) => !ids.has(n.to)),
    };
  });
}
export function restoreSamples() {
  const s = sampleMarket();
  useMarket.getState().update((d) => {
    return {
      ...d, accounts: [...d.accounts.filter((a) => !a.sample), ...s.accounts], jobs: [...d.jobs.filter((j) => !j.id.startsWith("sj")), ...s.jobs], ratings: [...d.ratings.filter((r) => !r.id.startsWith("sr-")), ...s.ratings],
      notifications: [...d.notifications.filter((n) => !n.id.startsWith("sn-")), ...s.notifications],
      requests: [...d.requests.filter((r) => !r.id.startsWith("sq-")), ...s.requests], offers: [...d.offers.filter((o) => !o.id.startsWith("so-") && !o.requestId.startsWith("sq-")), ...s.offers],
    };
  });
}

export const newServiceId = () => uid("svc");
export const newCatId = () => uid("cat");
export type { Role };

// ---------- open requests and offers ----------

export function saveRequest(r: OpenRequest) {
  const at = new Date().toISOString();
  const next = { ...r, updatedAt: at };
  const isNew = !useMarket.getState().requests.some((x) => x.id === r.id);
  useMarket.getState().update((d) => ({ ...d, requests: d.requests.some((x) => x.id === r.id) ? d.requests.map((x) => (x.id === r.id ? next : x)) : [next, ...d.requests] }));
  if (isNew && r.status === "open") alertProviders(next);
}

/** Tell providers who offer the service in that governorate (and want alerts) about a new open request. */
function alertProviders(r: OpenRequest) {
  const m = useMarket.getState();
  const vars = { title: r.title, area: areaName(r.area), service: svcName(r.serviceId), date: r.dates.start, closes: r.closesAt.slice(0, 10) };
  m.accounts
    .filter((a) => a.provider && !a.suspended && a.id !== r.customerId && [a.provider.core, ...a.provider.extra].includes(r.serviceId) && a.provider.areas.includes(r.area) && (a.notify?.requestAlerts ?? true) && (!r.verifiedOnly || a.provider.verified))
    .slice(0, 50)
    .forEach((a) => notify(a.id, "open_request_match", vars, { tab: "find", requestId: r.id }, { kind: "request", id: r.id }));
}
export function updateRequest(id: string, fn: (r: OpenRequest) => OpenRequest) {
  const at = new Date().toISOString();
  useMarket.getState().update((d) => ({ ...d, requests: d.requests.map((r) => (r.id === id ? { ...fn(r), updatedAt: at } : r)) }));
}
export function deleteRequest(id: string) {
  useMarket.getState().update((d) => ({ ...d, requests: d.requests.filter((r) => r.id !== id), offers: d.offers.filter((o) => o.requestId !== id) }));
}

/** One live offer per provider per request: sending again replaces it. */
export function submitOffer(o: Offer) {
  const at = new Date().toISOString();
  const quote = { ...o.quote, amount: quoteTotals(o.quote).total };
  useMarket.getState().update((d) => {
    const existing = d.offers.find((x) => x.requestId === o.requestId && x.providerId === o.providerId);
    const next: Offer = existing ? { ...existing, ...o, id: existing.id, quote, status: existing.status === "shortlisted" ? "shortlisted" : "submitted", thread: existing.thread, createdAt: existing.createdAt, updatedAt: at } : { ...o, quote, createdAt: at, updatedAt: at };
    return { ...d, offers: existing ? d.offers.map((x) => (x.id === existing.id ? next : x)) : [next, ...d.offers] };
  });
  const r = useMarket.getState().requests.find((x) => x.id === o.requestId);
  const isUpdate = useMarket.getState().offers.some((x) => x.requestId === o.requestId && x.providerId === o.providerId && x.createdAt !== x.updatedAt);
  notify(o.customerId, isUpdate ? "offer_updated" : "offer_new", { from: nameOf(o.providerId), amount: money(quote.amount), title: r?.title ?? "" }, { tab: "requests", requestId: o.requestId }, { kind: "offer", id: useMarket.getState().offers.find((x) => x.requestId === o.requestId && x.providerId === o.providerId)?.id ?? o.id });
}
export function setOfferStatus(id: string, status: OfferStatus) {
  const at = new Date().toISOString();
  useMarket.getState().update((d) => ({ ...d, offers: d.offers.map((o) => (o.id === id ? { ...o, status, updatedAt: at } : o)) }));
  const o = useMarket.getState().offers.find((x) => x.id === id);
  const r = o && useMarket.getState().requests.find((x) => x.id === o.requestId);
  if (o && (status === "shortlisted" || status === "declined")) notify(o.providerId, status === "shortlisted" ? "offer_shortlisted" : "offer_declined", { title: r?.title ?? "" }, { tab: "offers", requestId: o.requestId }, { kind: "offer", id });
}
export function addOfferMessage(id: string, from: string, text: string) {
  const at = new Date().toISOString();
  const t = text.trim().slice(0, 600);
  if (!t) return;
  useMarket.getState().update((d) => ({ ...d, offers: d.offers.map((o) => (o.id === id ? { ...o, thread: [...o.thread, { from, text: t, at }].slice(-40), updatedAt: at } : o)) }));
  const o = useMarket.getState().offers.find((x) => x.id === id);
  if (o) {
    const toProvider = from !== o.providerId;
    notify(toProvider ? o.providerId : o.customerId, "message_new", { from: nameOf(from), text: t.slice(0, 120) }, { tab: toProvider ? "offers" : "requests", requestId: o.requestId }, { kind: "offer", id });
  }
}

/** Hire: the offer becomes a job with booked dates; the request closes and other offers are declined. */
export function acceptOffer(offerId: string, by: string): string | null {
  const m = useMarket.getState();
  const o = m.offers.find((x) => x.id === offerId);
  const r = o && m.requests.find((x) => x.id === o.requestId);
  if (!o || !r || r.status !== "open") return null;
  const at = new Date().toISOString();
  const jobId = uid("j");
  const job: Job = {
    id: jobId, customerId: r.customerId, providerId: o.providerId, serviceId: r.serviceId, stepId: r.stepId, bundleId: "",
    details: `${r.title}\n${r.details}`, area: r.area, startBy: r.dates.start, budget: r.budget.max ? String(r.budget.max) : "", rooms: r.rooms,
    status: "accepted", quote: o.quote, schedule: { start: o.quote.start, days: Math.max(1, o.quote.days) }, requestId: r.id, offerId: o.id,
    history: [{ status: "requested", at: r.createdAt, by: r.customerId }, { status: "quoted", at: o.createdAt, by: o.providerId }, { status: "accepted", at, by }], createdAt: at,
  };
  m.update((d) => ({
    ...d,
    offers: d.offers.map((x) => (x.requestId !== r.id ? x : x.id === o.id ? { ...x, status: "accepted", updatedAt: at } : x.status === "submitted" || x.status === "shortlisted" ? { ...x, status: "declined", updatedAt: at } : x)),
    requests: d.requests.map((x) => (x.id === r.id ? { ...x, status: "awarded", awardedOfferId: o.id, jobId, updatedAt: at } : x)),
    jobs: [job, ...d.jobs],
  }));
  notify(o.providerId, "offer_accepted", { from: nameOf(r.customerId), title: r.title, date: o.quote.start }, { tab: "jobs" }, { kind: "offer", id: o.id });
  m.offers.filter((x) => x.requestId === r.id && x.id !== o.id && (x.status === "submitted" || x.status === "shortlisted"))
    .forEach((x) => notify(x.providerId, "offer_declined", { title: r.title }, { tab: "offers", requestId: r.id }, { kind: "offer", id: x.id }));
  return jobId;
}

/** Offers on a request: the shared database may report more than this browser can see. */
export function offerCount(requestId: string): number {
  const m = useMarket.getState();
  const local = m.offers.filter((o) => o.requestId === requestId && o.status !== "withdrawn").length;
  return Math.max(local, m.counts[requestId] ?? 0);
}

// ---------- quote templates ----------

export function saveTemplate(t: QuoteTemplate) {
  useMarket.getState().update((d) => ({ ...d, templates: d.templates.some((x) => x.id === t.id) ? d.templates.map((x) => (x.id === t.id ? t : x)) : [t, ...d.templates] }));
}
export function deleteTemplate(id: string) {
  useMarket.getState().update((d) => ({ ...d, templates: d.templates.filter((x) => x.id !== id) }));
}

// ---------- notifications ----------

const nameOf = (id: string | null | undefined) => {
  const a = id ? useMarket.getState().accounts.find((x) => x.id === id) : undefined;
  return a ? a.provider?.business || a.name : "—";
};
const svcName = (id: string): [string, string] => { const x = useMarket.getState().services.find((s) => s.id === id); return x ? [x.name[0], x.name[1]] : [id, id]; };
const money = (n: number) => `${Math.round(n).toLocaleString("en-US")} EGP`;
const areaName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/**
 * Record a notification for a member and send it by the channels they chose.
 * The in-app copy is always kept; email, WhatsApp and SMS follow the member's
 * preferences and the channels the admin has switched on.
 */
export function notify(to: string | null | undefined, event: string, vars: Record<string, string | number | [string, string]>, link: AppNotification["link"], ref?: AppNotification["ref"]) {
  const m = useMarket.getState();
  if (!to || to === m.me) return;
  const acc = m.accounts.find((a) => a.id === to);
  const prefs = { ...DEFAULT_PREFS, ...(acc?.notify ?? {}) };
  const group = EVENT_GROUPS.find((g) => g.events.includes(event));
  const wanted = !group || prefs.events[group.id] !== false;
  const tpl = m.settings.templates[event] ?? DEFAULT_TEMPLATES[event];
  if (!tpl) return;
  const channels: AppNotification["channels"] = {};
  for (const ch of ["email", "whatsapp", "sms"] as const) {
    if (!m.settings.channels[ch]) continue;
    channels[ch] = wanted && prefs[ch] ? (m.simulating ? "simulated" : "pending") : "off";
  }
  const n: AppNotification = { id: uid("n"), to, from: m.me, event, title: fillTemplate(tpl.title, vars), body: fillTemplate(tpl.body, vars), link, ref, at: new Date().toISOString(), read: false, channels };
  m.update((d) => ({ ...d, notifications: [n, ...d.notifications].slice(0, 600) }));
  if (!m.simulating && Object.values(channels).includes("pending")) {
    void deliverExternal(n, acc ?? null).then((res) => {
      if (!res) return;
      useMarket.getState().update((d) => ({ ...d, notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, channels: { ...x.channels, ...res } } : x)) }));
    });
  }
}

export function markRead(ids: string[]) {
  const set = new Set(ids);
  useMarket.getState().update((d) => ({ ...d, notifications: d.notifications.map((n) => (set.has(n.id) && !n.read ? { ...n, read: true } : n)) }));
}

// ---------- site settings, merchants and products (admin) ----------

export function updateSettings(fn: (s: SiteSettings) => SiteSettings) {
  useMarket.getState().update((d) => ({ ...d, settings: fn(d.settings) }));
}
export function upsertProduct(p: Product) {
  useMarket.getState().update((d) => ({ ...d, products: d.products.some((x) => x.id === p.id) ? d.products.map((x) => (x.id === p.id ? p : x)) : [p, ...d.products] }));
}
export function removeProduct(id: string) {
  useMarket.getState().update((d) => ({ ...d, products: d.products.filter((x) => x.id !== id) }));
}
export function upsertMerchant(x: Merchant) {
  useMarket.getState().update((d) => ({ ...d, merchants: d.merchants.some((y) => y.id === x.id) ? d.merchants.map((y) => (y.id === x.id ? x : y)) : [...d.merchants, x] }));
}
export function removeMerchant(id: string) {
  useMarket.getState().update((d) => ({ ...d, merchants: d.merchants.filter((x) => x.id !== id), products: d.products.filter((p) => p.merchant !== id) }));
}

// ---------- admin: view the portal as a test account ----------

export function simulateAs(id: string) {
  const m = useMarket.getState();
  useMarket.setState({ simulating: m.simulating ?? (m.me ?? "") });
  m.setMe(id);
}
export function stopSimulation() {
  const m = useMarket.getState();
  const back = m.simulating;
  useMarket.setState({ simulating: null });
  m.setMe(back ? back : null);
}
