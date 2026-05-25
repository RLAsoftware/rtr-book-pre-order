# RTR Book Funnel — Pre-Orders

Working project for the **Return to Real** book launch funnel by Ryan Levesque. This directory is where Derick (build owner) develops the **sales page**, **checkout flow**, and **Keap CRM integration**.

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

Five tiers. Each is a distinct product/variant (cleanest reporting + export):

| Tier | Suggested SKU |
|---|---|
| Launch bundle only | `RTR-BUNDLE-1` |
| Launch bundle + 10 hardbacks | `RTR-HC-10` |
| Launch bundle + 25 hardbacks | `RTR-HC-25` |
| Launch bundle + 50 hardbacks | `RTR-HC-50` |
| Launch bundle + 100 hardbacks | `RTR-HC-100` |

- **100+** and multi-location/event orders → inquiry/draft-order workflow, not instant checkout.
- High-ticket inquiry routes → existing application/inquiry flows, not instant checkout.
- Do **not** overbuild a custom quantity selector unless trivial. Discrete SKUs are simpler for reporting and export.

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

- Capture buyer on form submit / order paid → push contact to Keap with tier tag (`RTR-BUNDLE-1`, `RTR-HC-10`, etc.).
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
<!-- SPECKIT END -->
