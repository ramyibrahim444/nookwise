import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { ChevronDown, FileSpreadsheet, Lightbulb, Lock, MessageSquare, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProLinks } from "@/components/nook/pro-links";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PdfExportButton } from "@/components/pdf-export-button";
import { ChoicesCard } from "@/components/nook/choices-wizard";
import { BudgetCard } from "@/components/nook/budget-card";
import { AiDock, type DockPrompt } from "@/components/nook/ai-dock";
import { AI_LIVE, type DockActions } from "@/lib/nook-ai";
import { useDock } from "@/lib/nook-dock";
import { planRules } from "@/lib/nook-guide";
import { useChoiceTx } from "@/lib/nook-choice-tx";
import { catalogItem, pick, roomTypeLabel } from "@/lib/nook-catalog";
import { finishLines, provider, surfaceLabel } from "@/lib/nook-brands";
import { BUDGET_SPLIT, DEFAULT_ANSWERS, PLAN, QUESTIONS, answerLabel, budgetOf, computeQty, isSkipped, stepMaterials } from "@/lib/nook-plan";
import { useNook, useT } from "@/lib/nook-store";
import { useUi } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

const mKey = (stepId: string, i: number) => `${stepId}:${i}`;

const PLAN_PROMPTS: DockPrompt[] = [
  { label: ["Explain this step", "اشرح هذه الخطوة"], text: ["Explain the open step for my apartment: what to check, common mistakes, and what to agree with the finishing office or workers.", "اشرح الخطوة المفتوحة لشقتي: ماذا أراجع، الأخطاء الشائعة، وماذا أتفق عليه مع مكتب التشطيب أو الصنايعي."] },
  { label: ["Check my materials", "راجع خاماتي"], text: ["Review the materials for the open step. Is anything missing or too much for my rooms and choices?", "راجع خامات الخطوة المفتوحة. هل ينقص شيء أو هناك زيادة حسب غرفي واختياراتي؟"] },
  { label: ["Fit my budget", "ناسب ميزانيتي"], text: ["Suggest finishing choices that keep my budget reasonable without hurting quality, and set them.", "اقترح اختيارات تشطيب تحافظ على ميزانية معقولة دون التأثير على الجودة، وطبّقها."] },
  { label: ["Is this a defect?", "هل هذا عيب؟"], text: ["Look at the attached site photo. Is there a defect, and how should it be fixed before the next step?", "انظر لصورة الموقع المرفقة. هل يوجد عيب، وكيف يُصلح قبل الخطوة التالية؟"] },
];

const PX = {
  semi: ["Usually done already in a semi-finished flat. Don't assume it's sound: inspect and test it, fix defects or leaks, and list anything to redo in your bill of quantities.", "غالبًا منفذة في الشقة نصف التشطيب. لا تفترض سلامتها: افحصها واختبرها، عالج العيوب أو التسريب، وحدد في المقايسة ما يحتاج إعادة تنفيذ."],
  unit: ["Unit", "الوحدة"],
  furn: ["Furniture, fixtures & appliances", "الأثاث والتجهيزات والأجهزة"],
  furnHint: ["From the items you placed in your rooms.", "من القطع التي أضفتها في غرفك."],
  item: ["Item", "القطعة"],
  count: ["Count", "العدد"],
  rooms: ["Rooms", "الغرف"],
  none: ["No items placed yet — add furniture and fixtures in Rooms & 3D.", "لم تُضف قطع بعد — أضف الأثاث والتجهيزات من الغرف والعرض ثلاثي الأبعاد."],
  choices: ["Choices", "الاختيارات"],
  question: ["Question", "السؤال"],
  answer: ["Answer", "الإجابة"],
  est: ["Quantities are planning estimates from your measurements; confirm with your finishing office or workers before ordering.", "الكميات تقديرات تخطيطية من قياساتك؛ أكّدها مع مكتب التشطيب أو الصنايعي قبل الطلب."],
} as const;

export function PlanStudio({ onConsult }: { onConsult: (topic: string) => void }) {
  const { rooms, done, update, lang, answers } = useNook();
  const t = useT();
  const setUi = useUi((s) => s.set);
  const ctx = useChoiceTx();
  const px = (k: keyof typeof PX) => pick(lang, PX[k]);
  const [open, setOpen] = useState<string | null>(PLAN[0].id);
  const tableRef = useRef<HTMLDivElement>(null);
  const q = useMemo(() => (answers ? computeQty(rooms, answers) : null), [rooms, answers]);

  const all = PLAN.flatMap((s) => s.milestones.map((_, i) => mKey(s.id, i)));
  const doneCount = all.filter((k) => done[k]).length;
  const pct = Math.round((doneCount / all.length) * 100);
  const toggle = (k: string, v: boolean) => update((d) => ({ ...d, done: { ...d.done, [k]: v } }));
  const sep = lang === "ar" ? "، " : ", ";

  const rows = answers && q
    ? PLAN.flatMap((s, si) => stepMaterials(s, answers, q).map(({ m, qty }) => ({
        key: `${s.id}:${m.id}`, step: `${si + 1}. ${pick(lang, s.title)}`, item: pick(lang, m.item), qty, unit: pick(lang, m.unit), basis: pick(lang, m.note), buy: pick(lang, m.buy),
      })))
    : [];

  const furniture = useMemo(() => {
    const map = new Map<string, { count: number; rooms: Set<string> }>();
    for (const r of rooms) for (const it of r.items) {
      const key = `${it.kind}@${it.brand ?? ""}`;
      const e = map.get(key) ?? { count: 0, rooms: new Set<string>() };
      e.count += 1; e.rooms.add(r.name);
      map.set(key, e);
    }
    return [...map.entries()].flatMap(([key, e]) => {
      const [kind, brand] = key.split("@");
      const c = catalogItem(kind);
      const b = provider(brand);
      return c ? [{ kind: key, label: pick(lang, c.label), count: e.count, rooms: [...e.rooms].join(sep), buy: b ? pick(lang, b.name) : pick(lang, c.buy) }] : [];
    });
  }, [rooms, lang, sep]);
  const custom = useNook((st) => st.custom);
  const finishes = useMemo(() => finishLines(rooms, lang, (id) => custom.find((c) => c.id === id)?.name), [rooms, lang, custom]);
  const fmtE = (n: number | null) => (n === null ? "—" : Math.round(n).toLocaleString("en-US"));
  const finLow = finishes.reduce((a, f) => a + (f.low ?? 0), 0), finHigh = finishes.reduce((a, f) => a + (f.high ?? 0), 0);
  const FX = {
    title: ["Finishes & brands", "التشطيبات والماركات"],
    hint: ["Paint, floor and wall tiles you picked in the Rooms window, with quantities (+10% tiles waste) and rough 2026 prices.", "الدهانات والأرضيات وسيراميك الحوائط التي اخترتها في نافذة الغرف، بالكميات (+١٠٪ هالك للبلاط) وأسعار ٢٠٢٦ التقريبية."],
    none: ["No brand finishes picked yet — choose them under Rooms → Surfaces & finishes.", "لم تختر تشطيبات بعد — اخترها من الغرف ← الأسطح والتشطيبات."],
    room: ["Room", "الغرفة"], surface: ["Surface", "السطح"], brand: ["Brand", "الماركة"], product: ["Product", "المنتج"], shade: ["Shade", "اللون"],
    area: ["Area m²", "المساحة م²"], qty: ["Quantity", "الكمية"], cost: ["Rough cost EGP", "التكلفة التقريبية ج.م"], total: ["Total (priced lines)", "الإجمالي (البنود المسعّرة)"],
  } as const;
  const fx = (k: keyof typeof FX) => pick(lang, FX[k]);

  const exportXlsx = () => {
    try {
      const wb = XLSX.utils.book_new();
      if (lang === "ar") wb.Workbook = { Views: [{ RTL: true }] };
      if (answers) {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(QUESTIONS.map((qq) => ({ [px("question")]: pick(lang, qq.q), [px("answer")]: answerLabel(answers, qq.key, lang) }))), px("choices"));
        if (q) {
          const b = budgetOf(q.floor, answers);
          const ar = lang === "ar";
          const budget = [
            { [ar ? "البند" : "Item"]: ar ? "المساحة الصافية م²" : "Net floor area m²", [ar ? "من" : "From"]: Math.round(q.floor * 10) / 10, [ar ? "إلى" : "To"]: Math.round(q.floor * 10) / 10 },
            { [ar ? "البند" : "Item"]: ar ? "سعر المتر (ج.م)" : "Per m² (EGP)", [ar ? "من" : "From"]: b.perM2.low, [ar ? "إلى" : "To"]: b.perM2.high ?? "" },
            { [ar ? "البند" : "Item"]: ar ? "تقدير التشطيب (ج.م)" : "Finishing estimate (EGP)", [ar ? "من" : "From"]: Math.round(b.low), [ar ? "إلى" : "To"]: b.high === null ? "" : Math.round(b.high) },
            { [ar ? "البند" : "Item"]: ar ? "مع احتياطي ١٠–١٥٪" : "With 10–15% contingency", [ar ? "من" : "From"]: Math.round(b.low + b.contLow), [ar ? "إلى" : "To"]: b.high === null ? "" : Math.round(b.high + b.contHigh) },
            ...BUDGET_SPLIT.map((x) => ({ [ar ? "البند" : "Item"]: `${pick(lang, x.label)} (${x.low}–${x.high}%)`, [ar ? "من" : "From"]: Math.round((b.low * x.low) / 100), [ar ? "إلى" : "To"]: b.high === null ? "" : Math.round((b.high * x.high) / 100) })),
          ];
          XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(budget), ar ? "الميزانية" : "Budget");
        }
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.map((r) => ({ [t("plan.step")]: r.step, [t("plan.material")]: r.item, [t("plan.qty")]: r.qty, [px("unit")]: r.unit, [t("plan.basis")]: r.basis, [t("plan.buy")]: r.buy }))), t("plan.sheetMat"));
      }
      if (finishes.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(finishes.map((f) => ({ [fx("room")]: f.room, [fx("surface")]: surfaceLabel(f.surface, lang), [fx("brand")]: f.provider, [fx("product")]: f.product, [fx("shade")]: f.shade, [fx("area")]: f.area, [fx("qty")]: `${f.qty} ${f.unit}`, [fx("cost")]: f.low === null ? "" : `${Math.round(f.low)}–${Math.round(f.high!)}` }))), lang === "ar" ? "التشطيبات والماركات" : "Finishes & brands");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(furniture.map((f) => ({ [px("item")]: f.label, [px("count")]: f.count, [px("rooms")]: f.rooms, [t("plan.buy")]: f.buy }))), lang === "ar" ? "الأثاث والأجهزة" : "Furniture & fixtures");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
        PLAN.flatMap((s, si) => s.milestones.map((m, i) => ({ [t("plan.step")]: `${si + 1}. ${pick(lang, s.title)}`, [t("plan.milestone")]: pick(lang, m), [t("plan.done")]: done[mKey(s.id, i)] ? t("plan.yes") : t("plan.no") }))),
      ), t("plan.sheetMs"));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rooms.map((r) => ({ [t("plan.room")]: r.name, [lang === "ar" ? "النوع" : "Type"]: roomTypeLabel(r.type, lang), [`${t("space.width")} (m)`]: r.width, [`${t("space.length")} (m)`]: r.length, [`${t("space.height")} (m)`]: r.height }))), t("plan.sheetRooms"));
      XLSX.writeFile(wb, lang === "ar" ? "architectly-finishing-plan-ar.xlsx" : "architectly-finishing-plan.xlsx");
    } catch {
      toast.error(t("plan.xlsxErr"));
    }
  };

  return (
    <div className="space-y-8">
      <ChoicesCard />
      {answers && q && <BudgetCard answers={answers} netArea={q.floor} />}

      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-56 flex-1">
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="font-medium">{t("plan.progress")}</span>
            <span className="tabular-nums">{doneCount} {t("plan.of")} {all.length}</span>
          </div>
          <Progress value={pct} aria-label={t("plan.pct", { p: pct })} />
        </div>
        <div className="flex gap-2">
          {answers && <PdfExportButton targetRef={tableRef} fileName={lang === "ar" ? "architectly-finishing-plan-ar.pdf" : "architectly-finishing-plan.pdf"}>{t("plan.pdf")}</PdfExportButton>}
          <Button variant="outline" onClick={exportXlsx}><FileSpreadsheet className="size-4" /> {t("plan.xlsx")}</Button>
        </div>
      </div>

      <ol className="relative space-y-3 before:absolute before:top-4 before:bottom-4 before:start-[1.1rem] before:w-px before:bg-border">
        {PLAN.map((s, si) => {
          const stepDone = s.milestones.every((_, i) => done[mKey(s.id, i)]);
          const skipped = isSkipped(s, answers);
          const isOpen = open === s.id;
          const title = pick(lang, s.title);
          const mats = answers && q ? stepMaterials(s, answers, q) : [];
          return (
            <li key={s.id} className="relative ps-12">
              <span
                className={cn(
                  "absolute top-3 start-0 grid size-9 place-items-center rounded-full border-2 bg-background text-sm font-semibold tabular-nums",
                  stepDone ? "border-green-700 bg-green-700 text-white" : skipped ? "border-dashed" : "border-border",
                )}
                aria-hidden="true"
              >
                {si + 1}
              </span>
              <Collapsible open={isOpen} onOpenChange={(o) => setOpen(o ? s.id : null)} className="rounded-xl border bg-card">
                <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-xl p-4 text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg">{title}</span>
                    <span className="block text-sm text-muted-foreground">{pick(lang, s.summary)}</span>
                  </span>
                  <span className={cn("hidden rounded-full px-2 py-0.5 text-xs font-medium sm:inline", stepDone ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" : "bg-muted")}>
                    {stepDone ? t("plan.done") : `${s.milestones.filter((_, i) => done[mKey(s.id, i)]).length}/${s.milestones.length}`}
                  </span>
                  <ChevronDown className={cn("size-5 shrink-0 transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
                </CollapsibleTrigger>
                <CollapsibleContent className="grid gap-6 border-t p-4 md:grid-cols-2">
                  <div className="space-y-4">
                    {skipped && <p className="rounded-lg border border-dashed p-3 text-sm">{px("semi")}</p>}
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">{t("plan.milestones")}</legend>
                      <ul className="space-y-2">
                        {s.milestones.map((m, i) => {
                          const k = mKey(s.id, i);
                          return (
                            <li key={k} className="flex items-start gap-2">
                              <Checkbox id={k} className="mt-0.5" checked={!!done[k]} onCheckedChange={(v) => toggle(k, v === true)} />
                              <label htmlFor={k} className={cn("text-sm", done[k] && "line-through")}>{pick(lang, m)}</label>
                            </li>
                          );
                        })}
                      </ul>
                    </fieldset>
                    <div className="rounded-lg bg-muted p-3">
                      <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium"><Lightbulb className="size-4" aria-hidden="true" /> {t("plan.tips")}</p>
                      <ul className="list-disc space-y-1 ps-5 text-sm">
                        {s.tips.map((tip) => <li key={tip[0]}>{pick(lang, tip)}</li>)}
                      </ul>
                    </div>
                    <ProLinks step={s.id} title={["Hire for this step", "نفّذ هذه المرحلة مع محترف"]} />
                    <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => { setOpen(s.id); useDock.getState().ask("plan", pick(lang, [`Explain "${s.title[0]}" for my apartment: what to check and what to watch out for.`, `اشرح "${s.title[1]}" لشقتي: ماذا أراجع وما الذي أنتبه له.`])); }}>
                      {AI_LIVE ? <Sparkles className="size-4" /> : <MessageSquare className="size-4" />} {pick(lang, AI_LIVE ? ["Ask AI", "اسأل الذكاء الاصطناعي"] : ["Ask the guide", "اسأل المرشد"])}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onConsult(title)}>
                        <MessageSquare className="size-4" /> {t("plan.ask")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setUi({ studioTab: "concept", guideDraft: t("plan.askAiQ", { s: title }) });
                          document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
                        }}
                      >
                        <Sparkles className="size-4" /> {t("plan.askAi")}
                      </Button>
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium">{t("plan.materials")}</p>
                    {!answers ? (
                      <p className="flex gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {ctx("locked")}</p>
                    ) : mats.length === 0 ? (
                      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">—</p>
                    ) : (
                      <ul className="divide-y rounded-lg border text-sm">
                        {mats.map(({ m, qty }) => (
                          <li key={m.id} className="flex flex-wrap justify-between gap-x-3 px-3 py-2">
                            <span>{pick(lang, m.item)}</span>
                            <span className="font-medium tabular-nums">{qty} {pick(lang, m.unit)}</span>
                            <span className="w-full text-xs text-muted-foreground">{pick(lang, m.note)} · {pick(lang, m.buy)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </li>
          );
        })}
      </ol>

      {answers && q ? (
        <div ref={tableRef} className="space-y-6 rounded-xl border bg-card p-4">
          <BudgetCard answers={answers} netArea={q.floor} />
          <div>
            <h3 className="font-display text-xl">{t("plan.list")}</h3>
            <p className="text-sm text-muted-foreground tabular-nums">
              {t("plan.summary", { r: rooms.length, f: q.floor.toFixed(1), w: q.wall.toFixed(1), p: q.perimeter.toFixed(1) })}
            </p>
            <p className="mb-3 text-xs text-muted-foreground">{px("est")}</p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t("plan.step")}</TableHead>
                    <TableHead scope="col">{t("plan.material")}</TableHead>
                    <TableHead scope="col" className="text-end">{t("plan.qty")}</TableHead>
                    <TableHead scope="col">{t("plan.basis")}</TableHead>
                    <TableHead scope="col">{t("plan.buy")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.key}>
                      <TableCell className="whitespace-nowrap">{r.step}</TableCell>
                      <TableCell>{r.item}</TableCell>
                      <TableCell className="text-end tabular-nums whitespace-nowrap">{r.qty} {r.unit}</TableCell>
                      <TableCell className="text-muted-foreground">{r.basis}</TableCell>
                      <TableCell>{r.buy}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
          <div>
            <h3 className="font-display text-xl">{px("furn")}</h3>
            <p className="mb-3 text-sm text-muted-foreground">{px("furnHint")}</p>
            {furniture.length === 0 ? (
              <p className="text-sm text-muted-foreground">{px("none")}</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{px("item")}</TableHead>
                      <TableHead scope="col" className="text-end">{px("count")}</TableHead>
                      <TableHead scope="col">{px("rooms")}</TableHead>
                      <TableHead scope="col">{t("plan.buy")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {furniture.map((f) => (
                      <TableRow key={f.kind}>
                        <TableCell>{f.label}</TableCell>
                        <TableCell className="text-end tabular-nums">{f.count}</TableCell>
                        <TableCell>{f.rooms}</TableCell>
                        <TableCell>{f.buy}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            <h3 className="mt-6 font-display text-xl">{fx("title")}</h3>
            <p className="mb-3 text-sm text-muted-foreground">{fx("hint")}</p>
            {finishes.length === 0 ? (
              <p className="text-sm text-muted-foreground">{fx("none")}</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{fx("room")}</TableHead>
                      <TableHead scope="col">{fx("surface")}</TableHead>
                      <TableHead scope="col">{fx("brand")}</TableHead>
                      <TableHead scope="col">{fx("product")}</TableHead>
                      <TableHead scope="col">{fx("shade")}</TableHead>
                      <TableHead scope="col" className="text-end">{fx("area")}</TableHead>
                      <TableHead scope="col" className="text-end">{fx("qty")}</TableHead>
                      <TableHead scope="col" className="text-end">{fx("cost")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {finishes.map((f, i) => (
                      <TableRow key={`${f.room}-${f.surface}-${i}`}>
                        <TableCell>{f.room}</TableCell>
                        <TableCell>{surfaceLabel(f.surface, lang)}</TableCell>
                        <TableCell>{f.provider}</TableCell>
                        <TableCell>{f.product}</TableCell>
                        <TableCell>{f.shade}</TableCell>
                        <TableCell className="text-end tabular-nums">{f.area}</TableCell>
                        <TableCell className="text-end tabular-nums">{f.qty} {f.unit}</TableCell>
                        <TableCell className="text-end tabular-nums">{f.low === null ? "—" : `${fmtE(f.low)}–${fmtE(f.high)}`}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={7} className="font-medium">{fx("total")}</TableCell>
                      <TableCell className="text-end font-medium tabular-nums">{fmtE(finLow)}–{fmtE(finHigh)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="flex gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {ctx("locked")}</p>
      )}
      <AiDock
        section="plan"
        title={["Finishing plan", "خطة التشطيب"]}
        subject={(() => { const st = PLAN.find((x) => x.id === open); return st ? pick(lang, st.title) : pick(lang, ["Whole plan", "الخطة كاملة"]); })()}
        prompts={PLAN_PROMPTS}
        context={() => {
          const st = PLAN.find((x) => x.id === open);
          return {
            window: "plan",
            openStep: st && {
              id: st.id, title: st.title[0], summary: st.summary[0],
              milestones: st.milestones.map((m, i) => ({ text: m[0], done: !!done[mKey(st.id, i)] })),
              materials: answers && q ? stepMaterials(st, answers, q).map(({ m, qty }) => `${m.item[0]}: ${qty} ${m.unit[0]}`) : "questionnaire not answered yet",
            },
            progress: `${pct}%`,
            choices: answers,
            netAreaM2: +rooms.reduce((a, r) => a + r.width * r.length, 0).toFixed(1),
            rooms: rooms.map((r) => ({ name: r.name, type: r.type, width: r.width, length: r.length, items: r.items.map((i) => i.kind) })),
          };
        }}
        apply={(a: DockActions) => {
          if (!a.answers) return null;
          const before = answers;
          update((d) => ({ ...d, answers: { ...(d.answers ?? DEFAULT_ANSWERS), ...a.answers } }));
          return () => update((d) => ({ ...d, answers: before }));
        }}
        rules={(m) => planRules(m, PLAN.find((x) => x.id === open), answers ?? DEFAULT_ANSWERS, q ?? computeQty(rooms, DEFAULT_ANSWERS), rooms.reduce((a, r) => a + r.width * r.length, 0), lang)}
      />
    </div>
  );
}
