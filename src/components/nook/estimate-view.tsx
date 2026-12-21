import { useMemo, useState, type ReactNode } from "react";
import {
  BadgePercent, Calculator, ChevronDown, FileSpreadsheet, Info, Layers, ListChecks, Lock, PiggyBank, Settings2, ShoppingCart, Sofa, Tag, Truck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChoicesCard } from "@/components/nook/choices-wizard";
import { PricingEditor } from "@/components/nook/pricing-editor";
import { pick, type Bi } from "@/lib/nook-catalog";
import { useNook } from "@/lib/nook-store";
import { useMarket } from "@/lib/market-store";
import { allProducts } from "@/lib/nook-products";
import { DEFAULT_ANSWERS } from "@/lib/nook-plan";
import { PRICE_DATE, UNIT, discountPct, resolvePricing, type CostCategory, type PricingOverrides } from "@/lib/pricing-config";
import { buildEstimate, fmtEGP, fmtQty, linesByCategory, type EstimateLine } from "@/lib/estimate";
import { exportEstimateXlsx } from "@/lib/estimate-xlsx";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Preliminary estimate", "مقايسة مبدئية"],
  sub: ["How much will finishing cost, roughly? Here's the full picture from your plan and choices.", "عايز تعرف هتدفع كام تقريباً؟ ده الحساب كامل من المسقط واختياراتك."],
  excel: ["Download Excel", "تحميل Excel"],
  excelErr: ["Couldn't create the Excel file. Try again.", "معرفناش نعمل ملف الإكسل. جرّب تاني."],
  excelOk: ["Excel downloaded — every total is a formula you can edit.", "اتحمّل ملف الإكسل — كل الإجماليات معادلات تقدر تعدّلها."],
  defaults: ["You haven't answered the questions yet, so this uses the recommended choices. Answer them for numbers that fit your flat.", "لسه ما جاوبتش الأسئلة، فالحساب ده بالاختيارات الموصى بها. جاوب عشان الأرقام تبقى على مقاس شقتك."],
  noRooms: ["Add rooms or draw your floor plan first — the estimate is measured from them.", "ضيف الغرف أو ارسم المسقط الأول — المقايسة بتتحسب منهم."],
  total: ["Estimated finishing cost", "التكلفة المتوقعة للتشطيب"],
  totalSub: ["Materials, workmanship and the hidden logistics costs. Furniture and appliances are listed separately.", "خامات ومصنعيات ومصاريف النقل والتشوين. الأثاث والأجهزة محسوبين لوحدهم تحت."],
  perM2: ["per m² · {a} m² net", "للمتر · {a} م² صافي"],
  range: ["Typical for {l}: {r} per m²", "المعتاد لـ{l}: {r} للمتر"],
  above: ["Above the typical range — check the big items below.", "أعلى من المعتاد — راجع البنود الكبيرة تحت."],
  below: ["Below the typical range — fine for a simple finish.", "أقل من المعتاد — مناسب لتشطيب بسيط."],
  within: ["Within the typical range for this level.", "في حدود المعتاد للمستوى ده."],
  budget: ["Your budget", "ميزانيتك"], budgetSet: ["Set a budget to compare", "حط ميزانية للمقارنة"],
  under: ["About {v} under your budget — room for furniture or a contingency.", "أقل من ميزانيتك بحوالي {v} — فيه مجال للعفش أو احتياطي."],
  close: ["Right at your budget — keep a 10–15% contingency aside.", "على قد ميزانيتك بالظبط — خلّي معاك احتياطي ١٠–١٥٪."],
  over: ["About {v} over your budget — try a lower level, ceramic instead of porcelain, or fewer gypsum ceilings.", "أعلى من ميزانيتك بحوالي {v} — جرّب مستوى أقل، أو سيراميك بدل بورسلين، أو تقلّل الجبس بورد."],
  withFurn: ["With furniture & appliances ≈ {v}", "شامل الأثاث والأجهزة ≈ {v}"],
  indicative: ["Indicative Egyptian market prices ({d}) for planning — not a quote. Experts can edit every price.", "أسعار استرشادية للسوق المصري ({d}) للتخطيط — مش عرض سعر. الخبير يقدر يعدّل كل سعر."],
  cats: ["Where the money goes", "الفلوس بتروح فين"],
  catsSub: ["Each category of work, from building changes to the last socket.", "كل بند من الشغل، من تعديلات المباني لحد آخر بريزة."],
  split: ["Split materials & labour", "افصل الخامات عن المصنعيات"],
  materials: ["Materials", "خامات"], labour: ["Labour", "مصنعيات"], totalCol: ["Total", "الإجمالي"],
  hidden: ["Logistics & hidden costs", "لوازم ونقل وتطليع وتشوين"],
  hiddenSub: ["Small costs that come back at every phase — better to plan for them now.", "مصاريف صغيرة بتتكرر مع كل مرحلة — أحسن تحسب حسابها من دلوقتي."],
  hiddenInfo: ["Transport (نقلة), carrying materials up to your floor (تطليع), unloading (تنزيل), storage on site (تشوين), removing leftovers and extra deliveries. These are hidden prices that appear repeatedly as work progresses — on a 1,000,000 EGP job they add up to ≈50–80k.", "النقلة، وتطليع الخامات للدور، والتنزيل، والتشوين في الموقع، ونقل المخلفات، والنقلات الزيادة. دي أسعار مخفية بتظهر كل شوية مع تقدّم الشغل — على شغل بمليون جنيه بتوصل ≈٥٠–٨٠ ألف."],
  ofWork: ["{p}% of the work", "{p}٪ من الشغل"],
  phaseCol: ["Phase", "المرحلة"], phaseWork: ["Work in phase", "شغل المرحلة"], phaseHidden: ["Hidden costs", "المصاريف الخفية"],
  quote: ["Finishes & chosen brands quotation", "عرض سعر الخامات والماركات المختارة"],
  quoteSub: ["Your picks at their catalogue price; everything else at a typical price for your level. Pick finishes in Rooms → Surfaces & finishes.", "اختياراتك بسعر الكتالوج، والباقي بسعر متوسط لمستواك. اختار التشطيبات من الغرف ← الأسطح والتشطيبات."],
  yours: ["Your pick", "اختيارك"], typical: ["Typical", "متوسط"],
  list: ["Purchase list", "قائمة المشتريات"],
  listSub: ["What to buy, how much (with waste) and what it costs — tiles in boxes, cable in coils, cement in bags.", "تشتري إيه وقد إيه (بالهالك) وبكام — البلاط بالكرتونة، والسلك باللفة، والأسمنت بالشيكارة."],
  work: ["Workmanship", "المصنعيات"], workSub: ["What the workers charge, per m², metre, point or piece.", "حساب الصنايعية، بالمتر أو النقطة أو القطعة."],
  item: ["Item", "الصنف"], net: ["Needed", "المطلوب"], waste: ["Waste", "الهالك"], buy: ["To buy", "تشتري"], price: ["Unit price", "سعر الوحدة"], rooms: ["Rooms", "الغرف"],
  where: ["Where to buy", "تشتري منين"], items: ["{n} items", "{n} صنف"],
  furn: ["Furniture & appliances", "الأثاث والأجهزة"],
  furnSub: ["Items you placed in your rooms, priced from the catalogue — your brand when picked. Not part of the finishing total.", "القطع اللي حطيتها في غرفك، متسعّرة من الكتالوج — بالماركة اللي اخترتها. مش داخلة في إجمالي التشطيب."],
  furnNone: ["No furniture placed yet — add it in Rooms & 3D.", "لسه ما حطيتش عفش — ضيفه من الغرف والـ3D."],
  count: ["Count", "العدد"], each: ["Each", "للقطعة"], ask: ["Ask the store", "اسأل المعرض"],
  disc: ["Supplier discounts", "خصومات الموردين"], discSub: ["Buy from these suppliers to save.", "اشتري من الموردين دول ووفّر."],
  go: ["Go to {s} → get {p}% off {c}", "روح لـ{s} ← خصم {p}٪ على {c}"], save: ["Possible saving ≈ {v}", "توفير محتمل ≈ {v}"],
  allCats: ["everything", "كل حاجة"],
  expert: ["Pricing constants", "ثوابت التسعير"], expertSub: ["Expert mode: waste, hidden-cost %, level factors, prices, labour, profiles and discounts for this project.", "وضع الخبير: الهالك ونسبة المصاريف الخفية ومعاملات المستوى والأسعار والمصنعيات والقطاعات والخصومات للمشروع ده."],
  info: ["What's this?", "يعني إيه؟"],
  boxes: ["{n} boxes", "{n} كرتونة"],
  sum: ["Total", "الإجمالي"],
} as const satisfies Record<string, Bi>;

const BAR: Record<CostCategory, string> = {
  demolition: "bg-stone-500", mep: "bg-sky-600", plaster: "bg-amber-500", floorsWalls: "bg-emerald-600", carpentry: "bg-orange-700", fixtures: "bg-violet-600", hidden: "bg-zinc-400",
};

function InfoTip({ label, text, lang }: { label: string; text: Bi; lang: "en" | "ar" }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0 text-muted-foreground" aria-label={`${pick(lang, TX.info)} ${label}`}>
          <Info className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="text-sm" dir={lang === "ar" ? "rtl" : "ltr"}>{pick(lang, text)}</PopoverContent>
    </Popover>
  );
}

function Section({ id, icon, title, sub, action, children, lang }: { id: string; icon: ReactNode; title: Bi; sub: Bi; action?: ReactNode; children: ReactNode; lang: "en" | "ar" }) {
  return (
    <section aria-labelledby={id} className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true">{icon}</span>
        <div className="min-w-0 flex-1 basis-56">
          <h3 id={id} className="font-display text-xl leading-tight">{pick(lang, title)}</h3>
          <p className="text-sm text-muted-foreground">{pick(lang, sub)}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** "12 boxes (17.28 m²)", "4 × coil (100 m)" or "35 m²". */
function buyText(l: EstimateLine, lang: "en" | "ar") {
  const p = l.pack;
  if (p && p.unit === UNIT.box) return `${pick(lang, TX.boxes).replace("{n}", String(p.count))} (${fmtQty(l.buyQty, lang)} ${pick(lang, l.unit)})`;
  if (p && !(p.size === 1 && p.unit === l.unit)) return `${p.count} × ${pick(lang, p.unit)}`;
  return `${fmtQty(l.buyQty, lang)} ${pick(lang, l.unit)}`;
}

function priceText(l: EstimateLine, lang: "en" | "ar") {
  const p = l.pack;
  if (p && p.unit !== UNIT.box && p.size !== 1) return `${fmtEGP(l.unitPrice * p.size, lang)} / ${pick(lang, p.unit)}`;
  return `${fmtEGP(l.unitPrice, lang)} / ${pick(lang, l.unit)}`;
}

function LineGroup({ title, lines, total, lang, defaultOpen, color }: { title: string; lines: EstimateLine[]; total: number; lang: "en" | "ar"; defaultOpen?: boolean; color?: string }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const x = (k: keyof typeof TX) => pick(lang, TX[k]);
  const sep = lang === "ar" ? "، " : ", ";
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border">
      <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-lg p-3 text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
        {color && <span className={cn("size-3 shrink-0 rounded-sm", color)} aria-hidden="true" />}
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-xs text-muted-foreground">{x("items").replace("{n}", String(lines.length))}</span>
        </span>
        <span className="font-medium tabular-nums">{fmtEGP(total, lang)}</span>
        <ChevronDown className={cn("size-5 shrink-0 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t">
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{x("item")}</TableHead>
                <TableHead scope="col" className="text-end">{x("net")}</TableHead>
                <TableHead scope="col" className="text-end">{x("waste")}</TableHead>
                <TableHead scope="col" className="text-end">{x("buy")}</TableHead>
                <TableHead scope="col" className="text-end">{x("price")}</TableHead>
                <TableHead scope="col" className="text-end">{x("totalCol")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="max-w-80 whitespace-normal">
                    <span className="block">{pick(lang, l.item)}{l.brand && <span className="text-muted-foreground"> · {pick(lang, l.brand)}</span>}</span>
                    {(l.hint || l.note) && <span className="block text-xs text-muted-foreground">{[l.hint, l.note].filter((b): b is Bi => !!b).map((b) => pick(lang, b)).join(" · ")}</span>}
                    {l.supplier && l.kind === "material" && <span className="block text-xs text-muted-foreground">{x("where")}: {pick(lang, l.supplier)}</span>}
                    {l.discount && <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-900 dark:bg-green-950 dark:text-green-200"><BadgePercent className="size-3" aria-hidden="true" />{l.discount.supplier} −{l.discount.pct}%</span>}
                  </TableCell>
                  <TableCell className="text-end tabular-nums whitespace-nowrap">{fmtQty(l.net, lang)} {pick(lang, l.unit)}</TableCell>
                  <TableCell className="text-end tabular-nums">{l.waste ? `${Math.round(l.waste * 100)}%` : "—"}</TableCell>
                  <TableCell className="text-end tabular-nums whitespace-nowrap">{buyText(l, lang)}</TableCell>
                  <TableCell className="text-end tabular-nums whitespace-nowrap">{priceText(l, lang)}</TableCell>
                  <TableCell className="text-end font-medium tabular-nums whitespace-nowrap">{fmtEGP(l.total, lang)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <ul className="divide-y md:hidden">
          {lines.map((l) => (
            <li key={l.id} className="space-y-1 p-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">{pick(lang, l.item)}{l.brand && <span className="text-muted-foreground"> · {pick(lang, l.brand)}</span>}</span>
                <span className="shrink-0 font-medium tabular-nums">{fmtEGP(l.total, lang)}</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <dt>{x("net")}</dt><dd className="text-end tabular-nums">{fmtQty(l.net, lang)} {pick(lang, l.unit)}{l.waste ? ` +${Math.round(l.waste * 100)}%` : ""}</dd>
                <dt>{x("buy")}</dt><dd className="text-end tabular-nums font-medium text-foreground">{buyText(l, lang)}</dd>
                <dt>{x("price")}</dt><dd className="text-end tabular-nums">{priceText(l, lang)}</dd>
                {l.rooms.length > 0 && <><dt>{x("rooms")}</dt><dd className="text-end">{l.rooms.join(sep)}</dd></>}
              </dl>
              {l.discount && <p className="text-xs text-green-800 dark:text-green-300">{l.discount.supplier} −{l.discount.pct}%</p>}
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The estimate step: questionnaire, totals, categories, hidden costs, brands quotation, purchase list, furniture and (expert) pricing constants. */
export function EstimateView({ sitePricing, className }: { sitePricing?: PricingOverrides | null; className?: string }) {
  const { rooms, plans, answers, mode, pricing, lang, update, custom } = useNook();
  const mProducts = useMarket((s) => s.products);
  const hiddenProducts = useMarket((s) => s.settings.hiddenProducts);
  const expert = mode === "expert";
  const [splitLabour, setSplitLabour] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const x = (k: keyof typeof TX) => pick(lang, TX[k]);
  const products = useMemo(() => allProducts(mProducts, hiddenProducts), [mProducts, hiddenProducts]);
  const resolved = useMemo(() => resolvePricing(sitePricing, expert ? pricing : undefined), [sitePricing, expert, pricing]);
  const est = useMemo(() => buildEstimate({
    rooms, plans, answers, mode: expert ? "expert" : "simple", pricing: resolved, customProducts: products,
    tileName: (id) => custom.find((c) => c.id === id)?.name,
  }), [rooms, plans, answers, expert, resolved, products, custom]);
  const split = expert && splitLabour;
  const money = (n: number) => fmtEGP(n, lang);
  const levelLabel = pick(lang, ({ economy: ["Economy", "اقتصادي"], lux: ["Lux", "لوكس"], super: ["Super lux", "سوبر لوكس"], ultra: ["Ultra lux", "ألترا لوكس"] } as const)[est.level]);
  const rangeText = est.levelRange.high === null ? `${money(est.levelRange.low)}+` : `${fmtEGP(est.levelRange.low, lang, false)}–${money(est.levelRange.high)}`;
  const rangeNote = est.perM2 > (est.levelRange.high ?? Infinity) ? x("above") : est.perM2 < est.levelRange.low ? x("below") : x("within");
  const cats = est.categories.filter((c) => c.total > 0);
  const groups = linesByCategory(est, "material");
  const labourLines = est.lines.filter((l) => l.kind === "labour");
  const quoteGroups = useMemo(() => {
    const m = new Map<string, { group: Bi; rows: typeof est.finishes }>();
    for (const f of est.finishes) { const k = f.group[0]; m.set(k, { group: f.group, rows: [...(m.get(k)?.rows ?? []), f] }); }
    return [...m.values()];
  }, [est]);
  const discounts = est.pricing.discounts.filter((d) => d.supplier.trim() && discountPct(d) > 0);
  const catName = (c: CostCategory | "all") => (c === "all" ? x("allCats") : pick(lang, est.categories.find((k) => k.id === c)!.label));
  const savingFor = (c: CostCategory | "all", pct: number) =>
    est.lines.filter((l) => l.kind === "material" && (c === "all" || l.category === c)).reduce((s, l) => s + Math.round((l.total * pct) / 100), 0);
  const sep = lang === "ar" ? "، " : ", ";

  const setBudget = (v: number | undefined) => update((d) => ({ ...d, answers: { ...(d.answers ?? DEFAULT_ANSWERS), budget: v } }));
  const download = () => {
    try {
      exportEstimateXlsx(est, { lang, rooms, answers, projectName: "Architectly" });
      toast.success(x("excelOk"));
    } catch {
      toast.error(x("excelErr"));
    }
  };

  if (!rooms.length) {
    return (
      <div className={cn("space-y-4", className)}>
        <header><h2 className="font-display text-3xl">{x("title")}</h2><p className="text-muted-foreground">{x("sub")}</p></header>
        <p className="flex gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {x("noRooms")}</p>
      </div>
    );
  }

  const b = est.budget;
  return (
    <div className={cn("space-y-6", className)}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-3xl"><Calculator className="size-7 text-primary" aria-hidden="true" /> {x("title")}</h2>
          <p className="text-muted-foreground">{x("sub")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {expert && (
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={splitLabour} onCheckedChange={setSplitLabour} aria-label={x("split")} />
              {x("split")}
            </label>
          )}
          <Button variant="outline" onClick={download}><FileSpreadsheet className="size-4" /> {x("excel")}</Button>
        </div>
      </header>

      <ChoicesCard />
      {!answers && <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">{x("defaults")}</p>}

      {/* Headline */}
      <section aria-labelledby="est-total" className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 space-y-2">
          <h3 id="est-total" className="text-sm font-medium text-muted-foreground">{x("total")} · {levelLabel}</h3>
          <p className="font-display text-4xl leading-none tabular-nums sm:text-5xl">{money(est.totals.grand)}</p>
          <p className="text-sm tabular-nums">{money(est.perM2)} {x("perM2").replace("{a}", fmtQty(est.floorArea, lang))}</p>
          <p className="text-xs text-muted-foreground">{x("range").replace("{l}", levelLabel).replace("{r}", rangeText)} — {rangeNote}</p>
          <p className="text-sm text-muted-foreground">{x("totalSub")}</p>
          {split && (
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
              <div><dt className="inline text-muted-foreground">{x("materials")}: </dt><dd className="inline font-medium">{money(est.totals.materials)}</dd></div>
              <div><dt className="inline text-muted-foreground">{x("labour")}: </dt><dd className="inline font-medium">{money(est.totals.labour)}</dd></div>
              <div><dt className="inline text-muted-foreground">{x("hidden")}: </dt><dd className="inline font-medium">{money(est.totals.hidden)}</dd></div>
            </dl>
          )}
          {est.furniture.length > 0 && <p className="text-sm text-muted-foreground">{x("withFurn").replace("{v}", money(est.totals.withFurniture))}</p>}
        </div>
        <div className="space-y-2 rounded-lg bg-muted/60 p-3">
          <label htmlFor="est-budget" className="flex items-center gap-2 text-sm font-medium"><PiggyBank className="size-4" aria-hidden="true" /> {x("budget")}</label>
          {answers ? (
            <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget.elements.namedItem("budget"); if (el instanceof HTMLInputElement) el.blur(); }}>
              <Input name="budget"
                key={String(answers.budget ?? "")} id="est-budget" type="number" inputMode="numeric" dir="ltr" min={0} step={10000} className="tabular-nums" defaultValue={answers.budget ?? ""}
                placeholder={x("budgetSet")}
                onBlur={(e) => { const n = Number(e.target.value); setBudget(e.target.value.trim() && Number.isFinite(n) && n > 0 ? n : undefined); }}
              />
              <span className="text-sm text-muted-foreground">{lang === "ar" ? "ج.م" : "EGP"}</span>
            </form>
          ) : <p className="text-sm text-muted-foreground">{pick(lang, ["Answer the questions above to add your budget.", "جاوب الأسئلة فوق عشان تضيف ميزانيتك."])}</p>}
          {b && (
            <div className="space-y-1.5">
              <div className="h-2.5 overflow-hidden rounded-full bg-background" role="img" aria-label={`${Math.round(b.ratio * 100)}%`}>
                <div className={cn("h-full rounded-full", b.status === "over" ? "bg-destructive" : b.status === "close" ? "bg-amber-500" : "bg-green-600")} style={{ width: `${Math.min(100, b.ratio * 100)}%` }} />
              </div>
              <p className={cn("text-sm", b.status === "over" && "text-destructive")}>
                {pick(lang, TX[b.status]).replace("{v}", money(Math.abs(b.diff)))}
              </p>
            </div>
          )}
        </div>
        <p className="text-xs text-muted-foreground lg:col-span-2">{x("indicative").replace("{d}", PRICE_DATE)}</p>
      </section>

      {/* Categories */}
      <Section id="est-cats" icon={<Layers className="size-5" />} title={TX.cats} sub={TX.catsSub} lang={lang}>
        <div className="mb-4 flex h-4 overflow-hidden rounded-full bg-muted" role="img" aria-label={cats.map((c) => `${pick(lang, c.label)} ${Math.round(c.share * 100)}%`).join(sep)}>
          {cats.map((c) => <div key={c.id} className={BAR[c.id]} style={{ width: `${c.share * 100}%` }} />)}
        </div>
        <ul className="space-y-3">
          {cats.map((c) => (
            <li key={c.id} className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={cn("size-3 shrink-0 rounded-sm", BAR[c.id])} aria-hidden="true" />
                <span className="min-w-0 flex-1 text-sm font-medium">{pick(lang, c.label)}</span>
                <InfoTip label={pick(lang, c.label)} text={c.id === "hidden" ? TX.hiddenInfo : c.hint} lang={lang} />
                <span className="text-xs text-muted-foreground tabular-nums">{Math.round(c.share * 100)}%</span>
                <span className="w-32 text-end text-sm font-medium tabular-nums">{money(c.total)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className={cn("h-full", BAR[c.id])} style={{ width: `${c.share * 100}%` }} /></div>
              {split && c.id !== "hidden" && (
                <p className="text-xs text-muted-foreground tabular-nums">{x("materials")}: {money(c.materials)} · {x("labour")}: {money(c.labour)}</p>
              )}
              {(() => {
                const best = c.discounts.filter((d) => d.supplier.trim() && discountPct(d) > 0).sort((a, z) => discountPct(z) - discountPct(a))[0];
                return best && c.saving > 0 ? (
                  <p className="flex items-center gap-1 text-xs text-green-800 dark:text-green-300"><BadgePercent className="size-3.5 shrink-0" aria-hidden="true" />
                    {x("go").replace("{s}", best.supplier).replace("{p}", String(discountPct(best))).replace("{c}", pick(lang, c.label))} · {x("save").replace("{v}", money(c.saving))}
                  </p>
                ) : null;
              })()}
            </li>
          ))}
        </ul>
      </Section>

      {/* Hidden costs */}
      <Section id="est-hidden" icon={<Truck className="size-5" />} title={TX.hidden} sub={TX.hiddenSub} lang={lang}
        action={<InfoTip label={x("hidden")} text={TX.hiddenInfo} lang={lang} />}>
        <p className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-display text-2xl tabular-nums">{money(est.totals.hidden)}</span>
          <span className="text-sm text-muted-foreground">{x("ofWork").replace("{p}", fmtQty(est.hidden.pct * 100, lang))}</span>
        </p>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{x("phaseCol")}</TableHead>
                <TableHead scope="col" className="text-end">{x("phaseWork")}</TableHead>
                <TableHead scope="col" className="text-end">{x("phaseHidden")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {est.hidden.perPhase.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="whitespace-normal">
                    <span className="block">{pick(lang, p.label)}</span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><span className="block h-full bg-zinc-400" style={{ width: `${p.share * 100}%` }} /></span>
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{money(p.subtotal)}</TableCell>
                  <TableCell className="text-end font-medium tabular-nums">{money(p.hidden)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>{x("sum")}</TableCell>
                <TableCell className="text-end tabular-nums">{money(est.totals.subtotal)}</TableCell>
                <TableCell className="text-end tabular-nums">{money(est.totals.hidden)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </Section>

      {/* Supplier discounts */}
      {discounts.length > 0 && (
        <Section id="est-disc" icon={<Tag className="size-5" />} title={TX.disc} sub={TX.discSub} lang={lang}>
          <ul className="space-y-2">
            {discounts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-green-600/30 bg-green-50 p-3 text-sm dark:bg-green-950/40">
                <span>{x("go").replace("{s}", d.supplier).replace("{p}", String(discountPct(d))).replace("{c}", catName(d.category))}{d.note ? ` — ${d.note}` : ""}</span>
                <span className="font-medium tabular-nums">{x("save").replace("{v}", money(savingFor(d.category, discountPct(d))))}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Finishes & brands quotation */}
      <Section id="est-quote" icon={<Tag className="size-5" />} title={TX.quote} sub={TX.quoteSub} lang={lang}>
        <div className="space-y-4">
          {quoteGroups.map((g) => (
            <div key={g.group[0]}>
              <h4 className="mb-1.5 text-sm font-medium">{pick(lang, g.group)}</h4>
              <ul className="divide-y rounded-lg border text-sm">
                {g.rows.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 p-3">
                    <span className="min-w-0 flex-1">
                      <span className="block">{pick(lang, f.item)}{f.brand && <span className="text-muted-foreground"> · {pick(lang, f.brand)}</span>}</span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        {fmtQty(f.qty, lang)} {pick(lang, f.unit)}{f.boxes ? ` (${x("boxes").replace("{n}", String(f.boxes))})` : ""} × {fmtEGP(f.unitPrice, lang)}
                        {f.rooms.length > 0 && ` · ${f.rooms.join(sep)}`}
                      </span>
                    </span>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", f.chosen ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>{f.chosen ? x("yours") : x("typical")}</span>
                    <span className="w-28 text-end font-medium tabular-nums">{money(f.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {/* Purchase list */}
      <Section id="est-list" icon={<ShoppingCart className="size-5" />} title={TX.list} sub={TX.listSub} lang={lang}>
        <div className="space-y-2">
          {groups.map((g, i) => (
            <LineGroup key={g.id} title={pick(lang, g.label)} lines={g.lines} total={g.lines.reduce((s, l) => s + l.total, 0)} lang={lang} defaultOpen={i === 0} color={BAR[g.id]} />
          ))}
          {labourLines.length > 0 && (
            <LineGroup title={`${x("work")} — ${x("workSub")}`} lines={labourLines} total={est.totals.labour} lang={lang} />
          )}
        </div>
      </Section>

      {/* Furniture & appliances */}
      <Section id="est-furn" icon={<Sofa className="size-5" />} title={TX.furn} sub={TX.furnSub} lang={lang}>
        {est.furniture.length === 0 ? (
          <p className="text-sm text-muted-foreground">{x("furnNone")}</p>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{x("item")}</TableHead>
                    <TableHead scope="col">{x("rooms")}</TableHead>
                    <TableHead scope="col" className="text-end">{x("count")}</TableHead>
                    <TableHead scope="col" className="text-end">{x("each")}</TableHead>
                    <TableHead scope="col" className="text-end">{x("totalCol")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {est.furniture.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="whitespace-normal">
                        <span className="block">{pick(lang, f.product ?? f.label)}</span>
                        <span className="block text-xs text-muted-foreground">{f.product ? `${pick(lang, f.label)} · ` : ""}{pick(lang, f.buy)}</span>
                      </TableCell>
                      <TableCell className="whitespace-normal">{f.rooms.join(sep)}</TableCell>
                      <TableCell className="text-end tabular-nums">{f.count}</TableCell>
                      <TableCell className="text-end tabular-nums whitespace-nowrap">{f.unitPrice === null ? x("ask") : money(f.unitPrice)}</TableCell>
                      <TableCell className="text-end font-medium tabular-nums whitespace-nowrap">{f.unitPrice === null ? "—" : money(f.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow><TableCell colSpan={4}>{x("sum")}</TableCell><TableCell className="text-end tabular-nums">{money(est.totals.furniture.mid)}</TableCell></TableRow>
                </TableFooter>
              </Table>
            </div>
            <ul className="divide-y rounded-lg border text-sm md:hidden">
              {est.furniture.map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-3 p-3">
                  <span className="min-w-0">
                    <span className="block">{pick(lang, f.product ?? f.label)} × {f.count}</span>
                    <span className="block text-xs text-muted-foreground">{pick(lang, f.buy)} · {f.rooms.join(sep)}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{f.unitPrice === null ? x("ask") : money(f.total)}</span>
                </li>
              ))}
              <li className="flex justify-between p-3 font-medium"><span>{x("sum")}</span><span className="tabular-nums">{money(est.totals.furniture.mid)}</span></li>
            </ul>
          </>
        )}
      </Section>

      {/* Expert constants */}
      {expert && (
        <Collapsible open={editorOpen} onOpenChange={setEditorOpen} className="rounded-xl border bg-card">
          <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-xl p-4 text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true"><Settings2 className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl">{x("expert")}</span>
              <span className="block text-sm text-muted-foreground">{x("expertSub")}</span>
            </span>
            <ChevronDown className={cn("size-5 shrink-0 transition-transform", editorOpen && "rotate-180")} aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="border-t p-4">
            <PricingEditor scope="project" value={pricing} onChange={(next) => update((d) => ({ ...d, pricing: next }))} />
          </CollapsibleContent>
        </Collapsible>
      )}
      <p className="flex items-center gap-2 text-xs text-muted-foreground"><ListChecks className="size-4" aria-hidden="true" /> {x("indicative").replace("{d}", PRICE_DATE)}</p>
    </div>
  );
}
