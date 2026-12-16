#!/usr/bin/env bash
# Tests for hooks/rollout-stop-driver.py — the Stop-hook queue driver (ADR 0030, p12-9). It reads the lead's
# `ROLLOUT-STATUS: <slug> merged=<K>/<N> running=<R> state=<…>` line; progress is `merged` alone.
# Style mirrors reconcile-rollout.test.sh: ok/FAIL lines, ALL PASS at the end.
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DRIVER="$HERE/../../../hooks/rollout-stop-driver.py"
RRPY="$HERE/../../_shared/scripts/run_record.py"
TMP="$(mktemp -d)"
export ROLLOUT_DRIVER_STATE_DIR="$TMP/state"
unset ROLLOUT_DRIVER_DEBUG
# p29-10: a halted line is recorded in the rollout's Run record, its note resolved in the vault under HOME: both temp.
export HOME="$TMP/home" PYTHONDONTWRITEBYTECODE=1 THREAD_MACHINE_TIMES='{}'
export THREAD_EVENTS_DIR="$TMP/events"
export THREAD_NOTE_LOCK_DIR="$TMP/note-locks"
VAULT="$HOME/repos/obsidian/Work/Tasks"; mkdir -p "$VAULT"
FAILURES=0

ok()   { echo "ok   - $1"; }
fail() { echo "FAIL - $1"; FAILURES=$((FAILURES+1)); }

# assistant_line <text> — emit a transcript JSONL line with an assistant text block
assistant_line() {
  python3 -c 'import json,sys; print(json.dumps({"type":"assistant","message":{"content":[{"type":"text","text":sys.argv[1]}]}}))' "$1"
}
# user_line <text> — a user/tool-result line (must be ignored by the driver)
user_line() {
  python3 -c 'import json,sys; print(json.dumps({"type":"user","message":{"content":[{"type":"text","text":sys.argv[1]}]}}))' "$1"
}

# run_driver <transcript> <session_id> — stdout captured in $OUT (no last_assistant_message: fallback path)
run_driver() {
  OUT="$(printf '{"transcript_path": "%s", "session_id": "%s", "stop_hook_active": false}' "$1" "$2" | python3 "$DRIVER")"
}

# run_driver_msg <last_assistant_message> <transcript> <session_id> — payload-primary path
run_driver_msg() {
  OUT="$(python3 -c 'import json,sys; print(json.dumps({"last_assistant_message": sys.argv[1], "transcript_path": sys.argv[2], "session_id": sys.argv[3], "stop_hook_active": False}))' "$1" "$2" "$3" | python3 "$DRIVER")"
}

# --- 0. the hook exists under its new name, with no alias ---
[ -f "$DRIVER" ] && ok "hooks/rollout-stop-driver.py exists" || fail "hooks/rollout-stop-driver.py is missing"

# --- 1. no ROLLOUT-STATUS anywhere → allow (empty output) ---
T="$TMP/t1.jsonl"
assistant_line "just a normal turn" > "$T"
run_driver "$T" s1
[ -z "$OUT" ] && ok "no status line: allows stop" || fail "no status line: expected empty, got: $OUT"

# --- 2. state=waiting → allow, with and without a gated: hold reason ---
T="$TMP/t2.jsonl"
assistant_line "ROLLOUT-STATUS: demo merged=1/3 running=2 state=waiting" > "$T"
run_driver "$T" s2
[ -z "$OUT" ] && ok "waiting: allows stop" || fail "waiting: expected empty, got: $OUT"
T="$TMP/t2b.jsonl"
assistant_line 'ROLLOUT-STATUS: demo merged=1/3 running=0 state=waiting reason="gated: awaiting merge approval for [[demo-a]] (PR #5)"' > "$T"
run_driver "$T" s2b
[ -z "$OUT" ] && ok "waiting on a gated: hold allows stop" || fail "gated hold: expected empty, got: $OUT"
# p28-1: a Trickle wait (execute §4.5 step 1.6) is a waiting turn like any other: its reason is no hold.
T="$TMP/t2c.jsonl"
assistant_line 'ROLLOUT-STATUS: demo merged=1/3 running=0 state=waiting reason="trickle: 3/2 tasks running on this Mac"' > "$T"
run_driver "$T" s2c
[ -z "$OUT" ] && ok "waiting on a Trickle wait allows stop" || fail "Trickle wait: expected empty, got: $OUT"
# p28-2: a last-starts wait (execute §4.5 step 1.6) is a waiting turn too.
T="$TMP/t2d.jsonl"
assistant_line 'ROLLOUT-STATUS: demo merged=1/3 running=0 state=waiting reason="last start: held until the Morning at 09:00"' > "$T"
run_driver "$T" s2d
[ -z "$OUT" ] && ok "waiting on a last-starts wait allows stop" || fail "last-starts wait: expected empty, got: $OUT"
# P41-3: a surface wait (execute §4.5 *Surface re-check*) and a serial Leg's begin wait (legs.md § Begin) are waiting turns.
T="$TMP/t2e.jsonl"
assistant_line 'ROLLOUT-STATUS: demo merged=1/3 running=0 state=waiting reason="surface wait: [[c]] writes repo:/x"' > "$T"
run_driver "$T" s2e
echo "$OUT" | grep -q '"decision": "block"' && fail "surface wait: expected no block, got: $OUT" || ok "waiting on a surface wait allows stop"
# p54-19: a Speed fix hold's catch-up wait (execute §4.5 step 1.6) is a waiting turn.
T="$TMP/t2g.jsonl"
assistant_line 'ROLLOUT-STATUS: demo merged=1/3 running=0 state=waiting reason="catch-up wait: [[r]] (p9) landed; held for the Engine catch-up until 2026-11-18T12:30+00:00"' > "$T"
run_driver "$T" s2g
echo "$OUT" | grep -q '"decision": "block"' && fail "catch-up wait: expected no block, got: $OUT" || ok "waiting on a catch-up wait allows stop"
T="$TMP/t2f.jsonl"
assistant_line 'ROLLOUT-STATUS: demo merged=1/3 running=0 state=waiting reason="begin wait: surface held: [[b]] holds vault:Work/Projects/A"' > "$T"
run_driver "$T" s2f
echo "$OUT" | grep -q '"decision": "block"' && fail "begin wait: expected no block, got: $OUT" || ok "waiting on a begin wait allows stop"

# --- 3. state=running → block, naming the next steps of the queue loop ---
T="$TMP/t3.jsonl"
assistant_line "ROLLOUT-STATUS: demo merged=1/3 running=1 state=running" > "$T"
run_driver "$T" s3
echo "$OUT" | grep -q '"decision": "block"' && ok "running: blocks stop" || fail "running: expected block, got: $OUT"
echo "$OUT" | grep -q 'ROLLOUT-DRIVER: \[\[demo\]\]' && ok "running: reason names the rollout" || fail "running: reason missing slug: $OUT"
for w in "merged 1/3" "reconcile" "Integration" "merge-task.sh" "next" "Trickle" "last start" "Do not end the turn while state=running"; do
  echo "$OUT" | grep -qF "$w" && ok "running: reason names $w" || fail "running: reason lacks [$w]: $OUT"
done
echo "$OUT" | grep -q "cursor" && fail "running: reason still names a cursor: $OUT" || ok "running: no cursor in the reason"

# --- 4. cap: 3 blocks without merge progress, then release with systemMessage ---
for i in 2 3; do run_driver "$T" s3; done
echo "$OUT" | grep -q '"decision": "block"' && ok "cap: 3rd consecutive block still blocks" || fail "cap: 3rd block missing, got: $OUT"
run_driver "$T" s3
if [ -n "$OUT" ] && ! echo "$OUT" | grep -q '"decision"'; then
  echo "$OUT" | grep -q "systemMessage" && ok "cap: 4th releases with systemMessage" || fail "cap: release lacks systemMessage: $OUT"
  echo "$OUT" | grep -q "rollout-driver: released" && ok "cap: the release names rollout-driver" || fail "cap: release lacks rollout-driver: $OUT"
  echo "$OUT" | grep -q "without merge progress" && ok "cap: the release says without merge progress" || fail "cap: release wording: $OUT"
else
  fail "cap: expected release on 4th stop, got: $OUT"
fi

# --- 5. merged advancing resets the counter; a change in running alone does not ---
T="$TMP/t5.jsonl"
assistant_line "ROLLOUT-STATUS: demo merged=2/3 running=1 state=running" > "$T"
run_driver "$T" s3
echo "$OUT" | grep -q '"decision": "block"' && ok "progress: merged advancing blocks again" || fail "progress: expected block after merged advance, got: $OUT"
T="$TMP/t5b.jsonl"
assistant_line "ROLLOUT-STATUS: demo merged=0/3 running=1 state=running" > "$T"
for i in 1 2 3; do run_driver "$T" s5; done
T="$TMP/t5c.jsonl"
assistant_line "ROLLOUT-STATUS: demo merged=0/3 running=3 state=running" > "$T"
run_driver "$T" s5
if [ -n "$OUT" ] && ! echo "$OUT" | grep -q '"decision"'; then
  ok "progress: a change in running alone does not reset the count"
else
  fail "progress: running 1 -> 3 reset the count, got: $OUT"
fi

# --- 6. state=done → allow + state entry cleared, under ROLLOUT_DRIVER_STATE_DIR ---
[ -f "$ROLLOUT_DRIVER_STATE_DIR/s3.json" ] && ok "state lands under ROLLOUT_DRIVER_STATE_DIR" || fail "no state file under ROLLOUT_DRIVER_STATE_DIR"
python3 -c "
import json,sys
d=json.load(open('$ROLLOUT_DRIVER_STATE_DIR/s3.json'))
sys.exit(0 if d.get('demo', {}).get('merged') == 2 and 'cursor' not in d['demo'] else 1)
" && ok "state is per slug {merged, blocks}" || fail "state shape: $(cat "$ROLLOUT_DRIVER_STATE_DIR/s3.json")"
T="$TMP/t6.jsonl"
assistant_line "ROLLOUT-STATUS: demo merged=3/3 running=0 state=done" > "$T"
run_driver "$T" s3
[ -z "$OUT" ] && ok "done: allows stop" || fail "done: expected empty, got: $OUT"
python3 -c "
import json,sys
d=json.load(open('$ROLLOUT_DRIVER_STATE_DIR/s3.json'))
sys.exit(1 if 'demo' in d else 0)
" && ok "done: driver state cleared" || fail "done: state entry not cleared"

# --- 7. ROLLOUT-STATUS only in a user/tool-result line → ignored ---
T="$TMP/t7.jsonl"
user_line "docs excerpt: ROLLOUT-STATUS: demo merged=0/3 running=1 state=running" > "$T"
run_driver "$T" s7
[ -z "$OUT" ] && ok "non-assistant line: ignored" || fail "non-assistant line: expected empty, got: $OUT"

# --- 8. latest assistant line wins ---
T="$TMP/t8.jsonl"
{ assistant_line "ROLLOUT-STATUS: demo merged=1/3 running=1 state=running"
  assistant_line "ROLLOUT-STATUS: demo merged=1/3 running=1 state=waiting"; } > "$T"
run_driver "$T" s8
[ -z "$OUT" ] && ok "latest wins: waiting after running allows stop" || fail "latest wins: expected empty, got: $OUT"

# --- 9. halted → allow + clear ---
T="$TMP/t9.jsonl"
assistant_line 'ROLLOUT-STATUS: demo merged=1/3 running=0 state=halted reason="nothing can start: 2 set aside"' > "$T"
run_driver "$T" s9
[ -z "$OUT" ] && ok "halted: allows stop" || fail "halted: expected empty, got: $OUT"

# --- 10. placeholder/template text never matches ---
T="$TMP/t10.jsonl"
assistant_line 'template: ROLLOUT-STATUS: <rollout-slug> merged=<K>/<N> running=<R> state=<running|waiting|halted|done>' > "$T"
run_driver "$T" s10
[ -z "$OUT" ] && ok "template placeholders: ignored" || fail "template placeholders: matched, got: $OUT"

# --- 11. a cursor-shaped line, and a line with no running=, are ignored ---
T="$TMP/t11.jsonl"
assistant_line "ROLLOUT-STATUS: demo cursor=1/3 state=running" > "$T"
run_driver "$T" s11
[ -z "$OUT" ] && ok "a cursor-shaped line: ignored" || fail "cursor-shaped line: matched, got: $OUT"
T="$TMP/t11b.jsonl"
assistant_line "ROLLOUT-STATUS: demo merged=1/3 state=running" > "$T"
run_driver "$T" s11b
[ -z "$OUT" ] && ok "a line with no running=: ignored" || fail "no running=: matched, got: $OUT"

# --- 12. payload-primary: last_assistant_message running blocks, even with empty transcript ---
T="$TMP/t12.jsonl"; : > "$T"
run_driver_msg "ROLLOUT-STATUS: demo2 merged=0/4 running=2 state=running" "$T" s12
echo "$OUT" | grep -q '"decision": "block"' && ok "payload msg: running blocks (no transcript needed)" || fail "payload msg: expected block, got: $OUT"

# --- 13. payload-primary beats stale transcript: msg=waiting, transcript=running → allow ---
T="$TMP/t13.jsonl"
assistant_line "ROLLOUT-STATUS: demo2 merged=0/4 running=2 state=running" > "$T"
run_driver_msg "ROLLOUT-STATUS: demo2 merged=0/4 running=2 state=waiting" "$T" s13
[ -z "$OUT" ] && ok "payload msg: waiting overrides transcript running" || fail "payload override: expected empty, got: $OUT"

# --- 14. forgetting net: msg has no status line but transcript says running → block ---
T="$TMP/t14.jsonl"
assistant_line "ROLLOUT-STATUS: demo2 merged=0/4 running=2 state=running" > "$T"
run_driver_msg "task 1 merged, all good" "$T" s14
echo "$OUT" | grep -q '"decision": "block"' && ok "forgetting net: transcript running still blocks" || fail "forgetting net: expected block, got: $OUT"

# --- 15. p29-10: a halted line from the payload records the halt in the Run record ---
# mkro <stem> [frontmatter lines…]: a rollout note in the vault; halts <stem>: how many halt lines its record holds
mkro() {
  local s=$1; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Queue\n\n'; } > "$VAULT/$s.md"
}
halts() { python3 -c 'import json,sys
try: L = [json.loads(x) for x in open(sys.argv[1]) if x.strip()]
except FileNotFoundError: L = []
print(sum(d.get("kind") == "stopped" and d.get("cause") == "halt" for d in L))' "$THREAD_EVENTS_DIR/$1.jsonl"; }
halted() { printf 'ROLLOUT-STATUS: %s merged=0/2 running=1 state=halted reason="%s"' "$1" "$2"; }
T="$TMP/t15.jsonl"; : > "$T"
mkro hr
python3 "$RRPY" emit --rollout hr --kind lead-entry --json '{"by":"stage"}' --ts 2026-10-26T10:00:00Z
python3 "$RRPY" emit --rollout hr --task a --kind slot-taken --json '{"settings":{"parallel_ceiling":2}}' --ts 2026-10-26T10:01:00Z
run_driver_msg "$(halted hr "RACE undecided: [[hr-a]]")" "$T" s15
[ -z "$OUT" ] && ok "halt record: stdout unchanged (empty)" || fail "halt record: stdout changed: $OUT"
[ "$(halts hr)" = 1 ] && ok "halt record: one stopped halt" || fail "halt record: expected 1 halt, got $(halts hr)"
python3 -c 'import json,sys
d = [json.loads(x) for x in open(sys.argv[1])][-1]
ok = d["kind"] == "stopped" and d["inferred"] is False and d["reason"] == "RACE undecided: [[hr-a]]" and d["calls"] == [{"task": "a"}]
sys.exit(0 if ok else 1)' "$THREAD_EVENTS_DIR/hr.jsonl" && ok "halt record: live, with its reason and the calls in flight" || fail "halt record: fields: $(tail -1 "$THREAD_EVENTS_DIR/hr.jsonl")"
run_driver_msg "$(halted hr "RACE undecided: [[hr-a]]")" "$T" s15
[ "$(halts hr)" = 1 ] && ok "halt record: the same reason again writes none" || fail "halt record: a duplicate halt was written"
run_driver_msg "$(halted hr "rollout settings refused")" "$T" s15
[ "$(halts hr)" = 2 ] && ok "halt record: a new reason is a new halt" || fail "halt record: expected 2 halts, got $(halts hr)"
mkro hp "paused: 2026-10-26T10:30+00:00"
run_driver_msg "$(halted hp "paused at user request")" "$T" s15
[ "$(halts hp)" = 0 ] && ok "halt record: none while the note's paused: stands" || fail "halt record: a halt under a pause stamp"
mkro hq
python3 "$RRPY" emit --rollout hq --kind paused --json '{"mode":"soft"}' --ts 2026-10-26T10:30:00Z
run_driver_msg "$(halted hq "paused at user request")" "$T" s15
[ "$(halts hq)" = 0 ] && ok "halt record: none while the record's pause is open (no stamp)" || fail "halt record: a halt under an open record pause"
# p55-5: a Lead hand-over's closing lines (execute § 4.5 step 5's `hand-over` arm). Off the Stage its halted line under
# the hand-over's paused: records no halt; its arm's waiting line idles; on the Stage its done line is let through and
# clears the driver state (STATUS_RE unedited: all three already match).
mkro hh "paused: 2026-10-26T10:30+00:00" "paused_for: hand-over"
run_driver_msg "ROLLOUT-STATUS: hh merged=0/2 running=0 state=halted reason=\"lead hand-over: start a fresh lead with /thread:execute [[hh]]\"" "$T" s15
[ -z "$OUT" ] && [ "$(halts hh)" = 0 ] && ok "hand-over: the manual halted line under its paused: is let through, no halt recorded" \
  || fail "hand-over: the manual halted line: out=[$OUT] halts=$(halts hh)"
run_driver_msg 'ROLLOUT-STATUS: hh merged=0/2 running=1 state=waiting reason="lead hand-over: 1 still in flight"' "$T" s16
[ -z "$OUT" ] && ok "hand-over: the arm's waiting line idles" || fail "hand-over: the waiting line: $OUT"
run_driver_msg 'ROLLOUT-STATUS: hh merged=0/2 running=1 state=running' "$T" s16
run_driver_msg 'ROLLOUT-STATUS: hh merged=0/2 running=0 state=done reason="handed over: listed on the Waiting list for a fresh lead"' "$T" s16
python3 -c "
import json,sys
d=json.load(open('$ROLLOUT_DRIVER_STATE_DIR/s16.json'))
sys.exit(1 if 'hh' in d else 0)
" && [ -z "$OUT" ] && ok "hand-over: the listed done line is let through and clears the driver state" || fail "hand-over: the done line: out=[$OUT] state=$(cat "$ROLLOUT_DRIVER_STATE_DIR/s16.json")"
mkro hs "shape: serial"
run_driver_msg "ROLLOUT-STATUS: hs merged=1/3 running=0 state=halted reason=\"leg stopped: the chain's next task is blocked\"" "$T" s15
[ "$(halts hs)" = 0 ] && ok "halt record: none for a serial rollout's Leg" || fail "halt record: a Leg's halt was recorded"
run_driver_msg "$(halted nonote "x")" "$T" s15
[ ! -e "$THREAD_EVENTS_DIR/nonote.jsonl" ] && ok "halt record: none with no note" || fail "halt record: a record for a note that does not exist"
mkro hf
T="$TMP/t15f.jsonl"
assistant_line "$(halted hf "an old halt")" > "$T"
run_driver "$T" s15f
[ "$(halts hf)" = 0 ] && ok "halt record: none from the transcript fallback" || fail "halt record: the transcript fallback recorded a halt"
mkro hu
OUT_OK="$(python3 -c 'import json,sys; print(json.dumps({"last_assistant_message": sys.argv[1], "session_id": "s15u"}))' "$(halted hu "x")" \
  | THREAD_EVENTS_DIR="$VAULT/hu.md/events" python3 "$DRIVER" 2>"$TMP/hu.err")"; rc=$?
[ "$rc" = 0 ] && [ -z "$OUT_OK" ] && [ ! -s "$TMP/hu.err" ] && ok "halt record: an unwritable record changes no output" || fail "halt record: rc=$rc out=[$OUT_OK] err=[$(cat "$TMP/hu.err")]"

# --- 16. p57-4: a waiting turn end with nothing running records the lead's own wait, never the engine's ---
# seed16 <stem> [session]: a rollout whose latest lead-entry names the session (none: no session); waits16 <stem>: the
# reason of each lead-wait line ("" for the closing form); waiting16 <stem> <reason or -> [running]: the status line
seed16() {
  mkro "$1"
  if [ -n "${2:-}" ]; then python3 "$RRPY" emit --rollout "$1" --kind lead-entry --json "{\"by\":\"stage\",\"session\":\"$2\"}" --ts 2026-11-02T05:00:00Z
  else python3 "$RRPY" emit --rollout "$1" --kind lead-entry --json '{"by":"stage"}' --ts 2026-11-02T05:00:00Z; fi
}
waits16() { python3 -c 'import json,sys
try: L = [json.loads(x) for x in open(sys.argv[1]) if x.strip()]
except FileNotFoundError: L = []
print(json.dumps([d.get("reason", "") for d in L if d.get("kind") == "lead-wait"]))' "$THREAD_EVENTS_DIR/$1.jsonl"; }
waiting16() {
  local r=""; [ "$2" = - ] || r=" reason=\"$2\""
  printf 'ROLLOUT-STATUS: %s merged=1/3 running=%s state=waiting%s' "$1" "${3:-0}" "$r"
}
em16() { python3 "$RRPY" emit --rollout "$1" --kind "$2" ${4:+--task "$4"} --json "$3"; }
AUDIT16="awaiting lint-debt fix on main"
T="$TMP/t16.jsonl"; : > "$T"
# 16a: the audit's line, the lane free: one lead-wait with its reason; the same line at the next turn writes none
seed16 w16a S16
run_driver_msg "$(waiting16 w16a "$AUDIT16")" "$T" S16
[ -z "$OUT" ] && [ "$(waits16 w16a)" = "[\"$AUDIT16\"]" ] && ok "16a: the lead's own wait: one lead-wait, stdout empty" || fail "16a: out=[$OUT] waits=$(waits16 w16a)"
run_driver_msg "$(waiting16 w16a "$AUDIT16")" "$T" S16
[ "$(waits16 w16a)" = "[\"$AUDIT16\"]" ] && ok "16a: the same wait at the next turn writes none" || fail "16a: repeat: $(waits16 w16a)"
# 16a2: a reason whose 200th character is a space is cut then stripped, so it equals its stored line at the next turn
LONG16="$(printf 'w%.0s' $(seq 1 199)) tail"
seed16 w16a2 S16
run_driver_msg "$(waiting16 w16a2 "$LONG16")" "$T" S16
run_driver_msg "$(waiting16 w16a2 "$LONG16")" "$T" S16
[ "$(waits16 w16a2)" = "[\"${LONG16:0:199}\"]" ] && ok "16a2: a reason cut at a space is one lead-wait across turns" || fail "16a2: $(waits16 w16a2)"
# 16b: an engine reason, or none, writes nothing with no open wait; with one open it closes it once
for r in "trickle: 2/2 tasks running on this Mac" -; do
  seed16 w16b S16
  run_driver_msg "$(waiting16 w16b "$r")" "$T" S16
  [ "$(waits16 w16b)" = "[]" ] && ok "16b: [$r] with no open wait writes nothing" || fail "16b: [$r] no open wait: $(waits16 w16b)"
  run_driver_msg "$(waiting16 w16b "$AUDIT16")" "$T" S16
  run_driver_msg "$(waiting16 w16b "$r")" "$T" S16
  run_driver_msg "$(waiting16 w16b "$r")" "$T" S16
  [ "$(waits16 w16b)" = "[\"$AUDIT16\", \"\"]" ] && ok "16b: [$r] closes the open wait once" || fail "16b: [$r] close: $(waits16 w16b)"
  rm -f "$THREAD_EVENTS_DIR/w16b.jsonl"
done
# 16c: another own reason writes a new line; the same reason after a slot-taken, or after an answer-recorded, writes again
seed16 w16c S16
run_driver_msg "$(waiting16 w16c "$AUDIT16")" "$T" S16
run_driver_msg "$(waiting16 w16c "awaiting next on a heavily loaded Mac")" "$T" S16
em16 w16c slot-taken '{"settings":{"parallel_ceiling":2}}' a; em16 w16c slot-freed '{"outcome":"ready"}' a
run_driver_msg "$(waiting16 w16c "awaiting next on a heavily loaded Mac")" "$T" S16
em16 w16c answer-recorded '{"answerKind":"needs-you","form":"hand-back"}' a
run_driver_msg "$(waiting16 w16c "awaiting next on a heavily loaded Mac")" "$T" S16
[ "$(waits16 w16c)" = "[\"$AUDIT16\", \"awaiting next on a heavily loaded Mac\", \"awaiting next on a heavily loaded Mac\", \"awaiting next on a heavily loaded Mac\"]" ] \
  && ok "16c: a new reason is a new line, and a slot-taken or an answer-recorded ends the wait" || fail "16c: $(waits16 w16c)"
# 16d (the measured shape): a free-form reason while the lane is held, or a hold is open, writes none
seed16 w16d S16; em16 w16d lane-taken '{}' a
run_driver_msg "$(waiting16 w16d "merge-task in flight for PR #5")" "$T" S16
seed16 w16d2 S16; em16 w16d2 hold-started '{"hold":"race"}' a
run_driver_msg "$(waiting16 w16d2 "merge-task in flight for PR #5")" "$T" S16
[ "$(waits16 w16d)$(waits16 w16d2)" = "[][]" ] && ok "16d: under a held lane or an open race hold: no lead-wait" || fail "16d: $(waits16 w16d) $(waits16 w16d2)"
# 16e: whose turn end: another session's line opens nothing and closes nothing; a record whose entry names none writes
seed16 w16e S16
run_driver_msg "$(waiting16 w16e "$AUDIT16")" "$T" S16-other
[ "$(waits16 w16e)" = "[]" ] && ok "16e: another session's own wait writes none" || fail "16e: other session: $(waits16 w16e)"
run_driver_msg "$(waiting16 w16e "$AUDIT16")" "$T" S16
run_driver_msg "$(waiting16 w16e "trickle: 2/2 tasks running on this Mac")" "$T" S16-other
[ "$(waits16 w16e)" = "[\"$AUDIT16\"]" ] && ok "16e: another session's engine line closes nothing" || fail "16e: close: $(waits16 w16e)"
seed16 w16e2
run_driver_msg "$(waiting16 w16e2 "$AUDIT16")" "$T" S16-any
[ "$(waits16 w16e2)" = "[\"$AUDIT16\"]" ] && ok "16e: a latest entry naming no session keeps the rule" || fail "16e: no session: $(waits16 w16e2)"
# 16g (p69-4): a reason's class: an engine-class reason (a hand-over's drain) opens no own wait; a Stage quiet's writes
# class quiet (16a's audit line class question); an engine-class turn end after it closes the open wait once
classes16() { python3 -c 'import json,sys
print(json.dumps([d.get("class", "") for d in (json.loads(x) for x in open(sys.argv[1]) if x.strip()) if d.get("kind") == "lead-wait"]))' "$THREAD_EVENTS_DIR/$1.jsonl"; }
HAND16="hand-over: draining (a Lead hand-over)"; QUIET16="holding launches until the 13:45 Lunch restart passes"
seed16 w16g S16
run_driver_msg "$(waiting16 w16g "$HAND16")" "$T" S16
[ "$(waits16 w16g)" = "[]" ] && ok "16g: an engine-class reason with no open wait writes nothing" || fail "16g: engine: $(waits16 w16g)"
run_driver_msg "$(waiting16 w16g "$QUIET16")" "$T" S16
run_driver_msg "$(waiting16 w16g "$HAND16")" "$T" S16
run_driver_msg "$(waiting16 w16g "$HAND16")" "$T" S16
[ "$(waits16 w16g)" = "[\"$QUIET16\", \"\"]" ] && [ "$(classes16 w16g)" = '["quiet", ""]' ] && [ "$(classes16 w16a)" = '["question"]' ] \
  && ok "16g: a quiet reason writes class quiet, a question class question; an engine-class end closes it once" \
  || fail "16g: $(waits16 w16g) $(classes16 w16g) $(classes16 w16a)"
# 16f: running above 0, a transcript-fallback match, a serial note, a standing pause, an open usage-limit stop, an empty
# record and a missing note: no lead-wait
seed16 w16f S16
run_driver_msg "$(waiting16 w16f "$AUDIT16" 1)" "$T" S16
assistant_line "$(waiting16 w16f "$AUDIT16")" > "$TMP/t16f.jsonl"; run_driver "$TMP/t16f.jsonl" S16
mkro w16s "shape: serial"; em16 w16s lead-entry '{"by":"stage","session":"S16"}'
run_driver_msg "$(waiting16 w16s "$AUDIT16")" "$T" S16
seed16 w16p S16; em16 w16p paused '{"mode":"hard"}'
run_driver_msg "$(waiting16 w16p "$AUDIT16")" "$T" S16
seed16 w16u S16; em16 w16u stopped '{"cause":"usage-limit","inferred":false,"calls":[]}'
run_driver_msg "$(waiting16 w16u "$AUDIT16")" "$T" S16
mkro w16x
run_driver_msg "$(waiting16 w16x "$AUDIT16")" "$T" S16
run_driver_msg "$(waiting16 w16none "$AUDIT16")" "$T" S16
[ "$(waits16 w16f)$(waits16 w16s)$(waits16 w16p)$(waits16 w16u)$(waits16 w16x)" = "[][][][][]" ] && [ ! -e "$THREAD_EVENTS_DIR/w16none.jsonl" ] \
  && ok "16f: running=1, the fallback, a serial note, a pause, an open stop, an empty record, no note: none" \
  || fail "16f: $(waits16 w16f)$(waits16 w16s)$(waits16 w16p)$(waits16 w16u)$(waits16 w16x)"

rm -rf "$TMP"
if [ "$FAILURES" -eq 0 ]; then echo; echo "ALL PASS"; else echo; echo "$FAILURES FAILURE(S)"; exit 1; fi
