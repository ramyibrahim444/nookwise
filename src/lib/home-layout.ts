// One home, one plan. The home type and room counts on the start screen, the
// room arrangement and the floor plan all read and change the same rooms.
//
// A plan is "tidy" while it is exactly what the layout generator makes from
// the home's type, counts and arrangement (nobody has moved a wall). Then a
// new count or a swap rebuilds it neatly; rooms that stay keep their id, name,
// furniture, finishes and saved options. Once walls were edited by hand (or the
// plan was read from a drawing) the plan is the owner's: swaps exchange two
// rooms' places on it and counts add or remove single rooms, leaving every
// other wall where it is — or the owner chooses to rebuild a tidy plan.
import type { Room } from "@/lib/nook-data";
import type { UnitDefaults } from "@/lib/market-data";
import type { PlacedItem, RoomType } from "@/lib/nook-catalog";
import { buildUnit, ROOM_NAMES, UNIT_TYPES, type UnitType } from "@/lib/nook-units";
import { nodeMap, openingSpan, type Plans } from "@/lib/fp-model";
import { ROOM_SIZE } from "@/lib/fp-library";
import { fitItems, layoutRooms, levelKey, levelOfRoom, placeLoose, removeRoomFromPlan, syncRooms, type Arrangement } from "@/lib/fp-rooms";

type Lang = "en" | "ar";
export const isUnitType = (t: unknown): t is UnitType => UNIT_TYPES.some((u) => u.id === t);

/** Stairs and an elevator only make sense with more than one floor (or a roof). */
export const effective = (o: UnitDefaults): UnitDefaults => (o.levels > 1 || o.roof ? o : { ...o, stairs: false, elevator: false });

/** Counts that describe the home as it is. */
export function countsOf(list: Room[], type?: string): UnitDefaults {
  const n = (t: RoomType) => list.filter((r) => r.type === t).length;
  const lv = new Set(list.filter((r) => !["roof", "stairs", "elevator"].includes(r.type)).map(levelOfRoom)).size || 1;
  // A penthouse counts its roof terrace as its second floor.
  const levels = Math.min(3, type === "penthouse" && n("roof") ? Math.max(2, lv) : lv);
  return {
    bedrooms: Math.min(8, n("bedroom")), bathrooms: Math.max(1, Math.min(8, n("bathroom"))), levels, balconies: Math.min(4, n("balcony")),
    garden: n("garden") > 0, roof: n("roof") > 0, stairs: n("stairs") > 0, elevator: n("elevator") > 0, maid: n("maid") > 0, laundry: n("laundry") > 0, dressing: n("dressing") > 0,
  };
}

/** Rooms that sit on the private or entrance side of a floor (the rest have fixed places). */
const FIXED = new Set<RoomType>(["stairs", "elevator", "garden", "roof", "balcony", "corridor"]);
export const isArrangeable = (r: Pick<Room, "type">) => !FIXED.has(r.type);

/** Which rooms are on the private (back) and entrance (front) side of each floor, left to right — read from where they are now. */
export function arrangementOf(rooms: Room[]): Arrangement {
  const out: Arrangement = {};
  for (const L of [...new Set(rooms.map(levelOfRoom))]) {
    const here = rooms.filter((r) => levelOfRoom(r) === L && r.origin);
    const zone = here.filter(isArrangeable);
    if (!zone.length) continue;
    const corridor = here.find((r) => r.type === "corridor");
    const body = here.filter((r) => r.type !== "garden" && r.type !== "roof" && r.type !== "balcony");
    const z0 = Math.min(...body.map((r) => r.origin!.z - r.length / 2)), z1 = Math.max(...body.map((r) => r.origin!.z + r.length / 2));
    const mid = corridor?.origin ? corridor.origin.z : (z0 + z1) / 2;
    const byX = (a: Room, b: Room) => a.origin!.x - b.origin!.x;
    out[levelKey(L)] = { back: zone.filter((r) => r.origin!.z < mid).sort(byX).map((r) => r.id), front: zone.filter((r) => r.origin!.z >= mid).sort(byX).map((r) => r.id) };
  }
  return out;
}

/** "bedroom:2" = the second bedroom: how rooms are matched when the home is rebuilt. */
function typeKeys(list: Room[]) {
  const seen = new Map<string, number>();
  return new Map(list.map((r) => { const n = (seen.get(r.type) ?? 0) + 1; seen.set(r.type, n); return [r.id, `${r.type}:${n}`] as const; }));
}

const itemSig = (items: PlacedItem[]) => items.map((p) => [p.kind, p.variant ?? "", Math.round(p.x * 100), Math.round(p.z * 100), Math.round(p.rot), p.size ? [p.size.w, p.size.d, p.size.h].map((v) => Math.round(v * 100)).join("x") : "", p.color ?? ""].join("|")).sort().join(";");
/** Whether a room still has the starter furniture made for its space (so it can be made again for a new space). */
export const hasStarterItems = (r: Room, plans: Plans) => !!r.loop?.length && itemSig(r.items) === itemSig(fitItems(r, plans));

/** Geometry of the plans (walls, doors, windows, columns) without ids, the sample mark or the tracing. */
export function planSig(plans: Plans | undefined): string {
  const q = (v: number) => Math.round(v * 100);
  return Object.entries(plans ?? {}).filter(([, p]) => p.nodes.length).sort(([a], [b]) => a.localeCompare(b)).map(([k, p]) => {
    const nodes = nodeMap(p);
    const pt = (id: string) => { const n = nodes.get(id); return n ? `${q(n.x)},${q(n.z)}` : "?"; };
    const walls = p.walls.map((w) => { const a = pt(w.a), b = pt(w.b); return [...[a, b].sort(), w.virtual ? "v" : "", w.state ?? "", w.t ?? "", w.structural ? "s" : ""].join("|"); }).sort();
    const opens = p.openings.map((o) => { const sp = openingSpan(p, o, nodes); return sp ? [q(sp.c.x), q(sp.c.z), q(o.w), q(o.h), q(o.sill), o.kind, o.style].join("|") : "?"; }).sort();
    const cols = p.columns.map((c) => [q(c.x), q(c.z), q(c.w), q(c.d), c.shape, Math.round(c.rot)].join("|")).sort();
    return `${k}#${walls.join(";")}#${opens.join(";")}#${cols.join(";")}`;
  }).join("@");
}

export interface Home { rooms: Room[]; plans: Plans }

/**
 * A tidy plan for a home type with these counts. Rooms already in the home
 * (matched as "the 2nd bedroom", "the kitchen"…) keep their id, name, height,
 * furniture, finishes and saved options; starter furniture is fitted again to
 * the new space, furniture the owner placed stays (inside the walls).
 */
export function tidyHome(type: UnitType, counts: UnitDefaults, lang: Lang, current: Room[] = [], plans: Plans = {}, opts: { arrange?: Arrangement; geometryOnly?: boolean } = {}): Home {
  const fresh = buildUnit(type, effective(counts), lang);
  const oldKeys = typeKeys(current);
  const byKey = new Map(current.map((r) => [oldKeys.get(r.id)!, r] as const));
  const freshKeys = typeKeys(fresh);
  const from = new Map<string, Room>();
  const list = fresh.map((r) => {
    const old = byKey.get(freshKeys.get(r.id)!);
    if (!old) return r;
    from.set(old.id, old);
    const next: Room = { ...r, id: old.id, name: old.name, height: old.height, items: old.items };
    if (old.finish) next.finish = old.finish;
    if (old.options?.length) { next.options = old.options; next.activeOption = old.activeOption; }
    return next;
  });
  const res = layoutRooms(list, lang, { sample: true, arrange: opts.arrange });
  // Corridors and halls the generator adds take over the old ones on the same floor.
  const inList = new Set(list.map((r) => r.id));
  const spare = current.filter((r) => !from.has(r.id));
  let rooms = res.rooms.map((r) => {
    if (inList.has(r.id)) return r;
    const i = spare.findIndex((o) => o.type === r.type && levelOfRoom(o) === levelOfRoom(r));
    if (i < 0) return r;
    const old = spare.splice(i, 1)[0];
    from.set(old.id, old);
    return { ...r, id: old.id, name: old.name, height: old.height, items: old.items, ...(old.finish ? { finish: old.finish } : {}), ...(old.options?.length ? { options: old.options, activeOption: old.activeOption } : {}) };
  });
  if (opts.geometryOnly) return { rooms, plans: res.plans };
  rooms = rooms.map((r) => {
    const old = from.get(r.id);
    if (!old || hasStarterItems(old, plans)) return { ...r, items: fitItems(r, res.plans) };
    return r;
  });
  return { rooms, plans: res.plans };
}

/** Whether the plan is still the tidy one for this type, counts and arrangement (no hand edits). */
export function isTidy(type: string | undefined, rooms: Room[], plans: Plans | undefined, lang: Lang = "en"): boolean {
  if (!isUnitType(type) || !rooms.length || !plans || rooms.some((r) => !r.loop?.length)) return false;
  try {
    const t = tidyHome(type, countsOf(rooms, type), lang, rooms, plans, { arrange: arrangementOf(rooms), geometryOnly: true });
    return t.rooms.length === rooms.length && planSig(t.plans) === planSig(plans);
  } catch {
    return false;
  }
}

/** Swap two rooms' places on the plan as drawn: walls stay, each room moves into the other's space with its furniture and finishes. */
export function swapOnPlan(rooms: Room[], plans: Plans, aId: string, bId: string, lang: Lang): Home | null {
  const A = rooms.find((r) => r.id === aId), B = rooms.find((r) => r.id === bId);
  if (!A || !B || A === B || levelOfRoom(A) !== levelOfRoom(B) || !A.loop?.length || !B.loop?.length) return null;
  const k = levelKey(levelOfRoom(A));
  if (!plans[k]) return null;
  const starterA = hasStarterItems(A, plans), starterB = hasStarterItems(B, plans);
  const moved = rooms.map((r) => r.id === aId ? { ...r, loop: B.loop, origin: B.origin, width: B.width, length: B.length }
    : r.id === bId ? { ...r, loop: A.loop, origin: A.origin, width: A.width, length: A.length } : r);
  const s = syncRooms(moved, { [k]: plans[k] }, [], lang);
  const out = s.rooms.map((r) => ((r.id === aId && starterA) || (r.id === bId && starterB) ? { ...r, items: fitItems(r, plans) } : r));
  return { rooms: out, plans };
}

const COUNTED: { key: keyof UnitDefaults; type: RoomType; name: keyof typeof ROOM_NAMES }[] = [
  { key: "bedrooms", type: "bedroom", name: "bedroom" }, { key: "bathrooms", type: "bathroom", name: "bath" },
  { key: "balconies", type: "balcony", name: "balcony" }, { key: "garden", type: "garden", name: "garden" },
  { key: "roof", type: "roof", name: "roof" }, { key: "maid", type: "maid", name: "maid" },
  { key: "laundry", type: "laundry", name: "laundry" }, { key: "dressing", type: "dressing", name: "dressing" },
];

/**
 * Match the counts on the plan as drawn: missing rooms are added beside the
 * plan on their usual floor, extra ones (the last of their type) are removed
 * and their space joins the room next to them. Other walls don't move.
 */
export function adjustOnPlan(rooms: Room[], plans: Plans, next: UnitDefaults, lang: Lang): Home & { added: string[]; removed: Room[] } {
  let R = rooms, P = plans;
  const removed: Room[] = [], added: Room[] = [];
  const levels = [...new Set(rooms.map(levelOfRoom))].sort((a, b) => a - b);
  const busiest = (t: RoomType) => {
    const c = new Map<number, number>();
    for (const r of rooms) if (r.type === t) c.set(levelOfRoom(r), (c.get(levelOfRoom(r)) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const sleep = busiest("bedroom") ?? levels[0] ?? 0;
  const make = (type: RoomType, name: string, level: number): Room => {
    const [w, l] = ROOM_SIZE[type];
    return { id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, name, type, width: w, length: l, height: type === "roof" || type === "garden" ? 3 : 2.8, items: [], ...(level ? { level } : {}) };
  };
  for (const c of COUNTED) {
    const want = typeof next[c.key] === "boolean" ? (next[c.key] ? 1 : 0) : Number(next[c.key]);
    const have = R.filter((r) => r.type === c.type);
    if (want < have.length) {
      for (const r of have.slice(want)) {
        removed.push(r);
        const res = removeRoomFromPlan(R, P, r.id, lang);
        R = res.rooms; P = res.plans;
      }
    } else if (want > have.length) {
      const level = busiest(c.type) ?? (c.type === "garden" ? levels[0] ?? 0 : c.type === "roof" ? levels[levels.length - 1] ?? 0 : ["bedroom", "bathroom", "dressing", "balcony"].includes(c.type) ? sleep : levels[0] ?? 0);
      for (let i = have.length; i < want; i++) {
        const base = ROOM_NAMES[c.name][lang === "ar" ? 1 : 0];
        added.push(make(c.type, want > 1 || i > 0 ? `${base} ${i + 1}` : base, level));
      }
    }
  }
  // Stairs and the elevator: one on every floor, or none.
  for (const t of ["stairs", "elevator"] as const) {
    const on = next.levels > 1 || next.roof ? next[t] : false;
    const have = R.filter((r) => r.type === t);
    if (!on && have.length) for (const r of have) { removed.push(r); const res = removeRoomFromPlan(R, P, r.id, lang); R = res.rooms; P = res.plans; }
    if (on && !have.length) for (const L of levels) added.push(make(t, ROOM_NAMES[t][lang === "ar" ? 1 : 0], L));
  }
  if (added.length) {
    const res = placeLoose([...R, ...added], P, lang);
    const ids = new Set(added.map((r) => r.id));
    R = res.rooms.map((r) => (ids.has(r.id) ? { ...r, items: fitItems(r, res.plans) } : r));
    P = res.plans;
  }
  return { rooms: R, plans: P, added: added.map((r) => r.id), removed };
}
