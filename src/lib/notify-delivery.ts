import { cloudEnabled, CloudError, sendNotification } from "@/lib/cloud";
import type { Account, AppNotification, ChannelStatus, NotifyChannel } from "@/lib/market-data";

// Email, WhatsApp and SMS go through the Worker (/api/notify), which checks that
// the sender is signed in and really linked to the job, offer or request, then
// sends with the messaging keys set in Cloudflare. Without the keys (or without
// the shared database) the channels are recorded as simulated.
export const deliveryMode: "simulated" | "server" = cloudEnabled ? "server" : "simulated";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function deliverExternal(n: AppNotification, _to: Account | null): Promise<Partial<Record<NotifyChannel, ChannelStatus>> | null> {
  void _to;
  const pending = (Object.entries(n.channels) as [NotifyChannel, ChannelStatus][]).filter(([, st]) => st === "pending").map(([c]) => c);
  if (!pending.length) return null;
  if (!cloudEnabled) return Object.fromEntries(pending.map((c) => [c, "simulated"])) as Partial<Record<NotifyChannel, ChannelStatus>>;
  // The record it is about is saved a moment later; retry while the server can't see it yet.
  for (const delay of [2500, 6000, 15000]) {
    await wait(delay);
    try {
      const res = await sendNotification({ notification: n, channels: pending });
      if (!res) return Object.fromEntries(pending.map((c) => [c, "failed"])) as Partial<Record<NotifyChannel, ChannelStatus>>;
      return res as Partial<Record<NotifyChannel, ChannelStatus>>;
    } catch (e) {
      if (!(e instanceof CloudError)) break;
    }
  }
  return Object.fromEntries(pending.map((c) => [c, "failed"])) as Partial<Record<NotifyChannel, ChannelStatus>>;
}
