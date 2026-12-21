// The floor plan of one floor: corner points (nodes) joined by straight walls,
// door and window openings on walls, and structural columns. Rooms are the
// closed areas the walls enclose (see fp-rooms). Plan coordinates are metres:
// x runs left→right and z runs from the back (top of the plan) to the front.
// Every edit below is pure: it returns a new plan.

export interface Pt { x: number; z: number }
export interface FPNode extends Pt { id: string }

/** keep: existing wall · demolish: to be removed (هدم) · new: to be built (بناء). */
export type WallState = "keep" | "demolish" | "new";

export interface FPWall {
  id: string; a: string; b: string;
  /** Thickness in metres; unset = automatic (25 cm outside walls, 12 cm inside). */
  t?: number;
  /** Height override in metres; unset = the rooms' height. */
  h?: number;
  state?: WallState;
  /** Concrete / shear wall: cannot be demolished. */
  structural?: boolean;
  /** A room boundary without a physical wall (open-plan kitchen, hall). */
  virtual?: boolean;
}

export type OpeningKind = "door" | "window";

export interface FPOpening {
  id: string; wall: string;
  /** Distance from the wall's first node (a) to the opening centre, metres. */
  off: number;
  kind: OpeningKind;
  /** Shape from the opening library (see OPENING_STYLES). */
  style: string;
  w: number; h: number; sill: number;
  /** Windows: fixed (مقفول) or opening; how it opens: sliding (جرار) or hinged (مفصلي). */
  fixed?: boolean;
  op?: "sliding" | "hinged";
  /** Frame/profile type (نوع القطاع) or door type, priced in the estimate. */
  profile?: string;
  /** Hinged doors: hinge at the wall's a or b end, opening to the wall's left (1) or right (-1) side. */
  hinge?: "a" | "b";
  swing?: 1 | -1;
  /** "new": cut into an existing wall during the building-changes stage. */
  state?: "keep" | "new";
}

export interface FPColumn { id: string; shape: "rect" | "round"; x: number; z: number; w: number; d: number; rot: number }

/** A photo or drawing traced under the plan; `mpp` is metres per image pixel. */
export interface TraceImage { src: string; x: number; z: number; mpp: number; opacity: number; pw: number; ph: number }

export interface FloorPlan {
  nodes: FPNode[]; walls: FPWall[]; openings: FPOpening[]; columns: FPColumn[];
  trace?: TraceImage;
  /** A sample (تجريبي) plan from a template, not yet confirmed by the owner. */
  sample?: boolean;
}

/** Floor plans by floor number ("0" ground … "3" roof level). */
export type Plans = Record<string, FloorPlan>;

export const EMPTY_PLAN: FloorPlan = { nodes: [], walls: [], openings: [], columns: [] };
export const EXT_T = 0.25;
export const INT_T = 0.12;
export const TOL = 0.02;
const EPS = 1e-9;

let seq = 0;
export const fid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// ---------------- Vector helpers ----------------

export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, z: a.z - b.z });
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, z: a.z + b.z });
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, z: a.z * k });
export const dot = (a: Pt, b: Pt) => a.x * b.x + a.z * b.z;
export const cross = (a: Pt, b: Pt) => a.x * b.z - a.z * b.x;
export const len = (a: Pt) => Math.hypot(a.x, a.z);
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
export const norm = (a: Pt): Pt => { const l = len(a) || 1; return { x: a.x / l, z: a.z / l }; };
/** Left normal in the maths sense (x right, z up): interior side of a counter-clockwise loop. */
export const leftN = (d: Pt): Pt => ({ x: -d.z, z: d.x });
export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Closest point on segment ab to p: parameter t (0..1), the point and the distance. */
export function projectOnSeg(p: Pt, a: Pt, b: Pt) {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  const t = l2 < EPS ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  const pt = lerp(a, b, t);
  return { t, pt, d: dist(p, pt) };
}

/** Proper intersection of segments p1p2 and p3p4 (parameters along each). */
export function segIntersect(p1: Pt, p2: Pt, p3: Pt, p4: Pt) {
  const r = sub(p2, p1), s = sub(p4, p3);
  const den = cross(r, s);
  if (Math.abs(den) < EPS) return null;
  const qp = sub(p3, p1);
  const t = cross(qp, s) / den, u = cross(qp, r) / den;
  if (t < -EPS || t > 1 + EPS || u < -EPS || u > 1 + EPS) return null;
  return { t, u, pt: lerp(p1, p2, t) };
}

/** Intersection of two infinite lines (point + direction), or null when parallel. */
export function lineIntersect(p: Pt, d: Pt, q: Pt, e: Pt): Pt | null {
  const den = cross(d, e);
  if (Math.abs(den) < 1e-6) return null;
  const t = cross(sub(q, p), e) / den;
  return add(p, mul(d, t));
}

/** Signed area (positive = counter-clockwise in the maths sense). */
export function polyArea(pts: Pt[]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.z - q.x * p.z; }
  return a / 2;
}

export function polyPerimeter(pts: Pt[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) s += dist(pts[i], pts[(i + 1) % pts.length]);
  return s;
}

export function pointInPoly(p: Pt, pts: Pt[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z + EPS) + a.x) inside = !inside;
  }
  return inside;
}

export function distToPolyEdges(p: Pt, pts: Pt[]) {
  let d = Infinity;
  for (let i = 0; i < pts.length; i++) d = Math.min(d, projectOnSeg(p, pts[i], pts[(i + 1) % pts.length]).d);
  return d;
}

export function bbox(pts: Pt[]) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); z1 = Math.max(z1, p.z); }
  return { x0, z0, x1, z1, w: x1 - x0, l: z1 - z0, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
}

/** A point well inside a polygon (for labels and walking targets): the sampled point farthest from the edges. */
export function innerPoint(pts: Pt[]): Pt {
  if (pts.length < 3) return pts[0] ?? { x: 0, z: 0 };
  const b = bbox(pts);
  const c = { x: b.cx, z: b.cz };
  let best = pointInPoly(c, pts) ? c : pts[0], bestD = pointInPoly(c, pts) ? distToPolyEdges(c, pts) : -1;
  const n = 14;
  for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) {
    const p = { x: b.x0 + (b.w * i) / n, z: b.z0 + (b.l * j) / n };
    if (!pointInPoly(p, pts)) continue;
    const d = distToPolyEdges(p, pts);
    if (d > bestD + 0.05) { bestD = d; best = p; }
  }
  return best;
}

/**
 * Offset every edge of a counter-clockwise polygon inwards by its own amount and
 * join the offset lines (mitred corners). Used for the net (inner) room outline.
 */
export function insetPolygon(pts: Pt[], offs: number[]): Pt[] {
  const n = pts.length;
  if (n < 3) return pts;
  const lines = pts.map((p, i) => {
    const d = norm(sub(pts[(i + 1) % n], p));
    return { p: add(p, mul(leftN(d), offs[i] ?? 0)), d };
  });
  return pts.map((p, i) => {
    const prev = lines[(i - 1 + n) % n], cur = lines[i];
    const hit = Math.abs(cross(prev.d, cur.d)) > 0.02 ? lineIntersect(prev.p, prev.d, cur.p, cur.d) : null;
    if (hit && dist(hit, p) < 2) return hit;
    // Straight (or nearly) joint: average the two offset points.
    const a = add(p, mul(leftN(prev.d), offs[(i - 1 + n) % n] ?? 0)), b = add(p, mul(leftN(cur.d), offs[i] ?? 0));
    return lerp(a, b, 0.5);
  });
}

// ---------------- Plan lookups ----------------

export const nodeMap = (plan: FloorPlan) => new Map(plan.nodes.map((n) => [n.id, n]));
export function wallEnds(plan: FloorPlan, w: FPWall, nodes = nodeMap(plan)) {
  const a = nodes.get(w.a), b = nodes.get(w.b);
  return a && b ? { a, b } : null;
}
export function wallLength(plan: FloorPlan, w: FPWall, nodes = nodeMap(plan)) {
  const e = wallEnds(plan, w, nodes);
  return e ? dist(e.a, e.b) : 0;
}
/** Walls standing in the final layout ("after") or before the building changes ("before"). */
export const isActive = (w: FPWall, phase: "after" | "before" = "after") =>
  phase === "after" ? w.state !== "demolish" : w.state !== "new";

export function nearestNode(plan: FloorPlan, p: Pt, tol: number, skip?: Set<string>) {
  let best: FPNode | null = null, bd = tol;
  for (const n of plan.nodes) {
    if (skip?.has(n.id)) continue;
    const d = dist(n, p);
    if (d <= bd) { bd = d; best = n; }
  }
  return best;
}

export function nearestWall(plan: FloorPlan, p: Pt, tol: number, filter?: (w: FPWall) => boolean) {
  const nodes = nodeMap(plan);
  let best: { wall: FPWall; t: number; pt: Pt; d: number } | null = null;
  for (const w of plan.walls) {
    if (filter && !filter(w)) continue;
    const e = wallEnds(plan, w, nodes);
    if (!e) continue;
    const pr = projectOnSeg(p, e.a, e.b);
    if (pr.d <= tol && (!best || pr.d < best.d)) best = { wall: w, ...pr };
  }
  return best;
}

// ---------------- Edits ----------------

const sameEnds = (w: FPWall, a: string, b: string) => (w.a === a && w.b === b) || (w.a === b && w.b === a);

/** Split a wall at the point nearest p. Returns the node there (an end node when p is at an end). */
export function splitWall(plan: FloorPlan, wallId: string, p: Pt): [FloorPlan, string] {
  const w = plan.walls.find((x) => x.id === wallId);
  const e = w && wallEnds(plan, w);
  if (!w || !e) return [plan, ""];
  const pr = projectOnSeg(p, e.a, e.b);
  const L = dist(e.a, e.b);
  if (pr.t * L < TOL) return [plan, e.a.id];
  if ((1 - pr.t) * L < TOL) return [plan, e.b.id];
  const node: FPNode = { id: fid("n"), x: r3(pr.pt.x), z: r3(pr.pt.z) };
  const cut = pr.t * L;
  const w1: FPWall = { ...w, id: fid("w"), b: node.id };
  const w2: FPWall = { ...w, id: fid("w"), a: node.id };
  const openings = plan.openings.map((o) => {
    if (o.wall !== w.id) return o;
    return o.off <= cut ? { ...o, wall: w1.id } : { ...o, wall: w2.id, off: o.off - cut };
  });
  return [{ ...plan, nodes: [...plan.nodes, node], walls: [...plan.walls.filter((x) => x.id !== w.id), w1, w2], openings }, node.id];
}

/** The node at p: an existing node, a new node splitting a wall, or a new free node. */
export function ensureNode(plan: FloorPlan, p: Pt, tol = TOL): [FloorPlan, string] {
  const n = nearestNode(plan, p, tol);
  if (n) return [plan, n.id];
  const w = nearestWall(plan, p, tol);
  if (w) return splitWall(plan, w.wall.id, w.pt);
  const node: FPNode = { id: fid("n"), x: r3(p.x), z: r3(p.z) };
  return [{ ...plan, nodes: [...plan.nodes, node] }, node.id];
}

/**
 * Add a straight wall from p to q. It is split where it crosses or touches other
 * walls, and stretches already covered by a wall are not doubled.
 */
export function addWall(plan: FloorPlan, p: Pt, q: Pt, props: Partial<FPWall> = {}): [FloorPlan, string[]] {
  if (dist(p, q) < TOL * 2) return [plan, []];
  let cur = plan;
  // Split points along p→q: the ends, crossings, and existing nodes lying on the new wall.
  const ts: { t: number; pt: Pt }[] = [{ t: 0, pt: p }, { t: 1, pt: q }];
  const nodes = nodeMap(cur);
  for (const w of cur.walls) {
    const e = wallEnds(cur, w, nodes);
    if (!e) continue;
    const hit = segIntersect(p, q, e.a, e.b);
    if (hit) ts.push({ t: hit.t, pt: hit.pt });
    // Collinear overlap: the other wall's ends that lie on p→q.
    for (const end of [e.a, e.b]) {
      const pr = projectOnSeg(end, p, q);
      if (pr.d < TOL) ts.push({ t: pr.t, pt: end });
    }
  }
  ts.sort((a, b) => a.t - b.t);
  const pts: Pt[] = [];
  for (const s of ts) if (!pts.length || dist(pts[pts.length - 1], s.pt) > TOL) pts.push(s.pt);
  if (dist(pts[pts.length - 1], q) > TOL) pts.push(q);
  const ids: string[] = [];
  let prevId: string | null = null;
  let prevPt: Pt | null = null;
  for (const pt of pts) {
    let id: string;
    [cur, id] = ensureNode(cur, pt);
    if (prevId && prevPt && prevId !== id) {
      const mid = lerp(prevPt, pt, 0.5);
      const covered = nearestWall(cur, mid, TOL / 2, (w) => {
        const e = wallEnds(cur, w);
        return !!e && Math.abs(cross(norm(sub(e.b, e.a)), norm(sub(pt, prevPt!)))) < 0.01;
      });
      const dup = cur.walls.some((w) => sameEnds(w, prevId!, id));
      if (!covered && !dup) {
        const wall: FPWall = { id: fid("w"), a: prevId, b: id, ...props };
        cur = { ...cur, walls: [...cur.walls, wall] };
        ids.push(wall.id);
      }
    }
    prevId = id;
    prevPt = cur.nodes.find((n) => n.id === id) ?? pt;
  }
  return [cur, ids];
}

/** Add a chain of walls through the points (closed: back to the first point). */
export function addPolyline(plan: FloorPlan, pts: Pt[], closed: boolean, props: Partial<FPWall> = {}): [FloorPlan, string[]] {
  let cur = plan;
  const ids: string[] = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    let got: string[];
    [cur, got] = addWall(cur, pts[i], pts[(i + 1) % n], props);
    ids.push(...got);
  }
  return [cur, ids];
}

export const rectPts = (x0: number, z0: number, x1: number, z1: number): Pt[] => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

export function moveNode(plan: FloorPlan, id: string, p: Pt): FloorPlan {
  return { ...plan, nodes: plan.nodes.map((n) => (n.id === id ? { ...n, x: r3(p.x), z: r3(p.z) } : n)) };
}

export function moveNodes(plan: FloorPlan, ids: Set<string>, dx: number, dz: number): FloorPlan {
  return { ...plan, nodes: plan.nodes.map((n) => (ids.has(n.id) ? { ...n, x: r3(n.x + dx), z: r3(n.z + dz) } : n)) };
}

/** Merge nodes that ended up on top of each other (after a drag) and tidy the plan. */
export function weld(plan: FloorPlan, id: string): FloorPlan {
  const me = plan.nodes.find((n) => n.id === id);
  if (!me) return plan;
  const other = nearestNode(plan, me, TOL * 2, new Set([id]));
  if (other) {
    const walls = plan.walls.map((w) => ({ ...w, a: w.a === id ? other.id : w.a, b: w.b === id ? other.id : w.b }));
    return cleanup({ ...plan, nodes: plan.nodes.filter((n) => n.id !== id), walls });
  }
  // Dropped onto a wall: split it there.
  const w = nearestWall(plan, me, TOL * 2, (x) => x.a !== id && x.b !== id);
  if (w) {
    const [p2, nid] = splitWall(plan, w.wall.id, me);
    if (nid && nid !== id) {
      const walls = p2.walls.map((x) => ({ ...x, a: x.a === nid ? id : x.a, b: x.b === nid ? id : x.b }));
      return cleanup({ ...p2, nodes: p2.nodes.filter((n) => n.id !== nid).map((n) => (n.id === id ? { ...n, x: r3(w.pt.x), z: r3(w.pt.z) } : n)), walls });
    }
  }
  return cleanup(plan);
}

/**
 * Remove a corner point. Two walls meeting there become one straight wall; at a
 * T-junction the wall running straight through is kept and the branch goes.
 */
export function deleteNode(plan: FloorPlan, id: string): FloorPlan {
  const ws = plan.walls.filter((w) => w.a === id || w.b === id);
  const nodes = nodeMap(plan);
  const N = nodes.get(id);
  if (!N) return plan;
  const other = (w: FPWall) => nodes.get(w.a === id ? w.b : w.a)!;
  let pair: [FPWall, FPWall] | null = ws.length === 2 ? [ws[0], ws[1]] : null;
  if (ws.length > 2) {
    // The two walls that run straight through this point.
    for (let i = 0; i < ws.length && !pair; i++) for (let j = i + 1; j < ws.length && !pair; j++) {
      const d1 = norm(sub(other(ws[i]), N)), d2 = norm(sub(other(ws[j]), N));
      if (dot(d1, d2) < -0.995) pair = [ws[i], ws[j]];
    }
  }
  if (pair) {
    const [w1, w2] = pair;
    const p = w1.a === id ? w1.b : w1.a, q = w2.a === id ? w2.b : w2.a;
    if (p !== q && !plan.walls.some((w) => sameEnds(w, p, q))) {
      const P = nodes.get(p)!, Q = nodes.get(q)!;
      const merged: FPWall = { ...w1, id: fid("w"), a: p, b: q };
      const L = dist(P, Q);
      const gone = new Set(ws.map((w) => w.id));
      const openings = plan.openings.filter((o) => !gone.has(o.wall) || o.wall === w1.id || o.wall === w2.id).map((o) => {
        if (o.wall !== w1.id && o.wall !== w2.id) return o;
        const w = o.wall === w1.id ? w1 : w2;
        const e = wallEnds(plan, w, nodes)!;
        const c = lerp(e.a, e.b, o.off / Math.max(dist(e.a, e.b), EPS));
        return { ...o, wall: merged.id, off: r3(Math.min(L, projectOnSeg(c, P, Q).t * L)) };
      });
      return cleanup({ ...plan, nodes: plan.nodes.filter((n) => n.id !== id), walls: [...plan.walls.filter((w) => !gone.has(w.id)), merged], openings });
    }
  }
  return cleanup({ ...plan, nodes: plan.nodes.filter((n) => n.id !== id), walls: plan.walls.filter((w) => w.a !== id && w.b !== id) });
}

export function deleteWall(plan: FloorPlan, id: string): FloorPlan {
  return cleanup({ ...plan, walls: plan.walls.filter((w) => w.id !== id) });
}

export function updateWall(plan: FloorPlan, id: string, patch: Partial<FPWall>): FloorPlan {
  return { ...plan, walls: plan.walls.map((w) => (w.id === id ? { ...w, ...patch } : w)) };
}

/** Set a wall's length by moving one end along the wall (the other end stays). */
export function setWallLength(plan: FloorPlan, id: string, L: number, keep: "a" | "b" = "a"): FloorPlan {
  const w = plan.walls.find((x) => x.id === id);
  const e = w && wallEnds(plan, w);
  if (!w || !e || L < 0.1) return plan;
  const fixed = keep === "a" ? e.a : e.b, moving = keep === "a" ? e.b : e.a;
  const d = norm(sub(moving, fixed));
  return moveNode(plan, moving.id, add(fixed, mul(d, L)));
}

/** Remove broken references, zero-length and doubled walls, and loose nodes. */
export function cleanup(plan: FloorPlan): FloorPlan {
  const nodes = nodeMap(plan);
  const seen = new Set<string>();
  const walls = plan.walls.filter((w) => {
    const a = nodes.get(w.a), b = nodes.get(w.b);
    if (!a || !b || w.a === w.b || dist(a, b) < TOL) return false;
    const k = [w.a, w.b].sort().join("|");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const used = new Set(walls.flatMap((w) => [w.a, w.b]));
  const wallIds = new Map(walls.map((w) => [w.id, w]));
  const openings = plan.openings.filter((o) => wallIds.has(o.wall)).map((o) => {
    const L = wallLength(plan, wallIds.get(o.wall)!, nodes);
    const half = Math.min(o.w / 2, L / 2);
    return { ...o, off: r3(Math.max(half, Math.min(L - half, o.off))) };
  });
  return { ...plan, nodes: plan.nodes.filter((n) => used.has(n.id)), walls, openings };
}

/** Where an opening sits: its two ends and centre on the wall's centre line. */
export function openingSpan(plan: FloorPlan, o: FPOpening, nodes = nodeMap(plan)) {
  const w = plan.walls.find((x) => x.id === o.wall);
  const e = w && wallEnds(plan, w, nodes);
  if (!w || !e) return null;
  const L = dist(e.a, e.b);
  const d = norm(sub(e.b, e.a));
  const off = Math.max(Math.min(o.w / 2, L / 2), Math.min(L - Math.min(o.w / 2, L / 2), o.off));
  const c = add(e.a, mul(d, off));
  return { wall: w, a: add(c, mul(d, -o.w / 2)), b: add(c, mul(d, o.w / 2)), c, d, L, off };
}

// ---------------- Faces (rooms) ----------------

export interface Face { loop: string[]; pts: Pt[]; area: number; holes: Pt[][] }
export interface PlanAnalysis {
  faces: Face[];
  /** Walls on the building's outside (one side faces no room). */
  exterior: Set<string>;
  /** For each wall: the face index on its left (a→b) and right side, -1 when none. */
  sides: Map<string, [number, number]>;
}

const cache = new WeakMap<FloorPlan, Map<string, PlanAnalysis>>();

/** Find every closed area enclosed by the plan's walls ("after" = final layout). */
export function analyze(plan: FloorPlan, phase: "after" | "before" = "after"): PlanAnalysis {
  let byPhase = cache.get(plan);
  const hit = byPhase?.get(phase);
  if (hit) return hit;
  const nodes = nodeMap(plan);
  const walls = plan.walls.filter((w) => isActive(w, phase) && nodes.has(w.a) && nodes.has(w.b) && w.a !== w.b);
  const adj = new Map<string, string[]>();
  const edgeWall = new Map<string, string>();
  for (const w of walls) {
    if (!adj.has(w.a)) adj.set(w.a, []);
    if (!adj.has(w.b)) adj.set(w.b, []);
    adj.get(w.a)!.push(w.b);
    adj.get(w.b)!.push(w.a);
    edgeWall.set(`${w.a}>${w.b}`, w.id);
    edgeWall.set(`${w.b}>${w.a}`, w.id);
  }
  const ang = (v: string, u: string) => { const V = nodes.get(v)!, U = nodes.get(u)!; return Math.atan2(U.z - V.z, U.x - V.x); };
  for (const [v, list] of adj) list.sort((p, q) => ang(v, p) - ang(v, q));
  const visited = new Set<string>();
  const loops: { loop: string[]; area: number; edges: string[] }[] = [];
  for (const w of walls) {
    for (const [s, t] of [[w.a, w.b], [w.b, w.a]] as const) {
      if (visited.has(`${s}>${t}`)) continue;
      const loop: string[] = [], edges: string[] = [];
      let u = s, v = t, guard = 0;
      while (!visited.has(`${u}>${v}`) && guard++ < 10000) {
        visited.add(`${u}>${v}`);
        loop.push(u);
        edges.push(`${u}>${v}`);
        const list = adj.get(v)!;
        const i = list.indexOf(u);
        const nx = list[(i - 1 + list.length) % list.length];
        u = v; v = nx;
      }
      const pts = loop.map((id) => nodes.get(id)!);
      loops.push({ loop, area: polyArea(pts), edges });
    }
  }
  const faces: Face[] = [];
  const faceOfEdge = new Map<string, number>();
  const outer: { ids: string[]; pts: Pt[]; edges: string[] }[] = [];
  for (const l of loops) {
    const clean = despike(l.loop);
    if (l.area > 0.05 && clean.length >= 3) {
      const idx = faces.length;
      faces.push({ loop: clean, pts: clean.map((id) => nodes.get(id)!), area: l.area, holes: [] });
      for (const e of l.edges) faceOfEdge.set(e, idx);
    } else if (l.area < 0) outer.push({ ids: l.loop, pts: l.loop.map((id) => nodes.get(id)!), edges: l.edges });
  }
  // An island of walls inside a room (a shaft, a duct): a hole in that room, not outside.
  for (const o of outer) {
    if (o.pts.length < 2) continue;
    const mine = new Set(o.ids);
    let host = -1, hostArea = Infinity;
    faces.forEach((f, i) => { if (f.area < hostArea && !f.loop.some((id) => mine.has(id)) && pointInPoly(o.pts[0], f.pts)) { host = i; hostArea = f.area; } });
    if (host >= 0) {
      faces[host].holes.push(o.pts);
      for (const e of o.edges) faceOfEdge.set(e, host);
    }
  }
  const exterior = new Set<string>();
  const sides = new Map<string, [number, number]>();
  for (const w of walls) {
    const l = faceOfEdge.get(`${w.a}>${w.b}`) ?? -1, r = faceOfEdge.get(`${w.b}>${w.a}`) ?? -1;
    sides.set(w.id, [l, r]);
    if (l < 0 || r < 0) exterior.add(w.id);
  }
  const res = { faces, exterior, sides };
  if (!byPhase) { byPhase = new Map(); cache.set(plan, byPhase); }
  byPhase.set(phase, res);
  return res;
}

/** Remove back-and-forth spikes (a dangling wall inside a room) from a loop. */
function despike(loop: string[]) {
  const out = [...loop];
  let changed = true;
  while (changed && out.length > 2) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const n = out.length;
      if (out[(i - 1 + n) % n] !== out[(i + 1) % n]) continue;
      // out[i] is the tip of a spike: drop it and the repeated node after it.
      const j = (i + 1) % n;
      if (j > i) { out.splice(j, 1); out.splice(i, 1); } else { out.splice(i, 1); out.splice(j, 1); }
      changed = true;
      break;
    }
  }
  return out.filter((id, i) => id !== out[(i + 1) % out.length]);
}

/** Thickness of a wall (automatic: thicker on the building's outside). */
export function wallThickness(w: FPWall, a: PlanAnalysis) {
  if (w.virtual) return 0;
  return w.t ?? (a.exterior.has(w.id) ? EXT_T : INT_T);
}

/** Wall id between two consecutive nodes of a loop. */
export function wallBetween(plan: FloorPlan, a: string, b: string) {
  return plan.walls.find((w) => isActive(w) && sameEnds(w, a, b));
}

/** Net (inner) outline of a loop: each edge moved in by half its wall's thickness. */
export function innerOutline(plan: FloorPlan, loop: string[], an = analyze(plan)) {
  const nodes = nodeMap(plan);
  const pts = loop.map((id) => nodes.get(id)).filter((p): p is FPNode => !!p);
  if (pts.length < 3) return pts;
  const offs = loop.map((id, i) => {
    const w = wallBetween(plan, id, loop[(i + 1) % loop.length]);
    return w ? wallThickness(w, an) / 2 : 0;
  });
  return insetPolygon(pts, offs);
}

/** Bounds of every wall on the plan (for fitting views). */
export function planBounds(plan: FloorPlan) {
  const pts: Pt[] = [...plan.nodes, ...plan.columns];
  return pts.length ? bbox(pts) : null;
}

export function translatePlan(plan: FloorPlan, dx: number, dz: number): FloorPlan {
  return {
    ...plan,
    nodes: plan.nodes.map((n) => ({ ...n, x: r3(n.x + dx), z: r3(n.z + dz) })),
    columns: plan.columns.map((c) => ({ ...c, x: r3(c.x + dx), z: r3(c.z + dz) })),
  };
}

/** Validate a stored plan (drops anything malformed). */
export function cleanPlan(v: unknown): FloorPlan | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Partial<FloorPlan>;
  const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);
  const nodes = Array.isArray(o.nodes) ? o.nodes.filter((n): n is FPNode => !!n && typeof n.id === "string" && num(n.x) && num(n.z)) : [];
  const walls = Array.isArray(o.walls) ? o.walls.filter((w): w is FPWall => !!w && typeof w.id === "string" && typeof w.a === "string" && typeof w.b === "string") : [];
  const openings = Array.isArray(o.openings)
    ? o.openings.filter((x): x is FPOpening => !!x && typeof x.id === "string" && typeof x.wall === "string" && num(x.off) && num(x.w) && num(x.h) && num(x.sill) && (x.kind === "door" || x.kind === "window"))
    : [];
  const columns = Array.isArray(o.columns)
    ? o.columns.filter((c): c is FPColumn => !!c && typeof c.id === "string" && num(c.x) && num(c.z) && num(c.w) && num(c.d)).map((c) => ({ ...c, rot: num(c.rot) ? c.rot : 0, shape: c.shape === "round" ? "round" as const : "rect" as const }))
    : [];
  const t = o.trace;
  const trace = t && typeof t.src === "string" && num(t.x) && num(t.z) && num(t.mpp) && num(t.pw) && num(t.ph) ? { ...t, opacity: num(t.opacity) ? t.opacity : 0.5 } : undefined;
  return cleanup({ nodes, walls, openings, columns, ...(trace ? { trace } : {}), ...(o.sample ? { sample: true } : {}) });
}
