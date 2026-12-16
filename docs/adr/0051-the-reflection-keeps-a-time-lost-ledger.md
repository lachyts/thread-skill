# 0051 — The Reflection keeps a Time-lost ledger, and a monthly audit reads past the record

Date: 2026-10-21
Status: accepted. Ruled with Lachy in the re-grill of PR #202 (ADR 0048's audit). Extends ADR 0037's weekly reading, and amends its decision 4: the reading falls due on the Thursday Routine's morning, made by Chorus's weekly Runner. The Run record's half built by p29-10 (2026-10-27): five kinds, `stopped`, `lead-entry`, `suite-started`, `suite-ended` and `base-moved`, and `quota-stall` gains the call it stopped (`runId`, `call`); `run_record.py`'s docstring holds the schema and the stop model. Decided there: a stop is its own kind, never a `paused` line. `paused` is not close: every reader reads `paused` .. `resumed` as Lachy's pause, so stops written as pauses would change what existing lines mean (ADR 0043). A heartbeat tick writes a `lead-entry` every 20 minutes, so an inferred dead lead or Mac restart starts at most one tick after the lead's last sign of life. The ledger and the audit built by p29-11 (2026-10-27): `skills/reflect/scripts/ledger.py` sums the six classes from the Run record (its docstring holds the model), `reflect.py ledger` writes one `time-lost` line per (Reflection, source) to `reflections.jsonl` (the week's `record` row, a Monthly `audit` row, the `baseline`), and `reflect-due.py` makes the reading due on Thursday. Decided at its plan gate: the ledger lives in `reflections.jsonl`, script-written, and the trend reads its persisted rows rather than re-summing old records; the Monthly audit runs inside the Thursday reading, as a read-only subagent beside the trace, never the night before. "When the ledger puts load above it" is read as this ADR's Verify words, a load-topped ledger: machine load is the ledger's top class, not merely above the lane. Waits on Lachy are priced as stalls (`gate`, `question`, `hand-back`), read from the record's own evidence (a sign-off pause, a § 7 halt's reason, the mover of the set-aside a wait ended on); only his own pause is unranked. An audit's found hours show in the trend and its gaps in the decision task, but never move the ledger's top, its Watch or the load hold, which rest on hours a script sums; and its gaps never count against a reading's `quiet`, since the audit runs at either cadence and a gap, like a held trade, leaves the week quiet. Widened by ADR 0056 (p30-7): the attention ledger beside it, and circling Watches counted in readings like its Watch. Amended by p57-4 (2026-11-30): the record carries what the November Monthly audit found missing, a refused Login as a `login-refused` stop, a resumed call's segment as its own `call-journal` line, the lead's own wait as the Stop hook's `lead-wait` (stalls/question), the completion verify priced (load/slot-wait and other/completion-verify), a hard pause held until a named task lands as `paused`'s `awaits` (other/dependency), and the Mac's sleep log, `machine.jsonl`, past pmset's week; run_record.py's docstring and ledger.py's header hold each rule. Amended by p69-2 (2026-12-17, below): the Mac-wide holds by design rank apart as `held-by-design`, never the top or a Watch, and each question's wait is listed. Amended by p69-4 (2026-12-17): the record carries what the December Monthly audit found it could not tell apart, a Stage quiet's pause (`paused mode=quiet`, never his: a restart's or Lunch's Mac-wide hold by design, so its pause, its `quiet-drain` and its lead-wait are priced `held-by-design/quiet` and rank apart, as p69-2 ranks the Away cap's and the Trickle's; its pause after the stops, so a Login refused inside it stays `stalls/login-refused`), a leaderless hand-over past its 45-minute grace (`stalls/lead-absent`), the lead-wait's class (a question, a Stage quiet's wait, or the engine's own, which is no own wait), a limit refusal (an inferred `usage-limit`) and an OAuth or billing refusal (`login-refused`, a `--cause` a refusal after the lead's latest live line contradicts relabelled), and a mac-sleep cut by the lead's live lines inside it; run_record.py's docstring and ledger.py's header hold each rule.

## Context

The audit that preceded ADRs 0048 to 0050 found the merge train (ADR 0044) aimed at the smallest of the costs it measured, and only a ranking of hours lost by cause across rollouts showed it. The weekly reading could not have: it traces each friction item to its rule one at a time and proposes knobs, never sums time lost by cause across rollouts and weeks, and reads only the Run record, which held none of the audit's load, suite-time or restart evidence and missed three of nine usage-limit stops in `chorus-rollout-2026-10-18`. Its knobs are per rollout, so its only reading of 16 October proposed raising a Parallel ceiling while the Mac sat at load 149. It files bugs, lands knobs and raises a rule only from a Watch seen again (ADR 0037 d2, d5), so a conclusion that no single friction item shows, such as ADR 0048's ("stop fixing stalls one cause at a time") is out of its reach.

## Decision

**The weekly reading keeps a Time-lost ledger: the hours each cause class cost, summed across every rollout it reads and trended against past weeks. Once a month, an audit like this one reads past the record and writes into the same ledger.**

- **The ledger ranks causes, not rollouts.** The classes start from this audit's: stalls by cause, usage limits, machine load, the Integration lane, Integration rework, plan blocks. Each takes the Run record's existing value where one fits: usage limits are the tuning line's `binding` `quota-bound` and the Integration lane its `lane-bound`, a stall on a hold is its `idle-slots` reason (`hold-merge`, `hold-git-env`, `hold-race`, `hold-trickle`), plan blocks are the set-aside reasonClass `plan-rejected`; the rest are new. A class that tops the ledger in two readings in a row opens a Watch on that class (ADR 0037), so the Watch's own rules decide the rest: seen again it becomes a rule proposal in the decision task, for a grill, and Lachy's no closes it until two later readings show it again.
- **The monthly audit reads what the record cannot hold** (transcripts, suite logs, pause logs, the Mac's own history), reconciles it with the ledger, and names what the record should have carried, so the weekly reading needs it less each month. It runs as an extra step of the first weekly reading of each month, before that reading's ledger, and lands in the same decision task; a fortnightly cadence never skips it. This audit is its first entry and the ledger's baseline.
- **The reading is made for Thursday.** Chorus's weekly Runner, which already makes the Companion's reading on the morning of the Thursday Reflection Routine, makes `/thread:reflect --weekly` too, so both are fresh when the Routine walks them with Lachy. The reading falls due on that Thursday, not seven days after the last; the daily sweep starts it only when Chorus has not. Before this, the only reading closed on a Friday, so the next fell due the day after the Routine that should present it.
- **The Run record carries what the ledger needs.** Where an existing kind is close, it is extended rather than given a second shape: `paused`, `resumed` and `quota-stall` for stops and resumes, `slot-freed`'s `stopped` and `lost` outcomes for the calls a stop killed. The rest are new; the schema is the builder's. The record carries:
  - every stop, with its cause (a usage or session limit, a dead lead, a Mac restart or sleep, a halt, a Watchdog recovery) and the calls it killed, and every resume, with what restarted it;
  - every suite run: who ran it (a task, Integration, a RACE), its start, end, outcome and any timeout, the tree it ran on (so a re-run of a passed tree shows) and the names of its failing tests (so a Flake shows);
  - the load at each suite's start and end: the load average and the Mac-wide count of running Rollout tasks;
  - on each base-moved refusal, what moved `main` (another rollout's merge or a peer session's push) and whether it touched only Inert paths.

## Considered options

- **A ledger only:** rejected. The record cannot show some costs at all (a stop no session lived to log), and only a reader with the transcripts finds them.
- **A monthly audit only, the weekly reading as it is:** rejected. A month is long enough to lose several nights to one cause before anyone ranks it.

## Consequences

- Today the record has none of these: `chorus-rollout-2026-10-18`'s 347 events are Slots, the lane, review verdicts, merges, holds and one pause.
- The weekly reading reads machine-wide causes, so a knob a per-rollout reading would raise (a Parallel ceiling) can be held when the ledger puts load above it.

## Amendment (2026-12-17, p69-2: holds by design rank apart, and each question's wait is listed)

**What happened.** Stalls topped the ledger in every reading of the trend, so the Watch this ADR opens on a class that
tops two readings running reopened at every reading, and its raise (rule proposal `a6eda638`, Reflection
`r-20261207T004328Z-74a5d4`, confirmed again in `r-20261214T000256Z-e16106`) named no single rule's cost. In the week to
7 December stalls held 150.655 h, and 85.093 h of it was `hold-away-cap`, 7.508 h `hold-trickle` and 21.648 h
`hold-merge`, every hour of it the merge holds of the two `--gated` rollouts (`narcissus-avp-rollout-2026-12-05`'s
13.596 h, and `audio-intake-rollout-2026-12-05`'s 8.052 h, its two holds before it went continuous for its remaining
tasks): holds by design, never a wait on Lachy and never a fault. ledger.py reads that week again under this amendment
as 36.407 h of stalls and 114.248 h held by design, all three causes moved whole. In the week to 14 December
`question` was the largest wait on him, 18.349 h, and nothing said which questions.

**Decision.**

- **A class of their own.** A seventh class, `held-by-design` (run_record.py's `TIME_LOST_CLASSES`), holds the
  Mac-wide holds that are by design: a stretch the Away cap or the Trickle holds (`hold-away-cap`, `hold-trickle`) and,
  on a run that is `--gated`, its merge holds (`hold-merge`). Stalls then holds the waits on him (`gate`, `question`,
  `hand-back`) and the faults (`dead-lead`, `watchdog`, `mac-sleep`, `halt` and the rest). An absent lead's silence
  under a Mac-wide hold stays `stalls/lead-absent`, as p57-1 made it.
- **The Watch's reach.** The class ranks apart, after every class of time lost: it is never the ledger's top, so it
  never opens the Watch and never moves the load hold. Its weekly hours sit in the row and the trend, so a cap set too
  tight shows as a rising line beside the classes the Watch reads.
- **Each question's wait is listed.** Every reading's `ledger` block lists each question a rollout stood on: the
  rollout, the task (none for the lead's own wait, with its reason), when it was asked, when it was answered (none while
  it stands at the reading's end) and its hours inside the window. The list is the reading's, never the persisted line.
- **A --gated run's merge hold is read from the record.** The record carries no reason on a merge hold, so ledger.py
  judges each merge hold on its own, from the record before it: it is by design when no merge landed with no hold
  before it, or when a `hand-over` line that says `gated: true` came after the last such merge. So a run switched from
  `--gated` to continuous partway keeps its earlier holds by design. `ledger.py`'s header holds the rule and what it
  cannot see.
- **Older lines read as written.** A line written before this amendment carries the six classes, its Away-cap and
  Trickle hours inside stalls; run_record.py still checks it, and the trend reads its held-by-design as 0.

## Decided for him (overturnable)

- Is the Away cap too tight for how much he now runs? No change here: the ledger shows its hours apart and the next
  readings decide. Hours held under it fell from 85 to 24 in a week with no change, and ADR 0083's raise rule already
  tunes capacity on green-Mac evidence.
- Should holds by design rank with stalls? No: they rank in a class of their own, since the Watch should open on time
  really lost, and stalls topped every reading on holds nobody can fix.
- How does the reading say where the question hours fell? The ledger lists each question's wait every reading, since a
  one-off read of 18 h would be stale by the next.
- How is a `--gated` run's merge hold told apart, with no reason on it? From the record before each hold (no merge
  landed unheld before it, or a hand-over that says gated since the last one), not a new record field: it reads the
  weeks already written, and a run switched to continuous partway keeps the holds it made while gated. A repo whose
  every merge needs a review reads as `--gated` too, and a field on `hold-started` is the fix if that ever misleads a
  reading.
