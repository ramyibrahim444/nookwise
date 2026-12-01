import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, LayoutTemplate, Plus, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/hooks/use-confirm";
import type { Room } from "@/lib/nook-data";
import { CATALOG, GROUPS, catalogItem, clampItem, defaultItems, footprint, groupFor, pick, placeAt, type ItemGroup, type PlacedItem } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Furniture, fixtures & appliances", "الأثاث والتجهيزات والأجهزة"],
  hint: ["Add items, then click one in the 3D view or the list to move or turn it. Kitchen and bathroom parts also update the plumbing, electrics and countertop quantities in the plan.", "أضف القطع، ثم انقر قطعة في العرض ثلاثي الأبعاد أو القائمة لتحريكها أو تدويرها. أجزاء المطبخ والحمام تحدّث أيضًا كميات السباكة والكهرباء والرخامة في الخطة."],
  add: ["Add", "أضف"],
  placed: ["In this room", "في هذه الغرفة"],
  none: ["Nothing placed yet.", "لا توجد قطع بعد."],
  rotate: ["Turn 90°", "تدوير ٩٠°"],
  remove: ["Remove", "حذف"],
  select: ["Select", "تحديد"],
  selected: ["Selected", "محدد"],
  across: ["Across (m)", "بالعرض (م)"],
  depth: ["Front to back (m)", "من الأمام للخلف (م)"],
  layout: ["Use suggested layout", "استخدم التوزيع المقترح"],
  layoutQ: ["Replace the items in this room?", "استبدال القطع في هذه الغرفة؟"],
  layoutD: ["The current items are removed and a starter layout for this room type is added.", "ستُحذف القطع الحالية ويُضاف توزيع مبدئي لنوع الغرفة."],
  cancel: ["Cancel", "إلغاء"],
  replace: ["Replace", "استبدال"],
  left: ["Move left", "تحريك لليسار"], right: ["Move right", "تحريك لليمين"], back: ["Move back", "تحريك للخلف"], fwd: ["Move forward", "تحريك للأمام"],
} as const;

interface Props {
  room: Room;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onItems: (items: PlacedItem[]) => void;
}

export function FurniturePanel({ room, selectedId, onSelect, onItems }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const confirm = useConfirm();
  const [group, setGroup] = useState<ItemGroup>(groupFor(room.type));
  const { width: w, length: l } = room;

  const add = (kind: string) => {
    const p = placeAt(kind, 0, 0, 0, w, l);
    if (!p) return;
    onItems([...room.items, p]);
    onSelect(p.id);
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

  const sel = room.items.find((p) => p.id === selectedId);
  const selC = sel ? catalogItem(sel.kind) : undefined;
  const range = sel && selC ? (() => { const { fw, fd } = footprint(selC, sel.rot); return { hx: Math.max(0, w / 2 - fw / 2), hz: Math.max(0, l / 2 - fd / 2) }; })() : null;
  const step = 0.1;

  return (
    <section aria-labelledby="furn-title" className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="furn-title" className="font-display text-xl">{tx("title")}</h3>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">{tx("hint")}</p>
        </div>
        <Button size="sm" variant="outline" onClick={resetLayout}><LayoutTemplate className="size-4" /> {tx("layout")}</Button>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx("add")}>
        {GROUPS.map((g) => (
          <Button key={g.id} size="sm" variant={group === g.id ? "default" : "ghost"} aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
            {pick(lang, g.label)}
          </Button>
        ))}
      </div>
      <ul className="flex flex-wrap gap-2">
        {CATALOG.filter((c) => c.group === group).map((c) => (
          <li key={c.id}>
            <Button size="sm" variant="outline" onClick={() => add(c.id)} aria-label={`${tx("add")} ${pick(lang, c.label)}`}>
              <Plus className="size-3.5" /> {pick(lang, c.label)}
            </Button>
          </li>
        ))}
      </ul>

      <div>
        <p className="mb-2 text-sm font-medium">{tx("placed")} ({room.items.length})</p>
        {room.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tx("none")}</p>
        ) : (
          <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border text-sm">
            {room.items.map((p) => {
              const c = catalogItem(p.kind);
              if (!c) return null;
              const isSel = p.id === selectedId;
              return (
                <li key={p.id} className={cn("flex items-center gap-1 px-2 py-1.5", isSel && "bg-primary/10")}>
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate rounded px-1 py-1 text-start hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                    aria-pressed={isSel}
                    onClick={() => onSelect(isSel ? null : p.id)}
                  >
                    {pick(lang, c.label)}{isSel && <span className="ms-2 text-xs text-primary">· {tx("selected")}</span>}
                  </button>
                  <Button size="icon" variant="ghost" className="size-8" aria-label={`${tx("rotate")}: ${pick(lang, c.label)}`} onClick={() => patch(p.id, (x) => ({ ...x, rot: (((x.rot + 90) % 360) as PlacedItem["rot"]) }))}>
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

      {sel && selC && range && (
        <div className="space-y-3 rounded-lg bg-muted p-3" dir="ltr">
          <p className="text-sm font-medium" dir="auto">{pick(lang, selC.label)}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm" dir="auto">
              <span className="flex justify-between"><span>{tx("across")}</span><span className="tabular-nums">{(sel.x + w / 2).toFixed(2)}</span></span>
              <input type="range" className="mt-1 w-full accent-[var(--primary)]" min={-range.hx} max={range.hx} step={0.05} value={sel.x} disabled={range.hx === 0}
                onChange={(e) => patch(sel.id, (x) => ({ ...x, x: Number(e.target.value) }))} />
            </label>
            <label className="block text-sm" dir="auto">
              <span className="flex justify-between"><span>{tx("depth")}</span><span className="tabular-nums">{(sel.z + l / 2).toFixed(2)}</span></span>
              <input type="range" className="mt-1 w-full accent-[var(--primary)]" min={-range.hz} max={range.hz} step={0.05} value={sel.z} disabled={range.hz === 0}
                onChange={(e) => patch(sel.id, (x) => ({ ...x, z: Number(e.target.value) }))} />
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            <Button size="icon" variant="secondary" aria-label={tx("left")} onClick={() => patch(sel.id, (x) => ({ ...x, x: x.x - step }))}><ArrowLeft className="size-4" /></Button>
            <Button size="icon" variant="secondary" aria-label={tx("right")} onClick={() => patch(sel.id, (x) => ({ ...x, x: x.x + step }))}><ArrowRight className="size-4" /></Button>
            <Button size="icon" variant="secondary" aria-label={tx("back")} onClick={() => patch(sel.id, (x) => ({ ...x, z: x.z - step }))}><ArrowUp className="size-4" /></Button>
            <Button size="icon" variant="secondary" aria-label={tx("fwd")} onClick={() => patch(sel.id, (x) => ({ ...x, z: x.z + step }))}><ArrowDown className="size-4" /></Button>
            <Button size="sm" variant="secondary" onClick={() => patch(sel.id, (x) => ({ ...x, rot: (((x.rot + 90) % 360) as PlacedItem["rot"]) }))}><RotateCw className="size-4" /> {tx("rotate")}</Button>
          </div>
        </div>
      )}
    </section>
  );
}
