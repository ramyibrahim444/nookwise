import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  ArrowLeft, CalendarDays, CheckCircle2, ClipboardList, Download, FileText, MapPin, MessageCircle, Pencil, Plus, Search, Send, Star, Undo2, XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Stars, SvcIcon, VerifiedMark } from "@/components/nook/market-ui";
import { QuoteDoc, QuoteForm } from "@/components/nook/quote-form";
import { AnswerList } from "@/components/nook/request-wizard";
import { useConfirm } from "@/hooks/use-confirm";
import { GOVERNORATES, hiresOf, providerServices, scoreOf, type Account, type Bi, type Job, type Offer, type OpenRequest } from "@/lib/market-data";
import {
  addDays, availOf, busyOf, closesIn, emptyQuote, fmtDate, fmtMoney, freeForWork, freeInWindow, offerBlock, offerLive, quoteTotals, requestState, workDates, type RequestState,
} from "@/lib/market-schedule";
import { acceptOffer, addOfferMessage, setOfferStatus, submitOffer, updateRequest, useMarket } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { PLAN } from "@/lib/nook-plan";
import { uid, useLang } from "@/lib/nook-store";
import { goAccountTab, postRequest, useUi } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

const TX = {
  open: ["Taking offers", "يستقبل العروض"], choosing: ["Choose a provider", "اختر مقدم الخدمة"], expired: ["No offers — expired", "انتهى بلا عروض"], awarded: ["Hired", "تم الاختيار"], cancelled: ["Cancelled", "ملغي"],
  offers: ["offers", "عروض"],
  of: ["of", "من"],
  budget: ["Budget", "الميزانية"],
  noBudget: ["Budget not set", "ميزانية غير محددة"],
  start: ["Start", "البدء"],
  flex3d: ["± 3 days", "± ٣ أيام"], flex1w: ["± 1 week", "± أسبوع"], flexible: ["flexible", "مرن"], exact: ["exact date", "تاريخ محدد"],
  visit: ["Site visit wanted", "يرغب في معاينة"],
  materials: ["Materials", "الخامات"], mCustomer: ["by the homeowner", "على صاحب الوحدة"], mProvider: ["by the provider", "على مقدم الخدمة"], mDiscuss: ["to discuss", "للنقاش"],
  level: ["Level", "المستوى"], economy: ["Economy", "اقتصادي"], standard: ["Standard", "متوسط"], premium: ["Premium", "فاخر"],
  floor: ["Floor", "الدور"], lift: ["lift", "مصعد"], noLift: ["no lift", "بدون مصعد"],
  core: ["Core & shell", "طوب أو محارة"], semi: ["Semi-finished", "نصف تشطيب"], renovation: ["Renovation", "تجديد"],
  posted: ["Posted by", "نشره"],
  photos: ["Photos", "صور"],
  rooms: ["Rooms", "الغرف"],
  // provider board
  findTitle: ["Open requests", "الطلبات المفتوحة"],
  findIntro: ["Homeowners describe the job and dates; send an itemised offer before the deadline.", "يصف أصحاب الوحدات العمل والمواعيد؛ أرسل عرضًا مفصلًا قبل الموعد."],
  search: ["Search requests", "ابحث في الطلبات"],
  myServices: ["My services only", "خدماتي فقط"],
  myAreas: ["My areas only", "مناطقي فقط"],
  freeOnly: ["Dates I'm free", "مواعيد متاحة لي"],
  sort: ["Sort", "ترتيب"],
  sNew: ["Newest", "الأحدث"], sClosing: ["Closing soon", "يغلق قريبًا"], sBudget: ["Highest budget", "الأعلى ميزانية"], sStart: ["Starting soonest", "الأقرب بدءًا"],
  none: ["No open requests match these filters.", "لا توجد طلبات مفتوحة بهذه الفلاتر."],
  view: ["View & send offer", "عرض وإرسال عرض"],
  viewMine: ["View my offer", "عرض عرضي"],
  sent: ["Offer sent", "تم إرسال العرض"],
  youFree: ["You're free on the start date", "متاح في تاريخ البدء"],
  youBusy: ["Booked on the start date", "محجوز في تاريخ البدء"],
  sample: ["Sample request", "طلب تجريبي"],
  sendOffer: ["Send offer", "إرسال العرض"],
  updateOffer: ["Update offer", "تحديث العرض"],
  withdraw: ["Withdraw offer", "سحب العرض"],
  withdrawQ: ["Withdraw your offer?", "سحب عرضك؟"],
  withdrawD: ["The homeowner will no longer see it. You can send a new one while the request is open.", "لن يظهر لصاحب الطلب، ويمكنك إرسال عرض جديد طالما الطلب مفتوح."],
  keep: ["Keep it", "إبقاؤه"],
  offerSent: ["Offer sent. The homeowner can compare it and ask you questions.", "تم إرسال العرض. يمكن لصاحب الطلب مقارنته وسؤالك."],
  offerUpdated: ["Offer updated.", "تم تحديث العرض."],
  yourOffer: ["Your offer", "عرضك"],
  freeDays: ["Your first free day in the requested window", "أول يوم متاح لك في الفترة المطلوبة"],
  noFree: ["You have no free days in the requested window — propose another start date.", "لا توجد أيام متاحة لك في الفترة المطلوبة — اقترح تاريخ بدء آخر."],
  blocked: {
    own: ["This is your own request.", "هذا طلبك."], suspended: ["Your account is suspended.", "حسابك موقوف."], closed: ["This request isn't taking offers any more.", "هذا الطلب لم يعد يستقبل عروضًا."],
    service: ["This request is for a service you don't list. Add it in Business profile to send offers.", "هذا الطلب لخدمة لا تقدمها. أضفها في ملف النشاط لإرسال عروض."],
    verified: ["Only verified providers can send offers on this request.", "هذا الطلب يقبل عروضًا من الموثّقين فقط."],
    full: ["This request already has the maximum number of offers.", "وصل هذا الطلب للحد الأقصى من العروض."],
    notProvider: ["Sign in with a provider account to send offers.", "سجّل الدخول بحساب مقدم خدمة لإرسال عروض."],
  } as Record<string, Bi>,
  // my offers
  myOffers: ["My offers", "عروضي"],
  active: ["Active", "نشطة"], hired: ["Hired", "تم اختياري"], closedG: ["Closed", "مغلقة"],
  oSubmitted: ["Sent", "مرسل"], oShortlisted: ["Shortlisted", "في القائمة المختصرة"], oAccepted: ["Accepted", "مقبول"], oDeclined: ["Declined", "مرفوض"], oWithdrawn: ["Withdrawn", "مسحوب"], oExpired: ["Expired", "منتهي"],
  noOffers: ["No offers yet.", "لا توجد عروض بعد."],
  // customer
  myReqs: ["My requests", "طلباتي"],
  post: ["Post a request", "انشر طلبًا"],
  postIntro: ["Describe the job once and receive offers from several providers. Compare price, rating, dates and terms, then hire.", "صف العمل مرة واحدة واستقبل عروضًا من عدة مقدمي خدمة. قارن السعر والتقييم والمواعيد والشروط ثم اختر."],
  noReqs: ["You haven't posted a request yet.", "لم تنشر أي طلب بعد."],
  viewOffers: ["View offers", "عرض العروض"],
  back: ["All my requests", "كل طلباتي"],
  edit: ["Edit", "تعديل"],
  extend: ["Extend 3 days", "تمديد ٣ أيام"],
  repost: ["Repost for 3 days", "إعادة النشر ٣ أيام"],
  cancel: ["Cancel request", "إلغاء الطلب"],
  cancelQ: ["Cancel this request?", "إلغاء هذا الطلب؟"],
  cancelD: ["Providers can no longer send offers, and offers already sent are closed.", "لن يتمكن مقدمو الخدمة من إرسال عروض، وتُغلق العروض المرسلة."],
  extended: ["Deadline extended.", "تم تمديد الموعد."],
  details: ["Request details", "تفاصيل الطلب"],
  compare: ["Offers", "العروض"],
  sortBy: ["Sort by", "ترتيب حسب"],
  byPrice: ["Lowest price", "الأقل سعرًا"], byRating: ["Best rated", "الأعلى تقييمًا"], byStart: ["Earliest start", "الأقرب بدءًا"],
  cards: ["Cards", "بطاقات"], table: ["Table", "جدول"],
  excel: ["Download comparison (Excel)", "تنزيل المقارنة (إكسل)"],
  xlsxErr: ["The comparison couldn't be downloaded.", "تعذّر تنزيل المقارنة."],
  lowest: ["Lowest price", "الأقل سعرًا"], bestRated: ["Best rated", "الأعلى تقييمًا"], earliest: ["Earliest start", "الأقرب بدءًا"],
  total: ["Total", "الإجمالي"],
  perM2: ["per m²", "للمتر"],
  startOn: ["Starts", "يبدأ"],
  ends: ["ends about", "ينتهي تقريبًا"],
  days: ["working days", "يوم عمل"],
  warranty: ["Warranty", "الضمان"], months: ["months", "شهر"],
  payments: ["Payments", "الدفعات"],
  validUntil: ["Valid until", "صالح حتى"],
  visitFirst: ["Visit before final price", "معاينة قبل السعر النهائي"],
  quotation: ["Quotation", "عرض السعر"],
  questions: ["Questions", "أسئلة"],
  shortlist: ["Shortlist", "القائمة المختصرة"],
  unshortlist: ["Remove from shortlist", "إزالة من القائمة المختصرة"],
  decline: ["Decline", "رفض"],
  declineQ: ["Decline this offer?", "رفض هذا العرض؟"],
  hire: ["Hire", "اختيار"],
  hireQ: ["Hire {p} for {t}?", "اختيار {p} مقابل {t}؟"],
  hireD: ["We'll book {s} for {d} working days and decline the other offers. You'll keep talking to them on the job's messages — every step stays on Architectly.", "سنحجز {s} لمدة {d} يوم عمل ونعتذر لباقي العروض. ستكمل التواصل معهم من رسائل الطلب — كل خطوة تبقى على اركيتكتلي."],
  hiredToast: ["Hired! The job is under Bookings & quotes.", "تم الاختيار! تجد العمل في الحجوزات وعروض الأسعار."],
  noOffersYet: ["No offers yet. Matching providers see your request in their “Find work” list.", "لا توجد عروض بعد. يظهر طلبك لمقدمي الخدمة المناسبين في قائمة «ابحث عن عمل»."],
  expiredOffer: ["Offer expired", "انتهت صلاحية العرض"],
  provider: ["Provider", "مقدم الخدمة"],
  rating: ["Rating", "التقييم"],
  jobs: ["Jobs done", "أعمال منفذة"],
  status: ["Status", "الحالة"],
  vat: ["VAT", "الضريبة"],
  profile: ["Profile", "الملف"],
  // thread
  ask: ["Ask a question", "اطرح سؤالًا"],
  reply: ["Reply", "رد"],
  send: ["Send", "إرسال"],
  msgLabel: ["Message", "الرسالة"],
  threadEmpty: ["No messages yet. Questions and answers stay with this offer.", "لا توجد رسائل بعد. الأسئلة والأجوبة تبقى مع هذا العرض."],
  you: ["You", "أنت"],
} as const;

type TKey = Exclude<keyof typeof TX, "blocked">;
const useTx = () => {
  const lang = useLang();
  return (k: TKey, v?: Record<string, string | number>) => Object.entries(v ?? {}).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), pick(lang, TX[k] as Bi));
};
const selectCls = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

function useCounts() {
  const offers = useMarket((s) => s.offers);
  const counts = useMarket((s) => s.counts);
  return useMemo(() => (id: string) => Math.max(offers.filter((o) => o.requestId === id && o.status !== "withdrawn").length, counts[id] ?? 0), [offers, counts]);
}

export function StateBadge({ state }: { state: RequestState }) {
  const tx = useTx();
  const tone: Record<RequestState, string> = {
    open: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200", choosing: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
    expired: "bg-muted text-muted-foreground", awarded: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200", cancelled: "bg-muted text-muted-foreground",
  };
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", tone[state])}>{tx(state)}</span>;
}

/** Everything about a request a provider needs to price it (no contact details). */
export function RequestDetail({ r, showOwner }: { r: OpenRequest; showOwner?: boolean }) {
  const lang = useLang();
  const tx = useTx();
  const services = useMarket((s) => s.services);
  const owner = useMarket((s) => s.accounts.find((a) => a.id === r.customerId));
  const ratings = useMarket((s) => s.ratings);
  const svc = services.find((s) => s.id === r.serviceId);
  const step = PLAN.find((p) => p.id === r.stepId);
  const [big, setBig] = useState<string | null>(null);
  const sc = scoreOf(ratings, r.customerId, "p2c");
  return (
    <div className="space-y-3 text-sm">
      <p className="flex flex-wrap items-center gap-2 text-muted-foreground">{svc && <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-foreground"><SvcIcon name={svc.icon} className="size-3.5" /> {pick(lang, svc.name)}</span>}{step && <span>{pick(lang, step.title)}</span>}</p>
      <p className="whitespace-pre-line">{r.details}</p>
      <AnswerList questions={svc?.questions ?? []} answers={r.answers} />
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {r.sizeM2 !== null && <Row k={pick(lang, ["Size", "المساحة"])} v={`${r.sizeM2} ${pick(lang, ["m²", "م²"])}`} />}
        <Row k={tx("level")} v={tx(r.level)} />
        <Row k={tx("materials")} v={tx(r.materials === "customer" ? "mCustomer" : r.materials === "provider" ? "mProvider" : "mDiscuss")} />
        <Row k={pick(lang, ["Property", "الوحدة"])} v={`${tx(r.property.stage)}${r.property.floor !== null ? ` · ${tx("floor")} ${r.property.floor}` : ""} · ${tx(r.property.elevator ? "lift" : "noLift")}`} />
        <Row k={pick(lang, ["Location", "المكان"])} v={`${r.city}, ${pick(lang, GOVERNORATES.find((g) => g.id === r.area)?.name ?? [r.area, r.area])}`} />
        <Row k={tx("start")} v={`${fmtDate(r.dates.start, lang)}${r.dates.end ? ` – ${fmtDate(r.dates.end, lang)}` : ""} (${tx(r.dates.flex === "3d" ? "flex3d" : r.dates.flex === "1w" ? "flex1w" : r.dates.flex)})`} />
        <Row k={tx("budget")} v={r.budget.min === null && r.budget.max === null ? tx("noBudget") : `${r.budget.min !== null ? fmtMoney(r.budget.min, lang) : "…"} – ${r.budget.max !== null ? fmtMoney(r.budget.max, lang) : "…"}`} />
        {r.visitNeeded && <Row k={tx("visit")} v="✓" />}
        {r.rooms && <Row k={tx("rooms")} v={r.rooms} />}
        {showOwner && owner && <Row k={tx("posted")} v={<span className="inline-flex items-center gap-2">{owner.name.split(" ")[0]} {sc.count > 0 && <Stars value={sc.avg} count={sc.count} />}</span>} />}
      </dl>
      {r.photos.length > 0 && (
        <div>
          <p className="mb-1 text-muted-foreground">{tx("photos")}</p>
          <div className="flex flex-wrap gap-2">{r.photos.map((p, i) => <button key={i} type="button" onClick={() => setBig(p)} className="overflow-hidden rounded-lg border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" aria-label={`${tx("photos")} ${i + 1}`}><img src={p} alt="" className="size-20 object-cover" /></button>)}</div>
          <Dialog open={!!big} onOpenChange={(o) => !o && setBig(null)}>
            <DialogContent className="max-w-3xl p-2"><DialogHeader className="sr-only"><DialogTitle>{tx("photos")}</DialogTitle><DialogDescription>{r.title}</DialogDescription></DialogHeader>{big && <img src={big} alt="" className="w-full rounded-lg" />}</DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="text-end">{v}</dd></div>;
}

// ---------- provider: find work ----------

export function FindWork({ me }: { me: Account }) {
  const lang = useLang();
  const tx = useTx();
  const requests = useMarket((s) => s.requests);
  const offers = useMarket((s) => s.offers);
  const jobs = useMarket((s) => s.jobs);
  const services = useMarket((s) => s.services);
  const count = useCounts();
  const requestId = useUi((s) => s.requestId);
  const setUi = useUi((s) => s.set);
  const [f, setF] = useState({ q: "", mine: true, areas: true, free: false, sort: "new" as "new" | "closing" | "budget" | "start" });
  const busy = useMemo(() => busyOf(me, jobs), [me, jobs]);
  const mineSvc = useMemo(() => providerServices(me), [me]);
  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const rows = requests.filter((r) => r.customerId !== me.id && requestState(r, offers) === "open")
      .filter((r) => !f.mine || mineSvc.includes(r.serviceId))
      .filter((r) => !f.areas || me.provider!.areas.includes(r.area))
      .filter((r) => !f.free || freeInWindow(me, busy, r.dates.start, r.dates.end || r.dates.start))
      .filter((r) => !q || `${r.title} ${r.details} ${r.city}`.toLowerCase().includes(q));
    const by: Record<typeof f.sort, (a: OpenRequest, b: OpenRequest) => number> = {
      new: (a, b) => b.createdAt.localeCompare(a.createdAt), closing: (a, b) => a.closesAt.localeCompare(b.closesAt),
      budget: (a, b) => (b.budget.max ?? b.budget.min ?? 0) - (a.budget.max ?? a.budget.min ?? 0), start: (a, b) => a.dates.start.localeCompare(b.dates.start),
    };
    return rows.sort(by[f.sort]);
  }, [requests, offers, me, f, busy, mineSvc]);
  const open = requests.find((r) => r.id === requestId && r.customerId !== me.id);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-2xl">{tx("findTitle")}</h3>
        <p className="text-sm text-muted-foreground">{tx("findIntro")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Label htmlFor="fw-q" className="sr-only">{tx("search")}</Label>
          <Input id="fw-q" type="search" placeholder={tx("search")} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} className="ps-8" />
        </div>
        {(["mine", "areas", "free"] as const).map((k) => (
          <label key={k} className="flex h-9 items-center gap-2 rounded-md border px-2 text-sm"><Switch checked={f[k]} onCheckedChange={(v) => setF({ ...f, [k]: v })} /> {tx(k === "mine" ? "myServices" : k === "areas" ? "myAreas" : "freeOnly")}</label>
        ))}
        <div className="w-40"><Label htmlFor="fw-sort" className="sr-only">{tx("sort")}</Label>
          <select id="fw-sort" className={selectCls} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value as typeof f.sort })}>
            <option value="new">{tx("sNew")}</option><option value="closing">{tx("sClosing")}</option><option value="budget">{tx("sBudget")}</option><option value="start">{tx("sStart")}</option>
          </select>
        </div>
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">{list.length} {pick(lang, ["requests", "طلب"])}</p>
      {list.length === 0 ? <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{tx("none")}</p> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((r) => {
            const svc = services.find((s) => s.id === r.serviceId);
            const mine = offers.find((o) => o.requestId === r.id && o.providerId === me.id && o.status !== "withdrawn");
            const freeStart = freeForWork(me, busy, r.dates.start);
            return (
              <li key={r.id} className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold">{r.title}</h4>
                  <span className="shrink-0 text-xs text-muted-foreground">{closesIn(r.closesAt, lang)}</span>
                </div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {svc && <span className="inline-flex items-center gap-1"><SvcIcon name={svc.icon} className="size-3.5" /> {pick(lang, svc.name)}</span>}
                  <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden="true" /> {r.city}, {pick(lang, GOVERNORATES.find((g) => g.id === r.area)?.name ?? ["", ""])}</span>
                  <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden="true" /> {fmtDate(r.dates.start, lang)}</span>
                </p>
                <p className="line-clamp-2 text-sm">{r.details}</p>
                <p className="flex flex-wrap gap-x-3 text-xs">
                  <span>{r.budget.min === null && r.budget.max === null ? tx("noBudget") : `${tx("budget")}: ${r.budget.min !== null ? fmtMoney(r.budget.min, lang) : "…"} – ${r.budget.max !== null ? fmtMoney(r.budget.max, lang) : "…"}`}</span>
                  {r.sizeM2 !== null && <span>{r.sizeM2} {pick(lang, ["m²", "م²"])}</span>}
                  <span className="tabular-nums">{count(r.id)} {tx("of")} {r.maxOffers} {tx("offers")}</span>
                </p>
                <p className={cn("text-xs font-medium", freeStart ? "text-teal-700 dark:text-teal-300" : "text-rose-700 dark:text-rose-300")}>{freeStart ? tx("youFree") : tx("youBusy")}</p>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                  {r.id.startsWith("sq-") && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{tx("sample")}</span>}
                  {mine && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-900 dark:bg-violet-950 dark:text-violet-200">{tx("sent")} · {fmtMoney(mine.quote.amount, lang)}</span>}
                  <Button size="sm" className="ms-auto" variant={mine ? "outline" : "default"} onClick={() => setUi({ requestId: r.id })}>{mine ? tx("viewMine") : tx("view")}</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <RequestSheet me={me} r={open ?? null} onClose={() => setUi({ requestId: null })} />
    </div>
  );
}

/** Provider view of one request: details, eligibility, offer form, thread. */
function RequestSheet({ me, r, onClose }: { me: Account; r: OpenRequest | null; onClose: () => void }) {
  const lang = useLang();
  const tx = useTx();
  const offers = useMarket((s) => s.offers);
  const jobs = useMarket((s) => s.jobs);
  const count = useCounts();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const mine = r ? offers.find((o) => o.requestId === r.id && o.providerId === me.id && o.status !== "withdrawn") : undefined;
  const block = r ? offerBlock(me, r, offers, count(r.id)) : null;
  const busy = useMemo(() => busyOf(me, jobs), [me, jobs]);
  const firstFree = useMemo(() => {
    if (!r) return null;
    const end = r.dates.end && r.dates.end > r.dates.start ? r.dates.end : addDays(r.dates.start, r.dates.flex === "1w" ? 7 : r.dates.flex === "3d" ? 3 : r.dates.flex === "flexible" ? 21 : 0);
    for (let d = r.dates.start, i = 0; d <= end && i < 60; d = addDays(d, 1), i++) if (freeForWork(me, busy, d)) return d;
    return null;
  }, [r, me, busy]);
  const initial = useMemo(() => {
    if (!r) return null;
    if (mine) return mine.quote;
    const q = emptyQuote(lang, firstFree ?? r.dates.start);
    const p = me.provider?.pricing;
    if (p && p.from !== null && p.model !== "quote") {
      const qty = p.model === "m2" && r.sizeM2 ? Math.round(r.sizeM2) : 1;
      q.lines = [{ ...q.lines[0], text: r.title, qty, unit: p.model === "m2" ? pick(lang, ["m²", "م²"]) : q.lines[0].unit, price: p.from }];
    }
    q.materials = r.materials === "customer" ? "excluded" : r.materials === "provider" ? "included" : "partial";
    q.visitFirst = r.visitNeeded;
    return q;
  }, [r, mine, lang, firstFree, me]);

  const send = (quote: Offer["quote"], extras: { galleryIds: string[] }) => {
    if (!r) return;
    submitOffer({ id: mine?.id ?? uid("of"), requestId: r.id, providerId: me.id, customerId: r.customerId, quote, galleryIds: extras.galleryIds, status: "submitted", thread: [], createdAt: "", updatedAt: "" });
    toast.success(mine ? tx("offerUpdated") : tx("offerSent"));
    setEditing(false);
  };

  return (
    <Sheet open={!!r} onOpenChange={(o) => { if (!o) { setEditing(false); onClose(); } }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        {r && initial && (
          <>
            <SheetHeader>
              <SheetTitle className="font-display text-2xl font-normal">{r.title}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-2"><StateBadge state={requestState(r, offers)} /> {closesIn(r.closesAt, lang)} · {count(r.id)} {tx("of")} {r.maxOffers} {tx("offers")}</SheetDescription>
            </SheetHeader>
            <div className="space-y-5 px-4 pb-8">
              <RequestDetail r={r} showOwner />
              <p className={cn("rounded-lg px-3 py-2 text-sm", firstFree ? "bg-teal-600/10" : "bg-rose-500/10")}>{firstFree ? <>{tx("freeDays")}: <strong>{fmtDate(firstFree, lang)}</strong></> : tx("noFree")}</p>
              {mine && !editing ? (
                <section aria-labelledby="my-offer" className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 id="my-offer" className="font-semibold">{tx("yourOffer")} · {fmtMoney(mine.quote.amount, lang)}</h3>
                    <OfferStatusBadge o={mine} />
                  </div>
                  <QuoteDoc quote={mine.quote} provider={me} customerName={pick(lang, ["Homeowner", "صاحب الطلب"])} title={r.title} refId={mine.id} date={mine.updatedAt || mine.createdAt} />
                  {(mine.status === "submitted" || mine.status === "shortlisted") && (
                    <div className="flex flex-wrap gap-2">
                      {!block && <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" /> {tx("updateOffer")}</Button>}
                      <Button variant="ghost" className="text-destructive" onClick={async () => { if (await confirm({ title: tx("withdrawQ"), description: tx("withdrawD"), confirmLabel: tx("withdraw"), cancelLabel: tx("keep"), destructive: true })) setOfferStatus(mine.id, "withdrawn"); }}><Undo2 className="size-4" /> {tx("withdraw")}</Button>
                    </div>
                  )}
                  <Thread offer={mine} me={me.id} />
                </section>
              ) : block && !mine ? (
                <p className="rounded-xl border border-dashed p-4 text-sm">{pick(lang, TX.blocked[block] ?? TX.blocked.closed)}</p>
              ) : (
                <section aria-label={tx("sendOffer")} className="rounded-2xl border p-3 sm:p-4">
                  <QuoteForm provider={me} initial={initial} serviceId={r.serviceId} sizeM2={r.sizeM2} window={{ start: r.dates.start, end: r.dates.end }} initialGallery={mine?.galleryIds ?? []}
                    submitLabel={mine ? tx("updateOffer") : tx("sendOffer")} onSubmit={send} onCancel={mine ? () => setEditing(false) : undefined} />
                </section>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function OfferStatusBadge({ o }: { o: Offer }) {
  const tx = useTx();
  const expired = (o.status === "submitted" || o.status === "shortlisted") && !offerLive(o);
  const label = expired ? tx("oExpired") : tx(o.status === "submitted" ? "oSubmitted" : o.status === "shortlisted" ? "oShortlisted" : o.status === "accepted" ? "oAccepted" : o.status === "declined" ? "oDeclined" : "oWithdrawn");
  const tone = o.status === "accepted" ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" : o.status === "shortlisted" ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : expired || o.status === "declined" || o.status === "withdrawn" ? "bg-muted text-muted-foreground" : "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200";
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", tone)}>{label}</span>;
}

// ---------- provider: my offers ----------

export function MyOffers({ me }: { me: Account }) {
  const lang = useLang();
  const tx = useTx();
  const offers = useMarket((s) => s.offers);
  const requests = useMarket((s) => s.requests);
  const requestId = useUi((s) => s.requestId);
  const setUi = useUi((s) => s.set);
  const [tab, setTab] = useState<"active" | "hired" | "closedG">("active");
  const mine = offers.filter((o) => o.providerId === me.id);
  const groups = {
    active: mine.filter((o) => (o.status === "submitted" || o.status === "shortlisted") && offerLive(o) && ["open", "choosing"].includes(requestState(requests.find((r) => r.id === o.requestId) ?? ({ status: "cancelled" } as OpenRequest), offers))),
    hired: mine.filter((o) => o.status === "accepted"),
    closedG: [] as Offer[],
  };
  groups.closedG = mine.filter((o) => !groups.active.includes(o) && !groups.hired.includes(o));
  const open = requests.find((r) => r.id === requestId && r.customerId !== me.id);
  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-full border p-1" role="group" aria-label={tx("myOffers")}>
        {(["active", "hired", "closedG"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("rounded-full px-3 py-1 text-sm", tab === k ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>{tx(k)} <span className="tabular-nums opacity-75">{groups[k].length}</span></button>
        ))}
      </div>
      {groups[tab].length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{tx("noOffers")}</p> : (
        <ul className="space-y-2">
          {groups[tab].map((o) => {
            const r = requests.find((x) => x.id === o.requestId);
            const last = o.thread.at(-1);
            return (
              <li key={o.id} className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">{r?.title ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">{fmtMoney(o.quote.amount, lang)} · {tx("startOn")} {fmtDate(o.quote.start, lang)} · {tx("validUntil")} {fmtDate(o.quote.validUntil, lang)}{r ? ` · ${closesIn(r.closesAt, lang)}` : ""}</p>
                  {last && last.from !== me.id && <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-orange-800 dark:text-orange-300"><MessageCircle className="size-3.5" aria-hidden="true" /> {pick(lang, ["New question", "سؤال جديد"])}</p>}
                </div>
                <OfferStatusBadge o={o} />
                {r && <Button size="sm" variant="outline" onClick={() => setUi({ requestId: r.id })}>{tx("view")}</Button>}
              </li>
            );
          })}
        </ul>
      )}
      <RequestSheet me={me} r={open ?? null} onClose={() => setUi({ requestId: null })} />
    </div>
  );
}

// ---------- homeowner: my requests and offers ----------

export function MyRequests({ me }: { me: Account }) {
  const lang = useLang();
  const tx = useTx();
  const requests = useMarket((s) => s.requests);
  const offers = useMarket((s) => s.offers);
  const requestId = useUi((s) => s.requestId);
  const setUi = useUi((s) => s.set);
  const mine = requests.filter((r) => r.customerId === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const open = mine.find((r) => r.id === requestId);
  if (open) return <RequestOffers me={me} r={open} onBack={() => setUi({ requestId: null })} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-700/30 bg-teal-50 p-4 dark:bg-teal-950/40">
        <p className="max-w-xl text-sm">{tx("postIntro")}</p>
        <Button onClick={() => postRequest({})}><Plus className="size-4" /> {tx("post")}</Button>
      </div>
      {mine.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{tx("noReqs")}</p> : (
        <ul className="space-y-2">
          {mine.map((r) => {
            const st = requestState(r, offers);
            const live = offers.filter((o) => o.requestId === r.id && o.status !== "withdrawn").length;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">{r.title}</p>
                  <p className="text-xs text-muted-foreground">{fmtDate(r.dates.start, lang)} · {st === "open" ? closesIn(r.closesAt, lang) : ""} · <span className="tabular-nums">{live}</span> {tx("offers")}</p>
                </div>
                <StateBadge state={st} />
                <Button size="sm" onClick={() => setUi({ requestId: r.id })}><ClipboardList className="size-4" /> {tx("viewOffers")}</Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function RequestOffers({ me, r, onBack }: { me: Account; r: OpenRequest; onBack: () => void }) {
  const lang = useLang();
  const tx = useTx();
  const allOffers = useMarket((s) => s.offers);
  const accounts = useMarket((s) => s.accounts);
  const ratings = useMarket((s) => s.ratings);
  const jobs = useMarket((s) => s.jobs);
  const confirm = useConfirm();
  const [sort, setSort] = useState<"price" | "rating" | "start">("price");
  const [mode, setMode] = useState<"cards" | "table">("cards");
  const [showDetail, setShowDetail] = useState(false);
  const st = requestState(r, allOffers);
  const offers = useMemo(() => {
    const list = allOffers.filter((o) => o.requestId === r.id && o.status !== "withdrawn").map((o) => {
      const p = accounts.find((a) => a.id === o.providerId) ?? null;
      return { o, p, score: scoreOf(ratings, o.providerId, "c2p"), total: quoteTotals(o.quote).total };
    });
    const by = { price: (a: typeof list[0], b: typeof list[0]) => a.total - b.total, rating: (a: typeof list[0], b: typeof list[0]) => b.score.avg - a.score.avg, start: (a: typeof list[0], b: typeof list[0]) => a.o.quote.start.localeCompare(b.o.quote.start) };
    return list.sort(by[sort]);
  }, [allOffers, accounts, ratings, r.id, sort]);
  const live = offers.filter((x) => offerLive(x.o));
  const best = {
    price: live.length > 1 ? [...live].sort((a, b) => a.total - b.total)[0]?.o.id : undefined,
    rating: live.length > 1 ? [...live].sort((a, b) => b.score.avg - a.score.avg)[0]?.o.id : undefined,
    start: live.length > 1 ? [...live].sort((a, b) => a.o.quote.start.localeCompare(b.o.quote.start))[0]?.o.id : undefined,
  };

  const hire = async (o: Offer, p: Account | null) => {
    const t = quoteTotals(o.quote).total;
    const ok = await confirm({
      title: tx("hireQ", { p: p?.provider?.business ?? "—", t: fmtMoney(t, lang) }),
      description: tx("hireD", { s: fmtDate(o.quote.start, lang), d: o.quote.days }), confirmLabel: tx("hire"), cancelLabel: pick(lang, ["Cancel", "إلغاء"]),
    });
    if (!ok) return;
    if (acceptOffer(o.id, me.id)) { toast.success(tx("hiredToast")); goAccountTab("jobs"); }
  };

  const exportXlsx = () => {
    try {
      const wb = XLSX.utils.book_new();
      if (lang === "ar") wb.Workbook = { Views: [{ RTL: true }] };
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(offers.map(({ o, p, score, total }) => ({
        [tx("provider")]: p?.provider?.business ?? "—", [tx("rating")]: score.count ? Number(score.avg.toFixed(1)) : "", [pick(lang, ["Reviews", "التقييمات"])]: score.count,
        [pick(lang, ["Verified", "موثّق"])]: p?.provider?.verified ? "✓" : "", [`${tx("total")} (EGP)`]: Math.round(total), [tx("vat")]: o.quote.vat,
        [tx("materials")]: o.quote.materials, [tx("startOn")]: o.quote.start, [tx("days")]: o.quote.days, [`${tx("warranty")} (${tx("months")})`]: o.quote.warrantyMonths,
        [tx("payments")]: o.quote.milestones.map((m) => `${m.pct}%`).join(" / "), [tx("validUntil")]: o.quote.validUntil, [tx("status")]: o.status,
      }))), pick(lang, ["Offers", "العروض"]));
      XLSX.writeFile(wb, `offers-${r.id.slice(-6)}.xlsx`);
    } catch {
      toast.error(tx("xlsxErr"));
    }
  };

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4 rtl:rotate-180" /> {tx("back")}</Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl">{r.title}</h3>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><StateBadge state={st} /> {st === "open" && closesIn(r.closesAt, lang)} · {tx("start")} {fmtDate(r.dates.start, lang)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(st === "open" || st === "choosing" || st === "expired") && <Button size="sm" variant="outline" onClick={() => postRequest({ editId: r.id })}><Pencil className="size-4" /> {tx("edit")}</Button>}
          {(st === "open" || st === "expired" || st === "choosing") && (
            <Button size="sm" variant="outline" onClick={() => { updateRequest(r.id, (x) => { const base = Math.max(Date.now(), Date.parse(x.closesAt)); const d = new Date(base + 3 * 86400000); d.setHours(23, 59, 0, 0); return { ...x, closesAt: d.toISOString() }; }); toast.success(tx("extended")); }}>
              <CalendarDays className="size-4" /> {st === "expired" ? tx("repost") : tx("extend")}
            </Button>
          )}
          {(st === "open" || st === "choosing" || st === "expired") && (
            <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => { if (await confirm({ title: tx("cancelQ"), description: tx("cancelD"), confirmLabel: tx("cancel"), cancelLabel: pick(lang, ["Keep it", "إبقاؤه"]), destructive: true })) updateRequest(r.id, (x) => ({ ...x, status: "cancelled" })); }}>
              <XCircle className="size-4" /> {tx("cancel")}
            </Button>
          )}
        </div>
      </div>
      <div className="rounded-2xl border p-4">
        <button type="button" className="flex w-full items-center justify-between text-start font-medium" aria-expanded={showDetail} onClick={() => setShowDetail((v) => !v)}>{tx("details")} <span aria-hidden="true">{showDetail ? "−" : "+"}</span></button>
        {showDetail && <div className="mt-3"><RequestDetail r={r} /></div>}
      </div>

      <section aria-labelledby="offers-h" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 id="offers-h" className="font-semibold">{tx("compare")} <span className="tabular-nums text-muted-foreground">({offers.length})</span></h4>
          {offers.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="of-sort" className="text-sm">{tx("sortBy")}</Label>
              <select id="of-sort" className={cn(selectCls, "w-40")} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                <option value="price">{tx("byPrice")}</option><option value="rating">{tx("byRating")}</option><option value="start">{tx("byStart")}</option>
              </select>
              <div className="hidden rounded-full border p-0.5 md:inline-flex" role="group" aria-label={pick(lang, ["View", "العرض"])}>
                {(["cards", "table"] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cn("rounded-full px-3 py-1 text-sm", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>{tx(m)}</button>)}
              </div>
              <Button size="sm" variant="outline" onClick={exportXlsx}><Download className="size-4" /> {tx("excel")}</Button>
            </div>
          )}
        </div>
        {offers.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{tx("noOffersYet")}</p> : mode === "table" ? (
          <div className="overflow-x-auto rounded-2xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50"><tr>
                {[tx("provider"), tx("rating"), tx("total"), tx("startOn"), tx("days"), tx("warranty"), tx("materials"), tx("payments"), tx("validUntil"), tx("status")].map((h) => <th key={h} scope="col" className="p-2 text-start font-medium">{h}</th>)}
                <th scope="col" className="p-2"><span className="sr-only">{tx("hire")}</span></th>
              </tr></thead>
              <tbody>
                {offers.map(({ o, p, score, total }) => (
                  <tr key={o.id} className="border-t align-top">
                    <td className="p-2 font-medium">{p?.provider?.business ?? "—"}</td>
                    <td className="p-2"><Stars value={score.avg} count={score.count} /></td>
                    <td className="p-2 tabular-nums">{fmtMoney(total, lang)}</td>
                    <td className="p-2">{fmtDate(o.quote.start, lang)}</td>
                    <td className="p-2 tabular-nums">{o.quote.days}</td>
                    <td className="p-2 tabular-nums">{o.quote.warrantyMonths}</td>
                    <td className="p-2">{o.quote.materials}</td>
                    <td className="p-2 tabular-nums">{o.quote.milestones.map((m) => `${m.pct}%`).join("/")}</td>
                    <td className="p-2">{fmtDate(o.quote.validUntil, lang)}</td>
                    <td className="p-2"><OfferStatusBadge o={o} /></td>
                    <td className="p-2">{r.status === "open" && offerLive(o) && <Button size="sm" onClick={() => void hire(o, p)}>{tx("hire")}</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {offers.map(({ o, p, score, total }) => (
              <OfferCard key={o.id} o={o} p={p} score={score} total={total} r={r} me={me} jobs={jobs}
                badges={[best.price === o.id && tx("lowest"), best.rating === o.id && tx("bestRated"), best.start === o.id && tx("earliest")].filter(Boolean) as string[]}
                onHire={() => void hire(o, p)}
                onDecline={async () => { if (await confirm({ title: tx("declineQ"), confirmLabel: tx("decline"), cancelLabel: pick(lang, ["Cancel", "إلغاء"]), destructive: true })) setOfferStatus(o.id, "declined"); }} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function OfferCard({ o, p, score, total, r, me, jobs, badges, onHire, onDecline }: {
  o: Offer; p: Account | null; score: ReturnType<typeof scoreOf>; total: number; r: OpenRequest; me: Account; jobs: Job[]; badges: string[]; onHire: () => void; onDecline: () => void;
}) {
  const lang = useLang();
  const tx = useTx();
  const setUi = useUi((s) => s.set);
  const [doc, setDoc] = useState(false);
  const [thread, setThread] = useState(false);
  const live = offerLive(o);
  const canAct = r.status === "open" && live;
  const end = p ? workDates(availOf(p), o.quote.start, o.quote.days).at(-1) : undefined;
  const photos = (p?.provider?.gallery ?? []).filter((g) => o.galleryIds.includes(g.id));
  return (
    <li className={cn("flex flex-col gap-3 rounded-2xl border bg-card p-4", o.status === "accepted" && "border-green-600 ring-1 ring-green-600", (o.status === "declined" || !live) && o.status !== "accepted" && "opacity-70")}>
      <div className="flex items-start gap-3">
        {p?.provider?.gallery[0] && <img src={p.provider.gallery[0].src} alt="" className="size-12 shrink-0 rounded-xl object-cover" />}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 font-semibold"><span className="truncate">{p?.provider?.business ?? pick(lang, ["Former member", "عضو سابق"])}</span>{p?.provider && <VerifiedMark on={p.provider.verified} />}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><Stars value={score.avg} count={score.count} />{p && <span>{hiresOf(jobs, p.id)} {tx("jobs").toLowerCase()}</span>}{p?.provider?.years ? <span>{p.provider.years} {pick(lang, ["yrs", "سنة"])}</span> : null}</p>
        </div>
        <div className="text-end">
          <p className="font-display text-2xl tabular-nums">{fmtMoney(total, lang)}</p>
          {r.sizeM2 ? <p className="text-xs text-muted-foreground tabular-nums">{fmtMoney(total / r.sizeM2, lang)} {tx("perM2")}</p> : null}
        </div>
      </div>
      {(badges.length > 0 || o.status !== "submitted") && (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => <span key={b} className="rounded-full bg-teal-600/15 px-2 py-0.5 text-xs font-medium text-teal-900 dark:text-teal-200">{b}</span>)}
          {o.status !== "submitted" && <OfferStatusBadge o={o} />}
          {!live && o.status === "submitted" && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{tx("expiredOffer")}</span>}
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <Row k={tx("startOn")} v={`${fmtDate(o.quote.start, lang)}`} />
        <Row k={tx("days")} v={`${o.quote.days}${end ? ` (${tx("ends")} ${fmtDate(end, lang)})` : ""}`} />
        <Row k={tx("warranty")} v={`${o.quote.warrantyMonths} ${tx("months")}`} />
        <Row k={tx("materials")} v={pick(lang, o.quote.materials === "included" ? ["Included", "مشمولة"] : o.quote.materials === "excluded" ? ["Not included", "غير مشمولة"] : ["Partly", "جزئيًا"])} />
        <Row k={tx("payments")} v={o.quote.milestones.map((m) => `${m.pct}%`).join(" / ")} />
        <Row k={tx("validUntil")} v={fmtDate(o.quote.validUntil, lang)} />
        {o.quote.visitFirst && <Row k={tx("visitFirst")} v="✓" />}
      </dl>
      {o.quote.note && <p className="line-clamp-3 text-sm text-muted-foreground">{o.quote.note}</p>}
      {photos.length > 0 && <div className="flex gap-2">{photos.map((g) => <img key={g.id} src={g.src} alt={g.caption} className="size-14 rounded-lg border object-cover" />)}</div>}
      <div className="mt-auto flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setDoc(true)}><FileText className="size-4" /> {tx("quotation")}</Button>
        <Button size="sm" variant="outline" aria-expanded={thread} onClick={() => setThread((v) => !v)}><MessageCircle className="size-4" /> {tx("questions")} {o.thread.length > 0 && <span className="tabular-nums">({o.thread.length})</span>}</Button>
        {p && <Button size="sm" variant="ghost" onClick={() => setUi({ view: "services", providerId: p.id })}>{tx("profile")}</Button>}
        {canAct && (
          <>
            <Button size="sm" variant="ghost" aria-pressed={o.status === "shortlisted"} onClick={() => setOfferStatus(o.id, o.status === "shortlisted" ? "submitted" : "shortlisted")}><Star className={cn("size-4", o.status === "shortlisted" && "fill-amber-500 text-amber-500")} /> {o.status === "shortlisted" ? tx("unshortlist") : tx("shortlist")}</Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={onDecline}>{tx("decline")}</Button>
            <Button size="sm" className="ms-auto" onClick={onHire}><CheckCircle2 className="size-4" /> {tx("hire")}</Button>
          </>
        )}
      </div>
      {thread && <Thread offer={o} me={me.id} />}
      <Dialog open={doc} onOpenChange={setDoc}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader><DialogTitle>{tx("quotation")}</DialogTitle><DialogDescription>{p?.provider?.business}</DialogDescription></DialogHeader>
          <QuoteDoc quote={o.quote} provider={p} customerName={me.name} title={r.title} refId={o.id} date={o.updatedAt || o.createdAt} />
        </DialogContent>
      </Dialog>
    </li>
  );
}

/** Questions and answers on one offer, before hiring. */
export function Thread({ offer, me }: { offer: Offer; me: string }) {
  const lang = useLang();
  const tx = useTx();
  const [text, setText] = useState("");
  const live = offer.status === "submitted" || offer.status === "shortlisted";
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addOfferMessage(offer.id, me, text);
    setText("");
  };
  return (
    <div className="space-y-2 rounded-xl bg-muted/40 p-3">
      {offer.thread.length === 0 ? <p className="text-xs text-muted-foreground">{tx("threadEmpty")}</p> : (
        <ul className="space-y-2" aria-live="polite">
          {offer.thread.map((m, i) => (
            <li key={i} className={cn("flex flex-col", m.from === me ? "items-end" : "items-start")}>
              <span className={cn("max-w-[90%] rounded-xl px-3 py-1.5 text-sm whitespace-pre-wrap", m.from === me ? "bg-primary text-primary-foreground" : "bg-background")}>{m.text}</span>
              <span className="text-[10px] text-muted-foreground">{m.from === me ? tx("you") : ""} {new Date(m.at).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
            </li>
          ))}
        </ul>
      )}
      {live && (
        <form onSubmit={send} className="flex gap-2">
          <Label htmlFor={`th-${offer.id}`} className="sr-only">{tx("msgLabel")}</Label>
          <Input id={`th-${offer.id}`} value={text} maxLength={600} onChange={(e) => setText(e.target.value)} placeholder={offer.thread.length ? tx("reply") : tx("ask")} />
          <Button type="submit" size="icon" aria-label={tx("send")} disabled={!text.trim()}><Send className="size-4 rtl:-scale-x-100" /></Button>
        </form>
      )}
    </div>
  );
}

