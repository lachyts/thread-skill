#!/usr/bin/env bash
# skills/execute/scripts/leg.py: a serial rollout's Legs, file-followup's launch and surfaces (L1f; L1-L16 are
# tests/leg.test.sh).
#   L1f  file-followup writes launch: and surfaces: (its --surface files, else its Leg's rows'), the launcher of another
#        checkout's files, none for a Leg that worked no row and names no file (its project's launch applies), the
#        launcher of a bare-alias Leg's own checkout, and `claude` for a checkout no launcher's folder is in; each
#        follow-up then goes through serial-chains plan alone with no REFUSE and the launch it should open with (p62-8,
#        ADR 0074 d3)
# It runs git and a python subprocess per step, so it is slow by kind; the Slow tier follows tests/ci-seconds.tsv's
# measured medians (fast-tier.py's check (j), ADR 0084 d3), so it joins with a SLOW line once its median reaches 180 s.
# A temp vault (a git repo) and temp repos with literal origins; no network. HOME, the git config and
# THREAD_LEG_LOCK_DIR are temp; --now and --session are pinned. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
LEG="$root/skills/execute/scripts/leg.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
holders=()
cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master; git config --global advice.detachedHead false
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_EVENTS_DIR="$TMP/events" TMPDIR="$TMP/t"
mkdir -p "$TMPDIR"
NOW=2026-10-20T10:00+00:00

. tests/lib/leg-fixtures.sh   # the shared helpers (scen, mkro, mkt, leg, q, fm, mkrepo, hlog, hclaim, ...)

# ════ L1f: a follow-up carries its Leg's launch and surfaces, so the next schedule's S2 takes it (p62-8, ADR 0074 d3) ══
scen l1f
W="$S/workspaces"; O="$S/optimizer"; X="$S/unlaunched"
mkrepo "$W" https://github.com/o/w.git; mkrepo "$O" https://github.com/o/o.git; mkrepo "$X" https://github.com/o/x.git
LF="$S/launch-folders.json"; SC="$root/skills/_shared/scripts/serial-chains.py"
printf '{"by_alias": {}, "plain_aliases": {"cc-slider": "%s", "cc-work": "%s"}}\n' "$O" "$W" > "$LF"
# The chain's project, whose launch a follow-up with no launch: opens with
mkdir -p "$V/Work/Projects"; printf -- '---\ntags: [project]\nlaunch: cc-work\n---\n\n# Demo\n' > "$V/Work/Projects/Demo.md"
mkro '' "t1~cc-work~$W~\`repo:$W//a.txt\`" "t2~cc-slider~$O~\`repo:$O//b.txt\`"; mkt t1; mkt t2
hlog "Leg 1 began: leg-1 session s1 in cc-work from $W"; hclaim t1 1
# fcase <label> <launch> <surfaces> <plan's launch> [--surface <p>]... — files one follow-up, reads its report and its
# note (`<none>` for no launch:), then plans it alone
fcase() {
  leg file-followup --title "$1" --why w --launch-folders "$LF" "${@:5}"
  local f; f=$(q 'd["followup"]')
  ok "$rc|$(q 'd["launch"] or "<none>"')|$(q '",".join(d["surfaces"])')" "0|$2|$3" \
     "L1f: $1: file-followup reports launch $2"
  ok "$(fm "$f" launch)|$(python3 -c 'import re, sys
t = open(sys.argv[1]).read().split("\n---\n", 1)[0]
print(",".join(re.findall(r"^  - \"([^\"]+)\"$", t.split("\nsurfaces:\n", 1)[1] if "\nsurfaces:\n" in t else "", re.M)))' \
     "$T/$f.md")" "$2|$3" "L1f: $1: … and its note carries launch: and surfaces:"
  local po prc; po=$(python3 "$SC" plan --tasks "$f" --vault "$V" --launch-folders "$LF" 2>"$TMP/plan.err"); prc=$?
  ok "$prc|$(grep -c REFUSE "$TMP/plan.err")|$(python3 -c 'import json, sys
m = [c["members"][sys.argv[2]]["launch"] for c in json.loads(sys.argv[1])["chains"] if sys.argv[2] in c["members"]]
print(m[0]["alias"] + " from " + m[0]["folder"] if m else "<none>")' "$po" "$f" 2>/dev/null)" "0|0|$4" \
     "L1f: $1: … and serial-chains plan takes it as ${4%% from *}, no REFUSE"
}
fcase "Glossary in the workspace" cc-work "repo:$W//docs/glossary.md" "cc-work from $W" --surface "$W/docs/glossary.md"
hlog "Leg 1 closed: handoff to Leg 2 in cc-slider from $O" "Leg 2 began: leg-2 session s1 in cc-slider from $O"
hclaim t2 2
fcase "Guard in another checkout" cc-work "repo:$W//docs/guard.md" "cc-work from $W" --surface "$W/docs/guard.md"
fcase "No file named" cc-slider "repo:$O//b.txt" "cc-slider from $O"
# A Leg that worked no row (one begun on complete or on stuck) logs its bare harness: none of that alias reaches the
# follow-up
hlog "Leg 2 closed: handoff to Leg 3 in claude from $W" "Leg 3 began: leg-3 session s1 in claude from $W"
fcase "Rowless, no file named" "<none>" "" "cc-work from $W"
fcase "Rowless, own checkout" cc-work "repo:$W//docs/own.md" "cc-work from $W" --surface "$W/docs/own.md"
fcase "Rowless, no launcher there" claude "repo:$X//c.txt" "claude from $X" --surface "$X/c.txt"

echo
if [ "$fail" -eq 0 ]; then echo "leg-followup.test.sh: ALL PASS"; else echo "leg-followup.test.sh: FAILED"; fi
exit "$fail"
