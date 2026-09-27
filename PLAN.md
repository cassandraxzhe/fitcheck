# FitCheck — Product Plan & Prototype Scope

## The problem

Most clothing waste from overconsumption isn't people buying things they love and wearing out — it's people buying things they *already effectively own* or will never build an outfit around. The purchase is driven by the feeling of "I have nothing to wear," which is usually a visibility and combinatorics problem, not a real gap in the wardrobe.

FitCheck attacks that at two moments:

1. **Getting dressed** — surface the outfits you can already make, so the "nothing to wear" feeling shows up less often.
2. **Shopping** — before you buy, check the candidate against your closet: is it a near-duplicate, and does it actually combine with what you own?

The success metric for the product is fewer purchases per user that end up unworn, not more items catalogued.

## Who it's for

Primary: someone with a mid-sized wardrobe (50–300 pieces) who shops semi-impulsively and feels guilty about it. They'll invest an afternoon photographing their closet if the payoff is real. Not targeting fashion enthusiasts who already run spreadsheets, and not targeting minimalists who've already solved this.

## Core loop

```
Catalog closet  →  Build / get suggested outfits  →  Log wears
      ↑                                                  │
      └──── Shopping check: "do I own this / does it fit in?" ◄──┘
```

Wear logs feed both sides: items that never get worn become "you have 4 black tees, 2 unworn" evidence during a shopping check, and outfit suggestions can prioritise neglected pieces.

## Prototype scope

Goal of the prototype: prove the loop is *usable* and that the shopping check produces a verdict a person would actually trust. Not a product yet.

### In scope

- **Closet**: add an item from a photo (camera or upload). Claude vision auto-fills category, subcategory, colors, pattern, material, formality, seasons; user confirms/edits. Grid view with filters. Manual entry works with no API key.
- **Outfit builder**: pick items across slots (top / bottom / one-piece / outerwear / shoes / accessory), save the outfit, mark it worn today. "Suggest" button proposes a few compatible outfits from the closet using a simple rule-based scorer (color harmony, formality match, season, and a bonus for under-worn items).
- **Shopping check**: photo or description of a candidate item → same tagging → returns (a) closest matches you already own with a similarity score, (b) how many outfits it would unlock with your current closet, (c) a plain-language verdict: *Skip — you have three of these*, *Maybe — fills a gap but only pairs with 2 items*, *Good add — unlocks 9 new outfits*.
- **Stats** (tiny): items never worn, cost-per-wear if price entered.
- Single user, no auth, local SQLite. Mobile-first PWA so it can be installed on a phone.

### Out of scope (deliberately)

- Accounts, sync, sharing, social.
- Background removal / image cleanup (nice, not needed to validate).
- Barcode/URL scraping from retailers.
- ML-learned personal style; the scorer is rules until we have wear data.
- Weather integration, calendar-aware suggestions.
- Native app store distribution.

## Data model

- **Item**: id, name, category (top | bottom | one_piece | outerwear | shoes | accessory), subcategory, colors[] (primary first), pattern, material, formality (1–5), seasons[], brand?, price?, photo_path, embedding-ish tag vector, created_at, archived.
- **Outfit**: id, name?, item_ids[], created_at, source (manual | suggested).
- **WearLog**: id, outfit_id?, item_ids[], worn_on.
- **ShoppingCheck**: id, candidate tags + photo, result JSON, created_at (kept so we can later measure "did they buy anyway?").

## Shopping-check logic (v0)

Similarity between candidate and an owned item = weighted match on category (hard gate), subcategory, primary color (with a hue-distance tolerance), pattern, material, formality. Items above 0.75 count as duplicates.

Outfit-unlock count = number of valid slot combinations from the closet that include the candidate and pass the same compatibility rules the suggester uses. Compare with the median unlock count for owned items in that category so the verdict is relative to *this* closet.

## Tech

- Backend: Python 3.11, FastAPI, SQLModel on SQLite, Anthropic SDK for vision tagging (falls back to manual when `ANTHROPIC_API_KEY` is unset). Python so the scorer/recommender can grow into real ML later.
- Frontend: React + Vite + TypeScript, mobile-first, PWA manifest + service worker, talks to the API over fetch. No UI framework; small hand-written CSS.
- Dev: `uvicorn` on :8000, Vite dev server on :5173 proxying `/api`.

## Milestones

1. **Skeleton (this session)** — repo, API with items/outfits/wear/check, frontend with the four screens, AI tagging wired.
2. **Real closet test** — Cassandra catalogs her own wardrobe; fix whatever tagging gets wrong most; tune the duplicate threshold on real data.
3. **Shopping-check trust** — run 10–20 real "should I buy this" checks; does the verdict match her gut? Adjust scorer.
4. **Decide** — if the check is useful, move on to background removal, retailer URL import, and deploy (Fly.io / Railway + Vercel).

## Roadmap ideas (parked, not scoped)

Captured so they aren't lost; none of these are in the prototype. Rough grouping by which part of the loop they strengthen and what they depend on.

**Makes the closet more useful (near-term, builds on existing data)**
- Wears and cost-per-wear per item — v0 already has the counts and a basic cost-per-wear; make it a first-class view and surface it during shopping checks ("your last three sweaters average $45/wear").
- Weather integration — pull a local forecast and filter outfit suggestions by temperature/rain. Needs a "warmth" attribute per item, which the tagger can estimate.
- Size and measurements saved to profile — body measurements plus known good sizes per brand, so a shopping check can also say "you're a M in this brand's tops." Sensitive data; local-only until there's a reason otherwise.

**Reduces friction in tracking (needs vision work)**
- Automatic outfit logging from OOTD mirror photos — detect which closet items appear in a full-body photo and log the wear. Hard matching problem; a good first step is "photo → suggested items → confirm."
- Style breakdown / analytics for users with many OOTD photos — favourite colours, brands, silhouettes, what actually gets worn vs. what's owned. Falls out of the wear log once OOTD capture works.

**Extends the sustainability angle (further out)**
- Mending and repair assistance — photo of a tear/loose button/pilling → what it is, whether it's fixable at home, a short guide, and what to ask a tailor for. Directly extends garment life; could be a standalone mini-feature early since it doesn't depend on the closet data.
- Marketplace for selling clothes you don't wear — the "never worn" list is the natural on-ramp. Very far out: payments, shipping, trust, moderation.

## Open questions

- Does the suggester need a "vibe"/style axis beyond formality to feel right? Probably, but wait for real data.
- Where does the anti-waste framing show up in UI — a running "purchases avoided" counter? Cheap to add later, motivating.
