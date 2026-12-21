import { create } from "zustand";

export type StudioTab = "concept" | "space" | "plan";

/** The studio flow: start → floor plan → 3D & design → estimate → finishing steps → outputs. */
export type StudioStep = "start" | "plan" | "design" | "estimate" | "steps" | "outputs";
export const STEP_VIEW: Record<StudioStep, "design" | "rooms" | "plan"> = { start: "design", plan: "design", design: "rooms", estimate: "plan", steps: "plan", outputs: "plan" };

/** Top-level tabs of the portal. Admin-made pages are "page:<id>". */
export type View = "home" | "design" | "rooms" | "plan" | "services" | "help" | "account" | "admin" | `page:${string}`;

export interface ServiceFilter { cat: string; service: string; area: string; q: string; minRating: number; verified: boolean; sort: "rating" | "hires" | "price" | "soonest"; date: string }
export const EMPTY_FILTER: ServiceFilter = { cat: "", service: "", area: "", q: "", minRating: 0, verified: false, sort: "rating", date: "" };

/** Sub-tabs of the account page (deep links from notices and buttons). */
export type AccountTab = "overview" | "requests" | "jobs" | "find" | "offers" | "calendar" | "templates" | "business" | "showcase" | "reviews" | "profile" | "settings";
/** Post-a-request form: new (with optional service/step) or editing an existing request. */
export interface PostRequestState { serviceId?: string; stepId?: string; editId?: string }
/** The product catalogue: which section and item type to show, and the selected item to replace. */
export interface CatalogOpen { section?: string; kind?: string; itemId?: string; q?: string }

interface UiState {
  adminOpen: boolean;
  accountOpen: boolean;
  consultTopic: string | null;
  studioTab: StudioTab;
  guideDraft: string;
  view: View;
  /** Services marketplace filters (set by "find a pro" links across the portal). */
  svc: ServiceFilter;
  /** Provider whose public profile is open. */
  providerId: string | null;
  accountTab: AccountTab;
  postRequest: PostRequestState | null;
  /** Open request shown in detail (customer's own or a provider browsing). */
  requestId: string | null;
  catalog: CatalogOpen | null;
  /** Notification list open in the header. */
  bellOpen: boolean;
  /** Current step of the studio flow, and a room to open in the 3D designer. */
  studioStep: StudioStep;
  focusRoom: string | null;
  set: (p: Partial<Omit<UiState, "set">>) => void;
}

const TAB_VIEW: Record<StudioTab, View> = { concept: "design", space: "rooms", plan: "plan" };
const VIEW_TAB: Partial<Record<View, StudioTab>> = { design: "concept", rooms: "space", plan: "plan" };
const VIEWS = ["home", "design", "rooms", "plan", "services", "help", "account", "admin"];

function fromHash(): View | null {
  if (typeof window === "undefined") return null;
  const h = decodeURIComponent(window.location.hash.replace(/^#\/?/, ""));
  if (VIEWS.includes(h) || h.startsWith("page:")) return h as View;
  return null;
}

export const useUi = create<UiState>((set) => ({
  adminOpen: false,
  accountOpen: false,
  consultTopic: null,
  studioTab: "concept",
  guideDraft: "",
  view: fromHash() ?? "home",
  svc: EMPTY_FILTER,
  providerId: null,
  accountTab: "overview",
  postRequest: null,
  requestId: null,
  catalog: null,
  bellOpen: false,
  studioStep: fromHash() === "rooms" ? "design" : fromHash() === "plan" ? "estimate" : "start",
  focusRoom: null,
  set: (p) =>
    set((s) => {
      const next: Partial<UiState> = { ...p };
      // Older callers open the account dialog or editor: those are tabs now.
      if (p.accountOpen) { next.view = "account"; next.accountOpen = false; }
      if (p.adminOpen) { next.view = "admin"; next.adminOpen = false; }
      if (p.view && VIEW_TAB[p.view] && !p.studioTab) next.studioTab = VIEW_TAB[p.view];
      // Opening a studio tab directly lands on that tab's first step (unless a step was given).
      if (p.view && !p.studioStep && STEP_VIEW[s.studioStep] !== p.view) {
        if (p.view === "design") next.studioStep = "start";
        if (p.view === "rooms") next.studioStep = "design";
        if (p.view === "plan") next.studioStep = "estimate";
      }
      if (next.view && next.view !== s.view) pushHash(next.view);
      return next;
    }),
}));

function pushHash(v: View) {
  try {
    const target = `#/${v}`;
    if (window.location.hash !== target) window.history.pushState(null, "", target);
  } catch { /* sandboxed frames may refuse history changes */ }
}

if (typeof window !== "undefined") {
  try {
    window.addEventListener("popstate", () => {
      const v = fromHash() ?? "home";
      if (useUi.getState().view !== v) useUi.setState({ view: v, ...(VIEW_TAB[v] ? { studioTab: VIEW_TAB[v] } : {}) });
    });
  } catch { /* no history events */ }
}

/** Opens a tab and scrolls to its top. */
export function goView(v: View) {
  useUi.getState().set({ view: v });
  afterRender(() => window.scrollTo({ top: 0, behavior: reduce() ? "auto" : "smooth" }));
}

/** Opens a step of the studio flow (and its tab). */
export function goStep(step: StudioStep, focusRoom?: string | null) {
  useUi.getState().set({ view: STEP_VIEW[step], studioStep: step, ...(focusRoom !== undefined ? { focusRoom } : {}) });
  afterRender(() => window.scrollTo({ top: 0, behavior: reduce() ? "auto" : "smooth" }));
}

/** Opens the services marketplace with a filter. */
export function findPros(f: Partial<ServiceFilter>) {
  useUi.getState().set({ view: "services", svc: { ...EMPTY_FILTER, ...f }, providerId: null });
  afterRender(() => window.scrollTo({ top: 0, behavior: "auto" }));
}

const reduce = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const afterRender = (fn: () => void) => { requestAnimationFrame(() => requestAnimationFrame(fn)); };

/** Section ids from the one-page layout map onto tabs; the rest scroll within Home. */
export function scrollToId(id: string) {
  const ui = useUi.getState();
  let view: View | null = null;
  if (id === "studio") view = TAB_VIEW[ui.studioTab];
  else if (id === "faq") view = "help";
  else if (id.startsWith("page-")) view = `page:${id.slice(5)}`;
  else if (["benefits", "how", "showcase", "styles", "brands", "services-home"].includes(id) && ui.view !== "home") view = "home";
  if (view && view !== ui.view) ui.set({ view });
  afterRender(() => {
    const el = view && view !== "home" ? document.getElementById("view-top") : document.getElementById(id);
    if (!el) { window.scrollTo({ top: 0 }); return; }
    el.scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "start" });
    el.focus?.({ preventScroll: true });
  });
}

/** Opens the account page on a sub-tab. */
export function goAccountTab(tab: AccountTab, requestId: string | null = null) {
  useUi.getState().set({ view: "account", accountTab: tab, requestId, providerId: null });
  requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" })));
}

/** Opens the post-a-request form. */
export function postRequest(p: PostRequestState = {}) {
  useUi.getState().set({ postRequest: p });
}

/** Opens the merchant catalogue in the room designer. */
export function openCatalog(p: CatalogOpen = {}) {
  const ui = useUi.getState();
  ui.set({ ...(ui.view !== "rooms" ? { view: "rooms" as View } : {}), catalog: p });
}
