# RTR Book Funnel Checkout / Backend Decision Memo

Prepared: 2026-05-20  
Project: Return to Real book launch funnel  
Decision window: before the 2026-05-29 CRM/payment path gate  
Launch requirement: pre-orders live and able to take money by 2026-06-30

## Executive Recommendation

Use **Shopify for checkout, order admin, reporting, and fulfillment operations either way**. The first thing to test should be whether the whole RTR funnel can run cleanly in Shopify on a Ryan Levesque subdomain, such as `book.ryanlevesque.net` or `returntoreal.ryanlevesque.net`.

If Shopify can support the required sales-page design, CRM/pixels, high-ticket inquiry routes, checkout, order exports, reporting, and fulfillment workflow quickly, choose **all-Shopify**. If the Shopify page layer creates brand/design/CRM friction, keep the sales page on Ryan's existing site and use Shopify only for checkout/backend operations.

The reason is not that Shopify will automatically solve the whole funnel. The reason is that Shopify gives the team the cleanest launch-safe operating layer for the boring but critical work: paid orders, shipping addresses, line items, tax/shipping totals, order tags, fulfillment status, order exports, inventory views, sales reports, draft invoices, and a future path to 3PL automation.

Given Richard's update that daily manual fulfillment batching is acceptable, the launch no longer needs full 3PL automation on day one. The safer question becomes:

> Which option lets us sell from a Ryan-owned domain or subdomain, then collate paid orders once daily and send a clean batch to Argo/3PL/internal ops without building brittle custom infrastructure?

On that standard, Shopify is currently the best ecommerce/backend test. The open decision is whether Shopify should also host the sales page.

Recommended first-pass test pattern:

1. Create a Shopify POC on a Ryan subdomain such as `book.ryanlevesque.net`.
2. Build a rough Shopify-hosted RTR sales page with one product/tier and checkout.
3. Build a WordPress/HTML POC that links from Ryan's existing site into Shopify checkout.
4. Create Shopify products/variants for:
   - Launch bundle only.
   - Launch bundle + 10 hardbacks.
   - Launch bundle + 25 hardbacks.
   - Launch bundle + 50 hardbacks.
   - Launch bundle + 100 hardbacks.
5. Keep 100+ books, multi-location shipping, high-ticket + bulk combinations, and unusual requests as inquiry/draft-order workflows.
6. Run daily manual order export until Argo or another 3PL integration is verified.

## Local Project Requirements This Memo Uses

Source files:

- `Project Briefing/2026-05-20-ryanlevesque-net-book-funnel-marketing-dev-handoff.md`
- `Project Briefing/2026-05-19-rtr-book-launch-funnel-master-brief.md`
- `Research/funnel-examples/2026-05-20-book-funnel-evidence-and-rtr-framework.md`
- `Research/print-fulfillment/joel-miller-printing-recommendations.pdf`

Launch backend must support:

- Entry launch bundle purchase.
- Bulk hardback paths for 10 / 25 / 50 / 100.
- Custom path for 100+ and multi-location/event orders.
- High-ticket inquiry paths, not necessarily instant checkout.
- Payment, shipping address, tax/shipping totals, order status, fulfillment status, and internal notification.
- Reporting on units sold so the team can decide when to print/order more.
- Manual daily order batch export if automation is not ready.

## Example Funnel Stack Check

I inspected the example book funnel URLs from `Research/funnel-examples/2026-05-20-book-funnel-evidence-and-rtr-framework.md` for public Shopify markers such as `cdn.shopify.com`, `myshopify`, `Shopify.theme`, and `shopify-section`.

Result: none of the inspectable example funnels appeared to use Shopify as the visible frontend/cart layer.

Observed public markers:

- `the5typesofwealth.com`: Webflow markers.
- `mindyourmindsetbook.com`: WordPress + HubSpot markers.
- `melrobbins.com/book/the-let-them-theory`: WordPress + HubSpot markers.
- `yourbestyeareverbook.com`: WordPress + HubSpot markers.
- `buybackyourtime.com`: Wix markers.
- `codiesanchez.com/book`: WordPress + HubSpot markers.
- `info.contrarianthinking.co/book`: HubSpot markers.
- `stevenbartlett.com/the-book.html`: no Shopify markers found in the fetched HTML.
- `worthybook.com`: local fetch failed, so no tech conclusion.
- `aliabdaal.com/feel-good-productivity`: local fetch returned 403, so no tech conclusion.

Practical implication: these examples are useful for page strategy, proof, bonuses, and retailer-routing mechanics. They are weaker evidence for RTR's direct-checkout backend choice because most are not trying to do RTR's intended owned checkout + bulk-order + fulfillment/reporting workflow.

## All-Shopify vs WordPress + Shopify

This is a valid option and should be tested. Shopify can host the public page, not only checkout. Shopify supports online store pages, custom domains, themes, sections, blocks, page/blog templates, products, cart, checkout, order admin, fulfillment, and reporting. Sources: [Shopify pages](https://help.shopify.com/en/manual/online-store/add-edit-pages), [Shopify sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks), [Shopify domains](https://help.shopify.com/en/manual/domains).

The question is not "can Shopify host the sales page?" It can. The question is whether Shopify can host this specific RTR sales page as quickly and cleanly as Ryan's existing site can.

The current project brief says:

- Target site: `ryanlevesque.net`.
- Verbal campaign URL: `ReturnToRealBook.com`.
- The page should likely live on Ryan's owned site.
- Derick is already the build owner for the page/checkout path.

Those assumptions originally pushed toward a WordPress sales page. The later domain research changes the recommendation: Shopify can also live on a Ryan-owned subdomain, so all-Shopify should be the first POC unless the team already knows Shopify cannot match the page/design/CRM needs quickly.

### When all-Shopify is better

Use all-Shopify if:

- The team is comfortable making a Ryan-owned subdomain, such as `book.ryanlevesque.net`, the Shopify storefront.
- `ReturnToRealBook.com` can simply redirect to that Shopify-hosted landing page.
- Derick/design can reproduce the required long-form book page in a Shopify theme/page builder as fast as WordPress.
- The Shopify page can match the premium RTR design direction without theme fights.
- CRM/pixels/forms can be implemented cleanly in Shopify.
- The team wants one admin system for page, products, checkout, orders, reporting, inventory, and fulfillment.

All-Shopify is the simplest operationally if the page build is also strong.

### When WordPress page + Shopify checkout is better

Use the split approach if:

- The public page must live under the existing `www.ryanlevesque.net` site rather than a Shopify storefront/subdomain.
- The WordPress environment is already faster for Derick to build and edit.
- The sales page needs custom long-form layout, custom sections, embedded forms, high-ticket inquiry routes, or brand patterns already available on Ryan's site.
- Marketing wants the page to feel like Ryan's editorial/brand site first and ecommerce second.
- Shopify is mainly needed for checkout, tax/shipping, order admin, exports, inventory, and 3PL readiness.

This is a "best tool for each layer" approach: WordPress handles persuasion; Shopify handles ecommerce operations.

### Decision rule

Run both proof-of-concepts quickly:

1. Shopify-hosted page POC: build a rough RTR landing page in Shopify on a Ryan subdomain with one product/tier and checkout.
2. WordPress + Shopify POC: build one WordPress/HTML button/cart-permalink flow into Shopify checkout.

Pick all-Shopify if the page can be built as beautifully and quickly there. Pick WordPress + Shopify if the Shopify page feels slower, more constrained, or causes domain/brand/CRM friction.

## Domain Architecture Options

`ReturnToRealBook.com` should stay what the brief says it is: a simple marketing/verbal domain that redirects to the real landing page. The real landing page can be either on `ryanlevesque.net` or on a Shopify subdomain of `ryanlevesque.net`.

Shopify supports this. Shopify's docs explicitly say that if a merchant wants to keep the root domain on another website and use a subdomain for Shopify, they can connect a third-party subdomain to Shopify. The DNS setup is a CNAME record for the chosen subdomain pointing to `shops.myshopify.com`, then verification inside Shopify admin. Source: [Shopify connecting a third-party subdomain](https://help.shopify.com/en/manual/domains/add-a-domain/connecting-domains/connect-subdomain).

### Option A: All-Shopify on a Ryan Levesque subdomain

Example:

- `ReturnToRealBook.com` redirects to `https://book.ryanlevesque.net/`
- `book.ryanlevesque.net` is the Shopify store.
- The RTR sales page is the Shopify homepage or a Shopify page/template.
- Products, cart, checkout, order admin, reporting, inventory, and fulfillment all live in Shopify.

This is the cleanest single-platform path if the Shopify page can be made good enough quickly.

Good subdomain candidates:

- `book.ryanlevesque.net`
- `returntoreal.ryanlevesque.net`
- `shop.ryanlevesque.net`
- `checkout.ryanlevesque.net`

Best fit: `book.ryanlevesque.net` or `returntoreal.ryanlevesque.net`, because they feel like the campaign rather than a generic store.

### Option B: WordPress landing page on Ryan's site, Shopify on a Ryan Levesque subdomain

Example:

- `ReturnToRealBook.com` redirects to `https://www.ryanlevesque.net/return-to-real/`
- The landing/sales page lives on the existing Ryan site.
- Checkout buttons go to Shopify cart/checkout on `https://checkout.ryanlevesque.net/` or `https://book.ryanlevesque.net/`.
- Shopify handles products, cart, checkout, orders, exports, reports, inventory, and 3PL readiness.

This is the best split-stack path if the existing Ryan site is materially faster/better for the sales page, CRM embeds, analytics, brand design, or high-ticket inquiry routing.

### Option C: Shopify in a subdirectory of `ryanlevesque.net`

Example:

- `https://www.ryanlevesque.net/return-to-real/` is WordPress.
- `https://www.ryanlevesque.net/shop/` is Shopify.

Do **not** assume this is available as a simple Shopify domain setup. Shopify's standard domain docs support root domains and subdomains; a Shopify store on a subdirectory of an existing WordPress site would require additional proxy/headless/custom infrastructure and should not be the default launch path.

### Recommended domain test

Run the Shopify POC on a subdomain, not the root domain:

1. Choose a candidate such as `book.ryanlevesque.net`.
2. Add a CNAME for `book` pointing to `shops.myshopify.com`.
3. Connect and verify `book.ryanlevesque.net` inside Shopify.
4. Build a rough RTR page in Shopify.
5. Point `ReturnToRealBook.com` temporarily to the POC URL or, later, permanently redirect it to the chosen live landing page.

This preserves `ryanlevesque.net` while letting the team test the simplest all-Shopify path.

## Option Comparison

| Option | Best use | Fit for June 30 | Main strengths | Main risks |
| --- | --- | ---: | --- | --- |
| All Shopify on Ryan subdomain | Simplest single-platform option if the whole page can be built well in Shopify. | High if page design is achievable quickly; medium if the page needs heavy custom design. | One admin for page/products/cart/checkout/orders/reports/fulfillment; fewer platform handoffs; clean subdomain setup. | Page design/CRM/pixel/high-ticket routing must be proven; may be slower if Ryan's existing site patterns already live in WordPress. |
| WordPress page + Shopify backend/cart | Strongest launch-safe ecommerce backend while keeping page design on Ryan's site. | High | Order exports, fulfillment status, sales reports, inventory tracking, shipping/tax setup, draft invoices, future 3PL path. | Requires Shopify setup; external checkout feel; formal pre-order support needs a Shopify app and eligible payment setup. |
| WordPress page + Stripe Checkout/Payment Links | Fastest simple payment setup if order ops stay manual. | Medium-high | Low code; Stripe-hosted checkout; can collect shipping, phone, tax, custom fields; supports manual fulfillment from dashboard/reports. | Weak as order-management system; less native inventory/reporting/fulfillment workflow; multiple tiers can become a collection of links. |
| WordPress + WooCommerce | Strong if team wants everything inside WordPress. | Medium | Native WordPress ownership; Woo analytics; shipping zones; order export extensions; ShipStation/Woo integrations exist. | Plugin/update/security complexity; pre-order extension has constraints; operational reliability depends on WP hosting/plugin stack. |
| Fully custom Stripe backend | Best only if the funnel logic becomes unique enough to justify engineering. | Low for June 30 | Maximum control over offer logic, custom fields, CRM, fulfillment exports, analytics. | Highest build/QA burden; must build order database/admin/export/refund/support workflows; unnecessary if daily CSV is acceptable. |

## Option 1: All-Shopify On A Ryan Subdomain

### What this means

Shopify hosts the sales page and the ecommerce backend on a Ryan-owned subdomain.

Example:

- `ReturnToRealBook.com` redirects to `https://book.ryanlevesque.net/`.
- `book.ryanlevesque.net` is the Shopify storefront.
- The RTR landing/sales page is built in Shopify as the homepage or a custom page/template.
- Products, cart, checkout, orders, exports, sales reports, inventory, draft orders, and fulfillment workflows all live in Shopify.

### Why this may be the cleanest path

This avoids a split between the page platform and the commerce platform. The buyer starts on Shopify, clicks into Shopify cart/checkout, pays in Shopify, and the team manages paid orders in Shopify. It is the simplest mental model for launch operations.

This path is strongest if:

- The Shopify page can match the RTR design quality quickly.
- CRM/pixels/forms can be implemented cleanly in Shopify.
- High-ticket package CTAs can route to existing inquiry/application flows from Shopify.
- `ReturnToRealBook.com` can redirect directly to the Shopify subdomain.
- The team wants one admin for product setup, sales page, checkout, orders, reports, and fulfillment.

### Pros

- Simplest operational architecture.
- Fewer platform handoffs between page, cart, checkout, and order admin.
- Cleaner analytics path if configured well from the start.
- Easier for support/ops to understand: one Shopify order system.
- Same Shopify benefits as the split approach: exports, draft orders, inventory, reporting, tax/shipping setup, and future 3PL readiness.

### Cons / risks

- Shopify page-building must be tested; do not assume the theme/page builder can match the needed RTR sales-page quality without friction.
- CRM/pixels/forms/high-ticket inquiry routing may require Shopify app/theme work.
- Editorial updates may be slower if Ryan's team is more comfortable in WordPress.
- The Shopify storefront must be branded so it does not feel like a generic store.
- If the page eventually needs deep custom editorial/brand behavior, WordPress or a custom page may still be faster.

### Decision test

Choose all-Shopify if Derick/design can build a polished enough page on `book.ryanlevesque.net` quickly and the test checkout/export flow works.

Do not choose all-Shopify merely because it sounds simpler. Choose it only if the page layer is also good enough.

## Option 2: WordPress Page + Shopify Backend/Cart

### What Shopify can do for RTR

Shopify can sit behind a WordPress sales page while still handling checkout and order admin.

Relevant verified features:

- Shopify Buy Buttons can be embedded on WordPress or other external pages, and Buy Button orders are trackable in Shopify admin. Source: [Shopify Buy Button](https://help.shopify.com/en/manual/online-sales-channels/buy-button).
- Shopify cart permalinks can pre-load specific product variants and quantities, including multiple variants, discounts, and tracking parameters. Source: [Shopify cart permalinks](https://help.shopify.com/en/manual/checkout-settings/cart-permalink).
- Shopify order exports include order number, email, payment/financial status, fulfillment status, shipping, taxes, total, line-item quantity/name/SKU, billing/shipping address, notes, tags, source, and payment IDs. Source: [Shopify exporting orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders).
- Shopify sales reports can show orders by time, product, and channel, with common terms such as orders, gross sales, net sales, shipping, tax, and total sales. Source: [Shopify sales reports](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports/sales-report).
- Shopify inventory can track stock levels, adjustments, inventory reports, and low-stock workflows through apps or Shopify Flow. Sources: [Shopify inventory](https://help.shopify.com/en/manual/products/inventory), [Shopify inventory reports](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports/inventory-reports).
- Shopify draft orders can be used for phone/email/custom/B2B-style orders, discounts, wholesale prices, and secure invoice checkout links. Source: [Shopify draft orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/create-orders).
- Shopify shipping zones/rates support flat, price-based, weight-based, free, and carrier/app-calculated rates. Source: [Shopify shipping zones and rates](https://help.shopify.com/en/manual/fulfillment/setup/shipping-rates/setting-up-shipping-rates).
- Shopify US tax setup is built around collecting tax in regions where the merchant is registered; tax setup still needs tax-professional review. Source: [Shopify US taxes](https://help.shopify.com/en/manual/taxes/us/us-tax-setup).

### Pre-order caveat

Shopify's formal pre-order feature requires a pre-order app, and Shopify says pre-orders are currently only available to merchants using Shopify Payments or PayPal Express. Source: [Shopify pre-orders](https://help.shopify.com/en/manual/products/purchase-options/pre-orders).

Practical implication:

- If RTR wants a true platform-recognized pre-order flow, test a Shopify pre-order app early.
- If RTR instead sells a "launch bundle" with very explicit shipping timing and manual fulfillment, confirm compliance with payment provider terms and consumer-protection obligations before launch.

### Manual daily batch workflow in Shopify

This is the launch-safe workflow if Argo is not integrated by June 30:

1. Internal owner logs into Shopify once daily.
2. Filter orders to `Paid` and `Unfulfilled`, and optionally tag/filter by `RTR launch`.
3. Export orders by date or filtered selection.
4. Review CSV columns for name, email, phone, shipping address, line-item SKU, quantity, payment status, fulfillment status, shipping/tax/total, order tags, and notes.
5. Paste/import into a daily `RTR Fulfillment Batch` spreadsheet.
6. Send the batch to Argo/3PL/internal ops.
7. When tracking exists, update Shopify manually or by import/app workflow and mark fulfilled.

This is directly supported by Shopify's order export structure. It does not require 3PL automation on day one.

### Best first implementation shape

Do not overbuild a custom quantity selector unless Derick thinks it is trivial.

Simpler launch model:

- Product/variant 1: `Return to Real Launch Bundle`.
- Product/variant 2: `Launch Bundle + 10 Hardbacks`.
- Product/variant 3: `Launch Bundle + 25 Hardbacks`.
- Product/variant 4: `Launch Bundle + 50 Hardbacks`.
- Product/variant 5: `Launch Bundle + 100 Hardbacks`.

This makes reporting and export cleaner because each paid order maps to a SKU/tier. If the team insists on literal "base bundle auto-selected + hardback quantity selector," cart permalinks can preload multiple variants/quantities, but it should be tested end to end before committing.

### Pros

- Same strong Shopify order admin as all-Shopify while preserving Ryan's existing page layer.
- Strongest reporting and export path for daily batch fulfillment.
- Cleaner future 3PL path than custom Stripe links.
- Draft orders/invoices are useful for custom bulk deals.
- Product/variant SKUs make bulk tier reporting simple.
- Inventory/reorder reporting exists if inventory is tracked properly.

### Cons / risks

- Requires Shopify setup and payment setup.
- Checkout lives in Shopify, so the experience must be branded carefully.
- Buy Button styling is limited after embed; cart permalinks may be cleaner for button-style CTAs.
- Pre-order handling must be decided carefully.
- Direct website sales should not be assumed to create BookScan/Amazon rank credit. Circana says BookScan is point-of-sale tracking covering approximately 85% of U.S. trade print books sold through direct reporting from major retailers, independent bookstores, and others. Treat BookScan as a separate strategic decision if any preorder volume needs to be routed through a reporting retailer. Source: [Circana books / BookScan](https://www.circana.com/industries/books).

## Option 3: WordPress Page + Stripe Checkout / Payment Links

### What Stripe can do

Stripe Payment Links can create reusable, hosted payment pages without code and can be shared or embedded as buy buttons. Stripe states Payment Links support automatic receipts, no-code refunds, limited checkout branding, and more than 40 payment methods depending on eligibility. Source: [Stripe Payment Links](https://docs.stripe.com/payment-links).

Stripe Payment Links can collect:

- Billing and shipping address.
- Phone number.
- Business/individual names.
- Tax IDs.
- Custom fields.
- Automatic tax through Stripe Tax.
- Shipping countries and shipping rates.

Source: [Stripe Payment Links customization](https://docs.stripe.com/payment-links/customize).

Stripe also explicitly says fulfillment can be handled manually by monitoring the dashboard, payment emails, or reports, or automatically through webhooks. Source: [Stripe Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment).

### Manual daily batch workflow in Stripe

1. Create separate Payment Links for each tier:
   - Launch bundle.
   - Bundle + 10.
   - Bundle + 25.
   - Bundle + 50.
   - Bundle + 100.
2. Require shipping address, phone if needed, and custom field for organization/use case if relevant.
3. Internal owner downloads/reviews payments once daily.
4. Export payment/session data and combine with custom fields/shipping address.
5. Send daily fulfillment spreadsheet to Argo/internal ops.

### Pros

- Fastest way to take money from a WordPress landing page.
- Lowest platform overhead.
- Good hosted checkout UX.
- Payment Links can collect shipping and custom fields.
- Stripe Tax is available with Payment Links.

### Cons / risks

- Stripe is a payment system, not a full ecommerce order management system.
- Daily exports may need more manual cleanup than Shopify order exports.
- Inventory/reorder reporting is not as native.
- Fulfillment status and tracking updates need a separate process.
- Bulk tier reporting is possible but less operationally rich than Shopify SKUs/orders.
- If the flow needs a real cart, quantity selector, mixed products, discount logic, and fulfillment status, Stripe-only starts to become a custom backend project.

## Option 4: WordPress + WooCommerce

### What WooCommerce can do

WooCommerce is viable if the team wants the sales page and store to remain inside WordPress.

Relevant verified features:

- WooCommerce Analytics supports date ranges, advanced filters, summary numbers, charts, and sales metrics. Source: [WooCommerce Analytics](https://woocommerce.com/document/woocommerce-analytics/).
- WooCommerce recommends its newer Analytics section for detailed sales data, including filters, segments, CSV exports, and dashboards. Source: [WooCommerce data and reporting](https://woocommerce.com/documentation/woocommerce/data-reporting/).
- WooCommerce's Customer / Order / Coupon Export extension can export orders/customers/coupons in CSV/XML, create custom formats, and automatically export by FTP, HTTP POST, or email to a fulfillment service. Source: [WooCommerce Customer / Order / Coupon Export](https://woocommerce.com/document/ordercustomer-csv-export/).
- WooCommerce shipping zones can be set by country/state/continent/postcode with matching rules. Source: [WooCommerce shipping zones](https://woocommerce.com/document/setting-up-shipping-zones/).
- ShipStation has a WooCommerce integration that imports WooCommerce orders and order notes, but it requires the WooCommerce plugin, WordPress version compatibility, API credentials, and status mapping. Source: [ShipStation WooCommerce integration](https://help.shipstation.com/hc/en-us/articles/360026141671-WooCommerce).

### Pre-order caveat

WooCommerce's official Pre-Orders extension can charge upfront or upon release, track active pre-orders, and manage pre-order emails. But it has a major constraint for RTR if using that extension literally: due to checkout complexity, an order may contain only one pre-order product and no other products/pre-orders. Source: [WooCommerce Pre-Orders](https://woocommerce.com/document/pre-orders/).

Practical implication:

- A simple "one preorder product/tier per checkout" can work.
- A complex bundle + selectable quantities + multiple products cart may fight the official pre-order extension.
- RTR could still sell normal products with clear "ships later" copy, but that is a policy/legal/payment decision, not something to assume casually.

### Pros

- Keeps everything inside WordPress.
- Good flexibility if Derick already controls the WP stack.
- Export automation is possible with official extensions.
- WooCommerce + ShipStation is a known integration path.
- Avoids running a separate Shopify store/admin.

### Cons / risks

- WordPress/Woo/plugin stack needs maintenance and QA.
- More chances of plugin conflicts, security hardening, and checkout weirdness.
- Pre-order extension has constraints that could conflict with a bundle/cart model.
- The team must own order-management hygiene inside WordPress.
- If the current site is not already WooCommerce-ready, launch setup may be more fragile than Shopify.

## Option 5: Fully Custom Stripe Backend

### What it can do

A custom backend could support the ideal version of the funnel:

- Custom package selector.
- Bundle auto-selected with hardback quantity logic.
- Bulk discounts.
- High-ticket + bulk combination requests.
- Custom CRM tagging.
- Daily export with exactly the fields Argo wants.
- Future API integration to Argo/3PL.
- Custom admin dashboard.

Stripe supports custom Checkout/Payment Links fulfillment through webhooks and line-item retrieval, but Stripe's docs also emphasize that automated fulfillment needs webhook handling and idempotent server-side logic. Source: [Stripe Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment).

### Pros

- Maximum control.
- Could match RTR's exact funnel without platform compromises.
- Best long-term if RTR becomes a broader owned commerce platform with recurring launches, multiple books, events, and complex fulfillment.

### Cons / risks

- Wrong default for June 30 unless there is already a working internal backend pattern.
- The team must build and test payment success handling, order database, admin views, exports, refunds, fulfillment status, tracking, notifications, error handling, and reporting.
- Higher launch risk than Shopify or Stripe Payment Links.
- Daily manual batch acceptance removes the main reason to build custom now.

## Fulfillment / 3PL Findings

### Argo

Argo's public site supports the idea that they can be a serious fulfillment partner, but it does not publicly name Shopify or WooCommerce in the pages reviewed.

Verified public claims:

- Argo describes fulfillment services for receiving, storing, picking, packing, and shipping.
- Argo says they connect sales channels with Argo systems for real-time data synchronization.
- Argo says partners get real-time data through online portals or scheduled reports.
- Argo describes a partner portal with shipment costs, delivery time, and shipment metrics.

Sources: [Argo fulfillment services](https://www.argoshipping.com/logistics/fulfillment-services), [Argo homepage](https://www.argoshipping.com/).

Additional caution:

- I found a Shopify App Store listing named [Argo - Argo Fulfillment](https://apps.shopify.com/argo) and a Korean-language Shopify setup guide at [guide.argoport.com/shopify](https://guide.argoport.com/shopify). These suggest that an Argo-branded fulfillment platform can connect to Shopify, but I do **not** treat this as proof that the specific `argoshipping.com` partner named in the print/fulfillment memo has native Shopify integration. The developer/site identity needs to be confirmed directly with Argo before we rely on it.

Practical implication:

- Treat Argo native Shopify/WooCommerce integration as **promising but unverified**.
- Ask Argo directly:
  - Do you have native Shopify integration?
  - Do you have native WooCommerce integration?
  - Can you accept daily Shopify CSV export?
  - Can you accept daily WooCommerce CSV export?
  - Can you accept orders by ShipStation?
  - Can you return tracking numbers in CSV or portal export?
  - What exact CSV columns do you require?
  - Can you hold pre-orders and ship in a later wave?

### Similar 3PL / shipping layer support

If Argo cannot integrate quickly, there are common fallback paths:

- ShipStation imports orders from connected stores like Shopify and Amazon, or from CSV/API/custom store. Source: [ShipStation importing orders](https://help.shipstation.com/hc/en-us/articles/360026156891-Import-Orders-from-a-Store).
- ShipStation's Shopify integration supports order/product imports and custom field data imports. Source: [ShipStation Shopify integration](https://help.shipstation.com/hc/en-us/articles/360026141491-Shopify-Integration-Guide).
- ShipStation's WooCommerce integration imports WooCommerce orders and order notes, but has plugin/API/status-mapping requirements. Source: [ShipStation WooCommerce integration](https://help.shipstation.com/hc/en-us/articles/360026141671-WooCommerce).
- ShipMonk publicly lists Shopify, Shopify Plus, and WooCommerce integrations. Source: [ShipMonk integrations](https://www.shipmonk.com/platform/integrations).
- ShipBob says it integrates with Shopify, WooCommerce, BigCommerce, Squarespace, Amazon, Walmart, and more, and includes inventory/reorder features. Source: [ShipBob fulfillment platform](https://www.shipbob.com/fulfillment-platform/).

This supports the broader conclusion: Shopify and WooCommerce are both easier 3PL integration targets than a fully custom Stripe backend. Shopify is likely the cleaner first operational test.

## If RTR Connects To A 3PL: What Must Be Considered

The key decision is not simply "can Shopify/WooCommerce/Stripe connect to a 3PL?" The key decision is whether the 3PL workflow is operationally safe for a book pre-order campaign with bulk tiers, delayed shipping, and daily reporting needs.

### 1. Integration path

Confirm which path the 3PL actually supports:

- Native Shopify app / native WooCommerce plugin.
- ShipStation or similar shipping middleware.
- Daily CSV/email/portal upload.
- API integration.
- Manual internal batching.

For launch, daily CSV/email/portal upload is acceptable if the order volume is manageable and one person owns the daily routine. A native integration is only better if it handles pre-orders, bulk tiers, tracking returns, and exceptions correctly.

Relevant evidence:

- Shopify says fulfillment-service apps can let merchants request fulfillment, track progress, communicate with the service through the order timeline, cancel fulfillments, revert orders, and receive automatic fulfillment status updates. Source: [Shopify app fulfillment](https://help.shopify.com/en/manual/fulfillment/fulfilling-orders/app-fulfillment).
- Shopify also supports custom fulfillment services where fulfillment emails can be sent when orders/items are marked fulfilled. Source: [Shopify fulfillment setup](https://help.shopify.com/en/manual/fulfillment/setup/fulfillment-options/setting-up-fulfillment).
- ShipStation can import from connected stores, CSV, manual orders, or API. Source: [ShipStation importing orders](https://help.shipstation.com/hc/en-us/articles/360026156891-Import-Orders-from-a-Store).

### 2. Source of truth

Before connecting anything, decide which system is authoritative for each part of the workflow:

- Payment status: Shopify/Stripe/WooCommerce should be the source of truth.
- Customer and shipping address: checkout platform should be the source of truth.
- Inventory on hand: either Shopify/WooCommerce or the 3PL, but not both unless sync is tested.
- Fulfillment status/tracking: ideally the 3PL or ShipStation feeds back into Shopify/WooCommerce.
- Sales reporting and reprint decisions: likely Shopify/WooCommerce exports plus a launch dashboard/spreadsheet.

If this is unclear, a native integration can make operations messier rather than cleaner.

### 3. SKU and product mapping

Each RTR tier needs a clean SKU strategy before orders go live:

- `RTR-BUNDLE-1`
- `RTR-HC-10`
- `RTR-HC-25`
- `RTR-HC-50`
- `RTR-HC-100`
- Optional separate SKUs for bonus/digital access if they need separate fulfillment or CRM triggers.

The 3PL must confirm whether each bundle tier should be sent as:

- One bundle SKU.
- A book quantity line item plus separate digital/bonus lines.
- A kitted/bundled SKU assembled by the 3PL.

This matters because Shopify exports line-item quantity/SKU, and the 3PL will likely fulfill based on SKU, not marketing-package language.

### 4. Pre-order and ship-later handling

RTR needs to avoid accidental early fulfillment or confusing customer promises.

Confirm:

- Can the 3PL hold all orders until a release/ship date?
- Can orders be accepted daily but not shipped until inventory arrives?
- Can the platform tag orders as `preorder`, `RTR launch`, `hold until date`, or similar?
- What happens if someone orders a book tier plus another shippable/non-shippable item?
- Who releases the hold?
- Can the 3PL split orders if digital access is immediate but hardbacks ship later?

Shopify's formal pre-order path requires a pre-order app and eligible payment setup, so this must be tested early if RTR wants a platform-native pre-order flow.

### 5. Order routing and locations

If using Shopify, check whether the 3PL should be set up as a fulfillment location and how Shopify routes orders to that location.

Shopify's order routing can assign orders to locations based on rules, including minimizing split fulfillments, staying within the destination market, and shipping from the closest location. Source: [Shopify order routing](https://help.shopify.com/en/manual/fulfillment/setup/order-routing).

For RTR, the simplest launch setup is probably:

- One fulfillment location for physical hardbacks.
- Digital/bonus fulfillment handled separately by CRM/email.
- 100+ or complex multi-location orders routed to inquiry/draft invoice, not automatic fulfillment.

### 6. Shipping rates, packaging, and bulk tiers

Do not connect a 3PL until the team knows how shipping is priced and presented:

- Are shipping charges included, flat-rate, carrier-calculated, or quote-based?
- Are 10/25/50/100 books shipped as one carton, multiple cartons, or freight?
- Does the 3PL need dimensions/weight per tier?
- Does Shopify/WooCommerce need shipping profiles by SKU/tier?
- Are international orders blocked, quoted manually, or accepted?
- Who pays for failed delivery, reshipments, address corrections, or returned cartons?

Bulk shipping can be where a "simple checkout" becomes financially dangerous. A 100-book order is not operationally the same as a one-book order.

### 7. Data fields and required CSV columns

Ask Argo/3PL for their exact required format before Derick builds anything.

Minimum fields likely needed:

- Order number.
- Paid date.
- Financial/payment status.
- Fulfillment status.
- SKU.
- Product/tier name.
- Quantity.
- Buyer name/email/phone.
- Shipping name/company/address/phone.
- Shipping method.
- Order notes/tags.
- Hold/release date if pre-order.
- Gift/message/organization/use-case field if needed.

Shopify's order export already includes many of these fields, including order number, email, phone, financial status, fulfillment status, line-item quantity/name/SKU, shipping address, notes, tags, source, taxes, shipping, and total. Source: [Shopify exporting orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders).

### 8. Tracking updates and customer communications

Decide how tracking gets back to the buyer:

- Native app sends tracking back to Shopify/WooCommerce automatically.
- ShipStation sends shipment updates back.
- 3PL returns tracking CSV, internal owner imports or manually updates.
- Internal owner sends tracking emails separately.

Shopify says adding a tracking number to a fulfilled order powers order-status tracking, shipping emails, and Shop app tracking; third-party service behavior depends on the service used. Source: [Shopify order tracking](https://help.shopify.com/en/manual/fulfillment/setup/order-status-page/order-tracking).

For launch, this can be manual, but the owner and timing must be explicit.

### 9. Exceptions, cancellations, refunds, and address changes

The team needs a written exception policy before sales start:

- Can buyers change address after payment?
- Who edits the order: internal owner, Shopify admin, 3PL portal, or both?
- What is the cutoff after which changes are impossible?
- How are refunds communicated to the 3PL so canceled orders do not ship?
- What happens with partial refunds or partial shipments?
- Who handles lost/damaged packages?
- Who pays for replacements?

This is especially important for pre-orders because there may be weeks between payment and shipment.

### 10. Reporting and reorder planning

The 3PL connection should not only ship orders. It should help answer:

- How many units sold by tier?
- How many hardbacks are committed but unshipped?
- How many remain available at the 3PL?
- How many are reserved for Amazon/Yankee/retailer strategy?
- When should the next print order be placed?
- Which orders are blocked because of bad address, payment/refund, or unsupported shipping destination?

For launch, Shopify/WooCommerce exports plus a daily spreadsheet may be enough. The key is consistency.

### 11. Test before launch

Run a full rehearsal before accepting live orders:

1. Place test orders for each tier.
2. Export the daily batch.
3. Send/import to the 3PL or ShipStation sandbox/manual workflow.
4. Confirm SKU/quantity/address fields land correctly.
5. Put one order on hold.
6. Cancel/refund one order and confirm it does not ship.
7. Add/update tracking and confirm the customer-facing email/status page behaves correctly.
8. Confirm the report shows units sold and units still unfulfilled.

If any of this fails, use manual daily batching for launch and postpone native 3PL automation.

### 12. Go/no-go rule

RTR should connect the 3PL before June 30 only if all of these are true:

- Argo/3PL confirms the exact integration path.
- SKU mapping is clear.
- Pre-order hold/release behavior is tested.
- Tracking return path is clear.
- Cancellations/refunds cannot accidentally ship.
- A named internal owner can reconcile daily orders.
- A manual fallback exists.

If those conditions are not met, the safer launch model is **Shopify/WooCommerce/Stripe checkout + daily internal fulfillment batch to Argo/3PL**.

## Recommended Decision Path

### Step 1: Run Shopify proof-of-concepts first

Build a test Shopify store with:

- Five test products/variants for the RTR tiers.
- Shipping rates for US only, plus blocked or inquiry-only international if not ready.
- Tax setup reviewed by the relevant owner/tax advisor.
- Draft order test for a custom bulk quote.
- A rough Shopify-hosted RTR page with one product/tier and checkout.
- A WordPress/HTML test page with cart permalink buttons into Shopify checkout.
- One test order export.

Acceptance test:

- Can a buyer click from either the Shopify-hosted page or WordPress page to Shopify checkout, pay, and produce a clean CSV row with SKU/tier/quantity/shipping address/tax/shipping/payment/fulfillment status?
- Can Derick/design build the sales page faster and better in Shopify or WordPress?
- Can internal ops collate paid/unfulfilled orders once daily in under 15 minutes?

### Step 2: Ask Argo for their required ingest format

Do this before overdesigning the backend. If Argo says "send us this CSV every day," the launch backend can stay simple. If Argo says "we have a Shopify app/API," then Shopify becomes even more attractive. If Argo says "we use ShipStation," then Shopify and WooCommerce both remain viable, but Shopify is still cleaner operationally.

### Step 3: Keep Stripe Payment Links as the fallback

If Shopify setup gets bogged down, use Stripe Payment Links for launch bundle and bulk tiers with required shipping address and custom fields. This is the fastest way to take money, but it creates more manual reporting/fulfillment work.

### Step 4: Keep WooCommerce as the WordPress-native fallback

Use WooCommerce if Derick already has a reliable Woo stack on Ryan's site and wants everything in WordPress. Do not choose WooCommerce just to avoid Shopify; choose it only if the team is comfortable owning WooCommerce checkout, plugins, security, and exports.

### Step 5: Defer custom Stripe backend

Do not build custom before June 30 unless all simpler options fail a proof-of-concept test.

## Open Questions For Richard / Derick / Tylene

1. Who owns the daily order batch during the pre-order window?
2. Does Argo require a specific CSV format, portal upload, email batch, ShipStation account, or native integration?
3. Will the June 30 page take payment only from US customers, or also international?
4. Are shipping fees charged now, later, included, or quote-based for bulk tiers?
5. Are taxes collected only where the business is registered, and who confirms tax setup?
6. For bulk orders, does the buyer enter one shipping address only, or can they request multiple destinations?
7. Is each 10/25/50/100 tier a fixed checkout product, or must the buyer literally choose a hardback quantity in a cart?
8. Are ebook/audio/training access grants one per buyer or one per hardback copy?
9. Should custom 100+ orders be paid by Shopify draft order/invoice, Stripe invoice, or sales call follow-up?
10. Does the team care about BookScan signal for any subset of pre-orders, or is direct cash/customer ownership the priority?
11. Which Ryan-owned subdomain should be tested first: `book.ryanlevesque.net`, `returntoreal.ryanlevesque.net`, or another option?
12. Can Derick/design implement the required RTR page design, CRM/pixels, and high-ticket inquiry paths inside Shopify quickly enough?

## Current Recommendation In One Sentence

Use **Shopify for checkout/order admin either way**, test **all-Shopify on a Ryan-owned subdomain first**, and fall back to **WordPress sales page + Shopify checkout/order admin** only if Shopify creates page/design/CRM friction; use manual daily CSV batching for launch and verify Argo integration before automating fulfillment.
