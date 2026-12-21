import { cleanFinish } from "@/lib/nook-brands";
import { create } from "zustand";
import { CONCEPTS, DEFAULT_CONTENT, type HomeView, type Room, type RoomOption, type SiteContent } from "@/lib/nook-data";
import { DEFAULT_CONTENT_AR, translate, type Lang, type UiKey } from "@/lib/nook-i18n";
import { catalogItem, defaultItems, guessType, ROOM_TYPES, setCustomItems, type CustomItem, type PlacedItem } from "@/lib/nook-catalog";
import { DEFAULT_ANSWERS, type Answers } from "@/lib/nook-plan";
import { cleanPlan, type Plans } from "@/lib/fp-model";
import { ensurePlans } from "@/lib/fp-rooms";
import { tidyHome } from "@/lib/home-layout";
import { UNIT_DEFAULTS } from "@/lib/nook-units";
import { cleanOverrides, type PricingOverrides } from "@/lib/pricing-config";

export const KEY = "nookwise:records";
const VERSION = 3;

export interface ConsultRequest {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  createdAt: string;
  status: "New" | "Contacted";
}

export interface Profile { name: string; email: string }

export interface NookData {
  lang: Lang;
  content: SiteContent;
  contentAr: SiteContent;
  conceptId: string;
  wall: string;
  floor: string;
  accent: string;
  rooms: Room[];
  done: Record<string, boolean>;
  requests: ConsultRequest[];
  profile: Profile | null;
  /** Owner's answers to the choices questionnaire; null until answered. */
  answers: Answers | null;
  /** Furniture the owner added from their own photos. */
  custom: CustomItem[];
  /** Starting point (apartment, villa…), saved whole-home views and the one shown. */
  unitType?: string;
  views?: HomeView[];
  activeView?: string;
  /** Floor plans by floor ("0", "1", …): walls, doors, windows and columns. */
  plans?: Plans;
  /** Simple (guided) or expert (engineer) mode. */
  mode?: "simple" | "expert";
  /** Expert-mode changes to the costing constants for this project. */
  pricing?: PricingOverrides;
  /** The start screen was completed (template picked, upload traced or blank plan). */
  started?: boolean;
}

export type SaveState = "idle" | "saved" | "failed" | "unreadable";

const c0 = CONCEPTS[0];
// First visit: the usual apartment (two bedrooms, a bathroom, a kitchen, the reception and a balcony)
// on its tidy sample plan — the same home the start screen's type and counts describe.
const START = tidyHome("apartment", UNIT_DEFAULTS.apartment, "en");
export const DEFAULT_DATA: NookData = {
  lang: "en",
  content: DEFAULT_CONTENT,
  contentAr: DEFAULT_CONTENT_AR,
  conceptId: c0.id,
  wall: c0.wall,
  floor: c0.floor,
  accent: c0.accent,
  rooms: START.rooms,
  plans: START.plans,
  mode: "simple",
  done: {},
  requests: [],
  profile: null,
  answers: null,
  custom: [],
};

function isData(v: unknown): v is NookData {
  if (!v || typeof v !== "object") return false;
  const d = v as Record<string, unknown>;
  return (
    typeof d.content === "object" && d.content !== null &&
    Array.isArray(d.rooms) && Array.isArray(d.requests) &&
    typeof d.done === "object" && typeof d.wall === "string"
  );
}

/** Older rooms have no type or items: infer the type and add a starter layout. */
export function upgradeRoom(r: unknown): Room | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Partial<Room>;
  const num = (v: unknown, d: number) => (typeof v === "number" && v > 0 ? v : d);
  const width = num(o.width, 3), length = num(o.length, 3.5), height = num(o.height, 2.7);
  const name = typeof o.name === "string" ? o.name : "Room";
  const type = ROOM_TYPES.some((t) => t.id === o.type) ? o.type! : guessType(name);
  const items = Array.isArray(o.items)
    ? o.items.filter((i): i is PlacedItem => !!i && typeof i === "object" && typeof (i as PlacedItem).kind === "string" && !!catalogItem((i as PlacedItem).kind))
    : defaultItems(type, width, length);
  const clean = items.map((i) => ({ ...i, rot: typeof i.rot === "number" && Number.isFinite(i.rot) ? ((Math.round(i.rot) % 360) + 360) % 360 : 0 }));
  const pos = typeof o.px === "number" && typeof o.pz === "number" && Number.isFinite(o.px) && Number.isFinite(o.pz) ? { px: o.px, pz: o.pz } : {};
  const finish = cleanFinish(o.finish);
  const level = typeof o.level === "number" && o.level >= 0 && o.level <= 3 ? Math.round(o.level) : undefined;
  const options = Array.isArray(o.options)
    ? o.options.filter((x): x is RoomOption => !!x && typeof x === "object" && typeof x.id === "string" && typeof x.name === "string" && Array.isArray(x.items))
      .map((x) => ({ ...x, items: x.items.filter((i) => !!i && typeof i.kind === "string" && !!catalogItem(i.kind)), finish: cleanFinish(x.finish) }))
    : undefined;
  const loop = Array.isArray(o.loop) && o.loop.length >= 3 && o.loop.every((x) => typeof x === "string") ? { loop: o.loop } : {};
  const origin = o.origin && typeof o.origin === "object" && Number.isFinite(o.origin.x) && Number.isFinite(o.origin.z) ? { origin: { x: o.origin.x, z: o.origin.z } } : {};
  return {
    id: typeof o.id === "string" ? o.id : uid("r"), name, type, width, length, height, items: clean, ...pos, ...loop, ...origin, ...(finish ? { finish } : {}),
    ...(level !== undefined ? { level } : {}), ...(options?.length ? { options, activeOption: options.some((x) => x.id === o.activeOption) ? o.activeOption : options[0].id } : {}),
  };
}

export function upgradeViews(v: unknown): HomeView[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is HomeView => !!x && typeof x === "object" && typeof x.id === "string" && typeof x.name === "string" && !!x.picks && typeof x.picks === "object");
}

export function upgradeCustom(v: unknown): CustomItem[] {
  if (!Array.isArray(v)) return [];
  return v.filter((c): c is CustomItem => !!c && typeof c === "object" && typeof c.id === "string" && typeof c.src === "string" && typeof c.name === "string" && [c.w, c.d, c.h].every((n) => typeof n === "number" && n > 0))
    .map((c) => ({ ...c, wall: !!c.wall, tile: c.tile === true ? true : undefined }));
}

export function upgradePlans(v: unknown): Plans | undefined {
  if (!v || typeof v !== "object") return undefined;
  const out: Plans = {};
  for (const [k, p] of Object.entries(v as Record<string, unknown>)) {
    if (!/^[0-3]$/.test(k)) continue;
    const c = cleanPlan(p);
    if (c) out[k] = c;
  }
  return Object.keys(out).length ? out : undefined;
}

export function upgradeAnswers(v: unknown): Answers | null {
  if (!v || typeof v !== "object") return null;
  return { ...DEFAULT_ANSWERS, ...(v as Partial<Answers>) };
}

/** Saved site text from before the rename and wording change. */
const REBRAND: [string, string][] = [
  ["Nookwise", "Architectly"], ["نوكوايز", "اركيتكتلي"],
  ["From bare walls to move-in ready", "From core & shell to move-in ready"],
  ["turns a shell apartment into", "turns a core-and-shell apartment into"],
  ["من الجدران العارية إلى السكن الجاهز", "من الطوب أو المحارة إلى السكن الجاهز"],
  ["الشقة على العظم", "الشقة على الطوب أو المحارة"],
];
function rebrand<T>(v: T): T {
  let s = JSON.stringify(v);
  for (const [a, b] of REBRAND) s = s.split(a).join(b);
  return JSON.parse(s) as T;
}

type ReadResult = { kind: "empty" } | { kind: "ok"; data: NookData } | { kind: "bad" } | { kind: "unavailable" };

function readStored(): ReadResult {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return { kind: "empty" };
    const parsed = JSON.parse(raw) as { version?: number; data?: unknown };
    const data = parsed && typeof parsed === "object" && "data" in parsed ? parsed.data : parsed;
    if (!isData(data)) return { kind: "bad" };
    // v1 payloads have no lang/contentAr: the defaults fill them in (upgrade, not reject).
    const lang: Lang = data.lang === "ar" ? "ar" : "en";
    const contentAr = data.contentAr && typeof data.contentAr === "object" ? rebrand({ ...DEFAULT_CONTENT_AR, ...data.contentAr }) : DEFAULT_CONTENT_AR;
    const custom = upgradeCustom((data as Partial<NookData>).custom);
    setCustomItems(custom);
    // Give repeated room ids a fresh id so lists never hold two rooms with one key.
    const seen = new Set<string>();
    const rooms = data.rooms.map(upgradeRoom).filter((r): r is Room => r !== null)
      .map((r) => { const id = seen.has(r.id) ? uid("r") : r.id; seen.add(id); return id === r.id ? r : { ...r, id }; });
    const answers = upgradeAnswers((data as Partial<NookData>).answers);
    const views = upgradeViews(data.views);
    // Homes saved before floor plans existed get one (from their room positions).
    const ensured = ensurePlans(rooms, upgradePlans((data as Partial<NookData>).plans), lang);
    const mode = (data as Partial<NookData>).mode === "expert" ? "expert" as const : "simple" as const;
    const pricing = cleanOverrides((data as Partial<NookData>).pricing);
    return { kind: "ok", data: { ...DEFAULT_DATA, ...data, lang, contentAr, rooms: ensured.rooms, answers, custom, views, plans: ensured.plans, mode, pricing, content: rebrand({ ...DEFAULT_CONTENT, ...data.content }) } };
  } catch {
    return { kind: "unavailable" };
  }
}

interface Store extends NookData {
  saveState: SaveState;
  update: (fn: (d: NookData) => NookData) => void;
  reload: () => void;
}

function pick(s: NookData): NookData {
  return {
    lang: s.lang, contentAr: s.contentAr,
    content: s.content, conceptId: s.conceptId, wall: s.wall, floor: s.floor, accent: s.accent,
    rooms: s.rooms, done: s.done, requests: s.requests, profile: s.profile, answers: s.answers, custom: s.custom,
    unitType: s.unitType, views: s.views, activeView: s.activeView,
    plans: s.plans, mode: s.mode, pricing: s.pricing, started: s.started,
  };
}

const initial = readStored();

export const useNook = create<Store>((set, get) => ({
  ...(initial.kind === "ok" ? initial.data : { ...DEFAULT_DATA, unitType: "apartment" }),
  saveState: initial.kind === "bad" ? "unreadable" : initial.kind === "unavailable" ? "failed" : "idle",
  update: (fn) => {
    // Re-read the saved value before writing so another tab's change is kept.
    const fresh = readStored();
    const base = fresh.kind === "ok" ? fresh.data : pick(get());
    const next = fn(base);
    setCustomItems(next.custom);
    set({ ...next });
    if (get().saveState === "unreadable" || fresh.kind === "bad") {
      set({ saveState: "unreadable" });
      return;
    }
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ version: VERSION, data: next }));
      set({ saveState: "saved" });
    } catch {
      set({ saveState: "failed" });
    }
  },
  reload: () => {
    const r = readStored();
    if (r.kind === "ok") set({ ...r.data });
  },
}));

if (typeof window !== "undefined") {
  try {
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) useNook.getState().reload();
    });
  } catch {
    /* storage events unavailable */
  }
}

export function uid(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Current-language helpers. */
export function useLang(): Lang {
  return useNook((s) => s.lang);
}

export function useT() {
  const lang = useNook((s) => s.lang);
  return (key: UiKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
}

/** Site content for the active language; the editor writes to the same one. */
export function useContent(): SiteContent {
  return useNook((s) => (s.lang === "ar" ? s.contentAr : s.content));
}

export function contentKey(lang: Lang): "content" | "contentAr" {
  return lang === "ar" ? "contentAr" : "content";
}
