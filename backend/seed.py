"""Seed a demo closet so the app has something to show. Run: python seed.py"""
import json
import sys
from io import BytesIO

import httpx
from PIL import Image, ImageDraw

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
RGB = {"black": (30, 30, 30), "white": (240, 240, 235), "navy": (30, 40, 80), "gray": (140, 140, 140),
       "olive": (100, 110, 60), "beige": (215, 200, 170), "blue": (70, 110, 180), "brown": (110, 75, 50),
       "red": (170, 40, 40), "cream": (245, 238, 220), "green": (50, 110, 70)}
ALL = ["spring", "summer", "fall", "winter"]

ITEMS = [
    dict(name="Black tee", category="top", subcategory="t-shirt", colors=["black"], material="cotton", formality=2, seasons=ALL, price=25),
    dict(name="Black tee (older)", category="top", subcategory="t-shirt", colors=["black"], material="cotton", formality=2, seasons=ALL, price=20),
    dict(name="White tee", category="top", subcategory="t-shirt", colors=["white"], material="cotton", formality=2, seasons=ALL, price=25),
    dict(name="Striped breton top", category="top", subcategory="long-sleeve", colors=["navy", "white"], pattern="stripe", material="cotton", formality=2, seasons=["spring", "fall", "winter"], price=45),
    dict(name="Gray crewneck sweater", category="top", subcategory="sweater", colors=["gray"], material="wool", formality=3, seasons=["fall", "winter"], price=90),
    dict(name="Cream cardigan", category="top", subcategory="cardigan", colors=["cream"], material="knit", formality=3, seasons=["spring", "fall", "winter"], price=70),
    dict(name="Blue oxford shirt", category="top", subcategory="button-up", colors=["blue"], material="cotton", formality=4, seasons=ALL, price=65),
    dict(name="Dark jeans", category="bottom", subcategory="jeans", colors=["navy"], material="denim", formality=2, seasons=ALL, price=80),
    dict(name="Black jeans", category="bottom", subcategory="jeans", colors=["black"], material="denim", formality=2, seasons=ALL, price=80),
    dict(name="Olive chinos", category="bottom", subcategory="chinos", colors=["olive"], material="cotton", formality=3, seasons=["spring", "fall"], price=60),
    dict(name="Black trousers", category="bottom", subcategory="trousers", colors=["black"], material="wool", formality=4, seasons=["fall", "winter", "spring"], price=110),
    dict(name="Denim jacket", category="outerwear", subcategory="denim jacket", colors=["blue"], material="denim", formality=2, seasons=["spring", "fall"], price=95),
    dict(name="Black wool coat", category="outerwear", subcategory="coat", colors=["black"], material="wool", formality=4, seasons=["fall", "winter"], price=250),
    dict(name="White sneakers", category="shoes", subcategory="sneakers", colors=["white"], material="leather", formality=2, seasons=ALL, price=110),
    dict(name="Brown boots", category="shoes", subcategory="boots", colors=["brown"], material="leather", formality=3, seasons=["fall", "winter"], price=180),
    dict(name="Black loafers", category="shoes", subcategory="loafers", colors=["black"], material="leather", formality=4, seasons=["spring", "fall", "winter"], price=140),
    dict(name="Red midi dress", category="one_piece", subcategory="midi dress", colors=["red"], material="linen", formality=3, seasons=["spring", "summer"], price=120),
]


def swatch(color: str, label: str) -> bytes:
    img = Image.new("RGB", (480, 480), RGB.get(color, (120, 120, 120)))
    d = ImageDraw.Draw(img)
    d.rectangle([40, 40, 439, 439], outline=(255, 255, 255) if color != "white" else (180, 180, 180), width=4)
    d.text((60, 60), label, fill=(255, 255, 255) if color not in ("white", "cream", "beige") else (40, 40, 40))
    buf = BytesIO()
    img.save(buf, "JPEG")
    return buf.getvalue()


with httpx.Client(base_url=BASE, timeout=30) as c:
    ids = []
    for it in ITEMS:
        tags = {"pattern": "solid", "brand": None, "notes": "", **it}
        r = c.post("/api/items", data={"tags": json.dumps(tags)},
                   files={"photo": ("s.jpg", swatch(it["colors"][0], it["name"]), "image/jpeg")})
        r.raise_for_status()
        ids.append(r.json()["id"])
    by = {it["name"]: i for it, i in zip(ITEMS, ids)}
    # a few wears so the stats aren't empty
    for combo in [["Black tee", "Dark jeans", "White sneakers"], ["Black tee", "Dark jeans", "White sneakers"],
                  ["Blue oxford shirt", "Black trousers", "Black loafers"], ["Gray crewneck sweater", "Black jeans", "Brown boots"]]:
        o = c.post("/api/outfits", json={"item_ids": [by[n] for n in combo]}).json()
        c.post("/api/wear", json={"outfit_id": o["id"]})
    print(f"seeded {len(ids)} items")
