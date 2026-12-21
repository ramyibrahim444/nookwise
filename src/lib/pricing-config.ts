// One place for every costing constant: waste allowances, the hidden-cost
// (logistics) percentage, finishing-level factors, tile sizes and box contents,
// window/door profile prices, supplier discounts, cost categories and project
// phases. Amounts are EGP. Expert mode stores overrides per project and admins
// can store site-wide overrides; `resolvePricing` merges them over these defaults.
import type { Bi } from "@/lib/nook-catalog";

export const CURRENCY = "EGP";

// ---------------- Categories & phases ----------------

/** Estimate categories, in the order they are shown. */
export type CostCategory = "demolition" | "mep" | "plaster" | "floorsWalls" | "carpentry" | "fixtures" | "hidden";

export const COST_CATEGORIES: { id: CostCategory; label: Bi; hint: Bi }[] = [
  { id: "demolition", label: ["Demolition & new brickwork", "الهدم والمباني الجديدة"], hint: ["Walls you remove or build in the building-changes stage, and openings cut in existing walls.", "الحوائط التي تهدمها أو تبنيها في مرحلة تعديلات المباني، والفتحات الجديدة في الحوائط القائمة."] },
  { id: "mep", label: ["Electrical & plumbing", "الكهرباء والسباكة"], hint: ["Wiring, points and boards, water and drain pipes, gas and wet-area waterproofing.", "الأسلاك والنقاط واللوحات، مواسير المياه والصرف، الغاز وعزل الأماكن الرطبة."] },
  { id: "plaster", label: ["Plastering & gypsum", "المحارة والجبس"], hint: ["Plaster on walls and ceilings, gypsum-board ceilings and cornices.", "محارة الحوائط والأسقف، الأسقف المعلقة (جبس بورد) والكرانيش."] },
  { id: "floorsWalls", label: ["Floors & walls", "الأرضيات والحوائط"], hint: ["Floor and wall tiles with bedding sand, cement and adhesive, skirting and paint.", "بلاط الأرضيات والحوائط مع رمل الفرش والأسمنت واللاصق، والوزر والدهانات."] },
  { id: "carpentry", label: ["Doors, windows & carpentry", "الأبواب والشبابيك والنجارة"], hint: ["Internal and entrance doors, windows by profile type, kitchen cabinets.", "الأبواب الداخلية وباب الشقة، الشبابيك حسب نوع القطاع، ودواليب المطبخ."] },
  { id: "fixtures", label: ["Fixtures & accessories", "الأدوات والإكسسوارات"], hint: ["Sanitary ware, mixers, heaters, switches and sockets, light fittings.", "الأدوات الصحية والخلاطات والسخانات، المفاتيح والبرايز، ووحدات الإضاءة."] },
  { id: "hidden", label: ["Logistics & hidden costs", "لوازم ونقل وتطليع وتشوين"], hint: ["Transport, carrying up to the floor, unloading, storage on site, removing leftovers and extra deliveries — costs that come back at every phase.", "النقلة والتطليع والتنزيل والتشوين ونقل المخلفات والنقلات الإضافية — مصاريف تتكرر مع كل مرحلة من مراحل الشغل."] },
];

export type PhaseId = "prep" | "firstFix" | "plaster" | "floors" | "carpentry" | "finishing";

/** Project phases (in work order) and the categories whose work happens in each. */
export const PHASES: { id: PhaseId; label: Bi; categories: CostCategory[] }[] = [
  { id: "prep", label: ["1 · Building changes", "١ · تعديلات المباني"], categories: ["demolition"] },
  { id: "firstFix", label: ["2 · Electrical & plumbing first fix", "٢ · تأسيس الكهرباء والسباكة"], categories: ["mep"] },
  { id: "plaster", label: ["3 · Plaster & gypsum", "٣ · المحارة والجبس"], categories: ["plaster"] },
  { id: "floors", label: ["4 · Floors & wall tiles", "٤ · الأرضيات والسيراميك"], categories: ["floorsWalls"] },
  { id: "carpentry", label: ["5 · Doors, windows & kitchen", "٥ · الأبواب والشبابيك والمطبخ"], categories: ["carpentry"] },
  { id: "finishing", label: ["6 · Paint, fixtures & handover", "٦ · الدهانات والأدوات والتسليم"], categories: ["fixtures"] },
];

// ---------------- Waste ----------------

export type WasteKey =
  | "ceramic" | "porcelain" | "wallTile" | "hdf" | "marble" | "paint" | "putty" | "cement" | "sand" | "adhesive" | "grout"
  | "cable" | "conduit" | "pipe" | "gypsum" | "brick" | "waterproof" | "wood" | "default";

/** Waste (هالك) as a fraction of the net quantity. Ceramics and porcelain lose 15% to cuts and breakage. */
export const DEFAULT_WASTE: Record<WasteKey, number> = {
  ceramic: 0.15, porcelain: 0.15, wallTile: 0.15, hdf: 0.08, marble: 0.1, paint: 0.1, putty: 0.1, cement: 0.05, sand: 0.1,
  adhesive: 0.1, grout: 0.1, cable: 0.1, conduit: 0.1, pipe: 0.08, gypsum: 0.1, brick: 0.05, waterproof: 0.1, wood: 0.1, default: 0.05,
};

export const WASTE_LABEL: Record<WasteKey, Bi> = {
  ceramic: ["Ceramic tiles", "السيراميك"], porcelain: ["Porcelain", "البورسلين"], wallTile: ["Wall tiles", "سيراميك الحوائط"], hdf: ["HDF / laminate", "HDF / باركيه"],
  marble: ["Marble & granite", "الرخام والجرانيت"], paint: ["Paint", "الدهانات"], putty: ["Putty & sealer", "المعجون والسيلر"], cement: ["Cement", "الأسمنت"], sand: ["Sand", "الرمل"],
  adhesive: ["Tile adhesive", "لاصق السيراميك"], grout: ["Grout", "الترويب"], cable: ["Cables", "الأسلاك"], conduit: ["Conduit", "الخراطيم"], pipe: ["Pipes", "المواسير"],
  gypsum: ["Gypsum board", "الجبس بورد"], brick: ["Bricks", "الطوب"], waterproof: ["Waterproofing", "مواد العزل"], wood: ["Wood", "الخشب"], default: ["Everything else", "باقي الخامات"],
};

// ---------------- Hidden costs & finishing level ----------------

/** Logistics & hidden costs as a share of the estimate (≈50–80k EGP on a 1M EGP job). */
export const HIDDEN_COST = { default: 0.07, min: 0.05, max: 0.08 } as const;

export type FinishLevel = "economy" | "lux" | "super" | "ultra";
/** Price factor per finishing level, applied to "lux" reference prices. */
export const LEVEL_FACTOR: Record<FinishLevel, number> = { economy: 0.75, lux: 1, super: 1.3, ultra: 1.8 };

// ---------------- Tiles ----------------

export interface TileSize { id: string; w: number; h: number; perBox: number; boxM2: number }

/** Common Egyptian tile sizes (cm) and what one box holds. */
export const TILE_SIZES: TileSize[] = [
  { id: "20x20", w: 20, h: 20, perBox: 25, boxM2: 1.0 },
  { id: "25x40", w: 25, h: 40, perBox: 15, boxM2: 1.5 },
  { id: "25x60", w: 25, h: 60, perBox: 10, boxM2: 1.5 },
  { id: "25x75", w: 24.5, h: 74.5, perBox: 8, boxM2: 1.46 },
  { id: "30x30", w: 30, h: 30, perBox: 11, boxM2: 0.99 },
  { id: "30x60", w: 30, h: 60, perBox: 8, boxM2: 1.44 },
  { id: "40x40", w: 40, h: 40, perBox: 10, boxM2: 1.6 },
  { id: "45x45", w: 45, h: 45, perBox: 8, boxM2: 1.62 },
  { id: "50x50", w: 50, h: 50, perBox: 6, boxM2: 1.5 },
  { id: "60x60", w: 60, h: 60, perBox: 4, boxM2: 1.44 },
  { id: "20x120", w: 20, h: 120, perBox: 6, boxM2: 1.44 },
  { id: "60x120", w: 60, h: 120, perBox: 2, boxM2: 1.44 },
  { id: "120x120", w: 120, h: 120, perBox: 1, boxM2: 1.44 },
];

/** Box contents for a tile size (nearest listed size; 1.44 m² when nothing is close). */
export function tileBox(wCm: number, hCm: number): TileSize {
  const [a, b] = [Math.min(wCm, hCm), Math.max(wCm, hCm)];
  let best: TileSize | null = null, bestD = Infinity;
  for (const s of TILE_SIZES) {
    const d = Math.abs(Math.min(s.w, s.h) - a) + Math.abs(Math.max(s.w, s.h) - b);
    if (d < bestD) { bestD = d; best = s; }
  }
  if (best && bestD <= 6) return best;
  const tileM2 = (wCm / 100) * (hCm / 100);
  const perBox = Math.max(1, Math.round(1.44 / Math.max(tileM2, 0.01)));
  return { id: `${wCm}x${hCm}`, w: wCm, h: hCm, perBox, boxM2: Math.round(perBox * tileM2 * 100) / 100 };
}

/** Tiles for an area: net area plus waste, rounded up to whole boxes. */
export function tileQuantity(areaM2: number, waste: number, wCm: number, hCm: number) {
  const box = tileBox(wCm, hCm);
  const gross = areaM2 * (1 + waste);
  const boxes = areaM2 > 0 ? Math.ceil(gross / box.boxM2 - 1e-9) : 0;
  return { net: areaM2, gross, boxes, box, buyM2: Math.round(boxes * box.boxM2 * 100) / 100 };
}

// ---------------- Windows & doors ----------------

export interface Profile { id: string; label: Bi; price: number; note: Bi }

/** Window frame profiles (نوع القطاع), price per m² of window, supplied and fitted. */
export const WINDOW_PROFILES: Profile[] = [
  { id: "alu-local", label: ["Aluminium – local section", "ألوميتال – قطاع محلي"], price: 3200, note: ["Most common; sliding or hinged.", "الأكثر انتشارًا؛ جرار أو مفصلي."] },
  { id: "alu-premium", label: ["Aluminium – premium section", "ألوميتال – قطاع ممتاز"], price: 5200, note: ["Heavier sections, better seals and hardware.", "قطاعات أتقل وجوانات وإكسسوارات أفضل."] },
  { id: "alu-thermal", label: ["Aluminium – thermal break, double glazed", "ألوميتال – قطاع معزول وزجاج مزدوج"], price: 8200, note: ["Best heat and sound insulation in aluminium.", "أفضل عزل حراري وصوتي في الألوميتال."] },
  { id: "upvc", label: ["UPVC – double glazed", "UPVC – زجاج مزدوج"], price: 7000, note: ["Quiet and well insulated.", "هادئ وعزل جيد."] },
  { id: "wood", label: ["Wood", "خشب"], price: 6500, note: ["Classic look; needs maintenance.", "شكل كلاسيكي ويحتاج صيانة."] },
  { id: "keep", label: ["Keep existing", "الإبقاء على الموجود"], price: 0, note: ["Already installed and fine.", "مركّب وبحالة جيدة."] },
];

/** Door types, price per door (leaf, frame and hardware, fitted). */
export const DOOR_PROFILES: Profile[] = [
  { id: "flush", label: ["Flush (plywood) door", "باب كونتر / أبلاكاش"], price: 6500, note: ["Economical internal door.", "باب داخلي اقتصادي."] },
  { id: "mdf", label: ["Painted MDF door", "باب MDF مدهون"], price: 9000, note: ["Smooth modern look.", "شكل حديث وناعم."] },
  { id: "solid", label: ["Solid beech door", "باب خشب زان مصمت"], price: 16000, note: ["Heavy, quiet and long-lasting.", "تقيل وهادئ ويعيش طويلًا."] },
  { id: "alu", label: ["Aluminium bathroom door", "باب ألوميتال للحمام"], price: 5500, note: ["Moisture-proof.", "لا يتأثر بالرطوبة."] },
  { id: "glass", label: ["Glass sliding door", "باب زجاج سيكوريت جرار"], price: 14000, note: ["For balconies and open plans.", "للبلكونات والمساحات المفتوحة."] },
  { id: "armoured", label: ["Armoured entrance door", "باب مصفح للمدخل"], price: 28000, note: ["Steel core, multi-point lock.", "قلب صلب وكالون متعدد النقاط."] },
];

// ---------------- Supplier discounts ----------------

export interface SupplierDiscount { id: string; supplier: string; category: CostCategory | "all"; pct: number; note?: string }

/** "Go to supplier X → get Y% off". Empty by default; admins and experts add their own. */
export const SUPPLIER_DISCOUNTS: SupplierDiscount[] = [];

// ---------------- Overrides ----------------

/** What expert mode (per project) and admins (site-wide) may change. */
export interface PricingOverrides {
  waste?: Partial<Record<WasteKey, number>>;
  hidden?: number;
  levelFactor?: Partial<Record<FinishLevel, number>>;
  discounts?: SupplierDiscount[];
  /** Unit-price overrides by price-book id (EGP per unit). */
  prices?: Record<string, number>;
  /** Labour-rate overrides by labour id (EGP per unit). */
  labour?: Record<string, number>;
  /** Window/door profile price overrides by profile id. */
  profiles?: Record<string, number>;
}

export interface ResolvedPricing {
  waste: Record<WasteKey, number>;
  hidden: number;
  levelFactor: Record<FinishLevel, number>;
  discounts: SupplierDiscount[];
  prices: Record<string, number>;
  labour: Record<string, number>;
  profiles: Record<string, number>;
}

const clampFrac = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const posMap = (m: Record<string, unknown> | undefined) =>
  Object.fromEntries(Object.entries(m ?? {}).filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 0)) as Record<string, number>;

/** Defaults, then site-wide (admin) overrides, then this project's (expert) overrides. */
export function resolvePricing(site?: PricingOverrides | null, project?: PricingOverrides | null): ResolvedPricing {
  const layers = [site, project].filter((x): x is PricingOverrides => !!x);
  const waste = { ...DEFAULT_WASTE };
  let hidden: number = HIDDEN_COST.default;
  const levelFactor = { ...LEVEL_FACTOR };
  let discounts = [...SUPPLIER_DISCOUNTS];
  const prices: Record<string, number> = {};
  const labour: Record<string, number> = {};
  const profiles: Record<string, number> = Object.fromEntries([...WINDOW_PROFILES, ...DOOR_PROFILES].map((p) => [p.id, p.price]));
  for (const o of layers) {
    for (const [k, v] of Object.entries(o.waste ?? {})) if (k in waste) waste[k as WasteKey] = clampFrac(v, 0, 0.5, waste[k as WasteKey]);
    if (o.hidden !== undefined) hidden = clampFrac(o.hidden, 0, 0.2, hidden);
    for (const [k, v] of Object.entries(o.levelFactor ?? {})) if (k in levelFactor) levelFactor[k as FinishLevel] = clampFrac(v, 0.2, 5, levelFactor[k as FinishLevel]);
    if (Array.isArray(o.discounts)) discounts = o.discounts.filter((d) => d && typeof d.supplier === "string" && typeof d.pct === "number");
    Object.assign(prices, posMap(o.prices));
    Object.assign(labour, posMap(o.labour));
    Object.assign(profiles, posMap(o.profiles));
  }
  return { waste, hidden, levelFactor, discounts, prices, labour, profiles };
}

/** Clean a stored overrides object (drops anything malformed). */
export function cleanOverrides(v: unknown): PricingOverrides | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as PricingOverrides;
  const out: PricingOverrides = {};
  if (o.waste && typeof o.waste === "object") out.waste = posMap(o.waste as Record<string, unknown>) as PricingOverrides["waste"];
  if (typeof o.hidden === "number" && Number.isFinite(o.hidden)) out.hidden = o.hidden;
  if (o.levelFactor && typeof o.levelFactor === "object") out.levelFactor = posMap(o.levelFactor as Record<string, unknown>) as PricingOverrides["levelFactor"];
  if (Array.isArray(o.discounts)) out.discounts = o.discounts.filter((d) => d && typeof d === "object" && typeof d.supplier === "string" && typeof d.pct === "number");
  if (o.prices) out.prices = posMap(o.prices);
  if (o.labour) out.labour = posMap(o.labour);
  if (o.profiles) out.profiles = posMap(o.profiles);
  return Object.keys(out).length ? out : undefined;
}

// ---------------- Price book ----------------
// Indicative late-2026 Egyptian market prices in EGP, for planning only. Every
// figure is editable in expert mode (and site-wide by admins). "grade" items
// follow the finishing level (price × LEVEL_FACTOR); commodities such as
// cement, sand, bricks, cable and pipes cost the same at every level.

export const PRICE_DATE = "2026-12";

export const UNIT = {
  m2: ["m²", "م²"], m: ["m", "م"], m3: ["m³", "م³"], pc: ["pc", "قطعة"], set: ["set", "طقم"], bag: ["bag", "شيكارة"], kg: ["kg", "كجم"],
  L: ["L", "لتر"], point: ["point", "نقطة"], door: ["door", "باب"], opening: ["opening", "فتحة"], board: ["board", "لوحة"],
  coil: ["coil (100 m)", "لفة (١٠٠ م)"], roll10: ["roll (10 m²)", "لفة (١٠ م²)"], roll50: ["roll (50 m)", "لفة (٥٠ م)"], bucket: ["bucket (9 L)", "بستلة (٩ لتر)"],
  bag50: ["bag (50 kg)", "شيكارة ٥٠ كجم"], bag25: ["bag (25 kg)", "شيكارة ٢٥ كجم"], bag20: ["bag (20 kg)", "شيكارة ٢٠ كجم"], bag5: ["bag (5 kg)", "كيس ٥ كجم"],
  drum18: ["drum (18 L)", "جركن (١٨ لتر)"], length4: ["length (4 m)", "ماسورة (٤ م)"], length3: ["length (3 m)", "عود (٣ م)"], sheet: ["sheet (2.88 m²)", "لوح (٢٫٨٨ م²)"],
  thousand: ["1,000 bricks", "ألف طوبة"], box: ["box", "كرتونة"], pack: ["pack", "باكو"], run: ["m run", "م طولي"],
} as const satisfies Record<string, Bi>;

export const SUPPLIER = {
  build: ["Building-materials merchant", "مورد مواد بناء"],
  elec: ["Electrical supplies shop", "محل أدوات كهربائية"],
  plumb: ["Plumbing & sanitaryware merchant", "محل أدوات سباكة وصحية"],
  tile: ["Tile & ceramic showroom", "معرض سيراميك وبورسلين"],
  paint: ["Paint shop", "محل دهانات"],
  wood: ["Carpentry workshop", "ورشة نجارة"],
  alu: ["Aluminium / UPVC workshop", "ورشة ألوميتال / UPVC"],
  gyps: ["Gypsum & drywall supplier", "مورد جبس وجبس بورد"],
  floor: ["Flooring showroom", "معرض أرضيات"],
  stone: ["Marble & granite yard", "مصنع رخام وجرانيت"],
  water: ["Waterproofing supplier", "مورد مواد عزل"],
  gas: ["Your gas company", "شركة الغاز"],
  crew: ["Contractor / workers", "المقاول / الصنايعية"],
} as const satisfies Record<string, Bi>;

export interface PriceItem {
  label: Bi;
  /** Friendlier wording or what the item is for. */
  hint?: Bi;
  category: Exclude<CostCategory, "hidden">;
  phase: PhaseId;
  /** Unit the quantity is measured in. */
  unit: Bi;
  /** EGP per pack when `pack` is set, otherwise per unit ("lux" reference for grade items). */
  price: number;
  /** Waste allowance key; null = no waste (counted pieces). */
  waste: WasteKey | null;
  /** Sold in packs of `size` units (coils, bags, buckets…); quantities round up to whole packs. */
  pack?: { size: number; unit: Bi };
  /** Price follows the finishing level. */
  grade?: boolean;
  supplier: Bi;
}

const P = (category: PriceItem["category"], phase: PhaseId, label: Bi, unit: Bi, price: number, waste: WasteKey | null, supplier: Bi, more: Partial<PriceItem> = {}): PriceItem =>
  ({ category, phase, label, unit, price, waste, supplier, ...more });
const pk = (size: number, unit: Bi) => ({ pack: { size, unit } });

/** Materials (the purchase list). Ids are stable: overrides are stored by id. */
export const PRICE_BOOK: Record<string, PriceItem> = {
  // Building changes
  brick: P("demolition", "prep", ["Red bricks 25×12×6", "طوب أحمر ٢٥×١٢×٦"], UNIT.pc, 2600, "brick", SUPPLIER.build, pk(1000, UNIT.thousand)),
  wallCement: P("demolition", "prep", ["Cement for brickwork (50 kg)", "أسمنت للمباني (٥٠ كجم)"], UNIT.bag, 220, "cement", SUPPLIER.build),
  wallSand: P("demolition", "prep", ["Sand for brickwork mortar", "رمل لمونة المباني"], UNIT.m3, 450, "sand", SUPPLIER.build),
  lintel: P("demolition", "prep", ["Lintel over a new opening", "عتب (سقف) فوق الفتحة الجديدة"], UNIT.pc, 900, null, SUPPLIER.build),
  // Electrical
  cable15: P("mep", "firstFix", ["Wire 1.5 mm² (lighting)", "سلك ١٫٥ مم² (إنارة)"], UNIT.m, 1350, "cable", SUPPLIER.elec, pk(100, UNIT.coil)),
  cable2: P("mep", "firstFix", ["Wire 2 mm² (lighting)", "سلك ٢ مم² (إنارة)"], UNIT.m, 1800, "cable", SUPPLIER.elec, pk(100, UNIT.coil)),
  cable3: P("mep", "firstFix", ["Wire 3 mm² (sockets)", "سلك ٣ مم² (برايز)"], UNIT.m, 2600, "cable", SUPPLIER.elec, pk(100, UNIT.coil)),
  cable4: P("mep", "firstFix", ["Wire 4 mm² (heater, washer, oven circuits)", "سلك ٤ مم² (سخان وغسالة وفرن)"], UNIT.m, 3400, "cable", SUPPLIER.elec, pk(100, UNIT.coil)),
  cable6: P("mep", "firstFix", ["Wire 6 mm² (air-conditioners)", "سلك ٦ مم² (تكييفات)"], UNIT.m, 5200, "cable", SUPPLIER.elec, pk(100, UNIT.coil)),
  cable10: P("mep", "firstFix", ["Wire 10 mm² (meter → board feeder)", "سلك ١٠ مم² (من العداد للوحة)"], UNIT.m, 8500, "cable", SUPPLIER.elec, pk(100, UNIT.coil)),
  dataCable: P("mep", "firstFix", ["Data / TV / satellite cable", "كابل داتا ودش وتليفون"], UNIT.m, 1100, "cable", SUPPLIER.elec, pk(100, UNIT.coil)),
  conduit: P("mep", "firstFix", ["PVC conduit 16 mm", "خرطوم كهرباء ١٦ مم"], UNIT.m, 260, "conduit", SUPPLIER.elec, pk(50, UNIT.roll50)),
  backbox: P("mep", "firstFix", ["Back boxes", "علب ماجيك"], UNIT.pc, 12, null, SUPPLIER.elec),
  dboard: P("mep", "firstFix", ["Distribution board", "لوحة توزيع (تابلوه)"], UNIT.pc, 3500, null, SUPPLIER.elec, { grade: true }),
  breaker: P("mep", "firstFix", ["Circuit breakers", "قواطع (مفاتيح أوتوماتيك)"], UNIT.pc, 280, null, SUPPLIER.elec, { grade: true }),
  // Plumbing & waterproofing
  ppr: P("mep", "firstFix", ["PPR water pipe 20–25 mm", "مواسير تغذية PPR ٢٠–٢٥ مم"], UNIT.m, 160, "pipe", SUPPLIER.plumb, pk(4, UNIT.length4)),
  pprFit: P("mep", "firstFix", ["PPR fittings & stop valves", "وصلات ومحابس PPR"], UNIT.pc, 35, null, SUPPLIER.plumb),
  drainPipe: P("mep", "firstFix", ["UPVC drain pipe 2\"–4\"", "مواسير صرف UPVC ٢–٤ بوصة"], UNIT.m, 280, "pipe", SUPPLIER.plumb, pk(4, UNIT.length4)),
  floorDrain: P("mep", "firstFix", ["Floor drains (traps)", "بلاعات أرضية (جيت)"], UNIT.pc, 250, null, SUPPLIER.plumb, { grade: true }),
  mixBody: P("mep", "firstFix", ["Concealed mixer bodies", "أجسام خلاطات مدفونة"], UNIT.pc, 2800, null, SUPPLIER.plumb, { grade: true }),
  cistern: P("mep", "firstFix", ["Concealed frame + in-wall cistern", "شاسيه + صندوق طرد مدفون"], UNIT.set, 9500, null, SUPPLIER.plumb, { grade: true }),
  acDrain: P("mep", "firstFix", ["AC drain pipe", "خرطوم صرف تكييف"], UNIT.m, 15, "pipe", SUPPLIER.plumb),
  bitumen: P("mep", "firstFix", ["Bitumen membrane (torch-on)", "لفائف عزل بيتومين (أنسومات)"], UNIT.m2, 650, "waterproof", SUPPLIER.water, pk(10, UNIT.roll10)),
  bitPrimer: P("mep", "firstFix", ["Bitumen primer", "برايمر بيتوميني"], UNIT.L, 900, "waterproof", SUPPLIER.water, pk(18, UNIT.drum18)),
  cemWp: P("mep", "firstFix", ["Cementitious waterproofing", "عزل أسمنتي (دهان)"], UNIT.kg, 750, "waterproof", SUPPLIER.water, pk(20, UNIT.bag20)),
  screedCement: P("mep", "firstFix", ["Cement for the protective screed", "أسمنت لطبقة حماية العزل"], UNIT.bag, 220, "cement", SUPPLIER.build),
  gasPoint: P("mep", "finishing", ["Gas connection point", "مخرج غاز"], UNIT.point, 3500, null, SUPPLIER.gas),
  // Plaster & gypsum
  plasterSand: P("plaster", "plaster", ["Sand for plaster", "رمل للمحارة"], UNIT.m3, 450, "sand", SUPPLIER.build),
  plasterCement: P("plaster", "plaster", ["Cement for plaster (50 kg)", "أسمنت للمحارة (٥٠ كجم)"], UNIT.bag, 220, "cement", SUPPLIER.build),
  plasterMesh: P("plaster", "plaster", ["Plaster mesh for joints & corners", "شبك محارة للوصلات والزوايا"], UNIT.m, 15, "default", SUPPLIER.build),
  gypBoard: P("plaster", "plaster", ["Gypsum board 1.2×2.4 m", "ألواح جبس بورد ١٫٢×٢٫٤ م"], UNIT.m2, 330, "gypsum", SUPPLIER.gyps, { ...pk(2.88, UNIT.sheet), grade: true, hint: ["For dropped ceilings with hidden lighting", "للأسقف المعلّقة بإضاءة مخفية"] }),
  gypGreen: P("plaster", "plaster", ["Moisture-resistant (green) board", "ألواح جبس بورد مقاومة للرطوبة (خضراء)"], UNIT.m2, 450, "gypsum", SUPPLIER.gyps, { ...pk(2.88, UNIT.sheet), grade: true }),
  gypStud: P("plaster", "plaster", ["Metal studs & channels", "قطاعات صاج (مجاري وقوائم)"], UNIT.m, 90, "default", SUPPLIER.gyps, pk(3, UNIT.length3)),
  gypSundry: P("plaster", "plaster", ["Screws, tape & joint compound", "مسامير وشريط ومعجون وصلات"], UNIT.m2, 35, null, SUPPLIER.gyps),
  cornice: P("plaster", "plaster", ["Gypsum cornice", "كرانيش جبس"], UNIT.m, 70, "gypsum", SUPPLIER.gyps, { grade: true, hint: ["Decorative strip where walls meet the ceiling", "الشريط الديكوري بين الحائط والسقف"] }),
  // Floors & walls
  porcelain: P("floorsWalls", "floors", ["Porcelain floor tiles", "بورسلين أرضيات"], UNIT.m2, 650, "porcelain", SUPPLIER.tile, { grade: true }),
  ceramic: P("floorsWalls", "floors", ["Ceramic floor tiles", "سيراميك أرضيات"], UNIT.m2, 320, "ceramic", SUPPLIER.tile, { grade: true }),
  wallTile: P("floorsWalls", "floors", ["Wall ceramic", "سيراميك حوائط"], UNIT.m2, 330, "wallTile", SUPPLIER.tile, { grade: true }),
  hdf: P("floorsWalls", "floors", ["HDF laminate 8 mm", "باركيه HDF ٨ مم"], UNIT.m2, 450, "hdf", SUPPLIER.floor, { grade: true }),
  underlay: P("floorsWalls", "floors", ["Foam underlay for HDF", "فوم عازل تحت الـHDF"], UNIT.m2, 30, "hdf", SUPPLIER.floor),
  marble: P("floorsWalls", "floors", ["Marble floor", "رخام أرضيات"], UNIT.m2, 1100, "marble", SUPPLIER.stone, { grade: true }),
  otherFloor: P("floorsWalls", "floors", ["Floor finish (your choice)", "أرضية (حسب اختيارك)"], UNIT.m2, 600, "default", SUPPLIER.floor, { grade: true }),
  outdoorTile: P("floorsWalls", "floors", ["Outdoor anti-slip tiles", "بلاط خارجي مانع للانزلاق"], UNIT.m2, 450, "porcelain", SUPPLIER.tile, { grade: true }),
  bedSand: P("floorsWalls", "floors", ["Bedding sand under tiles", "رمل فرش البلاط"], UNIT.m3, 450, "sand", SUPPLIER.build),
  floorCement: P("floorsWalls", "floors", ["Grey (black) cement for floors", "أسمنت أسود للأرضيات"], UNIT.bag, 220, "cement", SUPPLIER.build),
  adhesive: P("floorsWalls", "floors", ["Tile adhesive", "لاصق سيراميك"], UNIT.kg, 230, "adhesive", SUPPLIER.tile, pk(25, UNIT.bag25)),
  grout: P("floorsWalls", "floors", ["Grout (joint filler)", "روبة (ترويب العراميس)"], UNIT.kg, 150, "grout", SUPPLIER.tile, { ...pk(5, UNIT.bag5), grade: true }),
  skirting: P("floorsWalls", "floors", ["Skirting 8 cm", "وزرة ٨ سم"], UNIT.m, 90, "ceramic", SUPPLIER.tile, { grade: true }),
  hdfSkirting: P("floorsWalls", "floors", ["HDF skirting", "وزرة HDF"], UNIT.m, 70, "hdf", SUPPLIER.floor, { grade: true }),
  floorProtect: P("floorsWalls", "floors", ["Floor protection (cardboard)", "كرتون لحماية الأرضيات"], UNIT.m2, 12, "default", SUPPLIER.build),
  sealer: P("floorsWalls", "finishing", ["Sealer", "سيلر"], UNIT.L, 650, "paint", SUPPLIER.paint, pk(9, UNIT.bucket)),
  putty: P("floorsWalls", "finishing", ["Wall putty", "معجون"], UNIT.kg, 420, "putty", SUPPLIER.paint, pk(20, UNIT.bag20)),
  primer: P("floorsWalls", "finishing", ["Primer (base coat)", "بطانة"], UNIT.L, 550, "paint", SUPPLIER.paint, pk(9, UNIT.bucket)),
  paint: P("floorsWalls", "finishing", ["Plastic (emulsion) wall paint", "دهان بلاستيك للحوائط"], UNIT.L, 900, "paint", SUPPLIER.paint, { ...pk(9, UNIT.bucket), grade: true }),
  washPaint: P("floorsWalls", "finishing", ["Washable satin wall paint", "دهان قابل للغسيل"], UNIT.L, 1300, "paint", SUPPLIER.paint, { ...pk(9, UNIT.bucket), grade: true }),
  wetPaint: P("floorsWalls", "finishing", ["Moisture-resistant paint (wet areas)", "دهان مقاوم للرطوبة (الحمامات والمطبخ)"], UNIT.L, 1500, "paint", SUPPLIER.paint, { ...pk(9, UNIT.bucket), grade: true, hint: ["Anti-mould, washable paint for bathrooms and kitchens", "دهان مضاد للعفن وقابل للغسيل للحمامات والمطابخ"] }),
  ceilPaint: P("floorsWalls", "finishing", ["Ceiling paint", "دهان أسقف"], UNIT.L, 700, "paint", SUPPLIER.paint, { ...pk(9, UNIT.bucket), grade: true }),
  wallpaper: P("floorsWalls", "finishing", ["Wallpaper or decorative paint (feature walls)", "ورق حائط أو دهان ديكوري (حائط مميز)"], UNIT.m2, 350, "default", SUPPLIER.paint, { grade: true }),
  paintSundry: P("floorsWalls", "finishing", ["Sandpaper, tape & cover film", "صنفرة وشريط ونايلون تغطية"], UNIT.m2, 4, null, SUPPLIER.paint),
  // Carpentry
  counterGranite: P("carpentry", "carpentry", ["Granite countertop", "رخامة جرانيت"], UNIT.run, 2800, null, SUPPLIER.stone, { grade: true }),
  counterMarble: P("carpentry", "carpentry", ["Marble countertop", "رخامة رخام"], UNIT.run, 3000, null, SUPPLIER.stone, { grade: true }),
  counterQuartz: P("carpentry", "carpentry", ["Quartz countertop", "رخامة كوارتز"], UNIT.run, 8000, null, SUPPLIER.stone, { grade: true }),
  // Fixtures
  mixer: P("fixtures", "finishing", ["Mixers (basin, sink, shower)", "خلاطات (حوض، مطبخ، شاور)"], UNIT.pc, 2500, null, SUPPLIER.plumb, { grade: true }),
  angleValve: P("fixtures", "finishing", ["Angle valves & flexible hoses", "محابس زاوية وخراطيم مرنة"], UNIT.set, 250, null, SUPPLIER.plumb, { grade: true }),
  bathAcc: P("fixtures", "finishing", ["Bathroom accessories set", "طقم إكسسوارات حمام"], UNIT.set, 2500, null, SUPPLIER.plumb, { grade: true }),
  silicone: P("fixtures", "finishing", ["Sanitary silicone", "سيليكون صحي"], UNIT.pc, 120, null, SUPPLIER.plumb),
  plates: P("fixtures", "finishing", ["Socket & switch plates", "وشوش برايز ومفاتيح"], UNIT.pc, 140, null, SUPPLIER.elec, { grade: true }),
  lightFitting: P("fixtures", "finishing", ["Ceiling light fittings", "وحدات إضاءة سقف"], UNIT.pc, 650, null, SUPPLIER.elec, { grade: true }),
  spot: P("fixtures", "finishing", ["LED spotlights", "سبوتات LED"], UNIT.pc, 200, null, SUPPLIER.elec, { grade: true }),
  ledStrip: P("fixtures", "finishing", ["LED strip for light coves", "شريط LED لبيت النور"], UNIT.m, 120, "default", SUPPLIER.elec, { grade: true }),
};

export interface LabourItem { label: Bi; hint?: Bi; category: Exclude<CostCategory, "hidden">; phase: PhaseId; unit: Bi; price: number }

/** Share of the level factor that applies to labour: finer work costs more, but a plasterer's day rate doesn't double. */
export const LABOUR_LEVEL_SHARE = 0.5;
export const labourFactor = (levelFactor: number) => 1 + (levelFactor - 1) * LABOUR_LEVEL_SHARE;
const L = (category: LabourItem["category"], phase: PhaseId, label: Bi, unit: Bi, price: number, more: Partial<LabourItem> = {}): LabourItem => ({ category, phase, label, unit, price, ...more });

/** Workmanship (مصنعيات), EGP per unit at "lux"; other levels use labourFactor(LEVEL_FACTOR). */
export const LABOUR: Record<string, LabourItem> = {
  demolish: L("demolition", "prep", ["Demolish walls, incl. debris removal", "هدم حوائط شامل نقل المخلفات"], UNIT.m2, 120),
  build12: L("demolition", "prep", ["Build 12 cm brick wall", "بناء حائط طوب ١٢ سم"], UNIT.m2, 380),
  build25: L("demolition", "prep", ["Build 25 cm brick wall", "بناء حائط طوب ٢٥ سم"], UNIT.m2, 520),
  cutOpening: L("demolition", "prep", ["Cut a new opening in an existing wall", "فتح فتحة جديدة في حائط قائم"], UNIT.opening, 2500),
  elecPoint: L("mep", "firstFix", ["Electrical point — first & second fix", "نقطة كهرباء — تأسيس وتشطيب"], UNIT.point, 350),
  elecWire: L("mep", "firstFix", ["Electrical point — rewire & fit (semi-finished)", "نقطة كهرباء — سحب أسلاك وتركيب (نصف تشطيب)"], UNIT.point, 200),
  boardFit: L("mep", "firstFix", ["Distribution board wiring", "تركيب وتوصيل اللوحة"], UNIT.board, 1500),
  plumbPoint: L("mep", "firstFix", ["Plumbing point — supply & drain", "نقطة سباكة — تغذية وصرف"], UNIT.point, 900),
  waterproof: L("mep", "firstFix", ["Waterproofing incl. 48 h flood test", "عزل شامل اختبار الغمر ٤٨ ساعة"], UNIT.m2, 90),
  plaster: L("plaster", "plaster", ["Plastering walls & ceilings", "محارة حوائط وأسقف"], UNIT.m2, 160),
  gypsum: L("plaster", "plaster", ["Fix gypsum-board ceilings", "تركيب أسقف جبس بورد"], UNIT.m2, 380, { hint: ["Dropped ceiling with hidden lighting", "سقف معلّق بإضاءة مخفية"] }),
  cornice: L("plaster", "plaster", ["Fix cornices", "تركيب كرانيش"], UNIT.m, 60),
  floorTile: L("floorsWalls", "floors", ["Floor tiling", "تركيب بلاط أرضيات"], UNIT.m2, 150),
  wallTile: L("floorsWalls", "floors", ["Wall tiling", "تركيب سيراميك حوائط"], UNIT.m2, 170),
  hdf: L("floorsWalls", "floors", ["Lay HDF flooring", "تركيب أرضيات HDF"], UNIT.m2, 70),
  marble: L("floorsWalls", "floors", ["Lay & polish marble", "تركيب وجلي رخام"], UNIT.m2, 250),
  skirting: L("floorsWalls", "floors", ["Fix skirting", "تركيب وزرة"], UNIT.m, 30),
  paint: L("floorsWalls", "finishing", ["Painting (sealer, putty, primer, 2 coats)", "دهانات (سيلر، معجون، بطانة، وجهين)"], UNIT.m2, 110),
  wallpaper: L("floorsWalls", "finishing", ["Hang wallpaper / decorative finish", "تركيب ورق حائط / دهان ديكوري"], UNIT.m2, 80),
  sanitary: L("fixtures", "finishing", ["Install sanitaryware & heaters", "تركيب الأدوات الصحية والسخانات"], UNIT.pc, 450),
  cleaning: L("fixtures", "finishing", ["Final cleaning", "تنظيف نهائي"], UNIT.m2, 25),
};

/** Tile size (cm) used when no product is chosen. */
export const DEFAULT_TILE: Record<"porcelain" | "ceramic" | "wallTile" | "marble" | "outdoor", [number, number]> = {
  porcelain: [60, 60], ceramic: [45, 45], wallTile: [30, 60], marble: [60, 60], outdoor: [30, 60],
};

/** Where a level's price sits inside a product's low–high range. */
export const LEVEL_POINT: Record<FinishLevel, number> = { economy: 0, lux: 0.35, super: 0.65, ultra: 1 };

/** Default door type per level; bathrooms get moisture-proof doors at the lower levels. */
export const DEFAULT_DOOR: Record<FinishLevel, { internal: string; bath: string }> = {
  economy: { internal: "flush", bath: "alu" }, lux: { internal: "mdf", bath: "alu" }, super: { internal: "mdf", bath: "mdf" }, ultra: { internal: "solid", bath: "solid" },
};

/** Default window profile from the questionnaire's windows answer and the level. */
export function defaultWindowProfile(windows: string, level: FinishLevel): string {
  if (windows === "keep") return "keep";
  if (windows === "upvc") return "upvc";
  return level === "ultra" ? "alu-thermal" : level === "super" ? "alu-premium" : "alu-local";
}

/** Discount percent (accepts 10 or 0.1 for 10%). */
export const discountPct = (d: { pct: number }) => (d.pct > 1 ? d.pct : d.pct * 100);
