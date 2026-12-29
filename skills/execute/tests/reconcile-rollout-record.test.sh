#!/usr/bin/env bash
# p15-2: every Slot and Integration-lane transition of a rollout lands in its Run record as it happens
# (ADR 0032). A fixture rollout `ro` (parallel_ceiling 2, the three round caps stamped) is driven through
# start -> reconcile -> integrate -> merge, a set-aside, a live ceiling edit, merge and race holds, a Lost-call
# resume, the integrate-call path, a hand-back, a signed gate, a quota stall, a read-only approval, `resume`,
# `defer` and the halts; side rollouts cover the pauses, a carry, the idle-slots reasons and (p21-2) the human acts
# (record-answer, approve-gates, hand-back's via) and the RACE decisions a verb consumes. Each leg asserts
# the `kind:task` sequence it appended and the key fields; the last legs check that --dry-run records nothing
# (each verb then runs without it and must record), that an unwritable events dir changes no verb's exit,
# stdout or non-record stderr, and run the pairing checker (run_record.py's reader rules) over the whole
# record. Temp dirs only.
#
# This suite reads the record, so it keeps its own THREAD_EVENTS_DIR and ignores THREAD_TEST_EVENTS_DIR (the
# knob tests/run.sh honours to run every other suite against an unwritable events dir).
# Usage: bash reconcile-rollout-record.test.sh   (exit 0 = pass)
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
unset $(git rev-parse --local-env-vars 2>/dev/null)   # the Project roots are git checkouts (p26-3)

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
LI="$HERE/../scripts/lead-integrate.py"
. "$HERE/../../../tests/lib/rollout-fixtures.sh"   # away_file
. "$HERE/../../../tests/lib/arm-root.sh"   # arm_root: a root mark-started arms against (p77-2)
TMP="$(mktemp -d)"
TMP="$(cd "$TMP" && pwd -P)"
trap 'rm -rf "$TMP"' EXIT
# Calls that reach rollout-settings.py read ~/.config/thread/rollouts.toml: HOME is an empty dir (p15-4's rule).
export HOME="$TMP/home"; mkdir -p "$HOME"
unset CLAUDE_CODE_SESSION_ID CLAUDE_CONFIG_DIR
EV="$TMP/events"
export THREAD_EVENTS_DIR="$EV"   # the Run record (run_record.py, ADR 0032) stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
export THREAD_GIT_ENV_DIR="$TMP/git-env"  # mark-started's canary arm (p26-3) keeps its records in temp
# J is a session's workflows/ dir; bind-run accepts it while a call is in flight because the session holds that
# run's transcript dir, subagents/workflows/<runId>/, which the Workflow tool creates at launch (p27-3).
V="$TMP/vault"; SESS="$TMP/sess"; J="$SESS/workflows"
mkdir -p "$V" "$J" "$EV"
for r in wf_a1 wf_d1 wf_d2 wf_e1 wf_r1 wf_r2 wf_c1 wf_q1; do mkdir -p "$SESS/subagents/workflows/$r"; done
NOW=2026-10-05T10:00:00Z
PR=https://github.com/o/r/pull
A40=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa; B40=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb; C40=cccccccccccccccccccccccccccccccccccccccc

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) ok y y "$3";; *) ok "$1" "*$2*" "$3";; esac; }

# mkro <stem> [frontmatter lines...] — a rollout note in $V
mkro() {
  local s=$1; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s`\n\n## Queue\n\n' "$TMP/root"; } > "$V/$s.md"
  arm_root "$s" "$TMP/root"
}
# mkt <slug> <rollout> <status> [frontmatter lines...] — a task note in $V
mkt() {
  local s=$1 ro=$2 st=$3; shift 3
  { printf -- '---\ntags: [task]\nstatus: %s\nscope: cross-cutting\n' "$st"
    [ "$ro" = "-" ] || printf 'rollout: "[[%s]]"\n' "$ro"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nbody of %s\n' "$s"; } > "$V/$s.md"
  [ "$ro" = "-" ] || printf -- '- [[%s]]\n' "$s" >> "$V/$ro.md"
}
# section <rollout> <text>: insert a body section above `## Queue` (mkt appends queue lines at the end)
section() {
  python3 - "$V/$1.md" "$2" <<'PY'
import sys
p, text = sys.argv[1:]
t = open(p).read()
open(p, "w").write(t.replace("## Queue\n", text.rstrip("\n") + "\n\n## Queue\n", 1))
PY
}
fm() { grep -m1 "^$2:" "$V/$1.md" || echo "<none>"; }
setfm() {  # setfm <note> <key> <value>: replace or add a frontmatter line
  python3 - "$V/$1.md" "$2" "$3" <<'PY'
import re, sys
p, k, v = sys.argv[1:]
t = open(p).read()
head, body = t.split("\n---\n", 1)
lines = head.split("\n")
pat = re.compile(r"^%s:" % re.escape(k))
idx = [i for i, l in enumerate(lines) if pat.match(l)]
if idx:
    lines[idx[0]] = "%s: %s" % (k, v)
else:
    lines.append("%s: %s" % (k, v))
open(p, "w").write("\n".join(lines) + "\n---\n" + body)
PY
}
rrs() { python3 "$SCRIPT" "$@"; }
recf() { echo "$EV/$1.jsonl"; }
cnt() { if [ -f "$(recf "$1")" ]; then wc -l < "$(recf "$1")" | tr -d ' '; else echo 0; fi; }
# since <rollout> <n> [py expr over d]: the events appended after line n, one `kind:task` (or the expr) each
since() {
  python3 - "$(recf "$1")" "$2" "${3:-}" <<'PY'
import json, sys
path, n, expr = sys.argv[1], int(sys.argv[2]), sys.argv[3]
try:
    lines = open(path).read().splitlines()
except FileNotFoundError:
    lines = []
out = []
for raw in lines[n:]:
    d = json.loads(raw)
    out.append(json.dumps(eval(expr), separators=(",", ":"), sort_keys=True) if expr else "%s:%s" % (d["kind"], d["task"] or "-"))
print(" ".join(out))
PY
}
# row <file>: reconcile a result JSON file
row() { rrs reconcile --result "$1" --tasks-dir "$V" --now "${2:-$NOW}"; }
# lead <slug> <kind> <reason>: the lead's own set-aside row, reconciled
lead() { printf '%s' "$3" | python3 "$LI" set-aside --note "$V/$1.md" --kind "$2" | rrs reconcile --result - --tasks-dir "$V" --now "$NOW"; }
irow() {  # irow <slug> <status> <outcome> <path> <triggers json> <startedAt> [diag]: an integrate-call row file
  python3 - "$TMP/row-$1.json" "$@" <<'PY'
import json, sys
out, slug, status, outcome, path, triggers, started = sys.argv[1:8]
diag = sys.argv[8] if len(sys.argv) > 8 else ""
row = {"slug": slug, "status": status, "prUrl": "https://github.com/o/r/pull/7", "reviewRoundsUsed": 1, "rung": "",
       "blockerDiagnosis": diag,
       "integration": {"outcome": outcome, "path": path, "anchor": {"headSha": "a" * 40}, "headSha": "b" * 40,
                       "baseSha": "c" * 40, "triggers": json.loads(triggers),
                       "metrics": {"startedAt": started, "waitMinutes": 3, "durationMinutes": 2}}}
json.dump({"rolloutSlug": "ro", "tasks": [row]}, open(out, "w"))
PY
  echo "$TMP/row-$1.json"
}
trow() {  # trow <slug> <json fields>: a task-call row file
  python3 -c 'import json, sys; d = {"slug": sys.argv[2], "rung": ""}; d.update(json.loads(sys.argv[3])); json.dump({"rolloutSlug": "ro", "tasks": [d]}, open(sys.argv[1], "w"))' \
    "$TMP/trow-$1.json" "$1" "$2"
  echo "$TMP/trow-$1.json"
}

mkro ro "parallel_ceiling: 2" "max_review_rounds: 4" "max_iterations: 3" "max_plan_rounds: 3"

echo "== 1. next starts a and b; mark-started records slot-taken; bind-run records run-bound"
mkt a ro open; mkt b ro open
out=$(rrs next --rollout "$V/ro.md" --tasks-dir "$V" --running "" --now "$NOW" 2>&1)
ok "$(printf '%s' "$out" | python3 -c 'import json,sys; print(json.load(sys.stdin)["start"])')" "['a', 'b']" "next starts a and b"
ok "$(cnt ro)" 0 "next records nothing with no free slot"
setfm a status in_progress; setfm b status in_progress
M=$(cnt ro)
rrs mark-started --tasks a,b --rollout "$V/ro.md" --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ro "$M")" "slot-taken:a slot-taken:b" "two slot-taken"
ok "$(since ro "$M" 'd["settings"]')" \
  '{"max_iterations":3,"max_plan_rounds":3,"max_review_rounds":4,"parallel_ceiling":2} {"max_iterations":3,"max_plan_rounds":3,"max_review_rounds":4,"parallel_ceiling":2}' \
  "settings: the ceiling and the three caps"
ok "$(since ro "$M" 'd["start"]')" '"start" "start"' "start=start"
ok "$(since ro "$M" 'd["ts"]')" '"2026-10-05T10:00:00.000Z" "2026-10-05T10:00:00.000Z"' "ts is --now"
M=$(cnt ro)
ok "$(rrs bind-run --tasks a --run-id wf_a1 --call task --journal-dir "$J" --tasks-dir "$V" --now "$NOW" >/dev/null; echo $?)" 0 "bind-run exits 0"
ok "$(since ro "$M")" "run-bound:a" "run-bound"
ok "$(since ro "$M" '[d["runId"], d["journalDir"], d["call"], "resumedFrom" in d]')" "[\"wf_a1\",\"$J\",\"task\",false]" "run-bound fields"

echo "== 2. reconcile a (review + PR) -> slot-freed(ready), ready(pr)"
M=$(cnt ro)
ra='{"status":"review","prUrl":"'"$PR/1"'","reviewRoundsUsed":1}'   # bash 3.2: no escaped quotes inside "$(...)"
row "$(trow a "$ra")" 2026-10-05T10:05:00Z >/dev/null
ok "$(since ro "$M")" "slot-freed:a ready:a" "slot-freed, ready"
ok "$(since ro "$M" '[d.get("outcome"), d.get("pr")]')" "[\"ready\",null] [null,\"$PR/1\"]" "outcome ready, pr"
M=$(cnt ro)
row "$TMP/trow-a.json" 2026-10-05T10:06:00Z >/dev/null
ok "$(since ro "$M")" "" "a re-reconcile records nothing"

echo "== 3. the lead's clean path: lane-taken, a merge hold, mark-done -> lane-freed(merge), merged"
M=$(cnt ro)
rrs mark-integrating --tasks a --tasks-dir "$V" --now 2026-10-05T10:10:00Z >/dev/null
rrs log-integration --tasks a --started 2026-10-05T10:10+00:00 --anchor $A40 --head $B40 --base $C40 --tasks-dir "$V" --now 2026-10-05T10:15:00Z >/dev/null
o1=$(rrs hold --tasks a --hold merge --state start --tasks-dir "$V"); o2=$(rrs hold --tasks a --hold merge --state start --tasks-dir "$V")
ok "$o1|$o2" "a: hold-started merge [written]|a: hold-started merge [no-change]" "a second start is skipped"
rrs hold --tasks a --hold merge --state end --tasks-dir "$V" >/dev/null
ok "$(rrs hold --tasks a --hold merge --state end --tasks-dir "$V")" "a: hold-ended merge [no-change]" "an end with no open hold is skipped"
rrs mark-done --tasks a --tasks-dir "$V" --now 2026-10-05T10:20:00Z >/dev/null
ok "$(since ro "$M")" "lane-taken:a hold-started:a hold-ended:a lane-freed:a merged:a" "lane, hold, merge"
ok "$(since ro "$((M+3))" '[d.get("release"), d.get("path"), d.get("triggers"), d.get("conflict"), d.get("pr")]')" \
  "[\"merge\",\"lead\",[],false,null] [null,null,null,null,\"$PR/1\"]" "lane-freed(merge, path lead, triggers [], conflict false), merged pr"
M=$(cnt ro)
rrs mark-done --tasks a --tasks-dir "$V" >/dev/null
ok "$(since ro "$M")" "" "a repeated mark-done records nothing"

echo "== 4. reconcile b blocked -> slot-freed(set-aside), set-aside(implement, blocked, run)"
M=$(cnt ro)
row "$(trow b '{"status":"blocked","blockerDiagnosis":"the tests fail on X"}')" >/dev/null
ok "$(since ro "$M")" "slot-freed:b set-aside:b" "slot-freed, set-aside"
ok "$(since ro "$M" '[d.get("outcome"), d.get("stage"), d.get("reasonClass"), d.get("setAsideAt")]')" \
  '["set-aside",null,null,null] [null,"implement","blocked","run"]' "set-aside fields"

echo "== 5. a live ceiling edit 2 -> 3: slot-taken and idle-slots carry it"
setfm ro parallel_ceiling 3
mkt c ro in_progress
M=$(cnt ro)
rrs mark-started --tasks c --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ro "$M" 'd["settings"]["parallel_ceiling"]')" "3" "slot-taken reads ceiling 3"
M=$(cnt ro)
rrs next --rollout "$V/ro.md" --tasks-dir "$V" --running c --now "$NOW" >/dev/null
ok "$(since ro "$M")" "idle-slots:-" "next records idle-slots"
ok "$(since ro "$M" '[d["reason"], d["free"], d["settings"]["parallel_ceiling"]]')" '["awaiting-hand-back",2,3]' "awaiting-hand-back, 2 free, ceiling 3"

echo "== 6. a Lost-call resume, then a dead call"
mkt d ro in_progress
rrs mark-started --tasks d --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
rrs bind-run --tasks d --run-id wf_d1 --call task --journal-dir "$J" --tasks-dir "$V" >/dev/null
rrs bind-run --tasks d --run-id wf_d2 --call task --resumed-from wf_d1 --journal-dir "$J" --tasks-dir "$V" >/dev/null
ok "$(since ro "$M" '[d["runId"], d.get("resumedFrom")]')" '["wf_d1",null] ["wf_d2","wf_d1"]' "run-bound resumedFrom"
M=$(cnt ro)
lead d own 'workflow call failed: no result row' >/dev/null
ok "$(since ro "$M")" "slot-freed:d set-aside:d" "dead call: slot-freed, set-aside"
ok "$(since ro "$M" '[d.get("outcome"), d.get("stage"), d.get("reasonClass"), d.get("setAsideAt")]')" \
  '["lost",null,null,null] [null,"implement","call-failed","run"]' "lost; implement, call-failed, run"

echo "== 7. the integrate-call path: the lane is held through the integrated row to the merge"
mkt e ro review "pr: $PR/7" "ready: 2026-10-05T09:00+00:00"
M=$(cnt ro)
rrs mark-integrating --tasks e --tasks-dir "$V" --now "$NOW" >/dev/null
rrs bind-run --tasks e --run-id wf_e1 --call integrate --journal-dir "$J" --tasks-dir "$V" >/dev/null
row "$(irow e review integrated integrator '["conflict"]' 2026-10-05T10:01:00Z)" >/dev/null
ok "$(fm e integrating)" "<none>" "the integrated row removed integrating:"
ok "$(rrs hold --tasks e --hold merge --state start --tasks-dir "$V")" "e: hold-started merge [written]" "a merge hold is accepted after the integrated row"
rrs hold --tasks e --hold merge --state end --tasks-dir "$V" >/dev/null
rrs mark-done --tasks e --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ro "$M")" "lane-taken:e run-bound:e hold-started:e hold-ended:e lane-freed:e merged:e" "integrate path"
ok "$(since ro "$((M+4))" '[d.get("release"), d.get("path"), d.get("triggers"), d.get("conflict")]' | cut -d' ' -f1)" \
  '["merge","integrator",["conflict"],true]' "lane-freed(merge, integrator, [conflict], conflict true)"

echo "== 8. free-lane after an integrated row; free-lane on a non-holder"
mkt f ro review "pr: $PR/8" "ready: 2026-10-05T09:00+00:00"
M=$(cnt ro)
rrs mark-integrating --tasks f --tasks-dir "$V" --now "$NOW" >/dev/null
row "$(irow f review integrated integrator '[]' 2026-10-05T10:01:00Z)" >/dev/null
ok "$(rrs free-lane --tasks f --tasks-dir "$V" >/dev/null; echo $?)" 0 "free-lane exits 0"
ok "$(since ro "$M")" "lane-taken:f lane-freed:f" "lane-freed"
ok "$(since ro "$((M+1))" 'd["release"]')" '"halt"' "release halt"
M=$(cnt ro)
ok "$(rrs free-lane --tasks b --tasks-dir "$V" 2>/dev/null; echo $?)" 1 "free-lane on a non-holder exits 1"
ok "$(since ro "$M")" "" "and records nothing"

echo "== 9. an integrate call's Lost-call resume binds as integrate"
mkt x ro review "pr: $PR/9" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks x --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
rrs bind-run --tasks x --run-id wf_r1 --call integrate --journal-dir "$J" --tasks-dir "$V" >/dev/null
ok "$(rrs bind-run --tasks x --run-id wf_r2 --call integrate --resumed-from wf_r1 --journal-dir "$J" --tasks-dir "$V" >/dev/null; echo $?)" 0 "the resume binds"
ok "$(since ro "$M" '[d["runId"], d["call"], d.get("resumedFrom")]')" '["wf_r1","integrate",null] ["wf_r2","integrate","wf_r1"]' "call integrate, resumedFrom wf_r1"
M=$(cnt ro)
ok "$(rrs bind-run --tasks b --run-id wf_b9 --call integrate --journal-dir "$J" --tasks-dir "$V" 2>/dev/null; echo $?)" 1 "bind-run integrate on a non-holder exits 1"
ok "$(rrs bind-run --tasks x --run-id wf_x9 --call task --journal-dir "$J" --tasks-dir "$V" 2>/dev/null; echo $?)" 1 "bind-run task on a note not in_progress exits 1"
ok "$(rrs bind-run --tasks x --run-id run_1 --call integrate --journal-dir "$J" --tasks-dir "$V" 2>/dev/null; echo $?)" 2 "a runId without wf_ is usage (exit 2)"
ok "$(rrs bind-run --tasks x --run-id wf_a..b --call integrate --journal-dir "$J" --tasks-dir "$V" 2>/dev/null; echo $?)" 2 "a runId with .. is usage"
ok "$(rrs bind-run --tasks x --run-id wf_r3 --call integrate --tasks-dir "$V" 2>&1; echo "rc=$?")" "ERROR: bind-run: x: CLAUDE_CODE_SESSION_ID is not set (pass --journal-dir <abs>); nothing written
rc=1" "no session id and no --journal-dir: exit 1, the ERROR line"
mkdir -p "$TMP/cfg/projects/-proj"; : > "$TMP/cfg/projects/-proj/sess-1.jsonl"
ok "$(CLAUDE_CONFIG_DIR="$TMP/cfg" CLAUDE_CODE_SESSION_ID=sess-1 rrs bind-run --tasks x --run-id wf_r3 --call integrate --tasks-dir "$V" --dry-run)" \
  "x: run-bound wf_r3 call=integrate journalDir=$TMP/cfg/projects/-proj/sess-1/workflows (dry-run)" "journalDir derived from the session's transcript"
mkdir -p "$TMP/cfg/projects/-other"; : > "$TMP/cfg/projects/-other/sess-1.jsonl"   # p55-4: the lookup is _session_transcript's
ok "$(CLAUDE_CONFIG_DIR="$TMP/cfg" CLAUDE_CODE_SESSION_ID=sess-1 rrs bind-run --tasks x --run-id wf_r3 --call integrate --tasks-dir "$V" --dry-run 2>&1; echo "rc=$?")" "ERROR: bind-run: x: 2 transcripts match $TMP/cfg/projects/*/sess-1.jsonl, not one (pass --journal-dir <abs>); nothing written
rc=1" "two transcripts of the session: exit 1, the ERROR line"
ok "$(since ro "$M")" "" "refusals and a dry-run record nothing"

echo "== 9b. bind-run refuses a --journal-dir with no journal and no run subdir (p27-3)"
mkro bj
mkt bt bj review "pr: $PR/90" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks bt --tasks-dir "$V" --now "$NOW" >/dev/null
TD="$SESS/subagents/workflows/wf_bj1"; mkdir -p "$TD"; : > "$TD/journal.jsonl"
M=$(cnt bj)
out=$(rrs bind-run --tasks bt --run-id wf_bj1 --call integrate --journal-dir "$TD" --tasks-dir "$V" 2>&1); rc=$?
ok "$rc" 1 "the Workflow tool's Transcript dir is refused (exit 1)"
has "$out" "ERROR: bind-run: bt: --journal-dir $TD holds no wf_bj1.json" "the refusal names the dir and the journal it lacks"
has "$out" "pass the session's workflows/ dir, $J" "the refusal names the session's workflows/ dir"
ok "$(printf '%s\n' "$out" | wc -l | tr -d ' ')" 1 "one ERROR line"
out=$(rrs bind-run --tasks bt --run-id wf_bj1 --call integrate --journal-dir "$SESS/subagents/workflows" --tasks-dir "$V" 2>&1); rc=$?
ok "$rc" 1 "the Transcript dir's parent, subagents/workflows/, is refused too"
has "$out" "pass the session's workflows/ dir, $J" "and names the session's workflows/ dir"
mkdir -p "$TMP/elsewhere"
out=$(rrs bind-run --tasks bt --run-id wf_bj1 --call integrate --journal-dir "$TMP/elsewhere" --tasks-dir "$V" 2>&1); rc=$?
ok "$rc" 1 "a dir that holds no journal and whose session holds no run subdir is refused"
has "$out" "pass the session's workflows/ dir" "and points at the workflows/ dir"
ok "$(rrs bind-run --tasks bt --run-id wf_bj9 --call integrate --journal-dir "$J" --tasks-dir "$V" 2>/dev/null; echo $?)" 1 \
  "the workflows/ dir is refused for a runId the session never launched"
ok "$(rrs bind-run --tasks bt --run-id wf_bj1 --call integrate --journal-dir "$TMP/missing" --tasks-dir "$V" 2>/dev/null; echo $?)" 1 \
  "a dir that does not exist is refused"
ok "$(since bj "$M")" "" "the refusals record nothing"
ok "$(rrs bind-run --tasks bt --run-id wf_bj1 --call integrate --journal-dir "$J/" --tasks-dir "$V" --now "$NOW" | head -n 1)" \
  "bt: run-bound wf_bj1 call=integrate journalDir=$J" "the session's workflows/ dir is accepted while the call is in flight"
ok "$(since bj "$M" '[d["runId"], d["journalDir"], d["call"]]')" "[\"wf_bj1\",\"$J\",\"integrate\"]" "run-bound records the workflows/ dir"
mkdir -p "$TMP/landed"
python3 -c 'import json, sys; json.dump({"runId": "wf_bj2", "status": "completed"}, open(sys.argv[1], "w"))' "$TMP/landed/wf_bj2.json"
ok "$(rrs bind-run --tasks bt --run-id wf_bj2 --call integrate --journal-dir "$TMP/landed" --tasks-dir "$V" --dry-run)" \
  "bt: run-bound wf_bj2 call=integrate journalDir=$TMP/landed (dry-run)" "a dir that holds <runId>.json is accepted"
python3 -c 'import json, sys; json.dump({"runId": "wf_bj1", "status": "completed", "totalTokens": 4321, "durationMs": 9000, "agentCount": 2, "args": {}}, open(sys.argv[1], "w"))' "$J/wf_bj1.json"
out=$(rrs fold-journals --rollout bj 2>&1)
has "$out" "folded wf_bj1 [[bt]] integrate status=completed tokens=4321 durationMs=9000 agents=2" "fold-journals folds the call once its journal lands"
has "$out" "fold-journals: bj: 1 folded, 0 already folded, 0 unchanged, 0 warnings" "no journal warning"

echo "== 9c. each launch's bind-run is printed whole, the runId its only blank, and runs as printed (p83-2, ADR 0085 d7)"
mkro bl; mkt bl1 bl in_progress; mkt bl2 bl in_progress; mkt bl3 bl review "pr: $PR/91" "ready: 2026-10-05T09:00+00:00"
mkdir -p "$TMP/cfg2/projects/-proj"; : > "$TMP/cfg2/projects/-proj/sess-2.jsonl"
# msl <slug> [flags…]: mark-started's printed bind-run command. run_as <command> <runId>: it, run with the blank filled.
msl() { local t=$1; shift; rrs mark-started --tasks "$t" --rollout "$V/bl.md" --tasks-dir "$V" --now "$NOW" "$@" 2>"$TMP/ms.err" | sed -n "s/^$t: bind-run //p"; }
run_as() { CLAUDE_CONFIG_DIR="$TMP/cfg2" CLAUDE_CODE_SESSION_ID=sess-2 bash -c "${1/<runId>/$2}"; }
c=$(msl bl1)
ok "$c" "python3 $(python3 -c 'import os,sys; print(os.path.realpath(sys.argv[1]))' "$SCRIPT") bind-run --tasks bl1 --tasks-dir $V --call task --run-id '<runId>' || true" \
  "mark-started prints a start's bind-run whole"
run_as "$c" wf_l1 >/dev/null
run_as "$(msl bl1 --start resume)" wf_l2 >/dev/null
run_as "$(msl bl2 --start revise)" wf_l3 >/dev/null
rrs mark-integrating --tasks bl3 --tasks-dir "$V" --now "$NOW" >/dev/null
o4=$(rrs bind-run --tasks bl3 --run-id wf_l4 --call integrate --journal-dir "$J" --tasks-dir "$V" 2>/dev/null)
ok "$o4" "" "a refused bind prints no resume line"
mkdir -p "$SESS/subagents/workflows/wf_l4"
o4=$(rrs bind-run --tasks bl3 --run-id wf_l4 --call integrate --journal-dir "$J" --tasks-dir "$V")
run_as "$(sed -n 's/^bl3: bind-run on a resume //p' <<< "$o4")" wf_l5 >/dev/null
ok "$(python3 - "$(recf bl)" <<'PY'
import json, sys
for d in map(json.loads, open(sys.argv[1])):
    if d["kind"] == "run-bound":
        print(d["task"], d["runId"], d["call"], d.get("resumedFrom", "-"))
PY
)" "bl1 wf_l1 task -
bl1 wf_l2 task wf_l1
bl2 wf_l3 revise -
bl3 wf_l4 integrate -
bl3 wf_l5 integrate wf_l4" "a start, its resume, a seeded revise and an integrate call's resume each bind as printed"
mkt bl4 bl in_progress
ok "$(msl bl4 --start resume)|$(grep -c '^WARN: mark-started: bl4: the Run record binds no task call' "$TMP/ms.err")" "|1" "a resume of a call never bound: no line, one WARN"
for t in bl1 bl2 bl3 bl4; do setfm "$t" status done; done   # the Trickle counts every live task in $V: leave § 21 none

echo "== 10. a rejected integrate row -> lane-freed(reject) only"
M=$(cnt ro)
row "$(irow x blocked rejected integrator '["red"]' 2026-10-05T10:30:00Z $'revise: rejected at Integration re-review \xe2\x80\x94 revise on the branch, then re-integrate\n\nRound 1 (Integration) rejection:\n- fix y')" >/dev/null
ok "$(since ro "$M")" "lane-freed:x" "lane-freed only"
ok "$(since ro "$M" '[d["release"], d["path"], d["triggers"], d["conflict"]]')" '["reject","integrator",["red"],false]' "release reject"

echo "== 10b. a rejected integrate row that ends review-blocked -> lane-freed(reject), set-aside(integrate, review-rounds, run)"
mkt xb ro review "pr: $PR/10" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks xb --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
row "$(irow xb review-blocked rejected integrator '["red"]' 2026-10-05T10:31:00Z 'out of review rounds')" >/dev/null
ok "$(since ro "$M")" "lane-freed:xb set-aside:xb" "lane-freed, then set-aside: no seeded revise follows"
ok "$(since ro "$M" '[d.get("release"), d.get("stage"), d.get("reasonClass"), d.get("setAsideAt")]')" \
  '["reject",null,null,null] [null,"integrate","review-rounds","run"]' "release reject; integrate, review-rounds, run"

echo "== 11. merge-task exit 1 (--kind own on a lane holder) -> lane-freed(set-aside), set-aside(integrate, merge-task, run)"
mkt m ro review "pr: $PR/11" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks m --tasks-dir "$V" --now "$NOW" >/dev/null
rrs log-integration --tasks m --started 2026-10-05T10:10+00:00 --anchor $A40 --head $B40 --base $C40 --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
lead m own 'merge-task: PR is CLOSED' >/dev/null
ok "$(since ro "$M")" "lane-freed:m set-aside:m" "lane-freed, set-aside, no slot-freed"
ok "$(since ro "$M" '[d.get("release"), d.get("stage"), d.get("reasonClass"), d.get("setAsideAt")]')" \
  '["set-aside",null,null,null] [null,"integrate","merge-task","run"]' "stage integrate, merge-task, setAsideAt run"
ok "$(since ro "$M" '[d.get("path"), d.get("triggers"), d.get("conflict")]' | cut -d' ' -f1)" '["lead",[],false]' \
  "a lead row's lane-freed reads path, triggers and conflict from the Integration log"

echo "== 12. a gated decline after an integrate call: hold end before the set-aside row"
mkt n ro review "pr: $PR/12" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks n --tasks-dir "$V" --now "$NOW" >/dev/null
row "$(irow n review integrated integrator '["red","conflict"]' 2026-10-05T10:01:00Z)" >/dev/null
M=$(cnt ro)
rrs hold --tasks n --hold merge --state start --tasks-dir "$V" >/dev/null
rrs hold --tasks n --hold merge --state end --tasks-dir "$V" >/dev/null
lead n integration 'merge declined at the --gated hold' >/dev/null
ok "$(since ro "$M")" "hold-started:n hold-ended:n lane-freed:n set-aside:n" "start, end, then the row's events"
ok "$(since ro "$((M+3))" '[d["stage"], d["reasonClass"], d["setAsideAt"]]')" '["integrate","declined","integration"]' "reasonClass declined"
ok "$(since ro "$((M+2))" '[d.get("release"), d.get("path"), d.get("triggers"), d.get("conflict")]' | cut -d' ' -f1)" '["set-aside","integrator",["red","conflict"],true]' \
  "the decline's lane-freed carries the integrated line's path, triggers and conflict"

echo "== 12b. a later Integration's lead row leaves out an earlier Integration's path, triggers and conflict"
# Each note was rejected at an earlier Integration (its 09:00 log line), then re-queued (`ready:` 11:00). This
# Integration writes no log line of its own: a prepare set-aside, then a dead integrate call. One lane holder
# at a time, so the pairing checker reads each holding closed.
requeued() {  # requeued <slug>: a review + PR note re-queued at 11:00 after a 09:00 rejection, now integrating
  mkt $1 ro review "pr: $PR/12" "ready: 2026-10-05T11:00+00:00"
  printf '\n## Integration log\n\n2026-10-05T09:00:00Z rejected path=integrator pr=12 anchor=%s head=%s base=%s %s\n' \
    $A40 $B40 $C40 'wait=3 duration=2 triggers=red,conflict' >> "$V/$1.md"
  rrs mark-integrating --tasks $1 --tasks-dir "$V" --now "$NOW" >/dev/null
}
requeued p1
M=$(cnt ro)
lead p1 integration 'integration: prepare: trouble [git fetch failed]' >/dev/null
ok "$(since ro "$M")" "lane-freed:p1 set-aside:p1" "prepare set-aside: lane-freed, set-aside"
ok "$(since ro "$M" '[d.get("release"), d.get("path"), d.get("triggers"), d.get("conflict")]' | cut -d' ' -f1)" \
  '["set-aside",null,null,null]' "lane-freed carries no path, triggers or conflict from the earlier Integration"
ok "$(since ro "$((M+1))" '[d["stage"], d["reasonClass"]]')" '["integrate","prepare"]' "set-aside stage integrate, reasonClass prepare"
requeued p2
M=$(cnt ro)
lead p2 integration 'workflow call failed: no result row' >/dev/null
ok "$(since ro "$M")" "lane-freed:p2 set-aside:p2" "dead integrate call: lane-freed, set-aside"
ok "$(since ro "$M" '[d.get("release"), d.get("path"), d.get("triggers"), d.get("conflict")]' | cut -d' ' -f1)" \
  '["set-aside",null,null,null]' "a dead integrate call's lane-freed leaves the earlier Integration's fields out"
ok "$(since ro "$((M+1))" '[d["stage"], d["reasonClass"]]')" '["integrate","call-failed"]' "set-aside stage integrate, reasonClass call-failed"

echo "== 12c. an Integration conflict and a verifier red at Integration are named in the Run record (rollout ic)"
# p27-4: an integrate row's set-aside reasonClass is read off its diagnosis's first line (integration_block): the
# conflict marker -> integration-conflict, the red marker -> integration-red, anything else (the escape included)
# -> integration-set-aside. A named conflict's row carries triggers ["conflict"], so lane-freed reads conflict true.
# Side rollout ic, one lane holder at a time, so ro's legs and leg 24's checker over ro are untouched.
mkro ic "parallel_ceiling: 2"
ic() {  # ic <slug> <triggers json> <diag>: a lane holder on ic set aside by an integrate row; prints lane-freed's
        # [release, path, triggers, conflict] and the set-aside's [stage, reasonClass, setAsideAt]
  mkt "$1" ic review "pr: $PR/40" "ready: 2026-10-05T09:00+00:00"
  rrs mark-integrating --tasks "$1" --tasks-dir "$V" --now "$NOW" >/dev/null
  local m; m=$(cnt ic)
  row "$(irow "$1" blocked set-aside integrator "$2" 2026-10-05T10:40:00Z "$3")" >/dev/null
  since ic "$m" '[d["release"], d["path"], d["triggers"], d["conflict"]] if d["kind"] == "lane-freed" else [d["stage"], d["reasonClass"], d["setAsideAt"]] if d["kind"] == "set-aside" else d["kind"]'
}
BRIEF=$'integration: conflict unresolved in a.js, b.js\n\nResolution brief (Integration conflict): merging the latest main conflicted and the integrator could not keep both intents, so it aborted the merge and pushed nothing.\n- Conflicting paths: a.js, b.js\n\nRound 1 rejection:\n- own-run fix'
ok "$(ic ic1 '["conflict"]' "$BRIEF")" '["set-aside","integrator",["conflict"],true] ["integrate","integration-conflict","integration"]' \
  "an Integration conflict: lane-freed conflict true, set-aside integration-conflict"
ok "$(ic ic2 '[]' 'integration: verifier red: make test still red after 3 iterations')" \
  '["set-aside","integrator",[],false] ["integrate","integration-red","integration"]' "a verifier red at Integration: integration-red"
ok "$(ic ic3 '[]' 'integration: something')" '["set-aside","integrator",[],false] ["integrate","integration-set-aside","integration"]' \
  "control: any other Integration set-aside stays integration-set-aside"
ok "$(ic ic4 '[]' 'integration: set aside: verifier red: x')" '["set-aside","integrator",[],false] ["integrate","integration-set-aside","integration"]' \
  "the escaped generic reason stays integration-set-aside"
ok "$(ic ic5 '[]' 'INTEGRATION: Conflict Unresolved in a.js')" '["set-aside","integrator",[],false] ["integrate","integration-conflict","integration"]' \
  "the first line is read lowercased"

echo "== 12d. merge-task's red required check is named merge-gate when it is the stop's own cause (rollout mg)"
# giflab ADR 0012 d4 (schedule step 2.5's merge gate, ADR 0068 d4): a lead `own` row whose reason starts `merge-task`
# reads merge-gate when its own cause (_merge_task_cause: from its last `ERROR:` line, an optional `merge-task:` prefix
# allowed, to the end, or the whole reason with no `ERROR:` line) holds MERGE_GATE_MARK. merge-task.sh prints the mark
# before each infra rerun, so a mark followed by `infra rerun n/m triggered` and then a different `ERROR:` line stays
# merge-task (the auto-retry suite's A5b pins the retry's fixable check on the same cause). Each case
# repeats case 11's setup for its own task and PR (a lane holder, so reconcile emits the set-aside). Side rollout mg,
# one lane holder at a time, so ro's legs and leg 24's checker over ro are untouched.
mkro mg "parallel_ceiling: 2"
mgc() {  # mgc <slug> <pr> <reason> [kind]: merge-task's exit 1 on a lane holder on mg, set aside by the lead's row of
         # that kind (own, else integration); prints the kinds appended, then the set-aside's [stage, reasonClass, setAsideAt]
  mkt "$1" mg review "pr: $PR/$2" "ready: 2026-10-05T09:00+00:00"
  rrs mark-integrating --tasks "$1" --tasks-dir "$V" --now "$NOW" >/dev/null
  rrs log-integration --tasks "$1" --started 2026-10-05T10:10+00:00 --anchor $A40 --head $B40 --base $C40 --tasks-dir "$V" --now "$NOW" >/dev/null
  local m; m=$(cnt mg)
  lead "$1" "${4:-own}" "$3" >/dev/null
  since mg "$m"
  since mg "$m" '[d["stage"], d["reasonClass"], d["setAsideAt"]] if d["kind"] == "set-aside" else None' | sed 's/^null //'
}
MT="$HERE/../scripts/merge-task.sh"
mgok() {  # mgok <slug> <pr> <reason> <class> <label>: the kinds first, so a missing event fails as no event
  local out; out=$(mgc "$1" "$2" "$3")
  ok "$(printf '%s\n' "$out" | sed -n 1p)" "lane-freed:$1 set-aside:$1" "$5: lane-freed, set-aside"
  ok "$(printf '%s\n' "$out" | sed -n 2p)" "[\"integrate\",\"$4\",\"run\"]" "$5: integrate, $4, run"
}
MARK1=$'merge-task: ERROR: a REQUIRED check FAILED on PR #111 (Ralph passed locally, but remote CI is red):\nlint\tfail\t31s\thttps://github.com/o/r/actions/runs/1/job/2\n  Diagnose: gh pr checks 111 -R o/r — push a fix to the branch, re-integrate, then re-run merge-task.sh.'
MARK2=$'merge-task: WARN: engine-snapshot.py guard-pr exited 3 (no snapshot): merging without the Engine snapshot guard\nERROR: a REQUIRED check FAILED on PR #112 (Ralph passed locally, but remote CI is red):\nlint\tfail\t31s\thttps://github.com/o/r/actions/runs/1/job/2'
RERUN=$'  infra-classify: only setup/infra steps failed — transient flake. Re-running failed jobs:\n    - Set up job\n  infra rerun 1/2 triggered — re-watching required checks…'
NEVER=$'merge-task: ERROR: a REQUIRED check FAILED on PR #113 (Ralph passed locally, but remote CI is red):\n'"$RERUN"$'\nERROR: required checks never appeared for PR #113 — no CI runs in flight on its head SHA, nothing is coming'
AGAIN=$'merge-task: ERROR: a REQUIRED check FAILED on PR #114 (Ralph passed locally, but remote CI is red):\n'"$RERUN"$'\nERROR: a REQUIRED check FAILED on PR #114 (Ralph passed locally, but remote CI is red):\n  infra-classify: a genuine (non-infra) step failed — HALTING (fail-closed). Failed steps:\n  Diagnose: gh pr checks 114 -R o/r — push a fix to the branch, re-integrate, then re-run merge-task.sh.'
GATE=$'merge-task: ERROR: a REQUIRED check FAILED on PR #117 (Ralph passed locally, but remote CI is red):\n'"$RERUN"$'\nERROR: PR #117 is BLOCKED but required checks are already green — a NON-check gate is'
mgok mg1 110 'merge-task: PR is CLOSED' merge-task "control: CLOSED stays merge-task"
mgok mg2 111 "$MARK1" merge-gate "a red required check on the first line"
mgok mg3 112 "$MARK2" merge-gate "the mark on line 2, under a WARN first line"
mgok mg4 113 "$NEVER" merge-task "the mark, an infra rerun, then checks that never appeared: the later ERROR wins"
mgok mg5 114 "$AGAIN" merge-gate "the mark, a rerun, the mark again as the last ERROR line"
mgok mg6 115 'merge-task: a REQUIRED check FAILED on PR #115' merge-gate "no ERROR: line, the mark anywhere"
mgok mg7 116 'merge-task: ERROR: PR #116 has a MERGE CONFLICT with main (mergeStateStatus=DIRTY) on the integrated base — nothing was merged.' \
  merge-task "a merge conflict stays merge-task"
mgok mg8 117 "$GATE" merge-task "the mark, a rerun, then a non-check gate: the later ERROR wins"
# mg9 (ADR 0069 d3): the GitHub-side exit 1 the lead sets aside at Integration stays reasonClass merge-task, at integration
# (reasonClass is not the retry class: the auto-retry suite's A5c reads it infra).
out=$(mgc mg9 118 'merge-task exit 1, GitHub-side: ERROR: required checks never appeared for PR #118 — no CI runs in flight on its head SHA, nothing is coming' integration)
ok "$(printf '%s\n' "$out" | sed -n 1p)" "lane-freed:mg9 set-aside:mg9" "mg9 the GitHub-side exit 1 at Integration: lane-freed, set-aside"
ok "$(printf '%s\n' "$out" | sed -n 2p)" '["integrate","merge-task","integration"]' "mg9 the GitHub-side exit 1 at Integration: integrate, merge-task, integration"
# mg10 (ADR 0073 d4): a CANCELLED required check (a CI timeout) set aside at Integration reads reasonClass ci-timeout, a
# class of its own; mg11, the same cause with a `fail` cell after it, is no GitHub-side stop and stays merge-task.
CANCEL="ERROR: a REQUIRED check was CANCELLED on PR #119: a CI timeout or another stop on GitHub's side, no test failed; cancelled again after 1 re-run of its failed jobs: ci (run 7)."
out=$(mgc mg10 119 "merge-task exit 1, GitHub-side: $CANCEL" integration)
ok "$(printf '%s\n' "$out" | sed -n 1p)" "lane-freed:mg10 set-aside:mg10" "mg10 a cancelled required check at Integration: lane-freed, set-aside"
ok "$(printf '%s\n' "$out" | sed -n 2p)" '["integrate","ci-timeout","integration"]' "mg10 a cancelled required check at Integration: integrate, ci-timeout, integration"
out=$(mgc mg11 120 "merge-task exit 1, GitHub-side: $CANCEL ci"$'\t'"fail"$'\t'"40m" integration)
ok "$(printf '%s\n' "$out" | sed -n 2p)" '["integrate","merge-task","integration"]' "mg11 a fail cell in its cause: merge-task, never ci-timeout"
# mg12 (ADR 0069, amended 2026-11-11): merge-task's exit-4 no-runner set-aside, its text as merge-task prints it: frees the
# lane, reasonClass no-runner, set aside at Integration.
out=$(mgc mg12 121 'integration: no-runner: required job "self-hosted" queued 47 minutes with no runner (run 7, job 8)' integration)
ok "$(printf '%s\n' "$out" | sed -n 1p)" "lane-freed:mg12 set-aside:mg12" "mg12 a required job no runner took: lane-freed, set-aside"
ok "$(printf '%s\n' "$out" | sed -n 2p)" '["integrate","no-runner","integration"]' "mg12 a required job no runner took: integrate, no-runner, integration"
# mg13 (ADR 0080): merge-task's exit-4 unreported-context set-aside (a renamed required job): reasonClass
# unreported-context, set aside at Integration, the lane freed.
out=$(mgc mg13 122 'integration: unreported-context: required check "build" is reported by no check run or status on the PR'"'"'s head, and no run on it is in flight' integration)
ok "$(printf '%s\n' "$out" | sed -n 1p)" "lane-freed:mg13 set-aside:mg13" "mg13 a required context nothing reports: lane-freed, set-aside"
ok "$(printf '%s\n' "$out" | sed -n 2p)" '["integrate","unreported-context","integration"]' "mg13 a required context nothing reports: integrate, unreported-context, integration"
ok "$(python3 - "$SCRIPT" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.MERGE_GATE_MARK in m.MERGE_TASK_FIXABLE, m.MERGE_GATE_MARK)
PY
)" "True a REQUIRED check FAILED on PR" "MERGE_GATE_MARK is MERGE_TASK_FIXABLE's red-check text"
for frag in "a REQUIRED check FAILED on PR" "triggered — re-watching required checks" "required checks never appeared for PR #" "a NON-check gate" \
            "a REQUIRED check was CANCELLED on PR #"; do
  ok "$(grep -c -F -- "$frag" "$MT" | awk '{print ($1 > 0)}')" 1 "12d: \"$frag\" is merge-task.sh's text"
done

echo "== 13. a hand-back restart and a signed gate"
rrs hand-back --tasks b --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(fm b handed_back)" "handed_back: 2026-10-05T10:00+00:00" "hand-back stamps handed_back:"
M=$(cnt ro)
rrs mark-started --tasks b --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ro "$M" '[d["kind"], d["start"]]')" '["slot-taken","hand-back"]' "start hand-back"
ok "$(fm b handed_back)" "<none>" "mark-started consumed the marker"
for g in g g2; do
  mkt $g ro gate-pending "pr: $PR/13"
  printf '\n## Gated inputs (awaiting sign-off)\n\n- spend: one test call — cap $1\n' >> "$V/$g.md"
  rrs approve-gates --tasks $g --tasks-dir "$V" --now "$NOW" >/dev/null
done
ok "$(fm g status)|$(fm g gates_signed)" "status: in_progress|gates_signed: 2026-10-05T10:00+00:00" "approve-gates: in_progress + gates_signed"
M=$(cnt ro)
rrs mark-started --tasks g --start resume --tasks-dir "$V" --now "$NOW" >/dev/null
rrs mark-started --tasks g2 --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ro "$M" '[d["task"], d["start"]]')" '["g","resume"] ["g2","hand-back"]' "--start resume beats gates_signed:; without it, hand-back"

echo "== 15. RACE: hold race start needs the Race log; mark-done ends it"
mkt k ro review "pr: $PR/15" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks k --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
ok "$(rrs hold --tasks k --hold race --state start --tasks-dir "$V" 2>/dev/null; echo $?)" 1 "refused without a Race log line"
section ro $'## Race log\n\n- 2026-10-05T11:00+00:00 [[k]] RACE: PR #15 merged as x on parent y; re-verify it\n'
ok "$(rrs hold --tasks k --hold race --state start --tasks-dir "$V")" "k: hold-started race [written]" "accepted with one"
rrs mark-done --tasks k --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ro "$M")" "hold-started:k hold-ended:k lane-freed:k merged:k" "race hold ends at mark-done"
ok "$(since ro "$((M+1))" 'd.get("hold") or d.get("release") or "-"')" '"race" "merge" "-"' "hold-ended race, lane-freed merge"

echo "== 16. a usage-limit dead call -> quota-stall, naming the call it stopped (p29-10)"
mkt q ro in_progress
rrs mark-started --tasks q --tasks-dir "$V" --now "$NOW" >/dev/null
rrs bind-run --tasks q --run-id wf_q1 --call task --journal-dir "$J" --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
lead q own "workflow call failed: You've hit your usage limit" >/dev/null
ok "$(since ro "$M")" "slot-freed:q set-aside:q quota-stall:q" "slot-freed, set-aside, quota-stall"
ok "$(since ro "$((M+1))" '[d.get("reasonClass"), d.get("stage")]')" '["quota","implement"] [null,"implement"]' "reasonClass quota; quota-stall stage"
has "$(since ro "$((M+2))" 'd["detail"]')" "usage limit" "quota-stall detail"
ok "$(since ro "$((M+2))" '[d.get("runId"), d.get("call")]')" '["wf_q1","task"]' "quota-stall names the task's latest run-bound: runId and call"
mkt q2 ro in_progress
rrs mark-started --tasks q2 --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
lead q2 own "workflow call failed: rate limit reached" >/dev/null
ok "$(since ro "$((M+2))" '[d["kind"], "runId" in d, "call" in d]')" '["quota-stall",false,false]' "quota-stall with no run-bound omits runId and call"

echo "== 16b. (p46-3) a Fable limit's dead call reads quota; the engine's allowance block writes no quota-stall"
mkt q3 ro in_progress
rrs mark-started --tasks q3 --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
lead q3 own "workflow call failed: You've reached your Fable limit. Run /usage-credits to continue or switch models with /model." >/dev/null
ok "$(since ro "$M")" "slot-freed:q3 set-aside:q3 quota-stall:q3" "a reached-your-limit dead call: slot-freed, set-aside, quota-stall"
ok "$(since ro "$((M+1))" 'd.get("reasonClass")')" '"quota" null' "its reasonClass is quota"
mkt q4 ro in_progress
rrs mark-started --tasks q4 --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
row "$(trow q4 '{"status":"blocked","blockerDiagnosis":"allowance refusal — a dispatch on Fable died twice and its rerun on Opus died too.","allowance":{"refused":["implement:q4"],"fellBack":1}}')" >/dev/null
ok "$(since ro "$M")" "slot-freed:q4 set-aside:q4" "an allowance block: slot-freed and set-aside, no quota-stall"
ok "$(since ro "$((M+1))" '[d["stage"], d["reasonClass"]]')" '["implement","allowance"]' "its reasonClass is allowance"
# The block's own reason decides: a seeded revise's allowance block (the engine's stageDiagnosis wraps it in the revise
# marker, on its `revise stopped:` line) is one; an agent's block that names the mark mid-text is not.
for c in "q5|revise: rejected at Integration re-review — revise on the branch, then re-integrate\nrevise stopped: allowance refusal — a dispatch on Fable died twice and its rerun on Opus died too.|[\"review\",\"allowance\"]" \
         "q6|verifier red: tests/engine-ladder.test.mjs 'allowance refusal: a dead Fable dispatch reruns once on Opus' fails|[\"implement\",\"blocked\"]"; do
  IFS='|' read -r s d want <<< "$c"
  mkt "$s" ro in_progress
  rrs mark-started --tasks "$s" --tasks-dir "$V" --now "$NOW" >/dev/null
  M=$(cnt ro)
  row "$(trow "$s" "$(python3 -c 'import json, sys; print(json.dumps({"status": "blocked", "blockerDiagnosis": sys.argv[1].replace("\\n", "\n")}))' "$d")")" >/dev/null
  ok "$(since ro "$((M+1))" '[d["stage"], d["reasonClass"]]')" "$want" "$s: the block's own reason decides its reasonClass"
done

echo "== 16c. (p47-12) the engine's classifier stop: reasonClass classifier at the stage it names; mid-text is the agent's own"
for c in "c1|classifier stop at plan (plan:c1) — a safety classifier stopped the agent (p47-12). The agent said: A safety classifier stopped this planning round.|[\"plan\",\"classifier\"]" \
         "c2|revise: rejected at Integration re-review — revise on the branch, then re-integrate\nrevise stopped: classifier stop at review (revise:c2 r2) — a safety classifier stopped the agent.|[\"review\",\"classifier\"]" \
         "c3|verifier red: tests/engine-ladder.test.mjs 'classifier stop at plan: the call ends' fails|[\"implement\",\"blocked\"]"; do
  IFS='|' read -r s d want <<< "$c"
  mkt "$s" ro in_progress
  rrs mark-started --tasks "$s" --tasks-dir "$V" --now "$NOW" >/dev/null
  M=$(cnt ro)
  row "$(trow "$s" "$(python3 -c 'import json, sys; print(json.dumps({"status": "blocked", "blockerDiagnosis": sys.argv[1].replace("\\n", "\n")}))' "$d")")" >/dev/null
  ok "$(since ro "$((M+1))" '[d["stage"], d["reasonClass"]]')" "$want" "$s: a classifier stop's reasonClass and stage"
done

echo "== 17. a read-only approval -> slot-freed(completed), merged(readOnly)"
mkt r ro in_progress "scope_note: x"
setfm r scope read-only
rrs mark-started --tasks r --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
row "$(trow r '{"status":"review","prUrl":"","scope":"read-only","reviewRoundsUsed":1}')" >/dev/null
ok "$(since ro "$M")" "slot-freed:r merged:r" "completed, merged"
ok "$(since ro "$M" '[d.get("outcome"), d.get("readOnly")]')" '["completed",null] [null,true]' "outcome completed, readOnly"

echo "== 18. resume flips a merged PR done -> lane-freed(merge), merged"
mkt s ro review "pr: $PR/18" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks s --tasks-dir "$V" --now "$NOW" >/dev/null
GH="$TMP/gh"
cat > "$GH" <<'SH'
#!/usr/bin/env bash
case "$*" in
  *"pr view"*pull/18*) echo '{"state":"MERGED","mergedAt":"2026-10-05T12:00:00Z","baseRefName":"main","url":"u"}';;
  *"pr view"*) echo '{"state":"OPEN","mergedAt":null,"baseRefName":"main","url":"u"}';;
  *"repo view"*) echo main;;
esac
SH
chmod +x "$GH"
M=$(cnt ro)
ok "$(rrs resume --rollout "$V/ro.md" --tasks-dir "$V" --gh-bin "$GH" --now "$NOW" >/dev/null; echo $?)" 0 "resume exits 0"
ok "$(since ro "$M")" "lane-freed:s merged:s" "lane-freed, merged"
ok "$(since ro "$M" 'd.get("release") or d.get("pr")')" "\"merge\" \"$PR/18\"" "release merge, pr"

echo "== 18b. resume flips a running (in_progress) note done -> slot-freed(completed), merged"
mkt s3 ro in_progress "pr: $PR/28"
rrs mark-started --tasks s3 --tasks-dir "$V" --now "$NOW" >/dev/null
GHS3="$TMP/gh-s3"
cat > "$GHS3" <<'SH'
#!/usr/bin/env bash
case "$*" in
  *"pr view"*pull/28*) echo '{"state":"MERGED","mergedAt":"2026-10-05T12:00:00Z","baseRefName":"main","url":"u"}';;
  *"pr view"*) echo '{"state":"OPEN","mergedAt":null,"baseRefName":"main","url":"u"}';;
  *"repo view"*) echo main;;
esac
SH
chmod +x "$GHS3"
M=$(cnt ro)
rrs resume --rollout "$V/ro.md" --tasks-dir "$V" --gh-bin "$GHS3" --now "$NOW" >/dev/null
ok "$(fm s3 status)" "status: done" "resume flipped the running note done"
ok "$(since ro "$M")" "slot-freed:s3 merged:s3" "slot-freed before merged"
ok "$(since ro "$M" 'd.get("outcome") or d.get("pr")')" "\"completed\" \"$PR/28\"" "outcome completed, pr"

echo "== 19. defer records the frees before rollout: is cleared"
mkt u ro in_progress
rrs mark-started --tasks u --tasks-dir "$V" --now "$NOW" >/dev/null
mkt v ro review "pr: $PR/19"
rrs mark-integrating --tasks v --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt ro)
rrs defer --tasks u,v --rollout "$V/ro.md" --tasks-dir "$V" >/dev/null
ok "$(since ro "$M")" "slot-freed:u lane-freed:v" "slot-freed u, lane-freed v"
ok "$(since ro "$M" 'd.get("outcome") or d.get("release")')" '"stopped" "halt"' "stopped, halt"
ok "$(fm u rollout)|$(fm v rollout)" "<none>|<none>" "rollout: cleared"

echo "== 22. --dry-run records nothing; the same call without it records"
# Each verb runs on a note it would record for: n is set aside at Integration with a pr: (hand-back's Integration
# arm), g3 is gate-pending with a pr: and a last `set-aside` Integration log line (approve-gates' Integration arm),
# z2 is a review + PR note the stub reports MERGED (resume), and the ceiling is raised so `next` leaves free Slots.
mkt y ro in_progress; mkt z ro review "pr: $PR/22"; mkt z2 ro review "pr: $PR/222"
mkt g3 ro gate-pending "pr: $PR/223"
printf '\n## Integration log\n\n2026-10-05T10:00+00:00 set-aside path=integrator pr=223 anchor=%s head=%s base=%s wait=- duration=- triggers=-\n\n## Gated inputs (awaiting sign-off)\n\n- spend: x — cap $1\n' \
  $A40 $B40 $C40 >> "$V/g3.md"
GH22="$TMP/gh22"
cat > "$GH22" <<'SH'
#!/usr/bin/env bash
case "$*" in
  *"pr view"*pull/222*) echo '{"state":"MERGED","mergedAt":"2026-10-05T12:00:00Z","baseRefName":"main","url":"u"}';;
  *"pr view"*) echo '{"state":"OPEN","mergedAt":null,"baseRefName":"main","url":"u"}';;
  *"repo view"*) echo main;;
esac
SH
chmod +x "$GH22"
# dry <expected kind:task list> <verb args...>: the call with --dry-run records nothing; without it, the list
dry() {
  local want=$1; shift; local m; m=$(cnt ro)
  rrs "$@" --dry-run >/dev/null 2>&1
  ok "$(since ro "$m")" "" "$1 --dry-run records nothing"
  rrs "$@" >/dev/null 2>&1
  ok "$(since ro "$m")" "$want" "$1 without --dry-run records"
}
dry "slot-taken:y" mark-started --tasks y --tasks-dir "$V" --now "$NOW"
dry "lane-taken:z" mark-integrating --tasks z --tasks-dir "$V" --now "$NOW"
dry "lane-freed:z merged:z" mark-done --tasks z --tasks-dir "$V" --now "$NOW"
dry "slot-freed:y set-aside:y" reconcile --result "$(trow y '{"status":"blocked","blockerDiagnosis":"x"}')" --tasks-dir "$V" --now "$NOW"
ok "$(rrs next --rollout "$V/ro.md" --tasks-dir "$V" --running "" --now "$NOW" | python3 -c 'import json,sys; print([e["setAsideAt"] for e in json.load(sys.stdin)["setAside"] if e["slug"] == "n"])')" \
  "['integration']" "n is set aside at Integration"
dry "handed-back:n ready:n" hand-back --tasks n --tasks-dir "$V" --now "$NOW"
dry "gate-signed:g3 ready:g3" approve-gates --tasks g3 --tasks-dir "$V" --now "$NOW"
ok "$(fm g3 status)" "status: review" "approve-gates took the Integration arm"
dry "merged:z2" resume --rollout "$V/ro.md" --tasks-dir "$V" --gh-bin "$GH22" --now "$NOW"
dry "run-bound:c" bind-run --tasks c --run-id wf_c1 --call task --journal-dir "$J" --tasks-dir "$V"
setfm ro parallel_ceiling 9
dry "idle-slots:-" next --rollout "$V/ro.md" --tasks-dir "$V" --running c,b,g,g2 --now "$NOW"
setfm ro parallel_ceiling 3
dry "hold-started:f" hold --tasks f --hold merge --state start --tasks-dir "$V"
dry "hold-ended:f" hold --tasks f --hold merge --state end --tasks-dir "$V"
dry "lane-freed:f" free-lane --tasks f --tasks-dir "$V"
dry "slot-freed:c" defer --tasks c --tasks-dir "$V"

echo "== end of ro: the open Slots are deferred"
M=$(cnt ro)
rrs defer --tasks b,g,g2 --rollout "$V/ro.md" --tasks-dir "$V" >/dev/null
ok "$(since ro "$M")" "slot-freed:b slot-freed:g slot-freed:g2" "three slot-freed"

echo "== 14. pauses (rollout pz)"
mkro pz "parallel_ceiling: 2" "pause_requested: true"
mkt pa pz done
rrs next --rollout "$V/pz.md" --tasks-dir "$V" --running "" --now "$NOW" >/dev/null
ok "$(since pz 0 '[d["kind"], d.get("mode")]' | cut -d' ' -f1)" '["paused","soft"]' "next stamps the soft pause: paused(soft)"
M=$(cnt pz)
rrs clear-pause --rollout "$V/pz.md" >/dev/null
ok "$(since pz "$M")" "resumed:-" "clear-pause: resumed"
mkt h pz in_progress; mkt i pz review "pr: $PR/14"
rrs mark-started --tasks h --tasks-dir "$V" --now "$NOW" >/dev/null
rrs mark-integrating --tasks i --tasks-dir "$V" --now "$NOW" >/dev/null
setfm pz paused 2026-10-05T13:00+00:00
M=$(cnt pz)
ok "$(rrs record-pause --rollout "$V/pz.md" --tasks-dir "$V" --dry-run)" "pz: hard pause recorded (slot h, lane i) (dry-run)" "record-pause --dry-run"
ok "$(since pz "$M")" "" "records nothing on --dry-run"
rrs record-pause --rollout "$V/pz.md" --tasks-dir "$V" >/dev/null
ok "$(since pz "$M")" "paused:- slot-freed:h lane-freed:i" "paused(hard), slot-freed h, lane-freed i"
ok "$(since pz "$M" '[d.get("mode"), d.get("outcome"), d.get("release")]')" '["hard",null,null] [null,"stopped",null] [null,null,"halt"]' "hard, stopped, halt"
ok "$(since pz "$M" 'd["ts"]' | cut -d' ' -f1)" '"2026-10-05T13:00:00.000Z"' "paused(hard) at the stamp"
M=$(cnt pz)
ok "$(rrs record-pause --rollout "$V/pz.md" --tasks-dir "$V")" "pz: pause already recorded [no-change]" "a second run is a no-change"
rrs clear-pause --rollout "$V/pz.md" >/dev/null
ok "$(since pz "$M")" "resumed:-" "clear-pause after record-pause: resumed only"
ok "$(rrs record-pause --rollout "$V/pz.md" --tasks-dir "$V" 2>/dev/null; echo $?)" 1 "record-pause with no stamp exits 1"
setfm pz paused 2026-10-05T14:00+00:00
M=$(cnt pz)
rrs clear-pause --rollout "$V/pz.md" --dry-run >/dev/null
ok "$(since pz "$M")" "" "clear-pause --dry-run records nothing"
rrs clear-pause --rollout "$V/pz.md" >/dev/null
ok "$(since pz "$M" '[d["kind"], d.get("mode"), d["ts"][:16]]' | cut -d' ' -f1)" '["paused","hard","2026-10-05T14:00"]' "catch-up: paused(hard) at the stamp"
ok "$(since pz "$M")" "paused:- resumed:-" "then resumed"
M=$(cnt pz)
setfm pz pause_requested true
rrs clear-pause --rollout "$V/pz.md" >/dev/null
ok "$(since pz "$M")" "" "removing only pause_requested records nothing"

echo "== 14b. (p57-4) a hard pause held until another task lands records it as the pause's awaits"
# plog <rollout> <entry lines...>: a `## Pause log` section, one entry per argument
plog() { local r=$1; shift; section "$r" "$(printf '## Pause log\n\n'; printf -- '- %s\n' "$@")"; }
AUDIT_ENTRY="2026-10-05T13:00+00:00 hard pause at Lachy's word (\"wait until the merge-script fix lands\"): hold until [[other-fix]] lands, so the reinstate cuts a fresh engine snapshot carrying it. In flight: none"
awaits() { since "$1" 0 'd.get("awaits")' | cut -d' ' -f1; }   # the first line's awaits: the paused line's
pausecase() {  # pausecase <rollout> <paused stamp> <entry...>: a rollout with that Pause log, record-pause run on it
  local r=$1 at=$2; shift 2
  mkro "$r" "parallel_ceiling: 2" "paused: $at"; plog "$r" "$@"
  rrs record-pause --rollout "$V/$r.md" --tasks-dir "$V" >/dev/null
}
pausecase aw1 2026-10-05T13:00+00:00 "$AUDIT_ENTRY"
ok "$(awaits aw1)" '["other-fix"]' "the audit's entry: awaits [other-fix]"
pausecase aw2 2026-10-05T13:00+00:00 "2026-10-05T13:00+00:00 hard pause: see [[other-fix]] and [[thread-skill-p9-1]]"
ok "$(awaits aw2)" null "an entry that only links: no awaits"
mkro aw3 "parallel_ceiling: 2" "paused: 2026-10-05T13:00+00:00"
mkt own-task aw3 open; mkt tomb - merged 'merged_into: "[[own-task]]"'
section aw3 "- 2026-10-05 repair: [[dfr]] deferred: his call"
plog aw3 "2026-10-05T13:00+00:00 hold until [[own-task]] lands, once [[tomb]] lands and waiting for [[dfr]]"
rrs record-pause --rollout "$V/aw3.md" --tasks-dir "$V" >/dev/null
ok "$(awaits aw3)" null "its own task, a tombstone folded into it and a deferred task: no awaits"
pausecase aw4 2026-10-05T13:00+00:00 "2026-10-05T13:05+00:00 hold until [[a-fix]], [[b-fix]] and [[c-fix]] land"
ok "$(awaits aw4)" '["a-fix","b-fix","c-fix"]' "a run of links: each, in order"
pausecase aw5 2026-10-05T13:00+00:00 "2026-10-05T11:00+00:00 hold until [[other-fix]] lands"
ok "$(awaits aw5)" null "an entry stamped two hours before paused: is another pause's"
pausecase aw6 true "2026-10-05T13:00+00:00 hold until [[other-fix]] lands"
ok "$(awaits aw6)" null "paused: true reads no entry"
mkro aw7 "parallel_ceiling: 2" "paused: 2026-10-05T13:00+00:00"; plog aw7 "$AUDIT_ENTRY"
rrs clear-pause --rollout "$V/aw7.md" --tasks-dir "$V" >/dev/null
ok "$(since aw7 0 '[d["kind"], d.get("mode"), d.get("awaits")]')" '["paused","hard",["other-fix"]] ["resumed",null,null]' \
  "clear-pause's catch-up line for a hard pause whose record-pause never ran carries it"
mkro aw8 "parallel_ceiling: 2" "pause_requested: true"; mkt aw8-t aw8 done
plog aw8 "2026-10-05T09:20+00:00 hold until [[other-fix]] lands"
rrs next --rollout "$V/aw8.md" --tasks-dir "$V" --running "" --now "$NOW" >/dev/null
ok "$(since aw8 0 '[d["kind"], d.get("mode"), d.get("awaits")]' | cut -d' ' -f1)" '["paused","soft",null]' "a soft pause drained by next: no awaits"
mkro aw9 "parallel_ceiling: 2"; mkt g9 aw9 gate-pending "owner: lead"
printf '\n## Gated inputs (awaiting sign-off)\n\n- spend: one run — cap 5 USD\n' >> "$V/g9.md"
plog aw9 "2026-10-05T10:00+00:00 hold until [[other-fix]] lands"
rrs await-sign-off --rollout "$V/aw9.md" --tasks-dir "$V" --now "$NOW" >/dev/null 2>&1
ok "$(since aw9 0 '[d["kind"], d.get("mode"), d.get("awaits")]' | tr ' ' '\n' | grep -c '"paused","sign-off",null')" 1 "a sign-off pause: no awaits"

echo "== 14c. (p69-4) a Stage quiet's pause: next drains it as mode quiet; his hard pause takes it over"
delfm() { sed -i '' "/^$2:/d" "$V/$1.md"; }
nxq() { rrs next --rollout "$V/$1.md" --tasks-dir "$V" --running "" --now "$NOW" 2>"$TMP/$1.err"; }
# the quiet's drain (Chorus's pause_requested beside paused_for: quiet), a task queued: quiet-drain, then paused(quiet),
# the hold reason the quiet's own and the flag kept under the stamp
mkro qz "parallel_ceiling: 2" "pause_requested: true" "paused_for: quiet"; mkt qa qz open
J14=$(nxq qz)
ok "$(since qz 0 '[d["kind"], d.get("mode") or d.get("reason")]')" '["paused","quiet"] ["idle-slots","quiet-drain"]' "the quiet's drain: paused(quiet), then idle-slots quiet-drain"
ok "$(echo "$J14" | python3 -c 'import json,sys; print([h["reason"] for h in json.load(sys.stdin)["hold"]])')" "['quiet: paused']" "its hold reason: quiet: paused"
ok "$(fm qz paused_for)|$(fm qz pause_requested)" "paused_for: quiet|<none>" "drained: paused_for kept, pause_requested gone"
# his hard pause over the drained quiet: step 1 restamps paused: and removes the flag; record-pause closes the quiet's
# line and opens his, both at his later stamp, resumed first; a second run is a no-change
setfm qz paused 2026-10-05T11:00+00:00; delfm qz paused_for
M=$(cnt qz)
ok "$(rrs record-pause --rollout "$V/qz.md" --tasks-dir "$V")" "qz: hard pause recorded (nothing in flight)" "record-pause over a quiet's line: hard pause recorded"
ok "$(since qz "$M" '[d["kind"], d.get("mode"), d["ts"][:16]]')" '["resumed",null,"2026-10-05T11:00"] ["paused","hard","2026-10-05T11:00"]' "… resumed, then paused(hard), both at his stamp"
ok "$(rrs record-pause --rollout "$V/qz.md" --tasks-dir "$V")" "qz: pause already recorded [no-change]" "… a second run is a no-change"
# control: his soft pause's drained line stays a no-change
mkro qs "parallel_ceiling: 2" "pause_requested: true"; mkt qb qs open
nxq qs >/dev/null
M=$(cnt qs)
ok "$(rrs record-pause --rollout "$V/qs.md" --tasks-dir "$V")|$(since qs "$M")" "qs: pause already recorded [no-change]|" "control: an open soft line stays a no-change"
# the quiet's end: clear-pause removes the flag and writes resumed
mkro qc "parallel_ceiling: 2" "pause_requested: true" "paused_for: quiet"; mkt qd qc open
nxq qc >/dev/null; M=$(cnt qc)
rrs clear-pause --rollout "$V/qc.md" >/dev/null
ok "$(since qc "$M")|$(fm qc paused_for)|$(fm qc paused)" "resumed:-|<none>|<none>" "clear-pause at the quiet's end: resumed, every stamp gone"
# a dangling flag (neither stamp): next removes it, says so on stderr and writes no line for it; his later
# pause_requested drains as his soft pause
mkro qf "parallel_ceiling: 2" "paused_for: quiet"; mkt qg qf open
nxq qf >/dev/null
ok "$(fm qf paused_for)" "<none>" "a dangling paused_for: quiet: next removes it"
has "$(cat "$TMP/qf.err")" "qf: paused_for: quiet with no pause stamp removed" "… with a line on stderr"
ok "$(since qf 0 'd["kind"]' | grep -c paused)" 0 "… and no paused line"
setfm qf pause_requested true; M=$(cnt qf)
nxq qf >/dev/null
ok "$(since qf "$M" '[d["kind"], d.get("mode") or d.get("reason")]')" '["paused","soft"] ["idle-slots","pause-drain"]' "… his later pause_requested drains as soft"

echo "== 20. a carry frees the stalled Slot in the old record and carries it to the new"
mkro cr "parallel_ceiling: 2" "pause_requested: true"
mkt w cr in_progress
rrs mark-started --tasks w --rollout "$V/cr.md" --tasks-dir "$V" --now "$NOW" >/dev/null
rrs next --rollout "$V/cr.md" --tasks-dir "$V" --running "" --now "$NOW" >/dev/null
ok "$(fm cr paused | cut -c1-7)" "paused:" "a paused next --running \"\" stamps past the stalled note"
mkro nw "parallel_ceiling: 2" 'supersedes: "[[cr]]"'
M=$(cnt cr)
rrs carry --from "$V/cr.md" --to "$V/nw.md" --tasks-dir "$V" --dry-run >/dev/null
ok "$(since cr "$M")" "" "carry --dry-run records nothing"
rrs carry --from "$V/cr.md" --to "$V/nw.md" --tasks-dir "$V" >/dev/null
ok "$(since cr "$M")" "slot-freed:w carried:w" "old record: slot-freed(stopped), carried"
ok "$(since cr "$M" 'd.get("outcome") or [d["from"], d["to"], d["rollout"]]')" '"stopped" ["cr","nw","cr"]' "stopped; carried cr -> nw"
ok "$(since nw 0)" "carried:w" "new record: carried"
rrs mark-started --tasks w --rollout "$V/nw.md" --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since nw 1 '[d["kind"], d.get("carriedFrom"), d["start"]]')" '["slot-taken","cr","restart"]' "slot-taken carriedFrom cr"
rrs mark-started --tasks w --rollout "$V/nw.md" --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since nw 2 '"carriedFrom" in d')" "false" "a later slot-taken carries no carriedFrom"

echo "== 21. idle-slots reasons"
# idle <rollout> [next flags...]: the reason of the last idle-slots line next appends ('-' for none)
idle() {
  local ro=$1; shift; local m; m=$(cnt "$ro")
  rrs next --rollout "$V/$ro.md" --tasks-dir "$V" --now "$NOW" "$@" >/dev/null 2>&1
  local got; got=$(since "$ro" "$m" 'd["reason"] if d["kind"] == "idle-slots" else None' | tr ' ' '\n' | grep -v null | tail -1)
  echo "${got:--}"
}
mkro i1 "parallel_ceiling: 2"; mkt p0 - open; mkt p1 i1 open 'depends-on: ["[[p0]]"]'
ok "$(idle i1 --running "")" '"dependency"' "dependency"
mkro i2 "parallel_ceiling: 2"; mkt s1 i2 in_progress "solo: true"; mkt s2 i2 open
ok "$(idle i2)" '"solo"' "solo"
mkro i3 "parallel_ceiling: 2"; mkt t1 i3 blocked; mkt t2 i3 open
ok "$(idle i3 --running "")" '"awaiting-hand-back"' "awaiting-hand-back while t2 starts in the same next"
mkro i4 "parallel_ceiling: 2"; mkt u1 i4 in_progress
ok "$(idle i4 --dry-run)" "-" "none on --dry-run"
ok "$(idle i4)" '"queue-tail"' "queue-tail"
mkro i5 "parallel_ceiling: 2" "pause_requested: true"; mkt v1 i5 in_progress
ok "$(idle i5)" '"pause-drain"' "pause-drain"
mkro i6 "parallel_ceiling: 2"; mkt w1 i6 open
printf '\n## Git-env log\n\n- 2026-10-05T10:00+00:00 git-env trip [[w1]] task: core.bare false→true; repo /x\n' >> "$V/i6.md"
ok "$(idle i6 --running "")" '"hold-git-env"' "hold-git-env (a whole-rollout trip: a bare checkout)"
mkro i6b "parallel_ceiling: 2"; mkt w2 i6b open
printf '\n## Git-env log\n\n- 2026-10-05T10:00+00:00 git-env trip [[w2]] task: refs/heads/main a→b; repo /x\n' >> "$V/i6b.md"
ok "$(idle i6b --running "")" '"hold-trickle"' "a lane trip holds no Slot: the idle Slot reads the Trickle's hold, never hold-git-env"
mkro i6c "parallel_ceiling: 2"; mkt rr1 i6c review "pr: $PR/22" 'integrating: 2026-10-05T09:00+00:00'; mkt w3 i6c open
printf '\n## Race log\n\n- 2026-10-05T10:00+00:00 [[rr1]] RACE: PR #22 merged as %s\n- 2026-10-05T10:10+00:00 [[rr1]] revert started: %s (re-verify rc 1, red after the Flake check)\n- 2026-10-05T10:20+00:00 [[rr1]] revert did not land: conflict in a.py\n' "$(printf 'f%.0s' {1..40})" "$(printf 'f%.0s' {1..40})" >> "$V/i6c.md"
ok "$(idle i6c --running "")" '"hold-race"' "hold-race (mainRed: a RACE revert that did not land holds every start)"
mkro i7 "parallel_ceiling: 2"; mkt rc i7 review "pr: $PR/21"
printf '\n## Race log\n\n- 2026-10-05T10:00+00:00 [[rc]] RACE: unverified\n' >> "$V/i7.md"
ok "$(idle i7 --running "")" '"hold-race"' "hold-race"
mkro i8 "parallel_ceiling: 2"; mkt d1 i8 done
ok "$(idle i8 --running "")" "-" "none at halt complete"
# p28-1: a fresh not-Away file at Trickle 1 and i9's own live task leave slotLimit 0, whatever else $V runs, so x2 is
# held on the Trickle while a Slot of the ceiling stays free.
mkro i9 "parallel_ceiling: 2"; mkt x1 i9 in_progress; mkt x2 i9 open
away_file "$TMP/i9-home" "$NOW" false 2099-01-01T00:00:00Z 1
ok "$(HOME="$TMP/i9-home" idle i9)" '"hold-trickle"' "hold-trickle"
# p29-8: Away, a fresh file at Trickle 1 and Away cap 2 with i10's own two live tasks leave slotLimit 0 (it is at most 2,
# whatever else $V runs), so ac3 is held on the Away cap while a Slot of the ceiling 3 stays free.
mkro i10 "parallel_ceiling: 3"; mkt ac1 i10 in_progress; mkt ac2 i10 in_progress; mkt ac3 i10 open
away_file "$TMP/i10-home" "$NOW" true 2099-01-01T00:00:00Z 1 09:00 2
ok "$(HOME="$TMP/i10-home" idle i10)" '"hold-away-cap"' "hold-away-cap"

echo "== 21b. a stop on a question (p16-3) -> reasonClass needs-human, never plan-rejected or review-rounds"
# The Reflection raises a round cap on 2+ review-rounds or plan-rejected set-asides, which can never answer a question.
# Side rollout nh; each row is a task-call row reconciled from in_progress. A gate stop still reads gate.
mkro nh "parallel_ceiling: 5" "max_review_rounds: 4" "max_iterations: 3" "max_plan_rounds: 3"
nh() {  # nh <slug> <row json>: start the slug on nh, reconcile the row; prints the set-aside's [stage, reasonClass, setAsideAt]
  mkt "$1" nh in_progress
  rrs mark-started --tasks "$1" --tasks-dir "$V" --now "$NOW" >/dev/null
  local m; m=$(cnt nh)
  row "$(trow "$1" "$2")" >/dev/null
  since nh "$m" '[d["stage"], d["reasonClass"], d["setAsideAt"]] if d["kind"] == "set-aside" else d["kind"]'
}
Q='Which of the two billing APIs should the export call?'
ok "$(nh nh1 '{"status":"review-blocked","prUrl":"'"$PR/31"'","reviewRoundsUsed":1,"needsHuman":"'"$Q"'","blockerDiagnosis":"the judge asks"}')" \
  '"slot-freed" ["review","needs-human","run"]' "review-blocked on a round-1 question -> needs-human"
ok "$(grep -c '^## Needs you$' "$V/nh1.md")" 1 "and the note carries the question"
ok "$(nh nh2 '{"status":"review-blocked","prUrl":"'"$PR/32"'","reviewRoundsUsed":4,"needsHuman":"","blockerDiagnosis":"out of review rounds"}')" \
  '"slot-freed" ["review","review-rounds","run"]' "control: the same row with needsHuman '' -> review-rounds"
ok "$(nh nh2b '{"status":"review-blocked","prUrl":"'"$PR/33"'","reviewRoundsUsed":4,"needsHuman":"  \n ","blockerDiagnosis":"out of review rounds"}')" \
  '"slot-freed" ["review","review-rounds","run"]' "control: a whitespace-only needsHuman -> review-rounds"
ok "$(nh nh3 '{"status":"plan-blocked","needsHuman":"'"$Q"'","blockerDiagnosis":"the plan judge asks"}')" \
  '"slot-freed" ["plan","needs-human","run"]' "plan-blocked on a question -> needs-human"
ok "$(nh nh3b '{"status":"plan-blocked","needsHuman":"","blockerDiagnosis":"plan rejected 3 times"}')" \
  '"slot-freed" ["plan","plan-rejected","run"]' "control: plan-blocked with needsHuman '' -> plan-rejected"
ok "$(nh nh4 '{"status":"gate-pending","gatedInputs":["spend: one call — cap $1"],"needsHuman":"'"$Q"'"}')" \
  '"slot-freed" ["gate","gate","gate"]' "gate-pending with a question -> gate still wins"
ok "$(nh nh5 '{"status":"blocked","needsHuman":"'"$Q"'","blockerDiagnosis":"the implementer asks"}')" \
  '"slot-freed" ["implement","needs-human","run"]' "an engine-blocked row on a question -> needs-human"

echo "== 21c. slot-taken carries the cap in force (p29-8) and the task's Weight (p53-2)"
# mark-started records the Mac-wide cap a Slot starts under (ADR 0049), read from the Away state file of the call's
# HOME: {away, n, file}, n the Away cap while Away, else the Trickle; and the task's Weight (p53-3: measured, else the
# repo's setting, else the built-in 3 GB and 2 cores, which an empty HOME and no peaks read here), on every slot-taken.
# Side rollout sc; each call pins its own HOME.
mkro sc "parallel_ceiling: 5"
# capof <slug> <home> [mark-started flags...]: mark-started under that HOME; prints each new event's [start, cap]
capof() {
  local s=$1 h=$2; shift 2; local m; m=$(cnt sc)
  HOME="$h" rrs mark-started --tasks "$s" --rollout "$V/sc.md" --tasks-dir "$V" --now "$NOW" "$@" >/dev/null 2>>"$TMP/sc-err"
  since sc "$m" '[d["start"], d.get("cap")]'
}
: > "$TMP/sc-err"
mkdir -p "$TMP/sc-none"
away_file "$TMP/sc-day" "$NOW" false 2099-01-01T00:00:00Z 3 09:00 6
away_file "$TMP/sc-away" "$NOW" true 2099-01-01T00:00:00Z 2 09:00 6
away_file "$TMP/sc-nokey" "$NOW" true 2099-01-01T00:00:00Z 2 09:00 -
away_file "$TMP/sc-stale" 2026-10-01T00:00:00Z true 2099-01-01T00:00:00Z 2 09:00 6
for s in sc1 sc2 sc3 sc4 sc5; do mkt $s sc in_progress; done
ok "$(capof sc1 "$TMP/sc-none")" '["start",{"away":false,"file":"missing","n":2,"weight":{"cores":2.0,"mem_gb":3.0}}]' "no file: not Away, the Trickle 2"
ok "$(capof sc2 "$TMP/sc-day")" '["start",{"away":false,"file":"fresh","n":3,"weight":{"cores":2.0,"mem_gb":3.0}}]' "fresh, not Away: the Trickle 3, the Away cap unused"
ok "$(capof sc3 "$TMP/sc-away")" '["start",{"away":true,"file":"fresh","n":6,"weight":{"cores":2.0,"mem_gb":3.0}}]' "fresh, Away: the Away cap 6"
ok "$(capof sc4 "$TMP/sc-nokey")" '["start",{"away":true,"file":"fresh","n":4,"weight":{"cores":2.0,"mem_gb":3.0}}]' "fresh, Away, no away_cap: the built-in 4"
ok "$(capof sc5 "$TMP/sc-stale")" '["start",{"away":false,"file":"stale","n":2,"weight":{"cores":2.0,"mem_gb":3.0}}]' "stale, its away_cap ignored: not Away, the Trickle 2"
ok "$(capof sc3 "$TMP/sc-away" --start restart)" '["restart",{"away":true,"file":"fresh","n":6,"weight":{"cores":2.0,"mem_gb":3.0}}]' "--start restart carries it"
mkt sc6 sc blocked
rrs hand-back --tasks sc6 --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(capof sc6 "$TMP/sc-away")" '["hand-back",{"away":true,"file":"fresh","n":6,"weight":{"cores":2.0,"mem_gb":3.0}}]' "a hand-back restart carries it"
ok "$(capof sc2 "$TMP/sc-away" --dry-run)" "" "--dry-run records nothing"
ok "$(grep -c 'WARN: ~/.config/thread/away.json' "$TMP/sc-err")" 0 "mark-started prints no WARN line, a stale file included"
# p53-2: while a Capacity is in force its well-typed budget joins the cap ({mem_gb, cores} only); an ill-typed one, or
# a reading not in force, records none. Each HOME holds only a capacity.json, so away.json reads missing.
capfile() { mkdir -p "$1/.config/thread"; printf '%s' "$2" > "$1/.config/thread/capacity.json"; }
capfile "$TMP/sc-budget" '{"capacity": 5, "written_at": "'"$NOW"'", "budget": {"mem_gb": 12.0, "cores": 8, "x": 1}}'
capfile "$TMP/sc-badbudget" '{"capacity": 5, "written_at": "'"$NOW"'", "budget": {"mem_gb": 12.0, "cores": 0}}'
capfile "$TMP/sc-oldcap" '{"capacity": 5, "written_at": "2026-10-01T00:00:00Z", "budget": {"mem_gb": 12.0, "cores": 8}}'
for s in sc7 sc8 sc9; do mkt $s sc in_progress; done
ok "$(capof sc7 "$TMP/sc-budget")" \
  '["start",{"away":false,"budget":{"cores":8,"mem_gb":12.0},"by":"capacity","file":"missing","max":6,"n":5,"weight":{"cores":2.0,"mem_gb":3.0}}]' \
  "a Capacity in force with a budget: C 5, by capacity, the budget's two keys (the extra one dropped), the Weight; p53-4: the budget now admits, so max 6 (capacity_max, the hard count) marks it"
ok "$(capof sc8 "$TMP/sc-badbudget")" \
  '["start",{"away":false,"by":"capacity","file":"missing","n":5,"weight":{"cores":2.0,"mem_gb":3.0}}]' \
  "an ill-typed budget (cores 0) records none; the Capacity stays in force"
ok "$(capof sc9 "$TMP/sc-oldcap")" '["start",{"away":false,"file":"missing","n":2,"weight":{"cores":2.0,"mem_gb":3.0}}]' \
  "a stale Capacity: no by and no budget, the Trickle 2"

echo "== 25. human acts (p21-2): record-answer, approve-gates and hand-back record their own act (rollout ha)"
# Each verb that carries a decision of Lachy's records it (the Hands-off rate's events); hand-back classifies its own
# via. ha stamps every cap and auto_retries 0 (no automatic retry: a take-out, or with a fail-closed counter the Human-fix
# path, ADR 0070), and a standing approval of US$50; its Project root
# is one of its own, which the verbs that read it (inputs, the resolver) and mark-started's arm (p26-3) see.
mkro ha "parallel_ceiling: 4" "max_review_rounds: 4" "max_iterations: 3" "max_plan_rounds: 3" "auto_retries: 0" "spend_approval_usd: 50"
arm_root ha "$TMP/ha-root"
python3 - "$V/ha.md" "$TMP/root" "$TMP/ha-root" <<'PY2'
import sys
p, a, b = sys.argv[1:]
t = open(p).read()
open(p, "w").write(t.replace(a, b, 1))
PY2
fp() { python3 "$LI" inputs --note "$V/$1.md" --now "$NOW" | python3 -c 'import json,sys; print(json.load(sys.stdin)["fingerprint"])'; }
ra() { rrs record-answer --tasks "$1" --rollout "$V/ha.md" --tasks-dir "$V" --now 2026-10-05T10:30:00Z "${@:2}"; }
HQ='Which tool: alembic or yoyo?'
mkt ra1 ha in_progress "owner: execute-test"
row "$(trow ra1 '{"status":"plan-blocked","needsHuman":"Which tool: alembic or yoyo?","blockerDiagnosis":"the plan judge asks"}')" >/dev/null
FP1=$(fp ra1)
M=$(cnt ha)
ok "$(ra ra1 --kind needs-you --ask "$HQ" --answer alembic --fingerprint "$FP1" --form hand-back)" \
  "ra1: answer recorded (hand-back) 2026-10-05T10:30+00:00 [written]" "record-answer needs-you writes its entry"
ok "$(since ha "$M")" "answer-recorded:ra1" "record-answer records answer-recorded"
ok "$(since ha "$M" '[d["answerKind"], d.get("form"), d.get("raise"), d.get("pr")]')" '["needs-you","hand-back",null,false]' "answerKind needs-you, form hand-back, no raise, pr false"
M=$(cnt ha)
ok "$(ra ra1 --kind needs-you --ask "$HQ" --answer alembic --fingerprint "$FP1" --form hand-back)" \
  "ra1: answer recorded (hand-back) 2026-10-05T10:30+00:00 [no-change]" "an identical re-run is [no-change]"
ok "$(since ha "$M")" "" "and records nothing"
mkt ra2 ha in_progress "owner: execute-test" "overtime_used: x"   # a fail-closed counter: H9, so --raise is the cause's
row "$(trow ra2 '{"status":"plan-blocked","blockerDiagnosis":"plan not approved after 3 rounds. Accumulated reviewer feedback:\nRound 1: x"}')" >/dev/null
FP2=$(fp ra2)
M=$(cnt ha)
ra ra2 --kind decision --ask "one more plan round?" --answer yes --fingerprint "$FP2" --form hand-back --raise max_plan_rounds --pr "$PR/251" >/dev/null
ok "$(fm ra2 max_plan_rounds)|$(since ha "$M")" "max_plan_rounds: 4|answer-recorded:ra2" "a decision with --raise and --pr records answer-recorded"
ok "$(since ha "$M" '[d["answerKind"], d["form"], d["raise"], d["pr"]]')" '["decision","hand-back","max_plan_rounds",true]' "answerKind decision, form, raise, pr true"
M=$(cnt ha)
ok "$(ra ra2 --kind decision --ask x --answer y --fingerprint 0123456789ab --form left 2>/dev/null; echo $?)" 1 "a refused record-answer exits 1"
ra ra1 --kind decision --ask x --answer y --fingerprint "$FP1" --form left --dry-run >/dev/null
ok "$(since ha "$M")" "" "a refusal and a --dry-run record nothing"
for g in hg1 hg2; do
  mkt $g ha gate-pending
  printf '\n## Gated inputs (awaiting sign-off)\n\n- spend: one test call — cap US$1\n' >> "$V/$g.md"
done
M=$(cnt ha)
rrs approve-gates --tasks hg1 --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ha "$M")|$(since ha "$M" '[d["standing"], d["gates"], "by" in d]')" "gate-signed:hg1|[false,1,false]" "a bare approve-gates records gate-signed standing=false gates=1, no by"
# p60-2: Chorus's Upkeep signing for him (--upkeep-note) marks the event by=upkeep, never his act
mkt hg3 ha gate-pending
printf '\n## Gated inputs (awaiting sign-off)\n\n- irreversible: merge the config change\n' >> "$V/hg3.md"
M=$(cnt ha)
rrs approve-gates --tasks hg3 --tasks-dir "$V" --now "$NOW" --upkeep-note "Signed by Chorus (Upkeep) for Lachy, on his standing word" >/dev/null
ok "$(since ha "$M")|$(since ha "$M" '[d["standing"], d["gates"], d.get("by")]')" 'gate-signed:hg3|[false,1,"upkeep"]' "approve-gates --upkeep-note records gate-signed standing=false by=upkeep"
M=$(cnt ha)
ok "$(rrs approve-gates --standing --rollout "$V/ha.md" --tasks hg2 --tasks-dir "$V" --now "$NOW" >/dev/null; echo $?)" 0 "approve-gates --standing covers the US\$1 gate"
ok "$(since ha "$M")|$(since ha "$M" '[d["standing"], d["gates"]]')" "gate-signed:hg2|[true,1]" "the standing approval records gate-signed standing=true"
M=$(cnt ha)
rrs approve-gates --tasks hg1 --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ha "$M")" "" "an already-approved note records nothing"
# hand-back's via, first match: descope_armed: -> descope; --answer, a live answer spent or a fresh (block -) entry ->
# answer; else retry.
mkt hb1 ha in_progress "owner: execute-test"
row "$(trow hb1 '{"status":"blocked","blockerDiagnosis":"the tests fail on Z"}')" >/dev/null
mkt hd ha in_progress "owner: execute-test"
row "$(trow hd '{"status":"plan-blocked","blockerDiagnosis":"Round 1: the plan misses a step"}')" >/dev/null
setfm hd descope_armed 2026-10-05T10:20+00:00
mkt hp ha review
rrs record-answer --tasks hp --rollout "$V/ha.md" --tasks-dir "$V" --now 2026-10-05T10:30:00Z --kind decision --ask "no PR: re-run it?" --answer yes --fingerprint - >/dev/null
mkt hi ha review "pr: $PR/252" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks hi --tasks-dir "$V" --now "$NOW" >/dev/null
lead hi integration 'merge declined at the --gated hold' >/dev/null
ST1=$(python3 "$LI" inputs --note "$V/ra1.md" --now "$NOW" | python3 -c 'import json,sys; print(json.load(sys.stdin)["answerRecorded"]["stamp"])')
hbk() { local m; m=$(cnt ha); rrs hand-back --tasks "$1" --tasks-dir "$V" --now 2026-10-05T10:40:00Z "${@:2}" >/dev/null 2>&1
  echo "$(since ha "$m")|$(since ha "$m" '[d["via"], d["arm"]] if d["kind"] == "handed-back" else d["kind"]')"; }
ok "$(hbk hb1)" 'handed-back:hb1|["retry","run"]' "a plain block's hand-back: via retry, arm run"
ok "$(hbk ra1 --answer "$ST1")" 'handed-back:ra1|["answer","run"]' "hand-back --answer: via answer"
ok "$(hbk ra2)" 'handed-back:ra2|["answer","run"]' "a bare hand-back that spends a live answer: via answer"
ok "$(grep -c '; handed back ' "$V/ra2.md")" 1 "(the answer was spent)"
ok "$(hbk hd)" 'handed-back:hd|["descope","run"]' "a standing descope_armed: via descope"
ok "$(hbk hp)" 'handed-back:hp|["answer","run"]' "a fresh (block -) answer: via answer"
ok "$(hbk hi)" 'handed-back:hi ready:hi|["retry","integration"] "ready"' "the Integration arm: handed-back, then ready"
M=$(cnt ha)
ok "$(rrs hand-back --tasks hb1 --tasks-dir "$V" --now "$NOW" 2>/dev/null; echo $?)" 1 "a refused hand-back (hb1 runs now) exits 1"
ok "$(since ha "$M")" "" "and records nothing"
mkt ar1 ha in_progress "owner: execute-test" "auto_retries: 2"
row "$(trow ar1 '{"status":"plan-blocked","blockerDiagnosis":"Round 1: the plan misses the rollback"}')" >/dev/null
M=$(cnt ha)
ok "$(rrs auto-retry --tasks ar1 --rollout "$V/ha.md" --tasks-dir "$V" --now "$NOW" >/dev/null; echo $?)" 0 "auto-retry retries ar1"
ok "$(since ha "$M")" "auto-retry:ar1" "auto-retry records its own event and no handed-back"

echo "== 26. RACE decisions (p21-2): a verb that moves a task because Lachy's RACE decided: line lifted its hold records race-decided once"
noteline() {  # noteline <rollout> <line>: append one line to the rollout's ## Notes section
  python3 - "$V/$1.md" "$2" <<'PY2'
import sys
p, line = sys.argv[1:]
lines = open(p).read().split("\n")
i = lines.index("## Notes")
j = next((k for k in range(i + 1, len(lines)) if lines[k].startswith("## ")), len(lines))
while j > i + 1 and not lines[j - 1].strip():
    j -= 1
lines[j:j] = [line]
open(p, "w").write("\n".join(lines))
PY2
}
GH26="$TMP/gh26"
cat > "$GH26" <<'SH'
#!/usr/bin/env bash
case "$*" in
  *"pr view"*pull/260*) echo '{"state":"MERGED","mergedAt":"2026-10-05T12:00:00Z","baseRefName":"main","url":"u"}';;
  *"pr view"*) echo '{"state":"OPEN","mergedAt":null,"baseRefName":"main","url":"u"}';;
  *"repo view"*) echo main;;
esac
SH
chmod +x "$GH26"
mkt rd ha review "pr: $PR/260" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks rd --tasks-dir "$V" --now "$NOW" >/dev/null
section ha $'## Race log\n\n- 2026-10-05T11:00+00:00 [[rd]] RACE: PR #260 merged as x on parent y; re-verify it\n'
ok "$(rrs hold --tasks rd --hold race --state start --tasks-dir "$V")" "rd: hold-started race [written]" "rd's race hold opens"
M=$(cnt ha)
ok "$(rrs resume --rollout "$V/ha.md" --tasks-dir "$V" --gh-bin "$GH26" --now "$NOW" >/dev/null 2>&1; echo $?)" 3 "resume: an undecided RACE exits 3"
ok "$(since ha "$M")" "" "and records nothing"
noteline ha "- 2026-10-05 repair: [[rd]] RACE decided: the merge stands"
ok "$(rrs resume --rollout "$V/ha.md" --tasks-dir "$V" --gh-bin "$GH26" --now "$NOW" >/dev/null 2>&1; echo $?)" 0 "resume lands the decided RACE"
ok "$(since ha "$M")" "race-decided:rd hold-ended:rd lane-freed:rd merged:rd" "race-decided before the landing's events"
ok "$(since ha "$M" '[d.get("mark"), d.get("by")]' | cut -d' ' -f1)" '["RACE","resume"]' "mark RACE, by resume"
M=$(cnt ha)
rrs resume --rollout "$V/ha.md" --tasks-dir "$V" --gh-bin "$GH26" --now "$NOW" >/dev/null 2>&1
ok "$(since ha "$M")" "" "a re-run records nothing"
# a green re-verify: mark-done lands the task with no decision consumed, even with a decided line standing
mkt gv ha review "pr: $PR/261" "ready: 2026-10-05T09:00+00:00"
rrs mark-integrating --tasks gv --tasks-dir "$V" --now "$NOW" >/dev/null
python3 - "$V/ha.md" <<'PY2'
import sys
p = sys.argv[1]
t = open(p).read()
open(p, "w").write(t.replace("re-verify it\n", "re-verify it\n- 2026-10-05T11:05+00:00 [[gv]] RACE: PR #261 merged as x2; re-verify it\n", 1))
PY2
M=$(cnt ha)
rrs hold --tasks gv --hold race --state start --tasks-dir "$V" >/dev/null
noteline ha "- 2026-10-05 repair: [[gv]] RACE decided: the merge stands"
rrs mark-done --tasks gv --tasks-dir "$V" --now "$NOW" >/dev/null
ok "$(since ha "$M")" "hold-started:gv hold-ended:gv lane-freed:gv merged:gv" "mark-done after a green re-verify records no race-decided"
# UNVERIFIED: hand-back refuses it undecided; decided, it records race-decided once, then handed-back and ready
mkt u ha blocked "pr: $PR/262" 'owner: execute-test'
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-10-05T09:40+00:00)\n\nintegration: merge-task exit 8 three times: UNVERIFIED: PR #262 merged as eee; not verifiable yet; re-run to verify\n\n<!-- run 1 end sha=000000000000 -->\n' >> "$V/u.md"
M=$(cnt ha)
ok "$(rrs hand-back --tasks u --tasks-dir "$V" --now "$NOW" >/dev/null 2>&1; echo $?)" 2 "hand-back: an undecided UNVERIFIED exits 2"
ok "$(since ha "$M")" "" "and records nothing"
noteline ha "- 2026-10-05 repair: [[u]] RACE decided: re-run it"
ok "$(rrs hand-back --tasks u --tasks-dir "$V" --now "$NOW" >/dev/null 2>&1; echo $?)" 0 "decided, hand-back moves it"
ok "$(since ha "$M")" "race-decided:u handed-back:u ready:u" "race-decided, handed-back, ready"
ok "$(since ha "$M" '[d.get("mark"), d.get("by")]' | cut -d' ' -f1)" '["UNVERIFIED","hand-back"]' "mark UNVERIFIED, by hand-back"
setfm u status blocked
M=$(cnt ha)
rrs hand-back --tasks u --tasks-dir "$V" --now "$NOW" >/dev/null 2>&1
ok "$(since ha "$M")" "handed-back:u ready:u" "a second hand-back of the same decided task records no second race-decided"
# auto-retry: a plan-blocked task the Race log names is refused undecided; decided, it is retried with race-decided
# (by auto-retry) before the retry's own event, and its next block's retry records no second race-decided
mkt ar2 ha in_progress "owner: execute-test" "auto_retries: 2"
row "$(trow ar2 '{"status":"plan-blocked","blockerDiagnosis":"Round 1: the plan misses the down migration"}')" >/dev/null
python3 - "$V/ha.md" <<'PY2'
import sys
p = sys.argv[1]
t = open(p).read()
open(p, "w").write(t.replace("## Race log\n\n", "## Race log\n\n- 2026-10-05T11:10+00:00 [[ar2]] RACE: PR #263 merged as x3; re-verify it\n", 1))
PY2
arr() { rrs auto-retry --tasks ar2 --rollout "$V/ha.md" --tasks-dir "$V" --now "$1" >/dev/null 2>&1; echo $?; }
M=$(cnt ha)
ok "$(arr "$NOW")" 2 "auto-retry: an undecided RACE exits 2"
ok "$(since ha "$M")" "" "and records nothing"
noteline ha "- 2026-10-05 repair: [[ar2]] RACE decided: re-run it"
ok "$(arr "$NOW")" 0 "decided, auto-retry retries it"
ok "$(since ha "$M")" "race-decided:ar2 auto-retry:ar2" "race-decided, then auto-retry (no handed-back)"
ok "$(since ha "$M" '[d.get("mark"), d.get("by")]' | cut -d' ' -f1)" '["RACE","auto-retry"]' "mark RACE, by auto-retry"
ok "$(rrs mark-started --tasks ar2 --tasks-dir "$V" --now 2026-10-05T10:05:00Z >/dev/null; echo $?)" 0 \
  "mark-started ar2 arms its task window against the Project root (p26-3)"
row "$(trow ar2 '{"status":"plan-blocked","blockerDiagnosis":"Round 1: the plan still names no rollback test"}')" 2026-10-05T10:10:00Z >/dev/null
M=$(cnt ha)
ok "$(arr 2026-10-05T10:20:00Z)" 0 "its next block (new feedback) is retried again"
ok "$(since ha "$M")" "auto-retry:ar2" "a second auto-retry of the same decided task records no second race-decided"

echo "== 27. a Lead error at the merge step (p55-3, ADR 0085 d8): no set-aside, no retry spent, one line, one relaunch (rollout le)"
# The p54-6 incident replayed: the task's retries are spent (2 of 2), and its integrate call comes back set aside on the
# merge step's anchor STOP, which names the anchor ANCHOR_RECIPE gives. reconcile reads it as a Lead error (site
# merge-step): the note stays review, nothing is set aside or spent, the lane frees, one `lead-error` line is written,
# and `next` queues it for Integration again (the one relaunch). Side rollout le, so ro's legs and leg 24 are untouched.
H40=$A40; TB40=eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee; R40=dddddddddddddddddddddddddddddddddddddddd
MB40=ffffffffffffffffffffffffffffffffffffffff
D_CARRIES="integration: merge step STOP: anchor $H40 carries a merge — ANCHOR_RECIPE gives $R40"
D_MISMATCH="integration: merge step STOP: anchor mismatch: recorded $R40, passed $H40 — pass the recorded anchor"
D_BASE="integration: merge step STOP: taskBase $TB40 is not merge-base($H40, origin/main) = $MB40 — pass the task's own base"
RRPY="$HERE/../../_shared/scripts/run_record.py"
lerow() {  # lerow <slug> <diag> [anchor json] [metrics json] [needsHuman]: a blocked integrate set-aside row file
  python3 - "$TMP/lerow-$1.json" "$@" <<'PY'
import json, sys
out, slug, diag = sys.argv[1:4]
extra = sys.argv[4:] + ["", "", ""]
anchor = json.loads(extra[0]) if extra[0] else {"headSha": "a" * 40, "taskBase": "e" * 40}
metrics = json.loads(extra[1]) if extra[1] else {"startedAt": "2026-10-05T10:01+00:00", "finishedAt": "2026-10-05T10:03:00Z"}
row = {"slug": slug, "status": "blocked", "prUrl": "https://github.com/o/r/pull/50", "reviewRoundsUsed": 1, "rung": "",
       "blockerDiagnosis": diag, "needsHuman": extra[2] or None,
       "integration": {"outcome": "set-aside", "path": "integrator", "anchor": anchor, "headSha": "", "baseSha": "",
                       "triggers": [], "reason": diag, "metrics": metrics}}
json.dump({"rolloutSlug": "le", "tasks": [row]}, open(out, "w"))
PY
  echo "$TMP/lerow-$1.json"
}
leup() {  # leup <slug> [frontmatter lines…]: a review task on le that holds the lane
  local s=$1; shift
  mkt "$s" le review "pr: $PR/50" "ready: 2026-10-05T09:00+00:00" "$@"
  rrs mark-integrating --tasks "$s" --tasks-dir "$V" --now "$NOW" >/dev/null
}
leplant() {  # leplant <slug> <json fields>: a lead-error line already in le's record
  python3 "$RRPY" emit --rollout le --task "$1" --kind lead-error --json "$2" >/dev/null
}
lecount() { since le 0 'd["kind"] == "lead-error" and d["task"] == "'"$1"'"' | tr ' ' '\n' | grep -c true; }
LEROW='{"finishedAt":"2026-10-05T10:03:00Z","startedAt":"2026-10-05T10:01+00:00"}'   # sorted, as since() prints it
mkro le "parallel_ceiling: 2" "auto_retries: 2"
leup l1 "auto_retries_used: 2"
M=$(cnt le)
out=$(row "$(lerow l1 "$D_CARRIES")" 2026-10-05T10:05:00Z); rc=$?
ok "$rc" 0 "27a: reconcile exits 0"
ok "$out" "l1: lead error (merge-step 1/3): passed $H40, the engine names $R40; no set-aside, no retry spent; back to step 1" \
  "27a: its line names the passed anchor and the one the engine names"
ok "$(fm l1 status)|$(fm l1 integrating)|$(fm l1 auto_retries_used)" "status: review|<none>|auto_retries_used: 2" \
  "27a: the note stays review, integrating: removed, the retry counter untouched (2 of 2)"
ok "$(grep -c '^## Blocker diagnosis\|^## Integration log' "$V/l1.md")" 0 "27a: no Blocker diagnosis run, no Integration log line"
ok "$(since le "$M")" "lead-error:l1 lane-freed:l1" "27a: one lead-error line and the lane freed, no set-aside"
ok "$(since le "$M" '[d["site"], d["n"], d["bound"], "over" in d, d["call"], d["row"], d["passed"], d["named"]] if d["kind"] == "lead-error" else d["release"]')" \
  "[\"merge-step\",1,3,false,\"integrate\",$LEROW,\"$H40\",\"$R40\"] \"halt\"" "27a: site merge-step, n 1 of 3, its row, passed and named"
nx=$(rrs next --rollout "$V/le.md" --tasks-dir "$V" --running "" --now "$NOW" --dry-run 2>/dev/null)
ok "$(printf '%s' "$nx" | python3 -c 'import json,sys; d=json.load(sys.stdin); print([d["awaitingIntegration"].count("l1"), [e["slug"] for e in d["setAside"]]])')" \
  "[1, []]" "27a: next queues it for Integration once (the one relaunch) and sets nothing aside"
ok "$(python3 "$LI" inputs --note "$V/l1.md" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["autoRetry"], d["autoRetryWhy"].startswith("not set aside ("))')" \
  "False True" "27a: inputs reads no automatic retry: not set aside"

echo "== 27b. the other two STOP texts, each with its own passed value"
leup l2; leup l3
ok "$(row "$(lerow l2 "$D_MISMATCH")")" "l2: lead error (merge-step 1/3): passed $H40, the engine names $R40; no set-aside, no retry spent; back to step 1" \
  "27b: anchor mismatch: passed the head, named the recorded anchor"
ok "$(row "$(lerow l3 "$D_BASE")")" "l3: lead error (merge-step 1/3): passed $TB40, the engine names $MB40; no set-aside, no retry spent; back to step 1" \
  "27b: taskBase not merge-base: passed the task base, named the merge-base"
ok "$(fm l2 status)|$(fm l3 status)" "status: review|status: review" "27b: neither is set aside"

echo "== 27c. a row is recorded once: a replay, a replay under the redo, a cut first pass"
M=$(cnt le)
ok "$(row "$TMP/lerow-l1.json")" "l1: lead error (merge-step 1/3) already recorded for this row; no change" "27c: a replay writes no second line"
ok "$(fm l1 status)|$(fm l1 auto_retries_used)|$(grep -c '^## Blocker diagnosis' "$V/l1.md")|$(since le "$M")" "status: review|auto_retries_used: 2|0|" \
  "27c: the replay leaves the note review, no diagnosis, the counter unchanged, nothing recorded"
rrs mark-integrating --tasks l1 --tasks-dir "$V" --now "$NOW" >/dev/null
M=$(cnt le)
row "$TMP/lerow-l1.json" >/dev/null
ok "$(fm l1 integrating)|$(since le "$M")" "integrating: 2026-10-05T10:00+00:00|" "27c: a replay under the redo leaves its integrating: and adds no lane-freed"
leup l4
leplant l4 "{\"site\":\"merge-step\",\"n\":1,\"bound\":3,\"call\":\"integrate\",\"row\":$LEROW,\"passed\":\"$H40\",\"named\":\"$R40\"}"
M=$(cnt le)
ok "$(row "$(lerow l4 "$D_CARRIES")")" "l4: lead error (merge-step 1/3) already recorded for this row; its cut first pass finished: integrating: removed, lane freed" \
  "27c: a cut first pass is finished"
ok "$(fm l4 integrating)|$(fm l4 status)|$(since le "$M")|$(lecount l4)" "<none>|status: review|lane-freed:l4|1" \
  "27c: integrating: removed, one lane-freed, and still one lead-error line"

echo "== 27d. fail closed: each is an ordinary set-aside"
lefail() {  # lefail <slug> <label> <diag> [anchor] [metrics] [needsHuman]: a lane holder whose row sets it aside as today
  local s=$1 label=$2 m; shift 2
  leup "$s"; m=$(cnt le)
  row "$(lerow "$s" "$@")" >/dev/null
  ok "$(fm "$s" status)|$(since le "$m")" "status: blocked|lane-freed:$s set-aside:$s" "27d: $label: set aside as today, no lead-error line"
}
lefail lf1 "the named sha equals the passed anchor" "integration: merge step STOP: anchor $H40 carries a merge — ANCHOR_RECIPE gives $H40"
lefail lf2 "a STOP that names no value to pass" "integration: merge step STOP: anchor $H40 is not an ancestor of audit-fix/lf2's head $R40 (rewritten?)"
lefail lf3 "no metrics.startedAt" "$D_CARRIES" "" '{"finishedAt":"2026-10-05T10:03:00Z"}'
lefail lf4 "a question for a person" "$D_CARRIES" "" "" "Which anchor?"
lefail lf5 "a STOP that disagrees with the row's anchor" "$D_CARRIES" "{\"headSha\":\"$C40\",\"taskBase\":\"$TB40\"}"
leup lf6
: > "$TMP/le-file"
THREAD_EVENTS_DIR="$TMP/le-file/events" python3 "$SCRIPT" reconcile --result "$(lerow lf6 "$D_CARRIES")" --tasks-dir "$V" --now "$NOW" >/dev/null 2>&1
ok "$(fm lf6 status)|$(grep -c '^## Blocker diagnosis' "$V/lf6.md")" "status: blocked|1" "27d: an unreadable Run record: set aside as today"

echo "== 27e. the bound: the third in one session reads over; below the hand-over total it hands over (p55-5), from it it sets aside as today; another session's lines count only in total"
leup l5
for k in 1 2; do leplant l5 "{\"site\":\"command\",\"n\":$k,\"bound\":3}"; done
M=$(cnt le)
out=$(row "$(lerow l5 "$D_CARRIES")")
has "$out" "l5: lead error (merge-step 3/3): passed $H40, the engine names $R40; at the bound: the lead hands over (no set-aside)" \
  "27e: the third, its total 3, says the lead hands over"
ok "$(fm l5 status)|$(fm l5 integrating)|$(since le "$M")" "status: review|<none>|lead-error:l5 lane-freed:l5" \
  "27e: … taken as below the bound: integrating: removed, the lane freed, no set-aside"
ok "$(since le "$M" '[d["over"], d["handOver"]] if d["kind"] == "lead-error" else None' | cut -d' ' -f1)" "[true,true]" \
  "27e: the third line reads over: true and handOver: true"
M=$(cnt le)
row "$TMP/lerow-l5.json" >/dev/null
ok "$(since le "$M")|$(lecount l5)" "|3" "27e: its replay writes no second line"
leup l5b
for k in 1 2 3; do leplant l5b "{\"site\":\"command\",\"n\":$k,\"bound\":3,\"session\":\"other\"}"; done
for k in 1 2; do leplant l5b "{\"site\":\"command\",\"n\":$k,\"bound\":3}"; done
M=$(cnt le)
out=$(row "$(lerow l5b "$D_CARRIES")")
has "$out" "l5b: lead error (merge-step 3/3): at the bound, so no redo: set aside as before" "27e: the sixth of the task's total says it is at the bound"
ok "$(fm l5b status)|$(since le "$M")" "status: blocked|lead-error:l5b lane-freed:l5b set-aside:l5b" "27e: its line, then today's set-aside"
ok "$(since le "$M" '[d["over"], d["handOver"]] if d["kind"] == "lead-error" else None' | cut -d' ' -f1)" "[true,false]" \
  "27e: the sixth line reads over: true and handOver: false"
leup l6
for k in 1 2; do leplant l6 "{\"site\":\"command\",\"n\":$k,\"bound\":3,\"session\":\"other\"}"; done
has "$(row "$(lerow l6 "$D_CARRIES")")" "l6: lead error (merge-step 1/3)" "27e: another session's two lines do not count toward n"
ok "$(rrs lead-error --rollout "$V/le.md" --tasks l6 --site command --dry-run </dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["n"], d["total"])')" \
  "2 4" "27e: … and do count toward total"

echo "== 27f. --no-verdict reads the same Lead error; --dry-run writes nothing"
leup l7
M=$(cnt le)
has "$(rrs reconcile --result "$(lerow l7 "$D_CARRIES")" --tasks-dir "$V" --now "$NOW" --no-verdict)" "l7: lead error (merge-step 1/3)" \
  "27f: --no-verdict gives the same Lead error"
ok "$(fm l7 status)|$(since le "$M")" "status: review|lead-error:l7 lane-freed:l7" "27f: … with the same writes"
leup l8
M=$(cnt le)
ok "$(rrs reconcile --result "$(lerow l8 "$D_CARRIES")" --tasks-dir "$V" --now "$NOW" --dry-run)" \
  "l8: lead error (merge-step 1/3): passed $H40, the engine names $R40; no set-aside, no retry spent; back to step 1 (dry-run)" "27f: --dry-run prints its line"
ok "$(fm l8 integrating)|$(since le "$M")" "integrating: 2026-10-05T10:00+00:00|" "27f: … and writes nothing"
for frag in 'anchor mismatch: recorded $X, passed $A — pass the recorded anchor' 'carries a merge — ANCHOR_RECIPE gives $R' \
            'is not merge-base($A, $D) = $MB — pass the task'"'"'s own base'; do
  ok "$(grep -c -F -- "$frag" "$HERE/../task.workflow.js" | awk '{print ($1 > 0)}')" 1 "27: \"$frag\" is the engine's merge_stop text (LEAD_ERROR_STOPS)"
done

echo "== 28. the lead-error verb (sites args-refusal, pre-check and command)"
lev() { rrs lead-error --rollout "$V/le.md" "$@"; }
M=$(cnt le)
ok "$(printf 'thread:args-refused: verifySlot: missing\nmore\n' | lev --tasks l9 --site args-refusal --call task)" \
  '{"rollout": "le", "task": "l9", "site": "args-refusal", "n": 1, "bound": 3, "over": false, "handOver": false, "total": 1}' "28: its JSON line"
ok "$(since le "$M" '[d["task"], d["site"], d["n"], d["bound"], d["call"], d["evidence"], "over" in d, "session" in d]')" \
  '["l9","args-refusal",1,3,"task","thread:args-refused: verifySlot: missing",false,false]' "28: its line: evidence the first line, no session unset"
lev --tasks l9 --site pre-check </dev/null >/dev/null
ok "$(CLAUDE_CODE_SESSION_ID=s9 lev --tasks l9 --site command </dev/null)" \
  '{"rollout": "le", "task": "l9", "site": "command", "n": 1, "bound": 3, "over": false, "handOver": false, "total": 3}' "28: another session counts from 1"
ok "$(lev --tasks l9 --site command </dev/null)" '{"rollout": "le", "task": "l9", "site": "command", "n": 3, "bound": 3, "over": true, "handOver": true, "total": 4}' \
  "28: the third in this session is over the bound, below the hand-over total: handOver"
ok "$(since le "$M" 'd.get("over")' | tr ' ' '\n' | tail -1)|$(since le "$M" 'd.get("session")' | tr ' ' '\n' | sed -n 3p)" 'true|"s9"' \
  "28: the over line reads over: true; a session's line carries it"
ok "$(lev --site command </dev/null)" '{"rollout": "le", "task": null, "site": "command", "n": 1, "bound": 3, "over": false, "handOver": false, "total": 1}' \
  "28: a command of no task counts under the rollout"
out=$(THREAD_EVENTS_DIR="$TMP/le-file/events" lev --tasks l9 --site command </dev/null 2>"$TMP/le-err"); rc=$?
ok "$rc|$out" "1|" "28: an unreadable or unwritable events dir: exit 1, nothing on stdout"
has "$(cat "$TMP/le-err")" "no Lead error recorded; take the site's old route" "28: … its ERROR line says take the old route"
M=$(cnt le)
ok "$(lev --tasks l9 --site merge-step </dev/null >/dev/null 2>&1; echo $?)|$(since le "$M")" "2|" "28: --site merge-step is no choice (exit 2)"

echo "== 23. an unwritable events dir changes no exit, stdout or non-record stderr"
S="$TMP/s23"
# scenario <events dir> <transcript>: a fresh vault at the same path, every verb once, each call's rc and stdout
# and its stderr without run_record: lines appended to the transcript
scenario() {
  local ev=$1 tr=$2
  rm -rf "$S" && mkdir -p "$S"
  : > "$tr"; : > "$tr.rr"
  local V="$S/v"; mkdir -p "$V"
  local -x THREAD_GIT_ENV_DIR="$S/git-env"   # its own canary records: the main vault's `ro` windows are not this one's
  run() { local o e rc; o=$(THREAD_EVENTS_DIR="$ev" "$@" 2>"$S/err"); rc=$?
          e=$(grep -v '^run_record: ' "$S/err"); printf '%s\n%s\n%s\n--\n' "$rc" "$o" "$e" >> "$tr"
          grep '^run_record: ' "$S/err" >> "$tr.rr"; }
  vv() { python3 "$SCRIPT" "$@"; }
  mkro ro "parallel_ceiling: 2" "max_review_rounds: 4" "max_iterations: 3" "max_plan_rounds: 3"
  mkt a ro open; mkt b ro open
  run vv next --rollout "$V/ro.md" --tasks-dir "$V" --running "" --now "$NOW"
  setfm a status in_progress; setfm b status in_progress
  run vv mark-started --tasks a,b --rollout "$V/ro.md" --tasks-dir "$V" --now "$NOW"
  run vv bind-run --tasks a --run-id wf_a1 --call task --journal-dir "$J" --tasks-dir "$V"
  run vv reconcile --result "$(trow a "$ra")" --tasks-dir "$V" --now "$NOW"
  run vv mark-integrating --tasks a --tasks-dir "$V" --now "$NOW"
  run vv log-integration --tasks a --started 2026-10-05T10:10+00:00 --anchor $A40 --head $B40 --base $C40 --tasks-dir "$V" --now "$NOW"
  run vv hold --tasks a --hold merge --state start --tasks-dir "$V"
  run vv hold --tasks a --hold merge --state end --tasks-dir "$V"
  run vv mark-done --tasks a --tasks-dir "$V" --now "$NOW"
  run vv reconcile --result "$(trow b '{"status":"blocked","blockerDiagnosis":"x"}')" --tasks-dir "$V" --now "$NOW"
  mkt e ro review "pr: $PR/7" "ready: 2026-10-05T09:00+00:00"
  run vv mark-integrating --tasks e --tasks-dir "$V" --now "$NOW"
  run vv reconcile --result "$(irow e review integrated integrator '[]' 2026-10-05T10:01:00Z)" --tasks-dir "$V" --now "$NOW"
  run vv free-lane --tasks e --tasks-dir "$V"
  mkt m ro review "pr: $PR/11"
  run vv mark-integrating --tasks m --tasks-dir "$V" --now "$NOW"
  run sh -c "printf 'merge-task: PR is CLOSED' | python3 '$LI' set-aside --note '$V/m.md' --kind own | python3 '$SCRIPT' reconcile --result - --tasks-dir '$V' --now $NOW"
  run vv hand-back --tasks b --tasks-dir "$V" --now "$NOW"
  run vv mark-started --tasks b --tasks-dir "$V" --now "$NOW"
  mkt g ro gate-pending; printf '\n## Gated inputs (awaiting sign-off)\n\n- spend: x — cap $1\n' >> "$V/g.md"
  run vv record-answer --tasks g --rollout "$V/ro.md" --tasks-dir "$V" --now "$NOW" --kind decision --ask "sign it off?" --answer "yes" --fingerprint -
  run vv approve-gates --tasks g --tasks-dir "$V" --now "$NOW"
  run vv mark-started --tasks g --start resume --tasks-dir "$V" --now "$NOW"
  mkt d ro in_progress
  run vv mark-started --tasks d --tasks-dir "$V" --now "$NOW"
  run sh -c "printf \"workflow call failed: You've hit your usage limit\" | python3 '$LI' set-aside --note '$V/d.md' --kind own | python3 '$SCRIPT' reconcile --result - --tasks-dir '$V' --now $NOW"
  mkt k ro review "pr: $PR/15"
  run vv mark-integrating --tasks k --tasks-dir "$V" --now "$NOW"
  section ro $'## Race log\n\n- 2026-10-05T11:00+00:00 [[k]] RACE: x\n'
  run vv hold --tasks k --hold race --state start --tasks-dir "$V"
  run vv mark-done --tasks k --tasks-dir "$V" --now "$NOW"
  mkt s ro review "pr: $PR/18"
  run vv mark-integrating --tasks s --tasks-dir "$V" --now "$NOW"
  run vv resume --rollout "$V/ro.md" --tasks-dir "$V" --gh-bin "$GH" --now "$NOW"
  run vv defer --tasks b --rollout "$V/ro.md" --tasks-dir "$V"
  run vv next --rollout "$V/ro.md" --tasks-dir "$V" --running g --now "$NOW"
  mkro pz "parallel_ceiling: 2" "pause_requested: true"
  run vv next --rollout "$V/pz.md" --tasks-dir "$V" --running "" --now "$NOW"
  run vv clear-pause --rollout "$V/pz.md"
  mkt h pz in_progress
  run vv mark-started --tasks h --tasks-dir "$V" --now "$NOW"
  setfm pz paused 2026-10-05T13:00+00:00
  run vv record-pause --rollout "$V/pz.md" --tasks-dir "$V"
  run vv clear-pause --rollout "$V/pz.md"
  mkro cr "parallel_ceiling: 2" "paused: 2026-10-05T13:00+00:00"; mkt w cr in_progress
  mkro nw "parallel_ceiling: 2" 'supersedes: "[[cr]]"'
  run vv carry --from "$V/cr.md" --to "$V/nw.md" --tasks-dir "$V"
  run vv mark-started --tasks w --tasks-dir "$V" --now "$NOW"
}
scenario "$TMP/w23/events" "$TMP/t-ok"
[ -s "$TMP/w23/events/ro.jsonl" ] && ok y y "the writable run wrote ro.jsonl" || ok n y "the writable run wrote ro.jsonl"
: > "$TMP/file"
scenario "$TMP/file/events" "$TMP/t-bad"
ok "$(diff "$TMP/t-ok" "$TMP/t-bad" >/dev/null && echo same || diff "$TMP/t-ok" "$TMP/t-bad" | head -20)" same "every exit, stdout and non-record stderr is identical"
ok "$(grep -c . "$TMP/t-ok" | awk '{print ($1 > 100)}')" 1 "the transcript is not empty"
ok "$(grep -c 'Traceback' "$TMP/t-ok")" 0 "no verb crashed"
ok "$(grep -c . "$TMP/t-ok.rr")" 0 "the writable run printed no run_record line"
ok "$(grep -vc '^run_record: warning: ' "$TMP/t-bad.rr")|$(grep -c 'cannot write' "$TMP/t-bad.rr" | awk '{print ($1 > 20)}')" "0|1" \
  "the unwritable run printed only run_record warnings, one per event"
ok "$(THREAD_EVENTS_DIR="$TMP/file/events" python3 "$SCRIPT" mark-integrating --tasks s --tasks-dir "$S/v" 2>&1 >/dev/null | grep -c '^run_record: warning: cannot write')" 0 \
  "a refused verb (s is done) never reaches the writer"
mkt zz ro review "pr: $PR/23"
ok "$(THREAD_EVENTS_DIR="$TMP/file/events" python3 "$SCRIPT" mark-integrating --tasks zz --tasks-dir "$V" 2>&1 >/dev/null | grep -c '^run_record: warning: cannot write')" 1 \
  "an unwritable dir is one run_record warning"
rrs defer --tasks zz --tasks-dir "$V" >/dev/null 2>&1

echo "== 24. the pairing checker over ro's whole record"
ok "$(head -10 "$(recf ro)" | python3 -c 'import json,sys; print(" ".join(json.loads(l)["kind"] for l in sys.stdin))')" \
  "slot-taken slot-taken run-bound slot-freed ready lane-taken hold-started hold-ended lane-freed merged" "legs 1-3 in order"
check() {  # check <rollout>: run_record.py's reader rules; prints each unmatched or flagged item, or "paired"
  python3 - "$(recf "$1")" <<'PY'
import json, sys
slots, lane, holds, paused, flags = {}, None, set(), False, []
for n, raw in enumerate(open(sys.argv[1]), 1):
    d = json.loads(raw)
    k, t = d["kind"], d.get("task")
    if k == "slot-taken":
        slots.setdefault(t, n)
    elif k == "slot-freed":
        slots.pop(t, None)
    elif k == "lane-taken":
        if lane not in (None, t):
            flags.append("lane %s ended unrecorded at line %d" % (lane, n))
        lane = t
    elif k == "lane-freed":
        if lane == t:
            lane = None
        holds.discard(("merge", t))
    elif k == "hold-started":
        holds.add((d["hold"], t))
    elif k == "hold-ended":
        holds.discard((d["hold"], t))
    elif k == "paused":
        paused = True
    elif k == "resumed":
        paused = False
    elif k == "carried" and d["rollout"] == d["from"]:
        slots.pop(t, None)
        lane = None if lane == t else lane
        holds = {h for h in holds if h[1] != t}
flags += ["slot %s open" % s for s in sorted(slots)] + (["lane %s open" % lane] if lane else [])
flags += ["hold %s %s open" % h for h in sorted(holds)] + (["pause open"] if paused else [])
print("; ".join(flags) or "paired")
PY
}
ok "$(check ro)" "paired" "ro: every lane-taken, slot-taken and hold-started is closed"
ok "$(check cr)" "pause open" "cr: the carried Slot is closed; only the superseded rollout's pause stays open"
ok "$(check pz)" "paired" "pz: the hard pause freed h's Slot and i's lane"
ok "$(check nh)" "paired" "nh: each question stop freed its Slot"
ok "$(check ic)" "paired" "ic: each named Integration set-aside freed its lane"
ok "$(check mg)" "paired" "mg: each merge-task set-aside freed its lane"

echo
[ "$fail" -eq 0 ] && echo "reconcile-rollout-record: all pass" || echo "reconcile-rollout-record: FAILURES"
exit "$fail"
