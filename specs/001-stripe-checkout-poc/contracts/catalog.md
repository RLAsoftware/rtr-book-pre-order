# Contract: GET /api/catalog

**Purpose**: Return the normalized product catalog (tiers + add-ons) for the checkout page to render. Backed by `stripe.products.list({ active: true, expand: ['data.default_price'] })`, filtered by Stripe Product metadata `category`.

## Request

```
GET /api/catalog
```

No query parameters, no body, no auth (read-only public catalog).

## Response — 200 OK

`Content-Type: application/json`

```json
{
  "tiers": [
    {
      "productId": "prod_ABC123",
      "priceId": "price_XYZ789",
      "sku": "RTR-BUNDLE-1",
      "name": "Launch bundle only",
      "description": "...",
      "unitAmountCents": 100,
      "currency": "usd",
      "rank": 1,
      "imageUrl": null
    },
    {
      "productId": "prod_DEF456",
      "priceId": "price_QRS321",
      "sku": "RTR-HC-10",
      "name": "Launch bundle + 10 hardbacks",
      "description": "...",
      "unitAmountCents": 100,
      "currency": "usd",
      "rank": 10,
      "imageUrl": null
    }
  ],
  "addons": [
    {
      "productId": "prod_GHI789",
      "priceId": "price_TUV654",
      "name": "Ryan Mastermind",
      "description": "...",
      "unitAmountCents": 100,
      "currency": "usd",
      "imageUrl": null
    }
  ],
  "fetchedAt": "2026-05-25T11:00:00.000Z"
}
```

**Field semantics**: See [data-model.md](../data-model.md) entries E-01, E-02, E-03 for the canonical shape.

**Ordering**:

- `tiers` MUST be sorted by `rank` ascending (1, 10, 25, 50, 100).
- `addons` MUST be sorted by Stripe Product `created` timestamp ascending (stable order across requests).

## Response — 503 Service Unavailable

Returned when `tiers` is empty (no active tier Products in Stripe) or the upstream Stripe API call fails.

```json
{
  "error": "catalog_unavailable",
  "message": "The checkout catalog is temporarily unavailable. Please try again."
}
```

## Caching

- Server fetches Stripe catalog with `revalidate: 60`.
- Response includes standard `Cache-Control: public, max-age=60, stale-while-revalidate=300`.

## Why this endpoint exists

The `/checkout` page is a server component and renders the catalog directly from `lib/stripe/catalog.ts` — it does NOT call this endpoint for initial render. This endpoint exists for:

1. Future client-side refresh (e.g., if we add a "Refresh prices" button after Stripe edits).
2. Diagnostic visibility — Derick can `curl /api/catalog` to confirm what the server sees from Stripe at any moment.

Both are V1-useful, not over-engineering.
