# FitCheck

Know your closet. Buy less. A mobile-first PWA for cataloguing your wardrobe, building outfits from what you own, and checking a potential purchase against your closet before you buy it.

See `PLAN.md` for the product plan and prototype scope, `ROADMAP.md` for milestones. Work is tracked as GitHub issues + a project board; `scripts/issues.yaml` is the source and `scripts/github_bootstrap.py` creates everything (`--dry-run` to preview).

## Run it

Backend (FastAPI, SQLite):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Photo tagging defaults to `FITCHECK_TAGGER=local`: dominant colours are extracted with plain image processing (no model), and you fill in the rest. The LLM backend is opt-in: `FITCHECK_TAGGER=claude` plus `ANTHROPIC_API_KEY`. `FITCHECK_TAGGER=none` turns automatic tagging off entirely.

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

Tests: `cd backend && pytest`. `tests/test_scoring.py` holds golden verdict cases — add one whenever the app gets a verdict wrong. CI runs both suites on every push.

## Layout

```
backend/app/models.py    SQLModel tables: Item, Outfit, WearLog, ShoppingCheck
backend/app/scoring.py   rule-based colour/formality/season compatibility, duplicate detection, verdicts
backend/app/localtag.py  no-model colour extraction (default tagger)
backend/app/tagging.py   tagger switch; optional Claude vision backend
backend/app/main.py      API routes
frontend/src/tokens.css  design tokens (the only place the theme lives; see docs/design-brief.md)
frontend/src/api.ts      typed client
frontend/src/Home.tsx    check-first home + verdict sheet
frontend/src/screens.tsx Closet, Outfits, You
frontend/src/Onboarding.tsx first-run flow
```

## API

| Method | Path | What |
|---|---|---|
| GET/POST | `/api/items` | list / add (multipart: `tags` JSON + optional `photo`) |
| PATCH/DELETE | `/api/items/{id}` | edit / remove |
| POST | `/api/tag`, `/api/tag/text` | auto-tag a photo (or description, LLM backend only); returns a `prediction_id` |
| GET | `/api/dataset` | every (photo, predicted, confirmed) triple with per-field correction rates — the training/eval set |
| GET/POST | `/api/outfits` | saved outfits |
| GET | `/api/outfits/suggest?n=5` | compatible outfits from the closet, favouring unworn pieces |
| POST | `/api/wear` | log a wear (`outfit_id` and/or `item_ids`) |
| POST | `/api/check` | shopping check → verdict, duplicates, outfits unlocked |
| GET | `/api/stats` | counts, never-worn, cost per wear, checks skipped |
