---
thread: stops-cleared-before-his
written: 2026-12-15
status: pending
model: fable
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill`

## 1. Done and verified

A grill in Chorus on 15 Dec 2026 (Session "rollouts panel", launched in `~/repos/tools/chorus`). Lachy asked why the Stage's Rollouts fold read `4 waiting · none can go yet` and `52 stops need you`, and why it had lingered. He took both recommended picks and added: "I'd love to get these fixes up and running as quickly as possible."

- The decision: `/Users/lachlants/repos/tools/chorus/docs/adr/0131-a-rollout-stop-is-cleared-by-agents-first-what-is-his-reaches-him-at-the-orient.md` (ACCEPTED; his picks are decisions 1 and 2).
- The evidence, read from the notes: `/Users/lachlants/repos/tools/chorus/captures/2026-12-15-the-rollouts-panel-what-lingers-and-why.md`.
- His ruling, written the same day: `~/.agents/knowledge/how-lachy-decides.md`, the entry dated 2026-12-15.
- Filed in the vault, undated, `status: open`, `priority: high`:
  - Phase `Work/Phases/thread-skill-p71-a-stop-is-cleared-before-it-is-his.md` and its five tasks, `Work/Tasks/thread-skill-p71-1-…` to `thread-skill-p71-5-…` (p71-4 depends on p71-1 and p71-3; p71-5 on p71-3 and p71-4).
  - Phase `Work/Phases/chorus-p137-the-stops-line-says-whose.md` and its four tasks, `Work/Tasks/chorus-p137-1-…` to `chorus-p137-4-…`. p137-2 waits on nothing; the other three depend on p71-3 or p71-4.

Nothing was run: the grill only read. The needs-you verb was never run, so the make-up of the 52 is unknown beyond the eleven stuck chains' Leg logs.

## 2. What remains

In this order. Each step is its own piece of work; say what landed after each.

1. **Restart the two Website re-design chains, which wait on nobody.** `/thread:repair [[website-re-design-rollout-2026-11-16]]`, then `/thread:repair [[website-re-design-rollout-2026-11-17]]`. Both stopped on a gate-pending task; he signed both tasks' gates on 25 Nov (`gates_signed: 2026-11-25T11:44`, each note's `## Approved gates` and `## Decisions (signed 2026-11-25)`), and the root dependency (the Montserrat task) finished on 2 Dec. Get each back on the Waiting list so the Stage opens its next Leg. Record in one line each why the chain was not listed by itself: that is p71-1's reproduction, so add it to that task's note.
2. **Get phase 71 into a rollout.** `thread-skill-rollout-2026-12-15` was being written by the Session "🧵 Thread-skill orientation" (id `f2abd3d5a5cf`) for phases 67 to 70, and at 15 Dec it still carried `incomplete: true`, with step 7's stamps, its execute handoff and one serial schedule still to do. Check `list_sessions` and that note first:
   - the note is complete and its lead is running or stamped to start: `/thread:schedule` the five p71 tasks, which joins the running rollout (ADR 0078 d6);
   - the note is still `incomplete: true` and that Session is on the Stage: do not schedule beside it. Do step 3 first, then check again. If it is still incomplete then, say so in your report with what that Session is waiting on (`read_session`, once), and leave the five tasks filed and unscheduled for it to pick up;
   - that Session is gone and the note is still incomplete: `/thread:schedule --regenerate` carries its tasks and adds p71's.
   The four Chorus tasks are Chorus's to schedule (its rollout `chorus-rollout-2026-12-10` is running; p137-2 can join it now, the other three after their thread-skill dependencies merge). Schedule p137-2 into it from `~/repos/tools/chorus` only if that is one `/thread:schedule` call; else leave it and say so.
3. **One Stops pass by hand over today's stops.** There is no pass yet (p71-4 builds it), so do by hand what ADR 0131 decision 1 describes. Run `unfinished-rollout.py needs-you --tasks-dir ~/repos/obsidian/Work/Tasks`, then for each item, the first that fits:
   - *its work cannot run where it was put* (`work elsewhere`): hand it back so schedule can route it (p67-1 fixes the routing; until it lands, say where the work lives in the task's note through the writer);
   - *it waits on other work*: find or file the follow-up and schedule it (the Next Action chain: [[next-action-followup-next-action-py-reads-tags-and]] and [[next-action-followup-next-action-blanks-review-f2907f1-follow]] were filed and never scheduled);
   - *a ruling of his already answers it*: land it through `approve-gates` or `record-answer`, quoting the ruling. Never a payment, a sign-in change or stored user data;
   - *obsolete*: defer or drop it with its reason, kept in the backlog;
   - *none of these*: it is his.
   Every write goes through thread-skill's own writers from that rollout's engine root (`engine-snapshot.py resolve`), as `~/repos/tools/chorus/skills/needs-you-board/SKILL.md` § 3 sets out; never a note by hand. Then show him **one review Board of only what is his** (`show_board`, that skill's cards table), its Lead-in saying how many were cleared for him and that the full list follows. End with one *Cleared for you* list: each stop, what you did, why, and how to undo it.

## 3. Decisions settled

- A stop is his only after an agent has tried to clear it; agents may re-plan, reschedule, apply his earlier rulings and drop what is obsolete, shown after in one list (his pick).
- Only an act that cannot be undone and a question of concept reach him; a Felt check and a sign-in stay his because no agent can do them.
- His stops reach him at each project's orient; one a week old joins Thursday's sitting (his pick).
- A gate labelled `irreversible` because it publishes is not his by that label: going live inside a concept he has settled is never asked (his ruling of 9 Dec 2026). Payments, sign-in and stored user data stay his.
- Rollouts never notify him (ADR 0075); nothing here adds a Call or a push.
- Model for this Session: fable (the by-hand Stops pass has no recipe).

## 4. Gotchas found the hard way

- **A grill cannot run scripts.** Everything in the capture was read from notes with `grep`; run the verbs before trusting a count.
- **The Website tasks carry a live condition.** His 25 Nov decision reads: "ship it anyway; this earlier staged state is not a stop. Anything staged after 2026-11-25 that is not this task's own still is." The Leg's pre-publish check reads it; do not publish from this Session.
- **The two Website tasks depend across chains**: [[website-re-design-followup-webflow-schema-review-round-2]] (chain 11-17) depends on [[website-re-design-followup-drop-search-from-the-animately-co]] (chain 11-16). Restart 11-16 first.
- **Never run `reconcile next` by hand on a `start: unattended` note**: it clears the stamp and the Stage never starts the lead.
- **Another Session's writes from this checkout are refused** for a snapshot-stamped rollout: resolve each rollout's engine root first.
- **Chorus's `CONTEXT.md` has another Session's uncommitted edits**; the two new entries (Stop, Stops pass) sit beside them, uncommitted. Not yours to commit.

## 5. Suggested skills

`thread:repair` (step 1), `thread:status` (before each repair), `thread:schedule` (step 2), Chorus's `needs-you-board` skill as the reference for step 3's cards and writers, `thread:close` at the end.

## 6. Paste-ready prompt

```
You're continuing "Stops are cleared before they are his" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill — launch the session there; a cd from another launch directory is reset.
Model: fable — the by-hand Stops pass has no recipe (thread-skill p71-4 builds it). Named fable and you are not on Fable: say so in your first line, and give the approach to a Fable planner before the first build.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-15-stops-cleared-before-his.md — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: on 15 Dec the Stage read "4 waiting · none can go yet" and "52 stops need you"; most of it waited on nobody. Lachy ruled (Chorus ADR 0131): agents clear every stop they can and show him after; only acts that cannot be undone and questions of concept reach him, at each orient, a week-old one on Thursday. He wants the fixes running as fast as possible. Phase 71 (five tasks) and Chorus phase 137 (four) are filed, unscheduled.
Also read: /Users/lachlants/repos/tools/chorus/docs/adr/0131-a-rollout-stop-is-cleared-by-agents-first-what-is-his-reaches-him-at-the-orient.md; /Users/lachlants/repos/tools/chorus/captures/2026-12-15-the-rollouts-panel-what-lingers-and-why.md; ~/repos/obsidian/Work/Phases/thread-skill-p71-a-stop-is-cleared-before-it-is-his.md
Suggested skills: thread:status, thread:repair, thread:schedule, thread:close
Next move: /thread:repair [[website-re-design-rollout-2026-11-16]] (signed 25 Nov, never listed again), then -11-17; then get phase 71 into the rollout (decide from thread-skill-rollout-2026-12-15's `incomplete:` and list_sessions whether to join it now or after the Thread-skill orientation Session finishes); then one Stops pass by hand, ending on one Board of only what is his.
```
