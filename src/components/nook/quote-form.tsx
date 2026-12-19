import { useMemo, useRef, useState, type FormEvent } from "react";
import { FileText, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PdfExportButton } from "@/components/pdf-export-button";
import { VerifiedMark } from "@/components/nook/market-ui";
import { PRICE_MODELS, type Account, type Bi, type Quote, type QuoteLine } from "@/lib/market-data";
import { fmtDate, fmtMoney, lineTotal, milestoneSum, quoteFromTemplate, quoteProblems, quoteTotals, today } from "@/lib/market-schedule";
import { saveTemplate, useMarket } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { uid, useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const TX = {
  template: ["Start from a template", "ابدأ من قالب"],
  noTemplate: ["Blank quotation", "عرض سعر فارغ"],
  lines: ["Price breakdown", "تفاصيل السعر"],
  linesHint: ["One line per item: labour, materials or other costs. Quantity × unit price.", "سطر لكل بند: مصنعية أو خامات أو تكاليف أخرى. الكمية × سعر الوحدة."],
  desc: ["Description", "الوصف"],
  qty: ["Qty", "الكمية"],
  unit: ["Unit", "الوحدة"],
  price: ["Unit price (EGP)", "سعر الوحدة (ج.م)"],
  kind: ["Type", "النوع"],
  labour: ["Labour", "مصنعية"], material: ["Materials", "خامات"], other: ["Other", "أخرى"],
  lineTotal: ["Line total", "إجمالي البند"],
  addLine: ["Add line", "إضافة بند"],
  fromPricing: ["Add from my pricing", "إضافة من أسعاري"],
  remove: ["Remove line", "حذف البند"],
  discount: ["Discount (EGP)", "خصم (ج.م)"],
  vat: ["VAT (14%)", "ضريبة القيمة المضافة (١٤٪)"],
  vatExempt: ["Not VAT-registered", "غير مسجل ضريبيًا"],
  vatAdded: ["Add 14% VAT", "إضافة ١٤٪"],
  vatIncluded: ["Prices include VAT", "الأسعار شاملة الضريبة"],
  subtotal: ["Subtotal", "الإجمالي الفرعي"],
  vatAmt: ["VAT", "الضريبة"],
  vatIncl: ["VAT included", "الضريبة ضمن السعر"],
  total: ["Total payable", "الإجمالي المستحق"],
  materials: ["Materials", "الخامات"],
  mIncluded: ["Included in the price", "مشمولة في السعر"],
  mExcluded: ["Supplied by the homeowner", "على صاحب الوحدة"],
  mPartial: ["Partly included (see notes)", "مشمولة جزئيًا (انظر الملاحظات)"],
  start: ["Start date", "تاريخ البدء"],
  days: ["Working days", "أيام العمل"],
  visitFirst: ["Site visit before confirming the price", "معاينة قبل تأكيد السعر"],
  milestones: ["Payment schedule", "جدول الدفعات"],
  msHint: ["Instalments must add up to 100%.", "يجب أن يكون مجموع الدفعات ١٠٠٪."],
  msLabel: ["Payment", "الدفعة"],
  pct: ["%", "٪"],
  addMs: ["Add payment", "إضافة دفعة"],
  warranty: ["Warranty (months)", "الضمان (بالأشهر)"],
  valid: ["Offer valid until", "العرض صالح حتى"],
  note: ["Message to the homeowner", "رسالة لصاحب الوحدة"],
  exclusions: ["Not included / assumptions", "غير مشمول / افتراضات"],
  gallery: ["Attach past work (up to 3)", "أرفق أعمالًا سابقة (حتى ٣)"],
  saveTpl: ["Save as a template", "حفظ كقالب"],
  tplName: ["Template name", "اسم القالب"],
  declare: ["Prices and terms are accurate. Any change after the site visit will be agreed in writing.", "الأسعار والشروط صحيحة، وأي تعديل بعد المعاينة يتم الاتفاق عليه كتابيًا."],
  fix: ["Please fix:", "يرجى تصحيح:"],
  cancel: ["Cancel", "إلغاء"],
  window: ["Requested dates", "المواعيد المطلوبة"],
} satisfies Record<string, Bi>;

const PROBLEMS: Record<string, Bi> = {
  lines: ["each line needs a description", "كل بند يحتاج وصفًا"],
  lineValues: ["quantities above zero and prices not negative", "كميات أكبر من صفر وأسعار غير سالبة"],
  total: ["a total above zero", "إجمالي أكبر من صفر"],
  start: ["a start date", "تاريخ البدء"],
  startPast: ["a start date that is not in the past", "تاريخ بدء غير سابق لليوم"],
  days: ["working days between 1 and 365", "أيام عمل بين ١ و٣٦٥"],
  milestones: ["payments that add up to 100%", "دفعات مجموعها ١٠٠٪"],
  warranty: ["warranty between 0 and 120 months", "ضمان بين ٠ و١٢٠ شهرًا"],
  valid: ["a validity date from today", "تاريخ صلاحية من اليوم"],
  declare: ["the confirmation tick", "علامة التأكيد"],
  tplName: ["a template name", "اسم القالب"],
};

const UNITS = ["m²", "m", "point", "day", "item", "job", "L", "kg", "visit", "م²", "م", "نقطة", "يوم", "قطعة", "مقطوعية"];

export interface QuoteExtras { galleryIds: string[]; templateName?: string }

const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

export function QuoteForm({ provider, initial, serviceId, sizeM2, window, submitLabel, onSubmit, onCancel, showGallery = true, initialGallery = [] }: {
  provider: Account; initial: Quote; serviceId: string; sizeM2?: number | null; window?: { start: string; end: string };
  submitLabel: string; onSubmit: (q: Quote, extras: QuoteExtras) => void; onCancel?: () => void; showGallery?: boolean; initialGallery?: string[];
}) {
  const lang = useLang();
  const allTemplates = useMarket((s) => s.templates);
  const templates = useMemo(() => allTemplates.filter((t) => t.providerId === provider.id), [allTemplates, provider.id]);
  const services = useMarket((s) => s.services);
  const [q, setQ] = useState<Quote>(initial);
  const [gallery, setGallery] = useState<string[]>(initialGallery);
  const [declared, setDeclared] = useState(false);
  const [asTpl, setAsTpl] = useState(false);
  const [tplName, setTplName] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const errRef = useRef<HTMLDivElement>(null);
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const totals = quoteTotals(q);
  const sum = milestoneSum(q.milestones);
  const up = (p: Partial<Quote>) => setQ((x) => ({ ...x, ...p }));
  const upLine = (id: string, p: Partial<QuoteLine>) => setQ((x) => ({ ...x, lines: x.lines.map((l) => (l.id === id ? { ...l, ...p } : l)) }));
  const num = (v: string) => (v.trim() === "" ? 0 : Number(v.replace(/[^\d.]/g, "")) || 0);
  const svc = services.find((s) => s.id === serviceId);
  const pricing = provider.provider?.pricing;
  const pricingLine = useMemo<QuoteLine | null>(() => {
    if (!pricing || pricing.from === null || pricing.model === "quote") return null;
    const unit = pick(lang, PRICE_MODELS.find((m) => m.id === pricing.model)?.label ?? ["item", "قطعة"]).replace(/^(per|لل?)\s*/, "");
    const qty = pricing.model === "m2" && sizeM2 ? Math.round(sizeM2) : 1;
    return { id: uid("l"), text: svc ? pick(lang, svc.name) : pick(lang, TX.labour), qty, unit, price: pricing.from, kind: "labour" };
  }, [pricing, sizeM2, svc, lang]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = quoteProblems(q, { minStart: today() });
    if (!declared) p.push("declare");
    if (asTpl && !tplName.trim()) p.push("tplName");
    setProblems(p);
    if (p.length) { requestAnimationFrame(() => errRef.current?.focus()); return; }
    if (asTpl) {
      saveTemplate({ id: uid("qt"), providerId: provider.id, name: tplName.trim(), serviceId, lines: q.lines.map((l) => ({ ...l })), vat: q.vat, materials: q.materials, milestones: q.milestones, warrantyMonths: q.warrantyMonths, validDays: 14, note: q.note, exclusions: q.exclusions });
    }
    onSubmit({ ...q, amount: totals.total }, { galleryIds: gallery, templateName: asTpl ? tplName.trim() : undefined });
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {templates.length > 0 && (
        <div className="max-w-sm">
          <Label htmlFor="qf-tpl">{tx("template")}</Label>
          <select id="qf-tpl" className={selectCls} defaultValue="" onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) setQ((x) => quoteFromTemplate(t, x)); }}>
            <option value="">{tx("noTemplate")}</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="font-semibold">{tx("lines")}</legend>
        <p className="text-xs text-muted-foreground">{tx("linesHint")}</p>
        <datalist id="qf-units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
        <ul className="space-y-2">
          {q.lines.map((l, i) => (
            <li key={l.id} className="grid grid-cols-2 gap-2 rounded-xl border p-2 sm:grid-cols-[minmax(0,3fr)_4.5rem_5.5rem_7rem_7rem_auto] sm:items-end">
              <div className="col-span-2 sm:col-span-1"><Label htmlFor={`ql-t-${l.id}`} className="text-xs">{tx("desc")} {i + 1}</Label><Input id={`ql-t-${l.id}`} value={l.text} maxLength={160} onChange={(e) => upLine(l.id, { text: e.target.value })} className="mt-1" aria-invalid={problems.includes("lines") && !l.text.trim() ? true : undefined} /></div>
              <div><Label htmlFor={`ql-q-${l.id}`} className="text-xs">{tx("qty")}</Label><Input id={`ql-q-${l.id}`} inputMode="decimal" value={l.qty} onChange={(e) => upLine(l.id, { qty: num(e.target.value) })} className="mt-1 tabular-nums" /></div>
              <div><Label htmlFor={`ql-u-${l.id}`} className="text-xs">{tx("unit")}</Label><Input id={`ql-u-${l.id}`} list="qf-units" value={l.unit} maxLength={16} onChange={(e) => upLine(l.id, { unit: e.target.value })} className="mt-1" /></div>
              <div><Label htmlFor={`ql-p-${l.id}`} className="text-xs">{tx("price")}</Label><Input id={`ql-p-${l.id}`} inputMode="decimal" value={l.price} onChange={(e) => upLine(l.id, { price: num(e.target.value) })} className="mt-1 tabular-nums" /></div>
              <div><Label htmlFor={`ql-k-${l.id}`} className="text-xs">{tx("kind")}</Label>
                <select id={`ql-k-${l.id}`} className={selectCls} value={l.kind} onChange={(e) => upLine(l.id, { kind: e.target.value as QuoteLine["kind"] })}>
                  <option value="labour">{tx("labour")}</option><option value="material">{tx("material")}</option><option value="other">{tx("other")}</option>
                </select>
              </div>
              <div className="flex items-end justify-between gap-1 sm:justify-end">
                <span className="text-sm font-medium tabular-nums sm:hidden">{fmtMoney(lineTotal(l), lang)}</span>
                <Button type="button" size="icon" variant="ghost" className="text-destructive" aria-label={`${tx("remove")} ${i + 1}`} disabled={q.lines.length === 1} onClick={() => setQ((x) => ({ ...x, lines: x.lines.filter((y) => y.id !== l.id) }))}><Trash2 className="size-4" /></Button>
              </div>
              <p className="col-span-full hidden text-end text-xs text-muted-foreground tabular-nums sm:block">{tx("lineTotal")}: {fmtMoney(lineTotal(l), lang)}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setQ((x) => ({ ...x, lines: [...x.lines, { id: uid("l"), text: "", qty: 1, unit: x.lines.at(-1)?.unit ?? "job", price: 0, kind: "material" }] }))}><Plus className="size-4" /> {tx("addLine")}</Button>
          {pricingLine && <Button type="button" size="sm" variant="ghost" onClick={() => setQ((x) => ({ ...x, lines: [...x.lines.filter((y) => y.text.trim() || y.price > 0), { ...pricingLine, id: uid("l") }] }))}><Plus className="size-4" /> {tx("fromPricing")}</Button>}
        </div>
      </fieldset>

      <div className="grid gap-4 md:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="qf-disc">{tx("discount")}</Label><Input id="qf-disc" inputMode="decimal" value={q.discount} onChange={(e) => up({ discount: num(e.target.value) })} className="mt-1 tabular-nums" /></div>
            <fieldset>
              <legend className="text-sm font-medium">{tx("vat")}</legend>
              <div className="mt-1 space-y-1 text-sm">
                {(["exempt", "added", "included"] as const).map((v) => (
                  <label key={v} className="flex items-center gap-2"><input type="radio" name="qf-vat" className="size-4 accent-[var(--primary)]" checked={q.vat === v} onChange={() => up({ vat: v })} /> {tx(v === "exempt" ? "vatExempt" : v === "added" ? "vatAdded" : "vatIncluded")}</label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1"><Label htmlFor="qf-mat">{tx("materials")}</Label>
              <select id="qf-mat" className={selectCls} value={q.materials} onChange={(e) => up({ materials: e.target.value as Quote["materials"] })}>
                <option value="included">{tx("mIncluded")}</option><option value="excluded">{tx("mExcluded")}</option><option value="partial">{tx("mPartial")}</option>
              </select>
            </div>
            <div><Label htmlFor="qf-start">{tx("start")}</Label><Input id="qf-start" type="date" min={today()} value={q.start} onChange={(e) => up({ start: e.target.value })} className="mt-1" aria-invalid={problems.some((p) => p.startsWith("start")) || undefined} /></div>
            <div><Label htmlFor="qf-days">{tx("days")}</Label><Input id="qf-days" type="number" min={1} max={365} value={q.days} onChange={(e) => up({ days: Math.round(num(e.target.value)) })} className="mt-1 tabular-nums" /></div>
          </div>
          {window && <p className="text-xs text-muted-foreground">{tx("window")}: {fmtDate(window.start, lang)}{window.end ? ` – ${fmtDate(window.end, lang)}` : ""}</p>}
          <div className="flex items-center gap-2"><Switch id="qf-visit" checked={q.visitFirst} onCheckedChange={(v) => up({ visitFirst: v })} /><Label htmlFor="qf-visit">{tx("visitFirst")}</Label></div>
        </div>
        <dl className="h-fit space-y-1 rounded-2xl border bg-muted/40 p-4 text-sm" aria-live="polite">
          <div className="flex justify-between"><dt>{tx("subtotal")}</dt><dd className="tabular-nums">{fmtMoney(totals.subtotal, lang)}</dd></div>
          {totals.discount > 0 && <div className="flex justify-between"><dt>{tx("discount")}</dt><dd className="tabular-nums">−{fmtMoney(totals.discount, lang)}</dd></div>}
          {q.vat !== "exempt" && <div className="flex justify-between text-muted-foreground"><dt>{q.vat === "added" ? tx("vatAmt") : tx("vatIncl")}</dt><dd className="tabular-nums">{fmtMoney(totals.vat, lang)}</dd></div>}
          <div className="flex justify-between border-t pt-2 text-base font-semibold"><dt>{tx("total")}</dt><dd className="tabular-nums">{fmtMoney(totals.total, lang)}</dd></div>
        </dl>
      </div>

      <fieldset className="space-y-2">
        <legend className="font-semibold">{tx("milestones")}</legend>
        <p className={cn("text-xs", Math.round(sum) === 100 ? "text-muted-foreground" : "font-medium text-destructive")}>{tx("msHint")} ({Math.round(sum)}%)</p>
        <ul className="space-y-2">
          {q.milestones.map((m, i) => (
            <li key={i} className="flex items-end gap-2">
              <div className="flex-1"><Label htmlFor={`qm-l-${i}`} className="text-xs">{tx("msLabel")} {i + 1}</Label><Input id={`qm-l-${i}`} value={m.label} maxLength={60} onChange={(e) => up({ milestones: q.milestones.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} className="mt-1" /></div>
              <div className="w-20"><Label htmlFor={`qm-p-${i}`} className="text-xs">{tx("pct")}</Label><Input id={`qm-p-${i}`} inputMode="numeric" value={m.pct} onChange={(e) => up({ milestones: q.milestones.map((x, k) => (k === i ? { ...x, pct: Math.round(num(e.target.value)) } : x)) })} className="mt-1 tabular-nums" /></div>
              <Button type="button" size="icon" variant="ghost" className="text-destructive" aria-label={`${tx("remove")} ${tx("msLabel")} ${i + 1}`} disabled={q.milestones.length === 1} onClick={() => up({ milestones: q.milestones.filter((_, k) => k !== i) })}><Trash2 className="size-4" /></Button>
            </li>
          ))}
        </ul>
        {q.milestones.length < 6 && <Button type="button" size="sm" variant="outline" onClick={() => up({ milestones: [...q.milestones, { label: "", pct: Math.max(0, 100 - Math.round(sum)) }] })}><Plus className="size-4" /> {tx("addMs")}</Button>}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="qf-war">{tx("warranty")}</Label><Input id="qf-war" type="number" min={0} max={120} value={q.warrantyMonths} onChange={(e) => up({ warrantyMonths: Math.round(num(e.target.value)) })} className="mt-1 tabular-nums" /></div>
        <div><Label htmlFor="qf-valid">{tx("valid")}</Label><Input id="qf-valid" type="date" min={today()} value={q.validUntil} onChange={(e) => up({ validUntil: e.target.value })} className="mt-1" aria-invalid={problems.includes("valid") || undefined} /></div>
        <div><Label htmlFor="qf-note">{tx("note")}</Label><Textarea id="qf-note" rows={3} maxLength={1000} value={q.note} onChange={(e) => up({ note: e.target.value })} className="mt-1" /></div>
        <div><Label htmlFor="qf-exc">{tx("exclusions")}</Label><Textarea id="qf-exc" rows={3} maxLength={1000} value={q.exclusions} onChange={(e) => up({ exclusions: e.target.value })} className="mt-1" /></div>
      </div>

      {showGallery && (provider.provider?.gallery.length ?? 0) > 0 && (
        <fieldset>
          <legend className="text-sm font-medium">{tx("gallery")}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {provider.provider!.gallery.map((g) => {
              const on = gallery.includes(g.id);
              return (
                <label key={g.id} className={cn("relative cursor-pointer overflow-hidden rounded-lg border-2", on ? "border-primary" : "border-transparent")}>
                  <input type="checkbox" className="peer sr-only" checked={on} disabled={!on && gallery.length >= 3} onChange={(e) => setGallery((x) => (e.target.checked ? [...x, g.id] : x.filter((y) => y !== g.id)))} aria-label={g.caption || tx("gallery")} />
                  <img src={g.src} alt="" className="size-16 object-cover peer-focus-visible:opacity-80" />
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="space-y-2 rounded-xl border p-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={asTpl} onChange={(e) => setAsTpl(e.target.checked)} /> {tx("saveTpl")}</label>
        {asTpl && <div className="max-w-sm"><Label htmlFor="qf-tplname">{tx("tplName")}</Label><Input id="qf-tplname" value={tplName} maxLength={60} onChange={(e) => setTplName(e.target.value)} className="mt-1" /></div>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={declared} onChange={(e) => setDeclared(e.target.checked)} aria-invalid={problems.includes("declare") || undefined} /> {tx("declare")}</label>
      </div>

      {problems.length > 0 && (
        <div ref={errRef} tabIndex={-1} role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm outline-hidden">
          <p className="font-medium text-destructive">{tx("fix")}</p>
          <ul className="list-disc ps-5">{problems.map((p) => <li key={p}>{pick(lang, PROBLEMS[p] ?? [p, p])}</li>)}</ul>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>{tx("cancel")}</Button>}
        <Button type="submit">{submitLabel} · {fmtMoney(totals.total, lang)}</Button>
      </div>
    </form>
  );
}

const DOC = {
  quotation: ["Quotation", "عرض سعر"],
  from: ["From", "من"],
  to: ["To", "إلى"],
  date: ["Date", "التاريخ"],
  ref: ["Ref.", "مرجع"],
  item: ["Item", "البند"],
  terms: ["Terms", "الشروط"],
  start: ["Start", "البدء"],
  duration: ["Duration", "المدة"],
  days: ["working days", "يوم عمل"],
  visit: ["Site visit before confirming", "معاينة قبل التأكيد"],
  yes: ["Yes", "نعم"], no: ["No", "لا"],
  warranty: ["Warranty", "الضمان"],
  months: ["months", "شهر"],
  valid: ["Valid until", "صالح حتى"],
  payments: ["Payments", "الدفعات"],
  notes: ["Notes", "ملاحظات"],
  pdf: ["Save as PDF", "حفظ PDF"],
} satisfies Record<string, Bi>;

/** Read-only quotation document with a PDF download. */
export function QuoteDoc({ quote, provider, customerName, title, refId, date }: { quote: Quote; provider: Account | null; customerName: string; title: string; refId: string; date: string }) {
  const lang = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const t = quoteTotals(quote);
  const tx = (k: keyof typeof DOC) => pick(lang, DOC[k]);
  const ftx = (k: keyof typeof TX) => pick(lang, TX[k]);
  return (
    <div className="space-y-3">
      <div ref={ref} className="space-y-4 rounded-xl border bg-white p-5 text-sm text-neutral-900" dir={lang === "ar" ? "rtl" : "ltr"}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
          <div>
            <p className="flex items-center gap-1.5 font-display text-2xl"><FileText className="size-5" aria-hidden="true" /> {tx("quotation")}</p>
            <p className="text-neutral-600">{title}</p>
          </div>
          <dl className="text-xs">
            <div className="flex gap-1"><dt className="text-neutral-500">{tx("ref")}</dt><dd dir="ltr">{refId.slice(-8).toUpperCase()}</dd></div>
            <div className="flex gap-1"><dt className="text-neutral-500">{tx("date")}</dt><dd>{fmtDate(date.slice(0, 10), lang, { day: "numeric", month: "long", year: "numeric" })}</dd></div>
          </dl>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className="text-xs text-neutral-500">{tx("from")}</p><p className="flex items-center gap-1 font-medium">{provider?.provider?.business ?? "—"} {provider?.provider && <VerifiedMark on={provider.provider.verified} />}</p>
            {provider?.provider?.license && <p className="text-xs text-neutral-600">{provider.provider.license}</p>}</div>
          <div><p className="text-xs text-neutral-500">{tx("to")}</p><p className="font-medium">{customerName}</p></div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-xs text-neutral-500">
              <th scope="col" className="py-1 text-start">{tx("item")}</th><th scope="col" className="py-1 text-end">{ftx("qty")}</th><th scope="col" className="py-1 text-start ps-2">{ftx("unit")}</th>
              <th scope="col" className="py-1 text-end">{ftx("price")}</th><th scope="col" className="py-1 text-end">{ftx("lineTotal")}</th>
            </tr></thead>
            <tbody>
              {quote.lines.map((l) => (
                <tr key={l.id} className="border-b border-neutral-100">
                  <td className="py-1.5">{l.text} <span className="text-xs text-neutral-500">· {ftx(l.kind === "material" ? "material" : l.kind === "labour" ? "labour" : "other")}</span></td>
                  <td className="py-1.5 text-end tabular-nums">{l.qty}</td><td className="py-1.5 ps-2">{l.unit}</td>
                  <td className="py-1.5 text-end tabular-nums">{fmtMoney(l.price, lang)}</td><td className="py-1.5 text-end tabular-nums">{fmtMoney(lineTotal(l), lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ms-auto w-full max-w-xs space-y-1">
          <div className="flex justify-between"><dt>{ftx("subtotal")}</dt><dd className="tabular-nums">{fmtMoney(t.subtotal, lang)}</dd></div>
          {t.discount > 0 && <div className="flex justify-between"><dt>{ftx("discount")}</dt><dd className="tabular-nums">−{fmtMoney(t.discount, lang)}</dd></div>}
          {quote.vat !== "exempt" && <div className="flex justify-between text-neutral-600"><dt>{quote.vat === "added" ? ftx("vatAmt") : ftx("vatIncl")}</dt><dd className="tabular-nums">{fmtMoney(t.vat, lang)}</dd></div>}
          {quote.vat === "exempt" && <div className="flex justify-between text-neutral-600"><dt>{ftx("vat")}</dt><dd>{ftx("vatExempt")}</dd></div>}
          <div className="flex justify-between border-t pt-1 text-base font-semibold"><dt>{ftx("total")}</dt><dd className="tabular-nums">{fmtMoney(t.total, lang)}</dd></div>
        </dl>
        <div>
          <p className="mb-1 font-semibold">{tx("terms")}</p>
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">{tx("start")}</dt><dd>{fmtDate(quote.start, lang)}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">{tx("duration")}</dt><dd>{quote.days} {tx("days")}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">{ftx("materials")}</dt><dd>{ftx(quote.materials === "included" ? "mIncluded" : quote.materials === "excluded" ? "mExcluded" : "mPartial")}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">{tx("visit")}</dt><dd>{tx(quote.visitFirst ? "yes" : "no")}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">{tx("warranty")}</dt><dd>{quote.warrantyMonths} {tx("months")}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">{tx("valid")}</dt><dd>{fmtDate(quote.validUntil, lang)}</dd></div>
          </dl>
          <p className="mt-2 text-neutral-500">{tx("payments")}</p>
          <ol className="list-decimal ps-5">{quote.milestones.map((m, i) => <li key={i}>{m.label} — {m.pct}% ({fmtMoney((t.total * m.pct) / 100, lang)})</li>)}</ol>
        </div>
        {(quote.note || quote.exclusions) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {quote.note && <div><p className="text-neutral-500">{tx("notes")}</p><p className="whitespace-pre-line">{quote.note}</p></div>}
            {quote.exclusions && <div><p className="text-neutral-500">{ftx("exclusions")}</p><p className="whitespace-pre-line">{quote.exclusions}</p></div>}
          </div>
        )}
      </div>
      <PdfExportButton targetRef={ref} fileName={`quotation-${refId.slice(-8)}.pdf`}>{tx("pdf")}</PdfExportButton>
    </div>
  );
}
