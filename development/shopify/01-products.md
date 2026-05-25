# 01 — Products Setup

## Approach: five separate products (not one product with five variants)

**Recommendation: create 5 distinct products**, not one product with 5 variants.

**Why:**
- Cleaner per-tier reporting in Shopify analytics
- Cleaner SKU mapping for Argo CSV exports
- Cart permalinks are simpler (one URL per tier)
- Inventory tracking per tier is independent (helps the "when do we reprint?" question)
- Each tier can have its own description/imagery/upsell logic without variant gymnastics
- If we later want a quantity-selector pattern, we can add it without rebuilding

**Trade-off:** Bonuses/digital items inside the bundle exist conceptually inside each tier, not as separate line items. That's fine because Argo only ships the hardbacks — bonuses are fulfilled by Keap/email.

## Common product fields

Every product needs:

| Field | Value |
|---|---|
| Vendor | `Ryan Levesque` (or `Return to Real`) |
| Product type | `Book — Pre-Order` |
| Collection | `RTR Launch` |
| Tags | `rtr-launch`, `preorder`, `hold-until-release`, + tier-specific tag (see below) |
| Status | `Draft` until POC sign-off, then `Active` |
| Sales channels | `Online Store` + `Buy Button` (Buy Button required for WordPress embed if not using cart permalinks) |
| Track inventory | Yes |
| Continue selling when out of stock | **Yes** (pre-orders) — confirm with team |
| Charge tax | Yes (subject to nexus settings — see `02-shipping-and-tax.md`) |
| Requires shipping | Yes |
| Country/region of origin | `United States` (assumed — confirm) |

## Per-tier product spec

> `$TBD` = needs pricing from the team. `[weight]` = needs hardback weight + bundle physical contents.

### Product 1 — Return to Real Launch Bundle

| Field | Value |
|---|---|
| Title | `Return to Real — Launch Bundle` |
| Handle (URL slug) | `rtr-launch-bundle` |
| SKU | `RTR-BUNDLE-1` |
| Price | `$TBD` |
| Compare-at price | `$TBD` (if discount framing) |
| Cost per item | `$TBD` |
| Weight | `[bundle physical weight]` |
| Tags | `rtr-launch`, `preorder`, `hold-until-release`, `tier-bundle` |
| Inventory tracked | Yes |
| Description | Short marketing description — the WordPress page sells, this is just for order/receipt clarity |

**What's included (to confirm with team):**
- 1 × hardback `Return to Real`
- Digital bonuses (ebook? audio? training access?)
- Signed bookplate? Personal note?

### Product 2 — Launch Bundle + 10 Hardbacks

| Field | Value |
|---|---|
| Title | `Return to Real — Launch Bundle + 10 Hardbacks` |
| Handle | `rtr-launch-bundle-10` |
| SKU | `RTR-HC-10` |
| Price | `$TBD` |
| Compare-at | `$TBD` |
| Weight | `[hardback weight × 10 + bundle weight]` |
| Tags | `rtr-launch`, `preorder`, `hold-until-release`, `tier-10`, `bulk` |
| Inventory tracked | Yes |

### Product 3 — Launch Bundle + 25 Hardbacks

| Field | Value |
|---|---|
| Title | `Return to Real — Launch Bundle + 25 Hardbacks` |
| Handle | `rtr-launch-bundle-25` |
| SKU | `RTR-HC-25` |
| Price | `$TBD` |
| Compare-at | `$TBD` |
| Weight | `[hardback weight × 25 + bundle weight]` |
| Tags | `rtr-launch`, `preorder`, `hold-until-release`, `tier-25`, `bulk` |
| Inventory tracked | Yes |

### Product 4 — Launch Bundle + 50 Hardbacks

| Field | Value |
|---|---|
| Title | `Return to Real — Launch Bundle + 50 Hardbacks` |
| Handle | `rtr-launch-bundle-50` |
| SKU | `RTR-HC-50` |
| Price | `$TBD` |
| Compare-at | `$TBD` |
| Weight | `[hardback weight × 50 + bundle weight]` |
| Tags | `rtr-launch`, `preorder`, `hold-until-release`, `tier-50`, `bulk` |
| Inventory tracked | Yes |

### Product 5 — Launch Bundle + 100 Hardbacks

| Field | Value |
|---|---|
| Title | `Return to Real — Launch Bundle + 100 Hardbacks` |
| Handle | `rtr-launch-bundle-100` |
| SKU | `RTR-HC-100` |
| Price | `$TBD` |
| Compare-at | `$TBD` |
| Weight | `[hardback weight × 100 + bundle weight]` |
| Tags | `rtr-launch`, `preorder`, `hold-until-release`, `tier-100`, `bulk` |
| Inventory tracked | Yes |

## Collection

Create one collection to group everything:

| Field | Value |
|---|---|
| Title | `RTR Launch` |
| Handle | `rtr-launch` |
| Type | Manual (or Smart with rule `tag equals rtr-launch`) |
| Products | All 5 above |

## Tag taxonomy (reused across products, orders, customers)

| Tag | Used on | Purpose |
|---|---|---|
| `rtr-launch` | Products, orders | Top-level launch identifier |
| `preorder` | Products, orders | Identifies pre-order status |
| `hold-until-release` | Products, orders | Signals Argo / fulfillment to hold |
| `tier-bundle` | Products, orders | Tier identifier (replace with tier-10, tier-25, etc.) |
| `tier-10`, `tier-25`, `tier-50`, `tier-100` | Products, orders | Per-tier identifiers |
| `bulk` | Products tier-10 and up | Used for shipping rule + Keap segmentation |
| `keap-synced` | Orders | Set by webhook handler after successful Keap push |
| `keap-failed` | Orders | Set if Keap push fails — operational alert |

## Inventory

For POC, set inventory to a large number (e.g., `9999`) on each product. We're using the tracking only for reporting — actual stock is held at Argo's warehouse, not in Shopify.

If we later integrate Argo natively, inventory sync becomes a real concern. For now: track to count units sold per tier.

## Images / media

For POC, one image per product is fine (book mockup / bundle mockup). Production needs:
- Bundle hero
- Hardback hero
- Lifestyle shot (optional)
- Each bulk tier could reuse the same hardback + bundle hero

## Draft orders (for 100+ / inquiry)

Don't create a product for "100+ / custom" — use **draft orders** from the Shopify admin instead.

Workflow:
1. Inquiry form submission on WordPress lands in CRM / inbox
2. Sales follows up → confirms specs
3. Admin opens Shopify → Orders → Drafts → creates draft order
4. Custom line item with negotiated price, custom shipping
5. Send invoice (secure Shopify-hosted payment link) to buyer
6. Buyer pays → becomes a regular order with all the same fields + exports

No product setup needed for this path. Just document the SOP for whoever handles inquiries.

## Acceptance check for this section

- [ ] All 5 products created with SKUs `RTR-BUNDLE-1` / `RTR-HC-10` / `-25` / `-50` / `-100`
- [ ] Each product tagged correctly per the tag taxonomy
- [ ] Collection `RTR Launch` created and contains all 5
- [ ] Inventory tracked = on, count = 9999
- [ ] Status = `Draft` for POC; switch to `Active` only after POC sign-off
- [ ] Test that admin can create a draft order for a hypothetical 200-book order
