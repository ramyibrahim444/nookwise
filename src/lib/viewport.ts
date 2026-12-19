import { create } from "zustand";

// Runtime device profile. Re-measured on resize, rotation and pointer changes so
// the layout (navigation, 3D stage height, AI panel) adapts without a reload.
export type DeviceSize = "phone" | "tablet" | "desktop";

export interface Viewport {
  w: number;
  h: number;
  size: DeviceSize;
  touch: boolean;
  landscape: boolean;
  /** Short landscape phone: hide labels and shrink chrome. */
  compact: boolean;
}

function measure(): Viewport {
  if (typeof window === "undefined") return { w: 1280, h: 800, size: "desktop", touch: false, landscape: true, compact: false };
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 800;
  const touch = !!window.matchMedia?.("(pointer: coarse)").matches;
  const size: DeviceSize = w < 640 ? "phone" : w < 1024 ? "tablet" : "desktop";
  const landscape = w > h;
  return { w, h, size, touch, landscape, compact: landscape && h < 500 };
}

/** Height of the 3D room stage and walk-through for this screen. */
export function stageHeights(v: Viewport): { stage: number; walk: number } {
  const clamp = (n: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, n)));
  if (v.compact) return { stage: clamp(v.h - 90, 220, 420), walk: clamp(v.h - 70, 240, 460) };
  if (v.size === "phone") return { stage: clamp(v.h * 0.5, 280, 460), walk: clamp(v.h * 0.6, 320, 560) };
  if (v.size === "tablet") return { stage: clamp(v.h * 0.55, 360, 560), walk: clamp(v.h * 0.62, 400, 640) };
  return { stage: clamp(v.h * 0.58, 420, 560), walk: clamp(v.h * 0.66, 460, 680) };
}

function apply(v: Viewport) {
  const el = document.documentElement;
  const { stage, walk } = stageHeights(v);
  el.dataset.device = v.size;
  el.dataset.touch = v.touch ? "yes" : "no";
  el.style.setProperty("--stage-h", `${stage}px`);
  el.style.setProperty("--walk-h", `${walk}px`);
  el.style.setProperty("--nav-h", v.size === "desktop" ? "0px" : v.compact ? "48px" : "64px");
}

export const useViewport = create<Viewport>(() => measure());

let started = false;
/** Starts listening once; safe to call from any component. */
export function startViewport() {
  if (started || typeof window === "undefined") return;
  started = true;
  let raf = 0;
  const update = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const next = measure();
      const cur = useViewport.getState();
      if (next.w !== cur.w || next.h !== cur.h || next.touch !== cur.touch) useViewport.setState(next);
      apply(next);
    });
  };
  // Re-measure now: the window may have changed since this module loaded.
  const first = measure();
  useViewport.setState(first);
  apply(first);
  window.addEventListener("resize", update);
  window.addEventListener("orientationchange", update);
  try { window.matchMedia?.("(pointer: coarse)").addEventListener?.("change", update); } catch { /* older browsers */ }
}
