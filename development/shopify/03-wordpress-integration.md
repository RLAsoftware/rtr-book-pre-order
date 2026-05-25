# 03 — WordPress → Shopify Integration

The sales page lives on WordPress. CTAs on the page must hand off to Shopify checkout cleanly.

## Two viable patterns

### Pattern A — Cart permalinks (recommended)

A cart permalink is a URL that pre-loads specific product variants and quantities into the Shopify cart, then sends the buyer to checkout.

**Format:**
```
https://<shop-domain>/cart/<variant-id>:<quantity>
```

**Example (single tier):**
```
https://book.ryanlevesque.net/cart/12345678901234:1
```

**Multi-variant or with discount/tracking:**
```
https://book.ryanlevesque.net/cart/12345678901234:1?discount=LAUNCH&utm_source=wordpress
```

**Skip cart and go straight to checkout:**
```
https://book.ryanlevesque.net/cart/12345678901234:1?checkout[]=
```

**Pros:**
- Just an `<a href>` — no JavaScript required on WordPress side
- Easy to wrap any button/image/section in WordPress with a link
- Works across page builders (Elementor, Gutenberg, Bricks, Divi)
- Easy to add `utm_*` and ref parameters for attribution
- Easy to A/B test (different links per variant of the page)

**Cons:**
- Requires the variant IDs (obtained from Shopify admin: product → variant → URL contains the ID)
- If product IDs change, all WordPress CTAs must update

**Recommendation: use cart permalinks for all standard tier CTAs.**

### Pattern B — Shopify Buy Button

Shopify's Buy Button is an embeddable JavaScript widget that renders a product card with an "Add to cart" / "Buy now" button on any external page.

**Pros:**
- Live price + product info syncs automatically
- Shopify-hosted modal for cart preview
- Can show product image, description, options

**Cons:**
- Limited styling once embedded (looks "Shopify-shaped" by default)
- Requires Buy Button channel installed + Shopify script tag in WordPress
- Heavier than a cart permalink link
- Harder to fully match the RTR design system

**Use Buy Button only if:**
- We want to embed a live product card inside the sales page (not just a CTA button)
- We need the customer to see live price/availability without a server-side fetch
- A specific section of the page acts as an inline product browser

**Recommendation: skip Buy Button for the main CTAs; consider only for an inline "configure your order" section if the design calls for one.**

## Cart permalink URL plan

Build one canonical URL per tier and document them in WordPress.

| Tier | SKU | Variant ID (fill in after products exist) | Cart permalink |
|---|---|---|---|
| Launch Bundle | `RTR-BUNDLE-1` | `TBD` | `https://book.ryanlevesque.net/cart/<id>:1` |
| Bundle + 10 | `RTR-HC-10` | `TBD` | `https://book.ryanlevesque.net/cart/<id>:1` |
| Bundle + 25 | `RTR-HC-25` | `TBD` | `https://book.ryanlevesque.net/cart/<id>:1` |
| Bundle + 50 | `RTR-HC-50` | `TBD` | Inquiry-only (no public URL) |
| Bundle + 100 | `RTR-HC-100` | `TBD` | Inquiry-only (no public URL) |

**How to get variant IDs (after products exist):**
1. Shopify admin → Products → click product
2. URL bar shows `…/products/<product-id>/variants/<variant-id>`
3. Or: right-click "Edit" on variant → copy link → extract ID
4. Or: use Shopify API `GET /admin/api/<version>/products.json`

## WordPress side: implementation notes

For Elementor / Gutenberg / classic editor:

```html
<a class="btn btn-primary"
   href="https://book.ryanlevesque.net/cart/12345678901234:1?utm_source=rtr-page&utm_medium=cta&utm_campaign=launch"
   rel="noopener">
  Pre-Order the Launch Bundle
</a>
```

For server-side flexibility, consider a WordPress shortcode:

```php
// In functions.php or a small plugin
add_shortcode('rtr_buy_button', function($atts) {
    $atts = shortcode_atts(['tier' => 'bundle', 'label' => 'Pre-Order'], $atts);
    $variants = [
        'bundle' => 'VARIANT_ID_HERE',
        'hc-10'  => 'VARIANT_ID_HERE',
        'hc-25'  => 'VARIANT_ID_HERE',
    ];
    $variant_id = $variants[$atts['tier']] ?? '';
    if (!$variant_id) return '';
    $url = sprintf(
        'https://book.ryanlevesque.net/cart/%s:1?utm_source=rtr-page&utm_medium=cta&utm_campaign=launch&tier=%s',
        $variant_id,
        $atts['tier']
    );
    return sprintf('<a class="btn btn-primary" href="%s">%s</a>', esc_url($url), esc_html($atts['label']));
});
```

Usage in WordPress: `[rtr_buy_button tier="hc-25" label="Pre-Order 25 Hardbacks"]`

**Why a shortcode helps:**
- Single source of truth for variant IDs (change one file, all buttons update)
- Page editors don't need to remember IDs
- Easy to swap variant IDs after Shopify products are recreated

## Checkout customization

For non-Plus Shopify stores, checkout customization is limited but enough for POC:

- Shopify admin → Settings → Checkout
- Customize: logo, color scheme, font (limited choices)
- Express checkout: enable/disable Shop Pay, Apple Pay, Google Pay
- Customer accounts: optional vs. required vs. disabled (recommend **optional** for POC)
- Custom checkout fields: limited on non-Plus — for now, rely on order notes for special instructions

**Order status page customization:**
- Settings → Checkout → Order status page → add custom HTML/JS
- Can include Keap web tracking pixel here so the order completion fires the same way the WordPress page does

## Pre-order copy on the WordPress page

Whatever the design says, the page must make pre-order timing **unambiguously clear**:

- "Ships [confirmed release date] — pre-order now to reserve your copy"
- Charged at checkout, not at ship
- Refund/cancellation policy linked
- Shipping country limitation visible before checkout

This is a legal/policy ask in addition to a UX ask. Confirm copy with whoever owns customer comms.

## Acceptance check for this section

- [ ] All 5 product variant IDs documented in a shared spreadsheet
- [ ] Cart permalink for at least one tier built and tested end-to-end from a sandbox WordPress page
- [ ] WordPress shortcode helper installed and rendering correct URLs
- [ ] UTM parameters present and visible in test order's referring/landing data
- [ ] Tier 50 and Tier 100 have no public CTAs on WordPress
- [ ] Checkout branding (logo + colors) applied so the handoff doesn't look generic
