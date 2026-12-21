import { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, Loader2, Plus, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FeedStatusChip } from "@/components/nook/catalog-sheet";
import { pick, type Bi } from "@/lib/nook-catalog";
import { PROVIDERS, sectionLabel, type Section } from "@/lib/nook-brands";
import { builtInProducts, merchantName } from "@/lib/nook-products";
import { BUILT_IN_DATE, catalogProxy, loadWithCache, useCatalogFeeds, WOO_PRESET_ID, type FeedFormat, type SourceConfig } from "@/lib/catalog-providers";
import { useMarket } from "@/lib/market-store";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Catalogue sources", "مصادر الكتالوج"],
  hint: ["Where tile, porcelain and paint products and prices come from. Live feeds are cached for 12 hours; when a feed can't be reached the last cached list is shown with a note, and with no cache the built-in list is used.", "مصدر منتجات وأسعار السيراميك والبورسلين والدهانات. تُحفظ المصادر المباشرة لمدة ١٢ ساعة؛ وإذا تعذر الوصول لمصدر تُعرض آخر قائمة محفوظة مع ملاحظة، وإن لم توجد تُستخدم القائمة المدمجة."],
  proxy: ["Feeds are fetched through {p}.", "يتم جلب المصادر عبر {p}."],
  direct: ["Feeds are fetched straight from the browser — many shops block this (CORS). The hosted site fetches through its server instead.", "يتم جلب المصادر من المتصفح مباشرة — كثير من المتاجر تمنع ذلك (CORS). الموقع المستضاف يجلبها عبر الخادم."],
  feeds: ["Live feeds", "المصادر المباشرة"], builtIn: ["Built-in lists", "القوائم المدمجة"],
  enabled: ["Enabled", "مفعّل"], url: ["Feed URL", "رابط المصدر"], storeUrl: ["Store address", "عنوان المتجر"],
  test: ["Test fetch now", "اختبر الجلب الآن"], products: ["{n} products", "{n} منتج"], updated: ["Prices dated {d}", "تاريخ الأسعار {d}"], fetched: ["fetched {d}", "جُلبت {d}"],
  never: ["Not fetched yet", "لم يُجلب بعد"], error: ["Last error: {e}", "آخر خطأ: {e}"],
  priceUnit: ["Shop price is per", "سعر المتجر لكل"], perM2: ["m²", "م²"], perBox: ["box (converted to m²)", "كرتونة (يُحوّل إلى م²)"],
  remove: ["Remove feed", "حذف المصدر"], reset: ["Reset to defaults", "استعادة الافتراضي"],
  add: ["Add a feed", "إضافة مصدر"], name: ["Name", "الاسم"], brand: ["Brand", "الماركة"], format: ["Format", "الصيغة"], sections: ["Sections", "الأقسام"],
  json: ["JSON feed (Architectly schema)", "ملف JSON (صيغة اركيتكتلي)"], woo: ["WooCommerce store", "متجر WooCommerce"], save: ["Add feed", "أضف المصدر"], cancel: ["Cancel", "إلغاء"],
  ok: ["{name}: {n} products loaded.", "{name}: تم تحميل {n} منتج."], fail: ["{name}: {e}. Showing {what}.", "{name}: {e}. يتم عرض {what}."],
  cached: ["the cached list", "القائمة المحفوظة"], built: ["the built-in list", "القائمة المدمجة"],
  consent: ["Confirm with the brand that using its store data is OK before enabling.", "تأكد من موافقة الماركة على استخدام بيانات متجرها قبل التفعيل."],
  builtCount: ["{n} built-in products · price list {d}", "{n} منتج مدمج · قائمة أسعار {d}"], show: ["Show built-in lists", "عرض القوائم المدمجة"], hide: ["Hide built-in lists", "إخفاء القوائم المدمجة"],
  schema: ["JSON feed schema", "صيغة ملف JSON"],
  need: ["Enter a name, a brand and a URL.", "أدخل الاسم والماركة والرابط."],
} as const satisfies Record<string, Bi>;
type Key = keyof typeof TX;

const SURF: Section[] = ["floor", "wallTile", "paint"];
const SCHEMA = `{ "updatedAt": "2026-12-20T08:00:00Z",
  "products": [ { "id": "rivoli-beige-6060", "section": "floor",
    "name": ["Rivoli Beige 60×60", "ريفولي بيج 60×60"],
    "collection": ["Marble look", "شكل رخام"],
    "price": [480, 560], "unit": "m2",
    "sizeCm": [60, 60], "boxM2": 1.44, "perBox": 4,
    "colors": [{ "hex": "#d9c8ad", "name": ["Beige", "بيج"] }],
    "image": "https://…", "url": "https://…" } ] }`;

/** Admin: which catalogue feeds are on, their URLs, a test fetch and each source's status. */
export function AdminCatalogSources() {
  const lang = useLang();
  const tx = (k: Key, v?: Record<string, string | number>) => pick(lang, TX[k]).replace(/\{(\w+)\}/g, (_, x: string) => String(v?.[x] ?? ""));
  const configs = useCatalogFeeds((s) => s.configs);
  const status = useCatalogFeeds((s) => s.status);
  const { setConfig, refresh, addFeed, removeFeed, resetSources } = useCatalogFeeds.getState();
  const merchants = useMarket((s) => s.merchants);
  const [busy, setBusy] = useState<string | null>(null);
  const [showBuilt, setShowBuilt] = useState(false);
  const [draft, setDraft] = useState<{ name: string; merchant: string; format: FeedFormat; url: string; sections: Section[] } | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const feeds = configs.filter((c) => c.kind === "feed");
  const built = configs.filter((c) => c.kind === "built-in");
  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const p of builtInProducts()) m[p.merchant] = (m[p.merchant] ?? 0) + 1; return m; }, []);
  const brandOptions = [...PROVIDERS.filter((p) => p.sections.some((s) => SURF.includes(s))).map((p) => ({ id: p.id, name: p.name })), ...merchants.map((m) => ({ id: m.id, name: m.name }))];
  const dateFmt = (iso?: string) => { const t = iso ? Date.parse(iso) : NaN; return Number.isNaN(t) ? "" : new Date(t).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short" }); };
  const proxy = catalogProxy();

  const test = async (c: SourceConfig) => {
    setBusy(c.id);
    try {
      if (c.enabled) {
        await refresh(c.id, true);
        const st = useCatalogFeeds.getState().status[c.id];
        if (st?.error) toast.warning(tx("fail", { name: pick(lang, c.name), e: st.error, what: st.state === "cached" ? tx("cached") : tx("built") }));
        else toast.success(tx("ok", { name: pick(lang, c.name), n: st?.count ?? 0 }));
      } else {
        const r = await loadWithCache(c, { force: true });
        if (r.status.error) toast.warning(tx("fail", { name: pick(lang, c.name), e: r.status.error, what: r.status.state === "cached" ? tx("cached") : tx("built") }));
        else toast.success(tx("ok", { name: pick(lang, c.name), n: r.status.count ?? 0 }));
      }
    } catch (e) {
      toast.error(String(e instanceof Error ? e.message : e));
    } finally { setBusy(null); }
  };
  const saveUrl = (c: SourceConfig) => { const u = urls[c.id]; if (u !== undefined && u.trim() !== (c.url ?? "")) setConfig(c.id, { url: u.trim() }); };
  const submit = () => {
    if (!draft || !draft.name.trim() || !draft.merchant || !/^https?:\/\/|^\//.test(draft.url.trim())) { toast.error(tx("need")); return; }
    const id = `feed-${draft.merchant}-${Date.now().toString(36)}`;
    addFeed({ id, name: [draft.name.trim(), draft.name.trim()], merchant: draft.merchant, sections: draft.sections.length ? draft.sections : ["floor"], format: draft.format, url: draft.url.trim(), enabled: false, ...(draft.format === "woocommerce" ? { priceUnit: "m2" as const } : {}) });
    setDraft(null);
  };
  const field = "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

  return (
    <section aria-labelledby="cat-src-title" className="space-y-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 id="cat-src-title" className="font-display text-xl">{tx("title")}</h3>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">{tx("hint")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{proxy ? tx("proxy", { p: proxy }) : tx("direct")}</p>
        </div>
        <Button size="sm" variant="ghost" onClick={resetSources}><RotateCcw className="size-4" /> {tx("reset")}</Button>
      </div>

      <h4 className="text-sm font-medium">{tx("feeds")}</h4>
      <ul className="space-y-3">
        {feeds.map((c) => {
          const st = status[c.id] ?? { state: "off" as const };
          const isWoo = c.format === "woocommerce";
          return (
            <li key={c.id} className="space-y-2 rounded-xl border bg-card p-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{pick(lang, c.name)}</p>
                  <p className="text-xs text-muted-foreground">{pick(lang, merchantName(c.merchant, merchants))} · {c.sections.map((s) => pick(lang, sectionLabel[s])).join(", ")} · {isWoo ? tx("woo") : tx("json")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch id={`src-on-${c.id}`} checked={c.enabled} onCheckedChange={(v) => { setConfig(c.id, { enabled: v }); if (v) void refresh(c.id, true); }} />
                  <Label htmlFor={`src-on-${c.id}`} className="text-sm">{tx("enabled")}</Label>
                </div>
              </div>
              {(c.note || isWoo) && (
                <p className="flex items-start gap-1.5 rounded-md bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />{c.note ? pick(lang, c.note) : tx("consent")}
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <form onSubmit={(e) => { e.preventDefault(); saveUrl(c); }}>
                  <Label htmlFor={`src-url-${c.id}`} className="text-xs">{isWoo ? tx("storeUrl") : tx("url")}</Label>
                  <Input id={`src-url-${c.id}`} dir="ltr" inputMode="url" className="mt-1 font-mono text-xs" value={urls[c.id] ?? c.url ?? ""}
                    onChange={(e) => setUrls({ ...urls, [c.id]: e.target.value })} onBlur={() => saveUrl(c)} />
                </form>
                {isWoo && (
                  <div>
                    <Label htmlFor={`src-unit-${c.id}`} className="text-xs">{tx("priceUnit")}</Label>
                    <select id={`src-unit-${c.id}`} className={cn(field, "mt-1 w-full")} value={c.priceUnit ?? "m2"} onChange={(e) => setConfig(c.id, { priceUnit: e.target.value as "m2" | "box" })}>
                      <option value="m2">{tx("perM2")}</option><option value="box">{tx("perBox")}</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <FeedStatusChip status={st} lang={lang} />
                {st.count !== undefined && <span className="text-muted-foreground">{tx("products", { n: st.count })}</span>}
                <span className="text-muted-foreground">{st.fetchedAt ? `${tx("updated", { d: dateFmt(st.updatedAt) })} · ${tx("fetched", { d: dateFmt(st.fetchedAt) })}` : tx("never")}</span>
              </div>
              {st.error && <p role="status" className="text-xs text-destructive">{tx("error", { e: st.error })}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={busy === c.id || !c.url} onClick={() => void test(c)}>
                  {busy === c.id ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} {tx("test")}
                </Button>
                {c.id !== WOO_PRESET_ID && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => removeFeed(c.id)}><Trash2 className="size-4" /> {tx("remove")}</Button>}
              </div>
            </li>
          );
        })}
      </ul>

      {!draft ? (
        <Button size="sm" variant="secondary" onClick={() => setDraft({ name: "", merchant: brandOptions[0]?.id ?? "", format: "json", url: "", sections: ["floor"] })}><Plus className="size-4" /> {tx("add")}</Button>
      ) : (
        <div className="grid gap-3 rounded-xl border bg-background p-3 sm:grid-cols-2">
          <div><Label htmlFor="feed-name">{tx("name")}</Label><Input id="feed-name" className="mt-1" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
          <div>
            <Label htmlFor="feed-brand">{tx("brand")}</Label>
            <select id="feed-brand" className={cn(field, "mt-1 w-full")} value={draft.merchant} onChange={(e) => setDraft({ ...draft, merchant: e.target.value })}>
              {brandOptions.map((b) => <option key={b.id} value={b.id}>{pick(lang, b.name)}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="feed-format">{tx("format")}</Label>
            <select id="feed-format" className={cn(field, "mt-1 w-full")} value={draft.format} onChange={(e) => setDraft({ ...draft, format: e.target.value as FeedFormat })}>
              <option value="json">{tx("json")}</option><option value="woocommerce">{tx("woo")}</option>
            </select>
          </div>
          <div><Label htmlFor="feed-url">{draft.format === "woocommerce" ? tx("storeUrl") : tx("url")}</Label><Input id="feed-url" dir="ltr" inputMode="url" className="mt-1 font-mono text-xs" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://" /></div>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">{tx("sections")}</legend>
            <div className="mt-1 flex flex-wrap gap-3">
              {SURF.map((s) => (
                <label key={s} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" className="size-4 accent-primary" checked={draft.sections.includes(s)} onChange={(e) => setDraft({ ...draft, sections: e.target.checked ? [...draft.sections, s] : draft.sections.filter((x) => x !== s) })} />
                  {pick(lang, sectionLabel[s])}
                </label>
              ))}
            </div>
          </fieldset>
          {draft.format === "woocommerce" && <p className="text-xs text-amber-800 sm:col-span-2 dark:text-amber-300">{tx("consent")}</p>}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button size="sm" onClick={submit}>{tx("save")}</Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>{tx("cancel")}</Button>
          </div>
        </div>
      )}

      <details className="rounded-lg border bg-muted/30 p-2 text-xs">
        <summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">{tx("schema")}</summary>
        <pre dir="ltr" className="mt-2 overflow-x-auto text-[11px] leading-snug">{SCHEMA}</pre>
      </details>

      <div>
        <Button size="sm" variant="ghost" aria-expanded={showBuilt} onClick={() => setShowBuilt((v) => !v)}>
          <ChevronDown className={cn("size-4 transition-transform", showBuilt && "rotate-180")} /> {showBuilt ? tx("hide") : tx("show")} ({built.length})
        </Button>
        {showBuilt && (
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {built.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-lg border bg-card p-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{pick(lang, c.name)}</p>
                  <p className="truncate text-xs text-muted-foreground">{tx("builtCount", { n: counts[c.merchant] ?? 0, d: new Date(BUILT_IN_DATE).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium" }) })}</p>
                </div>
                <Switch checked={c.enabled} aria-label={`${tx("enabled")}: ${pick(lang, c.name)}`} onCheckedChange={(v) => setConfig(c.id, { enabled: v })} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
