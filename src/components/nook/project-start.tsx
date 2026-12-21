import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpDown, Building, Building2, Camera, Check, Columns2, FileImage, Film, GraduationCap, House, Layers, LayoutTemplate, RotateCcw, Rows3, Sparkles, SquareDashed, Wand2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Measurer } from "@/components/nook/measurer";
import { PlanReader, type PlanSource } from "@/components/nook/plan-reader";
import { PlanSvg } from "@/components/nook/plan-svg";
import { SampleHomes } from "@/components/nook/sample-homes";
import { useConfirm } from "@/hooks/use-confirm";
import { pick, type Bi } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import { useLang, useNook, type NookData } from "@/lib/nook-store";
import { floorName, UNIT_DEFAULTS, UNIT_TYPES, type UnitType } from "@/lib/nook-units";
import type { UnitDefaults } from "@/lib/market-data";
import { useMarket } from "@/lib/market-store";
import { levelOfRoom, resizeRoomOnPlan, roomBreakdown, type Arrangement } from "@/lib/fp-rooms";
import { adjustOnPlan, arrangementOf, countsOf, effective, isArrangeable, isTidy, isUnitType, swapOnPlan, tidyHome, type Home } from "@/lib/home-layout";
import { EMPTY_PLAN, type Plans } from "@/lib/fp-model";
import { ROOM_TONE } from "@/lib/fp-library";
import { DEFAULT_ANSWERS } from "@/lib/nook-plan";
import { cn } from "@/lib/utils";

const T = {
  have: ["Or start from what you have", "أو ابدأ باللي عندك"], haveSub: ["Upload the developer's plan and we read the rooms from it, or measure from a photo or a short video.", "ارفع مخطط المطوّر وإحنا نقرا الغرف منه، أو قيس من صورة أو فيديو قصير."],
  plan: ["Developer's plan or drawing", "مخطط المطوّر أو رسمة"], planD: ["We find the rooms and their sizes; you confirm one real length, then it becomes your plan.", "بنلاقي الغرف ومقاساتها؛ تأكد طول حقيقي واحد ويبقى ده المسقط بتاعك."],
  photo: ["Photo of a room", "صورة غرفة"], photoD: ["Measure walls from a photo against one length you know.", "قيس الحوائط من الصورة بطول واحد معروف."],
  video: ["Short video", "فيديو قصير"], videoD: ["Pause on a clear frame and measure it like a photo.", "وقّف على لقطة واضحة وقيسها زي الصورة."],
  kind: ["Your home: type and rooms", "وحدتك: النوع والغرف"],
  kindSub: ["One home, one plan: the type and counts here, the arrangement below and the floor plan on the next step are the same rooms — change any of them and the others follow.", "وحدة واحدة ومسقط واحد: النوع والأعداد هنا، والترتيب تحت، والمسقط في الخطوة الجاية هما نفس الغرف — غيّر أي حاجة فيهم والباقي يتغير معاها."],
  typeHint: ["Choosing a type starts fresh with its usual rooms.", "اختيار النوع بيبدأ من جديد بغرفه المعتادة."],
  counts: ["Rooms in your home", "الغرف في وحدتك"],
  resetType: ["Back to the usual {t}", "رجّع {t} المعتاد"],
  arrange: ["Arrange the rooms", "رتّب الغرف"],
  arrangeTidy: ["Tap a room, then another, to swap them — here or on the plan. Arrows move the picked room. The plan is rebuilt neatly; rooms keep their furniture and finishes.", "دوس على غرفة وبعدين على غرفة تانية عشان يبدّلوا أماكنهم — هنا أو على المسقط. الأسهم بتحرّك الغرفة المختارة. المسقط بيتعاد ترتيبه بشكل مظبوط والغرف بتحتفظ بعفشها وتشطيباتها."],
  arrangeOwn: ["Tap a room, then another, to swap their places on your plan — your walls stay where they are.", "دوس على غرفة وبعدين على غرفة تانية عشان يبدّلوا أماكنهم على المسقط بتاعك — الحيطان بتفضل مكانها."],
  back: ["Private side (bedrooms)", "الجهة الخاصة (النوم)"], front: ["Entrance side (living)", "جهة المدخل (المعيشة)"], corridorBar: ["Corridor", "الطرقة"],
  fixedPlaces: ["Fixed places", "أماكن ثابتة"],
  left: ["Move left", "حرّك شمال"], right: ["Move right", "حرّك يمين"], other: ["Move to the other side", "انقل للجهة التانية"],
  tidyNote: ["This is your floor plan — the same one you'll edit on the next step.", "ده المسقط بتاعك — نفس اللي هتعدّل عليه في الخطوة الجاية."],
  ownNote: ["Your floor plan has your own changes (walls, doors or a traced drawing), so it isn't rebuilt by itself.", "المسقط بتاعك فيه تعديلاتك (حيطان أو أبواب أو رسمة متتبّعة)، فمش بيتعاد ترتيبه لوحده."],
  rebuild: ["Rebuild a tidy plan from these rooms", "اعمل مسقط مرتب من الغرف دي"],
  rebuildQ: ["Rebuild a tidy plan?", "نعمل مسقط مرتب؟"],
  rebuildD: ["Rooms are laid out again neatly for your counts. They keep their names, furniture, finishes and saved options; your own wall, door and window changes are replaced.", "الغرف هتترتب من جديد حسب الأعداد. هتحتفظ بأسمائها وعفشها وتشطيباتها وخياراتها المحفوظة؛ وتعديلاتك على الحيطان والأبواب والشبابيك هتتستبدل."],
  ownQ: ["Your floor plan has your own changes", "المسقط بتاعك فيه تعديلاتك"],
  ownAdd: ["Keep my walls and add the new room beside the plan (you place it on the next step), or rebuild a tidy plan with the new counts — rooms keep their furniture and finishes.", "سيب حيطاني وضيف الغرفة الجديدة جنب المسقط (وتحطها مكانها في الخطوة الجاية)، أو اعمل مسقط مرتب بالأعداد الجديدة — والغرف بتحتفظ بعفشها وتشطيباتها."],
  ownRemove: ["Keep my walls and let the removed room's space join the room next to it, or rebuild a tidy plan with the new counts.", "سيب حيطاني وخلي مساحة الغرفة المشالة تنضم للغرفة اللي جنبها، أو اعمل مسقط مرتب بالأعداد الجديدة."],
  ownFloors: ["A different number of floors needs a new tidy plan. Rooms keep their names, furniture and finishes; your own wall changes are replaced.", "تغيير عدد الأدوار محتاج مسقط مرتب جديد. الغرف بتحتفظ بأسمائها وعفشها وتشطيباتها؛ وتعديلاتك على الحيطان هتتستبدل."],
  keepWalls: ["Keep my walls", "سيب حيطاني"], rebuildBtn: ["Rebuild tidy plan", "اعمل مسقط مرتب"],
  freshQ: ["Start fresh as a {t}?", "نبدأ من جديد كـ {t}؟"],
  freshD: ["Your rooms, floor plan, furniture, finishes and saved views are replaced by a new {t} with its usual rooms. Your answers, budget and checklist stay.", "الغرف والمسقط والعفش والتشطيبات والعروض المحفوظة هتتستبدل بـ{t} جديد بغرفه المعتادة. إجاباتك وميزانيتك وقائمة المهام هتفضل."],
  fresh: ["Start fresh", "ابدأ من جديد"],
  started: ["New {t}: {n} — it's on the floor plan.", "{t} جديد: {n} — موجود على المسقط."],
  changed: ["Floor plan updated: {n}.", "المسقط اتحدّث: {n}."],
  removedN: ["Removed {r}.", "اتشالت {r}."], undo: ["Undo", "تراجع"],
  swapped: ["Swapped {a} and {b}.", "اتبدّلت {a} و{b}."], pickSame: ["Pick a room on the same floor.", "اختار غرفة في نفس الدور."],
  noRooms: ["No rooms yet — pick a home type above, read a drawing or draw on the floor plan.", "لسه مفيش غرف — اختار نوع الوحدة فوق، أو ارفع رسمة، أو ارسم على المسقط."],
  yourPlan: ["Your floor plan", "المسقط بتاعك"],
  bedrooms: ["Bedrooms", "غرف النوم"], bathrooms: ["Bathrooms", "الحمامات"], levels: ["Floors", "الأدوار"], balconies: ["Balconies", "البلكونات"],
  garden: ["Garden", "حديقة"], roof: ["Roof terrace", "روف"], stairs: ["Internal stairs", "سلم داخلي"], elevator: ["Private elevator", "مصعد خاص"],
  maid: ["Maid's room", "غرفة خدمة"], laundry: ["Laundry", "غرفة غسيل"], dressing: ["Dressing room", "غرفة ملابس"],
  onlyMulti: ["Stairs and an elevator appear for homes with more than one floor or a roof.", "السلم والمصعد بيظهروا للوحدات اللي فيها أكتر من دور أو روف."],
  blank: ["Start from a blank page", "ابدأ من صفحة فاضية"],
  replaceQ: ["Replace your current home?", "استبدال وحدتك الحالية؟"], replaceD: ["Your rooms, plan, saved options and views are replaced. Your answers and checklist stay.", "الغرف والمسقط والخيارات المحفوظة هتتستبدل. إجاباتك وقائمة المهام هتفضل."],
  replace: ["Replace", "استبدال"], cancel: ["Cancel", "إلغاء"],
  how: ["How do you want to work?", "عايز تشتغل إزاي؟"], howSub: ["You can switch any time from the studio header.", "تقدر تغيّر في أي وقت من أعلى الاستوديو."],
  simple: ["Simple", "بسيط"], simpleD: ["Guided steps, pictures and a quick price. Best for homeowners.", "خطوات واضحة وصور وسعر سريع. الأنسب لأصحاب الشقق."],
  expert: ["Expert / engineer", "خبير / مهندس"], expertD: ["Full wall editing, building changes, detailed quantities, materials vs labour and editable constants.", "تعديل كامل للحوائط وتعديلات المباني وكميات تفصيلية وفصل الخامات عن المصنعيات وثوابت قابلة للتعديل."],
  budget: ["Your budget (optional)", "ميزانيتك (اختياري)"], budgetSub: ["Roughly how much do you plan to spend? We compare the estimate with it.", "ناوي تصرف كام تقريبًا؟ هنقارن المقايسة بيها."],
  egp: ["EGP", "جنيه"], next: ["Continue to the floor plan", "كمّل على المسقط"],
  yours: ["Your project", "مشروعك"], ownLayout: ["Your own layout", "تخطيطك الخاص"],
  dimsQ: ["Confirm the room sizes", "أكّد مقاسات الغرفة"],
  dimsD: ["Check these against your drawing or a tape measure before they are used for the plan, 3D view, quantities and budget.", "راجعها مع الرسم أو شريط القياس قبل استخدامها في المسقط والعرض ثلاثي الأبعاد والكميات والميزانية."],
  dimsYes: ["Sizes are correct", "المقاسات صحيحة"], dimsNo: ["Don't apply", "لا تطبّق"],
  dimsW: ["width", "العرض"], dimsL: ["length", "الطول"], dimsH: ["height", "الارتفاع"],
  applyTo: ["Apply to room", "طبّق على غرفة"], measured: ["Size applied to {r}.", "تم تطبيق المقاس على {r}."], noFit: ["Couldn't resize that room — adjust its walls on the plan.", "مقدرناش نغيّر مقاس الغرفة — عدّل حوائطها على المسقط."],
} satisfies Record<string, Bi>;

// Arabic counts change form with the number (1, 2, 3–10, 11+).
const COUNTS = {
  spaces: { en: ["space", "spaces"], ar: ["مساحة واحدة", "مساحتين", "مساحات", "مساحة"] },
  floors: { en: ["floor", "floors"], ar: ["دور واحد", "دورين", "أدوار", "دور"] },
} as const;
function countText(lang: "en" | "ar", n: number, k: keyof typeof COUNTS) {
  const c = COUNTS[k];
  if (lang === "en") return `${n} ${n === 1 ? c.en[0] : c.en[1]}`;
  return n === 1 ? c.ar[0] : n === 2 ? c.ar[1] : `${n} ${n <= 10 ? c.ar[2] : c.ar[3]}`;
}

/** Rooms of one floor in reading order (back to front, then left to right). */
const byPlace = (a: Room, b: Room) => (Math.abs((a.origin?.z ?? 0) - (b.origin?.z ?? 0)) > 0.6 ? (a.origin?.z ?? 0) - (b.origin?.z ?? 0) : (a.origin?.x ?? 0) - (b.origin?.x ?? 0));
const sameCounts = (a: UnitDefaults, b: UnitDefaults) => (Object.keys(a) as (keyof UnitDefaults)[]).every((k) => a[k] === b[k]);

const ICON: Record<UnitType, LucideIcon> = { apartment: Building2, duplex: Layers, penthouse: Building, villa: House, twin: Columns2, town: Rows3, ivilla: LayoutTemplate };

/** Step 1: start from an upload, a home type (sample plan) or a blank page; pick simple or expert mode and a budget. */
export function ProjectStart({ onNext }: { onNext: () => void }) {
  const lang = useLang();
  const tx = (k: keyof typeof T, v?: Record<string, string | number>) => pick(lang, T[k]).replace(/\{(\w+)\}/g, (_, x: string) => String(v?.[x] ?? ""));
  const confirm = useConfirm();
  const rooms = useNook((s) => s.rooms);
  const plans = useNook((s) => s.plans);
  const unitType = useNook((s) => s.unitType) as UnitType | undefined;
  const mode = useNook((s) => s.mode ?? "simple");
  const answers = useNook((s) => s.answers);
  const update = useNook((s) => s.update);
  const overrides = useMarket((s) => s.settings.unitDefaults);
  const defaultsFor = (t: UnitType): UnitDefaults => ({ ...UNIT_DEFAULTS[t], ...(overrides[t] ?? {}) });
  const views = useNook((s) => s.views);
  const [picked, setPicked] = useState<string | null>(null);
  const [measure, setMeasure] = useState<null | "photo" | "video">(null);
  const [reader, setReader] = useState<PlanSource | null>(null);
  const [own, setOwn] = useState<null | { counts: UnitDefaults; floors: boolean; adding: boolean }>(null);
  const [pickedTarget, setTarget] = useState(rooms[0]?.id ?? "");
  // The chosen room, or the first one when the home was replaced since.
  const target = rooms.some((r) => r.id === pickedTarget) ? pickedTarget : rooms[0]?.id ?? "";
  const [budget, setBudget] = useState(answers?.budget ? String(answers.budget) : "");
  const traceRef = useRef<HTMLInputElement>(null);

  // Everything below reads the home as it is: one set of rooms, one floor plan.
  const type = isUnitType(unitType) ? unitType : undefined;
  const typeName = (t: UnitType | undefined) => (t ? pick(lang, UNIT_TYPES.find((u) => u.id === t)!.label) : tx("ownLayout"));
  const counts = useMemo(() => countsOf(rooms, type), [rooms, type]);
  const tidy = useMemo(() => isTidy(type, rooms, plans, lang), [type, rooms, plans, lang]);
  const arrangement = useMemo(() => arrangementOf(rooms), [rooms]);
  const multi = counts.levels > 1 || counts.roof;
  const byLevel = [...new Set(rooms.map(levelOfRoom))].sort((a, b) => a - b);
  const totalArea = rooms.reduce((s, r) => s + r.width * r.length, 0);
  const floors = byLevel.length;
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? "";
  // What each type card would start: the rooms of its tidy plan (with the corridor and halls the plan adds).
  const overridesKey = JSON.stringify(overrides);
  const typeHomes = useMemo(() => {
    const ov = JSON.parse(overridesKey) as Record<string, Partial<UnitDefaults>>;
    return Object.fromEntries(UNIT_TYPES.map((u) => [u.id, tidyHome(u.id, effective({ ...UNIT_DEFAULTS[u.id], ...(ov[u.id] ?? {}) }), lang, [], {}, { geometryOnly: true }).rooms])) as Record<UnitType, Room[]>;
  }, [overridesKey, lang]);

  /** Apply a new version of the home, with an Undo in the note. */
  const apply = (next: Home, extra: Partial<NookData>, note: string) => {
    const s0 = useNook.getState();
    const before = { rooms: s0.rooms, plans: s0.plans, unitType: s0.unitType, views: s0.views, activeView: s0.activeView };
    update((d) => ({ ...d, rooms: next.rooms, plans: next.plans, started: true, ...extra }));
    setPicked(null);
    // One note at a time, so "Undo" always means the last change.
    toast.success(note, { id: "home-change", action: { label: tx("undo"), onClick: () => update((d) => ({ ...d, ...before })) } });
  };
  const summary = (list: Room[]) => `${breakdown(list)} · ${countText(lang, list.length, "spaces")}`;
  /** Choosing a home type starts fresh with its usual rooms (asks first when there is work to lose). */
  const startFresh = async (t: UnitType) => {
    const work = !tidy || rooms.some((r) => r.finish || r.options?.length) || !!views?.length;
    if (rooms.length && work && !(await confirm({ title: tx("freshQ", { t: typeName(t) }), description: tx("freshD", { t: typeName(t) }), confirmLabel: tx("fresh"), cancelLabel: tx("cancel"), destructive: true }))) return;
    const home = tidyHome(t, defaultsFor(t), lang);
    apply(home, { unitType: t, views: [], activeView: undefined }, tx("started", { t: typeName(t), n: summary(home.rooms) }));
  };
  /** New counts: a tidy plan is rebuilt; the owner's own plan asks how. */
  const setCounts = (next: UnitDefaults) => {
    if (sameCounts(next, counts)) return;
    if (tidy || !rooms.length) { rebuildWith(next); return; }
    const adding = (Object.keys(next) as (keyof UnitDefaults)[]).some((k) => Number(next[k]) > Number(counts[k]));
    setOwn({ counts: next, floors: next.levels !== counts.levels, adding });
  };
  const rebuildWith = (next: UnitDefaults) => {
    const t = type ?? "apartment";
    const home = tidyHome(t, next, lang, rooms, plans ?? {}, { arrange: arrangement });
    apply(home, { unitType: t }, tx("changed", { n: summary(home.rooms) }));
  };
  const keepWalls = (next: UnitDefaults) => {
    const res = adjustOnPlan(rooms, plans ?? {}, next, lang);
    const gone = res.removed.map((r) => r.name).join(", ");
    apply(res, {}, gone ? `${tx("removedN", { r: gone })} ${tx("changed", { n: summary(res.rooms) })}` : tx("changed", { n: summary(res.rooms) }));
  };
  const rebuildTidy = async () => {
    if (!(await confirm({ title: tx("rebuildQ"), description: tx("rebuildD"), confirmLabel: tx("rebuildBtn"), cancelLabel: tx("cancel") }))) return;
    rebuildWith(counts);
  };
  /** Swap two rooms: in the arrangement (tidy plan, rebuilt) or in place on the owner's plan. */
  const swap = (a: string, b: string) => {
    const A = rooms.find((r) => r.id === a), B = rooms.find((r) => r.id === b);
    if (!A || !B) return;
    if (levelOfRoom(A) !== levelOfRoom(B)) { toast.info(tx("pickSame")); setPicked(b); return; }
    if (tidy && type) {
      if (!isArrangeable(A) || !isArrangeable(B)) { setPicked(b); return; }
      const arr: Arrangement = structuredClone(arrangement);
      const z = arr[String(levelOfRoom(A))];
      if (!z) return;
      const at = (id: string) => (["front", "back"] as const).map((side) => ({ side, i: z[side].indexOf(id) })).find((x) => x.i >= 0);
      const p = at(a), q = at(b);
      if (!p || !q) return;
      z[p.side][p.i] = b;
      z[q.side][q.i] = a;
      apply(tidyHome(type, counts, lang, rooms, plans ?? {}, { arrange: arr }), {}, tx("swapped", { a: A.name, b: B.name }));
      return;
    }
    const res = swapOnPlan(rooms, plans ?? {}, a, b, lang);
    if (res) apply(res, {}, tx("swapped", { a: A.name, b: B.name }));
  };
  const tapRoom = (id: string) => {
    if (!picked || picked === id) { setPicked(picked === id ? null : id); return; }
    swap(picked, id);
  };
  /** Arrows on a tidy plan: move the picked room along its side or to the other side. */
  const movePicked = (how: "left" | "right" | "other") => {
    if (!picked || !type) return;
    const arr: Arrangement = structuredClone(arrangement);
    for (const z of Object.values(arr)) for (const side of ["front", "back"] as const) {
      const i = z[side].indexOf(picked);
      if (i < 0) continue;
      if (how === "other") { z[side].splice(i, 1); z[side === "front" ? "back" : "front"].push(picked); }
      else { const j = how === "left" ? i - 1 : i + 1; if (j < 0 || j >= z[side].length) return; [z[side][i], z[side][j]] = [z[side][j], z[side][i]]; }
      const name = nameOf(picked);
      apply(tidyHome(type, counts, lang, rooms, plans ?? {}, { arrange: arr }), {}, tx("changed", { n: name }));
      setPicked(picked);
      return;
    }
  };
  const ask = async () => !rooms.length || confirm({ title: tx("replaceQ"), description: tx("replaceD"), confirmLabel: tx("replace"), cancelLabel: tx("cancel"), destructive: true });
  const blank = async () => {
    if (!(await ask())) return;
    update((d) => ({ ...d, rooms: [], plans: { "0": { ...EMPTY_PLAN } }, views: [], activeView: undefined, started: true }));
    onNext();
  };
  const onTrace = async (f: File | undefined) => {
    if (traceRef.current) traceRef.current.value = "";
    if (!f || !f.type.startsWith("image/")) { toast.error(pick(lang, ["Please choose an image (photo or scan of the plan).", "اختار صورة (صورة أو سكان للمخطط)."])); return; }
    const img = await shrinkImage(f);
    if (!img) { toast.error(pick(lang, ["Couldn't read that image.", "مقدرناش نقرأ الصورة دي."])); return; }
    setReader({ src: img.src, w: img.w, h: img.h });
  };
  /** Fall back to tracing the drawing by hand on the plan step. */
  const traceByHand = async () => {
    const img = reader;
    setReader(null);
    if (!img || !(await ask())) return;
    update((d) => ({ ...d, rooms: [], plans: { "0": { ...EMPTY_PLAN, trace: { src: img.src, x: 0, z: 0, mpp: 12 / img.w, opacity: 0.55, pw: img.w, ph: img.h } } }, views: [], activeView: undefined, started: true }));
    toast.success(pick(lang, ["Drawing added under the grid. Calibrate one known length, then trace the walls.", "الرسمة اتحطت تحت الشبكة. اضبط طول واحد معروف وبعدين ارسم الحوائط عليها."]));
    onNext();
  };
  const fromDrawing = async (res: { rooms: Room[]; plans: Plans }) => {
    setReader(null);
    if (!(await ask())) return;
    update((d) => ({ ...d, rooms: res.rooms, plans: res.plans, unitType: undefined, views: [], activeView: undefined, started: true }));
    toast.success(pick(lang, [`${res.rooms.length} rooms added from your drawing — check them on the plan.`, `اتضاف ${res.rooms.length} غرف من الرسمة — راجعها على المسقط.`]));
    onNext();
  };
  /** Sizes read from a photo or video are confirmed with the owner before they change the plan. */
  const applyMeasured = async (f: "width" | "length" | "height", m: number) => {
    const room = rooms.find((x) => x.id === target);
    if (!room) return;
    const next = { width: room.width, length: room.length, height: room.height, [f]: m };
    const unit = pick(lang, ["m", "م"]);
    const ok = await confirm({
      title: tx("dimsQ"),
      description: `${room.name}: ${tx("dimsW")} ${next.width.toFixed(2)} × ${tx("dimsL")} ${next.length.toFixed(2)} × ${tx("dimsH")} ${next.height.toFixed(2)} ${unit}. ${tx("dimsD")}`,
      confirmLabel: tx("dimsYes"), cancelLabel: tx("dimsNo"),
    });
    if (!ok) return;
    if (f === "height") { update((d) => ({ ...d, rooms: d.rooms.map((x) => (x.id === room.id ? { ...x, height: m } : x)) })); toast.success(tx("measured", { r: room.name })); return; }
    const res = resizeRoomOnPlan(rooms, plans ?? {}, room.id, f === "width" ? m : room.width, f === "length" ? m : room.length, lang);
    if (!res) { toast.error(tx("noFit")); return; }
    update((d) => ({ ...d, rooms: res.rooms, plans: res.plans }));
    toast.success(tx("measured", { r: room.name }));
  };
  const saveBudget = (v: string) => {
    setBudget(v);
    const n = Number(v.replace(/[^\d.]/g, ""));
    update((d) => ({ ...d, answers: { ...(d.answers ?? DEFAULT_ANSWERS), budget: n > 0 ? Math.round(n) : undefined } }));
  };
  const breakdown = (list: Pick<Room, "type">[]) => {
    const b = roomBreakdown(list);
    const part = (n: number, one: Bi, many: Bi) => (n ? `${n > 1 ? `${n} ` : ""}${pick(lang, n > 1 ? many : one)}` : "");
    return [part(b.bedrooms, ["bedroom", "غرفة نوم"], ["bedrooms", "غرف نوم"]), part(b.reception, ["reception", "ريسبشن"], ["receptions", "ريسبشن"]), part(b.dining, ["dining", "سفرة"], ["dining", "سفرة"]), part(b.kitchen, ["kitchen", "مطبخ"], ["kitchens", "مطابخ"]), part(b.bathrooms, ["bathroom", "حمام"], ["bathrooms", "حمامات"])].filter(Boolean).join(" + ");
  };
  const num = (k: "bedrooms" | "bathrooms" | "levels" | "balconies", min: number, max: number) => (
    <label className="block text-sm">
      <span className="text-muted-foreground">{tx(k)}</span>
      <select className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={counts[k]} onChange={(e) => setCounts({ ...counts, [k]: Number(e.target.value) })}>
        {Array.from({ length: max - min + 1 }, (_, i) => i + min).map((v) => <option key={v} value={v}>{v}</option>)}
      </select>
    </label>
  );
  const section = (title: string, sub: string, children: ReactNode, icon?: LucideIcon) => {
    const Icon = icon;
    return (
      <section className="space-y-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl">{Icon && <Icon className="size-5 text-primary" aria-hidden="true" />}{title}</h2>
          <p className="text-sm text-muted-foreground">{sub}</p>
        </div>
        {children}
      </section>
    );
  };

  return (
    <div className="space-y-8">
      {rooms.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-primary/5 p-4">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">{tx("yours")}</p>
            <p className="font-display text-lg">{typeName(type)} · {countText(lang, rooms.length, "spaces")} · {countText(lang, floors, "floors")} · {totalArea.toFixed(0)} {pick(lang, ["m²", "م²"])}</p>
            <p className="text-sm text-muted-foreground">{breakdown(rooms)}</p>
          </div>
          <Button onClick={onNext}>{tx("next")} <ArrowRight className="size-4 rtl:rotate-180" /></Button>
        </div>
      )}

      {section(tx("kind"), tx("kindSub"), (
        <div className="space-y-4">
          <div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {UNIT_TYPES.map((u) => {
                const Icon = ICON[u.id];
                const list = typeHomes[u.id];
                return (
                  <button key={u.id} type="button" aria-pressed={type === u.id} onClick={() => { if (type !== u.id || !rooms.length) void startFresh(u.id); }}
                    className={cn("flex flex-col rounded-xl border p-3 text-start transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", type === u.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted")}>
                    <span className="flex items-center gap-1.5 font-medium"><Icon className="size-4 text-primary" aria-hidden="true" /> {pick(lang, u.label)}{type === u.id && <Check className="ms-auto size-4 text-primary" aria-hidden="true" />}</span>
                    <span className="mt-1 text-xs leading-snug text-muted-foreground">{pick(lang, u.hint)}</span>
                    <span className="mt-2 text-xs font-medium">{breakdown(list)}</span>
                    <span className="text-[11px] text-muted-foreground">{countText(lang, list.length, "spaces")} · {countText(lang, new Set(list.map(levelOfRoom)).size, "floors")}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{tx("typeHint")}</p>
          </div>

          {/* The counts of the home as it is; changing one changes the plan. */}
          <div className="space-y-3 rounded-xl border bg-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium">{tx("counts")}</h3>
              <span className="text-xs text-muted-foreground">{typeName(type)} · {rooms.length ? summary(rooms) : "—"}</span>
              {type && (!tidy || !sameCounts(counts, effective(defaultsFor(type)))) && rooms.length > 0 && (
                <Button size="sm" variant="ghost" className="ms-auto h-8 text-xs" onClick={() => void startFresh(type)}><RotateCcw className="size-3.5" /> {tx("resetType", { t: typeName(type) })}</Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {num("bedrooms", 0, 8)}{num("bathrooms", 1, 8)}{num("levels", 1, 3)}{num("balconies", 0, 4)}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx("counts")}>
              {(["garden", "roof", ...(multi ? ["stairs", "elevator"] as const : []), "maid", "laundry", "dressing"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={counts[k]} onClick={() => setCounts({ ...counts, [k]: !counts[k] })}
                  className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", counts[k] ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted")}>
                  {counts[k] && <Check className="size-3.5" aria-hidden="true" />} {tx(k)}
                </button>
              ))}
            </div>
            {!multi && <p className="text-xs text-muted-foreground">{tx("onlyMulti")}</p>}
          </div>

          {/* Arrange: the rooms of the plan itself, here as chips and on the drawing */}
          <div className="grid gap-3 rounded-xl border bg-card p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-3">
              <div>
                <h3 className="font-medium">{tx("arrange")}</h3>
                <p className="text-xs text-muted-foreground">{tidy ? tx("arrangeTidy") : tx("arrangeOwn")}</p>
              </div>
              {!rooms.length && <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">{tx("noRooms")}</p>}
              {byLevel.map((L) => {
                const here = rooms.filter((r) => levelOfRoom(r) === L);
                const z = arrangement[String(L)];
                const chip = (r: Room, fixed = false) => (
                  <button key={r.id} type="button" aria-pressed={picked === r.id} disabled={fixed} onClick={() => tapRoom(r.id)}
                    className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-default disabled:opacity-75",
                      picked === r.id ? "border-primary bg-primary text-primary-foreground" : picked && !fixed ? "border-primary/40 bg-primary/5 hover:bg-primary/10" : "bg-background hover:bg-muted disabled:hover:bg-background")}>
                    <span className="size-2.5 rounded-sm" style={{ background: ROOM_TONE[r.type] }} aria-hidden="true" /> <span dir="auto">{r.name}</span>
                  </button>
                );
                return (
                  <div key={L} className="space-y-1.5" dir="ltr">
                    {byLevel.length > 1 && <p className="text-xs font-semibold text-muted-foreground" dir="auto">{floorName(L, rooms, lang)}</p>}
                    {tidy && z ? (
                      <>
                        {(["back", "front"] as const).map((side) => (
                          <div key={side} className="space-y-1">
                            <p className="text-[11px] tracking-wide text-muted-foreground uppercase" dir="auto">{tx(side)}</p>
                            <div className="flex min-h-10 flex-wrap gap-1.5 rounded-lg border border-dashed p-1.5" role="group" aria-label={`${tx(side)}${byLevel.length > 1 ? ` · ${floorName(L, rooms, lang)}` : ""}`}>
                              {z[side].map((id) => here.find((r) => r.id === id)).filter((r): r is Room => !!r).map((r) => chip(r))}
                            </div>
                            {side === "back" && <div className="rounded bg-muted px-2 py-0.5 text-center text-[11px] text-muted-foreground" dir="auto">{tx("corridorBar")}</div>}
                          </div>
                        ))}
                        {here.some((r) => !isArrangeable(r)) && (
                          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={tx("fixedPlaces")}>
                            <span className="text-[11px] tracking-wide text-muted-foreground uppercase" dir="auto">{tx("fixedPlaces")}:</span>
                            {here.filter((r) => !isArrangeable(r)).map((r) => chip(r, true))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 rounded-lg border border-dashed p-1.5" role="group" aria-label={floorName(L, rooms, lang)}>
                        {[...here].sort(byPlace).map((r) => chip(r))}
                      </div>
                    )}
                  </div>
                );
              })}
              {picked && tidy && rooms.some((r) => r.id === picked && isArrangeable(r)) && (
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => movePicked("left")}><ArrowLeft className="size-4" /> {tx("left")}</Button>
                  <Button size="sm" variant="outline" onClick={() => movePicked("right")}>{tx("right")} <ArrowRight className="size-4" /></Button>
                  <Button size="sm" variant="outline" onClick={() => movePicked("other")}><ArrowUpDown className="size-4" /> {tx("other")}</Button>
                </div>
              )}
            </div>
            <figure className="min-w-0 space-y-1">
              <div className="grid gap-2">
                {byLevel.map((lv) => plans?.[String(lv)]?.nodes.length ? (
                  <div key={lv} className="rounded-lg border bg-white p-1">
                    {byLevel.length > 1 && <p className="px-1 text-[11px] font-medium text-neutral-600">{floorName(lv, rooms, lang)}</p>}
                    <PlanSvg plan={plans[String(lv)]} rooms={rooms.filter((r) => levelOfRoom(r) === lv)} className="h-72 w-full sm:h-80" label={`${tx("yourPlan")} · ${floorName(lv, rooms, lang)}`} unit={pick(lang, ["m²", "م²"])} picked={picked} onRoom={tapRoom} textScale={1.7} />
                  </div>
                ) : null)}
              </div>
              <figcaption className={cn("text-xs", tidy ? "text-primary" : "text-muted-foreground")}>{tidy ? tx("tidyNote") : rooms.length ? tx("ownNote") : ""}</figcaption>
              {!tidy && rooms.length > 0 && <Button size="sm" variant="outline" onClick={() => void rebuildTidy()}><Wand2 className="size-4" /> {tx("rebuild")}</Button>}
            </figure>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { update((d) => ({ ...d, started: true })); onNext(); }}>{tx("next")} <ArrowRight className="size-4 rtl:rotate-180" /></Button>
            <Button variant="outline" onClick={() => void blank()}><SquareDashed className="size-4" /> {tx("blank")}</Button>
            <SampleHomes onLoaded={onNext} />
          </div>

          {/* The owner's own plan: how should new counts be applied? */}
          <AlertDialog open={!!own} onOpenChange={(v) => { if (!v) setOwn(null); }}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{tx("ownQ")}</AlertDialogTitle>
                <AlertDialogDescription>{own?.floors ? tx("ownFloors") : own?.adding ? tx("ownAdd") : tx("ownRemove")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2">
                <AlertDialogCancel>{tx("cancel")}</AlertDialogCancel>
                {own && !own.floors && <Button variant="outline" onClick={() => { const c = own.counts; setOwn(null); keepWalls(c); }}>{tx("keepWalls")}</Button>}
                <Button onClick={() => { const c = own?.counts; setOwn(null); if (c) rebuildWith(c); }}><Wand2 className="size-4" /> {tx("rebuildBtn")}</Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ), LayoutTemplate)}

      {section(tx("have"), tx("haveSub"), (
        <div className="grid gap-3 sm:grid-cols-3">
          <input ref={traceRef} type="file" accept="image/*" className="sr-only" onChange={(e) => void onTrace(e.target.files?.[0])} />
          {([["plan", FileImage, () => traceRef.current?.click()], ["photo", Camera, () => setMeasure("photo")], ["video", Film, () => setMeasure("video")]] as const).map(([k, Icon, go]) => (
            <button key={k} type="button" onClick={go} className="group flex flex-col items-start gap-2 rounded-2xl border-2 border-dashed p-4 text-start transition-colors hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
              <span className="font-medium">{tx(k)}</span>
              <span className="text-xs text-muted-foreground">{tx(`${k}D` as keyof typeof T)}</span>
            </button>
          ))}
        </div>
      ), FileImage)}

      {section(tx("how"), tx("howSub"), (
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={tx("how")}>
          {(["simple", "expert"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => update((d) => ({ ...d, mode: m }))}
              className={cn("rounded-2xl border p-4 text-start transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", mode === m ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted")}>
              <span className="flex items-center gap-2 font-medium">{m === "simple" ? <Sparkles className="size-4 text-primary" /> : <GraduationCap className="size-4 text-primary" />} {tx(m)}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{tx(`${m}D` as keyof typeof T)}</span>
            </button>
          ))}
        </div>
      ))}

      {section(tx("budget"), tx("budgetSub"), (
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Label htmlFor="start-budget" className="sr-only">{tx("budget")}</Label>
            <div className="flex items-center gap-2"><Input id="start-budget" inputMode="numeric" placeholder="750000" className="w-48 tabular-nums" value={budget} onChange={(e) => saveBudget(e.target.value)} /><span className="text-sm text-muted-foreground">{tx("egp")}</span></div>
          </div>
          <Button className="ms-auto" onClick={() => { update((d) => ({ ...d, started: true })); onNext(); }}>{tx("next")} <ArrowRight className="size-4 rtl:rotate-180" /></Button>
        </div>
      ))}

      <PlanReader source={reader} onCancel={() => setReader(null)} onTrace={() => void traceByHand()} onApply={(res) => void fromDrawing(res)} />
      <Dialog open={!!measure} onOpenChange={(v) => !v && setMeasure(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal">{measure === "video" ? tx("video") : tx("photo")}</DialogTitle>
            <DialogDescription>{measure === "video" ? tx("videoD") : tx("photoD")}</DialogDescription>
          </DialogHeader>
          {rooms.length > 0 && (
            <label className="block text-sm">
              <span className="text-muted-foreground">{tx("applyTo")}</span>
              <select className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={target} onChange={(e) => setTarget(e.target.value)}>
                {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          )}
          <Measurer onApply={(f, m) => void applyMeasured(f, m)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** A plan photo scaled down to at most 1600 px (JPEG data URL) so it fits in the saved project. */
async function shrinkImage(f: File): Promise<{ src: string; w: number; h: number } | null> {
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const off = new OffscreenCanvas(w, h);
    off.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
    const blob = await off.convertToBlob({ type: "image/jpeg", quality: 0.82 });
    const src = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("read")); r.readAsDataURL(blob); });
    return { src, w, h };
  } catch {
    return null;
  }
}
