# Phase 1 Data Model: Custom Stripe Checkout Page (V1 POC)

**Date**: 2026-05-25
**Spec reference**: [spec.md → Key Entities](./spec.md#key-entities)

V1 has **no application database**. Every entity below is either:

- An external Stripe object (authoritative source), or
- An in-memory shape that lives only for the duration of a single browser session.

---

## E-01 — Tier (normalized from Stripe Product + default Price)

The normalized shape our app uses internally, derived from `stripe.products.list({ active: true, expand: ['data.default_price'] })` filtered to Products with metadata `category === 'tier'`.

```ts
type Tier = {
  productId: string;        // Stripe Product ID, e.g. "prod_ABC123"
  priceId: string;          // Stripe Price ID for default_price, e.g. "price_XYZ789"
  sku: string;              // From Product.metadata.sku, e.g. "RTR-HC-25"
  name: string;             // Stripe Product.name, e.g. "Launch bundle + 25 hardbacks"
  description: string | null;  // Stripe Product.description
  unitAmountCents: number;  // From default_price.unit_amount, e.g. 100 ($1.00)
  currency: string;         // From default_price.currency, e.g. "usd"
  rank: number;             // Derived: BUNDLE-1 → 1, HC-10 → 10, HC-25 → 25, etc. Sort order.
  imageUrl: string | null;  // Stripe Product.images[0] if present
};
```

**Validation when normalizing**:

- A Product missing `metadata.sku` is logged and excluded — we cannot pre-select it via URL param without the SKU.
- A Product whose SKU doesn't match the expected `RTR-BUNDLE-1` / `RTR-HC-(10|25|50|100)` pattern is logged and excluded.
- A Product without a `default_price` is logged and excluded.

**Expected V1 set**: 5 Tiers — `RTR-BUNDLE-1`, `RTR-HC-10`, `RTR-HC-25`, `RTR-HC-50`, `RTR-HC-100`.

---

## E-02 — Addon (normalized from Stripe Product + default Price)

Same shape as Tier minus `rank` and `sku` semantics. Filtered to Products with metadata `category === 'addon'`.

```ts
type Addon = {
  productId: string;
  priceId: string;
  name: string;             // "RTR Agency" | "Ryan Mastermind" | "Ryan 101 VIP"
  description: string | null;
  unitAmountCents: number;
  currency: string;
  imageUrl: string | null;
};
```

**Expected V1 set**: 3 Addons — RTR Agency, Ryan Mastermind, Ryan 101 VIP.

---

## E-03 — Catalog (the in-memory aggregate served to the UI)

What our `lib/stripe/catalog.ts` returns to both the server component and `GET /api/catalog`.

```ts
type Catalog = {
  tiers: Tier[];      // Sorted by `rank` ascending
  addons: Addon[];    // Sorted by Product.created (stable order)
  fetchedAt: string;  // ISO timestamp, useful for cache debugging
};
```

**Invariants**:

- `tiers` MUST be non-empty for the page to render (otherwise show "Checkout temporarily unavailable").
- `addons` MAY be empty — if so, the entire optional section is hidden per FR-014.
- All Prices in a single Catalog response MUST share the same `currency` (V1: `"usd"`).

---

## E-04 — BuyerSelection (client-only, ephemeral)

The shape held in React state on the checkout page until submission.

```ts
type BuyerSelection = {
  tierPriceId: string;             // Required. Must match a Tier in current Catalog.
  addonPriceId: string | null;     // null = "No add-on" radio selected.
  contact: {
    fullName: string;              // Required.
    email: string;                 // Required. RFC5322-ish.
    phone: string;                 // Required. Loose validation: non-empty.
  };
  shipping: {
    streetAddress: string;         // Required.
    city: string;                  // Required.
    state: string;                 // Required. US 2-letter code from dropdown.
    zip: string;                   // Required. US ZIP (5 or 5+4).
    country: "US";                 // Required. Hardcoded to "US" for V1.
  };
};
```

**Lifecycle**: Created empty (with default tier from URL or `RTR-BUNDLE-1`) on page mount. Mutated by form interactions. POSTed to `/api/checkout-session` on Pay click. Discarded after the Payment Element confirms or fails.

---

## E-05 — CreateSessionRequest (the POST body to our route handler)

Server-side `zod` schema. This is the *only* thing the server accepts to create a Session — no client-supplied amounts.

```ts
const createSessionRequestSchema = z.object({
  tierPriceId: z.string().startsWith("price_"),
  addonPriceId: z.string().startsWith("price_").nullable(),
  contact: z.object({
    fullName: z.string().min(1).max(200),
    email: z.string().email(),
    phone: z.string().min(3).max(40),
  }),
  shipping: z.object({
    streetAddress: z.string().min(1).max(200),
    city: z.string().min(1).max(100),
    state: z.string().length(2),
    zip: z.string().min(3).max(10),
    country: z.literal("US"),
  }),
});
```

**Server-side validation beyond zod**:

- `tierPriceId` MUST appear in the current Stripe Catalog (re-fetched at request time, no client trust).
- `addonPriceId`, if non-null, MUST appear in the current Catalog.

---

## E-06 — CreateSessionResponse

```ts
type CreateSessionResponse = {
  clientSecret: string;       // From paymentIntent.client_secret — passed to stripe.confirmPayment.
  paymentIntentId: string;    // For server-side retrieve on the /return page.
};
```

---

## E-07 — Stripe PaymentIntent (external — Stripe's authoritative record)

Reference only. The PaymentIntent Stripe creates carries:

- `id` (e.g. `pi_3ABC...`) — accessible on the `/return` page from `?payment_intent=` URL param appended by Stripe after confirmation.
- `amount` — server-computed sum of selected Prices.
- `currency` — matches catalog.
- `receipt_email` — buyer email; drives Stripe's default receipt.
- `shipping` — buyer shipping address (name + phone + structured address).
- `metadata` — full snapshot for daily fulfillment: `contact_*`, `tier_sku`, `tier_price_id`, `addon_name`, `addon_price_id`, `subtotal_cents`, `source`.
- `status` — `"succeeded"` after successful capture; the `/return` page checks this.
- `latest_charge` — the resulting Charge object (Stripe Dashboard view).

This is the V1 order record. The `/return` page calls `stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] })` to read and display it.

**Note**: Line items don't appear as discrete entries on a PaymentIntent the way they do on a Stripe `Checkout.Session`. The two purchased Price IDs (tier + optional addon) live in `metadata.tier_price_id` and `metadata.addon_price_id`, sufficient for daily fulfillment and Keap-bound V2 enrichment. If V2 needs native Dashboard line items, migrate to Checkout Sessions per [research.md → R-01](./research.md).

---

## State Transitions

There are no application-side state machines in V1. State lives in two places:

| State | Owned by |
|---|---|
| BuyerSelection (in-progress purchase) | React (client only) |
| Stripe Session (paid/unpaid/expired) | Stripe |

The transitions of the Stripe Session (`open` → `complete` / `expired`) are owned entirely by Stripe and not mirrored locally in V1. V2 will mirror via webhook into an Order entity.
