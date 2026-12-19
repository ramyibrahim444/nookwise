import { useState } from "react";
import { LayoutTemplate, RotateCw, Search, Store, Trash2 } from "lucide-react";
import { ItemThumb } from "@/components/nook/thumb";
import { openCatalog } from "@/lib/nook-ui";
import { Button } from "@/components/ui/button";
import { ProLinks } from "@/components/nook/pro-links";
import { useConfirm } from "@/hooks/use-confirm";
import type { Room } from "@/lib/nook-data";
import { CATALOG, GROUPS, NOOK_KIND_MIME, catalogItem, clampItem, defaultItems, groupFor, normRot, pick, type ItemGroup, type PlacedItem } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";
import { PhotoFurniture } from "@/components/nook/photo-furniture";
import { PROVIDERS, provider, providersFor, sectionForItem, shopLink, type Section } from "@/lib/nook-brands";

/** Which local brands sell each catalogue group. */
const GROUP_SECTIONS: Record<ItemGroup, Section[]> = {
  furniture: ["furniture"], decor: ["carpet", "lighting"], kitchen: ["kitchen", "appliance"],
  bathroom: ["sanitary", "appliance"], appliance: ["appliance", "lighting"], outdoor: ["outdoor"], structure: ["stairs", "elevator"], mine: [],
};

const TX = {
  title: ["Furniture, fixtures & appliances", "الأثاث والتجهيزات والأجهزة"],
  hint: ["Drag an item onto the room, or tap it to drop it in the middle. Items such as beds, cabinets and toilets turn to face the room when they reach a wall. Kitchen and bathroom parts also update the plumbing, electrics and countertop quantities in the plan.", "اسحب القطعة إلى الغرفة، أو انقرها لتظهر في المنتصف. القطع مثل السرير والوحدات والقاعدة تلتف تلقائيًا لتواجه الغرفة عند ملامسة الحائط. أجزاء المطبخ والحمام تحدّث كميات السباكة والكهرباء والرخامة في الخطة."],
  add: ["Add", "أضف"],
  placed: ["In this room", "في هذه الغرفة"],
  none: ["Nothing placed yet.", "لا توجد قطع بعد."],
  rotate: ["Turn 90°", "تدوير ٩٠°"],
  remove: ["Remove", "حذف"],
  selected: ["Selected", "محدد"],
  layout: ["Use suggested layout", "استخدم التوزيع المقترح"],
  layoutQ: ["Replace the items in this room?", "استبدال القطع في هذه الغرفة؟"],
  layoutD: ["The current items are removed and a starter layout for this room type is added.", "ستُحذف القطع الحالية ويُضاف توزيع مبدئي لنوع الغرفة."],
  cancel: ["Cancel", "إلغاء"],
  brands: ["Shop from", "اشترِ من"], anyBrand: ["Any brand", "أي ماركة"], brand: ["Brand", "الماركة"],
  brandHint: ["New items get this brand; change it per item below. The plan's shopping list uses it.", "القطع الجديدة تأخذ هذه الماركة؛ غيّرها لكل قطعة بالأسفل. قائمة المشتريات في الخطة تستخدمها."],
  find: ["Find", "ابحث"],
  search: ["Search all items (sofa, fridge, سرير…)", "ابحث في كل القطع (كنبة، ثلاجة، sofa…)"], noHit: ["No items match.", "لا توجد قطع مطابقة."],
  replace: ["Replace", "استبدال"],
} as const;

interface Props {
  room: Room;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onItems: (items: PlacedItem[]) => void;
  /** Adds one item in the middle of the room (snapped to a wall when relevant), optionally from a brand. */
  onAdd: (kind: string, brand?: string) => void;
}

export function FurniturePanel({ room, selectedId, onSelect, onItems, onAdd }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const confirm = useConfirm();
  const [group, setGroup] = useState<ItemGroup>(groupFor(room.type));
  const { width: w, length: l } = room;
  const [brand, setBrand] = useState<string>("");
  const [query, setQuery] = useState("");
  const qn = query.trim().toLowerCase();
  const shown = qn ? CATALOG.filter((c) => c.label.some((x) => x.toLowerCase().includes(qn)) || c.id.toLowerCase().includes(qn)) : CATALOG.filter((c) => c.group === group);
  const groupBrands = PROVIDERS.filter((p) => GROUP_SECTIONS[group].some((x) => p.sections.includes(x)));
  const brandFor = (kind: string) => {
    const c = catalogItem(kind);
    return brand && c && provider(brand)?.sections.includes(sectionForItem(c.group, kind)) ? brand : undefined;
  };

  const patch = (id: string, fn: (p: PlacedItem) => PlacedItem) =>
    onItems(room.items.map((p) => (p.id === id ? clampItem(fn(p), w, l) : p)));
  const remove = (id: string) => {
    onItems(room.items.filter((p) => p.id !== id));
    if (selectedId === id) onSelect(null);
  };
  const resetLayout = async () => {
    if (room.items.length && !(await confirm({ title: tx("layoutQ"), description: tx("layoutD"), confirmLabel: tx("replace"), cancelLabel: tx("cancel") }))) return;
    onItems(defaultItems(room.type, w, l));
    onSelect(null);
  };

  return (
    <section aria-labelledby="furn-title" className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="furn-title" className="font-display text-xl">{tx("title")}</h3>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">{tx("hint")}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" onClick={() => openCatalog({ section: GROUP_SECTIONS[group][0] ?? "furniture" })}><Store className="size-4" /> {pick(lang, ["Browse the catalogue", "تصفح الكتالوج"])}</Button>
          <Button size="sm" variant="outline" onClick={resetLayout}><LayoutTemplate className="size-4" /> {tx("layout")}</Button>
        </div>
      </div>

      <label className="relative block">
        <span className="sr-only">{tx("search")}</span>
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("search")}
          className="h-9 w-full rounded-md border border-input bg-background ps-8 pe-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" />
      </label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx("add")}>
        {GROUPS.map((g) => (
          <Button key={g.id} size="sm" variant={group === g.id ? "default" : "ghost"} aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setBrand(""); setQuery(""); }}>
            {pick(lang, g.label)}
          </Button>
        ))}
      </div>
      {groupBrands.length > 0 && (
        <div className="rounded-lg bg-muted/40 p-2.5">
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">{tx("brands")}</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx("brands")}>
            <Button size="sm" variant={brand === "" ? "secondary" : "ghost"} className="h-7 px-2 text-xs" aria-pressed={brand === ""} onClick={() => setBrand("")}>{tx("anyBrand")}</Button>
            {groupBrands.map((b) => (
              <Button key={b.id} size="sm" variant={brand === b.id ? "secondary" : "ghost"} className={cn("h-7 px-2 text-xs", brand === b.id && "ring-1 ring-primary")} aria-pressed={brand === b.id} onClick={() => setBrand(b.id)}>{pick(lang, b.name)}</Button>
            ))}
          </div>
          {brand && <p className="mt-1.5 text-xs text-muted-foreground">{pick(lang, provider(brand)!.note)} {tx("brandHint")}</p>}
        </div>
      )}
      {GROUP_SECTIONS[group].length > 0 && <ProLinks sections={GROUP_SECTIONS[group]} title={["Shops and installers", "متاجر وفنيو تركيب"]} />}
      {group === "mine" && !qn ? <PhotoFurniture onAdd={onAdd} /> : (
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
        {shown.length === 0 && <li className="col-span-full text-sm text-muted-foreground">{tx("noHit")}</li>}
        {shown.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              draggable
              onDragStart={(e) => { const b = brandFor(c.id); e.dataTransfer.setData(NOOK_KIND_MIME, b ? `${c.id}@${b}` : c.id); e.dataTransfer.effectAllowed = "copy"; }}
              onClick={() => onAdd(c.id, brandFor(c.id))}
              aria-label={`${tx("add")} ${pick(lang, c.label)}`}
              className="flex h-full w-full cursor-grab flex-col items-center gap-1 rounded-lg border bg-background p-1.5 text-center text-xs leading-tight hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:cursor-grabbing"
            >
              <ItemThumb spec={{ kind: c.id }} alt="" className="w-full" />
              <span className="line-clamp-2">{pick(lang, c.label)}</span>
            </button>
          </li>
        ))}
      </ul>
      )}

      <div>
        <p className="mb-2 text-sm font-medium">{tx("placed")} ({room.items.length})</p>
        {room.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tx("none")}</p>
        ) : (
          <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border text-sm">
            {room.items.map((p) => {
              const c = catalogItem(p.kind);
              if (!c) return null;
              const isSel = p.id === selectedId;
              return (
                <li key={p.id} className={cn("flex items-center gap-1 px-2 py-1", isSel && "bg-primary/10")}>
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate rounded px-1 py-1 text-start hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                    aria-pressed={isSel}
                    onClick={() => onSelect(isSel ? null : p.id)}
                  >
                    {pick(lang, c.label)}{isSel && <span className="ms-2 text-xs text-primary">· {tx("selected")}</span>}
                  </button>
                  {c.group !== "mine" && (
                    <select
                      aria-label={`${tx("brand")}: ${pick(lang, c.label)}`}
                      className="h-8 max-w-28 rounded-md border border-input bg-background px-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                      value={p.brand ?? ""}
                      onChange={(e) => patch(p.id, (x) => ({ ...x, brand: e.target.value || undefined }))}
                    >
                      <option value="">{tx("anyBrand")}</option>
                      {providersFor(sectionForItem(c.group, c.id)).map((b) => <option key={b.id} value={b.id}>{pick(lang, b.name)}</option>)}
                    </select>
                  )}
                  {p.brand && provider(p.brand) && (
                    <a className="hidden text-xs text-primary underline-offset-2 hover:underline sm:inline" href={shopLink(provider(p.brand)!, c.label[0])} target="_blank" rel="noopener noreferrer" aria-label={`${tx("find")}: ${pick(lang, provider(p.brand)!.name)} ${pick(lang, c.label)}`}>{tx("find")}</a>
                  )}
                  <Button size="icon" variant="ghost" className="size-8" aria-label={`${tx("rotate")}: ${pick(lang, c.label)}`} onClick={() => patch(p.id, (x) => ({ ...x, rot: normRot(x.rot + 90) }))}>
                    <RotateCw className="size-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="size-8 text-destructive" aria-label={`${tx("remove")}: ${pick(lang, c.label)}`} onClick={() => remove(p.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
