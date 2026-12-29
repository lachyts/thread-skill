#!/usr/bin/env python3
"""The Run record's one writer (ADR 0032; p15-1). This docstring is the schema's only copy.

python >= 3.8, stdlib only: hooks may run it under /usr/bin/python3, so no 3.10+ syntax. Called as:

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/run_record.py emit --kind <kind> \\
        [--rollout <slug>] [--task <slug>] [--json <object>|-] [--ts <stamp>]  || true
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/run_record.py dir

or imported by path (importlib.util.spec_from_file_location, git-env-canary.py's _load_reconcile pattern):

    emit(rollout, kind, task=None, fields=None, *, ts=None, env=None, strict=False) -> bool
    check(rollout, kind, task=None, fields=None, *, ts=None) -> None   (raises Refused exactly where emit would
                                           refuse, and writes nothing: reflect.py checks a whole pass first)
    events_dir(env=None) -> str            record_path(rollout, env=None) -> str
    normalise_slug(value) -> str           Refused, KINDS, TERMINAL_STATUSES, REVIEWS, TUNINGS, REFLECTIONS, GRADE_LOG,
                                           NOTE_OVERLAPS, MASTER_RUNS, RESERVED, MAX_LINE, MAX_FAILING,
                                           FAILING_NAME, MAX_MASTER_PRS, MAX_MASTER_FOLLOWUPS
    title_key(name) -> str                 (a titled note's Grade-log key, p34-6: estate-dispatch.py `log` keys by it,
                                           and a grade line's `note` is checked against it)
    verdict_digest(verdict, feedback) -> str    verdict_key(line) -> tuple   (review-verdict's identity, p21-3:
                                           the writer, reconcile-rollout.py, and the reader, score.py, share them)
    master_key(line) -> tuple              (a master-run line's identity, p54-7: reconcile-rollout.py master-runs
                                           writes by it, reflect.py's masterRuns reads by it)
    watch_id(rule, shape) -> str           knob_key(repo, key, rule, direction) -> str   (the weekly reading's
                                           identities, p21-7: reflect.py writes them, tune.py reads them back)
    arms_key(role, signal) -> str          (a Fable ceiling's identity, p46-4: arms.py computes it, reflect.py's
                                           decide lists it, its moot and close read it back)
    cadence(lines) -> (days, streak)       (the cadence rule, p21-8: reflect.py's close writes it, reflect-due.py
                                           reads it)
    line_bytes(kind, fields, rollout=None, task=None) -> int   (the bytes emit would write for these fields now, on
                                           this host, its newline included, MAX_LINE or not, no field checked: a writer
                                           keeps a long line under MAX_LINE in its own words; p29-11, ledger.py's audit)

Callers: in-process callers use the default strict=False, which never raises; shell callers append
`|| true`. Recording must never break a rollout.

Directory: ${THREAD_EVENTS_DIR:-${XDG_STATE_HOME:-~/.local/state}/thread/events}. An empty value counts
as unset; `~` expands in the override. A relative override is a warned write failure (nothing written); a
relative XDG_STATE_HOME is ignored, as the XDG spec says. A dangling symlink is a warned failure, never a
fall back to another directory. Every writer resolves this chain itself: hooks, Codex and launchd export no
override, so the default path is the shared meeting point. On Lachy's machine ~/.local/state/thread/events is
a symlink to _shared/state/thread-events/ (in place since 2026-10-06), so the record is backed up; nothing
here creates the link, and on a machine without it the first emit's os.makedirs creates a real directory
there. THREAD_EVENTS_DIR is for tests and non-default setups. `dir` prints the resolved directory, so any writer can confirm it lands in
the same place.

Files: <rollout>.jsonl, one per rollout; review-round always goes to reviews.jsonl, tuning and ceiling to tunings.jsonl, the
weekly reading's kinds (watch, watch-raised, proposal, reflection, time-lost, attention, arms, review-arms) to
reflections.jsonl, the
Grade log's kind (grade) to grades.jsonl, the Note overlap's kind (note-overlap) to overlaps.jsonl, the master-run
kind to master-runs.jsonl, the Mac's sleep log's kind (machine-sleep, p57-4) to machine.jsonl, and the Stops pass's
ledger kind (cleared, p71-4) to cleared.jsonl. All eight names are RESERVED: refused as a rollout slug and as a carried
`from`.

cleared.jsonl is *Cleared for you* (p71-4, ADR 0090 § p71-4; CONTEXT.md **Cleared for you**): one pair of `cleared` lines
per act of a Stops pass, a `began` line written before the act's first note write (its `of` the act it opens, with every
field its closing line carries but `did` and `undo`) and the closing line once the act is done. Its one writer is
skills/execute/scripts/reconcile-rollout.py's _stops_emit, called by _stops_act, _stops_finish and, through _stops_pair,
_approve_standing's read-key signing (p72-3) (`stops-record`, `sign-ruling`, leg.py's `wait-on`, which loads
reconcile-rollout.py, and `approve-gates --standing`). The file is one per Mac and
names no rollout, so no rollout's score or ledger reads it as a record. read_cleared(since, until, began) is its one
reader helper: unfinished-rollout.py `stops` and `cleared`, the recording verbs and score.py's human_act read through it.
A (key, home) pair names one stop on one note: its newest line decides (a `began` with no closing line after it is an
act cut between its writer and its record, which `stops-record --finish` closes).

master-runs.jsonl holds one `master-run` line per decided run of a repo's default-branch `full suite` workflow and per
unproven Green tip commit (p54-7, ADR 0084 Decided for you 3, 11 and 13; CONTEXT.md **Red-master fix**).
skills/execute/scripts/reconcile-rollout.py `master-runs` is its one writer (its docstring holds the rules) and
skills/reflect/scripts/reflect.py `span` its first reader (masterRuns); p54-18 reads its breaks. A line's rollout is
the lead's that wrote it, a provenance stamp: the file is one per Mac, never a rollout's record, so it dedupes exactly
under one lock and no rollout's score or ledger reads it.
- The dedupe key: (repo, runId, attempt, outcome), and (repo, sha, unproven) for an unproven line. The writer skips a key
  the file already holds, and a reader keeps the first line per key.
- `at` is the row's time, never ts: the decided attempt's completion (GitHub's updated_at), or the read time for an
  unproven line. A windowed reader places a line by its `at`.
- A break is a `red` line with `newSuites`: a suite first confirmed red since the last green run. Its followup is the fix
  task it filed or found; `healed: true` says a newer green came first, so none was filed. A `red` line with no
  newSuites is a red run every one of whose suites was already filed.
- A `<list>Total` field (suitesTotal, newSuitesTotal, prsTotal, followupsTotal) means its list holds only its first
  entries in its sort order (names by name, prs ascending, followups in run order), cut to fit the line; the full
  suite list lives in the followup's `master_red_suites:`.

overlaps.jsonl holds one `note-overlap` line per warned Note overlap (ADR 0067 d6; CONTEXT.md **Note overlap**): a vault
note one run's task edited while another rollout's live task had written it. hooks/vault-note-overlap.py, the plugin's
PreToolUse hook, is its one writer (its docstring holds the rules), and skills/reflect/scripts/reflect.py `span` its one
reader (noteOverlaps). A line's rollout and task are the editing run's, so it names both runs; it sits in its own file
so no rollout's record, score or ledger reads it.

tunings.jsonl holds one line per by-hand Reflection, plus one `close` line per rollout, at its completion ceremony or
its supersede, plus one `auto` line per knob the weekly reading lands or reverts, plus one `ceiling` line per move of
a Fable ceiling (p46-10: the weekly reading's landing or revert, or Lachy's yes; a kind of its own, with no rollout, so
every `tuning` reader skips it; tune.py's load_ceilings() and reflect.py's span read it) (skills/reflect/scripts/tune.py is
its one emitter; score.py reads it for baselines and the applied tally; tune.py and
skills/reflect/scripts/close-score.py read it to refuse a second close line; tune.py `--auto`/`--revert` and
skills/reflect/scripts/reflect.py read it for a key's last move and the auto lines): the scored window, its ten scores
(the two headlines, Hands-off rate and Quality, beside the Guardrails' and the run's numbers) and the Tunings Lachy
picked (`applied`, most often []). A tuning line is `v` 2 (p21-2); a v1 line carries the first seven scores only and
still serves as a baseline, its missing keys read as no baseline.
- Close (p21-6, ADR 0037 d4): close-score.py runs the script half of a Reflection at a rollout's close and writes its
  line through `tune.py --record-only --close <completion|supersede>`, which stamps `close`. One close line per
  rollout: a non-voided line with a `close` for that rollout refuses a second. A by-hand Reflection's line never
  carries `close`, so it neither blocks a close line nor is blocked by one.
- Auto (p21-7, ADR 0037 d5): `tune.py --auto|--revert --reflection <id>` stamps `auto` and `reflection`, and a revert
  stamps `reverts` (the auto line it undoes). An auto line never carries `close`, and a close line never carries
  `auto`. A close line's `applied` is [], so it never moves a key and never counts toward `agreeing` or `agreed`.
  `agreeing` stays score.py's count (earlier applied Tunings with the same rule and direction); `agreed` is the
  weekly agreement (the Agreement rule below), carried on each entry of an auto landing.
- Serial (p24-4, ADR 0040): a serial rollout's close line (close-score.py's serial path, through
  skills/reflect/scripts/serial-score.py and `tune.py --record-only --close completion`) carries `shape: serial` and
  `repo: null`, since a chain has no one repo: its parallel-only scores (tokensPerMerge, setAsideRate, conflictRate,
  quotaStalls) and reviewChurn are null. It is a close line only (applied [], no binding, voids, auto, reflection or
  reverts), never a baseline (score.py's load_tunings reads only a string repo) and never a move of a key.

grades.jsonl holds the Grade log (p25-4, ADR 0041; CONTEXT.md **Grade log**): one `grade` line per graded task per
estate pass or schedule Pre-flight (ADR 0047), every line of a pass sharing its `pass` id, its `digest` and its ts.
skills/_shared/scripts/estate-dispatch.py `log` is its one writer (orient-all § 2 step 7, never on a dry run, and
schedule § 1.5 on every run that grades, all but an orient-all fork, whose estate pass logged them) and
skills/reflect/scripts/grades.py its one reader (the weekly reading's grade accuracy, joined to outcomes at read
time). A schedule run that regrades a task the estate pass graded ends that estate episode as `regraded`, normally
undispatched and so outside the rate; a Pre-flight grade's `held` counts holds on dependencies outside the rollout
too. A grade line carries no rollout, and a task: a graded task whose name normalise_slug refuses (a vault note
titled with spaces, capitals or punctuation, as quick captures are) is keyed by title_key(name) and carries its exact
name as `note` (p34-6), so grades.py finds the note again; `log` skips and reports only a name with no key (no ASCII
letter or digit, or a key another graded task of the pass holds).

reflections.jsonl holds the weekly reading's lines (skills/reflect/scripts/reflect.py is its only writer, and tune.py
reads it for the agreement, the load hold and to refuse a closed Reflection): a `watch` line per (Reflection, Watch), a
`watch-raised` line per decided Watch, a `proposal` line per (Reflection, Tuning) at each altitude, a `time-lost` line per
(Reflection, source) (the Time-lost ledger, p29-11: reflect.py `ledger` its one writer), an `attention` line per
Reflection (the attention ledger, p30-7: reflect.py `attention` its one writer; a changed re-run appends one, and readers
take the last), at most one `arms` line per Reflection (the arms reading, p46-4: reflect.py `close` its one writer, just
before the `reflection` line, and only when the reading's arms block holds a row; the next span's agreement walk reads it
back), and one `reflection` line that closes the Reflection. None carries a rollout or a task.
- Baseline: the next Reflection on that repo (matched ignoring case) compares against the `scores` of the line with
  the latest window.activeEnd at or before its own window.activeStart, preferring a line not marked partial; a
  line whose activeEnd is null never qualifies. Comparing active spans, not ts or until, keeps a Reflection run late
  (after the next rollout began) a valid baseline for that rollout.
- Void: when tune.py's config write fails after its line landed, it appends a second line carrying
  `voids: <the first line's id>`, an empty `applied` and the same scores. Readers drop a voided line's
  `applied` (it never took effect) and keep its scores as a baseline.

Slugs: --rollout, --task and carried's `from` accept a bare slug, [[slug]], [[slug|alias]], a
path-qualified [[dir/slug]] or a note path ending .md (its stem). The result is lowercased and must match
[a-z0-9][a-z0-9._-]*, so merge-task.sh passes a note path or a wikilink straight through and a task's
events never split between `Foo` and `foo`.

Line format: one JSON object per line, ASCII only, compact separators, no NaN or Infinity, at most 16 KiB
with its newline. The common keys come first, in this order:

    v        the kind's schema version: KIND_VERSIONS, else VERSION (1). Only tuning is 2 (p21-2: its ten scores).
    ts       UTC, millisecond precision, `Z` suffix: 2026-10-03T22:23:00.000Z. The writer stamps it; an
             explicit --ts / ts= is converted to UTC and must match, on every python version,
             YYYY-MM-DD(T| )HH:MM[:SS[(.|,)fraction]] then Z, +HH, +HHMM or +HH:MM (a naive one is
             refused; the fraction is cut to microseconds). So `date +%Y-%m-%dT%H:%M:%S%z` works.
             Any other ISO timestamp field a caller adds must be UTC `Z` too; call-journal's and
             role-call's startTime are the one epoch field (the journal's own epoch-ms integer, verbatim).
    host     the hostname up to its first dot
    rollout  the rollout slug (null only for review-round, grade, ceiling and the eight reflections.jsonl kinds; a
             tuning's is a provenance stamp)
    task     the task slug, or null
    kind     one of the kinds below

The kind fields follow. Unknown extra keys are allowed (an optional `harness`, say); a key that collides
with a common key is refused.

Kinds (T: a task is required; `?` marks an optional field; every enum is closed):

  slot-taken      T  settings{parallel_ceiling (int >= 1), max_review_rounds?, max_iterations?,
                     max_plan_rounds? (ints >= 1), rung? (str)} (the effective values after per-task
                     overrides); start? (start | restart | revise | hand-back | resume); carriedFrom? (slug);
                     cap? {away (bool), n (int >= 1: the Mac-wide cap in force, the Away cap while Away, else the
                     Trickle; the Capacity's C while it is in force), file (fresh | missing | stale | unreadable: the
                     Away state file's reading), by? (capacity: p36-7, n is the Capacity's, never the Trickle's),
                     budget? (mem_gb and cores, numbers above 0: the Capacity's budget while it is in force, p53-2),
                     weight? (mem_gb and cores, numbers above 0: the task's Weight, p53-2; p53-3: measured,
                     else the repo's setting, else the built-in), max? (int >= 1: capacity_max, the hard count
                     behind the budget, written only while the budget admitted the Slot, p53-4; n stays C, and a
                     line from before p53-4 carries budget with no max, since C admitted it)}
                     (away, n and file, plus the optional by, budget, weight and max, and no other key; p29-8, ADR
                     0049: the cap the Slot started under, so a Reflection tunes it)
  run-bound       T  runId, journalDir; call? (task | revise | integrate | resume); resumedFrom?
  slot-freed      T  outcome (ready | set-aside | completed | lost | stopped | failed); stamp? (call-end | fallback);
                     reconciledAt? (a UTC Z stamp); peak? (mem_gb and cores, finite numbers of at least 0: the tree's
                     peak from slot-peaks.json, p53-2). p29-12: reconcile's call-end stamp, under Reading the record
  ready           T  pr? (url or number); stamp?; reconciledAt? (as slot-freed)
  set-aside       T  stage (plan | implement | verify | review | integrate | gate), reasonClass (a string,
                     not checked as an enum; reconcile-rollout.py's table writes quota | call-failed | ci-timeout |
                     no-runner (a required job no runner took, merge-task's exit-4 set-aside, ADR 0069) |
                     unreported-context (a required context nothing reports on the PR's head, merge-task's exit-4
                     set-aside, ADR 0080) |
                     merge-task | merge-gate | declined | prepare | revise-stopped | allowance (p46-3: the engine's
                     allowance block, a Fable dispatch whose Opus rerun died too, retried as quota) | classifier
                     (p47-12: the engine's classifier stop, a safety classifier stopped an agent; never retried by
                     itself, and its stage the one the stop names) | transient | gate |
                     needs-human | plan-rejected | review-rounds | approved-without-pr | integration-conflict |
                     integration-red | integration-set-aside | blocked, where needs-human, p16-3, is a stop on a
                     question for a person, never a plan or review round run out, and integration-conflict and
                     integration-red, p27-4, are an integrate set-aside opening the engine's named markers: an
                     Integration conflict, `integration: conflict unresolved in …`, and a verifier red at
                     Integration, `integration: verifier red: …`, and merge-gate (ADR 0068) is a merge-task stop
                     whose own cause (the reason from its last `ERROR:` line to the end) is a red required check
                     after the verifier passed, which reflect traces to schedule step 2.5 when the check runs a
                     class the verifier never runs, and ci-timeout (ADR 0073 d4) is a merge-task stop whose own
                     cause is a CANCELLED required check, a CI timeout on GitHub's side); setAsideAt? (run |
                     integration | gate); stamp?; reconciledAt? (as slot-freed)
  lane-taken      T  (no fields)
  lane-freed      T  release (merge | set-aside | reject | halt | origin: mark-integrating's origin-lane refusal, ADR
                     0064, the lead yielding its lane to another rollout's Integration on the same origin); path?;
                     triggers? (list of str); conflict? (bool: `conflict` in triggers — a conflict Integration
                     resolved, or, p27-4, an unresolved Integration conflict that set the task aside); origin? (str:
                     the <owner>/<name> yielded on, with release origin)
  merged          T  pr?; readOnly? (bool); stamp?; reconciledAt? (as slot-freed)
  paused             mode (soft | hard | sign-off: reconcile-rollout.py await-sign-off, the queue left only gates for
                     Lachy and closed, ADR 0034 | catch-up: `next` drained an Engine catch-up, p54-14, the engine's own
                     pause, never his | hand-over: `next` drained a Lead hand-over, or stamped its `paused:` at the
                     drain's bound, p55-5, ADR 0085, the engine's own pause, never his | quiet: `next` drained a Stage
                     quiet, `paused_for: quiet` beside Chorus's `pause_requested`, p69-4, the Stage's own pause, never
                     his, closed by clear-pause's `resumed`, or by record-pause's when his hard pause takes it over:
                     `resumed`, then his `paused mode=hard`, both at one ts); awaits? (p57-4, on mode
                     hard only: 1 to 8 distinct task slugs, none reserved, the tasks his pause is held until land,
                     read from the rollout's `## Pause log` entry by its wait phrases, `hold until [[x]] lands`;
                     the ledger prices such a pause as other/dependency, never his own pause)
  resumed            (no fields)
  hold-started       hold (merge | git-env | race)
  hold-ended         hold (merge | git-env | race)
  idle-slots         reason (dependency | solo | pause-drain | catch-up-drain: an Engine catch-up's drain, p54-14 |
                     hand-over-drain: a Lead hand-over's drain, p55-5 | quiet-drain: a Stage quiet's drain or drained
                     pause, p69-4 | queue-tail | awaiting-hand-back |
                     hold-merge | hold-git-env | hold-race | hold-trickle: a row waits on the machine-wide Trickle,
                     execute away.md | hold-away-cap: a row waits on the machine-wide Away cap, execute away.md |
                     hold-last-start: a row the last starts hold toward the Morning or an expected return, p28-2,
                     p65-4 | hold-pr: a row waits on a PR's hold_until, vault-grammar § Hold until | hold-heat: a row
                     waits for the Mac to cool, the Heat hold, execute away.md § Heat | hold-quota: a row waits while
                     the lead's Login is inside its line, the quota hold, p36-7, execute away.md § Capacity |
                     hold-surface: a surface wait holds every launch until the rollout's own Surface re-check passes,
                     P41-3, execute § 4.5);
                     bound? (count | memory | cores | memory and cores: while the budget admits, p53-4, on
                     hold-trickle and hold-away-cap only, which bound held the row: the hard count, else the parts
                     its Weight did not fit); fits? (true | false, p57-5: on a bound: count marker only, whether
                     the held row's Weight fit the budget, by the budget and never by one task always fits; a line
                     from before p57-5 carries none);
                     free (int >= 0); settings (as slot-taken)
  away-night         morning (a UTC Z stamp, to the second: M, the Morning the last starts looked toward while Away
                     ran to it). p28-2, the night record (execute away.md § The night record): reconcile-rollout.py
                     `next` writes one per (rollout, M) on a call off --dry-run while the last starts apply toward
                     the Morning, so a Reflection counts the nights, zero-hold nights included.
  last-start-held T  morning, scope (the task note's kind, `unscoped` with none), history (int >= 0: the kind's
                     past runs); usualMinutes? (int >= 1: the ceiling of their median, only at 3 runs or more). p28-2:
                     one per (task, M), for each row a call's final holds hold on `last start:` toward the Morning.
  ran-past-morning T morning, slotTakenAt (a UTC Z stamp: the open Slot's first slot-taken ts), scope, history;
                     usualMinutes? (both the kind's reading at the write, so a Reflection tells a fallback overrun
                     from an underestimate). p28-2: one per (task, M), for each task whose Slot was open at a marked
                     Morning (taken before it, not freed at or before it), read from this record's Slot intervals.
  quota-stall        stage?; detail?; runId?, call? (task | revise | integrate | resume: the task's latest run-bound,
                     omitted when it has none; p29-10); stamp?; reconciledAt? (as slot-freed). An allowance block
                     (reasonClass allowance, p46-3) writes none: score.py's quota_stalls bound is 0.
  auto-retry      T  stage (plan | implement | verify | review | integrate: the stage of the block it re-enters,
                     the task's latest set-aside line's), setAsideAt (run | integration), retryClass (agent | infra
                     | quota), used (int >= 0: auto_retries_used after this retry; a quota retry leaves it), budget
                     (int >= 1: the resolved auto_retries); fingerprint? (the block's run sha); reviewRounds? (int
                     >= 1: the raised max_review_rounds); quotaRetries? (int >= 1: quota_retries_used after a quota
                     retry); overtime?, overtimeBudget? (ints >= 1: an Overtime retry's overtime_used after it and
                     the resolved overtime_runs, p39-14, ADR 0070); raiseField? (max_review_rounds | max_plan_rounds
                     | max_iterations: the cap an Overtime retry raised); raiseTo? (int >= 1: its new value). p16-4,
                     ADR 0033: reconcile-rollout.py auto-retry, execute's automatic retry of a set-aside task.
  take-out        T  cause (spent | same-feedback | no-overtime | dependant), fingerprint (the take-out's key: the
                     taken-out task's block fingerprint, a dependant's line carrying its task's); stage? (as
                     auto-retry's), overtimeUsed?, overtimeBudget? (ints >= 0), with? (the taken-out task's slug, on a
                     dependant's line), pr?, why? (at most 200 characters). Cause dependant carries `with` and no
                     stage, overtimeUsed or overtimeBudget; any other cause carries all three and no `with`. p39-14,
                     ADR 0070 d5: reconcile-rollout.py `defer --take-out`, one line per member it takes out, an engine
                     act, never Lachy's.
  auto-close      T  fingerprint (the closed block's run sha: replaced_claim's), run (int >= 1: its Plan-blocked feedback
                     run), by (the merged PRs and commits that replace the task, as the claim names them); dependants?
                     (int >= 0: how many dependants the claim names as covered, its `for`). p60-1, ADR 0086: reconcile-rollout.py
                     `close-replaced`, one line per task and fingerprint, when landed work replaces a plan-blocked task
                     whole; an engine act, never Lachy's. A closed task has no `merged` line.
  completion-verify  result (green | rerun | flake | red | noslot | unrun | stopped | heat), rc, sha, attempt (int 1 or 2); log?,
                     followup?
                     (estate ADR 0009 d6: reconcile-rollout.py completion-verify, one line per run of a rollout's
                     completion_verifier on merged origin/<default> at its completion ceremony (a serial chain's:
                     its checkout's HEAD, ADR 0055); rc the run's
                     verbatim, 0-255, noslot, heat or absent; rerun is attempt 1's red, re-run on the same sha; flake
                     a green attempt 2 after it; noslot (no verify slot), unrun (verify never got going, the
                     env_bootstrap never let the suite run, or a git-env trip fell inside the window), stopped (a
                     signal stop: a TaskStop, a hard pause, a room stop) and heat (the Mac was too hot to run the
                     suite, the Heat hold, or its memory critical, the Capacity stop) no verdict, the attempt runs
                     again; followup
                     the fix task a final red filed; ADR 0052: completion-verify --run writes it).
  release            result (green | red | held | unrun | cut | stopped | busy | settling), startedAt (a UTC Z stamp: the
                     call's start, or for a run another session started that run's own, whose ts is then its end); rc?
                     (the command's, or absent), sha?, run? (int >= 1), log? (all four on a started run's end line only),
                     said? (at most 300 characters: the command's report line), followup? (the red's fix task)
                     (ADR 0089: reconcile-rollout.py release --run, one line per end line and per `not launched` line it
                     writes in the note's `## Release log`. green, red and held decide; a red that launched nothing
                     carries no run. The engine's own step, never an act of Lachy's and never a gated input).
  verify-skipped  T  repo (the origin's owner/name, else the repo path), paths (at most 200 paths, the move's first),
                     pathsTotal (int >= 0: every path the move changed); base?, main?, head? (the green run's base, the
                     new main and the merge commit M that merges with no re-run), globs? (at most 64: the globs the
                     proof held for). p29-3, ADR 0045: lead-integrate.py prepare's `skip`, written at the decision,
                     before the push: main moved only in the repo's Inert paths and the Inert proof held on M's tree.
  inert-proof-failed T repo, paths, pathsTotal (as verify-skipped), readers (at most 20 {glob, path, kind, line?, text?,
                     origin?}: kind name | walk | link | tool | symlink | unprovable | submodule, line an int >= 0,
                     text at most 120 characters, origin repo | cwd | path | input | open | depth; empty only beside an
                     error); error? (at most 200 characters: the inert check raised, so no skip and nothing proved),
                     base?, main?, head?, globs? (as verify-skipped), failed? (at most 64: the globs that failed). p29-3:
                     prepare's path test passed but the proof found a reader, or the check itself failed (`error`), so
                     the verifier runs as before.
  flake           T  test, repo, sha, site (task | integrate | integration | race); followup?, count? (int >= 1)
                     (p29-9, ADR 0050: one line per new Flake log line, the test a verifier run in a rollout failed
                     outside the task's diff that passed its named re-run and a confirming full run on the same tree;
                     repo the Project root's origin owner/name; sha the tree's; site where the run was: a task call's
                     verifier loop, an integrator's, the lead's Integration verify or a RACE re-verify; followup the
                     follow-up task it was filed under, count that task's Flake log lines so far.
                     reconcile-rollout.py's _record_flakes writes it, from an engine row's flakes or record-verify).
  suite-timeout   T  site (integration | race), run (first | named | confirm), seconds (int >= 1); sha?
                     (p29-9, ADR 0051: a lead verify whose run hit its deadline, logged as load, never a Flake: the
                     first run, the Flake check's named re-run or its confirming run, and the seconds it was given.
                     reconcile-rollout.py record-verify writes it).
  call-journal       runId; status (the journal's own status, verbatim); mode?; tokens?, durationMs?,
                     agents? (ints >= 0); startTime? (int >= 0: the journal's epoch ms, verbatim)
  role-call       T  runId; startTime (int >= 0: the journal segment's own epoch ms, verbatim); call (task | revise |
                     integrate | resume: as call-journal's mode, the bound call, else the journal's args.mode, else
                     task); role (planner | plan-judge | builder | investigator | first-reviewer | master-review |
                     integrator | integration-judge, from the dispatch label's prefix: plan and plan-revise the planner,
                     implement and revise the builder, investigate the investigator, first-review a doubled master
                     review's first reviewer (p52-2, ADR 0081 d2: outside the draw, so its line never carries arm, and
                     the master-review line of a segment that holds one carries none either), review the master review,
                     integrate the integrator, integration-review the Integration judge); model, effort (the role's first `ran` entry:
                     what the engine asked: the entry's `asked` when it fell back, p46-3); dispatches (int >= 1: its `ran` entries); outcome (the row's status, a
                     string); tokens? (int >= 0: summed over this segment's journal agents of the role that are not
                     `cached`), fresh? (int >= 0: how many such agents), replayed? (int >= 1: its agents with `cached:
                     true`, a resume's replay); tokensPartial? (true: replayed exceeds the fresh summed over the
                     record's earlier segment lines for this runId and role, so tokens this call spent are in no line);
                     models? (1 to 8 distinct model ids its fresh agents ran on); arm? (opus | fable: only on
                     master-review, builder or investigator, and only when the call's args.task.arms gives that role
                     one; refused anywhere else); climbs? (int >= 1: the row's climbs at this role's stage, no-ops
                     included: plan the planner's, implement the builder's or the investigator's, review the
                     builder's); fellBack? (true: a fresh agent of a `ran` label that asked fable ran on a model id
                     without "fable", or a `ran` entry marked fellBack (p46-3: the engine ran it on Opus in Fable's
                     place); on a first-reviewer line also a ` on-rung` dispatch, a dead Fable first
                     reviewer's rerun on the task's rung on another model); fableRung? (true: any `ran` entry of the call is on an all-Fable rung of its
                     args.ladder, so the call left the comparison of arms); refused? (true, p46-3: a fresh agent of
                     the role that asked fable ended `state: "error"` on an allowance refusal's text, "reached your …
                     limit", where a plain connection drop leaves fellBack alone). ADR 0079 decision 8 (p46-2): one line per
                     role per journal segment, written only by reconcile-rollout.py fold-journals (its docstring holds
                     when), after the fact, keyed by (runId, startTime, role).
  fable-share        ceiling, share (each {role: a number from 0 to 1}, its roles SHARE_ROLES: the drawn roles; a
                     line from before p134-1 may hold `lead`: emit refuses it since p77-1, and that older line still
                     reads, since no reader takes a stored line through this check); pace (a number from 0 to 1); login?
                     (the caller's Chorus Login, the quota store row's profile); fable?, general? (numbers from 0 to
                     100: the Login's Fable and general weekly windows' utilization); fetchedAt? (a UTC Z stamp: the
                     older window's fetch); why? (a non-empty string: why the reading gave a share of nothing, then
                     neither fable, general nor fetchedAt). p46-3, ADR 0079 decision 6: one line per arms draw, by
                     reconcile-rollout.py mark-started (a task's first dispatch, its task set); a line with no task is
                     the lead's draw from a snapshot before p134-1: the ceiling (the resolved Fable ceiling:
                     rollouts.toml's fable_ceiling_<role>, else ladder.toml's [share] seed, p46-10; as a fraction) times
                     fable_pace.py's pace for the Login is the share each role was drawn against.
  review-round       repo, head, digest; doc?; mode?; effort?; findings?, original?, regression?
                     (ints >= 0); verdict? (legacy, a string and no enum: stop or continue, written only before
                     fresh-review ADR 0001 and ADR 0065 retired the ledger's STOP rule; review-round.py writes none
                     since, and no reader counts on it); status? (pending | consumed: the doc as its findings arrived, or once
                     they were dispositioned); branch?; lines?, files? (ints >= 0: the reviewed diff's size); reviewedAt? (UTC ms Z:
                     when the round was reviewed, its doc's first commit; readers order rounds by it, never by ts);
                     blocking?, open?, filed?, recurring?, reversal?, rejected? (ints >= 0, ADR 0058's disposition
                     counts from the doc's `## Disposition`; blocking includes open, so open <= blocking when both are
                     given); unconfirmed? (int >= 0, fresh-review ADR 0001: candidates its checker could not
                     reproduce, never blocking, from the same `## Disposition`'s `Unconfirmed:` label; review-round.py
                     writes it together with the six ADR 0058 counts, all seven or none, so a line with filed but no
                     unconfirmed predates ADR 0001 and its unconfirmed is unknown to readers, never 0; filed excludes
                     them and no finding is in both, so filed + unconfirmed <= findings when findings is given (for
                     this write-time check alone, an absent count reads as 0); an unconfirmed candidate still goes to
                     the landing's follow-up task, it is only not counted in filed; a round whose checker was lost
                     twice (fresh-review Step 3.5) has its findings written under `Unchecked:` by close (its stop
                     rule's Unconfirmed bullet), a label review-round.py does not count, so its line carries none of
                     the seven counts and no reader takes it for a checked round); arm?
                     (opus | fable | fallback: the round's arm of fresh-review's comparison, workspaces ADR 0014 d3;
                     fallback is a drawn Fable round run on Opus, left out of it); model? (the model id that ran;
                     both fresh-review p2-1, read by the weekly reading's freshReviewArms, p46-9). No rollout, no task;
                     lands in reviews.jsonl.
  review-verdict  T  round (int >= 1), verdict (approve | changes), findings, original, regression (ints >= 0;
                     original + regression <= findings, the rest unclassified), digest (verdict_digest of the
                     verdict and its bullets); head? (the PR head the judge judged, resolved to a full sha in the
                     task tree; omitted when the judge gave none); stamp?; reconciledAt? (as slot-freed: the round
                     was judged inside the call, so its line is at the call's end). One line per judged
                     master-review round, written by reconcile-rollout.py from the row's reviewVerdicts; lands in
                     <rollout>.jsonl.
                     Engine rounds are reviewLoop's REVIEW_VERDICT rounds only: an Integration re-review
                     rejection uses a review round but writes no line, so `round` skips it (r1, r2, r4).
  carried         T  from (the old rollout's slug), to (set to the new rollout). Appended to both
                     <from>.jsonl and <to>.jsonl, each line's `rollout` the file it sits in; each append
                     is best-effort on its own.
  answer-recorded T  answerKind (needs-you | decision: record-answer's --kind); form? (hand-back |
                     awaiting-repair | left: its --form, none for a `(block -)` answer); raise? (max_review_rounds |
                     max_plan_rounds | max_iterations: its --raise); pr? (bool: --pr was given). p21-2:
                     reconcile-rollout.py record-answer, Lachy's Recorded answer.
  gate-signed     T  standing (bool: false for a bare approve-gates sign-off, true for the gates --standing
                     covered); gates (int >= 1: how many it signed); by? (upkeep: --upkeep-note, Chorus's Upkeep
                     signing for him, p60-2; stops-pass: a Stops pass signing on a ruling of his it quotes,
                     reconcile-rollout.py sign-ruling, p71-4). p21-2: reconcile-rollout.py approve-gates.
  handed-back     T  via (answer | descope | retry: hand-back classifies itself, first match: a standing
                     `descope_armed:`; --answer, a live answer spent or a fresh `(block -)` entry; else retry); arm
                     (run | integration: the stage it re-enters). p21-2: reconcile-rollout.py hand-back, never
                     auto-retry (its own event names it).
  race-decided    T  mark (RACE | UNVERIFIED); by (resume | hand-back | auto-retry: the verb that moved the task
                     because Lachy's `RACE decided:` line lifted its hold). At most once per task per record.
                     p21-2: reconcile-rollout.py _record_decision.
  tuning             id, repo, window{since, until, activeStart?, activeEnd?, partial?}, scores{throughput,
                     runningHours, merges, tokensPerMerge, setAsideRate, conflictRate, quotaStalls, handsOffRate,
                     quality, reviewChurn}, applied (a list of at most 8 {key, from, to, ranAt, rule, evidence,
                     agreeing, agreed?}); binding? (slot-bound | lane-bound | quota-bound | trickle-bound (p28-6) |
                     budget-bound (p53-5) | last-start-bound (p28-7) | dependency-bound | none-clear); voids? (the id of the line this one voids); close? (completion | supersede: the close
                     that wrote it, through close-score.py and `tune.py --close`; one per rollout; never on a by-hand
                     Reflection's line); auto? (true only: `tune.py --auto` or `--revert`, the weekly reading's own
                     landing); reflection? (the weekly reading's r- id, present exactly when auto is); reverts? (the
                     t- id of the auto line a revert undoes: auto, with one applied entry); shape? (serial only: a
                     serial rollout's close line, p24-4). A rollout is required and a task is refused;
                     lands in tunings.jsonl, `v` 2. repo: a non-empty string (owner/name), or null on a `shape:
                     serial` line and only there. window: since and until UTC `Z` stamps, activeStart and
                     activeEnd a UTC `Z` stamp or null, partial a boolean, no other key. scores: exactly the ten
                     keys, each a finite number or null, with merges an integer >= 0, quotaStalls an integer >= 0
                     (null only on a serial line) and handsOffRate in [0, 1] (quality is null when nothing landed
                     or no Escape source was read, p21-4; reviewChurn when no review round was recorded, p21-3). A
                     serial line has applied [] and a close, and no binding, voids, auto, reflection or reverts.
                     applied: key
                     one of TUNING_KEYS: parallel_ceiling, max_review_rounds, max_iterations, max_plan_rounds, and
                     (p53-5) capacity_max and a repo's weight_mem_gb and weight_cores, which tune.py moves in whole
                     units, and (p39-14) overtime_runs; from, to and ranAt integers >= 1 with from != to (an
                     overtime_runs of 0 is the operator's hand edit, never a Tuning's); rule a string of at most 64 characters;
                     evidence one of at most 300; agreeing an integer >= 0; agreed (an integer >= 1, on every
                     entry of a non-void auto landing and on no other line); no other key. Never auto and close on one
                     line.
  ceiling            id, applied (a list of 0 to 3 {role, from, to, rule, evidence, kid?, agreed?}); auto?, reflection?,
                     reverts?, voids?, decisionTask? (p46-10, ADR 0079 d6 and d9: one move of drawn roles' Fable
                     ceilings in rollouts.toml, skills/reflect/scripts/tune.py its one writer: `--ceilings` lands an
                     agreed move, `--ceiling-revert` its declared-risk revert, `--ceiling-yes` Lachy's yes to a decision
                     task's `- ceiling` item; tune.py's header holds the rules). No rollout, no task; lands in
                     tunings.jsonl, read by tune.py's load_ceilings() alone (every `tuning` reader skips the kind). id a
                     t- id. applied: each role one of SHARE_ROLES (ladder.py's), no role twice; from and to integers
                     from 0 to 100 (percent), from != to; rule one of ARMS_SIGNALS, or `revert:<signal>` on a revert,
                     at most 64 characters; evidence a non-empty string of at most 300; kid 8 lowercase hex
                     (arms_key(role, signal)); agreed an integer >= 3 (the arms Agreement rule's count); no other key.
                     auto (true only) and reflection (an r- id: the weekly reading's) go together; reverts (the t- id of
                     the auto line a revert undoes) needs auto, exactly one entry and a `revert:` rule; agreed is on
                     every entry of a non-void, non-revert auto landing and on no other line; decisionTask (a slug: the
                     decision task whose item Lachy said yes to) only on a line that is not auto; voids (the t- id of
                     the line a replace failure voids), and applied [] only beside it.
  watch             id, rule, shape, rollouts, count, reflection; ledgerClass?, circling? (p21-7: one per (Reflection,
                     Watch); id is watch_id(rule, shape); rule and shape stripped, each at most 120 characters;
                     rollouts 1 to 64 slugs, none reserved, every rollout where the Reflection saw it; count an integer >= 1; ledgerClass,
                     p29-11, one of TIME_LOST_CLASSES: the Time-lost ledger's Watch on that class, written by reflect.py
                     `ledger` alone, its rollouts the class's top contributors; circling?, p30-7, one of CIRCLING_RULES:
                     the circling detector's Watch on that rule, written by reflect.py `attention` alone, its rollouts
                     the work items (W1) or rollouts (W2) it found; never both on one line). No rollout, no task; lands in
                     reflections.jsonl.
  watch-raised       id, reflection, via (recurring | confirmed | declined: Lachy's yes to a recurring Watch, his yes
                     to a Watch to confirm, or his no; any of them closes the Watch's cycle). No rollout, no task;
                     lands in reflections.jsonl.
  proposal           id, altitude (knob | rule | bug), reflection, rollouts; repo?, key?, rule?, shape?, direction?,
                     from?, to?, ranAt?, landed?, auto?, tuning?, reverts?, held?, vaultTask?, filed?, fixes? (per
                     altitude: a knob needs repo, key (one of TUNING_KEYS, as a tuning's applied key), rule of at
                     most 64, direction 1 or -1, from, to and ranAt integers >= 1 and landed, its id knob_key(repo,
                     key, rule, direction); a rule needs rule, shape
                     and vaultTask, a bug rule, shape, vaultTask and filed, each id watch_id(rule, shape); auto is true
                     only, on a landed knob or a filed bug; held only on an unlanded knob; landed only on a knob and
                     filed only on a bug). No rollout, no task; lands in reflections.jsonl.
  grade           T  pass, digest, project, grade, agentGrade, shape, size, decisions, low, held, gates; raised?, rank?,
                     linked?, note?, model?, effort? (p25-4, ADR 0041: one line per task an estate pass grades, from
                     estate-rank.py's tasks[] row; note (p34-6) only for a titled note, its exact name: no `/`, not a
                     slug itself, and title_key(note) the task; pass a g- id and digest 12 lowercase hex, both shared by
                     the pass's lines; project the task's home; grade and agentGrade each one of Ready | One call |
                     Grill | Orient | Drop (ADR 0077), the ranker's grade after the raise and the agent's own; shape parallel | serial |
                     session; size S | M | L; decisions and low integers >= 0, the count of his decisions (owner yours,
                     ADR 0054: a decision ruled for him is never counted, so lines before ADR 0054 are not comparable)
                     and those of low confidence, low <= decisions; held a boolean, the task held by a dependency; gates
                     a list of distinct gate kinds, spend | credential | irreversible, possibly empty; raised a
                     non-empty list of distinct raise whys, rewrite (p39-21) | decisions | confidence | doubt (a Drop
                     the ranker doubted into a One call, p50-3) | probe first (p68-1) | pick (p79-2) | filed (a Ready
                     task he filed, asked of him, p83-1); rank an integer >= 1, absent for Orient and Drop; linked the scan row's rollout slug at grade time, never a reserved name;
                     model and effort (p46-6, ADR 0079 decision 5) non-empty strings, the model id and effort the
                     pass's graders ran on, as the lead passed them to `log`, each absent when not given). No rollout;
                     lands in grades.jsonl.
  reflection         id, since, until, rollouts, escapesOnly, counts, quiet; decisionTask?, cadence?, repairsOnly?,
                     model?, effort? (p21-7: the Reflection's one closing line; since and until UTC Z stamps; rollouts,
                     escapesOnly and repairsOnly lists of slugs: the rollouts read, those not read that hold an
                     in-window Escape, and those not read that hold only in-window repair lines, repairsOnly written
                     only when non-empty; counts exactly sightings, newWatches, rules, bugs, filed, knobs, landed,
                     reverted and breaches, each an integer >= 0; quiet a boolean; cadence 7 or 14, absent read as 7;
                     model and effort (p46-6, ADR 0079 decision 5) non-empty strings, the model id and effort the
                     Reflection's session ran on, as passed to `close`, each absent when not given). No rollout, no
                     task; lands in reflections.jsonl.
  stopped            cause (usage-limit | dead-lead | mac-restart | mac-sleep | halt | watchdog | login-refused: the
                     lead's Login refused by its billing, p57-4), inferred (a bool:
                     false for a stop a live process logged as it began, true for one a later entry found), calls (at
                     most 64 {task, runId?, call?}, call task | revise | integrate | resume: the calls the record shows
                     in flight at the stop's start); at? (a UTC Z stamp: the stop's start, required when inferred), boot?
                     (a UTC Z stamp: the boot a mac-restart found, only there), wake? (a UTC Z stamp: a mac-sleep's wake,
                     required there and only there, never before at), reason? (at most 200 characters: a halt's reason,
                     a room stop's line, a Login refusal's text, or a limit refusal's on an inferred usage-limit,
                     p69-4). p29-10, ADR 0051: the run stopped for a cause other than Lachy's pause (the stop model,
                     below), never a `paused` line.
  lead-entry         by (lachy | stage | watchdog | heartbeat | repair | catch-up: what opened the lead's entry,
                     catch-up the lead's own self-Reinstate at an Engine catch-up, p54-14); session? (its
                     CLAUDE_CODE_SESSION_ID), stop? (usage-limit | dead-lead | mac-restart | halt | watchdog | pause |
                     catch-up | hand-over | login-refused | quiet: the stop this entry resumes from, absent when the
                     lead was alive; catch-up an Engine catch-up's pause; hand-over a Lead hand-over's pause, p55-5, the
                     fresh lead's Reinstate; quiet a Stage quiet's pause, p69-4).
                     p29-10:
                     reconcile-rollout.py record-entry, one per loop entry and per heartbeat tick. ledger.py reads a
                     lead-entry only by its ts (stop_spans), so neither value feeds a sum.
  lead-wait          reason? (at most 200 characters: the lead's own `waiting` reason; absent, the closing form), class?
                     (question | quiet: the reason's lead_wait_class, p69-4; only beside a reason). No task. p57-4:
                     written by one writer, the Stop hook (hooks/rollout-stop-driver.py), at a `waiting running=0`
                     turn end of the lead's own session (the latest lead-entry's) with the lane free and no hold
                     open, and only when the line's reason is an own wait's (lead_wait_class question or quiet, never
                     an engine_wait prefix or an engine-class reason, p69-4); the closing form only when an open own
                     wait stands and the turn ends on no reason, an engine one, a held lane or an open hold. Reading
                     rule: a line whose class (its `class`, else lead_wait_class of its reason, so a line written
                     before p69-4 re-reads right) is question or quiet opens an own wait at its ts; it ends at the
                     first later lead-wait of another reason or none, LEAD_WAIT_ENDS line or stop span start, else at
                     the reading's end. ledger.py prices its part of the not-running remainder as stalls/question (a
                     question's row) or held-by-design/quiet (a Stage quiet's, a Mac-wide hold by design, flagged, no
                     row).
  cleared            act (began | rerouted | waits | set-aside | signed | answered | parked | handed-back | taken-back |
                     checked | tasked | scheduled | his | left | overturned),
                     source (the stop's needs-you source, or broken-wait, or task-wait: a wait nothing built, p72-10),
                     key (12 hex: _pass_mark_key's), home (the slug of the note its `## Stops pass` entry sits on), why
                     (the reason, typed once, or composed for a
                     held or refused `left`); did?, undo? (a closing line's, any act but began, and required there: the
                     act in words, and how to undo it: a command repair runs on his word, or a value that starts
                     `none: `, which it never runs; a began line carries neither), of? (a began line's, and required
                     there: the act it opens), stopKind?, text?, stopTask?, stopRollout?, project?, since? (the stop's
                     needs-you keys: its kind, text, task, rollout, project and since; `kind` is a common key), held?,
                     pausedFor? (a held reading), ruling?, where? (a signature's or an answer's quoted ruling and its
                     file), proposal? (a his mark's), then? (schedule), thenTasks? (what a rule-1 act leaves for
                     schedule: unfinished-rollout.py `stops`' owed; a scheduled line's, the tasks its run was
                     given, p72-10), placed? (a scheduled closing line's, and required there: where its run put them,
                     at least one object of exactly rollout and tasks, a non-empty list; p72-10), wasIn? (a scheduled
                     line's or its began's, in placed's shape: each stale rollout its tasks' `rollout:` already named at
                     --begin, never counted as placed; p72-10), place?, waitsOn? (a waits line's tasks; a tasked line's
                     one, the task an agent makes the check in, p72-9; a scheduled wait's one, the task it waits on),
                     filed? (the task the act
                     filed), ran? (the model id that ran the pass), refused? (a writer's line), answerAt? (the
                     instant record-answer --now takes),
                     recordTs? (its answer-recorded line's ts; a handed-back line's, its Run-record handed-back
                     line's, p72-1), undoes? (an overturned line's act: rerouted | waits | set-aside | signed | answered
                     | parked | handed-back | taken-back | checked | tasked | scheduled | his),
                     markedKey? (12 hex: the key of the
                     stop an overturn marks his), stage? (run | integration | leg: where a signed gate's task went, leg a
                     Leg's own signature of a settled publish, p72-2), handedAt? (the
                     instant a pass hand-back's --begin stamps and hand-back --now takes, p72-1), reading? (a handed-back
                     row's reading at --finish), route? (the stop's route: sign-in | precedent | read-only | felt, or
                     read-key: the standing approval's signing of a declared read key, p72-3), gatesLeft? (an int >= 1:
                     a read-key signing's, how many of its task's gates it left pending, so its did says the task
                     stays gate-pending), saw?
                     (a checked line's reading), precedent? (the task a precedent signature names), settled? (a
                     settled publish's changes, p72-2: 1 to CLEARED_SETTLED_MAX objects of exactly change, at most
                     CLEARED_CHANGE_MAX characters, task, section and date), oldValue? (its way back: each change's
                     old value, at most CLEARED_OLD_MAX characters), compact? (true: its did names the changes by
                     count, the line being too long in full; both lines of its pair carry it; these three sit only on
                     a signed line or a began of one, compact and stage leg only beside settled), retired? (true: a
                     parallel rerouted's or parked's, p72-5: its defer --closure removed each task's tree and closed
                     any open PR with its branch deleted, which its did says and its undo does not reopen). Acts:
                     p71-4's, p72-1's handed-back, taken-back and checked, p72-9's tasked and p72-10's
                     scheduled (S6's schedule run of an owed row or an unbuilt wait). No rollout, no task; lands in
                     cleared.jsonl. p71-4: reconcile-rollout.py _stops_emit, its one writer.
  machine-sleep      at, wake (UTC Z stamps, at no later than wake: one closed sleep of the Mac, its Sleep and its full
                     Wake, as `pmset -g log` shows it). No rollout, no task; lands in machine.jsonl. p57-4: pmset keeps
                     about a week, so this log outlives it. Two writers, both reconcile-rollout.py machine_times with
                     log=True: record-entry off --dry-run and `next`'s sleep line (_record_sleeps); one line per
                     closed span whose wake the log does not hold yet, a span still open at pmset's end never. Reading
                     rule: one span per wake, the earliest at; machine_times merges the log with pmset's own spans
                     (a logged span within SAME_WAKE of a pmset wake is that sleep). Two leads reading at once may write
                     one span twice; the reader takes one per wake.
  lead-error         site (args-refusal | pre-check | merge-step | command: execute § 4.5 *Lead error*'s four sites),
                     n (an int >= 1: this Lead error's count in its lead session, per task, or per rollout for one with
                     no task), bound (an int >= 1: reconcile-rollout.py's LEAD_ERROR_BOUND); over? (true only: n reached
                     the bound, so there was no redo and the stop took its site's old route), session? (the lead's
                     CLAUDE_CODE_SESSION_ID), call? (task | revise | integrate), evidence? (at most 200 characters: the
                     refusal's or the stderr's first line), row? ({startedAt, finishedAt?}: the integrate row's
                     metrics, the key a replay is read by), passed?, named? (40 lowercase hex each: the value the lead
                     passed and the one the engine names), handOver? (a bool, only beside over: true: true while the
                     task's total, every session's count with this line, is below reconcile-rollout.py's
                     LEAD_ERROR_HANDOVER_TOTAL, so the lead hands over at its bound, p55-5; false from it on, where the
                     site's old route stands). Site merge-step carries row, passed and named; no other
                     site carries any of them. A task is optional. p55-3, ADR 0085 d8: reconcile-rollout.py
                     `lead-error` writes sites args-refusal, pre-check and command (the lead's call), and its reconcile
                     writes merge-step; a Reflection lists each (reflect.py's friction), never alerted.
  suite-started      suite (s- and 16 lowercase hex, shared with its suite-ended), by (task | integration | race |
                     completion), runner (agent | lead), sha (the tree's HEAD), dirty (a bool: tracked changes on
                     it); load? (exactly 3 finite numbers >= 0: the 1, 5 and 15 minute load average), diff? (12 hex:
                     the first of the sha256 of `git diff HEAD --binary`, only on a dirty tree), waited? (seconds >= 0:
                     the verify-slot wait), running? (an int >= 0: the Mac-wide count of running Rollout tasks; while
                     Capacity is in force (p36-9) each open serial chain counts too, its Leg claims behind its Leg
                     lease, or 1 for its session behind a fresh one (ADR 0076 d3: a Leg counts from its session's
                     start), so an idle Leg between claims adds 1 with no task running), runningWeight? (mem_gb and
                     cores, finite numbers of at least 0: while the budget admits, p53-4, the Weight those tasks hold,
                     plus the suite's own where no Slot holds it: an integration or race suite's task at its latest
                     slot-taken cap.weight, else the built-in; a completion suite at the built-in; record-only, so
                     an Integration, race or completion suite holds no room at admission). A task is optional: a
                     completion suite has none.
  suite-ended        suite, by, runner (as suite-started), outcome (green | red | timeout | stopped | unrun | noslot |
                     heat: the Heat hold, verify-slot.py contract 7, or its Capacity stop (memory critical, a fresh
                     capacity.json's signals.stop_suites, p36-10), stopped the run, no verdict, or held it past the
                     slot wait), seconds (>= 0: the run, after any slot wait); load?, rc? (an int 0-255, never on noslot
                     or heat), failing? (at most 50 names of at most 200 characters each, read from the run's output on
                     red or timeout), timeout? (seconds >= 0: the deadline, only on timeout), step? (env_bootstrap |
                     verifier: where a deadline, a bootstrap or a heat stop ended it), sha?, waited?, running?,
                     runningWeight? (as suite-started), selection? (p64-8, ADR 0088 d5: the run's own `== selection:`
                     line, {reach: wide | mac | direct | full | only, files: an int >= 0, predicted: seconds >= 0 or
                     null, hubs?: at most 8 hub paths of at most 200 characters}, read from the verifier's section of
                     its output; absent when the run printed none).
  time-lost          id, source, since, until; month?, reflection?, hours?, recorded?, rank?, top?, byCause?, rollouts?,
                     other?, events?, streak?, audit?, ranges?, cites?, model?, effort? (p29-11, ADR 0051: the Time-lost
                     ledger, one line per (Reflection, source), reflect.py `ledger` its one writer;
                     skills/reflect/scripts/ledger.py's docstring holds the model. id a tl- id; source record (the
                     week's row, summed by ledger.py from the Run record), audit (a Monthly audit's row) or baseline
                     (the 2026-10-21 audit, written once); since and until UTC Z stamps, since <= until; month YYYY-MM,
                     the Melbourne month of the reading's until, required on an audit or a baseline line; reflection an
                     r- id, required on a record or an audit line; hours exactly the TIME_LOST_CLASSES (a line from
                     before p69-2: the six before held-by-design), each a finite number >= 0, required on a record or
                     an audit line and on no other; recorded, audit only, the same keys; rank, audit only, the same
                     classes each once; top, record only, a class or null (never held-by-design, by ledger.py's rule);
                     byCause {class: {cause: hours}}, each cause in TIME_LOST_CAUSES of its class; rollouts {class: at
                     most 8 [slug, hours]}; other {cause: hours}, each cause in TIME_LOST_OTHER; events {name: an
                     integer >= 0}; streak, record only, an integer >= 0; audit, required on an audit line and only
                     there, {sources (1 to 8 {source, read, why?}), entries (at most 16 {class, cause, rollout, from,
                     to, hours, what, evidence}), gaps (at most 8 {what, evidence})}, the caps sized so a full audit of
                     plain text fits the 16 KiB line (text JSON escapes can still overflow it, and ledger.py's
                     audit_line() refuses that first); ranges and cites, baseline only, lists of at most 16 objects;
                     model and effort, audit only (p46-6, ADR 0079 decision 5), non-empty strings, the model id and
                     effort the Monthly audit's reader ran on, as passed to `ledger`, each absent when not given). No
                     rollout, no task; lands in reflections.jsonl.
  attention          reflection, since, until, questions, trails; waits?, circling?, model?, effort? (p30-7, ADR 0056:
                     the attention ledger, one line per Reflection, a changed re-run appending one that readers take as
                     the last; reflect.py `attention` its one writer; skills/reflect/scripts/attention.py's docstring
                     holds the rules. reflection an r- id; since and until UTC Z stamps, since <= until; questions
                     exactly asked, calls, answered, dismissed, dropped, open, failed, unparsed, notes, ownWords and
                     unlabelled (integers >= 0, unlabelled <= asked), recommended {offered, picked} (picked <= offered),
                     hoursHeld (a finite number >= 0), longest (at most 5 {call, session, repo, header of at most 60
                     characters, hours, outcome}), byRepo ({repo: count}, at most 12 repos and `other`), byOwner and
                     hoursByOwner (keyed by exactly ATTENTION_OWNERS, byOwner summing to asked); trails exactly count,
                     rounds, codeRounds, findings, regression and engineStops (integers >= 0), docsOnly {trails,
                     rounds}, longest (at most 5 {label of at most 120 characters, rounds, docsOnly true, false or
                     null}); waits at most 16 {rollout (a slug), ask (a UTC Z stamp), scheduled and started (a stamp or
                     null), hours, scheduleHours (or null), open}; circling W1, W2 and dispatch only (never span's
                     needsYou or readings), at most 32 items each of W1 and W2 and 16 of dispatch (p56-4:
                     attention.py's never-queued items, which backlog-orient.py's sweep reads off the latest line),
                     each {slug (a slug, not reserved), sessions, questions, hours?}; model and effort
                     (p46-6, ADR 0079 decision 5) non-empty strings, the model id and effort the owner labels were made
                     on, as passed to `attention`, each absent when not given. The caps keep a full line under 16 KiB
                     with 64-character slugs; attention.py trims the circling lists, then the waits, when a line would
                     pass it. A line written before fresh-review ADR 0001 retired the stop verdict and the simplify
                     round carries trails' simplifyRounds, stopRounds, stops and stopsHanded, and longest's stopRounds,
                     stops, stopsHanded and handedAfterStop: emit refuses them now, and that older line still reads,
                     since its readers, attention.py's trend and reflect.py's attention_record, take reflections.jsonl's
                     lines as they stand and never through this check). No rollout, no task; lands in reflections.jsonl.
  arms               reflection, since, until, roles; plans?, fableCalls?, fellBack? (p46-4, ADR 0079 d9: the arms
                     reading's line, at most one per Reflection, reflect.py `close` its one writer;
                     skills/reflect/scripts/arms.py's docstring holds the rules. reflection an r- id; since and until UTC
                     Z stamps, since <= until; roles a non-empty object keyed by ARMS_ROLES (the drawn
                     roles; a line from before p134-1 may hold a `lead` role: emit refuses it since p77-1, and that
                     older line still reads, its lead left unread, since its readers take reflections.jsonl's lines as
                     they stand and never through this check), each {verdict (one of ARMS_VERDICTS), from (an integer 0
                     to 100, or null: the role's resolved Fable ceiling in percent, rollouts.toml's
                     fable_ceiling_<role>, else ladder.toml's [share] seed, p46-10), opus, fable (each exactly
                     ARMS_COUNT_KEYS, integers >= 0), excluded (exactly fellBack, fableRung, unreachable and none,
                     integers >= 0; a line written before p52-2 holds fellBack, fableRung and none, and reads back
                     valid); to? (an integer 0 to 100),
                     signal? (one of ARMS_SIGNALS), kid? (arms_key(role, signal), with signal), agreement? (an integer
                     >= 1), held? (at most 300 characters), item? (one of ARMS_ITEMS), ready? (true only)}; plans
                     {split (a UTC Z stamp or null), week and toDate, each {before {tasks, rejected, leftOut, onFable},
                     after {tasks, rejected, fellBack, onOpus}}, integers >= 0}; fableCalls {kind: an integer >= 0, or
                     null}, its kinds ARMS_FABLE_KINDS and firstReviewer (a line from before p134-1 may
                     hold `leads`, refused and left unread the same way);
                     fellBack {calls (an integer >= 0), byKind {kind: an integer >= 0}, its kinds ARMS_FABLE_KINDS and
                     firstReviewer}). No rollout, no task; lands in reflections.jsonl.
  review-arms        reflection, since, until, verdict, opus, fable, excluded; signal?, kid?, agreement?, held? (p46-9,
                     workspaces ADR 0014 d3: fresh-review's Opus and Fable arms, at most one line per Reflection,
                     reflect.py `close` its one writer; skills/reflect/scripts/arms.py's docstring holds the rules.
                     reflection an r- id; since and until UTC Z stamps, since <= until; verdict one of ARMS_VERDICTS;
                     opus and fable each exactly REVIEW_ARMS_COUNT_KEYS, integers >= 0; excluded exactly
                     REVIEW_ARMS_EXCLUDED, integers >= 0; signal one of REVIEW_ARMS_SIGNALS; kid
                     arms_key("fresh-review", signal), with signal; agreement an integer >= 1; held at most 300
                     characters). No rollout, no task; lands in reflections.jsonl.
  note-overlap    T  note (at most 400 characters: the vault-relative path), holderRollout, holderTask (slugs, not
                     reserved: the run already in the note); holderSince? (a UTC Z stamp: the holder's first write),
                     tool? (Edit | Write | MultiEdit), via? (agent | leg: how the editor was identified). ADR 0067 d6:
                     one per warning hooks/vault-note-overlap.py gives; its rollout and task are the editing run's;
                     lands in overlaps.jsonl.
  base-moved      T  repo, pr, base, main (the refused integrated base and the live main merge-task read), inertOnly
                     (true | false | null: null only beside an error), moversTotal (an int >= 0), movers (at most 20
                     {sha, kind, rollout?, task?, pr?, source?}, oldest first: kind rollout | peer, source record |
                     note); nonInert? (at most 20 paths), pathsTotal? (an int >= 0), globs? (at most 64: the Inert
                     globs read), refusal? (an int >= 1: merge-task's refusal count), error? (at most 200 characters).
  ci-headroom     T  repo (owner/name), pr, job (at most 200 characters: the required check's job name), seconds (an int
                     >= 0, or null when the job never started or never finished), conclusion (GitHub's, lowercased:
                     success, failure, cancelled ...; or null), timeoutMinutes (an int >= 1, or null when unread),
                     limitSource (workflow: the job's own `timeout-minutes` | default: none declared, GitHub's 360 |
                     unread: no workflow file, job or plain number matched); runId? (an int >= 1), workflow? (str),
                     shard? (at most 200 characters: the needed job a roll-up check's line was read from, p54-11).
                     ADR 0073 d5, **CI headroom**: one line per required job of a read run at each merge.
  check-red       T  repo (owner/name), pr, sha (40 lowercase hex: the PR head the check went red on), failing (at most
                     50 names of at most 200 characters: the suites the red jobs' logs name FAILED, a roll-up check's
                     read from the failed jobs it needs, or a job's `<job> (log unreadable: HTTP n)`); runs? (at most
                     8 ints >= 1: the red checks' runs). p64-8, ADR 0088 d6: the escape count's evidence, one line per
                     genuine red at merge.
  setting-changed T  id (12 lowercase hex: the change's, its `## Merge settings` row's), repo (owner/name), branch,
                     source (protection | ruleset), rulesetId? (an int >= 1, with source ruleset), block (no-runner |
                     unreported-context), change (removed | replaced), context, newContext? (the name it was replaced
                     with), before, after, undo (strings: the setting's body before and after, and the one command
                     that writes the before back), fingerprint (12 lowercase hex: the block's). ADR 0080:
                     merge-settings.py `free`, one line per merge setting it changed, once the write read back;
                     `check` (the repo check, ADR 0080 d6) writes the same line, task the rollout's own slug.
  setting-left    T  repo, block (as setting-changed), cause (not-owned | no-rights | no-change | not-recorded |
                     unreadable), why, fingerprint. ADR 0080: `free` left a settings block for Lachy (his H13).
  setting-restored T id. ADR 0080: merge-settings.py `restore` wrote that change's before back, on his word.
  setting-dismissed T id. ADR 0080: merge-settings.py `dismiss`, his decision to keep that change; its
                     setting-changed line stays.
  speed-hold         act (made | released), release (the hold's release, a task slug), phase (`p<N>`); by? (schedule
                     | join: a made hold's writer), held? (an int >= 0: the tasks a made hold names), cause? (set-aside
                     | left-queue | by-hand | superseded: why a hold was released), removed? (an int >= 0: the entries a
                     release dropped), to? (the release a superseded hold moved to). p54-13 (ADR 0084 d4), the Speed fix
                     hold (vault-grammar § Speed fix hold): one line per hold made (reconcile-rollout.py `speed-hold
                     apply` or `join`) and per hold released (`next`'s let-go, `speed-hold release`, a move); a let-go's
                     line names the task it let go for as its task.
  catch-up           from (the old engine_sha), shape (parallel | serial), outcome (moved | bound | not-moved); to? (the
                     new engine_sha, on moved), fixes? (the Speed fix units the move brings), release? (the drained
                     releases, comma-joined), drainMinutes? (an int >= 0: a drain's minutes, to its `paused:` on moved,
                     to its bound on bound), why? (at most 200 characters: a not-moved line's words). p54-14 (ADR 0084
                     d5), the Engine catch-up: engine-snapshot.py adopt (moved), reconcile-rollout.py `next` (bound) and
                     `catch-up --abort` (not-moved). An older reader skips the kind, as every reader skips one it does
                     not know.
  hand-over          outcome (drain | bound | handed | not-handed); cause? (compactions | lead-error: what started it),
                     session? (the handing lead's CLAUDE_CODE_SESSION_ID), count? (an int >= 0: its compaction count
                     at the start), drainMinutes? (an int >= 0: the drain's minutes to its bound), listed? (a bool:
                     handed onto the Waiting list, or by the manual needs-you line), gated? (a bool: the run was
                     --gated), why? (at most 200 characters: a not-handed line's words). p55-5 (ADR 0085 d3, d5, d6
                     and d9), the Lead hand-over: reconcile-rollout.py `next` (drain at its start, bound at the drain's
                     bound, not-handed when it lifts a drain), `stamp-start --hand-over` and `hand-over --manual`
                     (handed) and `hand-over --abort` (not-handed). An older reader skips the kind.
  master-run         repo (owner/name, lowercased), outcome (red | unconfirmed | rerun-pass | green | unproven), sha
                     (the run's head, or the Green tip commit for unproven), at (a UTC Z stamp: the row's time, above);
                     runId?, attempt? (ints >= 1: the run and the decided attempt), suites?, newSuites? (at most
                     MAX_FAILING names of at most FAILING_NAME characters), suitesTotal?, newSuitesTotal?, prsTotal?,
                     followupsTotal? (ints >= 0, each only when its list was cut), since? (the last green run's head sha,
                     or null with none listed), merges? (an int >= 0, or null), prs? (at most MAX_MASTER_PRS PR numbers,
                     ints >= 1, or null: merges and prs set only on a break with a since), retest? (rerun | next-run |
                     covered | refused | none: what re-tested the red read), redKind? (suites | publisher), followup?
                     (a slug: the fix task), healed?, publisherOnly?, trailFloor? (bools), trailMinutes? (an int >= 0),
                     redRuns? (an int >= 1), followups? (at most MAX_MASTER_FOLLOWUPS slugs: a streak's fix tasks), ref?
                     (the Green tip's ref name). p54-7: reconcile-rollout.py master-runs, one line per key (above), in
                     master-runs.jsonl; a rollout is required (provenance) and there is no task.

There is no ceiling-changed kind, and it is refused: the settings stamped on every slot-taken and
idle-slots replace it, which keeps `next` stateless and also covers round caps and per-task overrides.

Reading the record (the writers are reconcile-rollout.py's verbs and git-env-canary.py, p15-2; that module's
docstring lists each verb's events and the stage, reasonClass and idle-reason tables):
- Pairing. A Slot is slot-taken .. slot-freed (or a `carried` line in the from-file), per task; the lane is
  lane-taken .. lane-freed; a hold is hold-started .. hold-ended per (hold, task); a pause is paused ..
  resumed. A slot-taken while that task's Slot is open is the same Slot and keeps the first `start` (a
  Lost-call restart's `resume`, a restart after a dead lead). A slot-freed or lane-freed with nothing open
  for that task is ignored. A lane-taken while the same task holds the lane is the same holding; while
  another task holds it, that holding ends there, flagged as unrecorded. A lane-freed release=origin (ADR 0064)
  ends a holding like any other; the same task's next lane-taken, with no merged, set-aside or from-file
  carried line for it between, continues that Integration (score.py counts one Integration across its origin
  yields, and the gap holds no lane). A hold-started while that (hold,
  task) is open is the same hold. A lane-freed also closes the task's open merge hold. A paused while paused
  is the same pause; a resumed with no pause is ignored. A `carried` line in the from-file (its `rollout`
  equals its `from`) closes that task's Slot, lane and holds there. Anything still open at the record's last
  line ends there and is flagged.
- slot-freed outcome: ready (approved with a PR), set-aside, completed (a read-only approval, or an
  in_progress note whose PR `resume` found merged), lost (a dead call's lead-written row), stopped (a hard
  pause, a defer or a carry ended it); `failed` is reserved.
- slot-taken start: start, restart (a stalled note restarted), revise (a seeded revise), hand-back (the
  restart after a hand-back, an approve-gates sign-off, a descope or a run-stage automatic retry: auto-retry,
  p16-4, stamps `handed_back:` through hand-back's own transition, so its restart follows its auto-retry
  event), resume (a Lost-call or signed-gate resume).
- set-aside stage is where the task stopped; setAsideAt is where it re-enters (merge-task's exit 1 reads
  stage integrate, setAsideAt run).
- Call-end stamps (p29-12). The lead reconciles a call's row at its next turn, which can come hours after the call
  ended (a lead held on a hold, or idle). So reconcile-rollout.py `reconcile` writes the events of a row that ends a
  Slot (slot-freed, ready, a read-only approval's merged, set-aside, quota-stall, review-verdict) at that call's own
  end, read from the journal of the call bound to the task's open Slot, with `stamp: call-end` and `reconciledAt`,
  its own clock (when the lead turned to the row); with no end readable it writes them at its own clock with `stamp:
  fallback` (and a ready or merged on any other row is a fallback too). Such a line's ts can be earlier than lines
  written before it, so read the record by ts, as score.py does. That is also why the end must lie at or after the
  Slot's latest slot-taken, a re-take included: a call-end ts earlier than a slot-taken in the same Slot would put the
  slot-freed before that slot-taken, and every reader that reads by ts would split the Slot in two, the second never
  freed. An end earlier than it is an earlier attempt's (a restart re-took the Slot, its launch failed or its resume
  never rewrote the journal), so the row falls back. A slot-freed's `reconciledAt` is when the lead released the
  Slot: score.py reads the Slot to it, so the lead's absence after a call still reads as lead absent, while the
  night record (`next`) reads the Slot as ended at the call's end. The lane's events stay at the reconcile's clock,
  unmarked: the lane is the lead's (ADR 0030). A line from before p29-12 carries no `stamp`: its ts is the
  reconcile's clock.
- Weight and peak (p53-2, ADR 0083 d4). A slot-taken's `cap.weight` is the Weight the task started with (p53-3: the
  upper quartile of its project and kind's per-task peaks once 3 tasks have one, else the repo's setting, else the
  built-in 3 GB and 2 cores), and `cap.budget` the Capacity's budget while it was in force. `cap.max` (p53-4) is
  capacity_max, the hard count behind the budget, on a Slot the budget admitted: its presence, never `budget`'s, says
  the budget admitted (p53-2 and p53-3 recorded `budget` while C admitted), and `n` stays C. A slot-freed's `peak` is
  Chorus's slot-peaks.json entry for the task tree (execute away.md § Capacity), copied at the reconcile that ends the
  Slot: the tree's highest sample since that entry began. One tree serves every Slot of its task (ADR 0030), and Chorus
  keeps an entry 24 hours after its last sample, so a re-taken task's peak (a seeded revise, a restart) may cover its
  earlier Slots and repeat on more than one slot-freed: a reader takes peaks per task (one figure per task, its
  highest), never as independent samples, and p53-3's measure reads them that way. An entry with no sample since the
  Slot's first slot-taken is never copied. None is carried by a line from before p53-2, by a Slot freed by any other verb (mark-done
  or resume, a hard pause, a defer, a carry), or by a reconcile with no fresh file or no entry: never a guess.
- Idle Slot time is a span. A Reflection derives it from slot-taken / slot-freed pairs against the ceiling
  stamped on each event. An idle-slots event is a reason marker labelling the span it falls in: a change
  of reason splits the span, a repeat is harmless, a span with no marker reads as "unexplained".
  `awaiting-hand-back` also labels a span in which execute's automatic retry (p16-4, ADR 0033) waits out a
  quota or infra cool-down with nothing queued: `next` is stateless and never reads the retry verdict. A
  Reflection tells the two apart by what precedes the slot-taken start=hand-back that ends the span: the task's
  auto-retry event for a cool-down; a `handed-back` (and, for an answered block, the `answer-recorded` before it)
  or a `gate-signed` for a human's hand-back or sign-off. A record from before p21-2 carries neither, so its human
  hand-back has none.
- call-journal: per segment (p57-4). A Workflow resume keeps its runId and rewrites its journal with a new
  startTime, so a call may hold one line per segment, keyed by (runId, startTime); a line with no int
  startTime is its runId's one segment. For each segment, use its latest line with a terminal status
  (completed, failed, killed, stopped, cancelled); with none, use its latest line and treat that segment as
  in flight. The writer folds under an exclusive flock on the file and skips a fold when that segment
  already has a terminal line, or when the fold equals that segment's latest line (ts and host aside); a
  fold with no int startTime is skipped when its runId has any terminal line. So a mid-run Reflection
  records partial numbers, a close Reflection's terminal fold always lands, and re-folding is safe. A
  record from before p57-4 holds one line per runId; the fold writes a resumed segment's line only while
  the rollout's engine reads one per segment (reconcile-rollout.py's CALL_SEGMENT_ENGINE). An unknown status counts
  as non-terminal: appended and later superseded, never dropped. Write call-journal only through this
  module, so every writer takes part in the lock.
- role-call (p46-2, ADR 0079 decision 8): one line per role per journal segment, keyed by (runId, startTime, role). A
  Workflow resume keeps its runId and rewrites the same journal with a new startTime, so each segment of a call has its
  own lines. Per (runId, role), the latest segment's line (the greatest startTime) gives model, effort, dispatches,
  outcome, arm, climbs, fableRung and tokensPartial; `tokens` is summed over that pair's segment lines, and `fellBack`
  holds if any of them holds it. A reader that compares tokens leaves a tokensPartial call out and counts it on its own
  line, as it does fell-back and Fable-rung calls. A windowed reader places a role-call by its call (`startTime`), never
  by `ts`, which is the time of the fold. Like call-journal it is written after the fact: never activity of the task's
  call, a sign of the lead's life or a record's last line. The writer takes the same flock as call-journal and skips a
  line whose (runId, startTime, role) is already there, so two folds at once never duplicate it: write role-call only
  through this module.
- fable-share (p46-3, ADR 0079 decision 6): a live line, one per arms draw (a task's first dispatch; the lead's too on a
  snapshot before p134-1), at the draw's own time. Its `share` is what each role was drawn against: the ceiling times
  the pace fable_pace.py read for the Login, 0 with a `why`. Nothing reads it yet; it is the record a later reading of
  the pace reads.
- Human acts (p21-2; a Reflection's Hands-off rate, skills/reflect/scripts/score.py). Each is recorded by the verb
  that acts on it, never model-written. Acts: `answer-recorded` (a Recorded answer); `gate-signed` standing=false with
  no by (a bare approve-gates sign-off); `handed-back` via=retry (a "retry [[task]]" or repair hand-back that re-enters
  a block with no answer); `hold-started` hold=merge, any merge hold: the record carries no reason, so a `--gated` hold and an
  exit-7 `review required:` hold both count; `race-decided`. Not acts: `hold-started` hold=race (the RACE procedure
  opens it on every merge-task exit 5 and a green re-verify's mark-done ends it with no decision: only the
  `race-decided` a verb records when Lachy's `RACE decided:` line lifts the hold is his act); `gate-signed`
  standing=true (the Standing approval); `gate-signed` by=upkeep (Chorus's Upkeep signing for him on his standing word,
  approve-gates --upkeep-note, p60-2); `gate-signed` by=stops-pass and an `answer-recorded` line a `cleared` line of act
  `answered` names (its rollout and task, and its ts equal to the ledger line's recordTs as parsed instants): a Stops
  pass's (p71-4), on a ruling of his it quotes; a `handed-back` via=retry line that a `cleared` line of act
  `handed-back` names (its rollout and task, its ts equal to the ledger line's recordTs as parsed instants): a Stops
  pass's hand-back of a chain's row after a sign-in stop (p72-1); `handed-back` via=answer (the answer is the act) and via=descope (an
  automatic descope's re-entry); `auto-retry`; `auto-close` (p60-1: the engine closed a task landed work replaces whole). via=answer means a live answer of any block spent, `--answer`, or a
  fresh `(block -)` entry, not this block's answer only.
- verify-skipped and inert-proof-failed (p29-3, ADR 0045): written by execute's lead-integrate.py prepare (through
  reconcile-rollout.py's _event), read by skills/_shared/scripts/inert-paths.py `propose`'s drop rule across every
  rollout's record for the repo (case ignored), in ts order: a verify-skipped line is a pass for each of its `globs`;
  an inert-proof-failed line is a failure for each glob in `failed` (else each reader's glob) and a pass for the rest of
  its `globs`; a line with an `error` is neither. score.py and reflect.py match kinds explicitly and read neither.
- review-round: dedupe on (repo, doc) when doc is present, else on (repo, head, digest), keeping the latest line
  (p15-7's emitter is idempotent per (repo, doc, status) since ADR 0058, so a doc can carry a pending line and
  then a consumed one, and the latest wins). Readers take a key's branch and reviewedAt from its newest line that
  carries each when the latest lacks it, and time a round by its reviewedAt (a UTC Z stamp), else its first line's
  ts; score.py's read_review_rounds is the one reader.
- review-verdict: one line per verdict_key, (task, round, head) when the line carries a head, else (task, round,
  digest). Keep the first line per key. The writer (reconcile) skips an entry whose key the record already holds,
  so a signed-gate or Lost-call resume's replayed rounds are written once; readers apply the same key, so a
  duplicate that slips in counts once. Two head-less lines for one round with different bullets stay two (a fresh
  re-judge after a cache miss, a known overcount); two head-less approve lines for one round collapse (rounds
  only, no findings).
- tuning: see tunings.jsonl under Files (the baseline, void, close and auto rules).
- ceiling (p46-10): see its catalogue entry; tune.py's load_ceilings() reads it, every `tuning` reader skips it.
- The Watch rule (p21-7, ADR 0037 d2 and d5). A Watch's id is watch_id(rule, shape), the first 8 hex of sha1 over the
  stripped rule, a newline and the stripped shape (Chorus's watch_id, re-implemented), so a pattern named the same
  way is one Watch. A Reflection writes one `watch` line per Watch, naming every rollout where it saw it (a later
  line from the same Reflection only ever extends that set). A cycle opens at a sighting and closes at any
  `watch-raised`, whatever its via: recurring or confirmed for Lachy's yes (a rule grill filed), declined for his no.
  A sighting after a close opens a new cycle that recurs only on two distinct rollouts of its own, so a declined rule
  returns only when two later rollouts show it afresh. Within a cycle each Reflection counts by its latest line, the
  cycle's rollouts are the union and its count the sum. Recurring: two or more distinct rollouts in the open cycle,
  one of them this Reflection's. A Watch is new only at its id's first-ever `watch` line. A Watch whose lines carry
  `ledgerClass` (the Time-lost ledger's, p29-11: reflect.py `ledger` alone writes it) or `circling` (the circling
  detector's, p30-7: reflect.py `attention` alone writes it) counts readings, not rollouts: within a cycle its sightings
  are the Reflections with a line, recurring is two or more of them, one this Reflection's, so a declined class returns
  only when two later readings show it on top again, and a declined circling item never returns on its rule (its Watch
  writes fresh items alone: two later readings that find some).
- The Agreement rule (p21-7, ADR 0037 d5: a knob lands once three Reflections agree). For K = knob_key(repo, key,
  rule, direction) of the current proposal P, from rollout X in Reflection R: the key's last move is the latest
  non-voided tuning line for the repo (case ignored; any repo for a machine-wide key, score.py's same_repo():
  capacity_max) with an applied entry on `key`, any rule or direction (a pick, an auto landing or a revert); the
  earlier lines are the knob `proposal` lines with id K in reflections.jsonl, in file order, each after the last move,
  from a Reflection other than R that has its `reflection` line (and not the Reflection whose auto line made the last
  move: its lines were that move's evidence). For a rule whose own caution the record can lift (score.py's ROOM_RULES,
  p57-5: budget-count-raise), an earlier line held "a caution: Lachy decides" or "partial window" is passed over and
  its rollouts do not join seen: that week's record did not show the room the rule needs, or the line does not say.
  Walking them with an empty set seen, a line agrees when it names a rollout not yet seen, and its rollouts then join
  seen. The agreement is the agreeing lines plus one when X is not seen; a knob lands at 3. tune.py's auto_check
  computes it.
- The arms Agreement rule (p46-4, ADR 0079 d9 and ADR 0037 d5: a role's Fable ceiling moves once three Reflections
  agree). For a drawn role R (ARM_ROLES) whose reading has a signal S (one of ARMS_SIGNALS) at the Fable ceiling F (its
  `from`), the agreement is 1, for this Reflection, plus the walk over the earlier `arms` lines of closed Reflections (a
  `reflection` line carries its id; this Reflection's own line is never read), newest first in file order: a line whose
  roles lack R, or whose R reads verdict thin, is skipped; one whose R carries signal S at from F adds 1; any other (an
  even week, the opposite signal, the other trade, or another from) ends the walk. A ceiling's id is arms_key(R, S); it
  is ready at 3, and skills/reflect/scripts/arms.py's docstring holds the hold order after it. A moved ceiling gives the
  next reading another from, so its agreement starts again at 1.
- The fresh-review arms Agreement rule (p46-9, workspaces ADR 0014 d3 and ADR 0037 d5). For fresh-review's reading
  with a signal S (one of REVIEW_ARMS_SIGNALS), the agreement is 1, for this Reflection, plus the walk over the earlier
  `review-arms` lines of closed Reflections (this Reflection's own line is never read), newest first in file order: a
  line whose verdict is thin is skipped; one whose signal is S adds 1; any other ends the walk. There is no `from`:
  fresh-review draws no Fable share yet (fresh-review p2-2), so an agreed move is Lachy's. Its id is
  arms_key("fresh-review", S); arms.py's docstring holds the hold order after it.
- The cadence rule (p21-7 and p21-8, ADR 0037 d6). A `reflection` line's `quiet` is newWatches, rules, bugs and
  breaches all 0. The quiet streak is the number of `reflection` lines at the end of the file, in file order (the
  first line per id), whose quiet is true; the cadence is 14 days (fortnightly) when the streak is 3 or more, else 7
  (weekly). So three quiet Reflections in a row move the reading to fortnightly, a fourth keeps it there, and any that
  is not quiet moves it back to weekly at once. cadence() computes it, and readers (reflect-due.py) take it from the
  quiet flags, never from a written value. A line's `cadence` records the rule's value as that Reflection closed it,
  its own line counted (reflect.py's close writes it on every line, so each change is on a record line); absent (a
  line from before p21-8) reads as 7. A Monthly audit's gaps (a `time-lost` audit line's) never count against `quiet`:
  the audit runs at either cadence, and like a held trade a gap leaves the week quiet (ADR 0051, p29-11).
- The night record (p28-2): a night is assembled by its `morning`. Its record is the union of the away-night,
  last-start-held and ran-past-morning lines sharing that `morning` across every <rollout>.jsonl: the marker is
  per (rollout, M), the others per (task, M), each written once (the writer checks the record first).
- The time-lost ledger's kinds (p29-10, ADR 0051): stopped, lead-entry, suite-started, suite-ended, base-moved and
  lead-wait (p57-4), every one written by a script, never by a model. score.py and reflect.py's other readers skip these kinds
  (LEDGER_KINDS); reflect.py's Time-lost ledger (ledger.py) reads them; a score reads them in one place only: its stuck
  lane (score.py's Binding, p57-3), through ledger.py, and only over a lane-only stretch past the cap. Their caps (64
  calls, 50 failing names of 200 characters, 20 movers, 20 nonInert paths, a 200-character reason) keep each line well
  under 16 KiB.
- The stop model. A stop is the run halting for a cause other than Lachy's pause. It is its own kind, never `paused`:
  every reader reads paused .. resumed as his pause, so a stop written as one would change what existing lines mean
  (ADR 0043). A stop starts at its `at`, else its ts. A mac-sleep ends at its `wake`, cut by the lead's live lines
  inside it (p69-4: DarkWake on AC keeps the work running): a sleep owns [at, the first live line after at) and [the
  last live line before wake, wake), live lines read by _stop_state's rule (each at its reconciledAt when that is
  later; an inferred stopped line is none), and the stretch between those two pieces is no sleep; with no live line
  strictly inside it, the sleep ends at its wake, whole (a line exactly at at or at wake cuts nothing). Any other stop
  ends at the first of the next lead-entry, the next non-sleep stopped line's start and the next paused line; with none
  of those (a lead on a pre-p29-10 Engine snapshot writes no lead-entry) at the next slot-taken, lane-taken or
  run-bound, else it stays open and is flagged. Where a sleep overlaps another stop, the sleep owns the overlap. `calls`
  are those in flight at the stop's start: killed by a usage-limit stop, a dead lead, a restart or a Watchdog recovery,
  carried on through a halt, suspended through a sleep. A lead-entry with `stop` is a resume and its `by` what restarted
  the run; one without `stop` marks the lead alive. The heartbeat writes one every tick (20 minutes), so an inferred
  dead-lead or mac-restart starts at most one tick after the lead's last sign of life (a line stamped at its call's end,
  p29-12, is one at its reconciledAt, the lead's write). An inferred line's ts is its write time, never backdated; `at`
  carries the past. A stop no evidence shows (the same session
  resumed hours later with no stated cause and no Mac event) is not inferred: the heartbeat's lead-entries bound it,
  and ADR 0051's monthly audit covers it. A refusal is evidence (p57-4, p69-4), read in the lead's transcript (the
  last lead-entry's session and the entering one). A Login refusal is an API error line of status 401, 402 or 403, or
  with `error` authentication_failed or oauth_org_not_allowed (a null status read by its error: an OAuth expiry); a
  limit refusal is one of status 429 or with `error` rate_limit (a Fable spend refusal); a line that is both is a Login
  refusal, and 5xx, 529, server_error and invalid_request are never refusals. Two or more refusals since the last
  lead-entry, after the latest live line before the last of them, spanning 15 minutes or more, are a stop that starts
  at the run's first refusal, with its text as `reason` (the first Login refusal's on a login-refused): `login-refused`
  when any refusal of the run is a Login one, else `usage-limit`. record-entry reads that run after `--cause` and the
  boot and before the session change, on any `--by` (a heartbeat tick's included: the ticks themselves were the
  refused calls), and only when the last lead-entry is 30 minutes old or more. One Login refusal after the latest
  live line (L), read with no such gate, relabels a `--cause usage-limit` or `--cause dead-lead` stop `login-refused`
  at L, with its text (the Stage words a billing refusal as a usage limit); one the lead carried on past, a live line
  after it, is a blip it recovered from and relabels nothing; `--cause watchdog` never relabels. Under a standing pause
  that reconcile-rollout.py's _quieting reads as a Stage quiet's, any Login refusal after the later of the latest live
  line and the pause's start writes `stopped login-refused` at the first one, with its text, and the entry says stop:
  login-refused; under his pause, a catch-up's or a hand-over's, nothing is read.
- Stop readers: reconcile-rollout.py stop_spans() reads every stop by this model (p29-13), and an Integration log
  line's `active=` is its `duration=` less the union of the stops inside its window whose calls stop with them (all but
  a halt, which carries its calls on), so no reader prices a usage-limit stall as Integration lane work. The line is
  written when the lead reconciles the call (or logs its own Integration), before `next`, so a sleep inside it is
  usually not a line yet: _unrecorded_sleeps reads the sleeps `next` would write (machine_times since the last
  lead-entry or recorded wake, through the window test) into that union without writing them, and `next` or
  record-entry stays the writer.
- Stop writers: step-boundary.py `begin` (a room stop: usage-limit, live); the Stop-hook driver
  hooks/rollout-stop-driver.py (a § 7 halt, live; never a serial rollout's Leg and never while a pause stands; it also
  writes `lead-wait`, the lead's own wait, never a stop);
  reconcile-rollout.py `record-entry` (every inferred stop and every lead-entry, at each loop entry and heartbeat
  tick); reconcile-rollout.py `next` (a sleep no entry follows: a mac-sleep closes itself, so `next` writes no
  lead-entry). The same two (record-entry off --dry-run, and `next`) write `machine-sleep`, the Mac's sleep log
  (p57-4), never a stop.
- Suites pair by `suite`. A suite-started with no suite-ended never finished (killed with its wrapper, the lead or the
  Mac); a suite-ended with no suite-started is a noslot or a heat (the suite never got a slot, so it never started).
  A heat stop ends its run's suite `heat`, and the restart once the Mac cools is a suite of its own; so does a
  Capacity stop (verify-slot.py contract 7: memory critical), its restart once the stop clears and memory falls below
  warning. Writers: skills/execute/scripts/verify-slot.py `run` (an agent's suite, runner agent, the task read from a
  cwd under `<repo>/.claude/worktrees/<slug>`) and lead-integrate.py `verify --rollout` (the lead's Integration, RACE
  and completion suites, runner lead). `running` is absent on a stop by signal (no vault scan on that path). Both
  record `selection` (ADR 0088 d5) from the run's first `== selection:` line in its last verifier section
  (reconcile-rollout.py's _selection_from, _failing_ids' bounds), and verify-slot.py the tree's HEAD as `sha` when the
  tree is clean, so a Mac verify joins its PR check by sha.
- base-moved: one line per newly counted merge-task exit-3 refusal (merge-task.sh's record_base_moved, through
  lead-integrate.py `base-moved`), its movers the first-parent commits base..main, oldest first: a rollout's merge
  (source record: a `merged` line in any rollout's record names its PR; source note: its task note carries
  `rollout:`) or a peer's push (anything else, a PR-less commit included). "This base was already counted" writes
  none.
- ci-headroom (ADR 0073 d5): one line per required GitHub Actions job of a merged PR (merge-task.sh's land_and_finish,
  through lead-integrate.py `ci-headroom`, after every merged exit path: bounded reads, no live poll, a job already
  recorded for that task and PR never twice), its time against its job's time limit. A required check that is no
  Actions job (an external status) writes none, and nor does a job whose run gh could not read (a re-run on the
  already-merged path fills it). A roll-up check (a job that `needs:` others under `if: always()` or `!cancelled()`,
  p54-11) is read from the slowest by seconds of the jobs it needs and itself: when a needed job is that one, the line
  carries its seconds, conclusion and limit, and `shard`, the needed job a roll-up check's line was read from; `job`
  stays the check's name. reflect.py's span reads them on the week's median (its suite block).
- check-red (p64-8, ADR 0088 d6): one line per genuine red of a PR's required checks at merge (merge-task.sh's
  genuine-red path, through lead-integrate.py `check-red`, best effort and bounded: at most 6 failed jobs' logs, a
  roll-up check's the failed jobs it needs, none past its byte cap), its sha the PR head the check ran on; a PR whose
  task note is not found writes none. A sha red twice writes twice: the reading (reflect.py's smokeEscapes) dedupes by
  sha.
- master-run (p54-7): see master-runs.jsonl under Files. Keep the first line per key, (repo, runId, attempt, outcome),
  or (repo, sha, unproven); place a line by its `at`, never its ts; a break is a `red` line with `newSuites`; a
  `<list>Total` says its list was cut, and the followup's `master_red_suites:` holds the whole suite list.
- Skip a line that does not parse: a crash can leave a last line with no newline, which the next append
  then merges with (a known limit; checking the tail would mean locking every emit).

Mirror contract (p15-7). The fresh-review ledger writes review-round lines without importing this module.
It must keep to: the directory chain above (the override, then XDG_STATE_HOME, then the home default);
the line format and common keys above, with rollout and task null; one O_APPEND write of the whole line,
at most 16 KiB, no lock. Idempotency is the emitter's job: one event per review doc and status written
(pending as its findings arrive, consumed once they are dispositioned; ADR 0058), checked by its own `doc`
and `status` keys. land.sh's own-branch mode re-runs the emitter over every doc on the branch at the end of
every --queue and --hold, whatever its result (a plain call never does, nor a session ended mid-loop). This
writer never dedupes or locks review-round; readers dedupe as above, keeping the latest line per (repo, doc).

Writing: os.makedirs, then os.open(O_WRONLY | O_APPEND | O_CREAT, 0o644) and ONE os.write of the whole
line, so concurrent emitters on a local filesystem never interleave a line (not promised on network or
sync filesystems). Any failure to write (a short write, an OSError, anything unexpected) prints
`run_record: warning: cannot write <path>: <err>` and writes nothing more; the CLI still exits 0.

Exit codes: 0 written, skipped as a duplicate fold, or a warned write failure; 2 refused (an unknown kind,
a missing or out-of-enum field, a task-scoped kind with no task, a tuning with one, a ceiling with a rollout or a
task, a grade with a rollout, a reserved rollout or `from`, --json not a JSON object, a common-key
collision, NaN, a bad slug, a naive or malformed --ts, a line over 16 KiB, a review-verdict whose original +
regression exceed its findings, a review-round whose open exceeds its blocking or whose filed + unconfirmed exceed its
findings, a grade whose low exceeds its decisions, an inert-proof-failed with empty readers and no error, a watch
whose rule or shape is not stored stripped, whose id is not watch_id(rule, shape) or that carries both ledgerClass and
circling, a tuning, ceiling, proposal, stopped, suite-ended, base-moved, time-lost or attention line that breaks its
kind's cross-field rules),
with one line starting `run_record: ` on
stderr and nothing written; `dir` exits 1 when the directory cannot be resolved.
"""
from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import math
import os
import re
import socket
import sys
import time
import unicodedata

try:
    import fcntl
except ImportError:  # Windows: the call-journal and role-call folds scan unlocked, with a warning
    fcntl = None

VERSION = 1
# A kind whose schema moved on stamps its own `v`; every other kind is VERSION. tuning 2: the ten scores (p21-2).
KIND_VERSIONS = {"tuning": 2}
MAX_LINE = 16 * 1024
LOCK_WAIT = 5.0
COMMON = ("v", "ts", "host", "rollout", "task", "kind")
REVIEWS = "reviews"
TUNINGS = "tunings"
REFLECTIONS = "reflections"
GRADE_LOG = "grades"
NOTE_OVERLAPS = "overlaps"
MASTER_RUNS = "master-runs"
MACHINE = "machine"   # p57-4: the Mac's sleep log (machine-sleep), one per Mac
CLEARED = "cleared"   # p71-4: Cleared for you, the Stops pass's ledger (cleared), one per Mac
# record files that are no rollout's: refused as a rollout slug or a carried `from`
RESERVED = (REVIEWS, TUNINGS, REFLECTIONS, GRADE_LOG, NOTE_OVERLAPS, MASTER_RUNS, MACHINE, CLEARED)
SLUG_RE = re.compile(r"[a-z0-9][a-z0-9._-]*")
# title_key's one separator: every run of characters outside a slug's letters, digits, dots and underscores (p34-6)
TITLE_SEP_RE = re.compile(r"[^a-z0-9._]+")
# One accepted --ts shape on every python (fromisoformat widened in 3.11): date, time, fraction, offset.
STAMP_RE = re.compile(r"(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)(?::(\d\d)(?:[.,](\d+))?)?"
                      r"(?:([Zz])|([+-])(\d\d)(?::?(\d\d))?)?", re.ASCII)
LINK_RE = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")
TERMINAL_STATUSES = frozenset({"completed", "failed", "killed", "stopped", "cancelled"})


class Refused(Exception):
    pass


# ---- field checks ----------------------------------------------------------------------------------------
# Each returns None when the value is fine, else the reason it is not.

def _str(v):
    return None if isinstance(v, str) and v else "a non-empty string"


def _int(lo, hi=None):
    def check(v):
        ok = isinstance(v, int) and not isinstance(v, bool) and v >= lo and (hi is None or v <= hi)
        return None if ok else ("an integer >= %d" % lo if hi is None else "an integer from %d to %d" % (lo, hi))
    return check


def _enum(*values):
    def check(v):
        return None if v in values else "one of %s" % ", ".join(values)
    return check


def _bool(v):
    return None if isinstance(v, bool) else "true or false"


def _strlist(v):
    ok = isinstance(v, list) and all(isinstance(x, str) for x in v)
    return None if ok else "a list of strings"


def _model_ids(v):
    """role-call's models: 1 to ROLE_CALL_MODELS_MAX distinct non-empty strings."""
    ok = isinstance(v, list) and 1 <= len(v) <= ROLE_CALL_MODELS_MAX and \
        all(isinstance(x, str) and x for x in v) and len(set(v)) == len(v)
    return None if ok else "a list of 1 to %d distinct non-empty strings" % ROLE_CALL_MODELS_MAX


def _pr(v):
    return None if (isinstance(v, str) and v) or (isinstance(v, int) and not isinstance(v, bool)) else "a url or a number"


def _settings(v):
    if not isinstance(v, dict):
        return "an object"
    if _int(1)(v.get("parallel_ceiling")):
        return "an object with parallel_ceiling an integer >= 1"
    for k in ("max_review_rounds", "max_iterations", "max_plan_rounds"):
        if k in v and _int(1)(v[k]):
            return "an object with %s an integer >= 1" % k
    if "rung" in v and _str(v["rung"]):
        return "an object with rung a non-empty string"
    return None


SETTINGS = _settings

CAP_FILES = ("fresh", "missing", "stale", "unreadable")  # reconcile-rollout.py _away_state's readings


CAP_BY = ("capacity",)  # p36-7: a cap the Capacity set (reconcile-rollout.py _cap_in_force), never the Trickle's


def _room(positive):
    """A check for a room of memory and cores (p53-2, ADR 0083 d4): an object of exactly `mem_gb` and `cores`, each a
    finite number (never a bool), above 0 when `positive` (a budget, a Weight), else at least 0 (a peak)."""
    floor = "above 0" if positive else "of at least 0"

    def check(v):
        ok = isinstance(v, dict) and set(v) == {"mem_gb", "cores"} and \
            all(_number(v[k]) and (v[k] > 0 if positive else v[k] >= 0) for k in ("mem_gb", "cores"))
        return None if ok else "an object of exactly mem_gb and cores, finite numbers %s" % floor
    return check


CAP_ROOM = _room(True)   # slot-taken cap's budget and weight (p53-2)
IDLE_BOUNDS = ("count", "memory", "cores", "memory and cores")   # idle-slots' bound (p53-4)
CAP_KEYS = {"away", "n", "file", "by", "budget", "weight", "max"}   # away, n and file required; the rest optional


def _cap(v):
    """slot-taken's cap (p29-8): the Mac-wide cap in force at the Slot's start, {away, n, file}, plus an optional `by`
    (p36-7: "capacity" when the Capacity's C set n, so a Reflection never reads it as the Trickle) and, p53-2, an
    optional `budget` (the Capacity's budget while it is in force) and `weight` (the task's Weight), each a room of
    mem_gb and cores above 0 (_room), and, p53-4, an optional `max` (an int >= 1: capacity_max, the hard count, only
    while the budget admitted the Slot; its presence marks a budget-admitted Slot), and no other key."""
    if not isinstance(v, dict) or not {"away", "n", "file"} <= set(v) <= CAP_KEYS:
        return "an object of exactly away, n and file, and an optional by, budget, weight and max"
    if "by" in v and v["by"] not in CAP_BY:
        return "an object with by one of %s" % ", ".join(CAP_BY)
    for k in ("budget", "weight"):
        if k in v and CAP_ROOM(v[k]):
            return "an object with %s %s" % (k, CAP_ROOM(v[k]))
    if _bool(v["away"]):
        return "an object with away true or false"
    if _int(1)(v["n"]):
        return "an object with n an integer >= 1"
    if "max" in v and _int(1)(v["max"]):
        return "an object with max an integer >= 1"
    if v["file"] not in CAP_FILES:
        return "an object with file one of %s" % ", ".join(CAP_FILES)
    return None

# ---- the tuning kind (skills/reflect/scripts/tune.py) -----------------------------------------------------

UTC_Z_RE = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z\Z", re.ASCII)
# rollout-settings.py's TUNING_KEYS (tests/run-record.test.mjs pins that the two agree): its KEYS, the four a rollout
# note stamps, then (p53-5) the machine-wide capacity_max and a repo's two Weight estimates, which no note stamps, then
# (p39-14, ADR 0070 d8) overtime_runs, which tune.py moves only between values >= 1.
TUNING_KEYS = ("parallel_ceiling", "max_review_rounds", "max_iterations", "max_plan_rounds", "capacity_max",
               "weight_mem_gb", "weight_cores", "overtime_runs")
# v2 (p21-2): the old seven, then the two headlines' and Review churn's slots. A v1 line carries the first seven.
SCORE_KEYS = ("throughput", "runningHours", "merges", "tokensPerMerge", "setAsideRate", "conflictRate",
              "quotaStalls", "handsOffRate", "quality", "reviewChurn")
APPLIED_KEYS = ("key", "from", "to", "ranAt", "rule", "evidence", "agreeing")
# p21-7: `agreed`, the weekly agreement (the Agreement rule), on every entry of a non-void auto landing only
APPLIED_OPTIONAL = ("agreed",)
MAX_APPLIED = 8
BINDINGS = ("slot-bound", "lane-bound", "quota-bound", "trickle-bound", "budget-bound", "last-start-bound",
            "dependency-bound", "none-clear")
# a close line's `close` (p21-6): the close that wrote it, through close-score.py and tune.py --close
CLOSES = ("completion", "supersede")


def _utcz(v):
    return isinstance(v, str) and bool(UTC_Z_RE.match(v))


def _number(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return False
    return isinstance(v, int) or math.isfinite(v)


def _window(v):
    if not isinstance(v, dict):
        return "an object"
    extra = sorted(set(v) - {"since", "until", "activeStart", "activeEnd", "partial"})
    if extra:
        return "an object with no key %s" % ", ".join(extra)
    for k in ("since", "until"):
        if not _utcz(v.get(k)):
            return "an object with %s a UTC Z stamp" % k
    for k in ("activeStart", "activeEnd"):
        if k in v and v[k] is not None and not _utcz(v[k]):
            return "an object with %s a UTC Z stamp or null" % k
    if "partial" in v and not isinstance(v["partial"], bool):
        return "an object with partial true or false"
    return None


def _scores(v):
    if not isinstance(v, dict) or set(v) != set(SCORE_KEYS):
        return "an object with exactly the keys %s" % ", ".join(SCORE_KEYS)
    for k in SCORE_KEYS:
        if k == "quotaStalls" and v[k] is None:
            continue  # null only on a serial line: _check_tuning holds that rule
        if k in ("merges", "quotaStalls"):
            if _int(0)(v[k]):
                return "an object with %s an integer >= 0" % k
        elif v[k] is not None and not _number(v[k]):
            return "an object with %s a finite number or null" % k
        elif k == "handsOffRate" and v[k] is not None and not 0 <= v[k] <= 1:
            return "an object with handsOffRate in [0, 1] or null"
    return None


def _applied(v):
    if not isinstance(v, list) or len(v) > MAX_APPLIED:
        return "a list of at most %d entries" % MAX_APPLIED
    for e in v:
        if not isinstance(e, dict) or not set(APPLIED_KEYS) <= set(e) <= set(APPLIED_KEYS + APPLIED_OPTIONAL):
            return "a list of objects with exactly the keys %s (and agreed? only)" % ", ".join(APPLIED_KEYS)
        if e["key"] not in TUNING_KEYS:
            return "a list whose key is one of %s" % ", ".join(TUNING_KEYS)
        for k in ("from", "to", "ranAt"):
            if _int(1)(e[k]):
                return "a list whose %s is an integer >= 1" % k
        if e["from"] == e["to"]:
            return "a list whose from and to differ"
        if not isinstance(e["rule"], str) or not e["rule"] or len(e["rule"]) > 64:
            return "a list whose rule is a non-empty string of at most 64 characters"
        if not isinstance(e["evidence"], str) or not e["evidence"] or len(e["evidence"]) > 300:
            return "a list whose evidence is a non-empty string of at most 300 characters"
        if _int(0)(e["agreeing"]):
            return "a list whose agreeing is an integer >= 0"
        if "agreed" in e and _int(1)(e["agreed"]):
            return "a list whose agreed is an integer >= 1"
    return None


# ---- the weekly reading's kinds (skills/reflect/scripts/reflect.py; p21-7, ADR 0037 d3-d5) --------------------

# The kinds that land in reflections.jsonl: no rollout, no task (the Files rule).
REFLECTION_KINDS = ("watch", "watch-raised", "proposal", "reflection", "time-lost", "attention", "arms", "review-arms")
RULE_MAX = 120             # a Watch's rule and shape
MAX_ROLLOUTS = 64          # a watch's or proposal's rollouts
VIAS = ("recurring", "confirmed", "declined")
ALTITUDES = ("knob", "rule", "bug")
COUNT_KEYS = ("sightings", "newWatches", "rules", "bugs", "filed", "knobs", "landed", "reverted", "breaches")
CADENCES = (7, 14)
REFLECTION_ID_RE = re.compile(r"r-[A-Za-z0-9._-]+\Z")
TUNING_ID_RE = re.compile(r"t-[A-Za-z0-9._-]+\Z")


def watch_id(rule, shape):
    """A Watch's id: the first 8 hex of sha1 over the stripped rule, a newline and the stripped shape (Chorus's
    watch_id, re-implemented: the Watch rule)."""
    return hashlib.sha1(("%s\n%s" % (rule.strip(), shape.strip())).encode("utf-8")).hexdigest()[:8]


QUIET_STREAK = 3           # quiet Reflections in a row that relax the cadence (ADR 0037 d6)


def cadence(lines):
    """The cadence rule over reflections.jsonl's lines (dicts, file order): (days, streak). streak counts the trailing
    `reflection` lines, the first per id, whose quiet is true; days is 14 at a streak of QUIET_STREAK or more, else 7.
    A line with no string id is skipped."""
    seen = set()
    streak = 0
    for d in lines:
        rid = d.get("id") if isinstance(d, dict) and d.get("kind") == "reflection" else None
        if not isinstance(rid, str) or rid in seen:
            continue
        seen.add(rid)
        streak = streak + 1 if d.get("quiet") is True else 0
    return (CADENCES[1] if streak >= QUIET_STREAK else CADENCES[0]), streak


def knob_key(repo, key, rule, direction):
    """A knob proposal's id across Reflections: sha1 over "knob", the repo lowercased, the key, the rule and the
    direction, one per line; its first 8 hex."""
    text = "knob\n%s\n%s\n%s\n%s" % (repo.lower(), key, rule, direction)
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:8]


def arms_key(role, signal):
    """A Fable ceiling's id across Reflections (p46-4): sha1 over "arms", the role and the signal, one per line; its first
    8 hex. A ceiling's `from` sits beside it on the decision task's line, as a knob trade's does."""
    return hashlib.sha1(("arms\n%s\n%s" % (role, signal)).encode("utf-8")).hexdigest()[:8]


def _rid(v):
    return None if isinstance(v, str) and REFLECTION_ID_RE.match(v) else "an r- id (a Reflection's)"


def _tid(v):
    return None if isinstance(v, str) and TUNING_ID_RE.match(v) else "a t- id (a tuning line's)"


def _true(v):
    return None if v is True else "true (omit it otherwise)"


def _repo(v):
    """A tuning's repo: an owner/name, or null (a serial line's only: _check_tuning holds that rule)."""
    return None if v is None or (isinstance(v, str) and v) else "a non-empty string, or null on a serial line"


def _short(n):
    def check(v):
        return None if isinstance(v, str) and v.strip() and len(v) <= n else "a non-empty string of at most %d characters" % n
    return check


def _slugs(lo, hi, noun="rollout"):
    def check(v):
        if not isinstance(v, list) or not lo <= len(v) <= hi:
            return "a list of %d to %d %s slugs" % (lo, hi, noun)
        for x in v:
            if not isinstance(x, str) or not SLUG_RE.fullmatch(x) or x in RESERVED:
                return "a list of %s slugs ([a-z0-9][a-z0-9._-]*, none reserved)" % noun
        if len(set(v)) != len(v):
            return "a list of distinct %s slugs" % noun
        return None
    return check


def _stampz(v):
    return None if _utcz(v) else "a UTC Z stamp"


def _counts(v):
    if not isinstance(v, dict) or set(v) != set(COUNT_KEYS):
        return "an object with exactly the keys %s" % ", ".join(COUNT_KEYS)
    for k in COUNT_KEYS:
        if _int(0)(v[k]):
            return "an object with %s an integer >= 0" % k
    return None


def _cadence(v):
    return None if isinstance(v, int) and not isinstance(v, bool) and v in CADENCES else "7 or 14"


def _direction(v):
    return None if isinstance(v, int) and not isinstance(v, bool) and v in (1, -1) else "1 or -1"


# ---- the Time-lost ledger's line (skills/reflect/scripts/ledger.py's model, reflect.py `ledger`; p29-11, ADR 0051) ------
# The schema's one copy of its classes and causes: ledger.py imports them. ADR 0051's six classes, in their ranking's
# tie order, then p69-2's held-by-design (ADR 0051's 2026-12-17 amendment: the Mac-wide holds that are by design, kept
# apart from stalls, never the top and never a Watch; p69-4's quiet, a Stage quiet's pause, drain and wait, among
# them); each class's causes keyed by the record's own value where one
# fits (a stop's cause, a hold, an idle-slots reason); the unranked causes are `other`'s. A line written before p69-2
# carries the six alone (TIME_LOST_CLASSES_P29), and its stalls causes hold-trickle and hold-away-cap: both still read.

TIME_LOST_CLASSES = ("stalls", "quota-bound", "load", "lane-bound", "rework", "plan-rejected", "held-by-design")
TIME_LOST_CLASSES_P29 = TIME_LOST_CLASSES[:6]
# The take-out kind's causes (p39-14, ADR 0070 d5): the Overtime spent, the same feedback again, no Overtime at all
# (`auto_retries: 0` or `overtime_runs: 0`), and a member of its dependent closure. The three fields only the task's own
# line carries.
TAKE_OUT_CAUSES = ("spent", "same-feedback", "no-overtime", "dependant")
TAKE_OUT_OWN_FIELDS = ("stage", "overtimeUsed", "overtimeBudget")
TAKE_OUT_WHY_MAX = 200
TIME_LOST_CAUSES = {
    "stalls": ("dead-lead", "mac-restart", "mac-sleep", "watchdog", "halt", "gate", "question", "hand-back", "cool-down",
               "hold-git-env", "hold-merge", "hold-race", "hold-trickle", "hold-away-cap", "lead-absent",
               "never-finished", "unexplained", "take-out", "login-refused", "auto-close"),
    "quota-bound": ("usage-limit", "cool-down", "hold-quota"),
    "load": ("hold-heat", "slot-wait", "heat", "timeout"),
    "lane-bound": ("lane",),
    "rework": ("integration", "race"),
    "plan-rejected": ("plan-rejected",),
    "held-by-design": ("hold-away-cap", "hold-trickle", "hold-merge", "quiet"),
}
TIME_LOST_OTHER = ("pause", "pause-drain", "dependency", "solo", "queue-tail", "hold-last-start", "hold-pr", "revise",
                   "hold-surface", "catch-up", "catch-up-drain", "hand-over", "hand-over-drain", "completion-verify",
                   "release")
TIME_LOST_SOURCES = ("record", "audit", "baseline")
AUDIT_SOURCES = ("transcripts", "suite-logs", "pause-logs", "mac-history")
MAX_TL_ROLLOUTS = 8        # contributors kept per class on a time-lost line
# An audit line at its caps (16 entries and 8 gaps, every what, evidence and why at full length in plain ASCII, 64-character
# rollout slugs, a 63-character host) is 14,150 bytes, under MAX_LINE; 24 and 10 were 19,674. Text JSON escapes (a quote,
# a backslash, a non-ASCII character as \uXXXX) can still overflow it: ledger.py's audit_line() measures the line
# (line_bytes) and refuses it in its own words. tests/reflect-ledger-audit.test.mjs pins the maximal line through check().
MAX_AUDIT_ENTRIES = 16
MAX_AUDIT_GAPS = 8
MAX_TL_LIST = 16           # a baseline's ranges and cites
TL_WHAT = 160              # an audit entry's or gap's `what`, a source's `why`, a cite's `what`
TL_EVIDENCE = 200          # an audit entry's or gap's `evidence`
TL_ID_RE = re.compile(r"tl-[A-Za-z0-9._-]+\Z")
MONTH_RE = re.compile(r"\d{4}-(0[1-9]|1[0-2])\Z")


def _tl_id(v):
    return None if isinstance(v, str) and TL_ID_RE.match(v) else "a tl- id (a Time-lost ledger line's)"


def _month(v):
    return None if isinstance(v, str) and MONTH_RE.match(v) else "a YYYY-MM month"


def _hours_num(v):
    return _number(v) and v >= 0


def _six(v):
    """Exactly the classes (a line from before p69-2: the six of TIME_LOST_CLASSES_P29), each a finite number >= 0
    (hours, recorded)."""
    if not isinstance(v, dict) or set(v) not in (set(TIME_LOST_CLASSES), set(TIME_LOST_CLASSES_P29)) or \
            not all(_hours_num(v[k]) for k in v):
        return "an object with exactly the keys %s, each a finite number >= 0" % ", ".join(TIME_LOST_CLASSES)
    return None


def _class_or_null(v):
    return None if v is None or v in TIME_LOST_CLASSES else "one of %s, or null" % ", ".join(TIME_LOST_CLASSES)


def _rank(v):
    ok = isinstance(v, list) and len(v) == len(set(v)) and set(v) in (set(TIME_LOST_CLASSES), set(TIME_LOST_CLASSES_P29))
    return None if ok else "a list of the classes, each once"


def _by_cause(v):
    if not isinstance(v, dict) or not set(v) <= set(TIME_LOST_CLASSES):
        return "an object keyed by the classes"
    for cls, causes in v.items():
        if not isinstance(causes, dict):
            return "an object of {cause: hours} per class"
        for cause, h in causes.items():
            if cause not in TIME_LOST_CAUSES[cls]:
                return "an object whose %s causes are among %s (not %r)" % (cls, ", ".join(TIME_LOST_CAUSES[cls]), cause)
            if not _hours_num(h):
                return "an object of hours, each a finite number >= 0"
    return None


def _tl_rollouts(v):
    if not isinstance(v, dict) or not set(v) <= set(TIME_LOST_CLASSES):
        return "an object keyed by the classes"
    for rows in v.values():
        if not isinstance(rows, list) or len(rows) > MAX_TL_ROLLOUTS:
            return "an object of at most %d [slug, hours] per class" % MAX_TL_ROLLOUTS
        for r in rows:
            if not isinstance(r, list) or len(r) != 2 or _slug(r[0]) or not _hours_num(r[1]):
                return "an object of [slug, hours] pairs (a slug, a finite number >= 0)"
    return None


def _other(v):
    ok = isinstance(v, dict) and set(v) <= set(TIME_LOST_OTHER) and all(_hours_num(h) for h in v.values())
    return None if ok else "an object of {cause: hours}, each cause among %s" % ", ".join(TIME_LOST_OTHER)


def _events(v):
    ok = isinstance(v, dict) and all(isinstance(k, str) and k and not _int(0)(n) for k, n in v.items())
    return None if ok else "an object of {name: an integer >= 0}"


def _text(n):
    def check(v):
        return None if isinstance(v, str) and v.strip() and len(v) <= n else "a non-empty string of at most %d characters" % n
    return check


def _audit(v):
    """An audit line's {sources, entries, gaps} (the catalogue's time-lost entry)."""
    if not isinstance(v, dict) or set(v) != {"sources", "entries", "gaps"}:
        return "an object of exactly sources, entries and gaps"
    src = v["sources"]
    if not isinstance(src, list) or not 1 <= len(src) <= 8:
        return "an object whose sources is a list of 1 to 8"
    for s in src:
        if not isinstance(s, dict) or not {"source", "read"} <= set(s) or set(s) - {"source", "read", "why"}:
            return "an object whose sources are {source, read, why?}"
        if s["source"] not in AUDIT_SOURCES or _bool(s["read"]) or ("why" in s and _text(TL_WHAT)(s["why"])):
            return "an object whose sources name one of %s, read a bool, why a short string" % ", ".join(AUDIT_SOURCES)
    if len({s["source"] for s in src}) != len(src):
        return "an object whose sources are distinct"
    ent = v["entries"]
    if not isinstance(ent, list) or len(ent) > MAX_AUDIT_ENTRIES:
        return "an object whose entries is a list of at most %d" % MAX_AUDIT_ENTRIES
    keys = {"class", "cause", "rollout", "from", "to", "hours", "what", "evidence"}
    for e in ent:
        if not isinstance(e, dict) or set(e) != keys:
            return "an object whose entries are {%s}" % ", ".join(sorted(keys))
        if e["class"] not in TIME_LOST_CLASSES or e["cause"] not in TIME_LOST_CAUSES[e["class"]]:
            return "an object whose entries name a class and one of its causes"
        if _slug(e["rollout"]) or not _utcz(e["from"]) or not _utcz(e["to"]) or not _hours_num(e["hours"]):
            return "an object whose entries carry a rollout slug, UTC Z from and to, and hours"
        if _text(TL_WHAT)(e["what"]) or _text(TL_EVIDENCE)(e["evidence"]):
            return "an object whose entries' what is at most %d characters and evidence at most %d" % (TL_WHAT, TL_EVIDENCE)
    gaps = v["gaps"]
    if not isinstance(gaps, list) or len(gaps) > MAX_AUDIT_GAPS:
        return "an object whose gaps is a list of at most %d" % MAX_AUDIT_GAPS
    for g in gaps:
        if not isinstance(g, dict) or set(g) != {"what", "evidence"} or _text(TL_WHAT)(g["what"]) or \
                _text(TL_EVIDENCE)(g["evidence"]):
            return "an object whose gaps are {what, evidence} (at most %d and %d characters)" % (TL_WHAT, TL_EVIDENCE)
    return None


def _objects(v):
    ok = isinstance(v, list) and len(v) <= MAX_TL_LIST and all(isinstance(x, dict) and x for x in v)
    return None if ok else "a list of at most %d non-empty objects" % MAX_TL_LIST


# ---- the attention ledger's line (skills/reflect/scripts/attention.py, reflect.py `attention`; p30-7, ADR 0056) ---------
# The Owners a reading labels each question with (skills/_shared/asking.md § 1; unknown is the reading's remainder), and
# the two circling rules (W1 a work item, W2 a rollout; the line's circling.dispatch is no rule and opens no Watch).
# attention.py imports them.

ATTENTION_OWNERS = ("yours", "priorities", "technical", "gate", "unknown")
CIRCLING_RULES = ("W1", "W2")
ATT_QUESTION_COUNTS = ("asked", "calls", "answered", "dismissed", "dropped", "open", "failed", "unparsed", "notes",
                       "ownWords", "unlabelled")
ATT_TRAIL_COUNTS = ("count", "rounds", "codeRounds", "findings", "regression", "engineStops")
ATT_BY_REPO = 12           # repos named in questions.byRepo, `other` beside them
ATT_LONGEST = 5            # questions.longest and trails.longest
ATT_WAITS = 16
ATT_CIRCLING = 32          # each of circling.W1 and circling.W2
ATT_DISPATCH = 16          # circling.dispatch (p56-4): with W1's and W2's 32, a full line stays under MAX_LINE
ATT_HEADER = 60            # a longest question's header
ATT_LABEL = 120            # a trail's label


def _count0(v):
    return isinstance(v, int) and not isinstance(v, bool) and v >= 0


def _att_questions(v):
    keys = set(ATT_QUESTION_COUNTS) | {"recommended", "hoursHeld", "longest", "byRepo", "byOwner", "hoursByOwner"}
    if not isinstance(v, dict) or set(v) != keys:
        return "an object of exactly %s" % ", ".join(sorted(keys))
    for k in ATT_QUESTION_COUNTS:
        if not _count0(v[k]):
            return "an object with %s an integer >= 0" % k
    rec = v["recommended"]
    if not isinstance(rec, dict) or set(rec) != {"offered", "picked"} or not all(_count0(rec[k]) for k in rec) or \
            rec["picked"] > rec["offered"]:
        return "an object with recommended {offered, picked}, integers >= 0, picked <= offered"
    if not _hours_num(v["hoursHeld"]):
        return "an object with hoursHeld a finite number >= 0"
    lo = v["longest"]
    if not isinstance(lo, list) or len(lo) > ATT_LONGEST:
        return "an object with longest a list of at most %d calls" % ATT_LONGEST
    for x in lo:
        if not isinstance(x, dict) or set(x) != {"call", "session", "repo", "header", "hours", "outcome"} or \
                _str(x["call"]) or not isinstance(x["session"], str) or not isinstance(x["repo"], str) or \
                not isinstance(x["header"], str) or len(x["header"]) > ATT_HEADER or not _hours_num(x["hours"]) or \
                not isinstance(x["outcome"], str):
            return "an object whose longest are {call, session, repo, header (at most %d characters), hours, outcome}" \
                % ATT_HEADER
    br = v["byRepo"]
    if not isinstance(br, dict) or len([k for k in br if k != "other"]) > ATT_BY_REPO or \
            not all(isinstance(k, str) and k and _count0(n) for k, n in br.items()):
        return "an object with byRepo {repo: an integer >= 0}, at most %d repos and other" % ATT_BY_REPO
    for k in ("byOwner", "hoursByOwner"):
        o = v[k]
        if not isinstance(o, dict) or set(o) != set(ATTENTION_OWNERS):
            return "an object with %s keyed by exactly %s" % (k, ", ".join(ATTENTION_OWNERS))
        if not all((_count0(n) if k == "byOwner" else _hours_num(n)) for n in o.values()):
            return "an object with %s values %s" % (k, "integers >= 0" if k == "byOwner" else "finite numbers >= 0")
    return None


def _att_trails(v):
    keys = set(ATT_TRAIL_COUNTS) | {"docsOnly", "longest"}
    if not isinstance(v, dict) or set(v) != keys:
        return "an object of exactly %s" % ", ".join(sorted(keys))
    for k in ATT_TRAIL_COUNTS:
        if not _count0(v[k]):
            return "an object with %s an integer >= 0" % k
    d = v["docsOnly"]
    if not isinstance(d, dict) or set(d) != {"trails", "rounds"} or not all(_count0(d[k]) for k in d):
        return "an object with docsOnly {trails, rounds}, integers >= 0"
    lo = v["longest"]
    if not isinstance(lo, list) or len(lo) > ATT_LONGEST:
        return "an object with longest a list of at most %d trails" % ATT_LONGEST
    for x in lo:
        if not isinstance(x, dict) or set(x) != {"label", "rounds", "docsOnly"} or not isinstance(x["label"], str) or \
                not x["label"] or len(x["label"]) > ATT_LABEL or not _count0(x["rounds"]) or _bool_or_null(x["docsOnly"]):
            return "an object whose longest are {label (at most %d characters), rounds, docsOnly}" % ATT_LABEL
    return None


def _att_waits(v):
    if not isinstance(v, list) or len(v) > ATT_WAITS:
        return "a list of at most %d waits" % ATT_WAITS
    keys = {"rollout", "ask", "scheduled", "started", "hours", "scheduleHours", "open"}
    for w in v:
        if not isinstance(w, dict) or set(w) != keys or _slug(w["rollout"]) or not _utcz(w["ask"]) or \
                not all(w[k] is None or _utcz(w[k]) for k in ("scheduled", "started")) or not _hours_num(w["hours"]) or \
                not (w["scheduleHours"] is None or _hours_num(w["scheduleHours"])) or _bool(w["open"]):
            return "a list of {rollout (a slug), ask (a UTC Z stamp), scheduled and started (a stamp or null), hours, " \
                "scheduleHours (finite numbers >= 0, the second or null), open (a bool)}"
    return None


def _att_circling(v):
    keys = CIRCLING_RULES + ("dispatch",)
    if not isinstance(v, dict) or not set(v) <= set(keys):
        return "an object keyed by %s only" % ", ".join(keys)
    for rule, items in v.items():
        cap = ATT_DISPATCH if rule == "dispatch" else ATT_CIRCLING
        if not isinstance(items, list) or len(items) > cap:
            return "an object of at most %d items per rule and %d of dispatch" % (ATT_CIRCLING, ATT_DISPATCH)
        for x in items:
            if not isinstance(x, dict) or not {"slug", "sessions", "questions"} <= set(x) or \
                    set(x) - {"slug", "sessions", "questions", "hours"}:
                return "an object whose items are {slug, sessions, questions, hours?}"
            if _slug(x["slug"]) or not _count0(x["sessions"]) or not _count0(x["questions"]) or \
                    ("hours" in x and not _hours_num(x["hours"])):
                return "an object whose items carry a slug ([a-z0-9][a-z0-9._-]*, not reserved), sessions and questions " \
                    "(integers >= 0) and hours (a finite number >= 0)"
    return None


def _check_attention(f):
    """attention's cross-field rules: since <= until, and no more questions unlabelled than asked."""
    if _z_time(f["since"]) > _z_time(f["until"]):
        raise Refused("attention: since %s is after until %s" % (f["since"], f["until"]))
    q = f["questions"]
    if q["unlabelled"] > q["asked"]:
        raise Refused("attention: unlabelled (%d) exceeds asked (%d)" % (q["unlabelled"], q["asked"]))
    if sum(q["byOwner"].values()) != q["asked"]:
        raise Refused("attention: byOwner sums to %d, not asked (%d)" % (sum(q["byOwner"].values()), q["asked"]))


def _check_time_lost(f):
    """time-lost's cross-field rules (the catalogue's entry): what each source carries, and since <= until."""
    src = f["source"]
    if _z_time(f["since"]) > _z_time(f["until"]):
        raise Refused("time-lost: since %s is after until %s" % (f["since"], f["until"]))
    need = {"record": ("reflection", "hours"), "audit": ("reflection", "month", "hours", "audit"),
            "baseline": ("month",)}[src]
    missing = [k for k in need if k not in f]
    if missing:
        raise Refused("time-lost: %s %s line needs %s" % ("an" if src == "audit" else "a", src, ", ".join(missing)))
    only = {"recorded": "audit", "rank": "audit", "audit": "audit", "model": "audit", "effort": "audit",
            "top": "record", "streak": "record", "ranges": "baseline", "cites": "baseline"}
    wrong = sorted(k for k, s in only.items() if k in f and s != src)
    if wrong:
        raise Refused("time-lost: %s %s not on %s %s line" % (", ".join(wrong), "is" if len(wrong) == 1 else "are",
                                                             "an" if src == "audit" else "a", src))
    if src == "baseline" and "hours" in f:
        raise Refused("time-lost: hours is a record or an audit line's (a baseline carries ranges and cites)")


# ---- the Grade log's kind (skills/_shared/scripts/estate-dispatch.py log; p25-4, ADR 0041) -------------------------
# estate-rank.py's GRADES, SHAPES, SIZE_MINUTES keys, GATE_KINDS and RAISE_WHYS, copied (this module stays at python 3.8
# and loads no sibling); tests/contracts/readiness-grade.test.mjs c9 pins the two copies together.

GRADE_NAMES = ("Ready", "One call", "Grill", "Orient", "Drop")
GRADE_SHAPES = ("parallel", "serial", "session")
GRADE_SIZES = ("S", "M", "L")
GRADE_GATES = ("spend", "credential", "irreversible")
RAISE_WHYS = ("rewrite", "decisions", "confidence", "doubt", "probe first", "pick", "filed")   # estate-rank.py's RAISE_WHYS
GRADE_PASS_RE = re.compile(r"g-[A-Za-z0-9._-]+\Z")
GRADE_DIGEST_RE = re.compile(r"[0-9a-f]{12}\Z")


def _distinct_of(values, empty):
    def check(v):
        ok = isinstance(v, list) and (empty or v) and all(isinstance(x, str) and x in values for x in v) \
            and len(set(v)) == len(v)
        return None if ok else "a list of distinct %s from %s" % ("values" if empty else "values, at least one",
                                                                   ", ".join(values))
    return check


def _match(regex, what):
    def check(v):
        return None if isinstance(v, str) and regex.match(v) else what
    return check


def _slug(v):
    ok = isinstance(v, str) and SLUG_RE.fullmatch(v) and v not in RESERVED
    return None if ok else "a slug ([a-z0-9][a-z0-9._-]*), not reserved"


# ---- the Inert-path kinds (skills/execute/scripts/lead-integrate.py prepare; p29-3, ADR 0045) ----------------------

READER_KINDS = ("name", "walk", "link", "tool", "symlink", "unprovable", "submodule")
READER_ORIGINS = ("repo", "cwd", "path", "input", "open", "depth")
READER_KEYS = ("glob", "path", "kind")
READER_OPTIONAL = ("line", "text", "origin")
MAX_READERS = 20
MAX_PATHS = 200
MAX_GLOBS = 64
READER_TEXT = 120
ERROR_MAX = 200


def _readers(v):
    if not isinstance(v, list) or len(v) > MAX_READERS:
        return "a list of at most %d readers" % MAX_READERS
    for r in v:
        if not isinstance(r, dict) or not set(READER_KEYS) <= set(r) or set(r) - set(READER_KEYS + READER_OPTIONAL):
            return "a list of objects with glob, path and kind (and line?, text?, origin? only)"
        if _str(r["glob"]) or _str(r["path"]):
            return "a list whose glob and path are non-empty strings"
        if r["kind"] not in READER_KINDS:
            return "a list whose kind is one of %s" % ", ".join(READER_KINDS)
        if "line" in r and _int(0)(r["line"]):
            return "a list whose line is an integer >= 0"
        if "text" in r and (not isinstance(r["text"], str) or len(r["text"]) > READER_TEXT):
            return "a list whose text is a string of at most %d characters" % READER_TEXT
        if "origin" in r and r["origin"] not in READER_ORIGINS:
            return "a list whose origin is one of %s" % ", ".join(READER_ORIGINS)
    return None


def _capped(n):
    def check(v):
        ok = isinstance(v, list) and len(v) <= n and all(isinstance(x, str) and x for x in v)
        return None if ok else "a list of at most %d non-empty strings" % n
    return check


def _error(v):
    return None if isinstance(v, str) and v.strip() and len(v) <= ERROR_MAX else \
        "a non-empty string of at most %d characters" % ERROR_MAX


INERT_FIELDS = {"repo": _str, "paths": _capped(MAX_PATHS), "pathsTotal": _int(0)}
INERT_OPTIONAL = {"base": _str, "main": _str, "head": _str, "globs": _capped(MAX_GLOBS)}

# ---- the time-lost ledger's kinds (p29-10, ADR 0051) ------------------------------------------------------------
# stopped and lead-entry (reconcile-rollout.py record-entry and next, step-boundary.py begin, the Stop-hook driver),
# suite-started and suite-ended (verify-slot.py run, lead-integrate.py verify), base-moved (lead-integrate.py base-moved).

STOP_CAUSES = ("usage-limit", "dead-lead", "mac-restart", "mac-sleep", "halt", "watchdog", "login-refused")
# p69-4 (gap 6): a handed-over rollout's grace for its fresh lead, from its hand-over pause's start (a listed one; a
# manual one has none): past it, with no other session's lead-entry, the ledger prices the pause stalls/lead-absent.
# reconcile-rollout.py's HAND_OVER_UNOPENED_MINUTES, after which `moving` and the Stops pass call it his, is the same
# number (tests/reflect-ledger.test.mjs pins the two equal).
HAND_OVER_GRACE_MINUTES = 45
ENTRY_BYS = ("lachy", "stage", "watchdog", "heartbeat", "repair", "catch-up")
ENTRY_STOPS = ("usage-limit", "dead-lead", "mac-restart", "halt", "watchdog", "pause", "catch-up", "hand-over",
               "login-refused", "quiet")
CALL_KINDS = ("task", "revise", "integrate", "resume")      # run-bound's `call`
# p57-4: lead-wait (hooks/rollout-stop-driver.py), the lead's own wait at a `waiting` turn end with nothing running: the
# catalogue entry holds its reading rule. These three are its one copy, read by the hook and by ledger.py alike.
# The lines that end an open own wait: a later lead-wait of another reason or none (the closing form), or one of these.
LEAD_WAIT_ENDS = ("slot-taken", "lane-taken", "lane-freed", "merged", "run-bound", "hold-started", "hold-ended",
                  "stopped", "paused", "resumed", "answer-recorded", "gate-signed", "handed-back", "race-decided")
# The engine's own `waiting` reasons, by prefix (execute SKILL § 6's `waiting` bullet, the sentence after it, and step
# 1.6's `lane held:` forms; tests/reflect-ledger.test.mjs pins both directions): a reason none of them opens is the
# lead's own wait. A retry cool-down's is WAIT_COOL_RE's `<word> cool-down:` (quota or infra). The release step's two
# (ADR 0089) are written whole, never as `release`: a lead's own `release needs your yes` is its own wait.
WAIT_REASONS = ("gated:", "review required:", "room stop", "held until", "approved queue waits:", "trickle:",
                "away cap:", "last start:", "heat:", "quota:", "surface wait:", "origin lane:", "catch-up wait:",
                "completion verify", "lead hand-over:", "lane held:", "release in flight", "release: stopped")
WAIT_COOL_RE = re.compile(r"\w+ cool-down:")


def engine_wait(reason):
    """Whether a `waiting` line's reason is the engine's own wait (WAIT_REASONS by prefix, or WAIT_COOL_RE), never the
    lead's own: leading space ignored, an empty or non-string reason no engine wait."""
    if not isinstance(reason, str):
        return False
    text = reason.strip()
    return bool(text) and (text.startswith(WAIT_REASONS) or WAIT_COOL_RE.match(text) is not None)


# p69-4: a lead-wait reason's class, first match, case-insensitive; a reason none matches is a question. The lead's own
# wait is a question (his answer ends it: a mixed reason that names him is one), a Stage quiet's (a restart or Lunch:
# the Stage ends it) or the engine's own in the lead's words (a hand-over, a catch-up, a drain, a release, a room stop,
# a limit or a Login), which is never an own wait. The one copy, read by the hook and by ledger.py alike.
LEAD_WAIT_CLASSES = (
    ("question", re.compile(r"\bneeds? you\b|\byou(r)?\b|\bLachy\b"
                            r"|\bhis (go-ahead|yes|answer|call|pick|judge?ment|sign-off|review|check)\b", re.I)),
    ("quiet", re.compile(r"\b(restart|quiet|lunch)\b", re.I)),
    ("engine", re.compile(r"\b(hand-over|catch-up|drain(ed|ing)?|release|room stop|limit|login)\b", re.I)),
)
LEAD_WAIT_OWN = ("question", "quiet")   # the classes a lead-wait line's `class` carries: an own wait's


def lead_wait_class(reason):
    """A `waiting` line's reason's class (p69-4, LEAD_WAIT_CLASSES): question, quiet or engine, first match, else
    question; None for an empty or non-string reason or an engine_wait one (the engine's own wait by its prefix)."""
    if not isinstance(reason, str) or not reason.strip() or engine_wait(reason):
        return None
    text = reason.strip()
    return next((cls for cls, rx in LEAD_WAIT_CLASSES if rx.search(text)), "question")
# role-call's `role` (p46-2): the engine's dispatch roles, from each label's prefix; first-reviewer (p52-2, ADR 0081 d2)
# is a doubled master review's first reviewer, which sits outside the draw.
ROLE_CALL_ROLES = ("planner", "plan-judge", "builder", "investigator", "first-reviewer", "master-review", "integrator",
                   "integration-judge")
# The roles a role-call line may carry an `arm` on: the drawn roles the engine dispatches (task.workflow.js ARM_ROLES).
ARM_ROLES = ("master-review", "builder", "investigator")
ROLE_CALL_MODELS_MAX = 8

# ---- the arms reading's line (skills/reflect/scripts/arms.py, reflect.py `close`; p46-4, ADR 0079 d9) -------------------
# The roles an `arms` line may hold: the drawn roles (ladder.py's SHARE_ROLES; a test pins the two equal). A line from
# before p134-1 may hold `lead`: emit refuses it since p77-1, and readers take stored lines as they stand. A role's
# verdict, its signal (a Fable ceiling's move: a win, a loss or a trade named by Fable's better headline), the
# decision-task item every listed ceiling is, and the counts each arm carries on the line.
ARMS_ROLES = ARM_ROLES
ARMS_VERDICTS = ("thin", "win", "loss", "trade", "even")
ARMS_SIGNALS = ("win", "loss", "trade-handsOff", "trade-quality")
ARMS_ITEMS = ("ceiling",)
ARMS_COUNT_KEYS = ("landed", "handsOff", "handsOffUnknown", "firstApprove", "firstChanges", "reviewRounds", "reviewedTasks",
                   "escapes", "climbs", "calls", "tokens", "tokenTasks", "tokensLeftOut")
ARMS_EXCLUDED = ("fellBack", "fableRung", "unreachable", "none")
# The excluded set an arms line written before p52-2 carries (no `unreachable`): read back as valid.
ARMS_EXCLUDED_P46 = ("fellBack", "fableRung", "none")
ARMS_FABLE_KINDS = ("fableRung", "plans") + ARM_ROLES + ("other",)
ARMS_HELD = 300
ARMS_PLAN_SIDES = {"before": ("tasks", "rejected", "leftOut", "onFable"), "after": ("tasks", "rejected", "fellBack", "onOpus")}
ARMS_KID_RE = re.compile(r"[0-9a-f]{8}\Z")
# fresh-review's arms (p46-9, workspaces ADR 0014 d3): the review-arms line's per-arm counts, its excluded rounds and its
# signals (a trade named by Fable's better headline: rounds to a clean review, or the regression share).
REVIEW_ARMS_COUNT_KEYS = ("rounds", "graded", "clean", "classified", "findings", "regression", "blocking")
REVIEW_ARMS_EXCLUDED = ("fallback", "none")
REVIEW_ARMS_SIGNALS = ("win", "loss", "trade-rounds", "trade-regression")
REVIEW_ARMS_ROLE = "fresh-review"   # the role arms_key reads for fresh-review's id


def _exact_counts(v, keys):
    return isinstance(v, dict) and set(v) == set(keys) and all(_count0(v[k]) for k in keys)


# ---- the paced share's line (reconcile-rollout.py's draws; p46-3, ADR 0079 decision 6) --------------------------------
# fable-share's ceiling and share: {role: a number from 0 to 1}, its roles the drawn ones (ladder.py's SHARE_ROLES,
# which equal ARMS_ROLES; the lead's is refused since p77-1, and a stored line that holds it still reads); fable and
# general are a store window's utilization, 0 to 100.
SHARE_ROLES = ARMS_ROLES


def _fraction(v):
    return None if _number(v) and 0 <= v <= 1 else "a number from 0 to 1"


def _utilization(v):
    return None if _number(v) and 0 <= v <= 100 else "a number from 0 to 100"


def _role_fractions(v):
    ok = isinstance(v, dict) and all(k in SHARE_ROLES and _fraction(x) is None for k, x in v.items())
    return None if ok else "an object of {role: a number from 0 to 1}, its roles among %s" % ", ".join(SHARE_ROLES)


def _percent(v):
    return isinstance(v, int) and not isinstance(v, bool) and 0 <= v <= 100


# ---- the Fable ceiling's own line (skills/reflect/scripts/tune.py; p46-10, ADR 0079 d6 and d9) -------------------------
# A `ceiling` line's applied entries: at most one per drawn role, each a move in percent.
CEILING_APPLIED_KEYS = ("role", "from", "to", "rule", "evidence")
CEILING_APPLIED_OPTIONAL = ("kid", "agreed")
CEILING_AGREE = 3   # the arms Agreement rule's landing count (ADR 0037 d5)
CEILING_STEP = 10   # a Fable ceiling's one move in points: arms.py's STEP and tune.py's ceiling verbs read it here


def _ceiling_applied(v):
    """ceiling's applied: 0 to len(SHARE_ROLES) {role, from, to, rule, evidence, kid?, agreed?}, no role twice."""
    if not isinstance(v, list) or len(v) > len(SHARE_ROLES):
        return "a list of at most %d entries" % len(SHARE_ROLES)
    roles = []
    for e in v:
        if not isinstance(e, dict) or not set(CEILING_APPLIED_KEYS) <= set(e) <= set(CEILING_APPLIED_KEYS +
                                                                                    CEILING_APPLIED_OPTIONAL):
            return "a list of objects with exactly the keys %s (and kid?, agreed? only)" % ", ".join(CEILING_APPLIED_KEYS)
        if e["role"] not in SHARE_ROLES:
            return "a list whose role is one of %s" % ", ".join(SHARE_ROLES)
        if not _percent(e["from"]) or not _percent(e["to"]) or e["from"] == e["to"]:
            return "a list whose from and to are integers from 0 to 100 that differ"
        rule = e["rule"]
        signal = rule[len("revert:"):] if isinstance(rule, str) and rule.startswith("revert:") else rule
        if signal not in ARMS_SIGNALS or len(rule) > 64:
            return "a list whose rule is one of %s, or revert:<it>" % ", ".join(ARMS_SIGNALS)
        if _text(300)(e["evidence"]):
            return "a list whose evidence is a non-empty string of at most 300 characters"
        if "kid" in e and not (isinstance(e["kid"], str) and ARMS_KID_RE.match(e["kid"])):
            return "a list whose kid is 8 lowercase hex"
        if "agreed" in e and _int(CEILING_AGREE)(e["agreed"]):
            return "a list whose agreed is an integer >= %d" % CEILING_AGREE
        roles.append(e["role"])
    if len(set(roles)) != len(roles):
        return "a list naming each role at most once"
    return None


def _check_ceiling(f):
    """ceiling's cross-field rules (its catalogue entry): auto <=> reflection; reverts => auto, one entry and a revert:
    rule; decisionTask only on a line that is not auto; agreed on every entry of a non-void, non-revert auto landing
    and on no other line; applied [] only beside voids."""
    auto = f.get("auto") is True
    if auto != ("reflection" in f):
        raise Refused("ceiling: auto and reflection go together (the weekly reading's landing carries both)")
    if "reverts" in f and (not auto or len(f["applied"]) != 1 or not f["applied"][0]["rule"].startswith("revert:")):
        raise Refused("ceiling: reverts needs auto, exactly one applied entry and a revert:<signal> rule")
    if auto and "decisionTask" in f:
        raise Refused("ceiling: decisionTask is only on Lachy's yes, never on an auto line")
    if not f["applied"] and "voids" not in f:
        raise Refused("ceiling: applied is [] only on a void line")
    has_agreed = [e for e in f["applied"] if "agreed" in e]
    landing = auto and "reverts" not in f and "voids" not in f
    if has_agreed and not landing:
        raise Refused("ceiling: agreed is only on an auto landing's entries (never a yes, a revert or a void)")
    if landing and len(has_agreed) != len(f["applied"]):
        raise Refused("ceiling: every entry of an auto landing carries agreed")


def _arms_roles(v):
    """arms' roles: {role: {verdict, from, opus, fable, excluded; to?, signal?, kid?, agreement?, held?, item?, ready?}}."""
    if not isinstance(v, dict) or not v or not set(v) <= set(ARMS_ROLES):
        return "a non-empty object keyed by %s only" % ", ".join(ARMS_ROLES)
    need = {"verdict", "from", "opus", "fable", "excluded"}
    allowed = need | {"to", "signal", "kid", "agreement", "held", "item", "ready"}
    for role, r in v.items():
        if not isinstance(r, dict) or not need <= set(r) or set(r) - allowed:
            return "an object whose %s holds verdict, from, opus, fable and excluded (and to?, signal?, kid?, agreement?, " \
                "held?, item?, ready? only)" % role
        if r["verdict"] not in ARMS_VERDICTS:
            return "an object whose %s verdict is one of %s" % (role, ", ".join(ARMS_VERDICTS))
        if not (r["from"] is None or _percent(r["from"])) or ("to" in r and not _percent(r["to"])):
            return "an object whose %s from (or null) and to are integers from 0 to 100" % role
        if "signal" in r and r["signal"] not in ARMS_SIGNALS:
            return "an object whose %s signal is one of %s" % (role, ", ".join(ARMS_SIGNALS))
        if "kid" in r and not (isinstance(r["kid"], str) and ARMS_KID_RE.match(r["kid"])):
            return "an object whose %s kid is 8 lowercase hex" % role
        if "agreement" in r and _int(1)(r["agreement"]):
            return "an object whose %s agreement is an integer >= 1" % role
        if "held" in r and _text(ARMS_HELD)(r["held"]):
            return "an object whose %s held is a non-empty string of at most %d characters" % (role, ARMS_HELD)
        if "item" in r and r["item"] not in ARMS_ITEMS:
            return "an object whose %s item is one of %s" % (role, ", ".join(ARMS_ITEMS))
        if "ready" in r and r["ready"] is not True:
            return "an object whose %s ready is true (omit it otherwise)" % role
        for arm in ("opus", "fable"):
            if not _exact_counts(r[arm], ARMS_COUNT_KEYS):
                return "an object whose %s %s holds exactly %s, integers >= 0" % (role, arm, ", ".join(ARMS_COUNT_KEYS))
        if not (_exact_counts(r["excluded"], ARMS_EXCLUDED) or _exact_counts(r["excluded"], ARMS_EXCLUDED_P46)):
            return "an object whose %s excluded holds exactly %s (or, before p52-2, %s), integers >= 0" % (
                role, ", ".join(ARMS_EXCLUDED), ", ".join(ARMS_EXCLUDED_P46))
    return None


def _arms_plans(v):
    """arms' plans: {split, week, toDate}, each part {before {...}, after {...}} of integer counts."""
    if not isinstance(v, dict) or set(v) != {"split", "week", "toDate"}:
        return "an object of exactly split, week and toDate"
    if v["split"] is not None and not _utcz(v["split"]):
        return "an object whose split is a UTC Z stamp or null"
    for part in ("week", "toDate"):
        p = v[part]
        if not isinstance(p, dict) or set(p) != set(ARMS_PLAN_SIDES) or \
                not all(_exact_counts(p[side], keys) for side, keys in ARMS_PLAN_SIDES.items()):
            return "an object whose %s is {before {%s}, after {%s}}, integers >= 0" % (
                part, ", ".join(ARMS_PLAN_SIDES["before"]), ", ".join(ARMS_PLAN_SIDES["after"]))
    return None


def _arms_fable_calls(v):
    keys = ARMS_FABLE_KINDS + ("firstReviewer",)
    ok = isinstance(v, dict) and set(v) <= set(keys) and all(n is None or _count0(n) for n in v.values())
    return None if ok else "an object of {kind: an integer >= 0, or null}, each kind among %s" % ", ".join(keys)


def _arms_fell_back(v):
    keys = ARMS_FABLE_KINDS + ("firstReviewer",)
    ok = isinstance(v, dict) and set(v) == {"calls", "byKind"} and _count0(v["calls"]) and isinstance(v["byKind"], dict) \
        and set(v["byKind"]) <= set(keys) and all(_count0(n) for n in v["byKind"].values())
    return None if ok else "an object of exactly calls (an integer >= 0) and byKind ({kind: an integer >= 0}, each " \
        "kind among %s)" % ", ".join(keys)


def _review_arms_counts(v):
    return None if _exact_counts(v, REVIEW_ARMS_COUNT_KEYS) else \
        "an object of exactly %s, integers >= 0" % ", ".join(REVIEW_ARMS_COUNT_KEYS)


def _review_arms_excluded(v):
    return None if _exact_counts(v, REVIEW_ARMS_EXCLUDED) else \
        "an object of exactly %s, integers >= 0" % ", ".join(REVIEW_ARMS_EXCLUDED)


def _arms_kid(v):
    return None if isinstance(v, str) and ARMS_KID_RE.match(v) else "8 lowercase hex"


def _check_review_arms(f):
    """review-arms' cross-field rules: since <= until, and a kid is arms_key("fresh-review", signal) of its signal."""
    if _z_time(f["since"]) > _z_time(f["until"]):
        raise Refused("review-arms: since %s is after until %s" % (f["since"], f["until"]))
    if "kid" in f and ("signal" not in f or f["kid"] != arms_key(REVIEW_ARMS_ROLE, f["signal"])):
        raise Refused("review-arms: kid %r is not arms_key(%r, signal) %r" % (
            f["kid"], REVIEW_ARMS_ROLE, arms_key(REVIEW_ARMS_ROLE, f["signal"]) if "signal" in f else "with no signal"))


def _check_arms(f):
    """arms' cross-field rules: since <= until, and a kid is arms_key(role, signal) of its role's signal."""
    if _z_time(f["since"]) > _z_time(f["until"]):
        raise Refused("arms: since %s is after until %s" % (f["since"], f["until"]))
    for role, r in f["roles"].items():
        if "kid" in r and ("signal" not in r or r["kid"] != arms_key(role, r["signal"])):
            raise Refused("arms: %s's kid %r is not arms_key(role, signal) %r" % (
                role, r["kid"], arms_key(role, r.get("signal")) if "signal" in r else "with no signal"))
SUITE_BYS = ("task", "integration", "race", "completion")
SUITE_RUNNERS = ("agent", "lead")
SUITE_OUTCOMES = ("green", "red", "timeout", "stopped", "unrun", "noslot", "heat")
SUITE_STEPS = ("env_bootstrap", "verifier")
MOVER_KINDS = ("rollout", "peer")
MOVER_SOURCES = ("record", "note")
MAX_CALLS = 64
MAX_FAILING = 50
FAILING_NAME = 200
SELECTION_REACHES = ("wide", "mac", "direct", "full", "only")   # suite-ended's selection (p64-8, ADR 0088 d5)
MAX_SELECTION_HUBS = 8
MAX_CHECK_RED_RUNS = 8   # check-red's runs (p64-8, ADR 0088 d6)
MAX_MASTER_PRS = 100          # master-run's prs (p54-7)
MAX_MASTER_FOLLOWUPS = 50     # master-run's followups (p54-7)
MAX_MOVERS = 20
MAX_NON_INERT = 20
REASON_MAX = 200
SUITE_ID_RE = re.compile(r"s-[0-9a-f]{16}\Z")
HEX12_RE = re.compile(r"[0-9a-f]{12}\Z")
# p71-4: Cleared for you's acts (the Stops pass, reconcile-rollout.py _stops_act). `began` opens an act (its `of` one of
# the rest); an `overturned` line names the act it undoes in `undoes`, never `began`, `left` or `overturned`. p72-1's
# routes add `handed-back`, `taken-back` (route sign-in) and `checked` (route felt), and p72-9 `tasked` (route felt).
# p72-10 adds `scheduled`: S6's schedule run placed an owed row's tasks, or the task a wait names (`placed`).
CLEARED_ACTS = ("began", "rerouted", "waits", "set-aside", "signed", "answered", "parked", "handed-back", "taken-back",
                "checked", "tasked", "scheduled", "his", "left", "overturned")
CLEARED_OPENS = CLEARED_ACTS[1:]
CLEARED_UNDOES = tuple(a for a in CLEARED_OPENS if a not in ("left", "overturned"))
CLEARED_SOURCE_MAX = 80      # a source, a kind, a held reading, a model id
CLEARED_SLUG_MAX = 200       # a slug, a project, a stamp
CLEARED_TEXT_MAX = 2000      # a reason, a stop's text, a ruling, a proposal
CLEARED_UNDO_MAX = 4000      # an undo: two absolute paths and a tasks dir
# p72-2 (ADR 0090 § p72-2): a settled publish's signature names each change it settled and the way back
CLEARED_SETTLED_MAX = 8      # the changes one signed publish names (a gate naming more is never signed for him)
CLEARED_CHANGE_MAX = 80      # a settled change, named by its first characters
CLEARED_OLD_MAX = 1000       # a settled publish's old values, joined
CLEARED_DATE_RE = re.compile(r"\d{4}-\d{2}-\d{2}\Z")
CLEARED_SETTLED_KEYS = ("change", "task", "section", "date")


def _cleared_settled(v):
    """A signed publish's `settled` (p72-2): 1 to CLEARED_SETTLED_MAX objects, each exactly change (at most
    CLEARED_CHANGE_MAX characters), task (a slug), section (where his record sits) and date (YYYY-MM-DD)."""
    ok = isinstance(v, list) and 1 <= len(v) <= CLEARED_SETTLED_MAX and all(
        isinstance(x, dict) and sorted(x) == sorted(CLEARED_SETTLED_KEYS)
        and _short(CLEARED_CHANGE_MAX)(x["change"]) is None and _short(CLEARED_SLUG_MAX)(x["task"]) is None
        and _short(CLEARED_SOURCE_MAX)(x["section"]) is None
        and isinstance(x["date"], str) and CLEARED_DATE_RE.match(x["date"]) for x in v)
    return None if ok else ("a list of 1 to %d objects, each exactly change (at most %d characters), task, section and "
                            "date (YYYY-MM-DD)" % (CLEARED_SETTLED_MAX, CLEARED_CHANGE_MAX))


def _cleared_placed(v):
    """A `scheduled` line's `placed` or `wasIn` (p72-10): at least one object, each exactly rollout (a slug) and tasks
    (a non-empty list of slugs): the rollout notes the schedule run put its item's tasks in, or found on them."""
    slug = _short(CLEARED_SLUG_MAX)
    ok = isinstance(v, list) and bool(v) and all(
        isinstance(x, dict) and set(x) == {"rollout", "tasks"} and slug(x["rollout"]) is None
        and isinstance(x["tasks"], list) and bool(x["tasks"]) and all(slug(t) is None for t in x["tasks"]) for x in v)
    return None if ok else "a list of at least one object, each exactly rollout and tasks (a non-empty list of slugs)"


# p55-3 (ADR 0085 d8), the Lead error: execute § 4.5 *Lead error*'s four sites; merge-step alone carries the row's key
# and the pair (LEAD_ERROR_ROW_FIELDS), the cross-field rule in _check_fields.
LEAD_ERROR_SITES = ("args-refusal", "pre-check", "merge-step", "command")
LEAD_ERROR_CALLS = ("task", "revise", "integrate")
LEAD_ERROR_ROW_FIELDS = ("row", "passed", "named")
LEAD_ERROR_EVIDENCE_MAX = 200
HEX40_RE = re.compile(r"[0-9a-f]{40}\Z")


def _calls(v):
    """stopped's calls: at most MAX_CALLS {task, runId?, call?}."""
    if not isinstance(v, list) or len(v) > MAX_CALLS:
        return "a list of at most %d calls" % MAX_CALLS
    for c in v:
        if not isinstance(c, dict) or "task" not in c or set(c) - {"task", "runId", "call"}:
            return "a list of objects with task (and runId?, call? only)"
        if _str(c["task"]) or ("runId" in c and _str(c["runId"])):
            return "a list whose task and runId are non-empty strings"
        if "call" in c and c["call"] not in CALL_KINDS:
            return "a list whose call is one of %s" % ", ".join(CALL_KINDS)
    return None


def _load3(v):
    """A load average: exactly 3 finite numbers >= 0."""
    ok = isinstance(v, list) and len(v) == 3 and all(_number(x) and x >= 0 for x in v)
    return None if ok else "exactly 3 finite numbers >= 0"


def _seconds(v):
    return None if _number(v) and v >= 0 else "a finite number of seconds >= 0"


def _suite_id(v):
    return None if isinstance(v, str) and SUITE_ID_RE.match(v) else "s- and 16 lowercase hex"


def _hex12(v):
    return None if isinstance(v, str) and HEX12_RE.match(v) else "12 lowercase hex"


def _hex40(v):
    return None if isinstance(v, str) and HEX40_RE.match(v) else "40 lowercase hex"


def _lead_error_row(v):
    """lead-error's row (p55-3): the integrate row's own key, {startedAt, finishedAt?}, each a non-empty string."""
    ok = isinstance(v, dict) and "startedAt" in v and set(v) <= {"startedAt", "finishedAt"} \
        and all(isinstance(x, str) and x for x in v.values())
    return None if ok else "an object {startedAt, finishedAt?} of non-empty strings"


def _names(n, width):
    def check(v):
        ok = isinstance(v, list) and len(v) <= n and all(isinstance(x, str) and x and len(x) <= width for x in v)
        return None if ok else "a list of at most %d non-empty strings of at most %d characters" % (n, width)
    return check


def _selection(v):
    """suite-ended's selection (p64-8): {reach, files, predicted, hubs?}."""
    ok = isinstance(v, dict) and {"reach", "files", "predicted"} <= set(v) <= {"reach", "files", "predicted", "hubs"} \
        and v["reach"] in SELECTION_REACHES and _int(0)(v["files"]) is None \
        and (v["predicted"] is None or _seconds(v["predicted"]) is None) \
        and ("hubs" not in v or _names(MAX_SELECTION_HUBS, FAILING_NAME)(v["hubs"]) is None)
    return None if ok else ("an object {reach (%s), files (an int >= 0), predicted (seconds >= 0, or null), hubs? (at "
                            "most %d names of at most %d characters)}" % (" | ".join(SELECTION_REACHES),
                                                                         MAX_SELECTION_HUBS, FAILING_NAME))


def _movers(v):
    """base-moved's movers: at most MAX_MOVERS {sha, kind, rollout?, task?, pr?, source?}."""
    if not isinstance(v, list) or len(v) > MAX_MOVERS:
        return "a list of at most %d movers" % MAX_MOVERS
    for m in v:
        if not isinstance(m, dict) or not {"sha", "kind"} <= set(m) or \
                set(m) - {"sha", "kind", "rollout", "task", "pr", "source"}:
            return "a list of objects with sha and kind (and rollout?, task?, pr?, source? only)"
        if _str(m["sha"]) or m["kind"] not in MOVER_KINDS:
            return "a list whose sha is a non-empty string and kind one of %s" % ", ".join(MOVER_KINDS)
        if any(k in m and _str(m[k]) for k in ("rollout", "task")):
            return "a list whose rollout and task are non-empty strings"
        if "pr" in m and _pr(m["pr"]):
            return "a list whose pr is a url or a number"
        if "source" in m and m["source"] not in MOVER_SOURCES:
            return "a list whose source is one of %s" % ", ".join(MOVER_SOURCES)
    return None


def _pr_list(n):
    """master-run's prs: at most n PR numbers, each an int >= 1."""
    def check(v):
        ok = isinstance(v, list) and len(v) <= n and \
            all(isinstance(x, int) and not isinstance(x, bool) and x >= 1 for x in v)
        return None if ok else "a list of at most %d integers >= 1" % n
    return check


MASTER_OUTCOMES = ("red", "unconfirmed", "rerun-pass", "green", "unproven")
MASTER_RETESTS = ("rerun", "next-run", "covered", "refused", "none")


def _bool_or_null(v):
    return None if v is None or isinstance(v, bool) else "true, false or null"


def _or_null(check):
    """A field check that also takes null (ci-headroom's seconds, conclusion and timeoutMinutes)."""
    def wrapped(v):
        return None if v is None else (None if check(v) is None else check(v) + ", or null")
    return wrapped


CI_LIMIT_SOURCES = ("workflow", "default", "unread")   # ci-headroom's limitSource
CI_JOB_MAX = 200


def _z_time(v):
    """A UTC Z stamp (UTC_Z_RE) as an aware datetime, for the cross-field order checks."""
    s = v[:-1]
    if "." in s:
        head, frac = s.split(".", 1)
        s = "%s.%s" % (head, frac.ljust(6, "0"))
    return datetime.datetime.fromisoformat(s + "+00:00")


def _check_stopped(f):
    """stopped's cross-field rules: boot only on mac-restart; wake on mac-sleep and only there, never before at; an
    inferred stop carries at (its start in the past; its ts is its write time)."""
    cause = f["cause"]
    if "boot" in f and cause != "mac-restart":
        raise Refused("stopped: boot is a mac-restart's field")
    if (cause == "mac-sleep") != ("wake" in f):
        raise Refused("stopped: wake is required on a mac-sleep and only there")
    if f["inferred"] and "at" not in f:
        raise Refused("stopped: an inferred stop carries at (its start)")
    if "wake" in f and "at" in f and _z_time(f["at"]) > _z_time(f["wake"]):
        raise Refused("stopped: at %s is after wake %s" % (f["at"], f["wake"]))


SUITE_REQUIRED = {"suite": _suite_id, "by": _enum(*SUITE_BYS), "runner": _enum(*SUITE_RUNNERS)}

HOLDS = ("merge", "git-env", "race")
SETTINGS_BLOCKS = ("no-runner", "unreported-context")   # ADR 0080's settings blocks (setting-changed, setting-left)
SETTING_LEFT_CAUSES = ("not-owned", "no-rights", "no-change", "not-recorded", "unreadable")
# p29-12: reconcile-rollout.py's call-end stamp on the events of a row that ends a Slot (Reading the record).
CALL_END = {"stamp": _enum("call-end", "fallback"), "reconciledAt": _stampz}
# kind -> (task required, required fields, optional fields)
KINDS = {
    "slot-taken": (True, {"settings": SETTINGS},
                   {"start": _enum("start", "restart", "revise", "hand-back", "resume"), "carriedFrom": _str,
                    "cap": _cap}),
    "run-bound": (True, {"runId": _str, "journalDir": _str},
                  {"call": _enum("task", "revise", "integrate", "resume"), "resumedFrom": _str}),
    "slot-freed": (True, {"outcome": _enum("ready", "set-aside", "completed", "lost", "stopped", "failed")},
                   {**CALL_END, "peak": _room(False)}),
    "ready": (True, {}, {"pr": _pr, **CALL_END}),
    "set-aside": (True, {"stage": _enum("plan", "implement", "verify", "review", "integrate", "gate"),
                         "reasonClass": _str}, {"setAsideAt": _enum("run", "integration", "gate"), **CALL_END}),
    "lane-taken": (True, {}, {}),
    "lane-freed": (True, {"release": _enum("merge", "set-aside", "reject", "halt", "origin")},
                   {"path": _str, "triggers": _strlist, "conflict": _bool, "origin": _str}),
    "merged": (True, {}, {"pr": _pr, "readOnly": _bool, **CALL_END}),
    "paused": (False, {"mode": _enum("soft", "hard", "sign-off", "catch-up", "hand-over", "quiet")},
               {"awaits": _slugs(1, 8, "task")}),
    "resumed": (False, {}, {}),
    "hold-started": (False, {"hold": _enum(*HOLDS)}, {}),
    "hold-ended": (False, {"hold": _enum(*HOLDS)}, {}),
    "idle-slots": (False, {"reason": _enum("dependency", "solo", "pause-drain", "catch-up-drain", "hand-over-drain",
                                           "quiet-drain", "queue-tail",
                                           "awaiting-hand-back",
                                           "hold-surface",
                                           "hold-merge", "hold-git-env", "hold-race", "hold-pr", "hold-heat", "hold-trickle",
                                           "hold-away-cap", "hold-last-start", "hold-quota"),
                           "free": _int(0), "settings": SETTINGS},
                   {"bound": _enum(*IDLE_BOUNDS), "fits": _bool}),
    # The night record (p28-2, Chorus ADR 0104's Consequences): reconcile-rollout.py `next` is its one writer.
    "away-night": (False, {"morning": _stampz}, {}),
    "last-start-held": (True, {"morning": _stampz, "scope": _str, "history": _int(0)}, {"usualMinutes": _int(1)}),
    "ran-past-morning": (True, {"morning": _stampz, "slotTakenAt": _stampz, "scope": _str, "history": _int(0)},
                         {"usualMinutes": _int(1)}),
    "quota-stall": (False, {}, {"stage": _str, "detail": _str, "runId": _str, "call": _enum(*CALL_KINDS),
                                **CALL_END}),
    "auto-retry": (True, {"stage": _enum("plan", "implement", "verify", "review", "integrate"),
                          "setAsideAt": _enum("run", "integration"), "retryClass": _enum("agent", "infra", "quota"),
                          "used": _int(0), "budget": _int(1)},
                   {"fingerprint": _str, "reviewRounds": _int(1), "quotaRetries": _int(1), "overtime": _int(1),
                    "overtimeBudget": _int(1), "raiseField": _enum("max_review_rounds", "max_plan_rounds", "max_iterations"),
                    "raiseTo": _int(1)}),
    # p39-14 (ADR 0070 d5): reconcile-rollout.py `defer --take-out`, one line per member; the cross-field rule in
    # _check_fields.
    "take-out": (True, {"cause": _enum(*TAKE_OUT_CAUSES), "fingerprint": _str},
                 {"stage": _enum("plan", "implement", "verify", "review", "integrate"), "overtimeUsed": _int(0),
                  "overtimeBudget": _int(0), "with": _str, "pr": _str, "why": _short(TAKE_OUT_WHY_MAX)}),
    # p60-1 (ADR 0086): reconcile-rollout.py `close-replaced`, one line per task and fingerprint, the engine's own act.
    "auto-close": (True, {"fingerprint": _str, "run": _int(1), "by": _strlist}, {"dependants": _int(0)}),
    "verify-skipped": (True, dict(INERT_FIELDS), dict(INERT_OPTIONAL)),
    "inert-proof-failed": (True, dict(INERT_FIELDS, readers=_readers),
                           dict(INERT_OPTIONAL, error=_error, failed=_capped(MAX_GLOBS))),
    # result: reconcile-rollout.py's COMPLETION_RESULTS, in its order.
    "completion-verify": (False, {"result": _enum("green", "flake", "red", "rerun", "noslot", "unrun", "stopped",
                                                  "heat"),
                                  "rc": _str, "sha": _str, "attempt": _int(1, 2)}, {"log": _str, "followup": _str}),
    # result: reconcile-rollout.py's RELEASE_ENDS and RELEASE_IDLE (ADR 0089).
    "release": (False, {"result": _enum("green", "red", "held", "unrun", "cut", "stopped", "busy", "settling"),
                        "startedAt": _stampz},
                {"rc": _str, "sha": _str, "run": _int(1), "log": _str, "said": _short(300), "followup": _str}),
    # p29-9 (ADR 0050, ADR 0051): reconcile-rollout.py's _record_flakes and record-verify.
    "flake": (True, {"test": _str, "repo": _str, "sha": _str, "site": _enum("task", "integrate", "integration", "race")},
              {"followup": _str, "count": _int(1)}),
    "suite-timeout": (True, {"site": _enum("integration", "race"), "run": _enum("first", "named", "confirm"),
                             "seconds": _int(1)}, {"sha": _str}),
    "call-journal": (False, {"runId": _str, "status": _str},
                     {"mode": _str, "tokens": _int(0), "durationMs": _int(0), "agents": _int(0),
                      "startTime": _int(0)}),
    # p46-2 (ADR 0079 decision 8): reconcile-rollout.py fold-journals, one line per role per journal segment.
    "role-call": (True, {"runId": _str, "startTime": _int(0), "call": _enum(*CALL_KINDS), "role": _enum(*ROLE_CALL_ROLES),
                         "model": _str, "effort": _str, "dispatches": _int(1), "outcome": _str},
                  {"tokens": _int(0), "fresh": _int(0), "replayed": _int(1), "tokensPartial": _true,
                   "models": _model_ids, "arm": _enum("opus", "fable"), "climbs": _int(1), "fellBack": _true,
                   "fableRung": _true, "refused": _true}),
    # p46-3 (ADR 0079 decision 6): reconcile-rollout.py's one draw, mark-started's _start_arms (and record-entry's on a
    # snapshot before p134-1).
    "fable-share": (False, {"ceiling": _role_fractions, "share": _role_fractions, "pace": _fraction},
                    {"login": _str, "fable": _utilization, "general": _utilization, "fetchedAt": _stampz, "why": _str}),
    "review-round": (False, {"repo": _str, "head": _str, "digest": _str},
                     {"doc": _str, "mode": _str, "effort": _str, "findings": _int(0), "original": _int(0),
                      "regression": _int(0), "verdict": _str, "status": _enum("pending", "consumed"),
                      "branch": _str, "lines": _int(0), "files": _int(0), "reviewedAt": _stampz, "blocking": _int(0), "open": _int(0),
                      "filed": _int(0), "recurring": _int(0), "reversal": _int(0), "rejected": _int(0),
                      "unconfirmed": _int(0), "arm": _enum("opus", "fable", "fallback"), "model": _str}),
    "review-verdict": (True, {"round": _int(1), "verdict": _enum("approve", "changes"), "findings": _int(0),
                              "original": _int(0), "regression": _int(0), "digest": _str},
                       {"head": _str, **CALL_END}),
    "carried": (True, {"from": _str, "to": _str}, {}),
    "answer-recorded": (True, {"answerKind": _enum("needs-you", "decision")},
                        {"form": _enum("hand-back", "awaiting-repair", "left"),
                         "raise": _enum("max_review_rounds", "max_plan_rounds", "max_iterations"), "pr": _bool}),
    "gate-signed": (True, {"standing": _bool, "gates": _int(1)}, {"by": _enum("upkeep", "stops-pass")}),
    "handed-back": (True, {"via": _enum("answer", "descope", "retry"), "arm": _enum("run", "integration")}, {}),
    "race-decided": (True, {"mark": _enum("RACE", "UNVERIFIED"), "by": _enum("resume", "hand-back", "auto-retry")}, {}),
    "tuning": (False, {"id": _str, "repo": _repo, "window": _window, "scores": _scores, "applied": _applied},
               {"binding": _enum(*BINDINGS), "voids": _str, "close": _enum(*CLOSES), "auto": _true,
                "reflection": _rid, "reverts": _tid, "shape": _enum("serial")}),
    # A move of drawn roles' Fable ceilings (p46-10, ADR 0079 d6 and d9): tune.py its one writer; no rollout, no task.
    "ceiling": (False, {"id": _tid, "applied": _ceiling_applied},
                {"auto": _true, "reflection": _rid, "reverts": _tid, "voids": _tid, "decisionTask": _slug}),
    "watch": (False, {"id": _str, "rule": _short(RULE_MAX), "shape": _short(RULE_MAX),
                      "rollouts": _slugs(1, MAX_ROLLOUTS), "count": _int(1), "reflection": _rid},
              {"ledgerClass": _enum(*TIME_LOST_CLASSES), "circling": _enum(*CIRCLING_RULES)}),
    "watch-raised": (False, {"id": _str, "reflection": _rid, "via": _enum(*VIAS)}, {}),
    "proposal": (False, {"id": _str, "altitude": _enum(*ALTITUDES), "reflection": _rid,
                         "rollouts": _slugs(1, MAX_ROLLOUTS)},
                 {"repo": _str, "key": _enum(*TUNING_KEYS), "rule": _str, "shape": _short(RULE_MAX),
                  "direction": _direction, "from": _int(1), "to": _int(1), "ranAt": _int(1), "landed": _bool,
                  "auto": _true, "tuning": _tid, "reverts": _tid, "held": _short(300), "vaultTask": _str,
                  "filed": _bool, "fixes": _str}),
    "grade": (True, {"pass": _match(GRADE_PASS_RE, "a g- id (an estate pass's)"),
                     "digest": _match(GRADE_DIGEST_RE, "12 lowercase hex"), "project": _str,
                     "grade": _enum(*GRADE_NAMES), "agentGrade": _enum(*GRADE_NAMES), "shape": _enum(*GRADE_SHAPES),
                     "size": _enum(*GRADE_SIZES), "decisions": _int(0), "low": _int(0), "held": _bool,
                     "gates": _distinct_of(GRADE_GATES, True)},
              {"raised": _distinct_of(RAISE_WHYS, False), "rank": _int(1), "linked": _slug, "note": _str,
               "model": _str, "effort": _str}),
    "reflection": (False, {"id": _rid, "since": _stampz, "until": _stampz, "rollouts": _slugs(0, 4096),
                           "escapesOnly": _slugs(0, 4096), "counts": _counts, "quiet": _bool},
                   {"decisionTask": _str, "cadence": _cadence, "repairsOnly": _slugs(1, 4096), "model": _str,
                    "effort": _str}),
    # The Time-lost ledger's own line (p29-11, ADR 0051): one per (Reflection, source), reflect.py `ledger` its writer.
    "time-lost": (False, {"id": _tl_id, "source": _enum(*TIME_LOST_SOURCES), "since": _stampz, "until": _stampz},
                  {"month": _month, "reflection": _rid, "hours": _six, "recorded": _six, "rank": _rank,
                   "top": _class_or_null, "byCause": _by_cause, "rollouts": _tl_rollouts, "other": _other,
                   "events": _events, "streak": _int(0), "audit": _audit, "ranges": _objects, "cites": _objects,
                   "model": _str, "effort": _str}),
    # The attention ledger's line (p30-7, ADR 0056): one per Reflection (a changed re-run appends one; readers take the
    # last), reflect.py `attention` its writer.
    "attention": (False, {"reflection": _rid, "since": _stampz, "until": _stampz, "questions": _att_questions,
                          "trails": _att_trails},
                  {"waits": _att_waits, "circling": _att_circling, "model": _str, "effort": _str}),
    # The arms reading's line (p46-4, ADR 0079 d9): at most one per Reflection, reflect.py `close` its writer.
    "arms": (False, {"reflection": _rid, "since": _stampz, "until": _stampz, "roles": _arms_roles},
             {"plans": _arms_plans, "fableCalls": _arms_fable_calls, "fellBack": _arms_fell_back}),
    # fresh-review's arms (p46-9, workspaces ADR 0014 d3): at most one per Reflection, reflect.py `close` its writer.
    "review-arms": (False, {"reflection": _rid, "since": _stampz, "until": _stampz, "verdict": _enum(*ARMS_VERDICTS),
                            "opus": _review_arms_counts, "fable": _review_arms_counts, "excluded": _review_arms_excluded},
                    {"signal": _enum(*REVIEW_ARMS_SIGNALS), "kid": _arms_kid, "agreement": _int(1),
                     "held": _text(ARMS_HELD)}),
    # The time-lost ledger (p29-10, ADR 0051): stops and resumes, suites with the load around them, why main moved.
    "stopped": (False, {"cause": _enum(*STOP_CAUSES), "inferred": _bool, "calls": _calls},
                {"at": _stampz, "boot": _stampz, "wake": _stampz, "reason": _short(REASON_MAX)}),
    "lead-entry": (False, {"by": _enum(*ENTRY_BYS)}, {"session": _str, "stop": _enum(*ENTRY_STOPS)}),
    "lead-wait": (False, {}, {"reason": _short(REASON_MAX),     # p57-4: the Stop hook's own-wait line
                              "class": _enum(*LEAD_WAIT_OWN)}),  # p69-4: its reason's class, never on the closing form
    # p57-4: the Mac's sleep log, machine.jsonl (reconcile-rollout.py machine_times, from record-entry and next)
    "machine-sleep": (False, {"at": _stampz, "wake": _stampz}, {}),
    # p71-4: Cleared for you, cleared.jsonl (reconcile-rollout.py _stops_emit); the cross-field rules in _check_fields.
    "cleared": (False, {"act": _enum(*CLEARED_ACTS), "source": _short(CLEARED_SOURCE_MAX), "key": _hex12,
                        "home": _short(CLEARED_SLUG_MAX), "why": _short(CLEARED_TEXT_MAX)},
                {"did": _short(CLEARED_TEXT_MAX), "undo": _short(CLEARED_UNDO_MAX), "of": _enum(*CLEARED_OPENS),
                 "stopKind": _short(CLEARED_SOURCE_MAX), "text": _short(CLEARED_TEXT_MAX),
                 "stopTask": _short(CLEARED_SLUG_MAX), "stopRollout": _short(CLEARED_SLUG_MAX),
                 "project": _short(CLEARED_SLUG_MAX), "since": _short(CLEARED_SLUG_MAX),
                 "held": _short(CLEARED_SOURCE_MAX), "pausedFor": _short(CLEARED_SOURCE_MAX),
                 "ruling": _short(CLEARED_TEXT_MAX), "where": _short(CLEARED_TEXT_MAX),
                 "proposal": _short(CLEARED_TEXT_MAX), "then": _enum("schedule"), "thenTasks": _strlist,
                 "placed": _cleared_placed, "wasIn": _cleared_placed, "place": _short(CLEARED_TEXT_MAX),
                 "waitsOn": _strlist, "filed": _short(CLEARED_SLUG_MAX),
                 "ran": _short(CLEARED_SOURCE_MAX), "refused": _short(CLEARED_TEXT_MAX),
                 "answerAt": _short(CLEARED_SLUG_MAX), "recordTs": _short(CLEARED_SLUG_MAX),
                 "undoes": _enum(*CLEARED_UNDOES), "markedKey": _hex12, "stage": _enum("run", "integration", "leg"),
                 # p72-1: a pass hand-back's instant and the row's reading, a stop's route, a Felt check's reading
                 # and a precedent signature's task
                 "handedAt": _short(CLEARED_SLUG_MAX), "reading": _short(CLEARED_SOURCE_MAX),
                 "route": _short(CLEARED_SOURCE_MAX), "saw": _short(CLEARED_TEXT_MAX),
                 "precedent": _short(CLEARED_SLUG_MAX),
                 "gatesLeft": _int(1),   # p72-3: a read-key signing's gates left pending
                 # p72-2: a settled publish's changes, its way back, and the compact form's marker
                 "settled": _cleared_settled, "oldValue": _short(CLEARED_OLD_MAX), "compact": _true,
                 "retired": _true}),   # p72-5: a parallel rerouted's or parked's retire block
    # p55-3 (ADR 0085 d8): reconcile-rollout.py `lead-error` and its reconcile; the cross-field rule in _check_fields.
    "lead-error": (False, {"site": _enum(*LEAD_ERROR_SITES), "n": _int(1), "bound": _int(1)},
                   {"over": _true, "session": _str, "call": _enum(*LEAD_ERROR_CALLS),
                    "evidence": _short(LEAD_ERROR_EVIDENCE_MAX), "row": _lead_error_row, "passed": _hex40,
                    "named": _hex40, "handOver": _bool}),
    "suite-started": (False, dict(SUITE_REQUIRED, sha=_str, dirty=_bool),
                      {"load": _load3, "diff": _hex12, "waited": _seconds, "running": _int(0),
                       "runningWeight": _room(False)}),
    "suite-ended": (False, dict(SUITE_REQUIRED, outcome=_enum(*SUITE_OUTCOMES), seconds=_seconds),
                    {"load": _load3, "rc": _int(0, 255), "failing": _names(MAX_FAILING, FAILING_NAME),
                     "timeout": _seconds, "step": _enum(*SUITE_STEPS), "sha": _str, "waited": _seconds,
                     "running": _int(0), "runningWeight": _room(False), "selection": _selection}),
    # ADR 0067 d6: hooks/vault-note-overlap.py, one line per warned Note overlap, in overlaps.jsonl.
    "note-overlap": (True, {"note": _short(400), "holderRollout": _slug, "holderTask": _slug},
                     {"holderSince": _stampz, "tool": _enum("Edit", "Write", "MultiEdit"), "via": _enum("agent", "leg")}),
    "base-moved": (True, {"repo": _str, "pr": _pr, "base": _str, "main": _str, "inertOnly": _bool_or_null,
                          "moversTotal": _int(0), "movers": _movers},
                   {"nonInert": _capped(MAX_NON_INERT), "pathsTotal": _int(0), "globs": _capped(MAX_GLOBS),
                    "refusal": _int(1), "error": _error}),
    # ADR 0080 (p47-9): merge-settings.py, the one writer of a repo's merge settings, and its record of each change.
    "setting-changed": (True, {"id": _hex12, "repo": _str, "branch": _str, "source": _enum("protection", "ruleset"),
                               "block": _enum(*SETTINGS_BLOCKS), "change": _enum("removed", "replaced"),
                               "context": _str, "before": _str, "after": _str, "undo": _str, "fingerprint": _hex12},
                        {"rulesetId": _int(1), "newContext": _str}),
    "setting-left": (True, {"repo": _str, "block": _enum(*SETTINGS_BLOCKS), "cause": _enum(*SETTING_LEFT_CAUSES),
                            "why": _str, "fingerprint": _hex12}, {}),
    "setting-restored": (True, {"id": _hex12}, {}),
    "setting-dismissed": (True, {"id": _hex12}, {}),
    # ADR 0073 d5, CI headroom: lead-integrate.py ci-headroom (merge-task.sh's land_and_finish), one line per required job.
    "ci-headroom": (True, {"repo": _str, "pr": _pr, "job": _short(CI_JOB_MAX), "seconds": _or_null(_int(0)),
                           "conclusion": _or_null(_short(40)), "timeoutMinutes": _or_null(_int(1)),
                           "limitSource": _enum(*CI_LIMIT_SOURCES)},
                    {"runId": _int(1), "workflow": _str, "shard": _short(CI_JOB_MAX)}),
    # p64-8 (ADR 0088 d6), the escape count's evidence: lead-integrate.py check-red (merge-task.sh's genuine-red path).
    "check-red": (True, {"repo": _str, "pr": _pr, "sha": _hex40, "failing": _names(MAX_FAILING, FAILING_NAME)},
                  {"runs": _pr_list(MAX_CHECK_RED_RUNS)}),
    # p54-13 (ADR 0084 d4), the Speed fix hold: reconcile-rollout.py `speed-hold`, `join` and `next`, through _event alone.
    "speed-hold": (False, {"act": _enum("made", "released"), "release": _str, "phase": _str},
                   {"by": _enum("schedule", "join"), "held": _int(0),
                    "cause": _enum("set-aside", "left-queue", "by-hand", "superseded"), "removed": _int(0), "to": _str}),
    # p54-14 (ADR 0084 d5), the Engine catch-up: engine-snapshot.py adopt, reconcile-rollout.py next and
    # catch-up --abort.
    "catch-up": (False, {"from": _str, "shape": _enum("parallel", "serial"),
                         "outcome": _enum("moved", "bound", "not-moved")},
                 {"to": _str, "fixes": _strlist, "release": _str, "drainMinutes": _int(0), "why": _short(REASON_MAX)}),
    # p55-5 (ADR 0085 d3, d5, d6 and d9), the Lead hand-over: reconcile-rollout.py next, stamp-start --hand-over and
    # hand-over.
    "hand-over": (False, {"outcome": _enum("drain", "bound", "handed", "not-handed")},
                  {"cause": _enum("compactions", "lead-error"), "session": _str, "count": _int(0),
                   "drainMinutes": _int(0), "listed": _bool, "gated": _bool, "why": _short(REASON_MAX)}),
    # p54-7 (ADR 0084 Decided for you 3, 11, 13): reconcile-rollout.py master-runs, in master-runs.jsonl.
    "master-run": (False, {"repo": _str, "outcome": _enum(*MASTER_OUTCOMES), "sha": _str, "at": _stampz},
                   {"runId": _int(1), "attempt": _int(1),
                    "suites": _names(MAX_FAILING, FAILING_NAME), "newSuites": _names(MAX_FAILING, FAILING_NAME),
                    "suitesTotal": _int(0), "newSuitesTotal": _int(0), "prsTotal": _int(0), "followupsTotal": _int(0),
                    "since": _or_null(_str), "merges": _or_null(_int(0)), "prs": _or_null(_pr_list(MAX_MASTER_PRS)),
                    "retest": _enum(*MASTER_RETESTS), "redKind": _enum("suites", "publisher"), "followup": _slug,
                    "healed": _bool, "publisherOnly": _bool, "trailFloor": _bool, "trailMinutes": _int(0),
                    "redRuns": _int(1), "followups": _names(MAX_MASTER_FOLLOWUPS, FAILING_NAME), "ref": _str}),
}


# ---- small pieces ----------------------------------------------------------------------------------------

def _say(line):
    try:
        sys.stderr.write("run_record: %s\n" % line)
        sys.stderr.flush()
    except Exception:
        pass


def normalise_slug(value, what="slug"):
    """A bare slug, [[slug]], [[slug|alias]], [[dir/slug]] or a note path ending .md -> the lowercased slug."""
    if not isinstance(value, str):
        raise Refused("%s must be a string" % what)
    s = value.strip()
    m = LINK_RE.fullmatch(s)
    if m:
        s = m.group(1).strip().rsplit("/", 1)[-1]
        if s.endswith(".md"):
            s = s[:-3]
    elif s.endswith(".md"):
        s = re.split(r"[\\/]", s)[-1][:-3]
    s = s.lower()
    if not SLUG_RE.fullmatch(s):
        raise Refused("%s %r is not a slug ([a-z0-9][a-z0-9._-]*)" % (what, value))
    return s


def title_key(name):
    """The Grade log's key for a note name normalise_slug refuses (a vault note titled with spaces, capitals or
    punctuation, p34-6): NFKD-folded (so a compatibility capital such as `𝐁` is a `B`), then casefolded, its accents
    dropped and its apostrophes (`'` and `’`) deleted, as estate-dispatch.py's project_slug deletes them; each run of
    characters outside [a-z0-9._] one hyphen, then its leading non-alphanumerics and trailing `-`, `.` and `_` cut.
    `Layout broken — library panel stays open` -> `layout-broken-library-panel-stays-open`, `Don't forget Lachy’s kit`
    -> `dont-forget-lachys-kit`. Refused when no ASCII letter or digit is left (a name in another script, `修复`). The
    rule is fixed: grades.py groups lines by this key, so changing it would split one note's history in two."""
    if not isinstance(name, str):
        raise Refused("note must be a string")
    s = unicodedata.normalize("NFKD", name.strip()).casefold()
    s = "".join(c for c in s if not unicodedata.combining(c) and c not in "'\u2019")
    s = re.sub(r"^[^a-z0-9]+", "", TITLE_SEP_RE.sub("-", s)).rstrip("-._")
    if not SLUG_RE.fullmatch(s):
        raise Refused("note %r has no ASCII letter or digit to key it by" % name)
    return s


def _check_note(note, task):
    """A grade line's `note`: the exact name of a titled note, which title_key keys as the line's task. Only `/` is a
    path separator here (a vault note on macOS may hold a `\\`, and estate-scan's slug_of keeps it)."""
    if "/" in note:
        raise Refused("grade: note %r must be a note name, not a path" % note)
    try:
        normalise_slug(note)
    except Refused:
        pass
    else:
        raise Refused("grade: note %r is a slug already: the task keys it, with no note" % note)
    try:
        key = title_key(note)
    except Refused as e:
        raise Refused("grade: %s" % e)
    if key != task:
        raise Refused("grade: note %r keys as %r, not the task %r (title_key)" % (note, key, task))


def _home(env):
    h = env.get("HOME")
    if h:
        return h
    try:  # HOME unset: the passwd entry, as expanduser does
        import pwd
        return pwd.getpwuid(os.getuid()).pw_dir
    except Exception:
        return os.path.expanduser("~")


def events_dir(env=None):
    """The resolved events directory (pure: reads only `env`, default os.environ). ValueError when unresolvable."""
    env = os.environ if env is None else env
    over = env.get("THREAD_EVENTS_DIR")
    if over:
        if over == "~" or over.startswith("~/"):
            over = _home(env) + over[1:]
        elif over.startswith("~"):
            over = os.path.expanduser(over)
        if not os.path.isabs(over):
            raise ValueError("THREAD_EVENTS_DIR is relative (%s); it must be absolute" % over)
        return os.path.normpath(over)
    xdg = env.get("XDG_STATE_HOME")
    base = xdg if xdg and os.path.isabs(xdg) else os.path.join(_home(env), ".local", "state")
    return os.path.normpath(os.path.join(base, "thread", "events"))


def record_path(rollout, env=None):
    """The file a rollout's events go to (pure). `rollout` None means reviews.jsonl."""
    name = REVIEWS if rollout is None else normalise_slug(rollout, "rollout")
    return os.path.join(events_dir(env), name + ".jsonl")


def _stamp(ts):
    if ts is None:
        t = datetime.datetime.now(datetime.timezone.utc)
    else:
        if not isinstance(ts, str):
            raise Refused("ts must be a string")
        m = STAMP_RE.fullmatch(ts.strip())
        if not m:
            raise Refused("ts %r is not an ISO 8601 stamp (YYYY-MM-DDTHH:MM[:SS[.fff]] with Z or an offset)" % ts)
        date, hm, sec, frac, zulu, sign, oh, om = m.groups()
        if not zulu and not sign:
            raise Refused("ts %r has no offset or Z" % ts)
        offset = "+00:00" if zulu else "%s%s:%s" % (sign, oh, om or "00")
        canon = "%sT%s:%s.%s%s" % (date, hm, sec or "00", (frac or "")[:6].ljust(6, "0"), offset)
        try:  # the canonical form parses the same on 3.8 and 3.11+
            t = datetime.datetime.fromisoformat(canon)
        except ValueError as e:
            raise Refused("ts %r is not a valid time: %s" % (ts, e))
        t = t.astimezone(datetime.timezone.utc)
    return t.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (t.microsecond // 1000)


def _host():
    try:
        return socket.gethostname().split(".")[0] or "unknown"
    except Exception:
        return "unknown"


def _check_cleared(fields):
    """A `cleared` line's cross-field rules (p71-4): a `began` names the act it opens in `of` and carries no `did` or
    `undo`; any other act is a closing line, which carries both and no `of`; `undoes` and `markedKey` sit only on an
    `overturned` line or a `began` of one, and an `overturned` line names `undoes`; `settled`, `oldValue` and `compact`
    sit only on a `signed` line or a `began` of one, and `compact` and stage `leg` only beside `settled` (p72-2);
    `placed` sits only on a `scheduled` closing line, which carries it, and `wasIn` only on one or a `began` of one
    (p72-10)."""
    act, of = fields["act"], fields.get("of")
    opened = of if act == "began" else act
    if act == "began":
        if of is None:
            raise Refused("cleared: a began line names the act it opens in `of`")
        if "did" in fields or "undo" in fields:
            raise Refused("cleared: a began line carries no did or undo (its closing line does)")
    else:
        if of is not None:
            raise Refused("cleared: only a began line carries `of`")
        for k in ("did", "undo"):
            if k not in fields:
                raise Refused("cleared: a closing line (act %s) carries %r" % (act, k))
    if opened != "overturned" and ("undoes" in fields or "markedKey" in fields):
        raise Refused("cleared: undoes and markedKey sit only on an overturned line or a began of one")
    if act == "overturned" and "undoes" not in fields:
        raise Refused("cleared: an overturned line names the act it undoes in `undoes`")
    if opened != "signed" and any(k in fields for k in ("settled", "oldValue", "compact")):
        raise Refused("cleared: settled, oldValue and compact sit only on a signed line or a began of one")
    if "settled" not in fields and ("compact" in fields or fields.get("stage") == "leg"):
        raise Refused("cleared: compact and stage leg sit only beside settled (a settled publish's signature)")
    if (act == "scheduled") != ("placed" in fields):
        raise Refused("cleared: a scheduled line names the rollout notes it placed its tasks in (`placed`), and no "
                      "other line does, its began included")
    if opened != "scheduled" and "wasIn" in fields:
        raise Refused("cleared: wasIn sits only on a scheduled line or a began of one")


def _check_fields(kind, fields):
    _, required, optional = KINDS[kind]
    for k in COMMON:
        if k in fields:
            raise Refused("%s: field %r collides with a common key" % (kind, k))
    for k, check in required.items():
        if k not in fields:
            raise Refused("%s: missing required field %r" % (kind, k))
        why = check(fields[k])
        if why:
            raise Refused("%s: %s must be %s" % (kind, k, why))
    for k, check in optional.items():
        if k in fields:
            why = check(fields[k])
            if why:
                raise Refused("%s: %s must be %s" % (kind, k, why))
    if kind == "review-verdict" and fields["original"] + fields["regression"] > fields["findings"]:
        raise Refused("review-verdict: original + regression (%d + %d) exceed findings (%d)"
                      % (fields["original"], fields["regression"], fields["findings"]))
    if kind == "take-out":
        own = [k for k in TAKE_OUT_OWN_FIELDS if k in fields]
        if fields["cause"] == "dependant":
            if "with" not in fields or own:
                raise Refused("take-out: cause dependant carries `with` and no %s" % ", ".join(TAKE_OUT_OWN_FIELDS))
        elif "with" in fields or len(own) != len(TAKE_OUT_OWN_FIELDS):
            raise Refused("take-out: cause %s carries %s and no `with`" % (fields["cause"], ", ".join(TAKE_OUT_OWN_FIELDS)))
    if kind == "lead-error":
        pair = [k for k in LEAD_ERROR_ROW_FIELDS if k in fields]
        if fields["site"] == "merge-step" and len(pair) != len(LEAD_ERROR_ROW_FIELDS):
            raise Refused("lead-error: site merge-step carries %s" % ", ".join(LEAD_ERROR_ROW_FIELDS))
        if fields["site"] != "merge-step" and pair:
            raise Refused("lead-error: only site merge-step carries %s" % ", ".join(LEAD_ERROR_ROW_FIELDS))
        if "handOver" in fields and fields.get("over") is not True:
            raise Refused("lead-error: handOver is carried only beside over: true (p55-5)")
    if kind == "lead-wait" and "class" in fields and "reason" not in fields:
        raise Refused("lead-wait: class is carried only beside a reason (the closing form has none, p69-4)")
    if kind == "review-round" and "open" in fields and "blocking" in fields and fields["open"] > fields["blocking"]:
        raise Refused("review-round: open (%d) exceeds blocking (%d)" % (fields["open"], fields["blocking"]))
    if kind == "review-round" and "findings" in fields and ("filed" in fields or "unconfirmed" in fields):
        filed, unconfirmed = fields.get("filed", 0), fields.get("unconfirmed", 0)
        if filed + unconfirmed > fields["findings"]:
            raise Refused("review-round: filed + unconfirmed (%d + %d) exceed findings (%d)"
                          % (filed, unconfirmed, fields["findings"]))
    if kind == "tuning":
        _check_tuning(fields)
    elif kind == "ceiling":
        _check_ceiling(fields)
    elif kind == "watch":
        if fields["rule"] != fields["rule"].strip() or fields["shape"] != fields["shape"].strip():
            raise Refused("watch: rule and shape are stored stripped")
        if fields["id"] != watch_id(fields["rule"], fields["shape"]):
            raise Refused("watch: id %r is not watch_id(rule, shape) %r" % (fields["id"], watch_id(fields["rule"], fields["shape"])))
        if "ledgerClass" in fields and "circling" in fields:
            raise Refused("watch: ledgerClass and circling are two writers' Watches: a line carries one")
    elif kind == "proposal":
        _check_proposal(fields)
    elif kind == "grade" and fields["low"] > fields["decisions"]:
        raise Refused("grade: low (%d) exceeds decisions (%d)" % (fields["low"], fields["decisions"]))
    elif kind == "inert-proof-failed" and not fields["readers"] and "error" not in fields:
        raise Refused("inert-proof-failed: readers is empty only beside an error (a failed proof names its reader)")
    elif kind == "stopped":
        _check_stopped(fields)
    elif kind == "machine-sleep" and _z_time(fields["at"]) > _z_time(fields["wake"]):
        raise Refused("machine-sleep: at %s is after wake %s" % (fields["at"], fields["wake"]))
    elif kind == "cleared":
        _check_cleared(fields)
    elif kind == "paused" and "awaits" in fields and fields["mode"] != "hard":
        raise Refused("paused: awaits is only on mode hard (his pause held until a named task lands, p57-4)")
    elif kind == "suite-ended":
        if "timeout" in fields and fields["outcome"] != "timeout":
            raise Refused("suite-ended: timeout is only on outcome timeout")
        if "rc" in fields and fields["outcome"] in ("noslot", "heat"):
            raise Refused("suite-ended: a %s suite has no verdict, so it has no rc" % fields["outcome"])
    elif kind == "base-moved" and fields["inertOnly"] is None and "error" not in fields:
        raise Refused("base-moved: inertOnly is null only beside an error (the inert test could not run)")
    elif kind == "time-lost":
        _check_time_lost(fields)
    elif kind == "attention":
        _check_attention(fields)
    elif kind == "arms":
        _check_arms(fields)
    elif kind == "review-arms":
        _check_review_arms(fields)
    elif kind == "role-call" and "arm" in fields and fields["role"] not in ARM_ROLES:
        raise Refused("role-call: arm is only on a drawn role (%s), not %s" % (", ".join(ARM_ROLES), fields["role"]))


def _check_tuning(f):
    """The serial rule (the Files' Serial bullet): repo is a string unless `shape: serial`, and then null; a serial line
    is a close line with applied [] and no binding, voids, auto, reflection or reverts; quotaStalls is null only there.
    Then the auto rules (the Files' Auto bullet): auto <=> reflection; reverts => auto with one entry; agreed only on an
    auto line without reverts, and on every entry of a non-void auto landing; never auto and close on one line."""
    if f.get("shape") == "serial":
        if f["repo"] is not None:
            raise Refused("tuning: a serial line's repo is null (a chain has no one repo)")
        if f["applied"] or "close" not in f:
            raise Refused("tuning: a serial line is a close line: applied [] and a close")
        extra = [k for k in ("binding", "voids", "auto", "reflection", "reverts") if k in f]
        if extra:
            raise Refused("tuning: a serial line carries no %s" % ", ".join(extra))
    else:
        if f["repo"] is None:
            raise Refused("tuning: repo must be a non-empty string (null only on a serial line)")
        if f["scores"]["quotaStalls"] is None:
            raise Refused("tuning: scores must be an object with quotaStalls an integer >= 0 (null only on a serial line)")
    auto = f.get("auto") is True
    if auto != ("reflection" in f):
        raise Refused("tuning: auto and reflection go together (the weekly reading's landing carries both)")
    if "reverts" in f and (not auto or len(f["applied"]) != 1):
        raise Refused("tuning: reverts needs auto and exactly one applied entry")
    if auto and "close" in f:
        raise Refused("tuning: a line is never both auto and a close line")
    has_agreed = [e for e in f["applied"] if "agreed" in e]
    if has_agreed and (not auto or "reverts" in f):
        raise Refused("tuning: agreed is only on an auto landing's entries (never a pick, a record-only or a revert)")
    if auto and "reverts" not in f and "voids" not in f and len(has_agreed) != len(f["applied"]):
        raise Refused("tuning: every entry of an auto landing carries agreed")


def _check_proposal(f):
    """Each altitude's fields (the catalogue's proposal entry)."""
    alt = f["altitude"]
    need = {"knob": ("repo", "key", "rule", "direction", "from", "to", "ranAt", "landed"),
            "rule": ("rule", "shape", "vaultTask"),
            "bug": ("rule", "shape", "vaultTask", "filed")}[alt]
    missing = [k for k in need if k not in f]
    if missing:
        raise Refused("proposal: a %s proposal needs %s" % (alt, ", ".join(missing)))
    if "landed" in f and alt != "knob":
        raise Refused("proposal: landed is a knob's field")
    if "filed" in f and alt != "bug":
        raise Refused("proposal: filed is a bug's field")
    if alt == "knob":
        if len(f["rule"]) > 64:
            raise Refused("proposal: a knob's rule is at most 64 characters")
        want = knob_key(f["repo"], f["key"], f["rule"], f["direction"])
        if f["id"] != want:
            raise Refused("proposal: id %r is not knob_key(repo, key, rule, direction) %r" % (f["id"], want))
    else:
        if len(f["rule"]) > RULE_MAX or f["rule"] != f["rule"].strip() or f["shape"] != f["shape"].strip():
            raise Refused("proposal: a %s's rule and shape are stored stripped, at most %d characters" % (alt, RULE_MAX))
        want = watch_id(f["rule"], f["shape"])
        if f["id"] != want:
            raise Refused("proposal: id %r is not watch_id(rule, shape) %r" % (f["id"], want))
    if "auto" in f and not ((alt == "knob" and f.get("landed") is True) or (alt == "bug" and f.get("filed") is True)):
        raise Refused("proposal: auto is only on a landed knob or a filed bug")
    if "held" in f and not (alt == "knob" and f.get("landed") is False):
        raise Refused("proposal: held is only on an unlanded knob")


# ---- review-verdict's identity (p21-3) -------------------------------------------------------------------
# One definition for the writer (reconcile-rollout.py skips an entry whose key the record already holds) and the
# reader (score.py keeps the first line per key), so a replayed round is written, and counted, once.

def verdict_digest(verdict, feedback):
    """The first 16 lowercase hex of sha256 over the compact ASCII JSON of [verdict, feedback]."""
    text = json.dumps([verdict, feedback], ensure_ascii=True, separators=(",", ":"))
    return hashlib.sha256(text.encode("ascii")).hexdigest()[:16]


def verdict_key(line):
    """A review-verdict line's identity: (task, round, "head", head) when it carries a non-empty head, else
    (task, round, "digest", digest). `line` is a dict with task, round, head? and digest."""
    head = line.get("head")
    if isinstance(head, str) and head:
        return (line.get("task"), line.get("round"), "head", head)
    return (line.get("task"), line.get("round"), "digest", line.get("digest"))


def master_key(line):
    """A master-run line's dedupe key (p54-7; Files, master-runs.jsonl): (repo, runId, attempt, outcome), or (repo, sha,
    "unproven") for an unproven line. The writer (reconcile-rollout.py master-runs) skips a key the file holds, and a
    reader (reflect.py's masterRuns) keeps the first line per key."""
    if line.get("outcome") == "unproven":
        return (line.get("repo"), line.get("sha"), "unproven")
    return (line.get("repo"), line.get("runId"), line.get("attempt"), line.get("outcome"))


def _encode(ts, host, rollout, task, kind, fields):
    obj = {"v": KIND_VERSIONS.get(kind, VERSION), "ts": ts, "host": host, "rollout": rollout, "task": task, "kind": kind}
    obj.update(fields)
    try:
        text = json.dumps(obj, ensure_ascii=True, allow_nan=False, separators=(",", ":"))
    except ValueError as e:
        raise Refused("%s: %s" % (kind, e))
    except TypeError as e:
        raise Refused("%s: a field is not JSON: %s" % (kind, e))
    return (text + "\n").encode("ascii")


def _line(ts, host, rollout, task, kind, fields):
    data = _encode(ts, host, rollout, task, kind, fields)
    if len(data) > MAX_LINE:
        raise Refused("%s: the line is %d bytes, over the %d-byte limit" % (kind, len(data), MAX_LINE))
    return data


def line_bytes(kind, fields, rollout=None, task=None):
    """The bytes emit would write for `fields` now, on this host, its newline included, whether or not they pass MAX_LINE
    (no field is checked; Refused only for a field that is no JSON). Every stamp is the same length, so the size holds at
    any later emit on this host."""
    return len(_encode(_stamp(None), _host(), rollout, task, kind, dict(fields or {})))


# ---- writing ---------------------------------------------------------------------------------------------

def _write_all(fd, data):
    n = os.write(fd, data)
    if n != len(data):
        raise OSError("short write (%d of %d bytes)" % (n, len(data)))


def _append(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fd = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
    try:
        _write_all(fd, data)
    finally:
        os.close(fd)
    return True


def _same_fold(a, b):
    drop = ("ts", "host")
    return {k: v for k, v in a.items() if k not in drop} == {k: v for k, v in b.items() if k not in drop}


# The folds (_fold): kind -> the fields that make a line's key. A role-call line is skipped when its key is there.
FOLD_KINDS = ("call-journal", "role-call")
_ROLE_CALL_KEY = ("runId", "startTime", "role")


def _segment(d):
    """A call-journal line's segment key (p57-4): its int startTime, else None (the runId's one segment)."""
    st = d.get("startTime")
    return st if isinstance(st, int) and not isinstance(st, bool) else None


def _fold_skips(path, new):
    """True when the fold line `new` adds nothing. A call-journal line with an int startTime (p57-4, one segment of a
    call: a resume keeps its runId and rewrites its journal with a new startTime): its (runId, startTime) has a terminal
    line, or it equals that segment's latest line. One with no int startTime: its runId has any terminal line, or it
    equals the runId's latest line. A role-call line: a role-call with its (runId, startTime, role) is already there."""
    latest = None
    kind = new.get("kind")
    seg = _segment(new) if kind == "call-journal" else None
    try:
        with open(path, "rb") as f:
            for raw in f:
                try:
                    d = json.loads(raw)
                except ValueError:
                    continue
                if kind == "role-call":
                    if isinstance(d, dict) and d.get("kind") == "role-call" and \
                            all(d.get(k) == new.get(k) for k in _ROLE_CALL_KEY):
                        return True
                    continue
                if not isinstance(d, dict) or d.get("kind") != "call-journal" or d.get("runId") != new["runId"]:
                    continue
                if seg is not None and _segment(d) != seg:
                    continue
                if d.get("status") in TERMINAL_STATUSES:
                    return True
                latest = d
    except FileNotFoundError:
        return False
    return latest is not None and _same_fold(latest, new)


def _fold(path, data, new):
    """Append a fold line (FOLD_KINDS) under an exclusive flock, unless _fold_skips. Returns True (written or skipped)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fd = os.open(path, os.O_RDWR | os.O_APPEND | os.O_CREAT, 0o644)
    try:
        if fcntl is None:
            _say("warning: no file locking here; the %s fold for %s scans %s unlocked" % (new["kind"], new["runId"], path))
        else:
            deadline = time.monotonic() + LOCK_WAIT
            while True:
                try:
                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except (BlockingIOError, PermissionError):
                    if time.monotonic() >= deadline:
                        raise OSError("the lock stayed busy for %d s" % LOCK_WAIT)
                    time.sleep(0.02)
        if not _fold_skips(path, new):
            _write_all(fd, data)
    finally:
        os.close(fd)  # releases the flock
    return True


def _write(path, data, new, kind):
    try:
        if kind in FOLD_KINDS:
            return _fold(path, data, new)
        return _append(path, data)
    except Exception as e:
        _say("warning: cannot write %s: %s" % (path, e))
        return False


# ---- emit ------------------------------------------------------------------------------------------------

def _prepare(rollout, kind, task, fields, ts):
    """Every refusal emit makes, in its order: [(file name, line bytes)] to append, or Refused. Writes nothing."""
    if not isinstance(kind, str) or kind not in KINDS:
        raise Refused("unknown kind %r (known: %s)" % (kind, ", ".join(sorted(KINDS))))
    if fields is None:
        fields = {}
    if not isinstance(fields, dict):
        raise Refused("%s: fields must be a JSON object" % kind)
    fields = dict(fields)
    task_required = KINDS[kind][0]
    if kind == "review-round":
        if rollout is not None or task is not None:
            raise Refused("review-round has no rollout or task (it lands in reviews.jsonl)")
    elif kind in REFLECTION_KINDS:
        if rollout is not None or task is not None:
            raise Refused("%s has no rollout or task (it lands in %s.jsonl)" % (kind, REFLECTIONS))
    elif kind == "grade":
        if rollout is not None:
            raise Refused("grade has no rollout (it lands in %s.jsonl)" % GRADE_LOG)
    elif kind == "ceiling":
        if rollout is not None or task is not None:
            raise Refused("ceiling has no rollout or task (it lands in %s.jsonl)" % TUNINGS)
    elif kind == "machine-sleep":
        if rollout is not None or task is not None:
            raise Refused("machine-sleep has no rollout or task (it lands in %s.jsonl)" % MACHINE)
    elif kind == "cleared":
        if rollout is not None or task is not None:
            raise Refused("cleared has no rollout or task (it lands in %s.jsonl)" % CLEARED)
    else:
        if rollout is None:
            raise Refused("%s: a rollout is required" % kind)
        rollout = normalise_slug(rollout, "rollout")
        if rollout in RESERVED:
            raise Refused("rollout %r is reserved (%s.jsonl is no rollout's record)" % (rollout, rollout))
    if kind == "tuning" and task is not None:
        raise Refused("tuning has no task (it lands in %s.jsonl)" % TUNINGS)
    if kind == "master-run" and task is not None:
        raise Refused("master-run has no task (it lands in %s.jsonl)" % MASTER_RUNS)
    if kind == "lead-wait" and task is not None:
        raise Refused("lead-wait has no task (the lead's own wait holds the rollout)")
    if task is not None:
        task = normalise_slug(task, "task")
    elif task_required:
        raise Refused("%s: a task is required" % kind)
    if kind == "slot-taken" and "carriedFrom" in fields:
        fields["carriedFrom"] = normalise_slug(fields["carriedFrom"], "carriedFrom")
    targets = [rollout]
    if kind == "carried":
        if "from" not in fields:
            raise Refused("carried: missing required field 'from'")
        old = normalise_slug(fields["from"], "from")
        if old in RESERVED:
            raise Refused("from %r is reserved (%s.jsonl is no rollout's record)" % (old, old))
        if "to" in fields and normalise_slug(fields["to"], "to") != rollout:
            raise Refused("carried: to %r is not the rollout %r" % (fields["to"], rollout))
        if old == rollout:
            raise Refused("carried: from and to are the same rollout %r" % rollout)
        fields["from"], fields["to"] = old, rollout
        targets = [old, rollout]
    _check_fields(kind, fields)
    if kind == "grade" and "note" in fields:
        _check_note(fields["note"], task)
    stamp, host = _stamp(ts), _host()
    out = []
    for r in targets:
        name = REFLECTIONS if kind in REFLECTION_KINDS else GRADE_LOG if kind == "grade" else TUNINGS if kind == "ceiling" \
            else MACHINE if kind == "machine-sleep" else CLEARED if kind == "cleared" else REVIEWS if r is None \
            else TUNINGS if kind == "tuning" else NOTE_OVERLAPS if kind == "note-overlap" \
            else MASTER_RUNS if kind == "master-run" else r
        out.append((name, _line(stamp, host, r, task, kind, fields)))
    return out


def _emit(rollout, kind, task, fields, ts, env):
    lines = _prepare(rollout, kind, task, fields, ts)
    try:
        base = events_dir(env)
    except Exception as e:
        _say("warning: cannot write the run record: %s" % e)
        return False
    ok = True
    for name, data in lines:
        path = os.path.join(base, name + ".jsonl")
        new = json.loads(data)
        ok = _write(path, data, new, kind) and ok
    return ok


def read_cleared(since=None, until=None, began=False, env=None):
    """Cleared for you's lines (p71-4; cleared.jsonl, the Files paragraph): every parsed line of kind `cleared` in file
    order, a closing line only unless `began`, and with `since` or `until` (aware datetimes) only the lines whose `ts`
    falls in [since, until]. A missing file is []; a file that cannot be read raises OSError, and a line that does not
    parse is skipped. Pure but for the read: writes nothing."""
    path = os.path.join(events_dir(env), CLEARED + ".jsonl")
    try:
        with open(path, encoding="utf-8") as f:
            raw = f.read()
    except FileNotFoundError:
        return []
    out = []
    for line in raw.split("\n"):
        if not line.strip():
            continue
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if not isinstance(d, dict) or d.get("kind") != "cleared" or (d.get("act") == "began" and not began):
            continue
        if since is not None or until is not None:
            try:
                t = datetime.datetime.fromisoformat(str(d.get("ts")).replace("Z", "+00:00"))
            except ValueError:
                continue
            if t.tzinfo is None or (since is not None and t < since) or (until is not None and t > until):
                continue
        out.append(d)
    return out


def check(rollout, kind, task=None, fields=None, *, ts=None):
    """Raise Refused exactly where emit would refuse (its message the same); write nothing, print nothing."""
    _prepare(rollout, kind, task, fields, ts)


def emit(rollout, kind, task=None, fields=None, *, ts=None, env=None, strict=False):
    """Record one event. Returns True when recorded (or skipped as a duplicate fold), else False.

    A refusal prints one `run_record: refused:` line and returns False, or raises Refused when strict.
    A write failure, or anything unexpected, prints a warning and returns False either way.
    """
    try:
        return _emit(rollout, kind, task, fields, ts, env)
    except Refused as e:
        _say("refused: %s" % e)
        if strict:
            raise
        return False
    except Exception as e:
        _say("warning: cannot write the run record (%s): %s: %s" % (kind, type(e).__name__, e))
        return False


# ---- CLI -------------------------------------------------------------------------------------------------

class Parser(argparse.ArgumentParser):
    def error(self, message):
        _say("refused: %s" % message)
        sys.exit(2)


def main(argv):
    p = Parser(prog="run_record.py", description="The Run record's one writer (ADR 0032).")
    sub = p.add_subparsers(dest="verb", parser_class=Parser)
    e = sub.add_parser("emit", help="append one event")
    e.add_argument("--kind", required=True)
    e.add_argument("--rollout")
    e.add_argument("--task")
    e.add_argument("--json", dest="fields", help="the kind fields as a JSON object, or - for stdin")
    e.add_argument("--ts", help="the event's time, with an offset or Z (default now)")
    sub.add_parser("dir", help="print the resolved events directory")
    a = p.parse_args(argv)
    if a.verb == "dir":
        try:
            print(events_dir())
        except Exception as err:
            _say("cannot resolve the events directory: %s" % err)
            return 1
        return 0
    if a.verb != "emit":
        p.error("a verb is required: emit or dir")
    fields = None
    if a.fields is not None:
        raw = sys.stdin.read() if a.fields == "-" else a.fields
        try:
            fields = json.loads(raw)
        except ValueError as err:
            _say("refused: --json is not valid JSON: %s" % err)
            return 2
        if not isinstance(fields, dict):
            _say("refused: --json must be a JSON object")
            return 2
    try:
        emit(a.rollout, a.kind, a.task, fields, ts=a.ts, strict=True)
    except Refused:
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
