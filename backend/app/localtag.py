"""No-model tagging: classic image processing only.

Extracts dominant colours from a photo by median-cut quantisation and maps them
to the app's colour names. Nothing here is learned, so it runs anywhere, costs
nothing, and is fully explainable. Category / pattern / material are left for
the user to pick (or, later, for a small on-device classifier trained on the
labels the app collects).
"""
from __future__ import annotations

from io import BytesIO
from typing import Any

from PIL import Image, ImageOps

# Reference RGB for the colour vocabulary used across the app.
NAMED: dict[str, tuple[int, int, int]] = {
    "black": (25, 25, 25), "charcoal": (60, 60, 60), "gray": (135, 135, 135), "white": (240, 240, 238),
    "cream": (243, 234, 212), "beige": (214, 197, 168), "tan": (190, 160, 120), "khaki": (170, 160, 120),
    "camel": (185, 140, 90), "brown": (105, 72, 48), "navy": (32, 42, 78), "blue": (70, 110, 180),
    "sky": (140, 185, 225), "teal": (30, 120, 125), "green": (55, 120, 70), "olive": (105, 110, 60),
    "sage": (150, 165, 135), "mint": (170, 220, 190), "yellow": (235, 205, 70), "mustard": (200, 160, 50),
    "orange": (225, 130, 50), "rust": (170, 85, 45), "red": (175, 40, 40), "burgundy": (110, 30, 45),
    "pink": (230, 150, 175), "blush": (235, 195, 190), "purple": (110, 65, 150), "lavender": (180, 160, 210),
}


def _dist(a: tuple[int, int, int], b: tuple[int, int, int]) -> float:
    # weighted RGB distance; humans are more sensitive to green
    return ((a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11) ** 0.5


def nearest_name(rgb: tuple[int, int, int]) -> str:
    return min(NAMED, key=lambda n: _dist(rgb, NAMED[n]))


def dominant_colors(image_bytes: bytes, k: int = 5, top: int = 3) -> list[dict[str, Any]]:
    """Return up to `top` named colours with their share of the centre crop.

    The centre crop (middle 60%) is a cheap way to bias toward the garment
    rather than the floor/bed/hanger it's photographed against.
    """
    img = ImageOps.exif_transpose(Image.open(BytesIO(image_bytes))).convert("RGB")
    w, h = img.size
    img = img.crop((int(w * 0.2), int(h * 0.2), int(w * 0.8), int(h * 0.8)))
    img.thumbnail((160, 160))
    q = img.quantize(colors=k, method=Image.Quantize.MEDIANCUT)
    palette = q.getpalette()[: k * 3]
    counts = sorted(q.getcolors(), reverse=True)  # (count, index)
    total = sum(c for c, _ in counts)

    merged: dict[str, float] = {}
    for count, idx in counts:
        rgb = tuple(palette[idx * 3: idx * 3 + 3])  # type: ignore[assignment]
        name = nearest_name(rgb)  # type: ignore[arg-type]
        merged[name] = merged.get(name, 0.0) + count / total
    ranked = sorted(merged.items(), key=lambda kv: -kv[1])
    return [{"name": n, "share": round(s, 3)} for n, s in ranked[:top] if s >= 0.08]


def tag_image(image_bytes: bytes) -> dict[str, Any]:
    cols = dominant_colors(image_bytes)
    return {
        "colors": [c["name"] for c in cols],
        "color_shares": cols,
        "tagger": "local",
        # everything else is the user's call; the UI leaves these for them to fill in
    }
