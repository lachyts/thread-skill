#!/usr/bin/env bash
# p72-1 (ADR 0090 § p72-1): the Stops pass tries a stop's route before it is his (skills/repair/stops.md § Routes;
# unfinished-rollout.py `needs-you`'s routes and `stops`; reconcile-rollout.py `stops-record` and `sign-ruling`; leg.py
# `wait-on --not-taken`). Each check reads owner, route and state: the routes' whys and the undeclared row's Launch-line
# detail are needs-you-owner.test.sh W9's, the cards' claims orient-stops.test.sh O10's.
#   R1  route sign-in: state A routed; --begin (its now floored to the millisecond), hand-back --now, --finish; the
#       handed-back row's three readings, `unseen` in `due` and its 20-hour clock read from Leg stamps only; wait-on
#       --not-taken and --not-taken --overturn; spent, tried, undeclared, hand-run, manual hand-over; a refused take-back
#       beside a dead Leg; an unreadable record or ledger; cuts, and a Leg's claim before --finish at a sub-millisecond
#       t0; a gone engine snapshot.
#   R2  routes precedent and read-only: what routes, what does not (each fence, the fourteen second acts, a gate stopped
#       at Integration, p72-2's Leg and lead lines, which are no signature of his), sign-ruling --precedent and the
#       read-only --ruling, their refusals and --unsign, whose repeat skips the standing approval's read-key signing.
#   R3  route felt: an open check on a plain task is the system's, never held; checked and its undo; a carried fix's
#       is his; a check of feel is marked his on its first pass, no fix filed.
#   R4  an unclosed chain: his, per why (all four); never listed; none while quiet, open, paused or listed.
#   R18 the rehearsal: the recorded twelve of 18 Dec, one pass played by its commands, and its two endings.
# Temp vaults only, each scenario its own vault and events dir; HOME, the lock dirs and the Run record are temp;
# THREAD_MACHINE_TIMES='{}'; --now pinned on every verb and a stub gh passed as --gh-bin. Fast tier. bash 3.2-compatible.
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
UR="$root/skills/_shared/scripts/unfinished-rollout.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"
LEG="$root/skills/execute/scripts/leg.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home" THREAD_EVENTS_DIR="$TMP/events" THREAD_NOTE_LOCK_DIR="$TMP/note-locks" THREAD_LEG_LOCK_DIR="$TMP/locks"
export TMPDIR="$TMP/t"
export THREAD_MACHINE_TIMES='{}' THREAD_HEAT_LEVEL=0 GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
mkdir -p "$HOME/.agents/knowledge" "$TMPDIR"
GH="$TMP/gh"; BADGH="$TMP/gh-bad"
printf '#!/bin/sh\necho %s\n' "'{\"state\":\"CLOSED\",\"url\":\"https://github.com/o/r/pull/7\"}'" > "$GH"
printf '#!/bin/sh\nexit 1\n' > "$BADGH"; chmod +x "$GH" "$BADGH"
HLD="$HOME/.agents/knowledge/how-lachy-decides.md"
RULING='Deleting a merged branch on origin is routine; agents may do it without asking.'
DECIDED='A call made for him on a merged branch, never his.'
printf '# How Lachy decides\n\n## Who he is as a decider\n\n%s\n\n## Decided for you\n\n%s\n' "$RULING" "$DECIDED" > "$HLD"
NOW=2026-12-15T00:00:00Z

# use <name>: a fresh vault and events dir (each scenario's own, so keys and homes never meet another's)
use() { V="$TMP/$1"; T="$V/Work/Tasks"; mkdir -p "$T/Archive/Rollouts"; export THREAD_EVENTS_DIR="$TMP/$1-events"; mkdir -p "$THREAD_EVENTS_DIR"; }
# note <slug> <status> <rollout|-> <title|-> [frontmatter line]...
note() {
  local s=$1 st=$2 ro=$3 h=$4 l; shift 4
  { printf -- '---\ntags: [task]\nstatus: %s\nprojects: ["[[Demo]]"]\n' "$st"
    [ "$ro" = "-" ] || printf 'rollout: "[[%s]]"\n' "$ro"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n'
    [ "$h" = "-" ] || printf '# %s\n\n' "$h"
    printf '## Notes\n\nbody\n'; } > "$T/$s.md"
}
sec() { printf '\n%s\n\n%s\n' "$2" "$3" >> "$T/$1.md"; }
diag() { sec "$1" '## Blocker diagnosis' "### Run 1 ($3)"$'\n\n'"$2"$'\nmore detail'; }
gates() { local s=$1 g out=""; shift; for g in "$@"; do out="$out- $g"$'\n'; done; sec "$s" '## Gated inputs (awaiting sign-off)' "${out%$'\n'}"; }
# chain <slug> <row>...: a vault-only serial note (LOG: its Leg log; XFM: more frontmatter, `\n` a newline; CELL: its
# Launch cell, default `cc-demo` with no folder)
chain() {
  local s=$1 t i=0; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nprojects: ["[[Demo]]"]\n'
    printf 'shape: serial\nchain_copies: []\n'; [ -n "${XFM:-}" ] && printf '%b\n' "$XFM"
    printf 'surfaces:\n  - "vault:Work/X"\n---\n\n## Notes\n\n'
    printf '## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n'
    for t in "$@"; do i=$((i + 1)); printf '| %s | [[%s]] | %s | `vault:Work/X` |\n' "$i" "$t" "${CELL:-\`cc-demo\`}"; done
    [ -n "${LOG:-}" ] && printf '\n## Leg log\n\n%s\n' "$LOG"; } > "$T/$s.md"
}
# par <slug> <row>...: a parallel rollout note, started (XFM: more frontmatter)
par() {
  local s=$1 t i=0; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: in_progress\nprotocol_version: 5\nprojects: ["[[Demo]]"]\n'
    printf 'started: 2026-12-14T00:00+00:00\n'; [ -n "${XFM:-}" ] && printf '%b\n' "$XFM"
    printf -- '---\n\n## Queue\n\n'
    for t in "$@"; do i=$((i + 1)); printf '%s. [[%s]]\n' "$i" "$t"; done; } > "$T/$s.md"
}
# fm <slug> <key> <value>: set (or add) one frontmatter key; fm <slug> <key> drops it
fm() {
  python3 - "$T/$1.md" "$2" "${3-}" "$#" <<'PY'
import re, sys
p, k, v, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
head, sep, body = open(p).read()[4:].partition("\n---\n")
lines = [x for x in head.split("\n") if not re.match(rf"^{re.escape(k)}:", x)]
if n == 3:
    lines.insert(1, f"{k}: {v}")
open(p, "w").write("---\n" + "\n".join(lines) + sep + body)
PY
}
q() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$1" "$2" 2>&1; }
# stops [now] [gh]: $S, the list; s <expr> over it as d; k <task> <field>: a stop's field, by its task (else home)
stops() { S=$(python3 "$UR" stops --tasks-dir "$T" --now "${1:-$NOW}" --gh-bin "${2:-$GH}" 2>"$TMP/err"); src=$?; }
s() { q "$S" "$1"; }
k() { q "$S" "next(x['$2'] for x in d['stops'] + d['broken'] if (x.get('task') or x['home']) == '$1')"; }
# R <verb> [args]...: reconcile-rollout.py at --now NOW (RNOW) with the stub gh; U: unfinished-rollout.py; L: leg.py
R() { out=$(python3 "$RR" "$@" --tasks-dir "$T" 2>"$TMP/err"); rc=$?; err=$(cat "$TMP/err"); }
RN() { R "$@" --now "${RNOW:-$NOW}" --gh-bin "${RGH:-$GH}"; }
U() { out=$(python3 "$UR" "$@" --tasks-dir "$T" 2>"$TMP/err"); rc=$?; }
L() { local ro=$1; shift; out=$(python3 "$LEG" "$@" --rollout "$T/$ro.md" --tasks-dir "$T" --vault "$V" --now "${RNOW:-$NOW}" \
        --session s9 --gh-bin "$GH" 2>"$TMP/err"); rc=$?; err=$(cat "$TMP/err"); }
needs() { U needs-you --now "${1:-$NOW}" --gh-bin "${2:-$GH}"; N=$out; }
owner() { q "$N" "next(((x['owner'], (x.get('proposal') or '')[:38]) for x in d['items'] if (x['task'] or x['rollout']) == '$1'), 'absent')"; }
# snap: one hash over every note and the events dir (byte-identity)
snap() { (cd "$TMP" && find "$(basename "$V")" "$(basename "$THREAD_EVENTS_DIR")" -type f | sort | xargs shasum 2>/dev/null | shasum); }
cleared() { C=$(python3 "$UR" cleared --since "${1:-2026-01-01T00:00:00Z}" ${2:+--until "$2"} 2>"$TMP/err"); }
lines() { [ -f "$THREAD_EVENTS_DIR/cleared.jsonl" ] && wc -l < "$THREAD_EVENTS_DIR/cleared.jsonl" | tr -d ' ' || echo 0; }
entry() { grep -c "^- [0-9T:+-]* $2 ($3 " "$T/$1.md"; }
st() { q "$(python3 -c 'import json,re,sys; t=open(sys.argv[1]).read(); print(json.dumps(dict(re.findall(r"(?m)^([a-z_-]+): (.*)$", t.split("\n---\n")[0]))))' "$T/$1.md")" "$2"; }
# ik <task> <source>: a needs-you item's key, as `stops` would print it; rt <task>: its owner|route
ik() { q "$N" "next(__import__('hashlib').sha256((x['source'] + chr(10) + x['text']).encode()).hexdigest()[:12] for x in d['items'] if x['task'] == '$1' and x['source'] == '$2')"; }
rt() { q "$N" "next(f\"{x['owner']}|{x.get('route')}\" for x in d['items'] if x['task'] == '$1')"; }
# NOWUS: t0 at a sub-millisecond instant (the Run record stores a ts to the millisecond)
NOWUS=2026-12-15T00:00:00.123456+00:00

echo "== R1 route sign-in (p72-1)"
use r1
F1="$TMP/f1"; mkdir -p "$F1"
MCPW='- **MCP:** required `mcp__webflow__*`'
# PRE <leg> <chain> <server>: a preflight sign-in reason line; hr <hours>: t0 (NOW) + hours, as a Z stamp
PRE() { printf 'Set aside by Leg %s of [[%s]]: preflight: %s did not answer' "$1" "$2" "$3"; }
hr() { python3 -c 'import sys, datetime as D; print((D.datetime(2026, 12, 15, tzinfo=D.timezone.utc) + D.timedelta(hours=float(sys.argv[1]))).strftime("%Y-%m-%dT%H:%M:%SZ"))' "$1"; }
# sc <chain> <row>...: a chain started unattended from $F1, each row set aside by Leg 1 at its preflight, its Launch
# declaring webflow (NOLAUNCH=1 leaves the Launch out; SXFM another frontmatter line; SCLOSE other closing lines)
sc() {
  local c=$1 r log="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F1"; shift
  for r in "$@"; do log="$log"$'\n'"- 2026-12-01T01:00+00:00 Leg 1 set aside [[$r]] (blocked): preflight"; done
  CELL="\`cc-demo\` from \`$F1\`" XFM="${SXFM:-start: unattended}" LOG="$log"$'\n'"${SCLOSE:-- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck}" chain "$c" "$@"
  for r in "$@"; do note "$r" blocked "$c" "Row $r"; diag "$r" "$(PRE 1 "$c" webflow)" 2026-12-01T01:00+00:00
    [ -n "${NOLAUNCH:-}" ] || sec "$r" '## Launch' "$MCPW"; done
}
# hand <row> <why>: the pass's hand-back of a state-A row at RNOW (default NOW): --begin, hand-back, --finish
hand() {
  local kk; stops "${RNOW:-$NOW}"; kk=$(k "$1" key)
  RN stops-record --begin --act handed-back --key "$kk" --home "$1" --why "$2"; [ "$rc" = 0 ] || return 1
  R hand-back --tasks "$1" --now "$(q "$out" 'd["now"]')"; [ "$rc" = 0 ] || return 1
  RN stops-record --finish --key "$kk" --home "$1"
}
sc c1 si
stops; K1=$(k si key); needs
ok "$(s 'd["due"]')|$(k si route)|$(k si held)|$(owner si)" "1|sign-in|None|('system', '')" "R1 (a): state A reads system, route sign-in, due 1"
RNOW=$NOWUS RN stops-record --begin --act handed-back --key "$K1" --home si --why 'a signed-in session may take it'
ok "$rc|$(q "$out" 'd["tasks"], d["now"]')" "0|('si', '2026-12-15T00:00:00.123000+00:00')" \
  "R1 (b): --begin --act handed-back at a sub-millisecond now prints its tasks and that now floored to the millisecond"
R hand-back --tasks si --now "$(q "$out" 'd["now"]')"; ok "$rc" 0 "R1 (b): hand-back --now hands it back"
RNOW=$NOWUS RN stops-record --finish --key "$K1" --home si; ok "$rc" 0 "R1 (b): --finish closes it"
needs; stops
ok "$(st si 'd.get("status")')|$(q "$N" 'd["clearing"], d["his"]')|$(rt si)" "in_progress|(1, 0)|system|sign-in" \
  "R1 (b): the row is in progress, the system's on route sign-in, clearing"
ok "$(s 'd["due"]')|$(k si held)|$(k si unseen)|$(k si act)" "0|handed back: waits for a Leg|False|wait for a Leg" "R1 (b): not due, held by the waiting reading, seen"
RTS=$(python3 -c 'import json, sys; print(next(json.loads(l)["ts"] for l in open(sys.argv[1]) if json.loads(l)["kind"] == "handed-back"))' "$THREAD_EVENTS_DIR/c1.jsonl")
WS=$(s 'next(x["handed"]["waitingSince"] for x in d["stops"])'); cleared
ok "$(q "$C" '[(l["recordTs"], l["reading"], l["ts"]) for l in d["lines"] if l["act"] == "handed-back"][0]')" \
  "('$RTS', 'handed back: waits for a Leg', '$WS')" \
  "R1 (b): the closing line carries the Run record's ts (matched at the millisecond) and the reading; waitingSince is its ts"
ok "$(entry si handed-back set-aside)" 1 "R1 (b): the note holds the handed-back entry"
N0=$(lines)
stops "$(hr 1)"; RNOW=$(hr 1) RN stops-record --act left --key "$K1" --home si --held
ok "$(s 'd["due"]')|$rc|$(lines)" "0|0|$N0" "R1 (c): t0 + 1 h: not due; left --held writes nothing"
has "$out" 'no-change' "R1 (c): … it prints no-change"
stops "$(hr 19)"; ok "$(s 'd["due"]')" 0 "R1 (c): t0 + 19 h: not due"
stops "$(hr 21)"; ok "$(s 'd["due"]')|$(k si held)" "1|None" "R1 (c): t0 + 21 h: due, held null"
RNOW=$(hr 21) RN stops-record --act his --key "$K1" --home si --why x --pick a --what b --goal c --options d
ok "$rc" 1 "R1 (i): --act his on a handed-back row is refused while no take-back was refused"
RNOW=$(hr 21) L c1 wait-on --task si --not-taken --why 'no signed-in session took it'; ok "$rc" 0 "R1 (d): wait-on --not-taken takes it back"
needs
ok "$(st si 'd.get("status"), d.get("leg_standing"), d.get("handed_back")')|$(owner si)|$(rt si)" "('blocked', '[]', None)|('his', '')|his|None" \
  "R1 (d): blocked again, holding nothing (a never-begun row), his, no route"
ok "$(entry si taken-back set-aside)|$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], d["undo"][:5]')" "1|('taken-back', 'none:')" \
  "R1 (d): the taken-back entry and its closing line, its undo a none: sentence"
B=$(snap); RN stops-record --begin --act handed-back --key "$K1" --home si --why again
ok "$rc|$(snap)" "1|$B" "R1 (f): a second hand-back of a spent task is refused, nothing written"
has "$err" 'is his: no Stops pass acts on it' "R1 (f): … it is his"
echo "== R1 (e) the readings of a handed-back row"
use r1e
sc c2 sp; hand sp 'a signed-in session may take it'; ok "$rc" 0 "R1 (e): handed back"
fm c2 paused 2026-12-15T10:00+00:00
stops "$(hr 21)"; KP=$(k sp key)
ok "$(s 'd["due"]')|$(k sp held)|$(k sp unseen)" "1|paused|True" "R1 (e): a paused chain: held paused, unseen, due"
RNOW=$(hr 21) RN stops-record --act left --key "$KP" --home sp --held; N0=$(lines)
stops "$(hr 21)"; ok "$rc|$(s 'd["due"]')|$(k sp unseen)" "0|0|False" "R1 (e): left --held records the reading: no longer due"
RNOW=$(hr 22) RN stops-record --act left --key "$KP" --home sp --held
ok "$(lines)" "$N0" "R1 (e): a second left --held under the same reading writes nothing"
fm c2 paused; fm c2 start
stops "$(hr 23)"
ok "$(s 'd["due"]')|$(k sp held)|$(k sp unlisted)" "1|handed back: waits for a Leg|no start: unattended" \
  "R1 (e): the pause lifted and the chain off the list (no start: unattended): the waiting reading, unseen, naming why"
RNOW=$(hr 23) RN stops-record --act left --key "$KP" --home sp --held
stops "$(hr 42)"; ok "$(s 'd["due"]')" 0 "R1 (e): 19 hours on that reading's clock (from its left line): not due"
stops "$(hr 44)"; ok "$(s 'd["due"]')|$(k sp held)" "1|None" "R1 (e): … then due, held null"
RNOW=$(hr 44) L c2 wait-on --task sp --not-taken --why 'no session took it'; needs "$(hr 44)"
ok "$rc|$(owner sp)" "0|('his', '')" "R1 (e): --not-taken takes it back to his"

echo "== R1 (e2) the clock reads Leg stamps only"
use r1e2
sc c3 sa sb; hand sa 'a signed-in session may take it'; ok "$rc" 0 "R1 (e2): handed back"
printf -- '- %s Leg 1 set aside [[sb]] (open): r; waits on [[x]]\n' "2026-12-15T10:00+00:00" >> "$T/c3.md"
stops "$(hr 21)"; ok "$(s 'd["due"]')" 2 "R1 (e2): a set-aside line at t0 + 10 h is no Leg stamp: due at t0 + 21 h (sb, state A, too)"
use r1e3
sc c4 sa; hand sa 'a signed-in session may take it'
printf -- '- %s Leg 2 began: leg-2 session s2 in cc-demo from %s\n- %s Leg 2 closed: chain stuck\n' "2026-12-15T10:00+00:00" "$F1" "2026-12-15T10:05+00:00" >> "$T/c4.md"
stops "$(hr 21)"; ok "$(s 'd["due"]')" 0 "R1 (e2): control: a Leg that began and closed at t0 + 10 h restarts the clock"
stops "$(hr 31)"; ok "$(s 'd["due"]')" 1 "R1 (e2): … due 20 hours after it"

echo "== R1 (g) a hand-back that stopped again"
use r1g
sc c5 sg; hand sg 'a signed-in session may take it'
printf -- '- 2026-12-15T05:00+00:00 Leg 2 began: leg-2 session s2 in cc-demo from %s\n- 2026-12-15T05:01+00:00 Leg 2 set aside [[sg]] (blocked): preflight\n' "$F1" >> "$T/c5.md"
fm sg status blocked; fm sg handed_back; diag sg "$(PRE 2 c5 webflow): again" 2026-12-15T05:01+00:00
needs "$(hr 6)"; stops "$(hr 6)"
ok "$(owner sg)|$(rt sg)|$(s '[x["task"] for x in d["stops"]]')" "('his', '')|his|None|[]" \
  "R1 (g): a Leg 2 preflight set-aside after the hand-back is his at once, no route, never listed"
B=$(snap); RNOW=$(hr 6) RN stops-record --begin --act handed-back --key "$(python3 -c 'import hashlib, sys; print(hashlib.sha256(("set-aside\n" + sys.argv[1]).encode()).hexdigest()[:12])' "$(PRE 2 c5 webflow): again")" --home sg --why again
ok "$rc|$(snap)" "1|$B" "R1 (g): --begin --act handed-back on it is refused"

echo "== R1 (h) the route's conditions"
use r1h
PREK() { python3 -c 'import hashlib, sys; print(hashlib.sha256(("set-aside\n" + sys.argv[1]).encode()).hexdigest()[:12])' "$1"; }
sc c6 h-cl h-und
for x in h-cl h-und; do note $x blocked c6 "Row $x"; diag $x "$(PRE 1 c6 mcp__claude_ai_Webflow)" 2026-12-01T01:00+00:00; done
sec h-cl '## Launch' '- **MCP:** required `mcp__claude_ai_Webflow__*`'; sec h-und '## Launch' "$MCPW"
NOLAUNCH=1 sc c7 h-none
sec h-none '## Needs you' 'Which site?'
stops; needs
ok "$(k h-cl route)|$(owner h-und)|$(q "$S" '"h-und" in [x["task"] for x in d["stops"]]')" "sign-in|('his', '')|False" \
  "R1 (h): mcp__claude_ai_Webflow routes against its own Launch item; against mcp__webflow__* it is his, unlisted"
KU=$(PREK "$(PRE 1 c6 mcp__claude_ai_Webflow)"); B=$(snap)
RN stops-record --begin --act handed-back --key "$KU" --home h-und --why x; ok "$rc|$(snap)" "1|$B" "R1 (h): --begin on the undeclared row is refused, nothing written"
has "$err" 'is his: no Stops pass acts on it' "R1 (h): … it is his"
RN stops-record --act his --key "$KU" --home h-und --why x --pick a --what b --goal c --options d; ok "$rc|$(snap)" "1|$B" "R1 (h): … and so is --act his"
KN=$(PREK "$(PRE 1 c7 webflow)")
ok "$(rt h-none)" "his|None" "R1 (h): a row whose note has no ## Launch (a question beside it) is his, no route"
sec h-none '## Launch' "$MCPW"; stops
ok "$(k h-none route)|$(k h-none key)" "sign-in|$KN" "R1 (h): the MCP line added: routed, the same key"
use r1h2
SCLOSE="- 2026-12-01T02:00+00:00 Leg 1 closed: handoff to Leg 2 in cc-demo from $F1
- 2026-12-01T02:01+00:00 Leg 1 hand-over: manual (no harness)" sc c8 h-ho
SXFM='captured: 2026-12-01' sc c9 h-hand
stops; needs
ok "$(rt h-hand)|$(q "$N" 'next(str(x["detail"]) for x in d["items"] if x["task"] == "h-hand")')" \
  "his|None|None" "R1 (h): a hand-run chain's row: his, no route, no Launch line"
KH=$(k h-ho key); B=$(snap)
RN stops-record --begin --act handed-back --key "$KH" --home h-ho --why x
ok "$rc|$(snap)" "1|$B" "R1 (h): a manual hand-over on the chain: --begin is refused, no began written"
has "$err" 'hand-over' "R1 (h): … naming the hand-over"
RN stops-record --act his --key "$KH" --home h-ho --why 'a hand-over stands' --pick 'Leave it set aside: the hand-over starts it' --what w --goal g --options o
ok "$rc" 0 "R1 (h): … and --act his is accepted"
echo "== R1 (e3) handed back while its chain waits behind another"
use r1e3b
sc ca hold-row; sc cb sb
fm hold-row status in_progress; fm hold-row owner lachy   # a person's row in progress holds ca's whole claim
hand sb 'a signed-in session may take it'; KB=$(k sb key)
stops; ok "$rc|$(k sb held)|$(k sb behind)|$(s 'd["due"]')" "0|its chain waits behind another|ca|0" "R1 (e3): --finish reads it behind the holder, not due"
ok "$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["reading"]')" "its chain waits behind another" "R1 (e3): … its closing line holds that reading"
N0=$(lines); stops "$(hr 21)"; ok "$(s 'd["due"]')|$(lines)" "0|$N0" "R1 (e3): t0 + 21 h, still behind: not due, the ledger unchanged"
fm hold-row status done; fm hold-row owner
stops "$(hr 30)"; ok "$(k sb held)|$(k sb unseen)|$(s 'd["due"]')" "handed back: waits for a Leg|True|1" "R1 (e3): the holder lands at t0 + 30 h: the waiting reading, unseen, due"
RNOW=$(hr 30) RN stops-record --act left --key "$KB" --home sb --held; ok "$(( $(lines) - N0 ))" 2 "R1 (e3): left --held writes its pair of lines"
stops "$(hr 30)"; ok "$(s 'd["due"]')|$(k sb handed | python3 -c 'import sys, ast; print(ast.literal_eval(sys.stdin.read())["waitingSince"])')" "0|2026-12-16T06:00:00.000Z" \
  "R1 (e3): not due; waitingSince is that line's ts"
N1=$(lines); RNOW=$(hr 31) RN stops-record --act left --key "$KB" --home sb --held; ok "$(lines)" "$N1" "R1 (e3): an hour on, left --held writes nothing"
stops "$(hr 49)"; ok "$(s 'd["due"]')" 0 "R1 (e3): waitingSince + 19 h: not due"
stops "$(hr 51)"; ok "$(s 'd["due"]')|$(k sb held)" "1|None" "R1 (e3): waitingSince + 21 h: due, held null"
RNOW=$(hr 51) L cb wait-on --task sb --not-taken --why 'no session took it'; ok "$rc" 0 "R1 (e3): --not-taken takes it back"

echo "== R1 (e4) a hold after the hand-back"
use r1e4
sc cc sc4; hand sc4 'a signed-in session may take it'; KC=$(k sc4 key)
sc ca4 hold-4; fm hold-4 status in_progress; fm hold-4 owner lachy   # another chain comes ahead at t0 + 2 h
stops "$(hr 2)"; ok "$(k sc4 held)|$(k sc4 unseen)|$(s 'd["due"]')" "its chain waits behind another|True|1" "R1 (e4): a hold after the hand-back: unseen, due"
RNOW=$(hr 2) RN stops-record --act left --key "$KC" --home sc4 --held; stops "$(hr 2)"; ok "$(s 'd["due"]')" 0 "R1 (e4): left --held records the hold"
fm hold-4 status done; fm hold-4 owner
stops "$(hr 50)"; ok "$(k sc4 held)|$(k sc4 unseen)|$(s 'd["due"]')" "handed back: waits for a Leg|True|1" \
  "R1 (e4): the holder lands at t0 + 50 h: unseen, due, held set (the hold's hours are not counted)"
RNOW=$(hr 50) RN stops-record --act left --key "$KC" --home sc4 --held
stops "$(hr 71)"; ok "$(s 'd["due"]')|$(k sc4 held)" "1|None" "R1 (e4): 21 h after that line: due, held null"
echo "== R1 (i) a take-back refused beside an open Leg"
use r1i
sc c10 si; hand si 'a signed-in session may take it'; KI=$(k si key)
python3 "$LEG" begin --rollout "$T/c10.md" --tasks-dir "$T" --vault "$V" --now "$(hr 0.5)" --session s2 --cwd "$F1" >/dev/null 2>"$TMP/err"
ok "$?" 0 "R1 (i): Leg 2 begins at t0 + 30 min, its session then gone (its lease lapses)"
stops "$(hr 21)"; WS=$(k si handed | python3 -c 'import sys, ast; print(ast.literal_eval(sys.stdin.read())["waitingSince"])')
ok "$(s 'd["due"]')|$(k si held)" "1|None" "R1 (i): an open Leg whose lease lapsed, past the bound: due, held null"
RNOW=$(hr 21) L c10 wait-on --task si --not-taken --why 'no session took it'; ok "$rc" 1 "R1 (i): --not-taken refuses beside the open Leg"
RNOW=$(hr 21) RN stops-record --act left --key "$KI" --home si --refused "$err"; ok "$rc" 0 "R1 (i): the refusal is recorded left --refused"
stops "$(hr 22)"
ok "$(s 'd["due"]')|$(k si handed | python3 -c 'import sys, ast; print(ast.literal_eval(sys.stdin.read())["waitingSince"])')" "1|$WS" \
  "R1 (i): still due, waitingSince unchanged (a refusal records no reading)"
RNOW=$(hr 22) RN stops-record --act his --key "$KI" --home si --why 'its Leg is open and its session is gone' \
  --pick 'Take over the open Leg: /thread:repair [[c10]] takes it over, and the row then runs or is set aside' --what w --goal g --options o
needs "$(hr 22)"; ok "$rc|$(owner si)" "0|('his', 'Take over the open Leg: /thread:repair')" "R1 (i): refused again, --act his is accepted: his"

echo "== R1 (j) his undo of a hand-back"
use r1j
sc c11 sj sk; hand sj 'a signed-in session may take it'; hand sk 'a signed-in session may take it'
fm sk owner lead-x; fm sk handed_back
L c11 wait-on --task sk --not-taken --overturn --why 'sign in first'; ok "$rc" 1 "R1 (j): --not-taken --overturn refuses a claimed row"
L c11 wait-on --task sj --not-taken --overturn --why 'sign in first'; ok "$rc" 0 "R1 (j): --not-taken --overturn on an unclaimed row"
needs
ok "$(st sj 'd.get("status")')|$(owner sj)|$(rt sj)" "blocked|('his', \"You overturned the Stops pass's handed\")|his|None" \
  "R1 (j): blocked, his, no route, his words the proposal"
ok "$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], d["undoes"]')" "('overturned', 'handed-back')" "R1 (j): one overturned line, undoing handed-back"
KJ=$(python3 -c 'import hashlib, sys; print(hashlib.sha256(("set-aside\n" + sys.argv[1]).encode()).hexdigest()[:12])' "$(PRE 1 c11 webflow)")
B=$(snap); RN stops-record --begin --act handed-back --key "$KJ" --home sj --why again; ok "$rc|$(snap)" "1|$B" "R1 (j): it is spent: --begin refused"

echo "== R1 (k) and (l) the record, and cuts"
use r1k
sc c12 sk sl sm
stops; KK=$(k sk key); KL=$(k sl key); KM=$(k sm key)
RN stops-record --begin --act handed-back --key "$KK" --home sk --why w; R hand-back --tasks sk --now "$NOW"
chmod 000 "$THREAD_EVENTS_DIR/c12.jsonl"
RN stops-record --finish --key "$KK" --home sk; chmod 644 "$THREAD_EVENTS_DIR/c12.jsonl"
ok "$rc|$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], "recordTs" in d')" "0|('handed-back', False)" \
  "R1 (k): an unreadable Run record: the note half holds, the line closes with no recordTs"
has "$err" 'WARN' "R1 (k): … with one WARN"
stops; ok "$(k sk act)" "wait for a Leg" "R1 (k): … and the row is handed back all the same"
RNOW=$NOWUS RN stops-record --begin --act handed-back --key "$KL" --home sl --why w; R hand-back --tasks sl --now "$(q "$out" 'd["now"]')"
stops "$NOWUS"; ok "$(s '[(x["home"], x["stands"]) for x in d["unrecorded"]]')|$(s 'd["due"]')|$(s '"sl" in [x["task"] for x in d["stops"]]')" "[('sl', False)]|2|False" \
  "R1 (l): a cut after hand-back: unrecorded, stands false, due, no handed-back item yet" 
fm sl owner lead-y; fm sl handed_back
RNOW=$NOWUS RN stops-record --finish --key "$KL" --home sl
ok "$rc|$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], "recordTs" in d, "reading" in d')|$(entry sl handed-back set-aside)" \
  "0|('handed-back', True, False)|1" "R1 (l) 1: a Leg claimed it before --finish (t0 sub-millisecond): closed with recordTs, its entry written, no reading"
RN stops-record --begin --act handed-back --key "$KM" --home sm --why w
RN stops-record --finish --key "$KM" --home sm
stops; ok "$rc|$(s '[(x["home"], x["stands"]) for x in d["unrecorded"]]')|$(k sm route)" "1|[('sm', True)]|sign-in" \
  "R1 (l) 3: a cut before hand-back ran: --finish refuses, stands true, the row still state A"

echo "== R1 (m) a ledger that cannot be read"
use r1m
sc c13 sn; hand sn 'a signed-in session may take it'
chmod 000 "$THREAD_EVENTS_DIR/cleared.jsonl"; stops "$(hr 30)"; chmod 644 "$THREAD_EVENTS_DIR/cleared.jsonl"
ok "$(k sn held)|$(k sn unseen)|$(s 'd["due"]')" "handed back: waits for a Leg|False|0" "R1 (m): the entry reads its reading, unseen false, not due"
has "$(s 'd["warns"]')" 'WARN' "R1 (m): … with a WARN"

echo "== R1 (n) a chain whose engine snapshot is gone"
use r1n
SXFM="start: unattended\nengine_snapshot: \"$TMP/gone\"" sc c14 so
stops; KO=$(k so key)
RN stops-record --begin --act handed-back --key "$KO" --home so --why w; ok "$rc" 0 "R1 (n): --begin writes its began"
RES=$(python3 "$root/skills/_shared/scripts/engine-snapshot.py" resolve --rollout "$T/c14.md" --tasks-dir "$T" 2>"$TMP/err"); RC=$?
ok "$RC|$(printf '%s' "$RES" | grep -c '"root": "/')" "3|0" "R1 (n): resolve exits 3 with no root"
LINE="$(head -1 "$TMP/err")"; RN stops-record --act left --key "$KO" --home so --refused "${LINE:-no root}"; ok "$rc" 0 "R1 (n): recorded left --refused"
stops; ok "$(s 'd["due"]')|$(k so last | python3 -c 'import sys, ast; print(ast.literal_eval(sys.stdin.read())["act"])')" "1|left" "R1 (n): still due, its last the refusal"
RN stops-record --act his --key "$KO" --home so --why 'its engine is gone' --pick 'Leave it set aside: repair moves the engine' --what w --goal g --options o
needs; ok "$rc|$(owner so)" "0|('his', 'Leave it set aside: repair moves the e')" "R1 (n): the second refusal: --act his is accepted, his"
echo "== R2 the two gate routes (p72-1)"
use r2
# a constructed same-words pair (labelled: no recorded pair exists): his earlier signature on p0, its gate on the chain
GP='credential: use the Algolia test key for the search probe'
GN='credential: use the Mailgun test key for the mail probe'; GS='credential: use the Twilio test key for the sms probe'
GU='credential: use the Resend test key for the mail probe'; GQ='credential: use the Sentry test key for the error probe'
# p72-2: neither a Leg's own settled-publish line nor the lead's is his signature (_his_signature's allowlist)
GL='credential: use the Postmark test key for the mail probe'; GD='credential: use the Segment test key for the event probe'
note p0 done - 'Earlier work'
sec p0 '## Approved gates' "- $GP (approved 2026-12-07, Lachy's \"yes, the test key\")
- $GN
- $GS (approved 2026-12-07, under the standing approval)
- $GU (approved 2026-12-07, signed by Upkeep for Lachy)
- $GQ (approved 2026-12-07, signed by the Stops pass on his ruling)
- $GL (approved 2026-12-07, settled publish, signed by its Leg on his ruling)
- $GD (approved 2026-12-07, signed by the lead)
- spend: 5 USD on the API (approved 2026-12-07, Lachy's \"fine\")
- irreversible: delete the old mirror repo (approved 2026-12-07, Lachy's \"go\")
- irreversible: publish the post live (approved 2026-12-07, Lachy's \"go\")
- irreversible: switch the Stripe checkout live (approved 2026-12-07, Lachy's \"go\")
- irreversible: a live Webflow publish of animately.co (approved 2026-12-07, Lachy's \"go\")"
HL16='credential: read PostHog project 79817 with the key already on this Mac (POSTHOG_PERSONAL_API_KEY), read-only, aggregate counts only, for this task'
SEN='credential: read Sentry issues created since 1 Dec, with the events sent from the present build, with the key already on this Mac (SENTRY_AUTH_TOKEN), read-only'
W85='credential: POSTHOG_PERSONAL_API_KEY write use, to create the multivariate feature flag smart-slider-credit-packs (control 50 / 1-credit 50 / 5-credit 0) and a saved '"'"'Smart Slider paid funnel (credit packs)'"'"' funnel insight in the production Animately PostHog project 79817'
# a2..a15: the 16 Dec text with a second act joined by `then`, `and` or a comma alone (the fence fails closed on it)
ACTS=('then reset the cohort' 'and archive the old flags' 'then add a cohort' 'and set the flag to 50%'
      'then upload the export to S3' 'and enable the experiment' 'then drop the test table' 'then revoke the old key'
      'and push the results' 'and trigger a recompute' 'and toggle the flag' 'and patch the insight'
      'and save a new insight' 'and invite the analyst')
AROWS=""; i=1; for a in "${ACTS[@]}"; do i=$((i + 1)); AROWS="$AROWS a$i"; done
ROWS="pr ann std upk stp lgp ldr spd und pub cu lp two tok ro sen w85 wr upd nom env spw mix int$AROWS"
chain c20 $ROWS
for r in $ROWS; do note "$r" gate-pending c20 "Row $r"; done
gates pr "$GP"; gates ann "$GN"; gates std "$GS"; gates upk "$GU"; gates stp "$GQ"; gates lgp "$GL"; gates ldr "$GD"; gates spd 'spend: 5 USD on the API'
gates und 'irreversible: delete the old mirror repo'; gates pub 'irreversible: publish the post live'
gates cu 'irreversible: switch the Stripe checkout live'; gates lp 'irreversible: a live Webflow publish of animately.co'
gates two "$GP" 'credential: use the Algolia admin key for the search probe'
gates tok 'credential: use the Algolia test key for the index probe'
gates ro "$HL16"; gates sen "$SEN"; gates w85 "$W85"; gates wr "${HL16%, for this task}, and write the cohort"
gates upd "$HL16, then update the dashboard"; gates nom 'credential: read PostHog project 79817 with the key (POSTHOG_PERSONAL_API_KEY), read-only'
gates env 'credential: read PostHog with the keys already on this Mac (POSTHOG_PERSONAL_API_KEY, SENTRY_AUTH_TOKEN), read-only'
gates spw "$HL16, within the API budget"; gates mix "$GP" "$HL16"
i=1; for a in "${ACTS[@]}"; do i=$((i + 1)); gates "a$i" "$HL16, $a"; done
gates int "$HL16"; fm int pr 'https://github.com/o/r/pull/9'
sec int '## Integration log' '2026-12-14T23:00+00:00 set-aside path=integrator pr=9 anchor=- head=- base=- wait=- duration=- triggers=-'
needs; stops
ok "$(rt pr)|$(rt ro)|$(rt sen)|$(rt int)" "system|precedent|system|read-only|system|read-only|his|None" \
  "R2: a gate he signed in the same words elsewhere routes precedent; the 16 Dec PostHog text and a Sentry read route read-only; the 16 Dec text stopped at Integration carries no route and is his"
NR="ann std upk stp lgp ldr spd und pub cu lp two tok mix w85 wr upd nom env spw$AROWS"
ok "$(for r in $NR; do v=$(rt $r); printf '%s ' "${v#*|}"; done)" "$(for r in $NR; do printf 'None '; done)" \
  "R2: none carries a route (each is the owner rule's as before): no annotation, a standing, Upkeep, Stops-pass, Leg's settled-publish or lead's mark, a spend, two Upkeep fence words, a cannot_undo class, a live publish, one of two without a precedent, one token off, two routes, p8-5's write gate, write or update appended, no 'already on this Mac', two keys, a spend word, and each of the fourteen second acts"
# p72-3: the standing approval's read-key signing of another gate on [[pr]], written first (no undo verb: `none:`)
printf '%s\n' '{"v": 1, "ts": "2026-12-14T12:00:00Z", "host": "h", "rollout": null, "task": null, "kind": "cleared", "act": "signed", "source": "gate", "key": "0123456789ab", "home": "pr", "why": "a read-only read with a declared read key", "did": "d", "undo": "none: u", "route": "read-key", "stage": "run"}' >> "$THREAD_EVENTS_DIR/cleared.jsonl"
RN sign-ruling --task pr --precedent p0 --why 'he signed these words on p0'; ok "$rc" 0 "R2: sign-ruling --precedent signs it"
ok "$(grep -c 'signed by the Stops pass on his ruling)$' "$T/pr.md")|$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], d["precedent"], d["where"].endswith("p0.md")')" \
  "1|('signed', 'p0', True)" "R2: … with the pass's mark, the ledger naming the precedent and its note"
RN sign-ruling --task pr --unsign --why 'he keeps it'; ok "$rc|$(st pr 'd.get("status")')" "0|gate-pending" "R2: --unsign puts it back"
RN sign-ruling --task pr --unsign --why 'he keeps it'; ok "$rc|$out" "0|pr: unsigned [no-change]" \
  "R2: … a repeat is [no-change]: the standing approval's read-key signing on it is no signature of the pass's (p72-3)"
B=$(snap); RN sign-ruling --task ro --precedent p0 --why w; ok "$rc|$(snap)" "1|$B" "R2: --precedent with no such line is refused"
for r in ann std upk lgp ldr spd und pub cu lp; do
  B=$(snap); RN sign-ruling --task $r --precedent p0 --why w; ok "$rc|$(snap)" "1|$B" "R2: --precedent on [[$r]] is refused, nothing written"
done
RN sign-ruling --task ro --ruling "$RULING" --where "$HLD" --why 'his ruling of 18 Dec'; ok "$rc" 0 "R2: --ruling from how-lachy-decides.md signs a read-only gate"
RN sign-ruling --task ro --unsign --why 'he keeps it'; ok "$rc|$(st ro 'd.get("status")')" "0|gate-pending" "R2: --unsign puts it back"
printf '# 0002\n\n## Decision\n\n%s\n' "$RULING" > "$V/0002.md"; mkdir -p "$V/docs/adr"; cp "$V/0002.md" "$V/docs/adr/0002-x.md"
for w in "$V/docs/adr/0002-x.md" "$T/sen.md"; do
  B=$(snap); RN sign-ruling --task sen --ruling "$RULING" --where "$w" --why w; ok "$rc|$(snap)" "1|$B" "R2: a read-only gate quoted from $(basename "$w") is refused"
done
B=$(snap); RN sign-ruling --task int --ruling "$RULING" --where "$HLD" --why w; ok "$rc|$(snap)" "1|$B" "R2: the Integration route is refused"
B=$(snap); RN sign-ruling --task w85 --ruling "$RULING" --where "$HLD" --why w; ok "$rc|$(snap)" "1|$B" "R2: p8-5's write gate is refused if named"
B=$(snap); RCS=""; for r in $AROWS; do RN sign-ruling --task $r --ruling "$RULING" --where "$HLD" --why w; RCS="$RCS$rc"; done
ok "$RCS|$(snap)" "11111111111111|$B" "R2: sign-ruling refuses each of the fourteen second acts, nothing written"
B=$(snap); RN sign-ruling --task sen --ruling 'Read-only reads are fine, he said, any time at all.' --where "$HLD" --why w
ok "$rc|$(snap)" "1|$B" "R2: a quote the fence does not find is refused"
RN stops-record --act his --key "$(k sen key)" --home sen --why 'no written ruling' --pick 'Sign off: a read' --what w --goal g --options o
ok "$rc" 0 "R2: … then --act his is accepted on the routed gate"

echo "== R3 route felt (p72-1)"
use r3
XFM='paused: 2026-12-14T00:00+00:00' par r30 f-open f-carried f-again f-fail
note f-open done r30 'Try the money path' 'merged: 2026-12-09T00:00+00:00'
sec f-open '## Felt check' '- 2026-12-09T10:00+00:00 open: the PR checks of [[f-open]] read green'
note f-carried review r30 'Try it live' 'merged: 2026-12-09T00:00+00:00' 'live: 2026-12-09T05:00+00:00'
sec f-carried '## Felt check' '- 2026-12-09T10:00+00:00 open: try it by hand'
note f-fail done r30 'Try the slider' 'merged: 2026-12-09T00:00+00:00'
sec f-fail '## Felt check' '- 2026-12-09T10:00+00:00 open: the slider feels right'
needs; stops
ok "$(q "$N" 'sorted((x["task"], x["owner"], x.get("route")) for x in d["items"] if x["source"] == "felt-check")')" \
  "[('f-carried', 'his', None), ('f-fail', 'system', 'felt'), ('f-open', 'system', 'felt')]" \
  "R3: an open check on a plain task is the system's, route felt; a carried fix's is his"
ok "$(k f-open held)|$(s 'd["due"]')" "None|2" "R3: due on a paused rollout too (a Felt check is never held)"
KF=$(k f-open key); N0=$(lines)
RN stops-record --act checked --key "$KF" --home f-open --saw 'gh pr checks 41: all 12 green' --why 'the PR checks it names read green'
ok "$rc|$(grep -c '^- 2026-12-15T00:00+00:00 passed: gh pr checks 41: all 12 green (agent)$' "$T/f-open.md")" "0|1" "R3: checked writes the agent's pass line under its Felt check"
needs; ok "$(owner f-open)|$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], d["saw"], bool(d["undo"]) and not d["undo"].startswith("none:")')" \
  "absent|('checked', 'gh pr checks 41: all 12 green', True)" "R3: the item is gone; the closing line holds what it saw and a real undo"
UNDO=$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["undo"]')
eval "${UNDO/<his words>/it was not checked}" >/dev/null 2>"$TMP/err"; ok "$?" 0 "R3: its undo, run as it reads, reopens the check"
needs; ok "$(owner f-open)|$(grep -c ' open: the PR checks of \[\[f-open\]\] read green$' "$T/f-open.md")|$(ik f-open felt-check)" "('his', \"You overturned the Stops pass's checke\")|2|$KF" \
  "R3: the item is back, his, its open line the same text (the same key)"
RN stops-record --act checked --key "$(ik f-carried felt-check)" --home f-carried --saw x --why y 2>/dev/null; ok "$rc" 1 "R3: checked refuses a carried fix"
RN stops-record --act checked --key "$(k f-fail key)" --home f-fail --saw '' --why y; ok "$rc" 2 "R3: checked refuses an empty --saw (usage)"
RN stops-record --act his --key "$(k f-fail key)" --home f-fail --why 'how the slider feels is his to judge' \
  --pick 'Leave it open: the Smart Slider walk makes it' --what w --goal g --options o
needs; ok "$rc|$(owner f-fail)|$(ls "$T" | grep -c '^fix-')" "0|('his', 'Leave it open: the Smart Slider walk m')|0" "R3: a check of feel is marked his on its first pass, no fix filed"
echo "== R4 an unclosed chain (p72-1)"
use r4
F4="$TMP/f4"; mkdir -p "$F4"
# dc <chain> <log tail>: an all-done chain of one row, run from $F4 (DXFM: its frontmatter line)
dc() {
  CELL="\`cc-demo\` from \`$F4\`" XFM="${DXFM:-captured: 2026-12-01}" LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F4
- 2026-12-01T00:10+00:00 Leg 1 claimed [[$1-r]]
$2" chain "$1" "$1-r"
  note "$1-r" done "$1" "Row of $1" 'leg: 1'
}
dc u-hand '- 2026-12-01T01:00+00:00 Leg 1 closed: complete'
DXFM='start: unattended' dc u-ho "- 2026-12-01T01:00+00:00 Leg 1 closed: handoff to Leg 2 in cc-demo from $F4
- 2026-12-01T01:01+00:00 Leg 1 hand-over: manual (no harness)"
DXFM='start: unattended' dc u-list '- 2026-12-01T01:00+00:00 Leg 1 closed: complete'
dc u-quiet '- 2026-12-14T12:00+00:00 Leg 1 closed: complete'
dc u-open ''
DXFM='paused: 2026-12-10T00:00+00:00' dc u-pause '- 2026-12-01T01:00+00:00 Leg 1 closed: complete'
DXFM='start: unattended' dc u-halt '- 2026-12-01T01:00+00:00 Leg 1 closed: halted: the build broke'
needs; stops
ok "$(q "$N" 'sorted((x["rollout"], x["owner"], x["kind"], x["task"], x["act"]) for x in d["items"] if x["source"] == "unclosed")')" \
  "[('u-halt', 'his', 'hands-on', None, 'run its Complete: /thread:repair [[u-halt]]'), ('u-hand', 'his', 'hands-on', None, 'run its Complete: /thread:repair [[u-hand]]'), ('u-ho', 'his', 'hands-on', None, 'run its Complete: /thread:repair [[u-ho]]')]" \
  "R4: an unclosed item, his, per chain off the list; none quiet, with an open Leg, paused or listed"
ok "$(q "$N" '[x["why"] for x in d["items"] if x["source"] == "unclosed"]')" \
  "['The Demo rollout has every task done, but its Complete never ran: it is off the Waiting list, so no Leg runs it.', 'The Demo rollout has every task done, but its Complete never ran: it is run by hand, so its closing Leg is yours to start.', 'The Demo rollout has every task done, but its Complete never ran: its last Leg handed over by hand and no Leg has begun since.']" \
  "R4: each by its why: halted (unclosed-other), run by hand, a manual hand-over"
# unclosed-silent's why (`no Leg acts next`) no all-done chain reaches today (its plan is always `complete`), so its row
# reads the listed chain u-list through waiting_listed stubbed to that why
ok "$(python3 - "$UR" "$T" "$NOW" <<'PY2' 2>&1
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("ur", sys.argv[1]); ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
rr = ur.load_rr(); T = Path(sys.argv[2])
ur.leg_soft(rr, []).waiting_listed = lambda *a, **k: (None, "no Leg acts next")
live = [(p, n) for p, n, _w in ur.rollout_notes(rr, T, archive=False) if p.stem == "u-list"]
print([i["why"] for i in ur.unclosed_items(rr, T, rr._walk_of(T), live, rr._parse_ts(sys.argv[3]), [])])
PY2
)" "['The Demo rollout has every task done, but its Complete never ran, and nothing will start the Leg that runs it.']" \
  "R4: no Leg acts next reads unclosed-silent"
ok "$(s '[x for x in d["stops"] if x["source"] == "unclosed"]')" "[]" "R4: never in stops[]"
KU=$(q "$N" 'next(__import__("hashlib").sha256(("unclosed" + chr(10) + x["text"]).encode()).hexdigest()[:12] for x in d["items"] if x["rollout"] == "u-hand")')
B=$(snap); RN stops-record --act his --key "$KU" --home u-hand --why x --pick a --what b --goal c --options d
ok "$rc|$(snap)" "1|$B" "R4: stops-record refuses any act on it, nothing written"
echo "== R18 the rehearsal: the recorded twelve of 18 Dec (p72-1)"
use r18
FW="$TMP/fw"; mkdir -p "$FW"
W18=website-re-design-rollout-2026-11-18; W04=website-re-design-rollout-2026-12-04
R1T=website-re-design-followup-text-tertiary-live-exceptions; R2T=site-pass-compress-256kb-most-gifs-fit-claim-unverified
SNAP="$TMP/snap18"; mkdir -p "$SNAP/skills/_shared/scripts"
printf '# an engine from before p71-2\n# --surface-wait\ndef leads_back(\n' > "$SNAP/skills/_shared/scripts/unfinished-rollout.py"
# rc18 <chain> <surface> <frontmatter line> <log> <row>...: a serial chain launched from $FW, every row on <surface>
rc18() {
  local c=$1 sf=$2 x=$3 log=$4 t i=0; shift 4
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nprojects: ["[[Animately]]"]\nshape: serial\nchain_copies: []\n%b\n' "$x"
    printf 'surfaces:\n  - "%s"\n---\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n' "$sf"
    for t in "$@"; do i=$((i + 1)); printf '| %s | [[%s]] | `cc-animately-web` from `%s` | `%s` |\n' "$i" "$t" "$FW" "$sf"; done
    printf '\n## Leg log\n\n%s\n' "$log"; } > "$T/$c.md"
}
LG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-animately-web from $FW"
ST="- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck"
LAUNCH=$'- **Launch:** `cc-animately-web`\n- **MCP:** required `mcp__webflow__*`'
# rows 1 and 2: the two sign-in set-asides, their reasons verbatim
rc18 "$W18" vault:Work/Web 'start: unattended' "$LG"$'\n'"- 2026-12-01T01:00+00:00 Leg 1 set aside [[$R1T]] (blocked): preflight"$'\n'"$ST" "$R1T"
rc18 "$W04" vault:Work/Site 'start: unattended' "$LG"$'\n'"- 2026-12-01T01:00+00:00 Leg 1 set aside [[$R2T]] (blocked): preflight"$'\n'"$ST" "$R2T"
note "$R1T" blocked "$W18" 'Text tertiary live exceptions'
diag "$R1T" "Set aside by Leg 1 of [[$W18]]: preflight: webflow did not answer: the Webflow MCP (mcp.webflow.com, OAuth) is not signed in for this Leg's session, so no Webflow tool loads and the style edits and the live publish cannot run. Sign in to Webflow from this Session's card on the Chorus Stage, then hand back with /thread:repair. The task's note declares no MCP line in a Launch section, so begin's preflight never listed webflow: adding one (MCP: required mcp__webflow__*) would let the preflight and the Stage catch this before a Leg opens." 2026-12-01T01:00+00:00
note "$R2T" blocked "$W04" 'The 256 KB claim'
diag "$R2T" "Set aside by Leg 1 of [[$W04]]: preflight: webflow did not answer (the Webflow MCP needs a sign-in, which this unattended Leg cannot complete; the task's deliverable is the FAQ copy staged in Webflow). Sign Webflow in on this launch's Session card, then hand back." 2026-12-01T01:00+00:00
for x in "$R1T" "$R2T"; do sec "$x" '## Launch' "$LAUNCH"; done
# the three all-done chains on the 18 Nov chain's cell: two on the legacy snapshot (recorded), one current (the control)
for c in done16 done17 donecur; do
  x='start: unattended'; [ $c = donecur ] || x="start: unattended\nengine_snapshot: \"$SNAP\""
  rc18 $c vault:Work/Web "$x" "- 2026-12-02T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-animately-web from $FW"$'\n'"$ST" "$c-row"
  note "$c-row" done $c "The $c row" 'leg: 1'
done
# rows 3, 4 and 5 on one chain: the PostHog read gate (16 Dec text), a production test account gate, the wording pick
HL16='credential: read PostHog project 79817 with the key already on this Mac (POSTHOG_PERSONAL_API_KEY), read-only, aggregate counts only, for this task'
HL07="credential: read PostHog project 79817 with the key already on this Mac, read-only, aggregate counts only, for this task (approved 2026-12-07, Lachy's \"Approve and queue the Android check\", relayed by the Dot handoff)"
rc18 an16 vault:Work/A 'start: unattended' "$LG"$'\n'"- 2026-12-01T01:00+00:00 Leg 1 set aside [[an-ph]] (gate-pending): a gate
- 2026-12-01T01:01+00:00 Leg 1 set aside [[an-acct]] (gate-pending): a gate
- 2026-12-01T01:02+00:00 Leg 1 set aside [[an-word]] (blocked): wording"$'\n'"$ST" an-ph an-acct an-word
note an-ph gate-pending an16 'Read the Android cohort'; gates an-ph "$HL16"
note an-acct gate-pending an16 'Check the production test account'
gates an-acct 'credential: sign in to the production test account for the paid funnel check'   # wording constructed
note an-word blocked an16 'Pick the pricing wording'; diag an-word 'Set aside by Leg 1 of [[an16]]: the wording needs his pick' 2026-12-01T01:02+00:00
sec an-word '## Needs you' 'Which pricing wording ships?'
hmark() { local kk; kk=$(python3 -c 'import hashlib, sys; print(hashlib.sha256((sys.argv[1] + chr(10) + sys.argv[2]).encode()).hexdigest()[:12])' "$3" "$4")
  if grep -q '^## Stops pass$' "$T/$1.md"; then printf -- '- %s his (%s %s): %s\n' "$2" "$3" "$kk" "$5" >> "$T/$1.md"
  else sec "$1" '## Stops pass' "- $2 his ($3 $kk): $5"; fi; }
hmark an-word 2026-12-10T00:00+00:00 set-aside 'Set aside by Leg 1 of [[an16]]: the wording needs his pick' \
  'Leave it set aside: the wording is his. What: two wordings compete. Goal: the pricing page ships. Options: pick one, or keep both.'
note android-check done - 'The Android check'; sec android-check '## Approved gates' "- $HL07"
# rows 6 to 12: Felt checks of plain tasks
felt() { note "$1" done - "$2" 'merged: 2026-12-10T00:00+00:00'; sec "$1" '## Felt check' "- 2026-12-10T10:00+00:00 open: $3"; }
felt money-path-pr 'The money path PR' 'the PR checks of [[money-path-pr]] read green before it is called done'
felt slider-p10-6 'Slider feel' 'the slider feels right on a phone'
felt slider-p10-7 'Slider snap' 'the snap points feel natural to drag'
felt site-p11-1 'Live hero' 'the hero loads on animately.co in a browser'
felt site-p11-4 'Live pricing' 'the pricing page shows the new plans in a browser'
felt site-p11-11 'Live footer' 'the footer links resolve on the live site'
felt analyzer-err 'Analyzer errors' 'the analyzer error rate in PostHog stays under 1 percent'
needs; stops
ok "$(q "$N" 'd["count"], d["his"], d["clearing"]')" "(12, 2, 10)" "R18: before the pass: 12 stops, 2 his (rows 4 and 5), 10 clearing"
ok "$(k "$R1T" route)|$(k "$R2T" route)|$(k an-ph route)" "sign-in|sign-in|read-only" "R18: rows 1 and 2 read route sign-in, row 3 read-only"
U waiting --now "$NOW"; WT=$out
wt() { q "$WT" "next(((x['held_by'], x.get('held_on', '-')) for x in d['waiting'] if x['slug'] == '$1'), 'off')"; }
ok "$(wt done16)|$(wt done17)|$(wt donecur)" "('$W18', 'system')|('$W18', 'system')|(None, '-')" \
  "R18: the two legacy chains are held by the 18 Nov chain, on the system; the current one is free"
B=$(snap); RN sign-ruling --task an-ph --precedent android-check --why 'the 7 Dec line'
ok "$rc|$(snap)" "1|$B" "R18: row 3: --precedent naming the 7 Dec task is refused (the words differ)"
# the pass, played by its commands
printf '\n## 18 Dec\n\nA read-only read with a key already on this Mac is never asked: an agent makes it and says so after.\n' >> "$HLD"
hand "$R1T" 'a signed-in session may take it'; ok "$rc" 0 "R18: row 1 handed back"
hand "$R2T" 'a signed-in session may take it'; ok "$rc" 0 "R18: row 2 handed back"
RN sign-ruling --task an-ph --ruling 'A read-only read with a key already on this Mac is never asked: an agent makes it and says so after.' \
  --where "$HLD" --why 'his 18 Dec ruling'; ok "$rc" 0 "R18: row 3 signed on route read-only"
stops; RN stops-record --act checked --key "$(k money-path-pr key)" --home money-path-pr --saw 'gh pr checks: all green' --why 'the checks it names read green'
ok "$rc" 0 "R18: row 6 checked"
his() { RN stops-record --act his --key "$(k "$1" key)" --home "$1" --why "$2" --pick "$3" --what 'a Felt check' --goal 'the work is proven' --options 'make it, or leave it open'; }
for x in slider-p10-6 slider-p10-7; do his $x 'how it feels is his to judge' 'Leave it open: the Smart Slider walk makes it'; ok "$rc" 0 "R18: $x his (feel)"; done
for x in site-p11-1 site-p11-4 site-p11-11; do his $x 'it needs a browser on the live site' 'Leave it open: the Animately walk makes it, agent first'; ok "$rc" 0 "R18: $x his (a browser)"; done
his analyzer-err 'it needs the PostHog key' 'Leave it open: [[animately-read-analyzer-errors]] makes it'; ok "$rc" 0 "R18: row 12 his (a key)"
needs; stops
ok "$(q "$N" 'd["his"], d["clearing"]')|$(s 'd["due"]')" "(8, 2)|0" "R18: after one pass: 8 his, 2 clearing, nothing due"
ok "$(k "$R1T" held)|$(k "$R1T" unseen)|$(k "$R2T" held)|$(k "$R2T" unseen)" "handed back: waits for a Leg|False|handed back: waits for a Leg|False" \
  "R18: rows 1 and 2 held by the waiting reading, seen"
ok "$(python3 -c 'import json, sys
L = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
c = [d for d in L if d["act"] != "began"]
print(sorted(d["act"] for d in c), all(d.get("undo") for d in c), [bool(d.get("recordTs")) and bool(d.get("reading")) for d in c if d["act"] == "handed-back"])' "$THREAD_EVENTS_DIR/cleared.jsonl")" \
  "['checked', 'handed-back', 'handed-back', 'his', 'his', 'his', 'his', 'his', 'his', 'signed'] True [True, True]" \
  "R18: the closing lines: signed, checked, two handed-back (each with recordTs and reading), six his, every one with an undo"
ok "$(q "$N" 'sorted((x.get("proposal") or "")[:56] for x in d["items"] if x["task"] in ("site-p11-1", "site-p11-4", "site-p11-11", "analyzer-err"))')" \
  "['Leave it open: [[animately-read-analyzer-errors]] makes ', 'Leave it open: the Animately walk makes it, agent first.', 'Leave it open: the Animately walk makes it, agent first.', 'Leave it open: the Animately walk makes it, agent first.']" \
  "R18: rows 9 to 12 name the sitting or task that makes them"
U waiting --now "$NOW"; WT=$out
ok "$(wt done16)|$(wt done17)|$(wt donecur)|$(q "$N" '[x for x in d["items"] if x["source"] == "unclosed"]')" \
  "('$W18', 'system')|('$W18', 'system')|('$W18', 'system')|[]" \
  "R18: all three all-done chains held by the 18 Nov chain (the handed-back row holds its cell), on the system; no unclosed item"
# ending (i), the recorded one (a Login was signed in), on a copy: a Leg claims and lands rows 1 and 2
cp -R "$V" "$V-i"; cp -R "$THREAD_EVENTS_DIR" "$THREAD_EVENTS_DIR-i"
TS=$T; ES=$THREAD_EVENTS_DIR; T="$V-i/Work/Tasks"; export THREAD_EVENTS_DIR="$ES-i"
for x in "$R1T" "$R2T"; do fm "$x" status done; fm "$x" handed_back; fm "$x" leg 2; done
needs; U waiting --now "$NOW"; WT=$out
ok "$(wt done16)|$(wt done17)|$(wt donecur)|$(q "$N" 'd["his"]')" "(None, '-')|(None, '-')|(None, '-')|8" "R18: ending (i): the rows land, all three chains are free, 8 his"
T=$TS; export THREAD_EVENTS_DIR=$ES
# ending (ii): no Login signed in, so no Leg takes them
stops "$(hr 21)"; ok "$(s 'd["due"]')" 2 "R18: ending (ii): t0 + 21 h, both rows due"
for x in "$R1T" "$R2T"; do c=$W18; [ "$x" = "$R2T" ] && c=$W04
  RNOW=$(hr 21) L "$c" wait-on --task "$x" --not-taken --why 'no signed-in session took it'; ok "$rc" 0 "R18: ending (ii): $x taken back"; done
needs "$(hr 21)"; U waiting --now "$(hr 21)"; WT=$out
ok "$(q "$N" 'd["his"]')|$(wt donecur)|$(wt done16)|$(wt done17)" "10|(None, '-')|('$W18', 'him')|('$W18', 'him')" \
  "R18: ending (ii): 10 his; the current chain free; the legacy two held by the 18 Nov chain, on him"

echo "== the undo table over every closing line written"
cat "$TMP"/*-events/cleared.jsonl > "$TMP/all.jsonl"
ok "$(python3 -c 'import json, sys
p, rr, leg = sys.argv[1:4]
pre = (f"python3 -B {rr} sign-ruling --task ", f"python3 -B {rr} stops-record --overturn ", f"python3 -B {leg} wait-on --rollout ",
       "/thread:schedule --tasks ", "none: ")
closing = [d for d in (json.loads(l) for l in open(p) if l.strip()) if d["act"] != "began"]
bad = [(d["act"], d["undo"][:40]) for d in closing if sum(d["undo"].startswith(x) for x in pre) != 1]
print(bad, sorted({d["act"] for d in closing}))' "$TMP/all.jsonl" "$RR" "$LEG")" \
  "[] ['checked', 'handed-back', 'his', 'left', 'overturned', 'signed', 'taken-back']" \
  "every closing line's undo starts with one of the five prefixes, the routes' three acts included"

echo
if [ "$fail" -eq 0 ]; then echo "stops-routes: ALL PASS"; else echo "stops-routes: FAILED"; fi
exit "$fail"
