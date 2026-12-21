import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConfirm } from "@/hooks/use-confirm";
import { pick } from "@/lib/nook-catalog";
import { useLang, useNook } from "@/lib/nook-store";
import { SAMPLE_HOMES, homeArea, sampleRooms, schematicSvg } from "@/lib/sample-homes";
import { layoutRooms } from "@/lib/fp-rooms";

/** "Start from a sample apartment": typical layouts with a schematic preview. */
export function SampleHomes({ onLoaded }: { onLoaded?: () => void } = {}) {
  const lang = useLang();
  const update = useNook((s) => s.update);
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const load = async (id: string) => {
    const h = SAMPLE_HOMES.find((x) => x.id === id);
    if (!h) return;
    const ok = await confirm({
      title: pick(lang, ["Replace your rooms with this layout?", "استبدال غرفك بهذا التوزيع؟"]),
      description: pick(lang, ["Your current rooms, furniture and finishes are replaced. Your plan checklist and choices stay.", "سيتم استبدال الغرف والأثاث والتشطيبات الحالية. تبقى قائمة المهام واختياراتك."]),
      confirmLabel: pick(lang, ["Use this layout", "استخدم هذا التوزيع"]), cancelLabel: pick(lang, ["Cancel", "إلغاء"]),
    });
    if (!ok) return;
    const res = layoutRooms(sampleRooms(h, lang), lang, { sample: true, freshItems: true });
    update((d) => ({ ...d, rooms: res.rooms, plans: res.plans, views: [], activeView: undefined, started: true }));
    setOpen(false);
    onLoaded?.();
    toast.success(pick(lang, [`Loaded: ${h.name[0]}`, `تم التحميل: ${h.name[1]}`]));
  };
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}><LayoutDashboard className="size-4" /> {pick(lang, ["Start from a sample apartment", "ابدأ من شقة نموذجية"])}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal">{pick(lang, ["Sample apartments", "شقق نموذجية"])}</DialogTitle>
            <DialogDescription>{pick(lang, ["Typical Egyptian layouts. Load one, then adjust each room's size to your plan.", "توزيعات مصرية شائعة. حمّل واحدًا ثم عدّل مقاس كل غرفة حسب مخططك."])}</DialogDescription>
          </DialogHeader>
          <ul className="grid gap-4 sm:grid-cols-3">
            {SAMPLE_HOMES.map((h) => (
              <li key={h.id} className="flex flex-col rounded-xl border p-3">
                <img src={`data:image/svg+xml;utf8,${encodeURIComponent(schematicSvg(h, lang))}`} alt={pick(lang, ["Schematic of ", "مخطط "]) + pick(lang, h.name)} className="aspect-[4/3] w-full rounded-md border bg-white object-contain" />
                <p className="mt-2 font-medium">{pick(lang, h.name)}</p>
                <p className="text-xs text-muted-foreground">{pick(lang, h.note)} · {h.rooms.length} {pick(lang, ["rooms", "غرف"])} · {homeArea(h).toFixed(0)} {pick(lang, ["m² net", "م² صافي"])}</p>
                <Button size="sm" className="mt-auto" onClick={() => void load(h.id)}>{pick(lang, ["Use this layout", "استخدم هذا التوزيع"])}</Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
