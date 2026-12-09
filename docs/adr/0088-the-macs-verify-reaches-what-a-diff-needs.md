# 0088 — The Mac's verify reaches what a diff needs, CI keeps the rest

Date: 2026-12-09
Status: accepted, from Lachy's ruling of 2026-12-09, asked ahead at `/thread:schedule` and built by p64-8
(`thread-skill-p64-8-the-macs-verify-reaches-what-a-diff-needs`). Amends ADR 0073 d1 (the Fast tier's reach) and its
Consequences' five hubs; ADR 0084's Decided for you 1 (the light Mac verify) gains the Verifier line's second flag.
From the suite audit of 2026-12-07 (`docs/audits/test-suite-audit-2026-12-07.md`), ranked row 2.

## Context

The question put to him (Owner: his, how robust): how much may the Mac's verify leave to the required PR check and
master's full suite, which already run the full reach? His answer, whole:

> Narrow the Mac's run: the Mac runs only what a change directly needs plus a short smoke list; GitHub keeps the full
> reach; a weekly count of misses widens the smoke list by itself

The Mac's verify (`THREAD_SKIP_SLOW=1 make test-fast`, both Checkpoints and Integration) selected a median of 157 test
files over the audit's 70 master commits. Two things made it wide: the five hubs, whose HUB lines list every suite
that names them (`reconcile-rollout.py` alone reaches 135 files), and the walkers (the map's `** ALSO` line, 37
files), which ran on every diff. A narrow selection runs in 110 to 250 s; a wide one in 700 to 1,000. The PR check
(`make test (ubuntu-latest)`, three fast-tier shards) and master's full suite run the full reach anyway, so on the Mac
the wide reach mostly repeats them.

## Decision

**d1. The Mac reach.** The Mac's verify runs the **Mac reach**, opted into by the Verifier line's `THREAD_MAC_REACH=1`
(`CLAUDE.md`'s `Verifier:` is `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`). `tests/run.sh` passes `--mac` to
the selector in mode fast only. The PR check, master's full suite and the completion verifier (`make test`) keep the
full reach, so nothing leaves the gate: a break the Mac reach skips is found one CI round later.

**d2. One SMOKE list per hub.** Each `HUB` pattern in `tests/fast-tier.map` has one `<hub> SMOKE <test>...` line: the
few suites that drive the hub most directly. A diff that reaches a hub runs its SMOKE list on the Mac, never its HUB
list. Check (l) holds the lines: every HUB pattern has a SMOKE line and every SMOKE pattern a HUB line; each entry is a
collected test on disk, on its hub's HUB lists, and not SLOW.

**d3. The walkers run only when the diff adds or deletes a file.** The `** ALSO` entries (the tests that list a
directory) list the tree and read the contents of what they list: `tests/contracts/run-record-writers.test.mjs` greps
every script for its `_event(...)` kinds, `tests/contracts/refs.test.mjs` checks every ADR citation, and
`tests/test-jobs.test.sh` went red on this task's own content-only edit to `tests/run.sh`. A content-only diff can turn
a walker red as surely as an add. The ruling's trade-off is taken here: the Mac reach runs the walkers only when the
diff adds or deletes a file (a rename is both; a kept untracked path is an add), in the Mac reach and in the direct
tier alike, and on a content-only diff a walker's content check moves to the PR check, which runs every walker, one
CI round later. The weekly reading counts what that costs (d6's `walkers`).

**d4. The reach budget.** A Mac selection whose predicted cost is over `MAC_BUDGET`, 240 predicted seconds, becomes
the **direct tier**: per changed path, rule (1) with d3's walkers rule; else rule (3) evaluated only at the path itself
(the Mac branches: a hub gives its SMOKE list, a `READERS` name its readers lines, any other path its plain map
entries plus the tests that name it, less `FOREIGN-ONLY`), with d3's walkers rule and no pushed carriers; then rule
(5)'s runner closure. It is a subset of the Mac set. Its hubs are only the hubs placed at a changed path itself: a hub
reached through a pushed carrier is left out, since the direct tier never ran its SMOKE list. FULL stays FULL.

**d5. suite-ended records the selection.** `tests/run.sh` prints `== selection: <mac|direct|wide|full|only>, <K> test
files, predicted <S>s[, hubs <h>,...]` in modes fast, full and only. The verify's writers (`verify-slot.py`'s
recorded run and `lead-integrate.py`'s Integration verify) read it from the verifier's own section and record it on
`suite-ended` as `selection`; verify-slot also records the tree's sha when the tree is clean.

**d6. The weekly escape count widens a smoke list.** "A weekly count of misses widens the smoke list by itself." An
**escape** is a required PR check red on a sha whose Mac verify was green with reach mac or direct.
`lead-integrate.py check-red` writes a `check-red` line on merge-task's genuine-red path, naming the failing suites
from the red jobs' logs. A red roll-up check runs no tests, so its own log names none: it is read through the failed
jobs it needs, as `ci-headroom` reads one (one helper maps a required check to its jobs for both). Thread Skill's one
required check, `make test (ubuntu-latest)`, is such a roll-up over its three shards. The weekly Reflection's `smokeEscapes` block joins each check-red to its green verify and
attributes a failing test T to a hub in that verify's `selection.hubs` when T is on the hub's HUB list and off its
SMOKE list. Two escaping shas attributed to one hub in a week make `reflect.py smoke-widen` file a task that widens
that hub's SMOKE list. A failing test on the `** ALSO` line also counts in the block's `walkers`, whatever its
attribution: a walker is no hub, so no SMOKE list widens for it, and the count is d3's cost, read each week. The record
does not say whether the Mac ran that walker (a diff that added a file) and it went red on ubuntu alone, so the count
is an upper bound.

"By itself" is met with no ask to Lachy at any step: the weekly reading files the widen task unattended (ADR 0077 d1:
an undated task needs no approval), orient-all's grader folds it in like any filed task, and a rollout lands it
through the usual plan review, Checkpoints and Integration. He sees it only in the Reflection's step 17 report, or if
the grader finds a real question in it. The ruling named the outcome (the list widens with nobody asking him), not the
mechanism, and a filed task meets it one rollout later.

An unattended map edit was not chosen, for three reasons:

1. The weekly reading never edits code: that is `reflect.py`'s rule for slow-return and the size re-read, and the
   skill's "files bugs and lands agreed knobs, never a rule". The map is FULL code, and only a rollout's path runs the
   full suite at both Checkpoints and at Integration for its edit.
2. The attribution is read through today's map and cannot tell an ubuntu-only red from a true escape. The act needs
   the check a task carries first: T absent from the PR's Mac `== selection` run and red on its PR check.
3. ADR 0084 Decided for you 2's Slow tier return is the same shape: the weekly reading files the map edit as a task,
   and a dropped task keeps the reading quiet until new evidence.

If he meant an unattended map edit, a follow-up changes only `smoke-widen`'s act.

## Decided for you

Calls made in his place, each overturnable:

1. **The opt-in is an env on the Verifier line**, p54-8's precedent (`THREAD_SKIP_SLOW=1`). `tests/run.sh` takes `1`
   or empty and exits 2 on anything else, before any step, and unsets it for every suite. A running rollout keeps its
   stamped verifier until restamped, which fails wide.
2. **FULL stays FULL.** A changed path the map cannot place, or one that reaches a FULL path, runs the full suite on
   the Mac too.
3. **The cost model is the audit's fit**, verify ≈ 55 + 0.274 × shell local-s + 0.086 × node CI-s, applied to
   `tests/shard-weights.tsv` as it stands (`.sh` and `@merge-task-self-tests` count as shell, `.mjs` as node; an
   unweighted file costs its size times its kind's median seconds per byte, `tests/lib/shard.py`'s rule). p64-6's node
   rows sum to 1,641 s against the fit's 3,310 s, and the shell rows stand from p49-1 and sum to 4,143 s against the
   audit run's 5,421 s. Two models were measured: A, the audit's constants (node 0.086), and B, the node term rescaled
   to the fit's node total (0.086 × 3310 / 1641.3 = 0.1734). Against the Mac verifies recorded since p64-1, A is closer
   on every class and both over-predict under cap 8:

   | Verify | Observed | A | B |
   |---|--:|--:|--:|
   | p64-1's Checkpoint | 188.5 | 184 | 266 |
   | p64-7's two Checkpoints (one other run beside them) | 281–293 | 331 | 357 |
   | p64-5's three FULL Checkpoints without the Slow tier, cap 8, Mac alone | 468–471 | 811 | 955 |

   The constants are refit later from d5's recorded predicted seconds beside the measured seconds.
4. **SLOW suites are left out of the costing when the run leaves them out** (`--skip-slow`, under
   `THREAD_SKIP_SLOW=1`), and costed when it runs them.
5. **No weights means no prediction and no cut.** A missing weights file, a malformed row or a kind with no row gives
   `-` and the Mac set runs whole.
6. **A SMOKE entry must be on its hub's HUB list and must not be SLOW** (check (l)).
7. **The direct tier never drops a test the diff names directly**, keeps the walkers on adds, and may run over the
   budget.
8. **The direct header's hubs are only the hubs placed at a changed path itself** (d4). In 12 of the replay's 25
   direct-tier commits the Mac reach also held a hub reached only through a pushed carrier; under a header naming
   those, an escape there would blame a SMOKE list that never ran.
9. **The escape threshold is 2 distinct shas** in a week, for one hub.
10. **A dropped widen task keeps the reading quiet until a new escape**, slow-return's rule.

## Consequences

- The Mac's verify on a narrow diff runs the diff's direct tests, a hub's SMOKE list and, on an add, the walkers.
  `python3 tests/lib/fast-tier.py replay --count 70` over the audit's 70 master commits gives a median predicted cost
  of 219 s under model A (wide: 566 s) and 259 s under model B (`--node-coef 0.1734`; wide: 652 s), against the
  Verify's bound of 300 s. 25 of model A's FAST commits went to the direct tier.
- `tests/fast-tier.map` gains one SMOKE line per hub, and a new HUB line needs one (check (l)).
- Every Mac verify's `suite-ended` carries its reach, file count and predicted seconds, so the cost model can be
  refit, and each verify-slot run on a clean tree carries its sha, so it can be joined to its PR check.
- **Accepted risk, widening ADR 0073 d1.** A break is found by the PR check one CI round later (the slowest PR
  shard's p90 is 10.4 minutes) and needs a re-push when only one of these would have caught it on the Mac: a hub's
  wider HUB list, a walker on a content-only diff (d3's trade-off), a pushed carrier, or the direct tier's cut. The
  weekly escape count reads the first of these back into the SMOKE lists and counts the second (`walkers`); the others
  are named in the Reflection's cannotShow.
- The cost model ignores the critical path, so one long suite can be under-predicted.
