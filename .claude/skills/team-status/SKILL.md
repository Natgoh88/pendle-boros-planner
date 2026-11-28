---
name: team-status
description: Summarise where the team stands against the milestones using GitHub issues and PRs, flag who is behind, and draft a short group chat update. Use for weekly check-ins or when asked how the project is going.
disable-model-invocation: true
---

Give me a status check as team lead. Today's date matters, so check it first.

1. Pull the data:
   - `gh issue list --state all --limit 200 --json number,title,state,milestone,assignees,labels,closedAt`
   - `gh pr list --state open --json number,title,author,isDraft,reviewDecision,createdAt,statusCheckRollup`
2. Per milestone (M1 Spec, M2 Prototype, M3 Complete, M4 Submitted): due date, issues closed vs open.
3. Per person: open issues in the current or an overdue milestone. Flag anyone with overdue issues or no activity in the last 4 days.
4. Open PRs: any waiting on my review for more than 24 hours, any with failing checks, any drafts older than 3 days.
5. Anything on the critical path: spec gate (6 Dec), data snapshot (13 Dec), backtest numbers to Renee (16 Dec), freeze (17 Dec), members done (20 Dec).

Then give me:
- **Headline:** one sentence on whether we're on track.
- **Needs my attention:** short numbered list, most urgent first.
- **Draft group chat message:** under 80 words, friendly, names specific things that got done, and asks specific people for specific things. No em dashes, no corporate tone.

Don't message anyone or change issues yourself.
