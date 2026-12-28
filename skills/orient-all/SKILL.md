---
name: orient-all
description: 'Orient across every project at once: the estate pass. Scans the vault, grades and ranks all open work by agent work per minute of your attention, asks your decisions within a stated time budget, then schedules rollouts and starts the executes, Legs, repairs and child orients. Triggers on "orient across everything", "where is my attention best placed", "set everything ready moving", or /thread:orient-all. One project: thread:orient.'
---

# /thread:orient-all — the estate pass

Orient at estate altitude (ADR 0041; CONTEXT.md **Estate pass**): one look across every project in the vault that
sweeps up the work needing little of Lachy's thinking. A small project's quick calls are asked, within the minutes he
gives it, and its ready work is put in motion; a big project (CONTEXT.md **Big project**, ADR 0061) keeps its own
session, and reaches him only through the pick list at the end (§ 7), which starts only what he ticks. Scripts
scan, the model decides: the scan, the ranking, the cut to the budget, the dispatch plan and every write are script
verbs; this session grades (through agents), reads status (through agents), asks, and matches the sessions to start
against the Stage's.

**Plugin root.** A command taken from text read as a file (a plugin file this skill sends you to, or this SKILL.md
itself when a router or `sed` reads it instead of the Skill tool rendering it) runs by
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## Scope

- **Reads**: the vault, the repos (only through `estate-scan.py`'s read-only probes, and § 6's sign-in pass), the
  Stage's session list and `~/.config/thread/rollouts.toml`'s `[defaults] test_logins` (read-only, no git: the grading
  agents' `gated_inputs.py sweep` and § 2's `estate-rank.py rank` each read it only when a `credential:` gate line
  naming a Login needs it), and, through § 2's `estate-rank.py rank`, the CONTEXT.md at the root of each repo a graded
  task's home project declares (a plain file read), each graded task's note (for its probe line, p68-1, and a pick its
  brief hands him, p79-2, which the grading agents' `estate-rank.py picks` reads too) and, for a cut build whose probe
  has left the scan, the probe's note found by name, and § 2's read-only `unfinished-rollout.py needs-you`, the one
  needs-you list. The sign-in pass (§ 6 step 2) runs `estate-dispatch.py preflight`
  (which also reads each member's note for a credential it declares and, when a class could record one,
  `rollouts.toml`, p79-1) and `serial-chains.py plan` (read-only `git rev-parse` and `git remote get-url`),
  ToolSearch loads and one read-only call per namespace, a `ps` read of this session's command line, the fresh-shell
  probe and `claude mcp list` once per launch folder (schedule § Serial path S3.7), and writes nothing.
- **Writes**, only through scripts:
  - `estate-dispatch.py record`, each answer into its task note;
  - `estate-dispatch.py log`, the grades into the Grade log (never on a dry run);
  - `estate-dispatch.py drop`, the Drop grade's reversible archive move: each confident Drop at § 2 step 8, and each
    task he answers Drop it in § 4 (never on a dry run; ADR 0077 d4);
  - `estate-dispatch.py place`, the marker taken off a task he filed himself, once he agrees to its place in § 4 or § 5
    (never on a dry run; p83-1);
  - `waits-on.py write`, the `## Waits on` section of every live rollout note, before § 2's scan (never on a dry run;
    ADR 0078 d7);
  - `estate-dispatch.py rank-stamp`, the pass's estate rank on each rollout note it dispatched and on every live one,
    re-stamped in its current order (never on a dry run; ADR 0067 d9);
  - `estate-rank.py snooze`, `unpark` and `kill`, the Unpark offer's answers;
  - `reconcile-rollout.py approve-gates --tasks`, for a gate Lachy signs in this pass, run from that task's rollout's
    engine root (§ 4's Sign-off);
  - `reconcile-rollout.py stamp-start`, on the Chorus Stage, each Leg item's serial note, run from its engine root
    (§ 7 step 4: the chain waits on the Waiting list, ADR 0076 d4; never on a dry run);
  - its schedule forks (§ 6), each one `/thread:schedule` run, whose `estate-dispatch.py decided-for-you --write`
    writes the calls the grade ruled for Lachy into each task it queues (`## Decided for you`, ADR 0054).
- It runs no git of its own and writes no handoff doc: a Sign-off's `engine-snapshot.py resolve` (§ 4), and § 7
  step 4's for a Leg item, reads the
  rollout note's stamps and makes read-only git calls (rev-parse, status, rev-list) in its Engine snapshot and the
  Primary checkout (ADR 0043). A started session's brief is its prompt plus the note it names
  (`skills/execute/legs.md` § Hand over).
- It is never the lead of any rollout, so its questions block only its own session. The rule that a lead never calls
  the question tool while anything it launched is live (execute § 6.5) binds the leads it starts, not this session.

## Invocation forms

```
/thread:orient-all                    # ask the budget, then the whole pass
/thread:orient-all --budget 30        # the budget given: no budget question
/thread:orient-all --dry-run          # the slate, the decision run and the dispatch plan; nothing asked or written
/thread:orient-all --dry-run --budget 60
```

The words "dry run" in the request count as `--dry-run`.

## Process

`S` below is the pass's scratch directory (§ 2), and every script runs as
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/<script> …`; the commands name the script and its verb only.

**One command per item (zsh).** The Bash tool's shell on macOS is zsh, which never word-splits a parameter expansion:
a `for` loop whose list is one unquoted variable runs its body once, with every word in it as one item, and a
repeated flag fed from one unquoted variable passes one argument. Wherever a step runs a command once per item (§ 6
step 2's `preflight` per serial entry, § 7 step 4's `stamp-start` per Leg item) or repeats a flag per item, write the
items out as separate quoted words, read them from a file under `$S` one per line
(`while IFS= read -r n; do …; done < "$S/notes.txt"`), or hold them in an array set in the same Bash call
(`for n in "${notes[@]}"`); zsh's own `${=notes}` splits too, in zsh only (bash rejects it).

### 1. The budget

Unless `--budget` was given, ask one AskUserQuestion: "How many minutes can you give to decisions now?", with the
options `15 minutes`, `30 minutes (Recommended)`, `60 minutes` and `No decisions now` (0). A typed Other answer is
read as whole minutes ("an hour" is 60); one that cannot be read is asked once more, in plain text. A dry run never
asks: its budget is `--budget`, else 30. The budget is his (Owner *yours*: his time,
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`).

### 2. Scan, status and grade

1. `S=$(mktemp -d -t orient-all)`.
2. Unless this is a dry run, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/waits-on.py write`, so every live
   rollout note's `## Waits on` is true before the scan reads it (ADR 0078 d7: a dependency released since a note was
   last written gets its line); a non-zero exit is a § 8 caveat, and the pass goes on. Then
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-scan.py --compact > "$S/scan.json"`, with the Bash
   tool's `timeout: 120000`. Exit 2 or 3 stops the pass with its one line. `vaultErrors` and `deadlineHit` become
   caveats for § 8, and the pass goes on. Then
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py needs-you > "$S/needs-you.json"`
   (p71-5, ADR 0090 § p71-5, its d5): the needs-you list, whose gate items are the pass's sign-offs. It is read-only, so a
   dry run takes it too. A non-zero exit is a § 8 caveat, and the `rounds` and `plan` lines then run without
   `--needs-you`; its `warns` are a § 8 caveat count.
3. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py slices --scan "$S/scan.json" --dir "$S/slices" > "$S/slices.json"`:
   one file per home project with gradeable tasks, and `agents[]`, those files grouped under the session's agent cap
   (`cap`: `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, else Claude Code's 20). Claude Code refuses a subagent launched
   past the cap, so the groups fill only the room the status agents leave, a big slice keeps its agent and the small
   ones are batched (the 2026-11-06 pass's 71 slices met 50 refusals). The status agents take at most half the cap
   (`cap // 2`) in the first message, so grading keeps `cap - min(rollouts, cap // 2)` agents however many rollouts
   are live: a grading group is fixed when it starts, while a status agent past the half can wait (`status.later`).
4. In one message, start the agents, none writing outside `$S`, never more than `cap` live at once:
   - one grading agent per `agents[]` entry. Its brief is `${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md`
     § The grading agents, the entry's slice files, each with the file its § Output JSON goes to,
     `$S/grades-<NN>.json` with NN the slice file's own (`03-crown.json` writes `$S/grades-03.json`), and "write each
     grades file, then return only the paths you wrote". A big project's slice is graded too, for the pick list's
     counts and the Grade log only: none of its decisions reaches this pass's rounds;
   - `status.start` status agents, one per rollout in the scan's `rollouts[]`; each of the other `status.later` starts
     only as an earlier agent returns. Its brief: "run `/thread:status [[<rollout>]]` and
     return four things, writing nothing: its Recommended action line verbatim; the number (1–13) of the status § 4
     **Recommended action** rule that matched; the command that line names; and its Needs you lines".
5. Wait on the files, never on a completion notice: an agent can report done before its file is on disk. Once every
   grading agent has returned, each slice's `$S/grades-<NN>.json` must exist and parse, which
   `for f in "$S"/slices/*.json; do n=$(basename "$f"); n=${n%%-*}; python3 -m json.tool "$S/grades-$n.json" >/dev/null 2>&1 || echo "$S/grades-$n.json"; done`
   checks, printing each one missing or unparseable. A missing or unparseable file, or a task the ranker lists in
   `invalid[]`, is re-asked once with its errors. The re-asked slices go to agents grouped under `cap`, less any
   status agents still running, never one agent per re-asked slice: a failure that hits every file (agents that
   cannot write under `$S`) would otherwise start one per slice again (one agent that takes every re-asked slice is
   enough). Still invalid, a task stays ungraded, and a file still missing or unparseable is left out of step 6. A
   status answer with no number in 1–13 is recorded as unread, and so is a serial chain's: its rule is one of status
   § 5's S rules, never a § 4 number.
6. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py rank --scan "$S/scan.json" --grades <each grades file> --compact > "$S/rank.json"`.
   `--grades` repeats once per file (`--grades "$S/grades-01.json" --grades "$S/grades-02.json"`): a list held in one
   zsh variable is one word unquoted too (zsh does not word-split), so `--grades $files` passes them all as one path.

   **Terms first.** Once the rank stands, after step 5's re-asks, each `terms[]` row of `$S/rank.json` names a
   decision of his whose words may come from a note Lachy has not read
   (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md` § Each decision, **Plain words, whether before how.**).
   With no row this does nothing. With any row, run § 3's `rounds` line now, into `$S/rounds.json` (read-only; § 3
   runs it again on the final rank), and read only the rows whose slug is in `rounds.oneCalls[]` or `rounds.grill[]`:
   exactly the decisions this pass asks, within the budget. A big project's decisions, a parked project's and those
   past the budget never reach those lists; a big project's wait for that project's own Pre-flight, which grades and
   checks them again. For each row read, reword a term he has not met so it is said in full the first time, in
   whichever field holds it (`question`, `goal`, an option, a `stakes` line or the `why`), and reword `recommendation`
   identically when the reworded option is the recommended one; a word that is plain in its own sentence stays as it
   is, and a question that covers a pick the brief hands him keeps the brief's own noun, explained beside it (that
   section's **The noun of a pick.**), or the re-run reads the pick as unasked and sends the task to Orient. Copy each
   grades file once, before the first reword in it:
   `mkdir -p "$S/before-terms"; cp -n "$S/grades-<NN>.json" "$S/before-terms/"`. One file holds a whole slice, so two
   rows often share it, and `-n` never overwrites: the copy keeps the grader's own text (its exit 1 on a file already
   copied is that skip). When anything was reworded, run this step's rank line once more, with the same `--grades`
   files, before step 7 logs and step 8 drops: step 8's `drop` writes a dropped line into each confident Drop's note,
   and a later rank reads that line as his restore and makes the Drop a `Drop this task?` One call. A reworded task the
   re-run lists in `invalid[]` gets its entry back from the copy, and the rank runs once more, its last run; rows left
   after that stay. A re-run that exits non-zero (a reword that broke its file's JSON, say) has already emptied
   `$S/rank.json`, which steps 7–8 and § 3 read: put every reworded grades file back whole from `$S/before-terms/` and
   run the rank line once more, its last run. It is never a stop, and it writes only under `$S`, so a dry run (§ 9
   runs §§ 2–3) takes it too.

7. Unless this is a dry run, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py log --rank "$S/rank.json" --scan "$S/scan.json" --model <model id> --effort "${CLAUDE_EFFORT:-}"`:
   one line per graded task into the Grade log (CONTEXT.md **Grade log**), which the weekly Reflection reads against
   what followed each grade. Each line records what the grading agents ran on (ADR 0079 decision 5). Agents step 4
   started with no model or effort of their own ran on this session's, so `--model` is its model id, as the harness
   names it, and `--effort` its effort; agents step 4 started on another model or effort name that instead (an effort
   not known is passed empty), so the lead's own is never recorded as theirs. An empty `--effort`, from an unset
   `$CLAUDE_EFFORT` too, records none. Nothing here picks or switches a model. A titled note (spaces, capitals, an em
   dash) is logged under a key made from its name, the name kept beside it; only a name with no key (no ASCII letter or
   digit, or another graded task's key) is skipped, named on stderr and counted in the outcome line
   (`; <k> skipped (no key): …`), and the rest are logged. A skip or a non-zero exit is a § 8 caveat, and the pass goes
   on.
8. Unless this is a dry run, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py drop --rank "$S/rank.json" --by orient-all`:
   each confident Drop (the rank's `drop[]`, ADR 0077 d4: a duplicate of another open task, or confidently stale) moves
   to the archive, reversibly (`status: dropped` and one `## Notes` line saying how to undo it; the nightly sweep
   archives the note), recorded in the Grade log only, by step 7's line. Nothing he reads lists a dropped task. A Drop
   the ranker doubted is a One call, asked in § 4, and so is every Drop of a task he filed himself (`filed_by: lachy`,
   p83-1): it is never dropped unseen, and `drop` refuses one an older rank still lists. A non-zero exit (a task refused, one stderr line each: it went in
   flight since the scan, say) is a § 8 caveat naming only a count, and the pass goes on.

### 3. The Ranked slate

Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py rounds --rank "$S/rank.json" --scan "$S/scan.json" --budget <N> --needs-you "$S/needs-you.json" > "$S/rounds.json"`.
The sign-offs are the needs-you list's gate items, his and the system's, the same list orient § 3.7 reads (which puts
only his); a rollout the list could not read keeps the scan's.

Print a glance, short lines, not a wall:

- the counts (graded, ranked, held, ungraded, invalid, skipped, runs) and the minutes the round will use;
- `top[]`, each with its grade, shape, leverage and any deadline;
- each live rollout, with its status agent's Recommended action line and action number;
- the runs, with their Review load;
- `rounds.ownSession[]`: what waits on each big project's own session (its ready work, its One calls, Grills and
  Orient tasks, its sign-offs, a held Unpark offer), none of it asked here; the pick list comes at the end (§ 7);
- the Unpark offers;
- each cross-project wait (`rounds.waitsOn[]`, ADR 0078 d7), one line each: `[[<task>]] in [[<rollout>]] waits on
  [[<dependency>]] (<project>, not scheduled)`; scheduling or closing that dependency clears it;
- the warnings, and the ungraded and invalid tasks; `rounds.warnings[]` names each `orient:` key the scan could not
  read.

The glance ends with each asked sign-off (`signOffs[]` with `ask: true`), immediately before § 4's first call (on the
Chorus Stage, its Board):

- a line `[[<slug>]] in [[<rollout>]]: gated inputs awaiting your sign-off`;
- its `gateText` verbatim: the whole `## Gated inputs (awaiting sign-off)` section, nested bullets kept;
- for a bounced one, its `bounce` verbatim under it, so Lachy reads the plan judge's feedback first (execute § 3.7,
  ADR 0038).

### 4. The One-call round

**One run (the shared sitting).** This pass's decisions reach Lachy as one run of cards, prepared before the first
card is shown: each `rounds.asks[]` question in order, then each `rounds.grill[]` task's `decisions[]` in order (§ 5),
less the Grill decisions § 5 holds out. `rounds` builds each question from the rank alone, and a held Grill decision
is the only one that waits on an earlier answer, so nothing in the first run waits on another card's answer. What
does follows once the first run's answers are recorded: the held Grill decisions still live are the second run
(§ 5's **Held to a second run.**), put before § 6, since `plan --decided` needs their answers; the pick list (§ 7,
which `plan` builds from the recorded answers) is the next run; and § 6 step 2's sign-in list is his hands, not a
decision. Read the shared sitting first, `~/repos/tools/chorus/skills/_sitting/SITTING.md` with the Read tool, its
part **Every sitting** alone: its eight rules hold for each run, and on the Chorus Stage its § The Lead-in, § Showing
a Board, § Nothing was shown and § A Board not answered too; its § An Ask, never a dead end and § The end are a
Routine's, and this pass ends at § 8. Where it and this section differ, this section's line wins, and when it cannot
be read this section alone holds. Nothing is recorded, signed or run between two cards of a run: each run's answers
are acted on once it is answered (below). Every question in the run is his
(`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1): a sign-off is his authorisation (ADR 0008), a One call his by
the grade (the grade ruled every other decision), and an Unpark offer his standing call; each question carries the
Framing from the grade (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 6), its Owner and its recommended answer,
where it has one, first.

**On the Chorus Stage** (`show_board` answers ToolSearch, `select:mcp__chorus__show_board`), the first run is one
`choice` Board titled `This pass's decisions`, every card written before it is shown; past 60 cards, the rest go on a
further Board written with the first and shown as soon as the first's Send is in. `choice`, so a card he skips picks
nothing: a skipped sign-off signs nothing, and a skipped decision stays undecided and reaches the next round. Each
card, in the run's order:

- `id` `c<n>`, n its place in the run from 1;
- `item`: its question's text verbatim, so `index[]` maps a sign-off's, a One call's or an Unpark offer's card as it
  maps a call's. A Grill decision is in no `index[]` entry (that holds only sign-offs, One calls and Unpark offers):
  its card maps back by its place in the run, its `c<n>` id, to its `rounds.grill[]` slug and decision, and § 5 writes
  its `item`;
- `rows`: first its Owner, `{label: "Owner", role: "kind", text: "Yours: <why>"}`, the why a sign-off's "your
  authorisation (ADR 0008)", a One call's "your call: the grade ruled the rest" and an Unpark offer's "your standing
  call (ADR 0041)" (a Grill decision's rows are § 5's);
- `options`: its question's options in order, each its `label` and `description` verbatim, so the recommended one,
  where there is one, comes first, marked ` (Recommended)`; then `{label: "In my words", asks_words: true}`;
- a sign-off's `more`: `{label: "Gated inputs", text: <its gateText verbatim>}`, and a bounced one's
  `{label: "Plan judge's feedback", text: <its bounce verbatim>}` too.

The Lead-in (the shared sitting's § The Lead-in) says the Board holds this pass's decisions within the minutes he gave,
that a pick is recorded into its task's note, a `Sign off` signs its task's gates and an Unpark answer moves its
project, and that a card he skips waits for the next round. § 3's glance, printed immediately before, holds every
asked sign-off's gates verbatim, so the Board puts none unseen. Where § Nothing was shown asks *Ready* / *Later*,
*Ready* puts the run off the Stage's way, below; *Later*, there or after § A Board not answered, decides nothing on
the Board: § 6 runs with what is decided, and § 8 names each card as waiting on his answer.

**Off the Stage**, pass each `rounds.asks[i]` to AskUserQuestion's `questions` verbatim, one call straight after
another, then § 5's Grill message, each in the Framing (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3).
Between two calls comes nothing but this: before any call that holds a sign-off whose `gateText` was not printed
since the last call, print it (and its bounce) again in that message: no sign-off is ever asked unseen (a gate is
presented verbatim, repair § 3; ADR 0008). `index[]` maps each exact question text to its item, and each picked label
to its full option text (`texts[]`).

**An empty run.** A run with no card puts nothing: no Board, no Lead-in, no call and no Grill message. The first run
has none when the budget is 0 (`No decisions now`) and no sign-off is pending, or when the pass has nothing to put
(`rounds.asks[]` and every `rounds.grill[]` task's `decisions[]` empty), and § 6 runs; a second run has none when no
held Grill decision is live (§ 5), and § 6 runs the same.

A big project's One calls, Grills, sign-offs and Unpark offer never reach this round (ADR 0061): `rounds` leaves them
out, uncharged (a sign-off's `why` is `own session`, unless an unread status, a pause or a drain holds it first, as it
would a small project's), and § 8 names each as waiting on that project's own session. A small task that waits on a
big project's task is left out the same way, in `skipped[]` with its `ownSession`.

Act on the answers once the run is answered (the Board's Send; off the Stage, the last call's answer and the Grill
message's reply), in the run's order, every answer of the first run before the second run is put. A card's pick maps
to its full option text as a call's label does, and its words under `In my words` are his typed words:

- **One call**: with `decision` the `rounds.oneCalls[]` entry's for the index entry's `slug`,
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py record --task <slug> --question <decision.question> --answer <the full option text, or his typed words> --recommended <decision.options[0]> [--fork <decision.fork>]`,
  `--fork` exactly when the decision carries one. `decision.question` is the bare question: the index text opens
  with `[[<slug>]] `, which `record` cuts too, so the note never links to itself. A refusal (the task went in flight
  since the scan, say) is reported in § 8 with the answer, unrecorded, and the task is not decided: § 6 never passes
  it in `--decided`. A `Drop this task?` question (its index entry carries `drop: true`: a Drop the ranker doubted,
  ADR 0077) is recorded the same way, and once `record` exits 0 his `Drop it` runs
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py drop --task <slug> --why <decision.why> --by orient-all`.
  That slug is never passed in `--decided`: `plan` reads the recorded answer and leaves the task out
  (`plan.dropped[]`). His `Keep it` decides it like any One call. A `drop` refusal (the task went in flight since the
  scan, say) is reported in § 8 with the answer; the task stays open, and `plan` still leaves it out.
  **A task he filed** (its `decision` carries `filed`, p83-1; Chorus ADR 0129, rulings 27 to 30): the ranker asks a
  Ready one `Take this task up now?`, since nothing starts it until he agrees to its place. Once `record` exits 0 on
  an answer that neither defers nor drops the work, `Keep it` included, he has agreed: run
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py place --task <slug> --by orient-all`
  before § 6 forks anything, or every later pass asks him again. `Not now…` defers it, so nothing is placed. A `place`
  refusal is reported in § 8 with the answer.
- **Sign-off**: `Sign off` writes to a rollout this pass does not run, so it runs from that rollout's own engine
  root, never this session's (ADR 0043; `${CLAUDE_PLUGIN_ROOT}/skills/_shared/engine-snapshot.md` § Another rollout's
  commands): first
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <the index entry's rollout>`,
  then, with `<root>` and `<rollout-note>` the `root` and `note` keys of the JSON line it prints,
  `python3 <root>/skills/execute/scripts/reconcile-rollout.py approve-gates --tasks <slug> --rollout <rollout-note>`.
  A non-zero resolve exit (3: that rollout's snapshot is gone, moved or edited) signs nothing: its stderr line, which
  carries the remedy, is reported in § 8 with the answer, unsigned. A non-zero approve-gates exit is reported, except
  that one whose stderr line starts `engine-snapshot:` (a wrong root) is first re-run once from the root it names.
  `Not now` does nothing. The sign-offs asked here are § 2's needs-you list's gate items, his and the system's (§ 3).
- **Unpark offer**:
  - unpark: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py unpark <note>`;
  - snooze: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py snooze <note> --ready <snoozeWrite.snoozed_ready>`;
  - kill: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py kill <note>`.

An answer that defers or drops the work, rather than picking an option, is still recorded, and the task is not
decided. `plan` reads the record too: a task whose latest recorded answer opens with `wait`, `hold`, `keep (it)
waiting`, `not yet`, `not now`, `later`, `defer` or `after` (an offered option or his words) is in no run, whatever
`--decided` says, and is listed in `plan.waits[]` with its why. Sign-offs are always asked, whatever the budget, a big
project's aside.

### 5. Grill rounds

Each `rounds.grill[]` task's `decisions[]` join § 4's run after its last `rounds.asks[]` question, in order, less the
held ones (below), each in the Framing (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3): the question, its
`goal`, then each option with its `stakes`, the recommendation first with its why. They are only his decisions: the
grade ruled the rest. A decision that carries `probeResult` (its build's probe has landed, p68-1) puts `The probe
([[<decision.probe>]]) found: <decision.probeResult>.` straight after its question, as a One call's text carries it:
on the card as a row after the Owner row, `{label: "Probe", text: <those words>}`, and in conversation after the
question.

A decision that carries `filed` is on a task he filed himself (p83-1), and says so first, so he can tell it from work a
pass found: `You filed this task yourself on <decision.filed>.` (without ` on <decision.filed>` when that is empty)
goes straight after its question, before the probe's words, as a One call's text carries it: on the card as a row after
the Owner row, `{label: "Filed", text: <those words>}`, above any Probe row, and in conversation after the question. A
second run's cards (below) carry it too.

- **On the Chorus Stage**, each is a card on its run's Board: its `item` `[[<slug>]] <decision.question>`; its `rows`
  the Owner, `{label: "Owner", role: "kind", text: "Yours: your call, the grade ruled the rest"}`, and
  `{label: "Goal", text: <decision.goal>}` when the decision has a goal (one with no `owner` may have none, and then
  has no Goal row); its `options`
  `decision.options` in order, the first's label ending ` (Recommended)`, each described as estate-dispatch.py's
  `framing()` describes a One call's: with a valid `decision.stakes` (one non-empty line per option), each by its own
  line, the first's ending ` Recommended: <decision.why>`; without one (missing, or not one line per option), the
  first by `decision.why` alone and the rest bare; then `{label: "In my words", asks_words: true}`.
- **Off the Stage**, they come in conversation, in one message straight after § 4's last call: every decision
  numbered, each in the Framing, a missing goal or stakes left out as on the Board, and his one reply answers them. A
  decision the reply leaves unanswered stays undecided.

**Held to a second run.** Before the first card, hold out of the first run each Grill decision that matters only
under one answer of an earlier decision in its task (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md`
§ Each decision, **Plain words, whether before how.**: the grader puts it after that decision, and its question or
its why names the answer it hangs on), so no Board shows how to tune a thing beside whether he wants it. Once the
first run is answered and recorded, each held decision is one of three:

- live, when its earlier decision got the answer it hangs on (or words under `In my words` that do not rule that
  answer out): it is a card of the second run, in its task's order, put before § 6 in the first run's shape. On the
  Chorus Stage that is a `choice` Board titled `This pass's follow-up decisions`, its cards written as above, `c<n>`
  counted from 1 in it, after a one-sentence Lead-in saying each card follows from an answer he just gave; off the
  Stage, one more Grill message. Its answers are recorded as the first run's are;
- moot, when its earlier decision got another answer: it gets no card, and is recorded as moot by the `record` line
  below, its flags all as there but `--answer "moot: <the earlier answer>"`, so its task can still be decided and
  Pre-flight's `unrecorded` check (§ 6 answer 16) holds;
- unput, when its earlier decision went unanswered (a skipped card, *Later*, his "stop"): it stays undecided, and so
  does its task.

A decision held on another held one waits for the run after that one's, the same way, and is moot when that one is.

Lachy's "stop" ends the rounds: typed to a call off the Stage, it ends the run there, and no call, Grill message or
later run after it is put; on the Board, a card he skips picks nothing. What it leaves unanswered stays undecided.
Once a run is answered, record each answer, `decision` the one it answers (its card's `c<n>` place, or its number in
the Grill message, read back to its `rounds.grill[]` slug and decision):
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py record --task <slug> --question <decision.question> --answer <his words> --recommended <decision.options[0]> [--fork <decision.fork>]`,
`--fork` exactly when the decision carries one, so an open fork answered here gets its `orient ruling:` line and is
not asked again. His words go as he gave them (on the Board, the option he picked, its ` (Recommended)` cut, or his
words under `In my words`): `record` folds their line breaks into spaces. A Grill task is decided only when every one
of its decisions is answered or recorded moot. Once one he filed himself is decided, with no answer that defers or
drops it, § 4's `place` runs on it (**A task he filed**), before § 6.

### 6. Schedule

1. Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py plan --rank "$S/rank.json" --scan "$S/scan.json" --decided <each decided slug> --unparked <each note unparked> --signed <each slug signed> --status <rollout>=<N> --needs-you "$S/needs-you.json" > "$S/plan.json"`,
   one `--status` per status agent's action number (an unread one left out), as § 7 passes them: the pick list counts
   a big project's live-rollout item it holds. `--decided` never names a slug § 4 dropped at his `Drop it`: `plan`
   drops it anyway, from its note's recorded answer (`plan.dropped[]`). A big project's run waits `own session` (ADR 0061): nothing of it is
   scheduled here, and `plan.pick[]` carries it to § 7.
2. Give each `plan.schedule[]` entry one forked subagent, whose prompt is `/thread:schedule <entry.args>`, then the
   line `Under orient-all § 6: name the note with slug <entry.projectSlug>; root <entry.root>; Pre-flight: rank $S/rank.json, scan $S/scan.json, decided <each decided slug among entry.members, or none>.`
   Run batch 1's
   entries side by side, then batch 2's, and so on, never two batches at once: `plan` keeps one parallel run per
   root and project slug (each run's `rolloutRoot`: its home project's own rollout clone, ADR 0064), and puts another
   project's run on a root an earlier entry took in a batch after that entry's (its `after[]`), so its fork's § 0
   `clone` reads the earlier fork's note and picks its own clone; it never puts two entries whose
   `batchKeys` meet into one batch, because schedule step 6 names its note by globbing for the slug's next free
   ordinal and then writing, which is not atomic; nor two parallel entries on one `origin`, because each fork's § 0
   `clone` reads the clones the other has not yet taken. Serial entries come one per
   batch, after every parallel batch. With no fork in the harness, run the entries one at a time here, under the
   same answers.

   **Sign-ins first (ADR 0074 d2).** Before batch 1, this session settles every serial entry's sign-ins at once,
   whatever the budget: a fork asks nothing (step 3) and has no route to the question tool or the Stage's
   `hands_steps` list, and one list here replaces a pause between serial batches. For each `plan.schedule[]` entry
   with `shape: serial`, run
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py preflight --rank "$S/rank.json" --scan "$S/scan.json" --tasks <entry.members> [--decided <each decided slug among entry.members>]`,
   then `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/serial-chains.py plan --tasks <its queue[]>`, both
   read-only; a non-zero exit or an empty `queue[]` skips the entry. Then schedule § Serial path S3.7's check, its one
   `hands_steps` list and its check-again question (Owner *yours*, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`)
   run once over every entry's pairs, `cx-*` launches and the browser extension aside. Each serial entry's prompt line then ends
   `; signed in <each of its pairs that read signed in, in backticks, comma-separated, or none>.` in place of its
   closing `.`. A dry run runs none of it.
3. **Schedule's questions, answered.** The list schedule's **Under orient-all.** paragraph cites. A fork asks
   nothing: the decision round authorised its member set. A `## Decided for you` bullet is an agent's call: it
   never settles a § 3.5 match (answer 8) or a decision.
   1. Step 1's count: reported, as on every run; the skips are named.
   2. schedule § 0's misfit routing: the fork routes nothing. It runs no `defer` or `open`, and never the follow-up
      `/thread:schedule --tasks <serial members>`. When session-lane misfits dominate, it stops before writing and
      returns them. In a mixed set it schedules the parallel subset, leaves each misfit unstamped and returns each
      with its outcome and the follow-up line, unrun. Each is a **fit disagreement**, and § 8 lists it.
   3. schedule § 0's target repo: the entry's `root`. The `Local:` line is read as usual when it names that repo;
      otherwise the root is "the path the user gave", and `<localPath>` is empty. § 0's clone question (exit 4): a
      rollout clone is made only on Lachy's yes (ADR 0042), which no fork holds, so the fork takes the No, stopping
      before step 1 with nothing written, and its stop line names the would-be clone and
      `/thread:schedule <entry.args>`, which asks it. Exit 0 runs `--ensure` as written. § 0's `clone` exit 3
      stops before step 1 with its stderr verbatim (ADR 0064: every clone this project may take is held).
   4. Step 2.5's verifier: as detected. A section-only CLAUDE.md is read for its one command; with none, stop before
      writing.
   5. Step 2.6's baseline: captured as written (it asks nothing, and the fork waits for it inside its turn): its
      `block`, or `none`, and its `line` in the summary; a non-null `stop` stops the fork before writing, and its
      line (and `log:`) is the fork's stop line.
   6. Step 2.7's env bootstrap: CLAUDE.md detection only, else unset.
   7. schedule § 3's body dependencies: written only between two members of this call; any other is named.
   8. schedule § 3.5's gates: a match that a recorded `## Decisions` answer settles is dismissed. Any other match drops
      its task from this rollout: named, unstamped, never `ignore_gate`.
   9. schedule § 3.6's sweep: every undismissed hit is stamped `plan_approval: required`, with no ask-ahead (ADR 0034),
      and a spend hit, or a credential hit § 3.6 records in the repo's test-credential class (ADR 0063)
      or as a declared test Login (p37-4), also gets its step 7 `## Decisions (recorded <date>)` Planner line.
      A credential hit § 3.6 records as a declared metered key (p56-6) gets the metered-key Planner line, and the
      spend one when its note holds none. A credential hit § 3.6 records as a declared read key (p72-3) gets the
      read-key Planner line. A credential the note declares was settled at answer 16, one of § 3.6's three ways
      (p79-1): held, signed, or recorded by its class, which still gets its stamp and its class's Planner line.
   10. Step 4.5's affine merges: none; the candidates are named.
   11. Step 4.7's rung offers: none.
   12. Step 5's Solo: none stamped; the proposals are named.
   13. Step 6's naming: the slug is the `projectSlug` the fork's prompt gives (the lowercase kebab form of the project
       wikilink, apostrophes dropped), never a scope slug, and a taken name is Advance.
   14. Step 8: no execute handoff, and no Start when ready.
   15. Serial S1 and S4 ask nothing, as under orient § 7; S2's `sessionLane` members are returned as answer 2's
       misfits are. S3.7 checks nothing and raises no list: each pair the prompt line's `signed in` part names reads
       signed in, and every other pair S3.7 would check goes as `--signed-out`. S2.5 and S4 put no question either,
       so a row held for an unsigned credential or irreversible gate leaves with its dependants (p56-3). S2's
       `leftOut` rows are returned with their lines.
   16. schedule's Pre-flight (schedule § 1.5, and S3.5 on the serial path) takes this pass's grades and answers as they
       stand: no grading agent, no round and no Grade log line (§ 2 step 7 logged them). Its `--tasks` is the fork's
       step 1 candidates, and its `--decided` the prompt line's decided slugs among them. A member not
       decided (a One call or Grill the round never reached, or an Orient one) is left out with its Dependent closure,
       unstamped, and returned. So is a member named decided whose note holds no record of an answer (`unrecorded`,
       p51-4): a One call or Grill is scheduled only with each decision's `## Decisions` bullet in its note, and a
       fork's `orient ruling:` line in its `## Notes` after the latest `orient end:` line that names the fork
       (orient § 2 Open forks), so no planner stops on his question mid-run. So is a member, decided or not, whose
       note declares a credential nothing signs or records (`unsigned`, p79-1): the fork writes its `line` under the
       note's `## Left out at schedule` at once (schedule § 1.5's **A credential the note declares**; on the serial
       path, S3.5's `--unsigned`) and returns it with its why, so it reaches him as a needs-you row, never mid-run. A
       parallel fork's call passes `--repo`, a serial one's none. Its queue's ruled calls are
       written by its `decided-for-you --write --by orient-all` (schedule § 1.5's orient-all form), and the fork
       returns their block. That write comes before the fork stamps any member's `rollout:` (schedule step 7, or
       S6), and this session never runs `decided-for-you --write` itself once a fork has returned: a stamped member
       is in flight, the verb refuses it (`refused[]`), and its ruled calls stay unwritten.
4. A fork returns schedule's summary verbatim, the path of each note it wrote, its fit disagreements, its Pre-flight's
   left-out members with each one's why, or its stop line, or, at a join, its `Joined [[<X>]]` line, its tasks and its
   hold lines, with no note path. A project whose own rollout is running carries no unfinished-rollout blocker in the
   scan (schedule § 0 prints `join`, ADR 0078 d6), so `plan` forks a schedule for its ready tasks, and that fork joins
   the running rollout in place (schedule step 7's **Join**).

### 7. Start

**The pick list first.** Print `plan.pick[]`, ranked, one line each (its name, big or small, and its counts), then,
unless it is empty, pass `plan.pickAsk` to AskUserQuestion's `questions` verbatim, whatever the budget (a budget of 0
and a Grill "stop" included): one multiSelect question of the top 3 projects and `Not now` (Owner *yours*: where his
attention goes, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 6). `Not now`, no tick or a typed "none" opens
nothing.

Each ticked label goes to `sessions` as `--open <label>`, and his typed words go verbatim as `--typed <his words>`:
`sessions` matches them against `plan.pick[]`, any project on it included, and words that match nothing come back in
`unmatched[]` for § 8. Only a ticked project starts: its orient session, and its live rollouts' allow-list items. A
ticked big project also starts `/thread:repair [[<rollout>]]` for each live rollout whose pending sign-offs a repair
can ask (no drain, and no pause but the sign-off pause), even where status gives it no item (an unsigned gate under
the sign-off pause reads action 8). That repair owns the rollout's stops for this pass: the orient prompt names it, and
the orient's § 3.7 leaves them to it. A small project's orient leaves to § 4's round only the sign-offs that round
asked of its rollouts (`plan.rollouts[].roundAsks`), each named on its prompt; one the round left unasked (a paused or
draining rollout, a Needs-you question) is put by the orient. A ticked label opens its own option alone; two projects
of one name are each linked by the note's path and numbered.

**The estate rank (ADR 0067 d9).** Before step 1's `sessions`: unless this is a dry run, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py rank-stamp --rank "$S/rank.json" --plan "$S/plan.json" --wrote <each note a fork wrote, in plan order> > "$S/rank-stamp.json"`.
`--wrote` takes absolute paths, here and in step 1, one `--wrote` per note: each note's full path as its fork returned
it (a leading `~` is expanded), never a vault-relative `Work/Tasks/<note>.md`, which resolves against this session's
cwd and is refused as no note in the vault's Tasks folder (exit 2).
It stamps this pass's rank on each note the forks wrote and re-stamps every live rollout in its current order (a live
run keeps its place ahead of this pass's dispatches), so the Legs that start below meet at claim by rank (CONTEXT.md
**Rank wait**). A fork that joined a running rollout wrote no note, so `rank-stamp --wrote` and `sessions --wrote` get
nothing for it: the running rollout keeps its rank (re-stamped as every live one is), and this section starts no
execute for it, since its own lead, or its `left[]` item, carries it. Exit 1 (`failed`: a note it could not write): run the same line once more. A second exit 1 goes to
§ 8 as a caveat, and the pass goes on: the notes it never reached keep their old stamps, and the order stands.

1. Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py sessions --plan "$S/plan.json" --wrote <each note a fork wrote, in plan order> --status <rollout>=<N> [--open <label>]... [--typed <his words>] > "$S/sessions.json"`,
   one `--status` per status agent's action number; an unread one is left out. It returns `items[]`, already in
   start order (execute and Leg items, then repair, then orient last; on the Chorus Stage a Leg item is listed, never
   started: step 4), and `left[]`: every live rollout that gets no
   item, with its action and its holds (a big project's one not ticked is held `own session`, with the item it would
   get). Start exactly `items[]`, never another: `sessions` has applied the allow-list to them.
2. **The allow-list.** `sessions` applies it; the table is here for the reader, and its numbers are status § 4's
   **Recommended action** rules:

   | status § 4 action | Item |
   |---|---|
   | 6, every task merged | execute (the ceremony), when `plan` holds nothing on it |
   | 7, an open escalation | repair |
   | 8, `paused` | execute only when the rollout is in `plan.reinstate[]` and `plan` holds nothing else on it (`canExecute`); a plain `paused:` (Lachy's) gets nothing |
   | 11, a drift flag or a Needs you item | repair |
   | 13, nothing started | execute, when `plan` holds nothing on it (the Start stamp is a hold: the Stage starts it) |
   | 1–5, 9, 10, 12 | nothing: lineage, version, incomplete, a drain, a live queue or room stop, and a resume status cannot check from here |

3. `sessions` sets an orient item's `cwd`, the first of these that answers (its `cwdFrom` names which): its thread
   home, the repo `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/thread-placement.py home --project <note>` prints
   (`home`); else `~/Projects/<Area>/<Project>/` when it exists (`projects`); else the folder its project note's
   `launch:` alias opens in, from `~/repos/workspaces/_shared/state/launch-folders.json` (`launch`); else its first
   declared `repos:` folder below `~/Projects`, outside `_archive` (`repos`); else none. An orient item with none carries
   `cwd: null`, `manual: true` and `notStarted` (each rung's miss, in order), and is never started, on the Stage or off it:
   it never opens in this session's own folder. Every other item carries its own `cwd`.
4. **On the Chorus Stage** (the `create_thread` tool answers ToolSearch, searched for as in handoff § Success contract):
   A Leg item is listed, never started (ADR 0076 d4). With Chorus's `list_sessions` answering, each Leg item gets
   `python3 <root>/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout <vault>/<item.note>`, `<root>`
   the `root` key of the JSON line `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <vault>/<item.note>`
   prints, as at § 4's Sign-off (`item.note` is vault-relative; `<vault>` is `~/repos/obsidian`), whatever its `manual`
   (step 6 names the one it skips): its chain waits on the Waiting list, and the Stage opens its Leg 1 when there is
   room. Never the line itself: a `<root>` that is the whole line names no file, so the stamp is never written. A Leg
   item gets no candidate search, relay, `create_thread` or raise, so steps 4.2–4.5 name execute items only. Its undo
   line goes to § 8; a refusal (exit 1) goes to § 8 with its ERROR line and the item's prompt, paste-ready.
   1. Call `list_sessions` once. Each Session's state comes from the list, never from a read: running a Turn, waiting
      on the listener, a failed last Turn, or at rest, with its background work.
   2. **Candidates, by item kind.** An orient item's only candidates are Sessions named exactly the item's `title`,
      and a repair item's only Sessions named exactly its `title`: the name `create_thread` was given, `Orient: <project>`
      or `Repair: <rollout>` as `sessions` cuts it to 60 characters with `…`, so a long name never matches its uncut
      form. An orient item with no `cwd` has no candidates and is started nowhere (step 3). One with a `cwd` counts a
      Session named so only when it runs in that folder: its `list_sessions` project is the Stage's short name for the
      `cwd`, its last component, or the workspace's for a folder inside `~/repos/workspaces/<w>/`, a trailing
      `-workspace` dropped (`ops` for `~/repos/workspaces/ops-workspace/launchers/full`), case aside.
      A Session named so in another project is misplaced (the 9 Dec `Orient: Narcissus`, opened in `ops`): it is no
      candidate, the item is neither relayed into it nor started beside it while it stays on the Stage, and § 8 names
      it. An execute item's candidates are the Sessions whose `list_sessions` line
      carries `leads the Rollout <rollout>` as one of its ` · `-separated parts, wherever it stands (a relay line may follow it).
      That part's slug, the whole word after `leads the Rollout`, equals the item's `rollout` (the note stem)
      exactly, case aside, never as a prefix or a part. A line naming `demo-rollout-2026-10-26-2` is no candidate for
      `demo-rollout-2026-10-26` (chorus-p89-1, Chorus ADR 0077 as amended 2026-10-27).
      A roster line makes its Session a candidate whatever the Session's name, a `Repair:` one included.
      Only when no line names the slug, the names count, for Sessions named before chorus-p89-1. A Session whose line
      carries no `leads the Rollout` part is a candidate when its name is the item's title or contains the rollout
      slug, other than `Repair:` ones. A `leads a Rollout` line names no slug, so its Session is one of these.
      For example, the item for `demo-rollout-2026-10-26` finds `Demo rollout`, whose line carries
      `leads the Rollout demo-rollout-2026-10-26`, and, that Session at rest, the pass relays the item's prompt into
      `Demo rollout` by its id and raises no card; with no such line it finds `Execute: demo-rollout-2026-10-26`.
      No other Session ever holds an orient or repair item: a running lead in the project holds neither (repair's
      live-queue mode runs beside a lead).
   3. A candidate that is running, waiting, failed, or at rest with background work running: start nothing for the
      item, and name the Session by its id, with its state, since a lead's name `<Project> rollout` is shared by the
      project's other leads. Two or more Sessions whose lines name the slug: start nothing for the item, and name
      every one by id. Two or more leads of one rollout are Lachy's to settle, and Chorus answers that slug AMBIGUOUS
      whatever their number.
   4. A candidate at rest with nothing running: a roster candidate needs no read, its line being the Stage's own
      reading. An execute candidate the names found, not named exactly the item's title, gets one
      `read_session` first, asking only whether it is that rollout's lead; if not, it is no candidate. Each
      Session is read at most once in the pass. Every candidate left (an orient or repair one, a roster one, an
      execute one named exactly the item's title, or one the read confirmed) gets `relay_session` with the
      item's prompt, the Session named by its id: a lead is named `<Project> rollout`, a name the project's other
      leads share.
   5. No candidate, and no misplaced Session (step 4.2): `create_thread` with the item's `title`, `prompt`, `tldr` and
      `cwd`, and `report_back: false`.
      A child stays silent when it closes (Lachy's ruling, 2026-11-07): its result lives in its own Session and the
      vault, what needs him it raises itself, and this session closes once it has dispatched everything. With
      report-back on, the Stage sent each child's Close here as a new Prompt, waking this session long after its work
      was done. The opt-out cuts the chain at the child (Chorus ADR 0094): a Handoff the child raises, a repair's
      take-over Leg included, begins a fresh chain there and reports to the child, never here. A Leg's handover on
      the Stage raises no card (`skills/execute/legs.md` § Hand over), nor does a repair's listed restart, and the
      Stage's own Leg start carries no chain, so that Leg reports nowhere. A Leg item gets no card from this session
      (the Stage opens Leg 1 from the Waiting list), so no chain begins here.
      An execute item for a rollout a Session on the Stage leads by the roster never gets `create_thread`;
      a repair item beside its lead still does. A `Raised (task_id: …)` result
      is reported as raised, never counted as started: the Stage starts the card unless it holds it. A held card stays
      open as Lachy's offer, its `unstarted` line saying why (`"<name>" leads this Rollout on the Stage: …` when a lead
      appeared after the list, or another of the Stage's holds). An error becomes a manual prompt.
   6. With `create_thread` but no `list_sessions` (Codex Desktop, no Chorus Stage), only the items for notes this pass
      wrote are started; every other item becomes a paste-ready prompt. A Leg item for a note this pass wrote is
      started with that host's `create_thread`, never stamped, as `skills/execute/legs.md` § Hand over's Codex Desktop
      bullet starts a Leg (a `manual: true` one is a labelled manual hand-over). Every item it starts with that host's
      `create_thread` passes `report_back: false`, as step 5 does: the Leg's own handovers keep theirs on, reporting up
      the chain to the Leg, never here.
5. **Off the Stage**: one fenced block per item, in `items[]` order: `cd <cwd>` (for a Leg, its `launch`: `<alias>
   from <folder>` for a row with no Chain copy; for a chain in Chain copies, the copy's paste line, never the alias
   itself, whose `cd` opens the primary), then the prompt, labelled `paste-ready prompt (no session started)`. Off the Stage a Leg item
   is never stamped (ADR 0076 d4): its block is labelled
   `paste-ready prompt (not listed: off the Stage, this is how Leg 1 starts)`, its one start path. An orient item
   with no `cwd` gets no `cd` line, and its block is labelled `not started: <notStarted>`.
6. A `manual: true` item (a `cx-*` row 1, `skills/execute/legs.md` § Hand over, or no Project root) is a labelled
   manual hand-over off the Chorus Stage, and an execute or repair one on it too; an orient item's `manual: true` means
   it has no `cwd`, and it is never started (step 3). On the Stage a Leg item is never a manual
   hand-over: it is listed whatever its `manual` (a `cx-*` row 1 the Stage opens on `waiting`'s harness); one whose
   `why` names `chain_copies:` is stamped and reported unlisted, `blocked by chain_copies: <why>`, fix the note, and
   it joins the list once the note reads (ADR 0076 d6); one with no `cwd` (row 1 names no launch) is never stamped,
   and stays a labelled manual hand-over.

Child orients start after every execute, so a lead's first `next` has marked its note started before an orient could
see it, and the orient prompt's second line names the note this pass wrote for that project. Only a project ticked on
the pick list gets one, its prompt's last line saying so: a big project's that its One calls and Grills are asked
there and its rollout scheduled there, after one line per repair started beside it on a rollout of its own (a sign-off
repair's naming the gates), leaving that rollout's stops to it; a small project's that it was ticked for its Orient
tasks, after one line naming the sign-offs this pass's own round asked of its rollouts, when it asked any.

### 8. Report

One message of statements, no question:

- the grades logged: § 2 step 7's `logged`, `exists` or `completed` line, its skipped tasks as a caveat;
- the decisions recorded, each `Drop it` among them, with `plan.dropped[]` named once, as "dropped at your answer",
  never as waiting or held, and each held Grill decision recorded moot (§ 5) with the answer that made it so; and
  those left for the next pass: each undecided One call and Grill (`later[]`, `skipped[]`, a card he skipped or left
  unanswered, a Grill stopped part-way or held on an unanswered decision, `plan.undecided[]`) as "waiting on your
  answer, so it reaches the next round"; and each `plan.waits[]` task as "held (<why>): the next round asks it
  again", but one he filed and answered `Not now…` (p83-1) as "you filed it and said not now: it stays in its
  project's list, and the next round asks it again". A `plan.held[]` or rounds `skipped[]` row that carries `probe` (p68-1: a One call or Grill bound to a probe
  still open; a Ready row held behind one carries none) reads
  "its question waits on the probe [[<probe>]]: the first pass after it lands asks it, with its result", never
  "waiting on your answer";
- each fork's Pre-flight leavers, listed by the `why` the fork returns, as schedule step 8's left-out block lists
  them: `undecided` as "waiting on your answer, so it reaches the next round"; `drop` as "graded Drop, waiting on
  your answer: the next pass asks it or drops it"; `dropped` as "dropped at your answer"; `orient` with its pointer,
  `/thread:orient [[<home>]]`, its `reason` before it when it has one (a probe-first task's, p68-1; a pick its brief
  hands you, p79-2); `probe` (p68-1)
  as "probe first: its fork waits on [[<via>]]: the first pass after it lands puts it, with its result";
  `dependency` as "depends on [[<via>]], which is left out"; `waits` as "waits on
  [[<via>]] (<project>; <reason>): nobody is building it; schedule or land it, and the next pass takes this one", its
  `<project>` the row's `project`, or `no project` when it has none; `unrecorded` as "answered, but its note records
  no answer (<reason>): the next round asks it again"; `unsigned` (p79-1) as "waiting on your sign-off (<reason>): it
  is on your needs-you list, and `/thread:schedule --tasks <slug>` asks it"; `ungraded` as "could not be graded
  (<reason>): the next pass grades it again"; `unreadable` as "could not be read (<reason>): fix its
  frontmatter, and the next pass grades it"; `hands-on` (p67-2) as "waits for a step only your hands can do
  (<reason>): it is on your needs-you list; say Done on its card at the project's orient, and it is scheduled with no
  second ask about the step"; then each `warnings[]` line the fork returned, as it stands (a pick a grade settled by
  itself among them, p79-2);
- each task the rank skipped as `unreadable` (its `skipped[]` row in `$S/rank.json`, a task note whose frontmatter the
  scan could not read) as "[[<slug>]] could not be read (<reason>): fix its frontmatter (`next-action.py mend <slug>`
  quotes a plain value), and the next pass grades it". This pass names it and never mends it;
- the sign-offs, the bounced ones marked, any left unsigned with the line that refused it (§ 4), and each sign-off
  whose card he skipped or left unanswered (*Later*, a Board not answered, his "stop") as "waiting on your answer, so
  it reaches the next round": nothing is signed;
- the unparks, snoozes and kills, and each Unpark offer whose card he skipped or left unanswered as "waiting on your
  answer, so it reaches the next round": its project stays as it is;
- each schedule's note, or its stop line, with every task its `this run would have taken:` line names (ADR 0078 d7),
  or the rollout it joined, with its Joined line and hold lines (ADR 0078 d6);
- the estate rank: `rank-stamp`'s `stamped` count, and after a second exit 1 its `failed` note and `notReached[]` as a
  caveat ("they keep their old stamps; the order stands");
- each fork's Decided for you block (schedule step 8), the calls ruled for Lachy, and any it could not write;
- the sign-in pass's readings (§ 6 step 2: each pair, its launch, the account and what it read), and each fork's
  `leftOut` rows with their lines;
- the fit disagreements: the task, the grader's shape, schedule's outcome;
- the sessions raised (title → task id: the Stage starts it unless its card says why it waits), relayed (title → the
  Session's name and id), or held (title → the Session's name, id and state; for two or more roster leads, every one
  named by id), or the prompts printed;
- each orient item not started, with its prompt paste-ready: `[[<project>]] not started: <notStarted>` (no `cwd`,
  § 7 step 3), or `[[<project>]] not started: "<name>" (<id>) runs in project <its project>, not in <cwd>: archive it,
  and the next pass that ticks it starts it there` (a misplaced Session, § 7 step 4.2);
- the chains listed (§ 7 step 4: each Leg item's `stamp-start`), each with its undo line; each listed chain the
  Waiting list would not hold, with its why (`blocked by chain_copies: <why>`: fix the note); and each refusal, with
  its ERROR line and the item's paste-ready prompt;
- `left[]`: each rollout with its action, its status line and its hold. For action 12 add "check the owner session
  `<owner tag>`, then `/thread:execute [[<rollout>]]`", the tag from `plan.rollouts[].owners`; for a plain pause,
  "paused by you: the reinstate is yours"; for a Stage quiet's pause (`pausedFor: quiet`, p69-4), its own why, "paused
  for a Stage quiet: the Stage reinstates it when the quiet ends, else the reinstate is yours";
- the waiting runs, each with its why;
- each cross-project wait (`rounds.waitsOn[]`) as "[[<task>]] in [[<rollout>]] waits on [[<dependency>]] (<project>,
  not scheduled)";
- the pick list: each project opened, each offered and not ticked, the candidates past the top 3 (the rest of
  `plan.pick[]`), and `sessions.unmatched[]` as "not on the pick list: <words>";
- each big project's waiting work (`rounds.ownSession[]`) as "waits on [[<project>]]'s own session";
- each sign-off held `own session`: "waits on [[<project>]]'s own session: tick it on the next pass's pick list,
  which starts `/thread:repair [[<rollout>]]` to ask it, or run that yourself";
- each `left[]` row held `own session`, with its item's command (`/thread:execute [[<rollout>]]` or
  `/thread:repair [[<rollout>]]`);
- each `skipped[]` small task with an `ownSession`, as "waits on [[<slug>]] in [[<project>]]'s own session";
- the held and undecided members, each held one with its `blockedBy` whys (a `dependency scheduled late` one goes
  next pass; a `dependency dropped` or `dependency not found` one goes only once its `depends-on:` link changes; an
  `unreadable` one clears once that note is fixed);
- the session-lane work, listed and never started;
- the caveats, among them § 2 step 8's `drop --rank` refusals as one count, `<k> drop(s) refused`, and the needs-you
  read: a non-zero exit with its one `unfinished-rollout:` line ("the sign-offs are the scan's this pass"), or its
  `warns` as one count, `<k> needs-you warning(s): a rollout it could not read keeps the scan's sign-offs`.

A later Prompt that opens `[Reported back by Chorus from …`, or `[Relayed back by Chorus from …` (a relayed item's
Close: `relay_session` has no opt-out), gets one statement line, `<title> reported: <outcome>`, with no tool call and
no question.

### 9. Dry run

Runs §§ 2–3 (not § 2 step 7) with the budget, then
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py plan --rank "$S/rank.json" --scan "$S/scan.json" --rounds "$S/rounds.json" --assume-answered --status <rollout>=<N> --needs-you "$S/needs-you.json" > "$S/plan.json"`
and `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py sessions --plan "$S/plan.json" --status <rollout>=<N>`,
with no `--wrote`. It assumes every in-budget decision answered, nothing signed, nothing unparked and nothing ticked
on the pick list, so `sessions` gets no `--open` or `--typed`. Then
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py decided-for-you --rank "$S/rank.json" --tasks <every plan.schedule[] member>`,
with no `--write`, lists the calls the forks would write.

It prints the slate (§ 3's glance), the decision runs as § 4 would put them: the first under one line
`first run: <n> cards (<a> questions, <g> Grill decisions)` (each AskUserQuestion call's questions, then the grill list,
each in the Framing of `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`), then the Grill decisions § 5 holds out under
one line `second run: <h> held Grill decisions`, each with the earlier answer it is put under. Then the Decided for
you list and the dispatch plan: each batch's schedule args with the execute each would start or the chain each would
list, then each item with its cwd and prompt, and for each item but a Leg item the rest of the `create_thread` call
§ 7 step 4.5 would make with no candidate (its `title`, `tldr` and `report_back: false`),
and `left[]`, then the pick list, the next run (`plan.pick[]` and `plan.pickAsk`, printed, never asked).

It also prints one count line, `would drop: <N> (see $S/rank.json drop[])`, for the confident Drops § 2 step 8 would
write.

It asks nothing, the pick list included, and writes only under `$S`. It never runs `record`, `estate-dispatch.py log`, `estate-dispatch.py rank-stamp`, `decided-for-you --write`, `estate-dispatch.py drop`, `estate-dispatch.py place`, `waits-on.py write`, `approve-gates`, `stamp-start`,
`estate-rank.py snooze`, `unpark` or `kill`, a schedule fork, the sign-in pass (§ 6 step 2), `show_board`, `list_sessions`, `read_session`, `relay_session` or
`create_thread`.

## Don't

- Reshape a project, or ask, schedule or start anything of a big project's (ADR 0061) unless it was ticked on the pick
  list: Orient-graded work goes to its own orient session, once ticked.
- Start, relay or move a live rollout other than through `sessions`' items: never on status actions 1–5, 9, 10 or 12,
  nor on a plain `paused:` (§ 7 step 2's table gives those nothing: the lineage, the protocol version, an incomplete
  note, a drain, a live queue or room stop, and a resume status cannot check from here; and a plain `paused:` is
  Lachy's). Never start a second lead: no `create_thread` for an execute item for a rollout
  a Session on the Stage leads by the roster. Two leads would each launch and merge one rollout's tasks, and the
  lead is its only merger (ADR 0030).
- Relay into a Session the list shows running, waiting, failed or busy with background work, or read a Session for
  its state: a relay would land on work under way, a question to Lachy or a failure he has not seen, so § 7 step 4.3
  names that Session for him instead, and the list already gives each Session's state (§ 7 step 4.1).
- Let any Session but one named exactly the orient item's `title` hold a child orient: that title is the name
  `create_thread` gave the project's orient session (§ 7 step 4.2), so any other Session, a lead in the project
  included, is at other work.
- Sign a gate Lachy did not sign in this pass, or ask a sign-off whose gates he has not been shown verbatim: a
  sign-off is his authorisation (ADR 0008), and he can sign only what he has read (§ 4).
- Start session-lane or parked work, other than a project unparked in this pass: session-lane work needs Lachy present
  or waits on a date (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/execution-fit.md`), and a park is his standing call
  (ADR 0041), lifted only by his Unpark answer.
- Schedule a run that waits, run two batches at once, route a fork's misfits, or run its follow-up line. A waiting
  run's why still holds, and § 8 names it; two batches at once would race schedule step 6's note naming and each
  fork's § 0 `clone` (§ 6 step 2); and a misfit's route (a defer, an open or a serial schedule) is not the schedule
  the round authorised, so § 8 lists it as a fit disagreement (§ 6 step 3).
- Supersede anything: no `--regenerate`. A supersede retires a paused or unstarted rollout and carries its tasks, and
  its preview can stop on a call that is Lachy's or repair's (schedule § 1's refusals and Re-root guard), which a fork
  that asks nothing cannot settle; such a run waits on its blocker instead (ADR 0041).
- Write `start: unattended` other than through § 7 step 4's `stamp-start` on a Leg item on the Chorus Stage.
  The stamp has the Stage start a run with nobody present: a Leg item's listing on the Waiting list is the one start
  this pass makes that way (ADR 0076 d4), and § 7 starts or prints every other item itself.
- Ask past the budget, sign-offs and the pick list aside. The budget is the minutes he gave this pass's decisions
  (§ 1). § 6 step 2's sign-in list is raised whatever the budget too: a sign-in is his hands, not a decision
  (ADR 0074 d2).
- Call the question tool from a fork or an agent: neither has a route to Lachy (§ 6 step 2), and § 6 step 3 answers
  each question schedule would ask.

## Steps that need no ask

The reads and read-only commands this skill runs (`estate-scan.py`, `unfinished-rollout.py needs-you`,
`estate-dispatch.py slices`, the grading and
status agents, which write nothing outside `$S`, `list_sessions` and the sign-in pass's read-only checks), and a
re-run of one that died on a network error, are taken on your own: none of them writes a note. Only the *yours* questions this skill names reach
Lachy (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1).
