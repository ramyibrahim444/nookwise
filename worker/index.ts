// Cloudflare Worker entry (used when the project is a Worker, not a Pages project).
// /api/assistant is handled by the same code as the Pages Function; every other
// path is served from the built site in dist/ (see wrangler.jsonc).
import { onRequestGet, onRequestPost } from "../functions/api/assistant";

type Env = Parameters<typeof onRequestPost>[0]["env"] & {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/assistant" || url.pathname === "/api/assistant/") {
      if (request.method === "POST") return onRequestPost({ request, env });
      if (request.method === "GET") return onRequestGet({ request, env });
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
    }
    if (url.pathname.startsWith("/api/")) return Response.json({ ok: false, error: "Not found" }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
