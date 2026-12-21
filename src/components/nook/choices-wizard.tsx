import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ClipboardList, Pencil, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { pick } from "@/lib/nook-catalog";
import { DEFAULT_ANSWERS, QUESTIONS, answerLabel, type Answers, type NumInput } from "@/lib/nook-plan";
import { useLang, useNook } from "@/lib/nook-store";
import { useChoiceTx } from "@/lib/nook-choice-tx";
import { cn } from "@/lib/utils";

/** A typed number answer (budget, tile height); empty clears optional ones. */
function NumberAnswer({ input, value, onChange, lang }: { input: NumInput; value: number | undefined; onChange: (v: number | undefined) => void; lang: "en" | "ar" }) {
  const id = `num-${input.key}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">{pick(lang, input.label)}</label>
      <div className="flex items-center gap-2">
        <Input
          id={id} type="number" inputMode="decimal" dir="ltr" className="max-w-52 tabular-nums" min={input.min} max={input.max} step={input.step}
          placeholder={input.placeholder ? pick(lang, input.placeholder) : undefined}
          value={value ?? ""}
          onChange={(e) => {
            const raw = e.target.value.trim();
            if (raw === "") { onChange(input.optional ? undefined : value); return; }
            const n = Number(raw);
            if (Number.isFinite(n)) onChange(Math.min(input.max, Math.max(0, n)));
          }}
        />
        <span className="text-sm text-muted-foreground">{pick(lang, input.unit)}</span>
      </div>
      {input.optional && <p className="text-xs text-muted-foreground">{pick(lang, ["Optional — leave empty to skip.", "اختياري — سيبه فاضي لو مش عايز تحدد."])}</p>}
    </div>
  );
}

function Wizard({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const lang = useLang();
  const tx = useChoiceTx();
  const { answers, update } = useNook();
  const [draft, setDraft] = useState<Answers>(answers ?? DEFAULT_ANSWERS);
  const [i, setI] = useState(0);
  useEffect(() => { if (open) { setDraft(answers ?? DEFAULT_ANSWERS); setI(0); } }, [open, answers]);
  const q = QUESTIONS[i];
  const last = i === QUESTIONS.length - 1;
  const save = () => { update((d) => ({ ...d, answers: draft })); onOpenChange(false); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl" dir={lang === "ar" ? "rtl" : "ltr"}>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{pick(lang, q.q)}</DialogTitle>
          <DialogDescription>{pick(lang, q.help)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground tabular-nums">{tx("q", { n: i + 1, t: QUESTIONS.length })}</p>
          <Progress value={((i + 1) / QUESTIONS.length) * 100} aria-label={tx("q", { n: i + 1, t: QUESTIONS.length })} />
        </div>
        {q.input && <NumberAnswer input={q.input} lang={lang} value={draft[q.input.key]} onChange={(v) => setDraft((d) => ({ ...d, [q.input!.key]: v }))} />}
        {q.options.length > 0 && <fieldset className="space-y-2">
          <legend className="sr-only">{pick(lang, q.q)}</legend>
          {q.options.map((o) => {
            const id = `q-${q.key}-${o.value}`;
            const on = draft[q.key] === o.value;
            return (
              <label key={id} htmlFor={id} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", on ? "border-primary bg-primary/5" : "hover:bg-muted")}>
                <input id={id} type="radio" name={`q-${q.key}`} className="mt-1 accent-[var(--primary)]" checked={on} onChange={() => setDraft((d) => ({ ...d, [q.key]: o.value }))} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {pick(lang, o.label)}
                    {DEFAULT_ANSWERS[q.key] === o.value && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">{tx("rec")}</span>}
                  </span>
                  <span className="block text-sm text-muted-foreground">{pick(lang, o.desc)}</span>
                </span>
              </label>
            );
          })}
        </fieldset>}
        {q.follow && draft[q.key] === q.follow.when && (
          <NumberAnswer input={q.follow.input} lang={lang} value={draft[q.follow.input.key]} onChange={(v) => setDraft((d) => ({ ...d, [q.follow!.input.key]: v ?? DEFAULT_ANSWERS[q.follow!.input.key] }))} />
        )}
        <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
          <Button variant="ghost" disabled={i === 0} onClick={() => setI((n) => n - 1)}>
            {lang === "ar" ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />} {tx("back")}
          </Button>
          {last ? (
            <Button onClick={save}>{tx("finish")}</Button>
          ) : (
            <Button onClick={() => setI((n) => n + 1)}>
              {tx("next")} {lang === "ar" ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Card at the top of the plan: asks the questionnaire, then summarises the answers. */
export function ChoicesCard() {
  const lang = useLang();
  const tx = useChoiceTx();
  const { answers, update } = useNook();
  const [open, setOpen] = useState(false);

  return (
    <section aria-labelledby="choices-title" className={cn("rounded-xl border p-4", answers ? "bg-card" : "border-primary/40 bg-primary/5")}>
      <div className="flex flex-wrap items-start gap-3">
        <ClipboardList className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 id="choices-title" className="font-display text-xl">{tx("title")}</h3>
          {!answers && <p className="mt-1 max-w-prose text-sm text-muted-foreground">{pick(lang, [
            `Before we size and price materials, answer ${QUESTIONS.length} quick questions about your flat, your budget and the finishes you want. Each option explains what it means — not sure? keep the recommended one.`,
            `قبل ما نحسب الخامات ونسعّرها، جاوب على ${QUESTIONS.length} سؤال سريع عن شقتك وميزانيتك والتشطيب اللي عايزه. كل اختيار بيشرح معناه — مش متأكد؟ سيب الاختيار الموصى بيه.`,
          ])}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {answers ? (
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Pencil className="size-4" /> {tx("edit")}</Button>
          ) : (
            <>
              <Button onClick={() => setOpen(true)}>{tx("start")}</Button>
              <Button variant="ghost" onClick={() => update((d) => ({ ...d, answers: DEFAULT_ANSWERS }))}><Wand2 className="size-4" /> {tx("quick")}</Button>
            </>
          )}
        </div>
      </div>
      {answers && (
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {QUESTIONS.map((q) => (
            <div key={q.key}>
              <dt className="text-xs text-muted-foreground">{pick(lang, q.q)}</dt>
              <dd className="font-medium">{answerLabel(answers, q.key, lang)}</dd>
            </div>
          ))}
        </dl>
      )}
      <Wizard open={open} onOpenChange={setOpen} />
    </section>
  );
}
