#!/usr/bin/env bash
# p70-5 (ADR 0085's amendment), executed: the git-env canary (skills/execute/scripts/git-env-canary.py) resolves its own
# target, so the lead types no --repo and no --default (p77-2: arm and check take neither), and a flag a verb does not
# take names the command to run instead.
#   x1–x6 arm and check bind --repo to the rollout's Project root and read --default from the task's prepare record
#   (integrate, verify, race-verify), the records the rollout already holds, an unacked trip line, else origin's answer
#   through default-branch.sh; nothing is armed or written when none answers.
#   y1–y2 a refused flag's `run instead:` on each verb of the parser, and none for a stray positional.
# The scene is git-env-canary.test.sh's (tests/lib/git-env-canary-fx.sh); the rest of the canary is that suite's.
# Hermetic: every repo lives under mktemp with a local bare repo as its only remote; the vault (rollout note + task
# notes) is temp; THREAD_GIT_ENV_DIR points the records into temp; every canary verb gets --tasks-dir explicitly, but
# x4's, which reads the default tasks dir under a HOME of its own.
set -uo pipefail
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)   # git's own list of repo-local vars (GIT_DIR, GIT_CONFIG_PARAMETERS, …)
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
root=$(pwd -P)
CAN="$root/skills/execute/scripts/git-env-canary.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'chmod -R u+w "$TMP" 2>/dev/null; rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # the Run record (run_record.py, ADR 0032) stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too
export THREAD_HEAT_LEVEL=0   # the Heat hold's reading, pinned: a hot Mac never flips an assertion
. tests/lib/git-env-canary-fx.sh

# ── x: target resolution (p70-5) ─────────────────────────────────────────────────────────────────────────────
# arm and check bind --repo to the rollout's Project root and read --default from the task's prepare record (integrate,
# verify, race-verify), the records the rollout already holds, an unacked trip line, else origin's answer through
# default-branch.sh. Nothing is armed or written when none answers.
scen x1
mkt A in_progress
can arm --slug A --kind task
ok "$rc|$(recf A task repo)|$(recf A task default)" "0|\"$R\"|\"master\"" "x1: arm, no record yet → the Project root and origin's master"
can check --slug A --kind task
ok "$rc|$(recf A task state)" '0|"checked"' "x1: … and check → clean"
scen x2
mkt A in_progress; mkt B in_progress
arm A
g -C "$R" remote set-url origin "$S/nowhere.git"
can arm --slug B --kind task
ok "$rc|$(recf B task default)" '0|"master"' "x2: another arm, origin unreachable → the records' master, origin never asked"
scen x3
mkt A review 'pr: https://github.com/o/r/pull/1' 'integrating: 2026-10-14T10:00+00:00'; mkt B in_progress
arm B
mkdir -p "$R/.claude/integration"; printf '{"default": "other"}\n' > "$R/.claude/integration/A.prepare.json"
can arm --slug A --kind integrate
ok "$rc|$(recf A integrate state)" '2|<none>' "x3: an integrate window reads prepare's default (other) first, against records naming master → 2, nothing armed"
has "$err" "--default other differs from the rollout's recorded default master" "x3: … named"
printf '{"default": null}\n' > "$R/.claude/integration/A.prepare.json"
can arm --slug A --kind integrate
ok "$rc|$(recf A integrate default)" '0|"master"' "x3: a prepare record with no default → the records' master"
scen x4
mkt A in_progress
arm A
HOME="$S/h" python3 "$CAN" check-all --rollout "$RO" > "$S/out" 2> "$S/err"; rc=$?
ok "$rc" 2 "x4: (control) check-all --rollout alone under a HOME with no tasks dir → 2"
mkdir -p "$S/h/repos/obsidian/Work"; ln -s "$V" "$S/h/repos/obsidian/Work/Tasks"
HOME="$S/h" python3 "$CAN" check-all --rollout "$RO" > "$S/out" 2> "$S/err"; rc=$?
ok "$rc|$(cat "$S/err")" "0|" "x4: check-all --rollout alone, the snippet's line, reads the default tasks dir → 0"
scen x5
mkt A in_progress
mkro -
can arm --slug A --kind task
ok "$rc|$(recf A task state)|$(grep -c 'git-env' "$RO")" '2|<none>|0' "x5: no Project root → 2, nothing armed or logged"
has "$err" "has no \`Project root:\` line: the canary cannot bind --repo" "x5: … named"
scen x6
mkt A in_progress
g -C "$R" remote set-url origin "$S/nowhere.git"
can arm --slug A --kind task
ok "$rc|$(recf A task state)|$(grep -c 'git-env' "$RO")" '2|<none>|0' "x6: no record and an unreachable origin → 2, nothing armed or logged"
has "$err" "origin's default branch for $R did not resolve" "x6: … named"

# ── y: a flag a verb does not take names the command to run instead (p70-5) ─────────────────────────────────
# One row per verb of the canary's parser: verb | the flags it does not take | its own flags. The first are refused (2, the
# note and A's record unchanged), and the command printed after `run instead:` runs. arm and check are the lead's own
# calls, with the two flags an older snapshot's lead typed (p77-2). check comes after the arm that opens its window, and
# retire last: its printed command retires the window armed here.
scen y1
mkt A in_progress
arm A
for row in "check-all|--repo $R --default master|" "arm|--repo $R --default master|--slug A --kind task" \
           "check|--repo $R --default master|--slug A --kind task" "retire|--slug A|"; do
  verb=${row%%|*}; extra=${row#*|}; extra=${extra%|*}; own=${row##*|}
  cp "$RO" "$S/ro.before"; cp "$(recp A)" "$S/rec.before"
  can "$verb" $own $extra
  ok "$rc|$(cmp -s "$RO" "$S/ro.before" && cmp -s "$(recp A)" "$S/rec.before" && echo same || echo changed)" "2|same" "y1 $verb with flags it does not take → 2, the note and the record unchanged"
  ok "${err#*usage: }" "unrecognized arguments: $extra; run instead: python3 $CAN $verb --rollout $RO --tasks-dir $V${own:+ $own}" \
    "y1 $verb: … naming the flags, and the command without them"
  bash -c "$(printf '%s' "$err" | sed -n 's/.*; run instead: //p')" >/dev/null 2>&1
  ok "$?" 0 "y1 $verb: the printed command runs → 0"
done
scen y2
mkt A in_progress
can check-all stray
ok "$rc" 2 "y2: check-all with a stray positional → 2"
has "$err" "usage: unrecognized arguments: stray" "y2: … named"
ok "$(printf '%s' "$err" | grep -c 'run instead:')" 0 "y2: … and no command to run instead (a positional is never dropped)"
echo; [ "$fail" -eq 0 ] && echo "git-env-canary-target: ALL PASS" || echo "git-env-canary-target: SOME FAILED"
exit "$fail"
