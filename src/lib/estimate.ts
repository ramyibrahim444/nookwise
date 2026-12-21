// The preliminary estimate (مقايسة مبدئية): a priced bill of quantities built
// from the measured plan (fp-quantities), the questionnaire answers and the
// price book (pricing-config). Pure functions, no React: the estimate view and
// the Excel export both read the same result.
import { catalogItem, isOutdoor, isWet, itemDims, type Bi, type PlacedItem } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import type { Plans } from "@/lib/fp-model";
import { projectGeo, type ProjectGeo } from "@/lib/fp-quantities";
import { finish, provider, type Finish } from "@/lib/nook-brands";
import { builtInProducts, type CatProduct } from "@/lib/nook-products";
import { lookupPrice } from "@/lib/price-lookup";
import { DEFAULT_ANSWERS, LEVEL_PRICE, computeQty, roomTake, type Answers } from "@/lib/nook-plan";
import {
  COST_CATEGORIES, DEFAULT_DOOR, DEFAULT_TILE, DOOR_PROFILES, LABOUR, LEVEL_POINT, PHASES, PRICE_BOOK, SUPPLIER, UNIT, WINDOW_PROFILES,
  defaultWindowProfile, discountPct, labourFactor, resolvePricing, tileQuantity,
  type CostCategory, type FinishLevel, type PhaseId, type ResolvedPricing, type SupplierDiscount, type WasteKey,
} from "@/lib/pricing-config";

export interface EstimateInput {
  rooms: Room[];
  plans?: Plans | null;
  /** Questionnaire answers; null uses the recommended defaults. */
  answers: Answers | null;
  mode?: "simple" | "expert";
  /** resolvePricing(siteOverrides, projectOverrides); defaults when omitted. */
  pricing?: ResolvedPricing;
  /** Catalogue products (allProducts(extra, hidden)) for item prices; built-in list when omitted. */
  customProducts?: CatProduct[];
  /** Name for the owner's own tile photos ("mine:<id>" picks). */
  tileName?: (id: string) => string | undefined;
}

export interface LineDiscount { supplier: string; pct: number; saving: number; note?: string }

export interface EstimateLine {
  id: string;
  /** Price-book / labour / profile / product id the price comes from. */
  ref: string;
  refKind: "book" | "labour" | "profile" | "product" | "item";
  category: Exclude<CostCategory, "hidden">;
  phase: PhaseId;
  kind: "material" | "labour";
  item: Bi;
  hint?: Bi;
  /** Net quantity in `unit`. */
  net: number;
  wasteKey?: WasteKey;
  /** Waste as a fraction of net. */
  waste: number;
  gross: number;
  unit: Bi;
  /** Bought in packs: count × size units (tiles in boxes, cable in coils, cement in bags…). */
  pack?: { size: number; unit: Bi; count: number };
  /** Quantity paid for: whole packs, or the gross quantity. */
  buyQty: number;
  /** EGP per `unit`. */
  unitPrice: number;
  total: number;
  supplier?: Bi;
  discount?: LineDiscount;
  note?: Bi;
  /** Chosen brand/product, when the price comes from it. */
  brand?: Bi;
  product?: Bi;
  priceRange?: [number, number];
  chosen?: boolean;
  /** Quotation group for the finishes & brands table. */
  quote?: Bi;
  rooms: string[];
}

export interface CategoryTotal { id: CostCategory; label: Bi; hint: Bi; materials: number; labour: number; total: number; share: number; saving: number; discounts: SupplierDiscount[] }
export interface PhaseTotal { id: PhaseId; label: Bi; subtotal: number; hidden: number; total: number; share: number }
export interface QuoteLine { id: string; group: Bi; item: Bi; brand?: Bi; product?: Bi; rooms: string[]; qty: number; unit: Bi; unitPrice: number; total: number; chosen: boolean; range?: [number, number]; boxes?: number }
export interface FurnitureLine { id: string; kind: string; label: Bi; brand?: Bi; product?: Bi; count: number; rooms: string[]; low: number | null; high: number | null; unitPrice: number | null; total: number; buy: Bi; chosen: boolean }

export interface Estimate {
  level: FinishLevel;
  answers: Answers;
  answered: boolean;
  mode: "simple" | "expert";
  pricing: ResolvedPricing;
  geo: ProjectGeo;
  floorArea: number;
  lines: EstimateLine[];
  categories: CategoryTotal[];
  phases: PhaseTotal[];
  hidden: { pct: number; amount: number; perPhase: PhaseTotal[] };
  totals: {
    materials: number; labour: number; subtotal: number; hidden: number; grand: number; saving: number;
    furniture: { low: number; high: number; mid: number };
    withFurniture: number;
  };
  perM2: number;
  /** Typical planning range per m² for the level (EGP). */
  levelRange: { low: number; high: number | null };
  budget: { amount: number; diff: number; ratio: number; status: "under" | "close" | "over" } | null;
  finishes: QuoteLine[];
  furniture: FurnitureLine[];
}

const Q: Record<string, Bi> = {
  floor: ["Floors", "الأرضيات"], wall: ["Wall tiles", "سيراميك الحوائط"], paint: ["Paint", "الدهانات"], windows: ["Windows", "الشبابيك"],
  doors: ["Doors", "الأبواب"], counter: ["Kitchen countertop", "رخامة المطبخ"], sanitary: ["Sanitaryware & heaters", "الأدوات الصحية والسخانات"],
};

const FLOOR_BOOK: Record<string, string> = { porcelain: "porcelain", ceramic: "ceramic", hdf: "hdf", marble: "marble", other: "otherFloor" };
const FIXTURE_KINDS = new Set(["toilet", "vanity", "shower", "bathtub", "bidet", "waterHeater"]);
const SKIP_KINDS = new Set(["towelRail"]);

/** What kind of floor a chosen finish is. */
function floorKind(f: Finish): "porcelain" | "ceramic" | "hdf" | "marble" | "other" {
  const id = f.id;
  if (f.provider === "flooring" || f.provider === "wpc") return "hdf";
  if (f.provider === "marbleyard") return "marble";
  if (f.provider === "artgrass" || f.provider === "nursery") return "other";
  if (/cer|anti/.test(id)) return "ceramic";
  return "porcelain";
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const WHOLE = new Set<Bi>([UNIT.pc, UNIT.set, UNIT.bag, UNIT.door, UNIT.point, UNIT.board, UNIT.opening]);

/** A price inside a low–high range for the finishing level. */
const levelPoint = (lo: number, hi: number, level: FinishLevel) => Math.round(lo + (hi - lo) * LEVEL_POINT[level]);

interface ItemPrice { low: number; high: number; point: number; unit?: Bi; product?: Bi; chosen: boolean }

/** Price of one placed item from the catalogue: its product, else its brand's range, else the kind's range. */
function itemPrice(it: PlacedItem, products: CatProduct[], level: FinishLevel): ItemPrice | null {
  const live = it.product ? lookupPrice(it.product) : null;
  const byId = it.product ? products.find((p) => p.id === it.product) : undefined;
  const at = (low: number, high: number) => levelPoint(low, high, level);
  if (live && live.high > 0) return { low: live.low, high: live.high, point: at(live.low, live.high), unit: byId?.unit, product: byId?.name, chosen: true };
  if (byId?.price) return { low: byId.price[0], high: byId.price[1], point: at(byId.price[0], byId.price[1]), unit: byId.unit, product: byId.name, chosen: true };
  const same = products.filter((p) => p.kind === it.kind && p.price);
  const pool = (xs: CatProduct[]) => {
    const v = it.variant ? xs.filter((p) => p.variant === it.variant) : [];
    return v.length ? v : xs;
  };
  const brand = it.brand ? pool(same.filter((p) => p.merchant === it.brand)) : [];
  const list = brand.length ? brand : pool(same);
  if (!list.length) return null;
  const lo = Math.min(...list.map((p) => p.price![0])), hi = Math.max(...list.map((p) => p.price![1]));
  if (brand.length) return { low: lo, high: hi, point: at(lo, hi), unit: list[0].unit, chosen: true };
  // Unbranded: a typical product for the level (cheapest mid-price for economy, dearest for ultra).
  const mids = list.map((p) => (p.price![0] + p.price![1]) / 2).sort((a, b) => a - b);
  return { low: lo, high: hi, point: Math.round(mids[Math.round(LEVEL_POINT[level] * (mids.length - 1))]), unit: list[0].unit, chosen: false };
}

/** How many priced units one placed item is (per metre run, per step, per m²…). */
function itemUnits(it: PlacedItem, unit: Bi | undefined) {
  const d = itemDims(it);
  const u = unit?.[0] ?? "";
  if (!d) return 1;
  if (u.includes("metre run")) return r2(d.w);
  if (u === "per metre") return r2(d.w);
  if (u === "m²") return r2(d.w * d.d);
  if (u.includes("step")) return it.variant === "spiral" ? 1 : 16;
  return 1;
}

export function buildEstimate(input: EstimateInput): Estimate {
  const answered = !!input.answers;
  const a: Answers = { ...DEFAULT_ANSWERS, ...(input.answers ?? {}) };
  const level: FinishLevel = a.level;
  const pricing = input.pricing ?? resolvePricing();
  const products = input.customProducts ?? builtInProducts();
  const lf = pricing.levelFactor[level] ?? 1;
  const geo = projectGeo(input.rooms, input.plans);
  const q = computeQty(input.rooms, a, geo);
  const bare = a.state === "bare";
  const acc = new Map<string, EstimateLine & { tile?: [number, number] }>();

  const bookPrice = (id: string) => {
    const p = PRICE_BOOK[id];
    const o = pricing.prices[id];
    const perPack = o ?? p.price * (p.grade ? lf : 1);
    return perPack / (p.pack?.size ?? 1);
  };
  const labourRate = (id: string) => pricing.labour[id] ?? Math.round(LABOUR[id].price * labourFactor(lf));

  type Extra = Partial<Pick<EstimateLine, "item" | "hint" | "note" | "brand" | "product" | "priceRange" | "chosen" | "quote" | "unitPrice" | "unit" | "category" | "phase" | "supplier">> & { tile?: [number, number]; room?: string; ref?: string; refKind?: EstimateLine["refKind"]; wasteKey?: WasteKey | null; pack?: { size: number; unit: Bi } | null };

  const push = (id: string, base: Omit<EstimateLine, "id" | "net" | "gross" | "buyQty" | "total" | "rooms" | "waste">, net: number, x: Extra) => {
    if (!(net > 0)) return;
    const cur = acc.get(id);
    if (cur) {
      cur.net += net;
      if (x.room && !cur.rooms.includes(x.room)) cur.rooms.push(x.room);
      return;
    }
    acc.set(id, { ...base, id, net, waste: 0, gross: 0, buyQty: 0, total: 0, rooms: x.room ? [x.room] : [], ...(x.tile ? { tile: x.tile } : {}) });
  };

  /** A material from the price book (optionally with a chosen product's price). */
  const mat = (bookId: string, net: number, x: Extra = {}, lineId = bookId) => {
    const p = PRICE_BOOK[bookId];
    const pack = x.pack === null ? undefined : x.pack ?? p.pack;
    push(lineId, {
      ref: x.ref ?? bookId, refKind: x.refKind ?? "book", category: x.category ?? p.category, phase: x.phase ?? p.phase, kind: "material",
      item: x.item ?? p.label, hint: x.hint ?? p.hint, wasteKey: x.wasteKey === null ? undefined : x.wasteKey ?? p.waste ?? undefined, unit: x.unit ?? p.unit,
      pack: pack ? { size: pack.size, unit: pack.unit, count: 0 } : undefined,
      unitPrice: x.unitPrice ?? bookPrice(bookId), supplier: x.supplier ?? p.supplier, note: x.note, brand: x.brand, product: x.product, priceRange: x.priceRange, chosen: x.chosen, quote: x.quote,
    }, net, x);
  };
  const lab = (id: string, net: number, x: Extra = {}, lineId = `L:${id}`) => {
    const l = LABOUR[id];
    push(lineId, {
      ref: id, refKind: "labour", category: l.category, phase: l.phase, kind: "labour", item: x.item ?? l.label, hint: x.hint ?? l.hint, unit: l.unit,
      unitPrice: x.unitPrice ?? labourRate(id), supplier: SUPPLIER.crew, note: x.note,
    }, net, x);
  };
  /** Something priced per piece outside the price book (doors, windows, catalogue items). */
  const custom = (id: string, line: Omit<EstimateLine, "id" | "net" | "gross" | "buyQty" | "total" | "rooms" | "waste">, net: number, room?: string) => push(id, line, net, { room });

  // ---------- Building changes ----------
  for (const c of geo.changes) {
    if (c.state === "demolish") {
      lab("demolish", c.area, c.structural ? { note: ["Includes a structural wall — needs a structural engineer's approval.", "يشمل حائطًا إنشائيًا — لازم موافقة مهندس إنشائي."] } : {});
    } else {
      const thick = c.thickness > 0.18;
      const id = thick ? "build25" : "build12";
      lab(id, c.area);
      const k = thick ? 2 : 1;
      mat("brick", c.area * 62 * k, { note: ["≈62 bricks per m² of 12 cm wall (×2 for 25 cm)", "≈٦٢ طوبة لكل م² حائط ١٢ سم (×٢ للـ٢٥ سم)"] });
      mat("wallCement", c.area * 0.2 * k);
      mat("wallSand", c.area * 0.035 * k);
    }
  }
  if (geo.totals.cutOpenings > 0) {
    lab("cutOpening", geo.totals.cutOpenings);
    mat("lintel", geo.totals.cutOpenings);
  }

  // ---------- Rooms: floors, wall tiles, plaster, paint, ceilings ----------
  let tiledFloor = 0, tiledWall = 0, plasterArea = 0, paintArea = 0;
  for (const r of input.rooms) {
    const t = roomTake(r, a, geo.rooms[r.id]);
    if (!(t.area > 0)) continue;
    const name = r.name;
    if (isOutdoor(r.type)) {
      const fp = r.finish?.floor, f = finish(fp?.p);
      const lp = f ? lookupPrice(f.id) : null;
      const size = f?.sizeCm ?? lp?.sizeCm ?? DEFAULT_TILE.outdoor;
      mat("outdoorTile", t.area, { room: name, tile: [size[0], size[1]], quote: Q.floor, ...(f && lp ? choice(f, lp.low, lp.high) : {}) }, `floor:out:${f?.id ?? "std"}`);
      lab("floorTile", t.area, { room: name });
      continue;
    }
    const wet = isWet(r.type);
    // Floor
    const fp = r.finish?.floor;
    const f = fp && !fp.p.startsWith("mine:") ? finish(fp.p) : undefined;
    const mine = fp?.p.startsWith("mine:") ? input.tileName?.(fp.p.slice(5)) : undefined;
    const kind = f ? floorKind(f) : wet ? a.wetFloor : r.type === "balcony" ? "ceramic" : a.dryFloor;
    const book = FLOOR_BOOK[kind];
    const lp = f ? lookupPrice(f.id) : null;
    const isTile = kind === "porcelain" || kind === "ceramic" || kind === "marble";
    const size = f?.sizeCm ?? lp?.sizeCm ?? (kind === "marble" ? DEFAULT_TILE.marble : kind === "ceramic" ? DEFAULT_TILE.ceramic : DEFAULT_TILE.porcelain);
    const floorLabel: Bi = f ? f.line : mine ? [`Your tile: ${mine}`, `بلاطتك: ${mine}`] : wet
      ? (kind === "porcelain" ? ["Porcelain floor — bathrooms & kitchen (matt)", "بورسلين أرضيات — حمامات ومطبخ (مطفي)"] : ["Anti-slip ceramic floor — bathrooms & kitchen", "سيراميك أرضيات مانع للانزلاق — حمامات ومطبخ"])
      : PRICE_BOOK[book].label;
    mat(book, t.area, {
      room: name, quote: Q.floor, item: floorLabel, ...(isTile ? { tile: [size[0], size[1]] as [number, number] } : {}),
      ...(kind === "hdf" ? { pack: { size: 2.2, unit: UNIT.pack } } : {}),
      ...(f && lp ? choice(f, lp.low, lp.high) : {}),
    }, `floor:${wet ? "wet" : "dry"}:${f?.id ?? (mine ? `mine-${fp!.p}` : kind)}:${isTile ? size.join("x") : ""}`);
    if (kind === "hdf") {
      mat("underlay", t.area, { room: name });
      lab("hdf", t.area, { room: name });
    } else if (kind === "marble") {
      lab("marble", t.area, { room: name });
    } else {
      lab("floorTile", t.area, { room: name });
    }
    if (kind !== "hdf" && kind !== "other") tiledFloor += t.area;
    if (!wet && r.type !== "balcony") {
      const run = Math.max(0, t.perimeter - t.doors * 0.9);
      if (kind === "hdf") mat("hdfSkirting", run, { room: name }); else mat("skirting", run, { room: name });
      lab("skirting", run, { room: name });
    }
    // Wall tiles
    if (t.tiled > 0) {
      const tp = r.finish?.tile;
      const tf = tp && !tp.p.startsWith("mine:") ? finish(tp.p) : undefined;
      const tl = tf ? lookupPrice(tf.id) : null;
      const ts = tf?.sizeCm ?? tl?.sizeCm ?? DEFAULT_TILE.wallTile;
      const label: Bi = tf ? tf.line : r.type === "kitchen" ? ["Kitchen splash-back ceramic", "سيراميك ظهر المطبخ (بين الدواليب)"] : ["Bathroom wall ceramic", "سيراميك حوائط الحمامات"];
      mat("wallTile", t.tiled, { room: name, quote: Q.wall, item: label, tile: [ts[0], ts[1]], ...(tf && tl ? choice(tf, tl.low, tl.high) : {}) },
        `wall:${tf?.id ?? (r.type === "kitchen" ? "kitchen" : "bath")}:${ts.join("x")}`);
      lab("wallTile", t.tiled, { room: name });
      tiledWall += t.tiled;
    }
    // Plaster (bare brick only), ceilings and paint
    if (bare) plasterArea += t.netWall + t.area;
    const wp = r.finish?.wall, pf = wp ? finish(wp.p) : undefined;
    const pl = pf ? lookupPrice(pf.id) : null;
    const wetPaint = wet && a.wetPaint === "yes";
    if (t.paintWall > 0) {
      if (pf && pl && pf.cover) {
        // Chosen paint: litres from the tin's two-coat coverage; priced per 9 L bucket.
        const litres = (t.paintWall / pf.cover) * 9;
        const pr = levelPoint(pl.low, pl.high, level);
        mat(wetPaint ? "wetPaint" : "paint", litres, { room: name, quote: Q.paint, item: pf.line, ...choice(pf, pl.low, pl.high), unitPrice: pr / 9 }, `paint:${pf.id}`);
      } else {
        const id = wetPaint ? "wetPaint" : a.paint === "washable" ? "washPaint" : "paint";
        mat(id, t.paintWall * 0.21, { room: name, quote: Q.paint, note: ["2 coats ≈10 m²/L per coat", "وجهين ≈١٠ م²/لتر للوجه"] });
      }
    }
    mat(wetPaint ? "wetPaint" : "ceilPaint", t.area * 0.21, { room: name, quote: Q.paint }, wetPaint ? "wetPaint" : "ceilPaint");
    paintArea += t.paintWall + t.area;
    if (a.paint === "accent" && (r.type === "living" || r.type === "bedroom" || r.type === "dining")) {
      const acc2 = Math.max(r.width, r.length) * r.height;
      mat("wallpaper", acc2, { room: name });
      lab("wallpaper", acc2, { room: name });
    }
    // Ceilings
    if (a.ceiling === "gypsum" && r.type !== "corridor" && r.type !== "balcony") {
      const area = r.type === "bathroom" ? t.area : wet ? 0 : t.area * 0.4;
      if (area > 0) {
        mat(r.type === "bathroom" ? "gypGreen" : "gypBoard", area, { room: name });
        mat("gypStud", area * 3, { room: name });
        mat("gypSundry", area, { room: name });
        lab("gypsum", area, { room: name });
      }
    }
    if (a.ceiling !== "plain" && !wet && r.type !== "balcony") {
      mat("cornice", t.perimeter, { room: name });
      lab("cornice", t.perimeter, { room: name });
    }
  }
  // Tile accessories
  if (tiledFloor > 0) {
    mat("bedSand", tiledFloor * 0.05, { note: ["≈5 cm bed under the tiles", "فرشة ≈٥ سم تحت البلاط"] });
    mat("floorCement", tiledFloor * 0.22, { note: ["≈0.22 bag per m² of tiled floor", "≈٠٫٢٢ شيكارة لكل م² بلاط"] });
  }
  if (tiledWall > 0) mat("adhesive", tiledWall * 5, { note: ["≈5 kg per m² of wall tiles", "≈٥ كجم لكل م² سيراميك حوائط"] });
  if (tiledFloor + tiledWall > 0) mat("grout", (tiledFloor + tiledWall) * 0.3, { note: ["≈0.3 kg per m²", "≈٠٫٣ كجم لكل م²"] });
  if (q.floor > 0) mat("floorProtect", q.floor);
  if (plasterArea > 0) {
    mat("plasterSand", plasterArea * 0.025, { note: ["≈2 cm average thickness", "سُمك متوسط ≈٢ سم"] });
    mat("plasterCement", plasterArea * 0.14, { note: ["≈0.14 bag per m²", "≈٠٫١٤ شيكارة لكل م²"] });
    mat("plasterMesh", q.perimeter);
    lab("plaster", plasterArea);
  }
  if (paintArea > 0) {
    mat("sealer", paintArea * 0.2);
    mat("putty", paintArea * 1.2);
    mat("primer", paintArea * 0.1);
    mat("paintSundry", paintArea);
    lab("paint", paintArea);
  }

  // ---------- Electrical ----------
  const levels = new Set(input.rooms.map((r) => r.level ?? 0)).size || 1;
  const lightRun = q.lights * 5 * 3 + q.spots * 1.5 * 3;
  mat(level === "economy" ? "cable15" : "cable2", lightRun, { note: ["≈5 m × 3 cores per light point", "≈٥ م × ٣ أسلاك لكل نقطة إنارة"] });
  mat("cable3", q.sockets * 4.5 * 3, { note: ["≈4.5 m × 3 cores per socket", "≈٤٫٥ م × ٣ أسلاك لكل بريزة"] });
  mat("cable4", q.dedicated * 12 * 3, { note: ["Own circuit for each heater, washer, dishwasher or oven", "دائرة مستقلة لكل سخان أو غسالة أو فرن"] });
  mat("cable6", q.acPoints * 15 * 3, { note: ["Own circuit for each air-conditioner", "دائرة مستقلة لكل تكييف"] });
  mat("cable10", levels * 15 * 3, { note: ["Feeder from the meter to each floor's board", "التغذية من العداد للوحة كل دور"] });
  mat("dataCable", q.dataPoints * 15);
  // A light point includes its switch, as electricians in Egypt count them.
  const elecPoints = q.sockets + q.lights + q.acPoints + q.dataPoints + q.dedicated + Math.ceil(q.spots / 3);
  if (bare) {
    mat("conduit", elecPoints * 6);
    mat("backbox", q.sockets + q.switches + q.lights + q.dataPoints + q.dedicated);
  }
  mat("dboard", levels);
  mat("breaker", q.circuits);
  lab(bare ? "elecPoint" : "elecWire", elecPoints);
  lab("boardFit", levels);

  // ---------- Plumbing, waterproofing, gas ----------
  const plumbPoints = input.rooms.reduce((s, r) => s + r.items.filter((it) => (itemDims(it)?.water ?? 0) > 0).length, 0);
  if (bare) {
    mat("ppr", q.waterPoints * 6);
    mat("pprFit", q.waterPoints * 4);
    mat("drainPipe", q.drainPoints * 3);
    mat("floorDrain", q.floorDrains);
    mat("mixBody", q.concealedMixers);
    mat("cistern", q.concealedFrames);
    mat("acDrain", q.acPoints * 4);
    lab("plumbPoint", plumbPoints + q.floorDrains, { note: ["One point per fixture (toilet, basin, shower, sink, washer, heater…) and floor drain", "نقطة لكل جهاز (قاعدة، حوض، دش، حوض مطبخ، غسالة، سخان…) وكل بلاعة"] });
  }
  if (a.waterproof !== "none") {
    const up = q.wetUpstand + q.roofArea;
    if (a.waterproof !== "cement") { mat("bitumen", up * 1.15, { note: ["Floor + 30 cm up the walls, 15% overlap", "الأرضية + ٣٠ سم على الحوائط، ١٥٪ تراكب"] }); mat("bitPrimer", up * 0.3); }
    if (a.waterproof !== "bitumen") mat("cemWp", up * 3, { note: ["Two crossed coats ≈3 kg/m²", "وجهين متعامدين ≈٣ كجم/م²"] });
    mat("screedCement", q.wetFloor * 0.15);
    lab("waterproof", up * (a.waterproof === "both" ? 1.5 : 1));
  }
  mat("gasPoint", q.gasPoints);

  // ---------- Fixtures ----------
  const pendants = input.rooms.reduce((s, r) => s + r.items.filter((i) => i.kind === "pendant").length, 0);
  mat("mixer", q.mixers);
  mat("angleValve", q.waterPoints);
  mat("bathAcc", q.bathrooms);
  mat("silicone", q.wetRooms * 2);
  mat("plates", q.sockets + q.switches);
  mat("lightFitting", Math.max(0, q.lights - pendants), pendants ? { note: ["Rooms with a pendant you picked are in Furniture & lighting", "الغرف اللي فيها نجفة اخترتها محسوبة في الأثاث والإضاءة"] } : {});
  mat("spot", q.spots);
  if (a.ceiling === "gypsum") mat("ledStrip", q.dryPerimeter * 0.6);
  if (q.floor > 0) lab("cleaning", q.floor);

  // ---------- Windows & doors ----------
  const winDefault = defaultWindowProfile(a.windows, level);
  const doorDef = DEFAULT_DOOR[level];
  const roomById = new Map(input.rooms.map((r) => [r.id, r]));
  const winIds = new Set(WINDOW_PROFILES.map((p) => p.id)), doorIds = new Set(DOOR_PROFILES.map((p) => p.id));
  const addWindow = (profile: string, area: number, chosen: boolean, room?: string) => {
    if (profile === "keep" || !(area > 0)) return;
    const p = WINDOW_PROFILES.find((x) => x.id === profile)!;
    custom(`win:${profile}`, {
      ref: profile, refKind: "profile", category: "carpentry", phase: "carpentry", kind: "material", item: p.label, hint: p.note, unit: UNIT.m2,
      unitPrice: pricing.profiles[profile] ?? p.price, supplier: SUPPLIER.alu, quote: Q.windows, chosen, note: ["Supplied & fitted, priced per m² of window", "توريد وتركيب، بالمتر المربع للشباك"],
    }, area, room);
  };
  const addDoor = (profile: string, chosen: boolean, room?: string) => {
    const p = DOOR_PROFILES.find((x) => x.id === profile)!;
    custom(`door:${profile}`, {
      ref: profile, refKind: "profile", category: "carpentry", phase: "carpentry", kind: "material", item: p.label, hint: p.note, unit: UNIT.door,
      unitPrice: pricing.profiles[profile] ?? p.price, supplier: profile === "alu" || profile === "glass" ? SUPPLIER.alu : SUPPLIER.wood, quote: Q.doors, chosen,
      note: ["Leaf, frame and hardware, fitted", "الضلفة والحلق والإكسسوار، شامل التركيب"],
    }, 1, room);
  };
  let entrance = false;
  for (const o of geo.openings) {
    const rs = o.rooms.map((id) => roomById.get(id)).filter((r): r is Room => !!r);
    const room = rs[0]?.name;
    if (o.kind === "window") { addWindow(o.profile && winIds.has(o.profile) ? o.profile : winDefault, o.area, !!o.profile && winIds.has(o.profile), room); continue; }
    if (o.profile && doorIds.has(o.profile)) { addDoor(o.profile, true, room); if (o.exterior) entrance = true; continue; }
    if (o.exterior) {
      const outside = rs.some((r) => r.type === "balcony" || isOutdoor(r.type));
      if (!outside) entrance = true;
      addDoor(outside ? "glass" : "armoured", false, room);
    } else addDoor(rs.some((r) => r.type === "bathroom") ? doorDef.bath : doorDef.internal, false, room);
  }
  for (const r of input.rooms) {
    const g = geo.rooms[r.id];
    if (!g || g.drawn || isOutdoor(r.type)) continue;
    if (g.windowArea > 0) addWindow(winDefault, g.windowArea, false, r.name);
    for (let i = 0; i < g.doors; i++) addDoor(r.type === "bathroom" ? doorDef.bath : doorDef.internal, false, r.name);
  }
  if (!entrance && input.rooms.some((r) => !isOutdoor(r.type))) addDoor("armoured", false);

  // Countertop
  const kitchens = input.rooms.filter((r) => r.type === "kitchen").length;
  const counterRun = q.counterRun > 0 ? q.counterRun : kitchens * 2.4;
  const counterId = a.counter === "marble" ? "counterMarble" : a.counter === "quartz" ? "counterQuartz" : "counterGranite";
  mat(counterId, counterRun, { quote: Q.counter });

  // ---------- Placed items: sanitaryware & kitchen units in the estimate, the rest as furniture ----------
  const furnMap = new Map<string, FurnitureLine>();
  for (const r of input.rooms) for (const it of r.items) {
    const c = catalogItem(it.kind);
    if (!c || SKIP_KINDS.has(it.kind)) continue;
    const price = itemPrice(it, products, level);
    const units = itemUnits(it, price?.unit);
    const unitP = price ? price.point : null;
    const measured = units !== 1 || /run|metre|m²|step/.test(price?.unit?.[0] ?? "");
    const brand = provider(it.brand)?.name;
    const key = `${it.kind}@${it.product ?? it.brand ?? ""}@${it.variant ?? ""}`;
    // Sanitaryware and heaters are part of the finishing estimate; furniture, kitchen units and appliances are listed apart.
    if (FIXTURE_KINDS.has(it.kind)) {
      if (unitP === null) continue;
      custom(`item:${key}`, {
        ref: it.product ?? it.kind, refKind: price?.chosen && it.product ? "product" : "item", category: "fixtures", phase: "finishing", kind: "material",
        item: price?.product ?? c.label, unit: measured && price?.unit ? price.unit : UNIT.pc, unitPrice: unitP,
        supplier: brand ?? c.buy, brand, product: price?.product, priceRange: price ? [price.low, price.high] : undefined, chosen: !!price?.chosen, quote: Q.sanitary,
      }, units, r.name);
      lab("sanitary", 1, { room: r.name });
      continue;
    }
    const cur = furnMap.get(key);
    if (cur) {
      cur.count += 1; if (!cur.rooms.includes(r.name)) cur.rooms.push(r.name);
      cur.total += (unitP ?? 0) * units;
      continue;
    }
    furnMap.set(key, {
      id: key, kind: it.kind, label: c.label, brand, product: price?.product, count: 1, rooms: [r.name],
      low: price ? price.low * units : null, high: price ? price.high * units : null, unitPrice: unitP === null ? null : unitP * units, total: (unitP ?? 0) * units,
      buy: brand ?? c.buy, chosen: !!price?.chosen,
    });
  }
  const furniture = [...furnMap.values()];

  // ---------- Finalise lines: waste, packs, prices, discounts ----------
  const lines: EstimateLine[] = [];
  for (const l of acc.values()) {
    const waste = l.wasteKey ? pricing.waste[l.wasteKey] ?? 0 : 0;
    const gross = l.net * (1 + waste);
    let buyQty = gross;
    let pack = l.pack;
    if (l.tile) {
      const tq = tileQuantity(l.net, waste, l.tile[0], l.tile[1]);
      pack = { size: tq.box.boxM2, unit: UNIT.box, count: tq.boxes };
      buyQty = tq.buyM2;
    } else if (pack) {
      const count = Math.ceil(gross / pack.size - 1e-9);
      pack = { ...pack, count };
      buyQty = count * pack.size;
    } else if (WHOLE.has(l.unit) && l.kind === "material") {
      // Counted items (pieces, bags, doors…) are bought whole: a pack of one.
      const count = Math.ceil(gross - 1e-9);
      pack = { size: 1, unit: l.unit, count };
      buyQty = count;
    }
    const total = Math.round(buyQty * l.unitPrice);
    const { tile: _tile, ...rest } = l;
    void _tile;
    const line: EstimateLine = { ...rest, net: r2(l.net), waste, gross: r2(gross), buyQty: r2(buyQty), unitPrice: r2(l.unitPrice), total, pack };
    if (line.kind === "material") {
      const ds = pricing.discounts.filter((d) => d.category === line.category || d.category === "all");
      const best = ds.sort((x, y) => discountPct(y) - discountPct(x))[0];
      if (best && discountPct(best) > 0) line.discount = { supplier: best.supplier, pct: discountPct(best), saving: Math.round((total * discountPct(best)) / 100), note: best.note };
    }
    lines.push(line);
  }
  const catOrder = COST_CATEGORIES.map((c) => c.id);
  lines.sort((x, y) => catOrder.indexOf(x.category) - catOrder.indexOf(y.category) || (x.kind === y.kind ? 0 : x.kind === "material" ? -1 : 1));

  // ---------- Totals ----------
  const sum = (xs: EstimateLine[]) => xs.reduce((s, l) => s + l.total, 0);
  const materials = sum(lines.filter((l) => l.kind === "material"));
  const labour = sum(lines.filter((l) => l.kind === "labour"));
  const subtotal = materials + labour;
  const hiddenAmt = Math.round(subtotal * pricing.hidden);
  const grand = subtotal + hiddenAmt;
  const categories: CategoryTotal[] = COST_CATEGORIES.map((c) => {
    if (c.id === "hidden") return { id: c.id, label: c.label, hint: c.hint, materials: 0, labour: 0, total: hiddenAmt, share: grand ? hiddenAmt / grand : 0, saving: 0, discounts: [] };
    const ls = lines.filter((l) => l.category === c.id);
    const m = sum(ls.filter((l) => l.kind === "material")), lb = sum(ls.filter((l) => l.kind === "labour"));
    return {
      id: c.id, label: c.label, hint: c.hint, materials: m, labour: lb, total: m + lb, share: grand ? (m + lb) / grand : 0,
      saving: ls.reduce((s, l) => s + (l.discount?.saving ?? 0), 0),
      discounts: pricing.discounts.filter((d) => d.category === c.id || d.category === "all"),
    };
  });
  const phases: PhaseTotal[] = PHASES.map((p) => {
    const st = sum(lines.filter((l) => l.phase === p.id));
    const h = subtotal ? Math.round((hiddenAmt * st) / subtotal) : 0;
    return { id: p.id, label: p.label, subtotal: st, hidden: h, total: st + h, share: subtotal ? st / subtotal : 0 };
  });
  // Rounding: put any difference on the largest phase so the parts add up to the hidden total.
  const drift = hiddenAmt - phases.reduce((s, p) => s + p.hidden, 0);
  if (drift && phases.length) { const big = phases.reduce((b, p) => (p.subtotal > b.subtotal ? p : b)); big.hidden += drift; big.total += drift; }
  const saving = lines.reduce((s, l) => s + (l.discount?.saving ?? 0), 0);
  const fLow = furniture.reduce((s, f) => s + (f.low ?? 0) * f.count, 0), fHigh = furniture.reduce((s, f) => s + (f.high ?? 0) * f.count, 0);
  const fMid = furniture.reduce((s, f) => s + f.total, 0);
  const floorArea = geo.totals.floorArea;
  const budgetAmt = typeof a.budget === "number" && a.budget > 0 ? a.budget : 0;
  const ratio = budgetAmt ? grand / budgetAmt : 0;

  const finishes: QuoteLine[] = lines.filter((l) => l.quote).map((l) => ({
    id: l.id, group: l.quote!, item: l.item, brand: l.brand, product: l.product, rooms: l.rooms, qty: l.buyQty, unit: l.unit, unitPrice: l.unitPrice, total: l.total,
    chosen: !!l.chosen, range: l.priceRange, boxes: l.pack?.unit === UNIT.box ? l.pack.count : undefined,
  }));

  return {
    level, answers: a, answered, mode: input.mode ?? "simple", pricing, geo, floorArea, lines, categories, phases,
    hidden: { pct: pricing.hidden, amount: hiddenAmt, perPhase: phases },
    totals: { materials, labour, subtotal, hidden: hiddenAmt, grand, saving, furniture: { low: Math.round(fLow), high: Math.round(fHigh), mid: Math.round(fMid) }, withFurniture: grand + Math.round(fMid) },
    perM2: floorArea > 0 ? Math.round(grand / floorArea) : 0,
    levelRange: LEVEL_PRICE[level],
    budget: budgetAmt ? { amount: budgetAmt, diff: budgetAmt - grand, ratio, status: ratio <= 0.95 ? "under" : ratio <= 1.05 ? "close" : "over" } : null,
    finishes, furniture,
  };

  function choice(f: Finish, lo: number, hi: number) {
    const brand = provider(f.provider)?.name;
    return { brand, product: f.line, priceRange: [lo, hi] as [number, number], chosen: true, unitPrice: levelPoint(lo, hi, level), ref: f.id, refKind: "product" as const };
  }
}

/** Lines grouped by category, in display order (materials first, then labour). */
export function linesByCategory(e: Estimate, kind?: "material" | "labour") {
  return COST_CATEGORIES.filter((c) => c.id !== "hidden").map((c) => ({ ...c, lines: e.lines.filter((l) => l.category === c.id && (!kind || l.kind === kind)) })).filter((g) => g.lines.length);
}

/** Format EGP with Latin digits (Arabic text keeps western numerals, as Egyptian price lists do). */
export function fmtEGP(n: number, lang: "en" | "ar", withUnit = true) {
  const s = new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US", { maximumFractionDigits: 0 }).format(Math.round(n));
  return withUnit ? `${s} ${lang === "ar" ? "ج.م" : "EGP"}` : s;
}

export function fmtQty(n: number, lang: "en" | "ar") {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US", { maximumFractionDigits: n < 10 ? 2 : 1 }).format(n);
}
