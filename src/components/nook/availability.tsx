import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { WhoName } from "@/components/nook/market-ui";
import type { Account, Availability, Bi, Busy } from "@/lib/market-data";
import {
  WEEK_ORDER, availOf, busyFromJobs, busyOf, dayLoad, dayState, fmtDate, fmtTime, isYmd, nextFreeDay, parseYmd, toMin, today, visitSlots, weekdayName, ymd, type DayState,
} from "@/lib/market-schedule";
import { saveAccount, useMarket } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { uid, useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const TX = {
  prev: ["Previous month", "الشهر السابق"],
  next: ["Next month", "الشهر التالي"],
  free: ["Available", "متاح"],
  partial: ["Some capacity left", "متاح جزئيًا"],
  full: ["Fully booked", "محجوز بالكامل"],
  off: ["Not working", "غير متاح"],
  past: ["Past", "مضى"],
  selected: ["Selected", "محدد"],
} satisfies Record<string, Bi>;


const STATE_CLS: Record<DayState, string> = {
  free: "bg-teal-600/15 text-teal-950 hover:bg-teal-600/25 dark:text-teal-100",
  partial: "bg-amber-500/20 text-amber-950 hover:bg-amber-500/30 dark:text-amber-100",
  full: "bg-rose-500/15 text-rose-900 line-through dark:text-rose-200",
  off: "text-muted-foreground/60",
  past: "text-muted-foreground/40",
};

/** Month grid. `stateOf` colours each day; days in `disabled` states can't be picked. */
export function MonthCalendar({ stateOf, selected, onSelect, disabled = ["past", "off", "full"], marks, label }: {
  stateOf: (date: string) => DayState; selected: string | null; onSelect: (date: string) => void; disabled?: DayState[]; marks?: (date: string) => ReactNode; label: string;
}) {
  const lang = useLang();
  const [month, setMonth] = useState(() => { const d = parseYmd(selected && isYmd(selected) ? selected : today()); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const cells = useMemo(() => {
    const first = new Date(month);
    const lead = (WEEK_ORDER.indexOf(first.getDay()) + 7) % 7;
    const start = new Date(first); start.setDate(1 - lead);
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [month]);
  const title = month.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { month: "long", year: "numeric" });
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  return (
    <div className="rounded-2xl border p-3" role="group" aria-label={`${label} — ${title}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <Button type="button" size="icon" variant="ghost" aria-label={tx("prev")} onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}><ChevronLeft className="size-4 rtl:rotate-180" /></Button>
        <p className="font-medium" aria-live="polite">{title}</p>
        <Button type="button" size="icon" variant="ghost" aria-label={tx("next")} onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}><ChevronRight className="size-4 rtl:rotate-180" /></Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground" aria-hidden="true">
        {WEEK_ORDER.map((d) => <span key={d}>{weekdayName(d, lang)}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d) => {
          const date = ymd(d);
          const inMonth = d.getMonth() === month.getMonth();
          const st = stateOf(date);
          const isSel = selected === date;
          const off = disabled.includes(st);
          return (
            <button key={date} type="button" disabled={off} aria-pressed={isSel}
              aria-label={`${fmtDate(date, lang, { weekday: "long", day: "numeric", month: "long" })} — ${tx(st)}`}
              onClick={() => onSelect(date)}
              className={cn("relative flex aspect-square min-h-9 flex-col items-center justify-center rounded-lg text-sm tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-not-allowed",
                STATE_CLS[st], !inMonth && "opacity-40", isSel && "ring-2 ring-primary", date === today() && "font-bold underline underline-offset-2")}>
              {d.getDate()}
              {marks?.(date)}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-label={pick(lang, ["Legend", "دليل الألوان"])}>
        {(["free", "partial", "full", "off"] as const).map((k) => <li key={k} className="inline-flex items-center gap-1"><span className={cn("inline-block size-3 rounded-sm border", STATE_CLS[k])} aria-hidden="true" /> {tx(k)}</li>)}
      </ul>
    </div>
  );
}

// ---------- customer-facing ----------

const PA = {
  title: ["Availability", "المواعيد المتاحة"],
  next: ["Next free day", "أقرب يوم متاح"],
  none: ["No free days in the next weeks", "لا توجد أيام متاحة في الأسابيع القادمة"],
  pickDay: ["Pick a day to see visit times or to request a start date.", "اختر يومًا لعرض مواعيد المعاينة أو لطلب تاريخ بدء."],
  slots: ["Site-visit times", "مواعيد المعاينة"],
  noSlots: ["No visit times left on this day.", "لا توجد مواعيد معاينة متبقية في هذا اليوم."],
  noVisits: ["This provider doesn't offer site visits.", "مقدم الخدمة لا يقدم معاينات."],
  book: ["Book this visit", "احجز هذه المعاينة"],
  quote: ["Request a quote to start this day", "اطلب عرض سعر للبدء في هذا اليوم"],
  fee: ["Visit fee", "رسوم المعاينة"],
  freeVisit: ["Free visit", "معاينة مجانية"],
  instant: ["Confirmed instantly", "تأكيد فوري"],
  approval: ["The provider confirms", "يؤكد مقدم الخدمة"],
  calLabel: ["Provider calendar", "تقويم مقدم الخدمة"],
} satisfies Record<string, Bi>;

/** Free days and visit slots for a provider; `onVisit`/`onQuote` start a booking or a quote request. */
export function ProviderAvailability({ provider, onVisit, onQuote, pickOnly }: {
  provider: Account; onVisit?: (date: string, slot: { from: string; to: string }) => void; onQuote?: (date: string) => void; pickOnly?: boolean;
}) {
  const lang = useLang();
  const jobs = useMarket((s) => s.jobs);
  const busy = useMemo(() => busyOf(provider, jobs), [provider, jobs]);
  const av = availOf(provider);
  const next = useMemo(() => nextFreeDay(provider, busy), [provider, busy]);
  const [day, setDay] = useState<string | null>(next);
  const [slot, setSlot] = useState<string | null>(null);
  const slots = useMemo(() => (day ? visitSlots(provider, busy, day) : []), [provider, busy, day]);
  const tx = (k: keyof typeof PA) => pick(lang, PA[k]);
  const fee = av.visitFee ? `${tx("fee")}: ${av.visitFee.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} ${pick(lang, ["EGP", "ج.م"])}` : tx("freeVisit");
  return (
    <section aria-labelledby={`pa-${provider.id}`} className="space-y-3">
      {!pickOnly && (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={`pa-${provider.id}`} className="font-semibold">{tx("title")}</h3>
          <p className="text-sm">{next ? <>{tx("next")}: <span className="font-medium">{fmtDate(next, lang)}</span></> : <span className="text-muted-foreground">{tx("none")}</span>}</p>
        </div>
      )}
      <MonthCalendar label={tx("calLabel")} selected={day} onSelect={(d) => { setDay(d); setSlot(null); }} stateOf={(d) => dayState(provider, busy, d)} />
      {!day ? <p className="text-sm text-muted-foreground">{tx("pickDay")}</p> : (
        <div className="space-y-2">
          <p className="text-sm font-medium">{fmtDate(day, lang, { weekday: "long", day: "numeric", month: "long" })}</p>
          {av.visits ? (
            <>
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Clock className="size-3.5" aria-hidden="true" /> {tx("slots")} · {av.slotMins} {pick(lang, ["min", "دقيقة"])} · {fee} · {av.instant ? tx("instant") : tx("approval")}</p>
              {slots.length === 0 ? <p className="text-sm text-muted-foreground">{tx("noSlots")}</p> : (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx("slots")}>
                  {slots.map((s) => (
                    <button key={s.from} type="button" aria-pressed={slot === s.from} onClick={() => setSlot(s.from)}
                      className={cn("rounded-full border px-3 py-1 text-sm tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", slot === s.from ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                      {fmtTime(s.from, lang)}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : <p className="text-sm text-muted-foreground">{tx("noVisits")}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            {onVisit && av.visits && <Button size="sm" disabled={!slot} onClick={() => { const s = slots.find((x) => x.from === slot); if (s) onVisit(day, s); }}><CalendarCheck className="size-4" /> {tx("book")}</Button>}
            {onQuote && <Button size="sm" variant="outline" onClick={() => onQuote(day)}><CalendarDays className="size-4" /> {tx("quote")}</Button>}
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- provider settings ----------

const AE = {
  hours: ["Working hours", "ساعات العمل"],
  hoursHint: ["Days and hours you can work or receive site visits.", "الأيام والساعات التي تعمل أو تستقبل فيها معاينات."],
  dayOn: ["Working", "يوم عمل"],
  from: ["From", "من"],
  to: ["To", "إلى"],
  visits: ["Site visits", "المعاينات"],
  offerVisits: ["Offer site visits", "أقدّم معاينات"],
  slot: ["Visit length", "مدة المعاينة"],
  buffer: ["Gap between visits", "فاصل بين المعاينات"],
  notice: ["Minimum notice", "أقل مهلة للحجز"],
  fee: ["Visit fee (EGP, blank = free)", "رسوم المعاينة (ج.م، فارغ = مجانية)"],
  instant: ["Confirm visits automatically", "تأكيد المعاينات تلقائيًا"],
  booking: ["Bookings", "الحجوزات"],
  capacity: ["Jobs you can run on the same day", "عدد الأعمال في نفس اليوم"],
  capHint: ["Crews or teams. A day with this many booked jobs shows as fully booked.", "عدد الفرق. اليوم الذي يصل لهذا العدد يظهر محجوزًا بالكامل."],
  horizon: ["Show availability for", "إظهار المواعيد لمدة"],
  daysWord: ["days", "يوم"],
  hoursWord: ["hours", "ساعة"],
  minsWord: ["min", "دقيقة"],
  timeOff: ["Time off", "إجازات"],
  addOff: ["Add time off", "إضافة إجازة"],
  offFrom: ["First day off", "أول يوم إجازة"],
  offTo: ["Last day off", "آخر يوم إجازة"],
  offNote: ["Note (private)", "ملاحظة (خاصة)"],
  extra: ["Extra availability", "مواعيد إضافية"],
  extraHint: ["One-off days or hours outside your usual week.", "أيام أو ساعات استثنائية خارج أسبوعك المعتاد."],
  addExtra: ["Add extra time", "إضافة وقت إضافي"],
  date: ["Date", "التاريخ"],
  remove: ["Remove", "حذف"],
  save: ["Save availability", "حفظ المواعيد"],
  saved: ["Availability saved.", "تم حفظ المواعيد."],
  errHours: ["Each working day needs a start time before its end time.", "كل يوم عمل يحتاج وقت بداية قبل وقت النهاية."],
  errNoDay: ["Choose at least one working day.", "اختر يوم عمل واحدًا على الأقل."],
  errOff: ["Time off needs a first day and a last day on or after it.", "الإجازة تحتاج أول يوم وآخر يوم بعده أو مساويًا له."],
  errExtra: ["Extra time needs a date and a start time before the end time.", "الوقت الإضافي يحتاج تاريخًا ووقت بداية قبل النهاية."],
  calendar: ["Your calendar", "تقويمك"],
  calHint: ["Booked work days and site visits from accepted jobs appear here automatically.", "أيام العمل والمعاينات المحجوزة من الأعمال المقبولة تظهر هنا تلقائيًا."],
  dayDetail: ["Bookings on this day", "حجوزات هذا اليوم"],
  nothing: ["Nothing booked.", "لا توجد حجوزات."],
  work: ["Work", "عمل"],
  visit: ["Site visit", "معاينة"],
  load: ["{n} of {c} crews booked", "{n} من {c} فرق محجوزة"],
} satisfies Record<string, Bi>;

const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

export function AvailabilityEditor({ me }: { me: Account }) {
  const lang = useLang();
  const jobs = useMarket((s) => s.jobs);
  const [av, setAv] = useState<Availability>(() => availOf(me));
  const [err, setErr] = useState<string | null>(null);
  const [off, setOff] = useState({ from: "", to: "", note: "" });
  const [extra, setExtra] = useState({ date: "", from: "09:00", to: "13:00" });
  const [day, setDay] = useState<string | null>(today());
  const tx = (k: keyof typeof AE, v?: Record<string, number>) => Object.entries(v ?? {}).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), pick(lang, AE[k]));
  const preview: Account = useMemo(() => ({ ...me, provider: { ...me.provider!, availability: av } }), [me, av]);
  const busy = useMemo(() => busyOf(preview, jobs), [preview, jobs]);
  const mineBusy = useMemo(() => busyFromJobs(preview, jobs), [preview, jobs]);
  const dayItems = day ? mineBusy.filter((b) => b.date === day) : [];
  const upDay = (i: number, p: Partial<Availability["week"][number]>) => setAv((x) => ({ ...x, week: x.week.map((d, k) => (k === i ? { ...d, ...p } : d)) }));

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!av.week.some((d) => d.on)) { setErr(tx("errNoDay")); return; }
    if (av.week.some((d) => d.on && toMin(d.from) >= toMin(d.to))) { setErr(tx("errHours")); return; }
    setErr(null);
    saveAccount(me.id, (a) => ({ ...a, provider: { ...a.provider!, availability: av } }));
    toast.success(tx("saved"));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      <form onSubmit={save} className="space-y-6" noValidate>
        <fieldset className="space-y-2">
          <legend className="font-semibold">{tx("hours")}</legend>
          <p className="text-xs text-muted-foreground">{tx("hoursHint")}</p>
          <ul className="divide-y rounded-xl border">
            {WEEK_ORDER.map((i) => {
              const d = av.week[i];
              return (
                <li key={i} className="flex flex-wrap items-center gap-3 p-2">
                  <label className="flex w-32 items-center gap-2 text-sm font-medium"><Switch checked={d.on} onCheckedChange={(v) => upDay(i, { on: v })} aria-label={`${tx("dayOn")}: ${weekdayName(i, lang, "long")}`} /> {weekdayName(i, lang, "long")}</label>
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`wh-f-${i}`} className="sr-only">{tx("from")} {weekdayName(i, lang, "long")}</Label>
                    <Input id={`wh-f-${i}`} type="time" step={900} disabled={!d.on} value={d.from} onChange={(e) => upDay(i, { from: e.target.value })} className="h-8 w-28" aria-invalid={d.on && toMin(d.from) >= toMin(d.to) ? true : undefined} />
                    <span aria-hidden="true">–</span>
                    <Label htmlFor={`wh-t-${i}`} className="sr-only">{tx("to")} {weekdayName(i, lang, "long")}</Label>
                    <Input id={`wh-t-${i}`} type="time" step={900} disabled={!d.on} value={d.to} onChange={(e) => upDay(i, { to: e.target.value })} className="h-8 w-28" />
                  </div>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="font-semibold">{tx("visits")}</legend>
          <div className="flex items-center gap-2"><Switch id="av-visits" checked={av.visits} onCheckedChange={(v) => setAv((x) => ({ ...x, visits: v }))} /><Label htmlFor="av-visits">{tx("offerVisits")}</Label></div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><Label htmlFor="av-slot">{tx("slot")}</Label><select id="av-slot" className={selectCls} disabled={!av.visits} value={av.slotMins} onChange={(e) => setAv((x) => ({ ...x, slotMins: Number(e.target.value) }))}>{[30, 45, 60, 90, 120].map((n) => <option key={n} value={n}>{n} {tx("minsWord")}</option>)}</select></div>
            <div><Label htmlFor="av-buf">{tx("buffer")}</Label><select id="av-buf" className={selectCls} disabled={!av.visits} value={av.bufferMins} onChange={(e) => setAv((x) => ({ ...x, bufferMins: Number(e.target.value) }))}>{[0, 15, 30, 45, 60].map((n) => <option key={n} value={n}>{n} {tx("minsWord")}</option>)}</select></div>
            <div><Label htmlFor="av-notice">{tx("notice")}</Label><select id="av-notice" className={selectCls} value={av.noticeHours} onChange={(e) => setAv((x) => ({ ...x, noticeHours: Number(e.target.value) }))}>{[2, 12, 24, 48, 72].map((n) => <option key={n} value={n}>{n} {tx("hoursWord")}</option>)}</select></div>
            <div><Label htmlFor="av-fee">{tx("fee")}</Label><Input id="av-fee" inputMode="numeric" disabled={!av.visits} value={av.visitFee ?? ""} onChange={(e) => setAv((x) => ({ ...x, visitFee: e.target.value.trim() ? Math.max(0, Number(e.target.value.replace(/[^\d]/g, "")) || 0) : null }))} className="mt-1" /></div>
            <div className="flex items-end gap-2 sm:col-span-2"><Switch id="av-instant" checked={av.instant} disabled={!av.visits} onCheckedChange={(v) => setAv((x) => ({ ...x, instant: v }))} /><Label htmlFor="av-instant">{tx("instant")}</Label></div>
          </div>
        </fieldset>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">{tx("booking")}</legend>
          <div><Label htmlFor="av-cap">{tx("capacity")}</Label><Input id="av-cap" type="number" min={1} max={20} value={av.capacity} onChange={(e) => setAv((x) => ({ ...x, capacity: Math.min(20, Math.max(1, Math.round(Number(e.target.value) || 1))) }))} className="mt-1 tabular-nums" /><p className="mt-1 text-xs text-muted-foreground">{tx("capHint")}</p></div>
          <div><Label htmlFor="av-hor">{tx("horizon")}</Label><select id="av-hor" className={selectCls} value={av.horizonDays} onChange={(e) => setAv((x) => ({ ...x, horizonDays: Number(e.target.value) }))}>{[14, 30, 60, 90, 180].map((n) => <option key={n} value={n}>{n} {tx("daysWord")}</option>)}</select></div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="font-semibold">{tx("timeOff")}</legend>
          {av.blocked.length > 0 && (
            <ul className="space-y-1 text-sm">
              {av.blocked.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5">
                  <span>{fmtDate(b.from, lang)} – {fmtDate(b.to, lang)}{b.note && <span className="text-muted-foreground"> · {b.note}</span>}</span>
                  <Button type="button" size="icon" variant="ghost" className="size-8 text-destructive" aria-label={`${tx("remove")} ${fmtDate(b.from, lang)}`} onClick={() => setAv((x) => ({ ...x, blocked: x.blocked.filter((y) => y.id !== b.id) }))}><Trash2 className="size-4" /></Button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1.2fr_auto] sm:items-end">
            <div><Label htmlFor="off-from">{tx("offFrom")}</Label><Input id="off-from" type="date" min={today()} value={off.from} onChange={(e) => setOff((x) => ({ ...x, from: e.target.value, to: x.to && x.to >= e.target.value ? x.to : e.target.value }))} className="mt-1" /></div>
            <div><Label htmlFor="off-to">{tx("offTo")}</Label><Input id="off-to" type="date" min={off.from || today()} value={off.to} onChange={(e) => setOff((x) => ({ ...x, to: e.target.value }))} className="mt-1" /></div>
            <div><Label htmlFor="off-note">{tx("offNote")}</Label><Input id="off-note" value={off.note} maxLength={60} onChange={(e) => setOff((x) => ({ ...x, note: e.target.value }))} className="mt-1" /></div>
            <Button type="button" variant="outline" onClick={() => {
              if (!isYmd(off.from) || !isYmd(off.to) || off.to < off.from) { setErr(tx("errOff")); return; }
              setErr(null);
              setAv((x) => ({ ...x, blocked: [...x.blocked, { id: uid("off"), ...off }].sort((a, b) => a.from.localeCompare(b.from)) }));
              setOff({ from: "", to: "", note: "" });
            }}><Plus className="size-4" /> {tx("addOff")}</Button>
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="font-semibold">{tx("extra")}</legend>
          <p className="text-xs text-muted-foreground">{tx("extraHint")}</p>
          {av.extra.length > 0 && (
            <ul className="space-y-1 text-sm">
              {av.extra.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5">
                  <span>{fmtDate(x.date, lang)} · {fmtTime(x.from, lang)}–{fmtTime(x.to, lang)}</span>
                  <Button type="button" size="icon" variant="ghost" className="size-8 text-destructive" aria-label={`${tx("remove")} ${fmtDate(x.date, lang)}`} onClick={() => setAv((a) => ({ ...a, extra: a.extra.filter((y) => y.id !== x.id) }))}><Trash2 className="size-4" /></Button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-2 sm:grid-cols-[1fr_7rem_7rem_auto] sm:items-end">
            <div><Label htmlFor="ex-date">{tx("date")}</Label><Input id="ex-date" type="date" min={today()} value={extra.date} onChange={(e) => setExtra((x) => ({ ...x, date: e.target.value }))} className="mt-1" /></div>
            <div><Label htmlFor="ex-from">{tx("from")}</Label><Input id="ex-from" type="time" step={900} value={extra.from} onChange={(e) => setExtra((x) => ({ ...x, from: e.target.value }))} className="mt-1" /></div>
            <div><Label htmlFor="ex-to">{tx("to")}</Label><Input id="ex-to" type="time" step={900} value={extra.to} onChange={(e) => setExtra((x) => ({ ...x, to: e.target.value }))} className="mt-1" /></div>
            <Button type="button" variant="outline" onClick={() => {
              if (!isYmd(extra.date) || toMin(extra.from) >= toMin(extra.to)) { setErr(tx("errExtra")); return; }
              setErr(null);
              setAv((x) => ({ ...x, extra: [...x.extra, { id: uid("ex"), ...extra }].sort((a, b) => a.date.localeCompare(b.date)) }));
              setExtra({ date: "", from: "09:00", to: "13:00" });
            }}><Plus className="size-4" /> {tx("addExtra")}</Button>
          </div>
        </fieldset>

        {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
        <div className="sticky bottom-[calc(var(--nav-h,0px)+0.5rem)] z-10 rounded-xl border bg-background/95 p-3 backdrop-blur"><Button type="submit"><Save className="size-4" /> {tx("save")}</Button></div>
      </form>

      <section aria-labelledby="av-cal" className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <h3 id="av-cal" className="font-semibold">{tx("calendar")}</h3>
        <p className="text-xs text-muted-foreground">{tx("calHint")}</p>
        <MonthCalendar label={tx("calendar")} selected={day} onSelect={setDay} disabled={[]} stateOf={(d) => dayState(preview, busy, d)}
          marks={(d) => (mineBusy.some((b) => b.date === d && b.kind === "visit") ? <span className="absolute bottom-1 size-1.5 rounded-full bg-violet-600" aria-hidden="true" /> : null)} />
        {day && (
          <div className="rounded-xl border p-3 text-sm">
            <p className="font-medium">{tx("dayDetail")} · {fmtDate(day, lang, { weekday: "long", day: "numeric", month: "long" })}</p>
            <p className="text-xs text-muted-foreground">{tx("load", { n: dayLoad(busy, day), c: av.capacity })}</p>
            {dayItems.length === 0 ? <p className="mt-1 text-muted-foreground">{tx("nothing")}</p> : (
              <ul className="mt-2 space-y-1">{dayItems.map((b) => <BusyLine key={`${b.ref}-${b.kind}`} b={b} />)}</ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function BusyLine({ b }: { b: Busy }) {
  const lang = useLang();
  const job = useMarket((s) => s.jobs.find((j) => j.id === b.ref));
  return (
    <li className="flex flex-wrap items-center gap-2">
      <span className={cn("rounded-full px-2 py-0.5 text-xs", b.kind === "work" ? "bg-teal-600/15" : "bg-violet-600/15")}>{pick(lang, b.kind === "work" ? AE.work : AE.visit)}</span>
      {b.from && <span className="tabular-nums">{fmtTime(b.from, lang)}–{fmtTime(b.to ?? b.from, lang)}</span>}
      {job && <span className="text-muted-foreground"><WhoName id={job.customerId} fallback={job.guest?.name} /></span>}
    </li>
  );
}
