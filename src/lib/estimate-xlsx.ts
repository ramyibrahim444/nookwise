// Excel export of the estimate: an editable workbook where quantities, waste,
// prices and the hidden-cost percentage are plain cells and every total is a
// formula (with its computed value, so it shows before Excel recalculates).
import * as XLSX from "xlsx";
import { pick, roomTypeLabel, type Bi } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import { QUESTIONS, answerLabel, type Answers } from "@/lib/nook-plan";
import {
  COST_CATEGORIES, DOOR_PROFILES, LABOUR, PHASES, PRICE_BOOK, PRICE_DATE, WASTE_LABEL, WINDOW_PROFILES, discountPct, labourFactor,
  type FinishLevel, type WasteKey,
} from "@/lib/pricing-config";
import type { Estimate } from "@/lib/estimate";

export interface EstimateXlsxOptions {
  lang: "en" | "ar"; rooms: Room[]; answers: Answers | null; projectName?: string;
  /** Optional finishing-steps checklist, added as its own sheet (the plan page passes it). */
  checklist?: { step: string; milestone: string; done: boolean }[];
  /** Optional per-step material list (unpriced) from the plan. */
  stepMaterials?: { step: string; item: string; qty: number; unit: string; basis: string; buy: string }[];
}

type Cell = XLSX.CellObject;
type In = Cell | string | number | null | undefined;

const MONEY = "#,##0";
const QTY = "#,##0.00";
const PCT = "0.0%";

const S = (v: string): Cell => ({ t: "s", v });
const N = (v: number, z = QTY): Cell => ({ t: "n", v: Number.isFinite(v) ? v : 0, z });
const F = (f: string, v: number, z = MONEY): Cell => ({ t: "n", f, v: Number.isFinite(v) ? v : 0, z });
const r2 = (n: number) => Math.round(n * 100) / 100;

function sheetOf(rows: In[][], widths: number[]): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  let maxC = 0;
  rows.forEach((row, r) => row.forEach((v, c) => {
    if (v === null || v === undefined || v === "") return;
    ws[XLSX.utils.encode_cell({ r, c })] = typeof v === "string" ? S(v) : typeof v === "number" ? N(v) : v;
    maxC = Math.max(maxC, c);
  }));
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, rows.length - 1), c: Math.max(maxC, widths.length - 1) } });
  ws["!cols"] = widths.map((wch) => ({ wch }));
  return ws;
}

const quote = (name: string) => `'${name.replace(/'/g, "''")}'`;

/** The workbook (exported for tests); `exportEstimateXlsx` downloads it. */
export function buildEstimateWorkbook(e: Estimate, opts: EstimateXlsxOptions): XLSX.WorkBook {
  const { lang } = opts;
  const L = (b: Bi) => pick(lang, b);
  const T = (en: string, ar: string) => (lang === "ar" ? ar : en);
  const names = {
    sum: T("Summary", "الملخص"), pl: T("Purchase list", "قائمة المشتريات"), hid: T("Hidden costs by phase", "المصاريف الخفية حسب المرحلة"),
    fin: T("Finishes & brands", "الخامات والماركات"), furn: T("Furniture & appliances", "الأثاث والأجهزة"), rooms: T("Rooms", "الغرف"),
    ans: T("Answers", "الإجابات"), con: T("Constants", "الثوابت"),
  };
  const MAT = T("Material", "خامات"), LAB = T("Labour", "مصنعية");
  const catLabel = (id: string) => L(COST_CATEGORIES.find((c) => c.id === id)!.label);
  const phaseLabel = (id: string) => L(PHASES.find((p) => p.id === id)!.label);
  const levelName: Record<FinishLevel, string> = { economy: T("Economy", "اقتصادي"), lux: T("Lux", "لوكس"), super: T("Super lux", "سوبر لوكس"), ultra: T("Ultra lux", "ألترا لوكس") };
  const wb = XLSX.utils.book_new();
  if (lang === "ar") wb.Workbook = { Views: [{ RTL: true }] };
  const note = T(`Indicative Egyptian prices (${PRICE_DATE}) for planning — not a quote. Edit any quantity, waste %, price or the hidden-cost % and the totals update.`,
    `أسعار استرشادية للسوق المصري (${PRICE_DATE}) للتخطيط — مش عرض سعر. عدّل أي كمية أو نسبة هالك أو سعر أو نسبة المصاريف الخفية والإجماليات هتتحدث.`);

  // ---------- Purchase list ----------
  const PL = quote(names.pl);
  const plRows: In[][] = [
    [T("Purchase list & workmanship", "قائمة المشتريات والمصنعيات")], [note], [],
    [T("Category", "البند"), T("Phase", "المرحلة"), T("Type", "النوع"), T("Item", "الصنف"), T("Rooms", "الغرف"), T("Net qty", "الكمية الصافية"), T("Unit", "الوحدة"),
      T("Waste %", "نسبة الهالك"), T("Gross qty", "الكمية بالهالك"), T("Pack size", "حجم العبوة"), T("Packs", "عدد العبوات"), T("Qty to buy", "الكمية المطلوب شراؤها"),
      T("Pack", "العبوة"), T("Unit price (EGP)", "سعر الوحدة (ج.م)"), T("Total (EGP)", "الإجمالي (ج.م)"), T("Where to buy", "مكان الشراء"), T("Supplier discount %", "خصم المورد ٪"), T("Possible saving", "التوفير المحتمل"), T("Note", "ملاحظة")],
  ];
  const plTotalCells: string[] = [];
  let plSum = 0, plSave = 0;
  for (const c of COST_CATEGORIES) {
    if (c.id === "hidden") continue;
    const ls = e.lines.filter((l) => l.category === c.id);
    if (!ls.length) continue;
    plRows.push([null, null, null, catLabel(c.id)]);
    const first = plRows.length + 1;
    let catSum = 0;
    for (const l of ls) {
      const r = plRows.length + 1;
      const packSize = l.pack ? l.pack.size : 0;
      const gross = l.net * (1 + l.waste);
      const packs = packSize > 0 ? Math.ceil(gross / packSize - 1e-6) : 0;
      const buy = packSize > 0 ? packs * packSize : gross;
      const total = buy * l.unitPrice;
      const pct = l.discount ? l.discount.pct / 100 : 0;
      catSum += total; plSum += total; plSave += total * pct;
      plRows.push([
        catLabel(l.category), phaseLabel(l.phase), l.kind === "material" ? MAT : LAB,
        [L(l.item), l.brand ? ` — ${L(l.brand)}` : ""].join(""), l.rooms.join(lang === "ar" ? "، " : ", "),
        N(l.net), L(l.unit), N(l.waste, "0%"), F(`F${r}*(1+H${r})`, r2(gross), QTY),
        packSize > 0 ? N(packSize) : null, packSize > 0 ? F(`ROUNDUP(I${r}/J${r}-0.000001,0)`, packs, "0") : null,
        F(`IF(J${r}>0,K${r}*J${r},I${r})`, r2(buy), QTY), l.pack ? L(l.pack.unit) : null,
        N(l.unitPrice), F(`L${r}*N${r}`, Math.round(total)), l.supplier ? L(l.supplier) : null,
        pct ? N(pct, "0%") : null, pct ? F(`O${r}*Q${r}`, Math.round(total * pct)) : null,
        [l.note ? L(l.note) : "", l.discount ? T(`Go to ${l.discount.supplier}: ${l.discount.pct}% off`, `روح لـ${l.discount.supplier}: خصم ${l.discount.pct}٪`) : ""].filter(Boolean).join(" · ") || null,
      ]);
    }
    const last = plRows.length;
    const r = plRows.length + 1;
    plRows.push([null, null, null, `${T("Subtotal", "إجمالي")} — ${catLabel(c.id)}`, null, null, null, null, null, null, null, null, null, null, F(`SUM(O${first}:O${last})`, Math.round(catSum))]);
    plTotalCells.push(`O${r}`);
    plRows.push([]);
  }
  const plTotalRow = plRows.length + 1;
  plRows.push([null, null, null, T("Total before hidden costs", "الإجمالي قبل المصاريف الخفية"), null, null, null, null, null, null, null, null, null, null,
    F(plTotalCells.length ? plTotalCells.join("+") : "0", Math.round(plSum)), null, null, F(`SUM(R5:R${plTotalRow - 1})`, Math.round(plSave))]);
  const plWs = sheetOf(plRows, [24, 26, 10, 46, 26, 11, 10, 9, 11, 10, 9, 12, 16, 13, 14, 28, 10, 12, 50]);

  // ---------- Furniture ----------
  const FU = quote(names.furn);
  const fuRows: In[][] = [
    [T("Furniture & appliances", "الأثاث والأجهزة")],
    [T("Items placed in your rooms, priced from the catalogue (your brand or product when picked, otherwise a typical product for your level). Not part of the finishing total.", "القطع اللي حطيتها في غرفك، متسعّرة من الكتالوج (الماركة أو المنتج اللي اخترته، وإلا منتج متوسط لمستواك). مش داخلة في إجمالي التشطيب.")], [],
    [T("Item", "القطعة"), T("Brand", "الماركة"), T("Product", "المنتج"), T("Rooms", "الغرف"), T("Count", "العدد"), T("Low (each)", "أقل سعر (للقطعة)"), T("High (each)", "أعلى سعر (للقطعة)"), T("Estimate (each)", "التقدير (للقطعة)"), T("Total", "الإجمالي")],
  ];
  let fuSum = 0;
  for (const f of e.furniture) {
    const r = fuRows.length + 1;
    const each = f.unitPrice ?? 0;
    fuSum += each * f.count;
    fuRows.push([L(f.label), f.brand ? L(f.brand) : null, f.product ? L(f.product) : null, f.rooms.join(lang === "ar" ? "، " : ", "), N(f.count, "0"),
      f.low === null ? null : N(f.low, MONEY), f.high === null ? null : N(f.high, MONEY), f.unitPrice === null ? T("Ask the store", "اسأل المعرض") : N(each, MONEY), F(`E${r}*H${r}`, Math.round(each * f.count))]);
  }
  const fuTotalRow = fuRows.length + 1;
  fuRows.push([T("Total", "الإجمالي"), null, null, null, null, null, null, null, F(fuRows.length > 4 ? `SUM(I5:I${fuTotalRow - 1})` : "0", Math.round(fuSum))]);
  const fuWs = sheetOf(fuRows, [30, 20, 36, 30, 8, 14, 14, 14, 14]);

  // ---------- Summary ----------
  const SU = quote(names.sum);
  const area = e.floorArea;
  const suRows: In[][] = [
    [T("Preliminary estimate", "مقايسة مبدئية")],
    [T("How much will finishing cost, roughly?", "عايز تعرف هتدفع كام تقريباً؟")],
    [note],
    [T("Project", "المشروع"), opts.projectName ?? "Architectly"],
    [T("Finishing level", "مستوى التشطيب"), levelName[e.level]],
    [T("Starting point", "حالة الشقة"), answerLabel(e.answers, "state", lang)],
    [T("Net floor area (m²)", "المساحة الصافية (م²)"), N(r2(area))],
    [],
    [T("Category", "البند"), T("Materials", "خامات"), T("Labour", "مصنعيات"), T("Total", "الإجمالي"), T("Share", "النسبة")],
  ];
  const catStart = suRows.length + 1;
  const cats = e.categories.filter((c) => c.id !== "hidden");
  const grandRow = catStart + cats.length + 2;
  for (const c of cats) {
    const r = suRows.length + 1;
    suRows.push([catLabel(c.id),
      F(`SUMIFS(${PL}!O:O,${PL}!A:A,A${r},${PL}!C:C,"${MAT}")`, c.materials), F(`SUMIFS(${PL}!O:O,${PL}!A:A,A${r},${PL}!C:C,"${LAB}")`, c.labour),
      F(`B${r}+C${r}`, c.total), F(`IF($D$${grandRow}>0,D${r}/$D$${grandRow},0)`, e.totals.grand ? c.total / e.totals.grand : 0, PCT)]);
  }
  const subRow = suRows.length + 1;
  suRows.push([T("Subtotal", "الإجمالي قبل المصاريف الخفية"), F(`SUM(B${catStart}:B${subRow - 1})`, e.totals.materials), F(`SUM(C${catStart}:C${subRow - 1})`, e.totals.labour), F(`SUM(D${catStart}:D${subRow - 1})`, e.totals.subtotal)]);
  const hidRow = suRows.length + 1;
  suRows.push([`${catLabel("hidden")} (%)`, N(e.hidden.pct, PCT), null, F(`D${subRow}*B${hidRow}`, e.totals.hidden), F(`IF($D$${grandRow}>0,D${hidRow}/$D$${grandRow},0)`, e.totals.grand ? e.totals.hidden / e.totals.grand : 0, PCT)]);
  suRows.push([T("Grand total (finishing)", "الإجمالي الكلي (التشطيب)"), null, null, F(`D${subRow}+D${hidRow}`, e.totals.grand), F(`IF(D${grandRow}>0,1,0)`, 1, PCT)]);
  suRows.push([T("Per m² of net floor area", "للمتر المربع الصافي"), null, null, F(`IF(B7>0,D${grandRow}/B7,0)`, e.perM2)]);
  suRows.push([T("Typical range per m² for this level", "النطاق المعتاد للمتر لهذا المستوى"), N(e.levelRange.low, MONEY), e.levelRange.high === null ? T("and up", "وأكتر") : N(e.levelRange.high, MONEY)]);
  const budRow = suRows.length + 1;
  suRows.push([T("Your budget", "ميزانيتك"), null, null, N(e.budget?.amount ?? 0, MONEY)]);
  suRows.push([T("Budget minus estimate", "الميزانية ناقص المقايسة"), null, null, F(`IF(D${budRow}>0,D${budRow}-D${grandRow},0)`, e.budget ? e.budget.diff : 0)]);
  suRows.push([T("Possible supplier savings", "التوفير المحتمل من خصومات الموردين"), null, null, F(`${PL}!R${plTotalRow}`, Math.round(plSave))]);
  const furnRow = suRows.length + 1;
  suRows.push([T("Furniture & appliances (separate)", "الأثاث والأجهزة (منفصل)"), null, null, F(`${FU}!I${fuTotalRow}`, Math.round(fuSum))]);
  suRows.push([T("Total incl. furniture & appliances", "الإجمالي شامل الأثاث والأجهزة"), null, null, F(`D${grandRow}+D${furnRow}`, e.totals.grand + Math.round(fuSum))]);
  const suWs = sheetOf(suRows, [44, 16, 16, 18, 10]);

  // ---------- Hidden costs by phase ----------
  const hiRows: In[][] = [
    [T("Logistics & hidden costs by phase", "لوازم ونقل وتطليع وتشوين — حسب المرحلة")],
    [T("Transport (نقلة), carrying up to the floor (تطليع), unloading (تنزيل), storage on site (تشوين), removing leftovers and extra deliveries. These hidden prices appear again at every phase; on a 1,000,000 EGP job they are ≈50–80k.",
      "النقلة والتطليع والتنزيل والتشوين ونقل المخلفات والنقلات الزيادة. دي أسعار مخفية بتظهر تاني مع كل مرحلة من الشغل؛ على شغل بمليون جنيه بتوصل ≈٥٠–٨٠ ألف.")],
    [],
    [T("Phase", "المرحلة"), T("Phase subtotal", "إجمالي المرحلة"), T("Hidden %", "النسبة"), T("Hidden costs", "المصاريف الخفية"), T("Phase total", "إجمالي المرحلة بالمصاريف")],
  ];
  const hiStart = hiRows.length + 1;
  for (const p of e.phases) {
    const r = hiRows.length + 1;
    hiRows.push([phaseLabel(p.id), F(`SUMIFS(${PL}!O:O,${PL}!B:B,A${r})`, p.subtotal), F(`${SU}!$B$${hidRow}`, e.hidden.pct, PCT), F(`B${r}*C${r}`, p.subtotal * e.hidden.pct), F(`B${r}+D${r}`, p.subtotal * (1 + e.hidden.pct))]);
  }
  const hiEnd = hiRows.length;
  hiRows.push([T("Total", "الإجمالي"), F(`SUM(B${hiStart}:B${hiEnd})`, e.totals.subtotal), null, F(`SUM(D${hiStart}:D${hiEnd})`, e.totals.subtotal * e.hidden.pct), F(`SUM(E${hiStart}:E${hiEnd})`, e.totals.subtotal * (1 + e.hidden.pct))]);
  const hiWs = sheetOf(hiRows, [42, 16, 10, 16, 18]);

  // ---------- Finishes & brands ----------
  const fiRows: In[][] = [
    [T("Finishes & chosen brands quotation", "عرض سعر الخامات والماركات المختارة")],
    [T("Floors, wall tiles, paint, windows, doors, countertop and sanitaryware — your picks at their catalogue price, the rest at a typical price for your level.", "الأرضيات والسيراميك والدهانات والشبابيك والأبواب والرخامة والأدوات الصحية — اختياراتك بسعر الكتالوج، والباقي بسعر متوسط لمستواك.")], [],
    [T("Group", "المجموعة"), T("Item", "الصنف"), T("Brand", "الماركة"), T("Rooms", "الغرف"), T("Qty", "الكمية"), T("Unit", "الوحدة"), T("Boxes", "كراتين"), T("Unit price", "سعر الوحدة"), T("Total", "الإجمالي"), T("Price", "السعر"), T("Catalogue range", "نطاق الكتالوج")],
  ];
  let fiSum = 0;
  for (const x of e.finishes) {
    const r = fiRows.length + 1;
    fiSum += x.qty * x.unitPrice;
    fiRows.push([L(x.group), L(x.item), x.brand ? L(x.brand) : null, x.rooms.join(lang === "ar" ? "، " : ", "), N(x.qty), L(x.unit), x.boxes ? N(x.boxes, "0") : null, N(x.unitPrice, MONEY),
      F(`E${r}*H${r}`, Math.round(x.qty * x.unitPrice)), x.chosen ? T("Your choice", "اختيارك") : T("Typical for level", "متوسط للمستوى"), x.range ? `${x.range[0]}–${x.range[1]}` : null]);
  }
  const fiTotal = fiRows.length + 1;
  fiRows.push([T("Total", "الإجمالي"), null, null, null, null, null, null, null, F(fiRows.length > 4 ? `SUM(I5:I${fiTotal - 1})` : "0", Math.round(fiSum))]);
  const fiWs = sheetOf(fiRows, [22, 40, 22, 30, 10, 10, 8, 12, 14, 16, 16]);

  // ---------- Rooms ----------
  const roRows: In[][] = [[T("Rooms (measured from your plan)", "الغرف (مقاسة من المسقط)")], [],
    [T("Room", "الغرفة"), T("Type", "النوع"), T("Floor", "الدور"), T("Net area m²", "المساحة الصافية م²"), T("Perimeter m", "المحيط م"), T("Height m", "الارتفاع م"),
      T("Wall area m²", "مساحة الحوائط م²"), T("Openings m²", "الفتحات م²"), T("Net wall m²", "صافي الحوائط م²"), T("Doors", "أبواب"), T("Windows", "شبابيك"), T("From plan", "من المسقط")]];
  for (const r of opts.rooms) {
    const g = e.geo.rooms[r.id];
    if (!g) continue;
    roRows.push([r.name, roomTypeLabel(r.type, lang), N(r.level ?? 0, "0"), N(r2(g.area)), N(r2(g.perimeter)), N(g.height), N(r2(g.wallArea)), N(r2(g.openingArea)), N(r2(g.netWallArea)), N(g.doors, "0"), N(g.windows, "0"), g.drawn ? T("Yes", "نعم") : T("No (width × length)", "لا (العرض × الطول)")]);
  }
  const roEnd = roRows.length;
  roRows.push([T("Total", "الإجمالي"), null, null, F(`SUM(D4:D${roEnd})`, r2(area), QTY)]);
  const roWs = sheetOf(roRows, [24, 18, 7, 14, 12, 10, 14, 12, 13, 8, 9, 20]);

  // ---------- Answers ----------
  const ans = opts.answers ?? e.answers;
  const anRows: In[][] = [[T("Your answers", "إجاباتك")], opts.answers ? [] : [T("Not answered yet — the estimate uses the recommended choices.", "لسه ما جاوبتش — المقايسة بتستخدم الاختيارات الموصى بها.")],
    [T("Question", "السؤال"), T("Answer", "الإجابة")], ...QUESTIONS.map((q) => [L(q.q), answerLabel(ans, q.key, lang)])];
  const anWs = sheetOf(anRows, [56, 40]);

  // ---------- Constants ----------
  const lf = e.pricing.levelFactor[e.level];
  const coRows: In[][] = [[T("Constants used (edit them in expert mode)", "الثوابت المستخدمة (تتعدّل في وضع الخبير)")], [note], [],
    [T("Waste allowance", "نسب الهالك")], [T("Material", "الخامة"), T("Waste %", "الهالك ٪")],
    ...(Object.keys(e.pricing.waste) as WasteKey[]).map((k) => [L(WASTE_LABEL[k]), N(e.pricing.waste[k], "0%")]), [],
    [T("Hidden costs %", "نسبة المصاريف الخفية"), N(e.pricing.hidden, PCT)], [],
    [T("Finishing-level factors", "معاملات مستوى التشطيب")], ...(Object.keys(e.pricing.levelFactor) as FinishLevel[]).map((k) => [levelName[k], N(e.pricing.levelFactor[k])]), [],
    [T("Window profiles (EGP per m²)", "قطاعات الشبابيك (ج.م للمتر المربع)")], ...WINDOW_PROFILES.map((p) => [L(p.label), N(e.pricing.profiles[p.id] ?? p.price, MONEY)]), [],
    [T("Door types (EGP per door)", "أنواع الأبواب (ج.م للباب)")], ...DOOR_PROFILES.map((p) => [L(p.label), N(e.pricing.profiles[p.id] ?? p.price, MONEY)]), [],
    [T("Price book", "قائمة الأسعار"), T("Unit", "الوحدة"), T("Pack", "العبوة"), T("Reference price (lux)", "السعر المرجعي (لوكس)"), T("Follows level", "يتغير بالمستوى"), T("Price used", "السعر المستخدم")],
    ...Object.entries(PRICE_BOOK).map(([id, p]) => {
      const used = e.pricing.prices[id] ?? p.price * (p.grade ? lf : 1);
      return [L(p.label), L(p.unit), p.pack ? `${L(p.pack.unit)}` : null, N(p.price, MONEY), p.grade ? T("Yes", "نعم") : T("No", "لا"), N(Math.round(used), MONEY)];
    }), [],
    [T("Labour rates", "أسعار المصنعيات"), T("Unit", "الوحدة"), null, T("Reference rate (lux)", "السعر المرجعي (لوكس)"), null, T("Rate used", "السعر المستخدم")],
    ...Object.entries(LABOUR).map(([id, l]) => [L(l.label), L(l.unit), null, N(l.price, MONEY), null, N(Math.round(e.pricing.labour[id] ?? l.price * labourFactor(lf)), MONEY)]),
  ];
  if (e.pricing.discounts.length) {
    coRows.push([], [T("Supplier discounts", "خصومات الموردين"), T("Category", "البند"), T("Discount %", "الخصم ٪"), T("Note", "ملاحظة")]);
    for (const d of e.pricing.discounts) coRows.push([d.supplier, d.category === "all" ? T("All", "الكل") : catLabel(d.category), N(discountPct(d) / 100, "0%"), d.note ?? null]);
  }
  const coWs = sheetOf(coRows, [46, 16, 18, 18, 14, 16]);

  XLSX.utils.book_append_sheet(wb, suWs, names.sum.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, plWs, names.pl.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, hiWs, names.hid.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, fiWs, names.fin.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, fuWs, names.furn.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, roWs, names.rooms.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, anWs, names.ans.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, coWs, names.con.slice(0, 31));
  if (opts.stepMaterials?.length) {
    XLSX.utils.book_append_sheet(wb, sheetOf([[T("Step", "المرحلة"), T("Material", "الخامة"), T("Qty", "الكمية"), T("Unit", "الوحدة"), T("Basis", "أساس الحساب"), T("Where to buy", "مكان الشراء")],
      ...opts.stepMaterials.map((m) => [m.step, m.item, N(m.qty), m.unit, m.basis, m.buy])], [30, 40, 10, 12, 44, 28]), T("Materials by step", "الخامات حسب المرحلة"));
  }
  if (opts.checklist?.length) {
    XLSX.utils.book_append_sheet(wb, sheetOf([[T("Step", "المرحلة"), T("Milestone", "المرحلة الفرعية"), T("Done", "تم")],
      ...opts.checklist.map((c) => [c.step, c.milestone, c.done ? T("Yes", "نعم") : T("No", "لا")])], [34, 60, 8]), T("Checklist", "قائمة المتابعة"));
  }
  return wb;
}

/** Download the estimate and purchase list as an editable .xlsx. Throws if the browser blocks the download. */
export function exportEstimateXlsx(estimate: Estimate, opts: EstimateXlsxOptions) {
  const wb = buildEstimateWorkbook(estimate, opts);
  const base = (opts.projectName ?? "architectly").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, "-").replace(/^-+|-+$/g, "") || "architectly";
  XLSX.writeFile(wb, `${base}-estimate${opts.lang === "ar" ? "-ar" : ""}.xlsx`);
}
