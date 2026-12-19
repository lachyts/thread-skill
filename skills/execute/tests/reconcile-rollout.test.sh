#!/usr/bin/env bash
# Unit test for reconcile-rollout.py — runs against temp task notes, no vault/GitHub needed.
# Usage: bash reconcile-rollout.test.sh   (exit 0 = pass)
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# An absent parallel_ceiling resolves through rollout-settings.py (~/.config/thread/rollouts.toml, p15-4): every
# call that reaches it runs with HOME=$EH, an empty dir, so only the built-in applies and the operator's file never does.
EH="$TMP/settings-home"; mkdir -p "$EH"
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # the Run record (run_record.py, ADR 0032) stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
export THREAD_VERIFY_SLOTS_DIR="$TMP/verify-slots"  # verify-timeout names verify-slot.py (its verifySlot); keep any pool in temp
export THREAD_HEAT_LEVEL=0   # the Heat hold's reading, pinned: a hot Mac never flips an assertion
export TZ=UTC   # stamps are local time (reconcile-rollout.py _stamp): pinned, so a run on the Mac writes what CI's ubuntu runner writes

fail=0
check() {  # check <label> <expected-substring> <file>
  if grep -qF -- "$2" "$3"; then echo "ok   - $1"; else echo "FAIL - $1 (missing: $2)"; fail=1; fi
}
refute() {  # refute <label> <substring> <file>
  if grep -qF -- "$2" "$3"; then echo "FAIL - $1 (unexpected: $2)"; fail=1; else echo "ok   - $1"; fi
}

mknote() {  # mknote <slug> <status>
  cat > "$TMP/$1.md" <<EOF
---
tags:
  - task
status: $2
owner: execute-test
priority: normal
captured: 2026-06-04
---

## Notes

Body of $1.
EOF
}

mknote task-approved in_progress
mknote task-revised in_progress
mknote task-reviewblocked in_progress
mknote task-blocked in_progress
mknote task-planblocked in_progress

cat > "$TMP/result.json" <<EOF
{ "rolloutSlug": "test-rollout", "tasks": [
  { "slug": "task-approved",     "scope": "single-file",  "status": "review",         "prUrl": "https://github.com/o/r/pull/1", "reviewRoundsUsed": 1, "planRoundsUsed": 0, "startRung": "", "rung": "", "climbs": [], "rungDrift": "", "ran": [] },
  { "slug": "task-revised",      "scope": "cross-cutting","status": "review",         "prUrl": "https://github.com/o/r/pull/2", "reviewRoundsUsed": 3, "planRoundsUsed": 2, "startRung": "opus-high", "rung": "opus-xhigh", "climbs": [{ "stage": "review", "from": "opus-high", "to": "opus-xhigh" }], "rungDrift": "", "ran": [] },
  { "slug": "task-reviewblocked","scope": "single-file",  "status": "review-blocked", "prUrl": "https://github.com/o/r/pull/3", "reviewRoundsUsed": 4, "reviewFeedback": ["bound assertion is a no-op", "missed sibling site in foo.py"] },
  { "slug": "task-blocked",      "scope": "single-file",  "status": "blocked",        "prUrl": "", "blockerDiagnosis": "verifier never went green after 3 tries; root cause is an env mismatch.", "startRung": "opus-xhigh", "rung": "opus-xhigh", "climbs": [{ "stage": "implement", "from": "opus-xhigh", "to": "opus-xhigh" }], "rungDrift": "gone" },
  { "slug": "task-planblocked",  "scope": "cross-cutting","status": "plan-blocked",   "prUrl": "", "blockerDiagnosis": "plan not approved after 3 rounds. Accumulated feedback: ..." }
] }
EOF

# task-blocked carries a drifted rung: from an earlier stamp the ladder no longer has
python3 - "$TMP/task-blocked.md" <<'PY2'
import sys, pathlib
p = pathlib.Path(sys.argv[1])
p.write_text(p.read_text().replace("priority: normal\n", "priority: normal\nrung: gone\nmodel: fable\ntier_capped: review\n", 1))
PY2

echo "== reconcile =="
out=$(python3 "$SCRIPT" reconcile --result "$TMP/result.json" --tasks-dir "$TMP" 2>&1) || { echo "FAIL - reconcile exited non-zero"; fail=1; }
printf '%s\n' "$out"

check "approved: status review"         "status: review"                              "$TMP/task-approved.md"
check "approved: pr unquoted"           "pr: https://github.com/o/r/pull/1"            "$TMP/task-approved.md"
check "approved: review_rounds_used"    "review_rounds_used: 1"                        "$TMP/task-approved.md"
refute "approved: no plan_rounds (0)"   "plan_rounds_used"                             "$TMP/task-approved.md"
check "approved: pr after owner"        "owner: execute-test"                          "$TMP/task-approved.md"

check "revised: status review"          "status: review"                              "$TMP/task-revised.md"
check "revised: review_rounds_used 3"   "review_rounds_used: 3"                        "$TMP/task-revised.md"
check "revised: plan_rounds_used 2"     "plan_rounds_used: 2"                          "$TMP/task-revised.md"
check "revised: the reached rung stamped on a landed task" "rung: opus-xhigh"          "$TMP/task-revised.md"
refute "revised: never a model stamp"            "model:"                             "$TMP/task-revised.md"
refute "approved: an empty rung stamps nothing"  "rung:"                              "$TMP/task-approved.md"
refute "approved: no model stamp"                "model:"                             "$TMP/task-approved.md"
# p29-12: a review row names its ready: stamp; these notes name no rollout, so no call end is read: the fallback.
case "$out" in *"task-revised: status=review pr=https://github.com/o/r/pull/2 rung=opus-xhigh from=opus-high climbs=review:opus-high->opus-xhigh ready="*" (fallback) [written]"*) echo "ok   - revised: the line shows the rung, where it started and the climb" ;;
  *) echo "FAIL - revised: reconcile line (got: $out)"; fail=1 ;; esac
case "$out" in *"task-approved: status=review pr=https://github.com/o/r/pull/1 ready="*" (fallback) [written]"*) echo "ok   - approved: no rung on the line" ;;
  *) echo "FAIL - approved: reconcile line (got: $out)"; fail=1 ;; esac

check "review-blocked: status"          "status: review-blocked"                       "$TMP/task-reviewblocked.md"
check "review-blocked: pr"              "pr: https://github.com/o/r/pull/3"            "$TMP/task-reviewblocked.md"
check "review-blocked: heading"         "## Review-blocked feedback"                   "$TMP/task-reviewblocked.md"
check "review-blocked: bullet"          "- missed sibling site in foo.py"              "$TMP/task-reviewblocked.md"

check "blocked: status"                 "status: blocked"                              "$TMP/task-blocked.md"
check "blocked: heading"                "## Blocker diagnosis"                         "$TMP/task-blocked.md"
check "blocked: content"                "env mismatch"                                 "$TMP/task-blocked.md"
refute "blocked: no pr written (empty)" "pr:"                                          "$TMP/task-blocked.md"
check "blocked: the drifted rung: is overwritten with the reached rung" "rung: opus-xhigh" "$TMP/task-blocked.md"
refute "blocked: the drifted name is gone"       "rung: gone"                         "$TMP/task-blocked.md"
check "blocked: a stale model: stamp is left alone (reconcile writes no legacy stamp)" "model: fable" "$TMP/task-blocked.md"
check "blocked: a stale tier_capped: stamp is left alone"  "tier_capped: review"      "$TMP/task-blocked.md"
case "$out" in *"task-blocked: status=blocked rung=opus-xhigh climbs=implement:opus-xhigh->opus-xhigh rung-drift=gone [written]"*) echo "ok   - blocked: the line shows the no-op climb and the drift, no from= when the call never left its rung" ;;
  *) echo "FAIL - blocked: reconcile line (got: $out)"; fail=1 ;; esac

check "plan-blocked: status"            "status: plan-blocked"                         "$TMP/task-planblocked.md"
check "plan-blocked: heading"           "## Plan-blocked feedback"                     "$TMP/task-planblocked.md"

echo "== a malformed rung name is an ERROR and stamps nothing =="
mknote task-badrung in_progress
for bad in '"Opus-XHigh"' '"yes"' '["opus-high"]' '"opus high"'; do
  printf '{"rolloutSlug":"t","tasks":[{"slug":"task-badrung","scope":"single-file","status":"blocked","prUrl":"","blockerDiagnosis":"x","rung":%s}]}' "$bad" > "$TMP/bad.json"
  if berr=$(python3 "$SCRIPT" reconcile --result "$TMP/bad.json" --tasks-dir "$TMP" 2>&1 >/dev/null); then
    echo "FAIL - bad rung $bad: reconcile exited 0"; fail=1
  else
    case "$berr" in *"ERROR: task-badrung: rung "*"is not a rung name"*) echo "ok   - bad rung $bad: an ERROR naming it, exit 1" ;;
      *) echo "FAIL - bad rung $bad: stderr (got: $berr)"; fail=1 ;; esac
  fi
  refute "bad rung $bad: no rung: stamped" "rung:" "$TMP/task-badrung.md"
done
check "bad rung: the rest of the row is still written" "status: blocked" "$TMP/task-badrung.md"

echo "== a pre-3.0.0 row (tier flags, no rung) maps an escalation to the ladder's top rung =="
# A call started on the tier engine can finish there (a Lost-call resume re-passes its old scriptPath). Its
# row carries model/escalated/tierCapped and no rung record. HOME is pinned so ladder.py reads this test's
# ladder file, never the operator's.
LH="$TMP/legacy-home"; mkdir -p "$LH"
mknote task-legacy-esc in_progress
mknote task-legacy-cap in_progress
mknote task-legacy-flat in_progress
cat > "$TMP/legacy.json" <<'EOF'
{ "rolloutSlug": "t", "tasks": [
  { "slug": "task-legacy-esc",  "scope": "single-file", "status": "blocked", "prUrl": "", "blockerDiagnosis": "red after the fable takeover", "model": "fable", "escalated": true, "escalatedAt": "implement", "tierCapped": false, "tierCappedAt": "" },
  { "slug": "task-legacy-cap",  "scope": "single-file", "status": "review", "prUrl": "https://github.com/o/r/pull/9", "reviewRoundsUsed": 1, "model": "opus", "escalated": false, "escalatedAt": "", "tierCapped": true, "tierCappedAt": "implement" },
  { "slug": "task-legacy-flat", "scope": "single-file", "status": "review", "prUrl": "https://github.com/o/r/pull/8", "reviewRoundsUsed": 1, "model": "opus", "escalated": false, "escalatedAt": "", "tierCapped": false, "tierCappedAt": "" }
] }
EOF
lout=$(HOME="$LH" python3 "$SCRIPT" reconcile --result "$TMP/legacy.json" --tasks-dir "$TMP" 2>"$TMP/legacy.err"); lrc=$?
lerr=$(cat "$TMP/legacy.err")
[ "$lrc" -eq 0 ] && echo "ok   - legacy: a mappable legacy row is a warning, exit 0" || { echo "FAIL - legacy: exit $lrc ($lerr)"; fail=1; }
check  "legacy escalated: stamped the built-in ladder's top rung" "rung: opus-xhigh"   "$TMP/task-legacy-esc.md"
check  "legacy tier-capped: stamped the top rung too"             "rung: opus-xhigh"   "$TMP/task-legacy-cap.md"
refute "legacy, no climb: nothing stamped"                        "rung:"              "$TMP/task-legacy-flat.md"
refute "legacy: never a model stamp"                              "model:"             "$TMP/task-legacy-esc.md"
refute "legacy: never a tier_capped stamp"                        "tier_capped:"       "$TMP/task-legacy-cap.md"
check  "legacy: the rest of the row is written"                   "status: blocked"    "$TMP/task-legacy-esc.md"
case "$lerr" in *"WARNING: task-legacy-esc: a pre-3.0.0 row (escalated, no rung) — stamped rung: opus-xhigh, the top rung of the ladder (built-in)"*) echo "ok   - legacy escalated: a WARNING naming the slug and the rung" ;;
  *) echo "FAIL - legacy escalated: WARNING (got: $lerr)"; fail=1 ;; esac
case "$lerr" in *"WARNING: task-legacy-cap: a pre-3.0.0 row (tier-capped, no rung)"*) echo "ok   - legacy tier-capped: a WARNING naming the slug" ;;
  *) echo "FAIL - legacy tier-capped: WARNING (got: $lerr)"; fail=1 ;; esac
case "$lerr" in *task-legacy-flat*) echo "FAIL - legacy, no climb: warned (got: $lerr)"; fail=1 ;; *) echo "ok   - legacy, no climb: no warning" ;; esac
case "$lout" in *"task-legacy-esc: status=blocked rung=opus-xhigh (pre-3.0.0 row, escalated) [written]"*) echo "ok   - legacy escalated: the line shows the mapped rung" ;;
  *) echo "FAIL - legacy escalated: reconcile line (got: $lout)"; fail=1 ;; esac
# The operator's ladder file decides the top rung.
mkdir -p "$LH/.config/thread"
cat > "$LH/.config/thread/ladder.toml" <<'EOF'
[[rung]]
name = "opus-high"
model = "opus"
effort = "high"
judge = "high"
review = "xhigh"

[[rung]]
name = "fable-high"
model = "fable"
effort = "high"
judge = "xhigh"
review = "max"
EOF
mknote task-legacy-esc in_progress
HOME="$LH" python3 "$SCRIPT" reconcile --result "$TMP/legacy.json" --tasks-dir "$TMP" >/dev/null 2>&1 || { echo "FAIL - legacy (file): exit"; fail=1; }
check "legacy escalated: the ladder file's top rung" "rung: fable-high" "$TMP/task-legacy-esc.md"
# A refused ladder file: an ERROR naming the slug, exit 1, nothing stamped.
printf '[[rung]]\nname = "Opus"\n' > "$LH/.config/thread/ladder.toml"
mknote task-legacy-esc in_progress
if berr=$(HOME="$LH" python3 "$SCRIPT" reconcile --result "$TMP/legacy.json" --tasks-dir "$TMP" 2>&1 >/dev/null); then
  echo "FAIL - legacy (refused ladder): reconcile exited 0"; fail=1
else
  case "$berr" in *"ERROR: task-legacy-esc: a pre-3.0.0 row (escalated, no rung) — the ladder could not be read ($LH/.config/thread/ladder.toml:1: rung 1: "*) echo "ok   - legacy (refused ladder): an ERROR naming the slug and the file's <path>:<line>: <reason>, exit 1" ;;
    *) echo "FAIL - legacy (refused ladder): stderr (got: $berr)"; fail=1 ;; esac
fi
refute "legacy (refused ladder): no rung: stamped" "rung:" "$TMP/task-legacy-esc.md"
check  "legacy (refused ladder): the rest of the row is written" "status: blocked" "$TMP/task-legacy-esc.md"

echo "== idempotency (re-run must not duplicate sections) =="
python3 "$SCRIPT" reconcile --result "$TMP/result.json" --tasks-dir "$TMP" >/dev/null
n=$(grep -c "## Review-blocked feedback" "$TMP/task-reviewblocked.md")
if [ "$n" -eq 1 ]; then echo "ok   - section not duplicated"; else echo "FAIL - section duplicated ($n)"; fail=1; fi
refute "same result: no second run"     "### Run 2 ("                                  "$TMP/task-reviewblocked.md"
refute "same result: no second run (blocked)" "### Run 2 ("                            "$TMP/task-blocked.md"

echo "== mark-done (post-merge review->done flip) =="
# task-approved is marked done first (its merge confirmed elsewhere); mark-done on it is then a no-op.
python3 - "$TMP" <<'PY'
import sys, pathlib, re
p = pathlib.Path(sys.argv[1]) / "task-approved.md"
t = p.read_text().replace("status: review", "status: done", 1)
p.write_text(t)
PY
# State here: task-approved=done, task-revised=review, task-blocked=blocked.
python3 "$SCRIPT" mark-done --tasks "task-revised" --tasks-dir "$TMP" || { echo "FAIL - mark-done exit"; fail=1; }
check "review task flipped to done"     "status: done"                                 "$TMP/task-revised.md"
refute "review status gone"             "status: review"                               "$TMP/task-revised.md"
python3 "$SCRIPT" mark-done --tasks "task-approved" --tasks-dir "$TMP" >/dev/null \
  && echo "ok   - already-done is a no-op (exit 0)" || { echo "FAIL - already-done errored"; fail=1; }
if python3 "$SCRIPT" mark-done --tasks "task-blocked" --tasks-dir "$TMP" >/dev/null 2>&1; then
  echo "FAIL - blocked task accepted"; fail=1
else echo "ok   - blocked task refused (exit 1)"; fi
check "blocked status untouched"        "status: blocked"                              "$TMP/task-blocked.md"
# Mixed call: the refusal must not stop the valid flip (read-only task at review, no pr).
mknote task-readonly review
if python3 "$SCRIPT" mark-done --tasks "task-readonly,task-planblocked" --tasks-dir "$TMP" >/dev/null 2>&1; then
  echo "FAIL - mixed call with a non-review slug exited 0"; fail=1
else echo "ok   - mixed call reports the error (exit 1)"; fi
check "read-only flipped despite mixed" "status: done"                                 "$TMP/task-readonly.md"
check "plan-blocked untouched"          "status: plan-blocked"                         "$TMP/task-planblocked.md"

echo "== status / defer (rollout-scoped, /thread:status + /thread:repair) =="
cat > "$TMP/st-rollout.md" <<EOF
---
tags: [task, rollout]
status: open
protocol_version: 5
---

## Notes
EOF
mklinked() {  # mklinked <slug> <status> <pr-or-empty> [frontmatter line]
  cat > "$TMP/$1.md" <<EOF
---
tags: [task, Demo]
status: $2
rollout: "[[st-rollout]]"
$( [ -n "$3" ] && echo "pr: \"$3\"" )
$( [ -n "${4:-}" ] && echo "$4" )
---

body $1
EOF
}
mklinked st-a  review         "https://github.com/o/r/pull/10"
# st-ro: read-only style (no pr), and it still carries a legacy wave: line that defer strips.
mklinked st-ro review         ""                                  'wave: 1'
mklinked st-b  review-blocked "https://github.com/o/r/pull/11"
printf '\n## Review-blocked feedback\n\n- needs the value supplied out-of-band\n' >> "$TMP/st-b.md"
cat > "$TMP/st-foreign.md" <<EOF
---
tags: [task, Demo]
status: open
rollout: "[[other-rollout]]"
---

nope
EOF

JSON=$(HOME="$EH" python3 "$SCRIPT" status --rollout "$TMP/st-rollout.md" --tasks-dir "$TMP")
grep -q '"slug": "st-ro"' <<<"$JSON"          && echo "ok   - status: read-only task included" || { echo "FAIL - read-only missing"; fail=1; }
grep -q '"slug": "st-b"' <<<"$JSON"           && echo "ok   - status: blocked task included"   || { echo "FAIL - blocked missing"; fail=1; }
if grep -q '"slug": "st-foreign"' <<<"$JSON"; then echo "FAIL - foreign rollout leaked"; fail=1; else echo "ok   - status: foreign rollout excluded"; fi
grep -q 'supplied out-of-band' <<<"$JSON"     && echo "ok   - status: blockerSummary extracted" || { echo "FAIL - blockerSummary missing"; fail=1; }
echo "$JSON" | python3 -c "
import json, sys
d = json.load(sys.stdin)
assert d['counts']['total'] == 3 and d['counts']['awaitingIntegration'] == 1 and d['counts']['setAside'] == 2, d['counts']
" && echo "ok   - status: counts" || { echo "FAIL - status: counts"; fail=1; }

# defer: pop to backlog (clears rollout:), refuses a cross-rollout note
python3 "$SCRIPT" defer --tasks "st-ro" --rollout "$TMP/st-rollout.md" --tasks-dir "$TMP" || { echo "FAIL - defer exit"; fail=1; }
check  "defer: status open"   "status: open" "$TMP/st-ro.md"
refute "defer: a legacy wave: cleared" "wave:" "$TMP/st-ro.md"
refute "defer: rollout cleared" "rollout:"   "$TMP/st-ro.md"
if python3 "$SCRIPT" defer --tasks "st-foreign" --rollout "$TMP/st-rollout.md" --tasks-dir "$TMP" >/dev/null 2>&1; then
  echo "FAIL - defer accepted a foreign-rollout task"; fail=1
else echo "ok   - defer refuses cross-rollout"; fi
# p71-1 (ADR 0090 d4): a defer that leaves a serial chain no task says it reads empty and names the drop; a chain with
# a task left, a parallel rollout and a --dry-run print none
mkchainro() {  # mkchainro <rollout> <shape line or ""> <slug>...: one Queue row per slug, each linked and open
  local ro=$1 sh=$2 s i=0; shift 2
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n%schain_copies: []\nsurfaces:\n  - "ext:x"\n---\n\n' "$sh"
    printf -- '## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n'
    for s in "$@"; do i=$((i + 1)); printf '| %d | [[%s]] | `cc-demo` from `/x` | `ext:x` |\n' "$i" "$s"; done; } > "$TMP/$ro.md"
  for s in "$@"; do printf -- '---\ntags: [task]\nstatus: open\nrollout: "[[%s]]"\n---\n\nbody\n' "$ro" > "$TMP/$s.md"; done
}
EMPTIED='no task is left in its chain: it reads empty; drop it: /thread:repair'
SER=$'shape: serial\n'
mkchainro se-one "$SER" se1
python3 "$SCRIPT" defer --tasks se1 --rollout "$TMP/se-one.md" --tasks-dir "$TMP" > "$TMP/defer.out"
check  "defer: a serial chain's last task: it reads empty, drop it" "se-one: $EMPTIED [[se-one]]" "$TMP/defer.out"
mkchainro se-bare "$SER" se2
python3 "$SCRIPT" defer --tasks se2 --tasks-dir "$TMP" > "$TMP/defer.out"
check  "defer: … with no --rollout too" "se-bare: $EMPTIED [[se-bare]]" "$TMP/defer.out"
mkchainro se-drop "$SER" se3 se4
printf -- '---\ntags: [task]\nstatus: dropped\nrollout: "[[se-drop]]"\n---\n\nbody\n' > "$TMP/se4.md"
python3 "$SCRIPT" defer --tasks se3 --rollout "$TMP/se-drop.md" --tasks-dir "$TMP" > "$TMP/defer.out"
check  "defer: … and when the only linked note left is dropped" "se-drop: $EMPTIED [[se-drop]]" "$TMP/defer.out"
mkchainro se-left "$SER" se5 se6
python3 "$SCRIPT" defer --tasks se5 --rollout "$TMP/se-left.md" --tasks-dir "$TMP" > "$TMP/defer.out"
check  "defer: control: a chain with a task left defers" "status: open" "$TMP/se5.md"
refute "defer: … and prints no drop" "$EMPTIED" "$TMP/defer.out"
mkchainro pe-one "" pe1
python3 "$SCRIPT" defer --tasks pe1 --rollout "$TMP/pe-one.md" --tasks-dir "$TMP" > "$TMP/defer.out"
refute "defer: control: a parallel rollout's last task prints no drop" "$EMPTIED" "$TMP/defer.out"
mkchainro se-dry "$SER" se7
python3 "$SCRIPT" defer --tasks se7 --rollout "$TMP/se-dry.md" --tasks-dir "$TMP" --dry-run > "$TMP/defer.out"
refute "defer: control: --dry-run prints no drop" "$EMPTIED" "$TMP/defer.out"

echo "== gated inputs (ADR 0008: gate-pending reconcile + approve-gates sign-off) =="
mknote task-gated in_progress
cat > "$TMP/gate-result.json" <<EOF
{ "rolloutSlug": "test-rollout", "tasks": [
  { "slug": "task-gated", "scope": "cross-cutting", "status": "gate-pending", "prUrl": "",
    "gatedInputs": ["spend: Replicate API — cap USD 30", "credential: PROD_API_KEY (read-only)"],
    "blockerDiagnosis": "gated inputs await human sign-off", "planRoundsUsed": 1 }
] }
EOF
python3 "$SCRIPT" reconcile --result "$TMP/gate-result.json" --tasks-dir "$TMP" || { echo "FAIL - gate reconcile exit"; fail=1; }
check  "gate: status gate-pending"      "status: gate-pending"                       "$TMP/task-gated.md"
check  "gate: pending section written"  "## Gated inputs (awaiting sign-off)"        "$TMP/task-gated.md"
check  "gate: gate bullet carries cap"  "- spend: Replicate API — cap USD 30"        "$TMP/task-gated.md"
refute "gate: no pr written"            "pr:"                                        "$TMP/task-gated.md"

# a refreshed declaration REPLACES the pending section (no duplicates, no stale gates)
cat > "$TMP/gate-result2.json" <<EOF
{ "rolloutSlug": "test-rollout", "tasks": [
  { "slug": "task-gated", "scope": "cross-cutting", "status": "gate-pending", "prUrl": "",
    "gatedInputs": ["spend: Replicate API — cap USD 45"], "blockerDiagnosis": "gated inputs await human sign-off", "planRoundsUsed": 1 }
] }
EOF
python3 "$SCRIPT" reconcile --result "$TMP/gate-result2.json" --tasks-dir "$TMP" >/dev/null || { echo "FAIL - gate reconcile 2 exit"; fail=1; }
check  "gate: refreshed cap present"    "cap USD 45"                                 "$TMP/task-gated.md"
refute "gate: stale cap replaced"       "cap USD 30"                                 "$TMP/task-gated.md"
n=$(grep -c "## Gated inputs (awaiting sign-off)" "$TMP/task-gated.md")
[ "$n" -eq 1 ] && echo "ok   - gate: pending section not duplicated" || { echo "FAIL - pending section duplicated ($n)"; fail=1; }

# approve-gates: pending -> approved (gate + cap + sign-off date), status back to in_progress
python3 "$SCRIPT" approve-gates --tasks "task-gated" --tasks-dir "$TMP" --date 2026-07-18 || { echo "FAIL - approve-gates exit"; fail=1; }
check  "approve: approved section"      "## Approved gates"                          "$TMP/task-gated.md"
check  "approve: gate + cap + sign-off" "- spend: Replicate API — cap USD 45 (approved 2026-07-18)" "$TMP/task-gated.md"
refute "approve: pending section gone"  "awaiting sign-off"                          "$TMP/task-gated.md"
check  "approve: status in_progress"    "status: in_progress"                        "$TMP/task-gated.md"
python3 "$SCRIPT" approve-gates --tasks "task-gated" --tasks-dir "$TMP" >/dev/null \
  && echo "ok   - approve: idempotent re-run (exit 0)" || { echo "FAIL - approve re-run errored"; fail=1; }
if python3 "$SCRIPT" approve-gates --tasks "task-planblocked" --tasks-dir "$TMP" >/dev/null 2>&1; then
  echo "FAIL - approve-gates accepted a non-gated note"; fail=1
else echo "ok   - approve-gates refuses non-gate-pending"; fi

echo "== pause / reinstate (status surfaces the pause; clear-pause reinstates) =="
# The drain that stamps `paused:` is `next`'s (reconcile-rollout-queue.test.sh); here the stamp is written
# by hand, as a hard pause writes it.
cat > "$TMP/pz-rollout.md" <<EOF
---
tags: [task, rollout]
status: open
protocol_version: 5
paused: 2026-07-18T10:00+10:00
---

## Notes
EOF

# status surfaces the pause (timestamp set, no pending request)
JSON=$(HOME="$EH" python3 "$SCRIPT" status --rollout "$TMP/pz-rollout.md" --tasks-dir "$TMP")
echo "$JSON" | python3 -c "import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get('paused') == '2026-07-18T10:00+10:00' else 1)" \
  && echo "ok   - status: paused surfaced" || { echo "FAIL - status: paused missing"; fail=1; }
echo "$JSON" | python3 -c "import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get('pause_requested') is False else 1)" \
  && echo "ok   - status: pause_requested false" || { echo "FAIL - status: pause_requested wrong"; fail=1; }

# a pending (not yet honoured) request also surfaces via status
cat > "$TMP/pz-pending.md" <<EOF
---
tags: [task, rollout]
status: open
pause_requested: true
---

## Notes
EOF
JSON=$(HOME="$EH" python3 "$SCRIPT" status --rollout "$TMP/pz-pending.md" --tasks-dir "$TMP")
echo "$JSON" | python3 -c "import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get('pause_requested') is True and not d.get('paused') else 1)" \
  && echo "ok   - status: pending request surfaced" || { echo "FAIL - status: pending request missing"; fail=1; }

# clear-pause: reinstate removes the stamp; idempotent on re-run
python3 "$SCRIPT" clear-pause --rollout "$TMP/pz-rollout.md" || { echo "FAIL - clear-pause exit"; fail=1; }
refute "reinstate: paused cleared"           "paused"                 "$TMP/pz-rollout.md"
check  "reinstate: the rest of the note kept" "protocol_version: 5"   "$TMP/pz-rollout.md"
python3 "$SCRIPT" clear-pause --rollout "$TMP/pz-rollout.md" >/dev/null \
  && echo "ok   - reinstate: idempotent (exit 0)" || { echo "FAIL - reinstate: second run errored"; fail=1; }
# clear-pause also clears a pending request (hard-pause-before-honour edge)
python3 "$SCRIPT" clear-pause --rollout "$TMP/pz-pending.md" >/dev/null || { echo "FAIL - clear-pause pending exit"; fail=1; }
refute "reinstate: pending request cleared"  "pause_requested"        "$TMP/pz-pending.md"
# paused:, paused_for and pause_requested beside an engine's own pause (p54-20), by the Run record's open paused line:
# an Engine catch-up's move window (next records mode=catch-up) and a Lead hand-over's wait (no open line: his side)
# stamp paused: and remove the drain's pause_requested in one save, so one beside them is his soft pause and clear-pause
# keeps it; his hard pause stamped by hand over a catch-up's drain, record-pause run first (mode=hard), leaves the same
# note, but there the request is the drain's and goes (the hard-pause-before-honour edge across the exception). p69-4: a
# Stage quiet's drained pause (its open line mode quiet) asks no drain once paused: stands, so one beside it is his too
while read -r pf rec want; do
  ro="pz-his-$pf-$rec"
  printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\npaused: 2026-07-18T10:00+10:00\npaused_for: %s\npause_requested: true\n---\n\n## Notes\n' \
    "$pf" > "$TMP/$ro.md"
  case "$rec" in
    hard) python3 "$SCRIPT" record-pause --rollout "$TMP/$ro.md" --tasks-dir "$TMP" >/dev/null ;;
    none) ;;
    *) python3 "$HERE/../../_shared/scripts/run_record.py" emit --rollout "$ro" --kind paused --json "{\"mode\": \"$rec\"}" ;;
  esac || { echo "FAIL - $ro: record line not written"; fail=1; }
  python3 "$SCRIPT" clear-pause --rollout "$TMP/$ro.md" > "$TMP/pz-his.out" || { echo "FAIL - clear-pause $ro exit"; fail=1; }
  refute "reinstate ($ro): the paused: cleared"   "paused:"     "$TMP/$ro.md"
  refute "reinstate ($ro): its paused_for cleared" "paused_for"  "$TMP/$ro.md"
  if [ "$want" = kept ]; then
    check  "reinstate ($ro): his pause_requested kept"      "pause_requested: true"  "$TMP/$ro.md"
    check  "reinstate ($ro): … and said so"                 "pause_requested kept"   "$TMP/pz-his.out"
  else
    refute "reinstate ($ro): the drain's pause_requested removed" "pause_requested"  "$TMP/$ro.md"
    check  "reinstate ($ro): … and said so" "paused/pause_requested/paused_for removed" "$TMP/pz-his.out"
  fi
done <<'ROWS'
catch-up catch-up kept
hand-over none kept
catch-up hard removed
quiet quiet kept
ROWS

# the retired verbs are gone with no alias (ADR 0030: no stored cursor; resolve and resume-filter lost their
# last skill reader with the queue)
for verb in cursor mark-dispatched resolve resume-filter; do
  out=$(python3 "$SCRIPT" "$verb" --tasks task-blocked --tasks-dir "$TMP" 2>&1); rc=$?
  if [ "$rc" -ne 0 ] && grep -q "invalid choice" <<<"$out"; then echo "ok   - no $verb verb"
  else echo "FAIL - the $verb verb still exists (rc $rc)"; fail=1; fi
done

echo "== review-loop memory (ceiling approvals auditable; review-blocked carries full history) =="
# (the task-reviewblocked case above, whose result has NO reviewHistory, already proves the legacy
# fallback to final-round reviewFeedback bullets — pre-2.0.3 engine results stay reconcilable)
mknote task-ceiling in_progress
mknote task-easyland in_progress
mknote task-histblocked in_progress
cat > "$TMP/mem-result.json" <<EOF
{ "rolloutSlug": "test-rollout", "tasks": [
  { "slug": "task-ceiling", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/20",
    "reviewRoundsUsed": 3, "planRoundsUsed": 0, "approvedAtCeiling": true,
    "reviewHistory": [ { "round": 1, "feedback": ["tighten the null guard"] }, { "round": 2, "feedback": ["cover the empty-list case"] } ] },
  { "slug": "task-easyland", "scope": "single-file", "status": "review", "prUrl": "https://github.com/o/r/pull/21",
    "reviewRoundsUsed": 2, "planRoundsUsed": 0, "approvedAtCeiling": false,
    "reviewHistory": [ { "round": 1, "feedback": ["rename the helper"] } ] },
  { "slug": "task-histblocked", "scope": "single-file", "status": "review-blocked", "prUrl": "https://github.com/o/r/pull/22",
    "reviewRoundsUsed": 2, "reviewFeedback": ["final-round bullet"],
    "reviewHistory": [ { "round": 1, "feedback": ["first-round bullet"] }, { "round": 2, "feedback": ["final-round bullet"] } ] }
] }
EOF
python3 "$SCRIPT" reconcile --result "$TMP/mem-result.json" --tasks-dir "$TMP" || { echo "FAIL - memory reconcile exit"; fail=1; }
check  "ceiling: history section written"   "## Review history (approved at ceiling)" "$TMP/task-ceiling.md"
check  "ceiling: rounds grouped"            "Round 1:"                                "$TMP/task-ceiling.md"
check  "ceiling: round-2 bullet"            "- cover the empty-list case"             "$TMP/task-ceiling.md"
check  "ceiling: review_rounds_used"        "review_rounds_used: 3"                   "$TMP/task-ceiling.md"
refute "non-ceiling: no history section"    "## Review history"                       "$TMP/task-easyland.md"
check  "non-ceiling: still lands clean"     "status: review"                          "$TMP/task-easyland.md"
check  "hist-blocked: heading"              "## Review-blocked feedback"              "$TMP/task-histblocked.md"
check  "hist-blocked: earlier round kept"   "- first-round bullet"                    "$TMP/task-histblocked.md"
check  "hist-blocked: grouped by round"     "Round 2:"                                "$TMP/task-histblocked.md"
python3 "$SCRIPT" reconcile --result "$TMP/mem-result.json" --tasks-dir "$TMP" >/dev/null || { echo "FAIL - memory re-reconcile exit"; fail=1; }
n=$(grep -c "## Review history (approved at ceiling)" "$TMP/task-ceiling.md")
[ "$n" -eq 1 ] && echo "ok   - ceiling: history section not duplicated on re-run" || { echo "FAIL - ceiling section duplicated ($n)"; fail=1; }

echo "== approved plan (p14-2: the row's plan upserts / removes / leaves ## Approved plan) =="
LEAD="$HERE/../scripts/lead-integrate.py"
LEAD_IN='The last approved plan, kept as a record for Integration. Not authoritative: a plan in your prompt supersedes it; with no plan in your prompt, the brief is the contract.'
planrow() {  # planrow <slug> <status> <plan-json> -> a one-row result on stdout
  printf '{ "rolloutSlug": "test-rollout", "tasks": [ { "slug": "%s", "scope": "cross-cutting", "status": "%s", "prUrl": "https://github.com/o/r/pull/30", "reviewRoundsUsed": 1, "blockerDiagnosis": "d", "gatedInputs": ["spend: x — cap $1"], "plan": %s } ] }\n' "$1" "$2" "$3"
}
nplan() { python3 "$LEAD" plan --note "$TMP/$1.md" | python3 -c 'import json,sys; sys.stdout.write(json.load(sys.stdin)["plan"])'; }
shaof() { python3 -c 'import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$1"; }
pcheck() {  # pcheck <label> <python-condition over t (the note text)> <slug>
  if python3 -c "import sys; t=open(sys.argv[1]).read(); sys.exit(0 if ($2) else 1)" "$TMP/$3.md"; then echo "ok   - $1"; else echo "FAIL - $1"; fail=1; fi
}
mknote task-plan in_progress
planrow task-plan review '"Planned on: abc\n### Files to modify\n- x\n\n### Gated inputs\nNone"' > "$TMP/plan1.json"
python3 "$SCRIPT" reconcile --result "$TMP/plan1.json" --tasks-dir "$TMP" >/dev/null || { echo "FAIL - plan reconcile exit"; fail=1; }
pcheck "plan: heading, blank, the pinned lead-in, blank, the quote" \
  "'\n## Approved plan\n\n$LEAD_IN\n\n> Planned on: abc\n> ### Files to modify\n> - x\n>\n> ### Gated inputs\n> None\n' in t" task-plan
[ "$(nplan task-plan)" = "$(printf 'Planned on: abc\n### Files to modify\n- x\n\n### Gated inputs\nNone')" ] \
  && echo "ok   - plan: lead-integrate plan reads it back exactly" || { echo "FAIL - plan: read-back differs"; fail=1; }
s1=$(shaof "$TMP/task-plan.md")
out=$(python3 "$SCRIPT" reconcile --result "$TMP/plan1.json" --tasks-dir "$TMP" 2>&1)
case "$out" in *"[no-change]"*) echo "ok   - plan: a re-reconcile is [no-change]" ;; *) echo "FAIL - plan: re-reconcile wrote ($out)"; fail=1 ;; esac
[ "$(shaof "$TMP/task-plan.md")" = "$s1" ] && echo "ok   - plan: re-reconcile byte-identical" || { echo "FAIL - plan: re-reconcile changed bytes"; fail=1; }
planrow task-plan review '"PLAN TWO"' > "$TMP/plan2.json"
python3 "$SCRIPT" reconcile --result "$TMP/plan2.json" --tasks-dir "$TMP" >/dev/null
pcheck "plan: a new plan replaces the old under one heading" \
  "t.count('## Approved plan') == 1 and '> PLAN TWO' in t and 'Planned on: abc' not in t" task-plan
s2=$(shaof "$TMP/task-plan.md")
for v in null; do
  planrow task-plan review "$v" > "$TMP/plan-null.json"
  python3 "$SCRIPT" reconcile --result "$TMP/plan-null.json" --tasks-dir "$TMP" >/dev/null
  [ "$(shaof "$TMP/task-plan.md")" = "$s2" ] && echo "ok   - plan: null leaves the note byte-identical" || { echo "FAIL - plan: null changed it"; fail=1; }
done
python3 - "$TMP/plan-null.json" "$TMP/plan-absent.json" <<'PY'
import json, sys
d = json.load(open(sys.argv[1])); del d["tasks"][0]["plan"]; json.dump(d, open(sys.argv[2], "w"))
PY
python3 "$SCRIPT" reconcile --result "$TMP/plan-absent.json" --tasks-dir "$TMP" >/dev/null
[ "$(shaof "$TMP/task-plan.md")" = "$s2" ] && echo "ok   - plan: an absent key leaves the note byte-identical" || { echo "FAIL - plan: absent key changed it"; fail=1; }
# a blocked, plan-blocked or gate-pending row with a string plan follows the same rule
for st in blocked plan-blocked gate-pending; do
  planrow task-plan "$st" "\"PLAN $st\"" > "$TMP/plan-st.json"
  python3 "$SCRIPT" reconcile --result "$TMP/plan-st.json" --tasks-dir "$TMP" >/dev/null
  pcheck "plan: a $st row upserts too" "t.count('## Approved plan') == 1 and '> PLAN $st\n' in t" task-plan
done
# a non-string, non-null plan: ERROR, exit 1, the section untouched, the rest of the row written
s3=$(shaof "$TMP/task-plan.md")
for bad in 5 '{}'; do
  planrow task-plan review "$bad" > "$TMP/plan-bad.json"
  python3 - "$TMP/task-plan.md" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1]); p.write_text(p.read_text().replace("status: gate-pending", "status: in_progress", 1))
PY
  err=$(python3 "$SCRIPT" reconcile --result "$TMP/plan-bad.json" --tasks-dir "$TMP" 2>&1 >/dev/null); rc=$?
  [ "$rc" -eq 1 ] && grep -qF "task-plan: plan is not a string or null" <<<"$err" \
    && echo "ok   - plan: $bad is an ERROR, exit 1" || { echo "FAIL - plan: $bad (rc $rc: $err)"; fail=1; }
  pcheck "plan: $bad leaves the section, the row still written" "'> PLAN gate-pending\n' in t and t.count('## Approved plan') == 1 and 'status: review\n' in t" task-plan
done
# '' and whitespace remove it; '' with no section is [no-change]
planrow task-plan review '""' > "$TMP/plan-empty.json"
python3 "$SCRIPT" reconcile --result "$TMP/plan-empty.json" --tasks-dir "$TMP" >/dev/null
pcheck "plan: '' removes the section" "'## Approved plan' not in t and 'Not authoritative' not in t" task-plan
[ -z "$(nplan task-plan)" ] && echo "ok   - plan: lead-integrate plan gives '' with no section" || { echo "FAIL - plan: read-back not empty"; fail=1; }
s4=$(shaof "$TMP/task-plan.md")
out=$(python3 "$SCRIPT" reconcile --result "$TMP/plan-empty.json" --tasks-dir "$TMP" 2>&1)
case "$out" in *"[no-change]"*) echo "ok   - plan: '' with no section is [no-change]" ;; *) echo "FAIL - plan: '' with no section wrote ($out)"; fail=1 ;; esac
[ "$(shaof "$TMP/task-plan.md")" = "$s4" ] || { echo "FAIL - plan: '' with no section changed bytes"; fail=1; }
python3 "$SCRIPT" reconcile --result "$TMP/plan2.json" --tasks-dir "$TMP" >/dev/null
planrow task-plan review '"  \n "' > "$TMP/plan-ws.json"
python3 "$SCRIPT" reconcile --result "$TMP/plan-ws.json" --tasks-dir "$TMP" >/dev/null
pcheck "plan: whitespace removes the section" "'## Approved plan' not in t" task-plan
# an adversarial plan: note structure inside it never escapes the quote; a later blocker run is still the
# latest run, and the plan reads back exactly. CRLF is stored LF.
mknote task-adv in_progress
ADV=$'---\n## Not a section\n### Run 9 (x)\n<!-- run 9 end sha=000000000000 -->\n> quoted\n\n### Gated inputs\nNone'
python3 - "$TMP/plan-adv.json" "$ADV" <<'PY'
import json, sys
json.dump({"rolloutSlug": "test-rollout", "tasks": [{"slug": "task-adv", "scope": "cross-cutting", "status": "review",
           "prUrl": "https://github.com/o/r/pull/31", "reviewRoundsUsed": 1, "plan": sys.argv[2]}]}, open(sys.argv[1], "w"))
PY
python3 "$SCRIPT" reconcile --result "$TMP/plan-adv.json" --tasks-dir "$TMP" >/dev/null || { echo "FAIL - adversarial reconcile exit"; fail=1; }
[ "$(nplan task-adv)" = "$ADV" ] && echo "ok   - plan: an adversarial plan reads back exactly" || { echo "FAIL - plan: adversarial read-back differs"; fail=1; }
pcheck "plan: '> > quoted' (one level deeper)" "'\n> > quoted\n' in t and '\n> ## Not a section\n' in t" task-adv
printf '{ "rolloutSlug": "test-rollout", "tasks": [ { "slug": "task-adv", "scope": "cross-cutting", "status": "blocked", "prUrl": "", "blockerDiagnosis": "THE LATEST BLOCKER RUN" } ] }\n' > "$TMP/adv-blocked.json"
python3 "$SCRIPT" reconcile --result "$TMP/adv-blocked.json" --tasks-dir "$TMP" >/dev/null
cat > "$TMP/adv-rollout.md" <<EOF
---
tags: [task, rollout]
status: open
protocol_version: 5
---

## Queue

- [[task-adv]]
EOF
python3 - "$TMP/task-adv.md" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1]); p.write_text(p.read_text().replace("priority: normal\n", 'priority: normal\nrollout: "[[adv-rollout]]"\n', 1))
PY
HOME="$EH" python3 "$SCRIPT" status --rollout "$TMP/adv-rollout.md" --tasks-dir "$TMP" | python3 -c '
import json, sys
t = [x for x in json.load(sys.stdin)["tasks"] if x["slug"] == "task-adv"][0]
sys.exit(0 if t["blockerSummary"] == "THE LATEST BLOCKER RUN" else 1)' \
  && echo "ok   - plan: a later Blocker diagnosis run is the blockerSummary" || { echo "FAIL - plan: blockerSummary wrong"; fail=1; }
[ "$(nplan task-adv)" = "$ADV" ] && echo "ok   - plan: still reads back exactly after the run" || { echo "FAIL - plan: read-back after the run differs"; fail=1; }
mknote task-crlf in_progress
printf '{ "rolloutSlug": "test-rollout", "tasks": [ { "slug": "task-crlf", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/32", "reviewRoundsUsed": 1, "plan": "line one\\r\\nline two\\r\\n" } ] }\n' > "$TMP/plan-crlf.json"
python3 "$SCRIPT" reconcile --result "$TMP/plan-crlf.json" --tasks-dir "$TMP" >/dev/null
pcheck "plan: CRLF stored as LF" "'> line one\n> line two\n' in t and '\r' not in t" task-crlf
[ "$(nplan task-crlf)" = "$(printf 'line one\nline two')" ] && echo "ok   - plan: CRLF reads back LF" || { echo "FAIL - plan: CRLF read-back"; fail=1; }
python3 "$LEAD" plan --note "$TMP/no-such-note.md" >/dev/null 2>&1; rc=$?
[ "$rc" -eq 2 ] && echo "ok   - plan: a missing note exits 2" || { echo "FAIL - plan: missing note rc $rc"; fail=1; }

echo "== needs you (p16-3: the row's needsHuman upserts / removes / leaves ## Needs you) =="
nhrow() {  # nhrow <slug> <status> <needsHuman-json> -> a one-row result on stdout
  printf '{ "rolloutSlug": "test-rollout", "tasks": [ { "slug": "%s", "scope": "cross-cutting", "status": "%s", "prUrl": "https://github.com/o/r/pull/40", "reviewRoundsUsed": 1, "blockerDiagnosis": "d", "gatedInputs": ["spend: x — cap $1"], "needsHuman": %s } ] }\n' "$1" "$2" "$3"
}
nhread() { python3 - "$SCRIPT" "$TMP/$1.md" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
sys.stdout.write(rr.needs_human(rr.Note(__import__("pathlib").Path(sys.argv[2]))))
PY
}
mknote task-nh in_progress
nhrow task-nh plan-blocked '"Which retention window: 7 or 30 days?"' > "$TMP/nh1.json"
python3 "$SCRIPT" reconcile --result "$TMP/nh1.json" --tasks-dir "$TMP" >/dev/null || { echo "FAIL - needs you: reconcile exit"; fail=1; }
pcheck "needs you: heading, blank, the question" "'\n## Needs you\n\nWhich retention window: 7 or 30 days?\n' in t" task-nh
[ "$(nhread task-nh)" = "Which retention window: 7 or 30 days?" ] && echo "ok   - needs you: needs_human reads it back" || { echo "FAIL - needs you: read-back ($(nhread task-nh))"; fail=1; }
s1=$(shaof "$TMP/task-nh.md")
out=$(python3 "$SCRIPT" reconcile --result "$TMP/nh1.json" --tasks-dir "$TMP" 2>&1)
case "$out" in *"[no-change]"*) echo "ok   - needs you: a re-reconcile is [no-change]" ;; *) echo "FAIL - needs you: re-reconcile wrote ($out)"; fail=1 ;; esac
[ "$(shaof "$TMP/task-nh.md")" = "$s1" ] || { echo "FAIL - needs you: re-reconcile changed bytes"; fail=1; }
nhrow task-nh plan-blocked '"  Which owner signs the DPA?  "' > "$TMP/nh2.json"
python3 "$SCRIPT" reconcile --result "$TMP/nh2.json" --tasks-dir "$TMP" >/dev/null
pcheck "needs you: a new question replaces the old under one heading" \
  "t.count('## Needs you') == 1 and '\n## Needs you\n\nWhich owner signs the DPA?\n' in t and 'retention' not in t.split('## Needs you')[1]" task-nh
s2=$(shaof "$TMP/task-nh.md")
nhrow task-nh blocked null > "$TMP/nh-null.json"
python3 "$SCRIPT" reconcile --result "$TMP/nh-null.json" --tasks-dir "$TMP" >/dev/null
pcheck "needs you: null leaves the section" "t.count('## Needs you') == 1 and 'Which owner signs the DPA?' in t and 'status: blocked\n' in t" task-nh
python3 - "$TMP/nh-null.json" "$TMP/nh-absent.json" <<'PY'
import json, sys
d = json.load(open(sys.argv[1])); del d["tasks"][0]["needsHuman"]; json.dump(d, open(sys.argv[2], "w"))
PY
python3 "$SCRIPT" reconcile --result "$TMP/nh-absent.json" --tasks-dir "$TMP" >/dev/null
pcheck "needs you: an absent key leaves the section" "t.count('## Needs you') == 1 and 'Which owner signs the DPA?' in t" task-nh
# the review, gate-pending and blocked statuses upsert too
for st in review gate-pending blocked review-blocked; do
  nhrow task-nh "$st" "\"Q for $st?\"" > "$TMP/nh-st.json"
  python3 "$SCRIPT" reconcile --result "$TMP/nh-st.json" --tasks-dir "$TMP" >/dev/null
  pcheck "needs you: a $st row upserts" "t.count('## Needs you') == 1 and '\n## Needs you\n\nQ for $st?\n' in t" task-nh
done
# a non-string, non-null needsHuman: ERROR, exit 1, the section untouched, the rest of the row written
for bad in 7 '["q"]'; do
  python3 - "$TMP/task-nh.md" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1]); t = p.read_text()
for s in ("review-blocked", "review", "gate-pending", "blocked", "plan-blocked"):
    t = t.replace(f"status: {s}\n", "status: in_progress\n", 1)
p.write_text(t)
PY
  nhrow task-nh plan-blocked "$bad" > "$TMP/nh-bad.json"
  err=$(python3 "$SCRIPT" reconcile --result "$TMP/nh-bad.json" --tasks-dir "$TMP" 2>&1 >/dev/null); rc=$?
  [ "$rc" -eq 1 ] && grep -qF "task-nh: needsHuman is not a string or null" <<<"$err" \
    && echo "ok   - needs you: $bad is an ERROR, exit 1" || { echo "FAIL - needs you: $bad (rc $rc: $err)"; fail=1; }
  pcheck "needs you: $bad leaves the section, the row still written" \
    "t.count('## Needs you') == 1 and 'Q for review-blocked?' in t and 'status: plan-blocked\n' in t" task-nh
done
# a question holding a `## ` line is neutralised: the section never splits, and it reads back normalised
nhrow task-nh blocked '"First line?\n## not a heading\n\n\nlast"' > "$TMP/nh-adv.json"
python3 "$SCRIPT" reconcile --result "$TMP/nh-adv.json" --tasks-dir "$TMP" >/dev/null
pcheck "needs you: a ## line is neutralised" "t.count('## Needs you') == 1 and '\n##### not a heading\n' in t and '\n## not a heading' not in t" task-nh
[ "$(nhread task-nh)" = "$(printf 'First line?\n##### not a heading\n\nlast')" ] && echo "ok   - needs you: reads back normalised" || { echo "FAIL - needs you: adversarial read-back ($(nhread task-nh))"; fail=1; }
python3 "$SCRIPT" reconcile --result "$TMP/nh-adv.json" --tasks-dir "$TMP" 2>&1 | grep -qF "[no-change]" \
  && echo "ok   - needs you: the neutralised question re-reconciles [no-change]" || { echo "FAIL - needs you: adversarial re-reconcile wrote"; fail=1; }
# --dry-run writes nothing
s3=$(shaof "$TMP/task-nh.md")
python3 "$SCRIPT" reconcile --result "$TMP/nh1.json" --tasks-dir "$TMP" --dry-run >/dev/null
[ "$(shaof "$TMP/task-nh.md")" = "$s3" ] && echo "ok   - needs you: --dry-run writes nothing" || { echo "FAIL - needs you: --dry-run wrote"; fail=1; }
# '' and whitespace remove it; '' with no section is [no-change]
nhrow task-nh review '""' > "$TMP/nh-empty.json"
python3 "$SCRIPT" reconcile --result "$TMP/nh-empty.json" --tasks-dir "$TMP" >/dev/null
pcheck "needs you: '' removes the section" "'## Needs you' not in t and 'not a heading' not in t" task-nh
[ -z "$(nhread task-nh)" ] && echo "ok   - needs you: needs_human gives '' with no section" || { echo "FAIL - needs you: read-back not empty"; fail=1; }
s4=$(shaof "$TMP/task-nh.md")
out=$(python3 "$SCRIPT" reconcile --result "$TMP/nh-empty.json" --tasks-dir "$TMP" 2>&1)
case "$out" in *"[no-change]"*) echo "ok   - needs you: '' with no section is [no-change]" ;; *) echo "FAIL - needs you: '' with no section wrote ($out)"; fail=1 ;; esac
[ "$(shaof "$TMP/task-nh.md")" = "$s4" ] || { echo "FAIL - needs you: '' with no section changed bytes"; fail=1; }
python3 "$SCRIPT" reconcile --result "$TMP/nh1.json" --tasks-dir "$TMP" >/dev/null
nhrow task-nh blocked '"  \n "' > "$TMP/nh-ws.json"
python3 "$SCRIPT" reconcile --result "$TMP/nh-ws.json" --tasks-dir "$TMP" >/dev/null
pcheck "needs you: whitespace removes the section" "'## Needs you' not in t" task-nh

echo "== verify-timeout (p14-2, p23-4: the rollout's Integration verify timeout and the machine's verify slots, read-only) =="
# Every call pins HOME: verify-timeout reads verify_slots through rollout-settings.py (the whole rollouts.toml). $EH
# holds no file (the built-in 2); VH's file sets [defaults] verify_slots; BH's is refused.
mkvt() {  # mkvt <frontmatter line or ''> -> $TMP/vt-rollout.md
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n'; [ -n "$1" ] && printf '%s\n' "$1"; printf -- '---\n\n## Notes\n'; } > "$TMP/vt-rollout.md"
}
# verify-timeout's verifySlot.script: the absolute path of the script's sibling verify-slot.py. It must exist (p32-1): VSP is
# worked out the way the script works it out, so a moved verify-slot.py would pass every vt_ok below unseen.
VSP="$(cd "$(dirname "$SCRIPT")" && pwd -P)/verify-slot.py"
[ -f "$VSP" ] && echo "ok   - verify-timeout: its sibling verify-slot.py exists ($VSP)" || { echo "FAIL - verify-timeout: no verify-slot.py at $VSP"; fail=1; }
vt_ok() {  # vt_ok <label> <frontmatter line> <expected stdout> [HOME]
  mkvt "$2"; local before after got rc; before=$(shaof "$TMP/vt-rollout.md")
  got=$(HOME="${4:-$EH}" python3 "$SCRIPT" verify-timeout --rollout "$TMP/vt-rollout.md" 2>/dev/null); rc=$?
  after=$(shaof "$TMP/vt-rollout.md")
  if [ "$rc" -eq 0 ] && [ "$got" = "$3" ] && [ "$before" = "$after" ]; then echo "ok   - verify-timeout: $1"
  else echo "FAIL - verify-timeout: $1 (rc $rc, got $got)"; fail=1; fi
}
vt_bad() {  # vt_bad <label> <frontmatter line> <raw repr in the message> [HOME]
  mkvt "$2"; local before after got err rc; before=$(shaof "$TMP/vt-rollout.md")
  got=$(HOME="${4:-$EH}" python3 "$SCRIPT" verify-timeout --rollout "$TMP/vt-rollout.md" 2>"$TMP/vt.err"); rc=$?
  err=$(cat "$TMP/vt.err"); after=$(shaof "$TMP/vt-rollout.md")
  if [ "$rc" -eq 1 ] && [ -z "$got" ] && [ "$before" = "$after" ] \
     && [ "$err" = "ERROR: verify_timeout must be an integer from 1 to 6600, got $3" ]; then echo "ok   - verify-timeout: $1"
  else echo "FAIL - verify-timeout: $1 (rc $rc, out '$got', err '$err')"; fail=1; fi
}
vt_refused() {  # vt_refused <label> <frontmatter line> <HOME> <file:line the error names>
  mkvt "$2"; local got err rc
  got=$(HOME="$3" python3 "$SCRIPT" verify-timeout --rollout "$TMP/vt-rollout.md" 2>"$TMP/vt.err"); rc=$?
  err=$(cat "$TMP/vt.err")
  case "$err" in "ERROR: rollout settings refused: $4: "*) m=y;; *) m=n;; esac
  if [ "$rc" -eq 3 ] && [ -z "$got" ] && [ "$m" = y ] && [ "$(printf '%s\n' "$err" | wc -l | tr -d ' ')" = 1 ]; then echo "ok   - verify-timeout: $1"
  else echo "FAIL - verify-timeout: $1 (rc $rc, out '$got', err '$err')"; fail=1; fi
}
vt_ok "absent -> 1800, the harness maximum, slotWait 4800, verifySlot.slots 2" '' '{"verifyTimeout": 1800, "harnessTimeoutMs": 7200000, "slotWait": 4800, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
vt_ok "3600 -> slotWait 3000" 'verify_timeout: 3600' '{"verifyTimeout": 3600, "harnessTimeoutMs": 7200000, "slotWait": 3000, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
vt_ok "6600 -> slotWait 60 (the floor)" 'verify_timeout: 6600' '{"verifyTimeout": 6600, "harnessTimeoutMs": 7200000, "slotWait": 60, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
vt_ok "6540 -> slotWait 60" 'verify_timeout: 6540' '{"verifyTimeout": 6540, "harnessTimeoutMs": 7200000, "slotWait": 60, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
vt_ok "1 is the floor -> slotWait 6599" 'verify_timeout: 1' '{"verifyTimeout": 1, "harnessTimeoutMs": 7200000, "slotWait": 6599, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
vt_ok 'a quoted "1800"' 'verify_timeout: "1800"' '{"verifyTimeout": 1800, "harnessTimeoutMs": 7200000, "slotWait": 4800, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
vt_ok "a trailing comment" 'verify_timeout: 1800 # note' '{"verifyTimeout": 1800, "harnessTimeoutMs": 7200000, "slotWait": 4800, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
vt_ok "a commented-out key is absent" '# verify_timeout: 99' '{"verifyTimeout": 1800, "harnessTimeoutMs": 7200000, "slotWait": 4800, "verifySlot": {"script": "'"$VSP"'", "slots": 2}}'
VH="$TMP/vt-home"; mkdir -p "$VH/.config/thread"; printf '[defaults]\nverify_slots = 3\n' > "$VH/.config/thread/rollouts.toml"
vt_ok "[defaults] verify_slots = 3 -> verifySlot.slots 3" '' '{"verifyTimeout": 1800, "harnessTimeoutMs": 7200000, "slotWait": 4800, "verifySlot": {"script": "'"$VSP"'", "slots": 3}}' "$VH"
vt_ok "a rollout note's verify_slots: is ignored (never stamped, never read)" 'verify_slots: 9' '{"verifyTimeout": 1800, "harnessTimeoutMs": 7200000, "slotWait": 4800, "verifySlot": {"script": "'"$VSP"'", "slots": 3}}' "$VH"
BH="$TMP/vt-bad-home"; mkdir -p "$BH/.config/thread"; printf '# settings\n[defaults]\nverify_slots = 0\n' > "$BH/.config/thread/rollouts.toml"
vt_refused "a refused rollouts.toml -> exit 3, naming its file and line" '' "$BH" "$BH/.config/thread/rollouts.toml:3"
vt_refused "a stamped rollout is halted too (the whole file is validated)" 'verify_timeout: 1800' "$BH" "$BH/.config/thread/rollouts.toml:3"
RH="$TMP/vt-repo-home"; mkdir -p "$RH/.config/thread"; printf '[repo."o/r"]\nverify_slots = 1\n' > "$RH/.config/thread/rollouts.toml"
vt_refused 'a [repo."o/r"] verify_slots -> exit 3 (machine-wide)' '' "$RH" "$RH/.config/thread/rollouts.toml:2"
vt_bad "0" 'verify_timeout: 0' "'0'"
vt_bad "-1" 'verify_timeout: -1' "'-1'"
vt_bad "6601" 'verify_timeout: 6601' "'6601'"
vt_bad "2.5" 'verify_timeout: 2.5' "'2.5'"
vt_bad "true" 'verify_timeout: true' "'true'"
vt_bad "null" 'verify_timeout: null' "'null'"
vt_bad "empty" 'verify_timeout:' "''"
vt_bad "abc" 'verify_timeout: abc' "'abc'"
vt_bad "a bad verify_timeout beside a refused file exits 1 (checked first)" 'verify_timeout: 0' "'0'" "$BH"
# named_rerun (p29-9, ADR 0050): the lead's Flake check runs the repo's runner for named tests. verify-timeout prints
# `namedRerun` only when the note sets it, so every line above stays byte-equal; a value without exactly one {tests},
# or a form the command reader refuses, is exit 2 like a completion key's.
VT0='{"verifyTimeout": 1800, "harnessTimeoutMs": 7200000, "slotWait": 4800, "verifySlot": {"script": "'"$VSP"'", "slots": 2}'
vt_ok "named_rerun (quoted) -> namedRerun" 'named_rerun: "scripts/test -n0 {tests}"' "$VT0"', "namedRerun": "scripts/test -n0 {tests}"}'
vt_ok "named_rerun (bare, a trailing comment)" 'named_rerun: pytest -p no:randomly {tests} # by name' "$VT0"', "namedRerun": "pytest -p no:randomly {tests}"}'
vt_ok "an empty named_rerun prints no key" 'named_rerun:' "$VT0}"
vt_ok "a commented-out named_rerun prints no key" '# named_rerun: "pytest {tests}"' "$VT0}"
vt_named_bad() {  # vt_named_bad <label> <frontmatter line(s)>
  mkvt "$2"; local got err rc
  got=$(HOME="$EH" python3 "$SCRIPT" verify-timeout --rollout "$TMP/vt-rollout.md" 2>"$TMP/vt.err"); rc=$?
  err=$(cat "$TMP/vt.err")
  case "$err" in "ERROR: named_rerun: "*) m=y;; *) m=n;; esac
  if [ "$rc" -eq 2 ] && [ -z "$got" ] && [ "$m" = y ]; then echo "ok   - verify-timeout: $1"
  else echo "FAIL - verify-timeout: $1 (rc $rc, out '$got', err '$err')"; fail=1; fi
}
vt_named_bad "a named_rerun without {tests} -> exit 2" 'named_rerun: "pytest -x"'
vt_named_bad "a named_rerun with {tests} twice -> exit 2" 'named_rerun: "pytest {tests} {tests}"'
vt_named_bad "a YAML form -> exit 2" 'named_rerun: {tests}'
vt_named_bad "a block scalar -> exit 2" "$(printf 'named_rerun: |\n  pytest {tests}')"
vt_named_bad "a YAML boolean -> exit 2" 'named_rerun: true'
got=$(HOME="$EH" python3 "$SCRIPT" verify-timeout --rollout "$TMP/no-such-rollout.md" 2>"$TMP/vt.err"); rc=$?
[ "$rc" -eq 1 ] && [ -z "$got" ] && grep -qF "ERROR: rollout note not found" "$TMP/vt.err" \
  && echo "ok   - verify-timeout: a missing note exits 1" || { echo "FAIL - verify-timeout: missing note (rc $rc)"; fail=1; }
# p32-1: a plugin install without verify-slot.py is exit 4 (its own code, never a bad verify_timeout's 1), checked after
# exit 3, so the lead halts at the entry with nothing stamped instead of passing a verifySlot.script that does not exist.
# The script is loaded by importlib (-B: no bytecode beside it) with VERIFY_SLOT_PY pointed at a path that does not exist.
# The exits are checked in the order 1, 2, 3, 4, then 5: each earlier exit wins over a missing verify-slot.py.
vt_absent() {  # vt_absent <frontmatter line> [HOME] -> rc, with stdout in $TMP/vt4.out and stderr in $TMP/vt4.err
  mkvt "$1"
  HOME="${2:-$EH}" python3 -B - "$SCRIPT" "$TMP/vt4-absent/verify-slot.py" "$TMP/vt-rollout.md" > "$TMP/vt4.out" 2> "$TMP/vt4.err" <<'PY'
import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
rr.VERIFY_SLOT_PY = pathlib.Path(sys.argv[2])
sys.argv = [sys.argv[1], "verify-timeout", "--rollout", sys.argv[3]]
sys.exit(rr.main())
PY
}
mkvt ''; s0=$(shaof "$TMP/vt-rollout.md")
vt_absent ''; rc=$?
got="$rc|$(cat "$TMP/vt4.err")|$(cat "$TMP/vt4.out")|$([ "$(shaof "$TMP/vt-rollout.md")" = "$s0" ] && echo same || echo changed)"
want="4|ERROR: verify-timeout: $TMP/vt4-absent/verify-slot.py not found||same"
[ "$got" = "$want" ] && echo "ok   - verify-timeout: verify-slot.py missing -> exit 4, one ERROR line naming the path, no stdout, the note untouched" \
  || { echo "FAIL - verify-timeout: verify-slot.py missing: expected [$want] got [$got]"; fail=1; }
vt_absent 'verify_timeout: 0'; rc=$?
got="$rc|$(cat "$TMP/vt4.err")|$(cat "$TMP/vt4.out")"
want="1|ERROR: verify_timeout must be an integer from 1 to 6600, got '0'|"
[ "$got" = "$want" ] && echo "ok   - verify-timeout: a bad verify_timeout with verify-slot.py missing still exits 1 (checked first)" \
  || { echo "FAIL - verify-timeout: a bad verify_timeout with verify-slot.py missing: expected [$want] got [$got]"; fail=1; }
vt_absent 'named_rerun: "pytest -x"'; rc=$?
got="$rc|$(head -c 20 "$TMP/vt4.err")|$(wc -l < "$TMP/vt4.err" | tr -d ' ')|$(cat "$TMP/vt4.out")"
want="2|ERROR: named_rerun: |1|"
[ "$got" = "$want" ] && echo "ok   - verify-timeout: a refused named_rerun with verify-slot.py missing still exits 2 (2 before 4)" \
  || { echo "FAIL - verify-timeout: a refused named_rerun with verify-slot.py missing: expected [$want] got [$got]"; fail=1; }
vt_absent '' "$BH"; rc=$?
case "$(cat "$TMP/vt4.err")" in "ERROR: rollout settings refused: $BH/.config/thread/rollouts.toml:3: "*) m=y;; *) m=n;; esac
got="$rc|$m|$(wc -l < "$TMP/vt4.err" | tr -d ' ')|$(cat "$TMP/vt4.out")"
want="3|y|1|"
[ "$got" = "$want" ] && echo "ok   - verify-timeout: a refused rollouts.toml with verify-slot.py missing still exits 3 (3 before 4)" \
  || { echo "FAIL - verify-timeout: a refused rollouts.toml with verify-slot.py missing: expected [$want] got [$got] (err: $(cat "$TMP/vt4.err"))"; fail=1; }

# security_checks (execute § 3, the opt-in Security check): verify-timeout reads the hand-set key, runs
# `security-check.py preflight` (gitleaks found, at least 8.19.0; THREAD_GITLEAKS pins a stub here) and prints
# `securityCheck` after `namedRerun`, on a serial note too (its Legs honour it: leg.py begin runs the same check); any
# value but true or false, no sibling security-check.py or a failed preflight is exit 5 with one `ERROR: security_checks:`
# line, checked after exit 4. Every line above stays byte-equal.
SCP="$(cd "$(dirname "$SCRIPT")" && pwd -P)/security-check.py"
GLS="$TMP/gitleaks-stub"; printf '#!/bin/sh\n[ "$1" = version ] && { echo "${STUB_VERSION:-8.30.1}"; exit 0; }\nexit 1\n' > "$GLS"; chmod +x "$GLS"
[ -f "$SCP" ] && echo "ok   - verify-timeout: its sibling security-check.py exists ($SCP)" || { echo "FAIL - verify-timeout: no security-check.py at $SCP"; fail=1; }
SEC=', "securityCheck": {"script": "'"$SCP"'"}'
vt_sec() {  # vt_sec <label> <frontmatter line(s)> <expected stdout> [extra env assignments...] (V1-V4, V6, V6b, V9)
  local label="$1" fm="$2" want="$3"; shift 3
  mkvt "$fm"; local before after got rc; before=$(shaof "$TMP/vt-rollout.md")
  got=$(env THREAD_GITLEAKS="$GLS" HOME="$EH" "$@" python3 "$SCRIPT" verify-timeout --rollout "$TMP/vt-rollout.md" 2>"$TMP/vt.err"); rc=$?
  after=$(shaof "$TMP/vt-rollout.md")
  if [ "$rc" -eq 0 ] && [ "$got" = "$want" ] && [ "$before" = "$after" ]; then echo "ok   - verify-timeout: $label"
  else echo "FAIL - verify-timeout: $label (rc $rc, got $got, err $(cat "$TMP/vt.err"))"; fail=1; fi
}
vt_sec5() {  # vt_sec5 <label> <frontmatter line(s)> <a substring of the one ERROR line> [extra env assignments...]
  local label="$1" fm="$2" want="$3"; shift 3
  mkvt "$fm"; local before after got rc err
  before=$(shaof "$TMP/vt-rollout.md")
  got=$(env THREAD_GITLEAKS="$GLS" HOME="$EH" "$@" python3 "$SCRIPT" verify-timeout --rollout "$TMP/vt-rollout.md" 2>"$TMP/vt.err"); rc=$?
  err=$(cat "$TMP/vt.err"); after=$(shaof "$TMP/vt-rollout.md")
  case "$err" in "ERROR: security_checks: "*"$want"*) m=y;; *) m=n;; esac
  if [ "$rc" -eq 5 ] && [ -z "$got" ] && [ "$m" = y ] && [ "$(printf '%s\n' "$err" | wc -l | tr -d ' ')" = 1 ] && [ "$before" = "$after" ]
  then echo "ok   - verify-timeout: $label"
  else echo "FAIL - verify-timeout: $label (rc $rc, out '$got', err '$err')"; fail=1; fi
}
vt_sec "V1: security_checks: true -> securityCheck, the note untouched" 'security_checks: true' "$VT0$SEC}"
vt_sec "V2: security_checks: false -> no key" 'security_checks: false' "$VT0}"
vt_sec "V3: a commented-out security_checks -> no key" '# security_checks: true' "$VT0}"
vt_sec 'V4: a quoted "true" (and a trailing comment) -> on' 'security_checks: "true"  # opted in' "$VT0$SEC}"
vt_sec5 "V5: security_checks: yes -> exit 5" 'security_checks: yes' "must be true or false, got 'yes'"
vt_sec "V6: true on a serial note -> securityCheck (a serial chain's Legs honour it)" "$(printf 'shape: serial\nsecurity_checks: true')" "$VT0$SEC}"
vt_sec "V6b: false on a serial note -> exit 0, no key" "$(printf 'shape: serial\nsecurity_checks: false')" "$VT0}"
vt_sec5 "V7: gitleaks older than 8.19.0 -> exit 5, preflight's line relayed" 'security_checks: true' "older than 8.19.0" STUB_VERSION=8.18.0
printf 'x' > "$TMP/gitleaks-plain"; chmod 644 "$TMP/gitleaks-plain"
vt_sec5 "V8: a non-executable THREAD_GITLEAKS -> exit 5" 'security_checks: true' "is not an executable file" THREAD_GITLEAKS="$TMP/gitleaks-plain"
vt_sec "V9: named_rerun and security_checks -> verifySlot, namedRerun, then securityCheck" "$(printf 'named_rerun: "pytest {tests}"\nsecurity_checks: true')" "$VT0"', "namedRerun": "pytest {tests}"'"$SEC}"
mkvt "$(printf 'verify_timeout: 0\nsecurity_checks: yes')"
got=$(THREAD_GITLEAKS="$GLS" HOME="$EH" python3 "$SCRIPT" verify-timeout --rollout "$TMP/vt-rollout.md" 2>"$TMP/vt.err"); rc=$?
[ "$rc" -eq 1 ] && [ -z "$got" ] && [ "$(cat "$TMP/vt.err")" = "ERROR: verify_timeout must be an integer from 1 to 6600, got '0'" ] \
  && echo "ok   - verify-timeout: V10: a bad verify_timeout with a bad security_checks still exits 1" \
  || { echo "FAIL - verify-timeout: V10: rc $rc, err $(cat "$TMP/vt.err")"; fail=1; }
vt_absent 'security_checks: yes'; rc=$?
got="$rc|$(cat "$TMP/vt4.err")|$(cat "$TMP/vt4.out")"
want="4|ERROR: verify-timeout: $TMP/vt4-absent/verify-slot.py not found|"
[ "$got" = "$want" ] && echo "ok   - verify-timeout: V11: verify-slot.py missing with a bad security_checks still exits 4 (4 before 5)" \
  || { echo "FAIL - verify-timeout: V11: expected [$want] got [$got]"; fail=1; }
mkvt 'security_checks: true'; s0=$(shaof "$TMP/vt-rollout.md")
THREAD_GITLEAKS="$GLS" HOME="$EH" python3 -B - "$SCRIPT" "$TMP/vt5-absent/security-check.py" "$TMP/vt-rollout.md" > "$TMP/vt5.out" 2> "$TMP/vt5.err" <<'PY'
import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
rr.SECURITY_CHECK_PY = pathlib.Path(sys.argv[2])
sys.argv = [sys.argv[1], "verify-timeout", "--rollout", sys.argv[3]]
sys.exit(rr.main())
PY
rc=$?
got="$rc|$(cat "$TMP/vt5.err")|$(cat "$TMP/vt5.out")|$([ "$(shaof "$TMP/vt-rollout.md")" = "$s0" ] && echo same || echo changed)"
want="5|ERROR: security_checks: $TMP/vt5-absent/security-check.py not found||same"
[ "$got" = "$want" ] && echo "ok   - verify-timeout: V12: security-check.py missing -> exit 5, security-check.py not found, the note untouched" \
  || { echo "FAIL - verify-timeout: V12: expected [$want] got [$got]"; fail=1; }

echo "== FC. (p52-2, ADR 0081 d2, d3) the Unreachable stamp, the Felt check line and the felt-check verb =="
# The tasks dir sits in a vault's shape (p73-1): reconcile reads the project notes at <vault>/Work/Projects, and
# [[Proj]] is marked public, so FC1-FC9 hold the open line as before.
FCV="$TMP/fcv"; FC="$FCV/Work/Tasks"; mkdir -p "$FC/Archive/Rollouts" "$FC/Archive/2026" "$FCV/Work/Projects/Archive"
printf -- '---\ntags: project\npublic: true\n---\n\n# Proj\n' > "$FCV/Work/Projects/Proj.md"
NOWFC=2026-11-18T09:00:00+11:00   # the suite runs at TZ=UTC, so _stamp writes this as 2026-11-17T22:00+00:00
fcnote() {  # fcnote <path> <status> [frontmatter lines...]: a task note of project [[Proj]], or of the space-separated
  # wikilinks FCPROJS names (FCPROJS= set empty writes no projects: key)
  local p=$1 st=$2 projs="${FCPROJS-[[Proj]]}"; shift 2
  { printf -- '---\ntags:\n  - task\nstatus: %s\npriority: normal\n' "$st"
    [ -n "$projs" ] && { printf 'projects:\n'; printf '%s\n' "$projs" | tr ' ' '\n' | sed 's/^/  - "/; s/$/"/'; }
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nBody.\n'; } > "$p"
}
fcrow() {  # fcrow <slug> <status> <unreachable JSON> -> $FC/row.json
  printf '{"rolloutSlug":"t","tasks":[{"slug":"%s","scope":"single-file","status":"%s","prUrl":"https://github.com/o/r/pull/9","reviewRoundsUsed":1,"unreachable":%s}]}' \
    "$1" "$2" "$3" > "$FC/row.json"
}
fcrec() { python3 "$SCRIPT" reconcile --result "$FC/row.json" --tasks-dir "$FC" --now "$NOWFC" 2>"$FC/err"; }
fcok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
felt() { python3 "$SCRIPT" felt-check --tasks-dir "$FC" --now "$NOWFC" "$@" 2>"$FC/err"; }
fsha() { shasum "$1" | cut -d' ' -f1; }
fclines() { grep -c ' open: try \[\[' "$1"; }

fcnote "$FC/proj-p1-1-a.md" in_progress
fcrow proj-p1-1-a review '{"marked":true,"by":["paths"],"paths":["Apps/Panel/V.swift"]}'
out=$(fcrec); rc=$?
fcok "$rc" 0 "FC1: a marked review row exits 0"
check "FC1: the stamp" "unreachable: true" "$FC/proj-p1-1-a.md"
check "FC1: the open line names what marked it" "open: try [[proj-p1-1-a]] by hand once it is live (an Unreachable surface: marked by paths: Apps/Panel/V.swift)" "$FC/proj-p1-1-a.md"
fcok "$(fclines "$FC/proj-p1-1-a.md")" 1 "FC1: one open line"
out=$(fcrec)
case "$out" in *"proj-p1-1-a: status=review"*"[no-change]"*) echo "ok   - FC1: a re-reconcile is no change" ;; *) echo "FAIL - FC1: re-reconcile (got: $out)"; fail=1 ;; esac
fcok "$(fclines "$FC/proj-p1-1-a.md")" 1 "FC1: still one open line"

fcnote "$FC/proj-p1-2-b.md" in_progress "unreachable: true"
fcrow proj-p1-2-b review '{"marked":false,"by":[],"paths":[]}'
fcrec >/dev/null
check "FC2: a stamped note's approval writes the line with the earlier-call text" "(an Unreachable surface: marked by an earlier call of this task)" "$FC/proj-p1-2-b.md"
check "FC2: the stamp stays" "unreachable: true" "$FC/proj-p1-2-b.md"

fcnote "$FC/proj-p1-3-c.md" in_progress
fcrow proj-p1-3-c review '{"marked":false,"by":[],"paths":[]}'
fcrec >/dev/null
refute "FC3: an unmarked row on an unstamped note stamps nothing" "unreachable:" "$FC/proj-p1-3-c.md"
refute "FC3: and writes no Felt check" "## Felt check" "$FC/proj-p1-3-c.md"
fcnote "$FC/proj-p1-3-d.md" in_progress
printf '{"rolloutSlug":"t","tasks":[{"slug":"proj-p1-3-d","scope":"single-file","status":"review-blocked","prUrl":"https://github.com/o/r/pull/9","reviewRoundsUsed":1,"reviewFeedback":["x"],"unreachable":{"marked":true,"by":["plan"],"paths":[]}}]}' > "$FC/row.json"
fcrec >/dev/null
check "FC3: a review-blocked marked row stamps" "unreachable: true" "$FC/proj-p1-3-d.md"
refute "FC3: but writes no Felt check" "## Felt check" "$FC/proj-p1-3-d.md"

for bad in '"x"' '{"marked":"yes","by":[],"paths":[]}'; do
  fcnote "$FC/proj-p1-4-e.md" in_progress
  fcrow proj-p1-4-e review "$bad"
  out=$(fcrec); rc=$?
  fcok "$rc" 1 "FC4 $bad: a malformed unreachable exits 1"
  case "$(cat "$FC/err")" in *"ERROR: proj-p1-4-e: unreachable is not null or an object with a boolean marked"*) echo "ok   - FC4 $bad: one ERROR naming it" ;;
    *) echo "FAIL - FC4 $bad: stderr (got: $(cat "$FC/err"))"; fail=1 ;; esac
  case "$out" in *"proj-p1-4-e: status=review pr=https://github.com/o/r/pull/9 ready="*"[written]"*) echo "ok   - FC4 $bad: the row still lands" ;;
    *) echo "FAIL - FC4 $bad: stdout (got: $out)"; fail=1 ;; esac
  check "FC4 $bad: status review" "status: review" "$FC/proj-p1-4-e.md"
  check "FC4 $bad: ready: stamped" "ready: " "$FC/proj-p1-4-e.md"
  refute "FC4 $bad: no stamp" "unreachable:" "$FC/proj-p1-4-e.md"
  refute "FC4 $bad: no Felt check" "## Felt check" "$FC/proj-p1-4-e.md"
done
fcnote "$FC/proj-p1-4-f.md" in_progress "unreachable: true"
fcrow proj-p1-4-f review '"x"'
fcrec >/dev/null; rc=$?
fcok "$rc" 1 "FC4: a malformed row on a stamped note exits 1"
check "FC4: and still writes the open line off the note's own stamp" "(an Unreachable surface: marked by an earlier call of this task)" "$FC/proj-p1-4-f.md"

fcnote "$FC/proj-p1-5-g.md" open "unreachable: true"
ms5() { HOME="$EH" python3 "$SCRIPT" mark-started --tasks proj-p1-5-g --tasks-dir "$FC" --now "$NOWFC" "$@" 2>/dev/null | grep -c '^proj-p1-5-g: unreachable true$'; }
fcok "$(ms5)" 1 "FC5: mark-started prints the unreachable line on a start"
fcok "$(ms5 --start restart)" 1 "FC5: and on a restart"
fcok "$(ms5 --start resume)" 0 "FC5: and nothing on --start resume"
fcok "$(HOME="$EH" python3 "$SCRIPT" mark-started --tasks proj-p1-3-c --tasks-dir "$FC" --now "$NOWFC" 2>/dev/null | grep -c 'unreachable')" 0 "FC5: an unstamped note prints none"

# A done task with an open line (a landed task that fixes nothing).
fcdone() { fcnote "$1" done "merged: 2026-11-17T10:00+11:00" "rollout: \"[[${2:-ro-a}]]\""; printf '\n## Felt check\n\n- 2026-11-17T10:00+11:00 open: try [[%s]] by hand once it is live (an Unreachable surface: marked by plan)\n' "$(basename "$1" .md)" >> "$1"; }
fcdone "$FC/proj-p2-1-h.md"
out=$(felt --task proj-p2-1-h --passed "the panel opens on the Vision Pro"); rc=$?
fcok "$rc" 0 "FC6: --passed on a done task exits 0"
check "FC6: the passed line" "- 2026-11-17T22:00+00:00 passed: the panel opens on the Vision Pro (Lachy)" "$FC/proj-p2-1-h.md"
refute "FC6: no Proof log line on a task that is no carried fix" "## Proof log" "$FC/proj-p2-1-h.md"

fcdone "$FC/proj-p2-2-i.md"; fcdone "$FC/proj-p2-3-j.md"
evbefore=$(cd "$THREAD_EVENTS_DIR" 2>/dev/null && find . -type f -exec shasum {} \; | sort | shasum)
out=$(felt --task proj-p2-2-i --failed "the panel never opens"); rc=$?
fcok "$rc" 0 "FC7: --failed exits 0"
case "$out" in *"filed [[proj-followup-felt-check]] (fixes: [[proj-p2-2-i]])"*) echo "ok   - FC7: names the fix it filed" ;; *) echo "FAIL - FC7: stdout (got: $out)"; fail=1 ;; esac
check "FC7: the failed line names the fix" "failed: the panel never opens (Lachy) -> [[proj-followup-felt-check]]" "$FC/proj-p2-2-i.md"
check "FC7: the fix carries fixes:" 'fixes: ["[[proj-p2-2-i]]"]' "$FC/proj-followup-felt-check.md"
check "FC7: priority high" "priority: high" "$FC/proj-followup-felt-check.md"
fcok "$(sed -n '2,/^---$/p' "$FC/proj-followup-felt-check.md" | grep -cx 'unreachable: true')" 1 "FC7: the fix is stamped unreachable: true in its frontmatter (the same surface)"
check "FC7: projects copied" '  - "[[Proj]]"' "$FC/proj-followup-felt-check.md"
check "FC7: his words quoted" "> the panel never opens" "$FC/proj-followup-felt-check.md"
evafter=$(cd "$THREAD_EVENTS_DIR" 2>/dev/null && find . -type f -exec shasum {} \; | sort | shasum)
fcok "$evafter" "$evbefore" "FC7: no Run-record event (the events tree is byte-identical)"
felt --task proj-p2-3-j --failed "it crashes" >/dev/null
check "FC7: a second fix in the project takes -2" 'fixes: ["[[proj-p2-3-j]]"]' "$FC/proj-followup-felt-check-2.md"

for t in "proj-p2-1-h|already passed" "proj-p2-2-i|not a carried fix: closed for good"; do
  why=${t#*|}; t=${t%%|*}
  before=$(fsha "$FC/$t.md")
  felt --task "$t" --passed "again" >/dev/null; rc=$?
  fcok "$rc|$(fsha "$FC/$t.md")" "1|$before" "FC8: $t acted on again exits 1, its bytes unchanged"
  grep -qF "$why" "$FC/err" && echo "ok   - FC8: $t: $why" || { echo "FAIL - FC8: $t why (got: $(cat "$FC/err"))"; fail=1; }
done
fcdone "$FC/proj-p2-4-k.md"
before=$(fsha "$FC/proj-p2-4-k.md"); n=$(ls "$FC" | wc -l)
out=$(felt --task proj-p2-4-k --failed "nope" --dry-run); rc=$?
fcok "$rc|$(fsha "$FC/proj-p2-4-k.md")|$(ls "$FC" | wc -l)" "0|$before|$n" "FC8: --dry-run writes nothing and files nothing"
case "$out" in *"would file [[proj-followup-felt-check-3]]"*) echo "ok   - FC8: --dry-run names the fix it would file" ;; *) echo "FAIL - FC8: dry-run stdout (got: $out)"; fail=1 ;; esac

fcdone "$FC/Archive/2026/proj-p3-1-l.md" ro-old
fcdone "$FC/Archive/Rollouts/proj-p3-2-m.md" ro-old
fcnote "$FC/proj-p3-3-n.md" review "pr: https://github.com/o/r/pull/3" "rollout: \"[[ro-old]]\""
printf '\n## Felt check\n\n- 2026-11-17T10:00+11:00 open: try [[proj-p3-3-n]] by hand once it is live (an Unreachable surface: marked by plan)\n' >> "$FC/proj-p3-3-n.md"
listed=$(felt --list --json | python3 -c 'import json,sys; print(" ".join(r["slug"]+":"+r["state"]+":"+str(r["rollout"]) for r in json.load(sys.stdin)["rows"]))')
case " $listed " in *" proj-p3-1-l:open:ro-old "*) echo "ok   - FC9: an archived done task is listed with its rollout" ;; *) echo "FAIL - FC9: archive (got: $listed)"; fail=1 ;; esac
for t in proj-p3-2-m proj-p3-3-n proj-p2-1-h proj-p2-2-i; do
  case " $listed " in *" $t:"*) echo "FAIL - FC9: $t listed (got: $listed)"; fail=1 ;; *) echo "ok   - FC9: $t not listed" ;; esac
done
fcok "$(felt --list --rollout ro-old --json | python3 -c 'import json,sys; print(" ".join(r["slug"] for r in json.load(sys.stdin)["rows"]))')" "proj-p3-1-l" "FC9: --rollout keeps its own"
before=$(fsha "$FC/proj-p3-3-n.md")
felt --task proj-p3-3-n --passed "x" >/dev/null; rc=$?
fcok "$rc|$(fsha "$FC/proj-p3-3-n.md")" "1|$before" "FC9: an unlanded note's --passed exits 1, unchanged"
grep -q "not due: not landed" "$FC/err" && echo "ok   - FC9: says not landed" || { echo "FAIL - FC9: why (got: $(cat "$FC/err"))"; fail=1; }

# FC10 (p73-1, ADR 0081 d3 as amended): reconcile opens the line only on public work, a task one of whose projects'
# notes reads `public: true` (_project_public); the stamp, and so the doubled master review, stays on every project.
printf -- '---\ntags: project\n---\n\n# Inner\n' > "$FCV/Work/Projects/Inner.md"
printf -- '---\ntags: project\npublic: false\n---\n' > "$FCV/Work/Projects/Off.md"
printf -- '# Bare\n\nNo frontmatter block.\n' > "$FCV/Work/Projects/Bare.md"
printf -- '---\ntags: project\npublic: true\n---\n' > "$FCV/Work/Projects/Archive/Old.md"
FCMARK='{"marked":true,"by":["plan"],"paths":[]}'
for c in "inner-p4-1-a|[[Inner]]|FC10a: an unmarked project" "off-p4-2-b|[[Off]]|FC10b: a project reading public: false" \
    "ghost-p4-2-c|[[Ghost]]|FC10b: a project with no note" "none-p4-2-d||FC10b: no projects: key" \
    "bare-p4-2-e|[[Bare]]|FC10b: a project note with no frontmatter"; do
  IFS='|' read -r s projs label <<< "$c"
  FCPROJS="$projs" fcnote "$FC/$s.md" in_progress
  fcrow "$s" review "$FCMARK"; fcrec >/dev/null; rc=$?
  fcok "$rc" 0 "$label: the row lands"
  check "$label: still stamped (the doubled review stays)" "unreachable: true" "$FC/$s.md"
  refute "$label: opens no Felt check" "## Felt check" "$FC/$s.md"
done
for c in "two-p4-3-f|[[Inner]] [[Proj]]|FC10c: an unmarked and a public project (any project marked)" \
    "old-p4-4-g|[[Old]]|FC10d: a public project note found only under Projects/Archive/"; do
  IFS='|' read -r s projs label <<< "$c"
  FCPROJS="$projs" fcnote "$FC/$s.md" in_progress
  fcrow "$s" review "$FCMARK"; fcrec >/dev/null
  fcok "$(fclines "$FC/$s.md")" 1 "$label: opens its line"
done
# FC10e: the list needs-you reads too (_felt_checks) then holds only public work's checks, once both have landed.
FCPROJS='[[Inner]]' fcnote "$FC/inner-p4-5-y.md" in_progress
fcnote "$FC/proj-p4-5-x.md" in_progress
for s in inner-p4-5-y proj-p4-5-x; do fcrow "$s" review "$FCMARK"; fcrec >/dev/null; done
python3 -c 'import sys; from pathlib import Path
for p in map(Path, sys.argv[1:]): p.write_text(p.read_text().replace("\nstatus: review\n", "\nstatus: done\n", 1))' \
  "$FC/inner-p4-5-y.md" "$FC/proj-p4-5-x.md"
listed=$(felt --list --json | python3 -c 'import json,sys; print(" ".join(r["slug"]+":"+r["state"] for r in json.load(sys.stdin)["rows"]))')
case " $listed " in *" proj-p4-5-x:open "*) echo "ok   - FC10e: a landed task of public work is listed" ;; *) echo "FAIL - FC10e: proj (got: $listed)"; fail=1 ;; esac
case " $listed " in *" inner-p4-5-y:"*) echo "FAIL - FC10e: inner listed (got: $listed)"; fail=1 ;; *) echo "ok   - FC10e: a landed task of internal work is not" ;; esac
# FC10f: a re-reconcile of an internal task's row writes nothing.
fcrow inner-p4-1-a review "$FCMARK"
out=$(fcrec)
case "$out" in *"inner-p4-1-a: status=review"*"[no-change]"*) echo "ok   - FC10f: an internal task's re-reconcile is no change" ;; *) echo "FAIL - FC10f: re-reconcile (got: $out)"; fail=1 ;; esac
check "FC10f: the stamp stays" "unreachable: true" "$FC/inner-p4-1-a.md"

echo
if [ "$fail" -eq 0 ]; then echo "ALL PASS"; else echo "SOME FAILED"; fail=1; fi
exit $fail
