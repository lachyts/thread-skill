#!/usr/bin/env python3
"""reflect.py — the weekly reading's script half (p21-7, ADR 0037 d3-d5). This docstring is the one copy of its rules.

python >= 3.9, stdlib only (zoneinfo). skills/reflect/SKILL.md § The weekly reading (steps 9-17) and § Deciding the
decision task call it; the model does the reading between `span` and the writers. Chorus's
scripts/companion/reflect.py (span / watch / raised / close) gives the shape: borrowed, never imported.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py span [--since TS] [--until TS] [--fold] \\
        [--tasks-dir D] [--config P] [--now ISO] [--checkout DIR] --out F
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py watch --span F --rollout S [--rollout S2 ...] \\
        --rule R --shape H --count N [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py raised --watch ID --reflection ID \\
        [--confirmed | --declined] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py bug --span F --rule R --shape H --slug <words> \\
        --title T --why W --rollout S [--rollout S2 ...] [--fixes <landed task>] [--tasks-dir D] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py suite-audit --span F [--tasks-dir D] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py slow-return --span F [--tasks-dir D] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py smoke-widen --span F [--tasks-dir D] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py size-reread --span F [--tasks-dir D] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py ledger --span F [--audit F [--model ID] \\
        [--effort E]] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py attention --span F [--owners F] [--rest-unknown] \\
        [--model ID] [--effort E] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py knobs --span F [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py decide --span F [--decisions F] [--tasks-dir D] \\
        [--now ISO] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py close --span F [--tasks-dir D] [--model ID] \\
        [--effort E] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py moot --task <slug> --trade <knob id> --from N \\
        --why W [--tasks-dir D] [--now ISO] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py rung

Writes. reflect.py is the only writer of reflections.jsonl (run_record.py's REFLECTIONS file, through run_record.emit:
the kinds watch, watch-raised, proposal, reflection, time-lost, attention, arms and review-arms; run_record's docstring
holds their schema, the Watch rule, the Agreement rule, the arms Agreement rule, the fresh-review arms Agreement rule
and the cadence rule) and of six kinds of vault
task: a bug task
(Work/Tasks/thread-skill-bug-<words>.md), the suite audit (Work/Tasks/thread-skill-suite-audit-<date>.md, through bug's
path), the Slow tier return (Work/Tasks/thread-skill-slow-return-<words>-<date>.md, through bug's path, p54-18), the
smoke list widen (Work/Tasks/thread-skill-smoke-widen-<words>-<date>.md, through bug's path, p64-8), the
size re-read (Work/Tasks/thread-skill-size-reread-<s|m|l>-<date>.md, through bug's path, p61-4) and the
decision task (Work/Tasks/thread-skill-decisions-<date>[-N].md), to which `moot` adds a line at decide time. It
never writes rollouts.toml or tunings.jsonl (tune.py is the Reflection's one writer of them: step 14 runs `tune.py
--revert` and `--auto` for the knobs, then `--ceiling-revert` and `--ceilings` for the Fable ceilings, whose home is
rollouts.toml since p46-10, and § Deciding runs `--ceiling-yes`), nor ladder.toml (no script writes it: its `[share]`
is the ceilings' seed), never commits, and never touches git. `span --fold` runs reconcile-rollout.py fold-journals, whose call-journal lines
and escapes.py's blame store (its docstring) are span's only writes outside --out's directory (the Time-lost ledger's
intervals file, <dir of F>/ledger-intervals.json, is inside it). Every writer takes --dry-run: it prints the lines and the file text it
would write, and writes nothing (Note.save(dry_run=True)).

Vault writes. A new note is created only by open(path, "x"), never over a file. A slug is taken when <slug>.md is
directly under Work/Tasks or anywhere under Work/Tasks/Archive (recursive), since Obsidian resolves a wikilink by
file name. An existing note is edited only through reconcile-rollout.py's Note (set, append_section, append_line,
then save), and a done task (vault grammar § Statuses: Landed) is never opened for writing.

Melbourne dates. Every calendar date is read on Australia/Melbourne: a note's `captured:`, a `repair:` line's date,
the decision task's slug date and its `## Still open` date. A date-only piece of evidence (a `repair:` line, a fixer's
`captured:` or its mtime's date) counts when it is on or after the Melbourne date of since and before that of until
(date_in()), and span reads it from every record, read this week or not: the Escapes sweep and the repair lines of
every record's rollout note (below). The next Reflection's since is this one's until, so the windows' dates tile: each
date is read once, by the Reflection whose window holds it, whichever rollouts have a line in that window (until's
date by the next Reflection, once the day is whole). An instant counts in [since, until]. No tz data is exit 3
(`python3 -m pip install tzdata`).

span. The window: --until defaults to now, and a future --until is clamped to now and flagged; --since defaults to
the last `reflection` line's until, else until - 7 days; since after until is exit 2 (--now, tests only, is read as now
for the clamp and the default). span mints the Reflection's id, r-<UTC YYYYMMDDTHHMMSSZ>-<6 hex>. It reads every
non-reserved <slug>.jsonl in the events directory with a line in [since, until] (the time-lost ledger's lines, score.py's
LEDGER_KINDS, dropped as each record is listed and kept apart, read once, for the Time-lost ledger alone, below), and
every `shape: serial` note directly under Work/Tasks or under Archive/Rollouts whose `## Leg log`
has a line stamped in [since, until] (a chain records only Lachy's acts, so a hands-off one has no record line): the
read rollouts. Each entry's shape is its note's (close-score.py's read: reconcile-rollout.py's Note and _shape;
parallel with no note). For each:
- closeLine: {id, close} from tune.py's close_line(), or null (a voided close line reads as none). A rollout whose
  note resolves under Work/Tasks/Archive/Rollouts/, or whose `status:` is done or dropped, with a null closeLine is
  flagged `closed with no close line: no baseline` and named in cannotShow; a running rollout's null is not. span
  writes no tunings.jsonl line: such a rollout is read in the week it ran and leaves no baseline.
- note (Work/Tasks/<slug>.md, then Work/Tasks/Archive/Rollouts/<slug>.md) and, for a parallel one (a serial chain:
  below), its ``Project root:`` line, the repo
  (rollout-settings.py's _origin_slug, cached per root), the settings (rollout-settings.py's resolve(repo=root,
  path=--config), as the CLI prints it, written to <dir of F>/<slug>.settings.json), --fold's
  fold-journals, and score.py (--rollout --note --settings --repo-slug --repo --tasks-dir --until --out
  <dir of F>/<slug>.score.json). A missing note, a refused settings file or no origin: scored by slug, flagged, and
  never a knob candidate. No single rollout stops the span.
- A serial chain (ADR 0040) takes the serial path instead of the note's Project root, the repo, the settings, --fold
  and score.py, as close-score.py's serial path does: `serial-score.py --rollout <note> --tasks-dir <tasks> --until
  <until> --out <dir of F>/<slug>.score.json` (its header the one copy of the serial score's rules), flagged SERIAL_FLAG.
  root, repo and binding are null, proposals [] and chain is leg.py's chain state (the score's, else, with no
  readable score, the `leg.py status` read below; null only when neither reads): a chain is never a knob candidate
  (knobs() skips it whatever it holds), since its score proposes nothing and its line is never a baseline. A non-zero
  exit (2 for an --until before Leg 1 began, say) is flagged and the friction is still read. Its friction is the
  record's (below: its asks, and the note's repair lines) plus the chain's own, from one `leg.py status`
  (serial-score.py's leg_status(); an unreadable status is flagged and adds none), each in the window:
  set-aside a Leg log `set aside` line: leg, status (leg.py's), stage (gate for gate-pending, plan, review, wait for a
            named wait's `open`, else block), reasonClass null, setAsideAt `leg`, taskNote, and movedBy: the first
            record act on the task after it (answer-recorded, gate-signed, `gate-signed (standing)` for a standing one,
            `gate-signed (upkeep)` for Upkeep's, `gate-signed (stops-pass)`, `answer-recorded (stops-pass)` and
            `handed-back (stops-pass)` for a Stops pass's (p71-4, p72-1), handed-back with its via, or race-decided)
            before the end of the minute
            of the Leg log's next claimed, took or done of it (a Leg-log stamp floors to its minute, so an act in that
            minute came first: serial-score.py's done + 60 s rule); else `unrecorded`, with mover {kind
            (claimed | took | done), at, leg} of that pick-up; null while nothing picked it up by until. A named wait
            (status `open`: leg.py set-aside --waits-on, ADR 0090 d1) carries `waitsOn`, the tasks its Leg log line
            names, and a pick-up with no act before it reads `wait-landed`, with the same mover, never `unrecorded`:
            what it waited on landed, by design. A record act that came first still wins. Its row is placed by its own
            Leg log stamp, as any. explainedIn and cannotShow as a parallel unrecorded set-aside's.
  ask       a `halt cleared:` line, act haltCleared (serial-score.py's act: a halt is Lachy's to clear), its task the
            first one a later Leg took from the halted Leg (null when none), detail `Leg <K>'s halt cleared: <reason>`,
            and halted: the reason the halted Leg's `closed: halted: <reason>` line gives (null when none).
  restart   one per restart, never one per `restart:` line (serial-score.py's fold_restarts(), its header's Restarts
            rule the one copy): repair § 7 (e) writes step 2's `pending` line and then step 3's `started` or step
            4's `manual` line for one restart, read as one item; a `--replace` re-mark is a second restart. leg (the
            Leg it starts), how (pending | started | manual: its latest line's, at or before until), started, manual,
            session (the marking repair's), began (that Leg's `began` stamp on its last restart, else null), and at:
            its first line's stamp, which decides the window. how `pending` means step 2 ran with no step 3 or 4
            line after it: with began null, trace why the start never happened, not why the last Leg did not hand
            over; with began set the Leg did start, by a route that wrote no line.
  escape    each piece of serial-score.py's escapes block (`fixes:` only: a fix task that names a chain task, its
            Leg-filed smoke fixes among them), dated as the sweep dates a fixer, with at and inWindow, listed only when
            dated in the window. The sweep below never reaches a chain (its record has no `merged` lines), so a chain's
            Escapes are read only in a week span reads it, and each such reading names in cannotShow every one dated
            outside its window, or undated (`[[<slug>]]: <k> Escape(s) dated outside the window, every one: most are
            another week's friction, one dated in a week that did not read the chain is in none: <task> <at or "no
            date">, ...`): the line repeats each week the chain is read, and is the only place an Escape dated in a
            week span did not read the chain shows.
  A chain has no retry, descope or churn of its own, and no breach (its score has no Guardrails).
- breachCounts: true only for a read, non-partial rollout whose window.activeEnd falls in [since, until], so a
  Guardrail breach counts in the week its run ends. A partial rollout's breaches are reported, not counted.
- friction, each item {kind, rollout, task, at, ...}:
  ask       each human act in the window, read straight from the record for every task, landed or not (score.py's
            handsOff lists the landed tasks' acts only, so an act on a task still waiting at until, or on one that
            lands after it, would be lost): answer-recorded (answer), gate-signed standing false, not by Upkeep
            (signOff), handed-back via retry (retry; a Stops pass's hand-back is no ask, p72-1: human_act reads it
            none) and race-decided (raceDecided), each with score.py's human_act() detail; and each merge hold (mergeHold) and git-env hold (gitEnvHold, task null), at the hold-started that
            opens it (holds paired as score.py pairs them). Each carries askedAhead (the task note holds a `## Decisions
            (asked ahead` section or an `asked ahead at schedule` gate), needsYou (its `## Needs you`, at most 600
            characters) and grade: the Grade log's line in force for the task at the act (grades.py's Log.at:
            {grade, agentGrade, raised, gates, pass}), null with no task or no grade line before it. Each carries
            sweepMiss too (p51-3, ADR 0034's 2026-11-12 amendment): on a signOff, sweep_miss()'s kinds (credential,
            irreversible) of the gates Lachy signed that act's Melbourne day (its `## Approved gates` lines whose
            bare `(approved <date>)` is that date) that gated_inputs.sweep() hits in the note's brief() (its body less
            the sections the run or the schedule wrote: the gate, plan, log, answer and feedback sections, leg.py's
            `## Security check`, `## Decisions` and `## Decided for you`), so a gate the sweep could have seen was asked
            mid-run; a credential on a note holding a recorded test-credential, test-Login, metered-key or read-key
            (p72-3) Planner line is none (recorded, by design: it reached Lachy only because the standing approval turned it down). [] on every
            other act, with no note (a signOff whose task note is not found or not read also gets a cannotShow line, so
            its [] is never read as a word-list miss), or with no such kind. It reads the note as it stands at span, never as
            it was swept: a note edited since reads its edits. A gate he declined ahead and signed mid-run reads as a
            miss (no record of a decline exists); askedAhead beside it says so.
  set-aside a set-aside line in the window: stage, reasonClass, setAsideAt, taskNote (Work/Tasks, then Archive, or
            null) and movedBy, the first later event of auto-retry, handed-back (with its via), answer-recorded,
            gate-signed, race-decided, carried, take-out (p39-14: the engine took it out, a dependant included),
            auto-close (p60-1: the engine closed it, landed work replaces it whole), slot-taken, lane-taken or merged;
            `unrecorded` when a slot-taken,
            lane-taken or merged comes first with no act or retry before it (a Human fix, ADR 0035, a gate signed
            on the note with no gate-signed line, or a hand edit); null while the task is still set aside at until.
            mover and explainedIn are null unless movedBy is `unrecorded`. mover is {kind, at, start?} of the line
            that moved it on (start, run_record's enum, on a slot-taken only). explainedIn lists where its mover
            may be written, in order: `## Needs you` and `## Integration log` when the task note holds text there;
            for a set-aside whose stage is gate only (approve-gates signs a gate-pending task alone), its
            `## Approved gates` lines, each label at most once: `## Approved gates: standing approval` (a line
            ending gated_inputs.annotation()'s `(approved <date> under the standing approval: ...)`), `## Approved
            gates: sign-off` (approve-gates' bare `(approved <date>)`), then `## Approved gates` (any other line);
            and `rollout ## Notes` when a line of the rollout note's `## Notes` holds a wikilink to the task (read
            as the repair lines' links are, so an alias, heading or path matches; the note is read once per
            rollout, only when an unrecorded item exists). A null or unreadable note adds nothing. cannotShow
            names each such task.
  retry     an auto-retry line in the window; an Overtime run's carries `overtime` (its overtime_used after it, p39-14).
  takeout   a take-out line in the window (p39-14, ADR 0070 d5 and d7: listed, never alerted): {rollout, task, at, cause,
            stage, overtimeUsed, with, fingerprint}, a dependant's with its `with` and no stage or overtimeUsed (null).
  lead-error a lead-error line in the window (p55-3, ADR 0085 d8: listed, never alerted, as a take-out is): {rollout,
            task, at, site, n, over}, task null for a Lead error of no task (it counts under the rollout), over
            false unless the line reads `over: true` (the bound, where the stop took its site's old route).
  descope   a handed-back line with via descope in the window.
  repair    each line of the rollout note's `## Notes` matching `- <YYYY-MM-DD> repair: ...` whose date is in the
            window (date_in()): {date, tasks (every wikilink), text (at most 300), shape}. shape is the first match of
            RACE decided (race-decided), `possible PR-less merge` (escalated), `merged, never marked` (flipped),
            `git-env trip` (git-env), `raised to` (raise), `deferred:` (deferred), else other. A line whose text
            starts `ran on ` (repair § 6's What ran, p46-6, ADR 0079 decision 5) is no item: it records the model
            the run ran on, metadata and no friction, so it never makes a rollout repairs-only. An undated
            `- repair:` line is flagged (on a read rollout only). auto-retry and descope lines are other items, and
            nothing outside `## Notes` is read. A line is date-only, so it is read by its date from the note of every
            record, read this week or not: a rollout with no line in the window that holds one is read light (below).
  escape    the sweep's evidence (below) against this rollout's landed tasks, with at and inWindow, listed only when
            dated in the window. The sweep reads every record every week, so an Escape is listed by the reading whose
            window holds its date, with one exception: the sweep reaches a task only once it has landed (its latest
            `merged` line at or before until), so a piece dated before the window of the reading that holds its task's
            landing, or undated, is in no week's friction. That reading names those alone in cannotShow, once
            (`[[<slug>]]: <k> Escape(s) on a task landed in the window, dated before it or undated: in no week's
            friction: <task> <at or "no date">, ...`). Of the rest dated outside the window, one on a task landed before
            since was an earlier reading's (its friction, or the cannotShow of the week the task landed), and one dated
            after until is a later reading's friction, so neither is named.
  churn     a review-verdict line in the window with regression > 0.
- The Escapes sweep (ADR 0037 d4). Every record's `merged` lines, of any age, are folded per rollout by score.py's
  landed_from(), and each rollout maps to its repo through its note's Project root (the newest existing root per repo
  is used; a repo whose roots fall in two or more families is flagged: a family is a root's in-place twin,
  `self-rollout-check.sh --in-place`, else the root, so a default clone and a second project's clone of the same
  checkout, ADR 0064, are one family and raise no flag). A task landed in two records is credited to the later, flagged. Per repo,
  one escapes.py score() over the union reads the evidence (fixes:, reverts, review findings). Each piece gets an at:
  a fixer note's captured: (else its mtime, flagged "undated fixer"), a revert's committer date, a review doc's
  newest add or modify commit (else its mtime). A record with no resolvable note or root, and a repo with no origin,
  are named in cannotShow.
- laneTime (p29-13), on a read parallel rollout (null on a serial chain and a light read): the Integration lane's time
  in the window, read from the `## Integration log` of each task the record names whose note links this rollout
  (`rollout:`, so a carried task is read once, by the rollout it now belongs to), every line whose startedAt falls in
  [since, until] (a `-` startedAt places none). A line's lane minutes are its active figure (`active=`, the wall less
  the stalls the Run record logged inside it), else its wall (`duration=`: a line from before p29-13, or one with
  `active=-`, which may hold a stall), through reconcile-rollout.py's log_minutes(), the writer's own parse. {integrations, minutes (the lane time,
  the sum), wallMinutes, stalledMinutes (wall - active where a line has both: stall, never lane work), wallOnly (lines
  read by their wall alone), unmeasured (neither), lines[{task, startedAt, outcome, path, wall, active, lane}] in
  startedAt order}.
- The light reads. A record not read this week is read for its in-window evidence alone, never scored, never a breach
  or a knob: escapes-only when the sweep traced an in-window Escape to it, else repairs-only when its rollout note
  holds an in-window repair line; either carries both kinds it holds. A repair line on a rollout with no Run record is
  not read, and cannotShow says so.
- grades: the Grade log joined to outcomes (p25-4, ADR 0041; skills/reflect/scripts/grades.py, loaded by path, whose
  docstring holds every rule: each grade line's episode, which runs to the task's next grade line or its close; whether
  it was dispatched; its acts; its outcome; each grade's hands-off rate over [since, until] (`window`) and over every
  closed episode (`all`); Slot hours per size; and the size re-read, `sizes`: each size's readings of its Slot hours
  against SIZE_MINUTES over this window and the closed Reflections' windows inside 56 days, read from the
  reflections.jsonl span already holds, p61-4). It reads grades.jsonl once (its flags prefixed `grades: `, its gaps
  in cannotShow), every record span lists and each graded task's note, and never stops the span: no grades.jsonl is an
  empty block and the flag `grades: no grade log`, and a fault in the join an empty block whose sizes read nothing
  (bySize {}).
- knobs: revert[] (each non-voided, un-reverted auto tunings line that is no revert, paired with a read non-partial
  rollout of its repo, any repo's for a line that moved a machine-wide key (p61-2), that passes tune.py's revert_check),
  land[] (the proposals of a repo's newest non-partial read rollout that pass tune.py's auto_check, over the same
  reflections.jsonl read, the ledger's record line appended (so a load-topped ledger holds a ceiling raise here as
  tune.py --auto will), and the same agreement as tune.py, and whose key no revert[] item names, any repo's for a
  machine-wide key; p57-5: a machine-wide key, capacity_max, is in it once, for the first repo in land order, a later
  repo's held `<key> is machine-wide: [[<rollout>]] (<repo>) lands it this Reflection`) and held[] (the rest, each with
  its reason). The repo's newest rollout lands alone even when two projects' rollouts share the repo (ADR 0064), on
  purpose: rollouts.toml's knobs are one table per origin, shared by both projects, so landing from two rollouts'
  proposals in one Reflection could move one key both ways; knob_lines records every proposer, and tune.py's auto_check
  counts the older rollout's proposal toward agreement at the next.
- ledger (p29-11, ADR 0051): skills/reflect/scripts/ledger.py's block (its docstring holds the model: the classes, the
  precedence, the waits on Lachy, the baseline, the Watch and the Monthly audit's month rule) over every record, each read
  whole (its ledger lines merged back; a record --fold folded read again, so its journals are the fold's), live while its
  rollout note is not archived and its status none of ledger.py's CLOSED, and left out (flagged) while that note, archived
  or not, reads `shape: serial` (a chain's Legs record no Slots or stops): row (the `time-lost` record line `ledger`
  writes), ranking, questions (p69-2: each question a rollout stood on, its hours inside the window), previous, delta,
  weeks, streak, watch (the preview), baseline, holds (knobs' held items the load hold held), flags, and audit {due,
  month, since, until, recorded, sessions, intervalsFile}: recorded is the record's hours
  over the audit window, sessions the lead sessions its lead-entry lines name ({session, rollouts, first, last}), and
  intervalsFile <dir of F>/ledger-intervals.json, every priced interval in the audit window and the audit's leads (the
  unexplained, lead-absent and pause stretches); the three are null unless the audit is due.
- attention (p30-7, ADR 0056): skills/reflect/scripts/attention.py's block (its docstring holds every rule: the
  transcripts read, the Question ledger's outcomes and counter, the Review trails' keys, the waits to start, rollout_end()
  and both circling rules, the reading Sessions they leave out among them): questions {items, counts}, trails {items,
  counts}, waits, circling {W1, W2, readings}, watches {W1, W2: {id, rule, shape, fresh, held}}, trend, flags and
  cannotShow, over every record read whole (the ledger's read), the vault through Vault.find and its index (Archive
  included), the session transcripts and reviews.jsonl with read-only git. Its flags (prefixed `attention: `) and
  cannotShow join span's; it writes nothing to stderr, and any fault is the flag `attention: read failed (...)` and a
  null block, never a stop. The Owner of each question is the reading's label, never span's.
- nights (p28-7; execute away.md § The night record): score.py's night_record (its header's "The nights" is the one
  copy of the rules) over every record read (records(), which keeps the night kinds) and the window: per night, keyed
  by (host, morning), the starts the last starts held and the tasks that ran past the Morning, each ran-past split
  fallback / underestimate / unchecked, the totals, and its `suggest` (a longer LAST_START_FALLBACK, a higher Trickle:
  Lachy's to act on by hand, never a knob, never landed). Its flags, each prefixed `nights: `, join span's.
- freshReview (ADR 0058 d5): one entry per landing. reviews.jsonl's review-round lines up to until, read through
  score.py's read_review_rounds, the one copy of run_record's reader rule (the latest line per (repo, doc), else per
  (repo, head, digest), so a doc's consumed line supersedes its pending one; its branch and reviewedAt come from the
  doc's newest line that carries each when the latest lacks it, so a consumed line with no branch keeps its landing).
  A round counts in the window it was reviewed in, and in no other: its round time (below) in [since, until]. The
  window's rounds are grouped by (repo identity, branch): an absolute path's origin (owner/name, through quiet_origin),
  else the line's owner/name, lowercased, else the raw path (a path with no readable origin), so a loop continued in
  a worktree is one entry; that identity is the entry's repo. A line with no branch (one from before ADR 0058, say)
  is no landing, and goes to its repo's group with branch null. Each group is an entry: rounds (its rounds),
  codeRounds (those whose mode is code or absent), gradedRounds (the code rounds that carry both blocking and
  findings, the ones blockingRate reads), checkedRounds (the code rounds whose line carries unconfirmed and whose round
  time is at or after CHECKER_LIVE, 2026-11-02T08:19:18Z, when ~/.agents took the checker: the rounds fresh-review's
  checker judged, fresh-review ADR 0001, the ones confirmRate reads; an older round swept late carries `unconfirmed: 0`
  with no checker behind it, and a round whose checker was lost twice files its findings `Unchecked:`, a label
  review-round.py does not count, so its line carries no unconfirmed), findings and blocking (one value
  per code round, in round order, null where the line carries none), filed, recurring, reversal, rejected,
  unconfirmed and regression (sums over the lines that carry each, null when none does: unknown, never 0; a line
  written before the checker carries no unconfirmed), open (the last code round's, or null), lines and files (the
  last round's, in round order, that carries each), first and last (the group's earliest and latest round time),
  blockingRate (Σblocking / Σfindings over the graded rounds, to 2 places; null when there is none or Σfindings is 0),
  candidates (Σblocking + Σunconfirmed over the checked rounds alone: the checker's candidates; null with no checked
  round) and confirmRate (Σblocking / candidates: the share of the checker's candidates it reproduced, to 2 places;
  null with no checked round or no candidate). A line's verdict is never
  read: fresh-review ADR 0001 retired the ledger's stop rule, and a line written since carries none. Sorted by
  last. A landing reviewed across two windows shows its rounds in each; within a window, a branch name reused across
  landings, or a chain on the default branch, reads as one entry, never a span that grows with the record (keeping a
  group whole once any line fell in the window folded every round ever recorded on `master` into one entry, every
  week). The entry holds every review round on the branch in the window, dev-time chains included, so codeRounds is
  review cost, never the landing's budget count. A round's time, which windows it, orders the group and gives first
  and last, is its reviewedAt (a UTC Z stamp: when the round was reviewed), else its doc's earliest line's ts (its
  arrival emit): land.sh records a landing's unrecorded docs at its end (--queue and --hold, whatever their result),
  so a line's own ts can be days after its round. A round first recorded in this window but reviewed before it counts
  in no window, and cannotShow names how many (`/fresh-review: <k> round(s) first recorded in this window but reviewed
  before it: counted in no window`). Reported, never traced: cannotShow says so when any landing (an entry whose
  branch is not null) is listed.
- freshReviewLevels (fresh-review ADR 0001: the precision per level its reviews.jsonl recording is kept for): one
  entry per (mode, effort) over the window's review rounds that carry the disposition counts (`filed` present: the
  doc's `## Disposition` used a recognised label), every branch and the branchless rounds included, windowed exactly
  as freshReview's (the same read_review_rounds, each round at its reviewedAt, else its doc's earliest line's ts). mode
  is the line's, a line with none read as code (freshReview's rule); effort is the line's, null when it has none. Each
  entry: mode, effort, rounds, findings, blocking, unconfirmed, filed, recurring, reversal, rejected (sums over the
  group's rounds, a count a line lacks read as 0, but unconfirmed null when no line of the group carries it: rounds
  from before the checker) and precision ((Σfindings - Σrejected) / Σfindings over the group's rounds that carry
  findings alone, to 2 places: the share of the findings the code did not disprove, so a line with disposition counts
  and no findings adds neither; null when that Σfindings is 0). Sorted by mode, then effort, a null effort last.
  Reported, never traced.
- freshReviewArms (p46-9, workspaces ADR 0014 d3: fresh-review's Opus and Fable comparison, read in this one reading):
  skills/reflect/scripts/arms.py's review block (ARMS.review_reading(); its docstring holds every rule: the arm of a
  round, the per-arm counts, the verdict, the Guardrail, the agreement and the hold order) over the same in-window
  rounds freshReview reads (read_review_rounds: each round at its reviewedAt, else its doc's earliest line's ts, never
  grouped by landing) and earlier, the `review-arms` lines of closed Reflections, never this one's. A missing
  reviews.jsonl is the empty block; an unreadable one is null, under freshReview's flag. Its cannotShow joins span's
  only when the block holds a row (ARMS.review_holds_row); a fault is the flag `freshReviewArms: read failed (...)` and
  a null block, never a stop. It moves nothing: fresh-review draws no Fable share yet (fresh-review p2-2).
- noteOverlaps (ADR 0067 d6): the week's Note overlaps, from the `note-overlap` lines of run_record's reserved
  overlaps.jsonl (hooks/vault-note-overlap.py its one writer) whose ts falls in [since, until]: warnings (the lines),
  overlaps (one per (note, run pair): note, runs (the editing run and the holder, each {rollout, task}, sorted),
  warnings, first and last, sorted by first then note), notes and rollouts (distinct, sorted), none (true exactly when
  warnings is 0) and previous: {since, until, warnings} over the last `reflection` line's window, or null with none,
  so the reading can name ADR 0067 d6's "overlaps in two weeks running" (two readings running at a fortnightly
  cadence). No overlaps.jsonl reads as 0 and none true. An unreadable one is the flag `noteOverlaps: overlaps.jsonl
  cannot be read (...)` and a null block, read as unread, never as none; a torn line is a flag and is skipped.
  Reported, never traced: an overlap never changes `quiet`, a score or a knob, and the file is RESERVED, so no
  rollout's entry reads it. cannotShow always names what the hook cannot see: a script's or shell write, or a Codex
  Leg's; and two tasks of one rollout in one note (another run is another rollout), or an edit by a session that is no
  run's task.
- masterRuns (p54-7, ADR 0084 Decided for you 3 and 11): master's `full suite` runs as reconcile-rollout.py
  master-runs decided them, read from run_record's reserved master-runs.jsonl as noteOverlaps reads overlaps.jsonl:
  its master-run lines deduped on run_record's master_key (the first line kept), each held by its `at` (the decided
  attempt's completion, or an unproven line's read time) in [since, until], never by its ts, so a line written in this
  window about an older run adds nothing. Per repo (sorted): redRuns (the distinct runs with a red or unconfirmed line:
  how often master went red), breaks (red lines with newSuites), filed (red lines with a followup), healed,
  publisherReds (redKind publisher), unconfirmed, rerunPasses, blips (publisherOnly rerun-passes), greens,
  trailMinutes {median, max} over the green lines (null with none: how long the Green tip trailed), trailFloors (green
  lines with trailFloor), unproven, first and last (their `at`). A green line's trailMinutes was computed at its write
  and reaches back to its streak's first push, before since by design (CLAUDE.md's review rule names it). No file is
  repos []; an unreadable one is the flag `masterRuns: master-runs.jsonl cannot be read (...)` and a null block, read
  as unread, never as none; a torn line is a flag and is skipped. Reported, never traced (SKILL.md): it reads no
  rollout's record, and no rollout's score or ledger reads the file.
- slowTier (p54-18, ADR 0084 Decided for you 2): the Slow tier's return, read from master-runs.jsonl as masterRuns reads
  it (the master-run lines deduped on master_key, the first line kept; a torn line is masterRuns' flag alone), and wider
  than the week by design (CLAUDE.md's review rule names it): its rows are the breaks (a `red` line with a non-empty
  newSuites and a non-null since, the writer's own definition), each held by its `at` in [until - SLOW_RETURN_DAYS (28)
  days, until], never by its ts, and only the window's breaks are grouped. A candidate is a newSuites name shaped like a
  SLOW entry (SLOW_CANDIDATE_RE: no whitespace, ending .test.sh or .test.mjs), so a pseudo-suite (`publish the Green
  tip`, a cut job, a step) costs no read. With no candidate it runs no git and no selector, and the block is empty. Else
  the checkout (--checkout, default the engine's own tree, dirname of the skills directory: a snapshot is a linked
  worktree of the Primary, so it shares the fetched objects and carries the selector) must be a work tree's toplevel
  (`git rev-parse --show-toplevel HEAD`, realpaths compared, as engine-snapshot's git_primary asks) with a GitHub origin
  (rollout-settings.py's _origin_slug); its HEAD is selectorAt, and a break of another repo (lowercased) is dropped. Per
  break, in `at` order: (a) its diff, `git diff -z --no-renames --name-only <since> <sha> --` (a since or sha that is no
  hex commit is not read); a failure is unread (+1, `slowTier: run <id>'s commits are not in <checkout> (fetch it): its
  break unread`, no rows); (b) the map at its head, `git show <sha>:tests/fast-tier.map`, cached per sha, its SLOW
  entries the words after a `SLOW` head before any `#` (fast-tier.py's parse_map reading; no map means nothing was SLOW
  then); (c) per candidate suite S: slowThen (S SLOW at the head), edited (S in the diff) and selected, null unless
  slowThen and not edited, else read from ONE run of the checkout's own selector per (since, sha), `<checkout>/
  tests/lib/fast-tier.py select --paths <the diff>` (an empty diff passed as is, which reads FULL): a FULL first line
  selects every suite, a FAST list selects its entries, and a non-zero exit, a timeout or any other first line is unread
  (+1, `slowTier: run <id>'s selection cannot be read (<why>): its break unread`, no rows), never "not selected". So S
  counts exactly when it was SLOW then, no merge since the last green edited it (fast-tier.py slow's KEPT never ran it
  on a PR check), and the streak's merges selected it, the "left out" of tests/run.sh's fast_select: chosen, then
  dropped by THREAD_SKIP_SLOW's filter. A break whose merges never reached S is a reach escape (ADR 0073 d1's accepted
  risk), which returning S would not have caught, so it is not counted. select is per path, so the union of the streak's
  diffs selects S exactly when some merge's own did, given one map. The selection is read with the checkout's selector
  and map as they are now, never as they stood at the break (selectorAt; cannotShow names the limit: a reach gained
  since counts a break its check never selected, one lost since drops one it did, and a path deleted since reads FULL);
  so is slowNow, S's place on a SLOW line of the checkout's working tests/fast-tier.map. reds is the distinct `since`
  values among a suite's counting rows, windowed first: a streak, never a run, so p54-7's refile of a still-red suite
  (the same since) is the same break, and one bad streak never meets "twice". A cut newSuites list (newSuitesTotal) is
  flagged (`slowTier: run <id>'s newSuites were cut (<k> of <T>): read from the line alone`) and the rest still counts.
  {since, until, repo, checkout, selectorAt, breaks[{suite, at, runId, attempt, sha, since, prs, prsTotal, followup,
  rollout (the line's provenance), slowThen, edited, selected, selection (FULL | FAST | null), counts}], suites[{suite,
  reds, slowNow, returns (reds >= SLOW_RETURN_REDS (2) and slowNow)}] (one per suite with a slowThen row), returns[]
  (the returning suites, sorted), unread}. An unreadable master-runs.jsonl (`slowTier: master-runs.jsonl cannot be read
  (...): no break read`) or checkout (`slowTier: no checkout to read (<why>)`) is a null block, read as unread, never as
  quiet. cannotShow names the union rule (a streak in which one PR edited S and another, whose check left it out, broke
  it is not counted) whenever breaks holds a row, and the selector's limit whenever a selection was read. Reported,
  never traced; slow-return files from it, and the reading never edits the map. With --checkout on another repo, span
  runs that repo's own tests/lib/fast-tier.py, only for its SLOW-then, unedited candidate breaks.
- smokeEscapes (p64-8, ADR 0088 d6): the Mac reach's escapes, each a required PR check red on a sha whose Mac verify
  was green with reach mac or direct. Its rows are the check-red lines of every record (lead-integrate.py check-red,
  on merge-task's genuine-red path), each held by its ts in [since, until] and deduped by sha (the first line kept: a
  sha red twice is one escape). Read wider, as attributes (CLAUDE.md's review rule names it): each is joined to a green
  suite-ended line of any record at any time whose sha is the red's and whose selection's reach is mac or direct (the
  newest such line), never one whose paired suite-started (the same suite id in the same record) says dirty true; with
  none the red is unmatched (+1, no row: a verify stamped before the Mac reach, a red or wide Mac verify, a dirty
  tree). A red of another repo than the checkout's (slowTier's checkout, its origin through rollout-settings.py's
  _origin_slug) is dropped. With no red in the window it reads no checkout and the block is empty; with a matched one
  it runs the checkout's own `tests/lib/fast-tier.py hubs` once (the map as it is now, an attribute) and attributes
  each failing name T to each hub h the verify's selection.hubs names whose HUB set holds T and whose SMOKE set does
  not; a T no such hub holds is unattributed (+1 per escape and T), so a direct-tier escape on a hub reached only
  through a carrier is never pinned on a SMOKE list. A T on the map's `**` ALSO line (a walker, which the Mac reach
  runs only on a diff that adds or deletes a file, ADR 0088 d3) also counts in walkers (+1 per escape and T, whatever
  its attribution): a walker is no hub and widens no SMOKE list, so walkers is what d3 costs. {since, until, repo,
  checkout, escapes[{sha, at, pr, rollout, task, reach, failing, attributed{hub: [T]}}], byReach{mac, direct},
  hubs[{hub, escapes (its distinct shas), tests, widen (escapes >= SMOKE_WIDEN_ESCAPES (2))}], widen[] (the widening
  hubs, sorted), unattributed, walkers, unmatched}. A checkout whose origin cannot be read (`smokeEscapes: no checkout
  to read (<why>)`) or whose hubs cannot be (`smokeEscapes: the checkout's hubs cannot be read (<why>)`) is a null
  block, read as unread, never as quiet. cannotShow names, whenever escapes holds a row, what attribution cannot see
  (SMOKE_CANNOT: whether a walker ran, the direct tier's cut, a carrier two deep, a red on ubuntu alone, today's map),
  and each hub a selection names that today's map holds no HUB line for. Reported, never traced; smoke-widen files
  from it, and the reading never edits the map.
- suite (ADR 0073 d5): the Suite budget and CI headroom, each on the week's median, over the window's rows alone (a row
  by its ts in [since, until], and only those: CLAUDE.md's review rule). local: each suite-ended line of every record
  (the ledger's kept lines) whose outcome has a verdict (green, red or timeout: a timeout's seconds are its deadline, a
  floor) and whose `by` places it, grouped by (repo, tier): the repo its record's rollout note's Project root's origin
  (owner/name, lowercased; null with none), the tier `integration` for task, integration and race (a rollout's verifier,
  the Fast tier at every Checkpoint and at Integration, ADR 0073 d1) and `full` for completion (the completion verifier).
  Each group: repo, tier, runs, medianSeconds, budgetSeconds (estate ADR 0011 d2: 300 for integration, 1200 for full;
  no project sets its own yet), breach (the median past the budget), first, last (its rows' stamps) and rollouts. ci:
  each ci-headroom line of every record, grouped by (repo, job): runs, timed (the rows with seconds), medianSeconds (over
  the timed rows; null with none), timeoutMinutes and limitSource (the group's latest row's), share (the median over the
  limit, 2 places; null when either is unknown), breach (the median past CI_SHARE, 80 %, of the limit; never with no
  limit), cancelled (the rows GitHub cancelled: at the limit, a CI timeout, whose set-aside is merge-task's reasonClass
  ci-timeout, ADR 0073 d4, read with the set-aside friction), first, last, rollouts and retired (CI_RETIRED's date
  when the (repo, job) left the required checks on a Melbourne date before until's, else null: a retired group's
  breach is always false; CI_RETIRED is read as of until, an attribute, and the group's rows are windowed as above).
  retired: one item {repo, job, date, line} per CI_RETIRED entry whose date passes date_in() (since's Melbourne date up
  to, not including, until's), so each retirement is said once, in the reading whose window holds its date.
  breaches: one line per breaching group, `<repo>: ...`. audit: {repo (THREAD_SKILL_REPO, the one repo whose breach
  files Thread Skill's suite audit; another's is reported alone), key (watch_id(SUITE_RULE, SUITE_SHAPE): the audit's
  bug_key), due (a breach on that repo), open ({slug, status} of the open task carrying that key, else null)}. Reported
  for the reading; suite-audit files from it.
- arms (p46-4, ADR 0079 d9): skills/reflect/scripts/arms.py's block (ARMS.reading(); its docstring holds every rule: the
  row units, the attributes read wider, the verdict, the proposal, the hold order, the Guardrails read, the plans and the
  Fable calls by kind), after the sweep and the escapes-only entries, over whole() (every record read whole, its fold's
  role-call lines included) and what span passes it: arm_stamp(task) (memoised: the note through Vault.find, its
  `arms:` through reconcile-rollout.py's _parse_arms, a stamp that does not parse flagged and read as none; a rollout
  note's `arms: lead=` stamp is read by nothing since p134-1), hands_off ({rollout: {task: acts}} from each read
  rollout's score.json handsOff.tasks, keyed by escapes.py's _canon), escapes (every entry's escape friction items, read
  and escapes-only), breaches (the (rollout, Guardrail) pairs close counts), ceiling (each role's resolved Fable
  ceiling, p46-10: rollout-settings.py's fable_ceilings() over one resolve(repo=None, path=--config) and ladder.py's
  load(), rollouts.toml's fable_ceiling_<role> over the ladder's [share] seed, through ladder.py's live_shares(), the
  roles that takes out being its switched_off, p81-1; or None with a refused ladder's or rollouts.toml's reason, its
  ceiling_error), bounds (score.py's guardrail_bounds of that same resolve, else the
  built-ins, flagged), earlier (the `arms` lines of closed Reflections, never this one's), canon (escapes.py's _canon)
  and built_in (ladder.py's BUILT_IN names). Its flags and cannotShow join span's only when the block holds a row
  (ARMS.holds_row); a fault is the flag `arms: read failed (...)` and a null block, never a stop.
- ceilings (p46-10, ADR 0079 d6 and d9): what step 14's tune.py ceiling verbs will do, read through tune.py's own pure
  checks over tune.py's load_ceilings() (tunings.jsonl's `ceiling` lines, read whole, as attributes), the arms block,
  the closed Reflections' ids and the ceiling now (the arms reading's, so a role the Fable switch reads off has none and
  neither lands nor reverts, p81-1): now {role: percent or null}, revert[] ({tuning,
  role, from, to, breached}: each role of a standing auto `ceiling` line that ceiling_revert_check passes, from the value
  now back to the landing's from, breached the role's revertGuard lines; a multi-role line once per role), land[]
  ({role, from, to, kid, signal, agreement}: each ready arms role ceiling_auto_check passes) and held[] ({role, reason}:
  each ready role it holds, or one a revert of this Reflection moves, "a revert of <role> comes first this Reflection").
  It holds no rows and sums nothing.
span.json: {reflection, since, until, previous, rollouts[{rollout, mode (read | escapes-only | repairs-only), shape
(parallel | serial), note, root, repo, status, closeLine, score, window, partial, headline{handsOffRate, quality,
reviewChurn, throughput}, breached, breachCounts, binding, proposals (each with its knob_key), flags, friction[],
laneTime, and chain on a read serial one}], freshReview[{repo, branch, rounds, codeRounds, gradedRounds,
checkedRounds, candidates, findings[], blocking[], filed, recurring, reversal, rejected, unconfirmed, open,
regression, lines, files, first, last, blockingRate, confirmRate}] (each /fresh-review landing with a round reviewed in the window,
reported only: reviews.jsonl names no rollout), freshReviewLevels[{mode, effort, rounds, findings, blocking,
unconfirmed, filed, recurring, reversal, rejected, precision}] (the window's precision per level), freshReviewArms
(arms.py's review block, above, or null), watches[]
(every open Watch:
rule, shape, rollouts, count, unit, sightings, ledgerClass, circling, recurring, stale, new, declinedBefore, lastSeen),
knobs{revert, land, held}, bugsOpen[], decisionTask, grades (grades.py's block: log, window, all, pending, episodes,
sizes),
ledger (above), attention (above), nights{nights[], totals, flags, suggest} (above), noteOverlaps{warnings,
overlaps[{note, runs[{rollout, task}], warnings, first, last}], notes[], rollouts[], none, previous{since, until,
warnings} | null} | null, masterRuns{repos[{repo, redRuns, breaks, filed, healed, publisherReds, unconfirmed,
rerunPasses, blips, greens, trailMinutes{median, max} | null, trailFloors, unproven, first, last}]} | null (above),
slowTier{since, until, repo, checkout, selectorAt, breaks[], suites[], returns[], unread} | null (above),
smokeEscapes{since, until, repo, checkout, escapes[], byReach{mac, direct}, hubs[], widen[], unattributed, walkers,
unmatched} | null (above),
suite{budget, local[], ci[], breaches[], retired[], audit} (above), gateMisses{count, items[{rollout, task, at,
kinds}]} (gate_misses(): one item per in-window ask friction item whose sweepMiss is non-empty, the count the
Reflection reads; p51-3), arms (arms.py's block, above, or null), ceilings{now, land[], revert[], held[]} (above),
cannotShow[], flags[]}. stderr gets one summary
line.

The window check. A reading holds only its window's rows, and nothing downstream reads most of span.json's reported
blocks, so span checks its own before it writes --out (window_flags(), pure): one flag per block holding k > 0 rows
outside its window, `window: <block> holds <k> row(s) outside [<lo>, <hi>], the first at <stamp or null>: a reader read
past its window`. A row's stamp is tested as in_window() tests evidence: a date-only one by date_in(), an instant parsed
(so two forms of one instant agree), and a stamp that is no string, or does not parse, is outside. The blocks, in order:
for each rollouts[] entry, `rollouts[<slug>].friction` (each item's at in [since, until], and an escape item needs
inWindow true too), `rollouts[<slug>].laneTime` (each line's startedAt in [since, until]) and, when the rollout's
score.json carries a window whose since and until parse, its score held to that window, never to span's since (a rollout
is scored whole): `rollouts[<slug>].score.handsOff` (each act's at in [window.since, window.until]; on a serial chain
[window.since, window.until + 60 s), serial-score.py's since <= act < done + 60 s, printed `[<since>, <until> + 60 s)`)
and, on a serial chain, `rollouts[<slug>].score.merges` (each merge's at in [window.since, window.until]: a parallel
score's merges.tasks carries task names alone), or on a parallel one `rollouts[<slug>].score.weights.tasks` (p53-5:
each task's at, its latest in-window peak's ts, in [window.since, window.until]); then `freshReview` (an entry is one row: its first and last both in
[since, until], the one outside printed), `freshReviewArms.rounds` (each round's at), `grades.episodes` (inWindow
true, and its end.at, else end.date, in [since, until]), `attention.questions` (each item's at: attention.py's Question ledger windows by the call's stamp),
`nights.nights` (each morning), `noteOverlaps.overlaps` (an overlap is one row, as a freshReview entry is: its
first and last both in [since, until], the one outside printed), `masterRuns.repos` (a repo's group is one row, the
same way, its first and last the lines' `at`), `slowTier.breaks` (each row's at in [until - 28 days, until], its
declared wider window, printed with that lower bound), `smokeEscapes.escapes` (each row's at in [since, until]),
`suite.local` and `suite.ci` (a group is one row, the same way),
`suite.retired` (each item's date by date_in()), `gateMisses.items` (each item's at), `ledger.questions` (p69-2: a
question is one row, its priced part's from and to both in [since, until]; its asked is an attribute that may fall
before since, and its answered is read only up to until, null when the answer came later, ledger.py's docstring), and
the arms' rows, each by its
own unit (arms.py's docstring): `arms.tasks` (landedAt), `arms.calls` (startTime), `arms.reviews`, `arms.planTasks`
and `arms.rejections` (at), and `arms.escapes` (at, with inWindow true, as a friction escape is). span calls score.py
with no --since, so a score's
window.since is the run start, and score.py's act rule (run start <= act <= merge) keeps every act inside it; were span
ever to pass --since, an act from the run start would precede it by score.py's own rule, and this check would have to
read the run start instead. Not checked, each for its reason: a score's budget (p53-5: sums and a count, its window pinned by reflect-score's
tests) and its weights' measured and kinds (sums over the tasks checked above), reviewChurn, freshReviewLevels and the ledger's weekly
row (ledger.py's rows(): its hours, byCause, contributing rollouts' hours and events) report sums with no rows, so tests
alone pin their windows (reflect-score's (l) and (e2), reflect-weekly's freshReviewLevels test, and reflect-ledger's L1
for the ledger, whose header clips every interval to [since, until]); a score's escapes block reads its evidence up to
now by design (score.py's header); grades' window and all are sums, and its sizes are counts and medians over each
reading's own window (grades.py's docstring declares the wider unit; reflect-grades' tests pin it); noteOverlaps'
warnings, notes and rollouts are its
overlaps' sum and sets, and its previous reads the last Reflection's window by design; masterRuns' counts are sums over
its held lines, and a green's trailMinutes reaches back to its streak's first push by design; slowTier's suites and
returns are sums over its breaks, checked above; smokeEscapes' byReach, hubs, widen, unattributed and walkers are sums
over its escapes, checked above, and unmatched counts reds held the same way; attention's trails, waits and
circling and the ledger's Monthly audit declare wider units in their own docstrings, and so does each arms attribute
(a landed task's Hands-off and tokens, a task's arm and exclusion, the plans' sides and toDate: arms.py's
docstring), whose per-arm sums and plans are sums over the rows checked above (each role's revertGuard reads its
arms' whole-life tokens, an attribute); freshReviewArms' per-arm counts are sums over its rounds, checked above; knobs, ceilings (p46-10), watches, bugsOpen and decisionTask are state at until;
cannotShow and flags are no rows. A `window: ` flag is a Thread Skill bug, never
friction (SKILL.md step 10).

watch. One `watch` line per (Reflection, Watch), naming every rollout where the reading saw it. id is run_record's
watch_id(rule, shape); the line stores the stripped rule and shape. A rollout must be one the span read (its
rollouts[]) or one an in-window grade episode lists (grades.episodes[].rollouts, grade_rollouts(): a grade miss's
rollout, read this week or not, as a serial chain dispatched by link or a regraded task's earlier run); any other is
exit 2. A grade trace whose episodes list no rollout is reported, never a Watch (SKILL.md § 11). A repeat call
for an id this Reflection already holds compares its rollouts with that Reflection's latest line for the id: the same
set prints `exists <id>` and writes nothing (whatever --count); a strict superset writes ONE extending line naming the
union and prints `extended <id>: +<new>`; any other set is exit 2, naming both sets and their union to re-run with. The
Time-lost ledger's rule (ledger.py's WATCH_RULE) is exit 2: that Watch is `ledger`'s alone; so is either circling rule
(attention.py's CIRCLING_RULE_TEXTS): those Watches are `attention`'s alone.

The Watch reader (watches()), per id in file order: a `watch` line opens a cycle or extends the open one; any
`watch-raised` closes it, whatever its via; a later sighting opens a new cycle whose rollouts start empty. Within a
cycle each Reflection counts by its latest line for the id; the cycle's rollouts are the union and its count the
sum. A Watch's unit is `rollouts` and its sightings the open cycle's distinct rollouts, except the Time-lost ledger's (its
lines carry ledgerClass) and the circling detector's (its lines carry circling): unit `readings`, sightings the
Reflections with a line in the open cycle. Recurring: two or more
sightings, and a line from this Reflection. Stale: no line for STALE_DAYS (28) before until. New: no `watch` line for the
id before this Reflection's first. declinedBefore: the id's last closed cycle ended via declined. Torn lines are skipped.

raised. --watch <id> --reflection <id> writes `watch-raised` {id, reflection, via}: plain is via recurring (Lachy's
yes to a rule item), --confirmed via confirmed (his yes to a Watch to confirm), --declined via declined (his no). Any
of them closes the Watch's cycle, so a declined pattern returns only when two later rollouts (a ledger Watch: two later
readings) show it afresh. Exit 2: an id with no open Watch (unknown, or closed by another line: `Watch <id> was closed by
Reflection <rid> (<via>)`), or a plain raise of a Watch with one sighting (one rollout, or one reading). A repeat whose
cycle that same reflection and via closed prints `exists <id>`.

bug. The key is watch_id(rule, shape); the rollouts must be ones the span read (a grade episode's alone is refused: a
grade miss is a Watch or a rule, never a bug); --slug is one to five kebab words, none
starting reflect or call. Dedupe first: an open task directly under Work/Tasks (status not Landed; a note with no
frontmatter is skipped and flagged) carrying `bug_key: <key>`. If its `## Notes` holds `Found by Reflection <this
id>` the line records filed: true (a re-run after a failed line write); otherwise it prints `exists <slug>` and the
line records filed: false. Only when dedupe finds nothing: a taken `thread-skill-bug-<words>` is exit 2, `path exists:
thread-skill-bug-<words> (<status>); choose other slug words`, nothing written (as descope refuses a taken
follow-up name); else it creates the task by exclusive create in task-writer § 4's shape (tags [task, ai], never
`decisions`, so it stays schedulable; status open; priority normal; projects Thread Skill and AI; contexts [];
captured; launch cc-thread; bug_key; fixes: when --fixes names landed work; no scheduled:) with `## Notes`, `## Launch`
and `## Resume prompt`. The file goes first, then one `proposal` line per (Reflection, key): altitude bug, vaultTask,
filed, and auto: true only when filed. A repeat call prints the first outcome.

suite-audit (ADR 0073 d5). Once, at SKILL step 13, after the bugs. With no group of span's suite block breaching on
THREAD_SKILL_REPO it prints `no suite budget breach on <repo>: no audit task` and writes nothing. Else it files the suite
audit through bug's path (its dedupe, its proposal line and its task shape) with the fixed SUITE_RULE and SUITE_SHAPE, so
its bug_key is suite.audit.key and one is open at a time: an open task with that key is cited (`cites <slug>`, the line
filed: false), never filed twice; a new one is thread-skill-suite-audit-<Melbourne date of until>, its why the
breaching lines. Its rollouts are the breaching groups' that the span read (none: exit 2, report the breach). A span
with no suite block (one from before ADR 0073 d5) is exit 2.

slow-return (p54-18, ADR 0084 Decided for you 2). Once, at SKILL step 13, after suite-audit. The weekly reading never
edits code: this files the task that returns a SLOW suite, one per suite span's slowTier returns, through bug's path
(its dedupe, its proposal line and its task shape) with the fixed SLOW_RETURN_RULE and the shape `<suite> returns to the
Fast tier`, so each suite's bug_key is watch_id(SLOW_RETURN_RULE, shape). In order: a span with no slowTier key (one
from before p54-18) is exit 2, and a null one (unread) is exit 2 too, nothing filed; no returns prints `no Slow suite
returns on <repo, else the checkout>: nothing filed`; a repo other than THREAD_SKILL_REPO prints `slowTier read <repo>,
not lachyts/thread-skill: <n> return(s) reported in step 17, nothing filed` (both exit 0, nothing written); a suite's
rollouts are the sorted, distinct, valid slugs (run_record's, not RESERVED) among its counting rows' provenance
`rollout`, not span's read rollouts (a four-week reading's lead may not have run this week), and a suite with none is
exit 2 (`<suite> returns (reds <n>), but no break it counts names a rollout: report the return, file nothing`). Then
quiet until a new break: a suite whose newest proposal line (altitude bug, its key) from an earlier Reflection belongs
to a closed Reflection (its `reflection` line's until is the horizon H), whose vaultTask is Landed or gone, and whose
every counting break has at <= H prints `quiet <suite>: [[<slug>]] (<status>) answered its breaks to <H>: nothing filed
until a new break` and files nothing: Lachy's no (a dropped task) keeps the suite SLOW, and a landed return leaves
`returns` once the map's RETURNED line makes it not SLOW. A counting break after H is a new break. Then the pre-check,
before any write: refuse_closed once, and bug_refusals() (which size-reread shares): for every remaining suite
file_bug's own outcome in its order (a proposal line for this Reflection and key is a repeat, nothing to write; an open
root note with the key is a cite, or "mine", a line only; else the new slug
thread-skill-slow-return-<words>-<Melbourne date of until>, words the suite's whole basename less .test.sh or
.test.mjs, lowercased, each run of other characters `-`, which vault.taken() must not hold and no earlier suite of this
run may plan), and each proposal line through run_record's check. Any taken slug, shared slug or
refusal is exit 2, one `slow-return: <suite>: <why>` line each, then `nothing written`. Then each suite in path order
goes through file_bug (`filed <slug>`, `cites <slug>`, or a repeat's first outcome). Only a write that fails mid-run
(exit 1) can leave part done, and a repeat run finishes it: file_bug prints a filed suite's first outcome, and a note
whose proposal line failed is found as "mine" and gets its line. Its why names the rule, each counting streak's runs
(at, since, PRs, "the first k of T" when prsTotal cut them, and whether the selection was FULL or reached the suite),
the check before the act (confirm the suite on each listed PR's `== slow tier: left out` line, since the reading read
the selection with today's selector), the act (drop the SLOW entry, add `RETURNED <suite> <date> <reason>`) and that
dropping the task keeps the suite SLOW and the reading quiet until a new break.

smoke-widen (p64-8, ADR 0088 d6). Once, at SKILL step 13, after slow-return. The weekly reading never edits the map:
this files the task that widens a hub's SMOKE list, one per hub span's smokeEscapes widen lists, through bug's path
(its dedupe, its proposal line and its task shape) with the fixed SMOKE_WIDEN_RULE and the shape `<hub> smoke list
widens`, so each hub's bug_key is watch_id(SMOKE_WIDEN_RULE, shape). In order: a span with no smokeEscapes key (one
from before p64-8) is exit 2, and a null one (unread) is exit 2 too, nothing filed; no widen prints `no smoke list
widens on <repo, else the checkout>: nothing filed`; a repo other than THREAD_SKILL_REPO prints `smokeEscapes read
<repo>, not lachyts/thread-skill: <n> widen(s) reported in step 17, nothing filed` (both exit 0, nothing written); a
hub's rollouts are the sorted, distinct, valid slugs among its escapes' `rollout`, and a hub with none is exit 2
(`<hub> widens (escapes <n>), but no escape it counts names a rollout: report the widen, file nothing`). Then
slow-return's quiet rule, by escape: a hub whose newest proposal line from an earlier Reflection belongs to a closed
one (its until the horizon H), whose vaultTask is Landed or gone, and whose every attributed escape has at <= H prints
`quiet <hub>: [[<slug>]] (<status>) answered its escapes to <H>: nothing filed until a new escape` and files nothing.
Then the pre-check before any write, slow-return's (refuse_closed once, bug_refusals(); the slug
thread-skill-smoke-widen-<words>-<Melbourne date of until>, words the hub's basename less its extension, lowercased,
each run of other characters `-`): any refusal is exit 2, one `smoke-widen: <hub>: <why>` line each, then `nothing
written`. Then each hub in path order goes through file_bug (`filed <slug>`, `cites <slug>`, or a repeat's first
outcome). Its why names the rule, each escape (sha, PR, at, reach and its tests), the check before the act (each test
on none of the PR's Mac `== selection` runs, and each PR check's red no ubuntu-only failure, since the reading
attributed through today's map), the act (add the tests to the hub's SMOKE line, where check (l) holds each to its HUB
line and off SLOW) and that dropping the task keeps the list, and the reading quiet, until a new escape.

size-reread (p61-4; grades.py's docstring holds the reading's rule). Once, at SKILL step 13, after slow-return. The
weekly reading never edits SIZE_MINUTES (shipped source pinned to readiness-grade.md's table, never a knob): this files
the task that re-reads it, one per size span's grades.sizes lists in `rereads` (ready, not held), through bug's path (its
dedupe, its proposal line and its task shape) with grades.py's fixed SIZE_RULE and the shape SIZE_SHAPE % (size,
estimate), so each size's bug_key is its `key`, which names the old estimate and never the reading's `to`. In order: a
span with no grades.sizes (one from before p61-4) is exit 2; an empty bySize (no Grade log, an unreadable one, or a
fault in the join) prints `no size re-read: the Grade log was not read` and writes nothing; a ready size's rollouts are
the sorted, distinct, valid slugs (run_record's, not RESERVED, cut to MAX_ROLLOUTS) among its pooled episodes'
`rollouts`, and one with none is a refusal; then, when any size is to be filed, refuse_closed once and bug_refusals()
over every one of them (the slug thread-skill-size-reread-<s|m|l>-<Melbourne date of until>). Any refusal is exit 2,
one `size-reread: <size>: <why>` line each on stderr, then `nothing written`, and nothing on stdout. Only then one
stdout line per size, S, M, L: `filed <slug>` or `cites <slug>` (through file_bug; a repeat prints its first outcome),
`held <size>: <text>` (grades.py's hold), `thin <size>: <t> timed in this reading, under 10; thin in <k> of <n>
readings: not read`, or `reads <size>: <over|under|inside> (median <m> min against <e>), <a> of 3 agreeing`. Its why
(size_why()) names the estimate and where it lives, each agreeing reading's window, count and median, the pool's count
and median, that these figures are the evidence and never the number to copy, the build-day re-read (`python3
skills/reflect/scripts/grades.py --since <pooled since>`, `grades.window.bySize.<size>.slotHours.median` x 60: the
number changes only when that median sits outside the estimate's margin band, estimate x (1 - margin) to estimate x (1
+ margin), the reading's own rule, and then to its nearest 10, which must differ from the estimate and sit strictly
between the neighbours' estimates; else the task closes saying what it read, so no step is taken inside the margin),
every place the number lives, and that the bands stay. An open task with the key is cited, so a later ready reading
with another pooled `to` cites the task whose text names the first reading's figures: harmless, since its fixer
re-reads on build day. A filing and a cite are each a bug proposal line: that reading is not quiet, and once its
Reflection closes the line is the size's horizon (grades.py's docstring), so an open task is cited at every third
agreeing reading and the size prints `reads`, 1 then 2 of 3, in between.

ledger (p29-11, ADR 0051). Once, at SKILL step 13a, before step 14's tune.py calls. It refuses a closed Reflection and a
span with no ledger block (one from before p29-11). Every line is checked first (run_record.check), then only the missing
ones are written, in order: the baseline line (ledger.py's BASELINE) when reflections.jsonl holds none; the audit line;
the record line (span's ledger.row, verbatim); and the ledger's Watch line when ledger.py's sighted() holds (this class
tops this record row, and it topped the previous record row too or a watch line for its id already exists): rule
WATCH_RULE, shape `<words> tops the Time-lost ledger`, ledgerClass the class, rollouts its top contributors (at most 64),
count 1. --audit F is the Monthly audit's audit.json, {month, sources [{source (transcripts | suite-logs | pause-logs |
mac-history), read, why?}], entries [{class, cause, rollout, from, to, what, evidence}], gaps [{what, evidence}]}: its
line's hours come from each entry's from .. to (the model never types a number), recorded from span's audit block, rank
over found + recorded (shown, never acted on), month the reading's, and model and effort --model and --effort verbatim,
each left off when not given or empty (p46-6, ADR 0079 decision 5: the model and effort the audit's reader ran on, which
the session names; only the audit line carries them, since the record line is summed by script). Exit 2: the audit is
due and neither --audit is given nor this Reflection has an audit line; --audit is given and none is due; ledger.py's
audit_line() refuses it (the month, an unknown class or cause, an entry outside the audit window or overlapping a known
interval of the same rollout and class, more than 16 entries or 8 gaps, or a line over run_record's 16 KiB,
`trim entries or their text`; text is folded and cut to 160 or 200 characters). It prints
`ledger <rid>: top <class> (<h> h) of <total> h; <what> written`, or `exists ledger <rid>` when every line is in.

attention (p30-7, ADR 0056). Once, at SKILL step 13b, after the ledger and before decide. It refuses a closed Reflection
and a span whose attention is not a block (one from before p30-7, or one whose read failed: a new span is a new
Reflection). --owners F is the reading's labels, {<question id>: <owner>}, an owner one of run_record's
ATTENTION_OWNERS (skills/_shared/asking.md § 1; unknown its remainder). Exit 2, nothing written, with --rest-unknown or
without: a file that is no JSON object, an id the span lacks, or an owner outside the five (at most ten named). An asked
question the file leaves out, or no --owners while questions were asked, is exit 2 unless --rest-unknown, which writes
them as unknown and counts them in `unlabelled` (`flag: <n> of <asked> questions unlabelled, written as unknown`); an
explicit unknown is a label. The lines, each checked (run_record.check) before any is written: the `attention` line
(attention.py's ledger_line: the questions counted with the labels, the trails' counts, the waits, the circling lists,
and model and effort --model and --effort verbatim, each left off when not given or empty: p46-6, ADR 0079 decision 5,
the model and effort the owner labels were made on, which the session names), then, for each circling rule whose items
attention.py's fresh_items() leaves (the items no closed cycle named), its Watch (attention.py's watch_line: circling
the rule, rollouts the items by weight, count their number), the lists both read from circling_items(), which drops an
item whose slug is no rollout slug (`flag: dropped <slug> from <rule>: not a rollout slug`) so run_record never refuses
the write. A rule whose items a closed cycle all named prints `held <id>: every item was in a closed cycle`. Re-runs: an
attention line equal to this Reflection's last, model and effort aside (what ran is no change of the labels), prints
`exists attention <rid>`, a changed one appends one line (readers take the last); a Watch whose set is this Reflection's
latest line's prints `exists <id>`, a strict superset writes one extending line, any other set prints `held <id>` with
both sets. Its outcome line:
`attention <rid>: <asked> questions (<yours> yours, <unlabelled> unlabelled), <n> trails, <k> circling; <what> written`.

knobs. Once, after step 14's tune.py calls (its lines are knob_lines(), which close re-reads): one `proposal` line per
(Reflection, knob_key) over the read rollouts' score.py proposals (none for withheld entries, a light read or a rollout
with no repo; a partial rollout's are held "partial window"). from, to and ranAt are the land candidate's, else
the newest proposer's; rollouts names every proposer. landed needs a non-voided tunings line with auto: true, this
reflection, the same repo (case ignored), its rollout among the line's rollouts, no reverts, and an applied entry with
the same key and rule and sign(to - from) == direction; then auto: true and tuning: <its id>. A span with a ledger block
and no `time-lost` record line from this Reflection is exit 2, `run ledger`, nothing written. An unlanded line carries
held: span's reason, or "eligible: tune.py --auto was not run", or, for a land item of a machine-wide key another
repo's auto line of this Reflection moved (--auto run out of land order, p57-5), tune.py's `Reflection <rid> already
moved <key> (<id>)`. Each revert this Reflection wrote gets its own landed
line, id knob_key(repo, key, "revert:<rule>", -direction), with reverts and tuning. Every line passes run_record.check()
before any is written (a refusal is exit 2, nothing written); then each (Reflection, id) not yet in reflections.jsonl is
written.

decide. A span with a ledger block and no `time-lost` record line from this Reflection is exit 2, `run ledger`, nothing
written (the vault untouched): the ledger's Watch and a Monthly audit's gaps reach the task only through ledger's lines,
and a section once appended is never appended again, so a decide before ledger would leave close refusing for good. A span
with an attention block and no `attention` line from this Reflection is exit 2, `run attention`, for the same reason:
the circling Watches reach the task only through attention's lines.
Rule items are the recurring open Watches (their rollouts sorted and cut to 64 on the line and the item).
--decisions is a JSON object {<watch id>: {why, amends}}, `{}` when
no Watch recurs; an entry naming a Watch that is not recurring, closed or unknown is exit 2; a recurring Watch it leaves
out is still an item (why "not given"). Watches to confirm: the open Watches this Reflection sighted with one sighting,
except one whose last cycle Lachy declined (it returns only as a rule item), the ledger's in a block of their own (one
reading each, the circling detector's among them); they are listed only beside a rule item. A Monthly audit line from
this Reflection with gaps (p29-11) is an item too: its audit part follows the trade part (AUDIT_LEAD; the found and recorded hours by class; the sources read
and unread; one `- gap <n> <YYYY-MM>: <what>; evidence <evidence>` line per gap), so a reading whose audit names a gap
writes the decision task with no rule item or trade. Held
trades (ADR 0037 d1): each knob_lines() line, not landed and no revert, with an integer from, whose held is tune.py
auto_check's `a trade (...): Lachy decides` or `a caution: Lachy decides` (held_trades(); a non-integer from is
skipped on stderr). One on a repo and key a revert line of this Reflection moved prints `trade <kid> at <from>: a revert
of <key> comes first this Reflection` and is not listed (its from is stale). Each (knob id, from) is read against every
decision task's lines (trade_listings(): Work/Tasks and Archive, `- trade` items and `moot` lines under a
`## Reflection` section, `trade ... still open` lines under `## Still open`; an item is moot when its own section
holds a moot line for it): decided when a non-moot item is in a task whose status is DECIDED (done or merged; a dropped
task decides nothing), printing `trade <kid> at <from>: decided in [[<slug>]]` (the first slug, sorted), and never
listed again at that from; still when a non-moot item is in an open task directly under Work/Tasks, under a section
other than this Reflection's own; else new (never listed, listed only in a dropped or archived task, every item moot, or
listed only in this Reflection's own section, which is a re-run). No rule item, no new or still trade and no audit gap
prints `no rule proposal or held trade: no decision task` and writes nothing. Else the open `decisions`-tagged task
directly under Work/Tasks, or a new one at the first untaken of thread-skill-decisions-<Melbourne date of now>, -2 ...
-9 (past -9 is exit 2), created by exclusive create with no scheduled: (Chorus's Reflection Routine asks it, never a
day page: ADR 0037 d5 as amended 2026-11-03), `## Notes` (conversation-gated), `## Launch` and `## Resume prompt` (no
capture-done line: it is no capture). Then, through Note: when `## Reflection <id>` is absent and the task already
existed with a scheduled: (one written before that amendment), the key is removed; the section is appended once (its
heading marks the visit). Its rule
part, only with a rule item: the rule items no earlier section lists, the Watches to confirm, or "No new rule items;
still open: <ids> (see ## Still open)". Then, after a blank line when both are present, its trade part: TRADE_LEAD and
one `- trade <kid> at <from>: <key> <from> -> <to> (<rule>); <held>[; caution <caution>]; evidence <evidence>; repo
<repo>; rollouts ...; a yes runs /thread:reflect [[<newest>]] and picks <key> (<rule>)` line per new trade (evidence and
caution the newest proposer's, folded and cut to 200), or, with no new trade and a still one, "No new trades; still
open: trade <kid> at <from>[, ...] (see ## Still open)". Then the Fable ceilings part (p46-4, ADR 0079 d9): held_trades()
also returns arms_items(span), one per arms role whose item is `ceiling` (arms.py's hold order: a trade or a caution;
p46-10: a ready move has no item and lands at step 14 through tune.py --ceilings, so decide never lists one), keyed by
(its kid, arms_key(role, signal), and its from, the ceiling in percent) and read against every decision task exactly as
a trade is (TRADE_LINE_RE and TRADE_STILL_RE read both words, so trade_listings, the decided, still and moot rules,
close's check and moot cover it unchanged; decided prints `ceiling <kid> at <from>: decided in [[<slug>]]`). Its part is
ARMS_LEAD and one `- ceiling <kid> at <from>: Fable ceiling <role> <from>% -> <to>% (<signal>); <held>[; caution
<caution>]; evidence <both arms' landed, Hands-off rate, Escapes and tokens per merge, and the agreeing Reflections>;
rollouts ...; a yes runs tune.py --ceiling-yes (SKILL.md § Deciding the decision task)` line per new ceiling
(arms_item_line(); tune.py --ceiling-yes reads its head back), or,
with none new and a still one, "No new Fable ceilings; still open: ceiling <kid> at <from>[, ...] (see ## Still open)",
its `## Still open` line `ceiling <kid> at <from> still open <D>: Reflection <rid>, rollouts ...`. Each rule item an
earlier section lists gets one
`## Still open` line, `<id> still open <D>: Reflection <rid>, rollouts ...`, then each still trade `trade <kid>
at <from> still open <D>: Reflection <rid>, rollouts ...`, with `; listed in [[<slug>]]` when the open task listing it
is not the one written; D is the Melbourne date of until. A re-run finds the heading and moves nothing, so it is
byte-identical at any hour. The sections are H2: append_section appends at the end of the body, where an H3 would fall
inside `## Resume prompt`. One `proposal` line (altitude rule, vaultTask) per (Reflection, rule item); a trade writes
none (knobs' line, with its held reason, is its record, and Lachy's no is the done task's `- trade` line). It prints
`decision task <slug> (new)`, `(appended)`, or `(appended; scheduled <old> dropped)` when it removed a scheduled:.

close. Exactly one `reflection` line per Reflection (a second close is exit 2). The writers refuse a closed Reflection,
so a skipped step could never be made up: first close checks that knobs and decide ran, and is exit 2 naming the step,
nothing written, when a line knob_lines() gives (a span proposal with a knob_key, or a revert tune.py wrote for this
Reflection) is not in reflections.jsonl (`run knobs`), when a recurring Watch (the Watch reader's, which needs a line
from this Reflection) has no rule `proposal` line from it (`run decide`), or when a held trade (decide's, the revert's
skipped ones aside) meets none of (i) a non-moot item in a DECIDED task, (ii) an item under `## Reflection <this id>`
in a task that is not dropped, (iii) a `still open` line naming this Reflection in a task that is not dropped (`held
trade <kid> at <from> has no decision task line from this Reflection: run decide`, each held item named by its word,
item_word(): `ceiling <kid> at <from>` for a Fable ceiling). p29-11 adds two: a span with a ledger block and no
`time-lost` record line from this Reflection (`run ledger`, named first), and a Monthly audit line from it whose gaps
have no `- gap <n> <month>: ` line under `## Reflection <this id>` in a decision task that is not dropped (`audit gap
<n> of <month> has no decision task line from this Reflection: run decide`). A span from before
p29-11, with no ledger key, closes as before. p30-7 adds one more, after ledger's: a span with an attention block and no
`attention` line from this Reflection (`run attention`); a span with no attention key, or a null one, closes as before.
p46-4 adds the arms line: when span's arms block holds a row (ARMS.holds_row) and reflections.jsonl holds no `arms` line
from this Reflection, close writes ARMS.line() (run_record's arms kind) just before the `reflection` line, both checked
first (run_record.check), so a re-run after a failed reflection write writes no second one, and the outcome line ends
`; arms written`. A Fable ceiling is a held trade to the check above (held_trades() returns it). p46-9 adds the
review-arms line by the same rule: when span's freshReviewArms block holds a row (ARMS.review_holds_row) and
reflections.jsonl holds no `review-arms` line from this Reflection, close writes ARMS.review_line() (run_record's
review-arms kind) after the arms line and before the `reflection` line, checked first with them, and the outcome line
ends `; review arms written`. It is never a held trade: with no Fable share to move, its holds are named in the report.
Only with a held trade or an audit gap does close read the vault: --tasks-dir (default the vault's Work/Tasks), exit 1 when it is no directory. A `knobs` refusal (a
run_record.check() of any of its lines) therefore blocks close too: it is a fault to fix, never a step to skip. The
line: since, until, rollouts (read), escapesOnly, counts (sightings: Watch ids with a line from this Reflection;
newWatches: those that are new; rules, bugs, filed, knobs, landed and reverted from its proposal lines; breaches:
distinct (rollout, Guardrail) pairs over breachCounts rollouts), quiet (newWatches, rules, bugs and breaches all 0: an
audit's gaps never count, since the audit runs at either cadence, and like a held trade it leaves the week quiet),
repairsOnly when a rollout was read repairs-only, decisionTask when a rule line names one (else the first task, sorted,
whose line passed (ii) or (iii)), model and effort --model and --effort verbatim, each left off when not given or
empty (p46-6, ADR 0079 decision 5: the model and effort this Reflection's session ran on, which it names), and cadence:
run_record's cadence() over reflections.jsonl with this line appended (three quiet Reflections in a row: 14; any that is
not quiet: 7), on every line, so each change of cadence is on a record line, and the outcome line ends
`cadence <old> -> <new>` when it changes. The writers watch, bug, knobs and decide refuse a closed Reflection.
reflect-due.py beside it reads the same rule to say when the next reading is due (ADR 0037 d4 and d6).

moot. Lachy's yes to a held trade that cannot apply (the fresh score no longer proposes its key and rule, or tune.py
refuses a stale from), or to a Fable ceiling whose resolved ceiling no longer reads its from (p46-4: --trade takes its
kid, and its `- ceiling` line is read as a `- trade` one; p46-10: tune.py --ceiling-yes refuses a stale from), is
answered here, at decide time, so it never refuses a closed Reflection and writes no
reflections.jsonl line. The note is <tasks>/<slug>.md directly under Work/Tasks; exit 2, nothing written, when --why is
empty, the note is absent, it has no frontmatter or no `decisions` tag, its status is Landed
(`<slug> is <status>: a done task is never written`), or no `## Reflection <id>` section lists
`- trade <kid> at <from>: ` (`[[<slug>]] lists no trade <kid> at <from>`). It writes
`moot <kid> at <from> <D>: <why>` (D the Melbourne date of --now, else now; why folded and cut to 200) through
Note.append_line into the last section that lists the item with no moot line for it, and prints `moot <word> <kid> at
<from> in [[<slug>]] (## Reflection <id>)`, word the listed line's (`trade`, or `ceiling` for a `- ceiling` line);
when every such section has one it prints `exists moot <kid> at <from> in [[<slug>]]`. A moot item is no decision: the
next reading that holds the trade offers it again.

rung. The ladder (ladder.py's load() through its live_ladder(), what the Fable switch lets run): it prints
{rung, model "opus", effort, judge, review, top, topModel}, the own values of the highest opus rung and the top rung's name and model, as a reference only. The Reflection runs on the
model `~/.agents/AGENTS.md` § Model tier gives it (ADR 0037 d4, as ADR 0079 decision 5 amends it), never on a ladder
rung, so `rung` writes nothing on stderr. No opus rung is exit 2; a refused ladder exits with ladder.py's code and line.

Exit codes: 0 done (exists and no-op answers included); 1 a file cannot be read or written (the events directory,
tunings.jsonl, reflections.jsonl, --out, a note, a --tasks-dir that is no directory); 2 usage or a refusal (a path that
exists, a watch call that leaves out a recorded rollout or names the ledger's rule, a raise on a closed or unknown Watch, a
closed Reflection, a close before ledger, attention, knobs or decide ran, knobs or decide before ledger, decide before
attention, a ledger whose audit is due and not given, or given and refused, an attention whose owners file is refused or
missing, a watch naming a circling rule, a run_record refusal, a moot on a done, absent or untagged task, of an unlisted
trade or with no --why, a slow-return whose span has no slowTier or a null one, whose return names no rollout, or whose
slug is taken or shared, a smoke-widen whose span has no smokeEscapes or a null one, whose widen names no rollout, or
whose slug is taken or shared, a size-reread whose span has no grades.sizes, whose ready size names no rollout, whose
slug is taken, whose proposal line run_record refuses, or whose Reflection is closed); 3 no tz data, or no tomllib for
`rung` over a present ladder file.
"""
from __future__ import annotations

import argparse
import datetime
import glob
import importlib.util
import json
import os
import re
import secrets
import shutil
import statistics
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
SKILLS = os.path.dirname(os.path.dirname(HERE))
SHARED = os.path.join(SKILLS, "_shared", "scripts")
RECONCILE_PY = os.path.join(SKILLS, "execute", "scripts", "reconcile-rollout.py")
SELF_ROLLOUT_SH = os.path.join(SKILLS, "execute", "scripts", "self-rollout-check.sh")
SCORE_PY = os.path.join(HERE, "score.py")
SERIAL_PY = os.path.join(HERE, "serial-score.py")

ZONE = "Australia/Melbourne"
STALE_DAYS = 28
DAY_MS = 24 * 3600 * 1000
MINUTE_MS = 60 * 1000  # a Leg-log stamp's precision: it floors to its minute
NEEDS_YOU_MAX = 600
REPAIR_TEXT_MAX = 300
SCORE_TIMEOUT = 420
FOLD_TIMEOUT = 120
GIT_TIMEOUT = 60
DECISION_SUFFIX_MAX = 9
PROJECTS = '["[[Thread Skill]]", "[[AI]]"]'
REPAIR_RE = re.compile(r"^- (\d{4}-\d\d-\d\d) repair:\s*(.+)$", re.I)
UNDATED_REPAIR_RE = re.compile(r"^-\s+(?:(\S+)\s+)?repair:", re.I)
# repair § 6's What ran line, `- <date> repair: ran on <model id> at <effort>` (p46-6, ADR 0079 decision 5): metadata
# of the run, never friction, so repairs() skips it
REPAIR_RAN_ON_RE = re.compile(r"ran on\s", re.I)
SLUG_WORDS_RE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+){0,4}\Z")
ASKED_AHEAD_RE = re.compile(r"^## Decisions \(asked ahead|asked ahead at schedule", re.M)
# A serial note's Leg log (leg.py's LEG_LOG) and the stamp of each of its line forms (leg.py's LOG_RE, CLEARED_RE and
# RESTART_RE): span reads a chain whose log has a line in the window, Run record or not
LEG_LOG = "## Leg log"
LEG_STAMP_RE = re.compile(r"^- (\S+) (?:Leg \d+ |halt cleared: |restart: Leg \d+ )")
SERIAL_FLAG = "a serial chain (ADR 0040): scored by serial-score.py (no fold, settings or score.py), never a knob candidate"
# A chain's set-aside (leg.py's statuses) read as the parallel stage it matches, so explained_in() reads a gate's gates
SERIAL_STAGES = {"gate-pending": "gate", "plan-blocked": "plan", "review-blocked": "review", "blocked": "block",
                 "open": "wait"}   # `open`: a named wait (leg.py set-aside --waits-on, ADR 0090 d1)
# The record lines that move a chain's set-aside on: the acts a serial chain's verbs write, his, and the standing
# approval's and Upkeep's signings, each labelled (chain_moved_by)
SERIAL_MOVERS = ("answer-recorded", "gate-signed", "handed-back", "race-decided")
# An `## Approved gates` line's suffix: gated_inputs.annotation()'s (the Standing approval) and approve-gates' bare
# `(approved <date>)` (Lachy's sign-off, reconcile-rollout.py). Upkeep's `(approved <date>, signed by Upkeep for Lachy)`
# (approve-gates --upkeep-note, p60-2) matches neither: explained_in's bare label, and never a sweep_miss of his. Nor
# does the Stops pass's `(approved <date>, signed by the Stops pass on his ruling)` (sign-ruling, p71-4), read the same
# two ways
STANDING_GATE_RE = re.compile(r"\(approved \d{4}-\d\d-\d\d under the standing approval\b[^)]*\)\s*$")
SIGNED_GATE_RE = re.compile(r"\(approved \d{4}-\d\d-\d\d\)\s*$")
SIGNED_ON_RE = re.compile(r"\(approved (\d{4}-\d\d-\d\d)\)\s*$")
# sweepMiss (p51-3): the gate kinds schedule § 3.6 and orient R3 (c) ask ahead, the recorded Planner lines that record a
# credential instead (a declared test credential, test Login, metered key or read key, signed or asked at the stop by
# design), and the sections the run or the schedule wrote, which the brief the sweep reads leaves out (`## Security
# check` is leg.py's SECURITY_SECTION: its secret-scan rules and findings, `stripe-access-token` or `secret`, hit the
# credential list)
ASKED_AHEAD_KINDS = ("credential", "irreversible")
RECORDED_CREDENTIAL_RE = re.compile(r"^- Planner: word each (?:test-(?:credential|Login)|metered-key|read-key) gate", re.M)
BRIEF_DROP = ("## Decisions", "## Decided for you", "## Plan-blocked feedback", "## Review-blocked feedback",
              "## Blocker diagnosis", "## Security check")
# A held trade (ADR 0037 d1): tune.py auto_check's two Lachy-decides reasons, and the decision task's lines for it
TRADE_HELD_RE = re.compile(r"^a (?:trade \(.*\)|caution): Lachy decides$")
DECISION_SLUG_RE = re.compile(r"^thread-skill-decisions-\d{4}-\d\d-\d\d(?:-\d+)?$")
# A knob trade's line or a Fable ceiling's (p46-4): the same groups, so trade_listings, decide, close and moot read both
TRADE_LINE_RE = re.compile(r"^- (?:trade|ceiling) ([0-9a-f]{8}) at (-?\d+): ")
TRADE_STILL_RE = re.compile(r"^(?:trade|ceiling) ([0-9a-f]{8}) at (-?\d+) still open \S+: Reflection (r-[^,]+),")
TRADE_MOOT_RE = re.compile(r"^moot ([0-9a-f]{8}) at (-?\d+) \S+: ")
TRADE_TEXT_MAX = 200
# A Monthly audit's gap in the decision task (p29-11): `- gap <n> <YYYY-MM>: <what>; evidence <evidence>`
GAP_LINE_RE = re.compile(r"^- gap (\d+) (\d{4}-\d\d): ")
AUDIT_LEAD = ("Monthly audit %s (ADR 0051 d4): what the Run record should have carried, read past it from %s to %s; a yes "
              "to a gap files a task that makes the record carry it, a no is recorded when this task is done:")
# The suite readings (ADR 0073 d5; the module docstring's suite): estate ADR 0011 d2's Suite budget in seconds, on the
# week's median, each local suite's tier by its `by` (a rollout's verifier is the Fast tier at every Checkpoint and at
# Integration, ADR 0073 d1; the completion verifier the full suite), the suites with a verdict, and CI headroom's share.
SUITE_BUDGET = {"integration": 300, "full": 1200}
SUITE_TIERS = {"task": "integration", "integration": "integration", "race": "integration", "completion": "full"}
SUITE_TIMED = ("green", "red", "timeout")
CI_SHARE = 0.8
# CI_RETIRED: the CI jobs that left a repo's required checks, each (repo, job, the Melbourne date it left, why).
# suite() reads it as of until: a retired job's group never breaches from the reading whose until's date is past that
# date, and the reading whose window holds the date says so once (suite.retired).
CI_RETIRED = (("lachyts/thread-skill", "make test (macos-latest)", "2026-11-16", "ADR 0084 d3"),)
THREAD_SKILL_REPO = "lachyts/thread-skill"   # the repo whose breach files Thread Skill's suite audit
SUITE_RULE = "a suite's week's median within its Suite budget, a CI job's within 80 % of its limit (ADR 0073 d5)"
SUITE_SHAPE = "Thread Skill's suite or CI ran past its budget on the week's median"
SUITE_AUDIT_TITLE = "Thread Skill: the suite audit (the Suite budget or CI headroom breached)"
# The Slow tier's return (p54-18, ADR 0084 Decided for you 2; the module docstring's slowTier and slow-return): a SLOW
# suite red on master in SLOW_RETURN_REDS streaks within SLOW_RETURN_DAYS of until, for breaks its PRs' checks left
# out, returns to the Fast tier. A candidate is a newSuites name shaped like a SLOW entry (a pseudo-suite never is);
# SELECTOR is the checkout's own Fast-tier selector, run to read what a streak's merges selected.
SLOW_RETURN_DAYS = 28
SLOW_RETURN_REDS = 2
SLOW_CANDIDATE_RE = re.compile(r"\S+\.test\.(?:sh|mjs)\Z")
SELECTOR = os.path.join("tests", "lib", "fast-tier.py")
SLOW_MAP = "tests/fast-tier.map"   # git show <sha>:SLOW_MAP, and the checkout's working copy
SHA_RE = re.compile(r"[0-9a-f]{7,64}\Z")   # a commit a master-run line names, never an option
SLOW_RETURN_RULE = ("a Slow suite red on master twice in 4 weeks, for breaks the PR checks left out, returns (ADR 0084 "
                    "Decided for you 2)")
SLOW_RETURN_SHAPE = "%s returns to the Fast tier"
SLOW_RETURN_TITLE = "Thread Skill: %s returns to the Fast tier (a Slow suite red on master twice)"
# The smoke escapes (p64-8, ADR 0088 d6; the module docstring's smokeEscapes and smoke-widen): a test a hub's HUB line
# holds and its SMOKE line does not, red on the PR check of SMOKE_WIDEN_ESCAPES shas in a week whose Mac verify was
# green with reach mac or direct, widens that hub's SMOKE list.
SMOKE_REACHES = ("mac", "direct")
SMOKE_WIDEN_ESCAPES = 2
SMOKE_WIDEN_RULE = ("a hub's HUB-listed test off its SMOKE list, red on the PR checks of 2 Mac-green shas a week, joins "
                    "it (ADR 0088 d6)")
SMOKE_WIDEN_SHAPE = "%s smoke list widens"
SMOKE_WIDEN_TITLE = "Thread Skill: %s's smoke list widens (PR checks caught what the Mac's verify left out)"
# The size re-read (p61-4; grades.py's docstring holds the rule, its SIZE_RULE and SIZE_SHAPE the key): the title names
# the size and its old estimate, never the reading's `to`, which the fixer re-reads on build day.
SIZE_REREAD_TITLE = "Thread Skill: re-read SIZE_MINUTES %s from %d minutes (the Grade log reads it a quarter off)"
TRADE_LEAD = ("Trades for Lachy (ADR 0037 d1: a knob that trades one headline against the other, or a caution, is his "
              "call; a yes runs the by-hand Reflection, a no is recorded when this task is done):")
# The decision task's Fable ceilings (p46-4, ADR 0079 d9; p46-10): a traded or cautioned ceiling is Lachy's yes or no;
# an agreed one lands at step 14 (tune.py --ceilings), never here
ARMS_LEAD = ("Fable ceilings for Lachy (ADR 0079 d9: a trade or a caution on a role's Fable ceiling is his call; an "
             "agreed move lands by itself at the weekly reading's step 14; a yes runs tune.py --ceiling-yes, a no is "
             "recorded when this task is done):")


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError("no loader for %s" % path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


RR = _load("thread_run_record", os.path.join(SHARED, "run_record.py"))
RS = _load("thread_rollout_settings", os.path.join(SHARED, "rollout-settings.py"))
SCORE = _load("thread_score", SCORE_PY)
SERIAL = _load("thread_serial_score", SERIAL_PY)  # leg_status() and Unreadable: the chain friction's one leg.py read
TUNE = _load("thread_tune", os.path.join(HERE, "tune.py"))
ESC = _load("thread_escapes", os.path.join(HERE, "escapes.py"))
GR = _load("thread_grades", os.path.join(HERE, "grades.py"))
LEDGER = _load("thread_ledger", os.path.join(HERE, "ledger.py"))  # the Time-lost ledger (p29-11) and the set-aside mover
ATTN = _load("thread_attention", os.path.join(HERE, "attention.py"))  # the attention ledger (p30-7)
ARMS = _load("thread_arms", os.path.join(HERE, "arms.py"))  # the arms: each drawn role's two arms (p46-4)
REC = _load("thread_reconcile_rollout", RECONCILE_PY)
RP = _load("thread_reconcile_project", os.path.join(SHARED, "reconcile-project.py"))
LADDER = _load("thread_ladder", os.path.join(SHARED, "ladder.py"))
GI = _load("thread_gated_inputs", os.path.join(SHARED, "gated_inputs.py"))  # the gated-input sweep (sweepMiss, p51-3)
Note, NOTES_SECTION, RACE_DECIDED_RE = REC.Note, REC.NOTES_SECTION, REC.RACE_DECIDED_RE
WIKILINK_OPEN_RE, _wikilink_slug = REC.WIKILINK_OPEN_RE, REC._wikilink_slug
LANDED = RP.LANDED
DECIDED = LANDED - {"dropped"}  # a dropped decision task decides nothing
REPAIR_SHAPES = ((None, "race-decided"), ("possible PR-less merge", "escalated"), ("merged, never marked", "flipped"),
                 ("git-env trip", "git-env"), ("raised to", "raise"), ("deferred:", "deferred"))
# the holds a hold-started opens that are an ask: (act, detail)
HOLD_ASKS = {"merge": ("mergeHold", "a merge hold (%s)" % SCORE.MERGE_HOLD_DETAIL),
             "git-env": ("gitEnvHold", "a git-env hold: an unacked canary trip")}


class Stop(Exception):
    def __init__(self, message, code):
        Exception.__init__(self, message)
        self.code = code


def say(line):
    sys.stderr.write("reflect: %s\n" % line)


def done(a, line):
    """A writer's outcome line; under --dry-run it says nothing was written."""
    print(("dry run, nothing written: " if getattr(a, "dry_run", False) else "") + line)


# ---- time ------------------------------------------------------------------------------------------------------

_TZ = []


def zone():
    if not _TZ:
        try:
            from zoneinfo import ZoneInfo
            _TZ.append(ZoneInfo(ZONE))
        except Exception as e:  # ImportError, ZoneInfoNotFoundError
            raise Stop("no tz data for %s (%s): python3 -m pip install tzdata" % (ZONE, e), 3)
    return _TZ[0]


def to_ms(stamp, what):
    try:
        return SCORE.to_ms(stamp)
    except Exception as e:
        raise Stop("%s %s: %s" % (what, stamp, e), 2)


def fmt(ms):
    return SCORE.fmt(ms)


def now_ms():
    return int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)


def mdate(ms):
    """The Melbourne calendar date of an instant (ms), as YYYY-MM-DD."""
    return datetime.datetime.fromtimestamp(ms / 1000.0, tz=zone()).date().isoformat()


def date_in(day, since, until):
    """A date-only piece of evidence's window test (the module docstring's Melbourne dates): since's date up to, not
    including, until's, so the Reflection after this one (whose since is this until) reads until's date, once. span
    reads such evidence from every record, so that reading needs no line of the rollout in its own window."""
    return mdate(since) <= day < mdate(until)


def brief(body):
    """A task note's body as schedule § 3.6 swept it (sweepMiss, p51-3): every `## ` section the run wrote
    (reconcile-rollout.py's gate, plan, log and answer sections, and leg.py's `## Security check`, whose secret-scan
    rules and findings name credential words) or the schedule wrote (`## Decisions`, `## Decided for you`), and the
    workflow's feedback sections, left out, each to the next `## ` heading."""
    drop = BRIEF_DROP + (REC.GATE_PENDING_SECTION, REC.APPROVED_GATES_SECTION, REC.GATE_BOUNCE_SECTION,
                         REC.NEEDS_YOU_LOG_SECTION, REC.PAUSE_LOG_SECTION, REC.REVIEW_HISTORY_SECTION,
                         REC.INTEGRATION_LOG_SECTION, REC.APPROVED_PLAN_SECTION, REC.NEEDS_HUMAN_SECTION,
                         REC.RACE_LOG_SECTION, REC.LANE_LOG_SECTION, REC.FLAKE_LOG_SECTION, REC.FLAKE_TWICE_SECTION,
                         REC.SCOPE_AUTO_SECTION, REC.REPAIR_INPUT_SECTION, REC.DESCOPE_REFUSED_SECTION,
                         REC.COMPLETION_VERIFY_SECTION, REC.RELEASE_LOG_SECTION, REC.PROOF_LOG_SECTION,
                         REC.GIT_ENV_LOG_SECTION)
    out, skip = [], False
    for line in body.split("\n"):
        if line.startswith("## "):
            skip = line.startswith(drop)
        if not skip:
            out.append(line)
    return "\n".join(out)


def gate_misses(entries):
    """The window's sweep misses (p51-3): {count, items}, one item {rollout, task, at, kinds} per in-window `ask` friction
    item whose sweepMiss is non-empty, in the rollouts' order then the items'. The friction is already windowed, so this
    holds only its rows."""
    items = [{"rollout": x.get("rollout"), "task": x.get("task"), "at": x.get("at"), "kinds": list(x["sweepMiss"])}
             for e in entries for x in e.get("friction") or [] if x.get("kind") == "ask" and x.get("sweepMiss")]
    return {"count": len(items), "items": items}


def sweep_miss(note, day):
    """The gate kinds Lachy signed mid-run on `day` that the sweep could have seen (p51-3): the kinds schedule § 3.6 asks
    ahead (credential, irreversible) of the note's `## Approved gates` lines whose bare `(approved <day>)` is
    approve-gates' sign-off that day, each kept when gated_inputs.sweep() hits that kind in the note's brief(). A
    credential is no miss when the note holds a recorded test-credential, test-Login, metered-key or read-key Planner line:
    recorded ahead, it is signed or asked at the stop by design. Sorted as ASKED_AHEAD_KINDS; [] when none."""
    kinds = set()
    for line in note.section_text(REC.APPROVED_GATES_SECTION).split("\n"):
        m = SIGNED_ON_RE.search(line.strip())
        if m and m.group(1) == day:
            kinds.add(GI.gate_kind(line))
    if RECORDED_CREDENTIAL_RE.search(note._body):
        kinds.discard("credential")
    kinds &= set(ASKED_AHEAD_KINDS)
    if not kinds:
        return []
    hits = GI.sweep(brief(note._body))
    return [k for k in ASKED_AHEAD_KINDS if k in kinds and hits.get(k)]


# ---- files -----------------------------------------------------------------------------------------------------

def events_dir():
    try:
        return RR.events_dir()
    except ValueError as e:
        raise Stop("cannot resolve the events directory: %s" % e, 1)


def reflections_path():
    return os.path.join(events_dir(), RR.REFLECTIONS + ".jsonl")


def read_reflections():
    try:
        return TUNE.read_reflections(reflections_path())
    except OSError as e:
        raise Stop("reflections.jsonl cannot be read: %s" % e, 1)


def read_tunings():
    try:
        return SCORE.load_tunings(events_dir())
    except OSError as e:
        raise Stop("tunings.jsonl cannot be read: %s" % e, 1)


def read_ceilings():
    """tunings.jsonl's `ceiling` lines (tune.py's load_ceilings(), p46-10)."""
    try:
        return TUNE.load_ceilings(events_dir())
    except OSError as e:
        raise Stop("tunings.jsonl cannot be read: %s" % e, 1)


def read_span(path):
    try:
        with open(os.path.expanduser(path), encoding="utf-8") as f:
            doc = json.load(f)
    except (OSError, ValueError) as e:
        raise Stop("--span %s cannot be read as span's JSON: %s" % (path, e), 1)
    if not isinstance(doc, dict) or not isinstance(doc.get("reflection"), str) or not isinstance(doc.get("rollouts"), list):
        raise Stop("--span %s is not span's output (reflection, rollouts)" % path, 2)
    return doc


def span_rollouts(span):
    return {r.get("rollout") for r in span["rollouts"] if isinstance(r, dict)}


def closed(reflections, rid):
    return any(d.get("kind") == "reflection" and d.get("id") == rid for d in reflections)


def refuse_closed(reflections, rid):
    if closed(reflections, rid):
        raise Stop("Reflection %s is closed: nothing written" % rid, 2)


def check_line(kind, fields):
    """run_record's refusal of a reflections.jsonl line, before anything is written (exit 2, nothing written)."""
    try:
        RR.check(None, kind, None, fields)
    except RR.Refused as e:
        raise Stop("the run record refused the line: %s: nothing written" % e, 2)


def write_line(kind, fields, dry_run):
    """One reflections.jsonl line through run_record (validated first; a refusal is exit 2, a failed write exit 1)."""
    check_line(kind, fields)
    if dry_run:
        print("would write %s: %s" % (kind, json.dumps(fields, ensure_ascii=False, sort_keys=True)))
        return
    try:
        ok = RR.emit(None, kind, None, fields, strict=True)
    except RR.Refused as e:
        raise Stop("the run record refused the line: %s" % e, 2)
    if not ok:
        raise Stop("the %s line could not be written (see run_record above)" % kind, 1)


def git_env():
    """os.environ minus git's repo-local names (GIT_DIR & co.), as close-score.py's git_env()."""
    try:
        names = subprocess.run(["git", "rev-parse", "--local-env-vars"], capture_output=True, text=True,
                               stdin=subprocess.DEVNULL, timeout=GIT_TIMEOUT).stdout.split()
    except (OSError, subprocess.SubprocessError):
        names = []
    env = dict(os.environ)
    for name in names:
        env.pop(name, None)
    return env


def run(argv, timeout, env=None):
    """(rc, stdout, stderr) of a subprocess, stdin closed; rc None on a timeout or a failed start (stderr says)."""
    try:
        p = subprocess.run(argv, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=timeout,
                           env=env if env is not None else git_env())
    except subprocess.TimeoutExpired:
        return None, "", "timed out after %ds" % timeout
    except OSError as e:
        return None, "", "cannot start: %s" % e
    return p.returncode, p.stdout, p.stderr


def first_line(text):
    for line in (text or "").splitlines():
        if line.strip():
            return line.strip()[:240]
    return "no output"


# ---- the vault -------------------------------------------------------------------------------------------------

def default_tasks_dir():
    return os.path.join(RR._home(os.environ), "repos", "obsidian", "Work", "Tasks")


def expand(p):
    if p == "~" or p.startswith("~/"):
        return RR._home(os.environ) + p[1:]
    return os.path.expanduser(p)


class Vault:
    """The task notes: an index by stem (a root note preferred over an archived one), read lazily."""

    def __init__(self, tasks_dir):
        self.root = Path(expand(tasks_dir or default_tasks_dir()))
        self._index = None

    def index(self):
        if self._index is None:
            idx = {}
            if self.root.is_dir():
                for p in sorted(self.root.rglob("*.md")):
                    key = p.stem.lower()
                    prev = idx.get(key)
                    if prev is None or (prev.parent != self.root and p.parent == self.root):
                        idx[key] = p
            self._index = idx
        return self._index

    def find(self, slug):
        """The note for a slug: Work/Tasks/<slug>.md, else one under Archive, else None."""
        direct = self.root / ("%s.md" % slug)
        if direct.is_file():
            return direct
        return self.index().get(slug.lower())

    def rollout_note(self, slug):
        for p in (self.root / ("%s.md" % slug), self.root / "Archive" / "Rollouts" / ("%s.md" % slug)):
            if p.is_file():
                return p
        return None

    def taken(self, slug):
        """The path holding <slug>.md directly under Work/Tasks or anywhere under Work/Tasks/Archive, or None."""
        direct = self.root / ("%s.md" % slug)
        if os.path.lexists(direct):
            return direct
        archive = self.root / "Archive"
        if archive.is_dir():
            for p in archive.rglob("%s.md" % slug):
                return p
        return None

    def open_root_notes(self, flag=None):
        """(path, Rec) for every note directly under Work/Tasks that is not Landed; one with no frontmatter is
        skipped and flagged (span's flags, else stderr)."""
        out = []
        if not self.root.is_dir():
            return out
        for p in sorted(self.root.glob("*.md")):
            rec = RP.Rec(p, "root")
            if rec.fm is None:
                (flag or say)("skipped %s: no frontmatter (%s)" % (p.name, rec.err))
                continue
            if rec.status in LANDED:
                continue
            out.append((p, rec))
        return out


def status_of(path):
    rec = RP.Rec(Path(path), "")
    return rec.status if rec.fm is not None else "unreadable"


def read_note(path):
    try:
        return Note(Path(path))
    except (OSError, ValueError, UnicodeDecodeError):
        return None


def project_root(note_path):
    try:
        text = Path(note_path).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None
    m = re.match(r"^---\n.*?\n---\n(.*)$", text, re.DOTALL)
    found = REC.PROJECT_ROOT_RE.search(m.group(1) if m else text)
    if not found:
        return None
    root = os.path.abspath(expand(found.group(1).strip()))
    return root if os.path.isdir(root) else None


def shape_of(note_path):
    """A rollout note's Shape, read as close-score.py reads it (reconcile-rollout.py's Note and _shape): `serial` or
    `parallel`; a note Note cannot read is parallel."""
    note = read_note(note_path)
    return REC._shape(note) if note is not None else "parallel"


def create(path, text, dry_run):
    """A new note by exclusive create (never over a file). Exit 2 when the path exists, 1 when it cannot be written."""
    if dry_run:
        print("would create %s:\n%s" % (path, text))
        return
    try:
        with open(path, "x", encoding="utf-8") as f:
            f.write(text)
    except FileExistsError:
        raise Stop("path exists: %s (%s)" % (Path(path).stem, status_of(path)), 2)
    except OSError as e:
        raise Stop("cannot create %s: %s" % (path, e), 1)


# ---- the Watch reader ------------------------------------------------------------------------------------------

def watches(lines, rid, until_ms=None):
    """{watch id: state} by the Watch rule (the module docstring), for the Reflection `rid`. A Watch whose lines carry
    `ledgerClass` (the Time-lost ledger's) or `circling` (the circling detector's) counts readings, not rollouts: its
    unit is `readings` and its sightings the Reflections in the open cycle; any other's unit is `rollouts` and its
    sightings the cycle's distinct rollouts."""
    st = {}
    for d in lines:
        kind, wid = d.get("kind"), d.get("id")
        if kind not in ("watch", "watch-raised") or not isinstance(wid, str):
            continue
        w = st.setdefault(wid, {"id": wid, "cycles": [], "first": None, "rule": None, "shape": None, "lastTs": None,
                                "ledgerClass": None, "circling": None})
        cyc = w["cycles"][-1] if w["cycles"] else None
        if kind == "watch":
            if isinstance(d.get("ledgerClass"), str):
                w["ledgerClass"] = d["ledgerClass"]
            if isinstance(d.get("circling"), str):
                w["circling"] = d["circling"]
            rollouts = [x for x in d.get("rollouts") or [] if isinstance(x, str)]
            count = d.get("count") if isinstance(d.get("count"), int) else 1
            if cyc is None or cyc["closedBy"] is not None:
                cyc = {"byRef": {}, "closedBy": None}
                w["cycles"].append(cyc)
            cyc["byRef"][d.get("reflection")] = (set(rollouts), count)
            if w["first"] is None:
                w["first"] = d.get("reflection")
            w["rule"], w["shape"] = d.get("rule"), d.get("shape")
            t = _ts(d)
            if t is not None:
                w["lastTs"] = max(w["lastTs"] or t, t)
        elif cyc is not None and cyc["closedBy"] is None:
            cyc["closedBy"] = (d.get("reflection"), d.get("via"))
    out = {}
    for wid, w in st.items():
        if not w["cycles"]:
            continue
        cyc = w["cycles"][-1]
        rollouts = set()
        for s, _n in cyc["byRef"].values():
            rollouts |= s
        prior = [c for c in w["cycles"] if c["closedBy"] is not None]
        last_closed = prior[-1]["closedBy"] if prior else None
        open_ = cyc["closedBy"] is None
        readings = w["ledgerClass"] is not None or w["circling"] is not None
        sightings = len(cyc["byRef"]) if readings else len(rollouts)
        out[wid] = {
            "id": wid, "rule": w["rule"], "shape": w["shape"], "open": open_,
            "closedBy": None if open_ else {"reflection": cyc["closedBy"][0], "via": cyc["closedBy"][1]},
            "rollouts": sorted(rollouts), "count": sum(n for _s, n in cyc["byRef"].values()),
            "unit": "readings" if readings else "rollouts", "sightings": sightings, "ledgerClass": w["ledgerClass"],
            "circling": w["circling"],
            "sighted": rid in cyc["byRef"], "recurring": open_ and sightings >= 2 and rid in cyc["byRef"],
            "stale": bool(until_ms is not None and w["lastTs"] is not None and until_ms - w["lastTs"] > STALE_DAYS * DAY_MS),
            "new": w["first"] == rid, "declinedBefore": bool(last_closed and last_closed[1] == "declined"),
            "lastSeen": fmt(w["lastTs"]) if w["lastTs"] is not None else None,
        }
    return out


def _ts(d):
    try:
        return SCORE.to_ms(d.get("ts"))
    except Exception:
        return None


# The checker went live (p39-13, A3): ~/.agents took fresh-review's checker at 2026-11-02 19:19:18 +11:00 (its reflog,
# 1a8c088), so a round reviewed before it was judged by no checker, whatever its line carries.
CHECKER_LIVE = "2026-11-02T08:19:18Z"


def _count(v):
    """A review-round count (an int >= 0, never a bool), else None: unknown."""
    return v if isinstance(v, int) and not isinstance(v, bool) and v >= 0 else None


def _known(rows, k):
    """The known counts of key k over rows, in their order."""
    return [v for v in (_count(d.get(k)) for d in rows) if v is not None]


def _total(rows, k):
    """The sum of key k's known counts over rows, or None when no row carries one."""
    vs = _known(rows, k)
    return sum(vs) if vs else None


# ---- the Note overlaps (ADR 0067 d6) -----------------------------------------------------------------------------

OVERLAP_CANNOT = (
    "a script's or shell write, or a Codex Leg's, passes no hook: no Note overlap from it is seen",
    "two tasks of one rollout in one note are not warned (another run is another rollout), nor is an edit by a session "
    "that is no run's task (an interactive session, a lead's own thread, a subagent a task agent spawns)",
)


def note_overlaps(ev, since, until, reflections):
    """(block, flags): the week's Note overlaps from overlaps.jsonl (the docstring's noteOverlaps rule). The block is
    None when the file cannot be read."""
    path = os.path.join(ev, RR.NOTE_OVERLAPS + ".jsonl")
    flags = []
    try:
        lines, skipped = SCORE.read_lines(path)
    except FileNotFoundError:
        lines, skipped = [], 0
    except OSError as e:
        return None, ["noteOverlaps: %s.jsonl cannot be read (%s): no Note overlap read" % (RR.NOTE_OVERLAPS, e)]
    if skipped:
        flags.append("noteOverlaps: %s.jsonl: %d line(s) did not parse: skipped" % (RR.NOTE_OVERLAPS, skipped))
    mine = [(t, d) for t, _n, d in lines if d.get("kind") == "note-overlap"]

    def run_of(rollout, task):
        return {"rollout": rollout if isinstance(rollout, str) else None, "task": task if isinstance(task, str) else None}

    groups = {}
    for t, d in mine:
        if not since <= t <= until:
            continue
        note = d.get("note") if isinstance(d.get("note"), str) else ""
        runs = sorted([run_of(d.get("rollout"), d.get("task")), run_of(d.get("holderRollout"), d.get("holderTask"))],
                      key=lambda r: (r["rollout"] or "", r["task"] or ""))
        key = (note, tuple((r["rollout"], r["task"]) for r in runs))
        g = groups.setdefault(key, {"note": note, "runs": runs, "warnings": 0, "first": t, "last": t})
        g["warnings"] += 1
        g["first"], g["last"] = min(g["first"], t), max(g["last"], t)
    overlaps = [dict(g, first=fmt(g["first"]), last=fmt(g["last"]))
                for g in sorted(groups.values(), key=lambda g: (g["first"], g["note"]))]
    warnings = sum(g["warnings"] for g in overlaps)
    previous = None
    prev = [d for d in reflections if d.get("kind") == "reflection"]
    if prev:
        ps, pu = _ts({"ts": prev[-1].get("since")}), _ts({"ts": prev[-1].get("until")})
        if ps is not None and pu is not None:
            previous = {"since": fmt(ps), "until": fmt(pu), "warnings": sum(1 for t, _d in mine if ps <= t <= pu)}
    block = {"warnings": warnings, "overlaps": overlaps,
             "notes": sorted({g["note"] for g in overlaps}),
             "rollouts": sorted({r["rollout"] for g in overlaps for r in g["runs"] if r["rollout"]}),
             "none": warnings == 0, "previous": previous}
    return block, flags


def master_runs(ev, since, until):
    """(block, flags): the week's master-run lines from master-runs.jsonl (the docstring's masterRuns rule). The block
    is None when the file cannot be read, {repos: []} when there is none."""
    path = os.path.join(ev, RR.MASTER_RUNS + ".jsonl")
    try:
        lines, skipped = SCORE.read_lines(path, kinds=("master-run",))
    except FileNotFoundError:
        return {"repos": []}, []
    except OSError as e:
        return None, ["masterRuns: %s.jsonl cannot be read (%s): no master run read" % (RR.MASTER_RUNS, e)]
    flags = ["masterRuns: %s.jsonl: %d line(s) did not parse: skipped" % (RR.MASTER_RUNS, skipped)] if skipped else []
    seen, repos = set(), {}
    for _t, _n, d in lines:
        key = RR.master_key(d)
        if key in seen:
            continue   # run_record's rule: the first line per key
        seen.add(key)
        at = _ts({"ts": d.get("at")})
        if at is None or not since <= at <= until or not isinstance(d.get("repo"), str):
            continue   # a line is placed by its `at`, never its ts
        g = repos.setdefault(d["repo"], {"repo": d["repo"], "red": set(), "breaks": 0, "filed": 0, "healed": 0,
                                         "publisherReds": 0, "unconfirmed": 0, "rerunPasses": 0, "blips": 0,
                                         "greens": 0, "trails": [], "trailFloors": 0, "unproven": 0,
                                         "first": at, "last": at})
        g["first"], g["last"] = min(g["first"], at), max(g["last"], at)
        out = d.get("outcome")
        if out in ("red", "unconfirmed"):
            g["red"].add(d.get("runId"))
        if out == "red":
            g["breaks"] += bool(d.get("newSuites"))
            g["filed"] += bool(d.get("followup"))
            g["healed"] += d.get("healed") is True
            g["publisherReds"] += d.get("redKind") == "publisher"
        elif out == "unconfirmed":
            g["unconfirmed"] += 1
        elif out == "rerun-pass":
            g["rerunPasses"] += 1
            g["blips"] += d.get("publisherOnly") is True
        elif out == "green":
            g["greens"] += 1
            g["trailFloors"] += d.get("trailFloor") is True
            if isinstance(d.get("trailMinutes"), int) and not isinstance(d.get("trailMinutes"), bool):
                g["trails"].append(d["trailMinutes"])
        elif out == "unproven":
            g["unproven"] += 1
    block = []
    for repo in sorted(repos):
        g, trails = repos[repo], repos[repo]["trails"]
        row = {"repo": repo, "redRuns": len(g["red"])}
        row.update({k: g[k] for k in ("breaks", "filed", "healed", "publisherReds", "unconfirmed", "rerunPasses",
                                      "blips", "greens")})
        row["trailMinutes"] = {"median": statistics.median(trails), "max": max(trails)} if trails else None
        row.update(trailFloors=g["trailFloors"], unproven=g["unproven"], first=fmt(g["first"]), last=fmt(g["last"]))
        block.append(row)
    return {"repos": block}, flags


# ---- the Slow tier's return (p54-18, ADR 0084 Decided for you 2) ------------------------------------------------

SLOW_UNION_CANNOT = ("slowTier: a streak in which one PR edited a SLOW suite and another, whose check left it out, "
                     "broke it is not counted (the union of the streak's merges)")
SLOW_SELECTOR_CANNOT = ("slowTier: whether a streak's merges selected a suite is read with the checkout's "
                        "tests/lib/fast-tier.py and map at selectorAt, never as they stood at the break: a reach "
                        "gained since counts a break its check never selected, one lost since drops a break it did")


def slow_entries(text):
    """The SLOW entries of a tests/fast-tier.map text: the words after a `SLOW` head, before any `#`, as fast-tier.py's
    parse_map reads a line. RETURNED needs no read here: a suite both SLOW and RETURNED fails check (j)."""
    out = set()
    for line in (text or "").split("\n"):
        words = line.partition("#")[0].split()
        if words and words[0] == "SLOW":
            out.update(words[1:])
    return out


def read_selection(selector, paths, genv):
    """(kind, entries, why) of one `fast-tier.py select --paths <paths>` run of the checkout's own selector:
    ("FULL", None, None) when it prints FULL (every suite selected), ("FAST", {entries}, None) for a FAST list, else
    (None, None, why): a non-zero exit, a timeout or any other first line, never read as "not selected"."""
    rc, out, err = run([sys.executable, selector, "select", "--paths"] + list(paths), GIT_TIMEOUT, genv)
    head = out.split("\n")
    if rc == 0 and head[0].startswith("FULL\t"):
        return "FULL", None, None
    if rc == 0 and head[0].startswith("FAST\t"):
        return "FAST", {x for x in head[1:] if x}, None
    return None, None, first_line(err or out)


def slow_tier(ev, until, checkout, genv):
    """(block, flags, cannot): the Slow tier's return reading over master-runs.jsonl (the docstring's slowTier rule),
    four weeks wide by design. The block is None when the file or the checkout cannot be read."""
    since = until - SLOW_RETURN_DAYS * DAY_MS
    block = {"since": fmt(since), "until": fmt(until), "repo": None, "checkout": checkout, "selectorAt": None,
             "breaks": [], "suites": [], "returns": [], "unread": 0}
    flags, cannot = [], []
    path = os.path.join(ev, RR.MASTER_RUNS + ".jsonl")
    try:
        lines, _skipped = SCORE.read_lines(path, kinds=("master-run",))   # a torn line is masterRuns' flag alone
    except FileNotFoundError:
        return block, flags, cannot
    except OSError as e:
        return None, ["slowTier: %s.jsonl cannot be read (%s): no break read" % (RR.MASTER_RUNS, e)], cannot
    seen, cands = set(), []
    for _t, n, d in lines:
        key = RR.master_key(d)
        if key in seen:
            continue   # run_record's rule: the first line per key
        seen.add(key)
        news = d.get("newSuites")
        if d.get("outcome") != "red" or not isinstance(news, list) or not news or not isinstance(d.get("since"), str) \
                or not d["since"] or not isinstance(d.get("repo"), str) or not isinstance(d.get("sha"), str):
            continue   # a break is a red line with newSuites and a since: the writer's own definition
        at = _ts({"ts": d.get("at")})
        if at is None or not since <= at <= until:
            continue   # placed by its `at`, never its ts, in the four weeks to until
        names = [x for x in news if isinstance(x, str) and SLOW_CANDIDATE_RE.match(x)]
        if names:
            cands.append((at, n, d, names))
    if not cands:
        return block, flags, cannot   # no candidate: no git read, no selector run
    rc, out, err = run(["git", "-C", checkout, "rev-parse", "--show-toplevel", "HEAD"], GIT_TIMEOUT, genv)
    got = [x for x in out.split("\n") if x]
    if rc != 0 or len(got) != 2:
        return None, ["slowTier: no checkout to read (%s)" % first_line(err or out)], cannot
    top, head = got
    if os.path.realpath(top) != os.path.realpath(checkout):
        why = "%s is not a work tree's toplevel: %s is" % (checkout, top)
        return None, ["slowTier: no checkout to read (%s)" % why], cannot
    try:
        repo = RS._origin_slug(checkout)
    except RS.SettingsError as e:
        return None, ["slowTier: no checkout to read (%s)" % e], cannot
    if not repo:
        return None, ["slowTier: no checkout to read (%s has no GitHub origin)" % checkout], cannot
    block.update(repo=repo, selectorAt=head)
    selector = os.path.join(checkout, SELECTOR)
    maps, sels, rows, unread = {}, {}, [], 0
    for at, _n, d, names in sorted(cands, key=lambda c: (c[0], c[1])):
        if d["repo"].lower() != repo.lower():
            continue   # another repo's break: this checkout cannot read it
        rid, since_sha, sha = d.get("runId"), d["since"], d["sha"]
        total = d.get("newSuitesTotal")
        if isinstance(total, int) and not isinstance(total, bool) and total > len(d["newSuites"]):
            flags.append("slowTier: run %s's newSuites were cut (%d of %d): read from the line alone"
                         % (rid, len(d["newSuites"]), total))
        diff = None
        if SHA_RE.match(since_sha) and SHA_RE.match(sha):
            rc, out, _err = run(["git", "-C", checkout, "diff", "-z", "--no-renames", "--name-only", since_sha, sha,
                                 "--"], GIT_TIMEOUT, genv)
            if rc == 0:
                diff = [x for x in out.split("\0") if x]
        if diff is None:
            unread += 1
            flags.append("slowTier: run %s's commits are not in %s (fetch it): its break unread" % (rid, checkout))
            continue
        if sha not in maps:
            rc, out, _err = run(["git", "-C", checkout, "show", "%s:%s" % (sha, SLOW_MAP)], GIT_TIMEOUT, genv)
            maps[sha] = slow_entries(out) if rc == 0 else set()   # no map at the head: nothing was SLOW then
        changed = set(diff)
        per = [(x, x in maps[sha], x in changed) for x in names]
        kind = entries = None
        if any(then and not edited for _x, then, edited in per):
            if (since_sha, sha) not in sels:   # one selector run per (since, sha)
                sels[(since_sha, sha)] = read_selection(selector, diff, genv)
            kind, entries, why = sels[(since_sha, sha)]
            if kind is None:
                unread += 1
                flags.append("slowTier: run %s's selection cannot be read (%s): its break unread" % (rid, why))
                continue
        for x, then, edited in per:
            selected = (kind == "FULL" or x in entries) if then and not edited else None
            rows.append({"suite": x, "at": fmt(at), "runId": rid, "attempt": d.get("attempt"), "sha": sha,
                         "since": since_sha, "prs": d.get("prs"), "prsTotal": d.get("prsTotal"),
                         "followup": d.get("followup"), "rollout": d.get("rollout"), "slowThen": then, "edited": edited,
                         "selected": selected, "selection": kind if selected is not None else None,
                         "counts": bool(then and not edited and selected)})
    try:
        with open(os.path.join(checkout, SLOW_MAP), encoding="utf-8") as f:
            now = slow_entries(f.read())
    except OSError:
        now = set()
    suites = []
    for x in sorted({r["suite"] for r in rows if r["slowThen"]}):
        reds = len({r["since"] for r in rows if r["suite"] == x and r["counts"]})   # streaks, never runs
        suites.append({"suite": x, "reds": reds, "slowNow": x in now,
                       "returns": reds >= SLOW_RETURN_REDS and x in now})
    block.update(breaks=rows, suites=suites, returns=[g["suite"] for g in suites if g["returns"]], unread=unread)
    if rows:
        cannot.append(SLOW_UNION_CANNOT)
    if any(v[0] is not None for v in sels.values()):
        cannot.append(SLOW_SELECTOR_CANNOT)
    return block, flags, cannot


# ---- the smoke escapes (p64-8, ADR 0088 d6) ----------------------------------------------------------------------

SMOKE_CANNOT = (
    "smokeEscapes: a walker's escape (a `**` ALSO test) is counted in walkers, but the record does not say whether "
    "the Mac skipped the walker (a content-only diff, ADR 0088 d3's cost) or ran it green (an add) before a red on "
    "ubuntu alone",
    "smokeEscapes: a direct-tier escape attributed to an edited hub may instead be the budget's cut: a carrier the "
    "direct tier dropped may have reached the test too",
    "smokeEscapes: a hub reached through a carrier two deep is in no selection's hubs: its escapes are unattributed",
    "smokeEscapes: a red on ubuntu alone, of a test the Mac ran green, reads as an escape: the widen task's check "
    "before its act tells them apart",
    "smokeEscapes: attribution reads the checkout's tests/fast-tier.map as it is now, never as it stood at the verify",
)


def smoke_escapes(records, since, until, checkout, genv):
    """(block, flags, cannot): the smoke escapes (the docstring's smokeEscapes rule): check-red lines held by their ts
    in [since, until], each joined, as an attribute, to a green Mac verify of its sha from any record at any time. The
    block is None when the checkout or its hubs cannot be read."""
    block = {"since": fmt(since), "until": fmt(until), "repo": None, "checkout": checkout, "escapes": [],
             "byReach": {r: 0 for r in SMOKE_REACHES}, "hubs": [], "widen": [], "unattributed": 0, "walkers": 0,
             "unmatched": 0}
    flags, cannot = [], []
    reds, greens = {}, {}   # sha -> (ms, n, slug, its first check-red line); sha -> (ms, its newest Mac selection)
    for slug, lines in sorted(records.items()):
        dirty = {d.get("suite") for _t, _n, d in lines if d.get("kind") == "suite-started" and d.get("dirty") is True}
        for t, n, d in lines:
            sha = d.get("sha")
            if not isinstance(sha, str):
                continue
            if d.get("kind") == "check-red" and since <= t <= until and (sha not in reds or (t, n) < reds[sha][:2]):
                reds[sha] = (t, n, slug, d)
            sel = d.get("selection")
            if d.get("kind") == "suite-ended" and d.get("outcome") == "green" and isinstance(sel, dict) \
                    and sel.get("reach") in SMOKE_REACHES and d.get("suite") not in dirty \
                    and (sha not in greens or t >= greens[sha][0]):
                greens[sha] = (t, sel)
    if not reds:
        return block, flags, cannot   # no red in the window: no checkout read
    try:
        repo = RS._origin_slug(checkout)
    except RS.SettingsError as e:
        return None, ["smokeEscapes: no checkout to read (%s)" % e], cannot
    if not repo:
        return None, ["smokeEscapes: no checkout to read (%s has no GitHub origin)" % checkout], cannot
    block["repo"] = repo
    matched = []
    for sha, (t, _n, slug, d) in sorted(reds.items(), key=lambda kv: kv[1][:2]):
        if str(d.get("repo") or "").lower() != repo.lower():
            continue   # another repo's red: this checkout's map cannot read it
        if sha not in greens:
            block["unmatched"] += 1
            continue
        matched.append((sha, t, slug, d, greens[sha][1]))
    if not matched:
        return block, flags, cannot
    rc, out, err = run([sys.executable, os.path.join(checkout, SELECTOR), "hubs"], GIT_TIMEOUT, genv)
    try:
        got = json.loads(out) if rc == 0 else None
    except ValueError:
        got = None
    if not isinstance(got, dict) or not isinstance(got.get("hubs"), dict) or not isinstance(got.get("walkers"), list):
        return None, ["smokeEscapes: the checkout's hubs cannot be read (%s)" % first_line(err or out)], cannot
    hubs = {h: (set(v.get("hub") or []), set(v.get("smoke") or [])) for h, v in got["hubs"].items()
            if isinstance(v, dict)}
    walkers = set(got["walkers"])
    per, gone = {}, set()
    for sha, t, slug, d, sel in matched:
        named = [h for h in sel.get("hubs") or [] if isinstance(h, str)]
        gone.update(h for h in named if h not in hubs)
        failing = sorted({x for x in d.get("failing") or [] if isinstance(x, str)})
        attributed = {}
        for x in failing:
            owners = [h for h in named if h in hubs and x in hubs[h][0] and x not in hubs[h][1]]
            for h in owners:
                attributed.setdefault(h, []).append(x)
                per.setdefault(h, (set(), set()))[0].add(sha)
                per[h][1].add(x)
            block["unattributed"] += 0 if owners else 1
            block["walkers"] += 1 if x in walkers else 0
        block["byReach"][sel["reach"]] += 1
        block["escapes"].append({"sha": sha, "at": fmt(t), "pr": d.get("pr"), "rollout": d.get("rollout") or slug,
                                 "task": d.get("task"), "reach": sel["reach"], "failing": failing,
                                 "attributed": attributed})
    block["hubs"] = [{"hub": h, "escapes": len(shas), "tests": sorted(tests),
                      "widen": len(shas) >= SMOKE_WIDEN_ESCAPES} for h, (shas, tests) in sorted(per.items())]
    block["widen"] = [g["hub"] for g in block["hubs"] if g["widen"]]
    cannot.extend(SMOKE_CANNOT)
    for h in sorted(gone):
        cannot.append("smokeEscapes: %s, a hub a verify's selection names, has no HUB line in today's map: the tests "
                      "it held are unattributed" % h)
    return block, flags, cannot


# ---- span ------------------------------------------------------------------------------------------------------

class Span:
    def __init__(self, a):
        self.a = a
        self.flags, self.cannot = [], []
        self.vault = Vault(a.tasks_dir)
        self.out_dir = os.path.dirname(os.path.abspath(expand(a.out)))
        self.origins = {}
        self.families = {}  # the Escapes sweep's Project-root families (ADR 0064): root -> its in-place twin, or itself
        self.genv = git_env()
        self.grade_log = None  # grades.py's Log, read once in run()
        self.ledger_lines = {}  # {slug: the record's LEDGER_KINDS lines}, kept by records() for the Time-lost ledger
        self.quiet_origins = {}  # the attention ledger's origins (attention.py's repo labels): never flagged
        self.folded = set()     # the records --fold folded: the ledger re-reads them, journals and all
        self._whole = None      # whole(), read once: the arms, the ledger and the attention ledger share it
        self.ceiling_now = None  # arms()'s resolved Fable ceilings (p46-10), read again by ceilings()
        # slowTier's checkout (p54-18): --checkout, else the engine's own tree (a snapshot is a linked worktree of the
        # Primary, so it shares the fetched objects and carries the selector)
        self.checkout = os.path.abspath(expand(a.checkout)) if getattr(a, "checkout", None) else os.path.dirname(SKILLS)

    def flag(self, text):
        if text not in self.flags:
            self.flags.append(text)

    def cannot_show(self, text):
        if text not in self.cannot:
            self.cannot.append(text)

    def origin(self, root):
        if root is None:
            return None
        if root not in self.origins:
            try:
                self.origins[root] = RS._origin_slug(root)
            except RS.SettingsError as e:
                self.flag("%s: no origin read (%s)" % (root, e))
                self.origins[root] = None
        return self.origins[root]

    def family(self, root):
        """A Project root's family for the Escapes sweep (ADR 0064): its in-place twin (`self-rollout-check.sh --in-place`,
        memoised) when the root is in a rollout clone, else the root itself. A repo's default clone and a second project's
        clone of it are one family, so they raise no `Project roots` flag between them."""
        if root not in self.families:
            fam = root
            try:
                p = subprocess.run(["bash", SELF_ROLLOUT_SH, "--in-place", root], capture_output=True, text=True,
                                   timeout=60, stdin=subprocess.DEVNULL)
                if p.returncode == 0 and p.stdout.strip():
                    fam = p.stdout.strip()
            except (OSError, subprocess.SubprocessError):
                pass
            self.families[root] = fam
        return self.families[root]

    def quiet_origin(self, root):
        """A directory's origin (owner/name) for the attention ledger, or None: a cwd with no origin is no fault."""
        if root not in self.quiet_origins:
            try:
                self.quiet_origins[root] = RS._origin_slug(root)
            except RS.SettingsError:
                self.quiet_origins[root] = None
        return self.quiet_origins[root]

    # -- the window ---------------------------------------------------------------------------------------------

    def window(self, reflections):
        now = to_ms(self.a.now, "--now") if self.a.now else now_ms()
        until = to_ms(self.a.until, "--until") if self.a.until else now
        if until > now:
            self.flag("--until %s is in the future: clamped to now (%s)" % (fmt(until), fmt(now)))
            until = now
        prev = [d for d in reflections if d.get("kind") == "reflection"]
        if self.a.since:
            since = to_ms(self.a.since, "--since")
        elif prev and _ts({"ts": prev[-1].get("until")}) is not None:
            since = _ts({"ts": prev[-1].get("until")})
        else:
            since = until - 7 * DAY_MS
        if since > until:
            raise Stop("--since %s is after --until %s" % (fmt(since), fmt(until)), 2)
        return since, until, (prev[-1].get("id") if prev else None)

    # -- the records ----------------------------------------------------------------------------------------------

    def records(self, ev):
        """{slug: [(ms, n, line)]} for every non-reserved record in the events directory, the time-lost ledger's lines
        dropped (p29-10, score.py's LEDGER_KINDS): the one read every consumer shares (the in-window test, friction, the
        Escapes sweep's newest root, grades.py's episodes), so none of them reads differently with or without one. The
        dropped lines are kept apart in self.ledger_lines, read once, for the Time-lost ledger alone (p29-11)."""
        out = {}
        try:
            names = sorted(os.listdir(ev))
        except FileNotFoundError:
            self.flag("no events directory at %s: no rollout read" % ev)
            return out
        except OSError as e:
            raise Stop("cannot list the events directory %s: %s" % (ev, e), 1)
        reserved = {r + ".jsonl" for r in RR.RESERVED}
        for name in names:
            if not name.endswith(".jsonl") or name in reserved:
                continue
            try:
                lines, skipped = SCORE.read_lines(os.path.join(ev, name))
            except OSError as e:
                self.flag("%s cannot be read (%s): skipped" % (name, e))
                self.cannot_show("record %s cannot be read: neither read nor swept" % name)
                continue
            if skipped:
                self.flag("%s: %d line(s) did not parse: skipped" % (name, skipped))
            out[name[:-6]] = [x for x in lines if x[2].get("kind") not in SCORE.LEDGER_KINDS]
            self.ledger_lines[name[:-6]] = [x for x in lines if x[2].get("kind") in SCORE.LEDGER_KINDS]
        return out

    def whole(self, ev, records):
        """{slug: every line} for the arms, the Time-lost ledger, the attention ledger and smokeEscapes (its suite lines
        are the ledger's kinds): each record's lines and its ledger lines, merged back in time then file order; a record
        --fold folded is read again, so its journals (and the role-call lines the fold wrote) are the fold's. Memoised:
        read once, after every read rollout's fold, and never changed by a reader."""
        if self._whole is not None:
            return self._whole
        out = {}
        for slug, lines in records.items():
            out[slug] = sorted(lines + self.ledger_lines.get(slug, []), key=lambda x: (x[0], x[1]))
        for slug in sorted(self.folded):
            try:
                out[slug], _skipped = SCORE.read_lines(os.path.join(ev, slug + ".jsonl"))
            except OSError as e:
                self.flag("ledger: %s.jsonl cannot be read again after its fold (%s): its pre-fold lines are read" % (slug, e))
        self._whole = out
        return out

    def live(self, slug):
        """Whether a rollout is live for the Time-lost ledger: its note (rollout_note()) is not archived and its status
        is none of ledger.py's CLOSED. A note-less record is not live."""
        note = self.vault.rollout_note(slug)
        if note is None or (note.parent.name == "Rollouts" and note.parent.parent.name == "Archive"):
            return False
        return str(status_of(note)).lower() not in LEDGER.CLOSED

    def serial(self, slug):
        """Whether a record is a serial chain's, for the Time-lost ledger (which leaves it out): its note (rollout_note(),
        archived or not) reads `shape: serial`, as shape_of() reads it."""
        note = self.vault.rollout_note(slug)
        return note is not None and shape_of(note) == "serial"

    # -- one read rollout -------------------------------------------------------------------------------------------

    def read_rollout(self, slug, lines, since, until, tunings_file):
        entry = {"rollout": slug, "mode": "read", "shape": "parallel", "note": None, "root": None, "repo": None,
                 "status": None, "closeLine": None, "score": None, "window": None, "partial": None, "headline": None,
                 "breached": [], "breachCounts": False, "binding": None, "proposals": [], "flags": [], "friction": [],
                 "laneTime": None}
        try:
            hit = TUNE.close_line(slug, path=tunings_file)
        except OSError as e:
            raise Stop("tunings.jsonl cannot be read: %s" % e, 1)
        except Exception as e:  # a record whose file name is no slug (run_record writes none)
            hit = None
            entry["flags"].append("no close line read (%s)" % e)
        if hit is not None:
            entry["closeLine"] = {"id": hit.get("id"), "close": hit.get("close")}
        note = self.vault.rollout_note(slug)
        if note is None:
            entry["flags"].append("no rollout note: scored by slug, never a knob candidate")
        else:
            entry["note"] = str(note)
            entry["status"] = status_of(note)
            archived = note.parent.name == "Rollouts" and note.parent.parent.name == "Archive"
            if hit is None and (archived or entry["status"] in ("done", "dropped")):
                entry["flags"].append("closed with no close line: no baseline")
                self.cannot_show("[[%s]] is closed (%s) with no close line: read this week, no baseline written"
                                 % (slug, "archived" if archived else entry["status"]))
            if shape_of(note) == "serial":
                return self.read_chain(entry, note, lines, since, until)
            entry["root"] = project_root(note)
            if entry["root"] is None:
                entry["flags"].append("no Project root: scored by slug, never a knob candidate")
        entry["repo"] = self.origin(entry["root"])
        if entry["root"] is not None and entry["repo"] is None:
            entry["flags"].append("no GitHub origin: never a knob candidate")
        settings = None
        if entry["root"] is not None:
            try:
                doc = RS.resolve(repo=entry["root"], path=expand(self.a.config) if self.a.config else None)
                settings = os.path.join(self.out_dir, "%s.settings.json" % slug)
                with open(settings, "w", encoding="utf-8") as f:
                    json.dump(doc, f)  # the CLI's own JSON
                entry["settingsFile"] = settings
            except RS.SettingsError as e:
                entry["flags"].append("rollout-settings refused (%s): scored without settings, never a knob candidate" % e)
                settings = None
            except OSError as e:
                raise Stop("cannot write %s: %s" % (settings, e), 1)
        if self.a.fold and note is not None:
            rc, _out, err = run([sys.executable, RECONCILE_PY, "fold-journals", "--rollout", str(note)], FOLD_TIMEOUT,
                                self.genv)
            if rc != 0:
                entry["flags"].append("fold-journals exited %s: %s" % (rc, first_line(err)))
            else:
                self.folded.add(slug)
        out = os.path.join(self.out_dir, "%s.score.json" % slug)
        argv = [sys.executable, SCORE_PY, "--rollout", slug, "--until", fmt(until), "--tasks-dir", str(self.vault.root),
                "--out", out]
        if note is not None:
            argv += ["--note", str(note)]
        if settings:
            argv += ["--settings", settings]
        if entry["repo"]:
            argv += ["--repo-slug", entry["repo"]]
        if entry["root"]:
            argv += ["--repo", entry["root"]]
        rc, _o, err = run(argv, SCORE_TIMEOUT, self.genv)
        sc = None
        if rc == 0:
            try:
                with open(out, encoding="utf-8") as f:
                    sc = json.load(f)
                entry["score"] = out
            except (OSError, ValueError) as e:
                entry["flags"].append("score.py wrote no readable score: %s" % e)
        else:
            entry["flags"].append("score.py exited %s: %s" % (rc, first_line(err)))
        if sc is not None:
            self.scored(entry, sc, since, until)
        self.friction(entry, lines, since, until)
        entry["laneTime"] = self.lane_time(slug, lines, since, until)
        for f in entry["flags"]:
            self.flag("[[%s]]: %s" % (slug, f))
        return entry, sc

    # -- the Integration lane's time (p29-13) -------------------------------------------------------------------------

    def lane_time(self, slug, lines, since, until):
        """The Integration lane's time in the window, from the `## Integration log` lines of the tasks this record names
        whose note links this rollout (`rollout:`, so a task carried on is read once, by the rollout it now belongs to):
        each line whose startedAt falls in [since, until] (a `-` startedAt places none). Its lane minutes are its
        active figure (`active=`, the wall less the stalls the Run record logged inside it), else its wall (`duration=`,
        a line from before p29-13 or one with `active=-`), through reconcile-rollout.py's log_minutes, the writer's own
        parse. {integrations,
        minutes (the lane time), wallMinutes, stalledMinutes (wall - active, where a line has both), wallOnly (lines read
        by their wall alone), unmeasured (lines with neither), lines[{task, startedAt, outcome, path, wall, active,
        lane}] in startedAt order}."""
        tasks = sorted({d["task"] for _t, _n, d in lines if isinstance(d.get("task"), str) and d["task"]})
        rows = []
        for task in tasks:
            p = self.vault.find(task)
            note = read_note(p) if p is not None else None
            if note is None or (REC._note_rollout(note) or "").lower() != slug.lower():
                continue
            for line in REC._log_lines(note):
                tok = REC._log_tokens(line)
                try:
                    at = SCORE.to_ms(tok["startedAt"])
                except Exception:  # `-` (no startedAt), or anything _stamp refuses: no place in a window
                    continue
                if not since <= at <= until:
                    continue
                m = REC.log_minutes(line)
                rows.append((at, task, {"task": task, "startedAt": tok["startedAt"], "outcome": tok["outcome"] or None,
                                        "path": tok.get("path") if tok.get("path") not in (None, "", "-") else None,
                                        "wall": m["wall"], "active": m["active"], "lane": m["lane"]}))
        rows.sort(key=lambda r: (r[0], r[1]))
        out = [r[2] for r in rows]
        return {"integrations": len(out), "minutes": sum(r["lane"] or 0 for r in out),
                "wallMinutes": sum(r["wall"] or 0 for r in out),
                "stalledMinutes": sum(r["wall"] - r["active"] for r in out if r["wall"] is not None and r["active"] is not None),
                "wallOnly": sum(1 for r in out if r["active"] is None and r["wall"] is not None),
                "unmeasured": sum(1 for r in out if r["lane"] is None), "lines": out}

    # -- one read serial chain (ADR 0040) -----------------------------------------------------------------------------

    def read_chain(self, entry, note, lines, since, until):
        """A `shape: serial` note: serial-score.py instead of fold-journals, the settings resolve and score.py (close-score's
        serial path), and the chain's friction from leg.py status beside the record's. Never a knob candidate."""
        slug = entry["rollout"]
        entry["shape"] = "serial"
        entry["chain"] = None
        entry["flags"].append(SERIAL_FLAG)
        out = os.path.join(self.out_dir, "%s.score.json" % slug)
        argv = [sys.executable, SERIAL_PY, "--rollout", str(note), "--tasks-dir", str(self.vault.root),
                "--until", fmt(until), "--out", out]
        rc, _o, err = run(argv, SCORE_TIMEOUT, self.genv)
        sc = None
        if rc == 0:
            try:
                with open(out, encoding="utf-8") as f:
                    sc = json.load(f)
                entry["score"] = out
            except (OSError, ValueError) as e:
                entry["flags"].append("serial-score.py wrote no readable score: %s" % e)
        else:
            entry["flags"].append("serial-score.py exited %s: %s" % (rc, first_line(err)))
        if sc is not None:
            self.scored(entry, sc, since, until)
            entry["proposals"] = []  # a serial score proposes nothing, and its line is never a baseline
            entry["chain"] = sc.get("chain")
        try:
            st = SERIAL.leg_status(str(note), str(self.vault.root), self.genv)
        except SERIAL.Unreadable as e:
            st = None
            entry["flags"].append("%s: no chain friction read" % e)
        if sc is None and st is not None:  # no score (a non-zero exit, say --until before Leg 1): status's own state
            entry["chain"] = st.get("chain")
        extra = self.chain_friction(slug, st, sc, lines, since, until) if st is not None else []
        self.friction(entry, lines, since, until, extra)
        for f in entry["flags"]:
            self.flag("[[%s]]: %s" % (slug, f))
        return entry, sc

    def chain_friction(self, slug, st, sc, lines, since, until):
        """A chain's own friction items, from leg.py status (`st`) and serial-score's escapes block (`sc`): each in-window
        `set aside` line (movedBy read from the record's acts and the Leg log's later claim), `halt cleared:` line (an
        ask), restart (serial-score's fold_restarts(): its `restart:` lines read as one), and each Escape the block's
        `fixes:` evidence dates in the window (window_escapes(): every one dated outside it is named in cannotShow)."""
        items = []

        def at_ms(stamp):
            try:
                return SCORE.to_ms(stamp)
            except Exception:  # a stamp leg.py printed raw that run_record's _stamp refuses
                self.flag("[[%s]]: a Leg-log stamp %r does not parse: skipped" % (slug, stamp))
                return None

        moves = []  # (ms, task, kind, leg) of every Leg-log claim, take and done: what picks a set-aside task back up
        for g in st.get("legs") or []:
            for kind in ("claimed", "took", "done"):
                for e in g.get(kind) or []:
                    t = at_ms(e.get("at"))
                    if t is not None and e.get("task"):
                        moves.append((t, e["task"].lower(), kind, g.get("n")))
        moves.sort(key=lambda m: m[0])
        for g in st.get("legs") or []:
            for e in g.get("setAside") or []:
                t = at_ms(e.get("at"))
                if t is None or not since <= t <= until or not e.get("task"):
                    continue
                moved, mover = self.chain_moved_by(lines, moves, e["task"], t, until)
                wait = e.get("status") == "open" and isinstance(e.get("waitsOn"), list)
                if wait and moved == "unrecorded":
                    moved = "wait-landed"   # a named wait moves on when what it waits on lands: the design, no act
                item = {"kind": "set-aside", "rollout": slug, "task": e["task"], "at": fmt(t), "leg": g.get("n"),
                        "stage": SERIAL_STAGES.get(e.get("status"), "block"), "status": e.get("status"),
                        "reasonClass": None, "setAsideAt": "leg", "taskNote": self.task_note(e["task"]),
                        "movedBy": moved, "mover": mover, "explainedIn": None}
                if wait:
                    item["waitsOn"] = list(e["waitsOn"])
                items.append(item)
        took, halted = {}, {}
        for g in st.get("legs") or []:
            for e in g.get("took") or []:
                took.setdefault(e.get("from"), e.get("task"))
            if g.get("outcome") == "halted":  # its close line, `halted: <reason>`: what the trace starts from
                halted[g.get("n")] = (g.get("closed") or "").split(":", 1)[-1].strip() or None
        for c in st.get("haltCleared") or []:
            t = at_ms(c.get("at"))
            if t is None or not since <= t <= until:
                continue
            detail = "Leg %s's halt cleared: %s" % (c.get("leg"), c.get("reason"))
            item = self.ask(slug, took.get(c.get("leg")), t, "haltCleared", detail)
            item["halted"] = halted.get(c.get("leg"))
            items.append(item)
        for r in SERIAL.fold_restarts(st, until, at_ms):  # one per restart, never per line: its first line's stamp
            if not since <= r["at"] <= until:
                continue
            items.append({"kind": "restart", "rollout": slug, "task": None, "at": fmt(r["at"]), "leg": r["leg"],
                          "how": r["how"], "started": r["started"], "manual": r["manual"], "session": r["session"],
                          "began": fmt(r["began"]) if r["began"] is not None else None})
        block = (sc or {}).get("escapes") if isinstance((sc or {}).get("escapes"), dict) else None
        if block:
            dates = self.dates(None, block)  # fixes: only (no repo), so no git is read
            esc = []
            for tk in block.get("tasks") or []:
                for ev in tk.get("evidence") or []:
                    day, undated = dates.get(self.ev_key(ev), (None, False))
                    item = {"kind": "escape", "rollout": slug, "task": tk.get("task"), "source": ev.get("source"),
                            "at": day, "inWindow": self.in_window(day, since, until), "evidence": ev}
                    if undated:
                        item["undated"] = True
                    esc.append(item)
            items.extend(self.window_escapes(slug, esc, since, until))
        return items

    def window_escapes(self, slug, items, since, until, landed=None):
        """A read rollout's escape items dated in the window (inWindow): the ones its friction lists, never the rest (the
        module docstring's escape items: a reading holds only its window's rows). One cannotShow line names some of the
        rest, in the items' order. With `landed` ({task: its landing ms}, the sweep's), only the lost ones: those on a
        task landed in [since, until] that are not dated after until, which no reading's friction lists; every other
        one is an earlier or later reading's. Without it (a chain's: serial-score's block reads every chain task, so
        no landing decides which week reaches one), every one, most of them counted in another week's friction."""
        rest = [x for x in items if not x["inWindow"]]
        if landed is None:
            what = "dated outside the window, every one: most are another week's friction, one dated in a week that " \
                   "did not read the chain is in none"
        else:
            rest = [x for x in rest if since <= landed.get(x["task"], -1) <= until and not self.after(x["at"], until)]
            what = "on a task landed in the window, dated before it or undated: in no week's friction"
        if rest:
            self.cannot_show("[[%s]]: %d Escape(s) %s: %s" % (
                slug, len(rest), what, ", ".join("%s %s" % (x["task"], x["at"] or "no date") for x in rest)))
        return [x for x in items if x["inWindow"]]

    @staticmethod
    def chain_moved_by(lines, moves, task, at, until):
        """(movedBy, mover) of a chain's set-aside at `at` (ms): the first act on the task in the record after it (its
        kind, a hand-back with its via; `gate-signed (standing)` for the standing approval's, `gate-signed (upkeep)`
        for Chorus's Upkeep's, and `gate-signed (stops-pass)`, `answer-recorded (stops-pass)` and `handed-back
        (stops-pass)` for a Stops pass's (p71-4: score.py's stops_answer names its answer; p72-1: stops_hand_back its
        hand-back of a sign-in row), none of them his), when it comes before the end of the
        minute of the Leg log's next
        claim, take or done of the task (a Leg-log stamp floors to its minute and a record act is ms, so an act in that
        minute came first: legs.md signs a gate, then claims, serial-score.py's done + 60 s rule); `unrecorded` with
        mover {kind, at, leg} when a Leg picked the task up with no act before it; else None."""
        key = task.lower()
        pick = next((m for m in moves if m[0] > at and m[1] == key and m[0] <= until), None)
        for t, _n, d in lines:
            if t <= at:
                continue
            if t > until or (pick is not None and t >= pick[0] + MINUTE_MS):
                break
            if str(d.get("task") or "").lower() != key or d.get("kind") not in SERIAL_MOVERS:
                continue
            if d["kind"] == "gate-signed" and d.get("standing") is True:
                return "gate-signed (standing)", None
            if d["kind"] == "gate-signed" and d.get("by") == "upkeep":
                return "gate-signed (upkeep)", None
            if d["kind"] == "gate-signed" and d.get("by") == "stops-pass":
                return "gate-signed (stops-pass)", None
            if d["kind"] == "answer-recorded" and SCORE.stops_answer(d):
                return "answer-recorded (stops-pass)", None
            if d["kind"] == "handed-back" and SCORE.stops_hand_back(d):
                return "handed-back (stops-pass)", None
            if d["kind"] == "handed-back":
                return "handed-back (via %s)" % d.get("via"), None
            return d["kind"], None
        if pick is not None:
            return "unrecorded", {"kind": pick[2], "at": fmt(pick[0]), "leg": pick[3]}
        return None, None

    def scored(self, entry, sc, since, until):
        w = sc.get("window") or {}
        entry["window"] = w
        entry["partial"] = w.get("partial") is True
        h = sc.get("headline") or {}
        entry["headline"] = {k: h.get(k) for k in ("handsOffRate", "quality", "reviewChurn", "throughput")}
        entry["breached"] = sorted(k for k, v in (sc.get("guardrails") or {}).items() if isinstance(v, dict) and v.get("breached"))
        end = _ts({"ts": w.get("activeEnd")}) if w.get("activeEnd") else None
        entry["breachCounts"] = bool(not entry["partial"] and end is not None and since <= end <= until)
        if entry["breached"] and entry["partial"]:
            entry["flags"].append("a breach on a partial window (%s): reported, not counted" % ", ".join(entry["breached"]))
        entry["binding"] = (sc.get("binding") or {}).get("constraint")
        knob_ok = entry["repo"] is not None and entry["note"] is not None and entry.get("settingsFile") is not None \
            and isinstance(sc.get("repo"), str)
        for p in sc.get("proposals") or []:
            if not isinstance(p, dict) or not isinstance(p.get("direction"), int) or not isinstance(p.get("key"), str):
                continue
            q = dict(p)
            q["knob_key"] = RR.knob_key(sc["repo"], p["key"], str(p.get("rule")), p["direction"]) if knob_ok else None
            entry["proposals"].append(q)

    # -- friction ---------------------------------------------------------------------------------------------------

    def task_note(self, task):
        p = self.vault.find(task) if task else None
        return str(p) if p else None

    def friction(self, entry, lines, since, until, extra=()):
        """The friction items of one read rollout: the record's, then `extra` (a chain's own, chain_friction()), then
        its note's repair lines; every unrecorded set-aside among them gets its explainedIn and a cannotShow line."""
        slug, items = entry["rollout"], entry["friction"]
        # ask: straight from the record, for every task, landed or not (score.py's handsOff lists landed tasks only):
        # each human act line (score.py's human_act) and each hold a hold-started opens (paired as score.py pairs them)
        holding = set()
        for t, _n, d in lines:
            if t > until:
                break
            kind = d.get("kind")
            task = d.get("task") if isinstance(d.get("task"), str) else None
            hold = d.get("hold") if isinstance(d.get("hold"), str) else None
            inside = since <= t
            if kind == "hold-started" and hold in HOLD_ASKS:
                if (hold, task) not in holding:
                    holding.add((hold, task))
                    if inside:
                        items.append(self.ask(slug, task, t, *HOLD_ASKS[hold]))
            elif kind == "hold-ended":
                holding.discard((hold, task))
            elif kind == "lane-freed" and task:
                holding.discard(("merge", task))
            elif kind == "carried" and task and d.get("rollout") == d.get("from"):
                holding = {k for k in holding if k[1] != task}
            elif inside and task and kind in SCORE.ACT_KINDS:
                act = SCORE.human_act(kind, d)
                if act is not None:
                    items.append(self.ask(slug, task, t, act[0], act[1]))
        for i, (t, n, d) in enumerate(lines):
            if not since <= t <= until:
                continue
            kind, task = d.get("kind"), d.get("task")
            if kind == "set-aside" and task:
                moved, mover = self.moved_by(lines, i, task, until)
                items.append({"kind": "set-aside", "rollout": slug, "task": task, "at": fmt(t), "stage": d.get("stage"),
                              "reasonClass": d.get("reasonClass"), "setAsideAt": d.get("setAsideAt"),
                              "taskNote": self.task_note(task), "movedBy": moved, "mover": mover, "explainedIn": None})
            elif kind == "auto-retry" and task:
                item = {"kind": "retry", "rollout": slug, "task": task, "at": fmt(t), "stage": d.get("stage"),
                        "retryClass": d.get("retryClass"), "used": d.get("used"), "budget": d.get("budget")}
                if d.get("overtime") is not None:
                    item["overtime"] = d["overtime"]
                items.append(item)
            elif kind == "take-out" and task:
                items.append({"kind": "takeout", "rollout": slug, "task": task, "at": fmt(t), "cause": d.get("cause"),
                              "stage": d.get("stage"), "overtimeUsed": d.get("overtimeUsed"), "with": d.get("with"),
                              "fingerprint": d.get("fingerprint")})
            elif kind == "lead-error":
                items.append({"kind": "lead-error", "rollout": slug, "task": task if isinstance(task, str) else None,
                              "at": fmt(t), "site": d.get("site"), "n": d.get("n"), "over": d.get("over") is True})
            elif kind == "handed-back" and task and d.get("via") == "descope":
                items.append({"kind": "descope", "rollout": slug, "task": task, "at": fmt(t), "arm": d.get("arm")})
            elif kind == "review-verdict" and task and isinstance(d.get("regression"), int) and d["regression"] > 0:
                items.append({"kind": "churn", "rollout": slug, "task": task, "at": fmt(t), "round": d.get("round"),
                              "findings": d.get("findings"), "regression": d.get("regression")})
        items.extend(extra)
        if entry["note"]:
            items.extend(self.repairs(slug, entry["note"], since, until))
        unrecorded = [it for it in items if it["kind"] == "set-aside" and it["movedBy"] == "unrecorded"]
        noted = self.notes_naming(entry["note"]) if unrecorded else set()
        for it in unrecorded:
            it["explainedIn"] = self.explained_in(it, noted)
            self.cannot_show("[[%s]] (%s) moved on with no recorded act: a Human fix, a gate signed on the note with no "
                             "gate-signed line, or a hand edit; read its ## Needs you, ## Integration log and ## Approved "
                             "gates, [[%s]]'s ## Notes and its Run record lines" % (it["task"], slug, slug))

    @staticmethod
    def notes_naming(note_path):
        """The task slugs a wikilink names on any line of the rollout note's `## Notes` (read as repairs() reads its
        links, so an alias, heading or path matches), or an empty set for a null or unreadable note."""
        note = read_note(note_path) if note_path else None
        out = set()
        if note is not None:
            for link in WIKILINK_OPEN_RE.findall(note.section_text(NOTES_SECTION)):
                s = _wikilink_slug(link)
                if s:
                    out.add(s)
        return out

    @staticmethod
    def explained_in(item, noted):
        """Where an unrecorded set-aside's mover may be written, in order: its task note's `## Needs you` and
        `## Integration log` when non-empty; for a gate set-aside only (approve-gates signs a gate-pending task alone),
        its `## Approved gates` lines, each label once (the Standing approval's annotation, approve-gates' bare
        `(approved <date>)`, then any other line); and `rollout ## Notes` when a line there links the task."""
        out = []
        note = read_note(item["taskNote"]) if item["taskNote"] else None
        if note is not None:
            for sec in (REC.NEEDS_HUMAN_SECTION, REC.INTEGRATION_LOG_SECTION):
                if note.section_text(sec):
                    out.append(sec)
            if item.get("stage") == "gate":
                gates = [l.strip() for l in note.section_text(REC.APPROVED_GATES_SECTION).split("\n") if l.strip()]
                standing = [l for l in gates if STANDING_GATE_RE.search(l)]
                signed = [l for l in gates if SIGNED_GATE_RE.search(l)]
                if standing:
                    out.append("%s: standing approval" % REC.APPROVED_GATES_SECTION)
                if signed:
                    out.append("%s: sign-off" % REC.APPROVED_GATES_SECTION)
                if len(gates) > len(standing) + len(signed):
                    out.append(REC.APPROVED_GATES_SECTION)
        if item["task"] in noted:
            out.append("rollout %s" % NOTES_SECTION)
        return out

    def ask(self, slug, task, at, act, detail):
        """An `ask` friction item for the act at `at` (ms), with the grade in force for its task then."""
        grade = self.grade_log.at(task, at) if task and self.grade_log is not None else None
        item = {"kind": "ask", "rollout": slug, "task": task, "at": fmt(at), "act": act, "detail": detail,
                "askedAhead": False, "needsYou": None, "grade": grade, "sweepMiss": []}
        p = self.task_note(task)
        note = read_note(p) if p else None
        if note is not None:
            item["askedAhead"] = bool(ASKED_AHEAD_RE.search(note._body))
            ny = note.section_text(REC.NEEDS_HUMAN_SECTION)
            item["needsYou"] = ny[:NEEDS_YOU_MAX] if ny else None
            if act == "signOff":
                item["sweepMiss"] = sweep_miss(note, mdate(at))
        elif act == "signOff":
            self.cannot_show("[[%s]] (%s): a gate signed with no task note read (none in Work/Tasks or Archive, or "
                             "unreadable): its sweepMiss cannot be read" % (task, slug))
        return item

    @staticmethod
    def moved_by(lines, i, task, until):
        """(movedBy, mover) of the set-aside at lines[i]: mover is {kind, at, start?} of the slot-taken, lane-taken or
        merged line that moved it on with no act before it (start on a slot-taken only), else None. ledger.py's
        first_mover is the rule's one copy (p29-11): the Time-lost ledger classes a wait by the same mover."""
        moved, mover, _t, _d = LEDGER.first_mover(lines, i, task, until)
        return moved, mover

    def repairs(self, slug, note_path, since, until, flag_undated=True):
        """The repair items of one rollout note: its `## Notes` lines dated in the window (date_in()), but one whose
        text starts `ran on ` (repair § 6's What ran, metadata and no friction). An undated line is flagged only for a
        read rollout (flag_undated), so a swept old note does not repeat its flag every week."""
        note = read_note(note_path)
        if note is None:
            self.flag("[[%s]]: its note cannot be read: no repair lines" % slug)
            return []
        out = []
        for line in note.section_text(NOTES_SECTION).split("\n"):
            line = line.rstrip()
            m = REPAIR_RE.match(line)
            if not m:
                u = UNDATED_REPAIR_RE.match(line) if flag_undated else None
                if u and not re.fullmatch(r"\d{4}-\d\d-\d\d", u.group(1) or ""):
                    self.flag("[[%s]]: an undated repair line in ## Notes: %s" % (slug, line[:120]))
                continue
            day, text = m.group(1), m.group(2)
            if REPAIR_RAN_ON_RE.match(text) or not date_in(day, since, until):
                continue
            tasks = []
            for link in WIKILINK_OPEN_RE.findall(text):
                s = _wikilink_slug(link)
                if s and s not in tasks:
                    tasks.append(s)
            shape = "other"
            for needle, name in REPAIR_SHAPES:
                if (RACE_DECIDED_RE.search(line) if needle is None else needle in text):
                    shape = name
                    break
            out.append({"kind": "repair", "rollout": slug, "task": tasks[0] if tasks else None, "tasks": tasks,
                        "at": day, "date": day, "text": text[:REPAIR_TEXT_MAX], "shape": shape})
        return out

    # -- the serial chains with no record line in the window ------------------------------------------------------------

    def serial_notes(self):
        """(slug, path) of every `shape: serial` note holding a Leg log, directly under Work/Tasks, then under
        Archive/Rollouts (a live note wins its slug, as rollout_note() resolves it)."""
        seen = set()
        for d in (self.vault.root, self.vault.root / "Archive" / "Rollouts"):
            if not d.is_dir():
                continue
            for p in sorted(d.glob("*.md")):
                if p.stem.lower() in seen or p.stem in RR.RESERVED:
                    continue
                try:
                    if "\n%s" % LEG_LOG not in p.read_text(encoding="utf-8"):
                        continue
                except (OSError, UnicodeDecodeError):
                    continue
                if shape_of(p) == "serial":
                    seen.add(p.stem.lower())
                    yield p.stem, p

    def leg_log_in(self, note_path, since, until):
        """Whether a line of the note's `## Leg log` is stamped in [since, until]."""
        note = read_note(note_path)
        for line in (note.section_text(LEG_LOG) if note is not None else "").split("\n"):
            m = LEG_STAMP_RE.match(line.rstrip())
            if not m:
                continue
            try:
                t = SCORE.to_ms(m.group(1))
            except Exception:
                continue
            if since <= t <= until:
                return True
        return False

    # -- the Escapes sweep (ADR 0037 d4) ----------------------------------------------------------------------------

    def sweep(self, records, read, since, until):
        """({rollout: [escape items]}, {rollout: {task: its landing ms}}): every record's landed tasks, any age, per repo
        through escapes.py, and each swept task's landing (the latest `merged` line at or before until), keyed as the
        items' task is, which window_escapes() reads."""
        repos = {}  # repo -> {"roots": {root: newest ms}, "landed": {task: (rollout, info, at ms)}}
        for slug, lines in records.items():
            merges = [(t, d.get("task"), d.get("pr"), d.get("readOnly") is True) for t, _n, d in lines
                      if d.get("kind") == "merged" and d.get("task")]
            if not merges:
                continue
            landed, flags = SCORE.landed_from(merges, float("-inf"), until)
            for f in flags:
                self.flag("[[%s]]: %s" % (slug, f))
            if not landed:
                continue
            entry = read.get(slug)
            note = Path(entry["note"]) if entry and entry["note"] else self.vault.rollout_note(slug)
            root = (entry or {}).get("root") or (project_root(note) if note else None)
            if note is None or root is None:
                self.cannot_show("record %s: no rollout note%s: its %d landed task(s)' Escapes are not swept"
                                 % (slug, "" if note is None else " Project root", len(landed)))
                continue
            repo = self.origin(root)
            if repo is None:
                self.cannot_show("record %s: %s has no GitHub origin: its Escapes are not swept" % (slug, root))
                continue
            r = repos.setdefault(repo.lower(), {"slug": repo, "roots": {}, "landed": {}})
            last = lines[-1][0] if lines else 0
            r["roots"][root] = max(r["roots"].get(root, 0), last)
            for task, info in landed.items():
                at = _ts({"ts": info.get("at")}) or 0
                prev = r["landed"].get(task)
                if prev is not None and prev[0] != slug:
                    self.flag("[[%s]] landed in two records ([[%s]], [[%s]]): credited to the later" % (task, prev[0], slug))
                    if prev[2] > at:
                        continue
                r["landed"][task] = (slug, info, at)
        out, when = {}, {}
        for key in sorted(repos):
            r = repos[key]
            for task, (s, _i, a) in r["landed"].items():
                when.setdefault(s, {})[ESC._canon(task)] = a
            roots = sorted(r["roots"], key=lambda x: r["roots"][x])
            root = roots[-1]
            if len({self.family(x) for x in roots}) > 1:  # ADR 0064: two projects' clones of one checkout are one family
                self.flag("repo %s has %d Project roots (%s): the newest, %s, is read" % (r["slug"], len(roots),
                                                                                         ", ".join(roots), root))
            landed = {task: info for task, (_s, info, _a) in r["landed"].items()}
            owner = {ESC._canon(task): s for task, (s, _i, _a) in r["landed"].items()}
            block, flags = ESC.score(landed, str(self.vault.root), root, r["slug"], dict(os.environ))
            for f in flags:
                self.flag("escapes (%s): %s" % (r["slug"], f))
            for src, state in (block.get("sources") or {}).items():
                if state != "read":
                    self.cannot_show("repo %s: Escapes from %s %s" % (r["slug"], src, state))
            dates = self.dates(root, block)
            for t in block.get("tasks") or []:
                rollout = owner.get(t["task"])
                for ev in t.get("evidence") or []:
                    at, undated = dates.get(self.ev_key(ev), (None, False))
                    item = {"kind": "escape", "rollout": rollout, "task": t["task"], "source": ev.get("source"),
                            "at": at, "inWindow": self.in_window(at, since, until), "evidence": ev}
                    if undated:
                        item["undated"] = True
                    out.setdefault(rollout, []).append(item)
        return out, when

    @staticmethod
    def ev_key(ev):
        return (ev.get("source"), ev.get("note") or ev.get("commit") or ev.get("doc"))

    @staticmethod
    def in_window(at, since, until):
        if at is None:
            return False
        if re.fullmatch(r"\d{4}-\d\d-\d\d", at):
            return date_in(at, since, until)
        t = _ts({"ts": at})
        return t is not None and since <= t <= until

    @staticmethod
    def after(at, until):
        """Whether a piece of evidence is dated after the window, by in_window()'s reading: a date-only one on or after
        until's Melbourne date (the next reading's), an instant past until. One undated, or whose date does not parse,
        is after no window."""
        if at is None:
            return False
        if re.fullmatch(r"\d{4}-\d\d-\d\d", at):
            return at >= mdate(until)
        t = _ts({"ts": at})
        return t is not None and t > until

    def dates(self, root, block):
        """{(source, name): (at, undated)} for every piece of evidence in an escapes.py block."""
        out, reverts, docs = {}, [], []
        for t in block.get("tasks") or []:
            for ev in t.get("evidence") or []:
                src = ev.get("source")
                if src == "fixes":
                    p = self.vault.find(ev.get("note") or "")
                    day, undated = None, False
                    note = read_note(p) if p else None
                    cap = REC._scalar(note.get("captured")) if note is not None else ""
                    if re.match(r"\d{4}-\d\d-\d\d", cap):
                        day = cap[:10]
                    elif p is not None:
                        day, undated = mdate(int(os.stat(p).st_mtime * 1000)), True
                        self.flag("undated fixer: [[%s]] has no captured:, read by its mtime" % ev.get("note"))
                    out[self.ev_key(ev)] = (day, undated)
                elif src == "revert":
                    reverts.append(ev.get("commit"))
                elif src == "review":
                    docs.append(ev.get("doc"))
        env = git_env()
        # The checkout escapes.py read: the Project root's, or its fresher in-place twin's (ADR 0042), so a revert only
        # the twin has fetched is dated from it.
        top = (block.get("ref") or {}).get("top") or root
        trees = block.get("reviewTrees") or [root]
        if reverts:
            rc, so, _e = run(["git", "-C", top, "log", "--no-walk", "--format=%H%x1f%cI"] + sorted(set(reverts)) + ["--"],
                             GIT_TIMEOUT, env)
            if rc == 0:
                for line in so.splitlines():
                    parts = line.split("\x1f")
                    if len(parts) == 2:
                        out[("revert", parts[0])] = (fmt(_ts({"ts": parts[1]})) if _ts({"ts": parts[1]}) is not None else None, False)
        for doc in sorted(set(d for d in docs if d)):
            rc, so, _e = run(["git", "-C", top, "log", "--all", "--diff-filter=AM", "-1", "--format=%cI", "--", doc],
                             GIT_TIMEOUT, env)
            t = _ts({"ts": so.strip()}) if rc == 0 and so.strip() else None
            for tree in trees if t is None else []:  # a working-tree doc: the Project root's copy first
                p = os.path.join(tree, doc)
                if os.path.exists(p):
                    t = int(os.stat(p).st_mtime * 1000)
                    break
            out[("review", doc)] = (fmt(t) if t is not None else None, False)
        return out

    # -- /fresh-review landings (reported only, ADR 0058 d5) ----------------------------------------------------------

    def fresh_review(self, ev, since, until, reflections, rid):
        """span.json's freshReview, freshReviewLevels and freshReviewArms, from one read: one entry per landing, one per
        level, and fresh-review's two arms (the module docstring's freshReview, freshReviewLevels and freshReviewArms
        rules)."""
        done_ids = {d.get("id") for d in reflections if d.get("kind") == "reflection"}
        earlier = [d for d in reflections if d.get("kind") == "review-arms" and d.get("reflection") != rid
                   and d.get("reflection") in done_ids]
        path = os.path.join(ev, RR.REVIEWS + ".jsonl")
        if not os.path.exists(path):
            return [], [], self.fresh_review_arms([], earlier)
        try:
            lines, _s = SCORE.read_lines(path)
        except OSError as e:
            self.flag("reviews.jsonl cannot be read (%s): no /fresh-review landings" % e)
            return [], [], None
        rounds, late = SCORE.read_review_rounds(lines, since, until)
        groups = {}
        for r in rounds:  # round order: reviewedAt, else arrival; never the line's own ts
            d = r["line"]
            branch = d.get("branch") if isinstance(d.get("branch"), str) and d.get("branch") else None
            groups.setdefault((self.review_identity(d["repo"]), branch), []).append((r["at"], d))
        out = []
        for (repo, branch), g in groups.items():
            ds = [d for _at, d in g]
            code = [d for d in ds if d.get("mode") in (None, "code")]
            rated = [(d["blocking"], d["findings"]) for d in code
                     if _count(d.get("blocking")) is not None and _count(d.get("findings")) is not None]
            found = sum(f for _b, f in rated)
            live = SCORE.to_ms(CHECKER_LIVE)
            checked = [d for at, d in g if d.get("mode") in (None, "code") and _count(d.get("unconfirmed")) is not None
                       and at >= live]
            reproduced = sum(_count(d.get("blocking")) or 0 for d in checked)
            candidates = reproduced + sum(d["unconfirmed"] for d in checked)
            out.append({"repo": repo, "branch": branch, "rounds": len(ds), "codeRounds": len(code),
                        "gradedRounds": len(rated), "checkedRounds": len(checked),
                        "candidates": candidates if checked else None,
                        "findings": [_count(d.get("findings")) for d in code],
                        "blocking": [_count(d.get("blocking")) for d in code],
                        "filed": _total(ds, "filed"), "recurring": _total(ds, "recurring"),
                        "reversal": _total(ds, "reversal"), "rejected": _total(ds, "rejected"),
                        "unconfirmed": _total(ds, "unconfirmed"),
                        "open": _count(code[-1].get("open")) if code else None,
                        "regression": _total(ds, "regression"),
                        "lines": (_known(ds, "lines") or [None])[-1], "files": (_known(ds, "files") or [None])[-1],
                        "first": fmt(g[0][0]), "last": fmt(g[-1][0]),
                        "blockingRate": round(sum(b for b, _f in rated) / found, 2) if found else None,
                        "confirmRate": round(reproduced / candidates, 2) if candidates else None})
        out.sort(key=lambda e: (e["last"], e["repo"], e["branch"] or ""))
        landings = len([e for e in out if e["branch"] is not None])
        if landings:
            self.cannot_show("/fresh-review: %d landing(s) reported, not traced to a rollout (reviews.jsonl names none)"
                             % landings)
        if late:
            self.cannot_show("/fresh-review: %d round(s) first recorded in this window but reviewed before it: counted in "
                             "no window" % len(late))
        return out, self.fresh_review_levels([r["line"] for r in rounds]), self.fresh_review_arms(rounds, earlier)

    def fresh_review_arms(self, rounds, earlier):
        """span.json's freshReviewArms (p46-9): ARMS.review_reading over the window's rounds and the earlier
        `review-arms` lines of closed Reflections. Its cannotShow joins span's only when the block holds a row
        (ARMS.review_holds_row); a fault in the reading is a flag and a null block, never a stop."""
        try:
            block = ARMS.review_reading(rounds, earlier=earlier)
        except Stop:
            raise
        except Exception as e:
            self.flag("freshReviewArms: read failed (%s: %s): no fresh-review arms block" % (type(e).__name__, e))
            return None
        if ARMS.review_holds_row(block):
            for c in block["cannotShow"]:
                self.cannot_show(c)
        return block

    @staticmethod
    def fresh_review_levels(ds):
        """span.json's freshReviewLevels over the window's review-round lines (the module docstring's rule)."""
        keys = ("findings", "blocking", "unconfirmed", "filed", "recurring", "reversal", "rejected")
        levels = {}
        for d in ds:
            if _count(d.get("filed")) is None:  # no disposition counts: a legacy or a free-form disposition
                continue
            mode = d.get("mode") if isinstance(d.get("mode"), str) and d.get("mode") else "code"
            effort = d.get("effort") if isinstance(d.get("effort"), str) and d.get("effort") else None
            levels.setdefault((mode, effort), []).append(d)
        out = []
        for (mode, effort), g in sorted(levels.items(), key=lambda kv: (kv[0][0], kv[0][1] is None, kv[0][1] or "")):
            e = {"mode": mode, "effort": effort, "rounds": len(g)}
            e.update((k, sum(_known(g, k))) for k in keys)
            if not _known(g, "unconfirmed"):
                e["unconfirmed"] = None
            # D2: precision reads only the lines that carry findings, so a line with disposition counts and no
            # findings (one review-round.py could not classify) never puts its rejected over no findings.
            pg = [d for d in g if _count(d.get("findings")) is not None]
            pf, pr = sum(_known(pg, "findings")), sum(_known(pg, "rejected"))
            e["precision"] = round((pf - pr) / pf, 2) if pf else None
            out.append(e)
        return out

    def review_identity(self, repo):
        """A review-round's repo as freshReview groups it: an absolute path's origin (owner/name, through quiet_origin),
        else the line's owner/name, lowercased; a path with no readable origin stays its raw path."""
        if os.path.isabs(repo):
            slug = self.quiet_origin(repo)
            return slug.lower() if slug else repo
        return repo.lower()

    # -- knobs ------------------------------------------------------------------------------------------------------

    def knobs(self, entries, scores, rid, tunings, reflections):
        """The weekly reading's knobs, {revert, land, held}: each standing auto line a read rollout of its repo finds
        breaching (tune.py's revert_check), then each read rollout's proposals through tune.py's auto_check, one land
        per repo from its newest rollout. Agreement and the knob table are per repo (knob_key), though capacity_max is
        one machine-wide value (p53-5), so a machine-wide key (score.py's MACHINE_KEYS) is read across repos twice
        (p57-5): a revert of it by any repo this Reflection holds every repo's proposal of it (_key_moved, as tune.py's
        check (4) reads any repo's move), and it lands once per Reflection: the first repo in land order (sorted repo
        names, the order step 14 runs --auto in) claims it, and a later repo's passing proposal is held `<key> is
        machine-wide: [[<rollout>]] (<repo>) lands it this Reflection`. A capacity_max proposal (budget-count-raise)
        carries score.py's caution unless the record shows room behind the count (p57-5), and a cautioned one is held by
        auto_check's check (1), here and in tune.py --auto alike, as a held trade: two repos' cautioned raises are two
        held trades, and a yes to one leaves the other's `from` stale, answered as moot. Its agreement is tune.py's, so
        only Reflections whose record showed room count toward it (agreement(), ROOM_RULES). The revert loop walks a
        line's own repo's read rollouts first, then (p61-2), for a line that moved a machine-wide key, every other
        repo's, each walk oldest first and stopped by its first rollout that reverts something, so a capacity_max auto
        line is reverted on any repo's breach at its `to`; the item (its rollout, root and scores) and the revert line
        tune.py writes name the breaching repo, and on a mixed line another repo's run can undo only the machine-wide
        entry."""
        out = {"revert": [], "land": [], "held": []}
        by_repo = {}  # the knob-capable read rollouts (a note, a root, an origin, settings and a score), per repo
        for e in entries:
            if e["mode"] == "read" and e.get("shape") != "serial" and e["rollout"] in scores and e["repo"] \
                    and e.get("settingsFile") and e["note"]:
                by_repo.setdefault(e["repo"].lower(), []).append(e)
        # reverts first: each standing auto line against a read, non-partial rollout of its repo, then (p61-2), for a
        # line that moved a machine-wide key, against every other repo's
        reverting = set()
        claimed = {}  # p57-5: a machine-wide key -> the land item that claimed it this Reflection (land order)
        for line in tunings:
            if line["_voided"] or line.get("auto") is not True or isinstance(line.get("reverts"), str):
                continue
            sim = list(tunings)
            own = line["repo"].lower()
            walks = [sorted(by_repo.get(own, []), key=self.newest_key)]
            if TUNE.moves_machine_key(line):  # the same check revert_check gates another repo's revert on
                walks.append(sorted((e for r, es in by_repo.items() if r != own for e in es), key=self.newest_key))
            for walk in walks:
                for e in walk:
                    if e["partial"]:
                        continue
                    now_values = self.now_values(e)
                    n = len(out["revert"])
                    while True:
                        entry, _why = TUNE.revert_check(scores[e["rollout"]], line["id"], sim, now_values)
                        if entry is None:
                            break
                        out["revert"].append({"tuning": line["id"], "key": entry["key"], "rollout": e["rollout"],
                                              "repo": e["repo"], "root": e["root"], "scores": e["score"],
                                              "breached": entry["breached"]})
                        reverting.add((e["repo"].lower(), entry["key"]))
                        sim = sim + [{"_voided": False, "_t": 0, "reverts": line["id"], "repo": e["repo"],
                                      "applied": [{"key": entry["key"]}]}]
                    if len(out["revert"]) > n:
                        break
        for repo, es in sorted(by_repo.items()):
            whole = [e for e in es if not e["partial"]]
            newest = max(whole, key=self.newest_key) if whole else None
            for e in es:
                sc = scores[e["rollout"]]
                for p in e["proposals"]:
                    if p.get("knob_key") is None:
                        continue
                    item = {"id": p["knob_key"], "rollout": e["rollout"], "repo": e["repo"], "root": e["root"],
                            "scores": e["score"], "key": p["key"], "rule": p.get("rule"), "direction": p["direction"],
                            "from": p.get("from"), "to": p.get("to"), "ranAt": p.get("ranAt")}
                    if e["partial"]:
                        item["reason"] = TUNE.HELD_PARTIAL
                        out["held"].append(item)
                        continue
                    ok, reason, agreed = TUNE.auto_check(sc, p, rid, tunings, reflections)
                    item["agreed"] = agreed
                    if ok and _key_moved(reverting, repo, p["key"]):
                        ok, reason = False, "a revert of %s comes first this Reflection" % p["key"]
                    # Kept per repo on purpose with two projects' rollouts on it (ADR 0064): one knob table per origin,
                    # so one rollout's proposals land per Reflection; the older one's count toward agreement next time.
                    if ok and e is not newest:
                        ok, reason = False, "not the repo's newest rollout ([[%s]] is)" % newest["rollout"]
                    # p57-5: a machine-wide key lands once per Reflection, the first repo in land order claiming it
                    # (step 14 runs --auto in that order, and tune.py's check (4) holds the next repo's alike)
                    if ok and p["key"] in SCORE.MACHINE_KEYS:
                        if p["key"] in claimed:
                            first = claimed[p["key"]]
                            ok, reason = False, "%s is machine-wide: [[%s]] (%s) lands it this Reflection" % (
                                p["key"], first["rollout"], first["repo"])
                        else:
                            claimed[p["key"]] = item
                    if ok:
                        out["land"].append(item)
                    else:
                        item["reason"] = reason
                        out["held"].append(item)
        return out

    @staticmethod
    def newest_key(e):
        w = e.get("window") or {}
        return (_ts({"ts": w.get("activeEnd")}) or _ts({"ts": w.get("activeStart")}) or 0, e["rollout"])

    @staticmethod
    def now_values(e):
        """rollouts.toml's values now for the rollout's repo: tune.py's now_values() over its rollout-settings JSON (the
        four note-stamped keys, capacity_max and each Weight part, p53-5; a missing part left out), {} when it cannot
        be read. Never raises."""
        try:
            with open(e["settingsFile"], encoding="utf-8") as f:
                doc = json.load(f)
            return TUNE.now_values(doc)
        except (OSError, ValueError, KeyError, TypeError):
            return {}

    # -- grade accuracy (p25-4) ---------------------------------------------------------------------------------------

    def grades(self, records, since, until, reflections):
        """grades.py's block over every record, its size re-read over reflections.jsonl's lines: its flags prefixed
        `grades: `, its gaps in cannotShow. Never stops the span: a fault in the join is a flag and an empty block."""
        try:
            out, flags, cannot = GR.accuracy(self.grade_log, records, self.vault.find, date_in, mdate, since, until,
                                             reflections)
        except Stop:
            raise
        except Exception as e:
            out, flags, cannot = GR.block(self.grade_log), ["grade accuracy failed (%s: %s): an empty block"
                                                            % (type(e).__name__, e)], []
        for f in flags:
            self.flag("grades: %s" % f)
        for c in cannot:
            self.cannot_show(c)
        return out

    # -- the Time-lost ledger (p29-11, ADR 0051) ---------------------------------------------------------------------

    def ledger(self, ev, records, reflections, since, until, rid):
        """ledger.py's block over every record (each read whole, journals as --fold left them), with the Monthly audit's
        part: due, month and window always; recorded, the lead sessions and the intervals file only when it is due."""
        whole = self.whole(ev, records)
        block = LEDGER.rows(whole, reflections, since, until, self.live, rid, serial=self.serial)
        due = LEDGER.audit_due(reflections, until)
        audit = dict(due, recorded=None, sessions=None, intervalsFile=None)
        if due["due"]:
            a_since = to_ms(due["since"], "the audit window's since")
            ab = LEDGER.rows(whole, reflections, a_since, until, self.live, rid, intervals=True, serial=self.serial)
            audit["recorded"] = ab["row"]["hours"]
            sessions = {}
            for slug, lines in sorted(whole.items()):
                for t, _n, d in lines:
                    sid = d.get("session")
                    if d.get("kind") != "lead-entry" or not isinstance(sid, str) or not sid or not a_since <= t <= until:
                        continue
                    x = sessions.setdefault(sid, {"session": sid, "rollouts": [], "first": t, "last": t})
                    if slug not in x["rollouts"]:
                        x["rollouts"].append(slug)
                    x["first"], x["last"] = min(x["first"], t), max(x["last"], t)
            audit["sessions"] = [dict(x, first=fmt(x["first"]), last=fmt(x["last"]))
                                 for x in sorted(sessions.values(), key=lambda x: (x["first"], x["session"]))]
            path = os.path.join(self.out_dir, "ledger-intervals.json")
            try:
                with open(path, "w", encoding="utf-8") as f:
                    json.dump({"month": due["month"], "since": due["since"], "until": due["until"],
                               "intervals": ab["intervals"], "leads": ab["leads"]}, f, indent=2, ensure_ascii=False)
                    f.write("\n")
            except OSError as e:
                raise Stop("cannot write %s: %s" % (path, e), 1)
            audit["intervalsFile"] = path
        block["audit"] = audit
        block["holds"] = []
        return block

    # -- the arms (p46-4, ADR 0079 d9) ------------------------------------------------------------------------------------

    def arms(self, ev, records, read, entries, scores, reflections, since, until, rid):
        """arms.py's block (its docstring holds every rule) over every record read whole, with what span passes it: the
        task notes' `arms:` stamps (memoised; a stamp that does not parse is flagged and reads as none), the
        read rollouts' score.json Hands-off, the Escape items of every entry, the Guardrail breaches close counts,
        each role's resolved Fable ceiling (rollout-settings.py's fable_ceilings(): rollouts.toml's fable_ceiling_<role>,
        else ladder.toml's [share] seed, p46-10; the roles the Fable switch reads off taken out, p81-1; kept as
        self.ceiling_now for `ceilings`), the [guardrails] bounds (one
        resolve(repo=None, path=--config) feeds both) and the closed Reflections' earlier `arms` lines. A rollout note's
        `arms: lead=` stamp is read by nothing (p134-1: a rollout's lead is in no arm). Its flags and cannotShow join
        span's only when the block holds a row (ARMS.holds_row); a fault in the reading is a flag and a null block,
        never a stop."""
        aflags, stamps = [], {}

        def parsed(path, roles, what):
            note = read_note(path) if path is not None else None
            raw = note.get(REC.ARMS_KEY) if note is not None else None
            if raw is None:
                return None
            out = REC._parse_arms(raw, roles=roles)
            if out is None:
                aflags.append("arms: %s's arms: %r does not parse: read as no stamp" % (what, REC._scalar(raw)))
            return out

        def arm_stamp(task):
            if task not in stamps:
                stamps[task] = parsed(self.vault.find(task), REC.ARM_ROLES, "[[%s]]" % task)
            return stamps[task]

        hands_off = {}
        for slug, sc in scores.items():
            listed = ((sc or {}).get("handsOff") or {}).get("tasks") if isinstance(sc, dict) else None
            if isinstance(listed, list):
                hands_off[slug.lower()] = {ESC._canon(x.get("task")): x.get("acts") or [] for x in listed
                                           if isinstance(x, dict)}
        escapes = [x for e in entries for x in e.get("friction") or [] if x.get("kind") == "escape"]
        breaches = sorted({(e.get("rollout"), g) for e in entries if e.get("breachCounts") for g in e.get("breached") or []})
        try:
            resolved, bounds_error = RS.resolve(repo=None, path=expand(self.a.config) if self.a.config else None), None
        except RS.SettingsError as e:
            resolved, bounds_error = None, str(e)
        bounds = SCORE.guardrail_bounds(resolved) if resolved else dict(SCORE.GUARDRAILS_BUILT_IN)
        try:
            ladder = LADDER.load()
        except LADDER.LadderError as e:
            ceiling, ceiling_error = None, "ladder.toml is refused: %s" % e.reason
        else:
            ceiling, ceiling_error = ((RS.fable_ceilings(resolved["fable_ceiling"], ladder), None) if resolved
                                      else (None, "rollouts.toml is refused: %s" % bounds_error))
        written = ceiling or {}
        ceiling = None if ceiling is None else LADDER.live_shares(ceiling)
        self.ceiling_now = ceiling
        done_ids = {d.get("id") for d in reflections if d.get("kind") == "reflection"}
        earlier = [d for d in reflections if d.get("kind") == "arms" and d.get("reflection") != rid
                   and d.get("reflection") in done_ids]
        try:
            block = ARMS.reading(self.whole(ev, records), since, until, read=sorted(read), arm_stamp=arm_stamp,
                                 hands_off=hands_off, escapes=escapes, breaches=breaches, ceiling=ceiling,
                                 ceiling_error=ceiling_error, bounds=bounds, bounds_error=bounds_error, earlier=earlier,
                                 canon=ESC._canon, built_in=[r["name"] for r in LADDER.BUILT_IN],
                                 switched_off=[role for role in written if role not in ceiling])
        except Stop:
            raise
        except Exception as e:
            self.flag("arms: read failed (%s: %s): no arms block" % (type(e).__name__, e))
            return None
        block["flags"] = aflags + block["flags"]
        if ARMS.holds_row(block):
            for f in block["flags"]:
                self.flag(f)
            for c in block["cannotShow"]:
                self.cannot_show(c)
        return block

    def ceilings(self, arms, lines, reflections, rid):
        """span.json's `ceilings` (p46-10): what step 14's tune.py --ceiling-revert and --ceilings will do, through tune.py's
        own checks (ceiling_revert_check, then ceiling_auto_check) over load_ceilings()'s lines, the arms block, the closed
        Reflections' ids and the ceiling now (arms()'s). now {role: percent or null}; revert [{tuning, role, from, to,
        breached}], one per role a revert may undo (a multi-role line once per role, as --ceiling-revert takes one role
        per call), from the value now and to the landing's from; land [{role, from, to, kid, signal, agreement}]; held
        [{role, reason}], each ready role its checks hold (one a revert moves this Reflection is held "a revert of <role>
        comes first this Reflection"). It reads the `ceiling` lines whole, as attributes: it holds no rows and sums
        nothing, so the window check skips it, as it skips `knobs`."""
        roles = (arms or {}).get("roles") if isinstance(arms, dict) else None
        roles = roles if isinstance(roles, dict) else {}
        now = TUNE._percent_now(self.ceiling_now or {})
        closed = {d.get("id") for d in reflections if d.get("kind") == "reflection"}
        out = {"now": now, "land": [], "revert": [], "held": []}
        reverting = set()
        for line in lines:
            if line["_voided"] or line.get("auto") is not True or isinstance(line.get("reverts"), str):
                continue
            sim = list(lines)
            while True:
                e, _why = TUNE.ceiling_revert_check(line.get("id"), sim, roles, now, rid, closed)
                if e is None:
                    break
                out["revert"].append({"tuning": line["id"], "role": e["role"], "from": e["to"], "to": e["from"],
                                      "breached": e["guard"]})
                reverting.add(e["role"])
                sim = sim + [{"_voided": False, "_t": 0, "kind": "ceiling", "auto": True, "reflection": rid,
                              "reverts": line["id"], "applied": [{"role": e["role"]}]}]
        for role in RR.ARM_ROLES:
            r = roles.get(role)
            if not isinstance(r, dict) or r.get("ready") is not True:
                continue
            ok, reason = TUNE.ceiling_auto_check(role, r, now.get(role), lines, rid)
            if ok and role in reverting:
                ok, reason = False, "a revert of %s comes first this Reflection" % role
            if ok:
                out["land"].append({"role": role, "from": r["from"], "to": r["to"], "kid": r["kid"],
                                    "signal": r["signal"], "agreement": r["agreement"]})
            else:
                out["held"].append({"role": role, "reason": reason})
        return out

    # -- the attention ledger (p30-7, ADR 0056) -------------------------------------------------------------------------

    def attention(self, ev, records, reflections, since, until, rid):
        """attention.py's block over the window: the Question ledger, the Review trails, the waits to start and the
        circling detector. Its flags and cannotShow join span's; any fault is a flag and a null block, never a stop."""
        tunings_file = os.path.join(ev, RR.TUNINGS + ".jsonl")
        try:
            block = ATTN.block(self.whole(ev, records), reflections, since, until, rid, ev, self.vault.find,
                               self.vault.index, self.vault.root, self.quiet_origin, self.genv,
                               lambda slug: TUNE.close_line(slug, tunings_file), mdate)
        except Stop:
            raise
        except Exception as e:
            self.flag("attention: read failed (%s: %s): no attention block" % (type(e).__name__, e))
            return None
        for f in block["flags"]:
            self.flag(f)
        for c in block["cannotShow"]:
            self.cannot_show(c)
        return block

    # -- the whole span -------------------------------------------------------------------------------------------------

    def suite(self, records, since, until):
        """The Suite budget and CI headroom readings (ADR 0073 d5; the module docstring's suite), over the window's rows
        alone: each suite-ended (self.ledger_lines) and each ci-headroom line by its ts in [since, until]. CI_RETIRED is
        read as of until, an attribute of a (repo, job) group; its retired line is said only when date_in() holds its
        date."""
        repos = {}

        def repo_of(slug):
            if slug not in repos:
                note = self.vault.rollout_note(slug)
                root = project_root(note) if note is not None else None
                o = self.quiet_origin(root) if root else None
                repos[slug] = o.lower() if o else None
            return repos[slug]

        def median(xs):
            xs = sorted(xs)
            k = len(xs) // 2
            return float(xs[k]) if len(xs) % 2 else (xs[k - 1] + xs[k]) / 2.0

        local, ci = {}, {}
        for slug, lines in sorted(self.ledger_lines.items()):
            for t, _n, d in lines:
                if d.get("kind") != "suite-ended" or not since <= t <= until or d.get("outcome") not in SUITE_TIMED:
                    continue
                tier, secs = SUITE_TIERS.get(d.get("by")), d.get("seconds")
                if tier is None or not isinstance(secs, (int, float)) or isinstance(secs, bool):
                    continue
                local.setdefault((repo_of(slug), tier), []).append((t, secs, slug))
        for slug, lines in sorted(records.items()):
            for t, _n, d in lines:
                if d.get("kind") != "ci-headroom" or not since <= t <= until or not isinstance(d.get("job"), str):
                    continue
                repo = str(d.get("repo")).lower() if isinstance(d.get("repo"), str) else None
                ci.setdefault((repo, d["job"]), []).append((t, d, slug))
        out_local, out_ci, breaches = [], [], []
        until_day = mdate(until)
        retired_on = {(repo, job): day for repo, job, day, _why in CI_RETIRED if day < until_day}
        for (repo, tier), rows in sorted(local.items(), key=lambda kv: (kv[0][0] or "", kv[0][1])):
            m, budget = median([r[1] for r in rows]), SUITE_BUDGET[tier]
            g = {"repo": repo, "tier": tier, "runs": len(rows), "medianSeconds": round(m, 1), "budgetSeconds": budget,
                 "breach": m > budget, "first": fmt(min(r[0] for r in rows)), "last": fmt(max(r[0] for r in rows)),
                 "rollouts": sorted({r[2] for r in rows})}
            out_local.append(g)
            if g["breach"]:
                breaches.append("%s: the %s suite's week's median %s s is past its %d s Suite budget (%d run(s))"
                                % (repo or "no repo", tier, hfmt(g["medianSeconds"]), budget, len(rows)))
        for (repo, job), rows in sorted(ci.items(), key=lambda kv: (kv[0][0] or "", kv[0][1])):
            rows.sort(key=lambda r: r[0])
            timed = [r[1]["seconds"] for r in rows if isinstance(r[1].get("seconds"), int)
                     and not isinstance(r[1].get("seconds"), bool)]
            last = rows[-1][1]
            limit = last.get("timeoutMinutes") if isinstance(last.get("timeoutMinutes"), int) else None
            m = median(timed) if timed else None
            share = round(m / (limit * 60.0), 2) if m is not None and limit else None
            retired = retired_on.get((repo, job))
            g = {"repo": repo, "job": job, "runs": len(rows), "timed": len(timed),
                 "medianSeconds": round(m, 1) if m is not None else None, "timeoutMinutes": limit,
                 "limitSource": last.get("limitSource"), "share": share,
                 "breach": retired is None and m is not None and bool(limit) and m > CI_SHARE * limit * 60,
                 "cancelled": sum(1 for r in rows if r[1].get("conclusion") == "cancelled"),
                 "first": fmt(rows[0][0]), "last": fmt(rows[-1][0]), "rollouts": sorted({r[2] for r in rows}),
                 "retired": retired}
            out_ci.append(g)
            if g["breach"]:
                breaches.append("%s: %s's week's median %s s is %d %% of its %d min limit, past %d %% (%d run(s))"
                                % (repo or "no repo", job, hfmt(g["medianSeconds"]), round(100 * m / (limit * 60.0)),
                                   limit, round(100 * CI_SHARE), len(timed)))
        retired_lines = [{"repo": repo, "job": job, "date": day,
                          "line": "%s: %s left the required checks on %s (%s): CI headroom has no series for it from "
                                  "that day, and its rows never breach" % (repo, job, day, why)}
                         for repo, job, day, why in CI_RETIRED if date_in(day, since, until)]
        due = any(g["breach"] and g["repo"] == THREAD_SKILL_REPO for g in out_local + out_ci)
        key = RR.watch_id(SUITE_RULE, SUITE_SHAPE)
        open_task = next(({"slug": p.stem, "status": rec.status} for p, rec in self.vault.open_root_notes(self.flag)
                          if rec.scalar("bug_key") == key), None)
        return {"budget": {"integrationSeconds": SUITE_BUDGET["integration"], "fullSeconds": SUITE_BUDGET["full"],
                           "ciShare": CI_SHARE},
                "local": out_local, "ci": out_ci, "breaches": breaches, "retired": retired_lines,
                "audit": {"repo": THREAD_SKILL_REPO, "key": key, "due": due, "open": open_task}}

    def run(self):
        ev = events_dir()
        reflections = read_reflections()
        tunings = read_tunings()
        since, until, previous = self.window(reflections)
        zone()
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        rid = "r-%s-%s" % (stamp, secrets.token_hex(3))
        try:
            os.makedirs(self.out_dir, exist_ok=True)
        except OSError as e:
            raise Stop("cannot make %s: %s" % (self.out_dir, e), 1)
        records = self.records(ev)
        self.grade_log = GR.load(ev)
        tunings_file = os.path.join(ev, RR.TUNINGS + ".jsonl")
        read, scores, entries = {}, {}, []
        for slug in sorted(records):
            lines = records[slug]
            if not any(since <= t <= until for t, _n, _d in lines):
                continue
            entry, sc = self.read_rollout(slug, lines, since, until, tunings_file)
            read[slug] = entry
            entries.append(entry)
            if sc is not None:
                scores[slug] = sc
        # A serial chain records only Lachy's acts, so a hands-off chain has no record line in the window (or no record
        # at all): it is read when its note's Leg log has a line in the window.
        for slug, note in self.serial_notes():
            key = slug.lower()  # a record's name is run_record's lowercased slug
            if key in read or not self.leg_log_in(note, since, until):
                continue
            entry, sc = self.read_rollout(slug, records.get(key, []), since, until, tunings_file)
            read[key] = entry
            entries.append(entry)
            if sc is not None:
                scores[slug] = sc
        swept, landed = self.sweep(records, read, since, until)
        for slug in sorted(s for s in swept if s in read):
            read[slug]["friction"].extend(self.window_escapes(slug, swept[slug], since, until, landed.get(slug, {})))
        # A rollout not read this week is read light for its in-window evidence, from every record: the Escapes the
        # sweep traced to it, and the dated repair: lines of its note's ## Notes (date-only, so read by date whatever
        # the record holds, or a line on until's date would be lost when the next window has no line of the rollout).
        for slug in sorted(records):
            if slug in read:
                continue
            note = self.vault.rollout_note(slug)
            inw = [x for x in swept.get(slug) or [] if x["inWindow"]]
            reps = self.repairs(slug, note, since, until, flag_undated=False) if note is not None else []
            if not inw and not reps:
                continue
            root = project_root(note) if note else None
            entries.append({"rollout": slug, "mode": "escapes-only" if inw else "repairs-only",
                            "shape": shape_of(note) if note else "parallel", "note": str(note) if note else None,
                            "root": root, "repo": self.origin(root), "status": None, "closeLine": None, "score": None,
                            "window": None, "partial": None, "headline": None, "breached": [], "breachCounts": False,
                            "binding": None, "proposals": [], "flags": [], "friction": inw + reps, "laneTime": None})
        self.cannot_show("a repair run that writes no dated repair: line but its ran-on line (metadata) and records "
                         "no event is not seen, nor is a repair: line on a rollout with no Run record")
        arms = self.arms(ev, records, read, entries, scores, reflections, since, until, rid)
        ceilings = self.ceilings(arms, read_ceilings(), reflections, rid)
        fresh, levels, review_arms = self.fresh_review(ev, since, until, reflections, rid)
        ws = watches(reflections, rid, until)
        led = self.ledger(ev, records, reflections, since, until, rid)
        # the record line `ledger` will write, so span's land and held match tune.py --auto's load hold (ADR 0051)
        knobs = self.knobs(entries, scores, rid, tunings, reflections + [LEDGER.preview_line(led["row"])])
        led["holds"] = [{"id": x["id"], "rollout": x["rollout"], "key": x["key"], "reason": x["reason"]}
                        for x in knobs["held"] if str(x.get("reason") or "").startswith(TUNE.LOAD_HELD)]
        bugs, decision = [], None
        for p, rec in self.vault.open_root_notes(self.flag):
            if rec.scalar("bug_key"):
                bugs.append({"slug": p.stem, "bug_key": rec.scalar("bug_key"), "status": rec.status})
            if "decisions" in rec.tags and decision is None:
                decision = {"slug": p.stem, "scheduled": rec.scalar("scheduled") or None, "status": rec.status}
        grades = self.grades(records, since, until, reflections)
        attention = self.attention(ev, records, reflections, since, until, rid)
        nights = SCORE.night_record(records, since, until)
        for f in nights["flags"]:
            self.flag(f)
        suite = self.suite(records, since, until)
        overlaps, overlap_flags = note_overlaps(ev, since, until, reflections)
        for f in overlap_flags:
            self.flag(f)
        masters, master_flags = master_runs(ev, since, until)
        for f in master_flags:
            self.flag(f)
        slow, slow_flags, slow_cannot = slow_tier(ev, until, self.checkout, self.genv)
        for f in slow_flags:
            self.flag(f)
        for c in slow_cannot:
            self.cannot_show(c)
        smoke, smoke_flags, smoke_cannot = smoke_escapes(self.whole(ev, records), since, until, self.checkout, self.genv)
        for f in smoke_flags:
            self.flag(f)
        for c in smoke_cannot:
            self.cannot_show(c)
        for c in OVERLAP_CANNOT:
            self.cannot_show(c)
        doc = {"reflection": rid, "since": fmt(since), "until": fmt(until), "previous": previous,
               "rollouts": entries, "freshReview": fresh, "freshReviewLevels": levels, "freshReviewArms": review_arms,
               "watches": sorted((w for w in ws.values() if w["open"] or w["declinedBefore"]), key=lambda w: w["id"]),
               "knobs": knobs, "bugsOpen": bugs, "decisionTask": decision, "grades": grades, "ledger": led,
               "attention": attention, "nights": nights, "noteOverlaps": overlaps, "masterRuns": masters,
               "slowTier": slow, "smokeEscapes": smoke, "suite": suite,
               "gateMisses": gate_misses(entries), "arms": arms, "ceilings": ceilings, "cannotShow": self.cannot,
               "flags": self.flags}
        for f in window_flags(doc, scores):  # the window check: doc["flags"] is self.flags, so each lands in span.json
            self.flag(f)
        out = expand(self.a.out)
        try:
            with open(out, "w", encoding="utf-8") as f:
                f.write(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
        except OSError as e:
            raise Stop("cannot write --out %s: %s" % (out, e), 1)
        n = {m: sum(1 for e in entries if e["mode"] == m) for m in ("read", "escapes-only", "repairs-only")}
        say("span %s %s .. %s: %d read, %d escapes-only, %d repairs-only, %d friction item(s), %d open Watch(es), "
            "knobs %d land / %d revert / %d held, %d night(s), %d cannot-show -> %s" % (
                rid, fmt(since), fmt(until), n["read"], n["escapes-only"], n["repairs-only"],
                sum(len(e["friction"]) for e in entries), len(doc["watches"]), len(knobs["land"]),
                len(knobs["revert"]), len(knobs["held"]), nights["totals"]["nights"], len(self.cannot), out))
        return 0


# ---- the window check --------------------------------------------------------------------------------------------

def _row_in(stamp, lo, hi, open_hi=False):
    """A reported row's window test (the module docstring's window check): a stamp that is no string is outside, never
    parsed (run_record's _stamp reads None as now); a date-only one by date_in(), an instant parsed, so `...Z` and
    `+10:00` forms of one instant agree; an unparseable one is outside. open_hi makes an instant's bound [lo, hi)."""
    if not isinstance(stamp, str):
        return False
    if not open_hi:
        return Span.in_window(stamp, lo, hi)
    t = _ts({"ts": stamp})
    return t is not None and lo <= t < hi


def window_flags(doc, scores):
    """The window check (the module docstring's "The window check"), pure: one `window: ` flag per reported block of
    span.json's object `doc` that holds a row outside its window. `scores` is {rollout: its score.json object}, the
    scores span read; a rollout's score is held to its own window, never to span's since (a rollout is scored whole)."""
    out = []

    def report(block, rows, lo, hi, close="]"):
        bad = [stamp for ok, stamp in rows if not ok]
        if bad:
            first = bad[0] if isinstance(bad[0], str) else json.dumps(bad[0])
            out.append("window: %s holds %d row(s) outside [%s, %s%s, the first at %s: a reader read past its window"
                       % (block, len(bad), lo, hi, close, first))

    def items(v):
        return [x for x in v if isinstance(x, dict)] if isinstance(v, list) else []

    def part(d, *keys):
        for k in keys:
            d = d.get(k) if isinstance(d, dict) else None
        return d

    ss, us = doc["since"], doc["until"]
    S, U = SCORE.to_ms(ss), SCORE.to_ms(us)

    def spans(groups):  # a group of rows is one row: its first and last both in the window, the one outside printed
        rows = []
        for g in groups:
            first, last = _row_in(g.get("first"), S, U), _row_in(g.get("last"), S, U)
            rows.append((first and last, g.get("last") if first else g.get("first")))
        return rows

    for e in items(doc.get("rollouts")):
        slug = e.get("rollout")
        report("rollouts[%s].friction" % slug,
               [(_row_in(x.get("at"), S, U) and (x.get("kind") != "escape" or x.get("inWindow") is True), x.get("at"))
                for x in items(e.get("friction"))], ss, us)
        lines = items(part(e, "laneTime", "lines"))
        report("rollouts[%s].laneTime" % slug, [(_row_in(x.get("startedAt"), S, U), x.get("startedAt")) for x in lines],
               ss, us)
        sc = scores.get(slug)
        w = part(sc, "window")
        if not isinstance(w, dict) or not isinstance(w.get("since"), str) or not isinstance(w.get("until"), str):
            continue  # no score read, or one with no window: nothing to hold it to
        try:
            lo, hi = SCORE.to_ms(w["since"]), SCORE.to_ms(w["until"])
        except Exception:
            continue
        acts = [a for tk in items(part(sc, "handsOff", "tasks")) for a in items(tk.get("acts"))]
        # serial-score.py's since <= act < done + 60 s (a done stamp floors to its minute)
        if sc.get("shape") == "serial":
            report("rollouts[%s].score.handsOff" % slug,
                   [(_row_in(a.get("at"), lo, hi + MINUTE_MS, open_hi=True), a.get("at")) for a in acts],
                   w["since"], "%s + 60 s" % w["until"], ")")
            report("rollouts[%s].score.merges" % slug,
                   [(_row_in(m.get("at"), lo, hi), m.get("at")) for m in items(part(sc, "merges", "tasks"))],
                   w["since"], w["until"])
        else:
            report("rollouts[%s].score.handsOff" % slug, [(_row_in(a.get("at"), lo, hi), a.get("at")) for a in acts],
                   w["since"], w["until"])
            # p53-5: each task's measured peak, by its latest contributing slot-freed line's ts (score.py's weights)
            weighed = items(part(sc, "weights", "tasks"))
            report("rollouts[%s].score.weights.tasks" % slug, [(_row_in(x.get("at"), lo, hi), x.get("at")) for x in weighed],
                   w["since"], w["until"])
    report("freshReview", spans(items(doc.get("freshReview"))), ss, us)
    # p46-9: fresh-review's arms, each round by its reviewedAt (read_review_rounds' at), never grouped by landing
    rounds = items(part(doc, "freshReviewArms", "rounds"))
    report("freshReviewArms.rounds", [(_row_in(x.get("at"), S, U), x.get("at")) for x in rounds], ss, us)
    rows = []
    for ep in items(part(doc, "grades", "episodes")):
        end = ep.get("end") if isinstance(ep.get("end"), dict) else {}
        stamp = end.get("at") if end.get("at") is not None else end.get("date")
        rows.append((ep.get("inWindow") is True and _row_in(stamp, S, U), stamp))
    report("grades.episodes", rows, ss, us)
    questions = items(part(doc, "attention", "questions", "items"))
    report("attention.questions", [(_row_in(q.get("at"), S, U), q.get("at")) for q in questions], ss, us)
    nights = items(part(doc, "nights", "nights"))
    report("nights.nights", [(_row_in(n.get("morning"), S, U), n.get("morning")) for n in nights], ss, us)
    report("noteOverlaps.overlaps", spans(items(part(doc, "noteOverlaps", "overlaps"))), ss, us)
    report("masterRuns.repos", spans(items(part(doc, "masterRuns", "repos"))), ss, us)
    # p54-18: the Slow tier's breaks, each by its `at`, over the four weeks to until its docstring declares
    lo28 = U - SLOW_RETURN_DAYS * DAY_MS
    breaks = items(part(doc, "slowTier", "breaks"))
    report("slowTier.breaks", [(_row_in(x.get("at"), lo28, U), x.get("at")) for x in breaks], fmt(lo28), us)
    escapes = items(part(doc, "smokeEscapes", "escapes"))
    report("smokeEscapes.escapes", [(_row_in(x.get("at"), S, U), x.get("at")) for x in escapes], ss, us)
    report("suite.local", spans(items(part(doc, "suite", "local"))), ss, us)
    report("suite.ci", spans(items(part(doc, "suite", "ci"))), ss, us)
    retired = items(part(doc, "suite", "retired"))
    report("suite.retired", [(_row_in(x.get("date"), S, U), x.get("date")) for x in retired], ss, us)
    misses = items(part(doc, "gateMisses", "items"))
    report("gateMisses.items", [(_row_in(x.get("at"), S, U), x.get("at")) for x in misses], ss, us)
    # p69-2: the ledger's questions, each one row by its priced part's from and to (its asked and answered are attributes)
    report("ledger.questions", spans([{"first": q.get("from"), "last": q.get("to")}
                                      for q in items(part(doc, "ledger", "questions"))]), ss, us)
    # the arms (arms.py's rows: each placed by its own time; an Escape needs inWindow too)
    for block, stamp in (("tasks", "landedAt"), ("calls", "startTime"), ("reviews", "at"), ("planTasks", "at"),
                         ("rejections", "at")):
        rows = items(part(doc, "arms", block))
        report("arms.%s" % block, [(_row_in(x.get(stamp), S, U), x.get(stamp)) for x in rows], ss, us)
    rows = items(part(doc, "arms", "escapes"))
    report("arms.escapes", [(_row_in(x.get("at"), S, U) and x.get("inWindow") is True, x.get("at")) for x in rows], ss, us)
    return out


# ---- the writers -------------------------------------------------------------------------------------------------

def grade_rollouts(span):
    """The rollouts an in-window grade episode lists (grades.py's episodes[].rollouts): where a grade miss ran, read in
    the span or not, so `watch` can name it."""
    grades = span.get("grades") if isinstance(span.get("grades"), dict) else {}
    eps = grades.get("episodes") if isinstance(grades.get("episodes"), list) else []
    return {r for e in eps if isinstance(e, dict) and e.get("inWindow") is True
            for r in (e.get("rollouts") if isinstance(e.get("rollouts"), list) else []) if isinstance(r, str)}


def norm_rollouts(values, span, graded=False):
    allowed = span_rollouts(span) | (grade_rollouts(span) if graded else set())
    out = []
    for v in values:
        try:
            s = RR.normalise_slug(v, "rollout")
        except RR.Refused as e:
            raise Stop(str(e), 2)
        if s not in allowed:
            raise Stop("rollout %s is not in the span (%s)" % (s, ", ".join(sorted(x for x in allowed if x)) or "none"), 2)
        if s not in out:
            out.append(s)
    return sorted(out)


def cmd_watch(a):
    span = read_span(a.span)
    rid = span["reflection"]
    rollouts = norm_rollouts(a.rollout, span, graded=True)
    rule, shape = a.rule.strip(), a.shape.strip()
    if rule == LEDGER.WATCH_RULE:
        raise Stop("the Time-lost ledger's Watch (rule %r) is reflect.py ledger's alone: nothing written" % rule, 2)
    if rule in ATTN.CIRCLING_RULE_TEXTS:
        raise Stop("a circling Watch (rule %r) is reflect.py attention's alone: nothing written" % rule, 2)
    wid = RR.watch_id(rule, shape)
    lines = read_reflections()
    refuse_closed(lines, rid)
    mine = [d for d in lines if d.get("kind") == "watch" and d.get("id") == wid and d.get("reflection") == rid]
    fields = {"id": wid, "rule": rule, "shape": shape, "rollouts": rollouts, "count": a.count, "reflection": rid}
    if mine:
        have = sorted(x for x in mine[-1].get("rollouts") or [] if isinstance(x, str))
        if set(rollouts) == set(have):
            print("exists %s" % wid)
            return 0
        if set(rollouts) > set(have):
            write_line("watch", fields, a.dry_run)
            done(a, "extended %s: +%s" % (wid, ", ".join(sorted(set(rollouts) - set(have)))))
            return 0
        union = sorted(set(have) | set(rollouts))
        raise Stop("watch %s: Reflection %s's line names [%s]; this call names [%s]; one line per Watch names every "
                   "rollout: re-run naming [%s]" % (wid, rid, ", ".join(have), ", ".join(rollouts), ", ".join(union)), 2)
    write_line("watch", fields, a.dry_run)
    done(a, "watched %s (%s): %s" % (wid, ", ".join(rollouts), rule))
    return 0


def cmd_raised(a):
    lines = read_reflections()
    via = "confirmed" if a.confirmed else "declined" if a.declined else "recurring"
    ws = watches(lines, a.reflection)
    w = ws.get(a.watch)
    if w is None:
        raise Stop("no Watch %s in reflections.jsonl" % a.watch, 2)
    if not w["open"]:
        cb = w["closedBy"]
        if cb["reflection"] == a.reflection and cb["via"] == via:
            print("exists %s" % a.watch)
            return 0
        raise Stop("Watch %s was closed by Reflection %s (%s)" % (a.watch, cb["reflection"], cb["via"]), 2)
    if via == "recurring" and w["sightings"] < 2:
        if w["unit"] == "readings":
            raise Stop("Watch %s is seen in one reading: a plain raise needs two; use --confirmed or --declined" % a.watch, 2)
        raise Stop("Watch %s is seen in one rollout (%s): a plain raise needs two; use --confirmed or --declined"
                   % (a.watch, ", ".join(w["rollouts"])), 2)
    write_line("watch-raised", {"id": a.watch, "reflection": a.reflection, "via": via}, a.dry_run)
    done(a, "raised %s (%s)" % (a.watch, via))
    return 0


def bug_text(slug, title, why, rule, shape, key, rid, rollouts, fixes, captured):
    fm = ["---", "tags: [task, ai]", "status: open", "priority: normal", "projects: %s" % PROJECTS, "contexts: []",
          "captured: %s" % captured, "launch: cc-thread", "bug_key: %s" % key]
    if fixes:
        fm.append('fixes: ["[[%s]]"]' % fixes)
    fm.append("---")
    seen = ", ".join("[[%s]]" % r for r in rollouts)
    body = [
        "", "# %s" % title, "", "## Notes", "", why.strip(), "",
        "Seen in %s. Found by Reflection %s (rule: %s; shape: %s)." % (seen, rid, rule, shape), "",
        "## Launch", "", "- **Launch:** `cc-thread`", "- **MCP:** none", "",
        "## Resume prompt", "", "Paste into a fresh agent session:", "", "```",
        "You're picking up \"%s\", a bug the weekly Reflection filed." % title,
        "Launch: cc-thread",
        "Context: %s" % " ".join(why.split()),
        "Read first: ~/repos/obsidian/Work/Tasks/%s.md" % slug,
        "Next move: reproduce it against its rule (%s), then fix it" % rule,
        "```", "",
    ]
    return "\n".join(fm + body)


def cmd_bug(a):
    span = read_span(a.span)
    rid = span["reflection"]
    rollouts = norm_rollouts(a.rollout, span)
    rule, shape = a.rule.strip(), a.shape.strip()
    if not rule or not shape:
        raise Stop("--rule and --shape must not be empty", 2)
    if not SLUG_WORDS_RE.match(a.slug):
        raise Stop("--slug %s is not one to five kebab words ([a-z0-9]+ joined by -)" % a.slug, 2)
    bad = [w for w in a.slug.split("-") if w.startswith(("reflect", "call"))]
    if bad:
        raise Stop("--slug %s: the words %s are refused (start no word with reflect or call)" % (a.slug, ", ".join(bad)), 2)
    fixes = None
    if a.fixes:
        fixes = _wikilink_slug(a.fixes)
        if not fixes:
            raise Stop("--fixes %s names no task" % a.fixes, 2)
    slug, filed = file_bug(a, span, rollouts, rule, shape, "thread-skill-bug-%s" % a.slug, a.title.strip(), a.why,
                           fixes, "exists")
    if filed:
        done(a, "filed %s" % slug)
    return 0


def file_bug(a, span, rollouts, rule, shape, new_slug, title, why, fixes, found_word):
    """bug's dedupe and write (the module docstring's bug), shared with suite-audit: (slug, filed). An open task with
    the key that this Reflection did not file prints `<found_word> <slug>`; a repeat for this Reflection prints its first
    outcome and returns (slug, False)."""
    rid = span["reflection"]
    key = RR.watch_id(rule, shape)
    lines = read_reflections()
    refuse_closed(lines, rid)
    prior = [d for d in lines if d.get("kind") == "proposal" and d.get("altitude") == "bug" and d.get("id") == key
             and d.get("reflection") == rid]
    if prior:
        p = prior[0]
        print("%s %s" % ("filed" if p.get("filed") else found_word, p.get("vaultTask")))
        return p.get("vaultTask"), False
    vault = Vault(a.tasks_dir)
    found = None
    for path, rec in vault.open_root_notes():
        if rec.scalar("bug_key") == key:
            found = (path, rec)
            break
    if found is not None:
        path, rec = found
        mine = ("Found by Reflection %s" % rid) in (read_note(path).section_text(NOTES_SECTION) if read_note(path) else "")
        filed, slug = mine, path.stem
        if not mine:
            print("%s %s" % (found_word, slug))
    else:
        slug, filed = new_slug, True
    fields = {"id": key, "altitude": "bug", "reflection": rid, "rollouts": rollouts, "rule": rule, "shape": shape,
              "vaultTask": slug, "filed": filed}
    if filed:
        fields["auto"] = True
    if fixes:
        fields["fixes"] = fixes
    check_line("proposal", fields)  # before the file: a refused line never leaves a task behind
    if found is None:
        held = vault.taken(slug)
        if held is not None:
            raise Stop("path exists: %s (%s); choose other slug words" % (slug, status_of(held)), 2)
        zone()
        text = bug_text(slug, title, why, rule, shape, key, rid, rollouts, fixes, mdate(now_ms()))
        if not vault.root.is_dir():
            raise Stop("--tasks-dir %s is not a directory" % vault.root, 1)
        create(str(vault.root / ("%s.md" % slug)), text, a.dry_run)
    write_line("proposal", fields, a.dry_run)
    return slug, filed


def cmd_suite_audit(a):
    """suite-audit (the module docstring's): a breach of Thread Skill's Suite budget or CI headroom in span's suite
    block files its suite audit through bug's path, fixed rule and shape; an open one is cited, never filed twice."""
    span = read_span(a.span)
    suite = span.get("suite")
    if not isinstance(suite, dict):
        raise Stop("--span %s has no suite block (a span from before ADR 0073 d5): a new span is a new Reflection" % a.span, 2)
    groups = [g for g in (suite.get("local") or []) + (suite.get("ci") or []) if isinstance(g, dict)]
    mine = [g for g in groups if g.get("breach") is True and g.get("repo") == THREAD_SKILL_REPO]
    if not mine:
        done(a, "no suite budget breach on %s: no audit task" % THREAD_SKILL_REPO)
        return 0
    read = span_rollouts(span)
    rollouts = sorted({r for g in mine for r in (g.get("rollouts") or []) if r in read})
    if not rollouts:
        raise Stop("no rollout the span read ran a breaching suite or job: report the breach, file nothing", 2)
    breaches = [b for b in suite.get("breaches") or [] if isinstance(b, str) and b.startswith(THREAD_SKILL_REPO + ":")]
    why = ("This week's median broke Thread Skill's budget: %s. ADR 0073 d5 reads local suites against the Suite budget "
           "(estate ADR 0011: %d s for an Integration verify, %d s for the full suite) and each required CI job against "
           "%d %% of its time limit; a breach files this audit. Measure `make test` (its wall time, the slowest tests, "
           "each CI job against its limit) and rank what to split or trim, highest saving first (estate ADR 0011 d4's "
           "method)." % ("; ".join(breaches) or "see span's suite block", SUITE_BUDGET["integration"],
                         SUITE_BUDGET["full"], round(100 * CI_SHARE)))
    zone()
    day = mdate(to_ms(span.get("until"), "the span's until"))
    slug, filed = file_bug(a, span, rollouts, SUITE_RULE, SUITE_SHAPE, "thread-skill-suite-audit-%s" % day,
                           SUITE_AUDIT_TITLE, why, None, "cites")
    if filed:
        done(a, "filed %s" % slug)
    return 0


def slow_words(suite):
    """A returning suite's slug words: its whole basename less .test.sh or .test.mjs, lowercased, each run of characters
    outside [a-z0-9] one `-`."""
    base = os.path.basename(suite)
    for suffix in (".test.sh", ".test.mjs"):
        if base.endswith(suffix):
            base = base[:-len(suffix)]
            break
    return re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-") or "suite"


def slow_why(suite, counting, block):
    """The returning suite's task text: the rule, each counting streak's runs (at, PRs, the selection), the check
    before the act, the act and what a no does."""
    streaks = {}
    for r in sorted(counting, key=lambda r: str(r.get("at"))):
        streaks.setdefault(r.get("since"), []).append(r)
    parts = []
    for since_sha, rs in streaks.items():
        runs = []
        for r in rs:
            prs = [x for x in r.get("prs") or [] if isinstance(x, int) and not isinstance(x, bool)]
            text = ", ".join("#%d" % x for x in prs) or "none listed"
            total = r.get("prsTotal")
            if isinstance(total, int) and not isinstance(total, bool) and total > len(prs):
                text += " (the first %d of %d)" % (len(prs), total)
            how = "the selection was FULL" if r.get("selection") == "FULL" else "the selection reached it"
            runs.append("run %s at %s, PRs %s, %s" % (r.get("runId"), r.get("at"), text, how))
        parts.append("since %s: %s" % (str(since_sha)[:12], "; ".join(runs)))
    return ("%s is a SLOW suite (tests/fast-tier.map) that broke master in %d streaks in the four weeks to %s, each "
            "a break its PRs' checks left out: SLOW at the break's head, edited by no merge of the streak, and selected "
            "by their diff, so GitHub's check under THREAD_SKIP_SLOW=1 dropped it (rule: %s). The streaks, %s. Before "
            "dropping the SLOW entry, open each listed PR's fast tier check and confirm the suite on its "
            "`== slow tier: left out` line; the reading read the selection with today's selector (the checkout at "
            "%s), never the one each PR ran. The act: drop %s from its SLOW line in tests/fast-tier.map and add "
            "`RETURNED %s <the date it lands> <reason>`, so check (j) asks no SLOW line of it however long it runs. "
            "Dropping this task keeps the suite SLOW, and the weekly reading stays quiet on it until a new break."
            % (suite, len(streaks), block.get("until"), SLOW_RETURN_RULE, "; ".join(parts), block.get("selectorAt"),
               suite, suite))


def bug_refusals(lines, rid, vault, items):
    """file_bug's own outcome for each (label, rollouts, rule, shape, new_slug), in order, worked out before any write
    (slow-return's and size-reread's pre-check): [(label, why)] for a new slug vault.taken() holds, a new slug an earlier
    item already plans, or a proposal line run_record's check refuses. A proposal line for this Reflection and key is
    a repeat, nothing to write; an open root note with the key is a cite, or "mine", a line only."""
    notes, planned, problems = None, {}, []
    for label, rollouts, rule, shape, new_slug in items:
        key = RR.watch_id(rule, shape)
        if any(d.get("kind") == "proposal" and d.get("altitude") == "bug" and d.get("id") == key
               and d.get("reflection") == rid for d in lines):
            continue   # a repeat: file_bug prints its first outcome
        if notes is None:
            notes = vault.open_root_notes()
        found = next((p for p, rec in notes if rec.scalar("bug_key") == key), None)
        if found is not None:
            n = read_note(found)
            slug, filed = found.stem, ("Found by Reflection %s" % rid) in (n.section_text(NOTES_SECTION) if n else "")
        else:
            slug, filed = new_slug, True
            held = vault.taken(new_slug)
            if held is not None:
                problems.append((label, "path exists: %s (%s)" % (new_slug, status_of(held))))
            elif new_slug in planned:
                problems.append((label, "%s is also %s's slug: the two share a basename" % (new_slug, planned[new_slug])))
            planned.setdefault(new_slug, label)
        fields = {"id": key, "altitude": "bug", "reflection": rid, "rollouts": rollouts, "rule": rule,
                  "shape": shape, "vaultTask": slug, "filed": filed}
        if filed:
            fields["auto"] = True
        try:
            RR.check(None, "proposal", None, fields)
        except RR.Refused as e:
            problems.append((label, "the run record refused its proposal line: %s" % e))
    return problems


def cmd_slow_return(a):
    """slow-return (the module docstring's): one dated task per suite span's slowTier returns, through bug's path;
    every refusal is checked before the first write."""
    span = read_span(a.span)
    if "slowTier" not in span:
        raise Stop("--span %s has no slowTier block (a span from before p54-18): a new span is a new Reflection" % a.span, 2)
    st = span["slowTier"]
    if not isinstance(st, dict):
        raise Stop("span's slowTier is null: the Slow tier's breaks were not read (its slowTier: flag says why); report "
                   "it in step 17, file nothing", 2)
    repo = st.get("repo") if isinstance(st.get("repo"), str) else None
    returns = sorted({x for x in st.get("returns") or [] if isinstance(x, str)})
    if not returns:
        done(a, "no Slow suite returns on %s: nothing filed" % (repo or st.get("checkout") or "the checkout"))
        return 0
    if (repo or "").lower() != THREAD_SKILL_REPO:
        done(a, "slowTier read %s, not %s: %d return(s) reported in step 17, nothing filed"
             % (repo or "no repo", THREAD_SKILL_REPO, len(returns)))
        return 0
    rid = span["reflection"]
    rows = [r for r in st.get("breaks") or [] if isinstance(r, dict)]
    reds = {g.get("suite"): g.get("reds") for g in st.get("suites") or [] if isinstance(g, dict)}
    plan, missing = [], []
    for suite in returns:
        counting = [r for r in rows if r.get("suite") == suite and r.get("counts") is True]
        rollouts = sorted({r["rollout"] for r in counting if isinstance(r.get("rollout"), str)
                           and RR.SLUG_RE.fullmatch(r["rollout"]) and r["rollout"] not in RR.RESERVED})[:RR.MAX_ROLLOUTS]
        if not rollouts:
            missing.append("%s returns (reds %s), but no break it counts names a rollout: report the return, file nothing"
                           % (suite, reds.get(suite)))
        plan.append((suite, rollouts, counting))
    if missing:
        for m in missing:
            say("slow-return: %s" % m)
        raise Stop("nothing written", 2)
    lines = read_reflections()
    closes = {d.get("id"): d for d in lines if d.get("kind") == "reflection"}
    vault = Vault(a.tasks_dir)
    left = []
    for suite, rollouts, counting in plan:
        shape = SLOW_RETURN_SHAPE % suite
        key = RR.watch_id(SLOW_RETURN_RULE, shape)
        # quiet until a new break: the newest earlier Reflection's line for this key, that Reflection closed, its task
        # Landed or gone, and every counting break at or before its close's until
        earlier = [d for d in lines if d.get("kind") == "proposal" and d.get("altitude") == "bug" and d.get("id") == key
                   and d.get("reflection") != rid]
        if earlier:
            prior = earlier[-1]
            close = closes.get(prior.get("reflection"))
            horizon = _ts({"ts": close.get("until")}) if close else None
            slug = prior.get("vaultTask") if isinstance(prior.get("vaultTask"), str) else None
            if horizon is not None and slug:
                note = vault.find(slug)
                status = "gone" if note is None else status_of(note)
                ats = [_ts({"ts": r.get("at")}) for r in counting]
                if (note is None or status in LANDED) and all(t is not None and t <= horizon for t in ats):
                    print("quiet %s: [[%s]] (%s) answered its breaks to %s: nothing filed until a new break"
                          % (suite, slug, status, fmt(horizon)))
                    continue
        left.append((suite, rollouts, counting, shape, key))
    if not left:
        return 0
    # The pre-check: file_bug's outcome for every suite, in its own order, before the first write
    refuse_closed(lines, rid)
    zone()
    day = mdate(to_ms(span.get("until"), "the span's until"))
    todo = [(suite, rollouts, counting, shape, "thread-skill-slow-return-%s-%s" % (slow_words(suite), day))
            for suite, rollouts, counting, shape, _key in left]
    problems = bug_refusals(lines, rid, vault, [(suite, rollouts, SLOW_RETURN_RULE, shape, new_slug)
                                                for suite, rollouts, _counting, shape, new_slug in todo])
    if problems:
        for suite, why in problems:
            say("slow-return: %s: %s" % (suite, why))
        raise Stop("nothing written", 2)
    for suite, rollouts, counting, shape, new_slug in todo:
        slug, filed = file_bug(a, span, rollouts, SLOW_RETURN_RULE, shape, new_slug, SLOW_RETURN_TITLE % suite,
                               slow_why(suite, counting, st), None, "cites")
        if filed:
            done(a, "filed %s" % slug)
    return 0


def smoke_words(hub):
    """A widening hub's slug words: its basename less its extension, lowercased, each run of characters outside
    [a-z0-9] one `-`."""
    base = os.path.splitext(os.path.basename(hub))[0]
    return re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-") or "hub"


def smoke_why(hub, row, escapes, block):
    """The widening hub's task text: the rule, each escape (sha, PR, at, reach, its tests), the check before the act,
    the act and what a no does."""
    parts = ["%s (PR #%s, at %s, reach %s): %s" % (str(e.get("sha"))[:12], e.get("pr"), e.get("at"), e.get("reach"),
                                                    ", ".join(e["attributed"][hub])) for e in escapes]
    return ("The Mac's verify passed %d shas in the week to %s whose required PR checks then failed a test the "
            "HUB line of %s holds and its SMOKE line does not (rule: %s). The escapes: %s. Before widening, open "
            "each listed PR's Mac verify and confirm each test on none of its `== selection` runs, and each PR "
            "check's red as no ubuntu-only failure; the reading attributed them through the checkout's map as it "
            "is now (%s), never as it stood at each verify. The act: add %s to the `%s SMOKE` line of "
            "tests/fast-tier.map, where check (l) holds each to the hub's HUB line and off SLOW. Dropping this task "
            "keeps the list as it is, and the weekly reading stays quiet on it until a new escape."
            % (row.get("escapes"), block.get("until"), hub, SMOKE_WIDEN_RULE, "; ".join(parts), block.get("checkout"),
               ", ".join(row.get("tests") or []), hub))


def cmd_smoke_widen(a):
    """smoke-widen (the module docstring's): one dated task per hub span's smokeEscapes widen lists, through bug's path;
    every refusal is checked before the first write."""
    span = read_span(a.span)
    if "smokeEscapes" not in span:
        raise Stop("--span %s has no smokeEscapes block (a span from before p64-8): a new span is a new Reflection"
                   % a.span, 2)
    se = span["smokeEscapes"]
    if not isinstance(se, dict):
        raise Stop("span's smokeEscapes is null: the escapes were not read (its smokeEscapes: flag says why); report "
                   "it in step 17, file nothing", 2)
    repo = se.get("repo") if isinstance(se.get("repo"), str) else None
    widen = sorted({x for x in se.get("widen") or [] if isinstance(x, str)})
    if not widen:
        done(a, "no smoke list widens on %s: nothing filed" % (repo or se.get("checkout") or "the checkout"))
        return 0
    if (repo or "").lower() != THREAD_SKILL_REPO:
        done(a, "smokeEscapes read %s, not %s: %d widen(s) reported in step 17, nothing filed"
             % (repo or "no repo", THREAD_SKILL_REPO, len(widen)))
        return 0
    rid = span["reflection"]
    escapes = [e for e in se.get("escapes") or [] if isinstance(e, dict) and isinstance(e.get("attributed"), dict)]
    rows = {g.get("hub"): g for g in se.get("hubs") or [] if isinstance(g, dict)}
    plan, missing = [], []
    for hub in widen:
        mine = [e for e in escapes if hub in e["attributed"]]
        rollouts = sorted({r for r in (e.get("rollout") for e in mine)
                           if isinstance(r, str) and RR.SLUG_RE.fullmatch(r) and r not in RR.RESERVED})
        rollouts = rollouts[:RR.MAX_ROLLOUTS]
        if not rollouts:
            missing.append("%s widens (escapes %s), but no escape it counts names a rollout: report the widen, file "
                           "nothing" % (hub, rows.get(hub, {}).get("escapes")))
        plan.append((hub, rollouts, mine))
    if missing:
        for m in missing:
            say("smoke-widen: %s" % m)
        raise Stop("nothing written", 2)
    lines = read_reflections()
    closes = {d.get("id"): d for d in lines if d.get("kind") == "reflection"}
    vault = Vault(a.tasks_dir)
    left = []
    for hub, rollouts, mine in plan:
        shape = SMOKE_WIDEN_SHAPE % hub
        key = RR.watch_id(SMOKE_WIDEN_RULE, shape)
        # quiet until a new escape (slow-return's rule): the newest earlier Reflection's line for this key, that
        # Reflection closed, its task Landed or gone, and every attributed escape at or before its close's until
        earlier = [d for d in lines if d.get("kind") == "proposal" and d.get("altitude") == "bug" and d.get("id") == key
                   and d.get("reflection") != rid]
        if earlier:
            prior = earlier[-1]
            close = closes.get(prior.get("reflection"))
            horizon = _ts({"ts": close.get("until")}) if close else None
            slug = prior.get("vaultTask") if isinstance(prior.get("vaultTask"), str) else None
            if horizon is not None and slug:
                note = vault.find(slug)
                status = "gone" if note is None else status_of(note)
                ats = [_ts({"ts": e.get("at")}) for e in mine]
                if (note is None or status in LANDED) and all(t is not None and t <= horizon for t in ats):
                    print("quiet %s: [[%s]] (%s) answered its escapes to %s: nothing filed until a new escape"
                          % (hub, slug, status, fmt(horizon)))
                    continue
        left.append((hub, rollouts, mine, shape))
    if not left:
        return 0
    # The pre-check: file_bug's outcome for every hub, in its own order, before the first write
    refuse_closed(lines, rid)
    zone()
    day = mdate(to_ms(span.get("until"), "the span's until"))
    todo = [(hub, rollouts, mine, shape, "thread-skill-smoke-widen-%s-%s" % (smoke_words(hub), day))
            for hub, rollouts, mine, shape in left]
    problems = bug_refusals(lines, rid, vault, [(hub, rollouts, SMOKE_WIDEN_RULE, shape, new_slug)
                                                for hub, rollouts, _mine, shape, new_slug in todo])
    if problems:
        for hub, why in problems:
            say("smoke-widen: %s: %s" % (hub, why))
        raise Stop("nothing written", 2)
    for hub, rollouts, mine, shape, new_slug in todo:
        slug, filed = file_bug(a, span, rollouts, SMOKE_WIDEN_RULE, shape, new_slug, SMOKE_WIDEN_TITLE % hub,
                               smoke_why(hub, rows.get(hub, {}), mine, se), None, "cites")
        if filed:
            done(a, "filed %s" % slug)
    return 0


def _minutes(hours):
    """A median in Slot hours as whole minutes, or `none`."""
    return "none" if not isinstance(hours, (int, float)) or isinstance(hours, bool) else "%d" % round(hours * 60)


def size_why(size, entry, block):
    """The size re-read's task text: the estimate and where it lives, each agreeing reading's window, count and median,
    the pool's count and median, the build-day re-read the fixer makes (a change only when its median sits outside the
    estimate's margin band, the reading's own rule), every place the number lives, and that the bands stay. It never
    names the reading's `to`: these figures are evidence, and the fixer re-reads on build day."""
    by = block.get("bySize") if isinstance(block.get("bySize"), dict) else {}
    est = entry.get("estimateMinutes")
    i = GR.SIZES.index(size)
    sides = []
    if i > 0:
        sides.append("above %s's %s" % (GR.SIZES[i - 1], (by.get(GR.SIZES[i - 1]) or {}).get("estimateMinutes")))
    if i + 1 < len(GR.SIZES):
        sides.append("below %s's %s" % (GR.SIZES[i + 1], (by.get(GR.SIZES[i + 1]) or {}).get("estimateMinutes")))
    agreeing = [r for r in entry.get("readings") or [] if isinstance(r, dict) and r.get("agrees") is True]
    pooled = entry.get("pooled") if isinstance(entry.get("pooled"), dict) else {}
    margin = block.get("margin")
    if not isinstance(margin, (int, float)) or isinstance(margin, bool):
        margin = GR.SIZE_MARGIN
    return ("SIZE_MINUTES[\"%s\"] is %s agent minutes (skills/_shared/scripts/estate-rank.py, pinned to "
            "skills/_shared/readiness-grade.md § The ranking's table). The Grade log's timed %s episodes read %s it in "
            "%d readings running (rule: %s): %s; pooled, %s timed, median %s min. These figures are the evidence, never "
            "the number to copy. On build day run `python3 skills/reflect/scripts/grades.py --since %s` and read "
            "`grades.window.bySize.%s.slotHours.median` x 60, in minutes. Change the number only when that median sits "
            "outside %g to %g minutes (the rule's margin, %g of %s either way), and then to its nearest 10, which must "
            "differ from %s and sit strictly %s; else change nothing and close this task saying what it read. The "
            "number lives in skills/_shared/scripts/estate-rank.py's SIZE_MINUTES and its comment, "
            "skills/_shared/readiness-grade.md § The ranking (the table, and a paragraph for this re-read beside L's "
            "and M's), and the tests that pin it: tests/contracts/readiness-grade.test.mjs's c3 control strings, "
            "tests/estate-rank.test.mjs's agent minutes, attention minutes and leverage, "
            "tests/reflect-grades.test.mjs's estimateHours, and tests/reflect-weekly-watch.test.mjs's margin band. "
            "§ Size, deadlines and review's bands stay: the fix is the number, never what is graded %s."
            % (size, est, size, entry.get("direction"), len(agreeing), GR.SIZE_RULE,
               "; ".join("%s to %s, %s timed, median %s min" % (r.get("since"), r.get("until"), r.get("timed"),
                                                                _minutes(r.get("medianHours"))) for r in agreeing),
               pooled.get("timed"), _minutes(pooled.get("medianHours")), pooled.get("since"), size,
               est * (1 - margin), est * (1 + margin), margin, est, est, " and ".join(sides), size))


def cmd_size_reread(a):
    """size-reread (the module docstring's): one dated task per size grades.sizes reads ready and holds not, through
    bug's path; every refusal is worked out before the first write, then one line per size, S, M, L."""
    span = read_span(a.span)
    grades = span.get("grades")
    block = grades.get("sizes") if isinstance(grades, dict) else None
    if not isinstance(block, dict):
        raise Stop("--span %s has no grades.sizes (a span from before p61-4): a new span is a new Reflection" % a.span, 2)
    by = block.get("bySize") if isinstance(block.get("bySize"), dict) else {}
    if not by:
        done(a, "no size re-read: the Grade log was not read")
        return 0
    rid = span["reflection"]
    order = [x for x in GR.SIZES if isinstance(by.get(x), dict)]
    rereads = [x for x in order if x in (block.get("rereads") or [])]
    plan, problems = {}, []
    for size in rereads:
        e = by[size]
        est = e.get("estimateMinutes")
        rollouts = sorted({r for r in e.get("rollouts") or [] if isinstance(r, str) and RR.SLUG_RE.fullmatch(r)
                           and r not in RR.RESERVED})[:RR.MAX_ROLLOUTS]
        if not isinstance(est, int) or isinstance(est, bool):
            problems.append((size, "it is ready, but names no estimate: report it, file nothing"))
        elif not rollouts:
            problems.append((size, "it is ready (to %s), but no episode it pools names a rollout: report it, file nothing"
                             % e.get("to")))
        else:
            plan[size] = (rollouts, GR.SIZE_SHAPE % (size, est))
    if rereads:
        lines = read_reflections()
        refuse_closed(lines, rid)
        zone()
        day = mdate(to_ms(span.get("until"), "the span's until"))
        plan = {x: (rollouts, shape, "thread-skill-size-reread-%s-%s" % (x.lower(), day))
                for x, (rollouts, shape) in plan.items()}
        problems += bug_refusals(lines, rid, Vault(a.tasks_dir), [(x, rollouts, GR.SIZE_RULE, shape, new_slug)
                                                                  for x, (rollouts, shape, new_slug) in plan.items()])
    if problems:
        for size, why in problems:
            say("size-reread: %s: %s" % (size, why))
        raise Stop("nothing written", 2)
    agree = block.get("agree", GR.SIZE_AGREE)
    for size in order:
        e = by[size]
        if size in plan:
            rollouts, shape, new_slug = plan[size]
            slug, filed = file_bug(a, span, rollouts, GR.SIZE_RULE, shape, new_slug,
                                   SIZE_REREAD_TITLE % (size, e["estimateMinutes"]), size_why(size, e, block), None, "cites")
            if filed:
                done(a, "filed %s" % slug)
        elif isinstance(e.get("held"), dict):
            print("held %s: %s" % (size, e["held"].get("text")))
        else:
            readings = [r for r in e.get("readings") or [] if isinstance(r, dict)]
            now = readings[0] if readings else {}
            if now.get("reads") == "thin":
                print("thin %s: %s timed in this reading, under %s; thin in %s of %d readings: not read"
                      % (size, now.get("timed"), block.get("minTimed", GR.SIZE_MIN_TIMED), e.get("thin"), len(readings)))
            else:
                print("reads %s: %s (median %s min against %s), %s of %s agreeing"
                      % (size, now.get("reads"), _minutes(now.get("medianHours")), e.get("estimateMinutes"),
                         e.get("agreement"), agree))
    return 0


def _key_moved(moved, repo, key):
    """Whether `moved`, a set of (repo lowercased, key) pairs, moves `key` for `repo`: its own pair, or any repo's for a
    machine-wide key (score.py's MACHINE_KEYS, p57-5: capacity_max is one value for the Mac). Span.knobs' revert hold
    and held_trades' revert skip read it."""
    return (repo.lower(), key) in moved or (key in SCORE.MACHINE_KEYS and any(k == key for _r, k in moved))


def landed_line(tunings, rid, repo, key, rule, direction, proposers):
    for d in tunings:
        if d["_voided"] or d.get("auto") is not True or d.get("reflection") != rid or isinstance(d.get("reverts"), str):
            continue
        if d["repo"].lower() != repo.lower() or d.get("rollout") not in proposers:
            continue
        for e in d.get("applied") or []:
            if isinstance(e, dict) and e.get("key") == key and e.get("rule") == rule and \
                    isinstance(e.get("to"), int) and isinstance(e.get("from"), int) and \
                    SCORE._sign(e["to"] - e["from"]) == direction:
                return d
    return None


def knob_lines(span, tunings):
    """The `proposal` lines (altitude knob) `knobs` writes for span's Reflection, in order: one per knob_key over the
    read rollouts' proposals, then one per entry of each revert tune.py wrote for it. close checks each is written."""
    rid = span["reflection"]
    knobs = span.get("knobs") or {}
    land = {x["id"]: x for x in knobs.get("land") or []}
    held = {}
    for x in knobs.get("held") or []:
        held.setdefault(x["id"], {})[x.get("rollout")] = x
    groups = {}
    for e in span["rollouts"]:
        if e.get("mode") != "read" or not e.get("repo"):
            continue
        for p in e.get("proposals") or []:
            if p.get("knob_key"):
                groups.setdefault(p["knob_key"], []).append((e, p))
    out = []
    for kid in sorted(groups):
        members = groups[kid]
        e0, p0 = members[0]
        newest = max(members, key=lambda m: Span.newest_key(m[0]))
        src = land.get(kid) or {"from": newest[1].get("from"), "to": newest[1].get("to"), "ranAt": newest[1].get("ranAt")}
        proposers = sorted({e["rollout"] for e, _p in members})
        fields = {"id": kid, "altitude": "knob", "reflection": rid, "rollouts": proposers, "repo": e0["repo"],
                  "key": p0["key"], "rule": p0["rule"], "direction": p0["direction"], "from": src["from"],
                  "to": src["to"], "ranAt": src["ranAt"]}
        hit = landed_line(tunings, rid, e0["repo"], p0["key"], p0["rule"], p0["direction"], proposers)
        if hit is not None:
            fields.update(landed=True, auto=True, tuning=hit["id"])
        else:
            fields["landed"] = False
            if kid in land:
                # p57-5: another repo's auto line of this Reflection moved the machine-wide key (--auto run out of land
                # order), so tune.py's check (4) held this one: its words, never "not run"
                other = next((d for d in tunings if p0["key"] in SCORE.MACHINE_KEYS and not d["_voided"]
                              and d.get("auto") is True and d.get("reflection") == rid
                              and str(d.get("repo") or "").lower() != e0["repo"].lower()
                              and any(isinstance(x, dict) and x.get("key") == p0["key"]
                                      for x in d.get("applied") or [])), None)
                fields["held"] = ("Reflection %s already moved %s (%s)" % (rid, p0["key"], other.get("id")) if other
                                  else "eligible: tune.py --auto was not run")
            else:
                mine = held.get(kid) or {}
                why = (mine.get(newest[0]["rollout"]) or next(iter(mine.values()), {})).get("reason")
                fields["held"] = str(why or "not in span's knobs: re-run span")[:300]
        out.append(fields)
    for d in tunings:
        if d["_voided"] or d.get("auto") is not True or d.get("reflection") != rid or not isinstance(d.get("reverts"), str):
            continue
        for e in d.get("applied") or []:
            if not isinstance(e, dict) or not all(isinstance(e.get(k), int) for k in ("from", "to", "ranAt")) or \
                    not isinstance(e.get("key"), str) or not isinstance(e.get("rule"), str):
                say("revert line %s: an applied entry is not well formed: skipped" % d.get("id"))
                continue
            direction = SCORE._sign(e["to"] - e["from"])
            out.append({"id": RR.knob_key(d["repo"], e["key"], e["rule"], direction), "altitude": "knob", "reflection": rid,
                        "rollouts": [d.get("rollout")], "repo": d["repo"], "key": e["key"], "rule": e["rule"],
                        "direction": direction, "from": e["from"], "to": e["to"], "ranAt": e["ranAt"], "landed": True,
                        "auto": True, "reverts": d["reverts"], "tuning": d["id"]})
    return out


def ledger_record(lines, rid):
    """This Reflection's `time-lost` record line, or None."""
    return next((d for d in LEDGER.tl_lines(lines) if d.get("source") == "record" and d.get("reflection") == rid), None)


def ledger_audit(lines, rid):
    """This Reflection's `time-lost` audit line, or None."""
    return next((d for d in LEDGER.tl_lines(lines) if d.get("source") == "audit" and d.get("reflection") == rid), None)


def attention_record(lines, rid):
    """This Reflection's latest `attention` line, or None (a changed re-run appends one; readers take the last)."""
    return next((d for d in reversed(lines) if isinstance(d, dict) and d.get("kind") == "attention"
                 and d.get("reflection") == rid), None)


def cmd_knobs(a):
    span = read_span(a.span)
    rid = span["reflection"]
    lines = read_reflections()
    refuse_closed(lines, rid)
    if isinstance(span.get("ledger"), dict) and ledger_record(lines, rid) is None:
        raise Stop("Reflection %s has no Time-lost ledger line: run ledger (tune.py --auto holds a ceiling raise "
                   "without it): nothing written" % rid, 2)
    out = knob_lines(span, read_tunings())
    for f in out:
        try:
            RR.check(None, "proposal", None, f)
        except RR.Refused as e:
            raise Stop("the run record refused knob %s: %s: nothing written" % (f["id"], e), 2)
    have = {d.get("id") for d in lines if d.get("kind") == "proposal" and d.get("altitude") == "knob"
            and d.get("reflection") == rid}
    for f in out:
        state = "landed %s" % f["tuning"] if f.get("landed") else "held: %s" % f.get("held")
        if f["id"] in have:
            print("exists %s %s" % (f["id"], f["key"]))
            continue
        write_line("proposal", f, a.dry_run)
        have.add(f["id"])
        done(a, "knob %s %s %s -> %s %s" % (f["id"], f["key"], f["from"], f["to"], state))
    if not out:
        print("no knob proposals")
    return 0


# ---- the Time-lost ledger (p29-11, ADR 0051) -------------------------------------------------------------------------

def hfmt(x):
    """Hours as printed: up to 3 places, no trailing zeros (2, 0.25, 12.125)."""
    try:
        return ("%.3f" % float(x)).rstrip("0").rstrip(".")
    except (TypeError, ValueError):
        return str(x)


def read_json(path, what):
    try:
        with open(expand(path), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError) as e:
        raise Stop("%s %s cannot be read as JSON: %s" % (what, path, e), 1)


def cmd_ledger(a):
    span = read_span(a.span)
    rid = span["reflection"]
    led = span.get("ledger")
    if not isinstance(led, dict) or not isinstance(led.get("row"), dict) or not isinstance(led.get("audit"), dict):
        raise Stop("--span %s has no ledger block (a span from before p29-11): a new span is a new Reflection" % a.span, 2)
    lines = read_reflections()
    refuse_closed(lines, rid)
    zone()
    tl = LEDGER.tl_lines(lines)
    plan = []  # (fields, what) in write order: the baseline, the audit, the record line, the Watch line
    if not any(d.get("source") == "baseline" for d in tl):
        plan.append(("time-lost", LEDGER.baseline_line(), "baseline %s" % LEDGER.BASELINE["month"]))
    audit = led["audit"]
    mine = ledger_audit(lines, rid)
    if a.audit:
        if not audit.get("due"):
            raise Stop("no Monthly audit is due this reading (%s's audit is in): --audit is refused, nothing written"
                       % audit.get("month"), 2)
        doc = read_json(a.audit, "--audit")
        known = read_json(audit.get("intervalsFile") or "", "the intervals file").get("intervals") or []
        try:
            fields = LEDGER.audit_line(doc, audit, rid, known)
        except (ValueError, KeyError, TypeError) as e:
            raise Stop("the audit is refused: %s: nothing written" % e, 2)
        fields.update(ran_on(a))
        if not any(x["read"] for x in fields["audit"]["sources"]):
            say("the audit read no source: it is recorded with each source's why, and it still closes %s"
                % fields["month"])
        if mine is None:
            n = fields["audit"]
            plan.append(("time-lost", fields, "audit %s (%d entr%s, %d gap%s)" % (
                fields["month"], len(n["entries"]), "y" if len(n["entries"]) == 1 else "ies", len(n["gaps"]),
                "" if len(n["gaps"]) == 1 else "s")))
    elif audit.get("due") and mine is None:
        raise Stop("the Monthly audit is due (%s, %s .. %s): run it (SKILL step 10a) and pass --audit <audit.json>: "
                   "nothing written" % (audit.get("month"), audit.get("since"), audit.get("until")), 2)
    row = led["row"]
    if ledger_record(lines, rid) is None:
        plan.append(("time-lost", row, "record"))
    top = row.get("top")
    prev = next((d for d in reversed(LEDGER.tl_lines(lines, rid)) if d.get("source") == "record"), None)
    watch = led.get("watch") or {}
    if top is not None and LEDGER.sighted(top, prev, [d for d in lines if d.get("reflection") != rid]) \
            and watch.get("class") == top:
        if not watch.get("rollouts"):
            say("the ledger's Watch on %s names no rollout slug: not written" % top)
        elif not any(d.get("kind") == "watch" and d.get("id") == watch.get("id") and d.get("reflection") == rid
                     for d in lines):
            plan.append(("watch", LEDGER.watch_line(watch, rid), "watch %s (%s)" % (watch["id"], top)))
    for kind, fields, _what in plan:
        check_line(kind, fields)
    for kind, fields, _what in plan:
        write_line(kind, fields, a.dry_run)
    if not plan:
        print("exists ledger %s" % rid)
        return 0
    h = row.get("hours") or {}
    head = ("top %s (%s h)" % (top, hfmt(h.get(top))) if top else "no time lost") + " of %s h" % hfmt(sum(h.values()))
    done(a, "ledger %s: %s; %s written" % (rid, head, ", ".join(w for _k, _f, w in plan)))
    return 0


# ---- the attention ledger (p30-7, ADR 0056) --------------------------------------------------------------------------

LINE_KEYS = ("v", "ts", "host", "rollout", "task", "kind")
RAN_ON_KEYS = ("model", "effort")


def ran_on(a):
    """{model, effort}: the model and effort a session-run line ran on (p46-6, ADR 0079 decision 5), --model and
    --effort verbatim, each left off when not given or empty. A skill cannot read or set its own model, so the session
    names it; nothing here reads a ladder. ledger's audit line, attention's line and close's reflection line take it."""
    return {k: getattr(a, k) for k in RAN_ON_KEYS if getattr(a, k, "")}


def cmd_attention(a):
    span = read_span(a.span)
    rid = span["reflection"]
    att = span.get("attention")
    if not isinstance(att, dict) or not isinstance((att.get("questions") or {}).get("items"), list) \
            or not isinstance((att.get("trails") or {}).get("counts"), dict):
        raise Stop("--span %s has no attention block (a span from before p30-7, or one whose attention read failed): "
                   "a new span is a new Reflection" % a.span, 2)
    lines = read_reflections()
    refuse_closed(lines, rid)
    owners = read_json(a.owners, "--owners") if a.owners else None
    try:
        fields, trims = ATTN.ledger_line(att, owners, a.rest_unknown, rid, span.get("since"), span.get("until"),
                                         ran_on(a))
    except ValueError as e:
        raise Stop("the owners are refused: %s: nothing written" % e, 2)
    lists, dropped = ATTN.circling_items(att)
    plan, said = [], []  # (kind, fields, what) in write order: the attention line, then each rule's Watch
    have = attention_record(lines, rid)

    def labels(d):  # a line as a re-run compares it: what ran (ran_on()) is never a change of its labels
        return json.dumps({k: v for k, v in d.items() if k not in LINE_KEYS + RAN_ON_KEYS}, sort_keys=True)

    if have is not None and labels(have) == labels(fields):
        said.append("exists attention %s" % rid)
    else:
        plan.append(("attention", fields, "attention line"))
    for rule in RR.CIRCLING_RULES:
        items = lists[rule]
        if not items:
            continue
        wid = ATTN.CIRCLING_IDS[rule]
        fresh = ATTN.fresh_items(lines, rule, items)
        if not fresh:
            said.append("held %s: every item was in a closed cycle" % wid)
            continue
        w = ATTN.watch_line(rule, fresh, rid)
        mine = [d for d in lines if d.get("kind") == "watch" and d.get("id") == wid and d.get("reflection") == rid]
        if mine:
            had = {x for x in mine[-1].get("rollouts") or [] if isinstance(x, str)}
            if set(w["rollouts"]) == had:
                said.append("exists %s" % wid)
                continue
            if not set(w["rollouts"]) > had:
                said.append("held %s: this reading's line names [%s]; this run's fresh items are [%s]" % (
                    wid, ", ".join(sorted(had)), ", ".join(sorted(w["rollouts"]))))
                continue
        plan.append(("watch", w, "watch %s (%s, %d item%s)" % (wid, rule, len(w["rollouts"]),
                                                              "" if len(w["rollouts"]) == 1 else "s")))
    for kind, f, _what in plan:
        check_line(kind, f)
    for rule, slug in dropped:
        print("flag: dropped %s from %s: not a rollout slug" % (slug, rule))
    q = fields["questions"]
    if q["unlabelled"]:
        print("flag: %d of %d questions unlabelled, written as unknown" % (q["unlabelled"], q["asked"]))
    for t in trims:
        print("flag: %s" % t)
    for line in said:
        print(line)
    for kind, f, _what in plan:
        write_line(kind, f, a.dry_run)
    if plan:
        done(a, "attention %s: %d questions (%d yours, %d unlabelled), %d trails, %d circling; %s written" % (
            rid, q["asked"], q["byOwner"]["yours"], q["unlabelled"], fields["trails"]["count"],
            len(fields["circling"]["W1"]) + len(fields["circling"]["W2"]), ", ".join(w for _k, _f, w in plan)))
    return 0


def gap_listings(vault, rid):
    """{(n, month)} of the `- gap` lines under `## Reflection <rid>` in every decision task that is not dropped (Work/Tasks
    and Archive alike)."""
    out = set()
    if not vault.root.is_dir():
        return out
    heading = "## Reflection %s" % rid
    for p in sorted(vault.root.rglob("thread-skill-decisions-*.md")):
        if not DECISION_SLUG_RE.match(p.stem):
            continue
        rec = RP.Rec(p, "")
        if rec.fm is None or "decisions" not in rec.tags or rec.status == "dropped":
            continue
        inside = False
        for line in rec.body.split("\n"):
            if line.startswith("## "):
                inside = line.strip() == heading
                continue
            m = GAP_LINE_RE.match(line) if inside else None
            if m:
                out.add((int(m.group(1)), m.group(2)))
    return out


def audit_part(audit):
    """The decision task's audit part (p29-11): the lead, found and recorded hours by class, the sources read and unread,
    and one `- gap <n> <YYYY-MM>: ...` line per gap."""
    a = audit.get("audit") or {}
    found = audit.get("hours") or {}
    rec = audit.get("recorded") or {}
    read = [s["source"] for s in a.get("sources") or [] if s.get("read")]
    unread = ["%s (%s)" % (s["source"], s.get("why") or "no why") for s in a.get("sources") or [] if not s.get("read")]
    out = [AUDIT_LEAD % (audit.get("month"), audit.get("since"), audit.get("until")),
           "Found (recorded): %s" % ", ".join("%s %s h (%s h)" % (c, hfmt(found.get(c, 0)), hfmt(rec.get(c, 0)))
                                              for c in LEDGER.CLASSES),
           "Sources: read %s; unread %s" % (", ".join(read) or "none", ", ".join(unread) or "none")]
    for n, g in enumerate(a.get("gaps") or [], 1):
        out.append("- gap %d %s: %s; evidence %s" % (n, audit.get("month"), fold(g.get("what")), fold(g.get("evidence"))))
    return out


# ---- decide --------------------------------------------------------------------------------------------------------

def decision_text(slug, title, captured):
    return "\n".join([
        "---", "tags: [task, ai, decisions]", "status: open", "priority: high", "projects: %s" % PROJECTS, "contexts: []",
        "captured: %s" % captured, "launch: cc-thread", "---", "",
        "# %s" % title, "", "## Notes", "",
        "Conversation-gated: the weekly Reflection's rule proposals, Watches to confirm and held trades (a knob ADR 0037 "
        "d1 leaves to Lachy), decided by Lachy at Chorus's Thursday Reflection Routine (Chorus ADR 0095) through "
        "`/thread:reflect --decide [[%s]]`, never during a run (ADR 0037 d5). Never schedule or reshuffle it." % slug, "",
        "## Launch", "", "- **Launch:** `cc-thread`", "- **MCP:** none", "",
        "## Resume prompt", "", "Paste into a fresh agent session:", "", "```",
        "You're picking up \"%s\", the weekly Reflection's decision task." % title,
        "Launch: cc-thread",
        "Context: one ## Reflection <id> section per Reflection below, and ## Still open.",
        "Next move: /thread:reflect --decide [[%s]]" % slug,
        "```", "",
    ])


def cut_rollouts(w):
    """A Watch's rollouts for a rule line, sorted and cut to run_record's MAX_ROLLOUTS (a ledger Watch's union across
    readings can name more; the cut is said on stderr)."""
    if len(w["rollouts"]) > RR.MAX_ROLLOUTS and w["id"] not in _CUT:
        _CUT.add(w["id"])
        say("Watch %s names %d rollouts: its rule line names the first %d, sorted"
            % (w["id"], len(w["rollouts"]), RR.MAX_ROLLOUTS))
    return sorted(w["rollouts"])[:RR.MAX_ROLLOUTS]


_CUT = set()  # the Watches cut_rollouts() has said it cut, so each is said once


def listed_elsewhere(note, rid):
    """The Watch ids an earlier `## Reflection <id>` section (not this Reflection's) lists as rule items."""
    out, inside = set(), False
    for line in note._body.split("\n"):
        if line.startswith("## "):
            inside = line.strip().startswith("## Reflection ") and line.strip() != "## Reflection %s" % rid
            continue
        if inside:
            m = re.match(r"^- ([0-9a-f]{8}): ", line)
            if m:
                out.add(m.group(1))
    return out


def fold(text, cap=TRADE_TEXT_MAX):
    """A free-text field on one line: newlines and runs of whitespace folded to one space, cut to `cap`."""
    return " ".join(str(text or "").split())[:cap]


def held_trades(span, tunings):
    """(trades, skipped): the knobs knob_lines() holds as Lachy's call (ADR 0037 d1: its held reason is tune.py
    auto_check's trade or caution), one per knob id, then the Fable ceilings span's arms block lists (arms_items(), p46-4).
    A trade on a repo and key a revert line of this Reflection moved is skipped as (kid, from, key): the revert comes
    first, and that from is stale (a machine-wide key's revert by any repo, _key_moved, p57-5). Each knob trade carries
    the newest proposer's (Span.newest_key, knob_lines' pick) evidence and caution, folded. A ceiling never enters
    skipped: a ceiling's revert (tune.py --ceiling-revert, p46-10) is its own line, and a trade or a caution is never
    ready, so no landing or revert of this Reflection moves it first."""
    lines = knob_lines(span, tunings)
    reverted = {(f["repo"].lower(), f["key"]) for f in lines if f.get("reverts")}
    newest = {}
    for e in span["rollouts"]:
        if e.get("mode") != "read" or not e.get("repo"):
            continue
        for p in e.get("proposals") or []:
            kid = p.get("knob_key")
            if kid and (kid not in newest or Span.newest_key(e) > Span.newest_key(newest[kid][0])):
                newest[kid] = (e, p)
    trades, skipped = [], []
    for f in lines:
        if f.get("landed") or f.get("reverts") or not TRADE_HELD_RE.match(str(f.get("held") or "")):
            continue
        if not isinstance(f.get("from"), int) or isinstance(f.get("from"), bool):
            say("knob %s %s: held as Lachy's call with from %r, no integer: not listed"
                % (f["id"], f["key"], f.get("from")))
            continue
        if _key_moved(reverted, f["repo"], f["key"]):
            skipped.append((f["id"], f["from"], f["key"]))
            continue
        e, p = newest.get(f["id"], ({}, {}))
        trades.append({"kid": f["id"], "from": f["from"], "to": f["to"], "key": f["key"], "rule": f["rule"],
                       "repo": f["repo"], "held": f["held"], "rollouts": f["rollouts"],
                       "newest": e.get("rollout") or f["rollouts"][-1],
                       "evidence": fold(p.get("evidence")), "caution": fold(p.get("caution"))})
    return trades + arms_items(span), skipped


def _pct(v):
    return isinstance(v, int) and not isinstance(v, bool)


def arms_items(span):
    """The Fable ceilings span's arms block lists for Lachy (p46-4; arms.py's hold order): one item per role whose item
    is set and that is not ready (p46-10: a ready move lands at step 14, tune.py --ceilings; arms.py sets no item on one,
    and a ready role is skipped here too), in arms.py's role order, each {kind arms, item, kid, from and to (integer
    percents), role, signal, direction, agreement, ready, held, caution ("" when none: arms.py sets it on a caution, and
    on a trade that breaches a Guardrail), evidence (tune.py's arms_evidence(): both arms' landed, Hands-off rate,
    Escapes and tokens per merge, `unknown` when null, and the agreeing Reflections, folded), rollouts (the read
    rollouts whose rows fed the role, sorted, cut to MAX_ROLLOUTS)}. decide reads its kid, from, rollouts and item,
    close its kid and from (as a knob trade's), arms_item_line() every field. A span with no arms block (one from before
    p46-4) lists none."""
    block = span.get("arms")
    roles = block.get("roles") if isinstance(block, dict) else None
    out = []
    for role in ARMS.ROLES:
        r = roles.get(role) if isinstance(roles, dict) else None
        if not isinstance(r, dict) or r.get("item") not in RR.ARMS_ITEMS or r.get("ready") is True:
            continue
        if not _pct(r.get("from")) or not _pct(r.get("to")) or not isinstance(r.get("kid"), str):
            say("arms %s: a %s item with no integer from or to, or no kid: not listed" % (role, r.get("item")))
            continue
        evidence = TUNE.arms_evidence(r)
        out.append({"kind": "arms", "item": r["item"], "kid": r["kid"], "from": r["from"], "to": r["to"], "role": role,
                    "signal": r.get("signal"), "direction": r.get("direction"), "agreement": r.get("agreement"),
                    "ready": r.get("ready") is True, "held": fold(r.get("held"), RR.ARMS_HELD),
                    "caution": fold(r.get("caution"), RR.ARMS_HELD), "evidence": fold(evidence, RR.ARMS_HELD),
                    "rollouts": sorted(x for x in r.get("rollouts") or [] if isinstance(x, str))[:RR.MAX_ROLLOUTS]})
    return out


def arms_item_line(tr):
    """A new Fable ceiling's item line in the decision task (p46-4; p46-10: a yes runs tune.py --ceiling-yes, which reads
    this line's head back)."""
    return "- ceiling %s at %s: Fable ceiling %s %s%% -> %s%% (%s); %s%s; evidence %s; rollouts %s; a yes runs tune.py " \
           "--ceiling-yes (SKILL.md § Deciding the decision task)" % (
               tr["kid"], tr["from"], tr["role"], tr["from"], tr["to"], tr["signal"], tr["held"],
               "; caution %s" % tr["caution"] if tr["caution"] else "", tr["evidence"] or "not given",
               ", ".join("[[%s]]" % r for r in tr["rollouts"]) or "none")


def trade_listings(vault):
    """One record per held-trade line of every decision task (thread-skill-decisions-<date>[-N].md tagged decisions,
    Work/Tasks and Archive alike): {slug, status, root, section, where, word, rid, kid, from}. where is item (a `- trade`
    or `- ceiling` line under `## Reflection <rid>`), moot (a `moot` line there) or still (a `## Still open` line, its
    rid read from the line); word is the line's own, `trade` or `ceiling` (None on a moot line); section is the rid of
    the `## Reflection` section a line sits under, else None. An item is moot when its slug and section hold a moot line
    for its (kid, from). A note with no frontmatter is skipped on stderr."""
    out = []
    if not vault.root.is_dir():
        return out
    for p in sorted(vault.root.rglob("thread-skill-decisions-*.md")):
        if not DECISION_SLUG_RE.match(p.stem):
            continue
        rec = RP.Rec(p, "")
        if rec.fm is None:
            say("skipped %s: no frontmatter (%s)" % (p.name, rec.err))
            continue
        if "decisions" not in rec.tags:
            continue
        base = {"slug": p.stem, "status": rec.status, "root": p.parent == vault.root}
        heading = None
        for line in rec.body.split("\n"):
            if line.startswith("## "):
                heading = line.strip()
                continue
            section = heading[len("## Reflection "):].strip() if heading and heading.startswith("## Reflection ") else None
            for where, regex, ok in (("item", TRADE_LINE_RE, section), ("moot", TRADE_MOOT_RE, section),
                                     ("still", TRADE_STILL_RE, heading == "## Still open")):
                m = regex.match(line) if ok else None
                if m:
                    word = {"item": line[2:].split(" ", 1)[0], "still": line.split(" ", 1)[0]}.get(where)
                    out.append(dict(base, section=section, where=where, word=word,
                                    rid=m.group(3) if where == "still" else section,
                                    kid=m.group(1), **{"from": int(m.group(2))}))
                    break
    moots = {(r["slug"], r["section"], r["kid"], r["from"]) for r in out if r["where"] == "moot"}
    for r in out:
        r["moot"] = r["where"] == "item" and (r["slug"], r["section"], r["kid"], r["from"]) in moots
    return out


def item_word(tr):
    """A held item's word on the decision task's lines: `ceiling` for a Fable ceiling (p46-4), else `trade`."""
    return "ceiling" if tr.get("kind") == "arms" else "trade"


def trade_line(tr):
    """A new trade's item line in the decision task."""
    return "- trade %s at %s: %s %s -> %s (%s); %s%s; evidence %s; repo %s; rollouts %s; a yes runs /thread:reflect " \
           "[[%s]] and picks %s (%s)" % (
               tr["kid"], tr["from"], tr["key"], tr["from"], tr["to"], tr["rule"], tr["held"],
               "; caution %s" % tr["caution"] if tr["caution"] else "", tr["evidence"] or "not given", tr["repo"],
               ", ".join("[[%s]]" % r for r in tr["rollouts"]), tr["newest"], tr["key"], tr["rule"])


def cmd_decide(a):
    span = read_span(a.span)
    rid = span["reflection"]
    lines = read_reflections()
    refuse_closed(lines, rid)
    # the ledger's Watch and the Monthly audit's gaps reach the task only through ledger's lines, and the section is
    # appended once (its heading marks the visit): a decide before ledger would leave close refusing for good
    if isinstance(span.get("ledger"), dict) and ledger_record(lines, rid) is None:
        raise Stop("Reflection %s has no Time-lost ledger line: run ledger (its Watch and the Monthly audit's gaps reach "
                   "the decision task through it): nothing written" % rid, 2)
    if isinstance(span.get("attention"), dict) and attention_record(lines, rid) is None:
        raise Stop("Reflection %s has no attention line: run attention (its circling Watches reach the decision task "
                   "through it): nothing written" % rid, 2)
    zone()
    until = _ts({"ts": span.get("until")})
    if until is None:
        raise Stop("--span %s has no until" % a.span, 2)
    ws = watches(lines, rid, until)
    decisions = {}
    if a.decisions:
        try:
            with open(expand(a.decisions), encoding="utf-8") as f:
                decisions = json.load(f)
        except (OSError, ValueError) as e:
            raise Stop("--decisions %s cannot be read as JSON: %s" % (a.decisions, e), 1)
        if not isinstance(decisions, dict):
            raise Stop("--decisions must be a JSON object {<watch id>: {why, amends}}", 2)
        for wid in decisions:
            w = ws.get(wid)
            if w is None or not w["recurring"]:
                why = "unknown" if w is None else "closed" if not w["open"] else "not recurring in Reflection %s" % rid
                raise Stop("--decisions names Watch %s, which is %s: only a recurring open Watch is a rule item" % (wid, why), 2)
    rules = sorted((w for w in ws.values() if w["recurring"]), key=lambda w: w["id"])
    confirm = sorted((w for w in ws.values() if w["open"] and w["sighted"] and w["sightings"] == 1
                      and not w["declinedBefore"]), key=lambda w: w["id"])
    trades, skipped = held_trades(span, read_tunings())
    audit = ledger_audit(lines, rid)
    gaps = ((audit or {}).get("audit") or {}).get("gaps") or []
    for kid, frm, key in skipped:
        print("trade %s at %s: a revert of %s comes first this Reflection" % (kid, frm, key))
    vault = Vault(a.tasks_dir)
    new_trades, still_trades = [], []  # still: (trade, the open task that lists it)
    if trades:
        if not vault.root.is_dir():
            raise Stop("--tasks-dir %s is not a directory" % vault.root, 1)
        listings = [r for r in trade_listings(vault) if r["where"] == "item" and not r["moot"]]
        for tr in trades:
            rows = [r for r in listings if (r["kid"], r["from"]) == (tr["kid"], tr["from"])]
            decided = sorted(r["slug"] for r in rows if r["status"] in DECIDED)
            if decided:
                print("%s %s at %s: decided in [[%s]]" % (item_word(tr), tr["kid"], tr["from"], decided[0]))
                continue
            open_ = sorted(r["slug"] for r in rows if r["root"] and r["status"] not in LANDED and r["section"] != rid)
            if open_:
                still_trades.append((tr, open_[0]))
            else:
                new_trades.append(tr)
    if not rules and not new_trades and not still_trades and not gaps:
        print("no rule proposal or held trade: no decision task")
        return 0
    for w in rules:  # every rule line passes run_record before the task is touched
        check_line("proposal", {"id": w["id"], "altitude": "rule", "reflection": rid, "rollouts": cut_rollouts(w),
                                "rule": w["rule"], "shape": w["shape"], "vaultTask": "thread-skill-decisions"})
    now = a.now
    now_t = to_ms(now, "--now") if now else now_ms()
    if not vault.root.is_dir():
        raise Stop("--tasks-dir %s is not a directory" % vault.root, 1)
    existing = [(p, rec) for p, rec in vault.open_root_notes() if "decisions" in rec.tags]
    if len(existing) > 1:
        say("%d open decision tasks (%s): the first is used" % (len(existing), ", ".join(p.stem for p, _r in existing)))
    tmp = None
    if existing:
        path, created = existing[0][0], False
        work = path
    else:
        day = mdate(now_t)
        slug = None
        for n in range(1, DECISION_SUFFIX_MAX + 1):
            cand = "thread-skill-decisions-%s%s" % (day, "" if n == 1 else "-%d" % n)
            if vault.taken(cand) is None:
                slug = cand
                break
        if slug is None:
            raise Stop("thread-skill-decisions-%s through -%d are all taken: a fault, not a new day" % (day, DECISION_SUFFIX_MAX), 2)
        text = decision_text(slug, "Thread Skill: the weekly Reflection's decisions (%s)" % day, day)
        path = vault.root / ("%s.md" % slug)
        if a.dry_run:
            tmp = tempfile.mkdtemp(prefix="thread-reflect-decide-")
            work = Path(tmp) / path.name
            work.write_text(text, encoding="utf-8")
        else:
            create(str(path), text, False)
            work = path
        created = True
    note = read_note(work)
    if note is None:
        raise Stop("cannot read %s" % work, 1)
    if REC._status(note) in LANDED:
        raise Stop("%s is %s: a done task is never written" % (path.stem, REC._status(note)), 2)
    heading = "## Reflection %s" % rid
    fresh = not note.has_heading(heading)
    old = REC._scalar(note.get("scheduled")) or None
    dropped = None
    if fresh and not created and old is not None:  # a task written before ADR 0037 d5's 2026-11-03 amendment
        note.remove("scheduled")
        dropped = old
    before = listed_elsewhere(note, rid)
    seen_until = mdate(until)
    new_items = [w for w in rules if w["id"] not in before]
    still = [w for w in rules if w["id"] in before]
    body = []  # the rule part, only beside a rule item: a task a held trade alone writes lists no Watch to confirm
    if rules:
        for w in new_items:
            d = decisions.get(w["id"]) or {}
            body.append("- %s: rule %s; shape %s; rollouts %s; why %s; amends %s" % (
                w["id"], w["rule"], w["shape"], ", ".join("[[%s]]" % r for r in cut_rollouts(w)),
                d.get("why") or "not given", d.get("amends") or "not given"))
        by_rollout = [w for w in confirm if w["unit"] != "readings"]
        by_reading = [w for w in confirm if w["unit"] == "readings"]
        if by_rollout:
            if body:
                body.append("")
            body.append("Watches to confirm (one rollout each; a yes files the rule's grill, a no records the decline):")
            body.extend("- confirm %s: rule %s; shape %s; rollout [[%s]]" % (w["id"], w["rule"], w["shape"], w["rollouts"][0])
                        for w in by_rollout)
        if by_reading:
            if body:
                body.append("")
            body.append("Watches to confirm in readings (the Time-lost ledger's and the circling detector's: one reading "
                        "each; a yes files the rule's grill, a no records the decline):")
            body.extend("- confirm %s: rule %s; shape %s; rollouts %s" % (
                w["id"], w["rule"], w["shape"], ", ".join("[[%s]]" % r for r in cut_rollouts(w))) for w in by_reading)
        if not new_items:
            lead = "No new rule items; still open: %s (see ## Still open)" % ", ".join(w["id"] for w in still)
            body = [lead] + ([""] + body if body else [])
    parts = []  # the trade part (knobs), then the Fable ceilings part (p46-4): each its lead and new items, else its still
    for kind, lead, line_of, none_new in ((False, TRADE_LEAD, trade_line, "No new trades"),
                                          (True, ARMS_LEAD, arms_item_line, "No new Fable ceilings")):
        new = [tr for tr in new_trades if (tr.get("kind") == "arms") == kind]
        old = [tr for tr, _s in still_trades if (tr.get("kind") == "arms") == kind]
        if new:
            parts.append([lead] + [line_of(tr) for tr in new])
        elif old:
            parts.append(["%s; still open: %s (see ## Still open)" % (none_new, ", ".join(
                "%s %s at %s" % (item_word(tr), tr["kid"], tr["from"]) for tr in old))])
    text = []
    for chunk in [body] + parts + [audit_part(audit) if gaps else []]:
        if chunk:
            text += ([""] if text else []) + chunk
    note.append_section(heading, "\n".join(text))
    for w in still:
        note.append_line("## Still open", "%s still open %s: Reflection %s, rollouts %s" % (
            w["id"], seen_until, rid, ", ".join("[[%s]]" % r for r in w["rollouts"])))
    for tr, lister in still_trades:
        note.append_line("## Still open", "%s %s at %s still open %s: Reflection %s, rollouts %s%s" % (
            item_word(tr), tr["kid"], tr["from"], seen_until, rid, ", ".join("[[%s]]" % r for r in tr["rollouts"]),
            "" if lister == path.stem else "; listed in [[%s]]" % lister))
    try:
        note.save(dry_run=a.dry_run)
    except OSError as e:
        raise Stop("cannot write %s: %s" % (path, e), 1)
    if a.dry_run:
        print("would write %s:\n%s" % (path, note.render()))
    if tmp:
        shutil.rmtree(tmp, ignore_errors=True)
    slug = path.stem
    have = {d.get("id") for d in lines if d.get("kind") == "proposal" and d.get("altitude") == "rule"
            and d.get("reflection") == rid}
    for w in rules:
        if w["id"] in have:
            continue
        write_line("proposal", {"id": w["id"], "altitude": "rule", "reflection": rid, "rollouts": cut_rollouts(w),
                                "rule": w["rule"], "shape": w["shape"], "vaultTask": slug}, a.dry_run)
    how = "new" if created else ("appended; scheduled %s dropped" % dropped) if dropped else "appended"
    done(a, "decision task %s (%s)" % (slug, how))
    return 0


# ---- close -----------------------------------------------------------------------------------------------------------

def cmd_close(a):
    span = read_span(a.span)
    rid = span["reflection"]
    lines = read_reflections()
    if closed(lines, rid):
        raise Stop("Reflection %s is closed: a second close is refused" % rid, 2)
    until = _ts({"ts": span.get("until")})
    since = _ts({"ts": span.get("since")})
    if until is None or since is None:
        raise Stop("--span %s has no since or until" % a.span, 2)
    ws = watches(lines, rid, until)
    sighted = {d.get("id") for d in lines if d.get("kind") == "watch" and d.get("reflection") == rid}
    mine = [d for d in lines if d.get("kind") == "proposal" and d.get("reflection") == rid]

    def ids(pred):
        return {d.get("id") for d in mine if pred(d)}

    # every writer refuses a closed Reflection, so a step skipped now is lost for good: name it, write nothing
    missing = []
    if isinstance(span.get("ledger"), dict) and ledger_record(lines, rid) is None:
        missing.append("no Time-lost ledger line from this Reflection: run ledger")
    if isinstance(span.get("attention"), dict) and attention_record(lines, rid) is None:
        missing.append("no attention line from this Reflection: run attention")
    tunings = read_tunings()
    unknobbed = sorted({f["id"] for f in knob_lines(span, tunings)} - ids(lambda d: d.get("altitude") == "knob"))
    if unknobbed:
        missing.append("knob %s ha%s no knob proposal line: run knobs" % (", ".join(unknobbed),
                                                                         "s" if len(unknobbed) == 1 else "ve"))
    ruled = ids(lambda d: d.get("altitude") == "rule")
    unruled = sorted(w["id"] for w in ws.values() if w["recurring"] and w["id"] not in ruled)
    if unruled:
        missing.append("Watch %s recur%s in this Reflection with no rule proposal line: run decide"
                       % (", ".join(unruled), "s" if len(unruled) == 1 else ""))
    # a held trade (ADR 0037 d1) needs a line from this Reflection in a decision task that is not dropped, unless a
    # done one already decided it; with no held trade close reads no vault
    trades, _skipped = held_trades(span, tunings)
    listed_in = set()
    if trades:
        vault = Vault(a.tasks_dir)
        if not vault.root.is_dir():
            raise Stop("--tasks-dir %s is not a directory" % vault.root, 1)
        listings = trade_listings(vault)
        unlisted = []
        for tr in trades:
            rows = [r for r in listings if (r["kid"], r["from"]) == (tr["kid"], tr["from"])]
            decided = any(r["where"] == "item" and not r["moot"] and r["status"] in DECIDED for r in rows)
            here = {r["slug"] for r in rows if r["status"] != "dropped" and r["rid"] == rid
                    and r["where"] in ("item", "still")}
            listed_in |= here
            if not decided and not here:
                unlisted.append("%s %s at %s" % (item_word(tr), tr["kid"], tr["from"]))
        if unlisted:
            missing.append("held %s ha%s no decision task line from this Reflection: run decide"
                           % (", ".join(unlisted), "s" if len(unlisted) == 1 else "ve"))
    # a Monthly audit's gaps (p29-11) need their `- gap` lines in a decision task that is not dropped
    audit = ledger_audit(lines, rid)
    gaps = ((audit or {}).get("audit") or {}).get("gaps") or []
    if gaps:
        vault = Vault(a.tasks_dir)
        if not vault.root.is_dir():
            raise Stop("--tasks-dir %s is not a directory" % vault.root, 1)
        listed = gap_listings(vault, rid)
        unlisted = [str(n) for n in range(1, len(gaps) + 1) if (n, audit.get("month")) not in listed]
        if unlisted:
            missing.append("audit gap %s of %s ha%s no decision task line from this Reflection: run decide"
                           % (", ".join(unlisted), audit.get("month"), "s" if len(unlisted) == 1 else "ve"))
    if missing:
        raise Stop("Reflection %s is not closed: %s" % (rid, "; ".join(missing)), 2)

    knob = [d for d in mine if d.get("altitude") == "knob"]
    breaches = set()
    for e in span["rollouts"]:
        if e.get("breachCounts"):
            for g in e.get("breached") or []:
                breaches.add((e.get("rollout"), g))
    counts = {
        "sightings": len(sighted),
        "newWatches": sum(1 for w in sighted if (ws.get(w) or {}).get("new")),
        "rules": len(ids(lambda d: d.get("altitude") == "rule")),
        "bugs": len(ids(lambda d: d.get("altitude") == "bug")),
        "filed": len(ids(lambda d: d.get("altitude") == "bug" and d.get("filed") is True)),
        "knobs": len({d.get("id") for d in knob if not d.get("reverts")}),
        "landed": len({d.get("id") for d in knob if not d.get("reverts") and d.get("landed") is True}),
        "reverted": len({d.get("id") for d in knob if d.get("reverts")}),
        "breaches": len(breaches),
    }
    quiet = counts["newWatches"] == 0 and counts["rules"] == 0 and counts["bugs"] == 0 and counts["breaches"] == 0
    read = sorted(e["rollout"] for e in span["rollouts"] if e.get("mode") == "read")
    only = sorted(e["rollout"] for e in span["rollouts"] if e.get("mode") == "escapes-only")
    repairs_only = sorted(e["rollout"] for e in span["rollouts"] if e.get("mode") == "repairs-only")
    fields = {"id": rid, "since": fmt(since), "until": fmt(until), "rollouts": read, "escapesOnly": only,
              "counts": counts, "quiet": quiet}
    if repairs_only:
        fields["repairsOnly"] = repairs_only
    fields.update(ran_on(a))
    task = next((d.get("vaultTask") for d in mine if d.get("altitude") == "rule" and d.get("vaultTask")), None)
    task = task or (sorted(listed_in)[0] if listed_in else None)
    if task:
        fields["decisionTask"] = task
    was, _ = RR.cadence(lines)
    fields["cadence"], _ = RR.cadence(lines + [{"kind": "reflection", "id": rid, "quiet": quiet}])
    # the arms line (p46-4): once per Reflection, before its reflection line, only when the block holds a row
    block, arms_fields = span.get("arms"), None
    if isinstance(block, dict) and ARMS.holds_row(block) and \
            not any(d.get("kind") == "arms" and d.get("reflection") == rid for d in lines):
        try:
            arms_fields = ARMS.line(block, rid, fmt(since), fmt(until))
        except (KeyError, TypeError, AttributeError) as e:
            raise Stop("--span %s's arms block is not arms.py's (%s: %s): nothing written" % (a.span, type(e).__name__, e), 2)
        check_line("arms", arms_fields)
    # fresh-review's arms line (p46-9): the same rule, after the arms line
    review, review_fields = span.get("freshReviewArms"), None
    if isinstance(review, dict) and ARMS.review_holds_row(review) and \
            not any(d.get("kind") == "review-arms" and d.get("reflection") == rid for d in lines):
        try:
            review_fields = ARMS.review_line(review, rid, fmt(since), fmt(until))
        except (KeyError, TypeError, AttributeError) as e:
            raise Stop("--span %s's freshReviewArms block is not arms.py's (%s: %s): nothing written"
                       % (a.span, type(e).__name__, e), 2)
        check_line("review-arms", review_fields)
    check_line("reflection", fields)
    if arms_fields is not None:
        write_line("arms", arms_fields, a.dry_run)
    if review_fields is not None:
        write_line("review-arms", review_fields, a.dry_run)
    write_line("reflection", fields, a.dry_run)
    done(a, "closed %s: %s, %s%s%s%s" % (rid, "quiet" if quiet else "not quiet",
                                         ", ".join("%s %d" % (k, v) for k, v in counts.items()),
                                         "; cadence %d -> %d" % (was, fields["cadence"]) if was != fields["cadence"] else "",
                                         "; arms written" if arms_fields is not None else "",
                                         "; review arms written" if review_fields is not None else ""))
    return 0


# ---- moot ------------------------------------------------------------------------------------------------------------

def cmd_moot(a):
    why = fold(a.why)
    if not why:
        raise Stop("--why must not be empty: say why the yes cannot apply", 2)
    vault = Vault(a.tasks_dir)
    if not vault.root.is_dir():
        raise Stop("--tasks-dir %s is not a directory" % vault.root, 1)
    path = vault.root / ("%s.md" % a.task)
    if not path.is_file():
        raise Stop("no note %s.md directly under %s" % (a.task, vault.root), 2)
    rec = RP.Rec(path, "root")
    if rec.fm is None or "decisions" not in rec.tags:
        raise Stop("[[%s]] is no decision task (%s)" % (
            a.task, "no frontmatter" if rec.fm is None else "its tags hold no decisions"), 2)
    if rec.status in LANDED:
        raise Stop("%s is %s: a done task is never written" % (a.task, rec.status), 2)
    mine = [r for r in trade_listings(vault) if r["slug"] == a.task and r["where"] == "item"
            and (r["kid"], r["from"]) == (a.trade, a.from_)]
    if not mine:
        raise Stop("[[%s]] lists no trade %s at %s" % (a.task, a.trade, a.from_), 2)
    open_ = [r for r in mine if not r["moot"]]
    if not open_:
        print("exists moot %s at %s in [[%s]]" % (a.trade, a.from_, a.task))
        return 0
    zone()
    day = mdate(to_ms(a.now, "--now") if a.now else now_ms())
    heading = "## Reflection %s" % open_[-1]["section"]
    note = read_note(path)
    if note is None:
        raise Stop("cannot read %s" % path, 1)
    note.append_line(heading, "moot %s at %s %s: %s" % (a.trade, a.from_, day, why))
    try:
        note.save(dry_run=a.dry_run)
    except OSError as e:
        raise Stop("cannot write %s: %s" % (path, e), 1)
    if a.dry_run:
        print("would write %s:\n%s" % (path, note.render()))
    done(a, "moot %s %s at %s in [[%s]] (%s)" % (open_[-1]["word"], a.trade, a.from_, a.task, heading))
    return 0


# ---- rung ------------------------------------------------------------------------------------------------------------

def cmd_rung(_a):
    try:
        ladder = LADDER.live_ladder(LADDER.load())
    except LADDER.LadderError as e:
        path = LADDER.default_path()
        where = path if e.line is None else "%s:%d" % (path, e.line)
        sys.stderr.write("ladder: %s: %s\n" % (where, e.reason))
        return e.code
    rungs = ladder["rungs"]
    top = rungs[-1]
    opus = [r for r in rungs if r["model"] == "opus"]
    if not opus:
        raise Stop("the ladder (%s) has no opus rung to report" % ladder["source"], 2)
    r = opus[-1]
    print(json.dumps({"rung": r["name"], "model": "opus", "effort": r["effort"], "judge": r["judge"],
                      "review": r["review"], "top": top["name"], "topModel": top["model"]}))
    return 0


# ---- the CLI ---------------------------------------------------------------------------------------------------------

class Parser(argparse.ArgumentParser):
    def error(self, message):
        say(message)
        sys.exit(2)


def positive(v):
    try:
        n = int(v)
    except ValueError:
        raise argparse.ArgumentTypeError("%r is not an integer" % v)
    if n < 1:
        raise argparse.ArgumentTypeError("%r is not >= 1" % v)
    return n


def main(argv):
    p = Parser(prog="reflect.py", description="The weekly reading's script half (ADR 0037 d3-d5).")
    sub = p.add_subparsers(dest="verb", parser_class=Parser)
    s = sub.add_parser("span")
    s.add_argument("--since")
    s.add_argument("--until")
    s.add_argument("--fold", action="store_true")
    s.add_argument("--tasks-dir")
    s.add_argument("--config")
    s.add_argument("--now", help="tests only: an aware ISO-8601 instant read as now (the clamp and the default until)")
    s.add_argument("--checkout", help="slowTier's checkout (p54-18): default the engine's own tree")
    s.add_argument("--out", required=True)
    w = sub.add_parser("watch")
    w.add_argument("--span", required=True)
    w.add_argument("--rollout", action="append", required=True)
    w.add_argument("--rule", required=True)
    w.add_argument("--shape", required=True)
    w.add_argument("--count", type=positive, required=True)
    w.add_argument("--dry-run", action="store_true")
    r = sub.add_parser("raised")
    r.add_argument("--watch", required=True)
    r.add_argument("--reflection", required=True)
    g = r.add_mutually_exclusive_group()
    g.add_argument("--confirmed", action="store_true")
    g.add_argument("--declined", action="store_true")
    r.add_argument("--dry-run", action="store_true")
    b = sub.add_parser("bug")
    b.add_argument("--span", required=True)
    b.add_argument("--rule", required=True)
    b.add_argument("--shape", required=True)
    b.add_argument("--slug", required=True)
    b.add_argument("--title", required=True)
    b.add_argument("--why", required=True)
    b.add_argument("--rollout", action="append", required=True)
    b.add_argument("--fixes")
    b.add_argument("--tasks-dir")
    b.add_argument("--dry-run", action="store_true")
    sa = sub.add_parser("suite-audit")
    sa.add_argument("--span", required=True)
    sa.add_argument("--tasks-dir")
    sa.add_argument("--dry-run", action="store_true")
    sr = sub.add_parser("slow-return")
    sr.add_argument("--span", required=True)
    sr.add_argument("--tasks-dir")
    sr.add_argument("--dry-run", action="store_true")
    sw = sub.add_parser("smoke-widen")
    sw.add_argument("--span", required=True)
    sw.add_argument("--tasks-dir")
    sw.add_argument("--dry-run", action="store_true")
    sz = sub.add_parser("size-reread")
    sz.add_argument("--span", required=True)
    sz.add_argument("--tasks-dir")
    sz.add_argument("--dry-run", action="store_true")
    k = sub.add_parser("knobs")
    k.add_argument("--span", required=True)
    k.add_argument("--dry-run", action="store_true")
    led = sub.add_parser("ledger")
    led.add_argument("--span", required=True)
    led.add_argument("--audit")
    led.add_argument("--model", default="")
    led.add_argument("--effort", default="")
    led.add_argument("--dry-run", action="store_true")
    att = sub.add_parser("attention")
    att.add_argument("--span", required=True)
    att.add_argument("--owners")
    att.add_argument("--rest-unknown", action="store_true")
    att.add_argument("--model", default="")
    att.add_argument("--effort", default="")
    att.add_argument("--dry-run", action="store_true")
    d = sub.add_parser("decide")
    d.add_argument("--span", required=True)
    d.add_argument("--decisions")
    d.add_argument("--tasks-dir")
    d.add_argument("--now", help="tests only: an aware ISO-8601 instant")
    d.add_argument("--dry-run", action="store_true")
    c = sub.add_parser("close")
    c.add_argument("--span", required=True)
    c.add_argument("--tasks-dir")
    c.add_argument("--model", default="")
    c.add_argument("--effort", default="")
    c.add_argument("--dry-run", action="store_true")
    m = sub.add_parser("moot")
    m.add_argument("--task", required=True)
    m.add_argument("--trade", required=True)
    m.add_argument("--from", dest="from_", type=int, required=True)
    m.add_argument("--why", required=True)
    m.add_argument("--tasks-dir")
    m.add_argument("--now", help="tests only: an aware ISO-8601 instant")
    m.add_argument("--dry-run", action="store_true")
    sub.add_parser("rung")
    a = p.parse_args(argv)
    verbs = {"span": lambda x: Span(x).run(), "watch": cmd_watch, "raised": cmd_raised, "bug": cmd_bug,
             "suite-audit": cmd_suite_audit, "slow-return": cmd_slow_return, "smoke-widen": cmd_smoke_widen,
             "size-reread": cmd_size_reread,
             "ledger": cmd_ledger, "attention": cmd_attention, "knobs": cmd_knobs, "decide": cmd_decide,
             "close": cmd_close, "moot": cmd_moot, "rung": cmd_rung}
    if a.verb not in verbs:
        p.error("a verb is required: %s" % ", ".join(verbs))
    try:
        return verbs[a.verb](a)
    except Stop as e:
        say(str(e))
        return e.code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
