# 05 — Shopify → Keap Webhook Integration

## Architecture

```
Shopify order paid
   │
   │   webhook: orders/paid
   ▼
Webhook handler (small Node/PHP endpoint — see "Where to host" below)
   │
   │   1. Verify HMAC signature
   │   2. Parse order JSON
   │   3. Upsert contact in Keap
   │   4. Apply tier tag
   │   5. Add note with order details
   │   6. Tag Shopify order `keap-synced` (or `keap-failed`)
   ▼
Keap contact updated, ready for campaigns
```

## Webhook setup in Shopify

1. Shopify admin → Settings → Notifications → Webhooks
2. Create webhook:
   - Event: `Order payment` (the `orders/paid` topic)
   - Format: `JSON`
   - URL: `https://<your-handler-domain>/webhooks/shopify/order-paid`
   - API version: latest stable (currently `2026-01` or newer — confirm at setup time)
3. Save the **webhook signing secret** — required to verify HMAC on incoming requests
4. Test: Shopify admin → Webhooks → "Send test notification"

**Additional webhooks worth subscribing to:**

| Topic | Purpose |
|---|---|
| `orders/paid` | Primary — pushes paid order to Keap |
| `orders/cancelled` | Tags Keap contact as cancelled |
| `orders/refunded` | Tags Keap contact as refunded |
| `orders/fulfilled` | Optional — tags Keap when book actually ships |

## Where to host the webhook handler

Options for POC, fastest to slowest:

| Host | Pros | Cons |
|---|---|---|
| Cloudflare Workers | Free tier, fast cold start, easy HMAC | Limited runtime; small dependency surface |
| Vercel serverless function (Next.js API route or standalone) | Easy to deploy, env vars built in | Cold starts on free tier |
| Existing WordPress site (custom plugin or REST endpoint) | One less platform | PHP cold starts, plugin update risk, shared with marketing site |
| Zapier / Make.com | Zero code | Polling lag, less control over retries, monthly fees scale with volume |

**Recommendation for POC:** **Vercel serverless function** (Node.js). Easy, free, environment vars, logs, retries. Move to a dedicated host post-launch if needed.

**Avoid:** putting the handler inside the WordPress site at launch — keeps separation of concerns and avoids a WordPress plugin update breaking checkout sync.

## Reference handler (Node.js, illustrative)

This is the shape of the handler — fill in the Keap API client and env vars during setup.

```javascript
// api/webhooks/shopify/order-paid.js (Vercel)
import crypto from 'crypto';

export const config = { api: { bodyParser: false } };

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function verifyHmac(rawBody, hmacHeader, secret) {
  const digest = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('base64');
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmacHeader));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const rawBody = await readBody(req);
  const hmac = req.headers['x-shopify-hmac-sha256'];

  if (!verifyHmac(rawBody, hmac, process.env.SHOPIFY_WEBHOOK_SECRET)) {
    return res.status(401).send('Invalid HMAC');
  }

  const order = JSON.parse(rawBody.toString('utf8'));
  const email = order.email;
  const sku = order.line_items?.[0]?.sku;
  const tierTag = tierTagForSku(sku); // e.g. RTR-HC-10 -> 'rtr-tier-10'

  try {
    await upsertKeapContact({
      email,
      firstName: order.customer?.first_name,
      lastName: order.customer?.last_name,
      phone: order.customer?.phone,
      shippingAddress: order.shipping_address,
      tags: ['rtr-launch', 'rtr-preorder-paid', tierTag],
      note: `Shopify order ${order.name} — ${sku} — $${order.total_price}`,
    });
    await tagShopifyOrder(order.id, 'keap-synced');
    return res.status(200).send('ok');
  } catch (err) {
    await tagShopifyOrder(order.id, 'keap-failed');
    console.error('Keap sync failed', err);
    return res.status(500).send('Keap sync failed'); // Shopify will retry
  }
}

function tierTagForSku(sku) {
  const map = {
    'RTR-BUNDLE-1': 'rtr-tier-bundle',
    'RTR-HC-10':    'rtr-tier-10',
    'RTR-HC-25':    'rtr-tier-25',
    'RTR-HC-50':    'rtr-tier-50',
    'RTR-HC-100':   'rtr-tier-100',
  };
  return map[sku] || 'rtr-tier-unknown';
}
```

**Critical implementation notes:**
- **Always verify HMAC** before parsing — Shopify webhook endpoints are publicly accessible
- **Handle idempotency** — Shopify retries on 5xx. Check if the order's already synced (via Shopify order tag `keap-synced` or Keap-side note) before pushing a duplicate
- **Respond fast** — Shopify expects a 200 within 5 seconds, otherwise retries
- **Log everything** — every failure must produce a log entry an operator can find quickly

## Keap API approach

Keap offers two APIs:

| API | When to use |
|---|---|
| **REST API** (current/recommended) | Default choice — modern OAuth2, JSON, well-documented |
| **XML-RPC** (legacy) | Only if the Keap edition / account is on legacy auth |

For POC, assume REST. Auth flow:
1. Create a Keap app in the Developer portal → get Client ID + Secret
2. Run OAuth2 authorization flow once → exchange for refresh token
3. Store refresh token in env vars; handler uses it to get short-lived access tokens

**Endpoints needed:**

| Endpoint | Purpose |
|---|---|
| `POST /crm/rest/v1/contacts` (upsert) | Create or update contact by email |
| `POST /crm/rest/v1/contacts/{id}/tags` | Apply tier tag |
| `POST /crm/rest/v1/notes` | Add order details as note on contact |

**Decision needed:** does the team want each order to also trigger a Keap **campaign** automatically? If yes, applying the tier tag should be configured to start that campaign in Keap's campaign builder.

## Tag taxonomy in Keap (mirror of Shopify side)

| Keap tag | Triggered by |
|---|---|
| `rtr-launch` | Any RTR purchase |
| `rtr-preorder-paid` | `orders/paid` webhook |
| `rtr-tier-bundle` | SKU `RTR-BUNDLE-1` |
| `rtr-tier-10` | SKU `RTR-HC-10` |
| `rtr-tier-25` | SKU `RTR-HC-25` |
| `rtr-tier-50` | SKU `RTR-HC-50` |
| `rtr-tier-100` | SKU `RTR-HC-100` |
| `rtr-cancelled` | `orders/cancelled` webhook |
| `rtr-refunded` | `orders/refunded` webhook |
| `rtr-shipped` | `orders/fulfilled` webhook |

**Open question:** confirm with whoever owns Keap that none of these tag names collide with an existing taxonomy.

## Environment variables (handler config)

```
SHOPIFY_WEBHOOK_SECRET=<from Shopify webhook setup>
SHOPIFY_ADMIN_API_TOKEN=<for tagging orders back>
SHOPIFY_STORE_DOMAIN=book.ryanlevesque.net
KEAP_CLIENT_ID=<from Keap developer portal>
KEAP_CLIENT_SECRET=<from Keap developer portal>
KEAP_REFRESH_TOKEN=<from OAuth setup>
KEAP_API_BASE=https://api.infusionsoft.com
```

## Acceptance check for this section

- [ ] Webhook endpoint deployed and publicly reachable
- [ ] HMAC verification working — verified by sending a deliberately-bad signature and getting a 401
- [ ] Test order on one tier results in a Keap contact with the correct tier tag within 10 seconds
- [ ] Duplicate webhook delivery does not create a duplicate Keap contact or duplicate tag application
- [ ] `orders/refunded` webhook results in the contact getting `rtr-refunded` tag
- [ ] Handler logs include order ID, SKU, Keap contact ID, and result for every attempt
- [ ] OAuth refresh token persists across handler restarts
