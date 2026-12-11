#!/usr/bin/env bash
# skills/execute/scripts/leg.py: a serial rollout's Legs, the release at Complete (L1rel; L1-L16 are tests/leg.test.sh).
#   L1rel close --outcome complete refuses an undecided release (ADR 0089), --release-error's one way past, a held one's
#        rule on the land follow-on, a red's fix task in the vault commit and the checkout it is cleaned up from. A chain
#        with no release: is leg.test.sh's L1cv (iii); release --run itself is reconcile-rollout-release.test.sh's
# Temp vaults (git repos) and temp repos whose GitHub origin a local bare repo answers for while the release runs; a fake
# gh and ssh log any call. HOME, LANDING_REGISTER and the lock, record, slot and tree dirs are temp; --now and --session
# are pinned. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
LEG="$root/skills/execute/scripts/leg.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
holders=()
cleanup() { local p; for p in ${holders[@]+"${holders[@]}"}; do kill "$p" 2>/dev/null; done; rm -rf "$TMP"; }
trap cleanup EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master; git config --global advice.detachedHead false
export LANDING_REGISTER="$TMP/register.md"; : > "$LANDING_REGISTER"
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_EVENTS_DIR="$TMP/events" TMPDIR="$TMP/t" THREAD_NOTE_LOCK_DIR="$TMP/note-locks"
export THREAD_HEAT_LEVEL=0   # the Heat hold's reading (a fresh claim's), pinned: a hot Mac never flips an assertion
export THREAD_VERIFY_SLOTS_DIR="$TMP/verify-slots" THREAD_COMPLETION_TREE_DIR="$TMP/trees"   # the release trees too
export THREAD_CHAIN_COPY_DIR="$TMP/chains" THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh"   # cscen points the first at its own
mkdir -p "$TMPDIR" "$TMP/bin"
# A fake gh and ssh: any call is logged and fails, so a test can assert no network was touched.
printf '#!/bin/sh\necho "gh $*" >> "%s/net.log"\nexit 1\n' "$TMP" > "$TMP/bin/gh"
printf '#!/bin/sh\necho "ssh $*" >> "%s/net.log"\nexit 1\n' "$TMP" > "$TMP/bin/fake-ssh"
chmod +x "$TMP/bin/gh" "$TMP/bin/fake-ssh"
export PATH="$TMP/bin:$PATH" GIT_SSH_COMMAND="$TMP/bin/fake-ssh"
: > "$TMP/net.log"
NOW=2026-10-20T10:00+00:00
REFL="close-score: demo-rollout-2026-10-20: recorded t-20261020T100000Z-abc123 (completion)"   # legs.md § Complete step 3's line

. tests/lib/leg-fixtures.sh   # the shared helpers (cscen, cvchain, leg, q, commit_files, holdlock, ...)

# ════ L1rel: a serial chain's release at Complete (ADR 0089) ══════════════════════════════════════════════════════════
# relchain <label> <the release command> — cvchain with a `release:`; $S/origin.git, a local bare repo at the chain's base,
# answers for its GitHub origin while rrel (release --run) runs, so land.sh still reads a GitHub url at the close
relchain() {
  cvchain "$1" "" "release: \"$2\""
  git init -q --bare "$S/origin.git"; git -C "$S/origin.git" symbolic-ref HEAD refs/heads/master
  git -C "$R" push -q "$S/origin.git" refs/remotes/origin/master:refs/heads/master
}
rrel() {
  git -C "$R" config "url.$S/origin.git.insteadOf" https://github.com/o/rcv.git
  out=$(python3 "$RR" release --run --rollout "$T/$RO.md" --tasks-dir "$T" --gh-bin /usr/bin/false --now "$NOW" 2>"$TMP/err"); rc=$?
  err=$(cat "$TMP/err"); git -C "$R" config --unset "url.$S/origin.git.insteadOf"
}
complete() { leg close --outcome complete --cwd "$C" --reflection "$REFL" "$@"; }
clog() { sed -n '/^## Completion log/,$p' "$T/Archive/Rollouts/$RO.md"; }
RULE="Who runs the release again: never this task."
cscen l1rel; relchain "L1rel (i)" "echo v1"
snap; complete; ok "$rc" 1 "L1rel (i): complete before the release → exit 1"
has "$err" "the release is not decided (run): run legs.md § Complete's release first" "L1rel (i): … naming the step"
leg close --outcome stopped --reason x --cwd "$C" --release-error "x"; ok "$rc" 2 "L1rel (i): --release-error goes with complete only"
holdlock "$R/.git/thread/release-$RO.lock" "$S/held"
complete --release-error "x"; ok "$rc" 1 "L1rel (i): --release-error while the release is in flight → exit 1"
has "$err" "the release is not decided (in-flight)" "L1rel (i): … saying so"; same "L1rel (i): three refusals"
kill "$hp"; wait "$hp" 2>/dev/null
rrel; ok "$rc|$(q 'd["result"]')" "0|held" "L1rel (i): commits not on origin → release --run holds"
snap; complete --release-error "x"; ok "$rc" 1 "L1rel (i): --release-error beside a decided release → exit 1"
has "$err" "the release is decided (held)" "L1rel (i): … saying so"; same "L1rel (i): that refusal"
complete; fu=$(q '[f for f in d["followups"] if "-land-chain-" in f][0]')
ok "$rc|$(q 'd["release"]["state"]')|$(q 'd["release"]["followup"]')" "0|held|None" "L1rel (i): a held release completes the chain"
has "$(cat "$T/$fu.md")" "The release of [[$RO]] is held until they are. $RULE" "L1rel (i): … its land follow-on says who releases after the merge"
has "$(clog)" "- Release: held, not launched: origin/master (" "L1rel (i): its summary is a Completion log line"
hasnt "$(clog)" "$RULE" "L1rel (i): … which leaves the rule to the follow-on"
cscen l1rel2; relchain "L1rel (ii)" "echo rolled back; exit 1"
git -C "$R" push -q "$S/origin.git" master; rrel; ok "$rc|$(q 'd["result"]')" "0|red" "L1rel (ii): the chain on origin, its release red"
complete; ok "$rc|$(q 'd["release"]["state"]')|$(q 'd["release"]["followup"]')" "0|red|release-red-$RO" "L1rel (ii): a red still completes and archives the chain"
has "$(clog)" "(rc 1, run 1): rolled back; fix task [[release-red-$RO]]" "L1rel (ii): its summary leads with the command's own line"
has "$(commit_files)" "A Work/Tasks/release-red-$RO.md|" "L1rel (ii): the fix task is in the vault commit"
has "$(cat "$T/release-red-$RO.md")" "by hand: \`git -C $R worktree remove --force $TMP/trees/release-$RO-1\`" \
    "L1rel (ii): … its cleanup run from the primary, for land --retire removes the Chain copy"
if [ "$(id -u)" -eq 0 ]; then echo "ok   - L1rel (iii): (root ignores a read-only note: skipped)"; else
cscen l1rel3; relchain "L1rel (iii)" "echo v1"
git -C "$R" push -q "$S/origin.git" master; chmod 444 "$T/$RO.md"; rrel; chmod 644 "$T/$RO.md"
ok "$rc" 1 "L1rel (iii): a note release --run cannot write → exit 1"
complete --release-error "$(printf '%s\n' "$err" | grep '^ERROR')"
ok "$rc|$(q 'd["release"]["state"]')|$(q 'd["release"]["followup"]')" "0|not-recorded|release-red-$RO" "L1rel (iii): complete --release-error closes the chain"
has "$(clog)" "- Release: not recorded: ERROR: release: " "L1rel (iii): … its Completion log carrying the ERROR line"
has "$(cat "$T/release-red-$RO.md")" "$RULE" "L1rel (iii): … its fix task filed"; has "$(commit_files)" "A Work/Tasks/release-red-$RO.md|" "L1rel (iii): … and committed"
fi
ok "$(grep -c . "$TMP/net.log")" 0 "L1rel: no gh or ssh call was made"

echo
if [ "$fail" -eq 0 ]; then echo "leg-release.test.sh: ALL PASS"; else echo "leg-release.test.sh: FAILED"; fi
exit "$fail"
