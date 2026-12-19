---
thread: thread-skill
written: 2026-12-19
status: pending
launches: thread-skill-rollout-2026-12-19
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Launch: the rollout of Phases 72 to 75 (thread-skill-rollout-2026-12-19)

This doc briefs the lead of one parallel rollout. It is no continuation of the thread-skill thread: the session that wrote it (a `/thread:orient` of Thread Skill on 2026-12-19) reshuffled the project's open work, scheduled this rollout and handed it to a fresh lead, as Lachy chose at the reshuffle's gate ("Write it and run it").

## 1. Done and verified

- **The reshuffle is written.** Five phase notes, `Work/Phases/thread-skill-p72…` to `thread-skill-p76…`, with their tasks renamed to `thread-skill-p7x-N-…` in `~/repos/obsidian/Work/Tasks/`.
- **The rollout note is written and runnable:** `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-19.md`. `protocol_version: 5`, `shape: parallel`, Engine snapshot `~/repos/tools/thread-skill-snapshots/debf871184d4` (sha `debf871184d46c883ba5aa26315c44276ef5aa30`, cut from the Green tip), Project root `/Users/lachlants/repos/tools/thread-skill-rollout` (the rollout clone, fast-forwarded to origin's `21c9e1a`). `incomplete:` is cleared and there is no `start:` stamp.
- **Seventeen tasks are stamped** `rollout: "[[thread-skill-rollout-2026-12-19]]"` with their `scope:`: p72-1, p72-2, p72-3, p72-4, p72-5, p72-7, p72-8, p73-1, p73-2, p74-1, p74-2, p74-3, p74-4, p75-1, p75-2, p75-3, p75-4.
- **Pre-flight:** 18 graded (17 Ready, 1 One call), the One call answered and recorded on p72-1, one task left out (p72-6, below). Grade log pass `g-20261218T215524Z-aa7ccd`.
- **Verifier and gate:** `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`; completion verifier `make test`; named re-run `bash tests/run.sh --only {tests}`. Merge gate `make test (ubuntu-latest)`, covered by the verifier. Baseline capture green at `21c9e1a`, so the note records no known baseline failures. `verify-timeout` passed, and the Repo check found nothing on `lachyts/thread-skill@master`.
- **Settings as resolved at schedule:** parallel ceiling 4, review rounds 4, iterations 3, plan rounds 3 (all built-in); standing spend approval 600 USD (file defaults), 49 USD signed this month, no task with a spend gate; the ladder file reads.

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-19]]` from the Project root above. Execute's own entry checks, queue order and gates decide the rest; nothing here overrides them.

## 3. Decisions settled

- **p72-1** (the daily Stops pass signing a repeat sign-off): Lachy's answer is "Yes, if it can be undone", recorded in its `## Decisions (asked ahead 2026-12-19)`.
- **Decided for him at schedule**, each a `## Decided for you (2026-12-19)` bullet in its note: p72-3 (the first `read_keys` line is written once the fix is live), p72-4 (a rollout the Stops pass schedules is stamped to start), p73-1 (a public project is marked by a project-note key, set when live), p73-2 (the Chorus board's `--by` is a Chorus follow-up).
- **p74-2** (the land carrier's deadline test on a slow runner) was raised to `priority: high`: it is the fix for master's red macOS shard.
- **No gate is kept and no plan approval is stamped.** The gate sweeps' hits were all quoted text or the rule a task builds, and each was dismissed.

## 4. Gotchas found the hard way

- **Left out: `thread-skill-p72-6-needs-you-carries-a-stage-sign-in-hold`.** It waits on `chorus-p147-2-the-stage-publishes-its-sign-in-holds` (Chorus, open, on no live rollout). It is unstamped and listed under the note's `## Waits on`; do not pull it in.
- **Master's full suite.** Run 50013076445 on `21c9e1a` went red on macOS shard 3/4 at `tests/land-carrier.test.sh` C11 (a), and that shard was being re-run when this doc was written. The Green tip is still `debf871`. p74-2 is the fix.
- **Seven notes name the in-place checkout** (`~/repos/tools/thread-skill`) in a `## Launch` or `Cwd:` line: p72-5, p72-8, p74-2, p74-4, p75-2, p75-3, p75-4. Each carries a "Rollout run (lead, 2026-12-19): read this first" line at the top of its `## Notes` that sends its agent to its worktree of the clone instead.
- **Shared file, different changes.** p72-1, p72-2 and p72-5 all edit `skills/repair/stops.md`. They were not folded into one unit (two are size L), so expect their Integrations to meet there.
- **Hard tasks start on the bottom rung** like every other: p72-4 (`work_depth: deep`), p72-1, p72-2 and p72-5 (cross-cutting, size L). The ladder raises them if they need it.
- **A serial chain runs beside this rollout:** `thread-skill-rollout-2026-12-19-2` (Phase 76), listed on the Stage's Waiting list. It works `~/.agents` and `~/repos/workspaces` in Chain copies, so it shares nothing with the clone.
- **The Primary checkout** (`~/repos/tools/thread-skill`) is two commits behind origin and holds an uncommitted `THREAD.md` that is byte-identical to origin's copy.

## 5. Suggested skills

- `thread:execute` to run the rollout; `thread:status` then `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Run the Thread Skill rollout of Phases 72 to 75" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-19-p72-p75-rollout-launch.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: A /thread:orient of Thread Skill on 2026-12-19 reshuffled the project's open work into Phases 72 to 76 and scheduled Phases 72 to 75 as one parallel rollout, thread-skill-rollout-2026-12-19: 17 tasks, stamped and runnable, on Engine snapshot debf871184d4, with its Project root the rollout clone you are launched in. You are its lead. One task, p72-6, was left out because it waits on an unbuilt Chorus task. Master's full suite went red on one macOS shard at 21c9e1a; p74-2 in this rollout is the fix.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-19.md
Suggested skills: thread:execute (then thread:status and thread:repair if it stalls)
Next move: run /thread:execute [[thread-skill-rollout-2026-12-19]]
```
