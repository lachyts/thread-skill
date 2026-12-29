#!/usr/bin/env bash
# p71-4 (ADR 0090 § p71-4): the Stops pass clears what is not his (skills/repair/stops.md; unfinished-rollout.py
# `stops` and `cleared`; reconcile-rollout.py `stops-record`, `sign-ruling` and `defer --closure`; leg.py `wait-on`).
#   T1  the Verify fixture: one stop of each rule on a serial chain, a Felt check and a payment gate. One scripted pass
#       clears the first four through their writers and marks the fifth his; the Felt check and the payment gate are
#       untouched; Cleared for you holds one closing line per act with its undo; a second pass writes nothing.
#   T2  refusals: sign-ruling refuses every gate needs-you reads his, one reading (p72-2's _pass_refusal): Upkeep's fence,
#       an unsettled live publish, a bounced or questioned note; the quote fence's every out-of-list place, and every
#       pause but a sign-off pause.
#   T3  Leg open: a held stop is not due; left --held is idempotent on its reading, never its words.
#   T4  a writer refuses: left --refused, idempotent once whitespace is collapsed; then his.
#   T5  lead working and the pauses; the pass's own act holds the rest of its parallel rollout for that pass.
#   T6  the answer path: --begin prints now, record-answer --now takes it, --finish matches it as an instant,
#       to the millisecond (p83-4).
#   T7  a broken wait: listed in broken[] alone, never marked his there; set aside by wait-on --broken, then marked his.
#   T8  owed and unbuilt.
#   T9  parked: a left-out row parks with status: parked then parked-by: stops-pass, but never one he filed (p83-1).
#   T10 the window: cleared holds only closing lines in [since, until]; stops' last reads a line of any age.
#   T11 the undo table: every undo's prefix; --unsign's four checks in order; --withdraw, --overturn; repeats.
#   T12 keys and cuts: a wrong key or home is refused; --begin beside another form, or rerouted with no --place, is
#       usage; a cut began reads stands by its post-condition.
#   T13 the dash-row sources and home: a hold_until hold, a merge hold whose task has no note, a hand-over.
#   T14 (p72-4) the Verify fixture's owed line and unbuilt wait carry `project` (an `on` note with none reads `no
#       project`), and a schedule run's writes place both, a join's and a new note's stamp-start --stops: stops then
#       lists neither. Each item's run is recorded (p72-10): --begin --act scheduled opens it once, --finish names the
#       note it was placed in, Cleared for you holds one `scheduled` line per item and each project's card list shows it.
#   T15 (p72-4) rule 1 takes a task once: set aside work-elsewhere again after its reroute, it reads `rerouted` and not
#       `elsewhere`, --begin --act rerouted is refused, rule 5 marks it his; his overturn of that mark lets it through.
#   T16 (p72-5) the parallel defer: a parallel work-elsewhere set-aside carries its dependants (stops and its card),
#       --begin rerouted prints its closure, defer --closure retires it (rows, File-sets lines, tree, PR) and --finish
#       closes it, once, its did naming the retire block; rule 4 parks an obsolete row and a gate the same way; a row
#       with a dependant, or one whose dependants did not read, is refused.
#   T17 (p72-5) the parallel wait: refused when it would leave its rollout only waiting (rule 5 then), taken while
#       another set-aside keeps it on needs-you (r-par's note untouched; next, stops' unbuilt[] and status read it), and
#       then that set-aside's park refused at --begin; the residual halt, listed in waiting's leads once its wait lands
#       (p72-11); --withdraw, refused under a lead's claim made before its save; --title, and
#       one table of refusals (a PR, review-blocked, Integration, not linked, a chain's forms, a lead working).
#   T18 (p72-5) one table of defer --closure's refusals (a chain, an unnamed dependant, a running one, a merged PR), a
#       rollout note that will not save after the retire block (p72-12: a re-run finishes it), a plain defer on a
#       parallel note, the probe (a snapshot from before p72-5), the journal (a lead's concurrent line stands), and a
#       second defer of a task that joined again (its own Notes line).
#   T19 (p72-10) a schedule run's record off the plain path: a run that placed some of its item, one that placed none
#       (closed `left`, due until then), one table of --begin's refusals, a wait named again and an owed line made again
#       each take one more run (the second with its own entry), and a run cut after it placed its task is done though
#       its rollout has closed since, never by a stale link.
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
# chain <slug> <row>...: a vault-only serial note (LOG: its Leg log; XFM: more frontmatter, `\n` a newline)
chain() {
  local s=$1 t i=0; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nprojects: ["[[Demo]]"]\n'
    printf 'shape: serial\nchain_copies: []\n'; [ -n "${XFM:-}" ] && printf '%b\n' "$XFM"
    printf 'surfaces:\n  - "vault:Work/X"\n---\n\n## Notes\n\n'
    printf '## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n'
    for t in "$@"; do i=$((i + 1)); printf '| %s | [[%s]] | `cc-demo` | `vault:Work/X` |\n' "$i" "$t"; done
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
# refused <label>: one table of refusals on stdin, a row `<rc>|<what its stderr names>|<command>`: each command runs
# (eval, stdin closed) against the snapshot $B, exits <rc>, names its words and writes nothing
refused() { local label=$1 want words cmd; while IFS='|' read -r want words cmd; do eval "$cmd" </dev/null
  ok "$rc|$(snap)" "$want|$B" "$label: $cmd is refused, nothing written"
  has "$err" "$words" "$label: … naming $words"; done; }
SA='Set aside by Leg 1 of [[chain]]:'
STUCK='- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 5 set aside'

echo "== T1 the Verify fixture"
use v1
LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T01:00+00:00 Leg 1 set aside [[t-else]] (blocked): work elsewhere
- 2026-12-01T01:10+00:00 Leg 1 set aside [[t-wait]] (blocked): waits on the fix
- 2026-12-01T01:20+00:00 Leg 1 set aside [[t-gate]] (gate-pending): a gate
- 2026-12-01T01:30+00:00 Leg 1 set aside [[t-old]] (blocked): obsolete
- 2026-12-01T01:40+00:00 Leg 1 set aside [[t-odd]] (blocked): odd
- 2026-12-01T01:50+00:00 Leg 1 set aside [[t-pay]] (gate-pending): a gate
$STUCK" chain chain t-else t-else-dep t-wait t-gate t-old t-odd t-pay t-felt
note t-else blocked chain 'Fix the export'; diag t-else "$SA work elsewhere: the export lives in another repo" 2026-12-01T01:00+00:00
note t-else-dep open chain 'Use the export' 'depends-on: ["[[t-else]]"]'
note t-wait blocked chain 'Wait on the fix'; diag t-wait "$SA it needs the fix in f-fix first" 2026-12-01T01:10+00:00
note f-fix open - 'The fix'
note t-gate gate-pending chain 'Clean the branches'; gates t-gate 'irreversible: delete the merged feature branch on origin'
note t-old blocked chain 'Old work'; diag t-old "$SA obsolete: landed another way" 2026-12-01T01:30+00:00
note t-odd blocked chain 'Odd one'; diag t-odd "$SA something odd happened" 2026-12-01T01:40+00:00
note t-pay gate-pending chain 'Go live'; gates t-pay 'irreversible: switch the Stripe checkout live'
# a carried fix's Felt check (p72-1): his proof, never routed, so it stays his
note t-felt review chain 'Try it' 'merged: 2026-12-09T00:00+00:00' 'live: 2026-12-09T05:00+00:00'
sec t-felt '## Felt check' '- 2026-12-09T10:00+00:00 open: try [[t-felt]] by hand once it is live'
PAY=$(shasum "$T/t-pay.md"); FELT=$(shasum "$T/t-felt.md")
stops
ok "$src|$(s 'sorted(x["task"] for x in d["stops"])')" "0|['t-else', 't-gate', 't-odd', 't-old', 't-wait']" \
  "T1: stops lists exactly the five system stops, never the Felt check or the payment gate"
ok "$(s 'all(len(x["key"]) == 12 and int(x["key"], 16) >= 0 and x["home"] == x["task"] for x in d["stops"])')" True \
  "T1: each stop carries a 12-hex key and its home, its own task"
ok "$(s '[d["due"], d["held"], d["broken"], d["unbuilt"], d["owed"], d["unrecorded"]]')" "[5, 0, [], [], [], []]" "T1: due 5"
ok "$(k t-else dependants)" "[{'slug': 't-else-dep', 'state': 'queued', 'owner': None}]" "T1: t-else's dependants name t-else-dep"
ok "$(k t-else elsewhere)|$(k t-odd elsewhere)" "True|False" "T1: elsewhere reads a work-elsewhere set-aside"
ok "$(k t-else rerouted)" None "T1: … never rerouted, its rerouted reads null"
KE=$(k t-else key); KW=$(k t-wait key); KG=$(k t-gate key); KO=$(k t-old key); KD=$(k t-odd key)
START=2026-12-14T23:59:00Z
# 1. rerouted: --begin, the older engine's defer of the printed closure, --finish
RN stops-record --begin --act rerouted --key "$KE" --home t-else --why 'its work lives in another repo' --place 'the export repo'
B=$out; ok "$rc|$(q "$B" '[d["tasks"], d["rollout"].endswith("/chain.md")]')" "0|['t-else,t-else-dep', True]" \
  "T1: --begin rerouted prints the closure and the rollout"
R defer --tasks "$(q "$B" 'd["tasks"]')" --rollout "$(q "$B" 'd["rollout"]')"; ok "$rc" 0 "T1: defer the closure"
RN stops-record --finish --key "$KE" --home t-else; ok "$rc|$out" "0|t-else: rerouted (set-aside $KE) recorded [written]" "T1: --finish closes it"
# 2. waits
L chain wait-on --task t-wait --waits-on f-fix --why 'it needs the fix first'; ok "$rc" 0 "T1: wait-on names f-fix"
# 3. signed
RN sign-ruling --task t-gate --ruling "$RULING" --where '~/.agents/knowledge/how-lachy-decides.md' --why 'his ruling covers it'
ok "$rc" 0 "T1: sign-ruling signs t-gate on his quoted ruling"
# 4. parked
RN stops-record --begin --act parked --key "$KO" --home t-old --why 'it landed another way'; ok "$rc" 0 "T1: --begin parked"
R defer --tasks t-old --rollout "$T/chain.md"; ok "$rc" 0 "T1: defer t-old"
RN stops-record --finish --key "$KO" --home t-old; ok "$rc" 0 "T1: --finish parks t-old"
# 5. his
RN stops-record --act his --key "$KD" --home t-odd --why 'no rule fits' --pick 'Hand it back' --what 'an odd failure' \
  --goal 'the chain finishes' --options 'hand back: a retry; defer: it waits'
ok "$rc" 0 "T1: --act his marks t-odd"
st() { q "$(python3 -c 'import json,re,sys; t=open(sys.argv[1]).read(); print(json.dumps(dict(re.findall(r"(?m)^([a-z_-]+): (.*)$", t.split("\n---\n")[0]))))' "$T/$1.md")" "$2"; }
ok "$(st t-else '[d.get("status"), d.get("rollout")]')|$(st t-else-dep '[d.get("status"), d.get("rollout")]')" \
  "['open', None]|['open', None]" "T1: t-else and t-else-dep read open in no rollout"
ok "$(st t-wait 'd.get("status")')|$(grep -c '^ *- "\[\[f-fix\]\]"$' "$T/t-wait.md")" "open|1" "T1: t-wait reads open, blocked by f-fix"
ok "$(st t-gate '[d.get("status"), "gates_signed" in d]')|$(grep -c 'signed by the Stops pass on his ruling)$' "$T/t-gate.md")" \
  "['in_progress', True]|1" "T1: t-gate is signed, its Approved gates line annotated"
ok "$(st t-old '[d.get("status"), d.get("parked-by")]')" "['parked', 'stops-pass 2026-12-15']" "T1: t-old is parked by the pass"
ok "$(grep -A1 '^status: parked$' "$T/t-old.md" | tail -1)" 'parked-by: stops-pass 2026-12-15' "T1: … parked-by right below status"
ok "$(entry t-else rerouted set-aside)$(entry t-wait waits set-aside)$(entry t-gate signed gate)$(entry t-old parked set-aside)$(entry t-odd his set-aside)" \
  11111 "T1: each note holds its one ## Stops pass entry"
needs; ok "$(owner t-odd)" "('his', 'Hand it back. What: an odd failure. Go')" "T1: needs-you reads t-odd his, with its proposal"
ok "$(owner t-pay)|$(owner t-felt)" "('his', '')|('his', '')" "T1: the payment gate and the Felt check stay his"
ok "$(shasum "$T/t-pay.md")|$(shasum "$T/t-felt.md")" "$PAY|$FELT" "T1: … byte-identical"
cleared "$START"
ok "$(q "$C" 'sorted((l["act"], l["home"]) for l in d["lines"])')" \
  "[('his', 't-odd'), ('parked', 't-old'), ('rerouted', 't-else'), ('signed', 't-gate'), ('waits', 't-wait')]" \
  "T1: cleared prints one closing line per act, no began"
ok "$(q "$C" 'all(l["undo"] and l["did"] for l in d["lines"])')|$(q "$C" 'next([l["ruling"], l["where"], l["stage"]] for l in d["lines"] if l["act"] == "signed")')" \
  "True|['$RULING', '~/.agents/knowledge/how-lachy-decides.md', 'run']" "T1: every line has its undo; t-gate's quotes the ruling and where"
ok "$(grep -c '"kind": *"gate-signed".*"by": *"stops-pass"' "$THREAD_EVENTS_DIR/chain.jsonl")" 1 "T1: the Run record holds gate-signed by stops-pass"
stops; ok "$(s '[d["due"], d["unrecorded"], d["stops"]]')" "[0, [], []]" "T1: a second stops reads due 0, nothing unrecorded"
BEFORE=$(snap)
RN sign-ruling --task t-gate --ruling "$RULING" --where '~/.agents/knowledge/how-lachy-decides.md' --why 'again'
ok "$rc|$out" "0|t-gate: gates already approved [no-change]" "T1: a second sign-ruling is no change"
RN stops-record --act his --key "$KD" --home t-odd --why 'again' --pick a --what b --goal c --options d
ok "$rc|$out" "0|t-odd: his ($KD) [no-change]" "T1: a second his is no change"
RN stops-record --begin --act rerouted --key "$KE" --home t-else --why 'again' --place 'the export repo'; ok "$rc|$out" "0|t-else: rerouted ($KE) [no-change]" \
  "T1: a second --begin rerouted is no change"
RN stops-record --begin --act parked --key "$KO" --home t-old --why 'again'; ok "$rc" 0 "T1: a second --begin parked is no change"
ok "$(snap)" "$BEFORE" "T1: a second pass writes nothing"

echo "== T2 refusals"
use v2
GOK='irreversible: delete the merged feature branch on origin'
FENCE='irreversible: create a scratch GitHub repo for the probe|irreversible: gh repo delete the old mirror|irreversible: force-push the rewritten history|irreversible: drop table sessions on the scratch box|irreversible: deploy the worker to production|irreversible: publish the post live|irreversible: delete the old repo|irreversible: a live Webflow publish of animately.co'
ROWS="g-pay g-spend g-cred g-bounce g-q g-two g-ok f1 f2 f3 f4 f5 f6 f7 f8 g-dep g-dep2 t-felt2"
chain c2 $ROWS
note g-pay gate-pending c2 -; gates g-pay 'irreversible: switch the Stripe checkout live'
note g-dep blocked c2 -; diag g-dep 'Set aside by Leg 1 of [[c2]]: obsolete' 2026-12-01T01:00+00:00
note g-dep2 open c2 - 'depends-on: ["[[g-dep]]"]'
note t-felt2 review c2 - 'merged: 2026-12-09T00:00+00:00' 'live: 2026-12-09T05:00+00:00'; sec t-felt2 '## Felt check' '- 2026-12-09T10:00+00:00 open: try it by hand'
note g-spend gate-pending c2 -; gates g-spend 'spend: 5 USD on the API'
note g-cred gate-pending c2 -; gates g-cred 'credential: the staging API token'
note g-bounce gate-pending c2 -; gates g-bounce "$GOK"; sec g-bounce '## Gate bounce (awaiting sign-off)' 'the plan judge bounced it'
note g-q gate-pending c2 -; gates g-q "$GOK"; sec g-q '## Needs you' 'Which branch is it?'
note g-two gate-pending c2 -; gates g-two "$GOK" 'irreversible: force-push the rewritten history'
note g-ok gate-pending c2 - 'NOTE-QUOTE: the merged branch may go, he said once.'
sec g-ok '## Decided for you (2026-12-15)' '- DFY-QUOTE: the merged branch may go, an agent decided.'
sec g-ok '## Decisions' $'- KEEP: nothing here yet.\n\n### Decided for you\n\nSUB-QUOTE: the merged branch may go, decided for him.'
gates g-ok "$GOK"
i=0; IFS='|'; for g in $FENCE; do i=$((i + 1)); note "f$i" gate-pending c2 -; gates "f$i" "$g"; done; unset IFS
mkdir -p "$V/repo/docs/adr"
ADR="$V/repo/docs/adr/0001-x.md"
printf '# 0001\n\n## Decided for you\n\nADR-DFY: merged branches on origin may go.\n\n## Decision\n\nADR-OK: merged branches on origin may go.\n' > "$ADR"
printf '# Other\n\n%s\n' "$RULING" > "$T/other.md"
needs
ok "$(q "$N" 'sorted({x["task"] for x in d["items"] if x["owner"] == "his" and x["source"] == "gate"})')" \
  "['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'g-bounce', 'g-cred', 'g-pay', 'g-q', 'g-spend', 'g-two']" \
  "T2: needs-you reads his every gate sign-ruling refuses (p72-2: one reading, _pass_refusal): the payment, spend and credential gates, each fence word and the live publish, the bounce, the question, and both of g-two's gates"
sign() { RN sign-ruling --task "$1" --ruling "${2:-$RULING}" --where "${3:-$HLD}" --why 'his ruling'; }
refuse() {  # refuse <name> <want in err> <task> [ruling] [where]
  local b; b=$(snap); sign "$3" "${4:-$RULING}" "${5:-$HLD}"
  ok "$rc|$(snap)" "1|$b" "T2: $1 is refused, nothing written"; has "$err" "$2" "T2: … $1 names its cause"
}
refuse 'the payment gate' 'a gate a rollback cannot undo (payment)' g-pay
refuse 'a spend gate' 'a spend gate' g-spend
refuse 'a credential gate' 'a credential gate' g-cred
refuse 'a bounced note' 'a bounced note' g-bounce
refuse 'an open ## Needs you' 'open ## Needs you question' g-q
refuse 'two gates, one refusable' 'force-push' g-two
for i in 1 2 3 4 5 6 7; do refuse "fence word $i" 'an irreversible thing (' "f$i"; done
refuse 'a live Webflow publish' 'a live publish of webflow' f8
refuse 'a quote not in the file' 'not written verbatim' g-ok 'Merged branches are never kept around anywhere.'
refuse 'a missing file' 'none of the three places' g-ok "$RULING" '~/nope/missing.md'
refuse 'another vault note' 'none of the three places' g-ok "$RULING" "$T/other.md"
refuse 'a quote in the task note outside ## Decisions' 'outside the task'"'"'s ## Decisions' g-ok 'NOTE-QUOTE: the merged branch may go, he said once.' "$T/g-ok.md"
refuse 'a quote under the task note'"'"'s Decided for you' 'only under a decided-for-you heading' g-ok 'DFY-QUOTE: the merged branch may go, an agent decided.' "$T/g-ok.md"
refuse 'the gate quoted back' 'the stop'"'"'s own words quoted back' g-ok 'delete the merged feature branch on origin' "$T/g-ok.md"
refuse 'an ADR'"'"'s Decided for you' 'only under a decided-for-you heading' g-ok 'ADR-DFY: merged branches on origin may go.' "$ADR"
refuse 'how-lachy-decides'"'"' Decided for you' 'only under a decided-for-you heading' g-ok "$DECIDED" "$HLD"
refuse 'a ### Decided for you inside ## Decisions' 'only under a decided-for-you heading' g-ok 'SUB-QUOTE: the merged branch may go, decided for him.' "$T/g-ok.md"
sign g-ok 'ADR-OK: merged branches on origin may go.' "$ADR"
ok "$rc|$(grep -c 'signed by the Stops pass on his ruling)$' "$T/g-ok.md")" "0|1" "T2: control: the same ADR's quote under ## Decision signs"
for pz in his drain catch-up hand-over sign-off quiet; do
  case $pz in his) x='paused: 2026-12-14T23:00+00:00';; drain) x='pause_requested: true';;
    *) x="paused: 2026-12-14T23:00+00:00\npaused_for: $pz";; esac
  XFM="$x" par "pz-$pz" "pt-$pz"; note "pt-$pz" gate-pending "pz-$pz" -; gates "pt-$pz" "$GOK"
done
for pz in his drain catch-up hand-over quiet; do refuse "a $pz pause" 'the stop reads held: paused' "pt-$pz"; done
sign pt-sign-off; ok "$rc" 0 "T2: under a stamped paused_for: sign-off it signs"
stops; ok "$(s 'sorted((x["task"], x["held"]) for x in d["stops"] if (x["task"] or "").startswith("pt-"))')" \
  "[('pt-catch-up', 'paused'), ('pt-drain', 'paused'), ('pt-hand-over', 'paused'), ('pt-his', 'paused'), ('pt-quiet', 'paused')]" \
  "T2: each pause reads held: paused (a Stage quiet's too, p69-4)"
# a needs-you item's key, as `stops` would print it: ik <task> <source>
ik() { q "$N" "next(__import__('hashlib').sha256((x['source'] + chr(10) + x['text']).encode()).hexdigest()[:12] for x in d['items'] if x['task'] == '$1' and x['source'] == '$2')"; }
needs
B=$(snap)
while IFS='|' read -r name a; do
  RN stops-record $a 2>/dev/null; ok "$rc" 1 "T2: stops-record is refused on $name"
done <<EOF2
a Felt check|--act his --why x --pick a --what b --goal c --options d --key $(ik t-felt2 felt-check) --home t-felt2
a spend gate|--act his --why x --pick a --what b --goal c --options d --key $(ik g-spend gate) --home g-spend
a payment gate|--act left --held --key $(ik g-pay gate) --home g-pay
EOF2
RN stops-record --act parked --key "$(k f1 key)" --home f1 --why x; ok "$rc" 1 "T2: --act parked on a serial row is refused"
RN stops-record --begin --act parked --key "$(k g-dep key)" --home g-dep --why x; ok "$rc" 1 "T2: --begin --act parked on a row with a dependant is refused"
has "$err" 'has a dependant ([[g-dep2]])' "T2: … naming it"
ok "$(snap)" "$B" "T2: … nothing written"

echo "== T3 Leg open, and held idempotency"
use v3
LOG3="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T01:00+00:00 Leg 1 set aside [[h-row]] (blocked): odd
- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 1 set aside
- 2026-12-14T23:00+00:00 Leg 2 began: leg-2 session s1 in cc-demo from /f"
LOG="$LOG3" chain c3 h-row h-next
note h-row blocked c3 -; diag h-row 'Set aside by Leg 1 of [[c3]]: odd' 2026-12-01T01:00+00:00
note h-next open c3 -
stops; KH=$(k h-row key)
ok "$(k h-row held)|$(s '[d["due"], d["held"]]')" "Leg open|[0, 1]" "T3: an open Leg holds the stop: held, never due"
B=$(snap)
RN stops-record --act his --key "$KH" --home h-row --why x --pick a --what b --goal c --options d
ok "$rc|$(snap)" "1|$B" "T3: --act his on a held stop is refused, nothing written"; has "$err" 'the stop reads held: Leg open' "T3: … naming the hold"
RN stops-record --act left --refused 'x' --key "$KH" --home h-row; ok "$rc|$(snap)" "1|$B" "T3: --act left --refused on a held stop exits 1"
RN stops-record --act left --held --key "$KH" --home h-row
ok "$rc|$(lines)|$(q "$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl")" '[d["act"], d["held"]]')" "0|2|['left', 'Leg open']" "T3: --act left --held writes one pair"
RN stops-record --act left --held --key "$KH" --home h-row; ok "$rc|$out|$(lines)" "0|h-row: left ($KH) [no-change]|2" "T3: a repeat is no change"
RN stops-record --act left --held --key "$KH" --home h-row --why 'other words'; ok "$rc|$(lines)" "2|2" "T3: --held takes no --why (exit 2)"
fm c3 paused '2026-12-14T23:30+00:00'
RN stops-record --act left --held --key "$KH" --home h-row
ok "$rc|$(lines)|$(q "$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl")" 'd["held"]')" "0|4|paused" "T3: a pause added under the open Leg writes one new pair (held: paused)"
fm c3 paused; printf -- '- 2026-12-14T23:50+00:00 Leg 2 closed: chain stuck: 1 set aside\n' >> "$T/c3.md"
stops; ok "$(k h-row held)|$(s 'd["due"]')" "None|1" "T3: the Leg closed and the pause cleared, the stop is due again"
RN stops-record --act left --held --key "$KH" --home h-row; ok "$rc|$(lines)" "1|4" "T3: … and --act left --held is refused"
has "$err" 'does not read held' "T3: … naming why"

echo "== T4 a writer refuses"
use v4
LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T01:00+00:00 Leg 1 set aside [[w-row]] (blocked): waits on the fix
- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 1 set aside" chain c4 w-row
note w-row blocked c4 -; diag w-row 'Set aside by Leg 1 of [[c4]]: it needs the fix first' 2026-12-01T01:00+00:00
note f-done done - 'The fix' 'merged: 2026-12-02T00:00+00:00'
stops; KW4=$(k w-row key)
L c4 wait-on --task w-row --waits-on f-done --why 'it needs the fix'; REF=$(printf '%s' "$err" | head -1)
ok "$rc|$(lines)" "1|0" "T4: wait-on naming a landed task exits 1, no began left open"
RN stops-record --act left --refused "$REF" --key "$KW4" --home w-row
ok "$rc|$(lines)|$(q "$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl")" '[d["act"], bool(d["refused"])]')" "0|2|['left', True]" "T4: --act left --refused records the refusal"
RN stops-record --act left --refused "  $(printf '%s' "$REF" | sed 's/ /   /g')  " --key "$KW4" --home w-row
ok "$rc|$out|$(lines)" "0|w-row: left ($KW4) [no-change]|2" "T4: the same refusal with changed spaces is no change"
stops; ok "$(s 'd["due"]')" 1 "T4: … and the stop stays due"
RN stops-record --act his --key "$KW4" --home w-row --why 'refused twice' --pick 'Hand it back' --what 'the fix landed' \
  --goal 'the chain finishes' --options 'hand back: retry; drop: it is done'
stops; ok "$rc|$(s 'd["due"]')" "0|0" "T4: on the second refusal --act his marks it, and due drops"

echo "== T5 lead working and the pauses"
use v5
lease() { mkdir -p "$HOME/.config/thread/leases"; printf '{"rollout":"%s","written_at":"%s","by":"next"}\n' "$1" "$2" > "$HOME/.config/thread/leases/$1.json"; }
lead() { printf '{"v":1,"ts":"%s","host":"h","rollout":"%s","task":null,"kind":"lead-entry","by":"stage"}\n' "$2" "$1" >> "$THREAD_EVENTS_DIR/$1.jsonl"; }
par r-run t-run g-run; note t-run in_progress r-run - 'owner: lead-r'; note g-run gate-pending r-run - 'owner: lead-r'; gates g-run "$GOK"
par r-mov g-mov o-mov; note g-mov gate-pending r-mov - 'owner: lead-m'; gates g-mov "$GOK"; note o-mov open r-mov -
lead r-mov 2026-12-14T23:55:00Z   # nothing in progress, a queued task and a fresh entry: moving_verdict reads moving
for pz in his drain catch-up hand-over sign-off; do
  case $pz in his) x='paused: 2026-12-14T23:00+00:00';; drain) x='pause_requested: true';;
    *) x="paused: 2026-12-14T23:00+00:00\npaused_for: $pz";; esac
  XFM="$x" par "p5-$pz" "a5-$pz" "g5-$pz"
  note "a5-$pz" blocked "p5-$pz" -; diag "a5-$pz" 'Set aside: odd' 2026-12-01T01:00+00:00; sec "a5-$pz" '## Needs you' 'Which tone?'
  note "g5-$pz" gate-pending "p5-$pz" -; gates "g5-$pz" "$GOK"
done
stops
ok "$(k g-run held)|$(k g-mov held)" "lead working|lead working" "T5: a task in progress, and a lead moving_verdict reads moving, read lead working"
ok "$(s 'sorted((x["task"], x["held"]) for x in d["stops"] if (x["task"] or "").startswith("a5-"))')" \
  "[('a5-catch-up', 'paused'), ('a5-drain', 'paused'), ('a5-hand-over', 'paused'), ('a5-his', 'paused'), ('a5-sign-off', 'paused')]" \
  "T5: a set-aside reads paused under every pause"
ok "$(k p5-hand-over source)|$(k p5-hand-over held)" "hand-over|None" "T5: the hand-over stop itself reads held: null"
ok "$(k g5-sign-off held)|$(k g5-sign-off pausedFor)|$(k g5-his held)" "None|sign-off|paused" "T5: a gate under a stamped sign-off pause is not held"
XFM='paused: 2026-12-14T23:00+00:00' LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T01:00+00:00 Leg 1 set aside [[s5-row]] (blocked): waits on the fix
- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 1 set aside" chain c5 s5-row
note s5-row blocked c5 -; diag s5-row 'Set aside by Leg 1 of [[c5]]: it needs the fix' 2026-12-01T01:00+00:00; note f5 open - 'The fix'
stops; ok "$(k s5-row held)" paused "T5: a serial note with paused: reads paused"
B=$(snap); L c5 wait-on --task s5-row --waits-on f5 --why x; ok "$rc|$(snap)" "1|$B" "T5: … and wait-on refuses it"
RN stops-record --begin --act rerouted --key "$(k s5-row key)" --home s5-row --why x --place p; ok "$rc|$(snap)" "1|$B" "T5: --begin on a paused stop is refused"
# The pass's own act holds the rest of its parallel rollout for that pass (ADR 0090 § p71-4 2.2).
use v5b
par r-two t-a t-b; note t-a gate-pending r-two - 'owner: lead-x'; gates t-a "$GOK"; note t-b gate-pending r-two - 'owner: lead-x'; gates t-b "$GOK"
lease r-two 2026-12-14T21:00:00Z; lead r-two 2026-12-14T21:00:00Z
stops; ok "$(k t-a held)|$(k t-b held)|$(s 'd["due"]')" "None|None|2" "T5: r-two's gates are both due at T0"
RN sign-ruling --task t-a --ruling "$RULING" --where "$HLD" --why 'his ruling'; ok "$rc" 0 "T5: sign-ruling signs t-a"
stops 2026-12-15T00:10:00Z; ok "$(k t-b held)|$(s 'd["due"]')" "lead working|0" "T5: ten minutes on, t-b reads lead working, due drops by one"
B=$(snap); RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-b --ruling "$RULING" --where "$HLD" --why x
ok "$rc|$(snap)" "1|$B" "T5: sign-ruling on t-b is refused"; has "$err" 'the stop reads held: lead working' "T5: … naming the hold"
N0=$(lines); RNOW=2026-12-15T00:10:00Z RN stops-record --act left --held --key "$(k t-b key)" --home t-b
ok "$rc|$(( $(lines) - N0 ))" "0|2" "T5: --act left --held on t-b writes one pair"
lease r-two 2026-12-15T00:45:00Z; stops 2026-12-15T00:50:00Z; ok "$(k t-b held)" "lead working" "T5: with a fresh lease, t-b is still held at T0+50m"
lease r-two 2026-12-14T21:00:00Z; stops 2026-12-15T00:50:00Z; ok "$(k t-b held)|$(s 'd["due"]')" "None|1" "T5: with the lease lapsed and the record silent, t-b is due"

echo "== T6 the answer path"
use v6
LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T01:00+00:00 Leg 1 set aside [[q-row]] (blocked): needs his call
- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 1 set aside" chain c6 q-row
note q-row blocked c6 'Clean the branch'; diag q-row 'Set aside by Leg 1 of [[c6]]: needs his call' 2026-12-01T01:00+00:00
QQ='May the merged feature branch on origin go?'; sec q-row '## Needs you' "$QQ"
stops; KQ=$(k q-row key); ok "$(k q-row question)" "$QQ" "T6: the stop carries its ## Needs you question"
AT='2026-12-15T11:00:00+11:00'   # T0, in another offset
RNOW=$AT RN stops-record --begin --act answered --key "$KQ" --home q-row --why 'his ruling answers it' --ruling "$RULING" --where "$HLD"
B=$out; ok "$rc|$(q "$B" '[d["question"], d["now"], bool(d["fingerprint"])]')" "0|['$QQ', '$AT', True]" "T6: --begin --act answered prints the question and now"
RNOW=$AT RN stops-record --finish --key "$KQ" --home q-row; ok "$rc" 1 "T6: --finish with no answer-recorded line is refused"
has "$err" 'is not done' "T6: … naming why"
R record-answer --tasks q-row --rollout "$(q "$B" 'd["rollout"]')" --kind needs-you --ask "$QQ" --answer "$RULING" \
  --fingerprint "$(q "$B" 'd["fingerprint"]')" --form hand-back --now "$(q "$B" 'd["now"]')"
STAMP=$(printf '%s' "$out" | sed -n 's/.*(hand-back) \([^ ]*\) \[written\]$/\1/p')
ok "$rc|$STAMP" "0|2026-12-15T00:00+00:00" "T6: record-answer --now takes the printed now"
RTS=$(python3 -c 'import json,sys; print(next(json.loads(l)["ts"] for l in open(sys.argv[1]) if json.loads(l)["kind"] == "answer-recorded"))' "$THREAD_EVENTS_DIR/c6.jsonl")
R hand-back --tasks q-row --answer "$STAMP" --now "$AT"; ok "$rc" 0 "T6: hand-back --answer the stamp it recorded"
RNOW=$AT RN stops-record --finish --key "$KQ" --home q-row; ok "$rc" 0 "T6: --finish closes the answer"
cleared 2026-12-14T00:00:00Z
ok "$(q "$C" 'next(__import__("datetime").datetime.fromisoformat(l["recordTs"].replace("Z", "+00:00")) == __import__("datetime").datetime.fromisoformat("'"$AT"'") == __import__("datetime").datetime.fromisoformat("'"$RTS"'".replace("Z", "+00:00")) for l in d["lines"] if l["act"] == "answered")')" \
  True "T6: recordTs and the Run record's ts are the instant --begin printed, in another offset"
stops; ok "$(s '[d["due"], d["unrecorded"]]')" "[0, []]" "T6: nothing is left due"
# p83-4: a began written before p72-1's floor holds its answerAt in microseconds, the Run record's line in milliseconds.
# stuck <fraction>: the ledger cut back to that began alone, its answerAt AT's second and <fraction>
stuck() { python3 - "$THREAD_EVENTS_DIR/cleared.jsonl" "${AT%+*}.$1+11:00" <<'PY'
import json, sys
d = next(x for x in map(json.loads, open(sys.argv[1])) if x["act"] == "began")
d["answerAt"] = sys.argv[2]
open(sys.argv[1], "w").write(json.dumps(d) + "\n")
PY
}
stuck 001000; stops; ok "$(s '[(u["home"], u["stands"]) for u in d["unrecorded"]]')" "[('q-row', True)]" "T6: an answerAt a millisecond off its record line stands"
stuck 000741; stops; ok "$(s '[(u["home"], u["stands"]) for u in d["unrecorded"]], d["due"]')" "([('q-row', False)], 1)" \
  "T6: an answerAt in microseconds matches its record line: stands false, due"
RNOW=$AT RN stops-record --finish --key "$KQ" --home q-row; cleared 2026-12-14T00:00:00Z
ok "$rc|$(q "$C" '[l["recordTs"] for l in d["lines"] if l["act"] == "answered"]')" "0|['$RTS']" "T6: … --finish closes it with the record line's ts, the score's match"

echo "== T7 a broken wait"
use v7
LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 0 set aside" chain c7 b-row
note b-row open c7 'Use the old tool' 'blocked-by:' '  - "[[f-drop]]"'
note f-drop dropped - 'The old tool'
stops; KB=$(q "$S" 'd["broken"][0]["key"]')
ok "$(s '[[(b["row"], b["on"], b["held"]) for b in d["broken"]], d["stops"], d["due"]]')" "[[('b-row', 'f-drop', None)], [], 1]" \
  "T7: the broken wait is in broken[] and due, not in stops[]"
needs; ok "$(owner b-row)" absent "T7: … and not on needs-you"
B=$(snap); RN stops-record --act his --key "$KB" --home b-row --why 'he decides' --pick a --what b --goal c --options d
ok "$rc|$(snap)" "1|$B" "T7: --act his on the broken[] key is refused, nothing written (no list he reads holds it)"
has "$err" 'a broken wait takes no his' "T7: … naming wait-on --broken as its way to him"
L c7 wait-on --task b-row --broken --why 'f-drop never lands'; ok "$rc" 0 "T7: wait-on --broken sets it aside"
needs; ok "$(st b-row 'd.get("status")')|$(owner b-row)" "blocked|('system', '')" "T7: it reads blocked, the system's"
stops; KS=$(k b-row key)
RN stops-record --act his --key "$KS" --home b-row --why 'he decides' --pick 'Drop it' --what 'its tool is gone' --goal 'the chain ends' --options 'drop; rewrite'
needs; ok "$rc|$(owner b-row)" "0|('his', 'Drop it. What: its tool is gone. Goal:')" "T7: after --act his it reads his"

echo "== T8 owed and unbuilt"
use v1
stops; ok "$(s '[(o["act"], o["home"], o["tasks"]) for o in d["owed"]]')|$(s 'd["due"]')" "[('rerouted', 't-else', ['t-else', 't-else-dep'])]|0" \
  "T8: the rerouted tasks are owed, never counted"
ok "$(s '[(u["row"], u["on"]) for u in d["unbuilt"]]')" "[('t-wait', 'f-fix')]" "T8: a row waiting on an open backlog task is unbuilt, never counted"
par r-new t-else t-else-dep; fm t-else rollout '"[[r-new]]"'; fm t-else-dep rollout '"[[r-new]]"'
stops; ok "$(s 'd["owed"]')|$(s 'd["due"]')" "[]|0" "T8: once stamped into a live rollout, they drop"
fm t-else rollout; fm t-else-dep rollout; rm "$T/r-new.md"
for c in v14 v15 v19; do cp -R "$TMP/v1" "$TMP/$c"; cp -R "$TMP/v1-events" "$TMP/$c-events"; done   # T14, T15, T19: T8's state

echo "== T9 parked"
use v9
NG='irreversible: publish the page live'
note lo-row open - 'Publish the old page'
sec lo-row '## Left out at schedule' "- 2026-12-10 lo-row: unsigned gate: $NG; /thread:schedule --tasks lo-row asks you to approve it, and chains it once approved"
sec lo-row '## Approved gates' "- $NG (approved 2026-12-11, asked ahead at schedule)"
needs; ok "$(owner lo-row)" "('system', '')" "T9: a left-out row reads the system's"
fm lo-row filed_by lachy; stops; KL=$(k lo-row key); B=$(snap)   # p83-1: no pass parks a task he filed
RN stops-record --act parked --key "$KL" --home lo-row --why 'its page was retired'
ok "$rc|$(snap)" "1|$B" "T9: --act parked on a task he filed is refused, nothing written"
has "$err" 'he filed it himself (filed_by: lachy), so no pass parks it: mark it his' "T9: … naming why, and rule 5"
fm lo-row filed_by
RN stops-record --act parked --key "$KL" --home lo-row --why 'its page was retired'; ok "$rc" 0 "T9: --act parked parks it"
needs; ok "$(owner lo-row)" absent "T9: … it leaves needs-you"
ok "$(grep -A1 '^status:' "$T/lo-row.md")|$(grep -c '^parked-by:' "$T/lo-row.md")" "status: parked
parked-by: stops-pass 2026-12-15|1" "T9: its note holds status: parked, then parked-by: stops-pass <date>"

echo "== T10 the window"
use v3
cleared 2026-12-15T00:01:00Z; ok "$(q "$C" 'len(d["lines"])')" 0 "T10: a line before --since is absent"
cleared 2026-12-14T00:00:00Z 2026-12-14T23:59:00Z; ok "$(q "$C" 'len(d["lines"])')" 0 "T10: a line after --until is absent"
cleared 2026-12-14T23:59:00Z 2026-12-15T00:01:00Z; ok "$(q "$C" '[l["act"] for l in d["lines"]]')" "['left', 'left']" "T10: the window holds its closing lines, never a began"
stops 2026-12-25T00:00:00Z; ok "$(q "$S" "next([x['last']['act'], x['last']['ts']] for x in d['stops'] if x['home'] == 'h-row')")" \
  "['left', '2026-12-15T00:00:00.000Z']" "T10: stops' last still reads a closing line of any age"
echo "== T11 the undo table"
# undo <home> <act> <his words> [flag]...: run the `undo` of <home>'s newest <act> closing line as written, his words in
# place of its one placeholder, with --now and --gh-bin pinned (and any more flags)
undo() {
  local h=$1 a=$2 w=$3 u; shift 3
  u=$(python3 -c 'import json, shlex, sys
u = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
print(next(d["undo"] for d in reversed(u) if d.get("home") == sys.argv[2] and d.get("act") == sys.argv[3]).replace(chr(34) + "<his words>" + chr(34), shlex.quote(sys.argv[4])))' \
    "$THREAD_EVENTS_DIR/cleared.jsonl" "$h" "$a" "$w")
  out=$(eval "$u --now '${RNOW:-$NOW}' --gh-bin '$GH' $*" 2>"$TMP/err"); rc=$?; err=$(cat "$TMP/err")
}
last() { python3 -c 'import json, sys; print(json.loads(open(sys.argv[1]).read().strip().split("\n")[-1]).get(sys.argv[2]))' "$THREAD_EVENTS_DIR/cleared.jsonl" "$1"; }
use v1
N0=$(lines); undo t-gate signed 'he keeps the branch for now'
ok "$rc|$(( $(lines) - N0 ))|$(last act)|$(last undoes)" "0|2|overturned|signed" "T11: --unsign, run as its undo reads, writes one overturned pair"
ok "$(st t-gate '[d.get("status"), "gates_signed" in d]')|$(grep -c '^## Gated inputs (awaiting sign-off)$' "$T/t-gate.md")|$(grep -c "^- $GOK\$" "$T/t-gate.md")|$(grep -c 'signed by the Stops pass on his ruling)$' "$T/t-gate.md")" \
  "['gate-pending', False]|1|1|0" "T11: … the gate is pending again, gates_signed: gone"
ok "$(grep -E '^- [0-9T:+-]+ (overturned|his) \(gate ' "$T/t-gate.md" | awk '{print $2, $3}' | tr '\n' ',')" \
  "2026-12-15T00:00+00:00 overturned,2026-12-15T00:00+00:00 his," "T11: … its overturned entry, then its his entry, one stamp"
needs; ok "$(owner t-gate)" "('his', \"You overturned the Stops pass's signed\")" "T11: … needs-you reads the gate his, with the overturn"
stops; ok "$(s '[x["task"] for x in d["stops"] if x["task"] == "t-gate"]')" "[]" "T11: … and stops no longer lists it"
B=$(snap); undo t-gate signed 'again'; ok "$rc|$out|$(snap)" "0|t-gate: unsigned [no-change]|$B" "T11: a second --unsign is no change"
FIX=$(shasum "$T/f-fix.md"); N0=$(lines)
undo t-wait waits 'set it aside instead' --vault "$V" --session s9
ok "$rc|$(( $(lines) - N0 ))|$(st t-wait 'd.get("status")')|$(grep -c '^ *- "\[\[f-fix\]\]"$' "$T/t-wait.md")|$(shasum "$T/f-fix.md")" "0|2|blocked|0|$FIX" \
  "T11: --withdraw sets t-wait aside again, f-fix gone from blocked-by, f-fix untouched"
WST=$(grep 'Leg 1 set aside \[\[t-wait\]\]' "$T/chain.md" | tail -1 | awk '{print $2}')
ok "$WST|$(grep -E '^- [0-9T:+-]+ his \(set-aside ' "$T/t-wait.md" | awk '{print $2}')" "2026-12-15T00:00+00:00|2026-12-15T00:00+00:00" \
  "T11: … its Leg-log set aside line and its his entry carry one stamp"
needs; ok "$(owner t-wait | cut -c1-7)" "('his'," "T11: … needs-you reads it his"
B=$(snap); undo t-wait waits 'again' --vault "$V" --session s9; ok "$rc|$(snap)" "0|$B" "T11: a second --withdraw is no change"
N0=$(lines); undo t-odd his 'try it once more'
stops; ok "$rc|$(( $(lines) - N0 ))|$(k t-odd held)|$(q "$S" "next(x['last']['why'] for x in d['stops'] if x['task'] == 't-odd')")" "0|2|None|try it once more" \
  "T11: --overturn his makes t-odd the system's again, his words its last why"
needs; ok "$(owner t-odd | cut -c1-10)" "('system'," "T11: … needs-you reads it the system's"
B=$(snap); undo t-odd his 'again'; ok "$rc|$(snap)" "0|$B" "T11: a second --overturn his is no change"
use v9
N0=$(lines); undo lo-row parked 'he wants it back'
ok "$rc|$(( $(lines) - N0 ))|$(st lo-row '[d.get("status"), "parked-by" in d]')" "0|2|['open', False]" "T11: --overturn parked returns T9's row to open, no parked-by:"
needs; ok "$(owner lo-row | cut -c1-7)" "('his'," "T11: … and it reads his"
B=$(snap); undo lo-row parked 'again'; ok "$rc|$(snap)" "0|$B" "T11: a second --overturn parked is no change"
# serial, spent: a Leg opens after the signature
use v11a
LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T01:00+00:00 Leg 1 set aside [[t-gate-b]] (gate-pending): a gate
- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 1 set aside" chain chain-b t-gate-b
note t-gate-b gate-pending chain-b -; gates t-gate-b "$GOK"
RN sign-ruling --task t-gate-b --ruling "$RULING" --where "$HLD" --why 'his ruling'; ok "$rc" 0 "T11: chain-b's gate is signed"
printf -- '- 2026-12-15T00:05+00:00 Leg 2 began: leg-2 session s1 in cc-demo from /f\n' >> "$T/chain-b.md"; fm t-gate-b owner leg-2
B=$(snap); RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-gate-b --unsign --why 'he keeps it'
ok "$rc|$(snap)" "1|$B" "T11: --unsign under an open Leg is refused, nothing written"; has "$err" 'reads held: Leg open' "T11: … naming the hold"
# parallel: the pass's own act holds its undo while the lead works
use v11b
par r-par t-par; note t-par gate-pending r-par - 'owner: lead-x'; gates t-par "$GOK"; lease r-par 2026-12-14T21:00:00Z; lead r-par 2026-12-14T21:00:00Z
RN sign-ruling --task t-par --ruling "$RULING" --where "$HLD" --why 'his ruling'; ok "$rc" 0 "T11: r-par's gate is signed"
B=$(snap); RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-par --unsign --why w
ok "$rc|$(snap)" "1|$B" "T11: --unsign ten minutes on is refused"; has "$err" 'reads held: lead working' "T11: … held: lead working"
lease r-par 2026-12-15T01:55:00Z; B=$(snap); RNOW=2026-12-15T02:00:00Z RN sign-ruling --task t-par --unsign --why w
ok "$rc|$(snap)" "1|$B" "T11: … and two hours on under a fresh lease"; has "$err" 'reads held: lead working' "T11: … the same way"
lease r-par 2026-12-14T21:00:00Z; RNOW=2026-12-15T02:00:00Z RN sign-ruling --task t-par --unsign --why 'he keeps it'
ok "$rc|$(st t-par '[d.get("status"), "gates_signed" in d, d.get("owner")]')|$(grep -c "^- $GOK\$" "$T/t-par.md")" "0|['gate-pending', False, 'lead-x']|1" \
  "T11: with the lease lapsed and the record silent it is undone, owner: kept"
needs; ok "$(owner t-par | cut -c1-7)" "('his'," "T11: … the gate reads his"
par r-par2 t-par2; note t-par2 gate-pending r-par2 - 'owner: lead-y'; gates t-par2 "$GOK"; lease r-par2 2026-12-14T21:00:00Z; lead r-par2 2026-12-14T21:00:00Z
RN sign-ruling --task t-par2 --ruling "$RULING" --where "$HLD" --why 'his ruling'; ok "$rc" 0 "T11: r-par2's gate is signed"
fm t-par2 gates_signed; fm t-par2 started '2026-12-15T00:05+00:00'; lead r-par2 2026-12-15T00:05:00Z; lease r-par2 2026-12-15T00:05:00Z
B=$(snap); RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-par2 --unsign --why w
ok "$rc|$(snap)" "1|$B" "T11: a spent parallel signature under a working lead reads held"; has "$err" 'reads held: lead working' "T11: … the held line"
RNOW=2026-12-15T03:00:00Z RN sign-ruling --task t-par2 --unsign --why w
ok "$rc|$(snap)" "1|$B" "T11: … three hours on it reads spent"; has "$err" 'signature is spent' "T11: … the spent line"
# p69-4: a Stage quiet's stamped pause holds nothing runs, so --unsign goes ahead under it as under his own pause
par r-parq t-parq; note t-parq gate-pending r-parq - 'owner: lead-q'; gates t-parq "$GOK"
RN sign-ruling --task t-parq --ruling "$RULING" --where "$HLD" --why 'his ruling'; ok "$rc" 0 "T11: r-parq's gate is signed"
fm r-parq paused '2026-12-15T00:05+00:00'; fm r-parq paused_for quiet
RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-parq --unsign --why 'he keeps it'
ok "$rc|$(st t-parq '[d.get("status"), "gates_signed" in d]')" "0|['gate-pending', False]" \
  "T11: --unsign under a Stage quiet's paused: goes ahead, the gate pending again"
# the Integration route
use v11c
par r-int t-int t-int-b
note t-int gate-pending r-int - 'owner: lead-i' 'pr: https://github.com/o/r/pull/9' 'ready: 2026-12-14T00:00+00:00' 'integrating: 2026-12-14T22:00+00:00'
gates t-int "$GOK"; sec t-int '## Integration log' '2026-12-14T23:00+00:00 set-aside path=integrator pr=9 anchor=- head=- base=- wait=- duration=- triggers=-'
note t-int-b gate-pending r-int - 'owner: lead-i'; gates t-int-b "$GOK"; lease r-int 2026-12-14T21:00:00Z; lead r-int 2026-12-14T21:00:00Z
RN sign-ruling --task t-int --ruling "$RULING" --where "$HLD" --why 'his ruling'
ok "$rc|$(st t-int '[d.get("status"), d.get("ready"), "integrating" in d, "gates_signed" in d]')" "0|['review', '2026-12-15T00:00+00:00', False, False]" \
  "T11: a gate stopped at Integration is signed back to review"
ok "$(python3 -c 'import json, sys; print([(d["kind"], d.get("by")) for d in map(json.loads, open(sys.argv[1])) if d["kind"] != "lead-entry"])' "$THREAD_EVENTS_DIR/r-int.jsonl")" \
  "[('gate-signed', 'stops-pass'), ('ready', None)]" "T11: … the Run record gains gate-signed by stops-pass, then ready"
ok "$(last stage)|$(last undo | cut -c1-31)" "integration|none: signed at Integration: [[" "T11: … its signed line reads stage integration, its undo none"
stops 2026-12-15T00:10:00Z; ok "$(k t-int-b held)" "lead working" "T11: the rest of r-int reads lead working"
B=$(snap); RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-int --unsign --why w
ok "$rc|$(snap)" "1|$B" "T11: --unsign on an Integration signature is refused"; has "$err" 'was signed at Integration (status review)' "T11: … by its route, before held"
lease r-int 2026-12-15T01:55:00Z; stops 2026-12-15T02:00:00Z; ok "$(k t-int-b held)" "None" "T11: … two hours on t-int-b is not held"
# his pause
use v11d
par r-pz t-pz t-pz2; for t in t-pz t-pz2; do note $t gate-pending r-pz - 'owner: lead-z'; gates $t "$GOK"; done
lease r-pz 2026-12-15T00:00:00Z; lead r-pz 2026-12-14T23:55:00Z
RNOW=2026-12-15T00:01:00Z RN sign-ruling --task t-pz --ruling "$RULING" --where "$HLD" --why 'his ruling'; ok "$rc" 0 "T11: r-pz's t-pz is signed"
for pz in catch-up drain hand-over; do
  case $pz in drain) fm r-pz pause_requested true; want='draining toward a pause';;
    catch-up) fm r-pz paused '2026-12-15T00:02+00:00'; fm r-pz paused_for catch-up; want='an Engine catch-up';;
    hand-over) fm r-pz paused '2026-12-15T00:02+00:00'; fm r-pz paused_for hand-over; want='a Lead hand-over';; esac
  B=$(snap); RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-pz --unsign --why w
  ok "$rc|$(snap)" "1|$B" "T11: --unsign under a $pz is refused"; has "$err" "$want" "T11: … its own line"
  fm r-pz paused; fm r-pz paused_for; fm r-pz pause_requested
done
fm r-pz paused '2026-12-15T00:02+00:00'
RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-pz --unsign --why 'he keeps it'
ok "$rc|$(st t-pz '[d.get("status"), "gates_signed" in d, d.get("owner")]')" "0|['gate-pending', False, 'lead-z']" \
  "T11: under his own pause it is undone, a fresh lease and a nine-minute-old line notwithstanding"
fm r-pz paused_for sign-off
RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-pz2 --ruling "$RULING" --where "$HLD" --why 'his ruling'; ok "$rc" 0 "T11: under a sign-off pause t-pz2 signs"
RNOW=2026-12-15T00:10:00Z RN sign-ruling --task t-pz2 --unsign --why 'he keeps it'; ok "$rc" 0 "T11: … and is undone under the same pause"

echo "== T12 keys and cuts"
use v12
LOG="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-01T01:00+00:00 Leg 1 set aside [[k-row]] (blocked): work elsewhere
- 2026-12-01T01:10+00:00 Leg 1 set aside [[k-two]] (blocked): work elsewhere
- 2026-12-01T02:00+00:00 Leg 1 closed: chain stuck: 2 set aside" chain c12 k-row k-two
for t in k-row k-two; do note $t blocked c12 -; diag $t "Set aside by Leg 1 of [[c12]]: work elsewhere: $t's tool lives in another repo" 2026-12-01T01:00+00:00; done
stops; KK=$(k k-row key); K2=$(k k-two key); B=$(snap)
for a in "--act his --pick a --what b --goal c --options d" "--begin --act rerouted --place p"; do
  RN stops-record $a --key 000000000000 --home k-row --why x; ok "$rc|$(snap)" "1|$B" "T12: $a with a key no stop carries is refused"
  RN stops-record $a --key "$KK" --home k-two --why x; ok "$rc|$(snap)" "1|$B" "T12: $a with a wrong home is refused"
done
RN stops-record --finish --key "$KK" --home k-row; ok "$rc|$(snap)" "1|$B" "T12: --finish with no line is refused"
for a in "--begin --act parked --overturn his" "--begin --act parked --finish" "--begin --act rerouted"; do
  RN stops-record $a --key "$KK" --home k-row --why x; ok "$rc|$(snap)" "2|$B" "T12: $a is usage (exit 2), nothing written"
done
RN stops-record --begin --act rerouted --key "$KK" --home k-row --why 'the tool lives in another repo' --place 'the tool repo'; ok "$rc" 0 "T12: --begin rerouted"
R defer --tasks k-row --rollout "$T/c12.md"; ok "$rc" 0 "T12: … its defer, then a cut"
stops; ok "$(s '[(u["home"], u["of"], u["stands"]) for u in d["unrecorded"]]')|$(s 'd["due"]')" "[('k-row', 'rerouted', False)]|2" \
  "T12: the cut is unrecorded, stands false, counted in due"
RN stops-record --finish --key "$KK" --home k-row; ok "$rc|$(last act)|$(last why)" "0|rerouted|the tool lives in another repo" "T12: --finish writes it, the reason typed at --begin"
stops; D0=$(s 'd["due"]')
RN stops-record --begin --act rerouted --key "$K2" --home k-two --why 'cut before its writer' --place 'the tool repo'; ok "$rc" 0 "T12: --begin rerouted with no writer"
stops; ok "$(s '[(u["home"], u["stands"]) for u in d["unrecorded"]]')|$(s 'd["due"]')" "[('k-two', True)]|$D0" "T12: … stands true, due unchanged"
B=$(snap); RN stops-record --finish --key "$K2" --home k-two; ok "$rc|$(snap)" "1|$B" "T12: … --finish exits 1, writes nothing"
# a cut --unsign and a cut --overturn his, on T11's undos
use v1
cut() {  # cut <home> <undoes>: drop the newest overturned closing line of <home>; print it
  python3 -c 'import json, sys
p, home, undoes = sys.argv[1:4]
ls = open(p).read().splitlines()
i = max(n for n, l in enumerate(ls) if (lambda d: d["act"] == "overturned" and d["home"] == home and d["undoes"] == undoes)(json.loads(l)))
print(ls.pop(i)); open(p, "w").write("\n".join(ls) + "\n")' "$THREAD_EVENTS_DIR/cleared.jsonl" "$1" "$2"
}
stops; D1=$(s 'd["due"]'); DROP=$(cut t-gate signed)
stops; ok "$(s '[(u["home"], u["of"], u["undoes"], u["stands"]) for u in d["unrecorded"]]')|$(( $(s 'd["due"]') - D1 ))" "[('t-gate', 'overturned', 'signed', False)]|1" \
  "T12: a cut --unsign is unrecorded, stands false, counted in due"
RN stops-record --finish --key "$KG" --home t-gate
ok "$rc|$(python3 -c 'import json, sys; a, b = json.loads(sys.argv[1]), json.loads(open(sys.argv[2]).read().splitlines()[-1]); [x.pop(k) for x in (a, b) for k in ("ts", "host")]; print(a == b)' "$DROP" "$THREAD_EVENTS_DIR/cleared.jsonl")" \
  "0|True" "T12: --finish writes the dropped line again, every field but ts"
B=$(snap); RN stops-record --finish --key "$KG" --home t-gate; ok "$rc|$(snap)" "0|$B" "T12: a second --finish is no change"
RN sign-ruling --task t-gate --unsign --why 'he keeps it'; ok "$rc|$out|$(snap)" "0|t-gate: unsigned [no-change]|$B" "T12: … and --unsign is no change"
DROP=$(cut t-odd his)
N0=$(lines); RN stops-record --overturn his --key "$KD" --home t-odd --why 'try it once more'
ok "$rc|$(( $(lines) - N0 ))|$(last act)|$(last undoes)" "0|1|overturned|his" "T12: a cut --overturn his, run again, writes exactly its closing line"
has "$out" '[no-change]' "T12: … and prints no change"
B=$(snap); RN stops-record --overturn his --key "$KD" --home t-odd --why 'try it once more'; ok "$rc|$(snap)" "0|$B" "T12: a third run writes nothing"

echo "== T13 the dash-row sources and home"
use v13
XFM='hold_until: {pr: o/r#7, merged: true}' par r-hold h-one; note h-one open r-hold -
par r-merge m-one; note m-one open r-merge - 'owner: lead-m'
printf '{"v":1,"ts":"2026-12-14T20:00:00.000Z","host":"h","rollout":"r-merge","task":"t-gone","kind":"hold-started","hold":"merge"}\n' >> "$THREAD_EVENTS_DIR/r-merge.jsonl"
XFM='paused: 2026-12-14T23:00+00:00\npaused_for: hand-over' par r-ho o-one; note o-one open r-ho - 'owner: lead-o'
stops
ok "$(s 'sorted((x["source"], x["task"] or "", x["home"], x["held"]) for x in d["stops"])')" \
  "[('hand-over', '', 'r-ho', None), ('hold', '', 'r-hold', None), ('hold', 't-gone', 'r-merge', None)]" \
  "T13: a hold_until, a merge hold whose task has no note and a hand-over, each with its home"
D0=$(s 'd["due"]'); KHO=$(k r-ho key); KM=$(k t-gone key); KHD=$(k r-hold key)
B=$(snap); RGH=$BADGH RN stops-record --act his --key "$KHD" --home r-hold --why x --pick a --what b --goal c --options d
ok "$rc|$(snap)" "1|$B" "T13: control: the hold_until mark is refused under a gh that fails, nothing written"
RN stops-record --act his --key "$KM" --home t-gone --why x --pick a --what b --goal c --options d; ok "$rc|$(snap)" "1|$B" "T13: --home t-gone is refused"
for kh in "$KHD r-hold" "$KM r-merge" "$KHO r-ho"; do set -- $kh
  RN stops-record --act his --key "$1" --home "$2" --why 'no rule fits' --pick 'Look at it' --what w --goal g --options o; ok "$rc" 0 "T13: --act his on $2"
done
needs; ok "$(q "$N" 'sorted((x["source"], x["owner"]) for x in d["items"])')" "[('hand-over', 'his'), ('hold', 'his'), ('hold', 'his')]" "T13: needs-you reads all three his"
stops; ok "$(( D0 - $(s 'd["due"]') ))" 3 "T13: due drops by three"

echo "== T14 a schedule run's writes place the owed line and the unbuilt wait (p72-4)"
use v14
stops; ok "$(s '[(o["home"], o["tasks"]) for o in d["owed"]]')|$(s '[(u["row"], u["on"]) for u in d["unbuilt"]]')" \
  "[('t-else', ['t-else', 't-else-dep'])]|[('t-wait', 'f-fix')]" "T14: the fixture holds one owed line and one unbuilt wait"
fm f-fix projects
stops; ok "$(s '[d["unbuilt"][0]["project"], d["unbuilt"][0]["why"]]')" "['no project', 'open']" \
  "T14: a wait whose on note names no project reads no project, its why open"
KU=$(s 'd["unbuilt"][0]["key"]')   # the wait's key (p72-10): its home is the row, t-wait
B=$(snap); RN stops-record --begin --act scheduled --key "$KU" --home t-wait --why 'S6: the wait'
ok "$rc|$(snap)" "1|$B" "T14: … so --begin --act scheduled is refused on it, nothing written"; has "$err" 'reads no project' "T14: … naming why"
fm f-fix projects '["[[Other]]"]'
# p83-1: a wait on a task he filed is never open to S6 (it schedules only a why of `open`): it waits until he picks it up
fm f-fix filed_by lachy; stops; ok "$(s 'd["unbuilt"][0]["why"]')" "you filed it, so it waits until you pick this project up" \
  "T14: a wait on a task he filed says so, not open"
B=$(snap); RN stops-record --begin --act scheduled --key "$KU" --home t-wait --why 'S6: the wait'
ok "$rc|$(snap)" "1|$B" "T14: … and its schedule run is refused, nothing written"
fm f-fix filed_by seat-audit; stops; ok "$(s 'd["unbuilt"][0]["why"]')" open "T14: … another filed_by value is no marker"
fm f-fix filed_by
stops; ok "$(s '[d["owed"][0]["project"], d["unbuilt"][0]["project"]]')" "['Demo', 'Other']" \
  "T14: the owed line reads its home's project, the wait its on note's"
ok "$(s '[d["owed"][0]["tried"], d["unbuilt"][0]["tried"], d["unbuilt"][0]["home"], d["unbuilt"][0]["named"]]')" \
  "[None, None, 't-wait', '2026-12-15T00:00:00.000Z']" "T14: neither item was tried, and T1's wait-on named the wait"
RN stops-record --begin --act scheduled --key "$KE" --home t-else --why 'S6: the rerouted export'
ok "$rc|$(q "$out" 'd["tasks"]')" "0|t-else,t-else-dep" "T14: --begin --act scheduled prints the owed line's tasks"
RN stops-record --begin --act scheduled --key "$KU" --home t-wait --why 'S6: the wait'
ok "$rc|$(q "$out" 'd["tasks"]')" "0|f-fix" "T14: … and the task the wait names"
stops; ok "$(s '[(u["home"], u["of"], u["stands"]) for u in d["unrecorded"]], d["due"], bool(d["owed"][0]["tried"] and d["unbuilt"][0]["tried"])')" \
  "([('t-else', 'scheduled', True), ('t-wait', 'scheduled', True)], 2, True)" "T14: both runs stand open, due, and both items read tried"
# answer 4's join: Demo's running rollout takes the owed tasks
par r-demo d-one; note d-one open r-demo -
R join --rollout "$T/r-demo.md" --tasks t-else,t-else-dep; ok "$rc" 0 "T14: join puts the owed tasks in Demo's running rollout"
ok "$(st t-else 'd.get("rollout")')|$(st t-else-dep 'd.get("rollout")')" '"[[r-demo]]"|"[[r-demo]]"' "T14: … each reads rollout: [[r-demo]]"
# answer 4's none: a new note for Other's wait, stamped to start
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nprojects: ["[[Other]]"]\n---\n\n## Queue\n\n1. [[f-fix]]\n' > "$T/r-other.md"
fm f-fix rollout '"[[r-other]]"'
R stamp-start --stops --rollout "$T/r-other.md"
ok "$rc|$out" "0|undo: remove start: unattended from [[r-other]] before the Stage starts it, or pause [[r-other]] once it runs; the Stops pass stamped it" \
  "T14: stamp-start --stops stamps the new note, its undo line naming the Stops pass"
ok "$(grep -c '^start: unattended$' "$T/r-other.md")" 1 "T14: … start: unattended in the note"
RN stops-record --finish --key "$KE" --home t-else
ok "$rc|$out" "0|t-else: scheduled (set-aside $KE) -> [[r-demo]] recorded [written]" "T14: --finish names the note the owed tasks joined"
RN stops-record --finish --key "$KU" --home t-wait
ok "$rc|$out" "0|t-wait: scheduled (task-wait $KU) -> [[r-other]] recorded [written]" "T14: … and the note written for the wait"
stops; ok "$(s '[d["owed"], d["unbuilt"], d["due"]]')" "[[], [], 0]" "T14: stops then lists neither, and due is unchanged"
cleared
ok "$(q "$C" '[(l["home"], l["placed"], l["did"]) for l in d["lines"] if l["act"] == "scheduled"]')" \
  "[('t-else', [{'rollout': 'r-demo', 'tasks': ['t-else', 't-else-dep']}], 'scheduled by the Stops pass: in [[r-demo]]: [[t-else]], [[t-else-dep]]'), ('t-wait', [{'rollout': 'r-other', 'tasks': ['f-fix']}], 'scheduled by the Stops pass: in [[r-other]]: [[f-fix]]; [[t-wait]] waits on it')]" \
  "T14: cleared prints one scheduled line per item, naming the note its run wrote"
ok "$(q "$C" '[l["undo"].startswith("none: take the start: unattended stamp off [[" + r + "]] before it starts, or pause it") for l, r in zip([l for l in d["lines"] if l["act"] == "scheduled"], ("r-demo", "r-other"))]')" \
  "[True, True]" "T14: … each undo a sentence naming that note, its stamp and its pause"
ok "$(entry t-else scheduled set-aside)$(entry t-wait scheduled task-wait)" 11 "T14: each home note holds its one scheduled entry"
for p in 'Demo t-else' 'Other t-wait'; do
  U stop-cards --project "${p% *}" --since 2026-12-14T00:00:00Z --now "$NOW" --gh-bin "$GH"
  ok "$(q "$out" '[l["task"] for l in d["cleared"] if l["act"] == "scheduled"]')" "['${p#* }']" "T14: ${p% *}'s orient lists its own scheduled line"
done
B=$(snap); RN stops-record --finish --key "$KE" --home t-else
ok "$rc|$out|$(snap)" "0|t-else: scheduled (set-aside $KE) [no-change]|$B" "T14: a second --finish is no change"

echo "== T15 rule 1 takes a task once (p72-4)"
use v15
N15=2026-12-16T00:00:00Z
fm t-else status blocked; fm t-else rollout '"[[c15]]"'
LOG="- 2026-12-15T10:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f
- 2026-12-15T11:00+00:00 Leg 1 set aside [[t-else]] (blocked): work elsewhere
- 2026-12-15T12:00+00:00 Leg 1 closed: chain stuck: 1 set aside" chain c15 t-else
python3 - "$T/t-else.md" <<'PY'
import sys
p = sys.argv[1]
t = open(p).read()
assert "the export lives in another repo" in t
open(p, "w").write(t.replace("the export lives in another repo", "the export moved to a third repo"))
PY
stops "$N15"; ok "$(s 'sorted(x["task"] for x in d["stops"])')" "['t-else']" "T15: stops lists t-else alone, set aside again"
K15=$(k t-else key); ok "$([ "$K15" != "$KE" ] && echo new)" new "T15: … under a new key"
ok "$(k t-else elsewhere)|$(k t-else rerouted)" "False|2026-12-15T00:00+00:00" \
  "T15: its home holds T1's rerouted entry, so it reads rerouted and not elsewhere"
B=$(snap); RNOW=$N15 RN stops-record --begin --act rerouted --key "$K15" --home t-else --why x --place '~/repos/export'
ok "$rc|$(snap)" "1|$B" "T15: --begin --act rerouted is refused, nothing written"; has "$err" 'rule 1 takes a task once' "T15: … naming why"
RNOW=$N15 RN stops-record --act his --key "$K15" --home t-else --why 'the place it was given did not take' \
  --pick 'Leave it set aside: its work needs a place no reroute found' --what w --goal g --options o; H=$rc
needs "$N15"; ok "$H|$(owner t-else | command cut -c1-7)" "0|('his'," "T15: rule 5 marks it his"
RNOW=$N15 RN stops-record --overturn his --key "$K15" --home t-else --why 'reroute it to the export repo'; ok "$rc" 0 "T15: he overturns the mark"
stops "$N15"; ok "$(q "$S" "next([x['last']['act'], x['last']['undoes'], x['elsewhere']] for x in d['stops'] if x['task'] == 't-else')")" \
  "['overturned', 'his', False]" "T15: … its last reads his overturn of a his mark; elsewhere still reads false"
RNOW=$N15 RN stops-record --begin --act rerouted --key "$K15" --home t-else --why 'his words: reroute it' --place '~/repos/export'
ok "$rc|$(q "$out" 'd["tasks"]')" "0|t-else" "T15: on his words --begin --act rerouted passes once more"
R defer --tasks t-else --rollout "$T/c15.md"; ok "$rc" 0 "T15: … its defer"
RNOW=$N15 RN stops-record --finish --key "$K15" --home t-else; ok "$rc|$out" "0|t-else: rerouted (set-aside $K15) recorded [written]" "T15: … its --finish"
stops "$N15"; ok "$(s "[o['tasks'] for o in d['owed'] if o['key'] == '$K15']")" "[['t-else']]" "T15: a second owed line holds t-else"

echo "== T16 the parallel defer (p72-5)"
use v16
XFM='parallel_ceiling: 2' par r-par t-stuck t-dep t-keep
printf '\n## File-sets\n\n- t-stuck: a.py\n- t-dep: b.py\n- t-keep: c.py\n' >> "$T/r-par.md"
note t-stuck blocked r-par 'Fix the export' 'pr: https://github.com/o/r/pull/7'
diag t-stuck 'work elsewhere: the export lives in another repo' 2026-12-14T01:00+00:00
sec t-stuck '## Needs you' 'Which repo holds the export?'
note t-dep open r-par 'Use the export' 'depends-on: ["[[t-stuck]]"]'
note t-keep open r-par 'Keep it'
stops
ok "$(k t-stuck elsewhere)|$(k t-stuck dependants)" "True|[{'slug': 't-dep', 'state': 'queued', 'owner': None}]" \
  "T16: a parallel work-elsewhere set-aside reads elsewhere, its dependants naming t-dep"
ok "$(python3 - "$UR" "$T" <<'PY' 2>&1
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("ur", sys.argv[1]); ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
rr = ur.load_rr(); T = Path(sys.argv[2]); walk = rr._walk_of(T)
i = ur.needs_you_item("blocked", "set-aside", "r-par", "Demo", "t-stuck", "work elsewhere", "act", owner="system", why="It waits.")
print([d["slug"] for d in ur.stop_card(rr, T, walk, [i])["stop"]["dependants"]])
PY
)" "['t-dep']" "T16: … and its stop card's stop.dependants names t-dep (orient's Defer takes it along)"
K16=$(k t-stuck key)
RN stops-record --begin --act rerouted --key "$K16" --home t-stuck --why 'its work lives in another repo' --place '~/repos/export'
B=$out; ok "$rc|$(q "$B" '[d["tasks"], d["rollout"].endswith("/r-par.md")]')" "0|['t-stuck,t-dep', True]" \
  "T16: --begin rerouted on a parallel set-aside prints its closure"
REPO="$TMP/repo16"; git init -q -b main "$REPO"; git -C "$REPO" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
git -C "$REPO" worktree add -q -b t-stuck "$REPO/.claude/worktrees/t-stuck" 2>/dev/null
GHLOG="$TMP/gh16.log"; LGH="$TMP/gh16"
printf '#!/bin/sh\necho "$*" >> %s\ncase "$1 $2" in "pr view") echo %s;; esac\nexit 0\n' "$GHLOG" \
  "'{\"state\":\"OPEN\",\"baseRefName\":\"main\",\"url\":\"https://github.com/o/r/pull/7\"}'" > "$LGH"; chmod +x "$LGH"
R defer --closure --tasks "$(q "$B" 'd["tasks"]')" --rollout "$(q "$B" 'd["rollout"]')" --repo "$REPO" --gh-bin "$LGH" --now "$NOW"
ok "$rc" 0 "T16: defer --closure takes the closure out"
RN stops-record --finish --key "$K16" --home t-stuck; ok "$rc|$out" "0|t-stuck: rerouted (set-aside $K16) recorded [written]" "T16: --finish closes it"
ok "$(st t-stuck '[d.get("status"), d.get("rollout")]')|$(st t-dep '[d.get("status"), d.get("rollout")]')" \
  "['open', None]|['open', None]" "T16: both notes read open, in no rollout"
ok "$(grep -cE '^([0-9]+\. \[\[t-(stuck|dep)\]\]|- t-(stuck|dep): )' "$T/r-par.md")|$(grep -cE '^([0-9]+\. \[\[t-keep\]\]|- t-keep: c\.py)$' "$T/r-par.md")" \
  "0|2" "T16: r-par's Queue and File-sets hold no line of either, t-keep's both stay"
ok "$(grep -c '^- 2026-12-15T00:00+00:00 defer: \[\[t-stuck\]\] left the queue with its closure: \[\[t-dep\]\]$' "$T/r-par.md")" 1 \
  "T16: … and its Notes line names the closure"
ok "$([ -e "$REPO/.claude/worktrees/t-stuck" ] && echo kept || echo removed)|$(grep -c '^pr close https://github.com/o/r/pull/7 --delete-branch --comment ' "$GHLOG")" \
  "removed|1" "T16: t-stuck's tree is removed and its PR closed with --delete-branch"
cleared; ok "$(q "$C" '[(l["act"], l["thenTasks"]) for l in d["lines"]]')" "[('rerouted', ['t-stuck', 't-dep'])]" \
  "T16: Cleared for you holds one rerouted line, its thenTasks both"
has "$(q "$C" 'd["lines"][0]["did"]')" "(not scheduled here); each task's tree removed and any open PR closed with its branch deleted, which the undo does not reopen; the place it needs: ~/repos/export" \
  "T16: … its did names the retire block, which the undo does not reopen"
stops; ok "$(s '[o["tasks"] for o in d["owed"]]')" "[['t-stuck', 't-dep']]" "T16: owed lists both"
B=$(snap); R defer --closure --tasks t-stuck,t-dep --rollout "$T/r-par.md" --repo "$REPO" --gh-bin "$LGH" --now "$NOW"
ok "$rc|$(snap)" "0|$B" "T16: a second defer --closure changes nothing"; has "$out" 't-stuck: in no rollout already [no-change]' "T16: … naming why"
# rule 4: an obsolete row with no dependant and a gate park through defer --closure; a row with a dependant is refused
XFM='parallel_ceiling: 2' par r-p4 o-old g-par o-row o-dep p-keep
printf '\n## File-sets\n\n- o-old: d.py\n- g-par: e.py\n- p-keep: f.py\n' >> "$T/r-p4.md"
for t in o-old o-row; do note "$t" blocked r-p4 'Old work'; diag "$t" 'obsolete: landed another way' 2026-12-14T01:00+00:00
  sec "$t" '## Needs you' 'Is it still wanted?'; done
note o-dep open r-p4 'Uses the old work' 'depends-on: ["[[o-row]]"]'
note g-par gate-pending r-p4 'Clean the branches'; gates g-par "$GOK"
note p-keep open r-p4 'Keep it'
stops; ok "$(k o-old dependants)|$(k g-par dependants)|$(k o-row dependants)" \
  "[]|[]|[{'slug': 'o-dep', 'state': 'queued', 'owner': None}]" "T16: the rule-4 rows' dependants"
K4O=$(k o-old key); K4G=$(k g-par key); K4R=$(k o-row key)
for kt in "$K4O o-old" "$K4G g-par"; do set -- $kt
  RN stops-record --begin --act parked --key "$1" --home "$2" --why 'it landed another way'
  ok "$rc|$(q "$out" 'd["tasks"]')" "0|$2" "T16: --begin parked on $2 prints it alone"
  R defer --closure --tasks "$2" --rollout "$T/r-p4.md" --gh-bin "$GH" --now "$NOW"; ok "$rc" 0 "T16: defer --closure takes $2 out"
  RN stops-record --finish --key "$1" --home "$2"; ok "$rc" 0 "T16: --finish parks $2"
done
ok "$(st o-old '[d.get("status"), d.get("parked-by"), d.get("rollout")]')|$(st g-par '[d.get("status"), d.get("parked-by"), d.get("rollout")]')" \
  "['parked', 'stops-pass 2026-12-15', None]|['parked', 'stops-pass 2026-12-15', None]" "T16: both read parked-by: stops-pass"
ok "$(grep -cE '^([0-9]+\. \[\[(o-old|g-par)\]\]|- (o-old|g-par): )' "$T/r-p4.md")|$(grep -c '^## Gated inputs (awaiting sign-off)$' "$T/g-par.md")" \
  "0|1" "T16: … their rows gone, the gate's Gated inputs kept"
B=$(snap); RN stops-record --begin --act parked --key "$K4R" --home o-row --why 'it landed another way'
ok "$rc|$(snap)" "1|$B" "T16: --begin parked on a row with a dependant is refused, nothing written"
has "$err" 'a row with dependants is never parked' "T16: … naming why"
ok "$(python3 - "$RR" "$T" "$K4R" "$GH" <<'PY' 2>&1
import importlib.util, sys
from datetime import datetime, timezone
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr16", sys.argv[1]); rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
T, key, now = Path(sys.argv[2]), sys.argv[3], datetime(2026, 12, 15, tzinfo=timezone.utc)
R = rr._StopsRead(T, now, sys.argv[4])
print(rr._stops_refuse(R, R.find(key, "o-row"), "rerouted", "begin", key, "o-row"))
def boom(*_a, **_k):
    raise ValueError("unreadable")
rr._parallel_dependants = boom
R = rr._StopsRead(T, now, sys.argv[4])
s = R.find(key, "o-row")
print("dependants" in s, sum("[[o-row]]: its dependants in [[r-p4]] cannot be read" in w for w in R.warns))
for act in ("rerouted", "parked"):
    try:
        rr._stops_refuse(R, s, act, "begin", key, "o-row")
    except rr._StopsRefused as e:
        print(e)
PY
)" "None
False 1
[[o-row]]: its dependants did not read, and a parallel defer takes its closure: mark it his
[[o-row]]: its dependants did not read, and a parallel defer takes its closure: mark it his" \
  "T16: a stop whose dependants did not read (one WARN) is refused rerouted and parked; read, it passes"
echo "== T17 the parallel wait (p72-5)"
use v17
# aside <slug> <rollout> <title> <reason> [frontmatter line]...: a set-aside at run that needs-you lists (its question)
aside() { local s=$1 ro=$2 h=$3 w=$4; shift 4; note "$s" blocked "$ro" "$h" "$@"; diag "$s" "Set aside: $w" 2026-12-14T01:00+00:00
  sec "$s" '## Needs you' 'Which way?'; }
XFM='parallel_ceiling: 2' par r-solo t-solo t-solo-done
aside t-solo r-solo 'Solo' 'it needs the fix first'; note t-solo-done done r-solo 'Done one' 'merged: 2026-12-10T00:00+00:00'
XFM='parallel_ceiling: 2' par r-par t-wait t-other t-done
aside t-wait r-par 'Wait' 'it needs the fix first' 'owner: lead-p'; aside t-other r-par 'Other' 'something odd'
note t-done done r-par 'Done' 'merged: 2026-12-10T00:00+00:00'
note f-fix open - 'The fix'
# (a) refused: r-solo's only unlanded row
B=$(snap); L r-solo wait-on --task t-solo --waits-on f-fix --why 'it needs the fix first'
ok "$rc|$(snap)" "1|$B" "T17: a wait on r-solo's only unlanded row is refused, nothing written"
has "$err" 'a wait would leave [[r-solo]] only waiting' "T17: … naming the only-waiting refusal"
R next --rollout "$T/r-solo.md" --dry-run; ok "$(q "$out" '[d["halt"], [x["slug"] for x in d["setAside"]]]')" "['stuck', ['t-solo']]" \
  "T17: … r-solo reads stuck with t-solo set aside, never a silent halt"
stops; ok "$(s '[x["task"] for x in d["stops"] if x["task"] == "t-solo"]')" "['t-solo']" "T17: … and stops still lists t-solo"
RN stops-record --act his --key "$(k t-solo key)" --home t-solo --why 'a wait would leave its rollout only waiting' \
  --pick 'Leave it set aside: it waits on [[f-fix]], and nothing else of r-solo runs' --what w --goal g --options o; H=$rc
needs; ok "$H|$(owner t-solo | command cut -c1-7)" "0|('his'," "T17: rule 5 marks it his"
# (b) taken: r-par keeps t-other on needs-you
RP=$(shasum "$T/r-par.md")
L r-par wait-on --task t-wait --waits-on f-fix --why 'it needs the fix first'; ok "$rc" 0 "T17: the wait on r-par's t-wait is taken"
ok "$(shasum "$T/r-par.md")" "$RP" "T17: … r-par's note is byte-identical"
ok "$(st t-wait '[d.get("status"), d.get("rollout"), "owner" in d]')|$(grep -c '^ *- "\[\[f-fix\]\]"$' "$T/t-wait.md")" \
  "['open', '\"[[r-par]]\"', False]|1" "T17: … t-wait reads open, blocked-by f-fix, its rollout kept and no owner"
ok "$(grep -c '^Named by the Stops pass: it needs the fix first$' "$T/t-wait.md")|$(grep -c '^Waits on \[\[f-fix\]\]$' "$T/t-wait.md")|$(entry t-wait waits set-aside)" \
  "1|1|1" "T17: … its run names the pass and the wait, its Stops pass entry written"
R next --rollout "$T/r-par.md" --dry-run
ok "$(q "$out" '[d["halt"], [x["slug"] for x in d["setAside"]], d["hold"]]')" \
  "['stuck', ['t-other'], [{'slug': 't-wait', 'reason': 'depends on [[f-fix]] (open)'}]]" "T17: next reads t-other set aside and t-wait held on f-fix"
stops; ok "$(s '[(u["rollout"], u["row"], u["on"], u["why"]) for u in d["unbuilt"]]')" "[('r-par', 't-wait', 'f-fix', 'open')]" \
  "T17: unbuilt[] holds the parallel wait"
R status --rollout "$T/r-par.md"
ok "$(q "$out" '[(t["queueState"], t["waitingOn"]) for t in d["tasks"] if t["slug"] == "t-wait"]')" "[('queued', ['depends on [[f-fix]] (open)'])]" \
  "T17: status reads t-wait queued, waiting on f-fix"
U17=$(python3 -c 'import json, sys
print(next(d["undo"] for d in reversed([json.loads(l) for l in open(sys.argv[1]) if l.strip()]) if d.get("act") == "waits"))' "$THREAD_EVENTS_DIR/cleared.jsonl")
has "$U17" "wait-on --rollout $T/r-par.md --task t-wait --withdraw" "T17: the waits undo is wait-on --withdraw on r-par"
# the defer side of the rule: parking t-other, all that keeps t-wait's wait in his sight, is refused at --begin (rule 5)
stops; B=$(snap); RN stops-record --begin --act parked --key "$(k t-other key)" --home t-other --why 'it is obsolete'
ok "$rc|$(snap)" "1|$B" "T17: --begin parked on t-other, r-par's last item on needs-you beside t-wait's wait, is refused"
has "$err" '[[t-wait]] waits on work the Stops pass named, and this defer would leave [[r-par]] only waiting' "T17: … naming the wait it would strand"
# (c) the residual (Decided for you 6): t-other done, r-par halts with nothing set aside and leaves needs-you
fm t-other status done
R next --rollout "$T/r-par.md" --dry-run; ok "$(q "$out" '[d["halt"], d["setAside"]]')" "['stuck', []]" "T17: the residual halt reads stuck, 0 set aside"
needs; ok "$(q "$N" '[x["task"] for x in d["items"] if x["rollout"] == "r-par"]')" "[]" "T17: … and needs-you lists nothing of r-par"
# … and stamped to start (p72-11), `waiting` lists it in `leads` once f-fix lands (in a copy, so v17 stays as it is)
cp -R "$TMP/v17" "$TMP/v17c"; cp -R "$TMP/v17-events" "$TMP/v17c-events"; use v17c
mkdir -p "$TMP/r17c"; printf '\nProject root: `%s`\n' "$TMP/r17c" >> "$T/r-par.md"; fm r-par start unattended
RUNREC="$root/skills/_shared/scripts/run_record.py"
python3 "$RUNREC" emit --rollout r-par --kind lead-entry --ts 2026-12-14T20:00:00Z --json '{"by": "stage", "session": "s-p"}'
python3 "$RUNREC" emit --rollout r-par --kind stopped --ts 2026-12-14T21:00:00Z \
  --json '{"cause": "halt", "inferred": false, "calls": [], "reason": "nothing can start: 0 set aside"}'
U waiting --now "$NOW"; ok "$rc|$(q "$out" 'd["leads"]')" "0|[]" "T17: stamped to start, the halted r-par is no leads row while f-fix is open"
fm f-fix status done
U waiting --now "$NOW"; ok "$rc|$(q "$out" '[(r["slug"], r["prompt"]) for r in d["leads"]]')" "0|[('r-par', '/thread:execute [[r-par]]')]" \
  "T17: … and once f-fix is done, waiting lists it in leads"
use v17
# his --withdraw: t-wait back to blocked, marked his
FIX=$(shasum "$T/f-fix.md"); N0=$(lines); undo t-wait waits 'set it aside instead' --vault "$V" --session s9
ok "$rc|$(( $(lines) - N0 ))|$(st t-wait 'd.get("status")')|$(grep -c '^ *- "\[\[f-fix\]\]"$' "$T/t-wait.md")|$(shasum "$T/f-fix.md")|$(entry t-wait his set-aside)" \
  "0|2|blocked|0|$FIX|1" "T17: --withdraw sets t-wait aside again, f-fix gone from blocked-by, his entry written"
needs; ok "$(owner t-wait | command cut -c1-7)" "('his'," "T17: … needs-you reads it his"
# --withdraw under a lead's claim: the lead claims t-wr (f-fix landed) between the withdraw's read and its save
XFM='parallel_ceiling: 2' par r-wr t-wr t-wr-keep
aside t-wr r-wr 'Wr' 'it needs the fix first'; aside t-wr-keep r-wr 'Keep' 'something odd'
L r-wr wait-on --task t-wr --waits-on f-fix --why 'it needs the fix first'
ok "$rc|$(python3 - "$LEG" "$T" "$V" "$NOW" "$GH" <<'PY' 2>&1
import contextlib, importlib.util, io, sys
leg_py, T, V, now, gh = sys.argv[1:6]
spec = importlib.util.spec_from_file_location("leg17", leg_py); leg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(leg)
save = leg.save
def lead_claims(ctx, note):
    text = open(note.path).read()
    open(note.path, "w").write(text.replace("\nstatus: open\n", "\nstatus: in_progress\n", 1))
    return save(ctx, note)
leg.save = lead_claims
err = io.StringIO()
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(err):
    rc = leg.main(["wait-on", "--rollout", f"{T}/r-wr.md", "--task", "t-wr", "--withdraw", "--why", "set it aside",
                   "--tasks-dir", T, "--vault", V, "--now", now, "--session", "s9", "--gh-bin", gh])
print(rc, "[[t-wr]] reads status in_progress now" in err.getvalue())
PY
)|$(st t-wr 'd.get("status")')|$(grep -c '^ *- "\[\[f-fix\]\]"$' "$T/t-wr.md")" "0|1 True|in_progress|1" \
  "T17: a --withdraw whose task a lead claimed before its save is refused, the claim and the wait standing"
# --title: the follow-up takes the rollout's projects
XFM='parallel_ceiling: 2' par r-ti t-ti t-ti-keep; fm r-ti projects '["[[Other]]"]'
aside t-ti r-ti 'Title' 'it needs an export first'; aside t-ti-keep r-ti 'Keep' 'something odd'
L r-ti wait-on --task t-ti --title 'Build the export' --why 'it needs an export first'; ok "$rc" 0 "T17: --title files the follow-up"
FU=$(q "$out" 'd["filed"]'); ok "$(st "$FU" 'd.get("projects")')|$(grep -c "^ *- \"\[\[$FU\]\]\"\$" "$T/t-ti.md")" '["[[Other]]"]|1' \
  "T17: … its projects: r-ti's, and t-ti waits on it"
# refusals, each with nothing written
XFM='parallel_ceiling: 2' par r-ref x-pr x-rev x-int x-keep
aside x-pr r-ref 'PR' 'it needs the fix first' 'pr: https://github.com/o/r/pull/9'
note x-rev review-blocked r-ref 'Rev'; note x-int blocked r-ref 'Int'; diag x-int 'integration: the merge did not take' 2026-12-14T01:00+00:00
aside x-keep r-ref 'Keep' 'something odd'
XFM='parallel_ceiling: 2' par r-lw x-run x-lw; note x-run in_progress r-lw - 'owner: lead-r'; aside x-lw r-lw 'Lw' 'it needs the fix first'
B=$(snap)
refused T17 <<'ROWS'
1|its PR stands|L r-ref wait-on --task x-pr --waits-on f-fix --why x
1|it is review-blocked|L r-ref wait-on --task x-rev --waits-on f-fix --why x
1|it is at Integration|L r-ref wait-on --task x-int --waits-on f-fix --why x
1|not a task linked to [[r-ref]]|L r-ref wait-on --task f-fix --waits-on t-wait --why x
1|--broken and --not-taken are a chain's forms|L r-ref wait-on --task x-keep --broken --why x
1|--broken and --not-taken are a chain's forms|L r-ref wait-on --task x-keep --not-taken --why x
1|lead working|L r-lw wait-on --task x-lw --waits-on f-fix --why x
ROWS
echo "== T18 defer --closure's refusals, the probe and the journal (p72-5)"
use v18
LOG="- 2026-12-14T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from /f" chain c18 s-row
note s-row blocked c18 'Serial row'; diag s-row 'Set aside by Leg 1 of [[c18]]: obsolete' 2026-12-14T01:00+00:00
XFM='parallel_ceiling: 2' par r18 u-a u-b u-c; printf '\n## File-sets\n\n- u-a: a.py\n- u-b: b.py\n' >> "$T/r18.md"
note u-a blocked r18 'A'; note u-b open r18 'B' 'depends-on: ["[[u-a]]"]'; note u-c open r18 'C'
XFM='parallel_ceiling: 2' par r18b v-a v-b; note v-a blocked r18b 'A'; note v-b in_progress r18b 'B' 'depends-on: ["[[v-a]]"]' 'owner: lead-v'
XFM='parallel_ceiling: 2' par r18c w-a; note w-a blocked r18c 'A' 'pr: https://github.com/o/r/pull/8'
MGH="$TMP/gh18"; printf '#!/bin/sh\ncase "$1 $2" in "pr view") echo %s;; "repo view") echo main;; esac\nexit 0\n' \
  "'{\"state\":\"MERGED\",\"baseRefName\":\"main\",\"url\":\"https://github.com/o/r/pull/8\"}'" > "$MGH"; chmod +x "$MGH"
B=$(snap)
refused T18 <<'ROWS'
1|is a serial chain|R defer --closure --tasks s-row --rollout "$T/c18.md"
1|[[u-b]] depends on what --tasks names|R defer --closure --tasks u-a --rollout "$T/r18.md"
3|[[v-b]] is running|R defer --closure --tasks v-a,v-b --rollout "$T/r18b.md"
1|merged into main: run `resume`|R defer --closure --tasks w-a --rollout "$T/r18c.md" --gh-bin "$MGH"
ROWS
# a rollout note that will not save once the retire block has run (T16's stub: an OPEN PR): never `nothing written`
XFM='parallel_ceiling: 2' par r18s y-a y-b; note y-a blocked r18s 'A' 'pr: https://github.com/o/r/pull/7'; note y-b open r18s 'B'
: > "$GHLOG"; chmod 444 "$T/r18s.md"; RGH="$LGH" RN defer --closure --tasks y-a --rollout "$T/r18s.md"; chmod 644 "$T/r18s.md"
ok "$rc|$(grep -c '^pr close ' "$GHLOG")|$(grep -c 'nothing written' "$TMP/err")" "1|1|0" \
  "T18: a rollout note that will not save exits 1 with the PR closed already, never saying nothing was written"
has "$err" 'a re-run finishes' "T18: … in the words orient § 3.7 re-runs it on"
RGH="$LGH" RN defer --closure --tasks y-a --rollout "$T/r18s.md"
ok "$rc|$(grep -c '^[0-9]*\. \[\[y-a\]\]' "$T/r18s.md")|$(st y-a '[d.get("status"), d.get("rollout")]')" "0|0|['open', None]" \
  "T18: … and the same command, once the note saves, finishes the defer"
R defer --tasks u-a,u-b --rollout "$T/r18.md"
ok "$rc|$(grep -cE '^([0-9]+\. \[\[u-(a|b)\]\]|- u-(a|b): )' "$T/r18.md")" "0|4" "T18: a plain defer on a parallel note leaves its rows"
# the probe: a parallel note stamped with a snapshot from before p72-5 takes no rerouted; with the probe text it does
SNAP18="$TMP/snap18"; mkdir -p "$SNAP18/skills/_shared/scripts"; printf '# an older engine\n' > "$SNAP18/skills/_shared/scripts/unfinished-rollout.py"
XFM="parallel_ceiling: 2\nengine_snapshot: $SNAP18" par r18p p-a p-b; note p-b open r18p 'B'
note p-a blocked r18p 'A'; diag p-a 'work elsewhere: it lives in another repo' 2026-12-14T01:00+00:00; sec p-a '## Needs you' 'Which repo?'
stops; KP=$(k p-a key)
B=$(snap); RN stops-record --begin --act rerouted --key "$KP" --home p-a --why x --place '~/repos/export'
ok "$rc|$(snap)" "1|$B" "T18: --begin rerouted under a snapshot from before p72-5 is refused, nothing written"
has "$err" "its engine snapshot $SNAP18 is from before p72-5, whose \`defer\` takes no --closure" "T18: … naming p72-5"
printf 'def parallel_extras(\n' >> "$SNAP18/skills/_shared/scripts/unfinished-rollout.py"
RN stops-record --begin --act rerouted --key "$KP" --home p-a --why x --place '~/repos/export'
ok "$rc|$(q "$out" 'd["tasks"]')" "0|p-a" "T18: … with the probe text it passes"
# the journal: a lead's Notes line written between defer --closure's read and its save stands beside the drops
XFM='parallel_ceiling: 2' par r18j j-a j-b; printf '\n## File-sets\n\n- j-a: a.py\n- j-b: b.py\n\n## Notes\n\n- 2026-12-14T00:00+00:00 lead: began\n' >> "$T/r18j.md"
note j-a blocked r18j 'A'; note j-b open r18j 'B'
ok "$(python3 - "$RR" "$T" <<'PY' 2>&1
import contextlib, importlib.util, io, sys
spec = importlib.util.spec_from_file_location("rr18", sys.argv[1]); rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
drop = rr._drop_rollout_rows
def lead_writes(note, members):
    with open(note.path, "a") as f:
        f.write("- 2026-12-14T23:00+00:00 lead: a line of its own\n")
    return drop(note, members)
rr._drop_rollout_rows = lead_writes
sys.argv = ["reconcile-rollout.py", "defer", "--closure", "--tasks", "j-a", "--rollout", f"{sys.argv[2]}/r18j.md",
            "--tasks-dir", sys.argv[2], "--now", "2026-12-15T00:00:00Z"]
with contextlib.redirect_stdout(io.StringIO()):
    rc = rr.main()
print(rc)
PY
)" 0 "T18: defer --closure under a lead's concurrent write"
ok "$(grep -cE '^- 2026-12-14T23:00\+00:00 lead: a line of its own$|^- 2026-12-15T00:00\+00:00 defer: \[\[j-a\]\] left the queue$' "$T/r18j.md")|$(grep -cE '^([0-9]+\. \[\[j-a\]\]|- j-a: )' "$T/r18j.md")|$(grep -cE '^([0-9]+\. \[\[j-b\]\]|- j-b: b\.py)$' "$T/r18j.md")" \
  "2|0|2" "T18: … the lead's line and the defer's both stand, j-a's rows dropped, j-b's kept"
# j-a joins r18j again and is deferred again a day on: a row dropped is a new defer, so it gets a Notes line of its own
python3 -c 'import sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(t.replace("2. [[j-b]]\n", "2. [[j-b]]\n3. [[j-a]]\n", 1))' "$T/r18j.md"
fm j-a rollout '"[[r18j]]"'; fm j-a status blocked
R defer --closure --tasks j-a --rollout "$T/r18j.md" --now 2026-12-16T00:00:00Z
ok "$rc|$(grep -c 'defer: \[\[j-a\]\] left the queue$' "$T/r18j.md")" "0|2" "T18: a task that joined again and is deferred again gets a second Notes line"

echo "== T19 a schedule run's record off the plain path (p72-10)"
use v19
stops; KU=$(s 'd["unbuilt"][0]["key"]')
begin() { RN stops-record --begin --act scheduled --key "$1" --home "$2" --why "${3:-S6}"; }
# (a) the run placed one task of two
begin "$KE" t-else; ok "$rc" 0 "T19: the owed line's run begins"
par r19 t-else; fm t-else rollout '"[[r19]]"'
RN stops-record --finish --key "$KE" --home t-else; ok "$rc" 0 "T19: a run that placed one task of two is recorded"
cleared; ok "$(q "$C" '[l["did"] for l in d["lines"] if l["act"] == "scheduled"]')" \
  "[\"scheduled by the Stops pass: in [[r19]]: [[t-else]]; not placed: [[t-else-dep]], left for its project's next orient\"]" \
  "T19: … its did naming the task it did not place"
stops; ok "$(s '[(o["tasks"], bool(o["tried"])) for o in d["owed"]], d["due"]')" "([(['t-else-dep'], True)], 0)" "T19: … which stays owed, tried, never due"
# (b) the run placed nothing, or was cut: due until a pass closes it left
begin "$KU" t-wait; ok "$rc" 0 "T19: the wait's run begins"
B=$(snap); RN stops-record --finish --key "$KU" --home t-wait; ok "$rc|$(snap)" "1|$B" "T19: --finish on a run that placed nothing is refused"
stops; ok "$(s '[(u["home"], u["stands"]) for u in d["unrecorded"]], d["due"]')" "([('t-wait', True)], 1)" "T19: … a cut one is due though it stands"
RN stops-record --act left --key "$KU" --home t-wait --refused 'its schedule run was cut: it placed no task'
stops; ok "$rc|$(s 'd["unrecorded"], d["due"], bool(d["unbuilt"][0]["tried"])')" "0|([], 0, True)" "T19: … left --refused closes it, the wait still tried"
# (c) what --begin refuses: an item tried, a wait no pass named, one whose task is not open, a key nothing carries
note t-own open r19 - 'blocked-by: ["[[f-own]]"]'; note f-own open - 'His own dependency'
stops; KO=$(s 'next(u["key"] for u in d["unbuilt"] if u["row"] == "t-own")')
B=$(snap)
refused T19 <<EOF19
1|its one schedule run was begun at|begin $KE t-else
1|its one schedule run was begun at|begin $KU t-wait
1|no Stops pass named that wait|begin $KO t-own
1|no owed task or unbuilt wait carries key|begin 000000000000 t-wait
2|scheduled goes with --begin|RN stops-record --act scheduled --key $KU --home t-wait --why x
EOF19
# (d) the wait named again (its line written after the run) takes one more run, but only while its task is open
AGAIN=$(grep '"act":"waits"' "$THREAD_EVENTS_DIR/cleared.jsonl" | tail -1); printf '%s\n' "$AGAIN" >> "$THREAD_EVENTS_DIR/cleared.jsonl"
stops; ok "$(s '[u["tried"] for u in d["unbuilt"] if u["row"] == "t-wait"]')" "[None]" "T19: a wait named again reads tried null"
fm f-fix status blocked; B=$(snap)
refused T19 <<EOF19
1|not open: the wait is only reported|begin $KU t-wait
EOF19
par r-old f-fix; fm r-old status done; mv "$T/r-old.md" "$T/Archive/Rollouts/"; fm f-fix rollout '"[[r-old]]"'   # a stale link
fm f-fix status open; begin "$KU" t-wait; ok "$rc" 0 "T19: … and its run begins once more"
# … as does an owed line whose first run was recorded, made again a day on: its second run has an entry of its own
AGAIN=$(grep '"act":"rerouted"' "$THREAD_EVENTS_DIR/cleared.jsonl" | grep "$KE"); printf '%s\n' "$AGAIN" >> "$THREAD_EVENTS_DIR/cleared.jsonl"
fm t-else rollout; RNOW=2026-12-16T00:00:00Z begin "$KE" t-else; ok "$rc" 0 "T19: an owed line made again takes a second run"
par r19b t-else t-else-dep; fm t-else rollout '"[[r19b]]"'; fm t-else-dep rollout '"[[r19b]]"'
RNOW=2026-12-16T00:00:00Z RN stops-record --finish --key "$KE" --home t-else
ok "$rc|$(entry t-else scheduled set-aside)" "0|2" "T19: … and its --finish writes the note's second scheduled entry"
# (e) the wait's second run, cut after it placed f-fix: its rollout landed f-fix and was filed before the next pass. A task
# that landed with only the link --begin found (r-old's) was never the run's
fm f-fix status done; B=$(snap); RN stops-record --finish --key "$KU" --home t-wait
ok "$rc|$(snap)" "1|$B" "T19: a task that landed with the closed rollout's link --begin found on it was not placed"
par r20 f-fix; fm f-fix rollout '"[[r20]]"'; fm r20 status done; mv "$T/r20.md" "$T/Archive/Rollouts/"
stops; ok "$(s '[(u["home"], u["stands"]) for u in d["unrecorded"]], d["due"]')" "([('t-wait', False)], 1)" \
  "T19: a cut run whose task has landed in a rollout since closed and archived no longer stands"
RN stops-record --finish --key "$KU" --home t-wait
ok "$rc|$out" "0|t-wait: scheduled (task-wait $KU) -> [[r20]] recorded [written]" "T19: … and --finish names that note"

echo "== the undo table over every closing line written"
cat "$TMP"/*-events/cleared.jsonl > "$TMP/all.jsonl"
ok "$(python3 -c 'import json, sys
p, rr, leg = sys.argv[1:4]
pre = (f"python3 -B {rr} sign-ruling --task ", f"python3 -B {rr} stops-record --overturn ", f"python3 -B {leg} wait-on --rollout ",
       "/thread:schedule --tasks ", "none: ")
closing = [d for d in (json.loads(l) for l in open(p) if l.strip()) if d["act"] != "began"]
bad = [(d["act"], d["undo"][:40]) for d in closing if sum(d["undo"].startswith(x) for x in pre) != 1]
print(bad, sorted({d["act"] + ("/" + d["stage"] if d["act"] == "signed" else "") for d in closing}))' "$TMP/all.jsonl" "$RR" "$LEG")" \
  "[] ['answered', 'his', 'left', 'overturned', 'parked', 'rerouted', 'scheduled', 'set-aside', 'signed/integration', 'signed/run', 'waits']" \
  "every closing line's undo starts with one of the five prefixes, over all eleven acts"

echo
if [ "$fail" -eq 0 ]; then echo "stops-pass: ALL PASS"; else echo "stops-pass: FAILED"; fi
exit "$fail"
