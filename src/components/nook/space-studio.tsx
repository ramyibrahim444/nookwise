import { useMemo, useRef, useState } from "react";
import { ArrowUpDown, Bath, Brush, Camera, Layers3, Palette, SlidersHorizontal, BedDouble, BedSingle, Box, ChefHat, Copy, DoorOpen, Footprints, Home as HomeIcon, Package, Plus, Ruler, Shirt, Sofa, Sun, Sunset, Trash2, Trees, UtensilsCrossed, WashingMachine, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProLinks } from "@/components/nook/pro-links";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Room3D, type Room3DApi } from "@/components/nook/room-3d";
import { FurniturePanel } from "@/components/nook/furniture-panel";
import { FinishPanel } from "@/components/nook/finish-panel";
import { Fold, FoldNav } from "@/components/nook/fold";
import { useFolds } from "@/lib/fold-store";
import { HomeFinishes } from "@/components/nook/home-finishes";
import { ItemInspector } from "@/components/nook/item-inspector";
import { CatalogSheet } from "@/components/nook/catalog-sheet";
import { DesignOptions, HomeViews } from "@/components/nook/design-options";
import { Measurer } from "@/components/nook/measurer";
import { ConceptStudio } from "@/components/nook/concept-studio";
import { Home3D, type Home3DApi } from "@/components/nook/home-3d";
import { HomeWalk } from "@/components/nook/home-walk";
import { LEVELS, floorName, levelLabel } from "@/lib/nook-units";
import { PROVIDERS } from "@/lib/nook-brands";
import type { CatProduct } from "@/lib/nook-products";
import { toast } from "sonner";
import { providersFor, type Pick as FinishPick, type Surface } from "@/lib/nook-brands";
import { AiDock, type DockPrompt } from "@/components/nook/ai-dock";
import { useConfirm } from "@/hooks/use-confirm";
import type { Room } from "@/lib/nook-data";
import { uid, useLang, useNook, useT } from "@/lib/nook-store";
import { ROOM_TYPES, catalogForAiRoom, catalogItem, defaultItems, newItemId, pick, roomTypeLabel, type PlacedItem, type RoomType } from "@/lib/nook-catalog";
import { catalogForAi, dropItem, type DockActions } from "@/lib/nook-ai";
import { useDock } from "@/lib/nook-dock";
import { useUi } from "@/lib/nook-ui";
import { spaceRules } from "@/lib/nook-guide";
import { CONCEPTS } from "@/lib/nook-data";
import { cn } from "@/lib/utils";
import { clampToShape, spotForItem, levelOfRoom, placeLoose, removeRoomFromPlan, resizeRoomOnPlan, roomShape, snapToShapeWall } from "@/lib/fp-rooms";
import { ROOM_SIZE, ROOM_TONE } from "@/lib/fp-library";

const TYPE_TX = {
  label: ["Room type", "نوع الغرفة"],
  addAs: ["Add a room", "أضف غرفة"],
  pickType: ["Tap a room type to add it", "انقر نوع الغرفة لإضافتها"],
  dup: ["Duplicate room", "تكرار الغرفة"],
  window: ["Rooms", "الغرف"],
  viewRoom: ["This room", "هذه الغرفة"],
  viewHome: ["Whole home", "الشقة كاملة"],
  model: ["3D model", "النموذج ثلاثي الأبعاد"], walk: ["Walk-through & video", "جولة وفيديو"],
  homeSub: ["All rooms together at their real heights. Turn it, zoom right in, tap a room to design it.", "كل الغرف مع بعض بارتفاعاتها الحقيقية. لفّها وقرّب لحد آخر تفصيلة، ودوس على أي غرفة عشان تصممها."],
  style: ["Style & colours for the whole home", "الستايل والألوان للشقة كلها"],
  notOnPlan: ["This room isn't on the floor plan yet.", "الغرفة دي لسه مش على المسقط."], putOnPlan: ["Put it on the plan", "حطها على المسقط"],
  shaped: ["Shaped room — change its size by dragging corners on the floor plan.", "غرفة بشكل خاص — غيّر مقاسها بسحب الأركان على المسقط."],
  noFit: ["Not enough space to make it that size — move the walls on the floor plan instead.", "مفيش مساحة كفاية للمقاس ده — حرّك الحيطان على المسقط بدل كده."],
  measure: ["Measure from a photo or video", "قيس من صورة أو فيديو"],
  views: ["3D view", "العرض ثلاثي الأبعاد"],
  dimsQ: ["Confirm the room sizes", "أكّد مقاسات الغرفة"],
  dimsD: ["Check these against your drawing or a tape measure before they are used for the 3D view, quantities and budget.", "راجعها مع الرسم أو شريط القياس قبل استخدامها في العرض ثلاثي الأبعاد والكميات والميزانية."],
  dimsYes: ["Sizes are correct", "المقاسات صحيحة"], dimsNo: ["Don't apply", "لا تطبّق"],
  dimsW: ["width", "العرض"], dimsL: ["length", "الطول"], dimsH: ["height", "الارتفاع"],
} as const;

const TYPE_ICON: Record<RoomType, LucideIcon> = { living: Sofa, bedroom: BedDouble, kitchen: ChefHat, bathroom: Bath, dining: UtensilsCrossed, corridor: DoorOpen, balcony: Sun, garden: Trees, roof: Sunset, stairs: Footprints, elevator: ArrowUpDown, laundry: WashingMachine, maid: BedSingle, dressing: Shirt, storage: Package };

const PROMPTS: DockPrompt[] = [
  { label: ["Design this room", "صمّم هذه الغرفة"], text: ["Design a practical furniture layout for this room and place it.", "صمّم توزيع أثاث عملي لهذه الغرفة وضعه فيها."] },
  { label: ["Realistic picture", "صورة واقعية"], text: ["Make this room look like a real finished photo.", "اجعل الغرفة تبدو كصورة حقيقية بعد التشطيب."], picture: true },
  { label: ["Read my photo", "اقرأ صورتي"], text: ["From the attached photo or drawing, estimate the room type and its width, length and height in metres.", "من الصورة أو الرسم المرفق، قدّر نوع الغرفة وعرضها وطولها وارتفاعها بالمتر."] },
  { label: ["Rooms from a floor plan", "غرف من مخطط"], text: ["Read the attached floor plan and list every room with its type and size so I can add them.", "اقرأ المخطط المرفق واذكر كل غرفة بنوعها ومقاسها لأضيفها."] },
  { label: ["What's missing?", "ما الناقص؟"], text: ["What is missing or badly placed in this room, and what should I fix before finishing?", "ما الناقص أو غير المناسب في مكانه بهذه الغرفة، وماذا أصلح قبل التشطيب؟"] },
];

export function SpaceStudio() {
  const { rooms, wall, floor, accent, update, answers, conceptId } = useNook();
  const plans = useNook((s) => s.plans);
  const confirm = useConfirm();
  const t = useT();
  const lang = useLang();
  const focusRoom = useUi((s) => s.focusRoom);
  const setUi = useUi((s) => s.set);
  // "home" = the whole home; otherwise a room id.
  const [tab, setTab] = useState<string>(() => (focusRoom && rooms.some((r) => r.id === focusRoom) ? focusRoom : "home"));
  const [seenFocus, setSeenFocus] = useState(focusRoom);
  if (focusRoom !== seenFocus) { setSeenFocus(focusRoom); if (focusRoom && rooms.some((r) => r.id === focusRoom)) setTab(focusRoom); }
  const [selected, setSelected] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [homeMode, setHomeMode] = useState<"model" | "walk">("model");
  const api = useRef<Room3DApi | null>(null);
  const homeApi = useRef<Home3DApi | null>(null);
  const active = tab === "home" ? undefined : rooms.find((r) => r.id === tab);
  const levels = [...new Set(rooms.map(levelOfRoom))].sort((a, b) => a - b);
  const [homeLevel, setHomeLevel] = useState(levels[0] ?? 0);
  const hl = levels.includes(homeLevel) ? homeLevel : levels[0] ?? 0;
  const activePlan = active ? plans?.[String(levelOfRoom(active))] : undefined;
  const levelRooms = useMemo(() => (active ? rooms.filter((r) => levelOfRoom(r) === levelOfRoom(active)) : []), [rooms, active]);
  const shape = useMemo(() => (active && activePlan ? roomShape(activePlan, active, levelRooms) : null), [active, activePlan, levelRooms]);
  const tileHeight = answers ? (answers.bathWalls === "full" ? null : answers.bathTileH ?? 1.2) : null;
  const openTab = (id: string) => { setTab(id); setSelected(null); setPicking(false); setUi({ focusRoom: id === "home" ? null : id }); };

  const clampIn = (r: Room, p: PlacedItem) => clampToShape(p, r.id === active?.id ? shape : null, r.width, r.length);
  const setRoom = (id: string, fn: (r: Room) => Room) =>
    update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === id ? fn(r) : r)) }));
  const setName = (id: string, name: string) => setRoom(id, (r) => ({ ...r, name }));
  const setHeight = (id: string, h: number) => setRoom(id, (r) => ({ ...r, height: h }));
  /** Width/length go through the floor plan (walls move); rooms not on a plan change directly. */
  const setSize = (r: Room, w: number, l: number) => {
    if (r.loop?.length) {
      const res = resizeRoomOnPlan(rooms, plans ?? {}, r.id, w, l, lang);
      if (!res) { toast.error(pick(lang, TYPE_TX.noFit)); return; }
      update((d) => ({ ...d, rooms: res.rooms, plans: res.plans }));
      return;
    }
    setRoom(r.id, (x) => ({ ...x, width: w, length: l, items: x.items.map((p) => clampToShape(p, null, w, l)) }));
  };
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
  /** New rooms join the floor plan next to the others (and get a door and window). */
  const withPlan = (next: Room[], ids: string[]) => {
    const res = placeLoose(next, plans ?? {}, lang);
    update((d) => ({ ...d, rooms: res.rooms.map((r) => (ids.includes(r.id) && !r.items.length ? { ...r, items: defaultItems(r.type, r.width, r.length) } : r)), plans: res.plans }));
  };

  const addRoom = (type: RoomType, size?: [number, number], name?: string) => {
    const id = uid("r");
    const [w, l] = size ?? ROOM_SIZE[type];
    const level = active ? levelOfRoom(active) : hl;
    const n = rooms.filter((r) => r.type === type).length + 1;
    const room: Room = { id, name: name ?? `${roomTypeLabel(type, lang).split(" / ")[0]} ${n}`, type, width: w, length: l, height: 2.8, items: [], ...(level ? { level } : {}) };
    withPlan([...rooms, room], [id]);
    openTab(id);
    return id;
  };
  const duplicateRoom = (r: Room) => {
    const id = uid("r");
    const copy: Room = { ...r, id, name: `${r.name} (2)`, items: r.items.map((p) => ({ ...p, id: uid("i") })) };
    delete copy.loop; delete copy.origin;
    withPlan([...rooms, copy], []);
    openTab(id);
  };
  const setType = (r: Room, type: RoomType) => setRoom(r.id, (x) => ({ ...x, type }));
  const setLevel = (r: Room, level: number) => {
    const moved: Room = { ...r, level: level || undefined };
    delete moved.loop; delete moved.origin;
    const rest = removeRoomFromPlan(rooms, plans ?? {}, r.id, lang);
    const res = placeLoose([...rest.rooms, moved], rest.plans, lang);
    update((d) => ({ ...d, rooms: res.rooms, plans: res.plans }));
  };
  const removeRoom = async (r: Room) => {
    if (!(await confirm({ title: t("space.removeQ", { name: r.name }), description: pick(lang, ["The room and its furniture are removed; on the floor plan its space joins the room next to it.", "هتتشال الغرفة وأثاثها؛ وعلى المسقط مساحتها هتنضم للغرفة اللي جنبها."]), confirmLabel: t("space.remove"), cancelLabel: t("consult.cancel"), destructive: true }))) return;
    const res = removeRoomFromPlan(rooms, plans ?? {}, r.id, lang);
    update((d) => ({ ...d, rooms: res.rooms, plans: res.plans }));
    if (tab === r.id) openTab("home");
  };

  /** Adds a piece where it was dropped on the 3D view, else at a free spot (wall pieces against a free stretch of wall). */
  const placeKind = (kind: string, at: { x: number; z: number } | null, brand?: string, extra?: Partial<PlacedItem>) => {
    if (!active) return;
    const base = dropItem(kind, at?.x ?? 0, at?.z ?? 0, active.width, active.length);
    if (!base) return;
    const p0 = extra ? { ...base, ...extra } : base;
    const p = at ? snapToShapeWall(clampIn(active, p0), shape, 0.35, active.width, active.length) : spotForItem(p0, shape, active.width, active.length, active.items);
    setItems(active.id, [...active.items, brand ? { ...p, brand } : p]);
    setSelected(p.id);
  };
  const isBrand = (m: string) => PROVIDERS.some((p) => p.id === m);
  const addProduct = (p: CatProduct, color?: string) => {
    if (!active) return;
    placeKind(p.kind, null, isBrand(p.merchant) ? p.merchant : undefined, { ...(p.variant ? { variant: p.variant } : {}), ...(color ? { color } : {}), product: p.id });
    useUi.getState().set({ catalog: null });
    toast.success(pick(lang, ["Added to {r}", "أُضيف إلى {r}"]).replace("{r}", active.name));
  };
  const applyProduct = (itemId: string, p: CatProduct, color?: string) => {
    if (!active) return;
    setItems(active.id, active.items.map((it) => {
      if (it.id !== itemId) return it;
      const variantChanged = (p.variant ?? undefined) !== (it.variant ?? undefined) && !!p.variant;
      return clampIn(active, { ...it, ...(p.variant ? { variant: p.variant } : {}), ...(variantChanged ? { size: undefined } : {}), color: color ?? it.color, product: p.id, brand: isBrand(p.merchant) ? p.merchant : it.brand });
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

  // Assistant: what it sees, and how its suggestions are applied (with undo).
  const dockContext = () => ({
    window: "rooms",
    room: active && {
      name: active.name, type: active.type, width: active.width, length: active.length, height: active.height,
      shape: shape ? (shape.rect ? "rectangle" : `polygon: ${shape.inner.map((q) => `(${q.x.toFixed(2)},${q.z.toFixed(2)})`).join(" ")}`) : "rectangle",
      doors: shape?.edges.flatMap((e) => e.openings.filter((o) => o.o.kind === "door").map((o) => ({ wallFrom: e.a, along: +o.at.toFixed(2), width: o.o.w }))) ?? [],
      items: active.items.map((p) => ({ kind: p.kind, type: p.variant ?? null, sizeCm: p.size ? [Math.round(p.size.w * 100), Math.round(p.size.d * 100), Math.round(p.size.h * 100)] : null, color: p.color ?? null, product: p.product ?? null, fromLeft: +(p.x + active.width / 2).toFixed(2), fromBack: +(p.z + active.length / 2).toFixed(2), rot: p.rot })),
      floor: active.level ?? 0,
      selected: active.items.find((p) => p.id === selected)?.kind ?? null,
      allowedItems: catalogForAiRoom(active.type),
      finishes: active.finish ?? null,
      brands: active.items.filter((p) => p.brand).map((p) => ({ kind: p.kind, brand: p.brand })),
    },
    wholeHome: !active ? rooms.map((r) => ({ name: r.name, type: r.type, width: r.width, length: r.length, floor: r.level ?? 0 })) : undefined,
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
    if (!(await confirmDims([dimLine(active.name, next.width, next.length, next.height)]))) return;
    if (f === "height") setHeight(active.id, m); else setSize(active, next.width, next.length);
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
    const before = { rooms, plans };
    const roomId = active.id;
    let curRooms = rooms, curPlans = plans ?? {};
    if (a.room?.width || a.room?.length) {
      const res = active.loop?.length ? resizeRoomOnPlan(curRooms, curPlans, roomId, a.room.width ?? active.width, a.room.length ?? active.length, lang) : null;
      if (res) { curRooms = res.rooms; curPlans = res.plans; }
      else if (!active.loop?.length) curRooms = curRooms.map((r) => (r.id === roomId ? { ...r, width: a.room!.width ?? r.width, length: a.room!.length ?? r.length } : r));
      else toast.error(pick(lang, TYPE_TX.noFit));
    }
    curRooms = curRooms.map((r) => {
      if (r.id !== roomId) return r;
      const items = (a.layout ?? r.items).map((p) => clampToShape(p, roomShape(curPlans[String(levelOfRoom(r))], r), r.width, r.length));
      return { ...r, type: a.room?.type ?? r.type, height: a.room?.height ?? r.height, items };
    });
    if (a.rooms?.length) {
      const extra = a.rooms.map((n) => ({ id: uid("r"), name: n.name, type: n.type, width: n.width, length: n.length, height: 2.8, items: [] as PlacedItem[], ...(levelOfRoom(active) ? { level: levelOfRoom(active) } : {}) }));
      const res = placeLoose([...curRooms, ...extra], curPlans, lang);
      curRooms = res.rooms.map((r) => (extra.some((x) => x.id === r.id) ? { ...r, items: defaultItems(r.type, r.width, r.length) } : r));
      curPlans = res.plans;
    }
    update((d) => ({ ...d, rooms: curRooms, plans: curPlans, ...(a.colors ?? {}) }));
    setSelected(null);
    return () => { update((d) => ({ ...d, rooms: before.rooms, plans: before.plans })); openTab(roomId); };
  };
  const picturePrompt = (userText: string, fromPhoto: boolean) => {
    const concept = CONCEPTS.find((c) => c.id === conceptId)?.name ?? "warm minimal";
    if (!active) return `Photorealistic 3D floor-plan render of the whole apartment seen from above at an angle, walls cut with black tops, furniture in every room, ${concept} style, soft daylight. ${userText}`;
    const items = [...new Set(active.items.map((p) => catalogItem(p.kind)?.label[0]).filter(Boolean))].join(", ");
    const kind = roomTypeLabel(active.type, "en").toLowerCase();
    return fromPhoto
      ? `Redesign the room in the reference photo as a finished ${kind} in a ${concept} style. Keep the same walls, windows, doors, camera angle and proportions. Wall colour ${wall}, floor ${floor}, accent ${accent}. ${userText}`
      : `Photorealistic interior photo of a finished ${kind}, ${active.width} by ${active.length} metres, ceiling ${active.height} m, ${concept} style. Keep exactly the layout, furniture positions and camera angle of the reference 3D image. Wall colour ${wall}, floor colour ${floor}${answers?.dryFloor ? ` (${answers.dryFloor})` : ""}, accent ${accent}. Furniture: ${items || "none"}. Natural daylight, realistic materials and textures. ${userText}`;
  };

  const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
  const tabCls = (on: boolean) => cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted");

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{pick(lang, ["Pick a room to design its interior — tiles, paint, floors, furniture and appliances — or work on the whole home.", "اختار غرفة عشان تصمم الديكور الداخلي بتاعها — سيراميك ودهانات وأرضيات وعفش وأجهزة — أو اشتغل على الشقة كلها."])}</p>
      {/* One window, tabs: the whole home first, then each room by name */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={t("space.rooms")}>
        <button type="button" role="tab" aria-selected={tab === "home"} onClick={() => openTab("home")} className={cn(tabCls(tab === "home"), "font-medium")}>
          <HomeIcon className="size-4" aria-hidden="true" /> {pick(lang, TYPE_TX.viewHome)}
        </button>
        <span className="mx-0.5 h-6 w-px bg-border" aria-hidden="true" />
        {levels.map((lv) => (
          <span key={lv} className="contents">
            {levels.length > 1 && <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{floorName(lv, rooms, lang)}:</span>}
            {rooms.filter((r) => levelOfRoom(r) === lv).map((r) => {
              const Icon = TYPE_ICON[r.type];
              return (
                <button key={r.id} type="button" role="tab" aria-selected={tab === r.id} onClick={() => openTab(r.id)} className={tabCls(tab === r.id)}>
                  <span className="size-2 rounded-full" style={{ background: ROOM_TONE[r.type] }} aria-hidden="true" />
                  <Icon className="size-3.5" aria-hidden="true" /> {r.name}
                </button>
              );
            })}
          </span>
        ))}
        <button type="button" aria-expanded={picking} onClick={() => setPicking((v) => !v)} className="inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-sm hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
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
                  <Icon className="size-5" style={{ color: ROOM_TONE[rt.id] }} aria-hidden="true" />
                  <span className="text-center leading-tight">{pick(lang, rt.label)}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{ROOM_SIZE[rt.id][0]} × {ROOM_SIZE[rt.id][1]} {t("art.m")}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === "home" && (
        <div className="space-y-4">
          <FoldNav label={pick(lang, ["Sections", "الأقسام"])} more={["fin-home"]} links={[
            { id: "home-finish", icon: Brush, text: pick(lang, ["Interior design", "التصميم الداخلي"]), strong: true },
            { id: "home-3d", icon: Box, text: pick(lang, ["3D & walk-through", "ثلاثي الأبعاد والجولة"]) },
            { id: "home-views", icon: Layers3, text: pick(lang, ["Saved views", "العروض المحفوظة"]) },
            { id: "home-style", icon: Palette, text: pick(lang, ["Style & colours", "الستايل والألوان"]) },
          ]} />
          <Fold id="home-3d" icon={Box} title={pick(lang, ["3D model & walk-through", "النموذج ثلاثي الأبعاد والجولة"])}
            actions={(
              <div className="inline-flex rounded-full border bg-background p-1" role="group" aria-label={pick(lang, TYPE_TX.views)}>
                {([["model", Box, TYPE_TX.model], ["walk", Footprints, TYPE_TX.walk]] as const).map(([v, Icon, label]) => (
                  <button key={v} type="button" aria-pressed={homeMode === v} onClick={() => setHomeMode(v)} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors", homeMode === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                    <Icon className="size-4" aria-hidden="true" /> {pick(lang, label)}
                  </button>
                ))}
              </div>
            )}
            hint={pick(lang, TYPE_TX.homeSub)}>
            {homeMode === "model" ? (
              <Home3D
                rooms={rooms} plans={plans ?? {}} level={hl} wall={wall} floor={floor} accent={accent} floorStyle={answers?.dryFloor} tileHeight={tileHeight}
                apiRef={homeApi}
                onOpenRoom={(id) => openTab(id)}
                extra={levels.length > 1 ? (
                  <div className="inline-flex flex-wrap gap-0.5 rounded-full border bg-background p-0.5" role="group" aria-label={pick(lang, ["Floors", "الأدوار"])}>
                    {levels.map((L) => <button key={L} type="button" aria-pressed={hl === L} onClick={() => setHomeLevel(L)} className={cn("rounded-full px-2.5 py-1 text-xs", hl === L ? "bg-foreground text-background" : "hover:bg-muted")}>{floorName(L, rooms, lang)}</button>)}
                  </div>
                ) : undefined}
              />
            ) : (
              <HomeWalk rooms={rooms} plans={plans ?? {}} wall={wall} floor={floor} accent={accent} floorStyle={answers?.dryFloor} tileHeight={tileHeight} startId={rooms.find((r) => levelOfRoom(r) === hl)?.id} />
            )}
          </Fold>
          <Fold id="home-finish" icon={Brush} title={pick(lang, ["Interior design: tiles, ceramics, paint & floors", "التصميم الداخلي: بلاط وسيراميك ودهانات وأرضيات"])}
            hint={pick(lang, ["Choose finishes room by room from Egyptian brands (Jotun, GLC, Scib, Cleopatra…). Each choice shows in the 3D model, the walk-through, the quantities and the estimate.", "اختار التشطيبات غرفة غرفة من الماركات المصرية (جوتن، GLC، سايب، كليوباترا…). كل اختيار بيظهر في النموذج ثلاثي الأبعاد والجولة والكميات والمقايسة."])}>
            <HomeFinishes rooms={rooms} onFinish={setFinish} onOpenRoom={openTab} />
          </Fold>
          <Fold id="home-views" icon={Layers3} title={pick(lang, ["Saved home views", "عروض الشقة المحفوظة"])}>
            <HomeViews bare />
          </Fold>
          <Fold id="home-style" icon={Palette} title={pick(lang, TYPE_TX.style)}>
            <ConceptStudio />
          </Fold>
        </div>
      )}

      {active && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="min-w-0 space-y-4">
            <FoldNav label={pick(lang, ["Design this room", "صمّم الغرفة دي"])} links={[
              { id: "fin", icon: Brush, text: pick(lang, ["Interior design", "التصميم الداخلي"]), strong: true },
              { id: "furn", icon: Sofa, text: pick(lang, ["Furniture & appliances", "العفش والأجهزة"]) },
              { id: "room-details", icon: Ruler, text: pick(lang, ["Size", "المقاس"]) },
              { id: "room-opts", icon: SlidersHorizontal, text: pick(lang, ["Options & reset", "الخيارات والاستعادة"]) },
              { id: "room-measure", icon: Camera, text: pick(lang, ["Measure", "القياس"]) },
            ]} />
            {!active.loop?.length && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {pick(lang, TYPE_TX.notOnPlan)}
                <Button size="sm" variant="outline" onClick={() => withPlan(rooms, [])}>{pick(lang, TYPE_TX.putOnPlan)}</Button>
              </div>
            )}
            <FinishPanel key={`fin-${active.id}`} room={active} rooms={rooms} onFinish={setFinish} />
            <FurniturePanel key={`fp-${active.id}`} room={active} selectedId={selected} onSelect={setSelected} onItems={(items) => setItems(active.id, items)} onAdd={(k, b) => placeKind(k, null, b)} />
            <Fold id="room-details" icon={Ruler} title={pick(lang, ["Room size & details", "مقاس الغرفة وتفاصيلها"])} defaultOpen={false}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div className="col-span-2 sm:col-span-3">
                <Label htmlFor="room-name">{t("space.name")}</Label>
                <Input id="room-name" className="mt-1" value={active.name} onChange={(e) => setName(active.id, e.target.value)} />
              </div>
              <div className="col-span-2 sm:col-span-3">
                <Label htmlFor="room-type">{pick(lang, TYPE_TX.label)}</Label>
                <select id="room-type" className={selectCls} value={active.type} onChange={(e) => setType(active, e.target.value as RoomType)}>
                  {ROOM_TYPES.map((rt) => <option key={rt.id} value={rt.id}>{pick(lang, rt.label)}</option>)}
                </select>
              </div>
              {(!shape || shape.boxy) ? (["width", "length"] as const).map((f) => (
                <SizeField key={`${active.id}-${f}-${active[f]}`} className="sm:col-span-2" id={`room-${f}`} label={`${t(`space.${f}` as const)} (${t("art.m")})`} value={active[f]} onCommit={(v) => setSize(active, f === "width" ? v : active.width, f === "length" ? v : active.length)} />
              )) : <p className="col-span-2 self-end text-xs text-muted-foreground sm:col-span-4">{pick(lang, TYPE_TX.shaped)}</p>}
              <div className="sm:col-span-2">
                <Label htmlFor="room-height">{t("space.height")} ({t("art.m")})</Label>
                <Input id="room-height" type="number" step="0.05" min="2" max="6" className="mt-1 tabular-nums" value={active.height} onChange={(e) => setHeight(active.id, Math.max(2, Math.min(6, Number(e.target.value) || 2.8)))} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="room-level">{pick(lang, ["Floor", "الدور"])}</Label>
                <select id="room-level" className={selectCls} value={active.level ?? 0} onChange={(e) => setLevel(active, Number(e.target.value))}>
                  {LEVELS.map((_, i) => <option key={i} value={i}>{levelLabel(i, lang)}</option>)}
                </select>
              </div>
              <div className="col-span-2 flex items-end gap-1 sm:col-span-2">
                <Button variant="ghost" size="icon" aria-label={pick(lang, TYPE_TX.dup)} title={pick(lang, TYPE_TX.dup)} onClick={() => duplicateRoom(active)}><Copy className="size-4" /></Button>
                <Button variant="ghost" size="icon" className="text-destructive" aria-label={t("space.remove")} title={t("space.remove")} onClick={() => removeRoom(active)}><Trash2 className="size-4" /></Button>
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div><dt className="text-muted-foreground">{t("space.floorArea")}</dt><dd className="font-display text-xl tabular-nums">{(shape?.area ?? active.width * active.length).toFixed(1)} {t("art.m")}²</dd></div>
              <div><dt className="text-muted-foreground">{t("space.wallArea")}</dt><dd className="font-display text-xl tabular-nums">{((shape ? shape.edges.reduce((s, e) => s + e.len, 0) : 2 * (active.width + active.length)) * active.height).toFixed(1)} {t("art.m")}²</dd></div>
              <div><dt className="text-muted-foreground">{t("space.perimeter")}</dt><dd className="font-display text-xl tabular-nums">{(shape ? shape.edges.reduce((s, e) => s + e.len, 0) : 2 * (active.width + active.length)).toFixed(1)} {t("art.m")}</dd></div>
            </dl>
            </Fold>
            <Fold id="room-opts" icon={SlidersHorizontal} title={pick(lang, ["Design options & reset", "خيارات التصميم والاستعادة"])}>
              <DesignOptions bare room={active} onRoom={(fn) => { setRoom(active.id, fn); setSelected(null); }} />
            </Fold>
            <Fold id="room-measure" icon={Camera} title={pick(lang, TYPE_TX.measure)} defaultOpen={false}>
              <Measurer onApply={(f, m) => void applyMeasured(f, m)} />
            </Fold>
          </div>
          <div className="order-first min-w-0 space-y-4 lg:sticky lg:top-20 lg:order-none lg:self-start">
            <Room3D
              key={`3d-${active.id}`}
              room={active}
              plan={activePlan}
              levelRooms={levelRooms}
              shape={shape}
              tileHeight={tileHeight}
              wall={wall}
              floor={floor}
              accent={accent}
              floorStyle={answers?.dryFloor}
              selectedId={selected}
              onSelect={setSelected}
              onItems={(items) => setItems(active.id, items)}
              onResize={(w, l) => setSize(active, w, l)}
              onDropKind={(k, x, z) => { const [kind, brand] = k.split("@"); placeKind(kind, { x, z }, brand || undefined); }}
              onPicture={() => useDock.getState().ask("space", pick(lang, PROMPTS[1].text), true)}
              apiRef={api}
              tools={(
                <Button size="sm" variant="secondary" className="shadow-sm" aria-label={pick(lang, ["Interior design", "التصميم الداخلي"])} title={pick(lang, ["Interior design", "التصميم الداخلي"])} onClick={() => useFolds.getState().reveal("fin")}>
                  <Brush className="size-4" /> <span className="hidden min-[420px]:inline">{pick(lang, ["Interior design", "التصميم الداخلي"])}</span>
                </Button>
              )}
            />
            {selItem && (
              <ItemInspector
                key={`insp-${selItem.id}`}
                room={active}
                item={selItem}
                onChange={(next) => setItems(active.id, active.items.map((p) => (p.id === next.id ? clampIn(active, next) : p)))}
                onRemove={() => { setItems(active.id, active.items.filter((p) => p.id !== selItem.id)); setSelected(null); }}
                onDuplicate={() => { const copy = clampIn(active, { ...selItem, id: newItemId(), x: selItem.x + 0.3, z: selItem.z + 0.3 }); setItems(active.id, [...active.items, copy]); setSelected(copy.id); }}
                onClose={() => setSelected(null)}
              />
            )}
          </div>
        </div>
      )}
      <CatalogSheet room={active} selected={selItem} onAdd={addProduct} onUse={applyProduct} onSurface={applySurface} />
      <ProLinks spot="rooms" title={["Need someone to run the whole job?", "تحتاج من يدير التنفيذ كاملًا؟"]} />
      <AiDock
        section="space"
        title={TYPE_TX.window}
        subject={active ? `${active.name} · ${roomTypeLabel(active.type, lang)}` : pick(lang, TYPE_TX.viewHome)}
        prompts={PROMPTS}
        context={dockContext}
        room={active ? { width: active.width, length: active.length } : undefined}
        apply={applyActions}
        rules={(m, img) => spaceRules(m, img, active, lang)}
        picturePrompt={picturePrompt}
        snapshot={() => (active ? api.current?.snapshot() : homeApi.current?.snapshot()) ?? null}
      />
    </div>
  );
}

/** A number field that applies on Enter or when it loses focus (sizes move walls, so not on every keystroke). */
function SizeField({ id, label, value, onCommit, className }: { id: string; label: string; value: number; onCommit: (v: number) => void; className?: string }) {
  const [v, setV] = useState(value.toFixed(2));
  const commit = () => { const n = Math.max(0.5, Math.min(30, Number(v.replace(",", ".")) || value)); if (Math.abs(n - value) > 0.004) onCommit(n); else setV(value.toFixed(2)); };
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); commit(); }}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="decimal" className="mt-1 tabular-nums" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />
    </form>
  );
}
