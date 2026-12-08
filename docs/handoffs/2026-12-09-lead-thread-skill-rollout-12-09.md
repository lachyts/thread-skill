---
thread: thread-skill
written: 2026-12-09
status: pending
launches: thread-skill-rollout-2026-12-09
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Lead the Thread Skill rollout of 9 Dec

A rollout launch (orient § 9, Fresh session): this doc briefs the lead of
`[[thread-skill-rollout-2026-12-09]]`, never a continuation of the orient session that wrote it.

## 1. Done and verified

- The suite audit of 2026-12-07 (`docs/audits/test-suite-audit-2026-12-07.md`) filed Phase 64, "The Mac's verify
  fits its budget": eight Speed fixes, p64-1 to p64-8. Lachy confirmed scheduling and starting all ten tasks of
  this rollout with a fresh lead on 2026-12-09.
- `/thread:schedule` wrote `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-09.md`: 10 tasks (p64-1 to
  p64-8, then p39-13 and p46-9), parallel, `protocol_version: 5`, engine snapshot `5090448e9475` (the Green tip, 0
  behind origin/master at the cut), verifier `THREAD_SKIP_SLOW=1 make test-fast`, completion verifier `make test`,
  named re-run `bash tests/run.sh --only {tests}`, ceiling 4.
- All ten graded Ready, with no decision of his left open and no gate. The baseline capture was green on clean
  master at `5090448` (`Baseline: none`). The merge gate's one required check runs the fast tier, which the
  verifier covers. The repo check found nothing. The branch check is clear. `reconcile-rollout.py next --dry-run`
  reads the note: `0/10 merged, 10 queued`.

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-09]]`, continuous. Nothing waits on Lachy.

## 3. Decisions settled

- p64-8 was conversation-gated until today. Lachy ruled "Narrow the Mac's run": the Mac runs only what a change
  directly needs plus a short smoke list, GitHub keeps the full reach, and a weekly count of misses widens the
  smoke list by itself. His answer is on the task note under `## Decisions (asked ahead 2026-12-09)`. Build to
  it; the thresholds are the session's to settle from the audit's data.
- The order is the tasks' own `depends-on:` lines: p64-1 then p64-2; p64-3, p64-4, p64-5 one after another;
  p64-6 after p64-1 and p64-2; p64-7 (the phase's release) after p64-1 to p64-6; p64-8 after p64-2, p64-5 and
  p64-6. No task is Solo and none was folded.
- p39-13 and p46-9 are not Speed fixes. The Speed fix hold (ADR 0084 d4) gave each a `depends-on:` entry on
  p64-7, recorded under the note's `## Speed fix holds`, so they start once p64-7 lands.
- p39-13's two forks were decided by the grade, both technical, and are on its note under `## Decided for you
  (2026-12-09)`: the landing's round count takes only landing rounds, and a CI failure after a spent budget is
  ADR 0070's Overrun. Every edit of p39-13 lands in this repo; nothing is committed in `~/.agents`.
- No task is stamped `plan_approval: required`. The sweep's only hits were the word "budget" used for review
  rounds, the phase's own name and a 240-second reach budget: none names money.

## 4. Gotchas found the hard way

- p64-2, p64-6 and p64-8 edit `tests/fast-tier.map`, which is itself FULL: each of them runs the full suite at
  both Checkpoints and at Integration. Expect those three to verify slowly.
- p64-6 must wait for three green full-suite macOS master runs after p64-1 merges before it regenerates the
  weights. Checking that with `gh` is the task's own work, not a block.
- p64-3, p64-4 and p64-5 change `tests/run.sh` and `tests/lib/test-jobs.sh`, the runner every verify goes
  through. Each task verifies in its own worktree, and Integration is the one merger, so nothing extra is needed;
  if a verify behaves oddly right after one of them merges, read the runner's diff first.
- At the schedule's dry run the first start was held by the Mac's capacity, not by the queue: a task of
  `chorus-rollout-2026-12-04` held 3.8 of 12 cores and p64-1 weighed 8.4. It starts by itself once cores free.
- The baseline run took about 25 minutes because three other fast-tier runs shared the Mac. That slowness is
  what Phase 64 is for.
- The two serial chain notes of other projects (`chorus-away-rollout-2026-12-06`,
  `event-planner-scheduling-rollout-2026-12-07`) each carry one `surfaces:` line Lachy approved on 2026-12-07.
  If a surface check refuses, read its line before anything else, and never edit, run or drop those two notes.

## 5. Suggested skills

`thread:execute` (the lead), `thread:status` and `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Lead the Thread Skill rollout of 9 Dec" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-09-lead-thread-skill-rollout-12-09.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: [[thread-skill-rollout-2026-12-09]] is written and runnable: 10 tasks (Phase 64's eight Speed fixes, then p39-13 and p46-9 held until p64-7 lands), parallel, all graded Ready, no gates, baseline green on clean master at 5090448. Nothing has started. You are its lead.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-09.md
Suggested skills: thread:execute
Next move: /thread:execute [[thread-skill-rollout-2026-12-09]]
```
