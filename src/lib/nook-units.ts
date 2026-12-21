// Starting points by unit type. Each sets the usual rooms (and floors) for that
// kind of home; every option stays available and the owner can change counts.
import { defaultItems, type Bi, type RoomType } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import type { UnitDefaults } from "@/lib/market-data";

export type UnitType = "apartment" | "duplex" | "penthouse" | "villa" | "twin" | "town" | "ivilla";

export const UNIT_TYPES: { id: UnitType; label: Bi; hint: Bi }[] = [
  { id: "apartment", label: ["Apartment", "شقة"], hint: ["One floor: reception, bedrooms, kitchen, bathrooms, balcony.", "دور واحد: ريسبشن وغرف نوم ومطبخ وحمامات وبلكونة."] },
  { id: "duplex", label: ["Duplex", "دوبلكس"], hint: ["Two floors inside one apartment joined by an internal staircase; roof optional.", "دورين داخل شقة واحدة بينهم سلم داخلي؛ الروف اختياري."] },
  { id: "penthouse", label: ["Penthouse", "بنتهاوس"], hint: ["Top floor plus a roof terrace, reached by internal stairs.", "الدور الأخير مع روف يوصل له سلم داخلي."] },
  { id: "villa", label: ["Villa", "فيلا"], hint: ["Ground and first floors, garden, roof, stairs; elevator optional.", "أرضي وأول وحديقة وروف وسلم؛ المصعد اختياري."] },
  { id: "twin", label: ["Twin house", "توين هاوس"], hint: ["Two floors sharing one wall with the twin; garden and roof.", "دوران بحائط مشترك مع الوحدة التوأم؛ حديقة وروف."] },
  { id: "town", label: ["Town house", "تاون هاوس"], hint: ["Two floors in a row of houses; small front and back garden.", "دوران ضمن صف بيوت؛ حديقة صغيرة أمامية وخلفية."] },
  { id: "ivilla", label: ["iVilla", "آي فيلا"], hint: ["A villa-style duplex in a building, with a garden or a roof.", "دوبلكس بطابع الفيلا داخل مبنى، بحديقة أو روف."] },
];

export const UNIT_DEFAULTS: Record<UnitType, UnitDefaults> = {
  apartment: { bedrooms: 2, bathrooms: 1, levels: 1, garden: false, roof: false, stairs: false, elevator: false, maid: false, laundry: false, dressing: false, balconies: 1 },
  duplex: { bedrooms: 3, bathrooms: 3, levels: 2, garden: false, roof: false, stairs: true, elevator: false, maid: false, laundry: true, dressing: false, balconies: 2 },
  penthouse: { bedrooms: 3, bathrooms: 2, levels: 2, garden: false, roof: true, stairs: true, elevator: false, maid: false, laundry: true, dressing: true, balconies: 0 },
  villa: { bedrooms: 4, bathrooms: 4, levels: 2, garden: true, roof: true, stairs: true, elevator: false, maid: true, laundry: true, dressing: true, balconies: 2 },
  twin: { bedrooms: 4, bathrooms: 3, levels: 2, garden: true, roof: true, stairs: true, elevator: false, maid: true, laundry: true, dressing: true, balconies: 1 },
  town: { bedrooms: 3, bathrooms: 3, levels: 2, garden: true, roof: true, stairs: true, elevator: false, maid: false, laundry: true, dressing: false, balconies: 1 },
  ivilla: { bedrooms: 3, bathrooms: 3, levels: 2, garden: true, roof: false, stairs: true, elevator: false, maid: false, laundry: true, dressing: false, balconies: 0 },
};

export const LEVELS: Bi[] = [["Ground floor", "الدور الأرضي"], ["First floor", "الدور الأول"], ["Second floor", "الدور الثاني"], ["Roof level", "دور الروف"]];
export const levelLabel = (n: number, lang: "en" | "ar") => (LEVELS[n] ?? [`Level ${n}`, `دور ${n}`])[lang === "ar" ? 1 : 0];
const ROOFISH = new Set(["roof", "stairs", "elevator", "storage"]);
/** Floor name; a top floor holding only the roof terrace (and stairs) is called the roof level. */
export function floorName(n: number, rooms: Pick<Room, "level" | "type">[], lang: "en" | "ar") {
  const here = rooms.filter((r) => (r.level ?? 0) === n);
  return n > 0 && here.some((r) => r.type === "roof") && here.every((r) => ROOFISH.has(r.type)) ? levelLabel(3, lang) : levelLabel(n, lang);
}

export const ROOM_NAMES: Record<string, Bi> = {
  living: ["Reception", "الريسبشن"], dining: ["Dining", "السفرة"], kitchen: ["Kitchen", "المطبخ"], master: ["Master bedroom", "غرفة النوم الرئيسية"],
  bedroom: ["Bedroom", "غرفة نوم"], masterBath: ["Master bathroom", "حمام الماستر"], bath: ["Bathroom", "حمام"], guestWc: ["Guest bathroom", "حمام الضيوف"],
  balcony: ["Balcony", "بلكونة"], garden: ["Garden", "الحديقة"], roof: ["Roof terrace", "الروف"], stairs: ["Stairs", "السلم"], elevator: ["Elevator", "المصعد"],
  laundry: ["Laundry", "غرفة الغسيل"], maid: ["Maid's room", "غرفة الخدمة"], dressing: ["Dressing room", "غرفة الملابس"], corridor: ["Corridor", "الطرقة"],
};

/** Typical sizes (width × length, metres) for each room type in each kind of home. */
const SIZE: Partial<Record<RoomType, [number, number]>> & { big?: Partial<Record<RoomType, [number, number]>> } = {
  living: [4.2, 4.8], dining: [3.2, 3.6], kitchen: [2.8, 3.4], bedroom: [3.4, 3.8], bathroom: [1.9, 2.4], balcony: [1.4, 3], garden: [7, 5],
  roof: [6, 5], stairs: [2.4, 4.8], elevator: [2.2, 2.4], laundry: [1.8, 2.2], maid: [2.6, 3], dressing: [2.2, 2.6], corridor: [1.2, 4],
};
const BIG: Partial<Record<RoomType, [number, number]>> = { living: [6, 5.5], dining: [4, 4], kitchen: [3.6, 4], bedroom: [4, 4.2], bathroom: [2.2, 2.8], garden: [10, 7], roof: [8, 6] };

let n = 0;
const rid = () => `r${Date.now().toString(36)}${(n++).toString(36)}`;

/** Rooms for a unit type with the chosen counts; rooms carry their floor (level). */
export function buildUnit(type: UnitType, o: UnitDefaults, lang: "en" | "ar"): Room[] {
  const big = type !== "apartment";
  const L = (k: string, i?: number) => (i ? `${ROOM_NAMES[k][lang === "ar" ? 1 : 0]} ${i}` : ROOM_NAMES[k][lang === "ar" ? 1 : 0]);
  const rooms: Room[] = [];
  const add = (t: RoomType, name: string, level: number, height = 2.8) => {
    const [w, l] = (big ? BIG[t] : undefined) ?? SIZE[t] ?? [3, 3.5];
    rooms.push({ id: rid(), name, type: t, width: w, length: l, height: t === "roof" || t === "garden" ? 3 : height, items: defaultItems(t, w, l), level });
  };
  const levels = Math.max(1, Math.min(3, o.levels));
  const sleep = levels > 1 ? (type === "penthouse" ? 0 : 1) : 0;
  // Living floor.
  add("living", L("living"), 0);
  if (big || o.bedrooms >= 3) add("dining", L("dining"), 0);
  add("kitchen", L("kitchen"), 0);
  if (levels > 1 && type !== "penthouse") add("bathroom", L("guestWc"), 0);
  if (o.maid) add("maid", L("maid"), 0);
  if (o.laundry) add("laundry", L("laundry"), 0);
  if (o.garden) add("garden", L("garden"), 0);
  // Bedrooms and bathrooms.
  for (let i = 0; i < Math.max(0, o.bedrooms); i++) add("bedroom", i === 0 ? L("master") : L("bedroom", i + 1), sleep);
  const baths = Math.max(0, o.bathrooms - (levels > 1 && type !== "penthouse" ? 1 : 0));
  // "Master bathroom" only when there is another bathroom besides it.
  for (let i = 0; i < baths; i++) add("bathroom", i === 0 && o.bedrooms > 1 && baths > 1 ? L("masterBath") : L("bath", baths > 1 ? i + 1 : undefined), sleep);
  if (o.dressing) add("dressing", L("dressing"), sleep);
  for (let i = 0; i < Math.max(0, o.balconies); i++) add("balcony", L("balcony", o.balconies > 1 ? i + 1 : undefined), sleep);
  // Roof on the top floor (a floor of its own for two-floor houses).
  const roofLevel = type === "penthouse" ? 1 : levels;
  if (o.roof) add("roof", L("roof"), Math.min(3, roofLevel));
  const top = Math.max(...rooms.map((r) => r.level ?? 0));
  // Stairs and elevator on every floor they connect; the top floor has the landing, not another flight.
  const stairs = o.stairs || !o.elevator;
  if (top > 0 && stairs) for (let lv = 0; lv <= top; lv++) add("stairs", L("stairs"), lv);
  if (top > 0 && o.elevator) for (let lv = 0; lv <= top; lv++) add("elevator", L("elevator"), lv);
  for (const r of rooms) if (r.type === "stairs" && (r.level ?? 0) === top) r.items = r.items.filter((i) => i.kind !== "staircase");
  return rooms;
}
