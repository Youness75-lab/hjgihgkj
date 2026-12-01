# Xperience Hub — Design System

Premium, editorial, strategic, minimal, high-trust. Feels like a high-end strategy/design studio — not a local agency, not a social-media shop. Clean, spacious, modular, built around Ready → Seen → Chosen.

## Color tokens
| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#F4F0E9` | Warm off-white / paper background |
| `--paper-2` | `#EBE5DA` | Deeper paper for cards / alternating bands |
| `--ink` | `#17181B` | Charcoal / near-black text & dark sections |
| `--muted` | `#6E6A62` | Secondary body text |
| `--line` / `--line-strong` | `#D9D2C5` / `#C7BEAE` | Subtle gray/sand borders & grid lines |
| `--clay` | `#C2603C` | Muted clay / terracotta accent → **Ready** |
| `--ink-blue` | `#28405C` | Deep ink blue accent → **Seen** |
| `--sage` | `#7E8B6E` | Soft sage / growth accent → **Chosen** |

Each phase owns one accent so the Ready → Seen → Chosen sequence stays legible across the page.

## Type
- **Display / headings:** Fraunces (editorial serif), used large with tight tracking. Italics for emphatic lines and sub-headings.
- **Body / UI:** Inter (clean sans). Uppercase, letter-spaced micro-labels for eyebrows.

## Components
- **Buttons:** pill-shaped. Primary = solid ink (dominant), Ghost = outlined (secondary), Accent = clay (diagnostic CTA).
- **Phase cards** (Framework): white cards with a colored top border + connecting arrows.
- **Spec cards** (Phase detail): sticky white panel listing Includes / Timeline / Investment.
- **Score module** (Hero): sample Market Readiness Score dial + Ready→Seen→Chosen flow.
- **Dimension cards** (Diagnostic): 6 cards on the deep-ink-blue band with subtle vertical grid lines.
- **Fit columns:** for / not-for split with check / cross markers.
- **FAQ:** native `<details>` accordion, single-open via JS.

## Motion
Restrained. Scroll-reveal fade/rise on `.reveal` elements via IntersectionObserver; hover lifts on cards/buttons. All disabled under `prefers-reduced-motion`.

## Structural motifs
Subtle vertical grid lines in the hero and diagnostic bands; thin sand dividers between sibling sections; generous whitespace. No stock photos, cheap gradients, generic SaaS icons, or cartoon illustrations.

## Responsive
- ≥980px: two-column hero, three-up framework, side-by-side phase detail.
- ≤820px: hamburger nav, stacked framework with rotated arrows, sticky mobile Apply CTA.
- ≤560px: single-column dimensions, full-width buttons.
