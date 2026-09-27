import os, tempfile
os.environ["FITCHECK_DB"] = "sqlite://"  # in-memory
os.environ["FITCHECK_UPLOADS"] = tempfile.mkdtemp()

from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import create_engine
import app.main as m

m.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
client = TestClient(m.app)

def add(**kw):
    import json
    base = dict(name="x", category="top", subcategory="t-shirt", colors=["black"], pattern="solid",
                material="cotton", formality=2, seasons=["spring","summer","fall","winter"])
    base.update(kw)
    r = client.post("/api/items", data={"tags": json.dumps(base)})
    assert r.status_code == 200, r.text
    return r.json()

def test_full_loop():
    with client:
        t1 = add(name="black tee")
        t2 = add(name="white tee", colors=["white"])
        t3 = add(name="black tee 2", colors=["black"])
        b1 = add(name="jeans", category="bottom", subcategory="jeans", colors=["navy"], material="denim")
        s1 = add(name="sneakers", category="shoes", subcategory="sneakers", colors=["white"])
        assert len(client.get("/api/items").json()) == 5

        sug = client.get("/api/outfits/suggest").json()
        assert sug["total_possible"] >= 3 and sug["suggestions"]

        o = client.post("/api/outfits", json={"item_ids": [t1["id"], b1["id"], s1["id"]]}).json()
        client.post("/api/wear", json={"outfit_id": o["id"]})
        items = {i["id"]: i for i in client.get("/api/items").json()}
        assert items[t1["id"]]["wear_count"] == 1 and items[t2["id"]]["wear_count"] == 0

        import json
        # candidate: yet another black tee -> should be skip (2 dupes, some unworn)
        cand = dict(name="black tee 3", category="top", subcategory="t-shirt", colors=["black"], pattern="solid",
                    material="cotton", formality=2, seasons=["spring","summer","fall","winter"])
        r = client.post("/api/check", data={"tags": json.dumps(cand)}).json()
        assert r["verdict"] == "skip", r
        assert len(r["duplicates"]) == 2

        # candidate: olive chinos -> new bottom, pairs with all tops -> buy
        cand = dict(name="olive chinos", category="bottom", subcategory="chinos", colors=["olive"], pattern="solid",
                    material="cotton", formality=3, seasons=["spring","fall"])
        r = client.post("/api/check", data={"tags": json.dumps(cand)}).json()
        assert r["verdict"] == "buy", r
        assert r["outfits_unlocked"] >= 3

        st = client.get("/api/stats").json()
        assert st["item_count"] == 5 and st["never_worn_count"] == 2 and st["checks_run"] == 2

def test_local_tagger_is_default_and_needs_no_llm():
    from io import BytesIO
    from PIL import Image
    os.environ.pop("ANTHROPIC_API_KEY", None)
    os.environ.pop("FITCHECK_TAGGER", None)
    with client:
        st = client.get("/api/tagging/status").json()
        assert st["backend"] == "local" and st["uses_llm"] is False and st["available"] is True
        # a plain olive swatch should come back as olive, with no model involved
        buf = BytesIO(); Image.new("RGB", (200, 200), (105, 110, 60)).save(buf, "JPEG")
        r = client.post("/api/tag", files={"photo": ("x.jpg", buf.getvalue(), "image/jpeg")}).json()
        assert r["colors"][0] == "olive" and r["tagger"] == "local" and r["prediction_id"]
        # text tagging is LLM-only, so it's off here
        r = client.post("/api/tag/text", json={"description": "red dress"}).json()
        assert "error" in r


def test_claude_backend_requires_key():
    os.environ.pop("ANTHROPIC_API_KEY", None)
    os.environ["FITCHECK_TAGGER"] = "claude"
    try:
        with client:
            assert client.get("/api/tagging/status").json()["backend"] == "local"  # silently falls back
    finally:
        os.environ.pop("FITCHECK_TAGGER", None)


def test_correction_logging(monkeypatch):
    """A tag prediction the user edits before saving becomes a labeled example."""
    import json
    from io import BytesIO
    from PIL import Image
    import app.tagging as tagging

    fake = {"name": "Navy tee", "category": "top", "subcategory": "t-shirt", "colors": ["navy"],
            "pattern": "solid", "material": "cotton", "formality": 2, "seasons": ["spring", "summer", "fall", "winter"]}
    monkeypatch.setattr(tagging, "tag_image", lambda data, media: dict(fake))
    monkeypatch.setattr(tagging, "tag_text", lambda desc: dict(fake))

    buf = BytesIO(); Image.new("RGB", (64, 64), (20, 30, 80)).save(buf, "JPEG")
    with client:
        r = client.post("/api/tag", files={"photo": ("x.jpg", buf.getvalue(), "image/jpeg")}).json()
        assert r["prediction_id"]
        pid = r["prediction_id"]

        # user corrects colour (navy -> black) and material, keeps the rest
        confirmed = {**fake, "colors": ["black"], "material": "jersey", "brand": None, "price": None, "notes": ""}
        item = client.post("/api/items", data={"tags": json.dumps(confirmed), "prediction_id": str(pid)}).json()
        assert item["photo_path"] and item["photo_path"].startswith("/uploads/")  # reused the tagger's photo

        ds = client.get("/api/dataset").json()
        assert ds["count"] == 1
        row = ds["rows"][0]
        assert sorted(row["changed_fields"]) == ["colors", "material"]
        assert row["predicted"]["colors"] == ["navy"] and row["confirmed"]["colors"] == ["black"]
        assert row["context"] == "item" and row["item_id"] == item["id"]
        assert ds["correction_rate_by_field"]["colors"] == 1.0

        # text-tagged shopping check with no edits -> logged as an agreement
        r2 = client.post("/api/tag/text", json={"description": "navy tee"}).json()
        client.post("/api/check", data={"tags": json.dumps({**fake, "brand": None, "price": None, "notes": ""}),
                                        "prediction_id": str(r2["prediction_id"])})
        ds = client.get("/api/dataset").json()
        assert ds["count"] == 2 and ds["rows"][1]["changed_fields"] == [] and ds["rows"][1]["context"] == "check"
