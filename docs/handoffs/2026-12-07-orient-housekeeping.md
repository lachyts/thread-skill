---
thread: thread-skill
written: 2026-12-07
status: pending
model: opus
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill`

## 1. Done and verified

- `/thread:orient Thread Skill` ran on 2026-12-07 and Lachy approved its plan (five workstreams). This doc starts
  workstream 5, the housekeeping session. None of its four tasks has been worked.
- The orient merged every landed-but-unproven fix into one task and wrote the leftovers task; both are in the vault
  (`~/repos/obsidian/Work/Tasks/`).

## 2. What remains

Four task notes, in this order. Each note holds its own steps; this doc only adds the limits.

1. `thread-skill-prove-phase-45-fixes` — for each line, read the Run records and state files it names and record what
   they show with `reconcile-rollout.py prove --seen`, run as execute's text says. A fix whose proof is an event
   nobody has seen yet stays carried, with a line saying what it waits for.
2. `thread-skill-p36-12-check-the-spike-review-against-adr-0067` — tick each finding with the ADR 0067 decision or
   commit that settles it; a finding still live becomes a loose task note (task-home rules: Obsidian only).
3. `thread-skill-followup-declare-chorus-voice-keys-as-metered-keys` — declare the two key **names** through
   `rollout-settings.py declare`, by the command in p56-6's note, with the reader check and a backup of the settings
   file first, and report the `declared` line it prints.
4. `thread-skill-local-leftovers-review-and-report` — read-only. Write what you find under the note's `## Report`.

Close with `/thread:close`.

## 3. Decisions settled

Lachy's words on this workstream, relayed 2026-12-07 and binding:

> For housekeeping, review and report only on the old plugin record, PR #292, leftover worktrees, gh upgrade and
> GitHub email. Do not delete or remove anything, close PRs, upgrade tools, change account settings or deploy. Do not
> read or disclose secret values.

- Task 4 is review and report only: no `git worktree remove`, no branch delete, no `gh pr close`, no plugin
  uninstall or record edit, no `brew upgrade`, no GitHub settings change.
- Task 3 writes key names only. Never read, print or copy a key's value, from any file or environment.
- An unseen proof stays carried (decided for him at the orient; it is on the prove task's note).
- Opus for this session: nothing new is designed or built here, only proofs, a check, one ruled declaration and a
  report.

## 4. Gotchas found the hard way

- This primary checkout is the live plugin, 2 commits behind origin, with an uncommitted `THREAD.md` edit and a
  staged deletion of `docs/handoffs/2026-12-03-lead-thread-skill-rollout-12-03.md` that are not this session's:
  leave both, and report them under task 4 as leftovers.
- A suite-audit session runs in this same checkout today and needs the tree settled for its timed run: write nothing
  into the checkout but this doc's status line.
- Facts already read for task 4: `gh` is 2.43.1; `installed_plugins.json` holds thread@thread at user scope 5.0.0 and
  a stale project-scope 2.3.4 record for `/Users/lachlants`; PR #292 has been open since 4 Nov.
- `rollout-settings.py declare` runs from a plugin root at or after p56-6's merge commit; the task note says how.

## 5. Suggested skills

`thread:close` at the end. No build skill is needed.

## 6. Paste-ready prompt

```
You're continuing "Thread Skill: housekeeping after the orient" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill — launch the session there; a cd from another launch directory is reset.
Model: opus — nothing new: proofs of landed fixes, one review check, one ruled declaration and a read-only report remain. Named opus and you are on Fable: say so in your first line.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-07-orient-housekeeping.md — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: Lachy approved the Thread Skill orient's plan on 2026-12-07; this is its housekeeping workstream: four vault task notes, worked in order, each holding its own steps. His limits are binding: for the leftovers, review and report only; delete or remove nothing, close no PR, upgrade no tool, change no account setting, deploy nothing; never read or disclose a secret value (the voice-keys task declares key names only).
Also read: ~/repos/obsidian/Work/Tasks/thread-skill-prove-phase-45-fixes.md, thread-skill-p36-12-check-the-spike-review-against-adr-0067.md, thread-skill-followup-declare-chorus-voice-keys-as-metered-keys.md, thread-skill-local-leftovers-review-and-report.md (same folder)
Suggested skills: thread:close at the end
Next move: start with thread-skill-prove-phase-45-fixes: read the Run records and state files each line names and record what they show with reconcile-rollout.py prove --seen; an unseen proof stays carried with a line saying what it waits for. Then the other three notes in the doc's order. Write nothing into this checkout: a suite audit runs in it today.
```
