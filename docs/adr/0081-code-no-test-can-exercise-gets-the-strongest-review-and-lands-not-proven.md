# 0081 — code no test can exercise gets the strongest review, and lands with a felt check open

Date: 2026-11-12
Status: accepted, built (grilled with Lachy 2026-11-12, from the weekly Reflection's rule proposal `5e0d1301`
and Watch `9929d6e6`; built as Phase 52). Changes the master review of execute § 5 for one kind of task; leans on
ADR 0079. ADR 0078's **Proven** is unchanged.

*(Decision 1 built by thread-skill-p52-1: the plan's `unreachable` field, its plan judge's own reading, the
implementer's for a task with no plan, and the repo's `unreachable_paths` in `rollouts.toml` read into the engine row's
`unreachable` mark. Decisions 2 and 3 built by p52-2: reconcile stamps the mark on the note, `unreachable: true`, so
every later call doubles its master review (`task.unreachable`); each doubled round runs a first reviewer, on Fable at
`high` when the operator's file names Fable for the master review, and a second on the task's rung, and approves only
when both do; reconcile writes one open `## Felt check` line at approval, which `reconcile-rollout.py felt-check`
closes on his word and `unfinished-rollout.py needs-you` lists from the task note, Archive included. Its departures,
each in the spirit of the decision: a first reviewer on Fable that dies reruns once on the task's rung, a fell-back
call, standing in for the Login's room the engine cannot read; the first reviewer is its own role-call role
(`first-reviewer`), so the master-review line stays the draw's; a check is due only once the work is on his machine
(landed, and Live for a carried fix: rule (b)); and a check that is open or failed holds a fix with `clears:` items
whatever else moved, `prove --seen --on-his-word` included, until a later passed check, with a try-again row once the
fix it filed is due, dropped or gone, and his word through `felt-check` as the way out at any time (/thread:repair 3h).)*

*(Amended 2026-11-12 by thread-skill-p46-8: findings 6, 9, 10, 12 and 13 of review round 45adf20/cdf93d are settled
in the decisions and the Decided list, each marked "review #N".)*

*(Amended 2026-11-23 by thread-skill-p46-3: decision 2's built departure, a dead first reviewer on Fable rerun once on
the task's rung, is now the engine-wide allowance refusal (ADR 0079 d7): the rerun runs on Opus at the rung's review
effort under the same ` on-rung` label, and after it every Fable dispatch of the call, a `[role]` second reviewer's
included, runs on Opus, so both reviewers run on Opus for the rest of that call.)*

*(Amended 2026-11-27 by thread-skill-p46-10: "the operator's file names Fable for the master review" reads the ladder's
`[role]` `master-review = "fable"`, or the master review's resolved Fable ceiling above 0: `rollouts.toml`'s
`fable_ceiling_master_review` over the ladder's `[share]` seed (ADR 0079's p46-10 amendment), which reaches the engine as
`args.ladder.share` through `ladder.py`'s engine view. A ceiling tuned to 0 puts the first reviewer on the task's rung.)*

## Context

The master review approves a task on reading alone when no check in its rollout's verifier exercises its code:
Codex computer use, and device-only code for Vision Pro and Quest. In the week of 2026-10-19, 24 of 26 review
Escapes sat on the Codex surface (`chorus-p68-5` drew 19 later findings), and a later sitting found the same on
visionOS control-panel code. Lachy's project card names review rules as a detail he steers. Asked what such a task
should need before it merges, he picked: **a stronger review, then land flagged.**

## Decision

1. **A task says when its surface is unreachable.** Its plan declares that no check in the rollout's verifier
   exercises the change; a task with no plan declares it in its implementer's result (review #9). A path list per
   repo is the backstop either way.
2. **Its master review is doubled** (the engine's name, review #12). A second, independent reviewer runs beside the
   first, and both must approve. Where the operator's file names Fable for the master review and the Login has
   room, the first reviewer is Fable, outside ADR 0079's draw and left out of that role's comparison; it takes
   Fable ahead of the drawn arms (ADR 0079 decision 6). Otherwise the master review runs on the task's current
   rung, as today, and with no Fable to call both reviewers run on the task's rung (review #6).
3. **It merges carrying an open Felt check:** one row on his needs-you list, for a sitting he chooses, written on
   the task's own note, which outlives its rollout, so the list reads it there after the rollout is archived too
   (review #10). Nothing holds the merge, and nothing notifies him. A task that fixes nothing is done once live, as
   ADR 0078 says. A fix stays a Carried fix until Proven, as ADR 0078 says, and his Felt check is the evidence that
   proves it (review #13). His check closes the row; a check that fails is filed as a fix of the landed task,
   which is how an Escape is already counted.
   *Amended 2026-12-19 (p72-1, ADR 0090 § p72-1):* an open Felt check on a task that is not a carried fix is first
   the Stops pass's. An agent makes the check when a read-only `gh` or `git` read settles it and records what it saw
   (`stops-record --act checked`, which closes the row as passed by the agent, his undo reopening it); anything
   else, a failing reading or a check that needs a browser session, a key, or how something feels or looks, is
   marked his on that pass and stays on his list. A carried fix's Felt check stays his alone: it is the evidence
   that proves the fix.

Considered: *hold the pull request for his own check* (offered, not picked: every device task and its dependants
would wait on him); *no special rule* (offered, not picked: October's pattern continues); *a live smoke before
approval where a tool exists* (an earlier draft: a surface a tool can exercise is not unreachable, and computer use
would take the Mac's screen while he works).

## Decided for him (overturnable)

- How the engine knows → the plan's own declaration, or the implementer's result where there is no plan, backed by
  a path list per repo (technical, review #9: the planner knows what its verifier runs, a task with no plan gate
  has no planner, and the list catches one that forgets).
- With no Fable to call → both reviewers on the task's rung (technical, review #6: the master review runs on the
  task's current rung today, never the Top rung; ADR 0079 decisions 7 and 10 already say what runs when Fable
  cannot).
- The felt check → one row per task on the needs-you list, written on the task note, never a gate, and never
  counted against the Hands-off rate (priorities: only real decisions reach him, at a sitting he chooses; the task
  had already landed; technical, review #10: a task note outlives its rollout).
- Done → once live for a task that fixes nothing; a fix stays Carried until his Felt check proves it (technical,
  review #13: ADR 0078's **Proven** is unchanged, and his check is the only evidence an unreachable surface has).
- Names → the master review, never "the final review" (technical, review #12: the engine's name).
