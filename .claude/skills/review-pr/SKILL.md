---
name: review-pr
description: Review a team pull request against docs/spec.md and the definition of done in docs/team-plan.md, then draft Nathaniel's review comment. Use when asked to review a PR or check someone's work.
argument-hint: [pr-number]
disable-model-invocation: true
---

Review PR #$ARGUMENTS as Nathaniel, the team lead.

1. Run `gh pr view $ARGUMENTS` and `gh pr diff $ARGUMENTS`. Read the linked issue too (`Closes #n` in the description).
2. Work out whose area it is (see CLAUDE.md) and which milestone it belongs to.
3. Check it against:
   - the issue's "Done when"
   - `docs/spec.md` for any formula, unit or input change (formulas lock on 6 Dec)
   - the relevant section of the definition of done in `docs/team-plan.md`
   - the rules in CLAUDE.md (pure engine functions, expected values not taken from the engine, dated sources, no raw data committed, simulated funds only)
4. For code: `gh pr checkout $ARGUMENTS`, then run `npm run lint`, `npm test` and `npm run build` in `planner/`, or `python -m pytest -q` in `analysis/`. Recompute any expected numbers by hand from the spec and compare. Switch back to `main` afterwards.
5. For research: check every number has a ledger id or calc sheet reference, every ledger row has dates, and claims from Pendle or Boros are labelled as such.

Report back to me in this order:
- **Verdict:** approve, approve with small fixes, or request changes.
- **Must fix:** numbered, each with file and line.
- **Nice to have:** short list.
- **Draft comment:** what I'd post on the PR, in my voice. Friendly, specific, short. Start with one real thing they did well. No em dashes.

Don't post the comment or approve the PR yourself. I'll do that.
