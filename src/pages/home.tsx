import { Fragment, useEffect, useMemo, type ReactNode } from "react";
import { ArrowDown, ArrowRight, Box, Briefcase, Calculator, ClipboardList, FileText, Footprints, MessageSquare, Palette, PencilRuler, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HeroArt } from "@/components/nook/hero-art";
import { BrandStrip, Showcase, StageRibbon, StyleGallery } from "@/components/nook/home-extras";
import { SpaceStudio } from "@/components/nook/space-studio";
import { PlanStudio } from "@/components/nook/plan-studio";
import { ProjectStart } from "@/components/nook/project-start";
import { PlanStage } from "@/components/nook/plan-stage";
import { EstimateView } from "@/components/nook/estimate-view";
import { ReportView } from "@/components/nook/report-view";
import { ConsultDialog } from "@/components/nook/consult-dialog";
import { StorageNote } from "@/components/nook/account-dialog";
import { ServicesView } from "@/components/nook/services-view";
import { AccountView } from "@/components/nook/account-center";
import { AdminView } from "@/components/nook/admin-center";
import { RequestWizard } from "@/components/nook/request-wizard";
import { Stars, SvcIcon, VerifiedMark } from "@/components/nook/market-ui";
import { HOME_SECTIONS, listedProviders, providerServices, scoreOf } from "@/lib/market-data";
import { HowPortal, PortalGuide } from "@/components/nook/portal-guide";
import { useMarket } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { roomTotals } from "@/lib/nook-data";
import { useContent, useLang, useNook, useT } from "@/lib/nook-store";
import type { UiKey } from "@/lib/nook-i18n";
import { findPros, goStep, goView, postRequest, scrollToId, STEP_VIEW, useUi, type StudioStep, type View } from "@/lib/nook-ui";
import { useCanEdit } from "@/lib/shell-auth";
import { cn } from "@/lib/utils";

const BENEFIT_GLYPHS = [
  <svg key="g1" viewBox="0 0 48 48" className="size-12" aria-hidden="true"><rect x="10" y="8" width="12" height="32" rx="3" fill="#ece4d8" stroke="currentColor" transform="rotate(-18 16 40)" /><rect x="18" y="8" width="12" height="32" rx="3" fill="#c9a77c" stroke="currentColor" /><rect x="26" y="8" width="12" height="32" rx="3" fill="#9a5b3c" stroke="currentColor" transform="rotate(18 32 40)" /></svg>,
  <svg key="g2" viewBox="0 0 48 48" className="size-12" aria-hidden="true"><path d="M24 6 40 15v18L24 42 8 33V15z" fill="#dfe6e1" stroke="currentColor" /><path d="M24 24 40 15M24 24 8 15M24 24v18" stroke="currentColor" fill="none" /><path d="M8 15 24 6l16 9-16 9z" fill="#3f7a74" opacity=".55" /></svg>,
  <svg key="g3" viewBox="0 0 48 48" className="size-12" aria-hidden="true"><rect x="10" y="8" width="28" height="34" rx="4" fill="#efd9c4" stroke="currentColor" /><path d="M16 20l3 3 6-6M16 31l3 3 6-6" stroke="#b5603e" strokeWidth="2.5" fill="none" strokeLinecap="round" /><path d="M28 21h5M28 32h5" stroke="currentColor" /></svg>,
];

const STEPS: { n: string; title: UiKey; body: UiKey; view: View; cta: UiKey }[] = [
  { n: "01", title: "how.1.t", body: "how.1.b", view: "design", cta: "how.1.c" },
  { n: "02", title: "how.2.t", body: "how.2.b", view: "rooms", cta: "how.2.c" },
  { n: "03", title: "how.3.t", body: "how.3.b", view: "plan", cta: "how.3.c" },
  { n: "04", title: "how.4.t", body: "how.4.b", view: "services", cta: "how.4.c" },
];

export function HomePage() {
  const view = useUi((s) => s.view);
  const consultTopic = useUi((s) => s.consultTopic);
  const setUi = useUi((s) => s.set);
  const canEdit = useCanEdit();
  const pages = useContent().pages;

  // Move focus to the new tab's top so keyboard and screen-reader users land in it.
  useEffect(() => { document.getElementById("view-top")?.focus({ preventScroll: true }); }, [view]);

  let body: ReactNode;
  if (view === "design" || view === "rooms" || view === "plan") body = <StudioView view={view} />;
  else if (view === "services") body = <ServicesView />;
  else if (view === "account") body = <AccountView />;
  else if (view === "admin") body = canEdit ? <AdminView canEdit /> : <Landing />;
  else if (view === "help") body = <HelpView />;
  else if (view.startsWith("page:")) {
    const p = pages.find((x) => `page:${x.id}` === view && x.visible);
    body = p ? <CustomPage title={p.title} body={p.body} /> : <Landing />;
  } else body = <Landing />;

  return (
    <div className="overflow-x-clip">
      <div id="view-top" tabIndex={-1} className="outline-hidden" aria-hidden="true" />
      <div key={view} className="nk-fade">{body}</div>
      <ConsultDialog topic={consultTopic} onClose={() => setUi({ consultTopic: null })} />
      <RequestWizard />
    </div>
  );
}

function Landing() {
  const homeCfg = useMarket((st) => st.settings.home);
  const content = useContent();
  const t = useT();
  const rooms = useNook((s) => s.rooms);
  const setUi = useUi((s) => s.set);
  const totals = roomTotals(rooms);
  const consult = (topic: string) => setUi({ consultTopic: topic });

  const homeOrder = [...homeCfg.order, ...HOME_SECTIONS.map((h) => h.id).filter((id) => !homeCfg.order.includes(id))];
  const homeHidden = homeCfg.hidden;
  const sections: Record<string, ReactNode> = {
    stages: <StageRibbon />,
    quick: <QuickStart />,
    benefits: (
      <section id="benefits" tabIndex={-1} aria-labelledby="benefits-title" className="scroll-mt-20 bg-muted/40 py-16 outline-hidden sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="benefits-title" className="max-w-2xl font-display text-3xl tracking-tight sm:text-5xl">{t("benefits.title")}</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {content.benefits.map((b, i) => (
              <article key={b.id} className="group">
                <div className="mb-5 inline-grid rounded-2xl border bg-card p-3 text-foreground transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105">{BENEFIT_GLYPHS[i % BENEFIT_GLYPHS.length]}</div>
                <h3 className="font-display text-2xl">{b.title}</h3>
                <p className="mt-2 text-muted-foreground">{b.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    ),
    services: <ServicesShowcase />,
    howPortal: <HowPortal />,
    showcase: <Showcase onConsult={() => consult(t("topic.general"))} />,
    how: (
      <section id="how" tabIndex={-1} aria-labelledby="how-title" className="scroll-mt-20 py-16 outline-hidden sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="how-title" className="font-display text-3xl tracking-tight sm:text-5xl">{t("how.title")}</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="relative flex flex-col rounded-2xl border bg-card p-6 transition-shadow hover:shadow-lg">
                <span className="font-display text-5xl text-orange-800 dark:text-orange-300" aria-hidden="true">{s.n}</span>
                <h3 className="mt-4 text-lg font-semibold">{t(s.title)}</h3>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{t(s.body)}</p>
                <Button variant="link" className="mt-4 h-auto justify-start p-0" onClick={() => goView(s.view)}>{t(s.cta)} <ArrowRight className="size-4 rtl:-scale-x-100" /></Button>
              </li>
            ))}
          </ol>
        </div>
      </section>
    ),
    styles: <StyleGallery />,
    brands: <BrandStrip />,
    cta: (
      <section aria-labelledby="cta-title" className="px-4 pb-16 sm:px-6 sm:pb-20">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-teal-900 px-6 py-12 text-white sm:px-12 sm:py-14">
          <svg viewBox="0 0 400 200" className="nk-float pointer-events-none absolute -end-10 -bottom-10 w-96 opacity-25" aria-hidden="true">
            <path d="M20 180 L200 20 L380 180 Z" fill="none" stroke="white" strokeWidth="2" />
            <path d="M110 180 V110 H290 V180" fill="none" stroke="white" strokeWidth="2" strokeDasharray="6 6" />
          </svg>
          <h2 id="cta-title" className="max-w-xl font-display text-3xl tracking-tight sm:text-5xl">{t("cta.title")}</h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" className="bg-white text-teal-950 hover:bg-white/90" onClick={() => goView("design")}>{t("hero.start")} <ArrowRight className="size-4 rtl:-scale-x-100" /></Button>
            <Button size="lg" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={() => consult(t("topic.general"))}><MessageSquare className="size-4" /> {t("cta.advisor")}</Button>
          </div>
        </div>
      </section>
    ),
  };
  return (
    <>
      <section aria-labelledby="hero-title" className="relative">
        <div className="nk-hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="nk-grain pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-24">
          <div className="nk-rise">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm">
              <span className="size-2 rounded-full bg-orange-700" aria-hidden="true" />
              {content.heroEyebrow}
            </p>
            <h1 id="hero-title" className="font-display text-4xl leading-[1.04] tracking-tight text-balance sm:text-6xl lg:text-7xl">{content.heroTitle}</h1>
            <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">{content.heroBody}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => goView("design")}>{t("hero.start")} <ArrowRight className="size-4 rtl:-scale-x-100" /></Button>
              <Button size="lg" variant="outline" onClick={() => findPros({})}><Briefcase className="size-4" /> <ServicesWord /></Button>
              <Button size="lg" variant="ghost" onClick={() => scrollToId("how")}>{t("hero.how")} <ArrowDown className="size-4" /></Button>
            </div>
            <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div><dt className="text-muted-foreground">{t("hero.rooms")}</dt><dd className="font-display text-2xl tabular-nums">{rooms.length}</dd></div>
              <div><dt className="text-muted-foreground">{t("hero.floor")}</dt><dd className="font-display text-2xl tabular-nums">{totals.floor.toFixed(1)} {t("art.m")}²</dd></div>
              <div><dt className="text-muted-foreground">{t("hero.walls")}</dt><dd className="font-display text-2xl tabular-nums">{totals.wall.toFixed(1)} {t("art.m")}²</dd></div>
            </dl>
          </div>
          <div className="nk-rise relative [animation-delay:.15s]">
            <HeroArt />
            <ul className="pointer-events-none absolute inset-0 hidden text-sm font-medium sm:block" aria-hidden="true">
              <li className="nk-float absolute start-0 top-6 inline-flex items-center gap-2 rounded-full border bg-card/90 px-3 py-1.5 shadow-lg backdrop-blur"><Footprints className="size-4 text-teal-700" /> {t("chip.walk")}</li>
              <li className="nk-float absolute end-0 top-1/3 inline-flex items-center gap-2 rounded-full border bg-card/90 px-3 py-1.5 shadow-lg backdrop-blur [animation-delay:1.2s]"><Sparkles className="size-4 text-violet-600" /> {t("chip.ai")}</li>
              <li className="nk-float absolute start-6 bottom-6 inline-flex items-center gap-2 rounded-full border bg-card/90 px-3 py-1.5 shadow-lg backdrop-blur [animation-delay:2.4s]"><Box className="size-4 text-orange-700" /> {t("chip.photo")}</li>
            </ul>
          </div>
        </div>
      </section>

      {homeOrder.filter((id) => !homeHidden.includes(id)).map((id) => <Fragment key={id}>{sections[id]}</Fragment>)}
    </>
  );
}

function ServicesWord() {
  const lang = useLang();
  return <>{pick(lang, ["Find pros & shops", "ابحث عن محترفين ومتاجر"])}</>;
}

/** Four big shortcuts into the tabs — the first thing a phone user can tap. */
function QuickStart() {
  const lang = useLang();
  const items: { v: View; icon: typeof Palette; t: [string, string]; d: [string, string] }[] = [
    { v: "design", icon: Palette, t: ["Pick a style", "اختر الطابع"], d: ["Concepts and colours, with the assistant.", "أفكار وألوان بمساعدة المساعد."] },
    { v: "rooms", icon: Box, t: ["Plan your rooms", "خطط غرفك"], d: ["Sizes, finishes, furniture and a 3D walk.", "مقاسات وتشطيبات وأثاث وجولة ثلاثية الأبعاد."] },
    { v: "plan", icon: ClipboardList, t: ["Follow the steps", "اتبع المراحل"], d: ["15 stages, materials, budget and exports.", "١٥ مرحلة وخامات وميزانية وتصدير."] },
    { v: "services", icon: Briefcase, t: ["Hire the right people", "اختر المنفذين"], d: ["Rated workers, engineers, design & consultancy offices, finishing offices and shops.", "صنايعية ومهندسون ومكاتب تصميم واستشارات ومكاتب تشطيب ومتاجر بتقييمات."] },
  ];
  return (
    <section aria-label={pick(lang, ["Start here", "ابدأ من هنا"])} className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((i) => (
          <li key={i.v}>
            <button type="button" onClick={() => goView(i.v)} className="group flex h-full w-full flex-col items-start gap-2 rounded-2xl border bg-card p-4 text-start transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><i.icon className="size-5" aria-hidden="true" /></span>
              <span className="font-semibold">{pick(lang, i.t)}</span>
              <span className="text-xs text-muted-foreground sm:text-sm">{pick(lang, i.d)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ServicesShowcase() {
  const lang = useLang();
  const cats = useMarket((s) => s.cats);
  const services = useMarket((s) => s.services);
  const accounts = useMarket((s) => s.accounts);
  const ratings = useMarket((s) => s.ratings);
  const setUi = useUi((s) => s.set);
  const { providers, featured } = useMemo(() => {
    const providers = listedProviders({ accounts });
    const featured = providers.filter((a) => a.provider!.featured).slice(0, 3);
    return { providers, featured };
  }, [accounts]);
  const countFor = (cat: string) => providers.filter((a) => a.provider!.kind === cat || providerServices(a).some((id) => services.find((s) => s.id === id)?.cat === cat)).length;
  return (
    <section id="services-home" tabIndex={-1} aria-labelledby="svc-title" className="scroll-mt-20 py-16 outline-hidden sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 id="svc-title" className="font-display text-3xl tracking-tight sm:text-5xl">{pick(lang, ["Everyone you need, rated by homeowners", "كل من تحتاجه، بتقييمات أصحاب الشقق"])}</h2>
            <p className="mt-3 text-muted-foreground">{pick(lang, ["Workers for each trade, engineers, design & consultancy offices, finishing offices and local shops — with prices, past work and two-way ratings.", "صنايعية لكل بند ومهندسون ومكاتب تصميم واستشارات ومكاتب تشطيب ومتاجر محلية — بالأسعار والأعمال السابقة وتقييمات في الاتجاهين."])}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => postRequest({})}><Send className="size-4" /> {pick(lang, ["Post a request — get offers", "انشر طلبًا — واستقبل العروض"])}</Button>
            <Button variant="outline" onClick={() => goView("account")}><Briefcase className="size-4" /> {pick(lang, ["List your business", "اعرض نشاطك"])}</Button>
          </div>
        </div>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[...cats].sort((a, b) => a.order - b.order).map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => findPros({ cat: c.id })} className="group flex h-full w-full flex-col items-start gap-2 rounded-2xl border bg-card p-5 text-start transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                <span className="grid size-11 place-items-center rounded-xl bg-orange-700/10 text-orange-800 dark:text-orange-300"><SvcIcon name={c.icon} className="size-5" /></span>
                <span className="font-display text-xl">{pick(lang, c.name)}</span>
                <span className="text-sm text-muted-foreground">{pick(lang, c.desc)}</span>
                <span className="mt-auto pt-2 text-sm font-medium text-primary">{pick(lang, [`${countFor(c.id)} providers`, `${countFor(c.id)} مقدم خدمة`])} <ArrowRight className="inline size-4 rtl:rotate-180" aria-hidden="true" /></span>
              </button>
            </li>
          ))}
        </ul>
        {featured.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">{pick(lang, ["Featured providers", "مقدمو خدمة مميزون"])}</h3>
            <ul className="grid gap-3 sm:grid-cols-3">
              {featured.map((a) => {
                const sc = scoreOf(ratings, a.id, "c2p");
                const core = services.find((s) => s.id === a.provider!.core);
                return (
                  <li key={a.id}>
                    <button type="button" onClick={() => setUi({ view: "services", providerId: a.id })} className="flex w-full items-center gap-3 rounded-2xl border bg-card p-3 text-start hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                      {a.provider!.gallery[0] && <img src={a.provider!.gallery[0].src} alt="" className="size-14 shrink-0 rounded-xl object-cover" />}
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 font-medium"><span className="truncate">{a.provider!.business}</span><VerifiedMark on={a.provider!.verified} /></span>
                        <span className="block truncate text-xs text-muted-foreground">{core ? pick(lang, core.name) : ""}</span>
                        <Stars value={sc.avg} count={sc.count} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

/** The studio flow: each step has a clear title and one short helper line. */
const STEPS6: { id: StudioStep; title: [string, string]; sub: [string, string]; icon: typeof Box }[] = [
  { id: "start", title: ["Start", "البداية"], sub: ["Pick your home type and how many rooms it has — the floor plan follows. Or upload the developer's plan and we read the rooms from it.", "اختار نوع وحدتك وعدد غرفها — والمسقط بيتبعها. أو ارفع مخطط المطوّر وإحنا نقرا الغرف منه."], icon: Sparkles },
  { id: "plan", title: ["Floor plan", "المسقط الأفقي"], sub: ["Walls first, then rooms, doors and windows. Finish the plan before you design — you can always come back.", "الحيطان الأول، وبعدين الغرف والأبواب والشبابيك. خلّص المسقط قبل التصميم — وتقدر ترجع في أي وقت."], icon: PencilRuler },
  { id: "design", title: ["3D & interior design", "ثلاثي الأبعاد والتصميم الداخلي"], sub: ["See the whole home in 3D, then open each room to place furniture and choose tiles, paint and colours.", "شوف الوحدة كلها ثلاثي الأبعاد، وافتح كل غرفة عشان تحط العفش وتختار السيراميك والدهانات والألوان."], icon: Box },
  { id: "estimate", title: ["Estimate", "مقايسة مبدئية"], sub: ["Want to know roughly how much you'll pay? Answer a few questions and see every line.", "عايز تعرف هتدفع كام تقريباً؟ جاوب على كام سؤال وشوف كل بند."], icon: Calculator },
  { id: "steps", title: ["Finishing steps", "خطوات التشطيب"], sub: ["The work in the right order, with checkmarks, what to buy before each step, tips and a pro for each.", "الشغل بالترتيب الصح، بعلامات إنجاز، واللي تشتريه قبل كل خطوة، ونصايح، وفني لكل خطوة."], icon: ClipboardList },
  { id: "outputs", title: ["Report & files", "التقرير والملفات"], sub: ["Your PDF report with plan and 3D pictures, an editable Excel and a walk-through video.", "تقرير PDF بالمسقط وصور ثلاثي الأبعاد، وملف Excel تقدر تعدّله، وفيديو جولة."], icon: FileText },
];

function StudioView({ view }: { view: "design" | "rooms" | "plan" }) {
  const lang = useLang();
  const setUi = useUi((s) => s.set);
  const stepState = useUi((s) => s.studioStep);
  const mode = useNook((s) => s.mode ?? "simple");
  const update = useNook((s) => s.update);
  const consult = (topic: string) => setUi({ consultTopic: topic });
  const site = useMarket((s) => s.settings.pricing) ?? null;
  // The step shown: the remembered one when it belongs to this tab, else the tab's first step.
  const step: StudioStep = STEP_VIEW[stepState] === view ? stepState : view === "design" ? "start" : view === "rooms" ? "design" : "estimate";
  const i = STEPS6.findIndex((s) => s.id === step);
  const cur = STEPS6[i];
  const go = (s: StudioStep) => goStep(s);
  return (
    <section aria-labelledby="studio-title" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <ol className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1" aria-label={pick(lang, ["Studio steps", "مراحل الاستوديو"])}>
        {STEPS6.map((s, k) => {
          const Icon = s.icon;
          return (
            <li key={s.id} className="flex shrink-0 items-center gap-1">
              <button type="button" onClick={() => go(s.id)} aria-current={s.id === step ? "step" : undefined}
                className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm", s.id === step ? "border-primary bg-primary text-primary-foreground" : k < i ? "border-primary/40 text-primary hover:bg-primary/5" : "text-muted-foreground hover:bg-muted")}>
                <span className="tabular-nums">{k + 1}</span><Icon className="size-3.5" aria-hidden="true" /> {pick(lang, s.title)}
              </button>
              {k < STEPS6.length - 1 && <ArrowRight className="size-3 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 id="studio-title" className="font-display text-3xl tracking-tight sm:text-4xl">{pick(lang, cur.title)}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:text-base">{pick(lang, cur.sub)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border bg-background p-0.5" role="radiogroup" aria-label={pick(lang, ["Mode", "الوضع"])}>
            {(["simple", "expert"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => update((d) => ({ ...d, mode: m }))} className={cn("rounded-full px-3 py-1 text-xs font-medium", mode === m ? "bg-foreground text-background" : "hover:bg-muted")}>
                {pick(lang, m === "simple" ? ["Simple", "بسيط"] : ["Expert", "خبير"])}
              </button>
            ))}
          </div>
          <StorageNote />
        </div>
      </div>
      <div className="mt-6 rounded-2xl border bg-background p-3 sm:p-6">
        {step === "start" && <ProjectStart onNext={() => go("plan")} />}
        {step === "plan" && <PlanStage onNext={() => go("design")} onOpenRoom={(id) => goStep("design", id)} />}
        {step === "design" && <SpaceStudio />}
        {step === "estimate" && <EstimateView sitePricing={site} />}
        {step === "steps" && <PlanStudio onConsult={consult} onOpenEstimate={() => go("estimate")} />}
        {step === "outputs" && <ReportView />}
      </div>
      <div className="mt-6 flex justify-between gap-2">
        {i > 0 ? <Button variant="ghost" onClick={() => go(STEPS6[i - 1].id)}><ArrowRight className="size-4 rotate-180 rtl:rotate-0" /> {pick(lang, STEPS6[i - 1].title)}</Button> : <span />}
        {i < STEPS6.length - 1 ? <Button onClick={() => go(STEPS6[i + 1].id)}>{pick(lang, STEPS6[i + 1].title)} <ArrowRight className="size-4 rtl:rotate-180" /></Button>
          : <Button onClick={() => findPros({})}><Briefcase className="size-4" /> {pick(lang, ["Find pros for your plan", "ابحث عن منفذين لخطتك"])}</Button>}
      </div>
    </section>
  );
}

function HelpView() {
  const content = useContent();
  const t = useT();
  const lang = useLang();
  const setUi = useUi((s) => s.set);
  return (
    <section id="faq" tabIndex={-1} aria-labelledby="faq-title" className="py-10 outline-hidden sm:py-16">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <h1 id="faq-title" className="font-display text-3xl tracking-tight sm:text-5xl">{t("faq.title")}</h1>
          <p className="mt-3 text-muted-foreground">{pick(lang, ["Still unsure? Ask an advisor and we'll reach back by phone or email.", "ما زلت محتارًا؟ اسأل مستشارًا وسنتواصل معك هاتفيًا أو بالبريد."])}</p>
          <Button className="mt-4" onClick={() => setUi({ consultTopic: t("topic.general") })}><MessageSquare className="size-4" /> {t("cta.advisor")}</Button>
          {content.pages.some((p) => p.visible) && (
            <ul className="mt-6 space-y-1 text-sm">
              {content.pages.filter((p) => p.visible).map((p) => (
                <li key={p.id}><button type="button" className="underline-offset-4 hover:underline" onClick={() => goView(`page:${p.id}`)}>{p.title}</button></li>
              ))}
            </ul>
          )}
        </div>
        <Accordion key={content.faqs[0]?.q} type="single" collapsible defaultValue={content.faqs[0]?.id}>
          {content.faqs.map((f) => (
            <AccordionItem key={f.id} value={f.id}>
              <AccordionTrigger className="text-start text-base">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
      <div className="mx-auto mt-12 max-w-6xl px-4 sm:px-6"><PortalGuide /></div>
    </section>
  );
}

function CustomPage({ title, body }: { title: string; body: string }) {
  return (
    <section aria-labelledby="page-title" className="py-10 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h1 id="page-title" className="font-display text-3xl tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-6 text-lg whitespace-pre-line text-muted-foreground">{body}</p>
      </div>
    </section>
  );
}
