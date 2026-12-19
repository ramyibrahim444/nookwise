import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CalendarCheck, CalendarDays, CalendarX, Clock, FileText, MapPin, MessageSquare, MessageSquareReply, Pencil, Send, Star, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StarInput, Stars, StatusBadge, WhoName } from "@/components/nook/market-ui";
import { ProviderAvailability } from "@/components/nook/availability";
import { QuoteDoc, QuoteForm } from "@/components/nook/quote-form";
import { useConfirm } from "@/hooks/use-confirm";
import { ASPECTS, GOVERNORATES, OPEN_STATUSES, STATUS_TX, scoreOf, type Bi, type Job, type JobStatus, type Quote, type Rating, type RatingDir, type Visit } from "@/lib/market-data";
import { addDays, availOf, emptyQuote, fmtDate, fmtMoney, fmtTime, today, workDates } from "@/lib/market-schedule";
import { addJobMessage, canRate, deleteRating, nextSteps, rate, setJobStatus, setVisit, updateRating, useMarket } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { PLAN } from "@/lib/nook-plan";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const TX = {
  open: ["Open", "مفتوحة"],
  done: ["Completed", "مكتملة"],
  closed: ["Closed", "مغلقة"],
  none: ["Nothing here yet.", "لا يوجد شيء هنا بعد."],
  from: ["From", "من"],
  to: ["To", "إلى"],
  quote: ["Quote", "عرض السعر"],
  rooms: ["Rooms", "الغرف"],
  budget: ["Budget", "الميزانية"],
  startBy: ["Start by", "البدء قبل"],
  sendQuote: ["Send quote", "إرسال عرض سعر"],
  editQuote: ["Revise quote", "تعديل العرض"],
  declined: ["Decline", "اعتذار"],
  accepted: ["Accept quote", "قبول العرض"],
  in_progress: ["Start work", "بدء التنفيذ"],
  completed: ["Mark completed", "تم التنفيذ"],
  cancelled: ["Cancel", "إلغاء"],
  rate: ["Rate", "قيّم"],
  rateCust: ["Rate the customer", "قيّم العميل"],
  rateProv: ["Rate the provider", "قيّم مقدم الخدمة"],
  rated: ["Your rating", "تقييمك"],
  amount: ["Price (EGP)", "السعر (ج.م)"],
  note: ["What's included", "ما يشمله العرض"],
  start: ["Can start on", "يمكن البدء في"],
  quoteT: ["Send a quote", "إرسال عرض سعر"],
  quoteD: ["The customer sees this in their account and can accept it.", "يراه العميل في حسابه ويمكنه قبوله."],
  amountErr: ["Enter a price above zero.", "أدخل سعرًا أكبر من صفر."],
  stars: ["Overall", "التقييم العام"],
  comment: ["Comment (shown publicly for providers)", "تعليق (يظهر للعامة على ملفات مقدمي الخدمة)"],
  commentP: ["Comment (seen by other providers)", "تعليق (يراه مقدمو الخدمة الآخرون)"],
  save: ["Save rating", "حفظ التقييم"],
  cancel: ["Cancel", "إلغاء"],
  thanks: ["Thanks — your rating is saved.", "شكرًا — تم حفظ تقييمك."],
  needStars: ["Choose an overall star rating.", "اختر تقييمًا عامًا بالنجوم."],
  guest: ["Guest", "زائر"],
  contact: ["Contact", "التواصل"],
  custScore: ["Customer rating", "تقييم العميل"],
  statusChanged: ["Status updated: {s}", "تم تحديث الحالة: {s}"],
  cancelQ: ["Cancel this request?", "إلغاء هذا الطلب؟"],
  declineQ: ["Decline this request?", "الاعتذار عن هذا الطلب؟"],
  keep: ["Keep it", "إبقاؤه"],
  quotation: ["Quotation", "عرض السعر"],
  schedule: ["Booked", "محجوز"],
  workdays: ["working days", "يوم عمل"],
  until: ["until about", "حتى حوالي"],
  visitT: ["Site visit", "المعاينة"],
  vRequested: ["waiting for the provider to confirm", "بانتظار تأكيد مقدم الخدمة"],
  vProposed: ["new time proposed", "تم اقتراح موعد جديد"],
  vConfirmed: ["confirmed", "مؤكدة"],
  vDeclined: ["declined", "مرفوضة"],
  vDone: ["done", "تمت"],
  confirmVisit: ["Confirm visit", "تأكيد المعاينة"],
  proposeVisit: ["Suggest another time", "اقتراح موعد آخر"],
  declineVisit: ["Decline visit", "رفض المعاينة"],
  acceptTime: ["Accept new time", "قبول الموعد الجديد"],
  visitDone: ["Visit status updated.", "تم تحديث حالة المعاينة."],
  pickTime: ["Pick another visit time", "اختر موعد معاينة آخر"],
  pickTimeD: ["The homeowner will be asked to accept it.", "سيُطلب من صاحب الطلب الموافقة عليه."],
  fromOffer: ["From your open request", "من طلبك المفتوح"],
} satisfies Record<string, Bi>;

export function JobsList({ me, side }: { me: string; side: "customer" | "provider" }) {
  const lang = useLang();
  const jobs = useMarket((s) => s.jobs);
  const [tab, setTab] = useState<"open" | "done" | "closed">("open");
  const mine = jobs.filter((j) => (side === "customer" ? j.customerId === me : j.providerId === me));
  const groups = {
    open: mine.filter((j) => OPEN_STATUSES.includes(j.status)),
    done: mine.filter((j) => j.status === "completed"),
    closed: mine.filter((j) => j.status === "declined" || j.status === "cancelled"),
  };
  const list = groups[tab];
  return (
    <div>
      <div className="mb-3 inline-flex rounded-full border p-1" role="group" aria-label={pick(lang, ["Request status", "حالة الطلبات"])}>
        {(["open", "done", "closed"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("rounded-full px-3 py-1 text-sm", tab === k ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {pick(lang, TX[k])} <span className="tabular-nums opacity-75">{groups[k].length}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{pick(lang, TX.none)}</p> : (
        <ul className="space-y-3">{list.map((j) => <JobCard key={j.id} job={j} me={me} side={side} />)}</ul>
      )}
    </div>
  );
}

function JobCard({ job: j, me, side }: { job: Job; me: string; side: "customer" | "provider" }) {
  const lang = useLang();
  const services = useMarket((s) => s.services);
  const ratings = useMarket((s) => s.ratings);
  const accounts = useMarket((s) => s.accounts);
  const confirm = useConfirm();
  const [quoting, setQuoting] = useState(false);
  const [doc, setDoc] = useState(false);
  const [rating, setRating] = useState<RatingDir | null>(null);
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const svc = services.find((s) => s.id === j.serviceId);
  const provider = accounts.find((a) => a.id === j.providerId) ?? null;
  const scheduleEnd = j.schedule && provider ? workDates(availOf(provider), j.schedule.start, j.schedule.days).at(-1) : undefined;
  const step = PLAN.find((s) => s.id === j.stepId);
  const other = side === "customer" ? j.providerId : j.customerId;
  const dir = canRate(j, me);
  const mineRating = dir ? ratings.find((r) => r.jobId === j.id && r.dir === dir && r.from === me) : undefined;
  const cust = j.customerId ? accounts.find((a) => a.id === j.customerId) : undefined;
  const custScore = side === "provider" && j.customerId ? scoreOf(ratings, j.customerId, "p2c") : null;

  const move = async (s: JobStatus) => {
    if (s === "quoted") { setQuoting(true); return; }
    if (s === "cancelled" || s === "declined") {
      if (!(await confirm({ title: tx(s === "cancelled" ? "cancelQ" : "declineQ"), confirmLabel: tx(s === "cancelled" ? "cancelled" : "declined"), cancelLabel: tx("keep"), destructive: true }))) return;
    }
    setJobStatus(j.id, s, me);
    toast.success(tx("statusChanged").replace("{s}", pick(lang, STATUS_TX[s])));
  };

  return (
    <li className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{svc ? pick(lang, svc.name) : j.serviceId}{step && <span className="text-muted-foreground"> · {pick(lang, step.title)}</span>}</p>
          <p className="text-sm text-muted-foreground">{side === "customer" ? tx("to") : tx("from")}: <WhoName id={other} fallback={j.guest?.name ? `${j.guest.name} (${tx("guest")})` : undefined} /></p>
        </div>
        <StatusBadge status={j.status} />
      </div>
      <p className="mt-2 text-sm whitespace-pre-line">{j.details}</p>
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {j.area && <div className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden="true" /><dt className="sr-only">{pick(lang, ["Area", "المنطقة"])}</dt><dd>{pick(lang, GOVERNORATES.find((g) => g.id === j.area)?.name ?? [j.area, j.area])}</dd></div>}
        {j.startBy && <div className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden="true" /><dt>{tx("startBy")}:</dt><dd>{j.startBy}</dd></div>}
        {j.budget && <div className="inline-flex gap-1"><dt>{tx("budget")}:</dt><dd className="tabular-nums">{j.budget}</dd></div>}
        <div className="inline-flex gap-1"><dt className="sr-only">{pick(lang, ["Sent", "أُرسل"])}</dt><dd>{new Date(j.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB")}</dd></div>
      </dl>
      {j.rooms && <p className="mt-1 text-xs text-muted-foreground">{tx("rooms")}: {j.rooms}</p>}
      {side === "provider" && (
        <p className="mt-1 text-xs">
          {cust?.city ? `${cust.city} · ` : ""}{custScore && custScore.count > 0 ? <>{tx("custScore")}: <Stars value={custScore.avg} count={custScore.count} /></> : null}
        </p>
      )}
      {j.requestId && <p className="mt-1 text-xs text-muted-foreground">{tx("fromOffer")}</p>}
      <JobThread job={j} me={me} />
      {j.visit && <VisitBlock job={j} side={side} />}
      {j.schedule && (j.status === "accepted" || j.status === "in_progress" || j.status === "completed") && (
        <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-teal-600/10 px-3 py-1.5 text-sm"><CalendarCheck className="size-4" aria-hidden="true" /> {tx("schedule")}: {fmtDate(j.schedule.start, lang)} · {j.schedule.days} {tx("workdays")}{scheduleEnd ? ` · ${tx("until")} ${fmtDate(scheduleEnd, lang)}` : ""}</p>
      )}
      {j.quote && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-violet-50 px-3 py-2 text-sm dark:bg-violet-950/40">
          <span className="font-medium">{tx("quote")}: {fmtMoney(j.quote.amount, lang)}</span>
          {j.quote.start && <span className="text-muted-foreground">· {tx("start")} {fmtDate(j.quote.start, lang)} · {j.quote.days} {tx("workdays")}</span>}
          <Button size="sm" variant="ghost" className="ms-auto h-7" onClick={() => setDoc(true)}><FileText className="size-4" /> {tx("quotation")}</Button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {nextSteps(j, side).map((s) => (
          <Button key={s} size="sm" variant={s === "cancelled" || s === "declined" ? "ghost" : s === "completed" || s === "accepted" ? "default" : "outline"} className={cn((s === "cancelled" || s === "declined") && "text-destructive")} onClick={() => void move(s)}>
            {s === "quoted" ? tx(j.quote ? "editQuote" : "sendQuote") : tx(s as keyof typeof TX)}
          </Button>
        ))}
        {dir && (
          mineRating ? (
            <Button size="sm" variant="outline" onClick={() => setRating(dir)}><Stars value={mineRating.stars} /> <Pencil className="size-3.5" /></Button>
          ) : (
            <Button size="sm" onClick={() => setRating(dir)}><Star className="size-4" /> {tx(dir === "c2p" ? "rateProv" : "rateCust")}</Button>
          )
        )}
      </div>
      {quoting && <QuoteDialog job={j} me={me} onClose={() => setQuoting(false)} />}
      {doc && j.quote && (
        <Dialog open onOpenChange={(o) => !o && setDoc(false)}>
          <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader><DialogTitle>{tx("quotation")}</DialogTitle><DialogDescription>{provider?.provider?.business}</DialogDescription></DialogHeader>
            <QuoteDoc quote={j.quote} provider={provider} customerName={cust?.name ?? j.guest?.name ?? "—"} title={svc ? pick(lang, svc.name) : j.serviceId} refId={j.id} date={[...j.history].reverse().find((h) => h.status === "quoted")?.at ?? j.createdAt} />
          </DialogContent>
        </Dialog>
      )}
      {rating && <RatingDialog job={j} me={me} dir={rating} existing={mineRating} onClose={() => setRating(null)} />}
    </li>
  );
}

function QuoteDialog({ job, me, onClose }: { job: Job; me: string; onClose: () => void }) {
  const lang = useLang();
  const provider = useMarket((s) => s.accounts.find((a) => a.id === me));
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const initial: Quote = job.quote ?? emptyQuote(lang, job.startBy && job.startBy > today() ? job.startBy : addDays(today(), 7));
  if (!provider) return null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[96dvh] overflow-y-auto max-sm:h-[100dvh] max-sm:max-w-full max-sm:rounded-none sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{tx("quoteT")}</DialogTitle>
          <DialogDescription>{tx("quoteD")}</DialogDescription>
        </DialogHeader>
        <QuoteForm provider={provider} initial={initial} serviceId={job.serviceId} showGallery={false} submitLabel={tx("sendQuote")} onCancel={onClose}
          onSubmit={(q) => { setJobStatus(job.id, "quoted", me, q); toast.success(tx("statusChanged").replace("{s}", pick(lang, STATUS_TX.quoted))); onClose(); }} />
      </DialogContent>
    </Dialog>
  );
}

/** Site visit on a job: status and the actions each side can take. */
function VisitBlock({ job: j, side }: { job: Job; side: "customer" | "provider" }) {
  const lang = useLang();
  const provider = useMarket((s) => s.accounts.find((a) => a.id === j.providerId));
  const confirm = useConfirm();
  const [picking, setPicking] = useState(false);
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const v = j.visit!;
  const closed = ["cancelled", "declined", "completed"].includes(j.status);
  const set = (next: Visit) => { setVisit(j.id, next); toast.success(tx("visitDone")); };
  const label = v.status === "requested" ? "vRequested" : v.status === "proposed" ? "vProposed" : v.status === "confirmed" ? "vConfirmed" : v.status === "declined" ? "vDeclined" : "vDone";
  return (
    <div className="mt-2 rounded-lg border border-violet-500/30 bg-violet-500/5 px-3 py-2 text-sm">
      <p className="flex flex-wrap items-center gap-1.5"><Clock className="size-4" aria-hidden="true" /> <span className="font-medium">{tx("visitT")}:</span> {fmtDate(v.date, lang, { weekday: "long", day: "numeric", month: "short" })} · {fmtTime(v.from, lang)}–{fmtTime(v.to, lang)} <span className="text-muted-foreground">({tx(label)})</span></p>
      {!closed && (
        <div className="mt-2 flex flex-wrap gap-2">
          {side === "provider" && v.status === "requested" && (
            <>
              <Button size="sm" onClick={() => set({ ...v, status: "confirmed" })}><CalendarCheck className="size-4" /> {tx("confirmVisit")}</Button>
              <Button size="sm" variant="outline" onClick={() => setPicking(true)}><CalendarDays className="size-4" /> {tx("proposeVisit")}</Button>
            </>
          )}
          {side === "customer" && v.status === "proposed" && <Button size="sm" onClick={() => set({ ...v, status: "confirmed" })}><CalendarCheck className="size-4" /> {tx("acceptTime")}</Button>}
          {(v.status === "requested" || v.status === "proposed" || v.status === "confirmed") && (
            <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => { if (await confirm({ title: `${tx("declineVisit")}?`, confirmLabel: tx("declineVisit"), cancelLabel: tx("keep"), destructive: true })) set({ ...v, status: "declined" }); }}><CalendarX className="size-4" /> {tx("declineVisit")}</Button>
          )}
        </div>
      )}
      {picking && provider && (
        <Dialog open onOpenChange={(o) => !o && setPicking(false)}>
          <DialogContent className="max-h-[92dvh] overflow-y-auto">
            <DialogHeader><DialogTitle>{tx("pickTime")}</DialogTitle><DialogDescription>{tx("pickTimeD")}</DialogDescription></DialogHeader>
            <ProviderAvailability provider={provider} pickOnly onVisit={(date, slot) => { set({ ...v, date, from: slot.from, to: slot.to, status: "proposed" }); setPicking(false); }} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function RatingDialog({ job, me, dir, existing, onClose }: { job: Job; me: string; dir: RatingDir; existing?: Rating; onClose: () => void }) {
  const lang = useLang();
  const [stars, setStars] = useState(existing?.stars ?? 0);
  const [aspects, setAspects] = useState<Record<string, number>>(existing?.aspects ?? {});
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [err, setErr] = useState<string | null>(null);
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!stars) { setErr(tx("needStars")); return; }
    rate(job, me, dir, stars, aspects, comment);
    toast.success(tx("thanks"));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{tx(dir === "c2p" ? "rateProv" : "rateCust")}</DialogTitle>
          <DialogDescription><WhoName id={dir === "c2p" ? job.providerId : job.customerId} /></DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <StarInput id={`st-${job.id}`} label={tx("stars")} value={stars} onChange={(n) => { setStars(n); setErr(null); }} />
          <div className="space-y-1 rounded-xl border p-3">
            {ASPECTS[dir].map((a) => (
              <StarInput key={a.id} id={`as-${job.id}-${a.id}`} label={pick(lang, a.label)} value={aspects[a.id] ?? 0} onChange={(n) => setAspects((x) => ({ ...x, [a.id]: n }))} />
            ))}
          </div>
          <div>
            <Label htmlFor={`rc-${job.id}`}>{tx(dir === "c2p" ? "comment" : "commentP")}</Label>
            <Textarea id={`rc-${job.id}`} rows={3} maxLength={800} value={comment} onChange={(e) => setComment(e.target.value)} className="mt-1" />
          </div>
          {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>{tx("cancel")}</Button>
            <Button type="submit">{tx("save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const RV = {
  received: ["Reviews you received", "التقييمات التي حصلت عليها"],
  given: ["Reviews you gave", "التقييمات التي قدّمتها"],
  none: ["No reviews yet.", "لا توجد تقييمات بعد."],
  reply: ["Reply", "رد"],
  replyLabel: ["Your public reply", "ردك العلني"],
  saveReply: ["Save reply", "حفظ الرد"],
  del: ["Delete", "حذف"],
  delQ: ["Delete this review?", "حذف هذا التقييم؟"],
  cancel: ["Cancel", "إلغاء"],
  hidden: ["Hidden by admin", "مخفي بواسطة المشرف"],
  about: ["About", "عن"],
} satisfies Record<string, Bi>;

/** Ratings received and given by one account, with replies (received) and delete (given). */
export function ReviewsPanel({ me, dir }: { me: string; dir: RatingDir }) {
  const lang = useLang();
  const ratings = useMarket((s) => s.ratings);
  const confirm = useConfirm();
  const [replying, setReplying] = useState<string | null>(null);
  const [text, setText] = useState("");
  const tx = (k: keyof typeof RV) => pick(lang, RV[k]);
  const received = ratings.filter((r) => r.to === me && r.dir === dir);
  const given = ratings.filter((r) => r.from === me);
  const score = scoreOf(ratings, me, dir);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-labelledby="rv-rec">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 id="rv-rec" className="font-semibold">{tx("received")}</h3>
          <Stars value={score.avg} count={score.count} />
        </div>
        {received.length === 0 ? <p className="text-sm text-muted-foreground">{tx("none")}</p> : (
          <ul className="space-y-3">
            {received.map((r) => (
              <li key={r.id} className="rounded-xl border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium"><WhoName id={r.from} /></span><Stars value={r.stars} /></div>
                {r.hidden && <p className="text-xs text-destructive">{tx("hidden")}</p>}
                {r.comment && <p className="mt-1">{r.comment}</p>}
                {r.reply && replying !== r.id && <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-xs">{r.reply}</p>}
                {dir === "c2p" && (replying === r.id ? (
                  <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); updateRating(r.id, (x) => ({ ...x, reply: text.trim() })); setReplying(null); }}>
                    <Label htmlFor={`rp-${r.id}`}>{tx("replyLabel")}</Label>
                    <Textarea id={`rp-${r.id}`} rows={2} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} />
                    <div className="flex gap-2"><Button size="sm" type="submit">{tx("saveReply")}</Button><Button size="sm" type="button" variant="ghost" onClick={() => setReplying(null)}>{tx("cancel")}</Button></div>
                  </form>
                ) : (
                  <Button size="sm" variant="ghost" className="mt-1" onClick={() => { setReplying(r.id); setText(r.reply); }}><MessageSquareReply className="size-4" /> {tx("reply")}</Button>
                ))}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="rv-giv">
        <h3 id="rv-giv" className="mb-2 font-semibold">{tx("given")}</h3>
        {given.length === 0 ? <p className="text-sm text-muted-foreground">{tx("none")}</p> : (
          <ul className="space-y-3">
            {given.map((r) => (
              <li key={r.id} className="rounded-xl border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{tx("about")} <WhoName id={r.to} /></span><Stars value={r.stars} /></div>
                {r.comment && <p className="mt-1">{r.comment}</p>}
                <Button size="sm" variant="ghost" className="mt-1 text-destructive" onClick={async () => { if (await confirm({ title: tx("delQ"), confirmLabel: tx("del"), cancelLabel: tx("cancel"), destructive: true })) deleteRating(r.id); }}>
                  <Trash2 className="size-4" /> {tx("del")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Messages between homeowner and provider on a job; all contact stays on Architectly. */
export function JobThread({ job, me, readOnly = false }: { job: Job; me: string; readOnly?: boolean }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const thread = job.thread ?? [];
  const live = !readOnly && !["declined", "cancelled"].includes(job.status);
  const L = (en: string, ar: string) => (lang === "ar" ? ar : en);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addJobMessage(job.id, me, text);
    setText("");
  };
  return (
    <div className="mt-2">
      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <MessageSquare className="size-3.5" /> {L("Messages", "الرسائل")} ({thread.length})
      </Button>
      {open && (
        <div className="mt-1 space-y-2 rounded-xl bg-muted/40 p-3">
          {thread.length === 0 ? <p className="text-xs text-muted-foreground">{L("No messages yet. Ask about access times, materials or the quote — the other side gets an alert.", "لا توجد رسائل بعد. اسأل عن مواعيد الدخول أو الخامات أو العرض — سيصل للطرف الآخر تنبيه.")}</p> : (
            <ul className="max-h-64 space-y-2 overflow-y-auto" aria-live="polite">
              {thread.map((m, i) => (
                <li key={i} className={cn("flex flex-col", m.from === me ? "items-end" : "items-start")}>
                  <span className={cn("max-w-[90%] rounded-xl px-3 py-1.5 text-sm whitespace-pre-wrap", m.from === me ? "bg-primary text-primary-foreground" : "bg-background")}>{m.text}</span>
                  <span className="text-[10px] text-muted-foreground">{m.from === me ? L("You", "أنت") : <WhoName id={m.from} />} · {new Date(m.at).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                </li>
              ))}
            </ul>
          )}
          {live && (
            <form onSubmit={send} className="flex gap-2">
              <Label htmlFor={`jt-${job.id}`} className="sr-only">{L("Message", "رسالة")}</Label>
              <Input id={`jt-${job.id}`} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={L("Write a message…", "اكتب رسالة…")} />
              <Button type="submit" size="icon" aria-label={L("Send", "إرسال")} disabled={!text.trim()}><Send className="size-4 rtl:-scale-x-100" /></Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
