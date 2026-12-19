// Small keyboard-shortcut helpers: a shortcut registered with a scope fires only
// while focus (or the last pointer press) is inside that scope's element.
import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent } from "react";

export interface ShortcutScope {
  readonly name: string;
  readonly kind: "local";
  readonly token: symbol;
  readonly bindings: {
    onFocusCapture: (event: FocusEvent<HTMLElement>) => void;
    onPointerDownCapture: (event: PointerEvent<HTMLElement>) => void;
  };
  readonly containsActiveElement: boolean;
}

export interface AppShortcutOptions { enabled?: boolean; scope?: ShortcutScope; preventDefault?: boolean }

let active: { token: symbol; el: HTMLElement } | null = null;
const listeners = new Set<() => void>();

if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (e) => {
    if (active && !(e.target instanceof Node && active.el.contains(e.target))) { active = null; listeners.forEach((f) => f()); }
  }, true);
}

export function useShortcutScope(name: string): ShortcutScope {
  const token = useRef(Symbol(name)).current;
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); if (active?.token === token) active = null; };
  }, [token]);
  const activate = useCallback((e: { currentTarget: HTMLElement }) => { active = { token, el: e.currentTarget }; listeners.forEach((f) => f()); }, [token]);
  const isActive = active?.token === token;
  return useMemo(() => ({ name, kind: "local" as const, token, bindings: { onFocusCapture: activate, onPointerDownCapture: activate }, containsActiveElement: isActive }), [name, token, activate, isActive]);
}

const ALIASES: Record<string, string> = { left: "arrowleft", right: "arrowright", up: "arrowup", down: "arrowdown", del: "delete", esc: "escape" };

function matches(binding: string, e: KeyboardEvent): boolean {
  const parts = binding.toLowerCase().split("+");
  const key = ALIASES[parts[parts.length - 1]] ?? parts[parts.length - 1];
  const shift = parts.includes("shift");
  return e.key.toLowerCase() === key && e.shiftKey === shift && !e.ctrlKey && !e.metaKey && !e.altKey;
}

export function useAppShortcut(keys: string | readonly string[], callback: (event: KeyboardEvent) => void, options: AppShortcutOptions = {}): void {
  const cb = useRef(callback);
  useEffect(() => { cb.current = callback; });
  const list = typeof keys === "string" ? [keys] : keys;
  const sig = list.join("|");
  const { enabled = true, scope } = options;
  const token = scope?.token;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (token && active?.token !== token) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (!sig.split("|").some((b) => matches(b, e))) return;
      e.preventDefault();
      cb.current(e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, token, sig]);
}
