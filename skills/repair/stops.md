# The Stops pass — `/thread:repair --stops`

Repair's mode that clears the stops that are not Lachy's (p71-4, ADR 0090 § p71-4; CONTEXT.md **Stops pass**). The
owner rule (p71-3) reads every needs-you item `his` or `system`. This pass takes each `system` stop, one at a time,
clears it through thread-skill's own writers by the first of five rules that fits, and records every act in *Cleared
for you* (CONTEXT.md **Cleared for you**), the list he reads where he next sits down. It runs with nobody watching and
asks nothing. Chorus's Stage sends `/thread:repair --stops` verbatim once a day while `stops` reads `due` above zero;
he can run it by hand too. This file holds the mode's only copy of its rules: repair's SKILL.md points here.

**Plugin root.** This file is read as a file, never rendered: run its commands by
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

**The order.** S0 → S1 → S2 → S3 → S4 → S5 → S6. Every command below names its own `--now` only where a step says so;
the rest read the clock.

## S0. Scope, the never-list and the model

- **Scope.** Every rollout of every project, parallel and serial, read through one list: `unfinished-rollout.py
  stops`. The pass writes only through the eight commands below. Each recording command writes the stop's `## Stops
  pass` entry on its home note and its pair of Cleared for you lines; nothing else of the pass's reaches a note.
- **Never.** The pass never acts on a Felt check, a merge setting, a spend, a credential or a sign-in (the owner
  rule's rules 1 and 2: never listed, and refused if named), a gate a rollback cannot undo (a `cannot_undo` class), a
  gate that Upkeep's fence or `live_publish_systems` refuses, or a stop on a paused rollout (it reads held). It never
  edits a note by hand, sends a notification, raises a Call, starts a schedule run, asks a question or runs an undo:
  an undo is his, run by repair on his word (repair § 3, *Overturning a Cleared-for-you line*).
- **The eight commands.** These, and no other:
  1. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops` (read-only, S1 and S4);
  2. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <note>` (read-only:
     the `root` an older engine's writer runs from);
  3. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py stops-record` (`--act`, `--begin`,
     `--finish`);
  4. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py sign-ruling`;
  5. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py wait-on`;
  6. `python3 <root>/skills/execute/scripts/reconcile-rollout.py defer`;
  7. `python3 <root>/skills/execute/scripts/reconcile-rollout.py record-answer`;
  8. `python3 <root>/skills/execute/scripts/reconcile-rollout.py hand-back`.

  Commands 1 to 5 run from this plugin root, on every rollout (each is guard-exempt or read-only); 6 to 8 run from
  the rollout's own `root`, which command 2 prints.
- **The model.** The pass runs on Fable at `high`; on a Login whose Fable allowance is spent it runs on Opus, logged,
  never a stop. Every recording command passes `--ran <model id>`, so each ledger line says what ran. It is not a
  scheduled scan that stays on Opus: each stop takes a judgement no script makes (which rule fits, whether a written
  ruling answers this gate, how to frame a proposal by how-lachy-decides § The Framing), the pass works across every
  project's rollouts, and a wrong call signs or parks in his name.
- **Parallel cells.** In a parallel rollout the pass clears only by rule 3 (a gate's `sign-ruling`, a set-aside's
  answer path), and rules 1, 2 and 4 go to rule 5: a parallel defer is a retire block plus a hand edit of `## Queue`
  and `## File-sets`, `dependants` reads a chain only, and `write_wait` is a chain's, so each would be a hand edit or a
  write into a queue a lead can take up at any moment
  ([[thread-skill-followup-the-stops-pass-schedules-what-it-hands-back]] tracks the writers).
- **Decided for you is never his ruling.** An inline Decided-for-you paragraph (a `**Decided for you**` line, a
  Decided for you list in an ADR or a task note) is a call an agent made for him, never his ruling: it is never quoted
  as one. The quote fence refuses a quote under a `Decided for you` heading; the inline form is this sentence's.
- **Values in single quotes.** Every value the pass types (`--why`, `--pick`, `--what`, `--goal`, `--options`,
  `--ruling`, `--where`, `--place`, `--refused`) goes in single quotes, each `'` inside written `'\''`, so no shell
  expands it. A key and a home are copied from `stops`' JSON, never retyped from prose.

## S1. Read the list

Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops` and read its one JSON line:
`stops[]` (each `system` stop with its `key`, `home`, `held`, `pausedFor`, `elsewhere` and `last`, and on a chain's row
its `dependants`, `question` and `fingerprint`), `broken[]`, `unbuilt[]`, `owed[]`, `unrecorded[]`, `freed[]`, `due`
and `held`. `freed[]` (p67-2: the left-out rows his Done on a hands-on step freed) is read-only and never counted: the
pass acts on none of it. `due` 0 ends the pass at S6 with `0 acts`. Any other exit ends it too: print its stderr line, write nothing.

## S2. Close what a cut left open

For each `unrecorded[]` row whose `stands` is false: `stops-record --finish --key <key> --home <home>`. It writes the
closing line from the row's own `began`, every field as typed there. A row of `of: overturned` is his undo, cut between
its note write and its line: `--finish` records it with his words from its `began`, and the pass never runs the undo
itself. A refusal (the task moved since) is recorded with `stops-record --act left --key <key> --home <home> --refused
'<its line>'`. A row whose `stands` is true is left: its writer never ran, and the next `--begin` or a `left`
supersedes it.

## S3. Broken waits

For each `broken[]` row whose `held` is null (a queued chain row whose dependency never lands):

- Rule 4, when the row is obsolete and has no dependant: `stops-record --begin --act parked --key <key> --home <row>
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

1. **Its work cannot run where it was put** (a `work elsewhere` set-aside, `elsewhere` true; a row outside its chain's
   reach). A chain's set-aside only: `stops-record --begin --act rerouted --key <key> --home <home> --why '<why>' --place
   '<the place its work needs>'` prints `{rollout, tasks, …}` (`--place` is required: the closing line's `place` is the
   only carrier of where its work goes); then `defer --tasks <its tasks> --rollout <its rollout>`
   from the rollout's `root` (the stop and its `dependants`, in one call; `--begin` refuses a dependant that has an
   owner); then `stops-record --finish --key <key> --home <home>`. The tasks read `status: open` in no rollout, and the
   closing line's `then: schedule` keeps them in `owed[]` until a schedule run places them.
2. **It waits on other work.** A chain's `blocked` set-aside: find the open task filed for that work, else name it:
   `leg.py wait-on --rollout <rollout> --task <t> --waits-on <f> --why '<why>'`, or, when nothing is filed,
   `leg.py wait-on --rollout <rollout> --task <t> --title '<the work it waits on>' [--surface <path>]… --why '<why>'`,
   which files it. A wait whose task is in no rollout sits in `unbuilt[]` until a schedule run builds it.
3. **A ruling of his already answers it.** Quote it verbatim, with where it is written: `~/.agents/knowledge/how-lachy-
   decides.md`, an ADR under `docs/adr/`, or the task's own `## Decisions`.
   - A gate: `sign-ruling --task <t> --ruling '<the ruling, verbatim>' --where '<file>' --why '<why it answers this
     gate>'`. It refuses a gate a rollback cannot undo, a gate Upkeep's fence or `live_publish_systems` refuses, and
     any pause but a stamped sign-off pause: that gate goes to rule 5.
   - A set-aside's question (the stop's `question`): `stops-record --begin --act answered --key <key> --home <home>
     --why '<why>' --ruling '<the ruling>' --where '<file>'` prints `{rollout, fingerprint, question, now}`; then, from
     the rollout's `root`, `record-answer --tasks <t> --rollout <rollout> --kind needs-you --ask '<question>' --answer
     '<the ruling, verbatim>' --fingerprint <fingerprint> --form hand-back --now <now>`, then `hand-back --tasks <t>
     --answer <the stamp record-answer printed>`, then `stops-record --finish --key <key> --home <home>`. Only a
     `## Needs you` question is answered this way; any other set-aside goes on to rule 4.
   - After the pass signs a gate or hands back an answer in a parallel rollout, that rollout's other stops read
     `held: lead working` for the rest of this pass: the task reads `in_progress` (run route) or `review` (Integration
     route), the pass's own Run-record lines read as the lead's life sign for 45 minutes, and an `in_progress` task also
     counts while the lead's lease lives. Their writers refuse them with a `held:` line (S5), and a later pass reaches
     them. Under a sign-off pause the pass can sign every gate.
4. **It is obsolete** (its work landed another way, its target is gone, a later task replaced it). A chain's row with
   no `dependants`: `stops-record --begin --act parked --key <key> --home <home> --why '<why>'`, then `defer --tasks <t>
   --rollout <rollout>` from its `root`, then `stops-record --finish --key <key> --home <home>`, which parks it
   (`parked-by: stops-pass`, a held park the next orient reads with its reason). A `left-out` or `take-out` task:
   `stops-record --act parked --key <key> --home <home> --why '<why>'`. A row with any dependant goes to rule 5.
5. **None of these.** `stops-record --act his --key <key> --home <home> --why '<why it is his>' --pick '<the agent's
   pick>' --what '<what it is, in plain words>' --goal '<how it ties to the goal>' --options '<what each option
   costs>'`, framed by how-lachy-decides § The Framing. `--pick` opens with the label of an option its stop's card
   offers, written whole, then a colon and why, so the orient that puts the card recommends that option (orient
   § 3.7's cards, `stop-cards`' STOP_CARDS); a pick that opens with none is put as `As proposed`, which a repair or the
   reshuffle carries out. The labels by source (a gate's card recommends nothing, so its pick is shown only):
   - `set-aside`: `Leave it set aside`, `Hand it back`, `Defer it`;
   - `hold`, `hand-over`, `hold-cycle`: `Leave it`;
   - `take-out`: `Run it again`, `Rewrite it`, `Park it`, `Drop it`, `Leave it for now`;
   - `left-out`: `Leave it`, `Schedule it`.
   A `left-out` row a hands-on step holds is never marked: it is his (owner rule 1), so `stops[]` never lists it and
   the helper refuses it. Once his Done clears it, it is in `freed[]`, never counted or acted on: it waits for its
   project's next default or Steer-only orient, a child orient orient-all starts included, whose § 6 schedules it with
   no second ask about the step and then takes its step entries off the record.

| Source | Rule 1 | Rule 2 | Rule 3 | Rule 4 |
|---|---|---|---|---|
| a chain's `set-aside` | `--begin`, `defer` the closure, `--finish` | `wait-on` | the answer path, on a `question` | `--begin`, `defer`, `--finish` (parks), no dependants |
| a chain's `gate` | — | — | `sign-ruling` | as above |
| a parallel `gate` | — | — | `sign-ruling` | — |
| a parallel `set-aside` | — | — | the answer path | — |
| `left-out`, `take-out` | — | — | — | `stops-record --act parked` |
| a `broken[]` row | — | `wait-on --broken` | — | `--begin`, `defer`, `--finish`, no dependants |
| `hold`, `hand-over`, `hold-cycle` | — | — | — | — |

A dash is rule 5, but on a `broken[]` row, which takes no `his` (S3): `wait-on --broken` sets it aside, and rule 5 marks
that set-aside. Older engines' writers (`defer`, `record-answer`, `hand-back`) run from
`engine-snapshot.py resolve --rollout <the stop's rollout note>`'s `root`. A `--begin` that prints `[no-change]` ends
that stop: it was already done.

## S5. Held, refused, overturned

- A stop whose `held` is set: `stops-record --act left --key <key> --home <home> --held`. Its reason is the reading
  itself, so a repeat under the same hold writes nothing.
- A writer's refusal whose line reads `the stop reads held:` also gets `--act left --held`. Any other refusal:
  `stops-record --act left --key <key> --home <home> --refused '<its line, verbatim>'`.
- A stop whose `last` is a `left` with `refused`, refused again for a reason other than held, goes to rule 5. A
  `broken[]` row does not (S3): it is recorded `left` again, which writes nothing for the same refusal, and stays due.
- A stop whose `last` is an `overturned` with `undoes: his` (he took back a mark, and `last.why` holds his words): try
  the rules again with his words. If none fits, mark it his with a proposal that answers them.

## S6. The last line

The pass's last line is the count of its acts: `<n> acts: <k> cleared, <h> his, <l> left`.
