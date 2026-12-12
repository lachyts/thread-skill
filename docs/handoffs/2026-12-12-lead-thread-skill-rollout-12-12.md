---
thread: thread-skill
written: 2026-12-12
status: pending
launches: thread-skill-rollout-2026-12-12
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Lead the Thread Skill rollout of 12 Dec

A rollout launch (schedule step 8's Execute handoff): this doc briefs the lead of
`[[thread-skill-rollout-2026-12-12]]`, never a continuation of the session that wrote it.

## 1. Done and verified

- `/thread:schedule --tasks thread-skill-ruling-c-holds-only-work-that-writes-the-plugins-own-repo` wrote
  `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-12.md`: one task, parallel, `protocol_version: 5`,
  engine snapshot `19f840a0c9c0` (the Green tip, 0 behind origin/master at the cut), verifier
  `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`, completion verifier `make test`, named re-run
  `bash tests/run.sh --only {tests}`, ceiling 4.
- The task graded Ready, with no decision of Lachy's open and no gate (the gate sweep is empty). The merge gate's
  one required check (`make test (ubuntu-latest)`) runs the fast tier, which the verifier covers. The repo check
  found nothing. The branch check is clear. `reconcile-rollout.py status` reads the note: `0/1 merged, 1 queued`.
- The baseline capture on clean master at `19f840a` ended green: `## Known baseline failures` is `none`.

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-12]]`, continuous. Nothing waits on Lachy.

## 3. Decisions settled

- Why it runs alone: the thread waits on it. Five Thread Skill tasks whose work is in other checkouts (p66-4,
  p66-5, p66-7, p36-22, p36-23) cannot be chained until `serial-chains.py` stops sending every task filed under
  Thread Skill to the session lane through the project's `Local:` line. Lachy picked "Run them unattended" for
  them on 11 Dec; this task is what makes that possible. Do not schedule those five from the lead: once this
  lands, `/thread:orient Thread Skill --steer` does.
- The task's one graded call is on its note under `## Decided for you (2026-12-12)`: a member that declares
  surfaces or a `## Launch` **Repo:** naming only other checkouts is chained like any serial task. The note's
  **Keep** list holds the limits: with no declared surface the plan still fails closed, ADR 0074 d3 still holds
  a row to the checkout it launches from, and `execution-fit.md` § Rulings (c), `serial-chains.py`'s header and
  the code say one thing after the change, with an ADR 0040 amendment when the ruling's wording has to change.
- Scope is `cross-cutting` (the planner, the fit doc, a test and perhaps an ADR), so it passes the plan gate.
- The Pickup sweep joined nothing: `thread-skill-followup-retire-the-lead-key-from-the-parsers` waits on two
  conditions outside any run, and `agent-stable-p2-5-suite-baseline-and-practice-audits` names no repo here.

## 4. Gotchas found the hard way

- The task note's `## Launch` **Repo:** and its `surfaces:` name the in-place checkout
  (`~/repos/tools/thread-skill`). Its `## Notes` opens with a `Rollout run (lead, 2026-12-12)` line telling its
  agent to work only in its worktree of the rollout clone.
- `tests/fast-tier.map` is itself FULL: edit it only when a check names a missing line. A new test in
  `tests/serial-chains.test.sh` needs no map line; a new test file would.
- The baseline run took about 15 minutes. An earlier launch of it was cut by a Login move and left nothing behind.
- The rollout clone still holds a locked worktree of the last rollout
  (`.claude/worktrees/thread-skill-p66-3-…`) and an older `fast-tier-adr` one. Neither is this rollout's.
- The Login that wrote this (fauxmuse) reached its monthly spend line at 16:37 on 12 Dec; a Fable call refused
  for allowance runs on Opus and is logged, never a stop.

## 5. Suggested skills

`thread:execute` (the lead), `thread:status` and `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Lead the Thread Skill rollout of 12 Dec" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-12-lead-thread-skill-rollout-12-12.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: [[thread-skill-rollout-2026-12-12]] is written and runnable: one task, thread-skill-ruling-c-holds-only-work-that-writes-the-plugins-own-repo (cross-cutting, graded Ready, no gates, no dependencies), parallel. The baseline on clean master at 19f840a is green. Nothing has started. You are its lead.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-12.md
Suggested skills: thread:execute
Next move: /thread:execute [[thread-skill-rollout-2026-12-12]]
```
