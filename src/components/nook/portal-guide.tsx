import { BadgeCheck, Bell, Box, Briefcase, ClipboardList, Compass, FileText, Footprints, Hammer, Layers, MessageSquare, Palette, Search, ShieldCheck, Sparkles, Star, Store, UserPlus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pick, type Bi } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { findPros, goAccountTab, goView, postRequest } from "@/lib/nook-ui";

type Step = { icon: LucideIcon; title: Bi; body: Bi };

const OWNER: Step[] = [
  { icon: Compass, title: ["Pick your starting point", "اختر نقطة البداية"], body: ["Apartment, penthouse, villa, twin, town house or iVilla — the usual rooms and floors appear, ready to adjust.", "شقة أو بنتهاوس أو فيلا أو توين أو تاون هاوس أو آي فيلا — تظهر الغرف والأدوار المعتادة جاهزة للتعديل."] },
  { icon: Palette, title: ["Design every room", "صمّم كل غرفة"], body: ["Choose furniture, appliances, tiles and paint from local merchants, set types and sizes, and save several options per room.", "اختر الأثاث والأجهزة والسيراميك والدهانات من متاجر محلية، وحدد الأنواع والمقاسات، واحفظ أكثر من خيار لكل غرفة."] },
  { icon: Footprints, title: ["Walk through it", "تجوّل فيها"], body: ["See your choices in 3D, walk between rooms and floors, and record a video of the tour.", "شاهد اختياراتك ثلاثية الأبعاد، وتنقل بين الغرف والأدوار، وسجّل فيديو للجولة."] },
  { icon: ClipboardList, title: ["Follow the plan", "اتبع الخطة"], body: ["Fifteen finishing steps with materials sized to your rooms and choices, budget, and PDF or Excel export.", "خمس عشرة خطوة تشطيب بخامات محسوبة على غرفك واختياراتك، وميزانية، وتصدير PDF أو Excel."] },
  { icon: Briefcase, title: ["Hire through the portal", "تعاقد عبر المنصة"], body: ["Request quotes or post an open request, compare itemised offers, message providers, hire and rate — all tracked in your account.", "اطلب عروض أسعار أو انشر طلبًا مفتوحًا، قارن العروض المفصلة، راسل مقدمي الخدمة، تعاقد وقيّم — وكل شيء مسجل في حسابك."] },
];
const PRO: Step[] = [
  { icon: UserPlus, title: ["Create your provider account", "أنشئ حساب مقدم الخدمة"], body: ["Pick your core service (worker, engineer, design & consultancy office, finishing office or shop), what you bundle, areas and prices.", "اختر خدمتك الأساسية (فني، مهندس، مكتب تصميم واستشارات، مكتب تشطيب أو متجر)، وما تقدمه معها، ومناطقك وأسعارك."] },
  { icon: BadgeCheck, title: ["Show your work", "اعرض أعمالك"], body: ["Add a gallery of delivered projects, bundles and your calendar so homeowners can book free slots.", "أضف معرض أعمال منفذة وباقات وتقويمك ليحجز أصحاب الوحدات المواعيد المتاحة."] },
  { icon: Bell, title: ["Get matching requests", "استقبل الطلبات المطابقة"], body: ["You're alerted (in the app, and by email, WhatsApp or SMS if you choose) when a request matches your services and areas.", "يصلك تنبيه (داخل التطبيق، وبالبريد أو واتساب أو رسالة إن اخترت) عند وجود طلب يطابق خدماتك ومناطقك."] },
  { icon: FileText, title: ["Quote and visit", "قدّم عرضك وعاين"], body: ["Send itemised quotations with VAT, milestones and warranty; confirm or propose site-visit times.", "أرسل عروض أسعار مفصلة بالضريبة والدفعات والضمان؛ أكّد مواعيد المعاينة أو اقترح غيرها."] },
  { icon: Star, title: ["Deliver and earn ratings", "نفّذ واكسب التقييمات"], body: ["Track the job, message the homeowner on the portal and rate each other when it's done.", "تابع العمل، وراسل صاحب الوحدة على المنصة، وقيّما بعضكما عند الانتهاء."] },
];
const MORE: Step[] = [
  { icon: Store, title: ["Merchant catalogue", "كتالوج المتاجر"], body: ["Hundreds of products from local merchants by section, with pictures, colours, sizes and guide prices. Picking one updates the room, walk-through and video.", "مئات المنتجات من متاجر محلية حسب القسم بالصور والألوان والمقاسات والأسعار التقديرية. اختيارك يحدّث الغرفة والجولة والفيديو."] },
  { icon: Layers, title: ["Options and views", "الخيارات والعروض"], body: ["Save options per room (A, B, C…) and whole-home views that pick one option per room. Reset any part at any time.", "احفظ خيارات لكل غرفة (أ، ب، ج…) وعروضًا للوحدة كاملة تختار خيارًا لكل غرفة. أعد ضبط أي جزء في أي وقت."] },
  { icon: MessageSquare, title: ["Portal-only contact", "التواصل عبر المنصة فقط"], body: ["Phone numbers aren't shared: requests, quotes, visits and messages stay on Architectly so both sides have a record.", "لا تتم مشاركة أرقام الهواتف: الطلبات والعروض والمعاينات والرسائل تبقى على اركيتكتلي ليكون لدى الطرفين سجل."] },
  { icon: Sparkles, title: ["AI in every window", "الذكاء الاصطناعي في كل نافذة"], body: ["Ask about the screen you're on: design ideas, room layouts, measurements from photos, plan steps or offers.", "اسأل عن الشاشة التي أمامك: أفكار تصميم، توزيع غرف، مقاسات من الصور، خطوات الخطة أو العروض."] },
  { icon: ShieldCheck, title: ["Verified providers and ratings", "مقدمو خدمة موثقون وتقييمات"], body: ["Admins verify providers; ratings go both ways and only after real jobs.", "الإدارة توثق مقدمي الخدمة؛ والتقييم متبادل وبعد أعمال حقيقية فقط."] },
  { icon: Search, title: ["Find by date", "ابحث بالتاريخ"], body: ["Filter providers by rating, area, price and the day you need them, or post an open request and let offers come to you.", "صفِّ مقدمي الخدمة بالتقييم والمنطقة والسعر واليوم المطلوب، أو انشر طلبًا مفتوحًا لتصلك العروض."] },
];

function StepList({ steps, lang }: { steps: Step[]; lang: "en" | "ar" }) {
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><s.icon className="size-4.5" aria-hidden="true" /></span>
          <span>
            <span className="block font-medium">{i + 1}. {pick(lang, s.title)}</span>
            <span className="block text-sm text-muted-foreground">{pick(lang, s.body)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Landing section: how the portal works for homeowners and providers. */
export function HowPortal() {
  const lang = useLang();
  return (
    <section id="how-portal" aria-labelledby="hp-title" className="scroll-mt-20 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">{pick(lang, ["How Architectly works", "كيف تعمل اركيتكتلي"])}</p>
        <h2 id="hp-title" className="mt-1 max-w-3xl font-display text-3xl tracking-tight sm:text-5xl">{pick(lang, ["One place for homeowners and the people who finish homes", "مكان واحد لأصحاب الوحدات ومن ينفذون التشطيب"])}</h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-card p-5">
            <h3 className="mb-4 flex items-center gap-2 font-display text-2xl"><Compass className="size-5 text-primary" aria-hidden="true" /> {pick(lang, ["For homeowners", "لأصحاب الوحدات"])}</h3>
            <StepList steps={OWNER} lang={lang} />
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => goView("rooms")}><Box className="size-4" /> {pick(lang, ["Start designing", "ابدأ التصميم"])}</Button>
              <Button variant="outline" onClick={() => postRequest({})}><Briefcase className="size-4" /> {pick(lang, ["Post a request", "انشر طلبًا"])}</Button>
            </div>
          </div>
          <div className="rounded-2xl border bg-card p-5">
            <h3 className="mb-4 flex items-center gap-2 font-display text-2xl"><Hammer className="size-5 text-primary" aria-hidden="true" /> {pick(lang, ["For providers", "لمقدمي الخدمة"])}</h3>
            <StepList steps={PRO} lang={lang} />
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => goAccountTab("overview")}><UserPlus className="size-4" /> {pick(lang, ["Join as a provider", "انضم كمقدم خدمة"])}</Button>
              <Button variant="outline" onClick={() => findPros({})}><Search className="size-4" /> {pick(lang, ["See providers", "شاهد مقدمي الخدمة"])}</Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Full guide for the Help tab. */
export function PortalGuide() {
  const lang = useLang();
  return (
    <section aria-labelledby="guide-title" className="space-y-6">
      <div>
        <h2 id="guide-title" className="font-display text-3xl">{pick(lang, ["Guide: using Architectly", "الدليل: استخدام اركيتكتلي"])}</h2>
        <p className="mt-1 max-w-3xl text-muted-foreground">{pick(lang, ["You can design, plan and browse without an account. You need a free account to save across devices, request quotes, book visits and message providers.", "يمكنك التصميم والتخطيط والتصفح بدون حساب. تحتاج حسابًا مجانيًا للحفظ عبر الأجهزة وطلب العروض وحجز المعاينات ومراسلة مقدمي الخدمة."])}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border p-5"><h3 className="mb-4 font-display text-xl">{pick(lang, ["Homeowners", "أصحاب الوحدات"])}</h3><StepList steps={OWNER} lang={lang} /></div>
        <div className="rounded-2xl border p-5"><h3 className="mb-4 font-display text-xl">{pick(lang, ["Providers", "مقدمو الخدمة"])}</h3><StepList steps={PRO} lang={lang} /></div>
      </div>
      <div className="rounded-2xl border p-5">
        <h3 className="mb-4 font-display text-xl">{pick(lang, ["Good to know", "معلومات مفيدة"])}</h3>
        <div className="grid gap-4 md:grid-cols-2"><StepList steps={MORE.slice(0, 3)} lang={lang} /><StepList steps={MORE.slice(3)} lang={lang} /></div>
      </div>
    </section>
  );
}
