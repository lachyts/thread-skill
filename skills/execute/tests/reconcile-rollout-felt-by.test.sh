#!/usr/bin/env bash
# skills/execute/scripts/reconcile-rollout.py felt-check --by (p73-2, ADR 0081 d3 as amended 2026-12-20; vault-grammar §
# Felt check): a check an agent made is recorded as the agent's, never in his name.
#   B1  --failed --by agent: the `(agent)` failed line, and a fix whose Notes say an agent tried it and what it saw
#   B2  no --by writes today's bytes (his words, `(Lachy)`); --by lachy is the same fix file
#   B3  --passed --by agent: the `(agent)` passed line; no --by stays `(Lachy)`
#   B4  a carried fix: --passed --by agent refused, nothing written; --failed --by agent files the agent-worded fix
#   B5  --list --by and an unknown --by are usage errors; --dry-run --by agent writes and files nothing
#   B6  an `(agent)` pass reads as passed: a second --passed is refused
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
has_file "B1: the fix says an agent tried it on the live site" "An agent tried [[proj-p1-1-a]] on the live site on 2026-11-17" "$fx"
has_file "B1: … what it saw" "What it saw:" "$fx"
has_file "B1: … quoted" "> the upload button does nothing" "$fx"
has_file "B1: … the agent's words, not his" "These are the agent's words, not Lachy's." "$fx"
hasnt_file "B1: never 'Lachy tried'" "Lachy tried" "$fx"
hasnt_file "B1: never 'His words'" "His words" "$fx"
for l in 'fixes: ["[[proj-p1-1-a]]"]' "unreachable: true" "priority: high"; do
  ok "$(sed -n '2,/^---$/p' "$fx" | grep -cxF -- "$l")" 1 "B1: the fix's frontmatter holds $l"
done
has_file "B1: the task's line is the agent's" "- $STAMP failed: the upload button does nothing (agent) -> [[proj-followup-felt-check]]" "$FC/proj-p1-1-a.md"
hasnt_file "B1: no (Lachy) on the task" "(Lachy)" "$FC/proj-p1-1-a.md"
listed=$(felt --list --json | python3 -c 'import json,sys; print(" ".join(r["slug"] for r in json.load(sys.stdin)["rows"]))')
case " $listed " in *" proj-p1-1-a "*) ok "listed: $listed" "not listed" "B1: --list no longer lists it" ;; *) ok y y "B1: --list no longer lists it" ;; esac

# B2: no --by is today's text exactly; --by lachy is the same.
done_note proj-p1-2-b; done_note proj-p1-3-c
out=$(felt --task proj-p1-2-b --failed "the panel never opens"); rc=$?
ok "$rc" 0 "B2: --failed with no --by exits 0"
has_file "B2: the (Lachy) line" "- $STAMP failed: the panel never opens (Lachy) -> [[proj-followup-felt-check-2]]" "$FC/proj-p1-2-b.md"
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
done_note proj-p1-4-d; done_note proj-p1-5-e
felt --task proj-p1-4-d --passed "the GIF uploads and compresses" --by agent >/dev/null; rc=$?
ok "$rc" 0 "B3: --passed --by agent exits 0"
has_file "B3: the agent's passed line" "- $STAMP passed: the GIF uploads and compresses (agent)" "$FC/proj-p1-4-d.md"
hasnt_file "B3: no (Lachy)" "(Lachy)" "$FC/proj-p1-4-d.md"
hasnt_file "B3: no Proof log" "## Proof log" "$FC/proj-p1-4-d.md"
felt --task proj-p1-5-e --passed "it works" >/dev/null
has_file "B3: no --by stays (Lachy)" "- $STAMP passed: it works (Lachy)" "$FC/proj-p1-5-e.md"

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

# B5: usage errors and --dry-run.
done_note proj-p1-8-h
before=$(fsha "$FC/proj-p1-8-h.md"); n=$(ls "$FC" | wc -l)
felt --list --by agent >/dev/null; rc=$?
ok "$rc" 2 "B5: --list --by agent exits 2"
has "$(cat "$TMP/err")" "--by goes with --task" "B5: … saying --by goes with --task"
felt --task proj-p1-8-h --failed "x" --by someone >/dev/null; rc=$?
ok "$rc|$(fsha "$FC/proj-p1-8-h.md")|$(ls "$FC" | wc -l)" "2|$before|$n" "B5: an unknown --by exits 2, nothing written"
out=$(felt --task proj-p1-8-h --failed "nope" --by agent --dry-run); rc=$?
ok "$rc|$(fsha "$FC/proj-p1-8-h.md")|$(ls "$FC" | wc -l)" "0|$before|$n" "B5: --dry-run --by agent writes and files nothing"
has "$out" "would file [[proj-followup-felt-check-5]]" "B5: … and names the fix it would file"

# B6: an (agent) pass reads as passed.
before=$(fsha "$FC/proj-p1-4-d.md")
felt --task proj-p1-4-d --passed "again" >/dev/null; rc=$?
ok "$rc|$(fsha "$FC/proj-p1-4-d.md")" "1|$before" "B6: a second --passed after the agent's pass exits 1, unchanged"
has "$(cat "$TMP/err")" "already passed" "B6: … saying already passed"

exit $fail
