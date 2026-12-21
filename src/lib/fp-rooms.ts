// Rooms on the floor plans: each room owns one closed area (face) of its
// floor's walls. This file keeps rooms and plans in step (after any wall edit),
// gives every room its local frame for furniture, lays out sample plans from a
// list of rooms (templates, first visit, older saved homes), and adds sensible
// doors and windows.
import type { Room } from "@/lib/nook-data";
import { clampItem, defaultItems, footprint, isOutdoor, isWallItem, itemDims, normRot, snapToWall, type PlacedItem, type RoomType } from "@/lib/nook-catalog";
import {
  EMPTY_PLAN, add, addPolyline, addWall, analyze, bbox, cleanup, deleteWall, dist, dot, fid, innerOutline, innerPoint, isActive, leftN,
  moveNodes, mul, nearestWall, nodeMap, norm, openingSpan, pointInPoly, polyArea, projectOnSeg, r2, r3, rectPts, sub, updateWall, wallBetween,
  wallEnds, wallLength, wallThickness, type FloorPlan, type FPOpening, type PlanAnalysis, type Plans, type Pt,
} from "@/lib/fp-model";
import { makeOpening, openingStyle, OPENING_STYLES } from "@/lib/fp-library";
import { findDoors, homeLayout } from "@/lib/nook-home";

export const levelOfRoom = (r: Pick<Room, "level">) => r.level ?? 0;
export const levelKey = (n: number) => String(n);

// ---------------- Room frame ----------------

export interface RoomEdge {
  wallId: string | null;
  /** Inner (net) edge in room-local metres, its direction, inward normal and length. */
  a: Pt; b: Pt; dir: Pt; inward: Pt; len: number;
  /** Wall centre line in room-local metres. */
  ca: Pt; cb: Pt;
  t: number; exterior: boolean; virtual: boolean;
  /** Openings on this wall: centre position along the inner edge from a. */
  openings: { o: FPOpening; at: number }[];
  /** The room on the other side, if any. */
  other: string | null;
}

export interface RoomShape {
  /** Plan position of the room's local origin (centre of the inner outline's bounds). */
  origin: Pt;
  w: number; l: number;
  /** Inner outline, room-local, counter-clockwise. */
  inner: Pt[];
  innerPlan: Pt[];
  /** An axis-aligned rectangle (the classic room). */
  rect: boolean;
  /** The wall centre lines form a rectangle (extra corners along a side allowed), so width and length can be typed in. */
  boxy: boolean;
  edges: RoomEdge[];
  area: number;
}

const loopKey = (loop: string[]) => [...loop].sort().join(",");

/** The room that owns each face of a plan (matched by outline). */
export function faceOwners(plan: FloorPlan, rooms: Room[], an = analyze(plan)) {
  const byKey = new Map(rooms.filter((r) => r.loop?.length).map((r) => [loopKey(r.loop!), r]));
  return an.faces.map((f) => byKey.get(loopKey(f.loop)) ?? null);
}

/** A room's outline, frame and walls; null when it is not on the plan. */
export function roomShape(plan: FloorPlan | undefined, room: Room, rooms?: Room[], an?: PlanAnalysis): RoomShape | null {
  if (!plan || !room.loop || room.loop.length < 3) return null;
  const nodes = nodeMap(plan);
  if (room.loop.some((id) => !nodes.has(id))) return null;
  const A = an ?? analyze(plan);
  const innerPlan = innerOutline(plan, room.loop, A);
  if (innerPlan.length < 3 || Math.abs(polyArea(innerPlan)) < 0.05) return null;
  const b = bbox(innerPlan);
  const origin = { x: r3(b.cx), z: r3(b.cz) };
  const inner = innerPlan.map((p) => sub(p, origin));
  const owners = rooms ? faceOwners(plan, rooms, A) : [];
  const n = room.loop.length;
  const edges: RoomEdge[] = room.loop.map((id, i) => {
    const nid = room.loop![(i + 1) % n];
    const w = wallBetween(plan, id, nid) ?? null;
    const a = inner[i], bb = inner[(i + 1) % n];
    const dir = norm(sub(bb, a));
    let other: string | null = null;
    if (w && owners.length) {
      const [l, r] = A.sides.get(w.id) ?? [-1, -1];
      const ids = [l, r].map((k) => (k >= 0 ? owners[k]?.id ?? null : null));
      other = ids.find((x) => x && x !== room.id) ?? null;
    }
    const ops = w
      ? plan.openings.filter((o) => o.wall === w.id).flatMap((o) => {
        const sp = openingSpan(plan, o, nodes);
        return sp ? [{ o, at: dot(sub(sub(sp.c, origin), a), dir) }] : [];
      })
      : [];
    return {
      wallId: w?.id ?? null, a, b: bb, dir, inward: leftN(dir), len: dist(a, bb),
      ca: sub(nodes.get(id)!, origin), cb: sub(nodes.get(nid)!, origin),
      t: w ? wallThickness(w, A) : 0, exterior: !!w && A.exterior.has(w.id), virtual: !!w?.virtual, openings: ops, other,
    };
  });
  const area = Math.abs(polyArea(innerPlan));
  const axis = edges.every((e) => e.len < 0.02 || Math.abs(e.dir.x) < 1e-3 || Math.abs(e.dir.z) < 1e-3);
  const rect = axis && area > b.w * b.l * 0.995;
  // Centre lines: a rectangle even when a thinner or thicker wall makes a small step on the inside.
  const centre = room.loop.map((id) => nodes.get(id)!);
  const cb = bbox(centre);
  const boxy = rect || (centre.every((p, i) => { const q = centre[(i + 1) % centre.length]; return Math.abs(p.x - q.x) < 1e-3 || Math.abs(p.z - q.z) < 1e-3; })
    && Math.abs(polyArea(centre)) > cb.w * cb.l * 0.995);
  return { origin, w: r2(b.w), l: r2(b.l), inner, innerPlan, rect, boxy, edges, area };
}

/** Keep an item inside the room outline (exact for rectangles, pushed in from each wall otherwise). */
export function clampToShape(p: PlacedItem, s: RoomShape | null, w = s?.w ?? 3, l = s?.l ?? 3): PlacedItem {
  if (!s || s.rect) return clampItem(p, s?.w ?? w, s?.l ?? l);
  const c = itemDims(p);
  if (!c) return p;
  const a = (p.rot * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
  let x = p.x, z = p.z;
  if (!pointInPoly({ x, z }, s.inner)) { const q = innerPoint(s.inner); x = q.x; z = q.z; }
  const hw = c.w / 2, hd = c.d / 2;
  for (let it = 0; it < 6; it++) {
    let moved = false;
    for (const e of s.edges) {
      if (e.len < 0.05) continue;
      let worst = 0;
      for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] as const) {
        const q = { x: x + u * cs + v * sn, z: z - u * sn + v * cs };
        const t = dot(sub(q, e.a), e.dir) / e.len;
        if (t < -0.02 || t > 1.02) continue;
        worst = Math.min(worst, dot(sub(q, e.a), e.inward));
      }
      if (worst < -0.001) { x -= e.inward.x * worst; z -= e.inward.z * worst; moved = true; }
    }
    if (!moved) break;
  }
  return { ...p, x: r3(x), z: r3(z) };
}

/** Turn a wall item to face the room and put it flush against the nearest wall within reach. */
export function snapToShapeWall(p: PlacedItem, s: RoomShape | null, reach = 0.35, w = s?.w ?? 3, l = s?.l ?? 3): PlacedItem {
  if (!s || s.rect) return snapToWall(p, s?.w ?? w, s?.l ?? l, reach);
  const c = itemDims(p);
  if (!c || !isWallItem(p.kind)) return p;
  let best: { e: RoomEdge; gap: number; pt: Pt; rot: number } | null = null;
  for (const e of s.edges) {
    if (e.len < Math.min(0.4, c.w)) continue;
    const pr = projectOnSeg({ x: p.x, z: p.z }, e.a, e.b);
    const gap = dot(sub({ x: p.x, z: p.z }, e.a), e.inward) - c.d / 2;
    if (gap > reach || gap < -c.d) continue;
    const rot = normRot((Math.atan2(e.inward.x, e.inward.z) * 180) / Math.PI);
    const keep = Math.abs(((rot - p.rot + 540) % 360) - 180) < 3;
    const score = gap - (keep ? 1 : 0);
    if (!best || score < best.gap) best = { e, gap: score, pt: pr.pt, rot };
  }
  if (!best) return p;
  const pos = add(best.pt, mul(best.e.inward, c.d / 2 + 0.003));
  return clampToShape({ ...p, rot: best.rot, x: r3(pos.x), z: r3(pos.z) }, s);
}

// ---------------- Keeping rooms and plans in step ----------------

export interface Claim { level: number; at: Pt; room: Room }
export interface SyncResult { rooms: Room[]; merged: { from: Room; into: Room }[]; created: Room[]; detached: Room[] }

const NAMES: Partial<Record<RoomType, readonly [string, string]>> = {
  living: ["Reception", "الريسبشن"], corridor: ["Corridor", "الطرقة"], storage: ["Storage", "مخزن"], bedroom: ["Bedroom", "غرفة نوم"],
};

function nameFor(type: RoomType, rooms: Room[], lang: "en" | "ar") {
  const base = (NAMES[type] ?? ["Room", "غرفة"])[lang === "ar" ? 1 : 0];
  const n = rooms.filter((r) => r.type === type).length;
  return n ? `${base} ${n + 1}` : base;
}

/** A closed area nobody owns yet becomes a room (reception, corridor or storage by its size). */
function roomForFace(pts: Pt[], level: number, rooms: Room[], lang: "en" | "ar"): Room {
  const b = bbox(pts);
  const area = Math.abs(polyArea(pts));
  const type: RoomType = Math.min(b.w, b.l) < 1.7 && area > 3 ? "corridor" : area < 3.5 ? "storage" : "living";
  return { id: fid("r"), name: nameFor(type, rooms, lang), type, width: r2(b.w), length: r2(b.l), height: 2.8, items: [], ...(level ? { level } : {}) };
}

/**
 * Match every room to its closed area after the walls changed. Rooms keep their
 * area when its corners stay (or its centre is still inside); areas nobody owns
 * become new rooms; a room whose area merged into another's hands over its
 * furniture. Room sizes and furniture positions follow the new outlines.
 */
export function syncRooms(rooms: Room[], plans: Plans, claims: Claim[] = [], lang: "en" | "ar" = "en"): SyncResult {
  let out = [...rooms];
  const merged: SyncResult["merged"] = [], created: Room[] = [], detached: Room[] = [];
  for (const [key, plan] of Object.entries(plans)) {
    const level = Number(key);
    const an = analyze(plan);
    const faces = an.faces;
    const here = out.filter((r) => levelOfRoom(r) === level);
    const owner: (Room | null)[] = faces.map(() => null);
    const claimed = new Set<string>();
    for (const c of claims.filter((x) => x.level === level)) {
      const i = faces.findIndex((f, k) => !owner[k] && pointInPoly(c.at, f.pts) && !f.holes.some((h) => pointInPoly(c.at, h)));
      if (i >= 0) { owner[i] = c.room; claimed.add(c.room.id); }
    }
    const cands: { r: Room; i: number; s: number }[] = [];
    for (const r of here) {
      if (claimed.has(r.id) || !r.loop?.length) continue;
      const L = new Set(r.loop);
      faces.forEach((f, i) => {
        if (owner[i]) return;
        const inter = f.loop.filter((id) => L.has(id)).length;
        const s = inter / (L.size + f.loop.length - inter) + (r.origin && pointInPoly(r.origin, f.pts) ? 0.6 : 0);
        if (s > 0.2) cands.push({ r, i, s });
      });
    }
    cands.sort((a, b) => b.s - a.s);
    const matched = new Set<string>();
    for (const c of cands) { if (owner[c.i] || matched.has(c.r.id)) continue; owner[c.i] = c.r; matched.add(c.r.id); }
    const lost = here.filter((r) => r.loop?.length && !claimed.has(r.id) && !matched.has(r.id));
    faces.forEach((f, i) => {
      if (owner[i]) return;
      // An area a lost room still sits in goes back to it (e.g. its corner nodes were renamed).
      const back = lost.find((r) => r.origin && pointInPoly(r.origin, f.pts));
      if (back) { owner[i] = back; matched.add(back.id); return; }
      const r = roomForFace(f.pts, level, [...out, ...created], lang);
      owner[i] = r;
      created.push(r);
    });
    // Apply the new outlines.
    const shaped = new Map<string, Room>();
    faces.forEach((f, i) => {
      const r = owner[i]!;
      const next: Room = { ...r, loop: f.loop, ...(level ? { level } : {}) };
      const s = roomShape(plan, next, undefined, an);
      if (!s) { shaped.set(r.id, next); return; }
      const dx = r.origin ? r.origin.x - s.origin.x : 0, dz = r.origin ? r.origin.z - s.origin.z : 0;
      const items = r.items.map((p) => clampToShape({ ...p, x: r3(p.x + dx), z: r3(p.z + dz) }, s));
      const options = r.options?.map((o) => ({ ...o, items: o.items.map((p) => clampToShape({ ...p, x: r3(p.x + dx), z: r3(p.z + dz) }, s)) }));
      shaped.set(r.id, { ...next, origin: s.origin, width: s.w, length: s.l, items, ...(options ? { options } : {}) });
    });
    for (const r of lost) {
      if (matched.has(r.id)) continue;
      const i = r.origin ? faces.findIndex((f) => pointInPoly(r.origin!, f.pts)) : -1;
      const into = i >= 0 ? shaped.get(owner[i]!.id) : undefined;
      if (into && into.origin && r.origin) {
        const s = roomShape(plan, into, undefined, an);
        const moved = r.items.map((p) => clampToShape({ ...p, id: fid("i"), x: r3(p.x + r.origin!.x - into.origin!.x), z: r3(p.z + r.origin!.z - into.origin!.z) }, s));
        shaped.set(into.id, { ...into, items: [...into.items, ...moved] });
        merged.push({ from: r, into });
        out = out.filter((x) => x.id !== r.id);
      } else {
        const rest: Room = { ...r };
        delete rest.loop;
        delete rest.origin;
        shaped.set(r.id, rest);
        detached.push(r);
      }
    }
    out = out.map((r) => shaped.get(r.id) ?? r);
    for (const c of claims.filter((x) => x.level === level)) if (claimed.has(c.room.id) && !out.some((r) => r.id === c.room.id)) out.push(shaped.get(c.room.id) ?? c.room);
    for (const r of created) if (!out.some((x) => x.id === r.id) && shaped.has(r.id)) out.push(shaped.get(r.id)!);
  }
  return { rooms: out, merged, created: created.map((r) => out.find((x) => x.id === r.id) ?? r), detached };
}

// ---------------- Openings helpers ----------------

/** Rooms on each side of each wall, using the current owners. */
export function wallRooms(plan: FloorPlan, rooms: Room[], an = analyze(plan)) {
  const owners = faceOwners(plan, rooms, an);
  const map = new Map<string, [Room | null, Room | null]>();
  for (const w of plan.walls) {
    const [l, r] = an.sides.get(w.id) ?? [-1, -1];
    map.set(w.id, [l >= 0 ? owners[l] : null, r >= 0 ? owners[r] : null]);
  }
  return map;
}

function freeSpot(plan: FloorPlan, wallId: string, width: number, prefer: "centre" | "end") {
  const w = plan.walls.find((x) => x.id === wallId);
  if (!w) return null;
  const L = wallLength(plan, w);
  if (L < width + 0.24) return null;
  const taken = plan.openings.filter((o) => o.wall === wallId).map((o) => [o.off - o.w / 2 - 0.15, o.off + o.w / 2 + 0.15] as const);
  const tryAt = (c: number) => (c - width / 2 >= 0.1 && c + width / 2 <= L - 0.1 && !taken.some(([a, b]) => c + width / 2 > a && c - width / 2 < b) ? c : null);
  const order = prefer === "centre" ? [L / 2, L * 0.3, L * 0.7] : [0.2 + width / 2, L - 0.2 - width / 2, L / 2];
  for (const c of order) { const ok = tryAt(c); if (ok !== null) return r3(ok); }
  return null;
}

/** Put an opening of a style on a wall if there is room; returns the plan (unchanged when it doesn't fit). */
export function placeOpening(plan: FloorPlan, wallId: string, styleId: string, prefer: "centre" | "end" = "centre", patch: Partial<FPOpening> = {}): FloorPlan {
  const st = openingStyle(styleId) ?? OPENING_STYLES[0];
  const width = patch.w ?? st.w;
  const at = freeSpot(plan, wallId, width, prefer);
  if (at === null) return plan;
  return { ...plan, openings: [...plan.openings, { ...makeOpening(st, wallId, at, fid("o")), ...patch }] };
}

const WINDOW_FOR: Partial<Record<RoomType, { style: string; patch?: Partial<FPOpening> }>> = {
  living: { style: "wide" }, bedroom: { style: "window" }, dining: { style: "window" }, maid: { style: "window" },
  kitchen: { style: "window", patch: { w: 1.0, h: 1.0, sill: 1.1 } }, bathroom: { style: "small" }, laundry: { style: "small" }, stairs: { style: "window", patch: { w: 1.0, h: 1.4 } },
};

/**
 * Doors and windows for rooms that have none: each room gets a door to the
 * corridor (or the biggest neighbour), balconies and gardens a sliding door,
 * rooms a window on their longest outside wall, and the home an entrance door.
 */
export function autoOpenings(plan: FloorPlan, rooms: Room[], opts: { entrance?: boolean; openLiving?: boolean; only?: Set<string> } = {}): FloorPlan {
  let cur = plan;
  const an = analyze(cur);
  const sides = wallRooms(cur, rooms, an);
  const owned = rooms.filter((r) => r.loop?.length);
  const wallsOf = (r: Room) => r.loop!.map((id, i) => wallBetween(cur, id, r.loop![(i + 1) % r.loop!.length])).filter((w): w is NonNullable<typeof w> => !!w);
  const shared = (a: Room, b: Room) => wallsOf(a).filter((w) => { const s = sides.get(w.id); return !!s && s.some((x) => x?.id === b.id); }).sort((p, q) => wallLength(cur, q) - wallLength(cur, p));
  const neighbours = (r: Room) => owned.filter((o) => o.id !== r.id && shared(r, o).length);
  const hasDoor = (r: Room) => wallsOf(r).some((w) => w.virtual || cur.openings.some((o) => o.wall === w.id && o.kind === "door"));
  const area = (r: Room) => r.width * r.length;
  const corridors = owned.filter((r) => r.type === "corridor");
  // Indoor rooms first: a balcony door must not count as a room's way in from the corridor.
  const outdoorish = (r: Room) => (isOutdoor(r.type) || r.type === "balcony" ? 1 : 0);
  for (const r of [...owned].sort((a, b) => outdoorish(a) - outdoorish(b))) {
    if (r.type === "corridor" || hasDoor(r) || (opts.only && !opts.only.has(r.id))) continue;
    const outside = isOutdoor(r.type) || r.type === "balcony";
    const nb = neighbours(r).filter((o) => !isOutdoor(o.type) && o.type !== "balcony");
    const target = outside
      ? nb.sort((a, b) => area(b) - area(a))[0]
      : nb.find((o) => corridors.includes(o)) ?? nb.sort((a, b) => (b.type === "living" ? 1 : 0) - (a.type === "living" ? 1 : 0) || area(b) - area(a))[0];
    if (!target) continue;
    const walls = shared(r, target);
    if (!walls.length) continue;
    if (opts.openLiving && (r.type === "living" || r.type === "dining") && target.type === "corridor" && wallLength(cur, walls[0]) >= 1.8) {
      cur = updateWall(cur, walls[0].id, { virtual: true });
      continue;
    }
    const style = outside ? "slidingDoor" : r.type === "bathroom" || r.type === "laundry" ? "bathDoor" : r.type === "stairs" || r.type === "roof" ? (r.type === "roof" ? "door" : "arch") : "door";
    for (const w of walls) {
      const before = cur.openings.length;
      // Hinged doors open into the room they serve.
      const swing: 1 | -1 = sides.get(w.id)?.[0]?.id === r.id ? 1 : -1;
      const wl = wallLength(cur, w);
      // When the usual size doesn't fit the shared wall: a narrower slider, then a hinged door (or a 75 cm one).
      const tries: [string, Partial<FPOpening>][] = outside
        ? [[style, {}], ...(wl - 0.4 >= 1.0 ? [[style, { w: r2(Math.min(1.8, wl - 0.4)) }] as [string, Partial<FPOpening>]] : []), ["door", { swing }]]
        : [[style, style === "door" || style === "bathDoor" ? { swing } : {}], ...(style === "door" ? [["bathDoor", { swing }] as [string, Partial<FPOpening>]] : [])];
      for (const [stl, patch] of tries) {
        cur = placeOpening(cur, w.id, stl, outside ? "centre" : "end", patch);
        if (cur.openings.length > before) break;
      }
      if (cur.openings.length > before) break;
    }
  }
  // Windows on outside walls.
  const an2 = analyze(cur);
  for (const r of owned) {
    const spec = WINDOW_FOR[r.type];
    if (opts.only && !opts.only.has(r.id)) continue;
    if (!spec || wallsOf(r).some((w) => cur.openings.some((o) => o.wall === w.id && o.kind === "window"))) continue;
    const ext = wallsOf(r).filter((w) => an2.exterior.has(w.id) && !w.virtual && !cur.openings.some((o) => o.wall === w.id)).sort((p, q) => wallLength(cur, q) - wallLength(cur, p));
    for (const w of ext) {
      const before = cur.openings.length;
      cur = placeOpening(cur, w.id, spec.style, "centre", spec.patch);
      if (cur.openings.length > before) break;
    }
  }
  // Entrance door: on an outside wall of the corridor, else of the reception.
  if (opts.entrance && !cur.openings.some((o) => o.style === "entrance")) {
    const an3 = analyze(cur);
    for (const r of [...corridors, ...owned.filter((x) => x.type === "living"), ...owned.filter((x) => x.type === "stairs")]) {
      const ext = wallsOf(r).filter((w) => an3.exterior.has(w.id) && !w.virtual).sort((p, q) => wallLength(cur, q) - wallLength(cur, p));
      let ok = false;
      for (const w of ext) {
        const before = cur.openings.length;
        cur = placeOpening(cur, w.id, "entrance", "centre");
        if (cur.openings.length > before) { ok = true; break; }
      }
      if (ok) break;
    }
  }
  return cur;
}

// ---------------- Generated layouts ----------------

const PUBLIC = new Set<RoomType>(["living", "dining", "kitchen", "maid", "laundry"]);
const CORE = new Set<RoomType>(["stairs", "elevator"]);
const OUTSIDE = new Set<RoomType>(["garden", "roof", "balcony"]);
const CORRIDOR_D = 1.3;

function order(rooms: Room[], front: boolean) {
  if (front) {
    const rank: Partial<Record<RoomType, number>> = { laundry: 0, maid: 1, kitchen: 2, dining: 3, living: 4 };
    return [...rooms].sort((a, b) => (rank[a.type] ?? 2.5) - (rank[b.type] ?? 2.5));
  }
  const beds = rooms.filter((r) => r.type === "bedroom" || r.type === "maid"), baths = rooms.filter((r) => r.type === "bathroom");
  const rest = rooms.filter((r) => !beds.includes(r) && !baths.includes(r));
  const out: Room[] = [];
  beds.forEach((b, i) => { out.push(b); if (baths[i] && i < beds.length - 1) out.push(baths[i]); });
  out.push(...baths.slice(Math.max(0, beds.length - 1)), ...rest);
  return out;
}

function splitZones(rooms: Room[]) {
  const inside = rooms.filter((r) => !OUTSIDE.has(r.type) && !CORE.has(r.type) && r.type !== "corridor");
  let front = inside.filter((r) => PUBLIC.has(r.type));
  let back = inside.filter((r) => !PUBLIC.has(r.type));
  const core = rooms.filter((r) => CORE.has(r.type));
  const coreW = core.reduce((s, r) => s + Math.min(r.width, 2.6), 0);
  const width = (z: Room[]) => z.reduce((s, r) => s + r.width, 0);
  for (let guard = 0; guard < 12; guard++) {
    const diff = width(front) + coreW - width(back);
    if (Math.abs(diff) < 1.6) break;
    const from = diff > 0 ? front : back;
    const movable = from.filter((r) => (diff > 0 ? r.type !== "living" && r.type !== "kitchen" : r.type !== "bathroom" || from.length > 2)).sort((a, b) => a.width - b.width);
    const m = movable.find((r) => Math.abs(diff - Math.sign(diff) * 2 * r.width) < Math.abs(diff));
    if (!m) break;
    if (diff > 0) { front = front.filter((r) => r !== m); back = [...back, m]; } else { back = back.filter((r) => r !== m); front = [...front, m]; }
  }
  return { front: order(front, true), back: order(back, false), core, coreW };
}

/** Which rooms sit on the private (back) side and the entrance (front) side of each floor, left to right, by room id. */
export type Arrangement = Record<string, { front: string[]; back: string[] }>;

/** The arrangement the generator would pick by itself. */
export function defaultArrangement(rooms: Room[]): Arrangement {
  const out: Arrangement = {};
  for (const L of [...new Set(rooms.map(levelOfRoom))]) {
    const z = splitZones(rooms.filter((r) => levelOfRoom(r) === L));
    out[levelKey(L)] = { front: z.front.map((r) => r.id), back: z.back.map((r) => r.id) };
  }
  return out;
}

/** Zones following the owner's arrangement; rooms it doesn't mention keep their usual side. */
function arrangedZones(rooms: Room[], a: { front: string[]; back: string[] } | undefined) {
  const z = splitZones(rooms);
  if (!a) return z;
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const front = a.front.map((id) => byId.get(id)).filter((r): r is Room => !!r && !CORE.has(r.type) && !OUTSIDE.has(r.type) && r.type !== "corridor");
  const back = a.back.map((id) => byId.get(id)).filter((r): r is Room => !!r && !CORE.has(r.type) && !OUTSIDE.has(r.type) && r.type !== "corridor" && !front.includes(r));
  const used = new Set([...front, ...back]);
  return { ...z, front: [...front, ...z.front.filter((r) => !used.has(r))], back: [...back, ...z.back.filter((r) => !used.has(r))] };
}

/** Widths that fill the zone: spare width goes to the reception (or, at the front, a new hall when there is none). */
function fill(rooms: Room[], W: number, coreW: number, allowFiller: boolean) {
  const avail = W - coreW;
  const sum = rooms.reduce((s, r) => s + r.width, 0);
  if (!rooms.length) return { widths: [] as number[], filler: avail };
  const gap = avail - sum;
  if (allowFiller && gap > 2.4 && !rooms.some((r) => r.type === "living")) return { widths: rooms.map((r) => r.width), filler: gap };
  // Share the difference out; the reception takes a double share.
  const weight = (r: Room) => r.width * (r.type === "living" ? 2 : 1);
  const tw = rooms.reduce((s, r) => s + weight(r), 0);
  return { widths: rooms.map((r) => Math.max(1, r.width + (gap * weight(r)) / tw)), filler: 0 };
}

const snap5 = (v: number) => Math.round(v * 20) / 20;

/**
 * Lay out rooms on tidy floor plans (one per floor): bedrooms and bathrooms
 * along the back, a corridor, then the kitchen, dining and reception at the
 * front, stairs and elevator in the same spot on every floor, balconies and the
 * garden outside, the roof terrace over the top floor. Keeps every room's id,
 * furniture and finishes.
 */
export function layoutRooms(input: Room[], lang: "en" | "ar" = "en", opts: { sample?: boolean; freshItems?: boolean; arrange?: Arrangement } = {}): { rooms: Room[]; plans: Plans } {
  const levels = [...new Set(input.map(levelOfRoom))].sort((a, b) => a - b);
  const zones = new Map(levels.map((L) => [L, arrangedZones(input.filter((r) => levelOfRoom(r) === L), opts.arrange?.[levelKey(L)])]));
  let W = 7.2, Db = 0, Df = 0;
  for (const z of zones.values()) {
    W = Math.max(W, z.front.reduce((s, r) => s + r.width, 0) + z.coreW, z.back.reduce((s, r) => s + r.width, 0));
    for (const r of z.back) Db = Math.max(Db, r.length);
    for (const r of [...z.front, ...z.core]) Df = Math.max(Df, r.length);
  }
  // A floor without a reception gets a hall at least 3.6 m wide.
  for (const z of zones.values()) {
    const fw = z.front.reduce((s, r) => s + r.width, 0) + z.coreW;
    if (z.front.length && !z.front.some((r) => r.type === "living") && W - fw > 0.05 && W - fw < 3.6) W = fw + 3.6;
  }
  W = snap5(Math.min(W, 24));
  Db = snap5(Math.min(4.6, Math.max(3.0, Db || 3.6)));
  Df = snap5(Math.min(5.6, Math.max(3.4, Df || 4.4)));
  if ([...zones.values()].some((z) => z.core.some((r) => r.type === "stairs"))) Df = Math.max(Df, 4.4);
  // One corridor depth for every floor so stairs line up.
  const anyCorridor = [...zones.values()].some((z) => z.back.length >= 2 && z.front.length + z.core.length >= 1);
  const C = anyCorridor ? CORRIDOR_D : 0;
  const D = Db + C + Df, z0f = Db + C;
  const plans: Plans = {};
  let rooms = [...input];
  const claims: Claim[] = [];
  for (const L of levels) {
    const z = zones.get(L)!;
    const here = input.filter((r) => levelOfRoom(r) === L);
    const indoor = z.front.length + z.back.length > 0;
    const corridor = here.find((r) => r.type === "corridor");
    let plan = EMPTY_PLAN;
    [plan] = addPolyline(plan, rectPts(0, 0, W, D), true);
    if (indoor) {
      [plan] = addWall(plan, { x: 0, z: Db }, { x: W, z: Db });
      if (C) [plan] = addWall(plan, { x: 0, z: Db + C }, { x: W, z: Db + C });
      const fb = fill(z.back, W, 0, false);
      let x = 0;
      z.back.forEach((r, i) => {
        const w = snap5(fb.widths[i]);
        claims.push({ level: L, at: { x: x + w / 2, z: Db / 2 }, room: r });
        x += w;
        if (x < W - 0.3) [plan] = addWall(plan, { x, z: 0 }, { x, z: Db });
      });
      if (C) claims.push({ level: L, at: { x: W / 2, z: Db + C / 2 }, room: corridor ?? { id: fid("r"), name: (NAMES.corridor ?? ["Corridor", "الطرقة"])[lang === "ar" ? 1 : 0], type: "corridor", width: W, length: C, height: 2.8, items: [], ...(L ? { level: L } : {}) } });
    }
    // Front zone: stairs/elevator first (same place on every floor), then the public rooms.
    let x = 0;
    for (const r of z.core) {
      const w = snap5(Math.min(r.width, 2.6));
      claims.push({ level: L, at: { x: x + w / 2, z: z0f + Df / 2 }, room: r });
      x += w;
      [plan] = addWall(plan, { x, z: z0f }, { x, z: z0f + Df });
      if (!indoor) [plan] = addWall(plan, { x: 0, z: z0f }, { x, z: z0f });
    }
    if (indoor) {
      const ff = fill(z.front, W, x, true);
      z.front.forEach((r, i) => {
        const w = snap5(ff.widths[i]);
        claims.push({ level: L, at: { x: x + w / 2, z: z0f + Df / 2 }, room: r });
        x += w;
        if (x < W - 0.3) [plan] = addWall(plan, { x, z: z0f }, { x, z: z0f + Df });
      });
      if (ff.filler > 0 && !z.front.some((r) => r.type === "living")) claims.push({ level: L, at: { x: W - ff.filler / 2, z: z0f + Df / 2 }, room: { id: fid("r"), name: lang === "ar" ? "الريسبشن والصالة" : "Reception & hall", type: "living", width: ff.filler, length: Df, height: 2.8, items: [], ...(L ? { level: L } : {}) } });
    }
    // Roof terrace: the open part of the top floor.
    for (const r of here.filter((x2) => x2.type === "roof")) claims.push({ level: L, at: { x: W - 0.6, z: 0.6 }, room: r });
    // Garden in front; balconies on the front (or back when there is a garden).
    const garden = here.find((r) => r.type === "garden");
    if (garden) {
      const gl = snap5(Math.min(8, Math.max(3, garden.length)));
      [plan] = addPolyline(plan, rectPts(0, D, W, D + gl), true);
      claims.push({ level: L, at: { x: W / 2, z: D + gl / 2 }, room: garden });
    }
    const balconies = here.filter((r) => r.type === "balcony");
    balconies.forEach((b, i) => {
      const bw = snap5(Math.min(b.width, W * 0.45)), bd = snap5(Math.min(1.8, Math.max(1.1, b.length)));
      const atFront = !garden && i % 2 === 0;
      const x0 = atFront ? snap5(Math.max(0.3, W - bw - 0.6 - i * 0.5)) : snap5(0.6 + i * 0.3);
      const zz = atFront ? [D, D + bd] : [-bd, 0];
      [plan] = addPolyline(plan, rectPts(x0, zz[0], x0 + bw, zz[1]), true);
      claims.push({ level: L, at: { x: x0 + bw / 2, z: (zz[0] + zz[1]) / 2 }, room: b });
    });
    plans[levelKey(L)] = { ...cleanup(plan), ...(opts.sample ? { sample: true } : {}) };
  }
  const synced = syncRooms(rooms, plans, claims, lang);
  rooms = synced.rooms;
  for (const L of levels) {
    const k = levelKey(L);
    const here = rooms.filter((r) => levelOfRoom(r) === L);
    plans[k] = autoOpenings(plans[k], here, { entrance: L === levels[0], openLiving: true });
  }
  if (opts.freshItems) rooms = rooms.map((r) => ({ ...r, items: fitItems(r, plans) }));
  return { rooms, plans };
}

/** Items that never block a doorway (rugs, lights, things hung on walls or ceilings). */
const DOOR_OK = new Set(["rug", "lawn", "pendant", "spotLights", "ac", "wallArt", "mirror", "hood", "wallCabinets", "towelRail", "curtains", "gardenLights", "tv"]);
/** Rooms whose starter layout is never turned to another wall. */
const TURN_NEVER = new Set<RoomType>(["corridor", "stairs", "elevator", "garden", "roof", "balcony"]);
/** Two standing pieces whose footprints overlap (rugs, lights and wall pieces never count). */
function overlaps(a: PlacedItem, b: PlacedItem) {
  if (DOOR_OK.has(a.kind) || DOOR_OK.has(b.kind)) return false;
  const da = itemDims(a), db = itemDims(b);
  if (!da || !db) return false;
  const fa = footprint(da, a.rot), fb = footprint(db, b.rot);
  return Math.abs(a.x - b.x) < (fa.fw + fb.fw) / 2 - 0.02 && Math.abs(a.z - b.z) < (fa.fd + fb.fd) / 2 - 0.02;
}
const OPTIONAL = new Set(["plant", "floorLamp", "sideTable", "armchair", "ottoman", "chair", "console", "shoeCabinet", "dresser", "nightstand", "planter", "shelving", "bookshelf", "desk"]);

/** Mirror a layout front-to-back (furniture that backed onto the back wall now backs onto the front wall). */
export function mirrorItems(items: PlacedItem[]): PlacedItem[] {
  return items.map((p) => ({ ...p, z: -p.z, rot: normRot(180 - p.rot) }));
}

/**
 * Keep the space inside each door clear: furniture in a door's swing zone
 * slides along the wall out of the way, and small pieces that still don't fit
 * are left out.
 */
export function clearDoorways(items: PlacedItem[], s: RoomShape): PlacedItem[] {
  const zones = s.edges.flatMap((e) => e.openings.filter((o) => o.o.kind === "door").map((o) => ({ e, a: o.at - o.o.w / 2 - 0.1, b: o.at + o.o.w / 2 + 0.1, depth: 0.95 })));
  if (!zones.length) return items;
  const hits = (p: PlacedItem) => {
    const d = itemDims(p);
    if (!d || DOOR_OK.has(p.kind) || d.lo > 1.0) return null;
    const a = (p.rot * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
    const corners = [[-d.w / 2, -d.d / 2], [d.w / 2, -d.d / 2], [d.w / 2, d.d / 2], [-d.w / 2, d.d / 2]].map(([u, v]) => ({ x: p.x + u * cs + v * sn, z: p.z - u * sn + v * cs }));
    for (const z of zones) {
      const along = corners.map((c) => dot(sub(c, z.e.a), z.e.dir)), into = corners.map((c) => dot(sub(c, z.e.a), z.e.inward));
      const a0 = Math.min(...along), a1 = Math.max(...along), i0 = Math.min(...into);
      if (a1 > z.a && a0 < z.b && i0 < z.depth) return { z, a0, a1 };
    }
    return null;
  };
  const out: PlacedItem[] = [];
  const flipped: PlacedItem[] = [];
  for (const p of items) {
    const h = hits(p);
    if (!h) { out.push(p); continue; }
    // Candidate moves: along the door's wall either way, or deeper into the room.
    const d = itemDims(p)!;
    const a = (p.rot * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
    const corners = [[-d.w / 2, -d.d / 2], [d.w / 2, -d.d / 2], [d.w / 2, d.d / 2], [-d.w / 2, d.d / 2]].map(([u, v]) => ({ x: p.x + u * cs + v * sn, z: p.z - u * sn + v * cs }));
    const i0 = Math.min(...corners.map((c) => dot(sub(c, h.z.e.a), h.z.e.inward)));
    const moves: Pt[] = [mul(h.z.e.dir, h.z.a - h.a1 - 0.02), mul(h.z.e.dir, h.z.b - h.a0 + 0.02), mul(h.z.e.inward, h.z.depth - i0 + 0.02)].sort((m1, m2) => Math.hypot(m1.x, m1.z) - Math.hypot(m2.x, m2.z));
    // A piece standing against a wall only slides along that wall.
    const back = { x: -Math.sin(a), z: -Math.cos(a) };
    let placed: PlacedItem | null = null;
    for (const mv of moves) {
      if (isWallItem(p.kind) && Math.abs(dot(norm(mv), back)) > 0.2) continue;
      const want = { ...p, x: r3(p.x + mv.x), z: r3(p.z + mv.z) };
      const q = clampToShape(want, s);
      if (Math.hypot(q.x - want.x, q.z - want.z) < 0.25 && !hits(q)) { placed = q; break; }
    }
    if (!placed && !OPTIONAL.has(p.kind)) {
      // Last resort: the same spot on the opposite wall, turned round, if nothing stands there (a TV unit takes its TV along).
      const flip = { ...p, x: r3(-p.x), z: r3(-p.z), rot: normRot(p.rot + 180) };
      const q = clampToShape(flip, s);
      if (Math.hypot(q.x - flip.x, q.z - flip.z) < 0.25 && !hits(q) && !items.some((o) => o !== p && overlaps(o, q))) { placed = q; flipped.push(p); }
    }
    if (placed) out.push(placed);
    else if (p.kind === "tvUnit") flipped.push({ ...p, kind: "dropped" });
    else if (!OPTIONAL.has(p.kind)) out.push(p);
  }
  if (flipped.some((u) => u.kind === "dropped")) {
    // A TV unit with nowhere to go is left out, with its TV.
    const gone = flipped.filter((u) => u.kind === "dropped");
    return out.filter((p) => !(p.kind === "tv" && gone.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 0.6)));
  }
  if (!flipped.length) return out;
  return out.map((p) => p.kind === "tv" && flipped.some((u) => u.kind === "tvUnit" && Math.hypot(u.x - p.x, u.z - p.z) < 0.6)
    ? { ...p, x: r3(-p.x), z: r3(-p.z), rot: normRot(p.rot + 180) } : p);
}

/** Fresh starter furniture for a room, fitted to its outline and kept out of its doorways. */
export function fitItems(r: Room, plans: Plans): PlacedItem[] {
  const plan = plans[levelKey(levelOfRoom(r))];
  const s = roomShape(plan, r);
  let items = defaultItems(r.type, s?.w ?? r.width, s?.l ?? r.length);
  if (!s) return items;
  // A narrow corridor keeps only its lights.
  if (r.type === "corridor" && Math.min(s.w, s.l) < 1.6) items = items.filter((p) => DOOR_OK.has(p.kind) || p.kind === "spotLights");
  // Furniture backs onto a wall without a door: the back wall, else the front (mirrored), else a side (turned).
  const doorAt = (test: (e: RoomEdge) => boolean) => s.edges.some((e) => test(e) && (e.virtual || e.openings.some((o) => o.o.kind === "door")));
  const doorOnBack = doorAt((e) => e.inward.z > 0.9), doorOnFront = doorAt((e) => e.inward.z < -0.9);
  const doorOnLeft = doorAt((e) => e.inward.x > 0.9), doorOnRight = doorAt((e) => e.inward.x < -0.9);
  if (doorOnBack && doorOnFront && (!doorOnLeft || !doorOnRight) && !TURN_NEVER.has(r.type)) {
    const turned = defaultItems(r.type, s.l, s.w);
    items = !doorOnLeft
      ? turned.map((p) => ({ ...p, x: r3(p.z), z: r3(-p.x), rot: normRot(p.rot + 90) }))
      : turned.map((p) => ({ ...p, x: r3(-p.z), z: r3(p.x), rot: normRot(p.rot - 90) }));
  } else if (doorOnBack && !doorOnFront) items = mirrorItems(items);
  // Curtains hang at the room's window (none when the room has no window).
  const win = s.edges.flatMap((e) => e.openings.filter((o) => o.o.kind === "window").map((o) => ({ e, o }))).sort((a, b) => b.o.o.w - a.o.o.w)[0];
  items = items.flatMap((p) => {
    if (p.kind !== "curtains") return [p];
    const d = itemDims(p);
    if (!win || !d) return [];
    const pos = add(add(win.e.a, mul(win.e.dir, win.o.at)), mul(win.e.inward, d.d / 2 + 0.03));
    const rot = normRot((Math.atan2(win.e.inward.x, win.e.inward.z) * 180) / Math.PI);
    return [{ ...p, x: r3(pos.x), z: r3(pos.z), rot, size: { w: Math.min(win.e.len - 0.1, win.o.o.w + 0.5), d: d.d, h: d.h } }];
  });
  if (r.type === "stairs") {
    // The top landing has no flight up; elsewhere the flight runs along the far side with a landing at the door.
    const top = Math.max(...Object.keys(plans).map(Number).filter(Number.isFinite));
    items = levelOfRoom(r) >= top ? items.filter((p) => p.kind !== "staircase") : placeFlight(items, s);
    items = items.filter((p) => p.kind !== "plant");
  }
  items = items.map((p) => clampToShape(p, s));
  let out = clearDoorways(items, s);
  // Keep a walkway between the room's doors: leave out loose pieces until one opens up.
  for (let guard = 0; guard < 10 && !walkwayOk(out, s); guard++) {
    const spare = out.filter((p) => SPARE.includes(p.kind)).sort((a, b) => SPARE.indexOf(a.kind) - SPARE.indexOf(b.kind));
    if (!spare.length) break;
    // The piece whose removal alone opens the way, else the most expendable one.
    const fix = spare.find((v) => walkwayOk(out.filter((p) => p !== v), s)) ?? spare[0];
    out = out.filter((p) => p !== fix);
  }
  return out;
}

/** Whether a standing piece is in the space just inside a door (or an open side of the room). */
function blocksDoor(p: PlacedItem, s: RoomShape): boolean {
  const d = itemDims(p);
  if (!d || DOOR_OK.has(p.kind) || d.lo > 1.0) return false;
  const a = (p.rot * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
  const corners = [[-d.w / 2, -d.d / 2], [d.w / 2, -d.d / 2], [d.w / 2, d.d / 2], [-d.w / 2, d.d / 2]].map(([u, v]) => ({ x: p.x + u * cs + v * sn, z: p.z - u * sn + v * cs }));
  for (const e of s.edges) {
    const ways = e.virtual ? [{ at: e.len / 2, w: e.len }] : e.openings.filter((o) => o.o.kind === "door").map((o) => ({ at: o.at, w: o.o.w }));
    if (!ways.length) continue;
    const along = corners.map((c) => dot(sub(c, e.a), e.dir)), into = corners.map((c) => dot(sub(c, e.a), e.inward));
    const a0 = Math.min(...along), a1 = Math.max(...along), i0 = Math.min(...into);
    if (ways.some((z) => a1 > z.at - z.w / 2 - 0.1 && a0 < z.at + z.w / 2 + 0.1 && i0 < 0.95)) return true;
  }
  return false;
}

/** The outline of a plain rectangular room that isn't on a plan (room-local, inner edges). */
function boxShape(w: number, l: number): RoomShape {
  const inner: Pt[] = [{ x: -w / 2, z: -l / 2 }, { x: w / 2, z: -l / 2 }, { x: w / 2, z: l / 2 }, { x: -w / 2, z: l / 2 }];
  const edges: RoomEdge[] = inner.map((a, i) => {
    const b = inner[(i + 1) % 4];
    const dir = norm(sub(b, a));
    return { wallId: null, a, b, dir, inward: leftN(dir), len: dist(a, b), ca: a, cb: b, t: 0, exterior: false, virtual: false, openings: [], other: null };
  });
  return { origin: { x: 0, z: 0 }, w, l, inner, innerPlan: inner, rect: true, boxy: true, edges, area: w * l };
}

/**
 * Where a newly added piece goes: wall pieces (beds, cabinets, appliances…)
 * back onto a free stretch of wall facing the room, others stand on free floor
 * — clear of the furniture already there and of every doorway, as near the
 * middle of the room as possible (so it is easy to see and grab). Curtains
 * look for a window; tall pieces avoid standing in front of one.
 */
export function spotForItem(p: PlacedItem, s: RoomShape | null, w: number, l: number, items: PlacedItem[]): PlacedItem {
  const c = itemDims(p);
  if (!c) return p;
  const sh = s ?? boxShape(w, l);
  const top = c.lo + c.h;
  const clear = (q: PlacedItem) => {
    const k = clampToShape(q, sh);
    if (Math.hypot(k.x - q.x, k.z - q.z) > 0.02) return false;
    if (items.some((o) => overlaps(o, q))) return false;
    return !blocksDoor(q, sh);
  };
  const cands: { q: PlacedItem; score: number }[] = [];
  if (isWallItem(p.kind)) {
    for (const e of sh.edges) {
      if (e.virtual || e.len < c.w + 0.04) continue;
      const rot = normRot((Math.atan2(e.inward.x, e.inward.z) * 180) / Math.PI);
      const windows = e.openings.filter((o) => o.o.kind === "window");
      for (let t = c.w / 2 + 0.02; t <= e.len - c.w / 2 - 0.02 + 1e-6; t += 0.05) {
        const pos = add(add(e.a, mul(e.dir, t)), mul(e.inward, c.d / 2 + 0.003));
        const onWindow = windows.some((o) => Math.abs(o.at - t) < (o.o.w + c.w) / 2);
        let score = Math.hypot(pos.x, pos.z);
        if (p.kind === "curtains") score += onWindow ? -20 : 0;
        else if (onWindow && top > 0.95 && c.lo < 2) score += 8;
        cands.push({ q: { ...p, x: r3(pos.x), z: r3(pos.z), rot }, score });
      }
    }
  } else {
    const xs = sh.inner.map((q) => q.x), zs = sh.inner.map((q) => q.z);
    for (let x = Math.min(...xs); x <= Math.max(...xs) + 1e-6; x += 0.1)
      for (let z = Math.min(...zs); z <= Math.max(...zs) + 1e-6; z += 0.1)
        cands.push({ q: { ...p, x: r3(x), z: r3(z) }, score: Math.hypot(x, z) });
  }
  cands.sort((a, b) => a.score - b.score);
  for (const cd of cands) if (clear(cd.q)) return cd.q;
  // Nowhere free: the middle of the room, against the nearest wall when it belongs on one.
  return snapToShapeWall(clampToShape({ ...p, x: 0, z: 0 }, sh), sh, 0.6);
}

/** Pieces left out first when they block the way through a room. */
const SPARE = ["plant", "floorLamp", "sideTable", "ottoman", "armchair", "chair", "console", "shoeCabinet", "planter", "shelving", "bookshelf", "desk", "coffeeTable", "nightstand", "dresser"];

/** Whether a person (about 48 cm wide) can walk between every door of a room past its furniture. */
export function walkwayOk(items: PlacedItem[], s: RoomShape): boolean {
  const body = 0.24, cell = 0.1;
  const doors = s.edges.flatMap((e) => e.virtual ? [{ e, at: e.len / 2, w: e.len }] : e.openings.filter((o) => o.o.kind === "door").map((o) => ({ e, at: o.at, w: o.o.w })));
  if (doors.length < 2) return true;
  const x0 = -s.w / 2, z0 = -s.l / 2, cols = Math.ceil(s.w / cell), rows = Math.ceil(s.l / cell);
  const boxes = items.flatMap((p) => {
    const d = itemDims(p);
    if (!d || DOOR_OK.has(p.kind) || d.lo > 1.0 || d.lo + d.h < 0.14) return [];
    const a = (p.rot * Math.PI) / 180;
    return [{ x: p.x, z: p.z, cs: Math.cos(a), sn: Math.sin(a), hw: d.w / 2 + body - 0.04, hd: d.d / 2 + body - 0.04 }];
  });
  const free = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = { x: x0 + (i + 0.5) * cell, z: z0 + (j + 0.5) * cell };
    if (!pointInPoly(p, s.inner)) continue;
    let ok = s.edges.every((e) => {
      if (e.virtual || e.len < 0.02) return true;
      const t = dot(sub(p, e.a), e.dir), dd = dot(sub(p, e.a), e.inward);
      if (t < -body || t > e.len + body || dd >= body) return true;
      return e.openings.some((o) => o.o.kind === "door" && Math.abs(t - o.at) < o.o.w / 2 - 0.08);
    });
    if (ok) ok = boxes.every((b) => { const dx = p.x - b.x, dz = p.z - b.z; return !(Math.abs(dx * b.cs - dz * b.sn) < b.hw && Math.abs(dx * b.sn + dz * b.cs) < b.hd); });
    if (ok) free[j * cols + i] = 1;
  }
  const cellAt = (p: Pt) => { const i = Math.floor((p.x - x0) / cell), j = Math.floor((p.z - z0) / cell); return i >= 0 && j >= 0 && i < cols && j < rows ? j * cols + i : -1; };
  // Start just inside each door (the nearest free cell within half a metre).
  const starts = doors.map(({ e, at }) => {
    for (const depth of [0.3, 0.4, 0.5, 0.2]) for (const side of [0, 0.1, -0.1, 0.2, -0.2]) {
      const k = cellAt(add(add(e.a, mul(e.dir, at + side)), mul(e.inward, depth)));
      if (k >= 0 && free[k]) return k;
    }
    return -1;
  });
  if (starts.some((k) => k < 0)) return false;
  const seen = new Uint8Array(cols * rows);
  const q = [starts[0]];
  seen[starts[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const k = q[h], i = k % cols, j = (k - i) / cols;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const n = nj * cols + ni;
      if (free[n] && !seen[n]) { seen[n] = 1; q.push(n); }
    }
  }
  return starts.every((k) => seen[k]);
}

/** Put the staircase against the side away from the door, leaving a landing in front of it and a walkway beside it. */
function placeFlight(items: PlacedItem[], s: RoomShape): PlacedItem[] {
  const door = s.edges.flatMap((e) => e.openings.filter((o) => o.o.kind === "door").map((o) => add(e.a, mul(e.dir, o.at))))[0]
    ?? s.edges.filter((e) => e.virtual).map((e) => mul(add(e.a, e.b), 0.5))[0]
    ?? { x: 0, z: -s.l / 2 };
  const alongZ = s.l >= s.w;
  const across = alongZ ? s.w : s.l, along = alongZ ? s.l : s.w;
  const fw = Math.min(1.1, across - 0.9);
  const len = Math.min(4.5, along - 1.1);
  if (fw < 0.8 || len < 2) return items;
  const du = alongZ ? door.x : door.z, dv = alongZ ? door.z : door.x;
  // Across: the side away from the door. Along: start past the landing on the door's end.
  const u = du < 0 ? across / 2 - fw / 2 : -across / 2 + fw / 2;
  const nearEnd = Math.abs(dv) > along / 2 - 0.3;
  const v = nearEnd ? (dv < 0 ? -along / 2 + 1.1 + len / 2 : along / 2 - 1.1 - len / 2) : (dv < 0 ? along / 2 - len / 2 - 0.05 : -along / 2 + len / 2 + 0.05);
  return items.map((p) => {
    if (p.kind !== "staircase") return p;
    const d = itemDims(p);
    return { ...p, x: r3(alongZ ? u : v), z: r3(alongZ ? v : u), rot: alongZ ? 180 : 90, size: { w: r3(fw), d: r3(len), h: d?.h ?? 2.9 } };
  });
}

/** Plans for a home saved before floor plans existed, from its room positions (or a fresh layout). */
export function planFromRooms(rooms: Room[], lang: "en" | "ar" = "en"): { rooms: Room[]; plans: Plans } {
  const positioned = rooms.some((r) => typeof r.px === "number" && typeof r.pz === "number");
  if (!positioned) return layoutRooms(rooms, lang);
  const plans: Plans = {};
  const claims: Claim[] = [];
  const placed = homeLayout(rooms);
  for (const L of [...new Set(rooms.map(levelOfRoom))]) {
    const on = placed.filter((p) => p.level === L);
    let plan = EMPTY_PLAN;
    for (const p of on) {
      [plan] = addPolyline(plan, rectPts(p.x0, p.z0, p.x1, p.z1), true);
      claims.push({ level: L, at: { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, room: p.room });
    }
    for (const d of findDoors(on)) {
      const w = nearestWall(plan, { x: d.x, z: d.z }, 0.08);
      if (!w) continue;
      const e = wallEnds(plan, w.wall)!;
      const off = r3(dist(e.a, w.pt));
      plan = { ...plan, openings: [...plan.openings, makeOpening(openingStyle("door")!, w.wall.id, off, fid("o"))] };
    }
    plans[levelKey(L)] = cleanup(plan);
  }
  const synced = syncRooms(rooms, plans, claims, lang);
  for (const [k, plan] of Object.entries(plans)) plans[k] = autoOpenings(plan, synced.rooms.filter((r) => levelKey(levelOfRoom(r)) === k), { entrance: k === Object.keys(plans).sort()[0] });
  return { rooms: synced.rooms, plans };
}

/**
 * A plan from rectangles read off a drawing (`px`/`pz` = top-left corner, metres).
 * Neighbouring rooms share walls; doors and windows are added the usual way.
 */
export function planFromRects(rooms: Room[], lang: "en" | "ar" = "en", opts: { freshItems?: boolean } = {}): { rooms: Room[]; plans: Plans } {
  const plans: Plans = {};
  const claims: Claim[] = [];
  const levels = [...new Set(rooms.map(levelOfRoom))].sort((a, b) => a - b);
  for (const L of levels) {
    let plan = EMPTY_PLAN;
    for (const r of rooms.filter((x) => levelOfRoom(x) === L)) {
      const x0 = r.px ?? 0, z0 = r.pz ?? 0;
      [plan] = addPolyline(plan, rectPts(x0, z0, x0 + r.width, z0 + r.length), true);
      claims.push({ level: L, at: { x: x0 + r.width / 2, z: z0 + r.length / 2 }, room: r });
    }
    plans[levelKey(L)] = cleanup(plan);
  }
  const synced = syncRooms(rooms, plans, claims, lang);
  let out = synced.rooms.map((r) => { const c = { ...r }; delete c.px; delete c.pz; return c; });
  for (const L of levels) plans[levelKey(L)] = autoOpenings(plans[levelKey(L)], out.filter((r) => levelOfRoom(r) === L), { entrance: L === levels[0], openLiving: true });
  if (opts.freshItems) out = out.map((r) => ({ ...r, items: fitItems(r, plans) }));
  return { rooms: out, plans };
}

/** Make sure every floor that has rooms has a plan (older saved homes, a room moved to a new floor). */
export function ensurePlans(rooms: Room[], plans: Plans | undefined, lang: "en" | "ar" = "en"): { rooms: Room[]; plans: Plans } {
  const have = plans ?? {};
  const missing = [...new Set(rooms.map(levelOfRoom))].filter((L) => !have[levelKey(L)]);
  if (!missing.length) return { rooms, plans: have };
  const part = planFromRooms(rooms.filter((r) => missing.includes(levelOfRoom(r))), lang);
  const ids = new Set(part.rooms.map((r) => r.id));
  return { rooms: [...rooms.filter((r) => !ids.has(r.id)), ...part.rooms], plans: { ...have, ...part.plans } };
}

/** Put rooms that are not on their floor's plan next to it (new rooms from forms, the assistant, duplicates). */
export function placeLoose(rooms: Room[], plans: Plans, lang: "en" | "ar" = "en"): { rooms: Room[]; plans: Plans; placed: string[] } {
  const next = { ...plans };
  const claims: Claim[] = [];
  const placed: string[] = [];
  const toLayout: Room[] = [];
  for (const r of rooms) {
    if (r.loop?.length) continue;
    const k = levelKey(levelOfRoom(r));
    const plan = next[k];
    if (!plan || !plan.nodes.length) { toLayout.push(r); continue; }
    const b = bbox(plan.nodes);
    const x0 = r2(b.x1), z0 = r2(b.z0);
    const w = r2(Math.max(1, r.width) + 0.12), l = r2(Math.max(1, r.length) + 0.12);
    let p = plan;
    [p] = addPolyline(p, rectPts(x0, z0, x0 + w, z0 + l), true);
    next[k] = p;
    claims.push({ level: levelOfRoom(r), at: { x: x0 + w / 2, z: z0 + l / 2 }, room: r });
    placed.push(r.id);
  }
  let out = rooms;
  if (claims.length) {
    const s = syncRooms(rooms, next, claims, lang);
    out = s.rooms;
    for (const k of new Set(claims.map((c) => levelKey(c.level)))) next[k] = autoOpenings(next[k], out.filter((r) => levelKey(levelOfRoom(r)) === k));
  }
  if (toLayout.length) {
    const e = ensurePlans(out, next, lang);
    return { rooms: e.rooms, plans: e.plans, placed: [...placed, ...toLayout.map((r) => r.id)] };
  }
  return { rooms: out, plans: next, placed };
}

/**
 * Remove a room from the plan: the wall it shares with its biggest neighbour
 * comes down so the space joins that room; a free-standing room's walls go.
 */
export function removeRoomFromPlan(rooms: Room[], plans: Plans, roomId: string, lang: "en" | "ar" = "en"): { rooms: Room[]; plans: Plans } {
  const room = rooms.find((r) => r.id === roomId);
  const rest = rooms.filter((r) => r.id !== roomId);
  if (!room?.loop) return { rooms: rest, plans };
  const k = levelKey(levelOfRoom(room));
  let plan = plans[k];
  if (!plan) return { rooms: rest, plans };
  const an = analyze(plan);
  const sides = wallRooms(plan, rooms, an);
  const mine = room.loop.map((id, i) => wallBetween(plan, id, room.loop![(i + 1) % room.loop!.length])).filter((w): w is NonNullable<typeof w> => !!w);
  const byNb = new Map<string, { len: number; walls: string[] }>();
  for (const w of mine) {
    const other = sides.get(w.id)?.find((x) => x && x.id !== roomId);
    if (!other) continue;
    const e = byNb.get(other.id) ?? { len: 0, walls: [] };
    e.len += wallLength(plan, w); e.walls.push(w.id);
    byNb.set(other.id, e);
  }
  const best = [...byNb.entries()].sort((a, b) => b[1].len - a[1].len)[0];
  if (best) for (const id of best[1].walls) plan = deleteWall(plan, id);
  else for (const w of mine) if (an.exterior.has(w.id)) plan = deleteWall(plan, w.id);
  const nextPlans = { ...plans, [k]: cleanup(plan) };
  const s = syncRooms(rest, { [k]: nextPlans[k] }, [], lang);
  return { rooms: s.rooms, plans: nextPlans };
}

/** All nodes on the straight wall line through these nodes (so a moved wall stays straight). */
function wallLine(plan: FloorPlan, start: string[], axis: "x" | "z") {
  const nodes = nodeMap(plan);
  const seen = new Set(start);
  const q = [...start];
  while (q.length) {
    const id = q.pop()!;
    for (const w of plan.walls) {
      if (!isActive(w) || (w.a !== id && w.b !== id)) continue;
      const o = w.a === id ? w.b : w.a;
      const A = nodes.get(id)!, B = nodes.get(o)!;
      const straight = axis === "x" ? Math.abs(A.x - B.x) < 0.01 : Math.abs(A.z - B.z) < 0.01;
      if (straight && !seen.has(o)) { seen.add(o); q.push(o); }
    }
  }
  return seen;
}

/**
 * Resize a rectangular room to a new net width/length by moving one of its
 * walls (an inside wall when possible, so the outside of the home stays put).
 * Returns null for rooms that are not plain rectangles, or when the change
 * would squeeze a neighbouring room below a usable size.
 */
export function resizeRoomOnPlan(rooms: Room[], plans: Plans, roomId: string, w: number, l: number, lang: "en" | "ar" = "en"): { rooms: Room[]; plans: Plans } | null {
  const room = rooms.find((r) => r.id === roomId);
  const k = room ? levelKey(levelOfRoom(room)) : "";
  const plan = plans[k];
  const s = room && roomShape(plan, room);
  if (!room || !plan || !s || !s.boxy) return null;
  const an = analyze(plan);
  const nodes = nodeMap(plan);
  const pts = room.loop!.map((id) => nodes.get(id)!);
  const b = bbox(pts);
  const edge = (side: "x0" | "x1" | "z0" | "z1") => room.loop!.filter((id) => { const p = nodes.get(id)!; return side[0] === "x" ? Math.abs(p.x - b[side]) < 0.01 : Math.abs(p.z - b[side]) < 0.01; });
  const outside = (ids: string[]) => ids.every((id, i) => { const w = wallBetween(plan, id, ids[(i + 1) % ids.length]); return !w || an.exterior.has(w.id); });
  const before = new Map(rooms.map((r) => [r.id, r]));
  // Try the inside wall first, then the outside one; never squeeze a neighbour below a usable size.
  const tryMove = (p: FloorPlan, useFar: boolean, axis: "x" | "z", d: number) => {
    const [far, near] = axis === "x" ? [edge("x1"), edge("x0")] : [edge("z1"), edge("z0")];
    return moveNodes(p, wallLine(p, useFar ? far : near, axis), axis === "x" ? (useFar ? d : -d) : 0, axis === "z" ? (useFar ? d : -d) : 0);
  };
  const ok = (rs: Room[]) => rs.every((r) => {
    if (r.id === roomId) return true;
    const o = before.get(r.id);
    if (!o) return true;
    return (r.width >= Math.min(o.width, Math.max(0.9, o.width * 0.75)) - 0.01) && (r.length >= Math.min(o.length, Math.max(0.9, o.length * 0.75)) - 0.01);
  });
  const attempt = (xFar: boolean, zFar: boolean) => {
    let p = plan;
    let cur = { w: s.w, l: s.l };
    let sync: SyncResult | null = null;
    // Wall thicknesses can change as walls move (inside ↔ outside), so correct the remainder once or twice.
    for (let pass = 0; pass < 3; pass++) {
      const dw = r3(w - cur.w), dl = r3(l - cur.l);
      if (sync && Math.abs(dw) <= 0.004 && Math.abs(dl) <= 0.004) break;
      if (Math.abs(dw) > 0.004) p = tryMove(p, xFar, "x", dw);
      if (Math.abs(dl) > 0.004) p = tryMove(p, zFar, "z", dl);
      p = cleanup(p);
      sync = syncRooms(rooms, { [k]: p }, [], lang);
      const me = sync.rooms.find((r) => r.id === roomId);
      if (!me) return null;
      cur = { w: me.width, l: me.length };
    }
    return sync && ok(sync.rooms) ? { rooms: sync.rooms, plans: { ...plans, [k]: p } } : null;
  };
  const xFar = !outside(edge("x1")) || outside(edge("x0")), zFar = !outside(edge("z1")) || outside(edge("z0"));
  return attempt(xFar, zFar) ?? attempt(!xFar, zFar) ?? attempt(xFar, !zFar) ?? attempt(!xFar, !zFar);
}

// ---------------- Doors for walking ----------------

export interface PlanDoor { wall: string; a: string | null; b: string | null; c: Pt; dir: Pt; w: number; level: number; open: boolean }

/** Every passage between rooms on a floor (doors, archways and open-plan boundaries). */
export function planDoors(plan: FloorPlan, rooms: Room[], level: number): PlanDoor[] {
  const an = analyze(plan);
  const sides = wallRooms(plan, rooms, an);
  const nodes = nodeMap(plan);
  const out: PlanDoor[] = [];
  for (const o of plan.openings) {
    if (o.kind !== "door") continue;
    const sp = openingSpan(plan, o, nodes);
    const s = sides.get(o.wall);
    if (!sp || !s) continue;
    out.push({ wall: o.wall, a: s[0]?.id ?? null, b: s[1]?.id ?? null, c: sp.c, dir: sp.d, w: o.w, level, open: false });
  }
  for (const w of plan.walls) {
    if (!w.virtual || !isActive(w)) continue;
    const e = wallEnds(plan, w, nodes);
    const s = sides.get(w.id);
    if (!e || !s) continue;
    out.push({ wall: w.id, a: s[0]?.id ?? null, b: s[1]?.id ?? null, c: { x: (e.a.x + e.b.x) / 2, z: (e.a.z + e.b.z) / 2 }, dir: norm(sub(e.b, e.a)), w: dist(e.a, e.b), level, open: true });
  }
  return out;
}

/** The room at a plan point on a floor. */
export function roomAtPoint(plan: FloorPlan | undefined, rooms: Room[], p: Pt) {
  if (!plan) return null;
  const nodes = nodeMap(plan);
  for (const r of rooms) {
    if (!r.loop?.length || r.loop.some((id) => !nodes.has(id))) continue;
    if (pointInPoly(p, r.loop.map((id) => nodes.get(id)!))) return r;
  }
  return null;
}

/** How many of each kind of space a list of rooms has (for template cards). */
export function roomBreakdown(rooms: Pick<Room, "type">[]) {
  const n = (t: RoomType) => rooms.filter((r) => r.type === t).length;
  return { bedrooms: n("bedroom"), bathrooms: n("bathroom"), reception: n("living"), dining: n("dining"), kitchen: n("kitchen"), total: rooms.filter((r) => !OUTSIDE.has(r.type) && !CORE.has(r.type)).length };
}
