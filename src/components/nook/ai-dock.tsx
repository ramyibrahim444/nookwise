import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import { Bot, Check, Download, ImagePlus, Loader2, MessageCircle, Send, Sparkles, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AI_LIVE, askDock, renderPicture, type AiSection, type DockActions } from "@/lib/nook-ai";
import { msgId, useDock, type DockMsg } from "@/lib/nook-dock";
import { pick, roomTypeLabel } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

export interface DockPrompt { label: readonly [string, string]; text: readonly [string, string]; picture?: boolean }

interface Props {
  section: AiSection;
  /** Window name shown in the header, e.g. "Rooms". */
  title: readonly [string, string];
  /** What the window is focused on now, e.g. "Kitchen 1". */
  subject: string;
  prompts: DockPrompt[];
  /** Live snapshot of this window's content, sent with every question. */
  context: () => unknown;
  room?: { width: number; length: number };
  /** Applies suggested changes; returns an undo function. */
  apply: (a: DockActions) => (() => void) | null | Promise<(() => void) | null>;
  rules: (message: string, hasImage: boolean) => { reply: string; actions: DockActions };
  /** Builds the picture prompt; when absent, the Picture mode is hidden. */
  picturePrompt?: (userText: string, fromPhoto: boolean) => string;
  /** Reference image of the current 3D view. */
  snapshot?: () => string | null;
}

const TX = {
  open: ["Ask AI about this", "اسأل الذكاء الاصطناعي هنا"],
  openRules: ["Ask the guide", "اسأل المرشد"],
  ai: ["AI assistant", "مساعد بالذكاء الاصطناعي"],
  rules: ["Rule-based guide", "مرشد وفق قواعد"],
  about: ["Looking at", "يتابع"],
  close: ["Close", "إغلاق"],
  clear: ["Clear chat", "مسح المحادثة"],
  ph: ["Ask about what's on screen…", "اسأل عن المعروض أمامك…"],
  phPic: ["Describe the look you want…", "صف الشكل الذي تريده…"],
  send: ["Send", "إرسال"],
  attach: ["Attach a photo or drawing", "أرفق صورة أو رسمًا"],
  removeImg: ["Remove photo", "إزالة الصورة"],
  modeAsk: ["Answer", "إجابة"],
  modePic: ["Picture", "صورة"],
  apply: ["Apply", "تطبيق"],
  applied: ["Applied", "تم التطبيق"],
  undo: ["Undo", "تراجع"],
  undone: ["Undone", "تم التراجع"],
  download: ["Download picture", "تحميل الصورة"],
  thinking: ["Thinking…", "جارٍ التفكير…"],
  painting: ["Creating the picture — this can take up to a minute…", "جارٍ إنشاء الصورة — قد يستغرق دقيقة…"],
  noPic: ["Realistic pictures need the AI service, which isn't connected in this version. In the hosted version this button creates a photo-like render of your room.", "الصور الواقعية تحتاج خدمة الذكاء الاصطناعي، وهي غير متصلة في هذه النسخة. في النسخة المستضافة ينشئ هذا الزر صورة واقعية لغرفتك."],
  picFail: ["The picture couldn't be created right now (the free daily allowance may be used up). Try again later.", "تعذّر إنشاء الصورة الآن (ربما انتهى الرصيد المجاني اليومي). حاول لاحقًا."],
  aiFail: ["The AI didn't answer, so this is a rule-based answer.", "لم يرد الذكاء الاصطناعي، وهذه إجابة وفق قواعد."],
  badImg: ["Use a JPG, PNG or WebP image under 12 MB.", "استخدم صورة JPG أو PNG أو WebP أقل من ١٢ ميجابايت."],
  hello: ["I can see this window. Ask a question, attach a photo or drawing, or pick a suggestion below.", "أرى محتوى هذه النافذة. اسأل سؤالًا، أو أرفق صورة أو رسمًا، أو اختر اقتراحًا بالأسفل."],
  helloRules: ["I give quick rule-based help for this window. Pick a suggestion or type a question.", "أقدّم مساعدة سريعة وفق قواعد لهذه النافذة. اختر اقتراحًا أو اكتب سؤالًا."],
} as const;

function actionLines(a: DockActions, lang: "en" | "ar"): string[] {
  const out: string[] = [];
  if (a.layout) out.push(pick(lang, [`Place ${a.layout.length} items in this room`, `وضع ${a.layout.length} قطع في الغرفة`]));
  if (a.room) {
    const r = a.room;
    const dims = r.width && r.length ? `${r.width} × ${r.length} m` : "";
    out.push(pick(lang, [`Set the room${r.type ? ` to ${roomTypeLabel(r.type, "en")}` : ""} ${dims}${r.height ? `, height ${r.height} m` : ""}`, `ضبط الغرفة${r.type ? ` كـ${roomTypeLabel(r.type, "ar")}` : ""} ${dims.replace("m", "م")}${r.height ? `، الارتفاع ${r.height} م` : ""}`]));
  }
  if (a.rooms) out.push(pick(lang, [`Add ${a.rooms.length} rooms: ${a.rooms.map((r) => `${r.name} ${r.width}×${r.length}`).join(", ")}`, `إضافة ${a.rooms.length} غرف: ${a.rooms.map((r) => `${r.name} ${r.width}×${r.length}`).join("، ")}`]));
  if (a.colors) out.push(pick(lang, ["Apply new colours", "تطبيق ألوان جديدة"]));
  if (a.answers) out.push(pick(lang, [`Update ${Object.keys(a.answers).length} finishing choices`, `تحديث ${Object.keys(a.answers).length} من اختيارات التشطيب`]));
  return out;
}

/** Floating assistant that answers about the window it's opened from. */
export function AiDock({ section, title, subject, prompts, context, room, apply, rules, picturePrompt, snapshot }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX) => pick(lang, TX[k]);
  const { open, setOpen, push, patch, clear } = useDock();
  const log = useDock((s) => s.logs[section]);
  const pending = useDock((s) => s.pending);
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [mode, setMode] = useState<"ask" | "picture">("ask");
  const [busy, setBusy] = useState<null | "ask" | "picture">(null);
  const [err, setErr] = useState<string | null>(null);
  const [inView, setInView] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /** Downscale a picture to a JPEG data URL no larger than max on its long side. */
  const shrinkImage = async (src: string | Blob, max: number, quality = 0.85): Promise<string> => {
    const blob = typeof src === "string" ? await (await fetch(src)).blob() : src;
    const bmp = await createImageBitmap(blob);
    try {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const off = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
      off.getContext("2d")?.drawImage(bmp, 0, 0, off.width, off.height);
      const out = await off.convertToBlob({ type: "image/jpeg", quality });
      return await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error("read_failed"));
        r.readAsDataURL(out);
      });
    } finally {
      bmp.close();
    }
  };
  const endRef = useRef<HTMLDivElement>(null);
  const canPicture = !!picturePrompt;

  // Show the launcher only while the studio is on screen.
  useEffect(() => {
    const el = document.getElementById("studio");
    if (!el || typeof IntersectionObserver === "undefined") { setInView(true); return; }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [log.length, busy]);

  const addImage = async (f: File | undefined | null) => {
    setErr(null);
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/.test(f.type) || f.size > 12 * 1024 * 1024) { setErr(tx("badImg")); return; }
    try { setImage(await shrinkImage(f, 768)); } catch { setErr(tx("badImg")); }
  };

  const run = async (raw: string, asPicture: boolean, img: string | null) => {
    const msg = raw.trim() || (asPicture ? pick(lang, ["Make it look real", "اجعلها واقعية"]) : "");
    if (!msg && !img) return;
    push(section, { id: msgId(), who: "you", text: msg, image: img ?? undefined });
    setText("");
    setImage(null);
    if (asPicture) {
      if (!AI_LIVE || !picturePrompt) { push(section, { id: msgId(), who: "guide", text: tx("noPic") }); return; }
      setBusy("picture");
      try {
        const ref = img ?? snapshot?.() ?? null;
        const small = ref ? await shrinkImage(ref, 500, 0.88) : undefined;
        const out = await renderPicture({ prompt: picturePrompt(msg, !!img), image: small, lang });
        push(section, { id: msgId(), who: "ai", text: pick(lang, ["Here's a realistic take on it. It's an impression, not exact measurements.", "هذه صورة واقعية تقريبية، وليست مقاسات دقيقة."]), picture: out.image });
      } catch {
        push(section, { id: msgId(), who: "guide", text: tx("picFail"), error: true });
      } finally {
        setBusy(null);
      }
      return;
    }
    setBusy("ask");
    const history = log.slice(-6).map((m) => ({ who: m.who, text: m.text.slice(0, 500) }));
    try {
      const a = await askDock({ section, message: msg || pick(lang, ["What can you tell from this picture?", "ماذا تستنتج من هذه الصورة؟"]), image: img ?? undefined, lang, context: { ...(context() as object), history }, room });
      push(section, { id: msgId(), who: "ai", text: a.reply, actions: Object.keys(a.actions).length ? a.actions : undefined });
    } catch {
      const r = rules(msg, !!img);
      push(section, { id: msgId(), who: "guide", text: AI_LIVE ? `${r.reply}\n\n${tx("aiFail")}` : r.reply, actions: Object.keys(r.actions).length ? r.actions : undefined });
    } finally {
      setBusy(null);
    }
  };

  // Requests from buttons elsewhere in this window (e.g. "Realistic picture").
  const runRef = useRef(run);
  useEffect(() => { runRef.current = run; });
  useEffect(() => {
    if (!pending || pending.section !== section) return;
    const p = useDock.getState().take();
    if (p) void runRef.current(p.text, p.picture, null);
  }, [pending, section]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    void run(text, mode === "picture", image);
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/"));
    if (f) { e.preventDefault(); void addImage(f); }
  };
  const doApply = async (m: DockMsg) => {
    if (!m.actions) return;
    const res = apply(m.actions);
    const undo = res instanceof Promise ? await res : res;
    if (res instanceof Promise && !undo) return; // the owner declined (e.g. sizes not confirmed)
    patch(section, m.id, { state: "applied", undo: undo ?? undefined });
  };
  const doUndo = (m: DockMsg) => {
    m.undo?.();
    patch(section, m.id, { state: "undone", undo: undefined });
  };

  const sectionName = pick(lang, title);

  if (!open) {
    if (!inView) return null;
    return (
      <Button onClick={() => setOpen(true)} className="fixed end-4 bottom-[calc(var(--nav-h,0px)+env(safe-area-inset-bottom)+1rem)] z-40 h-12 rounded-full px-5 shadow-xl max-sm:px-4" aria-label={`${AI_LIVE ? tx("open") : tx("openRules")}: ${sectionName}`}>
        {AI_LIVE ? <Sparkles className="size-4" /> : <MessageCircle className="size-4" />}
        <span>{AI_LIVE ? tx("open") : tx("openRules")}</span>
        <span className="hidden rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs sm:inline">{sectionName}</span>
      </Button>
    );
  }

  return (
    <aside
      aria-label={`${AI_LIVE ? tx("ai") : tx("rules")} — ${sectionName}`}
      className="fixed z-50 flex flex-col overflow-hidden border bg-background shadow-2xl max-sm:inset-x-0 max-sm:top-0 max-sm:bottom-0 max-sm:pt-[env(safe-area-inset-top)] max-sm:pb-[env(safe-area-inset-bottom)] sm:end-4 sm:bottom-[calc(var(--nav-h,0px)+1rem)] sm:h-[min(40rem,calc(100dvh-var(--nav-h,0px)-6rem))] sm:w-[min(27rem,calc(100vw-2rem))] sm:rounded-2xl"
    >
      <header className="flex items-start gap-2 border-b bg-muted/50 px-4 py-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Bot className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight">{sectionName}</p>
          <p className="truncate text-xs text-muted-foreground">{tx("about")}: {subject} · {AI_LIVE ? tx("ai") : tx("rules")}</p>
        </div>
        <Button size="icon" variant="ghost" className="size-8" aria-label={tx("clear")} title={tx("clear")} onClick={() => clear(section)}><Trash2 className="size-4" /></Button>
        <Button size="icon" variant="ghost" className="size-8" aria-label={tx("close")} onClick={() => setOpen(false)}><X className="size-4" /></Button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm" aria-live="polite">
        <p className="rounded-xl bg-muted px-3 py-2 text-muted-foreground">{AI_LIVE ? tx("hello") : tx("helloRules")}</p>
        {log.map((m) => (
          <div key={m.id} className={cn("flex flex-col gap-1.5", m.who === "you" ? "items-end" : "items-start")}>
            {m.image && <img src={m.image} alt={pick(lang, ["Your photo", "صورتك"])} className="max-h-40 rounded-lg border" />}
            {m.text && (
              <p className={cn("max-w-[92%] rounded-xl px-3 py-2 whitespace-pre-wrap", m.who === "you" ? "bg-primary text-primary-foreground" : m.error ? "bg-destructive/10" : "bg-muted")}>
                {m.text}
              </p>
            )}
            {m.picture && (
              <figure className="w-full space-y-1">
                <img src={m.picture} alt={pick(lang, ["Realistic picture of the room", "صورة واقعية للغرفة"])} className="w-full rounded-lg border" />
                <a href={m.picture} download={`architectly-${section}.png`} className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline">
                  <Download className="size-3.5" /> {tx("download")}
                </a>
              </figure>
            )}
            {m.actions && (
              <div className="w-full max-w-[92%] space-y-2 rounded-xl border bg-card p-3">
                <ul className="list-disc space-y-0.5 ps-4 text-xs">{actionLines(m.actions, lang).map((l) => <li key={l}>{l}</li>)}</ul>
                {m.actions.colors && (
                  <div className="flex gap-1">{Object.values(m.actions.colors).filter(Boolean).map((c) => <span key={c} className="size-5 rounded-full border" style={{ background: c }} title={c} />)}</div>
                )}
                {m.state === "applied" ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-primary"><Check className="size-3.5" /> {tx("applied")}</span>
                    {m.undo && <Button size="sm" variant="ghost" onClick={() => doUndo(m)}><Undo2 className="size-3.5" /> {tx("undo")}</Button>}
                  </div>
                ) : m.state === "undone" ? (
                  <span className="text-xs text-muted-foreground">{tx("undone")}</span>
                ) : (
                  <Button size="sm" onClick={() => doApply(m)}><Check className="size-3.5" /> {tx("apply")}</Button>
                )}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <p className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> {busy === "picture" ? tx("painting") : tx("thinking")}</p>
        )}
        <div ref={endRef} />
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-t px-3 pt-2 pb-1">
        {prompts.map((p) => (
          <button
            key={p.label[0]}
            type="button"
            disabled={!!busy}
            onClick={() => void run(pick(lang, p.text), !!p.picture, image)}
            className="shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50"
          >
            {p.picture && <Sparkles className="me-1 inline size-3" aria-hidden="true" />}{pick(lang, p.label)}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-2 px-3 pt-1 pb-3">
        {image && (
          <div className="relative w-fit">
            <img src={image} alt={pick(lang, ["Attached photo", "الصورة المرفقة"])} className="h-16 rounded-md border" />
            <button type="button" aria-label={tx("removeImg")} onClick={() => setImage(null)} className="absolute -end-2 -top-2 grid size-5 place-items-center rounded-full bg-foreground text-background"><X className="size-3" /></button>
          </div>
        )}
        {err && <p role="alert" className="text-xs text-destructive">{err}</p>}
        {canPicture && (
          <div className="inline-flex rounded-full border p-0.5 text-xs" role="radiogroup" aria-label={pick(lang, ["Reply type", "نوع الرد"])}>
            {(["ask", "picture"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={cn("rounded-full px-3 py-1", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                {m === "ask" ? tx("modeAsk") : <><Sparkles className="me-1 inline size-3" aria-hidden="true" />{tx("modePic")}</>}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => { void addImage(e.target.files?.[0]); e.target.value = ""; }} />
          <Button type="button" size="icon" variant="outline" aria-label={tx("attach")} title={tx("attach")} onClick={() => fileRef.current?.click()}><ImagePlus className="size-4" /></Button>
          <label className="sr-only" htmlFor={`dock-input-${section}`}>{mode === "picture" ? tx("phPic") : tx("ph")}</label>
          <Input
            id={`dock-input-${section}`}
            value={text}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
            placeholder={mode === "picture" ? tx("phPic") : tx("ph")}
            className="flex-1"
          />
          <Button type="submit" size="icon" disabled={!!busy || (!text.trim() && !image && mode === "ask")} aria-label={tx("send")}><Send className="size-4" /></Button>
        </div>
      </form>
    </aside>
  );
}
