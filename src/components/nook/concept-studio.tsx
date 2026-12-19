import { useEffect, useState, type FormEvent } from "react";
import { askAssistant } from "@/lib/ai";
import { useUi } from "@/lib/nook-ui";
import { PLAN, answerLabel, QUESTIONS } from "@/lib/nook-plan";
import { catalogItem, pick } from "@/lib/nook-catalog";
import { Check, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProLinks } from "@/components/nook/pro-links";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONCEPTS, FLOOR_SWATCHES, WALL_SWATCHES, guideReply } from "@/lib/nook-data";
import { AiDock, type DockPrompt } from "@/components/nook/ai-dock";
import { conceptRules } from "@/lib/nook-guide";
import type { DockActions } from "@/lib/nook-ai";
import { useNook, useT } from "@/lib/nook-store";
import { GUIDE_FALLBACK_AR, conceptText, guideReplyAr } from "@/lib/nook-i18n";
import { cn } from "@/lib/utils";

interface Line { who: "you" | "guide"; text: string }

function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${c}`}
            aria-pressed={value === c}
            onClick={() => onPick(c)}
            className={cn(
              "grid size-9 place-items-center rounded-full border-2 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
              value === c ? "border-foreground" : "border-transparent",
            )}
            style={{ backgroundColor: c }}
          >
            {value === c && <Check className="size-4 text-black/70" aria-hidden="true" />}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const CONCEPT_PROMPTS: DockPrompt[] = [
  { label: ["Suggest a palette", "اقترح ألوانًا"], text: ["Suggest a wall, floor and accent palette that suits my rooms and apply it.", "اقترح ألوان حوائط وأرضية ولمسات تناسب غرفي وطبّقها."] },
  { label: ["Picture this concept", "تخيّل التصميم"], text: ["Show a realistic living room in this concept and colours.", "اعرض صورة واقعية لغرفة معيشة بهذا التصميم والألوان."], picture: true },
  { label: ["Match my photo", "طابق صورتي"], text: ["Look at the attached inspiration photo and give me matching wall, floor and accent colours.", "انظر لصورة الإلهام المرفقة وأعطني ألوان حوائط وأرضية ولمسات مطابقة."] },
  { label: ["Make it calmer", "اجعله أهدأ"], text: ["Make the whole concept calmer and lighter.", "اجعل التصميم كله أهدأ وأفتح."] },
];

export function ConceptStudio() {
  const { conceptId, wall, floor, accent, update, lang } = useNook();
  const t = useT();
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState<Line[]>([]);
  const [mode, setMode] = useState<"unknown" | "ai" | "rules">("unknown");
  const [busy, setBusy] = useState(false);
  const rooms = useNook((s) => s.rooms);
  const done = useNook((s) => s.done);
  const answers = useNook((s) => s.answers);
  const draft = useUi((s) => s.guideDraft);
  const setUi = useUi((s) => s.set);

  useEffect(() => {
    if (draft) { setMsg(draft); setUi({ guideDraft: "" }); document.getElementById("guide-input")?.focus(); }
  }, [draft, setUi]);

  const applyConcept = (id: string) => {
    const c = CONCEPTS.find((x) => x.id === id);
    if (!c) return;
    update((d) => ({ ...d, conceptId: c.id, wall: c.wall, floor: c.floor, accent: c.accent }));
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const text = msg.trim();
    if (!text || busy) return;
    setMsg("");
    setLog((l) => [...l, { who: "you" as const, text }].slice(-10));
    if (mode !== "rules") {
      setBusy(true);
      try {
        const context = {
          concept: { conceptId, wall, floor, accent },
          rooms: rooms.map((r) => ({ name: r.name, type: r.type, width: r.width, length: r.length, height: r.height, items: r.items.map((i) => catalogItem(i.kind)?.label[0] ?? i.kind) })),
          choices: answers ? Object.fromEntries(QUESTIONS.map((q) => [q.q[0], answerLabel(answers, q.key, "en")])) : "not answered yet",
          completedMilestones: Object.keys(done).filter((k) => done[k]).length,
          planStages: PLAN.map((p) => pick("en", p.title)),
        };
        const a = await askAssistant({ task: "guide", message: text, lang, context });
        if (a.conceptId && CONCEPTS.some((c) => c.id === a.conceptId)) applyConcept(a.conceptId);
        const patch = { ...(a.wall && { wall: a.wall }), ...(a.floor && { floor: a.floor }), ...(a.accent && { accent: a.accent }) };
        if (Object.keys(patch).length) update((d) => ({ ...d, ...patch }));
        setLog((l) => [...l, { who: "guide" as const, text: a.reply }].slice(-10));
        setMode("ai");
        return;
      } catch {
        setMode("rules");
      } finally {
        setBusy(false);
      }
    }
    // Arabic rules first, then English keywords (people often mix both).
    const ar = guideReplyAr(text);
    const en = guideReply(text);
    const r = ar ?? (lang === "ar" && en.text.startsWith("Try words") ? { text: GUIDE_FALLBACK_AR, patch: {} } : en);
    if (r.conceptId) applyConcept(r.conceptId);
    if (Object.keys(r.patch).length) update((d) => ({ ...d, ...r.patch }));
    setLog((l) => [...l, { who: "guide" as const, text: r.text }].slice(-10));
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2">
          {CONCEPTS.map((c0) => { const c = conceptText(c0, lang); return (
            <button
              key={c.id}
              type="button"
              aria-pressed={conceptId === c.id}
              onClick={() => applyConcept(c.id)}
              className={cn(
                "group rounded-xl border bg-card p-3 text-start transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                conceptId === c.id && "border-primary ring-2 ring-primary",
              )}
            >
              <div className="flex h-16 overflow-hidden rounded-lg" aria-hidden="true">
                <span className="flex-[3]" style={{ backgroundColor: c.wall }} />
                <span className="flex-[2]" style={{ backgroundColor: c.floor }} />
                <span className="flex-1" style={{ backgroundColor: c.accent }} />
              </div>
              <p className="mt-3 font-display text-lg">{c.name}</p>
              <p className="text-sm text-muted-foreground">{c.mood}</p>
              <p className="mt-1 text-xs text-muted-foreground">{c.wallLabel} · {c.floorLabel}</p>
            </button>
          ); })}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Swatches label={t("concept.walls")} colors={WALL_SWATCHES} value={wall} onPick={(c) => update((d) => ({ ...d, wall: c }))} />
          <Swatches label={t("concept.floor")} colors={FLOOR_SWATCHES} value={floor} onPick={(c) => update((d) => ({ ...d, floor: c }))} />
        </div>
      </div>

      <div className="flex min-h-80 flex-col rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="font-medium">{t("guide.title")}</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{mode === "ai" ? t("guide.badgeAi") : mode === "rules" ? t("guide.badge") : ""}</span>
        </div>
        <ol className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          <li className="max-w-[85%] rounded-2xl bg-muted px-3 py-2 text-sm">{t("guide.hello")}</li>
          {log.map((l, i) => (
            <li key={i} className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-sm", l.who === "you" ? "ms-auto bg-primary text-primary-foreground" : "bg-muted")}>
              <span className="sr-only">{l.who === "you" ? t("guide.you") : t("guide.guide")}</span>
              {l.text}
            </li>
          ))}
          {busy && <li className="max-w-[85%] animate-pulse rounded-2xl bg-muted px-3 py-2 text-sm">{t("guide.thinking")}</li>}
        </ol>
        <form onSubmit={send} className="flex gap-2 border-t p-3">
          <Label htmlFor="guide-input" className="sr-only">{t("guide.label")}</Label>
          <Input id="guide-input" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={t("guide.ph")} />
          <Button type="submit" size="icon" disabled={busy} aria-label={t("guide.send")}><Send className="size-4 rtl:-scale-x-100" /></Button>
        </form>
        <div className="sr-only">Current accent {accent}</div>
      </div>
      <ProLinks spot="concept" className="lg:col-span-2" title={["Turn the concept into drawings", "حوّل الفكرة إلى رسومات تنفيذية"]} />
      <AiDock
        section="concept"
        title={["Concept", "التصميم"]}
        subject={CONCEPTS.find((c) => c.id === conceptId)?.name ?? `${wall} · ${floor}`}
        prompts={CONCEPT_PROMPTS}
        context={() => ({ window: "concept", conceptId, colours: { wall, floor, accent }, concepts: CONCEPTS.map((c) => ({ id: c.id, name: c.name, mood: c.mood })) })}
        apply={(a: DockActions) => {
          if (!a.colors) return null;
          const before = { wall, floor, accent, conceptId };
          update((d) => ({ ...d, ...a.colors }));
          return () => update((d) => ({ ...d, ...before }));
        }}
        rules={(m) => conceptRules(m, lang)}
        picturePrompt={(userText, fromPhoto) => fromPhoto
          ? `Restyle the room in the reference photo in this palette: walls ${wall}, floor ${floor}, accents ${accent}. Keep the room's structure and camera angle. ${userText}`
          : `Photorealistic interior photo of a finished apartment living room, ${CONCEPTS.find((c) => c.id === conceptId)?.mood ?? "warm minimal"}, walls ${wall}, floor ${floor}, accents ${accent}, natural daylight. ${userText}`}
      />
    </div>
  );
}
