// Procedural surface textures (wood, tiles, marble, fabric, plaster) computed
// with plain math into DataTextures, so the 3D views look like real finishes
// without downloading image files. Textures are neutral (near white) and the
// material colour tints them, so the user's colour choices still apply.
import * as THREE from "three";

export type TexKind = "planks" | "tiles" | "smallTiles" | "marble" | "wood" | "fabric" | "plaster" | "subway" | "grass" | "pavers" | "deck" | "terrazzo" | "concrete" | "hex";

const cache = new Map<TexKind, THREE.DataTexture>();

// Small deterministic value noise.
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, oct = 4) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += amp * noise(x * f, y * f); f *= 2; amp *= 0.5; }
  return v;
}

/** Brightness 0..1 (and optional per-channel tint) for one texel. */
function texel(kind: TexKind, u: number, v: number, n: number): [number, number, number] {
  switch (kind) {
    case "planks": {
      // 4 planks across, staggered ends; per-plank tone, long grain.
      const rows = 4, row = Math.floor(v * rows), fv = v * rows - row;
      const shift = hash(row, 7) * 0.6;
      const pu = (u + shift) % 1, col = Math.floor(pu * 1.5), fu = pu * 1.5 - col;
      const tone = 0.78 + hash(row, col + 3) * 0.2;
      const grain = fbm(u * 3 + row * 9, fv * 40 + row, 3) * 0.18 + Math.sin((fv * 18 + fbm(u * 6, v * 6) * 6)) * 0.035;
      const seam = fv < 0.025 || fv > 0.975 || fu < 0.006 ? 0.55 : 1;
      const b = (tone - 0.08 + grain) * seam;
      return [b, b * 0.98, b * 0.95];
    }
    case "wood": {
      const g = fbm(u * 2, v * 30, 4);
      const ring = Math.sin((v * 22 + g * 5) * Math.PI) * 0.05;
      const b = 0.82 + g * 0.18 + ring;
      return [b, b * 0.97, b * 0.93];
    }
    case "tiles": case "smallTiles": case "subway": {
      const nx = kind === "tiles" ? 2 : kind === "subway" ? 4 : 4, ny = kind === "subway" ? 8 : nx;
      const row = Math.floor(v * ny);
      const uu = kind === "subway" && row % 2 ? (u + 0.5 / nx) % 1 : u;
      const fu = uu * nx - Math.floor(uu * nx), fv = v * ny - row;
      const grout = kind === "tiles" ? 0.012 : 0.03;
      if (fu < grout || fv < grout) return [0.7, 0.69, 0.67];
      const cloud = fbm(u * 6 + Math.floor(uu * nx) * 3, v * 6 + row * 5, 3) * 0.08;
      const b = 0.9 + cloud + hash(Math.floor(uu * nx), row) * 0.04;
      return [b, b, b];
    }
    case "marble": {
      const t = fbm(u * 3, v * 3, 5);
      const vein = Math.pow(Math.abs(Math.sin((u * 4 + v * 2 + t * 4) * Math.PI)), 0.18);
      const b = 0.8 + vein * 0.2 - (1 - vein) * 0.12 + n * 0.02;
      const fu = (u * 2) % 1, fv = (v * 2) % 1;
      if (fu < 0.004 || fv < 0.004) return [0.75, 0.74, 0.72];
      return [b, b * 0.995, b * 0.985];
    }
    case "fabric": {
      const weave = (Math.sin(u * Math.PI * 256) * Math.sin(v * Math.PI * 256)) * 0.04;
      const b = 0.88 + weave + fbm(u * 20, v * 20, 2) * 0.1;
      return [b, b, b];
    }
    case "plaster": {
      const b = 0.94 + fbm(u * 12, v * 12, 4) * 0.06;
      return [b, b, b];
    }
    case "grass": {
      const blade = hash(Math.floor(u * 256), Math.floor(v * 256));
      const b = 0.62 + fbm(u * 10, v * 10, 4) * 0.3 + blade * 0.18;
      return [b * 0.92, b, b * 0.85];
    }
    case "pavers": {
      // Staggered 20 × 10 cm pavers with sand joints.
      const ny = 6, row = Math.floor(v * ny), uu = (u + (row % 2) * 0.125) % 1;
      const fu = uu * 4 - Math.floor(uu * 4), fv = v * ny - row;
      if (fu < 0.03 || fv < 0.05) return [0.62, 0.6, 0.56];
      const b = 0.82 + hash(Math.floor(uu * 4), row) * 0.12 + fbm(u * 14, v * 14, 3) * 0.08;
      return [b, b * 0.98, b * 0.95];
    }
    case "deck": {
      const rows = 8, row = Math.floor(v * rows), fv = v * rows - row;
      const b = (0.8 + hash(row, 2) * 0.15 + fbm(u * 4, fv * 30 + row, 3) * 0.1) * (fv < 0.06 ? 0.5 : 1);
      return [b, b * 0.96, b * 0.92];
    }
    case "terrazzo": {
      const chip = hash(Math.floor(u * 90), Math.floor(v * 90));
      const b = chip > 0.86 ? 0.7 + chip * 0.2 : 0.93 + fbm(u * 8, v * 8, 3) * 0.05;
      const fu = (u * 2) % 1, fv = (v * 2) % 1;
      if (fu < 0.004 || fv < 0.004) return [0.8, 0.8, 0.78];
      return chip > 0.95 ? [b * 0.9, b * 0.85, b * 0.8] : [b, b, b];
    }
    case "concrete": {
      const b = 0.86 + fbm(u * 5, v * 5, 5) * 0.12 - (hash(Math.floor(u * 200), Math.floor(v * 200)) > 0.985 ? 0.15 : 0);
      return [b, b, b * 0.99];
    }
    case "hex": {
      // Hexagon mosaic, 4 across.
      const sx = u * 4, sy = v * 4 * 1.1547;
      const r = Math.floor(sy), q = Math.floor(sx - (r % 2) * 0.5);
      const cx = q + 0.5 + (r % 2) * 0.5, cy = r + 0.5;
      const dx = Math.abs(sx - cx), dy = Math.abs(sy - cy);
      const edge = Math.max(dx * 0.866 + dy * 0.5, dy) > 0.46;
      if (edge) return [0.7, 0.69, 0.67];
      const b = 0.88 + hash(q, r) * 0.1;
      return [b, b, b];
    }
  }
}

/** A tiling texture; set `repeat` per surface to get real-world scale. */
export function texture(kind: TexKind): THREE.DataTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const S = kind === "fabric" ? 128 : 256;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const [r, g, b] = texel(kind, x / S, y / S, hash(x, y));
      const i = (y * S + x) * 4;
      data[i] = Math.max(0, Math.min(255, r * 255));
      data[i + 1] = Math.max(0, Math.min(255, g * 255));
      data[i + 2] = Math.max(0, Math.min(255, b * 255));
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  cache.set(kind, t);
  return t;
}

/** Real-world size (metres) one texture tile covers. */
export const TEX_SIZE: Record<TexKind, number> = {
  planks: 1.2, wood: 0.8, tiles: 1.2, smallTiles: 0.6, subway: 0.6, marble: 1.6, fabric: 0.4, plaster: 2,
  grass: 1.5, pavers: 0.8, deck: 1.2, terrazzo: 1.2, concrete: 2, hex: 0.4,
};

/** Colour factor (0..1 per channel) of a surface at u, v — used to draw catalogue swatches. */
export function swatchTexel(kind: TexKind | "paint", u: number, v: number, x: number, y: number): [number, number, number] {
  if (kind === "paint") { const p = 0.96 + fbm(x / 9, y / 9, 3) * 0.05; return [p, p, p]; }
  return texel(kind, u, v, hash(x, y));
}
