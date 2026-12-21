import { useMemo, useRef, useState, type ReactNode } from "react";
import { FileSpreadsheet, FileText, Footprints, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PdfExportButton } from "@/components/pdf-export-button";
import { PlanSvg } from "@/components/nook/plan-svg";
import { pick, roomTypeLabel, type Bi } from "@/lib/nook-catalog";
import { useLang, useNook } from "@/lib/nook-store";
import { useMarket } from "@/lib/market-store";
import { buildEstimate, fmtEGP, fmtQty, linesByCategory, type Estimate, type EstimateLine } from "@/lib/estimate";
import { exportEstimateXlsx } from "@/lib/estimate-xlsx";
import { resolvePricing } from "@/lib/pricing-config";
import { renderShots, type FloorShots } from "@/lib/fp-shots";
import { levelOfRoom } from "@/lib/fp-rooms";
import { floorName, UNIT_TYPES } from "@/lib/nook-units";
import { answerLabel, QUESTIONS } from "@/lib/nook-plan";
import { ROOM_TONE } from "@/lib/fp-library";
import { goStep } from "@/lib/nook-ui";

const T = {
  title: ["Your report & files", "التقرير والملفات"], sub: ["Everything about your home in one place: print it, send it to finishing offices, or edit the numbers yourself.", "كل حاجة عن وحدتك في مكان واحد: اطبعها، ابعتها لمكاتب التشطيب، أو عدّل الأرقام بنفسك."],
  pdf: ["PDF report", "تقرير PDF"], pdfD: ["Summary, your floor plan, 3D pictures of your own home and the priced purchase list.", "ملخص، والمسقط بتاعك، وصور ثلاثية الأبعاد لوحدتك نفسها، وقائمة المشتريات بالأسعار."],
  make: ["Prepare the report", "جهّز التقرير"], remake: ["Refresh pictures", "حدّث الصور"], making: ["Drawing your home…", "بنرسم وحدتك…"], download: ["Download PDF", "حمّل PDF"],
  xlsx: ["Excel workbook (editable)", "ملف Excel (قابل للتعديل)"], xlsxD: ["Every line with formulas for the totals, so you can change prices and quantities.", "كل بند بمعادلات للإجماليات، تقدر تغيّر الأسعار والكميات."], xlsxGo: ["Download Excel", "حمّل Excel"],
  video: ["Walk-through video", "فيديو الجولة"], videoD: ["Record a tour of your home from the 3D step and download it.", "سجّل جولة في وحدتك من خطوة ثلاثي الأبعاد وحمّلها."], videoGo: ["Open the walk-through", "افتح الجولة"],
  preview: ["Report preview", "معاينة التقرير"],
  cover: ["Finishing report", "تقرير التشطيب"], prepared: ["Prepared with Architectly", "اتعمل على اركيتكتلي"],
  total: ["Estimated total", "الإجمالي التقديري"], perM2: ["per m² of floor", "للمتر المربع"], area: ["Net floor area", "المساحة الصافية"], rooms: ["Spaces", "المساحات"], floors: ["Floors", "الأدوار"], level: ["Finishing level", "مستوى التشطيب"],
  budget: ["Your budget", "ميزانيتك"], cats: ["Cost by category", "التكلفة حسب البند"], phases: ["Logistics & hidden costs by phase", "اللوازم والنقل والتطليع والتشوين حسب المرحلة"],
  plan: ["Floor plan", "المسقط الأفقي"], pics: ["Your home in 3D", "وحدتك ثلاثي الأبعاد"], list: ["Purchase list", "قائمة المشتريات"], listCont: ["Purchase list (continued)", "قائمة المشتريات (تابع)"],
  quote: ["Chosen finishes & brands", "الخامات والماركات المختارة"], furniture: ["Furniture & appliances", "الأثاث والأجهزة"], answers: ["Your choices", "اختياراتك"],
  item: ["Item", "البند"], qty: ["Qty", "الكمية"], unit: ["Unit", "الوحدة"], price: ["Unit price", "سعر الوحدة"], sum: ["Total", "الإجمالي"], labour: ["Labour", "مصنعيات"], materials: ["Materials", "خامات"],
  note: ["Indicative prices in EGP; confirm with suppliers before buying. Quantities include waste and are rounded to whole boxes, bags and coils.", "أسعار استرشادية بالجنيه؛ أكّدها مع الموردين قبل الشراء. الكميات شاملة الهالك ومقرّبة لعلب وشكاير ولفّات كاملة."],
  page: ["Page", "صفحة"], noShots: ["3D pictures couldn't be drawn in this browser.", "مقدرناش نرسم صور ثلاثي الأبعاد في المتصفح ده."],
} satisfies Record<string, Bi>;

// A4 portrait with 24 pt margins: each report page is exactly one PDF page.
const PAGE_W = 760;
const PAGE_H = Math.floor((PAGE_W * (842 - 48)) / (595 - 48));
const ROWS = 30;

/** Step 6: the PDF report (with the owner's own plan and 3D pictures), the editable Excel and the video. */
export function ReportView() {
  const lang = useLang();
  const tx = (k: keyof typeof T) => pick(lang, T[k]);
  const { rooms, plans, answers, mode, pricing, wall, floor, accent, unitType } = useNook();
  const site = useMarket((s) => s.settings.pricing);
  const estimate = useMemo(() => buildEstimate({ rooms, plans, answers, mode, pricing: resolvePricing(site, mode === "expert" ? pricing : undefined) }), [rooms, plans, answers, mode, pricing, site]);
  const [shots, setShots] = useState<FloorShots[] | null>(null);
  const [busy, setBusy] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const tileHeight = answers ? (answers.bathWalls === "full" ? null : answers.bathTileH ?? 1.2) : null;

  const prepare = async () => {
    setBusy(true);
    try {
      const s = await renderShots({ rooms, plans: plans ?? {}, wall, floor, accent, floorStyle: answers?.dryFloor, tileHeight });
      setShots(s);
      if (!s.length) toast.message(tx("noShots"));
    } catch {
      setShots([]);
      toast.error(tx("noShots"));
    } finally {
      setBusy(false);
    }
  };
  const excel = () => {
    try {
      exportEstimateXlsx(estimate, { lang, rooms, answers, projectName: unitType ? pick(lang, UNIT_TYPES.find((u) => u.id === unitType)?.label ?? ["Home", "وحدة"]) : undefined });
    } catch {
      toast.error(pick(lang, ["Couldn't create the Excel file in this browser.", "مقدرناش نعمل ملف Excel في المتصفح ده."]));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl">{tx("title")}</h2>
        <p className="text-sm text-muted-foreground">{tx("sub")}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Card icon={<FileText className="size-5" />} title={tx("pdf")} body={tx("pdfD")}>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void prepare()} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : shots ? <RefreshCw className="size-4" /> : <FileText className="size-4" />} {busy ? tx("making") : shots ? tx("remake") : tx("make")}</Button>
            {shots && <PdfExportButton targetRef={reportRef} fileName={lang === "ar" ? "architectly-report-ar.pdf" : "architectly-report.pdf"} options={{ paperSize: "a4", orientation: "portrait", marginPoints: 24, scale: 2 }}>{tx("download")}</PdfExportButton>}
          </div>
        </Card>
        <Card icon={<FileSpreadsheet className="size-5" />} title={tx("xlsx")} body={tx("xlsxD")}>
          <Button size="sm" variant="outline" onClick={excel}><FileSpreadsheet className="size-4" /> {tx("xlsxGo")}</Button>
        </Card>
        <Card icon={<Footprints className="size-5" />} title={tx("video")} body={tx("videoD")}>
          <Button size="sm" variant="outline" onClick={() => goStep("design", null)}><Footprints className="size-4" /> {tx("videoGo")}</Button>
        </Card>
      </div>
      {shots && (
        <section aria-label={tx("preview")} className="space-y-2">
          <h3 className="font-medium">{tx("preview")}</h3>
          <div className="overflow-x-auto rounded-xl border bg-muted/40 p-3">
            <div ref={reportRef} dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} className="nk-report mx-auto" style={{ width: PAGE_W }}>
              <Report estimate={estimate} shots={shots} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Card({ icon, title, body, children }: { icon: ReactNode; title: string; body: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">{icon}</span>
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{body}</p>
      <div className="mt-auto pt-1">{children}</div>
    </div>
  );
}

function Page({ n, total, children }: { n: number; total: number; children: ReactNode }) {
  const lang = useLang();
  return (
    <div className="relative overflow-hidden border-b border-dashed border-[#d6d3d1] bg-white text-[#1c1917] break-after-page" style={{ width: PAGE_W, height: PAGE_H, padding: 36 }}>
      {children}
      <div className="absolute inset-x-9 bottom-4 flex items-center justify-between border-t pt-1 text-[10px] text-[#78716c]">
        <span>Architectly · اركيتكتلي</span>
        <span>{pick(lang, T.page)} {n} / {total}</span>
      </div>
    </div>
  );
}

function Report({ estimate: e, shots }: { estimate: Estimate; shots: FloorShots[] }) {
  const lang = useLang();
  const tx = (k: keyof typeof T) => pick(lang, T[k]);
  const { rooms, plans, unitType, answers } = useNook();
  const money = (n: number) => fmtEGP(n, lang);
  const levels = [...new Set(rooms.map(levelOfRoom))].sort((a, b) => a - b);
  const groups = linesByCategory(e, "material");
  const labourBy = linesByCategory(e, "labour").map((g) => ({ id: g.id, label: g.label, total: g.lines.reduce((s, l) => s + l.total, 0) }));
  // Purchase-list rows: a heading per category, then its lines, then its labour as one line.
  type Row = { kind: "head"; label: Bi; total: number } | { kind: "line"; l: EstimateLine } | { kind: "labour"; total: number };
  const rows: Row[] = groups.flatMap((g) => {
    const cat = e.categories.find((c) => c.id === g.id);
    const lab = labourBy.find((x) => x.id === g.id);
    return [{ kind: "head" as const, label: g.label, total: cat?.total ?? 0 }, ...g.lines.map((l) => ({ kind: "line" as const, l })), ...(lab && lab.total > 0 ? [{ kind: "labour" as const, total: lab.total }] : [])];
  });
  const listPages: Row[][] = [];
  // Up to ROWS rows a page; a category heading never sits alone at the foot of a page.
  for (let i = 0; i < rows.length;) {
    let end = Math.min(rows.length, i + ROWS);
    while (end < rows.length && end - i > 2 && rows[end - 1].kind === "head") end--;
    listPages.push(rows.slice(i, end));
    i = end;
  }
  const planPages = levels.filter((L) => plans?.[String(L)]?.nodes.length);
  const shotPages = shots.length ? 1 : 0;
  const total = 1 + planPages.length + shotPages + listPages.length + 1;
  let n = 0;
  const title = unitType ? pick(lang, UNIT_TYPES.find((u) => u.id === unitType)?.label ?? ["Home", "وحدة"]) : pick(lang, ["Your home", "وحدتك"]);
  const date = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "long" }).format(new Date());
  const max = Math.max(1, ...e.categories.map((c) => c.total));
  const levelQ = QUESTIONS.find((q) => q.key === "level");

  return (
    <>
      {/* 1 · Summary */}
      <Page n={++n} total={total}>
        <p className="text-xs font-semibold tracking-[0.2em] text-[#c2410c] uppercase">{tx("cover")}</p>
        <h1 className="mt-1 font-display text-3xl">{title}</h1>
        <p className="text-xs text-[#78716c]">{date} · {tx("prepared")}</p>
        <div className="mt-4 grid grid-cols-[1.4fr_1fr] gap-4">
          <div className="rounded-xl bg-[#1c1917] p-4 text-white">
            <p className="text-xs text-white/70">{tx("total")}</p>
            <p className="font-display text-3xl tabular-nums">{money(e.totals.grand)}</p>
            <p className="text-xs text-white/70 tabular-nums">{money(e.perM2)} {tx("perM2")}</p>
            {e.budget && <p className="mt-2 text-xs">{tx("budget")}: <span className="tabular-nums">{money(e.budget.amount)}</span> · {e.budget.status === "over" ? pick(lang, ["over by", "أعلى بـ"]) : pick(lang, ["within by", "أقل بـ"])} <span className="tabular-nums">{money(Math.abs(e.budget.diff))}</span></p>}
          </div>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border p-2"><dt className="text-[#78716c]">{tx("area")}</dt><dd className="text-base font-semibold tabular-nums">{e.floorArea.toFixed(1)} {pick(lang, ["m²", "م²"])}</dd></div>
            <div className="rounded-lg border p-2"><dt className="text-[#78716c]">{tx("rooms")}</dt><dd className="text-base font-semibold tabular-nums">{rooms.length}</dd></div>
            <div className="rounded-lg border p-2"><dt className="text-[#78716c]">{tx("floors")}</dt><dd className="text-base font-semibold tabular-nums">{levels.length}</dd></div>
            <div className="rounded-lg border p-2"><dt className="text-[#78716c]">{tx("level")}</dt><dd className="text-sm font-semibold">{levelQ ? answerLabel(e.answers, "level", lang) : e.level}</dd></div>
          </dl>
        </div>
        <h2 className="mt-5 mb-2 text-sm font-semibold">{tx("cats")}</h2>
        <table className="w-full text-xs">
          <tbody>
            {e.categories.filter((c) => c.total > 0).map((c) => (
              <tr key={c.id} className="border-b">
                <td className="py-1.5 pe-2">{pick(lang, c.label)}</td>
                <td className="w-[40%] py-1.5"><div className="h-2 rounded-full bg-[#f5f5f4]"><div className="h-2 rounded-full" style={{ width: `${(c.total / max) * 100}%`, background: c.id === "hidden" ? "#a8a29e" : "#c2410c" }} /></div></td>
                <td className="py-1.5 ps-2 text-end font-medium tabular-nums">{money(c.total)}</td>
              </tr>
            ))}
            <tr><td className="pt-2 font-semibold">{tx("sum")}</td><td /><td className="pt-2 text-end font-semibold tabular-nums">{money(e.totals.grand)}</td></tr>
          </tbody>
        </table>
        <h2 className="mt-5 mb-1 text-sm font-semibold">{tx("phases")} · {(e.hidden.pct * 100).toFixed(0)}%</h2>
        <table className="w-full text-xs">
          <tbody>
            {e.hidden.perPhase.map((p) => <tr key={p.id} className="border-b"><td className="py-1">{pick(lang, p.label)}</td><td className="py-1 text-end tabular-nums">{money(p.hidden)}</td></tr>)}
          </tbody>
        </table>
        <h2 className="mt-5 mb-1 text-sm font-semibold">{tx("answers")}</h2>
        <p className="text-[11px] leading-relaxed text-[#57534e]">{QUESTIONS.filter((q) => q.options.length).map((q) => `${pick(lang, q.q).replace(/\?$|؟$/, "")}: ${answerLabel(e.answers, q.key, lang)}`).join(" · ")}</p>
        {!answers && <p className="mt-1 text-[10px] text-[#78716c]">{pick(lang, ["Recommended answers — change them in the Estimate step to tailor the prices.", "إجابات مقترحة — غيّرها في خطوة المقايسة عشان الأسعار تبقى مظبوطة عليك."])}</p>}
        <p className="mt-3 text-[10px] text-[#78716c]">{tx("note")}</p>
      </Page>

      {/* 2 · Floor plans */}
      {planPages.map((L) => (
        <Page key={`p${L}`} n={++n} total={total}>
          <h2 className="font-display text-2xl">{tx("plan")}{levels.length > 1 ? ` · ${floorName(L, rooms, lang)}` : ""}</h2>
          <PlanSvg plan={plans![String(L)]} rooms={rooms.filter((r) => levelOfRoom(r) === L)} className="mt-3 h-[760px] w-full" label={tx("plan")} unit={pick(lang, ["m²", "م²"])} />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
            {[...new Set(rooms.filter((r) => levelOfRoom(r) === L).map((r) => r.type))].map((t) => <li key={t} className="flex items-center gap-1"><span className="size-2.5 rounded-sm" style={{ background: ROOM_TONE[t] }} />{roomTypeLabel(t, lang)}</li>)}
          </ul>
        </Page>
      ))}

      {/* 3 · Pictures */}
      {shotPages > 0 && (
        <Page n={++n} total={total}>
          <h2 className="font-display text-2xl">{tx("pics")}</h2>
          <div className="mt-3 space-y-3">
            {shots.slice(0, 2).map((s) => s.overview && <img key={s.level} src={s.overview} alt={floorName(s.level, rooms, lang)} className={shots.length > 1 ? "h-[260px] w-full rounded-lg object-cover" : "h-[400px] w-full rounded-lg object-cover"} />)}
            <div className="grid grid-cols-2 gap-3">
              {shots.flatMap((s) => s.rooms).slice(0, shots.length > 1 ? 2 : 4).map((r) => (
                <figure key={r.id}><img src={r.src} alt={r.name} className="h-[190px] w-full rounded-lg object-cover" /><figcaption className="mt-1 text-[11px] text-[#57534e]">{r.name}</figcaption></figure>
              ))}
            </div>
          </div>
        </Page>
      )}

      {/* 4 · Purchase list */}
      {listPages.map((pg, i) => (
        <Page key={`l${i}`} n={++n} total={total}>
          <h2 className="font-display text-2xl">{i ? tx("listCont") : tx("list")}</h2>
          <table className="mt-2 w-full text-[11px]">
            <thead><tr className="border-b-2 text-start text-[#78716c]"><th className="py-1 text-start font-medium">{tx("item")}</th><th className="py-1 text-end font-medium">{tx("qty")}</th><th className="py-1 ps-2 text-start font-medium">{tx("unit")}</th><th className="py-1 text-end font-medium">{tx("price")}</th><th className="py-1 text-end font-medium">{tx("sum")}</th></tr></thead>
            <tbody>
              {pg.map((r, k) => r.kind === "head" ? (
                <tr key={k} className="bg-[#f5f5f4]"><td colSpan={4} className="py-1 font-semibold">{pick(lang, r.label)}</td><td className="py-1 text-end font-semibold tabular-nums">{money(r.total)}</td></tr>
              ) : r.kind === "labour" ? (
                <tr key={k} className="border-b text-[#57534e]"><td className="py-1 ps-3 italic" colSpan={4}>{tx("labour")}</td><td className="py-1 text-end tabular-nums">{money(r.total)}</td></tr>
              ) : (
                <tr key={k} className="border-b">
                  <td className="py-1 ps-3">{pick(lang, r.l.item)}{r.l.brand ? <span className="text-[#78716c]"> · {pick(lang, r.l.brand)}</span> : null}</td>
                  <td className="py-1 text-end tabular-nums">{r.l.pack ? `${r.l.pack.count}` : fmtQty(r.l.buyQty, lang)}</td>
                  <td className="py-1 ps-2">{r.l.pack ? pick(lang, r.l.pack.unit) : pick(lang, r.l.unit)}</td>
                  <td className="py-1 text-end tabular-nums">{fmtEGP(r.l.pack ? r.l.total / Math.max(1, r.l.pack.count) : r.l.unitPrice, lang, false)}</td>
                  <td className="py-1 text-end tabular-nums">{fmtEGP(r.l.total, lang, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Page>
      ))}

      {/* 5 · Chosen finishes, furniture */}
      <Page n={++n} total={total}>
        <h2 className="font-display text-2xl">{tx("quote")}</h2>
        <table className="mt-2 w-full text-[11px]">
          <tbody>
            {e.finishes.slice(0, 22).map((q) => (
              <tr key={q.id} className="border-b"><td className="py-1">{pick(lang, q.group)}</td><td className="py-1">{pick(lang, q.item)}{q.brand ? ` · ${pick(lang, q.brand)}` : ""}</td><td className="py-1 text-end tabular-nums">{fmtQty(q.qty, lang)} {pick(lang, q.unit)}</td><td className="py-1 text-end tabular-nums">{fmtEGP(q.total, lang, false)}</td></tr>
            ))}
          </tbody>
        </table>
        <h2 className="mt-5 font-display text-xl">{tx("furniture")}</h2>
        <table className="mt-2 w-full text-[11px]">
          <tbody>
            {e.furniture.slice(0, 18).map((f) => (
              <tr key={f.id} className="border-b"><td className="py-1">{pick(lang, f.label)}{f.brand ? ` · ${pick(lang, f.brand)}` : ""}</td><td className="py-1 text-end tabular-nums">× {f.count}</td><td className="py-1 text-end tabular-nums">{f.total ? fmtEGP(f.total, lang, false) : "—"}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-[10px] text-[#78716c]">{tx("note")}</p>
      </Page>
    </>
  );
}
