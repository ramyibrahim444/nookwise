import { ArrowDown, ArrowRight, Box, Footprints, MessageSquare, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HeroArt } from "@/components/nook/hero-art";
import { BrandStrip, Showcase, StageRibbon, StyleGallery } from "@/components/nook/home-extras";
import { ConceptStudio } from "@/components/nook/concept-studio";
import { SpaceStudio } from "@/components/nook/space-studio";
import { PlanStudio } from "@/components/nook/plan-studio";
import { ConsultDialog } from "@/components/nook/consult-dialog";
import { StorageNote } from "@/components/nook/account-dialog";
import { roomTotals } from "@/lib/nook-data";
import { useContent, useNook, useT } from "@/lib/nook-store";
import type { UiKey } from "@/lib/nook-i18n";
import { scrollToId, useUi, type StudioTab } from "@/lib/nook-ui";

const BENEFIT_GLYPHS = [
  // palette fan
  <svg key="g1" viewBox="0 0 48 48" className="size-12" aria-hidden="true"><rect x="10" y="8" width="12" height="32" rx="3" fill="#ece4d8" stroke="currentColor" transform="rotate(-18 16 40)" /><rect x="18" y="8" width="12" height="32" rx="3" fill="#c9a77c" stroke="currentColor" /><rect x="26" y="8" width="12" height="32" rx="3" fill="#9a5b3c" stroke="currentColor" transform="rotate(18 32 40)" /></svg>,
  // cube
  <svg key="g2" viewBox="0 0 48 48" className="size-12" aria-hidden="true"><path d="M24 6 40 15v18L24 42 8 33V15z" fill="#dfe6e1" stroke="currentColor" /><path d="M24 24 40 15M24 24 8 15M24 24v18" stroke="currentColor" fill="none" /><path d="M8 15 24 6l16 9-16 9z" fill="#3f7a74" opacity=".55" /></svg>,
  // clipboard check
  <svg key="g3" viewBox="0 0 48 48" className="size-12" aria-hidden="true"><rect x="10" y="8" width="28" height="34" rx="4" fill="#efd9c4" stroke="currentColor" /><path d="M16 20l3 3 6-6M16 31l3 3 6-6" stroke="#b5603e" strokeWidth="2.5" fill="none" strokeLinecap="round" /><path d="M28 21h5M28 32h5" stroke="currentColor" /></svg>,
];

const STEPS: { n: string; title: UiKey; body: UiKey; tab: StudioTab; cta: UiKey }[] = [
  { n: "01", title: "how.1.t", body: "how.1.b", tab: "concept", cta: "how.1.c" },
  { n: "02", title: "how.2.t", body: "how.2.b", tab: "space", cta: "how.2.c" },
  { n: "03", title: "how.3.t", body: "how.3.b", tab: "plan", cta: "how.3.c" },
  { n: "04", title: "how.4.t", body: "how.4.b", tab: "plan", cta: "how.4.c" },
];

export function HomePage() {
  const content = useContent();
  const t = useT();
  const rooms = useNook((s) => s.rooms);
  const tab = useUi((s) => s.studioTab);
  const consultTopic = useUi((s) => s.consultTopic);
  const setUi = useUi((s) => s.set);
  const totals = roomTotals(rooms);

  const openStudio = (t: StudioTab) => { setUi({ studioTab: t }); scrollToId("studio"); };
  const consult = (topic: string) => setUi({ consultTopic: topic });

  return (
    <div className="overflow-x-clip">
      {/* Hero */}
      <section aria-labelledby="hero-title" className="relative">
        <div className="nk-hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="nk-grain pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-24">
          <div className="nk-rise">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm">
              <span className="size-2 rounded-full bg-orange-700" aria-hidden="true" />
              {content.heroEyebrow}
            </p>
            <h1 id="hero-title" className="font-display text-5xl leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl">
              {content.heroTitle}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">{content.heroBody}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => openStudio("concept")}>
                {t("hero.start")} <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => scrollToId("how")}>
                {t("hero.how")} <ArrowDown className="size-4" />
              </Button>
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

      <StageRibbon />

      {/* Benefits */}
      <section id="benefits" tabIndex={-1} aria-labelledby="benefits-title" className="scroll-mt-20 bg-muted/40 py-20 outline-hidden">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="benefits-title" className="max-w-2xl font-display text-4xl tracking-tight sm:text-5xl">{t("benefits.title")}</h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {content.benefits.map((b, i) => (
              <article key={b.id} className="group">
                <div className="mb-5 inline-grid rounded-2xl border bg-card p-3 text-foreground transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105">
                  {BENEFIT_GLYPHS[i % BENEFIT_GLYPHS.length]}
                </div>
                <h3 className="font-display text-2xl">{b.title}</h3>
                <p className="mt-2 text-muted-foreground">{b.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Showcase onConsult={() => consult(t("topic.general"))} />

      {/* How it works */}
      <section id="how" tabIndex={-1} aria-labelledby="how-title" className="scroll-mt-20 py-20 outline-hidden">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="how-title" className="font-display text-4xl tracking-tight sm:text-5xl">{t("how.title")}</h2>
          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="relative flex flex-col rounded-2xl border bg-card p-6 transition-shadow hover:shadow-lg">
                <span className="font-display text-5xl text-orange-800 dark:text-orange-300" aria-hidden="true">{s.n}</span>
                <h3 className="mt-4 text-lg font-semibold">{t(s.title)}</h3>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{t(s.body)}</p>
                <Button variant="link" className="mt-4 h-auto justify-start p-0" onClick={() => (s.n === "04" ? consult(t("topic.general")) : openStudio(s.tab))}>
                  {t(s.cta)} <ArrowRight className="size-4 rtl:-scale-x-100" />
                </Button>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <StyleGallery />
      <BrandStrip />

      {/* Studio */}
      <section id="studio" tabIndex={-1} aria-labelledby="studio-title" className="scroll-mt-16 bg-muted/40 py-20 outline-hidden">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="studio-title" className="font-display text-4xl tracking-tight sm:text-5xl">{t("studio.title")}</h2>
            <StorageNote />
          </div>
          <Tabs value={tab} onValueChange={(v) => setUi({ studioTab: v as StudioTab })} className="mt-8">
            <TabsList className="mb-6 h-auto flex-wrap">
              <TabsTrigger value="concept">{t("studio.concept")}</TabsTrigger>
              <TabsTrigger value="space">{t("studio.space")}</TabsTrigger>
              <TabsTrigger value="plan">{t("studio.plan")}</TabsTrigger>
            </TabsList>
            <div className="rounded-2xl border bg-background p-4 sm:p-6">
              <TabsContent value="concept"><ConceptStudio /></TabsContent>
              <TabsContent value="space"><SpaceStudio /></TabsContent>
              <TabsContent value="plan"><PlanStudio onConsult={consult} /></TabsContent>
            </div>
          </Tabs>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" tabIndex={-1} aria-labelledby="faq-title" className="scroll-mt-20 py-20 outline-hidden">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
          <h2 id="faq-title" className="font-display text-4xl tracking-tight sm:text-5xl">{t("faq.title")}</h2>
          <Accordion key={content.faqs[0]?.q} type="single" collapsible defaultValue={content.faqs[0]?.id}>
            {content.faqs.map((f) => (
              <AccordionItem key={f.id} value={f.id}>
                <AccordionTrigger className="text-start text-base">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Admin-created pages */}
      {content.pages.filter((p) => p.visible).map((p) => (
        <section key={p.id} id={`page-${p.id}`} tabIndex={-1} aria-labelledby={`page-${p.id}-title`} className="scroll-mt-20 border-t py-20 outline-hidden">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 id={`page-${p.id}-title`} className="font-display text-4xl tracking-tight">{p.title}</h2>
            <p className="mt-6 text-lg whitespace-pre-line text-muted-foreground">{p.body}</p>
          </div>
        </section>
      ))}

      {/* Closing band */}
      <section aria-labelledby="cta-title" className="px-4 pb-20 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-teal-900 px-6 py-14 text-white sm:px-12">
          <svg viewBox="0 0 400 200" className="nk-float pointer-events-none absolute -end-10 -bottom-10 w-96 opacity-25" aria-hidden="true">
            <path d="M20 180 L200 20 L380 180 Z" fill="none" stroke="white" strokeWidth="2" />
            <path d="M110 180 V110 H290 V180" fill="none" stroke="white" strokeWidth="2" strokeDasharray="6 6" />
          </svg>
          <h2 id="cta-title" className="max-w-xl font-display text-4xl tracking-tight sm:text-5xl">{t("cta.title")}</h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" className="bg-white text-teal-950 hover:bg-white/90" onClick={() => openStudio("concept")}>
              {t("hero.start")} <ArrowRight className="size-4 rtl:-scale-x-100" />
            </Button>
            <Button size="lg" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={() => consult(t("topic.general"))}>
              <MessageSquare className="size-4" /> {t("cta.advisor")}
            </Button>
          </div>
        </div>
      </section>

      <ConsultDialog topic={consultTopic} onClose={() => setUi({ consultTopic: null })} />
    </div>
  );
}
