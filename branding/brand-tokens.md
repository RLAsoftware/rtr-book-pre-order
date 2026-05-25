# RTR Brand Tokens

Source of truth for typography and color used across the Return to Real book funnel (sales page, checkout, confirmation, transactional surfaces). Update this file when the brand changes; do not duplicate values elsewhere.

Token names follow a `Category/Subcategory/Variant` convention that mirrors how the same values are organized in design tooling (e.g., Figma variables).

## Typography

| Role | Family | Notes |
|---|---|---|
| Main headings | **P22 Mackinac Pro** | Display / hero / section-level headlines. Paid foundry face — confirm license + hosting source before shipping. |
| Body copy + secondary headlines | **Inter** | All paragraphs, labels, form fields, captions, and any subhead that sits beneath a P22 Mackinac Pro heading. Available free via Google Fonts. |

**Pairing rules**

- Use P22 Mackinac Pro **only** for primary headings. Do not use it for body, labels, or UI chrome.
- Use Inter for everything else, including secondary headlines (h3/h4-equivalent and below).
- Weight, size, and line-height scales are not yet defined — add to this doc when set.

**Web hosting / sourcing** *(TBD — confirm with Derick before implementation)*

- Inter: Google Fonts (`https://fonts.google.com/specimen/Inter`) or self-hosted woff2.
- P22 Mackinac Pro: source TBD. Likely Adobe Fonts or a foundry-issued web license — verify the project has rights for the deployed domain.

## Colors

| Token | Hex | Intended use |
|---|---|---|
| `Text/primary` | `#000000` | Default body text color on light backgrounds. |
| `Primary/Off-Black` | `#171717` | Alternate dark — usable for text and dark UI surfaces. (See note below on which to use when.) |
| `Primary/Off-White/Primary` | `#F0EBE4` | Page/section backgrounds on light. Also: light text on dark backgrounds. |
| `Primary/Off-White/Light` | `#F8F6F2` | Lightest surface — cards, input fills, subtle elevation against `Primary/Off-White/Primary`. |
| `Primary/Orange` | `#E57048` | **Accent.** Use sparingly: primary CTAs, key inline emphasis, focused states. Never as a large background. |

**Usage rules**

- Default body text: `Text/primary` (`#000000`). Reach for `Primary/Off-Black` (`#171717`) when a slightly softer dark is needed (e.g., long-form passages, large headings). Pick one consistently per surface and stick with it.
- Light-on-dark text: `Primary/Off-White/Primary` (`#F0EBE4`).
- Backgrounds: `Primary/Off-White/Light` (`#F8F6F2`) for the lightest "raised" surfaces; `Primary/Off-White/Primary` (`#F0EBE4`) for page/section bases.
- `Primary/Orange` (`#E57048`) is the only chromatic accent. Use it for the single most important action on a screen (e.g., the checkout "Pay" button) and one or two highlight moments. Do not use it for body emphasis or large fills.

**Contrast / accessibility** *(verify when implementing)*

- `Text/primary` (`#000000`) on `Primary/Off-White/Light` (`#F8F6F2`) — high contrast, fine for body.
- `Text/primary` (`#000000`) on `Primary/Off-White/Primary` (`#F0EBE4`) — high contrast, fine for body.
- `Primary/Off-White/Primary` (`#F0EBE4`) on `Primary/Off-Black` (`#171717`) — strong, fine for inverse surfaces.
- `Primary/Orange` (`#E57048`) on white as text fails WCAG AA at small body sizes. Use it as a background under dark text, or as a large/heavy accent — not as small body color.

## Open items

- Type scale (sizes, weights, line-heights) per breakpoint.
- Spacing / radius / shadow tokens.
- Logo files, favicon, social/share images.
- Photography / illustration direction.
- Font hosting decision (Adobe Fonts vs. self-hosted) + license confirmation for P22 Mackinac Pro.
- Email / receipt branding (if it ever diverges from web).
