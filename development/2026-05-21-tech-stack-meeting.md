# RTR Book Funnel — Tech Stack Meeting

**Date:** 2026-05-21
**Decision gate:** 2026-05-29 (8 days from today)
**Launch:** 2026-06-30 (~6 weeks from today)
**Owner of this doc:** Derick (build owner — sales page, checkout, Keap)

---

## 1. Why we're meeting

We need to lock the **checkout/backend platform** so I can start building. The tech-lead memo recommends Shopify but leaves the final call to us pending POCs. I want to walk out of this meeting with **a platform decision, or a clear POC plan with named owners and dates.**

## 2. Hard constraints (non-negotiable)

- **Pre-orders live by 2026-06-30.**
- **Daily manual CSV → Argo** is the launch fulfillment model. No 3PL automation required day one.
- **Pre-orders must not ship early** — hold-until-release behavior required.
- **Keap is the CRM.** Whatever we pick must let me sync paid orders → Keap with tier tags.

## 3. What the checkout must offer

Five fixed tiers (discrete SKUs):

| Tier | SKU |
|---|---|
| Launch Bundle | `RTR-BUNDLE-1` |
| Launch Bundle + 10 Hardbacks | `RTR-HC-10` |
| Launch Bundle + 25 Hardbacks | `RTR-HC-25` |
| Launch Bundle + 50 Hardbacks | `RTR-HC-50` |
| Launch Bundle + 100 Hardbacks | `RTR-HC-100` |

Plus an **inquiry / draft-order path** (not instant checkout) for: 100+ books, multi-location/event orders, high-ticket package CTAs.

---

## 4. The five options — pros and cons

### Option 1: All-Shopify on Ryan subdomain

Shopify hosts both the **sales page** and **checkout** on `book.ryanlevesque.net`. One platform, one admin.

**Pros**
- Simplest operational architecture — one admin for page, products, cart, checkout, orders, reports, inventory, fulfillment
- Fewer platform handoffs between page → cart → checkout → order admin
- Cleaner analytics path when configured well from the start
- Native order export (SKU, qty, address, totals, tags) — perfect for daily CSV to Argo
- Native draft orders for 100+ / inquiry / bulk paths
- Cleanest future 3PL integration path (native Shopify apps for ShipStation, ShipBob, ShipMonk)
- Keap sync via `orders/paid` webhook → Keap REST API is a clean, standard pattern

**Cons**
- Page-building in Shopify must be tested — theme/section system may not match the RTR design quality without friction
- CRM/pixels/forms/high-ticket inquiry routes may need Shopify app or custom theme work
- Editorial updates may be slower if Ryan's team is more comfortable in WordPress
- Storefront must be branded so it doesn't feel like a generic store
- **Pre-order app requires Shopify Payments or PayPal Express** (Shopify's documented constraint) — blocker if Ryan wants a different processor

**Build estimate:** 2-3 weeks. **June 30 fit:** Strong if page POC succeeds.

---

### Option 2: WordPress sales page + Shopify checkout

Sales page stays on Ryan's existing `ryanlevesque.net`. Checkout buttons route to Shopify (cart permalink or Buy Button) on a subdomain.

**Pros**
- Same Shopify order admin strength as Option 1 — exports, draft orders, inventory, reporting
- Keeps the sales page on Ryan's editorial/brand site where the team already works fast
- WordPress lets us own long-form layout, embedded forms, high-ticket inquiry routes natively
- Strong reporting + export path for daily batch fulfillment
- Cleanest future 3PL path (same as Option 1)
- Keap sync still works via Shopify `orders/paid` webhook; Keap web forms can also live on the WordPress page directly

**Cons**
- Two platforms to maintain (WordPress page + Shopify backend)
- Checkout lives in Shopify — branding must be tuned to avoid a jarring handoff
- Buy Button styling is limited once embedded; cart permalinks are usually cleaner
- Same pre-order app + Shopify Payments / PayPal Express constraint as Option 1
- Direct website sales do not automatically create BookScan/Amazon rank credit (true for any option; flagged in the memo)

**Build estimate:** 2-3 weeks. **June 30 fit:** Strong. Lower page-design risk than Option 1.

---

### Option 3: WordPress page + Stripe Payment Links

Sales page in WordPress, checkout via Stripe-hosted Payment Links (one link per tier).

**Pros**
- Fastest way to take money — Payment Links are no-code, hosted by Stripe
- Lowest platform overhead — no Shopify store to maintain
- Good hosted checkout UX out of the box
- Payment Links can collect shipping address, phone, custom fields, organization
- Stripe Tax available with Payment Links
- Stripe webhook → Keap is a clean integration (you control the mapping)

**Cons**
- Stripe is a **payment system, not an order management system** — no native fulfillment status, tags, or workflow
- Daily exports need more manual cleanup than Shopify exports (no native SKU/line-item reporting layer)
- Inventory and reorder reporting are not native — you build the dashboard or use a spreadsheet
- Fulfillment status + tracking updates require a separate manual process
- Bulk tier reporting is possible but less operationally rich than Shopify SKUs
- Pre-order hold is **entirely your responsibility** — Stripe has no "hold until release" concept
- 100+ / bulk / multi-location inquiry requires a separate process (Stripe Invoices) and a separate admin habit

**Build estimate:** 1 week for payment, but 2-3 weeks total once you build the operational layer. **June 30 fit:** Medium-high — fast to launch, weak to operate.

---

### Option 4: WordPress + WooCommerce

Everything inside WordPress. Sales page + checkout + order admin all in Woo.

**Pros**
- Keeps everything inside WordPress — one platform, one login
- Good flexibility if we already have a reliable WP stack on Ryan's site
- WooCommerce Analytics supports filters, segments, CSV exports
- Export automation possible (Customer/Order/Coupon Export extension can auto-send CSV via FTP/HTTP/email)
- WooCommerce + ShipStation is a known integration path
- Native Keap-WooCommerce plugins exist (quality varies — needs vetting)
- Avoids running a separate Shopify store/admin

**Cons**
- WordPress + Woo + plugin stack needs ongoing maintenance, security hardening, and QA
- Higher chance of plugin conflicts, checkout weirdness, hosting fragility under launch traffic
- **Official WooCommerce Pre-Orders extension has a hard constraint**: an order may contain only **one pre-order product and no other products/pre-orders** — this directly fights our bundle model
- Workaround would be to sell as normal products with "ships later" copy (policy + legal decision, not casual)
- Order-management hygiene must be owned by us, not a platform vendor
- If Ryan's site isn't already Woo-ready, launch setup is more fragile than Shopify

**Build estimate:** 2-3 weeks if the WP stack is ready, 4+ weeks if not. **June 30 fit:** Medium. Pre-order constraint is the real risk.

---

### Option 5: Fully custom checkout + Stripe

Custom front-end checkout (or Stripe Checkout hosted) with our own backend handling orders, hold-until-release, Keap sync, admin, exports, refunds.

**Pros**
- Maximum control over offer logic, custom fields, CRM mapping, fulfillment exports, analytics
- **Cleanest Keap integration** — no platform middleman, total control over event flow and tag taxonomy
- Could match RTR's exact funnel without platform compromises (custom quantity selector, conditional upsells, dynamic bulk pricing, etc.)
- Best long-term path **if** RTR becomes a broader owned commerce platform with multiple books, events, recurring launches

**Cons**
- **Wrong default for June 30** — the brief flags this explicitly
- We build: payment success handling, order DB, admin views, exports, refunds, fulfillment status, tracking, notifications, error handling, reporting
- Pre-order hold logic, refund flow, address-change flow are all ours to build
- Higher launch risk than any platform option
- Daily manual batch acceptance (Richard confirmed) **removes the main reason to go custom**
- Realistically 4-6 weeks of focused engineering — we have ~6 weeks total

**Build estimate:** 4-6 weeks. **June 30 fit:** High risk. Only justified if Options 1-4 all fail POC.

---

## 5. Side-by-side summary

| Option | Build | Launch risk | Ops complexity | Keap fit | June 30 fit |
|---|---|---|---|---|---|
| 1. All-Shopify | 2-3 wk | Low | Low | Standard webhook | **Strong (if page POC passes)** |
| 2. WP page + Shopify checkout | 2-3 wk | Low | Medium | Standard webhook | **Strong** |
| 3. WP + Stripe Payment Links | 2-3 wk | Medium | High (manual ops) | Standard webhook | Medium-high |
| 4. WP + WooCommerce | 2-4 wk | Medium | Medium-high | Plugin or webhook | Medium (pre-order constraint) |
| 5. Custom + Stripe | 4-6 wk | High | We own everything | Cleanest, but we build it | **Wrong default — avoid** |

---

## 6. Recommendation for June 30 (as of today, 2026-05-21)

### Primary: **Option 1 — All-Shopify on `book.ryanlevesque.net`**

Start the POC this week. It is the cleanest operational story: one admin for everything, native CSV exports built for Argo, native draft orders for bulk/inquiry, and a standard webhook → Keap pattern I can build in a day.

### Fallback (if Shopify page layer can't match RTR design or CRM needs):
**Option 2 — WordPress page + Shopify checkout.** Keeps the page on Ryan's existing site where the team is fast, while preserving every Shopify backend benefit. Lower page-design risk than Option 1.

### Conditional reroute (if Shopify Payments / PayPal Express is rejected):
If Ryan won't use Shopify Payments or PayPal Express, the Shopify pre-order app path breaks. In that case:
1. First try **Option 2** with a non-app workaround (sell as normal products, tag `hold-until-release`, gate fulfillment internally) — needs a quick legal/policy check
2. Then **Option 3** (Stripe Payment Links) as the fast-launch fallback
3. **Option 5 (custom)** only if 1-3 all fail

### Avoid:
- **Option 4 (WooCommerce)** unless we already have a battle-tested Woo stack — pre-order extension constraint fights our bundle model
- **Option 5 (custom)** for this launch — wrong default given the timeline; revisit for v2

---

## 7. Questions I need answered in this meeting

These block me from starting:

1. **Payment provider** — Are we OK using **Shopify Payments** or **PayPal Express**? Shopify's formal pre-order feature requires one of these.
2. **Sales page hosting** — Can the page live on `book.ryanlevesque.net` (Shopify subdomain), or must it stay under `www.ryanlevesque.net`?
3. **Keap details** I need from whoever owns Keap:
   - Edition (Pro / Max / Ultimate)?
   - REST API enabled + credentials I can use?
   - Existing tag taxonomy, or should I create RTR-specific tags?
   - Existing campaigns/sequences this should trigger?
4. **Argo CSV format** — Has anyone asked Argo what columns they need?
5. **Daily batch owner** — Who logs in daily and sends to Argo?
6. **Geo scope** — US-only at launch, or international?
7. **Bulk tier shipping** — Charged at checkout, flat-rate, included, or quote-based?
8. **Tax setup owner** — Who confirms which states/regions we collect tax in?

## 8. Decisions I need before leaving

| Decision | Owner | Default if undecided |
|---|---|---|
| Primary platform | Team | Option 1 (Shopify), POC starts Mon |
| Fallback platform | Team | Option 2 (WP page + Shopify checkout) |
| Subdomain to test | Team | `book.ryanlevesque.net` |
| Payment processor | Ryan | Shopify Payments |
| Keap edition + API access | CRM owner | Assume REST; surface as blocker if missing |
| Daily batch owner | Richard? | Flag as blocker if no name |
| US-only at launch? | Team | Yes |
| Bulk tier shipping model | Team | Quote-based above 25 books |

## 9. Proposed next steps (if Option 1 is approved)

**Week of 2026-05-21 → 2026-05-28:**
- [ ] Set up Shopify dev store
- [ ] Configure CNAME `book.ryanlevesque.net` → `shops.myshopify.com`
- [ ] Create 5 products with SKUs
- [ ] Build rough RTR landing page in Shopify theme
- [ ] Connect Shopify Payments (or chosen processor) in test mode
- [ ] Install + test a pre-order app with hold-until-release
- [ ] Wire one test order: cart → paid → webhook → Keap with tier tag
- [ ] Export one test CSV in a format we can show Argo

**Acceptance test for POC (demo at 2026-05-29 gate):**
- Buyer completes checkout on one tier
- Order shows in Shopify admin as `paid` + `unfulfilled`
- Order does **not** auto-fulfill (pre-order hold works)
- CSV export includes every field Argo needs
- Contact lands in Keap with correct tier tag
- Daily batch routine takes <15 minutes

**If POC passes:** Lock Option 1 on 2026-05-29. Build remaining tiers + draft-order flow + full page polish week of 2026-06-01. Internal QA + payment go-live week of 2026-06-15. Soft launch buffer 2026-06-22 to 2026-06-30.

**If POC fails on page layer:** Switch to Option 2 same week.
**If POC fails on payment provider / pre-order:** Revisit Options 2 → 3 → 5 in that order.

## 10. What I commit to if we agree on Option 1 today

- Working Shopify dev store with all 5 tiers by **2026-05-26**
- Keap sync wired for at least one tier by **2026-05-28**
- Ready to demo end-to-end flow at the **2026-05-29 decision gate**

---

**Reference:** Full tech-lead memo at `../brief/2026-05-20-book-funnel-checkout-backend-decision-memo.md`
