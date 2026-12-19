import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirm } from "@/hooks/use-confirm";
import { NOOK_KIND_MIME, pick, type CustomItem } from "@/lib/nook-catalog";
import { uid, useLang, useNook } from "@/lib/nook-store";

const TX = {
  title: ["Add furniture from a photo", "أضف قطعة من صورة"],
  hint: ["Upload a photo of a piece you own or want to buy (a plain background works best). Enter its real size and it is placed in the room at that size; a plain background is removed automatically.", "ارفع صورة لقطعة تملكها أو تنوي شراءها (الخلفية السادة أفضل). أدخل مقاسها الحقيقي وستوضع في الغرفة بنفس المقاس، وتُزال الخلفية السادة تلقائيًا."],
  pick: ["Choose a photo", "اختر صورة"],
  working: ["Preparing the photo…", "جارٍ تجهيز الصورة…"],
  name: ["Name", "الاسم"], kind: ["What is it?", "ما هي؟"],
  w: ["Width (m)", "العرض (م)"], d: ["Depth (m)", "العمق (م)"], h: ["Height (m)", "الارتفاع (م)"],
  wall: ["Stands against a wall", "توضع ملاصقة للحائط"],
  add: ["Place in this room", "ضعها في هذه الغرفة"],
  cancel: ["Cancel", "إلغاء"],
  removed: ["Background removed", "تمت إزالة الخلفية"],
  kept: ["Background kept (it wasn't plain) — the photo shows as a panel", "لم تُزل الخلفية (ليست سادة) — ستظهر الصورة كلوح"],
  mine: ["Your photo pieces", "قطعك من الصور"],
  none: ["No photo pieces yet.", "لا توجد قطع من الصور بعد."],
  del: ["Delete", "حذف"],
  delQ: ["Delete this photo piece?", "حذف هذه القطعة؟"],
  delD: ["It is removed from every room it was placed in.", "ستُحذف من كل الغرف الموضوعة فيها."],
  bad: ["That file isn't a photo we can read. Try a JPG or PNG.", "لا يمكن قراءة هذا الملف. جرّب صورة JPG أو PNG."],
  sizeQ: ["Is this the real size?", "هل هذا هو المقاس الحقيقي؟"],
  sizeD: ["{name}: width {w} m × depth {d} m × height {h} m. It is placed in the room at exactly this size, so measure the real piece (or check the store's spec sheet).", "{name}: عرض {w} م × عمق {d} م × ارتفاع {h} م. ستوضع في الغرفة بهذا المقاس بالضبط، فقِس القطعة الحقيقية (أو راجع مواصفات المحل)."],
  sizeOdd: [" Some values look unusual for this kind of piece — please double-check.", " بعض القيم غير معتادة لهذا النوع — راجعها من فضلك."],
  sizeYes: ["Yes, place it", "نعم، ضعها"], sizeFix: ["Let me fix it", "سأعدلها"],
  full: ["Couldn't save the photo: browser storage is full. Delete an older photo piece and try again.", "تعذر حفظ الصورة: مساحة التخزين ممتلئة. احذف قطعة قديمة وحاول مجددًا."],
} as const;

const KINDS = [
  { id: "sofa", label: ["Sofa", "كنبة"], w: 2.0, d: 0.9, wall: true },
  { id: "chair", label: ["Chair / armchair", "كرسي / فوتيه"], w: 0.8, d: 0.8, wall: false },
  { id: "table", label: ["Table", "ترابيزة"], w: 1.2, d: 0.7, wall: false },
  { id: "bed", label: ["Bed", "سرير"], w: 1.6, d: 2.0, wall: true },
  { id: "cabinet", label: ["Cabinet / unit", "دولاب / وحدة"], w: 1.2, d: 0.5, wall: true },
  { id: "decor", label: ["Lamp / plant / decor", "أباجورة / نبات / ديكور"], w: 0.5, d: 0.5, wall: false },
] as const;

/** Shrink, remove a plain background (flood fill from the edges), crop and encode the photo. */
async function cutout(file: File): Promise<{ src: string; aspect: number; removed: boolean }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 420 / Math.max(bmp.width, bmp.height));
  const W = Math.max(1, Math.round(bmp.width * scale)), H = Math.max(1, Math.round(bmp.height * scale));
  const off = new OffscreenCanvas(W, H);
  const ctx = off.getContext("2d");
  if (!ctx) throw new Error("no 2d");
  ctx.drawImage(bmp, 0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  // Background colour from the border.
  const border: number[] = [];
  for (let x = 0; x < W; x++) border.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) border.push(y * W, y * W + W - 1);
  let r = 0, g = 0, b = 0;
  for (const i of border) { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; }
  r /= border.length; g /= border.length; b /= border.length;
  const dist = (i: number) => Math.hypot(d[i * 4] - r, d[i * 4 + 1] - g, d[i * 4 + 2] - b);
  const spread = border.reduce((s, i) => s + dist(i), 0) / border.length;
  let removed = false;
  let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
  if (spread < 30) {
    const seen = new Uint8Array(W * H);
    const stack: number[] = border.filter((i) => dist(i) < 55);
    stack.forEach((i) => { seen[i] = 1; });
    while (stack.length) {
      const i = stack.pop()!;
      d[i * 4 + 3] = 0;
      const x = i % W, y = (i / W) | 0;
      for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (n >= 0 && !seen[n] && dist(n) < 55) { seen[n] = 1; stack.push(n); }
      }
    }
    // Soften the edge and find the object's bounds.
    let minX = W, minY = H, maxX = -1, maxY = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (d[i * 4 + 3] === 0) continue;
      const edge = (x > 0 && d[(i - 1) * 4 + 3] === 0) || (x < W - 1 && d[(i + 1) * 4 + 3] === 0) || (y > 0 && d[(i - W) * 4 + 3] === 0) || (y < H - 1 && d[(i + W) * 4 + 3] === 0);
      if (edge) d[i * 4 + 3] = 170;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    const kept = maxX >= 0 ? (maxX - minX + 1) * (maxY - minY + 1) : 0;
    if (kept > W * H * 0.04) {
      removed = true;
      x0 = minX; y0 = minY; x1 = maxX; y1 = maxY;
      ctx.putImageData(img, 0, 0);
    }
  }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const out = new OffscreenCanvas(cw, ch);
  out.getContext("2d")?.drawImage(off, x0, y0, cw, ch, 0, 0, cw, ch);
  let blob = await out.convertToBlob({ type: "image/webp", quality: 0.85 });
  if (blob.type !== "image/webp") blob = await out.convertToBlob({ type: "image/png" });
  const src = await new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(new Error("read"));
    fr.readAsDataURL(blob);
  });
  return { src, aspect: cw / ch, removed };
}

const num = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number(v) || lo));

/** Upload a furniture photo, give it real dimensions, and drop it into the room. */
export function PhotoFurniture({ onAdd }: { onAdd: (kind: string) => void }) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const { custom, rooms, update } = useNook();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ src: string; aspect: number; removed: boolean; name: string; kind: string; w: string; d: string; h: string; wall: boolean } | null>(null);

  const onFile = async (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/") || typeof OffscreenCanvas === "undefined") { setError(tx("bad")); return; }
    setBusy(true);
    try {
      const r = await cutout(f);
      const k = KINDS[0];
      const base = f.name.replace(/\.[^.]+$/, "").slice(0, 40) || pick(lang, k.label);
      setDraft({ ...r, name: base, kind: k.id, w: String(k.w), d: String(k.d), h: (k.w / r.aspect).toFixed(2), wall: k.wall });
    } catch {
      setError(tx("bad"));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const setKind = (id: string) => {
    if (!draft) return;
    const k = KINDS.find((x) => x.id === id) ?? KINDS[0];
    setDraft({ ...draft, kind: id, w: String(k.w), d: String(k.d), h: (k.w / draft.aspect).toFixed(2), wall: k.wall });
  };
  const setW = (v: string) => draft && setDraft({ ...draft, w: v, h: Number(v) > 0 ? (Number(v) / draft.aspect).toFixed(2) : draft.h });

  const add = async () => {
    if (!draft) return;
    const item: CustomItem = { id: uid("photo-"), name: draft.name.trim() || pick(lang, KINDS[0].label), w: num(draft.w, 0.1, 6), d: num(draft.d, 0.05, 4), h: num(draft.h, 0.1, 3), src: draft.src, wall: draft.wall };
    // Always confirm the real size before it goes into the room.
    const k = KINDS.find((x) => x.id === draft.kind) ?? KINDS[0];
    const odd = item.w > k.w * 2.2 || item.w < k.w * 0.3 || item.h > 2.6 || item.d > Math.max(1.2, k.d * 2.5);
    const desc = pick(lang, TX.sizeD).replace("{name}", item.name).replace("{w}", item.w.toFixed(2)).replace("{d}", item.d.toFixed(2)).replace("{h}", item.h.toFixed(2)) + (odd ? pick(lang, TX.sizeOdd) : "");
    if (!(await confirm({ title: tx("sizeQ"), description: desc, confirmLabel: tx("sizeYes"), cancelLabel: tx("sizeFix") }))) return;
    update((d) => ({ ...d, custom: [...d.custom, item] }));
    if (useNook.getState().saveState === "failed") { setError(tx("full")); }
    onAdd(item.id);
    setDraft(null);
  };
  const del = async (c: CustomItem) => {
    if (!(await confirm({ title: tx("delQ"), description: tx("delD"), confirmLabel: tx("del"), cancelLabel: tx("cancel"), destructive: true }))) return;
    update((d) => ({ ...d, custom: d.custom.filter((x) => x.id !== c.id), rooms: d.rooms.map((r) => ({ ...r, items: r.items.filter((p) => p.kind !== c.id) })) }));
  };
  const used = (id: string) => rooms.some((r) => r.items.some((p) => p.kind === id));
  const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{tx("hint")}</p>
      <input ref={fileRef} type="file" accept="image/*" className="sr-only" aria-label={tx("pick")} onChange={(e) => onFile(e.target.files?.[0])} />
      {!draft && (
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {busy ? tx("working") : tx("pick")}
        </Button>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {draft && (
        <div className="grid gap-3 rounded-lg border bg-background p-3 sm:grid-cols-[8rem_1fr]">
          <div className="nk-checker grid h-32 place-items-center overflow-hidden rounded-md border">
            <img src={draft.src} alt={draft.name} className="max-h-full max-w-full object-contain" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <p className="col-span-full text-xs text-muted-foreground">{draft.removed ? tx("removed") : tx("kept")}</p>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="ph-name">{tx("name")}</Label>
              <Input id="ph-name" className="mt-1" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div className="col-span-2">
              <Label htmlFor="ph-kind">{tx("kind")}</Label>
              <select id="ph-kind" className={selectCls} value={draft.kind} onChange={(e) => setKind(e.target.value)}>
                {KINDS.map((k) => <option key={k.id} value={k.id}>{pick(lang, k.label)}</option>)}
              </select>
            </div>
            <div><Label htmlFor="ph-w">{tx("w")}</Label><Input id="ph-w" type="number" step="0.05" min="0.1" max="6" className="mt-1 tabular-nums" value={draft.w} onChange={(e) => setW(e.target.value)} /></div>
            <div><Label htmlFor="ph-d">{tx("d")}</Label><Input id="ph-d" type="number" step="0.05" min="0.05" max="4" className="mt-1 tabular-nums" value={draft.d} onChange={(e) => setDraft({ ...draft, d: e.target.value })} /></div>
            <div><Label htmlFor="ph-h">{tx("h")}</Label><Input id="ph-h" type="number" step="0.05" min="0.1" max="3" className="mt-1 tabular-nums" value={draft.h} onChange={(e) => setDraft({ ...draft, h: e.target.value })} /></div>
            <label className="col-span-full flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-primary" checked={draft.wall} onChange={(e) => setDraft({ ...draft, wall: e.target.checked })} /> {tx("wall")}
            </label>
            <div className="col-span-full flex flex-wrap gap-2">
              <Button type="button" onClick={add}>{tx("add")}</Button>
              <Button type="button" variant="ghost" onClick={() => setDraft(null)}>{tx("cancel")}</Button>
            </div>
          </div>
        </div>
      )}
      <div>
        <p className="mb-2 text-sm font-medium">{tx("mine")}</p>
        {custom.length === 0 ? <p className="text-sm text-muted-foreground">{tx("none")}</p> : (
          <ul className="flex flex-wrap gap-2">
            {custom.map((c) => (
              <li key={c.id} className="flex items-center gap-1 rounded-md border bg-background ps-1">
                <button
                  type="button"
                  draggable
                  onDragStart={(e) => { e.dataTransfer.setData(NOOK_KIND_MIME, c.id); e.dataTransfer.effectAllowed = "copy"; }}
                  onClick={() => onAdd(c.id)}
                  className="flex cursor-grab items-center gap-2 rounded px-1 py-1 text-sm hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                  aria-label={`${tx("add")}: ${c.name}`}
                >
                  <img src={c.src} alt="" className="nk-checker size-9 rounded object-contain" />
                  <span className="max-w-32 truncate">{c.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{c.w}×{c.d}×{c.h}</span>
                </button>
                <Button size="icon" variant="ghost" className="size-8 text-destructive" aria-label={`${tx("del")}: ${c.name}${used(c.id) ? " *" : ""}`} onClick={() => del(c)}><Trash2 className="size-4" /></Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
