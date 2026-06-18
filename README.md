# Xperience Hub — Homepage

Static, single-page homepage for **Xperience Hub**, a brand-to-growth studio for founder-led premium businesses.

> Ready to be seen. Built to be chosen.
> Framework: Ready → Seen → Chosen

## Stack

Plain HTML + CSS + vanilla JS. No build step, no dependencies.

- `index.html` — the homepage (all 14 sections, accessible FAQ, single `h1`)
- `styles.css` — design tokens + editorial layout system (warm stone palette, one clay accent)
- `script.js` — progressive enhancements: scroll reveals, sticky-nav border, mobile menu, CTA wiring

## Run locally

Any static server works:

```bash
npx serve .          # or
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Configure the CTAs

Every Apply / Book a Strategy Call button carries `data-cta`. In `script.js`, set one URL to route them all (application form, WhatsApp, mailto, etc.):

```js
const APPLY_URL = "https://wa.me/2126XXXXXXXX";
```

Until set, the buttons anchor to the offer section (`#start`).

## Sections (in order)

1. Sticky navigation
2. Hero
3. The Problem
4. The Core Belief
5. The Framework (Ready → Seen → Chosen)
6. Phase 1 — The Foundation (visual centerpiece)
7. Phase 2 — The Visibility Engine (secondary)
8. Phase 3 — The Growth System (secondary)
9. Why The Order Matters
10. Who It's For / Not For
11. Start Here — The Foundation offer
12. Final CTA
13. FAQ
14. Footer

See `PRODUCT.md` (strategy, copy rules) and `DESIGN.md` (tokens, components).
