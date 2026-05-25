import type { Tier } from "@/lib/stripe/catalog";

const DEFAULT_TIER_SKU = "RTR-BUNDLE-1";

/**
 * Pick the initial tier based on a `?tier=<SKU>` URL parameter.
 *
 * Resolution order:
 *   1. Matching SKU from the URL parameter (case-insensitive)
 *   2. The default SKU (RTR-BUNDLE-1) if present in the catalog
 *   3. The first tier in the catalog
 *
 * Caller is responsible for handling an empty `tiers` array — this function
 * asserts non-empty. The /checkout page must check `tiers.length > 0` and
 * render the "catalog unavailable" state before calling.
 */
export function parseTierFromUrl(
  searchParam: string | string[] | undefined,
  tiers: Tier[],
): Tier {
  if (tiers.length === 0) {
    throw new Error(
      "parseTierFromUrl called with empty tiers array — check tiers.length > 0 first",
    );
  }

  const requested = Array.isArray(searchParam) ? searchParam[0] : searchParam;
  if (requested) {
    const match = tiers.find(
      (t) => t.sku.toLowerCase() === requested.toLowerCase(),
    );
    if (match) return match;
  }

  const fallback = tiers.find((t) => t.sku === DEFAULT_TIER_SKU);
  if (fallback) return fallback;

  return tiers[0];
}

/**
 * Format a Stripe `unit_amount` (in the smallest currency unit, e.g. cents)
 * to a human-readable string like "$1.00".
 *
 * Supports only zero-decimal-aware currencies that follow the standard
 * 100-minor-units convention (USD, EUR, etc.). For zero-decimal currencies
 * (JPY etc.) this would need adjustment — out of scope for the US-only POC.
 */
export function formatPrice(
  unitAmountCents: number,
  currency: string,
): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(unitAmountCents / 100);
}
