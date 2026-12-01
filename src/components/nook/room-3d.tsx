import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Room } from "@/lib/nook-data";
import { catalogItem, clampItem, roomTypeLabel, type PlacedItem, type Tone } from "@/lib/nook-catalog";
import { useLang, useT } from "@/lib/nook-store";

interface Props {
  room: Room;
  wall: string;
  floor: string;
  accent: string;
  /** "hdf" shows planks in dry rooms; anything else shows tiles. */
  floorStyle?: string;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
}

const TONES: Record<Exclude<Tone, "accent">, { color: string; rough: number; metal?: number; opacity?: number }> = {
  wood: { color: "#a27a55", rough: 0.75 },
  white: { color: "#f6f5f2", rough: 0.35 },
  steel: { color: "#b9bec4", rough: 0.3, metal: 0.6 },
  dark: { color: "#2d2f33", rough: 0.6 },
  glass: { color: "#bfe3ec", rough: 0.05, opacity: 0.35 },
  stone: { color: "#d9d3c7", rough: 0.4 },
  green: { color: "#4f7a4a", rough: 0.9 },
  fabric: { color: "#c9bfae", rough: 0.95 },
};

/** Lines on a wall or floor plane to suggest tiles or planks. */
function grid(axis: "floor" | "back" | "left", a0: number, a1: number, b0: number, b1: number, stepA: number, stepB: number, offset: number, stagger = false) {
  const pts: number[] = [];
  const push = (a: number, b: number) => {
    if (axis === "floor") pts.push(a, offset, b);
    else if (axis === "back") pts.push(a, b, offset);
    else pts.push(offset, b, a);
  };
  if (stepA > 0) for (let a = a0 + stepA; a < a1 - 1e-3; a += stepA) {
    if (!stagger) { push(a, b0); push(a, b1); }
  }
  let row = 0;
  for (let b = b0 + stepB; b < b1 - 1e-3; b += stepB) { push(a0, b); push(a1, b); row++; }
  if (stagger) {
    // Plank ends: short joints offset row by row.
    row = 0;
    for (let b = b0; b < b1 - 1e-3; b += stepB, row++) {
      for (let a = a0 + (row % 2 ? 0.6 : 1.2); a < a1 - 1e-3; a += 1.2) { push(a, b); push(a, Math.min(b + stepB, b1)); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

/** Orbitable 3D room: shell shaped by room type, plus the items placed in it. */
export function Room3D({ room, wall, floor, accent, floorStyle = "porcelain", selectedId = null, onSelect }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angle = useRef(0.7);
  const drag = useRef<{ x: number; moved: number } | null>(null);
  const pickRef = useRef<(x: number, y: number) => string | null>(() => null);
  const [failed, setFailed] = useState(false);
  const t = useT();
  const lang = useLang();
  const { width: w, length: l, height: h, type } = room;
  const itemsKey = JSON.stringify(room.items);
  // Rebuild only when item content changes, not on every new array.
  const items = useMemo(() => JSON.parse(itemsKey) as PlacedItem[], [itemsKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    scene.add(new THREE.AmbientLight(0xffffff, 1.5));
    const sun = new THREE.DirectionalLight(0xfff3e0, 1.4);
    sun.position.set(4, 8, 5);
    scene.add(sun);

    const disposables: { dispose: () => void }[] = [];
    const mat = (color: string, rough = 0.8, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
      disposables.push(m);
      return m;
    };
    const lineMat = (opacity: number) => {
      const m = new THREE.LineBasicMaterial({ color: "#1f2937", transparent: true, opacity });
      disposables.push(m);
      return m;
    };
    const edgeMat = lineMat(0.3);
    const addBox = (parent: THREE.Object3D, sw: number, sh: number, sd: number, x: number, y: number, z: number, m: THREE.Material, edges = true) => {
      const g = new THREE.BoxGeometry(sw, sh, sd);
      disposables.push(g);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      if (edges) {
        const eg = new THREE.EdgesGeometry(g);
        disposables.push(eg);
        const e = new THREE.LineSegments(eg, edgeMat);
        e.position.copy(mesh.position);
        parent.add(e);
      }
      return mesh;
    };
    const addLines = (g: THREE.BufferGeometry, opacity = 0.18) => {
      disposables.push(g);
      scene.add(new THREE.LineSegments(g, lineMat(opacity)));
    };

    const wet = type === "bathroom" || type === "kitchen";
    const tileColor = "#eef1f2";
    const wallMat = mat(type === "bathroom" ? tileColor : wall, type === "bathroom" ? 0.35 : 0.9, { side: THREE.DoubleSide });
    const floorMat = mat(wet ? "#d6d0c6" : floor, wet ? 0.45 : 0.7);
    const accentMat = mat(accent, 0.6);
    const th = 0.1;

    // Shell: floor, back wall and left wall (cut-away view).
    addBox(scene, w, 0.05, l, 0, -0.025, 0, floorMat);
    addBox(scene, w, h, th, 0, h / 2, -l / 2 - th / 2, wallMat);
    addBox(scene, th, h, l, -w / 2 - th / 2, h / 2, 0, wallMat);

    // Floor pattern.
    if (!wet && floorStyle === "hdf") addLines(grid("floor", -w / 2, w / 2, -l / 2, l / 2, 0, 0.2, 0.002, true));
    else {
      const s = wet ? 0.3 : floorStyle === "marble" ? 0.8 : 0.6;
      addLines(grid("floor", -w / 2, w / 2, -l / 2, l / 2, s, s, 0.002));
    }

    // Walls by room type.
    if (type === "bathroom") {
      addLines(grid("back", -w / 2, w / 2, 0, h, 0.3, 0.6, -l / 2 + 0.002));
      addLines(grid("left", -l / 2, l / 2, 0, h, 0.3, 0.6, -w / 2 + 0.002));
      addBox(scene, Math.min(0.6, w * 0.3), 0.45, 0.02, w * 0.25, h - 0.45, -l / 2 + 0.01, mat("#bfe0e8", 0.1, { transparent: true, opacity: 0.7 }));
    } else {
      if (type === "kitchen") {
        // Tiled splashback between worktop and wall cabinets.
        const sb = mat("#e8e4dc", 0.4);
        addBox(scene, w, 0.65, 0.01, 0, 1.225, -l / 2 + 0.006, sb, false);
        addLines(grid("back", -w / 2, w / 2, 0.9, 1.55, 0.15, 0.075, -l / 2 + 0.012), 0.14);
      }
      // Skirting.
      const sk = mat("#3b3a37", 0.6);
      addBox(scene, w, 0.08, 0.015, 0, 0.04, -l / 2 + 0.008, sk, false);
      addBox(scene, 0.015, 0.08, l, -w / 2 + 0.008, 0.04, 0, sk, false);
      if (type !== "corridor") {
        const big = type === "living" || type === "balcony";
        const ww = Math.min(big ? 1.8 : 1.2, w * 0.45);
        addBox(scene, ww, big ? 1.5 : 1.2, 0.02, w * 0.2, big ? 1.35 : 1.5, -l / 2 + 0.01, mat("#bfe0e8", 0.1, { transparent: true, opacity: 0.7 }));
      }
    }
    // Door on the left wall.
    if (type !== "balcony") addBox(scene, 0.04, 2.1, 0.9, -w / 2 + 0.03, 1.05, Math.min(l / 2 - 0.55, l * 0.3), mat("#f5f1ea", 0.6));

    // Placed items.
    const pickables: THREE.Object3D[] = [];
    const tones = new Map<Tone, THREE.Material>();
    const toneMat = (tn: Tone) => {
      if (tn === "accent") return accentMat;
      let m = tones.get(tn);
      if (!m) {
        const d = TONES[tn];
        m = mat(d.color, d.rough, { metalness: d.metal ?? 0, transparent: d.opacity !== undefined, opacity: d.opacity ?? 1 });
        tones.set(tn, m);
      }
      return m;
    };
    const selMat = lineMat(0.95);
    (selMat as THREE.LineBasicMaterial).color.set("#ea580c");
    for (const raw of items) {
      const it = clampItem(raw, w, l);
      const c = catalogItem(it.kind);
      if (!c) continue;
      const g = new THREE.Group();
      g.position.set(it.x, 0, it.z);
      g.rotation.y = (it.rot * Math.PI) / 180;
      g.userData.itemId = it.id;
      for (const [shape, pw, ph, pd, px, py, pz, tone] of c.parts) {
        const m = toneMat(tone);
        if (shape === "box") addBox(g, pw, ph, pd, px, py, pz, m, tone !== "glass");
        else {
          const geo = shape === "cyl" ? new THREE.CylinderGeometry(pw / 2, pw / 2, ph, 24) : new THREE.SphereGeometry(1, 20, 14);
          disposables.push(geo);
          const mesh = new THREE.Mesh(geo, m);
          if (shape === "ball") mesh.scale.set(pw / 2, ph / 2, pd / 2);
          mesh.position.set(px, py, pz);
          g.add(mesh);
        }
      }
      if (it.id === selectedId) {
        const top = Math.max(...c.parts.map((p) => p[5] + p[2] / 2));
        const bg = new THREE.BoxGeometry(c.w + 0.06, top + 0.04, c.d + 0.06);
        const eg = new THREE.EdgesGeometry(bg);
        disposables.push(bg, eg);
        const e = new THREE.LineSegments(eg, selMat);
        e.position.y = (top + 0.04) / 2;
        g.add(e);
      }
      scene.add(g);
      pickables.push(g);
    }

    const ray = new THREE.Raycaster();
    pickRef.current = (cx, cy) => {
      const r = canvas.getBoundingClientRect();
      const v = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, camera);
      const hit = ray.intersectObjects(pickables, true).find((x) => x.object.type === "Mesh");
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.itemId) o = o.parent;
      return (o?.userData.itemId as string | undefined) ?? null;
    };

    const radius = Math.max(w, l) * 1.55 + 1.5;
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(r.height, 1);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    let raf = 0;
    const loop = () => {
      const a = angle.current;
      camera.position.set(Math.sin(a) * radius, h * 1.35 + 1.2, Math.cos(a) * radius);
      camera.lookAt(0, h * 0.3, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      pickRef.current = () => null;
    };
  }, [w, l, h, type, items, wall, floor, accent, floorStyle, selectedId]);

  const typeName = roomTypeLabel(type, lang);

  return (
    <div className="relative">
      <div
        ref={wrapRef}
        className="relative h-80 w-full cursor-grab touch-none overflow-hidden rounded-xl border bg-muted/40 active:cursor-grabbing sm:h-96"
        onPointerDown={(e) => { drag.current = { x: e.clientX, moved: 0 }; (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x;
          angle.current -= dx * 0.01;
          drag.current = { x: e.clientX, moved: drag.current.moved + Math.abs(dx) };
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d && d.moved < 4 && onSelect) onSelect(pickRef.current(e.clientX, e.clientY));
        }}
        onPointerCancel={() => { drag.current = null; }}
      >
        <canvas
          ref={canvasRef}
          data-aether-canvas-purpose="non-drawing"
          role="img"
          aria-label={t("3d.label", { name: `${room.name} (${typeName})`, w: room.width, l: room.length, h: room.height })}
          className="block h-full w-full"
        />
        {failed && (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm">
            {t("3d.fail")}
          </p>
        )}
      </div>
      <span className="pointer-events-none absolute start-3 top-3 rounded-full bg-background/85 px-2.5 py-1 text-xs font-medium shadow-sm">{typeName}</span>
      <div className="absolute end-3 bottom-3 flex gap-1" dir="ltr">
        <Button size="icon" variant="secondary" aria-label={t("3d.left")} onClick={() => { angle.current += 0.4; }}>
          <RotateCcw className="size-4" />
        </Button>
        <Button size="icon" variant="secondary" aria-label={t("3d.right")} onClick={() => { angle.current -= 0.4; }}>
          <RotateCw className="size-4" />
        </Button>
      </div>
    </div>
  );
}
