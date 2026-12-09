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
# The Mac reach (p64-8, ADR 0088). THREAD_MAC_REACH=1 (CLAUDE.md's Verifier:, so the Mac's verify: an agent's
# Checkpoints and the lead's Integration) makes --fast select the Mac reach, `fast-tier.py select --mac` (plus
# --skip-slow under THREAD_SKIP_SLOW=1, so its cost leaves out what the Slow tier's filter will): a hub's SMOKE list
# instead of its HUB list, the walkers only when the diff adds or deletes a file, and the direct tier past the
# selector's budget (its header holds the rules). --fast --shard and --fast --shard-plan (GitHub's check), full mode
# and --only ignore it, so they keep the full reach. Empty or unset is off; any other value than 1 exits 2 before any
# step. run.sh unsets it, so no suite or inner run inherits it. Modes fast, full and only print one
# `== selection: <mac|direct|wide|full|only>, <K> test files, predicted <S>s[, hubs <h>,...]` line once the run's
# entries are known, the Slow tier's filter applied: the reach (wide is --fast without the flag, full any full suite),
# K the test files it runs, S `fast-tier.py cost` of those and the self-tests it runs (`predicted -` when the cost model
# has none), and the hubs a Mac reach names. The verify's writers record it on suite-ended (ADR 0088 d5); --shard and
# --shard-plan print none.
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
# exit codes; tests/lib/node-run.mjs's header says why it is not the CLI), one file per call; the merge-task self-tests,
# the shell suites and the node files run concurrently, in one pool (the "Capped" paragraph). New suites join by
# filename — including the protocol 4 branch's, unchanged.
#
# Reporting (p43-6, #327 finding 2). Each pool entry (a merge-task self-test, a shell suite or a node file, p64-5) and
# each step prints one `<label>: ok (<N>s)` or `<label>: FAILED (<N>s)` line the moment it ends, N its own seconds, so a
# run cut part-way (a CI job at its timeout-minutes) still shows every entry that finished, and its times; an entry
# with no line was still running. Once every entry has ended, each self-test's and shell suite's output prints grouped
# under `== <label>`, in spawn order, then node's one block, last: `== node tests (<N> files)`, each node file's output
# in spawn order, one footer of the files' summed counts and one `== node seconds per file` table (node-run.mjs's pool
# mode), then the `node tests (<N> files): ok|FAILED (<N>s)` line, its seconds from the first node file's start to the
# last one's end. A failed node file fails the run as that one line of the failure list. The verdict line carries the
# whole run's seconds. Node prints the spec reporter on every node line (p49-4, pinned in tests/lib/node-run.mjs), so
# CI (node 24) and the Mac print alike.
#
# Capped (p23-4): at most `suite_cap` pool entries run at once (tests/lib/test-jobs.sh: THREAD_TEST_JOBS, else
# max(2, ceil(2 x cores / (3 x runs))), runs this one and the other runs holding a slot in the machine's verify-slot
# pool, read near the top before the pool is pointed at scratch (p64-4): 8 alone on 12 cores, 4 beside one other run).
# One pool of those slots (p64-5): the two merge-task self-tests, the shell suites and the node files share it, each
# node file a spawned entry of its own, so node never has slots beside the shell suites' and never waits for the last
# shell suite to end. The pool spawns longest first by measured seconds (p54-3, p64-5): tests/lib/shard.py --order sorts
# the whole pool from tests/shard-weights.tsv (an entry it has no seconds for is weighed by its size times its kind's
# median seconds per byte, the self-tests by their row), so a long suite starts before the cap fills and no static list
# can drift. An --order that fails, or prints anything but its input reordered, leaves the listing order (the self-tests,
# the shell suites by file size, largest first (`ls -S`; no suite path holds a space, tests/test-jobs.test.sh pins it),
# then node's files in glob order) and says so on stderr.
# THREAD_VERIFY_SLOTS_DIR points into scratch, so a suite that takes a verify slot (verify-slot.py) never waits on
# the machine's pool, nor an inner `make test` on its outer wrapper's slot.
#
# Each suite's own backstops (p64-3). The backstop dirs exported below (THREAD_EVENTS_DIR, THREAD_TRANSCRIPTS_DIR,
# THREAD_VERIFY_SLOTS_DIR, THREAD_CHAIN_COPY_DIR, THREAD_NOTE_LOCK_DIR, THREAD_NOTE_OVERLAP_DIR) are the run's set, which
# the steps read; spawn gives each pool entry (the merge-task self-tests, every shell suite and, since p64-5, every node
# file) a set of its own under scratch's suite-<n>/ (tests/lib/test-jobs.sh's suite_backstops), so two entries running
# at once that set no dir of their own never share one: the note-lock dir holds fixed-name Mac-wide state
# (standing-spend.lock, trickle.lock, trickle-claims.json, origin-lane.lock, trigger.lock). THREAD_TEST_EVENTS_DIR, when
# set, stays every entry's events dir.
#
# Bounded (#327 finding 6, estate ADR 0011 d3: a liveness bound, never a tight wall-clock one). Each pool entry runs
# as a process group of its own (`set -m` around its spawn), watched by tests/lib/test-jobs.sh's watch_group: past its
# bound the whole group is TERMed, then KILLed, and the entry ends `<label>: FAILED (<N>s)` plus a `<label>: timed out
# after <B>s` line, also in its block (and, for a self-test or shell suite, its failure-list line; a node file's is
# node's one line); it fails even when it exits 0 on its TERM. A self-test's or shell suite's block also names the fix
# for a healthy suite that has only grown slower: regenerate tests/shard-weights.tsv, or set THREAD_SUITE_BOUND. Its
# bound is suite_bounds's (12x the suite's measured seconds in tests/shard-weights.tsv rounded up, 300 s floor, 1200 s
# with no weight; test-jobs.sh says why 12x). A node file's is test-jobs.sh's NODE_FILE_BOUND (1260 s), a backstop for
# a runner that hangs: node's own per-file bound, below, is the one that reports. THREAD_SUITE_BOUND (seconds) sets one
# flat bound for every pool entry instead, node files included. A
# bound that is not a positive integer (an entry suite_bounds printed no line for) falls back to the 1200 s, and spawn
# prints a `run.sh: <label>: no liveness bound` line. The bound counts the suite's awake seconds, not elapsed ones
# (watch_group's rule), so a Mac asleep through the run or a Ctrl-Z on it does not count against it. Since no suite
# shares run.sh's process group any more, a TERM, INT or HUP to run.sh ends every live suite's group before it exits:
# TERM, then KILL after SUITE_STOP_GRACE (5 s, under a verify slot guard's 10 s). Node bounds each test file at 1200 s
# (`--test-timeout`, which bounds a whole file as well as each test, from the file's own start: node 22 and 23.9 cancel
# a file of three 1.5 s tests at a 2 s timeout), a loose liveness bound about 8.5x the slowest file on macOS CI
# (tests/security-check-scan.test.mjs, 140.2 s, its median there and the largest .mjs row of tests/shard-weights.tsv,
# since p64-6's regenerate); tests/test-jobs.test.sh holds it at least 1.5x that row, and NODE_FILE_BOUND above it.
# node-run.mjs takes the CLI's --test-timeout and hands it to node:test's run(), the runner `node --test` uses.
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
# The Mac reach's flag (the header's "The Mac reach"): captured here, then unset below with THREAD_SKIP_SLOW.
mac_reach=${THREAD_MAC_REACH:-}
case "$mac_reach" in ''|1) ;; *) echo "make test: THREAD_MAC_REACH must be 1 or empty, got '$mac_reach'"; exit 2 ;; esac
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
# The Slow tier's and the Mac reach's flags, captured above: unset, so no suite and no inner `make test-fast` inherits
# GitHub's or the Verifier's (CLAUDE.md's `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`).
unset THREAD_SKIP_SLOW
unset THREAD_MAC_REACH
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
        case "$label" in
          *.mjs) ;;  # a node file's bound is NODE_FILE_BOUND's or THREAD_SUITE_BOUND's, never the weights'
          *) echo "run.sh: a healthy suite that has only grown slower needs tests/shard-weights.tsv regenerated" \
               "(its header says how), or THREAD_SUITE_BOUND=<seconds>" ;;
        esac
      } >> "$scratch/$n.out"
    else
      kill "$wd" 2>/dev/null
    fi
    : > "$scratch/$n.pid"; echo "$SECONDS" > "$scratch/$n.end"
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
# Largest first (p23-4): the shell suites' listing order, and the pool's fallback below when its order fails.
sh_tests=($(ls -S skills/execute/tests/*.test.sh tests/*.test.sh))
nl=$'\n'; tab=$'\t'
# The one pool's spawn order (p54-3, p64-5, the header's "Capped"): the merge-task self-tests, every shell suite and
# every node file together, longest first by measured seconds. It is taken only when it holds exactly its input, so no
# test is ever dropped; else the listing order (the self-tests, the shell suites largest first, node's files in glob
# order), said on stderr. node_tests then takes the pool's order, so node's listings and the shards' input read it too.
pool_in=(@merge-task-self-tests ${sh_tests[@]+"${sh_tests[@]}"} ${node_tests[@]+"${node_tests[@]}"})
if ordered=$(printf '%s\n' "${pool_in[@]}" | python3 tests/lib/shard.py --order) &&
  [ "$(printf '%s\n' $ordered | LC_ALL=C sort)" = "$(printf '%s\n' "${pool_in[@]}" | LC_ALL=C sort)" ]; then
  pool=($ordered)
else
  echo "run.sh: shard.py --order failed, so node takes its files in glob order and the shell suites go largest first" >&2
  pool=("${pool_in[@]}")
fi
node_tests=(); for t in "${pool[@]}"; do case "$t" in *.mjs) node_tests+=("$t") ;; esac; done

# --only: every named file is one run.sh collects.
if [ "$mode" = only ]; then
  collected="$nl$(printf '%s\n' ${node_tests[@]+"${node_tests[@]}"} ${sh_tests[@]+"${sh_tests[@]}"})$nl"
  for t in "${only[@]}"; do
    case "$collected" in *"$nl$t$nl"*) ;; *) echo "run.sh: --only $t: not a test file run.sh collects" >&2; usage ;; esac
  done
fi

# What this run runs: run_sh (largest first, as sh_tests), run_node (in the pool's order, as node_tests), and the two
# merge-task self-tests when self_tests=1. The pool loop below spawns them in the pool's order.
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
# it removed. It prints its `== fast tier` and `== slow tier` lines; --fast --shard-plan sends them to stderr. In mode
# fast under THREAD_MAC_REACH=1 it selects the Mac reach (the header's "The Mac reach"); sel_reach and sel_hubs keep
# what the `== selection:` line prints.
sel_reach=$mode; sel_hubs=-
fast_select() {
  mac_args=()
  if [ "$mode" = fast ] && [ "$mac_reach" = 1 ]; then
    mac_args=(--mac); [ "$skip_slow" = 1 ] && mac_args+=(--skip-slow)
  fi
  sel=$(python3 tests/lib/fast-tier.py select ${verify_base:+--base "$verify_base"} ${mac_args[@]+"${mac_args[@]}"}); src=$?
  head=${sel%%"$nl"*}; picked=""; case "$sel" in *"$nl"*) picked=${sel#*"$nl"} ;; esac
  kind=${head%%"$tab"*}
  sel_reach=full
  if [ "$src" -ne 0 ]; then
    echo "== fast tier: full suite (selector failed (rc $src))"
  elif [ "$kind" = FULL ] && [ "$head" != FULL ]; then
    echo "== fast tier: full suite (${head#FULL"$tab"})"
  elif [ "$kind" = FAST ]; then
    freach=; fhubs=
    IFS=$tab read -r _ fbase fsource fcount freach _ fhubs <<< "$head"
    sel_reach=${freach:-wide}; sel_hubs=${fhubs:--}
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
# listing order (the self-tests, the shell suites largest first, the node files): every collected test and the merge-task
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

# The selection line (the header's "The Mac reach"), in modes fast, full and only: what this run runs, its reach and
# its predicted seconds, which the verify's writers record (ADR 0088 d5).
case "$mode" in
  fast|full|only)
    sel_self=(); [ "$self_tests" = 1 ] && sel_self=(@merge-task-self-tests)
    sel_cost=$(printf '%s\n' ${sel_self[@]+"${sel_self[@]}"} ${run_sh[@]+"${run_sh[@]}"} ${run_node[@]+"${run_node[@]}"} \
      | python3 tests/lib/fast-tier.py cost 2>/dev/null) || sel_cost=-
    case "$sel_cost" in ''|*[!0-9]*) sel_pred="predicted -" ;; *) sel_pred="predicted ${sel_cost}s" ;; esac
    sel_tail=""; case "$sel_reach" in mac|direct) [ "$sel_hubs" = - ] || sel_tail=", hubs $sel_hubs" ;; esac
    echo "== selection: $sel_reach, $(( ${#run_sh[@]} + ${#run_node[@]} )) test files, $sel_pred$sel_tail" ;;
esac

# One pool (p64-5, the header's "Capped" and "Reporting"): independent entries (the self-tests, each shell suite and each
# node file, each building under its own mktemp) run concurrently, at most $max_jobs at a time, spawned in the pool's
# order, each printing its line as it ends. There is one wait, so no kind waits on another. Once all have ended, every
# self-test's and shell suite's block prints in spawn order, then node's one block (node_report).
# bound_of <entry>: its seconds in $bound_lines (suite_bounds's `<entry><TAB><seconds>` lines).
bound_lines="$nl$(printf '%s\n' @merge-task-self-tests ${run_sh[@]+"${run_sh[@]}"} | suite_bounds tests/shard-weights.tsv "$flat")$nl"
bound_of() { local r=${bound_lines#*"$nl$1$tab"}; echo "${r%%"$nl"*}"; }
# A node file's watch (the header's "Bounded"): THREAD_SUITE_BOUND's flat bound when it is set, else NODE_FILE_BOUND.
node_bound=${flat:-$NODE_FILE_BOUND}
in_run="$nl$(printf '%s\n' ${run_sh[@]+"${run_sh[@]}"} ${run_node[@]+"${run_node[@]}"})$nl"
# node_at: each node entry's index, in spawn order; node_s: the first node entry's start (bash's SECONDS).
node_at=(); node_s=
# node_report: node's one block (the header's "Reporting"): each node entry's output in spawn order, one footer and one
# seconds table summed from their tallies (node-run.mjs --totals), then node's line, its seconds from the first node
# file's start to the last one's end. A node entry whose rc is not 0 or missing, a failed --totals, or fewer node
# entries spawned than run_node holds fails the run, as the one `node tests (N files)` line of the failure list.
node_report() {
  local label="node tests (${#run_node[@]} files)" i rc e r=0 last=0 tallies=()
  echo "== $label"
  for i in ${node_at[@]+"${node_at[@]}"}; do
    cat "$scratch/$i.out" 2>/dev/null
    rc=$(cat "$scratch/$i.rc" 2>/dev/null || echo missing)
    [ "$rc" = 0 ] || r=1
    [ ! -e "$scratch/$i.tally" ] || tallies+=("$scratch/$i.tally")
    e=$(cat "$scratch/$i.end" 2>/dev/null)
    case "$e" in ''|*[!0-9]*) ;; *) [ "$e" -le "$last" ] || last=$e ;; esac
  done
  [ "${#node_at[@]}" -eq "${#run_node[@]}" ] || r=1
  node tests/lib/node-run.mjs --totals ${tallies[@]+"${tallies[@]}"} || r=1
  [ -n "$node_s" ] || node_s=$SECONDS
  [ "$last" -ge "$node_s" ] || last=$node_s
  ended "$label" "$r" $((SECONDS - (last - node_s)))
  [ "$r" = 0 ] || { fail=1; failed="$failed
  - $label"; }
}
echo "== suites: at most $max_jobs at a time"
for t in ${pool[@]+"${pool[@]}"}; do
  if [ "$t" = @merge-task-self-tests ]; then
    [ "$self_tests" = 1 ] || continue
    b=$(bound_of @merge-task-self-tests)
    spawn "merge-task classifier self-test" "$b" bash skills/execute/scripts/merge-task.sh --self-test-classify
    spawn "merge-task base self-test"       "$b" bash skills/execute/scripts/merge-task.sh --self-test-base
    continue
  fi
  case "$in_run" in *"$nl$t$nl"*) ;; *) continue ;; esac
  case "$t" in
    *.mjs)
      node_at+=("$n")
      spawn "$t" "$node_bound" node tests/lib/node-run.mjs --test-timeout=1200000 --tally="$scratch/$n.tally" "$t"
      [ -n "$node_s" ] || node_s=$SECONDS ;;
    *) spawn "$t" "$(bound_of "$t")" bash "$t" ;;
  esac
done
wait
i=0; while [ "$i" -lt "$n" ]; do case "${labels[$i]}" in *.mjs) ;; *) report "$i" ;; esac; i=$((i+1)); done
# node-run.mjs refuses an empty list, so node's block prints only when a file is selected.
if [ "${#run_node[@]}" -gt 0 ]; then
  node_report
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
