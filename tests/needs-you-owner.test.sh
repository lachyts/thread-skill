#!/usr/bin/env bash
# p71-3 (ADR 0090 § p71-3): needs-you says whose each stop is, and since when (skills/_shared/scripts/unfinished-rollout.py
# `needs-you`: its owner rule, since, why and a Stops pass's mark; a serial stop's since reads leg.py's Leg log lines).
#   W1  rule 1: an open Felt check on a carried fix, a serial preflight set-aside on a hand-run chain, a credential
#       gate that is no read-only read, an open changed-for-you row: his.
#   W2  rule 2: an unsigned spend gate, the Money path gate, a gate whose text says it cannot be undone: his.
#   W3  rule 3: a standing his mark makes a stop his with its proposal; a mark keyed to another text, or a later entry
#       with another word, does not; a mark older than the stop's since (serial and parallel) does not; a null since
#       keeps it.
#   W4  rule 4: a plain serial set-aside, a merge hold, a left-out row that needs a steer and a task taken out three
#       times: the system's. p72-2: a live publish whose change is settled on no record of his is his (rule 2's
#       refusal), and a left-out row naming the same publish stays the system's.
#   W5  counts and shape: his + clearing == count == len(items); every owner his or system; the first eight keys of
#       every item are p48-1's, in order.
#   W6  since: a standing line while it stands, else the block stamp, else null; a left-out row's earliest date, a merge
#       hold's start, a take-out's latest stamp.
#   W7  why: each row's sentence exactly, every {waits}, {where} and {cause} clause and both {times} forms.
#   W8  the bound: a reason holding a path, a flag and a sha reads the same why as a plain one, its text kept; a note
#       with no heading is named by its slug in words, a long heading cut on a word.
#   W9  p72-1's routes (ADR 0090 § p72-1): a routed stop is the system's and carries its `route`, an unrouted one his
#       and carries none, per route (sign-in, read-only, felt); a his mark on a routed stop wins and leaves its why; a
#       stale one does not; each of the five new sign-in whys reads its sentence once; the undeclared row's detail.
# One temp vault, every stop on its own note, one needs-you read (and one more for W3's control); HOME, the lock dirs
# and the Run record temp; --now pinned. Fast tier. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
root=$(pwd -P)
UR="$root/skills/_shared/scripts/unfinished-rollout.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home" THREAD_EVENTS_DIR="$TMP/events" THREAD_NOTE_LOCK_DIR="$TMP/note-locks"
export THREAD_LEG_LOCK_DIR="$TMP/locks" GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
mkdir -p "$HOME" "$THREAD_EVENTS_DIR"
T="$TMP/vault/Work/Tasks"; R="$TMP/repo"; mkdir -p "$T/Archive/Rollouts" "$R"
NOW=2026-12-15T00:00:00Z

# note <slug> <status> <rollout | -> <heading | -> [frontmatter line]...: a task note; its body sections follow by `sec`
note() {
  local s=$1 st=$2 ro=$3 h=$4 l; shift 4
  { printf -- '---\ntags: [task]\nstatus: %s\nprojects: ["[[Demo]]"]\n' "$st"
    [ "$ro" = "-" ] || printf 'rollout: "[[%s]]"\n' "$ro"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n'
    [ "$h" = "-" ] || printf '# %s\n\n' "$h"
    printf '## Notes\n\nbody\n'; } > "$T/$s.md"
}
# sec <slug> <heading> <lines>: append a section
sec() { printf '\n%s\n\n%s\n' "$2" "$3" >> "$T/$1.md"; }
# diag <slug> <first line> [run stamp | -]: a Blocker diagnosis, as a `### Run 1 (<stamp>)` block (`-`: a legacy one)
diag() {
  if [ "${3:--}" = "-" ]; then sec "$1" '## Blocker diagnosis' "$2"$'\nmore detail'
  else sec "$1" '## Blocker diagnosis' "### Run 1 ($3)"$'\n\n'"$2"$'\nmore detail'; fi
}
gates() { local s=$1 g out=""; shift; for g in "$@"; do out="$out- $g"$'\n'; done; sec "$s" '## Gated inputs (awaiting sign-off)' "${out%$'\n'}"; }
# rollout <slug> <serial | parallel> [task]...: a live rollout note linking its tasks (a serial one by its Queue)
rollout() {
  local s=$1 shape=$2 t i=0; shift 2
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nprojects: ["[[Demo]]"]\n'
    [ "$shape" = serial ] && printf 'shape: serial\nchain_copies: []\nsurfaces:\n  - "vault:Work/X"\n'
    printf -- '---\n\n## Notes\n\n'
    [ "$shape" = parallel ] && printf 'Project root: `%s`\n\n' "$R"
    printf '## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n'
    for t in "$@"; do i=$((i + 1)); printf '| %s | [[%s]] | `cc-demo` | `vault:Work/X` |\n' "$i" "$t"; done
    [ -n "${LOG:-}" ] && printf '\n## Leg log\n\n%s\n' "$LOG"; } > "$T/$s.md"
}
# rec <rollout> <json>...: Run record lines, as the engine writes them
rec() { local r=$1 l; shift; for l in "$@"; do printf '%s\n' "$l" >> "$THREAD_EVENTS_DIR/$r.jsonl"; done; }
# key <source> <text>: a Stops pass mark's key (the sha12 of source and text joined by a newline)
key() { python3 -c 'import hashlib, sys; print(hashlib.sha256(f"{sys.argv[1]}\n{sys.argv[2]}".encode()).hexdigest()[:12])' "$1" "$2"; }
# mark <slug> <stamp> <word> <source> <text> [proposal]: one Stops pass entry on the note
mark() {
  local line="- $2 $3 ($4 $(key "$4" "$5"))${6:+: $6}"
  if grep -q '^## Stops pass$' "$T/$1.md"; then printf '%s\n' "$line" >> "$T/$1.md"; else sec "$1" '## Stops pass' "$line"; fi
}
needs() { out=$(python3 "$UR" needs-you --tasks-dir "$T" --now "$NOW" --gh-bin "$TMP/no-gh" 2>"$TMP/err"); rc=$?; N=$out; }
n() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$N" "$1" 2>&1; }
# it <task> <source> <key>: that item's key
it() { n "next((i['$3'] for i in d['items'] if i['task'] == '$1' and i['source'] == '$2'), 'absent')"; }
# own <task>...: each task's first item as owner|since|proposal, comma-joined
own() { local t o=""; for t in "$@"; do o="$o$(n "next((f\"{i['owner']}|{i['since']}|{i['proposal']}\" for i in d['items'] if i['task'] == '$t'), 'absent')"),"; done; printf '%s' "${o%,}"; }

# ---- the serial chain ro-s: its stops and its Leg log -------------------------------------------------------------
SA='Set aside by Leg 1 of [[ro-s]]:'
L() { printf -- '- %s Leg %s %s\n' "$1" "$2" "$3"; }
LOG="$(L 2026-12-01T00:00+00:00 1 'began: leg-1 session s0 in cc-demo from /f'
L 2026-12-02T01:00+00:00 1 'set aside [[s-pre]] (blocked): preflight: mcp__claude_ai_Webflow did not answer'
L 2026-12-03T01:00+00:00 1 'set aside [[s-cred]] (gate-pending): a credential'
L 2026-12-03T02:00+00:00 1 'set aside [[s-spend]] (gate-pending): a spend'
L 2026-12-04T01:00+00:00 1 'set aside [[s-plain]] (blocked): the copy needs a rewrite'
L 2026-12-04T02:00+00:00 1 'set aside [[s-mark]] (blocked): the copy needs a rewrite'
L 2026-12-04T03:00+00:00 1 'set aside [[s-stale]] (blocked): the copy needs a rewrite'
L 2026-12-04T05:00+00:00 1 'claimed [[s-stale]]'
L 2026-12-04T06:00+00:00 1 'set aside [[s-stale]] (blocked): the copy needs a rewrite'
L 2026-12-04T03:00+00:00 1 'set aside [[s-fresh]] (blocked): the copy needs a rewrite'
L 2026-12-04T05:00+00:00 1 'claimed [[s-fresh]]'
L 2026-12-04T06:00+00:00 1 'set aside [[s-fresh]] (blocked): the copy needs a rewrite'
L 2026-12-05T01:00+00:00 1 'set aside [[s-claimed]] (blocked): the copy needs a rewrite'
L 2026-12-05T02:00+00:00 1 'claimed [[s-claimed]]'
L 2026-12-05T03:00+00:00 1 'set aside [[s-was]] (plan-blocked): a plan block'
L 2026-12-06T01:00+00:00 1 'set aside [[s-other]] (blocked): the copy needs a rewrite'
L 2026-12-06T02:00+00:00 1 'set aside [[s-word]] (blocked): the copy needs a rewrite')"
SER="s-pre s-cred s-spend s-money s-undo s-signin s-data s-publish s-none s-plain s-mark s-other s-word s-stale s-fresh
s-claimed s-was s-else s-q s-plan s-review s-int s-b1 s-b2 s-long"
# shellcheck disable=SC2086
LOG="$LOG" rollout ro-s serial $SER
note s-pre blocked ro-s -; diag s-pre "$SA preflight: mcp__claude_ai_Webflow did not answer" 2026-12-02T01:00+00:00
note s-cred gate-pending ro-s 'Rotate the deploy key'; gates s-cred 'credential: the Stripe live keys'
note s-spend gate-pending ro-s 'Render the trailer'; gates s-spend 'spend: render farm — cap 50 USD'
note s-money gate-pending ro-s 'Checkout leg'; gates s-money 'irreversible: a Money path change goes live unasked (ADR-0021)'
note s-undo gate-pending ro-s 'Rotate the signing key'; gates s-undo 'irreversible: rotate the signing key; this cannot be undone'
note s-signin gate-pending ro-s 'Turn on single sign-on'; gates s-signin 'irreversible: turn on SSO for the team workspace'
note s-data gate-pending ro-s 'Move the users'; gates s-data 'irreversible: run the data migration on the users table'
note s-publish gate-pending ro-s 'Publish the post'; gates s-publish 'irreversible: publish the post live on animately.co'
note s-none gate-pending ro-s 'Nothing to sign'
note s-plain blocked ro-s -; diag s-plain "$SA the copy needs a rewrite" 2026-12-04T01:00+00:00
for s in s-mark s-other s-word s-stale s-fresh s-claimed; do
  note $s blocked ro-s 'Rewrite the copy'; diag $s "$SA the copy needs a rewrite" 2026-12-01T09:00+00:00
done
note s-was plan-blocked ro-s 'Was planned'; sec s-was '## Plan-blocked feedback' $'### Run 1 (2026-12-05T03:00+00:00)\n\nthe plan needs a call'
fmx() { sed -i.bak "s/^status: .*/status: $2/" "$T/$1.md" && rm -f "$T/$1.md.bak"; }
fmx s-was blocked; diag s-was "$SA the plan needs a call" -   # hand-edited since: its plan-blocked line no longer stands
note s-else blocked ro-s 'Fix the export'; diag s-else "$SA work elsewhere: the fix is in another script" 2026-12-07T00:00+00:00
note s-q blocked ro-s 'Choose a tone'; diag s-q "$SA the copy needs his voice" 2026-12-07T00:00+00:00
sec s-q '## Needs you' 'Which tone should the copy take?'
note s-plan plan-blocked ro-s 'Plan the page'; sec s-plan '## Plan-blocked feedback' $'### Run 1 (2026-12-07T00:00+00:00)\n\nthe plan needs a call'
note s-review review-blocked ro-s 'Review the page'
sec s-review '## Review-blocked feedback' $'### Run 1 (2026-12-07T00:00+00:00)\n\nthe review needs a call'
note s-int blocked ro-s 'Merge the page'; diag s-int 'integration: conflict unresolved in page.md' 2026-12-07T00:00+00:00
note s-b1 blocked ro-s 'Fix the export'; diag s-b1 "$SA /tmp/x/run.py --force failed at 0123456789ab" 2026-12-07T00:00+00:00
note s-b2 blocked ro-s 'Fix the export'; diag s-b2 "$SA it failed" 2026-12-07T00:00+00:00
note s-long blocked ro-s 'Make the export page read the new columns from the settings file and write them back once saved'
diag s-long "$SA it failed" 2026-12-07T00:00+00:00
# the marks: s-mark's after its line; s-other's for another text; s-word's his, then a later system; s-stale's and
# s-fresh's between the first line and the second (s-fresh's control stamped after the second); s-none's (null since)
mark s-mark 2026-12-05T00:00+00:00 his set-aside "$SA the copy needs a rewrite" 'sign it: the rewrite is the copy he approved'
mark s-other 2026-12-07T00:00+00:00 his set-aside "$SA another reason" 'never read'
mark s-word 2026-12-07T00:00+00:00 his set-aside "$SA the copy needs a rewrite" 'never read'
mark s-word 2026-12-07T01:00+00:00 system set-aside "$SA the copy needs a rewrite"
mark s-stale 2026-12-04T04:00+00:00 his set-aside "$SA the copy needs a rewrite" 'stale'
mark s-fresh 2026-12-04T07:00+00:00 his set-aside "$SA the copy needs a rewrite" 'fresh'
mark s-none 2026-12-01T00:00+00:00 his gate 'gate-pending, but its ## Gated inputs (awaiting sign-off) lists no gate' 'list its gate'

# ---- the parallel rollout ro-p: set-asides with a question, a gate, a merge hold, and its Run record -------------
rollout ro-p parallel p-stale p-fresh p-hb p-legacy p-gate p-gate2 p-gate3 p-m p-felt
Q='Which schema should the migration keep?'
for s in p-stale p-fresh p-hb p-legacy; do note $s blocked ro-p 'Keep a schema'; sec $s '## Needs you' "$Q"; done
for s in p-stale p-fresh; do diag $s 'the migration needs a call' 2026-12-01T09:00+00:00; done
diag p-hb 'the migration needs a call' 2026-12-12T00:00+00:00; diag p-legacy 'the migration needs a call' -
note p-gate gate-pending ro-p 'Publish one'; gates p-gate 'irreversible: publish the post'
note p-gate2 gate-pending ro-p 'Publish two'; gates p-gate2 'irreversible: publish the post'
note p-gate3 gate-pending ro-p 'Publish three'; gates p-gate3 'irreversible: publish the post'
note p-m review ro-p 'Ship the page' 'pr: https://github.com/demo/repo/pull/9' 'integrating: 2026-12-08T00:00+00:00'
# a carried fix's Felt check (status review, merged, Live): his proof, never routed (p72-1), so it stays his
note p-felt review ro-p 'Try the panel' 'merged: 2026-12-09T00:00+00:00' 'live: 2026-12-09T05:00+00:00'
sec p-felt '## Felt check' '- 2026-12-09T10:00+00:00 open: try [[p-felt]] by hand once it is live'
J() { printf '{"v": 1, "ts": "%s", "kind": "%s", "rollout": "ro-p", "task": "%s"%s}' "$1" "$2" "$3" "${4:+, $4}"; }
rec ro-p "$(J 2026-12-02T00:00:00.000Z set-aside p-stale '"stage": "implement", "reasonClass": "needs-human"')" \
  "$(J 2026-12-02T00:00:00.000Z set-aside p-fresh '"stage": "implement", "reasonClass": "needs-human"')" \
  "$(J 2026-12-03T00:00:00.000Z handed-back p-stale)" "$(J 2026-12-03T00:00:01.000Z slot-taken p-stale)" \
  "$(J 2026-12-03T00:00:00.000Z handed-back p-fresh)" "$(J 2026-12-03T00:00:01.000Z slot-taken p-fresh)" \
  "$(J 2026-12-04T00:00:00.000Z set-aside p-stale '"stage": "implement", "reasonClass": "needs-human"')" \
  "$(J 2026-12-04T00:00:00.000Z set-aside p-fresh '"stage": "implement", "reasonClass": "needs-human"')" \
  "$(J 2026-12-10T00:00:00.000Z set-aside p-hb '"stage": "implement", "reasonClass": "needs-human"')" \
  "$(J 2026-12-11T00:00:00.000Z handed-back p-hb)" \
  "$(J 2026-12-06T00:00:00.000Z set-aside p-gate '"stage": "gate", "reasonClass": "gate"')" \
  "$(J 2026-12-06T00:00:00.000Z set-aside p-gate3 '"stage": "implement", "reasonClass": "needs-human"')" \
  "$(J 2026-12-08T00:00:00.000Z hold-started p-m '"hold": "merge"')"
mark p-stale 2026-12-02T12:00:00Z his set-aside 'the migration needs a call' 'stale'
mark p-fresh 2026-12-04T12:00:00Z his set-aside 'the migration needs a call' 'fresh'

# ---- outside any live rollout: a changed-for-you row, a left-out row, two tasks taken out ------------------------
note t-ms done - 'Unlock the branch'
sec t-ms '## Merge settings' $'- 2026-11-10T10:00:00+00:00 changing 111111111111 ffffffffffff: protection demo/repo@main: removed "ci"\n  111111111111 before: {"b":1}\n  111111111111 after: {"a":1}\n  111111111111 undo: true\n- 2026-11-10T10:00:01+00:00 changed 111111111111'
NG='irreversible: publish the page live'
note lo-steer open - 'Publish the page'
sec lo-steer '## Left out at schedule' "- 2026-11-18 lo-steer: needs mcp__x__*, which did not read signed in: sign in to x, then /thread:orient --steer
- 2026-11-20 lo-steer: unsigned gate: $NG; /thread:schedule --tasks lo-steer asks you to approve it, and chains it once approved"
sec lo-steer '## Approved gates' "- $NG (approved 2026-11-21, asked ahead at schedule)"
# p72-2: a left-out row whose unsigned gate is s-publish's own live publish
note lo-pub open - 'Publish the post again'
sec lo-pub '## Left out at schedule' "- 2026-11-20 lo-pub: unsigned gate: irreversible: publish the post live on animately.co; /thread:schedule --tasks lo-pub asks you to approve it, and chains it once approved"
for r in ro-x1 ro-x2 ro-x3; do
  { printf -- '---\ntags: [task, rollout]\nstatus: done\n---\n\n## Notes\n\n'
    printf -- '- 2026-11-0%sT09:00+00:00 take-out: [[t-out]] after 3 Overtime runs (review; it never cleared; no PR; feedback 0123456789ab)\n' "${r#ro-x}"
    printf -- '- 2026-11-0%sT09:00+00:00 take-out: [[t-out2]] after 3 Overtime runs (review; it never cleared; no PR; feedback 0123456789ab)\n' "${r#ro-x}"
  } > "$T/Archive/Rollouts/$r.md"
done
XO='taken_out_of: ["[[ro-x2]]", "[[ro-x1]]", "[[ro-x3]]"]'
note t-out open - 'Split the importer' 'taken_out: 3' 'taken_out_next: you' "$XO"
note t-out2 open - - 'taken_out: x' 'taken_out_next: you' "$XO"

needs; ok "$rc" 0 "needs-you reads"

echo "== W1 rule 1: his hands, his sign-in, his account, his pick (none carries a route)"
ok "$(own p-felt s-pre s-cred t-ms)" \
  "his|2026-12-09T10:00:00Z|None,his|2026-12-02T01:00:00Z|None,his|2026-12-03T01:00:00Z|None,his|2026-11-10T10:00:00Z|None" \
  "W1: an open Felt check, a preflight set-aside, a credential gate and a changed-for-you row are his, each since its stamp"
ok "$(it s-pre set-aside kind)|$(it s-cred gate kind)" "sign-in|credential" "W1: … by kind sign-in and credential"
ok "$(n "[i['task'] for i in d['items'] if 'route' in i]")" "[]" "W1: no stop here is routed, so none carries a route"

echo "== W2 rule 2: a spend, or a gate a rollback cannot undo"
ok "$(own s-spend s-money s-undo s-signin s-data)" \
  "his|2026-12-03T02:00:00Z|None,his|None|None,his|None|None,his|None|None,his|None|None" \
  "W2: an unsigned spend gate and each class of gate a rollback cannot undo are his (a gate with no standing line has no since)"

echo "== W3 rule 3: a Stops pass's mark"
ok "$(own s-mark)" "his|2026-12-04T02:00:00Z|sign it: the rewrite is the copy he approved" \
  "W3: a his mark stamped after the stop's line makes it his, with its proposal"
ok "$(own s-other s-word)" "system|2026-12-06T01:00:00Z|None,system|2026-12-06T02:00:00Z|None" \
  "W3: a mark keyed to another text, and a his mark a later entry turned to system, leave it the system's"
ok "$(own s-stale s-fresh)" "system|2026-12-04T06:00:00Z|None,his|2026-12-04T06:00:00Z|fresh" \
  "W3: serial: a mark older than the stop's line (a claim and a second set-aside since) no longer stands; the control stamped after it does"
ok "$(own p-stale p-fresh)" "system|2026-12-04T00:00:00Z|None,his|2026-12-04T00:00:00Z|fresh" \
  "W3: parallel: a mark older than the record's standing set-aside line no longer stands; the control does"
ok "$(own s-none)" "his|None|list its gate" "W3: a stop with no since keeps its mark"

echo "== W4 rule 4: the system's"
ok "$(own s-plain p-m lo-steer t-out)" \
  "system|2026-12-04T01:00:00Z|None,system|2026-12-08T00:00:00Z|None,system|2026-11-18|None,system|2026-11-03T09:00:00Z|None" \
  "W4: a plain set-aside, a merge hold, a left-out row to steer and a take-out are the system's"
ok "$(own s-publish lo-pub)|$(it s-publish gate detail)" "his|None|None,system|2026-11-20|None|unsettled: post live on animately.co (too few words to trace)" \
  "W4 (p72-2): a live publish whose change is settled on no record of his is his, with the change and why in its detail; a left-out row naming the same publish stays the system's"
ok "$(it lo-steer left-out act)|$(it t-out take-out source)" "/thread:orient --steer|take-out" "W4: … the left-out row is the steer one"

echo "== W5 counts and shape"
ok "$(n 'd["his"] + d["clearing"] == d["count"] == len(d["items"]), d["his"] == sum(i["owner"] == "his" for i in d["items"])')" \
  "(True, True)" "W5: his + clearing == count == len(items), his counting the his items"
ok "$(n 'sorted({i["owner"] for i in d["items"]}), {tuple(i)[:8] for i in d["items"]}, {tuple(i)[8:] for i in d["items"]}')" \
  "(['his', 'system'], {('kind', 'source', 'rollout', 'project', 'task', 'text', 'act', 'detail')}, {('owner', 'since', 'why', 'proposal')})" \
  "W5: every owner is his or system, and every item's first eight keys are p48-1's, in order, then the four new ones"
ok "$(n 'list(d)')" "['count', 'his', 'clearing', 'items', 'warns']" "W5: the JSON's keys, count first"

echo "== W6 since"
ok "$(own p-gate p-gate2 p-gate3)" "system|2026-12-06T00:00:00Z|None,system|None|None,system|None|None" \
  "W6: a parallel gate reads its record's gate-stage line; with none, or with only an implement-stage line, null"
ok "$(own p-hb p-legacy)" "system|2026-12-12T00:00:00Z|None,system|None|None" \
  "W6: a parallel set-aside handed back since its line reads its block stamp; a legacy block reads null"
ok "$(own s-claimed s-was)" "system|2026-12-01T09:00:00Z|None,system|None|None" \
  "W6: a serial set-aside claimed since its line reads its block stamp; a line whose status the note no longer holds is not read"
ok "$(n "[i['since'] for i in d['items'] if i['task'] == 't-out2']")" "['2026-11-03T09:00:00Z']" \
  "W6: a take-out reads its latest take-out's stamp"

echo "== W7 why"
ok "$(n "'\n'.join(i['task'] + ': ' + i['why'] for i in d['items'])")" \
  "p-fresh: Keep a schema stopped while being built: it left a question.
p-gate: Publish one waits for a sign-off its gate does not name as a payment, a sign-in change or stored user data.
p-gate2: Publish two waits for a sign-off its gate does not name as a payment, a sign-in change or stored user data.
p-gate3: Publish three waits for a sign-off its gate does not name as a payment, a sign-in change or stored user data.
p-hb: Keep a schema stopped while being built: it left a question.
p-legacy: Keep a schema stopped while being built: it left a question.
p-stale: Keep a schema stopped while being built: it left a question.
p-m: Ship the page is built and waits for a go-ahead to merge.
s-b1: Fix the export stopped while being built.
s-b2: Fix the export stopped while being built.
s-claimed: Rewrite the copy stopped while being built.
s-cred: Rotate the deploy key waits for your yes to use an account or a key.
s-data: Move the users waits for your yes, since its gate names stored user data, which a rollback cannot undo.
s-else: Fix the export stopped while being built: its work is in a place its chain cannot write to.
s-fresh: Rewrite the copy stopped while being built.
s-int: Merge the page stopped while merging.
s-long: Make the export page read the new columns from the settings file and write them stopped while being built.
s-mark: Rewrite the copy stopped while being built.
s-money: Checkout leg waits for your yes, since its gate names payments, which a rollback cannot undo.
s-none: Nothing to sign is held for a sign-off, but its note lists nothing to sign.
s-other: Rewrite the copy stopped while being built.
s-plain: S plain stopped while being built.
s-plan: Plan the page stopped at its plan.
s-pre: S pre waits for you to sign in to Webflow.
s-publish: Publish the post waits for your yes, since its gate publishes a change you have not settled.
s-q: Choose a tone stopped while being built: it left a question.
s-review: Review the page stopped at its review.
s-signin: Turn on single sign-on waits for your yes, since its gate names sign-in, which a rollback cannot undo.
s-spend: Render the trailer waits for your yes to spend money past what is already approved.
s-stale: Rewrite the copy stopped while being built.
s-undo: Rotate the signing key waits for your yes, since its gate says the act cannot be undone.
s-was: Was planned stopped while being built.
s-word: Rewrite the copy stopped while being built.
lo-pub: Publish the post again was left out of its chain and waits for a sign-off its gate does not name as a payment, a sign-in change or stored user data.
lo-steer: Publish the page was left out of its chain and waits to be scheduled again.
t-out: Split the importer was taken out of its rollout 3 times and waits for a ruling.
t-out2: T out2 was taken out of its rollout more than once and waits for a ruling.
p-felt: Try the panel has landed and waits for you to try it by hand.
t-ms: A merge setting was changed for Unlock the branch and waits for you to restore or dismiss it." \
  "W7: each stop's why, exactly: every {waits}, {where} and {cause} clause and both {times} forms"

echo "== W8 the bound"
ok "$(it s-b1 set-aside why)" "$(it s-b2 set-aside why)" "W8: a reason holding a path, a flag and a sha reads the same why as a plain one"
ok "$(it s-b1 set-aside text)" "$SA /tmp/x/run.py --force failed at 0123456789ab" "W8: … and its text keeps the reason"
ok "$(n "[i['why'] for i in d['items'] if '/' in i['why'] or '--' in i['why'] or '[[' in i['why']]")" "[]" \
  "W8: no why copies a part of a reason, gate text, act or detail: none here holds their paths, flags or links"

echo "== W3's control: the stale mark rewritten after the second line"
mark s-stale 2026-12-04T06:00+00:00 his set-aside "$SA the copy needs a rewrite" 'same instant'
needs; ok "$(own s-stale)" "his|2026-12-04T06:00:00Z|same instant" "W3: a mark stamped at the same instant as the stop's line stands"

echo "== W9 p72-1's routes: a routed stop is the system's"
# ro-u, a chain started unattended: its preflight sign-in rows in each state of the route, a read-only credential gate
# and an open Felt check on a plain task
SAU='Set aside by Leg 1 of [[ro-u]]:'; PRE="$SAU preflight: webflow did not answer"; PRE2="${PRE/Leg 1/Leg 2}: again"
LOG="$(L 2026-12-10T00:00+00:00 1 'began: leg-1 session s1 in cc-demo from /f'
for s in u-a u-und u-untaken u-over u-mark u-stale; do L 2026-12-10T01:00+00:00 1 "set aside [[$s]] (blocked): preflight"; done
L 2026-12-12T00:00+00:00 2 'began: leg-2 session s2 in cc-demo from /f'
L 2026-12-12T01:00+00:00 2 'set aside [[u-tried]] (blocked): preflight')"
# shellcheck disable=SC2086
LOG="$LOG" rollout ro-u serial u-a u-und u-hand u-untaken u-tried u-over u-mark u-stale u-ro u-felt
sed -i.bak 's/^shape: serial$/shape: serial\nstart: unattended/' "$T/ro-u.md" && rm -f "$T/ro-u.md.bak"
MCP='- **MCP:** required `mcp__webflow__*`'
for s in u-a u-und u-untaken u-tried u-over u-mark u-stale; do note $s blocked ro-u -; done
note u-hand in_progress ro-u - 'handed_back: 2026-12-11T00:00+00:00'
for s in u-a u-und u-hand u-untaken u-over u-mark u-stale; do diag $s "$PRE" 2026-12-10T01:00+00:00; done
diag u-tried "$PRE2" 2026-12-12T01:00+00:00
for s in u-a u-hand u-untaken u-tried u-over u-mark u-stale; do sec $s '## Launch' "$MCP"; done
sec u-und '## Needs you' 'Which site?'
mark u-hand 2026-12-11T00:00+00:00 handed-back set-aside "$PRE"
mark u-untaken 2026-12-11T00:00+00:00 handed-back set-aside "$PRE"
mark u-untaken 2026-12-12T00:00+00:00 taken-back set-aside "$PRE"
mark u-tried 2026-12-11T00:00+00:00 handed-back set-aside "$PRE"
mark u-over 2026-12-11T00:00+00:00 handed-back set-aside "$PRE"; mark u-over 2026-12-12T00:00+00:00 overturned set-aside "$PRE"
mark u-over 2026-12-12T00:00+00:00 his set-aside "$PRE" "You overturned the Stops pass's handed-back of 2026-12-11: sign in first"
mark u-mark 2026-12-11T00:00+00:00 his set-aside "$PRE" 'sign in: only you can'
mark u-stale 2026-12-09T00:00+00:00 his set-aside "$PRE" 'stale'
note u-ro gate-pending ro-u 'Read the cohort'
gates u-ro 'credential: read PostHog project 79817 with the key already on this Mac (POSTHOG_PERSONAL_API_KEY), read-only, aggregate counts only, for this task'
note p-felt2 done - 'Try the money path' 'merged: 2026-12-09T00:00+00:00'
sec p-felt2 '## Felt check' '- 2026-12-09T11:00+00:00 open: the PR checks of [[p-felt2]] read green'
needs; ok "$rc" 0 "W9: needs-you reads"
# rt <task>...: each task's first item as owner|route|proposal
rt() { local t o=""; for t in "$@"; do o="$o$(n "next((f\"{i['owner']}|{i.get('route')}|{i['proposal']}\" for i in d['items'] if i['task'] == '$t'), 'absent')"),"; done; printf '%s' "${o%,}"; }
ok "$(rt u-a u-hand u-ro p-felt2 u-stale)" \
  "system|sign-in|None,system|sign-in|None,system|read-only|None,system|felt|None,system|sign-in|None" \
  "W9: a state-A sign-in row, a handed-back unclaimed row, a read-only credential gate and an open Felt check on a plain task are the system's, each with its route; a his mark older than the stop's since does not stand"
ok "$(rt u-und u-untaken u-tried u-over p-felt s-cred)" \
  "his|None|None,his|None|None,his|None|None,his|None|You overturned the Stops pass's handed-back of 2026-12-11: sign in first,his|None|None,his|None|None" \
  "W9: an undeclared, a taken-back, a re-tried and an overturned sign-in row, a carried fix's Felt check and a credential gate that is no read-only read are his, with no route"
ok "$(rt u-mark)|$(it u-mark set-aside why)" "his|sign-in|sign in: only you can|U mark waits for you to sign in to Webflow." \
  "W9: a his mark on a routed stop wins, with its proposal, and leaves its why as it was"
ok "$(it u-hand set-aside act)|$(it u-hand set-aside since)|$(it u-hand set-aside kind)" \
  "wait for a Leg|2026-12-11T00:00:00Z|sign-in" "W9: the handed-back row waits for a Leg, since its handed_back stamp"
ok "$(n "'\n'.join(i['task'] + ': ' + i['why'] for i in d['items'] if i['task'] in ('u-hand', 'u-und', 'u-untaken', 'u-tried', 'u-over'))")" \
  "u-hand: U hand was handed back after a sign-in stop and waits for a session signed in to Webflow to take it.
u-over: U over waits for you to sign in to Webflow: you undid its hand-back.
u-tried: U tried waits for you to sign in to Webflow: it was handed back and stopped on a sign-in again.
u-und: U und waits for you to sign in to Webflow: its Launch section does not name Webflow, so no session can be matched to it.
u-untaken: U untaken waits for you to sign in to Webflow: it was handed back and no session took it." \
  "W9: each of the five new sign-in whys reads its sentence"
ok "$(it u-und set-aside detail)" 'Its ## Launch declares no MCP line for webflow: add "- **MCP:** required `mcp__webflow__*`", then hand it back.
Which site?' "W9: the undeclared row's detail names the Launch line to add, its question on the next line"
ok "$(n 'd["his"] + d["clearing"] == d["count"] == len(d["items"]), {tuple(i)[8:] for i in d["items"] if "route" in i}')" \
  "(True, {('owner', 'since', 'why', 'proposal', 'route')})" "W9: counts still add up, and a route is the last key of a routed item"

echo
if [ "$fail" -eq 0 ]; then echo "needs-you-owner: ALL PASS"; else echo "needs-you-owner: FAILED"; fi
exit "$fail"
