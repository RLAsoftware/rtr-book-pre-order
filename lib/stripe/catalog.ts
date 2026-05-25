import "server-only";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe/server";

export type Tier = {
  productId: string;
  priceId: string;
  sku: string;
  name: string;
  description: string | null;
  unitAmountCents: number;
  currency: string;
  rank: number;
  imageUrl: string | null;
};

export type Addon = {
  productId: string;
  priceId: string;
  /**
   * Optional SKU from Stripe Product metadata. Recommended convention:
   * `RTR-ADDON-AGENCY`, `RTR-ADDON-MASTERMIND`, etc. Used for stable
   * cross-system identity (PI metadata, future Keap tags, CSV exports).
   * If absent, the product name is the operational identifier.
   */
  sku: string | null;
  name: string;
  description: string | null;
  unitAmountCents: number;
  currency: string;
  imageUrl: string | null;
};

export type Catalog = {
  tiers: Tier[];
  addons: Addon[];
  fetchedAt: string;
};

/**
 * Resolve the `default_price` field that Stripe returns when expanded.
 * Returns null if the price is unusable for this app (deleted, missing
 * unit_amount, recurring/non-one-time, or inactive).
 */
function resolveDefaultPrice(
  product: Stripe.Product,
): Stripe.Price | null {
  const dp = product.default_price;
  if (!dp || typeof dp === "string") return null;
  if (dp.deleted) return null;
  if (!dp.active) return null;
  if (dp.type !== "one_time") return null;
  if (typeof dp.unit_amount !== "number") return null;
  return dp;
}

/**
 * Extract a numeric rank from a tier SKU. Examples:
 *   RTR-BUNDLE-1   → 1
 *   RTR-HC-10      → 10
 *   RTR-HC-100     → 100
 * Returns null if no trailing integer can be parsed (caller logs + skips).
 */
function parseRank(sku: string): number | null {
  const match = sku.match(/-(\d+)$/);
  if (!match) return null;
  const n = Number.parseInt(match[1], 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Fetch the full active product catalog from Stripe and split into tiers
 * and add-ons by `metadata.category`. Skips and logs any Product missing
 * required fields rather than throwing — a single misconfigured Product
 * should not break checkout for everyone else.
 */
export async function fetchCatalog(): Promise<Catalog> {
  const tiers: Tier[] = [];
  const addons: Addon[] = [];

  // `list` paginates at 100 by default; for POC volume one page is enough.
  // If the catalog ever grows past 100, switch to `autoPagingEach`.
  const products = await stripe.products.list({
    active: true,
    limit: 100,
    expand: ["data.default_price"],
  });

  for (const product of products.data) {
    const price = resolveDefaultPrice(product);
    if (!price) {
      console.warn(
        `[catalog] Skipping product ${product.id} (${product.name}): no usable default_price`,
      );
      continue;
    }

    const category = product.metadata?.category;
    const baseFields = {
      productId: product.id,
      priceId: price.id,
      name: product.name,
      description: product.description ?? null,
      unitAmountCents: price.unit_amount as number,
      currency: price.currency,
      imageUrl: product.images?.[0] ?? null,
    };

    if (category === "tier") {
      const sku = product.metadata?.sku;
      if (!sku) {
        console.warn(
          `[catalog] Skipping tier product ${product.id} (${product.name}): missing metadata.sku`,
        );
        continue;
      }
      const rank = parseRank(sku);
      if (rank === null) {
        console.warn(
          `[catalog] Skipping tier product ${product.id} (${product.name}): SKU "${sku}" has no parseable rank`,
        );
        continue;
      }
      tiers.push({ ...baseFields, sku, rank });
    } else if (category === "addon") {
      // SKU is optional for add-ons (recommended but not load-bearing)
      addons.push({ ...baseFields, sku: product.metadata?.sku ?? null });
    } else {
      console.warn(
        `[catalog] Skipping product ${product.id} (${product.name}): metadata.category must be "tier" or "addon", got ${JSON.stringify(
          category,
        )}`,
      );
    }
  }

  tiers.sort((a, b) => a.rank - b.rank);
  // Stripe.products.list returns newest first by default; for stable order
  // across requests, re-sort addons by productId (a proxy for creation order
  // that doesn't require an extra API call).
  addons.sort((a, b) => a.productId.localeCompare(b.productId));

  return {
    tiers,
    addons,
    fetchedAt: new Date().toISOString(),
  };
}
