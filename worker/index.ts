// Cloudflare Worker entry (used when the project is a Worker, not a Pages project).
// /api/assistant, /api/render, /api/notify and /api/catalog run the same code as the Pages Functions; every
// other path is served from the built site in dist/ (see wrangler.jsonc).
import { onRequestGet, onRequestPost } from "../functions/api/assistant";
import { onRequestGet as renderGet, onRequestPost as renderPost } from "../functions/api/render";
import { onRequestGet as notifyGet, onRequestPost as notifyPost } from "../functions/api/notify";
import { onRequestGet as catalogGet } from "../functions/api/catalog";

type Env = Parameters<typeof onRequestPost>[0]["env"] & Parameters<typeof renderPost>[0]["env"] & Parameters<typeof notifyPost>[0]["env"] & Parameters<typeof catalogGet>[0]["env"] & {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (path === "/api/assistant") {
      if (request.method === "POST") return onRequestPost({ request, env });
      if (request.method === "GET") return onRequestGet({ request, env });
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
    }
    if (path === "/api/render") {
      if (request.method === "POST") return renderPost({ request, env });
      if (request.method === "GET") return renderGet({ env });
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
    }
    if (path === "/api/notify") {
      if (request.method === "POST") return notifyPost({ request, env });
      if (request.method === "GET") return notifyGet({ env });
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
    }
    if (path === "/api/catalog") {
      if (request.method === "GET") return catalogGet({ request, env });
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET" } });
    }
    if (path.startsWith("/api/")) return Response.json({ ok: false, error: "Not found" }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
