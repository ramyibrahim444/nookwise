// Keeps the browser store and the Supabase backend in step when cloud is on.
import { useEffect } from "react";
import { toast } from "sonner";
import { cloudEnabled, loadProfile, loadProject, loadSiteContent, saveProject, saveSiteContent, useAuth } from "@/lib/cloud";
import type { SiteContent } from "@/lib/nook-data";
import { upgradeAnswers, upgradeCustom, upgradeRoom, useNook, type NookData } from "@/lib/nook-store";
import { setCustomItems } from "@/lib/nook-catalog";
import type { Room } from "@/lib/nook-data";
import { translate } from "@/lib/nook-i18n";

const tr = (k: "cloud.loadFail" | "cloud.saveFail" | "cloud.contentFail") => translate(useNook.getState().lang, k);

type ProjectData = Pick<NookData, "lang" | "conceptId" | "wall" | "floor" | "accent" | "rooms" | "done" | "answers" | "custom">;

const projectOf = (d: NookData): ProjectData => ({ lang: d.lang, conceptId: d.conceptId, wall: d.wall, floor: d.floor, accent: d.accent, rooms: d.rooms, done: d.done, answers: d.answers, custom: d.custom });

let loadedFor: string | null = null;

export async function pullProject() {
  const s = useAuth.getState().session;
  if (!s) return;
  const remote = await loadProject<ProjectData>();
  loadedFor = s.userId;
  if (remote && Array.isArray(remote.rooms)) {
    const custom = upgradeCustom(remote.custom);
    setCustomItems(custom);
    const rooms = remote.rooms.map(upgradeRoom).filter((r): r is Room => r !== null);
    useNook.getState().update((d) => ({ ...d, ...remote, rooms, custom, answers: upgradeAnswers(remote.answers) ?? d.answers }));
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
      const changed = (["lang", "conceptId", "wall", "floor", "accent", "rooms", "done", "answers", "custom"] as const).some((k) => next[k] !== prev[k]);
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
