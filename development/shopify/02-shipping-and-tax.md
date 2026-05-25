# 02 — Shipping & Tax Setup

## Shipping zones

For POC and launch:

| Zone | Countries | Status |
|---|---|---|
| Zone 1 — United States | US only | Active |
| Zone 2 — International | Everywhere else | **Blocked at launch** (`No shipping rates` = forces customer to inquiry path) |

**Decision needed:** confirm US-only at launch (open question from the meeting doc).

## Shipping profiles & rates

Two strategies. Pick one per the team's preference:

### Strategy A — Flat rate per tier (recommended for POC speed)

Define a custom shipping profile per product. Customer sees one price at checkout.

| Product | Shipping rate (USD) | Reasoning |
|---|---|---|
| `RTR-BUNDLE-1` | `$TBD` flat | Single book + bundle, light parcel |
| `RTR-HC-10` | `$TBD` flat | One box of 10 books |
| `RTR-HC-25` | `$TBD` flat | One or two boxes |
| `RTR-HC-50` | `$TBD` flat | Multiple boxes — small freight |
| `RTR-HC-100` | `$TBD` flat | Likely freight/pallet — confirm with Argo |

**Pros:** Simple, predictable, no carrier API integration, customer sees price immediately.
**Cons:** Risk of under-charging on long-distance bulk; risk of over-charging on local single-book.

### Strategy B — Carrier-calculated rates

Use Shopify's carrier-calculated shipping (USPS, UPS, FedEx). Requires:
- Annual Shopify plan or higher (for carrier-calculated shipping on standard plans), OR
- A shipping app

**Pros:** Always accurate.
**Cons:** Requires accurate weights/dimensions on every product (we don't have these yet), more complex to configure, harder to predict customer cost.

### Strategy C — Quote-based for tier-50 / tier-100 (hybrid)

- Tiers 1, 10, 25: flat rate (Strategy A)
- Tiers 50, 100: **disable instant checkout**, force inquiry → draft order with quoted shipping

This is operationally safest for the bulk tiers because:
- Freight quotes vary wildly by destination
- The team can confirm with Argo before quoting
- Reduces risk of under-charging on a single large order

**Recommendation:** Strategy C for launch. Adjust after first 30 days of real data.

To implement Strategy C in Shopify:
- Tier 50 and Tier 100 products → set status to `Active` but **remove from Online Store sales channel** (only available via cart permalink from inquiry follow-up), OR
- Keep them on the store with a high flat rate (e.g., `$999 shipping`) so checkout is technically possible but practically a "contact us" trigger, OR
- Set tier 50/100 to inventory `0` with "continue selling when out of stock" off → forces inquiry

The cleanest is to **remove tier 50/100 from the Online Store channel** and only generate cart permalinks for them after the inquiry conversation.

## Tax setup

**Critical:** tax setup needs review by a tax advisor before launch. Do **not** assume defaults are correct.

### Shopify tax basics

Shopify collects tax in regions where the merchant says they're registered. Default is **no collection** until you add a nexus.

### Steps for POC

1. Shopify admin → Settings → Taxes and duties → United States
2. Add tax registration for the home state of the legal entity selling the books (likely Ryan's business state)
3. For POC, that's enough — leave other states unchecked
4. Tax will calculate automatically based on shipping address + registered nexus

### Before launch (NOT before POC)

- Identify all states where the business has economic nexus (sales threshold + transaction threshold vary by state)
- Likely candidates for high-volume launches: CA, TX, NY, FL, IL, PA, WA, MA
- Tax advisor confirms which states need registration
- Add each registered state in Shopify
- Decide whether shipping is taxable in each state (Shopify handles this per-state automatically)
- For digital bonuses included in the bundle: some states tax digital goods, some don't. The bundle SKU is treated as one taxable item — but confirm with advisor.

### Tax exemption

For bulk-tier buyers who are tax-exempt (resellers, nonprofits, etc.):
- POC: not required
- Launch: collect tax-exempt certificates via draft order workflow
- Future: Shopify has tax exemption tagging on customer records

## Acceptance check for this section

- [ ] Shipping zones configured: US active, international blocked
- [ ] Shipping rates configured per chosen strategy (recommendation: Strategy C)
- [ ] Tier 50 and Tier 100 routed to inquiry workflow, not instant checkout
- [ ] Home-state tax registration added in Shopify
- [ ] Tax calculates correctly on a test order (verify cart shows tax line)
- [ ] Tax advisor engagement scheduled before launch (not blocking POC)
