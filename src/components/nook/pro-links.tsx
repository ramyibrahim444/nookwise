import { useMemo } from "react";
import { ArrowRight, Send, Users } from "lucide-react";
import { SvcIcon } from "@/components/nook/market-ui";
import { listedProviders, providerServices } from "@/lib/market-data";
import { useMarket, useMe } from "@/lib/market-store";
import type { Section } from "@/lib/nook-brands";
import { pick } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { findPros, postRequest } from "@/lib/nook-ui";
import { cn } from "@/lib/utils";

/**
 * "Hire for this" links: the services an admin linked to this plan step, room
 * section or screen, each with how many listed providers offer it. Clicking
 * opens the marketplace filtered to that service.
 */
export function ProLinks({ step, sections, spot, className, title }: { step?: string; sections?: Section[]; spot?: "concept" | "rooms"; className?: string; title?: [string, string] }) {
  const lang = useLang();
  const me = useMe();
  const services = useMarket((s) => s.services);
  const accounts = useMarket((s) => s.accounts);
  const secKey = (sections ?? []).join(",");
  const rows = useMemo(() => {
    const secs = secKey ? secKey.split(",") : [];
    const providers = listedProviders({ accounts });
    return services
      .filter((s) => s.active && ((step && s.steps.includes(step)) || (secs.length && s.sections.some((x) => secs.includes(x))) || (spot && s.spots.includes(spot))))
      .sort((a, b) => a.order - b.order)
      .slice(0, 5)
      .map((s) => ({ s, n: providers.filter((a) => providerServices(a).includes(s.id)).length }));
  }, [services, accounts, step, secKey, spot]);
  if (!rows.length) return null;
  return (
    <div className={cn("rounded-xl border border-teal-700/25 bg-teal-50/60 p-3 dark:bg-teal-950/30", className)}>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-teal-900 dark:text-teal-200"><Users className="size-3.5" aria-hidden="true" /> {pick(lang, title ?? ["Get it done by a pro", "نفّذها مع محترف"])}</p>
      <ul className="flex flex-wrap gap-1.5">
        {rows.map(({ s, n }) => (
          <li key={s.id}>
            <button type="button" onClick={() => findPros({ service: s.id, cat: s.cat })} className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs transition-colors hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
              <SvcIcon name={s.icon} className="size-3.5 text-primary" />
              {pick(lang, s.name)}
              <span className="rounded-full bg-muted px-1.5 tabular-nums">{n}</span>
              <ArrowRight className="size-3 rtl:rotate-180" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {step && me?.role !== "provider" && (
        <button type="button" onClick={() => postRequest({ stepId: step, serviceId: rows[0]?.s.id })} className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal-900 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden dark:text-teal-200">
          <Send className="size-3.5" aria-hidden="true" /> {pick(lang, ["Or post a request for this step and get offers", "أو انشر طلبًا لهذه المرحلة واستقبل العروض"])}
        </button>
      )}
    </div>
  );
}
