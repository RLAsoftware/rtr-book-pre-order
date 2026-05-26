# RTR Book Funnel — Pre-Orders

Working project for the **Return to Real** book launch funnel by Ryan Levesque. This directory is where Derick (build owner) develops the **checkout flow** and **Keap CRM integration**. The sales page lives elsewhere (WordPress/Elementor).

## Current status (2026-05-26)

Two features built, tested, and deployed.

### V1 — Custom Stripe checkout (merged to `main` 2026-05-25)

End-to-end validated against Stripe test mode. $1 test purchase completes; charge visible in Stripe Dashboard with correct line items, customer metadata, and shipping address.

### V2 — Keap CRM integration (branch `002-keap-crm-integration`, deployed 2026-05-26)

On every successful `payment_intent.succeeded` Stripe webhook, the buyer is pushed to Keap Classic via REST and tagged so the configured Keap automation fires the follow-up email.

- **Production**: https://rtr-book-pre-order.vercel.app — publicly reachable, end-to-end verified. Test purchase (`tech+bookpre2@rlassociatesllc.com`, tier `RTR-BUNDLE-1`, add-on `RTR-ADDON-AGENCY`) → Keap contact `2071207` created with tag `38239` applied, `California` correctly resolved from `CA`.
- **Stripe webhook endpoint** `we_1TbMl7FvT3EgKXIYmBchUQLf` registered against the production URL, listening for `payment_intent.succeeded`.
- **Vercel env vars** configured for both `production` and `preview` (28 entries total, all encrypted).
- **Stack additions**: `vitest` test suite (40 passing), `lib/keap/`, `lib/webhook/`, `lib/observability/`.
- **No database, no admin page** — failure visibility uses Stripe Dashboard's webhook delivery view + Vercel logs (see [specs/002-keap-crm-integration/research.md](specs/002-keap-crm-integration/research.md) R-05/R-06 for rationale).

### Stack

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + Stripe Node SDK + `@stripe/react-stripe-js` (Payment Element, deferred-intent) + `zod` validation + `vitest`. No runtime database, no ORM.

## Where to start reading

**Current feature (V2 — Keap integration)**:
- [specs/002-keap-crm-integration/spec.md](specs/002-keap-crm-integration/spec.md) — feature spec
- [specs/002-keap-crm-integration/plan.md](specs/002-keap-crm-integration/plan.md) — implementation plan
- [specs/002-keap-crm-integration/research.md](specs/002-keap-crm-integration/research.md) — 8 decisions with rationale + rejected alternatives
- [specs/002-keap-crm-integration/contracts/](specs/002-keap-crm-integration/contracts/) — Stripe webhook (inbound) + Keap REST (outbound) contracts
- [specs/002-keap-crm-integration/quickstart.md](specs/002-keap-crm-integration/quickstart.md) — local dev + e2e test walkthrough
- [branding/keap-tags.md](branding/keap-tags.md) — operator-facing tag reference (WGS / "6th Division" naming convention, CID `13703`)

**Prior feature (V1 — Stripe checkout)**:
- [specs/001-stripe-checkout-poc/](specs/001-stripe-checkout-poc/) — spec + plan + research

**Brand tokens**:
- [branding/brand-tokens.md](branding/brand-tokens.md) — typography + color

## Source code

V1 (Stripe checkout):
- `app/checkout/` — checkout page + components (Tier/Addon selectors, Contact/Shipping/Payment sections, OrderSummary)
- `app/return/` — confirmation page
- `app/api/catalog/` — diagnostic catalog endpoint
- `app/api/checkout-session/` — POST endpoint that validates the buyer's selection and creates a PaymentIntent
- `lib/stripe/` — catalog fetch, server SDK singleton, PaymentIntent creator (extended to emit split first/last name metadata for Keap)

V2 (Keap integration):
- `app/api/stripe/webhook/route.ts` — webhook handler (signature verify → event parse → Keap sync → 200/4xx/5xx)
- `lib/webhook/stripe-event-handler.ts` — pure event-to-`SyncIntent` parser with Zod validation
- `lib/keap/client.ts` — fetch-based Keap REST wrapper (`upsertContactByEmail`, `applyTagToContact`)
- `lib/keap/sync.ts` — orchestrator (upsert contact → apply tier tag → optionally apply add-on tag)
- `lib/keap/tags.ts` — SKU → tag-ID map driven by 8 `KEAP_TAG_*` env vars
- `lib/keap/types.ts` — Keap request/response types + `KeapApiError` class
- `lib/observability/redact.ts` — PII redaction (phone mask, address SHA-256) for error logs
- `tests/unit/*.test.ts` + `tests/integration/webhook-route.test.ts` — 40 tests, all green

Shared infra:
- `lib/env.ts` — Zod schema, fail-fast on missing/malformed env vars
- `lib/us-states.ts` — 2-letter code ↔ full name (Keap REST wants full names; Stripe wants codes)
- `lib/types.ts`, `lib/selection.ts` — typing + helpers

## Pre-launch checklist (2026-06-30 deadline)

The integration runs end-to-end in **test mode**. Before flipping to live:

| Item | Notes |
|---|---|
| Create 8 distinct Keap tags | Per `branding/keap-tags.md` (WGS convention, CID `13703`). Replace placeholder `38239` in the 8 `KEAP_TAG_*` env vars on Vercel **and** locally. Only the global `01. START` tag (ID 38239) exists today. |
| Swap to live Stripe keys (production only) | Production currently has test keys. Update `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` in Vercel **production** env to the live mode values. Leave preview on test keys. |
| Recreate the 8 products in Stripe live mode | Same product names, same `metadata.category` / `metadata.sku`, real launch prices. Catalog filtering depends on metadata being identical between modes. |
| Register a live-mode Stripe webhook endpoint | The current `we_1TbMl7FvT3EgKXIYmBchUQLf` is on the test key. Create another against the live key pointing at the same URL (or final domain), capture its `whsec_…`, update production `STRIPE_WEBHOOK_SECRET`. |
| Final production domain | Currently `PUBLIC_BASE_URL = https://rtr-book-pre-order.vercel.app`. Switch to `book.ryanlevesque.net` (or whichever) when the CNAME is set up. |
| Marketing operator confirms Keap automations | Each of the 8 tags should be the trigger for the right follow-up email/sequence in Keap. |

Deferred V2 / not blocking launch:
- Custom email receipts (Stripe defaults work)
- Per-IP rate limit on `/api/checkout-session`
- Refund handling (un-tagging on refund)

## Hard constraints

- **2026-06-30** — Pre-orders must be live and taking money.
- **2026-05-29** — CRM/payment path decision gate. **Resolved**: custom Stripe checkout + Keap Classic REST + Service Account Key auth.
- Pre-orders are accepted by date but **must not ship early**. Hold-until-release behavior is required.
- **Daily manual fulfillment batching** is acceptable for launch (Richard confirmed). No 3PL automation needed day one.

## Scope (what this codebase owns)

1. **Checkout flow** — payment, shipping address, totals, order confirmation. ✓ V1 complete.
2. **Keap integration** — push contact + apply tier/add-on tags on successful purchase. ✓ V2 complete in test mode + deployed.

Out of scope here:
- Sales page (lives elsewhere — WordPress/Elementor)
- 3PL automation, custom admin dashboards, BookScan retailer routing

## Tech stack — DECIDED

Custom Stripe checkout on Vercel (this repo) + Keap Classic REST for CRM tagging + spreadsheet-based daily fulfillment. The WordPress sales page lives in a separate property and links into this checkout.

Earlier options (all-Shopify, WordPress+Shopify, WooCommerce) were considered and rejected; the V1 POC proved the custom-Stripe path was faster to build and more brand-controllable than Shopify's page layer. The Shopify-vs-custom analysis is preserved in `brief/2026-05-20-book-funnel-checkout-backend-decision-memo.md` for historical reference.

## Domains

- `ReturnToRealBook.com` — verbal/marketing domain, **redirects only**.
- `ryanlevesque.net` — Ryan's owned root domain. Do not touch root unless explicitly directed.
- **Checkout currently lives at `rtr-book-pre-order.vercel.app`** (Vercel auto-assigned, stable). Custom domain decision pending — e.g. `book.ryanlevesque.net` would CNAME to Vercel.

## Product/SKU structure

**Source of truth for both Stripe test mode AND Stripe live mode.** The same product names, SKUs, and metadata are recreated in both modes. Only the unit price differs (test = `$1.00` for verification; live = real launch prices). Each is a distinct Stripe Product (not a variant) so reporting and exports stay clean.

Our checkout code (`lib/stripe/catalog.ts`) filters Stripe Products by `metadata.category` and identifies tiers by `metadata.sku`. **A Product missing or misspelling these metadata fields will not appear on the checkout page** — it gets silently skipped with a warning in the dev-server log.

### Mandatory bundle tier Products (5) — one is required per checkout

| Product Name (exact, used in receipts) | `metadata.category` | `metadata.sku` |
|---|---|---|
| Launch bundle only | `tier` | `RTR-BUNDLE-1` |
| Launch bundle + 10 hardbacks | `tier` | `RTR-HC-10` |
| Launch bundle + 25 hardbacks | `tier` | `RTR-HC-25` |
| Launch bundle + 50 hardbacks | `tier` | `RTR-HC-50` |
| Launch bundle + 100 hardbacks | `tier` | `RTR-HC-100` |

### Optional secondary add-on Products (3) — zero or one per checkout

| Product Name (exact, used in receipts) | `metadata.category` | `metadata.sku` |
|---|---|---|
| RTR Agency | `addon` | `RTR-ADDON-AGENCY` |
| Ryan Mastermind | `addon` | `RTR-ADDON-MASTERMIND` |
| Ryan 101 VIP | `addon` | `RTR-ADDON-VIP101` |

### Rules for every Product (test and live)

- **Pricing model**: Standard pricing. **Recurring**: One-time (not subscription). **Currency**: USD. **Active**: yes.
- **Metadata is case-sensitive**: keys must be exactly `category` and `sku` (lowercase). Values exactly `tier` / `addon` (lowercase) and `RTR-...` (uppercase prefix as shown).
- **`metadata.sku` is REQUIRED for tiers** — the URL pre-select (`/checkout?tier=RTR-HC-25`) and tier-rank sorting depend on it.
- **`metadata.sku` is optional but recommended for add-ons** — used for stable downstream Keap tagging.
- **Out-of-scope routing**: 100+ unit orders, multi-location/event orders, and any high-ticket inquiry path → existing application/inquiry flows, not instant checkout.

## Keap integration

- **Edition**: Keap Classic (legacy Infusionsoft platform).
- **API**: REST (`https://api.infusionsoft.com/crm/rest/v1/...`).
- **Auth**: Service Account Key (Bearer token; rotateable in Keap admin → API).
- **Campaign**: CID `13703` ("RTR Pre-Order Launch"), Division `10. Marketing`.
- **Tags**: see [branding/keap-tags.md](branding/keap-tags.md) for the 8 tier + add-on tags following the WGS / "6th Division" naming convention (Category `02. History`).
- **System tags**: `01. START` (ID `38239`) and `02. STOP` for campaign mechanics, Category `05. System`.

## Launch fulfillment model

1. Owner logs into Stripe Dashboard once daily.
2. Filter orders by `Succeeded` + recent date range; cross-reference Keap contacts tagged with the relevant tier tag.
3. Export Stripe orders to CSV (order #, email, phone, shipping address, SKU, quantity, totals).
4. Paste/import into daily `RTR Fulfillment Batch` spreadsheet.
5. Send batch to Argo / internal ops.
6. When tracking arrives, update orders manually (or by import).

**Argo integration is not verified** — treat their native Shopify/WooCommerce integration as **promising but unconfirmed**. Manual CSV is the launch-safe path.

## Open questions

These are not Claude's to answer — they belong to Richard / Derick / Tylene. Surface them when relevant:

1. Who owns the daily order batch during the pre-order window?
2. Argo's required ingest format (CSV columns, portal, ShipStation, native app)?
3. US-only payments at launch, or international too? (V1 currently US-only — shipping form + Zod validator enforce.)
4. Shipping fees: charged now, later, included, or quote-based for bulk?
5. Tax setup confirmed by whom?
6. Bulk orders: single shipping address only, or multi-destination?
7. Ebook/audio/training grants: one per buyer or one per copy?
8. 100+ custom orders: Stripe invoice or sales-call follow-up?
9. BookScan signal needed for any subset of pre-orders?
10. Final production domain: `book.ryanlevesque.net` or other?

## Working with this project

- **Local dev**: `npm run dev` (server) + `stripe listen --forward-to localhost:3000/api/stripe/webhook` (forwarder) in a separate terminal. See [specs/002-keap-crm-integration/quickstart.md](specs/002-keap-crm-integration/quickstart.md) for the full walkthrough including env setup.
- **Tests**: `npm test` (vitest, 40 passing).
- **Deploy**: `vercel --prod` (production) or `vercel` (preview). Project is linked to `rlasoftwares-projects/rtr-book-pre-order`. Stable production alias: `rtr-book-pre-order.vercel.app`.
- **Env vars**: validated by `lib/env.ts` at boot (Zod schema). Missing/malformed values crash the server immediately with a clear list of issues. Local secrets in `.env.local`; Vercel envs managed via `vercel env`.
- **UI work**: test in a real browser before claiming complete.
- **Checkout work**: do **not** skip the end-to-end rehearsal — place a test order in every tier, watch the Stripe Dashboard webhook delivery succeed (200), confirm the Keap contact + tag.

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
at `specs/002-keap-crm-integration/plan.md`. Companion artifacts:
`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`
in the same directory.

Previous feature for historical reference:
`specs/001-stripe-checkout-poc/plan.md` (V1 POC — merged to `main`).
<!-- SPECKIT END -->
