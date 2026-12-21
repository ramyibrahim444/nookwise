// Where a walker can stand on a floor, and how to get from A to B: a fine grid
// over the plan that marks walls, columns and furniture as blocked (with room
// for the body), leaves doorways open, and finds smooth routes with A*. Used by
// the walk-through and its recorded video so the camera never passes through
// walls or furniture.
import type { Room } from "@/lib/nook-data";
import { footprint, itemDims } from "@/lib/nook-catalog";
import { analyze, bbox, dist, isActive, nodeMap, openingSpan, pointInPoly, projectOnSeg, wallThickness, type FloorPlan, type Pt } from "@/lib/fp-model";
import { roomShape } from "@/lib/fp-rooms";

export interface NavGrid {
  x0: number; z0: number; cols: number; rows: number; cell: number;
  /** 1 = a walker can stand here. */
  free: Uint8Array;
  /** Distance (cells) to the nearest blocked cell. */
  clear: Float32Array;
  /** Index into `rooms` of the room under each cell, -1 outside. */
  room: Int16Array;
  rooms: string[];
}

/** Body radius kept clear of walls and furniture. */
const BODY = 0.24;
/** Items that never block the way (rugs, lights, things on walls or ceilings). */
const WALK_OVER = new Set(["rug", "lawn", "pendant", "spotLights", "ac", "wallArt", "mirror", "hood", "wallCabinets", "towelRail", "curtains", "gardenLights", "tv"]);

export function buildNav(plan: FloorPlan, rooms: Room[], cell = 0.1): NavGrid | null {
  if (!plan.nodes.length) return null;
  const b = bbox(plan.nodes);
  const x0 = b.x0 - 0.5, z0 = b.z0 - 0.5;
  const cols = Math.max(1, Math.ceil((b.w + 1) / cell)), rows = Math.max(1, Math.ceil((b.l + 1) / cell));
  if (cols * rows > 900_000) return null;
  const an = analyze(plan);
  const nodes = nodeMap(plan);
  const owned = rooms.filter((r) => r.loop?.length && r.loop.every((id) => nodes.has(id)));
  const polys = owned.map((r) => r.loop!.map((id) => nodes.get(id)!));
  const walls = plan.walls.filter((w) => isActive(w) && !w.virtual).flatMap((w) => {
    const A = nodes.get(w.a), B = nodes.get(w.b);
    if (!A || !B) return [];
    const doors = plan.openings.filter((o) => o.wall === w.id && o.kind === "door").flatMap((o) => {
      const sp = openingSpan(plan, o, nodes);
      return sp ? [{ a: sp.off - o.w / 2 + 0.08, b: sp.off + o.w / 2 - 0.08 }] : [];
    });
    return [{ A, B, t: wallThickness(w, an), L: dist(A, B), doors }];
  });
  const items = owned.flatMap((r) => {
    const s = roomShape(plan, r);
    if (!s) return [];
    return r.items.flatMap((it) => {
      const d = itemDims(it);
      if (!d || WALK_OVER.has(it.kind) || d.lo > 1.0 || d.lo + d.h < 0.14) return [];
      const a = (it.rot * Math.PI) / 180;
      return [{ x: s.origin.x + it.x, z: s.origin.z + it.z, cs: Math.cos(a), sn: Math.sin(a), hw: d.w / 2 + BODY - 0.04, hd: d.d / 2 + BODY - 0.04, r: Math.hypot(footprint(d, it.rot).fw, footprint(d, it.rot).fd) / 2 + BODY }];
    });
  });
  const free = new Uint8Array(cols * rows), room = new Int16Array(cols * rows).fill(-1);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p = { x: x0 + (i + 0.5) * cell, z: z0 + (j + 0.5) * cell };
      const k = polys.findIndex((poly) => pointInPoly(p, poly));
      if (k < 0) continue;
      room[j * cols + i] = k;
      let ok = true;
      for (const w of walls) {
        const pr = projectOnSeg(p, w.A, w.B);
        if (pr.d >= w.t / 2 + BODY) continue;
        const u = pr.t * w.L;
        if (w.doors.some((d) => u > d.a && u < d.b)) continue;
        ok = false;
        break;
      }
      if (ok) for (const c of plan.columns) if (Math.hypot(p.x - c.x, p.z - c.z) < Math.max(c.w, c.d) / 2 + BODY) { ok = false; break; }
      if (ok) for (const it of items) {
        const dx = p.x - it.x, dz = p.z - it.z;
        if (dx * dx + dz * dz > it.r * it.r) continue;
        // Into the item's own axes (same rotation convention as the 3D view).
        const u = dx * it.cs - dz * it.sn, v = dx * it.sn + dz * it.cs;
        if (Math.abs(u) < it.hw && Math.abs(v) < it.hd) { ok = false; break; }
      }
      if (ok) free[j * cols + i] = 1;
    }
  }
  // Clearance by breadth-first distance from blocked cells.
  const clear = new Float32Array(cols * rows).fill(1e9);
  const q: number[] = [];
  for (let k = 0; k < free.length; k++) if (!free[k]) { clear[k] = 0; q.push(k); }
  for (let h = 0; h < q.length; h++) {
    const k = q[h], i = k % cols, j = (k - i) / cols;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const n = nj * cols + ni;
      if (clear[n] > clear[k] + 1) { clear[n] = clear[k] + 1; q.push(n); }
    }
  }
  return { x0, z0, cols, rows, cell, free, clear, room, rooms: owned.map((r) => r.id) };
}

const cellOf = (g: NavGrid, p: Pt) => ({ i: Math.floor((p.x - g.x0) / g.cell), j: Math.floor((p.z - g.z0) / g.cell) });
const centre = (g: NavGrid, i: number, j: number): Pt => ({ x: g.x0 + (i + 0.5) * g.cell, z: g.z0 + (j + 0.5) * g.cell });

export function navFree(g: NavGrid | null | undefined, p: Pt) {
  if (!g) return true;
  const { i, j } = cellOf(g, p);
  return i >= 0 && j >= 0 && i < g.cols && j < g.rows && g.free[j * g.cols + i] === 1;
}

export function navRoomAt(g: NavGrid | null | undefined, p: Pt) {
  if (!g) return null;
  const { i, j } = cellOf(g, p);
  if (i < 0 || j < 0 || i >= g.cols || j >= g.rows) return null;
  const k = g.room[j * g.cols + i];
  return k >= 0 ? g.rooms[k] : null;
}

/** The nearest standing spot to p (searching outwards). */
export function nearestFree(g: NavGrid, p: Pt, maxR = 40): Pt | null {
  const { i, j } = cellOf(g, p);
  for (let r = 0; r <= maxR; r++) {
    let best: { k: number; d: number } | null = null;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= g.cols || nj >= g.rows) continue;
      const k = nj * g.cols + ni;
      if (!g.free[k]) continue;
      const d = di * di + dj * dj;
      if (!best || d < best.d) best = { k, d };
    }
    if (best) return centre(g, best.k % g.cols, Math.floor(best.k / g.cols));
  }
  return null;
}

/** The most open standing spot in a room (where the camera looks around). */
export function viewpoint(g: NavGrid, roomId: string): Pt | null {
  const idx = g.rooms.indexOf(roomId);
  if (idx < 0) return null;
  let best = -1, bestV = -1, sx = 0, sz = 0, n = 0;
  for (let k = 0; k < g.room.length; k++) if (g.room[k] === idx) { const i = k % g.cols; sx += i; sz += (k - i) / g.cols; n++; }
  if (!n) return null;
  const ci = sx / n, cj = sz / n;
  for (let k = 0; k < g.room.length; k++) {
    if (g.room[k] !== idx || !g.free[k]) continue;
    const i = k % g.cols, j = (k - i) / g.cols;
    const v = Math.min(g.clear[k], 12) - Math.hypot(i - ci, j - cj) * 0.08;
    if (v > bestV) { bestV = v; best = k; }
  }
  return best >= 0 ? centre(g, best % g.cols, Math.floor(best / g.cols)) : null;
}

/** Whether a sight line stays inside one room (walls block the view; furniture does not). */
function seeThrough(g: NavGrid, a: Pt, b: Pt, idx: number) {
  const n = Math.ceil(dist(a, b) / (g.cell * 0.5));
  for (let s = 1; s < n; s++) {
    const { i, j } = cellOf(g, { x: a.x + ((b.x - a.x) * s) / n, z: a.z + ((b.z - a.z) * s) / n });
    if (i < 0 || j < 0 || i >= g.cols || j >= g.rows || g.room[j * g.cols + i] !== idx) return false;
  }
  return true;
}

/**
 * Where to stand for the first look at a room, as an interior photo would be
 * taken: from an open spot near a corner, looking across the room to its middle,
 * so two walls, the floor and the furniture are all in view. yaw follows the
 * walker's convention (looking along −sin(yaw), −cos(yaw)).
 */
export function cornerView(g: NavGrid, roomId: string, near?: Pt): { p: Pt; yaw: number } | null {
  const idx = g.rooms.indexOf(roomId);
  if (idx < 0) return null;
  let sx = 0, sz = 0, n = 0;
  for (let k = 0; k < g.room.length; k++) if (g.room[k] === idx) { const i = k % g.cols; sx += i; sz += (k - i) / g.cols; n++; }
  if (!n) return null;
  const c = { x: g.x0 + (sx / n + 0.5) * g.cell, z: g.z0 + (sz / n + 0.5) * g.cell };
  let best: Pt | null = null, bestV = -Infinity;
  for (let k = 0; k < g.room.length; k++) {
    if (g.room[k] !== idx || !g.free[k] || g.clear[k] < 2) continue;
    const i = k % g.cols, j = (k - i) / g.cols;
    const p = centre(g, i, j);
    const d = dist(p, c);
    if (d < 0.4) continue;
    // Arriving from somewhere: prefer the corner on that side, just inside the door.
    const v = d + Math.min(g.clear[k], 6) * g.cell * 0.6 - (near ? dist(p, near) * 0.45 : 0);
    if (v > bestV && seeThrough(g, p, c, idx)) { bestV = v; best = p; }
  }
  if (!best) {
    const p = viewpoint(g, roomId);
    return p ? { p, yaw: Math.PI } : null;
  }
  return { p: best, yaw: Math.atan2(-(c.x - best.x), -(c.z - best.z)) };
}

function lineFree(g: NavGrid, a: Pt, b: Pt) {
  const n = Math.ceil(dist(a, b) / (g.cell * 0.5));
  for (let s = 1; s < n; s++) if (!navFree(g, { x: a.x + ((b.x - a.x) * s) / n, z: a.z + ((b.z - a.z) * s) / n })) return false;
  return true;
}

/** A smooth route through free space (A* on the grid, then shortcuts where the line is clear). */
export function navPath(g: NavGrid, from: Pt, to: Pt): Pt[] | null {
  const s = navFree(g, from) ? from : nearestFree(g, from, 8);
  const t = navFree(g, to) ? to : nearestFree(g, to, 25);
  if (!s || !t) return null;
  if (lineFree(g, s, t)) return [t];
  const a = cellOf(g, s), b = cellOf(g, t);
  const start = a.j * g.cols + a.i, goal = b.j * g.cols + b.i;
  const N = g.cols * g.rows;
  const gs = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1);
  const open: number[] = [start];
  const fs = new Float32Array(N).fill(Infinity);
  const h = (k: number) => { const i = k % g.cols, j = (k - i) / g.cols; return Math.hypot(i - b.i, j - b.j); };
  gs[start] = 0; fs[start] = h(start);
  const closed = new Uint8Array(N);
  let guard = 0;
  while (open.length && guard++ < 400000) {
    // Small open lists: a linear scan is fine here.
    let bi = 0;
    for (let x = 1; x < open.length; x++) if (fs[open[x]] < fs[open[bi]]) bi = x;
    const k = open[bi];
    open[bi] = open[open.length - 1]; open.pop();
    if (k === goal) break;
    if (closed[k]) continue;
    closed[k] = 1;
    const i = k % g.cols, j = (k - i) / g.cols;
    for (const [di, dj, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]] as const) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= g.cols || nj >= g.rows) continue;
      const n = nj * g.cols + ni;
      if (!g.free[n] || closed[n]) continue;
      if (di && dj && (!g.free[j * g.cols + ni] || !g.free[nj * g.cols + i])) continue;
      // Prefer the middle of corridors and doorways.
      const cost = gs[k] + c + 1.5 / (1 + g.clear[n]);
      if (cost < gs[n]) { gs[n] = cost; came[n] = k; fs[n] = cost + h(n); open.push(n); }
    }
  }
  if (came[goal] < 0 && goal !== start) return null;
  const cells: number[] = [];
  for (let k = goal; k !== start && k >= 0; k = came[k]) cells.push(k);
  cells.reverse();
  const pts = cells.map((k) => centre(g, k % g.cols, Math.floor(k / g.cols)));
  pts[pts.length - 1] = t;
  // Shortcut to the farthest point still in plain view.
  const out: Pt[] = [];
  let cur = s;
  let idx = 0;
  while (idx < pts.length) {
    let far = idx;
    for (let x = pts.length - 1; x > idx; x--) if (lineFree(g, cur, pts[x])) { far = x; break; }
    out.push(pts[far]);
    cur = pts[far];
    idx = far + 1;
  }
  return out;
}
