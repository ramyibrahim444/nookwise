import { useRef, useState, type MouseEvent } from "react";
import { Camera, ImageUp, Plus, Ruler, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Room3D } from "@/components/nook/room-3d";
import { FurniturePanel } from "@/components/nook/furniture-panel";
import { useConfirm } from "@/hooks/use-confirm";
import type { Room } from "@/lib/nook-data";
import { uid, useLang, useNook, useT } from "@/lib/nook-store";
import { ROOM_TYPES, clampItem, defaultItems, pick, roomTypeLabel, type PlacedItem, type RoomType } from "@/lib/nook-catalog";
import { cn } from "@/lib/utils";

interface Pt { x: number; y: number }
interface Seg { a: Pt; b: Pt }

const dist = (s: Seg) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);

function Measurer({ onApply }: { onApply: (field: "width" | "length" | "height", m: number) => void }) {
  const t = useT();
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [segs, setSegs] = useState<Seg[]>([]);
  const [pending, setPending] = useState<Pt | null>(null);
  const [refLen, setRefLen] = useState("0.90");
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
    const p = { x: ((e.clientX - box.left) / box.width) * 1000, y: ((e.clientY - box.top) / box.height) * 1000 };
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
            <img src={src} alt={t("space.imgAlt")} className="block w-full select-none" draggable={false} />
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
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

const TYPE_TX = { label: ["Room type", "نوع الغرفة"], addAs: ["Add a room", "أضف غرفة"] } as const;

export function SpaceStudio() {
  const { rooms, wall, floor, accent, update, answers } = useNook();
  const confirm = useConfirm();
  const t = useT();
  const lang = useLang();
  const [activeId, setActiveId] = useState(rooms[0]?.id ?? "");
  const [selected, setSelected] = useState<string | null>(null);
  const [newType, setNewType] = useState<RoomType>("bedroom");
  const active = rooms.find((r) => r.id === activeId) ?? rooms[0];

  const setRoom = (id: string, fn: (r: Room) => Room) =>
    update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === id ? fn(r) : r)) }));
  const setField = (id: string, field: "name" | "width" | "length" | "height", value: string | number) =>
    setRoom(id, (r) => {
      const next = { ...r, [field]: value };
      return { ...next, items: next.items.map((p) => clampItem(p, next.width, next.length)) };
    });
  const setItems = (id: string, items: PlacedItem[]) => setRoom(id, (r) => ({ ...r, items }));

  const addRoom = () => {
    const id = uid("r");
    const [w, l] = newType === "bathroom" ? [1.9, 2.4] : newType === "kitchen" ? [2.8, 3.2] : newType === "corridor" ? [1.2, 4] : newType === "balcony" ? [1.4, 3] : [3.4, 3.8];
    update((d) => {
      const n = d.rooms.filter((r) => r.type === newType).length + 1;
      return { ...d, rooms: [...d.rooms, { id, name: `${roomTypeLabel(newType, lang).split(" / ")[0]} ${n}`, type: newType, width: w, length: l, height: 2.8, items: defaultItems(newType, w, l) }] };
    });
    setActiveId(id);
    setSelected(null);
  };

  const setType = (r: Room, type: RoomType) => setRoom(r.id, (x) => ({ ...x, type }));

  const removeRoom = async (r: Room) => {
    if (!(await confirm({ title: t("space.removeQ", { name: r.name }), description: t("space.removeD"), confirmLabel: t("space.remove"), cancelLabel: t("consult.cancel"), destructive: true }))) return;
    update((d) => ({ ...d, rooms: d.rooms.filter((x) => x.id !== r.id) }));
    if (activeId === r.id) setActiveId(rooms.find((x) => x.id !== r.id)?.id ?? "");
  };

  const num = (v: string) => Math.max(0.5, Math.min(30, Number(v) || 0.5));
  const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("space.rooms")}>
          {rooms.map((r) => (
            <button
              key={r.id}
              role="tab"
              aria-selected={active?.id === r.id}
              onClick={() => { setActiveId(r.id); setSelected(null); }}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                active?.id === r.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {r.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Label htmlFor="new-room-type">{pick(lang, TYPE_TX.addAs)}</Label>
            <select id="new-room-type" className={cn(selectCls, "w-48")} value={newType} onChange={(e) => setNewType(e.target.value as RoomType)}>
              {ROOM_TYPES.map((rt) => <option key={rt.id} value={rt.id}>{pick(lang, rt.label)}</option>)}
            </select>
          </div>
          <Button variant="outline" onClick={addRoom}><Plus className="size-4" /> {t("space.add")}</Button>
        </div>
        {active ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2">
              <Label htmlFor="room-name">{t("space.name")}</Label>
              <Input id="room-name" className="mt-1" value={active.name} onChange={(e) => setField(active.id, "name", e.target.value)} />
            </div>
            <div className="col-span-2">
              <Label htmlFor="room-type">{pick(lang, TYPE_TX.label)}</Label>
              <select id="room-type" className={selectCls} value={active.type} onChange={(e) => setType(active, e.target.value as RoomType)}>
                {ROOM_TYPES.map((rt) => <option key={rt.id} value={rt.id}>{pick(lang, rt.label)}</option>)}
              </select>
            </div>
            {(["width", "length", "height"] as const).map((f) => (
              <div key={f}>
                <Label htmlFor={`room-${f}`}>{t(`space.${f}` as const)} ({t("art.m")})</Label>
                <Input id={`room-${f}`} type="number" step="0.05" min="0.5" max="30" className="mt-1 tabular-nums" value={active[f]} onChange={(e) => setField(active.id, f, num(e.target.value))} />
              </div>
            ))}
            <div className="flex items-end">
              <Button variant="ghost" className="text-destructive" onClick={() => removeRoom(active)}>
                <Trash2 className="size-4" /> {t("space.remove")}
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm">{t("space.none")}</p>
        )}
        <Measurer onApply={(f, m) => active && setField(active.id, f, m)} />
      </div>
      <div className="space-y-4">
        {active && (
          <Room3D
            key={`3d-${active.id}`}
            room={active}
            wall={wall}
            floor={floor}
            accent={accent}
            floorStyle={answers?.dryFloor}
            selectedId={selected}
            onSelect={setSelected}
          />
        )}
        {active && (
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div><dt className="text-muted-foreground">{t("space.floorArea")}</dt><dd className="font-display text-xl tabular-nums">{(active.width * active.length).toFixed(1)} {t("art.m")}²</dd></div>
            <div><dt className="text-muted-foreground">{t("space.wallArea")}</dt><dd className="font-display text-xl tabular-nums">{(2 * (active.width + active.length) * active.height).toFixed(1)} {t("art.m")}²</dd></div>
            <div><dt className="text-muted-foreground">{t("space.perimeter")}</dt><dd className="font-display text-xl tabular-nums">{(2 * (active.width + active.length)).toFixed(1)} {t("art.m")}</dd></div>
          </dl>
        )}
        {active && <FurniturePanel key={`fp-${active.id}`} room={active} selectedId={selected} onSelect={setSelected} onItems={(items) => setItems(active.id, items)} />}
      </div>
    </div>
  );
}
