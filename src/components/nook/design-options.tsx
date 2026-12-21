import { useState } from "react";
import { Check, Copy, Pencil, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useConfirm } from "@/hooks/use-confirm";
import { pick, type Bi } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import { applyView, deleteOption, duplicateOption, makeView, renameOption, resetRoom, roomsWithOptions, saveAsNew, switchTo, type ResetWhat } from "@/lib/nook-options";
import { useLang, useNook } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const T = {
  opts: ["Design options for this room", "خيارات تصميم هذه الغرفة"],
  optsHint: ["Save several designs and switch between them. The walk-through, plan and video show the active option.", "احفظ أكثر من تصميم وبدّل بينها. الجولة والمخطط والفيديو تعرض الخيار النشط."],
  saveFirst: ["Save this design as option A", "احفظ هذا التصميم كخيار أ"], saveNew: ["New option (copy of this one)", "خيار جديد (نسخة من الحالي)"],
  rename: ["Rename", "إعادة تسمية"], dup: ["Duplicate", "تكرار"], del: ["Delete", "حذف"], save: ["Save", "حفظ"], cancel: ["Cancel", "إلغاء"],
  delQ: ["Delete “{n}”?", "حذف «{n}»؟"], delD: ["The room switches to another saved option.", "ستنتقل الغرفة لخيار محفوظ آخر."],
  reset: ["Reset…", "إعادة ضبط…"], resetQ: ["Reset this part of the room?", "إعادة ضبط هذا الجزء من الغرفة؟"], resetGo: ["Reset", "إعادة ضبط"],
  rItems: ["Item details", "تفاصيل القطع"], rItemsD: ["Clear the type, size, colour and brand of every item here.", "إزالة النوع والمقاس واللون والماركة لكل القطع هنا."],
  rLayout: ["Furniture layout", "توزيع الأثاث"], rLayoutD: ["Replace the items with the suggested layout for this room type.", "استبدال القطع بالتوزيع المقترح لهذا النوع من الغرف."],
  rFin: ["Finishes", "التشطيبات"], rFinD: ["Back to the concept colours for walls, floor and tiles.", "العودة لألوان الفكرة للحوائط والأرضية والسيراميك."],
  rAll: ["Whole room", "الغرفة كلها"], rAllD: ["Suggested layout and concept colours.", "التوزيع المقترح وألوان الفكرة."],
  views: ["Home views", "عروض الوحدة"], viewsHint: ["A view remembers which saved option each room shows, so you can compare whole-home designs.", "العرض يتذكر أي خيار تعرضه كل غرفة، لتقارن تصميمات الوحدة كاملة."],
  current: ["Current (as edited)", "الحالي (كما عدّلته)"], saveView: ["Save as a view", "احفظ كعرض"], viewName: ["View name", "اسم العرض"],
  needOpts: ["Save at least two options in a room first.", "احفظ خيارين على الأقل في غرفة أولًا."], show: ["Show", "اعرض"],
  start: ["Starting point", "نقطة البداية"], change: ["Change", "تغيير"], close: ["Close", "إغلاق"],
  startHint: ["Pick the kind of home: it sets the usual rooms and floors. You can add or remove anything afterwards.", "اختر نوع الوحدة: يضبط الغرف والأدوار المعتادة. يمكنك الإضافة أو الحذف بعد ذلك."],
  bedrooms: ["Bedrooms", "غرف النوم"], bathrooms: ["Bathrooms", "الحمامات"], levels: ["Floors", "الأدوار"], balconies: ["Balconies", "البلكونات"],
  garden: ["Garden", "حديقة"], roof: ["Roof terrace", "روف"], stairs: ["Internal stairs", "سلم داخلي"], elevator: ["Private elevator", "مصعد خاص"],
  maid: ["Maid's room", "غرفة خدمة"], laundry: ["Laundry", "غرفة غسيل"], dressing: ["Dressing room", "غرفة ملابس"],
  creates: ["Creates {n} rooms:", "سينشئ {n} غرفة:"], apply: ["Use this starting point", "استخدم نقطة البداية هذه"],
  applyQ: ["Replace your rooms?", "استبدال غرفك؟"], applyD: ["Your current rooms, saved options and views are replaced by the new starting point.", "ستُستبدل غرفك الحالية وخياراتها المحفوظة والعروض بنقطة البداية الجديدة."],
  summary: ["{t} · {n} rooms on {f} floor(s)", "{t} · {n} غرفة على {f} دور"], custom: ["Your own layout", "تخطيطك الخاص"],
} as const satisfies Record<string, Bi>;


const chip = "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

function useTx() {
  const lang = useLang();
  return { lang, tx: (k: keyof typeof T, v?: Record<string, string | number>) => pick(lang, T[k]).replace(/\{(\w+)\}/g, (_, x: string) => String(v?.[x] ?? "")) };
}

/** Saved options for one room, and resets. */
export function DesignOptions({ room, onRoom, bare }: { room: Room; onRoom: (fn: (r: Room) => Room) => void; bare?: boolean }) {
  const { lang, tx } = useTx();
  const confirm = useConfirm();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const opts = room.options ?? [];
  const active = opts.find((o) => o.id === room.activeOption);
  const reset = async (what: ResetWhat, d: keyof typeof T) => {
    if (!(await confirm({ title: tx("resetQ"), description: tx(d), confirmLabel: tx("resetGo"), cancelLabel: tx("cancel") }))) return;
    onRoom((r) => resetRoom(r, what));
    setResetOpen(false);
  };
  return (
    <section aria-label={tx("opts")} className={cn("space-y-2", !bare && "rounded-xl border bg-card p-3")}>
      <div className="flex flex-wrap items-center gap-1.5">
        <h3 className="me-1 text-sm font-semibold">{tx("opts")}</h3>
        {opts.map((o) => (
          <button key={o.id} type="button" aria-pressed={room.activeOption === o.id} onClick={() => onRoom((r) => switchTo(r, o.id))}
            className={cn(chip, room.activeOption === o.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {room.activeOption === o.id && <Check className="size-3.5" aria-hidden="true" />}{o.name}
          </button>
        ))}
        <Button size="sm" variant="outline" className="h-8" onClick={() => onRoom((r) => saveAsNew(r, lang))}>
          {opts.length ? <Plus className="size-4" /> : <Save className="size-4" />} {opts.length ? tx("saveNew") : tx("saveFirst")}
        </Button>
        <Button size="sm" variant="ghost" className="ms-auto h-8" aria-expanded={resetOpen} onClick={() => setResetOpen((v) => !v)}><RotateCcw className="size-4" /> {tx("reset")}</Button>
      </div>
      <p className="text-xs text-muted-foreground">{tx("optsHint")}</p>
      {active && !renaming && (
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => { setName(active.name); setRenaming(true); }}><Pencil className="size-3.5" /> {tx("rename")}</Button>
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onRoom((r) => duplicateOption(r, active.id, lang))}><Copy className="size-3.5" /> {tx("dup")}</Button>
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-destructive" onClick={async () => {
            if (await confirm({ title: tx("delQ", { n: active.name }), description: tx("delD"), confirmLabel: tx("del"), cancelLabel: tx("cancel"), destructive: true })) onRoom((r) => deleteOption(r, active.id));
          }}><Trash2 className="size-3.5" /> {tx("del")}</Button>
        </div>
      )}
      {active && renaming && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onRoom((r) => renameOption(r, active.id, name)); setRenaming(false); }}>
          <Input aria-label={tx("rename")} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-8" />
          <Button size="sm" type="submit">{tx("save")}</Button>
          <Button size="sm" type="button" variant="ghost" onClick={() => setRenaming(false)}>{tx("cancel")}</Button>
        </form>
      )}
      {resetOpen && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {([["items", "rItems", "rItemsD"], ["layout", "rLayout", "rLayoutD"], ["finishes", "rFin", "rFinD"], ["room", "rAll", "rAllD"]] as const).map(([w, l, d]) => (
            <button key={w} type="button" onClick={() => void reset(w, d)} className="rounded-lg border p-2 text-start text-sm hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
              <span className="font-medium">{tx(l)}</span>
              <span className="block text-xs text-muted-foreground">{tx(d)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Whole-home views: which option each room shows. */
export function HomeViews({ bare }: { bare?: boolean } = {}) {
  const { lang, tx } = useTx();
  const confirm = useConfirm();
  const rooms = useNook((s) => s.rooms);
  const views = useNook((s) => s.views) ?? [];
  const activeView = useNook((s) => s.activeView);
  const update = useNook((s) => s.update);
  const [name, setName] = useState("");
  const ready = roomsWithOptions(rooms).length > 0;
  const show = (id: string) => {
    const v = views.find((x) => x.id === id);
    update((d) => (v ? { ...d, rooms: applyView(d.rooms, v), activeView: v.id } : { ...d, activeView: undefined }));
  };
  const save = () => {
    const v = makeView(rooms, name.trim() || `${lang === "ar" ? "عرض" : "View"} ${views.length + 1}`);
    update((d) => ({ ...d, views: [...(d.views ?? []), v], activeView: v.id }));
    setName("");
  };
  const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
  return (
    <section aria-label={tx("views")} className={cn("space-y-2", !bare && "rounded-xl border bg-card p-3")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{tx("views")}</h3>
        <select aria-label={tx("views")} className={sel} value={activeView ?? ""} onChange={(e) => show(e.target.value)}>
          <option value="">{tx("current")}</option>
          {views.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        {activeView && (
          <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => {
            const v = views.find((x) => x.id === activeView);
            if (v && await confirm({ title: tx("delQ", { n: v.name }), description: tx("viewsHint"), confirmLabel: tx("del"), cancelLabel: tx("cancel"), destructive: true }))
              update((d) => ({ ...d, views: (d.views ?? []).filter((x) => x.id !== v.id), activeView: undefined }));
          }}><Trash2 className="size-4" /> {tx("del")}</Button>
        )}
      </div>
      {ready ? (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Input aria-label={tx("viewName")} placeholder={tx("viewName")} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-9 max-w-56" />
          <Button size="sm" type="submit" className="h-9"><Save className="size-4" /> {tx("saveView")}</Button>
        </form>
      ) : <p className="text-xs text-muted-foreground">{tx("needOpts")}</p>}
      <p className="text-xs text-muted-foreground">{tx("viewsHint")}</p>
    </section>
  );
}
