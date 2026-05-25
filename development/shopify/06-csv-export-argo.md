# 06 — Daily CSV Export to Argo

The launch fulfillment model is **manual daily CSV** — Richard confirmed this is acceptable. Day-one we don't need a native Argo integration.

## What Shopify exports natively

Shopify's order export (Orders → Export) produces a CSV with these columns out of the box (subset most relevant to Argo):

- Name (order number, e.g., `#1001`)
- Email
- Phone
- Financial Status (`paid`, `refunded`, `pending`)
- Fulfillment Status (`unfulfilled`, `fulfilled`, `partial`)
- Currency
- Subtotal, Shipping, Taxes, Total
- Discount Code, Discount Amount
- Created at (paid date)
- Lineitem name, Lineitem price, Lineitem compare at price, **Lineitem sku**, **Lineitem quantity**, Lineitem requires shipping, Lineitem taxable, Lineitem fulfillment status
- Billing Name, Billing Street, Billing Address1, Billing Address2, Billing Company, Billing City, Billing Zip, Billing Province, Billing Country, Billing Phone
- **Shipping Name, Shipping Company, Shipping Street, Shipping Address1, Shipping Address2, Shipping City, Shipping Zip, Shipping Province, Shipping Country, Shipping Phone**
- Notes
- Note Attributes
- Cancelled at
- Payment Method
- Refunded Amount
- Vendor
- Tags
- Risk Level
- Source

That's most of what a 3PL needs.

## Argo's required columns — STILL UNKNOWN

**This is a blocker we have to resolve before launch.** Someone on the team must ask Argo:

> What CSV format do you need? Please send us a sample template / column spec.

Until we have that, we're guessing. The POC can demo a **proposed** CSV format that uses Shopify's native fields — see template below.

## Proposed Argo CSV format (POC demo version)

| Column | Source (Shopify field) | Example |
|---|---|---|
| `order_number` | Name | `1001` |
| `paid_date` | Created at | `2026-06-15T10:32:00Z` |
| `buyer_email` | Email | `jane@example.com` |
| `buyer_phone` | Phone | `+1-555-555-0101` |
| `ship_name` | Shipping Name | `Jane Doe` |
| `ship_company` | Shipping Company | `Acme Inc.` |
| `ship_address_1` | Shipping Address1 | `123 Main St` |
| `ship_address_2` | Shipping Address2 | `Suite 200` |
| `ship_city` | Shipping City | `Austin` |
| `ship_state` | Shipping Province | `TX` |
| `ship_zip` | Shipping Zip | `78701` |
| `ship_country` | Shipping Country | `US` |
| `ship_phone` | Shipping Phone | `+1-555-555-0101` |
| `sku` | Lineitem sku | `RTR-HC-25` |
| `quantity` | Lineitem quantity | `1` |
| `tier_label` | Lineitem name | `Return to Real — Launch Bundle + 25 Hardbacks` |
| `unit_price` | Lineitem price | `175.00` |
| `subtotal` | Subtotal | `175.00` |
| `shipping_charge` | Shipping | `15.00` |
| `tax_charge` | Taxes | `14.44` |
| `order_total` | Total | `204.44` |
| `hold_until_release` | Tag `hold-until-release` present → `Y` | `Y` |
| `tags` | Tags | `rtr-launch, preorder, hold-until-release, tier-25` |
| `notes` | Notes | `Pre-order — hold until 2026-09-15` |
| `payment_status` | Financial Status | `paid` |
| `fulfillment_status` | Fulfillment Status | `unfulfilled` |

## Daily batch workflow

Documented SOP for whoever owns the daily batch (open question — needs an owner):

1. **Log into Shopify admin** (any time, but ideally early afternoon to capture morning orders)
2. **Orders → All orders**
3. **Filter:**
   - Financial status: `Paid`
   - Fulfillment status: `Unfulfilled`
   - Tag: `rtr-launch`
   - Date: yesterday + today (or whatever cadence the team picks)
4. **Optional: exclude `hold-until-release` orders** if Argo wants only ready-to-ship orders. (For pre-orders before release date, this filter keeps the held orders out of the batch.)
5. **Export → As CSV** → choose the column set that matches the Argo template
6. **Save** as `rtr-batch-YYYY-MM-DD.csv` in the shared fulfillment folder
7. **Quick QA**: open in Excel/Sheets, confirm:
   - No empty shipping addresses
   - SKUs all match expected tier codes
   - Quantities make sense
   - No `pending` payment statuses snuck in
8. **Send to Argo** per the channel they prefer (email attachment, portal upload, SFTP — depends on what they say)
9. **Log batch in tracking spreadsheet**: date, order count, total units, sent-to-Argo timestamp, who sent it
10. **Later: when Argo returns tracking numbers**, update orders manually in Shopify (Orders → mark fulfilled → enter tracking)

**Target time per batch: under 15 minutes** (per the brief's acceptance test).

## Automation opportunities (post-launch)

If the daily batch volume gets painful, options to automate:

| Approach | Effort | When worth it |
|---|---|---|
| Shopify Flow → email CSV daily | Low | If Argo accepts email batches |
| Custom export script via Shopify Admin API → SFTP to Argo | Med | If Argo wants SFTP |
| Shopify app store fulfillment-export apps | Low | If one matches Argo's spec |
| ShipStation integration | Med | If Argo accepts ShipStation orders |

For POC and launch: **manual is fine**. Don't build automation now.

## Acceptance check for this section

- [ ] Test order produces a Shopify CSV export with all proposed Argo columns populated
- [ ] Filter combo `paid` + `unfulfilled` + `tag:rtr-launch` returns exactly the expected test orders
- [ ] CSV opens cleanly in Excel/Google Sheets without column-misalignment
- [ ] Daily batch SOP documented and walked through with the assigned owner (when assigned)
- [ ] Argo asked for their CSV column spec — answer captured in this file
- [ ] Decision made: do held pre-orders get exported with `hold_until_release=Y`, or excluded entirely from the batch?
