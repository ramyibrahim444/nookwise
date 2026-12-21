import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import * as THREE from "three";
import { ArrowDown, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUp, ArrowUpToLine, Circle, Download, Film, Footprints, Maximize2, Minimize2, Moon, Square, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppShortcut, useShortcutScope } from "@/components/shortcut-provider";
import { pick } from "@/lib/nook-catalog";
import { useLang, useNook } from "@/lib/nook-store";
import { cn } from "@/lib/utils";
import { fitSun, setupRenderer, studioEnvironment, type Bag } from "@/lib/nook-scene";
import { texture } from "@/lib/nook-textures";
import { isConnector, LEVEL_H } from "@/lib/nook-home";
import { floorName } from "@/lib/nook-units";
import type { Room } from "@/lib/nook-data";
import { nodeMap, type Plans, type Pt } from "@/lib/fp-model";
import { buildFloor, floorExtent } from "@/lib/fp-scene";
import { levelOfRoom, planDoors } from "@/lib/fp-rooms";
import { buildNav, cornerView, navFree, navPath, navRoomAt, nearestFree, viewpoint, type NavGrid } from "@/lib/fp-nav";

const TX = {
  label: ["Walk-through of the whole home", "جولة داخل الشقة كاملة"],
  hint: ["Drag to look around · tap the floor to walk there · arrow keys or W A S D to move · use the room buttons to jump", "اسحب للنظر حولك · انقر الأرضية للمشي إليها · الأسهم أو W A S D للتحرك · استخدم أزرار الغرف للانتقال"],
  fwd: ["Walk forward", "تقدم"], back: ["Step back", "رجوع"], left: ["Turn left", "التفت يسارًا"], right: ["Turn right", "التفت يمينًا"],
  tour: ["Play tour", "شغّل الجولة"], stop: ["Stop", "إيقاف"],
  rec: ["Record tour video", "سجّل فيديو الجولة"], recording: ["Recording…", "جارٍ التسجيل…"],
  dl: ["Download video", "حمّل الفيديو"],
  noRec: ["This browser can't record video; the tour plays without recording.", "هذا المتصفح لا يدعم تسجيل الفيديو؛ ستعمل الجولة بدون تسجيل."],
  go: ["Go to", "اذهب إلى"],
  fail: ["3D walk-through isn't available in this browser.", "الجولة ثلاثية الأبعاد غير متاحة في هذا المتصفح."],
  day: ["Daylight", "نهار"], evening: ["Evening lights", "إضاءة مسائية"], mood: ["Lighting", "الإضاءة"],
  full: ["Full screen", "ملء الشاشة"], exitFull: ["Exit full screen", "إنهاء ملء الشاشة"],
  map: ["Mini map", "خريطة مصغرة"],
  up: ["Go upstairs", "اصعد للدور الأعلى"], down: ["Go downstairs", "انزل للدور الأسفل"],
  alone: ["Tip: add doors between rooms on the plan so you can walk between them.", "نصيحة: أضف أبوابًا بين الغرف على المسقط لتتمكن من المشي بينها."],
  route: ["The walk keeps to free floor space: it goes round furniture and through doorways.", "الجولة تمشي في المساحة الفاضية فقط: تلف حول الأثاث وتعدّي من الأبواب."],
} as const;
interface Props {
  rooms: Room[];
  plans: Plans;
  wall: string;
  floor: string;
  accent: string;
  floorStyle?: string;
  tileHeight?: number | null;
  startId?: string;
  /** Where the walker is (plan metres + heading), a few times a second. */
  onWhere?: (x: number, z: number, yaw: number, roomId: string | null, level: number) => void;
}

const EYE = 1.62;
const SPEED = 1.15; // m/s

type Step = { x: number; z: number; pause?: number; look?: number; jump?: boolean; climb?: number; face?: number };

/** First-person walk through every room: routes go round furniture and through doorways (never through walls). */
export function HomeWalk({ rooms, plans, wall, floor, accent, floorStyle, tileHeight = null, startId, onWhere }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [touring, setTouring] = useState(false);
  const [recording, setRecording] = useState(false);
  const [video, setVideo] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [mood, setMood] = useState<"day" | "evening">("day");
  const [full, setFull] = useState(false);
  const [here, setHere] = useState<string | null>(null);
  const [pose, setPose] = useState({ x: 0, z: 0, yaw: 0 });
  const tilesKey = useNook((st) => st.custom.filter((c) => c.tile).map((c) => c.id).join());
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const lamps = useRef<{ lights: THREE.PointLight[]; glows: THREE.MeshStandardMaterial[] }>({ lights: [], glows: [] });
  const levels = useMemo(() => [...new Set(rooms.filter((r) => r.loop?.length && plans[String(levelOfRoom(r))]).map(levelOfRoom))].sort((a, b) => a - b), [rooms, plans]);
  const startRoom = rooms.find((r) => r.id === startId && r.loop?.length) ?? rooms.find((r) => r.loop?.length);
  const me = useRef({ x: 0, z: 0, yaw: Math.PI, pitch: -0.05, level: startRoom ? levelOfRoom(startRoom) : 0, from: 0, y: 0, placed: false });
  const path = useRef<Step[]>([]);
  const [lv, setLv] = useState(me.current.level);
  const levelGroups = useRef(new Map<number, THREE.Group>());
  const grids = useRef(new Map<number, NavGrid | null>());
  const hold = useRef<{ move: number; turn: number }>({ move: 0, turn: 0 });
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const latest = useRef({ rooms, plans, onWhere });
  latest.current = { rooms, plans, onWhere };
  const T = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; root: THREE.Group; sun: THREE.DirectionalLight; ray: THREE.Raycaster; hemi: THREE.HemisphereLight | null; sky: THREE.Mesh; skyMat: THREE.MeshBasicMaterial; ground: THREE.MeshStandardMaterial } | null>(null);
  const tourDone = useRef<(() => void) | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  const grid = (L = me.current.level) => grids.current.get(L) ?? null;
  const allowed = (x: number, z: number) => navFree(grid(), { x, z });
  const spotIn = (roomId: string, L: number): Pt | null => { const g = grid(L); return g ? viewpoint(g, roomId) : null; };
  /** Waypoints on the current floor to a point, round furniture and through doorways. */
  const route = (to: Pt, L = me.current.level, from: Pt = { x: me.current.x, z: me.current.z }): Step[] => {
    const g = grid(L);
    if (!g) return [{ ...to, jump: true }];
    const p = navPath(g, from, to);
    return p ? p.map((q) => ({ x: q.x, z: q.z })) : [{ ...(nearestFree(g, to) ?? to), jump: true }];
  };
  const connectorOn = (L: number) => latest.current.rooms.find((r) => levelOfRoom(r) === L && r.loop?.length && isConnector(r.type));

  // Mount renderer and loop.
  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#dfe9ee");
    const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 200);
    const sun = setupRenderer(renderer, scene);
    const hemi = (scene.children.find((c) => (c as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight | undefined) ?? null;
    // Sky dome (vertical gradient, re-tinted per mood) and outdoor paving seen through the windows.
    const skyGeo = new THREE.SphereGeometry(90, 32, 16);
    skyGeo.setAttribute("color", new THREE.Float32BufferAttribute(new Array(skyGeo.attributes.position.count * 3).fill(1), 3));
    const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    scene.add(sky);
    const groundMat = new THREE.MeshStandardMaterial({ color: "#b9b2a6", map: texture("tiles"), roughness: 0.95 });
    const gg = new THREE.PlaneGeometry(160, 160);
    const uv = gg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 160 / 1.2, uv.getY(i) * 160 / 1.2);
    const ground = new THREE.Mesh(gg, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studio = studioEnvironment();
    const envTex = pmrem.fromScene(studio.scene, 0.04).texture;
    studio.dispose();
    scene.environment = envTex;
    scene.environmentIntensity = 0.4;
    const root = new THREE.Group();
    scene.add(root);
    T.current = { renderer, scene, camera, root, sun, ray: new THREE.Raycaster(), hemi, sky, skyMat, ground: groundMat };
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(1, r.height);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    let raf = 0, last = performance.now(), lastReport = 0, walked = 0, bob = 0;
    let lastX = me.current.x, lastZ = me.current.z;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = me.current;
      // Held buttons.
      if (hold.current.turn) m.yaw += hold.current.turn * dt * 1.6;
      if (hold.current.move) {
        const g = grids.current.get(m.level) ?? null;
        const ok = (x: number, z: number) => navFree(g, { x, z });
        const nx = m.x - Math.sin(m.yaw) * hold.current.move * SPEED * dt, nz = m.z - Math.cos(m.yaw) * hold.current.move * SPEED * dt;
        if (ok(nx, nz)) { m.x = nx; m.z = nz; } else if (ok(nx, m.z)) m.x = nx; else if (ok(m.x, nz)) m.z = nz;
      }
      // Follow the current route.
      const target = path.current[0];
      if (target) {
        if (target.climb !== undefined) {
          // Change floor: rise (or descend) in the stairwell to the same spot on the other floor.
          m.from = m.level;
          m.level = target.climb;
          m.x = target.x; m.z = target.z;
          setLv(target.climb);
          path.current.shift();
        } else if (target.jump) {
          m.x = target.x; m.z = target.z;
          path.current.shift();
        } else if (target.pause !== undefined) {
          m.yaw += (target.look ?? 0) * dt;
          target.pause -= dt;
          if (target.pause <= 0) path.current.shift();
        } else if (target.face !== undefined) {
          // Turn on the spot to look across the room.
          let dy = target.face - m.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          m.yaw += dy * Math.min(1, dt * 3);
          if (Math.abs(dy) < 0.02) path.current.shift();
        } else {
          const dx = target.x - m.x, dz = target.z - m.z, dist = Math.hypot(dx, dz);
          const want = Math.atan2(-dx, -dz);
          let dy = want - m.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          m.yaw += dy * Math.min(1, dt * 3.2);
          // Slow down for sharp turns so the camera never swings through furniture.
          const step = Math.min(dist, SPEED * dt * (Math.abs(dy) > 0.9 ? 0.35 : 1));
          if (dist < 0.06) path.current.shift();
          else { m.x += (dx / dist) * step; m.z += (dz / dist) * step; }
        }
        if (!path.current.length && tourDone.current) { const f = tourDone.current; tourDone.current = null; f(); }
      }
      // Gentle head-bob while walking; settles when standing still.
      const moved = Math.hypot(m.x - lastX, m.z - lastZ);
      lastX = m.x; lastZ = m.z;
      walked += moved;
      bob += ((moved > 0.0005 ? 1 : 0) - bob) * Math.min(1, dt * 6);
      // Ease the eye height to the current floor (a smooth climb between floors).
      const wantY = m.level * LEVEL_H;
      m.y += (wantY - m.y) * Math.min(1, dt * 1.6);
      if (Math.abs(wantY - m.y) < 0.01) { m.y = wantY; m.from = m.level; }
      for (const [L, g] of levelGroups.current) g.visible = L === m.level || L === m.from;
      camera.position.set(m.x, m.y + EYE + Math.sin(walked * 7.5) * 0.016 * bob, m.z);
      sky.position.set(m.x, m.y, m.z);
      camera.rotation.set(m.pitch, m.yaw, 0, "YXZ");
      renderer.render(scene, camera);
      if (now - lastReport > 200) {
        lastReport = now;
        const rid = navRoomAt(grids.current.get(m.level) ?? null, { x: m.x, z: m.z });
        latest.current.onWhere?.(m.x, m.z, m.yaw, rid, m.level);
        setHere(rid ? latest.current.rooms.find((r) => r.id === rid)?.name ?? null : null);
        setPose({ x: m.x, z: m.z, yaw: m.yaw });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      envTex.dispose();
      pmrem.dispose();
      skyGeo.dispose(); skyMat.dispose(); gg.dispose(); groundMat.dispose();
      renderer.dispose();
      T.current = null;
    };
  }, []);

  /** Daylight or evening: sky, sun, ambient and the room lamps. */
  function applyMood(m: "day" | "evening") {
    const t = T.current;
    if (!t) return;
    const day = m === "day";
    const top = new THREE.Color(day ? "#7fb2e0" : "#0d1530"), mid = new THREE.Color(day ? "#cfe3f2" : "#2a2c4a"), low = new THREE.Color(day ? "#f2e8d8" : "#6b4a52");
    const pos = t.sky.geometry.attributes.position as THREE.BufferAttribute, col = t.sky.geometry.attributes.color as THREE.BufferAttribute;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 90;
      if (y > 0.15) c.copy(mid).lerp(top, Math.min(1, (y - 0.15) / 0.6)); else c.copy(low).lerp(mid, Math.max(0, (y + 0.1) / 0.25));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    t.scene.background = day ? new THREE.Color("#cfe3f2") : new THREE.Color("#141a33");
    t.sun.intensity = day ? 2.2 : 0.04;
    if (t.hemi) t.hemi.intensity = day ? 1.1 : 0.18;
    t.scene.environmentIntensity = day ? 0.4 : 0.12;
    t.renderer.toneMappingExposure = day ? 1.05 : 1.25;
    t.ground.color.set(day ? "#b9b2a6" : "#3a3734");
    for (const l of lamps.current.lights) l.intensity = day ? 4 : 11;
    for (const g of lamps.current.glows) g.emissiveIntensity = day ? 0.6 : 2.4;
  }

  // Build every floor from its plan, and where a walker may stand on it.
  const key = JSON.stringify([plans, rooms.map((r) => [r.id, r.loop, r.items, r.finish, r.height, r.type, r.level, r.origin]), wall, floor, accent, floorStyle, tileHeight, tilesKey]);
  const inputs = useRef({ wall, floor, accent, floorStyle, tileHeight, levels, startRoom });
  inputs.current = { wall, floor, accent, floorStyle, tileHeight, levels, startRoom };
  const moodFn = useRef(applyMood);
  moodFn.current = applyMood;
  useEffect(() => {
    const t = T.current;
    if (!t) return;
    const { rooms: rs, plans: ps } = latest.current;
    const { wall, floor, accent, floorStyle, tileHeight, levels, startRoom } = inputs.current;
    const bag: Bag = [];
    const lights: THREE.PointLight[] = [];
    const glows: THREE.MeshStandardMaterial[] = [];
    levelGroups.current = new Map();
    grids.current = new Map();
    let fitDone = false;
    for (const L of levels) {
      const plan = ps[String(L)];
      if (!plan) continue;
      const here = rs.filter((r) => levelOfRoom(r) === L);
      const lg = new THREE.Group();
      lg.position.y = L * LEVEL_H;
      levelGroups.current.set(L, lg);
      t.root.add(lg);
      const built = buildFloor(lg, { plan, rooms: here, mode: "walk", wall, floor, accent, floorStyle, tileHeight }, bag);
      grids.current.set(L, buildNav(plan, here));
      const glow = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: new THREE.Color("#ffe7c4"), emissiveIntensity: 0.6, roughness: 0.4 });
      const disc = new THREE.CircleGeometry(0.055, 20);
      bag.push(glow, disc);
      glows.push(glow);
      for (const l of built.lights) {
        const lamp = new THREE.PointLight(0xffe2b8, 5, 0, 2);
        lamp.position.set(l.x, l.y, l.z);
        lg.add(lamp);
        lights.push(lamp);
        const r = here.find((x) => x.id === l.room);
        if (!r) continue;
        // Recessed downlights in a grid on the ceiling (they glow brighter in the evening).
        const nx = Math.max(1, Math.round((r.width - 0.6) / 1.3)), nz = Math.max(1, Math.round((r.length - 0.6) / 1.3));
        for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
          const d = new THREE.Mesh(disc, glow);
          d.rotation.x = Math.PI / 2;
          d.position.set(l.x - r.width / 2 + 0.3 + ((ix + 0.5) * (r.width - 0.6)) / nx, r.height - 0.005, l.z - r.length / 2 + 0.3 + ((iz + 0.5) * (r.length - 0.6)) / nz);
          lg.add(d);
        }
      }
      if (!fitDone) { const e = floorExtent(plan); fitSun(t.sun, e.cx, e.cz, e.span + 2); fitDone = true; }
    }
    lamps.current = { lights, glows };
    moodFn.current(moodRef.current);
    // Start (or stay) somewhere a person can stand.
    const m = me.current;
    if (!m.placed || !navFree(grids.current.get(m.level) ?? null, { x: m.x, z: m.z })) {
      const start = (m.placed ? rs.find((r) => levelOfRoom(r) === m.level && r.loop?.length) : startRoom) ?? rs.find((r) => r.loop?.length);
      if (start) {
        const L = levelOfRoom(start);
        const g = grids.current.get(L);
        const v = g ? cornerView(g, start.id) : null;
        const p = v?.p ?? (g ? viewpoint(g, start.id) : null);
        if (p) { m.x = p.x; m.z = p.z; if (v) { m.yaw = v.yaw; m.pitch = -0.12; } m.level = L; m.y = L * LEVEL_H; m.from = L; m.placed = true; setLv(L); }
      }
    }
    return () => {
      t.root.clear();
      bag.forEach((b) => b.dispose());
      lights.forEach((l) => l.dispose());
    };
  }, [key]);

  useEffect(() => { moodFn.current(mood); }, [mood]);

  /** Steps from where the walker is to a room (climbing stairs when it is on another floor). */
  const stepsTo = (roomId: string, from: { x: number; z: number; level: number }): Step[] => {
    const r = latest.current.rooms.find((x) => x.id === roomId);
    if (!r) return [];
    const L = levelOfRoom(r);
    const target = spotIn(roomId, L);
    if (!target) return [];
    if (L === from.level) return route(target, L, from);
    const steps: Step[] = [];
    const connA = connectorOn(from.level), connB = connectorOn(L);
    const a = connA ? spotIn(connA.id, from.level) : null;
    if (a) steps.push(...route(a, from.level, from));
    const b = connB ? spotIn(connB.id, L) ?? target : target;
    steps.push({ x: b.x, z: b.z, climb: L }, { x: b.x, z: b.z, pause: 0.8, look: 0.5 });
    steps.push(...route(target, L, b));
    return steps;
  };
  /** Walk to a room and stop where it looks best (a corner, facing across the room). */
  const goTo = (id: string) => {
    const r = latest.current.rooms.find((x) => x.id === id);
    const m = me.current;
    const L = r ? levelOfRoom(r) : m.level;
    const g = grid(L);
    const v = g ? cornerView(g, id, L === m.level ? { x: m.x, z: m.z } : undefined) : null;
    if (v && L === m.level) { path.current = [...route(v.p, L), { x: v.p.x, z: v.p.z, face: v.yaw }]; return; }
    const steps = stepsTo(id, { x: m.x, z: m.z, level: m.level });
    if (v && steps.length) {
      const end = steps[steps.length - 1];
      steps.push(...route(v.p, L, { x: end.x, z: end.z }), { x: v.p.x, z: v.p.z, face: v.yaw });
    }
    path.current = steps;
  };
  const goLevel = (dir: 1 | -1) => {
    const i = levels.indexOf(me.current.level) + dir;
    const L = levels[i];
    if (L === undefined) return;
    const target = connectorOn(L) ?? rooms.find((r) => levelOfRoom(r) === L && r.loop?.length);
    if (target) goTo(target.id);
  };

  /** Visiting order: each floor's rooms room-by-room through doorways, floors joined at the stairs. */
  const tourSteps = () => {
    const m = me.current;
    const startRid = navRoomAt(grid(), { x: m.x, z: m.z });
    const order: string[] = [];
    const floorsInOrder = [m.level, ...levels.filter((L) => L !== m.level)];
    for (const L of floorsInOrder) {
      const plan = plans[String(L)];
      if (!plan) continue;
      const here = rooms.filter((r) => levelOfRoom(r) === L && r.loop?.length);
      const doors = planDoors(plan, here, L);
      const first = L === m.level && startRid ? startRid : connectorOn(L)?.id ?? here[0]?.id;
      if (!first) continue;
      const seen = new Set([first]);
      const seq = [first];
      const visit = (id: string) => {
        for (const d of doors) {
          const next = d.a === id ? d.b : d.b === id ? d.a : null;
          if (next && !seen.has(next)) { seen.add(next); seq.push(next); visit(next); }
        }
      };
      visit(first);
      for (const r of here) if (!seen.has(r.id)) seq.push(r.id);
      order.push(...seq);
    }
    const steps: Step[] = [];
    let at = { x: m.x, z: m.z, level: m.level };
    for (const id of order) {
      const r = rooms.find((x) => x.id === id);
      if (!r) continue;
      const L = levelOfRoom(r);
      const s = stepsTo(id, at);
      steps.push(...s, ...(spotIn(id, L) ? [{ ...spotIn(id, L)!, pause: 2.4, look: 1.3 }] : []));
      const p = spotIn(id, L);
      if (p) at = { x: p.x, z: p.z, level: L };
    }
    return steps;
  };

  const stopTour = () => {
    path.current = [];
    tourDone.current = null;
    setTouring(false);
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  };
  const playTour = (record: boolean) => {
    setNote(null);
    const steps = tourSteps();
    if (!steps.length) return;
    if (record) {
      const canvas = canvasRef.current;
      const types = ["video/webm;codecs=vp9", "video/webm", "video/mp4"];
      const type = typeof MediaRecorder !== "undefined" ? types.find((x) => MediaRecorder.isTypeSupported(x)) : undefined;
      if (!canvas || !type || !canvas.captureStream) setNote(tx("noRec"));
      else {
        if (video) URL.revokeObjectURL(video);
        setVideo(null);
        const chunks: Blob[] = [];
        const r = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6_000_000 });
        r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        r.onstop = () => { setRecording(false); setVideo(URL.createObjectURL(new Blob(chunks, { type: type.split(";")[0] }))); };
        r.start(250);
        recorder.current = r;
        setRecording(true);
      }
    }
    path.current = steps;
    setTouring(true);
    tourDone.current = () => {
      setTouring(false);
      if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    };
  };

  // Look around by dragging; tap the floor to walk there.
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, moved: 0 };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    me.current.yaw += dx * 0.005;
    me.current.pitch = Math.max(-1.1, Math.min(0.9, me.current.pitch + dy * 0.004));
    drag.current = { x: e.clientX, y: e.clientY, moved: d.moved + Math.abs(dx) + Math.abs(dy) };
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    const t = T.current, canvas = canvasRef.current;
    if (!d || d.moved > 5 || !t || !canvas || touring) return;
    const r = canvas.getBoundingClientRect();
    t.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), t.camera);
    const p = new THREE.Vector3();
    if (t.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -me.current.level * LEVEL_H), p) && navRoomAt(grid(), { x: p.x, z: p.z })) {
      path.current = route({ x: p.x, z: p.z });
    }
  };

  const scope = useShortcutScope("home-walk");
  const step = (dir: number) => {
    const m = me.current;
    const nx = m.x - Math.sin(m.yaw) * 0.45 * dir, nz = m.z - Math.cos(m.yaw) * 0.45 * dir;
    if (allowed(nx, nz)) path.current = [{ x: nx, z: nz }];
  };
  useAppShortcut(["up", "w"], () => step(1), { scope });
  useAppShortcut(["down", "s"], () => step(-1), { scope });
  useAppShortcut(["left", "a"], () => { me.current.yaw += 0.2; }, { scope });
  useAppShortcut(["right", "d"], () => { me.current.yaw -= 0.2; }, { scope });
  useAppShortcut("escape", () => { if (touring) stopTour(); else setFull(false); }, { scope, enabled: touring || full });

  const holdBtn = (label: string, Icon: typeof ArrowUp, h: { move: number; turn: number }) => (
    <Button
      size="icon"
      variant="ghost"
      aria-label={label}
      title={label}
      className="size-10 touch-none rounded-full border border-white/15 bg-black/35 text-white shadow-lg backdrop-blur-md hover:bg-black/50 hover:text-white"
      onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); hold.current = h; }}
      onPointerUp={(e) => { e.stopPropagation(); hold.current = { move: 0, turn: 0 }; }}
      onPointerCancel={() => { hold.current = { move: 0, turn: 0 }; }}
    >
      <Icon className="size-5" />
    </Button>
  );
  const stop = (e: ReactPointerEvent) => e.stopPropagation();

  // Mini-map of the current floor.
  const mplan = plans[String(lv)];
  const mnodes = mplan ? nodeMap(mplan) : new Map();
  const onFloor = rooms.filter((r) => levelOfRoom(r) === lv && r.loop?.length && r.loop.every((id) => mnodes.has(id)));
  const ext = mplan ? floorExtent(mplan) : { x0: 0, z0: 0, x1: 1, z1: 1 };
  const mx0 = ext.x0 - 0.3, mz0 = ext.z0 - 0.3, mw = ext.x1 - ext.x0 + 0.6, mh = ext.z1 - ext.z0 + 0.6;
  const mdoors = mplan ? planDoors(mplan, onFloor, lv) : [];
  const walkable = rooms.filter((r) => r.loop?.length && plans[String(levelOfRoom(r))]);
  const glass = "bg-black/35 text-white backdrop-blur-md border border-white/15";

  return (
    <div className="space-y-2">
      <div className={cn("relative", full && "fixed inset-0 z-50 bg-black")}>
        <div
          ref={wrapRef}
          tabIndex={0}
          role="application"
          aria-roledescription="3D walk-through"
          aria-label={tx("label")}
          className={cn(
            "relative w-full cursor-grab touch-none overflow-hidden border bg-muted outline-hidden select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
            full ? "h-full rounded-none" : "h-[var(--walk-h,30rem)] rounded-2xl shadow-xl",
          )}
          {...scope.bindings}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => { drag.current = null; }}
        >
          <canvas ref={canvasRef} data-aether-canvas-purpose="non-drawing" aria-hidden="true" className="block h-full w-full" />
          {/* Lens vignette and cinematic bars while the tour plays */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.35)_100%)]" aria-hidden="true" />
          <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-[9%] bg-black transition-transform duration-700", touring ? "translate-y-0" : "-translate-y-full")} aria-hidden="true" />
          <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-[9%] bg-black transition-transform duration-700", touring ? "translate-y-0" : "translate-y-full")} aria-hidden="true" />
          {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm">{tx("fail")}</p>}
          {here && (
            <p key={here} aria-live="polite" className={cn("pointer-events-none absolute start-1/2 top-4 -translate-x-1/2 rounded-full px-4 py-1.5 font-display text-sm tracking-wide shadow-lg animate-in fade-in slide-in-from-top-2 duration-500 rtl:translate-x-1/2", glass, touring && "top-[11%]")}>{here}</p>
          )}
          {recording && <span className="absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-medium text-white"><Circle className="size-2.5 animate-pulse fill-current" /> {tx("recording")}</span>}
          {/* Mood and full screen */}
          <div className="absolute end-3 top-3 flex gap-1.5" onPointerDown={stop}>
            <div className={cn("inline-flex rounded-full p-0.5", glass)} role="group" aria-label={tx("mood")}>
              {([["day", Sun], ["evening", Moon]] as const).map(([m, Icon]) => (
                <button key={m} type="button" aria-pressed={mood === m} aria-label={tx(m)} title={tx(m)} onClick={() => setMood(m)}
                  className={cn("grid size-8 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-hidden", mood === m ? "bg-white text-black" : "hover:bg-white/20")}>
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
            <button type="button" aria-label={full ? tx("exitFull") : tx("full")} title={full ? tx("exitFull") : tx("full")} onClick={() => setFull((v) => !v)}
              className={cn("grid size-9 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-hidden", glass)}>
              {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
          </div>
          {/* Mini map */}
          {onFloor.length > 0 && (
            <svg viewBox={`${mx0} ${mz0} ${mw} ${mh}`} className={cn("pointer-events-none absolute bottom-3 end-3 w-28 rounded-xl p-1.5 sm:w-36", glass, touring && "bottom-[11%]")} role="img" aria-label={tx("map")}>
              {onFloor.map((r) => (
                <polygon key={r.id} points={r.loop!.map((id) => `${mnodes.get(id)!.x},${mnodes.get(id)!.z}`).join(" ")} fill={r.name === here ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.12)"} stroke="rgba(255,255,255,0.7)" strokeWidth={0.06} />
              ))}
              {mdoors.filter((d) => !d.open).map((d, i) => <circle key={i} cx={d.c.x} cy={d.c.z} r={0.18} fill="#fbbf24" />)}
              <g transform={`translate(${pose.x} ${pose.z}) rotate(${(-pose.yaw * 180) / Math.PI})`}>
                <path d="M0 -0.55 L0.32 0.3 L0 0.12 L-0.32 0.3 Z" fill="#f97316" stroke="white" strokeWidth={0.05} />
              </g>
            </svg>
          )}
          {levels.length > 1 && (
            <div className={cn("absolute start-3 top-14 flex flex-col items-start gap-1.5", touring && "opacity-0")} onPointerDown={stop}>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", glass)}>{floorName(lv, rooms, lang)}</span>
              <button type="button" disabled={lv === levels[levels.length - 1] || touring} onClick={() => goLevel(1)} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-hidden", glass)}><ArrowUpToLine className="size-3.5" /> {tx("up")}</button>
              <button type="button" disabled={lv === levels[0] || touring} onClick={() => goLevel(-1)} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-hidden", glass)}><ArrowDownToLine className="size-3.5" /> {tx("down")}</button>
            </div>
          )}
          <div className={cn("absolute bottom-3 start-1/2 grid -translate-x-1/2 grid-cols-3 gap-1 rtl:translate-x-1/2", touring && "opacity-0")} dir="ltr" onPointerDown={stop}>
            <span />{holdBtn(tx("fwd"), ArrowUp, { move: 1, turn: 0 })}<span />
            {holdBtn(tx("left"), ArrowLeft, { move: 0, turn: 1 })}{holdBtn(tx("back"), ArrowDown, { move: -1, turn: 0 })}{holdBtn(tx("right"), ArrowRight, { move: 0, turn: -1 })}
          </div>
          {full && (
            <div className="absolute start-3 bottom-3 flex max-w-[45%] flex-wrap gap-1.5" onPointerDown={stop}>
              {touring ? (
                <Button size="sm" variant="destructive" onClick={stopTour}><Square className="size-4" /> {tx("stop")}</Button>
              ) : (
                <Button size="sm" className={glass} variant="ghost" onClick={() => playTour(false)}><Footprints className="size-4" /> {tx("tour")}</Button>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {touring ? (
          <Button size="sm" variant="destructive" onClick={stopTour}><Square className="size-4" /> {tx("stop")}</Button>
        ) : (
          <>
            <Button size="sm" onClick={() => playTour(false)}><Footprints className="size-4" /> {tx("tour")}</Button>
            <Button size="sm" variant="outline" onClick={() => playTour(true)}><Film className="size-4" /> {tx("rec")}</Button>
          </>
        )}
        {video && (
          <Button size="sm" variant="secondary" asChild>
            <a href={video} download={`architectly-walkthrough.${video && recorder.current?.mimeType.includes("mp4") ? "mp4" : "webm"}`}><Download className="size-4" /> {tx("dl")}</a>
          </Button>
        )}
        <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
        {walkable.map((r) => (
          <Button key={r.id} size="sm" variant="ghost" disabled={touring} onClick={() => goTo(r.id)}>{tx("go")} {r.name}{levels.length > 1 ? ` · ${floorName(levelOfRoom(r), rooms, lang)}` : ""}</Button>
        ))}
      </div>
      {note && <p role="status" className="text-sm text-muted-foreground">{note}</p>}
      {mdoors.length === 0 && onFloor.length > 1 && <p className="text-sm text-muted-foreground">{tx("alone")}</p>}
      <p className="text-xs text-muted-foreground">{tx("hint")} · {tx("route")}</p>
    </div>
  );
}
