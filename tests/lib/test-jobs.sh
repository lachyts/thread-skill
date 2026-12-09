# tests/run.sh's cap on its own background suites (p23-4), each suite's own backstop dirs (p64-3) and the suites'
# liveness bound. A suite here is any entry of run.sh's one pool (p64-5): a merge-task self-test, a shell suite or a
# node file. bash 3.2-compatible (macOS). Source it.
#
# On 2026-10-17 tests/run.sh, which backgrounded every suite at once, alone drove one 12-core machine to load 66,
# and several rollouts' verifies ran it side by side. The cap keeps the Mac's slotted runs together near two thirds of
# its cores (p64-4): the verify slot admits two runs, and at a third of the cores each, a run alone left 8 of 12 cores
# idle (the 2026-12-07 suite audit's row 3; 4 to 8 on an idle Mac saved 213 s on 2026-11-09), so the share follows how
# many other runs hold a slot:
#   suite_cap [cores] [others]
#                        print the cap: THREAD_TEST_JOBS when set (a positive integer; anything else returns 2 and
#                        prints nothing; an empty value is unset), else max(2, ceil(2 x cores / (3 x (others + 1)))),
#                        cores defaulting to the machine's (getconf _NPROCESSORS_ONLN, then sysctl -n hw.ncpu, then 3)
#                        and <others> the other runs holding a verify slot (slot_others), 1 when empty or not a count.
#                        12 cores give 8 alone, 4 beside one other run (the old third, also the unknown pool's), 3
#                        beside two.
#   slot_others [held]   print how many other runs hold a slot in the machine's verify-slot pool: the slot-<k>.lock
#                        files verify-slot.py's own slots_dir() and _probe() read as held, less this run's own when
#                        <held> is 1 (VERIFY_SLOT_HELD, the marker a slotted command sees), so a run nested under the
#                        slot it holds counts itself, never as another run. A missing pool dir is 0; an unreadable one
#                        (a relative override, not a directory) returns 1 and prints nothing. run.sh reads it once,
#                        near its top, before it points HOME and THREAD_VERIFY_SLOTS_DIR at scratch and unsets
#                        VERIFY_SLOT_HELD: read after those, the pool is always empty. A run that takes a slot later
#                        reads this one and takes the smaller share itself. Its python runs isolated (-I, so no module
#                        in the cwd shadows one it imports) and writes no bytecode (-B: -I ignores
#                        PYTHONDONTWRITEBYTECODE, and run.sh calls it before its tree check's stamp, so that check
#                        would never see the pyc).
#   wait_for_room <cap>  block until fewer than <cap> of this shell's background jobs are running. run.sh's spawn
#                        calls it for every pool entry, node files included, so the cap is the one set of slots.
# CI pins THREAD_TEST_JOBS (.github/workflows/test.yml and full-suite.yml): its 3- and 4-vCPU runners would get 2 or 3.
#
# Each suite's own backstop dirs (p64-3). run.sh exports one set of backstop dirs to the whole run (the events, the
# transcripts, the verify slots, the chain copies, the note locks, the note writers), and some hold fixed-name
# Mac-wide state (the note-lock dir's standing-spend.lock, trickle.lock, trickle-claims.json, origin-lane.lock,
# trigger.lock), so two suites running at once that set no dir of their own would share it:
#   suite_backstops <dir>
#                        export each of those six as a sub-directory of <dir> (creating <dir> and its transcripts/,
#                        which run.sh also creates, so a reader finds it), in the calling shell. THREAD_EVENTS_DIR
#                        stays the THREAD_TEST_EVENTS_DIR knob's when it is set (run.sh's header). run.sh's spawn calls
#                        it inside each pool entry's background block (node files' included, p64-5), so the exports
#                        never reach run.sh or another entry; it returns 1, exporting nothing, when <dir> cannot be
#                        made, and the entry keeps the run's set.
#
# The liveness bound (#327 finding 6, estate ADR 0011 d3: a liveness bound, never a tight wall-clock one). Without it a
# hung suite held a CI job to its timeout-minutes and a local `make test` forever. run.sh runs each spawned suite in a
# process group of its own, watched by watch_group:
#   flat_bound           print THREAD_SUITE_BOUND when set (a positive integer of seconds; anything else returns 2 and
#                        prints nothing; an empty value is unset, and prints nothing).
#   suite_bounds <weights file> [flat]
#                        entries on stdin (run.sh's shard entries: `@merge-task-self-tests` and test paths), one
#                        `<entry><TAB><seconds>` line out per entry, in order. <flat>, when given, is every entry's
#                        bound. Else an entry with a weight in <weights file> (tests/shard-weights.tsv, measured
#                        seconds; its format is tests/lib/shard.py's) gets SUITE_BOUND_FACTOR times it, rounded up, and
#                        at least SUITE_BOUND_FLOOR; an entry with none (a suite added since the weights were measured,
#                        or no weights file) gets SUITE_BOUND_UNWEIGHTED. run.sh bounds each merge-task self-test by
#                        the `@merge-task-self-tests` line. A malformed weights line is skipped here (shard.py refuses
#                        it). run.sh passes it no node file: a node file's watch is NODE_FILE_BOUND (below), or <flat>.
#   bound_or_unweighted <bound>
#                        print <bound> when it is a positive integer (decimal, so 007 is 7), else print
#                        SUITE_BOUND_UNWEIGHTED and return 1. run.sh's spawn passes every bound through it, so a suite
#                        whose bound went missing (an entry suite_bounds printed no line for) is still bounded, and
#                        spawn says so, where watch_group's test on an empty bound would fail and never fire.
#   watch_group <pgid> <bound> <marker> [grace]
#                        while the leader <pgid> lives, poll every SUITE_POLL seconds; once the suite has been awake
#                        <bound> seconds, create <marker> and end the group (end_groups, <grace> defaulting to
#                        SUITE_STOP_GRACE). Run it in the background with its output on /dev/null. Awake seconds, not
#                        elapsed ones: each poll adds the step of its clock (_watch_clock), but a step past
#                        SUITE_POLL_JUMP, or a backwards one, adds one second. bash's SECONDS follows the wall clock,
#                        so a Mac asleep through a verify (lid closed, idle sleep) or a Ctrl-Z on `make test` (the
#                        watchers stop with run.sh, the suites in their own groups run on) would otherwise come back
#                        with every live suite past its bound and kill them all, a false red; the engine likewise
#                        counts Mac sleeps as stops (reconcile-rollout.py's machine_times), and verify-slot.py's bounds
#                        read time.monotonic.
#   _watch_clock         set _watch_now to the clock watch_group reads: SECONDS (no fork, and bash 3.2 has it). A test
#                        redefines it after sourcing: an injected clock (estate ADR 0011 d3).
#   end_groups <grace> [pgid...]
#                        TERM every group at once, wait up to <grace> seconds for all of them to empty, then KILL
#                        whatever is left. No group is a no-op. run.sh's stop_suites ends every live suite this way.
#
# 12x the measured seconds, from macOS CI: the weights are local seconds, and the 3-vCPU macos-latest runner at the cap
# of 4 ran a suite at up to 10.7x them in the runs it finished: skills/execute/tests/reconcile-rollout-standing.test.sh,
# 317 s against its measured 29.5 (job 148000379852, run 48209987124, 2026-12-09, one of p64-6's 22 macOS shard jobs
# since p64-1; its median there is 278 s). In master's full-suite.yml macOS shards from 2026-11-16T15:00Z to
# 2026-11-19, against tests/shard-weights.tsv's 2026-11-19 regenerate, the worst were reconcile-rollout-standing, 271 s
# (9.2x; job 133719463294), then skills/execute/tests/reconcile-rollout-queue.test.sh, 331 s against 46, and
# tests/serial-chains.test.sh, 275 s against 38.5. The runs that cut a suite at a bound went further. Job 134402170137
# cut reconcile-rollout-queue at its 355 s bound (10x a stale 35.5) two thirds of the way through, so about 535 s in
# full, 12x its 44 then. Jobs 134564415416 and 134575108240 cut tests/fast-tier.test.sh at its 300 s floor, so about
# 680 s in full, 8x its 84 then. tests/shard-weights.tsv floors three rows, reconcile-rollout-standing at 40,
# reconcile-rollout-queue at 67 and fast-tier at 86 (it now measures 89), so their bounds keep 1.5x over that 317 s pass
# and those two estimates; its header says how they were read. The 19 macOS jobs of 2026-11-10 to 11 put the worst at
# 5.5x the weights of then (tests/unfinished-rollout.test.sh, 613 s against 112, in a PR's full run; leg 1891 s against
# 527), and 3x, which read that runner as about 1.6x, killed those two healthy suites on PR #373's CI. 12x alone leaves
# 1.12x over the worst finished run (reconcile-rollout-standing, 354 s against 317), hence its floor. With the floors,
# the worst margins are reconcile-rollout-queue's 804 s bound over its 535 s estimate (1.50x) and
# reconcile-rollout-standing's 480 s over its 317 s pass (1.51x); at 12x a measured weight the worst is serial-chains',
# 462 s over 275 (1.68x).
# tests/test-jobs.test.sh holds the real bounds to 1.5x those CI times and the two estimates. 12x also keeps every bound
# but lead-integrate's (3816 s) and primary-refresh's (4902 s) under macOS's 35-minute shard limit
# (.github/workflows/full-suite.yml), past which the job limit, not the bound, would cut a hang. A small suite's hang
# still shows red in 5 minutes (the floor); since the leg split (p54-9), 1200 s with no weight clears every suite's
# macOS time, the slowest being tests/primary-refresh.test.sh at 834 s (2026-11-16 to 19), held in
# tests/test-jobs.test.sh's ci_max.
# NODE_FILE_BOUND is a node file's watch (p64-5), never its weight's 12x: node's rows are macOS CI seconds, and node
# bounds each file itself at 1200 s (run.sh's --test-timeout, which reports the file's tests cancelled and its file
# FAILED), so the watch sits a minute past that, time for node's cancel to report, and never pre-empts it; it ends only
# a runner that hangs past its own bound. tests/test-jobs.test.sh holds it above run.sh's --test-timeout.
# SUITE_POLL_JUMP is a few polls' worth: a loaded machine's
# `sleep 1` overruns by far less, and a Mac sleep or a suspend by far more. SUITE_STOP_GRACE sits under
# verify-slot.py's KILL_GRACE (10 s): a guard that ends a run TERMs run.sh's group, and run.sh's own TERM trap then
# KILLs a suite that outlives its TERM before the guard KILLs run.sh's group, which no longer holds the suites.
SUITE_BOUND_FACTOR=12
SUITE_BOUND_FLOOR=300
SUITE_BOUND_UNWEIGHTED=1200
NODE_FILE_BOUND=1260
SUITE_STOP_GRACE=5
SUITE_POLL=1
SUITE_POLL_JUMP=5

_test_cores() {
  local c
  c=$(getconf _NPROCESSORS_ONLN 2>/dev/null) || c=
  case "$c" in ''|*[!0-9]*|0) c=$(sysctl -n hw.ncpu 2>/dev/null) || c= ;; esac
  case "$c" in ''|*[!0-9]*|0) c=3 ;; esac
  echo "$c"
}

suite_cap() {
  local cores="${1:-}" others="${2:-}" j="${THREAD_TEST_JOBS:-}" c runs
  if [ -n "$j" ]; then
    case "$j" in *[!0-9]*) return 2 ;; esac
    j=$((10#$j))
    [ "$j" -ge 1 ] || return 2
    echo "$j"
    return 0
  fi
  [ -n "$cores" ] || cores=$(_test_cores)
  case "$others" in ''|*[!0-9]*) others=1 ;; esac
  runs=$((10#$others + 1))
  c=$(( (2 * cores + 3 * runs - 1) / (3 * runs) ))
  [ "$c" -ge 2 ] || c=2
  echo "$c"
}

slot_others() {
  local held="${1:-}" vs n
  case "${BASH_SOURCE[0]}" in */*) vs="${BASH_SOURCE[0]%/*}" ;; *) vs=. ;; esac
  vs="$vs/../../skills/execute/scripts/verify-slot.py"
  # What the hermetic contracts ask of a helper that names verify-slot.py, pinned in the command substitution's subshell
  # only, so neither reaches run.sh: the heat at nominal (tests/contracts/verify-slot-hermetic.test.mjs) and the Run
  # record at an unwritable dir (run-record-hermetic.test.mjs; tests/run.sh's THREAD_TEST_EVENTS_DIR knob's form).
  # slots_dir() and _probe() read no heat and write no record.
  n=$(
    export THREAD_HEAT_LEVEL=0 THREAD_EVENTS_DIR=/dev/null/events
    python3 -I -B -c '
import importlib.util, os, sys
spec = importlib.util.spec_from_file_location("verify_slot", sys.argv[1])
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
d = m.slots_dir()
try:
    names = os.listdir(d)
except FileNotFoundError:
    names = []
ks = [int(x[5:-5]) for x in names if x.startswith("slot-") and x.endswith(".lock") and x[5:-5].isdigit()]
print(sum(1 for k in ks if m._probe(d, k)[0] == "held"))' "$vs" 2>/dev/null) || return 1
  case "$n" in ''|*[!0-9]*) return 1 ;; esac
  [ "$held" = 1 ] && [ "$n" -ge 1 ] && n=$((n - 1))
  echo "$n"
}

wait_for_room() {
  local cap="$1" p
  while p=($(jobs -pr)); [ ${#p[@]} -ge "$cap" ]; do sleep 0.2; done
}

flat_bound() {
  local b="${THREAD_SUITE_BOUND:-}"
  [ -n "$b" ] || return 0
  case "$b" in *[!0-9]*) return 2 ;; esac
  b=$((10#$b))
  [ "$b" -ge 1 ] || return 2
  echo "$b"
}

suite_bounds() {
  local w="$1" flat="${2:-}"
  [ -f "$w" ] || w=/dev/null
  awk -F'\t' -v factor="$SUITE_BOUND_FACTOR" -v floor="$SUITE_BOUND_FLOOR" -v none="$SUITE_BOUND_UNWEIGHTED" \
    -v flat="$flat" '
    phase != 1 { if ($0 !~ /^#/ && NF == 2 && $1 ~ /^[0-9]*\.?[0-9]+$/ && $1 + 0 > 0) w[$2] = $1 + 0; next }
    $0 == "" { next }
    {
      if (flat != "") b = flat
      else if ($0 in w) { b = w[$0] * factor; b = (b > int(b)) ? int(b) + 1 : int(b); if (b < floor) b = floor }
      else b = none
      print $0 "\t" b
    }' "$w" phase=1 -
}

bound_or_unweighted() {
  case "$1" in ''|*[!0-9]*) echo "$SUITE_BOUND_UNWEIGHTED"; return 1 ;; esac
  [ $((10#$1)) -ge 1 ] || { echo "$SUITE_BOUND_UNWEIGHTED"; return 1; }
  echo $((10#$1))
}

suite_backstops() {
  local d="$1"
  mkdir -p "$d/transcripts" || return 1
  [ -n "${THREAD_TEST_EVENTS_DIR:-}" ] || export THREAD_EVENTS_DIR="$d/events"
  export THREAD_TRANSCRIPTS_DIR="$d/transcripts" THREAD_VERIFY_SLOTS_DIR="$d/verify-slots" \
    THREAD_CHAIN_COPY_DIR="$d/chains" THREAD_NOTE_LOCK_DIR="$d/note-locks" THREAD_NOTE_OVERLAP_DIR="$d/note-writers"
}

_watch_clock() { _watch_now=$SECONDS; }

watch_group() {
  local g="$1" bound="$2" mark="$3" grace="${4:-$SUITE_STOP_GRACE}" up=0 last d
  _watch_clock; last=$_watch_now
  while kill -0 "$g" 2>/dev/null; do
    _watch_clock; d=$((_watch_now - last)); last=$_watch_now
    [ "$d" -ge 0 ] && [ "$d" -le "$SUITE_POLL_JUMP" ] || d=1  # asleep, suspended or a clock change: one poll's second
    up=$((up + d))
    if [ "$up" -ge "$bound" ]; then
      : > "$mark"
      end_groups "$grace" "$g"
      return 0
    fi
    sleep "$SUITE_POLL"
  done
  return 0
}

end_groups() {
  local grace="$1" g t=0 live; shift
  for g in "$@"; do kill -TERM -- "-$g" 2>/dev/null; done
  while [ "$t" -lt $((grace * 5)) ]; do
    live=0
    for g in "$@"; do kill -0 -- "-$g" 2>/dev/null && { live=1; break; }; done
    [ "$live" = 1 ] || return 0
    sleep 0.2; t=$((t + 1))
  done
  for g in "$@"; do kill -KILL -- "-$g" 2>/dev/null; done
  return 0
}
