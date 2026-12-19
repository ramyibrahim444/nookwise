import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  ArrowLeft, BadgeCheck, Briefcase, CalendarDays, Clock, Filter, Images, MessageCircle, Package, Search, Send, ShieldCheck, Sparkles, Users, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AccountGate } from "@/components/nook/account-gate";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { AreaLine, PriceLine, ScoreBars, Stars, SvcIcon, VerifiedMark, WhoName } from "@/components/nook/market-ui";
import { ProviderAvailability } from "@/components/nook/availability";
import {
  ASPECTS, GOVERNORATES, PAYMENT_METHODS, hiresOf, listedProviders, providerServices, responseHours, scoreOf, type Account, type Bi,
} from "@/lib/market-data";
import { requestJobs, useMarket, useMe } from "@/lib/market-store";
import { availOf, busyOf, fmtDate, fmtTime, freeForWork, nextFreeDay, nextFreeLabel, offerBlock, requestState, visitSlots } from "@/lib/market-schedule";
import { pick } from "@/lib/nook-catalog";
import { PLAN } from "@/lib/nook-plan";
import { useLang, useNook } from "@/lib/nook-store";
import { EMPTY_FILTER, goAccountTab, postRequest, useUi, type ServiceFilter } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

const TX = {
  eyebrow: ["Services marketplace", "سوق الخدمات"],
  title: ["Find trusted workers, offices and shops", "اعثر على صنايعية ومكاتب تشطيب وتصميم ومتاجر موثوقة"],
  intro: ["Compare ratings from real jobs, prices and past work, then request quotes. Every pro is rated by homeowners, and rates them back.", "قارن التقييمات من أعمال حقيقية والأسعار والأعمال السابقة، ثم اطلب عروض أسعار. كل مقدم خدمة يقيّمه أصحاب الشقق ويقيّمهم بدوره."],
  search: ["Search by name or service", "ابحث بالاسم أو الخدمة"],
  all: ["All", "الكل"],
  allServices: ["All services", "كل الخدمات"],
  area: ["Area", "المنطقة"],
  anyArea: ["All Egypt", "كل مصر"],
  rating: ["Rating", "التقييم"],
  any: ["Any", "أي تقييم"],
  verified: ["Verified only", "الموثّقون فقط"],
  sort: ["Sort by", "ترتيب حسب"],
  sRating: ["Best rated", "الأعلى تقييمًا"],
  sHires: ["Most hired", "الأكثر تعاملًا"],
  sPrice: ["Lowest price", "الأقل سعرًا"],
  filters: ["Filters", "الفلاتر"],
  reset: ["Clear filters", "مسح الفلاتر"],
  results: ["{n} providers", "{n} مقدم خدمة"],
  none: ["No providers match these filters yet.", "لا يوجد مقدمو خدمة بهذه الفلاتر حتى الآن."],
  join: ["Offer your services", "اعرض خدماتك"],
  view: ["View profile", "عرض الملف"],
  quote: ["Request a quote", "اطلب عرض سعر"],
  quote3: ["Get quotes from the top 3", "اطلب عروضًا من أفضل ٣"],
  quote3d: ["Send one request to the three best-rated {s} pros in your area.", "أرسل طلبًا واحدًا لأفضل ٣ في {s} في منطقتك."],
  featured: ["Featured", "مميز"],
  sample: ["Sample listing", "إعلان تجريبي"],
  sampleD: ["Example profile to show how the marketplace works — not a real business.", "ملف تجريبي لتوضيح طريقة عمل السوق — ليس نشاطًا حقيقيًا."],
  hires: ["{n} jobs done", "{n} عمل منفذ"],
  years: ["{n} yrs", "{n} سنة"],
  team: ["Team of {n}", "فريق {n}"],
  resp: ["Replies in ~{n} h", "يرد خلال ~{n} ساعة"],
  bundles: ["Bundles", "باقات"],
  services: ["Services", "الخدمات"],
  core: ["Core service", "الخدمة الأساسية"],
  alsoOffers: ["Also delivers", "يقدّم أيضًا"],
  about: ["About", "نبذة"],
  gallery: ["Past work", "أعمال سابقة"],
  pricing: ["Pricing & payment", "الأسعار والدفع"],
  areas: ["Areas served", "مناطق الخدمة"],
  reviews: ["Reviews from homeowners", "تقييمات أصحاب الشقق"],
  noReviews: ["No reviews yet.", "لا توجد تقييمات بعد."],
  reply: ["Reply from the provider", "رد مقدم الخدمة"],
  call: ["Call", "اتصال"],
  wa: ["WhatsApp", "واتساب"],
  email: ["Email", "بريد"],
  bundleReq: ["Request this bundle", "اطلب هذه الباقة"],
  onQuote: ["Price on quotation", "السعر حسب المعاينة"],
  unavailable: ["Not taking new jobs right now", "لا يستقبل طلبات جديدة حاليًا"],
  back: ["Back to results", "العودة للنتائج"],
  availOn: ["Available on", "متاح في"],
  clearDate: ["Clear date", "مسح التاريخ"],
  sSoonest: ["Earliest available", "الأقرب موعدًا"],
  postT: ["Not sure who to choose?", "محتار تختار مين؟"],
  postD: ["Post your job once with your dates and budget, and receive itemised offers from several providers.", "انشر طلبك مرة واحدة بمواعيدك وميزانيتك، واستقبل عروضًا مفصلة من عدة مقدمي خدمة."],
  postBtn: ["Post a request", "انشر طلبًا"],
  workT: ["Looking for work?", "تبحث عن شغل؟"],
  workD: ["{n} open requests match your services and areas.", "{n} طلب مفتوح يناسب خدماتك ومناطقك."],
  workBtn: ["Find work", "ابحث عن عمل"],
} satisfies Record<string, Bi>;

const selectCls = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

function useProviders(f: ServiceFilter) {
  const accounts = useMarket((s) => s.accounts);
  const ratings = useMarket((s) => s.ratings);
  const jobs = useMarket((s) => s.jobs);
  const services = useMarket((s) => s.services);
  const cats = useMarket((s) => s.cats);
  const lang = useLang();
  return useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const rows = listedProviders({ accounts }).map((a) => { const busy = busyOf(a, jobs); return { a, score: scoreOf(ratings, a.id, "c2p"), hires: hiresOf(jobs, a.id), busy, next: nextFreeDay(a, busy) }; });
    const out = rows.filter(({ a, score, busy }) => {
      if (f.date && !freeForWork(a, busy, f.date)) return false;
      const p = a.provider!;
      const svc = providerServices(a);
      if (f.cat && p.kind !== f.cat && !svc.some((id) => services.find((s) => s.id === id)?.cat === f.cat)) return false;
      if (f.service && !svc.includes(f.service)) return false;
      if (f.area && !p.areas.includes(f.area)) return false;
      if (f.minRating && score.avg < f.minRating) return false;
      if (f.verified && !p.verified) return false;
      if (q) {
        const names = svc.map((id) => services.find((s) => s.id === id)).filter(Boolean).flatMap((s) => s!.name);
        const hay = [p.business, a.name, p.about, a.city, ...names].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const price = (a: Account) => (a.provider!.pricing.from ?? Number.MAX_SAFE_INTEGER);
    out.sort((x, y) => {
      if (f.sort === "hires") return y.hires - x.hires;
      if (f.sort === "price") return price(x.a) - price(y.a);
      if (f.sort === "soonest") return (x.next ?? "9999") .localeCompare(y.next ?? "9999");
      // Best rated: featured first among equals, then Bayesian-style score so 1 review doesn't beat 20.
      const bx = (x.score.avg * x.score.count + 4 * 2) / (x.score.count + 2) + (x.a.provider!.featured ? 0.05 : 0);
      const by = (y.score.avg * y.score.count + 4 * 2) / (y.score.count + 2) + (y.a.provider!.featured ? 0.05 : 0);
      return by - bx;
    });
    return { rows: out, services, cats, lang };
  }, [accounts, ratings, jobs, services, cats, f, lang]);
}

export function ServicesView() {
  const lang = useLang();
  const f = useUi((s) => s.svc);
  const providerId = useUi((s) => s.providerId);
  const setUi = useUi((s) => s.set);
  const me = useMe();
  const { rows, services, cats } = useProviders(f);
  const [showFilters, setShowFilters] = useState(false);
  const [request, setRequest] = useState<{ ids: string[]; service: string; bundle: string; start?: string } | null>(null);
  const [visit, setVisit] = useState<{ providerId: string; date: string; from: string; to: string } | null>(null);
  const tx = (k: keyof typeof TX, v?: Record<string, string | number>) => Object.entries(v ?? {}).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), pick(lang, TX[k]));
  const setF = (p: Partial<ServiceFilter>) => setUi({ svc: { ...f, ...p } });
  const activeCats = [...cats].sort((a, b) => a.order - b.order);
  const catServices = services.filter((s) => s.active && (!f.cat || s.cat === f.cat)).sort((a, b) => a.order - b.order);
  const selService = services.find((s) => s.id === f.service);
  const top3 = rows.filter(({ a }) => a.provider!.available && a.id !== me?.id).slice(0, 3).map(({ a }) => a.id);
  const requests = useMarket((s) => s.requests);
  const offers = useMarket((s) => s.offers);
  const openForMe = useMemo(() => (me?.provider ? requests.filter((r) => me.provider!.areas.includes(r.area) && offerBlock(me, r, offers, offers.filter((o) => o.requestId === r.id && o.status !== "withdrawn").length) === null && requestState(r, offers) === "open").length : 0), [me, requests, offers]);
  const filtersOn = f.area || f.minRating || f.verified || f.q || f.date;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-orange-800 dark:text-orange-300">{tx("eyebrow")}</p>
          <h1 className="mt-1 font-display text-3xl tracking-tight sm:text-5xl">{tx("title")}</h1>
          <p className="mt-3 text-muted-foreground">{tx("intro")}</p>
        </div>
        {me?.role !== "provider" && (
          <Button variant="outline" onClick={() => { setUi({ view: "account" }); }}>
            <Briefcase className="size-4" /> {tx("join")}
          </Button>
        )}
      </div>

      {me?.role === "provider" ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-600/30 bg-violet-50 p-4 dark:bg-violet-950/30">
          <p className="text-sm"><span className="font-semibold">{tx("workT")}</span> {tx("workD", { n: openForMe })}</p>
          <Button onClick={() => goAccountTab("find")}><Briefcase className="size-4" /> {tx("workBtn")}</Button>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-700/30 bg-orange-50 p-4 dark:bg-orange-950/30">
          <p className="max-w-2xl text-sm"><span className="font-semibold">{tx("postT")}</span> {tx("postD")}</p>
          <Button onClick={() => postRequest({ serviceId: f.service || undefined })}><Send className="size-4" /> {tx("postBtn")}</Button>
        </div>
      )}

      {/* Categories */}
      <div className="mt-8 -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <div className="flex gap-2" role="group" aria-label={pick(lang, ["Categories", "الفئات"])}>
          <CatChip on={!f.cat} onClick={() => setF({ cat: "", service: "" })} label={tx("all")} />
          {activeCats.map((c) => (
            <CatChip key={c.id} on={f.cat === c.id} onClick={() => setF({ cat: c.id, service: "" })} label={pick(lang, c.name)} icon={c.icon} />
          ))}
        </div>
      </div>
      {f.cat && (
        <p className="mt-2 text-sm text-muted-foreground">{pick(lang, cats.find((c) => c.id === f.cat)?.desc ?? ["", ""])}</p>
      )}

      {/* Service chips */}
      <div className="mt-3 -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <div className="flex gap-1.5 sm:flex-wrap" role="group" aria-label={tx("services")}>
          <button type="button" aria-pressed={!f.service} onClick={() => setF({ service: "" })} className={chipCls(!f.service)}>{tx("allServices")}</button>
          {catServices.map((s) => (
            <button key={s.id} type="button" aria-pressed={f.service === s.id} onClick={() => setF({ service: f.service === s.id ? "" : s.id })} className={chipCls(f.service === s.id)}>
              <SvcIcon name={s.icon} className="size-3.5" /> {pick(lang, s.name)}
            </button>
          ))}
        </div>
      </div>

      {/* Search + filters */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Label htmlFor="svc-q" className="sr-only">{tx("search")}</Label>
          <Input id="svc-q" type="search" value={f.q} onChange={(e) => setF({ q: e.target.value })} placeholder={tx("search")} className="ps-8" />
        </div>
        <Button variant="outline" className="md:hidden" aria-expanded={showFilters} aria-controls="svc-filters" onClick={() => setShowFilters((v) => !v)}>
          <Filter className="size-4" /> {tx("filters")}
        </Button>
        <div id="svc-filters" className={cn("grid w-full grid-cols-2 gap-2 md:flex md:w-auto md:items-center", !showFilters && "max-md:hidden")}>
          <div>
            <Label htmlFor="svc-area" className="sr-only">{tx("area")}</Label>
            <select id="svc-area" className={selectCls} value={f.area} onChange={(e) => setF({ area: e.target.value })}>
              <option value="">{tx("anyArea")}</option>
              {GOVERNORATES.map((g) => <option key={g.id} value={g.id}>{pick(lang, g.name)}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="svc-rating" className="sr-only">{tx("rating")}</Label>
            <select id="svc-rating" className={selectCls} value={f.minRating} onChange={(e) => setF({ minRating: Number(e.target.value) })}>
              <option value={0}>{tx("rating")}: {tx("any")}</option>
              {[3, 4, 4.5].map((n) => <option key={n} value={n}>{n}+ ★</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="svc-sort" className="sr-only">{tx("sort")}</Label>
            <select id="svc-sort" className={selectCls} value={f.sort} onChange={(e) => setF({ sort: e.target.value as ServiceFilter["sort"] })}>
              <option value="rating">{tx("sRating")}</option>
              <option value="hires">{tx("sHires")}</option>
              <option value="price">{tx("sPrice")}</option>
              <option value="soonest">{tx("sSoonest")}</option>
            </select>
          </div>
          <div className="relative">
            <Label htmlFor="svc-date" className="sr-only">{tx("availOn")}</Label>
            <CalendarDays className="pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
            <Input id="svc-date" type="date" value={f.date ?? ""} onChange={(e) => setF({ date: e.target.value })} className="h-9 ps-8" title={tx("availOn")} aria-describedby="svc-date-l" />
            <span id="svc-date-l" className="sr-only">{tx("availOn")}</span>
          </div>
          <div className="flex h-9 items-center gap-2 rounded-md border px-2">
            <Switch id="svc-verified" checked={f.verified} onCheckedChange={(v) => setF({ verified: v })} />
            <Label htmlFor="svc-verified" className="text-sm whitespace-nowrap">{tx("verified")}</Label>
          </div>
          {filtersOn && (
            <Button variant="ghost" size="sm" onClick={() => setUi({ svc: { ...EMPTY_FILTER, cat: f.cat, service: f.service } })}><X className="size-4" /> {tx("reset")}</Button>
          )}
        </div>
      </div>

      {selService && top3.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-700/30 bg-teal-50 p-4 dark:bg-teal-950/40">
          <p className="flex items-start gap-2 text-sm"><Sparkles className="mt-0.5 size-4 shrink-0 text-teal-700" aria-hidden="true" /> {tx("quote3d", { s: pick(lang, selService.name) })}</p>
          <Button onClick={() => setRequest({ ids: top3, service: selService.id, bundle: "" })}><Send className="size-4" /> {tx("quote3")}</Button>
        </div>
      )}

      <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">{tx("results", { n: rows.length })}</p>
      {rows.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed p-10 text-center text-muted-foreground">{tx("none")}</div>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ a, score, hires, next }) => (
            <ProviderCard key={a.id} a={a} score={score.avg} count={score.count} hires={hires} next={next}
              onView={() => setUi({ providerId: a.id })}
              onQuote={() => setRequest({ ids: [a.id], service: f.service && providerServices(a).includes(f.service) ? f.service : a.provider!.core, bundle: "" })}
              self={a.id === me?.id}
            />
          ))}
        </ul>
      )}

      <ProviderSheet id={providerId} onClose={() => setUi({ providerId: null })} onQuote={(id, service, bundle, start) => setRequest({ ids: [id], service, bundle, start })} onVisit={(providerId2, date, slot) => setVisit({ providerId: providerId2, date, ...slot })} />
      <RequestDialog req={request} onClose={() => setRequest(null)} />
      <VisitDialog v={visit} onClose={() => setVisit(null)} />
    </div>
  );
}

const chipCls = (on: boolean) => cn(
  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
  on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
);

function CatChip({ on, onClick, label, icon }: { on: boolean; onClick: () => void; label: string; icon?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn(chipCls(on), "px-4 py-2 font-medium")}>
      {icon && <SvcIcon name={icon} />} {label}
    </button>
  );
}

function ProviderCard({ a, score, count, hires, next, onView, onQuote, self }: { a: Account; score: number; count: number; hires: number; next: string | null; onView: () => void; onQuote: () => void; self: boolean }) {
  const lang = useLang();
  const services = useMarket((s) => s.services);
  const p = a.provider!;
  const core = services.find((s) => s.id === p.core);
  const tx = (k: keyof typeof TX, n?: number) => pick(lang, TX[k]).replace("{n}", String(n ?? ""));
  return (
    <li className="group flex flex-col overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-lg">
      <button type="button" onClick={onView} className="relative block aspect-[16/9] overflow-hidden bg-muted text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" aria-label={`${tx("view")}: ${p.business}`}>
        {p.gallery[0] ? <img src={p.gallery[0].src} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" /> : <span className="grid size-full place-items-center text-muted-foreground"><Images className="size-8" aria-hidden="true" /></span>}
        <span className="absolute start-2 top-2 flex gap-1">
          {p.featured && <span className="rounded-full bg-orange-700 px-2 py-0.5 text-xs font-medium text-white">{tx("featured")}</span>}
          {a.sample && <span className="rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{tx("sample")}</span>}
        </span>
      </button>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start gap-1.5">
          <h3 className="min-w-0 flex-1 truncate font-semibold">{p.business}</h3>
          <VerifiedMark on={p.verified} />
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">{core && <SvcIcon name={core.icon} className="size-3.5" />} {core ? pick(lang, core.name) : "—"}{p.extra.length > 0 && ` · +${p.extra.length}`}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Stars value={score} count={count} />
          {hires > 0 && <span className="text-xs text-muted-foreground">{tx("hires", hires)}</span>}
        </div>
        <p className="text-sm"><PriceLine a={a} /></p>
        <p className="min-w-0 text-xs"><AreaLine ids={p.areas} /></p>
        <p className={cn("inline-flex items-center gap-1 text-xs", next ? "text-teal-800 dark:text-teal-300" : "text-muted-foreground")}><CalendarDays className="size-3.5" aria-hidden="true" /> {nextFreeLabel(next, lang)}</p>
        {p.bundles.length > 0 && <p className="inline-flex items-center gap-1 text-xs text-teal-800 dark:text-teal-300"><Package className="size-3.5" aria-hidden="true" /> {p.bundles.length} {tx("bundles")}</p>}
        <div className="mt-auto flex gap-2 pt-3">
          <Button variant="outline" size="sm" className="flex-1" onClick={onView}>{tx("view")}</Button>
          <Button size="sm" className="flex-1" onClick={onQuote} disabled={!p.available || self}>{tx("quote")}</Button>
        </div>
        {!p.available && <p className="text-xs text-muted-foreground">{tx("unavailable")}</p>}
      </div>
    </li>
  );
}

function ProviderSheet({ id, onClose, onQuote, onVisit }: { id: string | null; onClose: () => void; onQuote: (id: string, service: string, bundle: string, start?: string) => void; onVisit: (id: string, date: string, slot: { from: string; to: string }) => void }) {
  const lang = useLang();
  const a = useMarket((s) => (id ? s.accounts.find((x) => x.id === id) : undefined));
  const ratings = useMarket((s) => s.ratings);
  const jobs = useMarket((s) => s.jobs);
  const services = useMarket((s) => s.services);
  const me = useMe();
  const [big, setBig] = useState<string | null>(null);
  const tx = (k: keyof typeof TX, n?: number) => pick(lang, TX[k]).replace("{n}", String(n ?? ""));
  const p = a?.provider;
  const score = a ? scoreOf(ratings, a.id, "c2p") : null;
  const reviews = a ? ratings.filter((r) => r.to === a.id && r.dir === "c2p" && !r.hidden) : [];
  const resp = a ? responseHours(jobs, a.id) : null;
  const svcName = (sid: string) => { const s = services.find((x) => x.id === sid); return s ? pick(lang, s.name) : sid; };

  return (
    <Sheet open={!!a && !!p} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-xl">
        {a && p && score && (
          <>
            <div className="relative aspect-[16/7] bg-muted">
              {p.gallery[0] && <img src={p.gallery[0].src} alt="" className="size-full object-cover" />}
              <Button variant="secondary" size="sm" className="absolute start-3 top-3 sm:hidden" onClick={onClose}><ArrowLeft className="size-4 rtl:rotate-180" /> {tx("back")}</Button>
            </div>
            <SheetHeader className="px-5 pt-4">
              <SheetTitle className="flex items-center gap-2 font-display text-2xl font-normal">{p.business} <VerifiedMark on={p.verified} /></SheetTitle>
              <SheetDescription>{a.name} · {svcName(p.core)} · {a.city}</SheetDescription>
            </SheetHeader>
            <div className="space-y-6 px-5 pb-28">
              {a.sample && <p className="rounded-lg bg-muted px-3 py-2 text-xs">{tx("sampleD")}</p>}
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <Stars value={score.avg} count={score.count} size="lg" />
                <span className="inline-flex items-center gap-1"><Briefcase className="size-4 text-muted-foreground" aria-hidden="true" /> {tx("hires", hiresOf(jobs, a.id))}</span>
                {p.years > 0 && <span className="inline-flex items-center gap-1"><ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" /> {tx("years", p.years)}</span>}
                {p.team > 0 && <span className="inline-flex items-center gap-1"><Users className="size-4 text-muted-foreground" aria-hidden="true" /> {tx("team", p.team)}</span>}
                {resp !== null && <span className="inline-flex items-center gap-1"><Clock className="size-4 text-muted-foreground" aria-hidden="true" /> {tx("resp", Math.max(1, Math.round(resp)))}</span>}
              </div>
              <p className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                <MessageCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {pick(lang, ["Contact goes through Architectly: request a quote or book a visit below, then message each other on the job. Both of you get email alerts and a full record.", "التواصل يتم عبر اركيتكتلي: اطلب عرض سعر أو احجز معاينة بالأسفل، ثم تراسلا على الطلب. يصلكما تنبيه بالبريد وسجل كامل."])}
              </p>

              <section aria-labelledby="pv-svc">
                <h3 id="pv-svc" className="mb-2 font-semibold">{tx("services")}</h3>
                <p className="text-xs text-muted-foreground">{tx("core")}</p>
                <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground"><BadgeCheck className="size-4" aria-hidden="true" /> {svcName(p.core)}</p>
                {p.extra.length > 0 && (
                  <>
                    <p className="text-xs text-muted-foreground">{tx("alsoOffers")}</p>
                    <ul className="mt-1 flex flex-wrap gap-1.5">{p.extra.map((x) => <li key={x} className="rounded-full border px-2.5 py-0.5 text-sm">{svcName(x)}</li>)}</ul>
                  </>
                )}
              </section>

              {p.bundles.length > 0 && (
                <section aria-labelledby="pv-bundles">
                  <h3 id="pv-bundles" className="mb-2 font-semibold">{tx("bundles")}</h3>
                  <ul className="space-y-2">
                    {p.bundles.map((b) => (
                      <li key={b.id} className="rounded-xl border p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="font-medium">{b.name}</p>
                          <p className="text-sm font-semibold tabular-nums">{b.price ? `${b.price.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} ${pick(lang, ["EGP", "ج.م"])}` : tx("onQuote")}</p>
                        </div>
                        <p className="text-sm text-muted-foreground">{b.services.map(svcName).join(" + ")}</p>
                        {b.note && <p className="mt-1 text-sm">{b.note}</p>}
                        <Button size="sm" variant="secondary" className="mt-2" disabled={!p.available || me?.id === a.id} onClick={() => onQuote(a.id, b.services[0] ?? p.core, b.id)}>{tx("bundleReq")}</Button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {p.available && me?.id !== a.id && (
                <div className="rounded-2xl border p-3">
                  <ProviderAvailability provider={a} onVisit={(date, slot) => onVisit(a.id, date, slot)} onQuote={(date) => onQuote(a.id, p.core, "", date)} />
                </div>
              )}

              <section aria-labelledby="pv-price">
                <h3 id="pv-price" className="mb-1 font-semibold">{tx("pricing")}</h3>
                <p className="text-sm"><PriceLine a={a} /></p>
                {p.pricing.note && <p className="text-sm text-muted-foreground">{p.pricing.note}</p>}
                {p.payments.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{p.payments.map((id) => pick(lang, PAYMENT_METHODS.find((m) => m.id === id)?.label ?? [id, id])).join(" · ")}</p>}
              </section>

              <section aria-labelledby="pv-areas">
                <h3 id="pv-areas" className="mb-1 font-semibold">{tx("areas")}</h3>
                <p className="text-sm">{p.areas.map((g) => pick(lang, GOVERNORATES.find((x) => x.id === g)?.name ?? [g, g])).join(lang === "ar" ? "، " : ", ")}{p.address && ` · ${p.address}`}</p>
              </section>

              {p.about && (
                <section aria-labelledby="pv-about">
                  <h3 id="pv-about" className="mb-1 font-semibold">{tx("about")}</h3>
                  <p className="text-sm whitespace-pre-line">{p.about}</p>
                  {p.license && <p className="mt-1 text-xs text-muted-foreground">{pick(lang, ["Licence / register: ", "الترخيص / السجل: "])}{p.license}</p>}
                </section>
              )}

              {p.gallery.length > 0 && (
                <section aria-labelledby="pv-gal">
                  <h3 id="pv-gal" className="mb-2 font-semibold">{tx("gallery")}</h3>
                  <ul className="grid grid-cols-3 gap-2">
                    {p.gallery.map((g) => (
                      <li key={g.id}>
                        <button type="button" onClick={() => setBig(g.src)} className="block w-full overflow-hidden rounded-lg border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" aria-label={g.caption || tx("gallery")}>
                          <img src={g.src} alt={g.caption} className="aspect-square w-full object-cover" loading="lazy" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section aria-labelledby="pv-rev">
                <h3 id="pv-rev" className="mb-2 font-semibold">{tx("reviews")}</h3>
                {score.count === 0 ? <p className="text-sm text-muted-foreground">{tx("noReviews")}</p> : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <ScoreBars score={score} />
                    <ul className="space-y-1 text-xs">
                      {ASPECTS.c2p.map((x) => score.aspects[x.id] !== undefined && (
                        <li key={x.id} className="flex justify-between gap-2"><span>{pick(lang, x.label)}</span><span className="font-medium tabular-nums">{score.aspects[x.id].toFixed(1)}</span></li>
                      ))}
                    </ul>
                  </div>
                )}
                <ul className="mt-4 space-y-3">
                  {reviews.map((r) => (
                    <li key={r.id} className="rounded-xl border p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium"><WhoName id={r.from} /></span>
                        <Stars value={r.stars} />
                      </div>
                      <p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB")}</p>
                      {r.comment && <p className="mt-1">{r.comment}</p>}
                      {r.reply && <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-xs"><span className="font-medium">{tx("reply")}:</span> {r.reply}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <div className="sticky bottom-0 flex gap-2 border-t bg-background/95 p-4 backdrop-blur">
              <Button className="flex-1" disabled={!p.available || me?.id === a.id} onClick={() => onQuote(a.id, p.core, "")}><Send className="size-4" /> {tx("quote")}</Button>
            </div>
            <Dialog open={!!big} onOpenChange={(o) => !o && setBig(null)}>
              <DialogContent className="max-w-3xl p-2">
                <DialogHeader className="sr-only"><DialogTitle>{tx("gallery")}</DialogTitle><DialogDescription>{p.business}</DialogDescription></DialogHeader>
                {big && <img src={big} alt="" className="w-full rounded-lg" />}
              </DialogContent>
            </Dialog>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const RQ = {
  title: ["Request a quote", "طلب عرض سعر"],
  titleN: ["Request quotes from {n} providers", "طلب عروض أسعار من {n} مقدمي خدمة"],
  desc: ["The provider replies with a price in your account. Nothing is booked until you accept.", "يرد مقدم الخدمة بسعر في حسابك. لا يتم الحجز حتى توافق."],
  service: ["Service", "الخدمة"],
  step: ["Finishing step (optional)", "مرحلة التشطيب (اختياري)"],
  noStep: ["Not tied to a step", "غير مرتبط بمرحلة"],
  details: ["What do you need?", "ما المطلوب؟"],
  detailsPh: ["Rooms, sizes, materials you have chosen, access times…", "الغرف والمقاسات والخامات المختارة ومواعيد الدخول…"],
  area: ["Area", "المنطقة"],
  start: ["Start by", "البدء قبل"],
  budget: ["Budget (EGP, optional)", "الميزانية (ج.م، اختياري)"],
  rooms: ["Attach my room list and sizes", "إرفاق قائمة غرفي ومقاساتها"],
  you: ["Your contact details", "بيانات التواصل"],
  name: ["Name", "الاسم"],
  phone: ["Phone", "الهاتف"],
  email: ["Email", "البريد الإلكتروني"],
  guestNote: ["Create an account to track replies and rate the provider afterwards.", "أنشئ حسابًا لمتابعة الردود وتقييم مقدم الخدمة بعد التنفيذ."],
  send: ["Send request", "إرسال الطلب"],
  cancel: ["Cancel", "إلغاء"],
  sent: ["Request sent. Replies and messages arrive in your account (with an email alert).", "تم إرسال الطلب. الردود والرسائل تصل لحسابك (مع تنبيه بالبريد)."],
  sentGuest: ["Request sent. The provider will contact you by phone or email.", "تم إرسال الطلب. سيتواصل معك مقدم الخدمة هاتفيًا أو بالبريد."],
  need: ["Describe the work (at least 10 characters).", "صف العمل المطلوب (١٠ أحرف على الأقل)."],
  needContact: ["Add your name and a phone number or email.", "أضف اسمك ورقم هاتف أو بريدًا إلكترونيًا."],
} satisfies Record<string, Bi>;

function RequestDialog({ req, onClose }: { req: { ids: string[]; service: string; bundle: string; start?: string } | null; onClose: () => void }) {
  const lang = useLang();
  const me = useMe();
  const rooms = useNook((s) => s.rooms);
  const services = useMarket((s) => s.services);
  const accounts = useMarket((s) => s.accounts);
  const [error, setError] = useState<string | null>(null);
  const tx = (k: keyof typeof RQ, n?: number) => pick(lang, RQ[k]).replace("{n}", String(n ?? ""));
  const providers = req ? accounts.filter((a) => req.ids.includes(a.id)) : [];
  const offered = [...new Set(providers.flatMap(providerServices))];
  const bundle = req?.bundle ? providers[0]?.provider?.bundles.find((b) => b.id === req.bundle) : undefined;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!req) return;
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    if (g("details").length < 10) { setError(tx("need")); return; }
    if (!me) return;
    const guest = undefined;
    const roomText = f.get("rooms") ? rooms.map((r) => `${r.name} ${r.width}×${r.length} m`).join("; ") : "";
    requestJobs(req.ids, { customerId: me?.id ?? null, guest, serviceId: g("service"), stepId: g("step"), bundleId: req.bundle, details: bundle ? `${bundle.name}: ${g("details")}` : g("details"), area: g("area"), startBy: g("start"), budget: g("budget"), rooms: roomText });
    toast.success(tx("sent"));
    setError(null);
    onClose();
  };

  return (
    <Dialog open={!!req} onOpenChange={(o) => { if (!o) { setError(null); onClose(); } }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{req && req.ids.length > 1 ? tx("titleN", req.ids.length) : tx("title")}</DialogTitle>
          <DialogDescription>{providers.map((p) => p.provider?.business).join(" · ")}{bundle ? ` — ${bundle.name}` : ""}. {tx("desc")}</DialogDescription>
        </DialogHeader>
        {req && !me && <AccountGate title={["Sign in to send your request.", "سجّل الدخول لإرسال طلبك."]} />}
        {req && me && (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="rq-service">{tx("service")}</Label>
                <select id="rq-service" name="service" defaultValue={req.service} className={cn(selectCls, "mt-1")}>
                  {offered.map((id) => <option key={id} value={id}>{pick(lang, services.find((s) => s.id === id)?.name ?? [id, id])}</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="rq-step">{tx("step")}</Label>
                <select id="rq-step" name="step" defaultValue={services.find((s) => s.id === req.service)?.steps[0] ?? ""} className={cn(selectCls, "mt-1")}>
                  <option value="">{tx("noStep")}</option>
                  {PLAN.map((s) => <option key={s.id} value={s.id}>{pick(lang, s.title)}</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="rq-details">{tx("details")}</Label>
              <Textarea id="rq-details" name="details" rows={4} required className="mt-1" placeholder={tx("detailsPh")} aria-invalid={error === tx("need") || undefined} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="rq-area">{tx("area")}</Label>
                <select id="rq-area" name="area" defaultValue={me?.area || providers[0]?.provider?.areas[0] || "cairo"} className={cn(selectCls, "mt-1")}>
                  {GOVERNORATES.map((g) => <option key={g.id} value={g.id}>{pick(lang, g.name)}</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="rq-start">{tx("start")}</Label>
                <Input id="rq-start" name="start" type="date" defaultValue={req.start ?? ""} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="rq-budget">{tx("budget")}</Label>
                <Input id="rq-budget" name="budget" inputMode="numeric" className="mt-1" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="rooms" defaultChecked className="size-4 accent-[var(--primary)]" /> {tx("rooms")} ({rooms.length})</label>

            {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>{tx("cancel")}</Button>
              <Button type="submit"><Send className="size-4" /> {tx("send")}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

const VD = {
  title: ["Book a site visit", "حجز معاينة"],
  desc: ["The provider inspects, measures and then sends a quotation.", "يعاين مقدم الخدمة ويقيس ثم يرسل عرض سعر."],
  when: ["When", "الموعد"],
  service: ["Service", "الخدمة"],
  details: ["What should they look at?", "ما المطلوب معاينته؟"],
  city: ["City / district", "المدينة / الحي"],
  gov: ["Governorate", "المحافظة"],
  fee: ["Visit fee", "رسوم المعاينة"],
  free: ["Free visit", "معاينة مجانية"],
  instant: ["This time is confirmed as soon as you book.", "يتم تأكيد هذا الموعد فور الحجز."],
  approval: ["The provider confirms or suggests another time.", "يؤكد مقدم الخدمة الموعد أو يقترح موعدًا آخر."],
  you: ["Your contact details", "بيانات التواصل"],
  name: ["Name", "الاسم"],
  phone: ["Phone", "الهاتف"],
  book: ["Book visit", "احجز المعاينة"],
  cancel: ["Cancel", "إلغاء"],
  needDetails: ["Describe what to inspect (at least 10 characters).", "صف المطلوب معاينته (١٠ أحرف على الأقل)."],
  needCity: ["Enter your city or district.", "أدخل المدينة أو الحي."],
  needContact: ["Add your name and phone number.", "أضف اسمك ورقم هاتفك."],
  taken: ["That time was just taken. Pick another one.", "تم حجز هذا الموعد للتو. اختر موعدًا آخر."],
  booked: ["Visit booked for {d}.", "تم حجز المعاينة يوم {d}."],
  requested: ["Visit requested for {d}. The provider will confirm.", "تم طلب المعاينة يوم {d}، وسيؤكد مقدم الخدمة."],
} satisfies Record<string, Bi>;

function VisitDialog({ v, onClose }: { v: { providerId: string; date: string; from: string; to: string } | null; onClose: () => void }) {
  const lang = useLang();
  const me = useMe();
  const accounts = useMarket((s) => s.accounts);
  const services = useMarket((s) => s.services);
  const jobs = useMarket((s) => s.jobs);
  const [err, setErr] = useState<string | null>(null);
  const p = v ? accounts.find((a) => a.id === v.providerId) : undefined;
  const tx = (k: keyof typeof VD, d?: string) => pick(lang, VD[k]).replace("{d}", d ?? "");
  const av = availOf(p);
  const when = v ? `${fmtDate(v.date, lang, { weekday: "long", day: "numeric", month: "long" })} · ${fmtTime(v.from, lang)}–${fmtTime(v.to, lang)}` : "";

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!v || !p) return;
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    if (g("details").length < 10) { setErr(tx("needDetails")); return; }
    if (!g("city")) { setErr(tx("needCity")); return; }
    if (!me) return;
    const guest = undefined;
    if (!visitSlots(p, busyOf(p, jobs), v.date).some((s) => s.from === v.from)) { setErr(tx("taken")); return; }
    requestJobs([p.id], {
      customerId: me?.id ?? null, guest, serviceId: g("service"), stepId: "", bundleId: "", details: `${g("details")}\n${g("city")}`, area: g("area"), startBy: v.date, budget: "", rooms: "",
      visit: { date: v.date, from: v.from, to: v.to, status: av.instant ? "confirmed" : "requested" },
    });
    toast.success(tx(av.instant ? "booked" : "requested", fmtDate(v.date, lang)));
    setErr(null);
    onClose();
  };

  return (
    <Dialog open={!!v && !!p} onOpenChange={(o) => { if (!o) { setErr(null); onClose(); } }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{tx("title")}</DialogTitle>
          <DialogDescription>{p?.provider?.business} · {tx("desc")}</DialogDescription>
        </DialogHeader>
        {v && p && !me && <AccountGate title={["Sign in to book the visit.", "سجّل الدخول لحجز المعاينة."]} />}
        {v && p && me && (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <p className="rounded-lg bg-violet-500/10 px-3 py-2 text-sm"><span className="font-medium">{tx("when")}:</span> {when}<br /><span className="text-muted-foreground">{av.visitFee ? `${tx("fee")}: ${av.visitFee.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} ${pick(lang, ["EGP", "ج.م"])}` : tx("free")} · {tx(av.instant ? "instant" : "approval")}</span></p>
            <div>
              <Label htmlFor="vd-service">{tx("service")}</Label>
              <select id="vd-service" name="service" defaultValue={p.provider!.core} className={cn(selectCls, "mt-1")}>
                {providerServices(p).map((id) => <option key={id} value={id}>{pick(lang, services.find((s) => s.id === id)?.name ?? [id, id])}</option>)}
              </select>
            </div>
            <div><Label htmlFor="vd-details">{tx("details")}</Label><Textarea id="vd-details" name="details" rows={3} maxLength={1000} className="mt-1" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label htmlFor="vd-area">{tx("gov")}</Label><select id="vd-area" name="area" defaultValue={me?.area || p.provider!.areas[0] || "cairo"} className={cn(selectCls, "mt-1")}>{GOVERNORATES.map((g) => <option key={g.id} value={g.id}>{pick(lang, g.name)}</option>)}</select></div>
              <div><Label htmlFor="vd-city">{tx("city")}</Label><Input id="vd-city" name="city" defaultValue={me?.city ?? ""} autoComplete="address-level2" className="mt-1" /></div>
            </div>

            {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>{tx("cancel")}</Button>
              <Button type="submit"><Clock className="size-4" /> {tx("book")}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
