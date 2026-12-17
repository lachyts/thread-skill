#!/usr/bin/env bash
# skills/execute/scripts/leg.py: a report task's review gate on done (L1rp, p70-4, ADR 0065's 2026-12-17 amendment;
# L1-L16 are tests/leg.test.sh).
#   L1rp  a task whose note carries `**Read before deciding:**` is refused done while its round-1 review holds a
#         confirmed finding (Blocking, fixed / Filed / Recurring) with no `Fixes-finding:` commit after its head, while
#         that doc has no `## Disposition`, and until a consumed round-2 fixes check (base: round 1's head) whose head
#         holds each fix is passed beside it; the check's own Filed, Recurring and Reversal findings are named in done's
#         Leg log line and JSON. Round 1 is told by its base (leg_base or none), so a check labelled `round: 1` is never
#         read as round 1, passed first or alone, and two round 1s refuse.
#         An unmarked task with the same review, and a marked one whose round 1 confirmed nothing, are done with round 1
#         alone, as before; claim and change print `report`.
# It runs git and a python subprocess per step, so it is slow by kind; the Slow tier follows tests/ci-seconds.tsv's
# measured medians (fast-tier.py's check (j), ADR 0084 d3), so it joins with a SLOW line once its median reaches 180 s.
# A temp vault (a git repo) and a temp repo with a literal origin; no network. HOME, the git config and
# THREAD_LEG_LOCK_DIR are temp; --now and --session are pinned. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
LEG="$root/skills/execute/scripts/leg.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master; git config --global advice.detachedHead false
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_EVENTS_DIR="$TMP/events" TMPDIR="$TMP/t"
export THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh"
mkdir -p "$TMPDIR"
NOW=2026-10-20T10:00+00:00

. tests/lib/leg-fixtures.sh   # the shared helpers (cscen, mkro, mkt, leg, q, fm, mkrepo, tcommit, snap, same, ...)

# rdoc <repo> <rev> <round or ''> <base or ''> <disposition lines or none> → a review doc's path (outside the repo);
# RSTATUS sets its status (default consumed)
rdoc() {
  local d; d=$(mktemp "$S/review.XXXXXX")
  { printf -- '---\nrepo: %s\nhead: %s\ndiff_digest: abc123\nharness: claude\nengine: code-review\nmode: code\n' \
      "$1" "$(git -C "$1" rev-parse --short=7 "$2")"
    printf -- 'effort: xhigh\nreviewed: 2026-10-20\nstatus: %s\n' "${RSTATUS:-consumed}"
    [ -z "$3" ] || printf 'round: %s\n' "$3"
    [ -z "$4" ] || printf 'base: %s\n' "$4"
    printf -- '---\n\nfindings\n'
    [ "$5" = none ] || printf '\n## Disposition\n\n%s\n' "$5"
  } > "$d"; echo "$d"
}
# fcommit <repo> <task> <file> <ids> — a fix commit carrying `Task: [[task]]` and `Fixes-finding: <ids>`
fcommit() {
  printf 'fix %s\n' "$4" >> "$1/$3"; git -C "$1" add -A
  git -C "$1" commit -qm "🐛 fix: $2 findings $4" -m "Task: [[$2]]
Fixes-finding: $4"
}
# rdone <label> <review doc>... — done t refused: exit 1 and the rollout note unchanged
rdone() {
  local label=$1 a=() d; shift
  for d in "$@"; do a+=(--review "$d"); done
  snap; leg done --task "$TASK" --verify pass "${a[@]}" --cwd "$C"
  ok "$rc|$(fm "$TASK" status)" "1|in_progress" "L1rp: $label: done is refused"; same "L1rp: $label"
}
MARK='**Read before deciding:** which beat source he picks'

# ════ L1rp: a report lands with its findings fixed ═══════════════════════════════════════════════════════════════════
cscen l1rp
R="$S/r"; mkrepo "$R" https://github.com/o/rp.git; C="$S/chains/r-$RO"; export CWD="$C"
mkro '' $(rows cc-r "$R" "\`repo:$R\`" t1 t2 t3)
mkt t1; mkt t2; mkt t3
printf '\n%s\n' "$MARK" >> "$T/t1.md"; printf '\n%s\n' "$MARK" >> "$T/t3.md"
CWD="$R" leg copies; leg begin --cwd "$C"

TASK=t1; leg claim --task t1; lb=$(git -C "$C" rev-parse HEAD)
ok "$rc|$(q 'd["report"]')" "0|which beat source he picks" "L1rp: claim prints a marked task's report line"
tcommit "$C" t1 a.txt "t1 report"; r1head=$(git -C "$C" rev-parse HEAD)
leg change --task t1; ok "$(q 'd["report"]')" "which beat source he picks" "L1rp: … and so does change"

# R8: a round 1 with no Disposition cannot pass silently
rdone "a round 1 with no ## Disposition" "$(rdoc "$C" HEAD 1 '' none)"; has "$err" "no ## Disposition" "L1rp: … naming it"

# R1: four confirmed findings (Filed, Blocking fixed, Recurring), none fixed; the rejected and unconfirmed ones are not
# asked for. Round 1's base is the leg_base sha, as its ask writes it.
r1=$(rdoc "$C" HEAD 1 "$lb" "$(printf -- '- Filed: #1, #2\n- Blocking, fixed: #3\n- Recurring: #4\n- Rejected: #5\n- Unconfirmed: #6')")
rdone "four confirmed findings unfixed" "$r1"
has "$err" "#1, #2, #3, #4 of $r1 have no fix" "L1rp: … naming every confirmed finding"
hasnt "$err" "#5" "L1rp: … never the rejected one"; hasnt "$err" "#6" "L1rp: … nor the unconfirmed one"

# R2: one fixed
fcommit "$C" t1 a.txt "#1"; f1=$(git -C "$C" rev-parse HEAD)
rdone "#2, #3, #4 still unfixed" "$r1"; has "$err" "#2, #3, #4 of $r1 have no fix" "L1rp: … naming the rest"
hasnt "$err" "#1" "L1rp: … not #1"

# R3: all fixed (one commit names two), no fixes check
fcommit "$C" t1 b.txt "#2, #3"; fcommit "$C" t1 b.txt "#4"
rdone "no fixes check" "$r1"; has "$err" "needs its fixes check" "L1rp: … saying so"

# R4: checks that do not fit, each passed after round 1 unless its row says first or alone; R9: a check with a blocking
# finding still open. A check labelled `round: 1` (base: round 1's head) is neither round 1 nor a check, in any order.
mis=$(rdoc "$C" HEAD 1 "$r1head" '- Rejected: #9')
for bad in "$(RSTATUS=pending rdoc "$C" HEAD 2 "$r1head" '- Filed: #1')|not consumed|after" \
           "$mis|needs its fixes check|after" \
           "$mis|needs its fixes check|first" \
           "$mis|is not leg_base|alone" \
           "$(rdoc "$C" HEAD 1 '' '- Rejected: #1')|are each its round 1|after" \
           "$(rdoc "$C" HEAD 2 "$f1" '- Filed: #1')|needs its fixes check|after" \
           "$(rdoc "$C" "$r1head" 2 "$r1head" '- Filed: #1')|holds no fix of #1, #2, #3, #4|after" \
           "$(rdoc "$C" "$f1" 2 "$r1head" '- Filed: #1')|holds no fix of #2, #3, #4|after" \
           "$(rdoc "$C" HEAD 2 "$r1head" '- Blocking, open: #1')|still open|after"; do
  doc=${bad%%|*}; want=${bad#*|}; order=${want##*|}; want=${want%|*}
  case $order in
    first) rdone "a check with $want, passed first" "$doc" "$r1" ;;
    alone) rdone "a check with $want, passed alone" "$doc" ;;
    *) rdone "a check with $want" "$r1" "$doc" ;;
  esac
  has "$err" "$want" "L1rp: … saying $want ($order)"
done

# R5: a consumed round-2 check at HEAD, passed first, its own Filed, Recurring and Reversal ids named in the done line,
# never its Rejected one
chk=$(rdoc "$C" HEAD 2 "$r1head" "$(printf -- '- Filed: #1\n- Recurring: #2\n- Reversal: #3\n- Rejected: #4')")
leg done --task t1 --verify pass --review "$chk" --review "$r1" --cwd "$C"
ok "$rc|$(fm t1 status)|$(fm t1 reviewed)" "0|done|[\"$r1\", \"$chk\"]" "L1rp: a fitting fixes check: done, both reviews stamped"
ok "$(q 'd["checkFiled"]')|$(q 'd["fixesCheck"]')|$(q 'd["report"]')" "['#1', '#2', '#3']|$chk|which beat source he picks" \
   "L1rp: … its JSON names the check and what it filed"
ok "$(logn "done \[\[t1\]\] (verify pass; reviewed $r1, $chk; fixes check filed #1, #2, #3)")" 1 \
   "L1rp: … and the Leg log line names the check's filed findings"

# R6 and R10: the same review on an unmarked task is done with round 1 alone, as before
TASK=t2; leg claim --task t2; ok "$rc|$(q 'd["report"]')" "0|None" "L1rp: claim prints a null report for an unmarked task"
tcommit "$C" t2 c.txt "t2 c"
u1=$(rdoc "$C" HEAD 1 '' "$(printf -- '- Filed: #1, #2\n- Rejected: #3')")
leg done --task t2 --verify pass --review "$u1" --cwd "$C"
ok "$rc|$(fm t2 reviewed)|$(q 'd["checkFiled"]')|$(q 'd["fixesCheck"]')" "0|[\"$u1\"]|[]|None" \
   "L1rp: an unmarked task with the same round 1 is done with it alone"
ok "$(logn "done \[\[t2\]\] (verify pass; reviewed $u1)$")" 1 "L1rp: … and its done line is unchanged"

# R7: a marked task whose round 1 confirmed nothing owes no fix and no check
TASK=t3; leg claim --task t3; tcommit "$C" t3 d.txt "t3 d"
n1=$(rdoc "$C" HEAD '' '' "$(printf -- '- Rejected: #1\n- Unconfirmed: #2\n- Reversal: #3')")
leg done --task t3 --verify pass --review "$n1" --cwd "$C"
ok "$rc|$(fm t3 reviewed)|$(q 'd["fixesCheck"]')" "0|[\"$n1\"]|None" \
   "L1rp: a marked task whose round 1 confirmed nothing is done with it alone"
unset CWD

echo
if [ "$fail" -eq 0 ]; then echo "leg-report.test.sh: ALL PASS"; else echo "leg-report.test.sh: FAILED"; fi
exit "$fail"
