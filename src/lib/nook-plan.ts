// The finishing plan, ordered the way Egyptian finishing guides sequence the
// work (inspection → first-fix services → frames → plaster → waterproofing →
// ceilings → paint prep → floors & tiles → windows & doors → final paint →
// second-fix electrics → second-fix plumbing, kitchen & gas → handover).
// Materials depend on the owner's answers to the choices questionnaire.
import { isOutdoor, isWet, itemDims, pick, type Bi, type PlacedItem, type RoomType } from "@/lib/nook-catalog";
import type { ProjectGeo, RoomGeo } from "@/lib/fp-quantities";

export interface Answers {
  /** Total budget in EGP the owner has in mind (optional). */
  budget?: number;
  state: "bare" | "semi";
  level: "economy" | "lux" | "super" | "ultra";
  dryFloor: "porcelain" | "ceramic" | "hdf" | "marble" | "other";
  wetFloor: "ceramic" | "porcelain";
  /** Bathroom wall tiles to the ceiling, or to `bathTileH` metres. */
  bathWalls: "full" | "half";
  bathTileH: number;
  /** Moisture-resistant paint on painted walls and ceilings of wet areas. */
  wetPaint: "yes" | "no";
  waterproof: "bitumen" | "cement" | "both" | "none";
  ceiling: "plain" | "cornice" | "gypsum";
  paint: "plastic" | "washable" | "accent";
  windows: "aluminium" | "upvc" | "keep";
  toilet: "floor" | "wall";
  heater: "electric" | "gas";
  ac: "all" | "living" | "none";
  counter: "granite" | "marble" | "quartz";
}

export const DEFAULT_ANSWERS: Answers = {
  state: "bare", level: "super", dryFloor: "porcelain", wetFloor: "ceramic", bathWalls: "full", bathTileH: 1.2, wetPaint: "yes",
  waterproof: "both", ceiling: "cornice", paint: "plastic", windows: "aluminium", toilet: "floor",
  heater: "electric", ac: "all", counter: "granite",
};

/** Answers that are numbers typed by the owner rather than picked options. */
export type NumKey = "budget" | "bathTileH";
export interface NumInput { key: NumKey; label: Bi; unit: Bi; min: number; max: number; step: number; placeholder?: Bi; optional?: boolean }

export interface Question<K extends keyof Answers = keyof Answers> {
  key: K;
  q: Bi;
  help: Bi;
  options: { value: Answers[K]; label: Bi; desc: Bi }[];
  /** A number to type instead of options (e.g. the budget). */
  input?: NumInput;
  /** A number asked when a given option is picked (e.g. the tile height). */
  follow?: { when: string; input: NumInput };
}

const qn = <K extends keyof Answers>(q: Question<K>) => q as unknown as Question;

export const QUESTIONS: Question[] = [
  qn({ key: "budget", q: ["Roughly how much do you want to spend?", "ناوي تصرف كام تقريباً؟"],
    help: ["Optional. We compare it with the estimate so you know early if you need to adjust choices.", "اختياري. هنقارنه بالمقايسة عشان تعرف بدري لو محتاج تعدّل اختياراتك."],
    options: [],
    input: { key: "budget", label: ["Budget for finishing (EGP)", "ميزانية التشطيب (ج.م)"], unit: ["EGP", "ج.م"], min: 0, max: 100_000_000, step: 10_000, placeholder: ["e.g. 600,000", "مثلاً ٦٠٠٬٠٠٠"], optional: true } }),
  qn({ key: "state", q: ["What state is the apartment in now?", "ما حالة الشقة الآن؟"],
    help: ["This decides which early steps you still need.", "هذا يحدد الخطوات الأولى التي ما زلت تحتاجها."],
    options: [
      { value: "bare", label: ["Core & shell (red brick)", "على الطوب (بدون تشطيب)"], desc: ["Core and shell: red-brick walls, no electrics, plumbing or plaster yet.", "حوائط طوب أحمر فقط، بلا كهرباء أو سباكة أو محارة."] },
      { value: "semi", label: ["Semi-finished (plastered)", "نصف تشطيب (على المحارة)"], desc: ["Walls plastered, conduits, water pipes and door frames already in.", "الحوائط بالمحارة، ومواسير الكهرباء والمياه والحلوق موجودة."] },
    ] }),
  qn({ key: "level", q: ["Which finishing level are you aiming for?", "ما مستوى التشطيب الذي تريده؟"],
    help: ["Sets the material grade and the budget range per square metre.", "يحدد درجة الخامات ونطاق الميزانية للمتر."],
    options: [
      { value: "economy", label: ["Economy", "اقتصادي"], desc: ["Basic local materials, simple design, practical floors and paint.", "خامات محلية أساسية وتصميم بسيط وأرضيات ودهانات عملية."] },
      { value: "lux", label: ["Lux (mid-range)", "لوكس (متوسط)"], desc: ["Mid-grade, practical materials with wider choice. Move-in ready.", "خامات متوسطة وعملية مع اختيارات أوسع، جاهزة للسكن."] },
      { value: "super", label: ["Super lux", "سوبر لوكس"], desc: ["Better paints, first-grade ceramic or porcelain, gypsum-board details.", "دهانات أفضل، سيراميك فرز أول أو بورسلين، وتفاصيل جبس بورد."] },
      { value: "ultra", label: ["Ultra lux", "ألترا لوكس"], desc: ["Top brands, imported porcelain, marble or parquet, premium doors.", "ماركات عالمية، بورسلين مستورد أو رخام أو باركيه، وأبواب فاخرة."] },
    ] }),
  qn({ key: "dryFloor", q: ["Which floor for living rooms and bedrooms?", "أي أرضية للمعيشة وغرف النوم؟"],
    help: ["Floors are the easiest item to install but usually the most expensive.", "الأرضيات أسهل البنود تنفيذًا لكنها غالبًا الأعلى تكلفة."],
    options: [
      { value: "porcelain", label: ["Porcelain", "بورسلين"], desc: ["Hard-wearing, looks like stone. Popular choice for dry rooms.", "متين ويشبه الرخام، الاختيار الشائع للغرف."] },
      { value: "ceramic", label: ["Ceramic", "سيراميك"], desc: ["Lowest cost tile, easy to replace.", "أقل تكلفة وسهل الاستبدال."] },
      { value: "hdf", label: ["HDF laminate (wood look)", "HDF (شكل خشب)"], desc: ["Warm, quiet, click-fitted over foam underlay. Not for wet rooms.", "دافئ وهادئ، يُركّب بالتعشيق فوق فوم. لا يصلح للأماكن الرطبة."] },
      { value: "marble", label: ["Marble", "رخام"], desc: ["Premium natural stone, needs polishing.", "حجر طبيعي فاخر، يحتاج جلي."] },
      { value: "other", label: ["Other", "أخرى"], desc: ["Something else (vinyl, parquet…) — priced as a typical floor; edit the price in expert mode.", "حاجة تانية (فينيل، باركيه…) — بنسعّرها كأرضية متوسطة، وتقدر تعدّل السعر في وضع الخبير."] },
    ] }),
  qn({ key: "wetFloor", q: ["Which floor for the kitchen and bathrooms?", "أي أرضية للمطبخ والحمامات؟"],
    help: ["Wet-room floors sit 2 cm below the rooms and slope to the drain.", "أرضية الأماكن الرطبة أوطى من الغرف بـ٢ سم ولها ميول للبلاعة."],
    options: [
      { value: "ceramic", label: ["Ceramic (anti-slip)", "سيراميك ضد الانزلاق"], desc: ["Easy to clean and resists moisture.", "سهل التنظيف ومقاوم للرطوبة."] },
      { value: "porcelain", label: ["Porcelain (matt)", "بورسلين مطفي"], desc: ["Tougher and more premium; pick a matt, non-slip finish.", "أقوى وأفخم؛ اختر سطحًا مطفيًا غير زلق."] },
    ] }),
  qn({ key: "bathWalls", q: ["How high should bathroom wall tiles go?", "إلى أي ارتفاع تريد سيراميك حوائط الحمام؟"],
    help: ["Changes the wall-tile quantity a lot.", "يغيّر كمية سيراميك الحوائط كثيرًا."],
    options: [
      { value: "full", label: ["Full height", "حتى السقف"], desc: ["Tiles to the ceiling: easiest to clean, more tiles.", "سيراميك حتى السقف: أسهل في التنظيف وكمية أكبر."] },
      { value: "half", label: ["To a set height", "لارتفاع معيّن"], desc: ["Tiles to the height you choose (1.2 m is common), paint above. Saves tiles.", "سيراميك للارتفاع اللي تختاره (١٫٢ م شائع)، ودهان فوقه. بيوفّر في السيراميك."] },
    ],
    follow: { when: "half", input: { key: "bathTileH", label: ["Tile height (m)", "ارتفاع السيراميك (م)"], unit: ["m", "م"], min: 0.6, max: 3, step: 0.1 } } }),
  qn({ key: "wetPaint", q: ["Moisture-resistant paint in bathrooms and kitchen?", "دهان مقاوم للرطوبة في الحمامات والمطبخ؟"],
    help: ["Anti-mould paint on the walls and ceilings of wet areas that aren't tiled.", "دهان مضاد للعفن للحوائط والأسقف غير المكسوة بالسيراميك في الأماكن الرطبة."],
    options: [
      { value: "yes", label: ["Yes", "أيوه"], desc: ["Lasts longer where there's steam.", "بيعيش أكتر مع البخار والرطوبة."] },
      { value: "no", label: ["No", "لأ"], desc: ["Same paint as the other rooms.", "نفس دهان باقي الغرف."] },
    ] }),
  qn({ key: "waterproof", q: ["How should wet rooms be waterproofed?", "كيف يتم عزل الأماكن الرطبة؟"],
    help: ["Waterproofing protects the slab and the neighbours below. It's tested by flooding for 48 hours.", "العزل يحمي السقف والجيران، ويُختبر بالغمر بالمياه ٤٨ ساعة."],
    options: [
      { value: "bitumen", label: ["Bitumen rolls (torch-on)", "لفائف بيتومين (على الساخن)"], desc: ["Classic membrane rolls laid hot.", "أنسومات تقليدية تُلصق على الساخن."] },
      { value: "cement", label: ["Cementitious coating", "عزل أسمنتي بالدهان"], desc: ["Two crossed coats brushed on.", "وجهان متعامدان بالفرشاة."] },
      { value: "both", label: ["Both (safest)", "الاثنان معًا (الأكثر أمانًا)"], desc: ["Membrane plus coating for extra protection.", "لفائف مع عزل أسمنتي لحماية إضافية."] },
      { value: "none", label: ["No waterproofing", "بدون عزل"], desc: ["Already done and tested, or not needed. Not recommended for new bathrooms.", "متعمل ومختبر قبل كده أو مش محتاجه. مش منصوح بيه للحمامات الجديدة."] },
    ] }),
  qn({ key: "ceiling", q: ["What kind of ceilings?", "ما نوع الأسقف؟"],
    help: ["Gypsum board allows hidden light coves and spotlights.", "الجبس بورد يتيح إضاءة مخفية وسبوتات."],
    options: [
      { value: "plain", label: ["Plain painted", "دهان فقط"], desc: ["Cheapest and keeps full ceiling height.", "الأرخص ويحافظ على ارتفاع السقف."] },
      { value: "cornice", label: ["Cornices only", "كرانيش فقط"], desc: ["Gypsum or foam cornice framing each room.", "كرانيش جبس أو فيوتك حول الغرف."] },
      { value: "gypsum", label: ["Gypsum-board features + spots", "جبس بورد وسبوتات"], desc: ["Dropped borders with light coves and spotlights.", "تجاليد ببيت نور وإضاءة سبوت."] },
    ] }),
  qn({ key: "paint", q: ["Which wall finish?", "أي تشطيب للحوائط؟"],
    help: ["All options start with sealer, putty and primer.", "كل الخيارات تبدأ بالسيلر والمعجون والبطانة."],
    options: [
      { value: "plastic", label: ["Plastic (emulsion) paint", "دهان بلاستيك"], desc: ["Standard matt finish for most rooms.", "التشطيب المطفي المعتاد لمعظم الغرف."] },
      { value: "washable", label: ["Washable / satin paint", "دهان قابل للغسيل"], desc: ["Wipe-clean; good with children.", "سهل المسح، مناسب مع الأطفال."] },
      { value: "accent", label: ["Paint + one feature wall", "دهان + حائط ديكوري"], desc: ["Wallpaper or decorative paint on one wall per room.", "ورق حائط أو دهان ديكوري لحائط في كل غرفة."] },
    ] }),
  qn({ key: "windows", q: ["What about windows and balcony doors?", "ماذا عن الشبابيك وأبواب البلكونة؟"],
    help: ["Aluminium windows go in after plastering.", "شبابيك الألوميتال تُركّب بعد المحارة."],
    options: [
      { value: "aluminium", label: ["New aluminium", "ألوميتال جديد"], desc: ["Most common, good value.", "الأكثر شيوعًا وبسعر مناسب."] },
      { value: "upvc", label: ["New UPVC (double glazed)", "UPVC زجاج مزدوج"], desc: ["Better heat and sound insulation.", "عزل حراري وصوتي أفضل."] },
      { value: "keep", label: ["Keep existing", "الإبقاء على الموجود"], desc: ["Windows already installed and fine.", "الشبابيك مركبة وبحالة جيدة."] },
    ] }),
  qn({ key: "toilet", q: ["Floor-standing or wall-hung toilets?", "قاعدة أرضية أم معلقة؟"],
    help: ["Decide before plumbing starts: wall-hung needs a concealed frame and cistern.", "قرّر قبل بدء السباكة: المعلقة تحتاج شاسيه وصندوق طرد مدفون."],
    options: [
      { value: "floor", label: ["Floor-standing", "أرضية"], desc: ["Simpler and cheaper.", "أبسط وأرخص."] },
      { value: "wall", label: ["Wall-hung", "معلقة"], desc: ["Cleaner look, easier floor cleaning.", "شكل أنظف وتنظيف أسهل للأرضية."] },
    ] }),
  qn({ key: "heater", q: ["How will you heat water?", "كيف ستسخّن المياه؟"],
    help: ["Gas heaters need a gas line planned with the gas company.", "السخان الغاز يحتاج خط غاز يُنسّق مع شركة الغاز."],
    options: [
      { value: "electric", label: ["Electric heater", "سخان كهرباء"], desc: ["Needs its own circuit and socket.", "يحتاج دائرة وبريزة خاصة."] },
      { value: "gas", label: ["Gas heater", "سخان غاز"], desc: ["Needs a gas point and ventilation.", "يحتاج مخرج غاز وتهوية."] },
    ] }),
  qn({ key: "ac", q: ["Where do you want air-conditioning points?", "أين تريد تأسيس التكييف؟"],
    help: ["Each AC needs its own circuit and a drain separate from the bathrooms.", "كل تكييف يحتاج دائرة خاصة وصرفًا منفصلًا عن الحمامات."],
    options: [
      { value: "all", label: ["Living room and every bedroom", "المعيشة وكل غرف النوم"], desc: ["Full comfort; most points.", "راحة كاملة وأكبر عدد نقاط."] },
      { value: "living", label: ["Living room only", "المعيشة فقط"], desc: ["Add more later with surface trunking.", "يمكن الإضافة لاحقًا بمجاري خارجية."] },
      { value: "none", label: ["None for now", "لا شيء الآن"], desc: ["No AC circuits or drains.", "بلا دوائر أو صرف تكييف."] },
    ] }),
  qn({ key: "counter", q: ["Which kitchen countertop?", "أي رخامة للمطبخ؟"],
    help: ["Countertops must resist heat and moisture.", "الرخامة يجب أن تتحمل الحرارة والرطوبة."],
    options: [
      { value: "granite", label: ["Granite", "جرانيت"], desc: ["Very hard, heat resistant, good value.", "صلب جدًا ويتحمل الحرارة، بسعر مناسب."] },
      { value: "marble", label: ["Marble", "رخام"], desc: ["Beautiful but stains more easily.", "جميل لكنه يتبقع أسرع."] },
      { value: "quartz", label: ["Quartz", "كوارتز"], desc: ["Non-porous, uniform colour, premium.", "غير مسامي ولون موحد، فاخر."] },
    ] }),
];

const fmtNum = (n: number, lang: "en" | "ar") => new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US", { maximumFractionDigits: 2 }).format(n);

export function answerLabel(a: Answers, key: keyof Answers, lang: "en" | "ar"): string {
  const q = QUESTIONS.find((x) => x.key === key);
  if (q?.input) {
    const v = a[q.input.key];
    return typeof v === "number" && v > 0 ? `${fmtNum(v, lang)} ${pick(lang, q.input.unit)}` : pick(lang, ["Not set", "مش محدد"]);
  }
  const o = q?.options.find((x) => x.value === a[key]);
  if (!o) return String(a[key] ?? "");
  const f = q?.follow;
  if (f && f.when === a[key]) { const v = a[f.input.key]; if (typeof v === "number") return `${pick(lang, o.label)} · ${fmtNum(v, lang)} ${pick(lang, f.input.unit)}`; }
  return pick(lang, o.label);
}

/** Tile height for bathroom walls from the answers (metres; Infinity = to the ceiling). */
export const bathTileHeight = (a: Answers) => (a.bathWalls === "full" ? Infinity : Math.min(4, Math.max(0.3, Number.isFinite(a.bathTileH) && a.bathTileH > 0 ? a.bathTileH : 1.2)));

// ---------------- Quantities ----------------

export interface PlanRoom { id: string; name: string; type: RoomType; width: number; length: number; height: number; items: PlacedItem[] }

export interface Qty {
  floor: number; wall: number; ceiling: number; perimeter: number;
  dryFloor: number; wetFloor: number; tiledFloor: number; dryPerimeter: number; wetUpstand: number;
  tileWall: number; openings: number; plasterArea: number; paintWall: number; paintArea: number; accentWall: number; featureCeiling: number; wetCeiling: number;
  rooms: number; wetRooms: number; bathrooms: number; doors: number; intDoors: number; windows: number;
  sockets: number; lights: number; switches: number; spots: number; points: number; circuits: number; dataPoints: number;
  waterPoints: number; drainPoints: number; floorDrains: number; acPoints: number; showers: number; toilets: number;
  mixers: number; gasPoints: number; counterRun: number; one: number;
  /** Garden and roof floors, roof area to waterproof, lawn, stairs and elevators. */
  outdoorFloor: number; roofArea: number; lawnArea: number; stairTreads: number; handrail: number; elevators: number;
  concealedFrames: number; concealedMixers: number;
  /** Building changes: wall area to demolish and to build (m²), openings cut into existing walls. */
  demolishArea: number; newWallArea: number; cutOpenings: number;
  /** Electric circuits for heaters, washers, dishwashers, dryers and ovens. */
  dedicated: number;
  /** Painted walls + ceilings of wet rooms that get moisture-resistant paint, and the other painted walls. */
  wetPaintArea: number; mainPaintWall: number;
}

/** One room's surfaces for the answers: measured from the plan when available, else width × length. */
export interface RoomTake {
  area: number; perimeter: number; height: number; wall: number; openings: number; netWall: number;
  /** Wall-tile area and tile height (m). */
  tiled: number; tileH: number;
  /** Painted wall area (walls less openings and tiles). */
  paintWall: number;
  counterRun: number; doors: number; windows: number; windowArea: number;
}

// Doors (0.9 × 2.1 m ≈ 1.9 m²) and windows (≈1.5 m²) are deducted from wall areas.
const SOCKETS: Record<RoomType, number> = { living: 6, bedroom: 4, kitchen: 6, bathroom: 1, dining: 3, corridor: 1, balcony: 1, garden: 2, roof: 3, stairs: 1, elevator: 1, laundry: 3, maid: 3, dressing: 2, storage: 1 };
const TREADS: Record<string, number> = { straight: 16, l: 14, u: 14, spiral: 15 };
const EXPOSED = new Set(["exposed", "curtain", "free", "jacuzzi"]);
const COUNTER_KINDS = new Set(["baseCabinets", "sinkUnit", "island"]);
const DEDICATED_KINDS = new Set(["washer", "dishwasher", "dryer", "ovenTower"]);

export function roomTake(r: PlanRoom, a: Answers, g?: RoomGeo): RoomTake {
  const area = g?.area ?? r.width * r.length;
  const perimeter = g?.perimeter ?? 2 * (r.width + r.length);
  const wall = perimeter * r.height;
  const hasDoor = r.type !== "corridor" && r.type !== "balcony" && r.type !== "stairs";
  // Openings aren't plastered or painted: a door shows on both sides, a window once.
  const openings = g ? g.openingArea : (hasDoor ? 1.9 + 1.5 : 0) + (r.type === "corridor" ? 1.9 * 2 : 0);
  const netWall = Math.max(0, wall - openings);
  let counterRun = 0;
  for (const it of r.items) if (COUNTER_KINDS.has(it.kind)) counterRun += itemDims(it)?.w ?? 0;
  let tiled = 0, tileH = 0;
  if (r.type === "bathroom") {
    tileH = Math.min(r.height, bathTileHeight(a));
    tiled = Math.max(0, perimeter * tileH - openings * Math.min(1, tileH / Math.max(r.height, 0.1)));
  } else if (r.type === "kitchen") {
    // Splash-back band between counter and wall cabinets.
    tileH = 0.65;
    tiled = (counterRun > 0 ? counterRun : perimeter * 0.5) * tileH;
  } else if (r.type === "laundry") {
    tileH = 1.2;
    tiled = Math.max(0, perimeter * tileH - openings * 0.5);
  }
  tiled = Math.min(tiled, netWall);
  return {
    area, perimeter, height: r.height, wall, openings, netWall, tiled, tileH, paintWall: Math.max(0, netWall - tiled), counterRun,
    doors: g ? g.doors : hasDoor ? 1 : 0, windows: g ? g.windows : hasDoor ? 1 : 0, windowArea: g ? g.windowArea : hasDoor ? 1.5 : 0,
  };
}

/** Quantities for the plan. Pass `geo` (projectGeo) to measure rooms from their floor plans. */
export function computeQty(rooms: PlanRoom[], a: Answers, geo?: ProjectGeo | null): Qty {
  const q: Qty = {
    floor: 0, wall: 0, ceiling: 0, perimeter: 0, dryFloor: 0, wetFloor: 0, tiledFloor: 0, dryPerimeter: 0, wetUpstand: 0,
    tileWall: 0, openings: 0, plasterArea: 0, paintWall: 0, paintArea: 0, accentWall: 0, featureCeiling: 0, wetCeiling: 0,
    rooms: rooms.length, wetRooms: 0, bathrooms: 0, doors: 1, intDoors: 0, windows: 0,
    sockets: 0, lights: 0, switches: 0, spots: 0, points: 0, circuits: 2, dataPoints: 0,
    waterPoints: 0, drainPoints: 0, floorDrains: 0, acPoints: 0, showers: 0, toilets: 0,
    mixers: 0, gasPoints: 0, counterRun: 0, one: 1,
    outdoorFloor: 0, roofArea: 0, lawnArea: 0, stairTreads: 0, handrail: 0, elevators: 0, concealedFrames: 0, concealedMixers: 0,
    demolishArea: geo?.totals.demolishArea ?? 0, newWallArea: geo?.totals.newArea ?? 0, cutOpenings: geo?.totals.cutOpenings ?? 0, dedicated: 0, wetPaintArea: 0, mainPaintWall: 0,
  };
  let placedAc = 0;
  let wantAc = 0;
  const countItems = (r: PlanRoom) => {
    for (const it of r.items) {
      const d = itemDims(it);
      if (!d) continue;
      if (it.kind === "ac") placedAc += 1;
      else if (d.socket) q.sockets += 1;
      q.waterPoints += d.water;
      q.drainPoints += d.drain;
      if (it.kind === "shower" || it.kind === "bathtub") {
        q.showers += 1; q.mixers += 1;
        // Unset type: showers default to a concealed mixer, baths to an exposed one.
        if (it.variant ? !EXPOSED.has(it.variant) && it.variant !== "builtin" : it.kind === "shower") q.concealedMixers += 1;
      }
      if (it.kind === "vanity" || it.kind === "sinkUnit") { q.mixers += 1; if (d.v?.concealed) q.concealedMixers += 1; }
      if (it.kind === "toilet") q.toilets += 1;
      if ((it.kind === "toilet" || it.kind === "bidet") && (d.v?.concealed || (it.kind === "toilet" && !it.variant && a.toilet === "wall"))) q.concealedFrames += 1;
      if (d.gas) q.gasPoints += 1;
      else if (it.kind === "waterHeater" && !it.variant && a.heater === "gas") q.gasPoints += 1;
      else if (it.kind === "waterHeater") q.dedicated += 1;
      if (DEDICATED_KINDS.has(it.kind)) q.dedicated += 1;
      if (COUNTER_KINDS.has(it.kind)) q.counterRun += d.w;
      if (it.kind === "staircase") { q.stairTreads += TREADS[it.variant ?? "straight"] ?? 16; q.handrail += it.variant === "spiral" ? 4.5 : 5.5; }
      if (it.kind === "elevator") q.elevators += 1;
      if (it.kind === "lawn") q.lawnArea += d.w * d.d;
    }
  };
  for (const r of rooms) {
    const t = roomTake(r, a, geo?.rooms[r.id]);
    const f = t.area, per = t.perimeter, wall = t.wall;
    if (isOutdoor(r.type)) {
      // Garden and roof: outdoor floor (and roof waterproofing), lights and sockets; no ceiling, plaster or paint.
      q.outdoorFloor += f;
      if (r.type === "roof") q.roofArea += f;
      q.sockets += SOCKETS[r.type];
      q.lights += Math.max(2, Math.ceil(f / 12));
      q.switches += 1;
      q.floorDrains += 1;
      countItems(r);
      continue;
    }
    q.floor += f; q.wall += wall; q.ceiling += f; q.perimeter += per;
    if (isWet(r.type)) {
      q.wetFloor += f; q.wetRooms += 1; q.wetUpstand += f + per * 0.3; q.wetCeiling += r.type === "bathroom" ? f : 0;
      q.floorDrains += 1;
      if (r.type === "bathroom") q.bathrooms += 1;
    } else {
      q.dryFloor += f; q.dryPerimeter += per;
      if (r.type !== "corridor" && r.type !== "balcony") q.featureCeiling += f * 0.4;
      if (r.type === "living" || r.type === "bedroom" || r.type === "dining") q.accentWall += Math.max(r.width, r.length) * r.height;
    }
    const hasDoor = r.type !== "corridor" && r.type !== "balcony" && r.type !== "stairs";
    q.openings += t.openings;
    q.tileWall += t.tiled;
    q.plasterArea += t.netWall + f;
    q.paintWall += t.paintWall;
    if (a.wetPaint === "yes" && isWet(r.type)) q.wetPaintArea += t.paintWall + f; else q.mainPaintWall += t.paintWall;
    if (hasDoor) { q.intDoors += 1; q.windows += 1; }
    if (r.type === "living" || r.type === "bedroom") q.dataPoints += 1;
    const lights = Math.max(1, Math.ceil(f / 8));
    q.lights += lights;
    q.switches += Math.max(1, Math.ceil(lights / 2)) + (r.type === "living" || r.type === "bedroom" ? 1 : 0);
    if (a.ceiling === "gypsum" && !isWet(r.type) && r.type !== "balcony") q.spots += Math.ceil(f / 1.5);
    if (a.ac === "all" && (r.type === "living" || r.type === "bedroom" || r.type === "dining")) wantAc += 1;
    if (a.ac === "living" && r.type === "living") wantAc += 1;
    q.sockets += SOCKETS[r.type];
    countItems(r);
  }
  // One elevator serves every floor (its shaft shows on each floor's plan).
  q.elevators = Math.min(1, q.elevators);
  q.acPoints = a.ac === "none" ? placedAc : Math.max(wantAc, placedAc);
  q.drainPoints += q.floorDrains;
  q.points = q.sockets + q.lights + q.acPoints;
  q.circuits += rooms.length + q.acPoints + (q.wetRooms > 0 ? 1 : 0) + q.dedicated;
  q.doors = q.intDoors + 1;
  q.paintArea = q.paintWall + q.ceiling;
  q.tiledFloor = q.wetFloor + (a.dryFloor === "hdf" || a.dryFloor === "other" ? 0 : q.dryFloor);
  return q;
}

// ---------------- Steps & materials ----------------

export type Basis = keyof Qty;

export interface Mat {
  id: string;
  item: Bi;
  basis: Basis;
  rate: number;
  unit: Bi;
  note: Bi;
  buy: Bi;
  when?: (a: Answers) => boolean;
}

export interface Step {
  id: string;
  title: Bi;
  summary: Bi;
  milestones: Bi[];
  tips: Bi[];
  materials: Mat[];
  /** Already done in a semi-finished flat: shown as a check, materials skipped. */
  semiDone?: boolean;
}

const U = {
  pc: ["pc", "قطعة"], set: ["set", "طقم"], m: ["m", "م"], m2: ["m²", "م²"], m3: ["m³", "م³"], kg: ["kg", "كغ"],
  L: ["L", "لتر"], bag: ["bag (50 kg)", "شيكارة ٥٠ كغ"], roll: ["roll (10 m²)", "لفة ١٠ م²"], sheet: ["sheet", "لوح"], tube: ["tube", "أنبوبة"],
} satisfies Record<string, Bi>;

const SHOP = {
  build: ["Building-materials merchant", "مورد مواد بناء"],
  elec: ["Electrical supplies shop", "محل أدوات كهربائية"],
  plumb: ["Plumbing & sanitaryware merchant", "محل أدوات سباكة وصحية"],
  tile: ["Tile & ceramic showroom", "معرض سيراميك وبورسلين"],
  paint: ["Paint shop", "محل دهانات"],
  wood: ["Carpentry workshop", "ورشة نجارة"],
  alu: ["Aluminium / UPVC workshop", "ورشة ألوميتال / UPVC"],
  gyps: ["Gypsum & drywall supplier", "مورد جبس وجبس بورد"],
  floor: ["Flooring showroom", "معرض أرضيات"],
  kitchen: ["Kitchen workshop or showroom", "ورشة أو معرض مطابخ"],
  stone: ["Marble & granite yard", "مصنع رخام وجرانيت"],
  diy: ["Home-improvement store", "متجر أدوات منزلية"],
  water: ["Waterproofing supplier", "مورد مواد عزل"],
  gas: ["Your gas company", "شركة الغاز"],
} satisfies Record<string, Bi>;

const bare = (a: Answers) => a.state === "bare";

export const PLAN: Step[] = [
  {
    id: "p1", title: ["Inspection, design & budget", "الاستلام والتصميم والميزانية"],
    summary: ["Inspect the structure, measure every room, settle the concept and finishing level, and price every item before work starts.", "افحص الهيكل، قِس كل غرفة، اعتمد التصميم ومستوى التشطيب، وسعّر كل بند قبل بدء العمل."],
    milestones: [
      ["Structure inspected: no structural cracks or casting defects", "فحص الهيكل: لا شروخ إنشائية أو عيوب صب"],
      ["Actual dimensions checked against the plans", "مطابقة الأبعاد الفعلية مع المخططات"],
      ["Concept and finishing level chosen", "اختيار التصميم ومستوى التشطيب"],
      ["Drawings for electrics, plumbing, floors and ceilings ready", "رسومات تنفيذية للكهرباء والسباكة والأرضيات والأسقف"],
      ["Bill of quantities and budget with a contingency", "مقايسة وميزانية مع احتياطي"],
    ],
    tips: [
      ["Decide every change before work starts — redoing work is where budgets break.", "حدّد كل التعديلات قبل التنفيذ — إعادة العمل هي ما يكسر الميزانية."],
      ["Never economise on hidden works (plumbing, electrics, waterproofing); save on decorative items instead.", "لا توفّر في الأعمال المدفونة (سباكة، كهرباء، عزل)؛ وفّر في الكماليات."],
      ["Compare prices from more than one supplier and buy basic materials in one batch for better discounts.", "قارن الأسعار من أكثر من مورد واشترِ الخامات الأساسية دفعة واحدة لخصم أفضل."],
      ["Send the same bill of quantities to every finishing office and check what each price excludes (kitchen, sanitaryware, doors, supervision).", "أرسل نفس المقايسة لكل مكتب تشطيب وراجع ما يستثنيه كل سعر (المطبخ، الأدوات الصحية، الأبواب، الإشراف)."],
      ["Tie payments to inspected stages, never pay everything up front, and keep a 10–15% contingency.", "اربط الدفعات بمراحل مُستلمة، لا تدفع كل المبلغ مقدمًا، واحتفظ باحتياطي ١٠–١٥٪."],
      ["Measure the net floor area room by room — the contract area often includes walls and shared parts.", "قِس المساحة الصافية غرفة غرفة — مساحة العقد قد تشمل الحوائط وأجزاء مشتركة."],
    ],
    materials: [
      { id: "laser", item: ["Laser distance meter", "جهاز قياس ليزر"], basis: "one", rate: 1, unit: U.pc, note: ["One per project", "واحد للمشروع"], buy: SHOP.diy },
      { id: "marker", item: ["Marking spray, chalk line & tape", "بخاخ تحديد وخيط شاقول وشريط"], basis: "one", rate: 1, unit: U.set, note: ["To mark points on walls", "لتحديد النقاط على الحوائط"], buy: SHOP.diy },
    ],
  },
  {
    id: "p1b", title: ["Partitions & building changes", "المباني والتعديلات"],
    summary: ["Build or remove non-structural walls and set door openings to the approved layout — before any services go in.", "نفّذ أو أزل الحوائط غير الإنشائية واضبط فتحات الأبواب حسب التقسيم المعتمد — قبل أي تأسيسات."],
    milestones: [
      ["Layout and partitions approved on the drawing", "اعتماد التقسيمات على المخطط"],
      ["Engineer reviewed any change near columns, beams or slabs", "مراجعة مهندس لأي تعديل قرب الأعمدة أو الكمرات أو الأسقف"],
      ["Non-structural walls built or removed; debris cleared", "تنفيذ أو إزالة الحوائط غير الإنشائية ونقل المخلفات"],
      ["Door and window openings checked against the drawing", "مراجعة الأبعاد والفتحات على المخطط"],
    ],
    tips: [
      ["Never change a structural element without a structural engineer.", "لا تعدّل أي عنصر إنشائي دون الرجوع إلى مهندس متخصص."],
      ["Moving a wall or appliance after first fix forces rework — fix decisions that affect routes and levels first.", "تغيير مكان حائط أو جهاز بعد التأسيس يفرض إعادة عمل — ابدأ بالقرارات التي تؤثر في المسارات والمناسيب."],
      ["Mark walls to demolish or build on the floor plan — the estimate prices the demolition, debris, bricks, cement and sand from it.", "علّم الحوائط اللي هتتهد أو هتتبني على المسقط — المقايسة بتحسب الهدد ونقل المخلفات والطوب والأسمنت والرمل منه."],
    ],
    materials: [
      { id: "demol", item: ["Demolition of marked walls (incl. debris removal)", "هدم الحوائط المحددة (شامل نقل المخلفات)"], basis: "demolishArea", rate: 1, unit: U.m2, note: ["Wall area marked \"demolish\" on the plan", "مساحة الحوائط المعلّمة \"هدم\" على المسقط"], buy: ["Demolition crew", "عمال هدد"] },
      { id: "debris", item: ["Debris to cart away", "مخلفات للنقل"], basis: "demolishArea", rate: 0.16, unit: U.m3, note: ["≈0.12 m³ per m² of wall, bulked ×1.3", "≈٠٫١٢ م³ لكل م² حائط ×١٫٣ انتفاش"], buy: ["Debris truck (نقلة رتش)", "عربية نقل رتش"] },
      { id: "bricks", item: ["Red bricks 25×12×6", "طوب أحمر ٢٥×١٢×٦"], basis: "newWallArea", rate: 65, unit: U.pc, note: ["≈62 per m² of 12 cm wall +5%", "≈٦٢ طوبة لكل م² حائط ١٢ سم +٥٪"], buy: SHOP.build },
      { id: "bcem", item: ["Cement for brickwork", "أسمنت للمباني"], basis: "newWallArea", rate: 0.2, unit: U.bag, note: ["≈0.2 bag per m² of 12 cm wall", "≈٠٫٢ شيكارة لكل م² حائط ١٢ سم"], buy: SHOP.build },
      { id: "bsand", item: ["Sand for brickwork mortar", "رمل لمونة المباني"], basis: "newWallArea", rate: 0.035, unit: U.m3, note: ["≈0.035 m³ per m²", "≈٠٫٠٣٥ م³ لكل م²"], buy: SHOP.build },
      { id: "lintels", item: ["Lintels for new openings", "أعتاب للفتحات الجديدة"], basis: "cutOpenings", rate: 1, unit: U.pc, note: ["One per opening cut into an existing wall", "واحد لكل فتحة جديدة في حائط قائم"], buy: SHOP.build },
    ],
  },
  {
    id: "p2", title: ["Electrical first fix", "تأسيس الكهرباء"],
    summary: ["Mark every point from the drawing, cut channels, fix conduits and back boxes, and pull the wires.", "حدّد كل النقاط من الرسم، اكسر المسارات، ثبّت الخراطيم والعلب، واسحب الأسلاك."],
    milestones: [
      ["Sockets, switches, data and light points marked", "تحديد أماكن البرايز والمفاتيح والداتا والإضاءة"],
      ["Panel location and circuits planned (AC, kitchen, lighting)", "تحديد مكان اللوحة والدوائر (تكييف، مطبخ، إنارة)"],
      ["Channels cut, conduits fixed with mortar", "حفر المسارات وتثبيت الخراطيم بالمونة"],
      ["Back boxes set flush — not sunk, not proud", "تثبيت علب الماجيك على المستوى — لا غاطسة ولا بارزة"],
      ["Wires pulled through conduits", "تدكيك الأسلاك داخل الخراطيم"],
      ["Circuits tested and routes photographed before plastering", "اختبار الدوائر وتصوير المسارات قبل المحارة"],
    ],
    tips: [
      ["Plan 2–4 sockets per room, plus extra for the reception, kitchen and bathroom appliances.", "خطّط لـ٢–٤ برايز في كل غرفة، وزيادة للريسبشن والمطبخ والحمام."],
      ["Add satellite, phone, internet and AC connections now — they're hard to add later.", "أضف وصلات الدش والتليفون والإنترنت والتكييف الآن — إضافتها لاحقًا صعبة."],
      ["Use certified cables and conduits and balance loads across circuits — never economise here.", "استخدم أسلاكًا وخراطيم معتمدة ووزّع الأحمال على الدوائر — لا توفير هنا."],
      ["Photograph every route before plastering so nobody drills into a cable.", "صوّر كل المسارات قبل المحارة حتى لا يثقبها أحد."],
    ],
    materials: [
      { id: "conduit", item: ["PVC conduit 16 mm", "خراطيم كهرباء ١٦ مم"], basis: "points", rate: 6, unit: U.m, note: ["≈6 m per point", "≈٦ م لكل نقطة"], buy: SHOP.elec, when: bare },
      { id: "boxes", item: ["Back boxes (magic boxes)", "علب ماجيك"], basis: "points", rate: 1, unit: U.pc, note: ["One per socket, switch or light point", "علبة لكل بريزة أو مفتاح أو نقطة إضاءة"], buy: SHOP.elec, when: bare },
      { id: "w15", item: ["Lighting wire 1.5 mm²", "سلك ١.٥ مم² للإنارة"], basis: "lights", rate: 18, unit: U.m, note: ["3 cores × ≈6 m per light", "٣ أسلاك × ≈٦ م لكل نقطة"], buy: SHOP.elec },
      { id: "w25", item: ["Socket wire 2.5 mm²", "سلك ٢.٥ مم² للبرايز"], basis: "sockets", rate: 18, unit: U.m, note: ["3 cores × ≈6 m per socket", "٣ أسلاك × ≈٦ م لكل بريزة"], buy: SHOP.elec },
      { id: "w4", item: ["AC wire 4 mm²", "سلك ٤ مم² للتكييف"], basis: "acPoints", rate: 30, unit: U.m, note: ["Own circuit per AC", "دائرة مستقلة لكل تكييف"], buy: SHOP.elec },
      { id: "data", item: ["Data / TV / phone cable", "كابل داتا ودش وتليفون"], basis: "dataPoints", rate: 15, unit: U.m, note: ["Living room and bedrooms", "المعيشة وغرف النوم"], buy: SHOP.elec },
      { id: "panel", item: ["Distribution board", "لوحة توزيع (تابلوه)"], basis: "one", rate: 1, unit: U.pc, note: ["Sized for all circuits plus spares", "تكفي كل الدوائر مع احتياطي"], buy: SHOP.elec },
    ],
  },
  {
    id: "p3", title: ["Plumbing first fix", "تأسيس السباكة"], semiDone: true,
    summary: ["Fix every fixture position, lay hot and cold supply and the drains with proper falls, then pressure-test.", "حدّد أماكن الأدوات الصحية، مدّ التغذية الساخنة والباردة والصرف بالميول الصحيحة، ثم اختبر بالضغط."],
    milestones: [
      ["Positions fixed: toilet, basin, shower/bath, kitchen sink, washer drains", "تحديد أماكن القاعدة والحوض والشاور/البانيو وحوض المطبخ وصرف الغسالات"],
      ["Toilet type decided (floor or wall-hung)", "تحديد نوع القاعدة (أرضية أو معلقة)"],
      ["Supply pipes laid, separate feed to each bathroom and kitchen", "تمديد التغذية بخط منفصل لكل حمام ومطبخ"],
      ["Drains laid with falls; AC drain separate from bathroom drain", "تمديد الصرف بميول؛ صرف التكييف منفصل عن الحمامات"],
      ["Whole network pressure-tested before closing walls", "اختبار الشبكة بالضغط قبل الإغلاق"],
      ["Test results documented and hidden routes photographed", "توثيق نتائج الاختبارات وتصوير المسارات المخفية"],
    ],
    tips: [
      ["Add a service tap for cleaning and daily needs.", "أضف حنفية خدمة للتنظيف والاستخدام اليومي."],
      ["Apply to the water company early so the connection isn't delayed.", "قدّم طلب توصيل المياه مبكرًا حتى لا يتأخر."],
      ["Use pipes certified for heat and pressure; leaks here affect the whole building.", "استخدم مواسير معتمدة للحرارة والضغط؛ أي تسريب يؤثر على العقار كله."],
      ["In a semi-finished flat the pipes are usually in place — inspect and pressure-test them anyway.", "في الشقة نصف التشطيب المواسير موجودة غالبًا — افحصها واختبرها بالضغط مع ذلك."],
      ["Gas lines are the gas company's or a licensed installer's job — never DIY.", "أعمال الغاز من اختصاص شركة الغاز أو جهة معتمدة، وليست تنفيذًا ذاتيًا."],
    ],
    materials: [
      { id: "ppr", item: ["PPR supply pipe 20–25 mm", "مواسير تغذية PPR ٢٠–٢٥ مم"], basis: "waterPoints", rate: 6, unit: U.m, note: ["≈6 m per water point (hot + cold)", "≈٦ م لكل مخرج مياه"], buy: SHOP.plumb },
      { id: "pprfit", item: ["PPR fittings (elbows, tees, valves)", "وصلات PPR (أكواع، مشتركات، محابس)"], basis: "waterPoints", rate: 4, unit: U.pc, note: ["≈4 per point", "≈٤ لكل مخرج"], buy: SHOP.plumb },
      { id: "upvc", item: ["UPVC drain pipe 2\"–4\"", "مواسير صرف UPVC ٢–٤ بوصة"], basis: "drainPoints", rate: 3, unit: U.m, note: ["≈3 m per drain point, with falls", "≈٣ م لكل نقطة صرف بميول"], buy: SHOP.plumb },
      { id: "fdrain", item: ["Floor drains (traps)", "بلاعات أرضية (جيت)"], basis: "floorDrains", rate: 1, unit: U.pc, note: ["One per wet room", "واحدة لكل مكان رطب"], buy: SHOP.plumb },
      { id: "mixbody", item: ["Concealed (in-wall) mixer bodies", "أجسام خلاطات مدفونة"], basis: "concealedMixers", rate: 1, unit: U.pc, note: ["One per concealed shower, bath or basin mixer you chose", "واحد لكل خلاط مدفون اخترته (شاور، بانيو، حوض)"], buy: SHOP.plumb },
      { id: "frame", item: ["Concealed frame + in-wall cistern (wall-hung or back-to-wall)", "شاسيه + صندوق طرد مدفون (معلقة أو ملاصقة)"], basis: "concealedFrames", rate: 1, unit: U.set, note: ["One per toilet or bidet with an in-wall cistern", "واحد لكل قاعدة أو بيديه بسيفون مدفون"], buy: SHOP.plumb },
      { id: "acdrain", item: ["AC drain pipe", "خرطوم صرف تكييف"], basis: "acPoints", rate: 4, unit: U.m, note: ["Separate from bathroom drains", "منفصل عن صرف الحمامات"], buy: SHOP.plumb },
    ],
  },
  {
    id: "p4", title: ["Door frames & main door", "الحلوق والباب الرئيسي"], semiDone: true,
    summary: ["Fix rough timber frames for doors, windows and balconies, and lock the main door to protect materials on site.", "ركّب الحلوق الخشبية للأبواب والشبابيك والبلكونات، وأمّن الباب الرئيسي لحماية الخامات."],
    milestones: [
      ["Frames fixed plumb and level in every opening", "تثبيت الحلوق رأسيًا وأفقيًا في كل فتحة"],
      ["10–15 cm left at the bottom for the floor finish", "ترك ١٠–١٥ سم من أسفل لارتفاع البلاط"],
      ["Main door fitted with a lock", "تركيب كالون للباب الرئيسي"],
    ],
    tips: [
      ["Mosky (Swedish pine) is the preferred timber for frames; Aro or Azizi also work.", "الخشب الموسكي الأفضل للحلوق، ويمكن استخدام الأرو أو العزيزي."],
      ["Let the frame run below the finished floor level so it stays rigid after tiling.", "اجعل الحلق ينزل أسفل منسوب البلاط النهائي ليبقى ثابتًا بعد التبليط."],
      ["Remove and store any temporary doors before plastering to protect them.", "فكّ أي أبواب مؤقتة وخزّنها قبل المحارة لحمايتها."],
    ],
    materials: [
      { id: "frames", item: ["Timber door frames (Mosky)", "حلوق خشب موسكي"], basis: "doors", rate: 1, unit: U.pc, note: ["One per doorway", "واحد لكل فتحة باب"], buy: SHOP.wood, when: bare },
      { id: "lock", item: ["Site lock for the main door", "كالون الباب الرئيسي"], basis: "one", rate: 1, unit: U.pc, note: ["Secures the site", "لتأمين الموقع"], buy: SHOP.diy },
    ],
  },
  {
    id: "p5", title: ["Plastering", "المحارة"], semiDone: true,
    summary: ["Spatter coat, dots and screeds, fill and finish — straight walls decide how good the paint looks.", "طرطشة، بؤج وأوتار، ملء وتنعيم — استقامة الحوائط تحدد جودة الدهان."],
    milestones: [
      ["Sand, cement and gypsum delivered in one go", "توريد الرمل والأسمنت والجبس دفعة واحدة"],
      ["Spatter coat on all walls", "طرطشة كل الحوائط"],
      ["Dots and screeds set for straight, square walls", "عمل البؤج والأوتار لضبط الاستقامة والزوايا"],
      ["Walls filled and finished; corners, frames and boxes closed", "ملء وتنعيم؛ تقفيل الأركان وحول الحلوق والعلب"],
      ["Watered for 7 days and checked with a level", "رش بالمياه ٧ أيام والتأكد بميزان المياه"],
      ["Ceilings and cornices plastered", "محارة الأسقف والكرانيش"],
    ],
    tips: [
      ["Hoisting all materials at once with a winch saves about 40% of labour on upper floors.", "رفع الخامات مرة واحدة بالونش يوفر نحو ٤٠٪ من العمالة في الأدوار العليا."],
      ["Spray the plaster with water for at least 7 days in a row to strengthen it.", "رش المحارة بالمياه ٧ أيام متتالية على الأقل لزيادة تماسكها."],
      ["Test flatness with a string line or spirit level at several points on each wall.", "اختبر الاستواء بشد خيط أو ميزان مياه على عدة نقاط في كل حائط."],
    ],
    materials: [
      { id: "mortar", item: ["Plaster mortar (sand + cement)", "مونة محارة (رمل + أسمنت)"], basis: "plasterArea", rate: 0.0165, unit: U.m3, note: ["Walls (less openings) + ceilings × 1.5 cm avg + 10%; the mix and bags follow your engineer's spec", "الحوائط (بعد خصم الفتحات) + الأسقف × ١.٥ سم متوسط + ١٠٪؛ الخلطة وعدد الشكاير حسب مواصفات المهندس"], buy: SHOP.build, when: bare },
      { id: "mesh", item: ["Plaster mesh for joints & corners", "شبك محارة للوصلات والزوايا"], basis: "perimeter", rate: 1, unit: U.m, note: ["Where walls meet columns and beams", "عند التقاء الحوائط بالأعمدة والكمرات"], buy: SHOP.build, when: bare },
    ],
  },
  {
    id: "p6", title: ["Waterproofing kitchen & bathrooms", "عزل المطبخ والحمامات"],
    summary: ["Seal wet-room floors and the base of walls, then flood-test for 48 hours before anything covers it.", "اعزل أرضيات الأماكن الرطبة وأسفل الحوائط، ثم اختبر بالغمر ٤٨ ساعة قبل التغطية."],
    milestones: [
      ["Wet rooms cleaned completely", "تنظيف الحمامات والمطبخ تمامًا"],
      ["\"Bottle-neck\" fillet made at wall–floor joints", "عمل رقبة الزجاجة عند التقاء الحوائط بالأرضية"],
      ["Membrane or two crossed coats applied", "تنفيذ اللفائف أو وجهين متعامدين"],
      ["48-hour flood test passed — no drop, no damp below", "اجتياز اختبار الغمر ٤٨ ساعة — لا نقص ولا نشع"],
      ["Thin protective screed laid over the membrane", "طبقة حماية خرسانية خفيفة فوق العزل"],
    ],
    tips: [
      ["If the water level drops noticeably, the membrane leaks: redo it and test again.", "إذا نقص منسوب المياه بشكل ملحوظ فالعزل يسرّب: أعده واختبر مجددًا."],
      ["Check the bathroom's outer walls and the ceiling of the flat below during the test.", "راقب الحوائط الخارجية للحمام وسقف الدور السفلي أثناء الاختبار."],
    ],
    materials: [
      { id: "bit", item: ["Bitumen membrane rolls", "لفائف بيتومين (أنسومات)"], basis: "wetUpstand", rate: 0.115, unit: U.roll, note: ["Floor + 30 cm upstand, 15% overlap", "الأرضية + ٣٠ سم على الحوائط، ١٥٪ تراكب"], buy: SHOP.water, when: (a) => a.waterproof === "bitumen" || a.waterproof === "both" },
      { id: "primer", item: ["Bitumen primer", "برايمر بيتوميني"], basis: "wetUpstand", rate: 0.3, unit: U.L, note: ["≈0.3 L/m²", "≈٠.٣ لتر/م²"], buy: SHOP.water, when: (a) => a.waterproof === "bitumen" || a.waterproof === "both" },
      { id: "roofwp", item: ["Roof waterproofing membrane", "لفائف عزل الروف"], basis: "roofArea", rate: 0.115, unit: U.roll, note: ["Roof area + 15% overlap and upstands", "مساحة الروف + ١٥٪ تراكب ورفرف"], buy: SHOP.water },
      { id: "roofins", item: ["Roof thermal insulation boards (XPS)", "ألواح عزل حراري للروف (XPS)"], basis: "roofArea", rate: 1.05, unit: U.m2, note: ["Under the screed and tiles", "أسفل الميول والبلاط"], buy: SHOP.water },
      { id: "cemwp", item: ["Cementitious waterproofing", "عزل أسمنتي"], basis: "wetUpstand", rate: 3, unit: U.kg, note: ["Two crossed coats ≈3 kg/m²", "وجهان متعامدان ≈٣ كغ/م²"], buy: SHOP.water, when: (a) => a.waterproof === "cement" || a.waterproof === "both" },
      { id: "protect", item: ["Cement for protective screed", "أسمنت لطبقة الحماية"], basis: "wetFloor", rate: 0.15, unit: U.bag, note: ["Thin screed over the membrane", "طبقة خفيفة فوق العزل"], buy: SHOP.build, when: (a) => a.waterproof !== "none" },
    ],
  },
  {
    id: "p7", title: ["Ceilings & gypsum work", "الأسقف وأعمال الجبس"],
    summary: ["Cornices and gypsum-board features with light coves and spots, finished before any final paint.", "كرانيش وتجاليد جبس بورد ببيت نور وسبوتات، قبل الدهان النهائي."],
    milestones: [
      ["Ceiling design and light positions approved", "اعتماد تصميم السقف وأماكن الإضاءة"],
      ["Frames and boards fixed, or cornices installed", "تركيب الهياكل والألواح أو الكرانيش"],
      ["Joints taped and sanded, especially at corners", "معالجة الوصلات وصنفرتها خاصة في الأركان"],
      ["Light openings cut as each room's ceiling is finished", "فتح فتحات الإضاءة بعد انتهاء سقف كل غرفة"],
      ["AC drains, ducts and maintenance hatches in place before closing", "صرف التكييف ومجاريه وفتحات الصيانة قبل إغلاق السقف"],
    ],
    tips: [
      ["Plaster (مصيص) suits cornices; gypsum board suits dropped features and light coves.", "المصيص للكرانيش، والجبس بورد للتجاليد وبيت النور."],
      ["Keep designs simple — heavy detail makes rooms feel smaller.", "اجعل التصميم بسيطًا — التفاصيل الكثيرة تُصغّر المساحة."],
      ["Use moisture-resistant (green) board in bathrooms.", "استخدم ألواحًا مقاومة للرطوبة (الخضراء) في الحمامات."],
      ["Gypsum board alone doesn't guarantee sound or heat insulation — that depends on the whole system.", "الجبس بورد وحده لا يحقق العزل الصوتي أو الحراري؛ ذلك يعتمد على النظام كاملًا."],
    ],
    materials: [
      { id: "board", item: ["Gypsum board 1.2 × 2.4 m", "ألواح جبس بورد ١.٢×٢.٤ م"], basis: "featureCeiling", rate: 0.38, unit: U.sheet, note: ["≈40% of dry-room ceilings, +10%", "≈٤٠٪ من أسقف الغرف +١٠٪"], buy: SHOP.gyps, when: (a) => a.ceiling === "gypsum" },
      { id: "greenboard", item: ["Moisture-resistant board", "ألواح مقاومة للرطوبة"], basis: "wetCeiling", rate: 0.38, unit: U.sheet, note: ["Bathroom ceilings", "أسقف الحمامات"], buy: SHOP.gyps, when: (a) => a.ceiling === "gypsum" },
      { id: "studs", item: ["Metal studs & channels", "قطاعات صاج (مجاري وقوائم)"], basis: "featureCeiling", rate: 3, unit: U.m, note: ["≈3 m per m² of feature", "≈٣ م لكل م²"], buy: SHOP.gyps, when: (a) => a.ceiling === "gypsum" },
      { id: "cornice", item: ["Cornice (gypsum or foam)", "كرانيش جبس أو فيوتك"], basis: "dryPerimeter", rate: 1.05, unit: U.m, note: ["Room perimeters +5%", "محيط الغرف +٥٪"], buy: SHOP.gyps, when: (a) => a.ceiling !== "plain" },
    ],
  },
  {
    id: "p8", title: ["Paint preparation", "تحضير الدهانات"],
    summary: ["Sealer, two to three coats of putty with sanding, then primer — hold the final coat until the end.", "سيلر، ثم ٢–٣ سكاكين معجون مع الصنفرة، ثم البطانة — والوجه النهائي في آخر المراحل."],
    milestones: [
      ["Two coats of sealer", "وجهان سيلر"],
      ["2–3 coats of putty, sanded between coats", "٢–٣ سكاكين معجون مع الصنفرة"],
      ["Colour sample tested on a wall in the flat's own light", "تجربة عينة اللون على حائط في إضاءة الشقة"],
      ["Primer coat in the chosen colour", "البطانة باللون المختار"],
    ],
    tips: [
      ["Sealer strengthens plaster and stops it drinking the paint.", "السيلر يقوّي المحارة ويقلل امتصاصها للدهان."],
      ["Stop at primer: the final coat comes after floors and doors so it isn't scratched.", "توقف عند البطانة: الوجه النهائي بعد الأرضيات والأبواب حتى لا يُخدش."],
    ],
    materials: [
      { id: "sealer", item: ["Sealer", "سيلر"], basis: "paintArea", rate: 0.2, unit: U.L, note: ["2 coats ≈10 m²/L each", "وجهان ≈١٠ م²/لتر"], buy: SHOP.paint },
      { id: "putty", item: ["Wall putty", "معجون"], basis: "paintArea", rate: 1.2, unit: U.kg, note: ["2–3 coats", "٢–٣ سكاكين"], buy: SHOP.paint },
      { id: "sandp", item: ["Sandpaper sheets", "ورق صنفرة"], basis: "paintArea", rate: 0.1, unit: U.pc, note: ["≈1 sheet per 10 m²", "≈ورقة لكل ١٠ م²"], buy: SHOP.paint },
      { id: "prim", item: ["Primer (base coat)", "بطانة"], basis: "paintArea", rate: 0.1, unit: U.L, note: ["1 coat ≈10 m²/L", "وجه واحد ≈١٠ م²/لتر"], buy: SHOP.paint },
    ],
  },
  {
    id: "p9", title: ["Floors & wall tiles", "الأرضيات وسيراميك الحوائط"],
    summary: ["Lay floors over a level base, set wet-room floors 2 cm lower, tile bathroom and kitchen walls, fix skirting, then protect.", "ركّب الأرضيات على قاعدة مستوية، الأماكن الرطبة أوطى ٢ سم، بلّط حوائط الحمام والمطبخ، ركّب الوزرة، ثم احمِ الأرضيات."],
    milestones: [
      ["Floor level and falls to drains checked", "التأكد من ميزان الأرض والميول للبلاعات"],
      ["Dry-room floors laid", "تركيب أرضيات الغرف"],
      ["Wet-room floors laid 2 cm lower after the flood test", "تبليط الأماكن الرطبة أوطى ٢ سم بعد اختبار العزل"],
      ["Bathroom and kitchen wall tiles laid", "تركيب سيراميك حوائط الحمام والمطبخ"],
      ["8 cm skirting fixed and level", "تركيب وزرة ٨ سم مستوية"],
      ["Floors protected with gypsum or cardboard", "حماية الأرضيات بالجبس أو الكرتون"],
    ],
    tips: [
      ["Dry-lay a row first and set the grout joints so cuts at the edges look even.", "رصّ صفًا على الناشف واضبط العراميس حتى تتناسق القطع عند الأطراف."],
      ["Buy all tiles from one production batch — shades vary.", "اشترِ كل البلاط من دفعة إنتاج واحدة — الدرجات تختلف."],
      ["HDF goes over a foam underlay for sound and moisture, click-fitted.", "الـHDF يُركّب بالتعشيق فوق فوم عازل للصوت والرطوبة."],
      ["Keep a few spare tiles from the same batch for future repairs.", "احتفظ ببعض البلاطات الاحتياطية من نفس التشغيلة للإصلاحات المستقبلية."],
      ["Buy by the box: divide the order area by the box coverage and round up.", "اشترِ بالصندوق: اقسم المساحة المطلوبة على تغطية الصندوق وقرّب لأعلى."],
    ],
    materials: [
      { id: "porc", item: ["Porcelain tiles (rooms)", "بورسلين للغرف"], basis: "dryFloor", rate: 1.15, unit: U.m2, note: ["+15% waste; round up to full boxes", "+١٥٪ هالك؛ قرّب لعدد كراتين كامل"], buy: SHOP.tile, when: (a) => a.dryFloor === "porcelain" },
      { id: "cer", item: ["Ceramic tiles (rooms)", "سيراميك للغرف"], basis: "dryFloor", rate: 1.15, unit: U.m2, note: ["+15% waste; round up to full boxes", "+١٥٪ هالك؛ قرّب لعدد كراتين كامل"], buy: SHOP.tile, when: (a) => a.dryFloor === "ceramic" },
      { id: "hdf", item: ["HDF laminate 8 mm", "أرضيات HDF ٨ مم"], basis: "dryFloor", rate: 1.08, unit: U.m2, note: ["+8% waste", "+٨٪ هالك"], buy: SHOP.floor, when: (a) => a.dryFloor === "hdf" },
      { id: "foam", item: ["Foam underlay", "فوم عازل"], basis: "dryFloor", rate: 1.05, unit: U.m2, note: ["Under HDF", "أسفل الـHDF"], buy: SHOP.floor, when: (a) => a.dryFloor === "hdf" },
      { id: "marb", item: ["Marble slabs (rooms)", "رخام للغرف"], basis: "dryFloor", rate: 1.12, unit: U.m2, note: ["+12% for cuts", "+١٢٪ هالك"], buy: SHOP.stone, when: (a) => a.dryFloor === "marble" },
      { id: "wetf", item: ["Wet-room floor tiles (anti-slip)", "بلاط أرضيات الحمام والمطبخ (ضد الانزلاق)"], basis: "wetFloor", rate: 1.15, unit: U.m2, note: ["+15% waste; round up to full boxes", "+١٥٪ هالك؛ قرّب لعدد كراتين كامل"], buy: SHOP.tile },
      { id: "wallt", item: ["Wall tiles (bathroom & kitchen)", "سيراميك حوائط (حمام ومطبخ)"], basis: "tileWall", rate: 1.15, unit: U.m2, note: ["+15% waste for wall cuts", "+١٥٪ هالك لقص الحوائط"], buy: SHOP.tile },
      { id: "fsand", item: ["Sand for floor bedding", "رمل فرش البلاط"], basis: "tiledFloor", rate: 0.05, unit: U.m3, note: ["≈5 cm bed under tiles", "فرشة ≈٥ سم أسفل البلاط"], buy: SHOP.build },
      { id: "fcem", item: ["Grey cement for floors", "أسمنت أسود للأرضيات"], basis: "tiledFloor", rate: 0.22, unit: U.bag, note: ["Estimate ≈0.22 bag/m² of tiled floor", "تقدير ≈٠٫٢٢ شيكارة/م² من البلاط"], buy: SHOP.build },
      { id: "adh", item: ["Tile adhesive (walls)", "لاصق سيراميك (حوائط)"], basis: "tileWall", rate: 5, unit: U.kg, note: ["≈5 kg/m²", "≈٥ كغ/م²"], buy: SHOP.tile },
      { id: "white", item: ["White cement / grout", "أسمنت أبيض / روبة"], basis: "tiledFloor", rate: 0.3, unit: U.kg, note: ["For joints", "للعراميس"], buy: SHOP.build },
      { id: "outtile", item: ["Outdoor anti-slip tiles or pavers", "بلاط خارجي مانع للانزلاق أو إنترلوك"], basis: "outdoorFloor", rate: 1.08, unit: U.m2, note: ["Garden and roof floors, +8% cuts", "أرضيات الحديقة والروف، +٨٪ هالك"], buy: SHOP.tile },
      { id: "grass", item: ["Grass (natural rolls or artificial turf)", "نجيل (طبيعي أو صناعي)"], basis: "lawnArea", rate: 1.05, unit: U.m2, note: ["Lawn area you placed, +5%", "مساحة النجيل التي وضعتها +٥٪"], buy: ["Garden centre", "مشتل"] },
      { id: "treads", item: ["Stair treads and risers (marble, granite or wood)", "درجات وقوائم السلم (رخام أو جرانيت أو خشب)"], basis: "stairTreads", rate: 1, unit: U.pc, note: ["From the staircase you placed", "حسب السلم الذي وضعته"], buy: ["Marble yard or stair workshop", "مصنع رخام أو ورشة سلالم"] },
      { id: "skirt", item: ["Skirting 8 cm", "وزرة ٨ سم"], basis: "dryPerimeter", rate: 1.1, unit: U.m, note: ["Room perimeters +10%", "محيط الغرف +١٠٪"], buy: SHOP.tile },
      { id: "cover", item: ["Floor protection (cardboard)", "كرتون لحماية الأرضيات"], basis: "floor", rate: 1.05, unit: U.m2, note: ["Until handover", "حتى التسليم"], buy: SHOP.diy },
    ],
  },
  {
    id: "p10", title: ["Windows & door leaves", "الشبابيك وضلف الأبواب"],
    summary: ["Install aluminium or UPVC windows, then hang door leaves on their frames with hinges, locks and handles.", "ركّب شبابيك الألوميتال أو UPVC، ثم علّق ضلف الأبواب بالمفصلات والكوالين والأوكر."],
    milestones: [
      ["Windows and balcony doors installed", "تركيب الشبابيك وأبواب البلكونات"],
      ["Door leaves hung on frames", "تركيب ضلف الأبواب على الحلوق"],
      ["Hinges, locks and handles fitted", "تركيب المفصلات والكوالين والأوكر"],
      ["Every door and window opens and locks smoothly", "كل باب وشباك يفتح ويغلق بسلاسة"],
    ],
    tips: [
      ["Wooden doors are painted before hardware is fitted.", "تُدهن الأبواب الخشبية قبل تركيب الإكسسوارات."],
      ["Buy good, durable hardware — it wears with daily use.", "اشترِ إكسسوارات متينة — تُستهلك مع الاستخدام اليومي."],
      ["Hanging leaves late keeps them free of knocks from earlier work.", "تأخير تركيب الضلف يحميها من الخدوش."],
    ],
    materials: [
      { id: "alu", item: ["Aluminium windows", "شبابيك ألوميتال"], basis: "windows", rate: 1, unit: U.pc, note: ["One per room opening; confirm sizes on site", "شباك لكل غرفة؛ أكّد المقاسات بالموقع"], buy: SHOP.alu, when: (a) => a.windows === "aluminium" },
      { id: "upvcw", item: ["UPVC double-glazed windows", "شبابيك UPVC زجاج مزدوج"], basis: "windows", rate: 1, unit: U.pc, note: ["One per room opening", "شباك لكل غرفة"], buy: SHOP.alu, when: (a) => a.windows === "upvc" },
      { id: "leaf", item: ["Internal door leaves", "ضلف أبواب داخلية"], basis: "intDoors", rate: 1, unit: U.pc, note: ["Per doorway", "لكل فتحة"], buy: SHOP.wood },
      { id: "main", item: ["Main / security door", "باب رئيسي مصفح"], basis: "one", rate: 1, unit: U.pc, note: ["Steel-core recommended", "يُفضّل مصفح"], buy: SHOP.wood },
      { id: "hw", item: ["Hinges, lock & handle sets", "أطقم مفصلات وكالون وأوكرة"], basis: "doors", rate: 1, unit: U.set, note: ["One per door", "طقم لكل باب"], buy: SHOP.diy },
    ],
  },
  {
    id: "p11", title: ["Final paint coat", "الوجه النهائي للدهانات"],
    summary: ["Cover floors, doors and windows, then two final coats on ceilings and walls.", "غلّف الأرضيات والأبواب والشبابيك، ثم وجهين نهائيين للأسقف والحوائط."],
    milestones: [
      ["Floors, doors and windows covered", "تغليف الأرضيات والأبواب والشبابيك"],
      ["Two final coats on ceilings", "وجهان نهائيان للأسقف"],
      ["Two final coats on walls", "وجهان نهائيان للحوائط"],
      ["Colour checked in daylight and at night", "مراجعة اللون نهارًا وليلًا"],
    ],
    tips: [
      ["Paint ceilings first, then walls.", "ادهن الأسقف أولًا ثم الحوائط."],
      ["Buy each colour in one batch and keep a labelled tin for touch-ups.", "اشترِ كل لون من تشغيلة واحدة واحتفظ بعبوة للترميم."],
    ],
    materials: [
      { id: "plastic", item: ["Plastic (emulsion) wall paint", "دهان بلاستيك للحوائط"], basis: "mainPaintWall", rate: 0.21, unit: U.L, note: ["2 coats at ≈10 m²/L per coat +7%; use the coverage on your tin", "وجهان بتغطية ≈١٠ م²/لتر للوجه +٧٪؛ استخدم التغطية المكتوبة على العبوة"], buy: SHOP.paint, when: (a) => a.paint !== "washable" },
      { id: "wash", item: ["Washable satin wall paint", "دهان قابل للغسيل"], basis: "mainPaintWall", rate: 0.21, unit: U.L, note: ["2 coats at ≈10 m²/L per coat +7%; use the coverage on your tin", "وجهان بتغطية ≈١٠ م²/لتر للوجه +٧٪؛ استخدم التغطية المكتوبة على العبوة"], buy: SHOP.paint, when: (a) => a.paint === "washable" },
      { id: "wetpaint", item: ["Moisture-resistant paint (bathrooms & kitchen)", "دهان مقاوم للرطوبة (الحمامات والمطبخ)"], basis: "wetPaintArea", rate: 0.21, unit: U.L, note: ["Walls above the tiles and ceilings of wet areas, 2 coats", "الحوائط فوق السيراميك وأسقف الأماكن الرطبة، وجهين"], buy: SHOP.paint, when: (a) => a.wetPaint === "yes" },
      { id: "accent", item: ["Wallpaper or decorative paint (feature walls)", "ورق حائط أو دهان ديكوري (حائط مميز)"], basis: "accentWall", rate: 1.1, unit: U.m2, note: ["One wall per living room and bedroom", "حائط في كل معيشة وغرفة نوم"], buy: SHOP.paint, when: (a) => a.paint === "accent" },
      { id: "ceil", item: ["Ceiling paint", "دهان أسقف"], basis: "ceiling", rate: 0.21, unit: U.L, note: ["2 coats at ≈10 m²/L per coat +7%; use the coverage on your tin", "وجهان بتغطية ≈١٠ م²/لتر للوجه +٧٪؛ استخدم التغطية المكتوبة على العبوة"], buy: SHOP.paint },
      { id: "mask", item: ["Masking tape & cover film", "شريط ونايلون تغليف"], basis: "floor", rate: 1.1, unit: U.m2, note: ["Covers floors and openings", "لتغطية الأرضيات والفتحات"], buy: SHOP.paint },
    ],
  },
  {
    id: "p12", title: ["Electrical finishing & lighting", "تشطيب الكهرباء والإضاءة"],
    summary: ["Breakers in the panel, socket and switch plates, light fittings — chandeliers last — then test every circuit.", "القواطع في اللوحة، وشوش البرايز والمفاتيح، ووحدات الإضاءة — والنجف أخيرًا — ثم اختبار كل دائرة."],
    milestones: [
      ["Breakers fitted and labelled in the panel", "تركيب القواطع وتسميتها في اللوحة"],
      ["Socket and switch plates fitted", "تركيب وشوش البرايز والمفاتيح"],
      ["Light fittings installed and tested", "تركيب وحدات الإضاءة وتجربتها"],
      ["Loads and breakers tested", "اختبار الأحمال والقواطع"],
      ["Chandeliers hung after all other work", "تركيب النجف بعد انتهاء كل الأعمال"],
      ["Electricity and phone service requested", "تقديم طلب توصيل الكهرباء والتليفون"],
    ],
    tips: [
      ["Pick one colour temperature (e.g. warm white 3000K) across the home for a calm look.", "اختر درجة لون واحدة (مثل أبيض دافئ ٣٠٠٠K) في كل البيت."],
      ["Apply for the electricity connection early to avoid delays.", "قدّم طلب توصيل الكهرباء مبكرًا لتجنب التأخير."],
    ],
    materials: [
      { id: "breakers", item: ["Circuit breakers", "قواطع كهرباء"], basis: "circuits", rate: 1, unit: U.pc, note: ["One per circuit", "واحد لكل دائرة"], buy: SHOP.elec },
      { id: "sock", item: ["Socket outlets", "برايز"], basis: "sockets", rate: 1, unit: U.pc, note: ["Rooms + placed appliances", "الغرف + الأجهزة المضافة"], buy: SHOP.elec },
      { id: "sw", item: ["Light switches", "مفاتيح إضاءة"], basis: "switches", rate: 1, unit: U.pc, note: ["By room use", "حسب استخدام الغرفة"], buy: SHOP.elec },
      { id: "dataout", item: ["Data / TV / phone outlets", "مخارج داتا ودش وتليفون"], basis: "dataPoints", rate: 2, unit: U.pc, note: ["2 per living room and bedroom", "٢ لكل معيشة وغرفة نوم"], buy: SHOP.elec },
      { id: "lights", item: ["Ceiling lights / chandeliers", "وحدات إضاءة / نجف"], basis: "lights", rate: 1, unit: U.pc, note: ["≈1 per 8 m²", "≈واحدة لكل ٨ م²"], buy: SHOP.elec },
      { id: "spots", item: ["LED spotlights", "سبوتات LED"], basis: "spots", rate: 1, unit: U.pc, note: ["≈1 per 1.5 m² of gypsum ceiling", "≈واحد لكل ١.٥ م²"], buy: SHOP.elec, when: (a) => a.ceiling === "gypsum" },
      { id: "strip", item: ["LED strip for light coves", "شريط LED لبيت النور"], basis: "dryPerimeter", rate: 0.6, unit: U.m, note: ["Along cove runs", "على طول بيت النور"], buy: SHOP.elec, when: (a) => a.ceiling === "gypsum" },
    ],
  },
  {
    id: "p13", title: ["Plumbing finishing, kitchen & gas", "تشطيب السباكة والمطبخ والغاز"],
    summary: ["Fit sanitaryware, mixers and the heater, install kitchen cabinets and countertop, and connect gas — testing each piece.", "ركّب الأدوات الصحية والخلاطات والسخان، والمطبخ والرخامة، وصِّل الغاز — مع تجربة كل قطعة."],
    milestones: [
      ["Toilets, basins and shower/bath fitted", "تركيب القواعد والأحواض والشاور/البانيو"],
      ["Mixers, accessories and mirrors fitted", "تركيب الخلاطات والإكسسوارات والمرايا"],
      ["Water heater connected", "توصيل السخان"],
      ["Kitchen cabinets and countertop installed", "تركيب وحدات المطبخ والرخامة"],
      ["Gas line planned with the gas company and connected", "تخطيط خط الغاز مع الشركة وتوصيله"],
      ["Final leak test — pressure, or 48 h flood", "اختبار تسريب نهائي — ضغط أو غمر ٤٨ ساعة"],
    ],
    tips: [
      ["Buy bathroom fittings after paint and floors so they aren't broken or damaged.", "اشترِ خامات الحمام بعد الدهانات والأرضيات حتى لا تتعرض للكسر."],
      ["Test each piece before you accept it from the plumber.", "جرّب كل قطعة قبل استلامها من السباك."],
      ["Plan cooker, oven and heater positions so gas runs are neat and out of sight.", "نسّق أماكن البوتاجاز والفرن والسخان لتكون وصلات الغاز أنيقة."],
    ],
    materials: [
      { id: "mixers", item: ["Mixers (basin, sink, shower)", "خلاطات (حوض، مطبخ، شاور)"], basis: "mixers", rate: 1, unit: U.pc, note: ["From the fixtures you placed", "حسب القطع المضافة في غرفك"], buy: SHOP.plumb },
      { id: "angle", item: ["Angle valves & flexible hoses", "محابس زاوية وخراطيم مرنة"], basis: "waterPoints", rate: 1, unit: U.set, note: ["One per water point", "طقم لكل مخرج"], buy: SHOP.plumb },
      { id: "acc", item: ["Bathroom accessories set", "طقم إكسسوارات حمام"], basis: "bathrooms", rate: 1, unit: U.set, note: ["Towel bar, hooks, paper holder", "شماعة، علاقات، حامل مناديل"], buy: SHOP.plumb },
      { id: "granite", item: ["Granite countertop", "رخامة جرانيت"], basis: "counterRun", rate: 1, unit: U.m, note: ["Length of base units you placed", "طول الوحدات السفلية المضافة"], buy: SHOP.stone, when: (a) => a.counter === "granite" },
      { id: "marblec", item: ["Marble countertop", "رخامة رخام"], basis: "counterRun", rate: 1, unit: U.m, note: ["Length of base units you placed", "طول الوحدات السفلية المضافة"], buy: SHOP.stone, when: (a) => a.counter === "marble" },
      { id: "quartz", item: ["Quartz countertop", "رخامة كوارتز"], basis: "counterRun", rate: 1, unit: U.m, note: ["Length of base units you placed", "طول الوحدات السفلية المضافة"], buy: SHOP.kitchen, when: (a) => a.counter === "quartz" },
      { id: "rail", item: ["Stair handrail (glass or metal)", "درابزين السلم (زجاج أو حديد)"], basis: "handrail", rate: 1, unit: U.m, note: ["Along the open side of each flight", "على الجانب المفتوح لكل قلبة"], buy: ["Ironwork or aluminium workshop", "ورشة حدادة أو ألوميتال"] },
      { id: "lift", item: ["Home elevator — supply and install", "مصعد منزلي — توريد وتركيب"], basis: "elevators", rate: 1, unit: U.set, note: ["Price by quotation; ask about the maintenance contract", "السعر بعرض؛ اسأل عن عقد الصيانة"], buy: ["Elevator company", "شركة مصاعد"] },
      { id: "gas", item: ["Gas connection points", "مخارج غاز"], basis: "gasPoints", rate: 1, unit: U.pc, note: ["Gas cooker or hob, gas heater, gas BBQ", "بوتاجاز أو مسطح غاز، سخان غاز، شواية غاز"], buy: SHOP.gas },
      { id: "sil", item: ["Sanitary silicone", "سيليكون صحي"], basis: "wetRooms", rate: 2, unit: U.tube, note: ["Around basins, trays and worktops", "حول الأحواض والشاور والرخامة"], buy: SHOP.plumb },
    ],
  },
  {
    id: "p14", title: ["Cleaning, snagging & move-in", "التنظيف والاستلام والفرش"],
    summary: ["Remove protection, deep-clean, walk every room to list and fix defects, then furnish.", "أزل طبقات الحماية، نظّف بالكامل، راجع كل غرفة وأصلح الملاحظات، ثم افرش."],
    milestones: [
      ["Protection removed from floors and doors", "إزالة الحماية من الأرضيات والأبواب"],
      ["Deep clean of floors, walls, glass and doors", "تنظيف شامل للأرضيات والحوائط والزجاج والأبواب"],
      ["Snag list written with photos, who fixes it and by when", "قائمة ملاحظات بالصور والمسؤول وموعد المعالجة"],
      ["Snags fixed and re-inspected before the final payment", "إصلاح الملاحظات وإعادة الفحص قبل الدفعة الأخيرة"],
      ["Warranties, invoices and drawings of hidden routes filed", "حفظ الضمانات والفواتير ورسومات المسارات"],
      ["Furniture, curtains and accessories placed", "تنسيق الأثاث والستائر والإكسسوارات"],
    ],
    tips: [
      ["A professional clean reveals defects hidden under construction dust.", "التنظيف الاحترافي يكشف عيوبًا تخفيها مخلفات التشطيب."],
      ["Hold a torch flat against each wall — it shows every bump.", "وجّه كشافًا موازيًا لكل حائط — سيكشف أي نتوء."],
    ],
    materials: [
      { id: "touch", item: ["Touch-up paint kit", "طقم دهان للترميم"], basis: "one", rate: 1, unit: U.set, note: ["Keep leftover paint labelled", "احتفظ ببقايا الدهان مع ملصق"], buy: SHOP.paint },
      { id: "clean", item: ["Post-construction cleaning supplies", "مستلزمات تنظيف ما بعد التشطيب"], basis: "one", rate: 1, unit: U.set, note: ["Or hire a cleaning company", "أو استعن بشركة تنظيف"], buy: SHOP.diy },
      { id: "curt", item: ["Curtain rails & curtains", "مجاري وستائر"], basis: "windows", rate: 1, unit: U.set, note: ["One per window", "طقم لكل شباك"], buy: SHOP.diy },
    ],
  },
];

export function qtyOf(m: Mat, q: Qty): number {
  const v = q[m.basis] * m.rate;
  if (v <= 0) return 0;
  return v < 10 ? Math.ceil(v * 10) / 10 : Math.ceil(v);
}

export const isSkipped = (s: Step, a: Answers | null) => !!s.semiDone && a?.state === "semi";

/** Materials that apply to this step for these answers, with quantities. */
export function stepMaterials(s: Step, a: Answers, q: Qty) {
  if (isSkipped(s, a)) return [];
  return s.materials
    .filter((m) => !m.when || m.when(a))
    .map((m) => ({ m, qty: qtyOf(m, q) }))
    .filter((r) => r.qty > 0);
}

// ---------------- Budget ----------------

/** Planning ranges per net m² (EGP, 2026) combining published Egyptian market guides. */
export const LEVEL_PRICE: Record<Answers["level"], { low: number; high: number | null }> = {
  economy: { low: 3000, high: 5000 },
  lux: { low: 4500, high: 8000 },
  super: { low: 6500, high: 12000 },
  ultra: { low: 9000, high: null },
};

export const BUDGET_SPLIT: { label: Bi; low: number; high: number }[] = [
  { label: ["Electrics, plumbing & waterproofing", "الكهرباء والسباكة والعزل"], low: 20, high: 25 },
  { label: ["Plaster, gypsum & paint", "المحارة والجبس والدهانات"], low: 20, high: 25 },
  { label: ["Floors & wall tiles", "الأرضيات والحوائط"], low: 20, high: 30 },
  { label: ["Doors, windows & carpentry", "الأبواب والشبابيك والنجارة"], low: 10, high: 20 },
  { label: ["Fixtures & final fittings", "الأدوات والتركيبات النهائية"], low: 10, high: 15 },
];

export function budgetOf(netArea: number, a: Answers) {
  const p = LEVEL_PRICE[a.level];
  const low = netArea * p.low;
  const high = p.high === null ? null : netArea * p.high;
  return { perM2: p, low, high, contLow: low * 0.1, contHigh: (high ?? low) * 0.15 };
}
