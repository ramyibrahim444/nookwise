// Saved design options per room and whole-home views (which option each room
// shows). The room's live state is always the active option; switching saves
// the live state into the active option first, so nothing is lost.
import { defaultItems, type PlacedItem } from "@/lib/nook-catalog";
import type { HomeView, Room, RoomOption } from "@/lib/nook-data";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
let n = 0;
const oid = (p: string) => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;

export function optionName(i: number, lang: "en" | "ar") {
  const l = LETTERS[i % 26];
  return lang === "ar" ? `الخيار ${l}` : `Option ${l}`;
}

const snap = (r: Room, id: string, name: string): RoomOption => ({ id, name, items: r.items.map((x) => ({ ...x })), ...(r.finish ? { finish: { ...r.finish } } : {}), savedAt: new Date().toISOString() });

/** Write the live design into the active option (no-op without options). */
export function syncActive(r: Room): Room {
  if (!r.options?.length || !r.activeOption) return r;
  return { ...r, options: r.options.map((o) => (o.id === r.activeOption ? snap(r, o.id, o.name) : o)) };
}

/** Save the current design as a new option and make it active (the first save also keeps the current as option A). */
export function saveAsNew(r: Room, lang: "en" | "ar", name?: string): Room {
  // The first save keeps the current design as option A; later saves add a copy to keep editing.
  if (!r.options?.length) { const id = oid("o"); return { ...r, options: [snap(r, id, name?.trim() || optionName(0, lang))], activeOption: id }; }
  const next = syncActive(r);
  const id = oid("o");
  const created = snap(next, id, name?.trim() || optionName(next.options!.length, lang));
  return { ...next, options: [...next.options!, created], activeOption: id };
}

/** Show another saved option (the current design is kept in its own option). */
export function switchTo(r: Room, id: string): Room {
  const synced = syncActive(r);
  const o = synced.options?.find((x) => x.id === id);
  if (!o) return synced;
  const { finish: _f, ...rest } = synced;
  void _f;
  return { ...rest, items: o.items.map((x) => ({ ...x })), ...(o.finish ? { finish: { ...o.finish } } : {}), activeOption: id };
}

export function renameOption(r: Room, id: string, name: string): Room {
  return { ...r, options: r.options?.map((o) => (o.id === id ? { ...o, name: name.trim() || o.name } : o)) };
}

export function duplicateOption(r: Room, id: string, lang: "en" | "ar"): Room {
  const synced = syncActive(r);
  const o = synced.options?.find((x) => x.id === id);
  if (!o || !synced.options) return synced;
  const copy: RoomOption = { ...o, id: oid("o"), name: `${o.name} (2)`, items: o.items.map((x) => ({ ...x })), savedAt: new Date().toISOString() };
  void lang;
  return switchTo({ ...synced, options: [...synced.options, copy] }, copy.id);
}

/** Delete an option; deleting the active one shows the first remaining option. */
export function deleteOption(r: Room, id: string): Room {
  const left = (r.options ?? []).filter((o) => o.id !== id);
  if (!left.length) { const { options: _o, activeOption: _a, ...rest } = r; void _o; void _a; return rest; }
  if (r.activeOption !== id) return { ...r, options: left };
  return switchTo({ ...r, options: left, activeOption: left[0].id }, left[0].id);
}

export type ResetWhat = "items" | "layout" | "finishes" | "room";

/** Reset parts of a room's design. */
export function resetRoom(r: Room, what: ResetWhat): Room {
  const plain = (p: PlacedItem): PlacedItem => { const { variant: _v, size: _s, color: _c, product: _p, brand: _b, ...rest } = p; void _v; void _s; void _c; void _p; void _b; return rest; };
  if (what === "items") return { ...r, items: r.items.map(plain) };
  if (what === "layout") return { ...r, items: defaultItems(r.type, r.width, r.length) };
  const { finish: _f, ...rest } = r;
  void _f;
  if (what === "finishes") return rest;
  return { ...rest, items: defaultItems(r.type, r.width, r.length) };
}

/** A whole-home view from the options each room shows now. */
export function makeView(rooms: Room[], name: string): HomeView {
  const picks: Record<string, string> = {};
  for (const r of rooms) if (r.activeOption) picks[r.id] = r.activeOption;
  return { id: oid("v"), name, picks, savedAt: new Date().toISOString() };
}

/** Show a saved view: each room switches to the option the view picked. */
export function applyView(rooms: Room[], v: HomeView): Room[] {
  return rooms.map((r) => (v.picks[r.id] && r.options?.some((o) => o.id === v.picks[r.id]) && r.activeOption !== v.picks[r.id] ? switchTo(r, v.picks[r.id]) : r));
}

/** Rooms whose saved options exist (views only make sense with them). */
export const roomsWithOptions = (rooms: Room[]) => rooms.filter((r) => (r.options?.length ?? 0) > 1);
