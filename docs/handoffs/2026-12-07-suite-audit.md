---
thread: thread-skill
written: 2026-12-07
status: pending
model: opus
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill`

## 1. Done and verified

- `/thread:orient Thread Skill` ran on 2026-12-07 and Lachy approved its plan (five workstreams). This doc starts
  workstream 2, the suite audit. Nothing of the audit itself has run.
- The breach it answers is on the task note: the full suite's week's median 1238.5 s against a 1200 s Suite budget,
  and the integration suite's 706.1 s against 300 s (`~/repos/obsidian/Work/Tasks/thread-skill-suite-audit-2026-11-30.md`).

## 2. What remains

1. Run the `suite-audit` skill on this repo, for the task `thread-skill-suite-audit-2026-11-30`: one timed full run,
   its three read-only agents, the report in `docs/audits/`, and a phase of Speed-fix tasks ready for
   `/thread:schedule`.
2. The timed full run loads the Mac. It is daytime: offer it through `wait_for_away` first, as the Stage's rule for a
   hand session says, and run it when he answers Run now or once he is Away.
3. File the audit's tasks as its skill says. Do not schedule or start a rollout for them: the parallel rollout of
   Phase 63 is held (see Gotchas), and the next `/thread:orient Thread Skill --steer` takes the Speed fixes in, first
   in the queue (ADR 0084 d4's hold).
4. Close with `/thread:close`.

## 3. Decisions settled

- Speed fixes go first (the project's Priorities card; ADR 0084 d4). The audit and the rollout were approved to start
  together.
- Opus for this session: it repeats the `suite-audit` skill's recipe.

## 4. Gotchas found the hard way

- `tests/run.sh` fails on a `__pycache__` or on any edit or commit to the checkout mid-run. Other sessions land
  handoff docs and close-outs in this repo today, and landing fast-forwards this checkout, so take the timed run on a
  settled commit as the skill's verify-slot step does, and re-run it if the tree moved under it.
- This primary checkout is the live plugin. It carries an uncommitted `THREAD.md` edit and a staged deletion of
  `docs/handoffs/2026-12-03-lead-thread-skill-rollout-12-03.md` that are not this session's: leave both.
- The Phase 63 rollout is not running. Schedule § 0 refused it because two other projects' hand-written chain notes
  (`chorus-away-rollout-2026-12-06`, `event-planner-scheduling-rollout-2026-12-07`) declare no `surfaces:` and read as
  holding every checkout. That is with Lachy; do not edit, run or drop those notes.

## 5. Suggested skills

`suite-audit`, then `thread:close`. `writing-lean-tests` only if a task's wording needs it.

## 6. Paste-ready prompt

```
You're continuing "Thread Skill: the suite audit" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill — launch the session there; a cd from another launch directory is reset.
Model: opus — repeats the suite-audit skill's recipe (~/.agents/skills/suite-audit/SKILL.md). Named opus and you are on Fable: say so in your first line.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-07-suite-audit.md — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: Lachy approved the Thread Skill orient's plan on 2026-12-07; this is its suite-audit workstream. The full suite's weekly median (1238.5 s) and the integration suite's (706.1 s) are past their Suite budgets. Nothing of the audit has run yet. The Phase 63 parallel rollout is held at schedule § 0 by two other projects' chain notes, which are Lachy's to settle.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-suite-audit-2026-11-30.md
Suggested skills: suite-audit, then thread:close
Next move: run the suite-audit skill for that task. Offer its timed full run through wait_for_away first (it is daytime and the run loads the Mac). File the audit's Speed-fix tasks as the skill says, but schedule and start nothing: the next /thread:orient Thread Skill --steer takes them in. Leave the checkout's uncommitted THREAD.md edit and staged handoff-doc deletion alone.
```
