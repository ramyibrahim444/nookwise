import { useEffect, useMemo, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent } from "react";
import * as THREE from "three";
import { Copy, Grid2x2, Move3d, RotateCcw, RotateCw, Sparkles, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppShortcut, useShortcutScope } from "@/components/shortcut-provider";
import type { Room } from "@/lib/nook-data";
import { NOOK_KIND_MIME, catalogItem, clampItem, newItemId, normRot, pick, roomTypeLabel, snapToWall, type PlacedItem } from "@/lib/nook-catalog";
import { buildRoom, fitSun, setupRenderer, studioEnvironment, type Bag } from "@/lib/nook-scene";
import type { RoomDoor, Side } from "@/lib/nook-home";
import { useLang, useNook, useT } from "@/lib/nook-store";

export interface Room3DApi {
  /** JPEG data URL of the current view without selection marks, or null. */
  snapshot: () => string | null;
}

interface Props {
  room: Room;
  wall: string;
  floor: string;
  accent: string;
  /** "hdf" shows planks in dry rooms; anything else shows tiles. */
  floorStyle?: string;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Called with the full item list after a move, turn, copy or removal. */
  onItems?: (items: PlacedItem[]) => void;
  /** Called while the room's corner handle is dragged. */
  onResize?: (width: number, length: number) => void;
  /** Called when a catalogue item is dropped on the floor (room-centred metres). */
  onDropKind?: (kind: string, x: number, z: number) => void;
  /** Shows a "realistic picture" button when set. */
  onPicture?: () => void;
  apiRef?: MutableRefObject<Room3DApi | null>;
  /** Doorways from the whole-home plan. */
  doors?: RoomDoor[];
  /** Walls shared with neighbouring rooms (no window). */
  shared?: Side[];
}

const TX = {
  hint: ["Drag furniture to move it · drag empty space to look around · drag the orange dot to resize the room · keyboard: arrows move, R turns, Delete removes", "اسحب القطعة لتحريكها · اسحب المساحة الفارغة للدوران · اسحب النقطة البرتقالية لتغيير مقاس الغرفة · لوحة المفاتيح: الأسهم للتحريك، R للتدوير، Delete للحذف"],
  turnL: ["Turn left 15°", "تدوير يسار ١٥°"], turnR: ["Turn right 15°", "تدوير يمين ١٥°"], turn90: ["Turn 90°", "تدوير ٩٠°"],
  knob: ["Drag sideways to rotate", "اسحب يمينًا أو يسارًا للتدوير"],
  copy: ["Duplicate", "تكرار"], remove: ["Remove", "حذف"],
  zoomIn: ["Zoom in", "تكبير"], zoomOut: ["Zoom out", "تصغير"],
  top: ["Top view", "منظر علوي"], persp: ["3D view", "منظر ثلاثي الأبعاد"],
  resize: ["Drag to resize the room", "اسحب لتغيير مقاس الغرفة"],
  picture: ["Realistic picture", "صورة واقعية"],
  drop: ["Drop here to place it", "أفلت هنا لوضعها"],
} as const;


type Drag =
  | { mode: "orbit"; x: number; y: number; moved: number }
  | { mode: "item"; id: string; ox: number; oz: number; moved: number; live: PlacedItem; sx: number; sy: number }
  | { mode: "rotate"; id: string; x: number; start: number; live: PlacedItem }
  | { mode: "resize"; w: number; l: number };

const doorOpts = (key: string) => { const [doors, shared] = JSON.parse(key) as [RoomDoor[], Side[]]; return { doors, shared }; };

/** Interactive 3D room: drag items, rotate with the on-screen knob, resize the room, drop catalogue items. */
export function Room3D({ room, wall, floor, accent, floorStyle = "porcelain", selectedId = null, onSelect, onItems, onResize, onDropKind, onPicture, apiRef, doors = [], shared = [] }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toolRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const view = useRef({ yaw: 0.7, pitch: 0.55, zoom: 1, top: false });
  const [top, setTop] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [sizeLabel, setSizeLabel] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<number | null>(null);
  const t = useT();
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const { width: w, length: l, height: h, type } = room;
  const itemsKey = JSON.stringify(room.items);
  const items = useMemo(() => JSON.parse(itemsKey) as PlacedItem[], [itemsKey]);
  const doorsKey = JSON.stringify([doors, shared]);
  const finishKey = room.finish ? JSON.stringify(room.finish) : "";
  const tilesKey = useNook((s) => s.custom.filter((c) => c.tile).map((c) => c.id).join());
  const latest = useRef({ items, w, l, h, selectedId, onItems, onSelect, onResize });
  latest.current = { items, w, l, h, selectedId, onItems, onSelect, onResize };

  // Three.js objects that live as long as the component.
  const three = useRef<{
    renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; root: THREE.Group;
    groups: Map<string, THREE.Group>; marks: THREE.Object3D[]; ray: THREE.Raycaster;
    sun: THREE.DirectionalLight; walls: { side: string; group: THREE.Group }[];
  } | null>(null);

  // Mount: renderer, camera, render loop, overlay tracking.
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    const sun = setupRenderer(renderer, scene);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studio = studioEnvironment();
    const envTex = pmrem.fromScene(studio.scene, 0.04).texture;
    studio.dispose();
    scene.environment = envTex;
    scene.environmentIntensity = 0.45;
    const root = new THREE.Group();
    scene.add(root);
    three.current = { renderer, scene, camera, root, groups: new Map(), marks: [], ray: new THREE.Raycaster(), sun, walls: [] };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(r.height, 1);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const v3 = new THREE.Vector3();
    const place = (el: HTMLElement | null, p: THREE.Vector3 | null) => {
      if (!el) return;
      if (!p) { el.style.visibility = "hidden"; return; }
      v3.copy(p).project(camera);
      const r = canvas.getBoundingClientRect();
      const inView = v3.z < 1 && Math.abs(v3.x) <= 1.1 && Math.abs(v3.y) <= 1.1;
      el.style.visibility = inView ? "visible" : "hidden";
      el.style.transform = `translate(${((v3.x + 1) / 2) * r.width}px, ${((1 - v3.y) / 2) * r.height}px) translate(-50%, -50%)`;
    };

    let raf = 0;
    const loop = () => {
      const { w: cw, l: cl, h: ch, selectedId: sel } = latest.current;
      const vw = view.current;
      const span = Math.max(cw, cl);
      if (vw.top) {
        const d = ((span * 0.62) / Math.tan((camera.fov * Math.PI) / 360)) * Math.max(1, 1 / camera.aspect) * vw.zoom + ch;
        camera.position.set(0, d, 0.001);
        camera.lookAt(0, 0, 0);
      } else {
        const radius = (span * 1.55 + 1.5) * vw.zoom;
        camera.position.set(Math.sin(vw.yaw) * Math.cos(vw.pitch) * radius, Math.sin(vw.pitch) * radius + ch * 0.3, Math.cos(vw.yaw) * Math.cos(vw.pitch) * radius);
        camera.lookAt(0, ch * 0.3, 0);
      }
      // Cut away the walls between the camera and the room so it is always visible.
      for (const wl of three.current?.walls ?? []) {
        const n = wl.side === "back" ? [0, -1] : wl.side === "front" ? [0, 1] : wl.side === "left" ? [-1, 0] : [1, 0];
        const off = wl.side === "back" || wl.side === "front" ? cl / 2 : cw / 2;
        const out = camera.position.x * n[0] + camera.position.z * n[1] - off;
        wl.group.visible = vw.top ? true : out < 0.05;
      }
      renderer.render(scene, camera);
      const g = sel ? three.current?.groups.get(sel) : undefined;
      if (g) {
        const box = new THREE.Box3().setFromObject(g);
        place(toolRef.current, new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y + 0.15, (box.min.z + box.max.z) / 2));
      } else place(toolRef.current, null);
      place(handleRef.current, new THREE.Vector3(cw / 2, 0.02, cl / 2));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      three.current = null;
    };
  }, []);

  // Build the room shell and items whenever the content changes.
  useEffect(() => {
    const T = three.current;
    if (!T) return;
    const { root } = T;
    const disposables: Bag = [];
    const built = buildRoom(root, { id: "", name: "", type, width: w, length: l, height: h, items, finish: finishKey ? (JSON.parse(finishKey) as Room["finish"]) : undefined }, { wall, floor, accent, floorStyle, ...doorOpts(doorsKey), selectedId }, disposables);
    const { groups, marks } = built;
    T.walls = built.walls;
    fitSun(T.sun, 0, 0, Math.max(w, l) + 1);
    T.groups = groups;
    T.marks = marks;
    return () => {
      root.clear();
      disposables.forEach((d) => d.dispose());
    };
  }, [w, l, h, type, items, wall, floor, accent, floorStyle, selectedId, doorsKey, finishKey, tilesKey]);

  // Snapshot for the realistic-picture feature.
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      snapshot: () => {
        const T = three.current;
        if (!T) return null;
        T.marks.forEach((m) => { m.visible = false; });
        T.renderer.render(T.scene, T.camera);
        const url = T.renderer.domElement.toDataURL("image/jpeg", 0.9);
        T.marks.forEach((m) => { m.visible = true; });
        return url;
      },
    };
    return () => { apiRef.current = null; };
  }, [apiRef]);

  // Ray helpers.
  const ndc = (cx: number, cy: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  };
  const floorPoint = (cx: number, cy: number) => {
    const T = three.current;
    if (!T || !canvasRef.current) return null;
    T.ray.setFromCamera(ndc(cx, cy), T.camera);
    const p = new THREE.Vector3();
    return T.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null;
  };
  const pickItem = (cx: number, cy: number) => {
    const T = three.current;
    if (!T || !canvasRef.current) return null;
    T.ray.setFromCamera(ndc(cx, cy), T.camera);
    const hit = T.ray.intersectObjects([...T.groups.values()], true).find((x) => x.object.type === "Mesh");
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !o.userData.itemId) o = o.parent;
    return (o?.userData.itemId as string | undefined) ?? null;
  };
  const showLive = (p: PlacedItem) => {
    const g = three.current?.groups.get(p.id);
    if (!g) return;
    g.position.set(p.x, 0, p.z);
    g.rotation.y = (p.rot * Math.PI) / 180;
  };
  const commit = (p: PlacedItem) => latest.current.onItems?.(latest.current.items.map((x) => (x.id === p.id ? p : x)));
  const snap = (v: number) => Math.round(v * 20) / 20;

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) { drag.current = null; pinch.current = null; return; }
    const id = pickItem(e.clientX, e.clientY);
    const it = id ? latest.current.items.find((x) => x.id === id) : undefined;
    const fp = it ? floorPoint(e.clientX, e.clientY) : null;
    if (it && fp && onItems) {
      if (id !== latest.current.selectedId) onSelect?.(id);
      drag.current = { mode: "item", id: it.id, ox: fp.x - it.x, oz: fp.z - it.z, moved: 0, live: it, sx: e.clientX, sy: e.clientY };
    } else {
      if (it) onSelect?.(it.id);
      drag.current = { mode: "orbit", x: e.clientX, y: e.clientY, moved: 0 };
    }
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current) view.current.zoom = Math.max(0.45, Math.min(2.2, view.current.zoom * (pinch.current / d)));
      pinch.current = d;
      return;
    }
    const d = drag.current;
    if (!d) return;
    const { w: cw, l: cl } = latest.current;
    if (d.mode === "orbit") {
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!view.current.top) {
        view.current.yaw -= dx * 0.01;
        view.current.pitch = Math.max(0.12, Math.min(1.35, view.current.pitch + dy * 0.006));
      }
      drag.current = { ...d, x: e.clientX, y: e.clientY, moved: d.moved + Math.abs(dx) + Math.abs(dy) };
    } else if (d.mode === "item") {
      const fp = floorPoint(e.clientX, e.clientY);
      if (!fp) return;
      let p = clampItem({ ...d.live, x: snap(fp.x - d.ox), z: snap(fp.z - d.oz) }, cw, cl);
      p = snapToWall(p, cw, cl, 0.12);
      showLive(p);
      d.live = p;
      d.moved = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
    } else if (d.mode === "resize") {
      const fp = floorPoint(e.clientX, e.clientY);
      if (!fp) return;
      const nw = Math.max(1, Math.min(15, snap(Math.abs(fp.x) * 2)));
      const nl = Math.max(1, Math.min(15, snap(Math.abs(fp.z) * 2)));
      if (nw !== d.w || nl !== d.l) {
        drag.current = { mode: "resize", w: nw, l: nl };
        setSizeLabel(`${nw.toFixed(2)} × ${nl.toFixed(2)} ${t("art.m")}`);
        latest.current.onResize?.(nw, nl);
      }
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.mode === "orbit" && d.moved < 4) {
      const id = pickItem(e.clientX, e.clientY);
      onSelect?.(id);
    } else if (d.mode === "item" && d.moved >= 3) commit(d.live);
    else if (d.mode === "resize") setSizeLabel(null);
  };

  // Rotation knob: drag sideways to turn the selected item freely (5° steps).
  const knobDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const it = latest.current.items.find((x) => x.id === latest.current.selectedId);
    if (!it) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode: "rotate", id: it.id, x: e.clientX, start: it.rot, live: it };
  };
  const knobMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.mode !== "rotate") return;
    e.stopPropagation();
    const rot = normRot(Math.round((d.start + (e.clientX - d.x) * 1.2) / 5) * 5);
    const p = clampItem({ ...d.live, rot }, latest.current.w, latest.current.l);
    showLive(p);
    d.live = p;
  };
  const knobUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.mode !== "rotate") return;
    e.stopPropagation();
    drag.current = null;
    commit(d.live);
  };

  const sel = items.find((x) => x.id === selectedId);
  const selC = sel ? catalogItem(sel.kind) : undefined;
  const turn = (deg: number) => sel && commit(clampItem({ ...sel, rot: normRot(sel.rot + deg) }, w, l));
  const nudge = (dx: number, dz: number) => sel && commit(clampItem({ ...sel, x: sel.x + dx, z: sel.z + dz }, w, l));
  const duplicate = () => {
    if (!sel || !onItems) return;
    const copy = clampItem({ ...sel, id: newItemId(), x: sel.x + 0.3, z: sel.z + 0.3 }, w, l);
    onItems([...items, copy]);
    onSelect?.(copy.id);
  };
  const remove = () => {
    if (!sel || !onItems) return;
    onItems(items.filter((x) => x.id !== sel.id));
    onSelect?.(null);
  };
  // Keyboard editing while the 3D view has focus.
  const scope = useShortcutScope("room-3d");
  const on = { scope, enabled: !!sel };
  useAppShortcut(["left", "shift+left"], (e) => nudge(e.shiftKey ? -0.25 : -0.05, 0), on);
  useAppShortcut(["right", "shift+right"], (e) => nudge(e.shiftKey ? 0.25 : 0.05, 0), on);
  useAppShortcut(["up", "shift+up"], (e) => nudge(0, e.shiftKey ? -0.25 : -0.05), on);
  useAppShortcut(["down", "shift+down"], (e) => nudge(0, e.shiftKey ? 0.25 : 0.05), on);
  useAppShortcut("r", () => turn(15), on);
  useAppShortcut("shift+r", () => turn(-15), on);
  useAppShortcut(["delete", "backspace"], () => remove(), on);
  useAppShortcut("escape", () => onSelect?.(null), on);

  const zoom = (f: number) => { view.current.zoom = Math.max(0.45, Math.min(2.2, view.current.zoom * f)); };
  const toggleTop = () => { view.current.top = !view.current.top; setTop(view.current.top); };
  const typeName = roomTypeLabel(type, lang);
  const stop = (e: ReactPointerEvent) => e.stopPropagation();

  return (
    <div className="space-y-2">
      <div className="relative">
        <div
          ref={wrapRef}
          tabIndex={0}
          role="application"
          aria-roledescription="3D room editor"
          aria-label={t("3d.label", { name: `${room.name} (${typeName})`, w: room.width, l: room.length, h: room.height })}
          className={`relative h-[var(--stage-h,26rem)] w-full cursor-grab touch-none overflow-hidden rounded-xl border bg-muted/40 outline-hidden select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing ${dropping ? "ring-2 ring-primary" : ""}`}
          {...scope.bindings}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={(e) => { pointers.current.delete(e.pointerId); drag.current = null; setSizeLabel(null); }}
          onWheel={(e) => { if (e.ctrlKey || e.metaKey) zoom(e.deltaY > 0 ? 1.08 : 0.92); }}
          onDragOver={(e) => { if (onDropKind && e.dataTransfer.types.includes(NOOK_KIND_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setDropping(true); } }}
          onDragLeave={() => setDropping(false)}
          onDrop={(e) => {
            setDropping(false);
            const kind = e.dataTransfer.getData(NOOK_KIND_MIME);
            if (!kind || !onDropKind) return;
            e.preventDefault();
            const fp = floorPoint(e.clientX, e.clientY);
            onDropKind(kind, fp ? fp.x : 0, fp ? fp.z : 0);
          }}
        >
          <canvas ref={canvasRef} data-aether-canvas-purpose="non-drawing" aria-hidden="true" className="block h-full w-full" />
          {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm">{t("3d.fail")}</p>}

          {/* Floating toolbar over the selected item */}
          <div ref={toolRef} className="pointer-events-none absolute z-10" style={{ visibility: "hidden", left: 0, top: 0 }} dir="ltr">
            {sel && selC && onItems && (
              <div className="pointer-events-auto flex -translate-y-6 items-center gap-0.5 rounded-full border bg-background/95 p-1 shadow-lg" onPointerDown={stop}>
                <span className="max-w-28 truncate px-2 text-xs font-medium" dir="auto">{pick(lang, selC.label)}</span>
                <Button size="icon" variant="ghost" className="size-8 rounded-full" aria-label={tx("turnL")} title={tx("turnL")} onClick={() => turn(-15)}><RotateCcw className="size-4" /></Button>
                <button
                  type="button"
                  aria-label={tx("knob")}
                  title={tx("knob")}
                  className="grid size-8 cursor-ew-resize touch-none place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums"
                  onPointerDown={knobDown}
                  onPointerMove={knobMove}
                  onPointerUp={knobUp}
                >
                  {Math.round(sel.rot)}°
                </button>
                <Button size="icon" variant="ghost" className="size-8 rounded-full" aria-label={tx("turnR")} title={tx("turnR")} onClick={() => turn(15)}><RotateCw className="size-4" /></Button>
                <Button size="sm" variant="ghost" className="h-8 rounded-full px-2 text-xs" onClick={() => turn(90)}>90°</Button>
                <Button size="icon" variant="ghost" className="size-8 rounded-full" aria-label={tx("copy")} title={tx("copy")} onClick={duplicate}><Copy className="size-4" /></Button>
                <Button size="icon" variant="ghost" className="size-8 rounded-full text-destructive" aria-label={tx("remove")} title={tx("remove")} onClick={remove}><Trash2 className="size-4" /></Button>
              </div>
            )}
          </div>

          {/* Room corner handle */}
          {onResize && (
            <button
              ref={handleRef}
              type="button"
              aria-label={tx("resize")}
              title={tx("resize")}
              className="absolute z-10 grid size-7 cursor-nwse-resize touch-none place-items-center rounded-full border-2 border-white bg-orange-600 shadow-md"
              style={{ visibility: "hidden", left: 0, top: 0 }}
              onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { mode: "resize", w, l }; setSizeLabel(`${w.toFixed(2)} × ${l.toFixed(2)} ${t("art.m")}`); }}
              onPointerMove={(e) => { if (drag.current?.mode === "resize") { e.stopPropagation(); onMove(e as unknown as ReactPointerEvent<HTMLDivElement>); } }}
              onPointerUp={(e) => { e.stopPropagation(); drag.current = null; setSizeLabel(null); }}
            >
              <Move3d className="size-3.5 text-white" aria-hidden="true" />
            </button>
          )}
          {sizeLabel && <span className="pointer-events-none absolute inset-x-0 top-12 mx-auto w-fit rounded-full bg-foreground px-3 py-1 text-sm font-medium text-background tabular-nums">{sizeLabel}</span>}
          {dropping && <span className="pointer-events-none absolute inset-x-0 bottom-14 mx-auto w-fit rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground">{tx("drop")}</span>}
        </div>
        <span className="pointer-events-none absolute start-3 top-3 rounded-full bg-background/85 px-2.5 py-1 text-xs font-medium shadow-sm">{typeName} · {w.toFixed(2)} × {l.toFixed(2)} {t("art.m")}</span>
        <div className="absolute end-3 top-3 flex gap-1" dir="ltr">
          {onPicture && (
            <Button size="sm" onClick={onPicture}><Sparkles className="size-4" /> {tx("picture")}</Button>
          )}
        </div>
        <div className="absolute end-3 bottom-3 flex gap-1" dir="ltr">
          <Button size="icon" variant="secondary" aria-label={tx("zoomOut")} title={tx("zoomOut")} onClick={() => zoom(1.15)}><ZoomOut className="size-4" /></Button>
          <Button size="icon" variant="secondary" aria-label={tx("zoomIn")} title={tx("zoomIn")} onClick={() => zoom(0.87)}><ZoomIn className="size-4" /></Button>
          <Button size="icon" variant={top ? "default" : "secondary"} aria-pressed={top} aria-label={top ? tx("persp") : tx("top")} title={top ? tx("persp") : tx("top")} onClick={toggleTop}><Grid2x2 className="size-4" /></Button>
          {!top && (
            <>
              <Button size="icon" variant="secondary" aria-label={t("3d.left")} onClick={() => { view.current.yaw += 0.4; }}><RotateCcw className="size-4" /></Button>
              <Button size="icon" variant="secondary" aria-label={t("3d.right")} onClick={() => { view.current.yaw -= 0.4; }}><RotateCw className="size-4" /></Button>
            </>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{tx("hint")}</p>
    </div>
  );
}
