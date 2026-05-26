// Inject test env values BEFORE any module imports lib/env.ts. The Zod schema
// in lib/env.ts validates at module load; without these, importing anything
// that transitively imports env will throw.
process.env.STRIPE_SECRET_KEY ??= "sk_test_dummy";
process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ??= "pk_test_dummy";
process.env.PUBLIC_BASE_URL ??= "http://localhost:3000";
process.env.STRIPE_WEBHOOK_SECRET ??= "whsec_test_dummy";
process.env.KEAP_BASE_URL ??= "https://api.infusionsoft.com";
process.env.KEAP_SERVICE_ACCOUNT_KEY ??= "test-key";
process.env.KEAP_TAG_TIER_RTR_BUNDLE_1 ??= "1001";
process.env.KEAP_TAG_TIER_RTR_HC_10 ??= "1002";
process.env.KEAP_TAG_TIER_RTR_HC_25 ??= "1003";
process.env.KEAP_TAG_TIER_RTR_HC_50 ??= "1004";
process.env.KEAP_TAG_TIER_RTR_HC_100 ??= "1005";
process.env.KEAP_TAG_ADDON_RTR_ADDON_AGENCY ??= "2001";
process.env.KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND ??= "2002";
process.env.KEAP_TAG_ADDON_RTR_ADDON_VIP101 ??= "2003";
