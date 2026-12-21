import { useMemo, useState } from "react";
import { Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pick, type Bi } from "@/lib/nook-catalog";
import { uid, useLang } from "@/lib/nook-store";
import {
  COST_CATEGORIES, DEFAULT_WASTE, DOOR_PROFILES, HIDDEN_COST, LABOUR, LEVEL_FACTOR, PRICE_BOOK, PRICE_DATE, WASTE_LABEL, WINDOW_PROFILES,
  cleanOverrides, resolvePricing, type CostCategory, type FinishLevel, type PricingOverrides, type SupplierDiscount, type WasteKey,
} from "@/lib/pricing-config";
import { cn } from "@/lib/utils";

const TX = {
  project: ["Changes here apply to this project only. Simple mode always uses the defaults.", "التعديلات هنا على المشروع ده بس. الوضع البسيط بيستخدم القيم الافتراضية دايمًا."],
  site: ["Site-wide defaults for every project (experts can still change them per project).", "قيم افتراضية للموقع كله (الخبير يقدر يغيّرها لكل مشروع)."],
  reset: ["Reset all to defaults", "رجّع كل القيم الافتراضية"],
  resetOne: ["Reset to default", "رجّع القيمة الافتراضية"],
  waste: ["Waste", "الهالك"], hidden: ["Hidden costs & levels", "المصاريف الخفية والمستويات"], prices: ["Material prices", "أسعار الخامات"],
  labour: ["Labour", "المصنعيات"], profiles: ["Windows & doors", "الشبابيك والأبواب"], discounts: ["Supplier discounts", "خصومات الموردين"],
  wasteHint: ["Extra material bought for cuts and breakage, as % of the net quantity.", "الكمية الزيادة اللي بتتشترى للقص والكسر، كنسبة من الكمية الصافية."],
  hiddenHint: ["Transport, carrying up, unloading, storage and leftovers removal — usually 5–8% of the work.", "النقلة والتطليع والتنزيل والتشوين ونقل المخلفات — عادةً ٥–٨٪ من الشغل."],
  levelHint: ["Grade-dependent prices are the Lux price × this factor.", "الأسعار اللي بتتغير بالمستوى = سعر اللوكس × المعامل ده."],
  priceHint: ["Indicative prices — type your own. Prices for items sold in packs are per pack.", "أسعار استرشادية — اكتب سعرك. الأصناف اللي بتتباع بالعبوة سعرها للعبوة."],
  labourHint: ["Rates at Lux level; other levels scale automatically unless you type a rate.", "الأسعار على مستوى اللوكس؛ باقي المستويات بتتظبط تلقائي إلا لو كتبت سعر."],
  winHint: ["Windows: price per m², supplied and fitted (نوع القطاع). Doors: price per door.", "الشبابيك: السعر للمتر المربع توريد وتركيب (نوع القطاع). الأبواب: السعر للباب."],
  discHint: ["\"Go to supplier X → get Y% off\". Shown as hints next to matching categories with the possible saving.", "\"روح للمورد الفلاني ← خصم كذا٪\". بيظهر جنب البنود اللي تخصه مع التوفير المحتمل."],
  search: ["Search items", "ابحث في الأصناف"],
  supplier: ["Supplier", "المورد"], category: ["Category", "البند"], pct: ["Discount %", "الخصم ٪"], note: ["Note", "ملاحظة"], all: ["All categories", "كل البنود"],
  add: ["Add a discount", "أضف خصم"], remove: ["Remove discount", "احذف الخصم"], none: ["No supplier discounts yet.", "مفيش خصومات موردين لسه."],
  windows: ["Window profiles (EGP / m²)", "قطاعات الشبابيك (ج.م / م²)"], doors: ["Door types (EGP / door)", "أنواع الأبواب (ج.م / باب)"],
  per: ["per", "لكل"], egp: ["EGP", "ج.م"], example: ["On 1,000,000 EGP of work that's ≈ {v} EGP.", "على شغل بمليون جنيه ده ≈ {v} ج.م."],
  edited: ["edited", "متعدّل"], noMatch: ["Nothing matches.", "مفيش نتايج."],
} as const satisfies Record<string, Bi>;

const LEVELS: { id: FinishLevel; label: Bi }[] = [
  { id: "economy", label: ["Economy", "اقتصادي"] }, { id: "lux", label: ["Lux", "لوكس"] }, { id: "super", label: ["Super lux", "سوبر لوكس"] }, { id: "ultra", label: ["Ultra lux", "ألترا لوكس"] },
];

/** A number input that commits on blur or Enter (remounts when the stored value changes). */
function NumField({ id, label, value, onCommit, min = 0, max = 1e9, step = 1, suffix, edited, onReset, lang, className }: {
  id: string; label: string; value: number; onCommit: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string;
  edited?: boolean; onReset?: () => void; lang: "en" | "ar"; className?: string;
}) {
  const commit = (raw: string) => {
    const n = Number(raw.replace(/,/g, ""));
    if (raw.trim() !== "" && Number.isFinite(n)) onCommit(Math.min(max, Math.max(min, n)));
  };
  return (
    <form className={cn("flex items-center gap-1.5", className)} onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget.elements.namedItem(id); if (el instanceof HTMLInputElement) commit(el.value); }}>
      <Input name={id}
        key={String(value)} id={id} aria-label={label} type="number" inputMode="decimal" dir="ltr" defaultValue={Math.round(value * 100) / 100} min={min} max={max} step={step}
        className={cn("h-8 w-28 tabular-nums", edited && "border-primary")}
        onBlur={(e) => commit(e.target.value)}
      />
      {suffix && <span className="text-xs text-muted-foreground">{suffix}</span>}
      {edited && onReset && (
        <Button type="button" variant="ghost" size="icon" className="size-7" onClick={onReset} aria-label={`${pick(lang, TX.resetOne)}: ${label}`} title={pick(lang, TX.resetOne)}>
          <RotateCcw className="size-3.5" />
        </Button>
      )}
    </form>
  );
}

const without = <T extends Record<string, unknown>>(m: T | undefined, k: string): T | undefined => {
  if (!m) return m;
  const { [k]: _drop, ...rest } = m;
  void _drop;
  return rest as T;
};

/** Expert constants editor: waste, hidden-cost %, level factors, prices, labour, window/door profiles and supplier discounts. */
export function PricingEditor({ value, onChange, scope }: { value: PricingOverrides | undefined; onChange: (next: PricingOverrides | undefined) => void; scope: "project" | "site" }) {
  const lang = useLang();
  const t = (k: keyof typeof TX) => pick(lang, TX[k]);
  const r = useMemo(() => resolvePricing(undefined, value), [value]);
  const [q, setQ] = useState("");
  const [lq, setLq] = useState("");
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US");
  const set = (patch: Partial<PricingOverrides>) => onChange(cleanOverrides({ ...(value ?? {}), ...patch }));
  const setMap = <K extends "waste" | "levelFactor" | "prices" | "labour" | "profiles">(k: K, id: string, v: number | null) => {
    const cur = (value?.[k] ?? {}) as Record<string, number>;
    set({ [k]: v === null ? without(cur, id) : { ...cur, [id]: v } } as Partial<PricingOverrides>);
  };
  const match = (b: Bi, s: string) => !s.trim() || `${b[0]} ${b[1]}`.toLowerCase().includes(s.trim().toLowerCase());
  const discounts = value?.discounts ?? r.discounts;
  const setDiscounts = (ds: SupplierDiscount[]) => set({ discounts: ds });
  const editDisc = (id: string, p: Partial<SupplierDiscount>) => setDiscounts(discounts.map((d) => (d.id === id ? { ...d, ...p } : d)));
  const prices = Object.entries(PRICE_BOOK).filter(([, p]) => match(p.label, q));
  const labour = Object.entries(LABOUR).filter(([, l]) => match(l.label, lq));
  const catName = (c: CostCategory | "all") => (c === "all" ? t("all") : pick(lang, COST_CATEGORIES.find((x) => x.id === c)!.label));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-prose text-sm text-muted-foreground">{t(scope)} <span className="whitespace-nowrap">({PRICE_DATE})</span></p>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(undefined)} disabled={!value}><RotateCcw className="size-4" /> {t("reset")}</Button>
      </div>
      <Tabs defaultValue="hidden" dir={lang === "ar" ? "rtl" : "ltr"}>
        <div className="overflow-x-auto pb-1">
          <TabsList className="w-max">
            {(["hidden", "waste", "prices", "labour", "profiles", "discounts"] as const).map((k) => <TabsTrigger key={k} value={k}>{t(k)}</TabsTrigger>)}
          </TabsList>
        </div>

        <TabsContent value="hidden" className="space-y-5 pt-2">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t("hiddenHint")}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Slider
                className="w-56 max-w-full" min={HIDDEN_COST.min * 100} max={HIDDEN_COST.max * 100} step={0.5}
                value={[Math.min(HIDDEN_COST.max, Math.max(HIDDEN_COST.min, r.hidden)) * 100]}
                onValueChange={(v) => set({ hidden: v[0] / 100 })}
                aria-label={t("hidden")}
              />
              <NumField id={`hid-${scope}`} label={t("hidden")} lang={lang} value={r.hidden * 100} min={0} max={20} step={0.5} suffix="%"
                edited={value?.hidden !== undefined} onReset={() => set({ hidden: undefined })} onCommit={(v) => set({ hidden: v / 100 })} />
            </div>
            <p className="text-xs text-muted-foreground">{t("example").replace("{v}", nf.format(Math.round(1_000_000 * r.hidden)))}</p>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t("levelHint")}</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {LEVELS.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                  <label htmlFor={`lf-${scope}-${l.id}`} className="text-sm">{pick(lang, l.label)}</label>
                  <NumField id={`lf-${scope}-${l.id}`} label={pick(lang, l.label)} lang={lang} value={r.levelFactor[l.id]} min={0.2} max={5} step={0.05} suffix="×"
                    edited={value?.levelFactor?.[l.id] !== undefined && value.levelFactor[l.id] !== LEVEL_FACTOR[l.id]} onReset={() => setMap("levelFactor", l.id, null)} onCommit={(v) => setMap("levelFactor", l.id, v)} />
                </li>
              ))}
            </ul>
          </div>
        </TabsContent>

        <TabsContent value="waste" className="space-y-2 pt-2">
          <p className="text-sm text-muted-foreground">{t("wasteHint")}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(DEFAULT_WASTE) as WasteKey[]).map((k) => (
              <li key={k} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                <label htmlFor={`w-${scope}-${k}`} className="text-sm">{pick(lang, WASTE_LABEL[k])}</label>
                <NumField id={`w-${scope}-${k}`} label={pick(lang, WASTE_LABEL[k])} lang={lang} value={r.waste[k] * 100} min={0} max={50} step={1} suffix="%"
                  edited={value?.waste?.[k] !== undefined && value.waste[k] !== DEFAULT_WASTE[k]} onReset={() => setMap("waste", k, null)} onCommit={(v) => setMap("waste", k, v / 100)} />
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="prices" className="space-y-2 pt-2">
          <p className="text-sm text-muted-foreground">{t("priceHint")}</p>
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="ps-8" type="search" />
          </div>
          <ul className="divide-y rounded-lg border">
            {prices.length === 0 && <li className="p-3 text-sm text-muted-foreground">{t("noMatch")}</li>}
            {prices.map(([id, p]) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 text-sm">
                  <label htmlFor={`p-${scope}-${id}`} className="block">{pick(lang, p.label)}</label>
                  <span className="block text-xs text-muted-foreground">{catName(p.category)} · {t("per")} {pick(lang, p.pack?.unit ?? p.unit)}{p.grade ? ` · ${pick(lang, ["Lux price, follows level", "سعر اللوكس، بيتغير بالمستوى"])}` : ""}</span>
                </span>
                <NumField id={`p-${scope}-${id}`} label={pick(lang, p.label)} lang={lang} value={r.prices[id] ?? p.price} suffix={t("egp")}
                  edited={r.prices[id] !== undefined} onReset={() => setMap("prices", id, null)} onCommit={(v) => setMap("prices", id, v === p.price ? null : v)} />
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="labour" className="space-y-2 pt-2">
          <p className="text-sm text-muted-foreground">{t("labourHint")}</p>
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={lq} onChange={(e) => setLq(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="ps-8" type="search" />
          </div>
          <ul className="divide-y rounded-lg border">
            {labour.length === 0 && <li className="p-3 text-sm text-muted-foreground">{t("noMatch")}</li>}
            {labour.map(([id, l]) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 text-sm">
                  <label htmlFor={`l-${scope}-${id}`} className="block">{pick(lang, l.label)}</label>
                  <span className="block text-xs text-muted-foreground">{catName(l.category)} · {t("per")} {pick(lang, l.unit)}</span>
                </span>
                <NumField id={`l-${scope}-${id}`} label={pick(lang, l.label)} lang={lang} value={r.labour[id] ?? l.price} suffix={t("egp")}
                  edited={r.labour[id] !== undefined} onReset={() => setMap("labour", id, null)} onCommit={(v) => setMap("labour", id, v)} />
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="profiles" className="space-y-4 pt-2">
          <p className="text-sm text-muted-foreground">{t("winHint")}</p>
          {([["windows", WINDOW_PROFILES], ["doors", DOOR_PROFILES]] as const).map(([k, list]) => (
            <div key={k} className="space-y-2">
              <h4 className="text-sm font-medium">{t(k)}</h4>
              <ul className="divide-y rounded-lg border">
                {list.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1 text-sm">
                      <label htmlFor={`pr-${scope}-${p.id}`} className="block">{pick(lang, p.label)}</label>
                      <span className="block text-xs text-muted-foreground">{pick(lang, p.note)}</span>
                    </span>
                    <NumField id={`pr-${scope}-${p.id}`} label={pick(lang, p.label)} lang={lang} value={r.profiles[p.id] ?? p.price} suffix={t("egp")}
                      edited={value?.profiles?.[p.id] !== undefined && value.profiles[p.id] !== p.price} onReset={() => setMap("profiles", p.id, null)} onCommit={(v) => setMap("profiles", p.id, v === p.price ? null : v)} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="discounts" className="space-y-3 pt-2">
          <p className="text-sm text-muted-foreground">{t("discHint")}</p>
          {discounts.length === 0 && <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">{t("none")}</p>}
          <ul className="space-y-2">
            {discounts.map((d) => (
              <li key={d.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_auto_auto_1fr_auto] sm:items-end">
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">{t("supplier")}</span>
                  <Input key={`s-${d.supplier}`} defaultValue={d.supplier} className="h-8" onBlur={(e) => editDisc(d.id, { supplier: e.target.value.trim() })} />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">{t("category")}</span>
                  <NativeSelect size="sm" value={d.category} onChange={(e) => editDisc(d.id, { category: e.target.value as SupplierDiscount["category"] })}>
                    <NativeSelectOption value="all">{t("all")}</NativeSelectOption>
                    {COST_CATEGORIES.filter((c) => c.id !== "hidden").map((c) => <NativeSelectOption key={c.id} value={c.id}>{pick(lang, c.label)}</NativeSelectOption>)}
                  </NativeSelect>
                </label>
                <div className="space-y-1 text-xs">
                  <label htmlFor={`d-${scope}-${d.id}`} className="block text-muted-foreground">{t("pct")}</label>
                  <NumField id={`d-${scope}-${d.id}`} label={t("pct")} lang={lang} value={d.pct > 1 ? d.pct : d.pct * 100} min={0} max={90} step={0.5} suffix="%" onCommit={(v) => editDisc(d.id, { pct: v })} />
                </div>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">{t("note")}</span>
                  <Input key={`n-${d.note ?? ""}`} defaultValue={d.note ?? ""} className="h-8" onBlur={(e) => editDisc(d.id, { note: e.target.value.trim() || undefined })} />
                </label>
                <Button type="button" variant="ghost" size="icon" className="justify-self-end" aria-label={`${t("remove")}: ${d.supplier || catName(d.category)}`} onClick={() => setDiscounts(discounts.filter((x) => x.id !== d.id))}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <Button type="button" variant="outline" size="sm" onClick={() => setDiscounts([...discounts, { id: uid("disc"), supplier: "", category: "all", pct: 5 }])}>
            <Plus className="size-4" /> {t("add")}
          </Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}
