// Pictures for catalogue cards: each product is rendered once from the same 3D
// model the room views use (its type, size and colour), on one shared
// offscreen renderer. Returns null where the browser can't render offscreen.
import * as THREE from "three";
import { useEffect, useState } from "react";
import { itemMaker, studioEnvironment } from "@/lib/nook-scene";
import type { PlacedItem } from "@/lib/nook-catalog";

type Spec = Pick<PlacedItem, "kind" | "variant" | "size" | "color">;
interface Stage { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; canvas: OffscreenCanvas; env: THREE.Texture | null }

let stage: Stage | null | false = null;
const cache = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();

function getStage(px: number): Stage | null {
  if (stage === false) return null;
  if (stage) { stage.renderer.setSize(px, px, false); return stage; }
  try {
    if (typeof OffscreenCanvas === "undefined") throw new Error("no offscreen");
    const canvas = new OffscreenCanvas(px, px);
    const renderer = new THREE.WebGLRenderer({ canvas: canvas as unknown as HTMLCanvasElement, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(px, px, false);
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    let env: THREE.Texture | null = null;
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      const e = studioEnvironment();
      env = pm.fromScene(e.scene, 0.04).texture;
      e.dispose();
      pm.dispose();
      scene.environment = env;
    } catch { /* lights only */ }
    scene.add(new THREE.HemisphereLight(0xfffaf0, 0xb8a48c, 1.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 5, 4);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 100);
    stage = { renderer, scene, camera, canvas, env };
    return stage;
  } catch {
    stage = false;
    return null;
  }
}

async function render(spec: Spec, px: number): Promise<string | null> {
  const st = getStage(px);
  if (!st) return null;
  const bag: { dispose: () => void }[] = [];
  const make = itemMaker((x) => { bag.push(x); return x; }, "#b5603e");
  const built = make(spec);
  if (!built) return null;
  const { g } = built;
  st.scene.add(g);
  try {
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const r = Math.max(0.2, size.length() / 2);
    const dist = r / Math.sin((st.camera.fov * Math.PI) / 360) * 1.02;
    const dir = new THREE.Vector3(0.75, 0.55, 1).normalize();
    st.camera.position.copy(centre).addScaledVector(dir, dist);
    st.camera.near = dist / 20;
    st.camera.far = dist * 4;
    st.camera.updateProjectionMatrix();
    st.camera.lookAt(centre);
    st.renderer.render(st.scene, st.camera);
    const blob = await st.canvas.convertToBlob({ type: "image/png" });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  } finally {
    st.scene.remove(g);
    bag.forEach((b) => b.dispose());
  }
}

/** A rendered picture of an item in its type, size and colour (cached). */
export function itemThumb(spec: Spec, px = 192): Promise<string | null> {
  const key = JSON.stringify([spec.kind, spec.variant ?? "", spec.size ? [spec.size.w, spec.size.d, spec.size.h] : 0, spec.color ?? "", px]);
  let p = cache.get(key);
  if (!p) {
    p = queue.then(() => render(spec, px));
    queue = p.catch(() => null);
    cache.set(key, p);
  }
  return p;
}

/** Hook: picture of an item (null while loading or when it can't be drawn). */
export function useItemThumb(spec: Spec | null, px = 192): string | null {
  const key = spec ? JSON.stringify([spec.kind, spec.variant ?? "", spec.size ?? null, spec.color ?? "", px]) : "";
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUrl(null);
    if (key) {
      const [kind, variant, size, color, w] = JSON.parse(key) as [string, string, Spec["size"] | null, string, number];
      void itemThumb({ kind, variant: variant || undefined, size: size ?? undefined, color: color || undefined }, w).then((u) => { if (live) setUrl(u); });
    }
    return () => { live = false; };
  }, [key]);
  return url;
}
