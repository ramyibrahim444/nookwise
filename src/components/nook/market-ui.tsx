import { useState } from "react";
import {
  AppWindow, Axe, BadgeCheck, Bath, Boxes, BrickWall, ChefHat, ClipboardCheck, Cpu, Droplets, Gem, Grid3x3, Hammer, HardHat, House, Lamp, Layers,
  ListChecks, MapPin, PaintBucket, Paintbrush, Palette, Refrigerator, Ruler, Sofa, Sparkles, Square, Star, Store, Umbrella, Snowflake, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import { GOVERNORATES, PRICE_MODELS, STATUS_TX, type Account, type JobStatus, type Score } from "@/lib/market-data";
import { useMarket } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  hammer: Hammer, ruler: Ruler, hardhat: HardHat, store: Store, droplets: Droplets, zap: Zap, paintbrush: Paintbrush, grid: Grid3x3, layers: Layers,
  brick: BrickWall, axe: Axe, square: Square, "app-window": AppWindow, gem: Gem, umbrella: Umbrella, snowflake: Snowflake, sparkles: Sparkles,
  palette: Palette, "clipboard-check": ClipboardCheck, cpu: Cpu, house: House, "list-checks": ListChecks, "paint-bucket": PaintBucket, bath: Bath,
  sofa: Sofa, "chef-hat": ChefHat, refrigerator: Refrigerator, lamp: Lamp, boxes: Boxes, wrench: Wrench,
};

export function SvcIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Wrench;
  return <Icon className={cn("size-4", className)} aria-hidden="true" />;
}

/** Read-only stars with an accessible label. */
export function Stars({ value, count, size = "sm" }: { value: number; count?: number; size?: "sm" | "lg" }) {
  const lang = useLang();
  const s = size === "lg" ? "size-5" : "size-3.5";
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={pick(lang, [`${value.toFixed(1)} out of 5 stars`, `${value.toFixed(1)} من ٥ نجوم`]) + (count !== undefined ? pick(lang, [`, ${count} reviews`, `، ${count} تقييم`]) : "")}>
      <span className="inline-flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="relative">
            <Star className={cn(s, "text-amber-500/30")} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${Math.max(0, Math.min(1, value - n + 1)) * 100}%` }}>
              <Star className={cn(s, "text-amber-500")} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        ))}
      </span>
      <span className={cn("tabular-nums", size === "lg" ? "text-base font-semibold" : "text-xs font-medium")} aria-hidden="true">{count === 0 ? "—" : value.toFixed(1)}</span>
      {count !== undefined && <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">({count})</span>}
    </span>
  );
}

/** 1–5 star picker as a radio group (keyboard: arrow keys). */
export function StarInput({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  const lang = useLang();
  const shown = hover || value;
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-2">
      <legend className="sr-only">{label}</legend>
      <span className="text-sm" aria-hidden="true">{label}</span>
      <span className="inline-flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(n)}>
            <input type="radio" name={id} value={n} checked={value === n} onChange={() => onChange(n)} className="peer sr-only" aria-label={pick(lang, [`${n} star${n > 1 ? "s" : ""}`, `${n} نجوم`])} />
            <Star className={cn("size-6 rounded-sm transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring", n <= shown ? "text-amber-500" : "text-muted-foreground/40")} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          </label>
        ))}
      </span>
    </fieldset>
  );
}

export function ScoreBars({ score }: { score: Score }) {
  const lang = useLang();
  return (
    <ul className="space-y-1 text-xs" aria-label={pick(lang, ["Rating breakdown", "توزيع التقييمات"])}>
      {[5, 4, 3, 2, 1].map((n) => {
        const c = score.dist[n - 1];
        const pct = score.count ? (c / score.count) * 100 : 0;
        return (
          <li key={n} className="flex items-center gap-2">
            <span className="w-3 tabular-nums">{n}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${pct}%` }} /></span>
            <span className="w-6 text-end tabular-nums text-muted-foreground">{c}</span>
          </li>
        );
      })}
    </ul>
  );
}


export function StatusBadge({ status }: { status: JobStatus }) {
  const lang = useLang();
  const tone: Record<JobStatus, string> = {
    requested: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200",
    quoted: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
    accepted: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
    in_progress: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
    completed: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
    declined: "bg-muted text-muted-foreground", cancelled: "bg-muted text-muted-foreground",
  };
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", tone[status])}>{pick(lang, STATUS_TX[status])}</span>;
}

export function VerifiedMark({ on }: { on: boolean }) {
  const lang = useLang();
  if (!on) return null;
  return <BadgeCheck className="size-4 shrink-0 text-teal-700 dark:text-teal-400" aria-label={pick(lang, ["Verified by Architectly", "موثّق من اركيتكتلي"])} />;
}

export function PriceLine({ a }: { a: Account }) {
  const lang = useLang();
  const p = a.provider?.pricing;
  if (!p) return null;
  const unit = PRICE_MODELS.find((m) => m.id === p.model)?.label ?? ["", ""];
  const n = (v: number) => v.toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
  if (p.model === "quote" || p.from === null) return <span>{pick(lang, ["Price on quotation", "السعر حسب المعاينة"])}</span>;
  return (
    <span className="tabular-nums">
      {p.to && p.to !== p.from ? `${n(p.from)}–${n(p.to)}` : `${pick(lang, ["from ", "من "])}${n(p.from)}`} {pick(lang, ["EGP", "ج.م"])} <span className="text-muted-foreground">{pick(lang, unit)}</span>
    </span>
  );
}

export function AreaLine({ ids }: { ids: string[] }) {
  const lang = useLang();
  const names = ids.map((id) => GOVERNORATES.find((g) => g.id === id)).filter(Boolean).map((g) => pick(lang, g!.name));
  if (!names.length) return null;
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{names.slice(0, 3).join(lang === "ar" ? "، " : ", ")}{names.length > 3 ? ` +${names.length - 3}` : ""}</span>
    </span>
  );
}

/** Account name for lists; deleted accounts show as a former member. */
export function WhoName({ id, fallback }: { id: string | null; fallback?: string }) {
  const lang = useLang();
  const a = useMarket((s) => (id ? s.accounts.find((x) => x.id === id) : undefined));
  if (!id) return <>{fallback ?? pick(lang, ["Guest", "زائر"])}</>;
  if (!a) return <span className="text-muted-foreground">{pick(lang, ["Former member", "عضو سابق"])}</span>;
  return <>{a.provider?.business || a.name}</>;
}
