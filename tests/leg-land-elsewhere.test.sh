#!/usr/bin/env bash
# skills/execute/scripts/leg.py: a hand-resolved land merge in a checkout this Leg does not run in (L17v, p80-2; the
# review itself is L17u, tests/leg-land.test.sh).
#   L17v  one chain over two repos, R (row a1) and R2 (row b1), R2's Chain copy holding a merge resolved by hand:
#         v7 a closed Leg's land logs its review owed, and the next Leg's restart is that copy; v4 a Codex Leg runs it
#         itself; v1 a Leg in R's copy goes on with the row it can claim, then hands over to a Leg opened in R2's copy,
#         which reviews it, lands it and completes; v2 with every row done, next is `handoff` and never `complete`; v3
#         --review-open is refused from the wrong copy; v5 a stand, or the branch merged by hand, clears the owed line,
#         and a later land logs it again; v6 a copy no row works in opens as `claude`; v8 after Complete, --retire's
#         follow-on names the copy to open.
# It runs git and a python subprocess per step, so it is slow by kind; the Slow tier follows tests/ci-seconds.tsv's
# measured medians (fast-tier.py's check (j), ADR 0084 d3), so it joins with a SLOW line once its median reaches 180 s.
# A temp vault (a git repo) and temp repos with literal origins; no network. HOME, the git config and the lock dirs are
# temp; --now and --session are pinned. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
LEG="$root/skills/execute/scripts/leg.py"
UR="$root/skills/_shared/scripts/unfinished-rollout.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
holders=()
cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master; git config --global advice.detachedHead false
export LANDING_REGISTER="$TMP/register.md"; : > "$LANDING_REGISTER"
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_EVENTS_DIR="$TMP/events" TMPDIR="$TMP/t" THREAD_HEAT_LEVEL=0
export THREAD_CHAIN_COPY_DIR="$TMP/chains" THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh"
mkdir -p "$TMPDIR" "$TMP/bin"
printf '#!/bin/sh\nexit 1\n' > "$TMP/bin/gh"; chmod +x "$TMP/bin/gh"; export PATH="$TMP/bin:$PATH"
NOW=2026-10-20T10:00+00:00
REFL="close-score: demo-rollout-2026-10-20: recorded t-20261020T100000Z-abc123 (completion)"

. tests/lib/leg-fixtures.sh   # the shared helpers (scen, mkro, mkt, leg, q, the repo helpers, cscen, ...)

# ════ L17v: a land review owed in another checkout is run by a Leg opened there (p80-2) ════════════════════════════════
# handres <text>: R2's copy $D takes master's c.txt conflict by hand; $M the merge
handres() {
  git -C "$D" merge --no-ff -m "🔀 land: merge master into chain/$RO" refs/heads/master >/dev/null 2>&1
  printf '%s\n' "$1" > "$D/c.txt"; git -C "$D" add c.txt; git -C "$D" commit -q --no-edit; M=$(git -C "$D" rev-parse HEAD)
}
# at <session> <copy> <verb> [args]…: leg.py as that Leg, from its cwd
at() { local s=$1 c=$2; shift 2; SESS=$s CWD=$c leg "$@"; }
# r2 <key>…: keys of the last land's entry for R2, `|`-joined
r2() { q "'|'.join(str(e[k]) for e in d['lands'] if e['checkout'] == '$R2' for k in '$*'.split())"; }
act() { q '"%s|%s" % (d["action"], d.get("task"))'; }   # the last next's action and task
# keep / back: the vault's notes set aside, and put back as they were (the repos stay as they are)
keep() { rm -rf "$TMP/keep"; cp -Rp "$T" "$TMP/keep"; }
back() { rm -rf "$T"; cp -Rp "$TMP/keep" "$T"; }

cscen l17v; R="$S/r"; R2="$S/r2"; C="$S/chains/r-$RO"; D="$S/chains/r2-$RO"
mkrepo "$R" https://github.com/o/r.git; mkrepo "$R2" https://github.com/o/r2.git
mkro '' "b1~cc-two~$R2~\`repo:$R2//b1.txt\`" "a1~cc-one~$R~\`repo:$R//a1.txt\`"; mkt b1; mkt a1
CWD="$R" leg copies; ok "$rc" 0 "L17v: the chain's two Chain copies"
at s1 "$D" begin --cwd "$D"; ok "$rc" 0 "L17v: Leg 1 begins in R2's copy"
export SESS=s1 CWD="$D"; work "$D" b1 c.txt "b's c"; unset SESS CWD
pcommit "$R2" c.txt "a peer's c" "a peer lands c.txt"
at s1 "$D" land; ok "$rc|$(r2 state why)" "0|stood|conflict in c.txt" "L17v: b1's land conflicts"
at s1 "$D" close --outcome handoff --cwd "$D"; ok "$rc|$(q 'd["handover"]["task"]')" "0|a1" "L17v: Leg 1 hands over to a1's launch"
at s1 "$D" handed --listed; ok "$rc" 0 "L17v: … listed"
handres "both c"

# v7: the closed Leg's own land, in that very copy: it holds no review, so the next Leg opens there
keep
at s1 "$D" land
ok "$rc|$(r2 state)|$(q "[e['reviewFrom']['cwd'] for e in d['lands'] if e['reviewFrom']]")|$(logn "Leg 1 land review owed: $R2 at $M\$")" \
  "0|review|['$D']|1" "L17v7: a closed Leg's land logs the review owed, from the copy it is in"
at s2 "$C" status
ok "$(q '[d["chain"], d["next"]["action"], d["restart"]["cwd"], d["restart"]["harness"], d["restart"]["task"], d["restart"]["anyLaunch"], d["restart"]["blockedBy"]]')" \
  "['awaiting-successor', 'review', '$D', 'claude', None, False, None]" "L17v7: … and the next Leg's restart is that copy, on no task"
has "$(q 'd["restart"]["tldr"]')" "it runs the land review of merge ${M:0:12}" "L17v7: … its tldr saying why"
back

at s2 "$C" begin --cwd "$C"; ok "$rc|$(q '[d["leg"], d["landFirst"], d["next"]["action"]]')" "0|[2, True, 'claim']" "L17v1: Leg 2 begins in R's copy"

# v4: a Codex Leg's engine binds its workdir, so it runs the round where it is
keep; subst "$T/$RO.md" "session s2 in cc-one from" "session s2 in cx-one from"
at s2 "$C" land; ok "$rc|$(r2 state reviewFrom)|$(logn 'land review owed:')" "0|review|None|0" "L17v4: a Codex Leg hands nothing over"
back

# v1: the Leg in R's copy logs it owed once, goes on with a1, then hands over
at s2 "$C" land --dry-run; ok "$rc|$(logn 'land review owed:')" "0|0" "L17v1: --dry-run logs nothing"
at s2 "$C" land; h=$(r2 head)
ok "$rc|$(r2 state why)|$(q "[[e['reviewFrom'][k] for k in ('alias', 'folder', 'cwd')] for e in d['lands'] if e['reviewFrom']]")" \
  "0|review|None|[['cc-two', '$R2', '$D']]" \
  "L17v1: land asks for the review, and names the Leg that can run it"
has "$(q "[e['reviewFrom']['launch'] for e in d['lands'] if e['reviewFrom']]")" "cc-two from $D: " "L17v1: … its launch line in R2's copy"
at s2 "$C" land; ok "$(r2 state)|$(logn "Leg 2 land review owed: $R2 at $M\$")|$(logn 'land review owed:')" "review|1|1" "L17v1: a second land logs no second line"
at s2 "$C" next; ok "$(act)" "claim|a1" "L17v1: the Leg goes on with the row it can claim"
# v3: never set down as his from a Leg that ran no round
snap; at s2 "$C" land --review-open "$M=could not run"; ok "$rc" 1 "L17v3: --review-open from the wrong copy is exit 1"
has "$err" "its review runs in a Leg opened in $D: run leg.py land, then next" "L17v3: … naming the copy"; same "L17v3"
export SESS=s2 CWD="$C"; work "$C" a1 a1.txt "a's work"; leg land; unset SESS CWD
ok "$(r2 state)|$(q "[e['state'] for e in d['lands'] if e['checkout'] == '$R'][0]")|$(logn 'land review owed:')" "review|landed|1" "L17v1: a1 lands, b1 waits for its review"
at s2 "$C" next
ok "$(act)|$(q 'd["reason"]')|$(q 'd["next"]')" \
  "handoff|None|land review: merge ${M:0:12} in $D is read by a Leg opened there|{'task': None, 'alias': 'cc-two', 'folder': '$R2'}" \
  "L17v2: every row done, next is handoff to that copy, never complete"
at s2 "$C" close --outcome complete --cwd "$C" --reflection "$REFL"; ok "$rc" 1 "L17v2: Complete is refused"
has "$err" "the chain is not complete (next is review)" "L17v2: … naming the review"

# v5: a stand clears the owed line, and so does the branch merged by hand; a later land logs it again
keep; m0=$(git -C "$R2" rev-parse master)
at s2 "$C" land --red "a red"; at s2 "$C" next; ok "$(act)" "complete|None" "L17v5: a stand clears the owed line: next reads the rows"
at s2 "$C" land; ok "$(logn 'land review owed:')" 2 "L17v5: … the next land that finds it due logs it again"
at s2 "$C" next; ok "$(act)" "handoff|None" "L17v5: … and next hands over again"
snap; at s2 "$C" land --red "a red"; at s2 "$C" land --red "a red"
ok "$(logn "land stood: $R2: Verify red after a land merge: a red\$")" 2 "L17v5: the same stand after an owed line is logged, then never twice"
back
git -C "$R2" merge -q --ff-only "chain/$RO"
at s2 "$C" land; ok "$(r2 state)|$(logn "land: close-outs on master in $R2 (${h:0:12})\$")" "current|1" "L17v5: the branch merged by hand is logged landed"
at s2 "$C" next; ok "$(act)" "complete|None" "L17v5: … which clears it too"
at s2 "$C" land; ok "$(logn "land: close-outs on master in $R2")" 1 "L17v5: … logged once"
back; git -C "$R2" reset -q --hard "$m0"

# v1, the hand-over: the Waiting list opens the next Leg in R2's copy, and only there
at s2 "$C" close --outcome handoff --cwd "$C"
ok "$rc|$(q '[d["handover"][k] for k in ("cwd", "harness", "task")]')" "0|['$D', 'claude', None]" "L17v1: the hand-over opens in R2's copy"
has "$(q 'd["handover"]["tldr"]')" "it runs the land review of merge ${M:0:12}" "L17v1: … its tldr saying why"
at s2 "$C" handed --listed; ok "$rc|$(q 'd["listed"]')|$(q 'd["status_line"].split("state=")[1].split()[0]')" "0|True|done" "L17v1: … listed"
out=$(python3 "$UR" waiting --now "$NOW" --tasks-dir "$T" 2>"$TMP/err")
ok "$(q '[(w["slug"], w["cwd"]) for w in d["waiting"]]')" "[('$RO', '$D')]" "L17v1: the Waiting list lists the chain at that cwd"
at s3 "$C" begin --cwd "$C"; ok "$rc" 4 "L17v1: begin from R's copy is the wrong launch"
has "$err" "wrong launch: the land review of merge ${M:0:12} runs as \`cc-two\` from \`$D\`" "L17v1: … naming R2's copy"
at s3 "$D" begin --cwd "$D"
ok "$rc|$(q '[d["leg"], d["cwd"], d["landFirst"], d["next"]["action"], d["next"]["copy"], d["next"]["merge"]]')" \
  "0|[3, '$D', True, 'review', '$D', '$M']" "L17v1: Leg 3 begins there, its next act the review"
at s3 "$D" land; B=$(q "[e['review']['base'] for e in d['lands'] if e['review']][0]"); h=$(r2 head)
ok "$rc|$(r2 state reviewFrom)|$(logn 'land review owed:')" "0|review|None|1" "L17v1: its land asks for the round here"
ok "$(cd "$D" && git diff --name-only "$B..$h")|$(cd "$C" && git diff --name-only "$B..$h" 2>/dev/null || echo unreadable)" \
  "c.txt|unreadable" "L17v1: the round's range resolves from that Leg's cwd, and not from R's copy"
# v3, the other half: a round that did not converge is still set down from the copy, and clears the owed line
keep; at s3 "$D" land --review-open "$M=a finding needs him"; ok "$rc|$(r2 state)" "0|stood" "L17v3: --review-open from that copy stands it"
at s3 "$D" next; ok "$(act)" "complete|None" "L17v3: … and next asks for no round"; back
d=$(review "$D" HEAD); subst "$d" $'\ndiff_digest:' $'\nbase: '"$B"$'\ndiff_digest:'
at s3 "$D" land --reviewed "$d"; ok "$rc|$(r2 state)" "0|verify" "L17v1: reviewed, it asks for the re-verify"
at s3 "$D" land --verified "$(r2 head)"; ok "$rc|$(r2 state)|$(cat "$R2/c.txt")" "0|landed|both c" "L17v1: … and lands"
at s3 "$D" next; ok "$(act)" "complete|None" "L17v1: the chain goes on to its Complete"
ok "$(logn 'halted')|$(logn 'land review open:')" "0|0" "L17v1: … with no halt, and nothing left to him"
# v8: after Complete no Leg follows, so --retire's follow-on says where that round runs
at s3 "$D" close --outcome complete --cwd "$D" --reflection "$REFL"; ok "$rc" 0 "L17v8: Complete"
pcommit "$D" c.txt "a close-out" "a close-out"; pcommit "$R2" c.txt "a peer's again" "a peer's again"; handres "both again"
at s3 "$D" land --retire
ok "$rc|$(grep -c "from a session opened in \`$D\`, run" "$T/$(q 'd["followup"]').md")" "0|1" "L17v8: the kept copy's follow-on names the copy to open"

# v6: a copy no row works in (a checkout the note's `surfaces:` alone names) opens as `claude`
cscen l17v6; R="$S/r"; R2="$S/r2"; C="$S/chains/r-$RO"; D="$S/chains/r2-$RO"
mkrepo "$R" https://github.com/o/r.git; mkrepo "$R2" https://github.com/o/r2.git
EXTRA_FM="  - \"repo:$R2\""$'\n' mkro '' "a1~cc-one~$R~\`repo:$R//a1.txt\`"; mkt a1; CWD="$R" leg copies
at s1 "$C" begin --cwd "$C"; pcommit "$D" c.txt "ours" "ours"; pcommit "$R2" c.txt "a peer's" "a peer's"; handres "both"
at s1 "$C" land
ok "$rc|$(r2 state)|$(q "[e['reviewFrom'] for e in d['lands'] if e['checkout'] == '$R2'][0]")" \
  "0|review|{'alias': 'claude', 'folder': '$R2', 'cwd': '$D', 'launch': 'cd $D && claude'}" "L17v6: no row there: its review opens as claude"
at s1 "$C" close --outcome handoff --cwd "$C"; at s2 "$D" begin --cwd "$D"
ok "$rc|$(q 'd["next"]["action"]')" "0|review" "L17v6: … before a1, in that copy"

echo
if [ "$fail" -eq 0 ]; then echo "leg-land-elsewhere.test.sh: ALL PASS"; else echo "leg-land-elsewhere.test.sh: FAILED"; fi
exit "$fail"
