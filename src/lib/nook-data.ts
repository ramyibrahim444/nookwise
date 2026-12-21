import type { RoomFinish } from "@/lib/nook-brands";
import { defaultItems, type PlacedItem, type RoomType } from "@/lib/nook-catalog";

// Default content and domain data for Architectly. Admin edits overwrite the
// content parts in the browser store; the plan library stays code-owned.

export interface Benefit { id: string; title: string; body: string }
export interface Faq { id: string; q: string; a: string }
export interface CustomPage { id: string; title: string; body: string; visible: boolean }

export interface SiteContent {
  heroEyebrow: string;
  heroTitle: string;
  heroBody: string;
  benefits: Benefit[];
  faqs: Faq[];
  pages: CustomPage[];
}

export const DEFAULT_CONTENT: SiteContent = {
  heroEyebrow: "From core & shell to move-in ready",
  heroTitle: "Finish your home one confident step at a time.",
  heroBody:
    "Architectly turns a core-and-shell apartment into a plan you can actually follow: a concept you can reshape, a 3D room built from your own measurements, and a checklist that tells you what to buy before every step.",
  benefits: [
    {
      id: "b1",
      title: "A concept that listens",
      body: "Start from a mood, then swap palettes, floors and finishes until it feels like yours. Every change flows into your 3D room and shopping list.",
    },
    {
      id: "b2",
      title: "Your real rooms, in 3D",
      body: "Upload a photo or floor drawing, calibrate against one known wall, measure the rest and see the room take shape in an orbitable 3D view.",
    },
    {
      id: "b3",
      title: "A plan with a shopping list",
      body: "Fifteen finishing stages in the order the trade works, with materials sized to your rooms and your choices, where to buy them, and tips. Export to PDF or Excel.",
    },
  ],
  faqs: [
    {
      id: "f1",
      q: "Do I need an account?",
      a: "No. Everything works straight away. Create a profile when you want your concept, rooms and checklist kept on this device between visits.",
    },
    {
      id: "f2",
      q: "How accurate are the measurements from a photo?",
      a: "As accurate as your reference. Mark one wall or door whose length you know, and every other line is scaled from it. Head-on photos and scaled drawings give the best results; always confirm critical cuts with a tape measure.",
    },
    {
      id: "f3",
      q: "How are material quantities worked out?",
      a: "From your room's floor and wall areas plus a waste allowance. Each line shows the coverage rate used, so you can adjust it for the product you pick.",
    },
    {
      id: "f4",
      q: "Can I talk to a real person?",
      a: "Yes. Every step has a consult button. Leave your email and phone and a finishing advisor reaches back about that exact step.",
    },
    {
      id: "f6",
      q: "My flat is already semi-finished. Does the plan still fit?",
      a: "Yes. Answer the first choices question with \"semi-finished\" and the plan marks plastering, door frames and plumbing first fix as checks instead of work, and drops their materials.",
    },
    {
      id: "f5",
      q: "Can I export my plan?",
      a: "Download the full plan as a PDF to print, or as an Excel workbook to share with a finishing office or track costs.",
    },
  ],
  pages: [],
};

export interface Concept {
  id: string;
  name: string;
  mood: string;
  wall: string;
  floor: string;
  accent: string;
  floorLabel: string;
  wallLabel: string;
}

export const CONCEPTS: Concept[] = [
  { id: "warm-minimal", name: "Warm Minimal", mood: "Soft limewash, pale oak, nothing extra.", wall: "#ece4d8", floor: "#c9a77c", accent: "#9a5b3c", floorLabel: "Pale oak planks", wallLabel: "Limewash sand" },
  { id: "coastal", name: "Quiet Coastal", mood: "Salt-air greens, whitewashed timber, linen.", wall: "#dfe6e1", floor: "#d8c6a8", accent: "#3f7a74", floorLabel: "Whitewashed oak", wallLabel: "Sea-glass green" },
  { id: "terracotta", name: "Terracotta Courtyard", mood: "Clay tiles, warm plaster, olive accents.", wall: "#efd9c4", floor: "#b5603e", accent: "#5d6b3a", floorLabel: "Terracotta tile", wallLabel: "Clay plaster" },
  { id: "urban", name: "Urban Loft", mood: "Microcement, blackened steel, walnut.", wall: "#d4d2cd", floor: "#8d8a84", accent: "#2f2f2f", floorLabel: "Microcement", wallLabel: "Concrete grey" },
];

export const WALL_SWATCHES = ["#ece4d8", "#dfe6e1", "#efd9c4", "#d4d2cd", "#e9e3f0", "#f4efe6", "#cfd8dc", "#e7d3c2"];
export const FLOOR_SWATCHES = ["#c9a77c", "#d8c6a8", "#b5603e", "#8d8a84", "#6f4e37", "#a3826a", "#e2d5c0", "#5b5f63"];

export interface Room {
  id: string; name: string; type: RoomType; width: number; length: number; height: number; items: PlacedItem[];
  /** Position on the whole-home plan (back-left corner, metres). Unset rooms are packed automatically. */
  px?: number; pz?: number;
  /** Chosen paint, floor and wall-tile finishes; unset surfaces use the concept colours. */
  finish?: RoomFinish;
  /** Floor of the home: 0 ground (or the only floor), 1 first, 2 second, 3 roof level. */
  level?: number;
  /** The room's outline on its floor plan: corner node ids, counter-clockwise (see fp-model). */
  loop?: string[];
  /** Plan position (metres) of the room's own origin: the centre of its inner outline. Item x/z are relative to it. */
  origin?: { x: number; z: number };
  /** Saved design options for this room; the room shows the active one. */
  options?: RoomOption[];
  activeOption?: string;
}

/** A saved design of one room: its furniture and finishes. */
export interface RoomOption { id: string; name: string; items: PlacedItem[]; finish?: RoomFinish; savedAt: string }

/** A saved whole-home view: which option each room shows. */
export interface HomeView { id: string; name: string; picks: Record<string, string>; savedAt: string }

const mk = (id: string, name: string, type: RoomType, width: number, length: number, height: number): Room =>
  ({ id, name, type, width, length, height, items: defaultItems(type, width, length) });

export const DEFAULT_ROOMS: Room[] = [
  mk("r2", "Master bedroom", "bedroom", 3.6, 4.0, 2.8),
  mk("r5", "Bedroom 2", "bedroom", 3.2, 3.6, 2.8),
  mk("r3", "Kitchen", "kitchen", 2.8, 3.2, 2.8),
  mk("r4", "Bathroom", "bathroom", 1.9, 2.4, 2.8),
];

export interface RoomTotals { floor: number; wall: number; perimeter: number }

export function roomTotals(rooms: Room[]): RoomTotals {
  return rooms.reduce(
    (t, r) => ({
      floor: t.floor + r.width * r.length,
      wall: t.wall + 2 * (r.width + r.length) * r.height,
      perimeter: t.perimeter + 2 * (r.width + r.length),
    }),
    { floor: 0, wall: 0, perimeter: 0 },
  );
}

/** Rule-based design guide: keyword rules map a request to concept changes. */
export interface GuideReply { text: string; patch: Partial<Pick<Concept, "wall" | "floor" | "accent">>; conceptId?: string }

export function guideReply(input: string): GuideReply {
  const s = input.toLowerCase();
  if (/(bright|light|airy|small)/.test(s)) return { text: "Lighter walls and a pale floor make a small room read bigger. I switched walls to warm white and the floor to whitewashed oak.", patch: { wall: "#f4efe6", floor: "#e2d5c0" } };
  if (/(cosy|cozy|warm)/.test(s)) return { text: "For warmth I moved you to Terracotta Courtyard: clay plaster walls and a terracotta tile floor.", patch: {}, conceptId: "terracotta" };
  if (/(calm|green|nature|coast|sea)/.test(s)) return { text: "Quiet Coastal applied: sea-glass walls with whitewashed timber underfoot.", patch: {}, conceptId: "coastal" };
  if (/(modern|industrial|concrete|loft|dark)/.test(s)) return { text: "Urban Loft applied: concrete-grey walls with a microcement floor.", patch: {}, conceptId: "urban" };
  if (/(wood|oak|timber|walnut)/.test(s)) return { text: "Floor changed to a deeper walnut tone; walls kept as they are.", patch: { floor: "#6f4e37" } };
  if (/(budget|cheap|cost)/.test(s)) return { text: "To save money: paint instead of plaster finishes, laminate instead of solid wood, and tile only wet zones. Your concept colours are unchanged.", patch: {} };
  return { text: "Try words like brighter, cosy, calm, modern, wood or budget — each one adjusts the concept.", patch: {} };
}
