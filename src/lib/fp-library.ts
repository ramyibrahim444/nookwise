// Small libraries for the plan editor: door and window shapes, column presets
// and the colour of each room type (the same colours on the 2D plan and in 3D).
import type { Bi, RoomType } from "@/lib/nook-catalog";
import type { FPOpening, OpeningKind } from "@/lib/fp-model";

export interface OpeningStyle {
  id: string; kind: OpeningKind; label: Bi; hint: Bi;
  w: number; h: number; sill: number;
  fixed?: boolean; op?: "sliding" | "hinged";
  /** How a door leaf is drawn: one or two hinged leaves, a sliding panel, or none (an open archway). */
  leaf?: "single" | "double" | "sliding" | "none";
  profile?: string;
}

export const OPENING_STYLES: OpeningStyle[] = [
  { id: "door", kind: "door", label: ["Room door", "باب غرفة"], hint: ["90 × 210 cm hinged door.", "باب مفصلي ٩٠ × ٢١٠ سم."], w: 0.9, h: 2.1, sill: 0, op: "hinged", leaf: "single", profile: "flush" },
  { id: "bathDoor", kind: "door", label: ["Bathroom door", "باب حمام"], hint: ["75 × 210 cm, moisture-proof.", "٧٥ × ٢١٠ سم، مقاوم للرطوبة."], w: 0.75, h: 2.1, sill: 0, op: "hinged", leaf: "single", profile: "alu" },
  { id: "double", kind: "door", label: ["Double door", "باب ضلفتين"], hint: ["140 × 220 cm, two leaves.", "١٤٠ × ٢٢٠ سم بضلفتين."], w: 1.4, h: 2.2, sill: 0, op: "hinged", leaf: "double", profile: "mdf" },
  { id: "slidingDoor", kind: "door", label: ["Sliding glass door", "باب زجاج جرار"], hint: ["For balconies and gardens.", "للبلكونات والحدائق."], w: 1.8, h: 2.2, sill: 0, op: "sliding", leaf: "sliding", profile: "glass" },
  { id: "arch", kind: "door", label: ["Open archway", "فتحة بدون باب"], hint: ["An opening with no door leaf.", "فتحة بدون ضلفة."], w: 1.2, h: 2.2, sill: 0, leaf: "none" },
  { id: "entrance", kind: "door", label: ["Entrance door", "باب الشقة"], hint: ["100 × 220 cm armoured door.", "باب مصفح ١٠٠ × ٢٢٠ سم."], w: 1.0, h: 2.2, sill: 0, op: "hinged", leaf: "single", profile: "armoured" },
  { id: "window", kind: "window", label: ["Window", "شباك"], hint: ["140 × 130 cm, sill 90 cm.", "١٤٠ × ١٣٠ سم، الجلسة ٩٠ سم."], w: 1.4, h: 1.3, sill: 0.9, op: "sliding" },
  { id: "wide", kind: "window", label: ["Wide window", "شباك عريض"], hint: ["180 × 160 cm for living rooms.", "١٨٠ × ١٦٠ سم للريسبشن."], w: 1.8, h: 1.6, sill: 0.6, op: "sliding" },
  { id: "french", kind: "window", label: ["French window", "شباك فرنساوي"], hint: ["Floor-to-door-height, hinged.", "من الأرض حتى ارتفاع الباب، مفصلي."], w: 1.2, h: 2.2, sill: 0, op: "hinged" },
  { id: "small", kind: "window", label: ["Small high window", "شباك صغير عالي"], hint: ["60 × 60 cm for bathrooms.", "٦٠ × ٦٠ سم للحمامات."], w: 0.6, h: 0.6, sill: 1.7, op: "hinged" },
  { id: "fixed", kind: "window", label: ["Fixed glass", "زجاج ثابت"], hint: ["Does not open.", "لا يُفتح."], w: 1.2, h: 1.4, sill: 0.8, fixed: true },
];

export const openingStyle = (id: string | undefined) => OPENING_STYLES.find((s) => s.id === id);

/** A new opening of a style, centred at `off` on a wall. */
export function makeOpening(style: OpeningStyle, wall: string, off: number, id: string): FPOpening {
  return {
    id, wall, off, kind: style.kind, style: style.id, w: style.w, h: style.h, sill: style.sill,
    ...(style.fixed ? { fixed: true } : {}), ...(style.op ? { op: style.op } : {}), ...(style.profile ? { profile: style.profile } : {}),
    ...(style.kind === "door" && style.leaf !== "none" && style.leaf !== "sliding" ? { hinge: "a" as const, swing: 1 as const } : {}),
  };
}

export const COLUMN_PRESETS: { id: string; label: Bi; shape: "rect" | "round"; w: number; d: number }[] = [
  { id: "sq30", label: ["Square 30 × 30", "مربع ٣٠ × ٣٠"], shape: "rect", w: 0.3, d: 0.3 },
  { id: "rect25x50", label: ["Rectangular 25 × 50", "مستطيل ٢٥ × ٥٠"], shape: "rect", w: 0.25, d: 0.5 },
  { id: "rect25x80", label: ["Rectangular 25 × 80", "مستطيل ٢٥ × ٨٠"], shape: "rect", w: 0.25, d: 0.8 },
  { id: "round40", label: ["Round Ø 40", "دائري قطر ٤٠"], shape: "round", w: 0.4, d: 0.4 },
];

/** Plan fill colour of each room type (2D plan, legends and 3D floor tint). */
export const ROOM_FILL: Record<RoomType, string> = {
  living: "#f3e2c7", bedroom: "#d9e3f5", kitchen: "#dcecd5", bathroom: "#cfe8ec", dining: "#f2dcd3", corridor: "#ece8e1", balcony: "#e3efd2",
  garden: "#c6e3b3", roof: "#eadfc6", stairs: "#e4ddd1", elevator: "#d8d8d8", laundry: "#d7e5ee", maid: "#e6e0f1", dressing: "#f1e1e8", storage: "#e5e1d9",
};

/** Stronger tone of the same colour for labels, outlines and legend dots. */
export const ROOM_TONE: Record<RoomType, string> = {
  living: "#c98a2e", bedroom: "#3f6fc4", kitchen: "#4f8f3f", bathroom: "#2f8f9d", dining: "#c0604a", corridor: "#8a7f70", balcony: "#6f9a3a",
  garden: "#3f8a2a", roof: "#a8873f", stairs: "#8f7a5c", elevator: "#6b6b6b", laundry: "#4b7fa3", maid: "#7a62b0", dressing: "#b0587e", storage: "#857b6a",
};

/** Typical net size (width × length, m) for a new room of each type. */
export const ROOM_SIZE: Record<RoomType, [number, number]> = {
  living: [4.2, 4.8], bedroom: [3.4, 3.8], kitchen: [2.8, 3.2], bathroom: [1.9, 2.4], dining: [3.2, 3.6], corridor: [1.2, 4], balcony: [3, 1.4], garden: [6, 5],
  roof: [6, 5], stairs: [2.4, 4.8], elevator: [2.2, 2.4], laundry: [1.8, 2.2], maid: [2.6, 3], dressing: [2.2, 2.6], storage: [1.5, 2],
};

/**
 * Where an opening of width `w` fits on a wall of length `L` near `at`, clear of the
 * other openings; narrowed to the largest free gap when it can't fit at full width.
 */
export function fitOnWall(L: number, others: (readonly [number, number])[], at: number, w: number): { off: number; w: number } | null {
  const m = 0.05;
  const busy = [...others].sort((a, b) => a[0] - b[0]);
  const gaps: [number, number][] = [];
  let cur = m;
  for (const [a, b] of busy) { if (a - m > cur) gaps.push([cur, a - m]); cur = Math.max(cur, b + m); }
  if (L - m > cur) gaps.push([cur, L - m]);
  const place = (g: [number, number], width: number) => ({ off: Math.max(g[0] + width / 2, Math.min(g[1] - width / 2, at)), w: width });
  const fits = gaps.filter((g) => g[1] - g[0] >= w);
  if (fits.length) {
    const best = fits.sort((g1, g2) => Math.abs(place(g1, w).off - at) - Math.abs(place(g2, w).off - at))[0];
    return place(best, w);
  }
  const big = gaps.sort((g1, g2) => g2[1] - g2[0] - (g1[1] - g1[0]))[0];
  if (!big || big[1] - big[0] < 0.3) return null;
  return place(big, Math.floor((big[1] - big[0]) * 100) / 100);
}
