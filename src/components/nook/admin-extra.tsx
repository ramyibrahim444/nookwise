import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, ImagePlus, Plus, RotateCcw, Send, Trash2, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirm } from "@/hooks/use-confirm";
import { NotificationList } from "@/components/nook/notifications";
import { ItemThumb, SurfaceThumb } from "@/components/nook/thumb";
import { CHANNELS, DEFAULT_TEMPLATES, DEMO_PASSWORD, EVENT_GROUPS, HOME_SECTIONS, providerServices, type Merchant, type Product, type UnitDefaults } from "@/lib/market-data";
import { addDays, today } from "@/lib/market-schedule";
import { removeMerchant, removeProduct, removeSamples, restoreSamples, saveRequest, simulateAs, updateSettings, upsertMerchant, upsertProduct, useMarket } from "@/lib/market-store";
import { deliveryMode } from "@/lib/notify-delivery";
import { CATALOG, catalogItem, pick, type Bi } from "@/lib/nook-catalog";
import { PROVIDERS, sectionLabel, type Section } from "@/lib/nook-brands";
import { allProducts, CATALOG_SECTIONS, kindsIn, merchantName } from "@/lib/nook-products";
import { UNIT_DEFAULTS, UNIT_TYPES, type UnitType } from "@/lib/nook-units";
import { uid, useLang } from "@/lib/nook-store";
import { goAccountTab } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
const L = (lang: "en" | "ar", b: Bi) => pick(lang, b);

// ---------- Test accounts and "view as" ----------

export function AdminTestAccounts() {
  const lang = useLang();
  const accounts = useMarket((s) => s.accounts);
  const services = useMarket((s) => s.services);
  const demo = accounts.filter((a) => a.sample && a.pass);
  const demoOn = useMarket((st) => st.settings.demo);
  const svcName = (id: string) => pick(lang, services.find((s) => s.id === id)?.name ?? [id, id]);
  const viewAs = (id: string) => { simulateAs(id); goAccountTab("overview"); toast.success(L(lang, ["Now viewing as the test account.", "تعرض المنصة الآن كحساب تجريبي."])); };
  const demoRequest = () => {
    const now = new Date().toISOString();
    saveRequest({
      id: uid("rq"), customerId: "sc-laila", serviceId: "painter", stepId: "p11", title: L(lang, ["Repaint living room and corridor (demo)", "إعادة دهان الريسبشن والطرقة (تجريبي)"]),
      details: "Two coats of washable matt paint, white ceilings, about 120 m² of walls.", answers: {}, sizeM2: 120, rooms: "Living 4.2×4.8 m; Corridor 1.2×4 m",
      level: "standard", materials: "provider", property: { type: "apartment", stage: "semi", floor: 3, elevator: true }, area: "cairo", city: "Nasr City",
      dates: { start: addDays(today(), 7), end: addDays(today(), 12), flex: "1w", time: "any" }, visitNeeded: true, budget: { min: 20000, max: 35000 }, payment: "milestones",
      photos: [], closesAt: `${addDays(today(), 5)}T23:59:00.000Z`, maxOffers: 8, verifiedOnly: false, status: "open", createdAt: now, updatedAt: now,
    });
    toast.success(L(lang, ["Demo request posted — matching painters were notified.", "تم نشر طلب تجريبي — تم تنبيه الدهانين المطابقين."]));
  };
  return (
    <section className="space-y-4">
      <div className="rounded-xl border bg-muted/40 p-4 text-sm">
        <p className="font-medium">{L(lang, ["Test accounts", "حسابات تجريبية"])}</p>
        <p className="mt-1 text-muted-foreground">{L(lang, [`Every test account signs in with the password “${DEMO_PASSWORD}”. “View as” switches the portal to that account without signing out, so you can see its requests, offers, calendar and notifications. Email, WhatsApp and SMS are not sent while viewing.`, `كل حساب تجريبي يدخل بكلمة المرور «${DEMO_PASSWORD}». زر «اعرض كـ» يحوّل المنصة لذلك الحساب دون تسجيل الخروج لترى طلباته وعروضه وتقويمه وإشعاراته. لا يُرسل بريد أو واتساب أو رسائل أثناء العرض.`])}</p>
        <label className="mt-3 flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={demoOn} onChange={(e) => { const on = e.target.checked; updateSettings((st) => ({ ...st, demo: on })); if (on) restoreSamples(); else removeSamples(); }} />
          {L(lang, ["Show demo data (turn off before going live)", "إظهار البيانات التجريبية (أوقفها قبل الإطلاق)"])}
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => { restoreSamples(); toast.success(L(lang, ["Demo data restored.", "تمت استعادة البيانات التجريبية."])); }}><RotateCcw className="size-4" /> {L(lang, ["Restore demo data", "استعادة البيانات التجريبية"])}</Button>
          <Button size="sm" variant="outline" onClick={demoRequest}><Send className="size-4" /> {L(lang, ["Post a demo open request (painter, Cairo)", "انشر طلبًا مفتوحًا تجريبيًا (دهان، القاهرة)"])}</Button>
        </div>
      </div>
      {(["provider", "customer"] as const).map((role) => (
        <div key={role}>
          <h3 className="mb-2 font-semibold">{role === "provider" ? L(lang, ["Providers (vendors)", "مقدمو الخدمة"]) : L(lang, ["Homeowners", "أصحاب الوحدات"])}</h3>
          <ul className="divide-y rounded-xl border">
            {demo.filter((a) => a.role === role).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 p-2.5 text-sm">
                <span className="min-w-40 flex-1">
                  <span className="font-medium">{a.provider?.business || a.name}</span>
                  {a.provider && <span className="block text-xs text-muted-foreground">{providerServices(a).slice(0, 3).map(svcName).join(" · ")}</span>}
                </span>
                <span className="font-mono text-xs" dir="ltr">{a.email}</span>
                <Button size="icon" variant="ghost" className="size-8" aria-label={L(lang, ["Copy email", "نسخ البريد"])} onClick={() => { void navigator.clipboard?.writeText(a.email); toast.success(L(lang, ["Copied", "تم النسخ"])); }}><Copy className="size-4" /></Button>
                <Button size="sm" onClick={() => viewAs(a.id)}><UserCog className="size-4" /> {L(lang, ["View as", "اعرض كـ"])}</Button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

// ---------- Notifications ----------

export function AdminNotifications() {
  const lang = useLang();
  const settings = useMarket((s) => s.settings);
  const notes = useMarket((s) => s.notifications);
  const accounts = useMarket((s) => s.accounts);
  const [ev, setEv] = useState(Object.keys(DEFAULT_TEMPLATES)[0]);
  const [filter, setFilter] = useState("");
  const tpl = settings.templates[ev] ?? DEFAULT_TEMPLATES[ev];
  const setTpl = (part: "title" | "body", i: 0 | 1, v: string) => updateSettings((s) => {
    const cur = s.templates[ev] ?? DEFAULT_TEMPLATES[ev];
    const next = { ...cur, [part]: (i === 0 ? [v, cur[part][1]] : [cur[part][0], v]) as Bi };
    return { ...s, templates: { ...s.templates, [ev]: next } };
  });
  const shown = notes.filter((n) => !filter || n.event === filter || Object.values(n.channels).includes(filter as never));
  const who = (id: string) => { const a = accounts.find((x) => x.id === id); return a ? a.provider?.business || a.name : id; };
  const groupOf = (e: string) => EVENT_GROUPS.find((g) => g.events.includes(e));
  return (
    <section className="space-y-6">
      <div className="rounded-xl border p-4">
        <h3 className="font-semibold">{L(lang, ["Channels", "القنوات"])}</h3>
        <p className="text-sm text-muted-foreground">{L(lang, ["In-app notifications are always on. Switch extra channels on or off for everyone; members choose theirs in Account → Settings.", "إشعارات التطبيق تعمل دائمًا. فعّل أو أوقف القنوات الإضافية للجميع؛ ويختار كل عضو قنواته من الحساب ← الإعدادات."])}</p>
        <div className="mt-2 flex flex-wrap gap-3">
          {CHANNELS.map((c) => (
            <label key={c} className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={settings.channels[c]} onChange={(e) => updateSettings((s) => ({ ...s, channels: { ...s.channels, [c]: e.target.checked } }))} />
              {c === "email" ? L(lang, ["Email", "البريد"]) : c === "whatsapp" ? L(lang, ["WhatsApp", "واتساب"]) : L(lang, ["SMS", "رسائل نصية"])}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{deliveryMode === "simulated"
          ? L(lang, ["This version records external messages as “simulated”. The hosted (Cloudflare) version sends them once the email, WhatsApp and SMS keys are set — see the README.", "هذه النسخة تسجل الرسائل الخارجية كمحاكاة. النسخة المستضافة (Cloudflare) ترسلها بعد ضبط مفاتيح البريد وواتساب والرسائل — راجع ملف README."])
          : L(lang, ["External messages are sent by the server.", "الرسائل الخارجية يرسلها الخادم."])}</p>
      </div>
      <div className="rounded-xl border p-4">
        <h3 className="font-semibold">{L(lang, ["Message templates", "قوالب الرسائل"])}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select aria-label={L(lang, ["Event", "الحدث"])} className={sel} value={ev} onChange={(e) => setEv(e.target.value)}>
            {Object.keys(DEFAULT_TEMPLATES).map((k) => <option key={k} value={k}>{groupOf(k) ? `${pick(lang, groupOf(k)!.label)} · ` : ""}{k}</option>)}
          </select>
          {settings.templates[ev] && <Button size="sm" variant="ghost" onClick={() => updateSettings((s) => { const t = { ...s.templates }; delete t[ev]; return { ...s, templates: t }; })}><RotateCcw className="size-4" /> {L(lang, ["Reset to default", "استعادة الافتراضي"])}</Button>}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {([0, 1] as const).map((i) => (
            <div key={i} className="space-y-2" dir={i === 1 ? "rtl" : "ltr"}>
              <Label htmlFor={`tpl-t-${i}`}>{i === 0 ? "Title (English)" : "العنوان (عربي)"}</Label>
              <Input id={`tpl-t-${i}`} value={tpl.title[i]} onChange={(e) => setTpl("title", i, e.target.value)} />
              <Label htmlFor={`tpl-b-${i}`}>{i === 0 ? "Message (English)" : "الرسالة (عربي)"}</Label>
              <Input id={`tpl-b-${i}`} value={tpl.body[i]} onChange={(e) => setTpl("body", i, e.target.value)} />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{L(lang, ["Placeholders: {from} {service} {amount} {date} {time} {title} {area} {closes} {text} {stars}", "المتغيرات: {from} {service} {amount} {date} {time} {title} {area} {closes} {text} {stars}"])}</p>
      </div>
      <div className="rounded-xl border">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <h3 className="font-semibold">{L(lang, ["Outbox", "صندوق الصادر"])} ({notes.length})</h3>
          <select aria-label={L(lang, ["Filter", "تصفية"])} className={cn(sel, "ms-auto")} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">{L(lang, ["All", "الكل"])}</option>
            <option value="failed">{L(lang, ["Failed", "فشل"])}</option><option value="sent">{L(lang, ["Sent", "أُرسل"])}</option><option value="simulated">{L(lang, ["Simulated", "محاكاة"])}</option>
            {Object.keys(DEFAULT_TEMPLATES).map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </div>
        <div className="max-h-[32rem] overflow-y-auto"><NotificationList items={shown} lang={lang} showTo={who} /></div>
      </div>
    </section>
  );
}

// ---------- Catalogue: merchants and products ----------

async function photoData(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
  const off = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
  const ctx = off.getContext("2d");
  if (!ctx) throw new Error("ctx");
  ctx.drawImage(bmp, 0, 0, off.width, off.height);
  bmp.close();
  let blob = await off.convertToBlob({ type: "image/webp", quality: 0.82 });
  if (blob.type !== "image/webp") blob = await off.convertToBlob({ type: "image/jpeg", quality: 0.82 });
  return await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("read")); r.readAsDataURL(blob); });
}

const blankProduct = (): Product => ({ id: uid("prd"), merchant: PROVIDERS[0].id, kind: "sofa", name: ["", ""], color: "#c9bfae", price: null, unit: ["piece", "قطعة"] });

export function AdminCatalogue() {
  const lang = useLang();
  const confirm = useConfirm();
  const products = useMarket((s) => s.products);
  const merchants = useMarket((s) => s.merchants);
  const hidden = useMarket((s) => s.settings.hiddenProducts);
  const accounts = useMarket((s) => s.accounts);
  const [section, setSection] = useState<Section | "">("");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(40);
  const [draft, setDraft] = useState<Product | null>(null);
  const [mDraft, setMDraft] = useState<Merchant | null>(null);
  const all = useMemo(() => allProducts(products, []), [products]);
  const list = all.filter((p) => (!section || p.section === section) && (!q || [...p.name, ...merchantName(p.merchant, merchants)].some((x) => x.toLowerCase().includes(q.toLowerCase()))));
  const shops = accounts.filter((a) => a.provider && a.provider.core && ["shops"].includes(useMarket.getState().services.find((s) => s.id === a.provider!.core)?.cat ?? ""));
  const toggleHide = (id: string) => updateSettings((s) => ({ ...s, hiddenProducts: s.hiddenProducts.includes(id) ? s.hiddenProducts.filter((x) => x !== id) : [...s.hiddenProducts, id] }));
  const kindOptions = (sec: Section | "") => (sec === "paint" ? ["surface:wall"] : sec === "floor" ? ["surface:floor"] : sec === "wallTile" ? ["surface:tile"] : sec ? kindsIn(sec) : CATALOG.filter((c) => c.group !== "mine").map((c) => c.id));
  const saveDraft = (e: FormEvent) => {
    e.preventDefault();
    if (!draft || !draft.name[0].trim()) { toast.error(L(lang, ["Add a product name.", "أضف اسم المنتج."])); return; }
    upsertProduct({ ...draft, name: [draft.name[0].trim(), draft.name[1].trim() || draft.name[0].trim()] });
    setDraft(null);
    toast.success(L(lang, ["Product saved — it shows in the catalogue.", "تم حفظ المنتج — يظهر في الكتالوج."]));
  };
  const saveMerchant = (e: FormEvent) => {
    e.preventDefault();
    if (!mDraft || !mDraft.name[0].trim()) return;
    upsertMerchant({ ...mDraft, name: [mDraft.name[0].trim(), mDraft.name[1].trim() || mDraft.name[0].trim()] });
    setMDraft(null);
  };
  const variants = draft && !draft.kind.startsWith("surface:") ? catalogItem(draft.kind)?.variants ?? [] : [];
  return (
    <section className="space-y-6">
      <div className="rounded-xl border p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{L(lang, ["Merchants", "المتاجر"])}</h3>
          <span className="text-sm text-muted-foreground">{PROVIDERS.length + merchants.length}</span>
          <Button size="sm" className="ms-auto" onClick={() => setMDraft({ id: uid("m"), name: ["", ""], sections: ["furniture"], note: ["", ""] })}><Plus className="size-4" /> {L(lang, ["Add merchant", "أضف متجرًا"])}</Button>
        </div>
        {mDraft && (
          <form onSubmit={saveMerchant} className="mt-3 grid gap-2 rounded-lg bg-muted/40 p-3 sm:grid-cols-2">
            <div><Label htmlFor="m-en">Name (English)</Label><Input id="m-en" value={mDraft.name[0]} onChange={(e) => setMDraft({ ...mDraft, name: [e.target.value, mDraft.name[1]] })} /></div>
            <div dir="rtl"><Label htmlFor="m-ar">الاسم (عربي)</Label><Input id="m-ar" value={mDraft.name[1]} onChange={(e) => setMDraft({ ...mDraft, name: [mDraft.name[0], e.target.value] })} /></div>
            <div className="sm:col-span-2"><Label htmlFor="m-note">{L(lang, ["Note", "ملاحظة"])}</Label><Input id="m-note" value={mDraft.note[0]} onChange={(e) => setMDraft({ ...mDraft, note: [e.target.value, e.target.value] })} /></div>
            <fieldset className="sm:col-span-2"><legend className="text-sm font-medium">{L(lang, ["Sections", "الأقسام"])}</legend>
              <div className="mt-1 flex flex-wrap gap-2">{CATALOG_SECTIONS.map((sx) => (
                <label key={sx} className="inline-flex items-center gap-1.5 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={mDraft.sections.includes(sx)} onChange={(e) => setMDraft({ ...mDraft, sections: e.target.checked ? [...mDraft.sections, sx] : mDraft.sections.filter((x) => x !== sx) })} /> {pick(lang, sectionLabel[sx])}</label>
              ))}</div>
            </fieldset>
            <div className="flex gap-2 sm:col-span-2"><Button type="submit" size="sm">{L(lang, ["Save", "حفظ"])}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setMDraft(null)}>{L(lang, ["Cancel", "إلغاء"])}</Button></div>
          </form>
        )}
        {merchants.length > 0 && (
          <ul className="mt-3 divide-y rounded-lg border text-sm">
            {merchants.map((m) => (
              <li key={m.id} className="flex items-center gap-2 p-2">
                <span className="flex-1">{pick(lang, m.name)} <span className="text-xs text-muted-foreground">· {m.sections.map((sx) => pick(lang, sectionLabel[sx as Section] ?? [sx, sx])).join(", ")}</span></span>
                <Button size="sm" variant="ghost" onClick={() => setMDraft(m)}>{L(lang, ["Edit", "تعديل"])}</Button>
                <Button size="icon" variant="ghost" className="size-8 text-destructive" aria-label={L(lang, ["Delete", "حذف"])} onClick={async () => { if (await confirm({ title: L(lang, ["Delete this merchant and its products?", "حذف هذا المتجر ومنتجاته؟"]), confirmLabel: L(lang, ["Delete", "حذف"]), cancelLabel: L(lang, ["Cancel", "إلغاء"]), destructive: true })) removeMerchant(m.id); }}><Trash2 className="size-4" /></Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{L(lang, ["Products", "المنتجات"])}</h3>
          <span className="text-sm text-muted-foreground">{all.length} · {L(lang, ["hidden", "مخفي"])} {hidden.length}</span>
          <Button size="sm" className="ms-auto" onClick={() => setDraft(blankProduct())}><Plus className="size-4" /> {L(lang, ["Add product", "أضف منتجًا"])}</Button>
        </div>
        {draft && (
          <form onSubmit={saveDraft} className="mt-3 grid gap-2 rounded-lg bg-muted/40 p-3 sm:grid-cols-3">
            <div><Label htmlFor="p-m">{L(lang, ["Merchant", "المتجر"])}</Label>
              <select id="p-m" className={cn(sel, "w-full")} value={draft.merchant} onChange={(e) => setDraft({ ...draft, merchant: e.target.value })}>
                {[...PROVIDERS.map((p) => ({ id: p.id, name: p.name })), ...merchants].map((m) => <option key={m.id} value={m.id}>{pick(lang, m.name)}</option>)}
              </select>
            </div>
            <div><Label htmlFor="p-k">{L(lang, ["Item type", "نوع القطعة"])}</Label>
              <select id="p-k" className={cn(sel, "w-full")} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value, variant: undefined })}>
                {["surface:wall", "surface:floor", "surface:tile", ...CATALOG.filter((c) => c.group !== "mine").map((c) => c.id)].map((k) => <option key={k} value={k}>{k.startsWith("surface:") ? L(lang, k === "surface:wall" ? ["Wall paint", "دهان حوائط"] : k === "surface:floor" ? ["Floor finish", "أرضيات"] : ["Wall tiles", "سيراميك حوائط"]) : pick(lang, catalogItem(k)!.label)}</option>)}
              </select>
            </div>
            {variants.length > 0 && (
              <div><Label htmlFor="p-v">{L(lang, ["Type", "النوع"])}</Label>
                <select id="p-v" className={cn(sel, "w-full")} value={draft.variant ?? ""} onChange={(e) => setDraft({ ...draft, variant: e.target.value || undefined })}>
                  <option value="">—</option>{variants.map((v) => <option key={v.id} value={v.id}>{pick(lang, v.label)}</option>)}
                </select>
              </div>
            )}
            <div><Label htmlFor="p-en">Name (English)</Label><Input id="p-en" value={draft.name[0]} onChange={(e) => setDraft({ ...draft, name: [e.target.value, draft.name[1]] })} /></div>
            <div dir="rtl"><Label htmlFor="p-ar">الاسم (عربي)</Label><Input id="p-ar" value={draft.name[1]} onChange={(e) => setDraft({ ...draft, name: [draft.name[0], e.target.value] })} /></div>
            <div><Label htmlFor="p-c">{L(lang, ["Colour", "اللون"])}</Label><Input id="p-c" type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} className="h-9 p-1" /></div>
            <div><Label htmlFor="p-lo">{L(lang, ["Price from (EGP)", "السعر من (ج.م)"])}</Label><Input id="p-lo" inputMode="numeric" value={draft.price?.[0] ?? ""} onChange={(e) => { const n = Number(e.target.value) || 0; setDraft({ ...draft, price: n ? [n, Math.max(n, draft.price?.[1] ?? n)] : null }); }} /></div>
            <div><Label htmlFor="p-hi">{L(lang, ["Price to (EGP)", "السعر إلى (ج.م)"])}</Label><Input id="p-hi" inputMode="numeric" value={draft.price?.[1] ?? ""} onChange={(e) => { const n = Number(e.target.value) || 0; setDraft({ ...draft, price: draft.price ? [draft.price[0], Math.max(draft.price[0], n)] : null }); }} /></div>
            <div><Label htmlFor="p-o">{L(lang, ["Listed by shop (optional)", "معروض بواسطة متجر (اختياري)"])}</Label>
              <select id="p-o" className={cn(sel, "w-full")} value={draft.owner ?? ""} onChange={(e) => setDraft({ ...draft, owner: e.target.value || undefined })}>
                <option value="">—</option>{shops.map((a) => <option key={a.id} value={a.id}>{a.provider?.business}</option>)}
              </select>
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm hover:bg-muted">
                <ImagePlus className="size-4" /> {L(lang, ["Upload photo", "ارفع صورة"])}
                <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setDraft({ ...draft, image: await photoData(f) }); } catch { toast.error(L(lang, ["Couldn't read that image.", "تعذرت قراءة الصورة."])); } }} />
              </label>
              {draft.image && <img src={draft.image} alt="" className="size-14 rounded-md border object-cover" />}
              <Button type="submit" size="sm">{L(lang, ["Save product", "احفظ المنتج"])}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>{L(lang, ["Cancel", "إلغاء"])}</Button>
            </div>
          </form>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Input aria-label={L(lang, ["Search", "بحث"])} placeholder={L(lang, ["Search products or merchants", "ابحث في المنتجات أو المتاجر"])} value={q} onChange={(e) => { setQ(e.target.value); setShown(40); }} className="h-9 max-w-64" />
          <select aria-label={L(lang, ["Section", "القسم"])} className={sel} value={section} onChange={(e) => { setSection(e.target.value as Section | ""); setShown(40); }}>
            <option value="">{L(lang, ["All sections", "كل الأقسام"])}</option>
            {CATALOG_SECTIONS.map((sx) => <option key={sx} value={sx}>{pick(lang, sectionLabel[sx])}</option>)}
          </select>
          <span className="self-center text-xs text-muted-foreground">{list.length}</span>
        </div>
        <ul className="mt-3 divide-y rounded-lg border">
          {list.slice(0, shown).map((p) => {
            const isHidden = hidden.includes(p.id);
            return (
              <li key={p.id} className={cn("flex items-center gap-2 p-2 text-sm", isHidden && "opacity-50")}>
                {p.kind === "surface" ? <SurfaceThumb tex={p.tex} hex={p.colors[0]?.hex ?? "#ddd"} image={p.image} alt="" px={48} className="size-10 shrink-0" /> : <ItemThumb spec={{ kind: p.kind, variant: p.variant, color: p.colors[0]?.hex }} image={p.image} alt="" className="size-10 shrink-0" />}
                <span className="min-w-0 flex-1"><span className="block truncate">{pick(lang, p.name)}</span><span className="block truncate text-xs text-muted-foreground">{pick(lang, merchantName(p.merchant, merchants))} · {pick(lang, sectionLabel[p.section])}</span></span>
                {p.custom ? (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => setDraft(products.find((x) => x.id === p.id) ?? null)}>{L(lang, ["Edit", "تعديل"])}</Button>
                    <Button size="icon" variant="ghost" className="size-8 text-destructive" aria-label={L(lang, ["Delete", "حذف"])} onClick={() => removeProduct(p.id)}><Trash2 className="size-4" /></Button>
                  </>
                ) : (
                  <Button size="sm" variant="ghost" aria-pressed={isHidden} onClick={() => toggleHide(p.id)}>{isHidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />} {isHidden ? L(lang, ["Show", "إظهار"]) : L(lang, ["Hide", "إخفاء"])}</Button>
                )}
              </li>
            );
          })}
        </ul>
        {list.length > shown && <Button className="mt-2" variant="outline" size="sm" onClick={() => setShown((n) => n + 40)}>{L(lang, ["Show more", "عرض المزيد"])}</Button>}
        <p className="mt-2 text-xs text-muted-foreground">{L(lang, [`Item types available for new products: ${kindOptions("").length}.`, `أنواع القطع المتاحة للمنتجات الجديدة: ${kindOptions("").length}.`])}</p>
      </div>
    </section>
  );
}

// ---------- Home page, navigation and unit types ----------

const NAV: { id: string; label: Bi }[] = [{ id: "design", label: ["Design ideas", "أفكار التصميم"] }, { id: "rooms", label: ["Rooms & 3D", "الغرف وثلاثي الأبعاد"] }, { id: "plan", label: ["Finishing plan", "خطة التشطيب"] }, { id: "services", label: ["Services", "الخدمات"] }];

export function AdminLayout() {
  const lang = useLang();
  const settings = useMarket((s) => s.settings);
  const order = [...settings.home.order, ...HOME_SECTIONS.map((h) => h.id).filter((id) => !settings.home.order.includes(id))];
  const move = (i: number, d: number) => updateSettings((s) => { const o = [...order]; const j = i + d; if (j < 0 || j >= o.length) return s; [o[i], o[j]] = [o[j], o[i]]; return { ...s, home: { ...s.home, order: o } }; });
  const setUnit = (t: UnitType, p: Partial<UnitDefaults>) => updateSettings((s) => ({ ...s, unitDefaults: { ...s.unitDefaults, [t]: { ...UNIT_DEFAULTS[t], ...(s.unitDefaults[t] ?? {}), ...p } } }));
  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border p-4">
        <h3 className="font-semibold">{L(lang, ["Home page sections", "أقسام الصفحة الرئيسية"])}</h3>
        <p className="text-sm text-muted-foreground">{L(lang, ["Reorder or hide sections under the hero. Edit texts, FAQs and pages in the Site tab.", "رتّب الأقسام أسفل الواجهة أو أخفها. عدّل النصوص والأسئلة والصفحات من تبويب الموقع."])}</p>
        <ul className="mt-3 divide-y rounded-lg border">
          {order.map((id, i) => {
            const h = HOME_SECTIONS.find((x) => x.id === id);
            if (!h) return null;
            const hiddenNow = settings.home.hidden.includes(id);
            return (
              <li key={id} className="flex items-center gap-2 p-2 text-sm">
                <label className="flex flex-1 items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={!hiddenNow} onChange={(e) => updateSettings((s) => ({ ...s, home: { ...s.home, hidden: e.target.checked ? s.home.hidden.filter((x) => x !== id) : [...s.home.hidden, id] } }))} /> {pick(lang, h.label)}</label>
                <Button size="icon" variant="ghost" className="size-8" aria-label={L(lang, ["Move up", "لأعلى"])} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                <Button size="icon" variant="ghost" className="size-8" aria-label={L(lang, ["Move down", "لأسفل"])} disabled={i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
              </li>
            );
          })}
        </ul>
        <h3 className="mt-6 font-semibold">{L(lang, ["Navigation tabs", "تبويبات التنقل"])}</h3>
        <div className="mt-2 flex flex-wrap gap-3">
          {NAV.map((n) => (
            <label key={n.id} className="inline-flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={!settings.navHidden.includes(n.id)} onChange={(e) => updateSettings((s) => ({ ...s, navHidden: e.target.checked ? s.navHidden.filter((x) => x !== n.id) : [...s.navHidden, n.id] }))} /> {pick(lang, n.label)}</label>
          ))}
        </div>
      </div>
      <div className="rounded-xl border p-4">
        <h3 className="font-semibold">{L(lang, ["Unit-type starting points", "نقاط البداية حسب نوع الوحدة"])}</h3>
        <p className="text-sm text-muted-foreground">{L(lang, ["Default rooms and options when an owner picks a unit type.", "الغرف والخيارات الافتراضية عند اختيار نوع الوحدة."])}</p>
        <div className="mt-3 space-y-3">
          {UNIT_TYPES.map((u) => {
            const v = { ...UNIT_DEFAULTS[u.id], ...(settings.unitDefaults[u.id] ?? {}) };
            const num = (k: "bedrooms" | "bathrooms" | "levels" | "balconies", max: number) => (
              <label className="text-xs">{L(lang, k === "bedrooms" ? ["Bedrooms", "غرف نوم"] : k === "bathrooms" ? ["Bathrooms", "حمامات"] : k === "levels" ? ["Floors", "أدوار"] : ["Balconies", "بلكونات"])}
                <select className={cn(sel, "ms-1 h-8")} value={v[k]} onChange={(e) => setUnit(u.id, { [k]: Number(e.target.value) })}>{Array.from({ length: max + 1 }, (_, i) => <option key={i} value={i}>{i}</option>)}</select>
              </label>
            );
            return (
              <div key={u.id} className="rounded-lg bg-muted/40 p-2.5">
                <div className="flex items-center gap-2"><span className="font-medium">{pick(lang, u.label)}</span>
                  {settings.unitDefaults[u.id] && <Button size="sm" variant="ghost" className="ms-auto h-7" onClick={() => updateSettings((s) => { const d = { ...s.unitDefaults }; delete d[u.id]; return { ...s, unitDefaults: d }; })}><RotateCcw className="size-3.5" /> {L(lang, ["Reset", "استعادة"])}</Button>}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">{num("bedrooms", 8)}{num("bathrooms", 8)}{num("levels", 3)}{num("balconies", 4)}</div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  {(["garden", "roof", "stairs", "elevator", "maid", "laundry", "dressing"] as const).map((k) => (
                    <label key={k} className="inline-flex items-center gap-1 text-xs"><input type="checkbox" className="size-3.5 accent-[var(--primary)]" checked={v[k]} onChange={(e) => setUnit(u.id, { [k]: e.target.checked })} /> {k}</label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
