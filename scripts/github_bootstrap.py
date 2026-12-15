#!/usr/bin/env python3
"""Create FitCheck's labels, milestones, issues, and project board on GitHub from scripts/issues.yaml.

Idempotent: re-running skips anything that already exists (matched by name/title).

Usage:
    python3 scripts/github_bootstrap.py --repo cassandraxzhe/fitcheck            # do it
    python3 scripts/github_bootstrap.py --repo cassandraxzhe/fitcheck --dry-run  # print what would happen
    python3 scripts/github_bootstrap.py --repo ... --no-project                  # skip the Projects board

Needs: `gh` logged in (`gh auth login`, with `project` scope for the board: `gh auth refresh -s project`),
and PyYAML (`pip install pyyaml`).
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.exit("PyYAML is required: pip install pyyaml")

HERE = Path(__file__).resolve().parent
DRY = False


def gh(*args: str, input: str | None = None, check: bool = True) -> str:
    cmd = ["gh", *args]
    if DRY:
        if _is_read(args):
            return ""  # offline dry run: pretend nothing exists yet
        print("  $", " ".join(a if " " not in a and "\n" not in a else repr(a[:60] + ("…" if len(a) > 60 else "")) for a in cmd))
        return ""
    r = subprocess.run(cmd, input=input, text=True, capture_output=True)
    if check and r.returncode != 0:
        raise SystemExit(f"gh failed: {' '.join(cmd)}\n{r.stderr}")
    return r.stdout


def _is_read(args: tuple[str, ...]) -> bool:
    return (args[0] in {"label", "issue", "project"} and len(args) > 1 and args[1] == "list") or \
           (args[0] == "api" and "-X" not in args and "--method" not in args)


def existing_labels(repo: str) -> set[str]:
    out = gh("label", "list", "-R", repo, "--limit", "200", "--json", "name")
    return {l["name"] for l in json.loads(out or "[]")}


def existing_milestones(repo: str) -> dict[str, int]:
    out = gh("api", f"repos/{repo}/milestones?state=all&per_page=100")
    return {m["title"]: m["number"] for m in json.loads(out or "[]")}


def existing_issues(repo: str) -> set[str]:
    out = gh("issue", "list", "-R", repo, "--state", "all", "--limit", "500", "--json", "title")
    return {i["title"] for i in json.loads(out or "[]")}


def main() -> None:
    global DRY
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", required=True, help="owner/name")
    ap.add_argument("--file", default=str(HERE / "issues.yaml"))
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--no-project", action="store_true")
    ap.add_argument("--project-title", default="FitCheck roadmap")
    a = ap.parse_args()
    DRY = a.dry_run
    if not DRY and shutil.which("gh") is None:
        sys.exit("The GitHub CLI (gh) is not installed. macOS: brew install gh, then gh auth login "
                 "(and gh auth refresh -s project for the board). See https://cli.github.com")
    spec = yaml.safe_load(Path(a.file).read_text())
    owner = a.repo.split("/")[0]

    # ---- labels
    have = existing_labels(a.repo)
    print(f"Labels ({len(spec['labels'])}):")
    for l in spec["labels"]:
        if l["name"] in have:
            print(f"  = {l['name']}")
            continue
        gh("label", "create", l["name"], "-R", a.repo, "--color", l["color"], "--description", l.get("description", ""))
        print(f"  + {l['name']}")

    # ---- milestones
    ms = existing_milestones(a.repo)
    print(f"Milestones ({len(spec['milestones'])}):")
    for m in spec["milestones"]:
        if m["title"] in ms:
            print(f"  = {m['title']}")
            continue
        fields = ["-f", f"title={m['title']}", "-f", f"description={m.get('description', '')}"]
        if m.get("due"):
            fields += ["-f", f"due_on={m['due']}T23:59:59Z"]
        out = gh("api", "-X", "POST", f"repos/{a.repo}/milestones", *fields)
        ms[m["title"]] = json.loads(out)["number"] if out else -1
        print(f"  + {m['title']}")

    # ---- issues
    have_issues = existing_issues(a.repo)
    created: list[str] = []
    print(f"Issues ({len(spec['issues'])}):")
    for i in spec["issues"]:
        if i["title"] in have_issues:
            print(f"  = {i['title']}")
            continue
        body = i.get("body", "").rstrip()
        if i.get("size"):
            body += f"\n\n**Size:** {i['size']}"
        args = ["issue", "create", "-R", a.repo, "--title", i["title"], "--body", body,
                "--milestone", i["milestone"]]
        for lab in i.get("labels", []):
            args += ["--label", lab]
        url = gh(*args).strip()
        created.append(url)
        if i.get("done") and url:
            gh("issue", "close", url, "-R", a.repo, "-c", "Done before the tracker existed; closed for history.")
        print(f"  {'✓' if i.get('done') else '+'} {i['title']}" + (f"  -> {url}" if url else ""))

    # ---- project board
    if a.no_project:
        return
    print("Project board:")
    out = gh("project", "list", "--owner", owner, "--format", "json", check=False)
    projects = json.loads(out)["projects"] if out else []
    match = next((p for p in projects if p["title"] == a.project_title), None)
    if match:
        number = match["number"]
        print(f"  = {a.project_title} (#{number})")
    else:
        out = gh("project", "create", "--owner", owner, "--title", a.project_title, "--format", "json")
        number = json.loads(out)["number"] if out else 0
        print(f"  + {a.project_title} (#{number})")
    # add every open issue in the repo (idempotent on GitHub's side: duplicates are ignored)
    out = gh("issue", "list", "-R", a.repo, "--state", "open", "--limit", "500", "--json", "url")
    for issue in json.loads(out or "[]"):
        gh("project", "item-add", str(number), "--owner", owner, "--url", issue["url"], check=False)
    print(f"  added {len(json.loads(out or '[]'))} issues to the board")
    print("\nNext: open the project, add a 'Size' single-select field and a table view grouped by Milestone.")


if __name__ == "__main__":
    main()
