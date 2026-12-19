import { create } from "zustand";
import type { AiSection, DockActions } from "@/lib/nook-ai";

export interface DockMsg {
  id: string;
  who: "you" | "ai" | "guide";
  text: string;
  /** Photo the user attached (data URL). */
  image?: string;
  /** Generated realistic picture (data URL). */
  picture?: string;
  actions?: DockActions;
  state?: "applied" | "undone";
  undo?: () => void;
  error?: boolean;
}

interface Pending { section: AiSection; text: string; picture: boolean; nonce: number }

interface DockState {
  open: boolean;
  logs: Record<AiSection, DockMsg[]>;
  pending: Pending | null;
  setOpen: (open: boolean) => void;
  push: (section: AiSection, m: DockMsg) => void;
  patch: (section: AiSection, id: string, p: Partial<DockMsg>) => void;
  clear: (section: AiSection) => void;
  /** Open the assistant for a window and send a request straight away. */
  ask: (section: AiSection, text: string, picture?: boolean) => void;
  take: () => Pending | null;
}

export const useDock = create<DockState>((set, get) => ({
  open: false,
  logs: { concept: [], space: [], plan: [] },
  pending: null,
  setOpen: (open) => set({ open }),
  push: (section, m) => set((s) => ({ logs: { ...s.logs, [section]: [...s.logs[section], m].slice(-30) } })),
  patch: (section, id, p) => set((s) => ({ logs: { ...s.logs, [section]: s.logs[section].map((m) => (m.id === id ? { ...m, ...p } : m)) } })),
  clear: (section) => set((s) => ({ logs: { ...s.logs, [section]: [] } })),
  ask: (section, text, picture = false) => set({ open: true, pending: { section, text, picture, nonce: Date.now() } }),
  take: () => {
    const p = get().pending;
    if (p) set({ pending: null });
    return p;
  },
}));

let n = 0;
export const msgId = () => `m${Date.now().toString(36)}${(n++).toString(36)}`;
