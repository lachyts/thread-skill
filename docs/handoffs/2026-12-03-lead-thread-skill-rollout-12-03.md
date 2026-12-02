---
thread: thread-skill
written: 2026-12-03
status: pending
launches: thread-skill-rollout-2026-12-03
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Lead the Thread Skill rollout of 3 Dec

A rollout launch (orient § 9, Fresh session): this doc briefs the lead of
`[[thread-skill-rollout-2026-12-03]]`, never a continuation of the orient session that wrote it.

## 1. Done and verified

- `/thread:orient Thread Skill` (2026-12-03) reshuffled the backlog into Phases 59 to 62. The phase notes are
  `Work/Phases/thread-skill-p59-…` to `thread-skill-p62-…` in the vault.
- The LC8 red that stopped every schedule on this repo from 2 Dec is fixed and proven: PR #519 merged at `29099c0`
  (the test now scrubs `GIT_TERMINAL_PROMPT`), and this rollout's own baseline capture was green on clean master at
  `29099c0` (`Baseline: none`). `[[thread-skill-p59-1-live-checkout-lc8-stays-green-in-a-full-fast-tier-run]]` is done.
- `/thread:schedule` wrote `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-03.md`: 24 tasks, parallel,
  `protocol_version: 5`, engine snapshot `370246282c4d` (the Green tip, 6 behind origin/master at the cut), verifier
  `THREAD_SKIP_SLOW=1 make test-fast`, completion verifier `make test`, ceiling 4. All 24 graded Ready; nothing was
  left out by the Pre-flight. `reconcile-rollout.py next --dry-run` reads the note.

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-03]]`, continuous. Nothing waits on Lachy.

## 3. Decisions settled

- The roadmap (Phases 59 to 62) is his: he answered "Write it" at the orient's gate.
- Calls made for him are in each task note's `## Decided for you` section and in the phase notes.
- No task carries a gate. `[[thread-skill-p60-3-a-month-set-to-cross-the-spend-line-is-asked-before-the-run]]` is
  stamped `plan_approval: required` only because its note quotes dollar amounts about the spend line itself; it
  buys nothing.
- `[[thread-skill-p61-3-the-primary-refresh-takes-a-run-lock]]` is this repo's half only. Its Chorus text is
  `[[chorus-machinery-names-the-installed-primary-refresh-and-its-run-lock]]`, not in this rollout.

## 4. Gotchas found the hard way

- The engine snapshot `370246282c4d` predates PR #519, so its own copy of `tests/live-checkout.test.sh` still has
  the old header. That does not matter to tasks: each worktree is cut from `origin/master`, which has the fix.
- The phantom gate (`[[thread-skill-p59-2-a-plan-bullet-naming-no-gate-kind-never-pauses-a-task]]`) is not fixed
  until p59-2 lands and goes live: a retry plan that lists its feedback after `### Gated inputs` can still pause a
  task as a gate with nothing to sign. If a task goes gate-pending on bullets that name no gate kind, that is this
  bug, not a sign-off.
- p59-3 and p59-4 both edit `skills/_shared/scripts/baseline-capture.py`; Integration serialises them.
- The 24 Nov rollout ran one task at a time by day: each task weighed 7 to 8.6 cores against a budget of 8.
  `rollouts.toml` now holds `weight.cores = 3` for this repo.

## 5. Suggested skills

`thread:execute` (the lead), `thread:status` and `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Lead the Thread Skill rollout of 3 Dec" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-03-lead-thread-skill-rollout-12-03.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: [[thread-skill-rollout-2026-12-03]] is written and runnable: 24 tasks of Thread Skill's Phases 59 to 62, parallel, all graded Ready, no gates, baseline green on clean master at 29099c0. Nothing has started. You are its lead.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-03.md
Suggested skills: thread:execute
Next move: /thread:execute [[thread-skill-rollout-2026-12-03]]
```
