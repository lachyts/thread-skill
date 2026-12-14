---
thread: thread-skill
written: 2026-12-15
status: pending
launches: thread-skill-rollout-2026-12-15
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill-rollout`

# Lead the Thread Skill rollout of 15 Dec

A rollout launch (orient § 9's Fresh session): this doc briefs the lead of
`[[thread-skill-rollout-2026-12-15]]`, never a continuation of the session that wrote it.

## 1. Done and verified

- `/thread:orient` reshuffled Thread Skill's open work into four phases (67 to 70) and, on Lachy's gate answer
  "Write it and run it", ran `/thread:schedule --regenerate --tasks <the 15 members>`. It wrote
  `~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-15.md`: 15 tasks, parallel, `protocol_version: 5`,
  engine snapshot `bfa33bca2d62` (the Green tip, 0 behind origin/master at the cut), verifier
  `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`, completion verifier `make test`, named re-run
  `bash tests/run.sh --only {tests}`, ceiling 4, no release.
- Pre-flight graded all 15: 14 Ready and one One call (p70-3), which Lachy answered in the round. His answer is
  on that task's note under `## Decisions (asked ahead 2026-12-15)`: "Rebase, linked to the review".
- The merge gate's one required check (`make test (ubuntu-latest)`) is covered by the verifier. The repo check
  found nothing. The branch check is clear. No ladder hold: `ladder.toml` reads (opus-high, opus-xhigh,
  fable-high). The month line is not crossed (US$27 signed of US$600 for December).
- The baseline capture on clean master at `bfa33bc` ended green: `## Known baseline failures` is `none`.
- Every task is stamped `rollout:` and `scope:`; the note's `incomplete:` mark is gone; `## Waits on` is `none`.

## 2. What remains

Run the rollout: `/thread:execute [[thread-skill-rollout-2026-12-15]]`, continuous. Nothing waits on Lachy.

## 3. Decisions settled

- No task depends on another. The lead picks by `priority:` (p70-3 is low, the rest normal), then least file
  overlap with what is running, then row. No Solo task, no merged unit, no Speed fix hold.
- Scopes: cross-cutting (plan gate) for p67-1, p67-2, p68-1, p68-2, p69-4, p70-1, p70-4 and p70-5; single-file
  for p67-3, p68-3, p69-1, p69-2, p69-3, p70-2 and p70-3. No `rung:` is stamped: the three hard ones (p67-1,
  p69-4, p70-5) start on the bottom rung like the rest and climb only by the ladder's own rules.
- The gate sweep's hits were read and dismissed: p67-1 (`token` is a surface token), p67-2 (`credential` and
  `irreversible` describe the gate machinery it edits), p70-4 (`budget` is a review-round budget). No task
  carries a gated input.
- Each task's graded calls are on its note under `## Decided for you`; they are the reshuffle's, shown to Lachy
  at its gate. Do not reopen them.
- A serial chain of five other Thread Skill tasks, `[[thread-skill-rollout-2026-12-15-2]]`, was written the same
  day and waits on the Stage's Waiting list. It works in Chain copies of `~/.agents` and `~/repos/workspaces`,
  never this clone, and is not this lead's. Two of its tasks (p66-4, p66-5) carry an interim `surfaces:` line
  that p67-1 makes unnecessary; leave those lines alone, whatever lands.

## 4. Gotchas found the hard way

- Eight task notes (p67-1, p67-2, p68-1, p69-1, p69-2, p70-2, p70-4, p70-5) have a `## Launch` repo that names
  the in-place checkout (`~/repos/tools/thread-skill`). Each opens its `## Notes` with a
  `Rollout run (lead, 2026-12-15)` line telling its agent to work only in its worktree of the rollout clone.
- Four groups share a file, so expect merge-ins at Integration rather than clean squashes:
  `skills/schedule/SKILL.md` (p67-1, p67-2, p68-1); `leg.py` and `legs.md` (p67-3, p70-1, p70-4); the landing
  scripts (p70-1, p70-2, p70-3); `skills/reflect/SKILL.md` and `ledger.py` (p68-3, p69-2, p69-3, p69-4). The
  note's `## File-sets` holds the lists the overlap tiebreak reads.
- Phase 69's tasks edit windowed readers (`ledger.py`, `attention.py`, `escapes.py`): CLAUDE.md's review rule
  (a reading holds only its window's rows, and a test plants a row outside it) applies to each.
- `tests/fast-tier.map` is itself FULL: a diff that edits it runs the full suite at every Checkpoint. Edit it
  only when a check names a missing line.
- The baseline run took about 15 minutes.
- The rollout clone still holds an older `fast-tier-adr` worktree (`.claude/worktrees/fast-tier-adr`, branch
  `docs/fast-tier-at-merge`). It is not this rollout's.

## 5. Suggested skills

`thread:execute` (the lead), `thread:status` and `thread:repair` if it stalls.

## 6. Paste-ready prompt

```
You're continuing "Lead the Thread Skill rollout of 15 Dec" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill-rollout — launch the session there; a cd from another launch directory is reset.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-15-lead-thread-skill-rollout-12-15.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: [[thread-skill-rollout-2026-12-15]] is written and runnable: 15 tasks in phases 67 to 70 (8 cross-cutting, 7 single-file), parallel, ceiling 4, no dependencies, no gates, all graded Ready (p70-3's one decision is answered on its note). The baseline on clean master at bfa33bc is green. Nothing has started. You are its lead.
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-rollout-2026-12-15.md
Suggested skills: thread:execute
Next move: /thread:execute [[thread-skill-rollout-2026-12-15]]
```
