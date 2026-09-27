"""Rule-based compatibility + similarity scoring.

Deliberately simple and inspectable. Everything here is a candidate for
replacement with learned models once there is real wear data, but v0 should
be something a person can read and argue with.
"""
from __future__ import annotations

import itertools
from statistics import median
from typing import Iterable

from .models import Category, Item, ItemBase

# --- colour handling ---------------------------------------------------------

# Rough hue positions (degrees) for common colour names; None = neutral.
HUES: dict[str, float | None] = {
    "black": None, "white": None, "gray": None, "grey": None, "charcoal": None,
    "cream": None, "ivory": None, "beige": None, "tan": None, "khaki": None,
    "camel": None, "brown": None, "navy": None, "denim": None,
    "red": 0, "burgundy": 350, "maroon": 350, "coral": 15, "orange": 30,
    "rust": 25, "mustard": 45, "yellow": 55, "olive": 80, "green": 120,
    "sage": 110, "forest": 130, "mint": 150, "teal": 175, "turquoise": 180,
    "blue": 220, "sky": 205, "cobalt": 225, "purple": 275, "lavender": 265,
    "violet": 275, "pink": 330, "blush": 340, "magenta": 310,
}
NEUTRALS = {k for k, v in HUES.items() if v is None}

# Neutral "families": colours that are the same for duplicate purposes.
NEUTRAL_FAMILY = {
    "black": "dark", "charcoal": "dark",
    "white": "light", "cream": "light", "ivory": "light",
    "gray": "gray", "grey": "gray",
    "beige": "earth", "tan": "earth", "khaki": "earth", "camel": "earth", "brown": "earth",
    "navy": "navy", "denim": "navy",
}


def neutral_family(color: str) -> str | None:
    c = color.lower().strip()
    if c in NEUTRAL_FAMILY:
        return NEUTRAL_FAMILY[c]
    for name, fam in NEUTRAL_FAMILY.items():
        if name in c:
            return fam
    return None


def hue_of(color: str) -> float | None:
    c = color.lower().strip()
    if c in HUES:
        return HUES[c]
    for name, h in HUES.items():  # "light blue", "dark green"
        if name in c:
            return h
    return None


def is_neutral(color: str) -> bool:
    c = color.lower().strip()
    return c in NEUTRALS or any(n in c for n in NEUTRALS)


def hue_distance(a: float, b: float) -> float:
    d = abs(a - b) % 360
    return min(d, 360 - d)


def color_pair_score(c1: str, c2: str) -> float:
    """1.0 = great together, 0.0 = clashes. Neutrals go with everything."""
    if is_neutral(c1) or is_neutral(c2):
        return 1.0
    h1, h2 = hue_of(c1), hue_of(c2)
    if h1 is None or h2 is None:
        return 0.7  # unknown colour: don't punish, don't reward
    d = hue_distance(h1, h2)
    if d < 30:
        return 0.9  # monochrome / analogous
    if 150 <= d <= 210:
        return 0.85  # complementary
    if d < 75:
        return 0.75
    return 0.4  # awkward interval


def color_similarity(c1: str, c2: str) -> float:
    """How alike two colours are (for duplicate detection), 0..1."""
    a, b = c1.lower().strip(), c2.lower().strip()
    if a == b:
        return 1.0
    if is_neutral(a) and is_neutral(b):
        # black vs white are both neutral but obviously not the same item;
        # black vs charcoal effectively are.
        fa, fb = neutral_family(a), neutral_family(b)
        if fa and fa == fb:
            return 0.85
        return 0.3
    h1, h2 = hue_of(a), hue_of(b)
    if h1 is None or h2 is None:
        return 0.2
    d = hue_distance(h1, h2)
    return max(0.0, 1.0 - d / 60.0)


# --- item-to-item compatibility (for outfits) ----------------------------------

def pair_compatibility(a: ItemBase, b: ItemBase) -> float:
    if not set(a.seasons) & set(b.seasons):
        return 0.0
    color = color_pair_score(a.colors[0], b.colors[0]) if a.colors and b.colors else 0.7
    formality = 1.0 - min(abs(a.formality - b.formality), 3) / 3.0
    # two patterned pieces together is a bold move; mild penalty
    pattern = 0.8 if (a.pattern != "solid" and b.pattern != "solid") else 1.0
    return 0.5 * color + 0.35 * formality + 0.15 * pattern


def outfit_score(items: list[ItemBase]) -> float:
    if len(items) < 2:
        return 0.0
    pairs = list(itertools.combinations(items, 2))
    scores = [pair_compatibility(a, b) for a, b in pairs]
    if any(s == 0.0 for s in scores):
        return 0.0
    return sum(scores) / len(scores)


MIN_OUTFIT_SCORE = 0.62


def enumerate_outfits(items: Iterable[Item], must_include: ItemBase | None = None,
                      limit: int = 500) -> list[tuple[float, list[ItemBase]]]:
    """All base outfits: (top + bottom | one_piece) + shoes, optional outerwear.

    Accessories are left out of enumeration; they'd explode the count without
    telling us much about whether the closet 'works'.
    """
    by_cat: dict[Category, list[ItemBase]] = {c: [] for c in Category}
    for it in items:
        if not getattr(it, "archived", False):
            by_cat[Category(it.category)].append(it)
    if must_include is not None:
        by_cat[Category(must_include.category)].append(must_include)

    bases: list[list[ItemBase]] = []
    for top in by_cat[Category.top]:
        for bottom in by_cat[Category.bottom]:
            bases.append([top, bottom])
    for op in by_cat[Category.one_piece]:
        bases.append([op])

    results: list[tuple[float, list[ItemBase]]] = []
    for base in bases:
        for shoes in by_cat[Category.shoes] or [None]:
            core = base + ([shoes] if shoes else [])
            layer_options: list[ItemBase | None] = [None] + by_cat[Category.outerwear]
            for outer in layer_options:
                combo = core + ([outer] if outer else [])
                if must_include is not None and must_include not in combo:
                    continue
                if len(combo) < 2:
                    continue
                s = outfit_score(combo)
                if s >= MIN_OUTFIT_SCORE:
                    results.append((s, combo))
                    if len(results) >= limit:
                        results.sort(key=lambda r: -r[0])
                        return results
    results.sort(key=lambda r: -r[0])
    return results


# --- duplicate detection (for shopping check) ----------------------------------

def item_similarity(a: ItemBase, b: ItemBase) -> float:
    if a.category != b.category:
        return 0.0
    sub = 1.0 if a.subcategory.lower() == b.subcategory.lower() else 0.0
    color = color_similarity(a.colors[0], b.colors[0]) if a.colors and b.colors else 0.5
    pattern = 1.0 if a.pattern == b.pattern else 0.0
    material = 1.0 if (a.material and a.material.lower() == b.material.lower()) else 0.5
    formality = 1.0 - min(abs(a.formality - b.formality), 2) / 2.0
    return 0.30 * sub + 0.40 * color + 0.12 * pattern + 0.08 * material + 0.10 * formality


DUPLICATE_THRESHOLD = 0.75


def _diverse_samples(ranked: list[tuple[float, list[ItemBase]]], candidate: ItemBase, n: int) -> list[list[int | None]]:
    """Pick top outfits that don't share the same owned pieces, so the examples
    actually show range rather than three variants of one look."""
    used: set[int] = set()
    out: list[list[int | None]] = []
    for _, combo in ranked:
        owned = {getattr(i, "id", None) for i in combo if i is not candidate}
        if owned & used:
            continue
        used |= owned
        out.append([None if i is candidate else i.id for i in combo])
        if len(out) >= n:
            break
    if len(out) < n:  # fall back to top-ranked if closet is small
        for _, combo in ranked:
            ids = [None if i is candidate else i.id for i in combo]
            if ids not in out:
                out.append(ids)
            if len(out) >= n:
                break
    return out


def shopping_verdict(candidate: ItemBase, closet: list[Item],
                     wear_counts: dict[int, int]) -> dict:
    sims = sorted(
        ((item_similarity(candidate, it), it) for it in closet if not it.archived),
        key=lambda t: -t[0],
    )
    duplicates = [(s, it) for s, it in sims if s >= DUPLICATE_THRESHOLD]
    unworn_dupes = [it for _, it in duplicates if wear_counts.get(it.id, 0) == 0]

    unlocked = enumerate_outfits(closet, must_include=candidate)
    unlock_count = len(unlocked)

    # relative baseline: how many outfits do the owned items in this category get?
    same_cat = [it for it in closet if it.category == candidate.category and not it.archived]
    if same_cat:
        existing = enumerate_outfits(closet, limit=2000)
        baseline = median(sum(1 for _, combo in existing if it in combo) for it in same_cat)
    else:
        baseline = 0

    pairs_with = sum(
        1 for it in closet
        if not it.archived and it.category != candidate.category
        and pair_compatibility(candidate, it) >= MIN_OUTFIT_SCORE
    )

    if len(duplicates) >= 2 or unworn_dupes:
        verdict, headline = "skip", (
            f"You already own {len(duplicates)} very similar piece{'s' if len(duplicates) != 1 else ''}"
            + (f", {len(unworn_dupes)} never worn" if unworn_dupes else "") + "."
        )
    elif duplicates:
        verdict, headline = "maybe", "You have one close match already — is this meaningfully different?"
    elif unlock_count == 0 or pairs_with < 2:
        verdict, headline = "maybe", "This fills a gap, but it barely pairs with anything you own."
    elif baseline and unlock_count < 0.5 * baseline:
        verdict, headline = "maybe", f"Unlocks {unlock_count} outfits — below your closet's typical {int(baseline)} for this category."
    else:
        verdict, headline = "buy", f"Good add: unlocks {unlock_count} new outfits with what you already own."

    return {
        "verdict": verdict,
        "headline": headline,
        "duplicates": [{"item_id": it.id, "similarity": round(s, 2)} for s, it in duplicates],
        "closest": [{"item_id": it.id, "similarity": round(s, 2)} for s, it in sims[:5] if s > 0],
        "outfits_unlocked": unlock_count,
        "category_baseline": int(baseline),
        "pairs_with_count": pairs_with,
        "sample_outfits": _diverse_samples(unlocked, candidate, 3),
    }
