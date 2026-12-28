#!/usr/bin/env python3
"""primary-refresh.py — the Primary refresh (ADR 0066, amended 2026-11-05 by p37-7): keep the live-loaded checkouts
current with origin: at its Green tip in a repo that publishes one (ADR 0084 d1, p54-6), never past it.

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/primary-refresh.py run [--primary DIR] [--also DIR]...
        [--state F] [--log F] [--now ISO] [--dry-run] [--job-shape N] [--ff-timeout N] [--smoke-timeout N]
        [--prove] [--prove-timeout N] [--carrier-timeout N] [--lock-wait N]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/primary-refresh.py install [--primary DIR] [--also DIR]...
        [--bin-dir DIR] [--plist F] [--interval 300] [--label com.thread.primary-refresh]
        [--log ~/Library/Logs/thread-primary-refresh.log]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/primary-refresh.py stuck [--state F] [--now ISO]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/primary-refresh.py bundle

Every session loads this plugin live from its primary checkout (the directory-source install). land.sh S4 and
merge-task's in-place refresh (`self-rollout-check.sh --refresh-in-place`) also fast-forward that checkout, but only
when they run and ADR 0031's hold is clear: on 2026-11-02 it sat 97 commits behind because the hold never cleared. The
Primary refresh is the background job that keeps trying: every pass it fast-forwards the primary to origin while the
hold is clear, and each `--also` checkout (`~/.agents`, which holds /fresh-review and the shared skills) whenever it is
behind. "Origin" is the pass's target: skills/_shared/scripts/green-tip.py's reading (its docstring holds the rules),
the Green tip of a repo that publishes one (Thread Skill's full-suite.yml moves refs/thread/green once every shard
passed), origin's tip for every other repo. Nothing live runs from a commit the full suite has not passed ("Everything
waits", ADR 0084 d2), so a primary may stand behind origin while master is red: that is a wait, never a stuck spell.

run, one pass, in this order:
  0. The run lock (below), never under --dry-run: a pass whose lock another pass still holds after its wait prints one
     busy line and stops here.
  1. --log F: a log over 1 MiB moves to F.1 first, one generation kept (a pass whose stdout or stderr is that file
     carries on in a fresh F); never under --dry-run, and a missing log directory skips it.
  2. The state is read. 3. Each checkout's pass (below), then the master run (below), on a real pass only. 3a. The
     live file (below). 3b. The prove step (below), on the installed copy or under --prove. 4. The self-update and 5.
     the job check, on the installed copy only. 6. The state is written, when it changed or read as corrupt, never
     under --dry-run. 7. The landing carrier, on the installed copy only, never under --dry-run (below).

The run lock (ADR 0066's amendment of 2026-12-05, p61-3): one real pass at a time per state file. A real pass (never
--dry-run) takes an exclusive flock on the lock file beside its state file, _lock_file's: the state file's `.json`
suffix replaced with `.lock`, else `.lock` appended, so the job's is
${XDG_STATE_HOME:-~/.local/state}/thread/primary-refresh.lock and a lock is never the state file itself. Every state
file has one lock, but not the reverse (`--state s` and `--state s.json` share `s.lock`, which only over-excludes). It
is taken once the stamp and the state path are read, before the log rotation, and held until the pass returns, so the
launchd job's pass and a `reset-primary` fired one (reconcile-rollout.py runs the installed copy with the job's argv,
else the checkout's copy, under the same default state) never overlap: not on the state, live and waits files, the
`.stage-*` sweep beside the copy, nor the log rotation. A pass whose lock is held waits for it, polling every
RUN_LOCK_POLL (0.5 s) up to --lock-wait seconds (RUN_LOCK_WAIT, 120 s; tests, the job never passes it) on the
monotonic clock, then runs whole, keeping the stamp of its start. One still held at the bound prints one line, `<stamp>
primary-refresh <primary>: busy: another pass holds <lock> (waited <N> s)`, and exits 0 before the rotation, any state
read, any fetch, the stage sweep, the prove step and the carrier: it reads and writes no state, so it opens and clears
no spell. `busy: ` is a RESET_PRIMARY_RETRIED literal, so a fired pass that reads it is not recorded and stays due
(tests/contracts/vault-grammar.test.mjs classifies _busy's return). flock, never lockf: a POSIX record lock drops when
any fd on the file closes. The kernel frees the lock when its holder dies (a restart, launchd's stop, a KILL), so none
is ever stale, and the lock file is never unlinked (removing a held flock file lets a second opener lock a new inode).
Its fd is close-on-exec and _run passes no pass_fds, so no child or daemon a pass leaves behind holds it. A lock that
cannot be opened or flocked for any reason but "held" (an unwritable state directory, a directory at its path, no
flock) fails open: one `WARN: primary-refresh: cannot take the run lock <path> (<e>): this pass runs unlocked` on
stderr, and the pass runs as before. _run_lock returns a pair, ("held", fd), ("busy", None) or ("unlocked", None): its
state is compared by string and its fd closed when it is not None, so an fd 0 (stdin closed) never reads as no lock.
Not covered: install's prune, a hand `land-carrier.py run`, and two state files whose passes share one bin dir.

The live file (ADR 0078 d1), beside the state file (--state's directory; the plist names no --state, so the readers'
default ${XDG_STATE_HOME:-~/.local/state}/thread/primary-live.json): {"v": 1, "live": {<checkout path>: {origin, head,
branch, since, primary}}}, one entry for each targeted checkout that passes checkout_problem (its pass did not read
`not a primary checkout:`): origin the raw `git remote get-url origin`, head its HEAD after the pass, branch its
branch ("" when detached), since when this head was first written (kept while head stays), primary whether it is
--primary. Read and written through background_job.py's read_state and write_state, only when it changes, never under
--dry-run (the smoke runs under --dry-run, so it never writes one). Never pruned: an entry this pass did not target is
kept as read (only install's prune drops an unwatched key). A corrupt file is one WARN and is rewritten.
reconcile-rollout.py's `prove`, mark-done, resume and reconcile-project.py read it: a landing whose repo a live
entry's origin names is watched, so it stays carried until that entry's head holds its merge (Live).

The prove step (ADR 0078 d1), after the checkout passes and the live file, before the self-update; on the installed
copy, or under --prove (tests), never under --dry-run: `<python> <primary>/skills/execute/scripts/reconcile-rollout.py
prove --all --live-file <the live file>` through the same child runner, bounded by --prove-timeout (PROVE_TIMEOUT,
120 s). One log line, `primary-refresh prove: <its last stdout line>` | `failed (exit N: <why>)` | `timed out after N
s` | `skipped (no <rel> in <primary>)`. A failure or a timeout opens the `prove` spell (kind prove-failed, read by
`stuck` like any spell); exit 0 clears it; a missing script is a skip, which changes no spell. Its task-note writes and
Archive move-backs go through reconcile-rollout.py (Note.save's lock, re-read and atomic rename; _move_no_clobber), and
the vault's daily sweep commits them (`git add -A`).

One checkout's pass, the primary first, one log line each, `<ISO time> primary-refresh <dir>: <outcome>`, stopping at
the first step that says no. Every git step runs through skills/_shared/scripts/live-checkout.sh, the one primitive
land.sh and self-rollout-check.sh share (the bundle's copy beside this file, else the primary's; with neither, `broken:
no <rel> beside the copy or in <primary>`). Its run modes print a contract, parsed strictly: an exit or a line it does
not promise reads `broken: live-checkout.sh <mode>: <exit N | ran past 60 s | no output | unrecognised output "…">`,
never current or moved, and never leads to a merge.
  a. The checkout: its own toplevel, a main checkout (its git dir is its common dir, so never a linked worktree or an
     Engine snapshot) whose name does not end `-rollout` (a Rollout clone). Else `not a primary checkout: <why>`.
     --primary defaults to this script's plugin root, three levels up.
  b. Origin's default branch (`default`): origin/HEAD, else origin/master, else origin/main, read locally; else origin
     is asked under the ssh rule (60 s). Neither: `fetch failed: cannot resolve origin's default branch (…)`.
  c. The fetch (`fetch`, 60 s): one branch, +refs/heads/<d>:refs/remotes/origin/<d>, --no-tags, never FETCH_HEAD, under
     land.sh's ssh rule (BatchMode unless the operator set an ssh command; never a prompt), so an unrelated ref
     conflict never fails it. A failure is `fetch failed: <git's last fatal: or error: line, else its last line>`,
     and nothing later reads the stale refs.
  c2. The target: green-tip.py (the bundle's copy, else the primary's; one that will not load is `broken: cannot load
     skills/_shared/scripts/green-tip.py (<why>)`, one that raises `broken: green-tip.py raised <Type>: <msg>`), run
     in process with this pass's child runner: resolve(<checkout>, <d>, checkout=True), gh asked and the record written
     with a 150 s budget on a real pass, under --dry-run neither, 30 s. Kind origin (a repo that publishes no Green
     tip) is the pass below with every word as it was. Kind green reads every step against the resolver's commit
     (live-checkout.sh's optional target: check, content, the reset's overlap and ff), at origin's tip included, so a
     fetch that moves origin/<d> while the pass runs (merge-task's in-place refresh, land.sh S4, a snapshot cut, in
     this very checkout) is never followed and its bundle never installed. At origin's tip every word is as it was; a
     Green tip behind origin's tip reads in the Green-tip words below. A hold (the ref absent, not an ancestor of
     origin's tip, unverified or unreadable) moves nothing and never reads origin's tip: the read runs against origin
     with no target, and only its target-independent forms stand (ahead, busy, unreadable, a helper that breaks, and
     diverged: the primary's repair, its reset waiting, `repair waits (no Green tip to reset to: <why>)`); current,
     behind and an overlap read the hold's outcome, before the hold below is asked: `no move: <why> (never origin's
     tip)` (kind green-held), or for the one transient cause, an unreachable ref, `fetch failed: refs/thread/green:
     <why>` (kind fetch-failed). The tip is None on every hold, so a real pass makes no self-update.
  d. The read (`check`): `current` (HEAD at origin's tip, on any branch; `current at the Green tip <g12> (<n> behind
     origin/<d>: waits on the Green tip)` at a Green tip behind origin's tip); `past the Green tip <g12> by <m> (on
     origin/<d>): waits on the Green tip` (a Green tip only: HEAD on origin but past it, a hand pull say; never moved
     back, kind None); `ahead <n>: left to its landing route`;
     `diverged (ahead <a>, behind <b>)`: an --also checkout reads `never integrated here` (ADR 0042's rule), the primary
     goes to the repair below (read before the hold, since a divergence never clears by itself); behind and `busy:
     <why>` (an index.lock, a rebase, merge, cherry-pick, revert, bisect or sequencer in progress, a detached HEAD,
     another branch); `unreadable: <why>` (an unborn HEAD, say).
  e. Behind, the primary only: the hold, `bash <primary>/skills/_shared/scripts/primary-hold.sh <primary>` (the
     primary's own copy, the rule the rollouts reading it run by; 120 s). Any output is `held: <it>`, flattened to one
     line; a missing script, a non-zero exit or a timeout holds too (fail closed). An `--also` checkout has no hold:
     sessions commit there in place, so a fast-forward is no different from a peer's commit. Asked only here, so
     `refused` below always means the hold is clear and git still would not move.
  f. An uncommitted edit origin's commits would overwrite (live-checkout.sh's overlap: dirty or staged tracked files,
     and untracked ones where origin adds a path): `refused: local changes overlap origin/<d> (<paths>)` (`… overlap
     the Green tip <g12> (<paths>)`). No merge runs, so ORIG_HEAD is never rewritten. A landed close-out's THREAD.md
     (live-checkout.sh's lc_landed: land.sh leaves one on disk in a checkout that waits on the Green tip) is no overlap.
  g. Behind and free: `would move <old12>..<new12> (<n> commits)` under --dry-run; else `ff`, `git merge -q --ff-only
     --no-autostash`, bounded by --ff-timeout (600 s): `moved <old12>..<new12> (<n> commits)` (HEAD re-read and checked
     against what the helper said), `refused: <git's reason>`, or `timed out: git merge --ff-only ran past <N> s and was
     stopped: the working tree may be partly updated (git -C <d> status)`. To a Green tip behind origin's tip the two
     read `would move <a12>..<b12> (<k> commits) to the Green tip (<n> behind origin/<d>)` and `moved <a12>..<b12> (<k>
     commits) to the Green tip (<n> behind origin/<d>)`.

The repair, the primary only (ADR 0078 d4): a diverged primary returns to origin by itself; nothing is ever merged here.
Every line reads `diverged (ahead <a>, behind <b>): …` unless it says otherwise, kind `diverged`, in this order:
  1. live-checkout.sh's content read (`content`, the same test as pushed-base.sh's block, against the Green tip too,
     at origin's tip included): `busy` reads `repair waits (<why>)` (a half-applied operation, HEAD detached or on
     another branch: a commit there is someone's work); a read that fails reads `unreadable: <why>`, kind unreadable.
     `pending` (on origin by content, not yet at the Green tip) reads, after the hold, `repair waits (its content is on
     origin/<d>, not yet at the Green tip <g12>)`, and on a hold `landed` reads `repair waits (no Green tip to reset to:
     <why>)`: nothing resets, while the carry below runs as ever.
  2. The hold, as for a behind checkout (`held` above; the same primary-hold.sh): `repair held: <it>`, for a reset and a
     carry alike.
  3. `landed` (no file the ahead commits touch differs from origin/<d>, THREAD.md included): the reset. An uncommitted
     edit origin's commits would overwrite reads `repair refused: local changes overlap origin/<d> (<paths>)`. Under
     --dry-run `would reset <head12> to origin/<d> at <tip12> (ahead <a>, behind <b>: their content is already on
     origin)`, kind dry. Else HEAD is read again, last thing before the backup ref: the verdict above was read before
     the hold, which can run 120 s, so a HEAD that has moved reads `repair waits (HEAD moved during the pass)`, with no
     backup ref and no reset, and the next pass re-reads the content. Else the backup ref
     refs/thread/primary-backup/<YYYYMMDDTHHMMSS> (the pass's stamp) is written, must-not-exist, at the old HEAD, and
     `git reset --keep <tip>` runs (tip the pass's target: the Green tip, never past it), bounded by --ff-timeout: the
     line `repaired: reset <head12> to origin/<d> at <tip12> (…; backup <ref>)` (to a Green tip behind origin's tip
     `repaired: reset <head12> to the Green tip <g12> of origin/<d> (…; backup <ref>)`, its dry form `would reset
     <head12> to the Green tip <g12> of origin/<d> (…)`; HEAD re-read and checked; kind None, which ends the spell),
     `repair refused: git reset --keep:
     <why>` with the backup ref removed, or `timed out: git reset --keep ran past <N> s …` (kind timed-out, as for a
     merge). The state entry `repaired:<checkout path>` (kind repaired; its since, outcome, backup, head and tip)
     records the last repair; it is no spell: the stuck read skips it and only an install's prune may drop it (never one
     it watches).
  4. Anything else, `unlanded` or `untouched`: the carry. land.sh `-- <primary>`, the primary's own copy, once per head.
     On a protected origin it lands the ahead commits as they are onto a `close/…` branch and a queued landing PR,
     leaving the primary's HEAD and index alone; on an unprotected one its S11 rebases them, pushes, then moves the
     primary's branch (primary_follow, unless a rollout holds it; a move local edits refuse is a `land: ff refused` note
     and still `landed`, and the next pass finds the content on origin). S9 carries close-out commits only: any other
     local commit is `stuck: local commits not from a close-out: …`, so it stays here, is recorded, and is the stop
     below. land.sh's one line is the spell's `repair` field {head, at, result}: `queued <url>` or `queued: needs merge
     <url>` reads `carried: <it>`, and land.sh is never asked again for that head (it would update-branch on every call:
     the landing carrier, below, keeps that PR moving until it merges); `landed` (an unprotected origin took them) ends
     the spell;
     anything else reads `not carried (<result>)` and is retried once CARRY_RETRY (1 h) has passed. --dry-run reads
     `would carry …`, kind dry, and never runs land.sh. A land.sh that cannot run reads `broken: …`.
A repair blocked for a day is the d4 stop: a primary pass of kind `diverged` whose spell is STUCK_AFTER old is recorded
kind `stuck` (any cause; its line stays the pass's own), for /thread:status's line and the Stage's. A commit that lands
by a merge (the landing PR's, as queued) leaves the primary only behind: the ordinary fast-forward takes it from there.

The spells. A pass sends no notice (ADR 0075 d2: no rollout code notifies Lachy); a stuck checkout is read at a sitting,
on /thread:status's Primary refresh line (`stuck`, below). A stuck spell runs from the first pass whose kind is stuck
(not-primary, busy, fetch-failed, broken, unreadable, diverged, stuck, held, refused, timed-out, green-held) to the
next that reads current, moved, ahead or past (would move changes nothing). Its entry is {since, kind, kindSince, outcome}: `since` never
moves within the spell, a change of kind restarts only `kindSince`, `outcome` is the latest pass's. The installed copy's
own `self-update` and `job` spells, and the landing carrier's `carrier` spell, are entries of the same shape. The spells live in the state file
${XDG_STATE_HOME:-~/.local/state}/thread/primary-refresh.json (or --state), {"v": 1, "stuck": {<checkout path, or
`self-update`, `job` or `carrier`>: entry}}, written atomically. A corrupt file, an entry whose `since` will not parse (dropped)
or a bad field (kindSince read as now; a non-40-hex `tip`, a non-ISO `tipAt` read as absent) is one WARN, never a
traceback, and the file is rewritten valid. The fields an earlier copy wrote for its notices (notified, notifyFailed,
notifyWhy, notifiedKinds) are kept exactly as read, malformed or not, never read for anything and never a reason to
rewrite, so a rolled-back older copy still sees what it notified. An entry in the shape before p37-7, {since,
notified?}, takes its first stuck pass's kind. STATE_VERSION stays 1: the fields are additive, and every older copy
keeps unknown keys and fields.

A pass never prunes: it drops only the key of a checkout it read as current, moved, ahead or repaired, so a hand-run of
either copy, with other targets or with --also left off, never drops the job's spells. A spell a hand-run leaves for a
checkout the job does not watch stands until a pass on that checkout clears it or the next install drops it (below).

The waits file (ADR 0084 d1 and Decided for you 9), beside the state file: primary-green.json, {"v": 1, "green":
{<checkout path>: {since, green, origin, behind, branch, outcome, cause?, causeKind?}}}, through background_job.py's
read_state and write_state, written only when it changes, never under --dry-run; a corrupt file is one WARN. An entry
is opened or kept after a pass that leaves the checkout at a Green tip behind origin's tip (current at it, moved to it,
repaired to it), `since` reset whenever the Green tip moves; dropped once the repo reads origin's tip (no Green tip, or
the Green tip at origin's tip) or the checkout stands past it; left as it is on a hold, a failed fetch or any other
stuck outcome. `cause` and `causeKind` are the master run's (below), kept while the Green tip and origin's tip both
stand, dropped when either moves. A wait is no spell: it never enters primary-refresh.json, so `_due` and every older
copy's `stuck` never see it, and Chorus reads only its FILES (carried-fixes.json, primary-live.json,
primary-refresh.json) and `stuck` rows.

The master run (p74-1), after every checkout's pass on a real pass (never under --dry-run, so never in the smoke, and
never from `stuck`): when the primary's own reading (c2) is a Green tip behind origin's tip, whatever the primary read
(at it, past it, ahead, diverged, busy, held, refused) and whether or not it has a wait, green-tip.py (the bundle's
copy, else the primary's; one with no master_run, or none, is skipped with no line) runs master_run(<primary>, <d>,
<origin's tip as c2 read it>, act=True, budget MASTER_BUDGET (60 s), now=the pass's time) in process through this
pass's child runner; its docstring holds the rules. It reads master's newest `full suite` run and asks GitHub to re-run
it when its only non-passing jobs never got a runner (cancelled with no steps), twice promptly and then at most once an
hour until a day after the run's first attempt (p83-7), its ledger in green-tip.json, so a runner that never arrives no
longer leaves the Green tip trailing until the next push. An --also checkout is never asked. A pass that asked prints
one line after the checkout lines (so the first line, which the smoke and the reset-primary trigger read, is unchanged):
`master run: re-ran run <n> (id <id>; <k> jobs cancelled; <a> of 2)` (`ask <a>, one an hour)` past the second), `master
run: GitHub refused the re-run of run <n> (id <id>): <why>`, or `master run: the re-run of run <n> (id <id>) failed
(<why>): asked again after 1 h`. The primary's wait, when it has one, takes the reading's cause and causeKind (infra,
running, red or stopped); `none` drops both; `unread` leaves them as they are. An exception is one stderr line, `WARN:
primary-refresh: master run: <Type>: <msg>`, and changes no outcome, spell or write; a signal stops it as any child. It
adds up to about 62 s to a pass, inside launchd's 300 s interval.

stuck, a read that writes nothing (no rotation, no prune, no fetch, no temp file): the spells due now, for
/thread:status's Primary refresh line. It prints one JSON line, {"state": <path>, "stuck": [{key, name, kind, since,
outcome}], "waits": [{key, name, since, green, origin, behind, branch, outcome, cause, causeKind}] (cause and causeKind
null when the master run set none), "line": <str or null>}: waits holds
every entry of the waits file beside the state file, sorted by key. A spell is due once it is 24 h old from `since` (STUCK_AFTER, ADR 0066's first
notice), or at once when its kind is timed-out (a merge stopped mid-checkout may have left the live-loaded tree half
updated); a `since` in the future is never due. Due spells are ordered oldest first. A path key is named by its
directory's name, with the tail `; git -C <key> status`; `self-update` reads `primary-refresh self-update`, `job`
`primary-refresh job`, `prove` `primary-refresh prove` and `carrier` `landing carrier`, with no git tail; any other key is named as itself. `line` is `Primary refresh: ` and the spells
joined with ` · `, each `<name>: <outcome> (stuck since <since16>[; git -C <key> status])`, never cut; null when none is
due (no file included). An entry with no kind (before p37-7) reads the outcome `stuck (kind not yet read)`. It is a
point-in-time read with no window, only --now, and no freshness check. `line` also joins, after the spells, every wait
at least GREEN_WAIT_SHOW (2 h) old from its since and not in the future, `<name>: waits on the Green tip <g12>, <n>
behind origin/<d> (since <since16>)`, then `: <cause>` when the master run set one (a Green tip trailing origin for 2
hours, never the minutes of a normal full-suite
run; a merge burst moves the Green tip, so its since resets and the wait never shows). It is a
point-in-time read: a spell stands as the job's last pass wrote it
until a pass clears it, so with the job unloaded or dead it can be old, and a pass writes the file only when the map
changes, so its mtime says nothing about the job's health. A corrupt file is one WARN and a null line. Exit 0 for any
read; 1 when background_job.py cannot be loaded; 2 on usage (a bad --now).

The bundle: install writes BUNDLE's ten files beside each other in --bin-dir, with the marker
primary-refresh.installed: this copy (its install-rel primary-refresh.py, the plist's path), and live-checkout.sh,
default-branch.sh, background_job.py, rollout-settings.py, land-carrier.py, landing-register.py, merge-task.sh,
ladder.py and green-tip.py (the pass's target, p54-6) each at its repo path below the copy's directory (a mirrored mini plugin root, so live-checkout.sh's and
land-carrier.py's own sibling lookups work unchanged: the carrier's register check and rerun classifier). `bundle` prints the
table, one `<mode> <repo-rel> <install-rel>` line per file. The ntfy-push.py row an earlier table carried is dropped
(ADR 0075 d2), so a self-update's step 5 removes an installed ntfy-push.py as a file the candidate's table drops.
background_job.py holds the plumbing the background jobs share (the state file, the launchd job, the process-group
stop). `run`, `install` and `stuck` load the copy's own bundle's, else the primary's when the copy's bundle has no
file; a file that is there but
raises is the ERROR below, never the primary's, so a smoke refuses a candidate whose own module is broken. `bundle`
loads nothing: an installed copy runs a candidate's `bundle` before any helper is staged. When it cannot be loaded the
verb prints one line, `ERROR: primary-refresh <verb>: cannot load skills/_shared/scripts/background_job.py (no file
beside the copy or in <primary> | <the path> raised <Type>: <msg>): run primary-refresh.py install from a checkout that
holds the whole bundle`, and runs no further (no log rotation, no state).

The self-update, on the installed copy (the marker beside it) only, on every pass whose primary fetch succeeded and
whose target was read, whatever the primary read, at that target (`git cat-file blob <tip>:<rel>`: one sha, never a
short name, never the working tree): the bundle follows the Green tip, backwards included (a hand install past it goes
back once the Green tip's candidate smokes current). A real pass on a hold or a `fetch failed:` makes none. Its
exceptions are caught (`self-update: failed (<Type>: <msg>)`, kind failed), so it never skips the job check or the
state.
  1. The tip's primary-refresh.py equal to this copy: compare every row of this copy's own table (bytes and mode) with
     the copy's directory. Nothing differs: current, which clears the self-update spell (printed only under --dry-run,
     which otherwise prints `would install …` and stops there). Under --dry-run only, a stage that matches origin's
     freshly fetched tip reads current too: an older installed copy (origin's tip, its frozen rule) stages and smokes
     this candidate at origin's tip, so the candidate's own dry pass, which reads a Green tip behind it, still accepts
     it. A dry run on a hold has no target: current when the stage matches origin's tip, else `self-update: waits: no
     Green tip to install from (<why>)`.
  2. A tip already refused within the last 24 h (SMOKE_RETRY) is skipped, so each tip is smoked once; a tip whose
     install failed partway is restaged and installed with no second smoke.
  3. Stage, in a `.stage-*` directory beside the copy (leftovers removed first): the candidate script (compiled first),
     and the candidate's own table, read from `<python> -B <stage>/primary-refresh.py bundle` and checked strictly
     (every line `0<ooo> <rel> <rel>`, no `.` or `..` component, no install-rel starting `.` or naming the marker, unique
     install-rels, at most 32 lines, the copy's own row present), then every other row's file at the tip with its mode,
     and the marker. Each .py is compiled and each .sh passes `bash -n`.
  4. The smoke: the candidate runs the job's own argv (this pass's, as launchd passed it) with --state, --log and --now
     replaced in place where present (<stage>/smoke-state.json, <stage>/smoke.log, this pass's stamp), --state added if
     absent, and --dry-run added: so it fetches for real through its own staged live-checkout.sh, reads the hold,
     runs its compare-only self-update against the stage it was built from, and takes no run lock, so it runs while
     its parent holds one. Accepted only at exit 0 with no Traceback,
     its primary's outcome line neither `fetch failed:`, `not a primary checkout:`, `broken:`, `unreadable` nor `no
     move:` (a candidate whose resolver holds), and a `self-update: current` line; bounded by --smoke-timeout (300 s).
     A candidate that cannot read its own stage as current is refused, so the bundle never steps back to a Green tip
     whose copy reads origin's tip (one older than p54-6), nor onto one whose resolver holds. A refusal:
     `self-update: origin's bundle at <tip12> failed its smoke run (<why>): the installed copy is kept` (`the Green
     tip's bundle at <tip12> …` when the target is a Green tip behind origin's tip).
  5. Install, by the candidate's table: the helpers that differ, then every file of this copy's own table that the
     candidate's drops (removed, so a stale helper never shadows the primary's), then this copy, last, so a failure
     partway leaves the old copy running with its own table (and, once background_job.py is installed, calling the new
     module in process: the frozen interface below keeps it running): `installed <k> of <n> files, then <rel> failed
     (<e>): the next fetched pass finishes it` (kind install-failed). Success: `the installed bundle now matches
     origin/<d> at <tip12> (installed …; removed …)`, or `the installed bundle now matches the Green tip <tip12> of
     origin/<d> (…)`.
  A refusal opens or continues the `self-update` spell (kind refused, install-failed or failed, with the tip and tipAt),
  read by `stuck` like any spell. A helper an older copy cannot parse reads `broken:`, never moved, and the next
  fetched pass heals it.

The self-update contract is frozen: an installed copy sends every candidate `run`, --state, --log, --now and
--dry-run, the `bundle` subcommand, and reads its `<mode> <repo-rel> <install-rel>` lines and the `primary-refresh
<P>: <outcome>` and `self-update: current` lines back. Change any of them and every installed copy refuses every
candidate: the self-update spell shows on /thread:status's Primary refresh line after 24 h, and a hand-run install
recovers (tests/primary-refresh.test.sh I6 pins the literal tokens). p54-6 changed none of them: the green-tip.py row
is additive, live-checkout.sh with no target reads as an older copy expects, `no move:` is a new outcome an older copy
does not deny (GR-T3 pins that an older copy's smoke of this candidate reads `self-update: current`), and an installed
copy older than p54-6 installs p54-6's merge at origin's tip once, by its frozen rule. `run` takes no abbreviated flag, so the smoke's
rewrite names every flag one way. background_job.py's interface is in the contract too, additive only. Step 5 installs
it as a helper before this copy, so an install that fails partway leaves the OLD copy calling the NEW module in
process, and "the next fetched pass finishes it" holds only while every old call still binds. One that no longer binds
raises at BJ.state_path, the top of cmd_run, before the fetch and the self-update, on every pass: only a hand install
gets out of it. Frozen: the module at BJ_REL; every BJ.<name> this file calls or once called, its parameters by name
and in order: state_path(arg, name), read_state(path, prog, key, version) returning (entries, corrupt),
write_state(path, key, entries, version), atomic_write(path, data, mode), notify(script, message, server, run,
timeout) returning a Notified, its `run` called as run(argv, timeout, input) and read as (rc, out, err, timed_out),
job_python(), job_path(*first), launchd_plist(label, argv, path, interval, log) and kill_group(p, grace, reap); and
Notified's fields, rc, why, out, err, ran. notify is no longer called here (ADR 0075 d2), but an installed older copy
still calls it, so it stays listed. Never rename, remove or reorder any of them: a new parameter goes last with a
default, a new Notified field goes last, read_state stays a pair, and a new BJ call here joins the list. An entry never
leaves the list, even after this file stops making that call, because an installed older copy still makes it: retiring
one is a contract change that needs a hand re-install, the same rule as I6's tokens
(tests/background-job.test.mjs BJ10 holds every call here to the list and every listed call to the module's
signatures; BJ10b proves a retired call stays listed and binding).

The landing carrier (ADR 0078 d2), on the installed copy only and never under --dry-run, last in the pass, after the
state is written: `<python> -B <land-carrier.py> run --now <the pass's stamp>`, bounded by --carrier-timeout (240 s,
over the carrier's own 200 s deadline) and stopped with SMOKE_GRACE. The bundle's copy runs, else the primary's when
the bundle has none (an install older than the row); with neither, nothing is printed and the spell is left as it is.
The carrier paces itself (every 15 minutes) and its docstring holds its rules. Exit 0: each stdout line is logged as
`landing carrier: <line>` and the `carrier` spell ends; exit 3 (not due) prints nothing and leaves the spell exactly as
it was, its since included, so a carrier that fails on every real pass still reaches 24 h; a timeout is `landing
carrier: ran past <N> s and was stopped`, and any other exit `landing carrier: broken: exit <rc>: <its last stderr
line>`. Both failures open or continue the `carrier` spell, kind `broken` (outcome: the text after `landing carrier:
`), never timed-out, so `stuck` names it 24 h from its since and one slow pass is never an immediate stop. A spell
change is a second state write. The smoke never reaches it (--dry-run), but the stage compiles the candidate's
land-carrier.py like every bundled .py, so one that does not compile refuses the self-update.

The job check, on the installed copy: the self-update rewrites bundle files only; the interpreter, PATH, --log and
--job-shape live in the plist, which only install writes and only a re-bootstrap loads. A job whose --job-shape is below
JOB_SHAPE (an absent one reads 0) opens the `job` spell (kind stale-job), logged once, when it opens:
`job: the launchd job predates this copy (job shape <N>, wants <JOB_SHAPE>): re-run primary-refresh.py install and the
launchctl line it prints`. The first pass at JOB_SHAPE clears it, `job: current`. --dry-run only prints.

Signals: TERM, INT and HUP to a pass stop its live child's process group (background_job.py's kill_group: TERM, then
KILL after KILL_GRACE, 5 s; every child runs in its own session), then the pass exits 128 + the signal with the state
left as it was; a signal during a spawn is held until the child is recorded, and one during the run lock's wait ends
the wait at once, its fd closed. A smoke stopped by its bound is TERMed the
same way and stops its own child first (SMOKE_GRACE, 10 s, > KILL_GRACE), so nothing it started is orphaned. A pass
stops inside launchd's 20 s.

--dry-run fetches, then says what it would do: it moves nothing, installs nothing, rotates nothing, writes no state
and takes no run lock (--lock-wait is ignored).
--now pins the clock (tests). Exit 0 whatever it finds; 1 when background_job.py cannot be loaded (install: 2); 2 on
usage; 128 + N on a signal.

install (python >= 3.11, else exit 2: the bundled rollout-settings.py needs tomllib) writes the bundle into --bin-dir
(~/.local/state/thread/bin) from this checkout (or from the installed copy's own bundle, run from there), exit 2 naming
a missing source, and leaves anything else there alone. It writes the launchd job to --plist
(~/Library/LaunchAgents/<label>.plist): ProgramArguments [python, the copy, run, --primary <dir>, --also <dir>...,
--log <log>, --job-shape <JOB_SHAPE>], python being `python3` on PATH when it is this interpreter, else this
interpreter's own path; PATH git's directory, python's, /usr/bin, /bin, /usr/sbin, /sbin; StartInterval --interval
(300), RunAtLoad, ProcessType Background, --log for stdout and stderr. It runs the copy, never the primary's file, so
the job exists before the primary holds this script, its path never moves, and it updates itself. Then it prints `the
job runs <python>`, prunes (below), and prints the one line left to Lachy's shell: `launchctl bootout gui/<uid>/<label>
2>/dev/null; while launchctl print gui/<uid>/<label> >/dev/null 2>&1; do sleep 1; done; launchctl bootstrap gui/<uid>
<plist>`.

The prune at install, the only moment the watched set changes: install reads the job's state file (the default path,
which the job reads because the plist names no --state) and drops every spell whose key is not `self-update`, `job`,
`prove`, `carrier`, the primary, an --also checkout or `repaired:<primary>` (the keys a pass of this job writes), one
line each,
`primary-refresh install: dropped spell: <key> (not watched by this job)`, keeping every other entry exactly as read.
It writes the file only when it dropped one. It prunes the live file beside it the same way: every entry whose key is
not the primary or an --also checkout, one line each, `primary-refresh install: dropped live entry: <key> (not watched
by this job)`, written only when it dropped one; a missing or corrupt live file is left for the job's next pass. A missing or corrupt file is left for the job's next pass, and a write
that fails is one WARN (install still exits 0). A checkout dropped from --also, a moved primary or a junk key is
dropped by the next install;
an install not followed by its launchctl line leaves the old job running with its old targets, whose next pass reopens
any spell of its own that install dropped, with a fresh since. One job per state file, and one run lock beside it, so
two jobs sharing the file never run a pass at once: a second job installed under
another --label shares the default file and its `self-update` and `job` keys, so its install drops the first job's
checkout spells once, and that job's next pass reopens them with a fresh since.

Stdlib only; `run`, `stuck` and `bundle` run on python >= 3.9. It writes no note itself (the prove step's task-note
writes are reconcile-rollout.py's) and no Run record.
"""
import argparse
import fcntl
import importlib.util
import json
import os
import re
import shlex
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path

sys.dont_write_bytecode = True

HERE = Path(__file__).resolve().parent
PLUGIN_ROOT = HERE.parent.parent.parent
MARKER = "primary-refresh.installed"  # install writes it beside the copy: only that copy ever rewrites itself
INSTALLED = (HERE / MARKER).is_file()
BUNDLE_ROOT = HERE if INSTALLED else PLUGIN_ROOT
HOLD_REL = "skills/_shared/scripts/primary-hold.sh"
LC_REL = "skills/_shared/scripts/live-checkout.sh"
BJ_REL = "skills/_shared/scripts/background_job.py"
SELF_REL = "skills/_shared/scripts/primary-refresh.py"
CARRIER_REL = "skills/_shared/scripts/land-carrier.py"  # the landing carrier (ADR 0078 d2), run at the end of a pass
GREEN_REL = "skills/_shared/scripts/green-tip.py"  # the live target, the Green tip (ADR 0084 d1, p54-6)
COPY = "primary-refresh.py"  # the copy's install-rel: the plist's path, part of the self-update contract
# (mode, repo-rel, install-rel): what install writes, what the self-update stages and installs, what `bundle` prints.
BUNDLE = (
    ("0755", SELF_REL, COPY),
    ("0755", LC_REL, LC_REL),
    ("0755", "skills/execute/scripts/default-branch.sh", "skills/execute/scripts/default-branch.sh"),
    ("0644", BJ_REL, BJ_REL),
    ("0644", "skills/_shared/scripts/rollout-settings.py", "skills/_shared/scripts/rollout-settings.py"),
    ("0755", CARRIER_REL, CARRIER_REL),
    ("0755", "skills/_shared/scripts/landing-register.py", "skills/_shared/scripts/landing-register.py"),
    ("0755", "skills/execute/scripts/merge-task.sh", "skills/execute/scripts/merge-task.sh"),
    ("0644", "skills/_shared/scripts/ladder.py", "skills/_shared/scripts/ladder.py"),
    ("0755", GREEN_REL, GREEN_REL),
)
# Bump whenever install's ProgramArguments or EnvironmentVariables change: the self-update never rewrites the plist,
# so only this tells a job left on the old one (tests/primary-refresh.test.sh I4 pins both beside it).
JOB_SHAPE = 1
DEFAULT_INTERVAL = 300
DEFAULT_LABEL = "com.thread.primary-refresh"
DEFAULT_LOG = "~/Library/Logs/thread-primary-refresh.log"
DEFAULT_BIN = "~/.local/state/thread/bin"
STATE_VERSION = 1
STUCK_AFTER = timedelta(hours=24)      # a spell is due on the Primary refresh line (`stuck`) this long from its since
SMOKE_RETRY = timedelta(hours=24)      # a refused tip is smoked again after this (= STUCK_AFTER, by design)
CARRY_RETRY = timedelta(hours=1)       # a carry land.sh could not queue is asked again this long after its last try
CARRY_TIMEOUT = 480                    # land.sh's own LAND_DEADLINE (450 s) plus its local work
REPAIRED = "repaired:"                 # a state key's prefix: the last repair's record, no spell (the stuck read skips it)
LAND_REL = "skills/_shared/scripts/land.sh"  # the primary's own copy: not in the bundle, like the hold
PROVE_REL = "skills/execute/scripts/reconcile-rollout.py"  # the prove step runs the primary's own copy (ADR 0078 d1)
LIVE_NAME = "primary-live.json"        # the live file, beside the state file
GREEN_NAME = "primary-green.json"      # the waits file (a checkout waiting on the Green tip), beside the state file
GREEN_WAIT_SHOW = timedelta(hours=2)   # a wait joins the stuck line this long from its since (ADR 0084 Decided 9)
GREEN_BUDGET = 150                     # green-tip.py's budget on a real pass (gh asked, the record written)
GREEN_DRY_BUDGET = 30                  # … under --dry-run, the smoke's (no gh, nothing written)
MASTER_BUDGET = 60                     # green-tip.py's master run's budget (p74-1), a real pass only
PROVE_TIMEOUT = 120
GIT_TIMEOUT = 60
HOLD_TIMEOUT = 120
BUNDLE_TIMEOUT = 60
FF_TIMEOUT = 600
SMOKE_TIMEOUT = 300
CARRIER_TIMEOUT = 240  # the landing carrier's bound (its own --deadline is 200 s)
RUN_LOCK_WAIT = 120   # a real pass waits this long for another pass's run lock (--lock-wait), then reads busy
RUN_LOCK_POLL = 0.5   # … trying it this often
KILL_GRACE = 5    # every leaf child: git, the bash helpers, the hold
SMOKE_GRACE = 10  # a smoke's candidate, which stops its own child (KILL_GRACE) first
LOG_MAX = 1 << 20
TABLE_MAX = 32
SIGNALS = (signal.SIGTERM, signal.SIGINT, signal.SIGHUP)
HEX40 = re.compile(r"^[0-9a-f]{40}$")
BRANCH_RE = re.compile(r"^[A-Za-z0-9._][A-Za-z0-9._/-]*$")
# live-checkout.sh check's one line, form by form (its header is the other half of this contract).
CHECK_FORMS = {
    "current": re.compile(r"^current ([0-9a-f]{40})$"),
    "ahead": re.compile(r"^ahead ([0-9a-f]{40}) ([0-9]+)$"),
    "diverged": re.compile(r"^diverged ([0-9a-f]{40}) ([0-9]+) ([0-9]+)$"),
    "past": re.compile(r"^past ([0-9a-f]{40}) ([0-9]+)$"),  # a target only: on origin, past the Green tip
    "busy": re.compile(r"^busy ([0-9a-f]{40}) (.+)$"),
    "overlap": re.compile(r"^overlap ([0-9a-f]{40}) ([0-9]+) (.+)$"),
    "behind": re.compile(r"^behind ([0-9a-f]{40}) ([0-9]+) ([0-9a-f]{40})$"),
    "unreadable": re.compile(r"^unreadable (.+)$"),
}
CONTENT_FORMS = {  # live-checkout.sh content: a diverged checkout, read for its repair
    "busy": re.compile(r"^busy (.+)$"),
    "unreadable": re.compile(r"^unreadable (.+)$"),
    "untouched": re.compile(r"^untouched$"),
    "landed": re.compile(r"^landed ([0-9]+)$"),
    "pending": re.compile(r"^pending ([0-9]+)$"),  # a target only: on origin by content, not yet at the Green tip
    "unlanded": re.compile(r"^unlanded ([0-9]+) (.+)$"),
}
OVERLAP_FORMS = {
    "overlap": re.compile(r"^overlap (.+)$"),
    "clear": re.compile(r"^clear$"),
}
FF_FORMS = {
    "moved": re.compile(r"^moved ([0-9a-f]{40}) ([0-9a-f]{40})$"),
    "overlap": re.compile(r"^overlap (.+)$"),
    "refused": re.compile(r"^refused (.+)$"),
}
_SEG = r"[A-Za-z0-9._-]+"
ROW_RE = re.compile(rf"^(0[0-7]{{3}}) ({_SEG}(?:/{_SEG})*) ({_SEG}(?:/{_SEG})*)$")
SMOKE_DENIED = ("fetch failed:", "not a primary checkout:", "broken:", "unreadable", "no move:")
_STAMP = ""  # the pass's time, for the lines it prints
_ARGV = []   # the argv main parsed: the smoke runs the job's own
BJ = None    # background_job.py, loaded by main for run, install and stuck (_load_bj); importing this loads nothing


class _Signalled(BaseException):
    """A signal to the pass. A BaseException, so the self-update's `except Exception` never swallows it."""

    def __init__(self, signum):
        super().__init__(signum)
        self.signum = signum


def _on_signal(signum, _frame):
    raise _Signalled(signum)


def _env():
    """os.environ less the repo-local git vars a caller may export (GIT_DIR & co., primary-hold.sh's scrub)."""
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0")
    try:
        names = subprocess.run(["git", "rev-parse", "--local-env-vars"], capture_output=True, text=True,
                               timeout=GIT_TIMEOUT).stdout.split()
    except (OSError, subprocess.SubprocessError):
        names = []
    for n in names:
        if n not in ("GIT_CONFIG_COUNT", "GIT_CONFIG_PARAMETERS"):
            env.pop(n, None)
    return env


ENV = _env()


# ---- children: each in its own session, stopped with its whole group ------------------------------------------------

def _stop(p, grace):
    """background_job.py's kill_group (TERM, `grace`, KILL, a 5 s reap) with SIGNALS held, so a second signal cannot cut
    the wait short; it is raised once the group is gone."""
    mask = signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
    try:
        BJ.kill_group(p, grace, reap=5)
    finally:
        signal.pthread_sigmask(signal.SIG_SETMASK, mask)


def _drain(p):
    """What a stopped child left in its pipes, once its group is gone."""
    try:
        return p.communicate(timeout=2)
    except (subprocess.TimeoutExpired, ValueError, OSError):
        for f in (p.stdout, p.stderr):
            try:
                f.close()
            except (OSError, AttributeError):
                pass
        return b"", b""


def _run(argv, timeout, input=None, raw=False, grace=KILL_GRACE):
    """(rc, stdout, stderr, timed_out). The child starts in a new session; at its timeout, or when a signal (or
    KeyboardInterrupt) reaches here while it runs, its whole group is stopped (kill_group), and the signal re-raised.
    SIGNALS are held across the spawn, so one landing there is raised once the child is recorded; the child starts
    with the caller's own mask. stdout is text, stripped, or bytes, unstripped, with raw; stderr is text, stripped."""
    data = None if input is None else (input if isinstance(input, bytes) else input.encode("utf-8"))
    p = None
    timed_out = False
    mask = signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
    try:
        try:
            p = subprocess.Popen(argv, stdin=subprocess.DEVNULL if data is None else subprocess.PIPE,
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=ENV, start_new_session=True,
                                 preexec_fn=lambda: signal.pthread_sigmask(signal.SIG_SETMASK, mask))
        except OSError as e:
            return 127, (b"" if raw else ""), str(e), False
        finally:
            signal.pthread_sigmask(signal.SIG_SETMASK, mask)
        try:
            out, err = p.communicate(input=data, timeout=timeout)
        except subprocess.TimeoutExpired:
            timed_out = True
            _stop(p, grace)
            out, err = _drain(p)
    except BaseException:
        if p is not None:
            _stop(p, grace)
        raise
    rc = p.returncode if p.returncode is not None else -signal.SIGKILL
    err_s = (err or b"").decode("utf-8", "replace").strip()
    if raw:
        return rc, out or b"", err_s, timed_out
    return rc, (out or b"").decode("utf-8", "replace").strip(), err_s, timed_out


def git(d, *args, timeout=GIT_TIMEOUT, raw=False):
    """(returncode, stdout, stderr stripped); a git that cannot run reads as 127, one stopped at its bound as 128."""
    rc, out, err, timed_out = _run(["git", "-C", str(d), *args], timeout, raw=raw)
    if timed_out:
        return 128, (b"" if raw else ""), f"git {args[0]} ran past {timeout} s and was stopped"
    return rc, out, err


def _flat(s):
    return " ".join(str(s).split())


def _last_line(text, n=200):
    lines = [_flat(x) for x in str(text).splitlines() if x.strip()]
    return lines[-1][:n] if lines else ""


def _why_line(text, n=200):
    """git's reason: its last `fatal:` or `error:` line (a transport failure's hint lines come after it), else the
    last non-empty line."""
    lines = [_flat(x) for x in str(text).splitlines() if x.strip()]
    said = [x for x in lines if x.startswith(("fatal:", "error:"))]
    return (said or lines or [""])[-1][:n]


def _real(p):
    return Path(os.path.realpath(os.path.expanduser(str(p))))


def _line(label, text):
    print(f"{_STAMP} primary-refresh {label}: {text}", flush=True)


def _helper(rel, primary):
    """A bundle file: the copy's own (BUNDLE_ROOT/<rel>), else the primary's; None with neither."""
    for base in (BUNDLE_ROOT, Path(primary)):
        f = base / rel
        if f.is_file():
            return f
    return None


def _lc(script, mode, *args, timeout=GIT_TIMEOUT):
    return _run(["bash", str(script), mode, *[str(a) for a in args]], timeout)


def _said(rc, out, timed_out=False, timeout=GIT_TIMEOUT):
    if timed_out:
        return f"ran past {timeout} s"
    if rc != 0:
        return f"exit {rc}"
    if not out:
        return "no output"
    return f'unrecognised output "{_flat(out)[:80]}"'


def _form(forms, rc, out, timed_out):
    """(form, match) for a helper's one promised line, else (None, None)."""
    if timed_out or rc != 0:
        return None, None
    lines = out.splitlines()
    if len(lines) != 1:
        return None, None
    rx = forms.get(lines[0].split(" ", 1)[0])
    m = rx.match(lines[0]) if rx else None
    return (lines[0].split(" ", 1)[0], m) if m else (None, None)


# ---- one checkout's pass --------------------------------------------------------------------------------------------

def checkout_problem(d):
    """None for a main checkout that is its own toplevel and no Rollout clone; else why not."""
    rc, top, _ = git(d, "rev-parse", "--show-toplevel")
    if rc != 0:
        return "not a git checkout"
    if _real(top) != _real(d):
        return f"not its own toplevel ({top})"
    rc1, gd, _ = git(d, "rev-parse", "--path-format=absolute", "--git-dir")
    rc2, gc, _ = git(d, "rev-parse", "--path-format=absolute", "--git-common-dir")
    if rc1 or rc2:
        return "its git dir cannot be read"
    if _real(gd) != _real(gc):
        return "a linked worktree (an Engine snapshot or a session's worktree)"
    if _real(d).name.endswith("-rollout"):
        return "a Rollout clone"
    return None


def hold(primary):
    """primary-hold.sh's line, flattened, or None when nothing holds. Fails closed."""
    script = Path(primary) / HOLD_REL
    if not script.is_file():
        return f"no {HOLD_REL} in the primary"
    rc, out, err, timed_out = _run(["bash", str(script), str(primary)], HOLD_TIMEOUT)
    if timed_out:
        return f"the hold check ran past {HOLD_TIMEOUT} s and was stopped"
    if rc != 0:
        said = _flat(err or out)
        return (f"the hold check exited {rc}" + (f": {said}" if said else ""))[:240]
    return _flat(out) or None


def _origin_tip(d, branch):
    rc, t, _ = git(d, "rev-parse", "-q", "--verify", f"refs/remotes/origin/{branch}^{{commit}}")
    return t if rc == 0 and HEX40.match(t) else None


def _load_green(primary):
    """green-tip.py, the bundle's copy else the primary's: (module, None), or (None, why it cannot be loaded)."""
    f = _helper(GREEN_REL, primary)
    if f is None:
        return None, f"no file beside the copy or in {primary}"
    try:
        spec = importlib.util.spec_from_file_location("thread_green_tip", str(f))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
    except Exception as e:  # noqa: BLE001 — a resolver that will not load holds, never origin's tip
        return None, f"{type(e).__name__}: {_flat(e)[:160]}"
    return mod, None


def _no_move(r, branch):
    """A hold's outcome (the module docstring's d): nothing moves, and never to origin's tip."""
    if r.get("cause") == "unreachable":
        return f"fetch failed: {r.get('why')}", "fetch-failed", None, branch
    return f"no move: {r.get('why')} (never origin's tip)", "green-held", None, branch


def refresh(d, primary, is_primary, dry_run, ff_timeout, now, entry, extra, green=None):
    """One checkout's pass: (outcome, kind, tip, branch). kind None clears a stuck spell (current, moved, ahead, past,
    repaired), `dry` changes nothing (would move), any other is stuck. tip is the pass's target as this pass read it:
    the Green tip (green-tip.py's), or origin's tip for a repo that publishes none (ff's verified new sha after a move),
    None when the fetch did not succeed or on a hold: the self-update runs on it whatever the checkout read. `entry` is
    this checkout's spell as last written (its repair field read by the carry), `now` the pass's time, `extra` a dict a
    repair fills: "repair" (the spell's repair field) or "record" (the repaired: entry), and `green` a dict the pass
    fills once the default branch's fetch succeeded: {fetched, kind (green, origin or hold), target, origin, behind,
    cause, why}."""
    if green is None:
        green = {}
    why = checkout_problem(d)
    if why:
        return f"not a primary checkout: {why}", "not-primary", None, None
    lc = _helper(LC_REL, primary)
    if lc is None:
        return f"broken: no {LC_REL} beside the copy or in {primary}", "broken", None, None
    rc, out, _, timed_out = _lc(lc, "default", d)
    if timed_out:
        return (f"fetch failed: cannot resolve origin's default branch (origin did not answer within {GIT_TIMEOUT} s)",
                "fetch-failed", None, None)
    if rc == 1:
        return ("fetch failed: cannot resolve origin's default branch (no origin/HEAD, origin/master or origin/main "
                "here, and origin did not answer)", "fetch-failed", None, None)
    if rc != 0 or len(out.splitlines()) != 1 or not BRANCH_RE.match(out):
        return f"broken: live-checkout.sh default: {_said(rc, out)}", "broken", None, None
    branch = out
    frc, _, ferr, fto = _lc(lc, "fetch", d, branch)
    if fto:
        return f"fetch failed: git fetch ran past {GIT_TIMEOUT} s and was stopped", "fetch-failed", None, branch
    if frc != 0:
        return f"fetch failed: {_why_line(ferr) or f'exit {frc}'}", "fetch-failed", None, branch
    gt, gwhy = _load_green(primary)
    if gt is None:
        return f"broken: cannot load {GREEN_REL} ({gwhy})", "broken", None, branch
    try:
        r = gt.resolve(d, branch, checkout=True, gh=not dry_run, write=not dry_run,
                       budget=GREEN_DRY_BUDGET if dry_run else GREEN_BUDGET, now=now, run=_run,
                       nogh_why="gh is not asked under --dry-run")
    except Exception as e:  # noqa: BLE001 — a resolver that raises holds, never origin's tip
        return f"broken: green-tip.py raised {type(e).__name__}: {_flat(e)[:160]}", "broken", None, branch
    origin = r.get("origin")
    hold_why = r.get("why") if r.get("kind") == "hold" else None
    target = None if hold_why is not None else r.get("target")
    # pin: the commit every step below reads and moves to, the resolver's verified Green tip whenever its kind is
    # green, at origin's tip included, so a fetch that moves origin/<d> mid-pass is never followed (c2). lead: the
    # Green-tip words, only when that tip is not origin's.
    pin = target if r.get("kind") == "green" and target else None
    lead = pin if pin and pin != origin else None
    n = r.get("behind")
    green.update(fetched=True, kind="hold" if hold_why is not None else ("green" if lead else "origin"),
                 target=target, origin=origin, behind=n, cause=r.get("cause"), why=r.get("why"))
    rc, out, _, timed_out = _lc(lc, "check", d, branch, *([pin] if pin else []))
    form, m = _form(CHECK_FORMS, rc, out, timed_out)
    ptip = None if hold_why is not None else (pin or _origin_tip(d, branch))
    if form is None:
        return (f"broken: live-checkout.sh check: {_said(rc, out, timed_out)}", "broken", ptip,
                branch)
    if form == "unreadable":
        return f"unreadable: {m.group(1)}", "unreadable", ptip, branch
    tip = None if hold_why is not None else m.group(1)
    if form == "current":
        if hold_why is not None:
            return _no_move(r, branch)
        if lead:
            return (f"current at the Green tip {lead[:12]} ({n} behind origin/{branch}: waits on the Green tip)", None,
                    tip, branch)
        return "current", None, tip, branch
    if form == "past":
        return (f"past the Green tip {tip[:12]} by {m.group(2)} (on origin/{branch}): waits on the Green tip", None,
                tip, branch)
    if form == "ahead":
        return f"ahead {m.group(2)}: left to its landing route", None, tip, branch
    if form == "diverged":
        if is_primary:
            return repair(d, lc, primary, branch, tip, (m.group(2), m.group(3)), dry_run, ff_timeout, now, entry, extra,
                          lead=lead, hold_why=hold_why, pin=pin)
        return f"diverged (ahead {m.group(2)}, behind {m.group(3)}): never integrated here", "diverged", tip, branch
    if form == "busy":
        return f"busy: {m.group(2)}", "busy", tip, branch
    if hold_why is not None:  # behind, or an overlap, with no Green tip to move to: nothing moves
        return _no_move(r, branch)
    if is_primary:
        h = hold(d)
        if h:
            return f"held: {h}", "held", tip, branch
    if form == "overlap":
        if lead:
            return f"refused: local changes overlap the Green tip {lead[:12]} ({m.group(3)})", "refused", tip, branch
        return f"refused: local changes overlap origin/{branch} ({m.group(3)})", "refused", tip, branch
    behind, head = m.group(2), m.group(3)
    if dry_run:
        if lead:
            return (f"would move {head[:12]}..{tip[:12]} ({behind} commits) to the Green tip ({n} behind "
                    f"origin/{branch})", "dry", tip, branch)
        return f"would move {head[:12]}..{tip[:12]} ({behind} commits)", "dry", tip, branch
    rc, out, _, timed_out = _lc(lc, "ff", d, branch, *([pin] if pin else []), timeout=ff_timeout)
    if timed_out:
        return (f"timed out: git merge --ff-only ran past {ff_timeout} s and was stopped: the working tree may be "
                f"partly updated (git -C {d} status)", "timed-out", tip, branch)
    form, m = _form(FF_FORMS, rc, out, False)
    if form == "moved":
        new = m.group(2)
        now_head = git(d, "rev-parse", "-q", "--verify", "HEAD^{commit}")[1]
        if now_head != new:
            return (f"broken: live-checkout.sh ff: said moved to {new[:12]}, HEAD is {now_head[:12] or 'unreadable'}",
                    "broken", tip, branch)
        if lead:
            return (f"moved {m.group(1)[:12]}..{new[:12]} ({behind} commits) to the Green tip ({n} behind "
                    f"origin/{branch})", None, new, branch)
        return f"moved {m.group(1)[:12]}..{new[:12]} ({behind} commits)", None, new, branch
    if form == "overlap":
        if lead:
            return f"refused: local changes overlap the Green tip {lead[:12]} ({m.group(1)})", "refused", tip, branch
        return f"refused: local changes overlap origin/{branch} ({m.group(1)})", "refused", tip, branch
    if form == "refused":
        return f"refused: {m.group(1)}", "refused", tip, branch
    return f"broken: live-checkout.sh ff: {_said(rc, out)}", "broken", tip, branch


# ---- the repair of a diverged primary (ADR 0078 d4; the rules are the module docstring's) ---------------------------------

def repair(d, lc, primary, branch, tip, counts, dry_run, ff_timeout, now, entry, extra, lead=None, hold_why=None,
           pin=None):
    """A diverged primary's pass (the module docstring's repair), refresh's 4-tuple. pin is the Green tip the content is
    read against and the reset goes to (refresh's pin: at origin's tip included), lead the same commit when it is not
    origin's tip (the Green-tip words); hold_why a hold's why: no Green tip, so the reset waits while the read, the hold
    and the carry run as ever."""
    base = f"diverged (ahead {counts[0]}, behind {counts[1]})"
    rc, out, _, timed_out = _lc(lc, "content", d, branch, *([pin] if pin else []))
    form, m = _form(CONTENT_FORMS, rc, out, timed_out)
    if form is None:
        return f"broken: live-checkout.sh content: {_said(rc, out, timed_out)}", "broken", tip, branch
    if form == "busy":
        return f"{base}: repair waits ({m.group(1)})", "diverged", tip, branch
    if form == "unreadable":
        return f"unreadable: {m.group(1)}", "unreadable", tip, branch
    head = git(d, "rev-parse", "-q", "--verify", "HEAD^{commit}")[1]
    if not HEX40.match(head):
        return "unreadable: HEAD names no commit", "unreadable", tip, branch
    h = hold(d)
    if h:
        return f"{base}: repair held: {h}", "diverged", tip, branch
    if form == "pending":
        return (f"{base}: repair waits (its content is on origin/{branch}, not yet at the Green tip {(pin or '')[:12]})",
                "diverged", tip, branch)
    if form == "landed":
        if hold_why is not None:
            return f"{base}: repair waits (no Green tip to reset to: {hold_why})", "diverged", tip, branch
        return _reset(d, lc, branch, tip, head, base, counts, dry_run, ff_timeout, extra, green=bool(lead))
    return _carry(d, primary, branch, tip, head, base, dry_run, now, entry, extra)


def _reset(d, lc, branch, tip, head, base, counts, dry_run, ff_timeout, extra, green=False):
    """The reset of a primary whose ahead commits are all on origin by content: a backup ref, then `reset --keep` to
    tip, the pass's target as check read it (the Green tip, else origin's tip), the overlap read against that same
    commit, never the ref as it stands later; green chooses the Green-tip words (a Green tip behind origin's tip)."""
    if green:
        where = f"reset {head[:12]} to the Green tip {tip[:12]} of origin/{branch}"
    else:
        where = f"reset {head[:12]} to origin/{branch} at {tip[:12]}"
    why = f"ahead {counts[0]}, behind {counts[1]}: their content is already on origin"
    rc, out, _, timed_out = _lc(lc, "overlap", d, tip)
    form, m = _form(OVERLAP_FORMS, rc, out, timed_out)
    if form is None:
        return f"broken: live-checkout.sh overlap: {_said(rc, out, timed_out)}", "broken", tip, branch
    if form == "overlap":
        if green:
            return (f"{base}: repair refused: local changes overlap the Green tip {tip[:12]} ({m.group(1)})",
                    "diverged", tip, branch)
        return f"{base}: repair refused: local changes overlap origin/{branch} ({m.group(1)})", "diverged", tip, branch
    if dry_run:
        return f"would {where} ({why})", "dry", tip, branch
    if git(d, "rev-parse", "-q", "--verify", "HEAD^{commit}")[1] != head:
        return f"{base}: repair waits (HEAD moved during the pass)", "diverged", tip, branch
    ref = "refs/thread/primary-backup/" + re.sub(r"[^0-9T]", "", _STAMP[:19])
    urc, _, uerr = git(d, "update-ref", ref, head, "0" * 40)
    if urc != 0:
        return f"broken: cannot write the backup ref {ref} ({_why_line(uerr) or urc})", "broken", tip, branch
    rrc, _, rerr, rto = _run(["git", "-C", str(d), "reset", "--keep", tip], ff_timeout)
    if rto:
        return (f"timed out: git reset --keep ran past {ff_timeout} s and was stopped: the working tree may be partly "
                f"updated (git -C {d} status)", "timed-out", tip, branch)
    if rrc != 0:
        git(d, "update-ref", "-d", ref, head)
        return f"{base}: repair refused: git reset --keep: {_why_line(rerr) or rrc}", "diverged", tip, branch
    now_head = git(d, "rev-parse", "-q", "--verify", "HEAD^{commit}")[1]
    if now_head != tip:
        return (f"broken: git reset --keep said done, HEAD is {now_head[:12] or 'unreadable'}, not {tip[:12]} (backup "
                f"{ref})", "broken", tip, branch)
    line = f"repaired: {where} ({why}; backup {ref})"
    extra["record"] = {"since": _STAMP, "kind": "repaired", "kindSince": _STAMP, "outcome": line, "backup": ref,
                       "head": head, "tip": tip}
    return line, None, tip, branch


def _carry(d, primary, branch, tip, head, base, dry_run, now, entry, extra):
    """The carry of a diverged primary's local commits to a landing PR, by land.sh: once per head while queued, retried
    after CARRY_RETRY otherwise."""
    prev = entry.get("repair") if isinstance(entry, dict) else None
    if isinstance(prev, dict) and prev.get("head") == head:
        result = str(prev.get("result") or "")
        if result.startswith("queued"):
            return f"{base}: carried: {result}", "diverged", tip, branch
        at = _parse_iso(prev.get("at"))
        if at is not None and now - at < CARRY_RETRY:
            return f"{base}: not carried ({result})", "diverged", tip, branch
    if dry_run:
        return f"would carry {head[:12]} to a landing PR ({base})", "dry", tip, branch
    land = Path(primary) / LAND_REL
    if not land.is_file():
        return f"broken: no {LAND_REL} in the primary", "broken", tip, branch
    rc, out, err, timed_out = _run(["bash", str(land), "--", str(d)], CARRY_TIMEOUT)
    if timed_out:
        result = f"land.sh ran past {CARRY_TIMEOUT} s and was stopped"
    elif (rc == 0 and out.startswith(("queued", "landed", "not landed:"))) or (rc == 1 and out.startswith("stuck:")):
        result = _flat(out)
    else:
        said = _said(rc, out) + (f": {_last_line(err, 120)}" if err else "")
        return f"broken: land.sh: {said}", "broken", tip, branch
    extra["repair"] = {"head": head, "at": _STAMP, "result": result}
    if result == "landed":
        return f"{base}: carried: landed", None, tip, branch
    if result.startswith("queued"):
        return f"{base}: carried: {result}", "diverged", tip, branch
    return f"{base}: not carried ({result})", "diverged", tip, branch


# ---- state and the stuck read ---------------------------------------------------------------------------------------

def _parse_iso(s):
    """A tz-aware datetime for an ISO string, else None (a non-string, empty or unparseable value)."""
    if not isinstance(s, str) or not s:
        return None
    try:
        t = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.astimezone()


def _state_file(arg):
    """The state file: --state, else ${XDG_STATE_HOME:-~/.local/state}/thread/primary-refresh.json, the job's own (its
    plist names no --state), read by run, stuck and install's prune alike."""
    return BJ.state_path(arg, "primary-refresh.json")


def _lock_file(state_path):
    """The run lock beside the state file: its `.json` suffix replaced with `.lock`, else `.lock` appended, so never the
    state file itself (the job's primary-refresh.json locks primary-refresh.lock)."""
    p = Path(state_path)
    return p.with_suffix(".lock") if p.suffix == ".json" else p.with_name(p.name + ".lock")


def _busy(lock, waited):
    """The line a real pass prints, in place of its checkout passes, when another pass still holds its run lock."""
    return f"busy: another pass holds {lock} (waited {waited} s)"


def _run_lock(path, wait):
    """The run lock (the module docstring's), as (state, fd): ("held", fd) once an exclusive flock on `path` is taken,
    trying every RUN_LOCK_POLL for up to `wait` seconds; ("busy", None) when another holder still has it then;
    ("unlocked", None), with one WARN, when it cannot be opened or flocked for any other reason (fail open). The fd is
    closed on every path that does not return it, a signal during the wait included."""
    try:
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        fd = os.open(path, os.O_RDWR | os.O_CREAT, 0o600)
    except OSError as e:
        why = e
    else:
        why = None
        deadline = time.monotonic() + wait
        try:
            while True:
                try:
                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    return "held", fd
                except BlockingIOError:
                    left = deadline - time.monotonic()
                    if left <= 0:
                        break
                    time.sleep(min(RUN_LOCK_POLL, left))
        except OSError as e:  # any flock failure but "held"
            why = e
        except BaseException:  # a signal during the wait (_Signalled)
            os.close(fd)
            raise
        os.close(fd)
        if why is None:
            return "busy", None
    print(f"WARN: primary-refresh: cannot take the run lock {path} ({why}): this pass runs unlocked", file=sys.stderr)
    return "unlocked", None


def _read_state(path, stamp):
    """(stuck, dirty): the entries, each field checked, and whether the file read as corrupt or anything was dropped or
    read as something else (so the file is rewritten valid). background_job.py's read_state reads the file. The fields
    an earlier copy wrote for its notices (notified, notifyFailed, notifyWhy, notifiedKinds) are kept exactly as read,
    never checked, so they are never a reason to rewrite. Never raises."""
    stuck, dirty = BJ.read_state(path, "primary-refresh", "stuck", STATE_VERSION)
    out = {}
    for k, v in stuck.items():
        if not isinstance(v, dict) or _parse_iso(v.get("since")) is None:
            print(f"WARN: primary-refresh: state {path}: entry {k} has no readable since: dropped", file=sys.stderr)
            dirty = True
            continue
        e = dict(v)
        if not isinstance(e.get("kind"), str):
            e.pop("kind", None)
            e.pop("kindSince", None)
        elif _parse_iso(e.get("kindSince")) is None:
            e["kindSince"] = stamp
        if "tipAt" in e and _parse_iso(e["tipAt"]) is None:
            e.pop("tipAt")
        if "tip" in e and not (isinstance(e["tip"], str) and HEX40.match(e["tip"])):
            e.pop("tip")
        dirty = dirty or e != v
        out[k] = e
    return out, dirty


def _spell(stuck, key, kind, outcome, stamp, **extra):
    """Open or continue key's stuck spell: since never moves; a new kind (or none yet, an entry in the shape before
    p37-7) restarts kindSince only. Any other field an entry holds is kept as it is."""
    e = stuck.get(key)
    if e is None:
        e = stuck[key] = {"since": stamp, "kind": kind, "kindSince": stamp, "outcome": outcome}
    else:
        if e.get("kind") != kind:
            e["kind"], e["kindSince"] = kind, stamp
        e["outcome"] = outcome
    e.update(extra)
    return e


def _stuck_name(key):
    """A spell's name on the Primary refresh line, and whether it takes the git tail (a checkout path only)."""
    if key == "self-update":
        return "primary-refresh self-update", False
    if key == "job":
        return "primary-refresh job", False
    if key == "prove":
        return "primary-refresh prove", False
    if key == "carrier":
        return "landing carrier", False
    if os.path.isabs(key):
        return (Path(key).name or key), True
    return key, False


def _stuck_outcome(e):
    """A spell's outcome on the Primary refresh line: its latest pass's, or `stuck (kind not yet read)` for an entry
    with no kind (before p37-7)."""
    if isinstance(e.get("kind"), str):
        return _flat(e.get("outcome") or e["kind"])
    return "stuck (kind not yet read)"


def _stuck_text(key, e):
    """`<name>: <outcome> (stuck since <since16>[; git -C <key> status])`, one line, never cut."""
    name, path = _stuck_name(key)
    tail = f"; git -C {key} status" if path else ""
    return f"{name}: {_stuck_outcome(e)} (stuck since {str(e.get('since') or '')[:16]}{tail})"


def _due(e, now):
    """A spell on the Primary refresh line: 24 h from since (STUCK_AFTER), or at once for timed-out; never a since in
    the future, and never a repair's record (kind repaired)."""
    since = _parse_iso(e.get("since"))
    if since is None or since > now or e.get("kind") == "repaired":
        return False
    return e.get("kind") == "timed-out" or now - since >= STUCK_AFTER


def _parse_now(s):
    if not s:
        return datetime.now().astimezone()
    return _parse_iso(s)


def _rotate(log):
    """A log over LOG_MAX moves to <log>.1; a pass whose stdout or stderr is that file carries on in a fresh one."""
    p = Path(os.path.expanduser(log))
    try:
        st = p.stat()
    except OSError:
        return
    if st.st_size <= LOG_MAX:
        return
    same = []
    for fd in (1, 2):
        try:
            s = os.fstat(fd)
        except OSError:
            continue
        if (s.st_dev, s.st_ino) == (st.st_dev, st.st_ino):
            same.append(fd)
    try:
        os.replace(p, f"{p}.1")
    except OSError as e:
        print(f"WARN: primary-refresh: cannot rotate {p}: {e}", file=sys.stderr)
        return
    if same:
        try:
            sys.stdout.flush()
            sys.stderr.flush()
            fd = os.open(p, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
            for t in same:
                os.dup2(fd, t)
            os.close(fd)
        except OSError:
            pass


# ---- the self-update ------------------------------------------------------------------------------------------------

def _parse_table(text):
    """A candidate's `bundle` lines as rows, checked strictly; ValueError says why not."""
    lines = text.splitlines()
    if not lines:
        raise ValueError("no rows")
    if len(lines) > TABLE_MAX:
        raise ValueError(f"{len(lines)} rows, more than {TABLE_MAX}")
    rows, seen = [], set()
    for line in lines:
        m = ROW_RE.match(line)
        if not m:
            raise ValueError(f'line "{line[:60]}"')
        mode, rel, irel = m.groups()
        if any(part in (".", "..") for part in rel.split("/") + irel.split("/")):
            raise ValueError(f'"{line[:60]}" has a . or .. component')
        if irel.startswith(".") or irel == MARKER:
            raise ValueError(f'"{line[:60]}" installs to {irel}')
        if irel in seen:
            raise ValueError(f"{irel} twice")
        seen.add(irel)
        rows.append((mode, rel, irel))
    if not any(irel == COPY and rel == SELF_REL for _, rel, irel in rows):
        raise ValueError(f"no {SELF_REL} {COPY} row")
    return rows


def _differs(src, dst, mode):
    """Whether dst is not src's bytes with mode (a missing or irregular dst differs)."""
    try:
        if dst.is_symlink() or not dst.is_file():
            return True
        if stat.S_IMODE(dst.stat().st_mode) != int(mode, 8):
            return True
        data = src if isinstance(src, bytes) else src.read_bytes()
        return dst.read_bytes() != data
    except OSError:
        return True


def _smoke_argv(argv, stage, stamp):
    """The job's own argv for the candidate: --state, --log and --now replaced in place (`--flag V` or `--flag=V`) where
    present, --state added where absent, --dry-run added; every other token as it was."""
    repl = {"--state": str(stage / "smoke-state.json"), "--log": str(stage / "smoke.log"), "--now": stamp}
    out, seen, i = [], set(), 0
    while i < len(argv):
        t = argv[i]
        k = t.split("=", 1)[0]
        if t in repl:
            out += [t, repl[t]]
            seen.add(t)
            i += 2
            continue
        if k in repl and "=" in t:
            out.append(f"{k}={repl[k]}")
            seen.add(k)
        else:
            out.append(t)
        i += 1
    if "--state" not in seen:
        out += ["--state", repl["--state"]]
    return out + ["--dry-run"]


def _smoke(stage, primary, stamp, smoke_timeout):
    """None when the staged candidate passes its smoke run, else why not (one line, at most 80 characters)."""
    argv = _smoke_argv(_ARGV, stage, stamp)
    rc, out, err, timed_out = _run([sys.executable, "-B", str(stage / COPY), *argv], smoke_timeout, grace=SMOKE_GRACE)
    if timed_out:
        why = f"ran past {smoke_timeout} s and was stopped"
    elif rc != 0:
        why = f"exit {rc}: {_last_line(err) or _last_line(out) or 'no output'}"
    elif "Traceback" in err:
        why = f"a traceback: {_last_line(err)}"
    else:
        pre = f" primary-refresh {primary}: "
        said = [ln.split(pre, 1)[1] for ln in out.splitlines() if pre in ln]
        outcomes = [s for s in said if not s.startswith(("self-update:", "job:"))]
        if not outcomes:
            why = f"no primary-refresh line for {primary}"
        elif outcomes[0].startswith(SMOKE_DENIED):
            why = outcomes[0]
        elif "self-update: current" not in said:
            why = "no self-update: current line"
        else:
            return None
    return _flat(why)[:80]


def _install(stage, table, me, branch, t12, green=False):
    """The helpers that differ, then the files this copy's table has and the candidate's drops, then the copy."""
    cdir = me.parent
    irels = {irel for _, _, irel in table}
    steps = [("install", mode, irel) for mode, _, irel in table
             if irel != COPY and _differs(stage / irel, cdir / irel, mode)]
    steps += [("remove", None, irel) for _, _, irel in BUNDLE if irel not in irels and os.path.lexists(cdir / irel)]
    copy_mode = next(mode for mode, _, irel in table if irel == COPY)
    if _differs(stage / COPY, me, copy_mode):
        steps.append(("install", copy_mode, COPY))
    done = {"install": [], "remove": []}
    for k, (op, _, irel) in enumerate(steps):
        dst = cdir / irel
        try:
            if op == "install":
                os.makedirs(dst.parent, exist_ok=True)
                os.replace(stage / irel, dst)
            else:
                try:
                    os.unlink(dst)
                except FileNotFoundError:
                    pass
        except OSError as e:
            return (f"self-update: installed {k} of {len(steps)} files, then {irel} failed ({e}): the next fetched pass "
                    "finishes it"), "install-failed"
        done[op].append(irel)
    parts = [f"installed {', '.join(done['install'])}"] if done["install"] else []
    if done["remove"]:
        parts.append(f"removed {', '.join(done['remove'])}")
    if green:
        return (f"self-update: the installed bundle now matches the Green tip {t12} of origin/{branch} "
                f"({'; '.join(parts)})"), None
    return f"self-update: the installed bundle now matches origin/{branch} at {t12} ({'; '.join(parts)})", None


def _bundle_diff(primary, t, src, me):
    """(same, diff): whether t's primary-refresh.py (its bytes in src, read here when None) is this copy's, and then the
    install-rels of every other row of this copy's table whose blob or mode at t differs from the copy's directory."""
    if src is None:
        rc, src, _ = git(primary, "cat-file", "blob", f"{t}:{SELF_REL}", raw=True)
        if rc != 0 or not src:
            return False, []
    if src != me.read_bytes():
        return False, []
    diff = []
    for mode, rel, irel in BUNDLE:
        if irel == COPY:
            continue
        rc, data, _ = git(primary, "cat-file", "blob", f"{t}:{rel}", raw=True)
        if rc != 0 or _differs(data, me.parent / irel, mode):
            diff.append(irel)
    return True, diff


def _matches(primary, t, me):
    """Whether the installed bundle is t's (step 1's compare): t's primary-refresh.py equals this copy's bytes and every
    other row matches t's blob and mode."""
    same, diff = _bundle_diff(primary, t, None, me)
    return same and not diff


def self_update(primary, branch, tip, args, stuck, now, stamp, origin=None, green=False, why=None):
    """The installed copy's self-update at `tip`, the pass's target (the module docstring's steps): (line or None,
    kind). kind None clears the self-update spell, `keep` leaves it as it is, any other opens or continues it. origin is
    origin's freshly fetched tip (read only under --dry-run, step 1's origin arm), green whether tip is a Green tip
    that is not origin's tip (the wording), and why a hold's why when tip is None (a dry run on a hold)."""
    if tip is None:  # a dry run on a hold (cmd_run's gate): nothing to install from
        if origin and _matches(primary, origin, Path(__file__).resolve()):
            return "self-update: current", None
        return f"self-update: waits: no Green tip to install from ({why})", "keep"
    me = Path(__file__).resolve()
    t12 = tip[:12]
    rc, src, _ = git(primary, "cat-file", "blob", f"{tip}:{SELF_REL}", raw=True)
    if rc != 0 or not src:
        if green:
            return f"self-update: the Green tip {t12} lacks {SELF_REL}: the installed bundle is kept", "refused"
        return f"self-update: origin's tip {t12} lacks {SELF_REL}: the installed bundle is kept", "refused"
    same, diff = _bundle_diff(primary, tip, src, me)
    if same and not diff:
        return ("self-update: current" if args.dry_run else None), None
    if args.dry_run:
        if origin and origin != tip and _matches(primary, origin, me):
            return "self-update: current", None  # an older copy's smoke: its stage was built at origin's tip
        if same:
            return f"self-update: would install {', '.join(diff)}", "keep"
        return f"self-update: would install origin's bundle at {t12} (its primary-refresh.py differs)", "keep"
    e = stuck.get("self-update") or {}
    smoke = True
    if e.get("tip") == tip and e.get("kind") == "refused":
        at = _parse_iso(e.get("tipAt"))
        if at is not None and now - at < SMOKE_RETRY:
            return None, "keep"
    elif e.get("tip") == tip and e.get("kind") == "install-failed":
        smoke = False  # this tip passed its smoke: restage and install
    for old in me.parent.glob(".stage-*"):
        if old.is_dir() and not old.is_symlink():
            shutil.rmtree(old, ignore_errors=True)
        else:
            try:
                old.unlink()
            except OSError:
                pass
    stage = Path(tempfile.mkdtemp(prefix=".stage-", dir=str(me.parent)))
    try:
        return _stage_and_install(primary, branch, tip, src, same, stage, me, smoke, stamp, args.smoke_timeout,
                                  green=green)
    finally:
        shutil.rmtree(stage, ignore_errors=True)


def _stage_and_install(primary, branch, tip, src, same, stage, me, smoke, stamp, smoke_timeout, green=False):
    t12 = tip[:12]

    def refused(why):
        return f"self-update: {why}: the installed copy is kept", "refused"

    cand = stage / COPY
    cand.write_bytes(src)
    os.chmod(cand, 0o755)
    if same:
        table = list(BUNDLE)
    else:
        try:
            compile(src, SELF_REL, "exec")
        except (SyntaxError, ValueError) as e:
            return refused(f"origin's {SELF_REL} at {t12} does not compile ({_flat(e)})")
        rc, out, err, timed_out = _run([sys.executable, "-B", str(cand), "bundle"], BUNDLE_TIMEOUT)
        try:
            if timed_out:
                raise ValueError(f"ran past {BUNDLE_TIMEOUT} s and was stopped")
            if rc != 0:
                raise ValueError(f"exit {rc}: {_last_line(err, 80) or 'no stderr'}")
            table = _parse_table(out)
        except ValueError as e:
            return refused(f"the candidate's bundle table is unreadable ({_flat(e)[:120]})")
    for mode, rel, irel in table:
        if irel == COPY:
            os.chmod(cand, int(mode, 8))
            continue
        rc, data, _ = git(primary, "cat-file", "blob", f"{tip}:{rel}", raw=True)
        if rc != 0:
            return refused(f"origin's tip {t12} lacks {rel}")
        dst = stage / irel
        os.makedirs(dst.parent, exist_ok=True)
        dst.write_bytes(data)
        os.chmod(dst, int(mode, 8))
    (stage / MARKER).write_text(f"the self-update's stage for origin's {t12}\n")
    for _, rel, irel in table:
        f = stage / irel
        if irel.endswith(".py"):
            try:
                compile(f.read_bytes(), rel, "exec")
            except (SyntaxError, ValueError) as e:
                return refused(f"origin's {rel} at {t12} does not compile ({_flat(e)})")
        elif irel.endswith(".sh"):
            rc, _, err, timed_out = _run(["bash", "-n", str(f)], GIT_TIMEOUT)
            if rc != 0 or timed_out:
                return refused(f"origin's {rel} at {t12} fails bash -n ({_last_line(err, 80) or f'exit {rc}'})")
    if smoke:
        why = _smoke(stage, primary, stamp, smoke_timeout)
        if why:
            if green:
                return refused(f"the Green tip's bundle at {t12} failed its smoke run ({why})")
            return refused(f"origin's bundle at {t12} failed its smoke run ({why})")
    return _install(stage, table, me, branch, t12, green=green)


def live_entry(d, is_primary, prev, stamp):
    """The live file's entry for one checkout that passed checkout_problem: {origin, head, branch, since, primary}; None
    when its origin or HEAD cannot be read. `since` is kept while the head stays."""
    rc1, origin, _ = git(d, "remote", "get-url", "origin")
    rc2, head, _ = git(d, "rev-parse", "-q", "--verify", "HEAD")
    if rc1 != 0 or rc2 != 0 or not origin or not HEX40.match(head):
        return None
    rc3, branch, _ = git(d, "symbolic-ref", "-q", "--short", "HEAD")
    since = prev.get("since") if isinstance(prev, dict) and prev.get("head") == head and \
        isinstance(prev.get("since"), str) else stamp
    return {"origin": origin, "head": head, "branch": branch if rc3 == 0 else "", "since": since,
            "primary": bool(is_primary)}


def prove_step(primary, live_path, timeout):
    """(line, verdict) for the prove step: verdict True clears the `prove` spell, False opens it, None (a skip) leaves
    it."""
    script = Path(primary) / PROVE_REL
    if not script.is_file():
        return f"skipped (no {PROVE_REL} in {primary})", None
    rc, out, err, timed_out = _run([sys.executable, str(script), "prove", "--all", "--live-file", str(live_path)],
                                   timeout)
    if timed_out:
        return f"timed out after {timeout} s", False
    if rc != 0:
        why = _last_line(err) or _last_line(out)
        return f"failed (exit {rc}{': ' + why if why else ''})", False
    return _last_line(out) or "ran (no output)", True


def job_check(args, stuck, stamp, primary):
    """The job's shape against this copy's (the module docstring's job check)."""
    if args.job_shape >= JOB_SHAPE:
        if "job" in stuck and not args.dry_run:
            stuck.pop("job")
            _line(primary, "job: current")
        return
    text = (f"the launchd job predates this copy (job shape {args.job_shape}, wants {JOB_SHAPE}): re-run "
            "primary-refresh.py install and the launchctl line it prints")
    if args.dry_run:
        _line(primary, f"job: {text}")
        return
    opening = "job" not in stuck
    _spell(stuck, "job", "stale-job", text, stamp)
    if opening:
        _line(primary, f"job: {text}")


def _carrier(args, primary, stuck, stamp):
    """The landing carrier's pass (the module docstring's paragraph): its lines, and whether the `carrier` spell
    changed. With no carrier beside the copy or in the primary it does nothing."""
    carrier = _helper(CARRIER_REL, primary)
    if carrier is None:
        return False
    rc, out, err, timed_out = _run([sys.executable, "-B", str(carrier), "run", "--now", stamp], args.carrier_timeout,
                                   grace=SMOKE_GRACE)
    if timed_out:
        text = f"ran past {args.carrier_timeout} s and was stopped"
    elif rc == 0:
        for ln in out.splitlines():
            if ln.strip():
                _line(primary, f"landing carrier: {ln.strip()}")
        return stuck.pop("carrier", None) is not None
    elif rc == 3:  # not due: the spell stands as it was, its since included
        return False
    else:
        text = f"broken: exit {rc}: {_last_line(err) or _last_line(out) or 'no output'}"
    _line(primary, f"landing carrier: {text}")
    before = json.dumps(stuck.get("carrier"), sort_keys=True)
    _spell(stuck, "carrier", "broken", text, stamp)
    return json.dumps(stuck.get("carrier"), sort_keys=True) != before


def _wait(waits, d, gr, kind, outcome, branch, stamp):
    """The waits file's entry for one checkout (the module docstring's stuck): opened or kept after a pass that left it
    at a Green tip behind origin (since reset when the Green tip moves), dropped once the repo reads origin's tip (no
    Green tip, or the Green tip at origin's tip) or the checkout stands past it, left as it is on a hold, a failed
    fetch or any other stuck outcome."""
    key = str(d)
    if not gr.get("fetched") or gr.get("kind") == "hold":
        return
    if gr.get("kind") == "origin":
        waits.pop(key, None)
        return
    if kind is not None:
        return
    behind, target = gr.get("behind"), gr.get("target")
    head = git(d, "rev-parse", "-q", "--verify", "HEAD^{commit}")[1]
    if head != target or not isinstance(behind, int) or behind < 1:
        waits.pop(key, None)
        return
    prev = waits.get(key)
    since = prev["since"] if isinstance(prev, dict) and prev.get("green") == target and \
        isinstance(prev.get("since"), str) else stamp
    w = {"since": since, "green": target, "origin": gr.get("origin"), "behind": behind, "branch": branch,
         "outcome": outcome}
    if isinstance(prev, dict) and prev.get("green") == target and prev.get("origin") == gr.get("origin"):
        w.update({f: prev[f] for f in ("cause", "causeKind") if f in prev})   # the master run's, while both stand
    waits[key] = w


def _master_step(primary, branch, gp, waits, now):
    """The master run (the module docstring's, p74-1): green-tip.py's master_run on the primary, whenever its own
    reading is a Green tip behind origin's tip; one line when it asked; the primary's wait takes its cause."""
    if gp.get("kind") != "green" or not gp.get("origin"):
        return
    gt, _ = _load_green(primary)
    fn = getattr(gt, "master_run", None)
    if fn is None:   # no resolver, or one older than p74-1
        return
    try:
        m = fn(primary, branch, gp["origin"], act=True, budget=MASTER_BUDGET, now=now, run=_run)
    except Exception as e:  # noqa: BLE001 — the master run changes no outcome, spell or write
        print(f"WARN: primary-refresh: master run: {type(e).__name__}: {_flat(e)[:160]}", file=sys.stderr)
        return
    rr, run = m.get("rerun") or {}, m.get("run") or {}
    said = f"run {run.get('number')} (id {run.get('id')}"
    if rr.get("result") == "made":
        n, a, most = len(m.get("jobs") or []), rr.get("attempt"), getattr(gt, "RERUN_MAX", 2)
        _line(primary, f"master run: re-ran {said}; {n} job{'' if n == 1 else 's'} cancelled; "
                       + (f"{a} of {most})" if a <= most else f"ask {a}, one an hour)"))
    elif rr.get("result") == "refused":
        _line(primary, f"master run: GitHub refused the re-run of {said}): {rr.get('why')}")
    elif rr.get("result") == "failed":
        _line(primary, f"master run: the re-run of {said}) failed ({rr.get('why')}): asked again after 1 h")
    w = waits.get(str(primary))
    if not isinstance(w, dict) or m.get("state") == "unread":
        return
    if m.get("state") == "none":
        w.pop("cause", None)
        w.pop("causeKind", None)
    elif m.get("cause"):
        w.update(cause=m["cause"], causeKind=m.get("causeKind"))


def _wait_rows(waits):
    """The waits file's entries as the `stuck` verb's rows, sorted by key."""
    rows = []
    for k in sorted(waits):
        e = waits[k]
        if not isinstance(e, dict):
            continue
        rows.append({"key": k, "name": _stuck_name(k)[0], "since": e.get("since"), "green": e.get("green"),
                     "origin": e.get("origin"), "behind": e.get("behind"), "branch": e.get("branch"),
                     "outcome": e.get("outcome"), "cause": e.get("cause"), "causeKind": e.get("causeKind")})
    return rows


def _wait_text(w):
    """`<name>: waits on the Green tip <g12>, <n> behind origin/<d> (since <since16>)[: <cause>]`."""
    cause = f": {w['cause']}" if w.get("cause") else ""
    return (f"{w['name']}: waits on the Green tip {str(w.get('green') or '')[:12]}, {w.get('behind')} behind "
            f"origin/{w.get('branch')} (since {str(w.get('since') or '')[:16]}){cause}")


def _wait_due(w, now):
    """A wait on the stuck line: GREEN_WAIT_SHOW (2 h) from its since, never a since in the future."""
    since = _parse_iso(w.get("since"))
    return since is not None and since <= now and now - since >= GREEN_WAIT_SHOW


# ---- the verbs ------------------------------------------------------------------------------------------------------

def cmd_run(args):
    global _STAMP
    now = _parse_now(args.now)
    if now is None:
        print(f"ERROR: primary-refresh run: usage: --now {args.now!r} is not an ISO timestamp", file=sys.stderr)
        return 2
    for s in SIGNALS:
        signal.signal(s, _on_signal)
    _STAMP = stamp = now.isoformat(timespec="seconds")
    primary = _real(args.primary or PLUGIN_ROOT)
    state_path = _state_file(args.state)
    if args.dry_run:  # it writes nothing, so it takes no lock: the smoke's child runs under its parent's
        return _pass(args, now, stamp, primary, state_path)
    lock = _lock_file(state_path)
    state, fd = _run_lock(lock, args.lock_wait)
    if state == "busy":
        _line(primary, _busy(lock, args.lock_wait))
        return 0
    try:
        return _pass(args, now, stamp, primary, state_path)
    finally:
        if fd is not None:
            os.close(fd)


def _pass(args, now, stamp, primary, state_path):
    """One pass from the log rotation on (the module docstring's run, steps 1 to 7), under the run lock cmd_run holds
    (none under --dry-run, and none when it failed open)."""
    if args.log and not args.dry_run:
        _rotate(args.log)
    targets = [(primary, True)]
    for a in args.also:
        if _real(a) not in [d for d, _ in targets]:
            targets.append((_real(a), False))
    stuck, dirty = _read_state(state_path, stamp)
    before = json.dumps(stuck, sort_keys=True)
    tip, branch, gp = None, None, {}
    live_path = Path(state_path).parent / LIVE_NAME
    live, live_dirty = BJ.read_state(live_path, "primary-refresh", "live", STATE_VERSION)
    live_before = json.dumps(live, sort_keys=True)
    waits_path = Path(state_path).parent / GREEN_NAME
    waits, waits_dirty = BJ.read_state(waits_path, "primary-refresh", "green", STATE_VERSION)
    waits_before = json.dumps(waits, sort_keys=True)
    for d, is_primary in targets:
        entry, extra, gr = stuck.get(str(d)), {}, {}
        outcome, kind, t, b = refresh(d, primary, is_primary, args.dry_run, args.ff_timeout, now, entry, extra, gr)
        _line(d, outcome)
        if kind != "not-primary":
            le = live_entry(d, is_primary, live.get(str(d)), stamp)
            if le is not None:
                live[str(d)] = le
            _wait(waits, d, gr, kind, outcome, b, stamp)
        if is_primary:
            tip, branch, gp = t, b, gr
        if "record" in extra:
            stuck[REPAIRED + str(d)] = extra.pop("record")
        if kind == "diverged" and is_primary and entry is not None:  # d4: a repair blocked a day is recorded stuck
            since = _parse_iso(entry.get("since"))
            if since is not None and now - since >= STUCK_AFTER:
                kind = "stuck"
        if kind is None:
            stuck.pop(str(d), None)
        elif kind != "dry":
            _spell(stuck, str(d), kind, outcome, stamp, **extra)
    if not args.dry_run:
        _master_step(primary, branch, gp, waits, now)
    if not args.dry_run and (live_dirty or json.dumps(live, sort_keys=True) != live_before):
        try:
            BJ.write_state(live_path, "live", live, STATE_VERSION)
        except OSError as e:
            print(f"WARN: primary-refresh: cannot write the live file {live_path}: {e}", file=sys.stderr)
    if not args.dry_run and (waits_dirty or json.dumps(waits, sort_keys=True) != waits_before):
        try:
            BJ.write_state(waits_path, "green", waits, STATE_VERSION)
        except OSError as e:
            print(f"WARN: primary-refresh: cannot write the waits file {waits_path}: {e}", file=sys.stderr)
    if (INSTALLED or args.prove) and not args.dry_run:
        line, verdict = prove_step(primary, live_path, args.prove_timeout)
        _line("prove", line)
        if verdict is True:
            stuck.pop("prove", None)
        elif verdict is False:
            _spell(stuck, "prove", "prove-failed", line, stamp)
    if INSTALLED and (tip is not None or (args.dry_run and gp.get("fetched") and gp.get("origin"))):
        try:
            line, kind = self_update(primary, branch, tip, args, stuck, now, stamp, origin=gp.get("origin"),
                                     green=gp.get("kind") == "green", why=gp.get("why"))
        except Exception as e:  # noqa: BLE001 — the self-update never skips the job check or the state
            line, kind = f"self-update: failed ({type(e).__name__}: {_flat(e)[:160]})", "failed"
        if line:
            _line(primary, line)
        if kind is None:
            stuck.pop("self-update", None)
        elif kind != "keep" and not args.dry_run and tip is not None:
            _spell(stuck, "self-update", kind, line[len("self-update: "):], stamp, tip=tip, tipAt=stamp)
    if INSTALLED:
        job_check(args, stuck, stamp, primary)
    if not args.dry_run and (dirty or json.dumps(stuck, sort_keys=True) != before):
        try:
            BJ.write_state(state_path, "stuck", stuck, STATE_VERSION)
        except OSError as e:
            print(f"WARN: primary-refresh: cannot write state {state_path}: {e}", file=sys.stderr)
    if INSTALLED and not args.dry_run and _carrier(args, primary, stuck, stamp):
        try:
            BJ.write_state(state_path, "stuck", stuck, STATE_VERSION)
        except OSError as e:
            print(f"WARN: primary-refresh: cannot write state {state_path}: {e}", file=sys.stderr)
    return 0


def cmd_stuck(args):
    """The read-only `stuck` verb (the module docstring's stuck): the due spells as one JSON line."""
    now = _parse_now(args.now)
    if now is None:
        print(f"ERROR: primary-refresh stuck: usage: --now {args.now!r} is not an ISO timestamp", file=sys.stderr)
        return 2
    path = _state_file(args.state)
    stuck, _ = _read_state(path, now.isoformat(timespec="seconds"))
    due = sorted(((_parse_iso(e["since"]), k, e) for k, e in stuck.items() if _due(e, now)), key=lambda x: (x[0], x[1]))
    spells = [{"key": k, "name": _stuck_name(k)[0], "kind": e.get("kind") if isinstance(e.get("kind"), str) else None,
               "since": e.get("since"), "outcome": _stuck_outcome(e)} for _, k, e in due]
    waits, _ = BJ.read_state(Path(path).parent / GREEN_NAME, "primary-refresh", "green", STATE_VERSION)
    rows = _wait_rows(waits)
    texts = [_stuck_text(k, e) for _, k, e in due] + [_wait_text(w) for w in rows if _wait_due(w, now)]
    line = ("Primary refresh: " + " · ".join(texts)) if texts else None
    print(json.dumps({"state": str(path), "stuck": spells, "waits": rows, "line": line}, ensure_ascii=False))
    return 0


def _prune(primary, also):
    """install's prune of the job's state file: drop every spell this job's passes never write (the module docstring's
    prune at install). Writes only when it dropped one; a missing or corrupt file is left for the job's next pass."""
    path = _state_file(None)
    checkouts = {str(primary)} | {str(_real(a)) for a in also}
    for p, key, watched, noun in ((path, "stuck",
                                   {"self-update", "job", "prove", "carrier", REPAIRED + str(primary)} | checkouts,
                                   "spell"),
                                  (path.parent / LIVE_NAME, "live", checkouts, "live entry"),
                                  (path.parent / GREEN_NAME, "green", checkouts, "waits entry")):
        entries, corrupt = BJ.read_state(p, "primary-refresh", key, STATE_VERSION)
        dropped = [] if corrupt else [k for k in entries if k not in watched]
        if not dropped:
            continue
        for k in dropped:
            print(f"primary-refresh install: dropped {noun}: {k} (not watched by this job)")
        try:
            BJ.write_state(p, key, {k: v for k, v in entries.items() if k in watched}, STATE_VERSION)
        except OSError as e:
            print(f"WARN: primary-refresh install: cannot write state {p}: {e}", file=sys.stderr)


def cmd_bundle(_args):
    for row in BUNDLE:
        print(" ".join(row))
    return 0


def cmd_install(args):
    if sys.version_info < (3, 11):
        have = ".".join(str(x) for x in tuple(sys.version_info)[:3])
        print(f"ERROR: primary-refresh install: python {have} is older than 3.11 (the bundled rollout-settings.py "
              "needs tomllib): run install with python 3.11 or newer", file=sys.stderr)
        return 2
    primary = _real(args.primary or PLUGIN_ROOT)
    why = checkout_problem(primary)
    if why:
        print(f"ERROR: primary-refresh install: {primary} is {why}: pass --primary <the primary checkout>",
              file=sys.stderr)
        return 2
    bin_dir = _real(args.bin_dir)
    files = [(mode, (HERE / irel) if INSTALLED else (PLUGIN_ROOT / rel), bin_dir / irel) for mode, rel, irel in BUNDLE]
    missing = [str(src) for _, src, _ in files if not src.is_file()]
    if missing:
        print(f"ERROR: primary-refresh install: missing {', '.join(missing)}: run install from a checkout that holds "
              "the whole bundle", file=sys.stderr)
        return 2
    for mode, src, dst in files:
        BJ.atomic_write(dst, src.read_bytes(), mode=int(mode, 8))
    BJ.atomic_write(bin_dir / MARKER, f"installed by primary-refresh.py install for {primary}\n")
    python = BJ.job_python()
    log = os.path.expanduser(args.log)
    argv = [python, str(bin_dir / COPY), "run", "--primary", str(primary)]
    for a in args.also:
        argv += ["--also", str(_real(a))]
    argv += ["--log", log, "--job-shape", str(JOB_SHAPE)]
    path = BJ.job_path(os.path.dirname(shutil.which("git") or ""), os.path.dirname(python))
    plist = Path(os.path.expanduser(args.plist or f"~/Library/LaunchAgents/{args.label}.plist"))
    BJ.atomic_write(plist, BJ.launchd_plist(args.label, argv, path, args.interval, log))
    uid = os.getuid()
    print(f"primary-refresh install: wrote the bundle to {bin_dir} and the job to {plist}")
    print(f"the job runs {python}")
    _prune(primary, args.also)
    print(f"next: launchctl bootout gui/{uid}/{args.label} 2>/dev/null; while launchctl print gui/{uid}/{args.label}"
          f" >/dev/null 2>&1; do sleep 1; done; launchctl bootstrap gui/{uid} {shlex.quote(str(plist))}")
    return 0


def _load_bj(verb, primary):
    """background_job.py: the copy's own bundle's (BUNDLE_ROOT/BJ_REL), else the primary's when the copy's has no file.
    A file that is there but raises is the error, never the primary's, so a smoke refuses a candidate whose own module
    is broken. None, with one ERROR line on stderr, when it cannot be loaded."""
    for base in (BUNDLE_ROOT, Path(primary)):
        f = base / BJ_REL
        if not f.is_file():
            continue
        try:
            spec = importlib.util.spec_from_file_location("thread_background_job", str(f))
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            return mod
        except Exception as e:  # noqa: BLE001 — a broken module is this one ERROR line, never a traceback
            why = f"{f} raised {type(e).__name__}: {_flat(e)[:160]}"
            break
    else:
        why = f"no file beside the copy or in {primary}"
    print(f"ERROR: primary-refresh {verb}: cannot load {BJ_REL} ({why}): run primary-refresh.py install from a "
          "checkout that holds the whole bundle", file=sys.stderr)
    return None


def _positive(value):
    n = int(value)
    if n < 1:
        raise argparse.ArgumentTypeError(f"must be a positive integer, got {value}")
    return n


def _non_negative(value):
    n = int(value)
    if n < 0:
        raise argparse.ArgumentTypeError(f"must be a non-negative integer, got {value}")
    return n


def main(argv=None):
    global BJ
    argv = sys.argv[1:] if argv is None else list(argv)
    _ARGV[:] = argv
    p = argparse.ArgumentParser(prog="primary-refresh.py", allow_abbrev=False, description="The Primary refresh (ADR "
                                "0066): keep the live-loaded checkouts current with origin.")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", allow_abbrev=False, help="one pass over the primary and each --also checkout")
    r.add_argument("--primary", default=None, help="the primary checkout (default: this script's plugin root)")
    r.add_argument("--also", action="append", default=[], help="another live-loaded checkout (no rollout hold)")
    r.add_argument("--state", default=None, help="the state file (default ${XDG_STATE_HOME:-~/.local/state}/thread/"
                                                 "primary-refresh.json)")
    r.add_argument("--log", default=None, help="the job's log, rotated at 1 MiB before the pass")
    r.add_argument("--now", default=None, help="the time to read against, ISO (default: now)")
    r.add_argument("--dry-run", action="store_true", help="move nothing, install nothing, write no state")
    r.add_argument("--job-shape", type=int, default=0, help="the shape install wrote into the job (absent: 0)")
    r.add_argument("--ff-timeout", type=_positive, default=FF_TIMEOUT, help="the fast-forward's bound, seconds")
    r.add_argument("--smoke-timeout", type=_positive, default=SMOKE_TIMEOUT, help="the smoke run's bound, seconds")
    r.add_argument("--prove", action="store_true", help="run the prove step on a checkout copy too (tests; the installed "
                                                        "copy always runs it)")
    r.add_argument("--prove-timeout", type=_positive, default=PROVE_TIMEOUT, help="the prove step's bound, seconds")
    r.add_argument("--carrier-timeout", type=_positive, default=CARRIER_TIMEOUT,
                   help="the landing carrier's bound, seconds (tests; the job never passes it)")
    r.add_argument("--lock-wait", type=_non_negative, default=RUN_LOCK_WAIT,
                   help="how long a pass waits for another pass's run lock, seconds (tests; the job never passes it; "
                        "ignored under --dry-run)")
    r.set_defaults(func=cmd_run)
    i = sub.add_parser("install", allow_abbrev=False, help="install the bundle and the launchd job")
    i.add_argument("--primary", default=None)
    i.add_argument("--also", action="append", default=[])
    i.add_argument("--bin-dir", default=DEFAULT_BIN)
    i.add_argument("--plist", default=None)
    i.add_argument("--interval", type=int, default=DEFAULT_INTERVAL)
    i.add_argument("--label", default=DEFAULT_LABEL)
    i.add_argument("--log", default=DEFAULT_LOG)
    i.set_defaults(func=cmd_install)
    st = sub.add_parser("stuck", allow_abbrev=False, help="the spells due now, for /thread:status's Primary refresh "
                        "line (a read that writes nothing)")
    st.add_argument("--state", default=None, help="the state file (default ${XDG_STATE_HOME:-~/.local/state}/thread/"
                                                  "primary-refresh.json)")
    st.add_argument("--now", default=None, help="the time to read against, ISO (default: now)")
    st.set_defaults(func=cmd_stuck)
    b = sub.add_parser("bundle", allow_abbrev=False, help="print the bundle table: <mode> <repo-rel> <install-rel>")
    b.set_defaults(func=cmd_bundle)
    args = p.parse_args(argv)
    if args.cmd in ("run", "install", "stuck"):  # never `bundle`, which a candidate runs before any helper is staged
        BJ = _load_bj(args.cmd, _real(getattr(args, "primary", None) or PLUGIN_ROOT))
        if BJ is None:
            return 2 if args.cmd == "install" else 1
    try:
        return args.func(args)
    except _Signalled as e:
        for s in SIGNALS:
            signal.signal(s, signal.SIG_DFL)
        print(f"{_STAMP} primary-refresh: stopped by signal {e.signum}: the state is left as it was", file=sys.stderr,
              flush=True)
        return 128 + e.signum


if __name__ == "__main__":
    sys.exit(main())
