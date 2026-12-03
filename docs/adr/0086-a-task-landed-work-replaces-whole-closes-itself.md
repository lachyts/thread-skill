# 0086 — A task landed work replaces whole closes itself

Date: 2026-12-04
Status: accepted, built by p60-1 (`thread-skill-p60-1-a-task-landed-work-replaces-whole-closes-itself`). Lachy's ruling,
decided for him at the `/thread:orient Thread Skill` reshuffle of 2026-12-03 from his own answers (ADR 0054): both
times such a task reached him, he closed it. Amends ADR 0033 (an agent-fixable set-aside is retried, then asked: a
plan-blocked task landed work replaces whole is closed first, never retried or asked) and ADR 0026 (finished work closes
itself: inside a rollout too, for this one case). Leaves ADR 0035 (the descope and its refusal) and ADR 0070 (the
Overtime and the take-out) as they are.

## Context

Twice the engine retried a task that landed work already replaced, and then asked Lachy about it:

- `thread-skill-p49-2-per-os-ci-limits`, in `thread-skill-rollout-2026-11-12`: its Run 1 was two planner passes both
  finding it superseded by #422 and #430. Execute § 4.5's *Automatic descope* read it as an ordinary agent-fixable
  block, so it was retried twice, then became a hand-back-or-defer ask. At the repair of 23 November he had it taken
  out and closed: "do not schedule it again".
- `thread-skill-p58-1`, at the repair of 2 December: PR #428 had fixed the flake it was for. His answer: "Close as
  fixed".

Watch `a8e498a1` of Reflection `r-20261122T130036Z-dc1482` named the rule, and he said yes to grilling it at the
Thursday sitting of 26 November. The work is done; asking him about it is the one thing the queue should not do.

## Decision

A plan-blocked task that landed work replaces whole is closed by the engine itself, shown, with one move to undo. The
close rests on three facts, none of them the lead's reading of prose.

1. **The claim is two planner passes', with the authoritative rule lifted for it.** PLAN_VERDICT gains two required
   fields, `replacedBy` (each merged PR as `#N`, another repo's as its URL, or each commit as a 7 to 40 hex sha, at
   most 8) and `replacedFor` (each dependant the planner checked the same work serves). Only a blocked pass claims. The
   first pass's claim goes to the second pass in its own block (`replacedRecheck`), after the escalation text and
   outside the block that quotes the first pass's diagnosis, and it says outright that for this claim the
   AUTHORITATIVE rule of step 1 (prior feedback is authoritative) does not apply: the second pass checks each Do item
   and the Verify line against the tree and the named work itself, and returns only the entries it confirms, as
   written. The engine puts `replaced: {by, for}` on the plan-blocked row only when both passes blocked naming the same
   work (`agreedClaim`: every entry of each side matched on the other, equal after normalising, or two shas one of
   which prefixes the other), `for` the two passes' intersection. A reviser's, the plan judge's and every fail-closed
   plan-blocked row never carry it. Both fields are required so a planner always answers them: `[]` is the default,
   and an absent answer is never read as a claim.
2. **A first judged block opens a claim; a later run only confirms it.** `reconcile` stamps `replaced_claim: "run=<n>
   sha=<sha> by=… for=…"` on a claimed row only when the note held no judged run before the row, or when the note's
   claim is keyed on its latest judged `## Plan-blocked feedback` run and names the same set. Any other task-mode row
   removes it, except a dead call, which leaves it as it is (and, sitting on top, makes it not live). So
   `replaced_claim:` on a note means its first judged block was a two-pass claim on that set and every judged block
   since repeated it. A task whose first judged block was anything else (a judge's or a reviser's, a classifier stop,
   approve-gates' re-plan run) never closes itself and reaches him as today.
3. **What a judged run is.** A `### Run n` block that `Note.run_blocks` returns under one of the three blocked sections
   (`## Blocker diagnosis`, `## Plan-blocked feedback`, `## Review-blocked feedback`) whose text is no dead call. Free
   text with no run heading (the paragraph a blocking planner appends under `## Blocker diagnosis`, or legacy text) is
   never one: every block `reconcile` has written since p6-4 has a run heading. A dead call is a text whose
   `_retry_class_of` (the one classifier, `_retry_class`'s body moved as it is) reads `quota` or `infra`: the engine's
   transient, an allowance block and its wrapped revise form, a lead-written `workflow call failed:` row. A classifier
   stop reads `agent`, so it is a judged run and bars a first claim: fail closed. A run carrying the engine's claim line
   is always judged, whatever its text quotes, so a claim is never read as a dead call.
4. **The landed work is checked mechanically** by `reconcile-rollout.py close-replaced`. A PR is read through `gh`
   alone (`_pr_merge_read`, the one copy `prove --land` shares): MERGED, with the default branch as its base. A commit
   gets one bounded `git fetch origin <default>` in the Project root, then `merge-base --is-ancestor` against
   `origin/<default>`. Each read that cannot be read is tried once more straight away.
5. **Dependants are checked against the vault.** Every unfinished note whose `depends-on:` or `blocked-by:` resolves to
   the task (through `_fold_unit`, a folded member included), inside the rollout or not, must be named in the claim's
   `for`: both passes checked that the same work meets what it needs.
6. **The refusals.** The verb refuses, writing nothing (`NO-CLOSE`, exit 3): a task holding a PR of its own (`pr:`), a
   fix with a non-empty `clears:` (done only once Proven, ADR 0078), a block an automatic descope or its refusal
   stands on, a close undone before (`close_undone:`), no live claim, an uncovered dependant, and any check read and
   failed. An answered block, or a note not plan-blocked at its run, is exit 1.
7. **Read failed versus unread.** A refuted entry is exit 3 and wins over an unread one. Anything unread after two tries
   is `UNREAD` (exit 4), which also writes nothing; the lead does not spend its session key for it, and the entry goes
   on to *Automatic descope* and *Automatic retry* in the same pass, as a block with no claim does. The retried run
   confirms the claim and the close is tried again on its key, or on the same key after an identical re-block, ahead
   of the take-out. No wait is made for it: a wait `next` cannot see must never be made (ADR 0048), so the halt guard's
   wait clauses are not touched.
8. **The close is shown.** On the task note (`status: done`, `completed:`, `closed_replaced:` and a `## Closed
   (automatic)` entry naming each PR with its merge date, the run, the dependants covered and the undo), on the rollout
   (`## Notes` `close:` line; the report's `Closed:` line after `Descoped:`; the Completion log), and in the Run record
   as the engine's own act (`auto-close`). The task tree is removed, best-effort. No PR, branch or anchor is retired: a
   note holding `pr:` never reaches the close.
9. **One move undoes it**, on Lachy's word: "undo the close of [[task]]" to `/thread:repair`, which runs
   `close-replaced --undo --reason "<his words>"` before its Stops, since a finished or superseded rollout is the
   backlog arm's own case. It removes the close's records, sets `close_undone:` (the task never closes itself again)
   and writes one `## Repair input` line telling the planner the work does not replace the task. The verb picks one of
   three arms from the rollout note: **queue** (a live, unpaused rollout: back `plan-blocked`, then handed back,
   `handed-back via=retry`, his act), **paused** (a pause requested, drained or stamped: `plan-blocked`, nothing handed
   back; the reinstate's automatic retry re-enters it) or **backlog** (the rollout done, dropped, archived or
   superseded: a defer, back to the open backlog). The close itself never runs under a pause, in execute or in repair.
10. **How the Reflection reads it.** `score.py` counts each `auto-close` from the run's start to until in
    `notCounted.automaticClose` (an undone one included, as `automaticHandBack` counts an undone descope's hand-back);
    a closed task has no `merged` line, so it is no landed task and moves neither the rate's denominator, Throughput nor
    Quality. `grades.py` ends a closed task's episode `closed`, counted beside the rate and never in it, and out of
    `bySize`; a counted act still reads `bounced`. The ledger prices a wait an automatic close ended as
    `stalls/auto-close`.

## What stays as it was

The descope and its refusal (ADR 0035), the automatic retry, the Overtime and the take-out (ADR 0070), the halt
guard's wait clauses (i) to (iv), `lead-integrate.py`'s verdict (a claimed block still reads `autoRetry: true`: step
1.2's order puts the close first), and every plan-blocked row with no claim. A task only partly replaced is still
descoped or asked: the planners plan the remainder or block with `[]`, and nothing but landed work closes a task.

## Options rejected

- **The lead judging the feedback.** The lead reading a diagnosis that says "superseded" is one model's say-so on
  prose; the bar is two passes' structured claim plus mechanical checks.
- **Agreement of two runs** in place of two passes of one call. A later run reads the earlier run's feedback as
  authoritative, so it agrees by copying; the second pass of one call is told the rule does not apply.
- **A later run's own claim.** A retry whose two passes claim after an unclaimed first judged block would close on
  feedback that started as something else; only a first judged block opens one.
- **Equating a URL with `#N`, or a PR with its merge commit.** Only `gh` and `git` can tell they are one; normalising
  them would let two passes "agree" on different strings.
- **Retiring a held PR as the take-out does.** A task with a PR of its own has work in flight; closing it is a
  decision about that work, his.
- **Counting a close as a landing.** It merged nothing; counting it would lift Throughput and the Hands-off rate by work
  another task did.
- **Holding an unread entry behind a cool-down.** A cool-down is a wait the halt guard reads only through step 1.2's
  note; a wait it cannot see would read a stuck rollout as waiting. An unread close costs one retry run instead.
- **Writing `dropped`.** He dropped p49-2 by hand ("do not schedule it again") and marked p58-1 done; only `done` reads
  as landed (`_landed`), which is what lets a dependant start, and the work is in fact on the default branch.

## Known gaps

- **A task with no plan gate** whose agent finds the work landed (p58-1's exact shape) is not covered: only a planner
  claims. A follow-up names it.
- **A named PR later reverted** on the default branch still reads MERGED; only the planners' reading of the tree stands
  behind it.
- **The backlog-arm undo writes no Run-record line**, so a finished rollout's `notCounted.automaticClose` still counts
  the undone close.
- **The second pass runs on the same rung and model on the top rung**: still a second pass, with the rule lifted, but
  not a second model.
- **The two passes are separate dispatches, not blind ones**: the second still sees the first's diagnosis. What stands
  behind the claim is the lifted rule, the first-block rule and the mechanical checks.
