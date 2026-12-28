---
thread: thread-skill
written: 2026-12-29
status: pending
launches: thread-skill-rollout-2026-12-29-2
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Launch: the rollout of Phase 83 (thread-skill-rollout-2026-12-29-2)

This doc briefs the lead of one parallel rollout. It is no continuation of the thread-skill thread: the session that wrote it (a `/thread:orient` of Thread Skill on 2026-12-29) reshuffled the project's open work, scheduled this rollout and handed it to a fresh lead, as Lachy chose at the reshuffle's gate ("Write it and run it").

## 1. Done and verified

- **The rollout note is written and runnable:** `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-29-2.md`. `protocol_version: 5`, `shape: parallel`, Engine snapshot `~/repos/tools/thread-skill-snapshots/d0f013b3601a` (cut from the Green tip), Project root `/Users/lachlants/repos/tools/thread-skill-rollout` (the rollout clone, at origin's `0dfcef8` when this was written). `incomplete:` is cleared and there is no `start:` stamp.
- **Seven tasks are stamped** with `rollout:` and `scope:`: p83-1 to p83-7. p83-1 is `cross-cutting`, the rest `single-file`.
- **Pre-flight:** 7 graded Ready, nothing asked. Grade log pass `g-20261228T213130Z-86fd34`.
- **Baseline:** clean master is green at `0dfcef8`, no known failures. That run left out the 13 slow suites, as the verifier's flag does; the completion verifier (`make test`) runs them.
- **Checks on the note:** `verify-timeout` passed and the Repo check found nothing. Merge gate `make test (ubuntu-latest)`, covered by the verifier.
- **Settings as resolved at schedule:** parallel ceiling 4, review rounds 4, iterations 3, plan rounds 3 (all built-in); standing spend approval 600 USD (file defaults), 134 USD signed for December, no task with a spend gate; the ladder file reads (Opus `high`, then `xhigh`).

## 2. What remains

Run the queue to its end, then the completion ceremony. The note's `## Post-rollout` holds no item of its own.

At its close, one small thing beside the usual ceremony: in `THREAD.md` § Resume instructions, the newest block (`From 2026-12-29`) went out of date with this reshuffle. Rewrite these steps when the close writes THREAD.md:

- Step 1 says no Thread Skill rollout runs; this one does.
- Step 2 names the suite audit as next by hand. It was dropped: the full suite now takes 1,129 to 1,187 s, under its 1,200 s budget.
- Step 3's p82-5 is on the serial chain now. Its parallel-wait follow-up is not ready: it waits on `chorus-followup-a-halted-lead-at-rest-no-longer-holds-its-row`.
- Step 7 lists tasks by the names they had before the reshuffle. All but the flake (`thread-skill-followup-flake-8a4af27444`, still loose) are now in Phase 82 or 83.

## 3. Decisions settled

- Each task's decided calls are in its own `## Decided for you` section, where it has one. The ones most likely to be reopened:
  - p83-7: the macOS shards stay part of the check before code goes live; only the re-asking changes.
  - p83-1: his ruling holds in Animately's unattended backlog run too, and orient-all shows him a task he asked for before it drops or starts it.
  - p83-2: print the bind-run command whole, the run id its only blank; do not teach it `--rollout`.
  - p83-5: keep the git blame results between runs; do not sweep fewer landings.
- **p83-1 amends thread-skill ADR 0071 only.** The matching amendment to Animately ADR 0016 is p82-8's, on the serial chain, not this rollout's.
- **No gate is kept and no plan approval is stamped.** The gate sweep's hits (p83-3, "credential"; p83-7, "budget") describe a past gate and a re-run count, and were dismissed.

## 4. Gotchas found the hard way

- **The Green tip is stuck at `d0f013b`.** Master's last three red runs had no failing test, only macOS shards that never got a runner. That is what p83-7 fixes, so it goes first (`priority: high`). Until a push goes green, newer merges are not live on the Mac.
- **The fast tier runs in full when nothing has changed.** The clean-master capture took about 30 minutes on a busy Mac, about 5 of them waiting for a verify slot.
- **Two notes share today's date.** `thread-skill-rollout-2026-12-29` (no `-2`) is the serial chain for Phase 82. It is on the Stage's Waiting list, works `~/.agents` and `~/repos/workspaces` in Chain copies, and shares nothing with the clone.
- **Shared files, different changes.** p83-2 and p83-3 both edit `skills/execute/SKILL.md`; p83-2 and p83-4 both edit `reconcile-rollout.py`. They were not folded, so expect their Integrations to meet there.
- **Every agent works its own worktree of the clone**, never the in-place checkout `~/repos/tools/thread-skill`, whatever a task note's repo line says.
- **The file-sets are estimates.** They only break ties in the queue.

## 5. Suggested skills

- `thread:execute` to run the rollout; `thread:status` then `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Run the Thread Skill rollout of 29 December" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-29-p83-rollout-launch.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: A /thread:orient of Thread Skill on 2026-12-29 reshuffled the project's open work and scheduled Phase 83 as one parallel rollout, thread-skill-rollout-2026-12-29-2: 7 tasks, stamped and runnable, on Engine snapshot d0f013b3601a, with its Project root the rollout clone you are launched in. You are its lead. Lachy approved the run at the reshuffle's gate. Clean master is green at 0dfcef8, with no known failures. The note without the -2 is a separate serial chain that runs under its own Legs.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-29-2.md
Suggested skills: thread:execute (then thread:status and thread:repair if it stalls)
Next move: run /thread:execute [[thread-skill-rollout-2026-12-29-2]]
```
