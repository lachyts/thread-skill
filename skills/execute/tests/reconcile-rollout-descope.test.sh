#!/usr/bin/env bash
# reconcile-rollout.py descope (p14-4): the one guarded verb that records an automatic descope of a plan-blocked
# task, run by the live lead (execute § 4.5 step 1.2) and by /thread:repair § 3d. Exit 0 records it (the caller
# then runs `hand-back`); exit 3 is an ASK whose refusal is recorded on the task note (ADR 0035 decision 2: one
# `## Descope refused (automatic)` line keyed on the block, and nothing else written), and repair asks Lachy. The
# fixtures are the brief's four: an optional part descopes and files a follow-up (F1), work a later task owns
# descopes (F2), required scope asks (F3), and a second block after an automatic descope asks (F4). R pins the
# refusal: recorded once, read by `inputs` as the Human fix `decide scope or defer`, keyed on the block (a new run is
# judged afresh, a legacy run with no end marker keys alike), never recorded by exit 1 or 2, outlived by an answer
# (which lifts the hold, never the refusal), failing closed on a malformed line, never brief text, `ask 2` after a
# spent answer, an answered block refused with exit 1, and nothing recorded while `descope_armed:` stands (R10: the
# armed descope's re-run and hand-back stay its way back). The plan-blocked state is built through the real
# `reconcile`. Section C (p60-1, ADR 0086) is the descope's sibling, the automatic close: a plan-blocked task landed
# work replaces whole, claimed by the engine's two planner passes (`replaced` on the row) and stamped by `reconcile`
# under the first-block rule, is closed by `close-replaced` with no ask, shown and undone by one move: C1 the Verify
# fixture on production's note shape, C2 an unmerged PR, C3 the claim's liveness, C4 dependants, C5 the mechanical
# checks (a fake gh, a throwaway repo whose only remote is a local bare repo), C6 the refusals, C7 the undo's three
# arms, C8 the first-block rule and the dead calls (the engine's own texts, read from task.workflow.js). Temp notes
# only; no vault, no network.
# Usage: bash reconcile-rollout-descope.test.sh   (exit 0 = pass)
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
. "$HERE/../../../tests/lib/arm-root.sh"   # arm_root: a root mark-started arms against (p77-2)
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # the Run record (run_record.py, ADR 0032) stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
export HOME="$TMP/home"; mkdir -p "$HOME"   # R's `inputs` reads rollout-settings.py, which reads ~/.config/thread
export THREAD_HEAT_LEVEL=0   # section C reads `next`, which reads the heat (p31-4): never this Mac's
LI="$HERE/../scripts/lead-integrate.py"
NOW=2026-10-03T09:00:00Z

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }
hasnt() { case "$1" in *"$2"*) echo "FAIL - $3: unexpected [$2] in [$1]"; fail=1;; *) echo "ok   - $3";; esac; }

A=proj-p3-5-a
B=proj-p3-6-b
C=proj-p3-7-c
RO=proj-rollout-2026-10-03
FU=proj-followup-canary
POINTER='(descoped: see ## Scope decision (automatic))'
BRIEF='**Do.**

- add the resume guard
- consider a canary that trips on a moved ref

**Verify.** make test'
OWNER_BODY='This task rewrites the resume filter end to end.'
FEEDBACK='Round 1: the canary pulls in resume, repair and integration machinery, and the resume filter changes belong to p3-6'

D=""
scen() { D="$TMP/$1"; mkdir -p "$D"; export THREAD_GIT_ENV_DIR="$TMP/git-env-$1"; echo "== $1"; }   # each scene its own root, so its own canary records
mkro() {
  { printf -- '---\ntags: [task, rollout]\nstatus: in_progress\nprotocol_version: 5\nprojects:\n  - "[[Proj]]"\n---\n\n'
    printf -- '## Notes\n\nProject root: `%s/repo`\n\n## Queue\n\n- [[%s]]\n- [[%s]]\n- [[%s]]\n' "$D" "$A" "$B" "$C"; } > "$D/$RO.md"
  arm_root "$RO" "$D/repo"
}
# mkt <slug> <status> <brief body> [frontmatter lines...] — a task note linked to the rollout.
mkt() {
  local s="$1" st="$2" b="$3"; shift 3
  { printf -- '---\ntags: [task]\nstatus: %s\nscope: cross-cutting\nrollout: "[[%s]]"\nowner: execute-2026-10-03-abc\n' "$st" "$RO"
    printf -- 'projects:\n  - "[[Proj]]"\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\n%s\n' "$b"; } > "$D/$s.md"
}
fm() { grep -m1 "^$2:" "$D/$1.md" || echo "<none>"; }
# The body of section $2 of note $1 (up to the next `## ` heading).
sec() { awk -v h="$2" '$0==h{on=1; next} on && /^## /{exit} on{print}' "$D/$1.md"; }
row() {  # row <slug> <status> <blockerDiagnosis>
  python3 -c 'import json,sys; s,st,d=sys.argv[1:4]; print(json.dumps({"rolloutSlug":"ro","tasks":[{"slug":s,"scope":"cross-cutting","status":st,"prUrl":"","blockerDiagnosis":d}]}))' "$1" "$2" "$3"
}
rec() { python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "${2:-2026-10-03T08:00:00Z}" <<<"$1" >/dev/null; }
ds() { out=$(python3 "$SCRIPT" descope --tasks "$1" --rollout "$D/$RO.md" --tasks-dir "$D" --now "$NOW" "${@:2}" 2>&1); rc=$?; }
opt() { ds "$A" --part "${1:-a canary}" --optional --short "${2:-canary}" --reason "the canary pulls in machinery later tasks rewrite" "${@:3}"; }
own() { ds "$A" --part "${1:-the resume filter changes}" --owner "${2:-$B}" --owner-quote "${3:-rewrites the resume filter}" --reason "p3-6 rewrites the filter" "${@:4}"; }
# A vault-dir snapshot, `<every file>|<every file, a's ## Descope refused (automatic) section and blank lines left out>`: a
# write is any change to the first; an exit 3 may change only the second's left-out part.
snap() {
  local strict loose
  strict=$( (cd "$D" && find . -type f | LC_ALL=C sort | while read -r f; do printf '%s\n' "$f"; cat "$f"; done) | shasum | cut -c1-40)
  loose=$( (cd "$D" && find . -type f | LC_ALL=C sort | while read -r f; do printf '%s\n' "$f"
    if [ "$f" = "./$A.md" ]; then awk '$0=="## Descope refused (automatic)"{skip=1; next} skip && /^## /{skip=0} !skip && NF' "$f"; else cat "$f"; fi
  done) | shasum | cut -c1-40)
  printf '%s|%s' "$strict" "$loose"
}
refusals() { awk '$0=="## Descope refused (automatic)"{on=1; next} on && /^## /{exit} on' "$D/$A.md" | grep -c 'descope refused (automatic) run='; }
sha12() { python3 -c 'import hashlib,sys; print(hashlib.sha256(sys.argv[1].encode()).hexdigest()[:12])' "$1"; }
followups() { (cd "$D" && ls ./*-followup-*.md 2>/dev/null | wc -l | tr -d ' '); }
# A plan-blocked a with the F1 brief, b queued as the owner, c queued.
base() {
  mkro
  mkt "$A" in_progress "$BRIEF" "$@"
  mkt "$B" open "$OWNER_BODY"
  mkt "$C" open "body c"
  rec "$(row "$A" plan-blocked "$FEEDBACK")"
}
# brief <body>: like base, but a's brief is <body>.
brief() {
  mkro
  mkt "$A" in_progress "$1"
  mkt "$B" open "$OWNER_BODY"
  mkt "$C" open "body c"
  rec "$(row "$A" plan-blocked "$FEEDBACK")"
}
# asks <label>: exit 3, one ASK line saying the refusal is recorded; every other file byte-identical to $before, and
# the task note changed only by its `## Descope refused (automatic)` section, which holds the block's refusal.
asks() {
  ok "$rc" 3 "$1: exits 3 (ASK)"
  has "$out" "ASK: [[$A]]" "$1: one ASK line naming the task"
  has "$out" "; recorded: /thread:repair [[$RO]] asks Lachy" "$1: says the refusal is recorded"
  ok "$(snap | cut -d'|' -f2)" "${before#*|}" "$1: nothing else written (only the refusal section changed)"
  ok "$(refusals)" 1 "$1: the block's refusal is recorded, once"
}
# asks_armed <label>: exit 3 while descope_armed: stands: one ASK line saying nothing is recorded (the armed descope's
# re-run and hand-back stay the way back), and nothing written at all.
asks_armed() {
  ok "$rc" 3 "$1: exits 3 (ASK)"
  has "$out" "ASK: [[$A]]" "$1: one ASK line naming the task"
  has "$out" "; not recorded: its armed descope (descope_armed:) stands, so re-run it and hand it back: /thread:repair [[$RO]]" \
    "$1: says nothing is recorded"
  ok "$(snap)" "$before" "$1: nothing written, no refusal included"
  ok "$(refusals)" 0 "$1: no refusal recorded while armed"
}
# refuses <label>: exit 1, an ERROR line, nothing written.
refuses() {
  ok "$rc" 1 "$1: exits 1"
  has "$out" "ERROR:" "$1: an ERROR line"
  ok "$(snap)" "$before" "$1: nothing written"
}

# ── F1: an optional part descopes automatically and files a follow-up ──────────────────────────────
scen f1
base
ok "$(fm "$A" status)" "status: plan-blocked" "fixture: a is plan-blocked through the real reconcile"
tp_before=$(python3 "$SCRIPT" touched-phases --rollout "$D/$RO.md" --tasks-dir "$D")
opt
ok "$rc" 0 "F1: exits 0"
has "$out" "[written]" "F1: [written]"
has "$out" "$FU" "F1: names the follow-up"
ok "$(followups)" 1 "F1: exactly one follow-up note"
ok "$(fm "$FU" descoped_from)" "descoped_from: \"[[$A]]\"" "F1 follow-up: descoped_from names the task"
ok "$(fm "$FU" status)" "status: open" "F1 follow-up: status open"
ok "$(fm "$FU" work_depth)" "work_depth: shallow" "F1 follow-up: work_depth shallow"
ok "$(fm "$FU" captured)" "captured: 2026-10-03" "F1 follow-up: captured from --now"
ok "$(grep -A1 '^projects:' "$D/$FU.md" | tail -1)" '  - "[[Proj]]"' "F1 follow-up: projects copied"
for k in rollout phase owner; do ok "$(fm "$FU" $k)" "<none>" "F1 follow-up: no $k:"; done
has "$(cat "$D/$FU.md")" "a canary" "F1 follow-up: carries the part"
ok "$(python3 "$SCRIPT" touched-phases --rollout "$D/$RO.md" --tasks-dir "$D")" "$tp_before" "F1: touched-phases prints nothing for the follow-up"
SD=$(sec "$A" '## Scope decision (automatic)')
has "$SD" "<!-- descope run=1 part=$(sha12 'a canary') mode=optional -->" "F1: the Scope decision holds the run-1 marker"
has "$SD" "- descoped (automatic) " "F1: the Scope decision entry line"
has "$SD" "[[$FU]]" "F1: the entry links the follow-up"
ok "$(grep -c -F -- "- consider a canary that trips on a moved ref $POINTER" "$D/$A.md")" 1 "F1: the brief bullet ends with the pointer"
RI=$(sec "$A" '## Repair input')
has "$RI" "(automatic)" "F1: an (automatic) Repair input line"
has "$RI" "Plan-blocked feedback run 1 is superseded" "F1: the Repair input names the one superseded run (singular)"
has "$RI" "every other point stands" "F1: every other point stands"
ok "$(fm "$A" descope_armed)" "descope_armed: 2026-10-03T09:00+00:00" "F1: descope_armed stamped"
ok "$(fm "$A" status)" "status: plan-blocked" "F1: status still plan-blocked (hand-back is the caller's)"
ok "$(sec "$RO" '## Notes' | grep -c "descope: \[\[$A\]\].*run 1")" 1 "F1: one rollout ## Notes descope line"
before=$(snap)
opt
ok "$rc|$(followups)" "0|1" "F1 re-run: exit 0, still one follow-up"
has "$out" "[no-change]" "F1 re-run: [no-change]"
ok "$(snap)" "$before" "F1 re-run: nothing rewritten"
# partial failure (b): the rollout Notes line lost -> restored once
grep -v "descope: \[\[$A\]\]" "$D/$RO.md" > "$D/ro.tmp" && mv "$D/ro.tmp" "$D/$RO.md"
opt
ok "$rc" 0 "F1 partial (b): exit 0"
has "$out" "[written]" "F1 partial (b): [written]"
ok "$(sec "$RO" '## Notes' | grep -c "descope: \[\[$A\]\].*run 1")" 1 "F1 partial (b): the Notes line is back exactly once"
# partial failure (c): the Repair input line, then the brief pointer, lost -> each restored once
grep -v '^- (automatic)' "$D/$A.md" > "$D/a.tmp" && mv "$D/a.tmp" "$D/$A.md"
opt
ok "$rc|$(sec "$A" '## Repair input' | grep -c '(automatic)')" "0|1" "F1 partial (c): the Repair input line restored once"
sed "s/ (descoped: see ## Scope decision (automatic))//" "$D/$A.md" > "$D/a.tmp" && mv "$D/a.tmp" "$D/$A.md"
opt
ok "$rc|$(grep -c -F "$POINTER" "$D/$A.md")" "0|1" "F1 partial (c): the brief pointer restored once"
ok "$(followups)|$(grep -c '^<!-- descope ' "$D/$A.md")" "1|1" "F1 partial: one follow-up, one marker"
# the restart consumes the stamp
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
ok "$(fm "$A" status)" "status: in_progress" "F1: hand-back takes it to in_progress"
ms=$(python3 "$SCRIPT" mark-started --tasks "$A" --tasks-dir "$D" --now "$NOW" 2>&1)
has "$ms" "$A: descope restart (descoped 2026-10-03T09:00+00:00; descope_armed: cleared)" "F1: mark-started prints the descope restart"
ok "$(fm "$A" descope_armed)" "<none>" "F1: mark-started removes descope_armed"
ms=$(python3 "$SCRIPT" mark-started --tasks "$A" --tasks-dir "$D" --now "$NOW" 2>&1)
hasnt "$ms" "descope restart" "F1: a later mark-started says nothing"

# ── F1: the brief's other accepted marker forms ───────────────────────────────────────────────────
# A clause that is only a marker word ended by `:` or `.` marks the next clause.
for form in 'nice:- Nice to have: a canary that trips on a moved ref' 'optional:- Optional. A canary that trips on a moved ref' \
            'bold:- **Optional:** a canary that trips on a moved ref' 'or:- consider the docs, or a canary that trips on a moved ref'; do
  scen "f1-form-${form%%:*}"
  brief "${form#*:}"
  opt
  ok "$rc|$(followups)" "0|1" "F1 form ${form%%:*} (${form#*:}): exit 0, a follow-up filed"
  ok "$(grep -c -F -- "${form#*:} $POINTER" "$D/$A.md")" 1 "F1 form ${form%%:*}: the pointer ends the bullet"
done
# A fenced block right under the bullet ends the item: the pointer lands on the bullet, never inside the fence.
scen f1-fence
brief '- consider a canary that trips on a moved ref
```sh
git update-ref refs/canary HEAD
```
- add the resume guard'
opt
ok "$rc" 0 "F1 fence: exit 0"
ok "$(grep -c -F -- "- consider a canary that trips on a moved ref $POINTER" "$D/$A.md")" 1 "F1 fence: the pointer ends the bullet"
ok "$(grep -c -x '```sh' "$D/$A.md")|$(grep -c -x '```' "$D/$A.md")" "1|1" "F1 fence: both fence lines are intact (the fence closes)"
ok "$(grep -c -F "$POINTER" "$D/$A.md")" 1 "F1 fence: one pointer, none inside the fence"

# ── F1 (a): a follow-up already filed by a crashed run is reused ──────────────────────────────────
scen f1-prefiled
base
printf -- '---\ntags: [task]\nstatus: open\ndescoped_from: "[[%s]]"\n---\n\n## Notes\n\nfiled by a crashed run\n' "$A" > "$D/$FU.md"
fu=$(cat "$D/$FU.md")
opt
ok "$rc|$(followups)" "0|1" "F1 (a): exit 0, one follow-up"
has "$out" "[written]" "F1 (a): [written]"
ok "$(cat "$D/$FU.md")" "$fu" "F1 (a): the pre-filed follow-up is reused, untouched"

# ── F1 refusals: exit 1, nothing written ──────────────────────────────────────────────────────────
scen f1-refuse
base
before=$(snap)
opt "a canary" p3-x;                     refuses "--short p3-x (a phase-member name)"
opt "a canary" Not_Kebab;                refuses "--short not kebab"
printf -- '---\ntags: [task]\nstatus: open\n---\n\n## Notes\n\nsomeone else\n' > "$D/$FU.md"
before=$(snap)
opt;                                     refuses "a note at the follow-up path without descoped_from"
rm "$D/$FU.md"
before=$(snap)
opt "a canary" canary --dry-run
ok "$rc" 0 "--dry-run: exit 0"
has "$out" "(dry-run)" "--dry-run: says so"
ok "$(snap)" "$before" "--dry-run: writes nothing"
ds "$A" --part "a canary" --optional --short canary --owner "$B" --reason x
ok "$rc" 2 "usage: --optional with --owner exits 2"
ds "$A" --part "a canary" --reason x
ok "$rc" 2 "usage: neither --optional nor --owner exits 2"
ds "$A" --part "a canary" --optional --reason x
ok "$rc" 2 "usage: --optional without --short exits 2"
ok "$(snap)" "$before" "usage: nothing written"
mkt "$C" blocked "body c"
rec "$(row "$C" blocked 'the verifier stayed red')"
before=$(snap)
ds "$C" --part "x" --optional --short x --reason x;  ok "$rc" 1 "a blocked note exits 1"; ok "$(snap)" "$before" "a blocked note: nothing written"
mkt "$C" plan-blocked "body c"
before=$(snap)
ds "$C" --part "x" --optional --short x --reason x;  ok "$rc" 1 "a plan-blocked note with no feedback run exits 1"; ok "$(snap)" "$before" "no run: nothing written"
printf -- '---\ntags: [task, rollout]\nstatus: in_progress\n---\n\n## Notes\n' > "$D/other-rollout-2026-10-03.md"
before=$(snap)
out=$(python3 "$SCRIPT" descope --tasks "$A" --rollout "$D/other-rollout-2026-10-03.md" --tasks-dir "$D" --now "$NOW" --part "a canary" --optional --short canary --reason x 2>&1); rc=$?
refuses "a --rollout the note does not name"
ds missing-task --part "a canary" --optional --short canary --reason x
ok "$rc" 1 "a missing note exits 1"

# ── F2: work a later task in the same rollout owns ────────────────────────────────────────────────
scen f2
base
bnote=$(cat "$D/$B.md")
own
ok "$rc" 0 "F2: exits 0"
has "$out" "[written]" "F2: [written]"
ok "$(followups)" 0 "F2: no follow-up filed"
SD=$(sec "$A" '## Scope decision (automatic)')
has "$SD" "[[$B]]" "F2: the Scope decision names the owner"
has "$SD" "<!-- descope run=1 part=$(sha12 'the resume filter changes') mode=owner owner=$B -->" "F2: the owner marker"
ptr=$(sec "$A" '## Notes' | grep -F "$POINTER")
has "$ptr" "the resume filter changes" "F2: an emergent part gets a pointer line in the first brief section"
has "$ptr" "[[$B]]" "F2: the pointer line names the owner"
ok "$(cat "$D/$B.md")" "$bnote" "F2: the owner's note is untouched"
ok "$(sec "$RO" '## Notes' | grep -c "descope: \[\[$A\]\].*\[\[$B\]\].*run 1")" 1 "F2: one rollout ## Notes line naming the owner"
before=$(snap)
own
ok "$rc|$(snap)" "0|$before" "F2 re-run: [no-change]"

# F2 owner controls: each asks, nothing written
for case in dropped parked done; do
  scen "f2-owner-$case"
  base
  mkt "$B" "$case" "$OWNER_BODY"
  before=$(snap); own; asks "F2 owner $case"
done
scen f2-owner-unlinked
base
mkt "$B" open "$OWNER_BODY"
sed 's/^rollout: .*/rollout: "[[another-rollout-2026-10-01]]"/' "$D/$B.md" > "$D/b.tmp" && mv "$D/b.tmp" "$D/$B.md"
before=$(snap); own; asks "F2 owner not linked to the rollout"
scen f2-owner-upstream
base 'depends-on:' "  - \"[[$B]]\""
before=$(snap); own; asks "F2 owner upstream of the task"
scen f2-owner-quote
base
before=$(snap); own "the resume filter changes" "$B" "rewrites the repair verb"; asks "F2 owner-quote absent from the owner's note"
scen f2-owner-self
base
before=$(snap); own "the resume filter changes" "$A" "consider a canary"; asks "F2 --owner names the task itself"

# F2 owner held by an undecided RACE, then by an UNVERIFIED: each asks
scen f2-owner-race
base
printf '\n## Race log\n\n- 2026-10-03 [[%s]] merged while main moved: re-verify red\n' "$B" >> "$D/$RO.md"
before=$(snap); own; asks "F2 owner held by a RACE"
has "$out" "RACE or UNVERIFIED" "F2 owner RACE: names the hold"
scen f2-owner-unverified
base
mkt "$B" in_progress "$OWNER_BODY"
rec "$(row "$B" blocked 'integration: UNVERIFIED: merged without a re-verify')"
ok "$(fm "$B" status)" "status: blocked" "fixture: b is set aside through the real reconcile"
before=$(snap); own; asks "F2 owner held by an UNVERIFIED"
has "$out" "RACE or UNVERIFIED" "F2 owner UNVERIFIED: names the hold"

# ── F3: required scope asks Lachy ─────────────────────────────────────────────────────────────────
scen f3-unmarked
base
before=$(snap); opt "the resume guard" guard; asks "F3 --optional on an unmarked bullet"
scen f3-clause
mkro
mkt "$A" in_progress '- Consider every caller; add the X guard'
mkt "$B" open "$OWNER_BODY"
rec "$(row "$A" plan-blocked 'the X guard needs a schema')"
before=$(snap); opt "the X guard" x-guard; asks "F3 the marker is in another clause"
scen f3-twice
mkro
mkt "$A" in_progress '- consider a canary
- wire a canary into CI'
mkt "$B" open "$OWNER_BODY"
rec "$(row "$A" plan-blocked 'the canary')"
before=$(snap); opt; asks "F3 the part once marked and once unmarked"
scen f3-decisions
base
printf '\n## Decisions (gather 2026-10-01)\n\n- the resume filter changes stay in this task\n' >> "$D/$A.md"
before=$(snap); own; asks "F3 --owner, the part under ## Decisions"
# Its control: a `## Decided for you` section is an agent's call (ADR 0054), never a recorded human decision, and no
# brief text either (BRIEF_EXCLUDE), so the same part descopes and its pointer lands in ## Notes.
scen f3-decided-for-you
base
printf '\n## Decided for you (2026-10-27)\n\nCalls made for Lachy, never asked (ADR 0054): each stands unless the code shows it wrong.\n\n- Keep the resume filter changes here? → yes (decided for you at /thread:schedule, technical: x.py:3)\n' >> "$D/$A.md"
own
ok "$rc" 0 "F3 control: --owner, the part under ## Decided for you descopes (exit 0)"
has "$out" "[written]" "F3 control: [written]"
has "$(sec "$A" '## Notes' | grep -F "$POINTER")" "the resume filter changes" "F3 control: the pointer lands in ## Notes"
scen f3-repair-input
base
printf '\n## Repair input\n\n- keep the resume filter changes here\n' >> "$D/$A.md"
before=$(snap); own; asks "F3 --owner, the part under an unmarked ## Repair input line"
scen f3-floor
base
before=$(snap); own "the resume guard"; asks "F3 --owner, the part in an unmarked brief bullet (the required-scope floor)"
scen f3-adr
mkro
mkt "$A" in_progress '- consider a canary as ADR 0030 decision 4 allows'
mkt "$B" open "$OWNER_BODY"
rec "$(row "$A" plan-blocked 'the canary')"
before=$(snap); opt; asks "F3 a clause that cites an ADR"
# The clause heuristic fails closed: a coordinated second instruction, a negated marker, or a fence
for form in 'and:- Consider the docs, and add the X guard' 'but:- Consider the docs, but add the X guard' \
            'then:- Consider the docs, then add the X guard' 'not:- It is not optional to add the X guard' \
            'never:- Never consider skipping the X guard' "isnt:- The X guard isn't optional" "curly:- The X guard isn’t optional"; do
  scen "f3-form-${form%%:*}"
  brief "${form#*:}"
  before=$(snap); opt "the X guard" x-guard; asks "F3 form ${form%%:*} (${form#*:})"
done
scen f3-fenced-part
brief '- consider a canary:
```
wire a canary into CI
```'
before=$(snap); opt; asks "F3 the part also sits in a fenced code block"
has "$out" "fenced code block" "F3 fenced: says why"
# The owner floor is tied to the block: a paraphrase in neither the feedback nor the brief asks.
scen f3-owner-paraphrase
base
before=$(snap); own "resume guard work"; asks "F3 --owner, a paraphrase of required scope (in neither feedback nor brief)"
has "$out" "neither the latest Plan-blocked feedback run nor the brief" "F3 owner paraphrase: says why"
# A recorded decision holding the part asks: Approved gates, Gated inputs, a human Scope decision.
for sect in '## Approved gates|- spend: a canary run on the CI box — cap USD 5' \
            '## Gated inputs (awaiting sign-off)|- credential: a canary token' \
            '## Scope decision (gather 2026-10-01)|- a canary stays in this task'; do
  scen "f3-held-$(printf '%s' "${sect%%|*}" | tr 'A-Z' 'a-z' | tr -cd 'a-z' | cut -c1-16)"
  base
  printf '\n%s\n\n%s\n' "${sect%%|*}" "${sect#*|}" >> "$D/$A.md"
  before=$(snap); opt; asks "F3 the part under ${sect%%|*}"
  has "$out" "${sect%%|*}" "F3 ${sect%%|*}: names the section"
done
scen f3-feedback-only
base
before=$(snap); opt "integration machinery" machinery; asks "F3 a part found only in the feedback"

# ── F4: a second block after an automatic descope asks Lachy ──────────────────────────────────────
scen f4-new-run
base
opt
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
python3 "$SCRIPT" mark-started --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
rec "$(row "$A" plan-blocked 'Round 1: the guard still reaches into repair')" 2026-10-03T10:00:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 2 "fixture F4 (i): a new run 2"
before=$(snap); opt; asks "F4 (i) a new plan-block after the descope and its restart"
scen f4-same-run
base
opt
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
python3 "$SCRIPT" mark-started --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
rec "$(row "$A" plan-blocked "$FEEDBACK")" 2026-10-03T10:00:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")|$(fm "$A" status)|$(fm "$A" descope_armed)" "1|status: plan-blocked|<none>" "fixture F4 (ii): byte-identical feedback adds no run; the stamp is gone"
before=$(snap); opt; asks "F4 (ii) a byte-identical second block"
scen f4-armed
base
opt
before=$(snap); opt "a moved ref" moved-ref; asks_armed "F4 (iii) a different part at the same run while armed"
before=$(snap); own "a canary"; asks_armed "F4 (iv) the same part in another mode while armed"

# ── R: the refusal is durable and fails closed (ADR 0035 decision 2) ──────────────────────────────
inp() { python3 "$LI" inputs --note "$D/$1.md" --now "${INOW:-$NOW}"; }
j() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); v=eval(sys.argv[1]); print(v if isinstance(v, str) else json.dumps(v, separators=(",", ":"), sort_keys=True))' "$2"; }
hf() { j "$1" '[d["humanFix"]["act"], d["humanFix"]["handBack"], d["humanFix"]["label"]] if d["humanFix"] else None'; }
fp_a() { sha12 "$FEEDBACK"; }
answer() { python3 "$SCRIPT" record-answer --tasks "$A" --rollout "$D/$RO.md" --tasks-dir "$D" --now "${RNOW:-$NOW}" --kind decision \
  --ask "descope refused: keep the guard?" --answer "${1:-yes, hand it back}" --fingerprint "$(fp_a)" --form "${2:-hand-back}" >/dev/null 2>&1; }
H5_RUN1='["decide scope or defer",true,"(plan-blocked, Plan-blocked feedback run 1)"]'

scen r1
base
opt "the resume guard" guard
ok "$rc|$(refusals)" "3|1" "R1: exit 3 records one refusal"
has "$(sec "$A" '## Descope refused (automatic)')" "- 2026-10-03T09:00+00:00 descope refused (automatic) run=1 sha=$(fp_a), Plan-blocked feedback run 1: \"the resume guard\" (optional): \"the resume guard\" is required scope" \
  "R1: the line: the stamp, the block's key, the run, the part, the mode and why"
before=$(snap)
opt "the resume guard" guard
ok "$rc|$(snap)" "3|$before" "R1: a re-run exits 3 and writes no second line"
has "$out" "descope refused at Plan-blocked feedback run 1 (" "R1: the re-run cites the refusal"
opt
ok "$rc|$(snap)" "3|$before" "R1: another part of the same block exits 3 citing it: a later descope never overrides a refusal"
own
ok "$rc|$(refusals)" "3|1" "R1: … nor another mode"

scen r2
base
own "the resume guard"
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryWhy"]]')|$(hf "$I")" "[false,\"descope refused at Plan-blocked feedback run 1: Lachy decides the scope\"]|$H5_RUN1" \
  "R2: inputs reads the refusal: decide scope or defer, handBack true"
has "$(j "$I" 'd["humanFix"]["detail"]')" "descope refused (automatic) run=1 sha=$(fp_a)" "R2: the record is its detail"
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
python3 "$SCRIPT" mark-started --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
rec "$(row "$A" plan-blocked 'Round 1: the canary drags in integration machinery')" 2026-10-03T10:00:00Z
I=$(INOW=2026-10-03T10:00:00Z inp "$A")
ok "$(j "$I" '(d["humanFix"] or {}).get("act") != "decide scope or defer" and not d["autoRetryWhy"].startswith("descope refused")')" true \
  "R2: a new run is a new block: the old refusal no longer holds it"
opt
ok "$rc|$(refusals)" "0|1" "R2: … and the verb judges it afresh (exit 0)"

scen r3
base
grep -v '^<!-- run 1 end sha=' "$D/$A.md" > "$D/a.tmp" && mv "$D/a.tmp" "$D/$A.md"
ok "$(grep -c '^<!-- run ' "$D/$A.md")" 0 "fixture R3: the run's end marker is gone (a legacy run)"
opt "the resume guard" guard
ok "$rc" 3 "R3: exit 3"
has "$(sec "$A" '## Descope refused (automatic)')" "run=1 sha=$(fp_a)," "R3: the key falls back to the run text's sha"
ok "$(hf "$(inp "$A")")" "$H5_RUN1" "R3: the fallback key matches, so the verdict reads the refusal"

scen r4
base
ds "$A" --part "a canary" --optional --reason x
ok "$rc|$(refusals)" "2|0" "R4: usage (exit 2) records nothing"
opt "a canary" Not_Kebab
ok "$rc|$(refusals)" "1|0" "R4: an ERROR (exit 1) records nothing"
ok "$(grep -c '^## Descope refused' "$D/$A.md")" 0 "R4: no section at all"

scen r5
base
opt "the resume guard" guard
answer "keep the guard; hand it back"
I=$(inp "$A")
ok "$(j "$I" '[d["answerRecorded"]["form"], d["humanFix"]]')" '["hand-back",null]' "R5: an answer lifts the hold (H5's handBack is true, so the lead hands it back)"
ok "$(j "$I" 'd["autoRetryWhy"]')" "answered for this block (hand-back, 2026-10-03T09:00+00:00): descope refused at Plan-blocked feedback run 1: Lachy decides the scope" \
  "R5: the why names the answer, then the refusal it answers"
before=$(snap)
opt
ok "$rc|$(snap)" "3|$before" "R5: but never the refusal: a later descope still exits 3, writing nothing"

scen r6
base
printf '\n## Descope refused (automatic)\n\n- a hand-edited refusal\n' >> "$D/$A.md"
I=$(inp "$A")
ok "$(hf "$I")|$(j "$I" 'd["humanFix"]["detail"]')" "$H5_RUN1|- a hand-edited refusal" "R6: a malformed line fails closed: the refusal stands"
before=$(snap); opt
ok "$rc|$(snap)" "3|$before" "R6: the verb exits 3 on it too, writing nothing"

scen r7
base
opt "the resume guard" guard
ok "$(python3 - "$SCRIPT" "$D/$A.md" <<'PY'
import importlib.util, json, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
_lines, items, fenced = m._brief_items(m.Note(Path(sys.argv[2])))
print(any("descope refused" in i[3] for i in items) or any("descope refused" in f for f in fenced))
PY
)" False "R7: the refusal section is never brief text"

scen r8
base
opt "the resume guard" guard
answer
ST=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]')
hb=$(python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now 2026-10-03T09:05:00Z --answer "$ST" 2>&1); hbrc=$?
ok "$hbrc" 0 "R8: the lead's hand-back --answer"
python3 "$SCRIPT" mark-started --tasks "$A" --tasks-dir "$D" --now 2026-10-03T09:06:00Z >/dev/null 2>&1
rec "$(row "$A" plan-blocked "$FEEDBACK")" 2026-10-03T10:00:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 1 "R8: (an identical re-block writes no run)"
I=$(INOW=2026-10-03T10:00:00Z inp "$A")
ok "$(j "$I" 'd["answerRecorded"]')|$(hf "$I")" 'null|["decide scope or defer",true,"(plan-blocked, Plan-blocked feedback run 1, ask 2)"]' \
  "R8: the identical re-block after the spent answer is H5 again, ask 2 (a new item)"

scen r9
base
answer "leave it" left
before=$(snap)
opt
ok "$rc|$(snap)|$(refusals)" "1|$before|0" "R9: a block with a recorded answer exits 1, writing and recording nothing"
has "$out" "ERROR: descope: $A: answered for this block (" "R9: its ERROR line"

# R10: an armed descope (its hand-back never ran) records no refusal, so its re-run and hand-back stay its way back
# (repair § 2's **plan-blocked, descopable**): a second part refused while armed, then the original re-run.
scen r10
base
opt
ok "$rc|$(fm "$A" descope_armed)" "0|descope_armed: 2026-10-03T09:00+00:00" "fixture R10: descoped, armed (no hand-back yet)"
opt "a moved ref" moved-ref
ok "$rc|$(refusals)" "3|0" "R10: a second part while armed exits 3 and records no refusal"
before=$(snap); opt
ok "$rc|$(snap)" "0|$before" "R10: the armed descope's re-run is still exit 0, writing nothing"
has "$out" "[no-change]" "R10: … [no-change]"
I=$(inp "$A")
ok "$(j "$I" '(d["humanFix"] or {}).get("act") != "decide scope or defer" and not d["autoRetryWhy"].startswith("descope refused")')" true \
  "R10: the verdict is not H5"
printf '\n## Descope refused (automatic)\n\n- a hand-edited refusal\n' >> "$D/$A.md"
I=$(inp "$A")
ok "$(j "$I" '(d["humanFix"] or {}).get("act") != "decide scope or defer"')" true "R10: no refusal is read while armed, a malformed line included"
opt
ok "$rc" 0 "R10: … and the armed descope's re-run still exits 0"
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
ok "$(fm "$A" status)" "status: in_progress" "R10: the hand-back moves it"

# ── defer clears the stamp ────────────────────────────────────────────────────────────────────────
scen defer
base
opt
out=$(python3 "$SCRIPT" defer --tasks "$A" --rollout "$D/$RO.md" --tasks-dir "$D" 2>&1)
ok "$(fm "$A" descope_armed)" "<none>" "defer clears descope_armed"
has "$out" "descope_armed" "defer names descope_armed among what it clears"

# ── C: a task landed work replaces whole closes itself (p60-1, ADR 0086) ─────────────────────────────────────────────
# The claim is the engine's (`replaced` on a plan-blocked row), stamped by the real `reconcile` under the first-block rule,
# and `close-replaced` checks it: each PR through a fake gh (--gh-bin: every call logged, a state, base or failure per
# PR, the first N calls failing), each commit against a throwaway repo whose only remote is a local bare repo. The dead
# calls are the engine's own texts, read from task.workflow.js (the region before its orchestration marker, as
# prompt-invariants reads it), and a lead-written row through the real `lead-integrate.py set-aside`.
unset $(git rev-parse --local-env-vars 2>/dev/null)
engine_text() { node -e '
const fs = require("fs"), vm = require("vm")
const src = fs.readFileSync(process.argv[1], "utf8")
const head = src.slice(0, src.indexOf("// ---- Orchestration")).replace("export const meta", "const meta")
const ctx = { console, log: () => {}, agent: async () => null }
vm.createContext(ctx)
vm.runInContext(head + "\nvar __out = String(" + process.argv[2] + ");", ctx)
process.stdout.write(ctx.__out)' "$HERE/../task.workflow.js" "$1"; }
E_TRANSIENT=$(engine_text 'TRANSIENT_DIAGNOSIS')
E_ALLOW=$(engine_text 'ALLOWANCE_DIAGNOSIS')
E_WRAPPED=$(engine_text "integrationMarker('revise-stopped', ALLOWANCE_DIAGNOSIS, [])")
E_CLASSIFIER=$(engine_text "classifierDiagnosis({ stage: 'plan', label: 'plan:x', text: 'A safety classifier stopped this planning round partway through' })")
E_LINE=$(engine_text "replacedLine({ by: ['#422', '#430'], for: [] })")
ok "$(printf '%s' "$E_TRANSIENT" | cut -c1-32)|$(printf '%s' "$E_ALLOW" | cut -c1-17)" "transient infrastructure failure|allowance refusal" \
  "C fixture: the engine's own dead-call texts"
ok "$E_LINE" "Landed work replaces this task whole (two planner passes agree): #422, #430." "C fixture: the engine's claim line"

# The fake gh: `pr view <ref>` answers state $G/state-<key> (MERGED) and base $G/base-<key> (master); `repo view` master.
# A call exits 1 while $G/fail-all exists, for the first $(cat $G/fail-first) calls, or for a ref with $G/fail-<key>.
GH="$TMP/gh"
cat > "$GH" <<'SH'
#!/usr/bin/env bash
G="$GH_DIR"
printf '%s\n' "$*" >> "$G/gh.log"
n=$(( $(cat "$G/n" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$G/n"
key() { printf '%s' "$1" | tr -c 'A-Za-z0-9' '_'; }
k=$(key "${3:-}")
if [ -f "$G/fail-all" ] || { [ -f "$G/fail-first" ] && [ "$n" -le "$(cat "$G/fail-first")" ]; } || \
   { [ "$1 $2" = "pr view" ] && [ -f "$G/fail-$k" ]; }; then
  echo "gh: HTTP 502: Bad Gateway" >&2; exit 1
fi
case "$1 $2" in
  "pr view") printf '{"state":"%s","baseRefName":"%s","url":"%s","mergedAt":"2026-10-02T08:30:00Z","mergeCommit":{"oid":"%s"}}\n' \
      "$(cat "$G/state-$k" 2>/dev/null || echo MERGED)" "$(cat "$G/base-$k" 2>/dev/null || echo master)" "$3" \
      "dddddddddddddddddddddddddddddddddddddddd";;
  "repo view") echo master;;
  *) exit 2;;
esac
SH
chmod +x "$GH"

CLAIM='{"replaced":{"by":["#422","#430"],"for":[]}}'
CDIAG='The work this task asks for landed: #422 and #430 replace it whole.
Landed work replaces this task whole (two planner passes agree): #422, #430.'
FREE='## Blocker diagnosis

The first planner found #422 and #430 on master: they replace this task whole.

The second planner checked each Do item and the Verify on master: all met.'
# setfm <slug> <key> <value>: set (or add) one frontmatter key of note <slug>.
setfm() {
  python3 - "$D/$1.md" "$2" "$3" <<'PY2'
import re, sys
p, k, v = sys.argv[1:]
t = open(p).read()
head, body = t.split("\n---\n", 1)
lines = head.split("\n")
idx = [i for i, l in enumerate(lines) if re.match(r"^%s:" % re.escape(k), l)]
if idx:
    lines[idx[0]] = "%s: %s" % (k, v)
else:
    lines.append("%s: %s" % (k, v))
open(p, "w").write("\n".join(lines) + "\n---\n" + body)
PY2
}
# cscen <name>: a scenario with its own gh dir $G, Run record and Project root $R (an empty dir unless C5 makes a repo).
cscen() { scen "$1"; G="$TMP/gh-$1"; R="$TMP/root-$1"; mkdir -p "$G" "$R"; export GH_DIR="$G" THREAD_EVENTS_DIR="$TMP/ev-$1"; }
# cmkro [frontmatter lines...]: the rollout note, Project root $R, a ceiling, the queue a, b, c.
cmkro() {
  { printf -- '---\ntags: [task, rollout]\nstatus: in_progress\nprotocol_version: 5\nparallel_ceiling: 3\nprojects:\n  - "[[Proj]]"\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s`\n\n## Queue\n\n- [[%s]]\n- [[%s]]\n- [[%s]]\n' "$R" "$A" "$B" "$C"; } > "$D/$RO.md"
}
# rowx <slug> <status> <diagnosis> [<json merged over the row>]
rowx() {
  python3 -c 'import json,sys
s, st, d = sys.argv[1:4]
r = {"slug": s, "scope": "cross-cutting", "status": st, "prUrl": "", "blockerDiagnosis": d}
if len(sys.argv) > 4 and sys.argv[4]: r.update(json.loads(sys.argv[4]))
print(json.dumps({"rolloutSlug": "ro", "tasks": [r]}))' "$@"
}
# recx <row> [now] → $rout (stdout and stderr) and $rrc
recx() { rout=$(python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "${2:-2026-10-03T08:00:00Z}" <<<"$1" 2>&1); rrc=$?; }
cr() { out=$(python3 "$SCRIPT" close-replaced --tasks "$1" --rollout "${CRO:-$D/$RO.md}" --tasks-dir "$D" --gh-bin "$GH" --now "$NOW" "${@:2}" 2>&1); rc=$?; }
nxt() { python3 "$SCRIPT" next --rollout "$D/$RO.md" --tasks-dir "$D" --now "$NOW" --dry-run "$@" 2>/dev/null; }
nj() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); v=eval(sys.argv[1]); print(v if isinstance(v, str) else json.dumps(v, separators=(",", ":"), sort_keys=True, ensure_ascii=False))' "$2"; }
evs() { cat "$TMP/ev-$1"/*.jsonl 2>/dev/null | grep -c "\"kind\":\"$2\""; }
bytes() { cat "$D/$A.md" "$D/$RO.md" | shasum | cut -c1-40; }
# claimed [extra frontmatter...]: a, its brief and the planners' two free paragraphs under ## Blocker diagnosis (the shape
# production writes), plan-blocked through the real reconcile with the claim; b and c queued.
claimed() {
  cmkro
  mkt "$A" in_progress "$BRIEF

$FREE" "$@"
  mkt "$B" open "$OWNER_BODY"
  mkt "$C" open "body c"
  recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")"
}
STAMP1="replaced_claim: \"run=1 sha=$(sha12 "$CDIAG") by=#422,#430 for=\""

# C1: the Verify fixture, on production's note shape: two merged PRs replace it whole → closed with no ask, listed.
cscen c1
claimed
ok "$rrc|$(fm "$A" status)|$(fm "$A" replaced_claim)" "0|status: plan-blocked|$STAMP1" "C1: the claim is stamped on run 1 over the planners' free paragraphs"
ok "$(nj "$(nxt)" 'd["setAside"][0].get("replaced")')" '{"by":["#422","#430"],"for":[]}' "C1: next's setAside entry carries the live claim"
cr "$A"
ok "$rc" 0 "C1: close-replaced exits 0"
has "$out" "$A: closed (automatic): landed work replaces it whole (#422 (merged 2026-10-02), #430 (merged 2026-10-02)); Plan-blocked feedback run 1 [written]" "C1: its line"
hasnt "$out" "ASK" "C1: no ASK"
ok "$(fm "$A" status)|$(fm "$A" completed)|$(fm "$A" closed_replaced)" "status: done|completed: 2026-10-03|closed_replaced: 2026-10-03T09:00+00:00" "C1: done, completed, closed_replaced"
has "$(sec "$A" '## Closed (automatic)')" "- closed (automatic) 2026-10-03T09:00+00:00, Plan-blocked feedback run 1: landed work replaces this task whole: #422 (merged 2026-10-02), #430 (merged 2026-10-02); dependants covered: none; undo: say \"undo the close of [[$A]]\" to /thread:repair." "C1: the ## Closed (automatic) entry names the PRs, the run, the dependants and the undo"
ok "$(grep -c '^## Needs you' "$D/$A.md")" 0 "C1: no ## Needs you"
ok "$(sec "$RO" '## Notes' | grep -c "close: \[\[$A\]\] closed (automatic): landed work replaces it whole (#422 (merged 2026-10-02), #430 (merged 2026-10-02)); Plan-blocked feedback run 1; dependants covered: none; undo:")" 1 "C1: one rollout ## Notes close: line"
ok "$(evs c1 auto-close)" 1 "C1: one auto-close Run-record line"
N=$(nxt)
ok "$(nj "$N" '[d["setAside"], d["progress"]]')" '[[],"progress: 1/3 merged, 2 queued"]' "C1: next reads the task merged, with no setAside entry"
cr "$A"
ok "$rc|$(evs c1 auto-close)|$(sec "$RO" '## Notes' | grep -c "close: \[\[$A\]\]")" "0|1|1" "C1 re-run: exit 0, no second line or event"
has "$out" "[no-change]" "C1 re-run: [no-change]"
# its control: the same two paragraphs under a real ### Run 1 are a judged block, so the claim is not stamped
cscen c1-run
cmkro
mkt "$A" in_progress "$BRIEF

## Blocker diagnosis

### Run 1 (2026-10-02T08:00+00:00)

The first planner found #422 and #430 on master: they replace this task whole.

<!-- run 1 end sha=$(sha12 'The first planner found #422 and #430 on master: they replace this task whole.') -->"
recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")"
ok "$(fm "$A" replaced_claim)" "<none>" "C1 control: a real ### Run 1 before it bars the first claim"
has "$rout" "$A: replaced claim not stamped: an earlier block made no such claim (ADR 0086)" "C1 control: reconcile says so"
# its variant: the closed task was the rollout's last unlanded one → complete, the closed task counted merged
cscen c1-last
claimed
setfm "$B" status done; setfm "$C" status done
cr "$A"
ok "$rc|$(nj "$(nxt)" '[d["halt"], d["progress"]]')" '0|["complete","progress: 3/3 merged — rollout complete"]' "C1 variant: next reads complete, the closed task merged"

# C2: the same task with one PR unmerged is not closed, nothing written, and it stays on today's path.
cscen c2
claimed
echo OPEN > "$G/state-430"
before=$(snap)
cr "$A"
ok "$rc" 3 "C2: an OPEN PR exits 3"
has "$out" "NO-CLOSE: [[$A]] PR 430 is OPEN; nothing written" "C2: its NO-CLOSE line"
ok "$(snap)" "$before" "C2: nothing written"
ok "$(python3 "$LI" inputs --note "$D/$A.md" --now "$NOW" | python3 -c 'import json,sys; print(json.load(sys.stdin)["autoRetry"])')" True "C2: inputs still reads autoRetry: true"

# C3: no claim, an older run's claim, a malformed `replaced`; next's entry carries `replaced` only for a live claim.
cscen c3
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
recx "$(rowx "$A" plan-blocked "$FEEDBACK")"
before=$(snap); cr "$A"
ok "$rc|$(snap)" "3|$before" "C3: no claim exits 3, nothing written"
has "$out" "no live replaced claim" "C3: says why"
ok "$(nj "$(nxt)" '"replaced" in d["setAside"][0]')" false "C3: next's entry has no replaced"
setfm "$A" replaced_claim "\"run=1 sha=000000000000 by=#422 for=\""
before=$(snap); cr "$A"
ok "$rc|$(snap)" "3|$before" "C3: a claim keyed on another run is not live (exit 3)"
ok "$(nj "$(nxt)" '"replaced" in d["setAside"][0]')" false "C3: … and next's entry carries none"
# A `for` slug with whitespace or a comma is malformed too: `replaced_claim:` could never be read back with one.
for bad in 'by:{"by":["PR four"],"for":[]}' 'space:{"by":["#422"],"for":["my task b"]}' 'comma:{"by":["#422"],"for":["b,c"]}'; do
  cscen "c3-bad-${bad%%:*}"
  cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
  recx "$(rowx "$A" plan-blocked "$CDIAG" "{\"replaced\":${bad#*:}}")"
  ok "$rrc|$(fm "$A" replaced_claim)|$(fm "$A" status)" "1|<none>|status: plan-blocked" "C3 (${bad%%:*}): a malformed replaced is an ERROR, stamps nothing, and the row lands"
  has "$rout" "ERROR: $A: replaced is not null or an object" "C3 (${bad%%:*}): its ERROR line"
done

# C4: dependants.
cscen c4
claimed
mkt "$B" open "$OWNER_BODY" 'depends-on:' "  - \"[[$A]]\""
before=$(snap); cr "$A"
ok "$rc|$(snap)" "3|$before" "C4: an unfinished dependant missing from for exits 3"
has "$out" "an unfinished dependant the claim does not cover: [[$B]]" "C4: names it"
JB=$(printf '{"replaced":{"by":["#422","#430"],"for":["[[%s]]"]}}' "$B")
recx "$(rowx "$A" plan-blocked "$CDIAG" "$JB")"
ok "$(fm "$A" replaced_claim)" "replaced_claim: \"run=1 sha=$(sha12 "$CDIAG") by=#422,#430 for=$B\"" "C4: a re-reconcile of the same run restamps it with the dependant"
cr "$A"
ok "$rc" 0 "C4: named in for → closed"
has "$(sec "$A" '## Closed (automatic)')" "dependants covered: [[$B]]" "C4: the entry names the dependant covered"
ok "$(nj "$(nxt)" 'd["start"]')" "[\"$B\",\"$C\"]" "C4: next then starts the dependant"
for st in done dropped; do
  cscen "c4-$st"
  claimed
  mkt "$B" "$st" "$OWNER_BODY" 'depends-on:' "  - \"[[$A]]\""
  cr "$A"; ok "$rc" 0 "C4: a $st dependant is ignored"
done
# The auto-close event's `dependants` is the claim's `for` count: the same number on the first write and on a re-run that
# writes a lost event (a finished dependant named in `for` counts in both).
cscen c4-count
claimed
mkt "$B" done "$OWNER_BODY" 'depends-on:' "  - \"[[$A]]\""
recx "$(rowx "$A" plan-blocked "$CDIAG" "$JB")"
evdeps() { cat "$THREAD_EVENTS_DIR"/*.jsonl 2>/dev/null | grep '"kind":"auto-close"' | grep -o '"dependants":[0-9]*' | tr '\n' ' '; }
cr "$A"; first=$(evdeps); rm -rf "$THREAD_EVENTS_DIR"; cr "$A"
ok "$rc|$first|$(evdeps)" '0|"dependants":1 |"dependants":1 ' "C4: the event's dependants is the for count, on the first write and on a re-run's"
cscen c4-outside
claimed
printf -- '---\ntags: [task]\nstatus: open\ndepends-on:\n  - "[[%s]]"\n---\n\nelsewhere\n' "$A" > "$D/other-p1-1-x.md"
cr "$A"; ok "$rc" 3 "C4: a dependant outside the rollout counts"

# C5: the mechanical checks.
cscen c5
git -c init.defaultBranch=master init -q --bare "$TMP/c5.git"
git clone -q "$TMP/c5.git" "$TMP/c5-seed" 2>/dev/null
gc() { git -C "$1" -c user.name=t -c user.email=t@t commit -q --allow-empty -m "$2"; }
gc "$TMP/c5-seed" base; git -C "$TMP/c5-seed" push -q origin HEAD:master
rm -rf "$R"; git clone -q "$TMP/c5.git" "$R"
gc "$TMP/c5-seed" later; git -C "$TMP/c5-seed" push -q origin HEAD:master
ON=$(git -C "$TMP/c5-seed" rev-parse HEAD)
gc "$TMP/c5-seed" side; git -C "$TMP/c5-seed" push -q origin HEAD:refs/heads/side
OFF=$(git -C "$TMP/c5-seed" rev-parse HEAD)
claimed
cr "$A"
ok "$rc|$([ -f "$R/.git/FETCH_HEAD" ] && echo fetched || echo none)" "0|none" "C5: a PR-only claim closes in a root without the merge commit, with no fetch"
cscen c5-base
claimed
echo develop > "$G/base-422"
cr "$A"; ok "$rc" 3 "C5: merged into a non-default base exits 3"
has "$out" "PR 422 merged into 'develop', not the default branch 'master'" "C5: says so"
csha() {  # csha <name> <sha>: a scenario whose claim names one commit, in the C5 root
  cscen "$1"; rm -rf "$R"; cp -R "$TMP/root-c5" "$R"
  cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
  local j; j=$(printf '{"replaced":{"by":["%s"],"for":[]}}' "$2")
  recx "$(rowx "$A" plan-blocked "$CDIAG" "$j")"
}
csha c5-on "${ON:0:12}"
ok "$(git -C "$R" cat-file -t "$ON" 2>/dev/null || echo missing)" missing "C5 fixture: the root does not hold the commit"
cr "$A"; ok "$rc" 0 "C5: a commit origin/master holds closes after the fetch"
csha c5-off "$OFF"
cr "$A"; ok "$rc" 3 "C5: a commit not on origin/master exits 3"
has "$out" "commit $OFF is not on origin/master" "C5: says so"
csha c5-gone "$ON"
mv "$TMP/c5.git" "$TMP/c5.gone"
before=$(bytes); cr "$A"
ok "$rc|$(bytes)" "4|$before" "C5: a fetch that fails exits 4 (UNREAD), the task and rollout notes byte-equal"
has "$out" "UNREAD: [[$A]] git fetch origin master failed" "C5: its UNREAD line"
mv "$TMP/c5.gone" "$TMP/c5.git"
cscen c5-ghdown
claimed
touch "$G/fail-all"
before=$(bytes); cr "$A"
ok "$rc|$(bytes)" "4|$before" "C5: gh failing every call exits 4, both notes byte-equal"
ok "$(grep -c '^pr view 422 ' "$G/gh.log")|$(grep -c '^pr view 430 ' "$G/gh.log")" "2|2" "C5: two calls per read"
cscen c5-ghonce
claimed
echo 1 > "$G/fail-first"
cr "$A"; ok "$rc" 0 "C5: gh failing once, then answering MERGED, closes"
cscen c5-mixed
claimed
touch "$G/fail-422"; echo OPEN > "$G/state-430"
cr "$A"; ok "$rc" 3 "C5: one PR unread and another OPEN exits 3 (a refuted entry wins)"

# C6: the refusals.
cscen c6-answered
claimed
python3 "$SCRIPT" record-answer --tasks "$A" --rollout "$D/$RO.md" --tasks-dir "$D" --now "$NOW" --kind decision \
  --ask "close it?" --answer "leave it" --fingerprint "$(sha12 "$CDIAG")" --form left >/dev/null 2>&1
before=$(snap); cr "$A"
ok "$rc|$(snap)" "1|$before" "C6: an answered block exits 1, nothing written"
cscen c6-pr
claimed 'pr: https://github.com/o/r/pull/9'
cr "$A"; ok "$rc" 3 "C6: a valued pr: exits 3"; has "$out" "the task holds a PR of its own" "C6: says so"
cscen c6-clears
claimed 'clears:' '  - "[[proj-bug]]"'
cr "$A"; ok "$rc" 3 "C6: a non-empty clears: exits 3"; has "$out" "a fix with clears: is done only once Proven, ADR 0078" "C6: says so"
cscen c6-clears-empty
claimed 'clears: []'
cr "$A"; ok "$rc" 0 "C6: clears: [] closes"
cscen c6-descoped
claimed
opt
ok "$rc" 0 "C6 fixture: an automatic descope of the claimed block"
cr "$A"; ok "$rc" 3 "C6: a block with an automatic descope exits 3"
cscen c6-refused
claimed
opt "the resume guard" guard
ok "$rc" 3 "C6 fixture: a recorded descope refusal"
cr "$A"; ok "$rc" 3 "C6: a recorded descope refusal exits 3"
cscen c6-undone
claimed 'close_undone: 2026-10-02T09:00+00:00'
cr "$A"; ok "$rc" 3 "C6: close_undone: exits 3"; has "$out" "it never closes itself again" "C6: says so"
cscen c6-state
claimed
mkt "$C" in_progress "body c"
recx "$(rowx "$C" blocked 'the verifier stayed red')"
cr "$C"; ok "$rc" 1 "C6: a note not plan-blocked exits 1"
printf -- '---\ntags: [task, rollout]\nstatus: in_progress\n---\n\n## Notes\n' > "$D/other-rollout-2026-10-03.md"
CRO="$D/other-rollout-2026-10-03.md" cr "$A"; ok "$rc" 1 "C6: a --rollout the note does not name exits 1"
cr "$A,$B"; ok "$rc" 2 "C6: usage: two slugs exits 2"
cr "$A" --reason x; ok "$rc" 2 "C6: usage: --reason without --undo exits 2"
before=$(snap); cr "$A" --dry-run
ok "$rc|$(snap)|$(evs c6-state auto-close)" "0|$before|0" "C6: --dry-run writes nothing"

# C7: the undo, by its three arms.
hb_lines() { cat "$TMP/ev-$1"/*.jsonl 2>/dev/null | grep '"kind":"handed-back"' | grep -c '"via":"retry"'; }
undone_ok() {  # undone_ok <label>: the section and three keys gone, close_undone: and the Repair input line kept
  ok "$(fm "$A" completed)|$(fm "$A" closed_replaced)|$(fm "$A" replaced_claim)|$(grep -c '^## Closed (automatic)' "$D/$A.md")" "<none>|<none>|<none>|0" "$1: the section and three keys gone"
  ok "$(fm "$A" close_undone)" "close_undone: 2026-10-03T09:00+00:00" "$1: close_undone: stamped"
  has "$(sec "$A" '## Repair input')" "- (undo) 2026-10-03: the automatic close of 2026-10-03T09:00+00:00 was undone on Lachy's word: #430 never shipped the guard. #422, #430 does not replace this task: plan it." "$1: the Repair input line"
}
cscen c7-queue
claimed
cr "$A"
# --rollout is typed by the caller: a live rollout named by a relative path, or through a symlink, is still the queue arm.
ln -s "$D" "$TMP/c7-link"
rel=$(cd "$D" && python3 "$SCRIPT" close-replaced --undo --dry-run --reason x --tasks "$A" --rollout "$RO.md" --tasks-dir "$D" --now "$NOW" 2>&1 | tail -1)
CRO="$TMP/c7-link/$RO.md" cr "$A" --undo --dry-run --reason x
ok "$rel|$(printf '%s\n' "$out" | tail -1)" "undo: queue|undo: queue" "C7 queue: a live rollout named by a relative or a symlinked path is still the queue arm"
cr "$A" --undo --reason "#430 never shipped the guard"
ok "$rc" 0 "C7 queue: exit 0"
has "$out" "undo: queue" "C7 queue: its last line names the arm"
undone_ok "C7 queue"
ok "$(fm "$A" status)" "status: in_progress" "C7 queue: handed back"
ok "$(sec "$RO" '## Notes' | grep -c "close undone: \[\[$A\]\]")|$(sec "$RO" '## Notes' | grep -c " close: \[\[$A\]\]")" "1|0" "C7 queue: the rollout line reads close undone:"
ok "$(hb_lines c7-queue)" 1 "C7 queue: one handed-back via=retry line (his act)"
ok "$(nj "$(nxt --running '')" 'd["restart"]')" "[\"$A\"]" "C7 queue: next lists the task to restart"
recx "$(rowx "$A" plan-blocked "$CDIAG
Again." "$CLAIM")" 2026-10-03T10:00:00Z
cr "$A"; ok "$rc" 3 "C7 queue: a close of its next block exits 3"
for pz in 'paused: 2026-10-03T08:30+00:00' 'pause_requested: true'; do
  cscen "c7-paused-${pz%%:*}"
  claimed
  cr "$A"
  setfm "$RO" "${pz%%:*}" "${pz#*: }"
  cr "$A" --undo --reason "#430 never shipped the guard"
  ok "$rc" 0 "C7 paused (${pz%%:*}): exit 0"
  has "$out" "undo: paused" "C7 paused (${pz%%:*}): the arm"
  undone_ok "C7 paused (${pz%%:*})"
  ok "$(fm "$A" status)|$(hb_lines "c7-paused-${pz%%:*}")" "status: plan-blocked|0" "C7 paused (${pz%%:*}): plan-blocked, no hand-back"
  ok "$(nj "$(nxt)" '[s["slug"] for s in d["setAside"]]')" "[\"$A\"]" "C7 paused (${pz%%:*}): next lists it set aside"
done
for fin in done superseded; do
  cscen "c7-backlog-$fin"
  claimed
  cr "$A"
  mkdir -p "$D/Archive/Rollouts"
  if [ "$fin" = done ]; then
    setfm "$RO" status done; mv "$D/$RO.md" "$D/Archive/Rollouts/$RO.md"; RON="$D/Archive/Rollouts/$RO.md"
  else
    setfm "$RO" superseded_by '"[[proj-rollout-2026-10-09]]"'; RON="$D/$RO.md"
  fi
  mkdir -p "$D/Archive"; mv "$D/$A.md" "$D/Archive/$A.md"
  cr "$A" --undo --reason "#430 never shipped the guard"
  ok "$rc" 0 "C7 backlog ($fin): exit 0"
  has "$out" "undo: backlog" "C7 backlog ($fin): the arm"
  ok "$([ -f "$D/$A.md" ] && echo root)|$([ -f "$D/Archive/$A.md" ] && echo archived || echo gone)" "root|gone" "C7 backlog ($fin): the task note is back in the root"
  undone_ok "C7 backlog ($fin)"
  ok "$(fm "$A" status)|$(fm "$A" rollout)|$(hb_lines "c7-backlog-$fin")" "status: open|<none>|0" "C7 backlog ($fin): open, no rollout:, no hand-back"
  ok "$(awk '$0=="## Notes"{on=1; next} on && /^## /{exit} on' "$RON" | grep -c "close undone: \[\[$A\]\]")" 1 "C7 backlog ($fin): the finished rollout's line reads close undone:"
done
cscen c7-usage
claimed
cr "$A" --undo; ok "$rc" 2 "C7: --undo without --reason exits 2"
cr "$A" --undo --reason x; ok "$rc" 1 "C7: --undo on a task this verb did not close exits 1"

# C8: the first-block rule, and the dead calls that never count as a judged block.
cscen c8-first
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
recx "$(rowx "$A" plan-blocked "$FEEDBACK")"
recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "<none>" "C8: a claim on run 2 after an unclaimed run 1 is not stamped"
has "$rout" "$A: replaced claim not stamped: an earlier block made no such claim (ADR 0086)" "C8: reconcile's line"
cr "$A"; ok "$rc" 3 "C8: … and the close exits 3"
cscen c8-confirm
claimed
echo OPEN > "$G/state-430"
cr "$A"; ok "$rc" 3 "C8 fixture: run 1's claim refused (OPEN)"
D2='Run 2 found the same: #430 merged since and #422 before it.
Landed work replaces this task whole (two planner passes agree): #422, #430.'
recx "$(rowx "$A" plan-blocked "$D2" '{"replaced":{"by":["#430","#422"],"for":[]}}')" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "replaced_claim: \"run=2 sha=$(sha12 "$D2") by=#422,#430 for=\"" "C8: run 2 confirming the set restamps it on run 2's key"
rm "$G/state-430"
cr "$A"; ok "$rc" 0 "C8: … and it closes once gh reads MERGED"
cscen c8-other
claimed
recx "$(rowx "$A" plan-blocked "Another set.
Landed work replaces this task whole (two planner passes agree): #500." '{"replaced":{"by":["#500"],"for":[]}}')" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "<none>" "C8: run 2 claiming another set removes the key"
cscen c8-transient-between
claimed
recx "$(rowx "$A" plan-blocked "$E_TRANSIENT")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "$STAMP1" "C8: a transient run between claims keeps the key"
ok "$(nj "$(nxt)" '"replaced" in d["setAside"][0]')" false "C8: … not live while it is on top"
cr "$A"; ok "$rc" 3 "C8: … so nothing closes"
recx "$(rowx "$A" plan-blocked "$D2" "$CLAIM")" 2026-10-03T09:00:00Z
ok "$(fm "$A" replaced_claim)" "replaced_claim: \"run=3 sha=$(sha12 "$D2") by=#422,#430 for=\"" "C8: a later run confirming it restamps it"
cscen c8-transient-first
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
recx "$(rowx "$A" plan-blocked "$E_TRANSIENT")"
recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "replaced_claim: \"run=2 sha=$(sha12 "$CDIAG") by=#422,#430 for=\"" "C8: a transient run before the first claim does not bar it"
cscen c8-allowance
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
recx "$(rowx "$A" blocked "$E_ALLOW")"
recx "$(rowx "$A" blocked "$E_WRAPPED")" 2026-10-03T08:10:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 2 "C8 fixture: an allowance run and a wrapped allowance run"
recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "$STAMP1" "C8: an allowance block and its wrapped form do not bar the first claim"
cscen c8-lead
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
printf '%s' 'workflow call failed: API Error: Connection closed mid-response' | python3 "$LI" set-aside --note "$D/$A.md" --kind own \
  | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now 2026-10-03T08:00:00Z >/dev/null 2>&1
ok "$(sec "$A" '## Blocker diagnosis' | grep -c 'workflow call failed:')" 1 "C8 fixture: the lead's own dead-call row"
recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "$STAMP1" "C8: a lead-written dead call does not bar the first claim"
cscen c8-classifier
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
recx "$(rowx "$A" blocked "$E_CLASSIFIER")"
recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "<none>" "C8: a classifier stop is a judged run: it bars the first claim"
cscen c8-review
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
recx "$(rowx "$A" review-blocked "" '{"reviewFeedback":["the guard misses the moved ref"]}')"
recx "$(rowx "$A" plan-blocked "$CDIAG" "$CLAIM")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "<none>" "C8: an earlier Review-blocked run bars the first claim"
cscen c8-quote
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
QD='transient infrastructure failure was only the first symptom: #422 and #430 replace this task whole.
Landed work replaces this task whole (two planner passes agree): #422, #430.'
recx "$(rowx "$A" plan-blocked "$QD" "$CLAIM")"
ok "$(fm "$A" replaced_claim)" "replaced_claim: \"run=1 sha=$(sha12 "$QD") by=#422,#430 for=\"" "C8: a claimed row quoting the transient text is still read as a claim"
# … and as a judged run (its claim line, whatever its text classifies as): a later claim on another set is no first claim,
recx "$(rowx "$A" plan-blocked "Another set.
Landed work replaces this task whole (two planner passes agree): #500." '{"replaced":{"by":["#500"],"for":[]}}')" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "<none>" "C8: run 2 claiming another set after the quoting run removes the key"
has "$rout" "$A: replaced claim not stamped: an earlier block made no such claim (ADR 0086)" "C8: … and reconcile says so"
# while a later claim on the same set confirms it.
cscen c8-quote-confirm
cmkro; mkt "$A" in_progress "$BRIEF"; mkt "$B" open x; mkt "$C" open x
recx "$(rowx "$A" plan-blocked "$QD" "$CLAIM")"
recx "$(rowx "$A" plan-blocked "$D2" "$CLAIM")" 2026-10-03T08:30:00Z
ok "$(fm "$A" replaced_claim)" "replaced_claim: \"run=2 sha=$(sha12 "$D2") by=#422,#430 for=\"" "C8: run 2 confirming the quoting run's set restamps it on run 2's key"

echo
if [ "$fail" -eq 0 ]; then echo "reconcile-rollout-descope: ALL PASS"; else echo "reconcile-rollout-descope: SOME FAILED"; fi
exit "$fail"
