import { useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { AdminSiteEditor } from "@/components/nook/admin-sheet";
import { AdminCatalogue, AdminLayout, AdminNotifications, AdminTestAccounts } from "@/components/nook/admin-extra";
import { AdminCatalogSources } from "@/components/nook/admin-catalog-sources";
import { PricingEditor } from "@/components/nook/pricing-editor";
import { JobThread } from "@/components/nook/jobs-panel";
import { StateBadge } from "@/components/nook/requests-board";
import { Stars, StatusBadge, SvcIcon, WhoName } from "@/components/nook/market-ui";
import { useConfirm } from "@/hooks/use-confirm";
import { PRICE_MODELS, hiresOf, providerServices, questionsFor, scoreOf, type Bi, type ScopeQ, type Service, type ServiceCat } from "@/lib/market-data";
import { closesIn, fmtMoney, requestState } from "@/lib/market-schedule";
import {
  deleteAccount, deleteRating, deleteRequest, moveService, newCatId, newServiceId, removeCat, removeSamples, removeService, restoreCatalogue, restoreSamples,
  saveAccount, updateRating, updateRequest, updateSettings, upsertCat, upsertService, useMarket,
} from "@/lib/market-store";
import { SECTIONS, type Section } from "@/lib/nook-brands";
import { pick } from "@/lib/nook-catalog";
import { PLAN } from "@/lib/nook-plan";
import { uid, useLang } from "@/lib/nook-store";
import { useUi } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

const ICON_CHOICES = ["hammer", "ruler", "hardhat", "store", "droplets", "zap", "paintbrush", "grid", "layers", "brick", "axe", "square", "app-window", "gem", "umbrella", "snowflake", "sparkles", "palette", "clipboard-check", "cpu", "house", "list-checks", "paint-bucket", "bath", "sofa", "chef-hat", "refrigerator", "lamp", "boxes", "wrench"];

const TX = {
  title: ["Admin", "الإدارة"],
  intro: ["Manage the site, the services catalogue, providers, members, reviews and requests.", "أدر الموقع وقائمة الخدمات ومقدمي الخدمة والأعضاء والتقييمات والطلبات."],
  site: ["Site content", "محتوى الموقع"],
  services: ["Services", "الخدمات"],
  providers: ["Providers", "مقدمو الخدمة"],
  members: ["Members", "الأعضاء"],
  reviews: ["Reviews", "التقييمات"],
  jobs: ["Service requests", "طلبات الخدمة"],
  cats: ["Categories", "الفئات"],
  addCat: ["Add category", "إضافة فئة"],
  addSvc: ["Add service", "إضافة خدمة"],
  restore: ["Restore default catalogue", "استعادة القائمة الافتراضية"],
  restoreQ: ["Replace all categories and services with the defaults?", "استبدال كل الفئات والخدمات بالافتراضية؟"],
  nameEn: ["Name (English)", "الاسم (إنجليزي)"],
  nameAr: ["Name (Arabic)", "الاسم (عربي)"],
  descEn: ["Description (English)", "الوصف (إنجليزي)"],
  descAr: ["Description (Arabic)", "الوصف (عربي)"],
  cat: ["Category", "الفئة"],
  icon: ["Icon", "الأيقونة"],
  unit: ["Default pricing", "التسعير الافتراضي"],
  steps: ["Offered on these plan steps", "يظهر في مراحل الخطة"],
  sections: ["Offered in these room-studio sections", "يظهر في أقسام استوديو الغرف"],
  spots: ["Also offered on", "يظهر أيضًا في"],
  concept: ["Design ideas", "أفكار التصميم"],
  rooms: ["Rooms studio header", "أعلى استوديو الغرف"],
  active: ["Active", "مفعّلة"],
  edit: ["Edit", "تعديل"],
  del: ["Delete", "حذف"],
  delQ: ["Delete {x}?", "حذف {x}؟"],
  delCatD: ["Its services are deleted too. Providers keep their profiles.", "سيتم حذف خدماتها أيضًا. يحتفظ مقدمو الخدمة بملفاتهم."],
  cancel: ["Cancel", "إلغاء"],
  up: ["Move up", "تحريك لأعلى"],
  down: ["Move down", "تحريك لأسفل"],
  providersN: ["{n} providers", "{n} مقدم خدمة"],
  newSvc: ["New service", "خدمة جديدة"],
  newCat: ["New category", "فئة جديدة"],
  search: ["Search", "بحث"],
  verified: ["Verified", "موثّق"],
  featured: ["Featured", "مميز"],
  suspended: ["Suspended", "موقوف"],
  view: ["View", "عرض"],
  sample: ["Sample", "تجريبي"],
  rmSamples: ["Remove sample listings", "حذف الإعلانات التجريبية"],
  rmSamplesQ: ["Remove all sample providers, customers, jobs and reviews?", "حذف كل مقدمي الخدمة والعملاء والطلبات والتقييمات التجريبية؟"],
  addSamples: ["Restore sample listings", "استعادة الإعلانات التجريبية"],
  role: ["Role", "الدور"],
  customer: ["Homeowner", "صاحب وحدة"],
  provider: ["Provider", "مقدم خدمة"],
  joined: ["Joined", "انضم"],
  none: ["Nothing here.", "لا يوجد شيء."],
  hide: ["Hide", "إخفاء"],
  show: ["Show", "إظهار"],
  hidden: ["Hidden", "مخفي"],
  c2p: ["Homeowner → provider", "صاحب وحدة ← مقدم خدمة"],
  p2c: ["Provider → homeowner", "مقدم خدمة ← صاحب وحدة"],
  deviceNote: ["In this version, admin changes apply to this browser.", "في هذه النسخة تُطبَّق تغييرات الإدارة على هذا المتصفح."],
  questions: ["Request questions", "أسئلة الطلب"],
  questionsHint: ["Asked when a homeowner posts a request for this service. Required answers must be filled before posting.", "تُسأل عند نشر طلب لهذه الخدمة، والإجابات المطلوبة يجب ملؤها قبل النشر."],
  qType: ["Answer type", "نوع الإجابة"],
  tNumber: ["Number", "رقم"], tSelect: ["Choice", "اختيار"], tText: ["Text", "نص"], tYesNo: ["Yes / no", "نعم / لا"],
  unitEn: ["Unit (English)", "الوحدة (إنجليزي)"], unitAr: ["Unit (Arabic)", "الوحدة (عربي)"],
  qOptions: ["Choices, one per line: English | Arabic", "الخيارات، سطر لكل خيار: إنجليزي | عربي"],
  qRequired: ["Required", "مطلوب"],
  addQuestion: ["Add question", "إضافة سؤال"],
  requests: ["Open requests", "الطلبات المفتوحة"],
  offersN: ["{n} offers", "{n} عروض"],
  cancelReq: ["Close request", "إغلاق الطلب"],
  cancelReqQ: ["Close this request? Providers can't send more offers.", "إغلاق هذا الطلب؟ لن يتمكن مقدمو الخدمة من إرسال عروض."],
  showOffers: ["Offers", "العروض"],
  saved: ["Saved.", "تم الحفظ."],
} satisfies Record<string, Bi>;
type K = keyof typeof TX;

const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

function useTx() {
  const lang = useLang();
  return (k: K, v?: Record<string, string | number>) => Object.entries(v ?? {}).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), pick(lang, TX[k]));
}

export function AdminView({ canEdit }: { canEdit: boolean }) {
  const t = useTx();
  const lang = useLang();
  const jobs = useMarket((s) => s.jobs);
  const newJobs = jobs.filter((j) => j.status === "requested").length;
  if (!canEdit) return null;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="font-display text-3xl tracking-tight sm:text-5xl">{t("title")}</h1>
      <p className="mt-2 text-muted-foreground">{t("intro")}</p>
      <Tabs defaultValue="services" className="mt-6">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="h-auto">
            <TabsTrigger value="services">{t("services")}</TabsTrigger>
            <TabsTrigger value="providers">{t("providers")}</TabsTrigger>
            <TabsTrigger value="members">{t("members")}</TabsTrigger>
            <TabsTrigger value="reviews">{t("reviews")}</TabsTrigger>
            <TabsTrigger value="jobs">{t("jobs")}{newJobs > 0 && ` (${newJobs})`}</TabsTrigger>
            <TabsTrigger value="requests">{t("requests")}</TabsTrigger>
            <TabsTrigger value="catalogue">{pick(lang, ["Catalogue", "الكتالوج"])}</TabsTrigger>
            <TabsTrigger value="pricing">{pick(lang, ["Prices & constants", "الأسعار والثوابت"])}</TabsTrigger>
            <TabsTrigger value="notify">{pick(lang, ["Notifications", "الإشعارات"])}</TabsTrigger>
            <TabsTrigger value="layout">{pick(lang, ["Home & layout", "الرئيسية والتخطيط"])}</TabsTrigger>
            <TabsTrigger value="test">{pick(lang, ["Test accounts", "حسابات تجريبية"])}</TabsTrigger>
            <TabsTrigger value="site">{t("site")}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="services" className="pt-4"><ServicesAdmin /></TabsContent>
        <TabsContent value="providers" className="pt-4"><ProvidersAdmin /></TabsContent>
        <TabsContent value="members" className="pt-4"><MembersAdmin /></TabsContent>
        <TabsContent value="reviews" className="pt-4"><ReviewsAdmin /></TabsContent>
        <TabsContent value="jobs" className="pt-4"><JobsAdmin /></TabsContent>
        <TabsContent value="requests" className="pt-4"><RequestsAdmin /></TabsContent>
        <TabsContent value="catalogue" className="pt-4"><AdminCatalogue /></TabsContent>
        <TabsContent value="pricing" className="space-y-6 pt-4"><AdminPricing /><AdminCatalogSources /></TabsContent>
        <TabsContent value="notify" className="pt-4"><AdminNotifications /></TabsContent>
        <TabsContent value="layout" className="pt-4"><AdminLayout /></TabsContent>
        <TabsContent value="test" className="pt-4"><AdminTestAccounts /></TabsContent>
        <TabsContent value="site" className="pt-4"><div className="max-w-2xl"><AdminSiteEditor /></div></TabsContent>
      </Tabs>
    </div>
  );
}

function ServicesAdmin() {
  const t = useTx();
  const lang = useLang();
  const cats = useMarket((s) => s.cats);
  const services = useMarket((s) => s.services);
  const accounts = useMarket((s) => s.accounts);
  const confirm = useConfirm();
  const [open, setOpen] = useState<string | null>(null);
  const sortedCats = [...cats].sort((a, b) => a.order - b.order);
  const sorted = [...services].sort((a, b) => a.order - b.order);
  const count = (sid: string) => accounts.filter((a) => a.provider && providerServices(a).includes(sid)).length;

  const addService = (cat: string) => {
    const s: Service = { id: newServiceId(), cat, name: [pick("en", TX.newSvc), pick("ar", TX.newSvc)], desc: ["", ""], icon: "wrench", steps: [], sections: [], spots: [], unit: "quote", active: true, order: services.length + 1, questions: questionsFor("") };
    upsertService(s);
    setOpen(s.id);
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="ad-cats">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="ad-cats" className="font-display text-2xl">{t("cats")}</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => upsertCat({ id: newCatId(), name: [pick("en", TX.newCat), pick("ar", TX.newCat)], desc: ["", ""], icon: "wrench", order: cats.length + 1 })}><Plus className="size-4" /> {t("addCat")}</Button>
            <Button variant="ghost" size="sm" onClick={async () => { if (await confirm({ title: t("restoreQ"), confirmLabel: t("restore"), cancelLabel: t("cancel"), destructive: true })) restoreCatalogue(); }}><RotateCcw className="size-4" /> {t("restore")}</Button>
          </div>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {sortedCats.map((c) => <CatEditor key={c.id} c={c} onDelete={async () => { if (await confirm({ title: t("delQ", { x: pick(lang, c.name) }), description: t("delCatD"), confirmLabel: t("del"), cancelLabel: t("cancel"), destructive: true })) removeCat(c.id); }} />)}
        </ul>
      </section>

      {sortedCats.map((c) => (
        <section key={c.id} aria-labelledby={`ad-svc-${c.id}`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 id={`ad-svc-${c.id}`} className="flex items-center gap-2 font-semibold"><SvcIcon name={c.icon} /> {pick(lang, c.name)}</h3>
            <Button size="sm" variant="outline" onClick={() => addService(c.id)}><Plus className="size-4" /> {t("addSvc")}</Button>
          </div>
          <ul className="divide-y rounded-2xl border">
            {sorted.filter((s) => s.cat === c.id).map((s) => (
              <li key={s.id} className="p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <SvcIcon name={s.icon} className="text-primary" />
                  <span className={cn("min-w-0 flex-1 font-medium", !s.active && "text-muted-foreground line-through")}>{pick(lang, s.name)}</span>
                  <span className="text-xs text-muted-foreground">{t("providersN", { n: count(s.id) })}</span>
                  <Switch checked={s.active} onCheckedChange={(v) => upsertService({ ...s, active: v })} aria-label={`${t("active")}: ${pick(lang, s.name)}`} />
                  <Button size="icon" variant="ghost" className="size-8" aria-label={`${t("up")}: ${pick(lang, s.name)}`} onClick={() => moveService(s.id, -1)}><ArrowUp className="size-4" /></Button>
                  <Button size="icon" variant="ghost" className="size-8" aria-label={`${t("down")}: ${pick(lang, s.name)}`} onClick={() => moveService(s.id, 1)}><ArrowDown className="size-4" /></Button>
                  <Button size="sm" variant="ghost" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>{t("edit")} <ChevronDown className={cn("size-4 transition-transform", open === s.id && "rotate-180")} /></Button>
                </div>
                {open === s.id && <ServiceEditor s={s} cats={sortedCats} onDelete={async () => { if (await confirm({ title: t("delQ", { x: pick(lang, s.name) }), confirmLabel: t("del"), cancelLabel: t("cancel"), destructive: true })) { removeService(s.id); setOpen(null); } }} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CatEditor({ c, onDelete }: { c: ServiceCat; onDelete: () => void }) {
  const t = useTx();
  const up = (p: Partial<ServiceCat>) => upsertCat({ ...c, ...p });
  return (
    <li className="space-y-2 rounded-2xl border p-3">
      <div className="grid grid-cols-2 gap-2">
        <div><Label htmlFor={`cn-en-${c.id}`}>{t("nameEn")}</Label><Input id={`cn-en-${c.id}`} value={c.name[0]} onChange={(e) => up({ name: [e.target.value, c.name[1]] })} className="mt-1" /></div>
        <div><Label htmlFor={`cn-ar-${c.id}`}>{t("nameAr")}</Label><Input id={`cn-ar-${c.id}`} dir="rtl" value={c.name[1]} onChange={(e) => up({ name: [c.name[0], e.target.value] })} className="mt-1" /></div>
        <div><Label htmlFor={`cd-en-${c.id}`}>{t("descEn")}</Label><Input id={`cd-en-${c.id}`} value={c.desc[0]} onChange={(e) => up({ desc: [e.target.value, c.desc[1]] })} className="mt-1" /></div>
        <div><Label htmlFor={`cd-ar-${c.id}`}>{t("descAr")}</Label><Input id={`cd-ar-${c.id}`} dir="rtl" value={c.desc[1]} onChange={(e) => up({ desc: [c.desc[0], e.target.value] })} className="mt-1" /></div>
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="w-40"><Label htmlFor={`ci-${c.id}`}>{t("icon")}</Label><IconSelect id={`ci-${c.id}`} value={c.icon} onChange={(icon) => up({ icon })} /></div>
        <Button size="sm" variant="ghost" className="text-destructive" onClick={onDelete}><Trash2 className="size-4" /> {t("del")}</Button>
      </div>
    </li>
  );
}

function IconSelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <SvcIcon name={value} className="size-5 shrink-0 text-primary" />
      <select id={id} className={selectCls} value={value} onChange={(e) => onChange(e.target.value)}>
        {ICON_CHOICES.map((i) => <option key={i} value={i}>{i}</option>)}
      </select>
    </div>
  );
}

function ServiceEditor({ s, cats, onDelete }: { s: Service; cats: ServiceCat[]; onDelete: () => void }) {
  const t = useTx();
  const lang = useLang();
  const up = (p: Partial<Service>) => upsertService({ ...s, ...p });
  const toggle = <T,>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v));
  return (
    <div className="mt-3 space-y-4 rounded-xl bg-muted/40 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor={`sn-en-${s.id}`}>{t("nameEn")}</Label><Input id={`sn-en-${s.id}`} value={s.name[0]} onChange={(e) => up({ name: [e.target.value, s.name[1]] })} className="mt-1" /></div>
        <div><Label htmlFor={`sn-ar-${s.id}`}>{t("nameAr")}</Label><Input id={`sn-ar-${s.id}`} dir="rtl" value={s.name[1]} onChange={(e) => up({ name: [s.name[0], e.target.value] })} className="mt-1" /></div>
        <div><Label htmlFor={`sd-en-${s.id}`}>{t("descEn")}</Label><Textarea id={`sd-en-${s.id}`} rows={2} value={s.desc[0]} onChange={(e) => up({ desc: [e.target.value, s.desc[1]] })} className="mt-1" /></div>
        <div><Label htmlFor={`sd-ar-${s.id}`}>{t("descAr")}</Label><Textarea id={`sd-ar-${s.id}`} dir="rtl" rows={2} value={s.desc[1]} onChange={(e) => up({ desc: [s.desc[0], e.target.value] })} className="mt-1" /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label htmlFor={`sc-${s.id}`}>{t("cat")}</Label><select id={`sc-${s.id}`} className={selectCls} value={s.cat} onChange={(e) => up({ cat: e.target.value })}>{cats.map((c) => <option key={c.id} value={c.id}>{pick(lang, c.name)}</option>)}</select></div>
        <div><Label htmlFor={`si-${s.id}`}>{t("icon")}</Label><IconSelect id={`si-${s.id}`} value={s.icon} onChange={(icon) => up({ icon })} /></div>
        <div><Label htmlFor={`su-${s.id}`}>{t("unit")}</Label><select id={`su-${s.id}`} className={selectCls} value={s.unit} onChange={(e) => up({ unit: e.target.value as Service["unit"] })}>{PRICE_MODELS.map((m) => <option key={m.id} value={m.id}>{pick(lang, m.label)}</option>)}</select></div>
      </div>
      <fieldset>
        <legend className="text-sm font-medium">{t("steps")}</legend>
        <div className="mt-1 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {PLAN.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={s.steps.includes(p.id)} onChange={(e) => up({ steps: toggle(s.steps, p.id, e.target.checked) })} /> {pick(lang, p.title)}</label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-medium">{t("sections")}</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {SECTIONS.map((sec) => (
            <label key={sec.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={s.sections.includes(sec.id)} onChange={(e) => up({ sections: toggle<Section>(s.sections, sec.id, e.target.checked) })} /> {pick(lang, sec.label)}</label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-medium">{t("spots")}</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {(["concept", "rooms"] as const).map((sp) => (
            <label key={sp} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={s.spots.includes(sp)} onChange={(e) => up({ spots: toggle(s.spots, sp, e.target.checked) })} /> {t(sp)}</label>
          ))}
        </div>
      </fieldset>
      <QuestionsEditor s={s} onChange={(questions) => up({ questions })} />
      <Button size="sm" variant="ghost" className="text-destructive" onClick={onDelete}><Trash2 className="size-4" /> {t("del")}</Button>
    </div>
  );
}

/** The scope questions homeowners answer when posting a request for this service. */
function QuestionsEditor({ s, onChange }: { s: Service; onChange: (q: ScopeQ[]) => void }) {
  const t = useTx();
  const qs = s.questions ?? [];
  const upQ = (i: number, p: Partial<ScopeQ>) => onChange(qs.map((q, k) => (k === i ? { ...q, ...p } : q)));
  const optText = (q: ScopeQ) => (q.options ?? []).map((o) => `${o[0]} | ${o[1]}`).join("\n");
  const parseOpts = (v: string): [string, string][] => v.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((x) => x[0]).map((x) => [x[0], x[1] || x[0]]);
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{t("questions")}</legend>
      <p className="text-xs text-muted-foreground">{t("questionsHint")}</p>
      <ul className="space-y-2">
        {qs.map((q, i) => (
          <li key={q.id} className="space-y-2 rounded-lg border bg-background p-2">
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_9rem]">
              <div><Label htmlFor={`q-en-${s.id}-${q.id}`} className="text-xs">{t("nameEn")}</Label><Input id={`q-en-${s.id}-${q.id}`} value={q.label[0]} onChange={(e) => upQ(i, { label: [e.target.value, q.label[1]] })} className="mt-1 h-8" /></div>
              <div><Label htmlFor={`q-ar-${s.id}-${q.id}`} className="text-xs">{t("nameAr")}</Label><Input id={`q-ar-${s.id}-${q.id}`} dir="rtl" value={q.label[1]} onChange={(e) => upQ(i, { label: [q.label[0], e.target.value] })} className="mt-1 h-8" /></div>
              <div><Label htmlFor={`q-ty-${s.id}-${q.id}`} className="text-xs">{t("qType")}</Label>
                <select id={`q-ty-${s.id}-${q.id}`} className={cn(selectCls, "h-8")} value={q.type} onChange={(e) => upQ(i, { type: e.target.value as ScopeQ["type"], options: e.target.value === "select" ? q.options ?? [["Option 1", "خيار ١"]] : undefined })}>
                  <option value="number">{t("tNumber")}</option><option value="select">{t("tSelect")}</option><option value="text">{t("tText")}</option><option value="yesno">{t("tYesNo")}</option>
                </select>
              </div>
            </div>
            {q.type === "number" && (
              <div className="grid max-w-sm grid-cols-2 gap-2">
                <div><Label htmlFor={`q-ue-${s.id}-${q.id}`} className="text-xs">{t("unitEn")}</Label><Input id={`q-ue-${s.id}-${q.id}`} value={q.unit?.[0] ?? ""} onChange={(e) => upQ(i, { unit: e.target.value ? [e.target.value, q.unit?.[1] ?? e.target.value] : undefined })} className="mt-1 h-8" /></div>
                <div><Label htmlFor={`q-ua-${s.id}-${q.id}`} className="text-xs">{t("unitAr")}</Label><Input id={`q-ua-${s.id}-${q.id}`} dir="rtl" value={q.unit?.[1] ?? ""} onChange={(e) => upQ(i, { unit: [q.unit?.[0] ?? e.target.value, e.target.value] })} className="mt-1 h-8" /></div>
              </div>
            )}
            {q.type === "select" && (
              <div><Label htmlFor={`q-op-${s.id}-${q.id}`} className="text-xs">{t("qOptions")}</Label><Textarea id={`q-op-${s.id}-${q.id}`} rows={3} defaultValue={optText(q)} onBlur={(e) => upQ(i, { options: parseOpts(e.target.value) })} className="mt-1 text-sm" /></div>
            )}
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm"><Switch checked={q.required} onCheckedChange={(v) => upQ(i, { required: v })} /> {t("qRequired")}</label>
              <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => onChange(qs.filter((_, k) => k !== i))}><Trash2 className="size-4" /> {t("del")}</Button>
            </div>
          </li>
        ))}
      </ul>
      <Button type="button" size="sm" variant="outline" onClick={() => onChange([...qs, { id: uid("q"), label: ["New question", "سؤال جديد"], type: "text", required: false }])}><Plus className="size-4" /> {t("addQuestion")}</Button>
    </fieldset>
  );
}

function ProvidersAdmin() {
  const t = useTx();
  const lang = useLang();
  const accounts = useMarket((s) => s.accounts);
  const ratings = useMarket((s) => s.ratings);
  const jobs = useMarket((s) => s.jobs);
  const services = useMarket((s) => s.services);
  const setUi = useUi((s) => s.set);
  const confirm = useConfirm();
  const [q, setQ] = useState("");
  const list = accounts.filter((a) => a.role === "provider" && a.provider).filter((a) => !q || `${a.provider!.business} ${a.name} ${a.email}`.toLowerCase().includes(q.toLowerCase()));
  const flag = (id: string, k: "verified" | "featured", v: boolean) => saveAccount(id, (a) => ({ ...a, provider: { ...a.provider!, [k]: v } }));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="ap-q" className="sr-only">{t("search")}</Label>
        <Input id="ap-q" type="search" placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <Button size="sm" variant="ghost" onClick={async () => { if (await confirm({ title: t("rmSamplesQ"), confirmLabel: t("rmSamples"), cancelLabel: t("cancel"), destructive: true })) removeSamples(); }}><Trash2 className="size-4" /> {t("rmSamples")}</Button>
        <Button size="sm" variant="ghost" onClick={() => { restoreSamples(); toast.success(t("saved")); }}><RotateCcw className="size-4" /> {t("addSamples")}</Button>
      </div>
      {list.length === 0 ? <p className="text-sm text-muted-foreground">{t("none")}</p> : (
        <ul className="divide-y rounded-2xl border">
          {list.map((a) => {
            const sc = scoreOf(ratings, a.id, "c2p");
            const core = services.find((s) => s.id === a.provider!.core);
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">{a.provider!.business} {a.sample && <span className="ms-1 rounded-full bg-muted px-2 py-0.5 text-xs">{t("sample")}</span>}</p>
                  <p className="text-xs text-muted-foreground">{core ? pick(lang, core.name) : "—"} · {a.name} · <span dir="ltr">{a.email || "—"}</span></p>
                  <p className="text-xs"><Stars value={sc.avg} count={sc.count} /> · {hiresOf(jobs, a.id)}</p>
                </div>
                <label className="flex items-center gap-1.5 text-sm"><Switch checked={a.provider!.verified} onCheckedChange={(v) => flag(a.id, "verified", v)} /> {t("verified")}</label>
                <label className="flex items-center gap-1.5 text-sm"><Switch checked={a.provider!.featured} onCheckedChange={(v) => flag(a.id, "featured", v)} /> {t("featured")}</label>
                <label className="flex items-center gap-1.5 text-sm"><Switch checked={!!a.suspended} onCheckedChange={(v) => saveAccount(a.id, (x) => ({ ...x, suspended: v }))} /> {t("suspended")}</label>
                <Button size="sm" variant="outline" onClick={() => setUi({ view: "services", providerId: a.id })}>{t("view")}</Button>
                <Button size="icon" variant="ghost" className="text-destructive" aria-label={`${t("del")}: ${a.provider!.business}`} onClick={async () => { if (await confirm({ title: t("delQ", { x: a.provider!.business }), confirmLabel: t("del"), cancelLabel: t("cancel"), destructive: true })) deleteAccount(a.id); }}><Trash2 className="size-4" /></Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function MembersAdmin() {
  const t = useTx();
  const lang = useLang();
  const accounts = useMarket((s) => s.accounts);
  const confirm = useConfirm();
  const [q, setQ] = useState("");
  const list = accounts.filter((a) => !q || `${a.name} ${a.email} ${a.phone}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <Label htmlFor="am-q" className="sr-only">{t("search")}</Label>
      <Input id="am-q" type="search" placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
      <div className="overflow-x-auto rounded-2xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-start"><tr>
            <th scope="col" className="p-2 text-start">{pick(lang, ["Name", "الاسم"])}</th>
            <th scope="col" className="p-2 text-start">{t("role")}</th>
            <th scope="col" className="p-2 text-start">{pick(lang, ["Contact", "التواصل"])}</th>
            <th scope="col" className="p-2 text-start">{t("joined")}</th>
            <th scope="col" className="p-2"><span className="sr-only">{t("del")}</span></th>
          </tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id} className="border-t">
                <td className="p-2">{a.name}{a.sample && <span className="ms-1 rounded-full bg-muted px-2 py-0.5 text-xs">{t("sample")}</span>}</td>
                <td className="p-2">{t(a.role === "provider" ? "provider" : "customer")}</td>
                <td className="p-2"><span dir="ltr">{a.email || "—"}</span><br /><span dir="ltr" className="text-muted-foreground">{a.phone || "—"}</span></td>
                <td className="p-2 tabular-nums">{new Date(a.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB")}</td>
                <td className="p-2 text-end"><Button size="icon" variant="ghost" className="text-destructive" aria-label={`${t("del")}: ${a.name}`} onClick={async () => { if (await confirm({ title: t("delQ", { x: a.name }), confirmLabel: t("del"), cancelLabel: t("cancel"), destructive: true })) deleteAccount(a.id); }}><Trash2 className="size-4" /></Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{t("deviceNote")}</p>
    </div>
  );
}

function ReviewsAdmin() {
  const t = useTx();
  const lang = useLang();
  const ratings = useMarket((s) => s.ratings);
  const confirm = useConfirm();
  const [dir, setDir] = useState<"all" | "c2p" | "p2c">("all");
  const list = ratings.filter((r) => dir === "all" || r.dir === dir);
  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-full border p-1" role="group" aria-label={t("reviews")}>
        {(["all", "c2p", "p2c"] as const).map((d) => (
          <button key={d} type="button" aria-pressed={dir === d} onClick={() => setDir(d)} className={cn("rounded-full px-3 py-1 text-sm", dir === d ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>{d === "all" ? pick(lang, ["All", "الكل"]) : t(d)}</button>
        ))}
      </div>
      {list.length === 0 ? <p className="text-sm text-muted-foreground">{t("none")}</p> : (
        <ul className="space-y-2">
          {list.map((r) => (
            <li key={r.id} className={cn("rounded-xl border p-3 text-sm", r.hidden && "opacity-60")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><WhoName id={r.from} /> → <WhoName id={r.to} /> <span className="text-xs text-muted-foreground">· {t(r.dir)}</span></span>
                <Stars value={r.stars} />
              </div>
              {r.comment && <p className="mt-1">{r.comment}</p>}
              <div className="mt-1 flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => updateRating(r.id, (x) => ({ ...x, hidden: !x.hidden }))}>{r.hidden ? <><Eye className="size-4" /> {t("show")}</> : <><EyeOff className="size-4" /> {t("hide")}</>}</Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => { if (await confirm({ title: t("delQ", { x: t("reviews") }), confirmLabel: t("del"), cancelLabel: t("cancel"), destructive: true })) deleteRating(r.id); }}><Trash2 className="size-4" /> {t("del")}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function JobsAdmin() {
  const t = useTx();
  const lang = useLang();
  const jobs = useMarket((s) => s.jobs);
  const services = useMarket((s) => s.services);
  const confirm = useConfirm();
  const list = jobs.filter((j) => !j.id.startsWith("sj"));
  return list.length === 0 ? <p className="text-sm text-muted-foreground">{t("none")}</p> : (
    <ul className="divide-y rounded-2xl border">
      {list.map((j) => (
        <li key={j.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
          <div className="min-w-0 flex-1 basis-56">
            <p className="font-medium">{pick(lang, services.find((s) => s.id === j.serviceId)?.name ?? [j.serviceId, j.serviceId])}</p>
            <p className="text-xs text-muted-foreground"><WhoName id={j.customerId} fallback={j.guest?.name} /> → <WhoName id={j.providerId} /> · {new Date(j.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB")}</p>
          </div>
          <StatusBadge status={j.status} />
          <Button size="icon" variant="ghost" className="text-destructive" aria-label={t("del")} onClick={async () => { if (await confirm({ title: t("delQ", { x: t("jobs") }), confirmLabel: t("del"), cancelLabel: t("cancel"), destructive: true })) useMarket.getState().update((d) => ({ ...d, jobs: d.jobs.filter((x) => x.id !== j.id) })); }}><Trash2 className="size-4" /></Button>
          {(j.thread?.length ?? 0) > 0 && <div className="basis-full"><JobThread job={j} me="" readOnly /></div>}
        </li>
      ))}
    </ul>
  );
}

function RequestsAdmin() {
  const t = useTx();
  const lang = useLang();
  const requests = useMarket((s) => s.requests);
  const offers = useMarket((s) => s.offers);
  const services = useMarket((s) => s.services);
  const confirm = useConfirm();
  const [open, setOpen] = useState<string | null>(null);
  const list = [...requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return list.length === 0 ? <p className="text-sm text-muted-foreground">{t("none")}</p> : (
    <ul className="divide-y rounded-2xl border">
      {list.map((r) => {
        const ro = offers.filter((o) => o.requestId === r.id);
        return (
          <li key={r.id} className="space-y-2 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-medium">{r.title} {r.id.startsWith("sq-") && <span className="ms-1 rounded-full bg-muted px-2 py-0.5 text-xs">{t("sample")}</span>}</p>
                <p className="text-xs text-muted-foreground"><WhoName id={r.customerId} /> · {pick(lang, services.find((x) => x.id === r.serviceId)?.name ?? [r.serviceId, r.serviceId])} · {closesIn(r.closesAt, lang)}</p>
              </div>
              <StateBadge state={requestState(r, offers)} />
              <Button size="sm" variant="ghost" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{t("offersN", { n: ro.length })} <ChevronDown className={cn("size-4 transition-transform", open === r.id && "rotate-180")} /></Button>
              {r.status === "open" && <Button size="sm" variant="outline" onClick={async () => { if (await confirm({ title: t("cancelReqQ"), confirmLabel: t("cancelReq"), cancelLabel: t("cancel"), destructive: true })) updateRequest(r.id, (x) => ({ ...x, status: "cancelled" })); }}>{t("cancelReq")}</Button>}
              <Button size="icon" variant="ghost" className="text-destructive" aria-label={`${t("del")}: ${r.title}`} onClick={async () => { if (await confirm({ title: t("delQ", { x: r.title }), confirmLabel: t("del"), cancelLabel: t("cancel"), destructive: true })) deleteRequest(r.id); }}><Trash2 className="size-4" /></Button>
            </div>
            {open === r.id && (
              ro.length === 0 ? <p className="text-xs text-muted-foreground">{t("none")}</p> : (
                <ul className="space-y-1 rounded-lg bg-muted/40 p-2">
                  {ro.map((o) => <li key={o.id} className="flex flex-wrap justify-between gap-2"><span><WhoName id={o.providerId} /></span><span className="tabular-nums">{fmtMoney(o.quote.amount, lang)}</span><span className="text-muted-foreground">{o.status}</span></li>)}
                </ul>
              )
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Site-wide costing constants (waste, hidden costs, level factors, unit prices, profiles, supplier discounts). */
function AdminPricing() {
  const lang = useLang();
  const pricing = useMarket((s) => s.settings.pricing);
  return (
    <section className="space-y-2">
      <h3 className="font-display text-xl">{pick(lang, ["Prices & constants for everyone", "الأسعار والثوابت لكل المستخدمين"])}</h3>
      <p className="text-sm text-muted-foreground">{pick(lang, ["Defaults for every estimate on this site. Experts can still override them for their own project.", "القيم الافتراضية لكل مقايسة على الموقع. الخبراء يقدروا يغيّروها لمشروعهم بس."])}</p>
      <PricingEditor value={pricing} onChange={(next) => updateSettings((st) => ({ ...st, pricing: next }))} scope="site" />
    </section>
  );
}
