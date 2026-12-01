import { create } from "zustand";
import { CONCEPTS, DEFAULT_CONTENT, DEFAULT_ROOMS, type Room, type SiteContent } from "@/lib/nook-data";
import { DEFAULT_CONTENT_AR, translate, type Lang, type UiKey } from "@/lib/nook-i18n";
import { catalogItem, defaultItems, guessType, ROOM_TYPES, type PlacedItem } from "@/lib/nook-catalog";
import { DEFAULT_ANSWERS, type Answers } from "@/lib/nook-plan";

const KEY = "nookwise:records";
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
}

export type SaveState = "idle" | "saved" | "failed" | "unreadable";

const c0 = CONCEPTS[0];
export const DEFAULT_DATA: NookData = {
  lang: "en",
  content: DEFAULT_CONTENT,
  contentAr: DEFAULT_CONTENT_AR,
  conceptId: c0.id,
  wall: c0.wall,
  floor: c0.floor,
  accent: c0.accent,
  rooms: DEFAULT_ROOMS,
  done: {},
  requests: [],
  profile: null,
  answers: null,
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
  return { id: typeof o.id === "string" ? o.id : uid("r"), name, type, width, length, height, items };
}

export function upgradeAnswers(v: unknown): Answers | null {
  if (!v || typeof v !== "object") return null;
  return { ...DEFAULT_ANSWERS, ...(v as Partial<Answers>) };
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
    const contentAr = data.contentAr && typeof data.contentAr === "object" ? { ...DEFAULT_CONTENT_AR, ...data.contentAr } : DEFAULT_CONTENT_AR;
    const rooms = data.rooms.map(upgradeRoom).filter((r): r is Room => r !== null);
    const answers = upgradeAnswers((data as Partial<NookData>).answers);
    return { kind: "ok", data: { ...DEFAULT_DATA, ...data, lang, contentAr, rooms, answers, content: { ...DEFAULT_CONTENT, ...data.content } } };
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
    rooms: s.rooms, done: s.done, requests: s.requests, profile: s.profile, answers: s.answers,
  };
}

const initial = readStored();

export const useNook = create<Store>((set, get) => ({
  ...(initial.kind === "ok" ? initial.data : DEFAULT_DATA),
  saveState: initial.kind === "bad" ? "unreadable" : initial.kind === "unavailable" ? "failed" : "idle",
  update: (fn) => {
    // Re-read the saved value before writing so another tab's change is kept.
    const fresh = readStored();
    const base = fresh.kind === "ok" ? fresh.data : pick(get());
    const next = fn(base);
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
