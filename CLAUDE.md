# CLAUDE.md

Context for Claude Code sessions in this repo. Every team member's Claude reads this, so it is written for whoever is using it.

## First: who are you working with?

Six people share this repo. Before doing any work, find out which one you're helping. Ask if they haven't said. Then stick to their area (table below).

- **A member (Minzhe, Renee, Kabir, Alger or Chengye):** they're learning by building their part, and their work is graded as theirs. Explain, suggest, review and help debug. Let them write the main work themselves, the research writing, the engine maths, the UI and the backtest. If they ask you to write a whole piece, give them a draft or outline they can rework, say that's what you're doing, and point to what they should check. Don't edit files another member owns. If their task needs someone else's piece, tell them who to ask.
- **Nathaniel (team lead):** he doesn't own a build or research piece. He does reviews, integration, unblocking, the final edit and submission. If he asks you to write something a member owns, do it, but say whose area it is so he can decide whether to hand it back. `/review-pr` and `/team-status` are for him.

Personal starter prompts for each role are in `docs/claude-starters.md`.

## What this is

NUS FinTech Society, Team 2, Project 2 (Pendle). Club deadline 31 Dec 2026. We submit 30 Dec.

Two deliverables that share the same numbers:

1. **Research note** (`research/note.md`). Part A: what a Pendle PT buyer actually locks in. Part B: what fixing a funding rate on Boros means and what sits outside that rate. The quantitative exhibit is our own backtest on Boros history (`analysis/`).
2. **Boros rate planner** (`planner/`). A Vite + React web app for someone new to Boros: inputs, scenarios, one worked example, formulas and limits visible on the page.

Full plan, ownership and the definition of done: `docs/team-plan.md`. Formulas: `docs/spec.md`.

## Team and ownership

| Person | Role | Owns | Review partner |
| --- | --- | --- | --- |
| Nathaniel Goh | Lead | Repo, reviews, integration, final edit | Alger |
| Minzhe Lim | Research, Part A | Note Part A, mechanics diagram, PT column of the comparison table, source ledger | Renee |
| Renee | Research, Part B | Note Part B, limitations list, worked example story, backtest write-up, counter-thesis | Minzhe |
| Kabir Basu | Developer, engine | `planner/src/engine/` (the maths) and its tests | Chengye |
| Alger Yu | Developer, interface | `planner/src/components/`, deployment, usage guide | Nathaniel |
| Chengye | Developer, data | `analysis/`, calculation sheet, data snapshot, `planner/src/scenarios/` | Kabir |

Each member's tasks are GitHub issues assigned to them: `gh issue list --assignee @me`.

## Decided (don't reopen)

- **No calls.** Everything happens in the group chat and on GitHub. Check-ins on 9 and 17 Dec are written.
- **Hedger persona: Alex.** Long 10 ETH spot, short 10 ETH of the ETHUSDT perp on Binance, collecting funding. Worried funding will fall, so shorts YU on Boros. The note, the planner and the backtest all use Alex.
- **Boros example market:** YU-ETHUSDT-Binance, the maturity closest to 60 days out on 13 Dec. Fallback: the ETH market with the most open interest.
- **PT example market rule:** the ETH staking or restaking PT on Ethereum with the largest TVL that matures after 31 Dec 2026. Minzhe records which one.
- **Tech stack:** Vite + React in JavaScript, Node 22, Recharts, Vitest, ESLint + Prettier, GitHub Pages. Python 3.11+ with pandas for the backtest.

## Key dates

First PR Thu 3 Dec · spec gate Sun 6 Dec (formulas lock) · skeleton check Wed 9 Dec · prototype and data snapshot Sun 13 Dec · feature freeze Thu 17 Dec · **members done Sun 20 Dec** · lead review 21 to 29 Dec · submit Wed 30 Dec.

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

# GitHub
gh issue list --assignee @me
gh pr create --draft
gh pr list
```

Before saying any planner change is done, run lint, test and build. For analysis changes, run pytest. CI runs the same checks and blocks merges on failure.

## Rules that matter

**Numbers**
- `docs/spec.md` is the source of truth for every formula. After Sun 6 Dec, don't change a formula without Nathaniel's OK in the PR.
- Rates are decimals in code (`0.06`), shown as percentages to 2 dp. Collateral to 5 dp. Year = 365 days = 8,760 hours. Timestamps are UTC.
- Maintenance margin moves with the mark rate (see spec). Never use a fixed-MM shortcut for liquidation. That mistake was in an early draft and gave a wrong answer.
- Engine functions are pure: no network, no clock, no globals.
- Expected values in tests and scenario JSON come from Chengye's calculation sheet or the spec's worked example, never from running the engine. Otherwise the test checks nothing.
- Chengye's sheet is built from the spec without reading Kabir's code. Don't show one to the other while helping. The two must stay independent checks.
- Never invent a number, source, date or market value. If something isn't known, leave a clear TODO and tell the person.
- Every market figure in the note and the app comes from the 13 Dec snapshot and says when it was pulled.
- Simulated funds only. Nothing should read as a recommendation to trade.

**Research writing**
- Every number points to a ledger id like `[S3]`, a calc sheet row or a notebook cell. Add new sources to `research/source_ledger.csv` (columns: id, title, url, publisher, date_published, date_accessed, claim_supported, source_type, conflict_note).
- Say when a claim comes from Pendle or Boros themselves rather than an independent source.
- The note needs exactly one original diagram, one quantitative exhibit (the backtest) and one finding that challenges the marketing.
- Part A and Part B are each 700 to 900 words.

**Writing style (anything that gets submitted or sent)**
- No em dashes. Use commas, full stops or "to".
- Sound like a real student wrote it: plain English, short sentences, specific numbers. No hype words, no "delve", no "it's important to note", no tidy three-item flourishes.
- Messages to the team are short and direct.

**Git**
- Branch per issue: `name/short-task`. Small PRs (under about 300 lines) with `Closes #n`. Never push to `main` directly.
- Never commit `analysis/data/raw/`, secrets or `.env` files.
- Don't edit `scripts/` unless Nathaniel asks.

## Known open items

- `analysis/download.py` gets the raw exports. The site lists them at https://historical-data.boros.finance/files.json. The backtest was rerun from a new download on 23 and 25 Dec with the same results (`analysis/rerun-2026-12-25.md`).
- The club gave no report headings, so the note keeps its own (decided 25 Dec).
- Margin factors, floors and fee rates in the spec are the docs' examples or made up until the 13 Dec snapshot.
- Engine functions are stubs on purpose. Kabir implements them in week 2.
