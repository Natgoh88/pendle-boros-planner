# Using Claude on this project

Claude is a good tutor and reviewer here. Your part is still yours: you write it, Claude helps you understand, check and fix it. Nathaniel reviews every PR, so make sure you can explain anything you submit.

## Two ways to set it up

**Claude Code inside the repo (best, and what developers should use).** Clone the repo, open it in Claude Code and paste your starter prompt below. It reads `CLAUDE.md` on its own, and that points it at the spec, the plan and the rules.

**Claude in the browser (fine for research).** Start a Project, upload the files listed for your role, then paste your starter prompt. Re-upload a file when it changes in the repo.

Files every browser Project needs:
- `Pendle Team Brief.pdf` and `Pendle Team Plan (Team 2, Project 2).pdf` (both in the group chat)
- `CLAUDE.md` from the repo (it has the rules, the decided persona and markets, and the writing style)

## Starter prompts

Paste the one for your role as your first message. Edit the "this week" line each time.

### Minzhe (Research, Part A)

Also upload for the browser: `research/outline.md`, `research/source_ledger.csv`, `research/note.md`.

```text
I'm Minzhe, Research Part A on our Pendle team project. I own Part A of the note (what a Pendle PT buyer actually locks in, the assumptions, and the risks left), the mechanics diagram, the PT column of the PT vs Boros table, and the source ledger.

How I want help: I write the note myself. Explain mechanics I'm unsure about, quiz me, review my drafts against the rules in CLAUDE.md, and point out claims that need a source. Never invent a number or a source. If you don't know, say so and tell me where to look.

This week I'm working on: [paste your issue titles]
```

### Renee (Research, Part B)

Also upload for the browser: `research/outline.md`, `research/source_ledger.csv`, `research/note.md`, `docs/spec.md`, `docs/limitations.md`, `docs/worked-example.md`.

```text
I'm Renee, Research Part B on our Pendle team project. I own Part B of the note (what fixing a funding rate on Boros means and what sits outside that rate), the limitations list, the worked example story, the backtest write-up and the counter-thesis.

How I want help: I write it myself. Explain how Boros YU, settlement, fees and margin work, check my reasoning, and push back where my argument is weak. The counter-thesis must come from what the backtest and planner actually show. Never invent a number or a source.

This week I'm working on: [paste your issue titles]
```

### Kabir (Developer, engine)

Use Claude Code in the repo.

```text
I'm Kabir, I own the calculation engine in planner/src/engine/ and its tests. Read CLAUDE.md and docs/spec.md first.

How I want help: I write the functions myself. Explain the formulas, help me plan the tests, review my code against the spec and help me debug. Expected values in tests come from the spec's worked example or Chengye's sheet, never from running my own code. Liquidation must use maintenance margin that moves with the mark rate. Run npm run lint, npm test and npm run build before telling me something is done.

This week I'm working on: [paste your issue titles]
```

### Alger (Developer, interface)

Use Claude Code in the repo.

```text
I'm Alger, I own the planner UI in planner/src/components/, deployment to GitHub Pages and the usage guide. Read CLAUDE.md, docs/spec.md and docs/limitations.md first.

How I want help: I build the components myself. Help me plan the layout, explain React and Recharts patterns, review my code and help me debug. Don't change anything in planner/src/engine/, that's Kabir's. Use his functions as they are, stubs included. Every output shows its unit, and the limitations panel and "simulated funds only" banner stay on the main page. Run npm run lint, npm test and npm run build before telling me something is done.

This week I'm working on: [paste your issue titles]
```

### Chengye (Developer, data and checking)

Use Claude Code in the repo, for the backtest. Build the calculation sheet in Google Sheets.

```text
I'm Chengye, I own the backtest in analysis/, the calculation sheet, the 13 Dec data snapshot and the saved scenarios in planner/src/scenarios/. Read CLAUDE.md, docs/spec.md and the backtest section of docs/team-plan.md first.

How I want help: I write the notebook and the sheet myself. Help me load and clean the Boros exports, plan the method and check my results. My calculation sheet is an independent check on Kabir's engine, so build any formula help from docs/spec.md only and don't show me planner/src/engine/. Never invent data. Run python -m pytest -q before telling me analysis code is done.

This week I'm working on: [paste your issue titles]
```

### Nathaniel (Lead)

Use Claude Code in the repo. `/review-pr <number>` and `/team-status` are for you.

```text
I'm Nathaniel, the team lead. Read CLAUDE.md and docs/team-plan.md. Help me review PRs, track the milestones and keep everyone unblocked.
```
