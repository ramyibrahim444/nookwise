// 2D helpers for the plan editor: wall outlines with mitred corners, snapping
// (corners, walls, grid, right and 45° angles, alignment guides), and turning
// a freehand sketch into straight walls.
import { add, analyze, dist, dot, isActive, leftN, lineIntersect, mul, nearestNode, nearestWall, nodeMap, norm, sub, wallThickness, type FloorPlan, type FPWall, type Pt } from "@/lib/fp-model";

export interface WallOutline { wall: FPWall; A: Pt; B: Pt; d: Pt; n: Pt; t: number; pts: Pt[]; len: number }

/** Every wall as a filled outline with mitred corners (same joins as the 3D view). */
export function wallOutlines(plan: FloorPlan, phase: "after" | "before" | "all" = "all"): WallOutline[] {
  const an = analyze(plan, phase === "before" ? "before" : "after");
  const anBefore = analyze(plan, "before");
  const nodes = nodeMap(plan);
  const walls = plan.walls.filter((w) => (phase === "all" ? true : isActive(w, phase)) && nodes.has(w.a) && nodes.has(w.b));
  const half = (w: FPWall) => (w.virtual ? 0.02 : wallThickness(w, w.state === "demolish" ? anBefore : an) / 2);
  const inc = new Map<string, { w: FPWall; u: Pt; h: number; ang: number }[]>();
  for (const w of walls) {
    if (w.virtual) continue;
    const A = nodes.get(w.a)!, B = nodes.get(w.b)!;
    if (dist(A, B) < 0.01) continue;
    const d = norm(sub(B, A));
    for (const [id, u] of [[w.a, d], [w.b, mul(d, -1)]] as const) {
      const list = inc.get(id) ?? [];
      list.push({ w, u, h: half(w), ang: Math.atan2(u.z, u.x) });
      inc.set(id, list);
    }
  }
  for (const list of inc.values()) list.sort((a, b) => a.ang - b.ang);
  const corner = (nodeId: string, w: FPWall, u: Pt, h: number) => {
    const N = nodes.get(nodeId)!;
    const L0 = add(N, mul(leftN(u), h)), R0 = add(N, mul(leftN(u), -h));
    const list = inc.get(nodeId) ?? [];
    const i = list.findIndex((x) => x.w === w);
    if (i < 0 || list.length < 2) return { L: L0, R: R0 };
    const next = list[(i + 1) % list.length], prev = list[(i - 1 + list.length) % list.length];
    const far = (p: Pt | null) => !p || dist(p, N) > 4 * Math.max(h, next.h, prev.h) + 0.3;
    const L = lineIntersect(L0, u, add(N, mul(leftN(next.u), -next.h)), next.u);
    const R = lineIntersect(R0, u, add(N, mul(leftN(prev.u), prev.h)), prev.u);
    return { L: far(L) ? L0 : L!, R: far(R) ? R0 : R! };
  };
  const out = walls.flatMap((w) => {
    const A = nodes.get(w.a)!, B = nodes.get(w.b)!;
    const len = dist(A, B);
    if (len < 0.01) return [];
    const d = norm(sub(B, A)), n = leftN(d), h = half(w);
    const ca = w.virtual ? { L: add(A, mul(n, h)), R: add(A, mul(n, -h)) } : corner(w.a, w, d, h);
    const cb = w.virtual ? { L: add(B, mul(n, -h)), R: add(B, mul(n, h)) } : corner(w.b, w, mul(d, -1), h);
    return [{ wall: w, A, B, d, n, t: h * 2, len, pts: [ca.R, cb.L, cb.R, ca.L] }];
  });
  return out;
}

/** Where three or more walls meet, the small polygon between their mitred ends (filled so joints look solid). */
export function wallHubs(plan: FloorPlan, phase: "after" | "before" = "after"): Pt[][] {
  const nodes = nodeMap(plan);
  const byNode = new Map<string, FPWall[]>();
  for (const w of plan.walls) {
    if (!isActive(w, phase) || w.virtual) continue;
    for (const id of [w.a, w.b]) byNode.set(id, [...(byNode.get(id) ?? []), w]);
  }
  const outlines = new Map(wallOutlines(plan, phase).map((o) => [o.wall.id, o]));
  const hubs: Pt[][] = [];
  for (const [id, ws] of byNode) {
    if (ws.length < 3) continue;
    const N = nodes.get(id);
    if (!N) continue;
    // The two outline corners of each wall at this node.
    const pts = ws.flatMap((w) => {
      const o = outlines.get(w.id);
      if (!o) return [];
      return w.a === id ? [o.pts[0], o.pts[3]] : [o.pts[1], o.pts[2]];
    });
    pts.sort((a, b) => Math.atan2(a.z - N.z, a.x - N.x) - Math.atan2(b.z - N.z, b.x - N.x));
    hubs.push(pts);
  }
  return hubs;
}

export interface Snap { p: Pt; kind: "node" | "wall" | "angle" | "grid" | "free"; nodeId?: string; wallId?: string; guideX?: number; guideZ?: number }

/**
 * Snap a pointer position: to a corner, onto a wall, to right/45° angles from
 * the previous point, to the alignment of other corners, then to the grid.
 */
export function snapPoint(plan: FloorPlan, p: Pt, o: { tol: number; grid?: number; from?: Pt | null; angle?: boolean; skip?: Set<string>; walls?: boolean }): Snap {
  const n = nearestNode(plan, p, o.tol, o.skip);
  if (n) return { p: { x: n.x, z: n.z }, kind: "node", nodeId: n.id };
  let q = { ...p };
  let kind: Snap["kind"] = "free";
  // Angles from the previous point (0/45/90…), keeping the distance.
  if (o.from && o.angle !== false) {
    const v = sub(p, o.from), L = Math.hypot(v.x, v.z);
    if (L > 0.05) {
      const a = Math.atan2(v.z, v.x), step = Math.PI / 4;
      const snapA = Math.round(a / step) * step;
      if (Math.abs(a - snapA) < (7 * Math.PI) / 180) {
        const L2 = o.grid ? Math.max(o.grid, Math.round(L / o.grid) * o.grid) : L;
        q = { x: o.from.x + Math.cos(snapA) * L2, z: o.from.z + Math.sin(snapA) * L2 };
        kind = "angle";
      }
    }
  }
  // Alignment with other corners.
  let guideX: number | undefined, guideZ: number | undefined;
  let bx = o.tol, bz = o.tol;
  for (const m of plan.nodes) {
    if (o.skip?.has(m.id)) continue;
    if (Math.abs(m.x - q.x) < bx) { bx = Math.abs(m.x - q.x); guideX = m.x; }
    if (Math.abs(m.z - q.z) < bz) { bz = Math.abs(m.z - q.z); guideZ = m.z; }
  }
  if (kind !== "angle") {
    if (guideX !== undefined) q.x = guideX;
    if (guideZ !== undefined) q.z = guideZ;
  }
  if (o.walls !== false) {
    const w = nearestWall(plan, q, o.tol, (x) => !o.skip?.has(x.a) && !o.skip?.has(x.b));
    if (w && kind !== "angle") return { p: w.pt, kind: "wall", wallId: w.wall.id, guideX, guideZ };
  }
  if (kind === "free" && o.grid && guideX === undefined && guideZ === undefined) {
    q = { x: Math.round(q.x / o.grid) * o.grid, z: Math.round(q.z / o.grid) * o.grid };
    kind = "grid";
  }
  return { p: { x: Math.round(q.x * 1000) / 1000, z: Math.round(q.z * 1000) / 1000 }, kind, guideX, guideZ };
}

/** Ramer–Douglas–Peucker simplification. */
export function rdp(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1];
  let idx = -1, max = 0;
  const ab = sub(b, a), L = Math.hypot(ab.x, ab.z) || 1;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((pts[i].x - a.x) * ab.z - (pts[i].z - a.z) * ab.x) / L;
    if (d > max) { max = d; idx = i; }
  }
  if (max <= eps) return [a, b];
  return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)];
}

/**
 * Turn a freehand stroke into straight walls: simplify, square up directions
 * close to 0/45/90°, round lengths to 5 cm, and close the shape when it ends
 * near where it started.
 */
export function straighten(stroke: Pt[], eps = 0.25): { pts: Pt[]; closed: boolean } {
  if (stroke.length < 2) return { pts: stroke, closed: false };
  let pts = rdp(stroke, eps);
  const closed = pts.length > 3 && dist(pts[0], pts[pts.length - 1]) < Math.max(0.6, eps * 2.5);
  if (closed) pts = pts.slice(0, -1);
  const out: Pt[] = [{ x: Math.round(pts[0].x * 20) / 20, z: Math.round(pts[0].z * 20) / 20 }];
  for (let i = 1; i < pts.length; i++) {
    const v = sub(pts[i], pts[i - 1]);
    const L = Math.round(Math.hypot(v.x, v.z) * 20) / 20;
    if (L < 0.1) continue;
    let a = Math.atan2(v.z, v.x);
    const step = Math.PI / 4, snapA = Math.round(a / step) * step;
    if (Math.abs(a - snapA) < (14 * Math.PI) / 180) a = snapA;
    const prev = out[out.length - 1];
    out.push({ x: Math.round((prev.x + Math.cos(a) * L) * 1000) / 1000, z: Math.round((prev.z + Math.sin(a) * L) * 1000) / 1000 });
  }
  if (closed && out.length >= 3) {
    // Close squarely: if the last side is nearly axis-aligned with the start, line it up.
    const last = out[out.length - 1], first = out[0];
    if (Math.abs(last.x - first.x) < 0.3) last.x = first.x;
    if (Math.abs(last.z - first.z) < 0.3) last.z = first.z;
  }
  return { pts: out, closed: closed && out.length >= 3 };
}

/** Grid lines covering a view (metres), minor every `step`, major every metre. */
export function gridLines(x0: number, z0: number, x1: number, z1: number, step: number) {
  const out: { x1: number; z1: number; x2: number; z2: number; major: boolean }[] = [];
  const s = Math.max(step, 0.05);
  const n = (x1 - x0) / s + (z1 - z0) / s;
  if (n > 1600) return out;
  for (let x = Math.floor(x0 / s) * s; x <= x1; x += s) out.push({ x1: x, z1: z0, x2: x, z2: z1, major: Math.abs(x - Math.round(x)) < 1e-6 });
  for (let z = Math.floor(z0 / s) * s; z <= z1; z += s) out.push({ x1: x0, z1: z, x2: x1, z2: z, major: Math.abs(z - Math.round(z)) < 1e-6 });
  return out;
}

/** Signed side of a point relative to a wall (1 = the wall's left, -1 = right). */
export const sideOfWall = (A: Pt, B: Pt, p: Pt) => (dot(sub(p, A), leftN(norm(sub(B, A)))) >= 0 ? 1 : -1);
