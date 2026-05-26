# Data Model — Keap CRM Integration

**Feature**: 002-keap-crm-integration
**Date**: 2026-05-26

> **Revision 2026-05-26**: An earlier version of this document defined a `sync_outcomes` Postgres table for failure tracking + manual retry. That table was removed in favor of using Stripe Dashboard for the same job (see [research.md](research.md) R-05, R-06). This feature now introduces **no persistent storage** of its own — only configuration. See git history for the previous schema if needed.

This feature introduces one configuration map. No tables, no migrations.

---

## Configuration map: SKU → Keap tag ID

A static, env-driven mapping. Env vars are the source of truth, validated at startup by `lib/env.ts`.

### Tier tags (one of five, exactly one per purchase)

| Tier SKU         | Env var                              |
|------------------|--------------------------------------|
| `RTR-BUNDLE-1`   | `KEAP_TAG_TIER_RTR_BUNDLE_1`         |
| `RTR-HC-10`      | `KEAP_TAG_TIER_RTR_HC_10`            |
| `RTR-HC-25`      | `KEAP_TAG_TIER_RTR_HC_25`            |
| `RTR-HC-50`      | `KEAP_TAG_TIER_RTR_HC_50`            |
| `RTR-HC-100`     | `KEAP_TAG_TIER_RTR_HC_100`           |

### Add-on tags (zero or one per purchase)

| Add-on SKU                 | Env var                                  |
|----------------------------|------------------------------------------|
| `RTR-ADDON-AGENCY`         | `KEAP_TAG_ADDON_RTR_ADDON_AGENCY`        |
| `RTR-ADDON-MASTERMIND`     | `KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND`    |
| `RTR-ADDON-VIP101`         | `KEAP_TAG_ADDON_RTR_ADDON_VIP101`        |

Each env var is a positive integer. `lib/env.ts` validates that all eight are present and parse correctly — the process refuses to boot if any are missing or malformed. This means a misconfigured tag is caught at deploy time, not at the moment of a paying buyer's webhook.

---

## In-flight types (no persistence)

The webhook handler builds a typed `SyncIntent` value in memory per request from the Stripe event payload. It exists only for the duration of the request and is never written anywhere except logs (PII-redacted).

```ts
// lib/webhook/stripe-event-handler.ts
type SyncIntent = {
  paymentIntentId: string;        // pi_…
  stripeEventId: string;          // evt_… (for log correlation)
  buyer: {
    email: string;                // lowercased
    firstName: string;
    lastName: string;
    phone: string | null;
  };
  shipping: {
    line1: string;
    line2: string | null;
    city: string;
    state: string;                // two-letter US
    postalCode: string;
    country: string;              // "US"
  };
  tierSku: TierSku;               // narrowed via lib/keap/tags.ts
  addonSku: AddonSku | null;
  amountTotalCents: number;
  currency: string;               // "usd"
  purchasedAt: Date;
};
```

---

## Environment variables (full set added by this feature)

Existing variables in `.env.example` are kept; the following are added:

| Variable                                     | Required | Purpose |
|----------------------------------------------|----------|---------|
| `STRIPE_WEBHOOK_SECRET`                      | yes      | `whsec_…` from Stripe Dashboard; signature verification |
| `KEAP_BASE_URL`                              | no (defaults to `https://api.infusionsoft.com`) | Override for sandbox/testing |
| `KEAP_SERVICE_ACCOUNT_KEY`                   | yes      | Service Account Key (Bearer token) for Keap Classic REST |
| `KEAP_TAG_TIER_RTR_BUNDLE_1`                 | yes      | Integer tag ID |
| `KEAP_TAG_TIER_RTR_HC_10`                    | yes      | Integer tag ID |
| `KEAP_TAG_TIER_RTR_HC_25`                    | yes      | Integer tag ID |
| `KEAP_TAG_TIER_RTR_HC_50`                    | yes      | Integer tag ID |
| `KEAP_TAG_TIER_RTR_HC_100`                   | yes      | Integer tag ID |
| `KEAP_TAG_ADDON_RTR_ADDON_AGENCY`            | yes      | Integer tag ID |
| `KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND`        | yes      | Integer tag ID |
| `KEAP_TAG_ADDON_RTR_ADDON_VIP101`            | yes      | Integer tag ID |

`lib/env.ts` is extended (Zod schema) to require all of the above. Boot fails fast if any are missing.

No database connection string. No admin auth credentials. No new infrastructure.
