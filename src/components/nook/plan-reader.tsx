import { useEffect, useMemo, useState } from "react";
import { Loader2, ScanSearch, PencilRuler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ROOM_TYPES, defaultItems, pick, type Bi, type RoomType } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import { uid, useLang } from "@/lib/nook-store";
import { ROOM_NAMES } from "@/lib/nook-units";
import { ROOM_TONE } from "@/lib/fp-library";
import { planFromRects } from "@/lib/fp-rooms";
import type { Plans, TraceImage } from "@/lib/fp-model";
import { guessScale, readPlan, toMetres, type PlanReading } from "@/lib/plan-vision";

const TX = {
  title: ["Rooms found in your drawing", "الغرف اللي لقيناها في الرسمة"],
  sub: ["Check the rooms and type one real length — the overall width of the home — so every size is right. Nothing changes until you confirm.", "راجع الغرف واكتب طول حقيقي واحد — العرض الكلي للوحدة — عشان كل المقاسات تبقى صح. مفيش حاجة هتتغير غير لما تأكد."],
  reading: ["Reading the drawing…", "بنقرا الرسمة…"],
  none: ["We couldn't find closed rooms in this picture. It works best on a clear plan with dark walls, photographed straight on. You can still trace it by hand.", "مقدرناش نلاقي غرف مقفولة في الصورة دي. بتشتغل أحسن مع مخطط واضح بحوائط غامقة ومتصوّر من فوق على طول. لسه تقدر ترسم عليه بإيدك."],
  width: ["Overall width (m)", "العرض الكلي (م)"], length: ["Overall length (m)", "الطول الكلي (م)"],
  scaleHint: ["Take it from the drawing's dimension line or the developer's brochure.", "خدها من خط المقاس في الرسمة أو من بروشور المطوّر."],
  total: ["Total of the rooms", "إجمالي الغرف"],
  room: ["Room", "الغرفة"], type: ["Type", "النوع"], size: ["Size (m)", "المقاس (م)"], keep: ["Keep", "إبقاء"], name: ["Name", "الاسم"],
  build: ["Sizes are correct — build my plan", "المقاسات صحيحة — اعمل المسقط"],
  trace: ["Trace it myself instead", "هرسم عليه بنفسي"],
  cancel: ["Cancel", "إلغاء"],
  note: ["Doors, windows and furniture are added automatically; fix anything on the next step. The drawing stays faintly under the plan so you can compare.", "الأبواب والشبابيك والأثاث بتتضاف لوحدها؛ صلّح أي حاجة في الخطوة الجاية. الرسمة بتفضل باهتة تحت المسقط عشان تقارن."],
} satisfies Record<string, Bi>;

export interface PlanSource { src: string; w: number; h: number }
interface Edit { name: string; type: RoomType; keep: boolean }

/** Decode a data URL and shrink it to at most `max` px for reading. */
async function raster(src: string, max = 700) {
  const blob = await (await fetch(src)).blob();
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const off = new OffscreenCanvas(w, h);
  const ctx = off.getContext("2d");
  if (!ctx) throw new Error("ctx");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return ctx.getImageData(0, 0, w, h);
}

function nameFor(type: RoomType, n: number, total: number, lang: "en" | "ar") {
  const key = type === "living" ? "living" : type === "bathroom" ? "bath" : type;
  const base = ROOM_NAMES[key] ?? ROOM_TYPES.find((t) => t.id === type)?.label ?? ["Room", "غرفة"];
  return total > 1 ? `${pick(lang, base)} ${n}` : pick(lang, base);
}

/**
 * Reads rooms off an uploaded plan picture, lets the owner check them and set the scale,
 * then builds a floor plan with walls, doors, windows and furniture.
 */
export function PlanReader({ source, level = 0, onCancel, onTrace, onApply }: {
  source: PlanSource | null;
  level?: number;
  onCancel: () => void;
  /** Fall back to tracing by hand. */
  onTrace?: () => void;
  onApply: (res: { rooms: Room[]; plans: Plans }) => void;
}) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const [reading, setReading] = useState<PlanReading | null>(null);
  const [busy, setBusy] = useState(false);
  const [mpp, setMpp] = useState(0.02);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [wText, setWText] = useState("");

  useEffect(() => {
    if (!source) return;
    let live = true;
    setBusy(true);
    setReading(null);
    void raster(source.src).then((img) => {
      if (!live) return;
      const r = readPlan(img);
      const s = guessScale(r);
      const first = toMetres(r, s);
      const count = (t: RoomType) => first.filter((x) => x.type === t).length;
      const seen = new Map<RoomType, number>();
      setReading(r);
      setMpp(s);
      setWText(((r.box.x1 - r.box.x0) * s).toFixed(2));
      setEdits(first.map((x) => { const n = (seen.get(x.type) ?? 0) + 1; seen.set(x.type, n); return { name: nameFor(x.type, n, count(x.type), lang), type: x.type, keep: true }; }));
    }).catch(() => { if (live) setReading({ rooms: [], width: 1, height: 1, wall: 4, box: { x0: 0, z0: 0, x1: 1, z1: 1 } }); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [source, lang]);

  const rooms = useMemo(() => (reading ? toMetres(reading, mpp) : []), [reading, mpp]);
  const boxW = reading ? reading.box.x1 - reading.box.x0 : 1, boxH = reading ? reading.box.z1 - reading.box.z0 : 1;
  const total = rooms.reduce((s, r, i) => s + (edits[i]?.keep === false ? 0 : r.w * r.l), 0);
  const setWidth = (v: string) => { setWText(v); const n = Number(v.replace(",", ".")); if (n > 1 && n < 200) setMpp(n / boxW); };
  const setLength = (v: string) => { const n = Number(v.replace(",", ".")); if (n > 1 && n < 200) { setMpp(n / boxH); setWText(((n / boxH) * boxW).toFixed(2)); } };
  const edit = (i: number, p: Partial<Edit>) => setEdits((list) => list.map((e, k) => (k === i ? { ...e, ...p } : e)));

  const build = () => {
    if (!reading || !source) return;
    const list: Room[] = [];
    rooms.forEach((r, i) => {
      const e = edits[i];
      if (!e?.keep) return;
      list.push({ id: uid("r"), name: e.name.trim() || nameFor(e.type, 1, 1, lang), type: e.type, width: r.w, length: r.l, height: 2.8, items: defaultItems(e.type, r.w, r.l), px: r.x, pz: r.z, ...(level ? { level } : {}) });
    });
    if (!list.length) return;
    const res = planFromRects(list, lang, { freshItems: true });
    // Keep the drawing faintly under the plan, lined up with the rooms.
    const k = source.w / reading.width;
    const trace: TraceImage = { src: source.src, x: -reading.box.x0 * mpp, z: -reading.box.z0 * mpp, mpp: mpp / k, opacity: 0.3, pw: source.w, ph: source.h };
    const key = String(level);
    onApply({ rooms: res.rooms, plans: { ...res.plans, [key]: { ...res.plans[key], trace } } });
  };

  return (
    <Dialog open={!!source} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl font-normal"><ScanSearch className="size-5 text-primary" aria-hidden="true" /> {tx("title")}</DialogTitle>
          <DialogDescription>{tx("sub")}</DialogDescription>
        </DialogHeader>
        {busy && <p className="flex items-center gap-2 py-8 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 animate-spin" aria-hidden="true" /> {tx("reading")}</p>}
        {!busy && reading && !rooms.length && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200" role="status">{tx("none")}</p>}
        {!busy && reading && source && rooms.length > 0 && (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <figure className="min-w-0">
              <svg viewBox={`0 0 ${reading.width} ${reading.height}`} className="w-full rounded-lg border bg-white" role="img" aria-labelledby="pr-cap">
                <title id="pr-cap">{tx("title")}</title>
                <image href={source.src} x={0} y={0} width={reading.width} height={reading.height} preserveAspectRatio="none" opacity={0.8} />
                {reading.rooms.map((p, i) => {
                  if (!rooms[i]) return null;
                  const e = edits[i];
                  const fs = Math.max(10, reading.width / 40);
                  return (
                    <g key={i} opacity={e?.keep === false ? 0.25 : 1}>
                      <rect x={p.x0} y={p.z0} width={p.x1 - p.x0} height={p.z1 - p.z0} fill={ROOM_TONE[e?.type ?? "bedroom"]} fillOpacity={0.28} stroke={ROOM_TONE[e?.type ?? "bedroom"]} strokeWidth={Math.max(1.5, reading.width / 300)} />
                      <circle cx={(p.x0 + p.x1) / 2} cy={(p.z0 + p.z1) / 2} r={fs * 0.9} fill="#1c1917" />
                      <text x={(p.x0 + p.x1) / 2} y={(p.z0 + p.z1) / 2} textAnchor="middle" dominantBaseline="central" fontSize={fs} fill="#fff" fontWeight={700}>{i + 1}</text>
                    </g>
                  );
                })}
              </svg>
              <figcaption className="mt-1 text-xs text-muted-foreground">{tx("note")}</figcaption>
            </figure>
            <div className="min-w-0 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div><Label htmlFor="pr-w" className="text-xs">{tx("width")}</Label><Input id="pr-w" inputMode="decimal" className="h-9 tabular-nums" value={wText} onChange={(e) => setWidth(e.target.value)} /></div>
                <div><Label htmlFor="pr-l" className="text-xs">{tx("length")}</Label><Input id="pr-l" key={mpp.toFixed(5)} inputMode="decimal" className="h-9 tabular-nums" defaultValue={(boxH * mpp).toFixed(2)} onBlur={(e) => setLength(e.target.value)} /></div>
              </div>
              <p className="text-xs text-muted-foreground">{tx("scaleHint")} {tx("total")}: <span className="font-medium tabular-nums text-foreground">{total.toFixed(1)} {pick(lang, ["m²", "م²"])}</span></p>
              <table className="w-full text-sm">
                <caption className="sr-only">{tx("title")}</caption>
                <thead><tr className="text-start text-xs text-muted-foreground"><th scope="col" className="w-8 text-start font-normal">#</th><th scope="col" className="text-start font-normal">{tx("room")}</th><th scope="col" className="text-start font-normal">{tx("size")}</th><th scope="col" className="w-10 font-normal">{tx("keep")}</th></tr></thead>
                <tbody>
                  {rooms.map((r, i) => {
                    const e = edits[i];
                    if (!e) return null;
                    return (
                      <tr key={i} className="border-t align-top">
                        <td className="py-1.5 font-semibold tabular-nums">{i + 1}</td>
                        <td className="space-y-1 py-1.5 pe-2">
                          <Input aria-label={`${tx("name")} ${i + 1}`} className="h-8" value={e.name} onChange={(ev) => edit(i, { name: ev.target.value })} />
                          <select aria-label={`${tx("type")} ${i + 1}`} className="h-8 w-full rounded-md border border-input bg-background px-1 text-xs" value={e.type} onChange={(ev) => { const t = ev.target.value as RoomType; edit(i, { type: t, name: nameFor(t, i + 1, 1, lang) }); }}>
                            {ROOM_TYPES.map((t) => <option key={t.id} value={t.id}>{pick(lang, t.label)}</option>)}
                          </select>
                        </td>
                        <td className="py-1.5 tabular-nums" dir="ltr">{r.w.toFixed(2)} × {r.l.toFixed(2)}<br /><span className="text-xs text-muted-foreground">{(r.w * r.l).toFixed(1)} {pick(lang, ["m²", "م²"])}</span></td>
                        <td className="py-1.5 text-center"><input type="checkbox" className="size-4 accent-primary" aria-label={`${tx("keep")} ${e.name}`} checked={e.keep} onChange={(ev) => edit(i, { keep: ev.target.checked })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <DialogFooter className="gap-2 sm:justify-between">
          {onTrace ? <Button variant="ghost" onClick={onTrace}><PencilRuler className="size-4" /> {tx("trace")}</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onCancel}>{tx("cancel")}</Button>
            <Button disabled={busy || !rooms.length || !edits.some((e) => e.keep)} onClick={build}>{tx("build")}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
