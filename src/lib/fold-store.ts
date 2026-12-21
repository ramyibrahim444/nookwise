import { create } from "zustand";

/**
 * Which collapsible studio sections are open (by id); missing = the section's default.
 * `reveal` opens a section and asks it to scroll into view (it does once it is on screen).
 */
interface FoldState {
  open: Record<string, boolean>;
  jump: { id: string; n: number } | null;
  set: (id: string, v: boolean) => void;
  setAll: (ids: string[], v: boolean) => void;
  reveal: (id: string) => void;
  landed: () => void;
}
export const useFolds = create<FoldState>((set) => ({
  open: {},
  jump: null,
  set: (id, v) => set((s) => ({ open: { ...s.open, [id]: v } })),
  setAll: (ids, v) => set((s) => ({ open: { ...s.open, ...Object.fromEntries(ids.map((id) => [id, v])) } })),
  reveal: (id) => set((s) => ({ open: { ...s.open, [id]: true }, jump: { id, n: (s.jump?.n ?? 0) + 1 } })),
  landed: () => set({ jump: null }),
}));
