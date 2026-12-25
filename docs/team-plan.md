# Team plan (repo copy)

The live version is the team plan doc. This copy keeps the parts the repo needs: timeline, definition of done, the backtest method, my review window and the risks. Individual tasks are GitHub issues (generated from `scripts/issues.json`). Formulas and the worked example are in `docs/spec.md`.

## Timeline

| Milestone | Due | Research | Build and data |
| --- | --- | --- | --- |
| M1 Spec | Sun 6 Dec | Both outlines, source ledger with 16+ sources, running example market picked | Wireframe, spec checked with doc links, engine signatures agreed, hello-world app live, calc sheet v1, Boros history downloaded |
| M2 Prototype | Sun 13 Dec | Section skeletons reviewed (Wed 9 Dec), mechanics diagram, PT vs Boros table, exposures list | Engine with margin and tests, inputs, results and scenario table, worked example running, backtest v1, data snapshot taken |
| M3 Complete | Sun 20 Dec | Full note draft, backtest exhibit and write-up, counter-thesis, marketing finding, "Is blockchain needed?", presentation notes | Chart, saved scenarios, limitations panel, usage guide, fixture tests passing, notebook reruns from scratch |
| M4 Submitted | Wed 30 Dec | Final note, edited by Nathaniel | Release tagged v1.0 |

Feature freeze is Thu 17 Dec. After that, only fixes and writing. Members are done on Sun 20 Dec.

Review partners: Minzhe and Renee, Kabir and Chengye, Alger and Nathaniel.

## Definition of done

### Research note
- Clear headings (the club set none, so we chose our own) and stays concise.
- Exactly one original diagram (mechanics), one quantitative exhibit (the backtest), one finding that challenges Pendle or Boros marketing, backed by the backtest or planner.
- Part A and Part B clearly separate, linked by the comparison table.
- Every number traces to a dated ledger row, the calculation sheet or the backtest notebook.
- Says when a claim comes from Pendle itself rather than an independent source.
- Includes the counter-thesis, conditions that would prove us wrong, backtest caveats, conflicts disclosure and the "Is blockchain needed?" answer.
- Simulated funds only, and every market figure matches the 13 Dec snapshot.
- Read and commented on by the review partner before it reaches Nathaniel.

### Planner
- Engine output matches the calc sheet on every saved scenario, enforced in CI.
- A test reproduces the Boros docs example (1,000 YU, 60 days, about 1.64 ETH per point).
- Margin follows the documented formula, and the engine and backtest agree on the cross-check position to 4 dp.
- Every output shows its unit, and every formula is visible or one click away.
- Limitations panel, "simulated funds only" banner and snapshot date on the main page.
- Someone who didn't build it can follow the worked example in under 10 minutes.
- Runs from the README with `npm ci` and `npm run dev`, and the live link works.
- The backtest reruns from a clean download with one command and gives the same numbers.

### Team
- Every M1 to M3 issue closed by 20 Dec 11:59pm, or moved to M4 with Nathaniel's sign-off.
- Everyone's presentation notes are in `presentation/`.

## Backtest: did fixing pay?

Question: across every Boros market that matured on or before 30 Nov 2026, did a hedger who fixed the rate end up better off than one who stayed floating, and would they have survived the margin calls on the way? Report whatever the data shows.

1. **Universe:** every market matured by 30 Nov 2026 with a full settlement history, listed in `analysis/markets.csv` with reasons for exclusions.
2. **Entries:** short YU at 60, 30 and 14 days before maturity. Fixed rate = mid rate at the nearest hourly snapshot.
3. **Realised floating rate:** average settlement APR from entry to maturity.
4. **Result:** carry = fixed minus realised, minus fees as an annual rate.
5. **Survival:** replay hourly with the mark rate. Liquidated or not at 1.5x, 2x and 3x initial margin, plus worst drawdown.
6. **Other side:** same for long YU.
7. **Shock size:** largest one-day mark rate move, fed into the planner's shock scenario.

Cross-check: one position must match between Kabir's JS engine and Chengye's Python to 4 dp.

Outputs: one chart (per market, fixed at entry vs realised, liquidations marked) and one summary table.

Caveats: short history since Aug 2025 and few markets; margin factors and fees may have changed; mid rate may not be tradable at size in thin markets; small discrepancies in exchange funding data; all positions simulated.

## Lead review window

| Dates | What Nathaniel does |
| --- | --- |
| Mon 21 to Tue 22 Dec | Check everything against the definition of done. Message members by 22 Dec only for things he can't fix himself. |
| Wed 23 to Sun 27 Dec | Fixes. Edit the note into one voice and write the summary. Rerun the backtest from scratch. |
| Mon 28 Dec | Read the note and use the app as a newcomer. Click every source link. |
| Tue 29 Dec | Final exports: note PDF, live app link, usage guide, tag v1.0. |
| Wed 30 Dec | Submit. Thu 31 Dec is buffer. |
| Early Jan | Build the deck from `presentation/` notes and run one rehearsal. |

## Risks

| Risk | Early sign | Response |
| --- | --- | --- |
| Someone goes quiet over the holidays | No Sunday update | Message Monday. Still quiet by Wednesday: hand the task to their review partner. |
| Too few matured Boros markets | `markets.csv` has only a handful of rows | Use every entry date, add the underlying funding files, say plainly how thin the sample is. |
| Engine and sheet disagree | Fixture tests fail | `docs/spec.md` decides. Whoever doesn't match it fixes their side. |
| Note and app tell different stories | Draft numbers don't match the app | All market numbers from the 13 Dec snapshot, exhibit numbers only from the notebook. |
| Club headings arrive late | No reply by 3 Dec | Use the brief's wording as headings, adjust in the review window. |
| Researchers stuck on git | PRs left open, conflicts | github.dev, small files, Nathaniel resolves conflicts. |
