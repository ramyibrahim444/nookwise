import { useMemo, useState } from "react";
import { ArrowRight, Box, Check, ChevronDown, Hammer, Layers, Plus, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlanEditor, type PlanStage as Stage } from "@/components/nook/plan-editor";
import { Home3D } from "@/components/nook/home-3d";
import { pick, type Bi } from "@/lib/nook-catalog";
import { useLang, useNook } from "@/lib/nook-store";
import { floorName, levelLabel, UNIT_TYPES } from "@/lib/nook-units";
import { goStep } from "@/lib/nook-ui";
import { levelOfRoom, roomBreakdown } from "@/lib/fp-rooms";
import { EMPTY_PLAN } from "@/lib/fp-model";
import { projectGeo } from "@/lib/fp-quantities";
import { cn } from "@/lib/utils";

const STAGES: { id: Stage; title: Bi; sub: Bi }[] = [
  { id: "outline", title: ["Outline & walls", "حدود الشقة والحوائط"], sub: ["Draw the whole home first: corner by corner, or sketch it and the lines straighten. Angled walls are fine — drag any corner.", "ارسم الشقة كلها الأول: ركن ركن، أو ارسمها بإيدك والخطوط تتعدل لوحدها. الحيطان المشطورة عادي — اسحب أي ركن."] },
  { id: "rooms", title: ["Rooms", "الغرف"], sub: ["Add rooms one by one and line them up; rooms that touch share a wall. Each type has its own colour.", "ضيف الغرف غرفة غرفة ورصّها جنب بعض؛ الغرف اللي بتلمس بعض بتشارك نفس الحيطة. كل نوع ليه لونه."] },
  { id: "openings", title: ["Doors, windows & columns", "الأبواب والشبابيك والأعمدة"], sub: ["Tap a wall to put a door or window, slide it into place and pick fixed or opening, sliding or hinged. Drop columns by their size.", "دوس على حيطة عشان تحط باب أو شباك، حرّكه لمكانه واختار ثابت ولا بيتفتح، جرار ولا مفصلي. وحط الأعمدة بمقاسها."] },
  { id: "changes", title: ["Building changes (optional)", "تعديلات المباني (اختياري)"], sub: ["Decide now which walls come down or go up — not two weeks after plastering. Columns and concrete walls stay.", "قرر دلوقتي أنهي حيطة هتتهد وأنهي هتتبني — مش بعد المحارة بأسبوعين. الأعمدة والحيطان الخرسانة مبتتهدش."] },
];

/** Step 2: the floor plan, stage by stage, with a live 3D preview. */
export function PlanStage({ onNext, onOpenRoom }: { onNext: () => void; onOpenRoom: (id: string) => void }) {
  const lang = useLang();
  const rooms = useNook((s) => s.rooms);
  const plans = useNook((s) => s.plans);
  const mode = useNook((s) => s.mode ?? "simple");
  const wall = useNook((s) => s.wall), floor = useNook((s) => s.floor), accent = useNook((s) => s.accent);
  const answers = useNook((s) => s.answers);
  const update = useNook((s) => s.update);
  const unitType = useNook((s) => s.unitType);
  const expert = mode === "expert";
  const typeLabel = UNIT_TYPES.find((u) => u.id === unitType)?.label;
  const counts = roomBreakdown(rooms);
  const levels = useMemo(() => [...new Set([...rooms.map(levelOfRoom), ...Object.keys(plans ?? {}).map(Number)])].sort((a, b) => a - b), [rooms, plans]);
  const [level, setLevel] = useState(levels[0] ?? 0);
  const [stage, setStage] = useState<Stage>(() => (Object.values(plans ?? {}).some((p) => p.nodes.length) ? "rooms" : "outline"));
  const [preview, setPreview] = useState(false);
  const [phase, setPhase] = useState<"after" | "before">("after");
  const lv = levels.includes(level) ? level : levels[0] ?? 0;
  const shown = STAGES.filter((s) => s.id !== "changes" || expert);
  const i = shown.findIndex((s) => s.id === stage);
  const cur = STAGES.find((s) => s.id === stage)!;
  const geo = useMemo(() => projectGeo(rooms, plans), [rooms, plans]);
  const changes = geo.changes.filter((c) => c.level === lv);
  const addFloor = () => {
    const n = Math.min(3, Math.max(...levels, -1) + 1);
    if (levels.includes(n)) return;
    update((d) => ({ ...d, plans: { ...(d.plans ?? {}), [String(n)]: { ...EMPTY_PLAN } } }));
    setLevel(n);
    setStage("outline");
  };
  const tileHeight = answers ? (answers.bathWalls === "full" ? null : answers.bathTileH ?? 1.2) : null;
  const show3d = preview || stage === "changes";

  return (
    <div className="space-y-4">
      {/* The same home as step 1: its type and counts, one tap away. */}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted/50 px-3 py-2 text-sm">
        <span className="font-medium">{typeLabel ? pick(lang, typeLabel) : pick(lang, ["Your own layout", "تخطيطك الخاص"])}</span>
        <span className="text-muted-foreground tabular-nums">
          {pick(lang, ["Bedrooms", "غرف النوم"])}: {counts.bedrooms} · {pick(lang, ["Bathrooms", "الحمامات"])}: {counts.bathrooms} · {pick(lang, ["Spaces", "المساحات"])}: {rooms.length}
        </span>
        <button type="button" className="font-medium text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" onClick={() => goStep("start")}>
          {pick(lang, ["Change the type, room counts or arrangement", "غيّر النوع أو عدد الغرف أو ترتيبها"])}
        </button>
      </p>
      {/* Floors */}
      <div className="flex flex-wrap items-center gap-2">
        {(levels.length > 1 || expert) && (
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border bg-background p-1" role="tablist" aria-label={pick(lang, ["Floors", "الأدوار"])}>
            <Layers className="ms-1.5 size-4 text-muted-foreground" aria-hidden="true" />
            {levels.map((L) => (
              <button key={L} type="button" role="tab" aria-selected={lv === L} onClick={() => setLevel(L)} className={cn("rounded-full px-3 py-1 text-sm", lv === L ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>{floorName(L, rooms, lang)}</button>
            ))}
            {expert && levels.length < 4 && <button type="button" onClick={addFloor} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm text-primary hover:bg-primary/10"><Plus className="size-3.5" /> {pick(lang, ["Add floor", "أضف دور"])} ({levelLabel(Math.min(3, Math.max(...levels, -1) + 1), lang)})</button>}
          </div>
        )}
      </div>
      {/* Plan stages */}
      <ol className="grid gap-2 sm:grid-cols-4" aria-label={pick(lang, ["Plan stages", "مراحل المسقط"])}>
        {shown.map((s, k) => (
          <li key={s.id}>
            <button type="button" aria-current={stage === s.id ? "step" : undefined} onClick={() => setStage(s.id)}
              className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-start text-sm transition-colors", stage === s.id ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted")}>
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs tabular-nums", k < i ? "bg-primary text-primary-foreground" : stage === s.id ? "border-2 border-primary text-primary" : "border text-muted-foreground")}>{k < i ? <Check className="size-3.5" /> : k + 1}</span>
              <span className="min-w-0 truncate">{pick(lang, s.title)}</span>
            </button>
          </li>
        ))}
      </ol>
      {!expert && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Hammer className="size-3.5" aria-hidden="true" /> {pick(lang, ["Planning to knock down or build walls? Building changes are in Expert mode.", "ناوي تهد أو تبني حيطان؟ تعديلات المباني موجودة في وضع الخبير."])}
          <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => { update((d) => ({ ...d, mode: "expert" })); setStage("changes"); }}>{pick(lang, ["Switch to Expert", "التحويل لوضع الخبير"])}</button>
        </p>
      )}

      <PlanEditor
        key={lv}
        level={lv}
        stage={stage}
        onOpenRoom={onOpenRoom}
        header={(
          <div>
            <h2 className="font-display text-2xl">{pick(lang, cur.title)}</h2>
            <p className="text-sm text-muted-foreground">{pick(lang, cur.sub)}</p>
          </div>
        )}
      />

      {stage === "changes" && (
        <div className="grid gap-3 rounded-xl border bg-card p-3 text-sm sm:grid-cols-4">
          <div><p className="text-xs text-muted-foreground">{pick(lang, ["Walls to demolish", "حيطان هتتهد"])}</p><p className="font-display text-xl tabular-nums">{changes.filter((c) => c.state === "demolish").reduce((s, c) => s + c.area, 0).toFixed(1)} {pick(lang, ["m²", "م²"])}</p></div>
          <div><p className="text-xs text-muted-foreground">{pick(lang, ["New brickwork", "مباني جديدة"])}</p><p className="font-display text-xl tabular-nums">{changes.filter((c) => c.state === "new").reduce((s, c) => s + c.area, 0).toFixed(1)} {pick(lang, ["m²", "م²"])}</p></div>
          <div><p className="text-xs text-muted-foreground">{pick(lang, ["New openings cut", "فتحات جديدة"])}</p><p className="font-display text-xl tabular-nums">{geo.totals.cutOpenings}</p></div>
          <p className="text-xs text-muted-foreground sm:col-span-1">{pick(lang, ["These quantities go into the estimate under “Demolition & new brickwork”.", "الكميات دي بتدخل المقايسة تحت بند «الهدم والمباني الجديدة»."])}</p>
        </div>
      )}

      {/* Live 3D */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {stage !== "changes" && (
            <Button size="sm" variant="outline" aria-expanded={preview} onClick={() => setPreview((v) => !v)}><Box className="size-4" /> {pick(lang, ["See it in 3D", "شوفها ثلاثي الأبعاد"])} <ChevronDown className={cn("size-4 transition-transform", preview && "rotate-180")} /></Button>
          )}
          {stage === "changes" && (
            <div className="inline-flex rounded-full border bg-background p-0.5" role="group" aria-label={pick(lang, ["Before or after the changes", "قبل أو بعد التعديلات"])}>
              {(["before", "after"] as const).map((p) => <button key={p} type="button" aria-pressed={phase === p} onClick={() => setPhase(p)} className={cn("rounded-full px-3 py-1 text-xs", phase === p ? "bg-foreground text-background" : "hover:bg-muted")}>{pick(lang, p === "before" ? ["Before", "قبل"] : ["After", "بعد"])}</button>)}
            </div>
          )}
        </div>
        {show3d && plans?.[String(lv)]?.nodes.length ? (
          <Home3D rooms={rooms} plans={plans} level={lv} wall={wall} floor={floor} accent={accent} floorStyle={answers?.dryFloor} tileHeight={tileHeight} phase={stage === "changes" ? phase : "after"} changes={stage === "changes"} onOpenRoom={onOpenRoom} />
        ) : null}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        {stage === "changes" && <Button variant="ghost" onClick={onNext}><SkipForward className="size-4" /> {pick(lang, ["Skip — no building changes", "تخطي — مفيش تعديلات"])}</Button>}
        {i < shown.length - 1
          ? <Button onClick={() => setStage(shown[i + 1].id)}>{pick(lang, ["Done — next:", "تمام — التالي:"])} {pick(lang, shown[i + 1].title)} <ArrowRight className="size-4 rtl:rotate-180" /></Button>
          : <Button onClick={onNext}>{pick(lang, ["Done — see it in 3D", "تمام — شوفها ثلاثي الأبعاد"])} <ArrowRight className="size-4 rtl:rotate-180" /></Button>}
      </div>
    </div>
  );
}
