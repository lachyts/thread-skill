# 0050 — A red that a second full run clears is a Flake

Date: 2026-10-21
Status: accepted. Ruled with Lachy in the re-grill of PR #202 (ADR 0048's audit). Amends ADR 0030 decision 3's Integration verify, which reads any red as red. Built by p29-9 (2026-10-27).

## Context

In `chorus-rollout-2026-10-18`, 6 of 9 Integration suites the lead ran failed on one timing test outside every diff, under load. Each red cost another full suite (20 to 50 minutes), and conflict Integrations that chased such reds took about 17 hours across three tasks; one integrator (p84-8) wrote a fix for the timing test inside its own task. Execute has no notion of a flaky test: a red is a re-verify or a set-aside. Its two neighbours do not cover it: a known baseline failure (schedule § 2.6's manifest) is a test already red on a clean `main`, which execute's green criterion already allows for (no new failures beyond the manifest), so it is never a Flake candidate; merge-task's `infra_flake_rerun` re-runs a remote CI job only when every failed step is setup, never a named test. ADR 0049's Away cap makes such reds rarer, not impossible.

## Decision

**When any verifier run in a rollout (a task call's, an integrator's, the lead's Integration verify or a RACE re-verify) is red only on named tests the task's diff does not touch, those tests are re-run first: if any fails again, the verify is red at once. If they pass, the full suite runs exactly once more on the same tree to rule out a leak or an order dependence; green, and each test that failed the first run is a Flake: logged, and filed as a follow-up for its repo, never fixed inside the task. A red full run is red.**

- For a RACE re-verify (ADR 0046) the diff is the merged task's.
- **A red that names no failing test is never a Flake.** A timeout, or a lint, typecheck or build step, is red; a timeout is also logged as load (ADR 0051).
- A failing test the diff touches is red, as today.

How p29-9 built it:

- **Placement by test file.** A failing test is placed in a test file (pytest's `path::name` before the `::`, else the whole id), and "the diff touches it" means that file is in the task's diff. A test that cannot be placed (a spec name, a path outside the tree), a red that names none, or more failures than the parser reads (50) is red at once. The agents read their diff the same way.
- **`named_rerun:`.** The lead's verifies (`lead-integrate.py verify --diff-base`) re-run by name through the rollout's optional `named_rerun:` command, `{tests}` replaced by the shell-quoted tests; `/thread:schedule` stamps it from the project `CLAUDE.md`'s `Named re-run:` line and reads it back with the lead's own reader (`verify-timeout`), so a command the lead would refuse never reaches a runnable note. With none declared, the lead's red stays red; the engine's agents use the repo's own runner either way.
- **The deadline cap.** Each Flake-check run (the named re-run, the confirming run) gets the verify's own `--timeout`, capped so the whole `verify` ends inside the lead's two-hour harness bound less its 600-second margin; no time left is red.
- **`suite-timeout`.** A deadline in any of the runs is red and is logged to the Run record as load (`suite-timeout`, ADR 0051); each Flake is a `flake` event and a line on one follow-up task per repo and test (`<project>-followup-flake-<h>`). With p29-10's `verify --rollout` suite record beside it, a Flake's suite ends green and a deadline in either Flake-check run ends it `timeout`.
- **The Heat hold (estate ADR 0009 d5).** A heat stop in the named re-run or the confirming run is no verdict, as in the first run: `verify` goes back in line and reruns every step, the Flake check included, so the failing tests are always the last pass's first run's.

## Considered options

- **Re-run only the failing tests, alone, as the proof** (ruled first, then changed in the round-3 review the same day): rejected. A test the task's change leaks state into, or makes order-dependent, fails in the full suite and passes alone, so the break merges as a Flake and keeps passing alone at every later Integration. The named re-run now only decides fast that a red is real; the full run proves a Flake.
- **A full run straight away** (ruled in round 3, then changed in the simplify round, 2026-10-22): rejected. A real red that fails again on its own named tests would pay a whole suite to find out.
- **A quarantine list** each repo's Integration verify ignores, like the known-baseline-failures manifest but for tests green on a clean `main`: rejected. Faster, but a listed test can hide a real break for as long as it stays listed.
- **Red is red, and fix flakes at the source** (the Away cap, Chorus P86): rejected as the whole answer. Both reduce flakes; neither ends them, and every one left costs a suite.

## Consequences

- An intermittent real failure can pass its one re-run and merge. A real red costs only its named re-run; a Flake costs one extra suite, against the open-ended chase it replaces. The Flake log is where it shows up again, and a test logged as a Flake twice is the repo's to fix.

## Amendment, 2026-12-03 (p59-3): a baseline capture confirms a red alone before it stops a schedule

**Context.** Since p47-18, schedule's baseline capture (step 2.6) stops the run when clean main is red and its output names no test id the reader knows. This repo's shell suites print `<file>: FAILED (Ns)` and `FAIL - …`, which the reader does not read as ids, so every shell-suite red here was such a stop. One flaky case (`tests/live-checkout.test.sh` LC8, first seen on 24 Nov) stopped two schedules in a row on 2 Dec, and no parallel rollout could be written on the repo until someone fixed it by hand. The capture had no Flake check of its own.

**Decision.** When the capture's verifier is red, names no test id, and the harness's own final failure list places every failed suite in a test file, each file is run once more alone, inside the same `lead-integrate.py verify` (`--alone-rerun`): the same detached tree, the same verify slot, the same step env. Every file green alone: the capture's status is `flake`, the schedule goes on, the files are held in the rollout's baseline by their file and logged in the `## Flake log` of the follow-up a task's Flake of that file would use (`reconcile-rollout.py record-baseline`, schedule step 6). Anything else: the stop stands, and its line now names the file and its `FAIL - ` test where the record holds them. The check can only turn a stop into a Flake; every doubt leaves the stop standing. A named, uncut red is still the baseline and never re-run (p51-2), and a truncated red still stops.

**Why alone-as-proof here, when it was rejected for Integration.** The first considered option above stands for a verify that merges: a test the task's change makes order-dependent passes alone, and the break would merge. Nothing merges on a capture. Its tree is clean main, there is no task diff to leak state, and the alternative is no schedule at all on the repo for as long as one test flakes. So the capture takes the cheap proof and no confirming full run, which would double a run that already takes a verify slot for the whole suite.

**The contract, and what backs it.**

- **The `Named re-run:` contract.** The project's declared command is handed one test file in `{tests}`, never a test id. It must run that file and exit non-zero when it runs nothing (schedule § 2.5, CONTEXT.md's Named re-run).
- **The ran-proof.** A re-run is green only when it exits 0 and its own output holds the harness's `<file>: ok (<N>s)` line, so a runner that reads the file as a name filter and exits 0 on no match is never confirmed. What remains is a command that prints that exact line without running the file: the contract's to prevent. The cost: a repo whose `Named re-run:` runs a file outside the harness (say `bash {tests}`) is never confirmed and keeps the stop.
- **The section by offsets.** The check reads the verifier step's own output by the byte offsets `verify` took around the step, never by finding markers in text, so a suite that echoes a whole verify section cannot move what is read.
- **The tail rule.** The failure list counts only when it is the output's tail: after its last item, only blank lines and make's own line for an exit of 1. A list followed by anything else, or a run that exited 128 or more, is not confirmed.
- **The file cap and the first-red end.** At most 5 files are re-run (`ALONE_FILES_MAX`, a judgement the weekly Reflection can move), one unplaced label refuses the whole check, and the check ends at the first file red again, so a broken shared helper frees the slot at once.
- **The record that starts unfinished.** `<out>.alone.json` reads `why: "signal"` from the moment the verifier step starts, and each file `rc: null` until it has run; one predicate (`alone_green`) reads it, and a record cut mid-check is never green.

**Consequences.**

- **At the capture.** The lead's Integration verify routes on its rc and subtracts no baseline, so a file that is deterministically red in the full run and green alone (an order dependence already on main) goes on at the capture and is then red at every Integration whose run reaches it. What catches it: that Integration red, and the second `(baseline)` line, from the next schedule or `--regenerate`, which makes the follow-up priority high and the repo's to fix. Making Integration subtract the held file would be a wider change to this ADR's decision.
- **A held file is coarser than a test id.** Its baseline line tells every agent the whole file may be red; the line carries the first `FAIL - ` name as its reason, never as a key.
- **No `flake` Run-record event** for a baseline Flake: the kind is a task's. The follow-up's Flake log line is the record, and the twice rule works from it.
- **At Integration, on this repo.** The check is live here through one new `CLAUDE.md` line, `Named re-run: \`bash tests/run.sh --only {tests}\``, and that line is also the Flake check's named re-run. Future thread-skill rollout notes carry `named_rerun:`. Node reports a plain exit-code script, and any node test file that fails at load, by its repo-relative path, which the reader takes as an id and places in that file. When the file is outside the task's diff, the lead's Integration verify and RACE re-verify go from `no-named-rerun` (red at once) to the full check: `bash tests/run.sh --only <file>` and, when that is green, one confirming verifier run on the same tree and slot (954 s in the 2 Dec capture, when the fast tier read as the full suite); green there is a Flake and rc 0. That is this ADR working as designed, on a repo that had declared no named re-run. Unchanged: a shell-suite red (`unnamed`), a red that also names a spec test name (`unplaced`), and a named re-run that fails again (red, no confirming run). Notes already written carry no `named_rerun:`.
