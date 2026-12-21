// Where the surface catalogue (tiles, porcelain, paint) comes from. Every source
// is a pluggable provider: the built-in price list, a JSON feed in our own
// schema, or a WooCommerce web store (many Egyptian shops run it). Feeds are
// cached in localStorage with a "last updated" stamp; when a fetch fails the
// last cached list is used (marked stale), and with no cache the built-in list
// stays. A successful live list replaces that brand's built-in rows for the
// sections it covers, so a product gone from the site disappears here too.
//
// The hosted build fetches every feed through its own server, `GET /api/catalog?url=<feed URL>`
// (call `setCatalogProxy("/api/catalog")`): the server only relays allowed shop hosts and caches
// them, which avoids the browser's cross-site (CORS) block. When that endpoint is missing the
// feed is fetched directly. A JSON feed in our own schema looks like this:
//
//   { "updatedAt": "2026-12-20T08:00:00Z",
//     "products": [ { "id": "rivoli-beige-6060", "section": "floor" | "wallTile" | "paint",
//       "name": "Rivoli Beige 60×60" | ["Rivoli Beige", "ريفولي بيج"],
//       "collection"?: "Marble look" | ["Marble look", "شكل رخام"],
//       "price"?: 520 | [480, 560] | null,          // EGP per unit; null = ask the store
//       "unit"?: "m2" | "bucket" | "box" | "piece",   // default m2 (paint: bucket)
//       "sizeCm"?: [60, 60], "boxM2"?: 1.44, "perBox"?: 4, "cover"?: 45,
//       "colors"?: [ { "hex": "#d9c8ad", "name": "Beige" | ["Beige", "بيج"] } ],
//       "tex"?: "tiles" | "marble" | "planks" | "concrete" | "terrazzo" | "subway" | "hex" | "smallTiles" | "paint",
//       "image"?: "https://…", "url"?: "https://…", "inStock"?: true,
//       "finishId"?: "cleo-porc-60" } ] }          // optional: a built-in line this row re-prices
//
// The WooCommerce adapter could not be checked against the real Cleopatra store
// from the build sandbox (no internet); it maps the public Store API defensively.
import { create } from "zustand";
import type { Bi, Swatch } from "@/lib/nook-catalog";
import { PROVIDERS, type Section } from "@/lib/nook-brands";
import type { TexKind } from "@/lib/nook-textures";
import { builtInProducts, sizeNote, surfaceOfSection, type CatProduct } from "@/lib/nook-products";
import { registerPriceSource, type PriceInfo } from "@/lib/price-lookup";
import { tileBox } from "@/lib/pricing-config";

export interface CatalogFeed { updatedAt: string; products: CatProduct[] }
export type ProviderKind = "built-in" | "feed";
export type FeedFormat = "json" | "woocommerce";

export interface CatalogProvider {
  id: string;
  name: Bi;
  /** Brand / merchant id (nook-brands PROVIDERS or an admin-added merchant). */
  merchant: string;
  sections: Section[];
  kind: ProviderKind;
  load(): Promise<CatalogFeed>;
}

/** Admin settings for one source (stored in localStorage). */
export interface SourceConfig {
  id: string;
  name: Bi;
  merchant: string;
  sections: Section[];
  kind: ProviderKind;
  enabled: boolean;
  format?: FeedFormat;
  /** Feed URL: a JSON file, or a WooCommerce shop's base URL. */
  url?: string;
  /** WooCommerce: what the shop's price is per (converted to per m² with box size). */
  priceUnit?: "m2" | "box";
  note?: Bi;
}

export type FeedState = "off" | "built-in" | "loading" | "live" | "cached";
export interface FeedStatus {
  state: FeedState;
  /** Supplier's own date for the prices, and when we fetched them. */
  updatedAt?: string;
  fetchedAt?: string;
  stale?: boolean;
  error?: string;
  count?: number;
}

export const CACHE_KEY = "architectly:catalog-cache:v1";
export const SOURCES_KEY = "architectly:catalog-sources:v1";
/** Date of the built-in price list. */
export const BUILT_IN_DATE = "2026-12-01";
export const CACHE_TTL_MS = 12 * 3600_000;
const TIMEOUT_MS = 8000;
const SURFACE_SECTIONS: Section[] = ["paint", "floor", "wallTile"];
const M2: Bi = ["m²", "م²"], BUCKET: Bi = ["bucket", "بستلة"], BOX: Bi = ["box", "كرتونة"], PIECE: Bi = ["piece", "قطعة"];

// ---------------- Storage (never throws) ----------------

const ls = (): Storage | null => { try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; } };
function readJson<T>(key: string): T | null {
  try { const raw = ls()?.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function writeJson(key: string, v: unknown) {
  try { ls()?.setItem(key, JSON.stringify(v)); } catch { /* quota or private mode: keep working from memory */ }
}

interface CacheEntry { fetchedAt: string; updatedAt: string; products: CatProduct[] }
type Cache = Record<string, CacheEntry>;
export function readCache(): Cache {
  const c = readJson<Cache>(CACHE_KEY);
  if (!c || typeof c !== "object") return {};
  const out: Cache = {};
  for (const [k, v] of Object.entries(c)) if (v && Array.isArray(v.products) && typeof v.fetchedAt === "string") out[k] = { fetchedAt: v.fetchedAt, updatedAt: String(v.updatedAt ?? v.fetchedAt), products: v.products };
  return out;
}
function writeCache(id: string, e: CacheEntry | null) {
  const c = readCache();
  if (e) c[id] = e; else delete c[id];
  writeJson(CACHE_KEY, c);
}

// ---------------- Default sources ----------------

export const WOO_PRESET_ID = "cleopatra-woo";
export function defaultSources(): SourceConfig[] {
  return [
    {
      id: WOO_PRESET_ID, name: ["Cleopatra web store (WooCommerce)", "متجر كليوباترا الإلكتروني (WooCommerce)"], merchant: "cleopatra", sections: ["floor", "wallTile"],
      kind: "feed", format: "woocommerce", url: "https://www.cleopatraceramics.store", enabled: false, priceUnit: "m2",
      note: ["Reads the store's public product list (WooCommerce Store API). Confirm with the brand that using its store data is OK before enabling.", "يقرأ قائمة منتجات المتجر العامة (WooCommerce Store API). تأكد من موافقة الماركة على استخدام بيانات متجرها قبل التفعيل."],
    },
    ...PROVIDERS.map((p): SourceConfig => ({ id: `builtin-${p.id}`, name: p.name, merchant: p.id, sections: p.sections, kind: "built-in", enabled: true })),
  ];
}

const isSection = (s: unknown): s is Section => typeof s === "string" && ["paint", "floor", "wallTile", "furniture", "carpet", "kitchen", "sanitary", "appliance", "lighting", "outdoor", "stairs", "elevator"].includes(s);
const toBi = (v: unknown, fb = ""): Bi => (Array.isArray(v) ? [String(v[0] ?? fb), String(v[1] ?? v[0] ?? fb)] : typeof v === "string" || typeof v === "number" ? [String(v), String(v)] : [fb, fb]);

/** Saved settings merged over the defaults (new presets appear; unknown junk is dropped). */
export function loadSources(): SourceConfig[] {
  const saved = readJson<Partial<SourceConfig>[]>(SOURCES_KEY);
  const defs = defaultSources();
  if (!Array.isArray(saved)) return defs;
  const byId = new Map(saved.filter((x) => x && typeof x.id === "string").map((x) => [x.id!, x]));
  const merged = defs.map((d) => {
    const s = byId.get(d.id);
    return s ? { ...d, enabled: typeof s.enabled === "boolean" ? s.enabled : d.enabled, ...(typeof s.url === "string" ? { url: s.url } : {}), ...(s.priceUnit === "box" || s.priceUnit === "m2" ? { priceUnit: s.priceUnit } : {}) } : d;
  });
  for (const s of saved) {
    if (!s || typeof s.id !== "string" || defs.some((d) => d.id === s.id) || s.kind !== "feed" || typeof s.merchant !== "string") continue;
    merged.splice(1, 0, {
      id: s.id, name: toBi(s.name, s.id), merchant: s.merchant, sections: (Array.isArray(s.sections) ? s.sections : []).filter(isSection), kind: "feed",
      format: s.format === "woocommerce" ? "woocommerce" : "json", url: typeof s.url === "string" ? s.url : "", enabled: !!s.enabled, ...(s.priceUnit === "box" ? { priceUnit: "box" as const } : {}),
    });
  }
  return merged;
}
const saveSources = (list: SourceConfig[]) => writeJson(SOURCES_KEY, list.map(({ id, name, merchant, sections, kind, format, url, enabled, priceUnit }) => ({ id, name, merchant, sections, kind, format, url, enabled, priceUnit })));

// ---------------- Fetching (injectable) ----------------

export type CatalogFetcher = (url: string, init: { signal: AbortSignal }) => Promise<unknown>;
const defaultFetcher: CatalogFetcher = async (url, { signal }) => {
  const r = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};
let fetcher: CatalogFetcher = defaultFetcher;
let proxyBase: string | null = (() => { try { return (import.meta.env?.VITE_CATALOG_PROXY as string | undefined) || null; } catch { return null; } })();

/** Replace how feeds are fetched (tests, or a custom transport). Pass null to restore `fetch`. */
export function setCatalogFetcher(fn: CatalogFetcher | null) { fetcher = fn ?? defaultFetcher; }
/** Fetch feeds through a server relay (`${base}?url=<feed URL>`, same JSON back). Null = fetch the feed URL directly. */
export function setCatalogProxy(base: string | null) { proxyBase = base; }
export const catalogProxy = () => proxyBase;

async function getJsonOnce(url: string): Promise<unknown> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    return await fetcher(url, { signal: ctl.signal });
  } catch (e) {
    if (ctl.signal.aborted) throw new Error("Timed out after 8 s");
    throw e instanceof Error ? e : new Error(String(e));
  } finally { clearTimeout(t); }
}

/** A feed through the relay when there is one (falling back to a direct fetch when the relay is missing). */
async function getJson(url: string): Promise<unknown> {
  if (!proxyBase) return getJsonOnce(url);
  try {
    return await getJsonOnce(`${proxyBase}${proxyBase.includes("?") ? "&" : "?"}url=${encodeURIComponent(url)}`);
  } catch (e) {
    if (e instanceof Error && /HTTP (404|405)|Failed to fetch|NetworkError/.test(e.message)) return getJsonOnce(url);
    throw e;
  }
}

// ---------------- Parsing ----------------

const num = (v: unknown): number | null => { const n = typeof v === "string" ? Number(v.replace(/[,\s]/g, "")) : typeof v === "number" ? v : NaN; return Number.isFinite(n) ? n : null; };
const TEX = new Set<string>(["planks", "tiles", "smallTiles", "marble", "wood", "subway", "grass", "pavers", "deck", "terrazzo", "concrete", "hex", "paint"]);
const unitBi = (u: unknown, section: Section): Bi => (Array.isArray(u) ? toBi(u) : u === "bucket" ? BUCKET : u === "box" ? BOX : u === "piece" ? PIECE : u === "m2" || u === undefined || u === null ? (section === "paint" ? BUCKET : M2) : toBi(u));
const size2 = (v: unknown): [number, number] | undefined => {
  if (!Array.isArray(v) || v.length < 2) return undefined;
  const a = num(v[0]), b = num(v[1]);
  return a && b && a > 0 && b > 0 ? [Math.max(a, b), Math.min(a, b)] : undefined;
};

/** Validate one product row from a JSON feed (or the proxy); null when unusable. */
export function parseFeedProduct(raw: unknown, cfg: Pick<SourceConfig, "id" | "merchant" | "sections">): CatProduct | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const rid = r.id ?? r.sku ?? r.code;
  const name = toBi(r.name);
  if ((typeof rid !== "string" && typeof rid !== "number") || !name[0].trim()) return null;
  const section: Section = isSection(r.section) && SURFACE_SECTIONS.includes(r.section) ? r.section : cfg.sections.find((s) => SURFACE_SECTIONS.includes(s)) ?? "floor";
  const surface = surfaceOfSection(section)!;
  const p = r.price;
  const price: [number, number] | null = Array.isArray(p) ? ((a, b) => (a !== null && a > 0 ? [a, b !== null && b >= a ? b : a] : null))(num(p[0]), num(p[1])) : ((a) => (a !== null && a > 0 ? [a, a] : null))(num(p));
  const colors: Swatch[] = (Array.isArray(r.colors) ? r.colors : []).flatMap((c: unknown) => {
    const o = c as Record<string, unknown> | null;
    const hex = typeof o?.hex === "string" && /^#[0-9a-f]{6}$/i.test(o.hex) ? o.hex : null;
    return hex ? [{ hex, name: toBi(o!.name, hex) }] : [];
  });
  const sizeCm = size2(r.sizeCm);
  const tex = typeof r.tex === "string" && TEX.has(r.tex) ? (r.tex as TexKind | "paint") : section === "paint" ? "paint" : guessTex(name[0]);
  const boxM2 = num(r.boxM2), perBox = num(r.perBox), cover = num(r.cover);
  return {
    id: `feed:${cfg.id}:${String(rid)}`, merchant: cfg.merchant, section, kind: "surface", surface, name, tex,
    colors: colors.length ? colors : [{ hex: colourHex(name[0]) ?? NEUTRAL, name: ["As pictured", "كما في الصورة"] }],
    price, unit: unitBi(r.unit, section), source: cfg.id,
    ...(r.collection ? { collection: toBi(r.collection) } : {}),
    ...(sizeCm ? { sizeCm, note: sizeNote(sizeCm) } : {}),
    ...(boxM2 && boxM2 > 0 ? { boxM2 } : {}), ...(perBox && perBox > 0 ? { perBox: Math.round(perBox) } : {}), ...(cover && cover > 0 ? { cover } : {}),
    ...(typeof r.image === "string" && /^https?:|^\//.test(r.image) ? { image: r.image } : {}),
    ...(typeof r.url === "string" && /^https?:/.test(r.url) ? { url: r.url } : {}),
    ...(typeof r.finishId === "string" ? { finishId: r.finishId } : {}),
    ...(r.inStock === false ? { inStock: false } : {}),
  };
}

/** A JSON feed / proxy response → CatalogFeed. Throws when the shape is wrong. */
export function parseFeed(json: unknown, cfg: Pick<SourceConfig, "id" | "merchant" | "sections">): CatalogFeed {
  const o = json as { updatedAt?: unknown; products?: unknown } | null;
  if (!o || typeof o !== "object" || !Array.isArray(o.products)) throw new Error("Feed has no products list");
  const products = o.products.map((x) => parseFeedProduct(x, cfg)).filter((x): x is CatProduct => !!x);
  const d = typeof o.updatedAt === "string" && !Number.isNaN(Date.parse(o.updatedAt)) ? o.updatedAt : new Date().toISOString();
  return { updatedAt: d, products };
}

// ---- WooCommerce Store API ----

const NEUTRAL = "#d9d2c5";
const COLOURS: [RegExp, string, Bi][] = [
  [/white|بيض|ابيض|أبيض|snow|blanco|bianco/i, "#f1efeb", ["White", "أبيض"]], [/ivory|عاجي/i, "#ece3cf", ["Ivory", "عاجي"]],
  [/cream|crema|كريم/i, "#e9dfcc", ["Cream", "كريمي"]], [/beige|بيج/i, "#d9c8ad", ["Beige", "بيج"]], [/sand|رمل/i, "#d6c3a3", ["Sand", "رملي"]],
  [/taupe|موكا|mocha/i, "#a99c8c", ["Taupe", "توب"]], [/anthracite|انثراسايت|أنثراسايت/i, "#4b4d50", ["Anthracite", "أنثراسايت"]],
  [/dark\s*gr[ae]y|رمادي غامق/i, "#7b7c7d", ["Dark grey", "رمادي غامق"]], [/gr[ae]y|grigio|رمادي|silver|فضي/i, "#cfcfcc", ["Grey", "رمادي"]],
  [/black|nero|اسود|أسود/i, "#2e2f31", ["Black", "أسود"]], [/brown|marron|بني|walnut|جوز/i, "#7a5236", ["Brown", "بني"]],
  [/oak|بلوط|honey|عسلي|wood|خشب/i, "#c9a77c", ["Oak", "بلوط"]], [/blue|azul|ازرق|أزرق/i, "#9fb7c9", ["Blue", "أزرق"]],
  [/green|verde|اخضر|أخضر/i, "#a9b8a0", ["Green", "أخضر"]], [/pink|rosa|وردي/i, "#e3c2b8", ["Pink", "وردي"]], [/gold|ذهبي/i, "#c9a85a", ["Gold", "ذهبي"]],
];
const colourHex = (s: string) => COLOURS.find(([re]) => re.test(s))?.[1] ?? null;
function guessTex(s: string): TexKind {
  return /marble|رخام|calacatta|carrara|onyx|statuario/i.test(s) ? "marble" : /wood|خشب|parquet|oak|plank/i.test(s) ? "planks" : /cement|concrete|أسمنت|اسمنت|beton/i.test(s) ? "concrete"
    : /terrazzo|تيرازو/i.test(s) ? "terrazzo" : /subway|ساب ?واي|metro/i.test(s) ? "subway" : /hexagon|سداسي/i.test(s) ? "hex" : /mosaic|موزاييك|موزايكو/i.test(s) ? "smallTiles" : "tiles";
}
const decode = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#(\d+);/g, (_, d: string) => String.fromCharCode(Number(d))).replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
  .replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
const SIZE_RE = /(\d{1,3}(?:[.,]\d)?)\s*(?:cm|سم)?\s*[x×*X]\s*(\d{1,3}(?:[.,]\d)?)/;
/** "60x60 CM", "60 × 120", "٦٠×٦٠" → [long, short] in cm. */
export function parseSize(s: string): [number, number] | undefined {
  const m = SIZE_RE.exec(toLatinDigits(s));
  if (!m) return undefined;
  const a = Number(m[1].replace(",", ".")), b = Number(m[2].replace(",", "."));
  return a >= 5 && b >= 5 && a <= 320 && b <= 320 ? [Math.max(a, b), Math.min(a, b)] : undefined;
}
const GENERIC_CAT = /^(uncategori[sz]ed|all|products?|tiles?|floor|floors|wall|walls|porcelain|ceramics?|ceramica|sale|offers?|new|بورسلين|سيراميك|أرضيات|ارضيات|حوائط|عروض|جديد)$/i;

type WooTerm = { name?: unknown };
type WooAttr = { name?: unknown; terms?: unknown };
type WooProduct = {
  id?: unknown; name?: unknown; permalink?: unknown; is_in_stock?: unknown; is_purchasable?: unknown;
  prices?: { price?: unknown; regular_price?: unknown; sale_price?: unknown; currency_minor_unit?: unknown; currency_code?: unknown; price_range?: { min_amount?: unknown; max_amount?: unknown } | null } | null;
  images?: unknown; categories?: unknown; attributes?: unknown;
};
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const termsOf = (attrs: WooAttr[], re: RegExp) => attrs.filter((a) => typeof a?.name === "string" && re.test(a.name)).flatMap((a) => arr<WooTerm>(a.terms)).map((t) => (typeof t?.name === "string" ? decode(t.name) : "")).filter(Boolean);

/** One WooCommerce Store API product → a catalogue product (null when it has no id or name). */
export function mapWooProduct(raw: unknown, cfg: Pick<SourceConfig, "id" | "merchant" | "sections" | "priceUnit">): CatProduct | null {
  if (!raw || typeof raw !== "object") return null;
  const w = raw as WooProduct;
  const id = typeof w.id === "number" || typeof w.id === "string" ? String(w.id) : null;
  const name = typeof w.name === "string" ? decode(w.name) : "";
  if (!id || !name) return null;
  const attrs = arr<WooAttr>(w.attributes);
  const cats = arr<WooTerm>(w.categories).map((c) => (typeof c?.name === "string" ? decode(c.name) : "")).filter(Boolean);
  const text = [name, ...cats].join(" ");
  const section: Section = cfg.sections.length === 1 && SURFACE_SECTIONS.includes(cfg.sections[0]) ? cfg.sections[0]
    : /paint|دهان|بويات/i.test(text) ? "paint" : /wall|حوائط|حائط|حيطان|مطبخ|kitchen|bathroom wall/i.test(text) && cfg.sections.includes("wallTile") ? "wallTile" : cfg.sections.includes("floor") ? "floor" : cfg.sections[0] ?? "floor";
  // Prices are integers in minor units (piasters), e.g. "52000" with minor unit 2 = 520.00 EGP.
  const pr = w.prices ?? {};
  const minor = num(pr.currency_minor_unit) ?? 2;
  const money = (v: unknown) => { const n = num(v); return n !== null && n > 0 ? n / 10 ** minor : null; };
  const lo0 = money(pr.price_range?.min_amount) ?? money(pr.price) ?? money(pr.sale_price) ?? money(pr.regular_price);
  const hi0 = money(pr.price_range?.max_amount) ?? lo0;
  const sizeCm = parseSize(termsOf(attrs, /size|dimension|مقاس|المقاس|حجم/i).join(" ")) ?? parseSize(name) ?? parseSize(cats.join(" "));
  const boxAttr = num(termsOf(attrs, /m2.*box|m².*box|box.*m|sqm|متر.*كرتونة|كرتونة.*متر|م2/i)[0]?.replace(/[^\d.]/g, ""));
  const perBoxAttr = num(termsOf(attrs, /pieces|pcs|tiles per box|عدد القطع|قطعة/i)[0]?.replace(/[^\d]/g, ""));
  const boxM2 = boxAttr && boxAttr > 0.1 && boxAttr < 5 ? boxAttr : undefined;
  const perM2 = (v: number | null) => {
    if (v === null) return null;
    if (cfg.priceUnit !== "box") return Math.round(v);
    const bm = boxM2 ?? (sizeCm ? tileBox(sizeCm[0], sizeCm[1]).boxM2 : null);
    return bm ? Math.round(v / bm) : Math.round(v);
  };
  const lo = perM2(lo0), hi = perM2(hi0);
  const price: [number, number] | null = lo !== null ? [lo, Math.max(lo, hi ?? lo)] : null;
  const colourTerms = termsOf(attrs, /colou?r|لون|اللون/i);
  const colors: Swatch[] = colourTerms.length
    ? colourTerms.map((t) => { const hit = COLOURS.find(([re]) => re.test(t)); return { hex: hit?.[1] ?? NEUTRAL, name: [t, t] as Bi }; })
    : [((hit) => (hit ? { hex: hit[1], name: hit[2] } : { hex: NEUTRAL, name: ["As pictured", "كما في الصورة"] as Bi }))(COLOURS.find(([re]) => re.test(name)))];
  const collAttr = termsOf(attrs, /collection|series|المجموعة|مجموعة|سلسلة|كوليكشن/i)[0];
  const collCat = cats.find((c) => !GENERIC_CAT.test(c.trim()) && !SIZE_RE.test(c));
  const prefix = name.split(SIZE_RE)[0].replace(/[-–|,]+\s*$/, "").trim().split(/\s+/);
  const collection = collAttr || collCat || (prefix.length >= 2 ? prefix[0] : prefix.join(" ")) || undefined;
  const img = arr<{ src?: unknown; thumbnail?: unknown }>(w.images)[0];
  const image = typeof img?.thumbnail === "string" && img.thumbnail ? img.thumbnail : typeof img?.src === "string" ? img.src : undefined;
  const surface = surfaceOfSection(section)!;
  return {
    id: `feed:${cfg.id}:${id}`, merchant: cfg.merchant, section, kind: "surface", surface, name: [name, name],
    tex: section === "paint" ? "paint" : guessTex(text), colors: colors.slice(0, 12), price, unit: section === "paint" ? BUCKET : M2, source: cfg.id,
    ...(collection ? { collection: [collection, collection] as Bi } : {}),
    ...(sizeCm ? { sizeCm, note: sizeNote(sizeCm) } : {}),
    ...(boxM2 ? { boxM2 } : {}), ...(perBoxAttr && perBoxAttr > 0 && perBoxAttr < 200 ? { perBox: perBoxAttr } : {}),
    ...(image && /^https?:/.test(image) ? { image } : {}),
    ...(typeof w.permalink === "string" && /^https?:/.test(w.permalink) ? { url: w.permalink } : {}),
    ...(w.is_in_stock === false ? { inStock: false } : {}),
  };
}

/** WooCommerce Store API endpoint for a page, from a shop base URL (or a full endpoint URL). */
export function wooUrl(base: string, page: number, perPage = 100) {
  const b = base.trim().replace(/\/+$/, "");
  const ep = /\/wp-json\//.test(b) ? b : `${b}/wp-json/wc/store/v1/products`;
  return `${ep}${ep.includes("?") ? "&" : "?"}per_page=${perPage}&page=${page}`;
}

async function loadWoo(cfg: SourceConfig): Promise<CatalogFeed> {
  if (!cfg.url) throw new Error("No store URL");
  const out: CatProduct[] = [];
  for (let page = 1; page <= 15; page++) {
    const json = await getJson(wooUrl(cfg.url, page));
    if (!Array.isArray(json)) throw new Error("Not a WooCommerce product list");
    for (const x of json) { const p = mapWooProduct(x, cfg); if (p) out.push(p); }
    if (json.length < 100) break;
  }
  if (!out.length) throw new Error("The store returned no products");
  return { updatedAt: new Date().toISOString(), products: out };
}

// ---------------- Providers ----------------

/** The provider object for one source setting. */
export function providerFor(cfg: SourceConfig): CatalogProvider {
  const base = { id: cfg.id, name: cfg.name, merchant: cfg.merchant, sections: cfg.sections, kind: cfg.kind };
  if (cfg.kind === "built-in") return { ...base, load: async () => ({ updatedAt: BUILT_IN_DATE, products: builtInProducts().filter((p) => p.merchant === cfg.merchant) }) };
  return {
    ...base,
    load: async () => {
      if (cfg.format === "woocommerce") return loadWoo(cfg);
      if (!cfg.url) throw new Error("No feed URL");
      return parseFeed(await getJson(cfg.url), cfg);
    },
  };
}

/**
 * Load one feed with caching: a fresh cache (within the TTL) is used as is unless
 * forced; a failed fetch falls back to the cache (stale) and then to the built-in list.
 */
export async function loadWithCache(cfg: SourceConfig, opts: { force?: boolean; now?: number } = {}): Promise<{ products: CatProduct[] | null; status: FeedStatus }> {
  const now = opts.now ?? Date.now();
  const cached = readCache()[cfg.id];
  const age = cached ? now - Date.parse(cached.fetchedAt) : Infinity;
  if (cached && !opts.force && age < CACHE_TTL_MS) return { products: cached.products, status: { state: "live", updatedAt: cached.updatedAt, fetchedAt: cached.fetchedAt, count: cached.products.length } };
  try {
    const feed = await providerFor(cfg).load();
    const fetchedAt = new Date(now).toISOString();
    writeCache(cfg.id, { fetchedAt, updatedAt: feed.updatedAt, products: feed.products });
    return { products: feed.products, status: { state: "live", updatedAt: feed.updatedAt, fetchedAt, count: feed.products.length } };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (cached) return { products: cached.products, status: { state: "cached", stale: true, updatedAt: cached.updatedAt, fetchedAt: cached.fetchedAt, error, count: cached.products.length } };
    return { products: null, status: { state: "built-in", updatedAt: BUILT_IN_DATE, error } };
  }
}

/**
 * Built-in + admin products, with live/cached feeds swapped in: a feed's list
 * replaces its brand's built-in rows for the sections it covers; disabled
 * built-in sources hide their brand's built-in rows.
 */
export function mergeFeeds(base: CatProduct[], configs: SourceConfig[], feeds: Record<string, CatProduct[] | undefined>, hidden: string[] = []): CatProduct[] {
  const hide = new Set(hidden);
  const off = new Set(configs.filter((c) => c.kind === "built-in" && !c.enabled).map((c) => c.merchant));
  const replaced = new Set<string>();
  const added: CatProduct[] = [];
  for (const c of configs) {
    const list = c.kind === "feed" && c.enabled ? feeds[c.id] : undefined;
    if (!list) continue;
    for (const s of new Set([...c.sections, ...list.map((p) => p.section)])) replaced.add(`${c.merchant}|${s}`);
    added.push(...list.filter((p) => !hide.has(p.id)));
  }
  const kept = base.filter((p) => p.custom || p.source || (!off.has(p.merchant) && !replaced.has(`${p.merchant}|${p.section}`)));
  const custom = kept.filter((p) => p.custom);
  return [...custom, ...added, ...kept.filter((p) => !p.custom)];
}

// ---------------- Store ----------------

interface FeedsState {
  configs: SourceConfig[];
  status: Record<string, FeedStatus>;
  feeds: Record<string, CatProduct[] | undefined>;
  /** Re-fetch one source (or every enabled feed). Stale-only unless `force`. */
  refresh: (id?: string, force?: boolean) => Promise<void>;
  setConfig: (id: string, patch: Partial<Pick<SourceConfig, "enabled" | "url" | "priceUnit" | "name" | "sections" | "format">>) => void;
  addFeed: (cfg: Omit<SourceConfig, "kind">) => void;
  removeFeed: (id: string) => void;
  resetSources: () => void;
}

function initial(configs: SourceConfig[]) {
  const cache = readCache();
  const status: Record<string, FeedStatus> = {};
  const feeds: Record<string, CatProduct[] | undefined> = {};
  const now = Date.now();
  for (const c of configs) {
    if (c.kind === "built-in") { status[c.id] = c.enabled ? { state: "built-in", updatedAt: BUILT_IN_DATE } : { state: "off" }; continue; }
    const e = cache[c.id];
    if (!c.enabled) { status[c.id] = { state: "off", ...(e ? { updatedAt: e.updatedAt, fetchedAt: e.fetchedAt, count: e.products.length } : {}) }; continue; }
    if (e) {
      feeds[c.id] = e.products;
      const fresh = now - Date.parse(e.fetchedAt) < CACHE_TTL_MS;
      status[c.id] = { state: fresh ? "live" : "cached", stale: !fresh, updatedAt: e.updatedAt, fetchedAt: e.fetchedAt, count: e.products.length };
    } else status[c.id] = { state: "built-in", updatedAt: BUILT_IN_DATE };
  }
  return { status, feeds };
}

const inflight = new Map<string, Promise<void>>();

export const useCatalogFeeds = create<FeedsState>((set, get) => {
  const configs = loadSources();
  const persist = (list: SourceConfig[]) => { saveSources(list); set({ configs: list, ...initial(list) }); };
  return {
    configs,
    ...initial(configs),
    refresh: async (id, force = false) => {
      const targets = get().configs.filter((c) => c.kind === "feed" && c.enabled && (!id || c.id === id));
      await Promise.all(targets.map((c) => {
        const run = inflight.get(c.id) ?? (async () => {
          set((s) => ({ status: { ...s.status, [c.id]: { ...s.status[c.id], state: "loading" } } }));
          try {
            const r = await loadWithCache(c, { force });
            set((s) => ({ status: { ...s.status, [c.id]: r.status }, feeds: { ...s.feeds, [c.id]: r.products ?? undefined } }));
          } catch (e) {
            set((s) => ({ status: { ...s.status, [c.id]: { state: "built-in", updatedAt: BUILT_IN_DATE, error: e instanceof Error ? e.message : String(e) } } }));
          } finally { inflight.delete(c.id); }
        })();
        inflight.set(c.id, run);
        return run;
      }));
    },
    setConfig: (id, patch) => {
      const list = get().configs.map((c) => (c.id === id ? { ...c, ...patch } : c));
      if (patch.url !== undefined || patch.format !== undefined || patch.priceUnit !== undefined) writeCache(id, null);
      persist(list);
    },
    addFeed: (cfg) => persist([get().configs[0], { ...cfg, kind: "feed" as const }, ...get().configs.slice(1)].filter((c): c is SourceConfig => !!c)),
    removeFeed: (id) => { writeCache(id, null); persist(get().configs.filter((c) => c.id !== id || c.kind !== "feed" || c.id === WOO_PRESET_ID)); },
    resetSources: () => persist(defaultSources()),
  };
});

/** Fetch enabled feeds whose cache is missing or older than the TTL (safe to call often). */
export function ensureFeeds() {
  const { configs, status, refresh } = useCatalogFeeds.getState();
  for (const c of configs) {
    const st = status[c.id];
    if (c.kind === "feed" && c.enabled && st?.state !== "loading" && (st?.state !== "live" || !st.fetchedAt || Date.now() - Date.parse(st.fetchedAt) > CACHE_TTL_MS)) void refresh(c.id);
  }
}

/** Status of the source that supplied a product (built-in list when none). */
export function statusForProduct(p: CatProduct, status: Record<string, FeedStatus>): FeedStatus {
  if (p.custom) return { state: "built-in" };
  return (p.source && status[p.source]) || { state: "built-in", updatedAt: BUILT_IN_DATE };
}

// ---------------- Prices for the estimate ----------------

let priceIndex: { feeds: FeedsState["feeds"]; status: FeedsState["status"]; configs: SourceConfig[]; map: Map<string, CatProduct> } | null = null;
function priceMap() {
  const { feeds, status, configs } = useCatalogFeeds.getState();
  if (priceIndex && priceIndex.feeds === feeds && priceIndex.status === status && priceIndex.configs === configs) return priceIndex.map;
  const map = new Map<string, CatProduct>();
  for (const c of configs) {
    if (c.kind !== "feed" || !c.enabled) continue;
    for (const p of feeds[c.id] ?? []) { map.set(p.id, p); if (p.finishId && !map.has(p.finishId)) map.set(p.finishId, p); }
  }
  priceIndex = { feeds, status, configs, map };
  return map;
}

/** Live or cached price for a feed product id, "custom:<id>", "f-<finishId>" or a finish id a feed re-prices. */
export function feedPrice(id: string): PriceInfo | null {
  const key = id.startsWith("custom:") ? id.slice(7) : id.startsWith("f-") ? id.slice(2) : id;
  const p = priceMap().get(key) ?? priceMap().get(id);
  if (!p?.price || !p.source) return null;
  const st = useCatalogFeeds.getState().status[p.source];
  const bucket = p.section === "paint" || /bucket|بستلة/.test(p.unit[0] + p.unit[1]);
  return {
    low: p.price[0], high: p.price[1], unit: bucket ? "bucket" : /m²|m2/.test(p.unit[0]) ? "m2" : p.unit[0],
    source: st?.state === "live" && !st.stale ? "live" : "cached", ...(st?.updatedAt ? { updatedAt: st.updatedAt } : {}),
    ...(p.sizeCm ? { sizeCm: p.sizeCm } : {}), ...(p.boxM2 ? { boxM2: p.boxM2 } : {}), ...(p.cover ? { cover: p.cover } : {}),
  };
}
registerPriceSource(feedPrice);

/** Sections the surface picker covers (paint, floors, wall tiles). */
export const isSurfaceSection = (s: Section | "") => !!s && SURFACE_SECTIONS.includes(s);

/** Products picked for side-by-side comparison in the catalogue (up to 3; kept while the sheet closes). */
export const MAX_COMPARE = 3;
export const useCompare = create<{ ids: string[]; toggle: (id: string) => boolean; clear: () => void }>((set, get) => ({
  ids: [],
  toggle: (id) => {
    const ids = get().ids;
    if (ids.includes(id)) { set({ ids: ids.filter((x) => x !== id) }); return true; }
    if (ids.length >= MAX_COMPARE) return false;
    set({ ids: [...ids, id] });
    return true;
  },
  clear: () => set({ ids: [] }),
}));
