# CLAUDE.md

Context for Claude Code sessions in this repo. Read this first.

## What this is

NUS FinTech Society, Team 2, Project 2 (Pendle). Due 31 Dec 2026, we submit 30 Dec.
I'm Nathaniel Goh, the team lead. I don't own a build or research piece. My job is reviews, integration, unblocking people, the final edit and submission.

Two deliverables that share the same numbers:

1. **Research note** (`research/note.md`). Part A: what a Pendle PT buyer actually locks in. Part B: what fixing a funding rate on Boros means and what sits outside that rate. The quantitative exhibit is our own backtest on Boros history (`analysis/`).
2. **Boros rate planner** (`planner/`). A Vite + React web app for someone new to Boros: inputs, scenarios, one worked example, formulas and limits visible on the page.

Full plan, ownership and the definition of done: `docs/team-plan.md`. Formulas: `docs/spec.md`.

## Team and ownership

| Person | Owns |
| --- | --- |
| Minzhe Lim | Note Part A, mechanics diagram, PT column of the comparison table, source ledger |
| Renee | Note Part B, limitations list, worked example story, backtest write-up, counter-thesis |
| Kabir Basu | `planner/src/engine/` (the maths) and its tests |
| Alger Yu | `planner/src/components/`, deployment, usage guide |
| Tasty Salmon | `analysis/`, calculation sheet, data snapshot, `planner/src/scenarios/` |

Members are learning by building their parts. If I ask you to write something a member owns, do it, but say whose area it is so I can decide whether to hand it back as a review or a suggestion instead.

## Key dates

Spec gate Sun 6 Dec (formulas lock) · skeleton check Wed 9 Dec · prototype and data snapshot Sun 13 Dec · feature freeze Thu 17 Dec · **members done Sun 20 Dec** · my review window 21 to 29 Dec · submit Wed 30 Dec.

## Commands

```bash
# Planner (Node 22)
cd planner && npm ci
npm run dev        # http://localhost:5173
npm test           # Vitest
npm run lint       # ESLint + Prettier check
npm run format     # Prettier write
npm run build

# Analysis (Python 3.11+)
cd analysis && pip install -r requirements.txt
python -m pytest -q
python download.py --check

# GitHub (lead)
gh pr list
gh pr checkout <n>
gh issue list --milestone "M2 Prototype"
```

Before saying any change is done, run lint, test and build for the planner, and pytest for analysis. CI runs the same checks and blocks merges on failure.

## Rules that matter

**Numbers**
- `docs/spec.md` is the source of truth for every formula. After Sun 6 Dec, don't change a formula unless I say so explicitly.
- Rates are decimals in code (`0.06`), shown as percentages to 2 dp. Collateral to 5 dp. Year = 365 days = 8,760 hours. Timestamps are UTC.
- Maintenance margin moves with the mark rate (see spec). Never use a fixed-MM shortcut for liquidation. That mistake was in an early draft and gave a wrong answer.
- Engine functions are pure: no network, no clock, no globals.
- Expected values in tests and scenario JSON come from Tasty's calculation sheet or the spec's worked example, never from running the engine. Otherwise the test checks nothing.
- Never invent a number, source, date or market value. If something isn't known, leave a clear TODO and tell me.
- Every market figure in the note and the app comes from the 13 Dec snapshot and says when it was pulled.
- Simulated funds only. Nothing should read as a recommendation to trade.

**Research writing**
- Every number points to a ledger id like `[S3]`, a calc sheet row or a notebook cell. Add new sources to `research/source_ledger.csv`.
- Say when a claim comes from Pendle or Boros themselves rather than an independent source.
- The note needs exactly one original diagram, one quantitative exhibit (the backtest) and one finding that challenges the marketing.

**Writing style (anything I'll send or submit)**
- No em dashes. Use commas, full stops or "to".
- Sound like a real student wrote it: plain English, short sentences, specific numbers. No hype words, no "delve", no "it's important to note", no tidy three-item flourishes.
- Messages to the team are short and direct.

**Git**
- Branch per issue: `name/short-task`. Small PRs with `Closes #n`. Never push to `main` directly.
- Never commit `analysis/data/raw/`, secrets or `.env` files.
- Don't edit `scripts/issues.json` or rerun `scripts/setup_github.py` unless I ask.

## Known open items

- The exact download URL pattern for historical-data.boros.finance isn't confirmed. `analysis/download.py` supports manual folder download until Tasty confirms it.
- The club hasn't confirmed its report headings. `research/note.md` uses placeholders.
- Margin factors, floors and fee rates in the spec are the docs' examples or made up until the 13 Dec snapshot.
- Engine functions are stubs on purpose. Kabir implements them in week 2.

## Useful skills in this repo

- `/review-pr <number>`: review a team PR against the spec and the definition of done, and draft my review comment.
- `/team-status`: where every milestone stands, who's behind, and a draft message for the group chat.
