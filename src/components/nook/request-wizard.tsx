import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Pencil, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SvcIcon } from "@/components/nook/market-ui";
import { GOVERNORATES, type Account, type Bi, type OpenRequest, type ScopeQ } from "@/lib/market-data";
import { addDays, fmtDate, isYmd, today } from "@/lib/market-schedule";
import { offerCount, saveRequest, useMarket, useMe } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { PLAN } from "@/lib/nook-plan";
import { uid, useLang, useNook } from "@/lib/nook-store";
import { goAccountTab, goView, useUi } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Post a request — get offers", "انشر طلبك — واستقبل العروض"],
  titleEdit: ["Edit your request", "تعديل طلبك"],
  desc: ["Describe the job once; matching providers send itemised offers you can compare.", "صف العمل مرة واحدة، ويرسل لك مقدمو الخدمة المناسبون عروضًا مفصلة لتقارن بينها."],
  step: ["Step {a} of {b}", "خطوة {a} من {b}"],
  s1: ["Service", "الخدمة"], s2: ["Scope", "التفاصيل"], s3: ["Place & dates", "المكان والمواعيد"], s4: ["Budget & offers", "الميزانية والعروض"], s5: ["Review", "المراجعة"],
  category: ["Category", "الفئة"],
  service: ["Service", "الخدمة"],
  stepQ: ["Finishing step (optional)", "مرحلة التشطيب (اختياري)"],
  noStep: ["Not tied to a step", "غير مرتبط بمرحلة"],
  reqTitle: ["Request title", "عنوان الطلب"],
  titleHint: ["Short and specific, e.g. “Paint 3 bedrooms and the reception”.", "قصير ومحدد، مثل «دهان ٣ غرف نوم والريسبشن»."],
  suggest: ["Suggest a title", "اقترح عنوانًا"],
  details: ["Describe the job", "صف العمل المطلوب"],
  detailsHint: ["Current state, what you want done, anything unusual. At least 20 characters.", "الحالة الحالية والمطلوب وأي ملاحظات خاصة. ٢٠ حرفًا على الأقل."],
  rooms: ["Rooms included", "الغرف المشمولة"],
  size: ["Size (m²)", "المساحة (م²)"],
  sizeHint: ["Filled from the rooms you tick; change it if needed.", "تُحسب من الغرف المختارة ويمكنك تعديلها."],
  level: ["Finishing level", "مستوى التشطيب"],
  economy: ["Economy", "اقتصادي"], standard: ["Standard", "متوسط"], premium: ["Premium", "فاخر"],
  materials: ["Materials supplied by", "الخامات على"],
  mCustomer: ["Me", "أنا"], mProvider: ["The provider", "مقدم الخدمة"], mDiscuss: ["To discuss", "للنقاش"],
  photos: ["Photos (optional, up to 4)", "صور (اختياري، حتى ٤)"],
  addPhotos: ["Add photos", "إضافة صور"],
  removePhoto: ["Remove photo", "حذف الصورة"],
  gov: ["Governorate", "المحافظة"],
  city: ["City / district", "المدينة / الحي"],
  cityHint: ["Your exact address is shared only with the provider you hire.", "عنوانك بالتفصيل يُشارك فقط مع مقدم الخدمة الذي تختاره."],
  ptype: ["Property type", "نوع الوحدة"],
  apartment: ["Apartment", "شقة"], villa: ["Villa", "فيلا"], duplex: ["Duplex", "دوبلكس"], studioT: ["Studio", "ستوديو"],
  pstage: ["Current state", "الحالة الحالية"],
  core: ["Core & shell (طوب أو محارة)", "طوب أو محارة"], semi: ["Semi-finished", "نصف تشطيب"], renovation: ["Renovation", "تجديد"],
  floor: ["Floor number", "رقم الدور"],
  elevator: ["Building has a lift", "يوجد مصعد"],
  start: ["Preferred start date", "تاريخ البدء المفضل"],
  end: ["Finish by (optional)", "الانتهاء قبل (اختياري)"],
  flex: ["Date flexibility", "المرونة في الموعد"],
  exact: ["Exact date", "تاريخ محدد"], f3d: ["± 3 days", "± ٣ أيام"], f1w: ["± 1 week", "± أسبوع"], flexible: ["Flexible", "مرن"],
  time: ["Preferred time", "الوقت المفضل"],
  any: ["Any time", "أي وقت"], morning: ["Morning", "صباحًا"], afternoon: ["Afternoon", "بعد الظهر"], evening: ["Evening", "مساءً"],
  visit: ["I'd like a site visit before the final price", "أريد معاينة قبل السعر النهائي"],
  budget: ["Budget (EGP, optional)", "الميزانية (ج.م، اختياري)"],
  bMin: ["From", "من"], bMax: ["To", "إلى"],
  payment: ["Payment preference", "طريقة الدفع المفضلة"],
  pCash: ["Cash or InstaPay", "نقدًا أو إنستاباي"], pInstal: ["Instalments", "تقسيط"], pBank: ["Bank transfer", "تحويل بنكي"], pAny: ["Open to proposals", "مفتوح للاقتراحات"],
  deadline: ["Accept offers for", "استقبال العروض لمدة"],
  daysWord: ["days", "يوم"],
  maxOffers: ["Maximum offers", "الحد الأقصى للعروض"],
  verifiedOnly: ["Only verified providers can send offers", "استقبال عروض من الموثّقين فقط"],
  declare: ["The details are accurate. My contact details are shared only with the provider I hire.", "البيانات صحيحة، وبيانات التواصل تُشارك فقط مع مقدم الخدمة الذي أختاره."],
  publish: ["Publish request", "نشر الطلب"],
  update: ["Save changes", "حفظ التعديلات"],
  editNote: ["{n} providers already sent offers; they'll see the updated details.", "أرسل {n} من مقدمي الخدمة عروضًا بالفعل، وسيرون التفاصيل المحدثة."],
  back: ["Back", "رجوع"],
  next: ["Next", "التالي"],
  edit: ["Edit", "تعديل"],
  published: ["Request published. Offers will appear under Account → My requests.", "تم نشر الطلب. ستظهر العروض في حسابك ← طلباتي."],
  saved: ["Request updated.", "تم تحديث الطلب."],
  gateT: ["Sign in to post a request", "سجّل الدخول لنشر طلب"],
  gateD: ["Offers come to your account, so you need a free homeowner account. It takes a minute.", "تصل العروض إلى حسابك، لذلك تحتاج حسابًا مجانيًا كصاحب وحدة. يستغرق دقيقة."],
  gateBtn: ["Sign in or create an account", "سجّل الدخول أو أنشئ حسابًا"],
  proGate: ["Requests are posted by homeowners. Sign in with a homeowner account to post one.", "الطلبات ينشرها أصحاب الوحدات. سجّل الدخول بحساب صاحب وحدة لنشر طلب."],
  required: ["required", "مطلوب"],
  yes: ["Yes", "نعم"], no: ["No", "لا"],
  choose: ["Choose…", "اختر…"],
  errService: ["Choose a service.", "اختر الخدمة."],
  errTitle: ["Write a title of 8 to 100 characters.", "اكتب عنوانًا من ٨ إلى ١٠٠ حرف."],
  errDetails: ["Describe the job in at least 20 characters.", "صف العمل في ٢٠ حرفًا على الأقل."],
  errQ: ["Answer: {q}", "أجب عن: {q}"],
  errCity: ["Enter your city or district.", "أدخل المدينة أو الحي."],
  errStart: ["Choose a start date from tomorrow.", "اختر تاريخ بدء من الغد."],
  errEnd: ["The finish date must be after the start date.", "تاريخ الانتهاء يجب أن يكون بعد تاريخ البدء."],
  errBudget: ["The budget “from” must not be higher than “to”.", "الحد الأدنى للميزانية لا يجب أن يزيد عن الأقصى."],
  errDeadline: ["Offers must close before the start date. Pick a shorter period or a later start.", "يجب أن ينتهي استقبال العروض قبل تاريخ البدء. اختر مدة أقصر أو بدءًا أبعد."],
  errDeclare: ["Tick the confirmation to publish.", "ضع علامة التأكيد للنشر."],
  errPhoto: ["That photo couldn't be added.", "تعذّرت إضافة الصورة."],
  rTitle: ["Title", "العنوان"],
  rWhere: ["Where", "المكان"],
  rWhen: ["When", "الموعد"],
  rBudget: ["Budget", "الميزانية"],
  rOffers: ["Offers", "العروض"],
  closes: ["Offers close", "تغلق العروض"],
  notSet: ["Not set", "غير محدد"],
} satisfies Record<string, Bi>;
type K = keyof typeof TX;

const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
const STEPS: K[] = ["s1", "s2", "s3", "s4", "s5"];

function blank(me: Account, serviceId = "", stepId = ""): OpenRequest {
  const at = new Date().toISOString();
  return {
    id: uid("rq"), customerId: me.id, title: "", serviceId, stepId, details: "", answers: {}, sizeM2: null, rooms: "", level: "standard", materials: "discuss",
    property: { type: me.home?.type ?? "apartment", stage: me.home?.stage ?? "core", floor: null, elevator: true }, area: me.area || "cairo", city: me.city,
    dates: { start: addDays(today(), 14), end: "", flex: "3d", time: "any" }, visitNeeded: true, budget: { min: null, max: null }, payment: "cash", photos: [],
    closesAt: "", maxOffers: 5, verifiedOnly: false, status: "open", createdAt: at, updatedAt: at,
  };
}

const closesFor = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(23, 59, 0, 0); return d.toISOString(); };

/** Global "post a request" dialog, opened with postRequest() from anywhere. */
export function RequestWizard() {
  const open = useUi((s) => s.postRequest);
  const set = useUi((s) => s.set);
  const me = useMe();
  const lang = useLang();
  const editing = useMarket((s) => (open?.editId ? s.requests.find((r) => r.id === open.editId) : undefined));
  const close = () => set({ postRequest: null });
  const tx = (k: K) => pick(lang, TX[k]);
  return (
    <Dialog open={!!open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[100dvh] overflow-y-auto max-sm:h-[100dvh] max-sm:max-w-full max-sm:rounded-none sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{editing ? tx("titleEdit") : tx("title")}</DialogTitle>
          <DialogDescription>{tx("desc")}</DialogDescription>
        </DialogHeader>
        {open && (!me ? (
          <div className="space-y-3 rounded-xl border p-4">
            <p className="font-medium">{tx("gateT")}</p>
            <p className="text-sm text-muted-foreground">{tx("gateD")}</p>
            <Button onClick={() => { close(); goView("account"); }}>{tx("gateBtn")}</Button>
          </div>
        ) : me.role !== "customer" ? (
          <p className="rounded-xl border p-4 text-sm">{tx("proGate")}</p>
        ) : (
          <WizardBody key={open.editId ?? `${open.serviceId}-${open.stepId}`} initial={editing ?? blank(me, open.serviceId, open.stepId)} isEdit={!!editing} onDone={(id) => { close(); goAccountTab("requests", id); }} />
        ))}
      </DialogContent>
    </Dialog>
  );
}

function WizardBody({ initial, isEdit, onDone }: { initial: OpenRequest; isEdit: boolean; onDone: (id: string) => void }) {
  const lang = useLang();
  const cats = useMarket((s) => s.cats);
  const services = useMarket((s) => s.services);
  const rooms = useNook((s) => s.rooms);
  const [r, setR] = useState<OpenRequest>(initial);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [declared, setDeclared] = useState(false);
  const [deadline, setDeadline] = useState(() => (initial.closesAt ? Math.max(1, Math.round((Date.parse(initial.closesAt) - Date.now()) / 86400000)) : 3));
  const [picked, setPicked] = useState<string[]>(() => rooms.filter((x) => initial.rooms.includes(x.name)).map((x) => x.id));
  const fileRef = useRef<HTMLInputElement>(null);
  const tx = (k: K, v?: Record<string, string | number>) => Object.entries(v ?? {}).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), pick(lang, TX[k]));
  const svc = services.find((s) => s.id === r.serviceId);
  const [cat, setCat] = useState(svc?.cat ?? cats[0]?.id ?? "");
  const catServices = useMemo(() => services.filter((s) => s.active && s.cat === cat).sort((a, b) => a.order - b.order), [services, cat]);
  const up = (p: Partial<OpenRequest>) => setR((x) => ({ ...x, ...p }));
  const ans = (q: ScopeQ, v: string) => setR((x) => ({ ...x, answers: { ...x.answers, [q.id]: v } }));
  const offers = isEdit ? offerCount(r.id) : 0;

  const pickRooms = (ids: string[]) => {
    setPicked(ids);
    const sel = rooms.filter((x) => ids.includes(x.id));
    up({ rooms: sel.map((x) => `${x.name} ${x.width}×${x.length} m`).join("; "), sizeM2: sel.length ? Math.round(sel.reduce((a, x) => a + x.width * x.length, 0) * 10) / 10 : r.sizeM2 });
  };

  const suggest = () => {
    if (!svc) return;
    const n = picked.length;
    const where = r.city || pick(lang, GOVERNORATES.find((g) => g.id === r.area)?.name ?? ["", ""]);
    up({ title: `${pick(lang, svc.name)}${n ? pick(lang, [` — ${n} room${n > 1 ? "s" : ""}`, ` — ${n} غرف`]) : r.sizeM2 ? ` — ${r.sizeM2} ${pick(lang, ["m²", "م²"])}` : ""}${where ? pick(lang, [` in ${where}`, ` في ${where}`]) : ""}` });
  };

  const check = (i: number): string | null => {
    const k = STEPS[i];
    if (k === "s1") {
      if (!svc) return tx("errService");
      if (r.title.trim().length < 8 || r.title.trim().length > 100) return tx("errTitle");
    }
    if (k === "s2") {
      for (const q of svc?.questions ?? []) if (q.required && !(r.answers[q.id] ?? "").trim()) return tx("errQ", { q: pick(lang, q.label) });
      if (r.details.trim().length < 20) return tx("errDetails");
    }
    if (k === "s3") {
      if (!r.city.trim()) return tx("errCity");
      if (!isYmd(r.dates.start) || r.dates.start <= today()) return tx("errStart");
      if (r.dates.end && (!isYmd(r.dates.end) || r.dates.end < r.dates.start)) return tx("errEnd");
    }
    if (k === "s4") {
      if (r.budget.min !== null && r.budget.max !== null && r.budget.min > r.budget.max) return tx("errBudget");
      if (addDays(today(), deadline) >= r.dates.start) return tx("errDeadline");
    }
    if (k === "s5" && !declared) return tx("errDeclare");
    return null;
  };

  const next = (e: FormEvent) => {
    e.preventDefault();
    const p = check(step);
    if (p) { setErr(p); return; }
    setErr(null);
    if (step < STEPS.length - 1) { setStep(step + 1); return; }
    const final: OpenRequest = { ...r, title: r.title.trim(), details: r.details.trim(), city: r.city.trim(), closesAt: closesFor(deadline), status: "open" };
    saveRequest(final);
    toast.success(isEdit ? tx("saved") : tx("published"));
    onDone(final.id);
  };

  const shrink = async (f: File): Promise<string> => {
    if (!f.type.startsWith("image/") || f.size > 12 * 1024 * 1024) throw new Error("type");
    const bmp = await createImageBitmap(f);
    const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
    const off = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * scale)), Math.max(1, Math.round(bmp.height * scale)));
    off.getContext("2d")?.drawImage(bmp, 0, 0, off.width, off.height);
    const blob = await off.convertToBlob({ type: "image/webp", quality: 0.7 });
    return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(new Error("read")); fr.readAsDataURL(blob); });
  };
  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const out: string[] = [];
    for (const f of Array.from(files).slice(0, 4 - r.photos.length)) { try { out.push(await shrink(f)); } catch { setErr(tx("errPhoto")); } }
    up({ photos: [...r.photos, ...out] });
    if (fileRef.current) fileRef.current.value = "";
  };

  const k = STEPS[step];

  return (
    <form onSubmit={next} className="space-y-5" noValidate>
      <ol className="flex gap-1" aria-label={tx("step", { a: step + 1, b: STEPS.length })}>
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <span className={cn("block h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-muted")} aria-hidden="true" />
            <span className={cn("mt-1 block truncate text-[11px]", i === step ? "font-medium" : "text-muted-foreground")} aria-current={i === step ? "step" : undefined}>{tx(s)}</span>
          </li>
        ))}
      </ol>

      {k === "s1" && (
        <div className="space-y-4">
          <fieldset>
            <legend className="text-sm font-medium">{tx("category")}<Req /></legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {[...cats].sort((a, b) => a.order - b.order).map((c) => (
                <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => { setCat(c.id); up({ serviceId: "", answers: {} }); }}
                  className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm", cat === c.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                  <SvcIcon name={c.icon} /> {pick(lang, c.name)}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="rw-svc">{tx("service")}<Req /></Label>
              <select id="rw-svc" className={selectCls} value={r.serviceId} onChange={(e) => { const s = services.find((x) => x.id === e.target.value); up({ serviceId: e.target.value, answers: {}, stepId: r.stepId || s?.steps[0] || "" }); }} aria-invalid={err === tx("errService") || undefined}>
                <option value="">{tx("choose")}</option>
                {catServices.map((s) => <option key={s.id} value={s.id}>{pick(lang, s.name)}</option>)}
              </select>
            </div>
            <div><Label htmlFor="rw-step">{tx("stepQ")}</Label>
              <select id="rw-step" className={selectCls} value={r.stepId} onChange={(e) => up({ stepId: e.target.value })}>
                <option value="">{tx("noStep")}</option>
                {PLAN.map((p) => <option key={p.id} value={p.id}>{pick(lang, p.title)}</option>)}
              </select>
            </div>
          </div>
          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <Label htmlFor="rw-title">{tx("reqTitle")}<Req /></Label>
              <Button type="button" size="sm" variant="ghost" disabled={!svc} onClick={suggest}>{tx("suggest")}</Button>
            </div>
            <Input id="rw-title" value={r.title} maxLength={100} onChange={(e) => up({ title: e.target.value })} className="mt-1" aria-describedby="rw-title-hint" aria-invalid={err === tx("errTitle") || undefined} />
            <p id="rw-title-hint" className="mt-1 text-xs text-muted-foreground">{tx("titleHint")}</p>
          </div>
        </div>
      )}

      {k === "s2" && (
        <div className="space-y-4">
          {(svc?.questions ?? []).length > 0 && (
            <fieldset className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
              <legend className="px-1 text-sm font-medium">{svc ? pick(lang, svc.name) : ""}</legend>
              {svc!.questions.map((q) => <QuestionField key={q.id} q={q} value={r.answers[q.id] ?? ""} onChange={(v) => ans(q, v)} />)}
            </fieldset>
          )}
          <div>
            <Label htmlFor="rw-details">{tx("details")}<Req /></Label>
            <Textarea id="rw-details" rows={4} maxLength={2000} value={r.details} onChange={(e) => up({ details: e.target.value })} className="mt-1" aria-describedby="rw-details-hint" aria-invalid={err === tx("errDetails") || undefined} />
            <p id="rw-details-hint" className="mt-1 text-xs text-muted-foreground">{tx("detailsHint")}</p>
          </div>
          {rooms.length > 0 && (
            <fieldset>
              <legend className="text-sm font-medium">{tx("rooms")}</legend>
              <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {rooms.map((x) => (
                  <label key={x.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={picked.includes(x.id)} onChange={(e) => pickRooms(e.target.checked ? [...picked, x.id] : picked.filter((y) => y !== x.id))} />
                    <span className="truncate">{x.name} <span className="text-muted-foreground tabular-nums">{(x.width * x.length).toFixed(1)} {pick(lang, ["m²", "م²"])}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div><Label htmlFor="rw-size">{tx("size")}</Label><Input id="rw-size" inputMode="decimal" value={r.sizeM2 ?? ""} onChange={(e) => up({ sizeM2: e.target.value.trim() ? Math.max(0, Number(e.target.value.replace(/[^\d.]/g, "")) || 0) : null })} className="mt-1 tabular-nums" /><p className="mt-1 text-xs text-muted-foreground">{tx("sizeHint")}</p></div>
            <Radio legend={tx("level")} name="rw-level" value={r.level} options={[["economy", tx("economy")], ["standard", tx("standard")], ["premium", tx("premium")]]} onChange={(v) => up({ level: v as OpenRequest["level"] })} />
            <Radio legend={tx("materials")} name="rw-mat" value={r.materials} options={[["customer", tx("mCustomer")], ["provider", tx("mProvider")], ["discuss", tx("mDiscuss")]]} onChange={(v) => up({ materials: v as OpenRequest["materials"] })} />
          </div>
          <div>
            <p className="text-sm font-medium">{tx("photos")}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {r.photos.map((p, i) => (
                <li key={i} className="relative">
                  <img src={p} alt="" className="size-20 rounded-lg border object-cover" />
                  <Button type="button" size="icon" variant="secondary" className="absolute -end-2 -top-2 size-7 rounded-full" aria-label={`${tx("removePhoto")} ${i + 1}`} onClick={() => up({ photos: r.photos.filter((_, k2) => k2 !== i) })}><Trash2 className="size-3.5" /></Button>
                </li>
              ))}
              {r.photos.length < 4 && (
                <li>
                  <input ref={fileRef} id="rw-photos" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void addPhotos(e.target.files)} />
                  <Button type="button" variant="outline" className="size-20 flex-col gap-1 border-dashed text-xs" onClick={() => fileRef.current?.click()}><ImagePlus className="size-5" /> {tx("addPhotos")}</Button>
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {k === "s3" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="rw-gov">{tx("gov")}<Req /></Label><select id="rw-gov" className={selectCls} value={r.area} onChange={(e) => up({ area: e.target.value })}>{GOVERNORATES.map((g) => <option key={g.id} value={g.id}>{pick(lang, g.name)}</option>)}</select></div>
            <div><Label htmlFor="rw-city">{tx("city")}<Req /></Label><Input id="rw-city" value={r.city} maxLength={60} onChange={(e) => up({ city: e.target.value })} autoComplete="address-level2" className="mt-1" aria-describedby="rw-city-hint" aria-invalid={err === tx("errCity") || undefined} /><p id="rw-city-hint" className="mt-1 text-xs text-muted-foreground">{tx("cityHint")}</p></div>
            <div><Label htmlFor="rw-ptype">{tx("ptype")}</Label><select id="rw-ptype" className={selectCls} value={r.property.type} onChange={(e) => up({ property: { ...r.property, type: e.target.value as OpenRequest["property"]["type"] } })}><option value="apartment">{tx("apartment")}</option><option value="villa">{tx("villa")}</option><option value="duplex">{tx("duplex")}</option><option value="studio">{tx("studioT")}</option></select></div>
            <div><Label htmlFor="rw-pstage">{tx("pstage")}</Label><select id="rw-pstage" className={selectCls} value={r.property.stage} onChange={(e) => up({ property: { ...r.property, stage: e.target.value as OpenRequest["property"]["stage"] } })}><option value="core">{tx("core")}</option><option value="semi">{tx("semi")}</option><option value="renovation">{tx("renovation")}</option></select></div>
            <div><Label htmlFor="rw-floor">{tx("floor")}</Label><Input id="rw-floor" type="number" min={-2} max={80} value={r.property.floor ?? ""} onChange={(e) => up({ property: { ...r.property, floor: e.target.value === "" ? null : Math.round(Number(e.target.value)) } })} className="mt-1 tabular-nums" /></div>
            <div className="flex items-end gap-2 pb-1"><Switch id="rw-lift" checked={r.property.elevator} onCheckedChange={(v) => up({ property: { ...r.property, elevator: v } })} /><Label htmlFor="rw-lift">{tx("elevator")}</Label></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="rw-start">{tx("start")}<Req /></Label><Input id="rw-start" type="date" min={addDays(today(), 1)} value={r.dates.start} onChange={(e) => up({ dates: { ...r.dates, start: e.target.value } })} className="mt-1" aria-invalid={err === tx("errStart") || undefined} /></div>
            <div><Label htmlFor="rw-end">{tx("end")}</Label><Input id="rw-end" type="date" min={r.dates.start || today()} value={r.dates.end} onChange={(e) => up({ dates: { ...r.dates, end: e.target.value } })} className="mt-1" aria-invalid={err === tx("errEnd") || undefined} /></div>
            <Radio legend={tx("flex")} name="rw-flex" value={r.dates.flex} options={[["exact", tx("exact")], ["3d", tx("f3d")], ["1w", tx("f1w")], ["flexible", tx("flexible")]]} onChange={(v) => up({ dates: { ...r.dates, flex: v as OpenRequest["dates"]["flex"] } })} />
            <Radio legend={tx("time")} name="rw-time" value={r.dates.time} options={[["any", tx("any")], ["morning", tx("morning")], ["afternoon", tx("afternoon")], ["evening", tx("evening")]]} onChange={(v) => up({ dates: { ...r.dates, time: v as OpenRequest["dates"]["time"] } })} />
          </div>
          <div className="flex items-center gap-2"><Switch id="rw-visit" checked={r.visitNeeded} onCheckedChange={(v) => up({ visitNeeded: v })} /><Label htmlFor="rw-visit">{tx("visit")}</Label></div>
        </div>
      )}

      {k === "s4" && (
        <div className="space-y-4">
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="col-span-2 text-sm font-medium">{tx("budget")}</legend>
            <div><Label htmlFor="rw-bmin">{tx("bMin")}</Label><Input id="rw-bmin" inputMode="numeric" value={r.budget.min ?? ""} onChange={(e) => up({ budget: { ...r.budget, min: e.target.value.trim() ? Math.max(0, Number(e.target.value.replace(/[^\d]/g, "")) || 0) : null } })} className="mt-1 tabular-nums" /></div>
            <div><Label htmlFor="rw-bmax">{tx("bMax")}</Label><Input id="rw-bmax" inputMode="numeric" value={r.budget.max ?? ""} onChange={(e) => up({ budget: { ...r.budget, max: e.target.value.trim() ? Math.max(0, Number(e.target.value.replace(/[^\d]/g, "")) || 0) : null } })} className="mt-1 tabular-nums" aria-invalid={err === tx("errBudget") || undefined} /></div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><Label htmlFor="rw-pay">{tx("payment")}</Label><select id="rw-pay" className={selectCls} value={r.payment} onChange={(e) => up({ payment: e.target.value })}><option value="cash">{tx("pCash")}</option><option value="install">{tx("pInstal")}</option><option value="bank">{tx("pBank")}</option><option value="any">{tx("pAny")}</option></select></div>
            <div><Label htmlFor="rw-deadline">{tx("deadline")}</Label><select id="rw-deadline" className={selectCls} value={deadline} onChange={(e) => setDeadline(Number(e.target.value))} aria-invalid={err === tx("errDeadline") || undefined}>{[1, 2, 3, 5, 7, 10, 14].map((n) => <option key={n} value={n}>{n} {tx("daysWord")}</option>)}</select></div>
            <div><Label htmlFor="rw-max">{tx("maxOffers")}</Label><select id="rw-max" className={selectCls} value={r.maxOffers} onChange={(e) => up({ maxOffers: Number(e.target.value) })}>{[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
          </div>
          <div className="flex items-center gap-2"><Switch id="rw-verified" checked={r.verifiedOnly} onCheckedChange={(v) => up({ verifiedOnly: v })} /><Label htmlFor="rw-verified">{tx("verifiedOnly")}</Label></div>
        </div>
      )}

      {k === "s5" && (
        <div className="space-y-3 text-sm">
          <Review label={tx("rTitle")} onEdit={() => setStep(0)} edit={tx("edit")}><p className="font-medium">{r.title}</p><p className="text-muted-foreground">{svc ? pick(lang, svc.name) : ""}{r.stepId && ` · ${pick(lang, PLAN.find((p) => p.id === r.stepId)?.title ?? ["", ""])}`}</p></Review>
          <Review label={tx("s2")} onEdit={() => setStep(1)} edit={tx("edit")}>
            <p className="whitespace-pre-line">{r.details}</p>
            <AnswerList questions={svc?.questions ?? []} answers={r.answers} />
            <p className="text-muted-foreground">{r.sizeM2 ? `${r.sizeM2} ${pick(lang, ["m²", "م²"])} · ` : ""}{tx(r.level)} · {tx("materials")}: {tx(r.materials === "customer" ? "mCustomer" : r.materials === "provider" ? "mProvider" : "mDiscuss")}{r.photos.length ? ` · ${r.photos.length} 📷` : ""}</p>
          </Review>
          <Review label={tx("rWhere")} onEdit={() => setStep(2)} edit={tx("edit")}><p>{r.city}, {pick(lang, GOVERNORATES.find((g) => g.id === r.area)?.name ?? ["", ""])}{r.property.floor !== null && ` · ${tx("floor")} ${r.property.floor}`}{` · ${tx(r.property.elevator ? "yes" : "no")} ${tx("elevator").toLowerCase()}`}</p></Review>
          <Review label={tx("rWhen")} onEdit={() => setStep(2)} edit={tx("edit")}><p>{fmtDate(r.dates.start, lang, { weekday: "long", day: "numeric", month: "long" })}{r.dates.end && ` – ${fmtDate(r.dates.end, lang)}`} · {tx(r.dates.flex === "3d" ? "f3d" : r.dates.flex === "1w" ? "f1w" : r.dates.flex)} · {tx(r.dates.time)}{r.visitNeeded ? ` · ${tx("visit")}` : ""}</p></Review>
          <Review label={tx("rBudget")} onEdit={() => setStep(3)} edit={tx("edit")}><p>{r.budget.min === null && r.budget.max === null ? tx("notSet") : `${r.budget.min?.toLocaleString(lang === "ar" ? "ar-EG" : "en-US") ?? "…"} – ${r.budget.max?.toLocaleString(lang === "ar" ? "ar-EG" : "en-US") ?? "…"} ${pick(lang, ["EGP", "ج.م"])}`}</p></Review>
          <Review label={tx("rOffers")} onEdit={() => setStep(3)} edit={tx("edit")}><p>{tx("closes")}: {fmtDate(addDays(today(), deadline), lang)} · {tx("maxOffers")}: {r.maxOffers}{r.verifiedOnly ? ` · ${tx("verifiedOnly")}` : ""}</p></Review>
          {isEdit && offers > 0 && <p className="rounded-lg bg-amber-500/10 px-3 py-2">{tx("editNote", { n: offers })}</p>}
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={declared} onChange={(e) => setDeclared(e.target.checked)} /> {tx("declare")}</label>
        </div>
      )}

      {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
      <div className="flex justify-between gap-2 border-t pt-4">
        <Button type="button" variant="ghost" disabled={step === 0} onClick={() => { setErr(null); setStep(step - 1); }}><ArrowLeft className="size-4 rtl:rotate-180" /> {tx("back")}</Button>
        <Button type="submit">{step < STEPS.length - 1 ? <>{tx("next")} <ArrowRight className="size-4 rtl:rotate-180" /></> : isEdit ? <><Check className="size-4" /> {tx("update")}</> : <><Send className="size-4" /> {tx("publish")}</>}</Button>
      </div>
    </form>
  );
}

function Req() {
  return <span className="text-destructive" aria-hidden="true"> *</span>;
}

function Radio({ legend, name, value, options, onChange }: { legend: string; name: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-1 space-y-1 text-sm">
        {options.map(([v, l]) => <label key={v} className="flex items-center gap-2"><input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="size-4 accent-[var(--primary)]" /> {l}</label>)}
      </div>
    </fieldset>
  );
}

function Review({ label, onEdit, edit, children }: { label: string; onEdit: () => void; edit: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border p-3">
      <div className="mb-1 flex items-center justify-between gap-2"><h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</h4><Button type="button" size="sm" variant="ghost" className="h-7" onClick={onEdit}><Pencil className="size-3.5" /> {edit}</Button></div>
      {children}
    </section>
  );
}

export function QuestionField({ q, value, onChange }: { q: ScopeQ; value: string; onChange: (v: string) => void }) {
  const lang = useLang();
  const id = `rq-q-${q.id}`;
  const label = <>{pick(lang, q.label)}{q.unit ? ` (${pick(lang, q.unit)})` : ""}{q.required && <span className="text-destructive" aria-hidden="true"> *</span>}</>;
  if (q.type === "yesno") {
    return (
      <fieldset>
        <legend className="text-sm">{label}</legend>
        <div className="mt-1 flex gap-4 text-sm">
          {(["yes", "no"] as const).map((v) => <label key={v} className="flex items-center gap-1.5"><input type="radio" name={id} checked={value === v} onChange={() => onChange(v)} className="size-4 accent-[var(--primary)]" /> {pick(lang, v === "yes" ? ["Yes", "نعم"] : ["No", "لا"])}</label>)}
        </div>
      </fieldset>
    );
  }
  return (
    <div>
      <Label htmlFor={id} className="text-sm">{label}</Label>
      {q.type === "select" ? (
        <select id={id} className={selectCls} value={value} onChange={(e) => onChange(e.target.value)} aria-required={q.required || undefined}>
          <option value="">{pick(lang, ["Choose…", "اختر…"])}</option>
          {(q.options ?? []).map((o) => <option key={o[0]} value={o[0]}>{pick(lang, o)}</option>)}
        </select>
      ) : (
        <Input id={id} inputMode={q.type === "number" ? "decimal" : undefined} value={value} maxLength={200} onChange={(e) => onChange(q.type === "number" ? e.target.value.replace(/[^\d.]/g, "") : e.target.value)} className="mt-1" aria-required={q.required || undefined} />
      )}
    </div>
  );
}

/** Answers to a service's scope questions, localised. */
export function AnswerList({ questions, answers }: { questions: ScopeQ[]; answers: Record<string, string> }) {
  const lang = useLang();
  const rows = questions.filter((q) => (answers[q.id] ?? "") !== "");
  if (!rows.length) return null;
  return (
    <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
      {rows.map((q) => {
        const v = answers[q.id];
        const shown = q.type === "yesno" ? pick(lang, v === "yes" ? ["Yes", "نعم"] : ["No", "لا"]) : q.type === "select" ? pick(lang, q.options?.find((o) => o[0] === v) ?? [v, v]) : `${v}${q.unit ? ` ${pick(lang, q.unit)}` : ""}`;
        return <div key={q.id} className="flex justify-between gap-2"><dt className="text-muted-foreground">{pick(lang, q.label)}</dt><dd className="text-end font-medium">{shown}</dd></div>;
      })}
    </dl>
  );
}
