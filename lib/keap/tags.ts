import "server-only";
import { env } from "@/lib/env";

export const TIER_SKUS = [
  "RTR-BUNDLE-1",
  "RTR-HC-10",
  "RTR-HC-25",
  "RTR-HC-50",
  "RTR-HC-100",
] as const;

export const ADDON_SKUS = [
  "RTR-ADDON-AGENCY",
  "RTR-ADDON-MASTERMIND",
  "RTR-ADDON-VIP101",
] as const;

export type TierSku = (typeof TIER_SKUS)[number];
export type AddonSku = (typeof ADDON_SKUS)[number];

const TIER_TAG_MAP: Record<TierSku, number> = {
  "RTR-BUNDLE-1": env.KEAP_TAG_TIER_RTR_BUNDLE_1,
  "RTR-HC-10": env.KEAP_TAG_TIER_RTR_HC_10,
  "RTR-HC-25": env.KEAP_TAG_TIER_RTR_HC_25,
  "RTR-HC-50": env.KEAP_TAG_TIER_RTR_HC_50,
  "RTR-HC-100": env.KEAP_TAG_TIER_RTR_HC_100,
};

const ADDON_TAG_MAP: Record<AddonSku, number> = {
  "RTR-ADDON-AGENCY": env.KEAP_TAG_ADDON_RTR_ADDON_AGENCY,
  "RTR-ADDON-MASTERMIND": env.KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND,
  "RTR-ADDON-VIP101": env.KEAP_TAG_ADDON_RTR_ADDON_VIP101,
};

export function isTierSku(value: string): value is TierSku {
  return (TIER_SKUS as readonly string[]).includes(value);
}

export function isAddonSku(value: string): value is AddonSku {
  return (ADDON_SKUS as readonly string[]).includes(value);
}

export function tierTagId(sku: TierSku): number {
  return TIER_TAG_MAP[sku];
}

export function addonTagId(sku: string | null | undefined): number | null {
  if (!sku) return null;
  if (!isAddonSku(sku)) return null;
  return ADDON_TAG_MAP[sku];
}
