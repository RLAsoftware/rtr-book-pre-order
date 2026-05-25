# 04 — Pre-Orders / Hold-Until-Release

This is the **single biggest POC risk**. Two things must be true at launch:

1. Customers can pay today
2. Nothing physically ships until the release date

## Shopify's documented constraint

Shopify's formal pre-order feature requires:
- A **pre-order app** from the Shopify App Store, AND
- **Shopify Payments OR PayPal Express** as the payment processor

If we use a different payment processor (e.g., Stripe direct via a non-Shopify-Payments integration), the pre-order app path is blocked, and we need a workaround.

## Three implementation options (in order of preference)

### Option 1 — Pre-order app + Shopify Payments (preferred)

Install a vetted pre-order app and use Shopify Payments to take payment.

**Candidate apps to evaluate** (pick one for POC):
- **PreOrder Now** — long-standing, well-reviewed; supports partial payments, mixed-cart preorders, ship-date displays
- **Pre-Order Manager** — strong reporting, automated fulfillment release
- **Amai PreOrder Manager** — similar feature set
- **Shopify's own Pre-Order app** — newer, simpler, fewer features

**Evaluation criteria (POC must verify):**
- Can it hold every order from auto-fulfillment until a release date?
- Can it tag pre-order line items so they appear in CSV exports?
- Does the buyer see a clear "ships on [date]" badge on product + checkout?
- Does the order receipt mention pre-order timing?
- Can it release in one batch (admin clicks "release all pre-orders") for the launch wave?
- Compatible with Shopify Payments? PayPal Express?
- Cost — most are $20–$50/month

**Recommendation:** test **PreOrder Now** first; it's the most established and explicitly supports the batch-release workflow we need.

### Option 2 — Manual hold via tags (workaround if no pre-order app fits)

Skip the pre-order app. Sell tier products as normal Shopify products with:
- Order tag `hold-until-release` applied automatically (via Shopify Flow or webhook handler)
- Product tag `preorder` so the WordPress page knows to show pre-order copy
- Order notes templated to say "Pre-order — hold until [date]"
- Daily CSV filter excludes orders tagged `hold-until-release` from the Argo batch
- On the release date: admin removes the `hold-until-release` tag from all orders → they appear in the next day's CSV batch

**Pros:** No app dependency, no payment-processor constraint.
**Cons:**
- Customer-facing pre-order signaling depends entirely on WordPress page copy + receipt customization
- Higher risk of human error releasing the hold
- No native "ships on" badge in checkout
- Legal/policy review needed — charging now for delayed shipment must be clearly disclosed to comply with payment-provider terms and consumer-protection rules

### Option 3 — Manual approval workflow (slowest, safest)

Every order created as a draft order or with `pending` status, manually released after admin review. Not realistic for a public launch — too slow. Listed for completeness only.

## Configuration steps for the recommended path (Option 1, PreOrder Now)

> POC must validate these before May 29. If any step fails, fall back to Option 2.

1. Install **PreOrder Now** from the Shopify App Store
2. Connect Shopify Payments (test mode for POC)
3. In the app dashboard, configure:
   - Pre-order start date: `2026-05-29` (or POC-test date)
   - Pre-order end date / ship date: `[confirmed release date]` — needs answer from team
   - Inventory behavior: `Allow pre-orders when inventory is 0` OR `Always allow pre-orders` (recommend the latter for POC)
   - Badge text: `Ships [Month Day, Year]`
   - Cart message: `Pre-order — ships [date]`
   - Checkout message: `By completing this order you are reserving your copy for shipment on [date]`
   - Receipt customization: include pre-order timing in the order confirmation email
4. Apply the pre-order rule to:
   - Collection: `RTR Launch` (all 5 tier products)
5. Test:
   - Buy each tier
   - Confirm badge shows on product page
   - Confirm message shows in cart
   - Confirm message shows in checkout
   - Confirm receipt mentions pre-order
   - Confirm order in admin is `paid` but **not** `fulfilled`
   - Confirm order has the app's pre-order tag

## Release-day workflow

When the actual ship date arrives:

1. Admin opens PreOrder Now (or equivalent) → "Release pre-orders"
2. App marks all pre-orders as ready to fulfill (tags updated, badges removed)
3. Daily CSV export now includes these orders
4. Argo receives the batch
5. Fulfillment proceeds normally from here

**Important:** the release action must be tested in a sandbox before the real launch date. A failed release = no books ship = bad day.

## Refunds during pre-order window

Refund policy needs to be documented before launch:

- Can customers cancel before ship date? (Most pre-order norms: yes, full refund.)
- Cutoff for changes (address, tier swap)?
- Partial refunds for tier-down requests (e.g., swap 25 → 10)?

For POC: test a full refund on a pre-order. Confirm:
- Refund goes through Shopify Payments cleanly
- Order status updates to `refunded`
- Webhook fires to Keap → tag `refunded` applied to contact
- CSV export excludes refunded orders from the Argo batch

## Stripe alternative (if Shopify Payments rejected)

If the team won't use Shopify Payments or PayPal Express:

- **Bold Pre-Order** and a few other apps claim compatibility with non-Shopify-Payments providers — verify before relying on this
- Or use Option 2 (manual tag workaround) — keep Shopify but no native pre-order app
- Or fall back to the meeting doc's escalation path (WP + Stripe Payment Links, then custom Stripe)

This decision must be locked before deep POC work because it cascades into:
- Pre-order app choice
- Hold/release workflow
- Checkout experience
- Refund flow

## Acceptance check for this section

- [ ] Pre-order app installed and configured against the `RTR Launch` collection
- [ ] Test order on each tier shows pre-order badge on product, cart, and checkout
- [ ] Test order receipt confirms pre-order timing
- [ ] Test order in admin = `paid` + `unfulfilled` (not auto-fulfilled)
- [ ] Sandbox "release pre-orders" run successfully releases the test orders
- [ ] Refund flow tested end-to-end (Shopify → Keap → CSV)
- [ ] Fallback Option 2 (manual tags) documented as a recovery plan if app fails QA
