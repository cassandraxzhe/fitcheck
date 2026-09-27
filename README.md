# FitCheck

Know your closet. Buy less. A mobile-first PWA for cataloguing your wardrobe, building outfits from what you own, and checking a potential purchase against your closet before you buy it.

See `PLAN.md` for the product plan, prototype scope, and roadmap.

## Run it

Backend (FastAPI, SQLite):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export ANTHROPIC_API_KEY=sk-ant-...   # optional; enables AI auto-tagging from photos
uvicorn app.main:app --reload --port 8000
```

Frontend (React + Vite):

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api to the backend
```

Open it on your phone: Vite prints a network URL (`--host` is on); make sure your phone is on the same Wi-Fi. "Add to Home Screen" installs it as a PWA. Camera capture needs HTTPS or localhost on iOS, so for phone testing over LAN either use a tunnel (`npx localtunnel --port 5173`) or pick from the photo library.

Demo closet with placeholder swatches:

```bash
cd backend && python seed.py
```

Tests: `cd backend && pytest`.

## Layout

```
backend/app/models.py    SQLModel tables: Item, Outfit, WearLog, ShoppingCheck
backend/app/scoring.py   rule-based colour/formality/season compatibility, duplicate detection, verdicts
backend/app/tagging.py   Claude vision auto-tagging (falls back to manual when no API key)
backend/app/main.py      API routes
frontend/src/api.ts      typed client
frontend/src/screens.tsx Closet, Outfits, Check, Stats
```

## API

| Method | Path | What |
|---|---|---|
| GET/POST | `/api/items` | list / add (multipart: `tags` JSON + optional `photo`) |
| PATCH/DELETE | `/api/items/{id}` | edit / remove |
| POST | `/api/tag`, `/api/tag/text` | auto-tag a photo or description |
| GET/POST | `/api/outfits` | saved outfits |
| GET | `/api/outfits/suggest?n=5` | compatible outfits from the closet, favouring unworn pieces |
| POST | `/api/wear` | log a wear (`outfit_id` and/or `item_ids`) |
| POST | `/api/check` | shopping check → verdict, duplicates, outfits unlocked |
| GET | `/api/stats` | counts, never-worn, cost per wear, checks skipped |
