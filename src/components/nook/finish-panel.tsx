import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Brush, ExternalLink, Grid2x2, ImagePlus, Layers, Loader2, RotateCcw, Store, Trash2 } from "lucide-react";
import { SurfaceThumb } from "@/components/nook/thumb";
import { Fold } from "@/components/nook/fold";
import { openCatalog } from "@/lib/nook-ui";
import { Button } from "@/components/ui/button";
import { ProLinks } from "@/components/nook/pro-links";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirm } from "@/hooks/use-confirm";
import type { Room } from "@/lib/nook-data";
import { pick, type CustomItem } from "@/lib/nook-catalog";
import { finish, hasWallTiles, provider, shopLink, type Pick, type RoomFinish, type Surface } from "@/lib/nook-brands";
import { uid, useLang, useNook } from "@/lib/nook-store";
import { FeedStatusChip, QuantityBox } from "@/components/nook/catalog-sheet";
import { allProducts, merchantName, productForPick, sectionOfSurface, surfaceNeed, type CatProduct } from "@/lib/nook-products";
import { ensureFeeds, mergeFeeds, statusForProduct, useCatalogFeeds } from "@/lib/catalog-providers";
import { useMarket } from "@/lib/market-store";
import { projectGeo } from "@/lib/fp-quantities";
import { resolvePricing } from "@/lib/pricing-config";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Tiles, ceramics, paint & floors", "البلاط والسيراميك والدهانات والأرضيات"],
  design: ["Interior design: tiles, ceramics, paint & floors", "التصميم الداخلي: بلاط وسيراميك ودهانات وأرضيات"],
  hint: ["Pick paint, floor and wall tiles from local brands. The 3D view, quantities and budget update straight away.", "اختر الدهانات والأرضيات وسيراميك الحوائط من الماركات المحلية. يتحدّث العرض ثلاثي الأبعاد والكميات والميزانية فورًا."],
  wall: ["Wall paint", "دهان الحوائط"], floor: ["Floor", "الأرضية"], tile: ["Wall tiles", "سيراميك الحوائط"],
  tileBath: ["Bathroom walls", "حوائط الحمام"], tileKitchen: ["Kitchen splash-back", "ظهر المطبخ (الباك سبلاش)"],
  all: ["All brands", "كل الماركات"],
  shade: ["Shade", "اللون"],
  anyCode: ["Other shade", "لون آخر"],
  shadeNote: ["On-screen tones are approximate — match the exact code on the brand's fan deck or tinting machine.", "الألوان على الشاشة تقريبية — طابق الكود الدقيق من كتالوج الماركة أو ماكينة التلوين."],
  current: ["In this room", "في هذه الغرفة"],
  concept: ["Concept colour (no brand chosen)", "لون الطراز (بدون ماركة)"],
  reset: ["Use concept colour", "استخدم لون الطراز"],
  applyType: ["Apply to all rooms of this type", "طبّق على كل الغرف من هذا النوع"],
  applyAll: ["Apply to every room", "طبّق على كل الغرف"],
  applied: ["Applied to {n} rooms.", "تم التطبيق على {n} غرف."],
  area: ["Area", "المساحة"], need: ["You need", "تحتاج"], cost: ["Rough cost", "تكلفة تقريبية"],
  ask: ["ask the store", "اسأل المحل"],
  find: ["Find at a store", "ابحث في المحلات"],
  wetWarn: ["Not made for wet rooms — choose a washable or wet-area product here.", "غير مناسب للأماكن الرطبة — اختر منتجًا قابلًا للغسيل أو مخصصًا للأماكن الرطبة."],
  washable: ["Wet-area OK", "مناسب للأماكن الرطبة"],
  priceNote: ["Prices are rough 2026 guides; confirm with a written quote.", "الأسعار استرشادية لعام 2026؛ أكّدها بعرض سعر مكتوب."],
  mine: ["My tile photo", "صورة البلاطة الخاصة بي"],
  upload: ["Use my own tile photo", "استخدم صورة بلاطتي"],
  working: ["Preparing the photo…", "جارٍ تجهيز الصورة…"],
  tileW: ["Tile length (cm)", "طول البلاطة (سم)"], tileH: ["Tile width (cm)", "عرض البلاطة (سم)"], tileName: ["Name", "الاسم"],
  useTile: ["Use this tile", "استخدم هذه البلاطة"], cancel: ["Cancel", "إلغاء"],
  confirmQ: ["Is this the real tile size?", "هل هذا هو المقاس الحقيقي للبلاطة؟"],
  confirmD: ["{name}: {w} × {h} cm. The 3D view repeats the photo at exactly this size, so check it against the box label.", "{name}: {w} × {h} سم. يكرر العرض ثلاثي الأبعاد الصورة بهذا المقاس بالضبط، فراجعه مع ملصق الكرتونة."],
  confirmOdd: [" This is unusual for a tile (most are 15–120 cm) — please double-check.", " هذا مقاس غير معتاد للبلاط (أغلبه بين ١٥ و١٢٠ سم) — راجعه من فضلك."],
  yes: ["Yes, it's correct", "نعم، صحيح"], fix: ["Let me fix it", "سأعدله"],
  bad: ["That file isn't a photo we can read. Try a JPG or PNG.", "لا يمكن قراءة هذا الملف. جرّب صورة JPG أو PNG."],
  del: ["Delete tile photo", "حذف صورة البلاطة"],
  delQ: ["Delete this tile photo?", "حذف صورة البلاطة؟"], delD: ["Rooms using it go back to their concept finish.", "الغرف التي تستخدمها ستعود لتشطيب الطراز."],
  buckets: ["buckets", "بستلة"], m2: ["m²", "م²"],
} as const;
type Key = keyof typeof TX;

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Crop the centre of a photo to a square and encode it small, for a repeating tile texture. */
async function tilePhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const S = Math.min(320, side);
  const off = new OffscreenCanvas(S, S);
  const ctx = off.getContext("2d");
  if (!ctx) throw new Error("ctx");
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, S, S);
  bmp.close();
  let blob = await off.convertToBlob({ type: "image/webp", quality: 0.85 });
  if (blob.type !== "image/webp") blob = await off.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(new Error("read"));
    fr.readAsDataURL(blob);
  });
}

interface Props { room: Room; rooms: Room[]; onFinish: (ids: string[], s: Surface, pick: Pick | undefined) => void; /** Shown inside another section (whole-home finishes). */ bare?: boolean }

export function FinishPanel({ room, rooms, onFinish, bare }: Props) {
  const lang = useLang();
  const tx = (k: Key, v?: Record<string, string | number>) => {
    let s: string = pick(lang, TX[k]);
    for (const [a, b] of Object.entries(v ?? {})) s = s.split(`{${a}}`).join(String(b));
    return s;
  };
  const { custom, wall: conceptWall, floor: conceptFloor, update, plans, answers, pricing, rooms: allRooms } = useNook();
  const mProducts = useMarket((x) => x.products);
  const merchants = useMarket((x) => x.merchants);
  const hidden = useMarket((x) => x.settings.hiddenProducts);
  const configs = useCatalogFeeds((x) => x.configs);
  const status = useCatalogFeeds((x) => x.status);
  const feeds = useCatalogFeeds((x) => x.feeds);
  const catalog = useMemo(() => mergeFeeds(allProducts(mProducts, hidden), configs, feeds, hidden), [mProducts, hidden, configs, feeds]);
  const geo = useMemo(() => projectGeo(allRooms, plans).rooms[room.id] ?? null, [allRooms, plans, room.id]);
  const waste = useMemo(() => resolvePricing(undefined, pricing).waste, [pricing]);
  useEffect(() => { ensureFeeds(); }, []);
  const confirm = useConfirm();
  const tiles = custom.filter((c) => c.tile);
  const surfaces: Surface[] = hasWallTiles(room.type) ? ["wall", "floor", "tile"] : ["wall", "floor"];
  const [surface, setSurface] = useState<Surface>("wall");
  const s = surfaces.includes(surface) ? surface : "wall";
  const [brand, setBrand] = useState<string>("");
  const [col, setCol] = useState<string>("");
  const [allLines, setAllLines] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ src: string; name: string; w: string; h: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const cur: Pick | undefined = room.finish?.[s as keyof RoomFinish];
  const curF = finish(cur?.p);
  const curP = cur && !cur.p.startsWith("mine:") ? productForPick(catalog, cur) : undefined;
  const curTile = cur?.p.startsWith("mine:") ? tiles.find((t) => `mine:${t.id}` === cur.p) : undefined;
  const wet = room.type === "bathroom" || room.type === "kitchen";
  const inSurface = catalog.filter((p) => p.kind === "surface" && p.section === sectionOfSurface(s));
  const brands = [...new Set(inSurface.map((p) => p.merchant))];
  const ofBrand = inSurface.filter((p) => !brand || p.merchant === brand);
  const cols = brand ? [...new Map(ofBrand.filter((p) => p.collection).map((p) => [p.collection![0], p.collection!])).values()] : [];
  const lines = ofBrand.filter((p) => !col || p.collection?.[0] === col);
  const isCur = (p: CatProduct) => curP?.id === p.id;
  // Keep the chosen line visible even when the list is folded.
  const products = allLines || lines.length <= 6 ? lines : [...lines.slice(0, 6), ...lines.slice(6).filter(isCur)];
  const set = (p: Pick | undefined) => { setNote(null); onFinish([room.id], s, p); };
  const choose = (p: CatProduct) => set({ p: p.finishId ?? `custom:${p.id}`, c: p.colors.some((x) => x.hex === cur?.c) ? cur!.c : p.colors[0]?.hex ?? "#ffffff" });
  const spread = (ids: string[]) => { onFinish(ids, s, cur); setNote(tx("applied", { n: ids.length })); };
  const sameType = rooms.filter((r) => r.type === room.type).map((r) => r.id);
  const eligible = rooms.filter((r) => s !== "tile" || hasWallTiles(r.type)).map((r) => r.id);

  const need = curP ? surfaceNeed(curP, room, geo, answers, waste) : null;
  const fmtP = (p: CatProduct) => (p.price ? `${fmt(p.price[0])}${p.price[1] !== p.price[0] ? `–${fmt(p.price[1])}` : ""} EGP / ${pick(lang, p.unit)}` : `${tx("ask")} · ${pick(lang, p.unit)}`);
  const labelFor = (x: Surface) => x === "tile" ? (room.type === "bathroom" ? tx("tileBath") : tx("tileKitchen")) : tx(x);
  const Icon = { wall: Brush, floor: Grid2x2, tile: Layers }[s];

  const onFile = async (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/") || typeof OffscreenCanvas === "undefined") { setError(tx("bad")); return; }
    setBusy(true);
    try {
      const src = await tilePhoto(f);
      setDraft({ src, name: f.name.replace(/\.[^.]+$/, "").slice(0, 40) || tx("mine"), w: s === "floor" ? "60" : "60", h: s === "floor" ? "60" : "30" });
    } catch {
      setError(tx("bad"));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const useTile = async () => {
    if (!draft) return;
    const w = Math.max(1, Math.min(300, Number(draft.w) || 60)), h = Math.max(1, Math.min(300, Number(draft.h) || 60));
    const odd = Math.max(w, h) > 120 || Math.min(w, h) < 5;
    const ok = await confirm({ title: tx("confirmQ"), description: tx("confirmD", { name: draft.name, w, h }) + (odd ? tx("confirmOdd") : ""), confirmLabel: tx("yes"), cancelLabel: tx("fix") });
    if (!ok) return;
    const item: CustomItem = { id: uid("tile-"), name: draft.name.trim() || tx("mine"), w: Math.max(w, h) / 100, d: 0.01, h: Math.min(w, h) / 100, src: draft.src, wall: false, tile: true };
    update((d) => ({ ...d, custom: [...d.custom, item] }));
    set({ p: `mine:${item.id}`, c: "#ffffff" });
    setDraft(null);
  };
  const delTile = async (t: CustomItem) => {
    if (!(await confirm({ title: tx("delQ"), description: tx("delD"), confirmLabel: tx("del"), cancelLabel: tx("cancel"), destructive: true }))) return;
    const key = `mine:${t.id}`;
    update((d) => ({
      ...d,
      custom: d.custom.filter((x) => x.id !== t.id),
      rooms: d.rooms.map((r) => {
        if (!r.finish) return r;
        const f = { ...r.finish };
        for (const k of ["wall", "floor", "tile"] as const) if (f[k]?.p === key) delete f[k];
        return { ...r, finish: f };
      }),
    }));
  };

  const card = "rounded-lg border bg-background p-2.5 text-start transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

  return (
    <Fold id={bare ? "fin-home" : "fin"} titleId="fin-title" icon={Brush} title={bare ? `${tx("title")} · ${room.name}` : tx("design")} hint={tx("hint")} size={bare ? "sm" : "lg"}>
      <div className="inline-flex flex-wrap rounded-full border bg-background p-1" role="tablist" aria-label={tx("title")}>
        {surfaces.map((x) => (
          <button key={x} role="tab" type="button" aria-selected={s === x} onClick={() => { setSurface(x); setBrand(""); setNote(null); setDraft(null); }}
            className={cn("rounded-full px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", s === x ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {labelFor(x)}
          </button>
        ))}
      </div>

      <ProLinks sections={s === "wall" ? ["paint"] : s === "floor" ? ["floor"] : ["wallTile"]} title={["Pros and shops for this surface", "محترفون ومتاجر لهذا السطح"]} />

      {/* What this surface has now */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-background p-3">
        <span className="size-10 shrink-0 rounded-md border shadow-inner" style={curTile ? { backgroundImage: `url(${curTile.src})`, backgroundSize: "cover" } : { background: cur?.c ?? (s === "wall" ? conceptWall : s === "floor" ? conceptFloor : "#eceae6") }} aria-hidden="true" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="text-xs text-muted-foreground"><Icon className="me-1 inline size-3.5" aria-hidden="true" />{tx("current")} · {labelFor(s)}</p>
          <p className="truncate font-medium">
            {curTile ? `${tx("mine")} · ${curTile.name} (${Math.round(curTile.w * 100)}×${Math.round(curTile.h * 100)})`
              : curP ? `${pick(lang, merchantName(curP.merchant, merchants))} · ${pick(lang, curP.name)} · ${pick(lang, curP.colors.find((x) => x.hex === cur!.c)?.name ?? [cur!.c, cur!.c])}`
              : tx("concept")}
          </p>
        </div>
        {cur && <Button size="sm" variant="ghost" onClick={() => set(undefined)}><RotateCcw className="size-4" /> {tx("reset")}</Button>}
      </div>
      {curF && wet && !curF.wet && <p role="alert" className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{tx("wetWarn")}</p>}

      {/* Brands */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={labelFor(s)}>
        <Button size="sm" variant={brand === "" ? "default" : "outline"} aria-pressed={brand === ""} onClick={() => { setBrand(""); setCol(""); }}>{tx("all")}</Button>
        {brands.map((b) => (
          <Button key={b} size="sm" variant={brand === b ? "default" : "outline"} aria-pressed={brand === b} onClick={() => { setBrand(b); setCol(""); }}>{pick(lang, merchantName(b, merchants))}</Button>
        ))}
      </div>
      {brand && provider(brand) && <p className="text-xs text-muted-foreground">{pick(lang, provider(brand)!.note)}</p>}
      {cols.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={pick(lang, ["Collection", "المجموعة"])}>
          <button type="button" aria-pressed={col === ""} onClick={() => setCol("")} className={cn("rounded-md border px-2.5 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", col === "" ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted")}>{pick(lang, ["All collections", "كل المجموعات"])}</button>
          {cols.map((c) => (
            <button key={c[0]} type="button" aria-pressed={col === c[0]} onClick={() => setCol(c[0])} className={cn("rounded-md border px-2.5 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", col === c[0] ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted")}>{pick(lang, c)}</button>
          ))}
        </div>
      )}

      {/* Products */}
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {products.map((p) => {
          const sel = isCur(p);
          const wetOk = finish(p.finishId)?.wet;
          return (
            <li key={p.id}>
              <button type="button" aria-pressed={sel} onClick={() => choose(p)} className={cn(card, "w-full", sel && "border-primary bg-primary/5 ring-1 ring-primary")}>
                <span className="flex items-center gap-2">
                  <SurfaceThumb tex={p.tex} hex={sel && cur ? cur.c : p.colors[0]?.hex ?? "#dddddd"} image={p.image} alt="" px={64} className="size-10 shrink-0 border" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium text-primary">{pick(lang, merchantName(p.merchant, merchants))}</span>
                    {p.collection && <span className="block truncate text-[11px] text-muted-foreground">{pick(lang, p.collection)}</span>}
                  </span>
                  {wetOk && <span className="ms-auto shrink-0 rounded-full bg-teal-500/10 px-1.5 py-0.5 text-[10px] text-teal-700 dark:text-teal-300">{tx("washable")}</span>}
                </span>
                <span className="mt-1 block text-sm leading-snug">{pick(lang, p.name)}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">{fmtP(p)}</span>
                <FeedStatusChip status={statusForProduct(p, status)} lang={lang} className="mt-1" />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        {lines.length > 6 && (
          <Button size="sm" variant="outline" aria-expanded={allLines} onClick={() => setAllLines((v) => !v)}>
            {allLines ? pick(lang, ["Show fewer", "عرض أقل"]) : pick(lang, ["Show all {n} ranges", "عرض كل التشكيلات ({n})"]).replace("{n}", String(lines.length))}
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => openCatalog({ section: s === "wall" ? "paint" : s === "floor" ? "floor" : "wallTile" })}><Store className="size-4" /> {pick(lang, ["Browse with pictures", "تصفح بالصور"])}</Button>
      </div>

      {/* Shades for the chosen product */}
      {curP && cur && (
        <div>
          <p className="mb-2 text-sm font-medium">{tx("shade")} · {pick(lang, merchantName(curP.merchant, merchants))}</p>
          <div className="flex flex-wrap items-center gap-2">
            {curP.colors.map((x) => {
              const sel = cur?.c === x.hex;
              return (
                <button key={x.hex + x.name[0]} type="button" aria-pressed={sel} aria-label={pick(lang, x.name)} title={pick(lang, x.name)} onClick={() => set({ p: cur.p, c: x.hex })}
                  className={cn("size-9 overflow-hidden rounded-full border-2 shadow-sm transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", sel ? "border-primary ring-2 ring-primary/40" : "border-background")}
                  style={{ background: x.hex }}>
                  {curP.tex && curP.tex !== "paint" && <SurfaceThumb tex={curP.tex} hex={x.hex} alt="" px={48} className="size-full rounded-none" />}
                </button>
              );
            })}
            {s === "wall" && (
              <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <input type="color" value={cur?.c ?? "#f4efe6"} onChange={(e) => set({ p: cur.p, c: e.target.value })} className="size-9 cursor-pointer rounded-full border bg-transparent p-0.5" aria-label={tx("anyCode")} />
                {tx("anyCode")}
              </label>
            )}
          </div>
          {s === "wall" && <p className="mt-2 text-xs text-muted-foreground">{tx("shadeNote")}</p>}
        </div>
      )}

      {/* Quantity and cost */}
      {need && curP && (
        <div className="space-y-1.5">
          <QuantityBox need={need} room={room} bathFull={(answers?.bathWalls ?? "full") === "full"} lang={lang} className="text-sm" />
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">{fmtP(curP)}</span>
            <FeedStatusChip status={statusForProduct(curP, status)} lang={lang} />
          </div>
          <p className="text-xs text-muted-foreground">{tx("priceNote")}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {cur && sameType.length > 1 && <Button size="sm" variant="outline" onClick={() => spread(sameType)}>{tx("applyType")}</Button>}
        {cur && eligible.length > 1 && <Button size="sm" variant="outline" onClick={() => spread(eligible)}>{tx("applyAll")}</Button>}
        {curP && (curP.url || provider(curP.merchant)) && (
          <Button size="sm" variant="ghost" asChild>
            <a href={curP.url ?? shopLink(provider(curP.merchant)!, curP.name[0])} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" /> {tx("find")}</a>
          </Button>
        )}
      </div>
      {note && <p role="status" className="text-sm text-primary">{note}</p>}

      {/* The owner's own tile photo */}
      {s !== "wall" && (
        <div className="space-y-2 border-t pt-3">
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" aria-label={tx("upload")} onChange={(e) => onFile(e.target.files?.[0])} />
          {tiles.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {tiles.map((t) => (
                <li key={t.id} className="flex items-center gap-1 rounded-md border bg-background ps-1">
                  <button type="button" aria-pressed={cur?.p === `mine:${t.id}`} onClick={() => set({ p: `mine:${t.id}`, c: "#ffffff" })} className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                    <img src={t.src} alt="" className="size-8 rounded object-cover" />
                    <span className="max-w-28 truncate">{t.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{Math.round(t.w * 100)}×{Math.round(t.h * 100)}</span>
                  </button>
                  <Button size="icon" variant="ghost" className="size-8 text-destructive" aria-label={`${tx("del")}: ${t.name}`} onClick={() => delTile(t)}><Trash2 className="size-4" /></Button>
                </li>
              ))}
            </ul>
          )}
          {!draft ? (
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {busy ? tx("working") : tx("upload")}
            </Button>
          ) : (
            <div className="grid gap-3 rounded-lg border bg-background p-3 sm:grid-cols-[6rem_1fr]">
              <div className="size-24 rounded-md border" style={{ backgroundImage: `url(${draft.src})`, backgroundSize: "50%" }} role="img" aria-label={draft.name} />
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2"><Label htmlFor="tile-name">{tx("tileName")}</Label><Input id="tile-name" className="mt-1" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
                <div><Label htmlFor="tile-w">{tx("tileW")}</Label><Input id="tile-w" type="number" min="1" max="300" className="mt-1 tabular-nums" value={draft.w} onChange={(e) => setDraft({ ...draft, w: e.target.value })} /></div>
                <div><Label htmlFor="tile-h">{tx("tileH")}</Label><Input id="tile-h" type="number" min="1" max="300" className="mt-1 tabular-nums" value={draft.h} onChange={(e) => setDraft({ ...draft, h: e.target.value })} /></div>
                <div className="col-span-2 flex flex-wrap gap-2">
                  <Button size="sm" onClick={useTile}>{tx("useTile")}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>{tx("cancel")}</Button>
                </div>
              </div>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      )}
    </Fold>
  );
}
