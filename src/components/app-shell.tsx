import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Languages, Menu, PencilRuler, UserRound, X } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { AdminSheet } from "@/components/nook/admin-sheet";
import { AccountDialog } from "@/components/nook/account-dialog";
import { useContent, useNook, useT } from "@/lib/nook-store";
import { scrollToId, useUi } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";
import { cloudEnabled, useAuth } from "@/lib/cloud";
import { useCloudSync } from "@/lib/cloud-sync";

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
      <path d="M4 15 16 5l12 10v12H4z" className="fill-primary" />
      <path d="M11 27v-8a5 5 0 0 1 10 0v8" fill="none" stroke="white" strokeWidth="2.4" />
      <circle cx="16" cy="13" r="1.6" fill="white" />
    </svg>
  );
}

export function AppShell() {
  const pages = useContent().pages;
  const lang = useNook((s) => s.lang);
  const update = useNook((s) => s.update);
  const t = useT();

  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang;
    el.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = lang === "ar" ? "اركيتكتلي — تشطيب شقتك خطوة بخطوة" : "Architectly — finish your apartment step by step";
  }, [lang]);
  const profile = useNook((s) => s.profile);
  const adminOpen = useUi((s) => s.adminOpen);
  const setUi = useUi((s) => s.set);
  const [menu, setMenu] = useState(false);
  useCloudSync();
  const cloudProfile = useAuth((s) => s.profile);
  const signedIn = useAuth((s) => !!s.session);
  const canEdit = !cloudEnabled || !!cloudProfile?.isAdmin;
  const accountName = cloudEnabled ? (signedIn ? cloudProfile?.name ?? "" : "") : profile?.name ?? "";

  const nav = [
    { id: "benefits", label: t("nav.benefits") },
    { id: "how", label: t("nav.how") },
    { id: "studio", label: t("nav.studio") },
    { id: "faq", label: t("nav.faq") },
    ...pages.filter((p) => p.visible).map((p) => ({ id: `page-${p.id}`, label: p.title || t("nav.page") })),
  ];
  const go = (id: string) => { setMenu(false); scrollToId(id); };

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#studio" onClick={(e) => { e.preventDefault(); go("studio"); }} className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:start-2">
        {t("nav.skip")}
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden" aria-label={t("nav.top")}>
            <Logo />
            <span className="font-display text-2xl tracking-tight">{t("brand")}</span>
          </button>
          <nav aria-label={t("nav.sections")} className="ms-6 hidden flex-1 items-center gap-1 lg:flex">
            {nav.map((n) => (
              <button key={n.id} type="button" onClick={() => go(n.id)} className="rounded-full px-3 py-1.5 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                {n.label}
              </button>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1 sm:gap-2">
            <Button
              variant="outline"
              size="sm"
              lang={lang === "ar" ? "en" : "ar"}
              aria-label={t("nav.langLabel")}
              onClick={() => update((d) => ({ ...d, lang: d.lang === "ar" ? "en" : "ar" }))}
            >
              <Languages className="size-4" aria-hidden="true" /> {t("nav.lang")}
            </Button>
            {canEdit && (
              <Button variant="ghost" size="sm" aria-label={t("nav.editor")} onClick={() => setUi({ adminOpen: true })}>
                <PencilRuler className="size-4" /> <span className="hidden sm:inline">{t("nav.editor")}</span>
              </Button>
            )}
            <Button size="sm" aria-label={accountName || (cloudEnabled && signedIn ? t("nav.profile") : cloudEnabled ? t("auth.signInTitle") : t("nav.save"))} onClick={() => setUi({ accountOpen: true })}>
              <UserRound className="size-4" /> <span className="hidden sm:inline">{accountName ? accountName.split(" ")[0] : cloudEnabled ? (signedIn ? t("nav.profile") : t("auth.signInTitle")) : t("nav.save")}</span>
            </Button>
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label={menu ? t("nav.closeMenu") : t("nav.openMenu")} aria-expanded={menu} aria-controls="mobile-nav" onClick={() => setMenu((m) => !m)}>
              {menu ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>
        </div>
        <nav id="mobile-nav" aria-label={t("nav.sections")} className={cn("border-t px-4 py-2 lg:hidden", !menu && "hidden")}>
          {nav.map((n) => (
            <button key={n.id} type="button" onClick={() => go(n.id)} className="block w-full rounded-md px-2 py-2 text-start text-sm hover:bg-muted">
              {n.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <AdminSheet open={adminOpen && canEdit} onOpenChange={(o) => setUi({ adminOpen: o })} />
      <AccountDialog />
      <Toaster />
    </div>
  );
}

export default AppShell;
