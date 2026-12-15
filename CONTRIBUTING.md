# Contributing to FitCheck

Mostly notes to future-me. Short on purpose.

## Where things are decided

- `PLAN.md`: what the product is and isn't. Change it when the product changes, not for features.
- `ROADMAP.md`: milestones. `scripts/issues.yaml` is the task list; GitHub issues are generated from it with `scripts/github_bootstrap.py` (idempotent; re-run after editing the YAML).
- `docs/design-brief.md`: visual identity and voice. `frontend/src/tokens.css` is its implementation and the only place the theme lives.

## Running

Backend: `cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000`.
Frontend: `cd frontend && npm install && npm run dev`. Vite proxies `/api` and `/uploads` to :8000.
Demo closet: `cd backend && python seed.py`.

## Tests

`cd backend && pytest`. CI runs the same, plus `tsc -b` and `vite build` for the frontend, on every push and PR to `main`.

`tests/test_scoring.py` is the golden-case suite for the scorer. The rule: every time the app gives a verdict you disagree with on a real closet, add a row to `CASES` with the candidate, the closet state that produced it, the verdict you expected, and why. If the fix isn't obvious, mark it `xfail` with the reason and leave it; M3 turns them green. Never tune a threshold without a case that justifies it.

## Branches and commits

Work on `main` directly for small things; branch (`feat/...`, `fix/...`) for anything that touches the data model or the scorer, and open a PR so CI runs before merge. Commit messages: a one-line summary in the imperative, then a blank line and the why if it isn't obvious. One concern per commit; split large changes (tokens, components, screens) rather than one "redesign" commit.

## Data model changes

`Item`, `Outfit`, `WearLog`, `TagPrediction` and `ShoppingCheck` accumulate value over time (wear logs and tag corrections are the training data). Adding a column is fine; renaming or re-meaning one needs a migration and a note in the commit. Alembic arrives in M4; until then, SQLite files are disposable and `seed.py` regenerates a demo closet.

## Principles that aren't negotiable

No generative AI in the product path. Tagging is classical image processing now and a small supervised classifier later; the scorer is rules. Every automatic tag is confirmed by the user and the confirmation is logged (`TagPrediction`), because that log is the dataset.

Copy never scolds. See the voice section of the design brief.

Photos stay with the user. No third-party requests from the frontend (fonts are self-hosted for this reason).
