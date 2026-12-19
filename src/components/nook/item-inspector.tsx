import { useState } from "react";
import { Copy, Info, RotateCcw, RotateCw, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ItemThumb } from "@/components/nook/thumb";
import { itemDims, normRot, pick, type PlacedItem } from "@/lib/nook-catalog";
import { provider, providersFor, sectionForItem } from "@/lib/nook-brands";
import type { Room } from "@/lib/nook-data";
import { allProducts, merchantName } from "@/lib/nook-products";
import { useMarket } from "@/lib/market-store";
import { openCatalog } from "@/lib/nook-ui";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Selected item", "القطعة المحددة"], type: ["Type", "النوع"], size: ["Size", "المقاس"], std: ["Standard", "قياسي"],
  custom: ["Other size (enter it)", "مقاس آخر (أدخله)"], w: ["Width", "العرض"], d: ["Depth", "العمق"], h: ["Height", "الارتفاع"], cm: ["cm", "سم"],
  colour: ["Colour", "اللون"], dflt: ["Default", "افتراضي"], brand: ["Brand", "الماركة"], any: ["Any brand", "أي ماركة"],
  browse: ["Browse {n} products", "تصفح {n} منتج"], product: ["Product", "المنتج"], clear: ["Clear", "إزالة"],
  turn: ["Turn 90°", "تدوير ٩٠°"], copy: ["Duplicate", "تكرار"], reset: ["Reset item", "إعادة ضبط القطعة"], remove: ["Remove", "حذف"], close: ["Close", "إغلاق"],
} as const;

/** Practical notes for item types that change what has to be built. */
const TIPS: Record<string, readonly [string, string]> = {
  "waterHeater:gas": ["Gas heaters must not go inside a bathroom: fit it outside (kitchen, balcony or a ventilated corridor) with a flue to open air. The plan adds a gas point.", "سخان الغاز لا يُركّب داخل الحمام: ركّبه خارجه (المطبخ أو البلكونة أو ممر جيد التهوية) بمدخنة للهواء الطلق. الخطة تضيف مخرج غاز."],
  "waterHeater:instant": ["Instant electric heaters need a heavy-duty circuit (often 6 mm² cable and a 32–40 A breaker) — tell your electrician before first fix.", "السخان الكهربائي الفوري يحتاج دائرة قوية (غالبًا كابل ٦ مم² وقاطع ٣٢–٤٠ أمبير) — أخبر الكهربائي قبل التأسيس."],
  "waterHeater:solar": ["Solar heaters sit on the roof: check the roof can carry the full tank and plan the pipe route down.", "السخان الشمسي على السطح: تأكد أن السقف يتحمل الخزان ممتلئًا وخطط لمسار المواسير."],
  "toilet:hung": ["Needs a concealed frame and in-wall cistern, built in before plastering. Added to the plumbing list (step 3).", "تحتاج شاسيه مدفون وصندوق طرد داخل الحائط قبل المحارة. أُضيف لقائمة السباكة (الخطوة ٣)."],
  "toilet:btw": ["The cistern is hidden in the wall or a boxed ledge: decide before plastering. Added to the plumbing list.", "صندوق الطرد مدفون في الحائط أو داخل بناء: قرر قبل المحارة. أُضيف لقائمة السباكة."],
  "bidet:hung": ["Wall-hung bidets need a concealed frame too.", "البيديه المعلق يحتاج شاسيه مدفون أيضًا."],
  "shower:concealed": ["The concealed mixer body is built into the wall at first fix: choose the brand before plastering.", "جسم الخلاط المدفون يُركّب في الحائط أثناء التأسيس: اختر الماركة قبل المحارة."],
  "shower:walkin": ["Walk-in showers need the floor sloped to a linear drain and full waterproofing.", "الشاور المفتوح يحتاج ميول للأرضية نحو صفاية طولية وعزلًا كاملًا."],
  "vanity:wall": ["A wall mixer is concealed in the wall at first fix: fix the basin height first.", "خلاط الحائط يُدفن أثناء التأسيس: حدّد ارتفاع الحوض أولًا."],
  "bathtub:concealed": ["The concealed bath mixer is built in at first fix.", "خلاط البانيو المدفون يُركّب أثناء التأسيس."],
  "bathtub:jacuzzi": ["Whirlpools need a dedicated socket with an earth-leakage breaker and an access panel.", "الجاكوزي يحتاج بريزة خاصة بقاطع تسرب أرضي وفتحة صيانة."],
  "cooker:builtin": ["Built-in hob + oven: needs a gas point, a socket for ignition and a 60 cm cabinet.", "المسطح والفرن البلت إن: يحتاجان مخرج غاز وبريزة للإشعال ودولاب ٦٠ سم."],
  "cooker:hob": ["Place the hob on a base cabinet run; it needs a gas point under the counter.", "ضع المسطح على وحدات سفلية؛ يحتاج مخرج غاز أسفل الرخامة."],
  "fridge:sbs": ["Side-by-side fridges need about 91 cm width plus room for both doors to open.", "ثلاجة السايد باي سايد تحتاج حوالي ٩١ سم عرض ومساحة لفتح البابين."],
  "fridge:builtin": ["Built-in fridges need a tall cabinet with ventilation slots.", "الثلاجة البلت إن تحتاج دولابًا طوليًا بفتحات تهوية."],
  ac: ["Each split unit needs its own circuit and a drain pipe to a drain, not a bathroom floor trap.", "كل تكييف سبليت يحتاج دائرة خاصة وخرطوم صرف لمكان صرف وليس صفاية الحمام."],
  elevator: ["Home elevators need a pit and a shaft from the structure: get a site survey and quotation early.", "المصعد المنزلي يحتاج بئرًا وفتحة من الهيكل: اطلب معاينة وعرض سعر مبكرًا."],
  staircase: ["Keep risers 16–18 cm and treads at least 28 cm; fit a 90 cm handrail on open sides.", "اجعل القائمة ١٦–١٨ سم والنائمة ٢٨ سم على الأقل؛ ركّب درابزين ٩٠ سم على الجوانب المفتوحة."],
  pool: ["Pools need structural approval, a pump room, drainage and an earth-leakage breaker.", "حمام السباحة يحتاج موافقة إنشائية وغرفة طلمبات وصرفًا وقاطع تسرب أرضي."],
  lawn: ["Plan irrigation (drip or sprinklers) and drainage before laying natural grass.", "خطط للري (تنقيط أو رشاشات) والصرف قبل فرش النجيل الطبيعي."],
};

interface Props {
  room: Room;
  item: PlacedItem;
  onChange: (next: PlacedItem) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onClose: () => void;
}

export function ItemInspector({ room, item, onChange, onRemove, onDuplicate, onClose }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX, v?: Record<string, string | number>) => pick(lang, TX[k]).replace(/\{(\w+)\}/g, (_, x: string) => String(v?.[x] ?? ""));
  const products = useMarket((s) => s.products);
  const merchants = useMarket((s) => s.merchants);
  const hidden = useMarket((s) => s.settings.hiddenProducts);
  const [customOpen, setCustomOpen] = useState(false);
  const d = itemDims(item);
  if (!d) return null;
  const { c } = d;
  const label = pick(lang, c.label);
  const section = sectionForItem(c.group, c.id);
  const count = allProducts(products, hidden).filter((p) => p.kind === c.id).length;
  const prod = item.product ? allProducts(products, hidden).find((p) => p.id === item.product) : undefined;
  const sizeVal = item.size ? (item.size.std && d.sizes.some((s) => s.id === item.size!.std) ? item.size.std : "custom") : customOpen ? "custom" : "";
  const cm = (m: number) => Math.round(m * 100);
  const tip = TIPS[`${c.id}:${item.variant ?? ""}`] ?? TIPS[c.id];
  const gasInBath = c.id === "waterHeater" && item.variant === "gas" && room.type === "bathroom";
  const set = (p: Partial<PlacedItem>) => onChange({ ...item, ...p });
  const setSize = (v: string) => {
    if (v === "") { setCustomOpen(false); onChange({ ...item, size: undefined }); return; }
    if (v === "custom") { setCustomOpen(true); set({ size: { w: d.w, d: d.d, h: d.h } }); return; }
    const s = d.sizes.find((x) => x.id === v);
    setCustomOpen(false);
    if (s) set({ size: { w: s.w, d: s.d, h: s.h, std: s.id } });
  };
  const setDim = (k: "w" | "d" | "h", vCm: string) => {
    const m = Math.max(5, Math.min(1200, Number(vCm) || 0)) / 100;
    set({ size: { w: d.w, d: d.d, h: d.h, [k]: m } });
  };
  const sel = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

  return (
    <section aria-label={`${tx("title")}: ${label}`} className="space-y-3 rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <ItemThumb spec={item} alt={label} className="size-20 shrink-0 border" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{tx("title")}</p>
          <p className="truncate font-medium">{label}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {cm(d.w)} × {cm(d.d)} × {cm(d.h)} {tx("cm")}
            {prod ? ` · ${pick(lang, merchantName(prod.merchant, merchants))} — ${pick(lang, prod.name)}` : item.brand && provider(item.brand) ? ` · ${pick(lang, provider(item.brand)!.name)}` : ""}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => set({ rot: normRot(item.rot + 90) })}><RotateCw className="size-3.5" /> {tx("turn")}</Button>
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={onDuplicate}><Copy className="size-3.5" /> {tx("copy")}</Button>
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => { setCustomOpen(false); onChange({ id: item.id, kind: item.kind, x: item.x, z: item.z, rot: item.rot }); }}><RotateCcw className="size-3.5" /> {tx("reset")}</Button>
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-destructive" onClick={onRemove}><Trash2 className="size-3.5" /> {tx("remove")}</Button>
          </div>
        </div>
        <Button size="icon" variant="ghost" className="size-8 shrink-0" aria-label={tx("close")} onClick={onClose}><X className="size-4" /></Button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {c.variants && c.variants.length > 0 && (
          <label className="block text-sm">
            <span className="font-medium">{tx("type")}</span>
            <select className={sel} value={item.variant ?? c.variants[0].id} onChange={(e) => { setCustomOpen(false); onChange({ ...item, variant: e.target.value === c.variants![0].id ? undefined : e.target.value, size: undefined }); }}>
              {c.variants.map((v) => <option key={v.id} value={v.id}>{pick(lang, v.label)}</option>)}
            </select>
          </label>
        )}
        <label className="block text-sm">
          <span className="font-medium">{tx("size")}</span>
          <select className={sel} value={sizeVal} onChange={(e) => setSize(e.target.value)}>
            <option value="">{tx("std")} · {cm(d.baseW)} × {cm(d.baseD)} × {cm(d.baseH)} {tx("cm")}</option>
            {d.sizes.map((s) => <option key={s.id} value={s.id}>{pick(lang, s.label)}</option>)}
            <option value="custom">{tx("custom")}</option>
          </select>
        </label>
      </div>
      {sizeVal === "custom" && (
        <div className="grid grid-cols-3 gap-2">
          {(["w", "d", "h"] as const).map((k) => (
            <label key={k} className="block text-xs">
              <span className="text-muted-foreground">{tx(k)} ({tx("cm")})</span>
              <input type="number" min={5} max={1200} step={1} inputMode="numeric" className={cn(sel, "tabular-nums")} value={cm(d[k])} onChange={(e) => setDim(k, e.target.value)} aria-label={`${tx(k)} (${tx("cm")})`} />
            </label>
          ))}
        </div>
      )}

      {c.colors && c.colors.length > 0 && (
        <div>
          <p className="text-sm font-medium">{tx("colour")}</p>
          <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={tx("colour")}>
            <button type="button" aria-pressed={!item.color} onClick={() => set({ color: undefined })} className={cn("h-7 rounded-full border px-2 text-xs", !item.color && "ring-2 ring-primary")}>{tx("dflt")}</button>
            {c.colors.map((s) => (
              <button key={s.hex} type="button" aria-pressed={item.color === s.hex} aria-label={pick(lang, s.name)} title={pick(lang, s.name)} onClick={() => set({ color: s.hex })}
                className={cn("size-7 rounded-full border shadow-inner", item.color === s.hex && "ring-2 ring-primary ring-offset-1")} style={{ background: s.hex }} />
            ))}
          </div>
        </div>
      )}

      {c.group !== "mine" && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="block min-w-40 flex-1 text-sm">
            <span className="font-medium">{tx("brand")}</span>
            <select className={sel} value={item.brand ?? ""} onChange={(e) => set({ brand: e.target.value || undefined, product: undefined })}>
              <option value="">{tx("any")}</option>
              {providersFor(section).map((b) => <option key={b.id} value={b.id}>{pick(lang, b.name)}</option>)}
            </select>
          </label>
          {count > 0 && (
            <Button variant="secondary" onClick={() => openCatalog({ section, kind: c.id, itemId: item.id })}><Search className="size-4" /> {tx("browse", { n: count })}</Button>
          )}
          {prod && <Button variant="ghost" size="sm" onClick={() => set({ product: undefined })}>{tx("clear")} · {tx("product")}</Button>}
        </div>
      )}

      {(tip || gasInBath) && (
        <p className={cn("flex gap-2 rounded-lg p-2 text-xs", gasInBath ? "bg-destructive/10 text-destructive" : "bg-muted/60 text-muted-foreground")}>
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> {pick(lang, tip ?? TIPS["waterHeater:gas"])}
        </p>
      )}
    </section>
  );
}
