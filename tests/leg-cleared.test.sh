#!/usr/bin/env bash
# p71-1 (ADR 0090): a stuck chain is listed again when what it waited on clears (skills/execute/scripts/leg.py;
# skills/_shared/scripts/unfinished-rollout.py `waiting`, `needs-you`, `hold`; skills/execute/legs.md).
#   C1  the 15 Dec pair: A (a done, landed row on F, a ready row a2) began first; B's one row on F depends on a2. A's
#       later-ward yield toward B no longer lands, since B's path back to A crosses a dependency: A is listed with
#       held_by null and B is off; once a2 is done B is listed for its next Leg.
#   C2  the Verify fixture: four stuck chains, each closed through leg.py and off the list first. G (a gate approve-gates
#       has since signed), B (C1's), W (C3's named wait) are listed with Leg 2's prompt once each clears; U (unsigned)
#       stays off, and its gate stays on needs-you.
#   C3  set-aside --waits-on: the row goes back to open, held by the task it names (blocked-by), read as a wait.
#   C4  the stuck close's words: `done reason="waiting on [[f]]"` only when every row only waits on tasks that can land.
#   C5  --waits-on's refusals write nothing.
#   C6  must not break: a set-aside that names nothing stays blocked, stuck, off the list and on needs-you.
#   C7  the transitive case: K yields to R, R to H, and H's row depends on K's: neither yield lands.
#   C8  an `awaiting fix` hold is `kind: fix` on the chain's own rollout, a self edge that moves no yield.
#   C9  a hold cycle that still forms by rule (O) is named on its rows, in leg.py status and on needs-you, whose detail
#       names each defer; the controls name none.
#   C10 the legacy reader: a chain stamped with a snapshot from before p71-1 keeps the old free test, and its cycle's
#       needs-you act is the remedy by hand, each defer from its own chain's engine root.
#   C11 an emptied chain reads `empty`, off the list, holding nothing.
#   C12 the cycle search, in process: surface edges alone are no hold cycle, and past its step budget it names none.
#   C13 (p71-3) whose stop holds a passed-over row: a chain on W's place reads the system's, since W's named-wait line; Y
#       of the hold cycle reads the system's, since unknown; the hold-cycle item is the system's, with its why.
#   C14 (p71-4) a hold cycle the Stops pass marks his: stops-record --act his on C9's cy, and needs-you reads it his.
#   C15 (p71-4) leg.py wait-on: --waits-on writes the row's wait as set-aside --waits-on does, its carry stamp gained or
#       kept; an open Leg, a row not blocked, a cycle, an archived or paused note, --broken with no broken hold and a
#       --withdraw of a wait the pass did not name each write nothing; --title files the follow-up; a log with no Leg
#       gets no line; a stamped chain passes the guard; --broken keeps a reverted row's tokens.
# Temp vault only (vault-only chains, `chain_copies: []`; each scenario on its own vault path, so one `waiting` and one
# `needs-you` read serve several); HOME, the lock dirs and the Run record are temp; --now and --session pinned. Fast
# tier. bash 3.2-compatible (macOS).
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

V="$TMP/vault"; T="$V/Work/Tasks"; F="$TMP/launch"
mkdir -p "$T" "$F"; git init -q "$V"
NOW=2026-12-15T00:00+00:00
B1="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F"
B2="- 2026-12-02T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F"
STUCK="- 2026-12-02T06:00+00:00 Leg 1 closed: chain stuck: 0 set aside"
# mkc <rollout> <row>...: a vault-only serial note, `start: unattended` (UN=0 leaves it off), one Queue row per
# <slug>~<status>~<vault path>[~<frontmatter line>]... (`\n` in a line is a newline; a done row is `leg: 1`). LOG: its
# Leg log lines (none by default); XFM: more rollout frontmatter.
mkc() {
  python3 - "$T" "$F" "$@" <<'PY'
import os, sys
T, F, slug, *rows = sys.argv[1:]
toks, lines = [], []
for i, r in enumerate(rows, 1):
    t, st, path, *extra = r.split("~")
    tok = f"vault:Work/{path}"
    toks += [tok] if tok not in toks else []
    lines.append(f"| {i} | [[{t}\\|{t}]] | `cc-demo` from `{F}` | `{tok}` |")
    fm = [f"status: {st}", f'rollout: "[[{slug}]]"'] + (["leg: 1"] if st == "done" else [])
    fm += [e.replace("\\n", "\n") for e in extra]
    open(f"{T}/{t}.md", "w").write("---\ntags: [task]\n" + "\n".join(fm) + '\nprojects:\n  - "[[Demo]]"\n---\n\n## Notes\n\nDo it.\n')
un = "" if os.environ.get("UN") == "0" else "start: unattended\n"
xfm = os.environ.get("XFM", "")
xfm = xfm.replace("\\n", "\n") + "\n" if xfm else ""
text = ("---\ntags:\n  - task\n  - rollout\nstatus: open\nprojects:\n  - \"[[Demo]]\"\ncaptured: 2026-12-01\n"
        f"protocol_version: 5\nshape: serial\n{un}chain_copies: []\n{xfm}surfaces:\n"
        + "".join(f'  - "{x}"\n' for x in toks) + "---\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n"
        + "\n".join(lines) + "\n\n## Post-rollout\n\nRollout-specific items go here:\n")
log = os.environ.get("LOG", "")
if log:
    text += f"\n## Leg log\n\n{log}\n"
open(f"{T}/{slug}.md", "w").write(text)
PY
}
# mkt <slug> <status> [frontmatter line]...: a loose task note, in no rollout
mkt() {
  local s=$1 st=$2 l; shift 2
  { printf -- '---\ntags: [task]\nstatus: %s\nprojects:\n  - "[[Demo]]"\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nDo %s.\n' "$s"; } > "$T/$s.md"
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
DEP() { printf 'depends-on:\\n  - "[[%s]]"' "$1"; }

# leg <rollout> <verb> [args]… → $out $rc, at LNOW (default NOW), session SESS (default s1)
leg() {
  local ro=$1; shift
  out=$(cd "$F" && python3 "$LEG" "$@" --rollout "$T/$ro.md" --tasks-dir "$T" --vault "$V" --now "${LNOW:-$NOW}" \
        --session "${SESS:-s1}" 2>"$TMP/err"); rc=$?
}
q() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$out" "$1" 2>/dev/null; }
ur() { out=$(cd "$F" && python3 "$UR" "$@" --tasks-dir "$T" 2>"$TMP/err"); rc=$?; }
waiting() { ur waiting --now "${LNOW:-$NOW}"; W=$out; }
w() { out=$W q "$1"; }
row() { out=$W q "next(((x['held_by'], x.get('cycle')) for x in d['waiting'] if x['slug'] == '$1'), 'off')"; }
held() { out=$W q "next(((x['held_by'], x.get('held_on'), x.get('held_since')) for x in d['waiting'] if x['slug'] == '$1'), 'off')"; }
needs() { ur needs-you --now "${LNOW:-$NOW}"; N=$out; }
n() { out=$N q "$1"; }

# ---- the fixture: every scenario on its own vault path ------------------------------------------------------------
CLOSED1="- 2026-12-01T06:00+00:00 Leg 1 closed: chain stuck: 1 set aside"
# C1: the pair. A began first; its Leg 1 did a1 (on F) and closed stuck; a2 is claimable again. B's one row on F
# depends on a2, and its one Leg closed stuck.
LOG="$B1"$'\n'"$CLOSED1" mkc pa a1~done~C1/F a2~open~C1/G
LOG="$B2"$'\n'"$STUCK" mkc pb b1~open~C1/F~"$(DEP a2)"
# C2: G and U, set aside on a gate through leg.py below. C3: W, its named wait below; fu is a loose follow-up, `old`
# a done task already in w1's blocked-by, needs-w1 a loose task that depends on w1, gone a dropped one.
mkc ga g1~open~C2/G; mkc ua u1~open~C2/U
mkt fu open; mkt old done; mkt needs-w1 open "$(printf 'depends-on:\n  - "[[w1]]"')"; mkt gone dropped
mkc wa w1~open~C3/W~'blocked-by:\n  - "[[old]]"'
mkc wz z1~open~C3/W   # C13: a never-begun chain on W's place
# C4: one row set aside with no wait (C6 too); one whose dependency is dropped; one whose dependency has no note
mkc xb x1~open~C4/X; mkc dd d1~open~C4/D~"$(DEP gone)"; mkc dm m1~open~C4/M~"$(DEP nosuch)"
# C6: an open Leg, and a standing restart
LOG="$B1" mkc ol o1~open~C6/O
LOG="$B1"$'\n'"$CLOSED1"$'\n'"- 2026-12-01T07:00+00:00 restart: Leg 2 pending (session r1)" mkc rs s1~open~C6/S
# C7: K, R, H in order: smoke(K) meets own(R), smoke(R) meets own(H), and H's one row depends on K's ready row; the
# same trio on C7b with no dependency is the control.
for x in "" b; do
  LOG="$B1"$'\n'"$CLOSED1" mkc k$x k${x}1~done~C7$x/KR k${x}2~open~C7$x/K
  LOG="$B2"$'\n'"$STUCK" mkc r$x r${x}1~done~C7$x/RH r${x}2~open~C7$x/KR
  dep=""; [ -z "$x" ] && dep="$(DEP k2)"
  LOG="- 2026-12-03T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F"$'\n'"$STUCK" \
    mkc h$x "h${x}1~open~C7$x/RH${dep:+~$dep}"
done
# C8: B's row depends on fd, a done row of A, whose fix ff (linked to B's own rollout) is open; C8b the same with no fix
for x in "" b; do
  LOG="$B1"$'\n'"$CLOSED1" mkc f${x}a f${x}d~done~C8$x/D f${x}a2~open~C8$x/E
  LOG="$B2"$'\n'"$STUCK" mkc f${x}b f${x}b1~open~C8$x/D~"$(DEP f${x}d)"
done
mkt ff open 'rollout: "[[fb]]"' 'verifies: "[[fd]]"'
# C9: X began first and only waits on Y's row; Y never began and holds the same place, so Y waits on X by (O): a hold
# cycle. cx2/cy2 the same with X never begun, and a second row of Y that depends on the first. Controls: c1 no
# dependency; c2 two ready chains whose rows depend crosswise (the reviewer's (i)); c3 an open Leg whose queued row
# depends on the chain it holds (the reviewer's (ii)); c4 X also has a blocked row; c5 X also waits on a loose task; c6
# no listed member.
LOG="$B1"$'\n'"$STUCK" mkc cx xx1~open~C9/S~"$(DEP yy1)"; mkc cy yy1~open~C9/S
mkc cx2 xx2~open~C9n/S~"$(DEP yy2)"; mkc cy2 yy2~open~C9n/S yy3~open~C9n/T~"$(DEP yy2)"
LOG="$B1"$'\n'"$STUCK" mkc c1x c1x1~open~C9c1/S; mkc c1y c1y1~open~C9c1/S
mkc c2a c2a1~open~C9c2/A1 c2a2~open~C9c2/A2~"$(DEP c2b1)"; mkc c2b c2b1~open~C9c2/B1 c2b2~open~C9c2/B2~"$(DEP c2a1)"
LOG="$B1" mkc c3p c3p1~in_progress~C9c3/P1~'owner: leg-1\nleg: 1' c3p2~open~C9c3/Q~"$(DEP c3q1)"; mkc c3q c3q1~open~C9c3/Q
LOG="$B1"$'\n'"$CLOSED1" mkc c4x c4x1~open~C9c4/S~"$(DEP c4y1)" c4x2~blocked~C9c4/T; mkc c4y c4y1~open~C9c4/S
mkt loose5 open
LOG="$B1"$'\n'"$STUCK" mkc c5x c5x1~open~C9c5/S~"$(DEP c5y1)" c5x2~open~C9c5/T~"$(DEP loose5)"; mkc c5y c5y1~open~C9c5/S
LOG="$B1"$'\n'"$CLOSED1" mkc c6a c6a1~open~C9c6/A1~"$(DEP c6b2)" c6a2~blocked~C9c6/A2
LOG="$B2"$'\n'"$STUCK" mkc c6b c6b1~open~C9c6/B1~"$(DEP c6a2)" c6b2~open~C9c6/B2~"$(DEP c6b1)"
# C10: C1's pair on a snapshot from before p71-1 (its copy names --surface-wait, not the new free test's probe)
SNAP="$TMP/snap"; mkdir -p "$SNAP/skills/_shared/scripts"
printf '# an engine from before p71-1\n# --surface-wait\n' > "$SNAP/skills/_shared/scripts/unfinished-rollout.py"
XFM="engine_snapshot: \"$SNAP\"" LOG="$B1"$'\n'"$CLOSED1" mkc la la1~done~C10/F la2~open~C10/G
LOG="$B2"$'\n'"$STUCK" mkc lb lb1~open~C10/F~"$(DEP la2)"
# C11: every row deferred out (its note links no rollout), the last linked note dropped; controls: a done row, no rows
LOG="$B1"$'\n'"$STUCK" mkc ea e1~open~C11/A; fm e1 rollout
mkc eb e2~dropped~C11/B; mkc ec e3~done~C11/C
python3 - "$T/ed.md" "$T/ec.md" <<'PY'
import re, sys
s = open(sys.argv[2]).read().replace("[[ec]]", "[[ed]]").replace("vault:Work/C11/C", "vault:Work/C11/D")
open(sys.argv[1], "w").write(re.sub(r"\| 1 \| \[\[e3.*\n", "", s))
PY
git -C "$V" add -A && git -C "$V" commit -qm vault

echo "== C5 refusals write nothing"
leg wa begin --cwd "$F"; ok "$rc|$(q 'd["next"]["task"]')" "0|w1" "C3: Leg 1 begins on w1"
leg wa claim --task w1; ok "$rc" 0 "C3: claim w1"
sum0=$(cat "$T/w1.md" "$T/wa.md" | cksum)
for f in old w1 nosuch needs-w1 gone; do
  leg wa set-aside --task w1 --reason r --waits-on "$f"
  ok "$rc|$(grep -c 'nothing written' "$TMP/err")" "1|1" "C5: --waits-on $f is refused, nothing written"
done
has "$(leg wa set-aside --task w1 --reason r --waits-on old; cat "$TMP/err")" "already landed" "C5: … a done task: nothing to wait on"
leg wa set-aside --task w1 --reason r --waits-on fu --kind gate --gate "Spend: 1 USD"; ok "$rc" 2 "C5: --waits-on with --kind gate is a usage error"
leg wa set-aside --task w1 --reason r --waits-on fu --status review-blocked; ok "$rc" 2 "C5: … and with --status"
ok "$(cat "$T/w1.md" "$T/wa.md" | cksum)" "$sum0" "C5: … none of them wrote a byte"

echo "== C3 set-aside --waits-on"
leg wa set-aside --task w1 --reason "needs the fix first" --waits-on fu
ok "$rc|$(q '[d["status"], d["waitsOn"]]')" "0|['open', ['fu']]" "C3: the set-aside reads open, waiting on fu"
ok "$(sed -n '/^owner:/p;/^status:/p' "$T/w1.md")|$(sed -n '/^blocked-by:/,/^[a-z]/p' "$T/w1.md" | grep -c '^  - ')" "status: open|2" \
  "C3: the note has no owner, reads open, and fu joins blocked-by beside the earlier entry"
has "$(cat "$T/w1.md")" $'Set aside by Leg 1 of [[wa]]: needs the fix first\n\nWaits on [[fu]]' "C3: … its Blocker diagnosis names the wait"
ok "$(grep -c 'Leg 1 set aside \[\[w1\]\] (open): needs the fix first; waits on \[\[fu\]\]$' "$T/wa.md")" 1 "C3: the Leg log line ends with the wait"

echo "== C4 the stuck close's words"
leg wa close --outcome stuck --cwd "$F"
has "$(q 'd["status_line"]')|$(q 'd["needs_you"]')|$(q 'd["waiting_on"]')" 'state=done reason="waiting on [[fu]]"|[]|['"'fu'"']' \
  "C4: a chain that only waits closes done, waiting on fu, and needs nothing of you"
leg xb begin --cwd "$F"; leg xb claim --task x1; leg xb set-aside --task x1 --reason "a sign-in"
leg xb close --outcome stuck --cwd "$F"
has "$(q 'd["status_line"]')" 'state=halted reason="awaiting you: 1 set aside"' "C4: control: a set-aside row keeps the halted close"
for c in dd dm; do
  leg $c begin --cwd "$F"; leg $c close --outcome stuck --cwd "$F"
  has "$(q 'd["status_line"]')" 'state=halted reason="awaiting you: 0 set aside"' "C4: $c: a dependency that never lands keeps the halted close"
done
ok "$(grep -h 'closed: chain stuck' "$T/wa.md" "$T/xb.md" "$T/dd.md" "$T/dm.md" | sed 's/.*closed: //' | tr '\n' ',')" \
  "chain stuck: 0 set aside,chain stuck: 1 set aside,chain stuck: 0 set aside,chain stuck: 0 set aside," "C4: … each Leg log line keeps chain stuck"
leg dd status
ok "$(q '[d["hold"]["waits"], d["hold"]["onlyWaits"]]')" \
  "[[{'row': 'd1', 'on': 'gone', 'rollout': None, 'why': 'dropped', 'kind': 'broken'}], False]" "C4: a dropped dependency is a broken wait"
leg dm status
ok "$(q '[(x["on"], x["kind"], x["rollout"]) for x in d["hold"]["waits"]]')|$(q 'd["hold"]["onlyWaits"]')" "[('nosuch', 'broken', None)]|False" \
  "C4: … and so is one with no note"
has "$(q 'd["hold"]["waits"][0]["why"]')" "not found" "C4: … read as not found"

echo "== C2 the Verify fixture: stuck, off the list"
for c in ga ua; do
  leg $c begin --cwd "$F"
  leg $c set-aside --task ${c:0:1}1 --kind gate --gate "Spend: 5 USD on the API" --reason "a spend"
  ok "$rc|$(q 'd["status"]')" "0|gate-pending" "C2: $c's row waits on its gate"
  leg $c close --outcome stuck --cwd "$F"
done
for c in ga ua pb wa; do
  leg $c status; ok "$(q '[d["chain"], d["listed"], d["unlisted"]]')" "['stuck', False, 'its chain reads stuck']" "C2: $c reads stuck, off the list"
done
leg wa status
ok "$(q 'd["legs"][0]["setAside"]')" "[{'task': 'w1', 'at': '2026-12-15T00:00+00:00', 'status': 'open', 'waitsOn': ['fu']}]" \
  "C3: status names the wait on the Leg's set-aside"
ok "$(q '[d["hold"]["waits"], d["hold"]["onlyWaits"], d["next"]["setAside"]]')" \
  "[[{'row': 'w1', 'on': 'fu', 'rollout': None, 'why': 'open', 'kind': 'task'}], True, []]" "C3: … and its hold only waits on fu, nothing set aside"
leg xb status
ok "$(q '[d["chain"], d["listed"], d["rows"][0]["status"], d["hold"]["onlyWaits"]]')" "['stuck', False, 'blocked', False]" \
  "C6: a set-aside that names nothing stays blocked and stuck"
leg ol status; ok "$(q '[d["chain"], d["listed"]]')" "['live', False]" "C6: an open Leg reads live, off the list"
leg rs status; ok "$(q '[d["chain"], d["listed"]]')" "['restarting', False]" "C6: a standing restart reads restarting, off the list"

echo "== waiting and needs-you, before anything clears"
waiting; ok "$rc" 0 "waiting reads"
ok "$(row pa)|$(row pb)" "(None, None)|off" "C1: A is listed, held by nothing (its yield to B would wait on B's wait on A), and B is off"
ok "$(row ga)|$(row ua)|$(row wa)" "off|off|off" "C2: G, U and W are off the list while they wait"
ok "$(row xb)|$(row ol)|$(row rs)" "off|off|off" "C6: a set-aside, an open Leg and a standing restart are off the list"
ok "$(row k)|$(row r)|$(row h)" "(None, None)|(None, None)|off" "C7: K and R are listed, held by nothing, and H is off"
ok "$(row kb)|$(row rb)" "('rb', None)|('hb', None)" "C7: control: with no dependency K yields to R, and R to H"
ok "$(row fa)|$(row fba)|$(row fb)" "('fb', None)|('fbb', None)|off" \
  "C8: A yields to B whether or not B's row awaits its own fix: the self edge moves no yield"
ok "$(row cy)|$(row cy2)|$(row cx)|$(row cx2)" "('cx', ['cx', 'cy'])|('cx2', ['cx2', 'cy2'])|off|off" \
  "C9: Y, passed over as held by X, carries the hold cycle (9a), and so does Y beside a never-begun X (9b)"
ok "$(row c1y)|$(row c2a)|$(row c2b)|$(row c3q)|$(row c4y)|$(row c5y)|$(row c6a)|$(row c6b)" \
  "('c1x', None)|(None, None)|(None, None)|('c3p', None)|('c4x', None)|('c5x', None)|off|off" "C9: controls c1-c6 name no cycle"
ok "$(row la)" "('lb', ['la', 'lb'])" "C10: a chain on a snapshot from before p71-1 keeps the old free test, so the cycle forms and is named"
ok "$(w 'sorted(x["slug"] for x in d["waiting"] if "cycle" in x)')" "['cy', 'cy2', 'la']" "C9: … and no other row carries one"
ok "$(row ea)|$(row eb)|$(row ec)|$(row ed)" "off|off|(None, None)|off" "C11: an emptied chain is off the list; a completable one is on it"
ok "$(held wz)" "('wa', 'system', '2026-12-15T00:00:00Z')" \
  "C13: a chain on W's place is held by W's named wait, the system's, since its (open) line"
ok "$(held cy)" "('cx', 'system', None)" "C13: Y, held by X's row that only waits, reads the system's, since unknown"
needs; ok "$rc" 0 "needs-you reads"
ok "$(n 'sorted((x["source"], x["rollout"], x["task"]) for x in d["items"])')" \
  "[('gate', 'ga', 'g1'), ('gate', 'ua', 'u1'), ('hold-cycle', 'cy', 'xx1'), ('hold-cycle', 'cy2', 'xx2'), ('hold-cycle', 'la', 'lb1'), ('set-aside', 'c4x', 'c4x2'), ('set-aside', 'c6a', 'c6a2'), ('set-aside', 'xb', 'x1')]" \
  "needs-you: the gates and set-asides that are his and one item per hold cycle; nothing for a wait, a broken dependency or c1-c6's chains"
ok "$(n '[(x["kind"], x["act"]) for x in d["items"] if x["rollout"] == "cy"]')" \
  "[('hands-on', 'break the hold cycle: /thread:repair [[cy]] (defer [[xx1]] and what it depends on, then schedule them as one chain)')]" \
  "C9: the hold-cycle item is on the listed member, its act the remedy"
has "$(n '[x["text"] for x in d["items"] if x["rollout"] == "cy"][0]')" "[[cx]] only waits on [[cy]]: [[xx1]] depends on [[yy1]]" "C9: … its text naming each edge"
ok "$(n '[(x["owner"], x["since"], x["why"]) for x in d["items"] if x["rollout"] == "cy"]')" \
  "[('system', None, 'Xx1 is in a ring of 2 chains that wait on each other, so none can start.')]" \
  "C13: the hold-cycle item is the system's, since unknown, with its why"
# det <rollout>: its hold-cycle item's detail past the two edge lines: each defer as (its words, the engine root its
# script sits under, the verb and its arguments), then the schedule line
det() {
  n '(lambda ls: [(l.split(": python3 -B ")[0], l.split(": python3 -B ")[1].split("/skills/execute/scripts/")[0], l.split(".py ", 1)[1]) for l in ls[2:-1]] + ls[-1:])([x["detail"] for x in d["items"] if x["rollout"] == "'"$1"'"][0].split("\n"))'
}
ok "$(det cy2)" "[('→ defer [[xx2]] from [[cx2]]', '$root', 'defer --tasks xx2 --rollout $T/cx2.md --tasks-dir $T'), ('→ defer [[yy2]] from [[cy2]]', '$root', 'defer --tasks yy2,yy3 --rollout $T/cy2.md --tasks-dir $T'), '→ then: /thread:schedule --tasks xx2,yy2,yy3']" \
  "C9: … and its detail naming each row's defer with its dependants, then the one schedule"
ok "$(n '[x["act"] for x in d["items"] if x["rollout"] == "la"]')" \
  "['break the hold cycle by hand ([[la]] runs an engine from before p71-1, whose /thread:repair has no hold-cycle branch): run each defer in its detail, from the engine root it names, then its /thread:schedule line, which schedules them as one chain']" \
  "C10: a cycle through a chain on an older engine never points at /thread:repair, which that engine cannot break it with"
ok "$(det la)" "[('→ defer [[lb1]] from [[lb]]', '$root', 'defer --tasks lb1 --rollout $T/lb.md --tasks-dir $T'), ('→ defer [[la2]] from [[la]]', '$SNAP', 'defer --tasks la2 --rollout $T/la.md --tasks-dir $T'), '→ then: /thread:schedule --tasks lb1,la2']" \
  "C10: … its detail runs each defer from its own chain's engine root: the snapshot's for the stamped chain"

echo "== leg.py status"
leg cy status
ok "$(q '[d["restart"]["blockedBy"], d["restart"]["cycle"]]')" "['surface held by [[cx]] (vault:Work/C9/S)', ['cx', 'cy']]" \
  "C9: the listed member's restart names the hold cycle"
leg cx status
ok "$(q '[d["chain"], d["restart"], d["hold"]["onlyWaits"], d["hold"]["waits"]]')" \
  "['stuck', None, True, [{'row': 'xx1', 'on': 'yy1', 'rollout': 'cy', 'why': 'open', 'kind': 'task'}]]" \
  "C9: the stuck member has no restart, only waits, and its wait names the chain building yy1"
leg cx2 status; ok "$(q '[d["chain"], d["restart"], d["hold"]["onlyWaits"]]')" "['not-started', None, True]" "C9: a never-begun X whose plan is stuck only waits too"
for c in c1y c4y c5y c2a; do
  leg $c status; ok "$(q '"cycle" in (d["restart"] or {})')" False "C9: control $c: no restart.cycle"
done
leg c3p status; ok "$(q '[d["chain"], d["hold"]["onlyWaits"]]')" "['live', False]" "C9: c3: an open Leg never only waits"
leg c6b status; ok "$(q '[(x["row"], x["rollout"]) for x in d["hold"]["waits"]]')|$(q 'd["hold"]["onlyWaits"]')" "[('c6b1', 'c6a'), ('c6b2', 'c6b')]|True" \
  "C9: c6: B's waits name A's row and its own"
leg c6a status; ok "$(q '[(x["row"], x["rollout"]) for x in d["hold"]["waits"]]')|$(q 'd["hold"]["onlyWaits"]')" "[('c6a1', 'c6b')]|False" \
  "C9: c6: A's names B's, and A has a row set aside"
leg fb status
ok "$(q '[d["next"]["held"], d["hold"]["waits"], d["hold"]["onlyWaits"]]')" \
  "[[{'slug': 'fb1', 'why': 'depends on [[fd]] (awaiting fix [[ff]])'}], [{'row': 'fb1', 'on': 'ff', 'rollout': 'fb', 'why': 'awaiting fix [[ff]]', 'kind': 'fix'}], False]" \
  "C8: an awaiting-fix hold reads as today, and as a fix wait on the chain's own rollout"
for c in ea eb; do
  leg $c status; ok "$(q '[d["chain"], d["listed"], d["unlisted"], d["hold"]["scope"], d["hold"]["held"], d["hold"]["waits"]]')" \
    "['empty', False, 'its chain reads empty', 'stuck', [], []]" "C11: $c reads empty and holds nothing"
done
ur hold --rollout ea; ok "$(q '[d["scope"], d["held"]]')" "['stuck', []]" "C11: … and the hold verb says so"
leg ec status; ok "$(q 'd["chain"]')" completable "C11: control: a chain whose one linked row is done is completable"
leg ed status; ok "$(q 'd["chain"] != "empty"')" True "C11: control: a Queue with no rows is not empty"

echo "== what each waited on clears"
python3 - "$T/g1.md" <<'PY'
import re, sys
p = sys.argv[1]
s = open(p).read()
s = re.sub(r"\n## Gated inputs \(awaiting sign-off\)\n.*?(?=\n## |\Z)", "\n", s, flags=re.S)
s = s.replace("status: gate-pending\n", "status: in_progress\ngates_signed: 2026-12-14T23:00+00:00\n", 1)
s = re.sub(r"(?m)^owner:.*\n", "", s)
open(p, "w").write(s.rstrip("\n") + "\n\n## Approved gates\n\n- Spend: 5 USD on the API (approved 2026-12-15)\n")
PY
fm a2 status done; fm fu status done
printf 'def leads_back(\n' >> "$SNAP/skills/_shared/scripts/unfinished-rollout.py"
leg wa status; ok "$(q '[d["chain"], d["listed"]]')" "['ready', True]" "C3: once fu is done the chain reads ready"
waiting
ok "$(w 'sorted((x["slug"], x["held_by"], x["title"]) for x in d["waiting"] if x["slug"] in ("ga", "pb", "wa", "ua"))')" \
  "[('ga', None, 'Leg 2: ga'), ('pb', None, 'Leg 2: pb'), ('wa', None, 'Leg 2: wa')]" "C2: G, B and W are listed, U is not"
ok "$(w 'sorted(x["slug"] for x in d["waiting"] if x["slug"] in ("ga", "pb", "wa") and "Leg 2 of the serial chain" in x["prompt"])')" \
  "['ga', 'pb', 'wa']" "C2: … each with its next Leg's prompt"
ok "$(row la)" "(None, None)" "C10: a snapshot that carries the new free test reads it: no yield, no cycle"
needs
ok "$(n 'sorted((x["source"], x["rollout"]) for x in d["items"] if x["rollout"] in ("ga", "ua", "pb", "wa", "la"))')" "[('gate', 'ua')]" \
  "C2: needs-you still carries U's gate, and nothing for G, B or W"
leg ga begin --cwd "$F"; ok "$rc|$(q '[d["next"]["action"], d["next"]["task"]]')" "0|['claim', 'g1']" "C2: G's next Leg claims its signed row"
leg wa begin --cwd "$F"; ok "$rc|$(q '[d["next"]["action"], d["next"]["task"]]')" "0|['claim', 'w1']" "C3: W's next Leg claims the row that waited"

echo "== C12 the cycle search, in process"
# hold_cycles is pure, and cycle_read reads only its arguments when handed `listed`. No chain's notes can form a cycle
# of surface edges alone (serial_waits), and none here is large enough to pass the budget, so both are read in process.
ok "$(python3 -B - "$UR" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("ur_c12", sys.argv[1]); ur = importlib.util.module_from_spec(spec); spec.loader.exec_module(ur)
dep = {"row": "c1", "on": "d1", "rollout": "d"}
chains = [{"slug": x, "waits": [dep] if x == "c" else [], "onlyWaits": x == "c"} for x in "abcdefgh"]
read = lambda listed: (lambda w: ([c["chains"] for c in ur.cycle_read(None, [], None, chains, w, listed=listed)], w))([])
print(read([("a", {"b": ""}), ("b", {"a": ""})]))                      # a and b hold each other; c waits on d: no cycle
print(read([("d", {"c": ""})]))                                        # control: d is held by c, which waits on d
ur.CYCLE_STEPS = 20
print(read([(x, {y: "" for y in "abcdefgh" if y > x}) for x in "abcdefg"] + [("h", {"c": ""})]))
PY
)" "([], [])
([['c', 'd']], [])
([], ['WARN: the hold cycle read passed its step budget (20 steps): no hold cycle named'])" \
  "C12: surface edges alone name no hold cycle; a search past its step budget names none, with one WARN"

echo "== C14 a hold cycle marked his (p71-4)"
RR="$root/skills/execute/scripts/reconcile-rollout.py"
ur stops --now "$NOW"; S=$out
KC=$(out=$S q 'next(x["key"] for x in d["stops"] if x["source"] == "hold-cycle" and x["rollout"] == "cy")')
HC=$(out=$S q 'next(x["home"] for x in d["stops"] if x["source"] == "hold-cycle" and x["rollout"] == "cy")')
ok "$HC|$(out=$S q 'next(x["held"] for x in d["stops"] if x["key"] == "'"$KC"'")')" "xx1|None" "C14: the cy hold cycle is a system stop, home its task, not held"
python3 "$RR" stops-record --act his --key "$KC" --home "$HC" --why 'the cycle needs his call' --pick 'Defer one side' \
  --what 'two chains wait on each other' --goal 'both chains finish' --options 'defer xx1; defer yy1' --tasks-dir "$T" --now "$NOW" \
  >/dev/null 2>"$TMP/err"; ok "$?" 0 "C14: stops-record --act his marks it"
needs; ok "$(n '[(x["owner"], x["proposal"][:14]) for x in d["items"] if x["source"] == "hold-cycle" and x["rollout"] == "cy"]')" \
  "[('his', 'Defer one side')]" "C14: … needs-you reads it his, with its proposal"

echo "== C15 wait-on (p71-4): the Stops pass's writer of a chain row's wait"
VC="$B1"$'\n'"- 2026-12-01T01:00+00:00 Leg 1 claimed [[v1]]"$'\n'"- 2026-12-01T02:00+00:00 Leg 1 set aside [[v1]] (blocked): needs the fix"
LOG="$VC"$'\n'"$CLOSED1" mkc va v1~blocked~C15/V1; mkc v3c v3~open~C15/V3
LOG="$B1"$'\n'"- 2026-12-01T02:00+00:00 Leg 1 set aside [[vk1]] (blocked): r"$'\n'"$CLOSED1" \
  mkc vk "vk1~blocked~C15/K~leg_standing: [\"vault:Work/C15/K2\"]"
mkt vfix open; mkt needs-vc1 open "$(printf 'depends-on:\n  - "[[vc1]]"')"
LOG="$B1"$'\n'"$CLOSED1" mkc vc vc1~blocked~C15/C
LOG="$B1" mkc vo vo1~blocked~C15/O
XFM='paused: 2026-12-14T23:00+00:00' LOG="$B1"$'\n'"$CLOSED1" mkc vp vp1~blocked~C15/P
LOG="$B1"$'\n'"$CLOSED1" mkc vx vx1~blocked~C15/X; mkdir -p "$T/Archive/Rollouts"; mv "$T/vx.md" "$T/Archive/Rollouts/vx.md"
LOG="$B1"$'\n'"$CLOSED1" mkc vt vt1~blocked~C15/T
mkc vn vn1~blocked~C15/N
XFM="engine_snapshot: \"$SNAP\"" LOG="$B1"$'\n'"$CLOSED1" mkc vg vg1~blocked~C15/G
LOG="$B1"$'\n'"$CLOSED1" mkc vw 'vw1~open~C15/W~blocked-by:\n  - "[[vfix]]"'
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-12-01T02:00+00:00)\n\nSet aside by Leg 1 of [[vw]]: needs the fix\n\nWaits on [[vfix]]\n' >> "$T/vw1.md"
RV="$B1"$'\n'"- 2026-12-01T01:00+00:00 Leg 1 claimed [[vr1]]"$'\n'"- 2026-12-01T01:30+00:00 Leg 1 reverted abc1234 in $TMP/x"
LOG="$RV"$'\n'"- 2026-12-01T02:00+00:00 Leg 1 set aside [[vr1]] (blocked): r"$'\n'"$CLOSED1" mkc vr vr1~open~C15/R~"$(DEP gone)"
leg va wait-on --task v1 --waits-on vfix --why 'it needs the fix first'
ok "$rc|$(q '[d["act"], d["status"], d["waitsOn"]]')" "0|['waits', 'open', ['vfix']]" "C15: wait-on --waits-on names vfix"
ok "$(sed -n '/^status:/p' "$T/v1.md")|$(grep -c '^  - "\[\[vfix\]\]"$' "$T/v1.md")|$(grep -c '^leg_standing: \["cell"\]$' "$T/v1.md")" "status: open|1|1" \
  "C15: … the row reads open, vfix in blocked-by, and the carry stamp gained (the cell, for want of a record)"
has "$(cat "$T/v1.md")" $'Named by the Stops pass: it needs the fix first\n\nWaits on [[vfix]]' "C15: … its Blocker diagnosis names the wait"
ok "$(grep -c 'Leg 1 set aside \[\[v1\]\] (open): it needs the fix first; waits on \[\[vfix\]\]$' "$T/va.md")" 1 "C15: … one Leg-log line in set-aside's grammar"
leg va status
ok "$(q '[d["chain"], d["hold"]["waits"], d["hold"]["onlyWaits"]]')" "['stuck', [{'row': 'v1', 'on': 'vfix', 'rollout': None, 'why': 'open', 'kind': 'task'}], True]" \
  "C15: leg.py status reads the wait as after set-aside --waits-on"
leg vk wait-on --task vk1 --waits-on vfix --why 'it needs the fix'
ok "$rc|$(grep -c '^leg_standing: \["vault:Work/C15/K2"\]$' "$T/vk1.md")" "0|1" "C15: a row with a carry stamp keeps it"
sum0=$(cat "$T"/v*.md "$T/Archive/Rollouts/vx.md" | cksum); n0=$(wc -l < "$THREAD_EVENTS_DIR/cleared.jsonl")
refuse_on() {  # refuse_on <name> <want in err> <rollout> <wait-on args>...
  local name=$1 want=$2 ro=$3; shift 3
  leg "$ro" wait-on "$@"; ok "$rc" 1 "C15: wait-on refuses $name"; has "$(cat "$TMP/err")" "$want" "C15: … naming why"
}
refuse_on 'an open Leg' 'Leg 1 is open' vo --task vo1 --waits-on vfix --why x
refuse_on 'a row not blocked' 'wait-on names what a blocked row waits on' v3c --task v3 --waits-on vfix --why x
refuse_on 'a cycle' 'nothing written' vc --task vc1 --waits-on needs-vc1 --why x
refuse_on 'an archived note' 'complete and archived' vx --task vx1 --waits-on vfix --why x
refuse_on 'a paused note' 'paused' vp --task vp1 --waits-on vfix --why x
refuse_on '--broken on a row with no broken hold' 'holds no dependency that never lands' v3c --task v3 --broken --why x
refuse_on '--withdraw of a wait the pass did not name' 'holds no wait the Stops pass named' vw --task vw1 --withdraw --why x
refuse_on '--title with a --surface that is no token' '--surface not a token !!' vt --task vt1 --title 'Build the exporter' --surface 'not a token !!' --why x
ok "$(cat "$T"/v*.md "$T/Archive/Rollouts/vx.md" | cksum)|$(wc -l < "$THREAD_EVENTS_DIR/cleared.jsonl")" "$sum0|$n0" "C15: … none of them wrote a byte"
leg vt wait-on --task vt1 --title 'Build the exporter' --why 'it waits on an exporter nobody has filed'
FILED=$(q 'd["filed"]')
ok "$rc|$FILED|$(test -f "$T/$FILED.md" && echo filed)|$(grep -c "^  - \"\[\[$FILED\]\]\"$" "$T/vt1.md")" "0|vt-followup-build-the-exporter|filed|1" \
  "C15: --title files the follow-up and names it in blocked-by"
leg vn wait-on --task vn1 --waits-on vfix --why 'it needs the fix'
ok "$rc|$(grep -c 'Leg log' "$T/vn.md")" "0|0" "C15: a log with no Leg gets no line"
leg vg begin --cwd "$F"; ok "$rc" 2 "C15: control: a stamped chain's begin is refused by the guard"
leg vg wait-on --task vg1 --waits-on vfix --why 'it needs the fix'; ok "$rc" 0 "C15: … wait-on, guard-exempt, passes it"
ur hold --rollout vr; H0=$(q 'd["held"]')
leg vr wait-on --task vr1 --broken --why 'gone never lands'
ok "$rc|$(sed -n '/^status:/p' "$T/vr1.md")|$(grep -c '^leg_standing: \["vault:Work/C15/R"\]$' "$T/vr1.md")" "0|status: blocked|1" \
  "C15: --broken sets a reverted row aside, its stamp the reading an older engine's revert left"
ur hold --rollout vr; ok "$(q 'd["held"]')" "$H0" "C15: … it holds the same tokens before and after"

echo
if [ "$fail" -eq 0 ]; then echo "leg-cleared: ALL PASS"; else echo "leg-cleared: FAILED"; fi
exit "$fail"
