#!/usr/bin/env bash
# p71-5 (ADR 0090 § p71-5): an orient puts its project's stops to him (skills/_shared/scripts/unfinished-rollout.py
# `stop-cards` and `stops-seen`; the orient's § 3.7).
#   O1  `stop-cards --project Demo`: one card per his stop, a gate card holding all its task's gates; each card's rows,
#       options and lands, its recommendation, its skip and its `ask`; the system's set-aside is absent. p72-2: the
#       unsettled live publish makes its sibling gate his too (`sibling`).
#   O1b a spend gate his by rule 2: no proposal, no pick, a skip that holds.
#   O2  cleared[]: only the project's closing lines in [since, until], in ts order, an undone act left out; leftCount.
#   O3  since: the flag, else the project's seen stamp, else now less 7 days; stops-seen keeps the later stamp.
#   O4  Edge: a pick no option opens (As proposed), a Felt check, a take-out on no live rollout, a left-out row.
#   O5  --left-to-repair and --left-to-round leave their cards to the repair and the round, named in leftOut[]; a gate
#       the round did not ask stays.
#   O7  no --project: every his card, and no cleared[].
#   O8  the card builder in-process: a hold, a hand-over and a hold cycle each ask two options; a merge setting and a
#       left-out sign-in row; a repair on no live rollout reports, but As proposed on a task goes to the reshuffle; a
#       `Leave it:` pick on a set-aside or a take-out is that card's own leave option; an overturn's mark picks nothing.
#   O9  a question on the set-aside: Hand it back goes to repair with his words, so a skip leaves it set aside.
#   O11 p72-7 (ADR 0090 § p72-7; orient § 3.7's **His rulings from the needs-you board**): `--board-ruling` lines from
#       the orient's prompt, each one `ruled[]` row. A ruling landing reshuffle or steer takes its card out (`taken`);
#       an option the card no longer offers, a land outside BOARD_LANDS (a repair, Demo's sign-off), a stale skip or
#       askKey, or a words option with no words is `put` and its card stays; a card gone, already taken or of another
#       rollout is `gone`; a line that does not read is `unread`, with one WARN. The parser in-process, and askKey
#       folding the proposal in. No step-done case: the step fixtures live in the SLOW tests/unfinished-rollout.test.sh,
#       and step-done takes the same `taken` path as reshuffle and steer. It runs before O6, which signs d-gate.
#   O6  the cards' writers land: approve-gates and hand-back clear both Demo cards.
#   O10 p72-1's claims (ADR 0090 § p72-1; orient § 3.7's *A claimed act is checked*): Hand it back on a serial chain's
#       sign-in set-aside carries `claims` and a `probe` of the row's Launch cell, the Launch item's namespace (or, on
#       an undeclared row, the Launch-line form of the reason's token); none when it lands repair for a question, on
#       a parallel rollout's sign-in set-aside, or on a set-aside that is no sign-in; Signed in on a left-out sign-in
#       card probes each Launch item, alias and folder null; no other option claims; the unclosed card; a handed-back
#       row marked his.
#   O12 p72-6 (ADR 0090 § p72-6): needs-you carries the Stage's published sign-in holds (`sign-in-hold`): a `sign-in`
#       hold his and carded, a `sign-in-room` one the system's and carded (`stop.once`) only when a Login lacks the
#       sign-in, neither in `stops`; another code and a hold on no live chain are no item.
#   O13 a room hold's card is put once (`stops-seen --put`), with or without a --project; the record outlives a later
#       stamp and a new since; and the file's edges: none, torn, a wrong shape, CHORUS_STATE_DIR.
#   O14 p72-12 (ADR 0090 § p72-12): a parallel set-aside's or gate's card carries `stop.closure`, whether its rollout's
#       engine takes `defer --closure`, and a skip never lands that form. The land, as orient § 3.7 words it from the
#       card: the closure defer drops the task's and its dependant's rows, tree and PR; exit 3 writes nothing; on an
#       engine from before p72-5 the plain defer leaves them. A serial card carries no `closure` (O1).
# One temp vault; HOME, the events dir, the seen file and the lock dirs temp; --now pinned. Fast tier. bash 3.2-compatible.
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset XDG_STATE_HOME CHORUS_STATE_DIR
root=$(pwd -P)
UR="$root/skills/_shared/scripts/unfinished-rollout.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home" THREAD_EVENTS_DIR="$TMP/events" THREAD_NOTE_LOCK_DIR="$TMP/note-locks"
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_ORIENT_SEEN_FILE="$TMP/state/orient-seen.json"
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
mkdir -p "$HOME" "$THREAD_EVENTS_DIR"
T="$TMP/vault/Work/Tasks"; mkdir -p "$T/Archive/Rollouts"
NOW=2026-12-15T00:00:00Z
INVITE='What would make this wrong for you?'

# note <slug> <status> <rollout | -> <heading | -> [frontmatter line]...: a task note of project $P
note() {
  local s=$1 st=$2 ro=$3 h=$4 l; shift 4
  { printf -- '---\ntags: [task]\nstatus: %s\nprojects: ["[[%s]]"]\n' "$st" "$P"
    [ "$ro" = "-" ] || printf 'rollout: "[[%s]]"\n' "$ro"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n'
    [ "$h" = "-" ] || printf '# %s\n\n' "$h"
    printf '## Notes\n\nbody\n'; } > "$T/$s.md"
}
sec() { printf '\n%s\n\n%s\n' "$2" "$3" >> "$T/$1.md"; }
diag() { sec "$1" '## Blocker diagnosis' "### Run 1 ($3)"$'\n\n'"$2"$'\nmore detail'; }
gates() { local s=$1 g out=""; shift; for g in "$@"; do out="$out- $g"$'\n'; done; sec "$s" '## Gated inputs (awaiting sign-off)' "${out%$'\n'}"; }
# chain <slug> <log> <task>...: a live serial rollout of project $P, its Leg log <log>; CELL its Launch cell, XFM a
# frontmatter line more
chain() {
  local s=$1 log=$2 t i=0; shift 2
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nprojects: ["[[%s]]"]\n' "$P"
    [ -n "${XFM:-}" ] && printf '%s\n' "$XFM"
    printf 'shape: serial\nchain_copies: []\nsurfaces:\n  - "vault:Work/%s"\n---\n\n## Notes\n\n' "$s"
    printf '## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n'
    for t in "$@"; do i=$((i + 1)); printf '| %s | [[%s]] | %s | `vault:Work/%s` |\n' "$i" "$t" "${CELL:-\`cc-demo\`}" "$s"; done
    printf '\n## Leg log\n\n%s\n' "$log"; } > "$T/$s.md"
}
key() { python3 -c 'import hashlib, sys; print(hashlib.sha256(f"{sys.argv[1]}\n{sys.argv[2]}".encode()).hexdigest()[:12])' "$1" "$2"; }
mark() {
  local line="- $2 $3 ($4 $(key "$4" "$5"))${6:+: $6}"
  if grep -q '^## Stops pass$' "$T/$1.md"; then printf '%s\n' "$line" >> "$T/$1.md"; else sec "$1" '## Stops pass' "$line"; fi
}
q() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$1" "$2" 2>&1; }
# cards [flag]...: stop-cards at NOW; c <expr> over its JSON as d, K its cards by task
cards() { C=$(python3 "$UR" stop-cards --tasks-dir "$T" --now "$NOW" --gh-bin "$TMP/no-gh" "$@" 2>"$TMP/err"); rc=$?; }
c() { python3 -c 'import json, sys
d = json.loads(sys.argv[1]); K = {x["stop"]["task"]: x for x in d["cards"]}
L = lambda t, f="label": [o.get(f) for o in K[t]["options"]]
print(eval(sys.argv[2]))' "$C" "$1" 2>&1; }
seen() { python3 "$UR" stops-seen "$@" 2>"$TMP/err"; }
L() { printf -- '- %s Leg 1 %s\n' "$1" "$2"; }

# ---- Demo, the serial chain ro-d: a gate his by a mark (with a second, system gate), a marked set-aside, a system one --
P=Demo
SAD='Set aside by Leg 1 of [[ro-d]]:'
chain ro-d "$(L 2026-12-01T00:00+00:00 'began: leg-1 session s0 in cc-demo from /f'
L 2026-12-02T01:00+00:00 'set aside [[d-aside]] (blocked): the copy needs a rewrite'
L 2026-12-03T01:00+00:00 'set aside [[d-gate]] (gate-pending): a sign-off'
L 2026-12-04T01:00+00:00 'set aside [[d-sys]] (blocked): the copy needs a rewrite')" d-aside d-gate d-sys
GP='irreversible: publish the post live on animately.co'; GB='irreversible: announce it on the blog'
note d-gate gate-pending ro-d 'Publish the post'; gates d-gate "$GP" "$GB"
note d-aside blocked ro-d 'Rewrite the copy'; diag d-aside "$SAD the copy needs a rewrite" 2026-12-02T01:00+00:00
note d-sys blocked ro-d 'Rewrite the footer'; diag d-sys "$SAD the copy needs a rewrite" 2026-12-04T01:00+00:00
PG='Sign off: the post is ready. What: the launch post goes live on the site. Goal: the launch lands on Monday. Options: sign off now, or hold it a week.'
PA='Hand it back: the copy was rewritten by hand. What: the new copy is in the note. Goal: the launch copy is ready. Options: hand it back, or defer it.'
mark d-gate 2026-12-05T00:00+00:00 his gate "$GP" "$PG"
mark d-aside 2026-12-05T00:00+00:00 his set-aside "$SAD the copy needs a rewrite" "$PA"

# ---- Other, the serial chain ro-o: a spend gate, his by rule 2 ---------------------------------------------------------
P=Other
chain ro-o "$(L 2026-12-01T00:00+00:00 'began: leg-1 session s0 in cc-demo from /f'
L 2026-12-03T02:00+00:00 'set aside [[o-spend]] (gate-pending): a spend')" o-spend
note o-spend gate-pending ro-o 'Render the trailer'; gates o-spend 'spend: render farm — cap 50 USD'

# ---- Edge: a marked set-aside whose pick names no option; outside any live rollout a take-out, a left-out row and a
# Felt check ----------------------------------------------------------------------------------------------------------
P=Edge
SAE='Set aside by Leg 1 of [[ro-e]]:'
chain ro-e "$(L 2026-12-01T00:00+00:00 'began: leg-1 session s0 in cc-demo from /f'
L 2026-12-02T01:00+00:00 'set aside [[e-aside]] (blocked): the grid needs a call')" e-aside
note e-aside blocked ro-e 'Pick the grid'; diag e-aside "$SAE the grid needs a call" 2026-12-02T01:00+00:00
PE='Ask the designer which grid to keep. What: two grids compete. Goal: one grid ships with the launch. Options: ask now, or keep both.'
mark e-aside 2026-12-05T00:00+00:00 his set-aside "$SAE the grid needs a call" "$PE"
for r in ro-x1 ro-x2 ro-x3; do
  { printf -- '---\ntags: [task, rollout]\nstatus: done\n---\n\n## Notes\n\n'
    printf -- '- 2026-11-0%sT09:00+00:00 take-out: [[e-out]] after 3 Overtime runs (review; it never cleared; no PR; feedback 0123456789ab)\n' "${r#ro-x}"
  } > "$T/Archive/Rollouts/$r.md"
done
note e-out open - 'Split the importer' 'taken_out: 3' 'taken_out_next: you' 'taken_out_of: ["[[ro-x1]]", "[[ro-x2]]", "[[ro-x3]]"]'
NG='irreversible: publish the page live'
note e-left open - 'Publish the page'
sec e-left '## Left out at schedule' "- 2026-11-18 e-left: needs mcp__x__*, which did not read signed in: sign in to x, then /thread:orient --steer
- 2026-11-20 e-left: unsigned gate: $NG; /thread:schedule --tasks e-left asks you to approve it, and chains it once approved"
sec e-left '## Approved gates' "- $NG (approved 2026-11-21, asked ahead at schedule)"
# a carried fix's Felt check (review, merged, Live): his proof, never routed (p72-1), so it stays his
note e-felt review - 'Try the panel' 'merged: 2026-12-09T00:00:00+00:00' 'live: 2026-12-09T05:00:00+00:00'
sec e-felt '## Felt check' '- 2026-12-09T10:00+00:00 open: try [[e-felt]] by hand once it is live'
# the take-out's and the left-out row's texts, as needs-you reads them, for their marks
N=$(python3 "$UR" needs-you --tasks-dir "$T" --now "$NOW" --gh-bin "$TMP/no-gh" 2>/dev/null)
text() { q "$N" "next(i['text'] for i in d['items'] if i['task'] == '$1')"; }
mark e-out 2026-12-01T00:00+00:00 his take-out "$(text e-out)" \
  'Park it: nothing reads the importer now. What: it was taken out three times. Goal: the import waits for the new format. Options: park it, or rewrite it.'
mark e-left 2026-12-01T00:00+00:00 his left-out "$(text e-left)" \
  'Hold it until the launch. What: the page is ready. Goal: it ships with the launch. Options: steer now, or wait.'

# ---- Cleared for you: three Demo acts in the window, and every control ------------------------------------------------
# CL <ts> <act> <key> <home> <project> [more json]
CL() { printf '{"v": 1, "ts": "%s", "host": "h", "rollout": null, "task": null, "kind": "cleared", "act": "%s", "source": "set-aside", "key": "%s", "home": "%s", "why": "w", "project": "%s"%s}\n' \
  "$1" "$2" "$3" "$4" "$5" "${6:+, $6}" >> "$THREAD_EVENTS_DIR/cleared.jsonl"; }
DU='"did": "d", "undo": "python3 -B /r/x.py undo"'
CL 2026-12-12T03:00:00Z waits aaaaaaaaaaa1 c-wait Demo "$DU, \"stopTask\": \"c-wait\", \"stopRollout\": \"ro-d\""
CL 2026-12-11T01:00:00Z signed aaaaaaaaaaa2 c-sign Demo "$DU, \"stopTask\": \"c-sign\", \"stopRollout\": \"ro-d\""
CL 2026-12-11T02:00:00Z parked aaaaaaaaaaa3 c-park 'Other, Demo' '"did": "d", "undo": "none: a park is undone by hand"'
CL 2026-12-01T00:00:00Z signed aaaaaaaaaaa4 c-early Demo "$DU"
CL 2026-12-16T00:00:00Z signed aaaaaaaaaaa5 c-late Demo "$DU"
CL 2026-12-16T01:00:00Z checked aaaaaaaaaab1 c-checked Demo "$DU, \"saw\": \"the checks read green\""   # p72-1's act, after until
SCH="\"did\": \"d\", \"undo\": \"none: take the stamp off [[ro-d]]\", \"placed\": [{\"rollout\": \"ro-d\", \"tasks\": [\"c-run\"]}]"   # p72-10
CL 2026-12-11T03:00:00Z scheduled aaaaaaaaaab2 c-run Demo "$SCH, \"stopTask\": \"c-run\""
CL 2026-12-16T02:00:00Z scheduled aaaaaaaaaab3 c-run-late Demo "$SCH"
CL 2026-12-11T00:00:00Z signed aaaaaaaaaaa6 c-other Other "$DU"
CL 2026-12-11T05:00:00Z left aaaaaaaaaaa7 c-left Demo "$DU"
CL 2026-12-11T06:00:00Z began aaaaaaaaaaa8 c-began Demo '"of": "signed"'
CL 2026-12-11T07:00:00Z rerouted aaaaaaaaaaa9 c-rr Demo "$DU"
CL 2026-12-11T08:00:00Z overturned aaaaaaaaaaa9 C-RR Demo "$DU, \"undoes\": \"rerouted\""
CL 2026-12-12T04:00:00Z overturned aaaaaaaaaaa1 c-wait Demo "$DU, \"undoes\": \"his\""

echo "== O1 the Demo cards"
cards --project Demo --since 2026-12-10T00:00:00Z
ok "$rc|$(c 'd["count"], [x["id"] for x in d["cards"]], [(x["stop"]["task"], x["stop"]["source"]) for x in d["cards"]]')" \
  "0|(2, ['s1', 's2'], [('d-aside', 'set-aside'), ('d-gate', 'gate')])" \
  "O1: two cards, in needs-you order, the system's set-aside absent"
ok "$(c '[[r["label"] for r in x["rows"]] for x in d["cards"]]')" \
  "[['Why', 'Since', 'Proposal', 'What', 'Goal', 'Options', 'If you skip it', 'Your Note'], ['Why', 'Since', 'Proposal', 'What', 'Goal', 'Options', 'If you skip it', 'Your Note']]" \
  "O1: each card's rows, the proposal split into its four parts"
ok "$(c '[(x["rows"][0].get("role"), x["rows"][-1]["text"], x["ask"]["question"].endswith(" " + x["rows"][-1]["text"]), x["stop"]["live"]) for x in d["cards"]]')" \
  "[('why', '$INVITE', True, True), ('why', '$INVITE', True, True)]" "O1: Why is the why row; the Note invites; the ask ends with it; both live"
ok "$(c 'all(set(o) - {"asks_words"} == {"label", "description", "land"} for x in d["cards"] for o in x["options"])')" "True" \
  "O1: every option is its label, description and land (and asks_words when it asks his words)"
ok "$(c 'L("d-gate"), L("d-gate", "land"), L("d-gate", "asks_words")')" \
  "(['Sign off', 'Hold', 'Decline (defer it)', 'Needs a change'], ['approve-gates', 'none', 'defer', 'repair'], [None, None, None, True])" \
  "O1: the gate card's options and lands, no In my words"
ok "$(c 'K["d-gate"]["recommended"], any("Recommended:" in o["description"] for o in K["d-gate"]["options"]), K["d-gate"]["skip"], K["d-gate"]["action"]')" \
  "(None, False, 'Hold', 'Hold?')" "O1: a gate card picks nothing, even with a proposal, and a skip holds"
ok "$(c 'K["d-gate"]["rows"][2]["text"], K["d-gate"]["rows"][6]["text"].startswith("Hold: ")')" "('Sign off: the post is ready', True)" \
  "O1: its proposal is only a row; If you skip it names the hold"
ok "$(c 'K["d-gate"]["gateText"]')" "- $GP
- $GB" "O1: gateText is the whole gated-inputs section, verbatim, its sibling gate too"
ok "$(q "$N" "[(i['owner'], i['why'].rsplit(' waits for ', 1)[-1]) for i in d['items'] if i['task'] == 'd-gate']")" \
  "[('his', 'your yes, since its gate publishes a change you have not settled.'), ('his', 'a sign-off taken together with another gate of its task, which the Stops pass cannot sign.')]" \
  "O1 (p72-2): the unsettled live publish is his, and its sibling gate reads his too, waiting on the sign-off taken with it"
ok "$(c 'K["d-gate"]["more"][-1]["label"], K["d-gate"]["more"][-1]["text"] == K["d-gate"]["gateText"], len(K["d-gate"]["stop"]["keys"])')" \
  "('Gated inputs', True, 2)" "O1: … in More too, and the card holds both gates' keys"
ok "$(c '[o["label"] for o in K["d-gate"]["ask"]["options"]], K["d-gate"]["ask"]["header"], K["d-gate"]["ask"]["multiSelect"], "Its gated inputs are printed above." in K["d-gate"]["ask"]["question"]')" \
  "(['Sign off', 'Hold', 'Decline (defer it)'], 'Sign-off', False, True)" "O1: the gate's ask: no words option, its header, its gates printed above"
ok "$(c 'L("d-aside"), L("d-aside", "land"), K["d-aside"]["options"][-1].get("asks_words")')" \
  "(['Hand it back', 'Leave it set aside', 'Defer it', 'Needs a change'], ['hand-back', 'none', 'defer', 'repair'], True)" \
  "O1: the set-aside's pick moves first; Needs a change asks his words"
ok "$(c 'K["d-aside"]["recommended"], K["d-aside"]["options"][0]["description"].endswith(" Recommended: the copy was rewritten by hand"), K["d-aside"]["skip"], K["d-aside"]["action"]')" \
  "('Hand it back', True, 'Hand it back', 'Hand it back?')" "O1: … recommended with its reason, and a skip hands it back"
ok "$(c 'K["d-aside"]["ask"]["question"]')" \
  "Rewrite the copy stopped while being built. Proposed: Hand it back: the copy was rewritten by hand. $INVITE" \
  "O1: the set-aside's ask question, led by its why, which names it"
ok "$(c '[x["stop"]["task"] for x in d["cards"] if "closure" in x["stop"]]')" "[]" "O1 (p72-12): a chain's cards carry no closure"

echo "== O1b a spend gate"
cards --project Other --since 2026-12-10T00:00:00Z
ok "$(c '[(x["stop"]["task"], x["recommended"], x["skip"], [r["label"] for r in x["rows"]]) for x in d["cards"]]')" \
  "[('o-spend', None, 'Hold', ['Why', 'Since', 'If you skip it', 'Your Note'])]" "O1b: no proposal, no Proposal row, no pick, a skip that holds"

echo "== O2 cleared[]"
cards --project Demo --since 2026-12-10T00:00:00Z
ok "$(c '[(l["n"], l["act"], l["task"], l["rollout"], l["undo"]) for l in d["cleared"]], d["leftCount"]')" \
  "([(1, 'signed', 'c-sign', 'ro-d', 'python3 -B /r/x.py undo'), (2, 'parked', 'c-park', None, 'none: a park is undone by hand'), (3, 'scheduled', 'c-run', None, 'none: take the stamp off [[ro-d]]'), (4, 'waits', 'c-wait', 'ro-d', 'python3 -B /r/x.py undo')], 1)" \
  "O2: the window's Demo acts in ts order with their undos; before since, after until (a p72-1 checked line and a p72-10 scheduled one too), another project, left, began and an undone act are absent"
ok "$(c 'sorted(d["cleared"][0])')" "['act', 'did', 'n', 'rollout', 'task', 'ts', 'undo']" "O2: a cleared line's keys"

echo "== O3 since"
cards --project Demo
ok "$(c 'd["since"], d["sinceFrom"], d["until"]')" "('2026-12-08T00:00:00Z', 'default', '2026-12-15T00:00:00Z')" "O3: no stamp: now less 7 days"
seen --project Demo --at 2026-12-11T01:30:00Z >/dev/null; ok "$?" 0 "O3: stops-seen writes the stamp"
seen --project Other --at 2026-12-01T00:00:00Z >/dev/null
seen --project '[[Demo]]' --at 2026-12-10T00:00:00Z >/dev/null
cards --project Demo
ok "$(c 'd["since"], d["sinceFrom"], [l["act"] for l in d["cleared"]]')" "('2026-12-11T01:30:00Z', 'seen', ['parked', 'scheduled', 'waits'])" \
  "O3: the seen stamp is the window's start, and an earlier --at leaves it"
ok "$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1])))' "$THREAD_ORIENT_SEEN_FILE")" \
  "{'v': 1, 'projects': {'demo': '2026-12-11T01:30:00Z', 'other': '2026-12-01T00:00:00Z'}}" "O3: one stamp per project"
cards --project Demo --since 2026-12-01T00:00:00Z; ok "$(c 'd["sinceFrom"]')" flag "O3: --since wins"
seen --project Demo --at nonsense; ok "$?|$(cat "$TMP/err")" "2|unfinished-rollout: --at nonsense: not an ISO time" "O3: a bad --at exits 2"
cards --project Demo --since nonsense; ok "$rc|$C" "2|" "O3: a bad --since exits 2, no stdout"

echo "== O4 Edge"
cards --project Edge
ok "$(c '[x["stop"]["task"] for x in d["cards"]]')" "['e-aside', 'e-left', 'e-out', 'e-felt']" "O4: the Edge cards, in needs-you order"
ok "$(c 'L("e-aside"), L("e-aside", "land"), K["e-aside"]["recommended"], K["e-aside"]["skip"]')" \
  "(['As proposed', 'Leave it set aside', 'Hand it back', 'Defer it', 'Needs a change'], ['repair', 'none', 'hand-back', 'defer', 'repair'], 'As proposed', 'Leave it set aside')" \
  "O4: a pick no option opens is As proposed, through repair, so a skip leaves it set aside"
ok "$(c 'K["e-aside"]["options"][0]["description"]')" \
  "Ask the designer which grid to keep. Recommended: one grid ships with the launch" "O4: … its description the pick, its reason the Goal"
ok "$(c 'L("e-felt"), L("e-felt", "land"), L("e-felt", "asks_words"), K["e-felt"]["recommended"], K["e-felt"]["skip"], [o["label"] for o in K["e-felt"]["ask"]["options"]]')" \
  "(['Leave it open', 'Passed', 'Failed', 'In my words'], ['none', 'felt-passed', 'felt-failed', 'report'], [None, True, True, True], None, 'Leave it open', ['Leave it open', 'Passed', 'Failed'])" \
  "O4: a Felt check: no pick, a skip leaves it open, In my words reports"
ok "$(c 'K["e-out"]["stop"]["live"], L("e-out"), sorted(set(L("e-out", "land"))), K["e-out"]["recommended"], K["e-out"]["skip"]')" \
  "(False, ['Park it', 'Run it again', 'Rewrite it', 'Drop it', 'Leave it for now', 'In my words'], ['none', 'reshuffle'], 'Park it', 'Park it')" \
  "O4: a take-out on no live rollout: its pick first, every land the reshuffle's or none"
ok "$(c '[o["label"] for o in K["e-out"]["ask"]["options"]], "Or say: Leave it for now." in K["e-out"]["ask"]["question"], K["e-out"]["ask"]["header"]')" \
  "(['Park it', 'Run it again', 'Rewrite it', 'Drop it'], True, 'Taken out')" "O4: … four asked, the fifth named in the question"
ok "$(c 'L("e-left"), L("e-left", "land"), K["e-left"]["skip"]')" \
  "(['As proposed', 'Leave it', 'Schedule it', 'In my words'], ['reshuffle', 'none', 'steer', 'reshuffle'], 'As proposed')" \
  "O4: a left-out row: As proposed and In my words go to the reshuffle, Schedule it to the steer"

echo "== O5 left to the repair, left to the round"
cards --project Demo --left-to-repair '[[ro-d]]'
ok "$(c 'd["count"], d["leftOut"]')" \
  "(0, [{'rollout': 'ro-d', 'task': 'd-aside', 'source': 'set-aside', 'why': 'left to the repair beside this session'}, {'rollout': 'ro-d', 'task': 'd-gate', 'source': 'gate', 'why': 'left to the repair beside this session'}])" \
  "O5: --left-to-repair leaves that rollout's stops to the repair"
cards --project Demo --left-to-round '[[d-gate]]'
ok "$(c '[(x["id"], x["stop"]["task"]) for x in d["cards"]], d["leftOut"]')" \
  "([('s1', 'd-aside')], [{'rollout': 'ro-d', 'task': 'd-gate', 'source': 'gate', 'why': \"left to orient-all's round\"}])" \
  "O5: --left-to-round leaves the gate it names to orient-all's round"
cards --project Demo --left-to-round d-other
ok "$(c '[x["stop"]["task"] for x in d["cards"]], d["leftOut"]')" "(['d-aside', 'd-gate'], [])" \
  "O5: … and a gate the round did not ask stays the orient's"

echo "== O7 no --project"
cards --since 2026-12-10T00:00:00Z
ok "$(c 'd["count"], d["cleared"], d["leftCount"], d["projects"]')" "(7, [], 0, [])" "O7: every his card, and no cleared[]"

echo "== O8 the card builder in-process"
ok "$(python3 - "$UR" "$T" <<'PY' 2>&1
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("ur", sys.argv[1]); ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
rr = ur.load_rr(); T = Path(sys.argv[2]); walk = rr._walk_of(T)
def item(source, kind, proposal=None):
    i = ur.needs_you_item(kind, source, "ro-gone", "Demo", "h-task", "text", "act", owner="his", why="It waits.")
    i["proposal"] = proposal
    return i
for src in ("hold", "hand-over", "hold-cycle"):
    c = ur.stop_card(rr, T, walk, [item(src, "hands-on", "Leave it: it clears by itself.")])
    print(src, [o["label"] for o in c["ask"]["options"]], [o["land"] for o in c["options"]], c["skip"])
for src, kind in (("merge-setting", "hands-on"), ("left-out", "sign-in")):
    c = ur.stop_card(rr, T, walk, [item(src, kind)])
    print(src, [(o["label"], o["land"]) for o in c["options"]], c["skip"], [o["label"] for o in c["ask"]["options"]])
c = ur.stop_card(rr, T, walk, [item("set-aside", "blocked", "Ask the designer. Goal: one grid ships.")])
print("set-aside", [(o["label"], o["land"]) for o in c["options"]][:1], c["skip"])
for src, kind in (("set-aside", "blocked"), ("take-out", "hands-on")):
    c = ur.stop_card(rr, T, walk, [item(src, kind, "Leave it: it clears by itself.")])
    print(src, "Leave it:", c["recommended"], c["options"][0]["land"], c["skip"])
o = "You overturned the Stops pass's his of 2026-12-10: try it once more"
c = ur.stop_card(rr, T, walk, [item("set-aside", "blocked", o)])
print("overturn", c["recommended"], c["options"][0]["label"], c["skip"], [r["text"] for r in c["rows"] if r["label"] == "Proposal"] == [o],
      c["ask"]["question"].startswith(f"It waits. {o}."))
PY
)" "hold ['Leave it', 'Needs a change'] ['none', 'report'] Leave it
hand-over ['Leave it', 'Needs a change'] ['none', 'report'] Leave it
hold-cycle ['Leave it', 'Needs a change'] ['none', 'report'] Leave it
merge-setting [('Leave it', 'none'), ('Restore', 'restore'), ('Dismiss (keep the change)', 'dismiss'), ('In my words', 'report')] Leave it ['Leave it', 'Restore', 'Dismiss (keep the change)']
left-out [('Leave it for after you sign in', 'none'), ('Signed in', 'steer'), ('In my words', 'reshuffle')] Leave it for after you sign in ['Leave it for after you sign in', 'Signed in']
set-aside [('As proposed', 'reshuffle')] As proposed
set-aside Leave it: Leave it set aside none Leave it set aside
take-out Leave it: Leave it for now none Leave it for now
overturn None Leave it set aside Leave it set aside True True" \
  "O8: a hold, a hand-over and a hold cycle ask two options (a repair on no live rollout reports); a merge setting; a sign-in row; As proposed on no live rollout goes to the reshuffle; Leave it: is the card's own leave option; an overturn is a Proposal row, no pick"

echo "== O9 a set-aside with a question"
sec d-aside '## Needs you' 'Which copy should ship?'
cards --project Demo --since 2026-12-10T00:00:00Z
ok "$(c 'K["d-aside"]["stop"]["question"], K["d-aside"]["options"][0]["land"], K["d-aside"]["options"][0].get("asks_words"), K["d-aside"]["skip"]')" \
  "('Which copy should ship?', 'repair', True, 'Leave it set aside')" "O9: Hand it back takes his answer through repair, so a skip leaves it set aside"

echo "== O11 p72-7: a needs-you ruling from the orient's prompt"
BRL='The needs-you board took his ruling on'
cards --project Edge
AK=$(c 'K["e-left"]["stop"]["askKey"]')
ok "$rc|$(c 'd["ruled"]')|$(c 'all(len(x["stop"]["askKey"]) == 12 and set(x["stop"]["askKey"]) <= set("0123456789abcdef") for x in d["cards"])')" \
  "0|[]|True" "O11: no --board-ruling: ruled[] is empty, and each card's stop carries a 12-hex askKey"
cards --project Edge --board-ruling "$BRL [[e-aside]] in [[ro-zz]]: Leave it set aside." \
  --board-ruling "$BRL [[e-out]] in [[ro-x3]]: Park it; his words: not this year." --board-ruling "$BRL [[e-out]]: Run it again." \
  --board-ruling "$BRL [[e-left]]: Schedule it." --board-ruling "$BRL [[e-aside]] in [[ro-e]]: As proposed." \
  --board-ruling "$BRL [[e-felt]]: Run it again." --board-ruling "$BRL [[e-none]]: Park it." --board-ruling "$BRL nothing"
ok "$rc|$(c '[(r["task"], r["status"]) for r in d["ruled"]]')" \
  "0|[('e-aside', 'gone'), ('e-out', 'taken'), ('e-out', 'gone'), ('e-left', 'taken'), ('e-aside', 'put'), ('e-felt', 'put'), ('e-none', 'gone'), (None, 'unread')]" \
  "O11: one ruled[] row per line, in order"
ok "$(c '[r["why"] for r in d["ruled"] if r["status"] in ("gone", "unread")]')" \
  "['no stop card of his on it now', 'an earlier line took its card', 'no stop card of his on it now', 'the line does not read']" \
  "O11: gone names another rollout's line, an earlier take and no card; unread names the line"
ok "$(c '[(r["option"], r["land"], r["words"], r["rollout"], r["card"]["stop"]["task"], r["why"]) for r in d["ruled"] if r["status"] == "taken"]')" \
  "[('Park it', 'reshuffle', 'not this year', 'ro-x3', 'e-out', None), ('Schedule it', 'steer', None, None, 'e-left', None)]" \
  "O11: a take-out's Park it with his words lands reshuffle, and a left-out row's Schedule it the steer, each card riding whole"
ok "$(c '[(r["why"], r["cardIds"], r["card"]) for r in d["ruled"] if r["status"] == "put"]')" \
  "[('As proposed lands repair, which this orient takes only from its own card', ['s1'], None), ('its card no longer offers Run it again', ['s2'], None)]" \
  "O11: As proposed on a live rollout's set-aside lands repair, and an option the card does not offer: each put, its card kept"
ok "$(c '[x["stop"]["task"] for x in d["cards"]], [x["id"] for x in d["cards"]], d["count"], sum(w.startswith("WARN: --board-ruling") for w in d["warns"])')|$(grep -c '^WARN: --board-ruling' "$TMP/err")" \
  "(['e-aside', 'e-felt'], ['s1', 's2'], 2, 1)|1" "O11: the taken cards leave cards[] and count; the unread line warns once"
cards --project Edge --board-ruling "$BRL [[e-out]]: Drop it (his skip)." --board-ruling "$BRL [[e-out]] (asked 000000000000): Park it." \
  --board-ruling "$BRL [[e-out]]: In my words." \
  --board-ruling "$BRL [[e-left]] (asked $AK): As proposed (his skip). Context only: its card is put again at § 3.7."
ok "$rc|$(c '[(r["status"], r["why"]) for r in d["ruled"]]')" \
  "0|[('put', 'the proposal changed since you skipped it'), ('put', 'the stop or its proposal changed since you ruled on it'), ('put', 'In my words takes your words, and the line carries none'), ('taken', None)]" \
  "O11: a skip of what is no longer the card's skip, an askKey that is not the card's and a words option with no words are put"
ok "$(c 'd["ruled"][3]["skip"], d["ruled"][3]["option"], d["ruled"][3]["asked"], d["ruled"][3]["land"], d["ruled"][3]["words"]')" \
  "(True, 'As proposed', '$AK', 'reshuffle', None)" "O11: his skip of the card's own skip, its askKey matching, lands; the old tail is dropped"
ok "$(c '[x["stop"]["task"] for x in d["cards"]], d["count"]')" "(['e-aside', 'e-out', 'e-felt'], 3)" "O11: only the taken card leaves"
cards --project Demo --board-ruling "$BRL [[d-gate]] in [[ro-d]]: Sign off."
ok "$rc|$(c '[(r["status"], "approve-gates" in r["why"], r["cardIds"]) for r in d["ruled"]], [x["stop"]["task"] for x in d["cards"]], d["count"]')" \
  "0|([('put', True, ['s2'])], ['d-aside', 'd-gate'], 2)" "O11: a sign-off on a prompt is never taken: put, the gate card kept (ADR 0008)"
ok "$(python3 - "$UR" "$T" "$BRL" <<'PY' 2>&1
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("ur", sys.argv[1]); ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
rr = ur.load_rr(); T = Path(sys.argv[2]); walk = rr._walk_of(T); B = sys.argv[3]
print(ur.BOARD_RULING == B)
def show(line):
    r = ur.parse_board_ruling(rr, line)
    return None if r is None else (r["task"], r["rollout"], r["asked"], r["option"], r["skip"], r["words"])
for rest in ("[[t-a]]: Park it; his words: drop it; then. Later: maybe.", "[[t-a]] in [[ro-a]] (asked 0123456789ab): Park it.",
             "[[t-a]]: Park it (his skip).", "[[t-a]]: Park it",
             "[[t-a]]: In my words; his words: soon. Context only: its card is put again at § 3.7."):
    print(show(f"{B} {rest}"))
print(show("The board took his ruling on [[t-a]]: Park it."))
def item(proposal):
    i = ur.needs_you_item("blocked", "set-aside", "ro-gone", "Demo", "h-task", "text", "act", owner="his", why="It waits.")
    i["proposal"] = proposal
    return i
k = lambda p: ur.stop_card(rr, T, walk, [item(p)])["stop"]["askKey"]
print(k("Leave it set aside: a.") != k("Hand it back: a."), k("Leave it set aside: a.") == k("Leave it set aside: a."))
PY
)" "True
('t-a', None, None, 'Park it', False, 'drop it; then. Later: maybe')
('t-a', 'ro-a', '0123456789ab', 'Park it', False, None)
('t-a', None, None, 'Park it', True, None)
('t-a', None, None, 'Park it', False, None)
('t-a', None, None, 'In my words', False, 'soon')
None
True True" \
  "O11: the parser splits at the first '; his words: ', strips one dot, a skip and the old tail; askKey folds the proposal in"

echo "== O6 the writers land"
python3 "$RR" approve-gates --tasks d-gate --rollout "$T/ro-d.md" --tasks-dir "$T" >/dev/null 2>"$TMP/err"; ok "$?" 0 "O6: approve-gates signs the gate card's task"
python3 "$RR" hand-back --tasks d-aside --tasks-dir "$T" >/dev/null 2>"$TMP/err"; ok "$?" 0 "O6: hand-back hands the set-aside back"
cards --project Demo --since 2026-12-10T00:00:00Z
ok "$rc|$(c 'd["count"]')" "0|0" "O6: no Demo card is left"

echo "== O10 p72-1: a claimed act carries its probe"
P=Route
PRE() { printf 'Set aside by Leg 1 of [[%s]]: preflight: %s did not answer' "$1" "$2"; }
MCPW='- **MCP:** required `mcp__webflow__*`'
# ro-h, run by hand from /f: a declared sign-in row, one with a question, and a set-aside that is no sign-in (his by a mark)
CELL='`cc-demo` from `/f`' chain ro-h "$(L 2026-12-01T00:00+00:00 'began: leg-1 session s0 in cc-demo from /f'
L 2026-12-02T01:00+00:00 'set aside [[h-in]] (blocked): preflight'
L 2026-12-02T01:00+00:00 'set aside [[h-q]] (blocked): preflight'
L 2026-12-02T01:00+00:00 'set aside [[h-plain]] (blocked): the copy')" h-in h-q h-plain
for x in h-in h-q; do note $x blocked ro-h -; diag $x "$(PRE ro-h webflow)" 2026-12-02T01:00+00:00; sec $x '## Launch' "$MCPW"; done
sec h-q '## Needs you' 'Which Webflow site?'
note h-plain blocked ro-h 'Rewrite the hero'; diag h-plain 'Set aside by Leg 1 of [[ro-h]]: the copy needs a rewrite' 2026-12-02T01:00+00:00
mark h-plain 2026-12-05T00:00+00:00 his set-aside 'Set aside by Leg 1 of [[ro-h]]: the copy needs a rewrite' 'Leave it set aside: the copy waits on the brief'
# ro-v, started unattended from /g: an undeclared sign-in row, and a row the Stops pass handed back, marked his
XFM='start: unattended' CELL='`cc-web` from `/g`' chain ro-v "$(L 2026-12-01T00:00+00:00 'began: leg-1 session s0 in cc-web from /g'
L 2026-12-02T01:00+00:00 'set aside [[v-und]] (blocked): preflight')" v-und v-hb
note v-und blocked ro-v -; diag v-und "$(PRE ro-v mcp__claude_ai_Webflow)" 2026-12-02T01:00+00:00; sec v-und '## Launch' "$MCPW"
note v-hb in_progress ro-v - 'handed_back: 2026-12-03T00:00+00:00'; diag v-hb "$(PRE ro-v webflow)" 2026-12-02T01:00+00:00
sec v-hb '## Launch' "$MCPW"
mark v-hb 2026-12-03T00:00+00:00 handed-back set-aside "$(PRE ro-v webflow)"
mark v-hb 2026-12-04T00:00+00:00 his set-aside "$(PRE ro-v webflow)" \
  'Take over the open Leg: /thread:repair [[ro-v]] takes it over, and the row then runs or is set aside'
# ro-c, every row done and its Complete never run, run by hand: an unclosed chain
chain ro-c "$(L 2026-12-01T00:00+00:00 'began: leg-1 session s0 in cc-demo from /f'
L 2026-12-01T05:00+00:00 'closed: leg-1')" c-done
note c-done done ro-c 'Done row' 'leg: 1'
# a parallel rollout's sign-in set-aside, and a left-out sign-in row with two Launch items
{ printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nprojects: ["[[Route]]"]\n---\n\n## Notes\n\n'
  printf 'Project root: `%s`\n\n## Queue\n\n| # | Task |\n|---|---|\n| 1 | [[p-in]] |\n' "$TMP"; } > "$T/ro-p.md"
note p-in blocked ro-p -; diag p-in 'preflight: webflow did not answer' 2026-12-02T01:00+00:00; sec p-in '## Launch' "$MCPW"
note r-left open - 'Publish the page'
sec r-left '## Left out at schedule' '- 2026-11-18 r-left: needs mcp__webflow__*, which did not read signed in: sign in to webflow, then /thread:orient --steer'
sec r-left '## Launch' "$MCPW"$'\n- **MCP:** required `mcp__posthog__*`'
cards --project Route
ok "$rc" 0 "O10: stop-cards reads"
ok "$(c '[(o["claims"], o["probe"]) for o in K["h-in"]["options"] if o["label"] == "Hand it back"][0]')" \
  "('sign-in', [{'server': 'webflow', 'namespace': 'mcp__webflow__*', 'alias': 'cc-demo', 'folder': '/f'}])" \
  "O10: Hand it back on a declared sign-in row claims sign-in, its probe the server, the Launch item and the row's alias and folder"
ok "$(c '[o for o in K["v-und"]["options"] if o["label"] == "Hand it back"][0]["probe"]')" \
  "[{'server': 'claude_ai_webflow', 'namespace': 'mcp__claude_ai_Webflow__*', 'alias': 'cc-web', 'folder': '/g'}]" \
  "O10: on an undeclared row the namespace is the Launch-line form of the reason's token"
ok "$(c '[(o["label"], o["land"], "claims" in o) for o in K["h-q"]["options"] if o["label"] == "Hand it back"], [("claims" in o) for o in K["h-plain"]["options"]]')" \
  "([('Hand it back', 'repair', False)], [False, False, False, False])" \
  "O10: none when Hand it back lands repair for a question, nor on a set-aside that is no sign-in"
ok "$(python3 - "$UR" "$T" <<'PY' 2>&1
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("ur", sys.argv[1]); ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
rr = ur.load_rr(); T = Path(sys.argv[2]); walk = rr._walk_of(T)
i = ur.needs_you_item("sign-in", "set-aside", "ro-p", "Route", "p-in", "preflight: webflow did not answer", "hand back or defer",
                      owner="his", why="It waits.")
print([(o["label"], o["land"], "claims" in o) for o in ur.stop_card(rr, T, walk, [i])["options"] if o["label"] == "Hand it back"])
PY
)" "[('Hand it back', 'hand-back', False)]" "O10: none on a parallel rollout's sign-in set-aside (no chain row, so no Launch cell)"
ok "$(c '[(o["claims"], o["probe"]) for o in K["r-left"]["options"] if o["label"] == "Signed in"]')" \
  "[('sign-in', [{'server': 'webflow', 'namespace': 'mcp__webflow__*', 'alias': None, 'folder': None}, {'server': 'posthog', 'namespace': 'mcp__posthog__*', 'alias': None, 'folder': None}])]" \
  "O10: Signed in on a left-out sign-in card probes each Launch item, alias and folder null"
ok "$(c 'sorted((x["stop"]["task"] or x["stop"]["rollout"], o["label"]) for x in d["cards"] for o in x["options"] if "claims" in o)')" \
  "[('h-in', 'Hand it back'), ('r-left', 'Signed in'), ('v-und', 'Hand it back')]" "O10: no other option of any card claims"
ok "$(c '[(x["stop"]["source"], x["stop"]["rollout"], [(o["label"], o["land"]) for o in x["options"]], x["ask"]["header"]) for x in d["cards"] if x["stop"]["source"] == "unclosed"]')" \
  "[('unclosed', 'ro-c', [('Leave it', 'none'), ('Needs a change', 'repair')], 'Unclosed')]" "O10: the unclosed card: Leave it, or Needs a change through repair"
ok "$(c 'L("v-hb"), L("v-hb", "land")')" "(['As proposed', 'Leave it', 'Needs a change'], ['repair', 'none', 'repair'])" \
  "O10: a handed-back row marked his: As proposed through repair, Leave it, Needs a change, none claiming"

echo "== O12 p72-6: the Stage's sign-in holds"
P=Held
for x in s r alone ok; do
  chain ro-$x "$(L 2026-12-01T00:00+00:00 'began: leg-1 session s0 in cc-demo from /f')" $x-row; note $x-row open ro-$x "Row $x"
done
HOLDS="$HOME/.local/state/chorus/stage/sign-in-holds.json"; mkdir -p "$(dirname "$HOLDS")"
# holds <file> [ro-r's since] [ro-r's signed_out, comma-joined]: the Stage's file, Chorus's shape (its ADR 0116); ro-r's
# hold is a long one (five Logins, a deep folder), as a Stage Board refuses a row over 300 characters
FOLDER=/Users/demo/repos/workspaces-rollout/animately-website
holds() {
  python3 - "$1" "${2:-2026-12-13T00:00:00Z}" "${3-work,studio,home,animately,personal}" "$FOLDER" <<'PY'
import json, sys
def h(slug, code, servers, out, launch, since="2026-12-12T00:00:00Z"):
    return {"slug": slug, "code": code, "on": "him" if code == "sign-in" else "system", "words": f"{slug} words · as the Stage says",
            "servers": servers, "signed_out": out, "signed_in": [] if code == "sign-in" else ["dummy"], "launch": launch,
            "since": since}
json.dump({"at": "2026-12-14T00:00:00Z", "holds": [
    h("ro-s", "sign-in", ["webflow", "posthog"], ["work", "home"], "cc-web"),
    h("RO-R", "sign-in-room", ["webflow", "my_server"], sys.argv[3].split(","), sys.argv[4], sys.argv[2]),
    h("ro-alone", "sign-in-room", ["webflow", "posthog", "figma", "notion"], [], None),
    h("ro-ok", "sign-in-trial", ["webflow"], ["work"], "cc-web"), h("ro-ok", "room-unread", [], [], "cc-web"),
    h("ro-gone", "sign-in", ["webflow"], ["work"], "cc-web"), {"code": "sign-in"}, 7]}, open(sys.argv[1], "w"))
PY
}
# ny: needs-you at NOW into N; H its sign-in-hold items
ny() { N=$(python3 "$UR" needs-you --tasks-dir "$T" --now "$NOW" --gh-bin "$TMP/no-gh" 2>"$TMP/err"); rc=$?; }
H="[i for i in d['items'] if i['source'] == 'sign-in-hold']"
HELD='[(x["stop"]["rollout"], x["stop"]["kind"]) for x in d["cards"] if x["stop"]["source"] == "sign-in-hold"]'
ny; REST=$(q "$N" "d['count'], d['his'], d['clearing']")
holds "$HOLDS"; ny
ok "$rc|$(q "$N" "[(i['rollout'], i['kind'], i['owner'], i['since'], i['project'], i['task']) for i in $H]")" \
  "0|[('ro-alone', 'sign-in-room', 'system', '2026-12-12T00:00:00Z', 'Held', None), ('ro-r', 'sign-in-room', 'system', '2026-12-13T00:00:00Z', 'Held', None), ('ro-s', 'sign-in', 'his', '2026-12-12T00:00:00Z', 'Held', None)]" \
  "O12: one item per published hold on a live chain; a trial, an unread room, a hold on no live chain and a torn entry are none"
ok "$(q "$N" "(d['count'] - 3, d['his'] - 1, d['clearing'] - 2), d['his'] + d['clearing'] == d['count']")" "($REST, True)" \
  "O12: the sign-in hold joins his, the two room holds clearing"
ok "$(q "$N" "' | '.join(i['why'] for i in $H)")" \
  "The Held rollout waits for room: no Login signed in to Figma, Notion, Posthog and 1 more can take a session now, and it starts by itself once one can. | The Held rollout waits for room: no Login signed in to \`my_server\` and Webflow can take a session now, and it starts by itself once one can, or sooner if you sign in on another Login. | The Held rollout waits for you to sign in to Posthog and Webflow." \
  "O12: each why names its servers, three at most and an odd name as published, and what it waits for"
ok "$(q "$N" "[(i['text'], i['detail'], bool(i['act']), i['servers'], i['signed_out'], i['signed_in'], i['launch']) for i in $H][2]")" \
  "('sign-in hold on [[ro-s]]: sign-in, for posthog, webflow', 'ro-s words · as the Stage says', True, ['webflow', 'posthog'], ['work', 'home'], [], 'cc-web')" \
  "O12: its text names the chain, the code and the servers; its detail is the Stage's words; its own four keys"
S=$(python3 "$UR" stops --tasks-dir "$T" --now "$NOW" --gh-bin "$TMP/no-gh" 2>"$TMP/err")
ok "$(q "$S" "[s['rollout'] for s in d['stops'] if s['source'] == 'sign-in-hold'], d['due'] == sum(s['held'] is None or bool(s.get('unseen')) for s in d['stops']), [w for w in d['warns'] if 'sign-in' in w]")" \
  "([], True, [])" "O12: stops lists none, counts none due and warns of none: no pass can clear one"
cards --project Held
ok "$rc|$(c "$HELD")|$(c '[x["stop"].get("once") for x in d["cards"]]')" "0|[('ro-r', 'sign-in-room'), ('ro-s', 'sign-in')]|[True, None]" \
  "O12: two cards; the room hold nobody lacks has none; only the room hold's is put once"
ok "$(c '[([(o["label"], o["land"]) for o in x["options"]], x["skip"], x["recommended"], [o["label"] for o in x["ask"]["options"]], x["ask"]["header"]) for x in d["cards"]] == [([("Leave it", "none"), ("I'"'"'ll sign in", "none"), ("In my words", "report")], "Leave it", None, ["Leave it", "I'"'"'ll sign in"], "Sign-in")] * 2')" \
  "True" "O12: Leave it (the skip), I'll sign in and In my words, on both; the ask offers two"
ok "$(c '[[(r["label"], r["text"]) for r in x["rows"][2:4]] for x in d["cards"]]')|$(c '[len(r["text"]) for x in d["cards"] for r in x["rows"] if len(r["text"]) > 300]')" \
  "[[('Sign in on', 'work, studio, home, animately, personal'), ('Open', 'a Session in \`$FOLDER\`')], [('Sign in on', 'work, home'), ('Open', 'a \`cc-web\` Session')]]|[]" \
  "O12: the card's rows name every Login that lacks it and what to open, and none is over a Stage Board's 300 characters"
ok "$(c '" | ".join(x["ask"]["question"].split(". ", 1)[1] for x in d["cards"])')" \
  "Sign in on work, studio, home, animately or personal: open a Session in \`$FOLDER\` and use its card's Sign in. $INVITE | Sign in on work or home: open a \`cc-web\` Session and use its card's Sign in. $INVITE" \
  "O12: the ask, which shows no rows, names them after the why"
RK=$(c '[x["stop"]["keys"][0] for x in d["cards"] if x["stop"]["kind"] == "sign-in-room"][0]')
cards; ok "$(c "$HELD")" "[('ro-r', 'sign-in-room'), ('ro-s', 'sign-in')]" "O12: the same two with no --project (Thursday's sitting)"

echo "== O13 a room hold's card is put once, and the file's edges"
seen --project Held --at 2026-12-14T00:00:00Z --put "$RK" >/dev/null; ok "$?" 0 "O13: stops-seen --put records the card"
cards --project Held; ny
ok "$(c "$HELD")|$(q "$N" "[i['rollout'] for i in $H]")" "[('ro-s', 'sign-in')]|['ro-alone', 'ro-r', 'ro-s']" \
  "O13: the room hold's card is not put again, and needs-you still lists the hold; his sign-in hold stays carded"
seen --project Held --at 2026-12-14T12:00:00Z >/dev/null
holds "$HOLDS" 2026-12-14T10:00:00Z third; cards --project Held
ok "$(c "$HELD")|$(python3 -c 'import json, sys; d = json.load(open(sys.argv[1])); print(d["v"], d["projects"]["held"], d["put"])' "$THREAD_ORIENT_SEEN_FILE")" \
  "[('ro-s', 'sign-in')]|1 2026-12-14T12:00:00Z {'$RK': '2026-12-14T00:00:00Z'}" \
  "O13: a later stamp keeps the record, and a new since and other Logins are the same suggestion"
rm -f "$THREAD_ORIENT_SEEN_FILE"
seen --at 2026-12-14T00:00:00Z --put "$RK" >/dev/null; r1=$?
cards; ok "$r1|$(c "$HELD")" "0|[('ro-s', 'sign-in')]" "O13: --put needs no --project"
for bad in '' "--put nope"; do
  # shellcheck disable=SC2086
  seen --at 2026-12-14T00:00:00Z $bad >/dev/null; ok "$?|$(grep -c '^unfinished-rollout: ' "$TMP/err")" "2|1" "O13: stops-seen ${bad:-with neither flag} exits 2"
done
for body in '{"holds": [' '{"holds": "x"}'; do
  printf '%s' "$body" > "$HOLDS"; ny
  ok "$rc|$(q "$N" "len($H), (d['count'], d['his'], d['clearing']), len(d['warns'])")|$(grep -c "^WARN: the Stage's sign-in holds" "$TMP/err")" \
    "0|(0, $REST, 1)|1" "O13: $body: no hold, one WARN, every other item still listed"
done
rm -f "$HOLDS"; ny; ok "$(q "$N" "len($H), d['warns']")" "(0, [])" "O13: no file: no hold and no WARN"
mkdir -p "$TMP/chorus/stage"; holds "$TMP/chorus/stage/sign-in-holds.json"
export CHORUS_STATE_DIR="$TMP/chorus"; ny; unset CHORUS_STATE_DIR
ok "$(q "$N" "len($H)")" 3 "O13: CHORUS_STATE_DIR moves the file"

echo "== O14 p72-12: a parallel stop's Defer lands with its closure"
P=Par
REPO="$TMP/repo14"; git init -q -b main "$REPO"; git -C "$REPO" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
GHLOG="$TMP/gh14.log"; mkdir -p "$TMP/bin14"; : > "$GHLOG"
printf '#!/bin/sh\necho "$*" >> %s\ncase "$1 $2" in "pr view") echo %s;; esac\nexit 0\n' "$GHLOG" \
  "'{\"state\":\"OPEN\",\"baseRefName\":\"main\",\"url\":\"https://github.com/o/r/pull/7\"}'" > "$TMP/bin14/gh"; chmod +x "$TMP/bin14/gh"
# an engine from before p72-5: this tree's scripts without the probe text
OLD="$TMP/old-engine"; mkdir -p "$OLD/skills/execute"; cp -R "$root/skills/_shared" "$OLD/skills/"; cp -R "$root/skills/execute/scripts" "$OLD/skills/execute/"
sed 's/parallel_extras(/old_extras(/g' "$UR" > "$OLD/skills/_shared/scripts/unfinished-rollout.py"
# par <rollout> <task prefix> [frontmatter line]: a parallel rollout: <x>-stuck set aside with a PR and a task tree,
# <x>-dep on it, <x>-keep, and <x>-gate, a spend gate of his
par() {
  local ro=$1 x=$2 t i=0
  { printf -- '---\ntags: [task, rollout]\nstatus: in_progress\nprotocol_version: 5\nprojects: ["[[%s]]"]\n' "$P"
    printf 'started: 2026-12-14T00:00+00:00\nparallel_ceiling: 2\n'; [ -n "${3:-}" ] && printf '%s\n' "$3"
    printf -- '---\n\nProject root: `%s`\n\n## Queue\n\n' "$REPO"
    for t in stuck dep keep gate; do i=$((i + 1)); printf '%s. [[%s-%s]]\n' "$i" "$x" "$t"; done
    printf '\n## File-sets\n\n'; for t in stuck dep keep gate; do printf -- '- %s-%s: %s.py\n' "$x" "$t" "$t"; done; } > "$T/$ro.md"
  note "$x-stuck" blocked "$ro" 'Fix the export' 'pr: https://github.com/o/r/pull/7'
  diag "$x-stuck" 'the export needs a call' 2026-12-14T01:00+00:00; sec "$x-stuck" '## Needs you' 'Which export stays?'
  note "$x-dep" open "$ro" 'Use the export' "depends-on: [\"[[$x-stuck]]\"]"; note "$x-keep" open "$ro" 'Keep it'
  note "$x-gate" gate-pending "$ro" 'Render it'; gates "$x-gate" 'spend: render farm — cap 50 USD'
  git -C "$REPO" worktree add -q -b "$x-stuck" "$REPO/.claude/worktrees/$x-stuck" 2>/dev/null
}
par ro-new n; par ro-old o "engine_snapshot: $OLD"
N=$(python3 "$UR" needs-you --tasks-dir "$T" --now "$NOW" --gh-bin "$TMP/no-gh" 2>/dev/null)
for x in n o; do mark $x-stuck 2026-12-14T02:00+00:00 his set-aside "$(text $x-stuck)" 'Defer it: no export is wanted this year. What: w. Goal: g. Options: o.'; done
cards --project Par
CLOSE='[(K[t]["stop"].get("closure"), K[t]["recommended"], K[t]["skip"]) for t in'
ok "$rc|$(c "$CLOSE ('n-stuck', 'n-gate')]")" "0|[(True, 'Defer it', 'Leave it set aside'), (True, None, 'Hold')]" \
  "O14: a parallel set-aside's and gate's cards read closure, and a skip never lands a defer that closes a PR"
ok "$(c "$CLOSE ('o-stuck',)]")" "[(False, 'Defer it', 'Defer it')]" "O14: on an engine from before p72-5 closure is False, and a skip lands the plain defer"
# land <task> <engine root>: the card's defer as § 3.7 words it, from the rollout's own root
land() {
  local argv; argv=$(c "('--closure ' if K['$1']['stop'].get('closure') is True else '') + '--tasks ' + ','.join(['$1'] + [x['slug'] for x in K['$1']['stop'].get('dependants', [])]) + ' --rollout $T/' + K['$1']['stop']['rollout'] + '.md'")
  # shellcheck disable=SC2086
  PATH="$TMP/bin14:$PATH" python3 "$2/skills/execute/scripts/reconcile-rollout.py" defer $argv --tasks-dir "$T" --now "$NOW" >/dev/null 2>"$TMP/err"; rc=$?
}
# left <rollout> <prefix>: how many of the task's and its dependant's rows and File-sets lines stand | the others' |
# both notes' status and rollout | the task tree | the PRs closed with their branch
left() {
  printf '%s|%s|%s|%s|%s' "$(grep -cE "^([0-9]+\. \[\[$2-(stuck|dep)\]\]|- $2-(stuck|dep): )" "$T/$1.md")" \
    "$(grep -cE "^([0-9]+\. \[\[$2-(keep|gate)\]\]|- $2-(keep|gate): )" "$T/$1.md")" \
    "$(cat "$T/$2-stuck.md" "$T/$2-dep.md" | grep -cE '^(status: open|rollout: .*)$')" \
    "$([ -e "$REPO/.claude/worktrees/$2-stuck" ] && echo tree || echo none)" "$(grep -c '^pr close .* --delete-branch' "$GHLOG")"
}
notes() { cat "$T"/*.md | shasum; }
cp "$T/n-dep.md" "$TMP/n-dep.md"; sed -e 's/^status: open$/status: in_progress/' "$TMP/n-dep.md" > "$T/n-dep.md"; B=$(notes)
land n-stuck "$root"; ok "$rc|$(notes)|$(left ro-new n)" "3|$B|4|4|2|tree|0" "O14: a dependant that runs: exit 3, nothing written"
has "$(cat "$TMP/err")" '[[n-dep]] is running' "O14: … naming it"
cp "$TMP/n-dep.md" "$T/n-dep.md"
land o-stuck "$OLD"; ok "$rc|$(left ro-old o)" "0|4|4|2|tree|0" \
  "O14: the plain defer on the old engine: both open in no rollout, the rows, the tree and the PR standing"
land n-stuck "$root"; ok "$rc|$(left ro-new n)" "0|0|4|2|none|1" \
  "O14: the closure defer: both open in no rollout, their rows and File-sets lines gone, the others' kept, the tree gone, the PR closed with its branch"
ok "$(grep '^pr close ' "$GHLOG")" \
  "pr close https://github.com/o/r/pull/7 --delete-branch --comment deferred out of [[ro-new]] with its closure: back to the backlog" \
  "O14: … its comment never names the Stops pass, which did not run it"

echo
if [ "$fail" -eq 0 ]; then echo "orient-stops: ALL PASS"; else echo "orient-stops: FAILED"; fi
exit "$fail"
