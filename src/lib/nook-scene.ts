// Builds one room as realistic 3D geometry: textured floor and walls with real
// door and window openings, skirting, ceiling, and furniture with rounded,
// textured, shadow-casting parts. Shared by the room editor and the home walk.
import * as THREE from "three";
import type { Room } from "@/lib/nook-data";
import { finish as finishById, type Pick as FinishPick } from "@/lib/nook-brands";
import { clampItem, customTile, isOutdoor, isWet, itemDims, type PlacedItem, type RoomType, type Tone } from "@/lib/nook-catalog";
import { texture, TEX_SIZE, type TexKind } from "@/lib/nook-textures";
import type { RoomDoor, Side } from "@/lib/nook-home";

export type Bag = { dispose: () => void }[];

export interface BuildOptions {
  wall: string;
  floor: string;
  accent: string;
  floorStyle?: string;
  /** Doorways from the home plan; without any, the room gets one door on its front wall. */
  doors: RoomDoor[];
  /** Walk mode: open doorways (no door leaf) and a ceiling. */
  walk?: boolean;
  selectedId?: string | null;
  /** Walls shared with a neighbouring room: no window there. */
  shared?: Side[];
}

export interface BuiltRoom {
  groups: Map<string, THREE.Group>;
  marks: THREE.Object3D[];
  walls: { side: Side; group: THREE.Group }[];
}

interface Win { side: Side; at: number; w: number; h: number; sill: number }

/** Where each room type usually has its window (fraction along the wall, -0.5..0.5). */
const WINDOWS: Record<RoomType, { side: Side; f: number; w: number; h: number; sill: number } | null> = {
  living: { side: "left", f: 0, w: 1.8, h: 1.6, sill: 0.6 },
  bedroom: { side: "right", f: 0, w: 1.4, h: 1.3, sill: 0.9 },
  kitchen: { side: "right", f: 0.05, w: 1.0, h: 1.0, sill: 1.1 },
  bathroom: { side: "back", f: 0.25, w: 0.6, h: 0.45, sill: 1.9 },
  dining: { side: "right", f: 0, w: 1.4, h: 1.4, sill: 0.8 },
  corridor: null,
  balcony: { side: "back", f: 0, w: 2.4, h: 1.9, sill: 0.4 },
  garden: null, roof: null, elevator: null, dressing: null, storage: null,
  stairs: { side: "right", f: 0, w: 1.0, h: 1.6, sill: 0.9 },
  laundry: { side: "back", f: 0.25, w: 0.6, h: 0.6, sill: 1.6 },
  maid: { side: "right", f: 0, w: 1.0, h: 1.2, sill: 0.9 },
};

const TONES: Record<Exclude<Tone, "accent">, { color: string; rough: number; metal?: number; opacity?: number; tex?: TexKind; emissive?: boolean }> = {
  wood: { color: "#b08560", rough: 0.6, tex: "wood" },
  walnut: { color: "#6e4b33", rough: 0.55, tex: "wood" },
  white: { color: "#f4f2ee", rough: 0.4 },
  steel: { color: "#c3c8cd", rough: 0.28, metal: 0.85 },
  dark: { color: "#2b2d31", rough: 0.55 },
  glass: { color: "#cfe8ef", rough: 0.05, opacity: 0.28 },
  stone: { color: "#d9d3c7", rough: 0.5, tex: "plaster" },
  marble: { color: "#f3f0ea", rough: 0.22, tex: "marble" },
  green: { color: "#4b7748", rough: 0.85 },
  fabric: { color: "#c9bfae", rough: 0.95, tex: "fabric" },
  linen: { color: "#ece5d8", rough: 0.95, tex: "fabric" },
  leather: { color: "#8a5a3b", rough: 0.5 },
  brass: { color: "#c9a24a", rough: 0.3, metal: 0.9 },
  mirror: { color: "#e3e9ec", rough: 0.04, metal: 1 },
  light: { color: "#fff4d6", rough: 0.5, emissive: true },
  art: { color: "#d9c7a6", rough: 0.7, tex: "marble" },
  water: { color: "#5fa8c7", rough: 0.05, opacity: 0.82 },
  rattan: { color: "#a57c4f", rough: 0.85, tex: "fabric" },
};
const SOFT = new Set<Tone>(["fabric", "linen", "leather", "accent"]);

const photoCache = new Map<string, THREE.Texture>();
export function photoTexture(src: string, repeat = false) {
  const k = (repeat ? "r:" : "") + src;
  let t = photoCache.get(k);
  if (!t) {
    t = new THREE.TextureLoader().load(src);
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
    photoCache.set(k, t);
  }
  return t;
}

/** Texture, tint and real-world texture size (metres) for a chosen finish, or the fallback. */
export interface SurfaceLook { map: THREE.Texture; color: string; size: number; rough: number }
const TILES_PER_TEX: Partial<Record<TexKind, number>> = { tiles: 2, smallTiles: 4, subway: 4, marble: 2, hex: 4, pavers: 4, terrazzo: 2 };
export function lookFor(pick: FinishPick | undefined, fallback: { tex: TexKind; color: string; rough: number }): SurfaceLook {
  if (pick?.p.startsWith("mine:")) {
    const t = customTile(pick.p.slice(5));
    if (t) return { map: photoTexture(t.src, true), color: "#ffffff", size: t.w, rough: 0.3 };
  }
  const f = finishById(pick?.p);
  if (f && f.tex !== "paint" && pick) {
    const cm = (f.sizeCm?.[0] ?? 60) / 100;
    const size = f.tex === "planks" ? TEX_SIZE.planks * (cm / 1.2) : f.tex === "deck" ? ((f.sizeCm?.[1] ?? 14) / 100) * 8 : f.tex === "grass" || f.tex === "concrete" ? TEX_SIZE[f.tex] : cm * (TILES_PER_TEX[f.tex] ?? 1);
    return { map: texture(f.tex), color: pick.c, size, rough: f.tex === "marble" ? 0.16 : f.tex === "planks" || f.tex === "deck" ? 0.55 : f.tex === "grass" ? 0.95 : f.tex === "concrete" ? 0.6 : 0.28 };
  }
  // A product added by an admin or shop: its colour on the usual surface look.
  if (pick?.p.startsWith("custom:")) return { map: texture(fallback.tex), color: pick.c, size: TEX_SIZE[fallback.tex], rough: fallback.rough };
  return { map: texture(fallback.tex), color: fallback.color, size: TEX_SIZE[fallback.tex], rough: fallback.rough };
}

/** A box with softly rounded edges (cushions, upholstery); UVs are in metres. */
function softBox(w: number, h: number, d: number, r: number) {
  const iw = w / 2 - r, ih = h / 2 - r, c = Math.min(r * 0.6, iw, ih);
  const s = new THREE.Shape();
  s.moveTo(-iw + c, -ih);
  s.lineTo(iw - c, -ih); s.quadraticCurveTo(iw, -ih, iw, -ih + c);
  s.lineTo(iw, ih - c); s.quadraticCurveTo(iw, ih, iw - c, ih);
  s.lineTo(-iw + c, ih); s.quadraticCurveTo(-iw, ih, -iw, ih - c);
  s.lineTo(-iw, -ih + c); s.quadraticCurveTo(-iw, -ih, -iw + c, -ih);
  const depth = Math.max(0.001, d - 2 * r);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

/** A soft studio environment for reflections (no image files). */
export function studioEnvironment() {
  const env = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({ color: "#8f8a82", side: THREE.BackSide }));
  box.position.y = 2.5;
  env.add(box);
  const panel = (w: number, h: number, x: number, y: number, z: number, ry: number, rx: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.97, k * 0.92) }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    env.add(m);
  };
  panel(6, 6, 0, 5.4, 0, 0, Math.PI / 2, 2.2);
  panel(4, 3, -5.9, 2.5, 0, Math.PI / 2, 0, 3);
  panel(3, 2, 5.9, 2, 2, -Math.PI / 2, 0, 1.4);
  return {
    scene: env,
    dispose: () => env.traverse((o) => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    }),
  };
}

/** Scale a geometry's UVs so a texture repeats at real-world size. */
function scaleUV(g: THREE.BufferGeometry, su: number, sv: number) {
  const uv = g.getAttribute("uv") as THREE.BufferAttribute | undefined;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
}

const sideInfo = (side: Side, w: number, l: number) => {
  // len: wall length; pos(a): point on the wall's inner face at offset a; rotY: rotation so local +z faces into the room.
  switch (side) {
    case "back": return { len: w, x: 0, z: -l / 2, rotY: 0 };
    case "front": return { len: w, x: 0, z: l / 2, rotY: Math.PI };
    case "left": return { len: l, x: -w / 2, z: 0, rotY: Math.PI / 2 };
    case "right": return { len: l, x: w / 2, z: 0, rotY: -Math.PI / 2 };
  }
};

/** Wall-local "along" for a room-centred offset (left→right as seen from inside the room). */
const alongFor = (side: Side, at: number) => (side === "front" || side === "left" ? -at : at);

export function buildRoom(parent: THREE.Object3D, room: Room, o: BuildOptions, bag: Bag): BuiltRoom {
  const { width: w, length: l, height: h, type } = room;
  const track = <T extends { dispose: () => void }>(x: T) => { bag.push(x); return x; };
  const mat = (p: THREE.MeshStandardMaterialParameters) => track(new THREE.MeshStandardMaterial(p));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = true, receive = true) => {
    const x = new THREE.Mesh(track(g), m);
    x.castShadow = cast;
    x.receiveShadow = receive;
    return x;
  };

  const wet = isWet(type);
  const outdoor = isOutdoor(type);
  // Garden boundary walls and roof parapets are low; everything else is full height.
  const wallH = outdoor ? (type === "roof" ? 1.1 : 1.8) : h;
  // Floor.
  const fKind: TexKind = outdoor ? "pavers" : type === "bathroom" ? "smallTiles" : wet ? "tiles" : o.floorStyle === "hdf" ? "planks" : o.floorStyle === "marble" ? "marble" : "tiles";
  const fl = lookFor(room.finish?.floor, { tex: fKind, color: outdoor ? (type === "roof" ? "#d2c3ad" : "#b9b1a3") : wet ? "#d9d3c9" : o.floor, rough: fKind === "marble" ? 0.18 : fKind === "planks" ? 0.55 : 0.32 });
  const floorMat = mat({ color: fl.color, map: fl.map, roughness: fl.rough, metalness: 0 });
  const fg = new THREE.PlaneGeometry(w, l);
  scaleUV(fg, w / fl.size, l / fl.size);
  const floorMesh = mesh(fg, floorMat, false);
  floorMesh.rotation.x = -Math.PI / 2;
  parent.add(floorMesh);

  // Open-air spaces and stairwells have no ceiling (the stairs rise into the well).
  if (o.walk && !outdoor && type !== "stairs") {
    const cg = new THREE.PlaneGeometry(w, l);
    const ceil = mesh(cg, mat({ color: "#fbfaf7", roughness: 0.95 }), false);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = h;
    parent.add(ceil);
    // Gypsum-board cove around the edge.
    const cove = mat({ color: "#f7f5f0", roughness: 0.9 });
    for (const s of ["back", "front", "left", "right"] as Side[]) {
      const si = sideInfo(s, w, l);
      const g = new THREE.Group();
      g.position.set(si.x, 0, si.z);
      g.rotation.y = si.rotY;
      const b = mesh(new THREE.BoxGeometry(si.len, 0.12, 0.35), cove, false);
      b.position.set(0, h - 0.06, 0.175);
      g.add(b);
      parent.add(g);
    }
  }

  // Walls.
  const plaster = texture("plaster");
  const paint = room.finish?.wall?.c ?? o.wall;
  const wallMat = mat({ color: paint, map: plaster, roughness: 0.92 });
  const tl = lookFor(room.finish?.tile, type === "bathroom" ? { tex: "tiles", color: "#eceae6", rough: 0.25 } : { tex: "subway", color: "#f1f3f3", rough: 0.25 });
  const tileMat = mat({ color: tl.color, map: tl.map, roughness: tl.rough });
  // Bathroom wall tiles are 30×60-ish by default: the "tiles" texture at 0.6 m.
  const tileSize = room.finish?.tile ? tl.size : type === "bathroom" ? 0.6 : TEX_SIZE.subway;
  const skirtMat = mat({ color: wet ? "#e6e2db" : "#efece6", roughness: 0.6 });
  const frameMat = mat({ color: "#f3f0ea", roughness: 0.5 });
  const leafMat = mat({ color: "#b08560", map: texture("wood"), roughness: 0.55 });
  const glassMat = mat({ color: "#dff1f7", roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.25, emissive: new THREE.Color("#cfe9ff"), emissiveIntensity: 0.25 });
  const th = o.walk ? 0.05 : 0.12;
  // Walk mode builds walls inward so two touching rooms each see their own finish.
  const wz = o.walk ? th / 2 : -th / 2, inner = o.walk ? th : 0;
  const winDef = WINDOWS[type];
  const doors = o.doors.length ? o.doors : [{ side: "front" as Side, at: -w / 2 + Math.min(0.75, w / 2), width: 0.9, to: "" }];
  const walls: BuiltRoom["walls"] = [];

  for (const side of ["back", "front", "left", "right"] as Side[]) {
    const si = sideInfo(side, w, l);
    const g = new THREE.Group();
    g.position.set(si.x, 0, si.z);
    g.rotation.y = si.rotY;
    // Openings along this wall, in wall-local coordinates (-len/2..len/2, left→right from inside).
    const holes: { a: number; b: number; bottom: number; top: number; door: boolean }[] = [];
    for (const d of doors.filter((x) => x.side === side)) {
      const c = alongFor(side, d.at);
      holes.push({ a: c - d.width / 2, b: c + d.width / 2, bottom: 0, top: outdoor ? wallH : Math.min(2.1, h - 0.1), door: true });
    }
    const win: Win | null = winDef && winDef.side === side && !o.shared?.includes(side) ? { side, at: winDef.f * si.len, w: Math.min(winDef.w, si.len - 0.6), h: winDef.h, sill: Math.min(winDef.sill, h - winDef.h - 0.15) } : null;
    if (win && !holes.some((x) => x.a < win.at + win.w / 2 + 0.1 && x.b > win.at - win.w / 2 - 0.1)) {
      holes.push({ a: win.at - win.w / 2, b: win.at + win.w / 2, bottom: win.sill, top: win.sill + win.h, door: false });
    }
    holes.sort((x, y) => x.a - y.a);
    const solid = side === "back" || side === "left" || o.walk;
    const surf = type === "bathroom" ? tileMat : wallMat;
    const piece = (a: number, b: number, y0: number, y1: number) => {
      if (b - a < 0.005 || y1 - y0 < 0.005) return;
      const bg = new THREE.BoxGeometry(b - a, y1 - y0, th);
      const ts = type === "bathroom" ? tileSize : TEX_SIZE.plaster;
      scaleUV(bg, (b - a) / ts, (y1 - y0) / ts);
      const m = mesh(bg, surf, true, true);
      m.position.set((a + b) / 2, (y0 + y1) / 2, wz);
      g.add(m);
    };
    let cur = -si.len / 2;
    for (const ho of holes) {
      piece(cur, ho.a, 0, wallH);
      piece(ho.a, ho.b, ho.top, wallH);
      if (ho.bottom > 0) piece(ho.a, ho.b, 0, ho.bottom);
      // Frame / casing and glass or door leaf.
      const fw = 0.06;
      const ow = ho.b - ho.a, oh = ho.top - ho.bottom;
      if (outdoor) { cur = ho.b; continue; }
      for (const [fx, fy, fwid, fhei] of [[ho.a - fw / 2, ho.bottom + oh / 2, fw, oh + fw], [ho.b + fw / 2, ho.bottom + oh / 2, fw, oh + fw], [(ho.a + ho.b) / 2, ho.top + fw / 2, ow + fw * 2, fw]] as const) {
        const f = mesh(new THREE.BoxGeometry(fwid, fhei, th + 0.03), frameMat);
        f.position.set(fx, fy, wz);
        g.add(f);
      }
      if (!ho.door) {
        const sill = mesh(new THREE.BoxGeometry(ow + 0.1, 0.03, th + 0.08), mat({ color: "#e9e4da", map: texture("marble"), roughness: 0.25 }));
        sill.position.set((ho.a + ho.b) / 2, ho.bottom, wz + 0.03);
        g.add(sill);
        const gl = mesh(new THREE.BoxGeometry(ow, oh, 0.01), glassMat, false, false);
        gl.position.set((ho.a + ho.b) / 2, ho.bottom + oh / 2, wz);
        g.add(gl);
        const mull = mesh(new THREE.BoxGeometry(0.04, oh, 0.05), mat({ color: "#3a3c40", roughness: 0.4, metalness: 0.6 }));
        mull.position.set((ho.a + ho.b) / 2, ho.bottom + oh / 2, wz);
        g.add(mull);
      } else if (!o.walk && !outdoor) {
        const leaf = mesh(new THREE.BoxGeometry(ow - 0.02, oh - 0.01, 0.04), leafMat);
        leaf.position.set((ho.a + ho.b) / 2, oh / 2, -th / 2);
        g.add(leaf);
        const knob = mesh(new THREE.SphereGeometry(0.03, 12, 8), mat({ color: "#c9a24a", metalness: 0.9, roughness: 0.3 }));
        knob.position.set(ho.b - 0.1, 1.0, -th / 2 + 0.04);
        g.add(knob);
      }
      cur = ho.b;
    }
    piece(cur, si.len / 2, 0, wallH);
    if (outdoor) {
      // Coping stone on top of the parapet / boundary wall.
      const cap = mesh(new THREE.BoxGeometry(si.len, 0.05, th + 0.08), mat({ color: "#e9e4da", map: texture("marble"), roughness: 0.3 }));
      cap.position.set(0, wallH + 0.025, wz);
      g.add(cap);
    }
    // Skirting and (kitchen) splash-back tiles.
    if (type !== "bathroom" && !outdoor) {
      let c2 = -si.len / 2;
      for (const ho of [...holes.filter((x) => x.door), { a: si.len / 2, b: si.len / 2 }]) {
        if (ho.a - c2 > 0.01) {
          const sk = mesh(new THREE.BoxGeometry(ho.a - c2, 0.08, 0.015), skirtMat, false);
          sk.position.set((c2 + ho.a) / 2, 0.04, inner + 0.0075);
          g.add(sk);
        }
        c2 = ho.b;
      }
    }
    if (type === "kitchen" && side === "back") {
      const sg = new THREE.BoxGeometry(si.len, 0.65, 0.01);
      scaleUV(sg, si.len / tileSize, 0.65 / tileSize);
      const sb = mesh(sg, tileMat, false);
      sb.position.set(0, 1.225, inner + 0.006);
      g.add(sb);
    }
    g.userData.solid = solid;
    parent.add(g);
    walls.push({ side, group: g });
  }

  // Furniture.
  const makeItem = itemMaker(track, o.accent);
  const selMat = track(new THREE.LineBasicMaterial({ color: "#ea580c" }));
  const groups = new Map<string, THREE.Group>();
  const marks: THREE.Object3D[] = [];
  for (const raw of room.items) {
    const it: PlacedItem = clampItem(raw, w, l);
    const built = makeItem(it);
    if (!built) continue;
    const { g, dims, top } = built;
    g.position.set(it.x, 0, it.z);
    g.rotation.y = (it.rot * Math.PI) / 180;
    g.userData.itemId = it.id;
    g.userData.box = { w: dims.w, d: dims.d, top };
    if (it.id === o.selectedId) {
      const bg = track(new THREE.BoxGeometry(dims.w + 0.06, top + 0.04, dims.d + 0.06));
      const e = new THREE.LineSegments(track(new THREE.EdgesGeometry(bg)), selMat);
      e.position.y = (top + 0.04) / 2;
      g.add(e);
      marks.push(e);
    }
    parent.add(g);
    groups.set(it.id, g);
  }
  return { groups, marks, walls };
}

/**
 * Builds placed items: the chosen type's shape, scaled to the chosen size,
 * with the chosen colour on the item's main surface. Shared by the room views,
 * the walk-through and catalogue pictures.
 */
export function itemMaker(track: <T extends { dispose: () => void }>(x: T) => T, accent: string) {
  const mat = (p: THREE.MeshStandardMaterialParameters) => track(new THREE.MeshStandardMaterial(p));
  const cache = new Map<string, THREE.Material>();
  const toneMat = (tn: Tone, override?: string) => {
    const key = `${tn}|${override ?? ""}`;
    let m = cache.get(key);
    if (m) return m;
    if (tn === "accent") m = mat({ color: override ?? accent, map: texture("fabric"), roughness: 0.9 });
    else {
      const d = TONES[tn];
      m = mat({
        color: override ?? (tn === "art" ? accent : d.color), roughness: d.rough, metalness: d.metal ?? 0,
        ...(d.tex ? { map: texture(d.tex) } : {}),
        ...(d.opacity !== undefined ? { transparent: true, opacity: d.opacity } : {}),
        ...(d.emissive ? { emissive: new THREE.Color(d.color), emissiveIntensity: 2.2 } : {}),
      });
    }
    cache.set(key, m);
    return m;
  };
  return (it: Pick<PlacedItem, "kind" | "variant" | "size" | "color">) => {
    const dims = itemDims(it);
    if (!dims) return null;
    const { c } = dims;
    const g = new THREE.Group();
    const body = new THREE.Group();
    const sx = dims.w / dims.baseW, sy = dims.h / dims.baseH, sz = dims.d / dims.baseD;
    body.scale.set(sx, sy, sz);
    body.position.y = dims.lo * (1 - sy);
    g.add(body);
    const mainTone: Tone | undefined = c.main ?? (c.parts.some((p) => p[7] === "accent") ? "accent" : undefined);
    const color = it.color && /^#[0-9a-f]{6}$/i.test(it.color) ? it.color : undefined;
    if (c.photo) {
      const ph = c.photo.h;
      const pm = mat({ map: photoTexture(c.photo.src), roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide });
      const p = new THREE.Mesh(track(new THREE.PlaneGeometry(c.w, ph)), pm);
      p.castShadow = true;
      p.position.set(0, ph / 2, c.photo.wall ? -c.d / 2 + Math.min(0.02, c.d / 2) : 0);
      body.add(p);
      const sh = new THREE.Mesh(track(new THREE.CircleGeometry(0.5, 32)), track(new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.16, depthWrite: false })));
      sh.rotation.x = -Math.PI / 2;
      sh.scale.set(c.w * 0.95, c.d * 0.95, 1);
      sh.position.y = 0.004;
      body.add(sh);
    }
    for (const part of dims.parts) {
      const [shape, pw, ph, pd, px, py, pz, tone] = part;
      const ry = part.length > 8 ? (part as readonly unknown[])[8] as number : 0;
      const m = toneMat(tone, color && tone === mainTone ? color : undefined);
      let geo: THREE.BufferGeometry;
      if (shape === "box") {
        const r = Math.min(0.05, Math.min(pw, ph, pd) / 2 - 0.002);
        const soft = SOFT.has(tone) && r > 0.01;
        geo = track(soft ? softBox(pw, ph, pd, r) : new THREE.BoxGeometry(pw, ph, pd));
        const tx = TONES[tone as Exclude<Tone, "accent">]?.tex ?? (tone === "accent" ? "fabric" : undefined);
        if (tx && soft) scaleUV(geo, 1 / TEX_SIZE[tx], 1 / TEX_SIZE[tx]);
        else if (tx) scaleUV(geo, Math.max(pw, pd) / TEX_SIZE[tx], ph / TEX_SIZE[tx]);
      } else if (shape === "cyl") geo = track(new THREE.CylinderGeometry(pw / 2, pw / 2, ph, 32));
      else geo = track(new THREE.SphereGeometry(1, 24, 16));
      const x = new THREE.Mesh(geo, m);
      x.castShadow = tone !== "glass" && tone !== "light" && tone !== "water";
      x.receiveShadow = tone !== "light";
      if (shape === "ball") x.scale.set(pw / 2, ph / 2, pd / 2);
      x.position.set(px, py, pz);
      if (ry) x.rotation.y = ry;
      body.add(x);
    }
    return { g, dims, top: dims.lo + dims.h };
  };
}

/** Scene-wide lighting and image settings for a realistic look. */
export function setupRenderer(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xb8a48c, 1.1));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(-5, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  return sun;
}

/** Fit the sun's shadow box around an area (metres) centred on cx, cz. */
export function fitSun(sun: THREE.DirectionalLight, cx: number, cz: number, span: number) {
  const s = span / 2 + 1;
  const cam = sun.shadow.camera;
  cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s;
  cam.near = 0.5; cam.far = 40;
  cam.updateProjectionMatrix();
  sun.position.set(cx - 5, 9, cz + 4);
  sun.target.position.set(cx, 0, cz);
}
