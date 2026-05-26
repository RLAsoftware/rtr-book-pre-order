# Outbound Contract — Keap Classic REST API

**Direction**: our service → Keap
**Owner of this contract**: Keap (we conform). This document records only the slice we depend on.
**Base URL**: `https://api.infusionsoft.com` (Keap Classic is hosted on the Infusionsoft domain)
**Auth header (every request)**: `Authorization: Bearer ${KEAP_SERVICE_ACCOUNT_KEY}`
**Content-Type (every POST/PUT)**: `application/json`

---

## Endpoint 1 — Upsert contact by email

**Request**

```http
POST /crm/rest/v1/contacts?duplicate_option=Email HTTP/1.1
Host: api.infusionsoft.com
Authorization: Bearer ${KEAP_SERVICE_ACCOUNT_KEY}
Content-Type: application/json

{
  "email_addresses": [
    { "email": "<buyer email lowercased>", "field": "EMAIL1" }
  ],
  "given_name": "<first name>",
  "family_name": "<last name>",
  "phone_numbers": [
    { "field": "PHONE1", "number": "<phone or null>" }
  ],
  "addresses": [
    {
      "field": "SHIPPING",
      "line1": "<line1>",
      "line2": "<line2 or omitted>",
      "locality": "<city>",
      "region": "<two-letter state>",
      "postal_code": "<zip>",
      "country_code": "USA"
    }
  ]
}
```

`duplicate_option=Email` is the documented dedup flag: Keap matches on the supplied email and updates the existing contact instead of creating a duplicate.

**Successful response** (HTTP 200 or 201)

```json
{
  "id": 12345,
  "email_addresses": [ ... ],
  "given_name": "...",
  "family_name": "...",
  ...
}
```

We only depend on `id` (the Keap contact ID). All other fields are ignored.

**Error responses we handle**

| HTTP | Class      | Our action                                        |
|------|------------|---------------------------------------------------|
| 401  | auth       | Treat as **non-transient** — service key invalid or revoked. Fail fast, no retry. Log clearly. |
| 403  | auth/permission | Same as 401.                                  |
| 4xx (other) | client | Non-transient — payload problem. Fail, surface error message. |
| 429  | rate limit | Transient. Honour `Retry-After` if present, else exponential backoff. |
| 5xx  | server     | Transient. Exponential backoff up to 3 attempts. |
| Network error / timeout | transport | Transient. Same retry policy. |

---

## Endpoint 2 — Apply tag

**Request**

```http
POST /crm/rest/v1/contacts/{contact_id}/tags HTTP/1.1
Host: api.infusionsoft.com
Authorization: Bearer ${KEAP_SERVICE_ACCOUNT_KEY}
Content-Type: application/json

{
  "tagIds": [ <tier_or_addon_tag_id> ]
}
```

Called twice per sync when an add-on is purchased (once per tag) — Keap's automation engine is most predictable when each tag is applied in its own call.

**Successful response** (HTTP 200)

Body shape is not depended on. We only need the HTTP status.

**Error responses we handle**

Same taxonomy as Endpoint 1. Two extra notes specific to this endpoint:

- Applying a tag that is already on the contact is **not** a failure — Keap returns 200 and (per documented behavior) does not re-trigger the tag-applied automation. This is what satisfies FR-007 for the "no duplicate follow-up email" half of idempotency.
- A tag ID that does not exist in Keap returns 4xx. This is a non-transient configuration error (someone deleted the tag in Keap, or the env var is wrong). Fail; surface clearly; do not retry.

---

## Order of operations per sync

Per inbound `payment_intent.succeeded` webhook:

1. **Upsert contact** (Endpoint 1). Get back the Keap contact ID.
2. **Apply tier tag** (Endpoint 2) using the env-mapped tier tag ID.
3. **If `addon_sku` is non-`"none"`, apply add-on tag** (Endpoint 2) using the env-mapped add-on tag ID.
4. If any step throws → return 5xx from the webhook handler so Stripe retries the delivery (see [stripe-webhook.md](stripe-webhook.md) and [../research.md](../research.md) R-06).

On a Stripe retry, all three steps run again from the start. This is safe because:
- Step 1 with `duplicate_option=Email` is idempotent (matches the existing contact).
- Steps 2/3 apply-tag are idempotent in Keap (no-op on re-apply, no automation re-trigger).

---

## Rate limiting

Keap Classic publishes a per-minute API quota. V1 launch volume (hundreds to low-thousands of paid orders over the pre-order window, bursty around announcement) is well below that quota. No client-side throttling for V1.

If a 429 ever fires, we honour `Retry-After` (if present) and otherwise back off as in the transient policy. Repeated 429s under launch load would warrant adding a small in-memory token-bucket — out of scope for V1.

---

## Logging

For each call, we log:
- HTTP method + path (no query string contains PII).
- Response status code.
- Response time (ms).
- On non-2xx: response body (Keap error payloads do not contain buyer PII; only the request data we sent does, and that is not logged).
- Never log the `Authorization` header. Never log the request body at INFO. On error, log a redacted summary (`email=<email>`, `phone=***last-4`, `address-hash=<sha256-prefix>`).

---

## Open items pushed to implementation

These are minor and will be confirmed against the live Keap docs and Service Account Key behavior during build:

- Exact field name casing on `email_addresses` / `phone_numbers` / `addresses` (Keap REST is consistent, but worth confirming against the docs page on first integration test).
- Whether `country_code` accepts `"US"` or only `"USA"` — schemas vary in published examples. The contract above uses `"USA"`; will adjust if integration tests show otherwise.
- Whether the apply-tag endpoint accepts a single `tagId` or only the array `tagIds`. We use the array form in the contract above; both have appeared in Keap docs over time, and the array form is the safer default.
