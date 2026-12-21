import { useRef, useState, type MouseEvent } from "react";
import { Camera, ImageUp, Ruler, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/nook-store";

interface Pt { x: number; y: number }
interface Seg { a: Pt; b: Pt }

const dist = (s: Seg) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);

/** Measure lengths on a photo, drawing or video frame: mark a reference of known length, then any other line. */
export function Measurer({ onApply }: { onApply: (field: "width" | "length" | "height", m: number) => void }) {
  const t = useT();
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [segs, setSegs] = useState<Seg[]>([]);
  const [pending, setPending] = useState<Pt | null>(null);
  const [refLen, setRefLen] = useState("0.90");
  const [aspect, setAspect] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null);
  const [video, setVideo] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const onFile = (f: File | undefined) => {
    setError(null);
    if (!f) return;
    const isVideo = f.type.startsWith("video/");
    if (!f.type.startsWith("image/") && !isVideo) { setError(t("space.badType")); return; }
    if (f.size > (isVideo ? 60 : 12) * 1024 * 1024) { setError(t(isVideo ? "space.videoTooBig" : "space.tooBig")); return; }
    const r = new FileReader();
    r.onload = () => {
      if (isVideo) { setVideo(String(r.result)); return; }
      setVideo(null); setSrc(String(r.result)); setSegs([]); setPending(null);
    };
    r.onerror = () => setError(t("space.readErr"));
    r.readAsDataURL(f);
  };

  // Freeze the paused video frame into an image the measuring tool can use.
  const grabFrame = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || typeof OffscreenCanvas === "undefined") { setError(t("space.videoErr")); return; }
    try {
      const scale = Math.min(1, 1600 / v.videoWidth);
      const off = new OffscreenCanvas(Math.round(v.videoWidth * scale), Math.round(v.videoHeight * scale));
      off.getContext("2d")?.drawImage(v, 0, 0, off.width, off.height);
      const blob = await off.convertToBlob({ type: "image/jpeg", quality: 0.9 });
      const r = new FileReader();
      r.onload = () => { setSrc(String(r.result)); setVideo(null); setSegs([]); setPending(null); };
      r.onerror = () => setError(t("space.videoErr"));
      r.readAsDataURL(blob);
    } catch {
      setError(t("space.videoErr"));
    }
  };

  const click = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    // One scale for both axes (1000 units = image width) so vertical and
    // horizontal lines measure alike on non-square photos and plans.
    const k = 1000 / (box.width || 1);
    setAspect(box.height / (box.width || 1));
    const p = { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k };
    if (!pending) setPending(p);
    else { setSegs((s) => [...s, { a: pending, b: p }]); setPending(null); }
  };

  const ref = segs[0];
  const scale = ref && Number(refLen) > 0 ? Number(refLen) / dist(ref) : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input ref={fileRef} id="plan-upload" type="file" accept="image/*,video/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
          <ImageUp className="size-4" /> {t("space.upload")}
        </Button>
        {segs.length > 0 && (
          <Button type="button" variant="ghost" onClick={() => setSegs((s) => s.slice(0, -1))}>
            <Undo2 className="size-4" /> {t("space.undo")}
          </Button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {video ? (
        <div className="space-y-2">
          <video
            ref={videoRef}
            src={video}
            controls
            playsInline
            muted
            className="w-full rounded-xl border bg-black"
            aria-label={t("space.videoLabel")}
            onError={() => { setError(t("space.videoErr")); setVideo(null); }}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={grabFrame}><Camera className="size-4" /> {t("space.useFrame")}</Button>
            <Button type="button" variant="ghost" onClick={() => setVideo(null)}><X className="size-4" /> {t("consult.cancel")}</Button>
          </div>
          <p className="text-sm text-muted-foreground">{t("space.videoHint")}</p>
        </div>
      ) : src ? (
        <>
          <div
            className="relative cursor-crosshair overflow-hidden rounded-xl border"
            onClick={click}
            role="application"
            aria-label={t("space.surface")}
            dir="ltr"
          >
            <img src={src} alt={t("space.imgAlt")} className="block w-full select-none" draggable={false} onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth) setAspect(i.naturalHeight / i.naturalWidth); }} />
            <svg viewBox={`0 0 1000 ${Math.round(1000 * aspect)}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
              {segs.map((s, i) => (
                <line key={i} x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} stroke={i === 0 ? "#c2410c" : "#0f766e"} strokeWidth="6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
              ))}
              {pending && <circle cx={pending.x} cy={pending.y} r="8" fill="#c2410c" />}
            </svg>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label htmlFor="ref-len">{t("space.refLen")}</Label>
              <Input id="ref-len" inputMode="decimal" className="mt-1 w-32" value={refLen} onChange={(e) => setRefLen(e.target.value)} />
            </div>
            <p className="pb-2 text-sm text-muted-foreground">
              {ref ? t("space.refIs") : t("space.refFirst")}
            </p>
          </div>
          {segs.length > 1 && scale && (
            <ul className="divide-y rounded-xl border">
              {segs.slice(1).map((s, i) => {
                const m = Math.round(dist(s) * scale * 100) / 100;
                return (
                  <li key={i} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                    <Ruler className="size-4 text-primary" aria-hidden="true" />
                    <span className="font-medium tabular-nums">{t("space.line")} {i + 1}: {m.toFixed(2)} {t("art.m")}</span>
                    <span className="ms-auto flex flex-wrap gap-1">
                      {(["width", "length", "height"] as const).map((f) => (
                        <Button key={f} size="sm" variant="outline" onClick={() => onApply(f, m)}>{t("space.useAs")} {t(`space.${f}` as const)}</Button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="nk-grain grid h-48 w-full place-items-center rounded-xl border-2 border-dashed text-sm text-muted-foreground hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          {t("space.drop")}
        </button>
      )}
    </div>
  );
}
