#!/usr/bin/env bash
# p28-2 (Chorus ADR 0104 d4 and its Consequences): while Lachy is Away to the Morning, `next` starts a queued task only
# if its kind's usual length (the median of its past runs, from the folded call journals in the Run record) ends it
# by the Morning's hour; with fewer than 3 past runs, nothing starts in the 2 h before it. Restarts are never held,
# and the hold never halts. Off --dry-run, `next` writes the night record into the rollout's Run record: one
# away-night marker per Morning, one last-start-held line per held task, and one ran-past-morning line per task whose
# Slot was open at the Morning (execute away.md § The last starts, § The night record). `status` shows a row the last
# starts would hold, read-only (p28-7, S1-S5). An `expected` return in the file (p65-4, Chorus ADR 0128: Lunch's end)
# holds the last starts toward it too, the nearer target first, with a 30-min fallback and no night line off the
# Morning's hour (R1-R8). Every `next` and `status` call pins HOME to its scenario's own dir,
# so the operator's away.json never reaches an assertion. Temp notes only.
#
# This suite reads the record (the history and the night record), so it keeps its own THREAD_EVENTS_DIR, one per
# scenario, and ignores THREAD_TEST_EVENTS_DIR (the knob tests/run.sh honours to run every other suite against an
# unwritable events dir). The history is read Mac-wide from the events dir, so no scenario sees another's.
# Usage: bash reconcile-rollout-last-starts.test.sh   (exit 0 = pass)
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
RR="$HERE/../../_shared/scripts/run_record.py"
. "$HERE/../../../tests/lib/rollout-fixtures.sh"   # away_file
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="$TMP/events"            # the Run record stays in temp; scen points it at the scenario's own dir
export THREAD_NOTE_LOCK_DIR="$TMP/note-locks"     # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
export THREAD_GIT_ENV_DIR="$TMP/git-env"          # mark-started's canary arm (p26-3) keeps its records in temp
unset XDG_STATE_HOME

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }

D=""
scen() { D="$TMP/$1"; mkdir -p "$D/home" "$D/Archive/Rollouts"; export THREAD_EVENTS_DIR="$D/events"; echo "== $1"; }
# mkro <stem> <ceiling> [frontmatter lines...] — a rollout note in $D; its tasks list themselves as they are made (mkt).
mkro() {
  local s="$1" c="$2"; shift 2
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: %s\n' "$c"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nfixture\n\n## Queue\n\n'; } > "$D/$s.md"
}
ro() { mkro ro 3 'projects: ["[[Demo]]", "[[AI]]"]' "$@"; }   # the rollout under test: project Demo, ceiling 3
# mkt <slug> <rollout> <status> [frontmatter lines...] — a task note in $D, appended to its rollout's queue list.
mkt() {
  local s="$1" r="$2" st="$3"; shift 3
  { printf -- '---\ntags: [task]\nstatus: %s\nrollout: "[[%s]]"\n' "$st" "$r"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nbody %s\n' "$s"; } > "$D/$s.md"
  printf -- '- [[%s]]\n' "$s" >> "$D/$r.md"
}
restatus() { python3 -c 'import sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(t.replace("\nstatus: open\n", "\nstatus: %s\n" % sys.argv[2], 1))' "$D/$1.md" "$2"; }
# nx <now> [next flags...] — `next` on $D/ro.md at <now>, HOME pinned to $D/home; stderr lands in $D/err.
nx() { local now="$1"; shift; HOME="$D/home" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" --now "$now" "$@" 2>"$D/err"; }
# started <slug> <now>: the lead's § 4 stamp, then mark-started (its slot-taken lands in the record at <now>).
started() {
  restatus "$1" in_progress
  HOME="$D/home" python3 "$SCRIPT" mark-started --tasks "$1" --rollout "$D/ro.md" --tasks-dir "$D" --now "$2" >/dev/null 2>>"$D/err-ms"
}
lines() { if [ -s "$D/err" ]; then wc -l < "$D/err" | tr -d ' '; else echo 0; fi; }
# q <json> <python-expr over d> — compact JSON of the expression ('PARSE' when stdout is not one JSON object)
q() { printf '%s' "$1" | python3 -c 'import json,sys
try:
    d = json.load(sys.stdin)
except ValueError:
    print("PARSE"); sys.exit(0)
print(json.dumps(eval(sys.argv[1]), separators=(",", ":"), sort_keys=True, ensure_ascii=False))' "$2"; }
holds='{h["slug"]: h["reason"] for h in d["hold"]}'
# recq <python-expr over rows> — this scenario's ro.jsonl as `rows` (dicts), the expression as compact JSON
recq() { python3 -c 'import json,sys
try:
    rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
except FileNotFoundError:
    rows = []
print(json.dumps(eval(sys.argv[2]), separators=(",", ":"), sort_keys=True))' "$D/events/ro.jsonl" "$1"; }
count() { recq "sum(1 for r in rows if r['kind'] == '$1')"; }
NIGHT='[[r["kind"], r["task"]] + [r.get(k) for k in ("morning", "scope", "history", "usualMinutes", "slotTakenAt")] for r in rows if r["kind"] in ("away-night", "last-start-held", "ran-past-morning")]'

# The history: one finished task call per spec, through run_record.py itself (one process for many specs). A spec is
# JSON {stem, slug, scope, minutes, end, project, extra}: an archived task note <slug> (scope `-` writes no scope:),
# an archived rollout note <stem> (projects [[<project>]]), and in <stem>.jsonl a run-bound line and a completed
# `mode: task` call-journal line of durationMs <minutes>, ending at <end>. extra: note false (no task note), rnote
# false (no rollout note), bound false (no run-bound line), bind / cj (fields merged in; a null drops one), torn (the
# call-journal line torn, unparseable), runId (the call's, else wf_<slug>).
cat > "$TMP/hist.py" <<'PY'
import importlib.util, json, os, sys
from datetime import datetime
spec = importlib.util.spec_from_file_location("thread_run_record", sys.argv[1])
rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
D = sys.argv[2]
for raw in sys.argv[3:]:
    s = json.loads(raw)
    x, stem, slug = s["extra"], s["stem"], s["slug"]
    tn = os.path.join(D, "Archive", slug + ".md")
    if x.get("note", True) and not os.path.exists(tn):
        scope = "" if s["scope"] == "-" else "scope: %s\n" % s["scope"]
        with open(tn, "w") as f:
            f.write('---\ntags: [task]\nstatus: done\n%srollout: "[[%s]]"\n---\n' % (scope, stem))
    rn = os.path.join(D, "Archive", "Rollouts", stem + ".md")
    if x.get("rnote", True) and not os.path.exists(rn):
        with open(rn, "w") as f:
            f.write('---\ntags: [task, rollout]\nstatus: done\nprotocol_version: 5\nprojects: ["[[%s]]"]\n---\n' % s["project"])
    end = datetime.fromisoformat(s["end"].replace("Z", "+00:00"))
    ms, run = int(s["minutes"] * 60000), x.get("runId", "wf_" + slug.replace("-", "_"))
    bind = dict({"runId": run, "journalDir": "/nonexistent/workflows", "call": "task"}, **x.get("bind", {}))
    cj = dict({"runId": run, "status": "completed", "mode": "task", "durationMs": ms,
               "startTime": int(end.timestamp() * 1000) - ms}, **x.get("cj", {}))
    cj = {k: v for k, v in cj.items() if v is not None}
    if x.get("bound", True):
        assert rr.emit(stem, "run-bound", slug, {k: v for k, v in bind.items() if v is not None}, ts=s["end"], strict=True)
    if x.get("torn"):
        with open(rr.record_path(stem), "a") as f:
            f.write(json.dumps(dict(cj, kind="call-journal", task=slug))[:40] + "\n")
    else:
        assert rr.emit(stem, "call-journal", slug, cj, ts=s["end"], strict=True)
PY
# spec <stem> <slug> <scope> <minutes> [end] [project] [extra-json]
spec() {
  local x="${7:-}"; [ -n "$x" ] || x='{}'
  printf '{"stem":"%s","slug":"%s","scope":"%s","minutes":%s,"end":"%s","project":"%s","extra":%s}' \
    "$1" "$2" "$3" "$4" "${5:-2026-10-02T12:00:00Z}" "${6:-Demo}" "$x"
}
past() { python3 "$TMP/hist.py" "$RR" "$D" "$(spec "$@")"; }
# The default history: cross-cutting 100/110/120 min (median 110), single-file 20/25/30 (median 25), read-only 2 runs.
history() {
  python3 "$TMP/hist.py" "$RR" "$D" \
    "$(spec old-ro h-cc1 cross-cutting 100)" "$(spec old-ro h-cc2 cross-cutting 110)" "$(spec old-ro h-cc3 cross-cutting 120)" \
    "$(spec old-ro h-sf1 single-file 20)" "$(spec old-ro h-sf2 single-file 25)" "$(spec old-ro h-sf3 single-file 30)" \
    "$(spec old-ro h-ro1 read-only 10)" "$(spec old-ro h-ro2 read-only 10)"
}
# night: Away to the Morning, written at 07:00 (until today's 09:00, the Morning 09:00).
night() { away_file "$D/home" 2026-10-03T07:00:00Z true 2026-10-03T09:00:00Z 2 09:00; }

CC='last start: cross-cutting usually takes 110 min (median of 3 past runs), past the Morning at 09:00'
nohist() { printf 'last start: no history for %s (%s past runs, 3 needed), none starts in the 2 h before the Morning at 09:00' "$1" "$2"; }
NONE='{"kinds":{},"morning":null}'

# ── L1: a kind whose usual length overruns the Morning is held ─────────────────────────────────────────────────
scen l1-overrun
ro; mkt c1 ro open 'scope: cross-cutting'
history; night
J=$(nx 2026-10-03T07:30:00Z --dry-run); rc=$?
ok "$rc" 0 "L1: next exits 0"
ok "$(q "$J" '[d["start"], d["restart"], d["halt"]]')" '[[],[],null]' "L1: c1 does not start, and nothing halts"
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "L1: c1 is held by its kind's usual length"
ok "$(q "$J" 'd["lastStarts"]')" '{"kinds":{"cross-cutting":{"history":3,"usualMinutes":110}},"morning":"2026-10-03T09:00:00+00:00"}' \
  "L1: lastStarts names the Morning and the kind's reading"
ok "$(q "$J" 'list(d)[list(d).index("trickle") + 1]')" '"lastStarts"' "L1: lastStarts follows trickle"
ok "$(lines)" 0 "L1: nothing on stderr"

# ── L2: a kind that fits starts; the boundary is now + usual == the Morning ───────────────────────────────────
scen l2-fits
ro; mkt c1 ro open 'scope: cross-cutting'; mkt s1 ro open 'scope: single-file'
history; night
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" 'd["start"]')" '["s1"]' "L2: s1 (single-file, 25 min) starts at 07:30"
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "L2: c1 above it is held, and skipped, never a stop"
ok "$(q "$J" 'd["lastStarts"]["kinds"]')" '{"cross-cutting":{"history":3,"usualMinutes":110},"single-file":{"history":3,"usualMinutes":25}}' \
  "L2: both candidates' kinds are read, sorted"
J=$(nx 2026-10-03T07:10:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["hold"]]')" '[["c1","s1"],[]]' "L2: at 07:10, 07:10 + 110 min is the Morning: c1 starts"
J=$(nx 2026-10-03T07:11:00Z --dry-run)
ok "$(q "$J" '[d["start"], [h["slug"] for h in d["hold"]]]')" '[["s1"],["c1"]]' "L2: at 07:11, one minute later, c1 is held"

# ── L3: no history holds in the last two hours ─────────────────────────────────────────────────────────────────
scen l3-no-history
ro; mkt r1 ro open 'scope: read-only'
history; night
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" "$holds")" "{\"r1\":\"$(nohist read-only 2)\"}" "L3: read-only (2 runs) is held by the fallback at 07:30"
ok "$(q "$J" 'd["lastStarts"]["kinds"]')" '{"read-only":{"history":2,"usualMinutes":null}}' "L3: usualMinutes is null under 3 runs"
J=$(nx 2026-10-03T07:00:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["hold"]]')" '[["r1"],[]]' "L3: exactly 2 h before the Morning, r1 starts"
J=$(nx 2026-10-03T06:59:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["hold"]]')" '[["r1"],[]]' "L3: at 06:59, r1 starts"

# ── L4: it does not apply unless Away runs to the Morning ──────────────────────────────────────────────────────
scen l4-not-applied
ro; mkt c1 ro open 'scope: cross-cutting'
history
notapplied() {  # notapplied <label>: the file is already written
  J=$(nx 2026-10-03T07:30:00Z)
  ok "$(q "$J" '[d["start"], d["hold"], d["lastStarts"]]')" "[[\"c1\"],[],$NONE]" "L4 $1: c1 starts, lastStarts null"
}
away_file "$D/home" 2026-10-03T07:00:00Z false 2026-10-03T18:00:00Z; notapplied "a fresh not-Away file"
rm -f "$D/home/.config/thread/away.json"; notapplied "a missing file"
away_file "$D/home" 2026-10-02T07:00:00Z true 2026-10-03T09:00:00Z; notapplied "a stale file"
ok "$(lines)" 1 "L4 a stale file: its one WARN line, nothing more"
away_file "$D/home" 2026-10-03T07:00:00Z true 2026-10-05T09:00:00Z; notapplied "Away until a Morning 49.5 h out"
ok "$(count away-night)" 0 "L4: off --dry-run, no away-night marker is written in any of them"
ok "$(count last-start-held)" 0 "L4: … and no last-start-held line"

# ── L5: restarts are exempt ────────────────────────────────────────────────────────────────────────────────────
scen l5-restart
ro; mkt c2 ro in_progress 'scope: cross-cutting' 'owner: gone'; mkt c3 ro in_progress 'scope: cross-cutting' \
  'handed_back: 2026-10-03T08:00+00:00'; mkt c1 ro open 'scope: cross-cutting'
history; night
J=$(nx 2026-10-03T08:30:00Z --running "" --dry-run)
ok "$(q "$J" '[d["restart"], d["start"], d["halt"]]')" '[["c2","c3"],[],null]' \
  "L5: a stalled task and a handed-back one restart at 08:30, the last starts aside"
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "L5: the queued c1 is held"

# ── L6: a head Solo task ───────────────────────────────────────────────────────────────────────────────────────
scen l6-solo
ro; mkt x1 ro open 'scope: cross-cutting' 'solo: true'; mkt x2 ro open 'scope: single-file'
history; night
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["halt"]]')" '[[],null]' "L6: the head Solo does not start, and nothing halts"
ok "$(q "$J" "$holds")" "{\"x1\":\"${CC}\",\"x2\":\"behind solo [[x1]]\"}" "L6: the Solo reads last start:, the row below behind it"
scen l6b-solo-alone
ro; mkt y1 ro open 'scope: cross-cutting'; mkt y2 ro open 'scope: single-file' 'solo: true'; mkt y3 ro open 'scope: single-file'
history; night
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["hold"]]')" "[[\"y2\"],[{\"reason\":\"$CC\",\"slug\":\"y1\"},{\"reason\":\"behind solo [[y2]]\",\"slug\":\"y3\"}]]" \
  "L6: a held row above the Solo lets the Solo start alone, as a dependency hold does"

# ── L7: no halt, and the idle reason ───────────────────────────────────────────────────────────────────────────
scen l7-no-halt
ro; mkt c1 ro open 'scope: cross-cutting'
history; night
J=$(nx 2026-10-03T07:30:00Z)
ok "$(q "$J" '[d["start"], d["halt"], d["slotsInUse"]]')" '[[],null,0]' "L7: only c1, nothing running: neither stuck nor halted"
ok "$(recq '[[r["reason"], r["free"]] for r in rows if r["kind"] == "idle-slots"]')" '[["hold-last-start",3]]' \
  "L7: off --dry-run, idle-slots reads hold-last-start with free 3"
scen l7b-git-env
ro; mkt c1 ro open 'scope: cross-cutting'
history; night
printf '\n## Git-env log\n\n- 2026-10-03T07:00+00:00 git-env trip [[c1]] task: core.bare false→true; repo /x\n' >> "$D/ro.md"
J=$(nx 2026-10-03T07:30:00Z)
ok "$(q "$J" '[d["halt"], d["start"], [h["scope"] for h in d["gitEnvHold"]]]')" '["git-env",[],["rollout"]]' "L7: a whole-rollout git-env trip (a bare checkout) halts git-env"
ok "$(q "$J" "$holds")" '{"c1":"git-env hold: /thread:repair"}' "L7: … replacing every hold"
ok "$(count last-start-held)" 0 "L7: … so no last-start-held line is written"
ok "$(count away-night)" 1 "L7: the night's marker is still written"

# ── L8: history edges ──────────────────────────────────────────────────────────────────────────────────────────
# Two good cross-cutting runs, then one edge: each edge alone leaves the kind under 3, so c1 reads the fallback.
edge() {  # edge <label> <past args...>
  local label="$1"; shift
  scen "l8-$label"
  ro; mkt c1 ro open 'scope: cross-cutting'
  night
  python3 "$TMP/hist.py" "$RR" "$D" "$(spec old-ro h-cc1 cross-cutting 100)" "$(spec old-ro h-cc2 cross-cutting 110)" "$(spec "$@")"
  J=$(nx 2026-10-03T07:30:00Z --dry-run)
  ok "$(q "$J" "$holds")" "{\"c1\":\"$(nohist cross-cutting 2)\"}" "L8 $label: the kind reads 2 runs, the fallback"
}
edge ended-31-days-ago old-ro h-cc3 cross-cutting 120 2026-09-02T07:30:00Z
edge project-other other-ro h-cc3 cross-cutting 120 "" Other
edge no-rollout-note ghost-ro h-cc3 cross-cutting 120 "" "" '{"rnote": false}'
edge no-task-note old-ro h-cc3 cross-cutting 120 "" "" '{"note": false}'
edge resumed-from old-ro h-cc3 cross-cutting 120 "" "" '{"bind": {"resumedFrom": "wf_old"}}'
edge killed old-ro h-cc3 cross-cutting 120 "" "" '{"cj": {"status": "killed"}}'
edge integrate old-ro h-cc3 cross-cutting 120 "" "" '{"bind": {"call": "integrate"}, "cj": {"mode": "integrate"}}'
edge no-start-time old-ro h-cc3 cross-cutting 120 "" "" '{"cj": {"startTime": null}}'
edge torn-line old-ro h-cc3 cross-cutting 120 "" "" '{"torn": true}'
edge no-run-bound old-ro h-cc3 cross-cutting 120 "" "" '{"bound": false}'
# h-cc2's own call (runId wf_h_cc2) folded into a second file of the project too: one run, counted once
edge one-run-in-two-files old-ro2 h-cc2 cross-cutting 110
# The edge's spec reads its defaults when given "": spec turns an empty end or project into the default.
scen l8-a-good-third
ro; mkt c1 ro open 'scope: cross-cutting'
night
python3 "$TMP/hist.py" "$RR" "$D" "$(spec old-ro h-cc1 cross-cutting 100)" "$(spec old-ro h-cc2 cross-cutting 110)" \
  "$(spec old-ro h-cc3 cross-cutting 120 2026-09-03T07:30:00Z)"
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "L8: control: a third run ending exactly 30 days ago counts"
# A mid-run Reflection's fold-journals puts this rollout's own finished calls into ro.jsonl itself: its own note (never
# in the walk's index, which skips the rollout note) names the project, so they read as history.
scen l8-own-record
ro; mkt c1 ro open 'scope: cross-cutting'
night
own='{"rnote": false}'
python3 "$TMP/hist.py" "$RR" "$D" "$(spec ro h-cc1 cross-cutting 100 "" "" "$own")" "$(spec ro h-cc2 cross-cutting 110 "" "" "$own")" \
  "$(spec ro h-cc3 cross-cutting 120 "" "" "$own")"
ok "$(ls "$D/Archive/Rollouts")" "" "L8 own-record: no other note stands in for the rollout's own"
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "L8 own-record: three runs folded into the rollout's own record read as history"
scen l8-no-projects
mkro ro 3; mkt c1 ro open 'scope: cross-cutting'
history; night
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" "$holds")" "{\"c1\":\"$(nohist cross-cutting 0)\"}" "L8: a rollout with no projects: reads no history"
scen l8-unscoped
ro; mkt u1 ro open
history
python3 "$TMP/hist.py" "$RR" "$D" "$(spec old-ro h-un1 - 100)" "$(spec old-ro h-un2 - 100)" "$(spec old-ro h-un3 - 100)"
night
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" "$holds")" '{"u1":"last start: unscoped usually takes 100 min (median of 3 past runs), past the Morning at 09:00"}' \
  "L8: a task with no scope: is kind unscoped, in the queue and in the history"

# ── L9: the night record lists both kinds of entry ─────────────────────────────────────────────────────────────
nightrun() {  # steps 1-4 of L9 in the current scenario
  ro; mkt c1 ro open 'scope: cross-cutting'; mkt s1 ro open 'scope: single-file'
  history; night
  J=$(nx 2026-10-03T07:30:00Z)
  ok "$(q "$J" '[d["start"], [h["slug"] for h in d["hold"]]]')" '[["s1"],["c1"]]' "$1 step 1: s1 starts at 07:30, c1 is held"
  started s1 2026-10-03T07:30:00Z
  ok "$(recq '[r["ts"] for r in rows if r["kind"] == "slot-taken" and r["task"] == "s1"]')" '["2026-10-03T07:30:00.000Z"]' \
    "$1 step 2: s1's slot-taken is at 07:30"
  J=$(nx 2026-10-03T07:50:00Z)
  ok "$(q "$J" '[d["start"], d["running"], [h["slug"] for h in d["hold"]]]')" '[[],["s1"],["c1"]]' "$1 step 3: at 07:50, c1 is held again"
  ok "$(recq '[r["kind"] for r in rows if r["kind"] in ("away-night", "last-start-held")]')" '["away-night","last-start-held"]' \
    "$1 step 3: still exactly one line of each kind"
  python3 "$RR" emit --kind slot-taken --rollout ro --task e1 --json '{"settings":{"parallel_ceiling":3}}' --ts 2026-10-03T06:00:00Z
  python3 "$RR" emit --kind slot-freed --rollout ro --task e1 --json '{"outcome":"ready"}' --ts 2026-10-03T08:50:00Z
  python3 "$RR" emit --kind slot-taken --rollout ro --task f1 --json '{"settings":{"parallel_ceiling":3}}' --ts 2026-10-03T09:05:00Z
}
scen l9-night
nightrun L9
ok "$(recq "$NIGHT")" '[["away-night",null,"2026-10-03T09:00:00Z",null,null,null,null],["last-start-held","c1","2026-10-03T09:00:00Z","cross-cutting",3,110,null]]' \
  "L9: the marker and c1's held line, with its kind's reading"
away_file "$D/home" 2026-10-03T09:00:00Z false 2026-10-03T18:00:00Z 2
J=$(nx 2026-10-03T09:15:00Z)
ok "$(q "$J" '[d["start"], d["lastStarts"]["morning"], d["trickle"]["running"]]')" '[["c1"],null,2]' \
  "L9 step 5: at 09:15, not Away: c1 starts in the Trickle's one free place, no last starts"
ok "$(recq '[[r["task"], r["morning"], r["slotTakenAt"], r["scope"], r["history"], r.get("usualMinutes")] for r in rows if r["kind"] == "ran-past-morning"]')" \
  '[["s1","2026-10-03T09:00:00Z","2026-10-03T07:30:00.000Z","single-file",3,25]]' \
  "L9 step 5: one ran-past-morning line, for s1 alone (never e1, freed at 08:50, nor f1, taken at 09:05)"
ok "$(lines)" 0 "L9 step 5: nothing on stderr"
J=$(nx 2026-10-03T09:30:00Z)
ok "$(count ran-past-morning)" 1 "L9 step 6: a rerun writes no second ran-past-morning line"
ok "$(recq '[[r["kind"], r["task"]] for r in rows if r.get("morning") == "2026-10-03T09:00:00Z"]')" \
  '[["away-night",null],["last-start-held","c1"],["ran-past-morning","s1"]]' \
  "L9 step 7: grouped by morning, the night holds the marker, c1's held line and s1's ran-past line"

# ── L9b: a stale file at the Morning still records the night from its marker ──────────────────────────────────
scen l9b-stale
nightrun L9b
J=$(nx 2026-10-03T09:15:00Z)
ok "$(q "$J" '[d["trickle"]["file"], d["trickle"]["limit"], d["start"]]')" '["stale",2,["c1"]]' "L9b: the 07:00 file is stale at 09:15: Trickle 2"
ok "$(lines)" 1 "L9b: one WARN line, nothing more"
ok "$(recq '[r["task"] for r in rows if r["kind"] == "ran-past-morning"]')" '["s1"]' "L9b: s1's ran-past-morning line is written from the marker"

# ── L9c: the Slot pairing at the Morning: a from-file carried closes a Slot, and M itself is neither in nor out ──────
scen l9c-pairing
ro; mkt c1 ro open 'scope: cross-cutting'
history; night
J=$(nx 2026-10-03T07:30:00Z)
ok "$(count away-night)" 1 "L9c: the 07:30 call writes the night's marker"
ev() { python3 "$RR" emit --kind "$1" --rollout "$2" --task "$3" --json "$4" --ts "$5"; }  # ev <kind> <rollout> <task> <json> <ts>
TAKE='{"settings":{"parallel_ceiling":3}}'
ev slot-taken ro g1 "$TAKE" 2026-10-03T06:00:00Z; ev carried next-ro g1 '{"from":"ro"}' 2026-10-03T08:40:00Z
ev slot-taken ro h1 "$TAKE" 2026-10-03T09:00:00Z
ev slot-taken ro i1 "$TAKE" 2026-10-03T06:00:00Z; ev slot-freed ro i1 '{"outcome":"ready"}' 2026-10-03T09:00:00Z
ev slot-taken ro k1 "$TAKE" 2026-10-03T08:59:59Z; ev slot-freed ro k1 '{"outcome":"ready"}' 2026-10-03T09:00:01Z
ok "$(recq '[[r["task"], r["from"]] for r in rows if r["kind"] == "carried"]')" '[["g1","ro"]]' "L9c: g1's carried line sits in ro.jsonl, its from-file"
away_file "$D/home" 2026-10-03T09:00:00Z false 2026-10-03T18:00:00Z 2
J=$(nx 2026-10-03T09:15:00Z)
ran='[r["task"] for r in rows if r["kind"] == "ran-past-morning"]'
ok "$(recq "\"g1\" in $ran")" false "L9c: g1, its Slot closed by a from-file carried at 08:40, ran past no Morning"
ok "$(recq "\"h1\" in $ran")" false "L9c: h1, taken exactly at the Morning, did not run past it"
ok "$(recq "\"i1\" in $ran")" false "L9c: i1, freed exactly at the Morning, did not run past it"
ok "$(recq "$ran")" '["k1"]' "L9c: control: k1, taken a second before the Morning and freed a second after, ran past it"
ok "$(lines)" 0 "L9c: nothing on stderr"

# ── L10: --dry-run decides the same and writes nothing ────────────────────────────────────────────────────────
scen l10-dry-run
ro; mkt c1 ro open 'scope: cross-cutting'; mkt s1 ro open 'scope: single-file'
history; night
sums() { cksum "$D"/*.md | awk '{print $1 $2}' | tr '\n' ' '; }
before=$(sums); recs=$(cksum "$D"/events/*.jsonl)
DRY=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(sums)" "$before" "L10: --dry-run leaves every note byte-identical"
ok "$(cksum "$D"/events/*.jsonl)" "$recs" "L10: … and writes no record line"
ok "$(ls "$D/events")" "old-ro.jsonl" "L10: … not even the rollout's own record"
WET=$(nx 2026-10-03T07:30:00Z)
ok "$(q "$DRY" '[d["start"], d["hold"], d["lastStarts"]]')" "$(q "$WET" '[d["start"], d["hold"], d["lastStarts"]]')" \
  "L10: --dry-run gives the same starts, holds and lastStarts"

# ── L11: across a daylight-saving change, the Morning is until itself ─────────────────────────────────────────
# Melbourne's daylight saving starts at 02:00 on 2026-10-04: until 09:00+11:00 is 22:00Z, never 23:00Z.
scen l11-dst
ro; mkt c1 ro open 'scope: cross-cutting'
history
away_file "$D/home" 2026-10-03T15:00:00Z true 2026-10-04T09:00:00+11:00 2 09:00
J=$(TZ=Australia/Melbourne nx 2026-10-03T15:30:00Z --dry-run)
ok "$(q "$J" 'd["lastStarts"]["morning"]')" '"2026-10-04T09:00:00+11:00"' "L11: at 01:30+10:00, the Morning is 09:00+11:00"
J=$(TZ=Australia/Melbourne nx 2026-10-03T20:10:00Z --dry-run)
ok "$(q "$J" 'd["start"]')" '["c1"]' "L11: at 20:10Z, 20:10 + 110 min is 22:00Z, the Morning: c1 starts"
J=$(TZ=Australia/Melbourne nx 2026-10-03T20:11:00Z --dry-run)
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "L11: at 20:11Z it is held, where a +10:00 reading would start it"
# M is the same instant at the local offset, never `until`'s own: the same Morning written in Z reads alike
away_file "$D/home" 2026-10-03T15:00:00Z true 2026-10-03T22:00:00Z 2 09:00
J=$(TZ=Australia/Melbourne nx 2026-10-03T15:30:00Z --dry-run)
ok "$(q "$J" 'd["lastStarts"]["morning"]')" '"2026-10-04T09:00:00+11:00"' "L11: an until of 22:00:00Z reads M 09:00+11:00, at the local offset"

# ── L12: the 05:00 press (until tomorrow's 09:00) looks only toward tomorrow's Morning, from 24 h before it ──────
scen l12-press
ro; mkt c1 ro open 'scope: cross-cutting'; mkt s1 ro in_progress 'scope: single-file'
history
away_file "$D/home" 2026-10-03T07:00:00Z true 2026-10-04T09:00:00Z 2 09:00
J=$(nx 2026-10-03T07:30:00Z)
ok "$(q "$J" '[d["start"], d["hold"], d["lastStarts"]]')" "[[\"c1\"],[],$NONE]" "L12: at 07:30 tomorrow's Morning is 25.5 h out: c1 starts"
ok "$(count away-night)" 0 "L12: … no marker, nothing held toward today's 09:00"
python3 "$RR" emit --kind slot-taken --rollout ro --task s1 --json '{"settings":{"parallel_ceiling":3}}' --ts 2026-10-03T08:00:00Z
J=$(nx 2026-10-03T09:00:00Z)
ok "$(q "$J" '[d["start"], d["lastStarts"]["morning"]]')" '[["c1"],"2026-10-04T09:00:00+00:00"]' \
  "L12: at 09:00, exactly 24 h before tomorrow's Morning, it applies, and c1 fits"
ok "$(recq "$NIGHT")" '[["away-night",null,"2026-10-04T09:00:00Z",null,null,null,null]]' "L12: one marker, for tomorrow's Morning"
J=$(nx 2026-10-03T09:30:00Z)
ok "$(count ran-past-morning)" 0 "L12: s1's Slot open across today's 09:00 writes no ran-past line: that Morning has no marker"

# ── L13: a daytime Away block is no night (round 2's fix) ──────────────────────────────────────────────────────
scen l13-daytime
ro; mkt c1 ro open 'scope: cross-cutting'; mkt s1 ro open 'scope: single-file'
history
daytime() {  # daytime <label> <now>: the file is already written
  J=$(nx "$2")
  ok "$(q "$J" '["c1" in d["start"], d["lastStarts"]["morning"]]')" '[true,null]' "L13 $1: c1 starts, lastStarts.morning null"
}
away_file "$D/home" 2026-10-03T07:00:00Z true 2026-10-03T11:00:00Z; daytime "(c) a block spanning the Morning, until 11:00" 2026-10-03T07:30:00Z
away_file "$D/home" 2026-10-03T12:00:00Z true 2026-10-03T13:00:00Z; daytime "(a) Lunch, until 13:00" 2026-10-03T12:30:00Z
started s1 2026-10-03T12:35:00Z
away_file "$D/home" 2026-10-03T14:00:00Z true 2026-10-03T22:05:00Z; daytime "(b) the Trickle suite's block, until 22:05" 2026-10-03T14:05:00Z
ok "$(recq '[r["kind"] for r in rows if r["kind"] in ("away-night", "last-start-held")]')" '[]' \
  "L13 (a)-(c): off --dry-run, no away-night or last-start-held line"
away_file "$D/home" 2026-10-04T09:00:00Z false 2026-10-04T18:00:00Z
J=$(nx 2026-10-04T09:15:00Z)
ok "$(count ran-past-morning)" 0 "L13 (d): s1, taken at 12:35 and still open, ran past no Morning: no marker, no line"
scen l13e-seconds
ro; mkt c1 ro open 'scope: cross-cutting'
history
away_file "$D/home" 2026-10-03T07:00:00Z true 2026-10-03T09:00:30Z
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" '[d["lastStarts"]["morning"], [h["slug"] for h in d["hold"]]]')" '["2026-10-03T09:00:00+00:00",["c1"]]' \
  "L13 (e): until 09:00:30 is on the Morning to the minute: M is 09:00:00"

# ── L14: an unreadable record writes no night line, warning only when the last starts apply ───────────────────
scen l14-unreadable
ro; mkt c1 ro open 'scope: cross-cutting'
history; night
mkdir -p "$D/events/ro.jsonl"
J=$(nx 2026-10-03T07:30:00Z)
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "L14: the hold stands"
ok "$(grep -c '^run_record: warning: night record not written: ' "$D/err")" 1 "L14: one night-record warning while the last starts apply"
rm -f "$D/home/.config/thread/away.json"
J=$(nx 2026-10-03T07:30:00Z)
ok "$(grep -c 'night record' "$D/err")" 0 "L14: not Away, the same record is silent"

# ── R1-R8 (p65-4): an expected return (Chorus ADR 0128) holds the last starts as the Morning does ─────────────────
# Chorus writes the next time Lachy is expected back as `expected` (Lunch's end, or the Morning's hour). The last starts
# hold toward the nearer of the Morning (through `until`) and the expected return: with no history, nothing starts in
# the 30 min before a return off the Morning's hour. `until` 18:00 is off the Morning, as a Lunch Away writes it, so only
# `expected` applies unless a case says otherwise. A null or past `expected` holds nothing toward it, and a return off
# the Morning's hour writes no night line.
# away_expected <written_at> <until> [expected-json]: Away, morning 09:00, Trickle 2, Away cap 99, and `expected` only
# when given (`null`, or a quoted stamp).
away_expected() {
  mkdir -p "$D/home/.config/thread"
  python3 - "$D/home/.config/thread/away.json" "$@" <<'PY'
import json, sys
d = {"away": True, "until": sys.argv[3], "morning": "09:00", "trickle": 2, "away_cap": 99, "written_at": sys.argv[2]}
if len(sys.argv) > 4:
    d["expected"] = json.loads(sys.argv[4])
open(sys.argv[1], "w").write(json.dumps(d) + "\n")
PY
}
# lunch: the history for a Lunch: kind hour 60/60/60 min, kind short 20/20/20.
lunch() {
  python3 "$TMP/hist.py" "$RR" "$D" "$(spec old-ro h-hr1 hour 60)" "$(spec old-ro h-hr2 hour 60)" "$(spec old-ro h-hr3 hour 60)" \
    "$(spec old-ro h-sh1 short 20)" "$(spec old-ro h-sh2 short 20)" "$(spec old-ro h-sh3 short 20)"
}
OFF=2026-10-03T18:00:00Z   # an until off the Morning's hour
HR='last start: hour usually takes 60 min (median of 3 past runs), past the expected return at 14:00'
rethist() { printf 'last start: no history for %s (%s past runs, 3 needed), none starts in the 30 min before the expected return at %s' "$1" "$2" "$3"; }
LUNCHLS='{"kinds":{"hour":{"history":3,"usualMinutes":60},"short":{"history":3,"usualMinutes":20}},"morning":"2026-10-03T14:00:00+00:00"}'

scen r1-lunch
ro; mkt h1 ro open 'scope: hour'; mkt s1 ro open 'scope: short'
lunch; away_expected 2026-10-03T13:00:00Z "$OFF" '"2026-10-03T14:00:00Z"'
J=$(nx 2026-10-03T13:20:00Z --dry-run); rc=$?
ok "$rc" 0 "R1: next exits 0"
ok "$(q "$J" '[d["start"], d["halt"]]')" '[["s1"],null]' "R1: expected 40 min on: s1 (short, 20 min) starts, and nothing halts"
ok "$(q "$J" "$holds")" "{\"h1\":\"$HR\"}" "R1: h1 (hour, 60 min) above it is held toward the expected return"
ok "$(q "$J" 'd["lastStarts"]')" "$LUNCHLS" "R1: lastStarts.morning is the expected return, with each kind's reading"
ok "$(q "$J" 'd["trickle"]["expected"]')" '"2026-10-03T14:00:00Z"' "R1: trickle.expected is the file's, as written"
ok "$(lines)" 0 "R1: nothing on stderr"
J=$(nx 2026-10-03T13:00:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["hold"]]')" '[["h1","s1"],[]]' "R1b: at 13:00, 13:00 + 60 min is the expected return: h1 starts"
J=$(nx 2026-10-03T13:01:00Z --dry-run)
ok "$(q "$J" '[d["start"], [h["slug"] for h in d["hold"]]]')" '[["s1"],["h1"]]' "R1b: at 13:01, one minute later, h1 is held"

scen r2-no-history
ro; mkt r1 ro open 'scope: read-only'
lunch; away_expected 2026-10-03T13:00:00Z "$OFF" '"2026-10-03T14:00:00Z"'
J=$(nx 2026-10-03T13:40:00Z --dry-run)
ok "$(q "$J" "$holds")" "{\"r1\":\"$(rethist read-only 0 14:00)\"}" "R2: read-only (0 runs) is held by the 30-min fallback at 13:40"
J=$(nx 2026-10-03T13:30:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["hold"]]')" '[["r1"],[]]' "R2: exactly 30 min before the expected return, r1 starts"
J=$(nx 2026-10-03T13:31:00Z --dry-run)
ok "$(q "$J" '[d["start"], [h["slug"] for h in d["hold"]]]')" '[[],["r1"]]' "R2: at 13:31 it is held"

scen r3-nothing-held
ro; mkt h1 ro open 'scope: hour'
lunch
nothing() {  # nothing <label> <expected-json>: h1 starts, the last starts do not apply, the file fresh, no WARN
  away_expected 2026-10-03T13:00:00Z "$OFF" "$2"
  J=$(nx 2026-10-03T13:20:00Z --dry-run)
  ok "$(q "$J" '[d["start"], d["hold"], d["lastStarts"], d["trickle"]["file"]]')" "[[\"h1\"],[],$NONE,\"fresh\"]" \
    "R3 $1: h1 starts, lastStarts null, the file fresh"
  ok "$(lines)" 0 "R3 $1: nothing on stderr"
}
nothing "expected null" null
nothing "expected 13:00, before now" '"2026-10-03T13:00:00Z"'
nothing "expected 25 h out" '"2026-10-04T14:20:00Z"'
scen r3b-morning-stands
ro; mkt c1 ro open 'scope: cross-cutting'
history; away_expected 2026-10-03T07:00:00Z 2026-10-03T09:00:00Z '"2026-10-03T07:00:00Z"'
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" "[$holds, d[\"lastStarts\"][\"morning\"]]")" "[{\"c1\":\"$CC\"},\"2026-10-03T09:00:00+00:00\"]" \
  "R3b: a past expected cancels only its own target: the Morning through until still holds c1"

scen r4-no-night-line
ro; mkt h1 ro open 'scope: hour'
lunch; away_expected 2026-10-03T13:00:00Z "$OFF" '"2026-10-03T14:00:00Z"'
J=$(nx 2026-10-03T13:20:00Z)
ok "$(q "$J" '[d["start"], d["halt"], [h["slug"] for h in d["hold"]]]')" '[[],null,["h1"]]' "R4: off --dry-run, h1 is held and nothing halts"
ok "$(recq '[r["reason"] for r in rows if r["kind"] == "idle-slots"]')" '["hold-last-start"]' "R4: idle-slots reads hold-last-start"
ok "$(count away-night)" 0 "R4: a return off the Morning's hour writes no away-night marker"
ok "$(count last-start-held)" 0 "R4: … and no last-start-held line"
ok "$(lines)" 0 "R4: … and nothing on stderr"

scen r5-morning-by-expected
ro; mkt c1 ro open 'scope: cross-cutting'
history; away_expected 2026-10-03T07:00:00Z "$OFF" '"2026-10-03T09:00:00Z"'
J=$(nx 2026-10-03T07:30:00Z)
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC\"}" "R5: an expected on the Morning's hour is the Morning: c1 reads the Morning's text"
ok "$(recq "$NIGHT")" '[["away-night",null,"2026-10-03T09:00:00Z",null,null,null,null],["last-start-held","c1","2026-10-03T09:00:00Z","cross-cutting",3,110,null]]' \
  "R5: … and the night record: the marker and c1's held line"

scen r6-nearer
ro; mkt c1 ro open 'scope: cross-cutting'; mkt r1 ro open 'scope: read-only'
history; away_expected 2026-10-03T07:00:00Z 2026-10-03T09:00:00Z '"2026-10-03T08:00:00Z"'
CC8='last start: cross-cutting usually takes 110 min (median of 3 past runs), past the expected return at 08:00'
J=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" '[d["start"], d["lastStarts"]["morning"]]')" '[["r1"],"2026-10-03T08:00:00+00:00"]' \
  "R6: the expected return at 08:00 is nearer than the Morning: M is 08:00, and r1 starts exactly 30 min before it"
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC8\"}" "R6: c1 is held toward the expected return, never the Morning"
J=$(nx 2026-10-03T07:31:00Z --dry-run)
ok "$(q "$J" "$holds")" "{\"c1\":\"$CC8\",\"r1\":\"$(rethist read-only 2 08:00)\"}" "R6: at 07:31, r1 (read-only, 2 runs) is held by the 30-min fallback"

scen r7-byte-for-byte
ro; mkt c1 ro open 'scope: cross-cutting'
history; night
A=$(nx 2026-10-03T07:30:00Z --dry-run)
away_expected 2026-10-03T07:00:00Z 2026-10-03T09:00:00Z null
B=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$([ "$A" = "$B" ] && echo same || echo differ)" same "R7: L1's night without the key and with \"expected\": null: next's stdout byte for byte"
ok "$(q "$A" 'd["trickle"]["expected"]')" null "R7: trickle.expected is null with no key"
ok "$(q "$A" 'list(d["trickle"])')" '["away","file","why","limit","awayCap","until","morning","expected","elsewhere","lapsed","running","kept","capacity"]' \
  "R7: expected is the one new trickle key, after morning"
# next's top-level keys as they stood before p65-4: the new field lives inside `trickle`, never beside it.
ok "$(q "$A" 'list(d)')" \
  '["rollout","ceiling","slotsInUse","slotLimit","trickle","lastStarts","heat","start","restart","hold","running","awaitingIntegration","integrating","setAside","raceHold","gitEnvHold","laneHold","mainRed","holdUntil","onMerge","supersededBy","paused","pauseRequested","pausedNow","surfaceWait","speedHoldReleased","startUnattended","startCleared","compactions","handOver","halt","awaitingSignOff","progress"]' \
  "R7: next's top-level keys are unchanged"

scen r8-status
ro; mkt h1 ro open 'scope: hour'; mkt s1 ro open 'scope: short'
lunch; away_expected 2026-10-03T13:00:00Z "$OFF" '"2026-10-03T14:00:00Z"'
S=$(HOME="$D/home" python3 "$SCRIPT" status --rollout "$D/ro.md" --tasks-dir "$D" --now 2026-10-03T13:20:00Z 2>"$D/err")
ok "$(q "$S" '{t["slug"]: t["lastStart"] for t in d["tasks"]}')" "{\"h1\":\"$HR\",\"s1\":null}" \
  "R8: status: h1's lastStart is the expected return's reason, and s1 fits"
ok "$(q "$S" 'd["lastStarts"]')" "$LUNCHLS" "R8: … the same lastStarts as next"
ok "$(q "$S" 'd["trickle"]["expected"]')" '"2026-10-03T14:00:00Z"' "R8: … and trickle.expected"
ok "$(ls "$D/events")" "old-ro.jsonl" "R8: no record line written, not even the rollout's own"
ok "$(lines)" 0 "R8: nothing on stderr"

# ── S1-S5 (p28-7): status reads the last starts as `next` would, silently and read-only ──────────────────────────
# st <now>: status on $D/ro.md at <now>, HOME pinned to $D/home; stderr lands in $D/err.
st() { HOME="$D/home" python3 "$SCRIPT" status --rollout "$D/ro.md" --tasks-dir "$D" --now "$1" 2>"$D/err"; }
LS='{t["slug"]: t["lastStart"] for t in d["tasks"]}'
scen s1-status
ro; mkt c1 ro open 'scope: cross-cutting'; mkt s1 ro open 'scope: single-file'
history; night
sums() { cksum "$D"/*.md | awk '{print $1 $2}' | tr '\n' ' '; }
before=$(sums); recs=$(ls "$D/events"; cksum "$D"/events/*.jsonl)
J=$(st 2026-10-03T07:30:00Z); rc=$?
ok "$rc" 0 "S1: status exits 0"
ok "$(q "$J" "$LS")" "{\"c1\":\"$CC\",\"s1\":null}" "S1: c1 (cross-cutting, 110 min) shows its last start: reason; s1 (single-file) fits"
ok "$(q "$J" 'd["lastStarts"]')" '{"kinds":{"cross-cutting":{"history":3,"usualMinutes":110},"single-file":{"history":3,"usualMinutes":25}},"morning":"2026-10-03T09:00:00+00:00"}' \
  "S1: lastStarts names the Morning and each kind the rows read"
ok "$(q "$J" 'list(d)[list(d).index("trickle") + 1]')" '"lastStarts"' "S1: lastStarts follows trickle, as in next"
N=$(nx 2026-10-03T07:30:00Z --dry-run)
ok "$(q "$J" '[t["lastStart"] for t in d["tasks"] if t["slug"] == "c1"]')" "$(q "$N" '[h["reason"] for h in d["hold"] if h["slug"] == "c1"]')" \
  "S1: the reason is next --dry-run's hold for c1"
st 2026-10-03T07:30:00Z >/dev/null
ok "$(lines)" 0 "S1: nothing on stderr"
ok "$(sums)" "$before" "S1: every note byte-identical"
ok "$(ls "$D/events"; cksum "$D"/events/*.jsonl)" "$recs" "S1: no record written, not even the rollout's own"
scen s2-status-not-away
ro; mkt c1 ro open 'scope: cross-cutting'
history
away_file "$D/home" 2026-10-03T07:00:00Z false 2026-10-03T18:00:00Z
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" "[$LS, d[\"lastStarts\"]]")" "[{\"c1\":null},$NONE]" "S2: not Away: every row null, lastStarts null"
scen s3-status-waiting
ro; mkt c1 ro in_progress 'scope: cross-cutting'; mkt c2 ro open 'scope: cross-cutting' 'depends-on: [[c1]]'
history; night
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" '[[t["slug"], t["lastStart"], len(t["waitingOn"])] for t in d["tasks"]]')" '[["c1",null,0],["c2",null,1]]' \
  "S3: a running row and a queued row with waitingOn: both null"
scen s4-status-paused
ro 'paused: 2026-10-03T07:00+00:00'; mkt c1 ro open 'scope: cross-cutting'
history; night
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" "$LS")" '{"c1":null}' "S4: paused: the pause holds the row, never the last starts"
# Each of the rollout's other whole holds (cmd_status's whole_held) nulls the row too, and the same row reads $CC before
# it. whole <label>: a scenario whose c1 reads $CC, checked; the caller then adds its hold to ro.md and checks again.
whole() {
  scen "s4-status-$1"; ro; mkt c1 ro open 'scope: cross-cutting'; history; night
  ok "$(q "$(st 2026-10-03T07:30:00Z)" "$LS")" "{\"c1\":\"$CC\"}" "S4 $1 control: before the hold, c1 reads its last start"
}
whole pause-requested
python3 -c 'import sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(t.replace("\nparallel_ceiling: 3\n", "\nparallel_ceiling: 3\npause_requested: true\n", 1))' "$D/ro.md"
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" '[d["pause_requested"], d["tasks"][0]["slug"], d["tasks"][0]["lastStart"]]')" '[true,"c1",null]' \
  "S4: pause_requested: the drain holds the row, never the last starts"
whole main-red
printf '\n## Race log\n\n- 2026-10-03T07:00+00:00 [[r0]] revert did not land: conflict in a.py\n' >> "$D/ro.md"
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" '[[m["slug"] for m in d["mainRed"]], '"$LS"']')" '[["r0"],{"c1":null}]' \
  "S4: an undecided RACE revert that did not land (main red) holds the row, never the last starts"
whole git-env-rollout
printf '\n## Git-env log\n\n- 2026-10-03T07:00+00:00 git-env trip [[c1]] task: core.bare false→true; repo /x\n' >> "$D/ro.md"
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" '[[h["scope"] for h in d["gitEnvHold"]], '"$LS"']')" '[["rollout"],{"c1":null}]' \
  "S4: a whole-rollout git-env trip (a bare checkout) holds the row, never the last starts"
whole git-env-lane
printf '\n## Git-env log\n\n- 2026-10-03T07:00+00:00 git-env trip [[c1]] task: refs/heads/main a->b; repo /x\n' >> "$D/ro.md"
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" '[[h["scope"] for h in d["gitEnvHold"]], '"$LS"']')" "[[\"lane\"],{\"c1\":\"$CC\"}]" \
  "S4 control: a lane-scope git-env trip holds only the Integration lane: c1 still reads its last start"
scen s5-status-no-history
ro; mkt u1 ro open
night
J=$(st 2026-10-03T07:30:00Z)
ok "$(q "$J" "$LS")" "{\"u1\":\"$(nohist unscoped 0)\"}" "S5: no history: the fallback, named for kind unscoped"
ok "$(lines)" 0 "S5: nothing on stderr"

# ── W1-W7 (p53-3, ADR 0083 d4): a task's Weight, estimated from its repo, then measured from the Run record's peaks ──
# The measure is the upper quartile of the per-task peaks on the slot-freed lines of the rollout's project and the
# task's kind (its `scope:`) over the last 30 days, once 3 tasks have one; fewer, and the estimate stands: the repo's
# setting in rollouts.toml, else the built-in 3 GB and 2 cores. A peak is one figure per task, its per-part highest, and
# each line is windowed by its own ts before any grouping. `status` shows it on queued rows; mark-started records it in
# slot-taken's cap.weight.
# A peak spec is JSON {stem, slug, scope, peak, ts, project, extra}: an archived task note <slug> (scope `-` writes no
# scope:), an archived rollout note <stem> (projects [[<project>]]), and in <stem>.jsonl a slot-freed {outcome: ready,
# peak} line at <ts>, through run_record.py's strict emit. extra: note false (no task note), rnote false (no rollout
# note), raw true (the line appended as written, past the validator: an ill-typed peak).
cat > "$TMP/peaks.py" <<'PY'
import importlib.util, json, os, sys
spec = importlib.util.spec_from_file_location("thread_run_record", sys.argv[1])
rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
D = sys.argv[2]
for raw in sys.argv[3:]:
    s = json.loads(raw)
    x, stem, slug = s["extra"], s["stem"], s["slug"]
    tn = os.path.join(D, "Archive", slug + ".md")
    if x.get("note", True) and not os.path.exists(tn):
        scope = "" if s["scope"] == "-" else "scope: %s\n" % s["scope"]
        with open(tn, "w") as f:
            f.write('---\ntags: [task]\nstatus: done\n%srollout: "[[%s]]"\n---\n' % (scope, stem))
    rn = os.path.join(D, "Archive", "Rollouts", stem + ".md")
    if x.get("rnote", True) and not os.path.exists(rn):
        with open(rn, "w") as f:
            f.write('---\ntags: [task, rollout]\nstatus: done\nprotocol_version: 5\nprojects: ["[[%s]]"]\n---\n' % s["project"])
    fields = {"outcome": "ready", "peak": s["peak"]}
    if x.get("raw"):
        path = rr.record_path(stem)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "a") as f:
            f.write(json.dumps(dict(fields, ts=s["ts"], rollout=stem, task=slug, kind="slot-freed")) + "\n")
    else:
        assert rr.emit(stem, "slot-freed", slug, fields, ts=s["ts"], strict=True)
PY
# pspec <stem> <slug> <scope> <peak-json> [ts] [project] [extra-json]; pk <mem> <cores> is a peak's JSON
pspec() {
  local x="${7:-}"; [ -n "$x" ] || x='{}'
  printf '{"stem":"%s","slug":"%s","scope":"%s","peak":%s,"ts":"%s","project":"%s","extra":%s}' \
    "$1" "$2" "$3" "$4" "${5:-2026-10-02T12:00:00Z}" "${6:-Demo}" "$x"
}
pk() { printf '{"mem_gb":%s,"cores":%s}' "$1" "$2"; }
peaks() { python3 "$TMP/peaks.py" "$RR" "$D" "$@"; }
# The default measured history: three cross-cutting tasks of mem 1/2/3 and cores 1/2/4 (upper quartiles 2.5 and 3.0).
measured() { peaks "$(pspec old-ro p1 cross-cutting "$(pk 1 1)")" "$(pspec old-ro p2 cross-cutting "$(pk 2 2)")" \
  "$(pspec old-ro p3 cross-cutting "$(pk 3 4)")"; }
# rooted: the rollout's Project root is a git repo whose origin is github.com/o/r; tomlw <lines...>: HOME's rollouts.toml
rooted() {
  git -c init.defaultBranch=master init -q "$D/repo" && git -C "$D/repo" remote add origin https://github.com/o/r
  python3 -c 'import sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(t.replace("\nfixture\n", "\nProject root: `%s`\n" % sys.argv[2], 1))' "$D/ro.md" "$D/repo"
}
tomlw() { mkdir -p "$D/home/.config/thread"; printf '%s\n' "$@" > "$D/home/.config/thread/rollouts.toml"; }
WT='{t["slug"]: t["weight"] for t in d["tasks"]}'
W0='d["tasks"][0]["weight"]'
BUILTIN='{"cores":2.0,"history":0,"mem_gb":3.0,"source":{"cores":"built-in","mem_gb":"built-in"}}'
estimate() { printf '{"cores":2.0,"history":%s,"mem_gb":3.0,"source":{"cores":"built-in","mem_gb":"built-in"}}' "$1"; }
MEASURED='{"cores":3.0,"history":3,"mem_gb":2.5,"source":{"cores":"measured","mem_gb":"measured"}}'
NOW_W=2026-10-03T07:30:00Z

scen w1-no-history
ro; mkt w1 ro open 'scope: cross-cutting'; mkt w2 ro in_progress 'scope: cross-cutting' 'started: 2026-10-03T07:00+00:00'
J=$(st "$NOW_W")
ok "$(q "$J" "$WT")" "{\"w1\":$BUILTIN,\"w2\":null}" "W1: no history, no setting: the queued row reads the built-in, the running row null"
ok "$(lines)" 0 "W1: nothing on stderr"
scen w1b-paused
ro 'paused: 2026-10-03T07:00+00:00'; mkt w1 ro open 'scope: cross-cutting'
ok "$(q "$(st "$NOW_W")" '[d["tasks"][0]["lastStart"], d["tasks"][0]["weight"]]')" "[null,$BUILTIN]" \
  "W1: a paused rollout nulls lastStart, but the queued row still reads its Weight (information, never a hold)"

scen w2-repo-setting
ro; rooted; mkt w1 ro open 'scope: cross-cutting'
tomlw 'schema = 6' '' '[repo."o/r"]' 'weight_mem_gb = 1' 'weight_cores = 1'
ok "$(q "$(st "$NOW_W")" "$W0")" '{"cores":1.0,"history":0,"mem_gb":1.0,"source":{"cores":"file:repo","mem_gb":"file:repo"}}' \
  "W2: no history: the repo's setting, as floats"
tomlw 'schema = 6' '' '[repo."o/r"]' 'weight_cores = 1'
ok "$(q "$(st "$NOW_W")" "$W0")" '{"cores":1.0,"history":0,"mem_gb":3.0,"source":{"cores":"file:repo","mem_gb":"built-in"}}' \
  "W2: only weight_cores set: the sources are per part"
tomlw 'schema = 6' '' '[repo."o/r"]' 'weight_cores = 0'
ok "$(q "$(st "$NOW_W")" "$W0")" "$BUILTIN" "W2: a refused rollouts.toml: the built-in"

scen w3-measured
ro; mkt w1 ro open 'scope: cross-cutting'
peaks "$(pspec old-ro p1 cross-cutting "$(pk 1 1)")" "$(pspec old-ro p2 cross-cutting "$(pk 2 2)")"
ok "$(q "$(st "$NOW_W")" "$W0")" "$(estimate 2)" "W3: two tasks' peaks: the estimate stands, history 2"
peaks "$(pspec old-ro p3 cross-cutting "$(pk 3 4)")"
ok "$(q "$(st "$NOW_W")" "$W0")" "$MEASURED" "W3: three tasks' peaks: the upper quartile of each part, measured"
ok "$(lines)" 0 "W3: nothing on stderr"

scen w4-window
ro; mkt w1 ro open 'scope: cross-cutting'
peaks "$(pspec old-ro p1 cross-cutting "$(pk 1 1)")" "$(pspec old-ro p2 cross-cutting "$(pk 2 2)" 2026-09-02T07:30:00Z)" \
  "$(pspec old-ro p3 cross-cutting "$(pk 3 4)" 2026-10-03T07:30:01Z)"
ok "$(q "$(st "$NOW_W")" "$W0")" "$(estimate 1)" "W4: a peak 31 days old and one after now add nothing: history 1"
scen w4b-boundary
ro; mkt w1 ro open 'scope: cross-cutting'
peaks "$(pspec old-ro p1 cross-cutting "$(pk 1 1)")" "$(pspec old-ro p2 cross-cutting "$(pk 2 2)")" \
  "$(pspec old-ro p3 cross-cutting "$(pk 3 4)" 2026-09-03T07:30:00Z)"
ok "$(q "$(st "$NOW_W")" "$W0")" "$MEASURED" "W4: control: a peak exactly 30 days old counts"
scen w4c-windowed-before-grouped
ro; mkt w1 ro open 'scope: cross-cutting'
measured
peaks "$(pspec older-ro p1 cross-cutting "$(pk 9 9)" 2026-09-01T12:00:00Z)" "$(pspec old-ro p2 cross-cutting "$(pk 9 9)" 2026-10-03T08:00:00Z)"
ok "$(q "$(st "$NOW_W")" "$W0")" "$MEASURED" "W4: a task's higher line outside the window is not its figure: only its in-window peak counts"

scen w5-per-task
ro; mkt w1 ro open 'scope: cross-cutting'
peaks "$(pspec old-ro x1 cross-cutting "$(pk 1 4)")" "$(pspec old-ro2 x1 cross-cutting "$(pk 3 1)" 2026-10-01T12:00:00Z)" \
  "$(pspec old-ro x2 cross-cutting "$(pk 2 2)")"
ok "$(q "$(st "$NOW_W")" "$W0")" "$(estimate 2)" "W5: a task with two in-window lines counts once: history 2"
peaks "$(pspec old-ro x3 cross-cutting "$(pk 1 1)")"
ok "$(q "$(st "$NOW_W")" "$W0")" "$MEASURED" "W5: … at its per-part highest (mem 3, cores 4)"
peaks "$(pspec other-ro y1 cross-cutting "$(pk 9 9)" "" Other)" "$(pspec old-ro y2 single-file "$(pk 9 9)")" \
  "$(pspec old-ro y3 cross-cutting '{"mem_gb":true,"cores":9}' "" "" '{"raw":true}')" \
  "$(pspec old-ro y4 cross-cutting '{"mem_gb":-1,"cores":9}' "" "" '{"raw":true}')" \
  "$(pspec old-ro y5 cross-cutting '{"mem_gb":9,"cores":9,"x":1}' "" "" '{"raw":true}')" \
  "$(pspec old-ro y6 cross-cutting "$(pk 9 9)" "" "" '{"note":false}')" \
  "$(pspec ghost-ro y7 cross-cutting "$(pk 9 9)" "" "" '{"rnote":false}')"
ok "$(q "$(st "$NOW_W")" "$W0")" "$MEASURED" \
  "W5: another project's, another scope's, an ill-typed (bool, negative, extra key), a noteless task's and a rollout-noteless peak are skipped"
scen w5b-unscoped-and-no-projects
mkro ro 3; mkt w1 ro open 'scope: cross-cutting'
measured
ok "$(q "$(st "$NOW_W")" "$W0")" "$BUILTIN" "W5: a rollout with no projects: reads no peaks, the estimate stands"

scen w6-slot-taken
ro; mkt m1 ro open 'scope: cross-cutting'; mkt m2 ro open 'scope: cross-cutting'
measured
started m1 "$NOW_W"
ok "$(recq '[r["cap"]["weight"] for r in rows if r["kind"] == "slot-taken"]')" '[{"cores":3.0,"mem_gb":2.5}]' \
  "W6: mark-started records the measured Weight in slot-taken's cap.weight"
restatus m2 in_progress
HOME="$D/home" python3 "$SCRIPT" mark-started --tasks m2 --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW_W" --dry-run >/dev/null 2>>"$D/err-ms"
ok "$(count slot-taken)" 1 "W6: --dry-run records nothing"
ok "$(cat "$D/err-ms")" "" "W6: nothing on stderr"
scen w6b-slot-taken-setting
ro; rooted; mkt m1 ro open 'scope: cross-cutting'
tomlw 'schema = 6' '' '[repo."o/r"]' 'weight_mem_gb = 1' 'weight_cores = 1'
restatus m1 in_progress
HOME="$D/home" python3 "$SCRIPT" mark-started --tasks m1 --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW_W" \
  --arm-repo "$D/repo" --arm-default master >/dev/null 2>>"$D/err-ms"
ok "$(recq '[r["cap"]["weight"] for r in rows if r["kind"] == "slot-taken"]')" '[{"cores":1.0,"mem_gb":1.0}]' \
  "W6: with no history, the repo's setting is recorded"

scen w7-floor
ro; mkt m1 ro open 'scope: cross-cutting'
peaks "$(pspec old-ro p1 cross-cutting "$(pk 1 0)")" "$(pspec old-ro p2 cross-cutting "$(pk 2 0)")" \
  "$(pspec old-ro p3 cross-cutting "$(pk 3 0)")"
ok "$(q "$(st "$NOW_W")" "$W0")" '{"cores":0.1,"history":3,"mem_gb":2.5,"source":{"cores":"measured","mem_gb":"measured"}}' \
  "W7: a part that measures 0 is floored at 0.1"
started m1 "$NOW_W"
ok "$(recq '[r["cap"]["weight"] for r in rows if r["kind"] == "slot-taken"]')" '[{"cores":0.1,"mem_gb":2.5}]' \
  "W7: … and slot-taken records it, through the strict validator"
ok "$(grep -c 'refused' "$D/err-ms")" 0 "W7: … with no refusal"

[ "$fail" = 0 ] && echo "ALL PASS" || { echo "SOME FAILED"; exit 1; }
