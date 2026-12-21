import { useEffect, useMemo, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import * as THREE from "three";
import { Box, Eye, EyeOff, Grid2x2, Layers, Maximize2, Minimize2, Paintbrush, RotateCcw, RotateCw, Sparkles, Tag, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Room } from "@/lib/nook-data";
import { pick, roomTypeLabel } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { buildFloor, floorExtent } from "@/lib/fp-scene";
import { fitSun, setupRenderer, studioEnvironment, type Bag } from "@/lib/nook-scene";
import { roomShape, levelOfRoom } from "@/lib/fp-rooms";
import { innerPoint, type Plans } from "@/lib/fp-model";
import { ROOM_TONE } from "@/lib/fp-library";
import { cn } from "@/lib/utils";

export interface Home3DApi {
  /** JPEG of the current view (or of one room / the whole floor from a standard angle). */
  snapshot: (opts?: { room?: string; top?: boolean }) => string | null;
}

interface Props {
  rooms: Room[];
  plans: Plans;
  level: number;
  wall: string; floor: string; accent: string;
  floorStyle?: string;
  tileHeight?: number | null;
  phase?: "after" | "before";
  changes?: boolean;
  activeRoom?: string | null;
  onOpenRoom?: (id: string) => void;
  apiRef?: MutableRefObject<Home3DApi | null>;
  /** Extra controls shown in the top bar (floor switch, walk-through…). */
  extra?: ReactNode;
  className?: string;
  /** Hide the controls (used for small previews). */
  bare?: boolean;
}

const TX = {
  label: ["3D model of the whole home", "نموذج ثلاثي الأبعاد للشقة كاملة"],
  hint: ["Drag to turn · right-drag, Shift-drag or two fingers to move · scroll or pinch to zoom (zoom goes right up close) · tap a room to open it", "اسحب للدوران · اسحب بالزر الأيمن أو Shift أو بإصبعين للتحريك · مرّر أو اقرص للتكبير (حتى أقرب مسافة) · انقر غرفة لفتحها"],
  walls: ["Walls", "الحوائط"], wfull: ["Full", "كاملة"], half: ["Half", "نصف"], low: ["Low", "منخفضة"],
  tint: ["Room colours", "ألوان الغرف"], labels: ["Room names", "أسماء الغرف"], hq: ["Soft shadows", "ظلال ناعمة"],
  reset: ["Reset view", "إعادة الضبط"], top: ["Top view", "منظر علوي"], persp: ["3D view", "منظر مجسم"],
  zoomIn: ["Zoom in", "تكبير"], zoomOut: ["Zoom out", "تصغير"], left: ["Turn left", "لف يسار"], right: ["Turn right", "لف يمين"],
  full: ["Full screen", "ملء الشاشة"], exitFull: ["Exit full screen", "إنهاء ملء الشاشة"],
  open: ["Open {r}", "افتح {r}"], fail: ["3D isn't available in this browser.", "العرض ثلاثي الأبعاد غير متاح في هذا المتصفح."],
  empty: ["Draw the plan first — the 3D model is built from your walls.", "ارسم المسقط أولًا — النموذج ثلاثي الأبعاد يُبنى من حوائطك."],
} as const;

type Cam = { yaw: number; pitch: number; dist: number; tx: number; tz: number };

/** The whole floor as a 3D "doll's house": orbit, pan, deep zoom, tap a room to open it. */
export function Home3D({ rooms, plans, level, wall, floor, accent, floorStyle, tileHeight = null, phase = "after", changes = false, activeRoom = null, onOpenRoom, apiRef, extra, className, bare }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef(new Map<string, HTMLButtonElement>());
  const [failed, setFailed] = useState(false);
  const [walls, setWalls] = useState<"full" | "half" | "low">("full");
  const [tint, setTint] = useState(false);
  const [labels, setLabels] = useState(true);
  const [top, setTop] = useState(false);
  const [hq, setHq] = useState(true);
  const [full, setFull] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const plan = plans[String(level)];
  const here = useMemo(() => rooms.filter((r) => levelOfRoom(r) === level), [rooms, level]);
  const cam = useRef<Cam>({ yaw: -0.7, pitch: 0.92, dist: 14, tx: 0, tz: 0 });
  const goal = useRef<Cam | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ mode: "orbit" | "pan"; x: number; y: number; moved: number } | null>(null);
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const engaged = useRef(false);
  const fitKey = useRef("");
  const latest = useRef({ here, top, onOpenRoom });
  latest.current = { here, top, onOpenRoom };
  const T = useRef<{
    renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; root: THREE.Group; sun: THREE.DirectionalLight;
    ray: THREE.Raycaster; floors: Map<string, THREE.Mesh>; span: number; ground: THREE.Mesh;
  } | null>(null);

  const labelPts = useMemo(() => {
    if (!plan) return [];
    return here.flatMap((r) => {
      const s = roomShape(plan, r);
      if (!s) return [];
      const p = innerPoint(s.innerPlan);
      return [{ id: r.id, name: r.name, type: r.type, area: s.area, x: p.x, z: p.z }];
    });
  }, [plan, here]);
  const labelLatest = useRef(labelPts);
  labelLatest.current = labelPts;
  const zoomRef = useRef<(f: number, cx?: number, cy?: number) => void>(() => undefined);

  // Renderer, scene, loop.
  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f1f2f4");
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 400);
    const sun = setupRenderer(renderer, scene);
    sun.shadow.mapSize.set(4096, 4096);
    sun.intensity = 2.0;
    const hemi = scene.children.find((c) => (c as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight | undefined;
    if (hemi) { hemi.intensity = 1.55; hemi.color.set("#ffffff"); hemi.groundColor.set("#dcd5cb"); }
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studio = studioEnvironment();
    const envTex = pmrem.fromScene(studio.scene, 0.04).texture;
    studio.dispose();
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.14 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.19;
    ground.receiveShadow = true;
    scene.add(ground);
    const root = new THREE.Group();
    scene.add(root);
    T.current = { renderer, scene, camera, root, sun, ray: new THREE.Raycaster(), floors: new Map(), span: 10, ground };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(1, r.height);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const v3 = new THREE.Vector3();
    let raf = 0;
    const loop = () => {
      // Ease towards the goal view (reset, focus, top).
      if (goal.current) {
        const g = goal.current, c = cam.current;
        const k = 0.16;
        c.yaw += (g.yaw - c.yaw) * k; c.pitch += (g.pitch - c.pitch) * k; c.dist += (g.dist - c.dist) * k; c.tx += (g.tx - c.tx) * k; c.tz += (g.tz - c.tz) * k;
        if (Math.abs(g.dist - c.dist) < 0.01 && Math.abs(g.yaw - c.yaw) < 0.002 && Math.abs(g.pitch - c.pitch) < 0.002 && Math.hypot(g.tx - c.tx, g.tz - c.tz) < 0.01) goal.current = null;
      }
      const c = cam.current;
      const pitch = latest.current.top ? 1.5 : c.pitch;
      camera.position.set(c.tx + Math.sin(c.yaw) * Math.cos(pitch) * c.dist, Math.sin(pitch) * c.dist, c.tz + Math.cos(c.yaw) * Math.cos(pitch) * c.dist);
      camera.lookAt(c.tx, 0, c.tz);
      camera.near = Math.max(0.03, c.dist / 200);
      camera.far = Math.max(200, c.dist * 8);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      // Room name chips follow the rooms.
      const r = canvas.getBoundingClientRect();
      for (const lp of labelLatest.current) {
        const el = labelRefs.current.get(lp.id);
        if (!el) continue;
        v3.set(lp.x, 0.1, lp.z).project(camera);
        const vis = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05;
        el.style.visibility = vis ? "visible" : "hidden";
        el.style.transform = `translate(${((v3.x + 1) / 2) * r.width}px, ${((1 - v3.y) / 2) * r.height}px) translate(-50%, -50%)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // Wheel zoom towards the pointer (only once the view is in use, so the page still scrolls).
    const onWheel = (e: WheelEvent) => {
      if (!engaged.current && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomRef.current(e.deltaY > 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
    };
    wrap.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      wrap.removeEventListener("wheel", onWheel);
      envTex.dispose();
      pmrem.dispose();
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      renderer.dispose();
      T.current = null;
    };
  }, [zoomRef]);

  // Build the floor whenever the plan, rooms or display options change.
  const buildKey = JSON.stringify([plan, here.map((r) => [r.id, r.loop, r.items, r.finish, r.height, r.type, r.origin]), wall, floor, accent, floorStyle, tileHeight, phase, changes, walls, tint, hq, activeRoom, level]);
  const inputs = useRef({ plan, here, wall, floor, accent, floorStyle, tileHeight, phase, changes, walls, tint, hq, activeRoom, level });
  inputs.current = { plan, here, wall, floor, accent, floorStyle, tileHeight, phase, changes, walls, tint, hq, activeRoom, level };
  useEffect(() => {
    const t = T.current;
    const { plan, here, wall, floor, accent, floorStyle, tileHeight, phase, changes, walls, tint, hq, activeRoom, level } = inputs.current;
    if (!t || !plan) return;
    const bag: Bag = [];
    const built = buildFloor(t.root, {
      plan, rooms: here, mode: "overview", wall, floor, accent, floorStyle, tileHeight, phase, changes, tint, slab: true, ao: hq,
      cut: walls === "full" ? null : walls === "half" ? 1.25 : 0.45,
    }, bag);
    t.floors = built.floors;
    const ext = floorExtent(plan);
    t.span = ext.span;
    fitSun(t.sun, ext.cx, ext.cz, ext.span + 4);
    t.sun.position.set(ext.cx - ext.span * 0.6, ext.span * 1.2 + 6, ext.cz - ext.span * 0.35);
    t.sun.shadow.camera.far = ext.span * 4 + 40;
    t.sun.shadow.camera.updateProjectionMatrix();
    // Fit the camera the first time and when the floor changes.
    const k = `${level}:${plan.nodes.length ? "y" : "n"}`;
    if (fitKey.current !== k) {
      fitKey.current = k;
      const d = fitDist(ext.span, t.camera);
      cam.current = { yaw: -0.7, pitch: 1.05, dist: d * 1.25, tx: ext.cx, tz: ext.cz };
      goal.current = { yaw: -0.6, pitch: 0.98, dist: d, tx: ext.cx, tz: ext.cz };
    }
    // Outline of the open room.
    if (activeRoom) {
      const r = here.find((x) => x.id === activeRoom);
      const s = r && roomShape(plan, r);
      if (s) {
        const g = new THREE.BufferGeometry().setFromPoints(s.innerPlan.map((p) => new THREE.Vector3(p.x, 0.03, p.z)));
        const m = new THREE.LineBasicMaterial({ color: "#ea580c" });
        bag.push(g, m);
        t.root.add(new THREE.LineLoop(g, m));
      }
    }
    return () => {
      t.root.clear();
      bag.forEach((b) => b.dispose());
    };
  }, [buildKey]);

  function fitDist(span: number, camera: THREE.PerspectiveCamera) {
    return ((span * 0.56) / Math.tan((camera.fov * Math.PI) / 360)) * Math.max(1, 1.2 / Math.max(0.4, camera.aspect));
  }
  const reset = () => {
    const t = T.current;
    if (!t || !plan) return;
    const ext = floorExtent(plan);
    setTop(false);
    goal.current = { yaw: -0.6, pitch: 0.98, dist: fitDist(ext.span, t.camera), tx: ext.cx, tz: ext.cz };
  };
  zoomRef.current = (f: number, cx?: number, cy?: number) => zoomAt(f, cx, cy);
  function zoomAt(f: number, cx?: number, cy?: number) {
    const t = T.current;
    if (!t) return;
    goal.current = null;
    const c = cam.current;
    const next = Math.max(0.7, Math.min(t.span * 5 + 12, c.dist * f));
    const real = next / c.dist;
    if (cx !== undefined && cy !== undefined && canvasRef.current) {
      const r = canvasRef.current.getBoundingClientRect();
      t.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), t.camera);
      const p = new THREE.Vector3();
      if (t.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) {
        c.tx = p.x + (c.tx - p.x) * real;
        c.tz = p.z + (c.tz - p.z) * real;
      }
    }
    c.dist = next;
  }
  const pan = (dx: number, dy: number) => {
    const c = cam.current;
    const k = c.dist * 0.0016;
    const fx = Math.cos(c.yaw), fz = -Math.sin(c.yaw);
    const bx = Math.sin(c.yaw), bz = Math.cos(c.yaw);
    c.tx -= (dx * fx + dy * bx) * k;
    c.tz -= (dx * fz + dy * bz) * k;
  };
  const pickRoom = (cx: number, cy: number) => {
    const t = T.current;
    if (!t || !canvasRef.current) return null;
    const r = canvasRef.current.getBoundingClientRect();
    t.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), t.camera);
    const hit = t.ray.intersectObjects([...t.floors.values()], false)[0];
    return (hit?.object.userData.roomId as string | undefined) ?? null;
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    engaged.current = true;
    goal.current = null;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      drag.current = null;
      return;
    }
    drag.current = { mode: e.button === 2 || e.button === 1 || e.shiftKey ? "pan" : "orbit", x: e.clientX, y: e.clientY, moved: 0 };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      zoomAt(pinch.current.d / Math.max(1, d), mx, my);
      pan(mx - pinch.current.mx, my - pinch.current.my);
      pinch.current = { d, mx, my };
      return;
    }
    const d = drag.current;
    if (!d) {
      if (e.pointerType === "mouse") {
        const id = pickRoom(e.clientX, e.clientY);
        if (id !== hover) setHover(id);
      }
      return;
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.mode === "orbit" && !top) {
      cam.current.yaw -= dx * 0.008;
      cam.current.pitch = Math.max(0.12, Math.min(1.45, cam.current.pitch + dy * 0.005));
    } else pan(dx, dy);
    drag.current = { ...d, x: e.clientX, y: e.clientY, moved: d.moved + Math.abs(dx) + Math.abs(dy) };
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    const d = drag.current;
    drag.current = null;
    if (d && d.moved < 5 && onOpenRoom) {
      const id = pickRoom(e.clientX, e.clientY);
      if (id) onOpenRoom(id);
    }
  };

  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      snapshot: (opts) => {
        const t = T.current;
        if (!t || !plan) return null;
        const save = { ...cam.current }, saveTop = latest.current.top, saveGoal = goal.current;
        goal.current = null;
        const ext = floorExtent(plan);
        if (opts?.room) {
          const r = here.find((x) => x.id === opts.room);
          const s = r && roomShape(plan, r);
          if (s) cam.current = { yaw: -0.55, pitch: 0.95, dist: fitDist(Math.max(s.w, s.l) + 1.2, t.camera), tx: s.origin.x, tz: s.origin.z };
        } else cam.current = { yaw: -0.62, pitch: opts?.top ? 1.5 : 0.9, dist: fitDist(ext.span, t.camera), tx: ext.cx, tz: ext.cz };
        latest.current.top = !!opts?.top;
        const c = cam.current;
        t.camera.position.set(c.tx + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, Math.sin(c.pitch) * c.dist, c.tz + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
        t.camera.lookAt(c.tx, 0, c.tz);
        t.camera.updateProjectionMatrix();
        t.renderer.render(t.scene, t.camera);
        const url = t.renderer.domElement.toDataURL("image/jpeg", 0.9);
        cam.current = save; latest.current.top = saveTop; goal.current = saveGoal;
        return url;
      },
    };
    return () => { apiRef.current = null; };
  }, [apiRef, plan, here]);

  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [full]);

  const seg = (v: typeof walls, label: string) => (
    <button key={v} type="button" aria-pressed={walls === v} onClick={() => setWalls(v)} className={cn("rounded-full px-2.5 py-1 text-xs", walls === v ? "bg-foreground text-background" : "hover:bg-muted")}>{label}</button>
  );
  const toggle = (on: boolean, set: (v: boolean) => void, Icon: typeof Eye, label: string) => (
    <Button size="sm" variant={on ? "default" : "secondary"} className="h-8 rounded-full px-2.5 text-xs" aria-pressed={on} onClick={() => set(!on)}>
      <Icon className="size-3.5" aria-hidden="true" /> <span className="hidden sm:inline">{label}</span>
    </Button>
  );

  return (
    <div className={cn(full ? "fixed inset-0 z-50 bg-background p-2 sm:p-3" : "space-y-2", className)}>
      {!bare && (
        <div className="flex flex-wrap items-center gap-1.5">
          {extra}
          <div className="inline-flex items-center gap-0.5 rounded-full border bg-background p-0.5" role="group" aria-label={tx("walls")}>
            <Layers className="ms-1.5 size-3.5 text-muted-foreground" aria-hidden="true" />
            {seg("full", tx("wfull"))}{seg("half", tx("half"))}{seg("low", tx("low"))}
          </div>
          {toggle(tint, setTint, Paintbrush, tx("tint"))}
          {toggle(labels, setLabels, labels ? Tag : EyeOff, tx("labels"))}
          {toggle(hq, setHq, Sparkles, tx("hq"))}
        </div>
      )}
      <div
        ref={wrapRef}
        role="application"
        aria-label={tx("label")}
        tabIndex={0}
        className={cn("relative w-full touch-none overflow-hidden rounded-xl border bg-[#f1f2f4] outline-hidden select-none focus-visible:ring-2 focus-visible:ring-ring", full ? "h-[calc(100dvh-4.5rem)]" : "h-[var(--stage-h,28rem)]", hover ? "cursor-pointer" : "cursor-grab active:cursor-grabbing")}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={(e) => { pointers.current.delete(e.pointerId); drag.current = null; pinch.current = null; }}
        onPointerLeave={() => setHover(null)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvasRef} data-aether-canvas-purpose="non-drawing" aria-hidden="true" className="block h-full w-full" />
        {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm">{tx("fail")}</p>}
        {!plan && !failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">{tx("empty")}</p>}
        {labels && labelPts.map((l) => (
          <button
            key={l.id}
            ref={(el) => { if (el) labelRefs.current.set(l.id, el); else labelRefs.current.delete(l.id); }}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onOpenRoom?.(l.id)}
            aria-label={pick(lang, TX.open).replace("{r}", l.name)}
            className={cn("absolute start-0 top-0 z-10 inline-flex items-center gap-1 rounded-full border bg-background/90 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm backdrop-blur transition-colors hover:bg-background ltr:left-0 rtl:right-auto", (hover === l.id || activeRoom === l.id) && "ring-2 ring-orange-500")}
            style={{ visibility: "hidden", left: 0, right: "auto" }}
            title={`${roomTypeLabel(l.type, lang)} · ${l.area.toFixed(1)} m²`}
          >
            <span className="size-2 rounded-full" style={{ background: ROOM_TONE[l.type] }} aria-hidden="true" />
            {l.name}
            <span className="text-muted-foreground tabular-nums">{l.area.toFixed(1)}</span>
          </button>
        ))}
        {!bare && (
          <>
            <div className="absolute end-2 bottom-2 flex gap-1" dir="ltr">
              <Button size="icon" variant="secondary" className="size-8" aria-label={tx("zoomOut")} title={tx("zoomOut")} onClick={() => zoomAt(1.25)}><ZoomOut className="size-4" /></Button>
              <Button size="icon" variant="secondary" className="size-8" aria-label={tx("zoomIn")} title={tx("zoomIn")} onClick={() => zoomAt(0.8)}><ZoomIn className="size-4" /></Button>
              <Button size="icon" variant="secondary" className="size-8" aria-label={tx("left")} title={tx("left")} onClick={() => { goal.current = null; cam.current.yaw += 0.5; }}><RotateCcw className="size-4" /></Button>
              <Button size="icon" variant="secondary" className="size-8" aria-label={tx("right")} title={tx("right")} onClick={() => { goal.current = null; cam.current.yaw -= 0.5; }}><RotateCw className="size-4" /></Button>
              <Button size="icon" variant={top ? "default" : "secondary"} className="size-8" aria-pressed={top} aria-label={top ? tx("persp") : tx("top")} title={top ? tx("persp") : tx("top")} onClick={() => setTop((v) => !v)}><Grid2x2 className="size-4" /></Button>
              <Button size="icon" variant="secondary" className="size-8" aria-label={tx("reset")} title={tx("reset")} onClick={reset}><Box className="size-4" /></Button>
              <Button size="icon" variant="secondary" className="size-8" aria-label={full ? tx("exitFull") : tx("full")} title={full ? tx("exitFull") : tx("full")} onClick={() => setFull((v) => !v)}>{full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}</Button>
            </div>
          </>
        )}
      </div>
      {!bare && <p className="text-xs text-muted-foreground">{tx("hint")}</p>}
    </div>
  );
}
