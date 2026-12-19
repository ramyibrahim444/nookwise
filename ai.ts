// Client for the optional AI assistant endpoint (functions/api/assistant.ts).
// When the site runs without that endpoint, every call rejects and the UI
// falls back to the rule-based guide.
import type { Lang } from "@/lib/nook-i18n";

export interface AiAnswer {
  reply: string;
  wall?: string;
  floor?: string;
  accent?: string;
  conceptId?: string;
}

export async function askAssistant(body: { task: "guide" | "draft"; message: string; lang: Lang; context: unknown }): Promise<AiAnswer> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Assistant unavailable (${res.status})`);
    const data = (await res.json()) as Partial<AiAnswer>;
    if (typeof data.reply !== "string" || !data.reply.trim()) throw new Error("Empty answer");
    const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
    return { reply: data.reply.slice(0, 4000), wall: hex(data.wall), floor: hex(data.floor), accent: hex(data.accent), conceptId: typeof data.conceptId === "string" ? data.conceptId : undefined };
  } finally {
    clearTimeout(timer);
  }
}
