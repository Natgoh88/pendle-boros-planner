# Setup scripts (lead only)

`setup_github.py` creates the repo on GitHub and sets it up in one go: labels, milestones with due dates, collaborator invites, every task from the team plan as an issue, GitHub Pages and branch protection on `main`.

1. Install git, Python 3.11+ and the GitHub CLI, then run `gh auth login`.
2. Fill in `team.json`. `owner` is your GitHub username, or the club's organisation if it has one. `members` are everyone's GitHub usernames.
3. From the repo root, preview, then run:
   ```bash
   python scripts/setup_github.py all --dry-run
   python scripts/setup_github.py all
   ```
4. Once everyone has accepted their invite: `python scripts/setup_github.py assign`
5. Optional board: `gh auth refresh -s project` then `python scripts/setup_github.py board`

Keep the repo **public** unless you have GitHub Pro. Free private repos can't use branch protection or GitHub Pages. Students get Pro free through the GitHub Student Developer Pack.

`issues.json` holds the 62 issues. Edit titles or owners there before running if the plan changes.
