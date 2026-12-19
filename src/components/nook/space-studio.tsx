import { useMemo, useRef, useState, type MouseEvent } from "react";
import { ArrowUpDown, Bath, BedDouble, BedSingle, Box, Camera, ChefHat, Copy, DoorOpen, Footprints, ImageUp, Package, Plus, Ruler, Shirt, Sofa, Sun, Sunset, Trash2, Trees, Undo2, UtensilsCrossed, WashingMachine, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProLinks } from "@/components/nook/pro-links";
import { SampleHomes } from "@/components/nook/sample-homes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Room3D, type Room3DApi } from "@/components/nook/room-3d";
import { FurniturePanel } from "@/components/nook/furniture-panel";
import { FinishPanel } from "@/components/nook/finish-panel";
import { ItemInspector } from "@/components/nook/item-inspector";
import { CatalogSheet } from "@/components/nook/catalog-sheet";
import { DesignOptions, HomeViews, UnitStart } from "@/components/nook/design-options";
import { LEVELS, floorName, levelLabel } from "@/lib/nook-units";
import { PROVIDERS } from "@/lib/nook-brands";
import type { CatProduct } from "@/lib/nook-products";
import { toast } from "sonner";
import { providersFor, type Pick as FinishPick, type Surface } from "@/lib/nook-brands";
import { HomePlan } from "@/components/nook/home-plan";
import { HomeWalk } from "@/components/nook/home-walk";
import { autoArrange, findDoors, homeLayout, roomDoors, sharedSides } from "@/lib/nook-home";
import { AiDock, type DockPrompt } from "@/components/nook/ai-dock";
import { useConfirm } from "@/hooks/use-confirm";
import type { Room } from "@/lib/nook-data";
import { uid, useLang, useNook, useT } from "@/lib/nook-store";
import { ROOM_TYPES, catalogForAiRoom, catalogItem, clampItem, defaultItems, newItemId, pick, roomTypeLabel, snapToWall, type PlacedItem, type RoomType } from "@/lib/nook-catalog";
import { catalogForAi, dropItem, type DockActions } from "@/lib/nook-ai";
import { useDock } from "@/lib/nook-dock";
import { useUi } from "@/lib/nook-ui";
import { spaceRules } from "@/lib/nook-guide";
import { CONCEPTS } from "@/lib/nook-data";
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

const TYPE_TX = {
  label: ["Room type", "نوع الغرفة"],
  addAs: ["Add a room", "أضف غرفة"],
  pickType: ["Tap a room type to add it", "انقر نوع الغرفة لإضافتها"],
  dup: ["Duplicate room", "تكرار الغرفة"],
  window: ["Rooms", "الغرف"],
  viewRoom: ["This room", "هذه الغرفة"],
  viewHome: ["Whole home · walk-through", "الشقة كاملة · جولة"],
  views: ["3D view", "العرض ثلاثي الأبعاد"],
  dimsQ: ["Confirm the room sizes", "أكّد مقاسات الغرفة"],
  dimsD: ["Check these against your drawing or a tape measure before they are used for the 3D view, quantities and budget.", "راجعها مع الرسم أو شريط القياس قبل استخدامها في العرض ثلاثي الأبعاد والكميات والميزانية."],
  dimsYes: ["Sizes are correct", "المقاسات صحيحة"], dimsNo: ["Don't apply", "لا تطبّق"],
  dimsW: ["width", "العرض"], dimsL: ["length", "الطول"], dimsH: ["height", "الارتفاع"],
} as const;

const TYPE_ICON: Record<RoomType, LucideIcon> = { living: Sofa, bedroom: BedDouble, kitchen: ChefHat, bathroom: Bath, dining: UtensilsCrossed, corridor: DoorOpen, balcony: Sun, garden: Trees, roof: Sunset, stairs: Footprints, elevator: ArrowUpDown, laundry: WashingMachine, maid: BedSingle, dressing: Shirt, storage: Package };
const TYPE_SIZE: Record<RoomType, [number, number]> = { living: [4.2, 4.8], bedroom: [3.4, 3.8], kitchen: [2.8, 3.2], bathroom: [1.9, 2.4], dining: [3.2, 3.6], corridor: [1.2, 4], balcony: [1.4, 3], garden: [6, 5], roof: [6, 5], stairs: [2.4, 4.8], elevator: [2.2, 2.4], laundry: [1.8, 2.2], maid: [2.6, 3], dressing: [2.2, 2.6], storage: [1.5, 2] };

const PROMPTS: DockPrompt[] = [
  { label: ["Design this room", "صمّم هذه الغرفة"], text: ["Design a practical furniture layout for this room and place it.", "صمّم توزيع أثاث عملي لهذه الغرفة وضعه فيها."] },
  { label: ["Realistic picture", "صورة واقعية"], text: ["Make this room look like a real finished photo.", "اجعل الغرفة تبدو كصورة حقيقية بعد التشطيب."], picture: true },
  { label: ["Read my photo", "اقرأ صورتي"], text: ["From the attached photo or drawing, estimate the room type and its width, length and height in metres.", "من الصورة أو الرسم المرفق، قدّر نوع الغرفة وعرضها وطولها وارتفاعها بالمتر."] },
  { label: ["Rooms from a floor plan", "غرف من مخطط"], text: ["Read the attached floor plan and list every room with its type and size so I can add them.", "اقرأ المخطط المرفق واذكر كل غرفة بنوعها ومقاسها لأضيفها."] },
  { label: ["What's missing?", "ما الناقص؟"], text: ["What is missing or badly placed in this room, and what should I fix before finishing?", "ما الناقص أو غير المناسب في مكانه بهذه الغرفة، وماذا أصلح قبل التشطيب؟"] },
];

export function SpaceStudio() {
  const { rooms, wall, floor, accent, update, answers, conceptId } = useNook();
  const confirm = useConfirm();
  const t = useT();
  const lang = useLang();
  const [activeId, setActiveId] = useState(rooms[0]?.id ?? "");
  const [selected, setSelected] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const api = useRef<Room3DApi | null>(null);
  const active = rooms.find((r) => r.id === activeId) ?? rooms[0];
  const [view, setView] = useState<"room" | "home">("room");
  const [where, setWhere] = useState<{ x: number; z: number; yaw: number } | null>(null);
  const placed = useMemo(() => homeLayout(rooms), [rooms]);
  const doors = useMemo(() => findDoors(placed), [placed]);
  const activePlaced = placed.find((p) => p.room.id === active?.id);
  const moveRoom = (id: string, px: number, pz: number) => setRoom(id, (r) => ({ ...r, px, pz }));
  const arrange = () => {
    const pos = autoArrange(rooms);
    update((d) => ({ ...d, rooms: d.rooms.map((r) => (pos[r.id] ? { ...r, ...pos[r.id] } : r)) }));
  };

  const setRoom = (id: string, fn: (r: Room) => Room) =>
    update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === id ? fn(r) : r)) }));
  const setField = (id: string, field: "name" | "width" | "length" | "height", value: string | number) =>
    setRoom(id, (r) => {
      const next = { ...r, [field]: value };
      return { ...next, items: next.items.map((p) => clampItem(p, next.width, next.length)) };
    });
  const setFinish = (ids: string[], s: Surface, p: FinishPick | undefined) =>
    update((d) => ({
      ...d,
      rooms: d.rooms.map((r) => {
        if (!ids.includes(r.id)) return r;
        const f = { ...(r.finish ?? {}) };
        if (p) f[s] = p; else delete f[s];
        return { ...r, finish: Object.keys(f).length ? f : undefined };
      }),
    }));
  const setItems = (id: string, items: PlacedItem[]) => setRoom(id, (r) => ({ ...r, items }));
  const resize = (id: string, width: number, length: number) =>
    setRoom(id, (r) => ({ ...r, width, length, items: r.items.map((p) => clampItem(p, width, length)) }));

  const addRoom = (type: RoomType, size?: [number, number], name?: string) => {
    const id = uid("r");
    const [w, l] = size ?? TYPE_SIZE[type];
    update((d) => {
      const n = d.rooms.filter((r) => r.type === type).length + 1;
      const level = active?.level;
      return { ...d, rooms: [...d.rooms, { id, name: name ?? `${roomTypeLabel(type, lang).split(" / ")[0]} ${n}`, type, width: w, length: l, height: 2.8, items: defaultItems(type, w, l), ...(level ? { level } : {}) }] };
    });
    setActiveId(id);
    setSelected(null);
    setPicking(false);
    return id;
  };
  const duplicateRoom = (r: Room) => {
    const id = uid("r");
    update((d) => ({ ...d, rooms: [...d.rooms, { ...r, id, name: `${r.name} (2)`, items: r.items.map((p) => ({ ...p, id: uid("i") })) }] }));
    setActiveId(id);
    setSelected(null);
  };

  const setType = (r: Room, type: RoomType) => setRoom(r.id, (x) => ({ ...x, type }));

  const removeRoom = async (r: Room) => {
    if (!(await confirm({ title: t("space.removeQ", { name: r.name }), description: t("space.removeD"), confirmLabel: t("space.remove"), cancelLabel: t("consult.cancel"), destructive: true }))) return;
    update((d) => ({ ...d, rooms: d.rooms.filter((x) => x.id !== r.id) }));
    if (activeId === r.id) setActiveId(rooms.find((x) => x.id !== r.id)?.id ?? "");
  };

  const placeKind = (kind: string, x = 0, z = 0, brand?: string, extra?: Partial<PlacedItem>) => {
    if (!active) return;
    const base = dropItem(kind, x, z, active.width, active.length);
    if (!base) return;
    const p = extra ? snapToWall(clampItem({ ...base, ...extra }, active.width, active.length), active.width, active.length, 0.6) : base;
    setItems(active.id, [...active.items, brand ? { ...p, brand } : p]);
    setSelected(p.id);
  };
  const isBrand = (m: string) => PROVIDERS.some((p) => p.id === m);
  const addProduct = (p: CatProduct, color?: string) => {
    if (!active) return;
    placeKind(p.kind, 0, 0, isBrand(p.merchant) ? p.merchant : undefined, { ...(p.variant ? { variant: p.variant } : {}), ...(color ? { color } : {}), product: p.id });
    useUi.getState().set({ catalog: null });
    toast.success(pick(lang, ["Added to {r}", "أُضيف إلى {r}"]).replace("{r}", active.name));
  };
  const applyProduct = (itemId: string, p: CatProduct, color?: string) => {
    if (!active) return;
    setItems(active.id, active.items.map((it) => {
      if (it.id !== itemId) return it;
      const variantChanged = (p.variant ?? undefined) !== (it.variant ?? undefined) && !!p.variant;
      return clampItem({ ...it, ...(p.variant ? { variant: p.variant } : {}), ...(variantChanged ? { size: undefined } : {}), color: color ?? it.color, product: p.id, brand: isBrand(p.merchant) ? p.merchant : it.brand }, active.width, active.length);
    }));
    useUi.getState().set({ catalog: null });
    toast.success(pick(lang, ["Updated the selected item", "تم تحديث القطعة المحددة"]));
  };
  const applySurface = (p: CatProduct, hex: string) => {
    if (!active || !p.surface) return;
    setFinish([active.id], p.surface, { p: p.finishId ?? `custom:${p.id}`, c: hex });
    useUi.getState().set({ catalog: null });
    toast.success(pick(lang, ["Applied to {r}", "طُبّق على {r}"]).replace("{r}", active.name));
  };
  const selItem = active?.items.find((p) => p.id === selected);
  const levels = [...new Set(rooms.map((r) => r.level ?? 0))].sort((a, b) => a - b);

  // Assistant: what it sees, and how its suggestions are applied (with undo).
  const dockContext = () => ({
    window: "rooms",
    room: active && {
      name: active.name, type: active.type, width: active.width, length: active.length, height: active.height,
      items: active.items.map((p) => ({ kind: p.kind, type: p.variant ?? null, sizeCm: p.size ? [Math.round(p.size.w * 100), Math.round(p.size.d * 100), Math.round(p.size.h * 100)] : null, color: p.color ?? null, product: p.product ?? null, fromLeft: +(p.x + active.width / 2).toFixed(2), fromBack: +(p.z + active.length / 2).toFixed(2), rot: p.rot })),
      floor: active.level ?? 0,
      selected: active.items.find((p) => p.id === selected)?.kind ?? null,
      allowedItems: catalogForAiRoom(active.type),
      finishes: active.finish ?? null,
      brands: active.items.filter((p) => p.brand).map((p) => ({ kind: p.kind, brand: p.brand })),
    },
    localProviders: Object.fromEntries((["paint", "floor", "wallTile", "furniture", "carpet", "kitchen", "sanitary", "appliance", "lighting", "outdoor", "stairs", "elevator"] as const).map((sec) => [sec, providersFor(sec).map((p) => p.name[0])])),
    unitType: useNook.getState().unitType ?? null,
    otherRooms: rooms.filter((r) => r.id !== active?.id).map((r) => ({ name: r.name, type: r.type, width: r.width, length: r.length })),
    colours: { wall, floor, accent, concept: conceptId },
    catalog: catalogForAi(),
  });
  const dimLine = (name: string, w: number, l: number, h: number) =>
    `${name}: ${pick(lang, TYPE_TX.dimsW)} ${w.toFixed(2)} × ${pick(lang, TYPE_TX.dimsL)} ${l.toFixed(2)} × ${pick(lang, TYPE_TX.dimsH)} ${h.toFixed(2)} ${t("art.m")}`;
  const confirmDims = (lines: string[]) =>
    confirm({ title: pick(lang, TYPE_TX.dimsQ), description: `${lines.join(" · ")}. ${pick(lang, TYPE_TX.dimsD)}`, confirmLabel: pick(lang, TYPE_TX.dimsYes), cancelLabel: pick(lang, TYPE_TX.dimsNo) });
  /** Sizes read from an uploaded photo, drawing or plan are confirmed before use. */
  const applyMeasured = async (f: "width" | "length" | "height", m: number) => {
    if (!active) return;
    const next = { width: active.width, length: active.length, height: active.height, [f]: m };
    if (await confirmDims([dimLine(active.name, next.width, next.length, next.height)])) setField(active.id, f, m);
  };
  const applyActions = async (a: DockActions) => {
    if (!active) return null;
    const sized = a.room && (a.room.width || a.room.length || a.room.height);
    if (sized || a.rooms?.length) {
      const lines = [
        ...(sized ? [dimLine(active.name, a.room!.width ?? active.width, a.room!.length ?? active.length, a.room!.height ?? active.height)] : []),
        ...(a.rooms ?? []).map((n) => dimLine(n.name, n.width, n.length, 2.8)),
      ];
      if (!(await confirmDims(lines))) return null;
    }
    const before = rooms;
    const roomId = active.id;
    update((d) => {
      let next = d.rooms;
      if (a.room || a.layout) {
        next = next.map((r) => {
          if (r.id !== roomId) return r;
          const width = a.room?.width ?? r.width, length = a.room?.length ?? r.length;
          const items = (a.layout ?? r.items).map((p) => clampItem(p, width, length));
          return { ...r, type: a.room?.type ?? r.type, width, length, height: a.room?.height ?? r.height, items };
        });
      }
      if (a.rooms) {
        next = [...next, ...a.rooms.map((n) => ({ id: uid("r"), name: n.name, type: n.type, width: n.width, length: n.length, height: 2.8, items: defaultItems(n.type, n.width, n.length) }))];
      }
      return { ...d, rooms: next, ...(a.colors ?? {}) };
    });
    setSelected(null);
    return () => { update((d) => ({ ...d, rooms: before })); setActiveId(roomId); };
  };
  const picturePrompt = (userText: string, fromPhoto: boolean) => {
    if (!active) return userText;
    const concept = CONCEPTS.find((c) => c.id === conceptId)?.name ?? "warm minimal";
    const items = [...new Set(active.items.map((p) => catalogItem(p.kind)?.label[0]).filter(Boolean))].join(", ");
    const kind = roomTypeLabel(active.type, "en").toLowerCase();
    return fromPhoto
      ? `Redesign the room in the reference photo as a finished ${kind} in a ${concept} style. Keep the same walls, windows, doors, camera angle and proportions. Wall colour ${wall}, floor ${floor}, accent ${accent}. ${userText}`
      : `Photorealistic interior photo of a finished ${kind}, ${active.width} by ${active.length} metres, ceiling ${active.height} m, ${concept} style. Keep exactly the layout, furniture positions and camera angle of the reference 3D image. Wall colour ${wall}, floor colour ${floor}${answers?.dryFloor ? ` (${answers.dryFloor})` : ""}, accent ${accent}. Furniture: ${items || "none"}. Natural daylight, realistic materials and textures. ${userText}`;
  };

  const num = (v: string) => Math.max(0.5, Math.min(30, Number(v) || 0.5));
  const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.35fr]">
      <div className="space-y-5">
        <UnitStart onApplied={(id) => { setActiveId(id); setSelected(null); }} />
        <SampleHomes />
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={t("space.rooms")}>
          {rooms.map((r, i) => {
            const Icon = TYPE_ICON[r.type];
            const lv = r.level ?? 0;
            const firstOfLevel = levels.length > 1 && rooms.findIndex((x) => (x.level ?? 0) === lv) === i;
            return (
              <span key={r.id} className="contents">
              {firstOfLevel && <span className="w-full pt-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase" role="presentation">{floorName(lv, rooms, lang)}</span>}
              <button
                key={r.id}
                role="tab"
                aria-selected={active?.id === r.id}
                onClick={() => { setActiveId(r.id); setSelected(null); }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                  active?.id === r.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" /> {r.name}
              </button>
              </span>
            );
          })}
          <button
            type="button"
            aria-expanded={picking}
            onClick={() => setPicking((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-sm hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            <Plus className="size-4" /> {pick(lang, TYPE_TX.addAs)}
          </button>
        </div>
        {picking && (
          <div className="rounded-xl border bg-card p-3">
            <p className="mb-2 text-sm text-muted-foreground">{pick(lang, TYPE_TX.pickType)}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ROOM_TYPES.map((rt) => {
                const Icon = TYPE_ICON[rt.id];
                return (
                  <button key={rt.id} type="button" onClick={() => addRoom(rt.id)} className="flex flex-col items-center gap-1 rounded-lg border p-3 text-sm hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                    <Icon className="size-5 text-primary" aria-hidden="true" />
                    <span className="text-center leading-tight">{pick(lang, rt.label)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{TYPE_SIZE[rt.id][0]} × {TYPE_SIZE[rt.id][1]} {t("art.m")}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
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
            <div>
              <Label htmlFor="room-level">{pick(lang, ["Floor", "الدور"])}</Label>
              <select id="room-level" className={selectCls} value={active.level ?? 0} onChange={(e) => setRoom(active.id, (r) => ({ ...r, level: Number(e.target.value) || undefined, px: undefined, pz: undefined }))}>
                {LEVELS.map((_, i) => <option key={i} value={i}>{levelLabel(i, lang)}</option>)}
              </select>
            </div>
            <div className="flex items-end gap-1">
              <Button variant="ghost" size="icon" aria-label={pick(lang, TYPE_TX.dup)} title={pick(lang, TYPE_TX.dup)} onClick={() => duplicateRoom(active)}><Copy className="size-4" /></Button>
              <Button variant="ghost" size="icon" className="text-destructive" aria-label={t("space.remove")} title={t("space.remove")} onClick={() => removeRoom(active)}><Trash2 className="size-4" /></Button>
            </div>
          </div>
        ) : (
          <p className="text-sm">{t("space.none")}</p>
        )}
        {active && (
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div><dt className="text-muted-foreground">{t("space.floorArea")}</dt><dd className="font-display text-xl tabular-nums">{(active.width * active.length).toFixed(1)} {t("art.m")}²</dd></div>
            <div><dt className="text-muted-foreground">{t("space.wallArea")}</dt><dd className="font-display text-xl tabular-nums">{(2 * (active.width + active.length) * active.height).toFixed(1)} {t("art.m")}²</dd></div>
            <div><dt className="text-muted-foreground">{t("space.perimeter")}</dt><dd className="font-display text-xl tabular-nums">{(2 * (active.width + active.length)).toFixed(1)} {t("art.m")}</dd></div>
          </dl>
        )}
        {active && <DesignOptions room={active} onRoom={(fn) => { setRoom(active.id, fn); setSelected(null); }} />}
        {active && <FinishPanel key={`fin-${active.id}`} room={active} rooms={rooms} onFinish={setFinish} />}
        {active && <FurniturePanel key={`fp-${active.id}`} room={active} selectedId={selected} onSelect={setSelected} onItems={(items) => setItems(active.id, items)} onAdd={(k, b) => placeKind(k, 0, 0, b)} />}
        <Measurer onApply={(f, m) => void applyMeasured(f, m)} />
      </div>
      <div className="order-first space-y-4 lg:sticky lg:top-20 lg:order-none lg:self-start">
        <div className="inline-flex rounded-full border bg-background p-1" role="group" aria-label={pick(lang, TYPE_TX.views)}>
          {([["room", Box, TYPE_TX.viewRoom], ["home", Footprints, TYPE_TX.viewHome]] as const).map(([v, Icon, label]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", view === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              <Icon className="size-4" aria-hidden="true" /> {pick(lang, label)}
            </button>
          ))}
        </div>
        {view === "home" && (
          <>
            <HomeViews />
            <HomeWalk placed={placed} doors={doors} wall={wall} floor={floor} accent={accent} floorStyle={answers?.dryFloor} startId={active?.id} onWhere={(x, z, yaw, rid) => { setWhere({ x, z, yaw }); if (rid && rid !== activeId) setActiveId(rid); }} />
            <HomePlan placed={placed} doors={doors} activeId={active?.id} onPick={(id) => { setActiveId(id); setSelected(null); }} onMove={moveRoom} onAuto={arrange} where={where} />
          </>
        )}
        {view === "room" && active && (
          <Room3D
            doors={activePlaced ? roomDoors(activePlaced, doors) : []}
            shared={activePlaced ? sharedSides(activePlaced, placed) : []}
            key={`3d-${active.id}`}
            room={active}
            wall={wall}
            floor={floor}
            accent={accent}
            floorStyle={answers?.dryFloor}
            selectedId={selected}
            onSelect={setSelected}
            onItems={(items) => setItems(active.id, items)}
            onResize={(w, l) => resize(active.id, w, l)}
            onDropKind={(k, x, z) => { const [kind, brand] = k.split("@"); placeKind(kind, x, z, brand || undefined); }}
            onPicture={() => useDock.getState().ask("space", pick(lang, PROMPTS[1].text), true)}
            apiRef={api}
          />
        )}
        {view === "room" && active && selItem && (
          <ItemInspector
            key={`insp-${selItem.id}`}
            room={active}
            item={selItem}
            onChange={(next) => setItems(active.id, active.items.map((p) => (p.id === next.id ? clampItem(next, active.width, active.length) : p)))}
            onRemove={() => { setItems(active.id, active.items.filter((p) => p.id !== selItem.id)); setSelected(null); }}
            onDuplicate={() => { const copy = clampItem({ ...selItem, id: newItemId(), x: selItem.x + 0.3, z: selItem.z + 0.3 }, active.width, active.length); setItems(active.id, [...active.items, copy]); setSelected(copy.id); }}
            onClose={() => setSelected(null)}
          />
        )}
        <CatalogSheet room={active} selected={selItem} onAdd={addProduct} onUse={applyProduct} onSurface={applySurface} />
      </div>
      <ProLinks spot="rooms" className="lg:col-span-2" title={["Need someone to run the whole job?", "تحتاج من يدير التنفيذ كاملًا؟"]} />
      <AiDock
        section="space"
        title={TYPE_TX.window}
        subject={active ? `${active.name} · ${roomTypeLabel(active.type, lang)}` : "—"}
        prompts={PROMPTS}
        context={dockContext}
        room={active ? { width: active.width, length: active.length } : undefined}
        apply={applyActions}
        rules={(m, img) => spaceRules(m, img, active, lang)}
        picturePrompt={picturePrompt}
        snapshot={() => api.current?.snapshot() ?? null}
      />
    </div>
  );
}
