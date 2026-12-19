#!/usr/bin/env bash
# p71-4 (ADR 0090 § p71-4): the Stops pass clears what is not his (skills/repair/stops.md; unfinished-rollout.py `stops`
# and `cleared`; reconcile-rollout.py `stops-record` and `sign-ruling`; leg.py `wait-on`).
#   T1  the Verify fixture: one stop of each rule on a serial chain, a Felt check and a payment gate. One scripted pass
#       clears the first four through their writers and marks the fifth his; the Felt check and the payment gate are
#       untouched; Cleared for you holds one closing line per act with its undo; a second pass writes nothing.
#   T2  refusals: sign-ruling refuses every gate needs-you reads his, Upkeep's fence and live_publish_systems, a bounced
#       or questioned note, the quote fence's every out-of-list place, and every pause but a sign-off pause.
#   T3  Leg open: a held stop is not due; left --held is idempotent on its reading, never its words.
#   T4  a writer refuses: left --refused, idempotent once whitespace is collapsed; then his.
#   T5  lead working and the pauses; the pass's own act holds the rest of its parallel rollout for that pass.
#   T6  the answer path: --begin prints now, record-answer --now takes it, --finish matches it as an instant.
#   T7  a broken wait: listed in broken[] alone, never marked his there; set aside by wait-on --broken, then marked his.
#   T8  owed and unbuilt.
#   T9  parked: a left-out row parks with status: parked then parked-by: stops-pass.
#   T10 the window: cleared holds only closing lines in [since, until]; stops' last reads a line of any age.
#   T11 the undo table: every undo's prefix; --unsign's four checks in order; --withdraw, --overturn; repeats.
#   T12 keys and cuts: a wrong key or home is refused; --begin beside another form, or rerouted with no --place, is
#       usage; a cut began reads stands by its post-condition.
#   T13 the dash-row sources and home: a hold_until hold, a merge hold whose task has no note, a hand-over.
#   R1  p72-1's route sign-in (ADR 0090 § p72-1): state A routed; --begin, hand-back --now, --finish; the handed-back
#       row's three readings, `unseen` in `due` and its 20-hour clock read from Leg stamps only; wait-on --not-taken
#       and --not-taken --overturn; spent, tried, undeclared, hand-run, manual hand-over; a refused take-back beside a
#       dead Leg; an unreadable record or ledger; cuts; a gone engine snapshot.
#   R2  routes precedent and read-only: what routes, what does not (each fence), sign-ruling --precedent and the
#       read-only --ruling, their refusals and --unsign.
#   R3  route felt: an open check on a plain task is the system's, never held; checked and its undo; a carried fix's
#       is his; a check of feel is marked his on its first pass, no fix filed.
#   R4  an unclosed chain: his, per why; never listed; none while quiet, open, paused or listed.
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
ok "$(q "$N" 'sorted(x["task"] for x in d["items"] if x["owner"] == "his" and x["source"] == "gate")')" "['f4', 'g-cred', 'g-pay', 'g-spend']" \
  "T2: needs-you reads the payment, spend and credential gates his, and one fence word (stored data)"
sign() { RN sign-ruling --task "$1" --ruling "${2:-$RULING}" --where "${3:-$HLD}" --why 'his ruling'; }
refuse() {  # refuse <name> <want in err> <task> [ruling] [where]
  local b; b=$(snap); sign "$3" "${4:-$RULING}" "${5:-$HLD}"
  ok "$rc|$(snap)" "1|$b" "T2: $1 is refused, nothing written"; has "$err" "$2" "T2: … $1 names its cause"
}
refuse 'the payment gate' 'the gate stop (irreversible) is his' g-pay
refuse 'a spend gate' 'the gate stop (spend) is his' g-spend
refuse 'a credential gate' 'the gate stop (credential) is his' g-cred
refuse 'a bounced note' 'a bounced note' g-bounce
refuse 'an open ## Needs you' 'open ## Needs you question' g-q
refuse 'two gates, one refusable' 'force-push' g-two
for i in 1 2 3 5 6 7; do refuse "fence word $i" 'an irreversible thing (' "f$i"; done
refuse 'a live Webflow publish' 'a live publish of webflow' f8
refuse 'the stored-data gate needs-you reads his' 'is his' f4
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

echo "== T9 parked"
use v9
NG='irreversible: publish the page live'
note lo-row open - 'Publish the old page'
sec lo-row '## Left out at schedule' "- 2026-12-10 lo-row: unsigned gate: $NG; /thread:schedule --tasks lo-row asks you to approve it, and chains it once approved"
sec lo-row '## Approved gates' "- $NG (approved 2026-12-11, asked ahead at schedule)"
needs; ok "$(owner lo-row)" "('system', '')" "T9: a left-out row reads the system's"
stops; KL=$(k lo-row key)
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
RN stops-record --begin --act handed-back --key "$K1" --home si --why 'a signed-in session may take it'
ok "$rc|$(q "$out" 'd["tasks"], d["now"]')" "0|('si', '2026-12-15T00:00:00+00:00')" "R1 (b): --begin --act handed-back prints its tasks and now"
B=$out; RES=$(python3 "$root/skills/_shared/scripts/engine-snapshot.py" resolve --rollout "$T/c1.md" --tasks-dir "$T" 2>/dev/null)
ok "$?|$(q "$RES" 'bool(d["root"])')" "0|True" "R1 (b): engine-snapshot.py resolve prints the root the hand-back runs from"
R hand-back --tasks si --now "$(q "$B" 'd["now"]')"; ok "$rc" 0 "R1 (b): hand-back --now hands it back"
RN stops-record --finish --key "$K1" --home si; ok "$rc" 0 "R1 (b): --finish closes it"
needs; stops
ok "$(st si 'd.get("status")')|$(q "$N" 'd["clearing"], d["his"]')|$(q "$N" 'next(x["why"] for x in d["items"] if x["task"] == "si")')" \
  "in_progress|(1, 0)|Row si was handed back after a sign-in stop and waits for a session signed in to Webflow to take it." \
  "R1 (b): the row is in progress, clearing, its why the sign-in-handed sentence"
ok "$(s 'd["due"]')|$(k si held)|$(k si unseen)|$(k si act)" "0|handed back: waits for a Leg|False|wait for a Leg" "R1 (b): not due, held by the waiting reading, seen"
RTS=$(python3 -c 'import json, sys; print(next(json.loads(l)["ts"] for l in open(sys.argv[1]) if json.loads(l)["kind"] == "handed-back"))' "$THREAD_EVENTS_DIR/c1.jsonl")
WS=$(s 'next(x["handed"]["waitingSince"] for x in d["stops"])'); cleared
ok "$(q "$C" '[(l["recordTs"], l["reading"], l["ts"]) for l in d["lines"] if l["act"] == "handed-back"][0]')" \
  "('$RTS', 'handed back: waits for a Leg', '$WS')" \
  "R1 (b): the closing line carries the Run record's ts and the reading; waitingSince is its ts"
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
ok "$(st si 'd.get("status"), d.get("leg_standing"), d.get("handed_back")')|$(owner si)" "('blocked', '[]', None)|('his', '')" \
  "R1 (d): blocked again, holding nothing (a never-begun row), his"
ok "$(q "$N" 'next(x["why"] for x in d["items"] if x["task"] == "si")')" "Row si waits for you to sign in to Webflow: it was handed back and no session took it." \
  "R1 (d): its why the sign-in-untaken sentence"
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
ok "$(owner sg)|$(q "$N" 'next(x["why"] for x in d["items"] if x["task"] == "sg")')|$(s '[x["task"] for x in d["stops"]]')" \
  "('his', '')|Row sg waits for you to sign in to Webflow: it was handed back and stopped on a sign-in again.|[]" \
  "R1 (g): a Leg 2 preflight set-aside after the hand-back is his at once, sign-in-tried, never listed"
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
ok "$(q "$N" 'next(x["detail"].split(chr(10))[0] for x in d["items"] if x["task"] == "h-und")')" \
  'Its ## Launch declares no MCP line for claude_ai_webflow: add "- **MCP:** required `mcp__claude_ai_Webflow__*`", then hand it back.' \
  "R1 (h): its detail opens with the Launch line to add"
KU=$(PREK "$(PRE 1 c6 mcp__claude_ai_Webflow)"); B=$(snap)
RN stops-record --begin --act handed-back --key "$KU" --home h-und --why x; ok "$rc|$(snap)" "1|$B" "R1 (h): --begin on the undeclared row is refused, nothing written"
has "$err" 'is his: no Stops pass acts on it' "R1 (h): … it is his"
RN stops-record --act his --key "$KU" --home h-und --why x --pick a --what b --goal c --options d; ok "$rc|$(snap)" "1|$B" "R1 (h): … and so is --act his"
KN=$(PREK "$(PRE 1 c7 webflow)")
ok "$(q "$N" 'next(x["detail"] for x in d["items"] if x["task"] == "h-none")')" \
  'Its ## Launch declares no MCP line for webflow: add "- **MCP:** required `mcp__webflow__*`", then hand it back.
Which site?' "R1 (h): a Launch with no MCP line: the detail names mcp__webflow__*, the question on its second line"
sec h-none '## Launch' "$MCPW"; stops
ok "$(k h-none route)|$(k h-none key)" "sign-in|$KN" "R1 (h): the MCP line added: routed, the same key"
use r1h2
SCLOSE="- 2026-12-01T02:00+00:00 Leg 1 closed: handoff to Leg 2 in cc-demo from $F1
- 2026-12-01T02:01+00:00 Leg 1 hand-over: manual (no harness)" sc c8 h-ho
SXFM='captured: 2026-12-01' sc c9 h-hand
stops; needs
ok "$(owner h-hand)|$(q "$N" 'next(x["why"] + "|" + str(x["detail"]) for x in d["items"] if x["task"] == "h-hand")')" \
  "('his', '')|Row h-hand waits for you to sign in to Webflow.|None" "R1 (h): a hand-run chain's row: his, the sign-in sentence, no Launch line"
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
ok "$(st sj 'd.get("status")')|$(owner sj)|$(q "$N" 'next(x["why"] for x in d["items"] if x["task"] == "sj")')" \
  "blocked|('his', \"You overturned the Stops pass's handed\")|Row sj waits for you to sign in to Webflow: you undid its hand-back." \
  "R1 (j): blocked, his, the sign-in-overturned sentence, his words the proposal"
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
RN stops-record --begin --act handed-back --key "$KL" --home sl --why w; R hand-back --tasks sl --now "$NOW"
stops; ok "$(s '[(x["home"], x["stands"]) for x in d["unrecorded"]]')|$(s 'd["due"]')|$(s '"sl" in [x["task"] for x in d["stops"]]')" "[('sl', False)]|2|False" \
  "R1 (l): a cut after hand-back: unrecorded, stands false, due, no handed-back item yet" 
fm sl owner lead-y; fm sl handed_back
RN stops-record --finish --key "$KL" --home sl
ok "$rc|$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], "recordTs" in d, "reading" in d')|$(entry sl handed-back set-aside)" \
  "0|('handed-back', True, False)|1" "R1 (l) 1: a Leg claimed it before --finish: closed with recordTs, its entry written, no reading"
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
note p0 done - 'Earlier work'
sec p0 '## Approved gates' "- $GP (approved 2026-12-07, Lachy's \"yes, the test key\")
- $GN
- $GS (approved 2026-12-07, under the standing approval)
- $GU (approved 2026-12-07, signed by Upkeep for Lachy)
- $GQ (approved 2026-12-07, signed by the Stops pass on his ruling)
- spend: 5 USD on the API (approved 2026-12-07, Lachy's \"fine\")
- irreversible: delete the old mirror repo (approved 2026-12-07, Lachy's \"go\")
- irreversible: publish the post live (approved 2026-12-07, Lachy's \"go\")
- irreversible: switch the Stripe checkout live (approved 2026-12-07, Lachy's \"go\")
- irreversible: a live Webflow publish of animately.co (approved 2026-12-07, Lachy's \"go\")"
HL16='credential: read PostHog project 79817 with the key already on this Mac (POSTHOG_PERSONAL_API_KEY), read-only, aggregate counts only, for this task'
SEN='credential: read Sentry issues created since 1 Dec, and events sent from the present build, with the key already on this Mac (SENTRY_AUTH_TOKEN), read-only'
W85='credential: POSTHOG_PERSONAL_API_KEY write use, to create the multivariate feature flag smart-slider-credit-packs (control 50 / 1-credit 50 / 5-credit 0) and a saved '"'"'Smart Slider paid funnel (credit packs)'"'"' funnel insight in the production Animately PostHog project 79817'
ROWS="pr ann std upk stp spd und pub cu lp two tok ro sen w85 wr upd nom env spw mix int"
chain c20 $ROWS
for r in $ROWS; do note "$r" gate-pending c20 "Row $r"; done
gates pr "$GP"; gates ann "$GN"; gates std "$GS"; gates upk "$GU"; gates stp "$GQ"; gates spd 'spend: 5 USD on the API'
gates und 'irreversible: delete the old mirror repo'; gates pub 'irreversible: publish the post live'
gates cu 'irreversible: switch the Stripe checkout live'; gates lp 'irreversible: a live Webflow publish of animately.co'
gates two "$GP" 'credential: use the Algolia admin key for the search probe'
gates tok 'credential: use the Algolia test key for the index probe'
gates ro "$HL16"; gates sen "$SEN"; gates w85 "$W85"; gates wr "${HL16%, for this task}, and write the cohort"
gates upd "$HL16, then update the dashboard"; gates nom 'credential: read PostHog project 79817 with the key (POSTHOG_PERSONAL_API_KEY), read-only'
gates env 'credential: read PostHog with the keys already on this Mac (POSTHOG_PERSONAL_API_KEY, SENTRY_AUTH_TOKEN), read-only'
gates spw "$HL16, within the API budget"; gates mix "$GP" "$HL16"
gates int "$HL16"; fm int pr 'https://github.com/o/r/pull/9'
sec int '## Integration log' '2026-12-14T23:00+00:00 set-aside path=integrator pr=9 anchor=- head=- base=- wait=- duration=- triggers=-'
needs; stops
rt() { q "$N" "next(f\"{x['owner']}|{x.get('route')}\" for x in d['items'] if x['task'] == '$1')"; }
ok "$(rt pr)|$(rt ro)|$(rt sen)|$(rt int)" "system|precedent|system|read-only|system|read-only|system|read-only" \
  "R2: a gate he signed in the same words elsewhere routes precedent; the 16 Dec PostHog text and a Sentry read routes read-only"
ok "$(for r in ann std upk stp spd und pub cu lp two tok mix w85 wr upd nom env spw; do v=$(rt $r); printf '%s ' "${v#*|}"; done)" \
  "$(for r in ann std upk stp spd und pub cu lp two tok mix w85 wr upd nom env spw; do printf 'None '; done)" \
  "R2: none carries a route (each is the owner rule's as before): no annotation, a standing, Upkeep or Stops-pass mark, a spend, two Upkeep fence words, a cannot_undo class, a live publish, one of two without a precedent, one token off, two routes, p8-5's write gate, write or update appended, no 'already on this Mac', two keys, a spend word"
RN sign-ruling --task pr --precedent p0 --why 'he signed these words on p0'; ok "$rc" 0 "R2: sign-ruling --precedent signs it"
ok "$(grep -c 'signed by the Stops pass on his ruling)$' "$T/pr.md")|$(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | q "$(cat)" 'd["act"], d["precedent"], d["where"].endswith("p0.md")')" \
  "1|('signed', 'p0', True)" "R2: … with the pass's mark, the ledger naming the precedent and its note"
RN sign-ruling --task pr --unsign --why 'he keeps it'; ok "$rc|$(st pr 'd.get("status")')" "0|gate-pending" "R2: --unsign puts it back"
B=$(snap); RN sign-ruling --task ro --precedent p0 --why w; ok "$rc|$(snap)" "1|$B" "R2: --precedent with no such line is refused"
for r in ann std upk spd und pub cu lp; do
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
needs; stops
ok "$(q "$N" 'sorted((x["rollout"], x["owner"], x["kind"], x["task"], x["act"]) for x in d["items"] if x["source"] == "unclosed")')" \
  "[('u-hand', 'his', 'hands-on', None, 'run its Complete: /thread:repair [[u-hand]]'), ('u-ho', 'his', 'hands-on', None, 'run its Complete: /thread:repair [[u-ho]]')]" \
  "R4: an unclosed item, his, per chain off the list; none quiet, with an open Leg, paused or listed"
ok "$(q "$N" '[x["why"] for x in d["items"] if x["source"] == "unclosed"]')" \
  "['The Demo rollout has every task done, but its Complete never ran: it is run by hand, so its closing Leg is yours to start.', 'The Demo rollout has every task done, but its Complete never ran: its last Leg handed over by hand and no Leg has begun since.']" \
  "R4: each by its why: run by hand, a manual hand-over"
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
print(bad, sorted({d["act"] + ("/" + d["stage"] if d["act"] == "signed" else "") for d in closing}))' "$TMP/all.jsonl" "$RR" "$LEG")" \
  "[] ['answered', 'checked', 'handed-back', 'his', 'left', 'overturned', 'parked', 'rerouted', 'set-aside', 'signed/integration', 'signed/run', 'taken-back', 'waits']" \
  "every closing line's undo starts with one of the five prefixes, over all thirteen acts (p72-1's three included)"

echo
if [ "$fail" -eq 0 ]; then echo "stops-pass: ALL PASS"; else echo "stops-pass: FAILED"; fi
exit "$fail"
