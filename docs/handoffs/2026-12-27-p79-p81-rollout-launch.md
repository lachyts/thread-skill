---
thread: thread-skill
written: 2026-12-27
status: pending
launches: thread-skill-rollout-2026-12-27-2
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Launch: the rollout of Phases 79, 80 and 81 (thread-skill-rollout-2026-12-27-2)

This doc briefs the lead of one parallel rollout. It is no continuation of the thread-skill thread: the session that wrote it (a `/thread:orient` of Thread Skill on 2026-12-27) reshuffled the project's open work, scheduled this rollout and handed it to a fresh lead, as Lachy chose at the reshuffle's gate ("Write it and run it").

## 1. Done and verified

- **The rollout note is written and runnable:** `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-27-2.md`. `protocol_version: 5`, `shape: parallel`, Engine snapshot `~/repos/tools/thread-skill-snapshots/411e88330be1` (cut from the Green tip), Project root `/Users/lachlants/repos/tools/thread-skill-rollout` (the rollout clone, at origin's `411e883` when this was written). `incomplete:` is cleared and there is no `start:` stamp.
- **Nine tasks are stamped** with `rollout:` and `scope:`: p79-1 to p79-4, p80-1 to p80-3, p81-1 and p81-2.
- **Pre-flight:** 9 graded Ready, no gate, nothing asked. Grade log pass `g-20261227T073509Z-7842fd`.
- **Baseline:** clean at `411e883`, no known failures. `verify-timeout` passed and the Repo check found nothing. Merge gate `make test (ubuntu-latest)`, covered by the verifier.
- **Settings as resolved at schedule:** parallel ceiling 4, review rounds 4, iterations 3, plan rounds 3 (all built-in); standing spend approval 600 USD (file defaults), 134 USD signed this month, no task with a spend gate; the ladder file reads (Opus `high`, then `xhigh`).

## 2. What remains

Run the queue to its end, then the completion ceremony. The note's `## Post-rollout` holds no item of its own.

At its close, one small thing beside the usual ceremony: `THREAD.md` § Resume instructions, step 6 ("For the next orient, filed and unscheduled") names tasks by the names they had before this reshuffle. They are scheduled now under Phases 79 to 82, so rewrite or drop that step when the close writes THREAD.md.

## 3. Decisions settled

- Each task's decided calls are in its own `## Decided for you` section. The ones most likely to be reopened: p80-1 lands a finished chain's commits by a PR merged with a merge commit, never a direct push; p80-2 gets its review from a Leg opened in the other checkout; p79-2 enforces its rule in the ranking script as well as the grading brief; p81-2 is a mode of handoff, not a new skill.
- **p79-4 puts nothing in the closing line's place.** The estate brief's copy of the line is p82-4's, on the serial chain, not this rollout's.
- **p81-1's dependency has landed** (Chorus PR #1168, 25 Dec 2026), so it can start at any time.
- **No gate is kept and no plan approval is stamped.** The gate sweep's hits (p79-1, "credential" and "Stripe") describe another task's gate and were dismissed.

## 4. Gotchas found the hard way

- **The fast tier runs in full when nothing has changed.** The clean-master run took 1473 s, with the Mac's load near 30 from other work.
- **Two notes share today's date.** `thread-skill-rollout-2026-12-27` (no `-2`) is the serial chain for Phase 82. It is running, works `~/.agents` and `~/repos/workspaces` in Chain copies, and shares nothing with the clone.
- **Shared files, different changes.** `gated_inputs.py` (p79-1, p79-3), `estate-dispatch.py` (p79-1, p79-4), `leg.py` and `legs.md` (p80-1, p80-2), `skills/handoff/SKILL.md` (p81-1, p81-2) and `CONTEXT.md` (p79-4, p81-2). They were not folded, so expect their Integrations to meet there.
- **The task notes' `**Repo:**` lines name the in-place checkout** (`~/repos/tools/thread-skill`). Every agent works its own worktree of the clone, never that checkout.
- **The file-sets are estimates** for p79-1, p79-2, p80-1 and p80-2, whose notes name no paths. They only break ties in the queue.

## 5. Suggested skills

- `thread:execute` to run the rollout; `thread:status` then `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Run the Thread Skill rollout of 27 December" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-27-p79-p81-rollout-launch.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: A /thread:orient of Thread Skill on 2026-12-27 reshuffled the project's open work and scheduled Phases 79, 80 and 81 as one parallel rollout, thread-skill-rollout-2026-12-27-2: 9 tasks, stamped and runnable, on Engine snapshot 411e88330be1, with its Project root the rollout clone you are launched in. You are its lead. Lachy approved the run at the reshuffle's gate. Master is green at 411e883, with no known failures. The note without the -2 is a separate serial chain, already running under its own Legs.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-27-2.md
Suggested skills: thread:execute (then thread:status and thread:repair if it stalls)
Next move: run /thread:execute [[thread-skill-rollout-2026-12-27-2]]
```
