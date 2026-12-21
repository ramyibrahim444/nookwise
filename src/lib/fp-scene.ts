// Builds one floor of the home in 3D straight from its floor plan: walls with
// mitred corners, real door and window openings, black section caps on top
// (the "3D floor plan" look), floors with each room's finish, columns, doors
// and windows by type, and every room's furniture. The same builder serves the
// whole-home view, a single room (only its walls and furniture) and the walk.
import * as THREE from "three";
import type { Room } from "@/lib/nook-data";
import { analyze, dist, dot, isActive, leftN, lineIntersect, mul, nodeMap, norm, sub, add, wallThickness, type FloorPlan, type FPOpening, type FPWall, type PlanAnalysis, type Pt } from "@/lib/fp-model";
import { faceOwners, roomShape } from "@/lib/fp-rooms";
import { openingStyle, ROOM_FILL } from "@/lib/fp-library";
import { itemMaker, lookFor, type Bag } from "@/lib/nook-scene";
import { clampItem, isOutdoor, isWet, type PlacedItem } from "@/lib/nook-catalog";
import { texture, TEX_SIZE, type TexKind } from "@/lib/nook-textures";

export type ViewMode = "overview" | "room" | "walk";

export interface FloorInput {
  plan: FloorPlan;
  /** Rooms on this floor. */
  rooms: Room[];
  mode: ViewMode;
  wall: string; floor: string; accent: string;
  floorStyle?: string;
  /** Room mode: the room shown (only its walls, floor and furniture). */
  focus?: string | null;
  /** Show the plan before or after the building changes. */
  phase?: "after" | "before";
  /** Mark walls to demolish (red ghost) and to build (green). */
  changes?: boolean;
  /** Cut walls at this height (m); null/undefined = full height. */
  cut?: number | null;
  /** Colour each floor by room type. */
  tint?: boolean;
  /** Draw furniture (default true). */
  items?: boolean;
  selectedId?: string | null;
  /** Bathroom wall tiles up to this height (m); null = to the ceiling. */
  tileHeight?: number | null;
  /** Solid base slab under the floor (whole-home view). */
  slab?: boolean;
  /** Soft contact shadows under furniture and along the foot of walls (ambient-occlusion look). */
  ao?: boolean;
}

export interface BuiltWall { id: string; group: THREE.Group; c: Pt; n: Pt | null }
export interface FloorBuilt {
  items: Map<string, THREE.Group>;
  floors: Map<string, THREE.Mesh>;
  walls: BuiltWall[];
  marks: THREE.Object3D[];
  lights: { x: number; z: number; y: number; room: string }[];
  height: number;
}

const SLAB = 0.18;

let blob: THREE.DataTexture | null = null;
/** A soft round shadow (alpha falls off from the centre), made with plain maths. */
function shadowBlob() {
  if (blob) return blob;
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x + 0.5) / n * 2 - 1, dy = (y + 0.5) / n * 2 - 1;
    // Rounded-rectangle falloff so long furniture gets a long shadow.
    const d = Math.min(1, Math.pow(Math.pow(Math.abs(dx), 4) + Math.pow(Math.abs(dy), 4), 0.25));
    const a = Math.pow(1 - d, 1.6);
    const i = (y * n + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 0;
    data[i + 3] = Math.round(a * 255);
  }
  blob = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  blob.needsUpdate = true;
  blob.magFilter = THREE.LinearFilter;
  blob.minFilter = THREE.LinearFilter;
  return blob;
}
const OPEN_ANGLE = (78 * Math.PI) / 180;

/** Wall height a room asks for: parapets for roofs and balconies, low walls round gardens. */
export function roomWallHeight(r: Room | null | undefined) {
  if (!r) return 0;
  if (r.type === "roof" || r.type === "balcony") return 1.1;
  if (r.type === "garden") return 1.8;
  return r.height || 2.8;
}

interface Acc { pos: number[]; nor: number[]; uv: number[] }
type V3 = [number, number, number];

/** Geometry gathered per group and material, merged into one mesh each at the end. */
class Batch {
  private groups = new Map<THREE.Group, Map<THREE.Material, Acc>>();
  acc(g: THREE.Group, m: THREE.Material) {
    let gm = this.groups.get(g);
    if (!gm) { gm = new Map(); this.groups.set(g, gm); }
    let a = gm.get(m);
    if (!a) { a = { pos: [], nor: [], uv: [] }; gm.set(m, a); }
    return a;
  }
  /** A quad p0 p1 p2 p3 (counter-clockwise seen from the front) with uv per corner. */
  quad(g: THREE.Group, m: THREE.Material, p: [V3, V3, V3, V3], uv: [number, number][], n: V3) {
    const a = this.acc(g, m);
    for (const i of [0, 1, 2, 0, 2, 3]) { a.pos.push(...p[i]); a.nor.push(...n); a.uv.push(...uv[i]); }
  }
  /** A flat polygon (fan) facing `want`. */
  poly(g: THREE.Group, m: THREE.Material, pts: V3[], want: V3, uvScale = 1) {
    if (pts.length < 3) return;
    const a = this.acc(g, m);
    for (let i = 1; i + 1 < pts.length; i++) {
      let t = [pts[0], pts[i], pts[i + 1]];
      const e1 = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], e2 = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
      const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (c[0] * want[0] + c[1] * want[1] + c[2] * want[2] < 0) t = [t[0], t[2], t[1]];
      for (const q of t) { a.pos.push(...q); a.nor.push(...want); a.uv.push(q[0] * uvScale, q[2] * uvScale); }
    }
  }
  flush(track: <T extends { dispose: () => void }>(x: T) => T, shadow = true) {
    for (const [g, gm] of this.groups) {
      for (const [m, a] of gm) {
        if (!a.pos.length) continue;
        const geo = track(new THREE.BufferGeometry());
        geo.setAttribute("position", new THREE.Float32BufferAttribute(a.pos, 3));
        geo.setAttribute("normal", new THREE.Float32BufferAttribute(a.nor, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(a.uv, 2));
        const mesh = new THREE.Mesh(geo, m);
        mesh.castShadow = shadow && !(m as THREE.MeshStandardMaterial).transparent;
        mesh.receiveShadow = true;
        g.add(mesh);
      }
    }
    this.groups.clear();
  }
}

export function buildFloor(parent: THREE.Object3D, input: FloorInput, bag: Bag): FloorBuilt {
  const track = <T extends { dispose: () => void }>(x: T) => { bag.push(x); return x; };
  const std = (p: THREE.MeshStandardMaterialParameters) => track(new THREE.MeshStandardMaterial(p));
  const { plan, rooms, mode } = input;
  const phase = input.phase ?? "after";
  const an: PlanAnalysis = analyze(plan, phase);
  const nodes = nodeMap(plan);
  const owners = faceOwners(plan, rooms, analyze(plan));
  const out: FloorBuilt = { items: new Map(), floors: new Map(), walls: [], marks: [], lights: [], height: 2.8 };
  const batch = new Batch();
  const base = mode === "overview" && input.slab ? -SLAB : 0;

  // ---- Materials ----
  const plaster = texture("plaster");
  const mats = new Map<string, THREE.Material>();
  const mat = (key: string, make: () => THREE.Material) => { let m = mats.get(key); if (!m) { m = make(); mats.set(key, m); } return m; };
  const cap = () => mat("cap", () => std({ color: "#1d1d1f", roughness: 0.85 }));
  const exterior = () => mat("ext", () => std({ color: "#ecebe8", map: plaster, roughness: 0.95 }));
  const reveal = () => mat("rev", () => std({ color: "#f3f1ec", roughness: 0.9 }));
  const paintOf = (r: Room) => mat(`paint|${r.id}`, () => std({ color: r.finish?.wall?.c ?? input.wall, map: plaster, roughness: 0.92 }));
  const tileOf = (r: Room) => mat(`tile|${r.id}`, () => {
    const t = lookFor(r.finish?.tile, r.type === "bathroom" || r.type === "laundry" ? { tex: "tiles", color: "#eceae6", rough: 0.25 } : { tex: "subway", color: "#f1f3f3", rough: 0.25 });
    const m = std({ color: t.color, map: t.map, roughness: t.rough });
    m.userData.size = r.finish?.tile ? t.size : r.type === "bathroom" ? 0.6 : TEX_SIZE.subway;
    return m;
  });
  const skirt = () => mat("skirt", () => std({ color: "#efece6", roughness: 0.6 }));
  const greenWall = () => mat("newWall", () => std({ color: "#d4ecd9", map: plaster, roughness: 0.9 }));
  const greenCap = () => mat("newCap", () => std({ color: "#15803d", roughness: 0.7 }));
  const ghost = () => mat("ghost", () => std({ color: "#ef4444", roughness: 0.8, transparent: true, opacity: 0.32, depthWrite: false }));
  const frameMat = () => mat("frame", () => std({ color: "#3b3e43", roughness: 0.35, metalness: 0.6 }));
  const glass = () => mat("glass", () => std({ color: "#cfe6f0", roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.28, emissive: new THREE.Color("#d7ecff"), emissiveIntensity: 0.18, depthWrite: false }));
  const casing = () => mat("casing", () => std({ color: "#f6f4ef", roughness: 0.5 }));
  const wood = () => mat("leaf", () => std({ color: "#b48a62", map: texture("wood"), roughness: 0.55 }));
  const darkWood = () => mat("leafDark", () => std({ color: "#5a3b2a", map: texture("wood"), roughness: 0.5 }));
  const aluLeaf = () => mat("leafAlu", () => std({ color: "#dfe2e5", roughness: 0.35, metalness: 0.4 }));
  const brass = () => mat("brass", () => std({ color: "#c9a24a", roughness: 0.3, metalness: 0.9 }));
  const marble = () => mat("marble", () => std({ color: "#ebe6dc", map: texture("marble"), roughness: 0.25 }));
  const column = () => mat("column", () => std({ color: "#f1efea", map: plaster, roughness: 0.9 }));
  const slabMat = () => mat("slab", () => std({ color: "#f4f3f0", roughness: 0.95 }));

  const sideOf = (w: FPWall, k: 0 | 1) => {
    const [l, r] = analyze(plan).sides.get(w.id) ?? [-1, -1];
    const f = k === 0 ? l : r;
    return f >= 0 ? owners[f] : null;
  };
  const shapes = new Map(rooms.map((r) => [r.id, roomShape(plan, r, undefined, analyze(plan))]));
  const focus = mode === "room" && input.focus ? rooms.find((r) => r.id === input.focus) ?? null : null;
  const focusWalls = new Set<string>();
  if (focus?.loop) focus.loop.forEach((id, i) => {
    const nid = focus.loop![(i + 1) % focus.loop!.length];
    const w = plan.walls.find((x) => isActive(x, phase) && ((x.a === id && x.b === nid) || (x.a === nid && x.b === id)));
    if (w) focusWalls.add(w.id);
  });

  // ---- Wall corners (mitred joins) ----
  const walls = plan.walls.filter((w) => isActive(w, phase) && !w.virtual && nodes.has(w.a) && nodes.has(w.b));
  const half = (w: FPWall) => wallThickness(w, an) / 2;
  const inc = new Map<string, { w: FPWall; u: Pt; h: number; ang: number }[]>();
  for (const w of walls) {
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
  const corner = (nodeId: string, w: FPWall) => {
    const N = nodes.get(nodeId)!;
    const list = inc.get(nodeId) ?? [];
    const i = list.findIndex((x) => x.w === w);
    const me = list[i];
    const L0 = add(N, mul(leftN(me.u), me.h)), R0 = add(N, mul(leftN(me.u), -me.h));
    if (list.length < 2) return { L: L0, R: R0, free: true };
    const next = list[(i + 1) % list.length], prev = list[(i - 1 + list.length) % list.length];
    const far = (p: Pt | null) => !p || dist(p, N) > 4 * Math.max(me.h, next.h, prev.h) + 0.3;
    const L = lineIntersect(L0, me.u, add(N, mul(leftN(next.u), -next.h)), next.u);
    const R = lineIntersect(R0, me.u, add(N, mul(leftN(prev.u), prev.h)), prev.u);
    return { L: far(L) ? L0 : L!, R: far(R) ? R0 : R!, free: false };
  };

  // ---- Walls ----
  const overviewGroup = new THREE.Group();
  parent.add(overviewGroup);
  let tallest = 0;
  const wallH = (w: FPWall) => {
    const a = sideOf(w, 0), b = sideOf(w, 1);
    const h = w.h ?? (Math.max(roomWallHeight(a), roomWallHeight(b)) || 2.8);
    return input.cut ? Math.min(h, Math.max(input.cut, h < 1.5 ? h : 0)) : h;
  };
  const roomFor = (r: Room | null) => (r && !isOutdoor(r.type) && r.type !== "balcony" ? r : null);
  // Kitchen walls with counters get a tiled splash-back band.
  const splashWalls = new Set<string>();
  for (const r of rooms.filter((x) => x.type === "kitchen" || x.type === "laundry")) {
    const s = shapes.get(r.id);
    if (!s) continue;
    for (const it of r.items) {
      if (!["baseCabinets", "sinkUnit", "cooker", "dishwasher", "ovenTower"].includes(it.kind)) continue;
      const p = { x: s.origin.x + it.x, z: s.origin.z + it.z };
      let best: { id: string; d: number } | null = null;
      for (const e of s.edges) {
        if (!e.wallId) continue;
        const d = Math.abs(dot(sub(sub(p, s.origin), e.a), e.inward));
        if (!best || d < best.d) best = { id: e.wallId, d };
      }
      if (best && best.d < 1) splashWalls.add(best.id);
    }
  }

  for (const w of walls) {
    if (focus && !focusWalls.has(w.id)) continue;
    const A = nodes.get(w.a)!, B = nodes.get(w.b)!;
    const L = dist(A, B);
    if (L < 0.01) continue;
    const d = norm(sub(B, A));
    const n = leftN(d);
    const h = half(w);
    const H = wallH(w);
    tallest = Math.max(tallest, H);
    const ca = corner(w.a, w), cb = corner(w.b, w);
    const AL = ca.L, AR = ca.R, BR = cb.L, BL = cb.R;
    const g = focus ? new THREE.Group() : overviewGroup;
    if (focus) {
      parent.add(g);
      const inward = (() => { const s = shapes.get(focus.id); const e = s?.edges.find((x) => x.wallId === w.id); return e ? e.inward : null; })();
      out.walls.push({ id: w.id, group: g, c: { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }, n: inward });
    }
    const isNew = input.changes && w.state === "new";
    const ops = plan.openings.filter((o) => o.wall === w.id).map((o) => {
      const off = Math.max(Math.min(o.w / 2, L / 2), Math.min(L - Math.min(o.w / 2, L / 2), o.off));
      return { o, u0: off - o.w / 2, u1: off + o.w / 2, v0: o.kind === "door" ? 0 : o.sill, v1: Math.min(H - 0.02, (o.kind === "door" ? 0 : o.sill) + o.h) };
    }).filter((x) => x.v1 > x.v0 + 0.05);
    const P = (side: 1 | -1, u: number, v: number): V3 => [A.x + d.x * u + n.x * h * side, v, A.z + d.z * u + n.z * h * side];
    // Each side: the room there decides paint, tiles or the outside finish.
    for (const side of [1, -1] as const) {
      const room = roomFor(sideOf(w, side === 1 ? 0 : 1));
      const u0 = dot(sub(side === 1 ? AL : AR, A), d), u1 = dot(sub(side === 1 ? BL : BR, A), d);
      if (u1 - u0 < 0.005) continue;
      let lower: THREE.Material | null = null, band = 0, bandLo = 0;
      const upper = isNew ? greenWall() : room ? paintOf(room) : exterior();
      if (room && (room.type === "bathroom" || room.type === "laundry") && !isNew) { lower = tileOf(room); band = input.tileHeight == null ? H : Math.min(H, input.tileHeight); }
      else if (room && splashWalls.has(w.id) && (room.type === "kitchen" || room.type === "laundry") && !isNew) { lower = tileOf(room); bandLo = 0.88; band = Math.min(H, 1.55); }
      const us = new Set([u0, u1]);
      for (const x of ops) { us.add(Math.max(u0, Math.min(u1, x.u0))); us.add(Math.max(u0, Math.min(u1, x.u1))); }
      const vs = new Set([base, H]);
      for (const x of ops) { vs.add(x.v0); vs.add(x.v1); }
      if (lower) { vs.add(band); if (bandLo) vs.add(bandLo); }
      const U = [...us].sort((a, b) => a - b), V = [...vs].filter((v) => v >= base && v <= H).sort((a, b) => a - b);
      const nn: V3 = [n.x * side, 0, n.z * side];
      for (let i = 0; i + 1 < U.length; i++) {
        const ua = U[i], ub = U[i + 1];
        if (ub - ua < 0.002) continue;
        for (let j = 0; j + 1 < V.length; j++) {
          const va = V[j], vb = V[j + 1];
          if (vb - va < 0.002) continue;
          const um = (ua + ub) / 2, vm = (va + vb) / 2;
          if (ops.some((x) => um > x.u0 && um < x.u1 && vm > x.v0 && vm < x.v1)) continue;
          const inBand = lower && vm < band && vm > bandLo;
          const m = inBand ? lower! : upper;
          const ts = inBand ? ((lower as THREE.MeshStandardMaterial).userData.size as number) || 0.6 : TEX_SIZE.plaster;
          const pts: [V3, V3, V3, V3] = side === 1 ? [P(1, ua, va), P(1, ub, va), P(1, ub, vb), P(1, ua, vb)] : [P(-1, ub, va), P(-1, ua, va), P(-1, ua, vb), P(-1, ub, vb)];
          const uvs: [number, number][] = side === 1 ? [[ua / ts, va / ts], [ub / ts, va / ts], [ub / ts, vb / ts], [ua / ts, vb / ts]] : [[ub / ts, va / ts], [ua / ts, va / ts], [ua / ts, vb / ts], [ub / ts, vb / ts]];
          batch.quad(g, m, pts, uvs, nn);
        }
      }
      // Skirting along painted walls of dry rooms.
      if (room && !lower && !isWet(room.type) && !isNew) {
        let c0 = u0;
        const doorCuts = ops.filter((x) => x.v0 < 0.05).map((x) => [x.u0, x.u1] as const).sort((a, b) => a[0] - b[0]);
        for (const [a, b] of [...doorCuts, [u1, u1] as const]) {
          if (a - c0 > 0.02) {
            const q = (u: number, v: number, o: number): V3 => [A.x + d.x * u + n.x * (h + o) * side, v, A.z + d.z * u + n.z * (h + o) * side];
            const pts: [V3, V3, V3, V3] = side === 1 ? [q(c0, 0, 0.012), q(a, 0, 0.012), q(a, 0.08, 0.012), q(c0, 0.08, 0.012)] : [q(a, 0, 0.012), q(c0, 0, 0.012), q(c0, 0.08, 0.012), q(a, 0.08, 0.012)];
            batch.quad(g, skirt(), pts, [[0, 0], [1, 0], [1, 1], [0, 1]], nn);
            batch.poly(g, skirt(), [q(c0, 0.08, 0), q(a, 0.08, 0), q(a, 0.08, 0.012), q(c0, 0.08, 0.012)], [0, 1, 0]);
          }
          c0 = Math.max(c0, b);
        }
      }
    }
    // Section cap on top: the black outline of the cut walls.
    const top = (p: Pt): V3 => [p.x, H, p.z];
    batch.poly(g, isNew ? greenCap() : cap(), [top(AR), top(BR), top(BL), top(AL)], [0, 1, 0]);
    // Free ends.
    for (const [c, sgn] of [[ca, -1], [cb, 1]] as const) {
      if (!c.free) continue;
      const p1 = sgn === -1 ? AL : BL, p2 = sgn === -1 ? AR : BR;
      batch.poly(g, isNew ? greenWall() : exterior(), [[p1.x, base, p1.z], [p2.x, base, p2.z], [p2.x, H, p2.z], [p1.x, H, p1.z]], [d.x * sgn, 0, d.z * sgn]);
    }
    // Opening reveals and their doors or windows.
    for (const x of ops) {
      const jamb = (u: number, s: 1 | -1) => batch.poly(g, reveal(), [P(1, u, x.v0), P(-1, u, x.v0), P(-1, u, x.v1), P(1, u, x.v1)], [d.x * s, 0, d.z * s]);
      jamb(x.u0, 1); jamb(x.u1, -1);
      batch.poly(g, reveal(), [P(1, x.u0, x.v1), P(1, x.u1, x.v1), P(-1, x.u1, x.v1), P(-1, x.u0, x.v1)], [0, -1, 0]);
      if (x.v0 > 0.01) batch.poly(g, reveal(), [P(1, x.u0, x.v0), P(1, x.u1, x.v0), P(-1, x.u1, x.v0), P(-1, x.u0, x.v0)], [0, 1, 0]);
      const og = new THREE.Group();
      og.position.set(A.x, 0, A.z);
      og.rotation.y = Math.atan2(-d.z, d.x);
      g.add(og);
      const inside: 1 | -1 = roomFor(sideOf(w, 0)) ? 1 : -1;
      buildOpening(og, x.o, x.u0, x.u1, x.v0, x.v1, h, inside, mode);
    }
  }
  // Junction caps where three or more walls meet (fills the small gap between mitres).
  for (const [id, list] of inc) {
    if (list.length < 3) continue;
    if (focus && !list.some((x) => focusWalls.has(x.w.id))) continue;
    const H = Math.max(...list.map((x) => wallH(x.w)));
    const pts = list.flatMap((x) => { const c = corner(id, x.w); return [c.L, c.R]; });
    const N = nodes.get(id)!;
    pts.sort((a, b) => Math.atan2(a.z - N.z, a.x - N.x) - Math.atan2(b.z - N.z, b.x - N.x));
    batch.poly(focus ? (out.walls.find((x) => list.some((y) => y.w.id === x.id))?.group ?? overviewGroup) : overviewGroup, cap(), pts.map((p) => [p.x, H + 0.001, p.z] as V3), [0, 1, 0]);
  }
  // Building changes: walls to demolish as a red ghost.
  if (input.changes && phase === "after") {
    const before = analyze(plan, "before");
    for (const w of plan.walls.filter((x) => x.state === "demolish")) {
      if (focus) continue;
      const A = nodes.get(w.a), B = nodes.get(w.b);
      if (!A || !B) continue;
      const L = dist(A, B), t = wallThickness(w, before);
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(L, 2.6, t)), ghost());
      m.position.set((A.x + B.x) / 2, 1.3, (A.z + B.z) / 2);
      m.rotation.y = Math.atan2(-(B.z - A.z), B.x - A.x);
      overviewGroup.add(m);
    }
  }

  // ---- Floors ----
  for (const r of rooms) {
    if (focus && r.id !== focus.id) continue;
    if (!r.loop?.length || r.loop.some((id) => !nodes.has(id))) continue;
    const pts = r.loop.map((id) => nodes.get(id)!);
    const fShape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
    const f = analyze(plan).faces.find((x) => [...x.loop].sort().join() === [...r.loop!].sort().join());
    for (const hole of f?.holes ?? []) fShape.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p.x, -p.z))));
    const outdoor = isOutdoor(r.type), wet = isWet(r.type);
    const fKind: TexKind = r.type === "garden" ? "grass" : outdoor || r.type === "balcony" ? "pavers" : r.type === "bathroom" ? "smallTiles" : wet ? "tiles" : input.floorStyle === "hdf" ? "planks" : input.floorStyle === "marble" ? "marble" : "tiles";
    const look = lookFor(r.finish?.floor, { tex: fKind, color: r.type === "garden" ? "#7fae5a" : outdoor || r.type === "balcony" ? (r.type === "roof" ? "#d2c3ad" : "#c4bbad") : wet ? "#d9d3c9" : input.floor, rough: fKind === "marble" ? 0.18 : fKind === "planks" ? 0.55 : 0.32 });
    const fg = track(new THREE.ShapeGeometry(fShape));
    const uv = fg.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / look.size, uv.getY(i) / look.size);
    const fm = new THREE.Mesh(fg, mat(`floor|${r.id}`, () => std({ color: look.color, map: look.map, roughness: look.rough })));
    fm.rotation.x = -Math.PI / 2;
    fm.position.y = 0.002;
    fm.receiveShadow = true;
    fm.userData.roomId = r.id;
    parent.add(fm);
    out.floors.set(r.id, fm);
    if (input.tint) {
      const tm = new THREE.Mesh(fg, mat(`tint|${r.type}`, () => track(new THREE.MeshBasicMaterial({ color: ROOM_FILL[r.type], transparent: true, opacity: 0.45, depthWrite: false }))));
      tm.rotation.x = -Math.PI / 2;
      tm.position.y = 0.006;
      tm.renderOrder = 1;
      parent.add(tm);
    }
    if (input.slab && mode === "overview") {
      const sg = track(new THREE.ExtrudeGeometry(fShape, { depth: SLAB, bevelEnabled: false }));
      sg.translate(0, 0, -SLAB);
      const sm = new THREE.Mesh(sg, slabMat());
      sm.rotation.x = -Math.PI / 2;
      sm.receiveShadow = true;
      parent.add(sm);
    }
    if (mode === "walk" && !outdoor && r.type !== "stairs" && r.type !== "balcony") {
      const cm = new THREE.Mesh(fg, mat("ceiling", () => std({ color: "#fbfaf7", roughness: 0.95, side: THREE.BackSide })));
      cm.rotation.x = -Math.PI / 2;
      cm.position.y = r.height;
      parent.add(cm);
    }
    const s = shapes.get(r.id);
    if (s && !outdoor && r.type !== "balcony") out.lights.push({ x: s.origin.x, z: s.origin.z, y: r.height - 0.3, room: r.id });
  }

  // ---- Soft shadow along the foot of every wall (darker in corners) ----
  if (input.ao !== false) {
    const pos: number[] = [], col: number[] = [];
    for (const r of rooms) {
      if (focus && r.id !== focus.id) continue;
      const s = shapes.get(r.id);
      if (!s || isOutdoor(r.type)) continue;
      for (const e of s.edges) {
        if (e.virtual || e.len < 0.05) continue;
        const a = add(s.origin, e.a), b = add(s.origin, e.b);
        const w = 0.34;
        const a2 = add(a, mul(e.inward, w)), b2 = add(b, mul(e.inward, w));
        const quad = [[a, 0.26], [b, 0.26], [b2, 0], [a, 0.26], [b2, 0], [a2, 0]] as const;
        for (const [p, al] of quad) { pos.push(p.x, 0.005, p.z); col.push(0, 0, 0, al); }
      }
    }
    if (pos.length) {
      const g = track(new THREE.BufferGeometry());
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
      const m = new THREE.Mesh(g, mat("aoEdge", () => track(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }))));
      m.renderOrder = 2;
      parent.add(m);
    }
  }

  // ---- Columns ----
  for (const c of plan.columns) {
    if (focus) {
      const s = shapes.get(focus.id);
      if (!s) continue;
      const lp = sub({ x: c.x, z: c.z }, s.origin);
      if (Math.abs(lp.x) > s.w / 2 + 0.6 || Math.abs(lp.z) > s.l / 2 + 0.6) continue;
    }
    const H = input.cut ? Math.min(input.cut, 2.8) : Math.max(2.8, ...rooms.map((r) => (isOutdoor(r.type) ? 0 : r.height)));
    const geo = track(c.shape === "round" ? new THREE.CylinderGeometry(c.w / 2, c.w / 2, H - base, 28) : new THREE.BoxGeometry(c.w, H - base, c.d));
    const m = new THREE.Mesh(geo, column());
    m.position.set(c.x, (H + base) / 2, c.z);
    m.rotation.y = (-c.rot * Math.PI) / 180;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    const capGeo = track(c.shape === "round" ? new THREE.CylinderGeometry(c.w / 2, c.w / 2, 0.01, 28) : new THREE.BoxGeometry(c.w, 0.01, c.d));
    const cm = new THREE.Mesh(capGeo, cap());
    cm.position.set(c.x, H + 0.005, c.z);
    cm.rotation.y = m.rotation.y;
    parent.add(cm);
  }

  // ---- Furniture ----
  if (input.items !== false) {
    const makeItem = itemMaker(track, input.accent);
    const shadowGeo = track(new THREE.PlaneGeometry(1, 1));
    const shadowMat = mat("contact", () => track(new THREE.MeshBasicMaterial({ map: shadowBlob(), transparent: true, opacity: 0.42, depthWrite: false })));
    const selMat = mat("sel", () => track(new THREE.LineBasicMaterial({ color: "#ea580c" })));
    for (const r of rooms) {
      if (focus && r.id !== focus.id) continue;
      const s = shapes.get(r.id);
      if (!s) continue;
      for (const raw of r.items) {
        const it: PlacedItem = s.rect ? clampItem(raw, s.w, s.l) : raw;
        const built = makeItem(it);
        if (!built) continue;
        const { g, dims, top } = built;
        g.position.set(s.origin.x + it.x, 0, s.origin.z + it.z);
        g.rotation.y = (it.rot * Math.PI) / 180;
        g.userData.itemId = it.id;
        g.userData.roomId = r.id;
        g.userData.box = { w: dims.w, d: dims.d, top };
        if (it.id === input.selectedId) {
          const bg = track(new THREE.BoxGeometry(dims.w + 0.06, top + 0.04, dims.d + 0.06));
          const e = new THREE.LineSegments(track(new THREE.EdgesGeometry(bg)), selMat);
          e.position.y = (top + 0.04) / 2;
          g.add(e);
          out.marks.push(e);
        }
        parent.add(g);
        out.items.set(it.id, g);
        // Contact shadow on the floor under standing furniture.
        if (input.ao !== false && dims.lo < 0.25 && it.kind !== "rug" && it.kind !== "lawn" && top > 0.05) {
          const sh = new THREE.Mesh(shadowGeo, shadowMat);
          sh.rotation.x = -Math.PI / 2;
          sh.scale.set(dims.w + 0.28, dims.d + 0.28, 1);
          sh.position.y = 0.006;
          sh.renderOrder = 2;
          g.add(sh);
        }
      }
    }
  }

  batch.flush(track);
  out.height = tallest || 2.8;
  return out;

  /** Door leaves, window frames and glass for one opening, in wall-local metres (x along the wall, z towards side a-left). */
  function buildOpening(g: THREE.Group, o: FPOpening, u0: number, u1: number, v0: number, v1: number, h: number, inside: 1 | -1, m: ViewMode) {
    const st = openingStyle(o.style);
    const ow = u1 - u0, oh = v1 - v0, cx = (u0 + u1) / 2;
    const box = (w: number, hh: number, dd: number, x: number, y: number, z: number, material: THREE.Material, cast = true) => {
      const b = new THREE.Mesh(track(new THREE.BoxGeometry(Math.max(0.005, w), Math.max(0.005, hh), Math.max(0.005, dd))), material);
      b.position.set(x, y, z);
      b.castShadow = cast; b.receiveShadow = true;
      g.add(b);
      return b;
    };
    if (o.kind === "window" || (o.kind === "door" && (st?.leaf === "sliding" || o.op === "sliding") && o.style !== "door")) {
      const fw = 0.05, depth = 0.07;
      // Outer frame.
      box(ow, fw, depth, cx, v1 - fw / 2, 0, frameMat());
      box(ow, fw, depth, cx, v0 + fw / 2, 0, frameMat());
      box(fw, oh, depth, u0 + fw / 2, v0 + oh / 2, 0, frameMat());
      box(fw, oh, depth, u1 - fw / 2, v0 + oh / 2, 0, frameMat());
      const ih = oh - 2 * fw, iw = ow - 2 * fw;
      const sash = (x0: number, w: number, z: number) => {
        box(w, 0.035, 0.035, x0 + w / 2, v0 + fw + 0.0175, z, frameMat());
        box(w, 0.035, 0.035, x0 + w / 2, v1 - fw - 0.0175, z, frameMat());
        box(0.035, ih, 0.035, x0 + 0.0175, v0 + fw + ih / 2, z, frameMat());
        box(0.035, ih, 0.035, x0 + w - 0.0175, v0 + fw + ih / 2, z, frameMat());
        box(w - 0.07, ih - 0.07, 0.008, x0 + w / 2, v0 + fw + ih / 2, z, glass(), false);
      };
      if (o.fixed) box(iw, ih, 0.008, cx, v0 + fw + ih / 2, 0, glass(), false);
      else if ((o.op ?? "sliding") === "sliding") {
        // Two sashes on separate tracks, one slid partly open.
        const sw = iw / 2 + 0.04;
        sash(u0 + fw, sw, 0.018);
        sash(u1 - fw - sw - (m === "walk" ? 0 : iw * 0.18), sw, -0.018);
      } else if (iw > 0.9) { sash(u0 + fw, iw / 2, 0); sash(cx, iw / 2, 0); box(0.02, 0.12, 0.03, cx - 0.04, v0 + oh * 0.5, 0.03 * inside, brass()); }
      else sash(u0 + fw, iw, 0);
      if (o.kind === "window" && v0 > 0.05) box(ow + 0.1, 0.03, h + 0.05, cx, v0 - 0.015, inside * 0.03, marble());
      return;
    }
    // Doors: casing on both faces, then the leaf.
    if (st?.leaf === "none") return;
    for (const s of [1, -1] as const) {
      box(0.07, oh + 0.07, 0.02, u0 - 0.035, oh / 2, s * (h + 0.01), casing());
      box(0.07, oh + 0.07, 0.02, u1 + 0.035, oh / 2, s * (h + 0.01), casing());
      box(ow + 0.14, 0.07, 0.02, cx, oh + 0.035, s * (h + 0.01), casing());
    }
    const leafMat = o.style === "entrance" ? darkWood() : o.profile === "alu" || o.style === "bathDoor" ? aluLeaf() : wood();
    const swing = o.swing ?? 1;
    const leaf = (hingeU: number, w: number, dir: 1 | -1, angle: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(hingeU, 0, swing * (h - 0.02));
      pivot.rotation.y = -dir * angle * swing;
      const lb = new THREE.Mesh(track(new THREE.BoxGeometry(w - 0.01, oh - 0.01, 0.04)), leafMat);
      lb.position.set((dir * (w - 0.01)) / 2, (oh - 0.01) / 2, 0);
      lb.castShadow = true; lb.receiveShadow = true;
      pivot.add(lb);
      const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 12, 8)), brass());
      knob.position.set(dir * (w - 0.09), 1.0, 0.035);
      pivot.add(knob);
      g.add(pivot);
    };
    const angle = o.style === "entrance" ? (m === "walk" ? OPEN_ANGLE : 0) : OPEN_ANGLE;
    if (st?.leaf === "double") { leaf(u0, ow / 2, 1, angle); leaf(u1, ow / 2, -1, angle); }
    else if (o.hinge === "b") leaf(u1, ow, -1, angle);
    else leaf(u0, ow, 1, angle);
  }
}

/** The plan's extent on this floor (for fitting cameras and the sun). */
export function floorExtent(plan: FloorPlan) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const n of [...plan.nodes, ...plan.columns]) { x0 = Math.min(x0, n.x); z0 = Math.min(z0, n.z); x1 = Math.max(x1, n.x); z1 = Math.max(z1, n.z); }
  if (!Number.isFinite(x0)) return { cx: 0, cz: 0, span: 6, x0: -3, z0: -3, x1: 3, z1: 3 };
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, span: Math.max(x1 - x0, z1 - z0, 3), x0, z0, x1, z1 };
}
