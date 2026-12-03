#!/usr/bin/env bash
# p60-5: a serial chain holds a task until its `scheduled:` date (skills/execute/scripts/leg.py; skills/execute/legs.md).
#   S1  a chain with one row scheduled tomorrow (Melbourne) and one free row: next claims the free row and reports the
#       held one `scheduled <date>`; with only the dated row left, next is `idle` (never `stuck`), close --outcome idle
#       logs `chain idle until <date>` with a `done` status line and no needs-you item, and status reads the chain `idle`;
#       on a `start: unattended` copy, unfinished-rollout.py `waiting --now` leaves the idle chain off the Waiting list
#       the day before and lists it on the date (its --now reaches each chain's read); once the injected clock reaches
#       that date in Melbourne (still the day before in UTC) the chain reads `ready` and Leg 2 claims the row. Nothing
#       is set aside.
#   S2  a set-aside row beside a dated row: next is `stuck` (the set-aside is his), never `idle`.
# Temp vault only (a vault-only chain, `chain_copies: []`); HOME, the lock dirs and the Run record are temp; --now and
# --session pinned. Fast tier: about 5 s locally. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
LEG="$root/skills/execute/scripts/leg.py"
UR="$root/skills/_shared/scripts/unfinished-rollout.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid; git config --global init.defaultBranch master
export LANDING_REGISTER="$TMP/register.md"; : > "$LANDING_REGISTER"
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_EVENTS_DIR="$TMP/events" TMPDIR="$TMP/t" THREAD_HEAT_LEVEL=0
export THREAD_CHAIN_COPY_DIR="$TMP/chains" THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh"
mkdir -p "$TMPDIR" "$TMP/bin"
printf '#!/bin/sh\nexit 1\n' > "$TMP/bin/gh"; chmod +x "$TMP/bin/gh"; export PATH="$TMP/bin:$PATH"

V="$TMP/vault"; T="$V/Work/Tasks"; F="$TMP/launch"; RO=demo-rollout-2026-10-20; RO2=aside-rollout-2026-10-20
mkdir -p "$T" "$F"; git init -q "$V"
# 2026-10-20T10:00Z is 21:00 on the 20th in Melbourne (AEDT, +11): t1, scheduled the 21st, waits a day.
NOW=2026-10-20T10:00+00:00
mkro() {  # mkro <rollout> <surface> <slug>...: a vault-only serial note, one Queue row per slug
  local ro=$1 sf=$2 s i=0; shift 2
  { printf -- '---\ntags:\n  - task\n  - rollout\nstatus: open\nprojects:\n  - "[[Demo]]"\ncaptured: 2026-10-20\n'
    printf -- 'protocol_version: 5\nshape: serial\nchain_copies: []\nsurfaces:\n  - "%s"\n---\n\n## Queue\n\n' "$sf"
    printf -- '| # | Task | Launch | Surfaces |\n|---|---|---|---|\n'
    for s in "$@"; do i=$((i + 1)); printf '| %d | [[%s\\|%s]] | `cc-demo` from `%s` | `%s` |\n' "$i" "$s" "$s" "$F" "$sf"; done
    printf -- '\n## Post-rollout\n\nRollout-specific items go here:\n\n'; } > "$T/$ro.md"
}
mkt() {  # mkt <rollout> <slug> <status> [frontmatter line]...
  local ro=$1 s=$2 st=$3 l; shift 3
  { printf -- '---\ntags: [task]\nstatus: %s\nprojects:\n  - "[[Demo]]"\nrollout: "[[%s]]"\n' "$st" "$ro"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nDo %s.\n' "$s"; } > "$T/$s.md"
}
mkro "$RO" ext:x t1 t2; mkt "$RO" t1 open 'scheduled: 2026-10-21'; mkt "$RO" t2 open
mkro "$RO2" ext:y t3 t4; mkt "$RO2" t3 blocked; mkt "$RO2" t4 open 'scheduled: 2026-10-21'
git -C "$V" add -A && git -C "$V" commit -qm vault

# leg <verb> [args]… → $out $rc, on LRO (default RO), at LNOW (default NOW), session SESS (default s1)
leg() {
  out=$(cd "$F" && python3 "$LEG" "$@" --rollout "$T/${LRO:-$RO}.md" --tasks-dir "$T" --vault "$V" --now "${LNOW:-$NOW}" \
        --session "${SESS:-s1}" 2>"$TMP/err"); rc=$?
}
q() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$out" "$1" 2>/dev/null; }

echo "== S1"
leg begin --cwd "$F"
ok "$rc|$(q 'd["next"]["action"]')|$(q 'd["next"]["task"]')" "0|claim|t2" "S1: Leg 1's first act claims the free row"
leg next
ok "$(q '[d["action"], d["task"], d["held"]]')" "['claim', 't2', [{'slug': 't1', 'why': 'scheduled 2026-10-21'}]]" \
  "S1: next holds the dated row as scheduled <date> and claims the free one"
leg claim --task t1
ok "$rc" 1 "S1: claim refuses the dated row before its date"
leg claim --task t2; ok "$rc" 0 "S1: claim t2"
leg done --task t2 --verify pass; ok "$rc" 0 "S1: done t2"
leg next
ok "$(q '[d["action"], d["until"], d["scheduled"], d["held"]]')" \
  "['idle', '2026-10-21', ['t1'], [{'slug': 't1', 'why': 'scheduled 2026-10-21'}]]" \
  "S1: with only the dated row left, next is idle until its date, never stuck"
leg close --outcome idle --cwd "$F"
ok "$rc|$(q 'd["needs_you"]')|$(q 'd["until"]')" "0|[]|2026-10-21" "S1: close --outcome idle needs nothing of you"
has "$(q 'd["status_line"]')" 'state=done reason="idle until 2026-10-21"' "S1: … and its status line is done, idle until the date"
ok "$(grep -c 'Leg 1 closed: chain idle until 2026-10-21' "$T/$RO.md")" 1 "S1: … and logs the idle close"
leg status
ok "$(q '[d["chain"], d["restart"], [r["held"] for r in d["rows"]]]')" "['idle', None, ['scheduled 2026-10-21', None]]" \
  "S1: status reads the chain idle, with no restart and the row's hold"
# The Waiting list reads the idle chain at its own --now, never the wall clock: a `start: unattended` copy of the vault.
U="$TMP/uvault/Work/Tasks"; mkdir -p "$U"; cp "$T"/*.md "$U"/
python3 -c 'import sys; p = sys.argv[1]; s = open(p).read()
open(p, "w").write(s.replace("shape: serial\n", "shape: serial\nstart: unattended\n", 1))' "$U/$RO.md"
waiting() { out=$(cd "$F" && python3 "$UR" waiting --now "$1" --tasks-dir "$U" 2>"$TMP/err"); rc=$?; }
waiting "$NOW"
ok "$rc|$(q '[w["slug"] for w in d["waiting"]]')" "0|[]" "S1: the Waiting list leaves the idle chain off the day before"
waiting 2026-10-20T14:00+00:00
ok "$rc|$(q '[w["slug"] for w in d["waiting"]]')" "0|['$RO']" "S1: … and lists it on its Melbourne date"
# 2026-10-20T14:00Z is 01:00 on the 21st in Melbourne: the date has come there, though UTC still reads the 20th.
LNOW=2026-10-20T14:00+00:00 leg status
ok "$(q '[d["chain"], d["restart"]["task"], d["rows"][0]["held"]]')" "['ready', 't1', None]" \
  "S1: on its Melbourne date the chain reads ready, its restart the dated row"
LNOW=2026-10-20T14:00+00:00 leg begin --cwd "$F"
ok "$rc|$(q 'd["leg"]')|$(q 'd["next"]["action"]')|$(q 'd["next"]["task"]')" "0|2|claim|t1" "S1: Leg 2 begins on the date and claims it"
LNOW=2026-10-20T14:00+00:00 leg claim --task t1
ok "$rc|$(sed -n 's/^status: //p' "$T/t1.md")" "0|in_progress" "S1: … and the claim takes it"
ok "$(grep -c 'set aside' "$T/$RO.md")" 0 "S1: nothing was set aside"

echo "== S2"
LRO=$RO2 leg status
ok "$(q '[d["chain"], d["next"]["action"], [r["held"] for r in d["rows"]]]')" \
  "['not-started', 'stuck', [None, 'scheduled 2026-10-21']]" \
  "S2: a set-aside row beside a dated one: next is stuck (the set-aside is his), never idle"

echo
if [ "$fail" -eq 0 ]; then echo "leg-scheduled: ALL PASS"; else echo "leg-scheduled: FAILED"; fi
exit "$fail"
