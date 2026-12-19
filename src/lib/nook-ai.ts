// Client for the in-window assistant (one per studio window) and the
// realistic-picture renderer. When AI_LIVE is false, or the endpoint fails,
// callers fall back to the rule-based guide.
import { AI_LIVE } from "@/lib/ai-config";
import { CATALOG, ROOM_TYPES, catalogItem, clampItem, newItemId, snapToWall, type PlacedItem, type RoomType } from "@/lib/nook-catalog";
import { QUESTIONS, type Answers } from "@/lib/nook-plan";

export { AI_LIVE };
export type AiSection = "concept" | "space" | "plan";

export interface RoomPatch { type?: RoomType; width?: number; length?: number; height?: number }
export interface NewRoom { name: string; type: RoomType; width: number; length: number }

export interface DockActions {
  layout?: PlacedItem[];
  room?: RoomPatch;
  rooms?: NewRoom[];
  colors?: { wall?: string; floor?: string; accent?: string };
  answers?: Partial<Answers>;
}

export interface DockAnswer { reply: string; actions: DockActions; source: "ai" | "rules" }

const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 100) / 100 : undefined);
const roomType = (v: unknown) => (ROOM_TYPES.some((r) => r.id === v) ? (v as RoomType) : undefined);

/** AI layouts name a wall and a position along it; turn that into placed items. */
export function layoutFromAi(raw: unknown, w: number, l: number): PlacedItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PlacedItem[] = [];
  for (const e of raw.slice(0, 30)) {
    if (!e || typeof e !== "object") continue;
    const o = e as Record<string, unknown>;
    const c = typeof o.kind === "string" ? catalogItem(o.kind) : undefined;
    if (!c) continue;
    const along = Math.max(0, Math.min(1, typeof o.along === "number" ? o.along : 0.5));
    const wall = o.wall;
    let p: PlacedItem;
    if (wall === "back" || wall === "front") {
      const z = wall === "back" ? -l / 2 + c.d / 2 : l / 2 - c.d / 2;
      p = { id: newItemId(), kind: c.id, x: -w / 2 + along * w, z, rot: wall === "back" ? 0 : 180 };
    } else if (wall === "left" || wall === "right") {
      const x = wall === "left" ? -w / 2 + c.d / 2 : w / 2 - c.d / 2;
      p = { id: newItemId(), kind: c.id, x, z: -l / 2 + along * l, rot: wall === "left" ? 90 : 270 };
    } else {
      const fx = typeof o.x === "number" ? o.x : w / 2;
      const fz = typeof o.z === "number" ? o.z : l / 2;
      p = { id: newItemId(), kind: c.id, x: fx - w / 2, z: fz - l / 2, rot: typeof o.rot === "number" ? o.rot : 0 };
    }
    out.push(clampItem(p, w, l));
  }
  return out;
}

function cleanActions(a: Record<string, unknown>, room?: { width: number; length: number }): DockActions {
  const out: DockActions = {};
  if (room && Array.isArray(a.layout)) {
    const items = layoutFromAi(a.layout, room.width, room.length);
    if (items.length) out.layout = items;
  }
  if (a.room && typeof a.room === "object") {
    const r = a.room as Record<string, unknown>;
    const p: RoomPatch = { type: roomType(r.type), width: num(r.width, 0.8, 30), length: num(r.length, 0.8, 30), height: num(r.height, 2, 6) };
    if (Object.values(p).some((v) => v !== undefined)) out.room = p;
  }
  if (Array.isArray(a.rooms)) {
    const rooms = a.rooms.slice(0, 20).flatMap((x): NewRoom[] => {
      if (!x || typeof x !== "object") return [];
      const r = x as Record<string, unknown>;
      const type = roomType(r.type) ?? "living";
      const width = num(r.width, 0.8, 30), length = num(r.length, 0.8, 30);
      if (!width || !length) return [];
      return [{ name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 40) : type, type, width, length }];
    });
    if (rooms.length) out.rooms = rooms;
  }
  const colors = { wall: hex(a.wall), floor: hex(a.floor), accent: hex(a.accent) };
  if (colors.wall || colors.floor || colors.accent) out.colors = colors;
  if (a.answers && typeof a.answers === "object") {
    const ans: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(a.answers as Record<string, unknown>)) {
      const q = QUESTIONS.find((x) => x.key === k);
      if (q && q.options.some((o) => o.value === v)) ans[k] = v;
    }
    if (Object.keys(ans).length) out.answers = ans as Partial<Answers>;
  }
  return out;
}

/** Catalogue summary the AI uses to build layouts. */
export const catalogForAi = () => CATALOG.map((c) => `${c.id} ${c.w}x${c.d}m`).join(", ");

async function post<T>(url: string, body: unknown, ms: number): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new Error(data?.error || `status ${res.status}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function askDock(req: { section: AiSection; message: string; image?: string; lang: "en" | "ar"; context: unknown; room?: { width: number; length: number } }): Promise<DockAnswer> {
  if (!AI_LIVE) throw new Error("ai_off");
  const data = await post<Record<string, unknown>>("/api/assistant", { task: "dock", section: req.section, message: req.message, image: req.image, lang: req.lang, context: req.context }, 45000);
  const reply = typeof data.reply === "string" ? data.reply.trim().slice(0, 4000) : "";
  if (!reply) throw new Error("empty");
  return { reply, actions: cleanActions(data, req.room), source: "ai" };
}

export async function renderPicture(req: { prompt: string; image?: string; lang: "en" | "ar" }): Promise<{ image: string; provider: string }> {
  if (!AI_LIVE) throw new Error("ai_off");
  const data = await post<{ image?: string; provider?: string }>("/api/render", req, 120000);
  if (typeof data.image !== "string" || !data.image.startsWith("data:image/")) throw new Error("no_image");
  return { image: data.image, provider: data.provider ?? "" };
}

/** Place a catalogue item at a floor point; wall items snap to a nearby wall. */
export function dropItem(kind: string, x: number, z: number, w: number, l: number): PlacedItem | null {
  if (!catalogItem(kind)) return null;
  return snapToWall(clampItem({ id: newItemId(), kind, x, z, rot: 0 }, w, l), w, l, 0.6);
}
