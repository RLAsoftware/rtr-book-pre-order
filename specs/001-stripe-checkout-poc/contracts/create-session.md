# Contract: POST /api/checkout-session

**Purpose**: Validate the buyer's current selection (tier + optional add-on + contact + shipping), look up Prices from the live Stripe catalog, compute the total server-side, create a Stripe **PaymentIntent**, and return its `clientSecret` for the Stripe Payment Element to confirm with.

**Note on naming**: The route is called `checkout-session` because that describes the user-facing concept ("the session of someone checking out"). Internally it creates a `Stripe.PaymentIntent`, not a `Stripe.Checkout.Session` — see [research.md → R-01](../research.md) for the rationale. The URL surface is stable across future implementation swaps.

## Request

```
POST /api/checkout-session
Content-Type: application/json
```

### Body

Validated server-side with `zod` per [data-model.md → E-05](../data-model.md#e-05--createsessionrequest-the-post-body-to-our-route-handler).

```json
{
  "tierPriceId": "price_XYZ789",
  "addonPriceId": null,
  "contact": {
    "fullName": "Jane Doe",
    "email": "jane@example.com",
    "phone": "+1 555 0100"
  },
  "shipping": {
    "streetAddress": "123 Main St",
    "city": "Austin",
    "state": "TX",
    "zip": "78701",
    "country": "US"
  }
}
```

**Constraints**:
- `tierPriceId` MUST start with `price_` and MUST exist in the current live Stripe catalog (re-fetched at request time, not client-trusted).
- `addonPriceId` MUST be `null` or MUST start with `price_` and MUST exist in the current live catalog.
- All `contact` and `shipping` fields are required; lengths bounded per the zod schema.
- `country` MUST be `"US"` (V1 US-only).

## Response — 200 OK

```json
{
  "clientSecret": "pi_3ABCxyz...secret_xyz",
  "paymentIntentId": "pi_3ABCxyz..."
}
```

The client uses the `clientSecret` to confirm payment via the already-mounted Payment Element:

```ts
const { error } = await stripe.confirmPayment({
  elements,
  clientSecret,
  confirmParams: {
    return_url: `${PUBLIC_BASE_URL}/return`,
  },
});
```

After confirmation, Stripe redirects to `return_url` with `?payment_intent=pi_xxx&payment_intent_client_secret=xxx&redirect_status=succeeded` appended automatically. The `/return` page reads `payment_intent` from the URL.

## Response — 400 Bad Request

For schema validation failures.

```json
{
  "error": "invalid_request",
  "details": [
    { "path": ["contact", "email"], "message": "Invalid email" },
    { "path": ["tierPriceId"], "message": "Required" }
  ]
}
```

## Response — 422 Unprocessable Entity

For semantically valid payloads where one or more Price IDs do not exist in the live Stripe catalog.

```json
{
  "error": "unknown_price",
  "message": "The selected product is no longer available. Please refresh and try again."
}
```

## Response — 429 Too Many Requests

Returned when the per-IP rate limit (10 sessions/minute, R-09) is exceeded. (Implemented in Polish phase T040.)

## Response — 500 Internal Server Error

For unexpected Stripe API failures. Returns:

```json
{ "error": "internal_error" }
```

Stripe error details are logged server-side, not returned to the client.

## Server-side flow

1. Parse and zod-validate the request body. Reject with 400 if invalid.
2. Fetch the live catalog via `lib/stripe/catalog.ts`.
3. Verify `tierPriceId` and (if present) `addonPriceId` exist in the catalog. Reject with 422 if not.
4. Compute total **server-side** by summing the matched Price `unit_amount` values. Client-supplied amounts are NOT trusted.
5. Look up `tier.sku` (from the matched tier) and `addon.name` (from the matched add-on, or `"none"`) for inclusion in PaymentIntent metadata.
6. Create the PaymentIntent:
   ```ts
   const pi = await stripe.paymentIntents.create({
     amount: totalCents,        // server-computed
     currency: tier.currency,   // matches catalog
     automatic_payment_methods: { enabled: true },  // surfaces card + wallets
     receipt_email: contact.email,                  // Stripe's default receipt
     shipping: {
       name: contact.fullName,
       phone: contact.phone,
       address: {
         line1: shipping.streetAddress,
         city: shipping.city,
         state: shipping.state,
         postal_code: shipping.zip,
         country: shipping.country,
       },
     },
     metadata: {
       contact_full_name: contact.fullName,
       contact_email: contact.email,
       contact_phone: contact.phone,
       tier_sku: tier.sku,                       // looked up server-side
       tier_price_id: tier.priceId,
       addon_name: addon?.name ?? "none",        // looked up server-side
       addon_price_id: addon?.priceId ?? "none",
       subtotal_cents: String(totalCents),
       source: "rtr-checkout-v1",
     },
   });
   ```
   The metadata block mirrors form fields into Stripe so the Dashboard view is self-contained for daily fulfillment.
7. Return `{ clientSecret: pi.client_secret, paymentIntentId: pi.id }`.

## Security notes

- Client NEVER sends an amount. Amount is computed server-side from validated Stripe Price IDs.
- Client NEVER sends product names. Names are looked up server-side from the catalog before being mirrored into metadata.
- Rate-limited per IP to deter nuisance (Polish phase T040).
- `STRIPE_SECRET_KEY` lives in Vercel project env vars; never exposed client-side.
- `STRIPE_PUBLISHABLE_KEY` is exposed as `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (safe — that's its purpose).
