# AQLUMA — Design System

## Theme

Three "rooms" the visitor walks through, framed by a neutral off-white shell:

1. **Briefing Parents** — warm clay room (`--aqluma-warm` base, clay accents, domestic calm)
2. **Musée des Erreurs IA** — dark ink room (`--aqluma-museum` base, warm spotlight, elegant forensic, never scary)
3. **Studio** — light stone room (`--aqluma-offwhite` base, natural top light, disciplined creation)

Corridor panels blend one room's exact base color into the next (no seams: keep panel-edge colors flat and matching).

## Color tokens (`styles.css :root`)

| Token | Value | Role |
|---|---|---|
| `--aqluma-offwhite` | `#F7F4EF` | page base, light room, text on dark |
| `--aqluma-ink` | `#111417` | primary text, hover states |
| `--aqluma-clay` | `#C9612E` | brand accent (large text / objects only — 4.2:1 on dark) |
| `--aqluma-clay-dark` | `#8F3E22` | buttons, text accents on light (≥6:1), cohort block bg |
| `--aqluma-warm` | `#E7D3BE` | warm room base, accents on dark |
| `--aqluma-museum` | `#0F1417` | dark room base, final CTA |
| `--aqluma-stone` | `#8A857E` | decorative hairlines/objects only (not body text) |
| `--aqluma-muted` | `#6F6A63` | secondary text on off-white (4.7:1) |

Derived, contrast-checked: `--ink-soft #3F3B35` (secondary on light), `--light-soft #CDC7BE` (secondary on dark), `--warm-deep #4A2D1D` (accent text on warm), `--cohort-soft #F3E3D5` (secondary on clay-dark).

## Typography

- **Display**: EB Garamond 500/600 (+ italic) — headlines, pull lines, FAQ questions, brand moments. Italic carries the second voice ("the judgment line").
- **Body/UI**: Hanken Grotesk 400–700 — body, buttons, labels. Generous line-height (1.65–1.8) for French copy.
- Fluid `clamp()` scales; h1 caps at 4.1rem. `text-wrap: balance` on headings.

## Brand laws

- Papers, cards, placards, labels in scenes stay **blank or illegible** (hairlines/dashes only).
- No fake scarcity, countdowns, urgency, fear, pricing, AI tool names/logos, fake outputs, stock students.
- Numbered world labels (`01 ·`, `02 ·`, `03 ·`) are reserved for the three-room sequence only.

## Motion

- Desktop journey: pinned sticky section, vertical scroll translates a horizontal track (`script.js`). Activated only at ≥64em **and** `prefers-reduced-motion: no-preference`, via `.js-horizontal` on `<html>`.
- Scroll reveals opt-in via `.js-reveal` + `[data-reveal]`; content is visible by default.
- Ease: `cubic-bezier(0.22, 1, 0.36, 1)`. No bounce, no parallax, no wheel hijack.

## Components

- `.btn` (clay-dark) / `.btn--inverse` (on clay) / `.btn--light` (on dark) / `.btn--small`
- `.panel` (full-height chapter) + `.panel__inner--split` (copy/scene grid)
- `.scene` CSS objects: `.claymark`, `.notebook`, `.tea`, `.spotlight`, `.pedestal`, `.placard`, `.loupe`, `.table`, `.scard`
- `.qcards` notebook question cards; `.method` numbered word stairs; `.matters` ruled list
- `.journey__progress` pill (Briefing · Musée · Studio), horizontal mode only
- `.sticky-cta` quiet mobile bar; `.faq__item` native `<details>` accordion

## z-index scale

`--z-progress: 5` → `--z-header: 20` → `--z-sticky-cta: 30` → `--z-skip: 40`
