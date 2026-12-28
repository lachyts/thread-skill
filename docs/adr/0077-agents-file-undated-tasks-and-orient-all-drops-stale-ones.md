# 0077 — Agents file undated tasks without asking; orient-all drops stale ones

Date: 2026-11-09
Status: accepted (grilled with Lachy, 2026-11-09, from a custard doof stick close). Amends ADR 0011 d1 ("vault tasks
stay gated") and ADR 0017's "a loose end reaches the task menu"; extends the Readiness grade (ADR 0041, ADR 0054).
Built 2026-11-29 (p50-3): § Build rulings records how.

## Context

ADR 0011 kept new vault tasks behind a question because "they surface on the daily agenda — the one destination
with ongoing attention cost". On 9 Nov 2026 that premise was checked against the vault: of 733 open tasks, 102 carry
a `scheduled:` or `due:` date; the other 631 never reach a day page. They sit in their project's list, which orient
and orient-all read. Meanwhile the gate kept asking, and Lachy, approving a task at a close, said:

> I feel like you should be able to file tasks without having to ask me … can we update how that works so that you
> can file a task without having to ask me?

His 4 Nov ruling already pointed the same way: automation files its actionable output into the shared backlog,
batched and quiet. Asked how filed tasks should be kept in check, he chose no separate pruning, because orient-all
already reads every open task — "I kind of don't want to know about these tasks at all and I kind of want them to be
just automatically folded into Orient or dropped from Orient." Orient-all folds them in (its grader grades every open
task), but it had no way to drop one: a stale or duplicate task was graded and then worked or asked about.

## Decision

1. **Undated tasks need no approval.** Any agent may file a real follow-up as an undated task in its project's list
   (task-writer §§ 1, 4 and 5), without asking. It never carries `scheduled:` or `due:`, so it never reaches a day
   page. Close's step-6 menu stops asking about new tasks; the mark-done question (ADR 0026) is unchanged.
2. **Dated tasks only on his word.** A task gets a date only when Lachy asks for one (defer, "put this on Friday").
3. **No separate pruning.** No agent-filed marker, no review batch, no expiry: orient-all is the pruning.
4. **A fifth Readiness grade, Drop.** The grader may drop any task, his own included, when it duplicates another open
   task or is confidently stale. A dropped task moves to the archive (reversible, never deleted) and is recorded in
   the Grade log only; nothing he reads lists it. Any doubt is a question instead: the task becomes a One call asking
   whether to drop it, inside the pass's budget.

## Consequences

- Close's report names filed tasks as one count line, not a menu, so a close no longer stops on task approval.
- To build: close SKILL (Propose-first bullet, Destinations row, step 6, the "Don't create tasks unsolicited"
  guardrail), task-writer (the undated rule), orient-all and `readiness-grade.md` (the Drop grade and its
  confidence rule), `estate-rank.py` and `estate-dispatch.py` (rank and write a Drop as an archive move), and the
  estate rule in `~/.agents/knowledge/task-home.md`.
- Risk accepted: an occasional real task is dropped unseen; it stays findable in the archive.

## Build rulings

Ruled at the build (p50-3, 2026-11-29), on the task note's 2026-11-24 reshuffle and the approved plan:

1. **Mark-done options are no longer asked** (Owner *gate*, the 2026-11-24 reshuffle: a process step, never his). This
   amends d1's "the mark-done question (ADR 0026) is unchanged" and ADR 0026 d4: close leaves a worked task short of the
   guard open and reports it (its `task left open:` row), as it already did under a Leg.
2. **The doubt rules.** `estate-rank.py` turns a Drop into a One call asking `Drop this task?` (`Drop it` or `Keep it`)
   when (a) its confidence is not high (Drop it recommended), (b) a duplicate's `of` is no open task, is itself, or is
   graded Drop too, (c) another open task depends on it, by frontmatter or by its body's *Depends on* lines (as
   schedule's Pre-flight reads them), or (d) its note records an answer to that question other than `Drop it`, carries
   an earlier drop's `## Notes` line (he restored it), or cannot be read (each Keep it recommended). Rule (d) fires only
   on a recorded answer other than `Drop it` or a drop line: a note never asked nor dropped passes, so a first confident
   Drop is written, and an undo sticks.
3. **The drop write.** `estate-dispatch.py drop` sets `status: dropped` and `completed:`, and adds one `## Notes` line
   naming why and how to undo it; the nightly sweep archives the note. Reversal: set its status back to open and move
   it out of Archive/. Refused for a note he kept (a recorded answer other than Drop it), one he restored (a drop line,
   unless his `Drop it` is recorded that day), one in flight (a carried task still queued at a supersede excepted, as
   `record` excepts it), one not Active, and one that is not a task.
4. **At orient-all**, a confident Drop is written unseen at § 2 step 8, and recorded in the Grade log only. A doubt is
   asked in the round: Drop it runs `drop --task`, and `plan` reads his answer and leaves the task out (`dropped[]`);
   Keep it decides it like any One call.
5. **At schedule's Pre-flight every Drop is asked**, never written or left out unseen: he named the task, which is
   doubt enough. Drop it runs `drop --task --by schedule`.
6. **Any task may be dropped**, a big or parked project's included. A Drop never counts on the pick list.
7. **Filing.** Before an agent files a follow-up it reads the project's open tasks for the same work (an
   `already tracked:` row, no file), and its project is decided, never asked: the session's own project, else the
   closest, named on close's `tasks filed:` line; with none, the umbrella (task-writer § 4c).

## Amendment, 2026-12-29 (p83-1): no unseen drop of a task he filed himself

A confident Drop of a task that reads `filed_by: lachy` is asked, never written unseen: the ranker makes it the doubt's
`Drop this task?`, and `drop --rank` refuses it. His recorded Drop it still lands (ADR 0071's amendment of the same day).
