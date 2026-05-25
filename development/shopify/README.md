# Shopify Setup — RTR Book Funnel POC

**Goal:** Get to a working proof-of-concept by **2026-05-29** that proves Shopify can serve as the checkout/backend for the RTR launch, with WordPress holding the sales page.

## Architecture (working assumption)

```
WordPress sales page (ryanlevesque.net/...)
        │
        │  Buy CTAs → cart permalink or Buy Button
        ▼
Shopify storefront on subdomain
(book.ryanlevesque.net or checkout.ryanlevesque.net)
        │
        ▼
Shopify Checkout → Payment → Order created (paid + unfulfilled, pre-order hold)
        │
        ├──→ Webhook: orders/paid → Keap API (tier-tagged contact)
        │
        └──→ Daily CSV export → Argo (manual batch)
```

## What this folder contains

| File | What it covers |
|---|---|
| `01-products.md` | The five tier products + SKUs + fields to fill in |
| `02-shipping-and-tax.md` | Shipping zones/rates and tax setup |
| `03-wordpress-integration.md` | Cart permalinks vs Buy Buttons for WordPress CTAs |
| `04-pre-orders.md` | Pre-order app selection + hold-until-release config |
| `05-keap-webhook.md` | Shopify → Keap webhook integration |
| `06-csv-export-argo.md` | Daily CSV export format for Argo fulfillment |
| `07-domain-setup.md` | CNAME + subdomain config for the checkout |
| `08-poc-acceptance-checklist.md` | The actual May 29 demo checklist |

Work through them roughly in order — each later doc assumes earlier ones are at least drafted.

## Hard constraints (recap)

- **Launch:** 2026-06-30
- **Decision gate:** 2026-05-29 (POC must demo by this date)
- **Pre-orders must not ship early** — hold-until-release required
- **Daily manual CSV to Argo** is the launch fulfillment model
- **Keap** is the CRM — every paid order must sync with a tier tag
- **WordPress** owns the sales page; Shopify owns checkout + order admin

## Items I still need to confirm before setup is final

These are blockers for product/checkout config. Flag during the meeting or get answers ASAP:

- [ ] **Payment processor** — Shopify Payments or PayPal Express? (Required for Shopify's native pre-order app path.)
- [ ] **Pricing** for each of the 5 tiers (compare-at price too, if there's discount framing)
- [ ] **Launch bundle contents** — what's IN the bundle? (ebook, audio, bonuses, signed copy?)
- [ ] **Book physical specs** — hardback weight + dimensions (for shipping rate calc)
- [ ] **Ship date / release date** — exact date pre-orders are allowed to ship
- [ ] **Tax registration states** — which US states are we registered to collect tax in?
- [ ] **Geo scope** — US-only at launch?
- [ ] **Shipping cost model** — flat-rate per tier, carrier-calculated, included, or quote-based above N books?
- [ ] **Keap edition + API credentials** — REST API enabled? Service account / OAuth?
- [ ] **Argo CSV columns** — what exact columns do they need?
- [ ] **Daily batch owner** — who runs the daily export?
- [ ] **Subdomain chosen** — `book.ryanlevesque.net` or `checkout.ryanlevesque.net`?

## Test store status

A Shopify test store already exists. As I work through these docs, I'll align spec ↔ what's already configured in the store. Anything missing or wrong in the existing store gets called out in the relevant doc.

## Out of scope for the POC

To keep the POC focused, the following are explicitly deferred until after the May 29 gate:

- Final sales page design and copy
- Production payment processor setup (test mode is fine for POC)
- Full tax registration review with tax advisor
- Argo native API integration (CSV is the launch model)
- High-ticket inquiry form design (draft-order workflow is fine for POC)
- BookScan / retailer-routing strategy
- International shipping
- Tracking number sync back from Argo to Shopify
