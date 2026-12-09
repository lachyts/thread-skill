#!/usr/bin/env bash
# The one test entrypoint. `make test` is the full suite (the self-rollout's completion verifier); `make test-fast`
# (`--fast`) is the fast tier (ADR 0073 d1), which its verifier runs with THREAD_SKIP_SLOW=1 (CLAUDE.md's Verifier:,
# p54-8); `--only <test file>...` runs the named files; `--shard K/N` runs shard K of the full suite split N ways (CI's
# full-suite.yml, ADR 0073 d3) and `--shard-plan N` prints that split and runs nothing; `--fast --shard K/N` and
# `--fast --shard-plan N` do the same for the fast tier's selection (p54-10, ADR 0084 d4), so a PR's check can run it
# as several jobs. bash 3.2-compatible (macOS).
#
# Modes. Every mode runs the always-run steps (bash and python syntax, the workflow parse, the fast-tier map check)
# and ends with the check that the run wrote nothing into the checkout. Full mode then runs every suite. --fast runs
# only the test files tests/lib/fast-tier.py selects for the diff from THREAD_VERIFY_BASE (ADR 0062), read through
# tests/fast-tier.map, and the full suite when the selector prints FULL (its header says when: an untracked path no map
# line places is left out instead). --only runs the named collected files, and never the merge-task self-tests.
# --shard K/N runs shard K of the split tests/lib/shard.py makes of the merge-task self-tests and every collected test
# (its docstring holds the rules; the self-tests run in shard 1), so the N shards together run the full suite exactly
# once; a shard.py failure is a red `shard split` step, never a green run of nothing. --shard-plan N prints shard.py's
# `<k><TAB><entry>` lines for the same entries and exits before any step, writing nothing.
#
# The fast tier's shards (p54-10, ADR 0084 d4). `--fast --shard K/N` selects first, exactly as --fast does (its
# full-suite fallbacks and the Slow tier's filter included), then hands that selection, in run.sh's order, to shard.py
# and runs shard K of it, so the N shards together run the selection exactly once. The merge-task self-tests run only
# when the selection holds them, and then in shard 1. A selection smaller than N leaves some shards nothing but the
# always-run steps, and such a shard passes. `--fast --shard-plan N` selects (its `== fast tier` and `== slow tier`
# lines go to stderr), prints the split of the selection on stdout and exits before any step. --fast comes first:
# `--shard K/N --fast` exits 2.
#
# The Slow tier (p54-1, ADR 0084 d3). THREAD_SKIP_SLOW=1 (GitHub's check sets it on each shard's
# `bash tests/run.sh --fast --shard K/3` step, and CLAUDE.md's Verifier: for the Mac's verify, an agent's Checkpoint
# and Integration, p54-8) leaves the SLOW suites tests/fast-tier.map declares out of a --fast run, after the selection
# (fast_select), so the full-suite fallbacks (a FULL line, a selector failure, unreadable select output) leave them
# out too; a SLOW suite the diff itself edits still runs (fast-tier.py's `slow` prints it KEPT). The run prints one
# `== slow tier: left out <N> suites (THREAD_SKIP_SLOW=1)` line naming the ones it removed, then a
# `   kept, the diff edits it:` line when it kept one. A failed `slow` leaves nothing out and says so. Empty or unset
# is off; any other value than 1 exits 2 before any step. --fast --shard and --fast --shard-plan read it as --fast
# does, before the split. Full mode, --only, and --shard and --shard-plan without --fast ignore it, so master's full
# suite and the completion verifier run the Slow tier, and so does --fast without it (a bare `make test-fast`).
# run.sh unsets it, so no suite or inner run inherits it.
#
# Hermetic by construction: HOME and the global git config point into a temp dir, so any stray default
# (reconcile-rollout.py's vault Tasks dir, the Stop hook's ~/.claude/rollout-driver, a git identity) lands in
# temp instead of the real vault or ~/.claude. PYTHONDONTWRITEBYTECODE keeps __pycache__ out of the tree.
#
# The bytecode cache (p54-3, ADR 0084 d4). PYTHONPYCACHEPREFIX points every suite and node file at scratch's pyc/, which
# the run warms once (`python3 -m compileall`, which writes there under PYTHONDONTWRITEBYTECODE=1) before any suite
# starts, so a script that loads the engine by path (leg.py's reconcile-rollout.py, about 1,500 launches in
# tests/leg*.test.sh) reads it compiled instead of compiling 1.1 MB each time: leg.py's launch measured 172 ms without
# the cache and 87 ms with it. The scripts' `sys.dont_write_bytecode` stops only writes, never a read, so no script
# changes, and the warm writes nothing into the checkout (the tree check below still holds). The warm compiles skills/
# and hooks/, then the interpreter's stdlib and PyYAML: under a prefix python reads every module's bytecode from the
# prefix and never from a __pycache__, so an unwarmed stdlib would be compiled at each launch (a script importing
# argparse, json, re and subprocess measured 31 ms without a prefix, 94 ms with an empty one). A suite's own copy of
# skills/ in a temp tree (tests/pushed-base.test.sh, tests/self-rollout-check.test.sh) has other paths, so it compiles
# its own scripts as before. THREAD_TEST_WARM_STDLIB=0 leaves the stdlib and PyYAML half out of the warm, for a nested
# run that launches only a handful of pythons: each warm compiles about 560 stdlib modules (about 0.75 s wall and 4
# CPU-s on a 12-core Mac), and tests/fast-tier.test.sh's 30-odd fixture runs, which set it, took that suite from
# master's 54-77 s to 119-133 s without it (68-69 s with it, measured back to back on one Mac). Empty, unset or 1 warms
# both halves; any other value exits 2 before any step. run.sh unsets it, so no suite and no inner run inherits it.
#
# Discovery is by explicit globs, not bare `node --test` (which walks the whole tree): node:test files and plain
# exit-code scripts both run through tests/lib/node-run.mjs, node:test's run() (the runner `node --test` uses, with its
# exit codes; the "Capped" paragraph says why it is not the CLI); shell suites and the merge-task self-tests run
# concurrently. New suites join by filename — including the protocol 4 branch's, unchanged.
#
# Reporting (p43-6, #327 finding 2). Each suite and each step prints one `<label>: ok (<N>s)` or `<label>: FAILED
# (<N>s)` line the moment it ends, N its own seconds, so a run cut part-way (a CI job at its timeout-minutes) still
# shows every suite that finished, and its times; a suite with no line was still running. Once every background suite
# has ended, each one's output prints grouped under `== <label>`, in spawn order, and only then does node run. The
# verdict line carries the whole run's seconds. Node's phase prints the spec reporter on every node line (p49-4,
# pinned in tests/lib/node-run.mjs), so CI (node 24) and the Mac print alike.
#
# Capped (p23-4): at most `suite_cap` background suites run at once (tests/lib/test-jobs.sh: THREAD_TEST_JOBS,
# else max(2, ceil(2 x cores / (3 x runs))), runs this one and the other runs holding a slot in the machine's verify-slot
# pool, read near the top before the pool is pointed at scratch (p64-4): 8 alone on 12 cores, 4 beside one other run),
# and node runs that many test files at once. The suites spawn
# roughly longest-first: the two merge-task self-tests, then the shell suites by file size, largest first (`ls -S`;
# no suite path holds a space, tests/test-jobs.test.sh pins it), so no static list can drift. Node's files go longest
# first by their measured seconds (p54-3): tests/lib/shard.py --order sorts them from tests/shard-weights.tsv (its node
# section; a file it has no seconds for is weighed by its size), and tests/lib/node-run.mjs runs them in that order,
# since `node --test` sorts its arguments by path. A failed --order keeps the glob's order and says so on stderr.
# THREAD_VERIFY_SLOTS_DIR points into scratch, so a suite that takes a verify slot (verify-slot.py) never waits on
# the machine's pool, nor an inner `make test` on its outer wrapper's slot.
#
# Each suite's own backstops (p64-3). The backstop dirs exported below (THREAD_EVENTS_DIR, THREAD_TRANSCRIPTS_DIR,
# THREAD_VERIFY_SLOTS_DIR, THREAD_CHAIN_COPY_DIR, THREAD_NOTE_LOCK_DIR, THREAD_NOTE_OVERLAP_DIR) are the run's set, which
# the steps and node read; spawn gives each spawned suite (the merge-task self-tests and every shell suite) a set of its
# own under scratch's suite-<n>/ (tests/lib/test-jobs.sh's suite_backstops), so two suites running at once that set no
# dir of their own never share one: the note-lock dir holds fixed-name Mac-wide state (standing-spend.lock, trickle.lock,
# trickle-claims.json, origin-lane.lock, trigger.lock). THREAD_TEST_EVENTS_DIR, when set, stays every suite's events dir.
# Node's files keep the run's one set until p64-5 merges the pools.
#
# Bounded (#327 finding 6, estate ADR 0011 d3: a liveness bound, never a tight wall-clock one). Each spawned suite runs
# as a process group of its own (`set -m` around its spawn), watched by tests/lib/test-jobs.sh's watch_group: past its
# bound the whole group is TERMed, then KILLed, and the suite ends `<label>: FAILED (<N>s)` plus a `<label>: timed out
# after <B>s` line, also in its block and its failure-list line; it fails even when it exits 0 on its TERM. Its block
# also names the fix for a healthy suite that has only grown slower: regenerate tests/shard-weights.tsv, or set
# THREAD_SUITE_BOUND. The bound is suite_bounds's (12x the suite's measured seconds in tests/shard-weights.tsv rounded
# up, 300 s floor, 1200 s with no weight; test-jobs.sh says why 12x); THREAD_SUITE_BOUND (seconds) sets one flat bound
# for every suite instead. A
# bound that is not a positive integer (an entry suite_bounds printed no line for) falls back to the 1200 s, and spawn
# prints a `run.sh: <label>: no liveness bound` line. The bound counts the suite's awake seconds, not elapsed ones
# (watch_group's rule), so a Mac asleep through the run or a Ctrl-Z on it does not count against it. Since no suite
# shares run.sh's process group any more, a TERM, INT or HUP to run.sh ends every live suite's group before it exits:
# TERM, then KILL after SUITE_STOP_GRACE (5 s, under a verify slot guard's 10 s). Node bounds each test file at 1200 s
# (`--test-timeout`, which bounds a whole file as well as each test, from the file's own start: node 22 and 23.9 cancel
# a file of three 1.5 s tests at a 2 s timeout), a loose liveness bound about 6x the slowest file on macOS CI
# (tests/reflect-weekly.test.mjs, 201.3 s, its median there and the largest .mjs row of tests/shard-weights.tsv, since
# p49-3 split the suite in four); tests/test-jobs.test.sh holds it at least 1.5x that row. node-run.mjs takes the CLI's
# --test-concurrency and --test-timeout and hands them to node:test's run(), the runner `node --test` uses.
set -uo pipefail
cd "$(dirname "$0")/.."
root=$(pwd)
shopt -s nullglob

usage() {
  echo "usage: bash tests/run.sh [--fast [--shard K/N | --shard-plan N] | --only <test file>... | --shard K/N | --shard-plan N]" >&2
  exit 2
}
# fast=1 when the run reads the fast tier's selection: --fast alone (mode fast), or with --shard or --shard-plan.
mode=full; fast=0; only=(); shard_k=; shard_n=
# shard_args <arg>...: --shard K/N or --shard-plan N, the last arguments, into mode, shard_k and shard_n; else usage.
shard_args() {
  case "${1:-}" in
    --shard)
      mode=shard; shift; [ "$#" -eq 1 ] || usage
      case "$1" in */*) shard_k=${1%%/*}; shard_n=${1#*/} ;; *) usage ;; esac
      case "$shard_k" in ''|*[!0-9]*) usage ;; esac
      case "$shard_n" in ''|*[!0-9]*) usage ;; esac
      shard_k=$((10#$shard_k)); shard_n=$((10#$shard_n))
      [ "$shard_k" -ge 1 ] && [ "$shard_k" -le "$shard_n" ] || usage ;;
    --shard-plan)
      mode=plan; shift; [ "$#" -eq 1 ] || usage
      case "$1" in ''|*[!0-9]*) usage ;; esac
      shard_n=$((10#$1)); [ "$shard_n" -ge 1 ] || usage ;;
    *) usage ;;
  esac
}
case "${1:-}" in
  '') ;;
  --fast) mode=fast; fast=1; shift; [ "$#" -eq 0 ] || shard_args "$@" ;;
  --only) mode=only; shift; [ "$#" -gt 0 ] || usage; only=("$@") ;;
  --shard|--shard-plan) shard_args "$@" ;;
  *) usage ;;
esac
# The Slow tier's flag (the header's "The Slow tier"): captured here, then unset below with THREAD_VERIFY_BASE.
skip_slow=${THREAD_SKIP_SLOW:-}
case "$skip_slow" in ''|1) ;; *) echo "make test: THREAD_SKIP_SLOW must be 1 or empty, got '$skip_slow'"; exit 2 ;; esac
# The warm's stdlib half (the header's "The bytecode cache"): captured here, then unset below with THREAD_SKIP_SLOW.
warm_stdlib=${THREAD_TEST_WARM_STDLIB:-1}
case "$warm_stdlib" in 0|1) ;; *) echo "make test: THREAD_TEST_WARM_STDLIB must be 0, 1 or empty, got '$warm_stdlib'"; exit 2 ;; esac
# The worker cap's reading of the machine's verify-slot pool (p64-4, the header's "Capped"): taken here, while HOME,
# XDG_STATE_HOME, THREAD_VERIFY_SLOTS_DIR and VERIFY_SLOT_HELD are still the caller's. Below, the run points HOME and
# the slots dir at scratch and unsets the marker, and a pool read after that is always empty. THREAD_TEST_JOBS, when
# set, is the cap outright, so the pool goes unread; a failed read leaves it empty, which suite_cap reads as one other.
. tests/lib/test-jobs.sh
pool_others=
[ -n "${THREAD_TEST_JOBS:-}" ] || pool_others=$(slot_others "${VERIFY_SLOT_HELD:-}") || pool_others=

export PYTHONDONTWRITEBYTECODE=1
scratch=$(mktemp -d); trap 'rm -rf "$scratch"' EXIT
# The bytecode cache (the header's "The bytecode cache"): warmed by its step below, read by every suite and node file.
export PYTHONPYCACHEPREFIX="$scratch/pyc"

# Pin the real interpreters BEFORE swapping HOME: version-manager shims (asdf, mise, pyenv) resolve the
# global version under $HOME and fail inside the temp one. Their resolved dirs go first on PATH.
node_bin=$(node -p 'process.execPath' 2>/dev/null) || { echo "make test: node not found"; exit 1; }
# One python start gives both the interpreter and its user site: a `pip install --user` PyYAML (which
# next-action.py needs) resolves under $HOME too, so pin the real one and the swap hides nothing the
# scripts import. Read-only use; nothing lands there.
py_info=$(python3 -c 'import site, sys; print(sys.executable); print(site.getuserbase())' 2>/dev/null) \
  || { echo "make test: python3 not found"; exit 1; }
py_bin=${py_info%%$'\n'*}
export PYTHONUSERBASE=${py_info#*$'\n'}
export PATH="$(dirname "$node_bin"):$(dirname "$py_bin"):$PATH"

export HOME="$scratch/home"; mkdir -p "$HOME"
# A refused operator rollouts.toml (p15-4) in the scratch HOME: reconcile-rollout.py resolves an absent
# `parallel_ceiling` through rollout-settings.py, which reads ~/.config/thread/rollouts.toml. Every suite pins
# HOME (an empty dir of its own) on each call that reaches the resolver, so this file is never read by a
# passing run; a missed site fails loudly (`next` exits 1, status's ceiling goes null) instead of silently
# reading whatever the scratch HOME holds.
mkdir -p "$HOME/.config/thread"
printf '%s\n' '# Seeded by tests/run.sh and refused on purpose: a suite that reaches the rollout settings must pin HOME.' \
  '[defaults]' 'parallel_ceiling = 0' > "$HOME/.config/thread/rollouts.toml"
# The Run record (run_record.py, ADR 0032) lands in temp too, whatever the caller exported; each engine-driving
# suite also sets its own (tests/contracts/run-record-hermetic.test.mjs), so this is the backstop. The one knob,
# THREAD_TEST_EVENTS_DIR, points every such suite at another dir instead: `THREAD_TEST_EVENTS_DIR=<a regular
# file>/events make test` runs them all against an unwritable record (p15-2: recording never breaks a verb).
# The suites that read the record (run-record, the fold and record suites) keep their own dir.
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$scratch/events}"; unset XDG_STATE_HOME
# The session transcripts the weekly reading's attention ledger reads (attention.py, p30-7) stay in temp too: an empty
# dir, so no suite reads this Mac's own sessions; each suite that reads transcripts sets its own.
mkdir -p "$scratch/transcripts"; export THREAD_TRANSCRIPTS_DIR="$scratch/transcripts"
# The Claude config dir a lead's session exports is unset too (p57-4), so every ${CLAUDE_CONFIG_DIR:-$HOME/.claude} read
# (record-entry's refused-Login transcript read, the journal dir, self-rollout-check.sh's registry) lands in the scratch
# HOME's empty .claude, as on CI, where it is never set; each suite that reads one sets its own.
unset CLAUDE_CONFIG_DIR
# The machine's verify slots (verify-slot.py, p23-4) stay in temp too: each suite that reaches a pool exports its
# own (tests/contracts/verify-slot-hermetic.test.mjs), so this is the backstop.
export THREAD_VERIFY_SLOTS_DIR="$scratch/verify-slots"
# A serial chain's Chain copies (leg.py copies, ADR 0067 d2) stay in temp too: each suite that makes one exports its own
# (the tests/leg*.test.sh suites), so this is the backstop that keeps a missed site out of ~/.local/state/thread/chains.
export THREAD_CHAIN_COPY_DIR="$scratch/chains"
# The Security check (security-check.py, execute § 3 `security_checks`) never reaches the real OSV under test: a closed port, so
# a case that forgets its own stub reads `advisories not checked`, never the network; an inherited THREAD_GITLEAKS is unset, so
# each suite pins its own stub (or finds the real gitleaks itself). Each suite that reaches either sets its own: the backstop.
export THREAD_OSV_URL=http://127.0.0.1:9; unset THREAD_GITLEAKS
# The gate and the lead's Integration verify run this whole suite inside a verify slot, whose command sees
# VERIFY_SLOT_HELD=1 (verify-slot.py, p34-1): unset, so no suite reads its own runs as already inside a slot.
unset VERIFY_SLOT_HELD
# The fast tier reads its reach from that diff base, so it is captured first, then unset below.
verify_base=${THREAD_VERIFY_BASE:-}
# The lead's verify exports its diff base to the suite it runs (ADR 0062): unset, so no inner verify inherits the outer one's.
unset THREAD_VERIFY_BASE
# The Slow tier's flag, captured above: unset, so no suite and no inner `make test-fast` inherits GitHub's or the
# Verifier's (CLAUDE.md's `THREAD_SKIP_SLOW=1 make test-fast`).
unset THREAD_SKIP_SLOW
# The warm's stdlib knob, captured above: unset, so no suite's inner run inherits a fixture run's 0.
unset THREAD_TEST_WARM_STDLIB
# The Mac's own evidence of a stop (reconcile-rollout.py machine_times: kern.boottime, kern.waketime, `pmset -g log`,
# p29-10) is never read under test: `{}` is no boot and no sleep, so no suite infers a stop from this Mac's history.
# Each suite that tests the stops sets its own.
export THREAD_MACHINE_TIMES='{}'
# The Heat hold's reading (verify-slot.py heat_level, estate ADR 0009 d5) is pinned at nominal, so a hot Mac never
# flips an assertion and an inner `make test` never waits on the real heat; each suite that reaches it pins it too.
export THREAD_HEAT_LEVEL=0
# The note save lock (reconcile-rollout.py's _note_lock_path): one lock file per note directory, in temp like the rest.
export THREAD_NOTE_LOCK_DIR="$scratch/note-locks"
# The Note overlap hook's writer records and default debug log (hooks/vault-note-overlap.py, ADR 0067 d6) stay in temp
# too: its suite sets its own, so this is the backstop; an inherited debug file is unset, so no call logs outside temp.
export THREAD_NOTE_OVERLAP_DIR="$scratch/note-writers"; unset THREAD_NOTE_OVERLAP_DEBUG
export GIT_CONFIG_GLOBAL="$scratch/gitconfig"
# A git hook running `make test` exports GIT_DIR & co. (and `git -c ...` exports GIT_CONFIG_PARAMETERS);
# left set, every git call below and every suite's temp-repo git call (commits, pushes included) would land
# on this checkout's repo and its real remote instead. git's own list of repo-local vars, so none is missed;
# it prints even under a bogus GIT_DIR. Scrubbed before the first git call so the whole runner runs clean.
unset $(git rev-parse --local-env-vars)
git config --global user.name "thread-tests"; git config --global user.email "thread-tests@example.invalid"
git config --global init.defaultBranch main

# Every file the run creates or modifies anywhere in the checkout (untracked dirs and already-dirty files
# included) is newer than this stamp. Finder's .DS_Store churn is the one exemption. The sleep only
# matters where mtimes are whole seconds (APFS and ext4 store nanoseconds, so it is skipped there).
stamp="$scratch/stamp"; : > "$stamp"
python3 -c 'import os,sys; sys.exit(os.stat(sys.argv[1]).st_mtime_ns % 10**9 == 0)' "$stamp" || sleep 1

max_jobs=$(suite_cap "" "$pool_others") || { echo "make test: THREAD_TEST_JOBS must be a positive integer, got '${THREAD_TEST_JOBS:-}'"; exit 2; }
flat=$(flat_bound) || { echo "make test: THREAD_SUITE_BOUND must be a positive integer, got '${THREAD_SUITE_BOUND:-}'"; exit 2; }

fail=0
failed=""
# ended <label> <rc> <start>: the line that says <label> ended, ok or FAILED, and its seconds since <start> (bash's
# SECONDS: no fork, and bash 3.2 has it). One short echo, so two suites ending at once never interleave in a line.
ended() { local w=ok; [ "$2" = 0 ] || w=FAILED; echo "$1: $w ($((SECONDS - $3))s)"; }
step() {  # step <label> <cmd...>
  local label="$1" s=$SECONDS rc; shift
  echo "== $label"
  "$@"; rc=$?
  ended "$label" "$rc" "$s"
  [ "$rc" = 0 ] || { fail=1; failed="$failed
  - $label"; }
}

n=0; labels=(); bounds=()
spawn() {  # spawn <label> <bound> <cmd...> — run in background once there is room, as a process group of its own
  # (stdin /dev/null, as a background job has without job control) watched by watch_group for <bound> seconds; capture
  # output + exit code by index, then print its `ended` line (and a timed-out one) from the background, as it ends.
  # <n>.pid holds the live group's id for stop_suites, emptied once the suite has ended.
  wait_for_room "$max_jobs"
  local label="$1" bound; bound=$(bound_or_unweighted "$2") ||
    echo "run.sh: $label: no liveness bound ('$2'); it gets the unweighted ${bound}s"
  shift 2
  labels[$n]=$label; bounds[$n]=$bound
  {
    s=$SECONDS
    suite_backstops "$scratch/suite-$n"  # its own backstop dirs (the header's "Each suite's own backstops")
    set -m; "$@" > "$scratch/$n.out" 2>&1 < /dev/null & pid=$!; set +m
    echo "$pid" > "$scratch/$n.pid"
    watch_group "$pid" "$bound" "$scratch/$n.timedout" > /dev/null 2>&1 & wd=$!
    wait "$pid" 2>/dev/null; rc=$?
    if [ -e "$scratch/$n.timedout" ]; then
      wait "$wd"  # the group is gone once the watch ends: TERM, then KILL after its grace
      [ "$rc" != 0 ] || rc=124  # a suite that exits 0 on its TERM still ran out of time: it fails
      { echo "run.sh: timed out after ${bound}s (its liveness bound); its process group was killed"
        echo "run.sh: a healthy suite that has only grown slower needs tests/shard-weights.tsv regenerated" \
          "(its header says how), or THREAD_SUITE_BOUND=<seconds>"
      } >> "$scratch/$n.out"
    else
      kill "$wd" 2>/dev/null
    fi
    : > "$scratch/$n.pid"
    echo "$rc" > "$scratch/$n.rc"; ended "$label" "$rc" "$s"
    [ ! -e "$scratch/$n.timedout" ] || echo "$label: timed out after ${bound}s"
  } &
  n=$((n+1))
}
report() {  # report <i> — print that suite's block; a non-zero or missing rc fails the run
  local i="$1" rc why=""
  echo "== ${labels[$i]}"
  cat "$scratch/$i.out" 2>/dev/null
  rc=$(cat "$scratch/$i.rc" 2>/dev/null || echo missing)
  [ ! -e "$scratch/$i.timedout" ] || why=" (timed out after ${bounds[$i]}s)"
  [ "$rc" = 0 ] || { fail=1; failed="$failed
  - ${labels[$i]}$why"; }
}
# stop_suites: end every live suite's process group (their own groups never get a signal sent to run.sh's): TERM, then
# KILL whatever outlives SUITE_STOP_GRACE (end_groups); then the background blocks that watch them.
stop_suites() {
  local f g live=()
  for f in "$scratch"/*.pid; do g=; read -r g < "$f"; [ -z "$g" ] || live+=("$g"); done
  end_groups "$SUITE_STOP_GRACE" ${live[@]+"${live[@]}"}
  for g in $(jobs -p); do kill "$g" 2>/dev/null; done
}
trap 'stop_suites; exit 129' HUP; trap 'stop_suites; exit 130' INT; trap 'stop_suites; exit 143' TERM

sh_files=(skills/*/scripts/*.sh hooks/*.sh tests/*.sh tests/lib/*.sh)
py_files=(skills/*/scripts/*.py hooks/*.py tests/lib/*.py)
wf_files=(skills/*/*.workflow.js skills/*/diagnostics/*.workflow.js)
node_tests=(skills/execute/tests/*.test.mjs tests/*.test.mjs tests/contracts/*.test.mjs)
# Longest first by measured seconds (p54-3, the header's "Capped"); a failed order keeps the glob's.
if [ "${#node_tests[@]}" -gt 0 ]; then
  if ordered=$(printf '%s\n' "${node_tests[@]}" | python3 tests/lib/shard.py --order); then node_tests=($ordered)
  else echo "run.sh: shard.py --order failed, so node takes its files in glob order" >&2; fi
fi
# Largest first: a cheap longest-first order (p23-4), so the long suites start before the cap fills.
sh_tests=($(ls -S skills/execute/tests/*.test.sh tests/*.test.sh))
nl=$'\n'; tab=$'\t'

# --only: every named file is one run.sh collects.
if [ "$mode" = only ]; then
  collected="$nl$(printf '%s\n' ${node_tests[@]+"${node_tests[@]}"} ${sh_tests[@]+"${sh_tests[@]}"})$nl"
  for t in "${only[@]}"; do
    case "$collected" in *"$nl$t$nl"*) ;; *) echo "run.sh: --only $t: not a test file run.sh collects" >&2; usage ;; esac
  done
fi

# What this run runs: run_sh (largest first, as sh_tests), run_node, and the two merge-task self-tests when self_tests=1.
# keep <list>: the entries of sh_tests and node_tests that the newline-separated <list> names, in their order.
keep() {
  local t
  run_sh=(); run_node=()
  for t in ${sh_tests[@]+"${sh_tests[@]}"}; do case "$nl$1$nl" in *"$nl$t$nl"*) run_sh+=("$t") ;; esac; done
  for t in ${node_tests[@]+"${node_tests[@]}"}; do case "$nl$1$nl" in *"$nl$t$nl"*) run_node+=("$t") ;; esac; done
}
run_sh=(${sh_tests[@]+"${sh_tests[@]}"}); run_node=(${node_tests[@]+"${node_tests[@]}"}); self_tests=1

# fast_select: the fast tier's selection (the header's "Modes") into run_sh, run_node and self_tests, the full suite on
# each fallback, then the Slow tier's filter under THREAD_SKIP_SLOW=1 (the header's "The Slow tier"), which drops each
# SLOW suite `slow` prints OUT from whatever the selection chose, the full-suite fallbacks included, and names the ones
# it removed. It prints its `== fast tier` and `== slow tier` lines; --fast --shard-plan sends them to stderr.
fast_select() {
  sel=$(python3 tests/lib/fast-tier.py select ${verify_base:+--base "$verify_base"}); src=$?
  head=${sel%%"$nl"*}; picked=""; case "$sel" in *"$nl"*) picked=${sel#*"$nl"} ;; esac
  kind=${head%%"$tab"*}
  if [ "$src" -ne 0 ]; then
    echo "== fast tier: full suite (selector failed (rc $src))"
  elif [ "$kind" = FULL ] && [ "$head" != FULL ]; then
    echo "== fast tier: full suite (${head#FULL"$tab"})"
  elif [ "$kind" = FAST ]; then
    IFS=$tab read -r _ fbase fsource fcount <<< "$head"
    keep "$picked"
    case "$nl$picked$nl" in *"$nl@merge-task-self-tests$nl"*) self_tests=1 ;; *) self_tests=0 ;; esac
    k=$(( ${#run_sh[@]} + ${#run_node[@]} ))
    echo "== fast tier: base ${fbase:0:12} ($fsource), $fcount changed paths, $k test files"
    [ "$self_tests" = 1 ] && echo "   the merge-task self-tests"
    for t in ${run_sh[@]+"${run_sh[@]}"} ${run_node[@]+"${run_node[@]}"}; do echo "   $t"; done
  else
    echo "== fast tier: full suite (selector output unreadable: ${head:0:80})"
  fi
  [ "$skip_slow" = 1 ] || return 0
  slow=$(python3 tests/lib/fast-tier.py slow ${verify_base:+--base "$verify_base"}); src=$?
  if [ "$src" -ne 0 ]; then
    echo "== slow tier: none left out (fast-tier.py slow failed (rc $src))"
    return 0
  fi
  slow_out=""; slow_kept=""
  while IFS=$tab read -r sk st; do
    case "$sk" in OUT) slow_out="$slow_out$st$nl" ;; KEPT) slow_kept="$slow_kept$st$nl" ;; esac
  done <<< "$slow"
  left=(); kept=(); still_sh=(); still_node=()
  for t in ${run_sh[@]+"${run_sh[@]}"}; do
    case "$nl$slow_out" in *"$nl$t$nl"*) left+=("$t"); continue ;; esac
    still_sh+=("$t"); case "$nl$slow_kept" in *"$nl$t$nl"*) kept+=("$t") ;; esac
  done
  for t in ${run_node[@]+"${run_node[@]}"}; do
    case "$nl$slow_out" in *"$nl$t$nl"*) left+=("$t"); continue ;; esac
    still_node+=("$t"); case "$nl$slow_kept" in *"$nl$t$nl"*) kept+=("$t") ;; esac
  done
  run_sh=(${still_sh[@]+"${still_sh[@]}"}); run_node=(${still_node[@]+"${still_node[@]}"})
  names=""; [ "${#left[@]}" -eq 0 ] || names=": ${left[*]}"
  echo "== slow tier: left out ${#left[@]} suites (THREAD_SKIP_SLOW=1)$names"
  [ "${#kept[@]}" -eq 0 ] || echo "   kept, the diff edits it: ${kept[*]}"
}

# shard_split <N>: tests/lib/shard.py's `<k><TAB><entry>` line for each entry of what this run would run, in run.sh's
# order (the self-tests, the shell suites largest first, the node files): every collected test and the merge-task
# self-tests, or, with --fast, the selection fast_select left in run_sh, run_node and self_tests.
shard_split() {
  local self=(); [ "$self_tests" = 1 ] && self=(@merge-task-self-tests)
  printf '%s\n' ${self[@]+"${self[@]}"} ${run_sh[@]+"${run_sh[@]}"} ${run_node[@]+"${run_node[@]}"} \
    | python3 tests/lib/shard.py "$1"
}
# --shard-plan: the dry run. It prints the split and exits before any step; the trap removes scratch. With --fast it
# selects first, its lines on stderr, so stdout holds only the split.
if [ "$mode" = plan ]; then
  [ "$fast" = 0 ] || fast_select >&2
  shard_split "$shard_n"; exit $?
fi

syntax_sh() { local f r=0; for f in "$@"; do bash -n "$f" || r=1; done; return $r; }
# Warnings are errors: an invalid escape such as '\`' in a non-raw string is a silent DeprecationWarning on python
# 3.11 but a SyntaxWarning on stderr on every run from 3.12 (CI's), which breaks each suite that pins an empty
# stderr. Each file is parsed on its own, so one bad file names itself and the rest still get checked.
syntax_py() { python3 -W error::DeprecationWarning -W error::SyntaxWarning -c 'import ast, sys
r = 0
for p in sys.argv[1:]:
    try:
        ast.parse(open(p).read(), p)
    except SyntaxError as e:
        print(f"{p}:{e.lineno}: {e.msg}"); r = 1
sys.exit(r)' "$@"; }

step "bash syntax (${#sh_files[@]} files)"     syntax_sh "${sh_files[@]}"
step "python syntax (${#py_files[@]} files)"   syntax_py "${py_files[@]}"
step "workflow parse (${#wf_files[@]} files)"  bash tests/lib/check-workflow-parse.sh "${wf_files[@]}"
# The bytecode cache's warm, after the stamp, so the tree check would see a .pyc it put in the checkout.
# warm <dir>...: compile each dir's .py files into the prefix (none: none; a bare compileall walks sys.path), red when
# one does not compile; then, best effort and silent, the interpreter's stdlib and PyYAML (the header says why), unless
# THREAD_TEST_WARM_STDLIB=0. Only the stdlib's 560-odd modules take a worker pool (-j 0): for skills/ and hooks/ (about
# 50 files) its start-up cost more than it saved (0.82 s against 0.53 s serially, and 0.35 against 0.12 s on a fixture's
# two files), so they and PyYAML compile serially.
warm() {
  local lib yaml
  [ "$#" -eq 0 ] || python3 -m compileall -q "$@" || return 1
  [ "$warm_stdlib" = 1 ] || { echo "bytecode cache: the stdlib and PyYAML left out (THREAD_TEST_WARM_STDLIB=0)"; return 0; }
  lib=$(python3 -c 'import sysconfig; print(sysconfig.get_paths()["stdlib"])') &&
    python3 -m compileall -qq -j 0 -x '[/\\](test|tests|idlelib|tkinter|turtledemo|lib2to3|ensurepip|site-packages|dist-packages)[/\\]' \
      "$lib" > /dev/null 2>&1
  yaml=$(python3 -c 'import os, yaml; print(os.path.dirname(yaml.__file__))' 2> /dev/null) &&
    python3 -m compileall -qq "$yaml" > /dev/null 2>&1
  return 0
}
warm_dirs=(); for d in skills hooks; do [ -d "$d" ] && warm_dirs+=("$d"); done
step "bytecode cache (${#warm_dirs[@]} dirs)"   warm ${warm_dirs[@]+"${warm_dirs[@]}"}
# The map check runs in every mode, so a stale map line turns every run red, not only a run that selects its suite.
step "fast-tier map check"                      python3 tests/lib/fast-tier.py check

if [ "$mode" = fast ]; then
  fast_select
elif [ "$mode" = only ]; then
  keep "$(printf '%s\n' "${only[@]}")"; self_tests=0
elif [ "$mode" = shard ]; then
  # With --fast the shard splits the selection, Slow tier filter included, so the N shards run it exactly once.
  [ "$fast" = 0 ] || fast_select
  # shard_pick: this shard's entries into $mine, split from what run_sh, run_node and self_tests hold, which it then
  # empties for keep below. A shard.py failure fails the step, and the run then runs no test.
  shard_pick() {
    local split sk se
    split=$(shard_split "$shard_n") || { echo "shard.py failed, so this shard runs no test"; return 1; }
    mine=""
    while IFS=$tab read -r sk se; do [ "$sk" = "$shard_k" ] && mine="$mine$se$nl"; done <<< "$split"
    shard_ok=1
  }
  shard_ok=0
  step "shard split" shard_pick
  run_sh=(); run_node=(); self_tests=0
  if [ "$shard_ok" = 1 ]; then
    keep "$mine"
    case "$nl$mine" in *"$nl@merge-task-self-tests$nl"*) self_tests=1 ;; esac
    k=$(( ${#run_sh[@]} + ${#run_node[@]} ))
    echo "== shard $shard_k/$shard_n: $k test files"
    [ "$self_tests" = 1 ] && echo "   the merge-task self-tests"
    for t in ${run_sh[@]+"${run_sh[@]}"} ${run_node[@]+"${run_node[@]}"}; do echo "   $t"; done
  fi
fi

# Independent suites run concurrently (each builds under its own mktemp), at most $max_jobs at a time, each printing
# its line as it ends. Once all have ended, every block (the self-tests', then the shell suites') prints in spawn
# order, before node, which runs at the same concurrency.
# bound_of <entry>: its seconds in $bound_lines (suite_bounds's `<entry><TAB><seconds>` lines).
bound_lines="$nl$(printf '%s\n' @merge-task-self-tests ${run_sh[@]+"${run_sh[@]}"} | suite_bounds tests/shard-weights.tsv "$flat")$nl"
bound_of() { local r=${bound_lines#*"$nl$1$tab"}; echo "${r%%"$nl"*}"; }
echo "== suites: at most $max_jobs at a time"
if [ "$self_tests" = 1 ]; then
  b=$(bound_of @merge-task-self-tests)
  spawn "merge-task classifier self-test" "$b" bash skills/execute/scripts/merge-task.sh --self-test-classify
  spawn "merge-task base self-test"       "$b" bash skills/execute/scripts/merge-task.sh --self-test-base
fi
for t in ${run_sh[@]+"${run_sh[@]}"}; do spawn "$t" "$(bound_of "$t")" bash "$t"; done
wait
i=0; while [ "$i" -lt "$n" ]; do report "$i"; i=$((i+1)); done
# A bare `node --test` walks the whole tree, and node-run.mjs refuses an empty list, so node runs only when a file is selected.
if [ "${#run_node[@]}" -gt 0 ]; then
  step "node tests (${#run_node[@]} files)"    node tests/lib/node-run.mjs --test-concurrency="$max_jobs" --test-timeout=1200000 "${run_node[@]}"
else
  echo "== node tests: none selected"
fi

# A run must leave the checkout exactly as it found it (no bytecode, no stray state files).
tree_unchanged() {
  # .git is git's; .claude holds other sessions' worktrees and merge-task's sentinel and cap state, not this run's output.
  local w; w=$(find "$root" \( -path "$root/.git" -o -path "$root/.claude" \) -prune -o -newer "$stamp" -type f ! -name .DS_Store -print)
  [ -z "$w" ] || { echo "written during the run:"; echo "$w"; return 1; }
}
step "run wrote nothing into the checkout" tree_unchanged

echo
if [ "$fail" -eq 0 ]; then echo "make test: ALL PASS (${SECONDS}s)"; else echo "make test: FAILED (${SECONDS}s)$failed"; fi
exit "$fail"
