# RTR Book Funnel — Pre-Orders

Working project for the **Return to Real** book launch funnel by Ryan Levesque. This directory is where Derick (build owner) develops the **sales page**, **checkout flow**, and **Keap CRM integration**.

## Current status — V1 POC complete (2026-05-25)

The custom Stripe checkout V1 proof of concept is **built and end-to-end validated** against real Stripe test mode (`$1` test purchase completes, charge visible in Stripe Dashboard with correct line items and customer metadata).

**Stack**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + Stripe Node SDK + `@stripe/react-stripe-js` (Payment Element in deferred-intent mode) + `zod` for input validation.

**Where to start reading**:
- [specs/001-stripe-checkout-poc/spec.md](specs/001-stripe-checkout-poc/spec.md) — feature spec
- [specs/001-stripe-checkout-poc/plan.md](specs/001-stripe-checkout-poc/plan.md) — implementation plan + project structure
- [specs/001-stripe-checkout-poc/research.md](specs/001-stripe-checkout-poc/research.md) — architectural decisions (esp. R-01 on Stripe pattern choice)
- [specs/001-stripe-checkout-poc/tasks.md](specs/001-stripe-checkout-poc/tasks.md) — V1 task list with completion status + final summary
- [specs/001-stripe-checkout-poc/quickstart.md](specs/001-stripe-checkout-poc/quickstart.md) — local dev + deploy walkthrough
- [branding/brand-tokens.md](branding/brand-tokens.md) — typography + color tokens

**V1 source code**:
- `app/checkout/` — checkout page + components (Tier/Addon selectors, Contact/Shipping/Payment sections, OrderSummary)
- `app/return/` — confirmation page
- `app/api/catalog/` — diagnostic catalog endpoint
- `app/api/checkout-session/` — POST endpoint that validates selection and creates PaymentIntent
- `lib/stripe/` — catalog fetch, server SDK singleton, PaymentIntent creator
- `lib/us-states.ts` — shared between UI dropdown and zod validator
- `lib/types.ts`, `lib/env.ts`, `lib/selection.ts` — typing, env validation, helpers

**Deferred to V2 / launch prep**: Vercel deploy, Apple Pay/Google Pay smoke (needs HTTPS), webhook handler + order DB, Keap CRM sync, custom email receipts, per-IP rate limit, vitest unit tests, live-mode product recreation. See tasks.md "V1 POC — Final Summary" for the full table.

**Git state**: branch `001-stripe-checkout-poc`. All V1 code + Spec Kit artifacts are currently uncommitted.

> **Note for future contributors**: parts of this document below pre-date V1 build (e.g., the "Tech stack — NOT YET DECIDED" section recommends Shopify, which was dropped in favor of WordPress sales page + custom Stripe checkout). Treat the Current status section above as the source of truth for what's actually in the repo; treat the Product/SKU structure, fulfillment, Keap, and open-questions sections as still-canonical business context. The remaining stale platform paragraphs are kept for historical context until the doc is refactored.

## Hard constraints

- **2026-06-30** — Pre-orders must be live and able to take money.
- **2026-05-29** — CRM/payment path decision gate (tech stack must be locked in by this date).
- Pre-orders are accepted by date but **must not ship early**. Hold-until-release behavior is required.
- **Daily manual fulfillment batching is acceptable for launch** (Richard confirmed). No 3PL automation needed on day one.

## Scope (what this codebase will own)

1. **Sales page** — long-form RTR landing page. Persuasion + offer presentation + CTAs.
2. **Checkout flow** — payment, shipping address, tax/shipping totals, order confirmation.
3. **Keap integration** — lead/customer sync, tagging, pixel/CRM events. (The tech-lead brief refers to this generically as "CRM/pixels" — Keap is the specific CRM Derick will integrate.)

Out of scope for this build: 3PL automation, custom admin dashboards, BookScan retailer routing.

## Tech stack — NOT YET DECIDED

The tech-lead memo at `brief/2026-05-20-book-funnel-checkout-backend-decision-memo.md` is the authoritative current thinking. Re-read it before making architectural recommendations.

**Headline recommendation:** Use **Shopify for checkout, order admin, reporting, and fulfillment operations either way.** First POC should test whether the whole funnel can run cleanly in Shopify on a Ryan-owned subdomain (`book.ryanlevesque.net`).

### Options on the table

| # | Option | Status |
|---|---|---|
| 1 | All-Shopify on Ryan subdomain (`book.ryanlevesque.net`) | **First POC to test.** Cleanest if Shopify page-building can match RTR design quality quickly. |
| 2 | WordPress sales page + Shopify checkout | Fallback if Shopify page layer causes brand/design/CRM friction. |
| 3 | WordPress + Stripe Payment Links | Fastest payment setup if order ops stay manual. Weak as order-management system. |
| 4 | WordPress + WooCommerce | Viable if Derick already has reliable Woo stack. Pre-order extension has constraints (one preorder product per checkout). |
| 5 | Fully custom Stripe backend | **Deferred.** Wrong default for June 30 unless simpler options fail POC. |

### Decision rule

Run both Shopify POCs quickly:

1. Shopify-hosted page POC on `book.ryanlevesque.net` with one product/tier + checkout.
2. WordPress/HTML POC linking into Shopify checkout (cart permalink or Buy Button).

Pick all-Shopify if the page can be built as beautifully and quickly there. Otherwise split-stack.

## Domains

- `ReturnToRealBook.com` — verbal/marketing domain, **redirects only**.
- `ryanlevesque.net` — Ryan's owned root domain. Do not touch root unless explicitly directed.
- `book.ryanlevesque.net` (preferred) or `returntoreal.ryanlevesque.net` — candidate Shopify subdomain. CNAME → `shops.myshopify.com`, then verify in Shopify admin.

Do **not** assume a subdirectory setup (e.g., `ryanlevesque.net/shop/`) — that requires proxy/headless infrastructure and is off the table for launch.

## Product/SKU structure

**Source of truth for both Stripe test mode AND Stripe live mode.** The same product names, SKUs, and metadata are recreated in both modes. Only the unit price differs (test = `$1.00` for verification; live = real launch prices). Each is a distinct Stripe Product (not a variant) so reporting and exports stay clean.

Our checkout code (`lib/stripe/catalog.ts`) filters Stripe Products by `metadata.category` and identifies tiers by `metadata.sku`. **A Product missing or misspelling these metadata fields will not appear on the checkout page** — it gets silently skipped with a warning in the dev-server log. Add it to the wrong mode and the live or test checkout silently won't see it either.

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
- **`metadata.sku` is optional but recommended for add-ons** — used for stable downstream Keap tagging and CSV reporting; the code falls back to product name if missing.
- **Out-of-scope routing**: 100+ unit orders, multi-location/event orders, and any high-ticket inquiry path → existing application/inquiry flows, not instant checkout. Do **not** overbuild a quantity selector beyond the discrete SKUs above.

## Launch fulfillment model

1. Owner logs into checkout platform once daily.
2. Filter orders to `Paid` + `Unfulfilled`, tag/filter by `RTR launch`.
3. Export CSV (order #, email, phone, shipping address, SKU, quantity, totals, tags, notes).
4. Paste/import into daily `RTR Fulfillment Batch` spreadsheet.
5. Send batch to Argo / internal ops.
6. When tracking arrives, update orders manually (or by import).

**Argo integration is not verified** — treat their native Shopify/WooCommerce integration as **promising but unconfirmed**. Manual CSV is the launch-safe path.

## Keap integration notes (developer responsibility)

The tech-lead brief does not specify Keap APIs/flows — Derick owns this design. Things to plan for whichever checkout platform is chosen:

- Capture buyer on form submit / order paid → push contact to Keap with tier tag (`RTR-BUNDLE-1`, `RTR-HC-10`, etc.) and add-on tag if present (`RTR-ADDON-AGENCY`, `RTR-ADDON-MASTERMIND`, `RTR-ADDON-VIP101`).
- Decide event source of truth: webhook from checkout platform (Shopify order/paid, Stripe `checkout.session.completed`, Woo `order.paid`) → Keap REST/XML-RPC API.
- Tag strategy for: pre-order placed, paid, refunded, fulfilled, tier-specific upsells.
- Pixel/analytics: confirm where pixels fire (Shopify thank-you page vs. WordPress conversion page) and whether Keap web tracking is needed in parallel.

Before building, confirm with Derick: Keap edition (Pro/Max), whether REST API or legacy XML-RPC, and whether Keap forms or a custom form-to-API flow is preferred.

## Open questions (from tech-lead memo)

These are not Claude's to answer — they belong to Richard / Derick / Tylene. Surface them when relevant:

1. Who owns the daily order batch during the pre-order window?
2. Argo's required ingest format (CSV columns, portal, ShipStation, native app)?
3. US-only payments at launch, or international too?
4. Shipping fees: charged now, later, included, or quote-based for bulk?
5. Tax setup confirmed by whom?
6. Bulk orders: single shipping address only, or multi-destination?
7. Fixed tier products vs. literal quantity selector?
8. Ebook/audio/training grants: one per buyer or one per copy?
9. 100+ custom orders: Shopify draft order, Stripe invoice, or sales-call follow-up?
10. BookScan signal needed for any subset of pre-orders?
11. Which Ryan subdomain to test first?
12. Can the required design + CRM + high-ticket routing be built in Shopify quickly enough?

## Working with this project

- The brief at `brief/2026-05-20-book-funnel-checkout-backend-decision-memo.md` is the source of truth for current decisions. Re-read it when context is needed.
- This directory is **not currently a git repo** — initialize git when work begins.
- No tech-stack-specific tooling is installed yet. Don't assume Node/Python/Ruby until the platform is picked.
- For UI/page work, test in a real browser before claiming complete.
- For checkout work, do **not** skip the end-to-end rehearsal: place a test order in every tier, export the CSV, simulate a refund, simulate a cancellation, confirm nothing ships when it shouldn't.

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
at `specs/002-keap-crm-integration/plan.md`. Companion artifacts:
`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`
in the same directory.

Previous feature for historical reference:
`specs/001-stripe-checkout-poc/plan.md` (V1 POC — merged to master).
<!-- SPECKIT END -->
