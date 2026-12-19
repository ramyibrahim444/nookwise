import { useState } from "react";
import { Bell, CheckCheck, Mail, MessageCircle, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CHANNELS, DEFAULT_PREFS, EVENT_GROUPS, type Account, type AppNotification, type ChannelStatus, type NotifyChannel, type NotifyPrefs } from "@/lib/market-data";
import { markRead, saveAccount, useMarket, useMe } from "@/lib/market-store";
import { deliveryMode } from "@/lib/notify-delivery";
import { pick, type Bi } from "@/lib/nook-catalog";
import { goAccountTab, useUi, type AccountTab } from "@/lib/nook-ui";
import { useLang } from "@/lib/nook-store";
import { useViewport } from "@/lib/viewport";
import { cn } from "@/lib/utils";

const T = {
  title: ["Notifications", "الإشعارات"], none: ["Nothing yet. Requests, offers, messages and updates appear here.", "لا يوجد شيء بعد. الطلبات والعروض والرسائل والتحديثات تظهر هنا."],
  all: ["Mark all as read", "تحديد الكل كمقروء"], open: ["Open", "فتح"], unread: ["{n} unread", "{n} غير مقروء"],
  email: ["Email", "البريد"], whatsapp: ["WhatsApp", "واتساب"], sms: ["SMS", "رسالة نصية"], app: ["In the app", "داخل التطبيق"],
  sent: ["sent", "أُرسل"], simulated: ["simulated", "محاكاة"], pending: ["sending", "جارٍ الإرسال"], failed: ["failed", "فشل"], off: ["off", "متوقف"],
  prefs: ["How should we tell you?", "كيف نبلغك؟"], prefsD: ["You always see notifications here in the app. Choose extra channels and which updates you want.", "ستجد الإشعارات دائمًا هنا داخل التطبيق. اختر قنوات إضافية ونوع التحديثات التي تريدها."],
  alerts: ["Alert me about new open requests that match my services and areas", "نبّهني بالطلبات المفتوحة الجديدة المطابقة لخدماتي ومناطقي"],
  simNote: ["This version records email, WhatsApp and SMS as simulated. The hosted version sends them once the messaging keys are set.", "هذه النسخة تسجل البريد وواتساب والرسائل كمحاكاة. النسخة المستضافة ترسلها بعد ضبط مفاتيح الرسائل."],
  saved: ["Saved", "تم الحفظ"],
} as const satisfies Record<string, Bi>;

const CHANNEL_ICON: Record<NotifyChannel, typeof Mail> = { email: Mail, whatsapp: MessageCircle, sms: Smartphone };

function useTx() {
  const lang = useLang();
  return { lang, tx: (k: keyof typeof T, n?: number) => pick(lang, T[k]).replace("{n}", String(n ?? "")) };
}

/** Header bell: unread count and the list. */
export function NotificationBell() {
  const { lang, tx } = useTx();
  const me = useMe();
  const vp = useViewport();
  const open = useUi((s) => s.bellOpen);
  const set = useUi((s) => s.set);
  const all = useMarket((s) => s.notifications);
  if (!me) return null;
  const mine = all.filter((n) => n.to === me.id);
  const unread = mine.filter((n) => !n.read).length;
  return (
    <>
      <Button size="icon" variant="ghost" className="relative" aria-label={`${tx("title")}${unread ? ` (${tx("unread", unread)})` : ""}`} onClick={() => set({ bellOpen: true })}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute -end-0.5 -top-0.5 grid min-w-4.5 place-items-center rounded-full bg-orange-600 px-1 text-[10px] font-semibold text-white tabular-nums" aria-hidden="true">{unread}</span>}
      </Button>
      <Sheet open={open} onOpenChange={(o) => set({ bellOpen: o })}>
        <SheetContent side={vp.size === "phone" ? "bottom" : "right"} className={cn("flex flex-col gap-0 p-0", vp.size === "phone" ? "max-h-[85dvh] rounded-t-2xl" : "w-full sm:max-w-md")}>
          <SheetHeader className="border-b p-4">
            <SheetTitle className="font-display text-xl">{tx("title")}</SheetTitle>
            <SheetDescription>{unread ? tx("unread", unread) : tx("none")}</SheetDescription>
            {unread > 0 && <Button size="sm" variant="outline" className="w-fit" onClick={() => markRead(mine.map((n) => n.id))}><CheckCheck className="size-4" /> {tx("all")}</Button>}
          </SheetHeader>
          <NotificationList items={mine} lang={lang} onOpen={(n) => { markRead([n.id]); set({ bellOpen: false }); goAccountTab(n.link.tab as AccountTab, n.link.requestId ?? null); }} />
        </SheetContent>
      </Sheet>
    </>
  );
}

/** A list of notifications with their delivery per channel. */
export function NotificationList({ items, lang, onOpen, showTo }: { items: AppNotification[]; lang: "en" | "ar"; onOpen?: (n: AppNotification) => void; showTo?: (id: string) => string }) {
  const tx = (k: keyof typeof T) => pick(lang, T[k]);
  if (!items.length) return <p className="p-4 text-sm text-muted-foreground">{tx("none")}</p>;
  return (
    <ul className="flex-1 divide-y overflow-y-auto">
      {items.slice(0, 200).map((n) => (
        <li key={n.id} className={cn("p-3", !n.read && "bg-primary/5")}>
          <button type="button" disabled={!onOpen} onClick={() => onOpen?.(n)} className="block w-full text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
            <span className="flex items-start gap-2">
              {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-600" aria-hidden="true" />}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{pick(lang, n.title)}</span>
                <span className="block text-sm text-muted-foreground">{pick(lang, n.body)}</span>
                {showTo && <span className="block text-xs text-muted-foreground">→ {showTo(n.to)}</span>}
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                  <span>{new Date(n.at).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                  {(Object.entries(n.channels) as [NotifyChannel, ChannelStatus][]).filter(([, st]) => st !== "off").map(([ch, st]) => {
                    const Icon = CHANNEL_ICON[ch];
                    return <span key={ch} className="inline-flex items-center gap-0.5"><Icon className="size-3" aria-hidden="true" /> {tx(ch)}: {tx(st)}</span>;
                  })}
                </span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Channel and event preferences for one account. */
export function NotificationPrefs({ value, isProvider, account, onChange }: { value?: NotifyPrefs; isProvider: boolean; account?: Account; onChange?: (p: NotifyPrefs) => void }) {
  const { tx, lang } = useTx();
  const channelsOn = useMarket((s) => s.settings.channels);
  const prefs = { ...DEFAULT_PREFS, ...(value ?? account?.notify ?? {}) };
  const [saved, setSaved] = useState(false);
  const set = (p: Partial<NotifyPrefs>) => {
    const next = { ...prefs, ...p };
    if (onChange) onChange(next);
    else if (account) { saveAccount(account.id, (a) => ({ ...a, notify: next })); setSaved(true); }
  };
  const chip = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
  return (
    <fieldset className="space-y-3 rounded-xl border p-3">
      <legend className="px-1 font-medium">{tx("prefs")}</legend>
      <p className="text-xs text-muted-foreground">{tx("prefsD")}</p>
      <div className="flex flex-wrap gap-1.5">
        <span className={cn(chip, "border-primary bg-primary/10 text-primary")}><Bell className="size-4" aria-hidden="true" /> {tx("app")}</span>
        {CHANNELS.filter((c) => channelsOn[c]).map((c) => {
          const Icon = CHANNEL_ICON[c];
          return (
            <button key={c} type="button" aria-pressed={prefs[c]} onClick={() => set({ [c]: !prefs[c] })} className={cn(chip, prefs[c] ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted")}>
              <Icon className="size-4" aria-hidden="true" /> {tx(c)}
            </button>
          );
        })}
      </div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {EVENT_GROUPS.map((g) => (
          <label key={g.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={prefs.events[g.id] !== false} onChange={(e) => set({ events: { ...prefs.events, [g.id]: e.target.checked } })} />
            {pick(lang, g.label)}
          </label>
        ))}
      </div>
      {isProvider && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={prefs.requestAlerts} onChange={(e) => set({ requestAlerts: e.target.checked })} />
          {tx("alerts")}
        </label>
      )}
      {deliveryMode === "simulated" && <p className="text-xs text-muted-foreground">{tx("simNote")}</p>}
      {saved && <p role="status" className="text-xs text-teal-700 dark:text-teal-300">{tx("saved")}</p>}
    </fieldset>
  );
}
