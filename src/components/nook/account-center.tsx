import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Briefcase, CalendarDays, Check, Eye, Home as HomeIcon, ImagePlus, LogOut, Package, Pencil, Plus, Save, Send, Trash2, UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { JobsList, ReviewsPanel } from "@/components/nook/jobs-panel";
import { Stars, SvcIcon, VerifiedMark, WhoName } from "@/components/nook/market-ui";
import { AvailabilityEditor } from "@/components/nook/availability";
import { QuoteForm } from "@/components/nook/quote-form";
import { FindWork, MyOffers, MyRequests } from "@/components/nook/requests-board";
import { NotificationPrefs } from "@/components/nook/notifications";
import { useConfirm } from "@/hooks/use-confirm";
import {
  DEFAULT_PREFS, GOVERNORATES, OPEN_STATUSES, PAYMENT_METHODS, PRICE_MODELS, completeness, hiresOf, scoreOf,
  type Account, type Bi, type Bundle, type GalleryItem, type NotifyPrefs, type ProviderInfo, type QuoteTemplate, type Role,
} from "@/lib/market-data";
import { attentionFor } from "@/lib/market-attention";
import { addDays, busyFromJobs, emptyQuote, fmtDate, fmtMoney, fmtTime, parseYmd, quoteTotals, today } from "@/lib/market-schedule";
import { authMode, signInAccount, signOutAccount, signUpAccount } from "@/lib/market-auth";
import { AuthError, deleteAccount, deleteTemplate, saveAccount, saveTemplate, useMarket, useMe, type NewAccount } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { uid, useLang, useNook } from "@/lib/nook-store";
import { findPros, postRequest, useUi, type AccountTab } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Your account", "حسابك"],
  intro: ["Use everything without an account. Create one to save your project, request quotes and rate providers — or to list your business.", "يمكنك استخدام كل شيء بدون حساب. أنشئ حسابًا لحفظ مشروعك وطلب عروض الأسعار وتقييم مقدمي الخدمة — أو لعرض نشاطك."],
  create: ["Create an account", "إنشاء حساب"],
  signIn: ["Sign in", "تسجيل الدخول"],
  owner: ["I'm finishing my home", "أشطّب بيتي"],
  ownerD: ["Save your plan, compare pros, request quotes and rate the work.", "احفظ خطتك وقارن مقدمي الخدمة واطلب عروض الأسعار وقيّم العمل."],
  pro: ["I offer services", "أقدّم خدمات"],
  proD: ["Workers, engineers, design & consultancy offices, finishing offices and shops: get a profile, receive requests and build your rating.", "صنايعية ومهندسون ومكاتب تصميم واستشارات ومكاتب تشطيب ومتاجر: ملف تعريفي واستقبال طلبات وبناء تقييمك."],
  email: ["Email", "البريد الإلكتروني"],
  password: ["Password", "كلمة المرور"],
  pwHint: ["At least 8 characters.", "٨ أحرف على الأقل."],
  name: ["Full name", "الاسم بالكامل"],
  phone: ["Mobile number", "رقم الموبايل"],
  city: ["City / district", "المدينة / الحي"],
  gov: ["Governorate", "المحافظة"],
  contact: ["Preferred contact", "طريقة التواصل المفضلة"],
  cPhone: ["Phone call", "مكالمة"],
  cWa: ["WhatsApp", "واتساب"],
  cEmail: ["Email", "البريد"],
  back: ["Back", "رجوع"],
  next: ["Next", "التالي"],
  finish: ["Create account", "إنشاء الحساب"],
  step: ["Step {a} of {b}", "خطوة {a} من {b}"],
  sAccount: ["Account", "الحساب"],
  sHome: ["Your home", "بيتك"],
  sBiz: ["Business", "النشاط"],
  sCover: ["Coverage & pricing", "التغطية والأسعار"],
  sShow: ["Showcase", "معرض الأعمال"],
  sBundles: ["Bundles", "الباقات"],
  homeType: ["Property type", "نوع الوحدة"],
  apartment: ["Apartment", "شقة"], villa: ["Villa", "فيلا"], duplex: ["Duplex", "دوبلكس"], studio: ["Studio", "ستوديو"],
  size: ["Size (m², optional)", "المساحة (م²، اختياري)"],
  stage: ["Current state", "الحالة الحالية"],
  core: ["Core & shell (طوب أو محارة)", "طوب أو محارة"], semi: ["Semi-finished", "نصف تشطيب"], renovation: ["Renovation", "تجديد"],
  moveIn: ["Target move-in (optional)", "موعد السكن المستهدف (اختياري)"],
  biz: ["Business or trade name", "اسم النشاط أو الاسم التجاري"],
  kind: ["You are a…", "أنت…"],
  coreSvc: ["Core service", "الخدمة الأساسية"],
  coreHint: ["What you are best known for. It decides where your profile appears first.", "أكثر ما تشتهر به، ويحدد أين يظهر ملفك أولًا."],
  extra: ["Other services you can deliver or bundle", "خدمات أخرى يمكنك تنفيذها أو تجميعها"],
  years: ["Years of experience", "سنوات الخبرة"],
  team: ["Team size", "حجم الفريق"],
  license: ["Licence, syndicate or commercial register no. (optional)", "رقم الترخيص أو النقابة أو السجل التجاري (اختياري)"],
  areas: ["Governorates you serve", "المحافظات التي تخدمها"],
  address: ["Address or showroom", "العنوان أو المعرض"],
  model: ["Pricing", "طريقة التسعير"],
  from: ["From (EGP)", "من (ج.م)"],
  to: ["To (EGP, optional)", "إلى (ج.م، اختياري)"],
  priceNote: ["Pricing note", "ملاحظة عن السعر"],
  payments: ["Payment methods", "طرق الدفع"],
  whatsapp: ["WhatsApp number (if different)", "رقم واتساب (إن كان مختلفًا)"],
  website: ["Website or social page", "الموقع أو صفحة التواصل"],
  available: ["Taking new jobs", "أستقبل طلبات جديدة"],
  about: ["About your work", "نبذة عن عملك"],
  aboutHint: ["How you work, materials you use, warranty. 40+ characters.", "طريقة عملك والخامات والضمان. ٤٠ حرفًا على الأقل."],
  gallery: ["Gallery of delivered work", "معرض الأعمال المنفذة"],
  galHint: ["Up to 9 photos. They're resized to save space.", "حتى ٩ صور، ويتم تصغيرها لتوفير المساحة."],
  addPhotos: ["Add photos", "إضافة صور"],
  caption: ["Caption", "وصف"],
  remove: ["Remove", "حذف"],
  bundlesHint: ["Packages of services at one price — e.g. paint + cornice.", "باقات خدمات بسعر واحد — مثل دهانات + كرانيش."],
  addBundle: ["Add a bundle", "إضافة باقة"],
  bName: ["Bundle name", "اسم الباقة"],
  bPrice: ["Price (EGP, blank = on quotation)", "السعر (ج.م، فارغ = حسب المعاينة)"],
  bNote: ["What's included", "ما تشمله"],
  bServices: ["Services in the bundle", "الخدمات في الباقة"],
  errName: ["Enter your name.", "أدخل اسمك."],
  errEmail: ["Enter a valid email.", "أدخل بريدًا صحيحًا."],
  errPhone: ["Enter a valid mobile number.", "أدخل رقم موبايل صحيحًا."],
  errPw: ["Use at least 8 characters.", "استخدم ٨ أحرف على الأقل."],
  errBiz: ["Enter your business name.", "أدخل اسم النشاط."],
  errCore: ["Choose your core service.", "اختر خدمتك الأساسية."],
  errAreas: ["Choose at least one governorate.", "اختر محافظة واحدة على الأقل."],
  errExists: ["An account with this email already exists. Sign in instead.", "يوجد حساب بهذا البريد. سجّل الدخول بدلًا من ذلك."],
  errWrong: ["Email or password is wrong.", "البريد أو كلمة المرور غير صحيحة."],
  errPhoto: ["That photo couldn't be added. Try a JPG or PNG under 10 MB.", "تعذّرت إضافة الصورة. جرّب JPG أو PNG أقل من ١٠ ميجا."],
  welcome: ["Welcome, {n}!", "أهلًا {n}!"],
  device: ["Accounts in this version are saved in this browser only.", "الحسابات في هذه النسخة محفوظة في هذا المتصفح فقط."],
  cloud: ["Your account is saved securely online.", "حسابك محفوظ بأمان على الإنترنت."],
  overview: ["Overview", "نظرة عامة"],
  requests: ["Requests", "الطلبات"],
  myRequests: ["My requests", "طلباتي"],
  profile: ["Profile", "الملف"],
  business: ["Business profile", "ملف النشاط"],
  showcase: ["Gallery & bundles", "الأعمال والباقات"],
  reviews: ["Reviews", "التقييمات"],
  settings: ["Settings", "الإعدادات"],
  save: ["Save changes", "حفظ التغييرات"],
  saved: ["Saved.", "تم الحفظ."],
  signOut: ["Sign out", "تسجيل الخروج"],
  delete: ["Delete my account", "حذف حسابي"],
  deleteQ: ["Delete your account?", "حذف حسابك؟"],
  deleteD: ["Your profile and listing are removed. Reviews you gave stay, shown as from a former member.", "سيتم حذف ملفك وإعلانك. تبقى تقييماتك ظاهرة باسم عضو سابق."],
  cancel: ["Cancel", "إلغاء"],
  complete: ["Profile {n}% complete", "الملف مكتمل بنسبة {n}٪"],
  missing: ["Add:", "أضف:"],
  preview: ["See public profile", "عرض الملف العام"],
  open: ["Open requests", "طلبات مفتوحة"],
  done: ["Jobs done", "أعمال منفذة"],
  rating: ["Your rating", "تقييمك"],
  custRating: ["Your rating from providers", "تقييمك من مقدمي الخدمة"],
  findPros: ["Find a pro", "ابحث عن مقدم خدمة"],
  role: ["Homeowner", "صاحب وحدة"],
  roleP: ["Service provider", "مقدم خدمة"],
  storageFull: ["This browser's storage is full. Remove some photos and save again.", "مساحة التخزين في المتصفح ممتلئة. احذف بعض الصور واحفظ مجددًا."],
  noAccount: ["No account?", "ليس لديك حساب؟"],
  findWork: ["Find work", "ابحث عن عمل"],
  myOffers: ["My offers", "عروضي"],
  jobsVisits: ["Jobs & visits", "الأعمال والمعاينات"],
  calendarTab: ["Calendar", "التقويم"],
  templatesTab: ["Quote templates", "قوالب العروض"],
  myRequestsTab: ["My requests", "طلباتي"],
  bookings: ["Bookings & quotes", "الحجوزات وعروض الأسعار"],
  postReq: ["Post a request", "انشر طلبًا"],
  offersIn: ["Offers received", "عروض مستلمة"],
  attention: ["Needs your attention", "يحتاج انتباهك"],
  allClear: ["You're all caught up.", "لا يوجد ما يحتاج متابعة الآن."],
  upcoming: ["Coming up", "القادم"],
  nothingBooked: ["Nothing booked yet.", "لا توجد حجوزات بعد."],
  workDay: ["Work", "عمل"],
  visitDay: ["Site visit", "معاينة"],
  tplIntro: ["Save the line items and terms you use often, then start any quotation or offer from them.", "احفظ البنود والشروط التي تستخدمها كثيرًا وابدأ منها أي عرض سعر."],
  newTpl: ["New template", "قالب جديد"],
  noTpl: ["No templates yet.", "لا توجد قوالب بعد."],
  tplName: ["Template name", "اسم القالب"],
  saveTpl: ["Save template", "حفظ القالب"],
  errTplName: ["Give the template a name.", "اكتب اسمًا للقالب."],
  tplLines: ["lines", "بنود"],
  delTplQ: ["Delete this template?", "حذف هذا القالب؟"],
  edit: ["Edit", "تعديل"],
  haveAccount: ["Already registered?", "مسجّل بالفعل؟"],
} satisfies Record<string, Bi>;
type K = keyof typeof TX;

const selectCls = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s-]{8,16}$/;

function useTx() {
  const lang = useLang();
  return (k: K, v?: Record<string, string | number>) => Object.entries(v ?? {}).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), pick(lang, TX[k]));
}

const emptyProvider = (): ProviderInfo => ({
  business: "", kind: "workers", core: "", extra: [], areas: [], address: "", pricing: { model: "m2", from: null, to: null, note: "" }, payments: ["cash"],
  years: 0, team: 1, about: "", license: "", whatsapp: "", website: "", gallery: [], bundles: [], available: true, verified: false, featured: false,
});

type Draft = NewAccount & { password: string };
const newDraft = (role: Role): Draft => ({
  role, name: "", email: "", phone: "", city: "", area: "cairo", contactPref: "phone", password: "", notify: DEFAULT_PREFS,
  ...(role === "customer" ? { home: { type: "apartment", size: null, stage: "core", moveIn: "" } } : { provider: emptyProvider() }),
});

export function AccountView() {
  const me = useMe();
  const t = useTx();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {me ? <Dashboard me={me} /> : (
        <>
          <h1 className="font-display text-3xl tracking-tight sm:text-5xl">{t("title")}</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">{t("intro")}</p>
          <AuthLanding />
        </>
      )}
    </div>
  );
}

function AuthLanding() {
  const t = useTx();
  const [mode, setMode] = useState<"choose" | "in" | Role>("choose");
  if (mode === "customer" || mode === "provider") return <SignUpWizard role={mode} onBack={() => setMode("choose")} />;
  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section aria-labelledby="acct-create">
        <h2 id="acct-create" className="mb-3 font-semibold">{t("create")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["customer", HomeIcon, "owner", "ownerD"], ["provider", Briefcase, "pro", "proD"]] as const).map(([r, Icon, h, d]) => (
            <button key={r} type="button" onClick={() => setMode(r)} className="group flex flex-col items-start gap-2 rounded-2xl border bg-card p-5 text-start transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
              <span className="font-display text-xl">{t(h)}</span>
              <span className="text-sm text-muted-foreground">{t(d)}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-medium text-primary">{t("create")} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      </section>
      <SignInForm />
    </div>
  );
}

function SignInForm() {
  const t = useTx();
  const lang = useLang();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await signInAccount(String(f.get("email") ?? ""), String(f.get("password") ?? ""));
      const me = useMarket.getState().accounts.find((a) => a.id === useMarket.getState().me);
      toast.success(t("welcome", { n: (me?.name ?? "").split(" ")[0] }));
      setErr(null);
    } catch (x) {
      setErr(x instanceof AuthError && x.message !== "wrong" ? x.message : t("errWrong"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-labelledby="acct-in" className="rounded-2xl border bg-card p-5">
      <h2 id="acct-in" className="font-semibold">{t("signIn")}</h2>
      <p className="text-sm text-muted-foreground">{t("haveAccount")}</p>
      <form onSubmit={submit} className="mt-3 space-y-3">
        <div><Label htmlFor="si-email">{t("email")}</Label><Input id="si-email" name="email" type="email" required autoComplete="email" dir="ltr" className="mt-1" /></div>
        <div><Label htmlFor="si-pw">{t("password")}</Label><Input id="si-pw" name="password" type="password" required autoComplete="current-password" className="mt-1" /></div>
        {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "…" : t("signIn")}</Button>
        <p className="text-xs text-muted-foreground">{pick(lang, authMode === "cloud" ? TX.cloud : TX.device)}</p>
      </form>
    </section>
  );
}

// ---------- sign-up wizard ----------

function SignUpWizard({ role, onBack }: { role: Role; onBack: () => void }) {
  const t = useTx();
  const lang = useLang();
  const [d, setD] = useState<Draft>(() => newDraft(role));
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const steps: K[] = role === "customer" ? ["sAccount", "sHome"] : ["sAccount", "sBiz", "sCover", "sShow", "sBundles"];

  const check = (i: number): string | null => {
    const k = steps[i];
    if (k === "sAccount") {
      if (!d.name.trim()) return t("errName");
      if (!EMAIL.test(d.email.trim())) return t("errEmail");
      if (!PHONE.test(d.phone.trim())) return t("errPhone");
      if (d.password.length < 8) return t("errPw");
    }
    if (k === "sBiz") {
      if (!d.provider!.business.trim()) return t("errBiz");
      if (!d.provider!.core) return t("errCore");
    }
    if (k === "sCover" && d.provider!.areas.length === 0) return t("errAreas");
    return null;
  };

  const next = async (e: FormEvent) => {
    e.preventDefault();
    const problem = check(step);
    if (problem) { setErr(problem); return; }
    setErr(null);
    if (step < steps.length - 1) { setStep(step + 1); window.scrollTo({ top: 0 }); return; }
    setBusy(true);
    try {
      const { password, ...data } = d;
      await signUpAccount({ ...data, name: data.name.trim(), email: data.email.trim(), phone: data.phone.trim() }, password);
      toast.success(t("welcome", { n: d.name.trim().split(" ")[0] }));
    } catch (x) {
      setErr(x instanceof AuthError && x.message === "exists" ? t("errExists") : x instanceof Error && x.message ? x.message : t("errWrong"));
      setStep(0);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={next} className="mt-8 rounded-2xl border bg-card p-4 sm:p-6" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl">{t(role === "customer" ? "owner" : "pro")}</h2>
        <p className="text-sm text-muted-foreground">{t("step", { a: step + 1, b: steps.length })}</p>
      </div>
      <ol className="mt-3 flex gap-1" aria-label={pick(lang, ["Sign-up steps", "خطوات التسجيل"])}>
        {steps.map((s, i) => (
          <li key={s} className="flex-1">
            <span className={cn("block h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-muted")} aria-hidden="true" />
            <span className={cn("mt-1 block truncate text-xs", i === step ? "font-medium" : "text-muted-foreground")} aria-current={i === step ? "step" : undefined}>{t(s)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6">
        {steps[step] === "sAccount" && <AccountFields d={d} set={setD} withPassword />}
        {steps[step] === "sHome" && <HomeFields d={d} set={setD} />}
        {steps[step] === "sBiz" && <BizFields p={d.provider!} set={(p) => setD((x) => ({ ...x, provider: p }))} />}
        {steps[step] === "sCover" && <CoverFields p={d.provider!} set={(p) => setD((x) => ({ ...x, provider: p }))} />}
        {steps[step] === "sShow" && <ShowcaseFields p={d.provider!} set={(p) => setD((x) => ({ ...x, provider: p }))} />}
        {steps[step] === "sBundles" && <BundleFields p={d.provider!} set={(p) => setD((x) => ({ ...x, provider: p }))} />}
      </div>
      {err && <p role="alert" className="mt-4 text-sm font-medium text-destructive">{err}</p>}
      <div className="mt-6 flex flex-wrap justify-between gap-2">
        <Button type="button" variant="ghost" onClick={() => (step === 0 ? onBack() : setStep(step - 1))}><ArrowLeft className="size-4 rtl:rotate-180" /> {t("back")}</Button>
        <Button type="submit" disabled={busy}>{step === steps.length - 1 ? <><Check className="size-4" /> {t("finish")}</> : <>{t("next")} <ArrowRight className="size-4 rtl:rotate-180" /></>}</Button>
      </div>
    </form>
  );
}

// ---------- field groups (shared by sign-up and profile editing) ----------

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function AccountFields({ d, set, withPassword }: { d: NewAccount & { password?: string }; set: (fn: (x: Draft) => Draft) => void; withPassword?: boolean }) {
  const t = useTx();
  const lang = useLang();
  const up = (p: Partial<Draft>) => set((x) => ({ ...x, ...p }));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="af-name" label={t("name")}><Input id="af-name" value={d.name} onChange={(e) => up({ name: e.target.value })} autoComplete="name" className="mt-1" /></Field>
      <Field id="af-email" label={t("email")}><Input id="af-email" type="email" value={d.email} onChange={(e) => up({ email: e.target.value })} autoComplete="email" dir="ltr" className="mt-1" readOnly={!withPassword && authMode === "cloud"} /></Field>
      <Field id="af-phone" label={t("phone")}><Input id="af-phone" type="tel" value={d.phone} onChange={(e) => up({ phone: e.target.value })} autoComplete="tel" dir="ltr" placeholder="01x xxxx xxxx" className="mt-1" /></Field>
      {withPassword && <Field id="af-pw" label={t("password")} hint={t("pwHint")}><Input id="af-pw" type="password" value={d.password ?? ""} onChange={(e) => up({ password: e.target.value })} autoComplete="new-password" className="mt-1" /></Field>}
      <Field id="af-gov" label={t("gov")}>
        <select id="af-gov" className={selectCls} value={d.area} onChange={(e) => up({ area: e.target.value })}>
          {GOVERNORATES.map((g) => <option key={g.id} value={g.id}>{pick(lang, g.name)}</option>)}
        </select>
      </Field>
      <Field id="af-city" label={t("city")}><Input id="af-city" value={d.city} onChange={(e) => up({ city: e.target.value })} autoComplete="address-level2" className="mt-1" /></Field>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">{t("contact")}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {([["phone", "cPhone"], ["whatsapp", "cWa"], ["email", "cEmail"]] as const).map(([v, k]) => (
            <label key={v} className={cn("cursor-pointer rounded-full border px-3 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring")}>
              <input type="radio" name="af-contact" value={v} checked={d.contactPref === v} onChange={() => up({ contactPref: v })} className="sr-only" /> {t(k)}
            </label>
          ))}
        </div>
      </fieldset>
      {"notify" in d && (
        <div className="sm:col-span-2">
          <NotificationPrefs value={(d as { notify?: NotifyPrefs }).notify} isProvider={d.role === "provider"} onChange={(n) => up({ notify: n } as Partial<typeof d>)} />
        </div>
      )}
    </div>
  );
}

function HomeFields({ d, set }: { d: NewAccount; set: (fn: (x: Draft) => Draft) => void }) {
  const t = useTx();
  const h = d.home ?? { type: "apartment", size: null, stage: "core", moveIn: "" };
  const up = (p: Partial<NonNullable<Account["home"]>>) => set((x) => ({ ...x, home: { ...h, ...p } }));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="hf-type" label={t("homeType")}>
        <select id="hf-type" className={selectCls} value={h.type} onChange={(e) => up({ type: e.target.value as typeof h.type })}>
          {(["apartment", "villa", "duplex", "studio"] as const).map((k) => <option key={k} value={k}>{t(k)}</option>)}
        </select>
      </Field>
      <Field id="hf-size" label={t("size")}><Input id="hf-size" inputMode="numeric" value={h.size ?? ""} onChange={(e) => up({ size: Number(e.target.value) > 0 ? Number(e.target.value) : null })} className="mt-1" /></Field>
      <Field id="hf-stage" label={t("stage")}>
        <select id="hf-stage" className={selectCls} value={h.stage} onChange={(e) => up({ stage: e.target.value as typeof h.stage })}>
          {(["core", "semi", "renovation"] as const).map((k) => <option key={k} value={k}>{t(k)}</option>)}
        </select>
      </Field>
      <Field id="hf-move" label={t("moveIn")}><Input id="hf-move" type="month" value={h.moveIn} onChange={(e) => up({ moveIn: e.target.value })} className="mt-1" /></Field>
    </div>
  );
}

function BizFields({ p, set }: { p: ProviderInfo; set: (p: ProviderInfo) => void }) {
  const t = useTx();
  const lang = useLang();
  const cats = useMarket((s) => s.cats);
  const services = useMarket((s) => s.services);
  const active = services.filter((s) => s.active).sort((a, b) => a.order - b.order);
  const coreList = active.filter((s) => s.cat === p.kind);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="bf-biz" label={t("biz")}><Input id="bf-biz" value={p.business} onChange={(e) => set({ ...p, business: e.target.value })} autoComplete="organization" className="mt-1" /></Field>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">{t("kind")}</legend>
        <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[...cats].sort((a, b) => a.order - b.order).map((c) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
              <input type="radio" name="bf-kind" value={c.id} checked={p.kind === c.id} onChange={() => set({ ...p, kind: c.id, core: "" })} className="sr-only" />
              <SvcIcon name={c.icon} className="text-primary" /> {pick(lang, c.name)}
            </label>
          ))}
        </div>
      </fieldset>
      <Field id="bf-core" label={t("coreSvc")} hint={t("coreHint")}>
        <select id="bf-core" className={selectCls} value={p.core} onChange={(e) => set({ ...p, core: e.target.value, extra: p.extra.filter((x) => x !== e.target.value) })}>
          <option value="">—</option>
          {coreList.map((s) => <option key={s.id} value={s.id}>{pick(lang, s.name)}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="bf-years" label={t("years")}><Input id="bf-years" type="number" min={0} max={60} value={p.years} onChange={(e) => set({ ...p, years: Math.max(0, Number(e.target.value) || 0) })} className="mt-1" /></Field>
        <Field id="bf-team" label={t("team")}><Input id="bf-team" type="number" min={1} max={500} value={p.team} onChange={(e) => set({ ...p, team: Math.max(1, Number(e.target.value) || 1) })} className="mt-1" /></Field>
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">{t("extra")}</legend>
        <div className="mt-2 space-y-3">
          {[...cats].sort((a, b) => a.order - b.order).map((c) => {
            const list = active.filter((s) => s.cat === c.id && s.id !== p.core);
            if (!list.length) return null;
            return (
              <div key={c.id}>
                <p className="mb-1 text-xs text-muted-foreground">{pick(lang, c.name)}</p>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((s) => (
                    <label key={s.id} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                      <input type="checkbox" className="sr-only" checked={p.extra.includes(s.id)} onChange={(e) => set({ ...p, extra: e.target.checked ? [...p.extra, s.id] : p.extra.filter((x) => x !== s.id) })} />
                      <SvcIcon name={s.icon} className="size-3.5" /> {pick(lang, s.name)}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </fieldset>
      <div className="sm:col-span-2"><Field id="bf-lic" label={t("license")}><Input id="bf-lic" value={p.license} onChange={(e) => set({ ...p, license: e.target.value })} className="mt-1" /></Field></div>
    </div>
  );
}

function CoverFields({ p, set }: { p: ProviderInfo; set: (p: ProviderInfo) => void }) {
  const t = useTx();
  const lang = useLang();
  const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Number(v.replace(/[^\d.]/g, "")) || 0));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">{t("areas")}</legend>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {GOVERNORATES.map((g) => (
            <label key={g.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={p.areas.includes(g.id)} onChange={(e) => set({ ...p, areas: e.target.checked ? [...p.areas, g.id] : p.areas.filter((x) => x !== g.id) })} />
              {pick(lang, g.name)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2"><Field id="cf-addr" label={t("address")}><Input id="cf-addr" value={p.address} onChange={(e) => set({ ...p, address: e.target.value })} autoComplete="street-address" className="mt-1" /></Field></div>
      <Field id="cf-model" label={t("model")}>
        <select id="cf-model" className={selectCls} value={p.pricing.model} onChange={(e) => set({ ...p, pricing: { ...p.pricing, model: e.target.value as ProviderInfo["pricing"]["model"] } })}>
          {PRICE_MODELS.map((m) => <option key={m.id} value={m.id}>{pick(lang, m.label)}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="cf-from" label={t("from")}><Input id="cf-from" inputMode="numeric" disabled={p.pricing.model === "quote"} value={p.pricing.from ?? ""} onChange={(e) => set({ ...p, pricing: { ...p.pricing, from: num(e.target.value) } })} className="mt-1" /></Field>
        <Field id="cf-to" label={t("to")}><Input id="cf-to" inputMode="numeric" disabled={p.pricing.model === "quote"} value={p.pricing.to ?? ""} onChange={(e) => set({ ...p, pricing: { ...p.pricing, to: num(e.target.value) } })} className="mt-1" /></Field>
      </div>
      <div className="sm:col-span-2"><Field id="cf-note" label={t("priceNote")}><Input id="cf-note" value={p.pricing.note} onChange={(e) => set({ ...p, pricing: { ...p.pricing, note: e.target.value } })} className="mt-1" /></Field></div>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">{t("payments")}</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {PAYMENT_METHODS.map((m) => (
            <label key={m.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={p.payments.includes(m.id)} onChange={(e) => set({ ...p, payments: e.target.checked ? [...p.payments, m.id] : p.payments.filter((x) => x !== m.id) })} />
              {pick(lang, m.label)}
            </label>
          ))}
        </div>
      </fieldset>
      <Field id="cf-wa" label={t("whatsapp")}><Input id="cf-wa" type="tel" dir="ltr" value={p.whatsapp} onChange={(e) => set({ ...p, whatsapp: e.target.value })} className="mt-1" /></Field>
      <Field id="cf-web" label={t("website")}><Input id="cf-web" type="url" dir="ltr" value={p.website} onChange={(e) => set({ ...p, website: e.target.value })} className="mt-1" /></Field>
      <div className="flex items-center gap-2 sm:col-span-2">
        <Switch id="cf-avail" checked={p.available} onCheckedChange={(v) => set({ ...p, available: v })} />
        <Label htmlFor="cf-avail">{t("available")}</Label>
      </div>
    </div>
  );
}

function ShowcaseFields({ p, set }: { p: ProviderInfo; set: (p: ProviderInfo) => void }) {
  const t = useTx();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Resize to ≤ 800 px WebP so a full gallery fits in browser storage.
  const shrink = async (f: File): Promise<string> => {
    if (!f.type.startsWith("image/") || f.size > 10 * 1024 * 1024) throw new Error("type");
    const bmp = await createImageBitmap(f);
    const scale = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
    const off = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * scale)), Math.max(1, Math.round(bmp.height * scale)));
    off.getContext("2d")?.drawImage(bmp, 0, 0, off.width, off.height);
    const blob = await off.convertToBlob({ type: "image/webp", quality: 0.72 });
    return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("read")); r.readAsDataURL(blob); });
  };

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr(null);
    const room = 9 - p.gallery.length;
    const out: GalleryItem[] = [];
    for (const f of Array.from(files).slice(0, Math.max(0, room))) {
      try { out.push({ id: uid("g"), src: await shrink(f), caption: f.name.replace(/\.[^.]+$/, "").slice(0, 60) }); } catch { setErr(t("errPhoto")); }
    }
    set({ ...p, gallery: [...p.gallery, ...out] });
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-5">
      <Field id="sf-about" label={t("about")} hint={t("aboutHint")}><Textarea id="sf-about" rows={5} maxLength={1500} value={p.about} onChange={(e) => set({ ...p, about: e.target.value })} className="mt-1" /></Field>
      <div>
        <p className="text-sm font-medium">{t("gallery")}</p>
        <p className="text-xs text-muted-foreground">{t("galHint")}</p>
        <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {p.gallery.map((g) => (
            <li key={g.id} className="overflow-hidden rounded-xl border">
              <img src={g.src} alt={g.caption} className="aspect-[4/3] w-full object-cover" />
              <div className="flex items-center gap-1 p-2">
                <Label htmlFor={`cap-${g.id}`} className="sr-only">{t("caption")}</Label>
                <Input id={`cap-${g.id}`} value={g.caption} maxLength={80} onChange={(e) => set({ ...p, gallery: p.gallery.map((x) => (x.id === g.id ? { ...x, caption: e.target.value } : x)) })} className="h-8 text-xs" />
                <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0 text-destructive" aria-label={`${t("remove")} ${g.caption}`} onClick={() => set({ ...p, gallery: p.gallery.filter((x) => x.id !== g.id) })}><Trash2 className="size-4" /></Button>
              </div>
            </li>
          ))}
          {p.gallery.length < 9 && (
            <li>
              <input ref={fileRef} id="sf-photos" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void add(e.target.files)} />
              <Button type="button" variant="outline" className="flex aspect-[4/3] h-auto w-full flex-col gap-1 border-dashed" disabled={busy} onClick={() => fileRef.current?.click()}>
                <ImagePlus className="size-6" /> {busy ? "…" : t("addPhotos")}
              </Button>
            </li>
          )}
        </ul>
        {err && <p role="alert" className="mt-2 text-sm text-destructive">{err}</p>}
      </div>
    </div>
  );
}

function BundleFields({ p, set }: { p: ProviderInfo; set: (p: ProviderInfo) => void }) {
  const t = useTx();
  const lang = useLang();
  const services = useMarket((s) => s.services);
  const mine = [p.core, ...p.extra].filter(Boolean);
  const upB = (id: string, fn: (b: Bundle) => Bundle) => set({ ...p, bundles: p.bundles.map((b) => (b.id === id ? fn(b) : b)) });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("bundlesHint")}</p>
      {p.bundles.map((b, i) => (
        <fieldset key={b.id} className="space-y-3 rounded-xl border p-3">
          <legend className="px-1 text-sm font-medium">{t("sBundles")} {i + 1}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id={`bn-${b.id}`} label={t("bName")}><Input id={`bn-${b.id}`} value={b.name} onChange={(e) => upB(b.id, (x) => ({ ...x, name: e.target.value }))} className="mt-1" /></Field>
            <Field id={`bp-${b.id}`} label={t("bPrice")}><Input id={`bp-${b.id}`} inputMode="numeric" value={b.price ?? ""} onChange={(e) => upB(b.id, (x) => ({ ...x, price: e.target.value.trim() ? Math.max(0, Number(e.target.value.replace(/[^\d]/g, "")) || 0) : null }))} className="mt-1" /></Field>
          </div>
          <fieldset>
            <legend className="text-sm">{t("bServices")}</legend>
            <div className="mt-1 flex flex-wrap gap-3">
              {mine.map((sid) => (
                <label key={sid} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={b.services.includes(sid)} onChange={(e) => upB(b.id, (x) => ({ ...x, services: e.target.checked ? [...x.services, sid] : x.services.filter((y) => y !== sid) }))} />
                  {pick(lang, services.find((s) => s.id === sid)?.name ?? [sid, sid])}
                </label>
              ))}
            </div>
          </fieldset>
          <Field id={`bnote-${b.id}`} label={t("bNote")}><Input id={`bnote-${b.id}`} value={b.note} onChange={(e) => upB(b.id, (x) => ({ ...x, note: e.target.value }))} className="mt-1" /></Field>
          <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => set({ ...p, bundles: p.bundles.filter((x) => x.id !== b.id) })}><Trash2 className="size-4" /> {t("remove")}</Button>
        </fieldset>
      ))}
      <Button type="button" variant="outline" disabled={!mine.length} onClick={() => set({ ...p, bundles: [...p.bundles, { id: uid("b"), name: "", services: mine.slice(0, 2), price: null, note: "" }] })}>
        <Plus className="size-4" /> {t("addBundle")}
      </Button>
    </div>
  );
}

// ---------- dashboards ----------

function Dashboard({ me }: { me: Account }) {
  const t = useTx();
  const lang = useLang();
  const jobs = useMarket((s) => s.jobs);
  const ratings = useMarket((s) => s.ratings);
  const requests = useMarket((s) => s.requests);
  const offers = useMarket((s) => s.offers);
  const accounts = useMarket((s) => s.accounts);
  const services = useMarket((s) => s.services);
  const counts = useMarket((s) => s.counts);
  const tab = useUi((s) => s.accountTab);
  const setUi = useUi((s) => s.set);
  const confirm = useConfirm();
  const isPro = me.role === "provider";
  const score = scoreOf(ratings, me.id, isPro ? "c2p" : "p2c");
  const openCount = jobs.filter((j) => (isPro ? j.providerId : j.customerId) === me.id && OPEN_STATUSES.includes(j.status)).length;
  const comp = completeness(me);
  const updateNook = useNook((s) => s.update);
  const attention = useMemo(() => attentionFor(me, { accounts, jobs, ratings, requests, offers, services }, counts), [me, accounts, jobs, ratings, requests, offers, services, counts]);
  const tabs: { id: AccountTab; label: string; badge?: number }[] = isPro
    ? [
      { id: "overview", label: t("overview"), badge: attention.filter((a) => a.tone === "action").length },
      { id: "find", label: t("findWork") }, { id: "offers", label: t("myOffers") }, { id: "jobs", label: t("jobsVisits"), badge: openCount },
      { id: "calendar", label: t("calendarTab") }, { id: "templates", label: t("templatesTab") }, { id: "business", label: t("business") },
      { id: "showcase", label: t("showcase") }, { id: "reviews", label: t("reviews") }, { id: "profile", label: t("profile") }, { id: "settings", label: t("settings") },
    ]
    : [
      { id: "overview", label: t("overview"), badge: attention.filter((a) => a.tone === "action").length },
      { id: "requests", label: t("myRequestsTab") }, { id: "jobs", label: t("bookings"), badge: openCount },
      { id: "reviews", label: t("reviews") }, { id: "profile", label: t("profile") }, { id: "settings", label: t("settings") },
    ];
  const active = tabs.some((x) => x.id === tab) ? tab : "overview";
  const signOut = async () => { await signOutAccount(); updateNook((d) => ({ ...d, profile: null })); setUi({ accountTab: "overview", requestId: null }); };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-primary text-2xl font-display text-primary-foreground" aria-hidden="true">{(me.provider?.business || me.name || "?").slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 font-display text-3xl tracking-tight sm:text-4xl">{me.provider?.business || me.name} {me.provider && <VerifiedMark on={me.provider.verified} />}</h1>
          <p className="text-sm text-muted-foreground">{isPro ? t("roleP") : t("role")} · {me.email}</p>
        </div>
        {isPro && <Button variant="outline" onClick={() => setUi({ view: "services", providerId: me.id })}><Eye className="size-4" /> {t("preview")}</Button>}
        {!isPro && <Button onClick={() => postRequest({})}><Send className="size-4" /> {t("postReq")}</Button>}
        {!isPro && <Button variant="outline" onClick={() => findPros({})}><Briefcase className="size-4" /> {t("findPros")}</Button>}
        <Button variant="ghost" onClick={() => void signOut()}><LogOut className="size-4" /> {t("signOut")}</Button>
      </div>

      <Tabs value={active} onValueChange={(v) => setUi({ accountTab: v as AccountTab, requestId: null })} className="mt-6">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="h-auto">
            {tabs.map((x) => (
              <TabsTrigger key={x.id} value={x.id}>{x.label}{x.badge ? <span className="ms-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">{x.badge}</span> : null}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-6 pt-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label={t("open")} value={String(openCount)} />
            {isPro ? <Stat label={t("done")} value={String(hiresOf(jobs, me.id))} /> : <Stat label={t("myRequestsTab")} value={String(requests.filter((r) => r.customerId === me.id && r.status === "open").length)} />}
            <div className="rounded-2xl border bg-card p-4"><dt className="text-xs text-muted-foreground">{isPro ? t("rating") : t("custRating")}</dt><dd className="mt-1"><Stars value={score.avg} count={score.count} /></dd></div>
            {isPro ? (
              <div className="rounded-2xl border bg-card p-4">
                <dt className="text-xs text-muted-foreground">{t("complete", { n: comp.pct })}</dt>
                <dd className="mt-2"><Progress value={comp.pct} aria-label={t("complete", { n: comp.pct })} /></dd>
              </div>
            ) : <Stat label={t("offersIn")} value={String(offers.filter((o) => o.customerId === me.id && (o.status === "submitted" || o.status === "shortlisted")).length)} />}
          </dl>
          {isPro && comp.missing.length > 0 && <p className="text-sm text-muted-foreground">{t("missing")} {comp.missing.map((m) => pick(lang, m)).join(" · ")}</p>}
          <section aria-labelledby="att-h" className="space-y-2">
            <h3 id="att-h" className="font-semibold">{t("attention")}</h3>
            {attention.length === 0 ? <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{t("allClear")}</p> : (
              <ul className="space-y-2">
                {attention.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => setUi({ accountTab: a.tab, requestId: a.requestId ?? null })}
                      className={cn("flex w-full items-center gap-3 rounded-xl border p-3 text-start text-sm transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", a.tone === "action" ? "bg-card" : "bg-muted/40")}>
                      <span className={cn("size-2 shrink-0 rounded-full", a.tone === "action" ? "bg-orange-600" : "bg-teal-600")} aria-hidden="true" />
                      <span className="flex-1">{pick(lang, a.text)}</span>
                      <ArrowRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {isPro && <UpcomingList me={me} />}
        </TabsContent>
        {!isPro && <TabsContent value="requests" className="pt-4"><MyRequests me={me} /></TabsContent>}
        <TabsContent value="jobs" className="pt-4"><JobsList me={me.id} side={isPro ? "provider" : "customer"} /></TabsContent>
        {isPro && <TabsContent value="find" className="pt-4"><FindWork me={me} /></TabsContent>}
        {isPro && <TabsContent value="offers" className="pt-4"><MyOffers me={me} /></TabsContent>}
        {isPro && <TabsContent value="calendar" className="pt-4"><AvailabilityEditor me={me} /></TabsContent>}
        {isPro && <TabsContent value="templates" className="pt-4"><TemplatesPanel me={me} /></TabsContent>}
        {isPro && <TabsContent value="business" className="pt-4"><ProviderEditor me={me} part="biz" /></TabsContent>}
        {isPro && <TabsContent value="showcase" className="pt-4"><ProviderEditor me={me} part="show" /></TabsContent>}
        <TabsContent value="reviews" className="pt-4"><ReviewsPanel me={me.id} dir={isPro ? "c2p" : "p2c"} /></TabsContent>
        <TabsContent value="profile" className="pt-4"><ProfileEditor me={me} /></TabsContent>
        <TabsContent value="settings" className="pt-4">
          <div className="max-w-xl space-y-4 rounded-2xl border p-4">
            <NotificationPrefs account={me} isProvider={!!me.provider} />
            <p className="text-sm text-muted-foreground">{pick(lang, authMode === "cloud" ? TX.cloud : TX.device)}</p>
            <Button variant="outline" onClick={() => void signOut()}><LogOut className="size-4" /> {t("signOut")}</Button>
            <div className="border-t pt-4">
              <Button variant="ghost" className="text-destructive" onClick={async () => {
                if (await confirm({ title: t("deleteQ"), description: t("deleteD"), confirmLabel: t("delete"), cancelLabel: t("cancel"), destructive: true })) { deleteAccount(me.id); await signOut(); }
              }}><Trash2 className="size-4" /> {t("delete")}</Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Provider's next booked work days and visits. */
function UpcomingList({ me }: { me: Account }) {
  const t = useTx();
  const lang = useLang();
  const jobs = useMarket((s) => s.jobs);
  const items = useMemo(() => busyFromJobs(me, jobs).filter((b) => b.date >= today()).slice(0, 8), [me, jobs]);
  return (
    <section aria-labelledby="up-h" className="space-y-2">
      <div className="flex items-center justify-between gap-2"><h3 id="up-h" className="font-semibold">{t("upcoming")}</h3><Button size="sm" variant="ghost" onClick={() => useUi.getState().set({ accountTab: "calendar" })}><CalendarDays className="size-4" /> {t("calendarTab")}</Button></div>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">{t("nothingBooked")}</p> : (
        <ul className="divide-y rounded-xl border text-sm">
          {items.map((b) => (
            <li key={`${b.ref}-${b.kind}-${b.date}`} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="w-28 font-medium">{fmtDate(b.date, lang)}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs", b.kind === "work" ? "bg-teal-600/15" : "bg-violet-600/15")}>{t(b.kind === "work" ? "workDay" : "visitDay")}</span>
              {b.from && <span className="tabular-nums">{fmtTime(b.from, lang)}</span>}
              <span className="text-muted-foreground"><WhoName id={jobs.find((j) => j.id === b.ref)?.customerId ?? null} fallback={jobs.find((j) => j.id === b.ref)?.guest?.name} /></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Saved quotation templates: create, edit and delete. */
function TemplatesPanel({ me }: { me: Account }) {
  const t = useTx();
  const lang = useLang();
  const all = useMarket((s) => s.templates);
  const services = useMarket((s) => s.services);
  const confirm = useConfirm();
  const mine = useMemo(() => all.filter((x) => x.providerId === me.id), [all, me.id]);
  const [editing, setEditing] = useState<QuoteTemplate | null>(null);
  const blankTpl = (): QuoteTemplate => {
    const q = emptyQuote(lang);
    return { id: uid("qt"), providerId: me.id, name: "", serviceId: me.provider?.core ?? "", lines: q.lines, vat: q.vat, materials: q.materials, milestones: q.milestones, warrantyMonths: q.warrantyMonths, validDays: 14, note: "", exclusions: "" };
  };
  if (editing) {
    const base = { ...emptyQuote(lang), lines: editing.lines, vat: editing.vat, materials: editing.materials, milestones: editing.milestones, warrantyMonths: editing.warrantyMonths, note: editing.note, exclusions: editing.exclusions, validUntil: addDays(today(), editing.validDays) };
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setEditing(null)}><ArrowLeft className="size-4 rtl:rotate-180" /> {t("templatesTab")}</Button>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="tp-name" label={t("tplName")}><Input id="tp-name" value={editing.name} maxLength={60} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="mt-1" /></Field>
          <Field id="tp-svc" label={t("coreSvc")}>
            <select id="tp-svc" className={selectCls} value={editing.serviceId} onChange={(e) => setEditing({ ...editing, serviceId: e.target.value })}>
              {[me.provider?.core ?? "", ...(me.provider?.extra ?? [])].filter(Boolean).map((sid) => <option key={sid} value={sid}>{pick(lang, services.find((x) => x.id === sid)?.name ?? [sid, sid])}</option>)}
            </select>
          </Field>
        </div>
        <QuoteForm provider={me} initial={base} serviceId={editing.serviceId} showGallery={false} submitLabel={t("saveTpl")} onCancel={() => setEditing(null)}
          onSubmit={(q) => {
            if (!editing.name.trim()) { toast.error(t("errTplName")); return; }
            const validDays = Math.max(1, Math.round((parseYmd(q.validUntil).getTime() - parseYmd(today()).getTime()) / 86400000));
            saveTemplate({ ...editing, name: editing.name.trim(), lines: q.lines, vat: q.vat, materials: q.materials, milestones: q.milestones, warrantyMonths: q.warrantyMonths, validDays, note: q.note, exclusions: q.exclusions });
            toast.success(t("saved"));
            setEditing(null);
          }} />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-xl text-sm text-muted-foreground">{t("tplIntro")}</p>
        <Button onClick={() => setEditing(blankTpl())}><Plus className="size-4" /> {t("newTpl")}</Button>
      </div>
      {mine.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t("noTpl")}</p> : (
        <ul className="divide-y rounded-2xl border">
          {mine.map((x) => {
            const tot = quoteTotals({ lines: x.lines, discount: 0, vat: x.vat }).total;
            return (
              <li key={x.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium">{x.name}</p>
                  <p className="text-xs text-muted-foreground">{pick(lang, services.find((v) => v.id === x.serviceId)?.name ?? ["", ""])} · {x.lines.length} {t("tplLines")} · {fmtMoney(tot, lang)}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setEditing(x)}><Pencil className="size-4" /> {t("edit")}</Button>
                <Button size="icon" variant="ghost" className="text-destructive" aria-label={`${t("remove")} ${x.name}`} onClick={async () => { if (await confirm({ title: t("delTplQ"), confirmLabel: t("remove"), cancelLabel: t("cancel"), destructive: true })) deleteTemplate(x.id); }}><Trash2 className="size-4" /></Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border bg-card p-4"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-display text-2xl tabular-nums">{value}</dd></div>;
}

function ProfileEditor({ me }: { me: Account }) {
  const t = useTx();
  const [d, setD] = useState<Draft>({ ...me, password: "" });
  const [err, setErr] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!d.name.trim()) { setErr(t("errName")); return; }
    if (!EMAIL.test(d.email.trim())) { setErr(t("errEmail")); return; }
    if (!PHONE.test(d.phone.trim())) { setErr(t("errPhone")); return; }
    setErr(null);
    saveAccount(me.id, (a) => ({ ...a, name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(), city: d.city, area: d.area, contactPref: d.contactPref, ...(a.role === "customer" ? { home: d.home } : {}) }));
    report(t);
  };
  return (
    <form onSubmit={save} className="max-w-3xl space-y-6" noValidate>
      <AccountFields d={d} set={setD} />
      {me.role === "customer" && (<><h3 className="font-semibold">{t("sHome")}</h3><HomeFields d={d} set={setD} /></>)}
      {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
      <Button type="submit"><Save className="size-4" /> {t("save")}</Button>
    </form>
  );
}

function ProviderEditor({ me, part }: { me: Account; part: "biz" | "show" }) {
  const t = useTx();
  const [p, setP] = useState<ProviderInfo>(me.provider ?? emptyProvider());
  const [err, setErr] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (part === "biz") {
      if (!p.business.trim()) { setErr(t("errBiz")); return; }
      if (!p.core) { setErr(t("errCore")); return; }
      if (!p.areas.length) { setErr(t("errAreas")); return; }
    }
    setErr(null);
    // Admin-controlled flags always come from the stored record.
    saveAccount(me.id, (a) => ({ ...a, provider: { ...p, verified: a.provider?.verified ?? false, featured: a.provider?.featured ?? false } }));
    report(t);
  };
  return (
    <form onSubmit={save} className="max-w-3xl space-y-8" noValidate>
      {part === "biz" ? (
        <>
          <section className="space-y-3"><h3 className="flex items-center gap-2 font-semibold"><Briefcase className="size-4" aria-hidden="true" /> {t("sBiz")}</h3><BizFields p={p} set={setP} /></section>
          <section className="space-y-3"><h3 className="flex items-center gap-2 font-semibold"><UserRound className="size-4" aria-hidden="true" /> {t("sCover")}</h3><CoverFields p={p} set={setP} /></section>
        </>
      ) : (
        <>
          <section className="space-y-3"><ShowcaseFields p={p} set={setP} /></section>
          <section className="space-y-3"><h3 className="flex items-center gap-2 font-semibold"><Package className="size-4" aria-hidden="true" /> {t("sBundles")}</h3><BundleFields p={p} set={setP} /></section>
        </>
      )}
      {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
      <div className="sticky bottom-[calc(var(--nav-h,0px)+0.5rem)] z-10 rounded-xl border bg-background/95 p-3 backdrop-blur"><Button type="submit"><Save className="size-4" /> {t("save")}</Button></div>
    </form>
  );
}

function report(t: (k: K) => string) {
  if (useMarket.getState().saveError) toast.error(t("storageFull"));
  else toast.success(t("saved"));
}
