// Keeps the browser store and the Supabase backend in step when cloud is on.
import { useEffect } from "react";
import { toast } from "sonner";
import { cloudEnabled, loadProfile, loadProject, loadSiteContent, saveProject, saveSiteContent, useAuth } from "@/lib/cloud";
import type { SiteContent } from "@/lib/nook-data";
import { upgradeAnswers, upgradeCustom, upgradePlans, upgradeRoom, upgradeViews, useNook, type NookData } from "@/lib/nook-store";
import { ensurePlans } from "@/lib/fp-rooms";
import { cleanOverrides } from "@/lib/pricing-config";
import { setCustomItems } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import { translate } from "@/lib/nook-i18n";

const tr = (k: "cloud.loadFail" | "cloud.saveFail" | "cloud.contentFail") => translate(useNook.getState().lang, k);

// Everything about the owner's home travels with the account: rooms, floor plans, views, mode and price overrides.
const SYNCED = ["lang", "conceptId", "wall", "floor", "accent", "rooms", "done", "answers", "custom", "unitType", "views", "activeView", "plans", "mode", "pricing", "started"] as const;
type ProjectData = Pick<NookData, (typeof SYNCED)[number]>;

const projectOf = (d: NookData): ProjectData => ({
  lang: d.lang, conceptId: d.conceptId, wall: d.wall, floor: d.floor, accent: d.accent, rooms: d.rooms, done: d.done, answers: d.answers, custom: d.custom,
  unitType: d.unitType, views: d.views, activeView: d.activeView, plans: d.plans, mode: d.mode, pricing: d.pricing, started: d.started,
});

let loadedFor: string | null = null;

export async function pullProject() {
  const s = useAuth.getState().session;
  if (!s) return;
  const remote = await loadProject<ProjectData>();
  loadedFor = s.userId;
  if (remote && Array.isArray(remote.rooms)) {
    const custom = upgradeCustom(remote.custom);
    setCustomItems(custom);
    const lang = remote.lang === "ar" ? "ar" : "en";
    const rooms = remote.rooms.map(upgradeRoom).filter((r): r is Room => r !== null);
    // Rooms and plans are kept consistent (homes saved before floor plans get one).
    const ensured = ensurePlans(rooms, upgradePlans(remote.plans), lang);
    useNook.getState().update((d) => ({
      ...d, ...remote, rooms: ensured.rooms, plans: ensured.plans, custom, answers: upgradeAnswers(remote.answers) ?? d.answers,
      mode: remote.mode === "expert" ? "expert" : "simple", pricing: cleanOverrides(remote.pricing), views: Array.isArray(remote.views) ? upgradeViews(remote.views) : d.views,
    }));
  } else {
    await saveProject(projectOf(useNook.getState()));
  }
}

export function useCloudSync() {
  const userId = useAuth((s) => s.session?.userId ?? null);

  // Public site content, once per load.
  useEffect(() => {
    if (!cloudEnabled) return;
    loadSiteContent<SiteContent>()
      .then((c) => {
        if (c.en || c.ar) useNook.getState().update((d) => ({ ...d, ...(c.en && { content: c.en }), ...(c.ar && { contentAr: c.ar }) }));
      })
      .catch(() => { /* keep built-in content */ });
  }, []);

  // Signed-in user's profile and project.
  useEffect(() => {
    if (!cloudEnabled || !userId) return;
    loadProfile()
      .then(() => (loadedFor === userId ? undefined : pullProject()))
      .catch(() => toast.error(tr("cloud.loadFail")));
  }, [userId]);

  // Push changes: the project for every signed-in user, site content for admins.
  useEffect(() => {
    if (!cloudEnabled) return;
    let projTimer: ReturnType<typeof setTimeout> | undefined;
    let contentTimer: ReturnType<typeof setTimeout> | undefined;
    const unsub = useNook.subscribe((next, prev) => {
      const { session, profile } = useAuth.getState();
      if (!session || loadedFor !== session.userId) return;
      const changed = SYNCED.some((k) => next[k] !== prev[k]);
      if (changed) {
        clearTimeout(projTimer);
        projTimer = setTimeout(() => {
          saveProject(projectOf(useNook.getState())).catch(() => toast.error(tr("cloud.saveFail")));
        }, 1200);
      }
      if (profile?.isAdmin && (next.content !== prev.content || next.contentAr !== prev.contentAr)) {
        const lang = next.content !== prev.content ? "en" : "ar";
        clearTimeout(contentTimer);
        contentTimer = setTimeout(() => {
          const st = useNook.getState();
          saveSiteContent(lang, lang === "en" ? st.content : st.contentAr).catch(() => toast.error(tr("cloud.contentFail")));
        }, 1200);
      }
    });
    return () => { unsub(); clearTimeout(projTimer); clearTimeout(contentTimer); };
  }, []);
}
