# FitCheck design brief — "Oat & ink"

Chosen 2026-12-14 from the redesign mockups (direction C). This is the reference for anyone touching the UI; the tokens in `frontend/src/tokens.css` are its implementation.

## Principles

**The verdict is the product.** Everything on screen either helps someone decide not to buy, or helps them wear what they own. Decoration that doesn't do one of those gets cut.

**Editorial structure, warm material.** Layout borrows from print: hairline rules separate sections, small-caps labels name them, large serif numerals carry the data. The material is warm: an oat ground, ink-brown text, rounded corners, a single clay accent. The combination should feel like a well-designed magazine that happens to be printed on nice paper, not like a dashboard and not like a craft blog.

**Dark card for the one thing that matters.** The shopping check (on Home) and the verdict (on the result screen) sit in an ink card on the oat ground. Nothing else gets a dark card, so it keeps its pull.

**Never scold.** "Skip." is relief, not a reprimand. Copy explains the reasoning in one plain sentence and offers something to do with what they already own. No guilt stats, no red.

**Photos are the content; chrome recedes.** Item tiles are the wardrobe. They get rounded corners and nothing else: no borders, no shadows, no overlays beyond a single small "Unworn" tag where it matters.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--ground` | `#F3EDE3` oat | `#1A1714` | page background |
| `--surface` | `#FFFBF4` | `#241F1B` | cards that need separation (rare), nav bar |
| `--ink` | `#2B241D` | `#F3EDE3` | text, rules, the dark card |
| `--ink-2` | `#4A4138` | `#D9CFC0` | secondary text |
| `--muted` | `#6E6257` | `#A89B8A` | labels, captions (passes 4.5:1 on ground) |
| `--line` | `#D9CFC0` | `#3A332C` | soft borders, secondary buttons |
| `--clay` | `#B8562E` | `#E8956B` | the accent: primary button, unworn tag, one stat |
| `--clay-ink` | `#FFF7EE` | `#2B1A12` | text on clay |
| `--moss` | `#5E6B3F` | `#A3B082` | positive numbers, the tip card |
| `--moss-bg` | `#E9F0DF` | `#2A3123` | tip card background |
| `--on-dark` | `#F3EDE3` | same | text on the dark card |
| `--on-dark-2` | `#D9CFC0` | same | secondary text on the dark card |
| `--on-dark-label` | `#E8C9B5` | same | small-caps label on the dark card |

Rules: one accent on screen at a time (clay). Moss appears only for "good news" numbers and the tip card. No gradients. No pure black or white anywhere.

## Type

Display: **Instrument Serif** (Google Fonts, OFL), regular and italic. Used at 30px and above only; never for body or UI text.
Text: **Inter**, 400/500/600. Everything else.

| Role | Face | Size | Line height | Notes |
|---|---|---|---|---|
| Verdict | Serif | 60px | 0.92 | letter-spacing -0.03em; italic clay full stop |
| Hero headline | Serif | 38px | 0.98 | -0.02em |
| Stat numeral | Serif | 30–34px | 1 | |
| Screen title | Serif | 30px | 1.1 | -0.01em |
| Pull quote / caption | Serif italic | 17–18px | 1.25 | |
| Body | Inter 400 | 14–15px | 1.5 | |
| UI label / button | Inter 500 | 13–15px | 1 | |
| Small-caps label | Inter 600 | 11px | 1 | uppercase, letter-spacing 0.12em |
| Caption | Inter 400 | 11–12px | 1.3 | muted |

Fluid scale: the display sizes above are at 390px; they may scale up ~15% at ≥ 1024px. Body never below 13px.

## Space, shape, elevation

Spacing unit 4px; common steps 8/12/14/20/24. Screen gutter 24px on phone, 32px on desktop.
Radii: `--r-card` 20px (dark card), `--r-tile` 14px (item tiles, tip card, inputs), `--r-pill` 999px (buttons, chips, tags).
Elevation: none. Separation comes from rules (`1px solid var(--ink)` for section rules, `var(--line)` for soft) and the ground/surface shift. The one exception is the floating add button, which gets a soft clay-tinted shadow.

## Components

**Section rule** — a 1px ink line with a small-caps label beneath, optional action link on the right (12px, underlined). Every content block on a screen starts with one.
**Dark card** — ink background, 20px radius, 22px padding, holds a small-caps label in `--on-dark-label`, a serif headline, a line of `--on-dark-2` body, and a clay pill button with a trailing arrow.
**Stat row** — three columns divided by a top rule; serif numeral over an 11px caption.
**Item tile** — image, 14px radius, 4:5 (closet) or 1:1 (comparison rows). Optional "Unworn" clay tag bottom-left.
**Pill button** — primary: ink on ground / clay on dark card. Secondary: 1px line, transparent. Min height 44, 52 for primary calls to action.
**Chip** — pill, 36px, ink fill when selected, `--line` border otherwise.
**Tip card** — moss background, 14px radius, serif italic text in `--moss` darkened.
**Sheet** — bottom sheet on phone, centred dialog on desktop; ground background, 20px top radius.

## Motion

Minimal. Sheets slide 200ms ease-out; tiles don't animate; verdict screen fades the dark card in over 250ms. Respect `prefers-reduced-motion`.

## Voice

Second person, present tense, short. State the fact, then the reason, then the next action. "You own two black tees, one never worn." not "Duplicate detected (2)". Numbers are written as numerals. No exclamation marks.

## Information architecture

Home = the check (dark card) + today's outfit + closet health. Closet = grid with filters and the unworn nudge. Outfits = builder and suggestions. You = wears, cost per wear, checks skipped, settings. Onboarding = three screens → bulk add ten items with category and colour only.
