#!/usr/bin/env python3
"""unfinished-rollout.py — at most one unfinished parallel rollout per repo and project, each project's in its own
rollout clone; serial chains ordered by their predicted surfaces (schedule § 0 and § Serial path; ADR 0027, ADR 0030,
ADR 0040, ADR 0060, ADR 0064, ADR 0067); the estate's one Waiting list of ready chains (ADR 0076); the one list of
every open needs-you item (p48-1); the Stops pass's list and its ledger, Cleared for you (p71-4); an orient's stop
cards and its seen stamp (p71-5); and the month line ahead of a run (p60-3).

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py check [--shape parallel] --repo <path>
        (--project <name> | --tasks <slug,...>) [--regenerate] [--after-none] [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py check --shape serial --surface <token>...
        [--checkout <dir>]... (--project <name> | --tasks <slug,...>) [--regenerate] [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py check [--shape parallel|serial]
        --resume <slug> (--repo <path> | --surface <token>... [--checkout <dir>]...) [--project <name> | --tasks <slug,...>]
        [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py check --shape parallel --repo <path>
        --resume <slug> --surface-wait --running <slug,...|""> [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py hold --rollout <slug> [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py clone --repo <Local:> --project <name> [--tasks <a,b>]
        [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py branches --repo <path> --tasks <slug,...>
        [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py waiting [--now <iso>] [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py awaited [--rollout <slug>]...
        [--task <slug>]... [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py needs-you [--now <iso>] [--gh-bin <gh>]
        [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops [--now <iso>] [--gh-bin <gh>]
        [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py cleared --since <iso> [--until <iso>]
        [--project <name>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stop-cards [--project <name>]...
        [--left-to-repair <rollout>]... [--left-to-round <task>]... [--board-ruling <line>]... [--since <iso>]
        [--now <iso>] [--gh-bin <gh>] [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops-seen [--project <name>] --at <iso>
        [--put <key>]...
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py spend-ahead --rank <rank.json>
        --tasks <slug,...> [--repo <Project root> | --rollout <slug>] [--now <iso>] [--tasks-dir <dir>]

/thread:schedule § 0 runs the parallel check last, after the remote, landing-register, self-rollout and pushed-base
checks, and acts on the one line it prints; § Serial path S3 runs the serial check once per chain. Stdlib only,
python >= 3.9. No network but `needs-you`'s (and `stops`') gh read of a `hold_until` PR (below), and `stops`' moving
reading of a parallel rollout (its --gh-bin). Git runs only as `git rev-parse
--local-env-vars` (to scrub repo-local env vars such as a hook's GIT_DIR, landing-register.py's rule), `git -C <path>
remote get-url origin` and, in `check` and `clone`, `git -C <dir> rev-parse --show-toplevel` for the nested-checkout
rule (below), each Project root's checkout and each serial row's launch-folder checkout; plus one child,
`bash skills/execute/scripts/self-rollout-check.sh --in-place <path>` (check's step 2c, `clone`) and `--resolve <Local:>
<slug>` (`clone`'s rule 3 only), both read-only and memoised (SelfRollout), which run git and land.sh themselves; and,
in `spend-ahead` through rollout-settings.py's resolve() (with `--repo`, or with `--rollout` on a note with no stamp,
whose Project root it resolves; never with neither), `land.sh --origin-slug` (one read-only `git remote get-url
origin`) only when rollouts.toml holds a repo table. It writes
nothing (`spend-ahead` included), except `check --surface-wait`'s surface-wait marker (no note; *Surface wait*,
below). The surface
grammar (parse_token,
overlaps, read_surfaces), norm_origin and the Git reader are serial-chains.py's, loaded by `check`, `hold` and
`pickups`, and by `running` (primary-hold.sh's verb, which otherwise loads only reconcile-rollout.py) only through leg.py,
for an unstamped serial note, with its statement of a chain's checkouts (repo_parts, checkout_of, checkouts_of). What a
serial chain holds is leg.py's hold_of (ADR 0060), loaded as a module (Chain, chain_read, hold_of, write_set,
write_rows, Refuse; its rr and sc set to this script's) once `check` or `hold` reads the first unfinished serial note
(one whose `surfaces:` reads as any included), or `running` the first unstamped serial one (to read whether its chain is
stuck), so a parallel-only estate never loads it.

Terms (CONTEXT.md). A LIVE rollout note sits directly in the tasks dir (location only, as
reconcile-project.py and /thread:close read it). An UNFINISHED rollout is narrower: a live rollout that is
neither `done` nor `dropped` and still has a task not merged (or no task yet).

Rules.
- Candidate: a note directly in the tasks dir (never Archive/**), tagged `rollout`, status not done/dropped.
- Same repo: the realpaths of the note's expanded `Project root:` and of --repo are equal, or both origins
  are readable and equal once normalised (serial-chains.py's norm_origin: an `https://github.com/`,
  `git@github.com:` or `ssh://git@github.com/` prefix stripped, a trailing `/` then `.git` dropped, lower-cased;
  any other URL is compared whole). A Project root that is missing here, or not a git repo with an origin, is compared on its
  path only, with `WARN: <slug>: Project root <p> is not a git repo with an origin here: matched on its path
  only`; --repo the same (`WARN: --repo <p> …`). No `Project root:` line: `WARN: <slug>: no Project root
  line: not counted`.
- This project's: the run's project set is {norm(--project)}, or with --tasks the intersection of the named
  tasks' `projects:` (each note found root-first, then under Archive/); an empty intersection WARNs `the
  named tasks share no project`, and no rollout is then this project's. A candidate is this project's when
  norm(its `projects:`) meets that set; the filename never counts. norm: the wikilink's note name,
  lower-cased, every run of non-alphanumerics turned into `-`, trimmed.
- Complete: at least one linked task and every one merged (reconcile-rollout.py's queue states).
- Never started: reconcile-rollout.py's never_started (only execute's own marks), widened for an approved queue whose
  only marks are the Stage's ended room stops and an ended Lead hand-over's lines (reconcile-rollout.py's
  approved_unrun; vault-grammar § Approved queue).
- Held (p74-4, ADR 0078 Decided 16): this project's never-started note, not incomplete, that a lead holds before its
  first start: its Run record has a `lead-entry` line (a lead entered; `record-entry` is its only writer), or it carries
  a valued `started_unattended:` (the Stage started its lead). `start: unattended` alone is no hold (nothing has started
  it yet), an approved queue never is (its own waiting lead runs its --regenerate), and an incomplete note is never
  read as held. `check` reads this project's never-started candidates' Run records through reconcile-rollout.py's
  lead_holds, the rule's one copy (an unreadable record reads as no hold); every other verb pays no such read.
- Eligible: this project's, and paused (`paused:`), or never started and not held.
- Catching up (p54-14, ADR 0084 d5): `paused_for: catch-up` on the note with one of its stamps (`pause_requested` or
  `paused:`), an Engine catch-up's drain or move, the engine's own pause (rr._catching_up; a dangling one is none). It
  is never paused or pausing here: never eligible, never refused as pausing, its state `catching up since <its stamp,
  else its open Catch-up log line's ts>`, so schedule joins it; and it is not paused for parallel_hold, so an idle one
  keeps its Project root against serial chains (it resumes by itself).
- Handing over (p55-5, ADR 0085 d5): `paused_for: hand-over` on the note with one of its stamps, a Lead hand-over's
  drain or its wait for a fresh lead, the engine's own pause (rr._handing_over; a dangling one is none). As a catch-up:
  never paused or pausing here, never eligible, its state `handing over since <its paused:, else its open draining
  line's stamp>`, so schedule joins it, and it keeps its Project root against serial chains (a fresh lead resumes it).
- What a serial note holds (ADR 0060 d1, d2; leg.py's header, *The hold*): its whole `surfaces:`, but while leg.py
  reads its chain state as `stuck` only its unlanded rows' Queue `Surfaces` cells (set-aside rows, rows held behind
  them, a missing note's row) plus any `surfaces:` token no row's cell names; the rest, done rows on the next Leg's
  smoke list included, is released. A set-aside row (and a named wait) holds only what of its work still stands
  (leg.py's aside_holds: its `leg_standing:`, nothing when it was never begun, its whole cell with no record; ADR 0090
  § p71-2). A stuck chain whose Queue has no rows, an unlanded row's cell empty or malformed, or a row claimed by an
  owner in progress (an unowned one, handed back or signed, holds its cell as any unlanded row does), holds its whole
  claim with `WARN: <slug>: chain stuck, but <why>: it holds its whole claim`; a
  chain leg.py cannot read, `WARN: <slug>: its chain is unreadable (<why>): it holds its whole claim`. Its unlanded
  rows' cells in any state (the whole claim on those same failures) are what a `--resume` compares against.
- Released (a parallel rollout, ADR 0060 d4, parallel_hold): nothing running, integrating or awaiting Integration, a
  task set aside, and either `paused_for: sign-off`, or not paused (`paused:` or `pause_requested`) and its Run
  record's (rr._record_read) last open stop (rr._stop_state's `open`) a `halt` whose reason starts `nothing can start`.
  An unreadable record is not released. A released rollout holds no Project root against serial chains; against a
  second parallel run of its own project on the repo it is still that project's one unfinished rollout (ADR 0060 d5, as
  ADR 0064 amends it). A surface wait (P41-3: a readable surface-wait marker, *Surface wait* below) takes the place of
  that rule: released while no task the marker's `live` lists is running and none is integrating (an
  awaiting-integration task never counts), whatever is set aside, paused or halted; an unreadable marker releases
  nothing. A parallel rollout idle in a surface wait (no call in flight that its marker lists, no task integrating)
  holds no Project root against serial chains that read the marker: it launches nothing until its own Surface re-check
  passes, so no cycle forms. A serial chain on an engine snapshot from before P41-3 reads no marker (legacy_engine):
  every serial resume read of it reads the rule above alone.
- Checkout (ADR 0064): a Project root's git toplevel (its realpath when it is in no checkout). Two projects' parallel
  rollouts on one repo each run from their own clone: the default `<T>-rollout`, or `<T>-<slug>-rollout` (`clone`,
  below). A candidate SHARES this run's checkout when its checkout is --repo's toplevel, or --repo's in-place twin
  (`self-rollout-check.sh --in-place <repo>`, memoised): a legacy rollout rooted in place at T shares every clone's.
- Awaiting sign-off (ADR 0034): paused with `paused_for: sign-off` (reconcile-rollout.py await-sign-off: the
  run finished everything else and closed, and only gates wait on Lachy). It is a `paused:` like any other
  (eligible, released by `running`); its state reads `awaiting sign-off since <stamp>: [[a]], [[b]]`, the
  linked tasks set aside at `gate`, and its refusal names the sign-off path.
- Interrupted pair (P, N): both candidates, N's `supersedes:` names P, N never started, P paused or never
  started. N is the note an interrupted /thread:schedule wrote and died before closing P out (step 7.5), so
  N's tasks may be unstamped.
- Incomplete: reconcile-rollout.py's incomplete (a never-started note that must not run as written: it
  carries `incomplete: true`, which every rollout note is born with until schedule step 7's (or § Serial path
  S6's) last write removes it, and which § 0 stamps on an interrupted supersede's note; or its `supersedes:`
  names a rollout still unfinished beside it). It never changes stdout or the exit code; it names the note as
  incomplete on stderr (a WARN beside `supersede`, a line of the refusal otherwise).
- Not protocol 5 (p58-10; ADR 0030, amended 2026-12-01): a candidate whose `protocol_version` reads anything but `5`
  (absent included, read as `none`) is no longer migrated: rules 3, 4 and 5 refuse it, never superseded, joined or
  finished as `interrupted`, with or without --regenerate, with old_protocol's line: `unfinished rollout [[x]]
  (<label>; <state>) is at protocol_version <N|none>, not the protocol_version 5 queue this engine runs, joins and
  supersedes, and a note at any other version is no longer migrated (ADR 0030, amended 2026-12-01): stamp it `status:
  dropped` to free its open tasks (step 1 then takes them again), and settle each unlanded task it started (in
  progress, in review or set aside) by hand: `status: done` once its PR has landed, back to `status: open` only when
  its PR is closed unmerged or it has none; then re-run`. It states only the version read. A complete one is still
  dropped at rule 2, and another project's still meets rule 2c first.
- Misfiled superseded note: tagged `rollout`, directly in the tasks dir or directly in Archive/ (where the
  daily sweep files it; never Archive/Rollouts/), `status: done`, a `superseded_by:` naming a note that
  exists under the tasks dir, same repo (any project: filing is housekeeping, as reconcile-project.py's
  rule 3). Archive/Rollouts/<name> already there, or a `superseded_by:` naming no note: a WARN, never a
  `file` line, so § 0 cannot loop on it.

Shape (ADR 0040). A rollout note's `shape:` (reconcile-rollout.py's _shape): `serial`, or `parallel` for no key,
`parallel` or anything else; a raw value other than empty, `parallel` or `serial` (case-folded) WARNs `<slug>:
unknown shape <v>: read as parallel`. The parallel check's rules and outcomes read parallel notes only (a serial
note is skipped before the same-repo test, so it never WARNs `no Project root line`), and a supersede never crosses
shapes. Serial notes are the root-level ones neither `done` nor `dropped` (serial_notes), with the same never-started,
incomplete and complete reads; a complete one is dropped with the ceremony WARN below.

Surfaces. Comparison is on canonical tokens (serial-chains.py's grammar: a `repo:<toplevel>//<path>` file or folder
token, or a bare `repo:<path>` covering its checkout) and literal, save its nested-checkout rule below: the
`--surface` values and each serial note's `surfaces:` (or a stuck chain's Queue cells, ADR 0060) are compared as
written; --repo, each `--checkout` and each parallel candidate's Project root go through `os.path.realpath`, then (all
but --checkout) the vault mapping (at or under the vault root: `vault` or `vault:<rel>`), else become the bare
`repo:<realpath>`. The vault root is the tasks dir's grandparent, used only when the tasks dir ends in `Work/Tasks`.
For a chain that works a checkout in place (ADR 0067 d4; a note with no `chain_copies:`, ADR 0067 d2), a chain's
checkouts are read too: turn(xs), the bare `repo:<key>` of each
`repo:` token (checkout_of); L(folders), the checkouts some Queue Launch-cell folders sit in (checkouts_of, the vault
and a folder in no checkout skipped); U(s) = turn(its unlanded rows' tokens) and L(those rows' folders), where it
still has work (a stuck chain's is empty: with no Leg open and nothing claimable it uses no index or HEAD, ADR 0060);
T(s) = turn(its next Leg's write set) and L(those rows' folders), where its next Leg works. Overlap
is serial-chains.py's `overlaps`,
with its nested-checkout rule (p33-3), in every mode (`--resume` and the released WARNs included): two `repo:` tokens
that meet only by containment are disjoint when both sit in git checkouts and the inner one's toplevel is not the
outer one's (a separate checkout nested by path, read from each path's nearest existing directory with `git rev-parse
--show-toplevel`); an outer path in no checkout still covers everything beneath it. A serial note with no
`surfaces:`, or with a token parse_token refuses, reads as `any` (its whole hold, scope `whole`), with `WARN: <slug>:
<why>: read as any`; a `--resume` still compares against its unlanded rows' own cells, `any` only when one of those
cells is empty or malformed too.

Every refusal of a run that would schedule (exit 3, `check` and `clone` alike, never a --resume re-check, which takes
nothing) also prints `this run would have taken: [[a]], [[b]]` as its last stderr line (ADR 0078 d7; would_take):
--tasks's names, else schedule step 1's open tasks on --project. None to take prints no line. Last, because a reader
of a refusal's first non-WARN line (estate-scan.py's clone blocker) reads who holds the repo.

Outcomes (parallel, the default), the first that applies (--after-none, schedule step 6's second read, changes some;
*After none*, below):
  1. A misfiled superseded note -> `file <slug> <path relative to the tasks dir>` (the first by slug), exit 0.
  2. Complete candidates are dropped with `WARN: <slug>: every task merged but its completion ceremony never
     ran (status <s>): run its ## Post-rollout steps — not counted as unfinished`, except a candidate in an
     interrupted pair or named by another candidate's `supersedes:` (never dropped, no ceremony WARN). The
     rest is U.
  2c (after 2b, below). With a non-empty project set: every candidate that is not this project's, in no interrupted
     pair and in no `supersedes:` link (it names no candidate, and none names it), and that shares this run's checkout
     -> `refuse <their slugs, sorted>`, exit 3, one stderr line each: `[[x]] (<label>; <state>) runs from <root>, which
     this run would share (its clone, or that clone's in-place twin): two projects' rollouts on one repo each take
     their own clone (ADR 0064): re-run /thread:schedule <this run's project | --tasks …>, whose § 0 resolves this
     project's clone`. Any other such candidate is dropped from U with `WARN: [[x]] (<label>; <state>) is another
     project's unfinished rollout on this repo, in its own clone <root>: both run, and Integration takes one merge at
     a time per origin (ADR 0064)`. So rules 3-5 count one unfinished rollout per repo and project. An empty project
     set (--tasks sharing no project) skips 2c: every candidate counts, the old one-per-repo rule.
  2b. Unfinished serial notes whose hold (above: a stuck chain's unlanded rows only) or U (none for a stuck chain)
     overlaps --repo's token (a live chain works its checkouts in place, so a parallel run rooted there would share
     their index and HEAD; one that overlaps only what a stuck chain released WARNs `WARN: [[s]] (<label>; <why>)
     released <token>, which this run claims: …` and is no hit) ->
     `refuse <their slugs, sorted>`, exit 3, one stderr line each: `[[s]] (<label>; <state>) is a serial chain working
     <token> in place, where this run would share its index and HEAD (ADR 0042): <remedy>`. A rollout clone's root
     never meets a chain in place (S13). The remedy names whose note it is: never started,
     run it (`/thread:execute [[slug]]` from its first row's launch) or stamp it `status: dropped`, which frees its
     tasks, an incomplete one with its incomplete line first; one that has run (a `## Leg log` counts), wait for it
     or /thread:status then /thread:repair. Then 2c (above). Else U empty -> `none`, exit 0.
  3. U is exactly one interrupted pair {P, N} and N is this project's: P or N not at protocol 5 -> `refuse P,N`
     (sorted), exit 3, old_protocol's line for each such note, with or without --regenerate; else with
     --regenerate `interrupted P N`, exit 0; without, `refuse P,N`, exit 3, and stderr says N is incomplete.
  4. U is one note X: not at protocol 5 -> `refuse X`, exit 3, old_protocol's line, ahead of every branch below.
     Eligible with --regenerate -> `supersede X`, exit 0 (an incomplete X WARNs that this
     run finishes it). This project's, not eligible (it has run and is not paused, or it is held), not incomplete
     and not pausing (`pause_requested`) -> `join X`, exit 0, with or without --regenerate
     (ADR 0078 d6: this run adds its tasks to X's queue in place, reconcile-rollout.py join; a join is no
     refusal, so it prints no `this run would have taken` line); with --regenerate it first WARNs `WARN:
     --regenerate not applied: [[X]] has run and is not paused (<why>), so this run joins its queue (ADR 0078
     d6): to supersede it, pause it first (execute § Pausing), then re-run with --regenerate`. A held X (p74-4)
     WARNs `WARN: [[X]] (<label>) has not started, but a lead holds it (<held>): this run joins its queue, and its
     lead starts the joined tasks (ADR 0078 d6, p74-4)` instead, and with --regenerate also `WARN: --regenerate not
     applied: [[X]] has not started, but a lead holds it (<held>), so this run joins its queue (ADR 0078 d6, p74-4):
     to supersede it, pause it first (execute § Pausing), then re-run with --regenerate`. Otherwise
     `refuse X`, exit 3, with the remedy for its case (incomplete: the
     incomplete line; eligible: re-run with --regenerate, and for one awaiting sign-off (below) the
     waiting tasks carry still gate-pending, or sign off, then /thread:execute; this project's, pausing: let
     it drain, then --regenerate once its `paused:` stamp lands, or /thread:status; another project's: wait, or
     /thread:status then /thread:repair; another project's
     awaiting sign-off: it waits only on Lachy's sign-off of its waiting tasks: sign off each gate, then
     /thread:execute (it runs them and closes), or /thread:repair to defer them, then /thread:execute
     closes it).
  5. Two or more -> `refuse <a>,<b>,…` (sorted), exit 3; stderr lists each with its project and state, the
     incomplete line for each pair among them and for each other incomplete note (another project's note:
     finish it with /thread:schedule <its project> --regenerate), old_protocol's line for each candidate not at
     protocol 5 (in place of its pair's or its own incomplete line), and /thread:repair for a candidate named
     by the `supersedes:` of a note that has run (which keeps that line and gets no old_protocol line).

After none (`check --after-none`, p65-3; schedule step 6's **Before the Write**, its only caller): the second read of
the parallel check, run with § 0's arguments as the last act before step 6 writes the note, once § 0 printed `none`.
§ 0's rule holds only at the moment it reads, and the Pre-flight, the confirm batch and the baseline's wait can take an
hour, so a note of this repo and project another run wrote in between is joined, never a second one written beside it.
The outcomes above, with these changes:
  1. No `file` line: each misfiled note WARNs `WARN: <slug>: superseded but filed at <rel>: the next § 0 files it
     (--after-none files nothing, p65-3)`, and the rules go on.
  3. After its not-5 refusal, the pair -> `refuse P,N`, exit 3, never `interrupted`, with or without --regenerate, with
     after_none_incomplete's line for N naming P.
  4. After its not-5 refusal (which still comes first), this project's X that is not incomplete, not paused and not
     pausing (running or never started; an Engine catch-up or a Lead hand-over reads unpaused, as above) -> `join X`,
     exit 0, with or without --regenerate, with `WARN: [[X]] (<label>; <state>) was written since § 0 read none: this
     run joins it and writes no note of its own (schedule step 6, p65-3)` and, with --regenerate, `WARN: --regenerate
     not applied: [[X]] was written since § 0 read none, so this run joins it, never supersedes it (p65-3)`; no
     would-take line. It never prints `supersede`. An incomplete X (any project's) -> `refuse X`, exit 3, with
     after_none_incomplete's line in place of the incomplete remedy.
  5. Each pair's and each other incomplete note's line is after_none_incomplete's.
after_none_incomplete's line: `[[X]] (<label>; <state>) was written since § 0 read none[ to supersede [[P]]] and is
incomplete (<why>): another /thread:schedule may still be writing it, so this run writes no second note beside it: re-run
/thread:schedule <this run's project | --tasks …> once that run has ended (its § 0 joins [[X]] once its lead has
started, or names the remedy for a note left incomplete); never /thread:execute [[X]] as written`: never finish_with's
--regenerate, which would supersede a note another run may still be writing. Unchanged: a paused or pausing X's remedy,
an awaiting-sign-off one's, rules 2, 2b and 2c, old_protocol's line and every would-take line. So stdout is only `none`,
`join <X>` or `refuse …`. With --shape serial or --resume it is exit 2 before anything loads.

Serial mode (`--shape serial`, one call per chain, its tokens as repeatable `--surface` and its checkouts, serial-
chains.py's chain `checkouts`, as repeatable `--checkout`): no `file`, `supersede` or `interrupted` outcome; with
--regenerate, `WARN: a serial run supersedes nothing (ADR 0040, p24-2): --regenerate ignored`. A live serial note is
never a hit (ADR 0067 d4: predicted claims order and wait, they never refuse a schedule). One of this run's own project
(its `projects:` meets the project set, as rule 2c reads it) is named whatever its surfaces (p63-5), since ADR 0074 d1
holds one chain per project only within a run: `WARN: [[s]] (<label>; <state>) is this project's live chain, and this
run writes a second one beside it: the two run in their own Legs, taking turns on any place they share (ADR 0074 d1
holds one chain per project only within a run); to keep one, <then>`, `<then>` `stamp [[s]] `status: dropped` and
schedule its open tasks with these in one run` for a never-started one, else `schedule these once [[s]] finishes`.
Then, for each one (any project), the first that applies: a --surface token overlapping its hold (above) WARNs `WARN: [[s]] (<label>; <state>) also
predicts <b>, which this chain predicts as <a>: they take turns on it by rank (ADR 0067 d4, d9)`
(a copy chain's done row holds its place until leg.py land puts it on the primary's default branch, so the one that goes
second begins with that work: ADR 0067 d3); one overlapping only
what a stuck one released WARNs as 2b does; else, when it works in place (no `chain_copies:`: the chain scheduled now
always gets its Chain copies at S5), turn(--surface) and --checkout meeting its U (a stuck
chain's is empty) WARN `WARN: [[s]] (<label>; <state>) works <checkout> in place too, with no Chain copy: the two work
it a chain at a time: the one that comes first (by rank: a chain that has begun before one that has not, then estate
rank, then the first to begin, else by slug) lands every unlanded row it has there
before the other begins a Leg in it`, as contend's checkout half makes them at Leg begin. Hits are every parallel candidate (root-level, unfinished, not complete, any project) whose
Project root's token overlaps a --surface or --checkout token (a missing Project root WARNs as above and is not
counted), so a chain that names no file in a checkout still refuses beside a parallel rollout rooted there
in place; a released parallel rollout is no hit, with `WARN: [[x]] (<label>; <why>) is released (ADR 0060): …`. Hits ->
`refuse <sorted>`, exit 3, one stderr line each naming the note, its project, its state, the overlapping pair and its
remedy; none -> `none`, exit 0. It reads notes (and a parallel candidate's Run record), and runs git only for the
nested-checkout rule and the launch folders' checkouts.

Resume mode (`--resume <slug>`, ADR 0060 d3, ADR 0067 d4; leg.py begin and status, and execute § 4.5's *Surface
re-check*): what a resuming rollout writes, as --surface tokens (serial: leg.py's write_set, ws(R)) or --repo's token
(parallel), against the others. The named note itself is skipped, and --project/--tasks are optional (they only set
`mine`). A parallel resume meets every other unfinished serial note's rows not yet done, their surfaces in any state
(never its whole claim, never its smoke rows, never a Chain copy's done row awaiting leg.py land: the parallel
rollout's clone integrates through origin, which that land never reaches, ADR 0067 d3): `[[<s>]] (<label>; <state>) holds `<token>` for an unlanded row, which this rollout
writes as `<token>` (ADR 0060): [[<slug>]] waits its turn: …`. A serial resume R reads its own chain through leg.py
first (a chain unreadable there is exit 2, so leg.py's re-check fails closed) and meets each other unfinished serial
note H by serial_waits: own(C) is a chain's unlanded rows' tokens (its rows not done, and in Chain copies its done
rows not yet landed: hold_of's `unlanded`, a set-aside row only what of its work stands, p71-2), smoke(C) = the
cells of the done rows on its next Leg's smoke list, R's only those ws(R) names, − own(C) (p71-2: ws(C) − own(C)
before, which read a set-aside row's released cell as smoke), the order key is leg.py's order_key, rank-led
(ADR 0067 d9: a chain that has begun before one that has not, a stamp that will not parse reading as never begun; then
its estate rank, a stamped chain before an unstamped one, a later pass first, the lower n first; then its first
`began:` stamp, or for a never-begun chain the earlier `captured:`; then the case-folded slug), and contend(X, Y) =
own(X) meets own(Y) or, unless both chains work in Chain copies (`chain_copies:` on both notes: they share no index or
HEAD, so they meet only file to file), T(X) meets U(Y). Between two copied chains a code file (a `repo:`-`repo:` pair)
meets at claim, by rank, while its holder has an open Leg (ADR 0067 d9; leg.py's *The rank*), so (M)'s file half and
(O)'s own-own meeting count only a pair where not both tokens are `repo:` (vault, `ext:` and `any` keep their begin
waits), and (O) gains its holder half: H has no open Leg, so it is not running and never waited on at claim, and the
code tokens of own(R) (serial-chains.py's rank_tokens) meet holding(H), its rows in progress and its done rows not yet
landed (hold_of's `holding`, the tokens claim reads), on a `repo:`-`repo:` pair. R waits on the first rule that applies: (M) H has an open Leg, and T(R) (with --checkout) meets OL(H),
T(H) and its open Leg folder's checkout: `[[H]] (…) holds `repo:<top>` with its open Leg <n>, where this chain's next
Leg works as `<a>` (ADR 0067 d4: a chain works it in place): [[R]] waits its turn: re-run once [[H]]'s Leg <n> closes`
(skipped when both work in Chain copies), or
ws(R) meets what that Leg writes (its write set and the next one's): `… with its open Leg <n>, which this chain writes
as `<a>` (ADR 0060): …`; (T) R itself has an open Leg (a take-over): only (M) applies; (O) H sorts before R and
contend(R, H): `[[H]] (…) holds `<b>` for an unlanded row and began first, which this chain writes as `<a>` (ADR 0067
d4): …`, `ranks above (estate rank <n>)` when the rank decides, `was scheduled first` for an earlier `captured:`, or
`comes first by slug (neither has begun)` or `(both began at the same stamp)` in place of `began first` when slug order
breaks a tie (leg.py's first_by), `<b>` `repo:<top>` for a checkout-level hit; the holder half's line reads `[[H]] (…)
holds `<b>` for an unlanded row and <first_by>, and has no open Leg to finish or land it, which this chain writes as
`<a>` (ADR 0067 d9): …` (H's row is own(H) until it is done and, in
Chain copies, until leg.py land puts it on its primary's default branch (ADR 0067 d3), so R begins with that work in its
copy: begin's fast-forward brings it, or the land it runs before its first claim); (Y) ADR 0060's yield, smoke(R)
meets own(H):
toward an H that sorts first always, toward a later H only when H is free (it waits on no chain, R included, by (M),
(O), a (Y) toward an earlier chain or an unreadable note) and no path from H back to R crosses a dependency
(serial_waits' leads_back, ADR 0090 d2; a chain stamped with an engine snapshot from before p71-1, legacy_engine with
HOLD_CYCLE_PROBE, keeps the old free test): today's line, `… holds `<token>` for an unlanded row, which
this chain writes as `<token>` (ADR 0060): …`. An unreadable H holds its whole claim against ws(R) and T(R), whatever
the order (fail closed). No surface cycle forms, for any number of chains (serial_waits says why): (O) and an
earlier-ward (Y) point down the order (the holder half included), a later-ward (Y) lands only on a free chain, and (M)
only on an open Leg. A dependency can still close one (a chain stuck only on a named wait on a row of a chain that
waits on it): it is named, never broken, as one more stderr line, `WARN: hold cycle: [[a]] → [[b]] → [[a]]: no wait
ends it (ADR 0090 d3)` (cycle_read over R's own hits; leg.py status reads it as `restart.cycle`), stdout and the exit
code unchanged. When R does not yield to a later H that is not free, R goes first, and H, once free, waits on R's open
Leg by (M)'s file half, or, two copied chains on a code file, at claim by rank (ADR 0067 d9). ADR 0060's yield is
decided here, at begin, ahead of rank: rank orders only the claims after begin.
A serial resume then meets every unfinished, not complete parallel rollout's Project root that ws(R) or T(R) meets,
unless parallel_hold reads it released, or idle (nothing running, integrating or awaiting Integration) and paused
(`paused:` or `pause_requested`) or with an open halt in its Run record: a call still in flight after a halt or in a
pause's drain writes the root, so a rollout with one holds it (`… holds `<token>`, its Project root, …`). An idle surface
wait holds nothing against a chain that reads the marker (parallel_hold's release: it launches nothing until its own
check passes, and its check waits on that chain, so no cycle forms). The legacy reader rule (P41-3): a resuming chain
stamped with an engine snapshot from before P41-3 (legacy_engine: its snapshot's unfinished-rollout.py lacks the text
`--surface-wait`, SURFACE_WAIT_PROBE, or will not read) reads each parallel rollout by the old rule (parallel_hold's
marker=False), as its own begin does, so no reader frees a chain its own begin would refuse. The same legacy rule for
p71-2: a resuming chain stamped with an engine snapshot from before p71-2 (its snapshot's unfinished-rollout.py lacks
the text `byCell`, ASIDE_HOLD_PROBE) reads every chain's set-aside rows by their whole cells, as its own begin does
(serial_resume_hits' old_cells). Every line keeps `holds `<token>``, which leg.py reads. A parallel resume (ADR 0064, clone_holders) also meets another project's
parallel rollout in its own clone: one
that is unfinished, not complete and has run (not never started), in no `supersedes:` link with this note, whose
Project root's checkout is --repo's, and that wins the tie (this rollout has not run, or the other's Run record began
earlier, its first line's ts; ties and unreadable records break by slug order): ``[[x]] (<label>; <state>) holds
`repo:<clone>`, its Project root, which this rollout writes as `repo:<clone>` (ADR 0064): [[me]] waits its turn: two
projects' rollouts never share a clone: /thread:schedule <me's project> --regenerate moves it to its own clone``; with
no --project or --tasks (execute's call), `mine` is the resuming note's own `projects:`. None -> `none`, exit 0. No `file`, `supersede` or `interrupted` outcome, and --regenerate WARNs and is ignored.
Whoever released a place yields it to a chain free to run, so a chain scheduled on a stuck chain's released place
never waits on that chain for it (nor for their checkout: a stuck chain works none), only for a place it still holds.
Like the serial check, it runs git only for the nested-checkout rule and the launch folders' checkouts.

    hold --rollout <slug> [--tasks-dir <dir>]

`hold` (read-only, for /thread:status § 4 and § 5): one JSON line, keys in this order: {"rollout", "shape", "scope",
"why", "held", "released"}, and a serial note's `rows` last, tokens in canonical text. Serial: scope `whole` or
`stuck`, the hold above, and `rows` each unlanded row's {slug, state, holds, holdsWhy} (what it holds: a set-aside
row's standing work with its holdsWhy, p71-2; holdsWhy null for a row that holds its cell). Parallel: scope
`released` (held [], released [its root's token]) or `whole` (held [its root's token]), why parallel_hold's. A done or
dropped note, a complete one, or a parallel one with no Project root: scope `none`, held []. WARN lines go to stderr.
Exit 2 (no stdout, one `unfinished-rollout:` line): no note at `<tasks dir>/<slug>.md`, or a script unloadable.

    clone --repo <Local:> --project <name|slug> [--tasks <a,b>] [--tasks-dir <dir>]

`clone` (ADR 0064; schedule § 0 step 3, estate-scan.py per declaring project): which rollout clone this project's
parallel rollout on --repo's repo runs from, read-only. stdout is one line: `default` or `project <slug>` (exit 0), or
`refuse <slugs, sorted>` (exit 3, one stderr line per taker). Exit 2 (no stdout, one `unfinished-rollout:` line): --repo
missing or not in git, the tasks dir missing, or the P probe unable to run (its exit 2 or 5, with its stderr line).
Terms: T is the realpath of --repo's git toplevel; when `self-rollout-check.sh --in-place T` exits 0 (Local: is itself a
clone) it prints `default` with a WARN, and stops. The slug is project_slug(--project) (estate-dispatch.py's rule,
restated: NFKD to ASCII, lower-cased, apostrophes deleted, other runs `-`, trimmed). P is defined when the slug is
non-empty, not `rollout` and not ending in `-rollout` (else `WARN: project slug <s> takes no clone of its own …`). D is
`<T>-rollout`, P `<T>-<slug>-rollout`. Candidates: check's unfinished parallel candidates on the same repo, complete ones
dropped, whose Project root exists; a candidate's checkout is its root's toplevel; it is mine when project_slug of any of
its `projects:` equals the slug. Another project's candidate blocks clone X when its checkout is X, or is T (a legacy
in-place rollout blocks every clone). Rules, in order:
  1. Reuse by recorded root: this project's candidates rooted in rollout clones of T (siblings `<base(T)>-rollout` or
     `<base(T)>-<x>-rollout` whose `--in-place` twin is T). One clone K, no other project's candidate blocking it:
     `default` for D, else `project <x>` (x parsed from K's name). Two or more: refuse, naming each. K blocked: a WARN,
     then rule 2.
  2. D not blocked: `default`.
  3. P defined, not blocked, and not colliding: `project <slug>`. P collides when one read-only probe, `bash
     self-rollout-check.sh --resolve <--repo> <slug>` (run only here), exits 3; 0 and 4 mean usable or absent (P need
     not exist).
  4. Otherwise `refuse <taker slugs, sorted>`: one stderr line per taker, `[[x]] (<label>; <state>) runs from <clone>:
     …`, then a colliding P's probe line verbatim, then the remedy (wait for one to finish, or /thread:status then
     /thread:repair).

    branches --repo <path> --tasks <slug,...> [--tasks-dir <dir>]

`branches` (ADR 0064; schedule step 5's Branch check), read-only: each named task's engine branch, `audit-fix/<shortAlias
(slug)>` (short_alias: a leading `<project>-` dropped; lead-integrate.py's branch_of), against the unlanded tasks (queued,
running, awaiting Integration, integrating or set aside) of every unfinished parallel rollout on the same repo, a task
of a named slug excepted (the same task, carried), and against the earlier named tasks. One line per collision, `collide
<slug> <branch> [[<rollout>]] [[<task>]]` (`-` in the rollout's place for an earlier named task), else `none`; exit 0, or
2 on a usage error (no line). A named task whose note name is not a slug (project_slug would change it: spaces,
capitals, `_`, `.`) is checked for nothing else and gets one `unslug [[<task>]] <its project_slug>` line, the slug to
rename the note to, in its place in the order; `-` stands in the slug's place when the name folds to an empty slug (no
ASCII letter or digit: an all-CJK or emoji-only title), meaning no slug to offer: choose a slug name. The reasons
differ by class. A space, or another character git refuses in a branch name, breaks the engine's branch, and a refused
branch never arms its task window (the 2026-11-02 halt, p47-6). Capitals, `_` and `.` make a branch git takes; they
are refused because schedule queues only a note whose name is already a project slug (p47-6's non-slug rule), not
because git refuses them.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py running [--tasks-dir <dir>]

`running` answers primary-hold.sh (ADR 0031 says why): a live rollout note tagged `rollout` at the protocol
the schedule template writes, neither `done` nor `dropped`, not `paused:`, started (reconcile-rollout.py's
approved_unrun is false: never_started, widened for an approved queue whose only marks are the Stage's ended room stops)
and with no `engine_snapshot:` stamp is RUNNING. A stamped note runs on its own Engine
snapshot, never on the Primary checkout, so it holds nothing (ADR 0043; skills/_shared/engine-snapshot.md); only a
rollout scheduled before P29 (or on a version-cache install) still does, until its next Reinstate or Leg begin stamps
it. Nor is a serial note whose chain ADR 0060 decision 1 reads as stuck (leg.py's chain_read state `stuck`) with no
Queue row `running`: it has no Leg open and uses no index or HEAD, so it holds nothing on the Primary checkout (ADR
0066's 2026-11-05 amendment); a stuck chain with a row in progress, or a stuck parallel rollout, still runs. A chain
leg.py cannot read (leg.py will not load, or chain_read raises) is counted as running, with `WARN: <slug>: its chain is
unreadable (<why>): counted as running` on stderr. stdout: `running <slug>` per rollout,
sorted, or `none` (a missing tasks dir included); exit 0.

Surface wait (`check --shape parallel --repo <path> --resume <slug> --surface-wait --running <slugs>`, P41-3; execute
§ 4.5 *Surface re-check*, its only caller): the resume check above, which owns the rollout's surface-wait marker,
~/.config/thread/leases/<slug>.surface-wait.json (reconcile-rollout.py's _surface_wait_path; only this check writes
and deletes it). --running is required (the lead's live task-call and seeded-revise slugs, comma-separated, `""` when
none): without it, or with --surface-wait off a parallel --resume, or --running without --surface-wait, exit 2 before
anything loads, the marker untouched. Its run order (surface_wait_check): validate the flags; load reconcile-rollout.py;
check's own validation; resolve, read the old `since`, delete the marker (a delete that fails is exit 2); arm the deadline
($THREAD_SURFACE_CHECK_DEADLINE, default 240 s; SIGALRM, SurfaceDeadline); compute; disarm, then write and exit. A
refusal is exit 3 and writes the marker {rollout, written_at, since, why `[[<first>]] writes <token>`, holders, live},
`since` carried over from a standing marker, `live` --running's entries as `next --running` reads them (a wikilink
stripped to its slug, lowercased); a run its deadline cut is exit 4, stdout `unanswered`, and writes it with why
`surface re-check unanswered after <d> s`; a pass is exit 0, `none`, the marker gone. Exit 5: a refusal while a serial
chain on an engine snapshot from before P41-3 (legacy_engine) reaches the root (legacy_reach: every place a Leg it may
still begin can reach, erring wide), since such a chain reads no surface wait: no marker, the refuse line and holder
lines, then one `legacy: [[<c>]]: <why>: it reads no surface wait, so this rollout halts as before P41-3 (ADR 0043, ADR
0060 d5)` line per such chain; execute halts on it as before. A marker it cannot write is exit 2.

Output (check). stdout is exactly one line on exit 0, 3, 4 and 5: `none` | `supersede <slug>` | `interrupted <prior-slug>
<new-slug>` | `file <slug> <relpath>` | `join <slug>` (exit 0, outcome 4: this project's running rollout, joined; with
--regenerate, its `--regenerate not applied` WARN on stderr) | `refuse <slug>[,<slug>…]` | `unanswered` (exit 4,
--surface-wait only). Slugs are filename stems; an unfinished
note is root-only, so `<tasks dir>/<slug>.md` is exact. `WARN:` lines go only to stderr and never change
stdout or the exit code. Exit 2 prints no stdout and one `unfinished-rollout:` stderr line: a missing or
non-directory --repo, --repo with serial or --surface or --checkout with parallel, no --surface with serial,
--after-none with --shape serial or --resume, a
--surface token parse_token refuses, a relative --checkout, neither or both of --project/--tasks (both, with
--resume), a --tasks note not found, a --resume naming no note directly in the tasks dir, a serial --resume whose
chain leg.py cannot read, a missing tasks dir, reconcile-rollout.py, serial-chains.py or (once an unfinished serial
note is read) leg.py unloadable, or (*Surface wait*) a bad --surface-wait or --running and a marker it cannot write or
delete.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py pickups --repo <path> --tasks <slug,...>
        [--misfit <slug>=<why>]... [--tasks-dir <dir>]

`pickups` is schedule § 1.2's Pickup sweep (ADR 0057 d1), run only on a standalone parallel `--tasks` run: which other
open tasks on the same repo may join the named candidates. It reads notes and runs one `git remote get-url origin` for
--repo and one per distinct `## Launch` repo path (memoised), read-only; it writes nothing. The agent judges fit only
on the slugs in `join[]`, re-runs with `--misfit <slug>=<why>` for the misfits, and judges only the newly joined slugs,
until no slug joins unjudged. Rules, in order:
- Pool: each note directly in the tasks dir (never Archive/**), parsed as reconcile-rollout.py's Note, tagged `task`
  and neither `rollout` nor `decisions`, at `status: open`, not one of --tasks, whose `rollout:` links no live rollout
  (reconcile-rollout.py's _live_rollout, schedule step 1's skip rule), and whose normalised `projects:` meet the run's
  project set: the intersection of the --tasks notes' projects, as `check` builds it (each found root-first, then under
  Archive/). An empty set WARNs `the named tasks share no project: the pickup pool is empty`, and the pool is empty.
- Order: `priority:` weight descending (reconcile-rollout.py's PRIORITY_WEIGHTS; missing or unknown reads normal,
  `none` weighs 0), then `phase:` read as a finite float ascending (missing, empty or unparseable, `p30` or `30a`,
  sorts last; never _phase_sort, which raises on those), then the case-folded slug. `order` prints it, counted tasks
  left out.
- Repo rule: the first list line under `## Launch` holding `**Repo:**`; its value is the first backtick span after
  the label, else the first whitespace token, `~` expanded and a trailing `/` dropped. No such line, or an empty
  value: counted as `no ## Launch repo`, never read further. A path that is no directory here: left, `## Launch repo
  <p> is missing here: its origin is unread` (<p> as written). The same repo: its realpath is --repo's, or both
  origins read and are equal once normalised (serial-chains.py's norm_origin). Otherwise counted as `another repo`.
  With no origin for --repo, `WARN: --repo <p> is not a git repo with an origin here: only paths are compared`, and
  no task origin is read. `counted` is two integers and names nothing: a counted task appears in no other list, and
  is outside every rule below (a dependency on one is a dependency outside the pool). A task he filed with no `**Repo:**`
  value is not counted but left by the Filed rule, since it may be this repo's; one on another repo is counted like any
  other.
- Filed rule (p83-1, Chorus ADR 0129 rulings 27 to 30): a task he filed (filed_by_him(): `filed_by: lachy`, quotes and
  case dropped; any other value is no marker) is left, never joined, ahead of the Repo rule's missing path and of every
  rule below, `you filed it, so it waits until you pick this project up` (FILED_WHY). An orient he is present for, or
  his own words naming it, takes the marker off (estate-dispatch.py place).
- Take-out rule (p39-21, ADR 0070 d6): a task carrying `taken_out_next:` is left, never joined: `rewrite` (taken out
  twice) `taken out twice: marked for a rewrite (taken_out_next: rewrite), which the next Shaping session writes
  first`, any other value `taken out <n> times: it waits on your ruling (taken_out_next: <v>)`.
- Gate rule: gated_inputs.py's `sweep(body_of(text))`; the first kind hit, spend then credential then irreversible,
  leaves the task, `gated: <kind> "<word>"` (<word> the first of that kind's list among its hits, so "usage credits"
  reads `credits`). No hit is ever dismissed here.
- Misfits: each --misfit leaves its task with its why. One naming no pool task, or not `slug=why`, is exit 2.
- Dependencies: reconcile-rollout.py's _dep_entries, each followed through _fold_unit to its unit. A dependency is
  satisfied when _dep_status reads it landed, or when its unit is a candidate or joins. A pool task on a dependency
  cycle (through unlanded dependencies whose units are pool tasks) is left, `a dependency cycle with [[x]]`.
  - Needed: the pool tasks reachable from the candidates through unlanded dependencies whose unit is a pool task,
    transitively, never through a task that is left. They are uncapped and join, `needed by [[t]]`, unless left. A
    needed task with an unlanded dependency whose unit is outside the candidates and the pool, or is a left pool task,
    is left, `depends on [[x]] (<why>)`, to a fixpoint (a needed task left stops needing what only it needed).
  - Extras: every other pool task, in order. Each takes its closure D(t): t plus its unlanded pool dependencies not
    yet joined, transitively. A member that is left, or a dependency outside the candidates, the pool and the landed
    set, leaves t, `depends on [[x]] (<why>)`. Otherwise, when the extras joined so far plus |D(t)| is at most the
    cap (5), all of D(t) joins: t `open on [[<project>]] on this repo, priority <p>`, each pulled-in dependency
    `needed by [[t]]`, every one counted against the cap; else t goes to `beyond`.
  - Warnings: a candidate or a joined needed task whose dependency's unit is a pool task left alone.
stdout is one JSON line, keys in this order: {"projects": [<normalised>], "order": [<slug>], "join": [{"slug", "kind":
"needed"|"extra", "why"}], "needed": [<slug>], "left": [{"slug", "why"}], "counted": {"another repo": n, "no ## Launch
repo": n}, "beyond": [<slug>], "warnings": [{"task", "dep", "why"}], "cap": 5}; `needed` is the joined needed slugs,
`left` is in order. `WARN:` lines go to stderr. Exit 2 prints no stdout and one `unfinished-rollout:` line: a missing
--repo or tasks dir, a --tasks note not found, a bad --misfit, or reconcile-rollout.py, serial-chains.py or
gated_inputs.py unloadable (gated_inputs.py is loaded by pickups only).

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py unstarted --rollout <slug>
        [--handoffs <dir>]... [--tasks-dir <dir>]

`unstarted` answers close step 2's **Rollouts this session wrote.** for a note with no unwithdrawn handover (ADR 0057
d5): whether the rollout still needs its lead started. Close step 2's **Stale launch.** also runs it, with no
--handoffs, on each pending launch doc's `launches:` value: `closed`, or `started` with the doc 24 h old under the
peer guard, makes that doc stale (ADR 0057 d4). It reads the note (root-first, then under Archive/), its linked
tasks, the Run record (run_record.py's record_path for the slug; an unreadable record reads as none) and the `*.md`
directly in each --handoffs dir; it writes nothing and runs no git. It prints one line, the first that applies:
  closed <slug> (<status>|archived)     the root note is `done` or `dropped`, or the note sits only under Archive/
  serial <slug> (start: unattended)     `shape: serial` stamped `start: unattended` (P44-4), at any Leg: the stamp is
                                        never cleared while the chain is unfinished, so a chain that has already run
                                        reads so too. Its Legs start from the Waiting list on the Chorus Stage; this
                                        line says nothing of whether `waiting` lists it now (a Leg session or a manual
                                        hand-over keeps it off). No handoff is made for it. Never the parallel
                                        `stamped` line below, so a reader that accepts `stamped <slug> (start:
                                        unattended)` (backlog.md § B6 answer 6's supersede) never takes a chain.
  serial <slug>                         any other `shape: serial` note: no handoff is made for it (on the Chorus Stage
                                        its writer lists it; off it, Leg 1 is a paste-ready prompt)
  started <slug> (<why>)                reconcile-rollout.py's approved_unrun is false
  started <slug> (a lead entered <ts>)  the Run record holds a `kind: lead-entry` line (a lead waiting on `hold_until`
                                        stamps no `owner:`); <ts> is the first one's
  stamped <slug> (start: unattended|started_unattended: <v>)   the Chorus Stage starts it (Start when ready)
  incomplete <slug> (<why>)             reconcile-rollout.py's incomplete
  launched <slug> <path> (<status>)     a handoff doc whose front-matter `launches:` names the slug (a wikilink
                                        stripped, case-folded), the first by sorted path; <status> its `status:`
  unstarted <slug> <Project root>       none of the above: no lead has started it
Exit 0, or 2 (no stdout, one `unfinished-rollout:` line) when no note is found, on a usage error, or when
reconcile-rollout.py or run_record.py will not load.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py awaited [--rollout <slug>]...
        [--task <slug>]... [--tasks-dir <dir>]

`awaited` answers close step 2's and next step 1's **Tasks a wait names.** (ADR 0082): whether anything is building
each task a wait names. The awaited tasks are each --task, as given (the waits the session read in THREAD.md or the
conversation), then, per --rollout (a paused rollout the session leads or its THREAD.md names), each wait its
`## Pause log` states and every `depends-on:` / `blocked-by:` entry (reconcile-rollout.py's _dep_entries) of its linked
tasks that have not landed. A Pause log entry (a list item with its continuation lines) states a wait only by a
wikilink a wait phrase introduces (reconcile-rollout.py's WAIT_PHRASE_RE, the rule's one copy, p57-4: `until [[x]]`,
`once [[x]]`, `waits on [[x]]`, `waiting for [[x]]`,
a run of links joined by `,`, `&`, `and` or `or` included), so the engine's own lines (a sign-off's `awaiting
sign-off: [[a]] (gate-pending)`, a hard pause's in-flight calls) name no wait. A --rollout's own queue is never a wait:
the rollout itself, one of its linked tasks, or a name a fold tombstone resolves to one of them (a tombstone carries no
`rollout:`, schedule step 4.5), and nor is a task its `## Notes` records as `repair: [[<slug>]] deferred` (repair § 5:
his decline, which a later read must not undo). Each is followed through a fold tombstone to the unit that lands it
(_fold_unit), and named once (case-folded), in that order. It reads notes only (one walk of the tasks dir); it writes
nothing and runs no git and no gh. One line per awaited task, the first that applies, `<slug>` the unit's:
  missing <slug>                        no note at the root or under Archive/
  rollout <slug>                        a note tagged `rollout`: close step 2's **Rollouts this session wrote.** reads
                                        a wait on a rollout, never this verb
  landed <slug> (<status>)              reconcile-rollout.py's _landed (done, a carried fix, an approved read-only task)
  scheduled <slug> [[<rollout>]]        its `rollout:` links a live rollout note (schedule step 1's rule,
                                        _live_rollout); ` (paused)` is appended when that rollout carries `paused:`
  building <slug> (status: in_progress) in no live rollout, but `in_progress` (vault-grammar § Statuses: lower-cased,
                                        `-` read as `_`): a session holds it by hand
  held <slug> (hold_until: <pr>)        its frontmatter carries `hold_until:` (vault-grammar § Hold until), read with no
                                        gh call; one with no readable pr reads `(hold_until unreadable: <why>)`
  held <slug> (status: <status>)        any status but `open` (`review`, `blocked`, `parked`, `dropped`, … ; `none`
                                        when it has none)
  held <slug> (archived)                `open`, but not directly in the tasks dir (under Archive/): schedule step 1
                                        never takes it
  held <slug> (not a task)              `open`, but its `tags:` lack `task` (a phase note, a reference note): schedule
                                        step 1 never takes it
  held <slug> (a decisions task)        `open`, but tagged `decisions` (ADR 0037 d5: Lachy decides it at the
                                        Reflection Routine, so schedule step 1 never takes it)
  held <slug> (you filed it, so it waits until you pick this project up)   one that would read `unstarted`, but he filed
                                        it (the Filed rule above, p83-1): nobody starts it but at his word
  held <slug> (<why>)                   one that would read `unstarted`, held by a --rollout's held wait: the latest
                                        wait its `## Pause log` states for the unit carries `(held: <why>)` right
                                        after the link (close step 4's held form, `waits on [[<slug>]] (held: not
                                        yet)`, which close sub-step 7.11 writes there); a later plain wait lifts it
  unstarted <slug> (<Project>)          `open`, directly in the tasks dir, tagged `task` and not `decisions`, in no live
                                        rollout, with no hold: schedule step 1 would take it and nothing is building
                                        it; <Project> is its `projects:` names, comma-joined, or `no project`
Exit 0 (no lines when nothing is awaited), or 2 (no stdout, one `unfinished-rollout:` line) on a usage error (neither
--rollout nor --task), no tasks dir, a --rollout with no note or an unreadable one, or reconcile-rollout.py unloadable.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py waiting [--now <iso>] [--tasks-dir <dir>]

`waiting` answers ADR 0076 d3's *which chain starts next* for the whole estate (CONTEXT.md **Waiting list**), read-only,
for the Chorus Stage and a terminal alike. It runs in one process, never a child per chain (begin's per-chain surface
re-check, a child each, is what timed out under the 2026-11-06 start-up herd): one walk of the tasks dir (p41-2), one
leg.py read per serial note (chain_read_of), and begin's re-check run in-process per listed chain (serial_resume_hits, the
one copy `check --resume` runs too). It writes nothing and runs git only as the re-check does, and as its held-on read
(below) does: rollout-settings.py's resolve, loaded in-process for a serial spend gate's standing read, reads a Project
root's origin (one `git remote get-url origin`) when the rollout names one and rollouts.toml holds a repo table; that
read also loads gated_inputs.py, never lead-integrate.py. --now (an ISO time; a
naive one reads local) is the clock for the Capacity, Away and lease reads and for each chain's read (chain_read_of's
ctx: a row's `scheduled:` hold, p60-5, and the past peaks a Weight reads); default the clock's now.
- On the list: each root-level serial note neither done nor dropped (one whose rows are all merged too: serial_notes
  drops it with the ceremony WARN, yet its Complete Leg still waits for a place) stamped `start: unattended`
  (reconcile-rollout.py's _start_unattended) whose chain and hold leg.py reads (an unreadable one is WARNed by
  serial_notes and left off, as begin's re-check would fail closed on it), and that has no Leg session and no stop
  needing Lachy: its chain state (leg.py's chain_read) is `not-started`, `ready`, `awaiting-successor` or
  `completable` (leg.py's WAITING_STATES), so never `paused`, `halted`, `restarting`, `live`, `stopped`, `stalled`,
  `stuck`, `idle` (until its earliest `scheduled:` date, p60-5), `incomplete`, `empty` (every row deferred out, ADR
  0090 d4), `superseded`, `complete` or `dropped`, but `restarting` on repair's `restart: Leg N listed`
  (P44-4); a chain stuck only on named waits (its hold's `onlyWaits`, ADR 0090 d1) is listed again by itself once
  what they wait on lands and its next Leg's plan is no longer `stuck`; it has no Leg session (leg.py's leg_session_of: an open Leg, a standing restart `pending` or `started`, a
  last Leg closed with a handoff and no hand-over line yet, `closing Leg N`, or a last Leg handed off to a `started`
  session that has not begun, one whose begin waited included, since begin writes nothing on a begin wait: P41-3); it
  has no manual hand-over standing; and leg.py's restart_of, from the contention-free plan for its next Leg, is a
  finish, claim, wait, review or complete with no blockedBy (a missing or malformed `chain_copies:`, or a missing Chain copy,
  keeps it off).
  An open Leg whose Leg lease reads lapsed at --now (leg.py's open_leg_lapsed, the room's rule below) is no Leg
  session: its `live` chain is listed, its prompt restart_of's `--take-over` form, so the Stage restarts it (P36-15),
  unless a room stop marked that lease (`room_stop`, kept by every later write until a begin drops it: the parked Leg
  waits for the Stage's re-send, off the list).
  leg.py's waiting_listed is this rule's one copy, which begin's begin wait, status and handed read too (their
  `listed`). By the hand-over (ADR 0076 d4 as P44-4 amends it): `hand-over: listed` is on the list, for its next Leg;
  a manual hand-over is off it, since its paste-ready prompt is its one start path, until a Leg begins or repair writes
  `restart: Leg N listed`; a closing Leg is a Leg session, so its successor never opens while its close-outs land.
- Order: leg.py's order_key (rank-led, ADR 0067 d9: a chain that has begun before one that has not, then the estate
  rank, then the first to begin or the earlier `captured:`, then the slug). `rank` is the chain's 1-based place.
- Hold cycle (ADR 0090 d3; CONTEXT.md **Hold cycle**): a listed chain on a hold cycle carries `cycle`, the cycle's
  chains in cycle order (cycle_read over this list's own holders: an edge from each listed chain to each serial chain
  among its holders, and from each `onlyWaits` chain to each other unfinished serial chain its `waits` name; a cycle
  needs one edge of each kind and every edge of the second kind's source waiting only on chains of the cycle), so
  no wait ends it; the key is absent on every other row. A read that fails, or a search past its step budget
  (CYCLE_STEPS), names none, with one WARN.
- Held (ADR 0076 d2): `held_by` is the first holder, by case-folded slug, that begin's surface re-check would name for
  its next Leg's write set (leg.py's write_set, as surface_recheck passes it, no --checkout): another serial chain by
  serial_waits (over serial_notes, so a chain whose rows are all merged holds nothing), or a parallel rollout's Project
  root that write set or its checkouts meet (a parallel rollout idle in a surface wait holds none, P41-3, unless the
  chain runs an engine snapshot from before P41-3: serial_resume_hits' legacy reader rule); else null (an empty write
  set, a Complete Leg's, is never held). A stuck chain's set-aside row holds only what of its work still stands, so a
  chain on its other files is not held by it (p71-2), unless the listed chain runs an engine snapshot from before
  p71-2, which reads it by the old rule. A held chain keeps its place and is passed over.
- Held on (p71-3, ADR 0090 § p71-3): a passed-over row (`held_by` set) says whose stop holds it, `held_on` (`him` |
  `system`), and since when, `held_since` (a `needs-you` since, below, or null); a row with `held_by` null carries
  neither key. Each holder H of the row gives stops to a pool by the first rule that fits (held_reading):
  1. H is working, its slug (case-folded) among the Leg sessions or the running Rollout tasks the room counts: none.
     That hold ends when its work lands, and a stop of H's that still stands is read then.
  2. H is a serial chain whose hold reads (serial_notes' `rows`): the place H's own line names (`holds `<token>``,
     HELD_TOKEN_RE), the rows of H whose `holds` list it (both sides through parse_token), and, followed with a seen
     set, each row of H one of those waits on (hold_of's `waits`); then their `gate` and `set-aside` items, and the
     standing named-wait line (`set aside [[row]] (open)`, by the serial standing rule below, read as the system's) of
     each such row `waits` still names. A row of H that holds nothing (a never-begun set-aside) never reaches it,
     unless the listed chain runs an engine snapshot from before p71-2 (legacy_engine with ASIDE_HOLD_PROBE, as
     serial_resume_hits' old_cells): that chain reads each row of H by its whole cell, so a row holds the place when its
     `holds` or its whole cell (hold_of's `surfaces`) lists it, and the hold and its stops are read by one rule.
  3. H is a parallel rollout: its merge holds and its hand-over item. Never its gates or set-asides: a rollout whose
     remaining work is all set aside releases its Project root (parallel_hold's `nothing can start` halt, or a
     sign-off pause), so those stops never keep that hold, and the pass reads none of them.
  4. Anything else: none (an unreadable chain, a line that names no token, or a token no row holds: a checkout's turn,
     or an open Leg's write set).
  The stops are `needs-you`'s own (rollout_items, then apply_marks), read once and only when some holder of a
  passed-over row is not working, with no gh and no gate or set-aside of a parallel rollout (rollout_needs' `held`):
  `waiting` reads no `hold_until` stop, so a mark on one never reaches it, and never loads lead-integrate.py. `held_on`
  is `him` when any pooled stop is his, else `system`; `held_since` the earliest readable since of the
  stops that decide it (the his ones when `him`, else every pooled stop and line), else null. It errs toward
  `system`, never toward `him`: a his stop left out here is still an item, counted under `his`, on `needs-you`. A
  read that raises (a loader's exit included) leaves both keys off every row, with one `WARN: the held-on read failed
  (<type>: <words>): held_since and held_on are not printed`, exit 0; the pass's own WARNs are dropped.
- Room: the Mac-wide cap in force (reconcile-rollout.py's _capacity_state over capacity.py's read, then _cap_in_force:
  a fresh Capacity's C, else the Trickle, or the Away cap while Away; `cap` {n, by: capacity | trickle | away cap, why:
  the Capacity reading's why when it fell back, or its `maxWhy` when the reading is fresh but capacity_max will not
  resolve, else null}) less `running`: the Mac-wide running Rollout tasks (_running_by_rollout, leases read at --now,
  Leg claims never; under a rollout's surface-wait marker only its calls in flight, reconcile-rollout.py's
  _counted_tasks) plus every root serial note's Leg session, done and dropped ones aside (a Leg counts from its
  start, ADR 0076 d3: leg.py's leg_session_of, an open Leg, a standing restart `pending` or `started`, a closing Leg,
  or a last Leg handed off to a `started` session, one whose begin waited included; a listed restart holds no place),
  floored at 0. An open Leg whose Leg lease reads lapsed at --now (_Leases' Leg rule, the Capacity count's: 90 min
  after its last write, 180 for a waiting one) holds no place: its session died without `leg.py close`, and counting
  it would leave the room 0 until a repair; no lease file, or an unreadable one, still counts. A closing Leg counts
  until LEG_LEASE_LAPSE (90 min) after its `closed:` stamp (close deletes its lease; an unparseable stamp counts), so
  one that died inside /thread:close frees the room, though its chain stays off the list until repair lists it.
  While the budget admits (p57-6, ADR 0083 d4; reconcile-rollout.py's _budget_on: a fresh reading in force carrying a
  well-typed `budget`) the room reads what a Leg's claim is admitted by: the count is capacity_max (_count_cap, its
  `max`) less `running`, and the room also holds the budget less the Weights running (_weights_of over the same
  counts: each parallel task at its rollout's latest slot-taken Weight, each Leg session's chain at its claims times its
  Leg lease's `weight`, a session alone at the built-in), so it is at most as many places as that leaves at
  WEIGHT_BUILT_IN each (a begun Leg's session weighs the built-in), and at least 1 on a Mac with nothing running while
  the count has a place (one task always fits, DfL 11). `cap` still reports C as `n`. No budget, or a stale, unreadable
  or missing reading: the room above, exactly.
- Leads (p55-5, ADR 0085 d5; CONTEXT.md **Lead hand-over**): a parallel rollout whose lead handed over waits for a
  fresh lead, never a Leg, so it is its own list, `leads`, never a `waiting` row (the Stage starts every `waiting` row
  as a Leg). Listed: each root parallel note neither done, dropped nor superseded with `paused:`, `paused_for:
  hand-over` and `start: unattended` (stamp-start --hand-over's listing) and a Project root, that no fresh lead has
  opened: rr._hand_over_opened, a `lead-entry` after the record's open `paused` line whose session is not the handing
  session's (a lead-entry of the handing session, its Watchdog resume or his paste, is ignored, so it stays listed
  while clear-pause refuses that session). An unreadable record reads not opened, with a WARN. Each row {slug, cwd
  (the Project root), title (`Lead hand-over: <slug>`), prompt (`/thread:execute [[<slug>]]`, plus ` --gated` when
  the listing logged it), harness (`claude`), since (its `paused:`)}, in `since` order, then slug. Opening one is the
  Chorus Stage's (ADR 0085 d11): a row it opened must not be opened twice before it drops.
  Listed too (p72-11, ADR 0090 § p72-11; halted_startable): each root parallel note neither done, dropped nor
  superseded, stamped `start: unattended`, with a Project root, that halted with nothing it could start and now has a
  task a fresh lead can start: no `paused:` or `pause_requested` (so it is never a hand-over row as well), no rollout
  `hold_until`, its Run record's last open stop a `halt` whose reason starts `nothing can start` (parallel_hold's
  reading), and a queued linked task with every dependency landed (_dep_status), no future `scheduled:` at --now and
  no `hold_until` (its gh is never asked: a hold keeps the row off). Its row has title `Halted rollout: <slug>`, the
  plain prompt, since the halt line's ts, and one more key, `kind` (`halt`), which no hand-over row carries. A
  `lead-entry` after the halt drops it. An unreadable record lists nothing, with a WARN: the halt is only there. No
  verb of this repo stamps a note that has halted, and the Stage passes such a row over until its half is built.
stdout is one JSON line, keys in this order: {"room": n, "running": n, "cap": {"n", "by", "why"}, "waiting": [{"slug",
"rank", "held_by", "held_since" and "held_on" (only when held_by is set), "cwd", "title", "prompt", "harness",
"cycle" (only on a hold cycle)}], "next": <slug> | null, "leads": [{"slug", "cwd", "title", "prompt", "harness",
"since", "kind" (only on a halted rollout, `halt`)}]}; `room`, `running`, `waiting` and `next` read no lead row; cwd,
title, prompt and harness are
restart_of's (the Leg's launch folder, inside its Chain copy in a copy chain), but a Complete Leg's harness, which
restart_of leaves null (anyLaunch: begin takes any), reads `claude`, so every entry names one the Stage can start.
`next` is the first unheld chain, or null when room is 0 or every chain is held; while the budget admits, the first
unheld chain whose next Leg fits the budget less the Weights running (first_leg_fits: per part the larger of its row's
Weight, leg.py's leg_weight, and the built-in its session holds; the built-in for a Complete Leg), or the first unheld
chain at all on a Mac with nothing running. `WARN:` lines (serial_notes', the
re-check's) go to stderr, each once.
Exit 0, or 2 (no stdout, one `unfinished-rollout:` line): a missing tasks dir, a --now that is no ISO time, or
reconcile-rollout.py, serial-chains.py or leg.py unloadable.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py needs-you [--now <iso>] [--gh-bin <gh>]
        [--tasks-dir <dir>]

`needs-you` (p48-1; CONTEXT.md **Needs-you item**) gathers every open stop, each with whose it is (p71-3), across every
rollout, into one list the Chorus Stage opens as one board, so he never visits the rollout notes one by one. Read-only, one
process like `waiting`: one walk of the tasks dir, reconcile-rollout.py's readers in-process, and lead-integrate.py's
Human fix (ADR 0035) loaded in-process only once a parallel set-aside needs it. It runs no git but what
rollout-settings.py's resolve runs and a set-aside's bare-number `pr:` read (below), and gh only for a `hold_until` PR
(--gh-bin, default `gh`, memoised per PR). --now
(an ISO time; a naive one reads local) is the clock for a cool-down and the standing approval's month; default now.
The rollouts read: each rollout note directly in the tasks dir that is neither done nor dropped (rollout_notes, root
only), so an archived rollout, done or not, is never read. In each, its linked tasks (reconcile-rollout.py _scan):
- gate (kind `spend`, `credential` or `irreversible`, gated_inputs.py's gate_kind; any other kind reads `irreversible`,
  fail closed): each bullet of a gate-pending task's `## Gated inputs (awaiting sign-off)`, verbatim (its list marker
  stripped). A spend gate approve-gates --standing would sign never appears: the reading is _approve_standing's, read
  only (the limit, the exposure, a bounce, the gate already in `## Approved gates`, and this month's standing approvals
  on the gate's own limit's month line, summed as _StandingLedger sums them (p48-2), never locked, plus the spend this
  read let through on that line before it). Its ASK why is the item's `detail`. A gate-pending task whose section lists
  no gate (absent, empty or blank lines only, read as approve-gates reads it) is one item, fail closed: approve-gates
  refuses it (`nothing to sign off`), so only he moves it; kind `irreversible`, its `text` saying the section lists no
  gate. Once signed (the task leaves gate-pending) it drops out.
- set-aside (kind `sign-in` when its reason is a Leg preflight's `preflight: <namespace> did not answer`, legs.md §
  Preflight, after the `Set aside by Leg <n> of [[<rollout>]]: ` leg.py set-aside opens it with, else `hands-on`):
  each task set aside at its run or at Integration that only a person moves on. In a parallel rollout that is
  lead-integrate.py's auto_retry_verdict with a non-null humanFix (execute § 6.5 (c): a null one is the lead's own
  retry), over task_inputs read against the rollout's Project root (the lead's `inputs --repo`, as
  reconcile-rollout.py auto-retry reads it: a bare-number `pr:` runs one `git remote get-url origin` there), with
  `engine_takes_out` the rollout's reconcile-rollout.py _engine_reads_take_out: an Overtime run or a take-out (p39-14,
  ADR 0070) is the lead's and never listed, but on an engine from before p39-14 the same spent budget is that engine's
  H9 or H10, listed as its lead reads it (engine-snapshot.md § Cross-version state); its
  `act` is humanFix.act and its `detail` humanFix.detail. In a serial chain every such task (no Leg retries one:
  leg.py needs_you's rule), its act `hand back or defer` and its `detail` the note's `## Needs you` question
  (needs_human), when it holds one. `text` is the set-aside reason, the first line of its latest block. Handed back,
  it drops out.
- hold (kind `hands-on`), parallel rollouts only: a rollout's or an unlanded task's `hold_until` that waits on him
  (_resolve_holds' `waits: you`: an unreadable hold, or a PR CLOSED unmerged), act `remove or fix hold_until on
  [[<note>]]`; and each open merge hold in the rollout's Run record (_record_state's `merge` holds: a `--gated`
  merge or a `review required:` PR), act `go ahead or decline the merge`.
- hand-over (kind `hands-on`, p55-5, ADR 0085 d5), parallel rollouts only, after its merge holds: a Lead hand-over's
  `paused:` (rr._handing_over with `paused:`) that no fresh lead has opened (rr._hand_over_opened, `waiting`'s
  `leads` rule; an unreadable record reads not opened, with a WARN), at once when its finish is `manual`, and once its
  `paused:` is HAND_OVER_UNOPENED_MINUTES (45) old when it is listed or never finished. `text` `lead handed over at
  <its paused:> (<cause>): no fresh lead yet`, act `start a fresh lead in a new session: /thread:execute [[<slug>]]`
  (plus ` --gated` when its finish logged it), `detail` `manual`, `listed on the Waiting list, unopened for <m> min`
  or `drained, never handed`. The carrier until the Stage opens `leads` rows (ADR 0085 d11), and after: it drops once
  a fresh lead enters or the stamps go.
Then the hold cycles (p71-1, ADR 0090 d3; CONTEXT.md **Hold cycle**), across the serial rollouts: only when an unlanded
task of a live serial rollout depends on (`depends-on:` or `blocked-by:`) a task of another live serial rollout
(cross_chain_wait, over the notes already read; else no chain is read), one item per cycle `waiting`'s cycle_read names
(its reads WARN nowhere; a read that fails, or a search past its step budget, is one WARN). Kind `hands-on`, source
`hold-cycle`, rollout the cycle's first chain passed over on the Waiting list, project its note's, task the first
dependent row on the cycle, `text` `hold cycle: <its edges in words, `; `-joined>: no wait ends it`, act `break the hold
cycle: /thread:repair [[<chain>]] (defer [[<row>]] and what it depends on, then schedule them as one chain)` (repair §
7's **A hold cycle**). That act needs every chain of the cycle on an engine that has that branch and prints
`hold.waits`. With one stamped from before p71-1 (legacy_engine with HOLD_CYCLE_PROBE: the chains that keep the old free
test, so the ones that still form cycles), `/thread:repair` would follow that snapshot's own prose, which has neither,
so the act is the remedy by hand: `break the hold cycle by hand ([[<each such chain>]] runs an engine from before
p71-1, whose /thread:repair has no hold-cycle branch): run each defer in its detail, from the engine root it names, then
its /thread:schedule line, which schedules them as one chain`. `detail` works on any engine: the edges one per line,
then, for each dependency edge's `row` and `on`, each once, `→ defer [[<task>]] from [[<its chain>]]: python3 -B <that
chain's engine root's reconcile-rollout.py: its `engine_snapshot:`, this tree's when unstamped> defer --tasks
<task>[,<each dependant>] --rollout <its note> --tasks-dir <the tasks dir read>` (the dependants leg.py's, over the
chain as this tree reads it; a chain that will not read says so on its line), then `→ then: /thread:schedule --tasks
<all of them>`, every path absolute and shell-quoted. It drops once the cycle opens (a row lands, is deferred or is
dropped).
Then, outside any rollout: each task directly in the tasks dir, tagged `task`, `status: open` and in no live rollout,
whose `## Left out at schedule` section holds an entry (schedule § Serial path writes one for each row an S2 JSON's
`leftOut` names, S2.5 the first JSON's, S3.7's re-run or a later S4 re-run the rest; S6 removes it once the row is
stamped). Source `left-out`, rollout null, and the first state that holds (p56-3, p67-2; gated_inputs.py's parts 6 and
11 read the records and the line forms):
  1. its latest entry holds SPLIT_MARK (serial-chains.py's line for a row that names two checkouts, or its dependant's,
     p67-1): kind `hands-on`, `text` the latest entry, the system's (orient's reshuffle cuts it, R2), act `cut it one
     task per checkout at the next reshuffle (/thread:orient), then /thread:orient --steer`, or, when it is a
     dependant's (`left out: cut [[<row>]] …`, SPLIT_DEPENDANT_RE), `cut [[<row>]] one task per checkout at the next
     reshuffle (/thread:orient), then /thread:orient --steer`;
  2. its own unsigned_hold (its `## Gated inputs (awaiting sign-off)`, `## Approved gates` and `## Left out at
     schedule`) is non-empty, whatever each row's `from`: kind the first held row's, `text` gate_line built from the
     held rows (so it names exactly the gates still unsigned), act `approve the gate: /thread:schedule --tasks <task>
     asks it`. It is serial-chains.py plan's own test, so the steer act is never printed for a row plan leaves out;
  3. its latest entry is a dependant's gate line and the row it names (`<row>`, its note found in the walk index) holds:
     kind that row's first held kind, `text` the latest entry, act `approve [[<row>]]'s gate: /thread:schedule --tasks
     <row> asks it; then /thread:orient --steer` (a `<row>` whose note is gone reads not held);
  3a. its own hands_on_hold (its `## Left out at schedule` and `## Hands-on steps done`, p67-2) is non-empty: kind
     `hands-on`, his, `text` step_line built from the held steps, `detail` one `step: <step>` line each, then, when
     dependants wait on it, `waiting on it: [[<d>]][, …]` (each left-out task whose latest entry names this row by its
     step remedy), act STEP_ACT (`do it, then say Done on its card at the project's next /thread:orient`). So a gate
     that also holds it reads state 2 first, and its step card comes only once the gate is signed;
  3b. its latest entry names a row by its step remedy (`do [[<row>]]'s hands-on step`) and that row's hands_on_hold is
     non-empty: kind `hands-on`, his, `text` the latest entry, act STEP_ROW_ACT (`do [[<row>]]'s hands-on step, then say
     Done on its card at its project's next /thread:orient`);
  4. its latest entry is a gate line of either form, or a step line of any form, nothing holds, and it holds `sign in
     to`: kind `sign-in`, `text` the latest entry, act `sign in, then /thread:orient --steer`;
  5. its latest entry is a gate line, nothing holds, and no sign-in clause: kind `hands-on`, `text` the latest entry,
     act `/thread:orient --steer`; a step line of any form (a direct one, a gate line's `also hands-on step:` clause or
     a dependant's step remedy) there reads freed instead: kind `hands-on`, the system's, act STEP_DONE_ACT (`the
     project's next default or Steer-only /thread:orient schedules it without asking about the step again (its § 6, an
     orient-all child orient included; schedule's Pre-flight still asks any decision its grade names)`), the act naming
     what clears it: that orient's § 6 schedules it and then takes its step entries off the record;
  6. anything else (a sign-in's line): kind `sign-in`, `text` its latest entry, act `sign in, then /thread:orient
     --steer`.
Then, from the same tasks (p39-21, ADR 0070 d6: "Rewritten first, then me"), each one whose `taken_out_next` holds any
value but `rewrite` (taken_out_next(): its third take-out writes `you`, reconcile-rollout.py defer --take-out; a value
typed by hand reads the same, as the Pickup sweep and backlog-orient.py sweep read it, so a task they freeze is
always listed): kind `hands-on`, source `take-out`, rollout the last rollout its `taken_out_of` names, `text` `taken
out <n> times: [[<R>]] at <stage>: <diagnosis>; …`, one entry per take-out (reconcile-rollout.py _take_out_history:
each `take-out:` line for the task, or for a task its `taken_out_from` names, in each rollout `taken_out_of` names, an
archived rollout's too, in stamp order), act TAKE_OUT_ACT and `detail` the recommendation (_take_out_recommendation).
His ruling removes the marker, or drops, parks or reschedules the task, and the row drops out; a second take-out's
`taken_out_next: rewrite` is never listed (a Shaping session rewrites it first).
Then the Felt checks (p52-2, ADR 0081 d3; vault-grammar § Felt check): one item per reconcile-rollout.py _felt_checks
row, read from every task note in the tasks dir's root and Archive/ (never Archive/Rollouts/), so a check outlives its
rollout: an `open` check on a landed task (Live, for a carried fix), and an `again` one for a carried fix whose check
failed once the fix it filed is due, was dropped or is gone. Kind `hands-on`, rollout the note's `rollout:` slug (an
archived rollout's too, or null), `text` the row's, act `try it by hand, then record it: …` (FELT_ACT), and `detail`
the exact command, `python3 -B <this tree's reconcile-rollout.py> felt-check --task <task> --tasks-dir <the tasks dir
read> --passed|--failed "<what you saw>"`, shell-quoted: felt-check is guard-exempt, so this tree's copy (at p52-2 or
later by construction) records it, never the rollout's snapshot. Nothing is pushed or notified. An open check the Stops
pass left to a task an agent makes it in (p72-9, felt_task; `stops-record --act tasked`) carries that task's slug as
`agentTask`, read live: while the task is open (agent_task: found, and `open`, `in_progress`, in review or gate-pending,
not taken out for a ruling) its act is `wait for [[<task>]]: …` (FELT_TASK_ACT) and its why `felt-tasked`; once it has
ended with the check still open, the item is his, act FELT_ACT, why `felt-task-ended` saying how (CHECK_TASK_ENDED).
Then the changed-for-you rows (p47-16, ADR 0080 d5; execute § 6.5 (i)): one item per open or unconfirmed row of a
`## Merge settings` section (reconcile-rollout.py _settings_open_rows, `merge-settings.py rows`' one reader; never a
dismissed, restored or void row), read from every note reconcile-rollout.py _settings_notes picks, the tasks dir's root
and all of Archive/ (a task note's row outlives its rollout and its archiving, a rollout note's repo-check row its
rollout), one copy per name, the root's first. Source `merge-setting`, kind `hands-on`, rollout the row's (a task note's
`rollout:`, a rollout note's own slug, or null), project the note's, task the note's name, `text` `merge setting changed
for you: <change>`; act `restore or dismiss with /thread:repair [[<rollout>]]` when that rollout is one of the live
rollout notes read above (repair § 3i), else `restore or dismiss with the command in its detail; …`
(MERGE_SETTING_ACT: its rollout is done, archived, gone or none). `detail`, one line each: `unconfirmed: its write was
never read back` (an unconfirmed row only), `→ before: …`, `→ after: …`, `→ undo: …`, then `→ restore: python3 -B
<this tree's merge-settings.py> restore --note <note> --id <id> --tasks-dir <the tasks dir read>` and `→ dismiss: …`
the same with `dismiss`, every path absolute and shell-quoted, a value the row does not hold `?`. Restored or
dismissed, it drops out.
Last, the Stage's sign-in holds (p72-6, ADR 0090 § p72-6; Chorus ADR 0116 § Built (chorus-p147-2)): one item per hold
the Stage publishes in ${CHORUS_STATE_DIR:-~/.local/state/chorus}/stage/sign-in-holds.json (read_sign_holds: `{at,
holds: [{slug, code, on, words, servers, signed_out, signed_in, launch, since}]}`) on one of the live rollout notes read
above (case folded; any other slug is skipped). It holds a serial chain on the Waiting list there while no Login signed
in to its next rows' MCP servers can take a Leg. Source `sign-in-hold`, kind its code: `sign-in` (no usable Login is
signed in) or `sign-in-room` (a signed-in one has no room now); any other code is never an item. Task null, rollout the
chain, project its note's, `text` `sign-in hold on [[<chain>]]: <code>, for <its servers, sorted>`, act SIGN_HOLD_ACTS,
`detail` the Stage's own words, since its `since`, and four keys more, as the file has them: `servers`, `signed_out`
(the usable Logins that lack the sign-in), `signed_in` and `launch` (the alias to open a Session of, else a folder, or
null). It drops out when the Stage lifts the hold. No file is no hold; one that cannot be read is no hold with one WARN.
Whose each stop is, since when and why (p71-3, ADR 0090 § p71-3; Chorus ADR 0131 d1, d5):
- The owner rule, first match (owner_of, then apply_marks): (1) source `felt-check` or `merge-setting`, kind `sign-in`
  or `credential`, or a left-out row a hands-on step holds, its own or its row's (states 3a and 3b, p67-2): `his`,
  since only his hands, his sign-in, his account or his pick move it (a merge setting is
  ADR 0080 d5's: only his pick restores or dismisses it); (2) kind `spend`, or a gate gated_inputs.py's cannot_undo
  reads a class for (a payment, a sign-in, stored user data, or a gate that says its act cannot be undone; its
  part 10), or a gate item whose task the Stops pass cannot sign (rr._pass_refusal, p72-2: Upkeep's fence, a live
  publish of a change not settled on his record, a bounce, an open question, a credential not on the read-only route;
  its waits the refusal's for the gate it names, `sibling` for the task's other gates): `his`; (3) a standing `his`
  mark of a Stops pass for the stop (*The mark*, below): `his`, with the
  mark's `proposal`; (4) anything else: `system`, a stop a pass may clear. A left-out row's held gates read by (2)
  as a gate's do. The kind label decides nothing past (1) and (2): an `irreversible` gate with no class is the
  system's. Source `unclosed` is (1)'s too (p72-1). A `sign-in-hold` of kind `sign-in` is (1)'s by its kind, and one
  of kind `sign-in-room` is (4)'s: it lifts by itself, so no pass is ever listed it (`stops`, below; p72-6).
- *Routes* (p72-1, ADR 0090 § p72-1; route_of, owner_of's `route`): a stop (1) or (2) would make his reads `system`,
  `route` its last key, while a route is untried: `sign-in`, a serial chain's preflight set-aside, its chain `start:
  unattended`, the reason's server in its note's `## Launch` set (rr._sign_in_server, rr._launch_servers) and the task
  never handed back by a pass (sign_in_state's state A), and the row the pass handed back while no Leg has claimed it
  (state B: act `wait for a Leg`, why `sign-in-handed`); `precedent` or `read-only`, a gate-pending task stopped on
  the run route (rr._gate_stage: sign-ruling refuses both at Integration) every pending gate of which one route answers
  (gate_route: rr._gate_precedent, rr._read_only_read), none a spend, a cannot_undo class, a live publish or one
  Upkeep's fence refuses; `felt`, an `open` Felt check on a task that is not a carried
  fix, spent once the agent's task the pass left it to has ended with it open (p72-9). A spent sign-in route (state C)
  is his at once, why `sign-in-overturned`, `sign-in-untaken` or `sign-in-tried`; a reason whose server its Launch does
  not declare is his, why `sign-in-undeclared`, its `detail` opening with the Launch line to add (its `## Needs you`
  question, when it has one, on the next line). A stop's `why` is the same routed or not.
- *Unclosed* (p72-1; unclosed_items): a serial chain whose every row is done, whose Complete never ran and which the
  Waiting list does not list, its latest Leg stamp (`began`, `resumed`, `closed`) at least UNCLOSED_QUIET_HOURS old:
  source `unclosed`, kind `hands-on`, `his`, its why by why the list leaves it off (UNCLOSED_WHY: `unclosed-hand`,
  `unclosed-hand-over`, `unclosed-silent`, else `unclosed-other`).
- *Since*, two forms, never a guess: an instant as UTC `YYYY-MM-DDTHH:MM:SSZ` (rr._parse_ts, then rr._utc_z), or a bare
  `YYYY-MM-DD` for a left-out row; null when no stamp is readable. Per source: a gate or a set-aside, its standing
  set-aside line, else its block's `### Run <n> (<stamp>)` stamp (rr._block_stamp), else null. A line stands only
  while it is that stop: in a parallel rollout the task's latest Run record `set-aside` line by ts (file order on a
  tie, names case-folded, a naive or missing ts not read) with no `handed-back`, `slot-taken` or `lane-taken` line for
  the task after it, its stage `gate` for a gate and any other for a set-aside (record_aside); in a serial chain the
  task's latest Leg log `set aside` line in write order with no later `claimed` or `took` line naming it, whose
  bracketed status is the note's (leg_aside, over leg.py's parse_log, loaded fail soft: one WARN, tried once, then the
  block stamp). A merge hold: its open `hold-started` line (merge_hold_since). A hand-over: its `paused:`. A take-out:
  the latest take-out's stamp. A Felt check: an open one's line stamp; one to try again, null. A changed-for-you row:
  its row stamp. A left-out row: its earliest dated entry (gated_inputs.py's entry_date). A sign-in hold: the Stage's
  `since`. A `hold_until` hold and a hold cycle: null.
- *Why*, the bound: one fixed sentence (WHYS) filled only from named fields, its first letter upper-cased: a plain name
  (plain_name: the note body's first `# ` heading outside fenced blocks, as written, cut to NAME_CAP characters on a
  word, else the slug with each `-` a space), a rollout name (`the <project> rollout of <date>`, the date from the
  slug's `-rollout-<date>[-N]` tail, none without one; `the rollout …` for `no project`), a tool name (a preflight
  namespace `[mcp__][claude_ai_]<name>[__]`, its first letter upper-cased, else `a tool it needs`; a sign-in hold's
  server that is no such name, as the Stage published it, in backticks), an integer, or a clause from a fixed table:
  GATE_WAITS (a gate's {waits}, each saying only what its owner rule knows), ASIDE_WHERE (plan-blocked, review-blocked,
  Integration, else being built), ASIDE_CAUSE (a reason that opens, after leg.py's
  `Set aside by Leg <n> of [[…]]: `, with `work elsewhere`, `wrong launch`, `wrong checkout`, `launch mismatch` or
  `work lies outside`; else a `## Needs you` question, serial needs_human or a parallel Human fix `answer the
  question`; else none) and {times} (`<n> times`, else `more than once`). A sign-in hold's (p72-6: `hold-sign-in`,
  `hold-sign-in-room`, or `hold-sign-in-room-alone` when no Login lacks it) names its rollout, its servers (at most
  SIGN_HOLD_TOOLS_MAX, then and <n> more) and whether it waits for him or for room, never a Login or the launch: a
  Stage Board refuses a row over 300 characters, and every card with it, so its card names those in rows of their own
  and in its ask's question. No part of a gate text, a reason, a left-out entry, an act or a detail is copied in: those
  stay in `text` and `detail`. A preflight set-aside reads the `sign-in` sentence, a gate-pending task with no gate
  `gate-none`, a left-out row by its state `left-out-split`, `left-out-split-row` (its dependant, naming the row to cut), `left-out-gate`, `left-out-row`, `left-out-step` (3a; with
  dependants `left-out-step-waiting`, `Also waiting on it: <their plain names, at most STEP_WAITING_MAX, then and <n>
  more>`; no step text), `left-out-step-row` (3b), `left-out-sign-in`, `left-out-steer` or `left-out-step-done` (a freed
  row).
- *The mark* (rule 3; reconcile-rollout.py's _pass_marks, its one reader; p71-4's pass writes it): an entry of a
  `## Stops pass` section on the stop's home note (its task's note, else its rollout's, through the walk index, so
  an archived note's too), `- <stamp> <word> (<source> <key>)[: <proposal>]`, <key> rr._pass_mark_key (the
  sha12 of its source and its text joined by a newline, so a stop whose text changes drops its mark). The latest
  entry per (source, key) decides, and only `his` marks. A mark stands only for the stop that stood when it was written: one whose stamp is
  earlier than the item's since (both parsed; a bare date is that day's start, local) is not read, and the item
  reads as rules 1, 2 and 4 read it, `proposal` null. An equal stamp, an unparseable one, or a null since keeps it.
stdout is one JSON line: {"count": n, "his": n, "clearing": n, "items": [{"kind", "source": gate | set-aside | hold |
hand-over | hold-cycle | left-out | take-out | felt-check | merge-setting | unclosed | sign-in-hold,
"rollout": <slug> | null, "project", "task": <slug> | null, "text", "act", "detail": <str> | null, "owner": his |
system, "since": <str> | null, "why": <str>, "proposal": <str> | null[, "route": sign-in | precedent | read-only | felt][, a sign-in-hold's "servers",
"signed_out", "signed_in", "launch"][, a Felt check's "agentTask": <slug> | null (p72-9; null when its entry names
none)]}], "warns": ["WARN: ...", ...]}, `count` the items, `his` those whose owner is
`his` and `clearing` the rest (his + clearing == count; a freed row, p67-2, counts here, its act naming what clears it); the
first eight keys of an item are p48-1's, unchanged, so a reader
that ignores the rest reads the list as before; `project` the task's `projects:` names comma-joined (the rollout's
when it has none, `no project` with neither). Items
run in rollout order (case-folded slug); within a rollout, its gates and set-asides by task, then its hold_until holds
(the rollout's, then its tasks' by task), then its merge holds by task, then its hand-over; the hold cycles come next, in
cycle_read's order, then the left-out rows, by task, then the
take-out rows, by task, then the Felt checks, by task, then the changed-for-you rows, by task, then the unclosed chains,
then the sign-in holds, by chain. `warns`
holds every `WARN:` line, each also on stderr, so a list some note kept partial never reads as all clear, even at
`"count": 0`. A note that cannot be read (an OSError) is one: _scan raises on the first such note anywhere under the
tasks dir, Archive included, not only on a rollout's own tasks, so one unrelated unreadable note leaves every live
rollout's items unlisted, each rollout with its WARN; and each such note directly in the tasks dir has its own WARN,
since an item it holds (a rollout note's, or its left-out row) is not listed either. Exit 0, or 2 (no stdout, one
`unfinished-rollout:` line): a missing tasks dir, a --now that is no ISO time, or reconcile-rollout.py (or, once a
parallel set-aside needs it, lead-integrate.py) unloadable.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops [--now <iso>] [--gh-bin <gh>]
        [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py cleared --since <iso> [--until <iso>]
        [--project <name>]

`stops` (p71-4, ADR 0090 § p71-4; CONTEXT.md **Stops pass**; skills/repair/stops.md S1 and S4, and the Stage, which
starts the pass only while `due` > 0) is the Stops pass's list: read-only, one process, the `needs-you` reading
(needs_reading, its one copy) at the same --now, --gh-bin and --tasks-dir, never _share_walks'd by a writer that loads it
(reconcile-rollout.py's recording verbs read the same reading in-process, stops_reading). stdout is one JSON line:
- `stops[]`: every `system` item (owner rule 4) but a freed row (`freed[]`, below), a sign-in hold (p72-6: a
  `sign-in-room` one lifts by itself, so no pass can clear it, and it is never due) and a Felt check that waits on an
  agent's open task (p72-9, `agentTask`: that task makes it, so it is never due or held) whose home note home_of finds (the
  first of its task and its rollout the walk index finds: the note its `## Stops pass` mark sits on, apply_marks' and
  the recording verbs' one copy; an item with none is not listed, with one WARN), each with its needs-you keys plus
  `key` (rr._pass_mark_key(source, text)), `home` (that note's slug), `held` and `pausedFor` (held_of, below),
  `rerouted` (p72-4, rerouted_at: on a set-aside, the stamp of the newest `rerouted` entry of any source or key on its
  home's `## Stops pass`, read whole, of any age, as an attribute; else null), `elsewhere` (ELSEWHERE_RE on its text:
  rule 1's reading; false once `rerouted` is set, since rule 1 takes a task once), `last` (Cleared for you's newest
  closing line for (key, home), of any age, or null) and, for a serial set-aside or gate, `dependants` (leg.py's,
  {slug, state, owner}),
  `question` (rr.needs_human) and `fingerprint` (rr._block_fingerprint); for a parallel set-aside or gate, `dependants`
  (p72-5, parallel_extras: rr._parallel_dependants over the walk, {slug, state, owner}; a read that fails carries
  none, with one WARN, and the Stops pass's parallel defer of it is refused). A routed stop (p72-1) also carries `route`
  and, on a sign-in, `launch` (its row's Launch cell, {alias, folder}, serial_extras). A handed-back row (state B)
  carries `handed` ({at, hours, seen, waitingSince}), `unseen`, `behind` (the chain ahead of it on the Waiting list, else
  null) and `unlisted` (why its chain is off the list, else null); its `held` is its reading (handed_reading: held_of's
  own, `its chain waits behind another`, else `handed back: waits for a Leg`), null once the waiting reading has stood
  seen HAND_BACK_HOURS from the later of `waitingSince` and the chain's latest Leg stamp (handed_seen, handed_entry).
- `broken[]`: each hold.waits entry of `kind: broken` on a queued row of an unfinished serial chain (serial_notes), as
  {source broken-wait, kind, rollout, project, task, row, on, text, why, key, home, held, pausedFor, last}: its key
  rr._pass_mark_key("broken-wait", "<row>\\n<on>"), its home the row's note (broken_rows). No mark makes a broken wait
  his: needs-you has no broken-wait item, so the recording verbs refuse `his` on one, and it stays listed, and due
  while not held, until the pass sets it aside or parks it. A row the pass set aside (leg.py wait-on --broken) reads
  `blocked`, so it leaves broken[] and is a set-aside stop, which takes `his`.
- `unbuilt[]`: each `kind: task` wait whose `rollout` is null (nothing builds what it waits on), {rollout, row, on,
  why, project, key, home, named, tried}: read only, never counted. `key` (p72-10) is wait_key's,
  rr._pass_mark_key("task-wait", "<row>\\n<on>"), and `home` the row's note; `named` the ts of the ledger line by which
  a pass named the wait (wait_named: the newest `waits` or `tasked` closing line of the row whose `waitsOn` names `on`),
  null for a wait no pass named; `tried` as on `owed[]`. `project` (p72-4) is the `on` note's project_label, else
  `no project`. A live parallel note's waits are listed too (p72-5, parallel_unbuilt): each queued linked task's unmet
  dependency (rr._dep_status, resolved through rr._fold_unit) on a note neither landed, merged nor dropped that names no
  live rollout. So is each Felt check that waits on an agent's open task naming no live rollout (p72-9, check_unbuilt),
  its `row` the checked task and its `rollout` that task's, or null. A `why` of `open` is what S6 schedules, so one
  whose `on` note he filed reads the Filed rule's why instead (p83-1).
- `freed[]` (p67-2): each freed left-out row (needs-you's state 5 with STEP_DONE_ACT: his Done named every step), {task,
  home, project}: never in `stops[]`, never counted or acted on. It waits for its project's next default or Steer-only
  orient (a child orient orient-all starts included), whose § 6 schedules it and then takes its step entries off.
- `owed[]`: each closing line with `then: schedule` whose `thenTasks` still read `status: open` in no live rollout (a
  rule-1 act leaves its tasks for schedule, which S6 runs once, in the pass that wrote it), {key, home, act, source, at,
  tasks (those still owed), place, project, rollout (the one the act took them out of), tried}: never counted. `project`
  (p72-4) is the home note's project_label, else `no project`. `tried` (p72-10, item_tried) is the ts of the newest
  `scheduled` line, or `began` of one, for the item's (key, home) written after the line that made the item (this
  closing line; a wait's `named` line), else null: a set one has had its one schedule run, and stops-record --begin
  --act scheduled refuses another.
- `unrecorded[]`: each (key, home) whose newest ledger line is a `began`, {key, home, of, undoes (an `overturned`'s),
  at, stands}. `stands` is one rule for every act: false exactly when stops-record --finish's post-condition for the
  began's act holds (reconcile-rollout.py's _stops_post, its one copy: a cut after the writer), true otherwise (a cut
  before it; a post-condition that will not read stands, failing closed). A `scheduled` one that stands is a run cut
  before it placed anything (p72-10): the pass's S2 closes it `left`. One cut after it does not stand, its rollout live
  or closed since (_stops_placed): S2 finishes it.
- `engines[]` (p72-13, ADR 0090 § p72-13): each serial chain an older engine's rule still reads (old_engine: its
  `engine_snapshot:` lacks one of ENGINE_READERS' probes) that may move while it is held (held_move, the rule's one
  copy), {rollout, project, engine (its `engine_sha:`, twelve hex), old (what its engine lacks), why (why it may move)}:
  the pass moves each by engine-snapshot.py's `move-held` (stops.md S1a). One whose move cannot be read is not listed,
  with one WARN. A recording verb's own read of this list leaves it empty.
- `due`: the `stops[]` and `broken[]` entries whose `held` is null, every `unseen` entry (p72-1: a handed-back row
  whose reading the ledger has not recorded, so a pass runs to record it) and every `engines[]` row, plus the
  `unrecorded[]` rows whose `stands` is false or whose `of` is `scheduled` (p72-10: `tried` keeps any later --begin from
  superseding it, so the next pass closes it before an orient's placement could read as the run's). A stop whose
  `last` is a `left` counts again once `held` is null, so a refused stop stays due until it is cleared, marked his or
  held. `held`: the entries whose `held` is set. `warns`: every WARN line, each once (also on stderr).
The held reading (held_of, its one copy; `stops`, reconcile-rollout.py's helper and sign-ruling --unsign read it), each
rollout read once per process: {held, pausedFor, pause, reasons}. `pause` is the rollout note's pause kind, first match
(pause_kind): `catch-up` (rr._catching_up), `hand-over` (rr._handing_over), under a `paused:` stamp `sign-off` (its
`paused_for: sign-off`), `his` (no `paused_for`), `quiet` (`paused_for: quiet`, a Stage quiet's drained pause, p69-4:
the sign refuses it and --unsign goes ahead under it, as under `his`) or `other`, then `drain` (`pause_requested` with
no `paused:`), else null; `pausedFor` its `paused_for`, lower-cased, or null. `reasons`, in order: `paused`
(rr._paused), `Leg open` (a serial chain whose Leg session the room counts, working_sets' leg_session), `lead working`
(a parallel rollout the room counts a running task for, its leases read at --now, else one rr.moving_verdict reads
`moving` through --gh-bin), and `lead unread` (a MovingError, or a chain leg.py cannot read, with one WARN). `held` is
the first reason after two stop-kind rules: `paused` holds only a `gate`, `set-aside`, `hold` or `broken-wait` stop (a
hand-over's own pause is its stop), and a `gate` under a `sign-off` pause drops it. Only a stop of a source a rollout's
work can hold (`gate`, `set-aside`, `hold`, `hand-over`, `hold-cycle`, `broken-wait`) with a rollout is ever held; a
left-out or taken-out row, a Felt check and a changed-for-you row never are. The pass's own acts read as the lead's:
once it signs a gate or hands an answer back in a parallel rollout, the task reads `in_progress` (its run route) or
`review` (its Integration route); `_running_by_rollout` counts the `in_progress` one while its lease lives, and
moving_verdict reads the pass's own Run-record lines (`gate-signed`, `ready`, `answer-recorded`, `handed-back`) as life
signs for 45 minutes, so that rollout's other stops read `held: lead working` for the rest of that pass. Under a stamped
pause neither part reads. A serial chain is not affected.
The ledger is read whole, as attributes (CLAUDE.md's review rule): `last`, `owed` and `unrecorded` read every line of
any age, as do `tried` and `named` (p72-10); an unreadable cleared.jsonl reads `last`, `tried` and `named` null
everywhere, with one WARN. `rerouted` reads a set-aside home's
`## Stops pass` entries whole, the same way, and so does `agentTask` a Felt check's home's (p72-9, felt_task: the newest
`tasked`, `his` or `overturned` entry for its key, unless its check was re-opened since). Exit 0, or 2 (no stdout, one
`unfinished-rollout:` line): a missing tasks dir, a --now that is no ISO time, or a script unloadable.

`cleared` (p71-4; CONTEXT.md **Cleared for you**) prints Cleared for you's closing lines (run_record.read_cleared, never
a `began`) whose `ts` falls in [--since, --until] (--until default none), with --project only those whose `project`
names it (norm_project), as one JSON line {since, until, lines}. Its window is the line's own `ts`, never the stop's
`since` (p71-5's orient and Chorus's Thursday sitting read it). Read-only. Exit 0, or 2: a --since or --until that is no
ISO time, or a ledger that cannot be read.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stop-cards [--project <name>]...
        [--left-to-repair <rollout>]... [--left-to-round <task>]... [--board-ruling <line>]... [--since <iso>]
        [--now <iso>] [--gh-bin <gh>] [--tasks-dir <dir>]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops-seen [--project <name>] --at <iso>
        [--put <key>]...

`stop-cards` (p71-5, ADR 0090 § p71-5; skills/orient/SKILL.md § 3.7, its one caller) puts a project's stops to him as
cards: read-only, the `needs-you` reading (needs_reading, its one copy) at the same --now, --gh-bin and --tasks-dir.
It keeps the items whose owner is `his` and whose comma-joined `project` names a --project (norm_project; repeatable;
none: every project). A `gate` card covers one task and holds all that task's gate items, his and the system's, so
one sign-off signs its whole section; a task with no his gate has none. Every other item is one card. One system item
is carded too (p72-6): a `sign-in-room` hold some Login lacks the sign-in for (`signed_out` not empty), as the sign-in
that would end its wait sooner, and once: its card carries `stop.once` true, and it is left out once its stop key is
recorded as put (`stops-seen --put`). That key holds the chain, the code and the servers, never the Logins or the since,
so a hold that comes back the same is not put again. `count` is every card, that one included, so a reader that says how
many stops are his leaves out each `stop.once` card. The cards
come in needs-you order, ids `s1`, `s2`, …; stdout is one JSON line {projects, since, sinceFrom, until, cards[],
leftOut[], ruled[], cleared[], leftCount, count, freed[], warns}. A hands-on step (p67-2) has two cards: a row's own
(state 3a, STEP_ACT; STOP_CARDS[("left-out", "step")]: `Not yet`, `Done`, landing `step-done`, and `In my words`),
with rows `Your step` (each `step:` line of its detail) and `Waiting on it` (the plain names of its `waiting on it:`
line), and `stop.dependants` [{slug, state `left out`, owner `his`}] for each dependant whose own item reads state 3b
on it; and a dependant's (state 3b, STEP_ROW_ACT's form; STOP_CARDS[("left-out", "step-row")]: `Not yet` and `In my
words`, no schedule and no Done), with a `Waits on` row (the row's plain name and its project). A 3b item folds into
its row's step card when that card is in this call (the row his and of a named project), and gets no card of its own.
Neither card recommends an option, so a skip is `Not yet`. `freed[]` {task, project}: the named projects' freed rows
(state 5 with STEP_DONE_ACT), never a card: orient § 6 takes them. A card (stop_card) holds:
- `item`: the plain name (its task's heading, else its rollout's name); `rows`: Why (role `why`), Since, then, with a
  his mark's proposal, Proposal, What, Goal and Options (split_proposal, at the last `. What: `, `. Goal: ` and
  `. Options: `; a reason-only proposal is one Proposal row, and so is an overturn's, OVERTURN_OPEN, or a reopened Felt
  check pass's, FELT_REOPENED_OPEN: his words, never a pick), and last
  `If you skip it` (`<skip>: <what it does>`). A gate card's `gateText` is its `## Gated inputs (awaiting sign-off)`
  section verbatim, in `more` too; `more` holds its text, detail, rollout and project.
- `options[]` {label, description, land, asks_words?}: STOP_CARDS by source (a left-out `sign-in` row has its own),
  each land one orient § 3.7 lands. A `repair` land on a card whose source is not in REPAIR_SOURCES, or whose rollout
  is not live, lands `reshuffle` (a take-out, a left-out row, or `As proposed` on a task) or `report`. Hand it back on a
  set-aside that left a question lands `repair`, which records his answer. A sign-in hold's card (p72-6) offers `Leave
  it`, `I'll sign in` (land `none`: the Stage reads the sign-in itself, so nothing records it and it claims nothing) and
  `In my words`, its rows after Since `Sign in on` (its `signed_out`) and `Open`. An `unclosed` chain's card (p72-1)
  offers
  `Leave it` and `Needs a change`, and a row the Stops pass handed back, STOP_CARDS[("set-aside", "handed")], the same.
  A claimed act (p72-1, orient § 3.7's **A claimed act is checked**): `Hand it back` on a serial chain's sign-in
  set-aside and `Signed in` on a left-out sign-in row carry `claims: "sign-in"` and `probe` [{server, namespace, alias,
  folder}] (sign_in_probe: the reason's server and Launch namespace, and the row's Launch cell, alias and folder null
  on a left-out row); no other option carries them.
- `recommended`: a gate card has none, its proposal only a row; a card with no proposal, an overturn's or a reopened
  pass's has none. Otherwise the option whose label the pick opens with (case folded, up to its first `:`; failing
  that, the one label that head opens, so `Leave it` on a set-aside is `Leave it set aside`) moves first, else a first
  `As proposed` option (its description the pick, landing `repair`) is added; its description ends ` Recommended:
  <why>`, the pick's text after its colon, else the proposal's Goal, else REC_FALLBACK. Labels are never suffixed.
- `skip` and `action` (`<skip>?`): the recommended option when its land is in SKIP_LANDS (none, defer, hand-back,
  steer, reshuffle: each writes nothing or can be undone), else the card's do-nothing option, so a gate card holds.
  A recommended `defer` on a card whose `stop.closure` is true takes the do-nothing option too (p72-12): that land
  closes a PR with its branch, which no undo reopens.
- `stop` {source, kind, rollout, task, live (rr._live_rollout), keys[] (stop_key per item), askKey (p72-7:
  rr._pass_mark_key("asked", its keys and its mark's proposal, newline-joined), so a re-mark with a new proposal
  changes it), question (a serial row's serial_extras, a parallel set-aside's rr.needs_human, else null), dependants (a
  set-aside's or gate's, serial or parallel: serial_extras, parallel_extras (p72-5)), closure (p72-12, a parallel
  set-aside's or gate's card only, parallel_entry: true when its rollout's engine takes `defer --closure`, legacy_engine
  with PARALLEL_DEFER_PROBE, so orient § 3.7 lands its `defer` in that form, else false: the plain `defer`), once (true,
  on a `sign-in-room` hold's card only, p72-6)}.
- `ask` {question, header (STOP_HEADERS), multiSelect false, options[]}: AskUserQuestion's form. Its question is
  the `why` (which names the item), then ` Proposed: <pick>.` (an overturn's or a reopened pass's ` <its words>.`), a
  gate card's ` Its gated inputs are printed above.`, a sign-in hold's sign_hold_how (p72-6: every Login of its
  `signed_out` and what to open, since an ask shows no rows) and ` Or say: <labels past the fourth>.`; its
  options the card's in order, less Needs a change and In my words, at most ASK_MAX, and when fewer than two remain the
  first words option joins.
--left-to-repair <rollout> (repeatable) leaves out the cards of that rollout whose source is in REPAIR_SOURCES or is
`merge-setting`, and --left-to-round <task> (repeatable) that task's gate card, one orient-all's round asks this pass
(estate-dispatch.py's ROUND_LINE names each): each such card is a `leftOut[]` row {rollout, task, source, why}.
--board-ruling <line> (repeatable; p72-7, ADR 0090 § p72-7; orient § 2 passes each, on a default run only) is a ruling
he gave on Chorus's needs-you board, `<BOARD_RULING> [[<task>]][ in [[<rollout>]]][ (asked <askKey>)]: <option>[; his
words: <words>].` (parse_board_ruling: Chorus's BOARD_TAIL is dropped, the closing `.` is optional, an option ending
` (his skip)` is his skip). Each line, in order, is one `ruled[]` row {line, task, rollout, asked, option, skip, words,
status, why, land, card, cardIds} (board_rulings), matched against the cards left after --left-to-*, by task and, when
the line names one, rollout (case folded): `unread` when the line does not read (one WARN); `gone` when no card is
left on it (its why a `leftOut[]` row's, else `an earlier line took its card`, else `no stop card of his on it now`);
`put`, its card kept and its ids in cardIds, when no card or two cards offer the option, its `(asked …)` is not the
card's `stop.askKey`, a skip names what is no longer the card's `skip`, the option lands outside BOARD_LANDS, or it
asks his words and the line carries none (RULED_WHY); else `taken`: the card leaves cards[] (and `count`) and rides
whole in `card`, `land` its option's. Only BOARD_LANDS (reshuffle, steer, step-done) are taken, the lands Chorus's
board leaves to an orient: it lands the rest itself, and a sign-off is his act on its card (ADR 0008). `ruled[]` is
[] without the flag. Still read-only.
cleared[] (with a --project only): Cleared for you's closing lines on its projects (cleared_lines, `cleared`'s one
copy) whose `ts` falls in [since, until], less each line a later `overturned` line in the window undoes, and only the
acts STOP_CLEARED_ACTS names, in ts order: {n, ts, act, did, undo, task (stopTask, else home), rollout (stopRollout)}.
`leftCount` counts that window's `left` lines. An unreadable ledger reads cleared[] empty, with one WARN. `since` is
--since (sinceFrom `flag`), else the first --project's seen stamp (`seen`), else now less SEEN_DAYS days (`default`);
`until` is --now. The window is [since, until] by each line's own `ts`, never the stop's since. Exit 0, or 2 (no
stdout, one `unfinished-rollout:` line): a missing tasks dir, a --now or --since that is no ISO time, or a script
unloadable.

`stops-seen` stamps a project's last default orient: ${THREAD_ORIENT_SEEN_FILE:-${XDG_STATE_HOME:-~/.local/state}/
thread/orient-seen.json}, {"v": 1, "projects": {<normed project>: <UTC stamp>}[, "put": {<stop key>: <UTC stamp>}]}, one
file per Mac, written under a lock beside it through a temp file and a rename, keeping the later of the old and new
stamps. `--put <key>` (repeatable; p72-6) records a card put whose `stop.once` is true by its `stop.keys[0]`, at --at,
keeping the key's first stamp; every later write keeps `put`. With a --put the --project may be left out (a sitting over
every project). Orient § 3.7 runs it with
the stop-cards read's `until` on every default project run once § 3's report is shown, with cards or without (with
cards, once his answers land); a stopped or unanswered ask writes none. It prints {project, seen[, put]}. Exit 0, or 2:
an --at that is no ISO time, a --project that names none, neither a --project nor a --put, a --put that is no 12-hex key,
or a file that cannot be written.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py spend-ahead --rank <rank.json>
        --tasks <slug,...> [--repo <Project root> | --rollout <slug>] [--now <iso>] [--tasks-dir <dir>]

`spend-ahead` (p60-3, ADR 0034's 2026-12-03 amendment; schedule § 1.5's **The month line**, its one caller) reads, ahead
of a run and before any note is written, whether this month looks set to cross the standing approval's month line, and
builds the one question that puts it (AskUserQuestion's form, `skills/_shared/asking.md` § 6's Sign-off Framing: no
recommendation) and the record his yes would write. It is the one copy of these rules; the sums are its, never the
session's arithmetic. It writes nothing and takes no lock.
- The limit, resolved before any task is read and never from a task note (a counted task holds no stamp of its own):
  with `--rollout` (a join) `_standing_limit(None, <rollout note>)`, the rollout's own stamp, else its Project root's
  settings; with `--repo` (schedule § 0's path) `_settings_limit` over rollout-settings.py's `resolve(repo=<path>)`;
  with neither the same over `resolve(repo=None)`. A serial note holds no `Project root:` line
  (serial-rollout-template.md), so a Leg's `approve-gates --standing` resolves `[defaults]` or the built-in, never a
  repo table: schedule § Serial path passes neither flag, whatever S4's display `<t>` read. `--repo` with `--rollout`
  is a usage error. All the run's counted tasks are unstamped, so they all resolve this one limit and month line.
- The tasks: each --tasks slug's note directly in the tasks dir. One counts when it reads as queued
  (reconcile-rollout.py's _queue_state), its frontmatter holds no `spend_approval_usd:` key (readable or not), and at
  least one of: its rank row's `gates` holds `spend` (a `gates` that is not a list names none, as preflight's
  gates_of reads it); its note holds a `spend:` bullet under `## Gated inputs (awaiting sign-off)`; its note holds his
  named ceiling (gated_inputs.py's spend_ahead reads `named`). Each other goes to `skipped[]` with its why: `not queued
  (<state>)`; `its own limit (the month-line answer's, asked <date>)`, when its stamp equals the amount its `- Month
  line:` bullet names (gated_inputs.py's month_line_record: schedule § 3.6's rule, the answer's record and never a limit
  he named); `its own limit (named)`, for any other stamp, an unreadable one included; `no spend gate recorded`.
- A task's amount is gated_inputs.py's `spend_ahead().usd + unpriced × limit` (a gate naming no amount counts at the
  line). Its stamp is `max(limit, the amount rounded up to whole dollars)` when spend_ahead read it from its gate lines
  alone, each priced by the standing reading (how `gates`, exact, nothing unpriced), else the limit; `covered` is
  amount <= stamp, so a prose or named amount above the limit is shown as a yes does not fully cover it.
- `signed` is reconcile-rollout.py's _StandingLedger (rollout path the `--rollout` note or None, --dry-run, so
  unlocked) `spent(<the line's _month_line_key>)`, every untagged line included, as the engine's own read counts
  (fails closed). `otherLines` is {total, named, shared, tags} from its lines() over every key but this line's and
  UNTAGGED: named sums the `task` and `rollout` keys (limits named for a task or a rollout, a month-line answer's
  included), shared the other settings tags, and tags names each shared tag holding a signing, in file:repo,
  file:defaults, built-in order. With the limit at 0 nothing is read and both are 0.
- `add` is the counted amounts' sum, `total` signed + add, `grant` the stamps' sum, and `ask` is `limit > 0`, at least
  one task counted, and `total > limit`: strict, since the line is inclusive, as covered() is. With no task counted
  nothing is asked, a month whose `signed` is already past the line included: its yes would record nothing.
- Window: the calendar month of --now (default now), local time, each ledger line placed by its own stamp's month, as
  reconcile-rollout.py's _standing_month_spend places it; otherLines has the same window. The task amounts, the stamps
  and the grade are attributes, read as they are now.
When `ask`, `questions` holds the one question {question, header MONTH_HEADER, multiSelect false, options}: its text
`<Month YYYY>'s standing approvals look set to cross the US$<L> month line (<source>). Signed so far: US$<signed>. This
run could add US$<add>: <each task>. Together: US$<total>.`, each task `[[slug]] US$<amount> (<its words>)` (a raised
one, its stamp above the limit, adds `; above US$<L> for one task: a yes signs it up to US$<stamp>` inside the brackets,
one a yes does not cover `; above US$<L> for one task: a yes covers US$<L> of it, so its spend may still reach you
mid-run`), then, when otherLines.total > 0, `Another US$<Z> is signed this month outside this line: US$<A> on limits
you named for a task or a rollout, US$<B> on the settings' <tags> line.` (a part at 0 left out). Its options are
MONTH_OPTIONS, YES_DESCRIPTION (what the yes signs: each counted task its own US$<L> a spend it can price and its own
US$<L> month line, a raised task its stamp, up to US$<grant> this month across them, with what still reaches him) and
KEEP_DESCRIPTION, no recommendation. `record` holds, per counted task, {slug, spend_approval_usd: its stamp, line:
gated_inputs.py's month_line_bullet}, which schedule step 7 (or S6, or Join) writes only on his yes. Neither is filled
unless `ask`.
`statement` is step 8's `Month line:` opening, printed on every exit 0, with no task counted too: off (`Month line:
standing approval off (<source> 0): every spend gate reaches you mid-run; nothing asked.`), none counted (`…; this run
holds no spend its grades name: nothing asked.`), under (`…; this run could add US$<add>: under the line, nothing
asked.`) or asked (`…; this run could add US$<add>, together US$<total>: asked.`), each `…` being `Month line: <Month
YYYY> US$<signed> signed of the US$<L> line (<source>)`.
stdout is one JSON line, keys in this order: {"schema", "month", "ask", "line": {"source", "limit"}, "signed",
"otherLines": {"total", "named", "shared", "tags"}, "add", "total", "grant", "tasks": [{"slug", "usd", "how",
"unpriced", "malformed", "stamp", "covered", "words"}], "skipped": [{"slug", "why"}], "questions", "record": [{"slug",
"spend_approval_usd", "line"}], "statement"}, amounts as JSON numbers. Exit 0 a reading; 1 (no stdout, one
`unfinished-rollout: spend-ahead:` line, nothing asked) when the rank, a named note, the --rollout note, the ledger or
the settings cannot be read; 2 (no stdout, one `unfinished-rollout:` line) on a usage error or an unloadable script.
"""
import argparse
import fcntl
import importlib.util
import json
import math
import os
import re
import shlex
import signal
import subprocess
import sys
import tempfile
import unicodedata
from datetime import datetime, timedelta, timezone
from decimal import ROUND_CEILING, Decimal
from pathlib import Path
from types import SimpleNamespace

DEFAULT_TASKS_DIR = Path(os.path.expanduser("~/repos/obsidian/Work/Tasks"))
RR_SRC = Path(__file__).resolve().parent.parent.parent / "execute/scripts/reconcile-rollout.py"
MS_SRC = Path(__file__).resolve().parent.parent.parent / "execute/scripts/merge-settings.py"   # named, never loaded
SC_SRC = Path(__file__).resolve().parent / "serial-chains.py"
GI_SRC = Path(__file__).resolve().parent / "gated_inputs.py"
RUN_RECORD_SRC = Path(__file__).resolve().parent / "run_record.py"
LEG_SRC = Path(__file__).resolve().parent.parent.parent / "execute/scripts/leg.py"
LI_SRC = Path(__file__).resolve().parent.parent.parent / "execute/scripts/lead-integrate.py"
TEMPLATE = Path(__file__).resolve().parent.parent.parent / "schedule/rollout-template.md"
SELF_ROLLOUT_SH = Path(__file__).resolve().parent.parent.parent / "execute/scripts/self-rollout-check.sh"
RR_NAMES = ("Note", "_scan", "_queue_state", "_counts", "_project_root", "_wikilink_slug", "_scalar", "_status",
            "_valued", "never_started", "approved_unrun", "incomplete", "_shape", "SHAPES", "_priority", "lead_holds",
            "PRIORITY_WEIGHTS", "_dep_entries", "_fold_unit", "_dep_status", "_live_rollout", "_start_unattended",
            "_record_read", "_stop_state", "_truthy_flag", "_scheduled_hold", "_parse_ts", "_share_walks",
            "_walk_of", "_note_index",
            "_capacity_state", "_cap_in_force", "_away_state", "_running_by_rollout", "_Leases", "_surface_wait_read",
            "_surface_wait_write", "_surface_wait_drop", "_surface_wait_path", "_surface_wait_live",
            "LEG_LEASE_LAPSE",   # leg_session's closing-Leg clock (P44-4), read through LEG.rr
            # the Waiting list's room while the budget admits (p57-6)
            "_budget_on", "_weights_of", "_room_sum", "_room_sub", "_room_add", "_room_fits", "WEIGHT_BUILT_IN",
            "WEIGHT_ZERO", "WEIGHT_PARTS",
            # needs-you's readers (p48-1)
            "_gated", "_standing_limit", "_ask_why", "_bounce_why", "_month_why", "_StandingLedger", "_norm_gate",
            "_month_line_key",   # each limit's own month line (p48-2)
            "_hold_until", "_resolve_holds", "_record_state", "_pr", "needs_human", "BLOCKED_SECTIONS",
            "GATE_PENDING_SECTION", "APPROVED_GATES_SECTION", "GATE_BOUNCE_SECTION",
            "_felt_checks",   # the Felt checks (p52-2): an older reconcile-rollout.py fails to load, loudly
            "_log_entries", "_entry_waits", "_deferred_out", "_foreign_waits",   # the wait-phrase rule (p57-4)
            "_engine_reads_take_out",   # needs-you's set-aside read on an engine from before p39-14
            # a task taken out more than once (p39-21): needs-you's row and the Pickup sweep's rule
            "TAKEN_OUT_KEY", "TAKEN_OUT_NEXT_KEY", "TAKEN_OUT_REWRITE", "_take_out_history",
            "_take_out_recommendation",
            # the Lead hand-over (p55-5): `waiting`'s leads, needs-you's hand-over item and the check's state line
            "_handing_over", "_hand_over_open", "_hand_over_opened", "HAND_OVER_UNOPENED_MINUTES",
            # spend-ahead's month line (p60-3)
            "_settings_module", "_settings_limit", "SPEND_APPROVAL_KEY", "UNTAGGED", "_stamp_value",
            # needs-you's changed-for-you rows (p47-16): an older reconcile-rollout.py fails to load, loudly
            "_settings_notes", "_settings_open_rows", "MERGE_SETTINGS_SECTION",
            # needs-you's owner, since and why (p71-3), and a Stops pass's mark
            "_block_stamp", "_rec_ts", "_utc_z", "_felt_state", "STOPS_PASS_SECTION", "_pass_mark_key", "_pass_marks",
            # the Stops pass (p71-4): `stops`' held reading (held_of), its serial rows' fingerprint, its stands reading
            "_block_fingerprint", "moving_verdict", "MovingError", "_paused", "_catching_up", "_stops_post",
            "PAUSED_FOR_KEY", "SIGN_OFF",
            # the Stops pass's routes (p72-1): route_of, state B and C, the cards' probe
            "_pass_entries", "_sign_in_server", "_launch_servers", "_launch_items", "_read_only_read", "_gate_precedent",
            "_upkeep_refusal", "_start_unattended", "_carried_fix", "HANDED_BACK_KEY", "_gate_stage",
            # a settled publish (p72-2): the one reading needs-you's owner and sign-ruling share
            "_pass_refusal", "_gate_refusal", "_settled_publish", "_his_signature",
            "QUIET")   # pause_kind's `quiet` (p69-4): an older reconcile-rollout.py fails to load, loudly
SC_NAMES = ("parse_token", "fmt_token", "overlaps", "overlap_pairs", "read_surfaces", "norm_origin", "Git", "repo_parts",
            "checkout_of", "checkouts_of", "read_chain_copies", "rank_tokens", "read_estate_rank")
GI_NAMES = ("sweep", "body_of", "SPEND", "CREDENTIAL", "IRREVERSIBLE")
RUN_RECORD_NAMES = ("record_path", "read_cleared")
LEG_NAMES = ("Chain", "chain_read", "hold_of", "write_set", "write_rows", "Refuse", "order_key", "first_by", "restart_of",
             "leg_outcome", "leg_session_of", "waiting_listed", "open_leg_lapsed", "leg_weight",
             "parse_log",   # needs-you's since of a serial set-aside (p71-3)
             "dependants",  # `stops`' serial rows (p71-4)
             "Lock", "chain_emptied")   # the held move (p72-13): engine-snapshot.py's lock, held_move's empty chain
CLOSED = {"done", "dropped"}
PICKUP_CAP = 5
STUCK_HALT = "nothing can start"   # execute § 7's stuck halt, as its reason opens (parallel_hold, halted_startable)
UNLANDED = ("queued", "running", "awaiting-integration", "integrating", "set-aside")  # `branches`: not yet merged
SC = None   # serial-chains.py, loaded by cmd_check and cmd_pickups (load_sc)
LEG = None  # leg.py, loaded once the first unfinished serial note is read (load_leg)
LI = None   # lead-integrate.py, loaded by needs-you once a parallel set-aside needs its Human fix (load_li)
LI_NAMES = ("task_inputs", "auto_retry_verdict")
CHAINS = {}  # chain_read_of's reads: one leg.py read per serial note per process (every verb here writes no note)
ENGINES = {}  # legacy_engine's reads: one probe read per distinct Engine snapshot per process, keyed by path and probe
# The text that marks an engine from P41-3 on (legacy_engine): argparse names this flag in every copy of this script
# from P41-3 on, and no older copy carries it.
SURFACE_WAIT_PROBE = "--surface-wait"
# The text that marks an engine from p71-1 on (ADR 0090 d2): its serial_waits counts a dependency in the later-ward
# yield's free test (leads_back), and no older copy carries this text. A stamped chain whose snapshot lacks it keeps
# the old free test (serial_resume_hits), as its own begin still does.
HOLD_CYCLE_PROBE = "def leads_back("
# The text that marks an engine from p71-2 on (ADR 0090 § p71-2): its leg.py's hold_of narrows a set-aside row to what
# of its work stands and prints the old reading as `byCell`, which this script reads, and no older copy carries this
# text. A stamped chain whose snapshot lacks it reads every chain by the old rule (serial_resume_hits), as its own
# begin still does.
ASIDE_HOLD_PROBE = "byCell"
# The readers that read a stamped serial chain by the rule its own engine holds, each keyed by its note's stamp
# (serial_resume_hits, legacy_engine): the probe, and the task its text came in with. old_engine asks each in turn
# (p72-13): the chains the Stops pass moves to the current engine while they are held.
ENGINE_READERS = ((SURFACE_WAIT_PROBE, "P41-3"), (HOLD_CYCLE_PROBE, "p71-1"), (ASIDE_HOLD_PROBE, "p71-2"))
# The text that marks an engine from p72-5 on (ADR 0090 § p72-5): its `stops` reads a parallel set-aside's or gate's
# dependants (parallel_extras) and its reconcile-rollout.py `defer` takes --closure, and no older copy carries this
# text. A parallel rollout stamped on a snapshot that lacks it keeps rule 5 for the Stops pass's rules 1 and 4 (its
# `defer` runs from that root), as reconcile-rollout.py's _stops_refuse reads it, and its stop card's `stop.closure` is
# false (p72-12, stop_card), so orient § 3.7 lands its plain `defer`.
PARALLEL_DEFER_PROBE = "def parallel_extras("
SURFACE_DEADLINE = 240.0   # check --surface-wait's own deadline, seconds ($THREAD_SURFACE_CHECK_DEADLINE)


def die(msg):
    print(f"unfinished-rollout: {msg}", file=sys.stderr)
    sys.exit(2)


class SurfaceDeadline(BaseException):
    """check --surface-wait's deadline cut the computation (exit 4, `unanswered`). A BaseException, never an Exception,
    so the `except Exception` handlers on the check's path (chain_hold, chain_read_of, load_module, reconcile-rollout.py's
    own) never swallow it as an unreadable chain or note: it always reaches surface_wait_check."""


class Parser(argparse.ArgumentParser):
    """argparse's errors as the script's one-line exit 2 (subparsers inherit the class)."""

    def error(self, message):
        die(message)


def load_module(name, src, names, label):
    """A sibling script as a module (side-effect-free on import), as reconcile-project.py loads one."""
    sys.dont_write_bytecode = True
    try:
        spec = importlib.util.spec_from_file_location(name, src)
        if spec is None or spec.loader is None:
            raise ImportError("no loader for this path")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        for n in names:
            getattr(mod, n)
        return mod
    except Exception as e:  # noqa: BLE001 — any failure to load is the same exit-2 condition
        die(f"cannot load {src} ({label}): {e}")


def load_rr():
    return load_module("reconcile_rollout", RR_SRC, RR_NAMES, "skills/execute/scripts/reconcile-rollout.py")


def load_sc():
    """serial-chains.py: the surface grammar and norm_origin (its one copy). `running` loads it only through leg.py, for
    an unstamped serial note."""
    global SC
    if SC is None:
        SC = load_module("serial_chains", SC_SRC, SC_NAMES, "skills/_shared/scripts/serial-chains.py")
    return SC


def load_leg(rr):
    """leg.py as a module (ADR 0060: a chain's hold is leg.py's hold_of, its one copy), sharing this script's
    reconcile-rollout.py and serial-chains.py. Loaded only once an unfinished serial note is read (by `running`, an
    unstamped one)."""
    global LEG
    if LEG is None:
        LEG = load_module("thread_leg", LEG_SRC, LEG_NAMES, "skills/execute/scripts/leg.py")
        LEG.rr, LEG.sc = rr, load_sc()
    return LEG


def load_li(rr):
    """lead-integrate.py as a module (its auto_retry_verdict is the Human fix's one copy, ADR 0035), sharing this
    script's reconcile-rollout.py. Loaded only once needs-you reads a parallel set-aside."""
    global LI
    if LI is None:
        LI = load_module("thread_lead_integrate", LI_SRC, LI_NAMES, "skills/execute/scripts/lead-integrate.py")
        LI.rr = rr
    return LI


# ---- git ---------------------------------------------------------------------------------------

def git_env():
    """The caller's env minus git's repo-local names (GIT_DIR & co.), as landing-register.py scrubs them."""
    try:
        names = subprocess.run(["git", "rev-parse", "--local-env-vars"], capture_output=True, text=True,
                               timeout=30).stdout.split()
    except (OSError, subprocess.SubprocessError):
        names = []
    env = dict(os.environ)
    for name in names:
        env.pop(name, None)
    return env


def norm_origin(url: str) -> str:
    """serial-chains.py's norm_origin, the one copy (cmd_check loads it before the first origin_of call)."""
    return load_sc().norm_origin(url)


def origin_of(path: Path, env):
    """The normalised origin URL of the git repo at path, or None (not a directory, not a repo, no origin)."""
    if not path.is_dir():
        return None
    try:
        r = subprocess.run(["git", "-C", str(path), "remote", "get-url", "origin"], env=env,
                           capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return None
    url = r.stdout.strip()
    return norm_origin(url) if r.returncode == 0 and url else None


def same_repo_rule(rr, repo: Path, env, warns):
    """(same_repo, repo_origin): the same-repo rule (Rules, above) as a function of (slug, note, warn=True): the
    realpaths of the note's expanded Project root and of `repo` are equal, or both origins are readable and equal once
    normalised, each root's origin read once. WARNs a note with no Project root line, or a root with no origin here."""
    repo_real = os.path.realpath(repo)
    repo_origin = origin_of(repo, env)
    origins = {}

    def same_repo(slug, note, warn=True):
        root = rr._project_root(note)
        if root is None:
            if warn:
                warns.append(f"WARN: {slug}: no Project root line: not counted")
            return False
        if os.path.realpath(root) == repo_real:
            return True
        if str(root) not in origins:
            origins[str(root)] = origin_of(root, env)
        o = origins[str(root)]
        if o is None:
            if warn:
                warns.append(f"WARN: {slug}: Project root {root} is not a git repo with an origin here: "
                             "matched on its path only")
            return False
        return repo_origin is not None and o == repo_origin

    return same_repo, repo_origin


class SelfRollout:
    """skills/execute/scripts/self-rollout-check.sh as a read-only child, memoised (ADR 0064): `--in-place <path>`, the
    twin's realpath or None, and `--resolve <Local:> <slug>`, (exit, stdout, stderr). Run with the repo-local git env
    scrubbed (git_env), stdin from /dev/null."""

    def __init__(self, env):
        self.env, self._twin, self._res = env, {}, {}

    def _run(self, *argv):
        try:
            r = subprocess.run(["bash", str(SELF_ROLLOUT_SH), *argv], env=self.env, capture_output=True, text=True,
                               timeout=120, stdin=subprocess.DEVNULL)
        except (OSError, subprocess.SubprocessError) as e:
            return 2, "", f"cannot run {SELF_ROLLOUT_SH}: {e}"
        return r.returncode, r.stdout.strip(), r.stderr

    def twin(self, path):
        """The in-place twin of the rollout clone `path` is in (`--in-place`; a toplevel gives the twin's toplevel), or
        None when it is no rollout clone."""
        key = str(path)
        if key not in self._twin:
            rc, out, _err = self._run("--in-place", key)
            self._twin[key] = os.path.realpath(out) if rc == 0 and out else None
        return self._twin[key]

    def resolve(self, local, slug):
        key = (str(local), slug)
        if key not in self._res:
            self._res[key] = self._run("--resolve", str(local), slug)
        return self._res[key]


# ---- projects ------------------------------------------------------------------------------------

def norm_project(rr, value) -> str:
    name = rr._wikilink_slug(rr._scalar(value)) or ""
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def projects_of(rr, note):
    return {p for p in (norm_project(rr, v) for v in note.get_list("projects")) if p}


def project_label(rr, note) -> str:
    names = [rr._wikilink_slug(rr._scalar(v)) for v in note.get_list("projects")]
    return ", ".join(n for n in names if n) or "no project"


def project_slug(name) -> str:
    """estate-dispatch.py's project_slug restated (schedule step 6's note slug, and the clone slug of ADR 0064): NFKD-folded
    to ASCII, lower-cased, apostrophes (' and ’) deleted, every other run outside [a-z0-9] a `-`, the ends trimmed
    ("Lachy's Tools" -> lachys-tools). Idempotent on a slug; tests/unfinished-rollout.test.sh P8e binds the copy."""
    s = str(name or "").replace("'", "").replace("\u2019", "")
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def clone_slug_ok(slug) -> bool:
    """Whether a project slug can name a clone of its own (P is defined, ADR 0064): non-empty, not `rollout`, and not
    ending in `-rollout`, whose clone `<T>-<slug>-rollout` would read as another clone's."""
    return bool(slug) and slug != "rollout" and not slug.endswith("-rollout")


def short_alias(slug) -> str:
    """The engine's shortAlias (task.workflow.js; lead-integrate.py short_alias): a leading `<project>-` segment
    dropped. A task's branch is `audit-fix/<shortAlias(slug)>`; tests/unfinished-rollout.test.sh P11 binds the copy."""
    i = slug.find("-")
    return slug if i == -1 else slug[i + 1:]


def find_task(tasks_dir: Path, slug: str):
    """A task note by name: the root copy, else the first under Archive/ (as reconcile-rollout's index)."""
    root = tasks_dir / f"{slug}.md"
    if root.is_file():
        return root
    archive = tasks_dir / "Archive"
    if archive.is_dir():
        found = sorted(archive.rglob(f"{slug}.md"))
        if found:
            return found[0]
    return None


# ---- the check -----------------------------------------------------------------------------------

def link_slug(rr, note, key) -> str:
    return (rr._wikilink_slug(rr._scalar(note.get(key))) or "").lower()


def tags_of(rr, note):
    return {rr._scalar(t).lower() for t in note.get_list("tags")}


def rollout_notes(rr, tasks_dir: Path, archive: bool):
    """(path, note, "root" | "archive") for each note tagged `rollout` directly in the tasks dir and, with
    archive, directly in Archive/. A missing folder or an unreadable note yields nothing. Each note is the process's
    one walk's (reconcile-rollout.py's _walk_of, p41-2), read afresh only when that walk did not parse it."""
    folders = (("root", tasks_dir), ("archive", tasks_dir / "Archive")) if archive else (("root", tasks_dir),)
    walked = rr._walk_of(tasks_dir).notes
    for where, folder in folders:
        for path in sorted(folder.glob("*.md")):
            note = walked.get(path)
            if note is None:
                try:
                    note = rr.Note(path)
                except (ValueError, OSError):
                    continue
            if "rollout" in tags_of(rr, note):
                yield path, note, where


def vault_root(tasks_dir: Path):
    """The vault root's realpath (the tasks dir's grandparent) when the tasks dir ends in Work/Tasks, else None."""
    real = Path(os.path.realpath(tasks_dir))
    return str(real.parent.parent) if real.parts[-2:] == ("Work", "Tasks") else None


def path_token(path, vault):
    """A path as a canonical token, literally: its realpath, then the vault mapping, else ('repo', realpath). No git."""
    real = os.path.realpath(os.path.expanduser(str(path)))
    if vault is not None:
        rf, vf = real.casefold(), vault.casefold()
        if rf == vf:
            return ("vault", "")
        if rf.startswith(vf + "/"):
            return ("vault", real[len(vault) + 1:])
    return ("repo", real)


def shape_of(rr, slug, note, warns, warned):
    """reconcile-rollout.py's _shape, with a WARN (once per note) for a value it does not know."""
    raw = rr._scalar(note.get("shape")).lower()
    if raw not in ("",) + tuple(rr.SHAPES) and slug not in warned:
        warned.add(slug)
        warns.append(f"WARN: {slug}: unknown shape {raw}: read as parallel")
    return rr._shape(note)


def note_state(rr, path, note, tasks_dir, mine):
    """The read a candidate gets: this project's, its label, never started, paused, complete, incomplete, pausing
    (pause_requested), its protocol_version (rules 3-5 refuse one not at 5: old_protocol), catchUp and handOver. An
    Engine catch-up (rr._catching_up, p54-14) is the engine's own move, never a pause someone made: under it `paused`
    reads "" and `pauseRequested` false, so a catch-up is never superseded, never refused as pausing, and joined (its
    `catchUp` the stamp, else its open line's ts). A Lead hand-over (rr._handing_over, p55-5) reads the same way, its
    `handOver` the `paused:` stamp, else its open draining line's."""
    linked, index = rr._scan(path, tasks_dir)
    fresh, why = rr.approved_unrun(note, linked)
    counts = rr._counts([dict(zip(("state", "setAsideAt"), rr._queue_state(t))) for _, t in linked])
    catch_up = ""
    if rr._catching_up(note):
        catch_up = rr._scalar(note.get("paused")) if rr._valued(note.get("paused")) else ""
        if not catch_up:
            es = rr._engine_snapshot_mod()
            op = es.catch_up_open(note.render()) if es is not None and hasattr(es, "catch_up_open") else None
            catch_up = op["ts"] if op is not None else "its drain"
    hand_over = ""
    if rr._handing_over(note):
        ho = rr._hand_over_open(note)
        hand_over = (rr._scalar(note.get("paused")) if rr._valued(note.get("paused")) else "") or \
            (ho["since"] if ho is not None else "its drain")
    paused = rr._scalar(note.get("paused")) if rr._valued(note.get("paused")) and not catch_up and not hand_over \
        else ""
    sign_off = bool(paused) and rr._scalar(note.get("paused_for")).lower() == "sign-off"
    waiting = sorted(p.stem for p, t in linked if rr._queue_state(t) == ("set-aside", "gate")) if sign_off else []
    return {
        "slug": path.stem, "mine": bool(projects_of(rr, note) & mine), "label": project_label(rr, note),
        "paused": paused, "fresh": fresh, "why": why, "status": rr._status(note) or "no status",
        "signOff": sign_off, "waiting": waiting,
        "complete": counts["total"] >= 1 and counts["merged"] == counts["total"],
        "supersedes": link_slug(rr, note, "supersedes"), "incomplete": rr.incomplete(path, note, linked, index),
        "pauseRequested": rr._truthy_flag(note.get("pause_requested")) and not catch_up and not hand_over,
        "protocol": rr._scalar(note.get("protocol_version")),
        "catchUp": catch_up,
        "handOver": hand_over,
    }


def state_line(c) -> str:
    return (f"awaiting sign-off since {c['paused']}: {links(c['waiting'])}" if c["signOff"]
            else f"catching up since {c['catchUp']}" if c.get("catchUp")
            else f"handing over since {c['handOver']}" if c.get("handOver")
            else f"paused {c['paused']}" if c["paused"] else "never started" if c["fresh"]
            else f"has run: {c['why']}")


def ceremony_warn(c) -> str:
    return (f"WARN: {c['slug']}: every task merged but its completion ceremony never ran (status "
            f"{c['status']}): run its ## Post-rollout steps — not counted as unfinished")


def chain_hold(rr, path, tasks_dir):
    """leg.py's hold_of for one serial note, in-process (ADR 0060): (hold, None), or (None, <why>) when leg.py cannot
    read the chain. The hold also carries `ws`, what its next Leg writes (leg.py's write_set for Leg n_next), and
    `wsFolders`, the launch folders of the rows that write set reads (write_rows): ADR 0067 d4's order and interim;
    and `smoke`, what that Leg smokes (smoke_set: its smoke list's done rows' cells, p71-2), serial_waits' smoke(C); and
    `openWs`, what its open Leg writes (write_set for that Leg; [] with none), which serial_waits' (M) meets; and
    hold_of's own `rank`, `captured` (the rank-led order's inputs) and `holding` ((O)'s holder half, ADR 0067 d9); and
    `engineStamp`, the note's `engine_snapshot:` (None when unstamped), which serial_resume_hits reads for the legacy
    reader rule (legacy_engine, P41-3); and hold_of's `waits` and `onlyWaits` (ADR 0090 d2, d3: what its rows wait on,
    and whether the chain only waits), which serial_waits' later-ward yield and cycle_read read."""
    leg = load_leg(rr)
    _ctx, chain, read, why = chain_read_of(rr, path, tasks_dir)
    if why is not None:
        return None, why
    try:
        hold = leg.hold_of(chain, read)
        hold["ws"] = leg.write_set(chain, read["n_next"])
        hold["smoke"] = leg.smoke_set(chain, read["n_next"])
        hold["wsFolders"] = [r.folder for r in leg.write_rows(chain, read["n_next"]) if r.folder]
        hold["openWs"] = leg.write_set(chain, hold["open"]["n"]) if hold["open"] is not None else []
        hold["copied"] = copied_of(chain.note, path.stem, [])
        hold["engineStamp"] = rr._scalar(chain.note.get("engine_snapshot")) or None
        return hold, None
    except leg.Refuse as e:
        return None, e.msg
    except Exception as e:  # noqa: BLE001 — any unreadable chain fails closed to its whole claim
        return None, f"{type(e).__name__}: {e}"


def chain_read_of(rr, path, tasks_dir, now=None):
    """leg.py's Chain and chain_read for one serial note, read once per process and kept in CHAINS (every verb here
    writes no note, so a second read would read the same, as the shared walk's p41-2 rule): (ctx, chain, read, None), or
    (None, None, None, <why>) when leg.py cannot read the chain. chain_hold and `waiting` read it. The ctx carries
    `now`, the verb's clock (its --now, else the clock's now at the read), as leg.py's own ctx does: a row's
    `scheduled:` hold (leg.py's chain_now, p60-5) and leg_weight's past peaks read it. The first read in a process
    keeps its clock, so `waiting` reads every chain with its --now before chain_hold reads one."""
    key = (os.path.realpath(path), os.path.realpath(tasks_dir))
    if key not in CHAINS:
        leg = load_leg(rr)
        ctx = SimpleNamespace(rollout=path, tasks=tasks_dir, vault=tasks_dir.parent.parent, slug=path.stem,
                              archived=False, now=now or datetime.now().astimezone())
        try:
            chain = leg.Chain(ctx)
            CHAINS[key] = (ctx, chain, leg.chain_read(ctx, chain), None)
        except leg.Refuse as e:
            CHAINS[key] = (None, None, None, e.msg)
        except Exception as e:  # noqa: BLE001 — any unreadable chain fails closed to its whole claim
            CHAINS[key] = (None, None, None, f"{type(e).__name__}: {e}")
    return CHAINS[key]


def serial_notes(rr, notes, tasks_dir, warns, mine, warned, skip=None):
    """The unfinished serial notes: root-level, `shape: serial`, neither done nor dropped, not complete (a complete
    one is dropped with the ceremony WARN, unless its hold's `pending` names a done row not yet landed from its Chain
    copies, ADR 0067 d3: the hold is read first), each with its state, its whole claim (`claim`), what it holds
    (`tokens`: the whole claim, or a stuck chain's unlanded rows' surfaces, ADR 0060), what a stuck one released
    (`released`), its unlanded rows' surfaces in any state (`unlanded`: the rows not done, `undone`, and those `pending`
    rows), the hold's `scope`, and for ADR 0067 d4's order and interim
    its first `began` stamp, its `open` Leg ({n, folder}) and what that Leg writes (`openWs`), its unlanded rows'
    launch `folders`, and what its next Leg writes (`ws`, with those rows' launch folders, `wsFolders`), and for ADR
    0067 d9 its estate `rank`, `captured:` and `holding` (its rows in progress and done rows not yet landed); an
    unreadable chain has none of those but `ws`, its whole claim (`readable` False), with `rank` and `captured` read
    from its frontmatter. Each entry, an unreadable one too, carries `engineStamp`, its `engine_snapshot:` (None when
    unstamped: legacy_engine, P41-3), and hold_of's `waits` and `onlyWaits` (ADR 0090 d2, d3; [] and False for an
    unreadable chain), and for p71-2 its `smoke` (smoke_set: what its next Leg smokes), `cells` (hold_of's `byCell`,
    {unlanded, scope}: the reading before p71-2, which the legacy reader reads; its whole claim and `whole` for an
    unreadable chain) and `rows` (hold_of's, each with its `holds` and `holdsWhy`; [] for an unreadable chain).
    `skip` names a note left out (a resuming chain's own)."""
    out = []
    for path, note, where in notes:
        if where != "root" or rr._status(note) in CLOSED or shape_of(rr, path.stem, note, warns, warned) != "serial":
            continue
        if skip is not None and path.stem.lower() == skip.lower():
            continue
        c = note_state(rr, path, note, tasks_dir, mine)
        # The hold is read first: a chain whose rows are all done but not yet all landed from its Chain copies (its
        # `pending`, ADR 0067 d3) still holds their cells, so it is no complete note yet.
        hold, why = chain_hold(rr, path, tasks_dir)
        if c["complete"] and (hold is None or not hold["pending"]):
            warns.append(ceremony_warn(c))
            continue
        c["state"] = state_line(c)
        raw, tokens, bad = SC.read_surfaces(note), [], None
        if not raw:
            bad = "no surfaces"
        for r in raw:
            try:
                tokens.append(SC.parse_token(r))
            except ValueError as e:
                bad = f"surfaces: {r} is not a surface token ({e})"
                break
        if bad:
            warns.append(f"WARN: {c['slug']}: {bad}: read as any")
            tokens = [("any", "")]
        c.update(claim=tokens, tokens=tokens, unlanded=tokens, undone=tokens, pending=[], released=[], scope="whole",
                 why=f"{bad}: read as any, it holds everything" if bad else "", began=None, open=None, folders=[],
                 ws=tokens, wsFolders=[], openWs=[], readable=False, copied=copied_of(note, c["slug"], warns),
                 rank=SC.read_estate_rank(note, rr._parse_ts), captured=rr._scalar(note.get("captured")) or None,
                 holding=tokens, engineStamp=rr._scalar(note.get("engine_snapshot")) or None, waits=[],
                 onlyWaits=False, smoke=[], cells={"unlanded": tokens, "scope": "whole"}, rows=[])
        # The hold is read even when `surfaces:` reads as any: a schedule still meets `any` (tokens, scope whole), but a
        # --resume compares against the unlanded rows' own cells (hold_of reads them apart from the claim, and falls
        # back to the whole claim, `any` here, only on a bad cell), so one hand-edited note never halts every rollout.
        if hold is None:
            unreadable = f"its chain is unreadable ({why}): it holds its whole claim"
            c["why"] = c["why"] or unreadable
            warns.append(f"WARN: {c['slug']}: {unreadable}")
        else:
            if hold["warn"]:
                warns.append(f"WARN: {c['slug']}: {hold['warn']}")
            parse = lambda xs: [SC.parse_token(x) for x in xs]  # noqa: E731
            c.update(unlanded=parse(hold["unlanded"]), undone=parse(hold["undone"]), pending=list(hold["pending"]),
                     began=hold["began"], open=hold["open"], readable=True,
                     folders=[r["folder"] for r in hold["rows"] if r.get("folder")], ws=parse(hold["ws"]),
                     wsFolders=hold["wsFolders"], openWs=parse(hold["openWs"]), rank=hold["rank"],
                     captured=hold["captured"], holding=parse(hold["holding"]), waits=list(hold.get("waits") or []),
                     onlyWaits=bool(hold.get("onlyWaits")), smoke=parse(hold["smoke"]), rows=list(hold["rows"]),
                     cells={"unlanded": parse(hold["byCell"]["unlanded"]),
                            "scope": "whole" if bad else hold["byCell"]["scope"]})
            if not bad:
                c.update(scope=hold["scope"], why=hold["why"])
                if hold["scope"] == "stuck":
                    c.update(tokens=parse(hold["held"]), released=parse(hold["released"]))
        out.append(c)
    return out


def copied_of(note, slug, warns) -> bool:
    """Whether a serial note works its checkouts in Chain copies (`chain_copies:` present, ADR 0067 d2): two chains that
    both do share no index or HEAD, so they meet only file to file. A malformed key reads as in place, with a WARN."""
    try:
        return SC.read_chain_copies(note) is not None
    except ValueError as e:
        warns.append(f"WARN: {slug}: chain_copies: {e}: read as in place")
        return False


def released_warn(s, claimed) -> str:
    """A stuck chain released what this run claims (ADR 0060)."""
    return (f"WARN: [[{s['slug']}]] ({s['label']}; {s['why']}) released {SC.fmt_token(claimed)}, which this run "
            "claims: it reclaims it on resume and then waits its turn while this run holds it")


def union(*lists):
    """The tokens of several lists, each once, in order."""
    out = []
    for xs in lists:
        out += [t for t in xs if t not in out]
    return out


def turn(xs):
    """ADR 0067 d4, for a chain that works in place: the checkouts a token list names (serial-chains.py's checkout_of of
    each `repo:` token), as bare tokens."""
    return union([c for c in (SC.checkout_of(t) for t in xs) if c is not None])


def launch_checkouts(folders, git, vault):
    """L(folders): the checkouts some launch folders sit in (serial-chains.py's checkouts_of, the vault and a folder in
    no checkout skipped), as bare tokens."""
    return [("repo", p) for p in SC.checkouts_of([], folders, git.toplevel, vault)]


def works_in(s, git, vault):
    """U(s): the checkouts a chain still has work in, its unlanded rows' tokens' and their launch folders'. A stuck
    chain (scope `stuck`) works none: no Leg is open and nothing is claimable, so it uses no index or HEAD (ADR 0060:
    it holds only what it waits on, its unlanded rows' own surfaces)."""
    if s["scope"] == "stuck":
        return []
    return union(turn(s["unlanded"]), launch_checkouts(s["folders"], git, vault))


def next_works(s, git, vault):
    """T(s): the checkouts its next Leg would work in, its write set's and those rows' launch folders'."""
    return union(turn(s["ws"]), launch_checkouts(s["wsFolders"], git, vault))


def legacy_engine(stamp, probe=SURFACE_WAIT_PROBE, since="P41-3"):
    """Whether a serial chain stamped `engine_snapshot: <stamp>` runs an engine from before `since`, which lacks the
    rule `probe` marks (ADR 0043: it keeps its snapshot until one of its Legs closes `stopped:`, or a held move takes it,
    ADR 0090 § p72-13): None (current), or why not. The default probe is P41-3's surface-wait marker; serial_resume_hits
    also asks HOLD_CYCLE_PROBE (p71-1, ADR 0090 d2: the later-ward yield that counts a dependency). An empty or None
    stamp reads as current (an unstamped chain runs this tree). Otherwise the snapshot's skills/_shared/scripts/unfinished-rollout.py (the stamp's realpath, as
    engine-snapshot.py's real(stamp) reads it) is current when the text `probe` appears anywhere in it (SURFACE_WAIT_PROBE
    is `--surface-wait`: argparse names that flag in every copy from P41-3 on, and no older copy carries it); a copy it
    cannot read is `its engine snapshot <stamp> cannot be read (<err>)`, and one without the text `its engine snapshot
    <stamp> is from before <since>`. Memoised per path and probe in ENGINES."""
    if not stamp:
        return None
    path = Path(os.path.realpath(os.path.expanduser(stamp))) / "skills/_shared/scripts/unfinished-rollout.py"
    key = (str(path), probe)
    if key not in ENGINES:
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError as e:
            ENGINES[key] = f"its engine snapshot {stamp} cannot be read ({e.strerror or type(e).__name__})"
        else:
            ENGINES[key] = None if probe in text else f"its engine snapshot {stamp} is from before {since}"
    return ENGINES[key]


def old_engine(stamp):
    """Why a serial chain stamped `engine_snapshot: <stamp>` is still read by an older engine's rule (p72-13): the first
    legacy_engine reason of ENGINE_READERS, or None when its engine carries every probe (an unstamped chain runs this
    tree)."""
    return next((why for probe, since in ENGINE_READERS for why in [legacy_engine(stamp, probe, since)] if why), None)


def legacy_reach(s, git, vault):
    """Every place a Leg that serial chain s may still begin can reach, by its old begin's per-Leg re-check reach
    (serial_resume_hits' reach on each Leg's write set and launch folders), erring wide: its claim, its unlanded rows'
    tokens and its next Leg's write set, the checkouts each of those names (turn), and the checkouts of every unlanded
    row's and its next Leg's launch folders. An over-reach costs only today's halt (check --surface-wait's exit 5).
    serial_notes fills these keys for an unreadable chain too."""
    return union(s["claim"], s["unlanded"], s["ws"], turn(s["claim"]), turn(s["unlanded"]), turn(s["ws"]),
                 launch_checkouts(list(s["folders"]) + list(s["wsFolders"]), git, vault))


def order_key(rr, slug, began, rank=None, captured=None):
    """ADR 0067 d4's order, rank-led (d9; leg.py's order_key, its one copy, which land's actual-claim check and claim's
    rank read too): a chain that has begun before one that has not, then the estate rank (a stamped chain before an
    unstamped one, a later pass first, then the lower n), then the first to begin (never begun: the earlier
    `captured:`), else by slug. A stamp that will not parse reads as never begun, on either side alike."""
    return load_leg(rr).order_key(slug, began, rank, captured)


def parallel_hold(rr, path, note, linked, marker=True):
    """ADR 0060 d4: whether an unfinished parallel rollout holds its Project root against serial chains. {released,
    why, paused, halt, unreadable, busy, surfaceWait}, by one rule:
    - `marker` False (a reader on an engine snapshot from before P41-3, serial_resume_hits' legacy rule), or no
      surface-wait marker: released when nothing is running, integrating or awaiting Integration, a task is set aside,
      and it awaits sign-off (`paused_for: sign-off`), or it is not paused and its Run record's last open stop is a halt
      whose reason starts `nothing can start` (execute § 7's stuck halt). An unreadable record is not released. `busy`
      counts its tasks running, integrating or awaiting Integration: a call in flight still writes the root after a halt
      or during a pause's drain (check_resume reads it). `surfaceWait` is null.
    - A readable surface-wait marker (reconcile-rollout.py's _surface_wait_read `ok`; execute § 4.5 *Surface re-check*,
      P41-3): busy is its `integrating` tasks plus its `running` ones whose slug the marker's `live` lists (an
      `awaiting-integration` task never counts: `next` holds it); busy > 0 is not released, `<busy> task(s) running or
      in Integration`; busy 0 is released, why `surface wait: <the marker's why>`, whatever is set aside, paused or
      halted. A parallel rollout idle in a surface wait (no call in flight that its marker lists, no task integrating)
      holds no Project root against serial chains that read the marker: it launches nothing until its own Surface
      re-check passes, so no cycle forms.
    - An unreadable marker: the first rule exactly, never released (fail closed). `surfaceWait` is the marker's why,
      or `unreadable: <why>`."""
    states = [rr._queue_state(t)[0] for _, t in linked]
    stamped = rr._valued(note.get("paused"))
    # An Engine catch-up (p54-14) resumes by itself: an idle one keeps its Project root against serial chains. So does
    # a Lead hand-over (p55-5): a fresh lead resumes it.
    paused = (stamped or rr._truthy_flag(note.get("pause_requested"))) and not rr._catching_up(note) \
        and not rr._handing_over(note)
    sign_off = stamped and rr._scalar(note.get("paused_for")).lower() == "sign-off"
    lines = rr._record_read(path.stem)
    halt = None
    if lines is not None:
        stops = rr._stop_state(lines)["open"]
        if stops and stops[-1].get("cause") == "halt":
            halt = str(stops[-1].get("reason") or "")
    busy = sum(st in ("running", "integrating", "awaiting-integration") for st in states)
    sw = rr._surface_wait_read(path.stem) if marker else ("none", None, None)
    out = {"released": False, "why": "", "paused": paused, "halt": halt, "unreadable": lines is None, "busy": busy,
           "surfaceWait": None}
    if sw[0] == "ok":
        live = set(rr._surface_wait_live(sw[1]))
        busy = sum(st == "integrating" or (st == "running" and tp.stem.lower() in live)
                   for (tp, _t), st in zip(linked, states))
        why = str(sw[1].get("why") or "a surface wait stands")
        out.update(busy=busy, surfaceWait=why)
        if busy:
            out["why"] = f"{busy} task(s) running or in Integration"
        else:
            out.update(released=True, why=f"surface wait: {why}")
        return out
    if sw[0] == "unreadable":
        out["surfaceWait"] = f"unreadable: {sw[2]}"
    if busy:
        out["why"] = f"{busy} task(s) running or in Integration"
    elif "set-aside" not in states:
        out["why"] = "no task set aside"
    elif sign_off:
        out.update(released=True, why="awaiting sign-off")
    elif paused:
        out["why"] = "paused"
    elif lines is None:
        out["why"] = "its Run record is unreadable"
    elif halt is not None and halt.startswith(STUCK_HALT):
        out.update(released=True, why=f"halted: {halt}")
    else:
        out["why"] = "not halted on its set-asides"
    if out["released"] and sw[0] == "unreadable":
        out.update(released=False, why=f"{out['why']}, but its surface-wait marker is unreadable ({sw[2]})")
    return out


def serial_remedy(s) -> str:
    """R3's remedy for a live serial note, naming whose note it is."""
    if s["fresh"]:
        drop = (f"run it (`/thread:execute [[{s['slug']}]]` from its first row's launch) or stamp [[{s['slug']}]] "
                "`status: dropped` to free its tasks (step 1 then takes them again), then re-run; declare `surfaces:` on "
                "its tasks before re-scheduling them if the claim was too broad")
        return f"{s['slug']} is incomplete: {s['incomplete']}; {drop}" if s["incomplete"] else drop
    return "wait for it to finish, or /thread:status then /thread:repair"


def named_tasks(rr, tasks_csv, tasks_dir):
    """[(slug, Note)] for each --tasks slug, found root-first, then under Archive/; a missing one is exit 2."""
    slugs = [s.strip() for s in tasks_csv.split(",") if s.strip()]
    if not slugs:
        die("--tasks names no task")
    out = []
    for s in slugs:
        name = rr._wikilink_slug(s) or s
        path = find_task(tasks_dir, name)
        if path is None:
            die(f"--tasks {name}: no note at {tasks_dir / (name + '.md')} or under Archive/")
        try:
            out.append((name, rr.Note(path)))
        except ValueError as e:
            die(f"--tasks {name}: {e}")
    return out


def rerun_of(rr, args) -> str:
    """This run's own /thread:schedule arguments, for a remedy that re-runs it: the --project name, else --tasks."""
    if args.project is not None:
        return rr._wikilink_slug(args.project) or args.project.strip()
    return f"--tasks {args.tasks}"


def run_projects(rr, args, tasks_dir, warns):
    """The run's project set: {norm(--project)}, or the intersection of the --tasks notes' projects."""
    if args.project is not None:
        return {norm_project(rr, args.project)} - {""}
    mine = set.intersection(*(projects_of(rr, note) for _, note in named_tasks(rr, args.tasks, tasks_dir)))
    if not mine:
        warns.append("WARN: the named tasks share no project: no unfinished rollout counts as this project's")
    return mine


def would_take(rr, args, tasks_dir, mine):
    """The refusal's `this run would have taken:` stderr line (ADR 0078 d7), as a list of that one line, [] when the run
    would have taken nothing: --tasks's names, else schedule step 1's filter over --project (`mine`): open task notes
    directly in the tasks dir, tagged `task` and neither `rollout` nor `decisions`, on the project, on no live rollout.
    A task a refusal stops is otherwise named nowhere, so an orient that reports the refusal reports them too."""
    if getattr(args, "tasks", None):
        names = [name for name, _ in named_tasks(rr, args.tasks, tasks_dir)]
    else:
        names = []
        for path in sorted(tasks_dir.glob("*.md")) if mine else []:
            try:
                note = rr.Note(path)
            except (ValueError, OSError):
                continue
            tags = tags_of(rr, note)
            if "task" in tags and not tags & {"rollout", "decisions"} and rr._status(note) == "open" and \
                    projects_of(rr, note) & mine and not rr._live_rollout(tasks_dir, note.get("rollout")):
                names.append(path.stem)
    return [f"this run would have taken: {links(names)}"] if names else []


def cmd_check(args, rr) -> int:
    serial = args.shape == "serial"
    if serial:
        if args.repo is not None:
            die("--repo is the parallel check's; a serial check takes --surface")
        if not args.surface:
            die("--shape serial needs --surface <token>, one per token of the chain")
    else:
        if args.surface:
            die("--surface is the serial check's; a parallel check takes --repo")
        if args.checkout:
            die("--checkout is the serial check's (a chain's checkouts from serial-chains.py); a parallel check takes "
                "--repo")
        if args.repo is None:
            die("--repo <path> is required (the parallel check)")
        repo = Path(os.path.expanduser(args.repo))
        if not repo.is_dir():
            die(f"--repo {args.repo}: not a directory")
    if args.resume is not None:
        if args.project is not None and args.tasks is not None:
            die("pass at most one of --project and --tasks")
    elif (args.project is None) == (args.tasks is None):
        die("pass exactly one of --project and --tasks")
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    load_sc()
    surfaces = []
    for v in args.surface or []:
        try:
            surfaces.append(SC.parse_token(v))
        except ValueError as e:
            die(f"--surface {v}: {e}")
    checkouts = []
    for v in args.checkout or []:
        p = os.path.expanduser(v.strip())
        if not os.path.isabs(p):
            die(f"--checkout {v}: not an absolute path (a chain's checkout, as serial-chains.py printed it)")
        checkouts = union(checkouts, [("repo", os.path.realpath(p))])

    warns, warned = [], set()
    vault = vault_root(tasks_dir)
    if args.resume is not None:
        toks = surfaces if serial else [path_token(repo, vault)]
        if getattr(args, "surface_wait", False):
            return surface_wait_check(args, rr, tasks_dir, toks, checkouts, vault, warns, warned)
        return check_resume(args, rr, tasks_dir, toks, checkouts, vault, warns, warned)
    if serial:
        return check_serial(args, rr, tasks_dir, surfaces, checkouts, vault, warns, warned)
    env = git_env()
    repo_real = os.path.realpath(repo)
    same_repo, repo_origin = same_repo_rule(rr, repo, env, warns)
    if repo_origin is None:
        warns.append(f"WARN: --repo {args.repo} is not a git repo with an origin here: matched on its path only")

    mine = run_projects(rr, args, tasks_dir, warns)

    def refused(line, errors):
        return finish(warns, line, 3, list(errors) + would_take(rr, args, tasks_dir, mine))

    # Rollout notes directly in the tasks dir and directly in Archive/ (never Archive/Rollouts/ or deeper).
    notes = list(rollout_notes(rr, tasks_dir, archive=True))

    # 1. A superseded note that was stamped but never moved into Archive/Rollouts/ (a parallel one: a supersede
    # never crosses shapes).
    stems = None
    misfiled = []
    for path, note, where in notes:
        target = link_slug(rr, note, "superseded_by")
        if rr._status(note) != "done" or not target or rr._shape(note) == "serial" or \
                not same_repo(path.stem, note, warn=False):
            continue
        rel = path.name if where == "root" else f"Archive/{path.name}"
        if stems is None:
            stems = {p.stem.lower() for p in rr._walk_of(tasks_dir).paths}
        if target not in stems:
            warns.append(f"WARN: {path.stem}: superseded but filed at {rel}, and its superseded_by names no note "
                         f"([[{target}]]): resolve it by hand")
            continue
        if (tasks_dir / "Archive" / "Rollouts" / path.name).exists():
            warns.append(f"WARN: {path.stem}: superseded but filed at {rel}, and Archive/Rollouts/{path.name} "
                         "already exists: resolve the collision by hand")
            continue
        misfiled.append((path.stem.lower(), 0 if where == "root" else 1, path.stem, rel))
    if misfiled and args.after_none:   # the second read files nothing (p65-3): the next § 0 does
        for _, _, slug, rel in sorted(misfiled):
            warns.append(f"WARN: {slug}: superseded but filed at {rel}: the next § 0 files it (--after-none files "
                         "nothing, p65-3)")
    elif misfiled:
        _, _, slug, rel = min(misfiled)
        return finish(warns, f"file {slug} {rel}", 0)

    # The unfinished candidates on this repo (parallel notes: a serial one is skipped before the same-repo test).
    cands, roots = {}, {}
    for path, note, where in notes:
        if where != "root" or rr._status(note) in CLOSED or shape_of(rr, path.stem, note, warns, warned) == "serial" \
                or not same_repo(path.stem, note):
            continue
        c = cands[path.stem.lower()] = note_state(rr, path, note, tasks_dir, mine)
        # Held (p74-4): this project's never-started note, not incomplete, that a lead holds is joined, never superseded
        # or refused (rule 4); only those pay the Run record read.
        c["held"] = rr.lead_holds(note, path.stem) if c["mine"] and c["fresh"] and not c["incomplete"] else ""
        roots[path.stem.lower()] = rr._project_root(note)
    for c in cands.values():
        c["eligible"] = c["mine"] and (bool(c["paused"]) or (c["fresh"] and not c["held"]))
        c["state"] = state_line(c)

    pairs = []  # (P key, N key)
    for nk, n in cands.items():
        pk = n["supersedes"]
        if pk and pk != nk and pk in cands and n["fresh"] and (cands[pk]["paused"] or cands[pk]["fresh"]):
            pairs.append((pk, nk))
    paired = {k for pair in pairs for k in pair}
    named = {c["supersedes"] for k, c in cands.items() if c["supersedes"] and c["supersedes"] != k}

    # 2. A complete rollout whose ceremony never ran is not unfinished (unless a supersede names it).
    for k in sorted(cands):
        c = cands[k]
        if c["complete"] and k not in paired and k not in named:
            warns.append(ceremony_warn(c))
            del cands[k]
    pairs = [(p, n) for p, n in pairs if p in cands and n in cands]

    # 2b. A live serial chain works its checkouts in place: a parallel run rooted there would share their index and
    # HEAD (ADR 0042), so it is refused, before any supersede (a supersede never crosses shapes). What the chain holds
    # meets --repo's token, or the checkouts it still has work in do (U: its unlanded rows' tokens' and launch folders';
    # none for a stuck chain, which uses no index or HEAD).
    repo_tok = path_token(repo, vault)
    git2b = SC.Git()
    top = git2b.checkout
    owners = {}
    for s in serial_notes(rr, notes, tasks_dir, warns, mine, warned):
        hit = next((tok for tok in union(s["tokens"], works_in(s, git2b, vault)) if SC.overlaps(repo_tok, tok, top)),
                   None)
        if hit is not None:
            owners[s["slug"]] = (f"[[{s['slug']}]] ({s['label']}; {s['state']}) is a serial chain working "
                                 f"{SC.fmt_token(hit)} in place, where this run would share its index and HEAD (ADR "
                                 f"0042): {serial_remedy(s)}")
            continue
        freed = next((tok for tok in s["released"] if SC.overlaps(repo_tok, tok, top)), None)
        if freed is not None:
            warns.append(released_warn(s, freed))
    if owners:
        keys = sorted(owners, key=str.lower)
        return refused("refuse " + ",".join(keys), [owners[k] for k in keys])

    # 2c. Two projects' parallel rollouts on one repo each run from their own clone (ADR 0064): another project's
    # unfinished rollout, in no interrupted pair and no `supersedes:` link, that shares this run's checkout (its Project
    # root's checkout is --repo's, or --repo's in-place twin) is refused; any other is dropped with a WARN, so rules 3-5
    # count one unfinished rollout per repo and project. An empty project set (a --tasks run sharing no project) skips it.
    if mine:
        git, shared = SC.Git(), []
        here, twin = git.toplevel(str(repo)) or repo_real, None
        for k in sorted(cands):
            c = cands[k]
            if c["mine"] or k in paired or k in named or c["supersedes"] in cands:
                continue
            root = roots[k]
            co = (git.toplevel(str(root)) if root.is_dir() else None) or os.path.realpath(root)
            if twin is None:
                twin = SelfRollout(env).twin(here) or ""
            if co == here or (twin and co == twin):
                shared.append(f"[[{c['slug']}]] ({c['label']}; {c['state']}) runs from {root}, which this run would "
                              "share (its clone, or that clone's in-place twin): two projects' rollouts on one repo each "
                              f"take their own clone (ADR 0064): re-run /thread:schedule {rerun_of(rr, args)}, whose § 0 "
                              "resolves this project's clone")
                continue
            warns.append(f"WARN: [[{c['slug']}]] ({c['label']}; {c['state']}) is another project's unfinished rollout "
                         f"on this repo, in its own clone {root}: both run, and Integration takes one merge at a time "
                         "per origin (ADR 0064)")
            del cands[k]
        if shared:
            keys = sorted((ln[2:ln.index("]]")] for ln in shared), key=str.lower)
            lines = sorted(shared, key=lambda ln: ln[2:ln.index("]]")].lower())
            return refused("refuse " + ",".join(keys), lines)
        pairs = [(p, n) for p, n in pairs if p in cands and n in cands]
    u = sorted(cands)
    if not u:
        return finish(warns, "none", 0)
    slugs_of = lambda keys: ",".join(cands[k]["slug"] for k in sorted(keys))  # noqa: E731

    # 3. One interrupted supersede, this project's.
    if len(u) == 2 and len(pairs) == 1 and set(pairs[0]) == set(u) and cands[pairs[0][1]]["mine"]:
        p, n = (cands[k] for k in pairs[0])
        old = [old_protocol(c) for c in (p, n) if c["protocol"] != "5"]
        if old:   # no longer migrated (p58-10): never finished as `interrupted`, with or without --regenerate
            return refused(f"refuse {slugs_of(u)}", old)
        if args.after_none:   # a peer's supersede may still be in flight (p65-3): never finished here
            return refused(f"refuse {slugs_of(u)}", [after_none_incomplete(n, rerun_of(rr, args), prior=p)])
        if args.regenerate:
            return finish(warns, f"interrupted {p['slug']} {n['slug']}", 0)
        return refused(f"refuse {slugs_of(u)}", [pair_incomplete(p, n)])

    # 4. One unfinished parallel rollout.
    if len(u) == 1:
        x = cands[u[0]]
        if x["protocol"] != "5":   # no longer migrated (p58-10): never superseded or joined
            return refused(f"refuse {x['slug']}", [old_protocol(x)])
        # The second read (p65-3): this project's note written since § 0 read none, running or never started, is
        # joined, never superseded, with or without --regenerate. An Engine catch-up or a Lead hand-over reads `paused`
        # "" (note_state), so it is joined, as § 0 joins it.
        if args.after_none and x["mine"] and not x["incomplete"] and not x["paused"] and not x["pauseRequested"]:
            warns.append(f"WARN: [[{x['slug']}]] ({x['label']}; {x['state']}) was written since § 0 read none: this "
                         "run joins it and writes no note of its own (schedule step 6, p65-3)")
            if args.regenerate:
                warns.append(f"WARN: --regenerate not applied: [[{x['slug']}]] was written since § 0 read none, so "
                             "this run joins it, never supersedes it (p65-3)")
            return finish(warns, f"join {x['slug']}", 0)
        if x["eligible"] and args.regenerate and not args.after_none:
            if x["incomplete"]:
                warns.append(f"WARN: {x['slug']} is incomplete ({x['incomplete']}): this run supersedes it, "
                             "which finishes it")
            return finish(warns, f"supersede {x['slug']}", 0)
        # This project's running rollout (it has run and is not paused, nor draining a pause; at protocol 5, as above) is
        # joined in place (ADR 0078 d6): no pause, no regenerate. --regenerate is not applied to it, and says so. So is
        # its never-started one a lead holds (p74-4: Held), whose lead starts the joined tasks.
        if x["mine"] and not x["eligible"] and not x["incomplete"] and not x["pauseRequested"]:
            if x["held"]:
                warns.append(f"WARN: [[{x['slug']}]] ({x['label']}) has not started, but a lead holds it "
                             f"({x['held']}): this run joins its queue, and its lead starts the joined tasks (ADR 0078 "
                             "d6, p74-4)")
                if args.regenerate:
                    warns.append(f"WARN: --regenerate not applied: [[{x['slug']}]] has not started, but a lead holds "
                                 f"it ({x['held']}), so this run joins its queue (ADR 0078 d6, p74-4): to supersede "
                                 "it, pause it first (execute § Pausing), then re-run with --regenerate")
            elif args.regenerate:
                warns.append(f"WARN: --regenerate not applied: [[{x['slug']}]] has run and is not paused ({x['why']}), "
                             "so this run joins its queue (ADR 0078 d6): to supersede it, pause it first (execute "
                             "§ Pausing), then re-run with --regenerate")
            return finish(warns, f"join {x['slug']}", 0)
        if args.after_none and x["incomplete"]:   # another run may still be writing it (p65-3): never superseded here
            return refused(f"refuse {x['slug']}", [after_none_incomplete(x, rerun_of(rr, args))])
        return refused(f"refuse {x['slug']}", [remedy(x)])

    # 5. Two or more.
    lines = [f"at most one unfinished rollout per repo and project, and this repo has {len(u)}:"]
    lines += [f"  - [[{cands[k]['slug']}]] ({cands[k]['label']}; {cands[k]['state']})" for k in u]
    # A note not at protocol 5 is no longer migrated (p58-10): its line replaces a pair's or a lone note's incomplete
    # line (each says to supersede it), except for a note a successor that has run names, whose close-out comes first.
    ran_named = {c["supersedes"] for c in cands.values() if not c["fresh"] and c["supersedes"] in cands}
    old = {k for k in u if cands[k]["protocol"] != "5" and k not in ran_named}
    # The second read (p65-3) never offers a supersede of a note another run may still be writing.
    rerun = rerun_of(rr, args)
    for pk, nk in pairs:
        p, n = cands[pk], cands[nk]
        if pk not in old:
            lines.append(after_none_incomplete(n, rerun, prior=p) if args.after_none else pair_incomplete(p, n))
    for k in u:
        c = cands[k]
        if c["incomplete"] and k not in paired and k not in old:
            lines.append(after_none_incomplete(c, rerun) if args.after_none else lone_incomplete(c))
    lines += [old_protocol(cands[k]) for k in u if k in old]
    for k in u:
        c = cands[k]
        if not c["fresh"] and c["supersedes"] in cands and (c["supersedes"], k) not in pairs:
            lines.append(f"{cands[c['supersedes']]['slug']} is named by the supersedes: of {c['slug']}, which "
                         "has since run: an interrupted supersede whose new rollout has since run: /thread:repair")
    lines.append("otherwise: let each finish, or /thread:status then /thread:repair the stuck one")
    return refused(f"refuse {slugs_of(u)}", lines)


# The works-too WARN, `works <checkout> in place too, with no Chain copy: ` and this tail (ADR 0067 d4, for a chain that
# works the checkout in place): contend's checkout half (serial_waits) serialises chains, not Legs.
ONE_AT_A_TIME = ("the two work it a chain at a time: the one that comes first (by rank: a chain that has begun before one "
                 "that has not, then estate rank, then the first to begin, else by slug) lands every unlanded row it has "
                 "there before the other begins a Leg in it")


def check_serial(args, rr, tasks_dir, surfaces, checkouts, vault, warns, warned) -> int:
    """Serial mode: the chain's tokens (and its checkouts) against every live serial note and every unfinished parallel
    rollout's root. A live chain is never a hit (ADR 0067 d4): a predicted overlap with what it holds WARNs that they
    take turns, one only with what a stuck one released keeps the released WARN (ADR 0060), and a chain working a
    checkout this one works in place (no `chain_copies:`) WARNs that the two work it a chain at a time (ONE_AT_A_TIME; a
    stuck chain works none, works_in; this chain gets its Chain copies at S5). Only a parallel root this chain's tokens or checkouts meet refuses (a released
    parallel rollout holds none). It supersedes nothing; its only git is the nested-checkout read (serial-chains.py's
    Git.checkout) and the launch folders' toplevels."""
    if args.regenerate:
        warns.append("WARN: a serial run supersedes nothing (ADR 0040, p24-2): --regenerate ignored")
    mine = run_projects(rr, args, tasks_dir, warns)
    notes = list(rollout_notes(rr, tasks_dir, archive=False))
    git = SC.Git()
    top = git.checkout
    here = union(turn(surfaces), checkouts)
    hits = {}
    for s in serial_notes(rr, notes, tasks_dir, warns, mine, warned):
        if s["mine"]:
            # This project's live chain is named whatever its surfaces (p63-5): ADR 0074 d1 holds one chain per project
            # only within a run, so a second is written beside it, never unseen.
            then = (f"stamp [[{s['slug']}]] `status: dropped` and schedule its open tasks with these in one run"
                    if s["fresh"] else f"schedule these once [[{s['slug']}]] finishes")
            warns.append(f"WARN: [[{s['slug']}]] ({s['label']}; {s['state']}) is this project's live chain, and this "
                         "run writes a second one beside it: the two run in their own Legs, taking turns on any place "
                         f"they share (ADR 0074 d1 holds one chain per project only within a run); to keep one, {then}")
        pairs = SC.overlap_pairs(surfaces, s["tokens"], top)
        if pairs:
            a, b = pairs[0]
            warns.append(f"WARN: [[{s['slug']}]] ({s['label']}; {s['state']}) also predicts {SC.fmt_token(b)}, which "
                         f"this chain predicts as {SC.fmt_token(a)}: they take turns on it by rank (ADR 0067 d4, d9)")
            continue
        freed = SC.overlap_pairs(surfaces, s["released"], top)
        if freed:
            warns.append(released_warn(s, freed[0][1]))
            continue
        # A chain in its own Chain copies shares no index or HEAD; the one scheduled now always gets copies at S5.
        shared = [] if s["copied"] else SC.overlap_pairs(here, works_in(s, git, vault), top)
        if shared:
            warns.append(f"WARN: [[{s['slug']}]] ({s['label']}; {s['state']}) works {shared[0][1][1]} in place too, "
                         f"with no Chain copy: {ONE_AT_A_TIME}")
    for path, note, _ in notes:
        if rr._status(note) in CLOSED or shape_of(rr, path.stem, note, warns, warned) == "serial":
            continue
        c = note_state(rr, path, note, tasks_dir, mine)
        if c["complete"]:
            warns.append(ceremony_warn(c))
            continue
        root = rr._project_root(note)
        if root is None:
            warns.append(f"WARN: {c['slug']}: no Project root line: not counted")
            continue
        rtok = path_token(root, vault)
        a = next((x for x in union(surfaces, checkouts) if SC.overlaps(x, rtok, top)), None)
        if a is None:
            continue
        ph = parallel_hold(rr, path, note, rr._scan(path, tasks_dir)[0])
        if ph["released"]:
            warns.append(f"WARN: [[{c['slug']}]] ({c['label']}; {ph['why']}) is released (ADR 0060): it holds no "
                         f"Project root against serial chains while it waits, so this chain may write "
                         f"{SC.fmt_token(rtok)}; on resume it waits its turn while this chain holds it")
            continue
        hits[c["slug"]] = (f"[[{c['slug']}]] ({c['label']}; {state_line(c)}) is an unfinished parallel rollout "
                           f"whose Project root {root} ({SC.fmt_token(rtok)}) overlaps this chain's "
                           f"{SC.fmt_token(a)}: wait for it to finish, or /thread:status then /thread:repair")
    if hits:
        keys = sorted(hits, key=str.lower)
        return finish(warns, "refuse " + ",".join(keys), 3,
                      [hits[k] for k in keys] + would_take(rr, args, tasks_dir, mine))
    return finish(warns, "none", 0)


def surface_deadline():
    """$THREAD_SURFACE_CHECK_DEADLINE seconds (default SURFACE_DEADLINE, 240): check --surface-wait's own deadline. A
    value that is not a positive number reads 240."""
    try:
        v = float(os.environ.get("THREAD_SURFACE_CHECK_DEADLINE") or SURFACE_DEADLINE)
    except ValueError:
        return SURFACE_DEADLINE
    return v if v > 0 and math.isfinite(v) else SURFACE_DEADLINE


def _on_deadline(_signum, _frame):
    raise SurfaceDeadline()   # the module-level name, looked up at raise time


def _utc_now_z():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def surface_wait_check(args, rr, tasks_dir, toks, checkouts, vault, warns, warned) -> int:
    """`check --shape parallel --resume <slug> --surface-wait --running <slugs>` (execute § 4.5 *Surface re-check*,
    P41-3): the parallel lead's Surface re-check, which owns the rollout's surface-wait marker (reconcile-rollout.py's
    _surface_wait_path). main has validated the flags, loaded reconcile-rollout.py and cmd_check has run its own
    validation; then, in order: resolve the slug, read the standing marker's `since`, delete the marker (a delete that
    fails is exit 2, `cannot delete <path>: <why>`, before any deadline is armed, so a slow delete never reads as
    unanswered); arm the deadline (surface_deadline(), SIGALRM raising SurfaceDeadline; none without setitimer);
    compute (check_resume(..., collect=True)); disarm (first, in an inner finally, then the old handler back); then
    write and exit:
    - a refusal while a chain on an engine snapshot from before P41-3 reaches the root (`legacy`) -> exit 5, no marker:
      the refuse line and holder lines, then one `legacy: [[<c>]]: <why>: …` line per such chain;
    - a refusal with none -> exit 3: the marker {rollout, written_at, since (the old since, else now), why: `[[<first>]]
      writes <token>`, holders, live (--running's entries, each a wikilink stripped to its slug and lowercased, as
      `next --running` reads them)}, then the refuse line and holder lines;
    - cut by the deadline -> exit 4: the marker, why `surface re-check unanswered after <d> s`; stdout `unanswered`;
    - a pass -> exit 0, `none` (the marker already gone).
    A marker it cannot write is exit 2, `cannot write <path>: <why>`."""
    me = rr._wikilink_slug(args.resume) or args.resume.strip()
    if not me:
        die(f"--resume {args.resume}: no rollout note at {tasks_dir / (me + '.md')}")
    # Each entry as `next --running` reads it: a wikilink stripped to its slug, lowercased (an entry left `[[pt1]]`
    # would never match pt1's stem, so parallel_hold would read its call in flight as none and release the root).
    live = [(rr._wikilink_slug(x) or x.strip()).lower() for x in (args.running or "").split(",") if x.strip()]
    state, data, _why = rr._surface_wait_read(me)
    old = data.get("since") if state == "ok" and isinstance(data.get("since"), str) and data.get("since") else None
    err = rr._surface_wait_drop(me)
    if err:
        die(f"cannot delete {rr._surface_wait_path(me)}: {err}")
    d = surface_deadline()
    armed = hasattr(signal, "setitimer") and hasattr(signal, "SIGALRM")
    result = None
    try:
        prior = None
        try:
            if armed:
                prior = signal.signal(signal.SIGALRM, _on_deadline)
                signal.setitimer(signal.ITIMER_REAL, d)
            result = check_resume(args, rr, tasks_dir, toks, checkouts, vault, warns, warned, collect=True)
        finally:
            if armed:
                signal.setitimer(signal.ITIMER_REAL, 0)
                signal.signal(signal.SIGALRM, prior if prior is not None else signal.SIG_DFL)
    except SurfaceDeadline:
        result = None
    now = _utc_now_z()

    def write(why, holders):
        e = rr._surface_wait_write(me, {"rollout": me, "written_at": now, "since": old or now, "why": why,
                                        "holders": holders, "live": live})
        if e:
            die(f"cannot write {rr._surface_wait_path(me)}: {e}")

    if result is None:
        write(f"surface re-check unanswered after {d:g} s", [])
        return finish(warns, "unanswered", 4)
    line, code, errors, firsts, legacy = result
    if code != 3:
        return finish(warns, line, code, errors)
    holders = line.split(" ", 1)[1].split(",")
    if legacy:
        return finish(warns, line, 5, list(errors) + [
            f"legacy: [[{c}]]: {why}: it reads no surface wait, so this rollout halts as before P41-3 (ADR 0043, ADR "
            "0060 d5)" for c, why in legacy])
    write(f"[[{holders[0]}]] writes {firsts.get(holders[0], '?')}", holders)
    return finish(warns, line, 3, errors)


def check_resume(args, rr, tasks_dir, toks, checkouts, vault, warns, warned, collect=False):
    """`--resume <slug>` (ADR 0060 d3, ADR 0067 d4): what a resuming rollout writes (a serial chain's write set, or a
    parallel rollout's root), against the others. A parallel resume meets every other unfinished serial note's rows
    not yet done (`undone`: a Chain copy's done row awaiting leg.py land holds no parallel rollout, whose clone
    integrates through origin, ADR 0067 d3), their surfaces in any state, and clone_holders. A serial resume R puts fresh contention in a total order
    (order_key, rank-led: a chain that has begun before one that has not, then estate rank, then the first to begin,
    else by slug; ADR 0067 d9), keeps ADR 0060's yield toward a chain free to run, and waits on any
    chain whose open Leg writes a place R's next Leg writes or, unless both work in Chain copies, works a checkout it
    would work in
    (serial_waits: no surface cycle forms); then every unfinished parallel rollout's root its write set or checkouts
    meet, unless that rollout is released, or idle and paused or halted. A cycle a dependency still closes through R (a
    **Hold cycle**, ADR 0090 d3) is named, never broken: a cycle_read pass over R's own serial hits, beside the other
    chains' `waits` (`serials`, serial_notes without R, read once here for serial_resume_hits and for that pass, and
    R's own entry read beside it, its WARNs dropped), adds one stderr line per cycle through R, `WARN: hold cycle:
    [[a]] → [[b]] → [[a]]: no wait ends it (ADR 0090 d3)` (cycle_line; leg.py's surface_recheck reads it as
    `restart.cycle`), or one WARN and no cycle when that read fails or passes its step budget. stdout and the exit code
    stay the re-check's own. Its only git is the nested-checkout read
    (serial-chains.py's Git.checkout) and the launch folders' toplevels. `collect` (check --surface-wait's compute,
    P41-3) returns (line, code, errors, firsts, legacy) instead of printing: `firsts` maps each hit to its token (a
    serial hit's held token, a clone holder's `repo:<clone>`), and `legacy` is [(slug, why)] for each other unfinished
    serial note on an engine snapshot from before P41-3 (legacy_engine) whose legacy_reach meets this rollout's root,
    read only for a parallel resume under --surface-wait."""
    me = rr._wikilink_slug(args.resume) or args.resume.strip()
    if not me or not (tasks_dir / f"{me}.md").is_file():
        die(f"--resume {args.resume}: no rollout note at {tasks_dir / (me + '.md')}")
    if args.regenerate:
        warns.append("WARN: --resume re-checks a resuming rollout and supersedes nothing: --regenerate ignored")
    mine = run_projects(rr, args, tasks_dir, warns) if (args.project is not None or args.tasks is not None) else set()
    notes = list(rollout_notes(rr, tasks_dir, archive=False))
    git = SC.Git()
    top = git.checkout
    hits, firsts, legacy = {}, {}, []
    if args.shape == "serial":
        hold, why = chain_hold(rr, tasks_dir / f"{me}.md", tasks_dir)
        if hold is None:
            die(f"--resume {me}: its chain is unreadable ({why}): the re-check fails closed")
        serials = serial_notes(rr, notes, tasks_dir, warns, mine, warned, skip=me)   # serial_waits' own read, once
        hits.update(serial_resume_hits(rr, me, hold, toks, checkouts, notes, tasks_dir, git, vault, mine, warns,
                                       warned, serials))
        # ADR 0090 d3: a hold cycle through this chain is one more stderr line (leg.py status reads it as
        # restart.cycle); its exit and stdout stay the re-check's. Its own entry's reads WARN nowhere.
        own = serial_notes(rr, [x for x in notes if x[0].stem.lower() == me.lower()], tasks_dir, [], mine, set())
        for c in cycle_read(rr, notes, tasks_dir, serials + own, warns, extra=(me, hits)):
            if me.lower() in {x.lower() for x in c["chains"]}:
                warns.append(cycle_line(c))
    else:
        serials = serial_notes(rr, notes, tasks_dir, warns, mine, warned, skip=me)
        for s in serials:
            # Only its rows not yet done: a Chain copy's done row awaiting leg.py land holds no parallel rollout, whose
            # clone integrates through origin, which that land never reaches (ADR 0067 d3).
            pairs = SC.overlap_pairs(toks, s["undone"], top)
            if pairs:
                a, b = pairs[0]
                firsts[s["slug"]] = SC.fmt_token(b)
                hits[s["slug"]] = (f"[[{s['slug']}]] ({s['label']}; {s['state']}) holds `{SC.fmt_token(b)}` for an "
                                   f"unlanded row, which this rollout writes as `{SC.fmt_token(a)}` (ADR 0060): "
                                   f"[[{me}]] waits its turn: re-run once [[{s['slug']}]] lands its rows there "
                                   f"({serial_remedy(s)})")
        hits.update(clone_holders(args, rr, tasks_dir, me, mine, toks[0], notes, vault, warns, warned, firsts))
        if getattr(args, "surface_wait", False):
            # A chain on an engine snapshot from before P41-3 reads no surface wait, so while one reaches this root a
            # refusal halts as before (exit 5): the old rule skips a halted, idle rollout, so no cycle forms.
            for s in serials:
                why = legacy_engine(s["engineStamp"])
                if why is not None and any(SC.overlaps(x, toks[0], top) for x in legacy_reach(s, git, vault)):
                    legacy.append((s["slug"], why))
    if hits:
        keys = sorted(hits, key=str.lower)
        line, code, errors = "refuse " + ",".join(keys), 3, [hits[k] for k in keys]
    else:
        line, code, errors = "none", 0, []
    if collect:
        return line, code, errors, firsts, legacy
    return finish(warns, line, code, errors)


def serial_resume_hits(rr, me, hold, toks, checkouts, notes, tasks_dir, git, vault, mine, warns, warned,
                       serials=None, parallels=None) -> dict:
    """A serial resume R's holders, {slug: line} (check_resume's serial half, its one copy, which `waiting` runs per
    listed chain in-process): every other unfinished serial note by serial_waits, then every unfinished, not complete
    parallel rollout whose Project root R's write set (`toks`), its launch folders' checkouts, the checkouts its tokens
    name or --checkout meet, unless parallel_hold reads it released (a rollout idle in a surface wait included, P41-3),
    or idle (nothing running, integrating or awaiting Integration) and paused or halted. The legacy reader rule
    (P41-3): R stamped with an engine snapshot from before P41-3 (legacy_engine of the hold's `engineStamp`, a snapshot
    it cannot read included) reads each parallel rollout by the old rule, never the marker's release
    (parallel_hold(..., marker=False)), since its own old begin reads no marker: so no reader (begin's re-check, `check
    --resume`, leg.py status's restart, the Waiting list) frees a chain that its own begin would refuse. The same rule
    for the later-ward yield (p71-1, ADR 0090 d2): R stamped with an engine snapshot from before p71-1 (legacy_engine
    with HOLD_CYCLE_PROBE) keeps serial_waits' old free test (`old_yield`), since its own begin still reads that one.
    The same rule for a set-aside row's hold (p71-2, ADR 0090 § p71-2): R stamped with an engine snapshot from before
    p71-2 (legacy_engine with ASIDE_HOLD_PROBE) reads every chain, R included, by the rule before p71-2 (`old_cells`:
    each unlanded row its whole cell, a stuck chain widened by any row in progress), since its own begin still reads
    that one: so no reader frees such a chain while its own begin would refuse it.
    `serials` (serial_notes over `notes`, all of them) and `parallels` (parallel_roots over `notes`) are read once by a
    caller that re-checks many chains; R's own entry is skipped in each."""
    top = git.checkout
    legacy = legacy_engine(hold.get("engineStamp")) is not None
    old_yield = legacy_engine(hold.get("engineStamp"), HOLD_CYCLE_PROBE, "p71-1") is not None
    old_cells = legacy_engine(hold.get("engineStamp"), ASIDE_HOLD_PROBE, "p71-2") is not None
    hits = serial_waits(rr, me, hold, toks, checkouts, notes, tasks_dir, git, vault, mine, warns, warned, serials,
                        old_yield=old_yield, old_cells=old_cells)
    reach = union(toks, launch_checkouts(hold["wsFolders"], git, vault), turn(toks), checkouts)
    if parallels is None:
        parallels = parallel_roots(rr, notes, tasks_dir, vault, mine, warns, warned)
    for c, rtok, path, note in parallels:
        if c["slug"].lower() == me.lower():
            continue
        a = next((x for x in reach if SC.overlaps(x, rtok, top)), None)
        if a is None:
            continue
        ph = parallel_hold(rr, path, note, rr._scan(path, tasks_dir)[0], marker=not legacy)
        # Skipped only while it writes nothing: released (one idle in a surface wait included: it launches nothing until
        # its own Surface re-check passes, P41-3), or idle and paused or halted (one halted by its own entry re-check
        # launched nothing, so the chain it waits on never waits on it). A call still in flight after a halt, or in a
        # pause's drain, writes the root, so a rollout with one holds it. A chain on an engine snapshot from before
        # P41-3 reads no marker (marker=False), as its own begin does.
        if ph["released"] or (ph["busy"] == 0 and (ph["paused"] or ph["halt"] is not None)):
            continue
        hits[c["slug"]] = (f"[[{c['slug']}]] ({c['label']}; {state_line(c)}) holds `{SC.fmt_token(rtok)}`, its "
                           f"Project root, which this chain writes as `{SC.fmt_token(a)}` (ADR 0060): [[{me}]] waits "
                           f"its turn: re-run once [[{c['slug']}]] finishes or stops (/thread:status [[{c['slug']}]])")
    return hits


def parallel_roots(rr, notes, tasks_dir, vault, mine, warns, warned):
    """[(state, Project root token, path, note)] for each unfinished, not complete parallel rollout in `notes` that has
    a Project root: what a serial resume's write set may meet (serial_resume_hits)."""
    out = []
    for path, note, _ in notes:
        if rr._status(note) in CLOSED or shape_of(rr, path.stem, note, warns, warned) == "serial":
            continue
        c = note_state(rr, path, note, tasks_dir, mine)
        root = rr._project_root(note)
        if c["complete"] or root is None:
            continue
        out.append((c, path_token(root, vault), path, note))
    return out


def serial_waits(rr, me, hold, toks, checkouts, notes, tasks_dir, git, vault, mine, warns, warned,
                 serials=None, old_yield=False, old_cells=False) -> dict:
    """A resuming chain R against every other unfinished serial note H (ADR 0067 d4), {slug: line}; each line keeps
    `holds `<token>``, which leg.py's HELD_RE reads. own(C) is a chain's unlanded rows' tokens (hold_of's `unlanded`: a
    set-aside row's what of its work stands, p71-2), ws(R) its write set (--surface), smoke(C) = its next Leg's smoke
    list's done rows' cells (smoke_set; R's, those of ws(R)) - own(C), U and T the checkouts it has work in and its next Leg works in
    (works_in, next_works; R's T also takes --checkout; a stuck chain's U is empty), H < R when order_key(H) <
    order_key(R) (rank-led, ADR 0067 d9), and contend(X, Y) = own(X) meets own(Y) or, unless both work in Chain copies
    (`copied`: they share no index or HEAD), T(X) meets U(Y). Between two copied chains a code file meets at claim, by
    rank, while its holder has an open Leg, so their file meetings here count only a pair where not both tokens are
    `repo:` (meet_off_repo), and (O) gains its holder half (holder_half). X waits on Y by
    the first of these that applies (wait_on):
      (M) Y has an open Leg, and T(X) meets OL(Y), Y's T and its open Leg folder's checkout (two Legs never commit in
          one index or HEAD at once; skipped when both work in Chain copies), or ws(X) meets what that Leg writes
          (OW(Y): openWs and ws, so two Legs never write one place at once);
      (T) X has an open Leg itself (a take-over): only (M), since its open Leg already holds its checkouts' turn;
      (O) Y < X and contend(X, Y), or, both copied, Y has no open Leg and own(X)'s code tokens meet holding(Y), Y's rows
          in progress and done rows not yet landed (the holder half: Y is not running, so claim never waits on it);
      (Y) ADR 0060's yield, smoke(X) meets own(Y): toward an earlier Y always; toward a later Y only when Y is free,
          waiting on no chain by (M), (O), a (Y) toward an earlier chain or an unreadable note, and with no path from
          Y back to X that crosses a dependency (leads_back, ADR 0090 d2: a row of Y's, or of a chain Y reaches, whose
          depends-on or blocked-by names a row of X's, or of a chain that reaches X), so a yield always lands on a
          chain that can run (R yields to a free H; else R goes first, and H, once free, meets R's open Leg by (M)'s
          file half). Between two copied chains a `repo:` pair with a bare toplevel on either side never meets here
          (meet_yield, ADR 0075 d4): a whole-checkout cell stands only an in-place peer.
    An unreadable Y holds its whole claim against ws(X) and T(X), whatever the order (fail closed), and is a sink: it
    cannot begin. No surface cycle forms, for any number of chains: (O) and an earlier-ward (Y) point down the total
    order; a later-ward (Y) lands only on a free chain, whose own waits can only climb on, so no path that climbs turns
    back down; and (M) lands only on an open Leg, whose chain waits only by (M), and between two open Legs only from
    the one opened first, since the later begin passed (M) against it and a chain's write set and checkouts only
    shrink as its rows land. The holder half is an edge of (O), down the order, so this argument covers it as it
    stands, and a chain it holds is no free chain to yield to. Surfaces alone close no cycle; a dependency can (the
    15 Dec pair: R yielded to a later H whose one row depended on R's own row), so the later-ward free test also walks
    leads_back: a seen-set walk over (chain, crossed a dependency), its edges from a chain c the chains c's `waits`
    entries name (a dependency), each chain c waits on (wait_on) and each later readable chain c may yield to while c
    has no open Leg (meet_yield, a possible yield, no free test), true on reaching X having crossed a dependency. It
    over-reads on purpose (X then goes first, the fallback above), only on a path that crosses one, and is skipped
    when no chain's `waits` names another chain. A cycle that still forms (rule (O) is unchanged) is named by
    cycle_read, never broken here. `old_yield` (serial_resume_hits' legacy rule: R on an engine snapshot from before
    p71-1) keeps the old free test, with no leads_back. `old_cells` (the same rule for p71-2: R on an engine snapshot
    from before p71-2) reads every chain, R included, as that engine's begin does: own(C) its unlanded rows' whole
    cells (`byCell`'s unlanded), smoke(C) = ws(C) - own(C) and U(C) by `byCell`'s scope. `serials`: serial_notes over
    `notes`, read once by a caller that re-checks many chains (serial_resume_hits); R's own entry is skipped."""
    top = git.checkout
    meet = lambda a, b: (SC.overlap_pairs(a, b, top) or [None])[0]  # noqa: E731
    parse = lambda xs: [SC.parse_token(x) for x in xs]  # noqa: E731

    def chain_of(slug, readable, own, ws, open_, open_ws, t, u, began, s, copied, rank, captured, holding, waits,
                 smoke):
        out = {"slug": slug, "readable": readable, "own": own, "ws": ws, "smoke": [x for x in smoke if x not in own],
               "T": t, "U": u, "key": order_key(rr, slug, began, rank, captured), "open": open_, "s": s, "OL": [],
               "OW": [], "copied": copied, "holding": holding,
               "deps": list(dict.fromkeys(w["rollout"].lower() for w in waits or ()
                                          if w.get("rollout") and w["rollout"].lower() != slug.lower()))}
        if open_ is not None:
            out.update(OL=union(t, launch_checkouts([open_["folder"]], git, vault)), OW=union(open_ws, ws))
        return out

    # p71-2: own, smoke and U by the rule R's own begin reads (old_cells: before p71-2, every row's whole cell).
    cells_r = hold.get("byCell") if old_cells else None
    ws_r = list(toks)
    own_r = parse(cells_r["unlanded"] if cells_r else hold["unlanded"])
    smoke_cells = parse(hold["smoke"])
    smoke_r = ws_r if cells_r else [t for t in ws_r if t in smoke_cells]   # R's: those it writes (--surface)
    u_r = [] if (cells_r or hold)["scope"] == "stuck" else \
        union(turn(own_r), launch_checkouts([r["folder"] for r in hold["rows"] if r.get("folder")], git, vault))
    t_r = union(turn(ws_r), launch_checkouts(hold["wsFolders"], git, vault), checkouts)
    r = chain_of(me, True, own_r, ws_r, hold["open"], parse(hold["openWs"]), t_r, u_r, hold["began"], None,
                 hold.get("copied", False), hold.get("rank"), hold.get("captured"), parse(hold.get("holding") or []),
                 hold.get("waits"), smoke_r)

    def other(s):
        if old_cells:   # the rule before p71-2, as R's own begin reads every chain
            c = {**s, "unlanded": s["cells"]["unlanded"], "scope": s["cells"]["scope"]}
            return chain_of(s["slug"], s["readable"], c["unlanded"], s["ws"], s["open"], s["openWs"],
                            next_works(s, git, vault), works_in(c, git, vault), s["began"], s, s["copied"], s["rank"],
                            s["captured"], s["holding"], s.get("waits"), s["ws"])
        return chain_of(s["slug"], s["readable"], s["unlanded"], s["ws"], s["open"], s["openWs"],
                        next_works(s, git, vault), works_in(s, git, vault), s["began"], s, s["copied"], s["rank"],
                        s["captured"], s["holding"], s.get("waits"), s["smoke"])

    others = [other(s) for s in (serial_notes(rr, notes, tasks_dir, warns, mine, warned, skip=me) if serials is None
                                 else [x for x in serials if x["slug"].lower() != me.lower()])]
    chains = [r] + others

    def meet_off_repo(a, b):
        """Two copied chains' file meeting at begin (ADR 0067 d9): the first overlapping pair where not both tokens are
        `repo:` (a vault, `ext:` or `any` meeting), since a code file between two copied chains meets at claim, by
        rank, while its holder has an open Leg."""
        return next((p for p in SC.overlap_pairs(a, b, top) if not (p[0][0] == "repo" and p[1][0] == "repo")), None)

    def whole_checkout(t):
        """A bare `repo:` token that is a checkout's toplevel (the whole checkout), not a path in none."""
        if t[0] != "repo" or SC.repo_parts(t[1])[1] is not None:
            return False
        c = top(t[1])
        return bool(c) and c.casefold() == t[1].casefold()

    def meet_yield(x, a, y, b):
        """ADR 0060's yield meeting, smoke(x)'s tokens a against own(y)'s b: plain meet, save that between two copied
        chains a `repo:`-`repo:` pair with a bare toplevel on either side never meets (ADR 0075 d4): a whole-checkout
        cell stands only an in-place peer, since copied chains share no index or HEAD, and their files meet at claim,
        by rank, and at land. A bare path in no checkout is no Chain copy and still meets."""
        if not (x["copied"] and y["copied"]):
            return meet(a, b)
        return next((p for p in SC.overlap_pairs(a, b, top)
                     if not (p[0][0] == "repo" and p[1][0] == "repo" and (whole_checkout(p[0]) or whole_checkout(p[1])))),
                    None)

    def holder_half(x, y):
        """(O)'s holder half (ADR 0067 d9): y has no open Leg, so it is not running and never waited on at claim; its
        rows in progress and its done rows not yet landed (hold_of's `holding`, the tokens claim reads) hold x's own
        code files, a `repo:`-`repo:` pair of SC.rank_tokens on both sides, until y's next Leg finishes or lands them."""
        if y["open"] is not None:
            return None
        return next((p for p in SC.overlap_pairs(SC.rank_tokens(x["own"]), SC.rank_tokens(y["holding"]), top)
                     if p[0][0] == "repo" and p[1][0] == "repo"), None)

    def wait_on(x, y):
        """Why x waits on y by (M), (O), an earlier-ward (Y) or y's unreadable note: (rule, (a, b)), else None. Two
        chains that both work in Chain copies (`copied`) share no index or HEAD, so their checkout halves are skipped:
        they meet only file to file, and a code file there (a `repo:`-`repo:` pair) meets at claim, by rank, while y
        has an open Leg (ADR 0067 d9): (M)'s file half and (O)'s own-own meeting read meet_off_repo, and (O) gains its
        holder half for a y with no open Leg."""
        both = x["copied"] and y["copied"]
        files = meet_off_repo if both else meet
        if not y["readable"]:
            p = meet(union(x["ws"], x["T"]), y["own"])
            return ("whole", p) if p else None
        if y["open"] is not None:
            p = None if both else meet(x["T"], y["OL"])
            if p:
                return ("M", p)
            p = files(x["ws"], y["OW"])
            if p:
                return ("M-file", p)
        if x["open"] is not None:
            return None
        if y["key"] < x["key"]:
            p = files(x["own"], y["own"]) or (None if both else meet(x["T"], y["U"]))
            if p:
                return ("O", p)
            p = holder_half(x, y) if both else None
            if p:
                return ("O-held", p)
            p = meet_yield(x, x["smoke"], y, y["own"])
            if p:
                return ("Y", p)
        return None

    by_slug = {c["slug"].lower(): c for c in chains}
    dependent = not old_yield and any(d in by_slug for c in chains for d in c["deps"])

    def leads_back(h, x):
        """ADR 0090 d2: whether a path from h back to x crosses a dependency, so h is no free chain for x to yield to.
        A seen-set walk over (chain, crossed): from a chain c, each chain c's `waits` entries name (a dependency
        edge), each k with wait_on(c, k), and each later readable k c may yield to while c has no open Leg
        (meet_yield, a possible yield: no free test, so it over-reads, and x then goes first); true on reaching x
        having crossed one. x itself is never walked on from."""
        target = x["slug"].lower()
        seen, stack = set(), [(h["slug"].lower(), False)]
        while stack:
            cur, crossed = stack.pop()
            if (cur, crossed) in seen:
                continue
            seen.add((cur, crossed))
            c = by_slug.get(cur)
            if c is None:
                continue
            nexts = [(d, True) for d in c["deps"] if d in by_slug]
            nexts += [(k["slug"].lower(), False) for k in chains if k is not c and wait_on(c, k)]
            if c["open"] is None:
                nexts += [(k["slug"].lower(), False) for k in chains if k is not c and k["readable"] and
                          c["key"] < k["key"] and meet_yield(c, c["smoke"], k, k["own"])]
            for k, dep in nexts:
                if k == target:
                    if crossed or dep:
                        return True
                    continue
                stack.append((k, crossed or dep))
        return False

    hits = {}
    for h in others:
        s = h["s"]
        w = wait_on(r, h)
        if w is None and h["readable"] and r["open"] is None and r["key"] < h["key"]:
            p = meet_yield(r, r["smoke"], h, h["own"])
            if p and not any(wait_on(h, k) for k in chains if k is not h) and not (dependent and leads_back(h, r)):
                w = ("Y", p)
        if w is None:
            continue
        rule, (a, b) = w
        who, a, b = f"[[{h['slug']}]] ({s['label']}; {s['state']})", SC.fmt_token(a), SC.fmt_token(b)
        tail = f"[[{me}]] waits its turn: re-run once [[{h['slug']}]] lands its rows there ({serial_remedy(s)})"
        if rule in ("M", "M-file"):
            n = h["open"]["n"]
            where = (f"where this chain's next Leg works as `{a}` (ADR 0067 d4: a chain works it in place)" if rule == "M"
                     else f"which this chain writes as `{a}` (ADR 0060)")
            hits[h["slug"]] = (f"{who} holds `{b}` with its open Leg {n}, {where}: [[{me}]] waits its turn: re-run "
                               f"once [[{h['slug']}]]'s Leg {n} closes")
        elif rule == "O":
            hits[h["slug"]] = (f"{who} holds `{b}` for an unlanded row and {first_by(rr, h['key'], r['key'])}, which this "
                               f"chain writes as `{a}` (ADR 0067 d4): {tail}")
        elif rule == "O-held":
            hits[h["slug"]] = (f"{who} holds `{b}` for an unlanded row and {first_by(rr, h['key'], r['key'])}, and has no "
                               f"open Leg to finish or land it, which this chain writes as `{a}` (ADR 0067 d9): {tail}")
        else:
            hits[h["slug"]] = (f"{who} holds `{b}` for an unlanded row, which this chain writes as `{a}` (ADR 0060): "
                               f"{tail}")
    return hits


def first_by(rr, key_h, key_r) -> str:
    """Why H sorts before R in ADR 0067 d4's order, rank-led by d9 (order_key): it began first, it ranks above (estate
    rank <n>), it was scheduled first (never begun, the earlier `captured:`), or slug order broke a tie (both began at
    the same stamp, or neither has begun). leg.py's first_by, its one copy."""
    return load_leg(rr).first_by(key_h, key_r)


def first_line_ts(rr, slug):
    """The aware ts of the rollout's Run record's first line, or None (no record, an empty or unreadable one)."""
    lines = rr._record_read(slug)
    return rr._parse_ts(lines[0].get("ts")) if lines else None


def clone_holders(args, rr, tasks_dir, me, mine, tok, notes, vault, warns, warned, firsts=None) -> dict:
    """ADR 0064: a resuming parallel rollout against another project's in the same clone, {slug: line}. A hit is another
    project's unfinished, not complete parallel rollout that has run, with no `supersedes:` link to this one, whose
    Project root's checkout is --repo's, and which wins the tie: this rollout has not run, or the other's Run record
    began earlier (its first line's ts); ties and unreadable records break by slug order. With no --project or --tasks,
    `mine` is the resuming note's own `projects:`. `firsts`, when given, gets each hit's token (`repo:<clone>`)."""
    me_path = tasks_dir / f"{me}.md"
    try:
        me_note = rr.Note(me_path)
    except (ValueError, OSError) as e:
        die(f"--resume {me}: {e}")
    if args.project is None and args.tasks is None:
        mine = projects_of(rr, me_note)
    me_fresh = note_state(rr, me_path, me_note, tasks_dir, mine)["fresh"]
    me_sup = link_slug(rr, me_note, "supersedes")
    git = SC.Git()
    here = git.toplevel(os.path.expanduser(args.repo))
    hits, me_ts = {}, None
    for path, note, _ in notes:
        if path.stem.lower() == me.lower() or rr._status(note) in CLOSED or \
                shape_of(rr, path.stem, note, warns, warned) == "serial":
            continue
        c = note_state(rr, path, note, tasks_dir, mine)
        if c["mine"] or c["complete"] or c["fresh"] or c["supersedes"] == me.lower() or me_sup == path.stem.lower():
            continue
        root = rr._project_root(note)
        if root is None or here is None or not root.is_dir() or git.toplevel(str(root)) != here:
            continue
        if not me_fresh:
            if me_ts is None:
                me_ts = (first_line_ts(rr, me),)
            a, b = first_line_ts(rr, c["slug"]), me_ts[0]
            wins = (c["slug"].lower() < me.lower()) if a is None or b is None or a == b else a < b
            if not wins:
                continue
        rtok = path_token(root, vault)
        if firsts is not None:
            firsts[c["slug"]] = SC.fmt_token(rtok)
        hits[c["slug"]] = (f"[[{c['slug']}]] ({c['label']}; {state_line(c)}) holds `{SC.fmt_token(rtok)}`, its Project "
                           f"root, which this rollout writes as `{SC.fmt_token(tok)}` (ADR 0064): [[{me}]] waits its "
                           "turn: two projects' rollouts never share a clone: /thread:schedule "
                           f"{project_label(rr, me_note).split(', ')[0]} --regenerate moves it to its own clone")
    return hits


def finish_with(x) -> str:
    """The re-run that supersedes x: --regenerate, or another project's own schedule run."""
    if x["mine"]:
        return "re-run with --regenerate to supersede it"
    return f"finish it with /thread:schedule {x['label'].split(', ')[0]} --regenerate"


def pair_incomplete(p, n) -> str:
    return (f"{n['slug']} is incomplete: an interrupted /thread:schedule wrote it to supersede {p['slug']} and "
            f"died before closing {p['slug']} out, so its tasks may be unstamped: {finish_with(n)}; never "
            f"/thread:execute [[{n['slug']}]] as written")


def after_none_incomplete(x, rerun, prior=None) -> str:
    """The second read's line (p65-3) for an incomplete note x, alone or (prior given) as an interrupted pair's new note:
    x was written since § 0 read none, so another /thread:schedule may still be writing it. It never names finish_with:
    a supersede now would supersede a note another run may still be writing. The remedy is a re-run once that run has
    ended, whose § 0 joins x or names the remedy for a note left incomplete."""
    to = f" to supersede [[{prior['slug']}]]" if prior is not None else ""
    return (f"[[{x['slug']}]] ({x['label']}; {x['state']}) was written since § 0 read none{to} and is incomplete "
            f"({x['incomplete']}): another /thread:schedule may still be writing it, so this run writes no second note "
            f"beside it: re-run /thread:schedule {rerun} once that run has ended (its § 0 joins [[{x['slug']}]] once "
            "its lead has started, or names the remedy for a note left incomplete); never /thread:execute "
            f"[[{x['slug']}]] as written")


def lone_incomplete(x) -> str:
    return (f"{x['slug']} is incomplete: {x['incomplete']}: {finish_with(x)}; never /thread:execute "
            f"[[{x['slug']}]] as written")


def links(slugs) -> str:
    return ", ".join(f"[[{t}]]" for t in slugs) or "no task"


def old_protocol(c) -> str:
    """The refusal line for a candidate not at protocol_version 5 (rules 3, 4 and 5): the protocol migration is retired
    (p58-10; ADR 0030, amended 2026-12-01), so such a note is never superseded, joined or finished as `interrupted`.
    Dropping it frees its open tasks (schedule step 1 takes an open task whose rollout is closed); a task it started is
    not open, so it is settled by hand. It states only the version read, whatever it is."""
    return (f"unfinished rollout [[{c['slug']}]] ({c['label']}; {c['state']}) is at protocol_version "
            f"{c['protocol'] or 'none'}, not the protocol_version 5 queue this engine runs, joins and supersedes, and a "
            "note at any other version is no longer migrated (ADR 0030, amended 2026-12-01): stamp it `status: dropped` "
            "to free its open tasks (step 1 then takes them again), and settle each unlanded task it started (in "
            "progress, in review or set aside) by hand: `status: done` once its PR has landed, back to `status: open` "
            "only when its PR is closed unmerged or it has none; then re-run")


def remedy(x) -> str:
    s = x["slug"]
    if x["incomplete"]:
        return f"unfinished rollout [[{s}]] ({x['label']}; {x['state']}) is on this repo, and {lone_incomplete(x)}"
    if x["eligible"] and x["signOff"]:
        return (f"unfinished rollout [[{s}]] ({x['label']}; {x['state']}) is on this repo: re-run with "
                "--regenerate to supersede it (its unlanded tasks carry into the new rollout; the waiting tasks carry "
                f"still gate-pending), or sign off, then /thread:execute [[{s}]]")
    if x["eligible"]:
        return (f"unfinished rollout [[{s}]] ({x['label']}; {x['state']}) is on this repo: re-run with "
                "--regenerate to supersede it (its unlanded tasks carry into the new rollout)")
    if x["mine"] and x["pauseRequested"]:
        return (f"unfinished rollout [[{s}]] ({x['label']}) is pausing (pause_requested): let it drain; once its "
                "`paused:` stamp lands, re-run with --regenerate to supersede it, or /thread:status "
                f"[[{s}]]")
    if x["signOff"]:
        return (f"unfinished rollout [[{s}]] is another project's ({x['label']}; awaiting sign-off since {x['paused']}): "
                f"at most one unfinished rollout per repo and project: it waits only on your sign-off of {links(x['waiting'])}: sign "
                f"off each gate, then /thread:execute [[{s}]] (it runs them and closes), or /thread:repair [[{s}]] to "
                f"defer them, then /thread:execute [[{s}]] closes it")
    return (f"unfinished rollout [[{s}]] is another project's ({x['label']}; {x['state']}): at most one unfinished "
            "rollout per repo and project: wait for it to finish, or /thread:status then /thread:repair")


def cmd_hold(args, rr) -> int:
    """What one rollout holds against the others (ADR 0060), for /thread:status: one JSON line; a serial note's also
    carries `rows`, each unlanded row's {slug, state, holds, holdsWhy} (p71-2: what a set-aside row still holds)."""
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    slug = rr._wikilink_slug(args.rollout) or args.rollout.strip()
    path = tasks_dir / f"{slug}.md"
    if not slug or not tasks_dir.is_dir() or not path.is_file():
        die(f"--rollout {args.rollout}: no rollout note at {path}")
    try:
        note = rr.Note(path)
    except (ValueError, OSError) as e:
        die(f"--rollout {slug}: {e}")
    load_sc()
    warns, shape, status = [], rr._shape(note), rr._status(note)
    out = {"rollout": path.stem, "shape": shape, "scope": "none", "why": "", "held": [], "released": []}
    if shape == "serial":
        out["rows"] = []
    fmt = lambda toks: [SC.fmt_token(t) for t in toks]  # noqa: E731
    if status in CLOSED:
        out["why"] = f"{status}: it holds nothing"
    elif shape == "serial":
        found = serial_notes(rr, [(path, note, "root")], tasks_dir, warns, set(), set())
        if not found:
            out["why"] = "every task done (its completion ceremony never ran): it holds nothing"
        else:
            c = found[0]
            out.update(scope=c["scope"], why=c["why"], held=fmt(c["tokens"]), released=fmt(c["released"]),
                       rows=[{k: x.get(k) for k in ("slug", "state", "holds", "holdsWhy")} for x in c["rows"]])
    else:
        root = rr._project_root(note)
        linked = rr._scan(path, tasks_dir)[0]
        counts = rr._counts([dict(zip(("state", "setAsideAt"), rr._queue_state(t))) for _, t in linked])
        if root is None:
            out["why"] = "no Project root line: it holds nothing"
        elif counts["total"] >= 1 and counts["merged"] == counts["total"]:
            out["why"] = "every task merged (its completion ceremony never ran): it holds nothing"
        else:
            rtok = SC.fmt_token(path_token(root, vault_root(tasks_dir)))
            ph = parallel_hold(rr, path, note, linked)
            if ph["released"]:
                out.update(scope="released", released=[rtok],
                           why=f"{ph['why']}: it holds no Project root against serial chains, and is still this "
                               "project's one unfinished parallel rollout on this repo")
            else:
                out.update(scope="whole", held=[rtok], why=f"{ph['why']}: it holds its Project root")
    for w in warns:
        print(w, file=sys.stderr)
    print(json.dumps(out, ensure_ascii=False))
    return 0


def cmd_running(args, rr) -> int:
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    protocol = rr._scalar(rr.Note(TEMPLATE).get("protocol_version"))  # what schedule writes, what execute runs
    running = []
    for path, note, _ in rollout_notes(rr, tasks_dir, archive=False):
        if rr._status(note) in CLOSED or rr._scalar(note.get("protocol_version")) != protocol:
            continue
        if rr._valued(note.get("engine_snapshot")):
            continue   # ADR 0043: it runs on its Engine snapshot, so the Primary checkout is free to move
        if rr._valued(note.get("paused")) or rr.approved_unrun(note, rr._scan(path, tasks_dir)[0])[0]:
            continue
        if rr._shape(note) == "serial" and _stuck_chain(rr, path, tasks_dir):
            continue   # ADR 0060 d1: no Leg open, no index or HEAD used: it holds nothing on the Primary checkout
        running.append(path.stem)
    print("\n".join(f"running {slug}" for slug in running) or "none")
    return 0


def _stuck_chain(rr, path, tasks_dir) -> bool:
    """Whether an unstamped serial note's chain is stuck by ADR 0060 decision 1's test (leg.py's chain_read reads
    `stuck`, or `empty`: every row has left it, ADR 0090 d4; and no Queue row reads `running`), so `running` leaves it
    out (ADR 0066's 2026-11-05 amendment). A chain leg.py cannot read is counted as running, with a WARN: the hold fails
    closed."""
    ctx = SimpleNamespace(rollout=path, tasks=tasks_dir, vault=tasks_dir.parent.parent, slug=path.stem, archived=False)
    try:
        leg = load_leg(rr)
        chain = leg.Chain(ctx)
        read = leg.chain_read(ctx, chain)
        return read["state"] in ("stuck", "empty") and not any(r.state == "running" for r in chain.rows)
    except (Exception, SystemExit) as e:  # noqa: BLE001 — any unreadable chain fails closed to running
        why = f"{type(e).__name__}: {e}" if not isinstance(e, SystemExit) else f"leg.py would not load (exit {e.code})"
        print(f"WARN: {path.stem}: its chain is unreadable ({why}): counted as running", file=sys.stderr)
        return False


# ---- the pickup sweep (schedule § 1.2, ADR 0057 d1) -----------------------------------------------------------------

REPO_LABEL = "**Repo:**"
LIST_LINE_RE = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s")
BACKTICK_RE = re.compile(r"`([^`]+)`")
GATE_KINDS = ("spend", "credential", "irreversible")


def launch_repo(note):
    """The `## Launch` **Repo:** value as written ('' when the section has no such list line, or it is empty): the first
    backtick span after the label, else the first whitespace token, a trailing `/` dropped."""
    for line in note.section_text("## Launch").split("\n"):
        if not LIST_LINE_RE.match(line) or REPO_LABEL not in line:
            continue
        rest = line.split(REPO_LABEL, 1)[1]
        m = BACKTICK_RE.search(rest)
        value = m.group(1).strip() if m else (rest.split() or [""])[0]
        return value.rstrip("/") if value not in ("", "/") else value
    return ""


def phase_key(rr, note):
    """`phase:` as a finite float, (0, n); a missing, empty, unparseable or non-finite one sorts last, (1, 0)."""
    try:
        n = float(rr._scalar(note.get("phase")))
    except ValueError:
        return (1, 0.0)
    return (0, n) if math.isfinite(n) else (1, 0.0)


def build_index(rr, tasks_dir: Path):
    """stem (lower-cased) -> (path, Note) for every note under the tasks dir, Archive included, a root copy preferred
    (reconcile-rollout.py's _note_index, over the process's one walk)."""
    return rr._note_index(tasks_dir)


def first_project(rr, note, mine):
    """The display name of the note's first project in the run's project set."""
    for v in note.get_list("projects"):
        name = rr._wikilink_slug(rr._scalar(v))
        if name and norm_project(rr, v) in mine:
            return name
    return "?"


def cmd_pickups(args, rr) -> int:
    repo = Path(os.path.expanduser(args.repo))
    if not repo.is_dir():
        die(f"--repo {args.repo}: not a directory")
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    load_sc()
    gi = load_module("gated_inputs", GI_SRC, GI_NAMES, "skills/_shared/scripts/gated_inputs.py")
    warns = []
    named = named_tasks(rr, args.tasks, tasks_dir)
    cands = {name.lower() for name, _ in named}
    mine = set.intersection(*(projects_of(rr, note) for _, note in named))
    if not mine:
        warns.append("WARN: the named tasks share no project: the pickup pool is empty")
    misfits = {}
    for m in args.misfit or []:
        slug, sep, why = m.partition("=")
        slug = (rr._wikilink_slug(slug.strip()) or "").lower()
        if not sep or not slug or not why.strip():
            die(f"--misfit {m}: not <slug>=<why>")
        misfits[slug] = why.strip()

    # The pool: open tasks directly in the tasks dir, on the run's projects, owned by no live rollout.
    pool = {}
    for path in sorted(tasks_dir.glob("*.md")) if mine else []:
        try:
            note = rr.Note(path)
        except (ValueError, OSError):
            continue
        tags = tags_of(rr, note)
        key = path.stem.lower()
        if "task" not in tags or tags & {"rollout", "decisions"} or rr._status(note) != "open" or key in cands or \
                rr._live_rollout(tasks_dir, note.get("rollout")) or not projects_of(rr, note) & mine:
            continue
        pool[key] = (path, note)
    for slug in misfits:
        if slug not in pool:
            die(f"--misfit {slug}: no pool task of that name (an open task on these projects, not one of --tasks)")

    # The Repo rule: a task with no Repo line, or on another repo, is counted and never read further. Within it, the
    # Filed rule: a task he filed is left, whatever the rules below would say of it.
    env = git_env()
    repo_real = os.path.realpath(repo)
    repo_origin = origin_of(repo, env)
    if repo_origin is None:
        warns.append(f"WARN: --repo {args.repo} is not a git repo with an origin here: only paths are compared")
    origins = {}
    counted = {"another repo": 0, "no ## Launch repo": 0}
    left = {}
    readable = {}
    for key, (path, note) in pool.items():
        value, his = launch_repo(note), filed_by_him(rr, note)
        if not value:
            if his:   # the Filed rule: named, since nothing says it is another repo's
                readable[key], left[key] = (path, note), FILED_WHY
            else:
                counted["no ## Launch repo"] += 1
            continue
        where = Path(os.path.expanduser(value))
        if not where.is_dir():
            readable[key] = (path, note)
            left[key] = FILED_WHY if his else f"## Launch repo {value} is missing here: its origin is unread"
            continue
        real = os.path.realpath(where)
        same = real == repo_real
        if not same and repo_origin is not None:
            if real not in origins:
                origins[real] = origin_of(where, env)
            same = origins[real] == repo_origin
        if not same:
            counted["another repo"] += 1
            continue
        readable[key] = (path, note)
        if his:
            left[key] = FILED_WHY

    # The take-out rule (p39-21), the gate rule, then the misfits.
    for key, (path, note) in readable.items():
        if key in left:
            continue
        nxt = taken_out_next(rr, note)
        if nxt is not None:
            left[key] = (f"taken out twice: marked for a rewrite ({rr.TAKEN_OUT_NEXT_KEY}: {nxt}), which the next "
                         "Shaping session writes first" if nxt == rr.TAKEN_OUT_REWRITE else
                         f"taken out {rr._scalar(note.get(rr.TAKEN_OUT_KEY)) or 'three or more'} times: it waits on "
                         f"your ruling ({rr.TAKEN_OUT_NEXT_KEY}: {nxt})")
            continue
        try:
            hits = gi.sweep(gi.body_of(path.read_text()))
        except (OSError, UnicodeDecodeError) as e:
            left[key] = f"unreadable: {e}"
            continue
        kind = next((k for k in GATE_KINDS if hits.get(k)), None)
        if kind is not None:
            found = {h["word"] for h in hits[kind]}
            word = next((w[0] for w in getattr(gi, kind.upper()) if w[0] in found), hits[kind][0]["word"])
            left[key] = f'gated: {kind} "{word}"'
        elif key in misfits:
            left[key] = misfits[key]

    weight = lambda key: rr.PRIORITY_WEIGHTS[rr._priority(readable[key][1])]  # noqa: E731
    order = sorted(readable, key=lambda k: (-weight(k), phase_key(rr, readable[k][1]), k.casefold()))
    rank = {k: i for i, k in enumerate(order)}
    stem = {k: readable[k][0].stem for k in readable}
    stem.update({name.lower(): name for name, _ in named})   # a candidate's name as given
    index = build_index(rr, tasks_dir)
    landed = {}

    def deps(key):
        """[(dep as written, its unit lower-cased)] for each unlanded dependency of a candidate or pool task."""
        note = readable[key][1] if key in readable else index.get(key, (None, None))[1]
        out = []
        for dep in rr._dep_entries(note) if note is not None else []:
            if dep.lower() not in landed:
                landed[dep.lower()] = rr._dep_status(dep, index)
            if not landed[dep.lower()][0]:
                out.append((dep, rr._fold_unit(dep, index)[0].lower()))
        return out

    # A dependency cycle among pool tasks leaves each member.
    def reach(start):
        seen, todo = set(), [start]
        while todo:
            for _, u in deps(todo.pop()):
                if u in readable and u not in seen:
                    seen.add(u)
                    todo.append(u)
        return seen

    reaches = {k: reach(k) for k in order}
    for k in order:
        if k in reaches[k] and k not in left:
            others = [u for u in order if u != k and u in reaches[k] and k in reaches[u]]
            left[k] = f"a dependency cycle with [[{stem[others[0] if others else k]}]]"

    # Needed: reachable from the candidates through unlanded pool dependencies, never through a left task; a needed
    # task whose dependency cannot be met is left, to a fixpoint.
    while True:
        needed, by = [], {}
        todo = [name.lower() for name, _ in named]
        while todo:
            t = todo.pop(0)
            for _, u in deps(t):
                if u in readable and u not in by and u not in cands:
                    by[u] = t
                    needed.append(u)
                    if u not in left:
                        todo.append(u)
        changed = False
        for u in needed:
            if u in left:
                continue
            for dep, unit in deps(u):
                if unit in cands or (unit in by and unit not in left):
                    continue
                left[u] = (f"depends on [[{dep}]] (left alone)" if unit in readable
                           else f"depends on [[{dep}]] ({landed[dep.lower()][1]})")
                changed = True
                break
        if not changed:
            break
    joined = {u for u in needed if u not in left}
    join = [{"slug": stem[u], "kind": "needed", "why": f"needed by [[{stem[by[u]]}]]"}
            for u in sorted(joined, key=rank.get)]

    # Extras: each other pool task in order, with its closure of unlanded pool dependencies not yet joined.
    def closure(t):
        members, todo, bad = [t], [t], None
        while todo and bad is None:
            m = todo.pop(0)
            for dep, unit in deps(m):
                if unit in cands or unit in joined or unit in members:
                    continue
                if unit not in readable:
                    bad = f"depends on [[{dep}]] ({landed[dep.lower()][1]})"
                    break
                if unit in left:
                    bad = f"depends on [[{dep}]] (left alone)"
                    break
                members.append(unit)
                todo.append(unit)
        return members, bad

    extras, beyond = 0, []
    for t in order:
        if t in joined or t in left or t in by:
            continue
        members, bad = closure(t)
        if bad is not None:
            left[t] = bad
            continue
        if extras + len(members) > PICKUP_CAP:
            beyond.append(t)
            continue
        extras += len(members)
        note = readable[t][1]
        join.append({"slug": stem[t], "kind": "extra", "why": f"open on [[{first_project(rr, note, mine)}]] on this "
                                                               f"repo, priority {rr._priority(note)}"})
        for m in members[1:]:
            join.append({"slug": stem[m], "kind": "extra", "why": f"needed by [[{stem[t]}]]"})
        joined.update(members)
    beyond = [t for t in beyond if t not in joined]

    warnings = []
    for t in [name.lower() for name, _ in named] + [u for u in needed if u in joined]:
        for dep, unit in deps(t):
            if unit in left:
                warnings.append({"task": stem[t], "dep": stem[unit], "why": left[unit]})
    for w in warns:
        print(w, file=sys.stderr)
    print(json.dumps({
        "projects": sorted(mine), "order": [stem[k] for k in order], "join": join,
        "needed": [stem[u] for u in sorted((u for u in needed if u in joined), key=rank.get)],
        "left": [{"slug": stem[k], "why": left[k]} for k in order if k in left], "counted": counted,
        "beyond": [stem[k] for k in beyond], "warnings": warnings, "cap": PICKUP_CAP,
    }))
    return 0


# ---- unstarted (close step 2, ADR 0057 d5) ---------------------------------------------------------------------------

FM_RE = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n", re.S)


def front_matter(path: Path) -> dict:
    """A doc's top-level `key: value` front-matter lines, quotes stripped, CRLF tolerated ({} when it has none)."""
    try:
        m = FM_RE.match(path.read_text())
    except (OSError, UnicodeDecodeError):
        return {}
    out = {}
    for line in m.group(1).split("\n") if m else []:
        kv = re.match(r"^([A-Za-z_][\w-]*):[ \t]*(.*?)\s*$", line.rstrip("\r"))
        if kv and kv.group(1) not in out:
            out[kv.group(1)] = kv.group(2).strip().strip("\"'").strip()
    return out


def lead_entry(rec, slug):
    """The ts of the first `kind: lead-entry` line in the slug's Run record, or None (an unreadable record is none)."""
    try:
        with open(rec.record_path(slug)) as fh:
            for line in fh:
                try:
                    ev = json.loads(line)
                except ValueError:
                    continue
                if isinstance(ev, dict) and ev.get("kind") == "lead-entry":
                    return ev.get("ts") or "?"
    except Exception:  # noqa: BLE001 — a missing or unreadable record (or a slug it refuses) reads as none
        return None
    return None


def cmd_unstarted(args, rr) -> int:
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    slug = rr._wikilink_slug(args.rollout) or ""
    if not slug:
        die("--rollout names no rollout")
    rec = load_module("run_record", RUN_RECORD_SRC, RUN_RECORD_NAMES, "skills/_shared/scripts/run_record.py")
    path = find_task(tasks_dir, slug) if tasks_dir.is_dir() else None
    if path is None:
        die(f"--rollout {slug}: no note at {tasks_dir / (slug + '.md')} or under Archive/")
    try:
        note = rr.Note(path)
    except (ValueError, OSError) as e:
        die(f"--rollout {slug}: {e}")
    status = rr._status(note)
    if path.parent != tasks_dir:
        print(f"closed {slug} ({status if status in CLOSED else 'archived'})")
        return 0
    if status in CLOSED:
        print(f"closed {slug} ({status})")
        return 0
    if rr._shape(note) == "serial":
        # Never the parallel `stamped` line: backlog.md's supersede accepts that one (P44-4 review).
        print(f"serial {slug} (start: unattended)" if rr._start_unattended(note) else f"serial {slug}")
        return 0
    linked, index = rr._scan(path, tasks_dir)
    fresh, why = rr.approved_unrun(note, linked)
    if not fresh:
        print(f"started {slug} ({why})")
        return 0
    ts = lead_entry(rec, slug)
    if ts is not None:
        print(f"started {slug} (a lead entered {ts})")
        return 0
    if rr._start_unattended(note):
        print(f"stamped {slug} (start: unattended)")
        return 0
    if rr._valued(note.get("started_unattended")):
        print(f"stamped {slug} (started_unattended: {rr._scalar(note.get('started_unattended'))})")
        return 0
    why = rr.incomplete(path, note, linked, index)
    if why:
        print(f"incomplete {slug} ({why})")
        return 0
    dirs = [Path(os.path.expanduser(d)) for d in args.handoffs or []]
    for doc in sorted({p for d in dirs if d.is_dir() for p in d.glob("*.md") if p.is_file()}, key=str):
        fm = front_matter(doc)
        if (rr._wikilink_slug(fm.get("launches", "")) or "").lower() == slug.lower():
            print(f"launched {slug} {doc} ({fm.get('status', '').lower() or 'no status'})")
            return 0
    root = rr._project_root(note)
    print(f"unstarted {slug} {root if root is not None else '(no Project root line)'}")
    return 0


# ---- the tasks a wait names (ADR 0082) ---------------------------------------------------------------------------------

PAUSE_LOG = "## Pause log"


def pause_waits(rr, note):
    """(slug, held) for each wait the note's `## Pause log` states, in order: reconcile-rollout.py's _entry_waits over
    its _log_entries, the wait-phrase rule's one copy (p57-4; the header's awaited table), which record-pause reads too
    for a hard pause's `awaits`."""
    return [w for entry in rr._log_entries(note.section_text(PAUSE_LOG)) for w in rr._entry_waits(entry)]


def awaited_line(rr, tasks_dir: Path, unit: str, entry) -> str:
    """The `awaited` line for one awaited unit (the header's table, first match, a Pause log's held wait aside)."""
    if entry is None:
        return f"missing {unit}"
    path, note = entry
    tags = tags_of(rr, note)
    if "rollout" in tags:
        return f"rollout {unit}"
    status = rr._status(note).replace("-", "_")
    if rr._landed(note):
        return f"landed {unit} ({status or 'none'})"
    if rr._live_rollout(tasks_dir, note.get("rollout")):
        ro = rr._wikilink_slug(rr._scalar(note.get("rollout")))
        try:
            paused = rr._valued(rr.Note(tasks_dir / f"{ro}.md").get("paused"))
        except (OSError, ValueError):
            paused = False
        return f"scheduled {unit} [[{ro}]]" + (" (paused)" if paused else "")
    if status == "in_progress":
        return f"building {unit} (status: in_progress)"
    hold = rr._hold_until(note, None)
    if hold is not None:
        # A readable pr is the hold whatever else its value lacks (a bare number needs the Project root only for gh).
        return f"held {unit} (hold_until: {hold['pr']})" if hold["pr"] \
            else f"held {unit} (hold_until unreadable: {hold['error']})"
    if status != "open":
        return f"held {unit} (status: {status or 'none'})"
    # Schedule step 1's filter: it takes only a note directly in the tasks dir, tagged `task` and not `decisions`.
    if path.parent != tasks_dir:
        return f"held {unit} (archived)"
    if "task" not in tags:
        return f"held {unit} (not a task)"
    if "decisions" in tags:
        return f"held {unit} (a decisions task)"
    if filed_by_him(rr, note):
        return f"held {unit} ({FILED_WHY})"
    return f"unstarted {unit} ({project_label(rr, note)})"


def cmd_awaited(args, rr) -> int:
    if not args.rollout and not args.task:
        die("awaited needs --rollout or --task")
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"no tasks dir at {tasks_dir}")
    index = rr._walk_of(tasks_dir).index

    def unit_of(slug):
        return rr._fold_unit(slug, index)[0].lower()

    named = [s for s in (rr._wikilink_slug(t) for t in args.task or []) if s]
    held = {}  # unit -> why, for each unit a --rollout's Pause log holds (its latest wait line naming it decides)
    for value in args.rollout or []:
        slug = rr._wikilink_slug(value) or ""
        path = find_task(tasks_dir, slug) if slug else None
        if path is None:
            die(f"--rollout {value}: no note at {tasks_dir / (slug + '.md')} or under Archive/")
        try:
            note = rr.Note(path)
            linked, _index = rr._scan(path, tasks_dir)
        except (ValueError, OSError) as e:
            die(f"--rollout {slug}: {e}")
        # Its own queue (a fold tombstone carries no `rollout:`, so a name is checked again once folded) and the
        # tasks deferred out of it are never a wait (reconcile-rollout.py's _foreign_waits, record-pause's filter too).
        waits = rr._foreign_waits(pause_waits(rr, note), slug, linked, note, index)
        latest = {unit_of(s): why for s, why in waits}  # the latest wait line naming a unit decides
        held.update({u: why for u, why in latest.items() if why is not None})
        deps = [d for _p, task in linked if not rr._landed(task) for d in rr._dep_entries(task)]
        named += [s for s, _why in waits] + [s for s, _why in rr._foreign_waits([(d, None) for d in deps], slug, linked,
                                                                               note, index)]
    seen = set()
    for slug in named:
        unit, entry, _folded = rr._fold_unit(slug, index)
        if unit.lower() in seen:
            continue
        seen.add(unit.lower())
        line = awaited_line(rr, tasks_dir, unit, entry)
        if line.startswith("unstarted ") and unit.lower() in held:
            line = f"held {unit} ({held[unit.lower()]})"
        print(line)
    return 0


# ---- the Waiting list (ADR 0076) --------------------------------------------------------------------------------------

def leg_session(leg, ctx, chain, read, leases) -> bool:
    """Whether a serial chain's Leg session holds a place in the room (ADR 0076 d3): leg.py's leg_session_of, its one
    copy (an open Leg, a standing restart `pending` or `started`, a closing Leg, or a last Leg handed off to a `started`
    session that has not begun, a session whose begin waited included, P41-3: begin writes nothing; a listed restart
    holds none), but an open Leg whose Leg lease reads lapsed (leg.py's open_leg_lapsed at `leases`, a
    reconcile-rollout.py _Leases) is none (its session died without `leg.py close`: the Capacity count's rule,
    _running_by_rollout's Leg half, 90 min after the lease's last write, 180 for a waiting one, a later boot or wake
    restarting it), and waiting_listed lists its chain with a take-over (P36-15) unless a room stop marked that lease
    (it frees the room all the same); no lease file or an unreadable one still counts (a Leg on an older snapshot
    writes none). A closing Leg (`closing Leg N`, P44-4: closed with a handoff, no hand-over line yet) counts only
    while its `closed:` stamp is within LEG_LEASE_LAPSE (90 min) of leases.now (close
    deleted its lease, so its stamp is the one clock; an unparseable stamp counts), so one that died inside
    /thread:close frees the room; waiting_listed reads no lapse, so its chain stays off the list until repair lists it."""
    if read["open_leg"] is not None:
        return not leg.open_leg_lapsed(ctx, chain, read, leases)
    session = leg.leg_session_of(chain, read)
    if session is None:
        return False
    if session.startswith("closing Leg "):
        closed = leg.rr._parse_ts(chain.legs[chain.last_n()]["closedStamp"])
        return closed is None or leases.now - closed <= leg.rr.LEG_LEASE_LAPSE
    return True


def working_sets(rr, tasks_dir, now, chains):
    """(leases, index, tasks, legs): what the room counts as working at `now`, its one copy. `tasks` is the Mac-wide
    running Rollout tasks, {<rollout stem>: n} (rr._running_by_rollout, leases read at `now`, Leg claims never); `legs`
    the stems of the serial chains in `chains` (serial_reads' [(path, ctx, chain, read)]) whose Leg session holds a
    place (leg_session). `waiting`'s room reads it, and held_of's `lead working` and `Leg open`."""
    leases = rr._Leases(now)
    index = rr._note_index(tasks_dir)
    tasks = rr._running_by_rollout(tasks_dir, index, leases=leases)
    legs = [path.stem for path, ctx, chain, read in chains if leg_session(load_leg(rr), ctx, chain, read, leases)]
    return leases, index, tasks, legs


def now_of(args):
    """--now as an aware datetime (a naive one reads local), else the clock's now; exit 2 on no ISO time."""
    if not args.now:
        return datetime.now().astimezone()
    try:
        now = datetime.fromisoformat(args.now.strip().replace("Z", "+00:00"))
    except ValueError:
        die(f"--now {args.now}: not an ISO time")
    return now if now.tzinfo else now.astimezone()


def budget_room(rr, count_room, free_w, empty) -> int:
    """The Waiting list's room while the budget admits (p57-6, ADR 0083 d4): of `count_room` places (capacity_max less
    `running`), as many as `free_w` (the budget less the Weights running) holds at WEIGHT_BUILT_IN each, the least any
    Leg holds once begun (its session weighs the built-in in every view), compared as _room_fits compares; never below
    0. On an `empty` Mac (nothing running) at least 1 while the count has a place: one task always fits (DfL 11)."""
    room, used = 0, dict(rr.WEIGHT_ZERO)
    while room < count_room and rr._room_fits(used, rr.WEIGHT_BUILT_IN, free_w):
        used, room = rr._room_add(used, rr.WEIGHT_BUILT_IN), room + 1
    return max(room, 1) if empty and count_room > 0 else room


def first_leg_fits(rr, ctx, chain, restart, free_w) -> bool:
    """Whether a listed chain's next Leg fits `free_w` (the budget less the Weights running) by the Weight its first
    claim holds (p57-6), as leg.py's capacity_gate admits it once its session is counted: per part the larger of its
    row's Weight (leg.py's leg_weight, its past peaks read at the ctx's `now`, the verb's clock: chain_read_of's) and
    WEIGHT_BUILT_IN (its session's), the built-in alone for a Leg that works no row (a Complete Leg's)."""
    leg = load_leg(rr)
    row = next((x for x in chain.rows if x.slug == restart["task"]), None) if restart["task"] else None
    w = leg.leg_weight(ctx, row, chain) if row is not None else rr.WEIGHT_BUILT_IN
    need = {p: max(w[p], rr.WEIGHT_BUILT_IN[p]) for p in rr.WEIGHT_PARTS}
    return rr._room_fits(rr.WEIGHT_ZERO, need, free_w)


def serial_reads(rr, notes, tasks_dir, now):
    """Every root serial note in `notes` neither done nor dropped whose chain leg.py reads (chain_read_of), as [(path,
    ctx, chain, read)]: `waiting`'s room and list read them, and cycle_read's own listing (listed_chains)."""
    chains = []
    for path, note, where in notes:
        if where != "root" or rr._status(note) in CLOSED or rr._shape(note) != "serial":
            continue
        ctx, chain, read, _why = chain_read_of(rr, path, tasks_dir, now)
        if read is not None:
            chains.append((path, ctx, chain, read))
    return chains


def listed_chains(rr, chains, notes, tasks_dir, leases, serials, parallels, git, vault, warns, warned):
    """`waiting`'s listing loop (ADR 0076 d3), its one copy: each chain of `chains` (serial_reads') that leg.py's
    waiting_listed lists at `leases` and whose hold reads, with begin's re-check run in-process for its next Leg's write
    set (serial_resume_hits over `serials` and `parallels`), as [(order key, slug, holders {slug: line}, restart, ctx,
    chain)] in order_key's order. `waiting` takes its rows from it, and cycle_read its surface edges."""
    listed = []
    for path, ctx, chain, read in chains:
        restart, _why = load_leg(rr).waiting_listed(ctx, chain, read, leases)   # the list's one rule (begin's too)
        if restart is None:
            continue
        hold, _why = chain_hold(rr, path, tasks_dir)
        if hold is None:
            continue   # its hold will not read (serial_notes WARNs it): begin's re-check would fail closed on it too
        toks = [SC.parse_token(t) for t in hold["ws"]]
        held = serial_resume_hits(rr, ctx.slug, hold, toks, [], notes, tasks_dir, git, vault, set(), warns, warned,
                                  serials, parallels) if toks else {}
        listed.append((order_key(rr, ctx.slug, hold["began"], hold["rank"], hold["captured"]), ctx.slug, held, restart,
                       ctx, chain))
    listed.sort(key=lambda x: x[0])
    return listed


CYCLE_CAP = 50   # hold_cycles stops after this many cycles: an estate's chains are few, so this is only a guard
# hold_cycles' step budget, an edge followed being one step: its search walks every simple path, which doubles with each
# chain on a dense graph (20 chains that each hold the later ones: a million paths, and no cycle), and it runs inside
# `needs-you` and status's one `check --resume` read. An estate's few chains take hundreds of steps; this many take
# well under a second.
CYCLE_STEPS = 100000


def hold_cycles(surface, deps, waits_of):
    """The hold cycles (ADR 0090 d3; CONTEXT.md **Hold cycle**) over two kinds of edge, pure: `surface` {L: {S}} (L on
    the Waiting list, or the chain a check --resume re-checks, passed over as held by the serial chain S) and `deps` {S:
    {T}} (S only waits, and a `waits` entry of S names T, another unfinished serial chain); `waits_of` {S: {every
    rollout S's `waits` entries name, '' for none}}. Keys are case-folded slugs. Each simple cycle once, rotated to its
    smallest slug, as [(slug, kind of its edge to the next: surface | dep)] (an edge that is both reads surface), kept
    only when it has at least one surface edge, at least one dependency edge (a hold cycle needs a chain that only
    waits: surface edges alone are serial_waits' to keep from closing, and a cycle of them would name no row to defer)
    and every dependency edge's source waits on nothing but chains of the cycle and its own rows: nothing outside the
    cycle can then move any member, so no wait ends it. Sorted; at most CYCLE_CAP. None, never a partial list, once
    the search has followed CYCLE_STEPS edges: cycle_read then names no cycle, with one WARN."""
    nodes = sorted(set(surface) | set(deps) | {t for v in surface.values() for t in v} | {t for v in deps.values() for t in v})
    adj = {n: sorted(set(surface.get(n, ())) | set(deps.get(n, ()))) for n in nodes}
    out, steps = [], 0
    for start in nodes:
        stack = [(start, [start])]
        while stack and len(out) < CYCLE_CAP:
            cur, path = stack.pop()
            for nx in adj.get(cur, ()):
                steps += 1
                if steps > CYCLE_STEPS:
                    return None
                if nx == start:
                    edges = [(a, "surface" if b in surface.get(a, ()) else "dep") for a, b in zip(path, path[1:] + path[:1])]
                    on = set(path)
                    if {k for _a, k in edges} == {"surface", "dep"} and \
                            all(waits_of.get(a, set()) <= on | {a} for a, k in edges if k == "dep"):
                        out.append(edges)
                elif nx > start and nx not in path:
                    stack.append((nx, path + [nx]))
    return sorted(out)


def cycle_read(rr, notes, tasks_dir, serials, warns, now=None, listed=None, extra=None):
    """The hold cycles (ADR 0090 d3), the one reader `waiting`, `needs-you` and the serial `check --resume` share, so
    the three agree on every cycle. `serials` is serial_notes over every unfinished serial note (its `waits` and
    `onlyWaits`, hold_of's). Dependency edges: each `onlyWaits` chain to each other unfinished serial chain its `waits`
    name. Pre-test: with none, no cycle, and nothing more is read. Surface edges: each chain on the Waiting list to each
    serial chain among its holders, from `listed` ([(slug, holders)], `waiting`'s own rows), else from listed_chains
    run here at `now` (its reads' WARNs dropped); plus `extra` (slug, holders), a check --resume's own chain, listed or
    not. Fail soft: a read that raises, or a search past hold_cycles' step budget (CYCLE_STEPS), is one WARN in `warns`
    and no cycle. Returns [{chains (as their notes spell them, in cycle order), edges [{from, to, kind, row, on}] (a
    dependency edge's first `waits` entry on its target; every cycle has one), listed (the chains with a surface edge
    out, in cycle order)}]."""
    name = {s["slug"].lower(): s["slug"] for s in serials}
    deps, waits_of, entry = {}, {}, {}
    for s in serials:
        k = s["slug"].lower()
        waits_of[k] = {(w.get("rollout") or "").lower() for w in s.get("waits") or ()}
        if not s.get("onlyWaits"):
            continue
        for w in s.get("waits") or ():
            t = (w.get("rollout") or "").lower()
            if t and t != k and t in name:
                deps.setdefault(k, set()).add(t)
                entry.setdefault((k, t), w)
    if not deps:
        return []
    try:
        if listed is None:
            scratch, swarned = [], set()
            when = now or datetime.now().astimezone()
            chains = serial_reads(rr, notes, tasks_dir, when)
            listed = [(slug, held) for _k, slug, held, _r, _c, _ch in listed_chains(
                rr, chains, notes, tasks_dir, rr._Leases(when), serials,
                parallel_roots(rr, notes, tasks_dir, vault_root(tasks_dir), set(), scratch, swarned),
                SC.Git(), vault_root(tasks_dir), scratch, swarned)]
        surface = {}
        for slug, held in list(listed) + ([extra] if extra is not None else []):
            hs = {h.lower() for h in held if h.lower() in name and h.lower() != slug.lower()}
            if hs:
                surface.setdefault(slug.lower(), set()).update(hs)
        cycles = hold_cycles(surface, deps, waits_of)
    except Exception as e:  # noqa: BLE001 — a cycle read that fails names none: one WARN, never a failed verb
        warns.append(f"WARN: the hold cycle read failed ({type(e).__name__}: {e}): no hold cycle named")
        return []
    if cycles is None:
        warns.append(f"WARN: the hold cycle read passed its step budget ({CYCLE_STEPS} steps): no hold cycle named")
        return []
    out = []
    for edges in cycles:
        ring = [a for a, _k in edges]
        rows = []
        for (a, kind), b in zip(edges, ring[1:] + ring[:1]):
            w = entry.get((a, b)) if kind == "dep" else None
            rows.append({"from": name.get(a, a), "to": name.get(b, b), "kind": kind,
                         "row": w["row"] if w else None, "on": w["on"] if w else None})
        out.append({"chains": [name.get(a, a) for a in ring], "edges": rows,
                    "listed": [name.get(a, a) for a, k in edges if k == "surface"]})
    return out


def cycle_words(c):
    """A hold cycle's edges in words, one per edge: `[[L]] is passed over as held by [[S]]`, `[[S]] only waits on [[T]]:
    [[row]] depends on [[on]]`."""
    return [f"[[{e['from']}]] is passed over as held by [[{e['to']}]]" if e["kind"] == "surface" else
            f"[[{e['from']}]] only waits on [[{e['to']}]]: [[{e['row']}]] depends on [[{e['on']}]]" for e in c["edges"]]


def cycle_line(c):
    """check --resume's stderr line for a hold cycle (leg.py's surface_recheck reads it: CYCLE_WARN)."""
    ring = c["chains"] + c["chains"][:1]
    return f"WARN: hold cycle: {' → '.join(f'[[{x}]]' for x in ring)}: no wait ends it (ADR 0090 d3)"


def cmd_waiting(args, rr) -> int:
    """`waiting` (ADR 0076 d3): the Waiting list and its room, one JSON line (the module docstring)."""
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    now = now_of(args)
    load_sc()
    warns, warned = [], set()
    vault = vault_root(tasks_dir)
    notes = list(rollout_notes(rr, tasks_dir, archive=False))
    # Every root serial note neither done nor dropped, read once: the room counts their Leg sessions, and the list is
    # taken from them. Never from serial_notes, which drops a chain whose rows are all merged (the ceremony WARN), yet
    # such a chain's Complete Leg still waits for a place (a `completable` chain, or one whose last Leg handed off).
    chains = serial_reads(rr, notes, tasks_dir, now)

    # Room: the cap in force less the Rollout tasks running and every Leg session.
    capacity = rr._capacity_state(now, quota=False)
    cap = rr._cap_in_force(rr._away_state(now), capacity)
    by = "capacity" if cap.get("by") == "capacity" else "away cap" if cap["away"] else "trickle"
    leases, index, tasks, legs = working_sets(rr, tasks_dir, now, chains)
    running = sum(tasks.values()) + len(legs)
    budget = rr._budget_on(capacity)
    free_w = None
    if budget is None:
        room = max(0, cap["n"] - running)
    else:   # p57-6: the count is capacity_max (_count_cap's, _cap_in_force's `max`), and the Weights must fit too
        held_w = rr._room_sum(rr._weights_of(tasks_dir, index, {**tasks, **dict.fromkeys(legs, 1)}, leases).values())
        free_w = rr._room_sub(budget, held_w)
        room = budget_room(rr, cap.get("max", cap["n"]) - running, free_w, running == 0)

    serials = serial_notes(rr, notes, tasks_dir, warns, set(), warned)   # the hold reads only: what may hold a chain
    parallels = parallel_roots(rr, notes, tasks_dir, vault, set(), warns, warned)
    git = SC.Git() if chains else None
    holders = listed_chains(rr, chains, notes, tasks_dir, leases, serials, parallels, git, vault, warns, warned)
    listed = [(key, slug, min(held, key=str.lower) if held else None, restart, ctx, chain)
              for key, slug, held, restart, ctx, chain in holders]
    # ADR 0090 d3: a hold cycle through a listed chain is named on its row, never shown as a wait with an end.
    on_cycle = {}
    for c in cycle_read(rr, notes, tasks_dir, serials, warns, listed=[(slug, held) for _k, slug, held, *_ in holders]):
        for x in c["chains"]:
            on_cycle.setdefault(x.lower(), c["chains"])
    # A Complete Leg's restart carries no harness (it works no row, so begin takes any): the Stage starts it on claude.
    # p71-3: a passed-over row says whose stop holds it, and since when (held_reading), fail soft.
    live = [(p, n) for p, n, _w in notes if rr._status(n) not in CLOSED]
    try:
        reading = held_reading(rr, tasks_dir, now, holders, serials, legs, tasks, live)
    except (Exception, SystemExit) as e:  # noqa: BLE001 — a held-on read that fails costs its two keys, never the list
        reading = None
        warns.append(f"WARN: the held-on read failed ({type(e).__name__}: {e}): held_since and held_on are not printed")

    def held_keys(slug, held_by):
        if held_by is None or reading is None:
            return {}
        on, since = reading.get(slug.casefold(), ("system", None))
        return {"held_since": since, "held_on": on}

    waiting = [{"slug": slug, "rank": k, "held_by": held_by, **held_keys(slug, held_by), "cwd": r["cwd"],
                "title": r["title"], "prompt": r["prompt"], "harness": r["harness"] or "claude",
                **({"cycle": on_cycle[slug.lower()]} if slug.lower() in on_cycle else {})}
               for k, (_key, slug, held_by, r, _ctx, _chain) in enumerate(listed, 1)]
    # While the budget admits, next also fits its next Leg's Weight (p57-6), but on a Mac with nothing running.
    fits = (lambda ctx, chain, r: True) if free_w is None or running == 0 else \
        (lambda ctx, chain, r: first_leg_fits(rr, ctx, chain, r, free_w))
    nxt = next((slug for _key, slug, held_by, r, ctx, chain in listed if held_by is None and fits(ctx, chain, r)),
               None) if room > 0 else None
    leads = lead_rows(rr, notes, tasks_dir, now, warns)
    for w in dict.fromkeys(warns):
        print(w, file=sys.stderr)
    why = None if by == "capacity" else capacity["why"] or capacity["maxWhy"]
    print(json.dumps({"room": room, "running": running, "cap": {"n": cap["n"], "by": by, "why": why},
                      "waiting": waiting, "next": nxt, "leads": leads}, ensure_ascii=False))
    return 0


def handed_over_unopened(rr, path, note, warns):
    """A root parallel note under a Lead hand-over's `paused:` that no fresh lead has opened (p55-5; the module
    docstring's `waiting` *Leads* rule, which `needs-you`'s hand-over item reads too): (open hand-over or None, True),
    or (None, False) when it is anything else. An unreadable Run record reads not opened, with a WARN."""
    if rr._status(note) in CLOSED or rr._shape(note) == "serial" or rr._valued(note.get("superseded_by")):
        return None, False
    if not (rr._handing_over(note) and rr._valued(note.get("paused"))):
        return None, False
    opened = rr._hand_over_opened(note, rr._record_read(path.stem))
    if opened is None:
        warns.append(f"WARN: {path.stem}: its Run record cannot be read: its Lead hand-over reads not opened")
    return rr._hand_over_open(note), not opened


def halted_startable(rr, path, note, tasks_dir, now, warns):
    """The open halt (its `stopped` line) of a root parallel note stamped to start that halted with nothing it could
    start and now has a queued task a fresh lead can start (p72-11; the module docstring's *Leads* rule), else None. An
    unreadable Run record reads None, with a WARN. Never asks gh: a `hold_until` on the note or the task holds."""
    if rr._status(note) in CLOSED or rr._shape(note) == "serial" or rr._valued(note.get("superseded_by")):
        return None
    if rr._valued(note.get("paused")) or rr._truthy_flag(note.get("pause_requested")) or \
            rr._hold_until(note, None) is not None:
        return None
    lines = rr._record_read(path.stem)
    if lines is None:
        warns.append(f"WARN: {path.stem}: its Run record cannot be read: a halt in it is not listed")
        return None
    stops = rr._stop_state(lines)["open"]
    if not stops or stops[-1].get("cause") != "halt" or not str(stops[-1].get("reason") or "").startswith(STUCK_HALT):
        return None
    linked, index = rr._scan(path, tasks_dir)
    ready = any(rr._queue_state(t)[0] == "queued" and all(rr._dep_status(d, index)[0] for d in rr._dep_entries(t))
                and rr._scheduled_hold(t, now) is None and rr._hold_until(t, None) is None for _p, t in linked)
    return stops[-1] if ready else None


def lead_rows(rr, notes, tasks_dir, now, warns):
    """`waiting`'s `leads` (the module docstring's *Leads* rule), in `since` order, then slug: each handed-over parallel
    note listed for a fresh lead (p55-5, ADR 0085 d5), and each halted one with a task that can start again (p72-11)."""
    rows = []
    for path, note, where in notes:
        if where != "root" or not rr._start_unattended(note):
            continue
        ho, unopened = handed_over_unopened(rr, path, note, warns)
        root = rr._project_root(note)
        if root is None:
            continue
        row = {"slug": path.stem, "cwd": str(root), "title": f"Lead hand-over: {path.stem}",
               "prompt": f"/thread:execute [[{path.stem}]]", "harness": "claude", "since": rr._scalar(note.get("paused"))}
        if unopened:
            if ho is not None and ho["gated"]:
                row["prompt"] += " --gated"
            rows.append(row)
            continue
        halt = halted_startable(rr, path, note, tasks_dir, now, warns)
        if halt is not None:
            rows.append({**row, "title": f"Halted rollout: {path.stem}", "since": str(halt.get("ts") or ""),
                         "kind": "halt"})
    return sorted(rows, key=lambda r: (rr._parse_ts(r["since"]) or datetime.max.replace(tzinfo=timezone.utc),
                                       r["slug"].lower()))


# ---- the needs-you list (p48-1) ----------------------------------------------------------------------------------------

# schedule § Serial path's line for a row an S2 JSON's `leftOut` names (S2.5 writes the first JSON's, S3.7's re-run or
# a later S4 re-run the rest): a sign-in's, an unsigned gate's (gated_inputs.py's gate_line, p56-3) or a hands-on
# step's (step_line, p67-2; § 1.5 writes it on the parallel path too). serial-chains.py
# copies it, since it reads the gate lines back (tests/unfinished-rollout.test.sh NY9 holds the two equal).
LEFT_OUT_SECTION = "## Left out at schedule"
# serial-chains.py's remedy for a row that names two checkouts (p67-1), copied (tests/serial-chains.test.sh P15's
# needs-you check reads serial-chains.py's real line through it, so it fails when they differ), and the dependant's form
# of that line: `<slug>: depends on [[<via>]][, …], left out: cut [[<row>]] <SPLIT_MARK>, then /thread:orient --steer`.
SPLIT_MARK = "one task per checkout at the next reshuffle"
SPLIT_DEPENDANT_RE = re.compile(r"\bleft out: cut \[\[(?P<row>[^\]]+)\]\] " + re.escape(SPLIT_MARK))
# A hands-on step's acts (p67-2, ADR 0034's 2026-12-16 amendment; the module docstring's left-out states 3a, 3b and 5):
# the row's own, its dependant's (its row named), and a freed row's, which names what clears it. His Done is the step's
# only ask: schedule's Pre-flight still asks any decision its grade names, since a held task is never graded.
STEP_ACT = "do it, then say Done on its card at the project's next /thread:orient"
STEP_ROW_ACT = "do [[{row}]]'s hands-on step, then say Done on its card at its project's next /thread:orient"
STEP_ROW_ACT_RE = re.compile(re.escape(STEP_ROW_ACT).replace(re.escape("{row}"), r"(?P<row>[^\]]+)") + r"\Z")
STEP_DONE_ACT = ("the project's next default or Steer-only /thread:orient schedules it without asking about the step "
                 "again (its § 6, an orient-all child orient included; schedule's Pre-flight still asks any decision "
                 "its grade names)")
STEP_WAITING_MAX = 3   # the plain names a step's why lists of what waits on it, then ` and <n> more`
# A Felt check's act (p52-2, ADR 0081 d3): the verb is guard-exempt, so any root at p52-2 or later records it.
FELT_ACT = ("try it by hand, then record it: reconcile-rollout.py felt-check from any thread-skill root at p52-2 or later "
            "(never the rollout's snapshot)")
# A Felt check's act while a task an agent makes it in is open (p72-9, felt_task).
FELT_TASK_ACT = "wait for [[{task}]]: an agent makes the check there and records it"
# A changed-for-you row's act when no live rollout's /thread:repair reaches it (p47-16, ADR 0080 d5): its rollout is
# done, archived, gone or none, so the detail's own restore and dismiss commands are the way.
MERGE_SETTING_ACT = ("restore or dismiss with the command in its detail; an engine-snapshot: refusal names the root to "
                     "re-run it from")
# legs.md § Preflight's set-aside reason, `preflight: <namespace> did not answer`, as leg.py set-aside writes it: the
# first line of its Blocker diagnosis run, after its `Set aside by Leg <n> of [[<rollout>]]: ` opening.
PREFLIGHT_SIGN_IN_RE = re.compile(
    r"^(?:Set aside by Leg \d+ of \[\[[^\]]*\]\]:\s*)?preflight:\s*(?P<ns>\S+)\s+did not answer\b", re.I)
BLOCKER_SECTION = "## Blocker diagnosis"
# A task taken out three or more times (p39-21, ADR 0070 d6): his ruling removes `taken_out_next` (it then joins the
# next rollout as any open task), or drops, parks or rewrites it.
TAKE_OUT_ACT = ("rule on it: drop it, park it, rewrite it, or remove taken_out_next from its note so the next rollout "
                "runs it again")

# ---- whose each stop is, since when, and why (p71-3, ADR 0090 § p71-3; the module docstring's `needs-you`) ------------

# `why`: one fixed sentence per key, filled only from named fields (a plain name, a rollout name, a tool name, an integer
# or a clause from the tables below), its first letter upper-cased (why_of). It is a row of a Stage Board, which refuses
# one over 300 characters, so a list in it is cut to a few names. No part of a gate text, a reason, a left-out entry, an
# act or a detail is copied in: those stay in `text` and `detail`.
WHYS = {
    "gate": "{task} waits for {waits}.",
    "gate-none": "{task} is held for a sign-off, but its note lists nothing to sign.",
    "sign-in": "{task} waits for you to sign in to {tool}.",
    "aside": "{task} stopped {where}{cause}.",
    "hold-until": "{name} is held until a pull request merges, and that hold cannot clear by itself.",
    "hold-merge": "{task} is built and waits for a go-ahead to merge.",
    "hand-over": "{rollout} has no lead: the last one handed over and no new one has started.",
    "hold-cycle": "{task} is in a ring of {n} chains that wait on each other, so none can start.",
    "left-out-gate": "{task} was left out of its chain and waits for {waits}.",
    "left-out-row": "{task} was left out of its chain: {row} comes first and waits for {waits}.",
    "left-out-sign-in": "{task} was left out of its chain and waits for you to sign in.",
    "left-out-steer": "{task} was left out of its chain and waits to be scheduled again.",
    "left-out-split": "{task} was left out of its chain: it names more than one checkout and waits to be cut into one "
                      "task per checkout.",
    "left-out-split-row": "{task} was left out of its chain: {row} comes first and waits to be cut into one task per "
                          "checkout.",
    "left-out-step": "{task} waits for a step only your hands can do.",
    "left-out-step-waiting": "{task} waits for a step only your hands can do. Also waiting on it: {waiting}.",
    "left-out-step-row": "{task} was left out of its chain: {row} comes first and waits for a step only your hands can "
                         "do.",
    "left-out-step-done": "{task} was left out for a hands-on step that is now done; your project's next orient "
                          "schedules it without asking about the step again.",
    "take-out": "{task} was taken out of its rollout {times} and waits for a ruling.",
    "felt-open": "{task} has landed and waits for you to try it by hand.",
    "felt-again": "{task} waits for you to try it by hand again.",
    # p72-9 (ADR 0090 § p72-9): a Felt check the Stops pass left to an agent's task, open and once it has ended
    "felt-tasked": "{task} has landed, and an agent makes its check in a task of its own.",
    "felt-task-ended": "{task} has landed and waits for you to try it by hand: the agent task that was to check it "
                       "{how}.",
    "merge-setting": "A merge setting was changed for {task} and waits for you to restore or dismiss it.",
    # p72-1 (ADR 0090 § p72-1): a sign-in stop's route, and what it reads when no route is left
    "sign-in-handed": "{task} was handed back after a sign-in stop and waits for a session signed in to {tool} to "
                      "take it.",
    "sign-in-undeclared": "{task} waits for you to sign in to {tool}: its Launch section does not name {tool}, so no "
                          "session can be matched to it.",
    "sign-in-untaken": "{task} waits for you to sign in to {tool}: it was handed back and no session took it.",
    "sign-in-tried": "{task} waits for you to sign in to {tool}: it was handed back and stopped on a sign-in again.",
    "sign-in-overturned": "{task} waits for you to sign in to {tool}: you undid its hand-back.",
    # p72-1: a chain with every task done whose Complete never ran, by why the Waiting list leaves it off
    "unclosed-hand": "{rollout} has every task done, but its Complete never ran: it is run by hand, so its closing Leg "
                     "is yours to start.",
    "unclosed-hand-over": "{rollout} has every task done, but its Complete never ran: its last Leg handed over by hand "
                          "and no Leg has begun since.",
    "unclosed-silent": "{rollout} has every task done, but its Complete never ran, and nothing will start the Leg that "
                       "runs it.",
    "unclosed-other": "{rollout} has every task done, but its Complete never ran: it is off the Waiting list, so no Leg "
                      "runs it.",
    # p72-6 (ADR 0090 § p72-6): the Stage holds a chain for a sign-in; the Logins and the launch are sign_hold_how's
    "hold-sign-in": "{rollout} waits for you to sign in to {tools}.",
    "hold-sign-in-room": "{rollout} waits for room: no Login signed in to {tools} can take a session now, and it starts "
                         "by itself once one can, or sooner if you sign in on another Login.",
    "hold-sign-in-room-alone": "{rollout} waits for room: no Login signed in to {tools} can take a session now, and it "
                               "starts by itself once one can.",
}
# A gate's {waits}, by the rule that decides its owner: each says only what that rule knows (a spend or credential kind,
# gated_inputs.py's cannot_undo class, or no class).
GATE_WAITS = {
    "spend": "your yes to spend money past what is already approved",
    "credential": "your yes to use an account or a key",
    "payment": "your yes, since its gate names payments, which a rollback cannot undo",
    "sign-in": "your yes, since its gate names sign-in, which a rollback cannot undo",
    "stored user data": "your yes, since its gate names stored user data, which a rollback cannot undo",
    "says it cannot be undone": "your yes, since its gate says the act cannot be undone",
    None: "a sign-off its gate does not name as a payment, a sign-in change or stored user data",
    # p72-2: a gate the Stops pass cannot sign (rr._pass_refusal's waits), and its task's other gates
    "unsettled": "your yes, since its gate publishes a change you have not settled",
    "fenced": "your yes, since its gate names an act the Stops pass never signs",
    "kindless": "a sign-off on a gate line that names no kind",
    "bounce": "your yes, since its plan was never approved",
    "question": "your answer to the question its note left",
    "sibling": "a sign-off taken together with another gate of its task, which the Stops pass cannot sign",
}
# A set-aside's {where}: its status, else where _queue_state sets it aside.
ASIDE_WHERE = {"plan-blocked": "at its plan", "review-blocked": "at its review", "integration": "while merging",
               None: "while being built"}
# A set-aside's {cause}, the first that matches: its work in a place its chain cannot write to, a question it left, none.
ASIDE_CAUSE = {"elsewhere": ": its work is in a place its chain cannot write to", "question": ": it left a question",
               None: ""}
# How an agent's check task ended with the check still open (`felt-task-ended`'s {how}), by agent_task's reason; `unnamed`
# is a `tasked` entry that names no task (p72-9).
CHECK_TASK_ENDED = {"missing": "is not found", "dropped": "was dropped", "landed": "finished and left it open",
                    "taken-out": "was taken out of its rollout and waits for a ruling", "parked": "is parked",
                    "stopped": "stopped", "unnamed": "is not named"}
# The statuses in which an agent's check task may still make its check (agent_task), taken out for a ruling aside.
CHECK_TASK_OPEN = ("open", "in_progress", "review", "gate-pending")
FELT_ACTS = ("tasked", "his", "overturned")   # the entries felt_task reads: a later `left` never hides a `tasked`
# A `tasked` entry's opening: the task that makes the check (reconcile-rollout.py _stops_record_act writes it).
CHECK_TASK_RE = re.compile(r"^\[\[([^\[\]]+)\]\]")
# A reason that says the work lies where the chain cannot write, after leg.py set-aside's opening.
ELSEWHERE_RE = re.compile(r"^(?:Set aside by Leg \d+ of \[\[[^\]]*\]\]:\s*)?(?:work\s+elsewhere|wrong\s+launch|"
                          r"wrong\s+checkout|launch\s+mismatch|work\s+lies\s+outside)(?![A-Za-z0-9_])", re.I)
# A preflight namespace read as a tool's name (`mcp__claude_ai_Webflow`, `mcp__webflow__`, `webflow`); any other token
# reads `a tool it needs`, or a sign-in hold's server as the Stage published it.
PREFLIGHT_TOOL_RE = re.compile(r"(?:mcp__)?(?:claude_ai_)?([A-Za-z0-9-]{1,40})(?:__)?")
ROLLOUT_DATE_RE = re.compile(r"-rollout-(\d{4}-\d{2}-\d{2})(?:-\d+)?$")
FENCE_LINE_RE = re.compile(r"^\s*(?:```|~~~)")
NAME_CAP = 80   # plain_name cuts a heading to this many characters, on a word
# The place a holder's line names (serial_waits' and serial_resume_hits' `holds `<token>``, leg.py's HELD_RE's text).
HELD_TOKEN_RE = re.compile(r"^\[\[[^\]]+\]\] .*? holds `([^`]+)`")
# rule 1's sources: only his hands or his pick move them (a Felt check an agent can make is routed first, p72-1; an
# `unclosed` chain, p72-1, is never routed)
OWNER_SOURCES = ("felt-check", "merge-setting", "unclosed")
OWNER_KINDS = ("sign-in", "credential")            # rule 1's kinds: only his sign-in or his account move them
# p72-1 (ADR 0090 § p72-1): the routes a stop rules 1 and 2 call his may take first (route_of; reconcile-rollout.py's
# STOPS_ROUTE_ACTS names each route's acts, in lockstep). A routed stop is the system's until its route is tried.
ROUTES = ("sign-in", "precedent", "read-only", "felt")
HAND_BACK_HOURS = 20        # a handed-back row unclaimed this long on its clock (handed_entry) is taken back
UNCLOSED_QUIET_HOURS = 24   # an all-done chain's latest Leg stamp is this old before it is an `unclosed` item
HANDED_ACT = "wait for a Leg"   # a handed-back row's act (state B): a Leg signed in to its server takes it
# A handed-back row's reading (handed_reading), past held_of's own: its chain behind another, or free and waiting.
HANDED_BEHIND = "its chain waits behind another"
HANDED_WAITING = "handed back: waits for a Leg"
LEG_STAMPS = ("began", "resumed", "closed")   # the Leg-log kinds a handed-back row's clock reads, never another
UNCLOSED_OUT = ("paused", "incomplete", "superseded", "live")   # an all-done chain in one of these is no item
# p72-6 (ADR 0090 § p72-6): the Stage's published sign-in holds (Chorus ADR 0116 § Built (chorus-p147-2)): the item
# source, the two codes it publishes, and each one's act.
SIGN_HOLD = "sign-in-hold"
SIGN_HOLD_ROOM = "sign-in-room"
SIGN_HOLD_KINDS = ("sign-in", SIGN_HOLD_ROOM)
SIGN_HOLD_ACTS = {"sign-in": "sign in on a Login that lacks it: the Stage then starts the chain by itself",
                  SIGN_HOLD_ROOM: "wait, or sign in on another Login: the Stage starts the chain by itself either way"}
SIGN_HOLD_TOOLS_MAX = 3   # the servers a hold's why names, then `and <n> more`: its `text` names every one
LEG_ASIDE_RE = re.compile(r"^set aside \[\[[^\]]*\]\] \(([^)]*)\)")
RECORD_SPENDS = ("handed-back", "slot-taken", "lane-taken")   # a Run record line that spends a task's set-aside line
LEG_SOFT = []   # needs-you's soft load of leg.py: empty until tried, then [the module, or None]: tried once per run


def why_of(key, **fields):
    """A stop's `why`: WHYS[key] filled from its named fields, its first letter upper-cased."""
    s = WHYS[key].format(**fields)
    return s[:1].upper() + s[1:]


def plain_name(slug, note):
    """A task's name in a `why`: its note body's first `# ` heading (below the frontmatter, outside fenced blocks), as
    written, cut to NAME_CAP characters on a word; else the slug with each `-` a space."""
    fenced = False
    for line in (getattr(note, "_body", "") if note is not None else "").split("\n"):
        if FENCE_LINE_RE.match(line):
            fenced = not fenced
        elif not fenced and line.startswith("# ") and line[2:].strip():
            name = line[2:].strip()
            if len(name) > NAME_CAP:
                cut = name[:NAME_CAP + 1]
                name = cut[:cut.rfind(" ")].rstrip() if " " in cut else name[:NAME_CAP]
            return name
    return str(slug).replace("-", " ")


def rollout_name(rr, slug, note):
    """A rollout's name in a `why`: `the <project> rollout of <YYYY-MM-DD>`, the date from the slug's `-rollout-<date>`
    tail (no date part without one), `the rollout …` when its project is `no project`."""
    label = project_label(rr, note) if note is not None else "no project"
    m = ROLLOUT_DATE_RE.search(slug)
    return ("the rollout" if label == "no project" else f"the {label} rollout") + (f" of {m.group(1)}" if m else "")


def tool_name(ns, other="a tool it needs"):
    """A preflight namespace as a tool's name (PREFLIGHT_TOOL_RE), its first letter upper-cased, else `other`."""
    m = PREFLIGHT_TOOL_RE.fullmatch(ns or "")
    return m.group(1)[:1].upper() + m.group(1)[1:] if m else other


def stamp_z(rr, value):
    """A stamp (a string rr._parse_ts reads, or an aware datetime) as UTC `YYYY-MM-DDTHH:MM:SSZ`, else None."""
    ts = value if isinstance(value, datetime) else rr._parse_ts(value) if value else None
    return rr._utc_z(ts) if ts is not None else None


def owner_of(gi, source, kind, gates=(), route=None, refusal=None):
    """(owner, waits) by rules 1, 2 and 4 of the owner rule (the module docstring's `needs-you`; rule 3, a Stops pass's
    mark, is apply_marks'): his for a Felt check, a sign-in, a credential, a merge setting or an `unclosed` chain (rule
    1), a spend or a gate gated_inputs.py's cannot_undo reads a class for (rule 2), else the system's; but a stop that
    carries a `route` (route_of, p72-1) is the system's while its route is untried, whatever rules 1 and 2 read. `gates`
    is the [(kind, text)] a gate item or a left-out row reads; `waits` is the {waits} clause of the gate that decides
    (its first his gate, else its first), None with no gate: a route leaves it as it is, so the stop's `why` says what
    it waits for if no route clears it. p72-2: `refusal`, a gate item's task's rr._pass_refusal (the Stops pass cannot
    sign it), makes the item his too (rule 2); when only it does, its waits are the refusal's for the gate it names or
    for a task-level refusal, and `sibling` for any other gate of the task."""
    read = []
    for k, g in gates:
        cls = None if k in ("spend", "credential") else gi.cannot_undo(g)
        read.append((k in ("spend", "credential") or cls is not None, GATE_WAITS[k if k in ("spend", "credential")
                                                                                 else cls]))
    waits = next((w for his, w in read if his), read[0][1] if read else None)
    his = source in OWNER_SOURCES or kind in OWNER_KINDS or kind == "spend" or any(h for h, _w in read)
    if not his and refusal is not None:
        his = True
        mine = refusal.get("gate") is None or any(g == refusal["gate"] for _k, g in gates)
        waits = GATE_WAITS[refusal.get("waits") if mine else "sibling"]
    return ("his" if his and route is None else "system"), waits


# ---- the routes (p72-1, ADR 0090 § p72-1; skills/repair/stops.md § Routes) -------------------------------------------

def gate_route(rr, gi, tasks_dir, slug, note, gates):
    """A gate-pending task's route over all its pending `gates` (route_of's gate reading): `precedent` when every gate
    has a precedent (rr._gate_precedent over `tasks_dir`: the same words he signed on another task), else `read-only`
    when every gate is a `credential:` gate rr._read_only_read passes; None with no gate, a task stopped at Integration
    (rr._gate_stage reads other than `run`: sign-ruling refuses both signatures there), a spend, a cannot_undo class, a
    live publish, a note Upkeep's fence refuses (rr._upkeep_refusal: an irreversible thing, a bounce, an open question;
    sign-ruling refuses each, so routing one would only delay his ask), or gates of two routes (or one routed and one
    not). p72-2: the fence each route's signature meets is rr._pass_refusal's, sign-ruling's own reading, in the form
    that route signs by (`precedent`, then `ruling` for the read-only route)."""
    if not gates or note is None or rr._gate_stage(note) != "run":
        return None
    if any(gi.gate_kind(g) == "spend" or gi.cannot_undo(g) or gi.live_publish_systems(g) for g in gates):
        return None
    if rr._pass_refusal(gi, tasks_dir, slug, note, gates, form="precedent")[0] is None and \
            all(rr._gate_precedent(tasks_dir, slug, g) is not None for g in gates):
        return "precedent"
    if rr._pass_refusal(gi, tasks_dir, slug, note, gates, form="ruling")[0] is None and \
            all(gi.gate_kind(g) == "credential" and rr._read_only_read(gi, g) is None for g in gates):
        return "read-only"
    return None


def pass_entries(rr, note, source="set-aside"):
    """The note's `## Stops pass` entries of `source` in write order (rr._pass_entries)."""
    return [e for e in rr._pass_entries(note) if e["source"] == source] if note is not None else []


def rerouted_at(rr, note):
    """Rule 1 takes a task once (p72-4, ADR 0090 § p72-4 d5), its one copy: the `at` of the newest `## Stops pass` entry
    whose word is `rerouted`, of any source or key, else None. It reads the note's entries whole, of any age, as an
    attribute (CLAUDE.md's review rule): a reroute an earlier pass made, under an older set-aside's key, still counts.
    `stops` reads it into a set-aside's `rerouted` and `elsewhere`; reconcile-rollout.py's `--begin --act rerouted`
    refuses a stop whose `rerouted` is set, unless its `last` is his overturn of a `his` mark."""
    entries = [e for e in rr._pass_entries(note) if e["word"] == "rerouted"] if note is not None else []
    return entries[-1]["at"] if entries else None


def handed_key(rr, note):
    """State B (ADR 0090 § p72-1): the key K a row reads when the Stops pass handed it back and no Leg has claimed it,
    else None. `status: in_progress`, no valued `owner`, `handed_back:` valued, and of its `## Stops pass` entries of
    source `set-aside` whose word is `handed-back` or `taken-back`, the newest is a `handed-back` keyed K, the key of
    the note's latest Blocker reason (set_aside_reason: the hand-back leaves that section in place)."""
    if note is None or rr._status(note) != "in_progress" or rr._valued(note.get("owner")) or \
            not rr._valued(note.get(rr.HANDED_BACK_KEY)):
        return None
    last = next((e for e in reversed(pass_entries(rr, note)) if e["word"] in ("handed-back", "taken-back")), None)
    key = rr._pass_mark_key("set-aside", set_aside_reason(rr, note))
    return key if last is not None and last["word"] == "handed-back" and last["key"] == key else None


def launch_namespace(ns):
    """A preflight reason's token as a `## Launch` item: the token cleaned (backticks, a trailing `*`, `:`, `,` or
    `.`), its trailing `*` and `_` stripped, then `__*` appended when it opens `mcp__`, else `mcp__<token>__*`."""
    tok = str(ns or "").strip().strip("`").rstrip("*:,.").rstrip("*_")
    return f"{tok}__*" if tok.startswith("mcp__") else f"mcp__{tok}__*"


def launch_line(rr, ns):
    """An undeclared sign-in row's detail line (ADR 0090 § p72-1): the `## Launch` line that would let a session be
    matched to it."""
    return (f"Its ## Launch declares no MCP line for {rr._sign_in_server(ns)}: add \"- **MCP:** required "
            f"`{launch_namespace(ns)}`\", then hand it back.")


def sign_in_state(rr, note, rollout_note, reason, pre, serial):
    """A preflight sign-in set-aside's (route, why key, launch line), the first that fits (ADR 0090 § p72-1): spent (its
    `## Stops pass` holds a `handed-back` entry of source `set-aside`, any key: one pass hand-back per task) is state C,
    his, why `sign-in-overturned` (the standing mark for the current key is a `his` whose proposal opens
    OVERTURN_OPEN + `handed-back of `: he undid it), `sign-in-untaken` (the newest `handed-back` or `taken-back` entry
    is a `taken-back` keyed the current key) or `sign-in-tried`; a parallel rollout's row or a chain with no `start:
    unattended`, his, why `sign-in`; a reason whose server (rr._sign_in_server) the note's `## Launch` does not declare
    (rr._launch_servers), his, why `sign-in-undeclared`, with launch_line; else state A, route `sign-in`, why
    `sign-in`."""
    entries = pass_entries(rr, note)
    key = rr._pass_mark_key("set-aside", reason)
    if any(e["word"] == "handed-back" for e in entries):
        mark = rr._pass_marks(note).get(("set-aside", key))
        if mark is not None and mark["word"] == "his" and \
                (mark["proposal"] or "").startswith(OVERTURN_OPEN + "handed-back of "):
            return None, "sign-in-overturned", None
        last = next((e for e in reversed(entries) if e["word"] in ("handed-back", "taken-back")), None)
        if last is not None and last["word"] == "taken-back" and last["key"] == key:
            return None, "sign-in-untaken", None
        return None, "sign-in-tried", None
    if not serial or rollout_note is None or not rr._start_unattended(rollout_note):
        return None, "sign-in", None
    if rr._sign_in_server(pre.group("ns")) not in rr._launch_servers(note):
        return None, "sign-in-undeclared", launch_line(rr, pre.group("ns"))
    return "sign-in", "sign-in", None


def route_of(rr, gi, source, note, *, slug=None, gates=(), tasks_dir=None, rollout_note=None, serial=False,
             felt=None, tasked=None):
    """p72-1 (ADR 0090 § p72-1): the route a stop rules 1 and 2 call his may take first, else None. A gate item reads
    its task's (gate_route, over all its pending `gates`); a set-aside reads `sign-in` in state A (sign_in_state: set
    aside on a preflight sign-in, a chain with `start: unattended`, its server declared in `## Launch`, never spent);
    a Felt check reads `felt` when `open` (felt) on a note that is not a carried fix, unless the agent's task it was left
    to (`tasked`, felt_task's) has ended with it still open (p72-9: the route is spent). ROUTES holds every route."""
    if source == "gate":
        return gate_route(rr, gi, tasks_dir, slug, note, gates)
    if source == "set-aside":
        reason = set_aside_reason(rr, note)
        pre = PREFLIGHT_SIGN_IN_RE.match(reason)
        return sign_in_state(rr, note, rollout_note, reason, pre, serial)[0] if pre else None
    if source == "felt-check":
        spent = tasked is not None and tasked["reason"] is not None
        return "felt" if felt == "open" and note is not None and not rr._carried_fix(note) and not spent else None
    return None


def agent_task(rr, slug, index):
    """The one open or ended rule of a task an agent makes a Felt check in (p72-9, ADR 0090 § p72-9), read live:
    (unit, reason), `unit` the note it resolves to (rr._fold_unit over the walk `index`) as its note is spelt, `reason`
    None while it is open (CHECK_TASK_OPEN), else how it ended (CHECK_TASK_ENDED's key): not found, dropped or a dead
    tombstone, landed, taken out for a ruling (taken_out_next, `rewrite` aside), parked, or any other status (blocked,
    plan- or review-blocked). felt_task reads it, and reconcile-rollout.py's `stops-record --act tasked --waits-on`."""
    unit, entry, _folded = rr._fold_unit(slug, index)
    if entry is None:
        return unit, "missing"
    unit, note, st = entry[0].stem, entry[1], rr._status(entry[1])
    if st in ("dropped", "merged"):
        return unit, "dropped"
    if rr._landed(note):
        return unit, "landed"
    if taken_out_next(rr, note) not in (None, rr.TAKEN_OUT_REWRITE):
        return unit, "taken-out"
    return unit, None if st in CHECK_TASK_OPEN else "parked" if st == "parked" else "stopped"


def felt_task(rr, note, index):
    """The agent's task a note's open Felt check waits on (p72-9), or None when its check is not open, is a carried
    fix's (his proof), or the Stops pass left it to none: {task (the slug as its entry names it), reason (agent_task's:
    None while it is open)}. The one copy of the rule: needs-you reads it, and reconcile-rollout.py's `felt-check
    --list`. It is read from the newest of the note's `## Stops pass` entries for the check's key whose word is one of
    FELT_ACTS, the entries read whole, of any age, as attributes (CLAUDE.md's review rule): a `tasked` one opens
    `[[<task>]]`, and one that names no task reads ended (`task` None), so it never hides the check. An entry stamped
    before the open line stands for an earlier check and is not read (apply_marks' rule: an equal or an unparseable
    stamp keeps it)."""
    st = rr._felt_state(note)
    if st is None or st["state"] != "open" or rr._carried_fix(note):
        return None
    key = stop_key(rr, "felt-check", st["text"])
    last = next((e for e in reversed(pass_entries(rr, note, "felt-check")) if e["key"] == key and
                 e["word"] in FELT_ACTS), None)
    if last is None or last["word"] != "tasked":
        return None
    at, since = rr._parse_ts(last["at"]), rr._parse_ts(st["stamp"])
    if at is not None and since is not None and at < since:
        return None
    m = CHECK_TASK_RE.match(last["proposal"] or "")
    task = rr._wikilink_slug(m.group(1)) if m else None
    if not task:
        return {"task": None, "reason": "unnamed"}
    return {"task": task, "reason": agent_task(rr, task, index)[1]}


def leg_soft(rr, warns):
    """leg.py for a serial set-aside's since, loaded fail soft and tried once per run: None, with one WARN, when it will
    not load (load_leg's die included), so the row's since reads its block stamp."""
    if not LEG_SOFT:
        try:
            LEG_SOFT.append(load_leg(rr))
        except (Exception, SystemExit) as e:  # noqa: BLE001 — an unloadable leg.py costs a since, never the list
            LEG_SOFT.append(None)
            warns.append(f"WARN: leg.py will not load ({type(e).__name__}: {e}): a serial set-aside's since reads its "
                         "block stamp")
    return LEG_SOFT[0]


def leg_aside(rr, log, task, status):
    """The serial standing rule (the module docstring's *Since*): the stamp, as UTC `Z`, of the task's latest Leg log
    `set aside` line in write order with no later `claimed` or `took` line naming the task, when its bracketed status
    is the note's `status`; else None (no such line, one spent, or one that no longer matches the note)."""
    want, last = str(task).casefold(), None
    for e in log or ():
        if (e.get("slug") or "").casefold() != want:
            continue
        if e["kind"] == "set aside":
            last = e
        elif e["kind"] in ("claimed", "took"):
            last = None
    m = LEG_ASIDE_RE.match(last["rest"]) if last is not None else None
    if m is None or m.group(1).strip().casefold() != str(status or "").casefold():
        return None
    return stamp_z(rr, last["stamp"])


def record_aside(rr, lines, task, gate):
    """The parallel standing rule (the module docstring's *Since*): the ts, as UTC `Z`, of the task's latest Run record
    `set-aside` line by ts (file order on a tie, names case-folded) with no `handed-back`, `slot-taken` or `lane-taken`
    line for the task after it, whose stage is `gate` for a gate item (`gate` true) and any other for a set-aside;
    else None. A line whose ts is naive or missing is not read."""
    want, read = str(task).casefold(), []
    for i, d in enumerate(lines or ()):
        t, kind = d.get("task"), d.get("kind")
        if not isinstance(t, str) or t.casefold() != want or kind not in ("set-aside",) + RECORD_SPENDS:
            continue
        ts = rr._rec_ts(d)
        if ts is not None:
            read.append((ts, i, d))
    last = None
    for _ts, _i, d in sorted(read, key=lambda x: (x[0], x[1])):
        last = (_ts, d) if d.get("kind") == "set-aside" else None
    if last is None or (last[1].get("stage") == "gate") != gate:
        return None
    return rr._utc_z(last[0])


def merge_hold_since(rr, lines, task):
    """An open merge hold's since: the ts, as UTC `Z`, of the `hold-started` (hold merge) line that opened it, the Run
    record replayed in file order as _record_state pairs it (a merge `hold-ended`, a `lane-freed` or the task's
    from-file `carried` line ends it; a second start while it is open is the same hold); else None."""
    want, start = str(task).casefold(), None
    for d in lines or ():
        t, kind = d.get("task"), d.get("kind")
        if not isinstance(t, str) or t.casefold() != want:
            continue
        if kind == "hold-started" and d.get("hold") == "merge":
            start = start or d
        elif (kind == "hold-ended" and d.get("hold") == "merge") or kind == "lane-freed" or \
                (kind == "carried" and d.get("rollout") == d.get("from")):
            start = None
    ts = rr._rec_ts(start) if start is not None else None
    return rr._utc_z(ts) if ts is not None else None


class Stamps:
    """One rollout's stamps for needs-you's `since`, each read once and only when a row needs one: a serial note's Leg
    log (leg.py's parse_log, fail soft: one WARN, then the block stamp) or a parallel one's Run record
    (rr._record_read)."""
    UNREAD = object()

    def __init__(self, rr, path, note, warns):
        self.rr, self.path, self.note, self.warns = rr, path, note, warns
        self._log = self._lines = Stamps.UNREAD

    def log(self):
        if self._log is Stamps.UNREAD:
            self._log, leg = None, leg_soft(self.rr, self.warns)
            if leg is not None:
                try:
                    self._log = leg.parse_log(self.note)
                except (Exception, SystemExit) as e:  # noqa: BLE001 — one rollout's log costs its since, never the list
                    self.warns.append(f"WARN: {self.path.stem}: its Leg log cannot be read ({type(e).__name__}: {e}): "
                                      "a set-aside's since reads its block stamp")
        return self._log

    def lines(self):
        if self._lines is Stamps.UNREAD:
            self._lines = self.rr._record_read(self.path.stem)
        return self._lines

    def aside(self, task, note, serial, gate):
        """A gate's or a set-aside's since: its standing line (leg_aside or record_aside), else its block stamp
        (rr._block_stamp), else None."""
        since = leg_aside(self.rr, self.log(), task, self.rr._status(note)) if serial else \
            record_aside(self.rr, self.lines(), task, gate)
        return since or stamp_z(self.rr, self.rr._block_stamp(note))


def aside_why(rr, note, at, name, reason, pre, question, sign_why="sign-in"):
    """A set-aside's `why`: a preflight's sign-in (`pre`, PREFLIGHT_SIGN_IN_RE's match), its sentence `sign_why`
    (sign_in_state's key, p72-1: `sign-in` by default), else where it stopped and the first cause that matches (its
    work in a place its chain cannot write to, a `question` it left, none)."""
    if pre is not None:
        return why_of(sign_why, task=name, tool=tool_name(pre.group("ns")))
    st = rr._status(note)
    where = ASIDE_WHERE[st] if st in ("plan-blocked", "review-blocked") else \
        ASIDE_WHERE["integration" if at == "integration" else None]
    cause = "elsewhere" if ELSEWHERE_RE.match(reason) else "question" if question else None
    return why_of("aside", task=name, where=where, cause=ASIDE_CAUSE[cause])


class StandingRead:
    """approve-gates --standing's spend reading (_approve_standing), read-only: never a lock, a ledger line or a save.
    asks() is None when the standing approval would sign the gate, else its ASK why. The month's standing approvals are
    _StandingLedger's sum for the gate's rollout note (on --dry-run, so unlocked) on the month line of the limit the
    gate resolves (_month_line_key, p48-2: a task stamp's line is that task's own, keyed by its note's slug), plus every
    spend this read already let through on that line, as one approve-gates call adds its own."""

    def __init__(self, rr, tasks_dir, now):
        self.rr, self.gi, self.tasks_dir = rr, rr._gated(), tasks_dir
        self.month = now.astimezone().strftime("%Y-%m")
        self.ledgers, self.added = {}, {}

    def asks(self, note, rollout_path, rollout_note, gate):
        rr, gi = self.rr, self.gi
        limit, err = rr._standing_limit(note, rollout_note)
        if err:
            return err
        verdict = gi.covered(gate, limit["value"])
        if note.has_heading(rr.GATE_BOUNCE_SECTION):
            return rr._bounce_why(verdict, gi)
        if not verdict["covered"]:
            return rr._ask_why(verdict, limit, gi)
        approved = {rr._norm_gate(line) for line in note.section_text(rr.APPROVED_GATES_SECTION).split("\n")
                    if line.strip()}
        if rr._norm_gate(gate) in approved:
            return None
        ledger = self.ledgers.get(rollout_path)
        if ledger is None:
            ledger = self.ledgers[rollout_path] = rr._StandingLedger(self.tasks_dir, rollout_path, self.month, True)
        line_key = rr._month_line_key(limit["source"], note.path.stem, os.path.realpath(str(rollout_path)))
        spent, why = ledger.spent(line_key)
        if why:
            return why
        total = spent + self.added.get(line_key, 0) + verdict["usd"]
        if total > limit["value"]:
            return rr._month_why(self.month, total, limit, gi)
        self.added[line_key] = self.added.get(line_key, 0) + verdict["usd"]
        return None


def set_aside_reason(rr, note) -> str:
    """A set-aside's reason: the first non-empty line of its status's latest block (`## Blocker diagnosis` for a status
    with no section of its own), as leg.py needs_you reads it."""
    text = note.latest_run_text(rr.BLOCKED_SECTIONS.get(rr._status(note), BLOCKER_SECTION))
    return next((line.strip() for line in text.split("\n") if line.strip()), "")


def needs_you_item(kind, source, rollout, project, task, text, act, detail=None, *, owner="system", since=None, why):
    """One needs-you item: the eight keys of p48-1, then p71-3's owner, since, why and proposal (apply_marks sets a
    standing mark's; None until then)."""
    return {"kind": kind, "source": source, "rollout": rollout, "project": project, "task": task, "text": text,
            "act": act, "detail": detail or None, "owner": owner, "since": since, "why": why, "proposal": None}


MERGE_HOLD_ACT = "go ahead or decline the merge"


def rollout_needs(rr, gh_bin, tasks_dir, path, note, now, standing, memo, warns, held=False):
    """One live rollout's needs-you items: its gates, its set-asides only a person moves on, and its holds that wait on
    him (the module docstring's `needs-you`), each with its owner, since and why. `gh_bin` None reads no `hold_until`
    (no gh call), and `held` no gate or set-aside of a parallel rollout (no standing read, no lead-integrate.py, no git
    for a bare-number `pr:`): both are `waiting`'s held-on read, whose pool never takes those stops (its rule 3)."""
    try:
        linked, _index = rr._scan(path, tasks_dir)
    except OSError as e:
        # _scan raises on the first unreadable note anywhere under the tasks dir, Archive included, not only this
        # rollout's: whether it is one of this rollout's tasks cannot be read, so none of its items is listed
        warns.append(f"WARN: {path.stem}: a note under the tasks dir cannot be read ({e}): its items are not listed")
        return []
    slug, serial = path.stem, rr._shape(note) == "serial"
    label, root = project_label(rr, note), rr._project_root(note)
    gi = standing.gi
    stamps = Stamps(rr, path, note, warns)
    out = []

    def project(t):
        return project_label(rr, t) if t.get_list("projects") else label

    takes_out = None   # rr._engine_reads_take_out, read once a parallel set-aside needs its Human fix
    for tp, t in [] if held and not serial else sorted(linked, key=lambda e: e[0].stem.lower()):
        state, at = rr._queue_state(t)
        if state != "set-aside":
            if serial and state == "running" and handed_key(rr, t) is not None:
                # p72-1 state B: handed back by the Stops pass and unclaimed, still a stop on the sign-in route
                reason = set_aside_reason(rr, t)
                pre = PREFLIGHT_SIGN_IN_RE.match(reason)
                item = needs_you_item("sign-in", "set-aside", slug, project(t), tp.stem, reason, HANDED_ACT,
                                      since=stamp_z(rr, rr._scalar(t.get(rr.HANDED_BACK_KEY))),
                                      why=why_of("sign-in-handed", task=plain_name(tp.stem, t),
                                                 tool=tool_name(pre.group("ns") if pre else "")))
                item["route"] = "sign-in"
                out.append(item)
            continue
        name = plain_name(tp.stem, t)
        if at == "gate":
            # approve-gates' own read of the section: with no gate it refuses (`nothing to sign off`), so only he
            # moves the task on, and it is one item, fail closed
            gates = [re.sub(r"^[-*]\s+", "", line.strip())
                     for line in t.section_text(rr.GATE_PENDING_SECTION).split("\n") if line.strip()]
            since = stamps.aside(tp.stem, t, serial, True)
            if not gates:
                out.append(needs_you_item("irreversible", "gate", slug, project(t), tp.stem,
                                          f"gate-pending, but its {rr.GATE_PENDING_SECTION} lists no gate",
                                          "sign off gated input", "approve-gates has nothing to sign off: list its "
                                          "gates there, or hand it back", since=since,
                                          why=why_of("gate-none", task=name)))
            route = route_of(rr, gi, "gate", t, slug=tp.stem, gates=gates, tasks_dir=tasks_dir)
            # p72-2: sign-ruling's own reading of the task, so an item the Stops pass cannot sign is his
            refusal, settled = rr._pass_refusal(gi, tasks_dir, tp.stem, t, gates) if route is None and gates \
                else (None, {})
            for gate in gates:
                kind = gi.gate_kind(gate)
                why = standing.asks(t, path, note, gate) if kind == "spend" else None
                if kind == "spend" and why is None:
                    continue   # the standing approval signs it: it never needs him
                if kind != "spend":
                    traced = settled.get(rr._pass_mark_key("gate", gate))
                    why = refusal["detail"] if refusal is not None and refusal["gate"] == gate else \
                        "settled: " + "; ".join(f"{x['change']} ([[{x['task']}]] {x['section']} {x['date']})"
                                                for x in traced) if traced else None
                kind = kind if kind in GATE_KINDS else "irreversible"
                owner, waits = owner_of(gi, "gate", kind, [(kind, gate)], route=route, refusal=refusal)
                item = needs_you_item(kind, "gate", slug, project(t), tp.stem, gate, "sign off gated input", why,
                                      owner=owner, since=since, why=why_of("gate", task=name, waits=waits))
                if route is not None:
                    item["route"] = route
                out.append(item)
            continue
        reason = set_aside_reason(rr, t)
        pre = PREFLIGHT_SIGN_IN_RE.match(reason)
        kind = "sign-in" if pre else "hands-on"
        route, sign_why, launch = sign_in_state(rr, t, note, reason, pre, serial) if pre else (None, "sign-in", None)
        owner = owner_of(gi, "set-aside", kind, route=route)[0]
        if serial:
            question = rr.needs_human(t)
            # an undeclared sign-in row's detail opens with the Launch line to add, its question after it (p72-1)
            detail = "\n".join(x for x in (launch, question) if x) or None
            item = needs_you_item(kind, "set-aside", slug, project(t), tp.stem, reason or f"set aside "
                                  f"({rr._status(t)})", "hand back or defer", detail, owner=owner,
                                  since=stamps.aside(tp.stem, t, True, False),
                                  why=aside_why(rr, t, at, name, reason, pre, bool(question), sign_why))
            if route is not None:
                item["route"] = route
            out.append(item)
            continue
        li = load_li(rr)
        if takes_out is None:
            takes_out = rr._engine_reads_take_out(path, note, tasks_dir)[0]
        # the lead's `inputs --repo <Project root>`, as reconcile-rollout.py auto-retry reads it; on an engine from
        # before p39-14 a spent budget is that engine's H9 or H10, never an Overtime run or a take-out its lead lacks
        inp = li.task_inputs(tp, t, repo=str(root) if root is not None else None)
        fix = li.auto_retry_verdict(tp, t, inp, note, now, engine_takes_out=takes_out)["humanFix"]
        if fix is None:
            continue   # the lead's own re-entry: a retry, a cool-down, a seeded revise, an Overtime run, a take-out
        text = reason or fix["detail"] or f"set aside {fix['label']}"
        out.append(needs_you_item(kind, "set-aside", slug, project(t), tp.stem, text, fix["act"],
                                  fix["detail"] if fix["detail"] != text else None, owner=owner,
                                  since=stamps.aside(tp.stem, t, False, False),
                                  why=aside_why(rr, t, at, name, reason, pre, fix["act"] == "answer the question",
                                                sign_why)))
    if serial:
        return out
    holds = []
    if gh_bin is not None:
        ro_hold = rr._hold_until(note, root)
        if ro_hold is not None:
            holds.append((slug, "rollout", ro_hold))
        for tp, t in sorted(linked, key=lambda e: e[0].stem.lower()):
            if rr._queue_state(t)[0] in UNLANDED:
                h = rr._hold_until(t, root)
                if h is not None:
                    holds.append((tp.stem, "task", h))
    notes = {tp.stem: t for tp, t in linked}
    for entry, reason in rr._resolve_holds(gh_bin, holds, memo) if holds else []:
        if not entry["held"] or entry["waits"] != "you":
            continue
        task = entry["note"] if entry["scope"] == "task" else None
        name = plain_name(task, notes[task]) if task else rollout_name(rr, slug, note)
        out.append(needs_you_item("hands-on", "hold", slug, project(notes[task]) if task else label, task, reason,
                                  f"remove or fix hold_until on [[{entry['note']}]]", entry["url"] or entry["error"],
                                  why=why_of("hold-until", name=name)))
    record = rr._record_state(slug)
    for hold, task in sorted((record or {}).get("holds", ()), key=lambda h: (str(h[0]), str(h[1]))):
        if hold != "merge":
            continue
        t = rr._walk_of(tasks_dir).index.get(str(task).lower())
        pr = rr._pr(t[1]) if t else ""
        out.append(needs_you_item("hands-on", "hold", slug, project(t[1]) if t else label, t[0].stem if t else task,
                                  "merge hold: awaiting your go-ahead" + (f" ({pr})" if pr else ""), MERGE_HOLD_ACT,
                                  since=merge_hold_since(rr, stamps.lines(), task),
                                  why=why_of("hold-merge", task=plain_name(t[0].stem, t[1]) if t else
                                             plain_name(task, None))))
    item = hand_over_item(rr, path, note, label, now, warns)
    if item is not None:
        out.append(item)
    return out


def rollout_items(rr, tasks_dir, live, now, gh_bin, warns, held=False):
    """Every live rollout's items (rollout_needs), the rollouts in case-folded slug order, through one StandingRead and
    one gh memo: `needs-you`'s first part, and (`held`, no gh) the pass `waiting`'s held-on read pools from."""
    standing, memo, items = StandingRead(rr, tasks_dir, now), {}, []
    for path, note in sorted(live, key=lambda e: e[0].stem.lower()):
        items += rollout_needs(rr, gh_bin, tasks_dir, path, note, now, standing, memo, warns, held)
    return items


def home_of(item, index):
    """A stop's home (the module docstring's *The mark*): the walk entry (path, Note) of the first of its task and its
    rollout that the walk `index` finds, else None. apply_marks reads a mark there, and `stops` and the Stops pass's
    recording verbs (reconcile-rollout.py _stops_act) write and read one there: its one copy."""
    for slug in (item["task"], item["rollout"]):
        home = index.get(slug.lower()) if slug else None
        if home is not None:
            return home
    return None


def apply_marks(rr, items, index):
    """Rule 3 of the owner rule (the module docstring's *The mark*): each item whose home note (home_of: its task's
    note, else its rollout's, through the walk `index`) holds a standing `his` mark for it ((source,
    rr._pass_mark_key(source, text)), the latest entry deciding) is his, with the mark's proposal. A mark stamped
    earlier than the item's since (both parsed; a bare date reads as that day's start, local) stands for an earlier
    stop and is not read; an equal stamp, an unparseable one or a null since keeps it. In place; returns items."""
    read = {}
    for item in items:
        home = home_of(item, index)
        if home is None:
            continue
        key = str(home[0])
        if key not in read:
            read[key] = rr._pass_marks(home[1])
        mark = read[key].get((item["source"], rr._pass_mark_key(item["source"], item["text"])))
        if mark is None or mark["word"] != "his":
            continue
        at, since = rr._parse_ts(mark["at"]), rr._parse_ts(item["since"]) if item["since"] else None
        if at is not None and since is not None and at < since:
            continue   # stale: written for a stop that has since cleared and come back
        item["owner"], item["proposal"] = "his", mark["proposal"]
    return items


def held_reading(rr, tasks_dir, now, holders, serials, legs, tasks, live):
    """`waiting`'s held-on read (the module docstring's `waiting` *Held*): {case-folded slug of each passed-over row:
    (held_on, held_since)}. Each holder H in a row's `holders` (listed_chains') gives stops to a pool by the first rule
    that fits: H working (in `legs` or `tasks`) gives none; a serial chain whose hold reads gives the stops of the rows
    that hold the place its line names (serial_pool, by the rule the listed chain reads its holders by: the whole cell
    for one on an engine from before p71-2, legacy_engine with ASIDE_HOLD_PROBE); a parallel rollout gives its merge
    holds and its hand-over item; anything else none. The stops are the needs-you pass's own (rollout_items with no gh
    and `held`, so no parallel gate or set-aside is read; marks applied), run once and only when some holder is not
    working; its WARNs are dropped (`needs-you` prints them). held_on_of reads the pool."""
    working = {x.casefold() for x in legs} | {x.casefold() for x in tasks}
    # each passed-over row's holders, and whether it reads them by the rule before p71-2 (chain_hold's engineStamp)
    passed = [(slug, held, legacy_engine(rr._scalar(chain.note.get("engine_snapshot")) or None, ASIDE_HOLD_PROBE,
                                         "p71-2") is not None)
              for _k, slug, held, _restart, _ctx, chain in holders if held]
    out = {slug.casefold(): ("system", None) for slug, _held, _old in passed}
    if all(h.casefold() in working for _slug, held, _old in passed for h in held):
        return out
    items = apply_marks(rr, rollout_items(rr, tasks_dir, live, now, None, [], held=True), rr._walk_of(tasks_dir).index)
    by_serial = {x["slug"].casefold(): x for x in serials}
    for slug, held, old in passed:
        pool = []
        for h, line in held.items():
            k = h.casefold()
            if k in working:
                continue
            if k in by_serial:
                pool += serial_pool(rr, tasks_dir, now, by_serial[k], line, items, old)
                continue
            pool += [(i["owner"], i["since"]) for i in items if (i["rollout"] or "").casefold() == k and
                     (i["source"] == "hand-over" or (i["source"] == "hold" and i["act"] == MERGE_HOLD_ACT))]
        out[slug.casefold()] = held_on_of(rr, pool)
    return out


def serial_pool(rr, tasks_dir, now, s, line, items, old=False):
    """A serial holder's pool [(owner, since)] for one passed-over row: the place its `line` names (HELD_TOKEN_RE), the
    rows of `s` (serial_notes' entry) whose `holds` list it (both sides through SC.parse_token), and each row of `s`
    one of those waits on (its `waits`, followed with a seen set); then their `gate` and `set-aside` items, and the
    standing named-wait line (leg_aside: `set aside [[row]] (open)`, read as the system's) of each such row `waits`
    still names. `old` (the listed chain runs an engine from before p71-2, so it reads each row of `s` by its whole
    cell, serial_waits' old_cells): a row holds the place when its `holds` or its whole cell (`surfaces`) lists it, so
    a set-aside row that holds nothing now still holds what that reader reads. None for an unreadable chain, a line
    that names no token, or a token no row holds."""
    m = HELD_TOKEN_RE.match(line)
    if m is None or not s.get("rows"):
        return []
    try:
        tok = SC.parse_token(m.group(1))
    except ValueError:
        return []

    def holds(r):
        for x in [*(r.get("holds") or ()), *((r.get("surfaces") or ()) if old else ())]:
            try:
                if SC.parse_token(x) == tok:
                    return True
            except ValueError:
                continue
        return False

    mine = {r["slug"].casefold() for r in s["rows"]}
    rows = {r["slug"].casefold() for r in s["rows"] if holds(r)}
    todo = list(rows)
    while todo:
        cur = todo.pop()
        for w in s.get("waits") or ():
            on = (w.get("on") or "").casefold()
            if (w.get("row") or "").casefold() == cur and on in mine and on not in rows:
                rows.add(on)
                todo.append(on)
    k = s["slug"].casefold()
    pool = [(i["owner"], i["since"]) for i in items if (i["rollout"] or "").casefold() == k and
            i["source"] in ("gate", "set-aside") and (i["task"] or "").casefold() in rows]
    named = rows & {(w.get("row") or "").casefold() for w in s.get("waits") or ()}
    if named:
        _ctx, chain, _read, _why = chain_read_of(rr, tasks_dir / f"{s['slug']}.md", tasks_dir, now)
        for r in chain.rows if chain is not None else ():
            if r.slug.casefold() in named and r.note is not None:
                since = leg_aside(rr, chain.log, r.slug, rr._status(r.note))
                if since:
                    pool.append(("system", since))
    return pool


def held_on_of(rr, pool):
    """(held_on, held_since) of a pool [(owner, since)]: `him` when any stop is his, else `system`; held_since the
    earliest readable since among the stops that decide it (the his stops when `him`, else all), else None."""
    his = [since for owner, since in pool if owner == "his"]
    read = sorted((ts, x) for ts, x in ((rr._parse_ts(x), x) for x in (his if his else [x for _o, x in pool]) if x)
                  if ts is not None)
    return ("him" if his else "system"), (read[0][1] if read else None)


def hand_over_item(rr, path, note, label, now, warns):
    """`needs-you`'s hand-over item (p55-5; the module docstring's `needs-you`): a handed-over note no fresh lead has
    opened, at once when its finish is manual, else once its `paused:` is HAND_OVER_UNOPENED_MINUTES old; else None."""
    ho, unopened = handed_over_unopened(rr, path, note, warns)
    if not unopened:
        return None
    stamp = rr._scalar(note.get("paused"))
    t0 = rr._parse_ts(stamp)
    mins = int((now - t0).total_seconds() // 60) if t0 is not None else None
    finish = ho["finish"] if ho is not None else None
    if finish != "manual" and (mins is None or mins < rr.HAND_OVER_UNOPENED_MINUTES):
        return None
    gated = " --gated" if ho is not None and ho["gated"] else ""
    detail = ("manual" if finish == "manual" else f"listed on the Waiting list, unopened for {mins} min"
              if finish == "listed" else "drained, never handed")
    return needs_you_item("hands-on", "hand-over", path.stem, label, None,
                          f"lead handed over at {stamp} ({ho['cause'] if ho is not None else 'its cause unlogged'}): "
                          "no fresh lead yet",
                          f"start a fresh lead in a new session: /thread:execute [[{path.stem}]]{gated}", detail,
                          since=stamp_z(rr, t0), why=why_of("hand-over", rollout=rollout_name(rr, path.stem, note)))


def taken_out_next(rr, note):
    """A task's `taken_out_next` marker (p39-21, ADR 0070 d6), lower-cased, or None. Every reader keeps one rule:
    None joins, `rewrite` waits on a Shaping session's rewrite, and any other value is his (needs-you lists it, the
    Pickup sweep leaves it, backlog-orient.py sweep freezes it `needs you`, estate-rank.py skips it `needs you`)."""
    return rr._scalar(note.get(rr.TAKEN_OUT_NEXT_KEY)).lower() or None


FILED_BY_HIM = "lachy"
# Printed inside `awaited`'s `(…)` and read back by its held form, so it holds no bracket and no `;`.
FILED_WHY = "you filed it, so it waits until you pick this project up"


def filed_by_him(rr, note) -> bool:
    """Whether he filed the task himself (p83-1, Chorus ADR 0129 rulings 27 to 30): `filed_by:` reads exactly `lachy`,
    quotes and case dropped. Every reader keeps one rule: no pass starts, batches, parks, merges or drops it until he
    agrees to its place (the Pickup sweep and `awaited` leave it, backlog-orient.py sweep freezes it `filed by you`,
    estate-rank.py asks him, reconcile-rollout.py's _stops_refuse refuses the Stops pass's park), and estate-dispatch.py
    place then takes the line off. Any other value is no marker."""
    return rr._scalar(note.get("filed_by")).lower() == FILED_BY_HIM


def take_out_item(rr, walk, path, note):
    """His row for a task taken out three or more times (p39-21, ADR 0070 d6): every take-out's diagnosis, from the
    rollouts `taken_out_of` names (archived ones too), and a recommendation."""
    history = rr._take_out_history(path.stem, note, walk.index)
    times = rr._scalar(note.get(rr.TAKEN_OUT_KEY)) or len(history)
    parts = [f"[[{h['rollout']}]]" + (f" at {h['stage']}" if h["stage"] else "") + f": {h['diagnosis']}"
             for h in history]
    text = f"taken out {times} times: " + ("; ".join(parts) if parts else "no take-out recorded in taken_out_of")
    ats = [ts for ts in (rr._parse_ts(h["at"]) for h in history if h["at"]) if ts is not None]
    return needs_you_item("hands-on", "take-out", history[-1]["rollout"] if history else None, project_label(rr, note),
                          path.stem, text, TAKE_OUT_ACT, rr._take_out_recommendation(history),
                          since=stamp_z(rr, max(ats)) if ats else None,
                          why=why_of("take-out", task=plain_name(path.stem, note),
                                     times=f"{times} times" if str(times).isdigit() else "more than once"))


def unsigned_hold_of(rr, gi, note):
    """The gates that still hold a task's serial row (gated_inputs.py's unsigned_hold over its own note): the test
    serial-chains.py plan applies, so needs-you never prints the steer act for a row plan would leave out again."""
    return gi.unsigned_hold(note.section_text(rr.GATE_PENDING_SECTION), note.section_text(rr.APPROVED_GATES_SECTION),
                            note.section_text(LEFT_OUT_SECTION), rr._norm_gate)


def hands_on_of(gi, note):
    """The hands-on steps that still hold a task's row (gated_inputs.py's hands_on_hold over its own note, p67-2): the
    test serial-chains.py plan applies to its record."""
    return gi.hands_on_hold(note.section_text(LEFT_OUT_SECTION), note.section_text(gi.DONE_SECTION))


def step_waiting(rr, walk, slugs):
    """The plain names of what waits on a held row (the `left-out-step-waiting` why's {waiting}): at most
    STEP_WAITING_MAX, then ` and <n> more`; the last two joined by ` and `."""
    names = [plain_name(d, (walk.index.get(d.lower()) or (None, None))[1]) for d in slugs]
    if len(names) > STEP_WAITING_MAX:
        return ", ".join(names[:STEP_WAITING_MAX]) + f" and {len(names) - STEP_WAITING_MAX} more"
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + f" and {names[-1]}"


def left_out_item(rr, gi, walk, path, note, entries, waiting=None):
    """His row for a task schedule left out (p48-1, p56-3, p67-2): the first state of the module docstring's left-out
    rule that holds, read from its own record and, for a dependant's gate or step line, the record of the row it names.
    `waiting` is needs_reading's {case-folded row: [the dependants whose latest entry names it by its step remedy]}. Its
    since is the earliest dated entry (gated_inputs.py's entry_date), a bare date."""
    slug, label = path.stem, project_label(rr, note)
    latest = re.sub(r"^(?:[-*+]|\d+[.)])\s+", "", entries[-1])
    dates = sorted(d for d in (gi.entry_date(e) for e in entries) if d)
    name, since = plain_name(slug, note), dates[0] if dates else None
    if SPLIT_MARK in latest:   # a row that names two checkouts, or its dependant (p67-1): the reshuffle cuts it
        m = SPLIT_DEPENDANT_RE.search(latest)
        if m:
            row = m.group("row")
            entry = walk.index.get(row.lower())
            return needs_you_item("hands-on", "left-out", None, label, slug, latest,
                                  f"cut [[{row}]] {SPLIT_MARK} (/thread:orient), then /thread:orient --steer",
                                  since=since, why=why_of("left-out-split-row", task=name,
                                                          row=plain_name(row, entry[1] if entry else None)))
        return needs_you_item("hands-on", "left-out", None, label, slug, latest,
                              f"cut it {SPLIT_MARK} (/thread:orient), then /thread:orient --steer", since=since,
                              why=why_of("left-out-split", task=name))
    hold = unsigned_hold_of(rr, gi, note)
    if hold:
        owner, waits = owner_of(gi, "left-out", hold[0]["kind"], [(r["kind"], r["gate"]) for r in hold])
        return needs_you_item(hold[0]["kind"], "left-out", None, label, slug, gi.gate_line(slug, [r["gate"] for r in hold]),
                              f"approve the gate: /thread:schedule --tasks {slug} asks it", owner=owner, since=since,
                              why=why_of("left-out-gate", task=name, waits=waits))
    row = gi.dependant_row(latest)
    if row is not None:
        entry = walk.index.get(row.lower())
        row_hold = unsigned_hold_of(rr, gi, entry[1]) if entry is not None else []
        if row_hold:
            owner, waits = owner_of(gi, "left-out", row_hold[0]["kind"], [(r["kind"], r["gate"]) for r in row_hold])
            return needs_you_item(row_hold[0]["kind"], "left-out", None, label, slug, latest,
                                  f"approve [[{row}]]'s gate: /thread:schedule --tasks {row} asks it; then /thread:orient "
                                  "--steer", owner=owner, since=since,
                                  why=why_of("left-out-row", task=name, row=plain_name(row, entry[1]), waits=waits))
    steps = hands_on_of(gi, note)
    if steps:   # (3a) a step only his hands can do holds its own row (p67-2)
        deps = (waiting or {}).get(slug.lower(), [])
        detail = "\n".join([f"step: {r['step']}" for r in steps]
                           + ([f"waiting on it: {', '.join(f'[[{d}]]' for d in deps)}"] if deps else []))
        return needs_you_item("hands-on", "left-out", None, label, slug, gi.step_line(slug, [r["step"] for r in steps]),
                              STEP_ACT, detail, owner="his", since=since,
                              why=why_of("left-out-step-waiting", task=name, waiting=step_waiting(rr, walk, deps))
                              if deps else why_of("left-out-step", task=name))
    step_row = gi.step_dependant_row(latest)
    if step_row is not None:   # (3b) its latest entry names a row a step still holds
        entry = walk.index.get(step_row.lower())
        if entry is not None and hands_on_of(gi, entry[1]):
            return needs_you_item("hands-on", "left-out", None, label, slug, latest,
                                  STEP_ROW_ACT.format(row=step_row), owner="his", since=since,
                                  why=why_of("left-out-step-row", task=name, row=plain_name(step_row, entry[1])))
    sign_in = dict(owner="his", since=since, why=why_of("left-out-sign-in", task=name))
    stepped = step_row is not None or gi.read_step_line(latest) is not None
    if row is not None or gi.read_gate_line(latest) is not None or stepped:
        if "sign in to" in latest:
            return needs_you_item("sign-in", "left-out", None, label, slug, latest, "sign in, then /thread:orient --steer",
                                  **sign_in)
        if stepped:   # (5) freed: his Done named every step, so his project's next orient schedules it
            return needs_you_item("hands-on", "left-out", None, label, slug, latest, STEP_DONE_ACT, since=since,
                                  why=why_of("left-out-step-done", task=name))
        return needs_you_item("hands-on", "left-out", None, label, slug, latest, "/thread:orient --steer", since=since,
                              why=why_of("left-out-steer", task=name))
    return needs_you_item("sign-in", "left-out", None, label, slug, latest, "sign in, then /thread:orient --steer",
                          **sign_in)


def cmd_needs_you(args, rr) -> int:
    """`needs-you` (p48-1): every open needs-you item across every rollout, one JSON line (the module docstring)."""
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    warns = []
    items, _walk = needs_reading(rr, tasks_dir, now_of(args), args.gh_bin, warns)
    his = sum(i["owner"] == "his" for i in items)
    warns = list(dict.fromkeys(warns))
    for w in warns:
        print(w, file=sys.stderr)
    print(json.dumps({"count": len(items), "his": his, "clearing": len(items) - his, "items": items, "warns": warns},
                     ensure_ascii=False))
    return 0


def needs_reading(rr, tasks_dir, now, gh_bin, warns):
    """The needs-you list (the module docstring's `needs-you`), its one reading: (items, the walk it read), each item
    with its owner, since, why and proposal, marks applied; `warns` gains its WARN lines. `needs-you` prints it, and
    the Stops pass reads the same items through it (`stops`, and reconcile-rollout.py's recording verbs in-process)."""
    live = [(p, n) for p, n, _w in rollout_notes(rr, tasks_dir, archive=False) if rr._status(n) not in CLOSED]
    items = rollout_items(rr, tasks_dir, live, now, gh_bin, warns)
    items += hold_cycle_items(rr, tasks_dir, live, now, warns)
    gi = rr._gated()
    walk, taken = rr._walk_of(tasks_dir), []
    for path, e in sorted(walk.errors, key=lambda x: x[0].stem.lower()):
        if path.parent == tasks_dir:   # a rollout note (rollout_notes skips it) or a left-out row, either way unread
            warns.append(f"WARN: {path.stem}: cannot be read ({e}): an item it holds is not listed")
    rows, waiting = [], {}   # the left-out tasks, then (p67-2) each held row's dependants by their step remedy
    for path, note in sorted(walk.entries, key=lambda e: e[0].stem.lower()):
        if path.parent != tasks_dir or rr._status(note) != "open" or rr._live_rollout(tasks_dir, note.get("rollout")):
            continue
        tags = tags_of(rr, note)
        if "task" not in tags or "rollout" in tags:
            continue
        entries = rr._log_entries(note.section_text(LEFT_OUT_SECTION))
        rows.append((path, note, entries))
        if entries and any(gi.STEP_TOKEN in e for e in entries):
            row = gi.step_dependant_row(entries[-1])
            if row is not None:
                waiting.setdefault(row.lower(), []).append(path.stem)
    for path, note, entries in rows:
        if entries:
            items.append(left_out_item(rr, gi, walk, path, note, entries, waiting))
        if taken_out_next(rr, note) not in (None, rr.TAKEN_OUT_REWRITE):   # the Pickup sweep's and backlog-orient's
            taken.append(take_out_item(rr, walk, path, note))
    items += taken
    # The Felt checks (p52-2): every task note, Archive included, so a check outlives its rollout; the command names this
    # tree's own reconcile-rollout.py and the tasks dir this run read.
    q = shlex.quote
    for row in sorted(rr._felt_checks(walk), key=lambda r: r["slug"].lower()):
        detail = (f"python3 -B {q(str(RR_SRC))} felt-check --task {q(row['slug'])} --tasks-dir "
                  f"{q(os.path.abspath(str(tasks_dir)))} --passed|--failed \"<what you saw>\"")
        note = walk.index.get(row["slug"].lower())
        st = rr._felt_state(note[1]) if note and row["state"] == "open" else None
        # p72-9: a check the Stops pass left to an agent's task waits on it while it is open, and is his once it ended
        tasked = felt_task(rr, note[1], walk.index) if note else None
        route = route_of(rr, gi, "felt-check", note[1] if note else None, felt=row["state"], tasked=tasked)
        name, act = plain_name(row["slug"], note[1] if note else None), FELT_ACT
        why = why_of("felt-open" if row["state"] == "open" else "felt-again", task=name)
        if tasked is not None and tasked["reason"] is None:
            act = FELT_TASK_ACT.format(task=tasked["task"])
            why = why_of("felt-tasked", task=name)
        elif tasked is not None:
            why = why_of("felt-task-ended", task=name, how=CHECK_TASK_ENDED[tasked["reason"]])
        item = needs_you_item("hands-on", "felt-check", row["rollout"] or None,
                              project_label(rr, note[1]) if note else "no project", row["slug"], row["text"], act,
                              detail, owner=owner_of(None, "felt-check", "hands-on", route=route)[0],
                              since=stamp_z(rr, st["stamp"]) if st else None, why=why)
        if route is not None:
            item["route"] = route
        if tasked is not None:
            item["agentTask"] = tasked["task"]
        items.append(item)
    items += merge_setting_items(rr, walk, tasks_dir, {p.stem.casefold() for p, _n in live})
    items += unclosed_items(rr, tasks_dir, walk, live, now, warns)
    items += sign_hold_items(rr, live, warns)
    apply_marks(rr, items, walk.index)
    return items, walk


def latest_leg_stamp(rr, chain):
    """The chain's latest Leg stamp (p72-1): the latest parsed stamp of a Leg-log line of a LEG_STAMPS kind (`began`,
    `resumed`, `closed`), never another kind (a `set aside` line wait-on writes is no Leg), else None."""
    stamps = [rr._parse_ts(e["stamp"]) for e in (chain.log if chain is not None else ()) if e["kind"] in LEG_STAMPS]
    stamps = [s for s in stamps if s is not None]
    return max(stamps) if stamps else None


# An all-done chain off the Waiting list, by waiting_listed's why: its why key (p72-1)
UNCLOSED_WHY = (("no start: unattended", "unclosed-hand"), ("a manual hand-over stands", "unclosed-hand-over"),
                ("no Leg acts next", "unclosed-silent"))


def unclosed_items(rr, tasks_dir, walk, live, now, warns):
    """needs-you's `unclosed` items (p72-1, ADR 0090 § p72-1): one per live serial chain whose counted rows are all
    `done` and that leg.py's waiting_listed leaves off the Waiting list, so no Leg runs its Complete. Never routed: his
    by rule 1. Kind `hands-on`, source `unclosed`, rollout the chain, task null, `text` `every task done, its Complete
    never ran: <waiting_listed's why>`, act `run its Complete: /thread:repair [[<chain>]]`, since its latest Leg stamp
    (latest_leg_stamp), why by UNCLOSED_WHY (`unclosed-hand`, `unclosed-hand-over`, `unclosed-silent`, else
    `unclosed-other`). No item while an open Leg or a room-stopped session stands (`its Leg session stands`), while
    the latest Leg stamp is younger than UNCLOSED_QUIET_HOURS, or when the chain reads paused, incomplete, superseded or
    live (UNCLOSED_OUT). A chain with an unlanded linked task is never read (no leg.py read); leg.py that will not load
    names none (leg_soft's one WARN)."""
    out = []
    for path, note in sorted(live, key=lambda e: e[0].stem.lower()):
        if rr._shape(note) != "serial":
            continue
        if any(rr._status(t) not in ("done", "merged", "dropped") for _p, t in walk.by_rollout.get(path.stem.lower(), ())):
            continue   # the cheap pre-test: a linked task not done yet
        leg = leg_soft(rr, warns)
        if leg is None:
            return out
        ctx, chain, read, _why = chain_read_of(rr, path, tasks_dir, now)
        if read is None or read["open_leg"] is not None or read["state"] in UNCLOSED_OUT:
            continue
        counted = chain.counted()
        if not counted or not all(r.state == "done" for r in counted):
            continue
        last = latest_leg_stamp(rr, chain)
        if last is not None and now - last < timedelta(hours=UNCLOSED_QUIET_HOURS):
            continue
        try:
            restart, why = leg.waiting_listed(ctx, chain, read, rr._Leases(now))
        except (Exception, SystemExit) as e:  # noqa: BLE001 — a chain whose listing will not read names no item
            warns.append(f"WARN: {path.stem}: its Waiting-list reading failed ({type(e).__name__}: {e}): no unclosed "
                         "item")
            continue
        if restart is not None or (why or "").startswith("its Leg session stands"):
            continue
        key = next((k for head, k in UNCLOSED_WHY if (why or "").startswith(head)), "unclosed-other")
        out.append(needs_you_item("hands-on", "unclosed", path.stem, project_label(rr, note), None,
                                  f"every task done, its Complete never ran: {why}",
                                  f"run its Complete: /thread:repair [[{path.stem}]]", owner="his",
                                  since=stamp_z(rr, last) if last is not None else None,
                                  why=why_of(key, rollout=rollout_name(rr, path.stem, note))))
    return out


def cross_chain_wait(rr, tasks_dir, live):
    """needs-you's pre-test for a hold cycle (ADR 0090 d3), over the notes it already walked: an unlanded task of a live
    serial rollout with a `depends-on:` or `blocked-by:` unit (rr._fold_unit) whose note names a different live serial
    rollout. With none, no chain is read."""
    serial = {p.stem.lower() for p, n in live if rr._shape(n) == "serial"}
    if len(serial) < 2:
        return False
    walk = rr._walk_of(tasks_dir)
    for k in serial:
        for _p, t in walk.by_rollout.get(k, ()):
            if rr._landed(t) or rr._status(t) in ("merged", "dropped"):
                continue
            for dep in rr._dep_entries(t):
                _unit, entry, _f = rr._fold_unit(dep, walk.index)
                ro = (rr._wikilink_slug(rr._scalar(entry[1].get("rollout"))) or "").lower() if entry else ""
                if ro and ro != k and ro in serial:
                    return True
    return False


def cycle_defers(rr, tasks_dir, c, stamps, now):
    """A hold cycle's remedy as commands any engine can run (needs-you's `hold-cycle` detail; the module docstring's
    words): one `→ defer …` line per dependency edge's `row` (of the edge's source chain) and `on` (of its target),
    each once, run from that chain's own engine root (`stamps` {case-folded slug: its `engine_snapshot:`}; this tree
    when unstamped), with the task's dependants (leg.py's, over the chain as this tree reads it), then the one
    `→ then: /thread:schedule --tasks …` line over all of them."""
    q, base, tree = shlex.quote, os.path.abspath(str(tasks_dir)), Path(__file__).resolve().parents[3]
    seen, lines, tasks = set(), [], []
    for e in c["edges"]:
        for slug, task in ((e["from"], e["row"]), (e["to"], e["on"])) if e["kind"] == "dep" else ():
            if (slug.lower(), task.lower()) in seen:
                continue
            seen.add((slug.lower(), task.lower()))
            path = tasks_dir / f"{slug}.md"
            _ctx, chain, _read, _why = chain_read_of(rr, path, tasks_dir, now)
            row = next((x for x in chain.rows if x.slug.lower() == task.lower()), None) if chain is not None else None
            group = [task] + ([d["slug"] for d in load_leg(rr).dependants(chain, row)] if row is not None else [])
            stamp = stamps.get(slug.lower())
            # A stamped chain's copy sits where this tree's does (RR_SRC), under its own root.
            src = Path(os.path.realpath(os.path.expanduser(stamp))) / RR_SRC.relative_to(tree) if stamp else RR_SRC
            lines.append(f"→ defer [[{task}]] from [[{slug}]]: python3 -B {q(str(src))} defer "
                         f"--tasks {q(','.join(group))} --rollout {q(os.path.abspath(str(path)))} --tasks-dir {q(base)}" + (
                             "" if row is not None else "; its dependants could not be read: add each `dependants` "
                             "entry of its row in that chain's leg.py status"))
            tasks += [t for t in group if t.lower() not in {x.lower() for x in tasks}]
    return lines + [f"→ then: /thread:schedule --tasks {','.join(tasks)}"]


def hold_cycle_items(rr, tasks_dir, live, now, warns):
    """needs-you's `hold-cycle` items (ADR 0090 d3): one per hold cycle cycle_read names, past cross_chain_wait's
    pre-test, each on its first listed member: kind `hands-on`, rollout that chain, project its note's, task the first
    dependent row (its first dependency edge's `row`: hold_cycles keeps no cycle without one), text the edges in
    words, act `break the hold cycle: /thread:repair [[<that chain>]] (defer [[<row>]] and what it depends on, then
    schedule them as one chain)`, or, when a chain of the cycle is stamped with an engine from before p71-1, whose
    /thread:repair follows prose with no hold-cycle branch, the by-hand act that points at the detail; detail the
    edges one per line, then cycle_defers' commands. Its reads WARN nowhere; a read that fails is one WARN."""
    if not cross_chain_wait(rr, tasks_dir, live):
        return []
    try:
        load_sc()
        notes = list(rollout_notes(rr, tasks_dir, archive=False))
        serials = serial_notes(rr, notes, tasks_dir, [], set(), set())
        cycles = cycle_read(rr, notes, tasks_dir, serials, warns, now=now)
    except (Exception, SystemExit) as e:  # noqa: BLE001 — a cycle read that fails names none: one WARN
        warns.append(f"WARN: the hold cycle read failed ({type(e).__name__}: {e}): no hold cycle named")
        return []
    by = {p.stem.lower(): n for p, n in live}
    stamps = {x["slug"].lower(): x.get("engineStamp") for x in serials}
    out = []
    for c in cycles:
        lm = c["listed"][0]
        row = next(e["row"] for e in c["edges"] if e["kind"] == "dep")
        words = cycle_words(c)
        note = by.get(lm.lower())
        old = [x for x in c["chains"] if legacy_engine(stamps.get(x.lower()), HOLD_CYCLE_PROBE, "p71-1") is not None]
        act = (f"break the hold cycle: /thread:repair [[{lm}]] (defer [[{row}]] and what it depends on, then schedule "
               "them as one chain)") if not old else (
            f"break the hold cycle by hand ({', '.join(f'[[{x}]]' for x in old)} {'runs' if len(old) == 1 else 'run'} "
            "an engine from before p71-1, whose /thread:repair has no hold-cycle branch): run each defer in its "
            "detail, from the engine root it names, then its /thread:schedule line, which schedules them as one chain")
        rn = rr._walk_of(tasks_dir).index.get(row.lower())
        out.append(needs_you_item("hands-on", "hold-cycle", lm, project_label(rr, note) if note is not None else
                                  "no project", row, "hold cycle: " + "; ".join(words) + ": no wait ends it", act,
                                  "\n".join(words + cycle_defers(rr, tasks_dir, c, stamps, now)),
                                  why=why_of("hold-cycle", task=plain_name(row, rn[1] if rn else None),
                                             n=len(c["chains"]))))
    return out


def sign_holds_path():
    """The Stage's published sign-in holds: ${CHORUS_STATE_DIR:-~/.local/state/chorus}/stage/sign-in-holds.json
    (Chorus's summaries.STATE_DIR and Host.sign_holds_path)."""
    base = os.environ.get("CHORUS_STATE_DIR") or os.path.join("~", ".local", "state", "chorus")
    return Path(os.path.expanduser(base)) / "stage" / "sign-in-holds.json"


def read_sign_holds(warns):
    """The Stage's published holds a needs-you item carries (p72-6): the file's `holds` entries with a slug and a code in
    SIGN_HOLD_KINDS, the first per slug (case folded), each list field its strings alone and any other field a string or
    None. A missing file is none; one that cannot be read, or is not {"holds": [...]}, is none with one WARN."""
    path = sign_holds_path()
    try:
        d = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return []
    except (OSError, ValueError) as e:   # ValueError: no JSON, or no UTF-8
        d, why = None, str(e)
    else:
        why = 'not {"holds": [...]}'
    if not isinstance(d, dict) or not isinstance(d.get("holds"), list):
        warns.append(f"WARN: the Stage's sign-in holds ({path}) cannot be read ({why}): a hold is not listed")
        return []
    out = {}
    for h in d["holds"]:
        if isinstance(h, dict) and isinstance(h.get("slug"), str) and h["slug"] and h.get("code") in SIGN_HOLD_KINDS:
            out.setdefault(h["slug"].casefold(), {
                "code": h["code"],
                **{k: [x for x in h[k] if isinstance(x, str)] if isinstance(h.get(k), list) else []
                   for k in ("servers", "signed_out", "signed_in")},
                **{k: h[k] if isinstance(h.get(k), str) and h[k] else None
                   for k in ("slug", "words", "launch", "since")}})
    return list(out.values())


def sign_hold_session(launch):
    """The Session he opens to sign in, by a hold's `launch`: an alias, a folder, or none."""
    if not launch:
        return "a Session in the chain's folder"
    return f"a Session in `{launch}`" if launch[0] in "/~" else f"a `{launch}` Session"


def listed(words, last):
    """`a`, `a <last> b`, `a, b <last> c`."""
    return words[0] if len(words) == 1 else f"{', '.join(words[:-1])} {last} {words[-1]}"


def sign_hold_how(signed_out, launch):
    """How he ends a hold's wait, for a place that shows no rows (a stop card's ask): every Login that lacks the
    sign-in, and the Session to open."""
    on = f" on {listed(signed_out, 'or')}" if signed_out else ""
    return f"Sign in{on}: open {sign_hold_session(launch)} and use its card's Sign in."


def sign_hold_items(rr, live, warns):
    """needs-you's `sign-in-hold` items (p72-6, ADR 0090 § p72-6; the module docstring): one per published hold whose
    slug names a note of `live` (case folded), in slug order; a hold on any other slug is skipped (its chain finished,
    or runs in another vault). `servers`, `signed_out`, `signed_in` and `launch` ride as the item's own keys. Its text,
    so its stop key, holds only the chain, the code and the servers: the Logins and the since may change under it."""
    notes, out = {p.stem.casefold(): (p.stem, n) for p, n in live}, []
    for h in sorted(read_sign_holds(warns), key=lambda h: h["slug"].casefold()):
        if h["slug"].casefold() not in notes:
            continue
        slug, note = notes[h["slug"].casefold()]
        code, lacking, servers = h["code"], h["signed_out"], sorted(set(h["servers"]))
        tools = list(dict.fromkeys(tool_name(s, f"`{s}`") for s in servers)) or [tool_name(None)]
        if len(tools) > SIGN_HOLD_TOOLS_MAX:
            tools[SIGN_HOLD_TOOLS_MAX:] = [f"{len(tools) - SIGN_HOLD_TOOLS_MAX} more"]
        item = needs_you_item(code, SIGN_HOLD, slug, project_label(rr, note), None,
                              f"sign-in hold on [[{slug}]]: {code}, for {', '.join(servers) or 'no named server'}",
                              SIGN_HOLD_ACTS[code], h["words"], owner=owner_of(None, SIGN_HOLD, code)[0],
                              since=stamp_z(rr, h["since"]),
                              why=why_of("hold-sign-in" if code != SIGN_HOLD_ROOM else "hold-sign-in-room" if lacking
                                         else "hold-sign-in-room-alone",
                                         rollout=rollout_name(rr, slug, note), tools=listed(tools, "and")))
        out.append({**item, **{k: h[k] for k in ("servers", "signed_out", "signed_in", "launch")}})
    return out


def merge_setting_items(rr, walk, tasks_dir, live):
    """needs-you's `merge-setting` items (p47-16, ADR 0080 d5): one per open or unconfirmed changed-for-you row
    (reconcile-rollout.py's _settings_open_rows, never a dismissed, restored or void one) of every note _settings_notes
    picks from the walk (the root and all of Archive/, a root copy first), sorted by task, case folded, a note's rows in
    note order. `live` holds the case-folded slugs of the live rollout notes this list already reads."""
    q, base = shlex.quote, os.path.abspath(str(tasks_dir))
    found = []
    for path in rr._settings_notes(walk.paths, walk.tasks_dir):
        note = walk.notes.get(path)
        if note is None or not note.has_heading(rr.MERGE_SETTINGS_SECTION):
            continue
        found.append((path, note))
    out = []
    for path, note in sorted(found, key=lambda e: e[0].stem.casefold()):
        for row in rr._settings_open_rows(path, note):
            v = {k: "?" if row[k] is None or row[k] == "" else str(row[k])
                 for k in ("id", "before", "after", "undo", "change")}
            tail = f"--note {q(os.path.abspath(str(path)))} --id {q(v['id'])} --tasks-dir {q(base)}"
            lines = (["unconfirmed: its write was never read back"] if row["state"] == "unconfirmed" else []) + [
                f"→ before: {v['before']}", f"→ after: {v['after']}", f"→ undo: {v['undo']}",
                f"→ restore: python3 -B {q(str(MS_SRC))} restore {tail}",
                f"→ dismiss: python3 -B {q(str(MS_SRC))} dismiss {tail}"]
            ro = row["rollout"]
            act = (f"restore or dismiss with /thread:repair [[{ro}]]" if ro and ro.casefold() in live
                   else MERGE_SETTING_ACT)
            out.append(needs_you_item("hands-on", "merge-setting", ro or None, project_label(rr, note), path.stem,
                                      f"merge setting changed for you: {v['change']}", act, "\n".join(lines),
                                      owner=owner_of(None, "merge-setting", "hands-on")[0],
                                      since=stamp_z(rr, row["stamp"]),
                                      why=why_of("merge-setting", task=plain_name(path.stem, note))))
    return out


# ---- the Stops pass (p71-4, ADR 0090 § p71-4; skills/repair/stops.md): `stops` and `cleared` --------------------------

# The stops a rollout's work can hold (held_of), and those a pause holds: a hand-over's own pause is its stop, and a
# hold cycle's chain is never paused by it. A stop of any other source, and one with no rollout, is never held.
HELD_SOURCES = ("gate", "set-aside", "hold", "hand-over", "hold-cycle", "broken-wait")
PAUSE_HOLDS = ("gate", "set-aside", "hold", "broken-wait")
HELD_READS = {}   # held_of's per-process reads: {(tasks dir, rollout, now): the rollout's reading}
WORKING = {}      # held_of's working tasks, read once per (tasks dir, now) in a process


def pause_kind(rr, note):
    """The rollout note's pause kind, first match: `catch-up` (rr._catching_up), `hand-over` (rr._handing_over); under a
    `paused:` stamp `sign-off` (paused_for: sign-off), `his` with no paused_for, `quiet` (paused_for: quiet, p69-4: a
    Stage quiet's drained pause, its own kind and never his, read from the note alone: the Stops pass's sign refuses
    it as every pause but sign-off, and --unsign goes ahead under it as under `his`, since nothing runs under either
    and its Reinstate moves as his does), else `other`; `drain` (pause_requested with no `paused:`); else None."""
    pf = rr._scalar(note.get(rr.PAUSED_FOR_KEY)).lower() or None
    if rr._catching_up(note):
        return "catch-up"
    if rr._handing_over(note):
        return "hand-over"
    if rr._valued(note.get("paused")):
        return "sign-off" if pf == rr.SIGN_OFF else "his" if pf is None else "quiet" if pf == rr.QUIET else "other"
    if rr._truthy_flag(note.get("pause_requested")):
        return "drain"
    return None


def rollout_held(rr, tasks_dir, now, gh_bin, rollout, warns):
    """One live rollout's held reading, read once per process (HELD_READS): {pause, pausedFor, reasons}, or None for a
    rollout with no live root note. `reasons` in order: `paused` (rr._paused), `Leg open` (a serial chain whose Leg
    session holds a place, working_sets' leg_session), `lead working` (a parallel rollout the room counts a task for,
    else one rr.moving_verdict reads `moving`, with `gh_bin`), `lead unread` (a MovingError, or a chain leg.py cannot
    read, with one WARN)."""
    k = (os.path.realpath(tasks_dir), rollout.casefold(), now.isoformat())
    if k in HELD_READS:
        return HELD_READS[k]
    path = tasks_dir / f"{rollout}.md"
    note = None
    try:
        note = rr.Note(path) if path.is_file() else None
    except (OSError, ValueError):
        note = None
    if note is None or rr._status(note) in CLOSED or "rollout" not in tags_of(rr, note):
        HELD_READS[k] = None
        return None
    pf = rr._scalar(note.get(rr.PAUSED_FOR_KEY)).lower() or None
    reasons = ["paused"] if rr._paused(note) else []
    if rr._shape(note) == "serial":
        ctx, chain, read, why = chain_read_of(rr, path, tasks_dir, now)
        if read is None:
            warns.append(f"WARN: {rollout}: its chain cannot be read ({why}): its stops read held: lead unread")
            reasons.append("lead unread")
        elif rollout.casefold() in {x.casefold() for x in working_sets(rr, tasks_dir, now, [(path, ctx, chain, read)])[3]}:
            reasons.append("Leg open")
    else:
        wk = (os.path.realpath(tasks_dir), now.isoformat())
        if wk not in WORKING:
            WORKING[wk] = {x.casefold() for x in working_sets(rr, tasks_dir, now, [])[2]}
        if rollout.casefold() in WORKING[wk]:
            reasons.append("lead working")
        else:
            try:
                if rr.moving_verdict(path, tasks_dir, now=now, gh_bin=gh_bin)["verdict"] == "moving":
                    reasons.append("lead working")
            except rr.MovingError as e:
                warns.append(f"WARN: {rollout}: its lead cannot be read ({e}): its stops read held: lead unread")
                reasons.append("lead unread")
    HELD_READS[k] = {"pause": pause_kind(rr, note), "pausedFor": pf, "reasons": reasons}
    return HELD_READS[k]


def held_of(rr, tasks_dir, now, gh_bin, rollout, source, warns):
    """The one held reading of a stop (the module docstring's `stops`): {held, pausedFor, pause, reasons}. A stop with
    no rollout, or of a source outside HELD_SOURCES, is never held. `reasons` is its rollout's reading (rollout_held),
    `paused` kept only for a source a pause holds (PAUSE_HOLDS); `held` is the first of them, a gate under a sign-off
    pause passing its `paused`. The Stops pass leaves a held stop alone (`stops` counts it in `held`, never `due`), and
    sign-ruling --unsign reads `reasons` and `pause` whole. A routed Felt check (p72-1) is never held: `felt-check` is
    outside HELD_SOURCES. A handed-back row's reading (handed_reading) opens with this one."""
    base = rollout_held(rr, tasks_dir, now, gh_bin, rollout, warns) if rollout and source in HELD_SOURCES else None
    if base is None:
        return {"held": None, "pausedFor": None, "pause": None, "reasons": []}
    reasons = [r for r in base["reasons"] if r != "paused" or source in PAUSE_HOLDS]
    held = next((r for r in reasons if not (r == "paused" and source == "gate" and base["pause"] == "sign-off")), None)
    return {"held": held, "pausedFor": base["pausedFor"], "pause": base["pause"], "reasons": reasons}


def stop_key(rr, source, text):
    """A stop's mark key, rr._pass_mark_key's: the one `stops` prints and the recording verbs match."""
    return rr._pass_mark_key(source, text)


def broken_key(rr, row, on):
    """A broken wait's key: _pass_mark_key("broken-wait", "<row>\\n<on>")."""
    return rr._pass_mark_key("broken-wait", f"{row}\n{on}")


WAIT_SOURCE = "task-wait"   # p72-10: an `unbuilt[]` wait's source in Cleared for you; no needs-you item carries it


def wait_key(rr, row, on):
    """An `unbuilt[]` wait's key (p72-10): _pass_mark_key("task-wait", "<row>\\n<on>")."""
    return rr._pass_mark_key(WAIT_SOURCE, f"{row}\n{on}")


def wait_named(rr, lines, home, on, index):
    """(position, ts) of the newest `waits` or `tasked` closing line of `lines` (file order) whose home is `home` and
    whose `waitsOn` names `on`, both resolved through rr._fold_unit (p72-10); (None, None) when no pass named the wait."""
    def unit(slug):
        return rr._fold_unit(str(slug), index)[0].casefold()
    want, h = unit(on), str(home).casefold()
    for n in range(len(lines or ()) - 1, -1, -1):
        d = lines[n]
        if d.get("act") in ("waits", "tasked") and str(d.get("home") or "").casefold() == h and \
                any(unit(w) == want for w in d.get("waitsOn") or ()):
            return n, d.get("ts")
    return None, None


def item_tried(lines, key, home, made):
    """The ts of the newest line of `lines` past position `made` (the line that made the item; None: any) that is a
    `scheduled` or a `began` of one for (key, home), else None (p72-10): S6's one schedule run of that item."""
    h = str(home or "").casefold()
    for n in range(len(lines or ()) - 1, -1 if made is None else made, -1):
        d = lines[n]
        if d.get("key") == key and str(d.get("home") or "").casefold() == h and \
                "scheduled" in (d.get("act"), d.get("of")):
            return d.get("ts")
    return None


def broken_rows(rr, tasks_dir, now, warns):
    """(broken, unbuilt) across the unfinished serial notes (serial_notes): each hold.waits entry of `kind: broken` on a
    queued row, as {source: broken-wait, kind, rollout, project, task, row, on, text, why, key, home}, its home the
    row's note (the key broken_key's); and each `kind: task` entry whose `rollout` is null (nothing is building what
    it waits on), as {rollout, row, on, why, project}, its `project` the `on` note's project_label, else `no project`
    (p72-4: the Stops pass's S6 groups its schedule runs by it). Then (p72-5) each live parallel note's waits
    (parallel_unbuilt): a parallel rollout has no broken[] row."""
    load_sc()
    notes = list(rollout_notes(rr, tasks_dir, archive=False))
    walk = rr._walk_of(tasks_dir)
    index = walk.index
    broken, unbuilt = [], []
    for s in serial_notes(rr, notes, tasks_dir, warns, set(), set()):
        queued = {r["slug"].casefold() for r in s.get("rows") or () if r.get("state") == "queued"}
        for w in s.get("waits") or ():
            if w.get("kind") == "broken" and (w.get("row") or "").casefold() in queued:
                key, home = broken_key(rr, w["row"], w["on"]), index.get(w["row"].lower())
                broken.append({"source": "broken-wait", "kind": "hands-on", "rollout": s["slug"],
                               "project": project_label(rr, home[1]) if home else "no project", "task": w["row"],
                               "row": w["row"], "on": w["on"], "text": f"{w['row']}\n{w['on']}", "why": w["why"],
                               "key": key, "home": home[0].stem if home else w["row"]})
            elif w.get("kind") == "task" and w.get("rollout") is None:
                on = index.get(str(w["on"]).lower())
                unbuilt.append({"rollout": s["slug"], "row": w["row"], "on": w["on"], "why": w["why"],
                                "project": project_label(rr, on[1]) if on else "no project"})
    return broken, unbuilt + parallel_unbuilt(rr, tasks_dir, notes, walk)


def parallel_unbuilt(rr, tasks_dir, notes, walk):
    """`unbuilt[]`'s parallel rows (p72-5, ADR 0090 § p72-5): for each live parallel rollout note of `notes`
    (rollout_notes' triples; status not done or dropped, shape not serial), read from `walk` (broken_rows' own, so a
    writer's stops reading walks the Tasks dir no more often), each linked `queued` task's unmet
    dependency (rr._dep_entries, resolved through rr._fold_unit as rr._dep_status resolves it) whose unit's note is
    found, is neither landed, `dropped` nor a `merged` tombstone (a dependency that never lands), and names no live
    rollout (rr._live_rollout): nothing builds what it waits on. {rollout, row, on (the unit), why (_dep_status's
    text), project (the `on` note's project_label, else `no project`)}, in note then task then declared order. A wait
    the Stops pass names on a parallel task (leg.py wait-on) is one; so is any other such dependency, read only."""
    out = []
    for path, note, _w in notes:
        if rr._status(note) in CLOSED or rr._shape(note) == "serial":
            continue
        for tp, t in sorted(walk.by_rollout.get(path.stem.lower(), ()), key=lambda e: e[0].stem.lower()):
            if rr._queue_state(t)[0] != "queued":
                continue
            for dep in rr._dep_entries(t):
                ok, why = rr._dep_status(dep, walk.index)
                unit, entry, _folded = rr._fold_unit(dep, walk.index)
                if ok or entry is None or rr._status(entry[1]) in ("merged", "dropped") or rr._landed(entry[1]):
                    continue
                if rr._live_rollout(tasks_dir, entry[1].get("rollout")):
                    continue
                out.append({"rollout": path.stem, "row": tp.stem, "on": unit, "why": why,
                            "project": project_label(rr, entry[1])})
    return out


def check_unbuilt(rr, tasks_dir, item, walk):
    """`unbuilt[]`'s row of a Felt check that waits on an agent's task (p72-9; needs_reading's `agentTask`): one, in
    parallel_unbuilt's shape, while that task names no live rollout, so nothing runs it: {rollout (the checked task's, or
    null), row (the checked task), on (the agent task's unit), why (rr._dep_status's text: `open` once it is filed),
    project (the `on` note's project_label)}; else []."""
    _unit, entry, _folded = rr._fold_unit(item["agentTask"], walk.index)
    if entry is None or rr._live_rollout(tasks_dir, entry[1].get("rollout")):
        return []
    return [{"rollout": item["rollout"], "row": item["task"], "on": entry[0].stem,
             "why": rr._dep_status(item["agentTask"], walk.index)[1], "project": project_label(rr, entry[1])}]


def ledger_lines(warns):
    """Cleared for you's lines, `began` ones included (run_record.read_cleared), or None with one WARN when the file
    cannot be read."""
    try:
        return load_module("run_record", RUN_RECORD_SRC, RUN_RECORD_NAMES,
                           "skills/_shared/scripts/run_record.py").read_cleared(began=True)
    except OSError as e:
        warns.append(f"WARN: Cleared for you cannot be read ({e}): every stop's last reads null")
        return None


def ledger_newest(lines):
    """{(key, home): (newest line, newest closing line)} over the ledger's lines in file order."""
    out = {}
    for d in lines or ():
        k = (d.get("key"), str(d.get("home") or "").casefold())
        newest, closing = out.get(k, (None, None))
        out[k] = (d, d if d.get("act") != "began" else closing)
    return out


def serial_extras(rr, tasks_dir, now, item):
    """A serial set-aside's or gate's `dependants` (leg.py's: {slug, state, owner}), `question` (rr.needs_human) and
    `fingerprint`
    (rr._block_fingerprint), read from its chain; {} for any other stop or a chain that will not read."""
    if item["source"] not in ("set-aside", "gate") or not item["rollout"] or not item["task"]:
        return {}
    path = tasks_dir / f"{item['rollout']}.md"
    try:
        if not path.is_file() or rr._shape(rr.Note(path)) != "serial":
            return {}
    except (OSError, ValueError):
        return {}
    _ctx, chain, _read, _why = chain_read_of(rr, path, tasks_dir, now)
    row = next((r for r in chain.rows if r.slug.casefold() == item["task"].casefold()), None) if chain else None
    if row is None or row.note is None:
        return {}
    return {"dependants": load_leg(rr).dependants(chain, row), "question": rr.needs_human(row.note) or None,
            "fingerprint": rr._block_fingerprint(row.note), "launch": {"alias": row.alias, "folder": row.folder}}


def parallel_entry(rr, item, walk):
    """The walk index's entry of a parallel set-aside's or gate's rollout (p72-12), or None for any other stop: the one
    copy of which stops parallel_extras reads and stop_card gives a `closure`."""
    if item["source"] not in ("set-aside", "gate") or not item["rollout"] or not item["task"]:
        return None
    entry = walk.index.get(str(item["rollout"]).lower())
    return None if entry is None or rr._shape(entry[1]) == "serial" else entry


def parallel_extras(rr, tasks_dir, item, walk, warns=None):
    """A parallel set-aside's or gate's `dependants` (p72-5, ADR 0090 § p72-5: rr._parallel_dependants, {slug, state,
    owner}), read from `walk` (its by_rollout and index, so no recording verb walks again per stop); {} for any other
    stop. A read that raises adds one WARN to `warns` and gives {}, so the Stops pass's defer of it is refused (fail
    closed: reconcile-rollout.py's _stops_refuse reads no `dependants`)."""
    entry = parallel_entry(rr, item, walk)
    if entry is None:
        return {}
    try:
        return {"dependants": rr._parallel_dependants(entry[0], item["task"],
                                                      walk.by_rollout.get(entry[0].stem.lower(), []), walk.index)}
    except Exception as e:  # noqa: BLE001 — dependants that will not read refuse the defer, never guess it
        if warns is not None:
            warns.append(f"WARN: [[{item['task']}]]: its dependants in [[{item['rollout']}]] cannot be read "
                         f"({type(e).__name__}: {e}): the Stops pass defers none of it")
        return {}


LISTED = {}   # listed_memo's reads: {(tasks dir, now): (leases, {case-folded listed chain: its holders})}


def listed_memo(rr, tasks_dir, now):
    """The Waiting list's listing (listed_chains, `waiting`'s one copy), read once per process per (tasks dir, now):
    (leases, {case-folded slug of each listed chain: its holders {slug: line}}). Its reads' WARNs are dropped
    (`waiting` prints them); raises when a read fails (handed_reading reads `lead unread` then)."""
    k = (os.path.realpath(tasks_dir), now.isoformat())
    if k not in LISTED:
        load_sc()
        scratch, swarned = [], set()
        notes = list(rollout_notes(rr, tasks_dir, archive=False))
        chains = serial_reads(rr, notes, tasks_dir, now)
        leases, vault = rr._Leases(now), vault_root(tasks_dir)
        serials = serial_notes(rr, notes, tasks_dir, scratch, set(), swarned)
        parallels = parallel_roots(rr, notes, tasks_dir, vault, set(), scratch, swarned)
        rows = listed_chains(rr, chains, notes, tasks_dir, leases, serials, parallels, SC.Git() if chains else None,
                             vault, scratch, swarned)
        LISTED[k] = (leases, {slug.casefold(): held for _k, slug, held, _r, _c, _ch in rows})
    return LISTED[k]


def held_move(rr, tasks_dir, path, now):
    """Whether a serial chain may move to the current engine while it is held (p72-13, ADR 0090 § p72-13), the one copy
    of the rule: (movable, why). engine-snapshot.py's `move-held` reads it before any cut and its `adopt --held` again
    under the chain's Leg lock; engine_rows lists the chains by it. "Held" is wide: no Leg of the chain can begin by
    itself as things stand, or it is all done and only its Complete is left. The first that holds:
    1. no: not `shape: serial`; done, dropped or superseded; no `engine_snapshot:`, or an `engine_sha:` that is none;
    2. no: a Leg session stands (leg.py's leg_session_of: an open Leg, its lease lapsed or not, since its take-over runs
       on the old root; a `pending` or `started` restart; a closing Leg; a started hand-over);
    3. no: an open Engine catch-up line (its next Leg begin moves it already);
    4. no: the chain reads `paused`, `halted` or `incomplete`, or every row has left it (chain_emptied);
    5. yes: at least one counted row, and every one done (its Complete never ran), whether or not the Waiting list lists
       it: a listed one's Complete Leg may begin at any time, and the lock is what guards its move;
    6. no: its next row waits for its `scheduled:` date (idle), or it reads `stopped` (its next Leg begin moves it, ADR
       0043) or `stalled` (repair restarts it), which it does only with no restart standing;
    7. yes: the Waiting list leaves it off (leg.py's waiting_listed, whose why it carries), one with a manual restart
       standing included;
    8. yes: listed, one repair listed again included, and another rollout holds what its next Leg writes (listed_memo's
       holders, by the rule its own engine reads);
    9. no: listed and free.
    Rules 2, 3 and 5, rule 4's emptied chain and rule 6's idle read the chain's parts, which `restarting` or
    `awaiting-successor` can hide; rule 4's three states come before both in chain_state's order. Rule 6's `stopped` and
    `stalled` are the state on purpose: a standing restart supersedes both (repair has started the chain again), so rules
    7 to 9 judge it. A stopped chain listed again and held needs the move: its old engine's hold keeps that begin away.
    movable is None when a read fails (the note, the chain, the Waiting list, a listed chain's hold): the verb refuses,
    and `stops` WARNs."""
    es = rr._engine_snapshot_mod()
    if es is None:
        return None, "engine-snapshot.py will not load"
    try:
        note = rr.Note(path)
    except (OSError, ValueError) as e:
        return None, f"its note cannot be read ({e})"
    if rr._shape(note) != "serial":
        return False, "not a serial chain"
    if rr._status(note) in CLOSED:
        return False, f"its status is {rr._status(note)}"
    if rr._valued(note.get("superseded_by")):
        return False, "superseded"
    if not rr._scalar(note.get("engine_snapshot")):
        return False, "unstamped: its next Leg begin stamps it (ADR 0043)"
    if not es.SHA_RE.match(rr._scalar(note.get("engine_sha"))):
        return False, "its engine_sha: names no commit"
    ctx, chain, read, unread = chain_read_of(rr, path, tasks_dir, now)
    if read is None:
        return None, f"its chain cannot be read ({unread})"
    leg = load_leg(rr)
    session = leg.leg_session_of(chain, read)
    if session is not None:
        return False, f"a Leg is live ({session})"
    open_line = es.catch_up_open(chain.note.render())
    if open_line is not None:
        return False, f"an Engine catch-up's {open_line['verb']} is open: its next Leg begin moves it (ADR 0084 d5)"
    state = read["state"]
    if state in ("paused", "halted", "incomplete"):
        return False, f"its chain reads {state}"
    if leg.chain_emptied(chain):
        return False, "every row has left the chain: repair drops it"
    counted = chain.counted()
    if counted and all(r.state == "done" for r in counted):
        return True, "every task is done and its Complete never ran"
    if read["fresh"]["action"] == "idle":
        return False, "its chain is idle: its next row waits for its scheduled date"
    if state in ("stopped", "stalled"):
        return False, f"its chain reads {state}: " + ("its next Leg begin moves it (ADR 0043)" if state == "stopped"
                                                       else "/thread:repair restarts it")
    try:
        restart, off = leg.waiting_listed(ctx, chain, read, rr._Leases(now))
        if restart is None:
            return True, f"no Leg of it begins by itself: {off}"
        held = listed_memo(rr, tasks_dir, now)[1].get(ctx.slug.casefold())
    except (Exception, SystemExit) as e:  # noqa: BLE001 — a hold that will not read never moves a chain
        return None, f"its hold cannot be read ({type(e).__name__}: {e})"
    if held is None:
        return None, "its hold cannot be read (the Waiting list leaves it out)"
    if held:
        return True, f"held by [[{min(held, key=str.lower)}]]"
    return False, "free to run: its next Leg begins by itself"


def engine_rows(rr, tasks_dir, now, warns):
    """`stops`' `engines[]` (p72-13; the module docstring's): each live serial chain that an older engine's rule still
    reads (old_engine) and that held_move lets move, {rollout, project, engine, old, why}, in slug order. One held_move
    cannot read is WARNed, once, and not listed. With no old stamp in the vault no chain and no hold is read here."""
    rows = []
    for path, note, where in rollout_notes(rr, tasks_dir, archive=False):
        if where != "root" or rr._shape(note) != "serial" or rr._status(note) in CLOSED:
            continue
        old = old_engine(rr._scalar(note.get("engine_snapshot")) or None)
        if old is None:
            continue
        movable, why = held_move(rr, tasks_dir, path, now)
        if movable is None:
            warns.append(f"WARN: {path.stem}: its engine is old and its held move cannot be read: {why}")
        elif movable:
            rows.append({"rollout": path.stem, "project": project_label(rr, note),
                         "engine": rr._scalar(note.get("engine_sha"))[:12], "old": old, "why": why})
    return sorted(rows, key=lambda r: r["rollout"].lower())


def handed_reading(rr, tasks_dir, now, gh_bin, rollout, task, warns, index=None):
    """A handed-back, unclaimed row's current reading (state B, p72-1; ADR 0090 § p72-1), its one copy: {held, behind,
    unlisted}, or None when the row is not in state B (claimed, done or set aside again: handed_key). `held`, first
    match, each a fixed string: held_of's own reading when set (`paused`, `Leg open`, `lead unread`); HANDED_BEHIND
    (`its chain waits behind another`) when the Waiting list lists the chain held by another, `behind` naming the
    holder (`waiting`'s held_by: the first holder, case-folded order); else HANDED_WAITING (`handed back: waits for a
    Leg`), listed and free, or off the list with `unlisted` its waiting_listed why. leg.py or the Waiting list that
    will not read reads `lead unread`, with one WARN. `stops` reads it for each state-B entry, and stops-record --finish
    for a `handed-back` line's `reading`. `index`: the walk index the caller already holds (stops_reading's), else a
    walk of its own."""
    entry = (index if index is not None else rr._walk_of(tasks_dir).index).get(str(task).lower())
    if entry is None or handed_key(rr, entry[1]) is None:
        return None
    h = held_of(rr, tasks_dir, now, gh_bin, rollout, "set-aside", warns)
    if h["held"]:
        return {"held": h["held"], "behind": None, "unlisted": None}
    ctx, chain, read, why = chain_read_of(rr, tasks_dir / f"{rollout}.md", tasks_dir, now)
    try:
        if read is None:
            raise ValueError(why)
        leases, listed = listed_memo(rr, tasks_dir, now)
        restart, why = load_leg(rr).waiting_listed(ctx, chain, read, leases)
    except (Exception, SystemExit) as e:  # noqa: BLE001 — a reading that will not read holds, never frees
        warns.append(f"WARN: {rollout}: the Waiting list cannot be read ({type(e).__name__}: {e}): its handed-back row "
                     "reads lead unread")
        return {"held": "lead unread", "behind": None, "unlisted": None}
    if restart is None:
        return {"held": HANDED_WAITING, "behind": None, "unlisted": why}
    held = listed.get(rollout.casefold())
    if held:
        return {"held": HANDED_BEHIND, "behind": min(held, key=str.lower), "unlisted": None}
    return {"held": HANDED_WAITING, "behind": None, "unlisted": None}


def handed_seen(lines, key, home):
    """(seen, waitingSince) of a handed-back row from Cleared for you's lines (p72-1): its recording lines for (key,
    home) are the `handed-back` closing line (its `reading`) and each `left` line that carries `held` and no `refused`
    (its `held`). `seen` is the reading the newest one holds, None with none; `waitingSince` is set only when `seen` is
    HANDED_WAITING: the ts of the earliest line of the unbroken run of recording lines holding it that ends at the
    newest."""
    h = str(home).casefold()
    rec = []
    for d in lines or ():
        if d.get("key") != key or str(d.get("home") or "").casefold() != h:
            continue
        if d.get("act") == "handed-back":
            rec.append((d.get("reading"), d.get("ts")))
        elif d.get("act") == "left" and d.get("held") and d.get("refused") is None:
            rec.append((d.get("held"), d.get("ts")))
    if not rec:
        return None, None
    seen = rec[-1][0]
    if seen != HANDED_WAITING:
        return seen, None
    since = rec[-1][1]
    for reading, ts in reversed(rec):
        if reading != HANDED_WAITING:
            break
        since = ts
    return seen, since


def handed_entry(rr, tasks_dir, now, gh_bin, item, home, lines, warns, index):
    """A state-B entry's fields (p72-1; the module docstring's `stops`): {held, handed {at, hours, seen,
    waitingSince}, unseen, behind, unlisted}. `held` is the current reading (handed_reading), but null when the reading
    is HANDED_WAITING, `seen` (handed_seen) is too, and HAND_BACK_HOURS have passed since T0, the later of
    `waitingSince` and the chain's latest Leg stamp (latest_leg_stamp); `hours` is the time on that clock, one decimal,
    else null. `unseen` is true when `held` is set and is not `seen`. `lines` None (an unreadable ledger): `seen` is
    unknown, so `held` is the reading and `unseen` false. `index` is stops_reading's walk index, so a process that is
    not _share_walks'd (a recording verb's) reads no walk per entry."""
    entry = index.get(str(item["task"]).lower())
    at = stamp_z(rr, rr._scalar(entry[1].get(rr.HANDED_BACK_KEY))) if entry else None
    cur = handed_reading(rr, tasks_dir, now, gh_bin, item["rollout"], item["task"], warns, index) or \
        {"held": HANDED_WAITING, "behind": None, "unlisted": None}
    key = stop_key(rr, item["source"], item["text"])
    seen, since = handed_seen(lines, key, home) if lines is not None else (None, None)
    held, hours = cur["held"], None
    t0 = rr._parse_ts(since) if since else None
    if t0 is not None:
        _c, chain, _r, _w = chain_read_of(rr, tasks_dir / f"{item['rollout']}.md", tasks_dir, now)
        leg_at = latest_leg_stamp(rr, chain)
        t0 = max(t0, leg_at) if leg_at is not None else t0
        hours = round((now - t0).total_seconds() / 3600, 1)
        if lines is not None and held == HANDED_WAITING and now - t0 >= timedelta(hours=HAND_BACK_HOURS):
            held = None
    return {"held": held, "handed": {"at": at, "hours": hours, "seen": seen, "waitingSince": since},
            "unseen": lines is not None and held is not None and held != seen,
            "behind": cur["behind"], "unlisted": cur["unlisted"]}


def stops_reading(rr, tasks_dir, now, gh_bin, warns, owed=True):
    """`stops`' one reading (the module docstring's `stops`): ({stops, broken, unbuilt, owed, unrecorded, freed,
    engines, due, held},
    the needs-you items it read, their walk, the ledger's lines or None). reconcile-rollout.py's recording verbs find a
    stop in it by (key, home). A routed stop keeps its `route`; a handed-back row (p72-1) takes its handed_entry fields,
    and `due` counts it while `unseen` as well as once its `held` is null."""
    items, walk = needs_reading(rr, tasks_dir, now, gh_bin, warns)
    lines = ledger_lines(warns)
    newest = ledger_newest(lines)
    stops, freed, checks = [], [], []
    for item in items:
        if item["owner"] != "system":
            continue
        if item["source"] == SIGN_HOLD:   # p72-6: a room hold lifts by itself, so no pass can clear it or is due for it
            continue
        if item.get("agentTask"):   # p72-9: its open check task makes it, so no pass is due for it; S6 schedules the task
            checks += check_unbuilt(rr, tasks_dir, item, walk)
            continue
        home = home_of(item, walk.index)
        if item["source"] == "left-out" and item["act"] == STEP_DONE_ACT:   # p67-2: its project's orient takes it
            if home is not None:
                freed.append({"task": item["task"], "home": home[0].stem, "project": item["project"]})
            continue
        if home is None:
            warns.append(f"WARN: a {item['source']} stop of {item['task'] or item['rollout'] or 'no note'} has no home "
                         "note: not listed")
            continue
        key = stop_key(rr, item["source"], item["text"])
        h = held_of(rr, tasks_dir, now, gh_bin, item["rollout"], item["source"], warns)
        rer = rerouted_at(rr, home[1]) if item["source"] == "set-aside" else None   # p72-4: rule 1 takes a task once
        entry = {**item, "route": item.get("route"), "key": key, "home": home[0].stem, "held": h["held"],
                 "pausedFor": h["pausedFor"],
                 "elsewhere": bool(ELSEWHERE_RE.match(item["text"] or "")) and rer is None, "rerouted": rer,
                 "last": newest.get((key, home[0].stem.casefold()), (None, None))[1],
                 **serial_extras(rr, tasks_dir, now, item), **parallel_extras(rr, tasks_dir, item, walk, warns)}
        if item["source"] == "set-aside" and item["act"] == HANDED_ACT:   # p72-1 state B: its reading replaces held_of's
            entry.update(handed_entry(rr, tasks_dir, now, gh_bin, item, home[0].stem, lines, warns, walk.index))
        stops.append(entry)
    broken, unbuilt = broken_rows(rr, tasks_dir, now, warns)
    unbuilt += checks
    for w in unbuilt:   # p72-10: S6 records its schedule run of each wait by (key, home), once
        hn = walk.index.get(str(w["row"]).lower())
        w.update(key=wait_key(rr, w["row"], w["on"]), home=hn[0].stem if hn else w["row"])
        made, w["named"] = wait_named(rr, lines, w["home"], w["on"], walk.index)
        w["tried"] = item_tried(lines, w["key"], w["home"], made)
        on = walk.index.get(str(w["on"]).lower())
        if w["why"] == "open" and on and filed_by_him(rr, on[1]):   # p83-1: S6 schedules only a wait whose why is `open`
            w["why"] = FILED_WHY
    for b in broken:
        h = held_of(rr, tasks_dir, now, gh_bin, b["rollout"], "broken-wait", warns)
        b.update(held=h["held"], pausedFor=h["pausedFor"], last=newest.get((b["key"], b["home"].casefold()),
                                                                           (None, None))[1])
    unrecorded = []
    for (key, _h), (d, _c) in newest.items():
        if d.get("act") != "began":
            continue
        try:
            post = rr._stops_post(d, tasks_dir)
        except Exception as e:  # noqa: BLE001 — a post-condition that will not read stands (fail closed)
            warns.append(f"WARN: [[{d.get('home')}]]: its unrecorded {d.get('of')} cannot be read ({e}): it stands")
            post = False
        unrecorded.append({"key": key, "home": d.get("home"), "of": d.get("of"), "undoes": d.get("undoes"),
                           "at": d.get("ts"), "stands": not post})
    owing = []
    for n, d in enumerate((lines or ()) if owed else ()):
        if d.get("act") == "began" or d.get("then") != "schedule":
            continue
        still = [t for t in d.get("thenTasks") or () if owed_task(rr, tasks_dir, walk, t)]
        if still:
            hn = walk.index.get(str(d.get("home") or "").lower())   # p72-4: S6 groups its runs by the home's project
            owing.append({"key": d.get("key"), "home": d.get("home"), "act": d.get("act"), "source": d.get("source"),
                          "at": d.get("ts"), "tasks": still, "place": d.get("place"),
                          "project": project_label(rr, hn[1]) if hn else "no project",
                          "rollout": d.get("stopRollout"), "tried": item_tried(lines, d.get("key"), d.get("home"), n)})
    engines = engine_rows(rr, tasks_dir, now, warns) if owed else []   # p72-13: a pass moves each (S1a)
    # p72-1: a handed-back row whose reading the ledger has not seen counts too, so a pass records it (S5's left --held)
    due = sum(x["held"] is None for x in stops) + sum(bool(x.get("unseen")) for x in stops) + \
        sum(x["held"] is None for x in broken) + \
        sum(not x["stands"] or x["of"] == "scheduled" for x in unrecorded) + len(engines)   # p72-10: a cut run's too
    held = sum(x["held"] is not None for x in stops) + sum(x["held"] is not None for x in broken)
    return ({"stops": stops, "broken": broken, "unbuilt": unbuilt, "owed": owing, "unrecorded": unrecorded,
             "freed": freed, "engines": engines, "due": due, "held": held}, items, walk, lines)


def owed_task(rr, tasks_dir, walk, slug):
    """Whether a rule-1 act's task still waits for schedule: its note reads `status: open` in no live rollout."""
    entry = walk.index.get(str(slug).lower())
    return entry is not None and rr._status(entry[1]) == "open" and not rr._live_rollout(tasks_dir,
                                                                                          entry[1].get("rollout"))


def cmd_stops(args, rr) -> int:
    """`stops` (p71-4): the Stops pass's list, one JSON line (the module docstring)."""
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    warns = []
    out, _items, _walk, _lines = stops_reading(rr, tasks_dir, now_of(args), args.gh_bin, warns)
    warns = list(dict.fromkeys(warns))
    for w in warns:
        print(w, file=sys.stderr)
    print(json.dumps({**out, "warns": warns}, ensure_ascii=False))
    return 0


def iso_of(value, flag):
    """A flag's ISO time as an aware datetime (a naive one reads local); exit 2 on no ISO time."""
    try:
        t = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        die(f"{flag} {value}: not an ISO time")
    return t if t.tzinfo else t.astimezone()


def line_at(d):
    """A ledger line's `ts` as an aware datetime, else the earliest one (a line read_cleared windowed always parses)."""
    try:
        t = datetime.fromisoformat(str(d.get("ts")).replace("Z", "+00:00"))
    except ValueError:
        return datetime.min.replace(tzinfo=timezone.utc)
    return t if t.tzinfo else t.astimezone()


def cleared_lines(rr, since, until, projects=(), undone=False):
    """Cleared for you's closing lines whose `ts` falls in [since, until] (run_record.read_cleared), with `projects`
    only those whose comma-joined `project` names one of them (norm_project): `cleared`'s and `stop-cards`' one copy.
    `undone` (stop-cards) leaves out a line a later `overturned` line in the window undoes: the same (key, home case
    folded), its `undoes` the line's act, later by (ts, file order). Raises OSError on a ledger that cannot be read."""
    rec = load_module("run_record", RUN_RECORD_SRC, RUN_RECORD_NAMES, "skills/_shared/scripts/run_record.py")
    lines = rec.read_cleared(since=since, until=until)
    if undone:
        def at(n, d):
            return (line_at(d), n)
        over = [(at(n, d), d.get("key"), str(d.get("home") or "").casefold(), d.get("undoes"))
                for n, d in enumerate(lines) if d.get("act") == "overturned"]
        lines = [d for n, d in enumerate(lines)
                 if not any(o[0] > at(n, d) and o[1] == d.get("key") and o[2] == str(d.get("home") or "").casefold()
                            and o[3] == d.get("act") for o in over)]
    if projects:
        want = {norm_project(rr, p) for p in projects}
        lines = [d for d in lines if want & {norm_project(rr, x) for x in str(d.get("project") or "").split(",")}]
    return lines


def cmd_cleared(args, rr) -> int:
    """`cleared` (p71-4): Cleared for you's closing lines whose ts falls in [since, until], one JSON line (the module
    docstring)."""
    since = iso_of(args.since, "--since")
    until = iso_of(args.until, "--until") if args.until else None
    try:
        lines = cleared_lines(rr, since, until, [args.project] if args.project else ())
    except OSError as e:
        die(f"Cleared for you cannot be read: {e}")
    print(json.dumps({"since": args.since, "until": args.until, "lines": lines}, ensure_ascii=False))
    return 0


# ---- an orient's stop cards (p71-5, ADR 0090 § p71-5; orient § 3.7): `stop-cards` and `stops-seen` -------------------

# The sources a repair beside the session takes (repair § 3's rows): a `repair` land on any other card, or on a card
# whose rollout is not live, goes to the reshuffle (a take-out, a left-out row) or is only reported.
REPAIR_SOURCES = ("gate", "set-aside", "hold", "hand-over", "hold-cycle", "unclosed")
# The lands a skipped card may take: each writes nothing or can be undone (ADR 0090 § p71-5, Decided for you 4). A
# `defer` that lands with its closure is not one of them (stop_card, § p72-12 d3).
SKIP_LANDS = ("none", "defer", "hand-back", "steer", "reshuffle")
# AskUserQuestion's header per source, at most 12 characters.
STOP_HEADERS = {"gate": "Sign-off", "set-aside": "Set aside", "hold": "Hold", "hand-over": "Hand-over",
                "hold-cycle": "Hold cycle", "take-out": "Taken out", "left-out": "Left out", "felt-check": "Felt check",
                "merge-setting": "Setting", "unclosed": "Unclosed", SIGN_HOLD: "Sign-in"}
# Each card's options, kind by kind: (label, description, land, asks his words). Orient § 3.7 lands each: approve-gates,
# defer, hand-back and felt-check through their writers, restore and dismiss through merge-settings.py, repair through
# /thread:repair with his words, reshuffle through § 5, steer through § 6; none and report write nothing.
NEEDS_CHANGE = ("Needs a change", "Say what should change: /thread:repair takes your words to its rollout.", "repair",
                True)
LEAVE_IT = ("Leave it", "Leaves it as it is. Nothing is written.", "none", False)
WORDS_RESHUFFLE = ("In my words", "Say what to do with it: the reshuffle carries your words.", "reshuffle", True)
# p72-6: the Stage reads a sign-in itself, so nothing here records one and the option claims none.
SIGN_IN_HOW = ("I'll sign in", "Open the Session it names and use its card's Sign in. Nothing is written: the Stage "
                               "reads the sign-in and starts the chain by itself.", "none", False)
WORDS_REPORT = ("In my words", "Say anything else: your words are reported, and nothing is written.", "report", True)
STOP_CARDS = {
    "gate": (("Sign off", "Signs its gated inputs, printed above, so its rollout can build it.", "approve-gates", False),
             ("Hold", "Leaves it waiting for your sign-off. Nothing is written.", "none", False),
             ("Decline (defer it)", "Signs nothing, and takes it and what depends on it out of its rollout for a later "
                                    "one.", "defer", False),
             NEEDS_CHANGE),
    "set-aside": (("Leave it set aside", "Leaves it stopped as it is. Nothing is written.", "none", False),
                  ("Hand it back", "Hands it back to its rollout, which builds it again from where it stopped.",
                   "hand-back", False),
                  ("Defer it", "Takes it and what depends on it out of its rollout for a later one.", "defer", False),
                  NEEDS_CHANGE),
    "hold": (LEAVE_IT, NEEDS_CHANGE),
    "hand-over": (LEAVE_IT, NEEDS_CHANGE),
    "hold-cycle": (LEAVE_IT, NEEDS_CHANGE),
    "unclosed": (LEAVE_IT, NEEDS_CHANGE),
    # p72-1: a row the Stops pass handed back, marked his (its take-back refused twice): its pick is As proposed
    ("set-aside", "handed"): (LEAVE_IT, NEEDS_CHANGE),
    "take-out": (("Run it again", "The next rollout takes it as it is written.", "reshuffle", False),
                 ("Rewrite it", "The reshuffle rewrites it before any rollout runs it again.", "reshuffle", False),
                 ("Park it", "Parks it, out of your open work until you pick it up.", "reshuffle", False),
                 ("Drop it", "Drops it for good, your Note or the proposal its reason.", "reshuffle", False),
                 ("Leave it for now", "Leaves it waiting for a ruling. Nothing is written.", "none", False),
                 WORDS_RESHUFFLE),
    ("left-out", "sign-in"): (("Leave it for after you sign in", "Leaves it out until you have signed in. Nothing is "
                                                                 "written.", "none", False),
                              ("Signed in", "You have signed in: the steer schedules it again.", "steer", False),
                              WORDS_RESHUFFLE),
    "left-out": (("Leave it", "Leaves it out of its chain for now. Nothing is written.", "none", False),
                 ("Schedule it", "The steer schedules it again.", "steer", False),
                 WORDS_RESHUFFLE),
    # A hands-on step (p67-2): the row's own card takes his Done; a dependant's offers no schedule and no Done.
    ("left-out", "step"): (("Not yet", "Leaves it out until you have done the step. Nothing is written.", "none", False),
                           ("Done", "You have done it: it is recorded, and this orient schedules it and what waits on "
                                    "it without asking about the step again. Schedule may still ask a decision its "
                                    "grade names.", "step-done", False),
                           WORDS_RESHUFFLE),
    ("left-out", "step-row"): (("Not yet", "It stays out until [[{row}]]'s step is done; that task's own card takes "
                                           "your Done.", "none", False),
                               WORDS_RESHUFFLE),
    "felt-check": (("Leave it open", "Leaves the check open for later. Nothing is written.", "none", False),
                   ("Passed", "Say what you saw: it records the check as passed.", "felt-passed", True),
                   ("Failed", "Say what went wrong: it records the check as failed and files a fix.", "felt-failed",
                    True),
                   WORDS_REPORT),
    "merge-setting": (("Leave it", "Leaves the changed setting as it is, still listed. Nothing is written.", "none",
                       False),
                      ("Restore", "Puts the setting back as it was before the change.", "restore", False),
                      ("Dismiss (keep the change)", "Keeps the change and stops listing it.", "dismiss", False),
                      WORDS_REPORT),
    (SIGN_HOLD, "sign-in"): (("Leave it", "Leaves the chain waiting for a sign-in. Nothing is written.", "none", False),
                             SIGN_IN_HOW, WORDS_REPORT),
    (SIGN_HOLD, SIGN_HOLD_ROOM): (("Leave it", "Leaves the chain to start by itself once a signed-in Login has room. "
                                               "Nothing is written.", "none", False),
                                  SIGN_IN_HOW, WORDS_REPORT),
}
# Hand it back on a set-aside that left a question: only an answer hands it back, so it goes through the repair.
HAND_BACK_ANSWER = "Say your answer to its question: /thread:repair records it and hands it back."
# A words option whose repair cannot run (Needs a change, or Hand it back on a question, off a live rollout): his words
# are only reported. A take-out's and a left-out row's words option is In my words, which lands the reshuffle already.
WORDS_REPORTED = "Say what should change: its rollout is not live, so your words are reported and nothing is written."
# The proposal of the `his` mark an overturn writes (reconcile-rollout.py _stops_overturn_entries, its text pinned by
# tests/stops-pass.test.sh T11): `You overturned the Stops pass's <act> of <date>: <his words>`. It is his reason, never
# a Stops pass pick, so its card shows it as a Proposal row and recommends nothing (ADR 0090 § p71-5 d2).
OVERTURN_OPEN = "You overturned the Stops pass's "
# The same for the `his` mark felt-check --reopen writes (p73-3): reconcile-rollout.py's FELT_REOPENED is the writer's
# copy, its text pinned by skills/execute/tests/reconcile-rollout-felt-by.test.sh B7.
FELT_REOPENED_OPEN = "You reopened an agent's Felt check pass of "
WORDS_LABELS = ("Needs a change", "In my words")   # the free-words options an ask leaves off (it has Other)
ASK_MAX = 4   # AskUserQuestion's options a question
STOP_CLEARED_ACTS = ("rerouted", "waits", "set-aside", "signed", "answered", "parked", "handed-back", "taken-back",
                     "checked", "tasked", "scheduled")   # cleared[]'s acts (p72-1's three, p72-9's and p72-10's included)
REPAIR_BESIDE_WHY = "left to the repair beside this session"
ROUND_WHY = "left to orient-all's round"
# A needs-you board ruling on an orient's prompt (p72-7, ADR 0090 § p72-7), `stop-cards --board-ruling`:
# estate-dispatch.py's BOARD_RULING, copied, so this script loads no estate script
# (tests/contracts/orient-stops.test.mjs s11 pins the two equal).
BOARD_RULING = "The needs-you board took his ruling on"
BOARD_TAIL = " Context only: its card is put again at § 3.7."   # the tail Chorus writes until its follow-up drops it
BOARD_SKIP = " (his skip)"
# The lands a ruling from the board is taken for: the ones Chorus's board leaves to an orient (ADR 0090 § p72-7 d3).
# Any other land is put: the board lands it itself, and a sign-off is his act on its card (ADR 0008).
BOARD_LANDS = ("reshuffle", "steer", "step-done")
# The line after BOARD_RULING and a space: `[[<task>]][ in [[<rollout>]]][ (asked <askKey>)]: <option>…`.
BOARD_LINE_RE = re.compile(r"\[\[(?P<task>[^\]]+)\]\](?: in \[\[(?P<rollout>[^\]]+)\]\])?"
                           r"(?: \(asked (?P<asked>[0-9a-f]{12})\))?: (?P<rest>.+)$")
BOARD_WORDS = "; his words: "
RULED_WHY = {"gone": "no stop card of his on it now", "taken-before": "an earlier line took its card",
             "offered": "its card no longer offers {option}", "twice": "two of its cards offer {option}",
             "land": "{option} lands {land}, which this orient takes only from its own card",
             "skip": "the proposal changed since you skipped it",
             "asked": "the stop or its proposal changed since you ruled on it",
             "words": "{option} takes your words, and the line carries none", "unread": "the line does not read"}
SEEN_DAYS = 7   # since's default: now less this many days
REC_FALLBACK = "the Stops pass's proposal"   # a recommendation's reason when its pick and Goal give none


def sign_in_probe(rr, note, reason, launch):
    """A serial sign-in set-aside's `Hand it back` probe entry (p72-1; orient § 3.7's *A claimed act is checked*):
    {server (rr._sign_in_server of the reason's token), namespace (the note's `## Launch` item for that server, else
    launch_namespace's form), alias and folder (the chain row's Launch cell, serial_extras' `launch`)}; None when the
    reason names no preflight sign-in."""
    pre = PREFLIGHT_SIGN_IN_RE.match(reason or "")
    if pre is None:
        return None
    server = rr._sign_in_server(pre.group("ns"))
    declared = next((ns for ns, s in rr._launch_items(note) if s == server), None)
    return {"server": server, "namespace": declared or launch_namespace(pre.group("ns")), "alias": launch.get("alias"),
            "folder": launch.get("folder")}


def split_proposal(text):
    """(pick, {What, Goal, Options}) of a his mark's proposal (reconcile-rollout.py _stops_proposal's `<pick>. What: ….
    Goal: …. Options: ….`), each part split at its last `. <label>: ` from the right and its trailing `.` dropped; a
    reason-only proposal is (the reason, {})."""
    rest, parts = str(text).strip(), {}
    for label in ("Options", "Goal", "What"):
        i = rest.rfind(f". {label}: ")
        if i >= 0:
            parts[label] = rest[i + len(label) + 4:].strip().rstrip(".").strip()
            rest = rest[:i]
    return rest.strip().rstrip(".").strip(), parts


def step_card_of(item):
    """(the STOP_CARDS key's second part, the row) for a hands-on step's item (p67-2): `step` for a row's own (STEP_ACT),
    `step-row` for a dependant's (STEP_ROW_ACT's form, its row named), else (None, None)."""
    if item["source"] != "left-out":
        return None, None
    if item["act"] == STEP_ACT:
        return "step", item["task"]
    m = STEP_ROW_ACT_RE.match(item["act"] or "")
    return ("step-row", m.group("row")) if m else (None, None)


def parse_board_ruling(rr, line):
    """A needs-you board ruling line (p72-7, ADR 0090 § p72-7 d1 and d4): `BOARD_RULING [[<task>]][ in [[<rollout>]]][
    (asked <askKey>)]: <option>[; his words: <words>].`, as {task, rollout, asked, option, skip, words}, or None when it
    does not read. Its BOARD_TAIL (Chorus's until its follow-up) is dropped, then one closing `.` when there is one; the
    option and his words split at the first `; his words: `; an option ending BOARD_SKIP is his skip of it."""
    head = BOARD_RULING + " "
    line = str(line or "").strip()
    if not line.startswith(head):
        return None
    m = BOARD_LINE_RE.match(line[len(head):])
    if m is None:
        return None
    rest = m.group("rest")
    if rest.endswith(BOARD_TAIL):
        rest = rest[:-len(BOARD_TAIL)]
    if rest.endswith("."):
        rest = rest[:-1]
    option, sep, words = rest.partition(BOARD_WORDS)
    option, words = option.strip(), (words.strip() or None) if sep else None
    skip = option.endswith(BOARD_SKIP)
    if skip:
        option = option[:-len(BOARD_SKIP)].strip()
    task = rr._wikilink_slug(f"[[{m.group('task')}]]")
    if not option or not task:
        return None
    return {"task": task, "rollout": rr._wikilink_slug(f"[[{m.group('rollout')}]]") if m.group("rollout") else None,
            "asked": m.group("asked"), "option": option, "skip": skip, "words": words}


def stop_card(rr, tasks_dir, walk, items, now=None, step_dependants=None):
    """One stop card (the module docstring's `stop-cards`) over `items`: a task's gate items, his and the system's, or
    one other item, the first his one deciding its name, why, since and proposal. Its id is the caller's.
    `step_dependants` {case-folded row: [the dependants whose own item reads state 3b on it]} fills a step card's
    `stop.dependants` (p67-2)."""
    first = next((i for i in items if i["owner"] == "his"), items[0])
    source, kind, task, ro = first["source"], first["kind"], first["task"], first["rollout"]
    step, step_row = step_card_of(first)
    entry = walk.index.get(task.lower()) if task else None
    if task:
        name = plain_name(task, entry[1] if entry else None)
    else:
        home = walk.index.get(ro.lower()) if ro else None
        name = rollout_name(rr, ro, home[1] if home else None) if ro else "A stop"
    live = bool(ro) and rr._live_rollout(tasks_dir, f"[[{ro}]]")
    extras = {**serial_extras(rr, tasks_dir, now, first), **parallel_extras(rr, tasks_dir, first, walk)}
    # p72-12: whether its defer lands as `defer --closure` (None on every card but a parallel set-aside's or gate's)
    parallel = parallel_entry(rr, first, walk)
    closure = None if parallel is None else legacy_engine(
        rr._scalar(parallel[1].get("engine_snapshot")) or None, PARALLEL_DEFER_PROBE, "p72-5") is None
    question = extras["question"] if "question" in extras else (
        rr.needs_human(entry[1]) or None if source == "set-aside" and entry else None)
    proposal = (first["proposal"] or "").strip()
    # his words: a Proposal row, never a pick
    overturn = proposal if proposal.startswith((OVERTURN_OPEN, FELT_REOPENED_OPEN)) else None
    pick, parts = split_proposal(proposal) if proposal and not overturn else (None, {})
    opts = []
    variant = "handed" if source == "set-aside" and first["act"] == HANDED_ACT else step or kind
    for label, desc, land, words in STOP_CARDS.get((source, variant)) or STOP_CARDS.get(source) or (
            LEAVE_IT, NEEDS_CHANGE):
        o = {"label": label, "description": desc.replace("{row}", step_row) if step == "step-row" else desc,
             "land": land, "words": words}
        if label == "Hand it back" and question:
            o.update(description=HAND_BACK_ANSWER, land="repair", words=True)
        # p72-1: an option that says he signed in claims an act no writer here sees: its probe is what orient § 3.7
        # checks (schedule S3.7's check) before a hand-back lands; a steer's own S3.7 checks the left-out row's
        if label == "Hand it back" and o["land"] == "hand-back" and kind == "sign-in" and extras.get("launch"):
            probe = sign_in_probe(rr, entry[1] if entry else None, first["text"], extras["launch"])
            if probe is not None:
                o.update(claims="sign-in", probe=[probe])
        if label == "Signed in" and source == "left-out" and kind == "sign-in":
            o.update(claims="sign-in", probe=[{"server": server, "namespace": ns, "alias": None, "folder": None}
                                              for ns, server in rr._launch_items(entry[1] if entry else None)])
        opts.append(o)
    rec = None
    if source != "gate" and pick:
        head = (pick.split(":", 1)[0] if ":" in pick else pick).strip().rstrip(".").casefold()
        rec = next((o for o in opts if o["label"].casefold() == head), None)
        if rec is None:   # a head that opens one label (`Leave it` on a set-aside is `Leave it set aside`)
            heads = [o for o in opts if o["label"].casefold().startswith(head + " ")]
            rec = heads[0] if len(heads) == 1 else None
        if rec is None:
            rec = {"label": "As proposed", "description": f"{pick}.", "land": "repair", "words": False}
        else:
            opts.remove(rec)
        opts.insert(0, rec)
    for o in opts:
        if o["land"] == "repair" and (source not in REPAIR_SOURCES or not live):
            # `As proposed` on a task goes through § 5 instead (Decided for you 6); other words are only reported.
            o["land"] = "reshuffle" if source in ("take-out", "left-out") or (o is rec and o["label"] == "As proposed"
                                                                             and task) else "report"
            if o["words"]:
                o["description"] = WORDS_REPORTED
        o["base"] = o["description"]
    if rec is not None:
        tail = pick.split(":", 1)[1].strip().rstrip(".").strip() if ":" in pick else ""
        rec["description"] += f" Recommended: {tail or parts.get('Goal') or REC_FALLBACK}"
    skips = rec is not None and rec["land"] in SKIP_LANDS and not (closure and rec["land"] == "defer")
    skip = rec if skips else next(o for o in opts if o["land"] == "none")
    rows = [{"label": "Why", "text": first["why"], "role": "why"},
            {"label": "Since", "text": first["since"] or "not recorded"}]
    if source == SIGN_HOLD:   # p72-6: where he signs in, and what he opens to do it
        rows += [{"label": "Sign in on", "text": ", ".join(first["signed_out"])}] if first["signed_out"] else []
        rows.append({"label": "Open", "text": sign_hold_session(first["launch"])})
    lines = str(first["detail"] or "").split("\n")
    if step == "step":   # the step in his words, and the plain names of what waits on it
        rows += [{"label": "Your step", "text": line[len("step: "):]} for line in lines if line.startswith("step: ")]
        waits = [re.findall(r"\[\[([^\]]+)\]\]", line) for line in lines if line.startswith("waiting on it: ")]
        if waits and waits[0]:
            rows.append({"label": "Waiting on it", "text": step_waiting(rr, walk, waits[0])})
    elif step == "step-row":
        row_entry = walk.index.get(step_row.lower())
        rows.append({"label": "Waits on", "text": f"{plain_name(step_row, row_entry[1] if row_entry else None)} ("
                                                  f"{project_label(rr, row_entry[1]) if row_entry else 'no project'})"})
    if pick or overturn:
        rows.append({"label": "Proposal", "text": pick or overturn})
        rows += [{"label": k, "text": parts[k]} for k in ("What", "Goal", "Options") if parts.get(k)]
    rows.append({"label": "If you skip it", "text": f"{skip['label']}: {skip['base']}"})
    gate_text = entry[1].section_text(rr.GATE_PENDING_SECTION) if source == "gate" and entry else None
    more = [{"label": "Text", "text": "\n".join(i["text"] for i in items)}]
    details = [i["detail"] for i in items if i["detail"]]
    if details:
        more.append({"label": "Detail", "text": "\n".join(details)})
    if ro:
        more.append({"label": "Rollout", "text": f"[[{ro}]]"})
    more.append({"label": "Project", "text": first["project"]})
    if gate_text is not None:
        more.append({"label": "Gated inputs", "text": gate_text})
    asked = [o for o in opts if o["label"] not in WORDS_LABELS]
    asked, cut = asked[:ASK_MAX], asked[ASK_MAX:]
    if len(asked) < 2:
        asked += [o for o in opts if o["words"] and o not in asked][:1]
    said = f" Proposed: {pick}." if pick else f" {overturn.rstrip('.')}." if overturn else ""
    q = f"{first['why'] or name}{said}" + (
        " Its gated inputs are printed above." if source == "gate" else
        f" {sign_hold_how(first['signed_out'], first['launch'])}" if source == SIGN_HOLD else "") + (
        f" Or say: {', '.join(o['label'] for o in cut)}." if cut else "")
    keys = [stop_key(rr, i["source"], i["text"]) for i in items]
    # p72-7: what a board ruling was asked on, its stop keys and its proposal (a re-mark keeps the keys)
    stop = {"source": source, "kind": kind, "rollout": ro, "task": task, "live": live, "keys": keys,
            "askKey": rr._pass_mark_key("asked", "\n".join(keys) + "\n" + proposal), "question": question}
    if "dependants" in extras:
        stop["dependants"] = extras["dependants"]
    if closure is not None:
        stop["closure"] = closure
    if step == "step":   # serial_extras' shape: what his Done frees beside it (orient § 3.7's `step-done` land)
        stop["dependants"] = [{"slug": d, "state": "left out", "owner": "his"}
                              for d in (step_dependants or {}).get(task.lower(), [])]
    if source == SIGN_HOLD and kind == SIGN_HOLD_ROOM:   # p72-6: put once, then recorded (`stops-seen --put`)
        stop["once"] = True
    card = {"id": None, "item": name, "rows": rows}
    if gate_text is not None:
        card["gateText"] = gate_text
    card.update(more=more, options=[{"label": o["label"], "description": o["description"], "land": o["land"],
                                     **({"asks_words": True} if o["words"] else {}),
                                     **({"claims": o["claims"], "probe": o["probe"]} if o.get("claims") else {})}
                                    for o in opts],
                recommended=rec["label"] if rec is not None else None, skip=skip["label"],
                action=f"{skip['label']}?", stop=stop,
                ask={"question": q, "header": STOP_HEADERS.get(source, "Stop"), "multiSelect": False,
                     "options": [{"label": o["label"], "description": o["description"]} for o in asked]})
    return card


def seen_path():
    """The orient's seen stamps: $THREAD_ORIENT_SEEN_FILE, else ${XDG_STATE_HOME:-~/.local/state}/thread/orient-seen.json
    (background_job.py's state_path rule): one file per Mac."""
    v = os.environ.get("THREAD_ORIENT_SEEN_FILE")
    if v:
        return Path(os.path.expanduser(v))
    base = os.environ.get("XDG_STATE_HOME") or os.path.join(os.path.expanduser("~"), ".local", "state")
    return Path(base) / "thread" / "orient-seen.json"


def read_seen(path, warns):
    """The seen file's (stamps {normed project: stamp}, put {stop key: stamp}: the `stop.once` cards already put, p72-6,
    {} when the file holds none): a missing file is ({}, {}); one that cannot be read, or is not {"v": 1, "projects":
    {...}}, is ({}, {}) with one WARN."""
    try:
        raw = Path(path).read_text(encoding="utf-8")
    except FileNotFoundError:
        return {}, {}
    except (OSError, UnicodeDecodeError) as e:
        warns.append(f"WARN: the seen stamps {path} cannot be read ({e}): none is read")
        return {}, {}
    try:
        d = json.loads(raw)
    except ValueError:
        d = None
    if not isinstance(d, dict) or d.get("v") != 1 or not isinstance(d.get("projects"), dict):
        warns.append(f"WARN: the seen stamps {path} are not {{\"v\": 1, \"projects\": {{...}}}}: none is read")
        return {}, {}
    put = d["put"] if isinstance(d.get("put"), dict) else {}
    return tuple({str(k): v for k, v in m.items() if isinstance(v, str)} for m in (d["projects"], put))


def cmd_stops_seen(args, rr) -> int:
    """`stops-seen` (p71-5): stamp a project's last default orient, keeping the later stamp, and record each `stop.once`
    card put (p72-6, `--put`), keeping its first stamp (the module docstring)."""
    at = iso_of(args.at, "--at")
    keys = args.put or []
    for k in keys:
        if not re.fullmatch(r"[0-9a-f]{12}", k):
            die(f"--put {k}: not a stop key (12 hex digits)")
    if args.project is None and not keys:
        die("stops-seen needs a --project, a --put or both")
    project = norm_project(rr, args.project) if args.project is not None else None
    if args.project is not None and not project:
        die(f"--project {args.project}: names no project")
    path, warns = seen_path(), []
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path.with_name(path.name + ".lock"), "a") as lock:   # racing orients keep each project's stamp
            fcntl.flock(lock, fcntl.LOCK_EX)
            stamps, put = read_seen(path, warns)
            old = rr._parse_ts(stamps.get(project)) if stamps.get(project) else None
            later, new = project is not None and (old is None or at > old), [k for k in keys if k not in put]
            if later:
                stamps[project] = stamp_z(rr, at)
            put.update(dict.fromkeys(new, stamp_z(rr, at)))
            if later or new:
                fd, tmp = tempfile.mkstemp(prefix=f".{path.name}-", dir=str(path.parent))
                try:
                    with os.fdopen(fd, "w", encoding="utf-8") as f:
                        f.write(json.dumps({"v": 1, "projects": stamps, **({"put": put} if put else {})},
                                           ensure_ascii=False) + "\n")
                    os.replace(tmp, path)
                except BaseException:
                    try:
                        os.unlink(tmp)
                    except OSError:
                        pass
                    raise
    except OSError as e:
        die(f"the seen stamps {path} cannot be written: {e}")
    for w in warns:
        print(w, file=sys.stderr)
    print(json.dumps({"project": project, "seen": stamps[project] if project is not None else None,
                      **({"put": keys} if keys else {})}, ensure_ascii=False))
    return 0


def board_rulings(rr, lines, cards, left, warns):
    """`stop-cards --board-ruling` (p72-7, ADR 0090 § p72-7 d2 and d3): one `ruled[]` row per line, in order, {line,
    task, rollout, asked, option, skip, words, status, why, land, card, cardIds}, and beside it the cards a `put` row
    keeps (their ids are set once the ids are). A `taken` row's card leaves `cards` (mutated) and rides whole in `card`.
    A line that does not read is `unread` with one WARN; a line no card of `cards` matches (its task, and its rollout
    when it names one, case folded) is `gone`, its why a `left` row's, else an earlier take's, else none."""
    ruled, putting, taken = [], [], []

    def fold(v):
        return (v or "").casefold()

    def names(r, task, ro):
        return fold(task) == fold(r["task"]) and (r["rollout"] is None or fold(ro) == fold(r["rollout"]))

    for line in lines:
        r = parse_board_ruling(rr, line)
        row = {"line": line, **(r or dict.fromkeys(("task", "rollout", "asked", "option", "words"))),
               "skip": bool(r and r["skip"]), "status": None, "why": None, "land": None, "card": None, "cardIds": []}
        held = []
        if r is None:
            row.update(status="unread", why=RULED_WHY["unread"])
            warns.append(f"WARN: --board-ruling {line}: the line does not read; nothing is taken from it")
        else:
            cands = [c for c in cards if names(r, c["stop"]["task"], c["stop"]["rollout"])]
            if not cands:
                out = next((x["why"] for x in left if names(r, x["task"], x["rollout"])), None)
                before = any(names(r, t["stop"]["task"], t["stop"]["rollout"]) for t in taken)
                row.update(status="gone", why=out or RULED_WHY["taken-before" if before else "gone"])
            else:
                offering = [(c, o) for c in cands for o in c["options"] if fold(o["label"]) == fold(r["option"])]
                card, o = offering[0] if len(offering) == 1 else (None, None)
                why = RULED_WHY["offered"] if not offering else RULED_WHY["twice"] if card is None else \
                    RULED_WHY["asked"] if r["asked"] and r["asked"] != card["stop"]["askKey"] else \
                    RULED_WHY["skip"] if r["skip"] and fold(r["option"]) != fold(card["skip"]) else \
                    RULED_WHY["land"] if o["land"] not in BOARD_LANDS else \
                    RULED_WHY["words"] if o.get("asks_words") and not r["words"] else None
                if why is None:
                    cards.remove(card)
                    taken.append(card)
                    row.update(status="taken", land=o["land"], card=card)
                else:
                    held = cands
                    row.update(status="put", why=why.format(option=o["label"] if o else r["option"],
                                                            land=o["land"] if o else None))
        ruled.append(row)
        putting.append(held)
    return ruled, putting


def cmd_stop_cards(args, rr) -> int:
    """`stop-cards` (p71-5): his stops of the named projects as cards, and their Cleared for you lines since the
    project's last default orient, one JSON line (the module docstring)."""
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    now = now_of(args)
    since_flag = iso_of(args.since, "--since") if args.since else None
    projects, warns = args.project or [], []
    wants = {norm_project(rr, p) for p in projects}
    items, walk = needs_reading(rr, tasks_dir, now, args.gh_bin, warns)
    seen_wanted = bool(projects) and since_flag is None   # the file is read only for a stamp or a room hold
    stamps, put = read_seen(seen_path(), warns) if seen_wanted or any(i["kind"] == SIGN_HOLD_ROOM for i in items) \
        else ({}, {})

    def ours(i):
        return not wants or bool(wants & {norm_project(rr, x) for x in str(i["project"] or "").split(",")})

    def carded(i):
        """An item of his, or (p72-6) a room hold a sign-in would end sooner whose card was not put before."""
        return i["owner"] == "his" or (i["source"] == SIGN_HOLD and bool(i["signed_out"])
                                       and stop_key(rr, SIGN_HOLD, i["text"]) not in put)

    # A hands-on step (p67-2): a dependant's item (state 3b) folds into its row's step card when that card is in this
    # call, which carries it in `stop.dependants`; a freed row is listed in freed[], never a card.
    step_dependants, step_rows = {}, set()
    for i in items:
        step, row = step_card_of(i)
        if step == "step-row":
            step_dependants.setdefault(row.lower(), []).append(i["task"])
        elif step == "step" and i["owner"] == "his" and ours(i):
            step_rows.add(row.lower())
    freed = [{"task": i["task"], "project": i["project"]} for i in items
             if i["source"] == "left-out" and i["act"] == STEP_DONE_ACT and ours(i)]
    groups = {}
    for n, i in enumerate(items):
        step, row = step_card_of(i)
        if step == "step-row" and row.lower() in step_rows:
            continue
        k = ("gate", (i["rollout"] or "").casefold(), i["task"].casefold()) if i["source"] == "gate" and i["task"] \
            else ("one", n)
        groups.setdefault(k, []).append(i)
    beside = {(rr._wikilink_slug(rr._scalar(v)) or "").casefold() for v in args.left_to_repair or ()}
    round_gates = {(rr._wikilink_slug(rr._scalar(v)) or "").casefold() for v in args.left_to_round or ()}
    cards, left = [], []
    for g in groups.values():
        if not any(carded(i) and ours(i) for i in g):
            continue
        card = stop_card(rr, tasks_dir, walk, g, now, step_dependants)
        s = card["stop"]
        why = REPAIR_BESIDE_WHY if (s["rollout"] or "").casefold() in beside and s["source"] in \
            REPAIR_SOURCES + ("merge-setting",) else ROUND_WHY if s["source"] == "gate" and \
            (s["task"] or "").casefold() in round_gates else None
        if why:
            left.append({"rollout": s["rollout"], "task": s["task"], "source": s["source"], "why": why})
        else:
            cards.append(card)
    ruled, putting = board_rulings(rr, args.board_ruling or (), cards, left, warns)
    for n, card in enumerate(cards, 1):
        card["id"] = f"s{n}"
    for row, held in zip(ruled, putting):
        row["cardIds"] = [c["id"] for c in held]
    seen = stamps.get(norm_project(rr, projects[0])) if seen_wanted else None
    seen_at = rr._parse_ts(seen) if seen else None
    if seen and seen_at is None:
        warns.append(f"WARN: the seen stamp {seen} of {projects[0]} is no time: since reads now less {SEEN_DAYS} days")
    since, frm = (since_flag, "flag") if since_flag is not None else (seen_at, "seen") if seen_at is not None else (
        now - timedelta(days=SEEN_DAYS), "default")
    cleared, left_count = [], 0
    if projects:
        try:
            raw = cleared_lines(rr, since, now, projects, undone=True)
        except OSError as e:
            warns.append(f"WARN: Cleared for you cannot be read ({e}): no line is listed")
            raw = []
        left_count = sum(d.get("act") == "left" for d in raw)
        shown = sorted(((n, d) for n, d in enumerate(raw) if d.get("act") in STOP_CLEARED_ACTS),
                       key=lambda e: (line_at(e[1]), e[0]))
        cleared = [{"n": n, "ts": d.get("ts"), "act": d.get("act"), "did": d.get("did"), "undo": d.get("undo"),
                    "task": d.get("stopTask") or d.get("home"), "rollout": d.get("stopRollout")}
                   for n, (_i, d) in enumerate(shown, 1)]
    warns = list(dict.fromkeys(warns))
    for w in warns:
        print(w, file=sys.stderr)
    print(json.dumps({"projects": projects, "since": stamp_z(rr, since), "sinceFrom": frm, "until": stamp_z(rr, now),
                      "cards": cards, "leftOut": left, "ruled": ruled, "cleared": cleared, "leftCount": left_count,
                      "count": len(cards), "freed": freed, "warns": warns}, ensure_ascii=False))
    return 0


# ---- the month line ahead (p60-3) ---------------------------------------------------------------------------------------

SPEND_AHEAD_SCHEMA = "spend-ahead/1"
MONTH_HEADER = "Month line"
MONTH_OPTIONS = ("Go past the line for these tasks", "Keep the line")
MONTH_NAMES = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
               "November", "December")
YES_DESCRIPTION = ("Signs ahead for the {tasks} named: each then signs a spend it can price on its own month line, off the "
                   "shared line, up to US${limit} a spend and US${limit} a month{raised}: up to US${grant} this month "
                   "across them. A spend it cannot price, or one past a task's own line, still reaches you mid-run. The "
                   "limit stays on each task until it lands, a later run included.")
KEEP_DESCRIPTION = ("Records nothing. A spend that would take the month past US${limit} sets its task aside mid-run for "
                    "your sign-off, as now; the rest of the run goes on, and the next schedule puts this again.")
SHARED_TAGS = ("file:repo", "file:defaults", "built-in")   # the settings' shared month lines, in this order


def json_usd(value):
    """An amount as a JSON number: an int when whole, else a float to the cent."""
    d = Decimal(value)
    return int(d) if d == d.to_integral_value() else float(d.quantize(Decimal("0.01")))


def spend_words(how, unpriced, gates, line):
    """(the question's words, the record bullet's words) for one counted task; `line` is `the line's US$<L>`."""
    if how == "named":
        return "the limit you named for it", "the ceiling Lachy named for it, which still caps the task"
    if how == "amounts":
        return "the amounts its note names", "the amounts its note names"
    if how == "none":
        return f"its note names no amount, so {line}", f"it names no amount, so {line}"
    if unpriced == 0:
        words = "its spend gate" if gates == 1 else "its spend gates"
        return words, words
    if gates == 1:
        return f"its gate names no amount, so {line}", f"it names no amount, so {line}"
    words = f"its spend gates, {unpriced} naming no amount counted at {line}"
    return words, words


def other_sentence(other, fmt):
    """The question's sentence on this month's signings outside its line (otherLines), or "" when there are none."""
    if other["total"] <= 0:
        return ""
    parts = []
    if other["named"] > 0:
        parts.append(f"US${fmt(other['named'])} on limits you named for a task or a rollout")
    if other["shared"] > 0:
        tags = " and ".join(other["tags"])
        parts.append(f"US${fmt(other['shared'])} on the settings' {tags} line{'s' if len(other['tags']) > 1 else ''}")
    return f"Another US${fmt(other['total'])} is signed this month outside this line: {', '.join(parts)}."


def cmd_spend_ahead(args, rr) -> int:
    """`spend-ahead` (p60-3): the month line ahead of a run, read-only, one JSON line (the module docstring)."""
    if args.repo is not None and args.rollout is not None:
        die("spend-ahead takes --repo or --rollout, or neither (a serial set), never both")
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    local = now_of(args).astimezone()
    month, label = local.strftime("%Y-%m"), f"{MONTH_NAMES[local.month - 1]} {local.year}"
    slugs = list(dict.fromkeys(rr._wikilink_slug(s) or s.strip() for s in args.tasks.split(",") if s.strip()))
    try:
        gi = rr._gated()
    except Exception as e:  # noqa: BLE001 — a module that will not load is the script's exit-2 condition
        die(f"cannot load gated_inputs.py: {e}")

    def fail(why):
        print(f"unfinished-rollout: spend-ahead: {why}", file=sys.stderr)
        return 1

    # The limit, before any task is read and never from a task note: a counted task holds no stamp of its own.
    rollout_path = None
    if args.rollout is not None:
        rollout_path = tasks_dir / f"{rr._wikilink_slug(args.rollout) or args.rollout.strip()}.md"
        try:
            limit, err = rr._standing_limit(None, rr.Note(rollout_path))
        except (OSError, UnicodeDecodeError, ValueError) as e:
            return fail(f"the rollout note {rollout_path} cannot be read ({e})")
    else:
        try:
            mod = rr._settings_module()
        except Exception as e:  # noqa: BLE001
            return fail(f"rollout settings refused: rollout-settings.py would not load: {e}")
        try:
            limit, err = rr._settings_limit(
                mod.resolve(repo=None if args.repo is None else os.path.expanduser(args.repo))["settings"])
        except mod.SettingsError as e:
            limit, err = None, f"rollout settings refused: {e}"
        except Exception as e:  # noqa: BLE001
            limit, err = None, f"rollout settings refused: rollout-settings.py failed: {e}"
    if err:
        return fail(err)
    cap, source = limit["value"], limit["source"]
    try:
        with open(os.path.expanduser(args.rank), encoding="utf-8") as f:
            rows = json.load(f)["tasks"]
        if not isinstance(rows, list):
            raise ValueError("its tasks is not a list")
    except (OSError, UnicodeDecodeError, ValueError, KeyError, TypeError) as e:
        return fail(f"the rank {args.rank} cannot be read ({e})")
    rows = {t["slug"].casefold(): t for t in rows if isinstance(t, dict) and isinstance(t.get("slug"), str)}

    counted, skipped = [], []
    for slug in slugs:
        path = tasks_dir / f"{slug}.md"
        try:
            text = path.read_text(encoding="utf-8")
            note = rr.Note(path, text)
        except (OSError, UnicodeDecodeError, ValueError) as e:
            return fail(f"[[{slug}]]: its note cannot be read ({e})")
        state = rr._queue_state(note)[0]
        if state != "queued":
            skipped.append({"slug": slug, "why": f"not queued ({state})"})
            continue
        raw = note.get(rr.SPEND_APPROVAL_KEY)
        if raw is not None:   # its own limit and month line: never counted, never asked again
            rec, value = gi.month_line_record(text), rr._stamp_value(raw, 0)
            if rec is not None and value is not None and value == rec["usd"]:
                why = "its own limit (the month-line answer's" + (f", asked {rec['asked']})" if rec["asked"] else ")")
            else:
                why = "its own limit (named)"
            skipped.append({"slug": slug, "why": why})
            continue
        gates = (rows.get(slug.casefold()) or {}).get("gates")
        graded = isinstance(gates, list) and "spend" in gates
        pending = any(gi.gate_kind(l) == "spend" for l in note.section_text(rr.GATE_PENDING_SECTION).split("\n"))
        reading = gi.spend_ahead(text)
        if not (graded or pending or reading["how"] == "named"):
            skipped.append({"slug": slug, "why": "no spend gate recorded"})
            continue
        counted.append((slug, reading))

    signed, other = Decimal(0), {"total": Decimal(0), "named": Decimal(0), "shared": Decimal(0), "tags": []}
    if cap > 0:   # the line's signings, read as approve-gates --standing reads them, never locked
        key = rr._month_line_key(source, "", None if rollout_path is None else os.path.realpath(str(rollout_path)))
        ledger = rr._StandingLedger(tasks_dir, rollout_path, month, True)
        try:
            spent, why = ledger.spent(key)
            sums, why = (None, why) if why else ledger.lines()
        except OSError as e:
            return fail(f"this month's standing approvals cannot be read ({e})")
        if why:
            return fail(why)
        signed = spent
        for k, usd in sums.items():
            if k == key or k == rr.UNTAGGED:
                continue
            if k[0] in ("task", "rollout"):
                other["named"] += usd
            else:
                other["shared"] += usd
                if usd > 0 and k[0] not in other["tags"]:
                    other["tags"].append(k[0])
        other["tags"].sort(key=lambda t: SHARED_TAGS.index(t) if t in SHARED_TAGS else len(SHARED_TAGS))
        other["total"] = other["named"] + other["shared"]

    fmt = gi.format_usd
    tasks = []
    for slug, r in counted:
        usd = r["usd"] + r["unpriced"] * cap
        exact = r["how"] == "gates" and r["exact"] and r["unpriced"] == 0
        stamp = max(cap, int(usd.to_integral_value(rounding=ROUND_CEILING))) if exact else cap
        words, bullet = spend_words(r["how"], r["unpriced"], r["gates"], f"the line's US${fmt(cap)}")
        tasks.append({"slug": slug, "usd": usd, "how": r["how"], "unpriced": r["unpriced"], "malformed": r["malformed"],
                      "stamp": stamp, "covered": usd <= stamp, "words": words, "bullet": bullet})
    add = sum((t["usd"] for t in tasks), Decimal(0))
    total, grant = signed + add, sum(t["stamp"] for t in tasks)
    # A counted task is needed: with none, a month already past the line (an untagged line, a limit lowered mid-month)
    # would put a sign-off whose yes records nothing.
    ask = cap > 0 and bool(tasks) and total > cap

    questions, record = [], []
    if ask:
        def phrase(t):
            extra = ""
            if t["stamp"] > cap:
                extra = f"; above US${fmt(cap)} for one task: a yes signs it up to US${fmt(t['stamp'])}"
            elif not t["covered"]:
                extra = (f"; above US${fmt(cap)} for one task: a yes covers US${fmt(cap)} of it, so its spend may still "
                         "reach you mid-run")
            return f"[[{t['slug']}]] US${fmt(t['usd'])} ({t['words']}{extra})"
        text = (f"{label}'s standing approvals look set to cross the US${fmt(cap)} month line ({source}). Signed so "
                f"far: US${fmt(signed)}. This run could add US${fmt(add)}: {', '.join(phrase(t) for t in tasks)}. "
                f"Together: US${fmt(total)}.")
        sentence = other_sentence(other, fmt)
        text += f" {sentence}" if sentence else ""
        raised = [t for t in tasks if t["stamp"] > cap]
        n = len(tasks)
        yes = YES_DESCRIPTION.format(
            tasks=f"{n} task{'' if n == 1 else 's'}", limit=fmt(cap), grant=fmt(grant),
            raised=(" (" + ", ".join(f"for [[{t['slug']}]], US${fmt(t['stamp'])}" for t in raised) + ")") if raised else "")
        questions.append({"question": text, "header": MONTH_HEADER, "multiSelect": False,
                          "options": [{"label": MONTH_OPTIONS[0], "description": yes},
                                      {"label": MONTH_OPTIONS[1], "description": KEEP_DESCRIPTION.format(limit=fmt(cap))}]})
        record = [{"slug": t["slug"], "spend_approval_usd": t["stamp"],
                   "line": gi.month_line_bullet("schedule", label, signed, cap, source, add, t["usd"], t["bullet"],
                                                t["stamp"])} for t in tasks]

    head = f"Month line: {label} US${fmt(signed)} signed of the US${fmt(cap)} line ({source}); "
    if cap == 0:
        statement = f"Month line: standing approval off ({source} 0): every spend gate reaches you mid-run; nothing asked."
    elif not tasks:
        statement = head + "this run holds no spend its grades name: nothing asked."
    elif ask:
        statement = head + f"this run could add US${fmt(add)}, together US${fmt(total)}: asked."
    else:
        statement = head + f"this run could add US${fmt(add)}: under the line, nothing asked."
    out = {"schema": SPEND_AHEAD_SCHEMA, "month": month, "ask": ask, "line": {"source": source, "limit": cap},
           "signed": json_usd(signed),
           "otherLines": {"total": json_usd(other["total"]), "named": json_usd(other["named"]),
                          "shared": json_usd(other["shared"]), "tags": other["tags"]},
           "add": json_usd(add), "total": json_usd(total), "grant": grant,
           "tasks": [{"slug": t["slug"], "usd": json_usd(t["usd"]), "how": t["how"], "unpriced": t["unpriced"],
                      "malformed": t["malformed"], "stamp": t["stamp"], "covered": t["covered"], "words": t["words"]}
                     for t in tasks],
           "skipped": skipped, "questions": questions, "record": record, "statement": statement}
    print(json.dumps(out, ensure_ascii=False))
    return 0


# ---- the clone verb and the branch check (ADR 0064) -------------------------------------------------------------------

def cmd_clone(args, rr) -> int:
    """`clone` (ADR 0064; schedule § 0 step 3, estate-scan.py): which rollout clone this project's parallel rollout on
    --repo's repo runs from. One stdout line: `default` or `project <slug>` (exit 0), `refuse <slugs>` (exit 3)."""
    local = Path(os.path.expanduser(args.repo))
    if not local.is_dir():
        die(f"--repo {args.repo}: not a directory")
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    load_sc()
    git, env, warns, warned = SC.Git(), git_env(), [], set()
    top = git.toplevel(str(local))
    if top is None:
        die(f"--repo {args.repo}: not in a git work tree")
    sr = SelfRollout(env)
    mine = {norm_project(rr, args.project)} - {""}

    def refused(line, errors):
        return finish(warns, line, 3, list(errors) + would_take(rr, args, tasks_dir, mine))

    if sr.twin(top) is not None:
        warns.append(f"WARN: --repo {args.repo} is itself a rollout clone ({top}, of {sr.twin(top)}): its Local: line "
                     "names the clone, so this project's rollout runs from it as is")
        return finish(warns, "default", 0)
    slug = project_slug(rr._wikilink_slug(args.project) or args.project)
    has_p = clone_slug_ok(slug)
    if not has_p:
        warns.append(f"WARN: project slug {slug or '(empty)'} takes no clone of its own (empty, or it ends in -rollout, "
                     "so its clone would read as another's)")
    d_clone, p_clone = f"{top}-rollout", f"{top}-{slug}-rollout"
    same_repo, _origin = same_repo_rule(rr, local, env, warns)
    cands = []
    for path, note, _w in rollout_notes(rr, tasks_dir, archive=False):
        if rr._status(note) in CLOSED or shape_of(rr, path.stem, note, warns, warned) == "serial" or \
                not same_repo(path.stem, note):
            continue
        c = note_state(rr, path, note, tasks_dir, set())
        root = rr._project_root(note)
        if c["complete"] or root is None or not root.exists():
            continue
        c.update(state=state_line(c), root=str(root),
                 checkout=(git.toplevel(str(root)) if root.is_dir() else None) or os.path.realpath(root),
                 mine=bool(slug) and any(project_slug(rr._wikilink_slug(rr._scalar(v)) or "") == slug
                                         for v in note.get_list("projects")))
        cands.append(c)

    def takers(clone):
        """Another project's candidates that block `clone`: rooted in it, or in place at T (blocking every clone)."""
        return [c for c in cands if not c["mine"] and c["checkout"] in (clone, top)]

    parent, base = os.path.dirname(top), os.path.basename(top)

    def clone_x(co):
        """'' for D, x for a sibling `<base(T)>-<x>-rollout` whose in-place twin is T, else None."""
        b = os.path.basename(co)
        if os.path.dirname(co) != parent or not b.endswith("-rollout"):
            return None
        if b == f"{base}-rollout":
            x = ""
        elif b.startswith(f"{base}-") and len(b) > len(base) + 1 + len("-rollout"):
            x = b[len(base) + 1:-len("-rollout")]
        else:
            return None
        return x if sr.twin(co) == top else None

    # 1. Reuse by recorded root: this project's candidates rooted in a rollout clone of T.
    own = {}
    for c in cands:
        x = clone_x(c["checkout"]) if c["mine"] else None
        if x is not None:
            own.setdefault(c["checkout"], (x, []))[1].append(c)
    if len(own) >= 2:
        mineall = sorted((c for _x, cs in own.values() for c in cs), key=lambda c: c["slug"].lower())
        lines = [f"[[{c['slug']}]] ({c['label']}; {c['state']}) runs from {c['checkout']}" for c in mineall]
        lines.append(f"this project's unfinished rollouts on this repo run from {len(own)} clones "
                     f"({', '.join(sorted(own))}): one clone per (repo, project) (ADR 0064): let one finish, or "
                     "/thread:status then /thread:repair, then re-run")
        return refused("refuse " + ",".join(c["slug"] for c in mineall), lines)
    if own:
        k, (x, cs) = next(iter(own.items()))
        held = takers(k)
        if not held:
            return finish(warns, "default" if x == "" else f"project {x}", 0)
        warns.append(f"WARN: this project's {links(c['slug'] for c in cs)} runs from {k}, which another project's "
                     f"{links(c['slug'] for c in held)} also holds: its clone is chosen afresh")
    # 2. The default clone, unless another project's rollout holds it.
    if not takers(d_clone):
        return finish(warns, "default", 0)
    # 3. This project's own clone: P defined, not held, and colliding with no checkout (it need not exist).
    collision = None
    if has_p and not takers(p_clone):
        rc, _out, err = sr.resolve(local, slug)
        if rc in (0, 4):
            return finish(warns, f"project {slug}", 0)
        if rc != 3:
            die(f"self-rollout-check.sh --resolve {args.repo} {slug} exited {rc}: "
                f"{next((ln for ln in reversed(err.splitlines()) if ln.strip()), 'no stderr')}")
        collision = next((ln for ln in err.splitlines() if "is not a usable rollout clone" in ln),
                         next((ln for ln in err.splitlines() if ln.strip()), f"{p_clone} collides"))
    # 4. Refuse: every taker of D and P.
    held = {c["slug"]: c for c in takers(d_clone) + (takers(p_clone) if has_p else [])}
    keys = sorted(held, key=str.lower)
    lines = [f"[[{k}]] ({held[k]['label']}; {held[k]['state']}) runs from {held[k]['checkout']}: "
             + ("in place, so it holds every clone of this repo" if held[k]["checkout"] == top else
                "another project's rollout holds that clone") for k in keys]
    if collision:
        lines.append(collision)
    lines.append(f"this project's parallel rollout on this repo has no clone free (ADR 0064): wait for one of them to "
                 "finish, or /thread:status then /thread:repair, then re-run")
    return refused("refuse " + ",".join(keys), lines)


def cmd_branches(args, rr) -> int:
    """`branches` (ADR 0064; schedule step 5's Branch check): each named task's branch `audit-fix/<shortAlias(slug)>`
    against the unlanded tasks of every other unfinished parallel rollout on the same repo, and against the earlier
    named tasks. One `collide <slug> <branch> <[[rollout]] | -> [[<task>]]` line per collision, and one `unslug
    [[<task>]] <slug | ->` line per task whose name is not a slug (p47-6; `-` when it folds to no slug), else `none`."""
    repo = Path(os.path.expanduser(args.repo))
    if not repo.is_dir():
        die(f"--repo {args.repo}: not a directory")
    tasks_dir = Path(os.path.expanduser(args.tasks_dir))
    if not tasks_dir.is_dir():
        die(f"tasks dir {tasks_dir} not found")
    slugs = [rr._wikilink_slug(x) or x.strip() for x in args.tasks.split(",") if x.strip()]
    if not slugs:
        die("--tasks names no task")
    load_sc()
    warns, warned = [], set()
    same_repo, repo_origin = same_repo_rule(rr, repo, git_env(), warns)
    if repo_origin is None:
        warns.append(f"WARN: --repo {args.repo} is not a git repo with an origin here: matched on its path only")
    want = {x.lower() for x in slugs}
    taken = []  # (branch, task, rollout)
    for path, note, _w in rollout_notes(rr, tasks_dir, archive=False):
        if rr._status(note) in CLOSED or shape_of(rr, path.stem, note, warns, warned) == "serial" or \
                not same_repo(path.stem, note, warn=False):
            continue
        for tp, t in rr._scan(path, tasks_dir)[0]:
            if tp.stem.lower() not in want and rr._queue_state(t)[0] in UNLANDED:
                taken.append((f"audit-fix/{short_alias(tp.stem)}", tp.stem, path.stem))
    out, first = [], {}
    for x in slugs:
        if project_slug(x) != x:
            out.append(f"unslug [[{x}]] {project_slug(x) or '-'}")
            continue
        br = f"audit-fix/{short_alias(x)}"
        out += [f"collide {x} {br} [[{ro}]] [[{t}]]" for b, t, ro in sorted(taken, key=lambda e: (e[2], e[1])) if b == br]
        if br in first:
            out.append(f"collide {x} {br} - [[{first[br]}]]")
        else:
            first[br] = x
    return finish(warns, "\n".join(out) or "none", 0)


def finish(warns, line, code, errors=()):
    for w in warns:
        print(w, file=sys.stderr)
    for e in errors:
        print(e, file=sys.stderr)
    print(line)
    return code


def main() -> int:
    p = Parser(prog="unfinished-rollout.py", description="At most one unfinished parallel rollout per repo and "
                                                         "project, each in its own clone; serial chains limited by "
                                                         "surfaces (schedule § 0, § Serial path).")
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check", help="print none | supersede | interrupted | file | join | refuse for this repo or chain")
    c.add_argument("--shape", choices=("parallel", "serial"), default="parallel",
                   help="parallel (schedule § 0, the default) or serial (schedule § Serial path S3)")
    c.add_argument("--repo", default=None, help="the target repo (the path schedule § 0 resolved); parallel only")
    c.add_argument("--surface", action="append", default=None,
                   help="one of the chain's surface tokens, as serial-chains.py printed it (repeatable); serial only")
    c.add_argument("--checkout", action="append", default=None,
                   help="one of the chain's checkouts, as serial-chains.py printed it (repeatable); serial only")
    c.add_argument("--project", default=None, help="the project schedule targets (a name or [[wikilink]])")
    c.add_argument("--tasks", default=None, help="comma-separated task slugs (a --tasks run): their shared projects")
    c.add_argument("--regenerate", action="store_true", help="this run may supersede (schedule --regenerate)")
    c.add_argument("--resume", default=None,
                   help="a resuming rollout's slug (ADR 0060): its writes against what the others hold for it")
    c.add_argument("--surface-wait", dest="surface_wait", action="store_true",
                   help="execute § 4.5's Surface re-check only (--shape parallel --resume): it owns the rollout's "
                        "surface-wait marker (P41-3)")
    c.add_argument("--running", default=None,
                   help="with --surface-wait: the lead's live task-call and seeded-revise slugs, comma-separated "
                        "(\"\" when none)")
    c.add_argument("--after-none", dest="after_none", action="store_true",
                   help="schedule step 6's second read, run just before the Write once § 0 read none (p65-3): joins a "
                        "note of this project written since, never supersedes")
    c.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    h = sub.add_parser("hold", help="what one rollout holds against the others (ADR 0060): one JSON line")
    h.add_argument("--rollout", required=True, help="the rollout note's slug (or [[wikilink]])")
    h.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    r = sub.add_parser("running", help="print the rollouts that may have a lead running on the primary checkout")
    r.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    k = sub.add_parser("pickups", help="the Pickup sweep (schedule § 1.2): open tasks on this repo that may join")
    k.add_argument("--repo", required=True, help="the target repo (the path schedule § 0 resolved)")
    k.add_argument("--tasks", required=True, help="comma-separated candidate slugs (step 1's set)")
    k.add_argument("--misfit", action="append", default=None,
                   help="<slug>=<why>: a pool task the agent judged a misfit (repeatable)")
    k.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    cl = sub.add_parser("clone", help="which rollout clone this project's parallel rollout runs from (ADR 0064)")
    cl.add_argument("--repo", required=True, help="the project note's Local: path (the in-place checkout)")
    cl.add_argument("--project", required=True, help="the project schedule § 0 reads Local: for (a name or [[wikilink]])")
    cl.add_argument("--tasks", default=None, help="comma-separated task slugs (a --tasks run): a refusal names them")
    cl.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    b = sub.add_parser("branches", help="the Branch check (schedule step 5): named tasks whose branch another run uses")
    b.add_argument("--repo", required=True, help="the target repo (the path schedule § 0 resolved)")
    b.add_argument("--tasks", required=True, help="comma-separated task slugs, in queue order")
    b.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    u = sub.add_parser("unstarted", help="whether a rollout this session wrote still needs its lead started (close step 2)")
    u.add_argument("--rollout", required=True, help="the rollout note's slug (or [[wikilink]])")
    u.add_argument("--handoffs", action="append", default=None,
                   help="a docs/handoffs dir close's scan read (repeatable): a doc there with `launches:` names a launch")
    u.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    aw = sub.add_parser("awaited", help="whether anything builds each task a wait names (ADR 0082; close step 2)")
    aw.add_argument("--rollout", action="append", default=None,
                    help="a paused rollout's slug (repeatable): its ## Pause log links and its tasks' dependencies")
    aw.add_argument("--task", action="append", default=None, help="an awaited task's slug or [[wikilink]] (repeatable)")
    aw.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    wl = sub.add_parser("waiting", help="the Waiting list (ADR 0076): which serial chain starts next, and the room")
    wl.add_argument("--now", default=None, help="the clock for the Capacity, Away and lease reads (an ISO time)")
    wl.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    ny = sub.add_parser("needs-you", help="every open needs-you item across every rollout, as one list (p48-1)")
    ny.add_argument("--now", default=None, help="the clock for a cool-down and the standing approval's month (ISO)")
    ny.add_argument("--gh-bin", default="gh", help="the gh executable a hold_until's PR is read through (tests stub it)")
    ny.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    st = sub.add_parser("stops", help="the Stops pass's list (p71-4): every system stop, broken wait and unrecorded act")
    st.add_argument("--now", default=None, help="the clock for the needs-you reading and the held reading (ISO)")
    st.add_argument("--gh-bin", default="gh", help="the gh executable needs-you and moving read through (tests stub it)")
    st.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    cf = sub.add_parser("cleared", help="Cleared for you (p71-4): the Stops pass's acts in a window, one JSON line")
    cf.add_argument("--since", required=True, help="the window's start (an ISO time)")
    cf.add_argument("--until", default=None, help="the window's end (an ISO time; default none)")
    cf.add_argument("--project", default=None, help="only the acts on this project's stops")
    sc = sub.add_parser("stop-cards", help="an orient's stop cards (p71-5): his stops of a project, and Cleared for you "
                                           "since its last default orient, one JSON line")
    sc.add_argument("--project", action="append", default=None,
                    help="a project whose his stops are carded (repeatable; none: every project, and no cleared[])")
    sc.add_argument("--left-to-repair", dest="left_to_repair", action="append", default=None,
                    help="a rollout a repair beside this session takes (repeatable): its stops are left out")
    sc.add_argument("--left-to-round", dest="left_to_round", action="append", default=None,
                    help="a task whose sign-off orient-all's round asks this pass (repeatable): its gate card is left out")
    sc.add_argument("--board-ruling", dest="board_ruling", action="append", default=None,
                    help="a needs-you board ruling line from the orient's prompt (repeatable, p72-7): a ruling landing "
                         "reshuffle, steer or step-done takes its card out (ruled[])")
    sc.add_argument("--since", default=None, help="cleared[]'s start (ISO; default the project's seen stamp, else 7 days)")
    sc.add_argument("--now", default=None, help="the clock for the needs-you reading, and cleared[]'s end (ISO)")
    sc.add_argument("--gh-bin", default="gh", help="the gh executable needs-you reads through (tests stub it)")
    sc.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    ss = sub.add_parser("stops-seen", help="stamp a project's last default orient (p71-5), keeping the later stamp, and "
                                           "record the once-only cards put (p72-6)")
    ss.add_argument("--project", default=None, help="the orient's project (a name or [[wikilink]]); optional with a --put")
    ss.add_argument("--put", action="append", default=None,
                    help="the stop key (stop.keys[0]) of a card put whose stop.once is true (repeatable): never put again")
    ss.add_argument("--at", required=True, help="the stamp: the stop-cards read's until (an ISO time)")
    sp = sub.add_parser("spend-ahead", help="the month line ahead of a run (p60-3): one JSON line, read-only")
    sp.add_argument("--rank", required=True, help="the Pre-flight's rank.json (each task's grade and its gates)")
    sp.add_argument("--tasks", required=True, help="comma-separated task slugs: the queue the round leaves, less kept")
    sp.add_argument("--repo", default=None, help="the Project root the run's tasks sign under (schedule § 0's path)")
    sp.add_argument("--rollout", default=None, help="a joined rollout's slug: its own stamp, else its Project root's")
    sp.add_argument("--now", default=None, help="the clock for the month (an ISO time)")
    sp.add_argument("--tasks-dir", default=str(DEFAULT_TASKS_DIR), help="task-note dir (default: the vault's Work/Tasks)")
    args = p.parse_args()
    if args.cmd == "check":
        # check --surface-wait's flags, validated before anything is loaded or touched, so a standing marker stays
        # byte-identical on any of these (P41-3).
        if args.surface_wait and (args.resume is None or args.shape == "serial"):
            die("--surface-wait is the parallel resume check's (--shape parallel --resume)")
        if args.surface_wait and args.running is None:
            die('--surface-wait needs --running <live slugs, "" when none>')
        if args.running is not None and not args.surface_wait:
            die("--running is --surface-wait's")
        if args.after_none and (args.shape == "serial" or args.resume is not None):
            die("--after-none is the parallel schedule's second read (step 6, p65-3): no --shape serial, no --resume")
    rr = load_rr()
    # Every verb here writes no note (but check --surface-wait's marker and stops-seen's seen stamp, neither a note), so
    # one walk of the tasks dir serves the whole process (p41-2): each serial note's _scan, leg.py's Chain (sharing this
    # rr) and this script's own reads share it, and nothing outlives the process.
    rr._share_walks()
    verbs = {"running": cmd_running, "check": cmd_check, "pickups": cmd_pickups, "unstarted": cmd_unstarted,
             "hold": cmd_hold, "clone": cmd_clone, "branches": cmd_branches, "waiting": cmd_waiting,
             "awaited": cmd_awaited, "needs-you": cmd_needs_you, "spend-ahead": cmd_spend_ahead, "stops": cmd_stops,
             "cleared": cmd_cleared, "stop-cards": cmd_stop_cards, "stops-seen": cmd_stops_seen}
    return verbs[args.cmd](args, rr)


if __name__ == "__main__":
    sys.exit(main())
