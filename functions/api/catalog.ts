// Cloudflare Pages Function: /api/catalog — fetches a merchant's product feed for the catalogue.
//   GET ?url=<https feed or WooCommerce Store API URL>  ->  the same JSON, cached at the edge
// Browsers block reading most shop sites directly (CORS), so the site asks its own server.
// Only allowed shop hosts are relayed (never an open proxy): the built-in list below plus
// CATALOG_HOSTS, a comma-separated list set in Cloudflare (Settings → Variables), e.g.
//   CATALOG_HOSTS = "shop.example.com, www.another-shop.com"

interface Env {
  CATALOG_HOSTS?: string;
}

const BUILT_IN_HOSTS = ["www.cleopatraceramics.store", "cleopatraceramics.store"];
const TTL_SECONDS = 6 * 3600;
const MAX_BYTES = 5_000_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function onRequestGet({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  let target: URL;
  try { target = new URL(raw); } catch { return json({ ok: false, error: "Add ?url= with the feed address." }, 400); }
  if (target.protocol !== "https:") return json({ ok: false, error: "Only https feeds are fetched." }, 400);
  const allowed = new Set([...BUILT_IN_HOSTS, ...(env.CATALOG_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean)]);
  if (!allowed.has(target.hostname.toLowerCase())) return json({ ok: false, error: `This shop isn't allowed yet: add ${target.hostname} to CATALOG_HOSTS.` }, 403);

  // Edge cache first (Workers / Pages runtime); a fresh fetch otherwise.
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const key = new Request(target.toString(), { method: "GET" });
  const hit = cache ? await cache.match(key) : undefined;
  if (hit) return hit;

  let r: Response;
  try {
    r = await fetch(target.toString(), { headers: { Accept: "application/json", "User-Agent": "Architectly-catalogue/1.0 (+price list for home finishing)" } });
  } catch {
    return json({ ok: false, error: "The shop couldn't be reached." }, 502);
  }
  if (!r.ok) return json({ ok: false, error: `The shop answered HTTP ${r.status}.` }, 502);
  const text = await r.text();
  if (text.length > MAX_BYTES) return json({ ok: false, error: "The feed is too large." }, 502);
  try { JSON.parse(text); } catch { return json({ ok: false, error: "The shop didn't return JSON." }, 502); }
  const out = new Response(text, { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${TTL_SECONDS}` } });
  if (cache) await cache.put(key, out.clone());
  return out;
}
