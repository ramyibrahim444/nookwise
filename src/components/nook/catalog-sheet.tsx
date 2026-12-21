import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Columns3, ExternalLink, Info, Plus, RefreshCw, Replace, Search, Store, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ItemThumb, SurfaceThumb } from "@/components/nook/thumb";
import { catalogItem, isOutdoor, pick, variantOf, type Bi, type PlacedItem } from "@/lib/nook-catalog";
import { hasWallTiles, provider, sectionLabel, type Section } from "@/lib/nook-brands";
import type { Room } from "@/lib/nook-data";
import { allProducts, CATALOG_SECTIONS, kindsIn, merchantName, productForPick, surfaceNeed, type CatProduct, type SurfaceNeed } from "@/lib/nook-products";
import { BUILT_IN_DATE, ensureFeeds, isSurfaceSection, mergeFeeds, statusForProduct, useCatalogFeeds, useCompare, type FeedStatus } from "@/lib/catalog-providers";
import { projectGeo } from "@/lib/fp-quantities";
import { resolvePricing, TILE_SIZES } from "@/lib/pricing-config";
import { useMarket } from "@/lib/market-store";
import { findPros, useUi } from "@/lib/nook-ui";
import { useLang, useNook } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Catalogue — what local merchants sell", "الكتالوج — ما تبيعه المتاجر المحلية"],
  desc: ["Pick a product to see it in your room, the walk-through and the video. Pictures are 3D previews; prices are rough guides — confirm the model and price in the showroom.", "اختر منتجًا لتراه في غرفتك وفي الجولة والفيديو. الصور معاينات ثلاثية الأبعاد والأسعار تقديرية — أكّد الموديل والسعر في المعرض."],
  search: ["Search products, brands or colours", "ابحث عن منتجات أو ماركات أو ألوان"], all: ["All", "الكل"],
  merchant: ["Merchant", "المتجر"], anyM: ["All merchants", "كل المتاجر"], type: ["Type", "النوع"], anyT: ["All types", "كل الأنواع"],
  sort: ["Sort", "الترتيب"], sRel: ["Suggested", "مقترح"], sLow: ["Price: low to high", "السعر: الأقل أولًا"], sHigh: ["Price: high to low", "السعر: الأعلى أولًا"],
  count: ["{n} products", "{n} منتج"], more: ["Show more", "عرض المزيد"], none: ["No products match. Clear a filter or search for something else.", "لا توجد منتجات مطابقة. امسح فلترًا أو ابحث عن شيء آخر."],
  add: ["Add to room", "أضف للغرفة"], use: ["Use for selected", "استخدم للقطعة المحددة"],
  wall: ["Apply to walls", "طبّق على الحوائط"], floor: ["Apply to floor", "طبّق على الأرضية"], tile: ["Apply to wall tiles", "طبّق على سيراميك الحوائط"],
  noTile: ["Wall tiles show in bathrooms and kitchens.", "سيراميك الحوائط يظهر في الحمامات والمطابخ."],
  quote: ["Price on quotation", "السعر بعرض"], guide: ["Rough guide price", "سعر تقديري"], egp: ["EGP", "ج.م"], askStore: ["Price: ask the store", "السعر: اسأل المحل"],
  back: ["Back to catalogue", "رجوع للكتالوج"], colours: ["Colours", "الألوان"], sizes: ["Sizes", "المقاسات"], typeIs: ["Type", "النوع"],
  ask: ["Find shops and installers on Architectly", "ابحث عن متاجر وفنيين على اركيتكتلي"], askShop: ["Ask this shop for a quote", "اطلب عرض سعر من هذا المتجر"],
  shopNote: ["Quotes and orders go through your Architectly account so both sides have a record.", "العروض والطلبات تتم عبر حسابك على اركيتكتلي ليكون لدى الطرفين سجل."],
  pick: ["Choose a room first.", "اختر غرفة أولًا."], mine: ["Added by the shop", "أضافه المتجر"],
  brand: ["Brand", "الماركة"], allBrands: ["All brands", "كل الماركات"], collection: ["Collection", "المجموعة"], allCols: ["All collections", "كل المجموعات"],
  size: ["Size", "المقاس"], compare: ["Compare", "قارن"], comparing: ["In comparison", "في المقارنة"], compareN: ["Compare ({n})", "قارن ({n})"], clear: ["Clear", "مسح"],
  compareMax: ["You can compare up to 3 products.", "يمكنك مقارنة ٣ منتجات كحد أقصى."], compareTitle: ["Compare side by side", "مقارنة جنبًا إلى جنب"],
  compareEmpty: ["Tick “Compare” on up to 3 products to see them side by side.", "اختر «قارن» على ٣ منتجات كحد أقصى لتراها جنبًا إلى جنب."], remove: ["Remove from comparison", "إزالة من المقارنة"],
  applied: ["On this room now", "مطبّق على الغرفة الآن"], instant: ["Tap a colour or another design to switch it instantly in 3D.", "اضغط لونًا أو تصميمًا آخر لتغييره فورًا في العرض ثلاثي الأبعاد."],
  variants: ["Other designs in this collection", "تصميمات أخرى في هذه المجموعة"], page: ["Product page", "صفحة المنتج"], outStock: ["Out of stock online", "غير متوفر أونلاين"],
  refresh: ["Refresh live prices", "تحديث الأسعار المباشرة"], tileSize: ["Tile size for quantities", "مقاس البلاطة لحساب الكميات"],
  failNote: ["Couldn't reach {src} ({err}). Showing {what}.", "تعذر الوصول إلى {src} ({err}). يتم عرض {what}."], failCached: ["prices cached on {d}", "الأسعار المحفوظة بتاريخ {d}"], failBuilt: ["the built-in price list", "قائمة الأسعار المدمجة"],
  picture: ["Picture", "الصورة"], priceRow: ["Price", "السعر"], boxRow: ["Box", "الكرتونة"], status: ["Price source", "مصدر السعر"],
} as const;
type TxKey = keyof typeof TX;
type Tx = (k: TxKey, v?: Record<string, string | number>) => string;

const Q = {
  floorArea: ["Floor area (net)", "مساحة الأرضية (صافي)"], bathFull: ["Bathroom walls, full height (net)", "حوائط الحمام بالارتفاع الكامل (صافي)"], bathHalf: ["Bathroom walls to 1.2 m (net)", "حوائط الحمام حتى ١٫٢ م (صافي)"],
  splash: ["Splash-back ≈ 0.65 m × longest wall", "الباك سبلاش ≈ ٠٫٦٥ م × أطول حائط"], paintArea: ["Walls + ceiling (net)", "الحوائط + السقف (صافي)"],
  waste: ["+ waste {p}%", "+ هالك {p}%"], gross: ["Total with waste", "الإجمالي بالهالك"], boxes: ["Boxes", "كراتين"], perBox: ["{n} pcs · {m} m² per box", "{n} قطعة · {m} م² بالكرتونة"],
  buy: ["m² to buy", "م² للشراء"], buckets: ["Buckets", "بستلات"], cover: ["{c} m² per bucket, 2 coats", "{c} م² للبستلة، وجهين"], cost: ["Estimated cost", "التكلفة التقديرية"],
  none: ["No area of this kind in this room.", "لا توجد مساحة من هذا النوع في هذه الغرفة."], m2: ["m²", "م²"], ask: ["ask the store", "اسأل المحل"],
  title: ["For this room", "لهذه الغرفة"],
} as const satisfies Record<string, Bi>;

const CHIP: Record<FeedStatus["state"], Bi> = {
  live: ["Live", "مباشر"], cached: ["Cached", "محفوظ"], "built-in": ["Built-in list", "القائمة المدمجة"], loading: ["Updating…", "جارٍ التحديث…"], off: ["Off", "متوقف"],
};
const fmtDate = (iso: string | undefined, lang: "en" | "ar") => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? "" : new Date(t).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
};
const fmtN = (n: number, lang: "en" | "ar", d = 0) => n.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 });

/** Where a price comes from: Live / Cached · last updated / Built-in list. */
export function FeedStatusChip({ status, lang, className }: { status: FeedStatus; lang: "en" | "ar"; className?: string }) {
  const d = fmtDate(status.updatedAt ?? status.fetchedAt, lang);
  const label = status.state === "cached" ? pick(lang, ["Cached · last updated {d}", "محفوظ · آخر تحديث {d}"]).replace("{d}", d)
    : status.state === "live" ? pick(lang, ["Live · price updated {d}", "مباشر · السعر محدث {d}"]).replace("{d}", d)
    : status.state === "built-in" ? `${pick(lang, CHIP["built-in"])}${d ? ` · ${d}` : ""}` : pick(lang, CHIP[status.state]);
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] leading-tight", status.state === "live" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : status.state === "cached" ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300" : "bg-muted text-muted-foreground", className)}
      title={status.error ? `${label} — ${status.error}` : label}>
      <span className={cn("size-1.5 shrink-0 rounded-full", status.state === "live" ? "bg-emerald-500" : status.state === "cached" ? "bg-amber-500" : status.state === "loading" ? "animate-pulse bg-sky-500" : "bg-muted-foreground/60")} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Area, waste, boxes or buckets and cost of a surface product for one room. */
export function QuantityBox({ need, room, bathFull, lang, className }: { need: SurfaceNeed; room: Room; bathFull: boolean; lang: "en" | "ar"; className?: string }) {
  const t = (k: keyof typeof Q, v?: Record<string, string | number>) => pick(lang, Q[k]).replace(/\{(\w+)\}/g, (_, x: string) => String(v?.[x] ?? ""));
  const areaLabel = need.surface === "floor" ? t("floorArea") : need.surface === "wall" ? t("paintArea") : room.type === "kitchen" ? t("splash") : bathFull ? t("bathFull") : t("bathHalf");
  if (need.area <= 0) return <p className={cn("rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground", className)}>{t("none")}</p>;
  const row = (k: string, v: string, strong = false) => (
    <div className="flex items-baseline justify-between gap-2"><dt className="text-muted-foreground">{k}</dt><dd className={cn("text-end tabular-nums", strong && "font-medium text-foreground")}>{v}</dd></div>
  );
  const egp = pick(lang, ["EGP", "ج.م"]);
  return (
    <dl className={cn("space-y-1 rounded-lg bg-muted/50 p-2.5 text-xs", className)} aria-label={t("title")}>
      <p className="font-medium text-foreground">{t("title")} · {room.name}</p>
      {row(areaLabel, `${fmtN(need.area, lang, 2)} ${t("m2")}`)}
      {row(t("waste", { p: fmtN(need.waste * 100, lang) }), `${fmtN(need.gross, lang, 2)} ${t("m2")}`)}
      {need.buckets !== undefined ? <>
        {row(t("buckets"), fmtN(need.buckets, lang), true)}
        <p className="text-[10px] text-muted-foreground">{t("cover", { c: fmtN(need.cover ?? 0, lang) })}</p>
      </> : need.boxes !== undefined ? <>
        {row(t("boxes"), fmtN(need.boxes, lang), true)}
        <p className="text-[10px] text-muted-foreground">{t("perBox", { n: fmtN(need.perBox ?? 0, lang), m: fmtN(need.boxM2 ?? 0, lang, 2) })}</p>
        {row(t("buy"), fmtN(need.buyM2 ?? 0, lang, 2))}
      </> : need.buyM2 !== undefined && row(t("buy"), fmtN(need.buyM2, lang, 1))}
      {row(t("cost"), need.low !== null ? `${fmtN(need.low, lang)}${need.high !== null && need.high !== need.low ? `–${fmtN(need.high, lang)}` : ""} ${egp}` : t("ask"), true)}
    </dl>
  );
}

const PAGE = 24;
const sectionFor = (room?: Room): Section => (!room ? "furniture" : room.type === "kitchen" ? "kitchen" : room.type === "bathroom" || room.type === "laundry" ? "sanitary" : isOutdoor(room.type) ? "outdoor" : room.type === "stairs" ? "stairs" : room.type === "elevator" ? "elevator" : "furniture");
const sizeOk = (v: string): [number, number] | undefined => { const t = TILE_SIZES.find((x) => x.id === v); return t ? [Math.max(t.w, t.h), Math.min(t.w, t.h)] : undefined; };

interface Props {
  room: Room | undefined;
  selected: PlacedItem | undefined;
  onAdd: (p: CatProduct, color?: string) => void;
  onUse: (itemId: string, p: CatProduct, color?: string) => void;
  onSurface: (p: CatProduct, hex: string) => void;
}

export function CatalogSheet(props: Props) {
  const open = useUi((s) => s.catalog);
  const set = useUi((s) => s.set);
  return (
    <Sheet open={!!open} onOpenChange={(o) => { if (!o) set({ catalog: null }); }}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-3xl xl:max-w-5xl">
        {open && <CatalogBody key={JSON.stringify(open)} {...props} start={open} />}
      </SheetContent>
    </Sheet>
  );
}

function CatalogBody({ room, selected, onAdd, onUse, onSurface, start }: Props & { start: NonNullable<ReturnType<typeof useUi.getState>["catalog"]> }) {
  const lang = useLang();
  const tx: Tx = (k, v) => pick(lang, TX[k]).replace(/\{(\w+)\}/g, (_, x: string) => String(v?.[x] ?? ""));
  const products = useMarket((s) => s.products);
  const merchants = useMarket((s) => s.merchants);
  const hidden = useMarket((s) => s.settings.hiddenProducts);
  const configs = useCatalogFeeds((s) => s.configs);
  const status = useCatalogFeeds((s) => s.status);
  const feeds = useCatalogFeeds((s) => s.feeds);
  const refresh = useCatalogFeeds((s) => s.refresh);
  const all = useMemo(() => mergeFeeds(allProducts(products, hidden), configs, feeds, hidden), [products, hidden, configs, feeds]);
  const { rooms, plans, answers, pricing } = useNook();
  const geo = useMemo(() => (room ? projectGeo(rooms, plans).rooms[room.id] ?? null : null), [rooms, plans, room]);
  const waste = useMemo(() => resolvePricing(undefined, pricing).waste, [pricing]);
  const bathFull = (answers?.bathWalls ?? "full") === "full";
  const compare = useCompare((s) => s.ids);
  const [section, setSection] = useState<Section | "">((start.section as Section | undefined) ?? sectionFor(room));
  const [kind, setKind] = useState(start.kind ?? "");
  const [merchant, setMerchant] = useState("");
  const [collection, setCollection] = useState("");
  const [q, setQ] = useState(start.q ?? "");
  const [sort, setSort] = useState<"rel" | "low" | "high">("rel");
  const [shown, setShown] = useState(PAGE);
  const [detail, setDetail] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const target = start.itemId && selected?.id === start.itemId ? selected : selected;
  const surfaceMode = isSurfaceSection(section);
  useEffect(() => { ensureFeeds(); }, []);

  const qn = q.trim().toLowerCase();
  const inSection = all.filter((p) => !section || p.section === section);
  const ofBrand = inSection.filter((p) => !merchant || p.merchant === merchant);
  const list = ofBrand
    .filter((p) => (!kind || p.kind === kind) && (!collection || p.collection?.[0] === collection))
    .filter((p) => !qn || [...p.name, ...merchantName(p.merchant, merchants), ...(catalogItem(p.kind)?.label ?? []), ...(p.collection ?? []), ...p.colors.flatMap((c) => c.name)].some((x) => x.toLowerCase().includes(qn)))
    .sort((a, b) => (sort === "rel" ? 0 : sort === "low" ? (a.price?.[0] ?? 1e12) - (b.price?.[0] ?? 1e12) : (b.price?.[1] ?? -1) - (a.price?.[1] ?? -1)));
  const merchantsHere = [...new Set(inSection.map((p) => p.merchant))];
  const collectionsHere = surfaceMode ? [...new Map(ofBrand.filter((p) => p.collection).map((p) => [p.collection![0], p.collection!])).values()] : [];
  const kindsHere = section ? kindsIn(section).filter((k) => inSection.some((p) => p.kind === k)) : [];
  const d = detail ? all.find((p) => p.id === detail) : undefined;
  const compared = compare.map((id) => all.find((p) => p.id === id)).filter((p): p is CatProduct => !!p);
  const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
  const chipCls = (on: boolean) => cn("shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted");

  // Feeds behind this section, and a non-blocking note when one failed.
  const sourcesHere = configs.filter((c) => c.kind === "feed" && c.enabled && (!section || c.sections.includes(section as Section)) && (!merchant || c.merchant === merchant));
  const failed = sourcesHere.filter((c) => status[c.id]?.error && status[c.id]?.state !== "loading");
  const loading = sourcesHere.some((c) => status[c.id]?.state === "loading");

  const close = () => useUi.getState().set({ catalog: null });
  const pickOf = (p: CatProduct) => (room && p.surface ? room.finish?.[p.surface] : undefined);
  const isApplied = (p: CatProduct) => productForPick(all, pickOf(p))?.id === p.id;
  /** Apply a surface and keep the sheet open, so colours and designs can be switched in place. */
  const applyKeep = (p: CatProduct, hex: string) => {
    if (!room) return;
    const cur = useUi.getState().catalog;
    onSurface(p, hex);
    if (cur) useUi.getState().set({ catalog: cur });
  };
  const act = (p: CatProduct, color?: string) => {
    if (!room) return;
    if (p.kind === "surface") onSurface(p, color ?? p.colors[0]?.hex ?? "#ffffff");
    else if (target && target.kind === p.kind) onUse(target.id, p, color);
    else onAdd(p, color);
  };
  const actLabel = (p: CatProduct) => (p.kind === "surface" ? tx(p.surface === "wall" ? "wall" : p.surface === "floor" ? "floor" : "tile") : target && target.kind === p.kind ? tx("use") : tx("add"));
  const actDisabled = (p: CatProduct) => !room || (p.kind === "surface" && p.surface === "tile" && !hasWallTiles(room.type));
  const price = (p: CatProduct) => (p.price ? `${fmtN(p.price[0], lang)}${p.price[1] !== p.price[0] ? `–${fmtN(p.price[1], lang)}` : ""} ${tx("egp")} / ${pick(lang, p.unit)}` : p.kind === "surface" ? tx("askStore") : tx("quote"));
  const toggleCompare = (id: string) => { if (!useCompare.getState().toggle(id)) toast.info(tx("compareMax")); };
  const needFor = (p: CatProduct, size?: [number, number]) => (room && p.kind === "surface" ? surfaceNeed(p, room, geo, answers, waste, size) : null);
  const resetFilters = () => { setKind(""); setMerchant(""); setCollection(""); setShown(PAGE); };

  return (
    <>
      <SheetHeader className="border-b p-4 pb-3">
        <SheetTitle className="font-display text-xl">{tx("title")}</SheetTitle>
        <SheetDescription className="text-xs">{tx("desc")}</SheetDescription>
        {!d && !comparing && (
          <div className="mt-2 space-y-2">
            <label className="relative block">
              <span className="sr-only">{tx("search")}</span>
              <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder={tx("search")} className={cn(sel, "w-full ps-8")} />
            </label>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label={tx("type")}>
              {(["", ...CATALOG_SECTIONS] as const).map((s) => (
                <button key={s || "all"} type="button" aria-pressed={section === s} onClick={() => { setSection(s); resetFilters(); }} className={chipCls(section === s)}>
                  {s ? pick(lang, sectionLabel[s]) : tx("all")}
                </button>
              ))}
            </div>
            {surfaceMode && (
              <>
                <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label={tx("brand")}>
                  <button type="button" aria-pressed={merchant === ""} onClick={() => { setMerchant(""); setCollection(""); setShown(PAGE); }} className={chipCls(merchant === "")}>{tx("allBrands")}</button>
                  {merchantsHere.map((m) => (
                    <button key={m} type="button" aria-pressed={merchant === m} onClick={() => { setMerchant(m); setCollection(""); setShown(PAGE); }} className={chipCls(merchant === m)}>{pick(lang, merchantName(m, merchants))}</button>
                  ))}
                </div>
                {collectionsHere.length > 1 && (
                  <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label={tx("collection")}>
                    <button type="button" aria-pressed={collection === ""} onClick={() => { setCollection(""); setShown(PAGE); }} className={cn(chipCls(collection === ""), "rounded-md")}>{tx("allCols")}</button>
                    {collectionsHere.map((c) => (
                      <button key={c[0]} type="button" aria-pressed={collection === c[0]} onClick={() => { setCollection(c[0]); setShown(PAGE); }} className={cn(chipCls(collection === c[0]), "rounded-md")}>{pick(lang, c)}</button>
                    ))}
                  </div>
                )}
              </>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {!surfaceMode && (
                <select aria-label={tx("merchant")} className={sel} value={merchant} onChange={(e) => { setMerchant(e.target.value); setShown(PAGE); }}>
                  <option value="">{tx("anyM")}</option>
                  {merchantsHere.map((m) => <option key={m} value={m}>{pick(lang, merchantName(m, merchants))}</option>)}
                </select>
              )}
              {kindsHere.length > 1 && (
                <select aria-label={tx("type")} className={sel} value={kind} onChange={(e) => { setKind(e.target.value); setShown(PAGE); }}>
                  <option value="">{tx("anyT")}</option>
                  {kindsHere.map((k) => <option key={k} value={k}>{pick(lang, catalogItem(k)!.label)}</option>)}
                </select>
              )}
              <select aria-label={tx("sort")} className={sel} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                <option value="rel">{tx("sRel")}</option><option value="low">{tx("sLow")}</option><option value="high">{tx("sHigh")}</option>
              </select>
              {surfaceMode && sourcesHere.length > 0 && (
                <Button size="icon" variant="ghost" className="size-9" aria-label={tx("refresh")} title={tx("refresh")} disabled={loading} onClick={() => void refresh(undefined, true)}>
                  <RefreshCw className={cn("size-4", loading && "animate-spin")} />
                </Button>
              )}
              <span className="ms-auto text-xs text-muted-foreground" aria-live="polite">{tx("count", { n: list.length })}</span>
            </div>
            {surfaceMode && (
              <div className="flex flex-wrap items-center gap-1.5" aria-label={tx("status")}>
                {sourcesHere.map((c) => <FeedStatusChip key={c.id} status={status[c.id] ?? { state: "built-in" }} lang={lang} className="max-w-64" />)}
                {sourcesHere.length === 0 && <FeedStatusChip status={{ state: "built-in", updatedAt: BUILT_IN_DATE }} lang={lang} />}
              </div>
            )}
            {surfaceMode && failed.map((c) => (
              <p key={c.id} role="status" className="flex items-start gap-1.5 rounded-md bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-300">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                {tx("failNote", { src: pick(lang, c.name), err: status[c.id]!.error!, what: status[c.id]!.state === "cached" ? tx("failCached", { d: fmtDate(status[c.id]!.updatedAt, lang) }) : tx("failBuilt") })}
              </p>
            ))}
          </div>
        )}
      </SheetHeader>

      <div className="flex-1 overflow-y-auto p-4">
        {!room && <p className="mb-3 rounded-lg bg-muted p-2 text-sm">{tx("pick")}</p>}
        {comparing ? (
          <CompareView items={compared} lang={lang} tx={tx} price={price} room={room} bathFull={bathFull} merchants={merchants} status={status} needFor={needFor}
            isApplied={isApplied} actLabel={actLabel} actDisabled={actDisabled} onBack={() => setComparing(false)} onOpen={(id) => { setComparing(false); setDetail(id); }}
            onRemove={(id) => toggleCompare(id)} onApply={(p) => applyKeep(p, pickOf(p)?.c && p.colors.some((c) => c.hex === pickOf(p)?.c) ? pickOf(p)!.c : p.colors[0]?.hex ?? "#ffffff")} />
        ) : d && d.kind === "surface" ? (
          <SurfaceDetail key={d.id} p={d} all={all} lang={lang} tx={tx} price={price(d)} merchant={pick(lang, merchantName(d.merchant, merchants))} actLabel={actLabel(d)} disabled={actDisabled(d)}
            noTile={d.surface === "tile" && !!room && !hasWallTiles(room.type)} status={statusForProduct(d, status)} applied={isApplied(d)} current={pickOf(d)?.c} room={room} bathFull={bathFull}
            inCompare={compare.includes(d.id)} onCompare={() => toggleCompare(d.id)} needFor={needFor}
            onBack={() => setDetail(null)} onApply={(hex) => applyKeep(d, hex)}
            onVariant={(v) => { setDetail(v.id); if (isApplied(d)) { const c = pickOf(d)?.c; applyKeep(v, v.colors.some((x) => x.hex === c) ? c! : v.colors[0]?.hex ?? "#ffffff"); } }}
            onAsk={() => { close(); if (d.owner) useUi.getState().set({ view: "services", providerId: d.owner }); else findPros({ cat: "shops" }); }} />
        ) : d ? (
          <ProductDetail p={d} lang={lang} tx={tx} price={price(d)} merchant={pick(lang, merchantName(d.merchant, merchants))} actLabel={actLabel(d)} disabled={actDisabled(d)} noTile={false}
            onBack={() => setDetail(null)} onAct={(c) => act(d, c)} onAsk={() => { close(); if (d.owner) useUi.getState().set({ view: "services", providerId: d.owner }); else findPros({ cat: "shops" }); }} />
        ) : list.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{tx("none")}</p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {list.slice(0, shown).map((p) => {
                const st = p.kind === "surface" ? statusForProduct(p, status) : null;
                const on = compare.includes(p.id);
                return (
                  <li key={p.id} className={cn("flex flex-col overflow-hidden rounded-xl border bg-card", p.kind === "surface" && isApplied(p) && "ring-2 ring-primary")}>
                    <button type="button" className="text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" onClick={() => setDetail(p.id)} aria-label={`${pick(lang, p.name)} — ${pick(lang, merchantName(p.merchant, merchants))}`}>
                      {p.kind === "surface"
                        ? <SurfaceThumb tex={p.tex} hex={p.colors[0]?.hex ?? "#dddddd"} image={p.image} alt="" className="rounded-none" />
                        : <ItemThumb spec={{ kind: p.kind, variant: p.variant, color: p.colors[0]?.hex }} image={p.image} alt="" className="rounded-none" />}
                      <span className="block space-y-0.5 p-2">
                        <span className="line-clamp-2 text-sm leading-tight font-medium">{pick(lang, p.name)}</span>
                        <span className="block truncate text-xs text-muted-foreground">{pick(lang, merchantName(p.merchant, merchants))}{p.custom ? ` · ${tx("mine")}` : ""}</span>
                        {p.kind === "surface" && (p.collection || p.sizeCm) && (
                          <span className="block truncate text-[11px] text-muted-foreground">{[p.collection && pick(lang, p.collection), p.sizeCm && `${p.sizeCm[0]}×${p.sizeCm[1]}`].filter(Boolean).join(" · ")}</span>
                        )}
                        <span className="block text-xs font-medium tabular-nums">{price(p)}</span>
                        {st && <FeedStatusChip status={st} lang={lang} />}
                        {p.inStock === false && <span className="block text-[10px] text-amber-700 dark:text-amber-400">{tx("outStock")}</span>}
                      </span>
                    </button>
                    {p.colors.length > 1 && (
                      <span className="flex flex-wrap gap-1 px-2" aria-hidden="true">
                        {p.colors.slice(0, 7).map((c) => <span key={c.hex} className="size-3.5 rounded-full border" style={{ background: c.hex }} />)}
                        {p.colors.length > 7 && <span className="text-[10px] text-muted-foreground">+{p.colors.length - 7}</span>}
                      </span>
                    )}
                    <div className="mt-auto space-y-1.5 p-2">
                      {p.kind === "surface" && (
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                          <input type="checkbox" className="size-3.5 accent-primary" checked={on} onChange={() => toggleCompare(p.id)} />
                          {tx("compare")}
                        </label>
                      )}
                      <Button size="sm" variant={target && target.kind === p.kind ? "default" : "secondary"} className="h-8 w-full text-xs" disabled={actDisabled(p)} onClick={() => act(p)}>
                        {target && target.kind === p.kind ? <Replace className="size-3.5" /> : <Plus className="size-3.5" />} {actLabel(p)}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {list.length > shown && <div className="mt-4 text-center"><Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>{tx("more")}</Button></div>}
          </>
        )}
      </div>

      {/* Bottom action bar: comparison (and, on phones, the main action of an open surface product). */}
      {(compare.length > 0 || (d && d.kind === "surface")) && !comparing && (
        <div className="flex items-center gap-2 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {d && d.kind === "surface" && (
            <Button className="flex-1 sm:hidden" disabled={actDisabled(d)} onClick={() => applyKeep(d, pickOf(d)?.c && d.colors.some((c) => c.hex === pickOf(d)?.c) ? pickOf(d)!.c : d.colors[0]?.hex ?? "#ffffff")}>
              {isApplied(d) ? <Check className="size-4" /> : <Plus className="size-4" />} {isApplied(d) ? tx("applied") : actLabel(d)}
            </Button>
          )}
          {compare.length > 0 && (
            <>
              <Button variant={d ? "outline" : "default"} className={cn(!d && "flex-1 sm:flex-none")} onClick={() => setComparing(true)}><Columns3 className="size-4" /> {tx("compareN", { n: compare.length })}</Button>
              <Button variant="ghost" className="hidden sm:inline-flex" onClick={() => useCompare.getState().clear()}>{tx("clear")}</Button>
            </>
          )}
        </div>
      )}
    </>
  );
}

function SurfaceDetail({ p, all, lang, tx, price, merchant, actLabel, disabled, noTile, status, applied, current, room, bathFull, inCompare, onCompare, needFor, onBack, onApply, onVariant, onAsk }: {
  p: CatProduct; all: CatProduct[]; lang: "en" | "ar"; tx: Tx; price: string; merchant: string; actLabel: string; disabled: boolean; noTile: boolean; status: FeedStatus;
  applied: boolean; current: string | undefined; room: Room | undefined; bathFull: boolean; inCompare: boolean; onCompare: () => void;
  needFor: (p: CatProduct, size?: [number, number]) => SurfaceNeed | null; onBack: () => void; onApply: (hex: string) => void; onVariant: (v: CatProduct) => void; onAsk: () => void;
}) {
  const [color, setColor] = useState(applied && current && p.colors.some((c) => c.hex === current) ? current : p.colors[0]?.hex ?? "#dddddd");
  const [size, setSize] = useState(p.surface === "wall" ? "" : "60x60");
  const variants = all.filter((x) => x.id !== p.id && x.kind === "surface" && x.merchant === p.merchant && x.section === p.section && (p.collection ? x.collection?.[0] === p.collection[0] : true)).slice(0, 12);
  const need = needFor(p, p.sizeCm ? undefined : sizeOk(size));
  const prov = provider(p.merchant);
  const choose = (hex: string) => { setColor(hex); if (applied) onApply(hex); };
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4 rtl:rotate-180" /> {tx("back")}</Button>
      <nav aria-label={tx("collection")} className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <span>{merchant}</span>{p.collection && <><span aria-hidden="true">›</span><span>{pick(lang, p.collection)}</span></>}<span aria-hidden="true">›</span><span className="text-foreground">{pick(lang, p.name)}</span>
      </nav>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-2">
          <SurfaceThumb tex={p.tex} hex={color} image={p.image} alt={pick(lang, p.name)} px={256} className="w-full border" />
          {p.image && <SurfaceThumb tex={p.tex} hex={color} alt="" px={128} className="size-20 border" />}
        </div>
        <div className="min-w-0 space-y-3">
          <div>
            <h3 className="font-display text-2xl leading-tight">{pick(lang, p.name)}</h3>
            {p.note && <p className="text-sm text-muted-foreground">{pick(lang, p.note)}</p>}
          </div>
          <div className="space-y-1">
            <p className="text-lg font-medium tabular-nums">{price}</p>
            <FeedStatusChip status={status} lang={lang} />
            {status.state === "cached" && <p className="text-xs text-amber-700 dark:text-amber-400">{pick(lang, ["The live source couldn't be reached — this is the last saved price.", "تعذر الوصول للمصدر المباشر — هذا آخر سعر محفوظ."])}</p>}
            {p.price && status.state !== "live" && <p className="text-xs text-muted-foreground">{tx("guide")}</p>}
            {p.inStock === false && <p className="text-xs text-amber-700 dark:text-amber-400">{tx("outStock")}</p>}
          </div>
          {p.colors.length > 0 && (
            <div>
              <p className="text-sm font-medium">{tx("colours")}</p>
              <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={tx("colours")}>
                {p.colors.map((s) => (
                  <button key={s.hex + s.name[0]} type="button" title={pick(lang, s.name)} aria-label={pick(lang, s.name)} aria-pressed={color === s.hex} onClick={() => choose(s.hex)}
                    className={cn("size-9 overflow-hidden rounded-full border shadow-inner focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", color === s.hex && "ring-2 ring-primary ring-offset-1")} style={{ background: s.hex }}>
                    {p.tex && p.tex !== "paint" && <SurfaceThumb tex={p.tex} hex={s.hex} alt="" px={48} className="size-full rounded-none" />}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{pick(lang, p.colors.find((x) => x.hex === color)?.name ?? ["", ""])}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={disabled} onClick={() => onApply(color)} variant={applied ? "secondary" : "default"} className="hidden sm:inline-flex">
              {applied ? <Check className="size-4" /> : <Plus className="size-4" />} {applied ? tx("applied") : actLabel}
            </Button>
            <Button variant="outline" aria-pressed={inCompare} onClick={onCompare}><Columns3 className="size-4" /> {inCompare ? tx("comparing") : tx("compare")}</Button>
            {p.url ? (
              <Button variant="ghost" asChild><a href={p.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" /> {tx("page")}</a></Button>
            ) : <Button variant="ghost" onClick={onAsk}><Store className="size-4" /> {p.owner ? tx("askShop") : tx("ask")}</Button>}
          </div>
          {applied && <p role="status" className="text-xs text-primary">{tx("instant")}</p>}
          {noTile && <p className="text-xs text-muted-foreground">{tx("noTile")}</p>}
          {room && p.surface !== "wall" && !p.sizeCm && (
            <label className="flex flex-wrap items-center gap-2 text-xs">
              <span>{tx("tileSize")}</span>
              <select className="h-8 rounded-md border border-input bg-background px-2 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" value={size} onChange={(e) => setSize(e.target.value)}>
                {TILE_SIZES.map((t) => <option key={t.id} value={t.id}>{t.w}×{t.h}</option>)}
              </select>
            </label>
          )}
          {need && room && <QuantityBox need={need} room={room} bathFull={bathFull} lang={lang} />}
          {variants.length > 0 && (
            <div>
              <p className="text-sm font-medium">{tx("variants")}</p>
              <ul className="mt-1 flex gap-2 overflow-x-auto pb-1">
                {variants.map((v) => (
                  <li key={v.id} className="w-24 shrink-0">
                    <button type="button" onClick={() => onVariant(v)} className="w-full rounded-lg border p-1 text-start text-[11px] leading-tight hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                      <SurfaceThumb tex={v.tex} hex={v.colors[0]?.hex ?? "#dddddd"} image={v.image} alt="" px={96} className="w-full" />
                      <span className="mt-1 line-clamp-2 block">{pick(lang, v.name)}</span>
                      <span className="block text-muted-foreground tabular-nums">{v.price ? `${fmtN(v.price[0], lang)}+` : "—"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="flex gap-1.5 text-xs text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> {tx("shopNote")}</p>
          {prov && <p className="rounded-lg bg-muted/50 p-2 text-xs">{pick(lang, prov.name)}: {pick(lang, prov.note)}</p>}
        </div>
      </div>
    </div>
  );
}

function CompareView({ items, lang, tx, price, room, bathFull, merchants, status, needFor, isApplied, actLabel, actDisabled, onBack, onOpen, onRemove, onApply }: {
  items: CatProduct[]; lang: "en" | "ar"; tx: Tx; price: (p: CatProduct) => string; room: Room | undefined; bathFull: boolean;
  merchants: ReturnType<typeof useMarket.getState>["merchants"]; status: Record<string, FeedStatus>; needFor: (p: CatProduct) => SurfaceNeed | null;
  isApplied: (p: CatProduct) => boolean; actLabel: (p: CatProduct) => string; actDisabled: (p: CatProduct) => boolean;
  onBack: () => void; onOpen: (id: string) => void; onRemove: (id: string) => void; onApply: (p: CatProduct) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4 rtl:rotate-180" /> {tx("back")}</Button>
        <h3 className="font-display text-lg">{tx("compareTitle")}</h3>
        {items.length > 0 && <Button variant="ghost" size="sm" className="ms-auto" onClick={() => useCompare.getState().clear()}>{tx("clear")}</Button>}
      </div>
      {items.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">{tx("compareEmpty")}</p> : (
        <div className="-mx-4 overflow-x-auto px-4">
          <ul className="grid min-w-max auto-cols-[minmax(9.5rem,1fr)] grid-flow-col gap-3 sm:min-w-0">
            {items.map((p) => {
              const need = needFor(p);
              const box = need?.boxM2 ? `${fmtN(need.boxM2, lang, 2)} ${pick(lang, Q.m2)} · ${fmtN(need.perBox ?? 0, lang)} ${pick(lang, ["pcs", "قطعة"])}` : need?.cover ? `${fmtN(need.cover, lang)} ${pick(lang, Q.m2)} / ${pick(lang, ["bucket", "بستلة"])}` : "—";
              return (
                <li key={p.id} className={cn("flex flex-col gap-2 rounded-xl border bg-card p-2", isApplied(p) && "ring-2 ring-primary")}>
                  <div className="relative">
                    <button type="button" className="block w-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" onClick={() => onOpen(p.id)} aria-label={pick(lang, p.name)}>
                      <SurfaceThumb tex={p.tex} hex={p.colors[0]?.hex ?? "#dddddd"} image={p.image} alt="" px={160} className="w-full" />
                    </button>
                    <Button size="icon" variant="secondary" className="absolute end-1 top-1 size-7 rounded-full" aria-label={`${tx("remove")}: ${pick(lang, p.name)}`} onClick={() => onRemove(p.id)}><X className="size-3.5" /></Button>
                  </div>
                  <dl className="space-y-1 text-xs">
                    <div><dt className="sr-only">{tx("brand")}</dt><dd className="text-muted-foreground">{pick(lang, merchantName(p.merchant, merchants))}</dd></div>
                    <div><dt className="sr-only">{tx("collection")}</dt><dd className="line-clamp-2 text-sm font-medium leading-tight">{pick(lang, p.name)}</dd></div>
                    <div className="flex justify-between gap-1"><dt className="text-muted-foreground">{tx("collection")}</dt><dd className="text-end">{p.collection ? pick(lang, p.collection) : "—"}</dd></div>
                    <div className="flex justify-between gap-1"><dt className="text-muted-foreground">{tx("size")}</dt><dd className="text-end tabular-nums">{p.sizeCm ? `${p.sizeCm[0]}×${p.sizeCm[1]}` : "—"}</dd></div>
                    <div><dt className="text-muted-foreground">{tx("priceRow")}</dt><dd className="font-medium tabular-nums">{price(p)}</dd></div>
                    <div><dt className="sr-only">{tx("status")}</dt><dd><FeedStatusChip status={statusForProduct(p, status)} lang={lang} /></dd></div>
                    <div className="flex justify-between gap-1"><dt className="text-muted-foreground">{tx("boxRow")}</dt><dd className="text-end tabular-nums">{box}</dd></div>
                  </dl>
                  {need && room && <QuantityBox need={need} room={room} bathFull={bathFull} lang={lang} className="mt-auto" />}
                  <Button size="sm" className="h-8 text-xs" variant={isApplied(p) ? "secondary" : "default"} disabled={actDisabled(p)} onClick={() => onApply(p)}>
                    {isApplied(p) ? <Check className="size-3.5" /> : <Plus className="size-3.5" />} {isApplied(p) ? tx("applied") : actLabel(p)}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProductDetail({ p, lang, tx, price, merchant, actLabel, disabled, noTile, onBack, onAct, onAsk }: {
  p: CatProduct; lang: "en" | "ar"; tx: Tx; price: string; merchant: string; actLabel: string; disabled: boolean; noTile: boolean;
  onBack: () => void; onAct: (color?: string) => void; onAsk: () => void;
}) {
  const [color, setColor] = useState(p.colors[0]?.hex);
  const c = p.kind === "surface" ? undefined : catalogItem(p.kind);
  const v = variantOf(c, p.variant);
  const sizes = v?.sizes ?? c?.sizes ?? [];
  const prov = provider(p.merchant);
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4 rtl:rotate-180" /> {tx("back")}</Button>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {p.kind === "surface"
          ? <SurfaceThumb tex={p.tex} hex={color ?? "#dddddd"} image={p.image} alt={pick(lang, p.name)} px={256} className="w-full border" />
          : <ItemThumb spec={{ kind: p.kind, variant: p.variant, color }} image={p.image} alt={pick(lang, p.name)} className="w-full border" />}
        <div className="space-y-3">
          <div>
            <p className="text-sm text-muted-foreground">{merchant}</p>
            <h3 className="font-display text-2xl leading-tight">{pick(lang, p.name)}</h3>
            {v && <p className="text-sm">{tx("typeIs")}: {pick(lang, v.label)}</p>}
            {p.note && <p className="text-sm text-muted-foreground">{pick(lang, p.note)}</p>}
          </div>
          <p className="text-lg font-medium tabular-nums">{price}</p>
          {p.price && <p className="-mt-2 text-xs text-muted-foreground">{tx("guide")}</p>}
          {p.colors.length > 0 && (
            <div>
              <p className="text-sm font-medium">{tx("colours")}</p>
              <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={tx("colours")}>
                {p.colors.map((s) => (
                  <button key={s.hex} type="button" title={pick(lang, s.name)} aria-label={pick(lang, s.name)} aria-pressed={color === s.hex} onClick={() => setColor(s.hex)}
                    className={cn("size-8 rounded-full border shadow-inner", color === s.hex && "ring-2 ring-primary ring-offset-1")} style={{ background: s.hex }} />
                ))}
              </div>
              {color && <p className="mt-1 text-xs text-muted-foreground">{pick(lang, p.colors.find((x) => x.hex === color)?.name ?? ["", ""])}</p>}
            </div>
          )}
          {sizes.length > 0 && (
            <div>
              <p className="text-sm font-medium">{tx("sizes")}</p>
              <p className="text-sm text-muted-foreground">{sizes.map((s) => pick(lang, s.label)).join(" · ")}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={disabled} onClick={() => onAct(color)}><Plus className="size-4" /> {actLabel}</Button>
            <Button variant="outline" onClick={onAsk}><Store className="size-4" /> {p.owner ? tx("askShop") : tx("ask")}</Button>
          </div>
          {noTile && <p className="text-xs text-muted-foreground">{tx("noTile")}</p>}
          <p className="flex gap-1.5 text-xs text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> {tx("shopNote")}</p>
          {prov && <p className="rounded-lg bg-muted/50 p-2 text-xs">{pick(lang, prov.name)}: {pick(lang, prov.note)}</p>}
        </div>
      </div>
    </div>
  );
}
