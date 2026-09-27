"""Photo -> tags. Two backends, chosen by FITCHECK_TAGGER:

- "local" (default): classic image processing, no model at all — extracts
  dominant colours; the user fills in the rest. See localtag.py.
- "claude": Claude vision fills in every tag. Opt-in; needs ANTHROPIC_API_KEY.

The product's insights (compatibility, duplicates, verdicts) never depend on
which backend produced the tags.
"""
from __future__ import annotations

import base64
import json
import os
from typing import Any

from .models import SEASONS, Category

from . import localtag

MODEL = os.environ.get("FITCHECK_TAGGING_MODEL", "claude-sonnet-4-5")


def backend() -> str:
    b = os.environ.get("FITCHECK_TAGGER", "local").lower()
    if b == "claude" and not os.environ.get("ANTHROPIC_API_KEY"):
        return "local"
    return b if b in {"local", "claude", "none"} else "local"


def model_name() -> str:
    return MODEL if backend() == "claude" else backend()

PROMPT = f"""You are tagging a single clothing item for a wardrobe app.
Look at the photo and return ONLY a JSON object with these keys:

- "name": short human label, e.g. "Black wool crewneck sweater"
- "category": one of {[c.value for c in Category]}
- "subcategory": specific type in lowercase, e.g. "t-shirt", "jeans", "chinos", "sneakers", "midi dress", "denim jacket"
- "colors": list of 1-3 lowercase colour names, most dominant first. Use simple names: black, white, gray, navy, beige, brown, red, blue, green, olive, pink, yellow, orange, purple, burgundy, cream, tan, khaki, teal.
- "pattern": one of "solid", "stripe", "plaid", "floral", "graphic", "other"
- "material": best guess, lowercase, e.g. "cotton", "denim", "wool", "leather", "linen", "synthetic", "knit"
- "formality": integer 1-5 (1 loungewear, 2 casual, 3 smart casual, 4 business, 5 formal)
- "seasons": subset of {SEASONS} the item suits

If the image is not clothing, return {{"error": "not clothing"}}."""


def available() -> bool:
    """True when photos get any automatic tags at all."""
    return backend() != "none"


def uses_llm() -> bool:
    return backend() == "claude"


def _extract_json(text: str) -> dict[str, Any]:
    text = text.strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:]
    start, end = text.find("{"), text.rfind("}")
    return json.loads(text[start:end + 1])


def normalize(tags: dict[str, Any]) -> dict[str, Any]:
    cats = {c.value for c in Category}
    out = {
        "name": str(tags.get("name", ""))[:80],
        "category": tags.get("category") if tags.get("category") in cats else "top",
        "subcategory": str(tags.get("subcategory", "")).lower()[:40],
        "colors": [str(c).lower() for c in (tags.get("colors") or [])][:3],
        "pattern": tags.get("pattern") if tags.get("pattern") in {"solid", "stripe", "plaid", "floral", "graphic", "other"} else "solid",
        "material": str(tags.get("material", "")).lower()[:40],
        "formality": max(1, min(5, int(tags.get("formality", 2) or 2))),
        "seasons": [s for s in (tags.get("seasons") or SEASONS) if s in SEASONS] or list(SEASONS),
    }
    return out


def tag_image(image_bytes: bytes, media_type: str) -> dict[str, Any]:
    b = backend()
    if b == "none":
        return {"error": "automatic tagging is off; enter tags manually"}
    if b == "local":
        return localtag.tag_image(image_bytes)
    import anthropic  # imported lazily so the app runs without the SDK configured

    client = anthropic.Anthropic()
    msg = client.messages.create(
        model=MODEL,
        max_tokens=400,
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": media_type,
                                              "data": base64.b64encode(image_bytes).decode()}},
                {"type": "text", "text": PROMPT},
            ],
        }],
    )
    text = "".join(block.text for block in msg.content if getattr(block, "type", "") == "text")
    try:
        raw = _extract_json(text)
    except (ValueError, json.JSONDecodeError):
        return {"error": "could not parse tagging response"}
    if "error" in raw:
        return raw
    return normalize(raw)


def tag_text(description: str) -> dict[str, Any]:
    """Tag from a text description (for shopping checks without a photo). LLM-only."""
    if not uses_llm():
        return {"error": "text tagging needs the Claude backend (FITCHECK_TAGGER=claude)"}
    import anthropic

    client = anthropic.Anthropic()
    msg = client.messages.create(
        model=MODEL,
        max_tokens=400,
        messages=[{"role": "user", "content": f"Item description: {description}\n\n{PROMPT.replace('Look at the photo', 'Read the description')}"}],
    )
    text = "".join(block.text for block in msg.content if getattr(block, "type", "") == "text")
    try:
        raw = _extract_json(text)
    except (ValueError, json.JSONDecodeError):
        return {"error": "could not parse tagging response"}
    return raw if "error" in raw else normalize(raw)
