#!/usr/bin/env bash
# p36-7 (ADR 0067 d8): the Capacity at a Leg's claim (skills/execute/scripts/leg.py; execute away.md § Capacity, legs.md).
# While a fresh capacity.json is in force, a Leg's fresh claim counts on the Mac, behind its Leg lease
# (~/.config/thread/leases/<rollout>.json, `by: leg`), and is gated by the room: `next` acts `wait` of kind `capacity`
# (or `quota`, the Login inside its line), `claim` stands exit 3 and records the chain waiting, `wait` polls for room.
#   L1  capacity 1, the Mac full: next waits, claim stands (exit 3) with nothing written and records the chain waiting
#   L2  capacity 2: the claim succeeds, writes the Leg lease, and a parallel rollout's next counts it
#   L3  a dead Leg's lease drops out: 90:00 still counts, 91 minutes lapses
#   L4  renewal: next renews, next --dry-run and status never do, --waiting holds 180 minutes, an unknown caller never
#   L5  close drops the lease
#   L6  no capacity.json: the claim is today's (no gate, no trickle lock), and the lease is still written
#   L7  the lock scope: no git call runs under the trickle lock; a held lock is exit 5; a plan refusal never waits on it
#   L8  a lead's next and a Leg's claim race for the last place: both finish, the Mac stays within C
#   L9  wait --task kinds capacity and quota
#   L10 quota on a Leg; status ignores it
#   L11 an inherited finish is never gated; L12 the gate never overrides a rank wait
#   L13 the Run record's suite `running` (mac_running, p36-9) counts a live Leg claim while Capacity is in force;
#       no capacity.json, a stale one, a lapsed Leg lease or none reads today's parallel-only count
#   L14 a Capacity wait holds through a changing count until --for, or until room, and reports the minutes it waited
#   L15 a Leg counts from its session's start (ADR 0076 d3, p44-2): a begun Leg with no claim counts 1 behind a fresh
#       Leg lease, a lapsed or missing lease 0, and its first claim still counts 1
#   L16 a Leg's session holds its own place against a lead waiting ahead of it, and waiting Legs with no claim take
#       turns by their waiting records' `since` (then stem), so more Legs than places never stand still; a Leg that is
#       not waiting, or has a claim, always counts
#   L17 (p53-4) the budget admits a Leg's claim by its Weight: a need-0 claim is never held by it, an idle parallel
#       waiter is granted at its floor (p61-1), one holding a place and unreachable is passed over, a reachable one
#       keeps room, a chain alone always fits, the lease carries the claim's Weight while it is in progress and an idle
#       session weighs the built-in; L13g-j the suite's runningWeight
# Temp vaults only; HOME, the lock dirs and the Run record are temp; --now and --session pinned. bash 3.2-compatible.
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CLAUDE_CONFIG_DIR CLAUDE_ACCOUNT_PINNED CODEX_THREAD_ID XDG_STATE_HOME \
  THREAD_LEG_LOCK_TIMEOUT THREAD_NOTE_LOCK_TIMEOUT
root=$(pwd -P)
LEG="$root/skills/execute/scripts/leg.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"
REAL_GIT=$(command -v git)

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
holders=()
cleanup() { local p; for p in ${holders[@]+"${holders[@]}"}; do kill "$p" 2>/dev/null; done; rm -rf "$TMP"; }
trap cleanup EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master
export THREAD_EVENTS_DIR="$TMP/events" THREAD_MACHINE_TIMES='{}' THREAD_HEAT_LEVEL=0
export THREAD_CHAIN_COPY_DIR="$TMP/chains" THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh" TMPDIR="$TMP/t"
mkdir -p "$TMPDIR"
NOW=2026-10-20T10:00:00+00:00

S=""; V=""; T=""; F=""; RO=""
# scen <name>: a fresh vault $V (tasks at $T), a launch folder $F (a plain folder, so its chain is vault-only: no Chain
# copy), its own HOME, lock dirs and the stem $RO.
scen() {
  S="$TMP/$1"; V="$S/vault"; T="$V/Work/Tasks"; F="$S/launch"; RO="demo-rollout-2026-10-20"
  mkdir -p "$T" "$F" "$S/home/.config/thread"; git init -q "$V"
  export HOME="$S/home" THREAD_LEG_LOCK_DIR="$S/locks" THREAD_NOTE_LOCK_DIR="$S/note-locks"
  echo "== $1"
}
# mkro <slug>...: the serial note (a vault-only chain's `chain_copies: []`, ADR 0075 d4), one `ext:x` row per slug in $F.
mkro() {
  local i=1 s
  { printf -- '---\ntags:\n  - task\n  - rollout\nstatus: open\npriority: high\nprojects:\n  - "[[Demo]]"\n'
    printf -- 'captured: 2026-10-20\nprotocol_version: 5\nshape: serial\nchain_copies: []\nsurfaces:\n  - "ext:x"\n---\n\n'
    printf -- '## Notes\n\nSerial-rollout plan.\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n'
    for s in "$@"; do printf '| %s | [[%s\\|%s]] | `cc-demo` from `%s` | `ext:x` |\n' "$i" "$s" "$s" "$F"; i=$((i+1)); done
    printf -- '\n## Post-rollout\n\nRollout-specific items go here:\n\n'
  } > "$T/$RO.md"
  for s in "$@"; do
    printf -- '---\ntags: [task]\nstatus: open\nprojects:\n  - "[[Demo]]"\nrollout: "[[%s]]"\n---\n\n## Notes\n\nDo %s.\n' "$RO" "$s" > "$T/$s.md"
  done
}
# mkpar <running> <queued>: a parallel rollout `par` with that many tasks in progress (p1…) and queued (q1…).
mkpar() {
  local i
  printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 8\n---\n\n## Queue\n\n' > "$T/par.md"
  i=1; while [ "$i" -le "$1" ]; do
    printf -- '---\ntags: [task]\nstatus: in_progress\nowner: lead-par\nrollout: "[[par]]"\n---\n' > "$T/p$i.md"
    printf -- '- [[p%s]]\n' "$i" >> "$T/par.md"; i=$((i+1)); done
  i=1; while [ "$i" -le "$2" ]; do
    printf -- '---\ntags: [task]\nstatus: open\nrollout: "[[par]]"\n---\n' > "$T/q$i.md"
    printf -- '- [[q%s]]\n' "$i" >> "$T/par.md"; i=$((i+1)); done
}
cap() { printf '{"capacity": %s, "written_at": "%s"%s}' "$1" "${2:-$NOW}" "${3:+, $3}" > "$HOME/.config/thread/capacity.json"; }
uncap() { rm -f "${HOME:?}/.config/thread/capacity.json"; }
# leg <verb> [args]… → $out $err $rc; SESS (default s1) is --session, SESS= passes none; LNOW the --now.
leg() {
  local sess=()
  [ -n "${SESS-s1}" ] && sess=(--session "${SESS-s1}")
  out=$(cd "$F" && python3 "$LEG" "$@" --rollout "$T/$RO.md" --tasks-dir "$T" --vault "$V" \
        --now "${LNOW:-$NOW}" ${sess[@]+"${sess[@]}"} 2>"$TMP/err"); rc=$?
  err=$(cat "$TMP/err")
}
q() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$out" "$1" 2>/dev/null; }
# par [--now T]: the parallel rollout's `next --dry-run` → $pj
par() { pj=$(python3 "$RR" next --rollout "$T/par.md" --tasks-dir "$T" --now "${PNOW:-$NOW}" --dry-run 2>/dev/null); }
pq() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(json.dumps(eval(sys.argv[2]), separators=(",", ":"), sort_keys=True))' "$pj" "$1"; }
fm() { python3 -c 'import re, sys
t = open(sys.argv[1]).read().split("\n---\n", 1)[0]
m = re.search(r"^" + re.escape(sys.argv[2]) + r":[ \t]*(.*)$", t, re.M)
print(m.group(1).strip() if m else "<none>")' "$T/$1.md" "$2"; }
LEASE() { python3 -c 'import json, sys
try:
    d = json.load(open(sys.argv[1]))
except FileNotFoundError:
    print("none"); sys.exit(0)
print(json.dumps([d.get("by"), d.get("written_at"), d.get("waiting", False)], separators=(",", ":")))' "$HOME/.config/thread/leases/$RO.json"; }
setlease() { mkdir -p "$HOME/.config/thread/leases"; printf '{"rollout": "%s", "written_at": "%s", "by": "leg"%s}' "$RO" "$1" "${2:+, $2}" > "$HOME/.config/thread/leases/$RO.json"; }
WAITING() { python3 -c 'import json, sys
try:
    d = json.load(open(sys.argv[1]))
except FileNotFoundError:
    print("none"); sys.exit(0)
print(json.dumps([[w["rollout"], w["want"]] for w in d.get("waiting", [])], separators=(",", ":")))' "$THREAD_NOTE_LOCK_DIR/trickle-claims.json"; }
sums() { cksum "$T"/*.md | awk '{print $1 $2}' | tr '\n' ' '; }
# hold_lock: a background python holds the trickle claim lock until killed (its pid recorded in $holder).
hold_lock() {
  mkdir -p "$THREAD_NOTE_LOCK_DIR"
  python3 -c 'import fcntl, sys, time
f = open(sys.argv[1], "a"); fcntl.flock(f, fcntl.LOCK_EX); open(sys.argv[2], "w").write("held"); time.sleep(120)' \
    "$THREAD_NOTE_LOCK_DIR/trickle.lock" "$S/held" &
  holder=$!; holders+=("$holder")
  local k=0; while [ ! -f "$S/held" ] && kill -0 "$holder" 2>/dev/null && [ "$k" -lt 600 ]; do sleep 0.1; k=$((k+1)); done
}
release_lock() { kill "$holder" 2>/dev/null; wait "$holder" 2>/dev/null; rm -f "${S:?}/held"; }
T1=2026-10-20T11:20:00+00:00     # T0 + 80 min
T2=2026-10-20T11:40:00+00:00     # T0 + 100 min

# ════ L1: capacity 1, the Mac full ═════════════════════════════════════════════════════════════════════════════════
scen l1
mkro t1 t2; mkpar 1 0; cap 1
leg begin --cwd "$F"; ok "$rc|$(q 'd["next"]["action"]')|$(q 'd["next"]["kind"]')" "0|wait|capacity" "L1: begin's next reads the Capacity wait"
leg next
ok "$rc|$(q 'd["action"]')|$(q 'd["kind"]')|$(q 'd["task"]')" "0|wait|capacity|t1" "L1: next acts wait of kind capacity on t1"
ok "$(q 'd["why"]')|$(q 'd["next"]["task"]')|$(q 'd["stalled"]')" "trickle: 1/1 tasks running on this Mac|t1|False" "L1: … why the Trickle's line, the row named, never stalled"
ok "$(q 'd["capacity"]["limit"]')|$(q 'd["capacity"]["elsewhere"]')" "1|{'par': 1}" "L1: … its capacity block reads C 1 and par's task"
before=$(sums)
leg claim --task t1
ok "$rc|$(q 'd["exit"]')" "3|3" "L1: claim stands exit 3"
ok "$(q 'd["status_line"]')" "ROLLOUT-STATUS: $RO merged=0/2 running=0 state=waiting reason=\"trickle: 1/1 tasks running on this Mac\"" "L1: … its status line is waiting on the Capacity"
ok "$(q 'd["capacity"]["limit"]')" 1 "L1: … with its capacity block"
ok "$(sums)" "$before" "L1: … every note byte-identical"
ok "$(WAITING)" "[[\"$RO\",1]]" "L1: … and the chain's waiting record (want 1) is written"

# ════ L2: capacity 2: the claim counts ════════════════════════════════════════════════════════════════════════════
scen l2
mkro t1 t2; mkpar 1 1; cap 2
leg begin --cwd "$F"; leg next; ok "$(q 'd["action"]')" claim "L2: room for one: next is claim"
leg claim --task t1
ok "$rc|$(fm t1 status)|$(fm t1 owner)" "0|in_progress|leg-1" "L2: the claim succeeds"
ok "$(LEASE)" "[\"leg\",\"2026-10-20T10:00:00Z\",false]" "L2: … and writes the Leg lease, by leg"
ok "$(WAITING)" "none" "L2: … no waiting record"
par
ok "$(pq 'd["trickle"]["elsewhere"]')|$(pq 'd["start"]')" "{\"$RO\":1}|[]" "L2: the parallel rollout counts the Leg and holds its second start"
ok "$(pq 'd["hold"][0]["reason"]')" '"trickle: 2/2 tasks running on this Mac"' "L2: … on the Capacity"

# ════ L3: a dead Leg's lease drops out ══════════════════════════════════════════════════════════════════════════
setlease 2026-10-20T08:30:00Z; par
ok "$(pq 'd["trickle"]["elsewhere"]')" "{\"$RO\":1}" "L3: a Leg lease exactly 90:00 old still counts"
setlease 2026-10-20T08:29:00Z; par
ok "$(pq '[d["trickle"]["elsewhere"], d["trickle"]["lapsed"], d["start"]]')" "[{},{\"$RO\":1},[\"q1\"]]" "L3: 91 minutes old it lapses, is named, and the room is par's again"

# ════ L4: renewal ════════════════════════════════════════════════════════════════════════════════════════════════
scen l4
mkro t1 t2; mkpar 1 1; cap 2
leg begin --cwd "$F"; leg claim --task t1; ok "$rc" 0 "L4: claimed at T0"
LNOW=$T1 leg next --dry-run; ok "$(LEASE)" '["leg","2026-10-20T10:00:00Z",false]' "L4: next --dry-run renews nothing"
LNOW=$T1 leg status; ok "$(LEASE)" '["leg","2026-10-20T10:00:00Z",false]' "L4: status never renews"
SESS= LNOW=$T1 leg next; ok "$rc|$(LEASE)" '0|["leg","2026-10-20T10:00:00Z",false]' "L4: an unknown caller's next never renews a Leg"
PNOW=$T2 cap 2 "$T2"; PNOW=$T2 par
ok "$(pq 'd["trickle"]["lapsed"]')" "{\"$RO\":1}" "L4: … so at T0+100m the lease has lapsed"
LNOW=$T1 leg next; ok "$(q 'd["action"]')|$(LEASE)" 'finish|["leg","2026-10-20T11:20:00Z",false]' "L4: the Leg's own next (finish) renews it"
PNOW=$T2 par; ok "$(pq 'd["trickle"]["elsewhere"]')" "{\"$RO\":1}" "L4: … so a parallel next at T0+100m still counts the Leg"
leg next --waiting "review in flight: [[t1]]"
ok "$(LEASE)" '["leg","2026-10-20T10:00:00Z",true]' "L4: next --waiting writes a waiting lease"
cap 2 2026-10-20T12:30:00Z; PNOW=2026-10-20T12:30:00+00:00 par
ok "$(pq 'd["trickle"]["elsewhere"]')" "{\"$RO\":1}" "L4: … which still counts at T0+150m"
cap 2 2026-10-20T13:01:00Z; PNOW=2026-10-20T13:01:00+00:00 par
ok "$(pq 'd["trickle"]["lapsed"]')" "{\"$RO\":1}" "L4: … and is lapsed at T0+181m"

# ════ L5: close drops the lease ═════════════════════════════════════════════════════════════════════════════════════
cap 2
leg close --outcome stopped --reason "Lachy stopped it"
ok "$rc|$(LEASE)" "0|none" "L5: close --outcome stopped deletes the Leg lease"
par; ok "$(pq '[d["trickle"]["elsewhere"], d["trickle"]["lapsed"]]')" '[{},{}]' "L5: … so the stopped claim counts no more"

# ════ L11: an inherited finish is never gated ═══════════════════════════════════════════════════════════════════════
cap 1
SESS=s2 leg begin --cwd "$F"; ok "$rc|$(q 'd["next"]["action"]')|$(q 'd["next"]["inherit"]')" "0|finish|True" "L11: Leg 2 inherits t1 on a full Mac"
SESS=s2 leg claim --task t1 --inherit
ok "$rc|$(fm t1 owner)|$(LEASE)" '0|leg-2|["leg","2026-10-20T10:00:00Z",false]' "L11: the inherited claim is never gated, and writes the lease"

# ════ L6: no capacity.json: today's claim ═════════════════════════════════════════════════════════════════════════
scen l6
mkro t1 t2; mkpar 3 0
leg begin --cwd "$F"; leg next; ok "$(q 'd["action"]')" claim "L6: no Capacity: next is claim, whatever runs elsewhere"
hold_lock
SECONDS=0; THREAD_NOTE_LOCK_TIMEOUT=90 leg claim --task t1; took=$SECONDS
ok "$rc|$(fm t1 owner)" "0|leg-1" "L6: the claim proceeds as today"
ok "$([ "$took" -lt 60 ] && echo unblocked)" unblocked "L6: … with the trickle lock held elsewhere, never waiting out its 90 s timeout (no trickle lock under the fallback)"
release_lock
ok "$(LEASE)" '["leg","2026-10-20T10:00:00Z",false]' "L6: … and still writes the Leg lease"
par; ok "$(pq 'd["trickle"]["elsewhere"]')" '{}' "L6: … which no lead counts while the Capacity is missing"

# ════ L7: the lock scope ═══════════════════════════════════════════════════════════════════════════════════════════
scen l7
mkro t1 t2; mkpar 0 0; cap 3
leg begin --cwd "$F"
mkdir -p "$S/shim" "$THREAD_NOTE_LOCK_DIR"
cat > "$S/shim/git" <<EOF
#!/bin/sh
python3 -c 'import fcntl, sys
f = open(sys.argv[1], "a")
try:
    fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); print("free")
except OSError:
    print("held")' "$THREAD_NOTE_LOCK_DIR/trickle.lock" >> "$S/git.log"
exec "$REAL_GIT" "\$@"
EOF
chmod +x "$S/shim/git"; : > "$S/git.log"
PATH="$S/shim:$PATH" leg claim --task t1
ok "$rc|$(fm t1 owner)" "0|leg-1" "L7: a claim under the Capacity succeeds through the git shim"
ok "$([ -s "$S/git.log" ] && sort -u "$S/git.log" | tr '\n' ' ')" "free " "L7: … and every git call it made ran with the trickle lock free"
leg done --task t1 --verify none 2>/dev/null; leg next; ok "$(q 'd["task"]')" t2 "L7: t1 done; next is t2"
hold_lock
before=$(sums)
THREAD_NOTE_LOCK_TIMEOUT=1 leg claim --task t2
ok "$rc|$(sums)" "5|$before" "L7: the trickle lock held past its timeout: exit 5, nothing written"
SECONDS=0; THREAD_NOTE_LOCK_TIMEOUT=90 leg claim --task t1; took=$SECONDS
ok "$rc|$([ "$took" -lt 60 ] && echo unblocked)" "1|unblocked" "L7: a claim refused for a plan mismatch returns exit 1, never waiting out the lock's 90 s timeout"
release_lock
# The reads that run a child process: the heat (verify-slot's heat_level runs `notifyutil`, found through PATH) and the
# Mac's boot and wake (`sysctl`, through PATH), each unpinned here and shimmed to log whether the trickle lock is free.
scen l7h
mkro t1 t2; mkpar 0 0; cap 3
leg begin --cwd "$F"
mkdir -p "$S/shim" "$THREAD_NOTE_LOCK_DIR"
for tool in notifyutil sysctl; do
  cat > "$S/shim/$tool" <<EOF
#!/bin/sh
python3 -c 'import fcntl, sys
f = open(sys.argv[1], "a")
try:
    fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); print("free")
except OSError:
    print("held")' "$THREAD_NOTE_LOCK_DIR/trickle.lock" >> "$S/$tool.log"
[ "$tool" = notifyutil ] && { echo 0; exit 0; }
exit 1
EOF
  chmod +x "$S/shim/$tool"; : > "$S/$tool.log"
done
pinned_heat=$THREAD_HEAT_LEVEL pinned_times=$THREAD_MACHINE_TIMES
unset THREAD_HEAT_LEVEL THREAD_MACHINE_TIMES
PATH="$S/shim:$PATH" leg claim --task t1
export THREAD_HEAT_LEVEL="$pinned_heat" THREAD_MACHINE_TIMES="$pinned_times"
ok "$rc|$(fm t1 owner)" "0|leg-1" "L7: a claim under the Capacity, the heat and the Mac's times unpinned, succeeds"
ok "$([ -s "$S/notifyutil.log" ] && sort -u "$S/notifyutil.log" | tr '\n' ' ')" "free " "L7: … the heat's notifyutil ran, only with the trickle lock free"
ok "$([ -s "$S/sysctl.log" ] && sort -u "$S/sysctl.log" | tr '\n' ' ')" "free " "L7: … and the Mac's sysctl ran, only with the trickle lock free"

# ════ L8: a lead's next and a Leg's claim race for the last place ═════════════════════════════════════════════════
scen l8
mkro t1 t2; mkpar 1 1; cap 2
leg begin --cwd "$F"
( python3 "$RR" next --rollout "$T/par.md" --tasks-dir "$T" --now "$NOW" > "$S/next.json" 2>/dev/null; echo $? > "$S/next.rc" ) &
nxpid=$!
( cd "$F" && python3 "$LEG" claim --task t1 --rollout "$T/$RO.md" --tasks-dir "$T" --vault "$V" --now "$NOW" --session s1 \
    > "$S/claim.json" 2>/dev/null; echo $? > "$S/claim.rc" ) &
clpid=$!
wait "$nxpid"; wait "$clpid"
crc=$(cat "$S/claim.rc"); [ "$crc" = 0 ] || [ "$crc" = 3 ] && crc=ok
ok "$(cat "$S/next.rc")|$crc" "0|ok" "L8: both finish (next 0, claim 0 or 3): no deadlock"
total=$(python3 -c 'import json, sys
n = len(json.load(open(sys.argv[1]))["start"])
c = 1 if open(sys.argv[2]).read().strip() == "0" else 0
print(1 + n + c)' "$S/next.json" "$S/claim.rc")
ok "$([ "$total" -le 2 ] && echo within)" within "L8: … and the Mac runs at most C (2): $total"

# ════ L9: wait --task, kinds capacity and quota ═══════════════════════════════════════════════════════════════════
scen l9
mkro t1 t2; mkpar 1 0; cap 1
leg begin --cwd "$F"
ok "$(LEASE)" '["leg","2026-10-20T10:00:00Z",false]' "L9: begin wrote the Leg lease"
rm -f "${HOME:?}/.config/thread/leases/${RO:?}.json"
leg wait --task t1 --for -1; ok "$rc|$out" "2|" "L9: a bad --for is a usage error"
leg wait --task t1 --for 0 --dry-run
ok "$rc|$(q 'd["kind"]')|$(WAITING)|$(LEASE)" "0|capacity|none|none" "L9: --dry-run waits read-only: no record, no lease"
leg wait --task t1 --for 1
ok "$rc|$(q 'd["kind"]')|$(q 'd["cleared"]')|$(q 'd["stalled"]')|$(q 'd["logged"]')" "0|capacity|False|False|False" "L9: no room: the wait returns kind capacity, not cleared, never stalled, no rank line"
ok "$(WAITING)|$(LEASE)" "[[\"$RO\",1]]|[\"leg\",\"2026-10-20T10:00:00Z\",true]" \
   "L9: … its waiting record and its lease are written at its start, the lease \`waiting: true\` (P41-4)"
ok "$(grep -c 'rank wait\|rank retry' "$T/$RO.md")" 0 "L9: … and the Leg log has no rank line"
# The room is planted only once the background wait has written its own waiting record, so its gate read is past: a
# fixed sleep let a slow start read the room inside capacity_record and drop the record the quota step needs.
rm -f "${THREAD_NOTE_LOCK_DIR:?}/trickle-claims.json"
( cd "$F" && python3 "$LEG" wait --task t1 --for 40 --rollout "$T/$RO.md" --tasks-dir "$T" --vault "$V" --now "$NOW" \
    --session s1 > "$S/wait.json" 2>/dev/null; echo $? > "$S/wait.rc" ) &
wpid=$!
k=0; while [ "$(WAITING)" != "[[\"$RO\",1]]" ] && [ "$k" -lt 600 ]; do sleep 0.1; k=$((k+1)); done
python3 -c 'import sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(t.replace("status: in_progress", "status: done", 1))' "$T/p1.md"
wait "$wpid"
out=$(cat "$S/wait.json")
ok "$(cat "$S/wait.rc")|$(q 'd["cleared"]')|$(q 'd["next"]["action"]')" "0|True|claim" "L9: room planted mid-poll: the wait clears and next is claim"
cap 1 "$NOW" '"logins": {"login-a": {"inside_line": true}}'
python3 -c 'import sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(t.replace("status: done", "status: in_progress", 1))' "$T/p1.md"
ok "$(WAITING)" "[[\"$RO\",1]]" "L9: (an earlier waiting record stands)"
CLAUDE_CODE_SESSION_ID=x CLAUDE_ACCOUNT_PINNED=login-a leg wait --task t1 --for 0
ok "$rc|$(q 'd["kind"]')|$(q 'd["why"]')|$(WAITING)" "0|quota|quota: login-a is inside its line|[]" "L9: kind quota writes no record and removes the earlier one"
ok "$(LEASE)" '["leg","2026-10-20T10:00:00Z",true]' "L9: … and writes its lease \`waiting: true\` too (P41-4)"

# ════ L10: quota on a Leg; status ignores it ═══════════════════════════════════════════════════════════════════════
scen l10
mkro t1 t2; mkpar 0 0; cap 3 "$NOW" '"logins": {"login-a": {"inside_line": true}}'
leg begin --cwd "$F"
CLAUDE_CODE_SESSION_ID=x CLAUDE_ACCOUNT_PINNED=login-a leg next
ok "$(q 'd["action"]')|$(q 'd["kind"]')|$(q 'd["why"]')" "wait|quota|quota: login-a is inside its line" "L10: next acts wait of kind quota"
before=$(sums)
CLAUDE_CODE_SESSION_ID=x CLAUDE_ACCOUNT_PINNED=login-a leg claim --task t1
ok "$rc|$(q 'd["quota"]["login"]')|$(sums)" "3|login-a|$before" "L10: claim stands exit 3 on the quota, nothing written"
ok "$(WAITING)" none "L10: … and writes no waiting record (no lock taken)"
CLAUDE_CODE_SESSION_ID=x CLAUDE_ACCOUNT_PINNED=login-a leg status
ok "$(q 'd["next"]["action"]')" claim "L10: status in the same env shows claim: it never reads the quota"
leg next; ok "$(q 'd["action"]')" claim "L10: a caller with no Claude Code session is never held"

# ════ L12: the gate never overrides a rank wait ═══════════════════════════════════════════════════════════════════
ok "$(python3 - "$LEG" "$RR" <<'PY'
import importlib.util, sys
def load(name, src):
    spec = importlib.util.spec_from_file_location(name, src); m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m); return m
leg = load("leg", sys.argv[1]); leg.rr = load("rr", sys.argv[2])
plan = {"action": "wait", "kind": "wait", "task": "t1", "on": "other", "token": "repo:/x", "why": "rank: …"}
out, g = leg.leg_gate(None, None, plan)
print(out is plan and g is None)
PY
)" True "L12: a rank wait passes the gate untouched (only a claim is ever gated)"

# ════ L13: the Run record's suite `running` counts the Legs while Capacity is in force (p36-9) ═════════════════════
# mac_running reads the real clock, so capacity.json and the Leg lease are stamped off it (ago) just before each call.
scen l13
mkro t1 t2; mkpar 1 0; cap 2
leg begin --cwd "$F"; leg claim --task t1
ok "$rc|$(fm t1 status)|$(fm t1 owner)" "0|in_progress|leg-1" "L13: (the Leg claims t1)"
ago() { python3 -c 'import datetime, sys
t = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=int(sys.argv[1]))
print(t.strftime("%Y-%m-%dT%H:%M:%SZ"))' "$1"; }
# suite <started|ended>: one suite line for par written through reconcile-rollout.py; prints its `running` (or <none>).
suite() { python3 -B - "$RR" "$T" "$1" <<'PY'
import importlib.util, json, os, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
sid = rr.new_suite_id()
if sys.argv[3] == "started":
    rr.suite_started("par", "p1", sid, "task", "agent", {"sha": "a" * 40}, tasks_dir=sys.argv[2])
else:
    rr.suite_ended("par", "p1", sid, "task", "agent", "green", 1.0, tasks_dir=sys.argv[2], scan=True, rc=0)
lines = open(os.path.join(os.environ["THREAD_EVENTS_DIR"], "par.jsonl")).read().splitlines()
d = json.loads(lines[-1])
print(f'{d["kind"]}|{d.get("running", "<none>")}')
PY
}
cap 2 "$(ago 0)"; setlease "$(ago 0)"
ok "$(suite started)" "suite-started|2" "L13a: Capacity in force and the Leg lease fresh: running counts par's task and the Leg's"
uncap; setlease "$(ago 0)"
ok "$(suite started)" "suite-started|1" "L13b: no capacity.json: running is today's parallel-only count"
cap 2 "$(ago 11)"; setlease "$(ago 0)"
ok "$(suite started)" "suite-started|1" "L13c: a stale capacity.json (11 minutes old) falls back: the Leg is not counted"
cap 2 "$(ago 0)"; setlease "$(ago 91)"
ok "$(suite started)" "suite-started|1" "L13d: Capacity in force, the Leg lease lapsed (91 minutes): the Leg leaves the count"
cap 2 "$(ago 0)"; rm -f "${HOME:?}/.config/thread/leases/$RO.json"
ok "$(suite started)" "suite-started|1" "L13e: Capacity in force, no Leg lease: none holds nothing"
cap 2 "$(ago 0)"; setlease "$(ago 0)"
ok "$(suite ended)" "suite-ended|2" "L13f: suite-ended (scan) carries the same count while Capacity is in force"

# ════ L14: a Capacity wait holds until it clears or --for runs out, and reports the minutes it waited (p41-7) ═══════
# fwait <for> [<sec>:<act>]…: `leg.py wait --task t1 --for <for>` in-process on a fake clock (each poll's sleep advances
# it; the capacity tick rewrites capacity.json's written_at to the fake now, so the reading stays fresh). An act fires on
# the first sleep that reaches <sec>: busy (par gains p2 in progress), idle (p2 done), free (p1 done: room).
# Prints the wait's JSON line, then `<elapsed seconds>|<polls>`.
fwait() {
  (cd "$F" && python3 - "$LEG" "$T" "$HOME/.config/thread/capacity.json" "$NOW" "$RO" "$@" <<'PY'
import importlib.util, json, sys, time as real
from datetime import datetime, timedelta
leg_src, tasks, capf, now, ro, for_, *acts = sys.argv[1:]
spec = importlib.util.spec_from_file_location("leg_under_test", leg_src)
leg = importlib.util.module_from_spec(spec); spec.loader.exec_module(leg)
base = datetime.fromisoformat(now)
acts = [(float(a.split(":")[0]), a.split(":")[1]) for a in acts]

def setstatus(slug, old, new):
    p = f"{tasks}/{slug}.md"; t = open(p).read(); open(p, "w").write(t.replace(f"status: {old}", f"status: {new}", 1))

def act(name):
    if name == "busy":
        open(f"{tasks}/p2.md", "w").write('---\ntags: [task]\nstatus: in_progress\nowner: lead-par\nrollout: "[[par]]"\n---\n')
        open(f"{tasks}/par.md", "a").write("- [[p2]]\n")
    elif name == "idle":
        setstatus("p2", "in_progress", "done")
    elif name == "free":
        setstatus("p1", "in_progress", "done")

class Clock:
    t0 = t = 5000.0
    polls = 0
    def monotonic(self):
        return self.t
    def sleep(self, s):
        self.t += s; self.polls += 1
        el = self.t - self.t0
        d = json.load(open(capf)); d["written_at"] = (base + timedelta(seconds=el)).isoformat()
        json.dump(d, open(capf, "w"))
        while acts and acts[0][0] <= el:
            act(acts.pop(0)[1])
    def __getattr__(self, name):
        return getattr(real, name)

clock = leg.time = Clock()
rc = leg.main(["wait", "--task", "t1", "--for", for_, "--rollout", f"{tasks}/{ro}.md", "--tasks-dir", tasks,
               "--vault", str(__import__("pathlib").Path(tasks).parent.parent), "--now", now, "--session", "s1"])
sys.stdout.flush()
print(f"{int(clock.t - clock.t0)}|{clock.polls}")
sys.exit(rc)
PY
  ) 2>"$TMP/err"
}
scen l14
mkro t1 t2; mkpar 1 0; cap 1
leg begin --cwd "$F"
res=$(fwait 1200 300:busy 600:idle 900:busy); rc=$?
out=$(printf '%s\n' "$res" | head -1); tail=$(printf '%s\n' "$res" | tail -1)
ok "$rc|$(q 'd["kind"]')|$(q 'd["cleared"]')|$(q 'd["flipped"]')|$(q 'd["stalled"]')" "0|capacity|False|False|False" \
   "L14a: the running count changes (1/1, 2/1, 1/1, 2/1) but never drops below capacity: the wait is still capacity at --for"
ok "$tail" "1200|80" "L14a: … it held the whole --for (1200 s), polling every RANK_POLL_SECONDS (80 polls)"
ok "$(q 'd["waitedMinutes"]')" 20 "L14a: … and reports the 20 minutes it really waited"
ok "$(q 'd["why"]')" "trickle: 2/1 tasks running on this Mac" "L14a: … its why the last poll's count"
ok "$(LEASE)" '["leg","2026-10-20T10:20:00Z",true]' \
   "L14a: … its lease renewed every CAPACITY_WAIT_REFRESH (600 s) to the last, each renewal \`waiting: true\` (P41-4)"
scen l14b
mkro t1 t2; mkpar 1 0; cap 1
leg begin --cwd "$F"
res=$(fwait 1200 300:free); rc=$?
out=$(printf '%s\n' "$res" | head -1); tail=$(printf '%s\n' "$res" | tail -1)
ok "$rc|$(q 'd["cleared"]')|$(q 'd["next"]["action"]')|$(q 'd["flipped"]')" "0|True|claim|False" "L14b: room at 5 minutes: the wait clears and next is claim"
ok "$tail|$(q 'd["waitedMinutes"]')" "300|20|5" "L14b: … at the poll that saw it, reporting the 5 minutes it waited"
ok "$(LEASE)" '["leg","2026-10-20T10:00:00Z",true]' \
   "L14b: … its lease the start write, \`waiting: true\` over wait's own (P41-4: a background wait that writes after the turn end keeps it)"

# ════ L15: a Leg counts from its session's start (ADR 0076 d3, p44-2) ════════════════════════════════════════════════
scen l15
mkro t1 t2; mkpar 1 1; cap 2
leg begin --cwd "$F"; ok "$rc|$(fm t1 status)|$(LEASE)" '0|open|["leg","2026-10-20T10:00:00Z",false]' "L15: (the Leg begins, claims nothing, writes its lease)"
par
ok "$(pq 'd["trickle"]["elsewhere"]')|$(pq 'd["start"]')" "{\"$RO\":1}|[]" "L15a: a begun Leg with no claim counts 1, so par holds its second start"
ok "$(pq 'd["hold"][0]["reason"]')" '"trickle: 2/2 tasks running on this Mac"' "L15a: … on the Capacity"
setlease 2026-10-20T08:30:00Z; par
ok "$(pq 'd["trickle"]["elsewhere"]')" "{\"$RO\":1}" "L15b: its lease exactly 90:00 old still counts"
setlease 2026-10-20T08:29:00Z; par
ok "$(pq '[d["trickle"]["elsewhere"], d["trickle"]["lapsed"], d["start"]]')" '[{},{},["q1"]]' "L15c: 91 minutes old it lapses: the empty Leg counts 0 (no task to name) and the room is par's"
rm -f "${HOME:?}/.config/thread/leases/${RO:?}.json"; par
ok "$(pq '[d["trickle"]["elsewhere"], d["start"]]')" '[{},["q1"]]' "L15d: no Leg lease: the empty chain holds nothing"
setlease 2026-10-20T08:00:00Z '"waiting": true'; par
ok "$(pq 'd["trickle"]["elsewhere"]')" "{\"$RO\":1}" "L15e: a waiting lease (120 minutes old, inside its 180) still counts the empty Leg"
uncap; setlease "$NOW"; par
ok "$(pq '[d["trickle"]["elsewhere"], d["start"]]')" '[{},["q1"]]' "L15f: no capacity.json: the empty Leg counts nothing (the fallback)"
cap 3; leg claim --task t1; ok "$rc|$(fm t1 owner)" "0|leg-1" "L15g: (the Leg claims t1 under capacity 3)"
par; ok "$(pq 'd["trickle"]["elsewhere"]')" "{\"$RO\":1}" "L15g: … and still counts 1, never its session plus its claim"
leg done --task t1 --verify none 2>/dev/null; ok "$(fm t1 status)" done "L15h: (t1 done: the Leg is between claims)"
par; ok "$(pq 'd["trickle"]["elsewhere"]')" "{\"$RO\":1}" "L15h: … its session still counts 1"
leg close --outcome stopped --reason "Lachy stopped it"; par
ok "$(LEASE)|$(pq 'd["trickle"]["elsewhere"]')" "none|{}" "L15i: close drops the lease, so the closed Leg counts no more"
scen l15m
mkro t1 t2; mkpar 1 0; cap 2 "$(ago 0)"
leg begin --cwd "$F"
setlease "$(ago 0)"
ok "$(suite started)" "suite-started|2" "L15j: the Run record's running counts par's task and the empty Leg's session"
setlease "$(ago 91)"
ok "$(suite started)" "suite-started|1" "L15j: … and a lapsed Leg lease leaves it out"

# ════ L16: a Leg's session holds its own place, and waiting Legs take turns by how long they have waited ═══════════
# wrecs <rollout>@<since>…: the trickle claims file holds exactly these waiting records (want 1, at $NOW, never served).
wrecs() { mkdir -p "$THREAD_NOTE_LOCK_DIR"; python3 - "$THREAD_NOTE_LOCK_DIR/trickle-claims.json" "$T" "$NOW" "$@" <<'PY'
import json, os, sys
path, tasks, now, *recs = sys.argv[1:]
w = [{"tasksDir": os.path.realpath(tasks), "rollout": r.split("@")[0], "since": r.split("@")[1], "at": now,
      "served": None, "want": 1} for r in recs]
json.dump({"version": 1, "claims": [], "waiting": w, "woken": []}, open(path, "w"))
PY
}
# A lead waiting ahead of the Leg in the fair share (never served, waiting since 09:00) takes nothing from the Leg's own
# session: the lead counts that session, so if the Leg yielded too the two would wait on each other for ever.
scen l16
mkro t1 t2; mkpar 0 1; cap 1
wrecs "par@2026-10-20T09:00:00+00:00"
leg begin --cwd "$F"
ok "$rc|$(q 'd["next"]["action"]')" "0|claim" "L16a: C 1 and a lead waiting ahead: begin's next reads its own session's place and claims"
leg next; ok "$(q 'd["action"]')" claim "L16a: … and so does next"
par
ok "$(pq '[d["trickle"]["elsewhere"], d["slotLimit"], d["start"]]')" "[{\"$RO\":1},0,[]]" "L16a: … while the lead counts that session and starts nothing: one holds the place, never both waiting"
# Two waiting Legs with no claim at C 1 (more Legs than places): the one waiting longer goes first, the other waits
# behind it, so they never each count the other and stand still. [[other]] is a second chain with a fresh Leg lease.
scen l16b
mkro t1 t2; mkpar 0 0; cap 1
leg begin --cwd "$F"
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\nchain_copies: []\nsurfaces:\n  - "ext:y"\n---\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n| 1 | [[o1\\|o1]] | `cc-demo` from `%s` | `ext:y` |\n' "$F" > "$T/other.md"
printf -- '---\ntags: [task]\nstatus: open\nrollout: "[[other]]"\n---\n' > "$T/o1.md"
printf '{"rollout": "other", "written_at": "%s", "by": "leg"}' "$NOW" > "$HOME/.config/thread/leases/other.json"
wrecs "$RO@2026-10-20T09:00:00+00:00" "other@2026-10-20T09:30:00+00:00"
leg next
ok "$(q 'd["action"]')" claim "L16b: C 1, two waiting Legs with no claim: the one waiting longer finds room, the other's session behind it"
wrecs "$RO@2026-10-20T09:30:00+00:00" "other@2026-10-20T09:00:00+00:00"
leg next
ok "$(q 'd["action"]')|$(q 'd["kind"]')|$(q 'd["capacity"]["elsewhere"]')" "wait|capacity|{'other': 1}" "L16b: … and the one behind waits, counting the other's session ahead of it"
ok "$(q 'd["why"]')" "trickle: 1/1 tasks running on this Mac" "L16b: … on the Capacity"
wrecs "$RO@2026-10-20T09:00:00+00:00" "other@2026-10-20T09:00:00+00:00"
leg next; ok "$(q 'd["action"]')" claim "L16b: waiting since the same moment, the lower stem goes first ($RO before other)"
wrecs "$RO@2026-10-20T09:00:00+00:00"
leg next
ok "$(q 'd["action"]')|$(q 'd["capacity"]["elsewhere"]')" "wait|{'other': 1}" "L16b: a Leg that is not waiting is never passed over: its session counts"
# Only a Leg counted for its session alone takes turns: [[other]] now works a claim (o1 in progress, owned leg-1) and
# waits behind this Leg (a later `since`), yet its claim still counts, so this Leg waits rather than pass over a task.
printf -- '---\ntags: [task]\nstatus: in_progress\nowner: leg-1\nrollout: "[[other]]"\n---\n' > "$T/o1.md"
wrecs "$RO@2026-10-20T09:00:00+00:00" "other@2026-10-20T09:30:00+00:00"
leg next
ok "$(q 'd["action"]')|$(q 'd["kind"]')|$(q 'd["capacity"]["elsewhere"]')" "wait|capacity|{'other': 1}" "L16b: a Leg with a claim is never passed over, even waiting behind this one: its claim counts"
ok "$(q 'd["why"]')" "trickle: 1/1 tasks running on this Mac" "L16b: … on the Capacity"

# ════ L17: the budget admits a Leg's claim by its Weight (p53-4) ═══════════════════════════════════════════════════
# Each scenario keeps its own Run record; Weights are measured from planted peaks (3 done tasks per kind under an
# archived rollout of project Demo, their slot-freed lines appended as the Run record writes them): kinds w3, w5, w8, w10, w15, each <n> GB and 2 cores. The budget is 12 GB and 16
# cores; capacity_max is the built-in 6. lkind <slug> <kind> gives a Leg row its kind (`scope:`).
BUDGET='"budget": {"mem_gb": 12, "cores": 16}'
lpeaks() { python3 - "$THREAD_EVENTS_DIR" "$T" <<'PY2'
import json, os, sys
ev, T = sys.argv[1], sys.argv[2]
os.makedirs(ev, exist_ok=True)
os.makedirs(os.path.join(T, "Archive", "Rollouts"), exist_ok=True)
open(os.path.join(T, "Archive", "Rollouts", "old-ro.md"), "w").write(
    '---\ntags: [task, rollout]\nstatus: done\nprotocol_version: 5\nprojects: ["[[Demo]]"]\n---\n')
for gb in (3, 5, 8, 10, 15):
    for i in (1, 2, 3):
        slug = "w%d-past%d" % (gb, i)
        open(os.path.join(T, "Archive", slug + ".md"), "w").write(
            '---\ntags: [task]\nstatus: done\nscope: w%d\nrollout: "[[old-ro]]"\n---\n' % gb)
        with open(os.path.join(ev, "old-ro.jsonl"), "a") as f:
            f.write(json.dumps({"ts": "2026-10-19T12:00:00.000Z", "rollout": "old-ro", "task": slug, "kind": "slot-freed",
                                "outcome": "ready", "peak": {"mem_gb": gb, "cores": 2}}) + "\n")
PY2
}
lscen() { scen "$1"; export THREAD_EVENTS_DIR="$S/events"; lpeaks; }
lkind() { python3 -c 'import sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(t.replace("\nstatus: ", "\nscope: %s\nstatus: " % sys.argv[2], 1))' "$T/$1.md" "$2"; }
# wrecw <rollout>@<since>[@<weight-json>]…: the claims file holds exactly these waiting records (want 1, at $NOW)
wrecw() { mkdir -p "$THREAD_NOTE_LOCK_DIR"; python3 - "$THREAD_NOTE_LOCK_DIR/trickle-claims.json" "$T" "$NOW" "$@" <<'PY2'
import json, os, sys
path, tasks, now, *recs = sys.argv[1:]
w = []
for r in recs:
    parts = r.split("@")
    e = {"tasksDir": os.path.realpath(tasks), "rollout": parts[0], "since": parts[1], "at": now, "served": None, "want": 1}
    if len(parts) > 2:
        e["weight"] = json.loads(parts[2])
    w.append(e)
json.dump({"version": 1, "claims": [], "waiting": w, "woken": []}, open(path, "w"))
PY2
}
WOKEN() { python3 -c 'import json, sys
try:
    d = json.load(open(sys.argv[1]))
except FileNotFoundError:
    print("none"); sys.exit(0)
print(json.dumps([[w["rollout"], w["by"]] for w in d.get("woken", [])], separators=(",", ":")))' "$THREAD_NOTE_LOCK_DIR/trickle-claims.json"; }
RECW() { python3 -c 'import json, sys
d = json.load(open(sys.argv[1]))
print(json.dumps([[w["rollout"], w.get("weight")] for w in d.get("waiting", [])], separators=(",", ":"), sort_keys=True))' "$THREAD_NOTE_LOCK_DIR/trickle-claims.json"; }
LEASEW() { python3 -c 'import json, sys
print(json.dumps(json.load(open(sys.argv[1])).get("weight"), separators=(",", ":"), sort_keys=True))' "$HOME/.config/thread/leases/$RO.json"; }
# other <kind> [status owner]: a second chain [[other]] with one row o1 of that kind and a fresh Leg lease
other() {
  printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\nchain_copies: []\nsurfaces:\n  - "ext:y"\n---\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n| 1 | [[o1\\|o1]] | `cc-demo` from `%s` | `ext:y` |\n' "$F" > "$T/other.md"
  printf -- '---\ntags: [task]\nscope: %s\nstatus: %s\n%srollout: "[[other]]"\n---\n' "$1" "${2:-open}" "${3:+owner: $3
}" > "$T/o1.md"
  printf '{"rollout": "other", "written_at": "%s", "by": "leg"%s}' "$NOW" "${4:+, $4}" > "$HOME/.config/thread/leases/other.json"
}

# L17a: the session alone and an idle parallel waiter W (10 GB > 12 less the session's 3) at the head: granted at its
# 9 GB floor (p61-1), so a claim beyond the session waits; once W holds a place, unreachable at its whole 10 GB, it is
# passed over as before
lscen l17a
mkro t1 t2; lkind t1 w3; mkpar 0 0; cap 4 "$NOW" "$BUDGET"
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 8\n---\n\n## Queue\n\n- [[w1]]\n' > "$T/w.md"
printf -- '---\ntags: [task]\nstatus: open\nrollout: "[[w]]"\n---\n' > "$T/w1.md"
leg begin --cwd "$F"
wrecw "w@2026-10-20T09:00:00+00:00@{\"mem_gb\": 10, \"cores\": 2}"
leg next; ok "$(q 'd["action"]')" claim "L17a: a 3 GB claim (need 0 beyond its session) is admitted, W ahead or not"
sed -i.bak 's/^scope: w3$/scope: w5/' "$T/t1.md"; rm -f "$T/t1.md.bak"
L17A="trickle: 1 task on this Mac holds 3/12 GB and 2/16 cores: memory short for [[t1]] (2 GB, 0 cores beyond its session), 1 kept for [[w]]"
leg next
ok "$(q 'd["action"]')|$(q 'd["kind"]')|$(q 'd["why"]')" "wait|capacity|$L17A" \
  "L17a: a 5 GB claim waits: idle W fits at its 9 GB floor (12 less this chain's 3 GB session), so the share grants it"
before=$(sums)
leg claim --task t1
ok "$rc|$(WOKEN)|$(sums)" "3|[[\"w\",\"$RO\"]]|$before" "L17a: … the claim stands exit 3, nothing written to the notes, and W is woken"
printf -- '---\ntags: [task]\nstatus: in_progress\nowner: lead-w\nrollout: "[[w]]"\n---\n' > "$T/w0.md"
printf -- '- [[w0]]\n' >> "$T/w.md"
printf '{"kind": "slot-taken", "rollout": "w", "task": "w0", "cap": {"away": false, "n": 4, "file": "missing", "weight": {"mem_gb": 0.5, "cores": 1}}}\n' >> "$THREAD_EVENTS_DIR/w.jsonl"
wrecw "w@2026-10-20T09:00:00+00:00@{\"mem_gb\": 10, \"cores\": 2}"
leg claim --task t1
ok "$rc|$(fm t1 owner)|$(WOKEN)" '0|leg-1|[]' \
  "L17a: once W holds a place (w0 running) it sorts behind the Leg and, unreachable at its whole 10 GB, is passed over: the claim lands"
# L17b: a reachable W (8 GB) with a parallel task running: a need-0 claim goes in, a need-2 claim waits behind W
lscen l17b
mkro t1 t2; lkind t1 w3; mkpar 1 0; cap 4 "$NOW" "$BUDGET"
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 8\n---\n\n## Queue\n\n- [[w1]]\n' > "$T/w.md"
printf -- '---\ntags: [task]\nstatus: open\nrollout: "[[w]]"\n---\n' > "$T/w1.md"
leg begin --cwd "$F"
wrecw "w@2026-10-20T09:00:00+00:00@{\"mem_gb\": 8, \"cores\": 2}"
leg next; ok "$(q 'd["action"]')" claim "L17b: a need-0 claim is never held by the weight"
sed -i.bak 's/^scope: w3$/scope: w5/' "$T/t1.md"; rm -f "$T/t1.md.bak"
before=$(sums)
leg claim --task t1
L17B="trickle: 2 tasks on this Mac hold 6/12 GB and 4/16 cores: memory short for [[t1]] (2 GB, 0 cores beyond its session), 1 kept for [[w]]"
ok "$rc|$(q 'd["capacity"]["weight"]["why"]')|$(sums)" "3|$L17B|$before" "L17b: a 5 GB claim (2 GB beyond its session) stands exit 3: W, reachable, keeps the room"
ok "$(RECW)" "[[\"$RO\",{\"cores\":2.0,\"mem_gb\":5.0}],[\"w\",{\"cores\":2.0,\"mem_gb\":8.0}]]" "L17b: … its waiting record carries its Weight"
# L17c/d: a chain alone always fits, even above the budget; the claim writes its Weight on the lease
lscen l17c
mkro t1 t2 t3; lkind t1 w15; mkpar 0 1; cap 4 "$NOW" "$BUDGET"
leg begin --cwd "$F"; leg next; ok "$(q 'd["action"]')" claim "L17c: the chain's own session alone: a 15 GB claim is admitted"
leg claim --task t1; ok "$rc|$(LEASEW)" '0|{"cores":2.0,"mem_gb":15.0}' "L17d: the claim writes the lease's weight"
LNOW=$T1 leg next; ok "$(LEASEW)" '{"cores":2.0,"mem_gb":15.0}' "L17d: leg.py next renews the lease and keeps it"
par; ok "$(pq 'd["trickle"]["capacity"]["weight"]["elsewhere"]')" "{\"$RO\":{\"cores\":2.0,\"mem_gb\":15.0}}" "L17d: a parallel next counts the Leg at it"
# A fresh claim with no Weight (Capacity with no budget, then the fallback) writes the lease without one: the 15 GB
# an earlier claim left never weighs it once a budget appears.
LNOW=$T1 leg done --task t1 --verify none 2>/dev/null; cap 4 "$T1"
LNOW=$T1 leg claim --task t2; ok "$rc|$(fm t2 owner)|$(LEASEW)" '0|leg-1|null' "L17d: a claim under no budget after a weighted one: the lease has no weight"
LNOW=$T1 leg done --task t2 --verify none 2>/dev/null; uncap
python3 -c 'import json, sys; p = sys.argv[1]; d = json.load(open(p)); d["weight"] = {"mem_gb": 15, "cores": 2}; json.dump(d, open(p, "w"))' \
  "$HOME/.config/thread/leases/$RO.json"
LNOW=$T1 leg claim --task t3; ok "$rc|$(fm t3 owner)|$(LEASEW)" '0|leg-1|null' "L17d: … and under the fallback, a 15 GB weight on the lease dropped"
# L17e: two idle chains take turns by their waiting records, at (a) 10 GB and (b) 15 GB claims
lscen l17e
mkro t1 t2; lkind t1 w10; mkpar 0 0; cap 4 "$NOW" "$BUDGET"
leg begin --cwd "$F"; other w10
wrecw "$RO@2026-10-20T09:00:00+00:00@{\"mem_gb\": 10, \"cores\": 2}" "other@2026-10-20T09:30:00+00:00@{\"mem_gb\": 10, \"cores\": 2}"
leg next; ok "$(q 'd["action"]')" claim "L17e(a): 10 GB claims: the chain waiting longer claims, the other's session behind it"
wrecw "$RO@2026-10-20T09:30:00+00:00@{\"mem_gb\": 10, \"cores\": 2}" "other@2026-10-20T09:00:00+00:00@{\"mem_gb\": 10, \"cores\": 2}"
leg next
ok "$(q 'd["action"]')|$(q 'd["why"]')" "wait|trickle: 2 tasks on this Mac hold 6/12 GB and 4/16 cores: memory short for [[t1]] (7 GB, 0 cores beyond its session), 1 kept for [[other]]" \
  "L17e(a): … records swapped, the roles swap: this chain waits, room kept for [[other]]"
other w10 in_progress leg-1 '"weight": {"mem_gb": 10, "cores": 2}'
wrecw "$RO@2026-10-20T09:00:00+00:00@{\"mem_gb\": 10, \"cores\": 2}"
leg next
ok "$(q 'd["action"]')|$(q 'd["why"]')" "wait|trickle: 2 tasks on this Mac hold 13/12 GB and 4/16 cores: memory short for [[t1]] (7 GB, 0 cores beyond its session)" \
  "L17e(a): once [[other]] has claimed (10 GB in progress), this chain still waits"
sed -i.bak 's/^scope: w10$/scope: w15/' "$T/t1.md"; rm -f "$T/t1.md.bak"; other w15
wrecw "$RO@2026-10-20T09:00:00+00:00@{\"mem_gb\": 15, \"cores\": 2}" "other@2026-10-20T09:30:00+00:00@{\"mem_gb\": 15, \"cores\": 2}"
leg next; ok "$(q 'd["action"]')" claim "L17e(b): 15 GB claims: the chain waiting longer claims alone (one task always fits in its turn)"
wrecw "$RO@2026-10-20T09:30:00+00:00@{\"mem_gb\": 15, \"cores\": 2}" "other@2026-10-20T09:00:00+00:00@{\"mem_gb\": 15, \"cores\": 2}"
leg next; ok "$(q 'd["action"]')|$(q 'd["kind"]')" "wait|capacity" "L17e(b): … records swapped, this chain waits"
# L17f/g: a 15 GB claim with a parallel lead waiting behind it goes in alone; while it runs the lead is held, and once
# it is done its idle session weighs the built-in, so the lead starts
lscen l17f
mkro t1 t2; lkind t1 w15; mkpar 0 2; cap 4 "$NOW" "$BUDGET"
leg begin --cwd "$F"
wrecw "$RO@2026-10-20T09:00:00+00:00@{\"mem_gb\": 15, \"cores\": 2}" "par@2026-10-20T09:30:00+00:00"
leg claim --task t1; ok "$rc|$(fm t1 owner)" "0|leg-1" "L17f: a 15 GB claim with a parallel lead behind it is admitted alone"
par
ok "$(pq 'd["trickle"]["capacity"]["weight"]["elsewhere"]')" "{\"$RO\":{\"cores\":2.0,\"mem_gb\":15.0}}" "L17f: … and the lead counts the chain at 15 GB"
ok "$(pq 'd["hold"][0]["reason"]')" '"trickle: 1 task on this Mac holds 15/12 GB and 2/16 cores: memory short for [[q1]] (3 GB, 2 cores)"' \
  "L17g: while the claim runs, the lead's q1 waits on memory"
leg done --task t1 --verify none 2>/dev/null
ok "$(fm t1 status)|$(LEASEW)" 'done|{"cores":2.0,"mem_gb":15.0}' "L17g: (t1 done; the lease still fresh, its weight still 15)"
par
ok "$(pq 'd["trickle"]["capacity"]["weight"]["elsewhere"]')|$(pq 'd["start"]')" "{\"$RO\":{\"cores\":2.0,\"mem_gb\":3.0}}|[\"q1\",\"q2\"]" \
  "L17g: … the idle session weighs the built-in, never its last claim: the lead starts q1 and q2"

# ════ L13g-j: the suite's runningWeight (p53-4: record-only) ════════════════════════════════════════════════════════
lscen l13w
mkro t1 t2; mkpar 1 0; cap 2
leg begin --cwd "$F"; leg claim --task t1; ok "$rc|$(fm t1 owner)" "0|leg-1" "L13g: (the Leg claims t1)"
mkdir -p "$THREAD_EVENTS_DIR"
printf '{"kind": "slot-taken", "rollout": "par", "task": "p2", "cap": {"away": false, "n": 2, "file": "missing", "weight": {"mem_gb": 4, "cores": 1}}}\n' >> "$THREAD_EVENTS_DIR/par.jsonl"
# suitew <by> [task]: one suite-started line for par; prints `running|runningWeight` (<none> when absent)
suitew() { python3 -B - "$RR" "$T" "$1" "${2:-}" <<'PY2'
import importlib.util, json, os, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
rr.suite_started("par", sys.argv[4] or None, rr.new_suite_id(), sys.argv[3], "agent", {"sha": "a" * 40}, tasks_dir=sys.argv[2])
d = json.loads(open(os.path.join(os.environ["THREAD_EVENTS_DIR"], "par.jsonl")).read().splitlines()[-1])
rw = d.get("runningWeight")
print(f'{d.get("running", "<none>")}|{json.dumps(rw, separators=(",", ":"), sort_keys=True) if rw else "<none>"}')
PY2
}
cap 2 "$(ago 0)" "$BUDGET"; setlease "$(ago 0)" '"weight": {"mem_gb": 5, "cores": 2}'
ok "$(suitew integration p2)" '2|{"cores":5.0,"mem_gb":12.0}' "L13g: an integration suite adds its task's slot-taken Weight (4 GB) to p1's 3 and the Leg's 5"
ok "$(suitew race p2)" '2|{"cores":5.0,"mem_gb":12.0}' "L13h: a race suite the same"
ok "$(suitew completion)" '2|{"cores":6.0,"mem_gb":11.0}' "L13i: a completion suite adds the built-in"
ok "$(suitew task p1)" '2|{"cores":4.0,"mem_gb":8.0}' "L13j: a task suite adds nothing: its Slot already counts it"
cap 2 "$(ago 0)"
ok "$(suitew integration p2)" '2|<none>' "L13j: with no budget, no runningWeight"

echo
[ "$fail" -eq 0 ] && echo "leg-capacity.test.sh: ALL PASS" || echo "leg-capacity.test.sh: FAILED"
exit "$fail"
