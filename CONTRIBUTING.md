# How we work in this repo

Short version: one issue, one branch, one small pull request, reviewed within 24 hours. Nothing goes into `main` without a PR that passed CI and got approved.

## First time setup

1. Accept the collaborator invite from the repo (check your email or github.com/notifications).
2. Pick how you'll edit:
   - **No install (good for research files):** open the repo on github.com and press `.` to open github.dev, a VS Code editor in your browser. You can create a branch, edit, commit and open a PR from there.
   - **GitHub Desktop:** easiest if you've never used git on the command line.
   - **Command line:** `git clone https://github.com/Natgoh88/pendle-boros-planner.git`
3. Developers: install Node 22 LTS, then `cd planner && npm ci && npm test` to check everything runs.

## Your first PR (by Thu 3 Dec)

We don't have a kickoff call, so this is the walkthrough. It's an issue assigned to you called "First PR".

1. On the repo page, press `.` to open github.dev (or use GitHub Desktop).
2. Click the branch name at the bottom left, choose *Create new branch*, name it `yourname/first-pr`.
3. Create `presentation/yourname.md` with one line: your name and role.
4. Open Source Control (left sidebar), write a commit message like `Add my presentation notes file`, then commit and push (*Publish Branch*).
5. On github.com, click *Compare & pull request*. Fill in the template and write `Closes #<issue number>`.
6. Ask your review partner to approve it. I'll merge it.

If anything breaks, post a screenshot in the group chat.

## Using Claude

If you use Claude, paste your role's starter prompt from `docs/claude-starters.md` first. It sets Claude up to help you learn and check your part, not write it for you.

## The loop for every task

1. **Pick your issue** on the project board and move it to *In progress*.
2. **Make a branch** named `yourname/short-task`, for example `kabir/taker-fee` or `renee/part-b-outline`.
   ```bash
   git switch main && git pull
   git switch -c kabir/taker-fee
   ```
3. **Commit small and often** with messages that say what changed: `Add taker fee function and tests`.
4. **Open a pull request** early, as a draft if you want feedback. Fill in the template and write `Closes #<issue number>` so the issue closes on merge.
5. **Ask your review partner** to look first, then mark it ready. I review every PR within 24 hours.
6. **Fix review comments** by pushing more commits to the same branch. Don't open a new PR.
7. Once it's approved and CI is green, I merge it. Move the card to *Done*.

## Review partners

| You | Your partner |
| --- | --- |
| Minzhe | Renee |
| Renee | Minzhe |
| Kabir | Chengye |
| Chengye | Kabir |
| Alger | Nathaniel |

Partners check that the work does what the issue says and that numbers make sense. I check it against the definition of done.

## Rules that keep this smooth

- **Small PRs.** Aim for under 300 changed lines. Big PRs get slow reviews.
- **CI must pass.** Every PR runs lint, format check and tests for the planner. Run `npm run lint` and `npm test` before you push.
- **Don't edit someone else's files** without telling them. CODEOWNERS will tag them anyway.
- **Formulas are locked after 6 Dec.** `docs/spec.md` is the source of truth. Changing a formula needs my OK in the PR.
- **Data snapshot on 13 Dec.** Every market number in the note and the app comes from that snapshot. Write the date and time pulled next to every number.
- **No secrets.** Never commit API keys, wallet addresses you care about or private data.
- **Simulated funds only.** Nothing in this repo should read as a recommendation to trade.

## Writing style for the note

- Plain English, short sentences, numbers with units and dates.
- Every number points to a row in `research/source_ledger.csv`, the calculation sheet or the backtest notebook.
- Say when a claim comes from Pendle or Boros themselves rather than an independent source.

## Weekly update

Every Sunday by 9pm, post three lines in the group chat:

```
Done: ...
Next: ...
Blocked: ...
```

If you're blocked for more than a day, message me straight away instead of waiting for Sunday.
