# Pendle and Boros: what do you actually lock in?

NUS FinTech Society, Team 2, Project 2 (Pendle). Due 31 December 2026.

This repo holds two things that share the same numbers:

1. **A research note** with two parts. Part A covers what a Pendle principal token (PT) buyer actually locks in. Part B covers what it means to fix a funding rate on Boros, and what sits outside that rate. The quantitative exhibit is our own backtest on Boros's published history.
2. **A Boros rate planner.** A simple web app for someone who has never used Boros. You change the inputs, compare scenarios and follow one worked example. It shows its formulas and limits on the page.

Live planner: https://natgoh88.github.io/pendle-boros-planner/ (redeploys on every merge to `main`)

> Simulated funds only. Nothing here is financial advice. All market data is dated to the snapshot taken on 13 Dec 2026.

## Team

| Name | Role | Owns |
| --- | --- | --- |
| Nathaniel Goh | Team lead | Repo, reviews, integration, final edit and submission |
| Minzhe Lim | Research, Part A | PT mechanics, mechanics diagram, PT vs Boros table, source ledger |
| Renee | Research, Part B | Boros rate exposure, counter-thesis, backtest write-up, worked example story |
| Kabir Basu | Developer, engine | Calculation engine, margin and liquidation, tests |
| Alger Yu | Developer, interface | Planner UI, scenario table, chart, deployment, usage guide |
| Tasty Salmon | Developer, data and checking | Backtest, data snapshot, saved scenarios, calculation sheet |

## Key dates

| Date | Milestone |
| --- | --- |
| Tue 1 Dec | Kickoff by message (no call): reply with your details |
| Thu 3 Dec | Everyone's first PR merged |
| Sun 6 Dec | M1 Spec: outlines, wireframe and formulas locked |
| Wed 9 Dec | Research section skeletons reviewed |
| Sun 13 Dec | M2 Prototype, plus the data snapshot |
| Thu 17 Dec | Feature freeze: only fixes and writing after this |
| **Sun 20 Dec** | **M3 Complete: members done** |
| Wed 30 Dec | M4 Submitted |

The full plan lives in our team plan doc. `CONTRIBUTING.md` covers how we work in this repo. Using Claude? Start with `docs/claude-starters.md`.

## Repo layout

```
research/        the note, outline, source ledger, diagram, exhibit
analysis/        backtest on Boros historical data (Python)
planner/         the web app (Vite + React)
  src/engine/    the maths: pure functions, fully tested
docs/            spec, wireframe, worked example, calculation sheet, usage guide, limitations
presentation/    one notes file per person for the January presentation
scripts/         one-off setup script for GitHub (lead only)
CLAUDE.md        context for Claude Code sessions (every member)
.claude/skills/  /review-pr and /team-status for the lead
```

## Running the planner

You need Node 22 LTS.

```bash
cd planner
npm ci
npm run dev      # local site at http://localhost:5173
npm test         # engine tests
npm run lint     # ESLint + Prettier check
```

## Running the backtest

You need Python 3.11 or newer.

```bash
cd analysis
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python download.py        # fetches the Boros exports into analysis/data/raw (not committed)
jupyter lab backtest.ipynb
```

## Sources

The source of truth for every number is `research/source_ledger.csv`. The main references are the [Boros docs](https://docs.pendle.finance/boros-docs/Introduction), the [Pendle docs](https://docs.pendle.finance/pendle-v2/ProtocolMechanics/Glossary) and [Boros historical data](https://docs.pendle.finance/boros-dev/Backend/historical-data).

## Conflicts

Listed in `research/note.md` before submission.
