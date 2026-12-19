import { useMemo, useState } from "react";
import { ArrowLeft, Info, Plus, Replace, Search, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ItemThumb, SurfaceThumb } from "@/components/nook/thumb";
import { catalogItem, isOutdoor, pick, variantOf, type PlacedItem } from "@/lib/nook-catalog";
import { hasWallTiles, provider, sectionLabel, type Section } from "@/lib/nook-brands";
import type { Room } from "@/lib/nook-data";
import { allProducts, CATALOG_SECTIONS, kindsIn, merchantName, type CatProduct } from "@/lib/nook-products";
import { useMarket } from "@/lib/market-store";
import { findPros, useUi } from "@/lib/nook-ui";
import { useLang } from "@/lib/nook-store";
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
  quote: ["Price on quotation", "السعر بعرض"], guide: ["Rough guide price", "سعر تقديري"], egp: ["EGP", "ج.م"],
  back: ["Back to catalogue", "رجوع للكتالوج"], colours: ["Colours", "الألوان"], sizes: ["Sizes", "المقاسات"], typeIs: ["Type", "النوع"],
  ask: ["Find shops and installers on Architectly", "ابحث عن متاجر وفنيين على اركيتكتلي"], askShop: ["Ask this shop for a quote", "اطلب عرض سعر من هذا المتجر"],
  shopNote: ["Quotes and orders go through your Architectly account so both sides have a record.", "العروض والطلبات تتم عبر حسابك على اركيتكتلي ليكون لدى الطرفين سجل."],
  pick: ["Choose a room first.", "اختر غرفة أولًا."], mine: ["Added by the shop", "أضافه المتجر"],
} as const;

const PAGE = 24;
const sectionFor = (room?: Room): Section => (!room ? "furniture" : room.type === "kitchen" ? "kitchen" : room.type === "bathroom" || room.type === "laundry" ? "sanitary" : isOutdoor(room.type) ? "outdoor" : room.type === "stairs" ? "stairs" : room.type === "elevator" ? "elevator" : "furniture");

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
  const tx = (k: keyof typeof TX, v?: Record<string, string | number>) => pick(lang, TX[k]).replace(/\{(\w+)\}/g, (_, x: string) => String(v?.[x] ?? ""));
  const products = useMarket((s) => s.products);
  const merchants = useMarket((s) => s.merchants);
  const hidden = useMarket((s) => s.settings.hiddenProducts);
  const all = useMemo(() => allProducts(products, hidden), [products, hidden]);
  const [section, setSection] = useState<Section | "">((start.section as Section | undefined) ?? sectionFor(room));
  const [kind, setKind] = useState(start.kind ?? "");
  const [merchant, setMerchant] = useState("");
  const [q, setQ] = useState(start.q ?? "");
  const [sort, setSort] = useState<"rel" | "low" | "high">("rel");
  const [shown, setShown] = useState(PAGE);
  const [detail, setDetail] = useState<string | null>(null);
  const target = start.itemId && selected?.id === start.itemId ? selected : selected;

  const qn = q.trim().toLowerCase();
  const inSection = all.filter((p) => !section || p.section === section);
  const list = inSection
    .filter((p) => (!kind || p.kind === kind) && (!merchant || p.merchant === merchant))
    .filter((p) => !qn || [...p.name, ...merchantName(p.merchant, merchants), ...(catalogItem(p.kind)?.label ?? []), ...p.colors.flatMap((c) => c.name)].some((x) => x.toLowerCase().includes(qn)))
    .sort((a, b) => (sort === "rel" ? 0 : sort === "low" ? (a.price?.[0] ?? 1e12) - (b.price?.[0] ?? 1e12) : (b.price?.[1] ?? -1) - (a.price?.[1] ?? -1)));
  const merchantsHere = [...new Set(inSection.map((p) => p.merchant))];
  const kindsHere = section ? kindsIn(section).filter((k) => inSection.some((p) => p.kind === k)) : [];
  const d = detail ? all.find((p) => p.id === detail) : undefined;
  const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

  const close = () => useUi.getState().set({ catalog: null });
  const act = (p: CatProduct, color?: string) => {
    if (!room) return;
    if (p.kind === "surface") onSurface(p, color ?? p.colors[0]?.hex ?? "#ffffff");
    else if (target && target.kind === p.kind) onUse(target.id, p, color);
    else onAdd(p, color);
  };
  const actLabel = (p: CatProduct) => (p.kind === "surface" ? tx(p.surface === "wall" ? "wall" : p.surface === "floor" ? "floor" : "tile") : target && target.kind === p.kind ? tx("use") : tx("add"));
  const actDisabled = (p: CatProduct) => !room || (p.kind === "surface" && p.surface === "tile" && !hasWallTiles(room.type));
  const price = (p: CatProduct) => (p.price ? `${p.price[0].toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}–${p.price[1].toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} ${tx("egp")} / ${pick(lang, p.unit)}` : tx("quote"));

  return (
    <>
      <SheetHeader className="border-b p-4 pb-3">
        <SheetTitle className="font-display text-xl">{tx("title")}</SheetTitle>
        <SheetDescription className="text-xs">{tx("desc")}</SheetDescription>
        {!d && (
          <div className="mt-2 space-y-2">
            <label className="relative block">
              <span className="sr-only">{tx("search")}</span>
              <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder={tx("search")} className={cn(sel, "w-full ps-8")} />
            </label>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label={tx("type")}>
              {(["", ...CATALOG_SECTIONS] as const).map((s) => (
                <button key={s || "all"} type="button" aria-pressed={section === s} onClick={() => { setSection(s); setKind(""); setMerchant(""); setShown(PAGE); }}
                  className={cn("shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", section === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                  {s ? pick(lang, sectionLabel[s]) : tx("all")}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label={tx("merchant")} className={sel} value={merchant} onChange={(e) => { setMerchant(e.target.value); setShown(PAGE); }}>
                <option value="">{tx("anyM")}</option>
                {merchantsHere.map((m) => <option key={m} value={m}>{pick(lang, merchantName(m, merchants))}</option>)}
              </select>
              {kindsHere.length > 1 && (
                <select aria-label={tx("type")} className={sel} value={kind} onChange={(e) => { setKind(e.target.value); setShown(PAGE); }}>
                  <option value="">{tx("anyT")}</option>
                  {kindsHere.map((k) => <option key={k} value={k}>{pick(lang, catalogItem(k)!.label)}</option>)}
                </select>
              )}
              <select aria-label={tx("sort")} className={sel} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                <option value="rel">{tx("sRel")}</option><option value="low">{tx("sLow")}</option><option value="high">{tx("sHigh")}</option>
              </select>
              <span className="ms-auto text-xs text-muted-foreground" aria-live="polite">{tx("count", { n: list.length })}</span>
            </div>
          </div>
        )}
      </SheetHeader>

      <div className="flex-1 overflow-y-auto p-4">
        {!room && <p className="mb-3 rounded-lg bg-muted p-2 text-sm">{tx("pick")}</p>}
        {d ? (
          <ProductDetail p={d} lang={lang} tx={tx} price={price(d)} merchant={pick(lang, merchantName(d.merchant, merchants))} actLabel={actLabel(d)} disabled={actDisabled(d)} noTile={d.kind === "surface" && d.surface === "tile" && !!room && !hasWallTiles(room.type)}
            onBack={() => setDetail(null)} onAct={(c) => act(d, c)} onAsk={() => { close(); if (d.owner) useUi.getState().set({ view: "services", providerId: d.owner }); else findPros({ cat: "shops" }); }} />
        ) : list.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{tx("none")}</p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {list.slice(0, shown).map((p) => (
                <li key={p.id} className="flex flex-col overflow-hidden rounded-xl border bg-card">
                  <button type="button" className="text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" onClick={() => setDetail(p.id)} aria-label={`${pick(lang, p.name)} — ${pick(lang, merchantName(p.merchant, merchants))}`}>
                    {p.kind === "surface"
                      ? <SurfaceThumb tex={p.tex} hex={p.colors[0]?.hex ?? "#dddddd"} image={p.image} alt="" className="rounded-none" />
                      : <ItemThumb spec={{ kind: p.kind, variant: p.variant, color: p.colors[0]?.hex }} image={p.image} alt="" className="rounded-none" />}
                    <span className="block space-y-0.5 p-2">
                      <span className="line-clamp-2 text-sm leading-tight font-medium">{pick(lang, p.name)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{pick(lang, merchantName(p.merchant, merchants))}{p.custom ? ` · ${tx("mine")}` : ""}</span>
                      <span className="block text-xs tabular-nums">{price(p)}</span>
                    </span>
                  </button>
                  {p.colors.length > 1 && (
                    <span className="flex flex-wrap gap-1 px-2" aria-hidden="true">
                      {p.colors.slice(0, 7).map((c) => <span key={c.hex} className="size-3.5 rounded-full border" style={{ background: c.hex }} />)}
                      {p.colors.length > 7 && <span className="text-[10px] text-muted-foreground">+{p.colors.length - 7}</span>}
                    </span>
                  )}
                  <div className="mt-auto p-2">
                    <Button size="sm" variant={target && target.kind === p.kind ? "default" : "secondary"} className="h-8 w-full text-xs" disabled={actDisabled(p)} onClick={() => act(p)}>
                      {target && target.kind === p.kind ? <Replace className="size-3.5" /> : <Plus className="size-3.5" />} {actLabel(p)}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            {list.length > shown && <div className="mt-4 text-center"><Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>{tx("more")}</Button></div>}
          </>
        )}
      </div>
    </>
  );
}

function ProductDetail({ p, lang, tx, price, merchant, actLabel, disabled, noTile, onBack, onAct, onAsk }: {
  p: CatProduct; lang: "en" | "ar"; tx: (k: keyof typeof TX) => string; price: string; merchant: string; actLabel: string; disabled: boolean; noTile: boolean;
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
