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

def test_tagging_without_key():
    os.environ.pop("ANTHROPIC_API_KEY", None)
    with client:
        assert client.get("/api/tagging/status").json()["available"] is False
        r = client.post("/api/tag/text", json={"description": "red dress"}).json()
        assert "error" in r
