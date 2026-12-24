#!/usr/bin/env bash
# skills/execute/scripts/reconcile-rollout.py felt-check --by (p73-2, ADR 0081 d3 as amended 2026-12-20; vault-grammar §
# Felt check): a check an agent made is recorded as the agent's, never in his name.
#   B1  --failed --by agent: the `(agent)` failed line, and a fix whose Notes are the agent's wording, line by line
#   B2  no --by writes today's Notes (his words), line by line; --by lachy is the same fix file
#   B3  --passed --by agent: the `(agent)` passed line, no Proof log
#   B4  a carried fix: --passed --by agent refused, nothing written; --failed --by agent files the agent-worded fix
#   B5  --list --by is a usage error
#   B6  stops-record --overturn checked refuses felt-check --by agent's pass, naming the verb that reopens it
#   B7  --reopen (p73-3): his word reopens that pass in the open line's own text, marked his, and nothing else moves
#   B8  --reopen refuses, nothing written: an open check, a failed one, his own pass, no open line, no Felt check
#   B9  --reopen with --by, --passed or --list, or with no words, is a usage error
# Hermetic: HOME, the events dir and the note locks are temp; no network. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
cd "$HERE/../../.."
. tests/lib/assert.sh
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export THREAD_EVENTS_DIR="$TMP/events" THREAD_NOTE_LOCK_DIR="$TMP/note-locks" THREAD_HEAT_LEVEL=0

# The tasks dir sits in a vault's shape (p73-1), its [[Proj]] public, as reconcile-rollout.test.sh's FC rows.
V="$TMP/v"; FC="$V/Work/Tasks"; mkdir -p "$FC/Archive" "$V/Work/Projects"
printf -- '---\ntags: project\npublic: true\n---\n\n# Proj\n' > "$V/Work/Projects/Proj.md"
NOW=2026-11-18T09:00:00+11:00   # written at TZ=UTC as 2026-11-17T22:00+00:00, dated 2026-11-17
STAMP=2026-11-17T22:00+00:00
felt() { python3 "$SCRIPT" felt-check --tasks-dir "$FC" --now "$NOW" "$@" 2>"$TMP/err"; }
fsha() { shasum "$1" | cut -d' ' -f1; }
has_file() { if grep -qF -- "$2" "$3" 2>/dev/null; then ok y y "$1"; else ok "missing: $2" y "$1"; fi; }
hasnt_file() { if grep -qF -- "$2" "$3" 2>/dev/null; then ok "unexpected: $2" y "$1"; else ok y y "$1"; fi; }
# note <slug> <status> [frontmatter lines...]: a task note of [[Proj]] with an open Felt check line.
note() {
  local s=$1 st=$2; shift 2
  { printf -- '---\ntags:\n  - task\nstatus: %s\npriority: normal\nprojects:\n  - "[[Proj]]"\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nBody.\n\n## Felt check\n\n'
    printf -- '- 2026-11-17T10:00+11:00 open: try [[%s]] by hand once it is live (an Unreachable surface: marked by plan)\n' "$s"
  } > "$FC/$s.md"
}
done_note() { note "$1" done "merged: 2026-11-17T10:00+11:00" 'rollout: "[[ro-a]]"'; }
carried_note() { note "$1" review "merged: 2026-11-17T10:00+11:00" "live: 2026-11-17T11:00+11:00" 'rollout: "[[ro-a]]"' \
  'clears:' '  - "the panel opens"'; }

# B1: the Done-when case.
done_note proj-p1-1-a
out=$(felt --task proj-p1-1-a --failed "the upload button does nothing" --by agent); rc=$?
ok "$rc" 0 "B1: --failed --by agent exits 0"
has "$out" "filed [[proj-followup-felt-check]] (fixes: [[proj-p1-1-a]])" "B1: names the fix it filed"
fx="$FC/proj-followup-felt-check.md"
want=$(printf '%s\n' "## Notes" "" \
  "An agent tried [[proj-p1-1-a]] on the live site on 2026-11-17 (its Felt check, ADR 0081) and it failed. What it saw:" "" \
  "> the upload button does nothing" "" \
  "It landed on an Unreachable surface: no check in its rollout's verifier exercises it, so this check is the evidence. Fix what it saw; \`fixes:\` counts it as an Escape of the landed task. These are the agent's words, not Lachy's.")
ok "$(sed -n '/^## Notes$/,$p' "$fx")" "$want" "B1: the fix's Notes are the agent's, line by line"
for l in 'fixes: ["[[proj-p1-1-a]]"]' "unreachable: true" "priority: high"; do
  ok "$(sed -n '2,/^---$/p' "$fx" | grep -cxF -- "$l")" 1 "B1: the fix's frontmatter holds $l"
done
has_file "B1: the task's line is the agent's" "- $STAMP failed: the upload button does nothing (agent) -> [[proj-followup-felt-check]]" "$FC/proj-p1-1-a.md"
hasnt_file "B1: no (Lachy) on the task" "(Lachy)" "$FC/proj-p1-1-a.md"
listed=$(felt --list --json | python3 -c 'import json,sys; print(" ".join(r["slug"] for r in json.load(sys.stdin)["rows"]))')
case " $listed " in *" proj-p1-1-a "*) ok "listed: $listed" "not listed" "B1: --list no longer lists it" ;; *) ok y y "B1: --list no longer lists it" ;; esac

# B2: no --by is today's text exactly; --by lachy is the same.
done_note proj-p1-2-b; done_note proj-p1-3-c
felt --task proj-p1-2-b --failed "the panel never opens" >/dev/null
want=$(printf '%s\n' "## Notes" "" \
  "Lachy tried [[proj-p1-2-b]] by hand on 2026-11-17 (its Felt check, ADR 0081) and it failed. His words:" "" \
  "> the panel never opens" "" \
  "It landed on an Unreachable surface: no check in its rollout's verifier exercises it, so his check is the evidence. Fix what he saw; \`fixes:\` counts it as an Escape of the landed task.")
ok "$(sed -n '/^## Notes$/,$p' "$FC/proj-followup-felt-check-2.md")" "$want" "B2: the fix's Notes are today's, line by line"
felt --task proj-p1-3-c --failed "the panel never opens" --by lachy >/dev/null; rc=$?
ok "$rc" 0 "B2: --by lachy exits 0"
has_file "B2: --by lachy writes (Lachy)" "failed: the panel never opens (Lachy) -> [[proj-followup-felt-check-3]]" "$FC/proj-p1-3-c.md"
ok "$(sed 's/proj-p1-3-c/proj-p1-2-b/g' "$FC/proj-followup-felt-check-3.md")" "$(cat "$FC/proj-followup-felt-check-2.md")" \
  "B2: --by lachy's fix is byte-identical to no --by's"

# B3: --passed --by agent on a done task that is no carried fix.
done_note proj-p1-4-d
felt --task proj-p1-4-d --passed "the GIF uploads and compresses" --by agent >/dev/null; rc=$?
ok "$rc" 0 "B3: --passed --by agent exits 0"
has_file "B3: the agent's passed line" "- $STAMP passed: the GIF uploads and compresses (agent)" "$FC/proj-p1-4-d.md"
hasnt_file "B3: no (Lachy)" "(Lachy)" "$FC/proj-p1-4-d.md"
hasnt_file "B3: no Proof log" "## Proof log" "$FC/proj-p1-4-d.md"

# B4: a carried fix's pass is his alone; an agent's failure still files a fix.
carried_note proj-p1-6-f; carried_note proj-p1-7-g
before=$(fsha "$FC/proj-p1-6-f.md"); n=$(ls "$FC" | wc -l)
felt --task proj-p1-6-f --passed "it opens" --by agent >/dev/null; rc=$?
ok "$rc|$(fsha "$FC/proj-p1-6-f.md")|$(ls "$FC" | wc -l)" "1|$before|$n" "B4: --passed --by agent on a carried fix exits 1, nothing written"
has "$(cat "$TMP/err")" "a carried fix's Felt check is his proof" "B4: … naming the carried-fix refusal"
out=$(felt --task proj-p1-7-g --failed "it still never opens" --by agent); rc=$?
ok "$rc" 0 "B4: --failed --by agent on a carried fix exits 0"
has_file "B4: the agent's failed line" "failed: it still never opens (agent) -> [[proj-followup-felt-check-4]]" "$FC/proj-p1-7-g.md"
has_file "B4: the fix is agent-worded" "An agent tried [[proj-p1-7-g]] on the live site" "$FC/proj-followup-felt-check-4.md"

# B5: --by goes with --task.
felt --list --by agent >/dev/null; rc=$?
ok "$rc" 2 "B5: --list --by agent exits 2"
has "$(cat "$TMP/err")" "--by goes with --task" "B5: … saying --by goes with --task"

# B6: B3's (agent) pass came from felt-check, not the Stops pass, whatever --key says: refused, naming --reopen.
TD="$FC/proj-p1-4-d.md"
before=$(fsha "$TD")
python3 "$SCRIPT" stops-record --overturn checked --key k-felt --home proj-p1-4-d --why 'it was not checked' \
  --tasks-dir "$FC" --now "$NOW" >/dev/null 2>"$TMP/err"; rc=$?
ok "$rc|$(fsha "$TD")" "1|$before" "B6: --overturn checked refuses felt-check --by agent's pass, unchanged"
has "$(cat "$TMP/err")" "an agent's pass that felt-check --by agent recorded, not the Stops pass: reopen it with felt-check --task proj-p1-4-d --reopen" \
  "B6: … saying felt-check recorded it, and naming the verb that reopens it"

# B7 (p73-3): the Done-when case. The `his` proposal's opening is unfinished-rollout.py's FELT_REOPENED_OPEN, which
# tests/orient-stops.test.sh O8 holds too.
OPEN="try [[proj-p1-4-d]] by hand once it is live (an Unreachable surface: marked by plan)"
KEY=$(python3 -c 'import hashlib, sys; print(hashlib.sha256(("felt-check\n" + sys.argv[1]).encode()).hexdigest()[:12])' "$OPEN")
sect() { awk -v h="$2" '$0 == h {p = 1; next} /^## / {p = 0} p && NF' "$1"; }   # one section's lines
out=$(felt --task proj-p1-4-d --reopen "it stalls on Safari" --dry-run); rc=$?
ok "$rc|$out|$(fsha "$TD")" "0|proj-p1-4-d: would write felt check reopened (dry-run)|$before" "B7: --dry-run writes nothing"
out=$(felt --task proj-p1-4-d --reopen "it stalls on Safari"); rc=$?
ok "$rc|$out" "0|proj-p1-4-d: felt check reopened [written]" "B7: --reopen exits 0"
ok "$(sect "$TD" '## Felt check')" "$(printf '%s\n' "- 2026-11-17T10:00+11:00 open: $OPEN" \
  "- $STAMP passed: the GIF uploads and compresses (agent)" "- $STAMP open: $OPEN")" "B7: the check is open again in its own words"
ok "$(sect "$TD" '## Stops pass')" "- $STAMP his (felt-check $KEY): You reopened an agent's Felt check pass of 2026-11-17: it stalls on Safari" \
  "B7: … and marked his, with his words"
ok "$(grep -c '^status: done$' "$TD")|$(grep -c '^## Proof log' "$TD")|$([ -e "$THREAD_EVENTS_DIR/cleared.jsonl" ] && echo ledger || echo none)" "1|0|none" \
  "B7: status unchanged, no Proof log, no Cleared for you line"
has " $(felt --list --json | python3 -c 'import json,sys; print(" ".join(r["slug"] for r in json.load(sys.stdin)["rows"]))') " " proj-p1-4-d " "B7: --list shows the check again"

# B8: what --reopen refuses, each in its own words (the Stops pass's own pass: tests/stops-routes.test.sh R3).
done_note proj-p1-8-h; felt --task proj-p1-8-h --passed "it works" >/dev/null   # his own pass
done_note proj-p1-9-i; felt --task proj-p1-9-i --passed "it works" --by agent >/dev/null
sed -i.bak '/ open: /d' "$FC/proj-p1-9-i.md"; rm "$FC/proj-p1-9-i.md.bak"       # an agent's pass with no open line
done_note proj-p1-10-j; sed -i.bak '/^## Felt check$/,$d' "$FC/proj-p1-10-j.md"; rm "$FC/proj-p1-10-j.md.bak"
while IFS='|' read -r slug what why; do
  before=$(fsha "$FC/$slug.md")
  felt --task "$slug" --reopen "it stalls on Safari" >/dev/null; rc=$?
  ok "$rc|$(fsha "$FC/$slug.md")" "1|$before" "B8: $what is refused, nothing written"
  has "$(cat "$TMP/err")" "$why" "B8: … saying why"
done <<EOF
proj-p1-4-d|a check already open|its Felt check is open since $STAMP: nothing to reopen
proj-p1-1-a|a failed check|its Felt check failed $STAMP: only an agent's pass is reopened
proj-p1-8-h|his own pass|its Felt check passed $STAMP, and not by an agent: nothing to reopen
proj-p1-9-i|a pass with no open line|no open Felt check line to repeat
proj-p1-10-j|a note with no Felt check|no Felt check line
EOF

# B9: usage. B7's note, open again, would refuse with exit 1.
usage() { local what=$1; shift; felt "$@" >/dev/null; rc=$?; ok "$rc" 2 "B9: --reopen with $what exits 2"; }
usage "--by agent" --task proj-p1-4-d --reopen "it stalls" --by agent
usage "--passed" --task proj-p1-4-d --reopen "it stalls" --passed "it works"
usage "--list" --list --reopen "it stalls"
usage "no words" --task proj-p1-4-d --reopen " "

exit $fail
