# Engine snapshot — which root a rollout's commands run from

The one rule for the root of every command that acts on a rollout (ADR 0043). Schedule, execute (§ 1.5), status,
repair, close (§ Under a Leg) and execute's `legs.md` cite this file instead of restating it. The script,
`skills/_shared/scripts/engine-snapshot.py`, is the one copy of the mechanics: its header states the stamp grammar,
the Primary test, the move rule, the prose-id rule and the retire keep-list; this file says when each applies. A
command taken from text read as a file runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## The engine root

Every command acting on a rollout runs with its **engine root**:

- the rollout's **Engine snapshot**, named on its note by `engine_snapshot:` (with `engine_sha:`);
- for a note that names none (scheduled before P29), the **Primary checkout**, when there is one (below)
  (reconcile-rollout.py's `_engine_reads_carried` reads that engine through `engine-snapshot.py`'s `engine_root`, its
  `git_primary` branch, the one copy of the mechanics, and keeps no copy of its own: ADR 0078 d1);
- otherwise the session's plugin root (a version-cache install).

The existing commands stay byte-identical: `${CLAUDE_PLUGIN_ROOT}` in them means the engine root, put in place of the
rendered root by the hand-over below. A session's rendered root is never a rollout's root by default: a Primary
checkout that moved (a pull, a branch, a dirty tree) reaches no rollout that runs on a snapshot.

## The Primary

`engine-snapshot.py`'s `git_primary()` (and `primary-hold.sh`, in bash, the same test). The plugin root counts only
when it is the toplevel of its own work tree: a version-cache copy, even one nested in another repo (the cache under
`~/.claude`, which is itself a git repo), has none, so `cut` exits 4 with no fetch and the rollout runs unstamped
from the plugin root. Only then is the Primary `dirname(--git-common-dir)`, which must itself be its own toplevel: the
root itself for a main checkout, and the main checkout for a snapshot or any other linked worktree.

## The hand-over and its prose id

`resolve` (and `cut`) print `prose: {verb, rootId, identical}`. The four rollout verbs (schedule, execute, status,
repair) carry git's `ident` attribute: each checkout expands the one prose-id marker in its hand-over block to the id
of that file as committed. The lead passes the hex it reads in the text it is following as `--prose-id`; a bare
`$Id$` (no hex) is no id, so it passes none.

- **identical** → keep following the text in hand, with the engine root in place of the rendered root in every
  command, file read, Workflow `scriptPath` and the heartbeat prompt.
- **not identical** → read `<root>/skills/<verb>/SKILL.md` as a file and follow it from § 1 (plugin-root.md).

Only the id carried by the text being followed counts, never a hash of a file on disk: the session rendered its
text when the plugin loaded, so a copy on disk may have moved since. The script never compares two copies on disk.
An edit made under an unchanged id line is caught when the running root's own copy still carries it.

## When resolve runs

Only at a verb's § 1 entry (a fresh invocation), and again after a compaction. A heartbeat, a cold resume, a Stage
re-send or a repair hand-off is no § 1 entry for a lead already in hand: it keeps the root it resolved. For a parallel
rollout's lead a script holds the second: the plugin's compaction hook counts the compaction and orders the re-entry,
and the heartbeat backs it up (execute § 1.5 *After a compaction*; ADR 0085 d3 and d4).

## Another rollout's commands

A command on another rollout (schedule's ten prior-acting commands on a superseded rollout, a lineage read, a
close-out) runs from that rollout's own `resolve` root: the Primary for an unstamped prior, never this run's snapshot.
So does a write to a rollout from a session that runs none: orient-all's Sign-off (§ 4) resolves the task's
`rollout:` and runs `approve-gates --tasks <slug> --rollout <its note>` from the `root` that prints. One exception:
schedule's `join` (ADR 0078 d6) runs from this run's own root, since a running rollout's snapshot predates it; it is
guard-exempt and writes only the cross-version forms below (§ Cross-version state).

Schedule's Pre-flight scripts (`estate-scan.py`, `estate-dispatch.py` `slices`, `preflight`, `record`,
`decided-for-you`, `place` and `log`, `estate-rank.py rank`) run from the session's own root: they are unguarded and write no
rollout note, and `record`'s `## Decisions (asked ahead <date>)` bullet and `decided-for-you`'s `## Decided for you
(<date>)` bullet into a carried queued task are forms every engine reads as note text (ADR 0047 § Build rulings;
ADR 0054). `place` (p83-1) is as safe: it removes `filed_by: lachy`, a key no earlier engine reads, and adds one
`## Notes` line, note text to every engine.

status's Carried line (status § 4), reflect § 17's carried read and close's `prove --tasks` also run
`reconcile-rollout.py prove` from the session's own root: prove is exempt from the guard and works across versions, so
the newest prove available reads every rollout's notes, whatever its engine (ADR 0078 d1).

## The refusal rule

The guarded scripts refuse a wrong root: exit 2, nothing written, and one stderr line starting `engine-snapshot:` that
names the root to re-run from. They are:

- `reconcile-rollout.py`, every verb but `status`, `fold-journals`, `moving`, `join`, `prove` and `felt-check`, and the
  Stops pass's `stops-record` and `sign-ruling` (and `triggers`, which names no note): it asks about the note `--rollout` (carry:
  `--from`) names, which `lane-hold` and `lane-ack` always take, and the rollout each `--tasks` slug's note (and, for
  `reconcile`, each result row's) names in its `rollout:`, so a task-keyed verb with `--rollout` left off (`reconcile`,
  `hand-back`, `mark-started`, `mark-integrating`, `origin-wait`, `mark-done`, `log-integration`, `bind-run`, `free-lane`, `hold`,
  `defer`, `approve-gates`) is guarded too;
- `git-env-canary.py`, `step-boundary.py begin` and `end`, `leg.py` but `status` and `wait-on`, `close-score.py`,
  `lead-integrate.py prepare`, `set-aside` and `call` (both forms), `merge-settings.py` but `rows` (ADR 0080: `free`, `restore` and
  `dismiss`, on the rollout the task note names), and `merge-task.sh` through `guard-pr`.

The exemptions run from any root: `reconcile-rollout.py status` writes nothing (status and the estate scan read every
rollout with it); `moving` writes nothing either, and is the Watchdog's reading of any rollout from any root (status §
The Watchdog's reading); `fold-journals` reads the note only for its role-call gate and writes only call-journal and
role-call lines to the Run record, cross-version state (below), a role-call line only where the rollout's engine reads
the kind; `join` (ADR 0078 d6) is run by a newer `/thread:schedule` on this project's running
rollout, whose snapshot predates the verb, and writes only the forms § Cross-version state names for it, under the same
note lock; `prove` writes only proof stamps, which every engine reads as landed, and gates each write a queue reads per
note on `_carry_readers` (the note's own rollout and the rollouts of its unstarted dependants): when that gate reads
False, `--land` and its readers re-check write the old engine's own form (owed, `status: done`) and a carry-back waits,
so it works across versions by design, like `fold-journals` (ADR 0078 d1; vault-grammar § Proven);
`reconcile-rollout.py triggers` names no note (no `--rollout`, no `--tasks`), so the guard finds nothing to ask about
and it runs from any root, unguarded: `due` writes nothing and `fire` writes only the `fired:` of the one `when:` entry
it ran; `step-boundary.py stands`, `leg.py status`, and `lead-integrate.py inputs` and `plan` only read; and
`lead-integrate.py verify`, `push` and `undo` follow a guarded `prepare` in one flow. The Stops pass's three writers
(p71-4, ADR 0090 § p71-4; `skills/repair/stops.md`) run from the live root on every rollout, whatever its snapshot,
because the pass reads one list across all of them and each writer must read that same list in-process:
`stops-record` writes a `## Stops pass` entry, which only `_pass_marks` reads (an older engine's note readers skip the
section), and a park's `status: parked` with `parked-by:`, forms every engine reads; `sign-ruling` writes
approve-gates' own signature (an `## Approved gates` line, `_sign_route`'s flip, a `## Notes` line, a `gate-signed` and
a `ready` line), which every engine reads as approve-gates', and its `--unsign` puts back the `## Gate pending` form
every engine reads; its `--publish` (p72-2, ADR 0090 § p72-2), run by a Leg on its own `in_progress` row, writes an
`## Approved gates` line `(approved <date>, settled publish, signed by its Leg on his ruling)`, which `GATE_ANNOT_RE`
reads as approve-gates' annotation, a `## Notes` line and a `## Stops pass` entry, and no `gate-signed` line; `leg.py wait-on` writes, under the same Leg lock, a row's `blocked-by:`, `status:` and `## Blocker
diagnosis` run and one Leg-log line in `set aside`'s grammar, which every live snapshot's `parse_log` reads, and on a
parallel note (p72-5, ADR 0090 § p72-5) a task's `blocked-by:`, `status: open` and `## Blocker diagnosis` run with its
`owner:` removed, and no Leg-log line and nothing in the rollout note, forms every engine's `next` reads as it reads
any `blocked-by:` dependency.

An `engine-snapshot:` line, whatever its exit code, means a wrong root, never the script's own failure: re-run the
same command once from the root it names. An unstamped note, an archived note whose snapshot is gone, and a task
note that names no rollout pass from any root; a live note whose snapshot is gone, moved or edited refuses with the
reason and the remedy.

## Schedule's cut

`/thread:schedule`'s first step runs `cut`: a fresh `git fetch` of origin's default branch and a detached, locked
worktree at `<primary>-snapshots/<sha12>`, shared by every rollout cut at that commit. The commit is the Green tip
(ADR 0084 d1: `green-tip.py`'s reading, the newest commit whose full suite passed, origin's tip in a repo that
publishes none): an unverified Green tip steps back to the newest verified commit before it, and with none the cut
cuts nothing (exit 3), never origin's tip. `cut --at <sha>` cuts at a named commit by hand, on Lachy's word only (ADR
0084 Decided for you 8: the one case the Green tip cannot serve is a break in the code that reads it). Never the
Primary's HEAD or working tree: a branch, an unpushed commit or a stale `origin/<default>` there reaches no rollout. Schedule then
writes the note, its queue and its task stamps with the snapshot's own scripts, and `adopt`, run from the snapshot,
stamps the note. A cut exit 4 (no git Primary) stamps nothing.

## The Reinstate's move

A rollout moves onto a newer snapshot only at its Reinstate, when `resolve` prints `move.due: true` (but for the two
moves below, § The Engine catch-up's move and § The held move):

- **parallel:** a hard pause (`paused:` with no `paused_for:`, or with `paused_for: quiet`, a Stage quiet's drained
  pause, p69-4; no `superseded_by:`, status neither done nor dropped), then `/thread:execute`;
- **serial:** the first Leg begun after a Leg whose close was `stopped` (`skills/execute/legs.md` § Close maps "pause
  the rollout" and "stop the chain" to it); a halted, stuck, lost or handed-off Leg moves nothing for a stamped chain.
- **unstamped:** (no `engine_snapshot:`, scheduled before P29 or by a cut exit 4): stamped at the parallel moment, and
  for a serial chain at its first Leg or the first Leg begun after any close, never while a Leg is open (a resume or
  a take-over: that Leg stays on the Primary until it closes); with no git Primary (a version-cache install) never
  due, so nothing is cut.

Execute § 1.5 then runs `cut`, the new snapshot's `adopt` and `resolve` again, once per invocation. A sign-off pause
never moves: `paused_for: sign-off` (ADR 0034) is the engine's own pause, not Lachy's moment, so `move.due` is false
and its reinstate keeps the signed-gate handles and their cache replay. To move a rollout that awaits sign-off, sign
or defer its gates and reinstate it; the next hard pause, then `/thread:execute`, is its move point. On a move or a
first stamp (adopt's `changed: true`), the lead drops its runIds and signed-gate handles from the old snapshot's calls
(a first stamp's are the Primary checkout's): they restart fresh. Nothing else moves a rollout but the
two moves below: no launch, heartbeat, cold resume, Stage re-send or repair hand-off, and never the lead's own
judgement, since a move drops the old snapshot's runIds and signed-gate handles (above); the Leg a launch or hand-off
starts resolves at its own § 1 entry, so the stamp is that Leg's.

## The Engine catch-up's move

The one move mid-run (ADR 0084 d5, p54-14; CONTEXT.md **Engine catch-up**): a running rollout whose snapshot lacks a
Speed fix that changes engine code, live at the Green tip, moves onto it by itself. `reconcile-rollout.py catch-up`
reads it (its docstring holds the drain rule) and writes the `## Catch-up log` (engine-snapshot.py's header holds its
grammar, its open, live and stale rules and its closers):

- **parallel:** a drain (`pause_requested: true`, `paused_for: catch-up`), once per Speed fix phase, when the phase's
  release lands; a take, only with nothing of the rollout running, for any other lacking engine fix. `next` drains it,
  bounded at 160 minutes (past it, a `bound` line and the rollout goes on on its old snapshot), stamps `paused:` once
  drained (keeping `paused_for: catch-up`) and reports `halt: catch-up`; the lead's self-Reinstate then moves it.
  `move.due` is true under `paused_for: catch-up` only while the log's last line is an open drain or take: once adopt
  writes `moved`, a re-entry is a plain `clear-pause`, never a second cut;
- **serial:** a take line only (no pause stamp), moved at the next Leg begin with no Leg open.

Its move is read from `<root>`: under `paused_for: catch-up` execute § 1.5 runs `resolve` again from the root the
first resolve printed (the rollout's snapshot, which holds this code), so a session rendered from an older root never
reads the stamp as the engine's own pause and resumes on the old snapshot. adopt's catch-up branch moves only forward
(exit 5, nothing written, when the cut landed at or behind the old sha) and writes `moved at catch-up`; with no open
line it is the Reinstate's adopt, unchanged. A failed move is no halt: § 1.5 runs `catch-up --abort --why "<stderr
line>"`, which closes the line `not moved` and removes the stamps, and goes on from the old root; after a `not moved`
line no new catch-up starts until the Green tip is a strict descendant of the one it failed at. His pause takes over a
catch-up: § Pausing's `--abort` first (which removes the stamps even once adopt has written `moved`, a turn lost before
`clear-pause`, so his own pause never sits beside `paused_for: catch-up`), else the verb closes the stale line, or his
Reinstate's `clear-pause` does. A `paused_for: catch-up` with neither stamp (his soft-pause cancel, say) is no catch-up:
the verb closes its line and removes it. Every move, a Reinstate's included, restamps a parallel note's `verifier:`
from the Project root's CLAUDE.md.

## The held move

The one move no Leg and no lead makes (p72-13, ADR 0090 § p72-13). A serial chain moves at the Leg begin after a
`stopped:` close. One no Leg can begin by itself (held behind another chain, stuck or run by hand) never gets there, nor
does one all done with its Complete never run, whose next Leg is its last; so every reader keyed by its stamp keeps
reading it by its old engine's rule. The Stops pass moves such a chain (`skills/repair/stops.md` S1a), by one command
from the live root:

`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py move-held --rollout <note>`

- **The rule** is `held_move` in unfinished-rollout.py, its one copy, whose docstring lists it: a stamped serial chain,
  no Leg session standing, no open Engine catch-up line, not paused, halted or idle, nor stopped or stalled with no
  restart standing, that is all done with its Complete never run (listed or not), or off the Waiting list, or on it and
  held by another rollout. A chain that is listed and free, with a row left, moves nothing: its next Leg begins by
  itself.
- **Read twice.** `move-held` reads the rule before it fetches or cuts anything, then runs the ordinary `cut`, then the
  new snapshot's own `adopt --held`, which reads it again under the chain's Leg lock, the one `leg.py begin` takes: a
  Leg that began meanwhile refuses the move, and one that resolves after it takes the new root at its own § 1.
- **One window is left.** `leg.py` asks the engine guard before `begin` takes the Leg lock, and nothing under the lock
  asks it again. So a `begin` from the old root that passed the guard, then waited while `adopt --held` held the lock,
  writes its `Leg <N> began` line from the old engine onto a note already stamped with the new one. An older snapshot's
  `begin` cannot be changed, so this stands: that Leg's next guarded verb refuses with the `engine-snapshot:` line,
  writes nothing and is re-run from the root the line names. It can happen unattended on an all-done chain that the
  Waiting list lists, whose Complete Leg the Stage can start at any time.
- **Forward only.** A cut that lands at the chain's own sha prints `changed: false`; one that is not past it is exit 5.
  Each writes nothing. A Green tip from before p72-13 does not know `--held`: exit 2, nothing written.
- **What it writes.** `adopt`'s two stamps and `MIGRATIONS`, and one `## Notes` line, `engine snapshot moved while held:
  <old12> → <new12> (ADR 0090 § p72-13)`: no Catch-up log line and no Run record line. It drops no handle: no Leg
  session stands, and between Legs a chain's note is its whole state.
- **Which chains.** `unfinished-rollout.py stops` lists them as `engines[]` and counts them in `due`: those whose
  snapshot lacks one of `ENGINE_READERS`' probes (P41-3, p71-1, p71-2). The pass leaves a chain past them where it is.

`engine-snapshot.py` is unguarded, so the verb runs from the live root on a chain of any engine. `move.due` never reads
this rule, and execute, a Leg and a repair hand-off never run the verb.

## Retirement

`retire` runs after the completion ceremony's vault commit (execute § 4.5 step 5, `skills/execute/legs.md` § Complete
step 4, both templates' step 6) and, best-effort, inside every `cut`. It keeps, under the snapshots home's lock:

- its own root, and a snapshot a cut just made;
- a snapshot any live note names (outside `Archive/`), a hard-paused one or one past its last merge included;
- a snapshot an `Archive/Rollouts/` note names while that note's mtime is within the grace (24 h): `kept <sha12>:
  archived [[<slug>]] within 24h`, so no other session's sweep removes it between a Complete's archive and its
  `/thread:close`;
- an unnamed snapshot whose `.cut` marker is younger than the grace (a schedule still running);
- everything, when the tasks dir is missing or unreadable, a live note cannot be read, or `Archive/Rollouts/` cannot
  be listed.

The rest is unlocked, removed and pruned. A Leg's close re-resolves when its root no longer holds
`skills/execute/scripts/leg.py` (a snapshot retired after its grace, or an archived note's mtime a copy reset): an
archived note whose snapshot is gone resolves to the unstamped root, where the guard passes (close § Under a Leg).

## Cross-version state

Two rollouts can run on two snapshots at once, and a Reinstate crosses versions, so these stay readable across
versions and change only by migration (engine-snapshot.py's `MIGRATIONS`, run by `adopt` at a move): the machine-wide
state (verify slots, the Trickle's count, `~/.config/thread/*`); a rollout's own canary records, Run record lines and
note lines; and what a cross-rollout reader reads (the Run record, the notes the Trickle counts, the Watchdog's
reads). `rollouts.toml` carries a top-level `schema`: an older reader ignores a newer file's unknown key and still
refuses a typo, and every writer that adds a newer key raises the line (rollout-settings.py's header). `inert_paths`
(p29-3, ADR 0045) is the first schema-2 key: an older snapshot ignores it and re-runs its verifier, and inert-paths.py's
`record` refuses to raise the line while a live rollout's engine root cannot read the new file. `test_credentials` (ADR
0063) is the first schema-3 key: an older snapshot ignores it, so its rollouts ask every credential gate as before. `test_logins` (p37-4) is the first schema-5 key: an older snapshot ignores it, so its rollouts ask the Login gate as before. `weight_mem_gb` and `weight_cores` (p53-3) are the first schema-6 keys: an older snapshot ignores them, so its slot-taken records the built-in Weight. `unreachable_paths` (p52-1, ADR 0081 d1) is the first schema-7 key: an older snapshot ignores it, and its engine takes no mark. `metered_keys` (p56-6) is the first schema-9 key: an older snapshot ignores it, so its rollouts ask the metered-key gate as before. The four `fable_ceiling_<role>` keys (p46-10) are the first schema-10 keys: an older snapshot ignores them, so its rollouts keep drawing on the ladder's `[share]` seed and its engine's first reviewer reads it: a landed ceiling reaches only p46-10+ snapshots. `read_keys` (p72-3) is the first schema-11 key: an older snapshot ignores it, so its rollouts ask the read gate as before. The plugin's
hooks run from the Primary checkout, not a snapshot, so the Stop-hook driver's `STATUS_RE` and the `ROLLOUT-STATUS`
line it parses are a cross-version contract (hooks/rollout-stop-driver.py).
So are the compaction count and its line (ADR 0085 d3 and d4, p55-4; execute § 1.5 *After a compaction*). The count
file is `~/.config/thread/compactions/<rollout stem>/<session id>.json`, one per (rollout, session): `{version: 1,
rollout, session, count, corrected, told, at, by}`. `count` is the session's compactions while it was that rollout's
lead: the Run record's latest `lead-entry` named the session when the hook fired, and the backstop counts a
transcript's compaction mark only when its time falls in a span that opens at a `lead-entry` of the session and closes
at the next `lead-entry` of anything else. `corrected` is how many the backstop added; `told` is how many counted
compactions have had their § 1 re-entry ordered with no stop standing, or taken at the entry that ended the stop
(an entry of the session dated after a hook's write, any `--by` but `heartbeat`), and
a missing or invalid `told` reads 0; `by` is the last writer, `hook` or `heartbeat`, and `at` its time (UTC, to the
second): the two tell the verb that the hook's stop line was printed, and when. The hook (hooks/rollout-compaction.py, through `reconcile-rollout.py`'s
`lead_compactions`) writes the file from the Primary checkout; the lead's `compactions` verb writes it, and `next`
reads it, from the rollout's Engine snapshot. It only widens: a reader takes `count` only from an object with
`version: 1` and an integer `count`, a writer rewrites the object it read, so a key it does not know survives, and a
file of another `version` is never overwritten and nothing is ordered from it. The hook's line starts
`ROLLOUT-COMPACTION <slug>: compaction <N> of this lead session, counted on disk (ADR 0085).` and has four forms: with
no stop standing it orders the re-entry at § 1 before the next launch; under his pause, a standing room stop or an
open halt it says to start nothing now and to take the entry that ends that stop from § 1. Every form names only what
every engine has (the root's `skills/execute/SKILL.md`, § 1, `/thread:execute [[<slug>]]`), so a lead on an older
snapshot can follow it; that lead's heartbeat has no clause (2e), so the line in its context is its only order.
So is a finished chain's landing (p80-1; land-chain.py's header), which one rollout may start and another finish: the
record `~/.local/state/thread/chain-lands/<repo>-<hash>.json` is read only at `version: 1`, and one of any other version
is left as none; a rollout's owed mark, `chain-lands/owed/<rollout stem>.json`, counts by its presence alone, whatever it
holds. A snapshot from before p80-1 reads and writes neither, and halts on a finished chain's commits as before.
The stamps themselves are read only by
`resolve`, the guards, `unfinished-rollout.py running` (ADR 0031's hold, now only for an unsnapshotted rollout) and
`retire`. The standing approval's month line (ADR 0034's 2026-10-27 amendment) is cross-rollout state too: its
`signed under the standing approval:` lines in each rollout note's `## Needs-you log` and its machine-wide
`standing-spend.lock` keep their form across versions. A snapshot older than that amendment writes no such line and
takes no lock, so its signings stay outside the month sum until its rollout moves or retires. The origin lane
(ADR 0064) is cross-rollout state as well: `mark-integrating` and `origin-wait` read other rollouts' notes, leases and
Run records, and the machine-wide `origin-lane.lock` and `origin-lane.json` (its waiting list, `version: 1`, read as the
Trickle claims file is) beside the note locks keep their form across versions. A rollout on a snapshot older than that
change runs its own `mark-integrating`, which has no origin lane: it never checks, waits or writes an entry. From p28-4
on its engine writes a lease and `lane-taken`, so while it integrates it reads as a holder to a newer rollout, which
waits; it never waits for the newer one, so the two can integrate at once, and merge-task's base pin keeps every merge
correct (exit 3 re-integrates the second). An engine older than leases leaves lease state `none` and never holds.
The Trickle claims file's `woken` list (p28-9) widens it at `version: 1`, as `waiting` did: a snapshot from before p28-9
ignores it and drops it on rewrite, which costs a waiting lead only its wake (it re-checks at its trickle wait's timeout
or its tick). `ladder.toml` is machine-wide state with no `schema`: each running rollout reads it through its own
snapshot's `ladder.py`, whose validation refuses every key added after its cut (`plan` and `[role]` before ADR 0079,
`[share]` before p46-2), and a refused ladder halts that rollout at its next call. So a file that uses a newer key is
written only once every live rollout's engine root reads it: for each, `HOME=<tmp> python3 <its
root>/skills/_shared/scripts/ladder.py` with the candidate file at `<tmp>/.config/thread/ladder.toml` exits 0; else wait
for those rollouts to finish or move (ladder.py's docstring, *Across versions*). An older snapshot's `ladder.py`
(before p46-10) prints the file's `[share]` as its `share`, never the Rollout settings' resolved ceiling. One from
before p81-1 has no `--live` and never asks the Fable switch (Chorus ADR 0137), so its rollout reads the two files as
written until it ends or moves; the candidate check above stays the bare command, which prints the files as written on
every version. A
snapshot cut before p77-1 accepts the retired `[share] lead` and `fable_ceiling_lead`; a later one refuses either, so no
operator file may name them. A task note's `arms:` stamp and a
rollout note's `arms: lead=…` (p46-2) are note lines an older engine ignores. A snapshot cut before p134-1 still draws
the lead at its `record-entry`, stamps `arms: lead=…` on its rollout note and writes the lead's `fable-share` line,
until its rollout ends; a later snapshot does none of the three and reads neither the stamp nor the line (ADR 0079
amended 2026-12-11). A `role-call` Run record line (p46-2) is not: an engine from before it reads one as a live line,
task activity and the record's tail (`record-entry`'s
`NOT_LIVE_KINDS`, `score.py`'s `pair`, `ledger.py`'s `NOT_TAIL`), so a role-call stamped after a heartbeat would move
the time of a `dead-lead` stop. `fold-journals` runs from any root (every Reflection runs it from the newest), so it
writes role-call lines into a rollout's record only when that rollout's engine reads the kind
(`_engine_reads_role_call`, by the clauses `prove`'s `_engine_reads_carried` keeps for a carried fix: the
`ROLE_CALL_ENGINE` line in its `engine_snapshot:` root's `reconcile-rollout.py`, or in the root an unstamped note runs
on; a finished rollout, or no note, reads it). A fold the gate holds back still writes the call-journal line, and
prints `no role-call for <n> segments: <why>`. Those segments are lost: a later fold reopens a terminal call only when a
resume was bound after its last fold, and then reads only the journal the resume rewrote. So of the calls folded while
a rollout's engine predates the kind, only a resumed call's latest segment can still be written, by a fold after the
rollout moves to an engine that reads it or finishes. A `first-reviewer` role-call line (p52-2, ADR 0081 d2) exists only
in the record of a call whose engine dispatches a doubled master review. The allowance refusal's forms (p46-3, ADR 0079
d7) come only from snapshots that have them: a row's `allowance` and its `ran` entries' `asked` and `fellBack` (an
engine at p46-3 or later), the note's `fell_back:` stamp (its `reconcile`), a role-call line's `refused` (its
`fold-journals`) and the `fable-share` Run record lines (its `mark-started`, and its `record-entry` before p134-1). An
older reader ignores each: an unknown row key, an unknown note line, an optional field, a kind it never reads. The
fallback itself is
engine-side, inside one call, and inert while no ladder names Fable (task p46-7 writes the first that does). The classifier
stop (p47-12) is engine-side too: only an engine at p47-12 or later writes a row opening `classifier stop at <stage>`, and
only a `reconcile` and an `inputs` at p47-12 or later read it as reasonClass `classifier` and set it aside for him; an
older one reads it as a plain blocked row, an agent block the automatic retry re-enters, as before. The task note's `unreachable: true` stamp and
its `## Felt check` lines (p52-2, ADR 0081 d3; vault-grammar § Felt check) are written by a `reconcile` at p52-2 or later
only; an older engine ignores both, so its tasks take a single master review and no check. A `reconcile` from p52-2 up
to p73-1 writes the open line on a stamped task of every project; only a root at p73-1 or later gates it on a project
note's `public: true` (ADR 0081 d3 as amended). `reconcile` is guarded, so it runs from the rollout's pinned root: a
rollout pinned to an older one keeps opening internal work's checks until it moves to a newer root, and `felt-check
--list` and `needs-you`, left whole by p73-1, list them from any root. `felt-check` and
`unfinished-rollout.py needs-you` read them from any root at p52-2 or later (`felt-check` is guard-exempt: it writes
only a `## Felt check` line, a Proof log line no older reader parses, a new loose task and, from p73-3 with `--reopen`,
a `## Stops pass` `his` entry in the form an overturn writes). `prove` runs from the
Primary refresh's root, so the hold a Felt check puts on a carried fix needs a root at p52-2 or later there: an older
root's prove ignores the hold. The Overtime and the take-out (p39-14, ADR 0070) live in the verdict
(lead-integrate.py `auto_retry_verdict`), which the guard-exempt readers load from their own root: `moving` (the
Watchdog's) and `unfinished-rollout.py needs-you` (the Stage's needs-you list). An engine from before p39-14 reads a
spent budget, a repeated fingerprint and `auto_retries: 0` as H9 or H10, Lachy's, so a newer reader that read them as
the lead's Overtime run or take-out would drop his needs-you item and read the rollout as stalled where it waits on
him. Each reader passes the verdict `engine_takes_out` from `_engine_reads_take_out` (the `TAKE_OUT_ENGINE` line in
the rollout's `engine_snapshot:` root's `reconcile-rollout.py`, or in the root an unstamped note runs on, by
`_engine_reads_carried`'s clauses; a finished rollout, or no note, reads it), and False reads every Overtime run and
take-out as that engine's H9 or H10. The task keys and note lines the take-out writes (`overtime_used`,
`auto_retry_raised`, `taken_out`, `taken_out_of`; the `## Notes` `take-out:`, `take-out failed:` and `take-out paused:`
lines) are written only by an engine at p39-14 or later, and are keys and lines an older engine never reads. The
`taken_out_next` marker (p39-21, ADR 0070 d6) is written only by an engine at p39-21 or later: a take-out by an engine
from p39-14 to p39-21 bumps `taken_out` and writes no marker, so that task is neither rewritten first nor listed for
him; its readers (needs-you, the Pickup sweep, `backlog-orient.py sweep`, `estate-rank.py rank`) run from the newest
root and read only the marker, never infer one from `taken_out`, since a task already rewritten carries the same count.
`taken_out_from` (a split piece's link to the task it came from) is written by orient and read only by needs-you's
_take_out_history, from the newest root; an older engine's take-out leaves it as it is. The automatic close (p60-1, ADR 0086) is
written only by an engine at p60-1 or later: a row's `replaced` (its engine), the task keys `replaced_claim:` (its
`reconcile`), `closed_replaced:` and `close_undone:` (its `close-replaced`), the rollout `## Notes` `close:` line (rewritten
`close undone:` by the undo) and the `auto-close` Run record kind. An older engine writes no claim and its lead has no
*Automatic close*, so its plan-blocked tasks take the descope and the retry as before; an older reader ignores each, an
unknown row key, an unknown note line and a kind it never reads. A closed task reads `status: done`, which every engine
reads as landed, so a dependant held on it starts under any engine.

Schedule's `join` (ADR 0078 d6) writes a running rollout's note from a newer root, so its forms are a cross-version
contract:

- the `## Queue` row `| <n> | [[<slug>\|<alias>]] | <scope> | joined <YYYY-MM-DD> |`, or `joined <YYYY-MM-DD>, solo`
  for a Solo task, and the list form `- [[<slug>|<alias>]] — joined <YYYY-MM-DD>`. Every engine reads the row only as a
  wikilink on a ranked line (RANKED_LINE_RE), and the weekly reading leaves a Mode starting `joined ` out of a wait to
  start (attention.py);
- the `- <slug>: a, b` `## File-sets` line (FILESET_RE);
- the task's `rollout: "[[<slug>]]"` stamp (`_scan`'s backlink);
- and the note lock it takes (`_note_lock_path`) (the landing carrier's fix-task writes take it too, through land-carrier.py's mirror).

They change only by migration.

The Speed fix hold (p54-13; vault-grammar § Speed fix hold) adds two forms join and `speed-hold apply` write: a
queued task's `depends-on:` entry `- "[[<release>]]"`, which every protocol-5 engine reads as a dependency (it holds
the task until the release lands, and releases by itself), and the rollout note's `## Speed fix holds` lines (`- <stamp>
hold [[<R>]] (p<N>, schedule|join): …` and `- <stamp> released [[<R>]] (p<N>): <why>`), which only an engine carrying
the `SPEED_HOLD_ENGINE` line reads: its `next` lets a hold go, its `defer` drops a deferred task's entries and its
`carry` copies the lines. So join and apply write either form only when `_engine_reads_speed_hold` reads True for the
rollout (the `SPEED_HOLD_ENGINE` line in its `engine_snapshot:` root's `reconcile-rollout.py`, or in the root an
unstamped note runs on, by `_engine_reads_carried`'s clauses); False is one `WARN: speed-hold:` line and no hold, and
join goes on. The line forms change only by migration.

The Engine catch-up (p54-14) adds `paused_for: catch-up` and the `## Catch-up log`, written and read only by engines
carrying that code (its own rollout's, which reads them at each check site). An older cross-rollout reader (a
schedule session's unfinished-rollout.py, the Trickle's count, an origin-lane read) reads the stamps as a pause: it
counts and holds nothing of a drained rollout, and for the move window (minutes) its join may refuse or its regenerate
read the rollout as superseded-eligible. `carry` never copies the log. An older reader skips the Run record's `catch-up` kind, as every reader skips a kind
it does not know, and reads a `paused` line of mode `catch-up` as a pause.

The Lead hand-over (p55-5, ADR 0085 d3, d5, d6 and d9; execute § 4.5 *Lead hand-over*) adds `paused_for: hand-over`
(with `pause_requested` while it drains, `paused:` once drained or at its bound), its `## Pause log` lines (`- <stamp>
hand-over: draining (<cause>; session <id | none>; count <n>)`, `bound after <m> min: stopping …`, `listed[ (gated)]`,
`manual[ (gated)]`, `lifted (<why>)`, `not handed over (<why>)`, `taken by session <id | none>`, none holding a
wikilink), the Run record's `hand-over` kind (outcome drain, bound, handed or not-handed), `paused` mode `hand-over`,
idle reason `hand-over-drain`, `lead-entry` stop `hand-over`, `lead-error`'s `handOver`, and the Time-lost ledger's
`hand-over` and `hand-over-drain` causes. Cross-rollout readers run from the session's own root: `unfinished-rollout.py
waiting`'s top-level `leads` (each row {slug, cwd, title, prompt, harness, since}, after `next`, so a reader that
ignores unknown keys reads `waiting[]`, `next`, `room` and `running` as before; a halted rollout's row adds `kind`,
`halt`, p72-11, which only widens it) and `needs-you`'s `hand-over` source
are the Chorus Stage's, cross-version contracts that only widen. An older reader reads the stamps as a pause: it holds
nothing of the rollout and never lists it, the hand-over's needs-you line is then its one start path, and the move
rule (engine-snapshot.py's header) reads `paused_for: hand-over` as the engine's own pause, never a move.
`needs-you`'s `merge-setting` source and the two keys `merge-settings.py rows` gained, `note` and `rollout` (p47-16),
only widen too: they read the `## Merge settings` rows every engine at p47-9 or later writes, from the session's own
root, and a reader that ignores an unknown source or key reads the list as before. So do `needs-you`'s item keys
`owner`, `since`, `why` and `proposal`, its counts `his` and `clearing`, and `waiting`'s `held_since` and `held_on` on a
passed-over row (p71-3): they only widen, and a reader that ignores unknown keys reads both lists as before. So do
`needs-you`'s `sign-in-hold` source and its items' four keys `servers`, `signed_out`, `signed_in` and `launch`, a stop
card's `stop.once`, and the seen file's optional `put` (p72-6): a root from before p72-6 lists no hold, and its
`stops-seen` rewrites the file without `put`, so a room hold's card is put once more, never lost.

The Run record's p57-4 forms. A resumed call's segment (a Workflow resume keeps its runId and rewrites its journal with
a new startTime) is one more `call-journal` line, keyed by (runId, startTime): an engine from before p57-4 reads one line
per runId, the latest terminal, so given a second terminal line it would read the resumed segment for both Slots (the
first Slot active for its whole span, any lead-absent gap after its first call gone unflagged, and its `tokens()` short
of the first segment's), and `fold-journals`, which runs from any root, writes that line only when the rollout's engine
reads one line per segment (`_engine_reads_call_segments`: the `CALL_SEGMENT_ENGINE` line, by the role-call gate's
clauses), else it reads the call `already folded` and prints one `no resumed segment for <n> calls: <why>` line, and
a later fold writes it once the gate reads True while the journal is still on disk.
The Mac's sleep log, `machine.jsonl` (its `machine-sleep` lines, one per Mac), is a reserved record file from p57-4
on, written only by a root at p57-4 or later (`record-entry` and `next` through `machine_times`): an older snapshot does
not know `machine` is reserved, so its record readers would list the file as a record with no engine line (priced
nothing, flagged), and the weekly reading, which runs from the newest root, reserves it. A `lead-wait` line (the
lead's own wait) is written by the Stop hook, which runs from the Primary checkout, into any snapshot's record: an older
engine reads it as a sign of the lead's life (its `record-entry`'s live lines) and its `score.py` as a record's last
line, both true at a turn end, so it is not gated; its optional `class` (p69-4) is a field an older ledger does not
know and reads as any it does not know, so a line of class quiet prices there as the question it was before. A
`paused` line of mode quiet and an `idle-slots` line of reason `quiet-drain` (p69-4, a Stage quiet's) come only from a
root at p69-4 or later: an older `next` reads `paused_for: quiet` as a value it does not know, drains it as a plain
soft pause (`paused mode=soft`, `pause-drain`) and leaves the flag for `clear-pause`. A `stopped` line of cause
`login-refused` and a `paused` line's
`awaits` are written only by a rollout's own engine (its `record-entry`, its `record-pause` and `clear-pause`), so a
rollout on an older snapshot writes neither; an older ledger would read the unknown cause as `halt`, flagged, and the
optional field as any it does not know.

The Stops pass (p71-4) writes only these forms into a rollout on any snapshot, the undo forms included: a task's
`## Stops pass` entries (`- <stamp> <act> (<source> <key>): <reason>`, vault-grammar § Stops pass; an older engine's
`needs-you` before p71-3 ignores the section, so a mark of the pass reaches only a p71-3 or later reader);
`status: parked` with `parked-by: stops-pass <date>` (an older Backlog orient reads any `parked-by:` but its own as a
held park, so it freezes it too), and its undo's `status: open` with `parked-by:` removed; `sign-ruling`'s
`## Approved gates` line `(approved <date>, signed by the Stops pass on his ruling)`, which `GATE_ANNOT_RE` reads as
approve-gates' annotation, its `gates_signed:`, `status:` and `ready:` as `_sign_route` writes them, and its
`--unsign`'s `## Gate pending` lines, `status: gate-pending` and `gates_signed:` removed; `gate-signed` with
`by: stops-pass` (an older `score.py` reads it as his sign-off: an older snapshot's score counts the pass's act as his);
and `wait-on`'s `blocked-by:` entries, `status:` and `## Blocker diagnosis` runs (`Named by the Stops pass:`, `Set aside
by the Stops pass:`, `Wait withdrawn on his word:`) and its Leg-log `set aside` line, on a parallel task (p72-5) the
same entries, `status:` and runs with its `owner:` removed and no Leg-log line. Cleared for you (`cleared.jsonl`,
run_record.py's `cleared`) is a reserved record file no older engine reads: an older record reader would list it as a
record with no engine line, as it lists `machine.jsonl`, and the weekly reading, which runs from the newest root,
reserves it.

The release step (ADR 0089) adds the note keys `release:` and `release_timeout:`, the `## Release log` section, the Run
record's `release` kind, the `release-red-<rollout>` task with its `release_red_of:` key, and the wait reasons `release in
flight` and `release: stopped`. An older engine ignores each: it reads neither key, never runs the command, and completes
the rollout at "merged" as it did, so a note stamped by a newer schedule needs an engine at p65-1 or later to release. An
older ledger skips the kind and reads the two waits as no engine wait it knows. Both locks (the attempt's under the git
common dir, the origin's in the note-lock dir) are new files no older engine takes, and it has no release to order.
