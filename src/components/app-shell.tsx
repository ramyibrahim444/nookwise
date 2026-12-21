import { useEffect, useMemo, useState } from "react";
import { Outlet } from "react-router-dom";
import { Box, Briefcase, CircleHelp, ClipboardList, Ellipsis, FileText, Home, Languages, Palette, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { saveAccount, stopSimulation, useMarket, useMe } from "@/lib/market-store";
import { NotificationBell } from "@/components/nook/notifications";
import { attentionFor } from "@/lib/market-attention";
import { busyFromJobs } from "@/lib/market-schedule";
import { pick } from "@/lib/nook-catalog";
import { useContent, useNook, useT } from "@/lib/nook-store";
import { goView, useUi, type View } from "@/lib/nook-ui";
import { useShellAuth } from "@/lib/shell-auth";
import { startViewport, useViewport } from "@/lib/viewport";
import { cn } from "@/lib/utils";
import { relabelRooms } from "@/lib/room-names";

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
      <path d="M4 15 16 5l12 10v12H4z" className="fill-primary" />
      <path d="M11 27v-8a5 5 0 0 1 10 0v8" fill="none" stroke="white" strokeWidth="2.4" />
      <circle cx="16" cy="13" r="1.6" fill="white" />
    </svg>
  );
}

interface Tab { id: View; label: [string, string]; short: [string, string]; icon: LucideIcon }
const TABS: Tab[] = [
  { id: "home", label: ["Home", "الرئيسية"], short: ["Home", "الرئيسية"], icon: Home },
  { id: "design", label: ["Start & floor plan", "البداية والمسقط"], short: ["Plan", "المسقط"], icon: Palette },
  { id: "rooms", label: ["3D & interior design", "ثلاثي الأبعاد والتصميم الداخلي"], short: ["Design", "التصميم"], icon: Box },
  { id: "plan", label: ["Estimate & steps", "المقايسة والخطوات"], short: ["Estimate", "المقايسة"], icon: ClipboardList },
  { id: "services", label: ["Services", "الخدمات"], short: ["Services", "الخدمات"], icon: Briefcase },
];

export function AppShell() {
  const pages = useContent().pages;
  const lang = useNook((s) => s.lang);
  const update = useNook((s) => s.update);
  const nookProfile = useNook((s) => s.profile);
  const t = useT();
  const { canEdit } = useShellAuth();
  const view = useUi((s) => s.view);
  const vp = useViewport();
  const me = useMe();
  const jobs = useMarket((s) => s.jobs);
  const ratings = useMarket((s) => s.ratings);
  const requests = useMarket((s) => s.requests);
  const offers = useMarket((s) => s.offers);
  const accounts = useMarket((s) => s.accounts);
  const services = useMarket((s) => s.services);
  const counts = useMarket((s) => s.counts);
  const simulating = useMarket((s) => s.simulating);
  const navHidden = useMarket((s) => s.settings.navHidden);
  const [more, setMore] = useState(false);
  const tabs = TABS.filter((x) => !navHidden.includes(x.id));

  useEffect(() => { startViewport(); }, []);
  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang;
    el.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = lang === "ar" ? "اركيتكتلي — تشطيب شقتك خطوة بخطوة" : "Architectly — finish your apartment step by step";
  }, [lang]);
  // Keep the planner's contact details in step with the signed-in account.
  useEffect(() => {
    if (me && (nookProfile?.name !== me.name || nookProfile?.email !== me.email)) update((d) => ({ ...d, profile: { name: me.name, email: me.email } }));
  }, [me, nookProfile, update]);

  // Things waiting for this account (requests, visits, offers, quotes, ratings).
  const pending = useMemo(() => (me ? attentionFor(me, { accounts, jobs, ratings, requests, offers, services }, counts).filter((a) => a.tone === "action").length : 0), [me, accounts, jobs, ratings, requests, offers, services, counts]);
  // Providers publish their busy days and visit times (no customer details) so others see true availability.
  useEffect(() => {
    if (!me?.provider) return;
    const busy = busyFromJobs(me, jobs);
    if (JSON.stringify(busy) !== JSON.stringify(me.provider.busy ?? [])) saveAccount(me.id, (a) => (a.provider ? { ...a, provider: { ...a.provider, busy } } : a));
  }, [me, jobs]);

  const extra: Tab[] = [
    { id: "help", label: ["Help & FAQ", "المساعدة والأسئلة"], short: ["Help", "مساعدة"], icon: CircleHelp },
    ...pages.filter((p) => p.visible).map((p) => ({ id: `page:${p.id}` as View, label: [p.title || t("nav.page"), p.title || t("nav.page")] as [string, string], short: [p.title, p.title] as [string, string], icon: FileText })),
  ];
  const isDesktop = vp.size === "desktop";
  const accountLabel = me ? (me.provider?.business || me.name).split(" ")[0] : pick(lang, ["Sign in", "دخول"]);
  const go = (v: View) => { setMore(false); goView(v); };
  const moreActive = !tabs.some((x) => x.id === view);
  const moreItems: Tab[] = [
    ...extra,
    { id: "account", label: ["Account", "الحساب"], short: ["", ""], icon: UserRound },
    ...(canEdit ? [{ id: "admin" as View, label: ["Admin", "الإدارة"] as [string, string], short: ["", ""] as [string, string], icon: ShieldCheck }] : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#view-top" onClick={(e) => { e.preventDefault(); document.getElementById("view-top")?.focus(); }} className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:start-2">
        {t("nav.skip")}
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className={cn("mx-auto flex max-w-7xl items-center gap-3 px-4 sm:px-6", vp.compact ? "h-12" : "h-16")}>
          <button type="button" onClick={() => go("home")} className="flex shrink-0 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" aria-label={t("nav.top")}>
            <Logo />
            <span className={cn("font-display tracking-tight", vp.size === "phone" ? "text-xl" : "text-2xl")}>{t("brand")}</span>
          </button>
          {isDesktop && (
            <nav aria-label={t("nav.sections")} className="ms-4 flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
              {[...tabs, ...extra].map((n) => (
                <button key={n.id} type="button" onClick={() => go(n.id)} aria-current={view === n.id ? "page" : undefined}
                  className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", view === n.id ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                  <n.icon className="size-4" aria-hidden="true" /> {pick(lang, n.label)}
                </button>
              ))}
            </nav>
          )}
          <div className="ms-auto flex items-center gap-1 sm:gap-2">
            <Button variant="outline" size="sm" lang={lang === "ar" ? "en" : "ar"} aria-label={t("nav.langLabel")} onClick={() => update((d) => { const next = d.lang === "ar" ? "en" : "ar"; return { ...d, lang: next, rooms: relabelRooms(d.rooms, d.lang, next) }; })}>
              <Languages className="size-4" aria-hidden="true" /> <span className={cn(vp.compact && "sr-only")}>{t("nav.lang")}</span>
            </Button>
            {canEdit && isDesktop && (
              <Button variant={view === "admin" ? "secondary" : "ghost"} size="sm" aria-current={view === "admin" ? "page" : undefined} onClick={() => go("admin")}>
                <ShieldCheck className="size-4" /> {pick(lang, ["Admin", "الإدارة"])}
              </Button>
            )}
            <NotificationBell />
            <Button size="sm" variant={view === "account" ? "secondary" : "default"} className="relative" aria-current={view === "account" ? "page" : undefined}
              aria-label={`${pick(lang, ["Account", "الحساب"])}: ${accountLabel}${pending ? ` (${pending})` : ""}`} onClick={() => go("account")}>
              <UserRound className="size-4" /> <span className="hidden max-w-28 truncate sm:inline">{accountLabel}</span>
              {pending > 0 && <span className="absolute -end-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-orange-600 px-1 text-[11px] font-semibold text-white tabular-nums" aria-hidden="true">{pending}</span>}
            </Button>
          </div>
        </div>
      </header>

      {simulating !== null && me && (
        <div role="status" className="sticky top-[calc(var(--hdr,4rem))] z-30 flex flex-wrap items-center justify-center gap-2 bg-amber-400 px-4 py-1.5 text-center text-sm text-amber-950">
          {pick(lang, ["Viewing as {n} (test account). Email, WhatsApp and SMS are not sent while you test.", "تعرض المنصة كـ {n} (حساب تجريبي). لا يُرسل بريد أو واتساب أو رسائل أثناء الاختبار."]).replace("{n}", me.provider?.business || me.name)}
          <Button size="sm" variant="outline" className="h-7 border-amber-900/30 bg-amber-50/70 text-amber-950" onClick={() => { stopSimulation(); goView("admin"); }}>{pick(lang, ["Back to admin", "رجوع للإدارة"])}</Button>
        </div>
      )}
      <main className="flex flex-1 flex-col pb-[var(--nav-h,0px)]">
        <Outlet />
      </main>

      {!isDesktop && (
        <nav aria-label={t("nav.sections")} className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <ul className={cn("mx-auto grid max-w-2xl", vp.compact ? "h-12" : "h-16")} style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
            {tabs.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => go(n.id)} aria-current={view === n.id ? "page" : undefined}
                  className={cn("flex size-full flex-col items-center justify-center gap-0.5 text-[11px] transition-colors focus-visible:bg-muted focus-visible:outline-hidden", view === n.id ? "text-primary" : "text-muted-foreground")}>
                  <span className={cn("grid place-items-center rounded-full px-3 py-0.5 transition-colors", view === n.id && "bg-primary/10")}><n.icon className="size-5" aria-hidden="true" /></span>
                  <span className={cn("max-w-full truncate px-0.5", vp.compact && "sr-only")}>{pick(lang, n.short)}</span>
                </button>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more}
                className={cn("flex size-full flex-col items-center justify-center gap-0.5 text-[11px] focus-visible:bg-muted focus-visible:outline-hidden", moreActive ? "text-primary" : "text-muted-foreground")}>
                <span className={cn("grid place-items-center rounded-full px-3 py-0.5", moreActive && "bg-primary/10")}><Ellipsis className="size-5" aria-hidden="true" /></span>
                <span className={cn(vp.compact && "sr-only")}>{pick(lang, ["More", "المزيد"])}</span>
              </button>
            </li>
          </ul>
        </nav>
      )}

      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <SheetHeader>
            <SheetTitle>{pick(lang, ["More", "المزيد"])}</SheetTitle>
            <SheetDescription className="sr-only">{t("nav.sections")}</SheetDescription>
          </SheetHeader>
          <ul className="grid grid-cols-2 gap-2 px-4 sm:grid-cols-3">
            {moreItems.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => go(n.id)} aria-current={view === n.id ? "page" : undefined}
                  className={cn("flex w-full items-center gap-2 rounded-xl border p-3 text-start text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", view === n.id ? "border-primary bg-primary/5" : "hover:bg-muted")}>
                  <n.icon className="size-5 shrink-0 text-primary" aria-hidden="true" /> {pick(lang, n.label)}
                </button>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
      <Toaster position={isDesktop ? "bottom-right" : "top-center"} />
    </div>
  );
}

export default AppShell;
