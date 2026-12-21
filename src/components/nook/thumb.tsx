import { useEffect, useRef, useState } from "react";
import { Bath, ChefHat, Footprints, ImageOff, Lamp, Refrigerator, Sofa, Trees, type LucideIcon } from "lucide-react";
import { blobToDataUrl, useItemThumb } from "@/lib/nook-thumbs";
import { swatchTexel, type TexKind } from "@/lib/nook-textures";
import { catalogItem, type ItemGroup, type PlacedItem } from "@/lib/nook-catalog";
import { cn } from "@/lib/utils";

// Swatches are drawn in the browser and kept as data: URLs (the published app blocks blob: links).
const previews = new Map<string, Promise<string | null>>();

async function drawSwatch(kind: TexKind | "paint", hex: string, px: number): Promise<string | null> {
  const off = new OffscreenCanvas(px, px);
  const ctx = off.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(px, px);
  const r0 = parseInt(hex.slice(1, 3), 16), g0 = parseInt(hex.slice(3, 5), 16), b0 = parseInt(hex.slice(5, 7), 16);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const [r, g, b] = swatchTexel(kind, x / px, y / px, x, y);
    const i = (y * px + x) * 4;
    img.data[i] = Math.min(255, r * r0); img.data[i + 1] = Math.min(255, g * g0); img.data[i + 2] = Math.min(255, b * b0); img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const blob = await off.convertToBlob({ type: "image/webp", quality: 0.9 });
  return blobToDataUrl(blob);
}

function swatch(kind: TexKind | "paint", hex: string, px: number): Promise<string | null> {
  const key = `${kind}|${hex}|${px}`;
  let p = previews.get(key);
  if (!p) {
    p = typeof OffscreenCanvas === "undefined" || !/^#[0-9a-f]{6}$/i.test(hex) ? Promise.resolve(null) : drawSwatch(kind, hex, px).catch(() => null);
    previews.set(key, p);
  }
  return p;
}

/** True once the element has come near the screen (always true where the browser can't tell). */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => setOn(es.some((e) => e.isIntersecting)), { rootMargin: "240px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}

const GROUP_ICON: Record<ItemGroup, LucideIcon> = { furniture: Sofa, decor: Lamp, kitchen: ChefHat, bathroom: Bath, appliance: Refrigerator, outdoor: Trees, structure: Footprints, mine: Sofa };

/** Picture of a placed item (rendered from its 3D model) or an uploaded product photo. */
export function ItemThumb({ spec, image, alt, className }: { spec: Pick<PlacedItem, "kind" | "variant" | "size" | "color">; image?: string; alt: string; className?: string }) {
  const [ref, onScreen] = useOnScreen<HTMLSpanElement>();
  const { url, state } = useItemThumb(image ? null : spec, 192, onScreen);
  const src = image ?? url;
  const Icon = GROUP_ICON[catalogItem(spec.kind)?.group ?? "furniture"];
  const tint = spec.color ?? "#b5603e";
  return (
    <span ref={ref} className={cn("relative grid aspect-square place-items-center overflow-hidden rounded-md bg-gradient-to-b from-muted/30 to-muted/80", className)}>
      {src ? (
        <img src={src} alt={alt} className="nk-fade-in size-full object-contain" />
      ) : (
        <>
          {/* Drawn placeholder: the item's kind in its colour; a soft sweep while the picture is being drawn. */}
          <Icon className="size-1/3 max-h-10 max-w-10" style={{ color: tint, opacity: 0.55 }} aria-hidden="true" />
          {state === "loading" && <span className="nk-shimmer pointer-events-none absolute inset-0" aria-hidden="true" />}
          {alt && <span className="sr-only">{alt}</span>}
        </>
      )}
    </span>
  );
}

/** Swatch of a surface finish (paint, tile, stone, wood…) in a colour. */
export function SurfaceThumb({ tex, hex, image, alt, className, px = 96 }: { tex?: TexKind | "paint"; hex: string; image?: string; alt: string; className?: string; px?: number }) {
  const [got, setGot] = useState<{ key: string; url: string | null } | null>(null);
  const key = `${tex ?? ""}|${hex}|${px}`;
  useEffect(() => {
    let live = true;
    if (!image && tex) void swatch(tex, hex, px).then((u) => { if (live) setGot({ key: `${tex}|${hex}|${px}`, url: u }); });
    return () => { live = false; };
  }, [tex, hex, px, image]);
  const src = image ?? (got?.key === key ? got.url : null);
  return (
    <span className={cn("block aspect-square overflow-hidden rounded-md", className)} style={{ background: hex }}>
      {src ? <img src={src} alt={alt} className="size-full object-cover" /> : <span className="sr-only">{alt}</span>}
      {!src && !tex && <ImageOff className="m-auto size-4 opacity-40" aria-hidden="true" />}
    </span>
  );
}
