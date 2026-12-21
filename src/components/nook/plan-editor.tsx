import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ArrowLeftRight, Brush, Columns3, ScanSearch, DoorOpen, Eraser, FlipHorizontal, Hammer, Hand, ImageUp, Maximize, Minus, MousePointer2, PencilLine, Plus, Redo2, Ruler, Scissors, SplinePointer, Square, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppShortcut, useShortcutScope } from "@/components/shortcut-provider";
import { useConfirm } from "@/hooks/use-confirm";
import type { Room } from "@/lib/nook-data";
import { ROOM_TYPES, pick, roomTypeLabel, type Bi, type RoomType } from "@/lib/nook-catalog";
import { PlanReader } from "@/components/nook/plan-reader";
import { uid, useLang, useNook } from "@/lib/nook-store";
import { useFolds } from "@/lib/fold-store";
import {
  EMPTY_PLAN, addPolyline, addWall, analyze, cleanup, deleteNode, deleteWall, dist, dot, fid, innerPoint, moveNode, moveNodes, nearestWall, nodeMap,
  openingSpan, pointInPoly, projectOnSeg, r2, r3, rectPts, setWallLength, splitWall, sub, updateWall, wallLength, wallThickness, weld,
  type FloorPlan, type FPColumn, type FPOpening, type FPWall, type Pt,
} from "@/lib/fp-model";
import { autoOpenings, fitItems, levelOfRoom, removeRoomFromPlan, resizeRoomOnPlan, roomShape, syncRooms, type Claim } from "@/lib/fp-rooms";
import { COLUMN_PRESETS, OPENING_STYLES, fitOnWall, ROOM_FILL, ROOM_SIZE, ROOM_TONE, makeOpening, openingStyle } from "@/lib/fp-library";
import { gridLines, snapPoint, straighten, wallHubs, wallOutlines, type Snap } from "@/lib/fp-draw";
import { DOOR_PROFILES, WINDOW_PROFILES } from "@/lib/pricing-config";
import { cn } from "@/lib/utils";

export type PlanStage = "outline" | "rooms" | "openings" | "changes";
type Tool = "select" | "wall" | "sketch" | "room" | "door" | "window" | "column" | "trace" | "demolish" | "build" | "cut" | "pan";
type Sel = { kind: "node" | "wall" | "room" | "opening" | "column"; id: string } | null;

const TX = {
  select: ["Select & move", "تحديد وتحريك"], pan: ["Move the view", "تحريك العرض"], wall: ["Draw walls", "ارسم حوائط"], sketch: ["Sketch", "ارسم بإيدك"], room: ["Add room", "أضف غرفة"],
  door: ["Door", "باب"], window: ["Window", "شباك"], column: ["Column", "عمود"], trace: ["Trace a drawing", "شف على رسمة"], demolish: ["Demolish", "هدم"], build: ["Build wall", "بناء حائط"], cut: ["Cut an opening", "فتح فتحة"],
  undo: ["Undo", "تراجع"], redo: ["Redo", "إعادة"], fit: ["Fit to screen", "ملاءمة الشاشة"], zoomIn: ["Zoom in", "تكبير"], zoomOut: ["Zoom out", "تصغير"],
  grid: ["Snap to grid", "التقاط الشبكة"], len: ["Length (m)", "الطول (م)"], lenHint: ["Type a length and press Enter", "اكتب الطول واضغط Enter"],
  finish: ["Finish", "إنهاء"], cancel: ["Cancel", "إلغاء"], close: ["Close shape", "اقفل الشكل"],
  sample: ["Sample plan (تجريبي)", "مسقط تجريبي"], sampleD: ["This is an example for your home type. Edit it, keep it, or start from a blank page.", "ده مثال لنوع وحدتك. عدّل عليه أو احتفظ بيه أو ابدأ من صفحة فاضية."],
  useIt: ["Use this plan", "استخدم المسقط ده"], blank: ["Start from blank", "ابدأ من صفحة فاضية"],
  empty: ["Start by drawing the outline of your home: pick “Draw walls” and click corner by corner, or “Sketch” and draw with your finger.", "ابدأ برسم حدود الشقة: اختار «ارسم حوائط» واضغط ركن ركن، أو «ارسم بإيدك» وارسم بصباعك."],
  label: ["Floor plan editor", "محرر المسقط الأفقي"],
  pickType: ["Room type", "نوع الغرفة"], dragBox: ["Drag a box on the plan (or tap to drop a standard size).", "اسحب مستطيل على المسقط (أو انقر لوضع مقاس قياسي)."],
  pickStyle: ["Shape", "الشكل"], tapWall: ["Tap a wall to place it.", "انقر على حائط لوضعه."],
  colSize: ["Size (cm)", "المقاس (سم)"], tapPlace: ["Tap to drop it, then drag to adjust.", "انقر لوضعه ثم اسحبه لضبطه."],
  structural: ["Columns are structural — they can't be demolished.", "الأعمدة إنشائية — لا يمكن هدمها."],
  structWall: ["This wall is marked structural (concrete) — it can't be demolished. Ask a structural engineer.", "الحائط ده محدد إنشائي (خرسانة) — مينفعش يتهد. ارجع لمهندس إنشائي."],
  merged: ["{a} joined {b} — its furniture moved too.", "{a} اندمجت مع {b} — والأثاث اتنقل معاها."],
  traceUp: ["Upload a plan photo", "ارفع صورة المسقط"], traceCal: ["Calibrate scale", "ضبط المقياس"], traceCalD: ["Click two points on the drawing whose real distance you know.", "اضغط على نقطتين في الرسمة تعرف المسافة الحقيقية بينهم."],
  traceLen: ["Real distance (m)", "المسافة الحقيقية (م)"], opacity: ["Opacity", "الشفافية"], removeTrace: ["Remove drawing", "إزالة الرسمة"], apply: ["Apply", "تطبيق"],
  rooms: ["Rooms on this floor", "غرف الدور ده"], area: ["Area", "المساحة"], perimeter: ["Perimeter", "المحيط"],
} satisfies Record<string, Bi>;

const STAGE_TOOLS: Record<PlanStage, Tool[]> = {
  outline: ["select", "wall", "sketch", "trace"],
  rooms: ["select", "room", "wall"],
  openings: ["select", "door", "window", "column"],
  changes: ["select", "demolish", "build", "cut"],
};
const TOOL_ICON: Record<Tool, typeof Hand> = {
  select: MousePointer2, pan: Hand, wall: PencilLine, sketch: SplinePointer, room: Square, door: DoorOpen, window: Columns3, column: Square, trace: ImageUp,
  demolish: Hammer, build: Plus, cut: Scissors,
};

interface Props {
  level: number;
  stage: PlanStage;
  /** Open a room in the 3D designer. */
  onOpenRoom?: (id: string) => void;
  /** Shown above the canvas (stage title etc.). */
  header?: ReactNode;
}

interface Snapshot { plans: Record<string, FloorPlan>; rooms: Room[] }

/** The floor plan editor: walls by corner points, rooms, doors, windows, columns, a traced drawing and building changes. */
export function PlanEditor({ level, stage, onOpenRoom, header }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const rooms = useNook((s) => s.rooms);
  const plans = useNook((s) => s.plans);
  const mode = useNook((s) => s.mode ?? "simple");
  const update = useNook((s) => s.update);
  const confirm = useConfirm();
  const expert = mode === "expert";
  const key = String(level);
  const stored = plans?.[key] ?? EMPTY_PLAN;
  const [live, setLive] = useState<FloorPlan | null>(null);
  const plan = live ?? stored;
  const levelRooms = useMemo(() => rooms.filter((r) => levelOfRoom(r) === level), [rooms, level]);
  const [tool, setTool] = useState<Tool>("select");
  const [sel, setSel] = useState<Sel>(null);
  const [roomType, setRoomType] = useState<RoomType>("bedroom");
  const [style, setStyle] = useState("door");
  // Size of the next door or window, in cm, chosen before placing it.
  const [osz, setOsz] = useState({ w: 90, h: 210, sill: 0 });
  const [reading, setReading] = useState(false);
  const [colPreset, setColPreset] = useState(COLUMN_PRESETS[0].id);
  const [colSize, setColSize] = useState({ w: 30, d: 30 });
  const [gridOn, setGridOn] = useState(true);
  const [chain, setChain] = useState<Pt[]>([]);
  const [hover, setHover] = useState<Snap | null>(null);
  const [lenText, setLenText] = useState("");
  const [box, setBox] = useState<{ a: Pt; b: Pt } | null>(null);
  const [stroke, setStroke] = useState<Pt[]>([]);
  const [cal, setCal] = useState<Pt[]>([]);
  const [calLen, setCalLen] = useState("");
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 520 });
  const [view, setView] = useState({ cx: 5, cz: 4, ppm: 50 });
  const fitted = useRef("");
  const drag = useRef<null | { kind: "pan" | "node" | "wall" | "opening" | "column" | "trace" | "box" | "sketch"; id?: string; start: Pt; last: Pt; base: FloorPlan; sx: number; sy: number; moved: boolean }>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Tools offered in this stage (the changes stage is for expert mode).
  const tools = STAGE_TOOLS[stage];
  useEffect(() => { setTool("select"); setSel(null); setChain([]); setBox(null); }, [stage, level]);
  useEffect(() => { if (tool === "door") setStyle("door"); if (tool === "window") setStyle("window"); if (tool === "cut") setStyle("door"); }, [tool]);
  useEffect(() => { const st = openingStyle(style); if (st) setOsz({ w: Math.round(st.w * 100), h: Math.round(st.h * 100), sill: Math.round(st.sill * 100) }); }, [style]);

  // Size and fit.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setSize({ w: Math.max(200, r.width), h: Math.max(200, r.height) }); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fit = (p = plan) => {
    const pts: Pt[] = [...p.nodes];
    if (p.trace) pts.push({ x: p.trace.x, z: p.trace.z }, { x: p.trace.x + p.trace.pw * p.trace.mpp, z: p.trace.z + p.trace.ph * p.trace.mpp });
    if (!pts.length) { setView({ cx: 5, cz: 4, ppm: Math.min(size.w / 12, size.h / 10) }); return; }
    const xs = pts.map((q) => q.x), zs = pts.map((q) => q.z);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    setView({ cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, ppm: Math.max(8, Math.min(size.w / (x1 - x0 + 2.4), size.h / (z1 - z0 + 2.4))) });
  };
  const fitRef = useRef(fit);
  fitRef.current = fit;
  useEffect(() => {
    const k = `${level}|${size.w > 0}|${stored.nodes.length > 0}|${!!stored.trace}`;
    if (fitted.current !== k) { fitted.current = k; fitRef.current(stored); }
  }, [level, size.w, size.h, stored]);

  const tol = 10 / view.ppm;
  const vb = { x: view.cx - size.w / 2 / view.ppm, z: view.cz - size.h / 2 / view.ppm, w: size.w / view.ppm, h: size.h / view.ppm };
  const toPlan = (cx: number, cy: number): Pt => {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: view.cx + (cx - r.left - size.w / 2) / view.ppm, z: view.cz + (cy - r.top - size.h / 2) / view.ppm };
  };
  const px = (n: number) => n / view.ppm;
  const gridStep = view.ppm > 60 ? 0.1 : view.ppm > 25 ? 0.5 : 1;
  const snapStep = gridOn ? 0.05 : undefined;

  // ---- Committing (with room sync and undo) ----
  const snapshot = (): Snapshot => ({ plans: { ...(plans ?? {}) }, rooms });
  const commit = (next: FloorPlan, o: { claims?: Claim[]; fresh?: string[]; roomsIn?: Room[] } = {}) => {
    setPast((p) => [...p.slice(-40), snapshot()]);
    setFuture([]);
    const clean = cleanup(next);
    const base = o.roomsIn ?? rooms;
    const res = syncRooms(base, { [key]: clean }, o.claims ?? [], lang);
    let p2 = clean;
    let rs = res.rooms;
    const fresh = new Set([...(o.fresh ?? []), ...res.created.map((r) => r.id)]);
    if (fresh.size) {
      p2 = autoOpenings(p2, rs.filter((r) => levelOfRoom(r) === level), { only: new Set(o.fresh ?? []) });
      const tmp = { ...(plans ?? {}), [key]: p2 };
      rs = rs.map((r) => (o.fresh?.includes(r.id) ? { ...r, items: fitItems(r, tmp) } : r));
    }
    for (const m of res.merged) toast.message(pick(lang, TX.merged).replace("{a}", m.from.name).replace("{b}", m.into.name));
    setLive(null);
    update((d) => ({ ...d, plans: { ...(d.plans ?? {}), [key]: { ...p2, ...(p2.sample && stage !== "outline" ? {} : {}) } }, rooms: rs }));
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (!last) return;
    setFuture((f) => [snapshot(), ...f]);
    setPast((p) => p.slice(0, -1));
    update((d) => ({ ...d, plans: last.plans, rooms: last.rooms }));
    setSel(null);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setPast((p) => [...p, snapshot()]);
    setFuture((f) => f.slice(1));
    update((d) => ({ ...d, plans: next.plans, rooms: next.rooms }));
    setSel(null);
  };

  // ---- Derived drawing data ----
  const nodes = useMemo(() => nodeMap(plan), [plan]);
  const outlines = useMemo(() => wallOutlines(plan, stage === "changes" ? "all" : "after"), [plan, stage]);
  const hubs = useMemo(() => wallHubs(plan), [plan]);
  const an = useMemo(() => analyze(plan), [plan]);
  const roomPolys = useMemo(() => levelRooms.flatMap((r) => {
    if (!r.loop?.length || r.loop.some((id) => !nodes.has(id))) return [];
    const pts = r.loop.map((id) => nodes.get(id)!);
    const s = roomShape(plan, r, undefined, an);
    return [{ r, pts, label: s ? innerPoint(s.innerPlan) : innerPoint(pts), area: s?.area ?? 0, shape: s }];
  }), [levelRooms, plan, nodes, an]);
  const selWall = sel?.kind === "wall" ? plan.walls.find((w) => w.id === sel.id) : undefined;
  const selNode = sel?.kind === "node" ? plan.nodes.find((n) => n.id === sel.id) : undefined;
  const selOpening = sel?.kind === "opening" ? plan.openings.find((o) => o.id === sel.id) : undefined;
  const selColumn = sel?.kind === "column" ? plan.columns.find((c) => c.id === sel.id) : undefined;
  const selRoom = sel?.kind === "room" ? levelRooms.find((r) => r.id === sel.id) : undefined;

  // ---- Hit tests ----
  const hitOpening = (p: Pt) => plan.openings.find((o) => {
    const sp = openingSpan(plan, o, nodes);
    if (!sp) return false;
    const pr = projectOnSeg(p, sp.a, sp.b);
    return pr.d < Math.max(tol, 0.15) && pr.t > 0 && pr.t < 1;
  });
  const hitColumn = (p: Pt) => plan.columns.find((c) => Math.abs(p.x - c.x) < c.w / 2 + tol * 0.5 && Math.abs(p.z - c.z) < c.d / 2 + tol * 0.5);
  const hitNode = (p: Pt) => plan.nodes.find((n) => dist(n, p) < tol);
  const hitWall = (p: Pt) => nearestWall(plan, p, Math.max(tol, 0.14));
  const hitRoom = (p: Pt) => roomPolys.find((x) => pointInPoly(p, x.pts))?.r;

  // ---- Pointer handling ----
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      drag.current = null;
      setLive(null); setBox(null); setStroke([]);
      return;
    }
    const p = toPlan(e.clientX, e.clientY);
    const base = { start: p, last: p, base: plan, sx: e.clientX, sy: e.clientY, moved: false };
    if (tool === "pan" || e.button === 1) { drag.current = { kind: "pan", ...base }; return; }
    if (tool === "select") {
      const o = hitOpening(p);
      if (o) { setSel({ kind: "opening", id: o.id }); drag.current = { kind: "opening", id: o.id, ...base }; return; }
      const n = hitNode(p);
      if (n) { setSel({ kind: "node", id: n.id }); drag.current = { kind: "node", id: n.id, ...base }; return; }
      const c = hitColumn(p);
      if (c) { setSel({ kind: "column", id: c.id }); drag.current = { kind: "column", id: c.id, ...base }; return; }
      const w = hitWall(p);
      if (w) { setSel({ kind: "wall", id: w.wall.id }); drag.current = { kind: "wall", id: w.wall.id, ...base }; return; }
      const r = hitRoom(p);
      setSel(r ? { kind: "room", id: r.id } : null);
      drag.current = { kind: "pan", ...base };
      return;
    }
    if (tool === "trace" && plan.trace && !cal.length && !calLenOpen) { drag.current = { kind: "trace", ...base }; return; }
    if (tool === "room") { const s = snapPoint(plan, p, { tol, grid: snapStep }); drag.current = { kind: "box", ...base, start: s.p }; setBox({ a: s.p, b: s.p }); return; }
    if (tool === "sketch") { drag.current = { kind: "sketch", ...base }; setStroke([p]); return; }
    // Click tools act on pointer up.
    drag.current = { kind: "pan", ...base };
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const k = d / Math.max(1, pinch.current.d);
      setView((v) => ({ cx: v.cx - (mx - pinch.current!.mx) / v.ppm, cz: v.cz - (my - pinch.current!.my) / v.ppm, ppm: Math.max(6, Math.min(400, v.ppm * k)) }));
      pinch.current = { d, mx, my };
      return;
    }
    const p = toPlan(e.clientX, e.clientY);
    const d = drag.current;
    if (!d) {
      // Hover previews for drawing tools.
      if (tool === "wall" || tool === "build") setHover(snapPoint(plan, p, { tol, grid: snapStep, from: chain[chain.length - 1] ?? null }));
      else if (tool === "door" || tool === "window" || tool === "cut") { const w = hitWall(p); setHover(w ? { p: w.pt, kind: "wall", wallId: w.wall.id } : null); }
      else if (tool === "column") setHover(snapPoint(plan, p, { tol, grid: snapStep, walls: false }));
      else if (hover) setHover(null);
      return;
    }
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 3) d.moved = true;
    if (d.kind === "pan") {
      if (!d.moved) return;
      setView((v) => ({ ...v, cx: v.cx - (e.movementX || 0) / v.ppm, cz: v.cz - (e.movementY || 0) / v.ppm }));
      return;
    }
    if (d.kind === "sketch") { setStroke((s) => (dist(s[s.length - 1], p) > px(4) ? [...s, p] : s)); return; }
    if (d.kind === "box") { const s = snapPoint(plan, p, { tol, grid: snapStep }); setBox({ a: d.start, b: s.p }); return; }
    if (!d.moved) return;
    if (d.kind === "node" && d.id) {
      const s = snapPoint(d.base, p, { tol, grid: snapStep, skip: new Set([d.id]) });
      setHover(s);
      setLive(moveNode(d.base, d.id, s.p));
    } else if (d.kind === "wall" && d.id) {
      const w = d.base.walls.find((x) => x.id === d.id);
      const e2 = w && { a: nodeMap(d.base).get(w.a)!, b: nodeMap(d.base).get(w.b)! };
      if (!w || !e2) return;
      const dir = { x: e2.b.x - e2.a.x, z: e2.b.z - e2.a.z }, L = Math.hypot(dir.x, dir.z) || 1;
      const nrm = { x: -dir.z / L, z: dir.x / L };
      let off = dot(sub(p, d.start), nrm);
      if (snapStep) off = Math.round(off / snapStep) * snapStep;
      setLive(moveNodes(d.base, new Set([w.a, w.b]), nrm.x * off, nrm.z * off));
    } else if (d.kind === "opening" && d.id) {
      const o = d.base.openings.find((x) => x.id === d.id);
      const w = o && d.base.walls.find((x) => x.id === o.wall);
      const e2 = w && { a: nodeMap(d.base).get(w.a)!, b: nodeMap(d.base).get(w.b)! };
      if (!o || !e2) return;
      const L = dist(e2.a, e2.b);
      let off = projectOnSeg(p, e2.a, e2.b).t * L;
      if (snapStep) off = Math.round(off / snapStep) * snapStep;
      off = Math.max(o.w / 2 + 0.05, Math.min(L - o.w / 2 - 0.05, off));
      setLive({ ...d.base, openings: d.base.openings.map((x) => (x.id === o.id ? { ...x, off: r3(off) } : x)) });
    } else if (d.kind === "column" && d.id) {
      const s = snapPoint(d.base, p, { tol, grid: snapStep, walls: false });
      setLive({ ...d.base, columns: d.base.columns.map((c) => (c.id === d.id ? { ...c, x: r3(s.p.x), z: r3(s.p.z) } : c)) });
    } else if (d.kind === "trace" && d.base.trace) {
      setLive({ ...d.base, trace: { ...d.base.trace, x: r3(d.base.trace.x + p.x - d.start.x), z: r3(d.base.trace.z + p.z - d.start.z) } });
    }
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const p = toPlan(e.clientX, e.clientY);
    if (d.kind === "node" && d.id && d.moved && live) { commit(weld(live, d.id)); setHover(null); return; }
    if (d.kind === "wall" && d.id && d.moved && live) {
      if (stage === "changes") {
        // Moving a wall in the building-changes stage = demolish the old one and build the new one.
        const w = d.base.walls.find((x) => x.id === d.id)!;
        if (w.structural) { toast.error(tx("structWall")); setLive(null); return; }
        const n2 = nodeMap(live);
        const A = n2.get(w.a)!, B = n2.get(w.b)!;
        let next = w.state === "new" ? d.base : updateWall(d.base, w.id, { state: "demolish" });
        if (w.state === "new") next = deleteWall(next, w.id);
        [next] = addWall(next, A, B, { state: "new" });
        commit(next);
        return;
      }
      commit(live);
      return;
    }
    if ((d.kind === "opening" || d.kind === "column" || d.kind === "trace") && d.moved && live) { commit(live); return; }
    if (d.kind === "box" && box) {
      setBox(null);
      const a = box.a, b = box.b;
      let x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z);
      if (x1 - x0 < 0.6 || z1 - z0 < 0.6) {
        // A tap: drop a standard-size room centred there.
        const [w, l] = ROOM_SIZE[roomType];
        x0 = r2(p.x - w / 2); x1 = r2(p.x + w / 2); z0 = r2(p.z - l / 2); z1 = r2(p.z + l / 2);
      }
      addRoomBox(x0, z0, x1, z1);
      return;
    }
    if (d.kind === "sketch") {
      const s = straighten(stroke, Math.max(0.15, px(14)));
      setStroke([]);
      if (s.pts.length >= 2) {
        const [next] = addPolyline(plan, s.pts, s.closed, stage === "changes" ? { state: "new" } : {});
        commit(next);
      }
      return;
    }
    if (d.kind === "pan" && !d.moved) click(p);
  };

  /** Single clicks for the drawing and placing tools. */
  const click = (p: Pt) => {
    if (tool === "wall" || tool === "build") {
      const s = snapPoint(plan, p, { tol, grid: snapStep, from: chain[chain.length - 1] ?? null });
      if (chain.length >= 2 && dist(s.p, chain[0]) < tol) { finishChain(true); return; }
      if (chain.length && dist(s.p, chain[chain.length - 1]) < 0.02) { finishChain(false); return; }
      setChain((c) => [...c, s.p]);
      return;
    }
    if (tool === "door" || tool === "window" || tool === "cut") {
      const w = hitWall(p);
      if (!w) return;
      const st = openingStyle(style) ?? OPENING_STYLES[0];
      const L = wallLength(plan, w.wall);
      const want = Math.max(0.3, osz.w / 100);
      const others = plan.openings.filter((x) => x.wall === w.wall.id).map((x) => [x.off - x.w / 2, x.off + x.w / 2] as const);
      const e2 = nodeMap(plan);
      const spot = fitOnWall(L, others, dist(e2.get(w.wall.a)!, w.pt), want);
      if (!spot) { toast.error(pick(lang, ["There's no free space on this wall — move or narrow the other door or window first.", "مفيش مكان فاضي على الحائط ده — حرّك أو صغّر الباب أو الشباك التاني الأول."])); return; }
      if (spot.w < want - 0.004) toast.info(pick(lang, [`Narrowed to ${Math.round(spot.w * 100)} cm to fit this wall. Change it in the panel any time.`, `اتصغّر لـ ${Math.round(spot.w * 100)} سم عشان يناسب الحائط. تقدر تغيّره من اللوحة في أي وقت.`]));
      const o: FPOpening = { ...makeOpening(st, w.wall.id, r3(spot.off), fid("o")), w: r3(spot.w), h: Math.max(0.3, osz.h / 100), sill: st.kind === "window" ? Math.max(0, osz.sill / 100) : 0, ...(tool === "cut" ? { state: "new" as const } : {}) };
      commit({ ...plan, openings: [...plan.openings, o] });
      setSel({ kind: "opening", id: o.id });
      return;
    }
    if (tool === "column") {
      const s = snapPoint(plan, p, { tol, grid: snapStep, walls: false });
      const pr = COLUMN_PRESETS.find((c) => c.id === colPreset)!;
      const c: FPColumn = { id: fid("c"), shape: pr.shape, x: r3(s.p.x), z: r3(s.p.z), w: colSize.w / 100, d: pr.shape === "round" ? colSize.w / 100 : colSize.d / 100, rot: 0 };
      commit({ ...plan, columns: [...plan.columns, c] });
      setSel({ kind: "column", id: c.id });
      return;
    }
    if (tool === "demolish") {
      if (hitColumn(p)) { toast.error(tx("structural")); return; }
      const w = hitWall(p);
      if (!w) return;
      if (w.wall.structural) { toast.error(tx("structWall")); return; }
      if (w.wall.state === "new") commit(deleteWall(plan, w.wall.id));
      else commit(updateWall(plan, w.wall.id, { state: w.wall.state === "demolish" ? "keep" : "demolish" }));
      return;
    }
    if (tool === "trace" && plan.trace && calLenOpen) {
      setCal((c) => (c.length >= 2 ? [p] : [...c, p]));
    }
  };

  const finishChain = (closed: boolean) => {
    const pts = closed ? chain : hover && chain.length && tool !== "select" ? chain : chain;
    if (pts.length >= 2) {
      const [next] = addPolyline(plan, pts, closed, tool === "build" ? { state: "new" } : {});
      commit(next);
    }
    setChain([]);
    setLenText("");
  };
  /** Exact length typed while drawing: the next corner goes that far in the pointer's direction. */
  const applyLength = () => {
    const L = Number(lenText.replace(",", "."));
    const last = chain[chain.length - 1];
    if (!last || !(L > 0)) return;
    const dir = hover ? sub(hover.p, last) : { x: 1, z: 0 };
    const n = Math.hypot(dir.x, dir.z) || 1;
    setChain((c) => [...c, { x: r3(last.x + (dir.x / n) * L), z: r3(last.z + (dir.z / n) * L) }]);
    setLenText("");
  };

  const addRoomBox = (x0: number, z0: number, x1: number, z1: number) => {
    const id = uid("r");
    const n = rooms.filter((r) => r.type === roomType).length + 1;
    const name = `${roomTypeLabel(roomType, lang).split(" / ")[0]} ${n}`;
    const room: Room = { id, name, type: roomType, width: r2(x1 - x0), length: r2(z1 - z0), height: 2.8, items: [], ...(level ? { level } : {}) };
    const [next] = addPolyline(plan, rectPts(x0, z0, x1, z1), true);
    commit(next, { claims: [{ level, at: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, room }], fresh: [id] });
    setSel({ kind: "room", id });
  };

  // ---- Keyboard ----
  const scope = useShortcutScope("plan-editor");
  const nudge = (dx: number, dz: number) => {
    if (selNode) commit(moveNode(plan, selNode.id, { x: selNode.x + dx, z: selNode.z + dz }));
    else if (selWall) commit(moveNodes(plan, new Set([selWall.a, selWall.b]), dx, dz));
    else if (selColumn) commit({ ...plan, columns: plan.columns.map((c) => (c.id === selColumn.id ? { ...c, x: r3(c.x + dx), z: r3(c.z + dz) } : c)) });
  };
  const removeSel = async () => {
    if (selNode) commit(deleteNode(plan, selNode.id));
    else if (selWall) commit(deleteWall(plan, selWall.id));
    else if (selOpening) commit({ ...plan, openings: plan.openings.filter((o) => o.id !== selOpening.id) });
    else if (selColumn) commit({ ...plan, columns: plan.columns.filter((c) => c.id !== selColumn.id) });
    else if (selRoom) await removeRoom(selRoom);
    setSel(null);
  };
  const removeRoom = async (r: Room) => {
    if (!(await confirm({ title: pick(lang, ["Remove {r}?", "حذف {r}؟"]).replace("{r}", r.name), description: pick(lang, ["The wall it shares with its biggest neighbour comes down so the space joins that room. Undo is available.", "الحائط المشترك مع أكبر غرفة جنبها هيتشال والمساحة تنضم لها. تقدر تتراجع."]), confirmLabel: pick(lang, ["Remove", "حذف"]), cancelLabel: tx("cancel"), destructive: true }))) return;
    setPast((p) => [...p.slice(-40), snapshot()]);
    const res = removeRoomFromPlan(rooms, plans ?? {}, r.id, lang);
    update((d) => ({ ...d, plans: res.plans, rooms: res.rooms }));
  };
  const step = (e: KeyboardEvent) => (e.shiftKey ? 0.25 : 0.05);
  const movable = !!(selNode || selWall || selColumn);
  useAppShortcut(["left", "shift+left"], (e) => nudge(-step(e), 0), { scope, enabled: movable });
  useAppShortcut(["right", "shift+right"], (e) => nudge(step(e), 0), { scope, enabled: movable });
  useAppShortcut(["up", "shift+up"], (e) => nudge(0, -step(e)), { scope, enabled: movable });
  useAppShortcut(["down", "shift+down"], (e) => nudge(0, step(e)), { scope, enabled: movable });
  useAppShortcut(["delete", "backspace"], () => { if (chain.length) setChain((c) => c.slice(0, -1)); else void removeSel(); }, { scope });
  useAppShortcut("escape", () => { setChain([]); setBox(null); setSel(null); setLive(null); }, { scope });
  useAppShortcut("enter", () => { if (lenText) applyLength(); else if (chain.length) finishChain(false); }, { scope, enabled: chain.length > 0 });
  useAppShortcut(["mod+z"], () => undo(), { scope });
  useAppShortcut(["mod+y", "mod+shift+z"], () => redo(), { scope });

  // Wheel zoom around the pointer (the page still scrolls until the plan is used).
  const engaged = useRef(false);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!engaged.current && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const k = e.deltaY > 0 ? 1 / 1.15 : 1.15;
      setView((v) => {
        const ppm = Math.max(6, Math.min(400, v.ppm * k));
        const mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
        return { ppm, cx: v.cx + mx / v.ppm - mx / ppm, cz: v.cz + my / v.ppm - my / ppm };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ---- Trace image ----
  const [calLenOpen, setCalLenOpen] = useState(false);
  const onTraceFile = async (f: File | undefined) => {
    if (!f || !f.type.startsWith("image/")) return;
    const img = await shrinkImage(f);
    if (!img) { toast.error(pick(lang, ["Couldn't read that image.", "مقدرناش نقرأ الصورة دي."])); return; }
    const b = plan.nodes.length ? { x: Math.min(...plan.nodes.map((n) => n.x)), z: Math.min(...plan.nodes.map((n) => n.z)) } : { x: 0, z: 0 };
    commit({ ...plan, trace: { src: img.src, x: b.x, z: b.z, mpp: 12 / img.w, opacity: 0.55, pw: img.w, ph: img.h } });
    setTool("trace");
    setCalLenOpen(true);
    setCal([]);
  };
  const applyCal = () => {
    const L = Number(calLen.replace(",", "."));
    if (!plan.trace || cal.length < 2 || !(L > 0)) return;
    const measured = dist(cal[0], cal[1]);
    if (measured < 0.01) return;
    const k = L / measured;
    const t = plan.trace;
    // Scale about the first point so it stays under the pointer.
    commit({ ...plan, trace: { ...t, mpp: t.mpp * k, x: r3(cal[0].x - (cal[0].x - t.x) * k), z: r3(cal[0].z - (cal[0].z - t.z) * k) } });
    setCal([]); setCalLen(""); setCalLenOpen(false);
  };

  // ---- Rendering helpers ----
  const sw = (n: number) => ({ strokeWidth: n, vectorEffect: "non-scaling-stroke" as const });
  const fs = (n: number) => n / view.ppm;
  const lines = useMemo(() => gridLines(vb.x, vb.z, vb.x + vb.w, vb.z + vb.h, gridStep), [vb.x, vb.z, vb.w, vb.h, gridStep]);
  const toolsShown = tools;
  const stageHint: Partial<Record<Tool, Bi>> = { wall: ["Click corner by corner; click the first corner to close. Lines snap to 90° and 45°.", "اضغط ركن ركن؛ اضغط على أول ركن عشان تقفل. الخطوط بتلقط ٩٠° و٤٥°."], sketch: ["Draw the shape with your finger or mouse — it turns into straight walls.", "ارسم الشكل بصباعك أو بالماوس — هيتحول لحوائط مستقيمة."], room: TX.dragBox, door: TX.tapWall, window: TX.tapWall, cut: TX.tapWall, column: TX.tapPlace, demolish: ["Tap a wall to mark it for demolition (tap again to keep it).", "انقر على حائط لتحديده للهدم (انقر تاني لإلغاء)."], build: ["Draw the new wall corner by corner.", "ارسم الحائط الجديد ركن ركن."], select: ["Drag corners, walls, doors and columns. Tap a room to edit it.", "اسحب الأركان والحوائط والأبواب والأعمدة. انقر على غرفة لتعديلها."] };

  return (
    <div className="space-y-3">
      {header}
      {plan.sample && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <span className="font-semibold">{tx("sample")}</span>
          <span className="min-w-0 flex-1 basis-56 text-xs">{tx("sampleD")}</span>
          <Button size="sm" variant="outline" onClick={() => update((d) => ({ ...d, plans: Object.fromEntries(Object.entries(d.plans ?? {}).map(([k, p]) => [k, { ...p, sample: undefined }])) }))}>{tx("useIt")}</Button>
          <Button size="sm" variant="ghost" onClick={async () => {
            if (!(await confirm({ title: tx("blank"), description: pick(lang, ["Clears the walls, doors and rooms of this floor so you can draw your own.", "هيمسح حوائط وأبواب وغرف الدور ده عشان ترسم بنفسك."]), confirmLabel: tx("blank"), cancelLabel: tx("cancel"), destructive: true }))) return;
            setPast((p) => [...p.slice(-40), snapshot()]);
            update((d) => ({ ...d, plans: { ...(d.plans ?? {}), [key]: { ...EMPTY_PLAN } }, rooms: d.rooms.filter((r) => levelOfRoom(r) !== level) }));
            setTool("wall");
          }}>{tx("blank")}</Button>
        </div>
      )}
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label={tx("label")}>
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border bg-background p-1">
          {toolsShown.map((t) => {
            const Icon = TOOL_ICON[t];
            return (
              <button key={t} type="button" aria-pressed={tool === t} onClick={() => { setTool(t); setChain([]); setSel(null); if (t === "trace" && !plan.trace) fileRef.current?.click(); }}
                className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", tool === t ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                <Icon className="size-4" aria-hidden="true" /> <span className={cn(tool === t ? "inline" : "hidden sm:inline")}>{tx(t as keyof typeof TX)}</span>
              </button>
            );
          })}
        </div>
        <div className="ms-auto flex items-center gap-1" dir="ltr">
          <Button size="icon" variant="ghost" className="size-8" aria-label={tx("undo")} title={tx("undo")} disabled={!past.length} onClick={undo}><Undo2 className="size-4" /></Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label={tx("redo")} title={tx("redo")} disabled={!future.length} onClick={redo}><Redo2 className="size-4" /></Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label={tx("zoomOut")} title={tx("zoomOut")} onClick={() => setView((v) => ({ ...v, ppm: Math.max(6, v.ppm / 1.25) }))}><Minus className="size-4" /></Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label={tx("zoomIn")} title={tx("zoomIn")} onClick={() => setView((v) => ({ ...v, ppm: Math.min(400, v.ppm * 1.25) }))}><Plus className="size-4" /></Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label={tx("fit")} title={tx("fit")} onClick={() => fit()}><Maximize className="size-4" /></Button>
          <Button size="sm" variant={gridOn ? "secondary" : "ghost"} className="h-8 px-2 text-xs" aria-pressed={gridOn} onClick={() => setGridOn((v) => !v)}><Ruler className="size-3.5" /> {tx("grid")}</Button>
        </div>
      </div>
      {/* Tool options */}
      {tool === "room" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">{tx("pickType")}:</span>
          {ROOM_TYPES.filter((t) => expert || !["elevator"].includes(t.id)).map((t) => (
            <button key={t.id} type="button" aria-pressed={roomType === t.id} onClick={() => setRoomType(t.id)} className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs", roomType === t.id ? "border-primary bg-primary/10 font-medium" : "hover:bg-muted")}>
              <span className="size-2.5 rounded-sm" style={{ background: ROOM_TONE[t.id] }} aria-hidden="true" /> {pick(lang, t.label)}
            </button>
          ))}
        </div>
      )}
      {(tool === "door" || tool === "window" || tool === "cut") && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">{tx("pickStyle")}:</span>
          {OPENING_STYLES.filter((s) => (tool === "window" ? s.kind === "window" : s.kind === "door")).map((s) => (
            <button key={s.id} type="button" aria-pressed={style === s.id} onClick={() => setStyle(s.id)} title={pick(lang, s.hint)} className={cn("rounded-full border px-2.5 py-1 text-xs", style === s.id ? "border-primary bg-primary/10 font-medium" : "hover:bg-muted")}>{pick(lang, s.label)}</button>
          ))}
          <div className="flex w-full flex-wrap items-end gap-2 rounded-lg border bg-card p-2">
            <span className="w-full text-xs font-medium">{pick(lang, ["Size before you place it (cm)", "المقاس قبل ما تحطه (سم)"])}</span>
            <div><Label htmlFor="os-w" className="text-xs">{pick(lang, ["Width", "العرض"])}</Label><Input id="os-w" type="number" min={30} max={600} step={5} className="h-8 w-20 tabular-nums" value={osz.w} onChange={(e) => setOsz((v) => ({ ...v, w: Math.max(0, Number(e.target.value) || 0) }))} /></div>
            <div><Label htmlFor="os-h" className="text-xs">{pick(lang, ["Height", "الارتفاع"])}</Label><Input id="os-h" type="number" min={30} max={300} step={5} className="h-8 w-20 tabular-nums" value={osz.h} onChange={(e) => setOsz((v) => ({ ...v, h: Math.max(0, Number(e.target.value) || 0) }))} /></div>
            {tool === "window" && <div><Label htmlFor="os-s" className="text-xs">{pick(lang, ["Sill", "الجلسة"])}</Label><Input id="os-s" type="number" min={0} max={220} step={5} className="h-8 w-20 tabular-nums" value={osz.sill} onChange={(e) => setOsz((v) => ({ ...v, sill: Math.max(0, Number(e.target.value) || 0) }))} /></div>}
            <div className="flex flex-wrap gap-1" role="group" aria-label={pick(lang, ["Standard widths", "عروض قياسية"])}>
              {(tool === "window" ? [60, 100, 120, 150, 180, 240] : [70, 80, 90, 100, 140, 180]).map((cm) => (
                <button key={cm} type="button" aria-pressed={osz.w === cm} onClick={() => setOsz((v) => ({ ...v, w: cm }))} className={cn("rounded-md border px-2 py-1 text-xs tabular-nums", osz.w === cm ? "border-primary bg-primary/10 font-medium" : "hover:bg-muted")}>{cm}</button>
              ))}
            </div>
            <span className="w-full text-[11px] text-muted-foreground">{pick(lang, ["If a wall is shorter, it is narrowed to fit; you can change it after placing.", "لو الحائط أقصر، بيتصغّر عشان يناسب؛ وتقدر تغيّره بعد ما تحطه."])}</span>
          </div>
        </div>
      )}
      {tool === "column" && (
        <div className="flex flex-wrap items-end gap-2">
          {COLUMN_PRESETS.map((c) => (
            <button key={c.id} type="button" aria-pressed={colPreset === c.id} onClick={() => { setColPreset(c.id); setColSize({ w: Math.round(c.w * 100), d: Math.round(c.d * 100) }); }} className={cn("rounded-full border px-2.5 py-1 text-xs", colPreset === c.id ? "border-primary bg-primary/10 font-medium" : "hover:bg-muted")}>{pick(lang, c.label)}</button>
          ))}
          <div className="flex items-end gap-1">
            <div><Label htmlFor="col-w" className="text-xs">{tx("colSize")}</Label><Input id="col-w" type="number" min={10} max={200} className="h-8 w-20" value={colSize.w} onChange={(e) => setColSize((s) => ({ ...s, w: Math.max(10, Number(e.target.value) || 10) }))} /></div>
            {COLUMN_PRESETS.find((c) => c.id === colPreset)?.shape !== "round" && <Input aria-label={tx("colSize")} type="number" min={10} max={200} className="h-8 w-20" value={colSize.d} onChange={(e) => setColSize((s) => ({ ...s, d: Math.max(10, Number(e.target.value) || 10) }))} />}
          </div>
        </div>
      )}
      {tool === "trace" && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border bg-card p-2">
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => void onTraceFile(e.target.files?.[0])} />
          <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}><ImageUp className="size-4" /> {tx("traceUp")}</Button>
          {plan.trace && (
            <>
              <div className="w-36"><Label htmlFor="tr-op" className="text-xs">{tx("opacity")}</Label><input id="tr-op" type="range" min={0.1} max={1} step={0.05} value={plan.trace.opacity} onChange={(e) => update((d) => ({ ...d, plans: { ...(d.plans ?? {}), [key]: { ...plan, trace: { ...plan.trace!, opacity: Number(e.target.value) } } } }))} className="w-full" /></div>
              <Button size="sm" variant={calLenOpen ? "default" : "outline"} onClick={() => { setCalLenOpen((v) => !v); setCal([]); }}><Ruler className="size-4" /> {tx("traceCal")}</Button>
              {calLenOpen && (
                <>
                  <p className="text-xs text-muted-foreground">{tx("traceCalD")} ({cal.length}/2)</p>
                  <div><Label htmlFor="tr-len" className="text-xs">{tx("traceLen")}</Label><Input id="tr-len" inputMode="decimal" className="h-8 w-24" value={calLen} onChange={(e) => setCalLen(e.target.value)} /></div>
                  <Button size="sm" disabled={cal.length < 2 || !(Number(calLen) > 0)} onClick={applyCal}>{tx("apply")}</Button>
                </>
              )}
              <Button size="sm" variant="secondary" onClick={() => setReading(true)}><ScanSearch className="size-4" /> {pick(lang, ["Find rooms in this drawing", "اطلع الغرف من الرسمة"])}</Button>
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => commit({ ...plan, trace: undefined })}><Eraser className="size-4" /> {tx("removeTrace")}</Button>
            </>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">{pick(lang, stageHint[tool] ?? TX.dragBox)}</p>

      <div className="grid gap-3 lg:grid-cols-[1fr_17rem]">
        {/* Canvas */}
        <div
          ref={wrapRef}
          dir="ltr"
          tabIndex={0}
          role="application"
          aria-label={tx("label")}
          {...scope.bindings}
          className={cn("relative h-[min(68vh,34rem)] w-full touch-none overflow-hidden rounded-xl border bg-[#fbfaf7] outline-hidden select-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-neutral-900", tool === "select" ? "cursor-default" : tool === "pan" ? "cursor-grab" : "cursor-crosshair")}
          onPointerDown={(e) => { engaged.current = true; onDown(e); }}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={(e) => { pointers.current.delete(e.pointerId); drag.current = null; setLive(null); setBox(null); setStroke([]); }}
          onDoubleClick={() => { if (chain.length >= 2) finishChain(false); else if (selRoom && onOpenRoom) onOpenRoom(selRoom.id); }}
          onContextMenu={(e) => { e.preventDefault(); if (chain.length) finishChain(false); }}
        >
          <svg viewBox={`${vb.x} ${vb.z} ${vb.w} ${vb.h}`} className="absolute inset-0 size-full" aria-hidden="true">
            <defs>
              <pattern id="hatch-new" width={px(8)} height={px(8)} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={px(8)} height={px(8)} fill="#bbf7d0" /><line x1="0" y1="0" x2="0" y2={px(8)} stroke="#15803d" {...sw(2)} /></pattern>
              <pattern id="hatch-demo" width={px(8)} height={px(8)} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={px(8)} height={px(8)} fill="#fee2e2" /><line x1="0" y1="0" x2="0" y2={px(8)} stroke="#dc2626" {...sw(1.5)} /></pattern>
              <pattern id="hatch-struct" width={px(6)} height={px(6)} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width={px(6)} height={px(6)} fill="#1f2937" /><line x1="0" y1="0" x2="0" y2={px(6)} stroke="#9ca3af" {...sw(1)} /></pattern>
            </defs>
            {/* Grid */}
            {lines.map((l, i) => <line key={i} x1={l.x1} y1={l.z1} x2={l.x2} y2={l.z2} stroke={l.major ? "#d6d3cd" : "#ebe8e2"} {...sw(l.major ? 1 : 0.6)} />)}
            {/* Traced drawing */}
            {plan.trace && <image href={plan.trace.src} x={plan.trace.x} y={plan.trace.z} width={plan.trace.pw * plan.trace.mpp} height={plan.trace.ph * plan.trace.mpp} opacity={plan.trace.opacity} preserveAspectRatio="none" />}
            {plan.sample && <text x={vb.x + vb.w / 2} y={vb.z + vb.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={fs(64)} fill="#d97706" fillOpacity={0.08} fontWeight={700} transform={`rotate(-20 ${vb.x + vb.w / 2} ${vb.z + vb.h / 2})`}>تجريبي · SAMPLE</text>}
            {/* Rooms */}
            {roomPolys.map(({ r, pts }) => (
              <polygon key={r.id} points={pts.map((q) => `${q.x},${q.z}`).join(" ")} fill={ROOM_FILL[r.type]} fillOpacity={selRoom?.id === r.id ? 0.95 : 0.75} stroke={selRoom?.id === r.id ? "#ea580c" : "none"} {...sw(2.5)} />
            ))}
            {/* Walls */}
            {outlines.map((o) => {
              const st = o.wall.state;
              const selected = selWall?.id === o.wall.id;
              if (o.wall.virtual) return <line key={o.wall.id} x1={o.A.x} y1={o.A.z} x2={o.B.x} y2={o.B.z} stroke={selected ? "#ea580c" : "#8a8278"} strokeDasharray="6 5" {...sw(selected ? 3 : 1.5)} />;
              const fill = st === "demolish" ? "url(#hatch-demo)" : st === "new" ? "url(#hatch-new)" : o.wall.structural ? "url(#hatch-struct)" : "#2b2926";
              return <polygon key={o.wall.id} points={o.pts.map((q) => `${q.x},${q.z}`).join(" ")} fill={fill} stroke={selected ? "#ea580c" : st === "demolish" ? "#dc2626" : st === "new" ? "#15803d" : "#2b2926"} strokeDasharray={st === "demolish" ? "5 4" : undefined} {...sw(selected ? 3 : 1)} />;
            })}
            {hubs.map((h, i) => <polygon key={`hub${i}`} points={h.map((q) => `${q.x},${q.z}`).join(" ")} fill="#2b2926" stroke="#2b2926" strokeLinejoin="round" {...sw(1)} />)}
            {/* Openings */}
            {plan.openings.map((o) => {
              const sp = openingSpan(plan, o, nodes);
              const w = sp && plan.walls.find((x) => x.id === o.wall);
              if (!sp || !w) return null;
              const t = wallThickness(w, an);
              const n = { x: -sp.d.z, z: sp.d.x };
              const q = (u: number, v: number) => `${sp.c.x + sp.d.x * u + n.x * v},${sp.c.z + sp.d.z * u + n.z * v}`;
              const hw = o.w / 2, ht = t / 2 + px(1.5);
              const selected = selOpening?.id === o.id;
              const col = selected ? "#ea580c" : o.state === "new" ? "#15803d" : "#2b2926";
              const st = openingStyle(o.style);
              const swing = o.swing ?? 1;
              const hingeU = o.hinge === "b" ? hw : -hw;
              return (
                <g key={o.id}>
                  <polygon points={[q(-hw, -ht), q(hw, -ht), q(hw, ht), q(-hw, ht)].join(" ")} fill="#fbfaf7" />
                  {o.kind === "window" ? (
                    <>
                      <line x1={sp.a.x + n.x * t / 2} y1={sp.a.z + n.z * t / 2} x2={sp.b.x + n.x * t / 2} y2={sp.b.z + n.z * t / 2} stroke={col} {...sw(1.4)} />
                      <line x1={sp.a.x - n.x * t / 2} y1={sp.a.z - n.z * t / 2} x2={sp.b.x - n.x * t / 2} y2={sp.b.z - n.z * t / 2} stroke={col} {...sw(1.4)} />
                      <line x1={sp.a.x} y1={sp.a.z} x2={sp.b.x} y2={sp.b.z} stroke="#0ea5e9" {...sw(o.fixed ? 2.5 : 1.6)} />
                      {!o.fixed && o.op === "sliding" && <line x1={sp.c.x + n.x * t / 5} y1={sp.c.z + n.z * t / 5} x2={sp.b.x + n.x * t / 5} y2={sp.b.z + n.z * t / 5} stroke="#0ea5e9" {...sw(1.6)} />}
                    </>
                  ) : st?.leaf === "none" ? (
                    <polyline points={`${q(-hw, -ht)} ${q(-hw, ht)} M`} fill="none" stroke={col} {...sw(1)} />
                  ) : st?.leaf === "sliding" || o.op === "sliding" ? (
                    <>
                      <line x1={sp.a.x + n.x * 0.04} y1={sp.a.z + n.z * 0.04} x2={sp.c.x + n.x * 0.04 + sp.d.x * 0.1} y2={sp.c.z + n.z * 0.04 + sp.d.z * 0.1} stroke={col} {...sw(2)} />
                      <line x1={sp.c.x - n.x * 0.04 - sp.d.x * 0.1} y1={sp.c.z - n.z * 0.04 - sp.d.z * 0.1} x2={sp.b.x - n.x * 0.04} y2={sp.b.z - n.z * 0.04} stroke={col} {...sw(2)} />
                    </>
                  ) : st?.leaf === "double" ? (
                    <>
                      <path d={`M${q(-hw, swing * t / 2)} L${q(-hw, swing * (t / 2 + hw))} A${hw} ${hw} 0 0 ${swing > 0 ? 0 : 1} ${q(0, swing * t / 2)}`} fill="none" stroke={col} {...sw(1.2)} />
                      <path d={`M${q(hw, swing * t / 2)} L${q(hw, swing * (t / 2 + hw))} A${hw} ${hw} 0 0 ${swing > 0 ? 1 : 0} ${q(0, swing * t / 2)}`} fill="none" stroke={col} {...sw(1.2)} />
                    </>
                  ) : (
                    <path d={`M${q(hingeU, swing * t / 2)} L${q(hingeU, swing * (t / 2 + o.w))} A${o.w} ${o.w} 0 0 ${(hingeU < 0) === (swing > 0) ? 0 : 1} ${q(-hingeU, swing * t / 2)}`} fill="none" stroke={col} {...sw(1.2)} />
                  )}
                  {selected && <polygon points={[q(-hw, -ht), q(hw, -ht), q(hw, ht), q(-hw, ht)].join(" ")} fill="none" stroke="#ea580c" {...sw(2)} />}
                </g>
              );
            })}
            {/* Columns */}
            {plan.columns.map((c) => c.shape === "round"
              ? <circle key={c.id} cx={c.x} cy={c.z} r={c.w / 2} fill="#3f3a34" stroke={selColumn?.id === c.id ? "#ea580c" : "#111"} {...sw(selColumn?.id === c.id ? 3 : 1)} />
              : <rect key={c.id} x={c.x - c.w / 2} y={c.z - c.d / 2} width={c.w} height={c.d} transform={`rotate(${c.rot} ${c.x} ${c.z})`} fill="#3f3a34" stroke={selColumn?.id === c.id ? "#ea580c" : "#111"} {...sw(selColumn?.id === c.id ? 3 : 1)} />)}
            {/* Dimensions */}
            {outlines.filter((o) => !o.wall.virtual && (expert || an.exterior.has(o.wall.id) || selWall?.id === o.wall.id) && o.len * view.ppm > 40).map((o) => {
              const m = { x: (o.A.x + o.B.x) / 2, z: (o.A.z + o.B.z) / 2 };
              const ext = an.exterior.has(o.wall.id);
              const sideOut = (() => { const [l] = an.sides.get(o.wall.id) ?? [-1, -1]; return l < 0 ? 1 : -1; })();
              // Outside walls: label outside the home. Inside walls: just above (or left of) the wall, clear of the black fill.
              const up = Math.abs(o.n.z) > 0.3 ? (o.n.z < 0 ? 1 : -1) : (o.n.x < 0 ? 1 : -1);
              const off = ext ? (o.t / 2 + px(14)) * sideOut : (o.t / 2 + px(9)) * up;
              const ang = (Math.atan2(o.d.z, o.d.x) * 180) / Math.PI;
              const flip = ang > 90 || ang < -90 ? 180 : 0;
              const x = m.x + o.n.x * off, z = m.z + o.n.z * off;
              return <text key={`d${o.wall.id}`} x={x} y={z} textAnchor="middle" dominantBaseline="middle" fontSize={fs(ext ? 11 : 10)} fill="#57534e" paintOrder="stroke" stroke="#fbfaf7" strokeWidth={px(3)} transform={`rotate(${ang + flip} ${x} ${z})`} className="tabular-nums">{o.len.toFixed(2)}</text>;
            })}
            {/* Room labels */}
            {roomPolys.map(({ r, label, area }) => (
              <g key={`l${r.id}`} pointerEvents="none">
                <text x={label.x} y={label.z - fs(7)} textAnchor="middle" fontSize={fs(12)} fontWeight={600} fill={ROOM_TONE[r.type]}>{r.name}</text>
                <text x={label.x} y={label.z + fs(8)} textAnchor="middle" fontSize={fs(10)} fill="#57534e" className="tabular-nums">{area.toFixed(1)} {pick(lang, ["m²", "م²"])}</text>
              </g>
            ))}
            {/* Corner points */}
            {(tool === "select" || tool === "wall" || tool === "build") && plan.nodes.map((n) => (
              <circle key={n.id} cx={n.x} cy={n.z} r={px(selNode?.id === n.id ? 6 : 3.5)} fill={selNode?.id === n.id ? "#ea580c" : "#fbfaf7"} stroke="#ea580c" {...sw(1.5)} />
            ))}
            {/* Drawing previews */}
            {chain.length > 0 && (
              <>
                <polyline points={[...chain, ...(hover ? [hover.p] : [])].map((q) => `${q.x},${q.z}`).join(" ")} fill="none" stroke={tool === "build" ? "#15803d" : "#ea580c"} {...sw(3)} strokeDasharray="8 5" />
                {chain.map((q, i) => <circle key={i} cx={q.x} cy={q.z} r={px(4)} fill="#ea580c" />)}
                {hover && (() => { const last = chain[chain.length - 1]; const L = dist(last, hover.p); return <text x={(last.x + hover.p.x) / 2} y={(last.z + hover.p.z) / 2 - fs(10)} textAnchor="middle" fontSize={fs(12)} fontWeight={600} fill="#ea580c" paintOrder="stroke" stroke="#fff" strokeWidth={px(3)}>{L.toFixed(2)} m</text>; })()}
              </>
            )}
            {hover && (tool === "wall" || tool === "build" || tool === "column") && (
              <>
                {hover.guideX !== undefined && <line x1={hover.guideX} y1={vb.z} x2={hover.guideX} y2={vb.z + vb.h} stroke="#0ea5e9" strokeDasharray="4 4" {...sw(1)} />}
                {hover.guideZ !== undefined && <line x1={vb.x} y1={hover.guideZ} x2={vb.x + vb.w} y2={hover.guideZ} stroke="#0ea5e9" strokeDasharray="4 4" {...sw(1)} />}
                <circle cx={hover.p.x} cy={hover.p.z} r={px(hover.kind === "node" ? 7 : 5)} fill="none" stroke={hover.kind === "node" ? "#16a34a" : hover.kind === "wall" ? "#0ea5e9" : "#ea580c"} {...sw(2)} />
              </>
            )}
            {hover && (tool === "door" || tool === "window" || tool === "cut") && hover.wallId && <circle cx={hover.p.x} cy={hover.p.z} r={px(7)} fill="#0ea5e9" fillOpacity={0.3} stroke="#0ea5e9" {...sw(2)} />}
            {box && <rect x={Math.min(box.a.x, box.b.x)} y={Math.min(box.a.z, box.b.z)} width={Math.abs(box.b.x - box.a.x)} height={Math.abs(box.b.z - box.a.z)} fill={ROOM_FILL[roomType]} fillOpacity={0.6} stroke={ROOM_TONE[roomType]} strokeDasharray="6 4" {...sw(2)} />}
            {box && Math.abs(box.b.x - box.a.x) > 0.3 && <text x={(box.a.x + box.b.x) / 2} y={(box.a.z + box.b.z) / 2} textAnchor="middle" fontSize={fs(13)} fontWeight={700} fill={ROOM_TONE[roomType]}>{Math.abs(box.b.x - box.a.x).toFixed(2)} × {Math.abs(box.b.z - box.a.z).toFixed(2)}</text>}
            {stroke.length > 1 && <polyline points={stroke.map((q) => `${q.x},${q.z}`).join(" ")} fill="none" stroke="#ea580c" {...sw(2.5)} strokeLinecap="round" />}
            {cal.map((q, i) => <circle key={i} cx={q.x} cy={q.z} r={px(5)} fill="#7c3aed" />)}
            {cal.length === 2 && <line x1={cal[0].x} y1={cal[0].z} x2={cal[1].x} y2={cal[1].z} stroke="#7c3aed" {...sw(2)} />}
          </svg>
          {!plan.nodes.length && !plan.trace && (
            <p className="pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground" dir="auto">{tx("empty")}</p>
          )}
          {chain.length > 0 && (
            <div className="absolute start-2 top-2 flex flex-wrap items-center gap-1 rounded-xl border bg-background/95 p-1.5 shadow" onPointerDown={(e) => e.stopPropagation()} dir={lang === "ar" ? "rtl" : "ltr"}>
              <Label htmlFor="len-in" className="text-xs">{tx("len")}</Label>
              <form onSubmit={(e) => { e.preventDefault(); applyLength(); }}><Input id="len-in" inputMode="decimal" autoFocus className="h-8 w-20" placeholder="3.60" value={lenText} onChange={(e) => setLenText(e.target.value)} /></form>
              {chain.length >= 3 && <Button size="sm" variant="secondary" className="h-8" onClick={() => finishChain(true)}>{tx("close")}</Button>}
              <Button size="sm" className="h-8" onClick={() => finishChain(false)}>{tx("finish")}</Button>
              <Button size="icon" variant="ghost" className="size-8" aria-label={tx("cancel")} onClick={() => setChain([])}><X className="size-4" /></Button>
            </div>
          )}
        </div>

        {/* Properties */}
        <aside className="space-y-3 rounded-xl border bg-card p-3 text-sm" aria-live="polite">
          {selWall && <WallPanel key={selWall.id} wall={selWall} plan={plan} expert={expert} stage={stage} onChange={(next) => commit(next)} onRemove={() => { commit(deleteWall(plan, selWall.id)); setSel(null); }} onSplit={() => { const e2 = nodeMap(plan); const A = e2.get(selWall.a)!, B = e2.get(selWall.b)!; const [next, nid] = splitWall(plan, selWall.id, { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }); commit(next); setSel({ kind: "node", id: nid }); }} />}
          {selNode && (
            <div className="space-y-2">
              <p className="font-medium">{pick(lang, ["Corner point", "نقطة ركن"])}</p>
              <div className="grid grid-cols-2 gap-2">
                {(["x", "z"] as const).map((k) => (
                  <div key={k}><Label htmlFor={`n-${k}`} className="text-xs">{k === "x" ? "X (m)" : "Y (m)"}</Label><Input id={`n-${k}`} type="number" step={0.05} className="h-8" value={selNode[k]} onChange={(e) => commit(moveNode(plan, selNode.id, { ...selNode, [k]: Number(e.target.value) || 0 }))} /></div>
                ))}
              </div>
              <Button size="sm" variant="outline" className="w-full text-destructive" onClick={() => { commit(deleteNode(plan, selNode.id)); setSel(null); }}><Trash2 className="size-4" /> {pick(lang, ["Remove corner", "إزالة الركن"])}</Button>
            </div>
          )}
          {selOpening && <OpeningPanel key={selOpening.id} o={selOpening} wallLen={wallLength(plan, plan.walls.find((w) => w.id === selOpening.wall)!)} onChange={(o) => commit({ ...plan, openings: plan.openings.map((x) => (x.id === o.id ? o : x)) })} onRemove={() => { commit({ ...plan, openings: plan.openings.filter((x) => x.id !== selOpening.id) }); setSel(null); }} />}
          {selColumn && (
            <div className="space-y-2">
              <p className="font-medium">{pick(lang, ["Column (structural)", "عمود (إنشائي)"])}</p>
              <div className="grid grid-cols-3 gap-2">
                <div><Label htmlFor="c-w" className="text-xs">{pick(lang, ["Width cm", "عرض سم"])}</Label><Input id="c-w" type="number" className="h-8" value={Math.round(selColumn.w * 100)} onChange={(e) => commit({ ...plan, columns: plan.columns.map((c) => (c.id === selColumn.id ? { ...c, w: Math.max(0.1, (Number(e.target.value) || 10) / 100), ...(c.shape === "round" ? { d: Math.max(0.1, (Number(e.target.value) || 10) / 100) } : {}) } : c)) })} /></div>
                {selColumn.shape === "rect" && <div><Label htmlFor="c-d" className="text-xs">{pick(lang, ["Depth cm", "عمق سم"])}</Label><Input id="c-d" type="number" className="h-8" value={Math.round(selColumn.d * 100)} onChange={(e) => commit({ ...plan, columns: plan.columns.map((c) => (c.id === selColumn.id ? { ...c, d: Math.max(0.1, (Number(e.target.value) || 10) / 100) } : c)) })} /></div>}
                {selColumn.shape === "rect" && <div><Label htmlFor="c-r" className="text-xs">{pick(lang, ["Turn °", "دوران °"])}</Label><Input id="c-r" type="number" step={15} className="h-8" value={selColumn.rot} onChange={(e) => commit({ ...plan, columns: plan.columns.map((c) => (c.id === selColumn.id ? { ...c, rot: Number(e.target.value) || 0 } : c)) })} /></div>}
              </div>
              <Button size="sm" variant="outline" className="w-full text-destructive" disabled={stage === "changes"} onClick={() => { commit({ ...plan, columns: plan.columns.filter((c) => c.id !== selColumn.id) }); setSel(null); }}><Trash2 className="size-4" /> {pick(lang, ["Remove (drawing mistake)", "حذف (خطأ في الرسم)"])}</Button>
              {stage === "changes" && <p className="text-xs text-destructive">{tx("structural")}</p>}
            </div>
          )}
          {selRoom && <RoomPanel key={selRoom.id} room={selRoom} area={roomPolys.find((x) => x.r.id === selRoom.id)?.area ?? 0} rect={!!roomPolys.find((x) => x.r.id === selRoom.id)?.shape?.boxy}
            onRename={(name) => update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === selRoom.id ? { ...r, name } : r)) }))}
            onType={(type) => update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === selRoom.id ? { ...r, type } : r)) }))}
            onHeight={(h) => update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === selRoom.id ? { ...r, height: h } : r)) }))}
            onSize={(w, l) => { const res = resizeRoomOnPlan(rooms, plans ?? {}, selRoom.id, w, l, lang); if (!res) { toast.error(pick(lang, ["Not enough room: move the walls on the plan instead.", "مفيش مساحة كفاية: حرّك الحوائط على المسقط بدل كده."])); return; } setPast((p) => [...p.slice(-40), snapshot()]); update((d) => ({ ...d, plans: res.plans, rooms: res.rooms })); }}
            onOpen={onOpenRoom ? () => onOpenRoom(selRoom.id) : undefined} onRemove={() => void removeRoom(selRoom)} />}
          {!sel && (
            <div className="space-y-2">
              <p className="font-medium">{tx("rooms")}</p>
              <ul className="space-y-1">
                {roomPolys.map(({ r, area }) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setSel({ kind: "room", id: r.id })} className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-start hover:bg-muted">
                      <span className="size-3 shrink-0 rounded-sm" style={{ background: ROOM_TONE[r.type] }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{r.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{area.toFixed(1)} {pick(lang, ["m²", "م²"])}</span>
                    </button>
                  </li>
                ))}
                {!roomPolys.length && <li className="text-xs text-muted-foreground">—</li>}
              </ul>
              {levelRooms.filter((r) => !r.loop?.length).length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">{pick(lang, ["Not on the plan yet: ", "لسه مش على المسقط: "])}{levelRooms.filter((r) => !r.loop?.length).map((r) => r.name).join("، ")}</p>
              )}
              <p className="text-xs text-muted-foreground">{pick(lang, ["Total", "الإجمالي"])}: <span className="tabular-nums">{roomPolys.reduce((s, x) => s + x.area, 0).toFixed(1)} {pick(lang, ["m²", "م²"])}</span></p>
            </div>
          )}
        </aside>
      </div>
      {plan.trace && (
        <PlanReader
          source={reading ? { src: plan.trace.src, w: plan.trace.pw, h: plan.trace.ph } : null}
          level={level}
          onCancel={() => setReading(false)}
          onApply={async (res) => {
            setReading(false);
            if (levelRooms.length && !(await confirm({ title: pick(lang, ["Replace this floor?", "استبدال الدور ده؟"]), description: pick(lang, ["The walls, doors and rooms of this floor are replaced by the ones read from the drawing.", "حوائط وأبواب وغرف الدور ده هتتستبدل باللي اتقرا من الرسمة."]), confirmLabel: pick(lang, ["Replace", "استبدال"]), cancelLabel: tx("cancel"), destructive: true }))) return;
            setPast((p) => [...p.slice(-40), snapshot()]);
            update((d) => ({ ...d, rooms: [...d.rooms.filter((r) => levelOfRoom(r) !== level), ...res.rooms], plans: { ...(d.plans ?? {}), [key]: res.plans[key] } }));
            toast.success(pick(lang, [`${res.rooms.length} rooms added from the drawing.`, `اتضاف ${res.rooms.length} غرف من الرسمة.`]));
          }}
        />
      )}
    </div>
  );
}

function WallPanel({ wall, plan, expert, stage, onChange, onRemove, onSplit }: { wall: FPWall; plan: FloorPlan; expert: boolean; stage: PlanStage; onChange: (p: FloorPlan) => void; onRemove: () => void; onSplit: () => void }) {
  const lang = useLang();
  const an = analyze(plan);
  const L = wallLength(plan, wall);
  const [len, setLen] = useState(L.toFixed(2));
  useEffect(() => { setLen(L.toFixed(2)); }, [L]);
  const t = wallThickness(wall, an);
  const applyLen = () => { const v = Number(len.replace(",", ".")); if (v > 0.1) onChange(setWallLength(plan, wall.id, v)); };
  return (
    <div className="space-y-2">
      <p className="font-medium">{wall.virtual ? pick(lang, ["Open boundary (no wall)", "حد مفتوح (بدون حائط)"]) : an.exterior.has(wall.id) ? pick(lang, ["Outside wall", "حائط خارجي"]) : pick(lang, ["Inside wall", "حائط داخلي"])}{wall.state === "demolish" ? ` · ${pick(lang, ["to demolish", "للهدم"])}` : wall.state === "new" ? ` · ${pick(lang, ["new", "جديد"])}` : ""}</p>
      <form className="flex items-end gap-1" onSubmit={(e) => { e.preventDefault(); applyLen(); }}>
        <div className="flex-1"><Label htmlFor="w-len" className="text-xs">{pick(lang, ["Length (m)", "الطول (م)"])}</Label><Input id="w-len" inputMode="decimal" className="h-8" value={len} onChange={(e) => setLen(e.target.value)} onBlur={applyLen} /></div>
        <Button type="submit" size="sm" variant="secondary" className="h-8">{pick(lang, ["Set", "تطبيق"])}</Button>
      </form>
      {expert && !wall.virtual && (
        <div className="grid grid-cols-2 gap-2">
          <div><Label htmlFor="w-t" className="text-xs">{pick(lang, ["Thickness (cm)", "السُمك (سم)"])}</Label>
            <select id="w-t" className="mt-1 h-8 w-full rounded-md border bg-background px-1 text-sm" value={wall.t ? Math.round(wall.t * 100) : "auto"} onChange={(e) => onChange(updateWall(plan, wall.id, { t: e.target.value === "auto" ? undefined : Number(e.target.value) / 100 }))}>
              <option value="auto">{pick(lang, ["Auto", "تلقائي"])} ({Math.round(t * 100)})</option>
              {[10, 12, 15, 20, 25, 30].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div><Label htmlFor="w-h" className="text-xs">{pick(lang, ["Height (m)", "الارتفاع (م)"])}</Label><Input id="w-h" type="number" step={0.05} placeholder={pick(lang, ["room", "الغرفة"])} className="h-8" value={wall.h ?? ""} onChange={(e) => onChange(updateWall(plan, wall.id, { h: e.target.value ? Math.max(0.3, Number(e.target.value)) : undefined }))} /></div>
        </div>
      )}
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!wall.virtual} onChange={(e) => onChange(updateWall(plan, wall.id, { virtual: e.target.checked || undefined }))} /> {pick(lang, ["Open (no wall, e.g. open kitchen)", "مفتوح (بدون حائط، زي المطبخ المفتوح)"])}</label>
      {expert && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!wall.structural} onChange={(e) => onChange(updateWall(plan, wall.id, { structural: e.target.checked || undefined }))} /> {pick(lang, ["Structural (concrete, can't be demolished)", "إنشائي (خرسانة، لا يُهدم)"])}</label>}
      {stage === "changes" && !wall.structural && (
        <div className="flex gap-1">
          <Button size="sm" variant={wall.state === "demolish" ? "default" : "outline"} className="flex-1" onClick={() => onChange(updateWall(plan, wall.id, { state: wall.state === "demolish" ? "keep" : "demolish" }))}><Hammer className="size-4" /> {pick(lang, ["Demolish", "هدم"])}</Button>
        </div>
      )}
      <div className="flex gap-1">
        <Button size="sm" variant="outline" className="flex-1" onClick={onSplit}><Scissors className="size-4" /> {pick(lang, ["Add corner", "أضف ركن"])}</Button>
        <Button size="sm" variant="outline" className="text-destructive" aria-label={pick(lang, ["Remove wall", "حذف الحائط"])} title={pick(lang, ["Remove wall", "حذف الحائط"])} onClick={onRemove}><Trash2 className="size-4" /></Button>
      </div>
      <p className="text-xs text-muted-foreground">{pick(lang, ["Drag the wall to move it; drag its corners to change its angle.", "اسحب الحائط لتحريكه؛ اسحب الأركان لتغيير زاويته."])}</p>
    </div>
  );
}

function OpeningPanel({ o, wallLen, onChange, onRemove }: { o: FPOpening; wallLen: number; onChange: (o: FPOpening) => void; onRemove: () => void }) {
  const lang = useLang();
  const styles = OPENING_STYLES.filter((s) => s.kind === o.kind);
  const profiles = o.kind === "window" ? WINDOW_PROFILES : DOOR_PROFILES;
  const num = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number(v.replace(",", ".")) || lo));
  return (
    <div className="space-y-2">
      <p className="font-medium">{o.kind === "door" ? pick(lang, ["Door", "باب"]) : pick(lang, ["Window", "شباك"])}{o.state === "new" ? ` · ${pick(lang, ["new opening", "فتحة جديدة"])}` : ""}</p>
      <select aria-label={pick(lang, ["Shape", "الشكل"])} className="h-8 w-full rounded-md border bg-background px-1 text-sm" value={o.style} onChange={(e) => { const st = openingStyle(e.target.value)!; onChange({ ...o, style: st.id, w: st.w, h: st.h, sill: st.sill, fixed: st.fixed, op: st.op, ...(st.profile ? { profile: st.profile } : {}) }); }}>
        {styles.map((s) => <option key={s.id} value={s.id}>{pick(lang, s.label)}</option>)}
      </select>
      <div className="grid grid-cols-3 gap-2">
        <div><Label htmlFor="o-w" className="text-xs">{pick(lang, ["Width", "العرض"])}</Label><Input id="o-w" type="number" step={0.05} className="h-8" value={o.w} onChange={(e) => onChange({ ...o, w: num(e.target.value, 0.3, Math.max(0.3, wallLen - 0.1)) })} /></div>
        <div><Label htmlFor="o-h" className="text-xs">{pick(lang, ["Height", "الارتفاع"])}</Label><Input id="o-h" type="number" step={0.05} className="h-8" value={o.h} onChange={(e) => onChange({ ...o, h: num(e.target.value, 0.3, 3) })} /></div>
        {o.kind === "window" && <div><Label htmlFor="o-s" className="text-xs">{pick(lang, ["Sill", "الجلسة"])}</Label><Input id="o-s" type="number" step={0.05} className="h-8" value={o.sill} onChange={(e) => onChange({ ...o, sill: num(e.target.value, 0, 2.2) })} /></div>}
      </div>
      {o.kind === "window" && (
        <div className="flex flex-wrap gap-1">
          {([[true, ["Fixed", "ثابت (مقفول)"]], [false, ["Opening", "بيتفتح"]]] as const).map(([v, l]) => <Button key={String(v)} size="sm" variant={!!o.fixed === v ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => onChange({ ...o, fixed: v || undefined })}>{pick(lang, l)}</Button>)}
          {!o.fixed && ([["sliding", ["Sliding", "جرار"]], ["hinged", ["Hinged", "مفصلي"]]] as const).map(([v, l]) => <Button key={v} size="sm" variant={(o.op ?? "sliding") === v ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => onChange({ ...o, op: v })}>{pick(lang, l)}</Button>)}
        </div>
      )}
      <div>
        <Label htmlFor="o-p" className="text-xs">{o.kind === "window" ? pick(lang, ["Frame profile (نوع القطاع)", "نوع القطاع"]) : pick(lang, ["Door type", "نوع الباب"])}</Label>
        <select id="o-p" className="mt-1 h-8 w-full rounded-md border bg-background px-1 text-sm" value={o.profile ?? ""} onChange={(e) => onChange({ ...o, profile: e.target.value || undefined })}>
          <option value="">{pick(lang, ["Decide later (estimate uses your answers)", "أقرر بعدين (المقايسة تستخدم إجاباتك)"])}</option>
          {profiles.map((p) => <option key={p.id} value={p.id}>{pick(lang, p.label)}</option>)}
        </select>
      </div>
      {o.kind === "door" && o.style !== "arch" && o.op !== "sliding" && (
        <div className="flex gap-1">
          <Button size="sm" variant="outline" className="flex-1" onClick={() => onChange({ ...o, hinge: o.hinge === "b" ? "a" : "b" })}><ArrowLeftRight className="size-4" /> {pick(lang, ["Hinge side", "جهة المفصلة"])}</Button>
          <Button size="sm" variant="outline" className="flex-1" onClick={() => onChange({ ...o, swing: (o.swing ?? 1) === 1 ? -1 : 1 })}><FlipHorizontal className="size-4" /> {pick(lang, ["Opens into", "يفتح على"])}</Button>
        </div>
      )}
      <Button size="sm" variant="outline" className="w-full text-destructive" onClick={onRemove}><Trash2 className="size-4" /> {pick(lang, ["Remove", "حذف"])}</Button>
      <p className="text-xs text-muted-foreground">{pick(lang, ["Drag it along the wall to move it.", "اسحبه على الحائط لتحريكه."])}</p>
    </div>
  );
}

function RoomPanel({ room, area, rect, onRename, onType, onHeight, onSize, onOpen, onRemove }: { room: Room; area: number; rect: boolean; onRename: (n: string) => void; onType: (t: RoomType) => void; onHeight: (h: number) => void; onSize: (w: number, l: number) => void; onOpen?: () => void; onRemove: () => void }) {
  const lang = useLang();
  const [w, setW] = useState(room.width.toFixed(2));
  const [l, setL] = useState(room.length.toFixed(2));
  useEffect(() => { setW(room.width.toFixed(2)); setL(room.length.toFixed(2)); }, [room.width, room.length]);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ background: ROOM_TONE[room.type] }} aria-hidden="true" /><p className="font-medium">{room.name}</p></div>
      <div><Label htmlFor="r-name" className="text-xs">{pick(lang, ["Name", "الاسم"])}</Label><Input id="r-name" className="h-8" value={room.name} onChange={(e) => onRename(e.target.value)} /></div>
      <div><Label htmlFor="r-type" className="text-xs">{pick(lang, ["Type", "النوع"])}</Label>
        <select id="r-type" className="mt-1 h-8 w-full rounded-md border bg-background px-1 text-sm" value={room.type} onChange={(e) => onType(e.target.value as RoomType)}>
          {ROOM_TYPES.map((t) => <option key={t.id} value={t.id}>{pick(lang, t.label)}</option>)}
        </select>
      </div>
      {rect ? (
        <form className="grid grid-cols-[1fr_1fr_auto] items-end gap-1" onSubmit={(e) => { e.preventDefault(); onSize(Number(w) || room.width, Number(l) || room.length); }}>
          <div><Label htmlFor="r-w" className="text-xs">{pick(lang, ["Width", "العرض"])}</Label><Input id="r-w" inputMode="decimal" className="h-8" value={w} onChange={(e) => setW(e.target.value)} /></div>
          <div><Label htmlFor="r-l" className="text-xs">{pick(lang, ["Length", "الطول"])}</Label><Input id="r-l" inputMode="decimal" className="h-8" value={l} onChange={(e) => setL(e.target.value)} /></div>
          <Button type="submit" size="sm" variant="secondary" className="h-8">{pick(lang, ["Set", "تطبيق"])}</Button>
        </form>
      ) : <p className="text-xs text-muted-foreground">{pick(lang, ["Shaped room: drag its corners on the plan to resize.", "غرفة بشكل خاص: اسحب أركانها على المسقط لتغيير مقاسها."])}</p>}
      <div className="grid grid-cols-2 gap-2">
        <div><Label htmlFor="r-h" className="text-xs">{pick(lang, ["Ceiling height (m)", "ارتفاع السقف (م)"])}</Label><Input id="r-h" type="number" step={0.05} min={2} max={6} className="h-8" value={room.height} onChange={(e) => onHeight(Math.max(2, Math.min(6, Number(e.target.value) || 2.8)))} /></div>
        <div><p className="text-xs text-muted-foreground">{pick(lang, ["Net area", "المساحة الصافية"])}</p><p className="font-display text-lg tabular-nums">{area.toFixed(1)} {pick(lang, ["m²", "م²"])}</p></div>
      </div>
      {onOpen && <Button size="sm" className="w-full" onClick={() => { useFolds.getState().reveal("fin"); onOpen(); }}><Brush className="size-4" /> {pick(lang, ["Interior design & furniture", "التصميم الداخلي والعفش"])}</Button>}
      <Button size="sm" variant="outline" className="w-full text-destructive" onClick={onRemove}><Trash2 className="size-4" /> {pick(lang, ["Remove room", "حذف الغرفة"])}</Button>
    </div>
  );
}

/** A plan photo scaled down to at most 1600 px (JPEG data URL) so it fits in the saved project. */
async function shrinkImage(f: File): Promise<{ src: string; w: number; h: number } | null> {
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const off = new OffscreenCanvas(w, h);
    off.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
    const blob = await off.convertToBlob({ type: "image/jpeg", quality: 0.82 });
    const src = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("read")); r.readAsDataURL(blob); });
    return { src, w, h };
  } catch {
    return null;
  }
}
