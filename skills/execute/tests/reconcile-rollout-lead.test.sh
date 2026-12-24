#!/usr/bin/env bash
# The lead's two reconcile verbs (ADR 0030 decisions 3 and 4, p12-9): `hand-back` (a set-aside task re-enters
# the queue at the stage it stopped: Integration -> review, its own run -> in_progress) and `log-integration`
# (the lead's own clean-path Integration record, one `path=lead` line through _integration_log_line), and a flag a
# verb does not take, refused with the command to run instead (p70-5). Temp notes only; no vault, no network.
# Usage: bash reconcile-rollout-lead.test.sh   (exit 0 = pass)
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
unset $(git rev-parse --local-env-vars 2>/dev/null)   # the Project roots are git checkouts (p26-3)

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
. "$HERE/../../../tests/lib/rollout-fixtures.sh"   # away_file
. "$HERE/../../../tests/lib/arm-root.sh"   # arm_root: a root mark-started arms against (p77-2)
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # the Run record (run_record.py, ADR 0032) stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
# log-integration's active= reads the Mac's sleeps the Run record does not hold yet (p29-13): none stands in for this
# Mac's kern.waketime and pmset log, so nothing reads its history; the log-sleep case sets its own.
export THREAD_MACHINE_TIMES='{}'
NOW=2026-10-02T14:05:00Z

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }
hasnt() { case "$1" in *"$2"*) echo "FAIL - $3: unexpected [$2] in [$1]"; fail=1;; *) echo "ok   - $3";; esac; }

D=""
# scen <name>: the Project root $D/repo is a git checkout, so mark-started's arm (p26-3) has a repo to read; every
# scenario's rollout is ro, so the canary's records are kept per scenario, in temp.
scen() { D="$TMP/$1"; export THREAD_GIT_ENV_DIR="$TMP/git-env/$1"; arm_root ro "$D/repo"; echo "== $1"; }
mkro() {
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s`\n\n## Queue\n\n- [[a]]\n- [[b]]\n- [[c]]\n' "$D/repo"; } > "$D/ro.md"
}
# mkt <slug> <status> [frontmatter lines...] — a task note linked to ro.
mkt() {
  local s="$1" st="$2"; shift 2
  { printf -- '---\ntags: [task]\nstatus: %s\nscope: cross-cutting\nrollout: "[[ro]]"\nowner: execute-2026-10-02-abc\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nbody %s\n' "$s"; } > "$D/$s.md"
}
fm() { grep -m1 "^$2:" "$D/$1.md" || echo "<none>"; }
body() { awk 'n>=2{print} /^---$/{n++}' "$D/$1.md"; }
rec() { python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "${2:-$NOW}" <<<"$1" >/dev/null; }
# An absent parallel_ceiling resolves through rollout-settings.py (~/.config/thread/rollouts.toml, p15-4): every
# call that reaches it runs with HOME=$EH, an empty dir, so only the built-in applies and the operator's file never does.
# Its one fresh Away file (p28-1, execute away.md), its Away cap 99 never binding (p29-8), runs each rollout to its own
# ceiling, never the Trickle or the Away cap.
EH="$TMP/settings-home"; mkdir -p "$EH"; away_file "$EH" 2026-10-02T00:00:00Z
nxt() { HOME="$EH" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW" --running "" 2>/dev/null; }
q() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(json.dumps(eval(sys.argv[1]), separators=(",", ":"), sort_keys=True))' "$2"; }
hb() { out=$(python3 "$SCRIPT" hand-back --tasks "$1" --tasks-dir "$D" --now "${2:-2026-10-03T09:00:00Z}" 2>&1); rc=$?; }
row() {  # row <slug> <status> <blockerDiagnosis> [pr]
  python3 -c 'import json,sys; s,st,d,pr=sys.argv[1:5]; print(json.dumps({"rolloutSlug":"ro","tasks":[{"slug":s,"scope":"cross-cutting","status":st,"prUrl":pr,"blockerDiagnosis":d,"reviewHistory":[{"round":1,"feedback":["fix it"]}]}]}))' "$1" "$2" "$3" "${4:-}"
}
PR=https://github.com/o/r/pull/7
REVISE='revise: rejected at Integration re-review — revise on the branch, then re-integrate'

# ── hand-back: an Integration set-aside re-enters at Integration ─────────────────────────────────────
scen integration
mkro
mkt a review "pr: $PR" 'integrating: 2026-10-02T10:00+00:00' 'ready: 2026-10-01T08:00+00:00'
printf '\n## Integration log\n\n2026-10-02T10:00+00:00 integrated path=integrator pr=7 anchor=%s head=%s base=%s wait=5 duration=3 triggers=conflict\n' \
  "$(printf 'a%.0s' $(seq 40))" "$(printf 'b%.0s' $(seq 40))" "$(printf 'c%.0s' $(seq 40))" >> "$D/a.md"
rec "$(row a blocked 'integration: merge step STOP: fetch origin failed twice' "$PR")"
ok "$(q "$(nxt)" '[x["setAsideAt"] for x in d["setAside"] if x["slug"]=="a"]')" '["integration"]' "fixture: a is set aside at Integration"
before=$(body a)
hb a
ok "$rc" 0 "hand-back: an Integration set-aside exits 0"
has "$out" "a: blocked->review" "hand-back: says blocked->review"
ok "$(fm a status)" "status: review" "hand-back: Integration set-aside -> review"
ok "$(fm a ready)" "ready: 2026-10-03T09:00+00:00" "hand-back: ready: restamped from --now"
ok "$(fm a pr)" "pr: $PR" "hand-back: pr: kept"
ok "$(body a)" "$before" "hand-back: the body (runs and the Integration log) is byte-identical"
J=$(nxt)
ok "$(q "$J" 'd["awaitingIntegration"]')" '["a"]' "hand-back: next lists it awaiting Integration"
ok "$(q "$J" 'd["setAside"]')" '[]' "hand-back: no longer set aside"
python3 "$SCRIPT" mark-integrating --tasks a --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
ok "$?" 0 "hand-back: mark-integrating then succeeds"

# ── hand-back: a revise-stopped, a review-blocked, an own-run blocked and a plan-blocked note -> in_progress ─
scen own
mkro
mkt a review "pr: $PR"
mkt b review "pr: https://github.com/o/r/pull/8"
mkt c open
rec "$(row a blocked "$REVISE
revise stopped: the reviser died

Round 1 rejection:
- fix it" "$PR")"
rec '{"rolloutSlug":"ro","tasks":[{"slug":"b","scope":"cross-cutting","status":"review-blocked","prUrl":"https://github.com/o/r/pull/8","reviewHistory":[{"round":1,"feedback":["x"]},{"round":2,"feedback":["y"]}]}]}'
rec "$(row c blocked 'the verifier stayed red after 3 iterations')"
for s in a b c; do
  before=$(body "$s")
  hb "$s"
  ok "$rc" 0 "hand-back $s: exits 0"
  has "$out" "->in_progress" "hand-back $s: says ->in_progress"
  ok "$(fm "$s" status)" "status: in_progress" "hand-back $s: -> in_progress"
  ok "$(fm "$s" owner)" "<none>" "hand-back $s: owner: removed"
  ok "$(body "$s")" "$before" "hand-back $s: the body is byte-identical"
done
ok "$(fm a pr)" "pr: $PR" "hand-back: a revise-stopped note keeps its pr:"
J=$(nxt)
ok "$(q "$J" 'sorted(d["restart"])')" '["a","b","c"]' "hand-back: next --running '' restarts all three"
scen plan
mkro
mkt a open
rec "$(row a plan-blocked 'the plan judge never approved')"
hb a
ok "$rc|$(fm a status)|$(fm a owner)" "0|status: in_progress|<none>" "hand-back: plan-blocked -> in_progress, owner: removed"

# ── hand-back: a code-writing review note approved without a PR (set aside at its run) -> in_progress ──
scen nopr
mkro
mkt a review
ok "$(q "$(nxt)" '[[x["setAsideAt"], x["status"]] for x in d["setAside"] if x["slug"]=="a"]')" '[["run","review"]]' "fixture: a PR-less code-writing review note is set aside at its run"
before=$(body a)
hb a
ok "$rc" 0 "hand-back: a PR-less code-writing review note exits 0"
has "$out" "a: review->in_progress" "hand-back: says review->in_progress"
ok "$(fm a status)|$(fm a owner)|$(fm a pr)" "status: in_progress|<none>|<none>" "hand-back: -> in_progress, owner: removed, still no pr:"
ok "$(body a)" "$before" "hand-back: the body is byte-identical"
J=$(nxt)
ok "$(q "$J" '[d["restart"], d["setAside"]]')" '[["a"],[]]' "hand-back: next --running '' restarts it; nothing set aside"

# ── hand-back refusals: exit 1, nothing written ─────────────────────────────────────────────────────
scen refuse
mkro
mkt g gate-pending
mkt d done "pr: $PR"
mkt r review "pr: $PR"
mkt i in_progress
mkt o open
printf -- '---\ntags: [task]\nstatus: review\nscope: read-only\nrollout: "[[ro]]"\n---\n\n## Notes\n\nbody n\n' > "$D/n.md"
mkt x blocked
printf '\n## Blocker diagnosis\n\nintegration: set aside with no PR\n' >> "$D/x.md"
for s in g d r i o n x; do
  before=$(cat "$D/$s.md")
  hb "$s"
  ok "$rc" 1 "hand-back refuses $s ($(fm "$s" status | sed 's/status: //'))"
  ok "$(cat "$D/$s.md")" "$before" "hand-back $s: the note is byte-identical"
  has "$out" "refusing to hand back" "hand-back $s: names the refusal"
done
hb missing; ok "$rc" 1 "hand-back: a missing note exits 1"

# ── log-integration: the lead's clean-path record ───────────────────────────────────────────────────
A=$(printf '1%.0s' $(seq 40)); H=$(printf '2%.0s' $(seq 40)); B=$(printf '3%.0s' $(seq 40))
li() { out=$(python3 "$SCRIPT" log-integration --tasks "$1" --tasks-dir "$D" --started "$2" --anchor "$3" --head "$4" --base "$5" --now "${6:-2026-10-02T12:47:30+00:00}" 2>&1); rc=$?; }
scen log
mkro
mkt a review "pr: $PR" 'ready: 2026-10-02T12:00+00:00' 'review_rounds_used: 2' 'rung: opus-xhigh'
fmb=$(awk '/^---$/{n++; print; next} n<2{print}' "$D/a.md")
li a 2026-10-02T12:30+00:00 "$A" "$H" "$B"
ok "$rc" 0 "log-integration: exits 0"
want=$(python3 - "$SCRIPT" "$A" "$H" "$B" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
a, h, b = sys.argv[2:5]
print(m._integration_log_line({"prUrl": "https://github.com/o/r/pull/7", "integration": {
  "outcome": "integrated", "path": "lead", "anchor": {"headSha": a}, "headSha": h, "baseSha": b, "triggers": [],
  "metrics": {"startedAt": "2026-10-02T12:30+00:00", "waitMinutes": 30, "durationMinutes": 17}}}, 17))
PY
)
got=$(awk '/^## Integration log/{on=1; next} /^## /{on=0} on && NF' "$D/a.md")
ok "$got" "$want" "log-integration: the line is _integration_log_line's for the lead row (wait 30, duration 17, active 17: no stop)"
has "$got" " integrated path=lead pr=7 anchor=$A head=$H base=$B wait=30 duration=17 triggers=- active=17" "log-integration: path=lead, the three SHAs, triggers=-"
ok "$(awk '/^---$/{n++; print; next} n<2{print}' "$D/a.md")" "$fmb" "log-integration: the frontmatter is byte-identical"
snap=$(cat "$D/a.md")
li a 2026-10-02T12:30+00:00 "$A" "$H" "$B" 2026-10-02T13:59:00+00:00
ok "$rc|$(cat "$D/a.md")" "0|$snap" "log-integration: a re-run (same startedAt and SHAs, a later --now) is a no-op"
has "$out" "[no-change]" "log-integration: a re-run says [no-change]"
li a 2026-10-02T12:50+00:00 "$A" "$B" "$B" 2026-10-02T12:49:00+00:00
ok "$rc" 0 "log-integration: a second Integration appends"
ok "$(awk '/^## Integration log/{on=1; next} /^## /{on=0} on && NF' "$D/a.md" | tail -n 1 | cut -d' ' -f1,2,8,9)" \
  "2026-10-02T12:50+00:00 integrated wait=50 duration=-" "log-integration: a negative duration is -"
# p29-13: active= is the wall less the stops the rollout's Run record logs inside [--started, --now]. The lead's own
# Integration is no call, so no journal is read. Its own events dir, so no other scenario's record reads these stops.
scen log-stop
mkro
mkt a review "pr: $PR" 'ready: 2026-10-02T12:00+00:00'
mkt b review "pr: $PR" 'ready: 2026-10-02T12:00+00:00'
RR="$HERE/../../_shared/scripts/run_record.py"
EVS="$THREAD_EVENTS_DIR"; export THREAD_EVENTS_DIR="$TMP/events-stop"
python3 "$RR" emit --rollout ro --kind stopped --ts 2026-10-02T12:40:00Z --json '{"cause": "usage-limit", "inferred": false, "calls": []}'
python3 "$RR" emit --rollout ro --kind lead-entry --ts 2026-10-02T13:40:00Z --json '{"by": "stage", "stop": "usage-limit"}'
li a 2026-10-02T12:30+00:00 "$A" "$H" "$B" 2026-10-02T13:47:30+00:00
ok "$rc|$(awk '/^## Integration log/{on=1; next} on && NF' "$D/a.md" | awk '{print $9, $NF}')" "0|duration=77 active=17" \
  "log-integration: an hour's usage-limit stop inside the Integration comes off active, never off duration (77.5 - 60)"
snap=$(cat "$D/a.md")
python3 "$RR" emit --rollout ro --kind stopped --ts 2026-10-02T14:00:00Z --json '{"cause": "mac-sleep", "inferred": true, "calls": [], "at": "2026-10-02T12:31:00.000Z", "wake": "2026-10-02T12:35:00.000Z"}'
li a 2026-10-02T12:30+00:00 "$A" "$H" "$B" 2026-10-02T13:59:00+00:00
ok "$rc|$(cat "$D/a.md")" "0|$snap" "log-integration: a re-run after a later-inferred stop is still a no-op"
python3 "$RR" emit --rollout ro --kind stopped --ts 2026-10-02T15:00:00Z --json '{"cause": "halt", "inferred": false, "calls": [], "reason": "a halt"}'
python3 "$RR" emit --rollout ro --kind lead-entry --ts 2026-10-02T15:30:00Z --json '{"by": "lachy", "stop": "halt"}'
li b 2026-10-02T14:50+00:00 "$A" "$H" "$B" 2026-10-02T15:40:00+00:00
ok "$(awk '/^## Integration log/{on=1; next} on && NF' "$D/b.md" | awk '{print $9, $NF}')" "duration=50 active=50" \
  "log-integration: a halt is no stall (the lead's work carries on through it): nothing comes off"
# A Mac sleep inside the lead's Integration that only the Mac shows yet (`next`, its writer, runs after this line): it
# comes off active, and log-integration writes no stopped line for it.
scen log-sleep
mkro
mkt a review "pr: $PR" 'ready: 2026-10-02T12:00+00:00'
export THREAD_EVENTS_DIR="$TMP/events-sleep"
python3 "$RR" emit --rollout ro --kind lead-entry --ts 2026-10-02T12:00:00Z --json '{"by": "stage"}'
THREAD_MACHINE_TIMES='{"sleeps":[["2026-10-02T12:40:00Z","2026-10-02T13:10:00Z"]]}' \
  li a 2026-10-02T12:30+00:00 "$A" "$H" "$B" 2026-10-02T13:47:30+00:00
ok "$rc|$(awk '/^## Integration log/{on=1; next} on && NF' "$D/a.md" | awk '{print $9, $NF}')|$(grep -c '"stopped"' "$TMP/events-sleep/ro.jsonl")" \
  "0|duration=77 active=47|0" "log-integration: a sleep only the Mac shows yet comes off active (77.5 - 30), and no stopped line is written"
export THREAD_EVENTS_DIR="$EVS"

scen log-noready
mkro
mkt a review "pr: 9"
li a 2026-10-02T12:30+00:00 "$A" "$H" "$B"
ok "$rc" 0 "log-integration: no ready: still writes"
has "$(awk '/^## Integration log/{on=1; next} on && NF' "$D/a.md")" "pr=9 anchor=$A head=$H base=$B wait=- duration=17" "log-integration: no ready: -> wait=-, a bare pr number"

# refusals
scen log-refuse
mkro
mkt a in_progress "pr: $PR"
mkt b review
mkt c review "pr: $PR"
for s in a b; do
  before=$(cat "$D/$s.md"); li "$s" 2026-10-02T12:30+00:00 "$A" "$H" "$B"
  ok "$rc|$(cat "$D/$s.md")" "1|$before" "log-integration refuses $s ($(fm "$s" status | sed 's/status: //'), pr: $(fm "$s" pr))"
done
before=$(cat "$D/c.md")
li c 2026-10-02T12:30+00:00 "${A:0:39}" "$H" "$B"; ok "$rc|$(cat "$D/c.md")" "1|$before" "log-integration refuses a short anchor"
li c 2026-10-02T12:30+00:00 "$A" "$(printf 'G%.0s' $(seq 40))" "$B"; ok "$rc|$(cat "$D/c.md")" "1|$before" "log-integration refuses a non-hex head"
li c "yesterday" "$A" "$H" "$B"; ok "$rc|$(cat "$D/c.md")" "1|$before" "log-integration refuses a non-ISO --started"
# p70-5: a flag the verb does not take is refused (exit 2) before anything is read, naming the one command to run instead
# when the call without it means the same; a flag before a kept positional (it might have taken it as its value) gets none.
scen log-flag
mkro
mkt a review "pr: $PR" 'ready: 2026-10-02T12:00+00:00'
before=$(cat "$D/a.md")
out=$(python3 "$SCRIPT" log-integration --tasks a --tasks-dir "$D" --started 2026-10-02T12:30+00:00 --anchor "$A" --head "$H" --base "$B" --now 2026-10-02T12:47:30+00:00 --rollout "$D/ro.md" 2>&1); rc=$?
ok "$rc|$(cat "$D/a.md")" "2|$before" "log-integration --rollout (a flag it does not take) → 2, the note unchanged"
has "$out" "reconcile-rollout.py log-integration: usage: unrecognized arguments: --rollout $D/ro.md; run instead: python3 " "log-integration --rollout: … named, with a command to run instead"
has "$out" "reconcile-rollout.py log-integration --tasks a --tasks-dir $D --started 2026-10-02T12:30+00:00 --anchor $A --head $H --base $B --now 2026-10-02T12:47:30+00:00" \
  "log-integration --rollout: … the same call without the flag"
bash -c "$(printf '%s' "$out" | sed -n 's/.*; run instead: //p')" >/dev/null 2>&1
ok "$?" 0 "log-integration --rollout: … the printed command runs → 0"
has "$(awk '/^## Integration log/{on=1; next} on && NF' "$D/a.md")" " integrated path=lead pr=7 anchor=$A head=$H base=$B " "log-integration --rollout: … and logs the line"
out=$(python3 "$SCRIPT" speed-hold --bogus apply --rollout "$D/ro.md" 2>&1); rc=$?
ok "$rc" 2 "speed-hold --bogus apply → 2"
has "$out" "reconcile-rollout.py speed-hold: usage: unrecognized arguments: --bogus" "speed-hold --bogus apply: … named"
hasnt "$out" "run instead:" "speed-hold --bogus apply: … with no command to run instead (--bogus might take apply)"

# ── approve-gates routes by the stage the gate stopped (p12-14; the p12-16 pairing rule) ─────────────
# A gate-pending note's stage is the `## Integration log`'s LAST line paired with its status: `set-aside`
# (with a pr:) is a stop at Integration -> review, ready: restamped, rejoining the Integration queue; anything
# else (a seeded revise's `rejected`, no log) -> in_progress, then Restart routing. `lead-integrate.py inputs`
# reads the same pair, so its resumeAt must agree with where approve-gates sends the note.
LI="$HERE/../scripts/lead-integrate.py"
G='spend: Replicate API — cap USD 30'
ag() { out=$(python3 "$SCRIPT" approve-gates --tasks "$1" --tasks-dir "$D" --date 2026-10-02 --now "${2:-2026-10-03T09:00:00Z}" 2>&1); rc=$?; }
inp() { python3 "$LI" inputs --note "$D/$1.md" --max-review-rounds 4 --repo "$D/repo"; }
# An integrate call's gate-pending row: the integrator stopped for G (outcome set-aside, gatedInputs).
grow() {  # grow <slug> <outcome> <status> [gates json]
  python3 -c 'import json,sys; s,o,st,g=sys.argv[1:5]; a="a"*40
print(json.dumps({"rolloutSlug":"ro","tasks":[{"slug":s,"scope":"cross-cutting","status":st,"prUrl":"https://github.com/o/r/pull/7",
  "blockerDiagnosis":("integration: gated inputs await human sign-off" if o=="set-aside" else "revise: rejected at Integration re-review — revise on the branch, then re-integrate"),
  "reviewHistory":[{"round":1,"feedback":["fix it"]}],"gatedInputs":json.loads(g),
  "integration":{"outcome":o,"path":"integrator","anchor":{"headSha":a},"headSha":"b"*40,"baseSha":"c"*40,"triggers":[],
  "metrics":{"startedAt":"2026-10-02T10:00+00:00","waitMinutes":1,"durationMinutes":2}}}]}))' "$1" "$2" "$3" "${4:-[]}"
}
own_gate() {  # own_gate <slug>: a task call (own or seeded revise) that stopped for G, no integration key
  python3 -c 'import json,sys; print(json.dumps({"rolloutSlug":"ro","tasks":[{"slug":sys.argv[1],"scope":"cross-cutting","status":"gate-pending","prUrl":"","gatedInputs":[sys.argv[2]],"blockerDiagnosis":"gated inputs await human sign-off"}]}))' "$1" "$G"
}

scen gate-stage
mkro
# (a) stopped at Integration: a review note with a PR, its integrate call gate-pending (log line set-aside)
mkt a review "pr: $PR" 'ready: 2026-10-01T08:00+00:00' 'integrating: 2026-10-02T10:00+00:00'
rec "$(grow a set-aside gate-pending "[\"$G\"]")"
# (b) stopped in a seeded revise: an Integration rejection (log line rejected), then the revise gate-pending
mkt b review "pr: $PR" 'ready: 2026-10-01T08:00+00:00'
rec "$(grow b rejected blocked)"
rec "$(own_gate b)"
# (c) stopped in its own call: no Integration log
mkt c in_progress
rec "$(own_gate c)"
for s in a b c; do ok "$(fm "$s" status)" "status: gate-pending" "fixture: $s is gate-pending"; done
ok "$(awk '/^## Integration log/{on=1; next} /^## /{on=0} on && NF' "$D/a.md" | cut -d' ' -f2)" "set-aside" "fixture: a's last log line is set-aside"
ok "$(awk '/^## Integration log/{on=1; next} /^## /{on=0} on && NF' "$D/b.md" | tail -n 1 | cut -d' ' -f2)" "rejected" "fixture: b's last log line is rejected"
ok "$(fm a integrating)" "<none>" "fixture: reconcile removed a's integrating:"
# parity, before approval: inputs says Integration exactly where approve-gates will write review
ok "$(q "$(inp a)" '[d["resumeAt"], bool(d["pr"])]')" '["integration",true]' "parity: inputs reads a as stopped at Integration (with a pr)"
ok "$(q "$(inp b)" 'd["resumeAt"]')" '"revise"' "parity: inputs reads b as a seeded revise"
ok "$(q "$(inp c)" 'd["resumeAt"]')" '"own"' "parity: inputs reads c as its own call"
for s in a b c; do
  P=$(q "$(inp "$s")" 'd["resumeAt"] == "integration" and bool(d["pr"])')
  ag "$s"
  ok "$rc" 0 "approve-gates $s: exits 0"
  ok "$P|$(fm "$s" status)" "$([ "$P" = true ] && echo 'true|status: review' || echo "false|status: in_progress")" \
    "parity $s: approve-gates writes review exactly when inputs reads Integration"
  has "$(body "$s")" "- $G (approved 2026-10-02)" "approve-gates $s: the gate is under ## Approved gates"
  hasnt "$(body "$s")" "awaiting sign-off" "approve-gates $s: the pending section is gone"
done
ok "$(fm a ready)" "ready: 2026-10-03T09:00+00:00" "approve-gates a: ready: restamped from --now"
ok "$(fm a pr)|$(fm a integrating)" "pr: $PR|<none>" "approve-gates a: pr: kept, no integrating:"
snap=$(cat "$D/a.md")
ag a 2026-10-04T09:00:00Z
ok "$rc|$(cat "$D/a.md")" "0|$snap" "approve-gates a: a re-run (a later --now) is a no-op, ready: not restamped"
has "$out" "already approved" "approve-gates a: a re-run says already approved"
ok "$(fm b ready)|$(fm c ready)" "ready: 2026-10-01T08:00+00:00|<none>" "approve-gates b, c: ready: untouched"
J=$(nxt)
ok "$(q "$J" 'd["awaitingIntegration"]')" '["a"]' "approve-gates a: next lists it awaiting Integration"
ok "$(q "$J" 'sorted(d["restart"])')" '["b","c"]' "approve-gates b, c: next --running '' restarts them, never a"
ok "$(q "$(inp b)" 'd["resumeAt"]')" '"revise"' "approve-gates b: Restart routing still reads a seeded revise"
# the gates_signed: marker: approve-gates writes it on the in_progress route only; the restart's mark-started
# consumes it (says so once), so only the restart that directly follows a sign-off prints § 3.7's warning.
ok "$(fm a gates_signed)" "<none>" "approve-gates a: no gates_signed: on the Integration route"
ok "$(fm b gates_signed)|$(fm c gates_signed)" "gates_signed: 2026-10-03T09:00+00:00|gates_signed: 2026-10-03T09:00+00:00" \
  "approve-gates b, c: gates_signed: stamped from --now"
ms() { out=$(python3 "$SCRIPT" mark-started --tasks "$1" --tasks-dir "$D" --now "$NOW" 2>&1); rc=$?; }
ms b
ok "$rc|$(fm b gates_signed)" "0|<none>" "mark-started b: consumes gates_signed:"
has "$out" "b: signed-gate restart (gates signed 2026-10-03T09:00+00:00; gates_signed: cleared)" "mark-started b: names the signed-gate restart"
ms b
ok "$rc" 0 "mark-started b: a later restart exits 0"
hasnt "$out" "signed-gate restart" "mark-started b: a later restart is not a signed-gate restart"
# a fresh running note with no marker (a is at review, so the arm would refuse it, p26-3)
mkt d in_progress
ms d
ok "$rc" 0 "mark-started d: a running note with no marker exits 0"
hasnt "$out" "signed-gate restart" "mark-started: a note with no marker never says signed-gate restart"
python3 "$SCRIPT" defer --tasks c --tasks-dir "$D" >/dev/null
ok "$(fm c status)|$(fm c gates_signed)" "status: open|<none>" "defer c: clears gates_signed: with the other run stamps"
# the stage is read before the flip, so the approve message names it
scen gate-stage-msg
mkro
mkt a review "pr: $PR"
rec "$(grow a set-aside gate-pending "[\"$G\"]")"
ag a
has "$out" "a: 1 gate(s) approved (signed off 2026-10-02) -> status review (stopped at Integration: rejoins the Integration queue; ready: 2026-10-03T09:00+00:00)" "approve-gates: names the Integration route"
mkt b in_progress
rec "$(own_gate b)"
ag b
has "$out" "b: 1 gate(s) approved (signed off 2026-10-02) -> status in_progress (gates_signed: 2026-10-03T09:00+00:00, consumed by the restart's mark-started)" "approve-gates: the own-run route names its marker"
# (d) a set-aside last line but no pr: it cannot integrate without a PR -> in_progress, with a WARN
scen gate-nopr
mkro
mkt a in_progress
rec "$(own_gate a)"
printf '\n## Integration log\n\n2026-10-02T10:00+00:00 set-aside path=integrator pr=- anchor=%s head=- base=- wait=- duration=- triggers=-\n' "$(printf 'a%.0s' $(seq 40))" >> "$D/a.md"
ok "$(q "$(inp a)" '[d["resumeAt"], d["pr"]]')" '["integration",null]' "fixture: inputs reads the bare set-aside line as Integration, with no pr"
ag a
ok "$rc|$(fm a status)" "0|status: in_progress" "approve-gates: a set-aside line with no pr: -> in_progress"
has "$out" "WARN: a: the Integration log's last line is set-aside but the note has no pr:" "approve-gates: warns that it cannot integrate"
ok "$(fm a ready)" "<none>" "approve-gates: no ready: without a PR"

# ── approve-gates --upkeep-note: Chorus's Upkeep signs for him (p60-2, ADR 0034's 2026-12-04 amendment) ─────────
# repair § 3b's *On its answer.*: a `Sign off` whose note starts `Signed by Chorus (Upkeep) for Lachy` is the bare
# sign-off with its signer marked (the suffix, one ## Notes line, the stdout). A spend, an irreversible thing, a
# kind-less line, a bounce or a ## Needs you refuses the task whole: exit 1, the note byte-identical.
UN='Signed by Chorus (Upkeep) for Lachy, on his standing word of 2026-11-09 that Upkeep signs a rollout sign-off whose effect can be undone.'
UG='irreversible: merge the config change into the Stage'
agu() { out=$(python3 "$SCRIPT" approve-gates --tasks "$1" --tasks-dir "$D" --date 2026-10-02 --now 2026-10-03T09:00:00Z "${@:2}" 2>&1); rc=$?; }
pend() {  # pend <slug> <gate>...: a gate-pending note with these pending lines
  local s=$1; shift; mkt "$s" gate-pending
  { printf '\n## Gated inputs (awaiting sign-off)\n\n'; for g in "$@"; do printf -- '- %s\n' "$g"; done; } >> "$D/$s.md"
}
upnotes() { grep -c 'gates signed by Chorus (Upkeep) for Lachy' "$D/$1.md"; }
scen upkeep
mkro
pend u "$UG"; pend b "$UG"
agu u --upkeep-note "$UN"
ok "$rc" 0 "upkeep U1: exits 0"
has "$(body u)" "- $UG (approved 2026-10-02, signed by Upkeep for Lachy)" "upkeep U1: the gate is under ## Approved gates, its signer marked"
ok "$(upnotes u)" 1 "upkeep U1: one ## Notes line names Upkeep's signing"
has "$(awk '/^## Notes/{on=1; next} /^## /{on=0} on' "$D/u.md")" "- 2026-10-02 gates signed by Chorus (Upkeep) for Lachy: 1 gate(s), answering repair's sign-off question" "upkeep U1: … under ## Notes"
has "$out" "u: 1 gate(s) approved (signed off 2026-10-02 by Upkeep for Lachy) -> status in_progress" "upkeep U1: stdout names Upkeep"
agu b
ok "$(fm u status)|$(fm u gates_signed)" "$(fm b status)|$(fm b gates_signed)" "upkeep U1: the same route as a bare sign-off"
ok "$(upnotes b)" 0 "upkeep U1: a bare sign-off writes no Upkeep line"
snap=$(cat "$D/u.md")
agu u --upkeep-note "$UN"
ok "$rc|$(cat "$D/u.md")" "0|$snap" "upkeep U1: a re-run is a no-op, no second ## Notes line"
has "$out" "already approved [no-change]" "upkeep U1: a re-run says already approved"
ok "$(python3 - "$HERE/../../_shared/scripts/gated_inputs.py" "$SCRIPT" "$(grep -m1 'signed by Upkeep for Lachy)' "$D/u.md")" <<'PY'
import importlib.util, sys
def load(name, p):
    spec = importlib.util.spec_from_file_location(name, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
gi, rr = load("gi", sys.argv[1]), load("rr", sys.argv[2])
print(gi.approved_date(sys.argv[3]), "|", rr.GATE_ANNOT_RE.sub("", sys.argv[3]))
PY
)" "2026-10-02 | - $UG" "upkeep U1: approved_date() reads its date and GATE_ANNOT_RE strips the suffix"
# U2-U5: each refusal exits 1 and leaves the note byte-identical; the error names the fence and the gate.
pend r "$UG"
before=$(cat "$D/r.md")
agu r --upkeep-note "Signed by Lachy"
ok "$rc|$(cat "$D/r.md")" "1|$before" "upkeep U2: a note without Upkeep's prefix is refused, nothing written"
agu r --standing --rollout "$D/ro.md" --upkeep-note "$UN"
ok "$rc|$(cat "$D/r.md")" "1|$before" "upkeep U3: --standing with --upkeep-note is refused, nothing written"
refused() {  # refused <case> <slug> <what the error names>
  local s=$2 b; b=$(cat "$D/$s.md"); agu "$s" --upkeep-note "$UN"
  ok "$rc|$(cat "$D/$s.md")" "1|$b" "upkeep $1: refused, the note unchanged"
  has "$out" "$3" "upkeep $1: the error names $3"
}
pend f 'irreversible: force-push the branch'
refused U4a f force-push
pend sp 'spend: a paid API — cap USD 5'
refused U4b sp 'a spend gate: spend: a paid API — cap USD 5'
pend ny "$UG"; printf '\n## Needs you\n\nWhich card?\n' >> "$D/ny.md"
refused U5-needs-you ny '## Needs you'
pend bo "$UG"; printf '\n## Gate bounce (awaiting sign-off)\n\nthe plan judge bounced it\n' >> "$D/bo.md"
refused U5-bounce bo '## Gate bounce'
pend kl 'merge the config change'
refused U5-kindless kl 'names no gate kind: merge the config change'
pend ok1 "$UG"
before=$(cat "$D/f.md")
agu ok1,f --upkeep-note "$UN"
ok "$rc|$(fm ok1 status)|$(cat "$D/f.md")" "1|status: in_progress|$before" "upkeep U6: one slug refused, the other still signed, exit 1"

# ── reconcile --no-verdict (ADR 0053): an integrate call whose window was acked mid-run gives no verdict ─────
# Its `integrated` row would leave a line backing prepare's case (ii), a merge with no verifier. Reconciled with
# --no-verdict (its check exited 4), the line reads `void`: the lane frees and the task is integrated again. Any
# other outcome is reconciled as usual: none is a verdict to merge on.
irow() {  # irow <slug> <status> <outcome>: an integrate-call row on stdout
  python3 -c 'import json, sys; s, st, o = sys.argv[1:4]; print(json.dumps({"rolloutSlug": "ro", "tasks": [{"slug": s, "status": st, "prUrl": "https://github.com/o/r/pull/7", "reviewRoundsUsed": 1, "rung": "", "blockerDiagnosis": "", "integration": {"outcome": o, "path": "integrator", "anchor": {"headSha": "1" * 40}, "headSha": "2" * 40, "baseSha": "3" * 40, "triggers": [], "metrics": {"startedAt": "2026-10-02T10:00+00:00", "waitMinutes": 5, "durationMinutes": 3}}}]}))' "$1" "$2" "$3"
}
loglast() { awk '/^## Integration log/{on=1; next} /^## /{on=0} on && NF' "$D/$1.md" | tail -n 1; }
holds() { python3 "$SCRIPT" free-lane --tasks "$1" --tasks-dir "$D" --dry-run >/dev/null 2>&1 && echo holds || echo free; }
lanefreed() { grep -h '"lane-freed"' "$THREAD_EVENTS_DIR"/*.jsonl 2>/dev/null | grep -c "\"$1\""; }
scen noverdict
mkro
mkt a review "pr: $PR" 'integrating: 2026-10-02T10:00+00:00' 'ready: 2026-10-02T09:00+00:00'
f0=$(lanefreed a)
out=$(irow a review integrated | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "$NOW" --no-verdict 2>&1); rc=$?
ok "$rc|$(loglast a | cut -d' ' -f2)" "0|void" "no-verdict: an integrated row reconciled --no-verdict leaves a void line"
ok "$(fm a integrating)|$(holds a)|$(q "$(nxt)" 'd["awaitingIntegration"]')" '<none>|free|["a"]' "no-verdict: … the lane frees and a waits for Integration again"
ok "$(( $(lanefreed a) - f0 ))" 1 "no-verdict: … one lane-freed event"
ok "$(python3 - "$LI" "$D/a.md" <<'PY'
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("li", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.last_integration(m.rr.Note(Path(sys.argv[2])))["outcome"])
PY
)" void "no-verdict: prepare's last record is not an integrated one (no case (ii) merge)"
scen noverdict-rejected
mkro
mkt a review "pr: $PR" 'integrating: 2026-10-02T10:00+00:00' 'ready: 2026-10-02T09:00+00:00'
irow a blocked rejected | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "$NOW" --no-verdict >/dev/null 2>&1
ok "$(loglast a | cut -d' ' -f2)|$(fm a status)" "rejected|status: blocked" "no-verdict: a rejected row is reconciled as usual (its seeded revise follows)"

# reconcile: a note that cannot be saved is that row's error; the other rows still land, exit 1, no traceback
scen save-fails
mkro
mkt a review "pr: $PR" 'integrating: 2026-10-02T10:00+00:00'
mkt b review "pr: $PR" 'integrating: 2026-10-02T10:00+00:00'
chmod 444 "$D/a.md"
out=$(python3 -c 'import json; print(json.dumps({"rolloutSlug": "ro", "tasks": [{"slug": s, "status": "review", "prUrl": "https://github.com/o/r/pull/7", "reviewRoundsUsed": 1, "rung": "", "blockerDiagnosis": ""} for s in ("a", "b")]}))' \
  | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "$NOW" 2>&1); rc=$?
chmod 644 "$D/a.md"
ok "$rc|$(fm b integrating)" "1|<none>" "save-fails: a's unwritable note → exit 1, b still reconciled"
has "$out" "a: cannot write" "save-fails: … a's error names the write"
hasnt "$out" "Traceback" "save-fails: … never a traceback"

echo
if [ "$fail" -eq 0 ]; then echo "reconcile-rollout-lead: ALL PASS"; else echo "reconcile-rollout-lead: SOME FAILED"; fi
exit "$fail"
