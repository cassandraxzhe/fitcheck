# FitCheck Roadmap

Last revised 2026-12-15. Tracked on GitHub: milestones below are GitHub milestones, each task is an issue, and the project board groups them by status. `scripts/github_bootstrap.py` creates all of it from `scripts/issues.yaml`.

## Where we are

The prototype works end to end: closet with no-model colour tagging, slot-based outfit builder with suggestions, shopping check with skip/maybe/buy verdicts, wear logging, stats, correction logging for future training data, 17 tests. As of 15 Dec 2026 it is on GitHub with green CI, the issue tracker is populated, and the "Oat & ink" redesign (check-first home, onboarding, desktop layout, design tokens) is merged. It has never been used on a real closet and is not deployed.

## Principles that shape the order

The shopping check is the product; everything else exists to make it trustworthy. Nothing ships until it has been tested on a real wardrobe. No generative AI in the product path; classical CV and small supervised models only. Keep the data model stable early, because wear logs and tag corrections accumulate value over time and a migration later costs more than getting it right now.

## Milestones

### M0 — Foundation (Dec 2026)

Get the project into a state where work can be tracked and shipped. Push the repo, confirm CI runs, adopt the issue tracker, add a `CONTRIBUTING.md`-style note so future-you knows the conventions. Exit: green CI on `main`, all roadmap issues filed.

### M1 — Redesign (Dec 2026 – Jan 2027)

New visual identity and information architecture, chosen from mockups. Check-first home, first-run onboarding that gets someone to a useful closet in under ten minutes, a desktop layout that isn't just a stretched phone, and a real design-token system so the theme is changeable in one place. Exit: all four flows re-implemented in the new design, screenshot comparison in the PR, Lighthouse accessibility ≥ 95.

### M2 — Real closet (Jan 2027)

Catalogue Cassandra's actual wardrobe, then at least two friends'. Fix whatever makes that painful: tagging speed, bulk entry, photo quality, background clutter in colour extraction. Add the golden cases that real verdicts generate. Exit: three real closets with ≥ 80% of items photographed, ≥ 20 real shopping checks logged, and a written note on which verdicts were wrong and why.

### M3 — Trustworthy verdicts (Feb 2027)

Use M2's evidence to tune the scorer: warmth/purpose axis (the ski-jacket problem), silhouette attributes, closet-relative baselines, and better copy for *why* a verdict was reached. Add the per-item wears and cost-per-wear view as a first-class screen. Exit: golden-case suite ≥ 40 cases from real checks, and Cassandra agrees with ≥ 85% of verdicts on a held-out set.

### M4 — Deployed and installable (Feb – Mar 2027)

Hosted backend with per-user auth (passkeys or magic link), object storage for photos, HTTPS so camera capture works on iOS, PWA install prompt, basic privacy policy. Exit: a friend can install it from a URL without help.

### M5 — Our own classifier (Mar – May 2027)

Fix the visual-attribute taxonomy, export the correction dataset, bootstrap from a permissively licensed fashion dataset, train a compact encoder + per-attribute heads, evaluate against our own confirmed labels, export to ONNX/Core ML, run in-browser via ONNX Runtime Web. Exit: category and colour accuracy on our held-out labels at least as good as the local tagger plus manual entry, with inference on-device.

### Later (unscheduled)

Weather-aware suggestions (derived from a warmth tag, not a trained target). Automatic outfit logging from mirror photos. Style analytics over the wear log. Mending and repair guidance. Size and measurement profile. Marketplace for unworn items. Each is parked as a single placeholder issue so ideas aren't lost.

## What we are not doing

Native iOS/Android apps, social features, retailer integrations or affiliate links, LLM-generated anything in the product, accounts before M4, analytics/tracking beyond what the app itself needs.
