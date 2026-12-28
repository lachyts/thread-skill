#!/usr/bin/env bash
# skills/execute/scripts/land-chain.py (p80-1): a finished serial chain's commits, left on a checkout's default branch,
# reach origin when a rollout's base check stops on them. The real pushed-base snippet (skills/_shared/execution-fit.md)
# and the real land.sh and land-carrier.py run against bare "servers" under $SRV, reached as git@github.com: through
# tests/fixtures/land/fake-ssh.sh and, by the carrier's own clone, as https://github.com/ through an insteadOf.
# `gh` is a wrapper round tests/fixtures/land/fake-gh.py: a merge call that succeeds really merges on the server, as
# GitHub does (srvmerge), and $GH_STATE/on-pull, once there, runs before the next GET of a PR (what happens on GitHub or
# in the carrier during a poll). --interval 0 and --polls stand for the waits.
#   LC1 the task's Verify, the whole way · LC2 classify's refusals · LC3 a queued PR is waited on, never queued twice
#   LC4 what stops a landing · LC5 a head the carrier merged into · LC6 landed between two calls · LC7 no merge commits,
#   a squash · LC8 a hang, a TERM, the lock · LC9 which follow-ons stay open · LC10 two rollouts on one repo
#   LC11 the owed mark's edges
# The cases are grouped into shard_<n>() functions, each self-contained; run bare, this script starts one child per shard
# (`--shard <n>`), all at once, each with its own temp dir, then prints their output in shard order. Hermetic: HOME (the
# vault in it), XDG_STATE_HOME, TMPDIR, the global git config and the landing register are temp.
set -uo pipefail
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
. tests/lib/proc-group.sh
unset $(git rev-parse --local-env-vars)
unset THREAD_REVIEW_ROUND PUSHED_BASE_ROLLOUT

root=$(pwd -P)
LCPY=$root/skills/execute/scripts/land-chain.py
self=$root/tests/land-chain.test.sh

if [ "${1:-}" != --shard ]; then
  echo "== shards"
  ids=$(sed -n 's/^shard_\([0-9][0-9]*\)() {$/\1/p' "$self" | tr '\n' ' ')
  ok "$(awk '/^shard_[0-9]+\(\) \{$/{on=1; next} /^\}  # end shard_[0-9]+$/{on=0; next} !on && /^echo "== LC/' "$self")" "" \
     "every case sits inside a shard_<n>() function"
  ok "$([ -n "$ids" ] && echo y)" y "shards found: $ids"
  sd=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
  pids=()
  trap 'kill ${pids[@]+"${pids[@]}"} 2>/dev/null; rm -rf "$sd"' EXIT
  for k in $ids; do "$BASH" "$self" --shard "$k" > "$sd/$k.out" 2>&1 & pids+=($!); done
  i=0
  for k in $ids; do
    wait "${pids[$i]}"; rc=$?; i=$((i+1))
    cat "$sd/$k.out"
    ok "$rc" 0 "shard $k exited 0"
  done
  pids=()
  echo
  [ "$fail" = 0 ] && echo "land-chain.test.sh: ALL PASS" || echo "land-chain.test.sh: FAILED"
  exit "$fail"
fi
shard=${2:-}

tmp=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
tmp=$(cd "$tmp" && pwd -P)
holders=()
cleanup() { local p; for p in ${holders[@]+"${holders[@]}"}; do kill -9 "$p" 2>/dev/null; done; rm -rf "$tmp"; }
trap cleanup EXIT
mkdir -p "$tmp/home" "$tmp/bin" "$tmp/fake" "$tmp/srv/o" "$tmp/w" "$tmp/t" "$tmp/gh"
export HOME="$tmp/home" XDG_STATE_HOME="$tmp/state" TMPDIR="$tmp/t" LANDING_REGISTER="$tmp/register.md"
export CLAUDE_CONFIG_DIR="$tmp/cfg" THREAD_EVENTS_DIR="$tmp/events"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$tmp/gitconfig"
: > "$LANDING_REGISTER"
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master; git config --global advice.detachedHead false
git config --global url."file://$tmp/srv/".insteadOf https://github.com/
git config --global uploadpack.allowFilter true
cp tests/fixtures/land/fake-gh.py "$tmp/fake/gh"; cp tests/fixtures/land/fake-ssh.sh "$tmp/bin/fake-ssh"
export GIT_SSH_COMMAND="$tmp/bin/fake-ssh" GIT_SSH_VARIANT=ssh
export SRV="$tmp/srv" LOG_SSH="$tmp/ssh.log" LOG_GH="$tmp/gh.log" GH_STATE="$tmp/gh" GH_SEARCH=prs GH_PROT=false
: > "$LOG_SSH"; : > "$LOG_GH"
# srvmerge <repo> <n>: GitHub's merge of PR n: a two-parent merge of its head onto the server's master, the PR MERGED
cat > "$tmp/bin/srvmerge" <<'SH'
#!/usr/bin/env bash
g="$SRV/$1.git"
h=$(python3 - "$GH_STATE/prs.json" "$1" "$2" <<'PY'
import json, sys
f, repo, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
prs = json.load(open(f))
p = [p for p in prs if p["number"] == n and p["repo"] == repo][0]
p["state"] = "MERGED"
json.dump(prs, open(f, "w"))
print(p["headRefName"])
PY
)
b=$(git --git-dir "$g" rev-parse refs/heads/master); t=$(git --git-dir "$g" merge-tree --write-tree "$b" "refs/heads/$h") || exit 1
git --git-dir "$g" update-ref refs/heads/master \
  "$(git --git-dir "$g" commit-tree "$t" -p "$b" -p "refs/heads/$h" -m "Merge pull request #$2 from $h")" "$b"
SH
cat > "$tmp/bin/gh" <<'SH'
#!/usr/bin/env bash
case "$*" in "api repos/"*"/pulls/"[0-9]*)
  if mv "$GH_STATE/on-pull" "$GH_STATE/ran-on-pull" 2>/dev/null; then bash "$GH_STATE/ran-on-pull" >&2; fi ;; esac
python3 "$FAKE_GH" "$@" || exit
case "$*" in
  "pr merge "*--auto*|"pr merge "*--disable-auto*) ;;
  "pr merge "*) srvmerge "$5" "$3" ;;
  "api --method PUT repos/"*"/merge "*) p=${4#repos/}; r=${p%%/pulls/*}; n=${p##*/pulls/}; srvmerge "$r" "${n%/merge}" ;;
esac
SH
export FAKE_GH="$tmp/fake/gh"
chmod +x "$tmp/bin/"*
export PATH="$tmp/bin:$PATH"
V="$HOME/repos/obsidian"; TK="$V/Work/Tasks"; AR="$TK/Archive/Rollouts"; mkdir -p "$AR"
ST="$XDG_STATE_HOME/thread/chain-lands"

# ---- the snippet, verbatim from execution-fit.md (tests/pushed-base.test.sh holds its own shape) ------------------------
snip=$(awk '/^# thread:pushed-base-check/{on=1; next} /^# end thread:pushed-base-check/{on=0} on' skills/_shared/execution-fit.md \
  | sed -e 's/^R="<repoPath>"$/R="$1"; shift/' -e 's/^L="<localPath>"$/L="$1"; shift/' -e 's/<citedPaths>/"$@"/')
# base [VAR=value …] -- <repoPath> <localPath> [<cited>…] → out, err, rc
base() {
  local e=(); while [ "$1" != -- ]; do e+=("$1"); shift; done; shift
  out=$(env ${e[@]+"${e[@]}"} CLAUDE_PLUGIN_ROOT="$root" bash -c "$snip" base "$@" 2>"$tmp/err"); rc=$?; err=$(cat "$tmp/err")
}

# ---- helpers -----------------------------------------------------------------------------------------------------------
lacks() { case "$1" in *"$2"*) ok n y "$3";; *) ok y y "$3";; esac; }
cnt() { printf '%s\n' "$1" | grep -cF -- "$2"; }
srvsha() { git --git-dir "$SRV/o/$1.git" rev-parse -q --verify "refs/heads/$2"; }
holds() { git --git-dir "$SRV/o/$1.git" merge-base --is-ancestor "$2" master && echo y || echo n; }
# repo <name>: a server o/<name> and P, its clone at master
repo() {
  git init -q --bare -b master "$SRV/o/$1.git"
  P="$tmp/w/$1"; git clone -q "git@github.com:o/$1.git" "$P" 2>/dev/null; mkdir -p "$P/src"
  printf -- '---\nlast_touched: 2026-11-01\n---\n# T\n\n## Session log\n\n- base entry\n' > "$P/THREAD.md"
  echo c > "$P/src/c.txt"
  git -C "$P" add -A; git -C "$P" commit -qm base; git -C "$P" push -q origin master
  git -C "$P" remote set-head origin master
}
# commit <file> <line> [<subject>]: append the line in P and commit it on the branch P is on; C is the commit
commit() { mkdir -p "$(dirname "$P/$1")"; printf '%s\n' "$2" >> "$P/$1"; git -C "$P" add -- "$1"; git -C "$P" commit -qm "${3:-$2}"; C=$(git -C "$P" rev-parse HEAD); }
# others <repo> <file> <line>: someone else's commit, straight onto the server's master
others() {
  rm -rf "$tmp/oc"; git clone -q "$SRV/o/$1.git" "$tmp/oc"; printf '%s\n' "$3" >> "$tmp/oc/$2"
  git -C "$tmp/oc" add -A; git -C "$tmp/oc" commit -qm "other: $3"; git -C "$tmp/oc" push -q origin HEAD:master
}
# chain <X> <file>: serial chain X, finished: its one commit to <file> put on P's master as leg.py's land merge (T is
# master's tip then, C the task's commit), its archived note, and its land follow-on
chain() {
  git -C "$P" checkout -q -b "chain/$1"; commit "$2" "$1 work" "✨ feat: $1"
  git -C "$P" checkout -q master; git -C "$P" merge -q --no-ff -m "🔀 land: merge chain/$1 into master" "chain/$1"
  T=$(git -C "$P" rev-parse master); chnote "$1"; fu "$1"
}
chnote() {
  printf -- '---\ntags: [task, rollout]\nstatus: done\nprotocol_version: 5\nshape: serial\nchain_copies: ["%s -> /copies/%s"]\n---\n\n## Leg log\n\n- 2026-12-27T10:00:00+11:00 Leg 1 follow-on [[fu-%s]] (land)\n' \
    "$P" "$1" "$1" > "$AR/$1.md"
}
# fu <X>: X's land follow-on as a Leg before p80-1 filed it, listing C in P
fu() {
  printf -- '---\ntags: [task]\nstatus: open\nprojects:\n  - "[[Demo]]"\nrollout:\ncaptured: 2026-12-27\n---\n\n## Notes\n\n# Land the serial chain'"'"'s commits\n\n[[%s]] finished, but some of its tasks'"'"' `Task:` commits are not on origin. ADR 0028 lands only close-out commits on its own, so these wait for you:\n\n- `/copies/%s` (`chain/%s` of `%s`): `chain/%s` is already on `master`: open a PR from them, or push them\n  - `%s` ✨ feat: %s ([[t1]])\n' \
    "$1" "$1" "$1" "$P" "$1" "$(git -C "$P" rev-parse --short=12 "$C")" "$1" > "$TK/fu-$1.md"
}
# nsub <file> <old> <new>: one replacement in a note
nsub() { python3 -c 'import sys; p,o,n=sys.argv[1:]; t=open(p).read(); assert o in t, o; open(p,"w").write(t.replace(o,n,1))' "$@"; }
st() { sed -n "s/^$2: *//p" "$TK/fu-$1.md" | head -n 1; }        # st <X> <key>: a frontmatter value of its follow-on
doneline() { grep -c '^- 20[0-9-]*: `'"$2"'` is on origin/master'"${3:-}" "$TK/fu-$1.md"; }
# setpr <n> <field>=<json>: edit a PR in the fake's state
setpr() { python3 -c 'import json,sys; f,n,kv=sys.argv[1:]; k,_,v=kv.partition("="); ps=json.load(open(f)); [p.update({k: json.loads(v)}) for p in ps if p["number"]==int(n)]; json.dump(ps,open(f,"w"))' "$GH_STATE/prs.json" "$@"; }
reset() { rm -rf "$GH_STATE" "$ST"; mkdir -p "$GH_STATE"; : > "$LOG_GH"; : > "$LOG_SSH"; }
# land [VAR=value …] [-- <args>…] → out, err, rc: one `land` of P's master, one poll unless the args say otherwise
land() {
  local e=(); while [ $# -gt 0 ] && [ "$1" != -- ]; do e+=("$1"); shift; done; [ $# -gt 0 ] && shift
  out=$(env ${e[@]+"${e[@]}"} python3 "$LCPY" land --repo "$P" --branch master --interval 0 --polls 1 "$@" 2>"$tmp/err"); rc=$?
  err=$(cat "$tmp/err")
}
owed() { python3 "$LCPY" owed --rollout "$1" >/dev/null 2>&1; echo $?; }
settle() { out=$(python3 "$LCPY" settle "$@" 2>&1); rc=$?; }
recs() { ls "$ST"/*.json 2>/dev/null | wc -l | tr -d ' '; }
# scraps: what a landing must never leave: scratch trees, P's extra worktrees and local land/ branches
scraps() { echo "$(ls "$XDG_STATE_HOME/thread/land-trees" 2>/dev/null)|$(git -C "$P" worktree list | wc -l | tr -d ' ')|$(git -C "$P" branch --list 'land/*')"; }
# hold <seconds>: another process holds P's origin lock that long; returns once it does
hold() {
  rm -f "$tmp/held"; mkdir -p "$P/.git/thread"
  python3 -c 'import fcntl,sys,time; f=open(sys.argv[1],"a"); fcntl.flock(f,fcntl.LOCK_EX); open(sys.argv[2],"w").close(); time.sleep(float(sys.argv[3]))' \
    "$P/.git/thread/chain-origin.lock" "$tmp/held" "$1" & HP=$!; holders+=("$HP")
  local i=0; while [ ! -e "$tmp/held" ] && [ $i -lt 300 ]; do sleep 0.1; i=$((i+1)); done
}
unhold() { kill "$HP" 2>/dev/null; wait "$HP" 2>/dev/null; }
# wait_file <file>: until it is there, 60 s at most
wait_file() { local i=0; while [ ! -s "$1" ] && [ $i -lt 600 ]; do sleep 0.1; i=$((i+1)); done; }

shard_1() {
echo "== LC1. the task's Verify: the check halts on a finished chain's commits, its own line lands them, and it passes"
python3 -c 'import ast, sys; ast.parse(open(sys.argv[1]).read(), sys.argv[1], feature_version=(3, 9))' "$LCPY"; ok "$?" 0 "LC1: land-chain.py parses as python 3.9, its floor"
reset; repo x; git clone -q git@github.com:o/x.git "$tmp/w/x-rollout" 2>/dev/null
chain demo-1 src/c.txt; chain demo-2 b.txt
echo staged > "$P/staged.txt"; git -C "$P" add staged.txt; echo dirty >> "$P/THREAD.md"
was="$(git -C "$P" symbolic-ref HEAD)|$(git -C "$P" status --porcelain)|$(git -C "$P" ls-files -s | shasum)|$T"
base -- "$tmp/w/x-rollout" "$P" src/c.txt
ok "$rc|$out" "3|" "LC1: a cited path the chain's commits touch: the check still exits 3, nothing on stdout"
line="land-chain.py land --repo $P --branch master"
ok "$(printf '%s\n' "$err" | tail -n 1)" "pushed-base: chain-only: $line (finished: [[demo-2]], [[demo-1]])" "LC1: … its last line names the command and the chains, newest first"
out=$(python3 "$root/skills/execute/scripts/land-chain.py" ${line#* } 2>"$tmp/err"); rc=$?
ok "$rc|$out" "0|landed https://github.com/o/x/pull/1" "LC1: that command lands them by one PR"
base -- "$tmp/w/x-rollout" "$P" src/c.txt; ok "$rc|$out" "0|pushed" "LC1: … and the check then passes"
ok "$(git -C "$P" symbolic-ref HEAD)|$(git -C "$P" status --porcelain)|$(git -C "$P" ls-files -s | shasum)|$(git -C "$P" rev-parse master)" "$was" \
   "LC1: the checkout's HEAD, status, index and local master are as they were"
ok "$(git --git-dir "$SRV/o/x.git" rev-list --parents -n 1 master | wc -w | tr -d ' ')|$(holds x "$T")" "3|y" "LC1: origin's tip is a two-parent merge holding the chain's commits under their own ids"
ok "$(scraps)|$(recs)" "|1||0" "LC1: no scratch tree, no local land/ branch and no record is left"
ok "$(st demo-1 status)|$(st demo-2 status)|$(doneline demo-2 "$P" " by https://github.com/o/x/pull/1")" "done|done|1" "LC1: both follow-ons are closed, naming the PR"
ok "$(st demo-1 completed)" "$(date +%Y-%m-%d)" "LC1: … and dated"

echo "== LC3. a queued PR whose checks are pending is waited on, never opened or queued twice"
reset; repo q; chain q-1 b.txt
land GH_CHECKS=pending -- --rollout /v/A.md
ok "$rc|$out" "4|in flight: https://github.com/o/q/pull/1" "LC3: queued, its checks pending: in flight"
ok "$(scraps)|$(recs)" "|1||1" "LC3: … no scratch left while it waits, its record kept"
echo 'srvmerge o/q 1' > "$GH_STATE/on-pull"
land GH_CHECKS=pass -- --rollout /v/B.md
ok "$rc|$out" "0|landed https://github.com/o/q/pull/1" "LC3: the second call lands it once it merges"
ok "$(cnt "$(cat "$LOG_GH")" "--method POST repos/o/q/pulls ")|$(cnt "$(cat "$LOG_GH")" "issues/1/comments -F")" "1|1" "LC3: one PR and one queue marker over both calls"
ok "$(doneline q-1 "$P" " by https://github.com/o/q/pull/1, landed for \[\[A\]\]\$")" 1 "LC3: the follow-on names the rollout that queued it"
}  # end shard_1

shard_2() {
echo "== LC2. classify names each commit no finished chain put there, and why"
reset; repo c; chain c-1 a.txt; T1=$T; chain c-2 b.txt
classify() { out=$(python3 "$LCPY" classify --repo "$P" --branch master 2>&1); rc=$?; }
classify; ok "$rc|$out" "0|c-2"$'\n'"c-1" "LC2: two finished chains, newest first"
hd=${T1:0:12}" 🔀 land: merge chain/c-1 into master"
# row <what>|<file>|<old>|<new>|<why>: one edit to a note, the refusal, the edit undone
row() {
  cp "$2" "$tmp/keep"; nsub "$2" "$3" "$4"; classify; cp "$tmp/keep" "$2"
  ok "$rc|$out" "3|land-chain: not a finished chain's: $hd ($5)" "LC2: $1"
}
row "an unfinished chain" "$AR/c-1.md" "status: done" "status: active" "[[c-1]] is not finished, its status is active"
row "a parallel rollout's note" "$AR/c-1.md" "shape: serial" "shape: parallel" "[[c-1]] is no serial chain"
row "a chain that did not work this checkout" "$AR/c-1.md" "$P ->" "/elsewhere ->" "[[c-1]]'s chain_copies: does not name $P"
row "a dropped follow-on" "$TK/fu-c-1.md" "status: open" "status: dropped" "its land follow-on [[fu-c-1]] is dropped"
mv "$AR/c-1.md" "$tmp/c-1.md"; classify; mv "$tmp/c-1.md" "$AR/c-1.md"
ok "$rc|$out" "3|land-chain: not a finished chain's: $hd (no note [[c-1]])" "LC2: a chain with no note"
printf -- '---\nstatus: open\n---\n' > "$TK/completion-red-c-1.md"; classify
ok "$rc|$out" "3|land-chain: not a finished chain's: $hd ([[completion-red-c-1]] is open)" "LC2: a completion verify still red"
nsub "$TK/completion-red-c-1.md" "status: open" "status: done"; classify; ok "$rc" 0 "LC2: … and once that is closed, finished"
commit d.txt "a direct commit"; D1=$C; chain c-3 e.txt; classify
ok "$rc|$out" "3|land-chain: not a finished chain's: ${D1:0:12} a direct commit (no chain's land merge)" "LC2: a direct commit, beneath a chain's merge"
classify2=$(python3 "$LCPY" classify --repo "$tmp" --branch master 2>&1); ok "$?|$classify2" "2|land-chain: $tmp is not a git work tree" "LC2: no repo: exit 2"

echo "== LC4. what stops a landing, and what it leaves"
reset; repo r; chain r-1 b.txt
land GH_CHECKS=fail; ok "$rc" 3 "LC4: red at the queueing"; has "$out" "not landed: ci failed: build" "LC4: … naming the check"
land GH_CHECKS=pending; ok "$rc|$out" "4|in flight: https://github.com/o/r/pull/1" "LC4: re-run and pending: the same PR, queued now"
land GH_CHECKS=fail; ok "$rc|$out" "3|not landed: ci failed: build https://github.com/o/r/pull/1" "LC4: red while queued"
ok "$(recs)|$(srvsha r master)" "1|$(git -C "$P" rev-parse origin/master)" "LC4: … its record kept, nothing merged"
while IFS='|' read -r marker why; do
  gh api --method POST repos/o/r/issues/1/comments -f body="$marker" >/dev/null
  land GH_CHECKS=pending; ok "$rc|$out|$(cnt "$(cat "$LOG_GH")" "issues/1/comments -F")" "3|not landed: https://github.com/o/r/pull/1 was stopped: $why|1" "LC4: stopped by a person since, never queued again: $why"
done <<'ROWS'
Landing withdrawn (ADR 0078 d2): 0123abc|its queue was withdrawn (ADR 0078 d2)
Landing held (ADR 0028 § 3)|it is held (ADR 0028 § 3)
ROWS
setpr 1 'state="CLOSED"'
land; ok "$rc|$out|$(recs)" "3|not landed: https://github.com/o/r/pull/1 was closed unmerged|0" "LC4: closed unmerged: refused, the record dropped"
reset; mkdir -p "$HOME/repos/workspaces/_shared/config"; echo "$P" > "$HOME/repos/workspaces/_shared/config/swept-repos.txt"
land; ok "$rc|$out" "3|not landed: swept by the daily sweep" "LC4: a swept repo"
: > "$HOME/repos/workspaces/_shared/config/swept-repos.txt"
printf -- '- o/r — shared team repo\n' > "$LANDING_REGISTER"; land; : > "$LANDING_REGISTER"
ok "$rc|$out" "3|not landed: listed o/r: shared team repo" "LC4: a repo on the landing register"
ok "$(cat "$LOG_GH")|$(recs)|$(grep -c receive-pack "$LOG_SSH")" "|0|0" "LC4: … neither read GitHub, wrote a record or pushed"
repo k; chain k-1 src/c.txt; others k src/c.txt "someone else's line"; : > "$LOG_SSH"
land; ok "$rc|$out" "3|not landed: master conflicts with origin/master in src/c.txt" "LC4: a conflict on a code path"
ok "$(recs)|$(grep -c receive-pack "$LOG_SSH")|$(cnt "$(cat "$LOG_GH")" POST)" "0|0|0" "LC4: … before anything is pushed or opened"
for by in land.sh hand; do   # who switched its auto-merge on: land.sh, or a person once it was red at the queueing
  reset; repo "a-$by"; chain "a-$by-1" b.txt
  if [ "$by" = hand ]; then land GH_PROT=true GH_CHECKS=fail; setpr 1 'autoMergeRequest={"mergeMethod":"MERGE"}'; fi
  land GH_PROT=true GH_CHECKS=pending; was=$rc; setpr 1 autoMergeRequest=null; : > "$LOG_GH"; land GH_PROT=true GH_CHECKS=pending
  ok "$was|$rc|$out|$(cnt "$(cat "$LOG_GH")" "pr merge")" "4|3|not landed: https://github.com/o/a-$by/pull/1 was stopped: its auto-merge was switched off|0" "LC4: auto-merge ($by's) switched off since: never switched on again"
done
}  # end shard_2

shard_3() {
echo "== LC5. a head the landing carrier merged into is waited on, never queued again"
reset; repo v; git -C "$P" checkout -q -b chain/v-1; commit THREAD.md "- chain entry" "📝 docs(thread): close-out"; git -C "$P" checkout -q master
git -C "$P" branch -q -m chain/v-1 keep; git -C "$P" checkout -q -b chain/v-1 keep; commit b.txt "v-1 work" "✨ feat: v-1"
git -C "$P" checkout -q master; git -C "$P" merge -q --no-ff -m "🔀 land: merge chain/v-1 into master" chain/v-1; T=$(git -C "$P" rev-parse master)
chnote v-1; fu v-1; others v THREAD.md "- other entry"
carrier() { echo "LOG_GH=$tmp/carrier.log GH_CHECKS=$1 python3 $root/skills/_shared/scripts/land-carrier.py run --settle-wait 0 --now $2 --vault $tmp/none"; }
land GH_CHECKS=pending; ok "$rc|$out" "4|in flight: https://github.com/o/v/pull/1" "LC5: only THREAD.md conflicts, so the first call waits on the carrier"
eval "$(carrier pending 2026-12-28T10:00:00+11:00)" > "$tmp/carrier.out" 2>&1
has "$(cat "$tmp/carrier.out")" "resolved THREAD.md and pushed" "LC5: the real carrier resolves it"
ok "$(git --git-dir "$SRV/o/v.git" merge-base --is-ancestor "$T" land/v-1 && echo y)|$([ "$(srvsha v land/v-1)" != "$T" ] && echo moved)" "y|moved" "LC5: … on origin's land/v-1, past the chain's tip"
carrier pass 2026-12-28T10:20:00+11:00 > "$GH_STATE/on-pull"; : > "$LOG_GH"; : > "$LOG_SSH"
land GH_CHECKS=pass; ok "$rc|$out" "0|landed https://github.com/o/v/pull/1" "LC5: the carrier's next pass merges it during the second call"
ok "$(grep -c receive-pack "$LOG_SSH")|$(grep -cE 'POST|PUT|pr merge' "$LOG_GH")" "0|0" "LC5: … which pushed, opened and queued nothing itself"
ok "$(st v-1 status)|$(holds v "$T")" "done|y" "LC5: … and settled the follow-on"

echo "== LC6. landed between two calls, by whoever: the next land, or settle alone, closes it off"
for verb in land settle; do
  reset; repo "l$verb"; chain "l$verb-1" b.txt
  land GH_CHECKS=pending; ok "$rc|$(recs)" "4|1" "LC6 ($verb): in flight"
  srvmerge "o/l$verb" 1; git -C "$P" fetch -q origin; : > "$LOG_GH"
  if [ "$verb" = land ]; then land; ok "$rc|$out" "0|landed https://github.com/o/lland/pull/1" "LC6 (land): landed"
  else settle; ok "$rc" 0 "LC6 (settle): exit 0"; fi
  ok "$(st "l$verb-1" status)|$(recs)|$(cat "$LOG_GH")" "done|0|" "LC6 ($verb): the follow-on closed, the record gone, GitHub never asked"
done
land; ok "$rc|$out" "0|landed" "LC6: no record and nothing ahead: landed"
settle; ok "$rc|$out" "0|" "LC6: settle with nothing waiting is silent"
}  # end shard_3

shard_4() {
echo "== LC7. a repo that takes no merge commits, and a PR squashed by hand"
reset; repo m; chain m-1 b.txt
for how in rebase squash; do
  land GH_METHODS=$how
  ok "$rc|$out" "3|not landed: o/m takes no merge commits, so its reviewed commits would land under other ids" "LC7 ($how only): refused"
done
ok "$(cnt "$(cat "$LOG_GH")" POST)|$(grep -c receive-pack "$LOG_SSH")|$(recs)|$(scraps)" "0|1|0||1|" "LC7: … with no branch (one push, the fixture's), PR, comment or record"
land GH_ACCESS=false; ok "$rc|$out" "3|not landed: no push access to o/m" "LC7: no push access"
land GH_CHECKS=pending; ok "$rc" 4 "LC7: queued"; setpr 1 'state="MERGED"'
land; ok "$rc|$out|$(recs)" "0|landed https://github.com/o/m/pull/1|0" "LC7: squashed by hand: the landing is over"
has "$err" "merged, but not as a merge commit: ${T:0:12} is not on origin/master" "LC7: … said so"; ok "$(st m-1 status)" open "LC7: … and the follow-on is left to its reader"

echo "== LC8. a hang, a TERM and the lock"
reset; repo h; chain h-1 b.txt
land GH_PROT=hang -- --wait 10
ok "$rc|$out" "4|in flight: land/h-1 of o/h" "LC8: gh hangs in land.sh: in flight"
ok "$([ -s "$GH_STATE/hang.pid" ] && echo hung)|$(scraps)|$(kill -0 "$(cat "$GH_STATE/hang.pid")" 2>/dev/null && echo alive)" "hung||1||" "LC8: … no tree or branch left, and the hung call is gone"
rm -f "$GH_STATE/hang.pid"
env GH_PROT=hang python3 "$LCPY" land --repo "$P" --branch master --rollout A --wait 300 >/dev/null 2>&1 & bg=$!
wait_file "$GH_STATE/hang.pid"; pg=$(ps -o pgid= -p "$(cat "$GH_STATE/hang.pid")" | tr -d ' ')
case "$(scraps)" in h-*-h-1"|2|"*land/h-1) ok y y "LC8: (the tree and branch are there while it hangs)" ;; *) ok "$(scraps)" "a tree" "LC8: (the tree and branch are there while it hangs)" ;; esac
kill -TERM "$bg"; wait "$bg"; ok "$?" 143 "LC8: a TERM mid-hang: 143"
ok "$(gone "$pg")|$(scraps)|$(owed A)|$(recs)" "gone||1||0|1" "LC8: … the child, tree and branch gone, the mark and the record standing"
hold 120; land -- --wait 3
ok "$rc|$out" "4|in flight: $P/.git/thread/chain-origin.lock, held by another landing" "LC8: the lock held to the deadline: in flight, naming it"
unhold; hold 1; land; ok "$rc|$out" "0|landed https://github.com/o/h/pull/1" "LC8: … released in time: it lands (the TERM had dropped it)"
ok "$(cnt "$(cat "$LOG_GH")" "--method POST repos/o/h/pulls ")" 1 "LC8: … by the PR the cut call had opened"
}  # end shard_4

shard_5() {
echo "== LC9. a follow-on with anything left in it stays open, its landed line added"
reset; repo n; repo n2; P2=$P; commit z.txt "off origin"; Z=$C; P="$tmp/w/n"
# rec <X>…: a record of these chains' landing, its tip T on origin already
rec() {
  mkdir -p "$ST"
  python3 - "$ST/r.json" "$P" "$T" "$@" <<'PY'
import json, sys
f, repo, tip, *chains = sys.argv[1:]
json.dump({"version": 1, "repo": repo, "branch": "master", "tip": tip, "chains": chains, "head": "land/" + chains[0],
           "pr": 7, "url": "https://github.com/o/n/pull/7", "rollout": None}, open(f, "w"))
PY
}
for x in plain added sentence release second worked; do chain "$x" "$x.txt"; done
printf '\n## What waits on this\n\n- the release\n' >> "$TK/fu-added.md"
nsub "$TK/fu-sentence.md" "or push them" "or push them. Ask Pat first"
printf '\nThe release of [[release]] is held until they are. Who runs the release again: never this task. The rest.\n' >> "$TK/fu-release.md"
printf -- '- `/copies/two` (`chain/second` of `%s`): `chain/second` is already on `master`: open a PR from them, or push them\n  - `%s` ✨ feat: two ([[t2]])\n' "$P2" "${Z:0:12}" >> "$TK/fu-second.md"
nsub "$TK/fu-worked.md" "rollout:" 'rollout: "[[other-rollout]]"'
chain bare bare.txt; nsub "$AR/bare.md" " follow-on [[fu-bare]] (land)" " began: leg-1"
git -C "$P" push -q origin master; rec plain added sentence release second worked bare
settle; ok "$rc|$(recs)" "0|0" "LC9: settled"
ok "$(st plain status)" done "LC9: nothing left (an empty rollout: is none): closed"
for x in added sentence release second worked; do
  ok "$(st "$x" status)|$(doneline "$x" "$P" " by https://github.com/o/n/pull/7")" "open|1" "LC9: left open with its landed line: $x"
done
ok "$(st worked rollout)" '"[[other-rollout]]"' "LC9: … the rollout that took it still stamped"
has "$out" "[[bare]] has no land follow-on to settle" "LC9: a chain with no follow-on is a note"
rec added; settle; ok "$(doneline added "$P")" 1 "LC9: settled again, the PR is not named twice"
P=$P2; git -C "$P" push -q origin master; T=$Z; rec second; settle
ok "$(st second status)|$(grep -c '^## Done' "$TK/fu-second.md")|$(grep -c 'is on origin/master' "$TK/fu-second.md")" "done|1|2" "LC9: its second checkout landed: one heading, two lines, closed"
chmod 500 "$TK"; P="$tmp/w/n"; T=$(git -C "$P" rev-parse master); nsub_ro=$(st release status); rec release
nfile="$TK/fu-release.md"; chmod 700 "$TK"; sed -i.bak '/^- 20.*is on origin/d' "$nfile"; rm -f "$nfile.bak"; chmod 500 "$TK"
settle; chmod 700 "$TK"; ok "$rc|$(recs)|$nsub_ro" "0|1|open" "LC9: a note that cannot be written keeps the record"
has "$out" "WARN: [[fu-release]] not settled" "LC9: … and says so"
}  # end shard_5

shard_6() {
echo "== LC10. two rollouts on one repo: each mark is its own rollout's, and only that rollout's pass clears it"
reset; repo t; git clone -q git@github.com:o/t.git "$tmp/w/t-rollout" 2>/dev/null; chain t-1 b.txt
check() { base ${1:+PUSHED_BASE_ROLLOUT="$1"} -- "$tmp/w/t-rollout" "$P" b.txt; }
check ""; ok "$rc|$(ls "$ST/owed" 2>/dev/null)" "3|" "LC10: a check with no rollout named (schedule's) leaves no mark"
has "$err" "pushed-base: chain-only: " "LC10: … and still names the landing"
check /v/A.md; ok "$rc|$(owed A)|$(owed B)|$(owed unrelated)" "3|0|3|3" "LC10: A's check leaves A's mark, and only A's, before any land"
has "$err" "pushed-base: chain-only: " "LC10: … with the landing named"
has "$(python3 "$LCPY" owed --rollout /v/A.md)" "$P (master)" "LC10: … the mark naming the clone"
land GH_CHECKS=pending -- --rollout /v/A.md; ok "$rc|$(owed A)" "4|0" "LC10: A's landing in flight"
hold 120; land -- --rollout /v/B.md --wait 3; unhold
ok "$rc|$(owed B)|$(cnt "$out" chain-origin.lock)|$(cnt "$(cat "$ST"/*.json)" '"rollout": "A"')" "4|0|1|1" "LC10: B waits on the lock: owed too, the record still A's"
echo 'srvmerge o/t 1' > "$GH_STATE/on-pull"; land GH_CHECKS=pass -- --rollout /v/B.md
ok "$rc|$(owed A)|$(owed B)" "0|0|0" "LC10: landed, and before either re-check both are owed"
check /v/A.md; ok "$rc|$out" "0|pushed" "LC10: A's re-check passes"
settle --rollout /v/A.md; ok "$rc|$(owed A)|$(owed B)" "0|3|0" "LC10: A's pass clears A's mark alone"
settle --rollout /v/B.md; ok "$rc|$(owed B)" "0|3" "LC10: … and B's clears B's"

echo "== LC11. the owed mark's edges"
reset; repo e; git clone -q git@github.com:o/e.git "$tmp/w/e-rollout" 2>/dev/null; chain e-1 b.txt; e1=$T
check() { base PUSHED_BASE_ROLLOUT=/v/A.md -- "$tmp/w/e-rollout" "$P" b.txt; }
hold 120
python3 "$LCPY" land --repo "$P" --branch master --rollout /v/A.md >/dev/null 2>&1 & bg=$!; wait_file "$ST/owed/A.json"
kill -TERM "$bg"; wait "$bg"; ok "$?|$(owed A)|$(recs)" "143|0|0" "LC11: a TERM while it waits for the lock: owed, no record"
unhold
land GH_CHECKS=fail -- --rollout /v/A.md; ok "$rc" 3 "LC11: A's landing is refused"
settle; ok "$rc|$(owed A)|$(recs)|$(st e-1 status)" "0|0|1|open" "LC11: settle with no --rollout: the mark, the record and the follow-on stand"
P2=$P; repo e2; chain e2-1 b.txt; land GH_CHECKS=pending; ok "$rc|$(recs)" "4|2" "LC11: a second repo's landing, with no rollout named"
srvmerge o/e2 2; git -C "$P" fetch -q origin; settle
ok "$(st e2-1 status)|$(st e-1 status)|$(recs)|$(owed A)" "done|open|1|0" "LC11: the one that landed settles, the other and the mark stand"
P=$P2; land GH_CHECKS=pass; ok "$rc|$out" "0|landed https://github.com/o/e/pull/1" "LC11: its cause cleared, a land by hand goes through"
check; ok "$rc|$out|$(owed A)" "0|pushed|0" "LC11: … the check passes, A still owed until its own pass"
settle --rollout /v/A.md; ok "$(owed A)" 3 "LC11: … which clears it"
ok "$(ls "$ST/owed")" "" "LC11: no land without --rollout ever wrote a mark"
chain e-2 b.txt; echo '{ not json' > "$ST/owed/A.json"; ok "$(owed A)" 0 "LC11: a garbled mark still reads owed"
rm -rf "$ST/owed"; echo x > "$ST/owed"; check
ok "$rc|$(cnt "$err" "chain-only:")|$(owed A)" "3|0|1" "LC11: no mark can be written: the check names no landing, and owed is unreadable, never clear"
has "$err" "land-chain: the owed mark for A cannot be written" "LC11: … saying why"
land -- --rollout /v/A.md; ok "$rc|$(recs)" "3|0" "LC11: … and land refuses before it starts"
}  # end shard_6

"shard_$shard"
exit "$fail"
