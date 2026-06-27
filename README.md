# Xperience Hub — Homepage

A premium, conversion-focused homepage for **Xperience Hub**, a Market-Ready Studio that helps founder-led premium businesses become credible before they scale visibility. Built first for premium clinics.

> Ready to be seen. Built to be chosen.

The site is organised around the signature framework **Ready → Seen → Chosen** and the **Market Readiness Score** diagnostic.

## Stack

Plain HTML + CSS + vanilla JS. No build step, no dependencies.

- `index.html` — the homepage (15 sections, accessible `<details>` FAQ, single `<h1>`)
- `styles.css` — design tokens (paper / charcoal / clay / ink blue / sage) and all components
- `script.js` — progressive enhancements: sticky-header state, mobile nav, scroll reveals, single-open FAQ, footer year

## Run locally

Any static server works:

```bash
npx serve .          # or
python3 -m http.server 8000
```

Then open http://localhost:8000.

## CTA links

The two CTAs use placeholder routes for now:

- **Apply for The Foundation** → `/apply` (primary, dominant CTA)
- **Get Your Market Readiness Score** → `/diagnostic` (secondary CTA)

Update the `href`s in `index.html` when the destinations are live.

## Sections

1. Header / Navigation (sticky) · 2. Hero · 3. Problem · 4. Core Belief ·
5. Framework: Ready → Seen → Chosen · 6. Phase 1 — The Foundation ·
7. Phase 2 — The Visibility Engine · 8. Phase 3 — The Growth System ·
9. Market Readiness Score · 10. Who It's For · 11. Who It's Not For ·
12. Start Here · 13. Final CTA · 14. FAQ · 15. Footer

See `PRODUCT.md` (positioning, copy rules) and `DESIGN.md` (tokens, components).
