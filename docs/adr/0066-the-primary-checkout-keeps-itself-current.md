# 0066 — The primary checkout keeps itself current

Date: 2026-11-02
Status: accepted. Lachy asked for it on 2026-11-02: "some sort of automation where it detects that no rollouts are running and then automatically updates it (rather than me having to remember when those rollouts are running or not)". The plan was approved the same day. The technical calls below were decided for him. Amends ADR 0031 and ADR 0043. It is the first task of the every-rollout-at-once build (the 2026-11-02 spike). *(Amended 2026-11-05, p37-7; 2026-11-06, p39-4; 2026-11-20, p39-16: see the Amendment sections below.)*
*(Amended by ADR 0075, 2026-11-07: no notice is sent. Decision 2's 24-hour Notice and every notice of the 2026-11-05
amendment (item 4's timeout notice, item 5, item 6's refused-tip notice and `ntfy-push.py` bundle row, and item 9's
job-spell notice) are superseded; a stuck checkout stays in the state file, and `/thread:status` reads it there
once P41-5 adds its Primary refresh line.)*
*(Amended by ADR 0078 d4, 2026-11-10, p45-3: the Primary repairs a divergence instead of only reading it: decision 2's
"Diverged: never integrated" now holds for an `--also` checkout, and primary-refresh.py's docstring is the repair's one
copy.)*
*(Amended by ADR 0078 d2, 2026-11-11, p45-4: the job also runs the landing carrier, `land-carrier.py`, last in each
installed pass and paced by its own 15-minute limit, shipped as three new bundle rows (land-carrier.py,
landing-register.py and merge-task.sh), with no plist change. Its failures are the `carrier` spell on the Primary
refresh line, and primary-refresh.py's docstring holds the wiring.)*
*(Amended by ADR 0084 d1, 2026-11-16, p54-6: "current with origin" now means its Green tip in a repo that publishes one:
the fast-forward, the repair's reset and the self-update all take `green-tip.py`'s target and never pass it (the bundle
follows the Green tip, backwards included), a missing ref moves nothing and an untested one steps back to the newest
verified commit before it, or with none moves nothing (`no move:`, never origin's tip), a checkout pulled past it reads
`past`, and a checkout waiting on it is kept in a separate waits file, shown after 2 h. The tenth bundle row is
green-tip.py; the self-update contract's tokens are unchanged.)*

## Context

Every session loads this plugin live from its Primary checkout (`~/repos/tools/thread-skill`, a directory-source install). On 2026-11-02 every recent skill load, and every one of thousands of script runs, came from that checkout; none came from the version cache. ADR 0043 lets the checkout move under a rollout that runs on an Engine snapshot, and ADR 0031's hold (`primary-hold.sh`) now covers only a rollout that runs without one.

Little moves it, and only when the hold is clear. land.sh S4 (every close's landing) and merge-task's in-place refresh (`self-rollout-check.sh --refresh-in-place`, after this repo's own merges and at its completion ceremony) both fast-forward it, but both skip it while ADR 0031's hold stands. The daily sweep is push-only for this repo (`daily-sweep.sh`, its own-repos section). The hold never cleared, so the checkout sat at 2026-10-26, 97 commits behind origin. That was older than `engine-snapshot.py`, so every rollout scheduled since ran unstamped, the hold never released, and nothing would ever break the circle. That day's `/thread:orient-all` pass ran four-day-old rules: the every-rollout-at-once spike found that every vault chain claimed the whole vault because of it.

`/fresh-review`, which every Leg's review and every close's landing run, lives in `~/.agents`. Every profile's `skills/` links to it, so it too is read live from a checkout.

## Decision

1. **The Primary refresh.** A launchd job, `com.thread.primary-refresh`, runs `primary-refresh.py run` every 5 minutes. Each pass fast-forwards the Primary checkout to origin's default branch whenever ADR 0031's hold is clear. The hold is read through the primary's own `primary-hold.sh`, because that is the rule the rollouts reading the primary run by. A missing hold script, an error or a timeout holds. So the circle breaks at the first pass with no unsnapshotted rollout running. A primary that old counts every rollout it scheduled, and a stuck one (on 2026-11-02, `mac-data-mcp-rollout-2026-10-29`) holds until it is resolved or dropped; a hold standing a day reaches Lachy with its holders named (decision 2). Once the primary is current, new rollouts carry Engine snapshots and no longer hold it.

2. **Fast-forward only, never in the way.**
   - **What stops a move:** the pass always fetches and reads current, ahead or diverged first; a checkout behind origin is then left as it is while it has an `index.lock`, a rebase or merge in progress, or a branch other than the default.
   - **The move:** `git merge --ff-only --no-autostash`, so git itself refuses to overwrite an uncommitted edit.
   - **Ahead of origin:** left to its landing route. A close's landing PR merges with `--merge`, so its commits become ancestors of origin and a later pass moves.
   - **Diverged:** never integrated (ADR 0042's rule).
   - **Notice:** Lachy is notified once, through `ntfy-push.py`, when a checkout stays stuck for 24 hours. A stuck spell runs from the first pass that cannot bring it current (it is no main checkout, it is busy, it is held, its fetch fails, git refuses the fast-forward, or it has diverged) to the next pass that reads current, moved or ahead. A hold is a meant wait while a rollout runs (ADR 0031), but one standing a day is reported with its holders: on 2026-11-02, `mac-data-mcp-rollout-2026-10-29` still read as running with every task merged. New commits on origin and a failed fetch never restart the clock.

3. **The other live-loaded checkouts.** Each `--also` checkout gets the same pass with no hold, because sessions already commit there in place, so a fast-forward is no different from a peer's commit. The job is installed with `--also ~/.agents`. Every pass fetches first, so busy and held count only for a checkout that is actually behind origin.

4. **It runs an installed copy and updates it.** `install` copies the script to `~/.local/state/thread/bin/` and points the job there with `--primary`. The job exists before the primary holds the script, and its path never moves. On a pass that has just fetched and found the primary at origin's tip, however it got there (this job, merge-task's refresh, a pull), the copy is replaced by origin's committed script at that tip, once it compiles. The working tree is never read, so a half-written edit never reaches the job. The copy tracks origin's tip: one installed from a branch ahead of origin is replaced by origin's own at the next such pass. Only the copy `install` placed, marked by `primary-refresh.installed` beside it, is ever rewritten: never a checkout's file or the version cache.

5. **`/fresh-review` stays a shared skill.** Lachy, 2026-11-02, "Stay shared, kept current": it stays in `~/.agents`, which Thread Skill depends on, kept current by decision 3.

## Considered options

- **Move `/fresh-review` into the plugin.** It would be versioned with the plugin, so a rollout always reviews with the matching version. Rejected by Lachy: every session's review and Codex use it outside rollouts, so it would be renamed, lost to Codex, and need the global review rules and hooks re-pointed.
- **A Chorus-triggered refresh when the Stage goes quiet.** Chorus has no quiet hook (its `messages.py` quiet serves the Lunch restart), and a terminal-run rollout would not be covered.
- **The daily sweep.** It is push-only for own repos by design, and once a day would leave the primary behind for most of it.
- **Running the job from the primary's own file.** The job could not exist until the primary already held it, and that is exactly the stale case this ADR fixes.
- **Merging a diverged checkout.** That integrates under a live session's feet, against ADR 0042's rule for in-place twins.

## Consequences

- The primary is current within about 5 minutes of the last unsnapshotted rollout stopping. While one runs and the primary is behind origin, the job logs `held: [[…]] running on it` each pass and moves nothing (at origin's tip it logs `current`); a hold standing a day reaches Lachy once, naming its holders. The fast-forward has no timeout, since a merge killed mid-checkout would leave the live-loaded tree half updated.
- `~/Library/Logs/thread-primary-refresh.log` gains a line per checkout per pass. The state file `~/.local/state/thread/primary-refresh.json` holds only the stuck entries.
- **Installing it is a one-time step** (README § The convergence engine, beside the Watchdog). Run `primary-refresh.py install --primary ~/repos/tools/thread-skill --also ~/.agents` from any checkout that holds the script, then run the `launchctl bootstrap` line it prints.
- **Limits.**
  - A checkout whose local commits never reach origin (unpushed in-place work) stays ahead and is never pushed by this job; pushing is its landing route's.
  - A pass that fast-forwards the primary in the seconds before a new unsnapshotted rollout's first command is the same race a manual pull always had. Once snapshots are cut it cannot recur.

## Amendment (2026-11-05, p37-7)

The `/fresh-review` chain on `feat/primary-refresh` left findings open after five rounds; p37-7 closed them. What changed:

1. **One primitive for a live checkout.** `skills/_shared/scripts/live-checkout.sh` is the one copy of "fast-forward a live checkout": what a half-applied operation is (now with BISECT_LOG and a multi-pick's `sequencer/`), land.sh's ssh rule (read from the target repo's own config), origin's default branch (local refs first, then origin under the ssh rule), the one-branch fetch, the overlap check and the guarded fast-forward. land.sh (S1, S4, O1, O4) and `self-rollout-check.sh` (`--ensure`, `--refresh`, `--refresh-in-place`) source it behind a guard that fails closed. primary-refresh.py runs its four modes, whose exit codes and lines are a parsed contract: anything else reads `broken:`, never current or moved.
2. **The fetch takes one branch**, `+refs/heads/<d>:refs/remotes/origin/<d>` with no tags, so an unrelated ref conflict (a stale `origin/feat` against origin's `feat/x`) never fails it.
3. **The hold is read before the overlap.** Only a checkout that could move asks the hold, so `refused:` always means the hold is clear and git still would not move. The overlap is checked before any merge runs, so a refusal never rewrites ORIG_HEAD.
4. **The fast-forward is bounded** (600 s), and a timeout is urgent: `timed out: … the working tree may be partly updated`, notified on the pass it happens. This reverses Consequences' "The fast-forward has no timeout" and decision 4's reason for it: a hang (an LFS smudge, a post-merge hook, a keychain prompt) wedged the job for good, since launchd never starts a second run, and the half-updated tree it feared is now reported at once instead.
5. **The notices.** A spell's first notice goes at 24 h from its start, or at once for a timeout. After it, each new kind of stuck gets one re-notice once it has stood an hour (a timeout at once). A kind already notified never sends again within the spell. So a held-then-refused primary is no longer stale in silence, and a flapping one is bounded by its kinds. The message puts the outcome first, so a five-holder hold keeps its last holder. A failed send waits an hour and logs ntfy-push's reason.
6. **The self-update installs a smoke-tested bundle on every fetched pass**, whatever the primary read: the copy, live-checkout.sh, default-branch.sh, ntfy-push.py, rollout-settings.py and ladder.py, each read at the fetched tip. A candidate is staged from its own table (its `bundle` subcommand) and smoke-run with the job's own argv under `--dry-run`, which fetches for real through its staged helper, reads the hold, and runs its compare-only self-update against the stage. It is installed only when the smoke run passes. Files the candidate's table drops are removed, and the copy goes last. A refused tip is smoked once a day, and a refusal standing 24 h is itself a notice.
   - 2026-11-06 (p39-6): a seventh file, `skills/_shared/scripts/background_job.py`, which the Watchdog shares (the state file, the ntfy-push call, the launchd plist and the process-group stop). The old copy's table-driven install brings it with no re-install (JOB_SHAPE stays 1). A copy loads its own, else the primary's when its own has no file; a broken file is an ERROR, never the primary's. The copy calls it in process, so its interface joins the frozen contract, additive only (decision 7).
7. **The self-update contract is frozen.** An installed copy sends every candidate `run`, `--state`, `--log`, `--now`, `--dry-run` and `bundle`, and reads back the `primary-refresh <P>: <outcome>`, `self-update: current` and bundle lines. Changing any of them strands every installed copy until a hand-run install (tests/primary-refresh.test.sh I6 pins them).
   - 2026-11-06 (p39-6): **background_job.py's interface is frozen too, additive only.** The self-update installs it as a helper before the copy, so an install that fails partway leaves the old copy calling the new module in process; "the next fetched pass finishes it" holds only while every old call still binds. A call that no longer binds raises at `BJ.state_path`, at the top of `cmd_run`, before the fetch and the self-update. That happens on every pass and sends no notice, since `notify` is the module's too, so only a hand install gets out of it. Frozen: the file at `skills/_shared/scripts/background_job.py`; every `BJ.<name>` primary-refresh.py calls, its parameters by name and in order (`state_path(arg, name)`, `read_state(path, prog, key, version)`, `write_state(path, key, entries, version)`, `atomic_write(path, data, mode)`, `notify(script, message, server, run, timeout)`, with `run` called as `run(argv, timeout, input)` and read as `(rc, out, err, timed_out)`, `job_python()`, `job_path(*first)`, `launchd_plist(label, argv, path, interval, log)`, `kill_group(p, grace, reap)`); `read_state`'s `(entries, corrupt)` return; and `Notified`'s fields `rc, why, out, err, ran`. Never rename, remove or reorder any of them: a new parameter goes last with a default, a new `Notified` field goes last, `read_state` stays a pair, and a new call in primary-refresh.py joins the list. An entry never leaves the list, even after primary-refresh.py stops making that call, because an installed older copy still makes it: retiring one is a contract change that needs a hand re-install, the same rule as I6's tokens. tests/background-job.test.mjs BJ10 checks that every `BJ.<name>(...)` call shape in primary-refresh.py is in a literal list and that every listed call still binds to the module's signatures; BJ10b proves that a call primary-refresh.py no longer makes stays listed and binding.
8. **A signal to a pass stops its live child's process group**, one session down included: a smoke's candidate stops its own child before it exits. launchd's bootout no longer leaves a git or a hold running.
9. **install** refuses a python older than 3.11 (ntfy-push.py needs tomllib). It runs `python3` from PATH when that is the same interpreter, puts git's and python's directories first on the job's PATH, writes `--log` and `--job-shape` into the job, and prints a bootout line that waits before it bootstraps. A job whose shape is older than the copy's (the self-update never rewrites the plist) opens a `job` spell, which notifies after a day. The log rotates at 1 MiB.
10. **The running rule.** ADR 0031's definition of a running rollout (its Decision: a live, started note at the current protocol, neither done nor dropped, not hard-paused: `unfinished-rollout.py running`) no longer includes an unstamped serial chain that ADR 0060 decision 1 reads as `stuck` with no Queue row `running`. Such a chain has no Leg open and uses no index or HEAD, so it holds nothing on the Primary checkout (ADR 0060's rule, carried to the primary hold). So this ADR's decision 1, "a stuck one … holds until it is resolved or dropped", no longer applies to a serial chain; a stuck parallel rollout still counts as running.

**Re-install once (Lachy's step).** After this amendment lands, run `python3 skills/_shared/scripts/primary-refresh.py install --primary ~/repos/tools/thread-skill --also ~/.agents` from the primary, then the line it prints. The self-update never rewrites the plist. If this is missed, the job spell's notice says so after a day.

## Amendment (2026-11-06, p39-4)

p37-7 left two live fast-forwards outside the primitive, and a third ran a raw merge. p39-4 brings them in. What changed:

1. **Three more callers.** land.sh O9 (the own branch's fast-forward to `origin/<B>`) runs `lc_ff`. merge-task.sh's `refresh_local_base` runs `lc_op`, `lc_ssh_rule`, `lc_fetch` and `lc_ff`, keeps its two fetch tries and its check that origin holds the merge commit, and reads every ref as the full `refs/remotes/origin/<base>` (the short `origin/<base>` names a local branch of that name first). It loads the primitive lazily; one it cannot load is a WARN with exit 0, nothing fetched or moved. Each try runs the ssh rule inside its own subshell, so the twin's `self-rollout-check.sh --refresh-in-place` still reads the twin's own `core.sshCommand`. leg.py's `ff_primary` keeps its own merge, because its target is the Leg's local `refs/heads/<br>`, not origin, but it runs the primitive's new `overlap <repo> <ref>` mode first (`overlap <paths>` or `clear`); a mode that cannot run is a WARN, and git's own refusal stays the guard.
2. **`lc_bounded <secs> <argv…>`** bounds merge-task's fetch (`MERGE_TASK_FETCH_TIMEOUT`, 60 s a try; a timeout counts toward exit 6). It is land.sh's `bounded` perl with one addition: TERM, INT and HUP handlers, installed before the fork, kill the child's process group and then exit 128 + N (143, 130, 129). Without them, a signal to the caller's group killed the perl and its alarm but not the call, which sits in its own group, so a hung ssh outlived its bound. A KILL cannot be caught: the call then runs on in its own group, and only a TCP stall with no timeout of its own lingers (BatchMode and no prompt refuse the hangs we know of).
3. **The strict-behind rule.** No `merge --ff-only` runs on a live checkout unless HEAD is strictly behind its target and no overlap was found. git 2.47 writes ORIG_HEAD on an equal no-op, an ahead no-op and a diverged ff-only, as well as on the refusals the overlap exists to pre-empt. So a refusal or a no-op now leaves ORIG_HEAD alone at every site. In leg.py, a `<d>` that moved since its step 4 now re-runs from step 4 before any overlap is read, even when it is still behind the branch, so the re-run can ask for a re-verify against the new `<d>`.
4. **Left out by design.** Task trees (task.workflow.js; lead-integrate.py's anchor merge) and Chain copies (leg.py's Leg begin and `bring_in`) are not live checkouts: no operator works in them.
5. **The residuals.** A refusal the overlap cannot see still rewrites ORIG_HEAD: an `index.lock` (merge-task names it as git's own refusal, never as local changes) and a case-only collision on a case-insensitive filesystem.

## Amendment (2026-11-20, p39-16)

p39-4 gave merge-task's fetch the signal rule, and left two live fetches without it. p39-16 brings them in. What changed:

1. **land.sh runs on lc_bounded.** Its own perl is gone: `bounded` is a wrapper that keeps the deadline (`124` when
   LAND_DEADLINE has passed, nothing run; a budget clipped to what is left) and ends in `lc_bounded`, so every
   network call it makes, and the review-round recorder under LAND_RECORD_TIMEOUT, now has the TERM, INT and HUP rule.
   Before, a signal to land.sh's group killed the perl but not the call in its own group, so a hung ssh outlived it.
   `bounded` is usable only once live-checkout.sh is sourced (S1, O1), and every call comes after that.
2. **lc_bounded dies of the signal it caught.** Its handler kills the call's group, then resets the signal to its
   default and sends it to itself (`exit 128 + N` stays as a fallback), so its caller reads 143, 130 or 129 and a
   signal to the caller's group stops the caller too. Exiting 130 was not enough for an INT: bash stops on a Ctrl-C only
   when its child died of the INT, and goes on past one that exited, so land.sh ran its next network call (a push, a
   `gh pr merge --auto`) and self-rollout-check.sh printed `fetch failed: exit 130`. A signal the caller inherited as
   ignored (nohup's HUP, a `cmd &` job's INT) gets no handler, so it stays ignored, in the call too. LC10's INT row
   pins it (an INT to the caller's group: rc 130, and the caller never runs its next command).
3. **self-rollout-check.sh's fetch is bounded.** `--ensure`, `--refresh` and `--refresh-in-place` ran `lc_fetch` with
   no bound at all. They now run it under `lc_bounded` (`fetch_bounded`, SELF_ROLLOUT_FETCH_TIMEOUT, 60 s, the same
   budget as merge-task's per try). A timeout is a note (`not refreshed: fetch timed out after <t>s`) or the in-place
   line `not moved: fetch timed out after <t>s`, exit 0, never a halt: the next entry point or merge tries again.
4. **Still unbounded, by design.** `--ensure`'s first `git clone` (a first clone can rightly take long). The two this
   item once left for later, `pushed-base.sh`'s fetch and `lc_default`'s ls-remote when a repo has no local
   origin/HEAD, were bounded by p39-22 (`thread-skill-p39-22-bound-the-last-live-fetches`; its amendment below).

## Amendment (2026-12-01, p39-22)

p39-16 left two network calls outside lc_bounded (its item 4). p39-22 brings them in. What changed:

1. **default-branch.sh's ls-remote is bounded.** The script sources live-checkout.sh and runs its one
   `git ls-remote --symref origin HEAD` under `lc_bounded`, cut at `DEFAULT_BRANCH_TIMEOUT` seconds (default 30, land.sh's
   LAND_TIMEOUT default for the same call; a non-integer or 0 reads as 1). A cut is no answer: exit 1 with
   `cannot resolve origin's default branch for <R>: git ls-remote timed out after <t>s`. Exit codes 0, 1 and 2 and
   stdout are unchanged. The load fails closed: a live-checkout.sh that is missing, or whose source stopped partway, is
   exit 1 with `default-branch: cannot load <path>: origin not asked for <R>`, and origin is never asked (never an
   unbounded ask, never a guessed name). So `lc_default`'s fallback is bounded wherever it runs (self-rollout-check.sh's
   `--ensure`, `--refresh` and `--refresh-in-place`, and the `default` run mode primary-refresh.py runs), and so is every
   other caller of the script. land.sh asks origin for its default itself, under its own `bounded`, and merge-task.sh
   does not call `lc_default`.
2. **pushed-base.sh's fetch is bounded.** Each member's fetch runs under `lc_bounded` at `PUSHED_BASE_FETCH_TIMEOUT`
   seconds (default 60, the per-try budget of merge-task's and self-rollout-check.sh's fetch). A cut is the fetch
   failure it already reported, `pushed-base: fetch failed in <c>: timed out after <t>s`, exit 2; any other failure
   keeps git's first line, or `exit <rc>` when git printed nothing.
3. **The caller rule.** A KILL cannot be caught, and one to default-branch.sh's group takes lc_bounded's alarm with the
   script: the ls-remote, in its own group, then runs on with no bound at all (the p39-4 amendment's item 2 says the
   same of any KILL; live-checkout.sh's header holds the one copy of the rule). Before, the ls-remote sat in the
   script's own group, so a caller's KILL ended it. So a caller that KILLs the script's group first sets the budget in
   code, below its own kill. One caller does: engine-snapshot.py's `_fetch_default` hands it 30 s under its 60 s kill,
   whatever DEFAULT_BRANCH_TIMEOUT the caller exported. A TERM-first caller needs nothing: primary-refresh.py's stop
   (`_stop`, at 60 s) and reconcile-rollout.py's completion verify (`li._kill_group`, at 120 s) send a TERM, which
   reaches lc_bounded's handler, and it kills the call's group. lead-integrate.py's `subprocess.run(..., timeout=120)`
   kills only the script, never its group, so the alarm lives and cuts the call at its budget. pushed-base.sh has no
   KILL-first caller: only execution-fit.md's `# thread:pushed-base-check` snippet runs it.
4. **The guard stops the script TERM first.** hooks/primary-commit-guard.py ran the script through engine-snapshot.py's
   `run_group`, a KILL of the group at 5 s, which ended the ls-remote while it sat in that group. It now runs it itself
   (`ask_origin`) and stops it with background_job.py's `kill_group`, loaded from the hook's own tree before the script
   starts: a TERM to the group at 5 s, up to 1 s for the group to empty, then a KILL of whatever is left, inside
   hooks.json's 10 s. The TERM reaches lc_bounded's handler whenever it lands, so how fast the script started does not
   matter. Keeping the KILL and moving it behind a budget (5 s, then the KILL at 8 s) was not enough: a script that
   takes longer than the 3 s between them to arm its alarm leaves one ssh with no bound, and on a loaded Mac two
   fixture git calls can spend 10 s (#505). The hook still hands the script 5 s as its own bound, whatever the caller
   exported: a hook that is itself stopped before its TERM leaves the script running in its own session, and that
   bound still cuts the ls-remote.
5. **The `on_signal` check.** `skills/_shared/scripts/declared-check.py` and `skills/reflect/scripts/close-score.py`
   kill the child's group and then `os._exit(128 + signum)`, the exit p39-16 replaced in lc_bounded: bash stops on a
   Ctrl-C only when its child died of the INT. Neither is run by a shell script or a Python subprocess today, only by an
   agent's own command from a SKILL.md line, so no bash caller runs its next step; closed with no change. A script that
   ever runs either needs the p39-16 fix first: reset the signal to SIG_DFL and `os.kill(os.getpid(), signum)` before
   the `_exit`.
6. **Still unbounded.** `--ensure`'s first `git clone`, by design. For later: merge-task.sh's `remote_head` runs
   `git ls-remote --exit-code origin refs/heads/<b>` with no bound, named here for the lead to file.

## Amendment (2026-12-05, p61-3)

Since p47-19 a `reset-primary` trigger fired with no `--refresh-bin` runs the installed copy with the launchd job's own
argv, so a fired pass is the job's full pass, and it usually lands at the moment the job's own next pass sees the new
Green tip. Nothing stopped two such passes running at once. p61-3 gives `primary-refresh.py run` a run lock
(`thread-skill-p61-3-the-primary-refresh-takes-a-run-lock`). What changed:

1. **The lock kind.** `fcntl.flock(fd, LOCK_EX | LOCK_NB)` on an fd from `os.open(path, O_RDWR | O_CREAT, 0o600)`, held
   until `cmd_run` returns and closed in a `finally`. flock, never lockf: a POSIX record lock drops when any fd on the
   file closes. The kernel frees it when its holder dies (a restart, launchd's 20 s stop, a KILL), so none is ever
   stale, and the lock file is never unlinked (removing a held flock file lets a second opener lock a new inode). The fd
   is close-on-exec and `_run` passes no `pass_fds`, so no child or daemon a pass leaves behind holds it.
2. **Where.** Beside the state file: `_lock_file` replaces a `.json` suffix with `.lock`, else appends `.lock`, so the
   job's lock is `${XDG_STATE_HOME:-~/.local/state}/thread/primary-refresh.lock` and a lock is never the state file
   itself. Every state file has exactly one lock, but not the reverse: `--state s` and `--state s.json` in one directory
   share `s.lock`, which only over-excludes. The installed copy and a checkout's copy under the same state share it. No
   new `BJ.<name>` call, so background_job.py's frozen interface (BJ10) is unchanged.
3. **A second pass waits a bounded time, then exits.** It polls every `RUN_LOCK_POLL` (0.5 s) up to `RUN_LOCK_WAIT`
   (120 s) on the monotonic clock, with the signal handlers already set, so a TERM, INT or HUP stops the wait at once.
   Lock taken: the pass runs whole, keeping the stamp of its start. Still held at the bound: one line, `<stamp>
   primary-refresh <primary>: busy: another pass holds <lock> (waited <N> s)`, exit 0, before the log rotation, any
   state read, any fetch, the stage sweep, the prove step and the carrier: it reads and writes no state, so it opens and
   clears no spell. `--lock-wait N` sets the bound (tests; the job never passes it, the `--carrier-timeout` precedent):
   install writes no such flag, so the plist's argv, I4's pin, JOB_SHAPE and the frozen smoke tokens (I6) are
   unchanged.
   - Why a wait: the one production firer is the Chorus Stage, which reads a script fire's `not recorded: busy: …` as
     refused, retries it on its ladder (the first retry 30 minutes after the episode's start) and counts it among the
     line's open follow-ups. An exit at once would cost a refused row and a `fired:` 30 minutes late on every
     collision, though the other pass did the work.
   - Why 120 s: the installed job's log, 2026-12-01 to 2026-12-05, 958 passes. A pass's length is estimated as the gap
     to the next pass's stamp less the 300 s interval (no gap was under 305 s, so launchd appears to count from the
     pass's exit): median 10 s, p90 34 s, p99 77 s, 6 passes over 120 s, max 326 s. A pass holds the lock about 6% of
     wall time. The share of collisions still busy after a wait of W: 0 s 100%, 30 s 15%, 60 s 7%, 120 s 4%, 180 s 2%,
     300 s 0.2%. At 120 s about 96% of collisions end in the same fire, the waiting pass reading `current` and
     `fired:` recorded. The lengths are an estimate from stamp gaps, not a measurement.
   - The costs: `fire` blocks up to 2 minutes longer (it sets no timeout of its own, and the Stage never signals a
     script fire; Chorus's `SCRIPT_LATE_S` is 3600), and a waiting pass's stamp can be 2 minutes old.
4. **Classification.** The line opens with `busy: `, already a `RESET_PRIMARY_RETRIED` literal: no new literal and no
   code change in reconcile-rollout.py (two comments only). `fire` reads it through `_primary_outcome`, exits 1, and the
   entry stays due; when it is fired again is its caller's rule (the Stage's ladder). tests/contracts/vault-grammar.test.mjs
   classifies `_busy`'s return beside `refresh()`'s and pins it to the line vault-grammar § When names.
5. **A dry run takes no lock.** `--dry-run` never opens the lock file and ignores `--lock-wait`. The smoke's child is a
   `--dry-run` pass, so it runs while its parent holds the lock (tests/primary-refresh.test.sh LK3), and so do an older
   installed copy's smoke of this candidate and a hand dry run.
6. **Fail open.** A lock that cannot be opened or flocked for any reason but "held" (an unwritable state directory, a
   directory at its path, no flock) is one `WARN: primary-refresh: cannot take the run lock <path> (<e>): this pass
   runs unlocked` on stderr, and the pass runs as before. Failing closed would freeze the Primary with no spell to show
   for it, since the state directory is unwritable too.
7. **The pair.** `_run_lock(path, wait)` returns `("held", fd)`, `("busy", None)` or `("unlocked", None)`; its callers
   compare the state by string and close the fd when it is not None, so an fd 0 (stdin closed) never reads as busy or
   unlocked. The fd is closed on every path that does not return it, a signal during the wait included.

**Four overlaps closed.** Chorus ADR 0122 d5's open window ("a cut pass running past it, or the launchd job's own
scheduled pass, can still overlap a Stage-started one"); the `.stage-*` sweep (pass B's sweep deleting pass A's stage
mid-smoke, so A refuses a good tip for SMOKE_RETRY); the state, live and waits files (the second pass to finish
dropping the first's spells); and the log rotation (a second pass given the job's `--log` rotating the file under the
first).

**The residual cost.** A holder that outlasts the wait (6 of the 958 measured passes; about 4% of collisions) gives
`not recorded: busy: …`, which the Stage reads as refused and retries on its ladder (first after 30 minutes), showing a
refused row meanwhile. `RUN_LOCK_WAIT` is one constant: 300 s would cut that to about 0.2% of collisions, at up to 5
minutes more on the Stage's script lane. A hung holder would make every later pass wait 120 s and read busy, writing no
state and so opening no spell: only the job log's busy lines and the Stage's refused row would show it. Every child a
pass starts is bounded, so none is expected.

**Not covered.** Install's `_prune` (it reads and writes the state files outside the lock); a hand `land-carrier.py
run` (its own 15-minute rate limit is its guard); two state files whose passes share one bin dir (two locks, so the
`.stage-*` sweep beside one installed copy is not excluded across them); and the transition: an installed copy has no
lock until its self-update reaches a Green tip holding this change, and until then a checkout's copy (locked) and the
installed copy (unlocked) can still overlap.

**For Chorus** (`chorus-machinery-names-the-installed-primary-refresh-and-its-run-lock`). The lock is
`primary-refresh.lock` beside the state file; a second pass waits up to 120 s, then prints `busy: another pass holds
<lock> (waited <N> s)`, not recorded. Chorus ADR 0122 d5's window row and the `SCRIPT_LATE_S` reseed wait, which exist
only because there was no lock, can be revisited. Open: whether a lock-busy refusal should retry at the Stage's next
pass instead of on the ladder.

## Files

`skills/_shared/scripts/primary-refresh.py`; `skills/_shared/scripts/live-checkout.sh`; `tests/primary-refresh.test.sh`; `tests/live-checkout.test.sh`; the installed bundle in `~/.local/state/thread/bin/` (primary-refresh.py's `bundle` table); CONTEXT.md **Primary checkout**, **Primary refresh** and **Running rollout**; README § The convergence engine. p39-4: `skills/execute/scripts/merge-task.sh` (`refresh_local_base`, its `--self-test-base`), `skills/execute/scripts/leg.py` (`ff_primary`, `overlap_paths`), `skills/_shared/scripts/land.sh` (O9); `tests/merge-task-integrated.test.sh`, `tests/leg-land.test.sh` (L17c, L17s), `tests/land.test.sh` (case 58b). p39-6: `skills/_shared/scripts/background_job.py` (a bundle file); `tests/background-job.test.mjs` (BJ10, its frozen interface). p39-16: `skills/_shared/scripts/land.sh` (`bounded`, `own_rounds`), `skills/_shared/scripts/live-checkout.sh` (`lc_bounded`'s re-raise), `skills/execute/scripts/self-rollout-check.sh` (`fetch_bounded`); `tests/land.test.sh` (case 22c), `tests/self-rollout-check.test.sh`, `tests/live-checkout.test.sh` (LC10's INT row), `tests/lib/proc-group.sh`. p39-22: `skills/execute/scripts/default-branch.sh` (its bounded ls-remote), `skills/_shared/scripts/pushed-base.sh` (its bounded fetch), `hooks/primary-commit-guard.py` (`ask_origin`'s TERM-first stop, the budget it hands the script), `skills/_shared/scripts/background_job.py` (its header: the hook as a `kill_group` loader), `skills/_shared/scripts/engine-snapshot.py` (`_fetch_default`'s `DEFAULT_BRANCH_BUDGET`), `skills/execute/scripts/reconcile-rollout.py` (the `origin()` comment), `skills/_shared/scripts/live-checkout.sh` (its header: the KILL rule); `tests/default-branch.test.sh`, `tests/pushed-base.test.sh` (cr9), `tests/live-checkout.test.sh` (LC3's hung origin), `tests/primary-commit-guard.test.sh` (section 6), `tests/engine-snapshot.test.sh` (S6 control), `tests/background-job.test.mjs` (BJ9's loaders). p61-3: `skills/_shared/scripts/primary-refresh.py` (the run lock: `_lock_file`, `_busy`, `_run_lock`, `_pass`, `--lock-wait`), `skills/_shared/vault-grammar.md` (§ When's `reset-primary`), `skills/execute/scripts/reconcile-rollout.py` (two comments), CONTEXT.md **Primary refresh**; `tests/primary-refresh.test.sh` (LK1-LK7), `tests/contracts/vault-grammar.test.mjs` (`_busy` classified, the busy line pinned to the doc's).
