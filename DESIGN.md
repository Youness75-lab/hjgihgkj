# Xperience Hub — Design System

A calm, confident, expensive editorial system inspired by the Orchid Framer template — its *system*, not its content. Warm stone neutrals, oversized serif headlines, generous whitespace, one restrained clay accent.

## Color tokens (`styles.css :root`)

| Token | Value | Role |
|---|---|---|
| `--bg` | `#F4F1EC` | warm off-white / stone page base |
| `--surface` | `#EBE6DD` | soft muted grey-beige secondary surface (alternating sections, cards) |
| `--surface-2` | `#E3DDD2` | deeper neutral surface |
| `--ink` | `#1A1A1A` | near-black charcoal text, solid buttons, dark panel |
| `--ink-soft` | `#44413C` | body copy |
| `--ink-mute` | `#7C776E` | captions, trust lines |
| `--line` / `--line-strong` | `#DAD3C7` / `#C9C0B1` | hairline borders |
| `--accent` / `--accent-deep` | `#A85F43` / `#8F4D34` | the single restrained clay accent — eyebrows, ticks, link underlines, FAQ icon |
| `--dark` / `--dark-soft` | `#1A1A1A` / `#C9C3B8` | final CTA + footer panel and its secondary text |

Accent rule: clay appears only on small labels, list ticks, link underlines, and icons — never as a fill on large areas. No gradients on type, no neon, no bright blocks.

## Typography

- **Display**: Fraunces 400/500 (+ italic) — hero, section headlines, card titles, FAQ questions, the pricing line. Oversized, tight leading, negative tracking.
- **Body / UI**: Inter 400–600 — body, buttons, eyebrows, lists. Eyebrows are small uppercase with wide `0.22em` tracking — the contrast against huge headlines is the whole aesthetic.
- Fluid `clamp()` scales: hero `2.6 → 5rem`, section headings `2.1 → 3.4rem`, body ~`1.125rem` at `line-height 1.7`.

## Layout

- `--wrap` 1200px, `--wrap-narrow` ~760px for text-forward sections, fluid `--gutter`.
- `--section-y` `clamp(80px, 12vw, 160px)` vertical breathing room. Alternating `--bg` / `--surface` backgrounds.
- Large rounded media + cards (`--radius 24px`). Soft borders, no heavy shadows.
- Phase 1 is the centerpiece: two-column intro with feature media, then a build/changes detail grid — more space and larger type than Phases 2 & 3, which sit as two subordinate side-by-side cards.

## Imagery

Abstract editorial CSS placeholders only — soft grain, a light-and-shadow arc, architectural lines. No people, no stock, no logos. No fabricated testimonials, client logos, metrics, or case-study outcomes.

## Motion

- Subtle scroll reveal (`[data-reveal]` → `.is-visible`): gentle fade + 22px rise, ~0.9s, ease `cubic-bezier(0.22, 0.61, 0.36, 1)`. Content is visible by default; JS only enhances.
- Sticky nav gains a hairline border once scrolled. FAQ uses native `<details>` with a soft expand. No bounce, no parallax, no wheel hijack.
- Everything collapses under `prefers-reduced-motion: reduce`.

## Components

- `.btn` variants: `--solid` (charcoal), `--ghost` (outline), `--light` / `--ghost-light` (on dark panel), `--sm`.
- `.section__heading`, `.eyebrow` (+`--accent`), `.subheading`, `.prose` (+`--center`/`--sm`/`--airy`/`--invert`).
- `.media` blocks (`--tall`, `--feature`) with `.media__grain` / `.media__arc` / `.media__lines`.
- `.cards` framework trio; `.subphase` subordinate phase cards; `.ticklist` (+`--cross` for "Not a fit"); `.offer` premium card with `.offer__price`; `.faq__item` accordion.
- `.nav` sticky bar with `.nav__toggle` / `.nav__menu` for mobile.

## Responsive

- ≤1000px: hero, phase, audience grids stack; framework cards single-column; footer 2-col.
- ≤760px: nav collapses to a toggle menu; footer single-column.
- ≤520px: CTAs go full-width.
