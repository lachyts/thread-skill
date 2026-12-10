---
thread: thread-skill
written: 2026-12-11
status: pending
launches: thread-skill-rollout-2026-12-11
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Lead the Thread Skill rollout of 11 Dec

A rollout launch (orient § 9, Fresh session): this doc briefs the lead of
`[[thread-skill-rollout-2026-12-11]]`, never a continuation of the orient session that wrote it.

## 1. Done and verified

- `/thread:orient` (the reshuffle of 2026-12-11) wrote Phase 65 ("A rollout ends live and never doubles its own
  work") and Phase 66 ("Orient and review stop misreading"), and joined review follow-ups to Phases 36 and 47.
  Lachy confirmed the reshuffle on its Board, card by card.
- `/thread:schedule --regenerate --tasks …` wrote `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-11.md`:
  14 tasks, parallel, `protocol_version: 5`, engine snapshot `2d07ee13b7e7` (the Green tip, 0 behind origin/master
  at the cut), verifier `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`, completion verifier `make test`,
  named re-run `bash tests/run.sh --only {tests}`, ceiling 4.
- All 14 graded Ready, with no decision of his left open and no gate. The merge gate's one required check
  (`make test (ubuntu-latest)`) runs the fast tier, which the verifier covers. The repo check found nothing. The
  branch check is clear. `reconcile-rollout.py status` reads the note: `0/14 merged, 14 queued`.
- The baseline capture on clean master at `2d07ee1` ended `flake`: `tests/landing-loop.test.sh` was red in the
  full run (`case 19 pending: cut`) and green alone. The note's `## Known baseline failures` holds it by file, and
  its follow-up is `[[thread-skill-followup-flake-011493e8c1]]` (filed by `record-baseline`).

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-11]]`, continuous. Nothing waits on Lachy.

## 3. Decisions settled

- No task depends on another, none is Solo and none was folded. Row 1 is `chorus-p134-1` (a Chorus-phased task
  whose work is in this repo): Chorus's serial chain waits on it (`chorus-p134-2`, on
  `chorus-rollout-2026-12-11`'s Waits on), so it ranks first. The rest follow phase and task number.
- Every lead is Fable on Lachy's word of 10 Dec 2026 (the task note of `chorus-p134-1` quotes him). Its one
  graded call, "leave old `lead=` stamps unread", is on its note under `## Decided for you (2026-12-11)`.
- p65-1 (a rollout's completion runs the repo's release step) writes its ADR first. The sweep's "release to
  production" hits on its note describe the feature, not an act of the task: a fixture rollout releases nothing,
  so no gate was stamped (recorded on its note under `## Decided for you`).
- p66-3 is thread-skill's half of a task cut in two at the reshuffle: it commits only in this repo. Its other
  half, p66-4, writes `~/.agents` and waits on it; it is not in this rollout.
- No task is stamped `plan_approval: required`. The sweep's other hits were "budget" for a review round and
  "credits" for seconds in the suite audit: none names money.
- Scope: rows 1, 3, 7 to 11 and 13 are `cross-cutting` (more than one file of engine or skill text), so they pass
  the plan gate; the rest are `single-file`.

## 4. Gotchas found the hard way

- Seven task notes carry a `## Launch` **Repo:** naming the in-place checkout (`~/repos/tools/thread-skill`).
  Each now opens its `## Notes` with a `Rollout run (lead, 2026-12-11)` line telling its agent to work only in its
  worktree of the rollout clone.
- Same-file pairs kept apart, each a different change, so expect Integration to merge `main` in for the later
  one: rows 1 and 10 (`skills/execute/scripts/reconcile-rollout.py`), rows 2 and 3
  (`skills/execute/scripts/leg.py`), rows 7 and 8 (`skills/execute/SKILL.md`), rows 7 and 9
  (`skills/schedule/SKILL.md`).
- Rows 7, 8 and 9 edit a `SKILL.md`: `tests/fast-tier.map` check k and the prose-id (`$Id$`) contracts apply,
  and `tests/fast-tier.map` is itself FULL, so edit it only when a check names a missing line.
- p66-6 corrects one report, `docs/audits/test-suite-audit-2026-12-07.md`. Its note lists more than 20 claims with
  their lines; it is docs only.
- At the schedule's dry run the Mac's capacity allowed 3 starts and `chorus-rollout-2026-12-10` held 2 of them,
  so the first starts may trickle by day. They start by themselves as room frees.
- The baseline run took about 20 minutes, most of it waiting on a verify slot.
- The primary checkout (`~/repos/tools/thread-skill`) carries one uncommitted line: the consumed status on
  `docs/handoffs/2026-12-09-lead-thread-skill-rollout-12-09.md`. It is the last lead's mark, not yours to land.

## 5. Suggested skills

`thread:execute` (the lead), `thread:status` and `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Lead the Thread Skill rollout of 11 Dec" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-11-lead-thread-skill-rollout-12-11.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: [[thread-skill-rollout-2026-12-11]] is written and runnable: 14 tasks (chorus-p134-1 first, then the Phase 36 and 47 follow-ups, Phase 65 and Phase 66's thread-skill-repo tasks), parallel, all graded Ready, no gates, no dependencies. The baseline on clean master at 2d07ee1 holds one flaked file (tests/landing-loop.test.sh). Nothing has started. You are its lead.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-11.md
Suggested skills: thread:execute
Next move: /thread:execute [[thread-skill-rollout-2026-12-11]]
```
