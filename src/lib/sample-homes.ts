import { defaultItems, type RoomType } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import type { Bi } from "@/lib/market-data";

// Typical Egyptian apartment layouts to start from. Sizes are internal clear
// dimensions in metres; positions are left to the automatic plan packing.
export interface SampleHome { id: string; name: Bi; note: Bi; rooms: { name: Bi; type: RoomType; w: number; l: number }[] }

export const SAMPLE_HOMES: SampleHome[] = [
  {
    id: "two-bed", name: ["2-bedroom apartment · ~110 m²", "شقة غرفتين · ~١١٠ م²"], note: ["The most common new-compound layout.", "التوزيع الأشهر في الكمبوندات الجديدة."],
    rooms: [
      { name: ["Reception", "الريسبشن"], type: "living", w: 5.6, l: 4.6 },
      { name: ["Master bedroom", "غرفة النوم الرئيسية"], type: "bedroom", w: 4.0, l: 3.8 },
      { name: ["Bedroom 2", "غرفة نوم ٢"], type: "bedroom", w: 3.4, l: 3.4 },
      { name: ["Kitchen", "المطبخ"], type: "kitchen", w: 3.0, l: 2.8 },
      { name: ["Bathroom", "الحمام"], type: "bathroom", w: 2.4, l: 1.9 },
      { name: ["Corridor", "الطرقة"], type: "corridor", w: 1.2, l: 4.0 },
      { name: ["Balcony", "البلكونة"], type: "balcony", w: 3.0, l: 1.4 },
    ],
  },
  {
    id: "three-bed", name: ["3-bedroom family apartment · ~165 m²", "شقة عائلية ٣ غرف · ~١٦٥ م²"], note: ["Two bathrooms and a separate dining area.", "حمامان ومنطقة سفرة منفصلة."],
    rooms: [
      { name: ["Living room", "المعيشة"], type: "living", w: 6.4, l: 5.0 },
      { name: ["Dining", "السفرة"], type: "dining", w: 4.0, l: 3.5 },
      { name: ["Master bedroom", "غرفة النوم الرئيسية"], type: "bedroom", w: 4.5, l: 4.0 },
      { name: ["Bedroom 2", "غرفة نوم ٢"], type: "bedroom", w: 3.8, l: 3.5 },
      { name: ["Bedroom 3", "غرفة نوم ٣"], type: "bedroom", w: 3.5, l: 3.2 },
      { name: ["Kitchen", "المطبخ"], type: "kitchen", w: 3.6, l: 3.0 },
      { name: ["Master bathroom", "حمام الماستر"], type: "bathroom", w: 2.6, l: 2.0 },
      { name: ["Guest bathroom", "حمام الضيوف"], type: "bathroom", w: 2.0, l: 1.6 },
      { name: ["Corridor", "الطرقة"], type: "corridor", w: 1.2, l: 6.0 },
      { name: ["Balcony", "البلكونة"], type: "balcony", w: 4.0, l: 1.5 },
    ],
  },
  {
    id: "studio", name: ["Studio · ~55 m²", "ستوديو · ~٥٥ م²"], note: ["Open living and sleeping area.", "معيشة ونوم في مساحة مفتوحة."],
    rooms: [
      { name: ["Living & sleeping", "المعيشة والنوم"], type: "living", w: 6.0, l: 4.5 },
      { name: ["Kitchenette", "مطبخ صغير"], type: "kitchen", w: 2.6, l: 2.2 },
      { name: ["Bathroom", "الحمام"], type: "bathroom", w: 2.0, l: 1.7 },
      { name: ["Balcony", "البلكونة"], type: "balcony", w: 2.5, l: 1.2 },
    ],
  },
];

export function sampleRooms(h: SampleHome, lang: "en" | "ar"): Room[] {
  return h.rooms.map((r, i) => ({
    id: `r${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 5)}`,
    name: r.name[lang === "ar" ? 1 : 0], type: r.type, width: r.w, length: r.l, height: 2.8, items: defaultItems(r.type, r.w, r.l),
  }));
}

export const homeArea = (h: SampleHome) => h.rooms.reduce((a, r) => a + r.w * r.l, 0);

/** Simple schematic: rooms packed left to right in rows, 1 m = `scale` px, with labels. */
export function schematicSvg(h: SampleHome, lang: "en" | "ar", scale = 28): string {
  const maxW = 14;
  let x = 0, y = 0, rowH = 0;
  const boxes = h.rooms.map((r) => {
    if (x + r.w > maxW) { x = 0; y += rowH; rowH = 0; }
    const b = { ...r, x, y };
    x += r.w; rowH = Math.max(rowH, r.l);
    return b;
  });
  const W = maxW * scale + 20, H = (y + rowH) * scale + 20;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const rects = boxes.map((b) => {
    const bx = 10 + b.x * scale, by = 10 + b.y * scale, bw = b.w * scale, bl = b.l * scale;
    return `<rect x="${bx}" y="${by}" width="${bw}" height="${bl}" fill="#fbf8f3" stroke="#3b3b3b" stroke-width="3"/>`
      + `<text x="${bx + bw / 2}" y="${by + bl / 2 - 2}" font-size="10" text-anchor="middle" font-family="sans-serif" fill="#333">${esc(b.name[lang === "ar" ? 1 : 0])}</text>`
      + `<text x="${bx + bw / 2}" y="${by + bl / 2 + 11}" font-size="9" text-anchor="middle" font-family="sans-serif" fill="#777">${b.w}×${b.l}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${rects}</svg>`;
}
