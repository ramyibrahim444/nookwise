import {
  DEFAULT_AVAILABILITY, ymdLocal,
  type Account, type Availability, type Busy, type Job, type Milestone, type Offer, type OpenRequest, type Quote, type QuoteLine, type QuoteTemplate,
} from "@/lib/market-data";
import { uid } from "@/lib/nook-store";

// Calendar, availability and quotation maths. Dates are local "YYYY-MM-DD"
// strings and times "HH:MM", so nothing shifts with time zones.

export const VAT_RATE = 0.14;

export const ymd = ymdLocal;
export function parseYmd(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function addDays(s: string, n: number): string {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
export const today = () => ymd(new Date());
export const dow = (s: string) => parseYmd(s).getDay();
export const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return (h || 0) * 60 + (m || 0); };
export const fromMin = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseYmd(s).getTime());

export function fmtDate(s: string, lang: "en" | "ar", opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  if (!isYmd(s)) return s || "—";
  return parseYmd(s).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", opts);
}
/** Egyptian calendars start on Saturday. */
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];
export const weekdayName = (d: number, lang: "en" | "ar", style: "short" | "long" = "short") =>
  new Date(2024, 0, 7 + d).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { weekday: style });

export function fmtTime(t: string, lang: "en" | "ar"): string {
  const d = new Date(2000, 0, 1, Math.floor(toMin(t) / 60), toMin(t) % 60);
  return d.toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-GB", { hour: "numeric", minute: "2-digit" });
}
export const fmtMoney = (n: number, lang: "en" | "ar") => `${Math.round(n).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} ${lang === "ar" ? "ج.م" : "EGP"}`;

// ---------- availability ----------

export function availOf(a: Account | null | undefined): Availability {
  const v = a?.provider?.availability;
  if (!v) return DEFAULT_AVAILABILITY;
  return {
    ...DEFAULT_AVAILABILITY, ...v,
    week: Array.from({ length: 7 }, (_, i) => ({ ...DEFAULT_AVAILABILITY.week[i], ...(v.week?.[i] ?? {}) })),
    blocked: Array.isArray(v.blocked) ? v.blocked : [], extra: Array.isArray(v.extra) ? v.extra : [],
  };
}

export const isBlocked = (av: Availability, date: string) => av.blocked.some((b) => date >= b.from && date <= (b.to || b.from));

/** A day the provider works: weekly hours or a one-off extra window, and not time off. */
export function isWorkDay(av: Availability, date: string): boolean {
  if (isBlocked(av, date)) return false;
  return av.extra.some((e) => e.date === date) || !!av.week[dow(date)]?.on;
}

/** The working dates a job of `days` working days occupies from `start`. */
export function workDates(av: Availability, start: string, days: number): string[] {
  const out: string[] = [];
  if (!isYmd(start)) return out;
  let d = start;
  for (let guard = 0; out.length < Math.max(1, days) && guard < 400; guard++) {
    if (isWorkDay(av, d)) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

/** Busy entries created by this provider's own jobs (work days and site visits). */
export function busyFromJobs(a: Account, jobs: Job[]): Busy[] {
  const av = availOf(a);
  const out: Busy[] = [];
  for (const j of jobs) {
    if (j.providerId !== a.id) continue;
    if (j.schedule && (j.status === "accepted" || j.status === "in_progress")) {
      workDates(av, j.schedule.start, j.schedule.days).forEach((date) => out.push({ ref: j.id, date, kind: "work" }));
    }
    if (j.visit && (j.visit.status === "requested" || j.visit.status === "proposed" || j.visit.status === "confirmed") && !["declined", "cancelled", "completed"].includes(j.status)) {
      out.push({ ref: j.id, date: j.visit.date, kind: "visit", from: j.visit.from, to: j.visit.to });
    }
  }
  return out.sort((x, y) => (x.date + (x.from ?? "")).localeCompare(y.date + (y.from ?? "")));
}

/** Everything known to be busy: the provider's published list plus jobs visible here. */
export function busyOf(a: Account, jobs: Job[]): Busy[] {
  const map = new Map<string, Busy>();
  for (const b of [...(a.provider?.busy ?? []), ...busyFromJobs(a, jobs)]) map.set(`${b.ref}|${b.kind}|${b.date}`, b);
  return [...map.values()];
}

export const dayLoad = (busy: Busy[], date: string) => new Set(busy.filter((b) => b.kind === "work" && b.date === date).map((b) => b.ref)).size;

export type DayState = "free" | "partial" | "full" | "off" | "past";

/** How a calendar day looks to customers. */
export function dayState(a: Account, busy: Busy[], date: string, now = new Date()): DayState {
  const av = availOf(a);
  if (date < ymd(now)) return "past";
  if (date > addDays(ymd(now), av.horizonDays)) return "off";
  if (!isWorkDay(av, date)) return "off";
  const load = dayLoad(busy, date);
  if (load >= av.capacity) return "full";
  return load > 0 ? "partial" : "free";
}

/** Can start or continue work on this date. */
export const freeForWork = (a: Account, busy: Busy[], date: string, now = new Date()) => {
  const s = dayState(a, busy, date, now);
  return s === "free" || s === "partial";
};

/** Free site-visit start times on a date, after notice, slot length, buffers and other visits. */
export function visitSlots(a: Account, busy: Busy[], date: string, now = new Date()): { from: string; to: string }[] {
  const av = availOf(a);
  if (!av.visits || !freeForWork(a, busy, date, now)) return [];
  const windows: { from: string; to: string }[] = [];
  if (av.week[dow(date)]?.on) windows.push({ from: av.week[dow(date)].from, to: av.week[dow(date)].to });
  av.extra.filter((e) => e.date === date).forEach((e) => windows.push({ from: e.from, to: e.to }));
  const earliest = now.getTime() + av.noticeHours * 3600000;
  const taken = busy.filter((b) => b.kind === "visit" && b.date === date && b.from && b.to).map((b) => [toMin(b.from!) - av.bufferMins, toMin(b.to!) + av.bufferMins]);
  const step = Math.max(15, av.slotMins + av.bufferMins);
  const seen = new Set<string>();
  const out: { from: string; to: string }[] = [];
  for (const w of windows) {
    for (let t = toMin(w.from); t + av.slotMins <= toMin(w.to); t += step) {
      const start = parseYmd(date);
      start.setHours(0, t, 0, 0);
      if (start.getTime() < earliest) continue;
      if (taken.some(([s, e]) => t < e && t + av.slotMins > s)) continue;
      const from = fromMin(t);
      if (seen.has(from)) continue;
      seen.add(from);
      out.push({ from, to: fromMin(t + av.slotMins) });
    }
  }
  return out.sort((x, y) => x.from.localeCompare(y.from));
}

/** First date (from tomorrow) the provider can start work, within their booking horizon. */
export function nextFreeDay(a: Account, busy: Busy[], now = new Date()): string | null {
  const av = availOf(a);
  const start = addDays(ymd(now), 1);
  for (let i = 0; i <= av.horizonDays; i++) {
    const d = addDays(start, i);
    if (freeForWork(a, busy, d, now)) return d;
  }
  return null;
}

/** True if the provider has at least one free working day in [from, to]. */
export function freeInWindow(a: Account, busy: Busy[], from: string, to: string, now = new Date()): boolean {
  if (!isYmd(from)) return false;
  const end = isYmd(to) && to >= from ? to : from;
  for (let d = from, i = 0; d <= end && i < 120; d = addDays(d, 1), i++) if (freeForWork(a, busy, d, now)) return true;
  return false;
}

// ---------- quotations ----------

export const lineTotal = (l: QuoteLine) => Math.max(0, (Number(l.qty) || 0) * (Number(l.price) || 0));

export function quoteTotals(q: Pick<Quote, "lines" | "discount" | "vat">) {
  const subtotal = q.lines.reduce((s, l) => s + lineTotal(l), 0);
  const discount = Math.min(Math.max(0, Number(q.discount) || 0), subtotal);
  const net = subtotal - discount;
  const vat = q.vat === "added" ? net * VAT_RATE : q.vat === "included" ? net - net / (1 + VAT_RATE) : 0;
  const total = q.vat === "added" ? net + vat : net;
  const round = (n: number) => Math.round(n * 100) / 100;
  return { subtotal: round(subtotal), discount: round(discount), net: round(net), vat: round(vat), total: round(total) };
}

export const milestoneSum = (ms: Milestone[]) => ms.reduce((s, m) => s + (Number(m.pct) || 0), 0);

export const DEFAULT_MILESTONES: Record<"en" | "ar", Milestone[]> = {
  en: [{ label: "Advance on signing", pct: 30 }, { label: "Halfway", pct: 40 }, { label: "On handover", pct: 30 }],
  ar: [{ label: "مقدم عند التعاقد", pct: 30 }, { label: "منتصف الأعمال", pct: 40 }, { label: "عند التسليم", pct: 30 }],
};

/** Problems that stop a quotation being sent (empty = valid). */
export function quoteProblems(q: Quote, opts: { minStart?: string } = {}): string[] {
  const p: string[] = [];
  const t = quoteTotals(q);
  if (!q.lines.length || q.lines.some((l) => !l.text.trim())) p.push("lines");
  if (q.lines.some((l) => !(Number(l.qty) > 0) || Number(l.price) < 0)) p.push("lineValues");
  if (!(t.total > 0)) p.push("total");
  if (!isYmd(q.start)) p.push("start");
  else if (opts.minStart && q.start < opts.minStart) p.push("startPast");
  if (!(q.days >= 1 && q.days <= 365)) p.push("days");
  if (!q.milestones.length || q.milestones.some((m) => !m.label.trim() || !(m.pct > 0)) || Math.round(milestoneSum(q.milestones)) !== 100) p.push("milestones");
  if (!(q.warrantyMonths >= 0 && q.warrantyMonths <= 120)) p.push("warranty");
  if (!isYmd(q.validUntil) || q.validUntil < today()) p.push("valid");
  return p;
}

// ---------- open requests and offers ----------

export type RequestState = "open" | "choosing" | "expired" | "awarded" | "cancelled";

export const offerLive = (o: Offer, now = new Date()) => (o.status === "submitted" || o.status === "shortlisted") && o.quote.validUntil >= ymd(now);

/** open: taking offers · choosing: deadline passed, live offers to pick from · expired: none left. */
export function requestState(r: OpenRequest, offers: Offer[], now = new Date()): RequestState {
  if (r.status === "awarded" || r.status === "cancelled") return r.status;
  if (Date.parse(r.closesAt) > now.getTime()) return "open";
  return offers.some((o) => o.requestId === r.id && offerLive(o, now)) ? "choosing" : "expired";
}

/** Why a provider can't send an offer (null = can). */
export function offerBlock(p: Account, r: OpenRequest, offers: Offer[], count: number, now = new Date()): string | null {
  if (!p.provider) return "notProvider";
  if (p.id === r.customerId) return "own";
  if (p.suspended) return "suspended";
  if (requestState(r, offers, now) !== "open") return "closed";
  const services = [p.provider.core, ...p.provider.extra];
  if (!services.includes(r.serviceId)) return "service";
  if (r.verifiedOnly && !p.provider.verified) return "verified";
  const mine = offers.find((o) => o.requestId === r.id && o.providerId === p.id && o.status !== "withdrawn");
  if (!mine && count >= r.maxOffers) return "full";
  return null;
}

export function closesIn(iso: string, lang: "en" | "ar", now = new Date()): string {
  const ms = Date.parse(iso) - now.getTime();
  if (ms <= 0) return lang === "ar" ? "انتهى استقبال العروض" : "Offers closed";
  const h = Math.floor(ms / 3600000);
  if (h < 24) return lang === "ar" ? `يغلق خلال ${Math.max(1, h)} ساعة` : `Closes in ${Math.max(1, h)} h`;
  const d = Math.ceil(h / 24);
  return lang === "ar" ? `يغلق خلال ${d} يوم` : `Closes in ${d} day${d > 1 ? "s" : ""}`;
}

export function emptyQuote(lang: "en" | "ar", start = addDays(today(), 7)): Quote {
  return {
    lines: [{ id: uid("l"), text: "", qty: 1, unit: lang === "ar" ? "مقطوعية" : "job", price: 0, kind: "labour" }],
    discount: 0, vat: "exempt", materials: "included", start, days: 5, visitFirst: false,
    milestones: DEFAULT_MILESTONES[lang].map((m) => ({ ...m })), warrantyMonths: 12, validUntil: addDays(today(), 14), note: "", exclusions: "", amount: 0,
  };
}

/** Quote from a saved template, keeping the dates of the current draft. */
export function quoteFromTemplate(t: QuoteTemplate, base: Quote): Quote {
  return { ...base, lines: t.lines.map((l) => ({ ...l, id: uid("l") })), vat: t.vat, materials: t.materials, milestones: t.milestones.map((m) => ({ ...m })), warrantyMonths: t.warrantyMonths, validUntil: addDays(today(), Math.max(1, t.validDays)), note: t.note, exclusions: t.exclusions };
}

export const nextFreeLabel = (date: string | null, lang: "en" | "ar") =>
  date ? `${lang === "ar" ? "أقرب موعد" : "Next available"}: ${fmtDate(date, lang)}` : lang === "ar" ? "محجوز بالكامل حاليًا" : "Fully booked for now";
