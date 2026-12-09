#!/usr/bin/env python3
"""verify-slot.py — the machine-wide verify slots, and the guard that ends a killed holder's suite (p23-4).

A rollout at ceiling 4 runs up to four task calls, each with its own verifier, beside the lead's Integration
verify and RACE re-verify; other rollouts on the machine run theirs too. Each verifier is a full suite, so
unbounded they pile onto one machine (2026-10-17: load 66 on 12 cores, and a merge lost to a load flake). A
**verify slot** bounds that: at most `verify_slots` (rollouts.toml, `[defaults]` only, built-in 2) slotted
suites run at once across every rollout on this machine; a further one waits for a slot. `run` and `status` read that
count themselves when given no --slots (p34-1). This header is the one copy of the contract.

    python3 verify-slot.py run [--slots N] [--priority] [--slot-wait S] -- CMD…   # the agents' wrapper (rendered)
    python3 verify-slot.py wait --log FILE [--pid P] [--for S]     # an agent's in-turn wait for a run's verdict
    python3 verify-slot.py status [--slots N]                      # the operator's view (JSON)

Importable (lead-integrate.py's `verify --slots N --slot-wait S` loads it by importlib, and reconcile-rollout.py's
`next` for the heat reading): slots_dir(), SlotDirError, acquire(), Slot, Guarded, kill_group(), write_holder(),
held_by(), heat_level(), heat_name(), capacity_stop(), hold_why(), stop_words(), while_words(), KILL_GRACE, REAP_WAIT,
GUARD_POLL, HEAT_KEY, HEAT_NAMES, HEAT_HOLD, HEAT_STOP, HEAT_EXIT, HEAT_ENV, HEAT_POLL_FACTOR, HEAT_SETTLE,
HEAT_STOPPED, HELD_ENV, configured_slots(), SETTINGS_PY, RESOLVE_TIMEOUT, TOML_PYTHONS, TOML_ENV, BUILT_IN_SLOTS,
QUEUE_FRESH_MIN, QUEUE_FRESH_POLLS, HEAD_AGE.

The pool. `slot-0.lock` … `slot-(N-1).lock` in
`${THREAD_VERIFY_SLOTS_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/thread/verify-slots}` (run_record.py's
chain: an empty value is unset, a relative XDG_STATE_HOME is ignored, a relative override is refused). A slot
is held by `fcntl.flock(LOCK_EX | LOCK_NB)` on its file, polled with jitter (THREAD_VERIFY_SLOT_POLL sets the
base in seconds, default 1; a value that is not a positive number falls back). The holder's record
{pid, guard, group, cwd, since, kind} is written into the lock file itself; a half-written one reads
"unreadable".

Contract.
1. Release closes the fd and never calls LOCK_UN. An flock belongs to the open file description, and the
   guard (below) holds the same description through an inherited fd, so an unlock by the wrapper would free
   the slot for the guard too while it is still ending its suite: N+1 suites would run. A close drops only
   the wrapper's reference; the guard's keeps the slot held until the guard exits. An unexpected exception
   after the spawn closes the death fd (the guard starts ending the suite) and the slot fd, and re-raises
   without waiting: the guard's reference keeps the slot held until the suite is gone.
2. There is no staleness timer. A slot frees when the last holder of its lock's open file description exits
   or closes it; the kernel drops the lock of a process that dies by any means.
3. The guard. Every slotted command runs under a guard: a small python process (`_guard`) in its own session,
   so a kill of the caller's process group or session never reaches it. It starts isolated (`python3 -I`, p34-1): it
   ignores PYTHONPATH, PYTHONHOME and the user site, so a command's own python environment (a shadowing json.py)
   never stops it, and the command still gets that environment unchanged, plus the marker: a command run in a held
   slot sees HELD_ENV (`VERIFY_SLOT_HELD=1`, p34-1), so a full suite it starts, even one reparented out of its process
   tree (daemonised, tmux), can tell it already holds one and never queues for a second; a caller's own value passes
   through, and an unslotted (fail-open) run sets none. The guard starts the command in a
   session of its own (its own process group, pgid = its pid), reports that pgid on a pipe, and watches a
   death pipe whose write end only the caller holds. On EOF (the caller exited, was killed by any means, or
   closed it to stop the run) or a TERM/INT/HUP to the guard, it ends the command's group: killpg(TERM),
   up to KILL_GRACE seconds for the command to exit, killpg(KILL), then waitpid on the command (bounded by
   REAP_WAIT). Only then does it exit, and only its exit drops the last reference to the slot's lock. So "no
   overlap" rests on this: the slot is dropped only after the whole group has been SIGKILLed and the command
   itself reaped. A SIGKILLed process runs no further instruction, so a grandchild left a zombie until launchd
   reaps it is not running. A command that exits by itself frees the slot at once; background processes it
   left behind hold no slot and are not killed (as before the slot existed).
4. Stop a run by its wrapper's pid (`kill <pid>`): TERM, INT or HUP to `run` only closes the death pipe, so
   every stop (a signal, a SIGKILL, a group or session kill, a harness timeout) takes the guard's one kill
   path, and `run` exits 128+n once the guard is done. A guard SIGKILLed alone leaves the command running: the
   wrapper then kills the reported group itself (TERM; KILL_GRACE; KILL; polled until it is gone, bounded by
   REAP_WAIT) before it releases, and exits 128+9. A stop before the guard spawned the suite (in the slot wait, or
   between the slot and the spawn) has no suite to end, so it is no verdict, never red (p32-1): `run` exits HEAT_EXIT
   (76) with `verify-slot: no verdict: stopped before the suite started; exit 76` (while it waits on the heat or is
   back in line after a heat stop, contract 7's line instead). Only a stop once the suite is spawned is 128+n.
5. The order. The Integration priority first: lead-integrate.py's `verify` (the lead's Integration verify and RACE
   re-verify) and `run --priority` (the integrate call's own verifier, rendered only by the engine's integrate mode)
   register a waiter file (`waiter-<pid>-<rand>.wait`, held LOCK_EX while they wait: liveness is the flock, never a
   pid); priority acquirers ignore every count and compete by polling. Then the line (p34-1): every other acquirer
   waits in arrival order. Its first try registers nothing and counts every awake entry in line as ahead; only after
   a miss whose deadline is not yet up does it join the line, `queue-<pid>-<rand>.wait` (written as
   `.queue-<pid>-<rand>.tmp` and renamed, held LOCK_EX while it waits), its record {pid, cwd, since, kind, seq:
   time.time_ns(), poll: its poll base}, so `--slot-wait 0` and an uncontended run write no file; a registration that
   loses WAITER_TRIES races, or cannot be written, waits unregistered with a WARN. Its place is (seq, name), an
   unreadable record first. A non-priority acquirer takes a slot only when it can hold (live Integration waiters +
   awake runs ahead of it in line + 1) free slots at once, keeps one and closes the rest. The heartbeat: every poll,
   hot or not, touches its entry (os.utime on the held fd); an entry untouched for max(QUEUE_FRESH_MIN,
   QUEUE_FRESH_POLLS x its record's poll) seconds, 10 x the poll base (10 s at the default 1 s; 5 s minimum), is
   asleep (a stopped or stalled waiter): nobody counts it, nobody reaps it while its flock is held, and once it
   touches again it counts at its old place. The entry is dropped when acquire() returns, so a heat-stop re-queue (a
   new acquire()) goes to the back. A run the restart hold holds (contract 7, p39-7) holds no line entry and no waiter
   file: a restart-held poll drops one it holds before its waiting line, and it registers again, at the back, at its
   next poll that hold does not hold (a line entry after that poll's miss, a priority waiter file before its try). A
   priority acquirer's re-registration that loses its races or hits an OSError waits unregistered with a WARN
   (`verify-slot: WARN <dir>: could not register a waiter again (<why>); waiting unregistered`), never a SlotDirError
   (only the registration at entry raises one). Every poll, and `status`, reaps a `waiter-*.wait` or `.waiter-*.tmp`
   it can flock LOCK_NB; each ordinary (non-priority) poll that is not heat-held, and `status`, reap a `queue-*.wait`
   or `.queue-*.tmp` the same way (each inode re-checked against the path before the unlink). A line entry is read by
   _probe_entry, on the fd it opened: fstat for the mtime and pread for the record, accepted only while os.stat(path)
   still names that (st_dev, st_ino), so a name dropped and recreated between the open and the check is skipped for
   that scan, never misread. Priority acquirers ignore the line, and the old `waiter-` scan is unchanged, so a copy
   from before the line neither counts nor reaps a `queue-` file. The age bound (it bounds the rule, not the wait): a
   non-priority acquirer with no awake run ahead of it in line (its unregistered first try included) is the head, and
   once it has been the head for HEAD_AGE (900 s; heat holds count, and an entry ahead that wakes resets the clock) it
   needs one free slot, as an Integration waiter does, and polls at their cadence, keeping its line entry and writing
   no waiter file; it says so once, `verify-slot: at the head of the line for 900s: now waiting beside the Integration
   waiters`, at the poll where it ages and before that poll's try, and its later waiting lines name only the holders.
   While Integration demand alone fills the pool it still waits, as an Integration verify would; and only the head
   ages, so an Integration waiter faces at most one extra peer from the line.
6. Residuals. A slots dir deleted while held, or a different HOME or XDG chain, makes a separate pool. A
   process the suite itself moves into another session or group escapes the guard's kill, as it escapes a
   harness kill today, and so does a suite whose guard and wrapper are SIGKILLed together (a tree kill by pid
   snapshot). An unusable slots dir fails open: `verify-slot: WARN <dir>: <err>; running unslotted`, and the
   command still runs under the guard. The `status` probe of a free slot holds it for microseconds, so an
   acquirer at that instant waits one more poll. A refused or unreadable rollouts.toml (or a resolver that fails) gives
   a `run` or `status` with no --slots, or lead-integrate.py's lone --slot-wait, the built-in 2 with a WARN, never an
   error: a typo'd file quietly caps hand runs at 2 (the engine always passes --slots, and its `verify-timeout` still
   halts on a refused file). Only the guard starts isolated: `run` itself, started without `-I` (as the engine does),
   can still be stopped by its caller's PYTHONPATH. The line (contract 5): a copy of this script from before it neither
   writes, counts nor reaps `queue-` files, so its run can go ahead of the line (slot locking is unchanged); an older
   entry with a smaller `--slots N` can hold back a younger one with a larger N (inefficient, never a deadlock); a
   stopped Integration waiter still costs one slot (old copies never touch their waiter files, so the asleep rule is the
   line's alone); and a waiter stalled past its window, or a wall-clock step, can misorder the line: its order only,
   never an overlap.
7. The Heat hold (estate ADR 0009 d5). The reading is heat_level(): `notifyutil -g HEAT_KEY`, 0 nominal, 1
   moderate, 2 heavy, 3 trapping, 4 sleeping, read fresh each time (never cached); THREAD_HEAT_LEVEL 0 to 4 pins it
   (the tests' pin), any other value is ignored. At heavy (HEAT_HOLD) or worse no slot is free: every poll of
   acquire() reads it first and tries no slot, a priority waiter keeping its waiter file, and the wait line is
   `waiting (heat: <name>)`; max_wait still bounds the whole wait. At trapping or sleeping (HEAT_STOP) a running
   slotted suite is stopped: Guarded.watch() reads the level every HEAT_POLL_FACTOR * the poll base and first gives
   the guard HEAT_SETTLE to exit by itself, so a command that already ended keeps its own rc (green or red) and is
   never rerun; only a guard still there is stopped (the guard's TERM, KILL_GRACE, KILL, reaped), its slot released
   (a close), and the caller goes back in line, at the back, to restart from the beginning once the level is below
   heavy. Heavy never stops a running suite. A heat stop is never red: `run` exits HEAT_EXIT (76), no verdict, when
   a stop signal lands before the suite starts (contract 4: while it waits on the heat or is back in line after a
   heat stop, `verify-slot: no verdict: stopped while the Mac was hot (heat: <name>); exit 76`), or when its slot wait
   runs out (`--slot-wait`, p32-1: `verify-slot: no verdict: no verify slot within <S>s[ (heat: <name>)]; exit 76`,
   the name the heat that held its last poll, else its last heat stop's), and lead-integrate.py's verify reads `heat`
   (exit 76). Its slot wait is one deadline across heat restarts: a re-queue after a heat stop tries only while time
   is left, and with none left makes no try. Fails open, like an unusable slots dir: no notifyutil (Linux, CI), a non-zero exit, a
   2 s timeout or output it cannot parse reads 0, and an unslotted run (a SlotDirError) has no heat watch.
   Residuals: a command that exits after the settle check, inside the guard's last poll (at most one GUARD_POLL),
   reads as heat-stopped and is rerun (no verdict, never red); a copy of this script from before the Heat hold
   (another rollout's Engine snapshot, an older plugin install) shares the pool and still runs hot.
   The Capacity stop (p36-10, ADR 0067 d8; execute away.md § Capacity): memory critical, read from a fresh
   capacity.json's `signals.stop_suites` (Chorus sets it at memory critical, or at thermal trapping; a writer that tells
   Strain from a Mac fault, ADR 0083 d2, sets it for Strain only, and the flag is obeyed as written) through
   capacity_stop(), holds and stops slotted suites exactly as trapping does. While it is JSON true, no slot is free (as
   at heavy: no slot tried, no line reaped, the heartbeat kept, the head-age clock counting, a priority waiter keeping
   its waiter file; `waiting (<label>)`), and a running slotted suite is stopped at the same watch tick (the same
   HEAT_SETTLE, stop() and re-queue; `verify-slot: capacity stop (<label>): ended the suite after Ns; no verdict, never
   red: back in line to restart from the beginning once the Capacity stop clears and memory falls below warning`). The
   label is `memory: critical` when `signals.memory` is an integer of at least 4 and memory is Strain (with
   `signals.fault` present, "memory" in `signals.freeze`; else the raw level, as before), else `capacity: stop_suites`
   (Chorus saw thermal trapping notifyutil did not, or memory is a Mac fault). Its no-verdict lines name it in place of
   the heat: `verify-slot: no verdict: stopped while the Capacity stopped suites (<label>); exit 76` and `… no verify
   slot within <S>s (<label>); exit 76`; the Run record ends its suite `heat` and lead-integrate.py's verify reads
   `heat` (exit 76), so the outcome vocabulary is unchanged. The heat is read first, so at heavy or worse the heat holds
   the wait and at trapping or worse a stop is a heat stop, its lines unchanged (at heavy, below trapping, a running
   suite is still stopped by a fresh stop_suites, with the capacity stop's line); acquire() reads capacity.json once per
   poll that the heat does not hold, for both the stop and contract 10's eff. Fails open: a missing, stale or unreadable
   file, a flag that is anything but JSON true, or a capacity.py that will not load stops nothing. Every capacity.json
   read (acquire()'s per poll, and the watch's) and suite_stop() call runs with TERM, INT and HUP held (_stops_held),
   since capacity.py and its callers here catch any exception: a stop that lands in it is delivered as it ends, so it
   still stops the run (contract 4), never swallowed into a None reading.
   The restart hold (p39-7), the Capacity stop's hysteresis, as the heat holds a trapping stop's restart at heavy: it is
   armed only by a Capacity stop (acquire()'s `restart`, the last stop's hold, a label), so a fresh suite, and a run a
   heat stop put back in line, never wait on it. Armed, each poll the heat and the stop leave free is held while that
   same reading is fresh and memory is Strain at warning or worse: with `signals.fault` present (ADR 0083 d2, the writer
   tells Strain from a Mac fault), while "memory" is in `signals.freeze`, so a memory fault holds nothing; with no
   `signals.fault` (an older writer), while its `signals.memory` is an integer (never a bool) of at least
   CAPACITY_MEMORY_WARN (2, warning), on Chorus's scale (`kern.memorystatus_vm_pressure_level`: 1 normal, 2 warning, 4
   critical; capacity.py's restart_hold(), called with stops held as suite_stop() is): `waiting (memory: warning, after
   a capacity stop)`, or `memory: critical, after a capacity stop` at 4 or more (a hand-written file with stop_suites
   not true), said once while it holds. Its no-verdict lines name that label (`verify-slot: no verdict: stopped while
   the Capacity stopped suites (memory: warning, after a capacity stop); exit 76`, and the slot wait's), still 76, a
   suite ended `heat` and lead-integrate.py's `heat`. It holds no place in line (contract 5), so it never holds back a
   fresh suite. Fails open: a missing, stale or unreadable reading, a raw `memory` that is null, a bool, a string, a
   float or below 2, a `signals.freeze` that is missing or no list while `signals.fault` is present, or a capacity.py
   with no restart_hold (or one that raises) holds nothing. It holds only a restart: a running suite at warning is never
   stopped by it (Guarded.watch() still stops on stop_suites alone). Residuals: a fresh suite may still start at warning
   and tip the Mac critical (it is then stopped and restart-held); a stop Chorus raised for thermal trapping (`capacity:
   stop_suites`) gets the memory hold only (the heat, read first here, still holds its restart at heavy); `status` shows
   no trace of a restart-held run (it holds no entry by design, so its own waiting line is the view); a priority
   re-queue's entry-time waiter file lives until its first poll's reading (milliseconds: a fresh run that scans then
   waits one more poll); and a copy of this script from before p39-7 still cycles stop and restart (each no verdict,
   bounded by its one slot-wait deadline), and one from before p36-10 shares the pool and never stops for memory.
8. The Run record (p29-10, ADR 0051). A `run` whose real cwd lies under `<repo>/.claude/worktrees/<slug>` (the last
   such part) and whose task note, reconcile-rollout.py's DEFAULT_TASKS_DIR/<slug>.md, names a rollout records the
   suite in that rollout's Run record: suite-started (by task, or integration with --priority; runner agent; the
   tree's sha, dirty and diff read before the slot wait, the load and the Mac-wide running count after it) and,
   once the slot is released, suite-ended: green (rc 0), stopped (128+n, or a signal to `run`: no vault scan, no
   output read), unrun (127), else red with the failing names read from the last 16 MiB of its output. Only
   suite-started is written while the slot is held, before the command starts (its vault walk for the running
   count, a fraction of a second); a stop signal in that walk ends the run 76 (no verdict: the suite never started,
   contract 4) with no line written, and one after the started line is written but before the spawn ends it 76 too,
   with a suite-ended stopped that carries no rc (p32-1: the suite never ran). The Heat
   hold (contract 7) holds here too: a heat stop ends that run's suite heat (no verdict, no rc), written once its
   slot is released and with stops held for the write, and the restart once the Mac cools is a suite of its own,
   with a fresh suite-started; a stop while held for the heat or back in line exits 76 and writes nothing more, and
   so does a slot wait that runs out (no slot, no suite-started).
   Unless fd 1 or fd 2 is a TTY, the guard's stdout and stderr then go through pipes: a pump forwards each chunk to
   fd 1 or fd 2 within GUARD_POLL, keeps a copy in an unlinked temp file and reads the heat as Guarded.watch() does;
   once the guard exits it drains what is ready for at most a second and never waits for EOF, so a leftover that
   writes after `run` exits gets EPIPE, and output written while a stop ends the suite may be lost. Any other run (no
   task tree, no note, no `rollout:`) takes the path above unchanged. Recording failures are silent and never change
   the rc; a SIGKILL of `run` leaves a started line with no ended line.
9. The wait (p31-3). An agent's suite outlives its harness's foreground Bash cap (600000 ms), so it runs `run` in the
   background, and the harness blocks a long `sleep` and ends a background run when the agent's turn ends: an agent
   that ends its turn to await the run returns with no verdict and its run is killed. So `run` frames its output, and
   `wait` is the command that reports the verdict inside the agent's turn, never a pause. `run` prints first, on
   stderr, `verify-slot: run <pid> started; wait for its verdict with: python3 '<this script>' wait --log '<path>'
   --pid <pid>` (each word single-quoted, each ' written '\\''), and last, on every return, `verify-slot: exit <rc> (run
   <pid>)`: a usage error (2), a stop (128+n; one that escapes cmd_run's handlers too), a no verdict (76, its
   `verify-slot: no verdict` line before it) and an unexpected exception (its traceback, then 1) included, with stops
   ignored while it is written; both lines are best effort and never change the rc. The path is fd 2's when fd 2 is a regular file: F_GETPATH on macOS, /proc/self/fd/2 on Linux, each accepted
   only when it stats to fd 2's own (st_dev, st_ino); else (a pipe, a TTY, /dev/null, an unlinked file) the
   placeholder `<its output file>`, the file the harness names. `wait --log FILE [--pid P] [--for S]` reads FILE as it
   grows (complete lines; the exit line matched at a line's end, so a suite whose last output had no newline still
   gives it) for the run with --pid, else the first start line's (a nested run's lines name other pids and are
   ignored), and prints, once, `verify-slot: wait up to <S>s for the verdict of run <pid> in <FILE>; …`. S is 1 to 590,
   default 540, so one call fits the foreground cap. It exits with the run's rc once its exit line is there (and
   prints that line); 75 at S while the run goes on (`verify-slot: still running after <S>s (run <pid>; last: <its last
   verify-slot: line>): run this wait again`), or with no run named yet (`… no verify-slot: run line in <FILE> yet:
   check the path …`); 76 when the pid is gone (ESRCH; EPERM is alive) and a final read finds no exit line
   (`verify-slot: no verdict: run <pid> ended with no exit line (stopped or killed); exit 76`); 2 on a usage error (a
   missing or unreadable FILE, a bad --for or --pid, anything but ASCII digits included, an unknown flag); 128+n when a TERM, INT or HUP cuts it
   (`verify-slot: wait cut by a signal after <N>s (run <pid>): no verdict; run this wait again`). A wait cut by its own
   timeout or a signal is no verdict: run it again. It takes no slot, registers no waiter, never calls slots_dir(),
   writes no Run record line and never signals the run. The printed line is authoritative where a code is ambiguous (a
   suite whose own rc is 75 or 76, or 2). Residuals: a reused pid, and a run its parent has not reaped yet (a zombie),
   read as alive until S, so they give 75, never a wrong verdict; a TERM between the start line and cmd_run's handlers
   ends the run with no exit line, so 76.
10. The Capacity (p36-7, ADR 0067 d8; execute away.md § Capacity). acquire() takes a slot only while the slots held
   plus the slots it needs fit in min(N, C): C is a fresh capacity.json's `capacity` (capacity.py beside this script,
   read per poll, raw: no capacity_max, since it can only lower N), floored at 1, and any read failure (a missing,
   stale or unreadable file, a capacity.py that will not load) reads N. So it only ever lowers today's pool: every
   slot is scanned (none taken while held + need passes min(N, C)), a C below the slots already held blocks new
   acquirers, priority ones included, and never stops a holder. The waiting line then adds `; the Capacity allows C`.
   C never stops a holder; only the Capacity stop (contract 7, capacity_stop(), from the same reading) does.

`run [--slots N] [--priority] [--slot-wait S] -- CMD…`: prints its start line (contract 9), then waits for a slot, in
line behind the Integration waiters and the runs that came first (contract 5): `verify-slot: waiting for one of N verify
slots (held by pid … in … since …[; K Integration waiter(s) ahead][; M run(s) ahead in line])` on stderr, repeated every
5 minutes (no waiting line when one is free at once; `verify-slot: at the head of the line for <HEAD_AGE>s: now waiting
beside the Integration waiters` once, when its age bound starts; `verify-slot: slot k of N after Ns` once a wait ends),
runs CMD under the guard and exits with its rc (128+n for a signal), its exit line (contract 9) last. While the Mac is
hot it waits with `verify-slot: waiting (heat: <name>)` (contract 7); a heat stop prints `verify-slot: heat stop
(<name>): ended the suite after Ns; no verdict, never red: back in line to restart from the beginning once the Mac
cools`, and the exit is the last run's rc. The Capacity stop (contract 7) does the same with its label: `verify-slot:
waiting (memory: critical)` and `verify-slot: capacity stop (memory: critical): …`, and its no-verdict lines name it
in place of the heat; its restart also waits while memory is at warning or worse (the restart hold), `verify-slot:
waiting (memory: warning, after a capacity stop)`, its no-verdict lines then naming that label. The slot wait is
bounded (p32-1): `--slot-wait S` (or `--slot-wait=S`), an
integer >= 0 in seconds, written in ASCII digits only, default RUN_SLOT_WAIT, 4800: the lead's `slotWait` at the default
`verify_timeout` of 1800 s, max(60, 7200 - 600 - 1800), so an agent's wait fits its harness maximum as the lead's verify
does; a constant, never a rollout's own `verify_timeout`, and the engine renders no `--slot-wait`. S is one deadline for
the whole run: every slot wait, heat hold and heat-stopped run counts against it; the first pass always tries (0: one
try, which takes a free slot only when no awake run is ahead in line), a re-queue after a heat stop only while time is
left. Once it runs out the command never ran (or never restarted): `verify-slot: no verdict: no verify slot within <S>s[
(heat: <name>)]; exit 76`, no verdict, never red. A TERM, INT or HUP before the suite starts exits 76 too, no verdict,
never red: `verify-slot: no verdict: stopped while the Mac was hot (heat: <name>); exit 76` while it waits on the heat
or is back in line after a heat stop, else `verify-slot: no verdict: stopped before the suite started; exit 76`
(contract 4). Usage errors exit 2: `--slots` 0 or anything but ASCII digits; `--slot-wait` with no value or anything but
ASCII digits (each refuses a sign, `+1` included, an underscore such as `1_0`, whitespace and a non-ASCII digit); no
`--`; no CMD; an unknown flag. A command that cannot be started exits 127. With no `--slots`, N is rollouts.toml's
`verify_slots` (p34-1, configured_slots(): rollout-settings.py's resolve(repo=None), so `[defaults]`, then its built-in
2), read inside `run`'s handlers before the slot wait's deadline starts: a TERM, INT or HUP there is `stopped before the
suite started`, 76, with its resolver child killed and reaped, and the read never counts against `--slot-wait`. On a
python with no tomllib (python 3.9's /usr/bin/python3) a present file is read through rollout-settings.py's CLI
(`<python> -I -B rollout-settings.py`), each candidate in turn under one RESOLVE_TIMEOUT (3 s) deadline:
THREAD_TOML_PYTHONS's os.pathsep list, verbatim, when it is set (even empty), else PATH's python3 then TOML_PYTHONS,
each once by realpath, this python itself skipped; one that will not start, times out or exits 3 passes to the next. Any
failure but a stop (a refused file, named with its line; no candidate that can read it; a rollout-settings.py that will
not load; an answer with no integer `verify_slots` >= 1) is the built-in BUILT_IN_SLOTS (2) behind `verify-slot: WARN
<why>; using the built-in 2 verify slots`, never an error.

`status [--slots N]` reaps stale waiter and line files and prints {dir, slots: [{index, state: free|held, holder}],
waiters: [{pid, cwd, since, kind}], queue: [{pid, cwd, since, kind, asleep}] (the line, first in line first),
verify_slots: {value, source}, heat: {level, name}, capacityStop: <label>|null (contract 7)}. With --slots N it
lists slots 0 to N-1, source `--slots`; without, N is read as `run` reads it (its WARN on stderr, and status still
exits 0; source `file:defaults`, `built-in` or `fallback`) and it lists slots 0 to N-1 and any other slot file present.
Stdlib only, POSIX.
"""

import errno
import fcntl
import json
import os
import random
import re
import select
import shutil
import signal
import stat
import subprocess
import sys
import time
import traceback
from datetime import datetime

sys.dont_write_bytecode = True

KILL_GRACE = 10       # seconds between the group's TERM and its KILL
REAP_WAIT = 30        # seconds to reap the command (the guard) or see the group gone (the wrapper)
GUARD_POLL = 0.2      # the guard's poll of the death pipe and the command
REMIND_EVERY = 300    # seconds between waiting lines
DEFAULT_POLL = 1.0    # the poll base: priority every base + up to base/2; others every 2 * base + up to base
SIGNALS = (signal.SIGTERM, signal.SIGINT, signal.SIGHUP)
WAITER_TRIES = 3
QUEUE_FRESH_MIN = 5.0      # the line (p34-1): an entry untouched max(this, QUEUE_FRESH_POLLS * its poll) s is asleep
QUEUE_FRESH_POLLS = 10
HEAD_AGE = 900             # the line's age bound (p34-1): the head this long waits beside the Integration waiters
HELD_ENV = "VERIFY_SLOT_HELD"   # the marker (p34-1): "1" in the environment of a command run in a held slot
SCRIPT = os.path.abspath(__file__)

# The Heat hold (estate ADR 0009 d5, contract 7): the Mac's thermal pressure, read fresh on every call.
HEAT_KEY = "com.apple.system.thermalpressurelevel"
HEAT_NAMES = ("nominal", "moderate", "heavy", "trapping", "sleeping")
HEAT_HOLD = 2              # at this level or worse no slot is free
HEAT_STOP = 3              # at this level or worse a running slotted suite is stopped and put back in line
HEAT_EXIT = 76             # `run`'s no verdict, never red (75 is lead-integrate's noslot): a stop before the suite
                           # started (the Mac hot or not) or a slot wait that ran out (contract items 4 and 7)
HEAT_ENV = "THREAD_HEAT_LEVEL"   # an integer 0 to 4 pins the level (the tests' pin); any other value is ignored
HEAT_POLL_FACTOR = 5       # a running suite's heat is read every HEAT_POLL_FACTOR * the poll base
HEAT_SETTLE = 2 * GUARD_POLL     # at a stop reading, how long a guard that is already ending gets to exit by itself
HEAT_STOPPED = object()    # Guarded.watch's result when it stopped the suite for the heat, or for the Capacity stop
                           # (contract 7, p36-10: a fresh capacity.json's signals.stop_suites): `.heat` says which
NOTIFYUTIL = "/usr/bin/notifyutil"   # the reading's tool when PATH has none
# `run`'s own bound on its slot wait (p32-1), `--slot-wait`'s default: the lead's `slotWait` at the default
# `verify_timeout` of 1800 s, max(60, 7200 - 600 - 1800), so an agent's wait, its suite and the margin fit the harness
# maximum as the lead's verify does. A constant: never read from a rollout's own `verify_timeout`, and the engine
# renders no `--slot-wait`, so its prompt bytes are unchanged. Heat holds and heat restarts count against it.
RUN_SLOT_WAIT = 4800
# Its own slots (p34-1): `run` and `status` with no --slots, and lead-integrate.py's lone --slot-wait, read
# rollouts.toml `verify_slots` through rollout-settings.py's resolve(repo=None) (configured_slots()): in process, else,
# for a present file on a python with no tomllib, through that script's CLI under the first candidate python that can
# read it, all of them under one RESOLVE_TIMEOUT deadline. Any failure but a stop is BUILT_IN_SLOTS with a WARN.
SETTINGS_PY = os.path.normpath(os.path.join(os.path.dirname(SCRIPT), "..", "..", "_shared", "scripts",
                                            "rollout-settings.py"))
RESOLVE_TIMEOUT = 3.0      # seconds for every CLI candidate together (one deadline)
TOML_PYTHONS = ("/opt/homebrew/bin/python3", "/usr/local/bin/python3")   # after PATH's python3, the default list
TOML_ENV = "THREAD_TOML_PYTHONS"   # set (even empty): its os.pathsep entries are the candidates, verbatim
BUILT_IN_SLOTS = 2         # the only fallback: rollout-settings.py's BUILT_IN["verify_slots"] (pinned by a test)


class SlotDirError(Exception):
    """The slots dir is unusable: str() is `<dir>: <err>`. Callers fail open (a WARN, the command still guarded)."""


class _Signalled(Exception):
    def __init__(self, signum):
        super().__init__(signum)
        self.signum = signum


def _on_signal(signum, _frame):
    raise _Signalled(signum)


def _stamp():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def _home():
    h = os.environ.get("HOME")
    if h:
        return h
    try:
        import pwd
        return pwd.getpwuid(os.getuid()).pw_dir
    except Exception:
        return os.path.expanduser("~")


def slots_dir():
    """The pool's directory: the override, then XDG_STATE_HOME (absolute only), then ~/.local/state."""
    over = os.environ.get("THREAD_VERIFY_SLOTS_DIR") or ""
    if over:
        if over == "~" or over.startswith("~/"):
            over = _home() + over[1:]
        if not os.path.isabs(over):
            raise SlotDirError(f"{over}: THREAD_VERIFY_SLOTS_DIR is relative; it must be absolute")
        return os.path.normpath(over)
    xdg = os.environ.get("XDG_STATE_HOME") or ""
    base = xdg if os.path.isabs(xdg) else os.path.join(_home(), ".local", "state")
    return os.path.normpath(os.path.join(base, "thread", "verify-slots"))


def _poll_base():
    try:
        v = float(os.environ.get("THREAD_VERIFY_SLOT_POLL") or "")
    except ValueError:
        return DEFAULT_POLL
    return v if v > 0 and v == v and v != float("inf") else DEFAULT_POLL


def heat_level():
    """The Mac's thermal pressure level, 0 to 4 (HEAT_NAMES), read fresh on every call, never cached. A
    THREAD_HEAT_LEVEL of 0 to 4 pins it; any other value is ignored. Otherwise `notifyutil -g HEAT_KEY`'s last token,
    clamped to 0..4. Fails open: no notifyutil, a non-zero exit, a timeout or output it cannot parse reads 0 (Linux,
    CI)."""
    pin = (os.environ.get(HEAT_ENV) or "").strip()
    if pin in ("0", "1", "2", "3", "4"):
        return int(pin)
    try:
        p = subprocess.run([shutil.which("notifyutil") or NOTIFYUTIL, "-g", HEAT_KEY], stdin=subprocess.DEVNULL,
                           capture_output=True, text=True, timeout=2)
    except (OSError, ValueError, subprocess.SubprocessError):
        return 0
    if p.returncode != 0:
        return 0
    try:
        n = int((p.stdout or "").split()[-1])
    except (IndexError, ValueError):
        return 0
    return max(0, min(len(HEAT_NAMES) - 1, n))


def heat_name(n):
    """The level's name (HEAT_NAMES), or the number itself when it is out of range."""
    return HEAT_NAMES[n] if isinstance(n, int) and 0 <= n < len(HEAT_NAMES) else str(n)


# ---- its own slots (p34-1) -------------------------------------------------------------------------------------

def _toml_pythons():
    """The resolver CLI's candidates: TOML_ENV's os.pathsep entries verbatim when it is set, even to empty (empty
    entries dropped, no dedupe, no self-skip); else PATH's python3, then TOML_PYTHONS, each once by realpath, any that
    is this python (by realpath) skipped, since it already has no tomllib."""
    raw = os.environ.get(TOML_ENV)
    if raw is not None:
        return [p for p in raw.split(os.pathsep) if p]
    me = os.path.realpath(sys.executable) if sys.executable else None
    out, seen = [], set()
    for p in (shutil.which("python3"), *TOML_PYTHONS):
        if not p:
            continue
        real = os.path.realpath(p)
        if real == me or real in seen:
            continue
        seen.add(real)
        out.append(p)
    return out


def _slots_value(obj, whence):
    """(value, source) of `settings.verify_slots` in a resolve() object: its value an int >= 1 (never a bool); else
    ValueError naming `whence`."""
    try:
        v = obj["settings"]["verify_slots"]
    except (KeyError, TypeError, IndexError):
        v = None
    n = v.get("value") if isinstance(v, dict) else None
    if isinstance(n, bool) or not isinstance(n, int) or n < 1:
        raise ValueError(f"{whence} gave no usable settings.verify_slots")
    return n, str(v.get("source"))


def _load_settings():
    """rollout-settings.py (SETTINGS_PY) as a module; raises when it will not load."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("thread_rollout_settings", SETTINGS_PY)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _run_owned(argv, timeout):
    """subprocess.run(argv, stdin=DEVNULL, capture_output=True, text=True, timeout=timeout), with the child owned from
    its fork (p37-6): SIGNALS are held across Popen's construction and released only inside the try that kills and
    reaps the child, so a stop's handler (a raising _on_signal, in `run` and lead-integrate.py's verify) never lands
    where the child is forked but nothing will kill it. subprocess.run's own try starts only after Popen returns, so a
    stop landing in the rest of Popen's construction leaked the child (the VR9 Flake). The child gets the caller's own
    mask back before its exec (preexec_fn: these scripts start no thread). A timeout or a stop kills and reaps the child,
    signals held again, and passes through: TimeoutExpired, or the handler's exception. heat_level()'s notifyutil keeps
    subprocess.run: `-g` exits at once, so a child left in that window ends on its own."""
    try:
        mask = signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
    except (AttributeError, OSError, ValueError):
        return subprocess.run(argv, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=timeout)
    try:
        p = subprocess.Popen(argv, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                             text=True, preexec_fn=lambda: signal.pthread_sigmask(signal.SIG_SETMASK, mask))
    except BaseException:
        signal.pthread_sigmask(signal.SIG_SETMASK, mask)   # a held stop is delivered here: no child to leak
        raise
    try:
        signal.pthread_sigmask(signal.SIG_SETMASK, mask)   # a stop held over the construction raises here, in the try
        out, err = p.communicate(timeout=timeout)
    except BaseException:
        try:
            # A stop after the block cannot cut the kill and its reap. A second one that lands before it is run by
            # this call's own signal check, the mask already set, and raises out of it: the finally kills all the same.
            signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
        finally:
            try:
                p.kill()
                p.wait()   # never communicate(): a grandchild holding the pipes open would hold the stop with it
                p.stdout.close()
                p.stderr.close()
            finally:
                signal.pthread_sigmask(signal.SIG_SETMASK, mask)
        raise
    return subprocess.CompletedProcess(argv, p.returncode, out, err)


def _resolve_slots():
    """configured_slots()'s work, which may raise anything: (n, source, warn). In process first; a present file on a
    python with no tomllib (SettingsError code 3) is read through rollout-settings.py's CLI under each of
    _toml_pythons() in turn, within one RESOLVE_TIMEOUT: exit 0 is its answer, exit 2 a refusal (its last stderr line
    the warn), and exit 3, another exit, a candidate that will not start or one that times out passes to the next."""
    rs = _load_settings()
    try:
        out = rs.resolve(repo=None)
    except rs.SettingsError as e:
        if e.code != 3:
            return BUILT_IN_SLOTS, "fallback", f"rollout-settings: {e}"   # a refusal: it names the file and line
        path = e.subject or rs.default_path()
    else:
        return (*_slots_value(out, "rollout-settings"), None)
    end = time.monotonic() + RESOLVE_TIMEOUT
    tried = []
    for py in _toml_pythons():
        left = end - time.monotonic()
        if left <= 0:
            break
        tried.append(py)
        try:
            p = _run_owned([py, "-I", "-B", SETTINGS_PY], timeout=left)
        except (OSError, subprocess.TimeoutExpired):
            continue
        if p.returncode == 0:
            return (*_slots_value(json.loads(p.stdout), py), None)
        if p.returncode == 2:
            last = [line.strip() for line in (p.stderr or "").splitlines() if line.strip()]
            return BUILT_IN_SLOTS, "fallback", last[-1] if last else f"{py} {SETTINGS_PY}: exit 2"
    return BUILT_IN_SLOTS, "fallback", f"no python >= 3.11 could read {path} (tried: {', '.join(tried) or 'none'})"


def configured_slots(reraise=()):
    """The machine's verify slots for a caller given no count (p34-1): (n, source, warn). n is rollouts.toml's
    `verify_slots` (source `file:defaults`) or rollout-settings.py's built-in (`built-in`), with warn None; on any
    failure (a refused file, no python that can read it, a resolver that will not load or answers in the wrong shape)
    BUILT_IN_SLOTS, `fallback` and warn the reason, never an error. `reraise` holds the caller's stop types (its signal
    handlers' exception), which pass straight through, its resolver child killed and reaped first (_run_owned)."""
    try:
        return _resolve_slots()
    except reraise:
        raise
    except Exception as e:
        return BUILT_IN_SLOTS, "fallback", f"cannot read verify_slots ({type(e).__name__}: {e})"


def _slot_path(d, k):
    return os.path.join(d, f"slot-{k}.lock")


def _flock_nb(fd):
    """True when this fd now holds LOCK_EX; False when another description holds it."""
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        return True
    except OSError as e:
        if e.errno in (errno.EWOULDBLOCK, errno.EAGAIN, errno.EACCES):
            return False
        raise


def _read_json(path):
    """A record file's JSON object; None when empty or gone; "unreadable" otherwise."""
    try:
        with open(path, "rb") as f:
            raw = f.read()
    except FileNotFoundError:
        return None
    except OSError:
        return "unreadable"
    if not raw.strip():
        return None
    try:
        rec = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return "unreadable"
    return rec if isinstance(rec, dict) else "unreadable"


# ---- waiter files: the Integration priority ------------------------------------------------------------------

def _reap_one(path):
    """Unlink a waiter file nobody holds; True when it was live (held by its waiter)."""
    try:
        fd = os.open(path, os.O_RDONLY)
    except OSError:
        return False
    try:
        if not _flock_nb(fd):
            return True
        try:
            if os.fstat(fd).st_ino == os.stat(path).st_ino:
                os.unlink(path)
        except OSError:
            pass
        return False
    except OSError:
        return False
    finally:
        os.close(fd)


def _scan_waiters(d):
    """Reap every stale waiter file (`waiter-*.wait`, `.waiter-*.tmp`); the live `.wait` records, oldest first."""
    live = []
    try:
        names = os.listdir(d)
    except OSError:
        return live
    for name in sorted(names):
        path = os.path.join(d, name)
        if name.startswith("waiter-") and name.endswith(".wait"):
            if _reap_one(path):
                rec = _read_json(path)
                live.append(rec if isinstance(rec, dict) else {"pid": None, "cwd": None, "since": None, "kind": None})
        elif name.startswith(".waiter-") and name.endswith(".tmp"):
            _reap_one(path)
    live.sort(key=lambda r: str(r.get("since") or ""))
    return live


def _register_waiter(d, kind, prefix="waiter", extra=None):
    """(fd, path) of this process's live waiter file (`<prefix>-<pid>-<rand>.wait`, written as `.<…>.tmp` and renamed,
    held LOCK_EX), or (None, None) after WAITER_TRIES lost races. `extra` adds keys to its record."""
    for _ in range(WAITER_TRIES):
        name = f"{prefix}-{os.getpid()}-{random.getrandbits(32):08x}"
        tmp = os.path.join(d, f".{name}.tmp")
        final = os.path.join(d, f"{name}.wait")
        try:
            fd = os.open(tmp, os.O_RDWR | os.O_CREAT | os.O_EXCL, 0o644)
        except FileExistsError:
            continue
        try:
            fcntl.flock(fd, fcntl.LOCK_EX)
            rec = {"pid": os.getpid(), "cwd": os.getcwd(), "since": _stamp(), "kind": kind, **(extra or {})}
            os.write(fd, (json.dumps(rec) + "\n").encode())
            os.rename(tmp, final)
            return fd, final
        except FileNotFoundError:
            os.close(fd)  # a reaper took the .tmp before this flock: retry with a new name
            continue
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            os.close(fd)
            raise
    return None, None


def _drop_waiter(fd, path):
    if path:
        try:
            os.unlink(path)
        except OSError:
            pass
    if fd is not None:
        try:
            os.close(fd)
        except OSError:
            pass


# ---- the line: ordinary waiters in arrival order (p34-1, contract 5) -------------------------------------------

def _parse_record(raw):
    """A record's JSON object from its bytes, or None when it holds none."""
    try:
        rec = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return None
    return rec if isinstance(rec, dict) else None


def _probe_entry(path):
    """(st, raw) of a live line entry, both from the inode its name points to at this moment: st its fd's fstat (the
    mtime is its heartbeat), raw its record read by pread on that same fd. None when the name is gone, no longer names
    that inode by the time it is checked (dropped or replaced: the next scan reads the new one), or is stale: nobody
    holds its flock, and then it is unlinked (the inode re-checked against the path first, as _reap_one does)."""
    try:
        fd = os.open(path, os.O_RDONLY)
    except OSError:
        return None
    try:
        if _flock_nb(fd):
            try:
                st, cur = os.fstat(fd), os.stat(path)
                if (st.st_dev, st.st_ino) == (cur.st_dev, cur.st_ino):
                    os.unlink(path)
            except OSError:
                pass
            return None
        st = os.fstat(fd)
        cur = os.stat(path)
        if (cur.st_dev, cur.st_ino) != (st.st_dev, st.st_ino):
            return None
        return st, os.pread(fd, 65536, 0)
    except OSError:
        return None
    finally:
        os.close(fd)


def _line_key(entry):
    """An entry's place in the line: by (seq, name), an unreadable record (no integer seq) first."""
    seq = entry.get("seq")
    if isinstance(seq, bool) or not isinstance(seq, int):
        return (0, 0, entry["name"])
    return (1, seq, entry["name"])


def _scan_queue(d):
    """The line: each live `queue-*.wait` entry as {its record…, name, asleep}, in line order (_line_key), each read by
    _probe_entry, which reaps a stale one; a stale `.queue-*.tmp` is reaped too, and a live one (a registration under
    way) is not yet in line. An entry is asleep when its mtime is older than max(QUEUE_FRESH_MIN, QUEUE_FRESH_POLLS *
    its record's poll, DEFAULT_POLL when that is no positive finite number)."""
    line = []
    try:
        names = os.listdir(d)
    except OSError:
        return line
    for name in sorted(names):
        path = os.path.join(d, name)
        if name.startswith("queue-") and name.endswith(".wait"):
            got = _probe_entry(path)
            if got is None:
                continue
            st, raw = got
            entry = _parse_record(raw) or {"pid": None, "cwd": None, "since": None, "kind": None}
            poll = entry.get("poll")
            if isinstance(poll, bool) or not isinstance(poll, (int, float)) or not 0 < poll < float("inf"):
                poll = DEFAULT_POLL
            entry["name"] = name
            entry["asleep"] = time.time() - st.st_mtime > max(QUEUE_FRESH_MIN, QUEUE_FRESH_POLLS * poll)
            line.append(entry)
        elif name.startswith(".queue-") and name.endswith(".tmp"):
            _probe_entry(path)
    line.sort(key=_line_key)
    return line


def _ahead_in_line(line, place):
    """How many awake entries are ahead in line of `place` (this waiter's own _line_key), or every awake one when it has
    no place yet (its first try, or a registration that lost its races)."""
    return sum(1 for e in line if not e["asleep"] and (place is None or _line_key(e) < place))


def _join_line(d, kind, base):
    """(fd, path, place) of this waiter's own line entry, joined after its first miss: `queue-<pid>-<rand>.wait`, held
    LOCK_EX, its record's seq (time.time_ns()) its place and poll (its poll base) the asleep rule's clock. A
    registration that loses WAITER_TRIES races, or cannot be written, waits unregistered (None, None, None) with a
    WARN."""
    seq = time.time_ns()
    try:
        fd, path = _register_waiter(d, kind, prefix="queue", extra={"seq": seq, "poll": base})
        why = f"lost {WAITER_TRIES} races"
    except OSError as e:
        fd = path = None
        why = e.strerror or str(e)
    if fd is None:
        print(f"verify-slot: WARN {d}: could not join the line ({why}); waiting unregistered", file=sys.stderr)
        return None, None, None
    return fd, path, (1, seq, os.path.basename(path))


def _rewait(d, kind):
    """(fd, path) of a priority acquirer's waiter file registered again after the restart hold (contract 5 and contract
    7, p39-7), or (None, None): one that loses WAITER_TRIES races, or cannot be written (an OSError), waits unregistered
    with a WARN, never a SlotDirError (only the registration at entry raises one). A stop's own exception passes
    through, as _register_waiter re-raises it."""
    try:
        fd, path = _register_waiter(d, kind)
        why = f"lost {WAITER_TRIES} races"
    except OSError as e:
        fd = path = None
        why = e.strerror or str(e)
    if fd is None:
        print(f"verify-slot: WARN {d}: could not register a waiter again ({why}); waiting unregistered",
              file=sys.stderr)
        return None, None
    return fd, path


# ---- slots ----------------------------------------------------------------------------------------------------

class Slot:
    """One held verify slot. `.index` is 0-based (slot-<index>.lock); `.waited` the seconds acquire() waited;
    `.queued` whether it missed at least once."""

    def __init__(self, index, fd, waited, path, queued=False):
        self.index = index
        self.fd = fd
        self.waited = waited
        self.path = path
        self.queued = queued  # True when acquire() missed at least once (a waiting line was due)

    def release(self):
        """Close this fd. Never LOCK_UN: a guard sharing the description keeps the slot until it exits."""
        if self.fd is not None:
            try:
                os.close(self.fd)
            except OSError:
                pass
            self.fd = None


def write_holder(slot, rec):
    """Write the holder record into the slot's lock file (through the held fd)."""
    if slot is None or slot.fd is None:
        return
    data = (json.dumps(rec) + "\n").encode()
    os.ftruncate(slot.fd, 0)
    os.pwrite(slot.fd, data, 0)


def _describe(rec):
    if not isinstance(rec, dict):
        return "an unreadable holder record"
    return f"pid {rec.get('pid')} in {rec.get('cwd')} since {rec.get('since')}"


def held_by(slots, where=None):
    """One line naming the holders of the held slots among the first `slots` ("" when none reads held)."""
    try:
        d = where or slots_dir()
    except SlotDirError:
        return ""
    out = []
    for k in range(slots):
        state, holder = _probe(d, k)
        if state == "held":
            out.append(_describe(holder))
    return "; ".join(out)


def _probe(d, k):
    """(state, holder) of slot k without creating it. A free slot is held for microseconds by the probe."""
    path = _slot_path(d, k)
    try:
        fd = os.open(path, os.O_RDONLY)
    except FileNotFoundError:
        return "free", None
    except OSError:
        return "free", None
    try:
        if _flock_nb(fd):
            return "free", None
        return "held", _read_json(path)
    finally:
        os.close(fd)


def _open_slot(d, k):
    try:
        return os.open(_slot_path(d, k), os.O_RDWR | os.O_CREAT, 0o644)
    except OSError as e:
        raise SlotDirError(f"{d}: {e.strerror or e}")


_CAPACITY_MOD = None


class _stops_held:
    """SIGNALS held across a Capacity reading (_capacity_reading, _suite_stop). capacity.py's read() and suite_stop()
    catch any exception, and so do their callers here, so a stop's handler raising inside one (`run`'s _on_signal, or
    lead-integrate.py verify's own, both raising an Exception) would be swallowed: the reading would read None and a
    running suite would run on, holding its slot. A stop that lands meanwhile is held and delivered as the block ends,
    outside the reading's except, so its handler still raises to the caller (as Guarded's spawn window holds it).
    Where pthread_sigmask is missing it holds nothing."""

    def __enter__(self):
        try:
            self.mask = signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
        except (AttributeError, OSError, ValueError):
            self.mask = None
        return self

    def __exit__(self, *_exc):
        if self.mask is not None:
            signal.pthread_sigmask(signal.SIG_SETMASK, self.mask)   # a held stop is delivered, and raises, here
        return False


def _capacity_reading():
    """capacity.py's read() now (contract 10 and the Capacity stop, contract 7), or None when capacity.py (beside
    SCRIPT, loaded once) will not load or its read fails. Never raises, but a stop that lands meanwhile is held across
    the read and raised as it ends (_stops_held), never swallowed."""
    global _CAPACITY_MOD
    with _stops_held():
        try:
            if _CAPACITY_MOD is None:
                import importlib.util
                spec = importlib.util.spec_from_file_location(
                    "thread_capacity", os.path.join(os.path.dirname(SCRIPT), "capacity.py"))
                mod = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(mod)
                _CAPACITY_MOD = mod
            reading = _CAPACITY_MOD.read(datetime.now().astimezone())
            return reading if isinstance(reading, dict) else None
        except Exception:  # noqa: BLE001 — a reading that fails reads as none: no lowering, no stop
            return None


def _capacity_slots(slots, reading):
    """min(slots, C) for a fresh reading (contract 10), else slots: any ill-shaped reading reads slots. Its except
    names only what a reading's shape can raise, so a stop's handler raising here passes through."""
    try:
        if reading is not None and reading["file"] == "fresh":
            return min(slots, max(1, int(reading["capacity"])))
    except (KeyError, TypeError, ValueError, OverflowError):   # it only ever lowers the configured slots
        pass
    return slots


def _suite_stop(reading):
    """capacity.py's suite_stop(reading): the Capacity stop's label (a non-empty str), else None. Never raises, but a
    stop that lands meanwhile is held across the call and raised as it ends (_stops_held), never swallowed."""
    if reading is None:
        return None
    with _stops_held():
        try:
            label = _CAPACITY_MOD.suite_stop(reading)
        except Exception:  # noqa: BLE001 — a capacity.py with no suite_stop, or one that raises, stops nothing
            return None
    return label if isinstance(label, str) and label else None


def _restart_hold(reading):
    """The restart hold's label (contract 7, p39-7), `memory: <warning|critical>, after a capacity stop`, from
    capacity.py's restart_hold(reading), else None: it follows Strain ("memory" in `signals.freeze` while
    `signals.fault` is present, ADR 0083 d2; else the raw level). Never raises (a capacity.py with no restart_hold, or
    one that raises, holds nothing), but a stop that lands meanwhile is held across the call and raised as it ends
    (_stops_held), never swallowed."""
    if reading is None:
        return None
    with _stops_held():
        try:
            word = _CAPACITY_MOD.restart_hold(reading)
        except Exception:  # noqa: BLE001 — a capacity.py with no restart_hold, or one that raises, holds nothing
            return None
    return f"memory: {word}, after a capacity stop" if isinstance(word, str) and word else None


def capacity_stop(reading=None):
    """The Capacity stop (contract 7): None, or its label (`memory: critical` while memory is Strain, or `capacity:
    stop_suites` when Chorus saw thermal trapping notifyutil did not, or memory is a Mac fault, ADR 0083 d2) while a
    fresh capacity.json's `signals.stop_suites` is JSON true. With no `reading` it reads the file itself. Fails open: a
    missing, stale or unreadable file, any other value of the flag, or a capacity.py that will not load is None."""
    return _suite_stop(reading if reading is not None else _capacity_reading())


def hold_why(h):
    """A hold's words (contract 7): `heat: <name>` for a heat level (an int), the Capacity stop's label (a str) as it
    is."""
    return h if isinstance(h, str) else f"heat: {heat_name(h)}"


def stop_words(h):
    """A stop's words (contract 7): `heat stop (<name>)` for a heat level, `capacity stop (<label>)` for the Capacity's."""
    return f"capacity stop ({h})" if isinstance(h, str) else f"heat stop ({heat_name(h)})"


def while_words(h, hot="the Mac was hot"):
    """What held a run that ended with no verdict (contract 7): `<hot> (heat: <name>)` for a heat level, `the Capacity
    stopped suites (<label>)` for the Capacity's."""
    return f"the Capacity stopped suites ({h})" if isinstance(h, str) else f"{hot} ({hold_why(h)})"


def _until_words(h):
    """When a stopped suite restarts (contract 7): once the Mac cools, or, for a Capacity stop, once it clears and
    memory falls below warning (the restart hold, p39-7)."""
    if isinstance(h, str):
        return "once the Capacity stop clears and memory falls below warning"
    return "once the Mac cools"


def acquire(slots, max_wait=None, where=None, poll=None, on_wait=None, priority=False, kind="run", why=None,
            head_age=HEAD_AGE, restart=None):
    """Wait for one of `slots` verify slots: a Slot, or None when max_wait seconds pass first (0: one try, which takes
    a free slot only when no awake run is ahead in line).

    on_wait(msg) gets `waiting for one of N verify slots (…)` at the first miss and every REMIND_EVERY seconds.
    A priority acquirer registers a waiter file while it waits; a non-priority one joins the line after its first miss
    (contract 5) and takes a slot only when it can hold (live Integration waiters + awake runs ahead of it in line + 1)
    at once, or one once it has been at the head of the line for head_age. head_age (HEAD_AGE, 900 s) is the age
    bound: from the first poll with no awake run ahead (its unregistered first try included; an entry ahead that wakes
    resets it, and heat holds count), the head then needs one free slot and polls at the priority cadence, keeping its
    line entry and writing no waiter file; on_wait gets `at the head of the line for <head_age>s: now waiting beside
    the Integration waiters` at the poll where it ages, before that poll's try, and its later waiting lines name only
    the holders. SlotDirError when the dir is unusable (checked before any heat reading).
    The Heat hold (contract 7): each poll reads heat_level() first; at HEAT_HOLD or worse it tries no slot (a miss),
    and on_wait gets `waiting (heat: <name>)`, said at the first miss, whenever the holding reason changes (another
    heat name, or a switch between heat and slots) and every REMIND_EVERY seconds. Below HEAT_HOLD it reads
    capacity.json once (_capacity_reading), and the Capacity stop holds the poll the same way (capacity_stop: no slot
    tried, no line reaped, `waiting (<label>)`, e.g. `waiting (memory: critical)`). `why`, a dict the caller keeps,
    gets "heat": the hold of each poll held, the level (an int) for the heat or the label (a str) for the Capacity
    stop (hold_why() renders either), else None. max_wait bounds the whole wait, holds included.
    The restart hold (contract 7, p39-7): `restart` is the hold of the stop that put this caller back in line, and only
    a Capacity stop's label (a non-empty str) arms it; None (a fresh suite) or a heat level (an int) arms nothing.
    Armed, each poll the heat and the Capacity stop leave free reads _restart_hold() from the same reading and is held
    while it gives a label (`waiting (memory: warning, after a capacity stop)`, kept in `why` as the stop's is). Such
    a poll holds no place in line: before its waiting line it drops its line entry (and its place, so it joins again
    at the back, after its next miss) or, for a priority acquirer, its waiter file, and restarts the head-age clock; at
    the first poll the hold leaves free a priority acquirer registers its waiter file again before that poll's try
    (_rewait: lost races or an OSError wait unregistered with a WARN, never a SlotDirError).
    The Capacity (contract 10): each poll that is not held reads eff = min(slots, C) (_capacity_slots) from that same
    reading, scans every slot, and takes one only while eff - (the slots held) >= need."""
    if not isinstance(slots, int) or isinstance(slots, bool) or slots < 1:
        raise ValueError(f"slots must be an integer >= 1, got {slots!r}")
    d = where or slots_dir()
    try:
        os.makedirs(d, exist_ok=True)
    except OSError as e:
        raise SlotDirError(f"{d}: {e.strerror or e}")
    if not os.path.isdir(d):
        raise SlotDirError(f"{d}: not a directory")
    base = poll if poll is not None and poll > 0 else _poll_base()
    start = time.monotonic()
    told = told_reason = None
    wfd = wpath = None
    qfd = qpath = place = None   # a non-priority waiter's own line entry and its place (p34-1), after its first miss
    joined = False
    head_since, aged = None, False   # the age bound: since when it has been the head; whether it has aged
    armed = isinstance(restart, str) and bool(restart)   # the restart hold (p39-7): only after a Capacity stop
    rejoin = False   # a priority acquirer whose waiter file a restart-held poll dropped: it registers again
    try:
        if priority:
            try:
                wfd, wpath = _register_waiter(d, kind)
            except OSError as e:
                raise SlotDirError(f"{d}: {e.strerror or e}")
            if wfd is None:
                print(f"verify-slot: WARN {d}: could not register a waiter after {WAITER_TRIES} tries; "
                      "waiting unregistered", file=sys.stderr)
        missed = False
        while True:
            if qfd is not None:
                try:
                    os.utime(qfd)   # the heartbeat (contract 5): every poll, hot or not
                except OSError:
                    pass
            level = heat_level()
            # The heat first; below heavy, one capacity.json reading gives both the Capacity stop and eff.
            reading = None if level >= HEAT_HOLD else _capacity_reading()
            hold = level if level >= HEAT_HOLD else _suite_stop(reading)
            # The restart hold (p39-7): a poll the heat and the stop leave free, after a Capacity stop, at warning or
            # worse. It holds no place in line, so a fresh suite never waits behind a run only its own stop holds.
            rheld = False
            if hold is None and armed:
                hold = _restart_hold(reading)
                rheld = hold is not None
            if rheld:
                _drop_waiter(qfd, qpath)
                qfd = qpath = place = None
                joined = False
                _drop_waiter(wfd, wpath)
                wfd = wpath = None
                rejoin = priority
                head_since, aged = None, False
            elif rejoin:
                rejoin = False
                wfd, wpath = _rewait(d, kind)   # back at the back, before this poll's try, as at entry
            hot = hold is not None
            if why is not None:
                why["heat"] = hold
            ahead = inline = 0
            got, held = [], []
            eff = slots
            if not hot:
                eff = _capacity_slots(slots, reading)
                live = _scan_waiters(d)
                if priority:
                    need = 1
                else:
                    ahead = len(live)
                    inline = _ahead_in_line(_scan_queue(d), place)
                    if inline:
                        head_since = None   # an entry ahead (a sleeper that woke included) resets the clock
                    elif head_since is None:
                        head_since = time.monotonic()
                    was, aged = aged, head_since is not None and time.monotonic() - head_since >= head_age
                    if aged and not was and on_wait is not None:
                        on_wait(f"at the head of the line for {head_age:.0f}s: now waiting beside the Integration "
                                "waiters")
                    need = 1 if aged else ahead + inline + 1
                try:
                    for k in range(slots):
                        fd = _open_slot(d, k)
                        try:
                            took = _flock_nb(fd)
                        except OSError as e:
                            os.close(fd)
                            raise SlotDirError(f"{d}: {e.strerror or e}")
                        if took and len(got) < need:
                            got.append((k, fd))
                        else:   # past `need` a free slot is only counted (contract 10), never kept
                            os.close(fd)
                            if not took:
                                held.append(k)
                    if len(got) >= need and eff - len(held) >= need:
                        k, fd = got.pop(0)
                        os.ftruncate(fd, 0)
                        return Slot(k, fd, time.monotonic() - start, _slot_path(d, k), missed)
                finally:
                    for _, fd in got:
                        os.close(fd)
            missed = True
            now = time.monotonic()
            if max_wait is not None and now - start >= max_wait:
                return None
            if not priority and not joined and not rheld:
                joined = True
                qfd, qpath, place = _join_line(d, kind, base)
            reason = hold_why(hold) if hot else "slots"
            if on_wait is not None and (told is None or reason != told_reason or now - told >= REMIND_EVERY):
                if hot:
                    on_wait(f"waiting ({reason})")
                else:
                    names = "; ".join(_describe(_read_json(_slot_path(d, k))) for k in held)
                    held_why = [f"held by {names}"] if names else []
                    if ahead and not aged:   # an aged head waits beside them: only the holders are named
                        held_why.append(f"{ahead} Integration waiter(s) ahead")
                    if inline:
                        held_why.append(f"{inline} run(s) ahead in line")
                    if eff < slots:
                        held_why.append(f"the Capacity allows {eff}")
                    on_wait(f"waiting for one of {slots} verify slots ({'; '.join(held_why) or 'none free'})")
                told, told_reason = now, reason
            step = base + random.uniform(0, base / 2) if priority or aged else 2 * base + random.uniform(0, base)
            if max_wait is not None:
                step = min(step, max(0.0, max_wait - (now - start)))
            time.sleep(step)
    finally:
        _drop_waiter(wfd, wpath)
        _drop_waiter(qfd, qpath)


# ---- the guard --------------------------------------------------------------------------------------------------

def kill_group(pgid, grace=KILL_GRACE):
    """TERM the group, up to `grace` s for it to empty, KILL it, then poll until it is gone (ESRCH, or EPERM: a
    zombie-only group) for up to REAP_WAIT s. True when it is gone."""
    def gone():
        try:
            os.killpg(pgid, 0)
            return False
        except (ProcessLookupError, PermissionError):
            return True
    if not pgid or gone():
        return True
    try:
        os.killpg(pgid, signal.SIGTERM)
    except (ProcessLookupError, PermissionError):
        return True
    end = time.monotonic() + grace
    while time.monotonic() < end:
        if gone():
            return True
        time.sleep(0.1)
    try:
        os.killpg(pgid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        return True
    end = time.monotonic() + REAP_WAIT
    while time.monotonic() < end:
        if gone():
            return True
        time.sleep(0.1)
    return gone()


class Guarded:
    """CMD under a guard (`_guard`, its own session). `.pid` is the guard's pid; `.group` the command's pgid, or
    None when the guard died before reporting it. `hold` is a Slot whose fd the guard inherits (its own reference
    to the lock), and with it held the command sees HELD_ENV=1 (the marker, contract 3). Signals TERM/INT/HUP are held
    across the spawn (the child starts with the caller's mask), and on_spawn(self) runs inside that window, so a caller
    that records the handle there never loses it. wait() waits; watch() waits under the Heat hold's stop (contract
    7)."""

    def __init__(self, argv, hold=None, on_spawn=None, **popen_kw):
        self.group = None
        self.proc = None
        self._death = None
        self.heat = None   # the hold a stop read (watch): the heat level, or the Capacity stop's label
        death_r, death_w = os.pipe()
        rep_r, rep_w = os.pipe()
        fds = [death_r, rep_w]
        if hold is not None and hold.fd is not None:
            fds.append(hold.fd)
            # The marker (p34-1): the guard's environment, which the command inherits, gains HELD_ENV. A new dict, so a
            # caller's env is never mutated; every Guarded caller (cmd_run, _run_recorded, lead-integrate.py's
            # _run_guarded) gets it here, on each heat-stop restart too.
            base = os.environ if popen_kw.get("env") is None else popen_kw["env"]
            popen_kw["env"] = {**base, HELD_ENV: "1"}
        # Isolated (-I): the guard ignores PYTHONPATH, PYTHONHOME and the user site (it imports only the stdlib), and
        # its own environment, which the command inherits, is left as the caller's.
        cmd = [sys.executable or "python3", "-I", SCRIPT, "_guard", str(death_r), str(rep_w), "--", *argv]
        mask = signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
        try:
            try:
                self.proc = subprocess.Popen(cmd, start_new_session=True, pass_fds=tuple(fds),
                                             preexec_fn=lambda: signal.pthread_sigmask(signal.SIG_SETMASK, mask),
                                             **popen_kw)
            except BaseException:
                for fd in (death_r, death_w, rep_r, rep_w):
                    os.close(fd)
                raise
            self.pid = self.proc.pid
            self._death = death_w
            os.close(death_r)
            os.close(rep_w)
            if on_spawn is not None:
                on_spawn(self)
        finally:
            signal.pthread_sigmask(signal.SIG_SETMASK, mask)
        try:
            buf = b""
            while True:
                chunk = os.read(rep_r, 64)
                if not chunk:
                    break
                buf += chunk
        finally:
            os.close(rep_r)
        try:
            self.group = int(buf.decode().strip()) or None
        except ValueError:
            self.group = None

    def done(self):
        return self.proc.poll() is not None

    def close(self):
        """Close the death fd (idempotent): the guard then ends the command's group."""
        if self._death is not None:
            try:
                os.close(self._death)
            except OSError:
                pass
            self._death = None

    def _after(self, rc):
        if rc < 0:  # the guard itself died by a signal: the command may still run, so end its group here
            if self.group:
                kill_group(self.group, KILL_GRACE)
            return 128 - rc
        return rc

    def wait(self, timeout=None):
        """The command's rc once the guard exits (128+n for a signal), or None when `timeout` passes first."""
        try:
            rc = self.proc.wait(timeout)
        except subprocess.TimeoutExpired:
            return None
        self.close()
        return self._after(rc)

    def watch(self, timeout=None, heat=True):
        """wait(timeout) under the Heat hold's stop (contract 7): the command's rc exactly as wait() gives it, None when
        `timeout` passes first (nothing stopped), or HEAT_STOPPED once it stopped the suite. Every HEAT_POLL_FACTOR *
        the poll base it reads heat_level(); at HEAT_STOP or worse it first gives the guard HEAT_SETTLE to exit by
        itself (a command that already ended: the guard reaps its child within one GUARD_POLL), and keeps that rc,
        never calling stop(); only a guard still there is stopped (stop(): TERM, KILL_GRACE, KILL, reaped), with the
        level kept in `.heat`. Heavy never stops a suite. Below HEAT_STOP it reads capacity_stop() at the same tick: a
        label stops the suite the same way, the label kept in `.heat` (the heat is read first, so trapping is always a
        heat stop). heat=False is exactly wait(timeout)."""
        if not heat:
            return self.wait(timeout)
        end = None if timeout is None else time.monotonic() + max(0.0, timeout)
        while True:
            step = HEAT_POLL_FACTOR * _poll_base()
            if end is not None:
                step = min(step, max(0.0, end - time.monotonic()))
            try:
                rc = self.proc.wait(step)
            except subprocess.TimeoutExpired:
                if end is not None and time.monotonic() >= end:
                    return None
                hold = _stop_reading()
                if hold is None:
                    continue
                try:
                    rc = self.proc.wait(HEAT_SETTLE)
                except subprocess.TimeoutExpired:
                    self.heat = hold
                    self.stop()
                    return HEAT_STOPPED
            self.close()
            return self._after(rc)

    def stop(self):
        """Close the death fd, then wait for the guard (bounded); a guard still there is SIGKILLed and the
        group with it. Returns the guard's rc."""
        self.close()
        try:
            rc = self.proc.wait(KILL_GRACE + REAP_WAIT + 5)
        except subprocess.TimeoutExpired:
            try:
                self.proc.kill()
            except OSError:
                pass
            try:
                self.proc.wait(5)
            except subprocess.TimeoutExpired:
                pass
            if self.group:
                try:
                    os.killpg(self.group, signal.SIGKILL)
                except (ProcessLookupError, PermissionError):
                    pass
            return 128 + signal.SIGKILL
        return self._after(rc)


def _stop_reading():
    """A running slotted suite's stop reading (contract 7): the heat level at HEAT_STOP or worse, else the Capacity
    stop's label, else None. The heat is read first, so at trapping the heat stop wins."""
    level = heat_level()
    return level if level >= HEAT_STOP else capacity_stop()


def _guard(death_fd, report_fd, argv):
    """The guard process: run argv in its own session; end its group on EOF of death_fd or a TERM/INT/HUP."""
    for s in SIGNALS:
        signal.signal(s, _on_signal)
    mask = signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
    try:
        child = subprocess.Popen(argv, start_new_session=True, close_fds=True,
                                 preexec_fn=lambda: signal.pthread_sigmask(signal.SIG_SETMASK, mask))
    except (OSError, subprocess.SubprocessError) as e:
        signal.pthread_sigmask(signal.SIG_SETMASK, mask)
        print(f"verify-slot: cannot run {argv[0]}: {getattr(e, 'strerror', None) or e}", file=sys.stderr)
        os.close(report_fd)
        return 127
    rc = None
    try:
        # A signal held across the spawn is acted on here, once `child` is recorded.
        signal.pthread_sigmask(signal.SIG_SETMASK, mask)
        try:
            os.write(report_fd, f"{child.pid}\n".encode())
        finally:
            os.close(report_fd)
        while True:
            if child.poll() is not None:
                return 128 - child.returncode if child.returncode < 0 else child.returncode
            ready, _, _ = select.select([death_fd], [], [], GUARD_POLL)
            if ready and not os.read(death_fd, 64):
                rc = 128 + signal.SIGTERM
                break
    except _Signalled as s:
        rc = 128 + s.signum
    except OSError:
        rc = 128 + signal.SIGTERM
    for s in SIGNALS:
        signal.signal(s, signal.SIG_IGN)
    _end(child)
    return rc


def _end(child):
    """killpg(TERM); up to KILL_GRACE for the command to exit; killpg(KILL); reap the command (REAP_WAIT)."""
    try:
        os.killpg(child.pid, signal.SIGTERM)
    except (ProcessLookupError, PermissionError):
        pass
    end = time.monotonic() + KILL_GRACE
    while time.monotonic() < end and child.poll() is None:
        time.sleep(0.1)
    try:
        os.killpg(child.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass
    try:
        child.wait(REAP_WAIT)
    except subprocess.TimeoutExpired:
        pass


# ---- CLI ---------------------------------------------------------------------------------------------------------

USAGE = ("usage: verify-slot.py run [--slots N] [--priority] [--slot-wait S] -- CMD… | wait --log FILE [--pid P] "
         "[--for S] | status [--slots N]")


class _Usage(Exception):
    pass


def _digits(v):
    """A flag's integer value, written in ASCII digits only, else None (p32-1). int() alone also takes a sign (`+5`),
    an underscore (`1_000`), surrounding whitespace and non-ASCII digits, none of which the usage contract allows."""
    if not isinstance(v, str) or not v.isascii() or not v.isdigit():
        return None
    return int(v, 10)


def _positive_int(v):
    n = _digits(v)
    if n is None or n < 1:
        raise _Usage(f"--slots must be an integer >= 1, got {v!r}")
    return n


def _slot_wait_arg(v):
    """`run --slot-wait S` (p32-1): an integer >= 0 in seconds (0: one try, which takes a free slot only when no awake
    run is ahead in line), in ASCII digits only; else usage."""
    n = _digits(v)
    if n is None:
        raise _Usage(f"run: --slot-wait must be an integer >= 0 (seconds), got {v!r}")
    return n


def _parse_run(argv):
    slots, prio, wait, i = None, False, RUN_SLOT_WAIT, 0
    while i < len(argv):
        a = argv[i]
        if a == "--":
            cmd = argv[i + 1:]
            if not cmd:
                raise _Usage("run: no command after --")
            return slots, prio, cmd, wait   # slots None: rollouts.toml's (configured_slots(), inside run's handlers)
        if a == "--slots":
            if i + 1 >= len(argv):
                raise _Usage("run: --slots needs a value")
            slots = _positive_int(argv[i + 1])
            i += 2
            continue
        if a.startswith("--slots="):
            slots = _positive_int(a[len("--slots="):])
            i += 1
            continue
        if a == "--priority":
            prio = True
            i += 1
            continue
        if a == "--slot-wait":
            if i + 1 >= len(argv):
                raise _Usage("run: --slot-wait needs a value")
            wait = _slot_wait_arg(argv[i + 1])
            i += 2
            continue
        if a.startswith("--slot-wait="):
            wait = _slot_wait_arg(a[len("--slot-wait="):])
            i += 1
            continue
        raise _Usage(f"run: unknown argument {a!r}")
    raise _Usage("run: no -- before the command")


RECONCILE_PY = os.path.join(os.path.dirname(SCRIPT), "reconcile-rollout.py")
WORKTREES = (".claude", "worktrees")
CAPTURE_TAIL = 16 * 1024 * 1024   # the bytes of an agent suite's output its failing names are read from
SELECTION_HEAD = 1024 * 1024      # the bytes of an agent suite's output its `== selection:` line is read from (p64-8)
DRAIN_FOR = 1.0                   # seconds the pump drains what is ready once the guard exits; never waits for EOF


def _load_reconcile():
    """reconcile-rollout.py, loaded only for a suite in a task tree (step-boundary.py's _load_reconcile pattern)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("reconcile_rollout", RECONCILE_PY)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _suite_owner():
    """The task an agent's suite is for (contract item 8), or None: the last `/.claude/worktrees/<slug>` of the real cwd
    names the task, and its note in reconcile-rollout.py's DEFAULT_TASKS_DIR names the rollout (`rollout:`). Silent:
    any failure is no owner."""
    try:
        parts = os.path.realpath(os.getcwd()).split(os.sep)
        at = [i for i in range(len(parts) - 2) if tuple(parts[i:i + 2]) == WORKTREES and parts[i + 2]]
        if not at:
            return None
        i = at[-1]
        slug, tree = parts[i + 2], os.sep.join(parts[:i + 3])
        rr = _load_reconcile()
        note = rr.DEFAULT_TASKS_DIR / f"{slug}.md"
        if not note.is_file():
            return None
        rollout = rr._note_rollout(rr.Note(note))
        if not rollout:
            return None
        return {"rr": rr, "rollout": rollout, "task": slug, "tree": tree, "tasks_dir": rr.DEFAULT_TASKS_DIR}
    except Exception:
        return None


def _say(msg):
    print(f"verify-slot: {msg}", file=sys.stderr, flush=True)


def _default_slots():
    """`run`'s count when no --slots is given (p34-1): configured_slots() with the caller's stop passed through (run
    calls it inside its handlers, before its slot wait starts), and a WARN on stderr when it falls back."""
    n, _source, warn = configured_slots(reraise=(_Signalled,))
    if warn:
        _say(f"WARN {warn}; using the built-in {n} verify slots")
    return n


def _acquire_within(slots, prio, why, wait, t_end, first, restart=None):
    """acquire() under `run`'s one slot-wait deadline (p32-1; lead-integrate.py verify's rule): the first pass always
    tries, with max_wait=wait (0: one try, which takes a free slot only when no awake run is ahead in line); a re-queue
    after a heat stop tries only while time is left before t_end, and with no time left makes no try at all (no
    waiting line). `restart` is the hold of the stop that put it back in line (acquire()'s: a Capacity stop's label
    arms the restart hold). A Slot, or None when none came in time; a SlotDirError passes through."""
    left = wait if first else t_end - time.monotonic()
    if not first and left <= 0:
        return None
    return acquire(slots, max_wait=max(0.0, left), priority=prio, kind="run", why=why, on_wait=_say, restart=restart)


def _no_slot(wait, why, stopped):
    """A slot wait that ran out (p32-1): its no-verdict line, naming the hold (the heat, or the Capacity stop) that held
    its last poll, else its last stop's; HEAT_EXIT, no verdict and never red."""
    h = why["heat"] if why["heat"] is not None else stopped
    held = f" ({hold_why(h)})" if h is not None else ""
    _say(f"no verdict: no verify slot within {wait}s{held}; exit {HEAT_EXIT}")
    return HEAT_EXIT


def cmd_run(argv):
    slots, prio, cmd, wait = _parse_run(argv)
    owner = _suite_owner()
    if owner is not None:
        return _run_recorded(slots, prio, cmd, owner, wait)
    for s in SIGNALS:
        signal.signal(s, _on_signal)
    box = {"g": None}
    why = {"heat": None}   # acquire's: the hold of the last poll (a heat level, or the Capacity stop's label), or None
    stopped = None         # the hold of the last stop (the heat level, or the Capacity stop's label)
    slot = None
    rc = None
    try:
        if slots is None:
            slots = _default_slots()   # inside the handlers: a stop here is 76, before the slot wait's deadline starts
        # The Heat hold (contract 7): a heat stop releases the slot and goes back in line, at the back, to restart the
        # command from the beginning once the Mac cools. Only the last run's rc is the exit. One slot-wait deadline
        # bounds every pass's wait (p32-1): once it runs out, no verdict (76).
        t_end, first = time.monotonic() + wait, True
        while True:
            try:
                slot = _acquire_within(slots, prio, why, wait, t_end, first, restart=stopped)
            except SlotDirError as e:
                _say(f"WARN {e}; running unslotted")
                slot = None
            else:
                if slot is None:
                    rc = _no_slot(wait, why, stopped)
                    break
            first = False
            if slot is not None and slot.queued:
                _say(f"slot {slot.index + 1} of {slots} after {slot.waited:.0f}s")
            t0 = time.monotonic()
            g = Guarded(cmd, hold=slot, on_spawn=lambda x: box.__setitem__("g", x))
            if slot is not None:
                write_holder(slot, {"pid": os.getpid(), "guard": g.pid, "group": g.group, "cwd": os.getcwd(),
                                    "since": _stamp(), "kind": "run"})
            # Unslotted (a SlotDirError) there is no heat watch, so that run is the last.
            rc = g.watch(heat=slot is not None)
            if rc is not HEAT_STOPPED:
                break
            slot.release()
            slot = None
            box["g"] = None
            stopped = g.heat
            _say(f"{stop_words(stopped)}: ended the suite after {time.monotonic() - t0:.0f}s; no verdict, never red: "
                 f"back in line to restart from the beginning {_until_words(stopped)}")
    except _Signalled as s:
        for sig in SIGNALS:
            signal.signal(sig, signal.SIG_IGN)
        if box["g"] is not None:
            box["g"].stop()
            rc = 128 + s.signum
        elif why["heat"] is not None or stopped is not None:
            # Stopped while held for the heat or the Capacity stop, or back in line after a stop: no verdict, never red.
            h = why["heat"] if why["heat"] is not None else stopped
            _say(f"no verdict: stopped while {while_words(h)}; exit {HEAT_EXIT}")
            rc = HEAT_EXIT
        else:
            # Stopped before the guard spawned the suite (in the slot wait, or between the slot and the spawn): nothing
            # ran, so no verdict, never red (p32-1, contract 4). A stop once the suite is spawned stays 128+n.
            _say(f"no verdict: stopped before the suite started; exit {HEAT_EXIT}")
            rc = HEAT_EXIT
    except BaseException:
        # Close the death fd (the guard starts ending the suite) and re-raise without waiting: the guard's own
        # reference keeps the slot held until the suite is gone (contract 1).
        if box["g"] is not None:
            box["g"].close()
        raise
    finally:
        if slot is not None:
            slot.release()
    return rc


def _put(fd, data):
    """Write all of `data` to fd; a closed reader (EPIPE) or any other error drops the rest."""
    try:
        while data:
            data = data[os.write(fd, data):]
    except OSError:
        pass


def _pump(g, capture, heat=False):
    """Forward the guard's stdout and stderr, as they come, to fd 1 and fd 2, appending both to `capture`; once the guard
    exits, drain what is ready for at most DRAIN_FOR seconds, never waiting for EOF (a leftover background process may
    hold the pipes), close the pipes and return the command's rc as Guarded.wait does. With `heat`, the Heat hold's stop
    as Guarded.watch() (contract 7): while the guard runs it reads heat_level() every HEAT_POLL_FACTOR * the poll base;
    at HEAT_STOP or worse, or on the Capacity stop below it, it gives the guard HEAT_SETTLE to exit by itself (that rc is
    kept), else stops it, keeps the hold in `g.heat` and returns HEAT_STOPPED."""
    srcs = {g.proc.stdout.fileno(): 1, g.proc.stderr.fileno(): 2}
    until = None
    due = time.monotonic() + HEAT_POLL_FACTOR * _poll_base() if heat else None
    stopped = False
    while srcs:
        if until is None and g.proc.poll() is not None:
            until = time.monotonic() + DRAIN_FOR
        if until is None and due is not None and time.monotonic() >= due:
            due = time.monotonic() + HEAT_POLL_FACTOR * _poll_base()
            hold = _stop_reading()
            if hold is not None:
                try:
                    g.proc.wait(HEAT_SETTLE)
                except subprocess.TimeoutExpired:
                    g.heat = hold
                    g.stop()
                    stopped = True
                    break
                continue   # the guard ended by itself: drain, and its rc is the verdict
        ready, _, _ = select.select(list(srcs), [], [], 0 if until is not None else GUARD_POLL)
        for fd in ready:
            try:
                chunk = os.read(fd, 1 << 16)
            except OSError:
                chunk = b""
            if not chunk:
                del srcs[fd]
                continue
            _put(srcs[fd], chunk)
            try:
                capture.write(chunk)
            except OSError:
                pass
        if until is not None and (not ready or time.monotonic() >= until):
            break
    rc = None if stopped else g.proc.wait()
    for f in (g.proc.stdout, g.proc.stderr):
        try:
            f.close()
        except OSError:
            pass
    if stopped:
        return HEAT_STOPPED
    g.close()
    return g._after(rc)


def _failing_from(rr, capture):
    """The failing-test names in the last CAPTURE_TAIL bytes of an agent suite's captured output (reconcile-rollout.py
    _failing_ids, from the first line), or None when nothing could be read."""
    try:
        capture.flush()
        size = capture.seek(0, os.SEEK_END)
        capture.seek(max(0, size - CAPTURE_TAIL))
        return rr._failing_ids(capture.read().decode("utf-8", "replace").splitlines(), marker=None)
    except (OSError, ValueError):
        return None


def _selection_head(rr, capture):
    """The run's selection (reconcile-rollout.py _selection_from, from the first line) in the first SELECTION_HEAD bytes
    of an agent suite's captured output: tests/run.sh prints it before any suite's output, which the CAPTURE_TAIL read
    may start past. None when there is none or nothing could be read."""
    try:
        capture.flush()
        capture.seek(0)
        return rr._selection_from(capture.read(SELECTION_HEAD).decode("utf-8", "replace").splitlines(), marker=None)
    except (OSError, ValueError):
        return None


def _heat_run_ended(rr, owner, slot, suite, by, t0, written):
    """A heat-stopped run in a task tree (contract items 7 and 8): its slot released (a close), then, when its started
    line landed, its suite ended heat, no verdict and no rc, so the record never holds a slot. The caller holds stops
    across it."""
    slot.release()
    if written.get("started"):
        rr.suite_ended(owner["rollout"], owner["task"], suite, by, "agent", "heat", time.monotonic() - t0,
                       tasks_dir=owner["tasks_dir"])


def _run_recorded(slots, prio, cmd, owner, wait=RUN_SLOT_WAIT):
    """`run` for a suite in a task tree (contract item 8): the slotted run as cmd_run's, the Heat hold included, plus its
    suite-started and suite-ended lines in the rollout's Run record, and, unless fd 1 or fd 2 is a TTY, its output
    captured through a pump for the failing names. The tree's state is read before the slot wait; the load and the
    running count after it, so suite-started (that vault walk included) is written with the slot held, before the
    command starts. suite-ended is written once the slot is released, so its walk and the failing names never hold one;
    a run with a verdict (green, red, unrun) also records the run's selection from the capture's head and, on a clean
    tree, the tree's sha, so the weekly escape count joins it to its PR check (p64-8, ADR 0088 d5 and d6); a stop by
    signal skips the vault scan and the capture. A heat stop ends its run's suite heat, with stops held for the
    write, and the restart once the Mac cools is a suite of its own. Recording never changes the rc, nor swallows a
    stop: one in that walk, or after the started line and before the spawn, is no verdict (76, as cmd_run's), and the
    latter's suite ends stopped with no rc (the suite never ran). A slot wait that runs out (p32-1) writes no line."""
    rr = owner["rr"]
    for s in SIGNALS:
        signal.signal(s, _on_signal)
    box = {"g": None}
    why = {"heat": None}   # acquire's: the hold of the last poll (a heat level, or the Capacity stop's label), or None
    stopped = None         # the hold of the last stop (the heat level, or the Capacity stop's label)
    slot = capture = None
    rc = signalled = None
    unspawned = False      # a stop before the guard spawned the suite: its suite-ended carries no rc
    written, t0 = {}, None
    suite, by = rr.new_suite_id(), ("integration" if prio else "task")
    piped = not (os.isatty(1) or os.isatty(2))
    try:
        if slots is None:
            slots = _default_slots()   # inside the handlers, as cmd_run's: a stop here is 76 and writes no line
        state = rr.tree_state(owner["tree"])   # the agent's tree is still while it waits for a slot
        # The Heat hold (contract 7), as cmd_run's: a heat stop releases the slot and goes back in line, at the back, to
        # restart the command from the beginning once the Mac cools. Only the last run's rc is the exit. One slot-wait
        # deadline bounds every pass's wait (p32-1), as cmd_run's: once it runs out, no verdict (76) and no line.
        t_end, first = time.monotonic() + wait, True
        while True:
            try:
                slot = _acquire_within(slots, prio, why, wait, t_end, first, restart=stopped)
            except SlotDirError as e:
                _say(f"WARN {e}; running unslotted")
                slot = None
            else:
                if slot is None:
                    rc = _no_slot(wait, why, stopped)
                    break
            first = False
            if slot is not None and slot.queued:
                _say(f"slot {slot.index + 1} of {slots} after {slot.waited:.0f}s")
            t0 = time.monotonic()   # before the write: a stop delivered as it ends still gets its end line
            rr.suite_started(owner["rollout"], owner["task"], suite, by, "agent", state, tasks_dir=owner["tasks_dir"],
                             waited=slot.waited if slot is not None else None, reraise=(_Signalled,), written=written)
            if piped:
                import tempfile
                capture = tempfile.TemporaryFile()
            g = Guarded(cmd, hold=slot, on_spawn=lambda x: box.__setitem__("g", x),
                        **({"stdout": subprocess.PIPE, "stderr": subprocess.PIPE} if piped else {}))
            if slot is not None:
                write_holder(slot, {"pid": os.getpid(), "guard": g.pid, "group": g.group, "cwd": os.getcwd(),
                                    "since": _stamp(), "kind": "run"})
            # Unslotted (a SlotDirError) there is no heat watch, so that run is the last.
            rc = _pump(g, capture, heat=slot is not None) if piped else g.watch(heat=slot is not None)
            if rc is not HEAT_STOPPED:
                break
            stopped = g.heat
            # With stops held, so a stop meanwhile ends no suite twice: the slot released, then the heat-stopped run's
            # suite ended heat (_heat_run_ended; a Capacity stop's too); the restart is a fresh suite.
            with rr._signals_held():
                _say(f"{stop_words(stopped)}: ended the suite after {time.monotonic() - t0:.0f}s; no verdict, never "
                     f"red: back in line to restart from the beginning {_until_words(stopped)}")
                _heat_run_ended(rr, owner, slot, suite, by, t0, written)
                slot = None
                box["g"] = None
                if capture is not None:
                    capture.close()
                    capture = None
                suite, written, t0 = rr.new_suite_id(), {}, None
    except _Signalled as s:
        for sig in SIGNALS:
            signal.signal(sig, signal.SIG_IGN)
        signalled = True
        unspawned = box["g"] is None
        if box["g"] is not None:
            box["g"].stop()
            rc = 128 + s.signum
        elif why["heat"] is not None or stopped is not None:
            # Stopped while held for the heat or the Capacity stop, or back in line after a stop: no verdict, never red.
            h = why["heat"] if why["heat"] is not None else stopped
            _say(f"no verdict: stopped while {while_words(h)}; exit {HEAT_EXIT}")
            rc = HEAT_EXIT
        else:
            # Stopped before the guard spawned the suite (cmd_run's, p32-1): no verdict, never red.
            _say(f"no verdict: stopped before the suite started; exit {HEAT_EXIT}")
            rc = HEAT_EXIT
    except BaseException:
        if box["g"] is not None:
            box["g"].close()
        if capture is not None:
            capture.close()
        raise
    finally:
        if slot is not None:
            slot.release()
    try:
        if written.get("started") and t0 is not None:
            seconds = time.monotonic() - t0
            common = (owner["rollout"], owner["task"], suite, by, "agent")
            if signalled or rc > 128:
                # A stop before the spawn (after the started line) ran no suite, so its line carries no rc (p32-1).
                rr.suite_ended(*common, "stopped", seconds, tasks_dir=owner["tasks_dir"], scan=False,
                               rc=None if unspawned else rc)
            else:
                outcome = "green" if rc == 0 else "unrun" if rc == 127 else "red"
                failing = _failing_from(rr, capture) if outcome == "red" and capture is not None else None
                selection = _selection_head(rr, capture) if capture is not None else None
                sha = state.get("sha") if state.get("sha") and not state.get("dirty") else None
                rr.suite_ended(*common, outcome, seconds, tasks_dir=owner["tasks_dir"], rc=rc, failing=failing,
                               sha=sha, selection=selection)
    except _Signalled:
        pass   # a stop after the suite ended: the recording is abandoned and the exit stays the suite's rc
    except Exception:
        pass
    finally:
        for sig in SIGNALS:   # the suite and its record are done: a late stop changes nothing now
            signal.signal(sig, signal.SIG_IGN)
        if capture is not None:
            capture.close()
    return rc


def cmd_status(argv):
    slots = None
    i = 0
    while i < len(argv):
        if argv[i] == "--slots" and i + 1 < len(argv):
            slots = _positive_int(argv[i + 1])
            i += 2
        elif argv[i].startswith("--slots="):
            slots = _positive_int(argv[i][len("--slots="):])
            i += 1
        else:
            raise _Usage(f"status: unknown argument {argv[i]!r}")
    try:
        d = slots_dir()
    except SlotDirError as e:
        print(f"verify-slot: {e}", file=sys.stderr)
        return 2
    if os.path.exists(d) and not os.path.isdir(d):
        print(f"verify-slot: {d}: not a directory", file=sys.stderr)
        return 2
    if slots is None:
        # p34-1: rollouts.toml's count, as `run` reads it (no handlers here: a stop ends status, and a resolver child
        # finishes its short run on its own); a fallback WARNs and status still exits 0.
        n, source, warn = configured_slots()
        if warn:
            print(f"verify-slot: WARN {warn}; using the built-in {n} verify slots", file=sys.stderr)
    else:
        n, source = slots, "--slots"
    waiters = _scan_waiters(d)
    if slots is None:
        present = set()
        try:
            for name in os.listdir(d):
                if name.startswith("slot-") and name.endswith(".lock") and name[5:-5].isdigit():
                    present.add(int(name[5:-5]))
        except OSError:
            pass
        indexes = sorted(set(range(n)) | present)   # a slot file above N (a smaller verify_slots) still shows
    else:
        indexes = list(range(slots))
    out = []
    for k in indexes:
        state, holder = _probe(d, k)
        out.append({"index": k, "state": state, "holder": holder if state == "held" else None})
    ws = [{k: w.get(k) for k in ("pid", "cwd", "since", "kind")} for w in waiters]
    line = [{**{k: e.get(k) for k in ("pid", "cwd", "since", "kind")}, "asleep": e["asleep"]} for e in _scan_queue(d)]
    level = heat_level()
    print(json.dumps({"dir": d, "slots": out, "waiters": ws, "queue": line,
                      "verify_slots": {"value": n, "source": source},
                      "heat": {"level": level, "name": heat_name(level)}, "capacityStop": capacity_stop()}))
    return 0


# ---- the wait (p31-3, contract item 9) ---------------------------------------------------------------------------

WAIT_FOR = 540          # seconds one `wait` call watches by default: a call fits the 600000 ms foreground cap
WAIT_MAX = 590          # the largest --for
WAIT_RUNNING = 75       # `wait`: the run still goes at the bound (or no run is named yet); run the wait again
WAIT_GONE = HEAT_EXIT   # `wait`: the run ended with no exit line (stopped or killed): no verdict (76)
WAIT_TAIL = 1 << 16     # the bytes of an unfinished last line `wait` keeps, so memory stays flat
NO_PATH = "<its output file>"   # the start line's --log when fd 2's path cannot be proved
START_RE = re.compile(r"verify-slot: run (\d+) started; wait for its verdict with:")
EXIT_RE = re.compile(r"verify-slot: exit (\d{1,3}) \(run (\d+)\)\s*$")


def _shq(s):
    """One POSIX shell word, always single-quoted, each ' written '\\'' (the engine's shq)."""
    return "'" + str(s).replace("'", "'\\''") + "'"


def _frame(msg):
    """A `verify-slot:` line on stderr, best effort: a write that fails is dropped and never changes the rc."""
    try:
        print(f"verify-slot: {msg}", file=sys.stderr, flush=True)
    except (OSError, ValueError, AttributeError):
        pass


def _quiet():
    """SIG_IGN for every stop signal; a stop that lands while the handlers change is dropped (the call is ending)."""
    for _ in range(len(SIGNALS) + 1):
        try:
            for s in SIGNALS:
                signal.signal(s, signal.SIG_IGN)
            return
        except _Signalled:
            continue


def _stderr_path():
    """fd 2's real path when fd 2 is a regular file that path still names (contract item 9), else None. The candidates
    are F_GETPATH (macOS) and /proc/self/fd/2 (Linux); the first that is absolute and stats to fd 2's own (st_dev,
    st_ino) is the path. A pipe, a TTY, /dev/null, an unlinked file (Linux's "(deleted)") or any error is None."""
    try:
        st = os.fstat(2)
        if not stat.S_ISREG(st.st_mode):
            return None
        cands = []
        if hasattr(fcntl, "F_GETPATH"):
            try:
                cands.append(os.fsdecode(fcntl.fcntl(2, fcntl.F_GETPATH, bytes(1024)).split(b"\0", 1)[0]))
            except OSError:
                pass
        try:
            cands.append(os.readlink("/proc/self/fd/2"))
        except OSError:
            pass
        for p in cands:
            try:
                if p and os.path.isabs(p):
                    s = os.stat(p)
                    if (s.st_dev, s.st_ino) == (st.st_dev, st.st_ino):
                        return p
            except (OSError, ValueError):
                continue
    except Exception:
        return None
    return None


def _run_framed(argv):
    """`run` framed (contract item 9): first a start line naming this run's pid and the exact `wait` command for its
    verdict, then cmd_run, then an exit line on every return: a usage error (2), a stop that escapes cmd_run (128+n), a
    SIGINT before cmd_run's handlers (130) or an unexpected exception (its traceback, then 1). A stop while a usage
    message or a traceback is printed reads as that stop."""
    pid = os.getpid()
    _frame(f"run {pid} started; wait for its verdict with: python3 {_shq(SCRIPT)} wait --log "
           f"{_shq(_stderr_path() or NO_PATH)} --pid {pid}")
    rc = None
    try:
        try:
            rc = cmd_run(argv)
        except _Usage as e:
            _frame(f"{e}\n{USAGE}")
            rc = 2
        except _Signalled:
            raise
        except KeyboardInterrupt:
            rc = 130
        except Exception:
            try:
                traceback.print_exc()
            except (OSError, ValueError, AttributeError):
                pass
            rc = 1
    except _Signalled as s:
        if rc is None:
            rc = 128 + s.signum
    finally:
        _quiet()
        if rc is not None:
            _frame(f"exit {rc} (run {pid})")
    return rc


def _int_in(v, lo, hi, name):
    n = _digits(v)
    if n is None or n < lo or (hi is not None and n > hi):
        span = f"from {lo} to {hi}" if hi is not None else f">= {lo}"
        raise _Usage(f"wait: {name} must be an integer {span}, got {v!r}")
    return n


def _parse_wait(argv):
    log, pid, bound, i = None, None, WAIT_FOR, 0
    while i < len(argv):
        a = argv[i]
        name, eq, v = a.partition("=")
        if name not in ("--log", "--pid", "--for"):
            raise _Usage(f"wait: unknown argument {a!r}")
        if eq:
            i += 1
        elif i + 1 < len(argv):
            v = argv[i + 1]
            i += 2
        else:
            raise _Usage(f"wait: {name} needs a value")
        if name == "--log":
            log = v
        elif name == "--pid":
            pid = _int_in(v, 1, None, "--pid")
        else:
            bound = _int_in(v, 1, WAIT_MAX, "--for")
    if not log:
        raise _Usage("wait: --log FILE is required")
    return log, pid, bound


def _alive(pid):
    """True while pid exists (EPERM counts as alive; so does an unreaped zombie, a residual: contract item 9)."""
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except (OverflowError, ValueError):
        return False
    except OSError:
        return True


def cmd_wait(argv):
    """`wait --log FILE [--pid P] [--for S]` (contract item 9): an agent's in-turn wait for a run's verdict. It reads
    FILE as it grows, takes no slot, registers no waiter, writes no Run record line and never signals the run."""
    log, want, bound = _parse_wait(argv)
    try:
        f = open(log, "rb")
    except OSError as e:
        raise _Usage(f"wait: cannot read {log}: {e.strerror or e}")
    st = {"pid": want, "last": None, "tail": b""}

    def see(line):
        # The watched run: --pid, else the first start line's (a nested run's lines come after it and name other pids).
        if st["pid"] is None:
            m = START_RE.search(line)
            if m and int(m.group(1)) >= 1:
                st["pid"] = int(m.group(1))
        at = line.find("verify-slot: ")
        if at >= 0:
            st["last"] = line[at:].strip()[:200]
        m = EXIT_RE.search(line)
        if m and st["pid"] is not None and int(m.group(2)) == st["pid"] and int(m.group(1)) <= 255:
            return int(m.group(1))
        return None

    def scan(final=False):
        # Complete lines only, read as the file grows; on the final read the unfinished last line too.
        while True:
            chunk = f.read(1 << 20)
            if not chunk:
                break
            parts = (st["tail"] + chunk).split(b"\n")
            st["tail"] = parts.pop()[-WAIT_TAIL:]
            for raw in parts:
                rc = see(raw.decode("utf-8", "replace"))
                if rc is not None:
                    return rc
        if final and st["tail"]:
            line, st["tail"] = st["tail"], b""
            return see(line.decode("utf-8", "replace"))
        return None

    def run():
        return f"run {st['pid']}" if st["pid"] is not None else "run (not started yet)"

    t0 = time.monotonic()
    try:
        for s in SIGNALS:
            signal.signal(s, _on_signal)
        with f:
            rc = scan()
            _frame(f"wait up to {bound}s for the verdict of {run()} in {log}; give this call a timeout over {bound}s, "
                   "and a call cut before a verdict line is no verdict: run it again")
            base = _poll_base()
            while True:
                if rc is not None:
                    _frame(f"exit {rc} (run {st['pid']})")
                    return rc
                if st["pid"] is not None and not _alive(st["pid"]):
                    rc = scan(final=True)
                    if rc is not None:
                        continue
                    _frame(f"no verdict: run {st['pid']} ended with no exit line (stopped or killed); exit {WAIT_GONE}")
                    return WAIT_GONE
                left = bound - (time.monotonic() - t0)
                if left <= 0:
                    if st["pid"] is None:
                        _frame(f"after {bound}s, no verify-slot: run line in {log} yet: check the path, then run this "
                               "wait again")
                    else:
                        _frame(f"still running after {bound}s ({run()}; last: {st['last'] or '(none)'}): run this wait "
                               "again")
                    return WAIT_RUNNING
                time.sleep(min(base, left))
                rc = scan()
    except _Signalled as s:
        _quiet()
        _frame(f"wait cut by a signal after {time.monotonic() - t0:.0f}s ({run()}): no verdict; run this wait again")
        return 128 + s.signum


def main(argv=None):
    argv = sys.argv[1:] if argv is None else list(argv)
    if not argv:
        print(USAGE, file=sys.stderr)
        return 2
    verb, rest = argv[0], argv[1:]
    try:
        if verb == "run":
            return _run_framed(rest)
        if verb == "wait":
            return cmd_wait(rest)
        if verb == "status":
            return cmd_status(rest)
        if verb == "_guard":
            if len(rest) < 4 or rest[2] != "--":
                raise _Usage("_guard DEATH_FD REPORT_FD -- CMD…")
            return _guard(int(rest[0]), int(rest[1]), rest[3:])
        raise _Usage(f"unknown verb {verb!r}")
    except _Usage as e:
        print(f"verify-slot: {e}\n{USAGE}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
