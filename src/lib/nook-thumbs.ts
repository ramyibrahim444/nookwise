// Pictures for catalogue cards: each product is rendered once from the same 3D
// model the room views use (its type, size and colour), on one shared
// offscreen renderer, and kept as a data: URL — the published app only shows
// images from the app itself or data: URLs (temporary blob: links are blocked).
// Cards ask for their picture when they scroll into view and give the request
// up when they leave, so what is on screen is drawn first.
import * as THREE from "three";
import { useEffect, useState } from "react";
import { itemMaker, studioEnvironment } from "@/lib/nook-scene";
import type { PlacedItem } from "@/lib/nook-catalog";

type Spec = Pick<PlacedItem, "kind" | "variant" | "size" | "color">;
interface Stage { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; canvas: OffscreenCanvas; env: THREE.Texture | null; lost: boolean }
export type ThumbState = "idle" | "loading" | "ready" | "failed";
type Listener = (url: string | null) => void;

let stage: Stage | null = null;
/** Set once the browser can't draw offscreen at all (no WebGL): cards show their drawn placeholder. */
let unavailable = false;
let starts = 0;
const done = new Map<string, string>();
const failed = new Set<string>();
const waiting = new Map<string, { spec: Spec; px: number; subs: Set<Listener> }>();
let busy = false;

function dropStage() {
  if (!stage) return;
  try { stage.env?.dispose(); stage.renderer.dispose(); } catch { /* already gone */ }
  stage = null;
}

function getStage(px: number): Stage | null {
  if (unavailable) return null;
  if (stage && !stage.lost && !stage.renderer.getContext().isContextLost()) { stage.renderer.setSize(px, px, false); return stage; }
  dropStage();
  // A browser that keeps losing the drawing context is treated as unable to draw.
  if (++starts > 4) { unavailable = true; return null; }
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
    const st: Stage = { renderer, scene, camera, canvas, env, lost: false };
    // Too many 3D views open at once can take the context away: draw again on a new one.
    canvas.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); st.lost = true; });
    stage = st;
    return stage;
  } catch {
    unavailable = true;
    return null;
  }
}

/** A blob as a data: URL (allowed by the published app, unlike blob: links). */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error ?? new Error("read"));
    r.readAsDataURL(blob);
  });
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
    const blob = await st.canvas.convertToBlob({ type: "image/webp", quality: 0.92 });
    // An empty picture means the context went away mid-draw.
    if (st.lost || blob.size < 700) { st.lost = true; return null; }
    return await blobToDataUrl(blob);
  } catch {
    st.lost = true;
    return null;
  } finally {
    st.scene.remove(g);
    bag.forEach((b) => b.dispose());
  }
}

const keyOf = (spec: Spec, px: number) => JSON.stringify([spec.kind, spec.variant ?? "", spec.size ? [spec.size.w, spec.size.d, spec.size.h] : 0, spec.color ?? "", px]);
const timeout = <T,>(p: Promise<T>, ms: number, v: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(v), ms))]);

/** Draw waiting pictures one at a time, yielding between them so the page stays responsive. */
function pump() {
  if (busy) return;
  const next = waiting.entries().next();
  if (next.done) return;
  const [key, job] = next.value;
  busy = true;
  void (async () => {
    let url = await timeout(render(job.spec, job.px), 6000, null);
    // One retry on a fresh context (lost context, empty picture or a stall).
    if (!url && !unavailable) url = await timeout(render(job.spec, job.px), 6000, null);
    if (url) done.set(key, url); else failed.add(key);
    const subs = waiting.get(key)?.subs;
    waiting.delete(key);
    subs?.forEach((cb) => cb(url));
    busy = false;
    setTimeout(pump, 0);
  })();
}

/** Ask for a picture; the callback gets a data: URL, or null when it can't be drawn. Returns a cancel function. */
export function requestThumb(spec: Spec, px: number, cb: Listener): () => void {
  const key = keyOf(spec, px);
  const hit = done.get(key);
  if (hit) { cb(hit); return () => {}; }
  if (unavailable || failed.has(key)) { cb(null); return () => {}; }
  const job = waiting.get(key) ?? { spec, px, subs: new Set<Listener>() };
  job.subs.add(cb);
  waiting.set(key, job);
  pump();
  return () => {
    const j = waiting.get(key);
    if (!j) return;
    j.subs.delete(cb);
    if (!j.subs.size) waiting.delete(key);
  };
}

/** A rendered picture of an item (cached), for items that aren't on screen (e.g. reports). */
export function itemThumb(spec: Spec, px = 192): Promise<string | null> {
  return new Promise((res) => { requestThumb(spec, px, res); });
}

/** Hook: picture of an item while `active` (on screen); state tells loading from "can't draw". */
export function useItemThumb(spec: Spec | null, px = 192, active = true): { url: string | null; state: ThumbState } {
  const key = spec ? keyOf(spec, px) : "";
  const [got, setGot] = useState<{ key: string; url: string | null } | null>(null);
  const cached = key ? done.get(key) ?? null : null;
  useEffect(() => {
    if (!key || !active || done.has(key)) return;
    const [kind, variant, size, color, w] = JSON.parse(key) as [string, string, [number, number, number] | 0, string, number];
    return requestThumb({ kind, variant: variant || undefined, size: size ? { w: size[0], d: size[1], h: size[2] } : undefined, color: color || undefined }, w, (url) => setGot({ key, url }));
  }, [key, active]);
  if (!key) return { url: null, state: "idle" };
  if (cached) return { url: cached, state: "ready" };
  if (got?.key === key) return { url: got.url, state: got.url ? "ready" : "failed" };
  if (unavailable || failed.has(key)) return { url: null, state: "failed" };
  return { url: null, state: active ? "loading" : "idle" };
}
