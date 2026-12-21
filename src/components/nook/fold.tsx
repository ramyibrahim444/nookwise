import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pick } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { useFolds } from "@/lib/fold-store";
import { cn } from "@/lib/utils";

/** A studio section that opens and closes from its title. */
export function Fold({ id, title, hint, icon: Icon, actions, children, defaultOpen = true, className, titleId, size = "lg" }: {
  id: string; title: ReactNode; hint?: ReactNode; icon?: LucideIcon; actions?: ReactNode; children: ReactNode;
  defaultOpen?: boolean; className?: string; titleId?: string; size?: "lg" | "sm";
}) {
  const open = useFolds((s) => s.open[id] ?? defaultOpen);
  const set = useFolds((s) => s.set);
  const jump = useFolds((s) => (s.jump?.id === id ? s.jump.n : 0));
  const landed = useFolds((s) => s.landed);
  const ref = useRef<HTMLElement>(null);
  const tid = titleId ?? `${id}-title`;
  // Reached from a jump link: bring the section into view and put focus on its title
  // (a moment later, so it wins over a step change scrolling the page to the top).
  useEffect(() => {
    if (!jump) return;
    const t = setTimeout(() => {
      const el = ref.current;
      if (el) {
        el.scrollIntoView?.({ behavior: "smooth", block: "start" });
        el.querySelector<HTMLButtonElement>("h3 button")?.focus({ preventScroll: true });
      }
      landed();
    }, 120);
    return () => clearTimeout(t);
  }, [jump, landed]);
  return (
    <section ref={ref} aria-labelledby={tid} data-fold={id} className={cn("rounded-xl border bg-card", className)}>
      <div className={cn("flex flex-wrap items-center gap-2", size === "lg" ? "px-4 py-3" : "px-3 py-2")}>
        <h3 id={tid} className={cn("min-w-0 flex-1", size === "lg" ? "font-display text-xl" : "text-sm font-semibold")}>
          <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => set(id, !open)}
            className="flex w-full items-center gap-2 rounded-md text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
            {Icon && <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />}
            <span className="min-w-0 flex-1">{title}</span>
            <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
          </button>
        </h3>
        {open && actions}
      </div>
      {open && (
        <div id={`${id}-body`} className={cn("space-y-4 border-t", size === "lg" ? "p-4" : "p-3")}>
          {hint && <p className="max-w-prose text-sm text-muted-foreground">{hint}</p>}
          {children}
        </div>
      )}
    </section>
  );
}

/** "Expand all" and "Collapse all" for a group of sections. */
export function FoldAll({ ids, className }: { ids: string[]; className?: string }) {
  const lang = useLang();
  const setAll = useFolds((s) => s.setAll);
  return (
    <div className={cn("flex gap-1", className)}>
      <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setAll(ids, true)}><ChevronsUpDown className="size-4" /> {pick(lang, ["Expand all", "افتح الكل"])}</Button>
      <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setAll(ids, false)}><ChevronsDownUp className="size-4" /> {pick(lang, ["Collapse all", "اقفل الكل"])}</Button>
    </div>
  );
}

export interface FoldLink { id: string; icon: LucideIcon; text: string; strong?: boolean }

/**
 * Shortcuts to the sections below (kept at the top while you scroll on wide screens):
 * each opens its section and scrolls to it. The first, marked strong, is the main task.
 */
export function FoldNav({ label, links, more = [], className }: { label: string; links: FoldLink[]; more?: string[]; className?: string }) {
  const lang = useLang();
  const reveal = useFolds((s) => s.reveal);
  const setAll = useFolds((s) => s.setAll);
  const ids = [...links.map((l) => l.id), ...more];
  return (
    <nav aria-label={label} className={cn("rounded-xl border bg-background/95 p-1.5 shadow-sm backdrop-blur lg:sticky lg:top-[calc(var(--hdr,4rem)+0.5rem)] lg:z-20", className)}>
      <div className="flex items-start gap-1">
        <ul className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <li key={l.id}>
                <button type="button" onClick={() => reveal(l.id)} aria-controls={`${l.id}-body`}
                  className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                    l.strong ? "bg-primary text-primary-foreground hover:bg-primary/90" : "text-foreground hover:bg-muted")}>
                  <Icon className="size-4 shrink-0" aria-hidden="true" /> {l.text}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex shrink-0 gap-0.5 border-s ps-1">
          {([[true, ChevronsUpDown, ["Expand all", "افتح الكل"]], [false, ChevronsDownUp, ["Collapse all", "اقفل الكل"]]] as const).map(([v, Icon, t]) => (
            <Button key={String(v)} size="icon" variant="ghost" className="size-8" title={pick(lang, t)} onClick={() => setAll(ids, v)}>
              <Icon className="size-4" aria-hidden="true" /><span className="sr-only">{pick(lang, t)}</span>
            </Button>
          ))}
        </div>
      </div>
    </nav>
  );
}
