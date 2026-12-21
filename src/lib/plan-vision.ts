// Reads rooms from a picture of a floor plan, in the browser, with no AI service.
//
// How it works: walls are the thick dark strokes of a plan. We find them by
// keeping dark strokes that survive a small erosion (text, furniture and
// dimension lines are thinner), close door gaps by growing the walls a little,
// and then every enclosed light area that does not touch the picture's edge is
// a room. Irregular areas (an L-shaped hall) are split into rectangles. Sizes
// come from one real length the owner confirms (the overall width).
import type { RoomType } from "@/lib/nook-catalog";

export interface Raster { data: Uint8ClampedArray | Uint8Array; width: number; height: number }
/** A detected space in picture pixels (of the analysed raster). */
export interface PxRoom { x0: number; z0: number; x1: number; z1: number; area: number }
export interface PlanReading {
  rooms: PxRoom[];
  /** Size of the analysed raster. */
  width: number; height: number;
  /** Wall thickness in pixels (estimate). */
  wall: number;
  /** Bounding box of all rooms (pixels). */
  box: { x0: number; z0: number; x1: number; z1: number };
}

/** Light (0) / dark (1) mask with Otsu's threshold, capped so pale fills stay light. */
function darkMask(img: Raster) {
  const n = img.width * img.height;
  const lum = new Uint8Array(n);
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < n; i++) {
    const a = img.data[i * 4 + 3] ?? 255;
    // Transparent pixels count as white paper.
    const l = a < 40 ? 255 : Math.round(0.299 * img.data[i * 4] + 0.587 * img.data[i * 4 + 1] + 0.114 * img.data[i * 4 + 2]);
    lum[i] = l;
    hist[l]++;
  }
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = n - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > best) { best = v; thr = t; }
  }
  thr = Math.min(thr, 150);
  const m = new Uint8Array(n);
  for (let i = 0; i < n; i++) m[i] = lum[i] < thr ? 1 : 0;
  return m;
}

/** Min (erode) or max (dilate) over a square of radius r, done as two 1-D passes. */
function morph(src: Uint8Array, w: number, h: number, r: number, dilate: boolean) {
  if (r <= 0) return src.slice();
  const tmp = new Uint8Array(src.length), out = new Uint8Array(src.length);
  const hit = dilate ? 1 : 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    // Count of "hit" pixels in the running window.
    let c = 0;
    for (let x = -r; x <= r; x++) if (x >= 0 && x < w && src[row + x] === hit) c++;
    for (let x = 0; x < w; x++) {
      tmp[row + x] = dilate ? (c > 0 ? 1 : 0) : (c > 0 ? 0 : 1);
      const a = x - r, b = x + r + 1;
      if (a >= 0 && src[row + a] === hit) c--;
      if (b < w && src[row + b] === hit) c++;
    }
  }
  for (let x = 0; x < w; x++) {
    let c = 0;
    for (let y = -r; y <= r; y++) if (y >= 0 && y < h && tmp[y * w + x] === hit) c++;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = dilate ? (c > 0 ? 1 : 0) : (c > 0 ? 0 : 1);
      const a = y - r, b = y + r + 1;
      if (a >= 0 && tmp[a * w + x] === hit) c--;
      if (b < h && tmp[b * w + x] === hit) c++;
    }
  }
  return out;
}

/** Typical wall thickness: the length of dark runs that carry the most ink (ignores 1–2 px lines). */
function wallThicknessPx(m: Uint8Array, w: number, h: number) {
  const mass = new Array<number>(80).fill(0);
  const run = (len: number) => { if (len >= 3 && len < 80) mass[len] += len; };
  for (let y = 0; y < h; y++) { let len = 0; for (let x = 0; x < w; x++) { if (m[y * w + x]) len++; else { run(len); len = 0; } } run(len); }
  for (let x = 0; x < w; x++) { let len = 0; for (let y = 0; y < h; y++) { if (m[y * w + x]) len++; else { run(len); len = 0; } } run(len); }
  // Smooth a little and take the heaviest length.
  let bestL = 0, bestV = 0;
  for (let l = 3; l < 78; l++) {
    const v = mass[l - 1] + mass[l] * 2 + mass[l + 1];
    if (v > bestV) { bestV = v; bestL = l; }
  }
  return bestL || 4;
}

/** The largest axis-aligned rectangle of 1s in a mask region (histogram method). */
function largestRect(mask: Uint8Array, w: number, x0: number, z0: number, x1: number, z1: number) {
  const W = x1 - x0 + 1;
  const hgt = new Int32Array(W);
  let best = { area: 0, x0: 0, z0: 0, x1: 0, z1: 0 };
  for (let y = z0; y <= z1; y++) {
    for (let i = 0; i < W; i++) hgt[i] = mask[y * w + x0 + i] ? hgt[i] + 1 : 0;
    const stack: number[] = [];
    for (let i = 0; i <= W; i++) {
      const cur = i === W ? 0 : hgt[i];
      while (stack.length && hgt[stack[stack.length - 1]] >= cur) {
        const top = stack.pop()!;
        const height = hgt[top];
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        const area = height * (i - left);
        if (area > best.area) best = { area, x0: x0 + left, z0: y - height + 1, x1: x0 + i - 1, z1: y };
      }
      stack.push(i);
    }
  }
  return best;
}

/**
 * Pixels of long straight walls in one direction (runs of at least `minRun`),
 * closed along that direction by `r` so gaps for doors and windows are bridged.
 */
function bridge(m: Uint8Array, w: number, h: number, minRun: number, r: number, horizontal: boolean) {
  const out = new Uint8Array(m.length);
  const N = horizontal ? h : w, L = horizontal ? w : h;
  const at = (line: number, k: number) => (horizontal ? line * w + k : k * w + line);
  const line = new Uint8Array(L), grown = new Uint8Array(L);
  for (let i = 0; i < N; i++) {
    // Keep only long runs.
    line.fill(0);
    let k = 0;
    while (k < L) {
      if (!m[at(i, k)]) { k++; continue; }
      let e = k;
      while (e < L && m[at(i, e)]) e++;
      if (e - k >= minRun) for (let j = k; j < e; j++) line[j] = 1;
      k = e;
    }
    // Close: dilate then erode along the line, only between two wall pieces.
    grown.fill(0);
    let last = -1;
    for (let j = 0; j < L; j++) {
      if (!line[j]) continue;
      if (last >= 0 && j - last > 1 && j - last - 1 <= 2 * r) for (let q = last + 1; q < j; q++) grown[q] = 1;
      grown[j] = 1;
      last = j;
    }
    for (let j = 0; j < L; j++) if (grown[j]) out[at(i, j)] = 1;
  }
  return out;
}

/** Find the rooms on a floor-plan picture. Works best on a clean plan with dark walls; returns none when it can't tell. */
export function readPlan(img: Raster): PlanReading {
  const { width: w, height: h } = img;
  const dark = darkMask(img);
  const T = wallThicknessPx(dark, w, h);
  // Walls: dark strokes at least ~0.6 of a wall thick.
  const er = Math.max(1, Math.floor(T * 0.3));
  const walls = morph(morph(dark, w, h, er, false), w, h, er, true);
  // Close doors and windows: bridge gaps along each straight wall (up to ~20 wall thicknesses, about 4–5 m),
  // without thickening walls sideways. Thin lines (furniture, text, door arcs) are ignored.
  const R = Math.round(T * 10);
  const hz = bridge(walls, w, h, T * 3, R, true);
  const vt = bridge(walls, w, h, T * 3, R, false);
  const g = 1;
  const block = new Uint8Array(w * h);
  for (let i = 0; i < block.length; i++) block[i] = walls[i] || hz[i] || vt[i] ? 1 : 0;
  const grownBlock = morph(block, w, h, g, true);
  block.set(grownBlock);

  // Connected light areas.
  const label = new Int32Array(w * h).fill(-1);
  const comps: { x0: number; z0: number; x1: number; z1: number; area: number; edge: boolean; id: number }[] = [];
  const q = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (block[s] || label[s] >= 0) continue;
    const id = comps.length;
    let head = 0, tail = 0;
    q[tail++] = s; label[s] = id;
    const c = { x0: w, z0: h, x1: 0, z1: 0, area: 0, edge: false, id };
    while (head < tail) {
      const p = q[head++];
      const x = p % w, y = (p - x) / w;
      c.area++;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.z0) c.z0 = y; if (y > c.z1) c.z1 = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) c.edge = true;
      if (x > 0 && !block[p - 1] && label[p - 1] < 0) { label[p - 1] = id; q[tail++] = p - 1; }
      if (x < w - 1 && !block[p + 1] && label[p + 1] < 0) { label[p + 1] = id; q[tail++] = p + 1; }
      if (y > 0 && !block[p - w] && label[p - w] < 0) { label[p - w] = id; q[tail++] = p - w; }
      if (y < h - 1 && !block[p + w] && label[p + w] < 0) { label[p + w] = id; q[tail++] = p + w; }
    }
    comps.push(c);
  }
  const minArea = Math.max(60, w * h * 0.0025);
  const inside = comps.filter((c) => !c.edge && c.area >= minArea);
  // Each area becomes one rectangle, or a few when it is irregular (an L-shaped hall).
  const pad = g + Math.round(T / 2);
  const out: PxRoom[] = [];
  for (const c of inside) {
    const mask = new Uint8Array(w * h);
    for (let y = c.z0; y <= c.z1; y++) for (let x = c.x0; x <= c.x1; x++) if (label[y * w + x] === c.id) mask[y * w + x] = 1;
    let left = c.area;
    for (let k = 0; k < 4 && left >= minArea; k++) {
      const r = largestRect(mask, w, c.x0, c.z0, c.x1, c.z1);
      if (r.area < minArea * 0.8 || Math.min(r.x1 - r.x0, r.z1 - r.z0) < T * 2.5) break;
      for (let y = r.z0; y <= r.z1; y++) for (let x = r.x0; x <= r.x1; x++) mask[y * w + x] = 0;
      left -= r.area;
      // Grow back to the wall centre line on sides that face a wall (not where the area continues).
      const xs = Array.from({ length: 9 }, (_, i) => Math.round(r.x0 + ((r.x1 - r.x0) * (i + 0.5)) / 9));
      const ys = Array.from({ length: 9 }, (_, i) => Math.round(r.z0 + ((r.z1 - r.z0) * (i + 0.5)) / 9));
      // A side is "open" when the same area continues past it (another rectangle of it sits there).
      const taken = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && label[y * w + x] === c.id;
      const openL = ys.filter((y) => taken(r.x0 - 1, y)).length > 4;
      const openR = ys.filter((y) => taken(r.x1 + 1, y)).length > 4;
      const openT = xs.filter((x) => taken(x, r.z0 - 1)).length > 4;
      const openB = xs.filter((x) => taken(x, r.z1 + 1)).length > 4;
      out.push({
        x0: r.x0 - (openL ? 0 : pad), x1: r.x1 + 1 + (openR ? 0 : pad),
        z0: r.z0 - (openT ? 0 : pad), z1: r.z1 + 1 + (openB ? 0 : pad),
        area: r.area,
      });
    }
  }
  const box = out.length
    ? { x0: Math.min(...out.map((r) => r.x0)), z0: Math.min(...out.map((r) => r.z0)), x1: Math.max(...out.map((r) => r.x1)), z1: Math.max(...out.map((r) => r.z1)) }
    : { x0: 0, z0: 0, x1: w, z1: h };
  return { rooms: out, width: w, height: h, wall: T, box };
}

/** A detected room in metres, plan coordinates (x right, z down), with a guessed type. */
export interface MetreRoom { x: number; z: number; w: number; l: number; type: RoomType }

/** Merge edge positions that are within `tol` of each other (so neighbouring rooms share a wall). */
function snapEdges(vals: number[], tol: number) {
  const sorted = [...vals].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const v of sorted) {
    const g = groups[groups.length - 1];
    if (g && v - g[g.length - 1] <= tol) g.push(v); else groups.push([v]);
  }
  const map = new Map<number, number>();
  for (const g of groups) {
    const m = Math.round((g.reduce((s, v) => s + v, 0) / g.length) * 20) / 20;
    for (const v of g) map.set(v, m);
  }
  return (v: number) => map.get(v) ?? Math.round(v * 20) / 20;
}

/** Convert a reading to metres: `mpp` is metres per pixel. Rooms are snapped so shared walls line up. */
export function toMetres(r: PlanReading, mpp: number): MetreRoom[] {
  const raw = r.rooms.map((p) => ({ x0: (p.x0 - r.box.x0) * mpp, z0: (p.z0 - r.box.z0) * mpp, x1: (p.x1 - r.box.x0) * mpp, z1: (p.z1 - r.box.z0) * mpp }));
  const tol = Math.max(0.18, r.wall * mpp * 1.2);
  const sx = snapEdges(raw.flatMap((p) => [p.x0, p.x1]), tol);
  const sz = snapEdges(raw.flatMap((p) => [p.z0, p.z1]), tol);
  const rects = raw
    // Same order as the reading (the review list numbers them); never thinner than 0.6 m.
    .map((p) => ({ x: sx(p.x0), z: sz(p.z0), w: Math.max(0.6, sx(p.x1) - sx(p.x0)), l: Math.max(0.6, sz(p.z1) - sz(p.z0)) }));
  return guessTypes(rects);
}

/** Guess room types from size and shape: the biggest is the reception, small ones are bathrooms, long thin ones corridors. */
export function guessTypes(rects: { x: number; z: number; w: number; l: number }[]): MetreRoom[] {
  const out: MetreRoom[] = rects.map((p) => ({ ...p, type: "bedroom" as RoomType }));
  if (!out.length) return out;
  const area = (p: MetreRoom) => p.w * p.l;
  const byArea = [...out].sort((a, b) => area(b) - area(a));
  byArea[0].type = "living";
  for (const p of out) {
    if (p === byArea[0]) continue;
    const lo = Math.min(p.w, p.l), hi = Math.max(p.w, p.l);
    if (lo < 1.6 && hi / lo >= 2.2) p.type = "corridor";
    else if (area(p) < 6) p.type = "bathroom";
  }
  // One kitchen: a mid-size room next to the reception (or the hall), about 10 m².
  const touches = (a: MetreRoom, b: MetreRoom) => {
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oz = Math.min(a.z + a.l, b.z + b.l) - Math.max(a.z, b.z);
    return (Math.abs(ox) < 0.06 && oz > 0.8) || (Math.abs(oz) < 0.06 && ox > 0.8);
  };
  const hubs = out.filter((p) => p.type === "living" || p.type === "corridor");
  const cands = out.filter((p) => p.type === "bedroom" && area(p) >= 5 && area(p) <= 15);
  const near = cands.filter((p) => hubs.some((hb) => touches(hb, p)));
  const k = (near.length ? near : cands).sort((a, b) => Math.abs(area(a) - 10) - Math.abs(area(b) - 10))[0];
  if (k && out.filter((p) => p.type === "bedroom").length > 1) k.type = "kitchen";
  return out;
}

/** Metres per pixel that gives the rooms a total area of `m2` (a first guess before the owner types a real length). */
export function guessScale(r: PlanReading, m2 = 110) {
  const px = r.rooms.reduce((s, p) => s + (p.x1 - p.x0) * (p.z1 - p.z0), 0);
  return px > 0 ? Math.sqrt(m2 / px) : 0.02;
}
