#!/usr/bin/env bash
# skills/execute/scripts/leg.py: a serial rollout's Legs, part 2 of 4: land (L17; L1-L16 are tests/leg.test.sh).
#   L17  leg.py land (ADR 0067 d3, d4): two chains land in turn by merge, each a land merge onto master that keeps
#        master's first-parent line off the chain (p36-18), a stale --verified asks again (L17a), with
#        change's own-line WARN (L17k), check_cause's land-merge outside (L17l) and a row with no Verify line (L17n);
#        a conflict stands and Complete waits, then a hand resolution is reviewed, re-verified and lands (L17b, and
#        L17u, p36-19: u1 what counts as one and what its review reads, u2 a fix past a verified one and the cause check
#        it leaves whole, u3 a review that does not converge, u4 --retire's, u5 the flags and the dry run, u6 two of
#        them and a lost round); a peer's edit or an untracked file
#        refuses the ff, never a stash (L17c); --retire removes the copy and deletes its branch with -d, kept on any
#        refusal with a follow-on (L17d; a gone copy's close-out still lands by a land merge, L17d6); both p36-3
#        interims retired (L17f; L17e's fresh begin that brings in a
#        dependency another chain landed is L17f1's, the mid-Leg claim's refusal and the land before it L17q's);
#        actual claims (L17g); the repo lock
#        (L17h); the stands that run no git, the refusals and the in-place peer (L17i); --red (L17j); the verified tip
#        (L17m); Complete's Land first before the completion verify, and a land that waits closes stopped (L17o); a
#        claim stand still brings in what other chains landed, so the claim it unblocks passes (L17q); the ff in P
#        re-reads P's branch after the peer check, and lands only when <d> is the tip (L17r); it merges only when <d> is
#        strictly behind the chain branch and unmoved since step 4, after live-checkout.sh's overlap mode, so a stand
#        or a no-op leaves R's ORIG_HEAD absent (L17s: s1 in L17c, s2 a moved <d> before the overlap, s3 <d> already
#        the tip, s4 the branch at <d>, s5 the branch unreadable, s6 the overlap mode unrunnable); the carry of a
#        copy's ignored outputs under the chain's surfaces into the primary at land and --retire, never over a newer
#        file nor out of a Python environment, a re-render carried and logged again, its log lines capped (L17t, p36-13).
# Temp vaults (git repos), temp repos with literal origins and update-ref'd origin refs, so land.sh --route never
# needs the network; a fake gh and ssh log any call. HOME, LANDING_REGISTER and THREAD_LEG_LOCK_DIR are temp;
# --now and --session are pinned. bash 3.2-compatible (macOS).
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
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_EVENTS_DIR="$TMP/events" TMPDIR="$TMP/t"
export THREAD_HEAT_LEVEL=0   # the Heat hold's reading, pinned: a hot Mac never flips an assertion
# L17o's completion-verify --run (`rcv --run`): the verify slots and the detached verify trees stay in temp (ADR 0055)
export THREAD_VERIFY_SLOTS_DIR="$TMP/verify-slots" THREAD_COMPLETION_TREE_DIR="$TMP/trees"
# L17's Chain copies stay in temp (cscen points it at each scenario's own dir), and so does the launch-alias file a
# copy's manual launch line reads (absent: cscen removes it)
export THREAD_CHAIN_COPY_DIR="$TMP/chains" THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh"
mkdir -p "$TMPDIR" "$TMP/bin"
# A fake gh and ssh: any call is logged and fails, so a test can assert no network was touched.
printf '#!/bin/sh\necho "gh $*" >> "%s/net.log"\nexit 1\n' "$TMP" > "$TMP/bin/gh"
printf '#!/bin/sh\necho "ssh $*" >> "%s/net.log"\nexit 1\n' "$TMP" > "$TMP/bin/fake-ssh"
chmod +x "$TMP/bin/gh" "$TMP/bin/fake-ssh"
export PATH="$TMP/bin:$PATH" GIT_SSH_COMMAND="$TMP/bin/fake-ssh"
: > "$TMP/net.log"
NOW=2026-10-20T10:00+00:00
REFL="close-score: demo-rollout-2026-10-20: recorded t-20261020T100000Z-abc123 (completion)"   # legs.md § Complete step 3's line

. tests/lib/leg-fixtures.sh   # the shared helpers (scen, mkro, mkt, leg, q, the repo helpers, cscen, lscen, ...)

# ════ L17: leg.py land (ADR 0067 d3, d4) ═══════════════════════════════════════════════════════════════════════════
# ohR / nohR — the primary's ORIG_HEAD, absent or written / removed: a refused or no-op `merge --ff-only` writes it, so a
# land that ran no merge leaves it absent (p39-4)
ohR() { [ -e "$(git -C "$R" rev-parse --path-format=absolute --git-path ORIG_HEAD)" ] && echo written || echo absent; }
nohR() { rm -f "$(git -C "$R" rev-parse --path-format=absolute --git-path ORIG_HEAD)"; }

# lreview <copy> <rev> <base> [effort] [status] [disposition] — a land review's doc: review's, plus `base:`
lreview() {
  local d; d=$(review "$1" "$2" "${4:-xhigh}" "${5:-consumed}")
  subst "$d" $'\ndiff_digest:' $'\nbase: '"$3"$'\ndiff_digest:'
  [ -z "${6:-}" ] || printf '\n## Disposition\n\n%s\n' "$6" >> "$d"
  echo "$d"
}
# handres <copy> <chain> <file> <text> — Land's hand resolution of a conflict on <file>, the pinned subject; $M its sha
handres() {
  git -C "$1" merge --no-ff -m "🔀 land: merge master into chain/$2" refs/heads/master >/dev/null 2>&1
  printf '%s\n' "$4" > "$1/$3"; git -C "$1" add "$3"; git -C "$1" commit -q --no-edit; M=$(git -C "$1" rev-parse HEAD)
}

# ---- L17a: two chains land in turn, by merge ----
lscen l17a
mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1
RO=$RO2; mkro '' "b1~cc-r~$R/sub/l~\`repo:$R//b1.txt\`" "b2~cc-r~$R/sub/l~\`repo:$R//b2.txt\`"; mkt b1; NOVERIFY=1 mkt b2; RO=$RO1
mkcopies
CWD="$C1" leg begin --cwd "$C1"; ok "$rc" 0 "L17a: A's Leg begins in its copy"
RO=$RO2; CWD="$C2/sub/l" leg begin --cwd "$C2/sub/l"; ok "$rc" 0 "L17a: B's Leg begins in its copy"
CWD="$C2/sub/l" work "$C2" b1 b1.txt "b1 work"; b1sha=$(git -C "$C2" rev-parse HEAD)
CWD="$C2/sub/l" leg file-fix --target b1 --cause outside --evidence "red"
ok "$rc" 1 "L17l: control: before any land merge, outside is refused for b1"; RO=$RO1
CWD="$C1" work "$C1" a1 a1.txt "a1 work"; a1sha=$(git -C "$C1" rev-parse HEAD); ma=$(master)
CWD="$C1" leg land; ma1=$(master)
ok "$rc|$(lands)|$ma1|$(git -C "$R" rev-parse master^1)|$(git -C "$R" rev-parse master^2)" \
   "0|landed|None|None|$(git -C "$C1" rev-parse HEAD)|$ma|$a1sha" \
   "L17a: A lands a1 by a land merge onto master (p36-18): master first, a1 second, and chain/A's tip is that merge"
ok "$(q 'd["lands"][0]["landed"]')|$(fm a1 leg_landed)" "['a1']|$NOW" "L17a: … a1 is listed, and leg_landed: stamped"
ok "$(logn "Leg 1 land: \[\[a1\]\] on master in $R (${ma1:0:12})\$")" 1 "L17a: … and the land: line logged"
CWD="$C1" leg file-fix --target a1 --cause outside --evidence "red"
ok "$rc" 1 "L17l: control: a land merge that brought nothing in (master unmoved) is no outside cause for a1"
has "$err" "no land merge came after it: not an outside cause" "L17l: … refused by the land-merge check"
RO=$RO2; CWD="$C2/sub/l" leg land
ok "$rc|$(lands)" "0|verify|None|None" "L17a: B's b1, cut before A's land, asks for a re-verify after the merge"
ok "$(q 'd["lands"][0]["verify"]')" "[{'task': 'b1', 'line': '**Verify:** \`test -f b1.done\`', 'folder': '$C2/sub/l'}]" \
   "L17a: … naming b1's Verify line and its folder in the copy"
head=$(q 'd["lands"][0]["head"]')
ok "$(git -C "$C2" rev-parse HEAD)|$(git -C "$C2" rev-parse HEAD^1)|$(git -C "$C2" rev-parse HEAD^2)|$(master)" "$head|$ma1|$b1sha|$ma1" \
   "L17a: … chain/B's tip is a merge of b1 onto master, master its first parent, and master is unmoved"
ok "$(git -C "$C2" log -1 --format=%s)" "🔀 land: merge chain/$RO2 into master" "L17a: … its subject the land merge's"
CWD="$C2/sub/l" leg land --verified "$head"
ok "$rc|$(lands)|$(master)" "0|landed|None|None|$head" "L17a: --verified <head> lands it"
ok "$(git -C "$R" merge-base --is-ancestor "$b1sha" master && echo y)|$(git -C "$C2" log -1 --format=%H "$b1sha")" "y|$b1sha" \
   "L17a: … b1's sha unchanged, an ancestor of master (never a rebase)"
ok "$(git -C "$R" rev-list --first-parent master | grep -c -e "$a1sha" -e "$b1sha")" 0 \
   "L17a: … and master's first-parent line passes through no chain commit (no foxtrot merge, p36-18)"
ok "$(logn "Leg 1 land verified: $R at $head\$")|$(fm b1 leg_landed)" "1|$NOW" "L17a: … land verified: logged, b1 stamped"
# control: master moves after the verify, so a stale --verified merges again and asks again
CWD="$C2/sub/l" work "$C2" b2 b2.txt "b2 work"
pcommit "$R" peer.txt p "a peer moves master"
CWD="$C2/sub/l" leg land --verified "$head"
ok "$rc|$(lands)" "0|verify|None|None" "L17a: control: master moved after the verify: a stale --verified asks again"
ok "$(q 'd["lands"][0]["head"]' | grep -c "$head")|$(logn 'land verified:')" "0|1" "L17a: … on a new merge, and nothing more is logged"
ok "$(q 'd["lands"][0]["verify"]')" "[{'task': 'b2', 'line': None, 'folder': '$C2/sub/l'}]" \
   "L17n: a row with no Verify line asks with line None, and its folder"
CWD="$C2/sub/l" leg change --task b2
ok "$rc|$(q 'd["tops"][0]["warns"]')" "0|[]" "L17k: change: the untrailered peer commit a land merged in raises no WARN"
pcommit "$C2" loose2.txt l "an untrailered commit in the copy"
CWD="$C2/sub/l" leg change --task b2
has "$(q 'd["tops"][0]["warns"]')" "'an untrailered commit in the copy' in $C2 carries no Task: line" "L17k: control: one on the copy's own line still warns"
CWD="$C2/sub/l" leg file-fix --target b1 --cause outside --evidence "red after the land"
ok "$rc|$(q 'd["cause"]')" "0|outside" "L17l: outside passes for b1 once a land merge is in its range"
unset CWD

# ---- L17b: a conflict leaves the task unlanded, and Complete waits ----
# bscen <name> [two] — A's a1 (cell a1.txt) and B's b1 (cell b1.txt) both write c.txt; A lands it first (with `two`, B
# has a second row b2 on b2.txt still open)
bscen() {
  lscen "$1"
  mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1
  RO=$RO2
  if [ -n "${2:-}" ]; then mkro '' "b1~cc-r~$R~\`repo:$R//b1.txt\`" "b2~cc-r~$R~\`repo:$R//b2.txt\`"; mkt b2
  else mkro '' "b1~cc-r~$R~\`repo:$R//b1.txt\`"; fi; mkt b1; RO=$RO1
  mkcopies; CWD="$C1" leg begin --cwd "$C1"; RO=$RO2; CWD="$C2" leg begin --cwd "$C2"
  CWD="$C2" work "$C2" b1 c.txt "b's c"; b1sha=$(git -C "$C2" rev-parse HEAD); RO=$RO1
  CWD="$C1" work "$C1" a1 c.txt "a's c"; CWD="$C1" leg land; ok "$rc|$(lands)" "0|landed|None|None" "$1: A lands c.txt first"
  m0=$(master); RO=$RO2
}
bscen l17b
CWD="$C2" leg land
ok "$rc|$(lands)" "0|stood|conflict in c.txt|False" "L17b: B's land conflicts on c.txt: it stands, waits False"
ok "$(git -C "$C2" rev-parse -q --verify MERGE_HEAD || echo none)|$(git -C "$C2" rev-parse HEAD)|$(master)|$(fm b1 leg_landed)" \
   "none|$b1sha|$m0|<none>" "L17b: … the merge aborted: no MERGE_HEAD, nothing moved, nothing stamped"
ok "$(logn "Leg 1 land stood: $R: conflict in c.txt\$")" 1 "L17b: … and the stand logged"
CWD="$C2" leg land; ok "$(logn "land stood: $R: conflict in c.txt")" 1 "L17b: the same stand again is not logged twice"
snap; CWD="$C2" leg close --outcome complete --cwd "$C2" --reflection "$REFL"
ok "$rc" 1 "L17b: Complete refuses while b1 is unlanded"
has "$err" "[[b1]] is not on master in $R: run leg.py land first (legs.md § Complete's Land first); nothing written" "L17b: … naming the land"
same "L17b: a refused complete"
# (b2) the hand resolution: the pinned subject, resolve, add, commit --no-edit, then land again: no round read it, so land
# asks for its review before the re-verify (p36-19)
handres "$C2" "$RO2" c.txt "a and b"
has "$(git -C "$C2" show --remerge-diff --format= HEAD)" "+a and b" "L17b2: the hand resolution has a remerge-diff"
CWD="$C2" leg land; h=$(git -C "$C2" rev-parse HEAD); B=$(q 'd["lands"][0]["review"]["base"]')
ok "$rc|$(lands)|$(q 'd["lands"][0]["tasks"]')|$(q '[d["lands"][0]["review"][k] for k in ("merge", "head", "paths", "fixTask")]')" \
   "0|review|None|None|['b1']|['$M', '$h', ['c.txt'], 'b1']" "L17b2: land asks for the resolution's review, before any re-verify"
ok "$(master)|$(fm b1 leg_landed)" "$m0|<none>" "L17b2: … with master unmoved and nothing stamped"
ok "$(git -C "$C2" diff --name-only "$B..$h")|$(git -C "$C2" diff "$B..$h" | grep -c '^-<<<<<<<')|$(git -C "$C2" diff "$B...$h" >/dev/null 2>&1 && echo ranges || echo none)" \
   "c.txt|1|none" "L17b2: … its base's diff is the resolution alone, conflict markers on its minus side, and three dots fail"
CWD="$C2" leg land --verified "$h"
ok "$rc|$(lands)|$(logn 'land verified:')" "0|review|None|None|0" "L17b2: --verified never stands in for the review: not taken, not logged"
has "$(q 'd["warns"]')" "WARN: --verified ${h:0:12} not recorded in $R: merge ${M:0:12} waits for its review first" "L17b2: … with a WARN"
CWD="$C2" leg land --reviewed "$(fm b1 reviewed | tr -d '[]"')" --reviewed "$(lreview "$C2" HEAD "$B" xhigh pending)" \
  --reviewed "$(lreview "$C2" HEAD "$B" high)" --reviewed "$(lreview "$C2" "$b1sha" "$B")" --reviewed "$(review "$C2" HEAD)" \
  --reviewed "$(lreview "$C2" HEAD "$B" xhigh consumed '- Blocking, fixed: #3 (a: x)
- Blocking, open: #1 (b: keeps
  #7; t::x)')"
ok "$rc|$(q 'd["lands"][0]["state"]')|$(logn 'land reviewed:')" "0|review|0" "L17b2: no unfitting doc is taken"
w=$(q 'd["lands"][0]["why"]')
for x in "head ${b1sha:0:12} does not hold merge ${M:0:12}" "status: 'pending', not consumed" "effort: 'high', not xhigh or max" \
  "base: None is not merge ${M:0:12}'s review base" "a blocking finding is still open (#1)"; do has "$w" "$x" "L17b2: … why names: $x"; done
ok "$(grep -o "does not hold merge" <<< "$w" | wc -l | tr -d ' ')" 2 "L17b2: … b1's own task review and a head before the merge both"
d=$(lreview "$C2" HEAD "$B"); CWD="$C2" leg land --reviewed "$d"
ok "$rc|$(lands)|$(logn "Leg 1 land reviewed: $R at $M head $h ($d)\$")|$(logn 'land reviewed:')" "0|verify|None|None|1|1" \
   "L17b2: the resolution's own review is logged, and land asks for the re-verify"
CWD="$C2" leg land --verified "$(q 'd["lands"][0]["head"]')"
ok "$rc|$(lands)|$(cat "$R/c.txt")" "0|landed|None|None|a and b" "L17b2: … then lands the resolution"
CWD="$C2" leg change --task b1
ok "$(q 'd["tops"][0]["warns"]')" "[]" "L17b2: … and change raises no WARN for the merge"
unset CWD

# ---- L17c: a peer's uncommitted edit, or an untracked file, refuses the fast-forward ----
lscen l17c
mkro '' "a1~cc-r~$R~\`repo:$R//b.txt\`" "a2~cc-r~$R~\`repo:$R//n.txt\`"; mkt a1; mkt a2; mkcopies
CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" work "$C1" a1 b.txt "a1's b"
echo "peer's b" > "$R/b.txt"; m0=$(master); nohR
CWD="$C1" leg land
ok "$rc|$(lands)" "0|stood|the primary's uncommitted edit on b.txt|False" "L17c: a peer's uncommitted edit on b.txt stands the land"
ok "$(master)|$(cat "$R/b.txt")|$(git -C "$R" stash list | wc -l | tr -d ' ')|$(fm a1 leg_landed)" "$m0|peer's b|0|<none>" \
   "L17c: … master unchanged, the edit intact, nothing stashed, nothing stamped"
ok "$(ohR)" absent "L17s1: … and no merge ran: R's ORIG_HEAD absent (the overlap stood it first)"
git -C "$R" checkout -q -- b.txt
CWD="$C1" work "$C1" a2 n.txt "a2's n"; echo "untracked" > "$R/n.txt"; nohR
CWD="$C1" leg land
ok "$rc|$(lands)" "0|stood|the primary's uncommitted edit on n.txt|False" "L17c: an untracked file in the ff's way stands it too"
ok "$(master)|$(cat "$R/n.txt")" "$m0|untracked" "L17c: … the file intact"
ok "$(ohR)" absent "L17s1: … and R's ORIG_HEAD absent"
rm "$R/n.txt"; CWD="$C1" leg land
ok "$rc|$(lands)|$(fm a1 leg_landed)|$(fm a2 leg_landed)" "0|landed|None|None|$NOW|$NOW" "L17c: once cleared, both land"
unset CWD

# ---- L17d: --retire after Complete: the copy removed, its branch deleted with -d ----
# dscen <name> [checkout branch] — chain A alone, a1 worked in its copy and landed, then Complete; $A the archived note
dscen() {
  lscen "$1"; mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1
  [ -z "${2:-}" ] || git -C "$R" checkout -qb "$2"
  CWD="$R" leg copies; CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" work "$C1" a1 a1.txt "a1 work"
  CWD="$C1" leg land; ok "$rc|$(lands)" "0|landed|None|None" "$1: a1 lands"
  CWD="$C1" leg close --outcome complete --cwd "$C1" --reflection "$REFL"; ok "$rc" 0 "$1: complete"
  A="$T/Archive/Rollouts/$RO.md"; cp "$A" "$TMP/snapA"
}
dscen l17d1
cfg0=$(git -C "$R" config --list --local | grep -v '^branch\.chain' | sort)
CWD="$C1" leg land --retire
ok "$rc|$(q '[(e["landed"], e["removed"], e["branchDeleted"], e["why"]) for e in d["retired"]]')|$(q 'd["followup"]')" \
   "0|[(True, True, True, None)]|None" "L17d1: --retire run from inside the copy: landed, removed, branch deleted"
ok "$(test -e "$C1" && echo y || echo n)|$(git -C "$R" show-ref -q --verify "refs/heads/chain/$RO1" && echo y || echo n)" "n|n" \
   "L17d1: … the copy is gone and chain/\$RO1 deleted"
ok "$(git -C "$R" config --list --local | grep -v '^branch\.chain' | sort)|$(git -C "$R" rev-parse --is-inside-work-tree)" "$cfg0|true" \
   "L17d1: … R's config intact"
cmp -s "$A" "$TMP/snapA"; ok "$?" 0 "L17d1: … and the archived note byte-identical"
dscen l17d2 w
CWD="$C1" leg land --retire
ok "$rc|$(q '[(e["removed"], e["branchDeleted"]) for e in d["retired"]]')" "0|[(True, True)]" \
   "L17d2: R on w (master landed by update-ref): -d deletes the branch, its upstream set to master first"
ok "$(git -C "$R" config --get-regexp '^branch\.chain' || echo none)|$(git -C "$R" symbolic-ref --short HEAD)" "none|w" \
   "L17d2: … no branch.chain* config is left, and R stays on w"
dscen l17d3; echo x > "$C1/untracked.txt"
CWD="$R" leg land --retire
ok "$rc|$(q '[(e["removed"], e["branchDeleted"]) for e in d["retired"]]')|$(test -d "$C1" && echo y)" "0|[(False, False)]|y" \
   "L17d3: an untracked file in the copy: worktree remove refuses (never --force), copy and branch kept"
has "$(q 'd["warns"]')" "WARN: $C1 (chain/$RO1 of $R) kept: git worktree remove refused" "L17d3: … with a WARN"
ok "$(q 'd["followup"]')" "demo-followup-retire-chain-2026-10-20" "L17d3: … and a retire follow-on"
has "$(cat "$T/demo-followup-retire-chain-2026-10-20.md")" "land --retire --rollout $A --session s1" "L17d3: … naming the command that finishes it"
cmp -s "$A" "$TMP/snapA"; ok "$?" 0 "L17d3: the archived note byte-identical"
dscen l17d4; pcommit "$C1" b.txt "close-out b" "📝 docs(thread): close-out"; echo "peer's b" > "$R/b.txt"
CWD="$R" leg land --retire
ok "$rc|$(q '[(e["landed"], e["removed"], e["branchDeleted"]) for e in d["retired"]]')|$(cat "$R/b.txt")" "0|[(False, False, False)]|peer's b" \
   "L17d4: a peer's edit on a close-out's file keeps the copy and the branch, the edit intact"
has "$(q 'd["retired"][0]["why"]')" "the primary's uncommitted edit on b.txt" "L17d4: … naming it"
# (d6) the copy already gone with a close-out commit unlanded: the land merge onto master is made with no copy (p36-18)
dscen l17d6; pcommit "$C1" b.txt "close-out b" "📝 docs(thread): close-out"; cb=$(git -C "$C1" rev-parse HEAD); m0=$(master)
rm -rf "$C1"
CWD="$R" leg land --retire
ok "$rc|$(q '[(e["landed"], e["branchDeleted"], e["why"]) for e in d["retired"]]')|$(git -C "$R" rev-parse master^1)|$(git -C "$R" rev-parse master^2)|$(cat "$R/b.txt")" \
   "0|[(True, True, None)]|$m0|$cb|close-out b" \
   "L17d6: a gone copy's close-out lands by a land merge, master its first parent, and R holds b.txt"
bad=$(python3 - "$LEG" <<'PY2'
import ast, sys
src = open(sys.argv[1]).read()
tree = ast.parse(src)
for fn in ("land_retire", "_retire_land"):
    node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == fn)
    for s in ast.walk(node):
        if isinstance(s, ast.Constant) and s.value in ("-D", "--force", "-f"):
            print(fn, s.value)
PY2
)
ok "$bad" "" "L17d5: land --retire's source holds no -D, --force or -f"
unset CWD

# ---- L17u: a hand-resolved merge is reviewed before it lands (p36-19) ----
# (u1) what counts as a hand resolution, and what its review reads: hand_merges and review_base in-process, every commit
# made by one fast-import. Each row's paths are what `git diff <base>..<tip>` names, at the same base on a second call.
git init -q "$TMP/u1"
out=$(python3 - "$LEG" "$TMP/u1" <<'PY2'
import importlib.util, subprocess, sys
leg, top = sys.argv[1:]
spec = importlib.util.spec_from_file_location("legmod", leg); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.rr, m.sc = m._load("reconcile_rollout", m.RR_SRC), m._load("serial_chains", m.SC_SRC)
stream, names = [], []
def c(name, files, *parents):   # a commit whose whole tree is `files`
    names.append(name)
    stream.append(f"commit refs/heads/{name}\nmark :{len(names)}\ncommitter t <t@t.invalid> {len(names)} +0000\ndata 1\nx\n"
                  + "".join(f"{'merge' if i else 'from'} :{names.index(q) + 1}\n" for i, q in enumerate(parents)) + "deleteall\n"
                  + "".join(f"M 100644 inline {k}\ndata {len(v)}\n{v}\n" for k, v in files.items()))
    return name
lines = "".join(f"{i}\n" for i in range(9))
b = {"c": "0\n", "o": "0\n", "t": "0\n", "e": "0\n", "bin": "\0000", "md": "0\n", "old/1": lines, "old/2": lines + "x\n"}
new = {("new" + k[3:] if k.startswith("old") else k): v for k, v in b.items()}
no = lambda d, *ks: {k: v for k, v in d.items() if k not in ks}
c("b", b)
p1 = c("p1", {**b, "c": "1\n", "o": "1\n", "t": "1\n"}, "b"); p2 = c("p2", {**b, "c": "2\n", "o": "2\n", "t": "2\n"}, "b")
mixed = {**b, "c": "1 and 2\n", "o": "1\n", "t": "2\n"}
c("mixed", {**mixed, "e": "evil\n"}, p1, p2)
c("later", {**mixed, "e": "evil\n", "c": "later\n", "z": "z\n"}, "mixed")
q1 = c("q1", {**b, "bin": "\0001", "md": "1\n"}, "b"); q2 = c("q2", no({**b, "bin": "\0002"}, "md"), "b")
c("kept", {**b, "bin": "\0001", "md": "1\n"}, q1, q2)   # both as ours: the automatic tree already reads so
r1 = c("r1", new, "b"); r2 = c("r2", {**b, "old/x": "x\n"}, "b")
c("dropped", new, r1, r2)
s1 = c("s1", {**b, "c": "1\n"}, "b"); s2 = c("s2", {**b, "o": "2\n"}, "b")
clean = {**b, "c": "1\n", "o": "2\n"}
c("side", {**clean, "e": "evil\n"}, s1, s2); d = c("d", {**b, "y": "y\n"}, "b"); c("sidetip", {**clean, "e": "evil\n", "y": "y\n"}, d, "side")
c("undone", clean, "side")
c("clean", clean, s1, s2)
l1 = c("l1", {**b, "docs/reviews/r": "1\n"}, "b"); l2 = c("l2", {**b, "docs/reviews/r": "2\n"}, "b")
c("ledger", {**b, "docs/reviews/r": "both\n"}, l1, l2)
c("octopus", clean, "b", s1, s2)
subprocess.run(["git", "-C", top, "fast-import", "--quiet"], input="".join(stream), text=True, check=True)
g = lambda *a: subprocess.run(["git", "-C", top, *a], capture_output=True, text=True, check=True).stdout.split()
sha = lambda n: g("rev-parse", n)[0]
for name, dm, want in (("mixed", p2, ["c", "e", "o", "t"]), ("later", p2, ["c", "e", "o", "t"]), ("kept", q2, ["bin", "md"]),
                       ("dropped", r2, ["new/x"]), ("sidetip", d, ["e"]), ("undone", s2, []), ("clean", s2, None), ("ledger", l2, None)):
    got = m.hand_merges(top, sha(dm), sha(name))
    if want is None:
        print(name, got == [])
        continue
    base, shown = m.review_base(top, got[0], sha(name))
    print(name, len(got) == 1 and shown == want and (not want and base is None or m.review_base(top, got[0], sha(name))[0] == base
                and g("diff", "--name-only", "--no-renames", f"{base}..{name}") == want) or (len(got), got[0]["paths"], shown))
print(m.land_gate("/P", top, sha(d), sha("octopus"), "master", "chain/x", {}).bad.replace(sha("octopus")[:12], "OCT"))
PY2
)
ok "$out" "mixed True
later True
kept True
dropped True
sidetip True
undone True
clean True
ledger True
cannot read the resolution of merge OCT in /P: it has 3 parents; merge chain/x into master by hand" \
  "L17u1: a hand resolution is every path git would not have merged so, and its review's diff names exactly those"

# (u2) a commit past a verified hand merge needs a Verify of its own, and a review fix under b1's trailer never moves the
# anchor file-fix checks a cause of b1 against
bscen l17u2 two; handres "$C2" "$RO2" c.txt "a and b"; hlog "Leg 1 land verified: $R at $M"
CWD="$C2" leg land; ok "$rc|$(lands)" "0|review|None|None" "L17u2: a verified hand merge still waits for its review"
d=$(lreview "$C2" HEAD "$(q 'd["lands"][0]["review"]["base"]')"); echo "peer's c" > "$R/c.txt"
edit="0|stood|the primary's uncommitted edit on c.txt|False"
CWD="$C2" leg land --reviewed "$d"; ok "$rc|$(lands)" "$edit" "L17u2: control: reviewed, with no fix, its Verify counts: only the peer's edit stands it"
CWD="$C2" work "$C2" b2 c.txt "b2's c"
CWD="$C2" leg land; ok "$rc|$(lands)" "$edit" "L17u2: b2's own work on top, its Verify run, asks nothing of b1"
tcommit "$C2" b1 c.txt "b1's fix"; fix=$(git -C "$C2" rev-parse HEAD)
CWD="$C2" leg land; h=$(q 'd["lands"][0]["head"]')
ok "$rc|$(lands)|$(q '[v["task"] for v in d["lands"][0]["verify"]]')" \
   "0|verify|commits past merge ${M:0:12} have no Verify (${fix:0:12})|None|['b1', 'b2']" "L17u2: a fix on top asks for every unlanded row's Verify"
while IFS='|' read -r want cause label; do
  CWD="$C2" leg file-fix --dry-run --target b1 --cause $cause --evidence red; ok "$rc" "$want" "L17u2: b1 red after the fix: --cause $cause $label"
done <<'ROWS'
0|outside|passes: the merge came after b1's done
0|chain --culprit b2|passes: b2 wrote c.txt after b1's done
1|drift|is refused: c.txt changed since b1's done
0|own|passes
ROWS
ok "$(q 'd["fixes"]')" b1 "L17u2: … and own still charges b1"
git -C "$R" checkout -q -- c.txt; CWD="$C2" leg land --verified "$h"
ok "$rc|$(lands)|$(cat "$R/c.txt")|$(logn 'land reviewed:')" "0|landed|None|None|b1's fix|1" "L17u2: … the Verify lands it, its one review logged once"
# close-outs only: no unlanded row, so no re-verify but for a fix
for n in 1 2; do
  pcommit "$C2" c.txt "close-out $n" "📝 docs(thread): close-out"; pcommit "$R" c.txt "peer $n" "a peer's c"; handres "$C2" "$RO2" c.txt "both $n"
  CWD="$C2" leg land
  ok "$(lands)|$(q '(d["lands"][0]["tasks"], d["lands"][0]["review"]["fixTask"])')" "review|None|None|([], 'b2')" "L17u2: a close-out's hand merge $n is asked for too"
  d=$(lreview "$C2" HEAD "$(q 'd["lands"][0]["review"]["base"]')")
  [ "$n" = 1 ] || { pcommit "$C2" c.txt "fixed" "🐛 fix: the land's review"; fix=$(git -C "$C2" rev-parse HEAD); }
  CWD="$C2" leg land --reviewed "$d"
  [ "$n" = 2 ] || ok "$rc|$(lands)|$(cat "$R/c.txt")" "0|landed|None|None|both 1" "L17u2: … reviewed with no fix, it lands"
done
ok "$rc|$(lands)|$(q 'd["lands"][0]["verify"]')" \
   "0|verify|commits past merge ${M:0:12} have no Verify (${fix:0:12})|None|[{'task': None, 'line': None, 'folder': '$C2'}]" \
   "L17u2: … with a fix, one entry with no task asks for its Verify"
unset CWD

# (u3) a review that does not converge: one stand, kept across lands with no second round, until Lachy's word
bscen l17u3; handres "$C2" "$RO2" c.txt "a and b"; CWD="$C2" leg land; L=$(git -C "$C2" rev-parse HEAD); refs=$(git -C "$R" for-each-ref)
snap; CWD="$C2" leg land --review-open "$L=x"; ok "$rc" 1 "L17u3: --review-open on an ordinary merge is exit 1"; same "L17u3: … and"
open="review of hand-resolved merge ${M:0:12} did not converge: the 'b' line is still lost"
CWD="$C2" leg land --review-open "$M=the \"b\" line is still lost"
ok "$rc|$(lands)|$(git -C "$R" for-each-ref)" "0|stood|$open|False|$refs" "L17u3: --review-open stands the copy and moves no ref"
ok "$(diff "$TMP/snap" "$T/$RO.md" | grep '^>' | sed 's/^> //')" "- $NOW Leg 1 land review open: $R at $M: the 'b' line is still lost
- $NOW Leg 1 land stood: $R: $open" "L17u3: … logging exactly its two lines"
snap; CWD="$C2" leg land; ok "$rc|$(lands)" "0|stood|$open|False" "L17u3: the next land stands on it, asking for no review"
pcommit "$C2" x.txt x "a further commit"; CWD="$C2" leg land
ok "$rc|$(lands)|$(q 'd["lands"][0]["review"]["paths"]')" "0|stood|$open|False|['c.txt']" "L17u3: … and so does one after a further commit, its review's range with it"
d=$(lreview "$C2" HEAD "$(q 'd["lands"][0]["review"]["base"]')" xhigh consumed '- Blocking, open: #2 (b: a lost line; t::x)')
CWD="$C2" leg land --reviewed "$d"; ok "$(lands)" "stood|$open|False" "L17u3: a doc whose blocking finding is open clears nothing"
has "$(q 'd["warns"]')" "WARN: --reviewed $d fits no merge that waits for a review: $d: a blocking finding is still open (#2)" "L17u3: … with a WARN naming it"
same "L17u3: three lands on the same stand"
CWD="$C2" leg land --accept "$M=keep it as it is"; h=$(git -C "$C2" rev-parse HEAD)
ok "$rc|$(q 'd["lands"][0]["state"]')|$(logn "Leg 1 land reviewed: $R at $M head $h (accepted: keep it as it is)\$")" "0|verify|1" \
   "L17u3: Lachy's word clears it, and land asks for the Verify"
CWD="$C2" leg land --verified "$h"; ok "$rc|$(lands)" "0|landed|None|None" "L17u3: … then lands"
unset CWD

# (u4) --retire: a close-out's hand resolution keeps the copy until its review, and a fix past it until its Verify; the
# archived note records nothing, so the last call carries both
# rscen4 <name> — dscen, then a close-out on b.txt resolved by hand against a peer's; ret [args] — land --retire, its
# entry's flags in $r and its why in $w
rscen4() { dscen "$1"; pcommit "$C1" b.txt "close-out b" "📝 docs(thread): close-out"; pcommit "$R" b.txt "peer's b" "a peer's b"; handres "$C1" "$RO1" b.txt "both"; }
ret() { CWD="$R" leg land --retire "$@"; r=$(q '[(e["landed"], e["removed"], e["branchDeleted"]) for e in d["retired"]]'); w=$(q 'd["retired"][0]["why"]'); }
rscen4 l17u4; ret; B=$(q 'd["retired"][0]["review"]["base"]')
ok "$rc|$r|$w" "0|[(False, False, False)]|merge ${M:0:12} resolves b.txt by hand with no review: review it from base $B (legs.md § The task loop's Land), then add --reviewed <doc>" \
   "L17u4: --retire keeps the copy over an unreviewed hand resolution, saying how to finish"
has "$(cat "$T/$(q 'd["followup"]').md")" "$w" "L17u4: … and so does its follow-on"
subst "$A" $'## Leg log\n\n' $'## Leg log\n\n'"- $NOW Leg 1 land review open: $R at $M: lost"$'\n'; cp "$A" "$TMP/snapA"; ret
ok "$r|$w" "[(False, False, False)]|review of hand-resolved merge ${M:0:12} did not converge: lost; once Lachy answers, add --accept $M=\"<his words>\"" \
   "L17u4: an open review names --accept"
d=$(lreview "$C1" HEAD "$B"); pcommit "$C1" b.txt "both, fixed" "🐛 fix: the review's finding"; fix=$(git -C "$C1" rev-parse HEAD); ret --reviewed "$d"
ok "$r|$w" "[(False, False, False)]|commits past merge ${M:0:12} have no Verify (${fix:0:12}): run the review's reproductions in $C1, then add --verified $fix" \
   "L17u4: reviewed, a fix past the merge waits for its Verify"
ret --reviewed "$d" --verified "$fix"
ok "$r|$w|$(cat "$R/b.txt")" "[(True, True, True)]|None|both, fixed" "L17u4: both in one call finish it"
cmp -s "$A" "$TMP/snapA"; ok "$?" 0 "L17u4: … the archived note byte-identical throughout"
rscen4 l17u4g; rm -rf "$C1"; m0=$(master); ret; cmd=${w#run }; cmd=${cmd%% first: *}
ok "$r|$cmd|$(master)" "[(False, False, False)]|git -C $R worktree add $C1 chain/$RO1|$m0" "L17u4: with the copy gone it names the command that brings it back"
(eval "$cmd") >/dev/null 2>&1; ret --reviewed "$(lreview "$C1" HEAD "$(q 'd["retired"][0]["review"]["base"]')")"
ok "$r|$w|$(test -e "$C1" && echo y || echo n)" "[(True, True, True)]|None|n" "L17u4: … which works, and the review there retires both"
cmp -s "$A" "$TMP/snapA"; ok "$?" 0 "L17u4: … the archived note byte-identical"

# (u6) two hand merges in one range: one review each, oldest first, and a lost round's doc commit breaks no doc
# rbase <merge> — review_base of one of $C2's hand merges at its HEAD, in-process
rbase() {
  python3 - "$LEG" "$C2" "$1" <<'PY2'
import importlib.util, sys
leg, top, want = sys.argv[1:]
spec = importlib.util.spec_from_file_location("legmod", leg); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.sc = m._load("serial_chains", m.SC_SRC)
tip = m.git_out(top, "rev-parse", "HEAD")
print(m.review_base(top, next(x for x in m.hand_merges(top, "refs/heads/master", tip) if x["merge"] == want), tip)[0])
PY2
}
bscen l17u6; handres "$C2" "$RO2" c.txt "a and b"; M1=$M; pcommit "$R" c.txt "peer's c" "a peer's c"; handres "$C2" "$RO2" c.txt "a, b and peer"
# (u5) the flags, and --dry-run, on this unreviewed chain
state() { git -C "$R" for-each-ref; cksum "$T/$RO.md" "$(git -C "$C2" rev-parse --path-format=absolute --git-path index)" "$R/.git/index"; }
for x in "--red x --reviewed d" "--red x --review-open $M=x" "--review-open $M=x --retire" "--review-open $M=x --verified $M" "--review-open $M" "--accept x=y"; do
  CWD="$C2" leg land $x; ok "$rc|$out" "2|" "L17u5: land $x is usage"
done
was=$(state); CWD="$C2" leg land --dry-run
ok "$rc|$(q '[d["lands"][0]["plan"]["review"][k] for k in ("merge", "paths", "fixTask")]')|$(state)" "0|['$M1', ['c.txt'], 'b1']|$was" \
   "L17u5: --dry-run lists the review, and no ref, index or note moves"
CWD="$C2" leg land; B1=$(q 'd["lands"][0]["review"]["base"]'); B2=$(rbase "$M")
ok "$(lands)|$(q 'd["lands"][0]["review"]["merge"]')" "review|None|None|$M1" "L17u6: land names the oldest hand merge alone"
pcommit "$C2" docs/reviews/lost.md lost "📝 docs(review): a lost round"; d=$(lreview "$C2" HEAD "$B1"); echo dirty > "$C2/b.txt"
CWD="$C2" leg land --reviewed "$d"
ok "$(lands)|$(logn "land reviewed: $R at $M1 head $(git -C "$C2" rev-parse HEAD) ($d)\$")" "stood|its Chain copy $C2 has uncommitted changes|False|1" \
   "L17u6: a review read past the lost doc's commit fits, and is logged though the land stands on a dirty copy"
git -C "$C2" checkout -q -- b.txt; tcommit "$C2" b1 other.txt "a fix"
d=$(lreview "$C2" HEAD "$B2"); CWD="$C2" leg land --reviewed "$d"; B=$(q 'd["lands"][0]["review"]["base"]')
ok "$(q 'd["lands"][0]["state"]')|$(q 'd["lands"][0]["review"]["merge"]')|$([ "$B" = "$B2" ] && echo old || echo fresh)" "review|$M|fresh" \
   "L17u6: then the second alone, from a fresh base, the first never again"
has "$(q 'd["lands"][0]["why"]')" "$d: base: '$B2' is not merge ${M:0:12}'s review base" "L17u6: control: a doc on its old base is refused, naming it"
CWD="$C2" leg land --reviewed "$(lreview "$C2" HEAD "$B")"
ok "$(q 'd["lands"][0]["state"]')|$(logn 'land reviewed: ')|$(logn "land reviewed: $R at $M ")" "verify|2|1" "L17u6: … the fresh one's review is taken: two merges, two reviews"
unset CWD

# ---- L17t: a land, then --retire, carry the copy's ignored outputs into the primary (p36-13) ----
lscen l17t
printf '*.mp4\nnode_modules/\npydeps/\n' >> "$R/.gitignore"; pcommit "$R" .gitignore "$(cat "$R/.gitignore")" "ignore media"
mkro '' "a1~cc-r~$R/sub/l~\`repo:$R//media/\` \`repo:$R//sub/l/\`"; mkt a1
CWD="$R" leg copies; CWD="$C1/sub/l" leg begin --cwd "$C1/sub/l"; CWD="$C1/sub/l" work "$C1" a1 a1.txt "a1 work"
mkdir -p "$C1/media" "$C1/other" "$C1/sub/l/node_modules" "$R/media" "$C1/sub/l/tools/env/bin" "$C1/sub/l/pydeps/site-packages"
echo clip > "$C1/media/clip.mp4"; echo out > "$C1/sub/l/out.mp4"; echo x > "$C1/other/x.mp4"; echo m > "$C1/sub/l/node_modules/m.js"
echo "copy's old" > "$C1/media/old.mp4"; touch -t 202001010000 "$C1/media/old.mp4"; echo "primary's newer" > "$R/media/old.mp4"
# a uv venv by another name (its own `*` .gitignore, so git lists its files one by one), and a bare site-packages
echo '*' > "$C1/sub/l/tools/env/.gitignore"; echo v > "$C1/sub/l/tools/env/pyvenv.cfg"; echo p > "$C1/sub/l/tools/env/bin/pip"
echo p > "$C1/sub/l/pydeps/site-packages/p.pth"
CWD="$C1/sub/l" leg land
ok "$rc|$(lands)|$(q 'd["lands"][0]["carried"]')|$(q '[k["path"] for k in d["lands"][0]["carryKept"]]')" \
   "0|landed|None|None|['media/clip.mp4', 'sub/l/out.mp4']|['media/old.mp4']" \
   "L17t: land carries the ignored files under the chain's surfaces, never over a newer one"
ok "$(cat "$R/media/clip.mp4")|$(cat "$R/sub/l/out.mp4")|$(cat "$R/media/old.mp4")|$(ls -A "$R/sub/l" | tr '\n' ' ')|$(test -e "$R/other/x.mp4" && echo y || echo n)" \
   "clip|out|primary's newer|.mcp.json keep.txt out.mp4 |n" \
   "L17t: … the primary's newer file intact; nothing outside the surfaces, no node_modules, venv or site-packages"
ok "$(logn "Leg 1 carried: media/clip.mp4, sub/l/out.mp4 into $R\$")|$(logn "Leg 1 carry kept: $R/media/old.mp4: ")" "1|1" \
   "L17t: … each listed in the Leg log"
echo clip2 > "$C1/media/clip.mp4"; for i in 0 1 2 3 4 5 6 7 8 9; do echo n > "$C1/media/n$i.mp4"; done
for i in 1 2 3 4 5; do echo k > "$C1/media/k$i.mp4"; touch -t 202001010000 "$C1/media/k$i.mp4"; echo newer > "$R/media/k$i.mp4"; done
CWD="$C1/sub/l" leg land
ok "$rc|$(cat "$R/media/clip.mp4")|$(q 'len(d["lands"][0]["carried"])')|$(q 'len(d["lands"][0]["carryKept"])')" "0|clip2|11|6" \
   "L17t: a land after a re-render carries the file again"
ok "$(logn 'carried: ')|$(logn "Leg 1 carried: 11 files (media/clip.mp4, media/n0.mp4, .*, media/n8.mp4, … and 1 more) into $R\$")" "2|1" \
   "L17t: … and logs it again, past ten files as a count and the first ten"
ok "$(logn 'carry kept: ')|$(logn "Leg 1 carry kept: $R/media/k5.mp4: ")|$(logn "Leg 1 carry kept: 1 more file in $R: the primary's file is newer (1)\$")" \
   "7|1|1" "L17t: … past five files kept, one line for the rest"
CWD="$C1/sub/l" leg land
ok "$rc|$(q 'd["lands"][0]["carried"]')|$(logn 'carried: ')|$(logn 'carry kept: ')" "0|[]|2|7" \
   "L17t: a land with nothing new carries nothing and logs no kept line twice"
CWD="$C1/sub/l" leg close --outcome complete --cwd "$C1/sub/l" --reflection "$REFL"; ok "$rc" 0 "L17t: complete"
echo late > "$C1/media/late.mp4"; echo d > "$C1/media/d.mp4"; mkdir -p "$R/media/d.mp4"
CWD="$R" leg land --retire
ok "$rc|$(q '[(e["removed"], e["carried"]) for e in d["retired"]]')|$(cat "$R/media/late.mp4")|$(test -d "$C1" && echo y)" \
   "0|[(False, ['media/late.mp4'])]|late|y" "L17t: --retire carries a later file, and keeps the copy over one it cannot carry"
has "$(q 'd["retired"][0]["why"]')" "media/d.mp4 cannot be carried into $R" "L17t: … naming it"
rmdir "$R/media/d.mp4"; CWD="$R" leg land --retire
ok "$rc|$(q '[(e["removed"], e["branchDeleted"], e["carried"]) for e in d["retired"]]')|$(cat "$R/media/d.mp4")|$(cat "$R/media/clip.mp4")" \
   "0|[(True, True, ['media/d.mp4'])]|d|clip2" "L17t: … then carries it and removes the copy; the carried files stay in the primary"
unset CWD

# ---- L17f: interim (2) retired: the chain that takes its file turn second begins with the first's landed work ----
# (interim (1), L17e, too: L17f1's fresh begin fast-forwards in a1, which another chain landed, and claim b1 passes)
# fscen <name> [two] — A ($RO1) began first, a1 done on f.txt and its Leg closed stopped, not landed (with `two`, a
# second row a2 on g.txt still open); B ($RO2) writes f.txt too
fscen() {
  lscen "$1"
  if [ -n "${2:-}" ]; then mkro '' "a1~cc-r~$R~\`repo:$R//f.txt\`" "a2~cc-r~$R~\`repo:$R//g.txt\`"; mkt a2
  else mkro '' "a1~cc-r~$R~\`repo:$R//f.txt\`"; fi; mkt a1
  RO=$RO2; mkro '' "b1~cc-r~$R~\`repo:$R//f.txt\`"; mkt b1 'depends-on:' '  - "[[a1]]"'; RO=$RO1; mkcopies
  CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" work "$C1" a1 f.txt "a's f"
  CWD="$C1" leg close --outcome stopped --reason "out of time" --cwd "$C1"
}
fscen l17f1 two
RO=$RO2; snap; CWD="$C2" leg begin --cwd "$C2"
ok "$rc" 3 "L17f1: B is held while A's done a1 is unlanded on f.txt"
has "$err" "surface held: [[$RO1]] holds repo:$R//f.txt" "L17f1: … naming it"; same "L17f1: a held begin"
RO=$RO1; CWD="$C1" leg land; ok "$rc|$(lands)" "0|landed|None|None" "L17f1: A's closed Leg lands a1"
RO=$RO2; CWD="$C2" leg begin --cwd "$C2"
ok "$rc|$(q 'd["copies"][0]["fastForwarded"]')|$(q 'd["landFirst"]')|$(cat "$C2/f.txt")" "0|True|False|a's f" \
   "L17f1: then B's fresh begin fast-forwards, with A's f.txt in its copy"
CWD="$C2" leg claim --task b1; ok "$rc" 0 "L17f1: … and claims b1"
fscen l17f2; git -C "$R" checkout -qb w; wh=$(git -C "$R" rev-parse HEAD)
CWD="$C1" leg land
ok "$rc|$(lands)|$(git -C "$R" symbolic-ref --short HEAD)|$(git -C "$R" rev-parse HEAD)|$(git -C "$R" status --porcelain --untracked-files=no)" \
   "0|landed|None|None|w|$wh|" "L17f2: R on w, master checked out nowhere: A lands by update-ref, R untouched"
RO=$RO2; CWD="$C2" leg begin --cwd "$C2"
ok "$rc|$(q 'd["copies"][0]["fastForwarded"]')|$(cat "$C2/f.txt")" "0|True|a's f" "L17f2: B's begin fast-forwards to master though R is on w"
fscen l17f3; CWD="$C1" leg land
pcommit "$C2" THREAD.md closed "📝 docs(thread): close-out"
RO=$RO2; CWD="$C2" leg begin --cwd "$C2"
ok "$rc|$(q 'd["landFirst"]')|$(q 'd["copies"][0]["fastForwarded"]')" "0|True|False" "L17f3: a close-out on chain/B: begin cannot fast-forward, landFirst"
has "$(q 'd["warns"]')" "WARN: $C2: not fast-forwarded to master: chain/$RO2 has commits master lacks (run leg.py land before the first claim: it merges master in)" \
   "L17f3: … with the WARN"
CWD="$C2" leg land
ok "$rc|$(lands)|$(cat "$C2/f.txt")" "0|landed|None|None|a's f" "L17f3: land merges master in and lands the close-out"
ok "$(logn "Leg 1 land: close-outs on master in $R (")" 1 "L17f3: … logged as close-outs"
CWD="$C2" leg claim --task b1; ok "$rc" 0 "L17f3: … and b1 is claimed with A's work in the copy"
fscen l17f4
RO=$RO2; CWD="$C2" leg begin --cwd "$C2"
ok "$rc" 3 "L17f4: a1 as A's only row (A complete, not landed): B is still held"
RO=$RO1; CWD="$C1" leg land; RO=$RO2; CWD="$C2" leg begin --cwd "$C2"
ok "$rc|$(cat "$C2/f.txt")" "0|a's f" "L17f4: … and freed once A lands"
unset CWD

# ---- L17g: actual claims (ADR 0067 d4): an earlier chain's unlanded file stands a later chain's land ----
gscen l17g
ok "$(fm a1 leg_claims)" "[\"repo:$R//f.txt\"]" "L17g: done stamps leg_claims: f.txt only (no docs/reviews/, no bookkeeping)"
CWD="$C2" leg land
ok "$rc|$(lands)" "0|stood|[[$RO1]] holds repo:$R//f.txt unlanded and began first|True" \
   "L17g: B's land on f.txt stands: A began first and holds it unlanded (waits True)"
ok "$(master)|$(fm b1 leg_landed)" "$m0|<none>" "L17g: … nothing moved or stamped"
gscen l17g2 B
CWD="$C2" leg land
ok "$rc|$(lands)" "0|landed|None|None" "L17g: control: B began first: A never blocks it"
gscen l17g3; git -C "$R" merge -q --no-edit "chain/$RO1"
CWD="$C2" leg land
hasnt "$(lands)" "holds repo:" "L17g: control: a1 merged into master by hand (unstamped): git says landed, no claim stand"
gscen l17g4; RO=$RO1; subst "$T/a1.md" "leg_claims: [\"repo:$R//f.txt\"]" ""; RO=$RO2
CWD="$C2" leg land
ok "$rc|$(lands)" "0|landed|None|None" "L17g: control: a1 without leg_claims: (done before them) never blocks"

# ---- L17q: a land that stands on an earlier chain's claim still brings in what other chains landed ----
# X ($RO3) began first and holds f.txt unlanded; B's ($RO2) done b1 committed f.txt too, so B's land stands on X's
# claim; A ($RO1) has landed g.txt, and B's b2 depends on A's a1. B acts 16 minutes after X's done: within 15 minutes, X
# (earlier, between tasks) reads as about to land, and B's next would first wait for that land ((H), ADR 0067 d9: L18n).
lscen l17q; RO3=demox-rollout-2026-10-20; C3="$S/chains/r-$RO3"
mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1
RO=$RO2; mkro '' "b1~cc-r~$R~\`repo:$R//b1.txt\`" "b2~cc-r~$R~\`repo:$R//b2.txt\`"; mkt b1; mkt b2 'depends-on:' '  - "[[a1]]"'
RO=$RO3; mkro '' "x1~cc-r~$R~\`repo:$R//x1.txt\`"; mkt x1; CWD="$R" leg copies; mkcopies
RO=$RO3; CWD="$C3" leg begin --cwd "$C3"; ok "$rc" 0 "L17q: X's Leg begins first"
RO=$RO1; LNOW=2026-10-20T11:00+00:00 CWD="$C1" leg begin --cwd "$C1"
RO=$RO2; LNOW=2026-10-20T11:00+00:00 CWD="$C2" leg begin --cwd "$C2"; ok "$rc" 0 "L17q: … then A's and B's"
RO=$RO3; CWD="$C3" work "$C3" x1 f.txt "x's f"
RO=$RO2; CWD="$C2" work "$C2" b1 f.txt "b's f"; b1sha=$(git -C "$C2" rev-parse HEAD)
RO=$RO1; CWD="$C1" work "$C1" a1 g.txt "a's g"; CWD="$C1" leg land
ok "$rc|$(lands)" "0|landed|None|None" "L17q: A lands g.txt beside X's unlanded f.txt"; m0=$(master)
export LNOW=2026-10-20T10:16+00:00
RO=$RO2; CWD="$C2" leg claim --task b2
ok "$rc|$(q 'd["error"]')" "1|[[b2]] depends on [[a1]] (on master, not yet in $C2: run leg.py land, which brings master in): run leg.py land, then claim again; nothing written" \
   "L17q: B's b2 is refused: a1 is on master, not yet in \$C2"
CWD="$C2" leg land
ok "$rc|$(lands)" "0|stood|[[$RO3]] holds repo:$R//f.txt unlanded and began first|True" "L17q: B's land stands on X's claim on f.txt"
ok "$(cat "$C2/g.txt")|$(git -C "$C2" rev-parse HEAD^1)|$(git -C "$C2" rev-parse HEAD^2)|$(git -C "$C2" log -1 --format=%s)" \
   "a's g|$m0|$b1sha|🔀 land: merge chain/$RO2 into master" "L17q: … yet its merge brought A's landed g.txt into \$C2, kept on chain/B"
ok "$(q 'd["lands"][0]["head"]')|$(q 'd["lands"][0]["merged"]')|$(master)|$(fm b1 leg_landed)" "$(git -C "$C2" rev-parse HEAD)|$m0|$m0|<none>" \
   "L17q: … the stand names that merge, and master and b1 are unmoved"
CWD="$C2" leg claim --task b2; ok "$rc" 0 "L17q: … so the claim of b2 that land named passes"
unset LNOW
tcommit "$C2" b2 b2.txt "b2 work"; d=$(review "$C2" HEAD); CWD="$C2" leg done --task b2 --verify pass --review "$d" --cwd "$C2"
subst "$T/x1.md" "leg_claims: [\"repo:$R//f.txt\"]" ""   # X's claim gone (as in L17g4): only the kept merge is left
CWD="$C2" leg land
ok "$rc|$(lands)|$(q '[v["task"] for v in d["lands"][0]["verify"]]')" "0|verify|None|None|['b1']" \
   "L17q: once X's claim clears, the kept merge asks for b1's re-verify (b2 was cut after it)"
unset CWD

# ---- L17r: the fast-forward in P re-reads P's branch after the peer check ----
# rscen <name> — one copy chain A with a1 done, unlanded; $m0 master, $tip chain/A's tip
rscen() {
  lscen "$1"; mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1; CWD="$R" leg copies
  CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" work "$C1" a1 a1.txt "a1 work"; m0=$(master); tip=$(git -C "$C1" rev-parse HEAD)
}
# pland <python> — A's land, in-process from $C1, after <python> (m the module, R the primary) patches it
pland() {
  out=$(cd "$C1" && python3 - "$LEG" "$T/$RO.md" "$T" "$V" "$NOW" "$R" "$1" <<'PY2'
import importlib.util, json, os, subprocess, sys
leg, note, tasks, vault, now, R, patch = sys.argv[1:]
spec = importlib.util.spec_from_file_location("legmod", leg); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.rr, m.sc = m._load("reconcile_rollout", m.RR_SRC), m._load("serial_chains", m.SC_SRC)
args = m.parser().parse_args(["land", "--rollout", note, "--tasks-dir", tasks, "--vault", vault, "--now", now, "--session", "s1"])
exec(patch)
print(json.dumps(m.cmd_land(m.Ctx(args), args)))
PY2
); rc=$?
}
rscen l17r
pland '
real = m.peer_stand
def peer_stand(*a, **k):   # R switches to w while the peer check reads the notes
    subprocess.run(["git", "-C", R, "checkout", "-q", "-b", "w"], check=True)
    return real(*a, **k)
m.peer_stand = peer_stand'
ok "$rc|$(lands)" "0|stood|$R left master during the land (its HEAD is now refs/heads/w)|True" \
   "L17r: R switched to w after where was read: the land stands (waits True), never an ff of w"
ok "$(master)|$(git -C "$R" rev-parse w)|$(fm a1 leg_landed)|$(logn 'Leg 1 land: ')" "$m0|$m0|<none>|0" \
   "L17r: … master and w unmoved, nothing stamped, no land: line"
CWD="$C1" leg land
ok "$rc|$(lands)|$(master)|$(git -C "$R" rev-parse w)" "0|landed|None|None|$(git -C "$C1" rev-parse HEAD)|$m0" "L17r: control: the next land, R on w, lands by update-ref"
rscen l17r2
pland '
real, fired = m.git, []
def git(top, *a, **k):   # R switches to w2 between the re-read and the ff
    if not fired and "merge" in a and "--ff-only" in a and os.path.realpath(str(top)) == os.path.realpath(R):
        fired.append(1)
        real(R, "checkout", "-q", "-b", "w2")
    return real(top, *a, **k)
m.git = git'
hd=$(git -C "$C1" rev-parse HEAD)
ok "$rc|$(lands)|$(master)" "0|landed|None|None|$hd" \
   "L17r: an ff that moved w2, not master, is moved, never landed: the next try lands master by update-ref"
ok "$(logn "Leg 1 land: \[\[a1\]\] on master in $R (${hd:0:12})\$")|$(fm a1 leg_landed)" "1|$NOW" "L17r: … logged once, a1 stamped"
unset CWD

# ---- L17s: the ff in P runs only when <d> is strictly behind the chain branch, and the overlap first (p39-4) ----
# Each case patches A's land once, from a wrapped peer_stand (between step 4 and the re-read), as L17r does.
# s2: <d> moves on and an untracked file lands in R's way: moved first (re-run from step 4), never the overlap's stand
rscen l17s2; nohR
pland '
real, fired = m.peer_stand, []
def peer_stand(*a, **k):
    if not fired:
        fired.append(1)
        subprocess.run(["git", "-C", R, "commit", "-q", "--allow-empty", "-m", "peer moves master"], check=True)
        open(os.path.join(R, "a1.txt"), "w").write("peer a1\n")
    return real(*a, **k)
m.peer_stand = peer_stand'
ok "$rc|$(lands)" "0|verify|None|None" \
   "L17s2: master moved during the peer check: moved, then the next try asks for the re-verify, never the overlap's stand"
ok "$(git -C "$R" log -1 --format=%s master)|$(cat "$R/a1.txt")|$(ohR)|$(fm a1 leg_landed)" "peer moves master|peer a1|absent|<none>" \
   "L17s2: … master is the moved commit, a1.txt intact, R's ORIG_HEAD absent, nothing stamped"
rm -f "$R/a1.txt"; unset CWD
# s3: R's master is already the chain's tip at the re-read (moved there by hand): landed, and no no-op merge ran
rscen l17s3
pland '
real, fired = m.peer_stand, []
def peer_stand(*a, **k):
    if not fired:
        fired.append(1)
        br = "refs/heads/chain/" + os.path.basename(note)[:-3]
        subprocess.run(["git", "-C", R, "merge", "-q", "--ff-only", br], check=True)
        oh = subprocess.run(["git", "-C", R, "rev-parse", "--path-format=absolute", "--git-path", "ORIG_HEAD"],
                            capture_output=True, text=True).stdout.strip()
        if os.path.exists(oh):
            os.remove(oh)
    return real(*a, **k)
m.peer_stand = peer_stand'
ok "$rc|$(lands)|$(master)|$(ohR)" "0|landed|None|None|$(git -C "$C1" rev-parse HEAD)|absent" \
   "L17s3: master already at the chain's tip: landed with no merge run (R's ORIG_HEAD absent)"
unset CWD
# s4: the chain branch is moved back to master: d equals it, so moved with no merge, then the next try is current
rscen l17s4; nohR
pland '
real, fired = m.peer_stand, []
def peer_stand(*a, **k):
    if not fired:
        fired.append(1)
        br = "refs/heads/chain/" + os.path.basename(note)[:-3]
        subprocess.run(["git", "-C", R, "update-ref", br, "refs/heads/master"], check=True)
    return real(*a, **k)
m.peer_stand = peer_stand'
ok "$rc|$(lands)|$(master)|$(ohR)" "0|current|None|None|$m0|absent" \
   "L17s4: chain/<RO> moved to master: moved with no merge run, then current, R's ORIG_HEAD absent"
unset CWD
# s5: the chain branch is gone at the re-read, d unmoved: it stands, naming the branch, and no merge runs
rscen l17s5; nohR
pland '
real, fired = m.peer_stand, []
def peer_stand(*a, **k):
    if not fired:
        fired.append(1)
        br = "refs/heads/chain/" + os.path.basename(note)[:-3]
        subprocess.run(["git", "-C", R, "update-ref", "-d", br], check=True)
    return real(*a, **k)
m.peer_stand = peer_stand'
ok "$rc|$(lands)|$(master)|$(ohR)" "0|stood|cannot read refs/heads/chain/$RO in $R|False|$m0|absent" \
   "L17s5: chain/<RO> unreadable with master unmoved: it stands, naming it, no merge run"
unset CWD
# s6: the overlap mode cannot run: a WARN, and the merge goes on with git's own refusal as its only guard
rscen l17s6
pland 'm.LIVE_CHECKOUT_SH = m.Path("/nonexistent/live-checkout.sh")'
ok "$rc|$(lands)|$(master)" "0|landed|None|None|$(git -C "$C1" rev-parse HEAD)" "L17s6: live-checkout.sh overlap cannot run: the ff still lands"
has "$(q 'd["warns"]')" "WARN: $R: live-checkout.sh overlap exit 127: the fast-forward ran with git's own refusal as its only guard" \
   "L17s6: … with a WARN naming it"
unset CWD

# ---- L17h: the per-repo lock ----
lscen l17h; mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1; mkcopies
CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" work "$C1" a1 a1.txt "a1 work"; m0=$(master)
RL="$(git -C "$R" rev-parse --path-format=absolute --git-common-dir)/thread/chain-land.lock"
holdlock "$RL" "$TMP/rl1"; hp1=$hp
LEGENV=THREAD_LEG_LOCK_TIMEOUT=1 CWD="$C1" leg land
ok "$rc|$(lands)" "0|stood|another land held $RL past 1s|True" "L17h: a held chain-land.lock: exit 0, the copy stands naming it (waits True)"
ok "$(master)|$(fm a1 leg_landed)" "$m0|<none>" "L17h: … nothing moved"
holdlock "$THREAD_LEG_LOCK_DIR/$RO1.lock" "$TMP/rl2"; hp2=$hp
LEGENV=THREAD_LEG_LOCK_TIMEOUT=1 CWD="$C1" leg land; ok "$rc" 5 "L17h: a held rollout lock is still exit 5"
kill "$hp1" "$hp2"; wait "$hp1" "$hp2" 2>/dev/null
# (h2) two copies, R1's lock held: R1 stands, R2 lands; a row's stamp waits for every entry
cscen l17h2; R="$S/r"; crepo "$R" https://github.com/o/h2.git; R2="$S/r2"; crepo "$R2" https://github.com/o/h22.git
C="$S/chains/r-$RO"; C2="$S/chains/r2-$RO"
mkro '' "t1~cc-r~$R~\`repo:$R//a.txt\` \`repo:$R2//b.txt\`"; mkt t1
CWD="$R" leg copies; CWD="$C" leg begin --cwd "$C"; CWD="$C" work "$C" t1 c.txt "t1 work"
pcommit "$C2" THREAD.md closed "📝 docs(thread): close-out"; c2=$(git -C "$C2" rev-parse HEAD)
subst "$T/t1.md" "leg_head: [\"$C@" "leg_head: [\"$C2@$c2\", \"$C@"
RL2="$(git -C "$R" rev-parse --path-format=absolute --git-common-dir)/thread/chain-land.lock"
holdlock "$RL2" "$TMP/rl3"
LEGENV=THREAD_LEG_LOCK_TIMEOUT=1 CWD="$C" leg land
ok "$rc|$(lands)" "0|stood|another land held $RL2 past 1s|True;landed|None|None" "L17h2: R1 locked: R1 stands, R2 lands"
ok "$(git -C "$R2" rev-parse master)|$(git -C "$R2" rev-parse master^2)|$(fm t1 leg_landed)" "$(git -C "$C2" rev-parse HEAD)|$c2|<none>" \
   "L17h2: … t1's R2 entry is on master, yet its stamp waits for R1's"
kill "$hp"; wait "$hp" 2>/dev/null
CWD="$C" leg land
ok "$rc|$(lands)|$(fm t1 leg_landed)" "0|landed|None|None;current|None|None|$NOW" "L17h2: once free, R1 lands and t1 is stamped"
unset CWD

# ---- L17j: --red keeps the merge and moves nothing ----
# jscen <name> — A lands a1; B's b1 (cut before it) asks for its re-verify
jscen() {
  lscen "$1"; mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1
  RO=$RO2; mkro '' "b1~cc-r~$R~\`repo:$R//b1.txt\`" "b2~cc-r~$R~\`repo:$R//b2.txt\`"; mkt b1; mkt b2; RO=$RO1; mkcopies
  CWD="$C1" leg begin --cwd "$C1"; RO=$RO2; CWD="$C2" leg begin --cwd "$C2"; CWD="$C2" work "$C2" b1 b1.txt "b1 work"
  RO=$RO1; CWD="$C1" work "$C1" a1 a1.txt "a1 work"; CWD="$C1" leg land; m0=$(master); RO=$RO2
}
jscen l17j
CWD="$C2" leg land; ok "$(lands)" "verify|None|None" "L17j: B's land asks"; h=$(q 'd["lands"][0]["head"]')
snap; CWD="$C2" leg land --red "make test red"
ok "$rc|$(lands)|$(master)|$(git -C "$C2" rev-parse HEAD)" "0|stood|Verify red after a land merge: make test red|False|$m0|$h" \
   "L17j1: --red logs the stand, keeps the merge on chain/B and moves nothing"
ok "$(diff "$TMP/snap" "$T/$RO.md" | grep -c '^>')|$(logn "Leg 1 land stood: $R: Verify red after a land merge: make test red\$")" "1|1" \
   "L17j1: … one line written"
# (j2) the close-time land: B's Leg closed, its red files no fix (file-fix refuses a closed Leg), the next Leg asks again
jscen l17j2
CWD="$C2" leg close --outcome handoff --cwd "$C2"; ok "$rc" 0 "L17j2: B's Leg 1 closes with a handoff"
CWD="$C2" leg land; ok "$rc|$(lands)" "0|verify|None|None" "L17j2: the closed Leg's land asks for the re-verify"
h=$(q 'd["lands"][0]["head"]'); snap
CWD="$C2" leg land --red "x"
ok "$rc|$(diff "$TMP/snap" "$T/$RO.md" | grep '^>' | sed 's/^> //')" "0|- $NOW Leg 1 land stood: $R: Verify red after a land merge: x" \
   "L17j2: --red on a closed Leg writes only that stand line"
ok "$(master)|$(git -C "$C2" rev-parse HEAD)" "$m0|$h" "L17j2: … no ref moved"
CWD="$C2" leg file-fix --target b1 --cause outside --evidence x
ok "$rc" 1 "L17j2: file-fix on the closed Leg is exit 1"; has "$err" "no Leg has begun" "L17j2: … naming it"
SESS=s2 CWD="$C2" leg begin --cwd "$C2"
ok "$rc|$(q 'd["landFirst"]')" "0|True" "L17j2: the next Leg's begin prints landFirst"
has "$(q 'd["warns"]')" "WARN: $C2: chain/$RO2 has commits master lacks, not yet landed (run leg.py land before the first claim)" \
   "L17j2: … its copy holding master through the kept merge"
SESS=s2 CWD="$C2" leg land; ok "$rc|$(lands)" "0|verify|None|None" "L17j2: … and its land asks again (no verified tip recorded)"
unset CWD

# ---- L17m: a verified tip is recorded, so a stand after --verified asks nothing more ----
jscen l17m
CWD="$C2" leg land; h=$(q 'd["lands"][0]["head"]'); echo x > "$R/b1.txt"
CWD="$C2" leg land --verified "$h"
ok "$rc|$(lands)" "0|stood|the primary's uncommitted edit on b1.txt|False" "L17m: --verified, then the ff stands on a peer's file"
ok "$(logn "Leg 1 land verified: $R at $h\$")" 1 "L17m: … the verified tip logged"
rm "$R/b1.txt"; CWD="$C2" leg land
ok "$rc|$(lands)|$(master)" "0|landed|None|None|$h" "L17m: once the file is gone it lands with no ask"
CWD="$C2" work "$C2" b2 b2.txt "b2 work"; pcommit "$R" other.txt o "a peer moves master"
CWD="$C2" leg land; h2=$(q 'd["lands"][0]["head"]'); echo x > "$R/b2.txt"
CWD="$C2" leg land --verified "$h2"; ok "$(lands)" "stood|the primary's uncommitted edit on b2.txt|False" "L17m: control: a second round stands"
rm "$R/b2.txt"; pcommit "$R" other2.txt o "master moves again"
CWD="$C2" leg land; ok "$rc|$(lands)" "0|verify|None|None" "L17m: control: master moved after the verify: it asks again"
unset CWD

# ---- L17i: stands that run no git, the refusals, and the in-place peer ----
lscen l17i; mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`" "a2~cc-r~$R~\`repo:$R//a2.txt\`"; mkt a1; mkt a2; mkcopies
CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" leg claim --task a1
snap; CWD="$C1" leg land
ok "$rc|$(lands)" "0|stood|a row is in progress: a land never merges mid-task|False" "L17i: a row in progress stands every copy"
ok "$(diff "$TMP/snap" "$T/$RO.md" | grep -c '^>')" 1 "L17i: … logging only its stand"
tcommit "$C1" a1 a1.txt "a1 work"; d=$(review "$C1" HEAD); CWD="$C1" leg done --task a1 --verify pass --review "$d" --cwd "$C1"
m0=$(master); snap; CWD="$C1" leg land --dry-run
ok "$rc|$(q 'd["lands"][0]["state"]')|$(q 'd["lands"][0]["plan"]["unl"]')|$(q 'd["lands"][0]["plan"]["ff"]')|$(q 'd["dryRun"]')" \
   "0|plan|['a1']|merge --ff-only in $R|True" "L17i: --dry-run prints the plan"
ok "$(master)|$(fm a1 leg_landed)" "$m0|<none>" "L17i: … and moves nothing"; same "L17i: --dry-run"
SESS=s9 CWD="$C1" leg land; ok "$rc" 1 "L17i: another session's land is exit 1"
has "$err" "no Leg of this session: run leg.py begin first" "L17i: … naming it"
CWD="$C1" leg land --retire; ok "$rc" 1 "L17i: --retire on a live note is exit 1"
CWD="$C1" leg land --verified abc; ok "$rc|$out" "2|" "L17i: --verified needs a full sha (usage)"
CWD="$C1" leg land --red x --verified "$m0"; ok "$rc|$out" "2|" "L17i: --red with --verified is usage"
git -C "$R" checkout -q -b w; git -C "$R" worktree add -q "$S/mw" master
CWD="$C1" leg land
ok "$rc|$(lands)|$(master)" "0|stood|master is checked out in $S/mw|False|$m0" "L17i: master checked out in another worktree: it stands"
git -C "$R" worktree remove "$S/mw"; git -C "$R" checkout -q master
dscen l17i2; CWD="$R" leg land; ok "$rc" 1 "L17i: plain land on an archived note is exit 1"
has "$err" "only file-followup and land --retire write after Complete" "L17i: … naming land --retire"
cscen l17i3
R="$S/r"; mkdir -p "$R"; git -c init.defaultBranch=trunk init -q "$R"; echo a > "$R/a.txt"; git -C "$R" add -A; git -C "$R" commit -qm base
C="$S/chains/r-$RO"; mkro '' "t1~cc-r~$R~\`repo:$R//a.txt\`"; mkt t1
CWD="$R" leg copies; CWD="$C" leg begin --cwd "$C"; CWD="$C" work "$C" t1 t.txt "t1 work"
CWD="$C" leg land
ok "$rc|$(lands)" "0|stood|$R has no default branch resolved (origin/HEAD, main or master)|False" "L17i: no default branch: it stands"
unset CWD
# The in-place peer: IP ($RO3) works $R in place, beside copy chain A ($RO1). No begin opens a note with no
# chain_copies: any more (ADR 0075 d4), so IP's Legs and claims are hand-written (hlog, hclaim): a note an older Engine
# began, which land's step 7a still reads.
# pscen <name> — A's a1 done and landed, a close-out on chain/A, A closed stopped; IP's note (row ip1 on $R, from $R)
pscen() {
  lscen "$1"; RO3=demoip-rollout-2026-10-20
  mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1
  RO=$RO3; mkro '' "ip1~cc-r~$R~\`repo:$R//ip.txt\`"; mkt ip1; RO=$RO1
  CWD="$R" leg copies; CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" work "$C1" a1 a1.txt "a1 work"
  CWD="$C1" leg land; ok "$(lands)" "landed|None|None" "$1: a1 lands"
  pcommit "$C1" THREAD.md closed "📝 docs(thread): close-out"
  CWD="$C1" leg close --outcome stopped --reason "out of time" --cwd "$C1"
}
# closeout <name> — another close-out on chain/A
closeout() { pcommit "$C1" "THREAD-$1.md" "$1" "📝 docs(thread): close-out $1"; }
pscen l17p
RO=$RO3; hlog "Leg 1 began: leg-1 session s1 in cc-r from $R"
RO=$RO1; m0=$(master); rh=$(git -C "$R" rev-parse HEAD); ips=$(fm ip1 status)
CWD="$C1" leg land
ok "$rc|$(lands)" "0|stood|[[$RO3]] works $R in place (Leg 1 open): a land never moves a checked-out master under another chain's live work|True" \
   "L17i (p1): A's closed-Leg land stands while IP's Leg is open in \$R (waits True)"
ok "$(master)|$(git -C "$R" rev-parse HEAD)|$(git -C "$R" status --porcelain --untracked-files=no)|$(fm ip1 status)" "$m0|$rh||$ips" \
   "L17i (p1): … master, \$R's HEAD and tree and IP untouched"
ok "$(logn "Leg 1 land stood: $R: \[\[$RO3\]\] works $R in place (Leg 1 open)")" 1 "L17i (p1): … the stand logged"
RO=$RO3; hclaim ip1 1; hlog "Leg 1 closed: stopped: out of time"; RO=$RO1
CWD="$C1" leg land
ok "$rc|$(lands)" "0|stood|[[$RO3]] works $R in place ([[ip1]] in progress): a land never moves a checked-out master under another chain's live work|True" \
   "L17i (p2): IP closed with ip1 in progress: it still stands"
RO=$RO3; subst "$T/ip1.md" $'status: in_progress\nowner: leg-1' 'status: blocked'   # IP's Leg 2 took ip1, set it aside
hlog "Leg 2 began: leg-2 session s1 in cc-r from $R" "Leg 2 took [[ip1]] (inherited from Leg 1)" \
  "Leg 2 set aside [[ip1]] (blocked): set aside" "Leg 2 closed: chain stuck: 1 set aside"; RO=$RO1
CWD="$C1" leg land
ok "$rc|$(lands)|$(master)" "0|landed|None|None|$(git -C "$C1" rev-parse HEAD)" "L17i (p3): control: nothing of IP's is live: A lands"
R2="$S/r2"; crepo "$R2" https://github.com/o/p2.git; RO4=demoipb-rollout-2026-10-20
RO=$RO4; mkro '' "q1~cc-r~$R2~\`repo:$R2//q.txt\`"; mkt q1; hlog "Leg 1 began: leg-1 session s1 in cc-r from $R2"   # in place in $R2
RO=$RO1; closeout two; CWD="$C1" leg land
ok "$rc|$(lands)" "0|landed|None|None" "L17i (p3): control: a live chain in place in another repo: A lands"
RO5=demoipc-rollout-2026-10-20; RO=$RO5; mkro '' "r1~cc-r~$R~\`repo:$R//r.txt\`"; mkt r1
hlog "Leg 1 began: leg-1 session s1 in cc-r from $R"   # a third in-place chain, its Leg open in $R
git -C "$R" checkout -q -b w; RO=$RO1; closeout three; wh=$(git -C "$R" rev-parse HEAD)
CWD="$C1" leg land
ok "$rc|$(lands)|$(git -C "$R" symbolic-ref --short HEAD)|$(git -C "$R" rev-parse HEAD)|$(git -C "$R" status --porcelain --untracked-files=no)" \
   "0|landed|None|None|w|$wh|" "L17i (p3): control: \$R on w, master checked out nowhere: update-ref beside that open Leg, \$R untouched"
git -C "$R" checkout -q master
RO=$RO5; hlog "Leg 1 closed: stopped: out of time"
subst "$T/$RO5.md" "status: open" "status: dropped"   # its unlanded row in $R would hold a later chain's begin there (d4)
RO6=demoipd-rollout-2026-10-20; RO=$RO6; EXTRA_FM='chain_copies: []'$'\n' mkro '' "s1~cc-r~$R~\`repo:$R//s.txt\`"; mkt s1
CWD="$R" leg copies; C6="$S/chains/r-$RO6"; CWD="$C6" leg begin --cwd "$C6"; ok "$rc" 0 "L17i (p3): a copy chain opens a Leg"
RO=$RO1; closeout four; CWD="$C1" leg land
ok "$rc|$(lands)" "0|landed|None|None" "L17i (p3): control: a chain with chain_copies: is no peer: A lands"
unset CWD
# (p4) A complete and archived, IP's Leg open: --retire keeps both, then retires both once IP closes
lscen l17p4; RO3=demoip-rollout-2026-10-20
mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1; RO=$RO3; mkro '' "ip1~cc-r~$R~\`repo:$R//ip.txt\`"; mkt ip1; RO=$RO1
CWD="$R" leg copies; CWD="$C1" leg begin --cwd "$C1"; CWD="$C1" work "$C1" a1 a1.txt "a1 work"; CWD="$C1" leg land
CWD="$C1" leg close --outcome complete --cwd "$C1" --reflection "$REFL"; ok "$rc" 0 "L17i (p4): A completes"
RO=$RO3; hlog "Leg 1 began: leg-1 session s1 in cc-r from $R"; RO=$RO1; closeout one
CWD="$R" leg land --retire
ok "$rc|$(q '[(e["landed"], e["removed"], e["branchDeleted"]) for e in d["retired"]]')|$(test -d "$C1" && echo y)" "0|[(False, False, False)]|y" \
   "L17i (p4): --retire beside IP's open Leg keeps the copy and the branch"
has "$(cat "$T/$(q 'd["followup"]').md")" "once [[$RO3]]'s Leg closes, run" "L17i (p4): … its follow-on waits for IP's Leg"
RO=$RO3; hlog "Leg 1 closed: stopped: out of time"; RO=$RO1
CWD="$R" leg land --retire
ok "$rc|$(q '[(e["landed"], e["removed"], e["branchDeleted"]) for e in d["retired"]]')|$(test -d "$C1" && echo y || echo n)" "0|[(True, True, True)]|n" \
   "L17i (p4): once IP's Leg closes, the same --retire retires both"
unset CWD
# (p5) a peer whose Chain read raises stands only when its surfaces: name the primary (or read as any)
p5() {  # p5 <IP's extra surfaces line> — A's land, in-process, with Chain raising for IP's note
  RO=$RO3; EXTRA_FM="$1"$'\n' mkro '' "ip1~cc-r~$R~\`repo:$R//ip.txt\`"; RO=$RO1
  out=$(python3 - "$LEG" "$T/$RO1.md" "$T" "$V" "$NOW" "$RO3" <<'PY2'
import importlib.util, json, sys
leg, note, tasks, vault, now, bad = sys.argv[1:]
spec = importlib.util.spec_from_file_location("legmod", leg); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.rr, m.sc = m._load("reconcile_rollout", m.RR_SRC), m._load("serial_chains", m.SC_SRC)
args = m.parser().parse_args(["land", "--rollout", note, "--tasks-dir", tasks, "--vault", vault, "--now", now, "--session", "s1"])
real = m.Chain
class Chain(real):
    def __init__(self, ctx):
        if ctx.rollout.stem == bad:
            raise ValueError("planted")
        super().__init__(ctx)
m.Chain = Chain
print(json.dumps(m.cmd_land(m.Ctx(args), args)))
PY2
)
}
pscen l17p5; closeout five
p5 '  - "repo:'"$R"'"'
ok "$(lands)" "stood|[[$RO3]] could not be read (ValueError: planted) and may work $R in place: fix its note|False" \
   "L17i (p5): an unreadable peer whose surfaces: name \$R stands the land, waits False"
R2="$S/r2"; mkdir -p "$R2"; p5 '  - "repo:'"$R2"'"'
ok "$(lands)" "landed|None|None" "L17i (p5): … one whose surfaces: name only \$R2 lets it land"
has "$(q 'd["warns"]')" "WARN: [[$RO3]] could not be read (ValueError: planted)" "L17i (p5): … with a WARN"

# ---- L17o: Complete lands first, so the completion verify runs on the landed tip ----
lscen l17o; mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1
RO=$RO2; EXTRA_FM=$(printf '  - "repo:%s"\ncompletion_verifier: "true"' "$R")$'\n' mkro '' "b1~cc-r~$R~\`repo:$R//b1.txt\`"; mkt b1; RO=$RO1
mkcopies; CWD="$C1" leg begin --cwd "$C1"; RO=$RO2; CWD="$C2" leg begin --cwd "$C2"; CWD="$C2" work "$C2" b1 b1.txt "b1 work"
RO=$RO1; CWD="$C1" work "$C1" a1 a1.txt "a1 work"; CWD="$C1" leg land
RO=$RO2; CWD="$C2" leg next; ok "$(q 'd["action"]')" complete "L17o: B's next is complete"
CWD="$C2" leg land; ok "$(lands)" "verify|None|None" "L17o: Land first: B's land asks for b1's re-verify"
CWD="$C2" leg land --verified "$(q 'd["lands"][0]["head"]')"; ok "$(lands)" "landed|None|None" "L17o: … then lands"
CWD="$C2" rcv --run; ok "$rc|$(q 'd["result"]')" "0|green" "L17o: the completion verify runs green"
ok "$(master)" "$(git -C "$C2" rev-parse HEAD)" "L17o: … on the copy's HEAD, which is master"
CWD="$C2" leg close --outcome complete --cwd "$C2" --reflection "$REFL"; ok "$rc" 0 "L17o: complete"
has "$(cat "$T/Archive/Rollouts/$RO2.md")" "- Completion verify: green at $(master | cut -c1-12) (\`true\`)" \
   "L17o: … its Completion verify line names master's landed tip"
# (o2) a land that waits for an earlier chain closes the Leg stopped, never a halt; once that chain lands, it completes
lscen l17o2; printf '1\n2\n3\n4\n5\n' > "$R/f.txt"; git -C "$R" add f.txt; git -C "$R" commit -qm "f"
mkro '' "a1~cc-r~$R~\`repo:$R//a1.txt\`"; mkt a1; RO=$RO2; mkro '' "b1~cc-r~$R~\`repo:$R//b1.txt\`"; mkt b1; RO=$RO1
mkcopies; CWD="$C1" leg begin --cwd "$C1"; RO=$RO2; LNOW=2026-10-20T11:00+00:00 CWD="$C2" leg begin --cwd "$C2"; RO=$RO1
CWD="$C1" work "$C1" a1 f.txt $'A\n2\n3\n4\n5'
RO=$RO2; CWD="$C2" work "$C2" b1 f.txt $'1\n2\n3\n4\nB'
CWD="$C2" leg next; ok "$(q 'd["action"]')" complete "L17o2: B's rows are all done: next is complete"
CWD="$C2" leg land
ok "$rc|$(lands)" "0|stood|[[$RO1]] holds repo:$R//f.txt unlanded and began first|True" "L17o2: Land first waits on A (waits True)"
CWD="$C2" leg close --outcome stopped --reason "land waits: [[$RO1]] holds repo:$R//f.txt unlanded and began first" --cwd "$C2"
ok "$rc|$(fm "$RO2" status)|$(test -f "$T/$RO2.md" && echo live)" "0|open|live" "L17o2: … B closes stopped: the note stays live, not done"
RO=$RO1; CWD="$C1" leg land; ok "$(lands)" "landed|None|None" "L17o2: A lands"
RO=$RO2; CWD="$C2" leg begin --cwd "$C2"; ok "$rc|$(q 'd["next"]["action"]')" "0|complete" "L17o2: B's fresh Leg reads complete"
CWD="$C2" leg land; ok "$(lands)" "verify|None|None" "L17o2: … its land merges A's f.txt in and asks"
CWD="$C2" leg land --verified "$(q 'd["lands"][0]["head"]')"; ok "$(lands)|$(cat "$R/f.txt" | tr '\n' ' ')" "landed|None|None|A 2 3 4 B " \
   "L17o2: … then lands both edits"
CWD="$C2" leg close --outcome complete --cwd "$C2" --reflection "$REFL"; ok "$rc" 0 "L17o2: and Complete closes"
unset CWD

echo
if [ "$fail" -eq 0 ]; then echo "leg-land.test.sh: ALL PASS"; else echo "leg-land.test.sh: FAILED"; fi
exit "$fail"
