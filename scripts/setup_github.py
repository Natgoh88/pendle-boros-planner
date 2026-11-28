"""Set up the team repo on GitHub in one go. Lead only, run once.

Needs: git, the GitHub CLI (https://cli.github.com) logged in with `gh auth login`,
and Python 3.11+. Works on Windows, macOS and Linux.

1. Fill in scripts/team.json (GitHub usernames).
2. From the repo root:

       python scripts/setup_github.py all --dry-run   # see every command first
       python scripts/setup_github.py all

3. After everyone accepts their invite:

       python scripts/setup_github.py assign

4. Optional project board (needs one extra permission):

       gh auth refresh -s project
       python scripts/setup_github.py board

Every step is safe to rerun. It skips things that already exist.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEAM_FILE = ROOT / "scripts" / "team.json"
ISSUES_FILE = ROOT / "scripts" / "issues.json"
CODEOWNERS = ROOT / ".github" / "CODEOWNERS"

LABELS = {
    "research": ("1f6feb", "Research note work"),
    "build": ("8250df", "Planner app work"),
    "data": ("1a7f37", "Data, backtest and calculation sheet"),
    "docs": ("6e7781", "Docs and guides"),
    "lead": ("bf8700", "Lead tasks and gates"),
    "bug": ("d1242f", "Something broken or a wrong number"),
    "blocked": ("000000", "Waiting on someone or something"),
}

# Due at 23:59 Singapore time (15:59 UTC).
MILESTONES = {
    "M1 Spec": ("2026-12-06T15:59:00Z", "Outlines, wireframe and formulas locked"),
    "M2 Prototype": ("2026-12-13T15:59:00Z", "Prototype with worked example, data snapshot taken"),
    "M3 Complete": ("2026-12-20T15:59:00Z", "Members done"),
    "M4 Submitted": ("2026-12-30T15:59:00Z", "Lead review, fixes and submission"),
}

REQUIRED_CHECKS = ["Planner (lint, test, build)", "Analysis (loader tests)"]

DRY_RUN = False


# --- helpers -----------------------------------------------------------------


def run(cmd: list[str], *, check: bool = True, capture: bool = False, stdin: str | None = None):
    """Run a command, or just print it in dry-run mode."""
    print("  $ " + " ".join(cmd))
    if DRY_RUN:
        return subprocess.CompletedProcess(cmd, 0, stdout="", stderr="")
    result = subprocess.run(cmd, cwd=ROOT, text=True, capture_output=True, input=stdin)
    if check and result.returncode != 0:
        sys.exit(f"Command failed:\n{result.stderr or result.stdout}")
    if not capture and result.stdout.strip():
        print("    " + result.stdout.strip().replace("\n", "\n    "))
    return result


def gh_json(args: list[str]):
    """Read-only gh call that returns JSON. Runs even in dry-run so skips are accurate."""
    result = subprocess.run(["gh", *args], cwd=ROOT, text=True, capture_output=True)
    if result.returncode != 0:
        return None
    return json.loads(result.stdout or "null")


def load_team() -> dict:
    team = json.loads(TEAM_FILE.read_text(encoding="utf-8"))
    missing = [k for k, v in team["members"].items() if not v]
    if not team.get("owner") or missing:
        sys.exit(
            f"Fill in scripts/team.json first. Missing: {', '.join((['owner'] if not team.get('owner') else []) + missing)}"
        )
    return team


def slug(team: dict) -> str:
    return f"{team['owner']}/{team['repo']}"


def repo_exists(team: dict) -> bool:
    return gh_json(["repo", "view", slug(team), "--json", "name"]) is not None


# --- steps -------------------------------------------------------------------


def step_check(_team: dict | None = None) -> None:
    print("\n[check] tools and login")
    for tool in ("git", "gh"):
        if not shutil.which(tool):
            sys.exit(f"{tool} is not installed. Install it and rerun.")
    if subprocess.run(["gh", "auth", "status"], capture_output=True).returncode != 0:
        sys.exit("gh is not logged in. Run `gh auth login` and rerun.")
    email = subprocess.run(["git", "config", "user.email"], capture_output=True, text=True).stdout.strip()
    if not email:
        sys.exit('git has no identity yet. Run:\n  git config --global user.name "Your Name"\n'
                 '  git config --global user.email "you@example.com"')
    print("  ok")


def step_create(team: dict) -> None:
    print(f"\n[create] {slug(team)}")
    text = CODEOWNERS.read_text(encoding="utf-8")
    if "{{" in text:
        for key, user in team["members"].items():
            text = text.replace("{{" + key + "}}", user)
        if DRY_RUN:
            print("  would fill CODEOWNERS with usernames")
        else:
            CODEOWNERS.write_text(text, encoding="utf-8")
            print("  filled CODEOWNERS")
    if repo_exists(team):
        print("  repo already exists, skipping create")
        return
    if not (ROOT / ".git").exists():
        run(["git", "init", "-b", "main"])
    run(["git", "add", "-A"])
    has_commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True).returncode == 0
    if not has_commit or DRY_RUN:
        run(["git", "commit", "-m", "Initial repo scaffold"])
    run(
        [
            "gh", "repo", "create", slug(team), f"--{team['visibility']}",
            "--description", "NUS FinTech Society Team 2: Pendle PTs, Boros rate planner and backtest",
            "--source", ".", "--remote", "origin", "--push",
        ]
    )


def step_labels(team: dict) -> None:
    print("\n[labels]")
    for name, (color, desc) in LABELS.items():
        run(["gh", "label", "create", name, "--repo", slug(team), "--color", color,
             "--description", desc, "--force"])


def step_milestones(team: dict) -> None:
    print("\n[milestones]")
    existing = gh_json(["api", f"repos/{slug(team)}/milestones?state=all&per_page=100"]) or []
    have = {m["title"] for m in existing}
    for title, (due, desc) in MILESTONES.items():
        if title in have:
            print(f"  {title}: exists")
            continue
        run(["gh", "api", f"repos/{slug(team)}/milestones", "-f", f"title={title}",
             "-f", f"due_on={due}", "-f", f"description={desc}"])


def step_invite(team: dict) -> None:
    print("\n[invite] collaborators with write access")
    for key, user in team["members"].items():
        if user.lower() == team["owner"].lower():
            continue
        run(["gh", "api", "-X", "PUT", f"repos/{slug(team)}/collaborators/{user}",
             "-f", "permission=push"], check=False)


def step_issues(team: dict) -> None:
    print("\n[issues]")
    issues = json.loads(ISSUES_FILE.read_text(encoding="utf-8"))
    existing = gh_json(["issue", "list", "--repo", slug(team), "--state", "all",
                        "--limit", "500", "--json", "title"]) or []
    have = {i["title"] for i in existing}
    for issue in issues:
        if issue["title"] in have:
            print(f"  exists: {issue['title']}")
            continue
        cmd = ["gh", "issue", "create", "--repo", slug(team), "--title", issue["title"],
               "--body", issue["body"], "--milestone", issue["milestone"]]
        for label in issue["labels"]:
            cmd += ["--label", label]
        run(cmd)


def step_assign(team: dict) -> None:
    print("\n[assign] owners to their issues (only works once invites are accepted)")
    issues = json.loads(ISSUES_FILE.read_text(encoding="utf-8"))
    collaborators = gh_json(["api", f"repos/{slug(team)}/collaborators?per_page=100"]) or []
    accepted = {c["login"].lower() for c in collaborators}
    existing = gh_json(["issue", "list", "--repo", slug(team), "--state", "all",
                        "--limit", "500", "--json", "number,title,assignees"]) or []
    by_title = {i["title"]: i for i in existing}
    waiting = set()
    for issue in issues:
        user = team["members"][issue["owner"]]
        found = by_title.get(issue["title"])
        if not found:
            continue
        if any(a["login"].lower() == user.lower() for a in found["assignees"]):
            continue
        if user.lower() not in accepted and not DRY_RUN:
            waiting.add(user)
            continue
        run(["gh", "issue", "edit", str(found["number"]), "--repo", slug(team),
             "--add-assignee", user], check=False)
    if waiting:
        print(f"  Still waiting on invites from: {', '.join(sorted(waiting))}. Rerun `assign` later.")


def step_protect(team: dict) -> None:
    print("\n[protect] main: PR + 1 approval + green CI")
    body = {
        "required_status_checks": {"strict": False, "contexts": REQUIRED_CHECKS},
        "enforce_admins": False,
        "required_pull_request_reviews": {
            "required_approving_review_count": 1,
            "dismiss_stale_reviews": True,
        },
        "restrictions": None,
        "allow_force_pushes": False,
        "allow_deletions": False,
    }
    result = run(["gh", "api", "-X", "PUT", f"repos/{slug(team)}/branches/main/protection",
                  "--input", "-"], check=False, stdin=json.dumps(body))
    if result.returncode != 0:
        print("  Branch protection failed. Private repos need GitHub Pro (free with the "
              "GitHub Student Developer Pack) or a public repo.")


def step_pages(team: dict) -> None:
    print("\n[pages] deploy from GitHub Actions")
    if gh_json(["api", f"repos/{slug(team)}/pages"]) is not None:
        print("  already enabled")
        return
    result = run(["gh", "api", "-X", "POST", f"repos/{slug(team)}/pages", "-f", "build_type=workflow"],
                 check=False)
    if result.returncode != 0:
        print("  Pages setup failed. Private repos need GitHub Pro. Or enable it under "
              "Settings > Pages > Source: GitHub Actions.")
    else:
        # The first deploy ran before Pages existed and failed, so run it again now.
        run(["gh", "workflow", "run", "deploy.yml", "--repo", slug(team)], check=False)
        print(f"  Live link in a few minutes: https://{team['owner']}.github.io/{team['repo']}/")


def step_board(team: dict) -> None:
    print("\n[board] project board with every issue")
    title = "Pendle team board"
    projects = gh_json(["project", "list", "--owner", team["owner"], "--format", "json"]) or {}
    match = [p for p in projects.get("projects", []) if p["title"] == title]
    if match:
        number = str(match[0]["number"])
        print(f"  exists: #{number}")
    elif DRY_RUN:
        number = "<new>"
        run(["gh", "project", "create", "--owner", team["owner"], "--title", title])
    else:
        made = run(["gh", "project", "create", "--owner", team["owner"], "--title", title,
                    "--format", "json"], capture=True)
        number = str(json.loads(made.stdout)["number"])
    run(["gh", "project", "link", number, "--owner", team["owner"], "--repo", slug(team)], check=False)
    existing = gh_json(["issue", "list", "--repo", slug(team), "--state", "all",
                        "--limit", "500", "--json", "url"]) or []
    for issue in existing:
        run(["gh", "project", "item-add", number, "--owner", team["owner"], "--url", issue["url"]],
            check=False)
    print("  Last step by hand: open the board, switch to Board view, and add an 'In review' "
          "option to the Status field between 'In progress' and 'Done'.")


STEPS = {
    "check": step_check,
    "create": step_create,
    "labels": step_labels,
    "milestones": step_milestones,
    "invite": step_invite,
    "issues": step_issues,
    "assign": step_assign,
    "protect": step_protect,
    "pages": step_pages,
    "board": step_board,
}
ALL = ["check", "create", "labels", "milestones", "invite", "issues", "pages", "protect"]


def main() -> None:
    global DRY_RUN
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("step", choices=[*STEPS, "all"])
    parser.add_argument("--dry-run", action="store_true", help="print commands without running them")
    args = parser.parse_args()
    DRY_RUN = args.dry_run
    if not DRY_RUN:
        step_check()
    team = load_team()
    for name in ALL if args.step == "all" else [args.step]:
        if name == "check" and not DRY_RUN:
            continue
        if name == "check":
            print("\n[check] skipped in dry run")
            continue
        STEPS[name](team)
    print("\nDone.")


if __name__ == "__main__":
    main()
