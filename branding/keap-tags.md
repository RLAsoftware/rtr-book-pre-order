# Keap Tags — RTR Pre-Order Launch

Operator-facing reference for the eight Keap tags this checkout uses. Created and maintained inside **Keap admin → CRM → Settings → Tags**.

All tags follow the **WGS / "6th Division" naming convention**:

```
<Division>  <CID>  <Campaign Name>  <Position>. <Tag Name>
```

For the RTR launch:

- **Division**: `10. Marketing` (these tags drive launch follow-up emails)
- **CID**: `13703`
- **Campaign Name**: `RTR Pre-Order Launch`
- **Category**: `02. History` for every tag below — set this in Keap's *category* dropdown when creating each tag. History (rather than Status) means a buyer who returns later at a different tier accumulates the second tag without losing the first.

---

## The eight tags to create

### Tier tags — exactly one applied per purchase

| # | Full Keap tag name | Maps to SKU | Env var (paste tag ID here) |
|---|---|---|---|
| 1 | `10. Marketing 13703 RTR Pre-Order Launch 01. Bundle Only` | `RTR-BUNDLE-1` | `KEAP_TAG_TIER_RTR_BUNDLE_1` |
| 2 | `10. Marketing 13703 RTR Pre-Order Launch 02. Bundle + 10 Hardbacks` | `RTR-HC-10` | `KEAP_TAG_TIER_RTR_HC_10` |
| 3 | `10. Marketing 13703 RTR Pre-Order Launch 03. Bundle + 25 Hardbacks` | `RTR-HC-25` | `KEAP_TAG_TIER_RTR_HC_25` |
| 4 | `10. Marketing 13703 RTR Pre-Order Launch 04. Bundle + 50 Hardbacks` | `RTR-HC-50` | `KEAP_TAG_TIER_RTR_HC_50` |
| 5 | `10. Marketing 13703 RTR Pre-Order Launch 05. Bundle + 100 Hardbacks` | `RTR-HC-100` | `KEAP_TAG_TIER_RTR_HC_100` |

### Add-on tags — zero or one applied per purchase

| # | Full Keap tag name | Maps to SKU | Env var (paste tag ID here) |
|---|---|---|---|
| 6 | `10. Marketing 13703 RTR Pre-Order Launch 06. Add-on - Agency` | `RTR-ADDON-AGENCY` | `KEAP_TAG_ADDON_RTR_ADDON_AGENCY` |
| 7 | `10. Marketing 13703 RTR Pre-Order Launch 07. Add-on - Mastermind` | `RTR-ADDON-MASTERMIND` | `KEAP_TAG_ADDON_RTR_ADDON_MASTERMIND` |
| 8 | `10. Marketing 13703 RTR Pre-Order Launch 08. Add-on - VIP 101` | `RTR-ADDON-VIP101` | `KEAP_TAG_ADDON_RTR_ADDON_VIP101` |

---

## How to create each tag in Keap

1. Open **Keap admin → CRM → Settings → Tags**.
2. Click **Add a Tag**.
3. Paste the full tag name from the column above (verbatim — the convention is exact).
4. Set **Category** → `02. History`.
5. Save.
6. Click the tag you just created. The URL changes to `…/tags/<id>`. Copy that integer ID.
7. Paste the ID into the corresponding env var in `.env.local` (and, before launch, in Vercel's Production env).

Repeat for all eight tags.

---

## Linking automations

Each tag is independent of any specific automation. The marketing operator decides separately which automation(s) listen for each tag-applied event:

- An automation triggered by **"Apply tag" → any tier tag (01.–05.)** sends the common post-purchase follow-up.
- Automations triggered by **specific tags** can deliver tier-specific (or add-on-specific) content — e.g., a different welcome message for the 100-hardback buyer vs. the bundle-only buyer.

The checkout code applies tags but does not create or manage automations.

---

## What the application does with these tags

When a Stripe payment succeeds:

1. The webhook (`app/api/stripe/webhook/route.ts`) decodes the buyer and SKUs from the PaymentIntent.
2. `lib/keap/sync.ts` upserts the contact (matched by email — no duplicates).
3. It applies **exactly one tier tag** (looked up via `lib/keap/tags.ts` from the `KEAP_TAG_TIER_*` env vars).
4. If the buyer also selected an add-on, it applies **one add-on tag**.
5. Returns 200 to Stripe. (On Keap failure, returns 5xx so Stripe's automatic retry + Dashboard captures the failure — see `specs/002-keap-crm-integration/contracts/stripe-webhook.md`.)

Renaming a tag in Keap is safe — we look up by ID, not by name. Deleting a tag will break the sync immediately (4xx from Keap) until the env var is updated.
