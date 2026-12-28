# The Stops pass — `/thread:repair --stops`

Repair's mode that clears the stops that are not Lachy's (p71-4, ADR 0090 § p71-4; CONTEXT.md **Stops pass**). The
owner rule (p71-3) reads every needs-you item `his` or `system`. This pass takes each `system` stop, one at a time,
clears it through thread-skill's own writers by the first of five rules that fits, and records every act in *Cleared
for you* (CONTEXT.md **Cleared for you**), the list he reads where he next sits down. S1a's engine moves are the one
write it does not record there: a move has no undo, and leaves one `## Notes` line on its chain and one line in the
pass's output. It runs with
nobody watching and asks nothing. Chorus's Stage sends `/thread:repair --stops` verbatim once a day while `stops` reads
`due` above zero; he can run it by hand too. This file holds the mode's only copy of its rules: repair's SKILL.md
points here.

**Plugin root.** This file is read as a file, never rendered: run its commands by
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

**The order.** S0 → S1 → S1a → S2 → S3 → S4 → S5 → S6 → S7. Every command below names its own `--now` only where a step says so;
the rest read the clock.

## S0. Scope, the never-list and the model

- **Scope.** Every rollout of every project, parallel and serial, read through one list: `unfinished-rollout.py
  stops`. The pass writes only through the nine commands below, and through S6's schedule runs, whose writes are
  schedule's own (its **Under the Stops pass.**). Each recording command writes the stop's `## Stops pass` entry on
  its home note and its pair of Cleared for you lines; nothing else of the pass's reaches a note but what S6's runs
  write, each run's items recorded as `scheduled` pairs (p72-10), and S1a's moves, the one write Cleared for you does
  not record.
- **Never.** The pass acts on a Felt check, a sign-in or a credential gate only by its named route (S4 § Routes, the
  stop's `route`, p72-1); it never acts on one that carries no `route`, a merge setting, a spend, an `unclosed` chain,
  a carried fix's Felt check or a check of feel or look (the owner rule's rules 1 and 2: never listed, and refused if
  named), a gate a rollback cannot undo (a `cannot_undo` class), a gate that Upkeep's fence or `live_publish_systems`
  refuses, unless every change the publish names is settled on his record (p72-2), or a stop on a paused rollout (it
  reads held; a routed Felt check is never held). It never writes a `## Launch`. (A browser check's task, which route
  `felt` files, carries its own: p72-9.) It never edits a note by hand, sends a notification, raises a Call, starts a
  schedule run but S6's (schedule's **Under the Stops pass.**), asks a question or runs an undo: an undo is his, run by
  repair on his word (repair § 3, *Overturning a Cleared-for-you line*).
- **Reads for route `felt`.** Besides the nine commands, the pass may run read-only `gh` and `git` reads (`gh pr
  view`, `gh pr checks`, `gh run view`, `git log`, `git show`) to make a Felt check an agent can make; none of them
  writes. No browser session, no key and no page load: a check that needs a browser session, or a key already on this
  Mac, is left to a task an agent makes it in, on its first pass (p72-9, S4 § Routes).
- **The nine commands.** These, and no other:
  1. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops` (read-only, S1 and S4);
  2. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <note>` (read-only:
     the `root` an older engine's writer runs from);
  3. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py stops-record` (`--act`, `--begin`,
     `--finish`);
  4. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py sign-ruling`;
  5. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py wait-on`;
  6. `python3 <root>/skills/execute/scripts/reconcile-rollout.py defer`;
  7. `python3 <root>/skills/execute/scripts/reconcile-rollout.py record-answer`;
  8. `python3 <root>/skills/execute/scripts/reconcile-rollout.py hand-back`;
  9. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py move-held --rollout <note>` (S1a).

  Commands 1 to 5 and 9 run from this plugin root, on every rollout (each is guard-exempt, unguarded or read-only); 6
  to 8 run from the rollout's own `root`, which command 2 prints.
- **The model.** The pass runs on Fable at `high` while `python3 ~/repos/tools/chorus/scripts/stage/fable-switch` prints `on`
  (Chorus ADR 0137), else on Opus at `high`, a failed command included; on a Login whose Fable allowance is spent it
  runs on Opus, logged, never a stop. Every recording command passes `--ran <model id>`, so each ledger line says what ran. It is not a
  scheduled scan that stays on Opus: each stop takes a judgement no script makes (which rule fits, whether a written
  ruling answers this gate, how to frame a proposal by how-lachy-decides § The Framing), the pass works across every
  project's rollouts, and a wrong call signs or parks in his name.
- **Parallel cells.** In a parallel rollout rules 1 to 4 reach a parallel cell too (p72-5, ADR 0090 § p72-5). Rules 1
  and 4 defer through `defer --closure`, which takes the stop and its `dependants` out together and retires each (its
  `## Queue` row and `## File-sets` line, its tree, its open PR closed with its branch) in one call; rule 2 names the
  wait through `wait-on`, which refuses a wait that would leave the rollout only waiting (nothing else of it on
  needs-you or able to run), since a parallel lead never comes back by itself when the work it waits on lands. A
  parallel rollout stamped with an engine snapshot from before p72-5 takes rule 3 only for its defers: `--begin`
  refuses its rules 1 and 4, naming p72-5, so they go to rule 5; rule 2 runs from this plugin root and takes it at
  once.
- **Decided for you is never his ruling.** An inline Decided-for-you paragraph (a `**Decided for you**` line, a
  Decided for you list in an ADR or a task note) is a call an agent made for him, never his ruling: it is never quoted
  as one. The quote fence refuses a quote under a `Decided for you` heading; the inline form is this sentence's.
- **Values in single quotes.** Every value the pass types (`--why`, `--pick`, `--what`, `--goal`, `--options`,
  `--ruling`, `--where`, `--place`, `--refused`) goes in single quotes, each `'` inside written `'\''`, so no shell
  expands it. A key and a home are copied from `stops`' JSON, never retyped from prose.

## S1. Read the list

Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops` and read its one JSON line:
`stops[]` (each `system` stop with its `key`, `home`, `held`, `pausedFor`, `elsewhere`, `rerouted` (p72-4), `last`
and `route`, on a chain's row its `dependants`, `question`, `fingerprint` and `launch`, on a parallel set-aside or
gate its `dependants` (p72-5), and on a row the pass handed back its `handed`, `unseen`, `behind` and `unlisted`),
`broken[]`, `unbuilt[]` (a parallel rollout's waits too, p72-5, and each Felt check waiting on an agent's task that
nothing runs yet, p72-9) and `owed[]` (each row with its `project`, p72-4), each `unbuilt[]` and `owed[]` row with the
`key` and `home` S6 records its run by and `tried`, when that run was begun, else null, and each `unbuilt[]` row with
`named`, when a pass named the wait, else null (p72-10),
`unrecorded[]`, `freed[]`, `engines[]` (p72-13: each serial chain still read by an older engine's rule that may move
while it is held, with its `engine`, `old` and `why`), `due` and `held`.
A `sign-in-room` hold (needs-you source `sign-in-hold`, p72-6) is the system's and is never in `stops[]` or `due`: it
lifts by itself, so the pass has nothing to clear. A Felt check that waits on an agent's open task (p72-9, § Routes
`felt`) is the system's and is never in `stops[]` or `due` either: that task makes it.
`due` also counts a handed-back row whose reading is unseen (its `unseen` true), so a pass runs to record it.
It counts every `engines[]` row too, so a pass runs to move it. It counts an `unrecorded[]` row of `of: scheduled` too,
one whose `stands` is true included (p72-10), so S2 closes a cut schedule run. `freed[]` (p67-2: the left-out rows his
Done on a hands-on step freed) is read-only and never counted: the
pass acts on none of it. `due` 0 ends the pass at S7 with `0 acts`. Any other exit ends it too: print its stderr line, write nothing.

## S1a. Move an old engine

(p72-13, ADR 0090 § p72-13.) An `engines[]` chain is one no Leg can begin by itself, or one all done with its Complete
never run. Neither gets to the Leg begin after a `stopped:` close that would move it, so every reader keeps reading it by
its old engine's rule. The Waiting list may list an all-done one, so its Complete Leg can begin at any time: the verb
reads the rule again under the chain's Leg lock, and a Leg that began first refuses the move. S1a moves each one to the
current engine before anything else is cleared, so the commands S3 and S4 run from its `root` are the current engine's.
For each `engines[]` row, one at a time:

`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py move-held --rollout <its rollout note>`, with the
Bash tool's `timeout: 600000` (it may fetch and cut).

- **It moved** (exit 0, `changed` true): print `engine [[<rollout>]]: moved <from> → <sha>`, each its first twelve hex.
  The verb has written the chain's `## Notes` line; the pass records nothing more.
- **It did not** (any other exit, or `changed` false): print `engine [[<rollout>]]: refused: <its stderr line>` (or
  `already at <sha>`). The verb wrote nothing. The row is left for the next pass: never marked his, never tried twice in
  one pass, and never recorded as a stop, since it is none.
- **A call its tool cut off** has no answer: run `stops` again. A chain gone from `engines[]` moved; one still in it is
  counted refused.

Then run `stops` again: S2 to S5 read that list. With no `engines[]` row S1a runs nothing.

## S2. Close what a cut left open

For each `unrecorded[]` row whose `stands` is false: `stops-record --finish --key <key> --home <home>`. It writes the
closing line from the row's own `began`, every field as typed there. A row of `of: overturned` is his undo, cut between
its note write and its line: `--finish` records it with his words from its `began`, and the pass never runs the undo
itself. A refusal (the task moved since) is recorded with `stops-record --act left --key <key> --home <home> --refused
'<its line>'`. A row whose `stands` is true is left: its writer never ran, and the next `--begin` or a `left`
supersedes it. One `of: tasked` (p72-9) is still a listed stop: S4 gives it `--act tasked` again, which takes up the task
the cut act filed, or files it under the name its `began` carries, never a second one. One `of: scheduled` (p72-10) is a
schedule run cut before its record was closed. Its `stands` is false once a task of it was placed, even when the rollout
it went into has since landed it, closed and been filed in Archive, so `--finish` closes it as above. One whose `stands`
is true placed nothing, and it is never left open: `stops-record --act left --key <key> --home <home> --refused 'its
schedule run was cut: it placed no task'`. No `--begin` supersedes it, and a later orient's placement would read as the
pass's.

## S3. Broken waits

For each `broken[]` row whose `held` is null (a queued chain row whose dependency never lands):

- Rule 4, when the row is obsolete, has no dependant and is no task he filed (`filed_by: lachy`, p83-1; that one takes
  the next bullet, and its set-aside rule 5): `stops-record --begin --act parked --key <key> --home <row>
  --why '<why>'`, then `defer --tasks <row> --rollout <its rollout note>` from its `root`, then `stops-record --finish
  --key <key> --home <row>`.
- Every other row, rule 2: `leg.py wait-on --rollout <its rollout note> --task <row> --broken --why '<why it waits on
  nothing>'`, which sets the row aside as `blocked`. Its stop is a set-aside the next `stops` read lists, and S4 takes
  that set-aside by its own rules: its rule 5 is how a broken wait reaches him.
- A `broken[]` row itself is never marked his: needs-you holds no broken-wait item, so a mark on one would reach no
  list he reads, and `stops-record --act his` refuses it. A row whose `wait-on --broken` is refused is recorded `left`
  (S5) and stays in `broken[]`, due, for the next pass.

A held row goes to S5.

## S4. The rules

When S2 or S3 wrote, run `stops` again first. Then, for each `stops[]` entry whose `held` is null, the first rule that
fits (the by-source table below names what each source takes); an act its source does not take is refused, and the
stop goes on to the next rule:

**Routes** (p72-1, ADR 0090 § p72-1). A Felt check, a sign-in or a credential gate, which the owner rule would call
his, reads `system` while it carries a `route`, and the pass tries that route before any rule; one with no `route` is
his and never listed. A routed stop takes its route's acts, `left` and `his`, and goes to rule 5 when its route is
spent or refused.

- **`sign-in`**: a chain's set-aside on a preflight sign-in, its chain `start: unattended`, the reason's server declared
  in its task's `## Launch`, and never handed back by a pass before (one pass hand-back per task). `stops-record --begin
  --act handed-back --key <key> --home <home> --why '<why>'` prints `{rollout, tasks, now}`; then `engine-snapshot.py
  resolve --rollout <rollout>` for the `root`; then, from that root, `hand-back --tasks <t> --now <now>`; then
  `stops-record --finish --key <key> --home <home>`. `--begin` refuses a chain on which a manual hand-over stands: mark
  it his (rule 5), its pick naming the hand-over. A `resolve` that prints no `root`: `stops-record --act left --key
  <key> --home <home> --refused '<its line>'`, and S5's guard on the next pass.
  - The row it handed back stays a stop (`act` `wait for a Leg`, `handed` set) until a Leg claims it. It reads one of
    three, first match: held_of's own (`paused`, `Leg open`, `lead unread`); `its chain waits behind another` (`behind`
    names the chain ahead); else `handed back: waits for a Leg` (`unlisted` names why its chain is off the Waiting list,
    else null). Its `held` is that reading, but null once the waiting reading has stood seen for 20 hours on its clock,
    which runs from the later of `waitingSince` and the chain's latest Leg `began`, `resumed` or `closed`.
  - For each such row: `unseen` true, S5's `left --held` records the reading; `held` null, `leg.py wait-on --rollout
    <rollout> --task <t> --not-taken --why '<why>'` takes it back, set aside again as it was, and it then reads his. A
    take-back refused (an open Leg) is recorded `left --refused`; refused again, S5's guard marks it his, its pick
    `Take over the open Leg: /thread:repair [[<chain>]] takes it over, and the row then runs or is set aside`.
  - A sign-in row whose `## Launch` does not declare its server carries no `route`: it is his already, its detail naming
    the Launch line to add. The pass never writes a `## Launch`.
- **`precedent`**: a gate-pending task stopped on the run route, every pending gate of which he signed in the same
  words on another task (its `## Approved gates` line, dated in his sign-off, no machine mark), none a spend, a
  `cannot_undo` class or a live publish. His sign-off is one of three forms only (p72-2): `(approved <date>)`,
  `(approved <date>, asked ahead at orient|schedule)` or `(approved <date>, Lachy's "<words>"…)`; a line the Stops
  pass, Upkeep, a standing approval, a Leg or the lead signed is never his precedent. `sign-ruling --task <t> --precedent <that task> --why '<why>'`.
- **`read-only`**: a gate-pending task stopped on the run route, every pending gate of which is a `credential:` gate
  that reads as a read-only read with a key already on this Mac and names no second act (a `then`, a `;`, or an `and`
  not followed by a read verb, reads as one). `sign-ruling --task <t> --ruling '<his ruling, verbatim>' --where
  '~/.agents/knowledge/how-lachy-decides.md' --why '<why>'`. A read with a declared read key never reaches the
  pass: execute's standing approval signs it first and records it in Cleared for you (p72-3).
- A gate stopped at Integration carries no route (`sign-ruling` refuses both signatures there): the owner rule reads
  it as before, and rule 3 may still sign a gate that is not a credential.
- **`felt`**: an `open` Felt check on a task that is not a carried fix, settled on its first pass, never held, by the
  first of three that fits:
  - *A read settles it.* Read what it names with S0's `gh` and `git` reads; when the read settles it, `stops-record --act
    checked --key <key> --home <home> --saw '<what it read>' --why '<why that settles it>'`, which records it passed by
    the agent.
  - *An agent can make it, but only in a browser session or with a key already on this Mac* (p72-9). `stops-record --act
    tasked --key <key> --home <home> --needs browser|key --what '<what to open or read, and what should be seen>' --why
    '<why>'` files one task an agent makes the check in, which records its result itself, and prints its name. The check
    then waits on that task: it is the system's while the task is open, and his once the task has ended with the check
    still open (landed, blocked, parked, dropped, not found, or taken out for a ruling), with no second pass and no
    second task. S6 schedules it. With `--waits-on <f>` it names an open task that already makes the check and files
    nothing. Name only an open task an agent can finish unattended that already makes this check, never a sitting or a
    conversation-gated task; otherwise file its own. With `--needs key`, word `--what` as a declared read key's line is
    worded, `read <service> <what> with <NAME>, read-only`, so execute's standing approval signs the read.
  - *Anything else is his*, rule 5 on this pass: a reading that fails it (no fix is filed), a key that is not on this
    Mac or a read that needs his sign-in, and a check any part of which is how something feels or looks. Its pick names
    the sitting or task that makes it (`Leave it open: …`).
- An `unclosed` chain (every row done, its Complete never run, off the Waiting list) is his and never listed:

  | Its why | Off the list because | Whose |
  |---|---|---|
  | `unclosed-hand` | no `start: unattended`: it is run by hand | his: its closing Leg is his to start |
  | `unclosed-hand-over` | a manual hand-over stands | his: that hand-over's prompt starts it |
  | `unclosed-silent` | no Leg acts next | his: a repair runs its Complete |
  | `unclosed-other` | anything else that keeps it off | his: a repair reads why |

1. **Its work cannot run where it was put** (a `work elsewhere` set-aside, `elsewhere` true; a row outside its chain's
   reach). A chain's or a parallel rollout's set-aside: `stops-record --begin --act rerouted --key <key> --home <home>
   --why '<why>' --place '<the checkout path, ~/…, or launch the work needs, then why>'` prints `{rollout, tasks, …}`
   (`--place` is required: the closing line's `place` is the only carrier of where its work goes, so the checkout path
   (`~/…`) or launch the work needs comes first, then why); then `defer --tasks <its tasks> --rollout <its rollout>`
   from the rollout's `root` (the stop and its `dependants`, in one call; `--begin` refuses a dependant that has an
   owner), or in a parallel rollout `defer --closure --tasks <its tasks> --rollout <its rollout>` (p72-5), which also
   drops their `## Queue` rows and `## File-sets` lines and retires each (its tree, its open PR); then `stops-record
   --finish --key <key> --home <home>`. A refused `defer --closure` (a member running or at Integration, a dependant
   `--tasks` does not name, a merged PR, which `resume` lands) is recorded `left --refused` (S5). The tasks read
   `status: open` in no rollout, and the closing line's `then: schedule` keeps them in `owed[]` until S6's schedule run
   places them, or, if it does not, their project's next orient. Rule 1 takes a task once (p72-4): a stop whose
   `rerouted` is set (its home's `## Stops pass` already holds a `rerouted` entry, any key) reads `elsewhere` false,
   and `--begin --act rerouted` refuses it, unless its `last` is an `overturned` with `undoes: his` and his words there
   ask for the reroute (S5): his words, never the reading, take it once more. A refused reroute goes straight to rule
   5, never `left`, its `--why` naming the place that did not take. So does a parallel `--begin` refused for leaving a
   wait the pass named as all its rollout holds (rule 2).
2. **It waits on other work.** A chain's `blocked` set-aside, or a parallel rollout's `blocked` task set aside at its
   run with no PR (p72-5): find the open task filed for that work, else name it: `leg.py wait-on --rollout <rollout>
   --task <t> --waits-on <f> --why '<why>'`, or, when nothing is filed, `leg.py wait-on --rollout <rollout> --task <t>
   --title '<the work it waits on>' [--surface <path>]… --why '<why>'`, which files it. A wait whose task is in no
   rollout sits in `unbuilt[]` until S6's schedule run places it, or, if it does not, its project's next orient. In a
   parallel rollout the task reads `status: open` with f in its `blocked-by:`, and its lead starts it once f lands;
   `wait-on` refuses a wait that would leave its rollout only waiting (nothing else of it on needs-you or able to run),
   since a parallel lead never comes back by itself when f lands: that refusal goes straight to rule 5, never `left`,
   its pick `Leave it set aside: …` naming f. Its other refusals, a PR and Integration included, follow S5. The
   rule is read again at each later parallel defer: once a wait is taken because another set-aside or gate keeps the
   rollout on needs-you, `--begin` of rule 1 or 4 refuses to take that keeper out (`[[w]] waits on work the Stops pass
   named, and this defer would leave [[R]] only waiting`), in this pass or a later one, and that stop goes straight to
   rule 5 too.
3. **A ruling of his already answers it.** Quote it verbatim, with where it is written: `~/.agents/knowledge/how-lachy-
   decides.md`, an ADR under `docs/adr/`, or the task's own `## Decisions`.
   - A gate: `sign-ruling --task <t> --ruling '<the ruling, verbatim>' --where '<file>' --why '<why it answers this
     gate>'`. It refuses a gate a rollback cannot undo, a gate Upkeep's fence or `live_publish_systems` refuses, and
     any pause but a stamped sign-off pause: that gate goes to rule 5. Its refusal and the owner rule are one reading
     (p72-2): a gate it refuses is his already, and so is every other gate of that task, its `waits` `sibling`.
   - A Webflow publish of one publish verb, every change of which is settled on his record (p72-2), is the one live
     publish it signs, quoting his ruling "Publish, and stop asking for these" from how-lachy-decides.md. A change is
     settled when one clause or sentence of his signs it on this task, or, for another chain's change named by its
     Webflow item id (its task link beside it or not; a link alone stays his), when a done task that stages it records
     his yes to it; his newest word on it decides, and a held sentence (`only`, `once`, `not`, `wait`, …) or a note of
     his still waiting on it makes it his. A change it cannot trace, an open-ended rider (`whatever else is staged`), a
     second act (a release, a deploy) or a change the live act publishes with no Webflow site named (`publish
     animately.co and the iOS app live`) stays his, the stop's detail naming the change and why. Its Cleared for you line names each change's record
     (`settled`) and its way back (`oldValue`, the task's `**Old value**` line).
   - A set-aside's question (the stop's `question`): `stops-record --begin --act answered --key <key> --home <home>
     --why '<why>' --ruling '<the ruling>' --where '<file>'` prints `{rollout, fingerprint, question, now}`; then, from
     the rollout's `root`, `record-answer --tasks <t> --rollout <rollout> --kind needs-you --ask '<question>' --answer
     '<the ruling, verbatim>' --fingerprint <fingerprint> --form hand-back --now <now>`, then `hand-back --tasks <t>
     --answer <the stamp record-answer printed>`, then `stops-record --finish --key <key> --home <home>`. Only a
     `## Needs you` question is answered this way; any other set-aside goes on to rule 4.
   - A gate on route `precedent` or `read-only` (p72-1): § Routes' `sign-ruling` form, its precedent named or its
     ruling quoted from how-lachy-decides.md.
   - After the pass signs a gate or hands back an answer in a parallel rollout, that rollout's other stops read
     `held: lead working` for the rest of this pass: the task reads `in_progress` (run route) or `review` (Integration
     route), the pass's own Run-record lines read as the lead's life sign for 45 minutes, and an `in_progress` task also
     counts while the lead's lease lives. Their writers refuse them with a `held:` line (S5), and a later pass reaches
     them. Under a sign-off pause the pass can sign every gate.
4. **It is obsolete** (its work landed another way, its target is gone, a later task replaced it). A task he filed
   himself (its note reads `filed_by: lachy`, p83-1) is never parked as obsolete, whatever its source: the helper refuses
   it, and it goes straight to rule 5, never `left`, its `--why` saying why it looks obsolete. A chain's row, or a
   parallel rollout's set-aside or gate (p72-5), with no `dependants`: `stops-record --begin --act parked --key <key>
   --home <home> --why '<why>'`, then `defer --tasks <t> --rollout <rollout>` from its `root` (in a parallel rollout
   `defer --closure --tasks <t> --rollout <rollout>`, which also drops its rows and retires it; a gate keeps its `##
   Gated inputs`), then `stops-record --finish --key <key> --home <home>`, which parks it (`parked-by: stops-pass`, a
   held park the next orient reads with its reason). A refused `defer --closure` is recorded `left --refused` (S5); a
   parallel `--begin` refused for leaving a wait the pass named as all its rollout holds (rule 2) goes to rule 5. A
   `left-out` or `take-out` task: `stops-record --act parked --key <key> --home <home> --why '<why>'`. A row with any
   dependant goes to rule 5.
5. **None of these.** `stops-record --act his --key <key> --home <home> --why '<why it is his>' --pick '<the agent's
   pick>' --what '<what it is, in plain words>' --goal '<how it ties to the goal>' --options '<what each option
   costs>'`, framed by how-lachy-decides § The Framing. `--pick` opens with the label of an option its stop's card
   offers, written whole, then a colon and why, so the orient that puts the card recommends that option (orient
   § 3.7's cards, `stop-cards`' STOP_CARDS); a pick that opens with none is put as `As proposed`, which a repair or the
   reshuffle carries out. The labels by source (a gate's card recommends nothing, so its pick is shown only):
   - `set-aside`: `Leave it set aside`, `Hand it back`, `Defer it`;
   - `hold`, `hand-over`, `hold-cycle`: `Leave it`;
   - `take-out`: `Run it again`, `Rewrite it`, `Park it`, `Drop it`, `Leave it for now`;
   - `left-out`: `Leave it`, `Schedule it`;
   - `felt-check`: `Leave it open`, `Passed`, `Failed` (p72-1);
   - a row the pass handed back (`act` `wait for a Leg`): `Leave it`; its pick for a refused take-back opens with no
     label, so the card puts it as `As proposed`.
   A `left-out` row a hands-on step holds is never marked: it is his (owner rule 1), so `stops[]` never lists it and
   the helper refuses it. Once his Done clears it, it is in `freed[]`, never counted or acted on: it waits for its
   project's next default or Steer-only orient, a child orient orient-all starts included, whose § 6 schedules it with
   no second ask about the step and then takes its step entries off the record.

| Source | Rule 1 | Rule 2 | Rule 3 | Rule 4 |
|---|---|---|---|---|
| a chain's `set-aside` | `--begin`, `defer` the closure, `--finish` | `wait-on` | the answer path, on a `question` | `--begin`, `defer`, `--finish` (parks), no dependants |
| a chain's `gate` | — | — | `sign-ruling` (a settled Webflow publish too, p72-2) | as above |
| a parallel `gate` | — | — | `sign-ruling` | `--begin`, `defer --closure`, `--finish` (parks), no dependants |
| a parallel `set-aside` | `--begin`, `defer --closure` the closure, `--finish` | `wait-on`, refused when it would leave its rollout only waiting | the answer path | `--begin`, `defer --closure`, `--finish` (parks), no dependants |
| `left-out`, `take-out` | — | — | — | `stops-record --act parked`, never a task he filed (p83-1) |
| a `broken[]` row | — | `wait-on --broken` | — | `--begin`, `defer`, `--finish`, no dependants |
| `hold`, `hand-over`, `hold-cycle` | — | — | — | — |
| a chain's sign-in `set-aside`, route `sign-in` | — | — | § Routes: `--begin`, `hand-back`, `--finish`, then `wait-on --not-taken` | — |
| a `gate`, route `precedent` or `read-only` | — | — | `sign-ruling`, § Routes' form | as a chain's `gate` |
| a `felt-check`, route `felt` | — | § Routes: `stops-record --act tasked` (a browser session, or a key on this Mac) | § Routes: `stops-record --act checked` | — |

A dash is rule 5, but on a `broken[]` row, which takes no `his` (S3): `wait-on --broken` sets it aside, and rule 5 marks
that set-aside. Older engines' writers (`defer`, `record-answer`, `hand-back`) run from
`engine-snapshot.py resolve --rollout <the stop's rollout note>`'s `root`. A `--begin` that prints `[no-change]` ends
that stop: it was already done.

## S5. Held, refused, overturned

- A stop whose `held` is set: `stops-record --act left --key <key> --home <home> --held`. Its reason is the reading
  itself, so a repeat under the same hold writes nothing.
- A row the pass handed back (p72-1) has its reading recorded by the same `left --held` whenever its `unseen` is true;
  a reading the ledger already holds prints `[no-change]`.
- A writer's refusal whose line reads `the stop reads held:` also gets `--act left --held`. Any other refusal:
  `stops-record --act left --key <key> --home <home> --refused '<its line, verbatim>'`.
- A stop whose `last` is a `left` with `refused`, refused again for a reason other than held, goes to rule 5. A
  `broken[]` row does not (S3): it is recorded `left` again, which writes nothing for the same refusal, and stays due.
- A stop whose `last` is an `overturned` with `undoes: his` (he took back a mark, and `last.why` holds his words): try
  the rules again with his words. If none fits, mark it his with a proposal that answers them.

## S6. Schedule what waits for schedule

(p72-4, ADR 0090 § p72-4.) Rule 1 leaves its tasks `status: open` in no rollout (`owed[]`), and rule 2, or route
`felt`'s `tasked` (p72-9), can name a wait whose task nothing builds (`unbuilt[]`): S6 hands them to schedule's
ask-nothing mode, its **Under the Stops pass.** When S2 to S5 wrote, run `stops` again first.

- **What it takes.** S6 takes only what this pass wrote: each `owed[]` row whose `key` and `home` are a `rerouted`
  this pass closed (its `stops-record --finish` printed `[written]`, S2's of a cut `rerouted` included), and each
  `unbuilt[]` wait whose `row` and `on` are a rule-2 `leg.py wait-on` this pass ran that wrote (its `noChange` false):
  its `--task`, and its `--waits-on` or the `filed` slug it printed; and each `unbuilt[]` wait whose `row` and `on` are a
  `tasked` this pass wrote, or one S2 finished (p72-9): its `--home`, and the task it printed after `->`. An older item
  is never retried: it stays listed for its project's next orient, as before p72-4, so each item costs at most one
  schedule run. A pass that wrote nothing has nothing here. An item whose `tried` is set is never begun again: `--begin`
  refuses it (p72-10).
- **What it skips.** S6 takes only a wait whose `why` reads `open` (repair § 7's own rule for this wait, **A wait**:
  a wait on a parked, running, reviewed or blocked task is only reported, and so is one on a task he filed himself,
  whose `why` reads `you filed it, so it waits until you pick this project up`, p83-1), printing each other as `not scheduled:
  wait [[<on>]] for [[<row>]]: <why>`. An item whose `project` reads `no project` gets no run (schedule touches no
  task outside its target project), printed `not scheduled: [[<task>]]: no project`. Each stays listed.
- **The runs.** There is one run per project and place: the rest are grouped by their `project`'s first name and the
  checkout their `place` names. An owed row whose place names a checkout other than its project's `Local:` gets its
  own run, that checkout its target repo; every other owed row, and every wait, joins the project's plain run. A second run
  for one project and place would meet the first one's unstarted note and be refused. Each run is one forked
  subagent running `/thread:schedule --tasks <slugs>` (each owed row's `tasks` and each wait's `on`, each slug once)
  with one more line in its prompt: `Under the Stops pass: owed [[<home>]] <key> place '<place>'; wait [[<on>]] for
  [[<row>]] of [[<rollout>]]; …; Stage: on`, one `owed` item per owed row and one `wait` item per wait, ending with
  exactly one `Stage: on` or `Stage: off`. A wait whose `rollout` is null (a Felt check's, its task in none: p72-9)
  leaves out its ` of [[<rollout>]]`. The `Stage:` word is the pass's own reading, made once here, of whether Chorus's
  `list_sessions` answers ToolSearch. `<home>`, `<key>`, `<on>`, `<row>` and `<rollout>` are copied verbatim from
  `stops`' JSON; `<place>` is in single quotes, each `'` inside written `'\''` (S0 **Values in single quotes.**),
  and a `;` inside the quotes belongs to the place. The runs go one at a time, since a run's step 2.6 baseline runs
  the verifier; with no fork tool the same runs go inline, in the same order. A run that returns its serial members'
  follow-up line (a mixed set) has that line run next, in this S6, its prompt line narrowed to those items.
- **The record.** (p72-10, ADR 0090 § p72-10.) Each item a run takes is one act in Cleared for you, an item being one
  `owed[]` row or one `unbuilt[]` wait, by its own `key` and `home`:
  - *Before the run*, for each of its items: `stops-record --begin --act scheduled --key <key> --home <home> --why
    '<what this pass did that left it for schedule>'`. The run's `--tasks` are the `tasks` they print, each slug once. A
    refused `--begin` drops its item from the run, printed `not scheduled: [[<home>]]: <its line>`; a run with no item
    left is not started.
  - *After the run*, and after a mixed set's serial follow-up line when it has one, for each of its items: `stops-record
    --finish --key <key> --home <home>`, which reads the rollout the run put its tasks in and prints it after `->`. It
    records a run that placed only some of an item's tasks too, its line naming the rest, which stay in `owed[]` for
    their project's next orient.
  - *An item nothing placed* (the run stopped, or the item left it), its `--finish` refused: `stops-record --act left
    --key <key> --home <home> --refused '<the run's stop line, or why the item left the run>'`.
- **Its model.** Each fork runs on the pass's own model (S0 **The model.**): no fork picks or switches one, since a
  run's grades and gate sweeps are judgements of the pass's own kind.
- **The place.** A parallel run takes the checkout an owed row's place names as its target repo. A serial run keeps
  an owed member only where S2 puts it in the checkout its place names; S2 plans from the member's own `## Launch`,
  which the pass never writes, so most rerouted chain members are dropped before S5 and stay owed for their project's
  next orient, each printed `not scheduled: [[<task>]]: S2 puts it in <works>, not its place '<place>'`.
- **The wait.** A `wait` item is only reported: placing its `on` in any live rollout empties `unbuilt[]`, since the
  wait reads that note's `rollout:`. A Felt check's does too, and the check goes on waiting on its task (p72-9).
- **A second chain.** S3's `is this project's live chain` WARN never stops a run: it writes the second chain and
  returns the WARN, since waiting for that chain would leave the tasks in no rollout and dropping a chain is a write
  the pass never makes; the two chains take turns on any shared place (ADR 0067 d9).
- **What it writes.** Only what the run writes: its note, stamped to start (its undo line), or its tasks joined to
  the project's running rollout (`joined [[<X>]]`, no stamp). The pass never supersedes a note, never makes a clone
  (the run takes the clone question's No) and never edits what a run wrote. S1a's moves are the one write Cleared for
  you does not record.
- **What it prints.** One line per run, `schedule [[<project>]] '<place or its Local:>': <the note> | joined [[<X>]]
  | <its stop line>`, then its undo line and its WARNs; and one `not scheduled: …` line per item it skipped or a run
  left out, with its why. A run that stops leaves its items listed for their project's next orient.

## S7. The last line

The pass's last line is the count of its acts, moves and runs: `<n> acts: <k> cleared, <h> his, <l> left; <e> engines:
<m> moved, <r> refused; <s> schedule runs: <p> placed, <t> stopped; <u> not scheduled`. `refused` counts every S1a call
that did not move its chain, one that printed `changed: false` included, so `<m>` and `<r>` add up to `<e>`. `cleared`
counts a `tasked` check (p72-9): it is not his while its task is open. S6's `scheduled` lines, and the `left` lines S6
writes, are counted in `<s> schedule runs` and `<u> not scheduled`, never in `<k>` or `<l>`, and `<n> acts` counts none
of them (p72-10).
