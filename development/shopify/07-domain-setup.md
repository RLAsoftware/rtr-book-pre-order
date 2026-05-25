# 07 — Domain & Subdomain Setup

## What we need

Even though the sales page lives on WordPress (likely `www.ryanlevesque.net/...`), Shopify still needs to live on **a Ryan-owned subdomain** so checkout doesn't feel like a third-party handoff (e.g., `*.myshopify.com`).

## Recommended subdomain

| Candidate | Notes |
|---|---|
| `book.ryanlevesque.net` | **Recommended** — short, on-brand, reusable for future books |
| `checkout.ryanlevesque.net` | Explicit about purpose, less marketable, but very clear |
| `returntoreal.ryanlevesque.net` | Most campaign-specific, but long |
| `shop.ryanlevesque.net` | Generic — only use if Ryan plans a broader shop |

**Decision needed before DNS work:** confirm which subdomain to use. I'm proceeding with `book.ryanlevesque.net` in all docs unless told otherwise.

## DNS setup steps

Shopify's documented pattern for third-party subdomains:

1. **In the DNS provider for `ryanlevesque.net`** (Cloudflare, Route 53, registrar DNS — wherever the domain is managed):
   - Create a `CNAME` record:
     - Host/Name: `book`
     - Target/Value: `shops.myshopify.com`
     - TTL: 3600 (or auto)
     - Proxy: **off** if using Cloudflare (Shopify needs the unproxied DNS for SSL provisioning)

2. **In Shopify admin → Settings → Domains:**
   - Click "Connect existing domain"
   - Enter: `book.ryanlevesque.net`
   - Shopify verifies the CNAME (usually within minutes; SSL within 48 hours)

3. **Set as primary domain** (optional for POC, recommended for launch):
   - Settings → Domains → choose `book.ryanlevesque.net` as primary
   - Shopify will redirect the `*.myshopify.com` URL to the new primary

4. **Verify SSL**: Shopify provisions a Let's Encrypt cert automatically. Check Settings → Domains shows "SSL: enabled" before going live.

## What NOT to do

- **Don't put the root `ryanlevesque.net` on Shopify.** That would route Ryan's whole site through Shopify. Subdomain only.
- **Don't try to put Shopify on a subdirectory** (`ryanlevesque.net/shop`). That requires headless or reverse-proxy infrastructure and is off the table.
- **Don't proxy the CNAME through Cloudflare during initial setup.** SSL provisioning fails. You can re-enable proxy after SSL is verified (and even then — proxying Shopify through Cloudflare is generally not recommended).
- **Don't use `www.book.ryanlevesque.net`.** Shopify subdomains don't take a `www` prefix.

## `ReturnToRealBook.com` handling

`ReturnToRealBook.com` is a verbal/marketing domain per the brief — it doesn't host content.

| Stage | Behavior |
|---|---|
| Before launch (POC + soft launch) | 301 redirect → the WordPress sales page URL (`www.ryanlevesque.net/return-to-real/` or wherever the page lives) |
| At launch | Same — 301 redirect to the live WordPress page |
| Post-launch | Stays as redirect; don't repoint to Shopify unless the page itself moves |

Set up the redirect at the domain registrar level (cheapest, no hosting needed) or via Cloudflare Page Rules.

## Page flow at launch

```
User says "ReturnToRealBook.com" in podcast
      │
      ▼
Types ReturnToRealBook.com → 301 →
      │
      ▼
www.ryanlevesque.net/return-to-real/   ← WordPress sales page
      │
      │  Clicks "Pre-Order" CTA
      ▼
book.ryanlevesque.net/cart/<variant>:1 → Shopify cart/checkout
      │
      ▼
Pays → Shopify order created → webhook → Keap
```

## Sub-domain CORS / iframe / mixed-content gotchas

If we end up embedding Shopify content into the WordPress page (e.g., a Buy Button rendering inline):

- Both domains must serve HTTPS — yes, both will
- Shopify's CDN is permissive on cross-origin; no extra CORS config required for Buy Button embeds
- Avoid iframe-ing the full checkout (Shopify blocks this on non-Plus stores)

For POC, all CTAs are link redirects (cart permalinks) — no CORS / iframe concerns.

## Email-sending subdomain (separate concern)

Shopify sends order confirmation emails from a `*.myshopify.com` sender by default. To send from `@ryanlevesque.net`:

- Shopify → Settings → Notifications → Sender email → `orders@ryanlevesque.net`
- Add SPF + DKIM records on `ryanlevesque.net` per Shopify's instructions
- This is **not blocking for POC** but should be in place before launch so customer receipts come from the brand domain

## Acceptance check for this section

- [ ] Subdomain chosen and confirmed with team
- [ ] DNS provider identified (Cloudflare? Route 53? registrar?)
- [ ] CNAME `book.ryanlevesque.net` → `shops.myshopify.com` created
- [ ] Cloudflare proxy off (if applicable) during SSL provisioning
- [ ] Shopify admin → Domains shows `book.ryanlevesque.net` as connected with SSL enabled
- [ ] Test: visiting `https://book.ryanlevesque.net` loads the Shopify store with valid SSL
- [ ] `ReturnToRealBook.com` redirect plan agreed (redirect target URL confirmed)
