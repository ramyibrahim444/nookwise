// The whole-home plan: where each room sits in the apartment, and the doorways
// that connect rooms whose walls touch. Plan coordinates are metres; x runs left
// to right and z runs from the top (back) of the plan to the bottom (front).
import type { Room } from "@/lib/nook-data";
import type { RoomType } from "@/lib/nook-catalog";

export type Side = "back" | "front" | "left" | "right";

/** A room on the plan; `level` is its floor (0 ground). */
export interface PlacedRoom { room: Room; x0: number; z0: number; x1: number; z1: number; level: number }

/** Floor-to-floor height used to stack floors in the walk-through. */
export const LEVEL_H = 3.2;
export const levelOf = (r: Room) => r.level ?? 0;
/** Stairs and elevators connect floors. */
export const isConnector = (t: RoomType) => t === "stairs" || t === "elevator";

/** A doorway between two rooms, in plan coordinates. */
export interface Door { a: string; b: string; x: number; z: number; /** "x": the opening runs along x (a horizontal wall). */ along: "x" | "z"; width: number }

/** A doorway as seen from one room: which wall, and its centre along that wall (room-centred metres). */
export interface RoomDoor { side: Side; at: number; width: number; to: string }

export const DOOR_W = 0.9;
const TOUCH = 0.2;

/** Rooms with a plan position; rooms without one are packed into rows (each floor separately). */
export function homeLayout(rooms: Room[]): PlacedRoom[] {
  const out: PlacedRoom[] = [];
  for (const level of [...new Set(rooms.map(levelOf))]) {
    const here = rooms.filter((r) => levelOf(r) === level);
    const fixed = here.filter((r) => typeof r.px === "number" && typeof r.pz === "number");
    const mine: PlacedRoom[] = fixed.map((r) => ({ room: r, x0: r.px!, z0: r.pz!, x1: r.px! + r.width, z1: r.pz! + r.length, level }));
    let cx = 0, cz = mine.length ? Math.max(...mine.map((p) => p.z1)) : 0, rowH = 0;
    for (const r of here) {
      if (fixed.includes(r)) continue;
      if (cx > 0 && cx + r.width > 10) { cx = 0; cz += rowH; rowH = 0; }
      mine.push({ room: r, x0: cx, z0: cz, x1: cx + r.width, z1: cz + r.length, level });
      cx += r.width;
      rowH = Math.max(rowH, r.length);
    }
    out.push(...mine);
  }
  return rooms.map((r) => out.find((p) => p.room.id === r.id)!);
}

/** Positions for every room so they all touch (rows of up to 10 m); stairs and elevators line up across floors. */
export function autoArrange(rooms: Room[]): Record<string, { px: number; pz: number }> {
  const res: Record<string, { px: number; pz: number }> = {};
  for (const level of [...new Set(rooms.map(levelOf))]) {
    const order = rooms.filter((r) => levelOf(r) === level).sort((a, b) => rank(a) - rank(b));
    let cx = 0, cz = 0, rowH = 0;
    for (const r of order) {
      if (cx > 0 && cx + r.width > 10) { cx = 0; cz += rowH; rowH = 0; }
      res[r.id] = { px: round(cx), pz: round(cz) };
      cx += r.width;
      rowH = Math.max(rowH, r.length);
    }
  }
  return res;
}
const RANK: Record<string, number> = { stairs: -2, elevator: -1, balcony: 0, living: 1, dining: 2, kitchen: 3, corridor: 4, bedroom: 5, dressing: 5.5, bathroom: 6, laundry: 7, maid: 7.5, storage: 8, garden: 8.5, roof: 9 };
const rank = (r: Room) => RANK[r.type] ?? 9;
const round = (v: number) => Math.round(v * 100) / 100;

/** Doorways wherever two rooms share at least a door's width of wall. */
export function findDoors(placed: PlacedRoom[]): Door[] {
  const doors: Door[] = [];
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const A = placed[i], B = placed[j];
      if (A.level !== B.level) continue;
      const ox0 = Math.max(A.x0, B.x0), ox1 = Math.min(A.x1, B.x1);
      const oz0 = Math.max(A.z0, B.z0), oz1 = Math.min(A.z1, B.z1);
      const width = (span: number) => Math.min(DOOR_W, span - 0.2);
      if (ox1 - ox0 >= DOOR_W + 0.1) {
        const zEdge = Math.abs(A.z1 - B.z0) < TOUCH ? (A.z1 + B.z0) / 2 : Math.abs(B.z1 - A.z0) < TOUCH ? (B.z1 + A.z0) / 2 : null;
        if (zEdge !== null) { doors.push({ a: A.room.id, b: B.room.id, x: (ox0 + ox1) / 2, z: zEdge, along: "x", width: width(ox1 - ox0) }); continue; }
      }
      if (oz1 - oz0 >= DOOR_W + 0.1) {
        const xEdge = Math.abs(A.x1 - B.x0) < TOUCH ? (A.x1 + B.x0) / 2 : Math.abs(B.x1 - A.x0) < TOUCH ? (B.x1 + A.x0) / 2 : null;
        if (xEdge !== null) doors.push({ a: A.room.id, b: B.room.id, x: xEdge, z: (oz0 + oz1) / 2, along: "z", width: width(oz1 - oz0) });
      }
    }
  }
  return doors;
}

/** The doorways of one room, in that room's own coordinates. */
export function roomDoors(p: PlacedRoom, doors: Door[]): RoomDoor[] {
  const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
  return doors.filter((d) => d.a === p.room.id || d.b === p.room.id).map((d) => {
    const to = d.a === p.room.id ? d.b : d.a;
    if (d.along === "x") return { side: d.z < cz ? "back" : "front", at: d.x - cx, width: d.width, to };
    return { side: d.x < cx ? "left" : "right", at: d.z - cz, width: d.width, to };
  });
}

/** Snap a dragged room so its edges line up with nearby rooms (within `reach` metres). */
export function snapRoom(px: number, pz: number, r: Room, others: PlacedRoom[], reach = 0.3) {
  let bx = px, bz = pz, dx = reach, dz = reach;
  for (const o of others) {
    for (const [mine, theirs] of [[px, o.x1], [px, o.x0], [px + r.width, o.x0], [px + r.width, o.x1]] as const) {
      const d = Math.abs(mine - theirs);
      if (d < dx) { dx = d; bx = px + (theirs - mine); }
    }
    for (const [mine, theirs] of [[pz, o.z1], [pz, o.z0], [pz + r.length, o.z0], [pz + r.length, o.z1]] as const) {
      const d = Math.abs(mine - theirs);
      if (d < dz) { dz = d; bz = pz + (theirs - mine); }
    }
  }
  return { px: round(bx), pz: round(bz) };
}

/**
 * A walkable visiting order: depth-first through doorways, walking back
 * through rooms already seen, so every step moves to a neighbouring room.
 */
export function tourPath(doors: Door[], start: string): string[] {
  const path: string[] = [start];
  const seen = new Set([start]);
  const visit = (id: string) => {
    for (const d of doors) {
      const next = d.a === id ? d.b : d.b === id ? d.a : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        path.push(next);
        visit(next);
        path.push(id);
      }
    }
  };
  visit(start);
  // Stop at the last room seen for the first time (no walk back to the start).
  const first = new Map<string, number>();
  path.forEach((id, i) => { if (!first.has(id)) first.set(id, i); });
  return path.slice(0, Math.max(...first.values()) + 1);
}

/** The doorway connecting two rooms, if any. */
export const doorBetween = (doors: Door[], a: string, b: string) => doors.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));

/** Walls of a room that touch another room (no window goes there). */
export function sharedSides(p: PlacedRoom, placed: PlacedRoom[]): Side[] {
  const out = new Set<Side>();
  for (const o of placed) {
    if (o === p || o.level !== p.level) continue;
    const ox = Math.min(p.x1, o.x1) - Math.max(p.x0, o.x0), oz = Math.min(p.z1, o.z1) - Math.max(p.z0, o.z0);
    if (ox > 0.5 && Math.abs(p.z0 - o.z1) < TOUCH) out.add("back");
    if (ox > 0.5 && Math.abs(p.z1 - o.z0) < TOUCH) out.add("front");
    if (oz > 0.5 && Math.abs(p.x0 - o.x1) < TOUCH) out.add("left");
    if (oz > 0.5 && Math.abs(p.x1 - o.x0) < TOUCH) out.add("right");
  }
  return [...out];
}

/**
 * A tour of every floor: each floor's rooms in walking order, returning to the
 * stairs (or elevator) before going to the next floor.
 */
export function homeTour(placed: PlacedRoom[], doors: Door[], startId: string): string[] {
  const start = placed.find((p) => p.room.id === startId) ?? placed[0];
  if (!start) return [];
  const levels = [...new Set(placed.map((p) => p.level))].sort((a, b) => a - b);
  const order = [start.level, ...levels.filter((l) => l !== start.level)];
  const out: string[] = [];
  order.forEach((lv, i) => {
    const here = placed.filter((p) => p.level === lv);
    const conn = here.find((p) => isConnector(p.room.type));
    const first = lv === start.level ? start : conn ?? here[0];
    const seq = tourPath(doors, first.room.id);
    for (const p of here) if (!seq.includes(p.room.id)) seq.push(p.room.id);
    out.push(...seq);
    if (i < order.length - 1 && conn && out[out.length - 1] !== conn.room.id) out.push(conn.room.id);
  });
  return out;
}
