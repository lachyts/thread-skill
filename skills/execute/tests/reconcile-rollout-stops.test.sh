#!/usr/bin/env bash
# p29-10 (ADR 0051): the Run record's stops and resumes. reconcile-rollout.py record-entry, the lead's loop entry, writes
# every stop the record does not hold yet and one lead-entry; step-boundary.py begin and the Stop-hook driver write the
# live stops; `next` writes a sleep no entry follows. The stop model is run_record.py's docstring. Each case builds its
# own rollout's record (run_record.py emit with --ts for the past), and THREAD_MACHINE_TIMES stands in for the Mac's
# kern.boottime, kern.waketime and pmset log, so nothing reads this machine's history.
#   E1 a first entry   E2 a heartbeat's plain entry   E3 a room stop and its resume   E3b --cause with nothing open
#   E3c a line stamped at its call's end (p29-12) is the lead's sign of life at its reconciledAt   E4 a session change: dead-lead
#   E4b (p46-2) a role-call is no sign of life   E5 a boot after the last live line: mac-restart   E5b a sleep with lines after it
#   E5c a sleep before the first live line   E5d two sleeps, in at order   E6 --cause owns a later boot   E7 a pause
#   owns a later boot   E7c an Engine catch-up's pause reads stop: catch-up (p54-14)   E7q a Stage quiet's reads stop:
#   quiet (p69-4)   E7b a boot before the pause is
#   written first   E8 an open halt, then a plain entry   E8b the
#   hook's halt after a boot: both stops   E8c a sleep inside a halt   E9 next's sleep, once   E9b next writes no sleep
#   with an open stop, a pause or no entry yet   E10 --dry-run   E10b an unwritable record   E11 the guard   E12 the
#   skips   E13 --by watchdog   E13b (p37-5) an open halt, then --by repair or --by watchdog: the halt owns the gap
#   E14 another session's entry, then the live lead's heartbeat: one dead-lead, never a
#   second   E14b a heartbeat in a session other than the last entry's infers no dead-lead   E15 (p28-4) record-entry
#   renews the lead's lease; --dry-run, a skip and the guard write none, and a lease it cannot write only warns
#   E16 (p57-4) a refused Login's run of 401, 402 or 403 lines in the lead's transcript: a login-refused stop; E16j-E16q
#   (p69-4) the real (status, error) pairs: an OAuth expiry's null status, a 429 rate_limit run's usage-limit, the relabel
#   of --cause usage-limit and dead-lead, and the errors that are never refusals
#   P1 sleep_spans on a pmset-shaped log, and machine_times' kern.sleeptime fallback.   P2 (p57-4) the Mac's sleep log.
# This suite reads the record, so it keeps its own THREAD_EVENTS_DIR and ignores THREAD_TEST_EVENTS_DIR.
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
unset $(git rev-parse --local-env-vars 2>/dev/null)

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
SB="$HERE/../scripts/step-boundary.py"
DRIVER="$HERE/../../../hooks/rollout-stop-driver.py"
RRPY="$HERE/../../_shared/scripts/run_record.py"
TMP="$(mktemp -d)"
TMP="$(cd "$TMP" && pwd -P)"
trap 'chmod -R u+w "$TMP" 2>/dev/null; rm -rf "$TMP"' EXIT
export HOME="$TMP/home"
V="$HOME/repos/obsidian/Work/Tasks"   # reconcile-rollout.py's DEFAULT_TASKS_DIR: the Stop hook resolves notes here
mkdir -p "$V"
unset CLAUDE_CODE_SESSION_ID CLAUDE_CONFIG_DIR
EV="$TMP/events"
export THREAD_EVENTS_DIR="$EV"
export THREAD_NOTE_LOCK_DIR="$TMP/note-locks"
export ROLLOUT_DRIVER_STATE_DIR="$TMP/driver"
export THREAD_MACHINE_TIMES='{}'
export THREAD_HEAT_LEVEL=0   # `next` reads the Heat hold's level: pinned at nominal, never this Mac's heat
S='{"parallel_ceiling":2}'

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) ok y y "$3";; *) ok "$1" "*$2*" "$3";; esac; }

mkro() {  # mkro <stem> [frontmatter lines...]: a parallel rollout note in $V
  local s=$1; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 2\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\n## Queue\n\n'; } > "$V/$s.md"
}
em() {  # em <ro> <kind> <task|-> <json> <ts>: one past line, through the one writer
  if [ "$3" = - ]; then python3 "$RRPY" emit --rollout "$1" --kind "$2" --json "$4" --ts "$5"
  else python3 "$RRPY" emit --rollout "$1" --kind "$2" --task "$3" --json "$4" --ts "$5"; fi || { echo "FAIL - emit $2 refused"; fail=1; }
}
ent() { local ro=$1; shift; python3 "$SCRIPT" record-entry --rollout "$V/$ro.md" "$@"; }
q() {  # q <ro> <python expr over L, the record's lines>: its JSON
  python3 - "$EV/$1.jsonl" "$2" <<'PY'
import json, sys
try:
    L = [json.loads(x) for x in open(sys.argv[1]).read().splitlines() if x.strip()]
except FileNotFoundError:
    L = []
print(json.dumps(eval(sys.argv[2]), separators=(",", ":")))
PY
}
# the record as one token per line: kind, then cause or stop, inferred and at
seq() { q "$1" '[d["kind"] + ":" + str(d.get("cause") or d.get("stop") or "-") + (":inf" if d.get("inferred") else "") for d in L]'; }

echo "== E1. a first entry: one lead-entry, no stop"
mkro e1
out=$(ent e1 --by stage --session A --now 2026-10-26T10:00:00Z); rc=$?
ok "$rc" 0 "E1: exit 0"
ok "$out" "e1: lead-entry by=stage" "E1: one line naming what it wrote"
ok "$(q e1 '[[d["kind"], d["by"], d["session"], d.get("stop")] for d in L]')" '[["lead-entry","stage","A",null]]' "E1: one lead-entry, by and session, no stop"

echo "== E2. a heartbeat tick in the same session: a second plain lead-entry, always written"
ent e1 --by heartbeat --session A --now 2026-10-26T10:20:00Z >/dev/null
ok "$(seq e1)" '["lead-entry:-","lead-entry:-"]' "E2: two plain lead-entries"

echo "== E3. a room stop: begin writes the live stop with its calls; the Stage's resume closes it"
mkro e3
em e3 lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T09:00:00Z
em e3 slot-taken a "{\"settings\":$S}" 2026-10-26T09:01:00Z
em e3 run-bound a '{"runId":"wf_a1","journalDir":"/j","call":"task"}' 2026-10-26T09:01:05Z
em e3 slot-taken b "{\"settings\":$S}" 2026-10-26T09:02:00Z
em e3 run-bound b '{"runId":"wf_b1","journalDir":"/j","call":"revise"}' 2026-10-26T09:02:05Z
em e3 slot-taken c "{\"settings\":$S}" 2026-10-26T09:03:00Z
em e3 slot-freed c '{"outcome":"ready"}' 2026-10-26T09:04:00Z
out=$(printf '%s\n' "Login at its week's line; stopping at a step boundary: wf_a1 a (task), wf_b1 b (revise); lane: none" \
  | python3 "$SB" begin --rollout "$V/e3.md"); rc=$?
ok "$rc" 0 "E3: begin exits 0"
has "$out" "room stop: Login at its week's line" "E3: begin's line"
ok "$(q e3 '[d for d in L if d["kind"] == "stopped"][0]["calls"]')" '[{"task":"a","runId":"wf_a1","call":"task"},{"task":"b","runId":"wf_b1","call":"revise"}]' "E3: the stop names the two calls in flight, a freed Slot not"
ok "$(q e3 '[[d["cause"], d["inferred"], "at" in d, d["reason"][:24]] for d in L if d["kind"] == "stopped"]')" '[["usage-limit",false,false,"Login at its week'\''s line"]]' "E3: a live usage-limit stop with its reason"
out=$(ent e3 --by stage --cause usage-limit --session B); rc=$?
ok "$rc" 0 "E3: the resume's record-entry exits 0"
ok "$out" "e3: lead-entry by=stage stop=usage-limit" "E3: the open stop is the gap stop (--cause and the session change ignored)"
ok "$(seq e3 | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)[-2:]))')" '["stopped:usage-limit", "lead-entry:usage-limit"]' "E3: the stop and its resume, no second stopped"
ok "$(q e3 '[d["by"] for d in L if d["kind"] == "lead-entry"][-1]')" '"stage"' "E3: the resume names the restarter"
printf '%s\n' "again" | python3 "$SB" begin --rollout "$V/e3.md" >/dev/null
ok "$(q e3 'sum(d["kind"] == "stopped" for d in L)')" 1 "E3: begin while the room stop stands writes no second stop"

echo "== E3b. --cause usage-limit with nothing open: an inferred stop at the last live line, with its calls"
mkro e3b
em e3b lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T09:00:00Z
em e3b slot-taken a "{\"settings\":$S}" 2026-10-26T09:05:00Z
em e3b run-bound a '{"runId":"wf_a1","journalDir":"/j","call":"task"}' 2026-10-26T09:06:00Z
ent e3b --by stage --cause usage-limit --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e3b '[[d["kind"], d.get("cause") or d.get("stop"), d.get("inferred"), d.get("at"), d.get("calls")] for d in L[3:]]')" \
  '[["stopped","usage-limit",true,"2026-10-26T09:06:00.000Z",[{"task":"a","runId":"wf_a1","call":"task"}]],["lead-entry","usage-limit",null,null,null]]' \
  "E3b: stopped usage-limit inferred at L with its call, then the lead-entry"
ok "$(q e3b 'L[3]["ts"]')" '"2026-10-26T12:00:00.000Z"' "E3b: an inferred line's ts is its write time, never backdated"

echo "== E3c. a line stamped at its call's end (p29-12) is the lead's sign of life at its reconciledAt, its write"
mkro e3c
em e3c lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T09:00:00Z
em e3c slot-taken a "{\"settings\":$S}" 2026-10-26T09:05:00Z
em e3c run-bound a '{"runId":"wf_a1","journalDir":"/j","call":"task"}' 2026-10-26T09:06:00Z
em e3c slot-freed a '{"outcome":"ready","stamp":"call-end","reconciledAt":"2026-10-26T10:00:00.000Z"}' 2026-10-26T09:30:00Z
ent e3c --by stage --cause usage-limit --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e3c '[[d["cause"], d["at"], d["calls"]] for d in L if d["kind"] == "stopped"]')" \
  '[["usage-limit","2026-10-26T10:00:00.000Z",[]]]' \
  "E3c: the stop starts at the reconciledAt, never the call's end, and the freed Slot's call is not in flight"

echo "== E4. a new session after A's heartbeat, no Mac evidence: a dead lead found only at the resume"
mkro e4
ent e4 --by stage --session A --now 2026-10-26T10:00:00Z >/dev/null
ent e4 --by heartbeat --session A --now 2026-10-26T10:20:00Z >/dev/null
ent e4 --by stage --session B --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e4 '[[d["kind"], d.get("cause") or d.get("stop"), d.get("at")] for d in L[2:]]')" \
  '[["stopped","dead-lead","2026-10-26T10:20:00.000Z"],["lead-entry","dead-lead",null]]' "E4: dead-lead at A's last heartbeat, inferred"
ok "$(q e4 'L[2]["inferred"]')" true "E4: marked inferred"

echo "== E4b. (p46-2) a role-call folded after A's last heartbeat is no sign of life: the dead-lead stays at that heartbeat"
mkro e4b
ent e4b --by stage --session A --now 2026-10-26T10:00:00Z >/dev/null
ent e4b --by heartbeat --session A --now 2026-10-26T10:20:00Z >/dev/null
em e4b role-call a '{"runId":"wf_a1","startTime":1793000000000,"call":"task","role":"builder","model":"opus","effort":"high","dispatches":1,"outcome":"review"}' 2026-10-26T11:30:00Z
ent e4b --by stage --session B --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e4b '[[d["kind"], d.get("cause") or d.get("stop"), d.get("at")] for d in L[3:]]')" \
  '[["stopped","dead-lead","2026-10-26T10:20:00.000Z"],["lead-entry","dead-lead",null]]' "E4b: dead-lead at A's last heartbeat, never at the fold"

echo "== E5. a boot after the last live line: mac-restart with its boot, no dead-lead despite the session change"
mkro e5
em e5 lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e5 slot-taken a "{\"settings\":$S}" 2026-10-26T10:05:00Z
THREAD_MACHINE_TIMES='{"boot":"2026-10-26T11:00:00Z"}' ent e5 --by stage --session B --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e5 '[[d["kind"], d.get("cause") or d.get("stop"), d.get("at"), d.get("boot"), d.get("calls")] for d in L[2:]]')" \
  '[["stopped","mac-restart","2026-10-26T10:05:00.000Z","2026-10-26T11:00:00.000Z",[{"task":"a"}]],["lead-entry","mac-restart",null,null,null]]' \
  "E5: mac-restart at the last live line, its boot named, the Slot's call"
THREAD_MACHINE_TIMES='{"boot":"2026-10-26T11:00:00Z"}' ent e5 --by heartbeat --session B --now 2026-10-26T12:20:00Z >/dev/null
ok "$(seq e5 | python3 -c 'import json,sys; print(json.load(sys.stdin)[-1])')" "lead-entry:-" "E5: the same boot again is named: a plain entry"

echo "== E5b. a sleep with lines after its wake: the sleep is found, the entry resumes nothing"
mkro e5b
em e5b lead-entry - '{"by":"heartbeat","session":"A"}' 2026-10-26T10:00:00Z
em e5b suite-started a '{"suite":"s-0123456789abcdef","by":"task","runner":"agent","sha":"abc","dirty":false}' 2026-10-26T11:40:00Z
em e5b run-bound a '{"runId":"wf_a1","journalDir":"/j","call":"task"}' 2026-10-26T11:41:00Z
THREAD_MACHINE_TIMES='{"sleeps":[["2026-10-26T10:30:00Z","2026-10-26T11:30:00Z"]]}' ent e5b --by heartbeat --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e5b '[[d["kind"], d.get("cause") or d.get("stop"), d.get("at"), d.get("wake")] for d in L[3:]]')" \
  '[["stopped","mac-sleep","2026-10-26T10:30:00.000Z","2026-10-26T11:30:00.000Z"],["lead-entry",null,null,null]]' \
  "E5b: mac-sleep at S with its wake W; the lead-entry carries no stop"

echo "== E5c. a sleep before the record's first live line is not this rollout's"
mkro e5c
em e5c slot-taken a "{\"settings\":$S}" 2026-10-26T10:00:00Z
THREAD_MACHINE_TIMES='{"sleeps":[["2026-10-26T08:00:00Z","2026-10-26T09:00:00Z"]]}' ent e5c --by lachy --now 2026-10-26T12:00:00Z >/dev/null
ok "$(seq e5c)" '["slot-taken:-","lead-entry:-"]' "E5c: no stop"

echo "== E5d. two sleeps since the last entry: two mac-sleep lines, in at order"
mkro e5d
em e5d lead-entry - '{"by":"stage"}' 2026-10-26T10:00:00Z
THREAD_MACHINE_TIMES='{"sleeps":[["2026-10-26T11:00:00Z","2026-10-26T11:30:00Z"],["2026-10-26T10:15:00Z","2026-10-26T10:45:00Z"]]}' \
  ent e5d --by heartbeat --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e5d '[d.get("at") for d in L[1:]]')" '["2026-10-26T10:15:00.000Z","2026-10-26T11:00:00.000Z",null]' "E5d: both sleeps, earliest first, then the entry"

echo "== E6. --cause names the gap stop; a boot after its start is inside it, so not written"
mkro e6
em e6 lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
THREAD_MACHINE_TIMES='{"boot":"2026-10-26T11:00:00Z"}' ent e6 --by stage --cause dead-lead --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(seq e6)" '["lead-entry:-","stopped:dead-lead:inf","lead-entry:dead-lead"]' "E6: dead-lead only"

echo "== E7. a hard pause stands and a boot follows it: the pause owns the gap"
mkro e7 "paused: 2026-10-26T10:30+00:00"
em e7 lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e7 paused - '{"mode":"hard"}' 2026-10-26T10:30:00Z
THREAD_MACHINE_TIMES='{"boot":"2026-10-26T11:00:00Z"}' ent e7 --by lachy --session B --now 2026-10-26T12:00:00Z >/dev/null
ok "$(seq e7)" '["lead-entry:-","paused:-","lead-entry:pause"]' "E7: lead-entry stop: pause, no stopped line, no dead-lead"

echo "== E7c. an Engine catch-up's pause (p54-14): its gap stop is catch-up, by the note's paused_for or the record's mode"
mkro e7c "paused: 2026-10-26T10:30+00:00" "paused_for: catch-up"
em e7c lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e7c paused - '{"mode":"catch-up"}' 2026-10-26T10:30:00Z
ent e7c --by catch-up --session A --now 2026-10-26T10:40:00Z >/dev/null
ok "$(q e7c '[[d.get("by"), d.get("stop")] for d in L[2:]]')" '[["catch-up","catch-up"]]' "E7c: --by catch-up under paused_for: catch-up → stop: catch-up"
mkro e7d
em e7d lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e7d paused - '{"mode":"catch-up"}' 2026-10-26T10:30:00Z
ent e7d --by lachy --session A --now 2026-10-26T10:40:00Z >/dev/null
ok "$(q e7d '[[d.get("by"), d.get("stop")] for d in L[2:]]')" '[["lachy","catch-up"]]' "E7c: … the record's open paused line of mode catch-up alone → stop: catch-up (E7 his: pause)"

echo "== E7q. (p69-4) a Stage quiet's pause: its gap stop is quiet, by the flag and the open line of mode quiet"
mkro e7q "paused: 2026-10-26T10:30+00:00" "paused_for: quiet"
em e7q lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e7q paused - '{"mode":"quiet"}' 2026-10-26T10:30:00Z
ent e7q --by stage --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(seq e7q)" '["lead-entry:-","paused:-","lead-entry:quiet"]' "E7q: under the quiet's flag and its open line: stop=quiet, no stopped line"

echo "== E7b. a boot after the last entry and before the pause's start is written first"
mkro e7b "paused: 2026-10-26T10:30+00:00"
em e7b lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e7b slot-taken a "{\"settings\":$S}" 2026-10-26T10:05:00Z
THREAD_MACHINE_TIMES='{"boot":"2026-10-26T10:20:00Z"}' ent e7b --by lachy --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e7b '[[d["kind"], d.get("cause") or d.get("stop"), d.get("at"), d.get("boot")] for d in L[2:]]')" \
  '[["stopped","mac-restart","2026-10-26T10:05:00.000Z","2026-10-26T10:20:00.000Z"],["lead-entry","pause",null,null]]' "E7b: mac-restart at L_B, then the pause's entry"

echo "== E8. an open halt: the entry resumes it; a re-run is a plain entry"
mkro e8
em e8 lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e8 stopped - '{"cause":"halt","inferred":false,"calls":[],"reason":"RACE undecided"}' 2026-10-26T10:30:00Z
ent e8 --by lachy --session A --now 2026-10-26T12:00:00Z >/dev/null
ent e8 --by heartbeat --session A --now 2026-10-26T12:20:00Z >/dev/null
ok "$(seq e8)" '["lead-entry:-","stopped:halt","lead-entry:halt","lead-entry:-"]' "E8: stop: halt, then a plain lead-entry"

echo "== E8b. a boot, then the hook's halt (an open live stop), then the entry: both stops"
mkro e8b
em e8b lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e8b slot-taken a "{\"settings\":$S}" 2026-10-26T10:05:00Z
printf '%s' '{"session_id":"s1","last_assistant_message":"done.\nROLLOUT-STATUS: e8b merged=0/2 running=1 state=halted reason=\"engine snapshot unusable\""}' \
  | python3 "$DRIVER" >"$TMP/e8b.out"; rc=$?
ok "$rc|$(cat "$TMP/e8b.out")" "0|" "E8b: the hook exits 0 and prints nothing on halted"
ok "$(q e8b '[[d["cause"], d["inferred"], d["reason"], d["calls"]] for d in L if d["kind"] == "stopped"]')" '[["halt",false,"engine snapshot unusable",[{"task":"a"}]]]' "E8b: the hook's halt, live, with its reason and calls"
THREAD_MACHINE_TIMES='{"boot":"2026-10-26T10:30:00Z"}' ent e8b --by lachy --session A >/dev/null
ok "$(seq e8b)" '["lead-entry:-","slot-taken:-","stopped:halt","stopped:mac-restart:inf","lead-entry:halt"]' "E8b: the halt masks nothing: the restart is written, then the entry resumes the halt"
ok "$(q e8b '[[d.get("at"), d.get("boot")] for d in L if d.get("cause") == "mac-restart"]')" '[["2026-10-26T10:05:00.000Z","2026-10-26T10:30:00.000Z"]]' "E8b: the restart at L_B, before its boot"
ok "$(q e8b 'min(d["ts"] for d in L if d.get("cause") == "halt") > [d["at"] for d in L if d.get("cause") == "mac-restart"][0]')" true "E8b: the restart's at is before the halt's ts"

echo "== E8c. a sleep after a halt began is inside the halt"
mkro e8c
em e8c lead-entry - '{"by":"stage"}' 2026-10-26T10:00:00Z
em e8c stopped - '{"cause":"halt","inferred":false,"calls":[]}' 2026-10-26T10:30:00Z
THREAD_MACHINE_TIMES='{"sleeps":[["2026-10-26T11:00:00Z","2026-10-26T11:30:00Z"]]}' ent e8c --by lachy --now 2026-10-26T12:00:00Z >/dev/null
ok "$(seq e8c)" '["lead-entry:-","stopped:halt","lead-entry:halt"]' "E8c: no mac-sleep"

echo "== E9. next writes a sleep no entry follows, once"
mkro e9
em e9 lead-entry - '{"by":"stage"}' 2026-10-26T10:00:00Z
em e9 suite-started a '{"suite":"s-0123456789abcdef","by":"task","runner":"agent","sha":"abc","dirty":false}' 2026-10-26T11:40:00Z
nx() { python3 "$SCRIPT" next --rollout "$V/$1.md" --tasks-dir "$V" --running "" --now 2026-10-26T12:00:00Z >/dev/null 2>&1; }
export THREAD_MACHINE_TIMES='{"sleeps":[["2026-10-26T10:30:00Z","2026-10-26T11:30:00Z"]]}'
nx e9
ok "$(q e9 '[[d.get("cause"), d.get("at"), d.get("wake"), d.get("calls")] for d in L if d["kind"] == "stopped"]')" '[["mac-sleep","2026-10-26T10:30:00.000Z","2026-10-26T11:30:00.000Z",[]]]' "E9: next writes the mac-sleep"
nx e9
ent e9 --by heartbeat --now 2026-10-26T12:20:00Z >/dev/null
ok "$(q e9 'sum(d["kind"] == "stopped" for d in L)')" 1 "E9: a second next and the next entry write no second one"
ok "$(q e9 '[d.get("stop") for d in L if d["kind"] == "lead-entry"]')" '[null,null]' "E9: next writes no lead-entry; the entry resumes nothing"

echo "== E9b. next writes no sleep with an open stop, a pause standing, or no lead-entry yet"
mkro e9b1
em e9b1 lead-entry - '{"by":"stage"}' 2026-10-26T10:00:00Z
em e9b1 stopped - '{"cause":"halt","inferred":false,"calls":[]}' 2026-10-26T10:10:00Z
mkro e9b2 "paused: 2026-10-26T10:10+00:00"
em e9b2 lead-entry - '{"by":"stage"}' 2026-10-26T10:00:00Z
mkro e9b3
em e9b3 slot-taken a "{\"settings\":$S}" 2026-10-26T10:00:00Z
for r in e9b1 e9b2 e9b3; do nx "$r"; done
ok "$(for r in e9b1 e9b2 e9b3; do q $r 'sum(d.get("cause") == "mac-sleep" for d in L)'; done | tr '\n' ' ')" "0 0 0 " "E9b: none of the three"
export THREAD_MACHINE_TIMES='{}'

echo "== E10. --dry-run writes nothing"
mkro e10
em e10 lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
out=$(THREAD_MACHINE_TIMES='{"boot":"2026-10-26T11:00:00Z"}' ent e10 --by stage --session B --now 2026-10-26T12:00:00Z --dry-run)
ok "$out" "e10: stopped mac-restart (inferred, at 2026-10-26T10:00:00.000Z); lead-entry by=stage stop=mac-restart (dry-run)" "E10: it says what it would write"
ok "$(seq e10)" '["lead-entry:-"]' "E10: nothing written"

echo "== E10b. an unwritable record: exit 0 with a warning"
if [ "$(id -u)" != 0 ]; then
  mkro e10b
  em e10b lead-entry - '{"by":"stage"}' 2026-10-26T10:00:00Z
  chmod 555 "$EV"; chmod 444 "$EV/e10b.jsonl"
  out=$(ent e10b --by heartbeat --now 2026-10-26T12:00:00Z 2>"$TMP/e10b.err"); rc=$?
  chmod 755 "$EV"; chmod 644 "$EV/e10b.jsonl"
  ok "$rc" 0 "E10b: exit 0"
  has "$(cat "$TMP/e10b.err")" "run_record: warning: cannot write" "E10b: run_record's warning"
  ok "$(seq e10b)" '["lead-entry:-"]' "E10b: nothing written"
  out=$(THREAD_EVENTS_DIR="$V/e1.md/events" ent e1 --by heartbeat --now 2026-10-26T12:00:00Z 2>"$TMP/e10c.err"); rc=$?
  ok "$rc" 0 "E10b: an unreadable record (the dir under a file): exit 0"
  has "$(cat "$TMP/e10c.err")" "cannot be read; nothing recorded" "E10b: … with its warning"
else
  echo "ok   - E10b: skipped as root"
fi

echo "== E11. the Engine snapshot guard: a stamped rollout from another root"
mkro e11 'engine_snapshot: "/nonexistent/plug-snapshots/000000000000"' "engine_sha: $(printf '0%.0s' $(seq 40))"
out=$(ent e11 --by stage --now 2026-10-26T12:00:00Z 2>&1); rc=$?
ok "$rc" 2 "E11: exit 2"
has "$out" "engine-snapshot: " "E11: the guard's line"
ok "$(seq e11)" '[]' "E11: nothing written"

echo "== E12. a serial, superseded or done note: [skip], nothing written"
mkro e12a "shape: serial"; mkro e12b 'superseded_by: "[[e1]]"'; mkro e12c; sed -i.bak 's/^status: open/status: done/' "$V/e12c.md"; rm -f "$V/e12c.md.bak"
for r in e12a e12b e12c; do
  out=$(ent $r --by stage --now 2026-10-26T12:00:00Z); rc=$?
  ok "$rc" 0 "E12: $r exits 0"
  has "$out" "[skip] $r: " "E12: $r says [skip]"
  ok "$(seq $r)" '[]' "E12: $r: nothing written"
done
ok "$(ent nope --by stage 2>&1; echo "rc=$?")" "ERROR: record-entry: rollout note not found at $V/nope.md
rc=1" "E12: no note: exit 1, an ERROR line"
ok "$(ent e1 --by cron 2>/dev/null; echo $?)" 2 "E12: a bad --by is a usage error"

echo "== E13. --by watchdog, the same session, no evidence: a Watchdog recovery at L"
mkro e13
em e13 lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e13 lane-taken t '{}' 2026-10-26T10:10:00Z
ent e13 --by watchdog --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(q e13 '[[d["kind"], d.get("cause") or d.get("stop"), d.get("at")] for d in L[2:]]')" '[["stopped","watchdog","2026-10-26T10:10:00.000Z"],["lead-entry","watchdog",null]]' "E13: watchdog at L, then its resume"

echo "== E13b. (p37-5) an Upkeep repair's hand-off: an open halt, then --by repair closes it with one lead-entry"
mkro e13b
em e13b lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e13b stopped - '{"cause":"halt","inferred":false,"calls":[],"reason":"ladder file refused"}' 2026-10-26T10:30:00Z
out=$(ent e13b --by repair --session A --now 2026-10-26T12:00:00Z); rc=$?
ok "$rc" 0 "E13b: exit 0"
ok "$out" "e13b: lead-entry by=repair stop=halt" "E13b: one line naming the halt it closes"
ok "$(seq e13b)" '["lead-entry:-","stopped:halt","lead-entry:halt"]' "E13b: the halt, then one lead-entry, no second stop"
ok "$(q e13b 'L[-1]["by"]')" '"repair"' "E13b: the entry names repair"
mkro e13w
em e13w lead-entry - '{"by":"stage","session":"A"}' 2026-10-26T10:00:00Z
em e13w lane-taken t '{}' 2026-10-26T10:10:00Z
em e13w stopped - '{"cause":"halt","inferred":false,"calls":[]}' 2026-10-26T10:30:00Z
ent e13w --by watchdog --session A --now 2026-10-26T12:00:00Z >/dev/null
ok "$(seq e13w)" '["lead-entry:-","lane-taken:-","stopped:halt","lead-entry:halt"]' "E13b: a Watchdog recovery's repair on an open halt: stop: halt, no watchdog stop"
ok "$(q e13w 'L[-1]["by"]')" '"watchdog"' "E13b: that entry names watchdog"

echo "== E14. another session's entry while lead A lives, then A's heartbeat tick: the tick infers no second dead-lead"
mkro e14
ent e14 --by stage --session A --now 2026-10-26T10:00:00Z >/dev/null
ent e14 --by lachy --session B --now 2026-10-26T10:30:00Z >/dev/null
ent e14 --by heartbeat --session A --now 2026-10-26T10:40:00Z >/dev/null
ent e14 --by heartbeat --session A --now 2026-10-26T11:00:00Z >/dev/null
ok "$(seq e14)" '["lead-entry:-","stopped:dead-lead:inf","lead-entry:dead-lead","lead-entry:-","lead-entry:-"]' \
  "E14: B's entry infers its dead-lead (by lachy); A's ticks after it are plain entries"
ok "$(q e14 '[d.get("session") for d in L if d["kind"] == "lead-entry"]')" '["A","B","A","A"]' "E14: each entry names its own session"

echo "== E14b. a heartbeat in a session other than the last entry's: a plain entry, the other stops still inferred"
mkro e14b
ent e14b --by stage --session A --now 2026-10-26T10:00:00Z >/dev/null
out=$(ent e14b --by heartbeat --session B --now 2026-10-26T10:20:00Z)
ok "$out" "e14b: lead-entry by=heartbeat" "E14b: no dead-lead from the session change"
THREAD_MACHINE_TIMES='{"boot":"2026-10-26T10:30:00Z"}' ent e14b --by heartbeat --session A --now 2026-10-26T10:40:00Z >/dev/null
ok "$(seq e14b)" '["lead-entry:-","lead-entry:-","stopped:mac-restart:inf","lead-entry:mac-restart"]' "E14b: a heartbeat still infers a Mac restart"

echo "== E15. record-entry renews the lead's lease (p28-4); --dry-run, a skip and the guard write none"
LD="$HOME/.config/thread/leases"   # under this suite's own HOME
leased() { python3 -c 'import json,sys
try:
    d = json.load(open(sys.argv[1]))
except FileNotFoundError:
    print("none"); sys.exit(0)
print(json.dumps([d["rollout"], d["written_at"], d["by"]], separators=(",", ":")))' "$LD/$1.json"; }
mkro e15
out=$(ent e15 --by stage --now 2026-10-26T12:00:00Z); rc=$?
ok "$rc" 0 "E15: exit 0"
ok "$out" "e15: lead-entry by=stage" "E15: stdout still names only what the record got"
ok "$(leased e15)" '["e15","2026-10-26T12:00:00Z","entry"]' "E15: the lease is written at --now, by entry"
THREAD_EVENTS_DIR="$V/e15.md/events" ent e15 --by heartbeat --now 2026-10-26T12:20:00Z >/dev/null 2>&1; rc=$?
ok "$rc/$(leased e15)" '0/["e15","2026-10-26T12:20:00Z","entry"]' "E15: a Run record it cannot read still renews the lease (written first)"
mkro e15b
ent e15b --by stage --now 2026-10-26T12:00:00Z --dry-run >/dev/null
ok "$(leased e15b)" none "E15: --dry-run writes no lease"
for r in e12a e12b e12c; do ok "$(leased $r)" none "E15: the skipped $r has no lease"; done
ok "$(leased e11)" none "E15: the guarded e11 has no lease"
rm -rf "$LD"; : > "$LD"
mkro e15c
out=$(ent e15c --by stage --now 2026-10-26T12:00:00Z 2>"$TMP/e15.err"); rc=$?
rm -f "$LD"; mkdir -p "$LD"
ok "$rc" 0 "E15: a lease it cannot write (a file at the leases dir): exit 0"
ok "$(wc -l < "$TMP/e15.err" | tr -d ' ')" 1 "E15: … with exactly one stderr line"
has "$(cat "$TMP/e15.err")" "lease: warning: cannot write ~/.config/thread/leases/e15c.json: " "E15: … the lease's warning"
ok "$out" "e15c: lead-entry by=stage" "E15: … and the entry is still written"
ok "$(seq e15c)" '["lead-entry:-"]' "E15: … in the record"

echo "== E16. (p57-4) a refused Login: a run of refusals in the lead's transcript is a login-refused stop"
CFG="$TMP/cfg"   # each case's CLAUDE_CONFIG_DIR: its transcripts under projects/<dir>/<session>.jsonl
REFUSAL="Claude Code can't use your Claude subscription, usually because a payment is past due · Pay or renew"
tr16() {  # tr16 <dir> <session> <status|null> <error> <ts>...: API error lines in that session's transcript, one per ts,
  # each the real (status, error) pair this Mac's transcripts hold; the text is $TR16_TEXT, else $REFUSAL
  python3 - "$CFG/projects/$1/$2.jsonl" "$3" "$4" "${TR16_TEXT:-$REFUSAL}" "${@:5}" <<'PY'
import json, os, sys
path, status, error, text, stamps = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5:]
status = None if status == "null" else int(status)
os.makedirs(os.path.dirname(path), exist_ok=True)
with open(path, "a") as f:
    f.write(json.dumps({"type": "user", "timestamp": stamps[0], "message": {"content": "isApiErrorMessage quoted"}}) + "\n")
    for ts in stamps:
        f.write(json.dumps({"type": "assistant", "isApiErrorMessage": True, "apiErrorStatus": status, "isSidechain": False,
                            "error": error, "timestamp": ts,
                            "message": {"role": "assistant", "content": [{"type": "text", "text": text}]}}) + "\n")
PY
}
base16() {  # base16 <ro> <session>: lead <session> enters at 05:40Z and takes a's Slot at 05:45Z
  mkro "$1"
  em "$1" lead-entry - "{\"by\":\"stage\",\"session\":\"$2\"}" 2026-11-07T05:40:00Z
  em "$1" slot-taken a "{\"settings\":$S}" 2026-11-07T05:45:00Z
  em "$1" run-bound a '{"runId":"wf_a1","journalDir":"/j","call":"task"}' 2026-11-07T05:45:05Z
}
ent16() { CLAUDE_CONFIG_DIR="$CFG" ent "$@"; }
stop16() { q "$1" '[[d["cause"], d["inferred"], d["at"], d.get("reason", "")[:40], d["calls"]] for d in L if d["kind"] == "stopped"]'; }
# (a) the 2026-11-07 shape: the lead's every tick refused from 05:57Z to 22:23Z, then an entry at 22:33Z
for by in stage heartbeat; do
  base16 "e16a-$by" "S16a-$by"
  tr16 x "S16a-$by" 403 oauth_org_not_allowed 2026-11-07T05:57:12.000Z 2026-11-07T06:17:12.000Z 2026-11-07T14:00:00.000Z 2026-11-07T22:23:00.000Z
  out=$(ent16 "e16a-$by" --by "$by" --session "S16a-$by" --now 2026-11-07T22:33:00Z)
  ok "$out" "e16a-$by: stopped login-refused (inferred, at 2026-11-07T05:57:12.000Z); lead-entry by=$by stop=login-refused" \
    "E16a: --by $by: a login-refused stop at the first refusal, then its resume"
  ok "$(stop16 "e16a-$by")" "[[\"login-refused\",true,\"2026-11-07T05:57:12.000Z\",\"Claude Code can't use your Claude subscr\",[{\"task\":\"a\",\"runId\":\"wf_a1\",\"call\":\"task\"}]]]" \
    "E16a: --by $by: inferred, its text as reason, the call in flight at it"
done
# (b) the boundary: one refusal, or two 14 min 59 s apart, is no stop; 15 min 00 s and 20 min 00.08 s are
for c in "one 2026-11-07T06:00:00.000Z" "short 2026-11-07T06:00:00.000Z 2026-11-07T06:14:59.000Z" \
         "exact 2026-11-07T06:00:00.000Z 2026-11-07T06:15:00.000Z" "long 2026-11-07T06:00:00.000Z 2026-11-07T06:20:00.080Z"; do
  set -- $c; name=$1; shift
  base16 "e16b-$name" "S16b-$name"; tr16 x "S16b-$name" 403 oauth_org_not_allowed "$@"
  ent16 "e16b-$name" --by heartbeat --session "S16b-$name" --now 2026-11-07T07:00:00Z >/dev/null
done
ok "$(seq e16b-one)/$(seq e16b-short)" '["lead-entry:-","slot-taken:-","run-bound:-","lead-entry:-"]/["lead-entry:-","slot-taken:-","run-bound:-","lead-entry:-"]' \
  "E16b: one refusal, or a run under 15 minutes: a plain entry"
tail2() { seq "$1" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)[-2:]))'; }
ok "$(tail2 e16b-exact)/$(tail2 e16b-long)" '["stopped:login-refused:inf", "lead-entry:login-refused"]/["stopped:login-refused:inf", "lead-entry:login-refused"]' \
  "E16b: a run of exactly 15 minutes, or 20 min 00.08 s: inferred"
# (c) a 529 server_error is an outage, never a refusal (p69-4: a 429 is a limit refusal now, E16l)
base16 e16c-529 S16c-529; tr16 x S16c-529 529 server_error 2026-11-07T06:00:00.000Z 2026-11-07T06:40:00.000Z
ok "$(ent16 e16c-529 --by heartbeat --session S16c-529 --now 2026-11-07T07:00:00Z)" "e16c-529: lead-entry by=heartbeat" "E16c: status 529 server_error: a plain entry"
# (d) refusals before the last lead-entry are another entry's
base16 e16d S16d; tr16 x S16d 403 oauth_org_not_allowed 2026-11-07T05:00:00.000Z 2026-11-07T05:30:00.000Z
ok "$(ent16 e16d --by heartbeat --session S16d --now 2026-11-07T07:00:00Z)" "e16d: lead-entry by=heartbeat" "E16d: refusals before the last lead-entry: a plain entry"
# (e) a live line inside the run: the stop starts at the first refusal after it
base16 e16e S16e; em e16e slot-freed a '{"outcome":"ready"}' 2026-11-07T06:30:00Z
tr16 x S16e 403 oauth_org_not_allowed 2026-11-07T06:00:00.000Z 2026-11-07T06:20:00.000Z 2026-11-07T06:40:00.000Z 2026-11-07T07:00:00.000Z
ent16 e16e --by heartbeat --session S16e --now 2026-11-07T07:30:00Z >/dev/null
ok "$(q e16e '[d["at"] for d in L if d["kind"] == "stopped"]')" '["2026-11-07T06:40:00.000Z"]' "E16e: at is the first refusal after the live line"
# (f) a new session entering while the old session's transcript holds the run: login-refused, never dead-lead
base16 e16f S16f; tr16 x S16f 403 oauth_org_not_allowed 2026-11-07T06:00:00.000Z 2026-11-07T06:40:00.000Z
ok "$(ent16 e16f --by stage --session S16f-new --now 2026-11-07T07:00:00Z)" "e16f: stopped login-refused (inferred, at 2026-11-07T06:00:00.000Z); lead-entry by=stage stop=login-refused" \
  "E16f: the old session's refusals, a new session's entry: login-refused, not dead-lead"
# (h) the same session id under two project dirs: no one transcript, no inference
base16 e16h S16h; tr16 x S16h 403 oauth_org_not_allowed 2026-11-07T06:00:00.000Z 2026-11-07T06:40:00.000Z; tr16 y S16h 403 oauth_org_not_allowed 2026-11-07T06:00:00.000Z 2026-11-07T06:40:00.000Z
ok "$(ent16 e16h --by heartbeat --session S16h --now 2026-11-07T07:00:00Z)" "e16h: lead-entry by=heartbeat" "E16h: a session matched twice: a plain entry"
# (i) a session id _session_ok refuses is never put in a glob: the files the unchecked globs would match are not read.
# Its own config dir with one project dir, so each unchecked glob would match exactly one file and infer the stop
CFG16="$CFG"; CFG="$TMP/cfg-i"
for sid in '../x' 'a*b'; do
  base16 "e16i-$([ "$sid" = 'a*b' ] && echo star || echo dots)" "$sid"
done
tr16 . x 403 oauth_org_not_allowed 2026-11-07T06:00:00.000Z 2026-11-07T06:40:00.000Z      # projects/x.jsonl: what projects/z/../x.jsonl is
tr16 z aZZb 403 oauth_org_not_allowed 2026-11-07T06:00:00.000Z 2026-11-07T06:40:00.000Z   # what projects/*/a*b.jsonl would match
ok "$(ent16 e16i-dots --by heartbeat --session '../x' --now 2026-11-07T07:00:00Z)" "e16i-dots: lead-entry by=heartbeat" "E16i: session ../x: no glob, a plain entry"
ok "$(ent16 e16i-star --by heartbeat --session 'a*b' --now 2026-11-07T07:00:00Z)" "e16i-star: lead-entry by=heartbeat" "E16i: session a*b: no glob, a plain entry"
CFG="$CFG16"
# (g) an entry within 30 minutes of the last one never looks for the transcript (in process: the lookup raises)
base16 e16g S16g >/dev/null
G16=$(python3 - "$SCRIPT" "$V/e16g.md" <<'PY'
import contextlib, importlib.util, io, sys, types
from datetime import datetime, timezone
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
def boom(_sid):
    raise RuntimeError("opened")
m._session_transcript = boom
out = []
for now in (datetime(2026, 11, 7, 6, 9, 59, tzinfo=timezone.utc), datetime(2026, 11, 7, 6, 10, tzinfo=timezone.utc)):
    args = types.SimpleNamespace(rollout=sys.argv[2], by="heartbeat", cause=None, session="S16g", now=now, dry_run=True)
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            m.cmd_record_entry(args)
        out.append("not read")
    except RuntimeError as e:
        out.append(str(e))
print(",".join(out))
PY
)
ok "$G16" "not read,opened" "E16g: 29 min 59 s after the last entry the transcript is never looked for; at 30 min it is"
# p69-4 (gaps 3 and 4): each row writes the real (status, error) pair. (j) the 12-03 shape: --cause usage-limit came first,
# beside a 403 "payment is past due": the stop is relabelled login-refused at L, with the refusal's text
mk16j() {  # mk16j <ro> <session>: an entry at 02:00:41, a live line at 02:09:01.996, one 403 at 02:20:33
  mkro "$1"
  em "$1" lead-entry - "{\"by\":\"stage\",\"session\":\"$2\"}" 2026-12-03T02:00:41Z
  em "$1" slot-taken a "{\"settings\":$S}" 2026-12-03T02:09:01.996Z
  tr16 x "$2" 403 oauth_org_not_allowed 2026-12-03T02:20:33.000Z
}
mk16j e16j S16j
ok "$(ent16 e16j --by stage --cause usage-limit --session S16j --now 2026-12-03T02:20:56Z)" \
  "e16j: stopped login-refused (inferred, at 2026-12-03T02:09:01.996Z); lead-entry by=stage stop=login-refused" \
  "E16j: --cause usage-limit beside a Login refusal after the latest live line: login-refused at L"
ok "$(stop16 e16j)" '[["login-refused",true,"2026-12-03T02:09:01.996Z","Claude Code can'"'"'t use your Claude subscr",[{"task":"a"}]]]' \
  "E16j: the refusal's text as reason, the call in flight at L"
# (j2) --cause dead-lead is relabelled too; --cause watchdog never is; (j4) a 403 the lead carried on past (a live line
# after it, the 11-13 blip) is no cause of a later --cause usage-limit, which stays usage-limit
mk16j e16j2 S16j2; mk16j e16j3 S16j3
mkro e16j4; em e16j4 lead-entry - '{"by":"stage","session":"S16j4"}' 2026-12-03T02:00:41Z
tr16 x S16j4 403 oauth_org_not_allowed 2026-12-03T02:05:00.000Z; em e16j4 slot-taken a "{\"settings\":$S}" 2026-12-03T02:09:01.996Z
ok "$(ent16 e16j2 --by stage --cause dead-lead --session S16j2 --now 2026-12-03T02:20:56Z)|$(ent16 e16j3 --by watchdog --cause watchdog --session S16j3 --now 2026-12-03T02:20:56Z)|$(ent16 e16j4 --by stage --cause usage-limit --session S16j4 --now 2026-12-03T02:20:56Z)" \
  "e16j2: stopped login-refused (inferred, at 2026-12-03T02:09:01.996Z); lead-entry by=stage stop=login-refused|e16j3: stopped watchdog (inferred, at 2026-12-03T02:09:01.996Z); lead-entry by=watchdog stop=watchdog|e16j4: stopped usage-limit (inferred, at 2026-12-03T02:09:01.996Z); lead-entry by=stage stop=usage-limit" \
  "E16j2: --cause dead-lead relabels; --cause watchdog never does; a 403 before the latest live line never does"
# (k) the 11-13 OAuth expiry: null-status authentication_failed lines, read by their error
base16 e16k S16k
TR16_TEXT="Failed to authenticate: OAuth session expired and could not be refreshed" \
  tr16 x S16k null authentication_failed 2026-11-07T06:00:00.000Z 2026-11-07T06:16:00.000Z
ok "$(ent16 e16k --by heartbeat --session S16k --now 2026-11-07T07:00:00Z)" \
  "e16k: stopped login-refused (inferred, at 2026-11-07T06:00:00.000Z); lead-entry by=heartbeat stop=login-refused" \
  "E16k: two null-status authentication_failed lines 16 min apart: login-refused"
# (l) the 11-26 Fable spend refusal: 429 rate_limit from 10:47:31 to 22:11:33 is an inferred usage-limit at its first,
# and the two sleeps after it are inside the stop, never lines of their own
FABLE16="You've hit your monthly spend limit · raise it at https://claude.ai/settings/usage?from=cc_cli_limit_message · your Fable limit resets Dec 1 at 7am (Australia/Melbourne). Switch to another model to continue."
mkro e16l
em e16l lead-entry - '{"by":"heartbeat","session":"S16l"}' 2026-11-26T10:27:41Z
TR16_TEXT="$FABLE16" tr16 x S16l 429 rate_limit 2026-11-26T10:47:31.000Z 2026-11-26T14:00:00.000Z 2026-11-26T22:11:33.000Z
THREAD_MACHINE_TIMES='{"sleeps":[["2026-11-26T20:30:00Z","2026-11-26T20:50:00Z"],["2026-11-26T21:10:00Z","2026-11-26T21:40:00Z"]]}' \
  ent16 e16l --by heartbeat --session S16l --now 2026-11-26T22:21:37Z >/dev/null
ok "$(q e16l '[[d["kind"], d.get("cause") or d.get("stop"), d.get("at"), d.get("reason", "")[:33]] for d in L[1:]]')" \
  "[[\"stopped\",\"usage-limit\",\"2026-11-26T10:47:31.000Z\",\"You've hit your monthly spend lim\"],[\"lead-entry\",\"usage-limit\",null,\"\"]]" \
  "E16l: a 429 rate_limit run is an inferred usage-limit at its first refusal, with its text; no sleep line"
# (o) a run mixing a 403 with 429s is login-refused; (p) --cause usage-limit with only 429s stays usage-limit
base16 e16o S16o
tr16 x S16o 429 rate_limit 2026-11-07T06:00:00.000Z 2026-11-07T06:20:00.000Z
tr16 x S16o 403 authentication_failed 2026-11-07T06:10:00.000Z
ok "$(ent16 e16o --by heartbeat --session S16o --now 2026-11-07T07:00:00Z)" \
  "e16o: stopped login-refused (inferred, at 2026-11-07T06:00:00.000Z); lead-entry by=heartbeat stop=login-refused" \
  "E16o: a 403 among 429s: login-refused, at the run's first refusal"
ok "$(q e16o '[d["reason"][:24] for d in L if d["kind"] == "stopped"]')" '["Claude Code can'"'"'t use yo"]' "E16o: … with the Login refusal's text"
mk16p() { mkro e16p; em e16p lead-entry - '{"by":"stage","session":"S16p"}' 2026-12-03T02:00:41Z
  em e16p slot-taken a "{\"settings\":$S}" 2026-12-03T02:09:01.996Z; TR16_TEXT="$FABLE16" tr16 x S16p 429 rate_limit 2026-12-03T02:20:33.000Z; }
mk16p
ok "$(ent16 e16p --by stage --cause usage-limit --session S16p --now 2026-12-03T02:20:56Z)" \
  "e16p: stopped usage-limit (inferred, at 2026-12-03T02:09:01.996Z); lead-entry by=stage stop=usage-limit" \
  "E16p: --cause usage-limit beside only 429s: usage-limit, unrelabelled"
# (q) an invalid_request line whose text names the spend limit is the request's own fault, never a refusal
base16 e16q S16q
TR16_TEXT="Prompt is too long · automatic compaction failed: $FABLE16" \
  tr16 x S16q null invalid_request 2026-11-07T06:00:00.000Z 2026-11-07T06:40:00.000Z
ok "$(ent16 e16q --by heartbeat --session S16q --now 2026-11-07T07:00:00Z)" "e16q: lead-entry by=heartbeat" "E16q: invalid_request: a plain entry"
# (n) the 11-13 control, an unpaused lead: three refusals in 16 s are no run, so the sleep after them is written
base16 e16n S16n
TR16_TEXT="Not logged in · Please run /login" \
  tr16 x S16n null authentication_failed 2026-11-07T06:00:09.000Z 2026-11-07T06:00:16.000Z 2026-11-07T06:00:25.000Z
THREAD_MACHINE_TIMES='{"sleeps":[["2026-11-07T06:10:00Z","2026-11-07T06:40:00Z"]]}' \
  ent16 e16n --by heartbeat --session S16n --now 2026-11-07T07:00:00Z >/dev/null
ok "$(seq e16n | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)[-2:]))')" '["stopped:mac-sleep:inf", "lead-entry:-"]' \
  "E16n: three refusals in 16 s: no stop of their own; the sleep, then a plain entry"
# (m) the 11-13 OAuth expiry under a Stage quiet's drained pause: S's entry 00:29:57, the quiet's paused line 00:30:49
# (paused: and paused_for: quiet on the note), null authentication_failed at 03:15:18 and 03:15:25, a sleep inside;
# mk16m <ro> <session> <paused_for or -> <mode>: that record and transcript
mk16m() {
  if [ "$3" = - ]; then mkro "$1" "paused: 2026-11-13T00:30:49+00:00"; else mkro "$1" "paused: 2026-11-13T00:30:49+00:00" "paused_for: $3"; fi
  em "$1" lead-entry - "{\"by\":\"stage\",\"session\":\"$2\"}" 2026-11-13T00:29:57Z
  em "$1" paused - "{\"mode\":\"$4\"}" 2026-11-13T00:30:49Z
  TR16_TEXT="Failed to authenticate: OAuth session expired and could not be refreshed" \
    tr16 x "$2" null authentication_failed 2026-11-13T03:15:18.000Z 2026-11-13T03:15:25.000Z
}
SLEEP16M='{"sleeps":[["2026-11-13T04:00:00Z","2026-11-13T09:00:00Z"]]}'
ent16m() { THREAD_MACHINE_TIMES="$SLEEP16M" ent16 "$1" --by stage --session "$2" --now 2026-11-13T10:34:52Z; }
mk16m e16m S16m quiet quiet
ok "$(ent16m e16m S16m)" "e16m: stopped login-refused (inferred, at 2026-11-13T03:15:18.000Z); lead-entry by=stage stop=login-refused" \
  "E16m: a Login refused under the quiet's pause: login-refused at the first refusal, no sleep line"
ok "$(q e16m '[[d["cause"], d["at"], d["reason"][:24]] for d in L if d["kind"] == "stopped"]')" '[["login-refused","2026-11-13T03:15:18.000Z","Failed to authenticate: "]]' \
  "E16m: … with the refusal's text"
# (m2) under his soft pause nothing is read; (m4) after record-pause's takeover (his hard line open, flag removed) and
# (m5) with the flag removed by hand and the quiet's line still open (the stated residual), it is his pause
mk16m e16m2 S16m2 - soft
mk16m e16m4 S16m4 - quiet; em e16m4 resumed - '{}' 2026-11-13T02:00:00Z; em e16m4 paused - '{"mode":"hard"}' 2026-11-13T02:00:00Z
mk16m e16m5 S16m5 - quiet
ok "$(ent16m e16m2 S16m2)|$(ent16m e16m4 S16m4)|$(ent16m e16m5 S16m5)" \
  "e16m2: lead-entry by=stage stop=pause|e16m4: lead-entry by=stage stop=pause|e16m5: lead-entry by=stage stop=pause" \
  "E16m2/m4/m5: his soft pause, his takeover, or the flag removed by hand: stop=pause, no stopped line"
# (m3) a refusal before the pause's start is not read; (m6) nor one the lead carried on past, a live line after it
mkro e16m3 "paused: 2026-11-13T00:30:49+00:00" "paused_for: quiet"
em e16m3 lead-entry - '{"by":"stage","session":"S16m3"}' 2026-11-13T00:10:00Z
em e16m3 paused - '{"mode":"quiet"}' 2026-11-13T00:30:49Z
tr16 x S16m3 null authentication_failed 2026-11-13T00:20:00.000Z
mk16m e16m6 S16m6 quiet quiet; em e16m6 slot-freed a '{"outcome":"ready"}' 2026-11-13T03:30:00Z
ok "$(ent16m e16m3 S16m3)|$(ent16m e16m6 S16m6)" "e16m3: lead-entry by=stage stop=quiet|e16m6: lead-entry by=stage stop=quiet" \
  "E16m3/m6: a refusal before the quiet's pause began, or before a later live line: stop=quiet"

echo "== P1. sleep_spans reads a pmset log shaped like this Mac's; machine_times falls back to kern.sleeptime"
cat > "$TMP/pmset.txt" <<'LOG'
2026-10-26 09:03:56 +1100 Assertions          	PID 111(powerd) Created InternalPreventSleep "com.apple.powermanagement.wakeschedule" 00:00:00
2026-10-26 17:38:52 +1100 Wake                	DarkWake to FullWake from Deep Idle [CDNVAP] : due to Notification Using AC (Charge:100%)
2026-10-26 18:22:03 +1100 Sleep               	Entering Sleep state due to 'Idle Sleep':TCPKeepAlive=active Using AC (Charge:100%) 63 secs
2026-10-26 18:22:30 +1100 Wake Requests       	[*process=dasd request=SleepService deltaSecs=1035 wakeAt=2026-10-26 18:40:00 info="x"]
2026-10-26 18:40:00 +1100 DarkWake            	DarkWake from Deep Idle [CDNP] : due to NUB.SPMI0Sw3IRQ rtc/SleepService Using BATT (Charge:91%) 2 secs
2026-10-26 18:40:00 +1100 WakeDetails         	DriverReason:NUB.SPMI0Sw3IRQ - DriverDetails:
2026-10-26 18:40:00 +1100 WakeTime            	WakeTime: 0.133 sec
2026-10-26 18:40:02 +1100 Sleep               	Entering Sleep state due to 'Sleep Service Back to Sleep':TCPKeepAlive=active 1043 secs
2026-10-26 22:30:59 +1100 Wake Requests       	[*process=dasd request=SleepService deltaSecs=1036 wakeAt=2026-10-26 22:48:15]
2026-10-26 22:31:35 +1100 DarkWake            	DarkWake from Deep Idle [CDNP] : due to smc.sysState.Wake(0x70070000) USB-C_plug Using BATT (Charge:89%) 0 secs
2026-10-26 22:31:35 +1100 Wake                	DarkWake to FullWake from Deep Idle [CDNVAP] : due to Notification Using AC (Charge:89%)
LOG
P1=$(python3 - "$SCRIPT" "$TMP/pmset.txt" <<'PY'
import importlib.util, json, os, subprocess, sys, types
from datetime import datetime, timezone
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
text = open(sys.argv[2]).read()
z = lambda dt: dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
W = datetime(2026, 10, 26, 11, 31, 35, 20570, timezone.utc)          # kern.waketime: the full wake, to the usec
one = m.sleep_spans(text, None, W)
two_text = text + ("2026-10-26 23:00:00 +1100 Sleep               \tEntering Sleep state due to 'Idle Sleep'\n"
                   "2026-10-26 23:30:00 +1100 Wake                \tWake from Deep Idle [CDNVA] : due to lid\n")
two = m.sleep_spans(two_text, None, None)
since = m.sleep_spans(two_text, datetime(2026, 10, 26, 12, 0, tzinfo=timezone.utc), None)
garbage = m.sleep_spans("not a pmset log\n2026-10-26 22:31:35 +1100 WakeDetails \tx\n", None, W)
# machine_times with the Mac's reads stubbed: pmset finds no span, so kern.sleeptime's one sleep stands
os.environ.pop("THREAD_MACHINE_TIMES", None)
S = datetime(2026, 10, 26, 11, 30, 59, tzinfo=timezone.utc)
m._sysctl_times = lambda: (None, W, S)
m.subprocess = types.SimpleNamespace(run=lambda *a, **k: types.SimpleNamespace(returncode=0, stdout="garbage\n"),
                                     SubprocessError=subprocess.SubprocessError)
fb = m.machine_times(None, None)["sleeps"]
gate = m.machine_times(W, None)["sleeps"]
print(json.dumps({"one": [[z(s), z(w)] for s, w in one], "two": [[z(s), z(w)] for s, w in two],
                  "since": [[z(s), z(w)] for s, w in since], "garbage": garbage, "fallback": [[z(s), z(w)] for s, w in fb],
                  "gate": gate}))
PY
)
ok "$(printf '%s' "$P1" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)["one"]))')" '[["2026-10-26T07:22:03.000Z", "2026-10-26T11:31:35.020Z"]]' "P1: one span from the first Sleep after the full Wake to kern's wake (the DarkWake cycles and Wake Requests inside it)"
ok "$(printf '%s' "$P1" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)["two"]))')" '[["2026-10-26T07:22:03.000Z", "2026-10-26T11:31:35.000Z"], ["2026-10-26T12:00:00.000Z", "2026-10-26T12:30:00.000Z"]]' "P1: two full cycles give two spans"
ok "$(printf '%s' "$P1" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)["since"]))')" '[["2026-10-26T12:00:00.000Z", "2026-10-26T12:30:00.000Z"]]' "P1: a span whose wake is not after since is dropped"
ok "$(printf '%s' "$P1" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)["garbage"]))')" '[]' "P1: garbage gives []"
ok "$(printf '%s' "$P1" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)["fallback"]))')" '[["2026-10-26T11:30:59.000Z", "2026-10-26T11:31:35.020Z"]]' "P1: machine_times falls back to kern.sleeptime"
ok "$(printf '%s' "$P1" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)["gate"]))')" '[]' "P1: a wake not after since reads no sleep (the cheap gate)"

echo "== P2. (p57-4) the Mac's sleep log: machine_times(log=True) keeps machine.jsonl past pmset's week"
mkro p2
em p2 lead-entry - '{"by":"stage","session":"A"}' 2026-11-02T00:00:00Z
P2=$(python3 - "$SCRIPT" "$TMP/p2" "$V/p2.md" "$EV" <<'PY'
import contextlib, importlib.util, io, json, os, subprocess, sys, types
from datetime import datetime, timezone
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
base, note_path, real_ev = sys.argv[2], sys.argv[3], sys.argv[4]
U = lambda h, mi=0, s=0, us=0: datetime(2026, 11, 2, h, mi, s, us, timezone.utc)
z = lambda dt: dt.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
def log_text(spans, tail=None):   # pmset lines: each closed span a Sleep and a full Wake, then an open Sleep at tail
    out = []
    for s, w in spans:
        out += ["%s Sleep               \tEntering Sleep state due to 'Idle Sleep'" % s.strftime("%Y-%m-%d %H:%M:%S +0000"),
                "%s Wake                \tDarkWake to FullWake from Deep Idle [CDNVAP] : due to lid" % w.strftime("%Y-%m-%d %H:%M:%S +0000")]
    if tail is not None:
        out.append("%s Sleep               \tEntering Sleep state due to 'Idle Sleep'" % tail.strftime("%Y-%m-%d %H:%M:%S +0000"))
    return "\n".join(out) + "\n"
def mac(text, wake, slept=None, rc=0):   # stub the Mac's reads: sysctl's (boot, wake, sleep) and pmset's log
    m._sysctl_times = lambda: (None, wake, slept)
    m.subprocess = types.SimpleNamespace(run=lambda *a, **k: types.SimpleNamespace(returncode=rc, stdout=text),
                                         SubprocessError=subprocess.SubprocessError)
n = [0]
def fresh():   # a fresh events dir per case
    n[0] += 1
    d = os.path.join(base, "ev%d" % n[0]); os.makedirs(d, exist_ok=True)
    os.environ["THREAD_EVENTS_DIR"] = d
    return os.path.join(d, "machine.jsonl")
def logged(f):
    try:
        return [[d["at"], d["wake"]] for d in map(json.loads, open(f)) if d.get("kind") == "machine-sleep"]
    except FileNotFoundError:
        return None
spans = lambda mt: [[z(s), z(w)] for s, w in mt["sleeps"]]
os.environ.pop("THREAD_MACHINE_TIMES", None)
out = {}
S1, S2 = (U(1), U(2)), (U(3), U(4))
# (i) two closed spans and an open tail: two lines, none for the tail; a second read writes none
f = fresh(); mac(log_text([S1, S2], tail=U(5)), U(6))
m.machine_times(None, None, log=True); m.machine_times(None, None, log=True)
out["i"] = logged(f)
# (ii) the default writes none; record-entry writes it off --dry-run only; _unrecorded_sleeps none; _record_sleeps does
f = fresh(); m.machine_times(None, None)
out["ii-default"] = logged(f)
os.environ["THREAD_EVENTS_DIR"] = real_ev
args = lambda dry: types.SimpleNamespace(rollout=note_path, by="heartbeat", cause=None, session="A", now=U(7), dry_run=dry)
mac(log_text([S1, S2]), U(6))
with contextlib.redirect_stdout(io.StringIO()):
    m.cmd_record_entry(args(True))
out["ii-dry"] = logged(os.path.join(real_ev, "machine.jsonl"))
with contextlib.redirect_stdout(io.StringIO()):
    m.cmd_record_entry(args(False))
out["ii-entry"] = logged(os.path.join(real_ev, "machine.jsonl"))
f = fresh()
lines = [{"kind": "lead-entry", "ts": "2026-11-02T00:00:00.000Z", "by": "stage"}]
m._unrecorded_sleeps(lines, U(7), int(U(7).timestamp() * 1000))
out["ii-unrecorded"] = logged(f)
m._run_record().emit("p2b", "lead-entry", None, {"by": "stage"}, ts="2026-11-02T00:00:00Z")
m._record_sleeps("p2b", m.Note(Path(note_path)), U(7), types.SimpleNamespace(dry_run=False, now=U(7)))
out["ii-next"] = len(logged(f) or [])
# (iii) the fallback: pmset fails, kern.sleeptime before the wake, one older span logged
f = fresh(); mac(log_text([S1]), U(6)); m.machine_times(None, None, log=True)
mac("", U(6), slept=U(5, 30), rc=1)
out["iii"] = spans(m.machine_times(None, None, log=True))
# (iv) rotation: pmset now shows the same wake with a later Sleep: no second line, one span from the logged at
f = fresh(); mac(log_text([S1]), U(6)); m.machine_times(None, None, log=True)
mac(log_text([(U(1, 30), U(2))]), U(6))
out["iv"] = [logged(f), spans(m.machine_times(None, None, log=True))]
# (v) the last span's wake rewritten to kern.waketime within SAME_WAKE of a logged wake: one span, the earlier at, kern's wake
f = fresh(); mac(log_text([S2]), U(6)); m.machine_times(None, None, log=True)
mac(log_text([(U(3, 10), U(4))]), U(4, 0, 30, 20000))
out["v"] = spans(m.machine_times(None, None, log=True))
# (vi) window: pmset no longer holds the first span; the log still gives it when since is before its wake, never after
f = fresh(); mac(log_text([S1, S2]), U(6)); m.machine_times(None, None, log=True)
mac(log_text([S2]), U(6))
out["vi"] = [spans(m.machine_times(U(1, 30), None)), spans(m.machine_times(U(2), None)), spans(m.machine_times(U(2), U(3, 30)))]
# (vii) under THREAD_MACHINE_TIMES the file is neither read nor written
f = fresh(); open(f, "w").write(json.dumps({"v": 1, "kind": "machine-sleep", "at": z(U(1)), "wake": z(U(2))}) + "\n")
os.environ["THREAD_MACHINE_TIMES"] = "{}"
out["vii"] = [spans(m.machine_times(None, None, log=True)), len(logged(f))]
os.environ.pop("THREAD_MACHINE_TIMES")
# (viii) an unreadable or unwritable machine.jsonl changes nothing: a directory in its place
f = fresh(); os.makedirs(f); mac(log_text([S1]), U(6))
out["viii"] = spans(m.machine_times(None, None, log=True))
print(json.dumps(out))
PY
)
p2() { printf '%s' "$P2" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)[sys.argv[1]]))' "$1"; }
ok "$(p2 i)" '[["2026-11-02T01:00:00.000Z", "2026-11-02T02:00:00.000Z"], ["2026-11-02T03:00:00.000Z", "2026-11-02T04:00:00.000Z"]]' \
  "P2 (i): log=True writes one line per closed span, none for the open tail, and a second read none"
ok "$(p2 ii-default)/$(p2 ii-dry)/$(p2 ii-unrecorded)" "null/null/null" "P2 (ii): the default, record-entry --dry-run and _unrecorded_sleeps write no log"
ok "$(p2 ii-entry | python3 -c 'import json,sys; print(len(json.load(sys.stdin)))')/$(p2 ii-next)" "2/2" "P2 (ii): record-entry off --dry-run and next's _record_sleeps write it"
ok "$(p2 iii)" '[["2026-11-02T01:00:00.000Z", "2026-11-02T02:00:00.000Z"], ["2026-11-02T05:30:00.000Z", "2026-11-02T06:00:00.000Z"]]' \
  "P2 (iii): pmset fails: the logged span and the kern.sleeptime span"
ok "$(p2 iv)" '[[["2026-11-02T01:00:00.000Z", "2026-11-02T02:00:00.000Z"]], [["2026-11-02T01:00:00.000Z", "2026-11-02T02:00:00.000Z"]]]' \
  "P2 (iv): a rotated log's later at: no second line, one span from the logged at"
ok "$(p2 v)" '[["2026-11-02T03:00:00.000Z", "2026-11-02T04:00:30.020Z"]]' "P2 (v): one span, the earlier at, kern's wake"
ok "$(p2 vi)" '[[["2026-11-02T01:00:00.000Z", "2026-11-02T02:00:00.000Z"], ["2026-11-02T03:00:00.000Z", "2026-11-02T04:00:00.000Z"]], [["2026-11-02T03:00:00.000Z", "2026-11-02T04:00:00.000Z"]], []]' \
  "P2 (vi): a span pmset dropped still reads when its wake is after since; at since it is gone, and none past now"
ok "$(p2 vii)" '[[], 1]' "P2 (vii): under THREAD_MACHINE_TIMES the log is neither read nor written"
ok "$(p2 viii)" '[["2026-11-02T01:00:00.000Z", "2026-11-02T02:00:00.000Z"]]' "P2 (viii): an unreadable, unwritable log changes nothing"

echo
[ "$fail" -eq 0 ] && echo "reconcile-rollout-stops: ALL PASS" || echo "reconcile-rollout-stops: SOME FAILED"
exit "$fail"
