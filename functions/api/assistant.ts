// Cloudflare Pages Function: /api/assistant
//   POST  -> answers the site's assistant requests
//   GET   -> health check: which provider/model is configured
//   GET ?test=1 -> runs a tiny real prompt so you can confirm AI works end to end
// Provider order: Workers AI binding "AI" (free daily allowance, no key),
// then GROQ_API_KEY, then GEMINI_API_KEY. Model names can be overridden with
// AI_MODEL / GROQ_MODEL / GEMINI_MODEL when a provider retires a model.

interface Env {
  AI?: { run: (model: string, input: unknown) => Promise<unknown> };
  AI_MODEL?: string;
  VISION_MODEL?: string;
  GROQ_VISION_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

// Workers AI retired @cf/meta/llama-3.1-8b-instruct in 2026; these are current picks.
const CF_MODELS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/meta/llama-3.1-8b-instruct-fast"];
// Models that can read photos and drawings. Override with VISION_MODEL / GROQ_VISION_MODEL.
const CF_VISION = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/google/gemma-3-12b-it"];

function provider(env: Env): { name: string; models: string[] } | null {
  if (env.AI) return { name: "workers-ai", models: env.AI_MODEL ? [env.AI_MODEL] : CF_MODELS };
  if (env.GROQ_API_KEY) return { name: "groq", models: [env.GROQ_MODEL || "llama-3.1-8b-instant"] };
  if (env.GEMINI_API_KEY) return { name: "gemini", models: [env.GEMINI_MODEL || "gemini-flash-latest"] };
  return null;
}

/** Workers AI returns either {response} or an OpenAI-style {choices} body depending on the model. */
function textOf(out: unknown): string {
  const o = out as { response?: unknown; choices?: { message?: { content?: string } }[] };
  if (typeof o?.response === "string") return o.response;
  if (o?.response && typeof o.response === "object") return JSON.stringify(o.response);
  return o?.choices?.[0]?.message?.content ?? "";
}

type Content = string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];

async function complete(env: Env, system: string, user: string, image?: string, maxTokens = 700): Promise<{ text: string; model: string }> {
  const p = provider(env);
  if (!p) throw new Error("no_provider");
  const content: Content = image ? [{ type: "text", text: user }, { type: "image_url", image_url: { url: image } }] : user;
  const messages = [{ role: "system", content: system }, { role: "user", content }];
  let models = p.models;
  if (image) {
    if (p.name === "workers-ai") models = env.VISION_MODEL ? [env.VISION_MODEL] : CF_VISION;
    if (p.name === "groq") models = [env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct"];
  }
  let lastErr: unknown;
  for (const model of models) {
    try {
      if (p.name === "workers-ai") {
        const out = await env.AI!.run(model, { messages, max_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false } });
        const text = textOf(out);
        if (text) return { text, model };
        throw new Error("empty");
      }
      const url = p.name === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
      const key = p.name === "groq" ? env.GROQ_API_KEY! : env.GEMINI_API_KEY!;
      return { text: await openAiCompatible(url, key, model, messages, maxTokens), model };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("provider_failed");
}

interface Body { task?: "guide" | "draft" | "dock"; section?: string; message?: string; image?: string; lang?: "en" | "ar"; context?: unknown }

const ANSWER_KEYS = "state: bare|semi; level: economy|lux|super|ultra; dryFloor: porcelain|ceramic|hdf|marble; wetFloor: ceramic|porcelain; bathWalls: full|half; waterproof: bitumen|cement|both; ceiling: plain|cornice|gypsum; paint: plastic|washable|accent; windows: aluminium|upvc|keep; toilet: floor|wall; heater: electric|gas; ac: all|living|none; counter: granite|marble|quartz";

function dockPrompt(section: string, lang: string): string {
  const language = lang === "ar" ? "Arabic (Egyptian-friendly Modern Standard Arabic)" : "English";
  const base = [
    "You are the Architectly finishing assistant, built into one window of a home-finishing planner for apartment owners (mostly in Egypt).",
    `Answer in ${language}, under 150 words, practical and specific to the window content in the context JSON (\"history\" holds the last messages). If a photo or drawing is attached, look at it carefully and say what you see.`,
    "Never invent prices beyond planning ranges; advise a qualified professional for electrical, gas and structural safety.",
  ];
  const json: string[] = ['Return JSON only, no markdown: {"reply": string'];
  if (section === "space") {
    base.push(
      "This window is the Rooms editor. The context has the active room (type, width = left-to-right metres, length = back-to-front metres, height, placed items with fromLeft/fromBack metres and rot degrees, allowedItems) and the catalogue (id and footprint).",
      "When the user asks to design, furnish, arrange or fix the layout, return a complete new layout for the room using only catalogue ids, suited to the room type, with walkways of at least 70 cm, doors kept clear (the door is on the left wall near the front), beds and sofas against walls, and kitchen/bathroom parts against walls.",
      "Each layout item is {kind, wall: back|left|front|right|none, along: 0..1 position along that wall (from the left for back/front walls, from the back for left/right walls)}; free-standing items use wall none with x (metres from the left wall) and z (metres from the back wall) and optional rot.",
      "When a photo or drawing shows ONE room, estimate {room: {type, width, length, height}} in metres (a standard door is about 0.9 m wide and 2.1 m tall; floor tiles are often 60 cm) and say how sure you are. When it shows a FLOOR PLAN, return rooms: [{name, type, width, length}] for every room you can read. Types: living, bedroom, kitchen, bathroom, dining, corridor, balcony.",
    );
    json.push(', "layout"?: [{"kind": string, "wall": string, "along"?: number, "x"?: number, "z"?: number, "rot"?: number}], "room"?: {"type"?: string, "width"?: number, "length"?: number, "height"?: number}, "rooms"?: [{"name": string, "type": string, "width": number, "length": number}]');
  } else if (section === "plan") {
    base.push(
      "This window is the finishing plan: 15 stages in trade order (inspection and design; partitions; electrical first fix; plumbing first fix; door frames; plastering; waterproofing with a 48-hour flood test; ceilings and gypsum; paint preparation; floors and wall tiles; windows and door leaves; final paint; electrical finishing; plumbing finishing with kitchen and gas; cleaning and handover). The context has the open step with its milestones (done or not) and materials, the owner's finishing choices, rooms and net area.",
      "Budget planning ranges (2026 Egyptian guides, per net m²): economy 3,000–5,000 EGP, lux 4,500–8,000, super lux 6,500–12,000, ultra lux from 9,000, plus 10–15% contingency; furniture and appliances are excluded.",
      `If the user asks to change their finishing choices, you may return answers with only these keys and values: ${ANSWER_KEYS}. If a site photo is attached, point out visible defects and what to fix before the next stage.`,
    );
    json.push(', "answers"?: {"<key>": "<value>"}');
  } else {
    base.push(
      "This window is the design concept: wall, floor and accent colours and four named concepts (in the context).",
      "When the user wants a different look or attaches an inspiration photo, return matching colours as hex.",
    );
    json.push(', "wall"?: "#rrggbb", "floor"?: "#rrggbb", "accent"?: "#rrggbb"');
  }
  json.push("}.");
  return [...base, json.join("")].join(" ");
}

const CONCEPT_IDS = ["warm-minimal", "coastal", "terracotta", "urban"];

function systemPrompt(task: string, lang: string): string {
  const language = lang === "ar" ? "Arabic" : "English";
  if (task === "draft") {
    return `You write short, warm, practical website copy for Architectly, a home-finishing planning service for apartment owners. Write in ${language}. Return JSON only: {"reply": "<the page text, 2-4 short paragraphs, plain text>"}.`;
  }
  return [
    "You are the Architectly finishing assistant. You help apartment owners finish their homes: interior concept, colours and materials, room measurements, the order of finishing work, material quantities, buying advice, and tips.",
    `Always answer in ${language}, in under 120 words, practical and friendly. Never invent prices or brand-specific claims; suggest checking with suppliers or an advisor for safety-critical electrical, gas or structural work.`,
    "The user's current project is in the context JSON: concept colours; rooms with type (living, bedroom, kitchen, bathroom, dining, corridor, balcony), dimensions in metres and placed furniture/fixtures/appliances; their finishing choices (apartment state, finishing level, floor types, waterproofing, ceilings, paint, windows, toilet type, water heater, AC, countertop); and the 15 plan stages in trade order (inspection and design, partitions and non-structural changes, electrical first fix, plumbing first fix, door frames, plastering, waterproofing wet rooms with a 48-hour flood test, ceilings and gypsum, paint preparation, floors and wall tiles, windows and door leaves, final paint, electrical finishing, plumbing finishing with kitchen and gas, cleaning and handover). Use them to tailor advice. For budgets, give only planning ranges (2026 Egyptian market guides: economy about 3,000–5,000 EGP per net m², lux 4,500–8,000, super lux 6,500–12,000, ultra lux from 9,000, plus a 10–15% contingency; furniture, appliances, AC and often kitchen units are excluded) and advise a site visit and priced bill of quantities.",
    `If the user asks to change the look, you may also return new colours as hex (wall, floor, accent) or one conceptId from ${CONCEPT_IDS.join(", ")}.`,
    'Return JSON only: {"reply": string, "wall"?: "#rrggbb", "floor"?: "#rrggbb", "accent"?: "#rrggbb", "conceptId"?: string}.',
  ].join(" ");
}

function parse(text: string): Record<string, unknown> {
  const m = text.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const j = JSON.parse(m[0]) as Record<string, unknown>;
      if (typeof j.reply === "string" && j.reply.trim()) return j;
    } catch { /* fall through */ }
  }
  return { reply: text.replace(/```(json)?/g, "").trim() };
}

async function openAiCompatible(url: string, key: string, model: string, messages: unknown[], maxTokens: number): Promise<string> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, temperature: 0.4, max_tokens: maxTokens, messages }),
  });
  if (!r.ok) throw new Error(`provider ${r.status}`);
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content ?? "";
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  // Only accept calls from this site's own pages.
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return Response.json({ error: "forbidden" }, { status: 403 });
  let body: Body;
  try { body = (await request.json()) as Body; } catch { return Response.json({ error: "bad_request" }, { status: 400 }); }
  const message = String(body.message ?? "").slice(0, 2000).trim();
  if (!message) return Response.json({ error: "empty" }, { status: 400 });
  const lang = body.lang === "ar" ? "ar" : "en";
  const task = body.task === "draft" ? "draft" : body.task === "dock" ? "dock" : "guide";
  const system = task === "dock" ? dockPrompt(String(body.section ?? "concept"), lang) : systemPrompt(task, lang);
  const user = `Context: ${JSON.stringify(body.context ?? {}).slice(0, task === "dock" ? 7000 : 4000)}\n\nUser: ${message}`;
  const image = typeof body.image === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(body.image) && body.image.length < 2_000_000 ? body.image : undefined;

  try {
    const { text } = await complete(env, system, user, image, task === "dock" ? 1200 : 700);
    return Response.json(parse(text));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return Response.json({ error: msg === "no_provider" ? "no_provider" : "provider_failed" }, { status: msg === "no_provider" ? 503 : 502 });
  }
};

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const p = provider(env);
  if (!p) return Response.json({ ok: false, provider: null, hint: "Add a Workers AI binding named AI (Settings > Bindings), or a GROQ_API_KEY / GEMINI_API_KEY secret, then redeploy." }, { status: 503 });
  if (new URL(request.url).searchParams.get("test") !== "1") return Response.json({ ok: true, provider: p.name, models: p.models });
  const started = Date.now();
  try {
    const { text, model } = await complete(env, 'Reply with JSON only: {"reply": "<one short sentence>"}', "Say hello to a new homeowner in English and Arabic.");
    return Response.json({ ok: true, provider: p.name, model, ms: Date.now() - started, sample: parse(text) });
  } catch (e) {
    return Response.json({ ok: false, provider: p.name, models: p.models, error: e instanceof Error ? e.message.slice(0, 300) : "failed" }, { status: 502 });
  }
};
