// Cloudflare Pages Function: /api/render — realistic room pictures.
//   POST {prompt, image?} -> {image: "data:image/...;base64,...", provider}
//   GET                   -> which picture provider is configured
// Providers:
//   1. Google "Nano Banana" (gemini-2.5-flash-image) when GEMINI_API_KEY is set.
//      Google bills about US$0.04 per picture on the paid tier.
//   2. Cloudflare Workers AI FLUX.2 [klein] through the AI binding, within the
//      free daily allowance (roughly a few pictures a day, then billed).
// IMAGE_PROVIDER = "workers" or "gemini" forces one. GEMINI_IMAGE_MODEL and
// IMAGE_MODEL override the model names when a provider renames them.

interface Env {
  AI?: { run: (model: string, input: unknown) => Promise<unknown> };
  GEMINI_API_KEY?: string;
  GEMINI_IMAGE_MODEL?: string;
  IMAGE_MODEL?: string;
  IMAGE_PROVIDER?: string;
}

const GUARD = "Interior design visualisation for a home-finishing planner. Photorealistic, natural light, realistic materials and proportions, no people, no text, no watermarks.";

function providers(env: Env): string[] {
  const forced = (env.IMAGE_PROVIDER ?? "").toLowerCase();
  const list: string[] = [];
  if (env.GEMINI_API_KEY && forced !== "workers") list.push("gemini");
  if (env.AI && forced !== "gemini") list.push("workers-ai");
  return list;
}

function splitDataUrl(url: string): { mime: string; data: string } | null {
  const m = url.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  return m ? { mime: m[1], data: m[2] } : null;
}

function mimeOf(b64: string): string {
  if (b64.startsWith("/9j/")) return "image/jpeg";
  if (b64.startsWith("iVBOR")) return "image/png";
  if (b64.startsWith("UklGR")) return "image/webp";
  return "image/png";
}

async function gemini(env: Env, prompt: string, ref: { mime: string; data: string } | null): Promise<string> {
  const model = env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
  const parts: unknown[] = [{ text: prompt }];
  if (ref) parts.push({ inline_data: { mime_type: ref.mime, data: ref.data } });
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } }),
  });
  if (!r.ok) throw new Error(`gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = (await r.json()) as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string } }[] } }[] };
  for (const p of j.candidates?.[0]?.content?.parts ?? []) {
    const d = p.inlineData ?? (p.inline_data && { mimeType: p.inline_data.mime_type, data: p.inline_data.data });
    if (d?.data) return `data:${d.mimeType || mimeOf(d.data)};base64,${d.data}`;
  }
  throw new Error("gemini returned no image");
}

async function workers(env: Env, prompt: string, ref: { mime: string; data: string } | null): Promise<string> {
  const model = env.IMAGE_MODEL || "@cf/black-forest-labs/flux-2-klein-9b";
  const form = new FormData();
  form.append("prompt", ref ? `Use image 0 as the layout, camera angle and proportions reference. ${prompt}` : prompt);
  form.append("width", "1024");
  form.append("height", "768");
  if (ref) {
    const bytes = Uint8Array.from(atob(ref.data), (c) => c.charCodeAt(0));
    form.append("input_image_0", new Blob([bytes], { type: ref.mime }), "reference.jpg");
  }
  // FormData doesn't expose its body/boundary; a Response serialises it for us.
  const packed = new Response(form);
  const out = (await env.AI!.run(model, { multipart: { body: packed.body, contentType: packed.headers.get("content-type") } })) as { image?: string } | null;
  if (!out?.image) throw new Error("workers-ai returned no image");
  return out.image.startsWith("data:") ? out.image : `data:${mimeOf(out.image)};base64,${out.image}`;
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return Response.json({ error: "forbidden" }, { status: 403 });
  let body: { prompt?: unknown; image?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "bad_request" }, { status: 400 }); }
  const userPrompt = String(body.prompt ?? "").slice(0, 1500).trim();
  if (!userPrompt) return Response.json({ error: "empty" }, { status: 400 });
  const ref = typeof body.image === "string" && body.image.length < 1_500_000 ? splitDataUrl(body.image) : null;
  const list = providers(env);
  if (!list.length) return Response.json({ error: "no_provider" }, { status: 503 });
  const prompt = `${GUARD} ${userPrompt}`;
  const errors: string[] = [];
  for (const p of list) {
    try {
      const image = p === "gemini" ? await gemini(env, prompt, ref) : await workers(env, prompt, ref);
      return Response.json({ image, provider: p });
    } catch (e) {
      errors.push(e instanceof Error ? e.message.slice(0, 200) : String(e));
    }
  }
  return Response.json({ error: "provider_failed", detail: errors }, { status: 502 });
};

export const onRequestGet = async ({ env }: { env: Env }): Promise<Response> => {
  const list = providers(env);
  if (!list.length) return Response.json({ ok: false, providers: [], hint: "Add the Workers AI binding named AI, or a GEMINI_API_KEY secret for Nano Banana, then redeploy." }, { status: 503 });
  return Response.json({ ok: true, providers: list, models: { gemini: env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image", "workers-ai": env.IMAGE_MODEL || "@cf/black-forest-labs/flux-2-klein-9b" } });
};
