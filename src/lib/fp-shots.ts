// Still renders of the owner's own home for the PDF report: each floor as a
// 3D "doll's house" and a few key rooms, drawn off-screen with the same
// builder as the live views.
import * as THREE from "three";
import type { Room } from "@/lib/nook-data";
import type { Plans } from "@/lib/fp-model";
import { buildFloor, floorExtent } from "@/lib/fp-scene";
import { fitSun, setupRenderer, studioEnvironment, type Bag } from "@/lib/nook-scene";
import { levelOfRoom, roomShape } from "@/lib/fp-rooms";

export interface ShotInput { rooms: Room[]; plans: Plans; wall: string; floor: string; accent: string; floorStyle?: string; tileHeight?: number | null }
export interface FloorShots { level: number; overview: string | null; rooms: { id: string; name: string; src: string }[] }

const KEY_TYPES = ["living", "bedroom", "kitchen", "bathroom", "dining"];

/** The rooms worth a picture: reception first, then a bedroom, the kitchen and a bathroom. */
export function keyRooms(rooms: Room[], max = 4) {
  const out: Room[] = [];
  for (const t of KEY_TYPES) {
    const r = rooms.find((x) => x.type === t && x.loop?.length && !out.includes(x));
    if (r) out.push(r);
    if (out.length >= max) break;
  }
  return out;
}

export async function renderShots(input: ShotInput, opts: { width?: number; height?: number; maxRooms?: number } = {}): Promise<FloorShots[]> {
  const W = opts.width ?? 1280, H = opts.height ?? 860;
  if (typeof OffscreenCanvas === "undefined") return [];
  const canvas = new OffscreenCanvas(W, H);
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return [];
  }
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f3f4f6");
  const sun = setupRenderer(renderer, scene);
  sun.shadow.mapSize.set(4096, 4096);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = studioEnvironment();
  const env = pmrem.fromScene(studio.scene, 0.04).texture;
  studio.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.19;
  ground.receiveShadow = true;
  scene.add(ground);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 400);
  const root = new THREE.Group();
  scene.add(root);
  const shoot = async () => {
    renderer.render(scene, camera);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.88 });
    return new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("read")); r.readAsDataURL(blob); });
  };
  const look = (cx: number, cz: number, span: number, yaw = -0.62, pitch = 0.9) => {
    const d = ((span * 0.6) / Math.tan((camera.fov * Math.PI) / 360)) * Math.max(1, 1.2 / camera.aspect);
    camera.position.set(cx + Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, cz + Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(cx, 0, cz);
    camera.updateProjectionMatrix();
  };
  const out: FloorShots[] = [];
  const levels = [...new Set(input.rooms.map(levelOfRoom))].sort((a, b) => a - b);
  let budget = opts.maxRooms ?? 4;
  try {
    for (const L of levels) {
      const plan = input.plans[String(L)];
      if (!plan?.nodes.length) continue;
      const here = input.rooms.filter((r) => levelOfRoom(r) === L);
      const shots: FloorShots = { level: L, overview: null, rooms: [] };
      // Whole floor.
      let bag: Bag = [];
      buildFloor(root, { plan, rooms: here, mode: "overview", wall: input.wall, floor: input.floor, accent: input.accent, floorStyle: input.floorStyle, tileHeight: input.tileHeight, slab: true }, bag);
      const ext = floorExtent(plan);
      fitSun(sun, ext.cx, ext.cz, ext.span + 4);
      sun.position.set(ext.cx - ext.span * 0.6, ext.span * 1.2 + 6, ext.cz - ext.span * 0.35);
      look(ext.cx, ext.cz, ext.span);
      shots.overview = await shoot();
      root.clear();
      bag.forEach((b) => b.dispose());
      // Key rooms, each on its own with the walls towards the camera cut away.
      for (const r of keyRooms(here, budget)) {
        const s = roomShape(plan, r, here);
        if (!s) continue;
        bag = [];
        const built = buildFloor(root, { plan, rooms: here, mode: "room", focus: r.id, wall: input.wall, floor: input.floor, accent: input.accent, floorStyle: input.floorStyle, tileHeight: input.tileHeight }, bag);
        const span = (Math.max(s.w, s.l) + 0.6) * 1.35;
        const yaw = -0.62, pitch = 0.92;
        look(s.origin.x, s.origin.z, span, yaw, pitch);
        for (const w of built.walls) if (w.n) w.group.visible = (camera.position.x - w.c.x) * w.n.x + (camera.position.z - w.c.z) * w.n.z > -0.05;
        fitSun(sun, s.origin.x, s.origin.z, span + 2);
        shots.rooms.push({ id: r.id, name: r.name, src: await shoot() });
        root.clear();
        bag.forEach((b) => b.dispose());
        budget -= 1;
        if (budget <= 0) break;
        await new Promise((res) => setTimeout(res, 0));
      }
      out.push(shots);
    }
  } finally {
    env.dispose();
    pmrem.dispose();
    ground.geometry.dispose();
    (ground.material as THREE.Material).dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return out;
}
