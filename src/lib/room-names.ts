// Default room names in both languages, so switching the site language also
// switches names the app made ("Bedroom 2" ↔ "غرفة نوم 2"). Names the user typed
// stay exactly as written.
import { ROOM_NAMES } from "@/lib/nook-units";
import { SAMPLE_HOMES } from "@/lib/sample-homes";

type Lang = "en" | "ar";
const EXTRA: (readonly [string, string])[] = [
  ["Reception & hall", "الريسبشن والصالة"], ["Storage", "مخزن"], ["Room", "غرفة"], ["Bathroom", "الحمام"], ["Balcony", "البلكونة"],
];
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
const key = (s: string) => latin(s.trim().toLowerCase()).replace(/\s+/g, " ");

let tables: Record<Lang, Map<string, string>> | null = null;
function lookup(): Record<Lang, Map<string, string>> {
  if (tables) return tables;
  const t: Record<Lang, Map<string, string>> = { en: new Map(), ar: new Map() };
  const add = ([en, ar]: readonly [string, string]) => {
    if (!t.en.has(key(en))) t.en.set(key(en), ar);
    if (!t.ar.has(key(ar))) t.ar.set(key(ar), en);
  };
  Object.values(ROOM_NAMES).forEach(add);
  EXTRA.forEach(add);
  SAMPLE_HOMES.forEach((h) => h.rooms.forEach((r) => add(r.name)));
  tables = t;
  return t;
}

/** A default room name in the other language; anything else comes back unchanged. */
export function translateRoomName(name: string, from: Lang, to: Lang): string {
  if (from === to || !name.trim()) return name;
  const t = lookup()[from];
  const whole = t.get(key(name));
  if (whole) return latin(whole);
  const m = /^(.*\S)\s+([0-9٠-٩]{1,2})$/.exec(name.trim());
  const base = m ? t.get(key(m[1])) : undefined;
  return m && base ? `${latin(base)} ${latin(m[2])}` : name;
}

/** Rooms with app-made names switched to the other language. */
export function relabelRooms<R extends { name: string }>(rooms: R[], from: Lang, to: Lang): R[] {
  let changed = false;
  const next = rooms.map((r) => {
    const name = translateRoomName(r.name, from, to);
    if (name === r.name) return r;
    changed = true;
    return { ...r, name };
  });
  return changed ? next : rooms;
}
