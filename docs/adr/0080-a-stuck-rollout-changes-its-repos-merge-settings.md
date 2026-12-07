# 0080 — a stuck rollout changes its repo's merge settings

Date: 2026-11-12
Status: accepted, built in part 2026-11-12 (p47-9), 2026-11-28 (p47-15) and 2026-12-07 (p47-16), below (p47-9 grilled with Lachy 2026-11-12, the "rollouts resolve themselves" grill; builds in
Phase 47). Amends ADR 0025's by-hand lift of a protection rule, for a rule that cannot be met, and reopens on his
word the no-bypass ADR 0025 kept because agents act as him; extends ADR 0069 as amended 2026-11-11 (the `no-runner`
set-aside), ADR 0075 and ADR 0078.

*(Amended 2026-11-12 by thread-skill-p46-8: findings 5, 8, 10 and 11 of review round 45adf20/cdf93d are settled in
decisions 4 to 6, the Consequences and the Decided list, each marked "review #N".)*

*Built 2026-11-12 (p47-9), for two of decision 1's kinds: a required check no runner will take (ADR 0069's `no-runner`
set-aside) and a required context no job reports (merge-task's new `unreported-context` set-aside, a renamed job). Each
is a **settings block**: it retries as infra first, and only at the **settings point**, where the same stop comes back
after its cool-down retry (the H10 it ended in before), does `lead-integrate.py inputs` read it due (`settingsBlock`), so
a sleeping self-hosted runner keeps its check through one retry (decision 2). A budget already spent at the block's first
sighting does not make it due: that one cool-down retry is given free of the budget, as a changed block's re-entry is,
and only the same stop after it is the settings point. One script,
`skills/execute/scripts/merge-settings.py`, under one lock per origin, frees it: the lead's step 1.2 *Settings repair*,
repair's **settings block** row and, through repair, the Companion run its `free` (decision 4). It refuses a block the
Run record does not name, a repo he does not own, a token without admin rights and another app's check, and every
refusal is a `left` row, his H13. It edits only a rule's contexts: `strict` and a ruleset's up-to-date policy are
copied. A no-runner context is removed; an unreported one is replaced, never dropped (decision 3), and only on exact
evidence: GitHub's expanded job names at each rev it reads (matrix suffixes included), merge-gate's matcher used only to
leave, and every rename gated on the new name having passed on the PR's head. The task's own rename is replaced once
its new name passed on the head; a required job its own PR deletes is left for him. Each change is written to the task
note's `## Merge settings` before the write (its before, after and one-command undo, then `changed` once read back), with
a `setting-changed` Run record line, and listed as a changed-for-you row (execute § 6.5 (i)) until restored or dismissed
(decision 5). A changed block re-enters once past the same stop and the budget; the `re-entered` boundary row its
re-entry writes consumes that, so a change that did not free it reads H10. merge-task gains the probe that sets a
renamed job aside, a bounded wait while the renamed job still runs, one re-watch after it, and a re-poll of a BLOCKED PR
whose every required context is reported, so GitHub's lazy fold of a changed setting merges instead of stopping at the
NON-check gate. A rule naming a gone reviewer or app, a stuck infrastructure run, and the contexts this build leaves for
him (an expression or include matrix, a reusable workflow's `a / b`, a dropped matrix combination) are p47-15's, below;
the needs-you list's and decision 6's repo check's read of the rows is p47-16's, below.*

*Decision 6's repo check built 2026-11-13 (p51-5): `merge-settings.py check`, run by schedule step 6 on the rollout note
it just wrote. It reads the required checks and the last 30 workflow runs, read-only; a required check whose every
recent job is a self-hosted one no runner took (queued 15 minutes or more, or cancelled after waiting that long), and
whose jobs' labels no runner registered to the repo or its organisation covers, is freed through `free`'s writer and
lock, its row on the rollout note and its line in that rollout's Run record; a required check with no recent run, one
a registered runner covers (busy or offline: it may come back, decision 2), and a change it could not make, is listed.
Listing the changes not yet restored at each rollout's start is p47-16's, below.*

*It amends two accepted decisions, on purpose, because it runs before the first Slot, when no task has been set aside
and no task's block exists. First, decision 4's guard and the Decided list's "a refusal unless the Run record names the
block": `check` has no set-aside line to point at, so its guard is the evidence it reads in the same call, the run
history (every recent job of the check one no runner took) and the registered runners (none covers its labels). The
runner read does for a sleeping or busy runner what the settings point's cool-down retry does for `free`: it keeps the
check (decision 2), so only a runner that is gone frees it. Second, decision 5 and the Decided list's "Where the row lives → the task note whose block it freed": no
task's block was freed, so the row lives on the rollout note it ran for. It still outlives the rollout (review #10):
`rows --tasks-dir` reads every note under `Archive/**` too (a finished rollout's note moves to `Archive/Rollouts/`), and
`rows --rollout` lists it and `restore` and `dismiss` record it in that rollout's Run record, as for a task's row.*

*Built 2026-11-28 (p47-15), for one more of the kinds and contexts p47-9 left: **a matrix combination a commit in
master's history dropped.** A required context `build (macos-14)` whose job is still there, but whose matrix no longer
holds `macos-14` on master, can never report again, so it is a rule that cannot be met, as a job that commit deleted
is. `free` removes it on the deletion's evidence and guards: the context is not met at that commit's parent or at the
commit itself, and the commit adds no job identity; and one guard more, since a combination moved into another job's
matrix would otherwise read as a drop: the commit adds no exact job name anywhere. Anything else, a new job or a new
name in the same commit included, is left as a move. A combination the task's own PR drops is left, as a required job
its own PR deletes is: dropping a required job is his call (ADR 0025, decision 2). The rest stay his, each for its
reason:*

- *A gone reviewer. merge-task never merges past a review gate: it stops there with no set-aside, so no settings block
  and no Run record line ever names a reviewer, and `free`'s guard (decision 4) has nothing to point at. A code-owner
  rule's reviewers live in CODEOWNERS, which is code, out of scope under the Decided list. And no read tells a reviewer
  who left from one who has not reviewed yet.*
- *A gone app. The token gh holds cannot read whether an app is installed: probed read-only on 2026-11-28, the repo's
  `installation` endpoint answers 401 (it wants an app's JSON web token) and `user/installations` 403 (it wants an app's
  user token), and the token's scopes hold no admin:org for an organisation's installations. merge-task's probe reads
  another app's context as one it cannot tell (the non-check gate), with no settings block. And a check that has only
  gone quiet may belong to an app that reports on some changes only, which decision 2 keeps. If he grants admin:org, or
  the engine gains an app token, the organisation's installations read becomes possible; that is his to choose.*
- *A stuck infrastructure run. Its remedy is not a merge setting: the required check can still be met by a new run, so
  removing it would loosen a rule that can be met (decision 2), and what frees it, a force-cancel and then a re-run, has
  no before, after or one-command undo, so it fits neither the write table nor the rows (the Decided list: "none has a
  one-line undo"). It belongs to merge-task's infrastructure retry, which already re-runs a cancelled required check
  once as ci-timeout (ADR 0073 d4) and whose watch is bounded today only by GitHub's own job timeouts. A stuck-run
  detection there, a force-cancel and one re-run under ADR 0069's infrastructure class, is the follow-up's shape, his
  to schedule.*
- *A job identity the expansion cannot resolve: an expression or fromJSON matrix has no static value; for `include`
  rows nothing here pins GitHub's merge rules or the name suffix it gives an include-added key; a reusable workflow's
  `a / b` needs the callee's jobs expanded under the caller's inputs; and PyYAML reads YAML 1.1, so a bool or float
  value (`on`, `yes`, 3.10) may not be GitHub's. A wrong expansion is caught on a rename by the rename gate, but a
  deletion has no gate, so a wrong name could read a path-filtered job as gone and loosen a rule that can be met
  (decision 2). These stay unresolvable, read only to leave.*
- *A required job, or a matrix combination, the task's own PR drops: his call (ADR 0025, decision 2; the task's Decided
  for you, 2026-11-24). Whether a deletion the PR's own approval confirms may go too is his question, listed for him and
  not built.*

*Built 2026-12-07 (p47-16): **the rows are read where Lachy looks, and at each rollout's start.** One reader,
reconcile-rollout.py's `_settings_open_rows`, lists a note's open rows (a `changed` row, and an `unconfirmed` one whose
write was never read back; `rows --unrestored` and the repo check add a dismissed one), each naming the note it is on
and the rollout it belongs to, over the notes `_settings_notes` picks: the tasks dir's root and all of `Archive/`, one
copy per name, the root's first, so a task note archived after its change keeps its row listed (decision 5, review
#10). `unfinished-rollout.py needs-you`, the Stage's one needs-you list, gathers every such row across every rollout as a
`merge-setting` item with its before, after and undo and the exact restore and dismiss commands: its act is
`/thread:repair [[<rollout>]]` while that rollout is live, and the commands in its detail when the rollout is done,
archived, gone or none, so an archived rollout's row is never a dead end. `merge-settings.py check` lists first, before
any gh read and before it frees anything, every change on its origin not yet restored, a dismissed row's included,
read from every note under the tasks dir; a change it makes in the same run is printed once, by its own line. The
listing runs when gh is missing too, never when the repo has no GitHub origin, and it never changes check's exits
(decision 6). Schedule step 6 passes the tasks dir and carries those lines into step 8's report on every exit. The
Engine snapshot guard of `restore` and `dismiss` on an archived task note finds its rollout from the tasks dir its
`Archive` folder sits in when no `--tasks-dir` is given, and repair 3i passes it anyway. Decision 6's "at each
rollout's start" is read as its repo check, which schedule step 6 runs on the parallel path only; a serial chain's start
lists nothing, and its rows reach him through the needs-you list. Chorus's needs-you board has no row for the new
source yet: `chorus-the-needs-you-board-lands-a-merge-setting` is its follow-up.*

## Context

Lachy, 2026-11-10: *"a system where things don't get stuck or they can resolve themselves."* On 2026-11-04 he had
already handed the Companion any machinery snag (CI, quota waits, stale refs) and spends under US$200. One kind of
stop still needed his own hand: a repo setting. In `compression-engine-rollout-2026-11-08` two approved PRs waited
about 20 hours on a required check assigned to a self-hosted runner that no longer existed; only removing that
check from the branch's protection rule could free them.

Two rules already bear on this. ADR 0025: a protected default branch moves only by a green pull request, and its
protection is lifted by hand, deliberately, and then restored. It grants no bypass, the owner included, because
rollout agents act with Lachy's own GitHub identity: a bypass granted to him is granted to every agent he launches.
ADR 0069 as amended: a required job queued with no runner is set aside at once as `no-runner`, retried as
infrastructure, and then handed to a person.

Asked whether the system may change a repo's merge settings on its own, he was offered *dead checks only*, *never
mid-run* and *any merge setting*, and picked the widest: **any merge setting**.

Checked for this grill and not asked: Mac sleep is not a real cost (46 sleep stops since mid-October, under 5
hours in total; rollouts resume on wake), and what he meets on return is the one needs-you list settled on
2026-11-10.

## Decision

1. **On a repo Lachy owns, the system may change any merge or CI setting that blocks a rollout.** A setting blocks
   when it asks for something that cannot happen as things stand: a required check no runner will take, a required
   context no job reports (a renamed job), a rule naming a reviewer or an app that is gone, a stuck infrastructure
   run. This is the hand-back ADR 0069's `no-runner` class ends in, taken by the system instead of a person, and it
   amends ADR 0025's by-hand lift for exactly these rules.
2. **A rule that can still be met is never loosened.** The strict up-to-date rule stays (ADR 0078), and so does a
   required check that runs: a check that ran and failed on the task's own change is a real red, the engine's to
   fix.
3. **It makes the smallest change that frees the block,** and repairs before it removes: a renamed job's context is
   replaced with its new name, never dropped.
4. **One script makes the change, under a lock, and its guard is technical, never prose.** The change lives in one
   script. The lead, `/thread:repair` and the Companion each run it, so a stuck rollout with no live lead is still
   freed, and the script's lock keeps two changes from crossing (review #11). This reopens ADR 0025's no bypass on
   his word ("any merge setting"), and the guard is code (review #8): no agent prompt names a call that writes the
   rulesets or the branch-protection settings (read-only calls, like schedule § 2.5's merge gate, stay), a contract
   test pins that, and the script refuses unless the Run record already names the block it frees. No separate token
   is minted for it.
5. **Every change is logged with its undo:** one Run record line and one "changed for you" row on his needs-you
   list, each with the setting before, the setting after and the one command that restores it. Nothing asks him
   first. The row is written on the task note whose block the change freed, which outlives its rollout, so the
   needs-you list reads it there after the rollout is archived too (review #10). The row stays open until the
   setting is restored or he dismisses it. A dismissal is his decision to keep the change, and the Run record keeps
   its line (review #5). A setting is never restored on a guess.
6. **A repo check before the first Slot looks for these** (Phase 51's repo check), so a change mid-run is the
   exception. At each rollout's start it also lists every setting changed under this ADR and not yet restored, a
   dismissed row's among them, so none is forgotten (review #5).

Considered: *dead checks only, with proof the check cannot run* (recommended to him, not picked: it leaves other
rules that cannot be met waiting for him); *never mid-run, a repo check before the rollout only* (a runner that
dies overnight still waits for him); *only the lead changes a setting* (this ADR's first text: a stuck rollout often
has no live lead, review #11); *a separate token for the script* (it would still be his to mint and hold, and the
guard would move from code the tests read to a secret they cannot, review #8).

## Consequences

- **The residual risk** (review #8): the script runs as Lachy, so an agent that called the GitHub API by hand, as
  him, could still change a protection rule. The guard narrows the way to one script and keeps every call that
  writes those settings out of the agent prompts, where a contract test can see it; it does not close it, and
  nothing short of a separate identity would.
- A changed setting is never lost: a restored one closes its row; a dismissed one is kept by his decision and stays
  in the Run record; every setting not yet restored, a dismissed one's included, stays listed by the repo check at
  each rollout's start (decisions 5 and 6).

## Decided for him (overturnable)

- Whose repos → only ones his own account or his own organisations own (technical: nobody else's rule is his to
  loosen).
- "Blocks" → a rule that cannot be met, never one that only makes a pull request wait (technical: a rule that can
  be met clears by itself, and ADR 0025 exists to keep those).
- What is out of scope → secrets, repo visibility, deleting a branch that holds unmerged work, a force-push, and
  anything in the code itself (technical: none of these is a merge setting, and none has a one-line undo).
- The record → the Run record and the needs-you list, never a notification (priorities: ADR 0075, rollouts never
  notify him).
- Who changes a setting → one script with a lock, run by the lead, `/thread:repair` or the Companion (technical,
  review #11: a stuck rollout often has no live lead).
- The guard → the one script, no agent prompt naming a call that writes the rulesets or branch-protection settings
  (read-only calls, like schedule § 2.5's merge gate, stay), a contract test, and a refusal unless the Run record
  names the block; no separate token (technical, review #8).
- A dismissed row → his decision to keep the change, its Run record line kept, and listed by the repo check at
  each rollout's start until restored (technical, review #5).
- Where the row lives → the task note whose block it freed, so it outlives the rollout (technical, review #10).
