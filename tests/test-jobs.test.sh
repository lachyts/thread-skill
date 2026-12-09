#!/usr/bin/env bash
# p23-4, executed: tests/lib/test-jobs.sh, tests/run.sh's cap on its own background suites (suite_cap,
# wait_for_room, and (p64-4) slot_others, the verify-slot pool's other runs it shares the cores with), their liveness
# bound (flat_bound, suite_bounds, bound_or_unweighted, watch_group, end_groups) and (p64-3) each one's own backstop
# dirs (suite_backstops), and the run.sh lines that use them; and (p54-3, ADR 0084 d4)
# run.sh's bytecode cache and (p64-5) its one pool, shell suites and node files together, longest first.
# Run under this bash and, when present, under /bin/bash (3.2 on macOS), the shell run.sh is written for. Structural:
# the peak is counted by marker dirs, never timed; watch_group's bounds and end_groups's grace are 1 s, their checks
# liveness-bounded at 10 s; watch_group's awake-seconds count reads an injected clock, never a real sleep.
set -uo pipefail
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
tmp=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
trap 'rm -rf "$tmp"' EXIT
# slot_others loads verify-slot.py (tests/contracts/verify-slot-hermetic.test.mjs), so this suite, even run alone inside
# a slot, reads a temp pool and the pinned heat and passes no inherited slot marker; each pool row sets its own.
export THREAD_VERIFY_SLOTS_DIR="$tmp/verify-slots"
export THREAD_HEAT_LEVEL=0
unset VERIFY_SLOT_HELD

# atleast2 <s>: ok when <s> is an integer >= 2.
atleast2() { case "$1" in ''|*[!0-9]*) echo bad ;; *) if [ "$1" -ge 2 ]; then echo ok; else echo bad; fi ;; esac; }
# /bin/bash joins only when it is another file (on a merged-/usr runner it is the same bash as /usr/bin/bash).
shells=("$(command -v bash)")
[ -x /bin/bash ] && ! [ /bin/bash -ef "${shells[0]}" ] && shells+=(/bin/bash)

k=0
for sh in "${shells[@]}"; do
  k=$((k + 1))
  n="$sh ($("$sh" -c 'echo ${BASH_VERSINFO[0]}.${BASH_VERSINFO[1]}'))"
  cap() { env -u THREAD_TEST_JOBS "$sh" -c '. tests/lib/test-jobs.sh; suite_cap "$@"; echo "rc=$?"' sh "$@"; }
  capj() { THREAD_TEST_JOBS="$1" "$sh" -c '. tests/lib/test-jobs.sh; suite_cap 12; echo "rc=$?"'; }
  # ---- suite_cap: a third of the cores, at least 2 ----------------------------------------------------------
  for pair in 12:4 4:2 3:2 1:2 16:6 24:8 13:5; do
    ok "$(cap "${pair%%:*}" | tr '\n' ' ')" "${pair##*:} rc=0 " "$n: suite_cap ${pair%%:*} cores → ${pair##*:}"
  done
  got=$(cap | head -1)
  ok "$(atleast2 "$got")" ok "$n: suite_cap with the machine's cores → an integer >= 2 ($got)"
  # ---- THREAD_TEST_JOBS: a positive integer wins; an empty value is unset; anything else is refused ----------
  ok "$(capj 7 | tr '\n' ' ')" "7 rc=0 " "$n: THREAD_TEST_JOBS=7 → 7"
  ok "$(capj 007 | tr '\n' ' ')" "7 rc=0 " "$n: THREAD_TEST_JOBS=007 → 7 (decimal, not octal)"
  ok "$(capj '' | tr '\n' ' ')" "4 rc=0 " "$n: THREAD_TEST_JOBS='' → the default"
  for bad in 0 abc -1 1.5 ' 2'; do
    ok "$(capj "$bad" | tr '\n' ' ')" "rc=2 " "$n: THREAD_TEST_JOBS='$bad' → return 2, nothing printed"
  done
  # ---- the cap shares the Mac with the other slotted runs (p64-4): two thirds of the cores over the runs ----------
  for pair in 12:0:8 12:1:4 12:2:3 12::4 12:x:4 3:0:2 1:0:2; do
    c=${pair%%:*}; o=${pair#*:}; o=${o%:*}; want=${pair##*:}
    ok "$(cap "$c" "$o" | tr '\n' ' ')" "$want rc=0 " "$n: suite_cap $c cores, '$o' other runs → $want"
  done
  # pc <files> <held> <VERIFY_SLOT_HELD> <THREAD_TEST_JOBS> [<pool>]: a pool of <files> slot-<k>.lock files (none and
  # no dir when 0; <pool> a regular file when given as `file`), the first <held> each held by an flock of its own open
  # file as another run's slot is, and a child printing `<slot_others>/<rc> <suite_cap 12 with it>`.
  pc() {
    python3 - "$sh" "$tmp/pool-$k-$1-$2-$3-$4-${5:-}" "$@" <<'PY2'
import fcntl, os, subprocess, sys
sh, d, files, held, marker, jobs = sys.argv[1:7]
kind = sys.argv[7] if len(sys.argv) > 7 else ""
fds = []
if kind == "file":
    open(d, "w").close()
elif int(files):
    os.makedirs(d)
    for i in range(int(files)):
        fd = os.open(os.path.join(d, f"slot-{i}.lock"), os.O_RDWR | os.O_CREAT, 0o644)
        if i < int(held):
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        fds.append(fd)
env = dict(os.environ, THREAD_VERIFY_SLOTS_DIR=d, VERIFY_SLOT_HELD=marker, THREAD_TEST_JOBS=jobs)
cmd = '. tests/lib/test-jobs.sh; o=$(slot_others "$VERIFY_SLOT_HELD"); r=$?; echo "$o/$r $(suite_cap 12 "$o")"'
print(subprocess.run([sh, "-c", cmd], env=env, capture_output=True, text=True).stdout.strip())
PY2
  }
  # Rows: files:held:marker:jobs[:file] → `<others>/<rc> <cap>`. A free slot file never counts; a run nested under the
  # slot it holds (VERIFY_SLOT_HELD=1) counts itself, not as another run; THREAD_TEST_JOBS=3 is 3 either way.
  for row in "2:0:::0/0 8" "2:1:::1/0 4" "2:1:1::0/0 8" "3:2:1::1/0 4" "3:2:::2/0 3" "0:0:::0/0 8" \
    "2:0::3:0/0 3" "2:1::3:1/0 3" "0:0:::file:/1 4"; do
    want=${row##*:}; a=${row%:*}
    IFS=: read -r f h m j x <<< "$a"
    ok "$(pc "$f" "$h" "$m" "$j" "$x")" "$want" \
      "$n: slot_others + suite_cap 12: $f slot files, $h held, VERIFY_SLOT_HELD='$m', THREAD_TEST_JOBS='$j'${x:+, the pool a regular file} → $want"
  done
  # ---- wait_for_room: never more than <cap> jobs at once, and every job runs -----------------------------------
  D="$tmp/room-$k"; mkdir -p "$D/in"   # one dir per arm, never shared
  "$sh" -c '. tests/lib/test-jobs.sh
    D=$1
    for i in 1 2 3 4 5 6; do
      wait_for_room 2
      { mkdir "$D/in/$i"; ls "$D/in" | wc -l >> "$D/peaks"; sleep 0.3; ls "$D/in" | wc -l >> "$D/peaks"; rmdir "$D/in/$i"; echo x >> "$D/ran"; } &
    done
    wait' sh "$D"
  peak=$(sort -n "$D/peaks" | tail -1 | tr -d ' ')
  ok "$([ "${peak:-9}" -le 2 ] && echo y || echo "peak $peak")" y "$n: wait_for_room 2 over six jobs: at most 2 at once"
  ok "$(wc -l < "$D/ran" | tr -d ' ')" 6 "$n: … and all six ran"
  # ---- flat_bound: THREAD_SUITE_BOUND, a positive integer; an empty value is unset; anything else is refused --------
  fb() { THREAD_SUITE_BOUND="$1" "$sh" -c '. tests/lib/test-jobs.sh; flat_bound; echo "rc=$?"'; }
  ok "$(fb 7 | tr '\n' ' ')" "7 rc=0 " "$n: THREAD_SUITE_BOUND=7 → 7"
  ok "$(fb 007 | tr '\n' ' ')" "7 rc=0 " "$n: THREAD_SUITE_BOUND=007 → 7 (decimal, not octal)"
  ok "$(fb '' | tr '\n' ' ')" "rc=0 " "$n: THREAD_SUITE_BOUND='' → nothing (each suite's own bound)"
  for bad in 0 abc -1 1.5 ' 2'; do
    ok "$(fb "$bad" | tr '\n' ' ')" "rc=2 " "$n: THREAD_SUITE_BOUND='$bad' → return 2, nothing printed"
  done
  # ---- suite_bounds: 12x the measured seconds rounded up, 300 s floor, 1200 s unweighted; a flat bound wins ---------
  W="$tmp/weights-$k.tsv"
  printf '# a comment\n\n%s\t%s\n' 9 @merge-task-self-tests 527 tests/zzleg.test.sh 100.3 tests/zza.test.sh \
    0.5 tests/zzb.test.sh bad tests/zzc.test.sh > "$W"
  sb() { local w="$1" f="$2"; shift 2; printf '%s\n' "$@" | "$sh" -c '. tests/lib/test-jobs.sh; suite_bounds "$@"' sh "$w" "$f" | tr '\t\n' ': '; }
  ok "$(sb "$W" '' @merge-task-self-tests tests/zzleg.test.sh tests/zza.test.sh tests/zzb.test.sh tests/zzc.test.sh tests/zznew.test.mjs)" \
    "@merge-task-self-tests:300 tests/zzleg.test.sh:6324 tests/zza.test.sh:1204 tests/zzb.test.sh:300 tests/zzc.test.sh:1200 tests/zznew.test.mjs:1200 " \
    "$n: suite_bounds: 12x the weight rounded up (527 → 6324, 100.3 → 1204), the 300 s floor (9 → 300), 1200 s for no weight or a malformed line"
  ok "$(sb "$tmp/no-such.tsv" '' tests/zzleg.test.sh)" "tests/zzleg.test.sh:1200 " "$n: suite_bounds: no weights file → 1200 s"
  ok "$(sb "$W" 5 tests/zzleg.test.sh @merge-task-self-tests)" "tests/zzleg.test.sh:5 @merge-task-self-tests:5 " "$n: suite_bounds: a flat bound is every entry's"
  # ---- watch_group: a group whose leader outlives its bound is TERMed whole; a group that ignores TERM is KILLed ----
  # wg <group cmd> <bound>: run <group cmd> as a process group of its own, watched; prints `<marker?>|<group gone?>|<s>`.
  wg() {
    "$sh" -c '. tests/lib/test-jobs.sh
      D=$1; rm -f "$D/mark"; s=$SECONDS
      set -m; bash -c "$2" sh "$D" > /dev/null 2>&1 < /dev/null & g=$!; set +m
      watch_group "$g" "$3" "$D/mark" 1 > /dev/null 2>&1
      wait "$g" 2>/dev/null
      n=0; while kill -0 -- "-$g" 2>/dev/null && [ "$n" -lt 50 ]; do sleep 0.2; n=$((n + 1)); done
      kill -0 -- "-$g" 2>/dev/null && gone=n || gone=y
      [ -e "$D/mark" ] && m=y || m=n
      echo "$m|$gone|$((SECONDS - s))"' sh "$D" "$1" "$2"
  }
  # within <got> <max s>: <got>'s fields 1-2, then `fast` when its seconds are at most <max s> (a liveness bound).
  within() { local m=${1%|*}; [ "${1##*|}" -le "$2" ] && echo "$m|fast" || echo "$m|slow (${1##*|}s)"; }
  ok "$(within "$(wg 'sleep 30 & sleep 30' 1)" 10)" "y|y|fast" "$n: watch_group: a leader past its 1 s bound: marker made, the group (a background child too) gone, well inside 30 s"
  ok "$(within "$(wg "trap '' TERM; sleep 30" 1)" 10)" "y|y|fast" "$n: watch_group: a group that ignores TERM is KILLed after the grace"
  ok "$(within "$(wg 'sleep 0.3' 30)" 10)" "n|y|fast" "$n: watch_group: a leader that ends inside its bound: no marker, and the watch ends with it"
  # ---- watch_group counts awake seconds: a clock step past SUITE_POLL_JUMP (5), or backwards, adds one ---------------
  # An injected clock (estate ADR 0011 d3) at a 0.05 s poll; each read logs `<clock>:<marker made yet?>`. Bound 9: 0, 1
  # (+1), 6 (+5, at SUITE_POLL_JUMP, whole), 3606 (an hour asleep or suspended: +1), 3000 (backwards: +1), 3001 (+1)
  # reaches it at the sixth read. Read as elapsed time, 3606 would end the group at the fourth: the false red of a Mac
  # that slept through a verify. Past its list the clock steps 1 a read, and the group's own 30 s bounds a regression.
  got=$("$sh" -c '. tests/lib/test-jobs.sh
    D=$1; rm -f "$D/mark"; SUITE_POLL=0.05; ts=(0 1 6 3606 3000 3001); i=0; log=
    _watch_clock() {
      if [ "$i" -lt ${#ts[@]} ]; then _watch_now=${ts[i]}; else _watch_now=$((_watch_now + 1)); fi
      i=$((i + 1)); [ -e "$D/mark" ] && log="$log $_watch_now:y" || log="$log $_watch_now:n"
    }
    set -m; bash -c "sleep 30" > /dev/null 2>&1 < /dev/null & g=$!; set +m
    watch_group "$g" 9 "$D/mark" 1 > /dev/null 2>&1
    wait "$g" 2>/dev/null
    n=0; while kill -0 -- "-$g" 2>/dev/null && [ "$n" -lt 50 ]; do sleep 0.2; n=$((n + 1)); done
    kill -0 -- "-$g" 2>/dev/null && gone=n || gone=y
    [ -e "$D/mark" ] && m=y || m=n
    echo "${log# }|$m|$gone"' sh "$D")
  ok "$got" "0:n 1:n 6:n 3606:n 3000:n 3001:n|y|y" \
    "$n: watch_group: a clock step past SUITE_POLL_JUMP or backwards counts one second, so an hour asleep never ends the group; it still ends at its bound"
  # ---- bound_or_unweighted: a positive integer stands; anything else is the unweighted 1200 s, rc 1 -----------------
  got=$("$sh" -c '. tests/lib/test-jobs.sh
    for b in 301 007 "" abc 0 00 -5 1.5; do r=$(bound_or_unweighted "$b"); echo "$b=$r/$?"; done' | tr '\n' ' ')
  ok "$got" "301=301/0 007=7/0 =1200/1 abc=1200/1 0=1200/1 00=1200/1 -5=1200/1 1.5=1200/1 " \
    "$n: bound_or_unweighted: 301 and 007 (decimal) stand; empty, abc, 0, 00, -5 and 1.5 fall back to 1200 s with rc 1"
  # ---- end_groups: every group TERMed at once; one that ignores TERM is KILLed after the grace ------------------------
  got=$("$sh" -c '. tests/lib/test-jobs.sh
    s=$SECONDS
    set -m
    bash -c "trap \"\" TERM; sleep 30 & sleep 30" > /dev/null 2>&1 < /dev/null & a=$!
    bash -c "sleep 30 & sleep 30" > /dev/null 2>&1 < /dev/null & b=$!
    set +m
    sleep 0.3
    end_groups 1 "$a" "$b"
    wait "$a" "$b" 2>/dev/null
    n=0; while { kill -0 -- "-$a" || kill -0 -- "-$b"; } 2>/dev/null && [ "$n" -lt 50 ]; do sleep 0.2; n=$((n + 1)); done
    { kill -0 -- "-$a" || kill -0 -- "-$b"; } 2>/dev/null && gone=n || gone=y
    end_groups 1; echo "$?|$gone|$((SECONDS - s))"')
  ok "$(within "$got" 10)" "0|y|fast" \
    "$n: end_groups: two groups (one ignores TERM) both gone after a 1 s grace, background children too; no group is a no-op"
  # ---- suite_backstops (p64-3): two suites spawned at once, as spawn() runs them, each read backstop dirs of their own --
  # Each background block calls it with its own dir, then runs a suite that prints what it reads; the caller's exports
  # stay as they were. Under THREAD_TEST_EVENTS_DIR (the unwritable-record knob) every suite keeps the knob's events dir.
  # bs <base>: two background blocks, each `suite_backstops <base>/suite-<i>` and then the suite; prints each suite's
  # line, whether its transcripts/ was made, then the caller's own note-lock and events dirs, `|`-joined.
  bs() {
    "$sh" -c '. tests/lib/test-jobs.sh
      B=$1; S=$2
      for i in 0 1; do { suite_backstops "$B/suite-$i"; bash "$S" > "$B/$i.env"; } & done
      wait
      for i in 0 1; do cat "$B/$i.env"; [ -d "$B/suite-$i/transcripts" ] && echo "t$i" || echo "no-t$i"; done
      echo "outer $THREAD_NOTE_LOCK_DIR $THREAD_EVENTS_DIR"' sh "$1" "$tmp/backstops-suite.sh" | tr '\n' '|'
  }
  printf '%s\n' 'printf "%s " "$THREAD_NOTE_LOCK_DIR" "$THREAD_EVENTS_DIR" "$THREAD_CHAIN_COPY_DIR" "$THREAD_VERIFY_SLOTS_DIR" \' \
    '  "$THREAD_TRANSCRIPTS_DIR" "$THREAD_NOTE_OVERLAP_DIR"; echo' > "$tmp/backstops-suite.sh"
  # sub <base> <i> <events dir>: the line suite <i> under <base> prints.
  sub() { local d="$1/suite-$2"; echo "$d/note-locks $3 $d/chains $d/verify-slots $d/transcripts $d/note-writers "; }
  B="$tmp/backstops-$k"; mkdir -p "$B"
  # A function cannot run under `env -u`, so the knob is unset in the command substitution's own subshell.
  ok "$(unset THREAD_TEST_EVENTS_DIR; THREAD_NOTE_LOCK_DIR=/zz/locks THREAD_EVENTS_DIR=/zz/events bs "$B")" \
    "$(sub "$B" 0 "$B/suite-0/events")|t0|$(sub "$B" 1 "$B/suite-1/events")|t1|outer /zz/locks /zz/events|" \
    "$n: suite_backstops: two concurrent suites read different note-lock, events and chain-copy dirs (and the rest), the caller's untouched"
  K="$tmp/backstops-knob-$k"; mkdir -p "$K"
  ok "$(THREAD_TEST_EVENTS_DIR=/zz/knob THREAD_NOTE_LOCK_DIR=/zz/locks THREAD_EVENTS_DIR=/zz/knob bs "$K")" \
    "$(sub "$K" 0 /zz/knob)|t0|$(sub "$K" 1 /zz/knob)|t1|outer /zz/locks /zz/knob|" \
    "$n: suite_backstops: … under THREAD_TEST_EVENTS_DIR every suite keeps the knob's events dir"
done

# ---- slot_others writes no bytecode beside verify-slot.py (p64-4) -------------------------------------------------
# Its python runs isolated (-I), which ignores PYTHONDONTWRITEBYTECODE, and run.sh calls it before its tree check's
# stamp, so that check never sees a pyc the load writes. A fresh copy of the two files, so no older pyc hides one.
T="$tmp/bytecode"; mkdir -p "$T/tests/lib" "$T/skills/execute/scripts"
cp tests/lib/test-jobs.sh "$T/tests/lib/"; cp skills/execute/scripts/verify-slot.py "$T/skills/execute/scripts/"
got=$(cd "$T" && THREAD_VERIFY_SLOTS_DIR="$tmp/bytecode-pool" bash -c '. tests/lib/test-jobs.sh; slot_others')
[ -e "$T/skills/execute/scripts/__pycache__" ] && got="$got pycache" || got="$got none"
ok "$got" "0 none" "slot_others: an empty pool reads 0, and loading verify-slot.py writes no __pycache__ beside it"

# ---- run.sh uses it ----------------------------------------------------------------------------------------
run=$(cat tests/run.sh)
has "$run" '. tests/lib/test-jobs.sh' "run.sh sources tests/lib/test-jobs.sh"
has "$run" 'max_jobs=$(suite_cap "" "$pool_others") || {' \
  "run.sh: the cap comes from suite_cap with the pool's other runs, and a bad THREAD_TEST_JOBS stops the run"
# p64-4: the pool is read while it is still the caller's, before run.sh points HOME, XDG_STATE_HOME and the slots dir at
# scratch and unsets VERIFY_SLOT_HELD; read after any of them it is always empty (an order, so a source check).
lno() { grep -n${2:-} -- "$1" tests/run.sh | head -1 | cut -d: -f1; }
p=$(lno 'pool_others=$(slot_others "${VERIFY_SLOT_HELD:-}")' F); bad=""
for later in 'export HOME="$scratch/home"' 'unset XDG_STATE_HOME' 'export THREAD_VERIFY_SLOTS_DIR="$scratch/verify-slots"'; do
  l=$(lno "$later" F); [ -n "$p" ] && [ -n "$l" ] && [ "$p" -lt "$l" ] || bad="$bad [$later]"
done
l=$(lno '^unset VERIFY_SLOT_HELD$'); [ -n "$p" ] && [ -n "$l" ] && [ "$p" -lt "$l" ] || bad="$bad [unset VERIFY_SLOT_HELD]"
ok "${bad# }" "" "run.sh: the pool's other runs are read before the HOME swap, the scratch slots dir and the marker's unset"
has "$run" 'echo "== suites: at most $max_jobs at a time"' "run.sh prints the cap"
ok "$(awk '/^spawn\(\) \{/{on=1} on && /wait_for_room "\$max_jobs"/{print "y"; exit} on && /^\}/{exit}' tests/run.sh)" y "run.sh: spawn() waits for room first"
# p64-5: one pool. Each node file is a spawned entry of its own, waiting for room like a shell suite, bounded at 20
# minutes by node's --test-timeout and watched at NODE_FILE_BOUND; no second set of slots is left.
has "$run" 'spawn "$t" "$node_bound" node tests/lib/node-run.mjs --test-timeout=1200000 --tally="$scratch/$n.tally" "$t"' \
  "run.sh: each node file is spawned as one pool entry, bounded at 20 minutes, through node-run.mjs's tally mode"
ok "$(grep -c -e '--test-concurrency' tests/run.sh)" 0 "run.sh: no --test-concurrency is left, so node has no slots beside the pool's"
ok "$(grep -c 'node_bound=${flat:-$NODE_FILE_BOUND}' tests/run.sh)" 1 \
  "run.sh: a node file's watch is NODE_FILE_BOUND, or THREAD_SUITE_BOUND's flat bound when it is set"
# ---- the real bounds clear macOS CI: PR #373's first CI run (factor 3) killed tests/unfinished-rollout.test.sh at 336 s
# and tests/leg.test.sh at 1581 s, both healthy. The slowest passing macos-latest times seen, 19 jobs (PR full runs and
# master's shards, 2026-11-10 to 11), each needing a bound at least 1.5x it from the real tests/shard-weights.tsv; node's
# --test-timeout bounds a whole file (the largest .mjs row of tests/shard-weights.tsv, macOS CI seconds since p49-3,
# checked below).
# Five rows are the slowest passes in master's full-suite.yml macOS shards from 2026-11-16T15:00Z (every run after the
# p54-9 split) to 2026-11-19, 91 jobs with a runner (three jobs of run 44233636618's attempt 2, copies of its attempt
# 1's with byte-identical logs, left out): tests/leg.test.sh's 346 s is job 133466978593 (run 43915096074),
# tests/leg-land.test.sh's 311 s job 134635171186 (run 44255215631), tests/leg-rank.test.sh's 228 s job 133442993019
# (run 43908296469), tests/leg-security.test.sh's 467 s job 134402170137 (run 44185887550), and
# tests/primary-refresh.test.sh's 834 s job 134908870859 (run 44334915422).
# skills/execute/tests/reconcile-rollout-standing.test.sh's 317 s is job 148000379852 (run 48209987124, 2026-12-09), the
# slowest of its six passes in p64-6's 22 macOS shard jobs since p64-1 (119 to 317 s, median 278; that first window's
# slowest was 271 s, job 133719463294), so tests/shard-weights.tsv floors its weight at 40 (480 s, 1.51x; 34 gives
# 408 s, 1.29x, and its measured 29.5 354 s). In those 22 jobs every other suite's bound is at least 2.25x its slowest
# pass (skills/execute/tests/reconcile-rollout-descope.test.sh, 414 s over 184).
# The other rows were checked against the first window's slowest pass and none is under it: lead-integrate 528,
# unfinished-rollout 299, land 280, fast-tier 425, reconcile-rollout-queue 331 and serial-chains 275 s. A FAILED cut
# line is not a pass, so the two cut-run estimates below stand. Every suite with no row here has a bound from the
# 2026-11-19 weights at least 2.3x its slowest pass in that window (skills/execute/tests/reconcile-rollout.test.sh,
# 348 s over 146).
# Three rows are master's macOS shard 3/4, 2026-11-17 to 18, and two of them are estimates, since that shard cut those
# runs at their bounds: a cut run's full time is its cut seconds over the share of a lone local run's time its last
# check had reached (tests/shard-weights.tsv's header holds the reading).
# skills/execute/tests/reconcile-rollout-queue.test.sh's 535 s is job 134402170137 (run 44185887550), cut at 355 s
# after check 242 of 342, about two thirds of the local run's time (it passed at 331 s in job 134564415416, and job
# 134224807065 cut it at check 338, about 362 s); its 804 s bound (floored weight 67) leaves 1.5x over the 535 s.
# tests/fast-tier.test.sh's 680 s is job 134564415416 (run 44233636618), cut at 300 s after its R8, 44% of the local
# run's time (job 134575108240 cut it after R10, 49%, about 610 s; it passed at 259 s in job 134542390531); its 1068 s
# bound (weight 89, measured, over its floor of 86) leaves 1.57x over the 680 s. tests/serial-chains.test.sh's 275 s is
# job 134402170137, where it passed.
# A weights regenerate or a factor change that would kill one of them on CI is red here first.
ci_max="tests/leg.test.sh 346
tests/leg-land.test.sh 311
tests/leg-rank.test.sh 228
tests/leg-security.test.sh 467
tests/lead-integrate.test.sh 735
tests/unfinished-rollout.test.sh 613
tests/primary-refresh.test.sh 834
tests/land.test.sh 297
tests/fast-tier.test.sh 680
skills/execute/tests/reconcile-rollout-queue.test.sh 535
skills/execute/tests/reconcile-rollout-standing.test.sh 317
tests/serial-chains.test.sh 275"
bounds=$(printf '%s\n' "$ci_max" | awk '{print $1}' | bash -c '. tests/lib/test-jobs.sh; suite_bounds tests/shard-weights.tsv')
bad=""
while read -r t m; do
  b=$(printf '%s\n' "$bounds" | awk -F'\t' -v t="$t" '$1 == t { print $2 }')
  [ "$((${b:-0} * 2))" -ge "$((m * 3))" ] || bad="$bad $t=${b:-none}<1.5x$m"
done <<< "$ci_max"
ok "${bad# }" "" "run.sh: each suite's bound from the real weights is at least 1.5x its slowest macOS CI time (a pass, or a cut run's estimate)"
# The node rows of the real tests/shard-weights.tsv (p64-6): macOS CI seconds per file (its header holds the source).
# node_n rows, node_sum their seconds, node_max the largest row and node_slowest its file (a tie goes to the first path,
# as shard.py --order breaks it). The --test-timeout check, the first-file check and the long-pole guard read them.
read -r node_n node_sum node_max node_slowest < <(LC_ALL=C awk -F'\t' '!/^#/ && NF == 2 && $2 ~ /\.mjs$/ {
  n++; s += $1; if (n == 1 || $1 + 0 > m + 0 || ($1 + 0 == m + 0 && $2 < f)) { m = $1 + 0; f = $2 } }
  END { printf "%d %s %s %s\n", n, s + 0, m + 0, (n ? f : "-") }' tests/shard-weights.tsv)
ok "$([ "${node_n:-0}" -gt 0 ] && echo ok || echo "no .mjs row")" ok "tests/shard-weights.tsv holds node rows, which the checks below read"
nt=$(grep -o 'test-timeout=[0-9]*' tests/run.sh | head -1); nt=${nt#test-timeout=}
ok "$(awk -v nt="${nt:-0}" -v m="${node_max:-0}" 'BEGIN { print (nt + 0 >= m * 1500) ? "ok" : nt " ms" }')" ok \
  "run.sh: node's --test-timeout is at least 1.5x the slowest node file's macOS CI seconds (the largest .mjs row of tests/shard-weights.tsv, $node_max s)"
nfb=$(bash -c '. tests/lib/test-jobs.sh; echo "$NODE_FILE_BOUND"')
ok "$(awk -v nt="${nt:-0}" -v b="${nfb:-0}" 'BEGIN { print (b * 1000 > nt + 0 && nt + 0 > 0) ? "ok" : b " s against " nt " ms" }')" ok \
  "test-jobs.sh: NODE_FILE_BOUND ($nfb s) is above node's --test-timeout, so the watch never pre-empts node's own cancel"
# The long pole (p49-3): each of full-suite.yml's shards runs THREAD_TEST_JOBS entries at a time, so it lasts at least
# its slowest entry, however the split balances the sums. The slowest node file stays within 1.5x a fair slot, the node
# seconds over shards x jobs, or no split can bring the shards within 1.5x of each other: past it, split the file (p49-3
# split reflect-weekly, reflect-attention and reflect-ledger). Since p64-5 a shard's shell suites share those slots with
# its node files, so a fair slot of node's seconds alone is a conservative bound: it is the smaller one, and trips first.
# tests/ci-workflows.test.mjs W4 pins both numbers: the run line's N against the shard matrix, and the shard step's
# THREAD_TEST_JOBS.
shards=$(grep -oE -- '--shard \$\{\{ matrix\.shard \}\}/[0-9]+' .github/workflows/full-suite.yml | head -1 | sed 's|.*/||')
jobs=$(grep -oE 'THREAD_TEST_JOBS: "[0-9]+"' .github/workflows/full-suite.yml | head -1 | tr -dc 0-9)
pole=$(awk -v m="${node_max:-0}" -v s="${node_sum:-0}" -v k="${shards:-0}" -v j="${jobs:-0}" 'BEGIN {
  if (k < 1 || j < 1) { print "no --shard .../N or THREAD_TEST_JOBS in full-suite.yml"; exit }
  b = 1.5 * s / (k * j)
  if (m <= b) print "ok"; else printf "%s s > %.1f s, 1.5x %s s over %d shards x %d jobs\n", m, b, s, k, j }')
ok "$pole" ok \
  "full-suite.yml: the slowest node file ($node_slowest, $node_max s) is within 1.5x a fair slot of node's seconds over ${shards:-?} shards x ${jobs:-?} jobs"
has "$run" 'flat=$(flat_bound) || {' "run.sh: a bad THREAD_SUITE_BOUND stops the run"
ok "$(awk '/^spawn\(\) \{/{on=1} on && /set -m; "\$@"/{a=1} on && /watch_group "\$pid" "\$bound"/{b=1} on && /^\}/{exit} END{print (a && b) ? "y" : "n"}' tests/run.sh)" y \
  "run.sh: spawn() runs each suite as a process group of its own, watched by watch_group"
ok "$(awk '/^spawn\(\) \{/{on=1} on && /bound=\$\(bound_or_unweighted "\$2"\) \|\|/{print "y"; exit} on && /^\}/{exit}' tests/run.sh)" y \
  "run.sh: spawn() passes its bound through bound_or_unweighted, so a missing bound never leaves a suite unbounded"
ok "$(awk '/^stop_suites\(\) \{/{on=1} on && /end_groups "\$SUITE_STOP_GRACE"/{print "y"; exit} on && /^\}/{exit}' tests/run.sh)" y \
  "run.sh: stop_suites() ends the live groups through end_groups (TERM, then KILL after the grace)"
has "$run" 'export THREAD_VERIFY_SLOTS_DIR="$scratch/verify-slots"' "run.sh: the verify slots stay in scratch"
ok "$(awk '/^spawn\(\) \{/{on=1} on && /^    suite_backstops "\$scratch\/suite-\$n"/{a=1} on && a && /set -m; "\$@"/{print "y"; exit} on && /^\}/{exit}' tests/run.sh)" y \
  "run.sh: spawn() gives each suite its own backstop dirs (suite_backstops, in its background block) before it runs it"
has "$run" 'sh_tests=($(ls -S skills/execute/tests/*.test.sh tests/*.test.sh))' \
  "run.sh: the shell suites are listed largest first (the listing order, and the pool's size fallback)"
# `ls -S` is word-split into the array, so no suite path may hold whitespace.
ok "$(ls skills/execute/tests/*.test.sh tests/*.test.sh | grep -c '[[:space:]]')" 0 "no shell suite path holds whitespace (run.sh word-splits ls -S)"
# CI pins the cap and keeps its job name (ADR 0025).
ci=$(cat .github/workflows/test.yml)
has "$ci" 'THREAD_TEST_JOBS: "4"' "CI pins THREAD_TEST_JOBS to 4"
has "$ci" 'name: make test (ubuntu-latest)' "CI keeps its job name (the required-check context)"
has "$ci" 'runs-on: ubuntu-latest' "CI's PR check runs on ubuntu"
ok "$(grep -c 'macos-' .github/workflows/test.yml)" 0 "CI's PR check runs on ubuntu alone: test.yml names no macos- runner (ADR 0084 d3)"
# The Slow tier (p54-1, ADR 0084 d3): GitHub's PR check leaves it out, run.sh unsets the flag so no suite inherits it,
# and master's full suite never sets it. tests/fast-tier.test.sh G1-G6 pins what the flag does.
has "$ci" 'THREAD_SKIP_SLOW: "1"' "CI's PR check sets THREAD_SKIP_SLOW=1"
has "$run" 'skip_slow=${THREAD_SKIP_SLOW:-}' "run.sh captures THREAD_SKIP_SLOW"
ok "$(grep -c '^unset THREAD_SKIP_SLOW$' tests/run.sh)" 1 "run.sh unsets THREAD_SKIP_SLOW, so no suite inherits it"
ok "$(grep -c THREAD_SKIP_SLOW .github/workflows/full-suite.yml)" 0 "master's full-suite.yml never sets THREAD_SKIP_SLOW"

# ---- one pool, longest first (p54-3, p64-5): run.sh orders the merge-task self-tests, every shell suite and every
# node file together with shard.py --order from tests/shard-weights.tsv's measured seconds and spawns them in that order
# (tests/fast-tier.test.sh F23 and F27 run it on a fixture). From the real weights, the largest row among the collected
# entries goes first, and the first node file is the slowest one.
collected=$(printf '%s\n' @merge-task-self-tests skills/execute/tests/*.test.sh tests/*.test.sh skills/execute/tests/*.test.mjs tests/*.test.mjs tests/contracts/*.test.mjs)
merged=$(printf '%s\n' "$collected" | python3 tests/lib/shard.py --order)
heaviest=$(printf '%s\n' "$collected" | LC_ALL=C awk -F'\t' 'NR == FNR { if (!/^#/ && NF == 2) w[$2] = $1 + 0; next }
  ($0 in w) && (f == "" || w[$0] > m || (w[$0] == m && $0 < f)) { m = w[$0]; f = $0 } END { print f }' tests/shard-weights.tsv -)
ok "$(printf '%s\n' "$merged" | head -1)" "${heaviest:-none}" \
  "run.sh: from the real weights, the pool's first entry is the largest row among the collected entries ($heaviest)"
ok "$(printf '%s\n' "$merged" | grep -m1 '\.mjs$')" "$node_slowest" \
  "run.sh: … and its first node file is the slowest, the largest .mjs row ($node_slowest)"
ok "$(ls skills/execute/tests/*.test.mjs tests/*.test.mjs tests/contracts/*.test.mjs | grep -c '[[:space:]]')" 0 \
  "no node test path holds whitespace (run.sh word-splits shard.py's order)"

# ---- the bytecode cache (p54-3, ADR 0084 d4): run.sh warms a scratch prefix once and exports it to every suite ---------
has "$run" 'export PYTHONPYCACHEPREFIX="$scratch/pyc"' "run.sh exports a scratch bytecode prefix to every suite and node file"
has "$run" 'python3 -m compileall -q' "run.sh warms it with compileall"
# leg.py loads reconcile-rollout.py by path after `sys.dont_write_bytecode = True`, which stops a write and never a read.
# A marker .pyc for the engine, in a prefix of this suite's own (the run's shared prefix is never written): leg.py run
# under it prints the marker, so a script a suite runs reads its bytecode from the prefix. PYTHONDONTWRITEBYTECODE is
# unset for that run, so it would write if it could, and the tree still gets no bytecode.
rr=$(cd skills/execute/scripts && pwd -P)/reconcile-rollout.py
P="$tmp/pyc"; : > "$tmp/pyc.stamp"
PYTHONPYCACHEPREFIX="$P" python3 - "$rr" <<'PY'
import importlib.util, marshal, os, sys
src = sys.argv[1]; st = os.stat(src)
pyc = importlib.util.cache_from_source(src)
os.makedirs(os.path.dirname(pyc), exist_ok=True)
code = compile('print("zz-pyc-marker"); raise SystemExit(7)', src, "exec")
with open(pyc, "wb") as f:  # PEP 552's timestamp header: magic, flags 0, the source's mtime and size
    f.write(importlib.util.MAGIC_NUMBER + (0).to_bytes(4, "little") + (int(st.st_mtime) & 0xFFFFFFFF).to_bytes(4, "little")
            + (st.st_size & 0xFFFFFFFF).to_bytes(4, "little") + marshal.dumps(code))
PY
# legs [<python flag>]: leg.py's status verb on a note that does not exist; it loads the engine before it reads the note.
legs() { HOME="$tmp" python3 "$@" skills/execute/scripts/leg.py status --rollout "$tmp/zz-none.md" 2>&1; }
got=$(PYTHONPYCACHEPREFIX="$P" PYTHONDONTWRITEBYTECODE='' legs); grc=$?
ok "$grc|$got" "7|zz-pyc-marker" "bytecode cache: leg.py reads the engine's bytecode from the prefix, its dont_write_bytecode notwithstanding"
got=$( (unset PYTHONPYCACHEPREFIX; legs) | grep -c zz-pyc-marker)
ok "$got" 0 "bytecode cache: … control: with no prefix it compiles the source and never sees the marker"
ok "$(find skills hooks -newer "$tmp/pyc.stamp" \( -name '*.pyc' -o -name __pycache__ \) -print | head -3)" "" \
  "bytecode cache: … and neither run left bytecode or a __pycache__ in the tree"
# run.sh's own prefix: exported to this suite, warmed with the engine's .pyc, and the one a real engine load reads.
if [ -n "${PYTHONPYCACHEPREFIX:-}" ]; then
  warm=$(python3 -c 'import importlib.util, sys; print(importlib.util.cache_from_source(sys.argv[1]))' "$rr")
  if [ "${warm#"$PYTHONPYCACHEPREFIX"/}" = "$warm" ]; then got="outside the prefix: $warm"
  elif [ -f "$warm" ]; then got=y; else got="no $warm"; fi
  ok "$got" y \
    "bytecode cache: run.sh's prefix holds the engine's warmed .pyc"
  ok "$(legs -v | grep -cF "code object from '$warm'")" 1 \
    "bytecode cache: … and leg.py's engine load reads it"
  # Under a prefix python never reads a __pycache__, so the stdlib (and PyYAML, where it is installed) is warmed too, or
  # every launch of every suite would compile it.
  got=$(python3 -c 'import argparse, importlib.util, os, sys
mods = [argparse]
try:
    import yaml; mods.append(yaml)
except ImportError:
    pass
print(" ".join(m.__name__ for m in mods if not os.path.isfile(importlib.util.cache_from_source(m.__file__))))')
  ok "$got" "" "bytecode cache: … and holds the stdlib's and PyYAML's bytecode too (argparse, yaml)"
else
  ok "unset" "set" "bytecode cache: PYTHONPYCACHEPREFIX is set (run this suite through bash tests/run.sh)"
fi

echo; [ "$fail" -eq 0 ] && echo "test-jobs: ALL PASS" || echo "test-jobs: SOME FAILED"
exit "$fail"
