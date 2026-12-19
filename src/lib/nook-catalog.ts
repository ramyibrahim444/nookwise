// Room types and the catalogue of furniture, kitchen and bathroom parts and
// appliances a user can place in a room. Shapes are simple blocks in metres.
import { EXTRA_ITEMS, ITEM_OPTIONS } from "@/lib/nook-items";

export type Bi = readonly [string, string];
export const pick = (lang: "en" | "ar", p: Bi) => p[lang === "ar" ? 1 : 0];

export type RoomType = "living" | "bedroom" | "kitchen" | "bathroom" | "dining" | "corridor" | "balcony"
  | "garden" | "roof" | "stairs" | "elevator" | "laundry" | "maid" | "dressing" | "storage";

export const ROOM_TYPES: { id: RoomType; label: Bi }[] = [
  { id: "living", label: ["Living / reception", "معيشة / ريسبشن"] },
  { id: "bedroom", label: ["Bedroom", "غرفة نوم"] },
  { id: "kitchen", label: ["Kitchen", "مطبخ"] },
  { id: "bathroom", label: ["Bathroom", "حمام"] },
  { id: "dining", label: ["Dining", "سفرة"] },
  { id: "corridor", label: ["Corridor / hall", "طرقة / ممر"] },
  { id: "balcony", label: ["Balcony", "بلكونة"] },
  { id: "garden", label: ["Garden", "حديقة"] },
  { id: "roof", label: ["Roof terrace", "روف / تراس علوي"] },
  { id: "stairs", label: ["Internal stairs", "سلم داخلي"] },
  { id: "elevator", label: ["Private elevator", "مصعد خاص"] },
  { id: "laundry", label: ["Laundry", "غرفة غسيل"] },
  { id: "maid", label: ["Maid's room", "غرفة خدمة"] },
  { id: "dressing", label: ["Dressing room", "غرفة ملابس"] },
  { id: "storage", label: ["Storage", "مخزن"] },
];

/** Open-air spaces: no ceiling, low boundary walls. */
export const isOutdoor = (t: RoomType) => t === "garden" || t === "roof";

export const roomTypeLabel = (t: RoomType, lang: "en" | "ar") => pick(lang, ROOM_TYPES.find((r) => r.id === t)?.label ?? ["Room", "غرفة"]);

export const isWet = (t: RoomType) => t === "bathroom" || t === "kitchen" || t === "laundry";

/** Guess a type from an older room's name (used when upgrading saved data). */
export function guessType(name: string): RoomType {
  const s = name.toLowerCase();
  if (/(bath|wc|toilet|حمام)/.test(s)) return "bathroom";
  if (/(kitchen|مطبخ)/.test(s)) return "kitchen";
  if (/(bed|نوم)/.test(s)) return "bedroom";
  if (/(dining|سفرة)/.test(s)) return "dining";
  if (/(hall|corridor|طرقة|ممر)/.test(s)) return "corridor";
  if (/(balcon|بلكون)/.test(s)) return "balcony";
  if (/(garden|حديق)/.test(s)) return "garden";
  if (/(roof|terrace|روف|تراس)/.test(s)) return "roof";
  if (/(stair|سلم)/.test(s)) return "stairs";
  if (/(elevator|lift|مصعد)/.test(s)) return "elevator";
  if (/(laundry|غسيل)/.test(s)) return "laundry";
  if (/(maid|خدمة|مربية)/.test(s)) return "maid";
  if (/(dressing|ملابس)/.test(s)) return "dressing";
  if (/(storage|store|مخزن)/.test(s)) return "storage";
  return "living";
}

export type ItemGroup = "furniture" | "decor" | "kitchen" | "bathroom" | "appliance" | "outdoor" | "structure" | "mine";

export const GROUPS: { id: ItemGroup; label: Bi }[] = [
  { id: "furniture", label: ["Furniture", "أثاث"] },
  { id: "decor", label: ["Decor & lighting", "ديكور وإضاءة"] },
  { id: "kitchen", label: ["Kitchen", "المطبخ"] },
  { id: "bathroom", label: ["Bathroom", "الحمام"] },
  { id: "appliance", label: ["Appliances", "أجهزة"] },
  { id: "outdoor", label: ["Garden & outdoor", "الحديقة والخارج"] },
  { id: "structure", label: ["Stairs & elevator", "السلم والمصعد"] },
  { id: "mine", label: ["From my photos", "من صوري"] },
];

export type Tone = "accent" | "wood" | "white" | "steel" | "dark" | "glass" | "stone" | "green" | "fabric" | "walnut" | "brass" | "marble" | "linen" | "leather" | "light" | "mirror" | "art" | "water" | "rattan";

/** One block: [shape, width, height, depth, x, y, z, tone]. y is the block's centre. */
/** shape, w, h, d, x, y, z, tone, optional turn about the vertical axis (radians). */
export type Part = readonly ["box" | "cyl" | "ball", number, number, number, number, number, number, Tone] | readonly ["box" | "cyl" | "ball", number, number, number, number, number, number, Tone, number];

/** A standard size; dimensions are metres (w across, d deep, h the item's own height). */
export interface StdSize { id: string; label: Bi; w: number; d: number; h: number }
/** A type of the item (e.g. wall-hung toilet, gas heater) with its own shape and needs. */
export interface Variant {
  id: string; label: Bi; parts?: Part[]; w?: number; d?: number; sizes?: StdSize[];
  water?: number; drain?: number; socket?: boolean; gas?: boolean;
  /** Wall-hung toilet or bidet: needs a concealed frame. Concealed: mixer or cistern built into the wall. */
  wallHung?: boolean; concealed?: boolean;
}
export interface Swatch { hex: string; name: Bi }

export interface CatalogItem {
  id: string;
  group: ItemGroup;
  label: Bi;
  /** Footprint width (x) and depth (z) in metres. */
  w: number;
  d: number;
  parts: Part[];
  sizes?: StdSize[];
  variants?: Variant[];
  /** Colours offered for the item's main surface, and the tone a chosen colour replaces. */
  colors?: Swatch[];
  main?: Tone;
  /** Set for items made from the user's own photo: a life-size cut-out of the picture. */
  photo?: { src: string; h: number; wall: boolean };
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

const BASE_ITEMS: CatalogItem[] = [
  // Furniture
  { id: "sofa", group: "furniture", label: ["Sofa (3 seats)", "كنبة ٣ مقاعد"], w: 2.1, d: 0.9, buy: FURN,
    parts: [B(2.1, 0.2, 0.9, 0, 0.18, 0, "accent"), B(0.88, 0.16, 0.66, -0.45, 0.36, 0.08, "accent"), B(0.88, 0.16, 0.66, 0.45, 0.36, 0.08, "accent"), B(1.95, 0.45, 0.2, 0, 0.55, -0.34, "accent"), B(0.18, 0.62, 0.9, -0.96, 0.33, 0, "accent"), B(0.18, 0.62, 0.9, 0.96, 0.33, 0, "accent"), B(0.42, 0.35, 0.12, -0.5, 0.6, -0.18, "linen"), B(0.42, 0.35, 0.12, 0.5, 0.6, -0.18, "linen"), C(0.05, 0.08, -0.9, 0.04, 0.35, "brass"), C(0.05, 0.08, 0.9, 0.04, 0.35, "brass")] },
  { id: "armchair", group: "furniture", label: ["Armchair", "كرسي فوتيه"], w: 0.85, d: 0.85, buy: FURN,
    parts: [B(0.75, 0.16, 0.7, 0, 0.36, 0.05, "fabric"), B(0.75, 0.5, 0.14, 0, 0.62, -0.33, "fabric"), B(0.1, 0.55, 0.8, -0.38, 0.3, 0, "walnut"), B(0.1, 0.55, 0.8, 0.38, 0.3, 0, "walnut")] },
  { id: "coffeeTable", group: "furniture", label: ["Coffee table", "ترابيزة وسط"], w: 1.1, d: 0.6, buy: FURN,
    parts: [B(1.1, 0.04, 0.6, 0, 0.42, 0, "marble"), B(1.0, 0.03, 0.5, 0, 0.12, 0, "walnut"), C(0.04, 0.4, -0.5, 0.2, -0.25, "brass"), C(0.04, 0.4, 0.5, 0.2, -0.25, "brass"), C(0.04, 0.4, -0.5, 0.2, 0.25, "brass"), C(0.04, 0.4, 0.5, 0.2, 0.25, "brass")] },
  { id: "tvUnit", group: "furniture", label: ["TV unit", "وحدة تلفزيون"], w: 1.8, d: 0.4, buy: FURN,
    parts: [B(1.8, 0.42, 0.4, 0, 0.29, 0, "walnut"), B(0.88, 0.36, 0.01, -0.45, 0.29, 0.2, "wood"), B(0.88, 0.36, 0.01, 0.45, 0.29, 0.2, "wood"), B(1.7, 0.08, 0.35, 0, 0.04, 0, "dark")] },
  { id: "diningTable", group: "furniture", label: ["Dining table (6)", "سفرة ٦ أفراد"], w: 1.6, d: 0.9, buy: FURN,
    parts: [B(1.6, 0.05, 0.9, 0, 0.73, 0, "walnut"), ["ball", 0.25, 0.12, 0.25, 0, 0.8, 0, "brass"], B(0.08, 0.7, 0.08, -0.7, 0.35, -0.35, "dark"), B(0.08, 0.7, 0.08, 0.7, 0.35, -0.35, "dark"), B(0.08, 0.7, 0.08, -0.7, 0.35, 0.35, "dark"), B(0.08, 0.7, 0.08, 0.7, 0.35, 0.35, "dark")] },
  { id: "chair", group: "furniture", label: ["Chair", "كرسي"], w: 0.45, d: 0.5, buy: FURN,
    parts: [B(0.45, 0.07, 0.45, 0, 0.46, 0.02, "fabric"), B(0.43, 0.45, 0.05, 0, 0.72, -0.2, "fabric"), B(0.04, 0.43, 0.04, -0.19, 0.21, -0.17, "walnut"), B(0.04, 0.43, 0.04, 0.19, 0.21, -0.17, "walnut"), B(0.04, 0.43, 0.04, -0.19, 0.21, 0.21, "walnut"), B(0.04, 0.43, 0.04, 0.19, 0.21, 0.21, "walnut")] },
  { id: "bedDouble", group: "furniture", label: ["Double bed", "سرير مزدوج"], w: 1.7, d: 2.1, buy: FURN,
    parts: [B(1.6, 0.3, 2.0, 0, 0.2, 0.05, "walnut"), B(1.55, 0.22, 1.9, 0, 0.46, 0.08, "white"), B(1.58, 0.06, 1.2, 0, 0.6, 0.45, "linen"), B(1.7, 1.1, 0.1, 0, 0.55, -1.0, "accent"), B(0.65, 0.14, 0.38, -0.38, 0.64, -0.72, "white"), B(0.65, 0.14, 0.38, 0.38, 0.64, -0.72, "white")] },
  { id: "bedSingle", group: "furniture", label: ["Single bed", "سرير فردي"], w: 1.0, d: 2.1, buy: FURN,
    parts: [B(0.95, 0.3, 2.0, 0, 0.2, 0.05, "walnut"), B(0.9, 0.22, 1.9, 0, 0.46, 0.08, "white"), B(0.93, 0.06, 1.1, 0, 0.6, 0.45, "linen"), B(1.0, 0.95, 0.08, 0, 0.47, -1.0, "accent"), B(0.6, 0.14, 0.38, 0, 0.64, -0.72, "white")] },
  { id: "nightstand", group: "furniture", label: ["Bedside table", "كومودينو"], w: 0.5, d: 0.4, buy: FURN,
    parts: [B(0.5, 0.5, 0.4, 0, 0.25, 0, "walnut"), B(0.46, 0.01, 0.01, 0, 0.35, 0.2, "brass"), C(0.18, 0.04, 0, 0.52, 0, "brass"), C(0.03, 0.25, 0, 0.66, 0, "brass"), C(0.25, 0.18, 0, 0.85, 0, "linen")] },
  { id: "wardrobe", group: "furniture", label: ["Wardrobe", "دولاب"], w: 1.8, d: 0.6, buy: FURN,
    parts: [B(1.8, 2.3, 0.6, 0, 1.15, 0, "wood"), B(0.005, 2.2, 0.01, 0, 1.15, 0.3, "dark"), B(0.005, 2.2, 0.01, -0.6, 1.15, 0.3, "dark"), B(0.005, 2.2, 0.01, 0.6, 1.15, 0.3, "dark"), B(0.02, 0.4, 0.02, -0.05, 1.15, 0.31, "brass"), B(0.02, 0.4, 0.02, 0.05, 1.15, 0.31, "brass")] },
  { id: "desk", group: "furniture", label: ["Desk", "مكتب"], w: 1.2, d: 0.6, buy: FURN,
    parts: [B(1.2, 0.04, 0.6, 0, 0.74, 0, "wood"), B(0.4, 0.72, 0.55, 0.38, 0.36, 0, "white")] },
  { id: "bookshelf", group: "furniture", label: ["Bookshelf", "مكتبة"], w: 0.9, d: 0.35, buy: FURN,
    parts: [B(0.9, 0.03, 0.35, 0, 0.015, 0, "walnut"), B(0.9, 0.03, 0.35, 0, 0.5, 0, "walnut"), B(0.9, 0.03, 0.35, 0, 0.95, 0, "walnut"), B(0.9, 0.03, 0.35, 0, 1.4, 0, "walnut"), B(0.9, 0.03, 0.35, 0, 1.88, 0, "walnut"), B(0.03, 1.9, 0.35, -0.435, 0.95, 0, "walnut"), B(0.03, 1.9, 0.35, 0.435, 0.95, 0, "walnut"), B(0.3, 0.3, 0.22, -0.2, 0.67, 0, "accent"), B(0.25, 0.25, 0.2, 0.2, 1.13, 0, "linen"), ["ball", 0.2, 0.25, 0.2, 0.25, 1.55, 0, "green"]] },
  { id: "rug", group: "decor", label: ["Rug", "سجادة"], w: 2.0, d: 1.4, buy: FURN,
    parts: [B(2.0, 0.015, 1.4, 0, 0.008, 0, "fabric"), B(1.8, 0.016, 1.2, 0, 0.009, 0, "linen")] },
  { id: "plant", group: "decor", label: ["Plant", "نبتة"], w: 0.45, d: 0.45, buy: ["Garden centre", "مشتل"],
    parts: [C(0.35, 0.35, 0, 0.175, 0, "stone"), ["ball", 0.6, 0.7, 0.6, 0, 0.7, 0, "green"], ["ball", 0.45, 0.5, 0.45, 0.12, 1.0, 0.05, "green"]] },
  { id: "sideTable", group: "furniture", label: ["Side table", "ترابيزة جانبية"], w: 0.5, d: 0.5, buy: FURN,
    parts: [C(0.5, 0.03, 0, 0.55, 0, "marble"), C(0.05, 0.53, 0, 0.27, 0, "brass"), C(0.3, 0.02, 0, 0.01, 0, "brass")] },
  { id: "ottoman", group: "furniture", label: ["Pouf / ottoman", "بوف"], w: 0.55, d: 0.55, buy: FURN,
    parts: [C(0.55, 0.42, 0, 0.21, 0, "leather")] },
  { id: "dresser", group: "furniture", label: ["Dresser + mirror", "تسريحة + مرآة"], w: 1.2, d: 0.45, buy: FURN,
    parts: [B(1.2, 0.8, 0.45, 0, 0.4, 0, "walnut"), B(0.7, 0.9, 0.03, 0, 1.35, -0.2, "mirror"), B(1.2, 0.02, 0.46, 0, 0.81, 0, "marble")] },
  { id: "console", group: "furniture", label: ["Entrance console", "كونسول مدخل"], w: 1.1, d: 0.35, buy: FURN,
    parts: [B(1.1, 0.04, 0.35, 0, 0.8, 0, "walnut"), B(0.04, 0.78, 0.3, -0.5, 0.39, 0, "brass"), B(0.04, 0.78, 0.3, 0.5, 0.39, 0, "brass"), B(0.8, 0.8, 0.03, 0, 1.4, -0.15, "mirror")] },
  { id: "shoeCabinet", group: "furniture", label: ["Shoe cabinet", "جزامة"], w: 1.0, d: 0.35, buy: FURN,
    parts: [B(1.0, 1.0, 0.35, 0, 0.5, 0, "white"), B(1.0, 0.02, 0.36, 0, 1.01, 0, "walnut")] },
  { id: "curtains", group: "decor", label: ["Curtains", "ستائر"], w: 2.0, d: 0.15, buy: ["Curtain shop", "محل ستائر"],
    parts: [B(2.1, 0.04, 0.06, 0, 2.55, 0, "brass"), B(0.7, 2.45, 0.08, -0.7, 1.3, 0.02, "linen"), B(0.7, 2.45, 0.08, 0.7, 1.3, 0.02, "linen")] },
  { id: "wallArt", group: "decor", label: ["Wall art", "لوحة حائط"], w: 1.0, d: 0.05, buy: ["Gallery or online store", "جاليري أو متجر إلكتروني"],
    parts: [B(1.0, 0.7, 0.03, 0, 1.6, 0, "walnut"), B(0.92, 0.62, 0.01, 0, 1.6, 0.017, "art")] },
  { id: "mirror", group: "decor", label: ["Wall mirror", "مرآة حائط"], w: 0.8, d: 0.04, buy: FURN,
    parts: [C(0.8, 0.03, 0, 1.5, 0, "brass"), C(0.74, 0.035, 0, 1.5, 0, "mirror")] },
  { id: "pendant", group: "decor", label: ["Pendant light", "نجفة / إضاءة معلقة"], w: 0.5, d: 0.5, socket: true, buy: ["Lighting showroom", "معرض إضاءة"],
    parts: [C(0.01, 0.6, 0, 2.45, 0, "dark"), ["ball", 0.45, 0.3, 0.45, 0, 2.05, 0, "brass"], ["ball", 0.18, 0.18, 0.18, 0, 1.95, 0, "light"]] },
  { id: "spotLights", group: "decor", label: ["Spot lights (row of 3)", "سبوتات (٣)"], w: 1.6, d: 0.1, socket: true, buy: ["Lighting showroom", "معرض إضاءة"],
    parts: [C(0.09, 0.02, -0.6, 2.69, 0, "light"), C(0.09, 0.02, 0, 2.69, 0, "light"), C(0.09, 0.02, 0.6, 2.69, 0, "light")] },
  { id: "towelRail", group: "bathroom", label: ["Towel rail + towels", "شماعة فوط"], w: 0.6, d: 0.1, buy: SANI,
    parts: [B(0.6, 0.02, 0.02, 0, 1.2, 0.05, "steel"), B(0.45, 0.5, 0.03, 0, 0.98, 0.06, "linen")] },
  // Kitchen
  { id: "baseCabinets", group: "kitchen", label: ["Base cabinets + countertop (1.8 m)", "وحدات سفلية + رخامة (1.8 م)"], w: 1.8, d: 0.6, buy: KITCH,
    parts: [B(1.8, 0.86, 0.58, 0, 0.43, -0.01, "wood"), B(1.8, 0.04, 0.62, 0, 0.88, 0, "marble"), B(0.005, 0.7, 0.01, -0.3, 0.45, 0.28, "dark"), B(0.005, 0.7, 0.01, 0.3, 0.45, 0.28, "dark"), B(1.7, 0.1, 0.5, 0, 0.05, -0.03, "dark")] },
  { id: "wallCabinets", group: "kitchen", label: ["Wall cabinets (1.8 m)", "وحدات علوية (1.8 م)"], w: 1.8, d: 0.35, buy: KITCH,
    parts: [B(1.8, 0.7, 0.35, 0, 1.85, 0, "wood")] },
  { id: "sinkUnit", group: "kitchen", label: ["Sink unit", "وحدة الحوض"], w: 1.0, d: 0.6, water: 2, drain: 1, buy: KITCH,
    parts: [B(1.0, 0.86, 0.58, 0, 0.43, -0.01, "wood"), B(1.0, 0.04, 0.62, 0, 0.88, 0, "marble"), B(0.6, 0.03, 0.4, 0, 0.905, 0, "steel"), C(0.03, 0.3, 0, 1.05, -0.24, "steel"), B(0.03, 0.03, 0.18, 0, 1.19, -0.16, "steel")] },
  { id: "island", group: "kitchen", label: ["Kitchen island", "جزيرة مطبخ"], w: 1.8, d: 0.9, socket: true, buy: KITCH,
    parts: [B(1.8, 0.86, 0.9, 0, 0.43, 0, "wood"), B(1.9, 0.04, 1.0, 0, 0.88, 0, "marble")] },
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
    parts: [B(0.8, 0.6, 0.45, 0, 0.5, -0.01, "wood"), B(0.8, 0.12, 0.48, 0, 0.86, 0, "white"), B(0.7, 0.8, 0.02, 0, 1.55, -0.23, "mirror"), C(0.03, 0.18, 0, 1.0, -0.17, "steel")] },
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
    parts: [C(0.3, 0.03, 0, 0.015, 0, "dark"), C(0.03, 1.5, 0, 0.75, 0, "dark"), C(0.35, 0.3, 0, 1.55, 0, "linen"), ["ball", 0.12, 0.12, 0.12, 0, 1.5, 0, "light"]] },
];

export const CATALOG: CatalogItem[] = [...BASE_ITEMS, ...EXTRA_ITEMS].map((c) => ({ ...c, ...(ITEM_OPTIONS[c.id] ?? {}) }));

/** Drag-and-drop type for catalogue items dropped onto the 3D room. */
export const NOOK_KIND_MIME = "application/x-nook-kind";

/** An item made from the user's photo: a cut-out shown at its real size. */
export interface CustomItem { id: string; name: string; w: number; d: number; h: number; src: string; wall: boolean; /** A tile/ceramic sample photo (w × h is the tile size in metres), not furniture. */ tile?: boolean }

const CUSTOM = new Map<string, CatalogItem>();
const TILES = new Map<string, CustomItem>();
/** The owner's own tile photo (size w × h in metres). */
export const customTile = (id: string) => TILES.get(id);

/** Register the user's photo items so the 3D views, plan and lists can find them. */
export function setCustomItems(list: CustomItem[] | undefined) {
  CUSTOM.clear();
  TILES.clear();
  for (const c of list ?? []) {
    if (c.tile) { TILES.set(c.id, c); continue; }
    CUSTOM.set(c.id, { id: c.id, group: "mine", label: [c.name, c.name], w: c.w, d: c.d, parts: [], photo: { src: c.src, h: c.h, wall: c.wall }, buy: FURN });
  }
}
export const customCatalog = () => [...CUSTOM.values()];

export const catalogItem = (id: string) => CATALOG.find((c) => c.id === id) ?? CUSTOM.get(id);

/** rot is in degrees (any angle); 0 = back against the back wall, facing into the room. */
export interface PlacedItem {
  id: string; kind: string; x: number; z: number; rot: number;
  /** Chosen provider (see nook-brands). */ brand?: string;
  /** Chosen type, e.g. wall-hung toilet or gas heater. */ variant?: string;
  /** Chosen size in metres; `std` names the standard size, unset means custom. */ size?: { w: number; d: number; h: number; std?: string };
  /** Colour of the main surface (hex). */ color?: string;
  /** Product picked from the merchant catalogue. */ product?: string;
}

/** Normalise an angle to 0..359. */
export const normRot = (r: number) => ((Math.round(r) % 360) + 360) % 360;

export const variantOf = (c: CatalogItem | undefined, id: string | undefined) => (c && id ? c.variants?.find((v) => v.id === id) : undefined);

/** Height range of a set of parts. */
export function partsSpan(parts: readonly Part[]) {
  let lo = Infinity, hi = -Infinity;
  for (const p of parts) { lo = Math.min(lo, p[5] - p[2] / 2); hi = Math.max(hi, p[5] + p[2] / 2); }
  return Number.isFinite(lo) ? { lo: Math.max(0, lo), hi } : { lo: 0, hi: 0 };
}

export interface ItemDims {
  c: CatalogItem; v?: Variant; parts: readonly Part[];
  /** Effective size (metres) and the model's own size before scaling. */
  w: number; d: number; h: number; baseW: number; baseD: number; baseH: number; lo: number;
  water: number; drain: number; socket: boolean; gas: boolean; sizes: StdSize[];
}

/** The item as placed: its type's shape and needs, and the size the owner chose. */
export function itemDims(p: Pick<PlacedItem, "kind" | "variant" | "size">): ItemDims | null {
  const c = catalogItem(p.kind);
  if (!c) return null;
  // No chosen type means the first (default) type.
  const v = variantOf(c, p.variant) ?? c.variants?.[0];
  const parts = v?.parts ?? c.parts;
  const baseW = v?.w ?? c.w, baseD = v?.d ?? c.d;
  const span = c.photo ? { lo: 0, hi: c.photo.h } : partsSpan(parts);
  const baseH = Math.max(0.01, span.hi - span.lo);
  const ok = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) && n > 0.01 && n < 12 ? n : d);
  return {
    c, v, parts, baseW, baseD, baseH, lo: span.lo,
    w: ok(p.size?.w, baseW), d: ok(p.size?.d, baseD), h: ok(p.size?.h, baseH),
    water: v?.water ?? c.water ?? 0, drain: v?.drain ?? c.drain ?? 0, socket: v?.socket ?? !!c.socket, gas: v?.gas ?? !!c.gas,
    sizes: v?.sizes ?? c.sizes ?? [],
  };
}

/** Axis-aligned footprint after rotation (works for any angle). */
export function footprint(c: { w: number; d: number }, rot: number) {
  const a = (rot * Math.PI) / 180;
  const cs = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
  return { fw: c.w * cs + c.d * sn, fd: c.w * sn + c.d * cs };
}

/** Items that normally stand with their back to a wall; they snap and turn to face the room. */
const WALL_ITEMS = new Set(["sofa", "tvUnit", "bedDouble", "bedSingle", "nightstand", "wardrobe", "desk", "bookshelf", "dresser", "console", "shoeCabinet", "curtains", "wallArt", "mirror", "towelRail", "spotLights", "baseCabinets", "wallCabinets", "sinkUnit", "cooker", "hood", "fridge", "dishwasher", "toilet", "vanity", "shower", "bathtub", "waterHeater", "washer", "ac", "tv",
  "ovenTower", "freezer", "dryer", "bidet", "shelving", "outdoorSofa", "bbq", "planter", "hedge", "elevator", "microwave"]);
export const isWallItem = (kind: string) => WALL_ITEMS.has(kind) || !!CUSTOM.get(kind)?.photo?.wall;

/**
 * When a wall item is dragged close to a wall, turn it to face the room and put
 * it flush against that wall. Returns the item unchanged when no wall is near.
 */
export function snapToWall(p: PlacedItem, w: number, l: number, reach = 0.35): PlacedItem {
  const c = itemDims(p);
  if (!c || !isWallItem(p.kind)) return p;
  const { fw, fd } = footprint(c, p.rot);
  // Distance from the item's outer edge to each wall.
  const walls = [
    { rot: 0, edge: p.z + l / 2 - fd / 2 },
    { rot: 90, edge: p.x + w / 2 - fw / 2 },
    { rot: 180, edge: l / 2 - p.z - fd / 2 },
    { rot: 270, edge: w / 2 - p.x - fw / 2 },
  ].filter((x) => x.edge <= reach);
  if (!walls.length) return p;
  // Keep the wall the item already backs onto (e.g. a bed in a corner); otherwise take the closest.
  const near = walls.find((x) => x.rot === normRot(p.rot)) ?? walls.sort((a, b) => a.edge - b.edge)[0];
  const half = c.d / 2;
  const next = { ...p, rot: near.rot };
  if (near.rot === 0) next.z = -l / 2 + half;
  if (near.rot === 180) next.z = l / 2 - half;
  if (near.rot === 90) next.x = -w / 2 + half;
  if (near.rot === 270) next.x = w / 2 - half;
  return clampItem(next, w, l);
}

/** Keep an item inside the room's walls. */
export function clampItem(p: PlacedItem, w: number, l: number): PlacedItem {
  const c = itemDims(p);
  if (!c) return p;
  const { fw, fd } = footprint(c, p.rot);
  const hx = Math.max(0, w / 2 - fw / 2);
  const hz = Math.max(0, l / 2 - fd / 2);
  return { ...p, x: Math.max(-hx, Math.min(hx, p.x)), z: Math.max(-hz, Math.min(hz, p.z)) };
}

/** Item that sits against a wall: rot 0 = back wall, 90 = left, 180 = front, 270 = right. */
type Spec = readonly [kind: string, fx: number, fz: number, rot: number, dx?: number, dz?: number, variant?: string];

const LAYOUTS: Record<RoomType, Spec[]> = {
  living: [["rug", 0, -0.1, 0], ["sofa", 0, -1, 0], ["wallArt", 0, -1, 0], ["coffeeTable", 0, -0.15, 0], ["tvUnit", 0, 1, 180], ["tv", 0, 1, 180], ["armchair", -1, 0.6, 90], ["sideTable", -1, -1, 0, 0.1, 0.1], ["plant", 1, -1, 0], ["floorLamp", 1, 0.2, 0], ["pendant", 0, -0.15, 0], ["curtains", -1, 0, 90], ["ac", 1, 0, 270]],
  bedroom: [["rug", 0, -0.2, 0], ["bedDouble", 0, -1, 0], ["nightstand", 0, -1, 0, -1.15], ["nightstand", 0, -1, 0, 1.15], ["wardrobe", -1, 0.35, 90], ["dresser", 0.55, 1, 180], ["curtains", 1, 0, 270], ["pendant", 0, -0.1, 0], ["ac", 0, -1, 0]],
  kitchen: [["baseCabinets", -1, -1, 0], ["wallCabinets", -1, -1, 0], ["cooker", -1, -1, 0, 1.8], ["hood", -1, -1, 0, 1.8], ["fridge", 1, -1, 0], ["sinkUnit", -1, 0.05, 90], ["dishwasher", -1, 0.05, 90, 0, 0.8]],
  bathroom: [["vanity", -1, -1, 0], ["shower", 1, -1, 0], ["toilet", -1, 0.45, 90], ["waterHeater", -1, -0.2, 90], ["towelRail", 1, 0.2, 270], ["washer", 1, 1, 180]],
  dining: [["rug", 0, 0, 0], ["diningTable", 0, 0, 0], ["chair", 0, 0, 0, -0.45, -0.65], ["chair", 0, 0, 0, 0.45, -0.65], ["chair", 0, 0, 180, -0.45, 0.65], ["chair", 0, 0, 180, 0.45, 0.65], ["pendant", 0, 0, 0], ["wallArt", 0, -1, 0], ["ac", -1, 0, 90]],
  corridor: [["console", -1, 0, 90], ["shoeCabinet", 1, 0.6, 270], ["spotLights", 0, 0, 90]],
  balcony: [["plant", 1, -1, 0], ["plant", -1, -1, 0], ["chair", 0, 0, 0], ["sideTable", 0, 0, 0, 0.5]],
  garden: [["lawn", 0, 0.2, 0], ["pergola", -1, -1, 0], ["outdoorSofa", -1, -1, 0, 0.5, 0.1], ["tree", 1, 1, 0], ["planter", 1, -1, 0], ["gardenLights", -1, 1, 180], ["hedge", 0, 1, 180]],
  roof: [["outdoorSofa", -1, -1, 0], ["outdoorDining", 0.3, 0.2, 0], ["umbrella", 0.3, 0.2, 0], ["planter", 1, -1, 0], ["waterTank", 1, 1, 0], ["waterHeater", -1, 1, 180, 0, 0, "solar"]],
  stairs: [["staircase", -1, 0, 0], ["spotLights", 0.6, 0, 90], ["plant", 1, 1, 0], ["wallArt", 1, 0, 270]],
  elevator: [["elevator", 0, -1, 0], ["plant", 1, 1, 0], ["console", -1, 0.5, 90]],
  laundry: [["washer", -1, -1, 0], ["dryer", -1, -1, 0, 0.65], ["sinkUnit", 1, -1, 0], ["shelving", 1, 1, 180], ["waterHeater", -1, 0.4, 90]],
  maid: [["bedSingle", -1, -1, 0], ["wardrobe", 1, -1, 0], ["nightstand", -1, -1, 0, 1.05], ["ac", 0, 1, 180]],
  dressing: [["wardrobe", -1, -1, 0, 0, 0, "open"], ["wardrobe", 1, 0.3, 270, 0, 0, "open"], ["ottoman", 0, 0.2, 0], ["mirror", 0, 1, 180, 0, 0, "full"], ["pendant", 0, 0, 0]],
  storage: [["shelving", -1, -1, 0], ["shelving", 1, -1, 0]],
};

let seq = 0;
const itemId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Place one item at a spot defined by wall fractions (-1 = flush to back/left wall). */
export const newItemId = () => itemId();

export function placeAt(kind: string, fx: number, fz: number, rot: number, w: number, l: number, dx = 0, dz = 0, variant?: string): PlacedItem | null {
  const c = itemDims({ kind, variant });
  if (!c) return null;
  const { fw, fd } = footprint(c, rot);
  const x = fx * Math.max(0, w / 2 - fw / 2) + dx;
  const z = fz * Math.max(0, l / 2 - fd / 2) + dz;
  return clampItem({ id: itemId(), kind, x, z, rot, ...(variant ? { variant } : {}) }, w, l);
}

export function defaultItems(type: RoomType, w: number, l: number): PlacedItem[] {
  return (LAYOUTS[type] ?? []).map(([k, fx, fz, rot, dx, dz, v]) => placeAt(k, fx, fz, rot, w, l, dx, dz, v)).filter((p): p is PlacedItem => p !== null);
}

/** Item ids that suit a room type (used to steer AI layouts). */
export function catalogForAiRoom(type: RoomType): string[] {
  const groups: ItemGroup[] = type === "kitchen" ? ["kitchen", "appliance", "decor"] : type === "bathroom" || type === "laundry" ? ["bathroom", "appliance", "decor"]
    : isOutdoor(type) ? ["outdoor", "decor"] : type === "stairs" || type === "elevator" ? ["structure", "decor", "furniture"] : ["furniture", "decor", "appliance"];
  return CATALOG.filter((c) => groups.includes(c.group)).map((c) => c.id);
}

/** Groups that make sense first for each room type. */
export function groupFor(type: RoomType): ItemGroup {
  return type === "kitchen" ? "kitchen" : type === "bathroom" || type === "laundry" ? "bathroom" : isOutdoor(type) ? "outdoor" : type === "stairs" || type === "elevator" ? "structure" : "furniture";
}
