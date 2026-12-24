---
thread: thread-skill
written: 2026-12-24
status: pending
launches: thread-skill-rollout-2026-12-24
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Launch: the rollout of Phases 72, 73, 74 and 77 (thread-skill-rollout-2026-12-24)

This doc briefs the lead of one parallel rollout. It is no continuation of the thread-skill thread: the session that wrote it (a `/thread:orient` of Thread Skill on 2026-12-24) reshuffled the project's open work, scheduled this rollout and handed it to a fresh lead, as Lachy chose at the reshuffle's gate ("Write it and run it").

## 1. Done and verified

- **The rollout note is written and runnable:** `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-24.md`. `protocol_version: 5`, `shape: parallel`, Engine snapshot `~/repos/tools/thread-skill-snapshots/1d5320a436e0` (cut from the Green tip), Project root `/Users/lachlants/repos/tools/thread-skill-rollout` (the rollout clone, at origin's `fb309f3` when this was written). `incomplete:` is cleared and there is no `start:` stamp.
- **Thirteen tasks are stamped** with `rollout:` and `scope:`: p72-6, p72-9 to p72-14, p73-3, p74-5, p77-1 to p77-4.
- **Pre-flight:** 13 graded Ready, no gate, nothing asked. Grade log pass `g-20261224T004423Z-dad755` (it also holds the serial chain's five).
- **Verifier and gate:** `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`; completion verifier `make test`; named re-run `bash tests/run.sh --only {tests}`. Merge gate `make test (ubuntu-latest)`, covered by the verifier. Baseline: clean at `fb309f3`, no known failures. `verify-timeout` passed and the Repo check found nothing.
- **Settings as resolved at schedule:** parallel ceiling 4, review rounds 4, iterations 3, plan rounds 3 (all built-in); standing spend approval 600 USD (file defaults), 52 USD signed this month, no task with a spend gate; the ladder file reads (Opus `high`, then `xhigh`).

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-24]]` from the Project root above. Execute's own entry checks, queue order and gates decide the rest; nothing here overrides them.

At its close, two small things beside the usual ceremony:

- The rollout note's `## Post-rollout` item: file the Chorus follow-up p72-11 names, unless its build already did.
- `thread-skill-followup-landing-prs-622-641-conflict` has one step left: THREAD.md § Known quirks, "2026-12-21: a landing PR gone CONFLICTING keeps the in-place checkout from moving", ends "The next close-out that carries the PR's content clears it; nothing to do by hand." That proved wrong, since #641 conflicted too and was resolved by hand on 24 December. Correct the sentence when the close writes THREAD.md, then mark the task done.

## 3. Decisions settled

- Each task's decided calls are in its own `## Decided for you (2026-12-24)` section. The ones most likely to be reopened: p72-11 keeps both only-waiting refusals until the Stage opens a listed rollout that merely halted; p72-9's pass schedules the check task it files; p74-5 both resolves the conflict and files a task when it cannot.
- **p77-1 waits on p77-4** by `depends-on:`, because both add to the end of ADR 0079.
- **p77-4 carries commit `dc35b4d`** (local branch `docs/adr-0079-opus-5-6`, never pushed) word for word in its note. Do not look for it on origin, and do not land it a second time.
- **No gate is kept and no plan approval is stamped.** The gate sweep's one hit (p72-9, "PostHog") describes past stops and was dismissed.

## 4. Gotchas found the hard way

- **Master's full suite reads `failure` at `fb309f3`** (run 51472836212), with no test failing: GitHub never gave macOS shard 4/4 a runner and cancelled it, so the Green tip stays at `1d5320a`. p74-1's fix, live since this morning, should re-run it. If the run still reads attempt 1 later, `gh run rerun 51472836212 --failed` is the hand route.
- **Six notes name the in-place checkout** (`~/repos/tools/thread-skill`): p72-10, p72-11, p72-12, p74-5, p77-1, p77-3. Each carries a "Rollout run (lead, 2026-12-24): read this first." line at the top of its `## Notes` that sends its agent to the clone's worktree instead.
- **Shared files, different changes.** p72-9, p72-10, p72-11 and p72-13 edit `skills/repair/stops.md`, and five tasks edit `skills/_shared/scripts/unfinished-rollout.py`. They were not folded, so expect their Integrations to meet there.
- **A serial chain runs beside this rollout:** `thread-skill-rollout-2026-12-24-2` (Phase 78), listed on the Stage's Waiting list. It works `~/.agents` and `~/repos/workspaces` in Chain copies, so it shares nothing with the clone.
- **The Primary checkout** (`~/repos/tools/thread-skill`) is at the Green tip with an uncommitted `THREAD.md` that origin already holds through #641. Leave it: the refresh moves it.

## 5. Suggested skills

- `thread:execute` to run the rollout; `thread:status` then `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Run the Thread Skill rollout of 24 December" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-24-p72-p77-rollout-launch.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: A /thread:orient of Thread Skill on 2026-12-24 reshuffled the project's open work and scheduled what is left of Phases 72, 73 and 74, with Phase 77, as one parallel rollout, thread-skill-rollout-2026-12-24: 13 tasks, stamped and runnable, on Engine snapshot 1d5320a436e0, with its Project root the rollout clone you are launched in. You are its lead. Lachy approved the run at the reshuffle's gate. Master's full suite reads failure at fb309f3 only because one macOS shard never got a runner; no test failed.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-24.md
Suggested skills: thread:execute (then thread:status and thread:repair if it stalls)
Next move: run /thread:execute [[thread-skill-rollout-2026-12-24]]
```
