import { providerServices, type Account, type Bi, type MarketData } from "@/lib/market-data";
import { busyOf, fmtDate, fmtTime, freeInWindow, offerBlock, offerLive, requestState } from "@/lib/market-schedule";
import type { AccountTab } from "@/lib/nook-ui";

// What each account needs to act on, used by the dashboard list and the header badge.
export interface Attention { id: string; tab: AccountTab; requestId?: string; text: Bi; tone: "action" | "info" }

const nameOf = (m: Pick<MarketData, "accounts">, id: string | null) => {
  const a = id ? m.accounts.find((x) => x.id === id) : undefined;
  return a ? a.provider?.business || a.name : "—";
};

export function attentionFor(me: Account, m: Pick<MarketData, "accounts" | "jobs" | "ratings" | "requests" | "offers" | "services">, counts: Record<string, number> = {}, now = new Date()): Attention[] {
  const out: Attention[] = [];
  const rated = (jobId: string) => m.ratings.some((r) => r.jobId === jobId && r.from === me.id);
  const svc = (id: string): Bi => m.services.find((s) => s.id === id)?.name ?? [id, id];
  const d = (s: string): Bi => [fmtDate(s, "en"), fmtDate(s, "ar")];

  if (me.role === "customer") {
    for (const r of m.requests.filter((x) => x.customerId === me.id)) {
      const st = requestState(r, m.offers, now);
      const live = m.offers.filter((o) => o.requestId === r.id && offerLive(o, now)).length;
      if ((st === "open" || st === "choosing") && live > 0) out.push({ id: `req-${r.id}`, tab: "requests", requestId: r.id, tone: "action", text: [`${live} offer${live > 1 ? "s" : ""} on “${r.title}” — compare and hire`, `${live} عرض على «${r.title}» — قارن واختر`] });
      else if (st === "expired") out.push({ id: `exp-${r.id}`, tab: "requests", requestId: r.id, tone: "info", text: [`No offers on “${r.title}” before the deadline — extend it or repost`, `لم تصل عروض على «${r.title}» قبل الموعد — مدّد الموعد أو أعد النشر`] });
    }
    for (const j of m.jobs.filter((x) => x.customerId === me.id)) {
      if (j.status === "quoted") out.push({ id: `q-${j.id}`, tab: "jobs", tone: "action", text: [`Quote from ${nameOf(m, j.providerId)} for ${svc(j.serviceId)[0]} is ready`, `عرض سعر من ${nameOf(m, j.providerId)} لـ${svc(j.serviceId)[1]} جاهز`] });
      if (j.visit?.status === "proposed" && j.status !== "cancelled") out.push({ id: `vp-${j.id}`, tab: "jobs", tone: "action", text: [`${nameOf(m, j.providerId)} proposed a visit on ${d(j.visit.date)[0]} at ${fmtTime(j.visit.from, "en")}`, `${nameOf(m, j.providerId)} اقترح معاينة يوم ${d(j.visit.date)[1]} الساعة ${fmtTime(j.visit.from, "ar")}`] });
      if (j.status === "completed" && !rated(j.id)) out.push({ id: `rt-${j.id}`, tab: "jobs", tone: "action", text: [`Rate ${nameOf(m, j.providerId)} for the completed job`, `قيّم ${nameOf(m, j.providerId)} على العمل المنجز`] });
    }
    return out;
  }

  // Provider
  for (const j of m.jobs.filter((x) => x.providerId === me.id)) {
    const who = j.customerId ? nameOf(m, j.customerId) : j.guest?.name ?? "—";
    if (j.status === "requested") out.push({ id: `nr-${j.id}`, tab: "jobs", tone: "action", text: [`New request from ${who}: ${svc(j.serviceId)[0]}`, `طلب جديد من ${who}: ${svc(j.serviceId)[1]}`] });
    if (j.visit?.status === "requested" && !["cancelled", "declined", "completed"].includes(j.status)) out.push({ id: `vr-${j.id}`, tab: "jobs", tone: "action", text: [`Confirm the site visit with ${who} on ${d(j.visit.date)[0]} at ${fmtTime(j.visit.from, "en")}`, `أكّد المعاينة مع ${who} يوم ${d(j.visit.date)[1]} الساعة ${fmtTime(j.visit.from, "ar")}`] });
    if (j.status === "accepted" && j.schedule) out.push({ id: `hs-${j.id}`, tab: "jobs", tone: "action", text: [`Hired by ${who} — work starts ${d(j.schedule.start)[0]}`, `تم اختيارك من ${who} — يبدأ العمل ${d(j.schedule.start)[1]}`] });
    if (j.status === "completed" && j.customerId && !rated(j.id)) out.push({ id: `rc-${j.id}`, tab: "jobs", tone: "action", text: [`Rate ${who} for the completed job`, `قيّم ${who} على العمل المنجز`] });
  }
  for (const o of m.offers.filter((x) => x.providerId === me.id && (x.status === "submitted" || x.status === "shortlisted"))) {
    const last = o.thread.at(-1);
    const r = m.requests.find((x) => x.id === o.requestId);
    if (last && last.from !== me.id && r) out.push({ id: `qa-${o.id}`, tab: "offers", requestId: r.id, tone: "action", text: [`Question from the homeowner on “${r.title}”`, `سؤال من صاحب الطلب على «${r.title}»`] });
  }
  const mine = providerServices(me);
  const busy = busyOf(me, m.jobs);
  const matching = m.requests.filter((r) => mine.includes(r.serviceId) && me.provider!.areas.includes(r.area) && !m.offers.some((o) => o.requestId === r.id && o.providerId === me.id)
    && offerBlock(me, r, m.offers, Math.max(m.offers.filter((o) => o.requestId === r.id && o.status !== "withdrawn").length, counts[r.id] ?? 0), now) === null
    && freeInWindow(me, busy, r.dates.start, r.dates.end || r.dates.start, now)).length;
  if (matching > 0) out.push({ id: "match", tab: "find", tone: "info", text: [`${matching} open request${matching > 1 ? "s" : ""} match your services, areas and free dates`, `${matching} طلب مفتوح يناسب خدماتك ومناطقك ومواعيدك المتاحة`] });
  return out;
}
