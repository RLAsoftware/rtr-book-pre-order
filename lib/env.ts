import { z } from "zod";

const schema = z.object({
  // V1 — Stripe checkout
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_"),
  PUBLIC_BASE_URL: z.string().url(),
  // V2 — Keap CRM integration
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  KEAP_BASE_URL: z.string().url().default("https://api.infusionsoft.com"),
  KEAP_SERVICE_ACCOUNT_KEY: z.string().min(1),
  KEAP_TAG_TIER_RTR_BUNDLE_1: z.coerce.number().int().positive(),
  KEAP_TAG_TIER_RTR_HC_10: z.coerce.number().int().positive(),
  KEAP_TAG_TIER_RTR_HC_25: z.coerce.number().int().positive(),
  KEAP_TAG_TIER_RTR_HC_50: z.coerce.number().int().positive(),
  KEAP_TAG_TIER_RTR_HC_100: z.coerce.number().int().positive(),
  KEAP_TAG_ADDON_RTR_ADDON_AGENCY: z.coerce.number().int().positive(),
  KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND: z.coerce.number().int().positive(),
  KEAP_TAG_ADDON_RTR_ADDON_VIP101: z.coerce.number().int().positive(),
});

const parsed = schema.safeParse({
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  KEAP_BASE_URL: process.env.KEAP_BASE_URL,
  KEAP_SERVICE_ACCOUNT_KEY: process.env.KEAP_SERVICE_ACCOUNT_KEY,
  KEAP_TAG_TIER_RTR_BUNDLE_1: process.env.KEAP_TAG_TIER_RTR_BUNDLE_1,
  KEAP_TAG_TIER_RTR_HC_10: process.env.KEAP_TAG_TIER_RTR_HC_10,
  KEAP_TAG_TIER_RTR_HC_25: process.env.KEAP_TAG_TIER_RTR_HC_25,
  KEAP_TAG_TIER_RTR_HC_50: process.env.KEAP_TAG_TIER_RTR_HC_50,
  KEAP_TAG_TIER_RTR_HC_100: process.env.KEAP_TAG_TIER_RTR_HC_100,
  KEAP_TAG_ADDON_RTR_ADDON_AGENCY: process.env.KEAP_TAG_ADDON_RTR_ADDON_AGENCY,
  KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND: process.env.KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND,
  KEAP_TAG_ADDON_RTR_ADDON_VIP101: process.env.KEAP_TAG_ADDON_RTR_ADDON_VIP101,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(
    `Invalid or missing environment variables. Check .env.local against .env.example:\n${issues}`,
  );
}

export const env = parsed.data;
