import { useId } from "react";
import { ArrowRight, Box, Camera, ClipboardList, Download, Footprints, MessageSquare, Sparkles, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONCEPTS } from "@/lib/nook-data";
import { conceptText } from "@/lib/nook-i18n";
import { PLAN } from "@/lib/nook-plan";
import { pick } from "@/lib/nook-catalog";
import { providersFor, sectionLabel } from "@/lib/nook-brands";
import { useLang, useNook } from "@/lib/nook-store";
import { scrollToId, useUi, type StudioTab } from "@/lib/nook-ui";

type Bi = readonly [string, string];

const TX = {
  showTitle: ["Everything a finishing project needs, in one place", "كل ما يحتاجه مشروع التشطيب في مكان واحد"],
  showSub: ["From the first sketch to the last socket cover — design, see, plan, buy and ask, without leaving the page.", "من أول فكرة إلى آخر غطاء بريزة — صمّم وشاهد وخطط واشترِ واسأل، دون مغادرة الصفحة."],
  galleryTitle: ["Pick a style to start from", "اختر طرازًا تبدأ منه"],
  gallerySub: ["Every style recolours your 3D rooms, walk-through and shopping list instantly. You can fine-tune everything later.", "كل طراز يعيد تلوين غرفك ثلاثية الأبعاد والجولة وقائمة المشتريات فورًا. ويمكنك ضبط كل شيء لاحقًا."],
  use: ["Use this style", "استخدم هذا الطراز"],
  inUse: ["In use", "مستخدم"],
  stages: ["15 finishing stages, in the order the trades work", "١٥ مرحلة تشطيب بترتيب عمل الصنايعية"],
} as const;

const TILES: { icon: LucideIcon; title: Bi; body: Bi; tab: StudioTab | "consult"; tone: string; span?: string }[] = [
  { icon: Footprints, title: ["Walk through your future home", "تجوّل في بيتك قبل تشطيبه"], body: ["Connect rooms on a plan, then walk from the reception to the kitchen in first person — or record the tour as a video.", "اربط الغرف على المخطط، ثم امشِ من الريسبشن إلى المطبخ بمنظور الشخص الأول — أو سجّل الجولة كفيديو."], tab: "space", tone: "from-teal-900 to-teal-700 text-white", span: "md:col-span-2 md:row-span-2" },
  { icon: Camera, title: ["Your furniture, from a photo", "أثاثك من صورة"], body: ["Snap the sofa you love, type its size, and it appears in the room at real scale.", "صوّر الكنبة التي تحبها، اكتب مقاسها، وستظهر في الغرفة بمقاسها الحقيقي."], tab: "space", tone: "from-amber-100 to-orange-100 text-orange-950" },
  { icon: Sparkles, title: ["AI in every window", "ذكاء اصطناعي في كل نافذة"], body: ["Ask about the room, step or palette you're looking at — and apply its answer with one tap.", "اسأل عن الغرفة أو الخطوة أو الألوان التي أمامك — وطبّق الإجابة بنقرة."], tab: "concept", tone: "from-violet-100 to-fuchsia-100 text-violet-950" },
  { icon: Box, title: ["Realistic 3D rooms", "غرف ثلاثية الأبعاد واقعية"], body: ["Textured floors, real windows and doors, soft shadows and furniture you drag, turn and resize on screen.", "أرضيات بخامات حقيقية، شبابيك وأبواب، ظلال ناعمة، وأثاث تسحبه وتديره على الشاشة."], tab: "space", tone: "from-stone-100 to-stone-200 text-stone-900" },
  { icon: ClipboardList, title: ["Materials that match your choices", "خامات تطابق اختياراتك"], body: ["A short questionnaire first, then quantities per step from your real room sizes.", "استبيان قصير أولًا، ثم كميات لكل مرحلة من مقاسات غرفك الحقيقية."], tab: "plan", tone: "from-emerald-100 to-lime-100 text-emerald-950" },
  { icon: Download, title: ["PDF & Excel in one click", "PDF وExcel بنقرة"], body: ["Take the plan to the shop or the finishing office.", "خذ الخطة إلى المحل أو مكتب التشطيب."], tab: "plan", tone: "from-sky-100 to-cyan-100 text-sky-950" },
  { icon: MessageSquare, title: ["Ask a finishing expert", "اسأل خبير تشطيب"], body: ["Request a call back on any step — leave your email and phone.", "اطلب مكالمة لأي مرحلة — اترك بريدك ورقمك."], tab: "consult", tone: "from-rose-100 to-orange-100 text-rose-950" },
];

/** Bento grid of capabilities; each tile opens the right studio window. */
export function Showcase({ onConsult }: { onConsult: () => void }) {
  const lang = useLang();
  const setUi = useUi((s) => s.set);
  const open = (tab: StudioTab | "consult") => {
    if (tab === "consult") { onConsult(); return; }
    setUi({ studioTab: tab });
    scrollToId("studio");
  };
  return (
    <section aria-labelledby="show-title" className="relative py-20">
      <div className="nk-mashrabiya pointer-events-none absolute inset-y-0 end-0 w-1/3 opacity-60 [mask-image:linear-gradient(to_left,black,transparent)] rtl:[mask-image:linear-gradient(to_right,black,transparent)]" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="show-title" className="max-w-3xl font-display text-4xl tracking-tight text-balance sm:text-5xl">{pick(lang, TX.showTitle)}</h2>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{pick(lang, TX.showSub)}</p>
        <ul className="mt-12 grid auto-rows-[minmax(11rem,auto)] gap-4 md:grid-cols-4">
          {TILES.map((tile, i) => {
            const Icon = tile.icon;
            const big = !!tile.span;
            return (
              <li key={i} className={tile.span}>
                <button
                  type="button"
                  onClick={() => open(tile.tab)}
                  className={`nk-tile group relative flex h-full w-full flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-6 text-start shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden ${tile.tone}`}
                >
                  <span className="inline-grid size-11 place-items-center rounded-2xl bg-white/25 ring-1 ring-current/15 backdrop-blur-sm"><Icon className="size-5" aria-hidden="true" /></span>
                  <span className={`mt-4 font-display ${big ? "text-3xl sm:text-4xl" : "text-xl"}`}>{pick(lang, tile.title)}</span>
                  <span className={`mt-2 opacity-80 ${big ? "max-w-md text-base" : "text-sm"}`}>{pick(lang, tile.body)}</span>
                  {big && <WalkArt />}
                  <ArrowRight className="mt-auto size-5 translate-y-2 self-end opacity-0 transition-all group-hover:translate-y-0 group-hover:opacity-100 rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Line drawing of a plan with a dotted walking path. */
function WalkArt() {
  return (
    <svg viewBox="0 0 320 150" className="mt-6 w-full max-w-md" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="2">
        <rect x="6" y="6" width="150" height="90" rx="3" />
        <rect x="156" y="6" width="90" height="90" rx="3" />
        <rect x="246" y="6" width="68" height="60" rx="3" />
        <rect x="6" y="96" width="110" height="48" rx="3" />
      </g>
      <g stroke="#fdba74" strokeWidth="5"><path d="M156 40v26M246 24v24M40 96h30" /></g>
      <path className="nk-draw" d="M70 60 C110 60 130 52 156 52 S220 50 246 36 S290 30 285 40" fill="none" stroke="#fdba74" strokeWidth="2.5" strokeDasharray="4 6" />
      <circle cx="70" cy="60" r="6" fill="#fdba74" />
    </svg>
  );
}

/** Style cards that apply a concept to the whole project. */
export function StyleGallery() {
  const lang = useLang();
  const conceptId = useNook((s) => s.conceptId);
  const update = useNook((s) => s.update);
  const setUi = useUi((s) => s.set);
  const apply = (id: string) => {
    const c = CONCEPTS.find((x) => x.id === id);
    if (!c) return;
    update((d) => ({ ...d, conceptId: c.id, wall: c.wall, floor: c.floor, accent: c.accent }));
    setUi({ studioTab: "concept" });
    scrollToId("studio");
  };
  return (
    <section aria-labelledby="gallery-title" className="border-y bg-[linear-gradient(180deg,var(--muted),transparent)] py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="gallery-title" className="font-display text-4xl tracking-tight sm:text-5xl">{pick(lang, TX.galleryTitle)}</h2>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{pick(lang, TX.gallerySub)}</p>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CONCEPTS.map((c) => {
            const txt = conceptText(c, lang);
            const on = c.id === conceptId;
            return (
              <li key={c.id} className="group overflow-hidden rounded-3xl border bg-card shadow-sm transition-shadow hover:shadow-xl">
                <RoomVignette wall={c.wall} floor={c.floor} accent={c.accent} />
                <div className="space-y-2 p-5">
                  <h3 className="font-display text-2xl">{txt.name}</h3>
                  <p className="text-sm text-muted-foreground">{txt.mood}</p>
                  <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
                    {[c.wall, c.floor, c.accent].map((col) => <span key={col} className="size-5 rounded-full ring-1 ring-black/10" style={{ background: col }} />)}
                  </div>
                  <Button className="mt-2 w-full" variant={on ? "secondary" : "default"} aria-pressed={on} onClick={() => apply(c.id)}>
                    {on ? pick(lang, TX.inUse) : pick(lang, TX.use)}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** A small finished-room illustration in a concept's colours. */
function RoomVignette({ wall, floor, accent }: { wall: string; floor: string; accent: string }) {
  const gid = `vg-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 300 190" className="block w-full transition-transform duration-500 group-hover:scale-[1.04]" aria-hidden="true">
      <rect width="300" height="190" fill={wall} />
      <rect x="0" y="0" width="300" height="190" fill={`url(#${gid})`} />
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#000" stopOpacity=".08" /></linearGradient>
      </defs>
      {/* arched window */}
      <path d="M196 120 V58 a30 30 0 0 1 60 0 V120 Z" fill="#e8f3f6" stroke="#fff" strokeWidth="4" />
      <path d="M226 28 V120 M196 80 H256" stroke="#fff" strokeWidth="3" />
      {/* floor */}
      <path d="M0 140 H300 V190 H0 Z" fill={floor} />
      <path d="M0 152 H300 M0 168 H300 M60 140 V152 M150 152 V168 M220 140 V152 M90 168 V190 M250 168 V190" stroke="#000" strokeOpacity=".08" />
      {/* rug + sofa + art + lamp + plant */}
      <ellipse cx="110" cy="164" rx="80" ry="12" fill="#fff" fillOpacity=".45" />
      <rect x="40" y="112" width="140" height="32" rx="10" fill={accent} />
      <rect x="48" y="98" width="124" height="26" rx="10" fill={accent} style={{ filter: "brightness(1.12)" }} />
      <rect x="60" y="104" width="26" height="18" rx="5" fill="#fff" fillOpacity=".55" />
      <rect x="40" y="144" width="6" height="8" fill="#3a2a1f" /><rect x="174" y="144" width="6" height="8" fill="#3a2a1f" />
      <rect x="78" y="44" width="64" height="40" rx="2" fill="#fff" stroke="#3a2a1f" strokeOpacity=".5" strokeWidth="3" />
      <path d="M84 78 Q100 54 112 70 T136 60" stroke={accent} strokeWidth="4" fill="none" />
      <path d="M272 70 v62" stroke="#3a2a1f" strokeWidth="2" /><path d="M258 70 h28 l-6 -16 h-16 Z" fill="#fff7e6" stroke="#3a2a1f" strokeOpacity=".4" />
      <rect x="12" y="122" width="18" height="22" rx="3" fill="#b78a63" />
      <circle cx="21" cy="112" r="12" fill="#5f8a52" /><circle cx="14" cy="102" r="8" fill="#6f9a60" /><circle cx="28" cy="100" r="7" fill="#4e7a45" />
    </svg>
  );
}

/** Slowly scrolling ribbon of the finishing stages. */
export function StageRibbon() {
  const lang = useLang();
  const names = PLAN.map((s, i) => `${i + 1}. ${pick(lang, s.title)}`);
  return (
    <section aria-label={pick(lang, TX.stages)} className="overflow-hidden border-y bg-foreground py-4 text-background">
      <div className="nk-marquee flex w-max gap-10 whitespace-nowrap text-sm font-medium tracking-wide">
        {[...names, ...names].map((n, i) => (
          <span key={i} className="inline-flex items-center gap-10" aria-hidden={i >= names.length}>
            {n}<span className="size-1.5 rounded-full bg-orange-400" aria-hidden="true" />
          </span>
        ))}
      </div>
    </section>
  );
}

const BRAND_TX = {
  kicker: ["Local brands, built in", "ماركات محلية جاهزة"],
  title: ["Pick real finishes from Egyptian providers", "اختر تشطيبات حقيقية من موردين مصريين"],
  body: ["Paint shades from Jotun, GLC, SCIB and Sipes; ceramic and porcelain from Cleopatra, Royal, Gemma and Prima; furniture, carpets, sanitaryware and appliances — grouped by section, shown in 3D and added to your shopping list.", "ألوان دهانات من جوتن وGLC وسكيب وسايبس؛ سيراميك وبورسلين من كليوباترا ورويال وجيما وبريما؛ أثاث وسجاد وأدوات صحية وأجهزة — مقسمة حسب القسم، تظهر في العرض ثلاثي الأبعاد وتُضاف لقائمة مشترياتك."],
  cta: ["Choose finishes", "اختر التشطيبات"],
} as const;

/** Strip of local providers, grouped by section; opens the Rooms window. */
export function BrandStrip() {
  const lang = useLang();
  const set = useUi((s) => s.set);
  const tx = (k: keyof typeof BRAND_TX) => pick(lang, BRAND_TX[k]);
  const sections = (["paint", "floor", "furniture", "sanitary", "appliance", "carpet"] as const).map((sec) => ({ sec, list: providersFor(sec) }));
  return (
    <section aria-labelledby="brands-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="grid gap-8 rounded-3xl border bg-card p-6 shadow-sm sm:p-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="text-sm font-medium tracking-wide text-primary uppercase">{tx("kicker")}</p>
          <h2 id="brands-title" className="mt-2 font-display text-3xl text-balance sm:text-4xl">{tx("title")}</h2>
          <p className="mt-3 text-muted-foreground">{tx("body")}</p>
          <Button className="mt-6" onClick={() => { set({ studioTab: "space" }); scrollToId("studio"); }}>{tx("cta")} <ArrowRight className="size-4 rtl:rotate-180" /></Button>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          {sections.map(({ sec, list }) => (
            <div key={sec} className="rounded-2xl border bg-background p-4">
              <dt className="text-xs font-medium text-muted-foreground">{pick(lang, sectionLabel[sec])}</dt>
              <dd className="mt-2 flex flex-wrap gap-1.5">
                {list.map((p) => <span key={p.id} className="rounded-full bg-muted px-2.5 py-1 text-xs">{pick(lang, p.name)}</span>)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
