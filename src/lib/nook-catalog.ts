// Room types and the catalogue of furniture, kitchen and bathroom parts and
// appliances a user can place in a room. Shapes are simple blocks in metres.

export type Bi = readonly [string, string];
export const pick = (lang: "en" | "ar", p: Bi) => p[lang === "ar" ? 1 : 0];

export type RoomType = "living" | "bedroom" | "kitchen" | "bathroom" | "dining" | "corridor" | "balcony";

export const ROOM_TYPES: { id: RoomType; label: Bi }[] = [
  { id: "living", label: ["Living / reception", "معيشة / ريسبشن"] },
  { id: "bedroom", label: ["Bedroom", "غرفة نوم"] },
  { id: "kitchen", label: ["Kitchen", "مطبخ"] },
  { id: "bathroom", label: ["Bathroom", "حمام"] },
  { id: "dining", label: ["Dining", "سفرة"] },
  { id: "corridor", label: ["Corridor / hall", "طرقة / ممر"] },
  { id: "balcony", label: ["Balcony", "بلكونة"] },
];

export const roomTypeLabel = (t: RoomType, lang: "en" | "ar") => pick(lang, ROOM_TYPES.find((r) => r.id === t)?.label ?? ["Room", "غرفة"]);

export const isWet = (t: RoomType) => t === "bathroom" || t === "kitchen";

/** Guess a type from an older room's name (used when upgrading saved data). */
export function guessType(name: string): RoomType {
  const s = name.toLowerCase();
  if (/(bath|wc|toilet|حمام)/.test(s)) return "bathroom";
  if (/(kitchen|مطبخ)/.test(s)) return "kitchen";
  if (/(bed|نوم)/.test(s)) return "bedroom";
  if (/(dining|سفرة)/.test(s)) return "dining";
  if (/(hall|corridor|طرقة|ممر)/.test(s)) return "corridor";
  if (/(balcon|بلكون)/.test(s)) return "balcony";
  return "living";
}

export type ItemGroup = "furniture" | "kitchen" | "bathroom" | "appliance";

export const GROUPS: { id: ItemGroup; label: Bi }[] = [
  { id: "furniture", label: ["Furniture", "أثاث"] },
  { id: "kitchen", label: ["Kitchen parts", "أجزاء المطبخ"] },
  { id: "bathroom", label: ["Bathroom parts", "أجزاء الحمام"] },
  { id: "appliance", label: ["Appliances", "أجهزة"] },
];

export type Tone = "accent" | "wood" | "white" | "steel" | "dark" | "glass" | "stone" | "green" | "fabric";

/** One block: [shape, width, height, depth, x, y, z, tone]. y is the block's centre. */
export type Part = readonly ["box" | "cyl" | "ball", number, number, number, number, number, number, Tone];

export interface CatalogItem {
  id: string;
  group: ItemGroup;
  label: Bi;
  /** Footprint width (x) and depth (z) in metres. */
  w: number;
  d: number;
  parts: Part[];
  /** Plumbing/electrical needs that feed the plan's quantities. */
  water?: number; // supply points (cold + hot)
  drain?: number;
  socket?: boolean;
  gas?: boolean;
  /** Where to buy, as shop types. */
  buy: Bi;
}

const B = (w: number, h: number, d: number, x: number, y: number, z: number, t: Tone): Part => ["box", w, h, d, x, y, z, t];
const C = (w: number, h: number, x: number, y: number, z: number, t: Tone): Part => ["cyl", w, h, w, x, y, z, t];

const FURN: Bi = ["Furniture showroom or online store", "معرض أثاث أو متجر إلكتروني"];
const KITCH: Bi = ["Kitchen workshop or showroom", "ورشة أو معرض مطابخ"];
const SANI: Bi = ["Sanitaryware showroom", "معرض أدوات صحية"];
const APPL: Bi = ["Appliance store", "معرض أجهزة منزلية"];

export const CATALOG: CatalogItem[] = [
  // Furniture
  { id: "sofa", group: "furniture", label: ["Sofa (3 seats)", "كنبة ٣ مقاعد"], w: 2.1, d: 0.9, buy: FURN,
    parts: [B(2.1, 0.42, 0.9, 0, 0.21, 0, "accent"), B(2.1, 0.45, 0.18, 0, 0.62, -0.36, "accent"), B(0.18, 0.62, 0.9, -0.96, 0.31, 0, "accent"), B(0.18, 0.62, 0.9, 0.96, 0.31, 0, "accent")] },
  { id: "armchair", group: "furniture", label: ["Armchair", "كرسي فوتيه"], w: 0.85, d: 0.85, buy: FURN,
    parts: [B(0.85, 0.42, 0.85, 0, 0.21, 0, "fabric"), B(0.85, 0.45, 0.16, 0, 0.62, -0.35, "fabric")] },
  { id: "coffeeTable", group: "furniture", label: ["Coffee table", "ترابيزة وسط"], w: 1.1, d: 0.6, buy: FURN,
    parts: [B(1.1, 0.05, 0.6, 0, 0.4, 0, "wood"), B(0.9, 0.36, 0.45, 0, 0.18, 0, "dark")] },
  { id: "tvUnit", group: "furniture", label: ["TV unit", "وحدة تلفزيون"], w: 1.8, d: 0.4, buy: FURN,
    parts: [B(1.8, 0.5, 0.4, 0, 0.25, 0, "wood")] },
  { id: "diningTable", group: "furniture", label: ["Dining table (6)", "سفرة ٦ أفراد"], w: 1.6, d: 0.9, buy: FURN,
    parts: [B(1.6, 0.05, 0.9, 0, 0.73, 0, "wood"), B(0.08, 0.7, 0.08, -0.7, 0.35, -0.35, "dark"), B(0.08, 0.7, 0.08, 0.7, 0.35, -0.35, "dark"), B(0.08, 0.7, 0.08, -0.7, 0.35, 0.35, "dark"), B(0.08, 0.7, 0.08, 0.7, 0.35, 0.35, "dark")] },
  { id: "chair", group: "furniture", label: ["Chair", "كرسي"], w: 0.45, d: 0.5, buy: FURN,
    parts: [B(0.45, 0.05, 0.45, 0, 0.45, 0.02, "wood"), B(0.45, 0.45, 0.05, 0, 0.7, -0.22, "wood"), B(0.4, 0.43, 0.4, 0, 0.21, 0.02, "dark")] },
  { id: "bedDouble", group: "furniture", label: ["Double bed", "سرير مزدوج"], w: 1.7, d: 2.1, buy: FURN,
    parts: [B(1.6, 0.4, 2.0, 0, 0.2, 0.05, "wood"), B(1.55, 0.2, 1.9, 0, 0.5, 0.08, "white"), B(1.7, 1.05, 0.08, 0, 0.52, -1.0, "accent"), B(1.4, 0.12, 0.35, 0, 0.66, -0.7, "white")] },
  { id: "bedSingle", group: "furniture", label: ["Single bed", "سرير فردي"], w: 1.0, d: 2.1, buy: FURN,
    parts: [B(0.95, 0.4, 2.0, 0, 0.2, 0.05, "wood"), B(0.9, 0.2, 1.9, 0, 0.5, 0.08, "white"), B(1.0, 0.95, 0.08, 0, 0.47, -1.0, "accent")] },
  { id: "nightstand", group: "furniture", label: ["Bedside table", "كومودينو"], w: 0.5, d: 0.4, buy: FURN,
    parts: [B(0.5, 0.5, 0.4, 0, 0.25, 0, "wood")] },
  { id: "wardrobe", group: "furniture", label: ["Wardrobe", "دولاب"], w: 1.8, d: 0.6, buy: FURN,
    parts: [B(1.8, 2.3, 0.6, 0, 1.15, 0, "wood"), B(0.02, 2.1, 0.02, 0, 1.15, 0.31, "dark")] },
  { id: "desk", group: "furniture", label: ["Desk", "مكتب"], w: 1.2, d: 0.6, buy: FURN,
    parts: [B(1.2, 0.04, 0.6, 0, 0.74, 0, "wood"), B(0.4, 0.72, 0.55, 0.38, 0.36, 0, "white")] },
  { id: "bookshelf", group: "furniture", label: ["Bookshelf", "مكتبة"], w: 0.9, d: 0.35, buy: FURN,
    parts: [B(0.9, 1.9, 0.35, 0, 0.95, 0, "wood")] },
  { id: "rug", group: "furniture", label: ["Rug", "سجادة"], w: 2.0, d: 1.4, buy: FURN,
    parts: [B(2.0, 0.015, 1.4, 0, 0.008, 0, "fabric")] },
  { id: "plant", group: "furniture", label: ["Plant", "نبتة"], w: 0.45, d: 0.45, buy: ["Garden centre", "مشتل"],
    parts: [C(0.35, 0.35, 0, 0.175, 0, "stone"), ["ball", 0.6, 0.7, 0.6, 0, 0.7, 0, "green"]] },
  // Kitchen
  { id: "baseCabinets", group: "kitchen", label: ["Base cabinets + countertop (1.8 m)", "وحدات سفلية + رخامة (1.8 م)"], w: 1.8, d: 0.6, buy: KITCH,
    parts: [B(1.8, 0.86, 0.58, 0, 0.43, -0.01, "wood"), B(1.8, 0.04, 0.62, 0, 0.88, 0, "stone")] },
  { id: "wallCabinets", group: "kitchen", label: ["Wall cabinets (1.8 m)", "وحدات علوية (1.8 م)"], w: 1.8, d: 0.35, buy: KITCH,
    parts: [B(1.8, 0.7, 0.35, 0, 1.85, 0, "wood")] },
  { id: "sinkUnit", group: "kitchen", label: ["Sink unit", "وحدة الحوض"], w: 1.0, d: 0.6, water: 2, drain: 1, buy: KITCH,
    parts: [B(1.0, 0.86, 0.58, 0, 0.43, -0.01, "wood"), B(1.0, 0.04, 0.62, 0, 0.88, 0, "stone"), B(0.6, 0.03, 0.4, 0, 0.905, 0, "steel")] },
  { id: "island", group: "kitchen", label: ["Kitchen island", "جزيرة مطبخ"], w: 1.8, d: 0.9, socket: true, buy: KITCH,
    parts: [B(1.8, 0.86, 0.9, 0, 0.43, 0, "wood"), B(1.9, 0.04, 1.0, 0, 0.88, 0, "stone")] },
  { id: "cooker", group: "kitchen", label: ["Cooker / oven", "بوتاجاز / فرن"], w: 0.6, d: 0.6, gas: true, socket: true, buy: APPL,
    parts: [B(0.6, 0.86, 0.6, 0, 0.43, 0, "steel"), B(0.6, 0.03, 0.6, 0, 0.875, 0, "dark")] },
  { id: "hood", group: "kitchen", label: ["Cooker hood", "شفاط"], w: 0.6, d: 0.5, socket: true, buy: APPL,
    parts: [B(0.6, 0.12, 0.5, 0, 1.6, 0, "steel"), B(0.25, 0.5, 0.25, 0, 1.9, -0.1, "steel")] },
  { id: "fridge", group: "kitchen", label: ["Fridge", "ثلاجة"], w: 0.7, d: 0.7, socket: true, buy: APPL,
    parts: [B(0.7, 1.8, 0.68, 0, 0.9, 0, "white"), B(0.02, 0.5, 0.03, 0.28, 1.3, 0.35, "steel")] },
  { id: "dishwasher", group: "kitchen", label: ["Dishwasher", "غسالة أطباق"], w: 0.6, d: 0.6, water: 1, drain: 1, socket: true, buy: APPL,
    parts: [B(0.6, 0.86, 0.58, 0, 0.43, 0, "steel")] },
  // Bathroom
  { id: "toilet", group: "bathroom", label: ["Toilet", "قاعدة حمام"], w: 0.4, d: 0.7, water: 1, drain: 1, buy: SANI,
    parts: [B(0.38, 0.4, 0.5, 0, 0.2, 0.08, "white"), B(0.38, 0.4, 0.18, 0, 0.6, -0.25, "white"), B(0.4, 0.03, 0.5, 0, 0.415, 0.08, "white")] },
  { id: "vanity", group: "bathroom", label: ["Basin + vanity + mirror", "حوض + وحدة + مرآة"], w: 0.8, d: 0.48, water: 2, drain: 1, buy: SANI,
    parts: [B(0.8, 0.6, 0.45, 0, 0.5, -0.01, "wood"), B(0.8, 0.12, 0.48, 0, 0.86, 0, "white"), B(0.7, 0.8, 0.02, 0, 1.55, -0.23, "glass")] },
  { id: "shower", group: "bathroom", label: ["Shower enclosure", "كابينة شاور"], w: 0.9, d: 0.9, water: 2, drain: 1, buy: SANI,
    parts: [B(0.9, 0.06, 0.9, 0, 0.03, 0, "white"), B(0.9, 1.95, 0.02, 0, 1.0, 0.44, "glass"), B(0.02, 1.95, 0.9, -0.44, 1.0, 0, "glass"), C(0.18, 0.02, 0.2, 2.0, -0.3, "steel")] },
  { id: "bathtub", group: "bathroom", label: ["Bathtub", "بانيو"], w: 1.7, d: 0.75, water: 2, drain: 1, buy: SANI,
    parts: [B(1.7, 0.55, 0.75, 0, 0.275, 0, "white"), B(1.5, 0.02, 0.55, 0, 0.56, 0, "glass")] },
  { id: "waterHeater", group: "bathroom", label: ["Water heater", "سخان مياه"], w: 0.45, d: 0.45, water: 2, socket: true, buy: APPL,
    parts: [C(0.42, 0.8, 0, 1.8, 0, "white")] },
  { id: "washer", group: "bathroom", label: ["Washing machine", "غسالة ملابس"], w: 0.6, d: 0.6, water: 1, drain: 1, socket: true, buy: APPL,
    parts: [B(0.6, 0.85, 0.58, 0, 0.425, 0, "white"), C(0.35, 0.02, 0, 0.5, 0.3, "glass")] },
  // Appliances
  { id: "ac", group: "appliance", label: ["Split AC unit", "تكييف سبليت"], w: 0.9, d: 0.3, socket: true, drain: 0, buy: APPL,
    parts: [B(0.9, 0.3, 0.25, 0, 2.2, 0, "white")] },
  { id: "tv", group: "appliance", label: ["Wall TV", "شاشة حائط"], w: 1.3, d: 0.1, socket: true, buy: APPL,
    parts: [B(1.3, 0.75, 0.05, 0, 1.15, -0.02, "dark")] },
  { id: "floorLamp", group: "appliance", label: ["Floor lamp", "أباجورة أرضية"], w: 0.4, d: 0.4, socket: true, buy: FURN,
    parts: [C(0.3, 0.03, 0, 0.015, 0, "dark"), C(0.03, 1.5, 0, 0.75, 0, "dark"), C(0.35, 0.3, 0, 1.55, 0, "white")] },
];

export const catalogItem = (id: string) => CATALOG.find((c) => c.id === id);

export interface PlacedItem { id: string; kind: string; x: number; z: number; rot: 0 | 90 | 180 | 270 }

/** Footprint after rotation. */
export function footprint(c: CatalogItem, rot: number) {
  return rot === 90 || rot === 270 ? { fw: c.d, fd: c.w } : { fw: c.w, fd: c.d };
}

/** Keep an item inside the room's walls. */
export function clampItem(p: PlacedItem, w: number, l: number): PlacedItem {
  const c = catalogItem(p.kind);
  if (!c) return p;
  const { fw, fd } = footprint(c, p.rot);
  const hx = Math.max(0, w / 2 - fw / 2);
  const hz = Math.max(0, l / 2 - fd / 2);
  return { ...p, x: Math.max(-hx, Math.min(hx, p.x)), z: Math.max(-hz, Math.min(hz, p.z)) };
}

/** Item that sits against a wall: rot 0 = back wall, 90 = left, 180 = front, 270 = right. */
type Spec = readonly [kind: string, fx: number, fz: number, rot: PlacedItem["rot"], dx?: number, dz?: number];

const LAYOUTS: Record<RoomType, Spec[]> = {
  living: [["rug", 0, -0.1, 0], ["sofa", 0, -1, 0], ["coffeeTable", 0, -0.15, 0], ["tvUnit", 0, 1, 180], ["tv", 0, 1, 180], ["armchair", -1, 0, 90], ["plant", 1, -1, 0], ["ac", -1, 0.4, 90]],
  bedroom: [["bedDouble", 0, -1, 0], ["nightstand", 0, -1, 0, -1.15], ["nightstand", 0, -1, 0, 1.15], ["wardrobe", -1, 0.35, 90], ["ac", 0, -1, 0]],
  kitchen: [["baseCabinets", -1, -1, 0], ["wallCabinets", -1, -1, 0], ["cooker", -1, -1, 0, 1.8], ["hood", -1, -1, 0, 1.8], ["fridge", 1, -1, 0], ["sinkUnit", -1, 0.05, 90], ["dishwasher", -1, 0.05, 90, 0, 0.8]],
  bathroom: [["vanity", -1, -1, 0], ["shower", 1, -1, 0], ["toilet", -1, 0.45, 90], ["waterHeater", -1, -0.2, 90], ["washer", 1, 1, 180]],
  dining: [["diningTable", 0, 0, 0], ["chair", 0, 0, 0, -0.45, -0.65], ["chair", 0, 0, 0, 0.45, -0.65], ["chair", 0, 0, 180, -0.45, 0.65], ["chair", 0, 0, 180, 0.45, 0.65], ["ac", -1, 0, 90]],
  corridor: [],
  balcony: [["plant", 1, -1, 0], ["chair", 0, 0, 0]],
};

let seq = 0;
const itemId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Place one item at a spot defined by wall fractions (-1 = flush to back/left wall). */
export function placeAt(kind: string, fx: number, fz: number, rot: PlacedItem["rot"], w: number, l: number, dx = 0, dz = 0): PlacedItem | null {
  const c = catalogItem(kind);
  if (!c) return null;
  const { fw, fd } = footprint(c, rot);
  const x = fx * Math.max(0, w / 2 - fw / 2) + dx;
  const z = fz * Math.max(0, l / 2 - fd / 2) + dz;
  return clampItem({ id: itemId(), kind, x, z, rot }, w, l);
}

export function defaultItems(type: RoomType, w: number, l: number): PlacedItem[] {
  return LAYOUTS[type].map(([k, fx, fz, rot, dx, dz]) => placeAt(k, fx, fz, rot, w, l, dx, dz)).filter((p): p is PlacedItem => p !== null);
}

/** Groups that make sense first for each room type. */
export function groupFor(type: RoomType): ItemGroup {
  return type === "kitchen" ? "kitchen" : type === "bathroom" ? "bathroom" : "furniture";
}
