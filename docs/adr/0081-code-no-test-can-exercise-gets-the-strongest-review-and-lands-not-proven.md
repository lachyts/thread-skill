# 0081 — code no test can exercise gets the strongest review, and lands with a felt check open (on public work, amended by p73-1)

Date: 2026-11-12
Status: accepted, built (grilled with Lachy 2026-11-12, from the weekly Reflection's rule proposal `5e0d1301`
and Watch `9929d6e6`; built as Phase 52). Changes the master review of execute § 5 for one kind of task; leans on
ADR 0079. ADR 0078's **Proven** is unchanged.

*(Decision 1 built by thread-skill-p52-1: the plan's `unreachable` field, its plan judge's own reading, the
implementer's for a task with no plan, and the repo's `unreachable_paths` in `rollouts.toml` read into the engine row's
`unreachable` mark. Decisions 2 and 3 built by p52-2: reconcile stamps the mark on the note, `unreachable: true`, so
every later call doubles its master review (`task.unreachable`); each doubled round runs a first reviewer, on Fable at
`high` when the operator's file names Fable for the master review, and a second on the task's rung, and approves only
when both do; reconcile writes one open `## Felt check` line at approval (on public work only since p73-1: decision 3's
amendment), which `reconcile-rollout.py felt-check` closes on his word and `unfinished-rollout.py needs-you` lists from
the task note, Archive included. Its departures, each in the spirit of the decision: a first reviewer on Fable that
dies reruns once on the task's rung, a fell-back call, standing in for the Login's room the engine cannot read; the
first reviewer is its own role-call role (`first-reviewer`), so the master-review line stays the draw's; a check is due
only once the work is on his machine (landed, and Live for a carried fix: rule (b)); and a check that is open or failed
holds a fix with `clears:` items whatever else moved, `prove --seen --on-his-word` included, until a later passed check,
with a try-again row once the fix it filed is due, dropped or gone, and his word through `felt-check` as the way out at
any time (/thread:repair 3h).)*

*(Amended 2026-11-12 by thread-skill-p46-8: findings 6, 9, 10, 12 and 13 of review round 45adf20/cdf93d are settled
in the decisions and the Decided list, each marked "review #N".)*

*(Amended 2026-11-23 by thread-skill-p46-3: decision 2's built departure, a dead first reviewer on Fable rerun once on
the task's rung, is now the engine-wide allowance refusal (ADR 0079 d7): the rerun runs on Opus at the rung's review
effort under the same ` on-rung` label, and after it every Fable dispatch of the call, a `[role]` second reviewer's
included, runs on Opus, so both reviewers run on Opus for the rest of that call.)*

*(Amended 2026-11-27 by thread-skill-p46-10: "the operator's file names Fable for the master review" reads the ladder's
`[role]` `master-review = "fable"`, or the master review's resolved Fable ceiling above 0: `rollouts.toml`'s
`fable_ceiling_master_review` over the ladder's `[share]` seed (ADR 0079's p46-10 amendment), which reaches the engine as
`args.ladder.share` through `ladder.py`'s engine view. A ceiling tuned to 0 puts the first reviewer on the task's rung.)*

*(Amended 2026-12-19 by thread-skill-p73-1: decision 3's Felt check opens only on public work.)*

*(Amended 2026-12-20 by thread-skill-p73-2: decision 3's check an agent made is recorded as the agent's, `felt-check
--by agent`.)*

*(Amended 2026-12-25 by thread-skill-p73-3: his word reopens such a pass, `felt-check --reopen`.)*

## Context

The master review approves a task on reading alone when no check in its rollout's verifier exercises its code:
Codex computer use, and device-only code for Vision Pro and Quest. In the week of 2026-10-19, 24 of 26 review
Escapes sat on the Codex surface (`chorus-p68-5` drew 19 later findings), and a later sitting found the same on
visionOS control-panel code. Lachy's project card names review rules as a detail he steers. Asked what such a task
should need before it merges, he picked: **a stronger review, then land flagged.**

## Decision

1. **A task says when its surface is unreachable.** Its plan declares that no check in the rollout's verifier
   exercises the change; a task with no plan declares it in its implementer's result (review #9). A path list per
   repo is the backstop either way.
2. **Its master review is doubled** (the engine's name, review #12). A second, independent reviewer runs beside the
   first, and both must approve. Where the operator's file names Fable for the master review and the Login has
   room, the first reviewer is Fable, outside ADR 0079's draw and left out of that role's comparison; it takes
   Fable ahead of the drawn arms (ADR 0079 decision 6). Otherwise the master review runs on the task's current
   rung, as today, and with no Fable to call both reviewers run on the task's rung (review #6).
3. **It merges carrying an open Felt check:** one row on his needs-you list, for a sitting he chooses, written on
   the task's own note, which outlives its rollout, so the list reads it there after the rollout is archived too
   (review #10). Nothing holds the merge, and nothing notifies him. A task that fixes nothing is done once live, as
   ADR 0078 says. A fix stays a Carried fix until Proven, as ADR 0078 says, and his Felt check is the evidence that
   proves it (review #13). His check closes the row; a check that fails is filed as a fix of the landed task,
   which is how an Escape is already counted.
   *Amended 2026-12-19 (p72-1, ADR 0090 § p72-1):* an open Felt check on a task that is not a carried fix is first
   the Stops pass's. An agent makes the check when a read-only `gh` or `git` read settles it and records what it saw
   (`stops-record --act checked`, which closes the row as passed by the agent, his undo reopening it); anything
   else, a failing reading or a check that needs a browser session, a key, or how something feels or looks, is
   marked his on that pass and stays on his list. A carried fix's Felt check stays his alone: it is the evidence
   that proves the fix.
   *Amended 2026-12-24 (p72-9, ADR 0090 § p72-9):* a check that needs a browser session, or a key already on this Mac,
   is no longer marked his: the pass leaves it to a task an agent makes it in, and it is his only once that task has
   ended with the check still open. A failing reading, a key that is not on this Mac or needs his sign-in, and how
   something feels or looks are still marked his on that pass.
   *Amended 2026-12-19 (p73-1):* on the Stops Board of 15 Dec 2026, shown 34 open Felt checks across four projects,
   Lachy said of the Chorus ones: "It's almost like it's this river where I'm dropping in changes and then seeing but
   it's just too much work if I keep on intentionally seeing every single change that happens. I will just let you
   know if things are wrong or not." And of the Live Visuals Lab ones: "Again for this one, like for basically all
   projects, the felt test, we can just drop, except for Animately, where it's public and I'm not actually using it
   very often. You should push me to it to have a look at it. [...] For things that are kind of internal I will test
   them when I want to test them and see how they go." So a Felt check is opened only for work the public meets and
   he does not use daily: today Animately's (the app and animately.co). Such a project's note reads `public: true`
   (vault-grammar § Felt check's **Public.**), and reconcile writes the open line only on a task one of whose
   projects is so marked. An unmarked project's Unreachable task keeps its doubled master review (decision 2) but
   lands with no check: he uses that work, and files a task when something is wrong. So "a fix stays a Carried fix
   until his Felt check proves it" above now holds on public work only: an internal Unreachable carried fix opens no
   check, so `prove` (`_prove_judge`) reads no Felt check on it and proves it by its `clears:` items, as ADR 0078
   proves any fix.
   *Amended 2026-12-20 (p73-2):* on 18 Dec 2026 Lachy ruled that Animately's checks go "Agent first, I see what's
   left", so an agent now makes most of them on the live site. An agent's check is recorded as the agent's,
   `felt-check --by agent`, its line marked `(agent)` and a failure's fix worded "An agent tried … What it saw:",
   never in his name or as his words; with no `--by` the verb records his word, as before. A carried fix's pass stays
   his: `--passed --by agent` on one is refused, while an agent's failure on one still files its fix.
   *Amended 2026-12-25 (p73-3):* when he disagrees with a pass `felt-check --by agent` recorded, his word reopens it:
   `felt-check --task <t> --reopen "<his words>"` repeats the check's own open line and marks it his (a `his` entry
   under `## Stops pass`), so it keeps its key and the next Stops pass leaves it to him. Each kind of agent's pass has
   one undo: the Stops pass's own stays `stops-record --overturn checked`'s, each verb refuses the other's pass and
   names the right one, and which recorded it is read from the note, never from an older ledger line. So a check the
   Stops pass passed, he overturned and an agent later passed is `--reopen`'s. His own pass has no undo, as before.

Considered: *hold the pull request for his own check* (offered, not picked: every device task and its dependants
would wait on him); *no special rule* (offered, not picked: October's pattern continues); *a live smoke before
approval where a tool exists* (an earlier draft: a surface a tool can exercise is not unreachable, and computer use
would take the Mac's screen while he works).

## Decided for him (overturnable)

- How the engine knows → the plan's own declaration, or the implementer's result where there is no plan, backed by
  a path list per repo (technical, review #9: the planner knows what its verifier runs, a task with no plan gate
  has no planner, and the list catches one that forgets).
- With no Fable to call → both reviewers on the task's rung (technical, review #6: the master review runs on the
  task's current rung today, never the Top rung; ADR 0079 decisions 7 and 10 already say what runs when Fable
  cannot).
- The felt check → one row per task on the needs-you list, written on the task note, never a gate, and never
  counted against the Hands-off rate (priorities: only real decisions reach him, at a sitting he chooses; the task
  had already landed; technical, review #10: a task note outlives its rollout).
- Done → once live for a task that fixes nothing; a fix of public work stays Carried until his Felt check proves it
  (technical, review #13: ADR 0078's **Proven** is unchanged, and on public work his check is the only evidence an
  unreachable surface has). A fix of internal work opens no check since p73-1 and is proven by its `clears:` items, as
  ADR 0078 proves any fix.
- Names → the master review, never "the final review" (technical, review #12: the engine's name).
- Which work is public (p73-1) → a `public: true` key on the project note, read through the same project-note index as
  `Local:`, and a task is public work when any project in its `projects:` is marked (technical: one reader and one
  reading of the key; a task that lists a public project beside an internal one changes something the public
  meets). The marked notes are Animately App, Website re-design, SEO and Compression Engine (the engine ships inside
  the app), a vault write made when the fix goes live; GifLab and Pulse stay unmarked. The Animately area note stays
  unmarked: a task on the bare area is business admin by the vault's 2026-11-04 rule, and marking it would spill onto
  every GifLab and Pulse task that lists the area. The readers (`felt-check --list`, `needs-you`) are left whole: only
  the writer is gated, so a carried fix's hold under `prove` and his `--overturn checked` or `--reopen` (p73-3) reopen
  stay listed.
