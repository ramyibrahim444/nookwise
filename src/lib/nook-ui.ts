import { create } from "zustand";

export type StudioTab = "concept" | "space" | "plan";

interface UiState {
  adminOpen: boolean;
  accountOpen: boolean;
  consultTopic: string | null;
  studioTab: StudioTab;
  guideDraft: string;
  set: (p: Partial<Omit<UiState, "set">>) => void;
}

export const useUi = create<UiState>((set) => ({
  adminOpen: false,
  accountOpen: false,
  consultTopic: null,
  studioTab: "concept",
  guideDraft: "",
  set: (p) => set(p),
}));

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  el.focus({ preventScroll: true });
}
