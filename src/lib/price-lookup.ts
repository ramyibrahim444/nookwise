// Where a chosen finish or catalogue product gets its price: live or cached
// catalogue sources register here (see catalog-providers); otherwise the
// built-in price list is used. The estimate and the pickers both read prices
// through `lookupPrice`, so a live price shows the same everywhere.
import { finish } from "@/lib/nook-brands";

export interface PriceInfo {
  /** EGP per unit; low = high for a single price. */
  low: number; high: number;
  /** "m2" for tiles and floors, "bucket" for paint, otherwise per piece/set/run. */
  unit: string;
  source: "built-in" | "live" | "cached";
  /** ISO date of the price, when known. */
  updatedAt?: string;
  /** Tiles: size in cm and what one box holds. */
  sizeCm?: [number, number];
  boxM2?: number;
  /** Paint: m² one unit covers in two coats. */
  cover?: number;
}

type Source = (id: string) => PriceInfo | null;
const sources: Source[] = [];

/** Add a price source (checked before the built-in list). Returns an unregister function. */
export function registerPriceSource(fn: Source) {
  sources.unshift(fn);
  return () => { const i = sources.indexOf(fn); if (i >= 0) sources.splice(i, 1); };
}

/** Price for a finish id (nook-brands) or a catalogue product id. */
export function lookupPrice(id: string | undefined): PriceInfo | null {
  if (!id) return null;
  for (const s of sources) {
    try { const r = s(id); if (r) return r; } catch { /* a broken source never breaks pricing */ }
  }
  const f = finish(id);
  if (f?.price) return { low: f.price[0], high: f.price[1], unit: f.cover ? "bucket" : "m2", source: "built-in", ...(f.sizeCm ? { sizeCm: f.sizeCm } : {}), ...(f.cover ? { cover: f.cover } : {}) };
  return null;
}
