import { cloudEnabled, useAuth } from "@/lib/cloud";
import { useCloudSync } from "@/lib/cloud-sync";
import { useMarketSync } from "@/lib/market-sync";

/** Admin tab: everyone without Supabase (device-only); admins only with it. */
export function useCanEdit(): boolean {
  const isAdmin = useAuth((s) => !!s.profile?.isAdmin);
  return !cloudEnabled || isAdmin;
}

/** Called once by the app shell: starts project and marketplace sync, reports admin access. */
export function useShellAuth(): { canEdit: boolean } {
  useCloudSync();
  useMarketSync();
  return { canEdit: useCanEdit() };
}
