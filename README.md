# AQLUMA — Homepage

Static homepage for AQLUMA, a premium online program teaching adolescents (13–17, Morocco) to use AI with judgment.

> AQLUMA. Le jugement, pas seulement l'accès.

## Stack

Plain HTML + CSS + vanilla JS. No build step, no dependencies.

- `index.html` — the homepage (French, single h1, accessible FAQ)
- `styles.css` — design tokens + the three "world" rooms
- `script.js` — progressive enhancements: horizontal journey (desktop), scroll reveals, sticky mobile CTA, CTA wiring

## Run locally

Any static server works:

```bash
npx serve .          # or
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Configure the CTA

In `script.js`, set:

```js
const ADO_CTA_URL = "https://wa.me/2126XXXXXXXX?text=ADO";
```

All `a[data-cta]` links (hero, header, cohort, final, sticky) pick it up automatically. Until configured, they anchor to the final CTA section.

## Behavior

- **Desktop (≥1024px, motion allowed)**: after the hero and problem setup, a pinned section turns vertical scroll into a horizontal walk through the three worlds (Briefing → Musée → Studio). Native scrolling — no wheel hijacking.
- **Mobile / no-JS / `prefers-reduced-motion`**: fully vertical chapters; identical content.

See `PRODUCT.md` (strategy, copy rules, brand laws) and `DESIGN.md` (tokens, components).
