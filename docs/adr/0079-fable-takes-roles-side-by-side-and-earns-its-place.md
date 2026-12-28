# 0079 — Fable shapes every plan and tops the ladder; further roles earn their place side by side

Date: 2026-11-12
Status: accepted, not built (two sittings with Lachy on 2026-11-12: Chorus's thirtieth orient, recorded as Chorus
ADR 0119, and a `/thread:orient Thread Skill` reshuffle; builds as Phase 46). Amends ADR 0029 decisions 1 (a rung
may name a plan model, and a role its own), 4 (the plan judge rides with the planner), 5 (Integration never runs on
an all-Fable rung) and 7 (the record gains arms), and ADR 0037 decision 4 (the weekly Reflection's model). ADR 0029
decision 3 stands, but on a ladder that names a plan model a plan-stage climb no longer changes the plan's model or
effort; its decisions 2 and 6 and ADR 0037's other decisions stand as written. Within rollouts it overturns Chorus
ADR 0119 decision 9 ("everything else stays on Opus"), on his later word. The lock (`~/.agents/AGENTS.md` § Model
tier) was amended on 2026-11-12 and names this ADR (its wording as applied is at the end); what still gates Fable
in a rollout is the operator's ladder file (task p46-7), written once Phase 46 has landed.

*(Amended 2026-11-12 by thread-skill-p46-8: the 15 findings of review round 45adf20/cdf93d are settled in the
decisions and the Decided list, each marked "review #N", and the lock's edit later the same day outdated the
Status, decision 5 and the wording section, which now say what holds.)*

*(Amended 2026-11-13 by thread-skill-p46-1: decisions 1, 2 and 10 are built. A rung may name `plan`, a ladder's
`[role]` table gives `master-review`, `builder` or `investigator` its own model (decision 4's rule on an all-Fable
rung included), and Integration runs on the highest rung that is not all-Fable (`ladder.py`, the engine's `runOn` and
`integrationRungOf`). Decision 3's draw, its arms and their stamps are p46-2's.)*

*(Amended 2026-11-13 by thread-skill-p46-2: decisions 3, 4 and 8 are built. Decision 3: the share comes from the
ladder's `[share]` table (`ladder.py`) until p46-3; `reconcile-rollout.py mark-started` draws each role of a task's
kind by its slug at the task's first dispatch, the builder only when the task is hard (read then, once), and stamps
`arms:` on the note; a resume never stamps, and a task begun before the draw sits in no arm (`none`), as does a role
with no share. Decision 4: the engine reads the stamp only through `armOf`; a role on its own model (a Fable arm, or a
`[role]` model) records its climbs as no-ops and runs the full verification loop. Decision 8: `fold-journals` writes
one `role-call` Run record line per role per journal segment, a resume's segment its own, with `tokensPartial` where
the earlier segment's tokens are missing, and only into the record of a rollout whose engine reads the kind (an older
one reads a role-call line as live: engine-snapshot.md § Cross-version state). The lead's arm is stamped on the rollout note only (`record-entry`), the seam
Chorus Phase 104 reads: the model a lead ran on is Chorus's to record, so no Run record line carries a lead arm.
(Amended 2026-12-11 by chorus-p134-1: the lead is no longer drawn or stamped; every lead is Fable.) Across
versions, each rollout reads `ladder.toml` through its own snapshot, which refuses a key added after its cut: task
p46-7 writes `[share]` (or `[role]`, or `plan`) only once every live rollout's engine root reads the file
(engine-snapshot.md § Cross-version state). The exclusion of an Unreachable surface from the master review's draw is
built by p52-2, at `armOf`: a doubled master review takes `[role]`, then the rung, never its arm.)*

*(Amended 2026-11-14 by thread-skill-p46-4: decision 9 is built. `skills/reflect/scripts/arms.py`, loaded by the weekly
Reflection's `span`, reads each drawn role's two arms and the lead's (the lead's no longer, since chorus-p134-1 on
2026-12-11) inside the reading's window, each row by its own unit and every wider read declared in its header, with the
plans' before and after and the Fable calls by kind; a role's Fable ceiling is read from `ladder.toml`'s `[share]` until
p46-3, and `close` writes the reading's `arms` line, which the next reading's agreement reads back. Four readings are
declared, the reading's own:*

1. *Agreement: a ceiling moves only once three consecutive closed Reflections read the same signal (a win, a loss, or
   a trade named by Fable's better headline) at the same ceiling, a thin week skipped and any other ending the run. It
   is checked before the trade and the caution, so one week's trade or caution never reaches Lachy.*
2. *Landing: every agreed, traded or cautioned ceiling becomes a `- ceiling` item on the decision task, and the session
   deciding that task applies a yes to `[share]`. This departs from "three Reflections agree" landing it on its own
   (ADR 0037 decision 5): no writer can land a ceiling until p46-3 gives it a writable home, and task p46-10 removes
   the departure. (Amended 2026-11-23 by thread-skill-p46-3: p46-3 gave the ceiling no new home; the writable home and
   its writer are p46-10's, which removes the departure.) (Amended 2026-11-27 by thread-skill-p46-10: the departure is
   gone. An agreed ceiling lands by `tune.py --ceilings` at the weekly reading's step 14, with no decision-task item; a
   trade or a caution is a `- ceiling` item, which a yes applies through `tune.py --ceiling-yes`; a move to 0 is a
   caution, Lachy's.)*
3. *The plans' split: the first planner call on Fable that is not on the Fable rung. Before it a task's plan model is
   its first Slot's rung, after it its planner calls'; each side counts every task, planned or not, and leaves out only
   a planned task whose plan ran on the other model (and, before the split, a task on a rung no built-in ladder names).*
4. *Decision 7's "left out of the comparison": a fall-back leaves a task out of that role's comparison only, because
   roles draw on their own (decision 3); a climb to the Fable rung runs every role on Fable, so it leaves every role,
   the lead's included.*

*(Amended 2026-11-18 by thread-skill-p46-5: the Consequences' prompt check is built, for both arms (no prompt text
depends on the model or the arm). Every task call carries `ROUTINE_STEPS` (a read the tool cut off is run again, a
write only after a read shows it did not land, a cut-off test run is no run, rerun once, in the background past the
foreground cap); the code-writers carry `TASK_SCOPE` and their PR steps (`PR_STEPS_OPEN`, the reviser's
`PR_STEPS_UPDATE`), each ending in `NOT_IRREVERSIBLE`, which carves the task's own push and PR out of the Gated inputs
rule; the review judge carries `REVIEW_READS_DIFF`; and the escalation hand-over no longer says "you own it". The
Worktree safety preflight restores a stray (an agent's own out-of-scope edit, or a tracked file a test run, a verifier
run or the env bootstrap rewrote) as a routine step and keeps one STOP, for a hand edit the agent did not make. Each
rewritten "never" rule gives its scope and reason; two of them reach Integration's prompts too, `SLOT_TEXT` (the
integrator can be a Fable reader once every rung is all-Fable) and `branchTreeSetup`'s shared-checkout rule. The skill
text is bounded as the seven files the Shaping session, repair and the Reflection run (orient with `backlog.md` and
`reshuffle.md`, orient-all, schedule, repair, reflect) plus the eight `_shared` files they cite by path (asking,
engine-snapshot, execution-fit, grill-fit, plugin-root, readiness-grade, task-writer, vault-grammar): their 856 lines
holding a "never", "do not", "don't" or "must not" form, and the 11 bullets under a Don't heading that hold none of
those words, were triaged, and the rules whose own sentence gave no reason gained one. `asking.md` § 1 names the steps
that need no question, and orient, orient-all, schedule, repair and reflect each list theirs under § Steps that need
no ask. Follow-ups, out of this bound: `_shared/handoff-lifecycle.md` and `_shared/process-scan.md`; the lead's skill
text (execute's SKILL.md, `legs.md`, `away.md`); Integration's prompts beyond those two rules
(`INTEGRATION_PREFLIGHTS`' Scope STOP, `branchTreeSetup`'s fetch-failed STOP, a transient failure that could become a
one-retry routine step, and `ROUTINE_STEPS` for the integrator); the `LEAN_TESTS_SHORT` copy, the writing-lean-tests
skill's owner's; the out-of-repo files the skills cite (`~/.agents/knowledge/how-lachy-decides.md`,
`~/repos/workspaces/_shared/workspace-registry.md`, `~/repos/workspaces/_shared/scripts/native_workflow.md`); and the
script output a skill session reads.)*

*(Amended 2026-11-18 by thread-skill-p46-6: decision 5 is built. Session-run work records the model id and effort that
ran beside the result it already writes, and takes no arm: the estate pass's and schedule's graders on each `grade`
line (`estate-dispatch.py log --model --effort`), the Monthly audit's reader on its `time-lost` audit line (`reflect.py
ledger`), the owner labellers on the Reflection's `attention` line (`reflect.py attention`), the Reflection on its
`reflection` line (`reflect.py close`), orient on each task whose body its reshuffle writes, and every repair run that
acts on its rollout note's `## Notes` (a `- <date> repair: ran on <model id> at <effort>` line, which the weekly
Reflection reads as metadata, never as friction). The session names its own model, as the harness gives it, and its
effort from `$CLAUDE_EFFORT`, unrecorded when unset; for agents it started on another model or effort it names theirs,
an effort not known left unrecorded, so the lead's own is never recorded as theirs. Two repair runs record none: a
close-out (repair § 1), which writes nothing else in the vault, and a serial chain's repair (repair § 7), which writes
no `## Notes` line by hand. Nothing here reads a ladder or sets a model, which stays Chorus's (Chorus ADR 0119). With
neither flag a line is as before. No measure reads them yet.)*

*(Amended 2026-11-23 by thread-skill-p46-3: decisions 6 and 7 are built. Decision 6: each drawn role's share at its draw
is its Fable ceiling (the ladder's `[share]` value, read as the ceiling) times a pace read per Login from the quota
store by `skills/execute/scripts/fable_pace.py`: half the ceiling when the Login's Fable and general weekly windows are
even, less when Fable is further used, more when it is behind (the whole ceiling at most), nothing when Fable is spent;
a missing, stale or ended reading, or no Login, paces 0, so every role draws Opus, never a stop. `reconcile-rollout.py`
paces both draws (mark-started's, record-entry's; since chorus-p134-1, 2026-12-11, mark-started's alone) and writes
one `fable-share` Run record line per draw. Decision 7: the
engine cannot see a refusal's text, so a Fable dispatch still dead after its retry is read as its Login's allowance
refused: it runs once more on Opus, and every later Fable dispatch of the call runs on Opus at once, each `ran` entry
marked `asked` and `fellBack`, the row's `allowance` stamped `fell_back:` on the note; only that Opus rerun's death is an
allowance block, `blocked` with an `allowance refusal` diagnosis, never plan feedback, retried as a quota block (or
resumed as a Lost call under a usage limit the lead knows of). The fold reads the refusal's text after the fact as a
role-call's `refused`. The billing refusal ("payment is past due") kills every model and the lead, so no fallback can
run there; it is left out on purpose.)*

*(Amended 2026-11-27 by thread-skill-p46-10: decision 6's home and writer, and decision 9's landing, are built. Each
drawn role's Fable ceiling lives in the Rollout settings, `rollouts.toml`'s `[defaults] fable_ceiling_<role>` (an
integer percent, machine-wide, the first schema-10 keys), and the ladder's `[share]` is its seed, read only for a role
the settings do not set (`rollout-settings.py`'s `fable_ceilings()`, the rule's one copy). `skills/reflect/scripts/tune.py`
is its one script writer, each move one `ceiling` line in `tunings.jsonl`: `--ceilings` lands a ceiling three
Reflections agreed on, inside the Guardrails, at the weekly reading's step 14 (ADR 0037 decision 5); `--ceiling-revert`
undoes a landing a later reading finds breaching its declared risk (arms.py's CEILING_RISKS: the role's own measured
tokens per merge in the move's direction, never a rollout's breach); `--ceiling-yes` applies Lachy's yes to a trade or a
caution on the decision task. `ladder.py`'s CLI prints the engine view, its `share` each role's resolved ceiling, so
reconcile's draws and the engine's doubled-review first reviewer (ADR 0081) read the same value. A rollout on an older
Engine snapshot ignores the new keys and keeps reading the seed until it finishes.)*

*(Amended 2026-12-11 by chorus-p134-1, on his word of 10 Dec 2026: "Chorus starting with any rollout lead that starts
with Fable rather than Opus." Asked whether the lead or every part should start on Fable, he picked every lead on
Fable, the rest still measured. What holds: the lead leaves decision 3's draw and decision 9's reading.
`reconcile-rollout.py record-entry` draws nothing, stamps nothing on the rollout note and writes no `fable-share`
line, and `arms.py` reads no lead arm, no lead tokens and no footing log. The master review, the builder of a hard task
and the investigator stay measured, drawn and read as before. The Session half is Chorus ADR 0052 § Amended 2026-12-10
(built by chorus-p132-1): the Stage reads a rollout note with no `arms:` stamp as Fable and only `lead=opus` as Opus.
The ladder's `[share] lead` and the Rollout settings' `fable_ceiling_lead` stay accepted, so an operator file that
names them still loads, and nothing reads them. (Amended 2026-12-25 by thread-skill-p77-1: both keys are now refused,
each refusal naming its line and saying to delete the entry.) The lock's Thread line still lists the lead among the
measured arms; bringing it into line is chorus-p134-2's. (Amended 2026-12-24 by thread-skill-p77-4: that landed on
11 Dec 2026, `~/.agents` commit `e2d2fe7`.))*

## Context

ADR 0029 kept Fable off the built-in ladder and said a replay of hard rollout tasks would decide whether it joins.
That replay was dropped on 2026-10-09 and never ran. Fable 5.2 shipped on 2026-11-09, and on 2026-11-12 Lachy ruled
on it twice.

**At Chorus's orient** (Chorus ADR 0119 decisions 1 and 2, his): Fable shapes every plan, in a Session and in a
rollout, and is the top gear when Opus fights. That ADR names the rollout half as this repo's.

**At this repo's orient, later the same day.** A first draft here made Fable a rung reached only when a task was
about to be set aside. He rejected it: *"I don't want to use it just as a last resort. I want it to be part of the
many tools that we use … Where do we think the rollout and thread system would benefit from Fable? … we can earn
the right of using it more, log it, and see the effectiveness of it."* Offered three widths, he picked the widest:
*everything, now.* On the weekly allowance: *"I have four different accounts and if I need to get more accounts,
I'm happy to get more … using them in a way that feels balanced so that we're not burning all the Fable credit
(and then we have this Opus credit that we could be using) … I don't want to have this stuff locked … that doesn't
have to be perfect either."*

What was known on 2026-11-12:

- **Published.** Anthropic's own results put Fable 5.2 ahead of Opus 5.5 on agentic coding (FrontierSWE v2 69.9%
  to 62.3%, FrontierCode 2.0 49.1% to 45.5%) and on long jobs (Remote Labor Index 41.3% to 21.3%), and report Fable
  at `high` matching Opus at `max` for about half the cost per task. The one independent number is Artificial
  Analysis's index, 62 at `high` against 59. Nothing independent measures coding, and nothing at all measures
  orchestration, plan judging or review. Anthropic's guidance: start at `high`; gains above it are uneven. The
  token price is twice Opus's.
- **Behaviour.** Anthropic's prompting guide says Fable 5.2 follows "never" rules to the letter, that cautions pile
  up where several agents work together so it holds back routine steps, that it makes changes nobody asked for when
  told it owns the code, and that its summaries leave small changes out.
- **The Run record,** from mid-October: 860 tasks merged across 90 rollouts; 111 were set aside because no plan
  passed its judge on the top Opus rung, 28 blocked in implementation and 7 spent their review rounds; the first
  review asked for changes on 436 of 683 tasks. The weekly Reflection of 2026-11-09 traced Escapes in four rollouts
  to the master review passing code a later review flagged.
- **Allowance.** Each Claude Login has its own weekly Fable window beside its general one, and all four Fable
  windows read 0% used. Whether Fable use also draws down the general window was not confirmed then. *(Answered
  2026-11-23 by thread-skill-p46-3's probe, on the dummy Login, Chorus's primary, read from the quota store's poller
  writes, whole percents: the general window read 2% at 09:34Z and at 09:44Z, no background drift over those ten
  minutes, and Fable 0%. One `claude -p --model fable` run, 09:44Z to 10:25Z, wrote 13 chapters of a 20-chapter text,
  about 135k output tokens (about 405k characters of text and tool input, plus about 33k estimated thinking tokens)
  on 2.3M input tokens (2.09M cache reads, 211k cache writes, 32 uncached), and was stopped once Fable had risen 3
  points. Fable read 1% at 10:04Z, 2% at 10:14Z and 3% at 10:24Z; the general window stepped from 2% to 3% between
  10:04Z and 10:14Z, as Fable went from 1% to 2%, and both still read 3% at 10:35Z. So Fable use appears to draw
  down the general window too, about one general point to three Fable points at the store's resolution; other use of
  the primary Login in that hour cannot be ruled out. Pacing works either way: each draw reads both windows as they
  stand.)*
- **The engine.** A Rung holds one model for every role, so "Fable plans, Opus builds" cannot be said. A
  model-allowance refusal reads as a transient failure, which stalled two rollouts in September 2026.
- **The lock, later the same day.** `~/.agents/AGENTS.md` § Model tier was amended on Lachy's word by an agent
  (his answer to the plan: "can you do this edit yourself?"; `~/.agents` commit `6051214`, workspaces ADR 0014
  decision 5). It now names this ADR, and puts reflections on Fable.

## Decision

His, at Chorus's orient (the rollout half of Chorus ADR 0119):

1. **Fable shapes every plan the engine drafts.** A Rung may name a plan model. The planner, the plan reviser and
   the plan judge run on it, at `high`, on every rung; the judge rides with the planner. A task whose
   `plan_approval` gives it no plan gate stays without a plan: this ADR changes no `plan_approval` default
   (review #1). A plan-stage climb no longer strengthens planning: it moves the task's rung, so the later stages
   start higher, and changes neither the plan's model nor its effort. A plan still rejected after its rounds is set
   aside as today, and the Overrun (PR lachyts/thread-skill#312) and task p39-21 take it from there (review #2). On
   a ladder that names no plan model, the built-in one among them, planning runs on the rung and climbs with it as
   before.
2. **Fable tops the ladder.** The operator's file gains a third rung, every role on Fable at `high`. A task that
   fights reaches it by ADR 0029's Escalation, unchanged: one rung, once per stage. Integration never runs on this
   all-Fable rung: it runs on the highest rung below it, whatever rung the task reached (this amends ADR 0029
   decision 5; review #4).

His, at this repo's orient:

3. **Further roles run side by side and earn their place.** A **Role** may name its own model, and four start in
   two **Arms**, Opus and Fable, under the engine's names (review #12): the master review (every round), the
   builder of a hard task, the investigator (the agent of a `scope: read-only` task) and the lead of a rollout. A
   task is hard when its `work_depth` is deep or its `scope` is cross-cutting (schedule § 4.7's two marks), read
   once at its first dispatch and stamped with its arm. A reached `rung:` never makes a task hard (review #15). A
   task falls in an arm for a role by a draw fixed by its name, a rollout's lead by a draw fixed by the rollout's
   name, and each role draws on its own. Nothing picks an arm by how hard the work looks. The arm drawn is stamped
   on the task note, as its rung is, so a resume or a later dispatch keeps it. *(Amended 2026-12-11 by
   chorus-p134-1, on his word of 10 Dec 2026: three roles are drawn, the master review, the builder of a hard task
   and the investigator. A rollout's lead is in no arm and draws nothing: every lead is Fable, Chorus's to open.)*
4. **Both arms run under the same rules:** the same review rule, round budgets, gates and Escalation. Which model a
   role runs on (review #3): on a rung where every role is Fable, the rung's model wins for every role; below it, a
   role's own model wins. A role in its Fable arm has no stronger pass to climb to, so its climbs are recorded as
   no-ops, and the Reflection reports climbs per arm so the difference is visible. A task that climbs to the Fable
   rung leaves the comparison from that call on, and the record says so.
5. **Session-run work records what ran, and has no arm yet.** Orient, the estate pass, schedule's grading, repair
   and audits run on the model Chorus's footing gives their Session (Chorus ADR 0119) and record it. Nothing
   measures their outcome today, so nothing here widens or shrinks them. The weekly Reflection runs on the model
   the lock gives it (reflections are Fable's under workspaces ADR 0014), though Fable is one of the arms it
   judges: the comparison of arms is computed by script, and a role's Fable ceiling (decision 6) changes only by
   ADR 0037 decision 5 (three agreeing Reflections, no Guardrail breached), so the reader's model decides nothing.
   *(Amended 2026-11-12: this read "stays on Opus at `xhigh`" until the lock's edit.)*
6. **The Fable share is paced to the allowance, under a Fable ceiling.** Per Login, pacing moves the live share of
   work drawn into Fable arms with what is left, so that the Fable window and the general window run down together
   through the week, never above the role's **Fable ceiling**: the most of a drawn role's work its Fable arm may
   take, a rollout setting, one per drawn role. *(Amended 2026-11-23 by thread-skill-p46-3: the Fable ceiling stays
   the ladder's `[share]` table, read as each drawn role's ceiling, and reconcile paces the live share under it per
   Login; task thread-skill-p46-10 gives the ceiling its home in the Rollout settings and its one writer. Built
   2026-11-27 by thread-skill-p46-10: `rollouts.toml`'s `fable_ceiling_<role>`, seeded by `[share]`, written by
   `tune.py`.)* It is not the **Parallel ceiling** (the most Slots a Queue holds)
   or the retired model-tier **Ceiling**. One mechanism each: pacing moves the live share, and only the Fable
   ceiling is a Tuning (decision 9; review #7). Pacing need not be exact, and allowance left over at the week's end
   is fine. Nothing is held in reserve for hand sessions. The rule takes any number of Logins. Pacing governs the
   drawn arms only: plans (decision 1), the Fable rung (decision 2) and ADR 0081's first reviewer take Fable first,
   whenever there is room, and the arms get what is left (review #4).
7. **Nothing locks.** When a Login's Fable allowance is spent, a call that would run on Fable (a plan, the top rung,
   a Fable arm) runs on Opus, the Run record says so, and that task is left out of the comparison. An allowance
   refusal is its own outcome, never a transient failure and never a stop. A lead cannot change its own model
   mid-run, so the leading arm opens last, once Chorus restarts a lead whose Login has reached Fable's line (filed
   there). *(Amended 2026-12-11 by chorus-p134-1: there is no leading arm; every lead opens on Fable, and a Login
   whose Fable allowance is spent is Chorus's to handle.)*
8. **The Run record carries the measure:** for each role of each task call, the model and effort that ran, its
   tokens, its outcome and, for a drawn role, its arm.
9. **The weekly Reflection reads each drawn role's two arms** inside its window: rejected plans, the first review's
   verdict, review rounds, climbs (review #3), Escapes, tokens per merge and the Hands-off rate. It also reports
   Fable calls by kind (plans, the Fable rung, ADR 0081's first reviewer and each drawn role), so what took Fable
   first is visible beside the arms (review #4). A change of a role's Fable ceiling is a Tuning and lands by ADR 0037
   decision 5: three Reflections agree and no Guardrail is breached, tokens per merge among them. Pacing's moves
   are no Tuning (review #7). A trade (ADR 0037 decision 1) goes to Lachy's decision task. The same reading says
   when another Login would have carried Fable work that fell back to Opus. *(Amended 2026-12-11 by chorus-p134-1:
   the drawn roles it reads are three; the lead is in none, so no lead row, lead tokens or Fable lead count is read.)*
10. **The built-in ladder is unchanged** (ADR 0029 decision 2): with no operator file, every role runs on Opus.

Considered:

- *A last-resort rung* (this repo's first draft, rejected by Lachy): it uses Fable least where it may help most.
- *Planning as a drawn arm* (this repo's second draft): he had already ruled, at Chorus's orient, that Fable shapes
  every plan.
- *A plan for every task* (this ADR's first text, "Fable plans every task"): a plan on every one-file task would add
  a judge round to each, and his ruling was about plans (review #1).
- *Switching the further roles to Fable outright and comparing weeks:* rollouts differ too much week to week for a
  before and after to mean anything.
- *One draw per task for all its roles:* it cannot tell a better review from a better build.
- *Hardness read from the reached `rung:`* (this ADR's first text): it picks tasks by their own failure, so the
  arms would differ by the work they drew (review #15).
- *Integration on the Fable top rung, as ADR 0029 decision 5 read:* every Integration would move to Fable, and pacing
  only the share could not then balance the windows (review #4).
- *A reserve for hand sessions* (offered to Lachy, turned down): capacity is his to add, and a reserve leaves
  allowance idle by design.
- *The blind replay ADR 0029 named:* a taste test of a few plans. The Run record gives counts over hundreds of
  tasks instead.

## Consequences

- Planning has no Opus arm, so nothing here measures it against Opus. The count of rejected plans before and after
  is all the Reflection can say, and it should say that plainly.
- The prompts a Fable role runs are checked against Anthropic's Fable 5.2 guidance before any of this is switched
  on: a "never" rule carries its scope and its reason, steps that need no approval are named, and no line tells the
  model to think less.
- Chorus builds the Session half as its Phase 104 (Chorus ADR 0119): the conductor's Fable gears and the Login pick that
  reads Fable's window. Two things are filed there from this ADR: a lead drawn into the Fable arm opens on Fable,
  and Chorus ADR 0119 decision 9 and the lock's wording are brought into line with this one. *(Amended 2026-12-11 by
  chorus-p134-1: every lead now opens on Fable, undrawn, by Chorus ADR 0052 § Amended 2026-12-10; the lock's Thread
  line is chorus-p134-2's.)* *(Amended 2026-12-24 by thread-skill-p77-4: that landed on 11 Dec 2026.)*
- fresh-review draws its own lead and checker Opus or Fable for hand sessions only (workspaces ADR 0014), and
  rollouts keep this ADR's draw, so no change is drawn twice. That comparison is read in the weekly Reflection too
  (task p46-9).
- CONTEXT.md gains **Role**, **Arm**, **Fable share** (with its **Fable ceiling**) and **Shaping session**;
  **Parallel ceiling** names the Fable ceiling it is not; **Rung** names the plan model and the two judges that do
  not ride with it, and **Top rung** no longer carries an Integration when it is all-Fable.

## The lock's wording, as applied (`~/.agents/AGENTS.md` § Model tier)

This ADR proposed a wording for Lachy's hand edit. On 2026-11-12 an agent applied one on his word (`~/.agents`
commit `6051214`, workspaces ADR 0014 decision 5). Its Thread line, as it stands:

> - **Thread rollouts** (thread-skill ADR 0079): measured arms beside Opus, by Role: the final review, hard builds,
>   the blocked-task investigator and the lead. A Role keeps or widens its Fable arm on the weekly Reflection's
>   numbers.

*(Amended 2026-12-24 by thread-skill-p77-4: the quote above is history, and the list below compares that wording.
The line was reworded on 11 Dec 2026 (`~/.agents` commit `e2d2fe7`), on 19 Dec (`318a7ba`) and again on 23 Dec 2026
(`7595845`). It now reads: "**Thread rollouts**: every rung is Opus, `high` climbing to `xhigh`
(`~/.config/thread/ladder.toml`). No role is drawn onto a Fable arm.")*

Where it differs from what this ADR proposed:

- (a) One wording serves three ADRs (this one, Chorus ADR 0119 and workspaces ADR 0014), not two.
- (b) It says "the final review" and "the blocked-task investigator", which this ADR reads as the master review and
  the investigator (decision 3, review #12). The lock is his file and is not edited from here.
  *(Superseded 2026-12-15 by `_shared` ADR 0034, his ruling of 2026-12-11: an agent edits the section when the edit
  passes that record's decision 1 test.)*
- (c) It names Fable's plan and top rung only on its Chorus line (Chorus ADR 0119), which covers a rollout's plan
  and its last rung.
- (d) "Everything else stays on Opus" is gone: workspaces ADR 0014 names further places.

The wording this ADR proposed, for the record:

> **Opus 5.5 is the default tier. Fable 5.2 takes the plan, the grill (on trial) and the fights** (Chorus ADR
> 0119). **In thread rollouts it also runs in measured arms beside Opus** (thread-skill ADR 0079): the final review,
> hard builds, the blocked-task investigator and the lead. A role keeps or widens its Fable arm on the weekly
> Reflection's numbers. Everything else stays on Opus.

## Decided for him (overturnable)

- Fable's effort → `high` everywhere (technical: Anthropic says most of the gain arrives by `high`; Chorus ADR 0119
  decision 7 says the same).
- The plan judge → rides with the planner (technical, from Chorus ADR 0119: a weaker judge second-guessing a
  stronger planner costs rounds).
- Which tasks get a plan → those `plan_approval` gives a plan gate, as before (technical, review #1: his ruling was
  about plans, and a plan for every one-file task would add a judge round to each).
- A plan-stage climb → on a ladder that names a plan model, moves the task's rung, never the plan's model or effort
  (technical, review #2: there the plan already runs on the strongest model; a plan still rejected is set aside,
  and the Overrun takes it from there). On a ladder that names none, the built-in one among them, planning climbs
  with the rung as before (decisions 1 and 10).
- Role model against rung model → the rung's on an all-Fable rung, the role's below it; a Fable arm's climbs are
  recorded no-ops, read per arm (technical, review #3).
- Integration → the highest rung below the all-Fable one; pacing governs the drawn arms only, and the rest take
  Fable first (technical, review #4: a Fable top rung moved every Integration to Fable, and pacing only the share
  could not balance the windows).
- The share → pacing moves it under a per-role Fable ceiling, and only the Fable ceiling is a Tuning (technical,
  review #7: two mechanisms setting one number would fight).
- The drawn roles → the engine's names: the master review, the builder of a hard task, the investigator and the
  lead (technical, review #12). *(Amended 2026-12-11 by chorus-p134-1: the lead is no longer drawn, on his word.)*
- Old `arms: lead=` stamps on rollout notes → left in place, and nothing in this repo reads them (technical,
  chorus-p134-1: a drawn stamp cannot be told from a hand-set `lead=opus`, the one way Chorus ADR 0052 keeps to hold a
  lead on Opus, and the notes belong to live leads).
- The `lead` key in `[share]` and `fable_ceiling_lead` → still accepted, read by nothing, until no live rollout runs
  on an Engine snapshot from before chorus-p134-1 (technical: an older snapshot still draws on it, and a parser that
  refused it would stop an operator file that names it). *(Amended 2026-12-25 by thread-skill-p77-1: that wait is over,
  so both keys are refused, with the line and the remedy. The operator's two files name neither, and the older chains
  still running each read through their own frozen parsers. A stored Run record line that holds `lead` or `leads` still
  reads; a new one is refused.)*
- Hardness → `work_depth: deep` or `scope: cross-cutting`, read once at first dispatch and stamped with the arm
  (technical, review #15: a reached rung picks tasks by their own failure).
- The draw → fixed by the task's name, one per role, stamped on the note (technical: choosing by feel flatters
  whichever model gets the hard-looking work, and a stamp keeps a resumed task in its arm).
- Session-run work → recorded, no arm yet (technical: nothing measures its outcome, so an arm would decide
  nothing).
- The Reflection → runs on the model the lock gives it (technical: the comparison is computed by script and a
  Fable ceiling moves only by ADR 0037 decision 5, so the reader's model decides nothing).
- The pacing rule → per Login, Fable and general allowance run down together (priorities: his words, "balanced",
  "not locked", "doesn't have to be perfect").
- Who changes a Fable ceiling → three agreeing Reflections inside the Guardrails; a trade is his (technical: ADR 0037
  decisions 1 and 5 already draw that line).
- The order → the allowance-refusal outcome and the prompt check land before anything is switched on (technical:
  the refusal stalled two rollouts in September).

## Amended 2026-12-23: Opus takes every Role while Fable 5.2 is the newest Fable (Chorus ADR 0137)

Lachy's ruling, with Opus 5.6 out. The operator's ladder (`~/.config/thread/ladder.toml`) now has two rungs, Opus at `high` and `xhigh`: no `plan`, no all-Fable top rung, no `[share]`. So decisions 1 to 3 have nothing to act on, and no Role is drawn. No engine code changed. A task stamped `arms: …=fable` before the change keeps its arm, and one whose `rung:` was `fable-high` reads as the top rung, logged as drift. The comparison code stays for a new Fable's trial (Chorus ADR 0137 decision 2). The weekly reading behind it (21 December, against Opus 5.5): hard builds, Opus 11 of 12 hands-off with no escape, Fable 4 of 5 with one; the final review too thin to read.

*(Amended 2026-12-25 by thread-skill-p77-1: when a new Fable's trial brings the kept ladder file back, its `[share]` block comes back without its `lead` line. The kept copy still holds `lead = 0.5`, which `ladder.py` now refuses, and a refused ladder halts every call. The other three Roles come back as they are.)*

## Amended 2026-12-28: every Fable choice asks Chorus's one switch (thread-skill-p81-1, Chorus ADR 0137 decision 7)

Thread chooses Fable only while Chorus's `fable-switch` prints `on`. `ladder.py` is its one reader. A rung's `model` and `plan` ask the switch itself; a `[role]` entry, a `[share]` entry and a `fable_ceiling_<role>` ask their role's own place, which a trial can turn on alone. What is off reads as absent, and the operator's files are never written, so turning the switch on brings everything back. With no rung left the built-in ladder runs, so an off switch never halts a rollout. The weekly reading keeps comparing the two arms, but it lands, reverts and offers no ceiling for a role that is off, and Lachy's yes to one is refused and recorded as moot: written, it would do nothing now and land unannounced at the next flip.

- What asks → `ladder.py --live`, which the lead passes as `args.ladder`, and `engine_view()`, live by default (technical: an importer cannot forget to ask).
- The bare command → prints the files as written and never asks (technical: Chorus's trial checks its candidate file with it, in every engine root, while the switch still reads off, and would refuse a filtered answer).
- A task already stamped `arms: …=fable` → keeps its arm (Chorus ADR 0137: moving it would spoil the comparison).
- A rollout on an Engine snapshot from before this → reads the files as written until it ends or moves.
