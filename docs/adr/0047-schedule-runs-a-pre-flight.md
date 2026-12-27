# 0047 — Schedule runs a Pre-flight

Date: 2026-10-21
Status: accepted. Ruled with Lachy in the 2026-10-21 grill that followed `chorus-rollout-2026-10-18`, built by P29. Brings ADR 0041's Readiness grade to `/thread:schedule`.
*(Amended by ADR 0054, 2026-10-27: the round asks only his own decisions (owner `yours`), each in the Framing of
`skills/_shared/asking.md`; after the final call `estate-dispatch.py decided-for-you --write` writes the calls the
grade ruled for him into the queued tasks' `## Decided for you (<date>)`.)*
*(Amended 2026-12-16 by p68-1: a fork that rests on a probe is asked once its probe has run. The Pre-flight leaves a
probe-first task for the reshuffle to cut, holds the build while its probe is open, and puts its fork in the first
Pre-flight after the probe lands, with the probe's result in the question. See the amendment below.)*
*(Amended 2026-12-28 by p79-2: a pick the brief hands him is asked before the run. A task whose note says a wording, a
look or a set of options comes to him is not Ready until he has made the pick, or this pass asks it; else it goes to its
orient, which draws the choices. See the last amendment below.)*

## Context

`/thread:schedule` queues every task it is given. A task that still hides a decision finds it in the plan gate, at whatever hour the queue reaches it: in `chorus-rollout-2026-10-18`, p80-1, p80-2 and p82-3 each had their plans rejected three rounds running, and p82-3 was on its second automatic retry when the rollout stopped. The Readiness grade (ADR 0041) already says which tasks an agent can finish without inventing a decision, but only the estate pass reads it. Lachy wants the least of his time spent overall, and he would rather spend some of it at schedule than have rollouts stall overnight.

## Decision

**Before a rollout note is written, schedule runs a Pre-flight: it grades every task still to start and settles the decisions with Lachy in one round. It runs no plan gate; a task's plan is still drafted and judged at its start (ADR 0030).**

- **Grade.** Each task gets its Readiness grade by `skills/_shared/readiness-grade.md`. Ready tasks enter the queue as they stand; One call and Grill tasks first get one Decision round with Lachy (ADR 0041), their answers written into their notes; Orient tasks stay out of the rollout.
- **Only a task still to start is graded.** A carried task (a `--regenerate` supersede) that has started keeps its state, as supersede already rules; a carried task still queued is graded like any other.
- **A task left out takes its Dependent closure with it,** so nothing queued waits on a task the rollout will never run.
- **Under orient-all, the estate pass has already graded these tasks and held the decision round** (ADR 0041), and its schedule forks ask nothing. The Pre-flight takes those grades and answers as they stand and asks no second round. A One call or Grill task the round never reached stays out of the rollout with its Dependent closure, like an Orient task, and the estate pass's report lists it as waiting on Lachy's answer, so it reaches the next round: nothing enters a queue with a decision open.

## Considered options

- **Plan-gate every queued task at schedule as well:** ruled on 2026-10-21, then dropped in the re-grill the same day. The audit of where rollout time went found October's plan blocks nearly all converging on one automatic retry with a pinned plan (ADR 0033), about an hour each and with no act from Lachy; the overnight losses came from blocks that needed his decision, which the decision round catches, and ADR 0048 turns any left into a set-aside task rather than a held queue. A plan gate at schedule also met four gaps: carried tasks already built, a git-env window with no rollout note yet, tasks `plan_approval` exempts from a plan gate, and orient-all forks that cannot ask about a rejected plan.
- **Pre-flight plans only:** rejected. Plans drafted around an undecided question are judged on a guess.
- **Raise `max_plan_rounds`:** rejected. Three rounds with accumulated feedback already converge when the decision is on record; when it is not, more rounds only repeat the rejection.

## Consequences

- Schedule costs one grading pass and, when any task needs it, one decision round, paid while Lachy is around.
- Schedule step 8's existing "Pre-flight —" report blocks (gated tasks, capture-shaped notes and the rest) are renamed when this is built, so the word names this pass alone.

## Build rulings

Rulings made while P29 is built (the p29-5 plan, 2026-10-26; `skills/schedule/SKILL.md` § 1.5 is canonical). Each is a plan's reading of the Decision above, and each awaits Lachy's confirmation.

- **The word.** Schedule step 8's report blocks are now `Checklist —` (gated tasks, capture-shaped notes, the rollout clone, local copies agents won't see, a refused ladder, legacy values left in place, unfinished-rollout warnings), so "Pre-flight" names this pass alone. Its own report is step 8's **Pre-flight's left-out tasks.** block and the summary's `Pre-flight:` line.
- **The serial path is graded too.** S3.5 runs the Pre-flight over a serial run's chain members, after S3, so an orient-invoked run (orient § 6 or § 7) may ask its round: decisions, never a confirm. A member that leaves re-runs S2 and S3 without it.
- **One question per AskUserQuestion call.** The round asks One calls, then each Grill's decisions (`(k/n)`), then the ungraded tasks, each with its recommendation first.
- **A task already out through an Orient dependency is never asked.** Whatever its grade, it leaves with the Orient task's Dependent closure whatever Lachy answers, so `preflight` takes that closure first and builds the round only from the tasks outside it: a question there would spend his time for nothing, and a `Queue it as it stands` answer would be silently overruled.
- **An ungraded task is asked, never guessed.** A task the grading could not grade (an answer still invalid after one re-ask, a task the scan cannot see, one in flight, a carried one at a status outside Active) is asked `Leave it out` (recommended) or `Queue it as it stands`. The answer governs this run alone and is never recorded: a `## Decisions (asked ahead <date>)` bullet names no rollout, descope reads that section as recorded decisions, and every later grader and planner reads the note in full, so a later rollout would read a standing ruling. `Leave it out` decides nothing, and the next schedule asks again; step 8 names each task queued as it stands.
- **A refused record leaves its task undecided.** A One call or Grill whose `record` refuses stays out with its Dependent closure, its answer named as unrecorded: nothing enters a queue with a decision that is not on its note.
- **A carried queued task left out is deferred out of the prior at step 6**, by `reconcile-rollout.py defer --tasks <slugs> --rollout <prior>` run from the prior's root, before the carry, so the carry never takes it and it is never left stamped to the prior. The alternatives weighed:
  - a new `carry --leave` flag: rejected, because a prior's Engine snapshot can predate it, and the carry runs from that snapshot;
  - carrying everything, then a `defer --rollout <this note>` from this run's root at step 7: the fallback, at the cost of a `carried` Run-record line for a task never queued, and carry's legacy mapping on it;
  - a hand edit: untestable.
- **Which root each command runs from (ADR 0043, cross-version).**
  - *This run's root*: `estate-scan.py`, `estate-dispatch.py` `slices --tasks/--superseding`, `preflight`, `record --by/--superseding` and `log`, and `estate-rank.py rank --superseding`. All are unguarded and write no rollout note. `record` writes a carried queued task's `## Decisions (asked ahead <date>)` bullet, a form every engine reads as note text, and descope reads `## Decisions…` as recorded in every version; a supersede cancelled before step 6 leaves those answers for the prior's own run to read.
  - *The prior's root*: the ten prior-acting commands, each with only the flags it had at the first Engine snapshot: carry `--from`, `--to`, `--dry-run`; defer `--tasks`, `--rollout` (since p12-8); resume, the canary's `check-all` and `retire`, `--rollout`; close-score `--rollout`, `--close`.
  - *The rule*: a new flag on a prior-root command must exist on the oldest snapshot a live prior can name, or the work runs from this run's root. `tests/contracts/schedule-preflight.test.mjs` p12 pins it.
- **The Grade log.** Every schedule run that grades logs its grades (a standalone run, and one under orient § 6 or § 7); an orient-all fork logs nothing, since the estate pass logged them. A schedule regrade ends an estate episode as `regraded`.
- **Under orient-all, the fork's prompt carries the pass's rank and scan and the decided slugs among its members.** The fork runs only `preflight`: its `--tasks` is its step 1's confirmed candidates, and its `--decided` the decided slugs among them, so a slug its step 1 skipped is never passed.

## Amendment (2026-12-16, p68-1: a fork that rests on a probe is asked once its probe has run)

**What happened.** On 10 Dec `chorus-p133-5` (read a marked relay as the Stage's own) had its fork put to him at
`chorus-rollout-2026-12-10`'s Pre-flight, before the task's own probe-first gate had run. He answered "Mark only
at-rest relays". The probe then measured the file-checkpoint cost, the facts under his answer changed, the Repair input
overturned it, and the fork came back to him mid-run, twice, until he answered "Close it unmarked" on 14 Dec. An
asked-ahead answer that rests on a measurement nobody has taken does not hold.

**His pick (15 Dec).** Asked when such a decision should reach him, he picked "After the probe, at the next schedule"
(over "Mid-run, when the probe finishes" and "Ahead, one answer per outcome"): the probe runs first as its own small
task, the question reaches him once with real facts, and nothing stands still mid-run.

**The rule.**

- **An uncut task is left for the reshuffle.** The grader marks a task whose note runs a measurement or spike before
  its build, where the result can change what a fork of his means, with `probeFirst` (`skills/_shared/readiness-grade.md`
  § The grade). The ranker raises it to Orient (`why: "probe first"`), and the Pre-flight leaves it out as `orient`
  with the reason `probe first: its fork is asked after the probe`, its Dependent closure with it. Nothing is asked.
- **The reshuffle cuts it** (`skills/orient/reshuffle.md` R2): the probe becomes a new task with no fork, whose Verify
  writes `- <UTC ISO> probe result: <what it found>`; the old note becomes the build, gaining `depends-on:` the probe
  and the `## Notes` line `- <UTC ISO> probe first: [[<probe>]]; its fork, after it lands: <fork>`.
- **While the probe is an open task**, the build is held `probe` and stays out of every decision round, and what
  rests on it is held `held`. The Pre-flight routes it two ways: a probe nobody is building (outside the candidates,
  not in flight, or unread) leaves the build as `waits`, with its `## Waits on` line (ADR 0078 d7); a probe that is a
  candidate or in flight leaves it as `probe`, with no line, so the probe schedules alone and the next schedule after
  it lands (a join while that rollout runs, ADR 0078 d6) or the next orient-all pass takes the build.
- **Once the probe has landed with a result**, each decision of his on the build carries `probe` and `probeResult`,
  and its question opens with `The probe ([[<probe>]]) found: <result>.` in the first Pre-flight that grades it, or in
  the reshuffle's grill. The grill's save removes the `probe first:` line.
- **Any other end** (a dropped probe, one with no result line, a link to no task note, a line that links the build
  itself, or a landed build with no decision of his) sends the build to Orient with the reason `probe first:
  [[<probe>]] <why>; its fork goes to orient`.

**Accepted residuals.**

- The grader's recall for an uncut task: a probe-first gate the grader does not mark is asked ahead as before.
- A landed build graded with decisions of his that leave out the fork: each carries the result, but the fork itself
  is missed until a later grade or the reshuffle reaches it.
- The build waits until the next schedule or orient-all pass after its probe lands, never mid-run.

**Decided for him (overturnable):**

- The cut is the reshuffle's, never the Pre-flight's: the reshuffle is the one verb that writes tasks (ADR 0027).
- The ranker reads the build's `probe first:` line, never a grade field, and a `probeFirst` on a cut build is warned
  and ignored; a grader's `probe` or `probeResult` on a decision is warned and ignored.
- An Orient grade keeps `probeFirst` and its reason.
- An open probe holds the build whatever its grade, in flight or unread included.
- One hold row per slug: `probe` replaces the build's dependency row, and `held` is passed down transitively to
  everything that rests on the build.
- The result is read from the probe's own latest `probe result:` line and quoted in the question as it stands.
- A dropped probe, a probe with no result line, or a link to no task note sends the build to Orient, never to
  ungraded.
- A landed build with no decision of his and no answer recorded since its `probe first:` line goes to Orient: the date
  floor, a recall check, never a verdict.
- A probe nobody is building leaves the build as `waits`, with its Waits-on line (ADR 0078 d7); one that is a
  candidate or in flight leaves it as `probe`, with no line, for the next schedule (a join, ADR 0078 d6) or pass.

## Amendment (2026-12-28, p79-2: a pick the brief hands him is asked before the run)

**What happened.** `smart-slider-p11-5` was graded Ready while its own brief said "**The wording is Lachy's** … Bring
him the candidate lines as a card before this ships". Its Pre-flight asked him three other things. The run reached the
pick, stopped, and waited 35 hours for him in `animately-app-rollout-2026-12-16` (Watch `5d389d35`, closed by Lachy on
24 Dec with this fix in its place). Nothing was missing from the note: the grader read past its words.

**The rule.** A `parallel` or `serial` task whose brief hands Lachy a pick nobody has made is not Ready.

- **The grade asks it, or says why it cannot yet** (`skills/_shared/readiness-grade.md` § The grade, **A pick the brief
  hands him.**). Choices the grader can draw from the note are a decision of his, asked at the Pre-flight. Choices only
  the build can draw make the task Orient with p68-1's `probeFirst`. Any other is Orient, and the orient draws them.
- **The ranker holds the grade to the note.** `estate-rank.py` (its docstring's The pick is the rule's one copy) finds
  each line that hands him a pick. Unless a question he has answered on that note, a decision of his in the grade or a
  landed probe's fork names the pick's noun, the task goes to Orient (`why: "pick"`), whatever the grader said.
- **The Pre-flight leaves it out** as `orient`, its Dependent closure with it, with the reason `its brief hands you a
  pick not yet made: <clause>`. A Drop is not raised, since it is asked anyway; one he keeps goes the same way.
- **The reshuffle draws the choices** (`skills/orient/reshuffle.md` R2, R3 and R5.2) and puts them on its Board. When
  only the build can draw them it cuts the task as p68-1 does, the piece that draws them at `priority: high` so its
  queue starts it first, and the build asks the pick with those choices in its question. No second cut or hold is added.
- **The grader can settle what the script misreads**, in two forms only: `answered`, a question on the note's record
  that made the pick under another name, checked against that record; or `notAPick`, with why. Each one accepted is a
  warning he is shown at schedule's step 8 (or S7), and in orient-all's glance.

**The table is closed.** Five phrasings over 22 nouns, pinned row by row in `tests/estate-rank.test.mjs` R14: `<nouns>
come to him`, `bring him the <nouns>`, `bring the <nouns> to him`, `the <nouns> are his`, and `he has picked the
<nouns>` on a Verify line, none with a "not" or a "never" beside the verb. A specific noun (wording, layout) must be
named in the question; a generic one (options, lines) counts only on a line with no specific one. Read over the vault on
28 Dec, it finds a pick on 13 of 1,174 open task notes. A phrasing outside it is the grading brief's to catch.

**Accepted residuals.**

- Recall is a floor. "You choose which" and a bare "he picks" are left out, since most of their hits in the vault are
  false.
- A wrong `notAPick` still lets its task run, but he has been shown it.
- A question that uses the same specific noun about something else settles the pick, and a generic noun on a line with no
  specific one is settled by any question that says it.
- A `session` task is never read: he is in the room.
- A phrase the reader cannot part is read as one noun too many rather than one too few, which can send a sound task to
  orient. That way round is the cheap one, and `picksSettled` is the way out.

**Decided for him (p79-2, overturnable):**

- The rule is held by the script as well as the brief. A grade is a model's reading, and this one was in front of the
  model.
- An uncovered pick is Orient, never a One call the ranker words itself: the ranker has no choices to offer him.
- The noun is the match between a brief and its question, so a question keeps the brief's own noun and explains it
  beside it, and the rewords of schedule § 1.5 step 5 and orient-all § 2 step 6 keep it too.
- His recorded answers are his own Decisions, a hand-back's answer and an `orient ruling:` line, the latest answer to
  each question. A deferral, a call decided for him and a `Drop this task?` answer never settle a pick.
- `probeFirst` is reused with `priority: high`, so the ranking key gains no step.
