"""Golden cases for the scorer.

Add a row to CASES every time the app gives a verdict you disagree with (or one
you especially agree with). This is the regression suite for scorer tuning and,
later, the seed of the evaluation set for a learned model.
"""
import pytest

from app import scoring
from app.models import Item, ItemCreate

ALL = ["spring", "summer", "fall", "winter"]


def it(id, name, category, subcategory, colors, material="cotton", formality=2, seasons=ALL, pattern="solid"):
    return Item(id=id, name=name, category=category, subcategory=subcategory, colors=colors,
                material=material, formality=formality, seasons=seasons, pattern=pattern)


CLOSET = [
    it(1, "black tee", "top", "t-shirt", ["black"]),
    it(2, "black tee 2", "top", "t-shirt", ["black"]),
    it(3, "white tee", "top", "t-shirt", ["white"]),
    it(4, "breton stripe", "top", "long-sleeve", ["navy", "white"], pattern="stripe", seasons=["spring", "fall", "winter"]),
    it(5, "gray sweater", "top", "sweater", ["gray"], "wool", 3, ["fall", "winter"]),
    it(6, "blue oxford", "top", "button-up", ["blue"], "cotton", 4),
    it(7, "dark jeans", "bottom", "jeans", ["navy"], "denim"),
    it(8, "black jeans", "bottom", "jeans", ["black"], "denim"),
    it(9, "black trousers", "bottom", "trousers", ["black"], "wool", 4, ["spring", "fall", "winter"]),
    it(10, "denim jacket", "outerwear", "denim jacket", ["blue"], "denim", 2, ["spring", "fall"]),
    it(11, "white sneakers", "shoes", "sneakers", ["white"], "leather"),
    it(12, "brown boots", "shoes", "boots", ["brown"], "leather", 3, ["fall", "winter"]),
    it(13, "black loafers", "shoes", "loafers", ["black"], "leather", 4),
]
WEARS = {1: 5, 3: 2, 7: 6, 8: 3, 11: 8, 6: 1, 9: 1, 13: 1}  # item 2 (second black tee) never worn


def cand(name, category, subcategory, colors, material="cotton", formality=2, seasons=ALL, pattern="solid"):
    return ItemCreate(name=name, category=category, subcategory=subcategory, colors=colors,
                      material=material, formality=formality, seasons=seasons, pattern=pattern)


# (description, candidate, expected verdict, why)
CASES = [
    ("third black tee", cand("black tee", "top", "t-shirt", ["black"]), "skip",
     "two already owned, one never worn"),
    ("charcoal tee", cand("charcoal tee", "top", "t-shirt", ["charcoal"]), "skip",
     "charcoal is close enough to black to count"),
    ("white tee, second one", cand("white tee", "top", "t-shirt", ["white"]), "maybe",
     "one close match, worn — not an obvious dupe"),
    ("olive chinos", cand("olive chinos", "bottom", "chinos", ["olive"], formality=3, seasons=["spring", "fall"]), "buy",
     "new bottom that pairs with most tops"),
    # Known limitation: a neutral-heavy closet "absorbs" any colour, and the scorer has no
    # purpose/warmth axis, so a ski jacket over jeans reads as a fine outfit. Revisit when
    # warmth tagging lands (see PLAN.md roadmap).
    ("green ski jacket", cand("ski jacket", "outerwear", "ski jacket", ["green"], "synthetic", 1, ["winter"]), "buy",
     "colour-wise it pairs with everything; only formality holds it back"),
    ("black wool coat", cand("black coat", "outerwear", "coat", ["black"], "wool", 4, ["fall", "winter"]), "buy",
     "neutral layer, no coat owned, pairs widely"),
    ("red midi dress", cand("red dress", "one_piece", "midi dress", ["red"], "linen", 3, ["spring", "summer"]), "buy",
     "no one-pieces owned; works with sneakers and loafers"),
    ("black jeans again", cand("black jeans", "bottom", "jeans", ["black"], "denim"), "maybe",
     "one close match; worn a few times"),
]


@pytest.mark.parametrize("desc,candidate,expected,why", CASES, ids=[c[0] for c in CASES])
def test_verdict(desc, candidate, expected, why):
    r = scoring.shopping_verdict(candidate, CLOSET, WEARS)
    assert r["verdict"] == expected, f"{desc}: expected {expected} ({why}) but got {r['verdict']}: {r['headline']}"


def test_neutrals_pair_with_everything():
    assert scoring.color_pair_score("black", "red") == 1.0
    assert scoring.color_pair_score("navy", "orange") == 1.0


def test_clashing_hues_score_low():
    assert scoring.color_pair_score("red", "teal") >= 0.8    # complementary is fine
    assert scoring.color_pair_score("red", "green") < 0.5    # triadic-ish interval: awkward


def test_white_is_not_a_duplicate_of_black():
    a, b = CLOSET[0], CLOSET[2]
    assert scoring.item_similarity(a, b) < scoring.DUPLICATE_THRESHOLD


def test_seasons_gate_outfits():
    summer_top = it(90, "linen shirt", "top", "shirt", ["white"], "linen", 2, ["summer"])
    winter_bottom = it(91, "wool trousers", "bottom", "trousers", ["gray"], "wool", 3, ["winter"])
    assert scoring.pair_compatibility(summer_top, winter_bottom) == 0.0


def test_suggestions_are_valid_outfits():
    outfits = scoring.enumerate_outfits(CLOSET)
    assert outfits
    for score, combo in outfits:
        cats = [i.category for i in combo]
        assert ("one_piece" in cats) or ("top" in cats and "bottom" in cats)
        assert score >= scoring.MIN_OUTFIT_SCORE
