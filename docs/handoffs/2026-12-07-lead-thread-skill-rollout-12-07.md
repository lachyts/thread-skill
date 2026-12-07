---
thread: thread-skill
written: 2026-12-07
status: pending
launches: thread-skill-rollout-2026-12-07
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Lead the Thread Skill rollout of 7 Dec

A rollout launch (orient § 9, Fresh session): this doc briefs the lead of
`[[thread-skill-rollout-2026-12-07]]`, never a continuation of the orient session that wrote it.

## 1. Done and verified

- `/thread:orient Thread Skill` (2026-12-07) wrote Phase 63 (`Work/Phases/thread-skill-p63-…` in the vault): six
  builds unbundled from the estate pass's findings of 4 Dec, each re-tested against master before it was written.
  Lachy approved the plan, and separately approved scheduling this rollout with a fresh lead.
- `/thread:schedule` wrote `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-07.md`: 7 tasks (p47-16 and
  p63-1 to p63-6), parallel, `protocol_version: 5`, engine snapshot `3de16073e6ac` (the Green tip, 0 behind
  origin/master at the cut), verifier `THREAD_SKIP_SLOW=1 make test-fast`, completion verifier `make test`, named
  re-run `bash tests/run.sh --only {tests}`, ceiling 4.
- All seven graded Ready, no decision of his and no gate. The baseline capture was green on clean master at
  `3de1607` (`Baseline: none`). The merge gate's one required check runs the fast tier, which the verifier covers.
  The repo check found nothing. `reconcile-rollout.py next --dry-run` reads the note.

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-07]]`, continuous. Nothing waits on Lachy.

## 3. Decisions settled

- The six Phase 63 tasks each reproduce their fault first, in a test against master; a fault a landed task already
  fixed is closed in the PR body by naming that PR, with its test kept.
- p63-3 is not stamped `plan_approval: required`: its only spend hits are the "$0" its own fix is about. It buys
  nothing.
- p63-4 and p63-5 both edit `skills/schedule/SKILL.md` and stay separate tasks (different fixes); Integration
  serialises them.
- p47-16 keeps its own `rung: opus-xhigh` and `scope: cross-cutting`. Its three dependencies have landed.

## 4. Gotchas found the hard way

- p47-16 was plan-blocked on 2026-11-28 after three plan rounds (its `## Plan-blocked feedback`). The grade read
  every gap there as technical and settled by the code: plan from that feedback, not from the title.
- A suite audit runs today in the in-place checkout (`~/repos/tools/thread-skill`), in its own session. It will
  file Speed-fix tasks; the next `/thread:orient Thread Skill --steer` joins them to this queue, where they go
  first (ADR 0084 d4). Nothing for the lead to do until they join.
- Three other hand sessions from the same orient are live (housekeeping here in place; one in
  `~/repos/workspaces`; one in `~/.agents`). None touches this clone.
- This schedule was first refused at § 0: two other projects' hand-written chain notes named no `surfaces:` and
  read as holding every checkout. Lachy approved one accurate `surfaces:` line on each
  (`chorus-away-rollout-2026-12-06`, `event-planner-scheduling-rollout-2026-12-07`). If a surface check refuses
  again, read its line before anything else, and never edit, run or drop those two notes.

## 5. Suggested skills

`thread:execute` (the lead), `thread:status` and `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Lead the Thread Skill rollout of 7 Dec" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-07-lead-thread-skill-rollout-12-07.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: [[thread-skill-rollout-2026-12-07]] is written and runnable: 7 tasks (p47-16 and Phase 63's six builds), parallel, all graded Ready, no gates, baseline green on clean master at 3de1607. Nothing has started. You are its lead.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-07.md
Suggested skills: thread:execute
Next move: /thread:execute [[thread-skill-rollout-2026-12-07]]
```
