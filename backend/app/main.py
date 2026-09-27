from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
import uuid
from collections import defaultdict
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps
from sqlmodel import Session, SQLModel, create_engine, select

from . import scoring, tagging
from .models import (Item, ItemCreate, ItemRead, Outfit, OutfitCreate, ShoppingCheck, TagPrediction,
                     WearCreate, WearLog)

ROOT = Path(__file__).resolve().parent.parent
UPLOADS = Path(os.environ.get("FITCHECK_UPLOADS", ROOT / "uploads"))
UPLOADS.mkdir(parents=True, exist_ok=True)
DB_URL = os.environ.get("FITCHECK_DB", f"sqlite:///{ROOT / 'fitcheck.db'}")

engine = create_engine(DB_URL, connect_args={"check_same_thread": False})

@asynccontextmanager
async def lifespan(_: FastAPI):
    SQLModel.metadata.create_all(engine)
    yield


app = FastAPI(title="FitCheck API", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")



def get_session():
    with Session(engine) as session:
        yield session


# --- helpers ---------------------------------------------------------------------

def save_photo(upload: UploadFile) -> str:
    """Resize to a phone-friendly size and store as JPEG. Returns relative path."""
    img = Image.open(upload.file)
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((1024, 1024))
    name = f"{uuid.uuid4().hex}.jpg"
    img.save(UPLOADS / name, "JPEG", quality=85)
    return f"/uploads/{name}"


def save_photo_bytes(data: bytes) -> str:
    from io import BytesIO
    img = ImageOps.exif_transpose(Image.open(BytesIO(data))).convert("RGB")
    img.thumbnail((1024, 1024))
    name = f"{uuid.uuid4().hex}.jpg"
    img.save(UPLOADS / name, "JPEG", quality=85)
    return f"/uploads/{name}"


TAG_FIELDS = ["name", "category", "subcategory", "colors", "pattern", "material", "formality", "seasons"]


def confirm_prediction(session: Session, prediction_id: Optional[int], confirmed: ItemCreate,
                       context: str, item_id: Optional[int] = None) -> None:
    """Record what the user kept after seeing the model's tags. Each changed
    field is a correction; the whole row is a training example either way."""
    if prediction_id is None:
        return
    pred = session.get(TagPrediction, prediction_id)
    if pred is None:
        return
    conf = confirmed.model_dump(mode="json")
    pred.confirmed = {k: conf.get(k) for k in TAG_FIELDS}
    pred.changed_fields = [k for k in TAG_FIELDS if pred.predicted.get(k) != pred.confirmed.get(k)]
    pred.context = context
    pred.item_id = item_id
    pred.confirmed_at = datetime.now(timezone.utc)
    session.add(pred)


def wear_stats(session: Session) -> tuple[dict[int, int], dict[int, date]]:
    counts: dict[int, int] = defaultdict(int)
    last: dict[int, date] = {}
    for log in session.exec(select(WearLog)):
        for iid in log.item_ids:
            counts[iid] += 1
            if iid not in last or log.worn_on > last[iid]:
                last[iid] = log.worn_on
    return counts, last


def to_read(item: Item, counts: dict[int, int], last: dict[int, date]) -> ItemRead:
    data = item.model_dump()
    data["wear_count"] = counts.get(item.id, 0)
    data["last_worn"] = last.get(item.id)
    return ItemRead(**data)


def parse_item_form(tags_json: str) -> ItemCreate:
    try:
        return ItemCreate(**json.loads(tags_json))
    except (ValueError, TypeError) as e:
        raise HTTPException(400, f"invalid item tags: {e}")


# --- items -------------------------------------------------------------------------

@app.get("/api/items", response_model=list[ItemRead])
def list_items(include_archived: bool = False, session: Session = Depends(get_session)):
    q = select(Item)
    if not include_archived:
        q = q.where(Item.archived == False)  # noqa: E712
    counts, last = wear_stats(session)
    return [to_read(i, counts, last) for i in session.exec(q.order_by(Item.created_at.desc()))]


@app.post("/api/items", response_model=ItemRead)
def create_item(tags: str = Form(...), photo: Optional[UploadFile] = File(None),
                prediction_id: Optional[int] = Form(None), session: Session = Depends(get_session)):
    data = parse_item_form(tags)
    item = Item(**data.model_dump())
    pred = session.get(TagPrediction, prediction_id) if prediction_id else None
    if photo is not None:
        item.photo_path = save_photo(photo)
    elif pred is not None and pred.photo_path:
        item.photo_path = pred.photo_path  # reuse the photo the tagger already stored
    session.add(item)
    session.commit()
    session.refresh(item)
    confirm_prediction(session, prediction_id, data, "item", item.id)
    session.commit()
    session.refresh(item)
    return to_read(item, {}, {})


@app.patch("/api/items/{item_id}", response_model=ItemRead)
def update_item(item_id: int, patch: dict, session: Session = Depends(get_session)):
    item = session.get(Item, item_id)
    if not item:
        raise HTTPException(404)
    allowed = set(ItemCreate.model_fields) | {"archived"}
    for k, v in patch.items():
        if k in allowed:
            setattr(item, k, v)
    session.add(item)
    session.commit()
    session.refresh(item)
    counts, last = wear_stats(session)
    return to_read(item, counts, last)


@app.delete("/api/items/{item_id}")
def delete_item(item_id: int, session: Session = Depends(get_session)):
    item = session.get(Item, item_id)
    if not item:
        raise HTTPException(404)
    session.delete(item)
    session.commit()
    return {"ok": True}


# --- tagging ------------------------------------------------------------------------

@app.get("/api/tagging/status")
def tagging_status():
    return {"available": tagging.available(), "backend": tagging.backend(),
            "uses_llm": tagging.uses_llm(), "text": tagging.uses_llm(), "model": tagging.model_name()}


@app.post("/api/tag")
async def tag_photo(photo: UploadFile = File(...), session: Session = Depends(get_session)):
    data = await photo.read()
    media = photo.content_type or "image/jpeg"
    if media not in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
        # normalise anything else (HEIC etc.) through Pillow
        from io import BytesIO
        img = ImageOps.exif_transpose(Image.open(BytesIO(data))).convert("RGB")
        buf = BytesIO()
        img.thumbnail((1024, 1024))
        img.save(buf, "JPEG", quality=85)
        data, media = buf.getvalue(), "image/jpeg"
    result = tagging.tag_image(data, media)
    if "error" in result:
        return result
    # keep the photo + prediction so the user's confirmation becomes a training example
    pred = TagPrediction(photo_path=save_photo_bytes(data), model=tagging.model_name(), predicted=result)
    session.add(pred)
    session.commit()
    session.refresh(pred)
    return {**result, "prediction_id": pred.id}


@app.post("/api/tag/text")
def tag_description(body: dict, session: Session = Depends(get_session)):
    desc = (body.get("description") or "").strip()
    if not desc:
        raise HTTPException(400, "description required")
    result = tagging.tag_text(desc)
    if "error" in result:
        return result
    pred = TagPrediction(input_text=desc, model=tagging.model_name(), predicted=result)
    session.add(pred)
    session.commit()
    session.refresh(pred)
    return {**result, "prediction_id": pred.id}


@app.get("/api/dataset")
def export_dataset(only_confirmed: bool = True, session: Session = Depends(get_session)):
    """JSONL-ready rows of (photo, predicted, confirmed) for training/eval."""
    q = select(TagPrediction)
    if only_confirmed:
        q = q.where(TagPrediction.confirmed != None)  # noqa: E711
    rows = [
        {"id": p.id, "photo_path": p.photo_path, "input_text": p.input_text, "model": p.model,
         "predicted": p.predicted, "confirmed": p.confirmed, "changed_fields": p.changed_fields,
         "context": p.context, "item_id": p.item_id, "created_at": p.created_at.isoformat()}
        for p in session.exec(q)
    ]
    n = len(rows)
    field_err = defaultdict(int)
    for r in rows:
        for f in r["changed_fields"]:
            field_err[f] += 1
    return {"count": n, "correction_rate_by_field": {f: round(c / n, 3) for f, c in field_err.items()} if n else {},
            "rows": rows}


# --- outfits + wear -----------------------------------------------------------------

@app.get("/api/outfits", response_model=list[Outfit])
def list_outfits(session: Session = Depends(get_session)):
    return list(session.exec(select(Outfit).order_by(Outfit.created_at.desc())))


@app.post("/api/outfits", response_model=Outfit)
def create_outfit(body: OutfitCreate, session: Session = Depends(get_session)):
    if len(body.item_ids) < 2:
        raise HTTPException(400, "an outfit needs at least two items")
    outfit = Outfit(**body.model_dump())
    session.add(outfit)
    session.commit()
    session.refresh(outfit)
    return outfit


@app.delete("/api/outfits/{outfit_id}")
def delete_outfit(outfit_id: int, session: Session = Depends(get_session)):
    o = session.get(Outfit, outfit_id)
    if not o:
        raise HTTPException(404)
    session.delete(o)
    session.commit()
    return {"ok": True}


@app.get("/api/outfits/suggest")
def suggest_outfits(n: int = 5, prefer_unworn: bool = True, session: Session = Depends(get_session)):
    items = list(session.exec(select(Item).where(Item.archived == False)))  # noqa: E712
    counts, _ = wear_stats(session)
    ranked = scoring.enumerate_outfits(items, limit=2000)
    if prefer_unworn and ranked:
        max_wear = max(counts.values(), default=0) or 1
        rescored = []
        for s, combo in ranked:
            neglect = sum(1 - counts.get(i.id, 0) / max_wear for i in combo) / len(combo)
            rescored.append((0.8 * s + 0.2 * neglect, s, combo))
        rescored.sort(key=lambda r: -r[0])
        ranked = [(s, combo) for _, s, combo in rescored]
    # diversify: avoid returning near-identical combos
    seen: set[frozenset[int]] = set()
    out = []
    for s, combo in ranked:
        key = frozenset(i.id for i in combo)
        if key in seen:
            continue
        seen.add(key)
        out.append({"score": round(s, 2), "item_ids": [i.id for i in combo]})
        if len(out) >= n:
            break
    return {"suggestions": out, "total_possible": len(ranked)}


@app.post("/api/wear", response_model=WearLog)
def log_wear(body: WearCreate, session: Session = Depends(get_session)):
    item_ids = list(body.item_ids)
    if body.outfit_id is not None:
        o = session.get(Outfit, body.outfit_id)
        if not o:
            raise HTTPException(404, "outfit not found")
        item_ids = sorted(set(item_ids) | set(o.item_ids))
    if not item_ids:
        raise HTTPException(400, "nothing to log")
    log = WearLog(outfit_id=body.outfit_id, item_ids=item_ids, worn_on=body.worn_on or date.today())
    session.add(log)
    session.commit()
    session.refresh(log)
    return log


@app.get("/api/wear", response_model=list[WearLog])
def list_wear(session: Session = Depends(get_session)):
    return list(session.exec(select(WearLog).order_by(WearLog.worn_on.desc())))


# --- shopping check --------------------------------------------------------------------

@app.post("/api/check")
def shopping_check(tags: str = Form(...), photo: Optional[UploadFile] = File(None),
                   prediction_id: Optional[int] = Form(None), session: Session = Depends(get_session)):
    candidate = parse_item_form(tags)
    confirm_prediction(session, prediction_id, candidate, "check")
    closet = list(session.exec(select(Item)))
    counts, last = wear_stats(session)
    result = scoring.shopping_verdict(candidate, closet, counts)
    by_id = {i.id: to_read(i, counts, last).model_dump(mode="json") for i in closet}
    result["duplicates"] = [{**d, "item": by_id[d["item_id"]]} for d in result["duplicates"]]
    result["closest"] = [{**d, "item": by_id[d["item_id"]]} for d in result["closest"]]
    check = ShoppingCheck(candidate=candidate.model_dump(mode="json"), result=result)
    pred = session.get(TagPrediction, prediction_id) if prediction_id else None
    if photo is not None:
        check.photo_path = save_photo(photo)
    elif pred is not None:
        check.photo_path = pred.photo_path
    session.add(check)
    session.commit()
    session.refresh(check)
    return {"id": check.id, "candidate": check.candidate, **result}


@app.get("/api/checks")
def list_checks(session: Session = Depends(get_session)):
    return list(session.exec(select(ShoppingCheck).order_by(ShoppingCheck.created_at.desc())))


# --- stats -------------------------------------------------------------------------------

@app.get("/api/stats")
def stats(session: Session = Depends(get_session)):
    items = list(session.exec(select(Item).where(Item.archived == False)))  # noqa: E712
    counts, _ = wear_stats(session)
    checks = list(session.exec(select(ShoppingCheck)))
    never_worn = [i.id for i in items if counts.get(i.id, 0) == 0]
    cpw = []
    for i in items:
        if i.price and counts.get(i.id, 0):
            cpw.append({"item_id": i.id, "name": i.name, "cost_per_wear": round(i.price / counts[i.id], 2)})
    cpw.sort(key=lambda r: -r["cost_per_wear"])
    return {
        "item_count": len(items),
        "never_worn_count": len(never_worn),
        "never_worn_ids": never_worn,
        "possible_outfits": len(scoring.enumerate_outfits(items, limit=5000)),
        "checks_run": len(checks),
        "checks_skipped": sum(1 for c in checks if c.result.get("verdict") == "skip"),
        "worst_cost_per_wear": cpw[:5],
    }
