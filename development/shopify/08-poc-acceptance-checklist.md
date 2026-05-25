# 08 — POC Acceptance Checklist

This is the demo I run at the **2026-05-29 decision gate**. If all items pass, we lock Shopify as the checkout platform. If any items fail, we revisit the meeting doc's escalation path.

## What "pass" looks like

A buyer can visit a sandbox WordPress page, click a CTA for any tier, complete checkout on `book.ryanlevesque.net`, and:

1. Land as a paid order in Shopify with the right SKU and tier tag
2. **Not** auto-fulfill (pre-order hold works)
3. Sync to Keap with the right contact + tags within 10 seconds
4. Appear in a CSV export with all the columns Argo will likely want
5. Behave correctly through a refund

Plus: ops can do this end-to-end in under 15 minutes per day.

## Checklist

### Section 1 — Products & store setup

- [ ] All 5 products created with correct SKUs (`RTR-BUNDLE-1`, `RTR-HC-10`, `RTR-HC-25`, `RTR-HC-50`, `RTR-HC-100`)
- [ ] Each product tagged: `rtr-launch`, `preorder`, `hold-until-release`, tier-specific tag
- [ ] Collection `RTR Launch` exists and contains all 5
- [ ] Tier 50 and Tier 100 hidden from Online Store channel (inquiry-only)
- [ ] Inventory tracking on, count = 9999 per product
- [ ] Product statuses match POC scope (Active for POC tiers, Draft if not yet ready)

### Section 2 — Domain & checkout

- [ ] CNAME `book.ryanlevesque.net` → `shops.myshopify.com` resolves
- [ ] Shopify admin shows the subdomain connected with SSL
- [ ] Loading `https://book.ryanlevesque.net` shows the Shopify store
- [ ] Checkout branding (logo, color) applied so the handoff doesn't look generic

### Section 3 — Payment

- [ ] Payment processor connected (Shopify Payments preferred — in test mode for POC)
- [ ] Test card completes checkout successfully
- [ ] Order appears in Shopify admin as `paid` within seconds

### Section 4 — Pre-order behavior (critical)

- [ ] Pre-order app installed and configured against `RTR Launch` collection
- [ ] Product page shows "Ships [date]" badge
- [ ] Cart shows pre-order message
- [ ] Checkout shows pre-order message
- [ ] Order confirmation email mentions pre-order timing
- [ ] Order in admin = `paid` + `unfulfilled` (does NOT auto-fulfill)
- [ ] Sandbox "release pre-orders" action successfully releases test orders

### Section 5 — WordPress → Shopify integration

- [ ] Sandbox WordPress page with at least 3 working CTAs (one per public tier)
- [ ] Each CTA uses a cart permalink with the correct variant ID
- [ ] UTM parameters (`utm_source=rtr-page` etc.) flow through and appear in the resulting Shopify order data
- [ ] WordPress shortcode helper (or equivalent) is in place and rendering correct URLs

### Section 6 — Keap sync

- [ ] Webhook handler deployed (Vercel function or equivalent) and publicly reachable
- [ ] HMAC verification rejects requests with bad signatures (401)
- [ ] Test order on one tier results in a Keap contact created/updated within 10 seconds
- [ ] Contact has correct tier tag (e.g., `rtr-tier-10`) + `rtr-launch` + `rtr-preorder-paid`
- [ ] Duplicate webhook delivery does NOT duplicate the contact or re-tag
- [ ] Order in Shopify gets tagged `keap-synced` after successful push
- [ ] Handler logs every attempt (success and failure) with order ID + SKU + result

### Section 7 — CSV export for Argo

- [ ] Filter `paid` + `unfulfilled` + `tag:rtr-launch` shows expected test orders
- [ ] Shopify CSV export contains every column listed in the proposed Argo format
- [ ] CSV opens cleanly in Excel/Google Sheets (no broken columns, no encoding issues)
- [ ] Pre-order held orders are correctly flagged (`hold_until_release=Y` or excluded per agreed rule)
- [ ] One held + one released test order are present and behave correctly in the export

### Section 8 — Refund flow

- [ ] Refund initiated from Shopify admin on a test pre-order
- [ ] Refund processes through payment provider (test mode)
- [ ] Shopify order status updates to `refunded`
- [ ] Keap webhook fires → contact gets `rtr-refunded` tag
- [ ] Refunded order does NOT appear in the next CSV batch to Argo

### Section 9 — Draft order flow (inquiry / 100+)

- [ ] Admin can create a draft order with custom line item, custom shipping cost, custom note
- [ ] Send invoice email arrives at test buyer address
- [ ] Buyer pays via the invoice link
- [ ] Resulting order behaves like any other order (webhook to Keap, appears in CSV, etc.)

### Section 10 — Daily batch SOP

- [ ] Documented daily batch SOP exists (`06-csv-export-argo.md`)
- [ ] Walked through with the daily batch owner (when assigned)
- [ ] End-to-end time from "open admin" to "CSV saved + QA'd" measured at **under 15 minutes**

## Known unknowns going into the demo

If any of these aren't resolved by demo day, they need to be raised explicitly during the demo:

- Payment processor confirmation (Shopify Payments vs. PayPal Express vs. other)
- Argo's exact CSV column requirements
- Pricing for each tier (placeholder values acceptable for POC, must be real for launch)
- Book physical specs (weight, dimensions)
- Confirmed ship date for pre-order release
- Tax registration states
- Daily batch owner identified
- Bonus contents in the launch bundle
- Keap API access (REST credentials, edition confirmed)

## What we're not demoing

To keep the POC tight, **out of scope** for the May 29 demo:

- Final sales page design (rough page is fine)
- All five tiers fully launchable (3 of 5 functional is enough — demonstrate the pattern)
- Production payment processor (test mode is fine)
- Tax-advisor-reviewed tax setup
- International shipping
- Native Argo integration
- BookScan retailer strategy
- Tracking-number sync from Argo back to Shopify

## Decision matrix for after the demo

| Demo outcome | What we do |
|---|---|
| All 10 sections pass | Lock Shopify (Option 2) on 2026-05-29. Build out remaining work week of 2026-06-01. |
| Sections 1-3, 5-10 pass, **Section 4 (pre-orders) fails** | Either fall back to "manual tag workaround" (no app), or escalate to meeting doc's payment provider review. |
| Section 6 (Keap) fails | Lock Shopify anyway. Keap is my problem to solve — non-blocker for platform decision. |
| Sections 1-2 fail (products / domain) | Something's wrong with the setup itself. Diagnose and re-run before declaring failure. |
| Multiple structural failures | Revisit meeting doc — likely escalate to Option 3 (Stripe Payment Links) for fastest fallback. |

## Demo running order (proposed, ~30 minutes)

1. (2 min) Recap the decision being made
2. (3 min) Walk through products in admin
3. (5 min) Live buy on one tier from a sandbox WordPress CTA → show the full flow
4. (3 min) Show Shopify admin: order paid + unfulfilled + pre-order tag
5. (3 min) Show Keap: contact created with correct tag
6. (3 min) Show CSV export with all needed columns
7. (3 min) Refund the test order live → show Keap update + CSV exclusion
8. (3 min) Walk through draft order workflow for 100+
9. (5 min) Q&A + decision
