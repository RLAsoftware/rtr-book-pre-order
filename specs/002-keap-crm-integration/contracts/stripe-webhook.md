# Inbound Contract — Stripe Webhook

**Direction**: Stripe → our service
**Endpoint**: `POST /api/stripe/webhook`
**Owner of this contract**: Stripe (we conform).

> **Revision 2026-05-26**: Earlier version had the handler return 200 on Keap failure and write to a `sync_outcomes` table. Revised to return 5xx on Keap failure so Stripe's Dashboard + automatic retries become the durable failure surface. See [../research.md](../research.md) R-05, R-06.

---

## What we listen for

A single Stripe event type triggers Keap sync:

- `payment_intent.succeeded`

All other events delivered to this endpoint are accepted (200 OK) and ignored.

---

## What the endpoint does

1. Read the raw request body via `await req.text()`. **Critical**: must not be parsed before signature verification.
2. Read the `stripe-signature` header.
3. Call `stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET)`.
   - On signature failure → **HTTP 400** with `{ error: "Invalid signature" }`. No body parsing, no Keap calls.
4. On `payment_intent.succeeded`:
   - Parse the payload via the pure `eventToSyncIntent` function. On parse failure → **HTTP 200** with a loud error log (a code-side mismatch; retrying won't help — log and move on).
   - Run the Keap sync inline: `upsertContactByEmail` → `applyTagToContact` (tier) → `applyTagToContact` (add-on, if any).
   - On Keap success → **HTTP 200** with `{ ok: true, contactId }`.
   - On Keap failure → **HTTP 500** (or 502 for transient classification) with `{ error: "<redacted>" }`. Stripe retries.
5. On any other event type → return **HTTP 200** without action.

---

## Payload fields we depend on

We rely on these fields being present on the `payment_intent.succeeded` event's `data.object`:

| Path                                       | Type            | Origin                                       |
|--------------------------------------------|-----------------|----------------------------------------------|
| `id`                                       | string `pi_…`   | Stripe                                       |
| `created`                                  | integer (unix)  | Stripe                                       |
| `amount`                                   | integer (cents) | Stripe                                       |
| `currency`                                 | string `"usd"`  | Stripe                                       |
| `receipt_email`                            | string          | Set by our V1 PaymentIntent creator          |
| `shipping.phone`                           | string \| null  | Set by us                                    |
| `shipping.address.line1`                   | string          | Set by us                                    |
| `shipping.address.line2`                   | string \| null  | Set by us                                    |
| `shipping.address.city`                    | string          | Set by us                                    |
| `shipping.address.state`                   | string          | Set by us                                    |
| `shipping.address.postal_code`             | string          | Set by us                                    |
| `shipping.address.country`                 | string `"US"`   | Set by us                                    |
| `metadata.tier_sku`                        | string `RTR-…`  | Set by `app/api/checkout-session/route.ts`   |
| `metadata.addon_sku`                       | string          | Set by `app/api/checkout-session/route.ts` (`"none"` when no add-on) |
| `metadata.buyer_first_name`                | string          | Set by `lib/stripe/payment-intent.ts` (split from full name) |
| `metadata.buyer_last_name`                 | string          | Set by `lib/stripe/payment-intent.ts` (split from full name) |
| `metadata.contact_email`                   | string          | Set by `lib/stripe/payment-intent.ts`        |

The `metadata.buyer_first_name` / `metadata.buyer_last_name` split was added to `lib/stripe/payment-intent.ts` as part of this feature so Keap's `given_name` / `family_name` fields are clean.

---

## Validation on the event payload

The pure `eventToSyncIntent` function in `lib/webhook/stripe-event-handler.ts` validates the shape via Zod. If validation fails:
- Return **HTTP 200** to Stripe (this is a code-side mismatch; retrying won't help).
- Log a loud error including the failing fields + the Stripe event ID.
- The operator catches this via Vercel logs, not Stripe Dashboard (since the delivery succeeded from Stripe's view).

---

## Response code matrix

| Condition                                     | HTTP | Stripe's behavior   | Why |
|-----------------------------------------------|------|---------------------|-----|
| Signature verification failed                 | 400  | Stops retrying      | Forged event; don't burn retries |
| Event type ≠ `payment_intent.succeeded`       | 200  | Logs delivery as success | We chose to ignore it |
| Payload validation failed (Zod)               | 200  | Logs delivery as success | Code-side bug; retry won't help — investigate via Vercel logs |
| Keap upsert/apply-tag failed (any cause)      | 500  | Retries with backoff (3 days) | Stripe Dashboard becomes the failure surface |
| All Keap calls succeeded                      | 200  | Logs delivery as success | Happy path |

---

## Local development

`stripe listen --forward-to localhost:3000/api/stripe/webhook` for dev. The CLI prints a `whsec_…` to set as `STRIPE_WEBHOOK_SECRET` locally. See [../quickstart.md](../quickstart.md) for full walkthrough.
