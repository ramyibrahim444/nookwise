import { Wallet } from "lucide-react";
import { pick } from "@/lib/nook-catalog";
import { BUDGET_SPLIT, budgetOf, answerLabel, type Answers } from "@/lib/nook-plan";
import { useLang } from "@/lib/nook-store";

export const BX = {
  title: ["Budget estimate", "تقدير الميزانية"],
  area: ["Net floor area (your rooms)", "المساحة الصافية (غرفك)"],
  rate: ["Planning range per m²", "النطاق التخطيطي للمتر"],
  total: ["Finishing estimate", "تقدير التشطيب"],
  cont: ["Plus contingency (10–15%)", "مع احتياطي (١٠–١٥٪)"],
  split: ["Typical split", "التوزيع المعتاد"],
  from: ["from", "من"],
  egp: ["EGP", "ج.م"],
  semi: ["Your flat is semi-finished, so expect to land toward the lower end — plaster and first-fix work already exist.", "شقتك نصف تشطيب، فتوقّع الاقتراب من الحد الأدنى — المحارة والتأسيسات موجودة."],
  excl: ["Usually not included: furniture, appliances, AC units, curtains, chandeliers, and often the kitchen units. Ranges are 2026 market planning figures from Egyptian finishing guides, not a quote — get a site visit and a priced bill of quantities.", "عادةً غير مشمول: الأثاث والأجهزة والتكييفات والستائر والنجف، وأحيانًا المطبخ. النطاقات أرقام تخطيطية لسوق ٢٠٢٦ من أدلة تشطيب مصرية وليست عرض سعر — اطلب معاينة ومقايسة مسعّرة."],
} as const;

const fmtN = (n: number) => Math.round(n / 1000) * 1000;

export function BudgetCard({ answers, netArea }: { answers: Answers; netArea: number }) {
  const lang = useLang();
  const bx = (k: keyof typeof BX) => pick(lang, BX[k]);
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US");
  const money = (n: number) => `${nf.format(fmtN(n))} ${bx("egp")}`;
  const b = budgetOf(netArea, answers);
  const range = (lo: number, hi: number | null) => (hi === null ? `${bx("from")} ${money(lo)}` : `${money(lo)} – ${money(hi)}`);

  return (
    <section aria-labelledby="budget-title" className="rounded-xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <Wallet className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 id="budget-title" className="font-display text-xl">{bx("title")} · {answerLabel(answers, "level", lang)}</h3>
          <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-muted-foreground">{bx("area")}</dt><dd className="font-display text-xl tabular-nums">{netArea.toFixed(1)} m²</dd></div>
            <div><dt className="text-muted-foreground">{bx("rate")}</dt><dd className="font-display text-xl tabular-nums">{b.perM2.high === null ? `${bx("from")} ${nf.format(b.perM2.low)}` : `${nf.format(b.perM2.low)}–${nf.format(b.perM2.high)}`} {bx("egp")}</dd></div>
            <div><dt className="text-muted-foreground">{bx("total")}</dt><dd className="font-display text-xl tabular-nums">{range(b.low, b.high)}</dd></div>
            <div><dt className="text-muted-foreground">{bx("cont")}</dt><dd className="font-display text-xl tabular-nums">{range(b.low + b.contLow, b.high === null ? null : b.high + b.contHigh)}</dd></div>
          </dl>
          {answers.state === "semi" && <p className="mt-3 text-sm">{bx("semi")}</p>}
          <p className="mt-4 mb-2 text-sm font-medium">{bx("split")}</p>
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {BUDGET_SPLIT.map((s) => (
              <li key={s.label[0]} className="flex justify-between gap-3 border-b py-1">
                <span>{pick(lang, s.label)}</span>
                <span className="tabular-nums text-muted-foreground">{s.low}–{s.high}%{b.high !== null && ` · ${money((b.low * s.low) / 100)}–${money((b.high * s.high) / 100)}`}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">{bx("excl")}</p>
        </div>
      </div>
    </section>
  );
}
