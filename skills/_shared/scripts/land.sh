#!/usr/bin/env bash
# land.sh — the one shared landing route (ADR 0028 as amended: queue and finish). It commits the handed
# close-out paths, then lands them by the repo's own rules, synchronously: no background process, no lock, no
# polling, no waiting for a merge. On a landable checkout of origin's default branch the commit is built in a
# detached scratch worktree, never on the checkout (ADR 0078 d3, below); every other route commits by pathspec
# on the current branch.
#
#   land.sh [--slug <s>] [-F <msgfile>] [--commit-only] [--] <repo> [<path>…]
#   land.sh --origin-slug <repo>      prints <owner>/<name> for a GitHub origin, else exit 4, stdout empty
#   land.sh --route [--] <repo>       the route a landing would take, read-only (below)
#   land.sh --decision-record [--] <rel>…   whether a branch's changed paths are only decision records (below)
#
# <repo> is any path inside the repo, a directory `git rm -f` just removed included: it resolves through
# its nearest existing ancestor. Each <path> must be THREAD.md, */THREAD.md, or a file directly under
# docs/handoffs/ or */docs/handoffs/, inside the repo, or a consumed review doc: a file directly under the
# repo's docs/reviews/, tracked in HEAD, whose front matter says `status: consumed` (on disk, or in HEAD when
# it is gone from disk). A review doc only ever lands as its deletion: land.sh removes it (`git rm -f`, so an
# uncommitted consumed mark is fine) and commits the removal. With no -F the message is
# `📝 docs(thread): close-out`.
#
# stdout is exactly one line, printed by the parent process after the body exits:
#   landed · queued <url> · queued: needs merge <url> · not landed: <reason> · stuck: <reason>
# Exit 0 for all but stuck (1). A usage error exits 2 with stdout empty.
# stderr carries `land: …` lines: `land: commit <sha40>` (this run's commit, final SHA after any rebase)
# or `land: nothing committed`, `land: carried <N> earlier close-out commit(s)`, `land: nothing to land`,
# `land: dropped <rel> (…)`, `land: ff refused: …`, `land: 3-way conflict …`, `land: kept <rel> …` (`land: kept <rel> as
# the close-out's copy (the checkout waits on the Green tip)` among them), `land: skipped the Green tip read: deadline`,
# `land: not fast-forwarded: no move: <why> (never origin's tip)`, `land: not moved to <N12>: the checkout waits on the
# Green tip`, a `green-tip: WARN: …` line,
# `land: label failed: …`, `land: update-branch failed: …`, the own branch's `land: queue marker …` and `land: queue
# withdrawn (…)`,
# `land: skipped <step>: deadline`, `land: held the primary checkout at <sha>, …: <why>`, and git's or gh's
# own diagnostics.
#
# Route (landing-register.py decides may-push; the repo's branch protection decides how):
#   commit-only · swept by the daily sweep · listed on the landing register · no GitHub origin · a
#   checkout not on origin's default branch  →  commit only, `not landed: <reason>`, no network call
#   (a non-default checkout may need one ls-remote to learn the default when origin/HEAD is unset).
#   Unprotected default branch → push it (a diverged origin: one rebase in a scratch worktree, then the
#   branch moves by a two-tree read-tree, which keeps non-overlapping local changes exactly).
#   The Green tip (ADR 0084 d1, p54-6): a live checkout (a main checkout not named `*-rollout`) of a repo that publishes
#   one runs from it and never past it. S4's green_read asks skills/_shared/scripts/green-tip.py for the target: S4
#   fast-forwards to the Green tip (origin's tip for every other repo or checkout, as ever), and on a hold not at all
#   (`land: not fast-forwarded: no move: …`); S11 never follows its own push there (`land: not moved to <N12>: the
#   checkout waits on the Green tip`); O9 refuses to take origin/<d> commits past the Green tip into such a checkout.
#   The primary checkout (the checkout this plugin runs from, live) never moves while a rollout with no
#   Engine snapshot runs on it (ADR 0031, narrowed by ADR 0043: a snapshotted rollout never runs on it): S4
#   skips its fast-forward, and a diverged unprotected origin gets the rebased tip pushed without moving the
#   branch. A protected landing is unaffected: its PR merges on GitHub.
#   Protected → push the close-out commit unchanged to close/<cdate>-<slug>-<sha12>, open the PR over REST,
#   label it `landing`, queue `gh pr merge --auto --merge`, and update-branch once when origin/<d> moved on.
#   The scratch commit (ADR 0078 d3): on a landable default branch, S5 stages the handed paths into a throwaway
#   index and builds the commit in a detached scratch worktree, hooks off. The checkout's HEAD and index are not
#   written while the commit is built or pushed. The commit sits on origin/<d>'s tip, the handed edits (HEAD to
#   work tree) applied as a 3-way diff, so a checkout behind origin never drops lines other sessions landed. A
#   conflict there, or a commit already stranded on the checkout (HEAD not an ancestor of origin/<d>), puts it on
#   HEAD instead: the stranded commits are carried under it, and a conflicting PR is brought current on GitHub
#   (ADR 0078 d2). The commit is reported (`land: commit <sha>`) only once it is on origin's default branch or in an
#   open PR; a stuck result before then, or `not landed: no push access`, is `land: nothing committed`, the paths left
#   as they were (a close-out reads each as `not versioned`). A pending class on what may be the default branch
#   commits nothing at all. Once the commit is on origin, settle_handed leaves the checkout free to
#   fast-forward: a THREAD.md whose copy has not changed since goes back to HEAD's (a staged copy of it unstaged,
#   the one write to the index, since a staged THREAD.md would refuse the fast-forward), because many sessions land in
#   that file and origin's copy will rarely equal this one; in a checkout that waits on the Green tip it instead holds
#   the close-out commit's copy (origin/<d>'s when origin already held the edit), since that checkout does not follow
#   the close-out, and live-checkout.sh's lc_landed lets a later fast-forward replace it once origin's default branch
#   holds it; a consumed review doc is removed from disk; every other
#   handed path stays as handed, a doc for its reader and a deletion gone, and the fast-forward lets it through once
#   origin's copy equals it, or at any time for a handoff doc origin holds (live-checkout.sh's lc_same and lc_doc). A
#   handoff doc HEAD lacks that origin's default branch or a close/ tip already holds is kept out of the commit (`land:
#   kept <rel> (its landing has not reached this checkout)`), since a second landing would add the same new file twice.
#   Unprotected, the checkout then moves to the pushed tip
#   unless it is held; a refused move is a stderr note, since the commit is already on origin.
#   route_class is the local half (swept, then the register), shared by S2 and O2, so a landing, route mode (which
#   runs S2) and the own branch never drift.
#
# The live target is skills/_shared/scripts/green-tip.py's (green_read, its CLI under bounded). The live checkout is
# skills/_shared/scripts/live-checkout.sh, the one primitive self-rollout-check.sh and primary-refresh.py share, sourced just before S1 and O1 (a source that fails or stops partway is `stuck: cannot load
# <path>`, never an undefined check read as clear; --origin-slug never loads it). S1 and O1 refuse a half-applied
# operation, `stuck: half-applied operation (<m>)`, <m> one of rebase-merge, rebase-apply, MERGE_HEAD, CHERRY_PICK_HEAD,
# REVERT_HEAD, BISECT_LOG or sequencer (a multi-pick whose stopped pick was committed by hand), and set its ssh rule
# (BatchMode unless the operator set an ssh command, read from <repo>'s own config; never a prompt). S4 and O4 fetch one
# branch each with it, under `bounded`. S4's and O9's fast-forwards (lc_ff, each run only when HEAD is strictly behind
# its target) check the overlap first: a dirty or untracked path the target's commits would overwrite is `land: ff
# refused: local changes overlap origin/<d> (<paths>)` (`… overlap the Green tip <g12> (<paths>)` when S4's target is
# one) at S4 and `stuck: ff refused: local changes overlap origin/<B> (<paths>)` at O9, with no merge run and ORIG_HEAD
# untouched; any other refusal is `… ff refused: <git's reason, on one line>`. O9 first refuses, in a live checkout of a
# repo that publishes a Green tip, an origin/<B> whose origin/<d> merge-bases HEAD lacks reach past it: `stuck:
# origin/<B> carries origin/<d> commits past the Green tip (<m12>, not at <g12>): the checkout runs live; land <B> from
# a worktree (ADR 0084)`, or on a hold `stuck: no move: <why>: the checkout runs live; land <B> from a worktree (ADR
# 0084)`.
#
# Route mode (`--route`, read-only; leg.py's Complete, execute legs.md; self-rollout-check.sh --refresh-in-place,
# whose diverged-twin remedy follows the twin's route, ADR 0042) runs S1 with no paths through S3 exactly as
# a landing does and returns before S4: nothing is fetched, committed or pushed (the one bounded ls-remote S3 makes
# when origin/HEAD is unset aside). It prints one line: `landable <d>` (exit 0) when a landing would push to <d>,
# `not landed: <reason>` (exit 0) for a deferred class, with the very reason a landing prints, or `stuck: <reason>`
# (exit 1) for a pending class or an S1 stop (a detached HEAD, a half-applied operation, not a work tree). Any other
# flag, or a path, with it is a usage error (exit 2, stdout empty). It is opt-in and read only after S3, so every
# other route is unchanged.
#
# Decision-record mode (`--decision-record [--] <rel>…`, read-only; ADR 0065 d9): the path test --fixed-at-budget puts
# to a marked round (below), for a caller to ask rather than restate (close's § The stop rule, fresh-review). <rel>… is
# every path a branch changes, repo-relative. A decision record is an ADR (`*.md` directly under a docs/adr/), a design
# note (`*.md` directly under a docs/design/ or docs/superpowers/specs/) or a glossary (a file named CONTEXT.md or
# CONTEXT-MAP.md), under any parent but a tests/ or fixtures/ one (decision_record). docs/reviews/ and the top-level
# close-out paths (closeout_top) ride beside one. It prints one line: `decision-record` (exit 0) when every path is one
# or rides and at least one is a record, else `not decision-record: <the first other path, or: no decision record>`
# (exit 1). No path, or a flag before `--`, is a usage error (exit 2, stdout empty). It reads no repo and makes no
# network call. Feed it `git diff --name-only -z --no-renames origin/<d>...HEAD`, through `xargs -0`: without
# --no-renames a code file renamed into docs/adr/ shows only its new path, and would pass.
#
# Own-branch mode (ADR 0028 §§ 1–3, 5; close's § Land the own branch) lands the session's own branch <B>:
#
#   land.sh --own-branch --branch <B> [--queue --reviewed <sha> [--fixed-at-budget] | --hold -F <diagnosis>] [--] <repo>
#
# It never commits, never forces, never rebases and never deletes <B>; <B> moves only forward (a fast-forward
# to origin/<B>, or a merge commit over update-branch's merges, made in a scratch worktree). One call:
# preflight (the checkout must be on <B>) · route (S2) · <B> is not the default · fetch origin/<d> and
# origin/<B> (`land: base <sha>`, `land: head <sha>`) · --queue and --hold only: record the review rounds
# (below) · push.default upstream|tracking is stuck · nothing ahead is `landed` · push access · the newest
# same-repo PR headed <B> (another author's: not landed; closed unmerged: stuck; merged with HEAD in its
# head: landed) · auto-merge switched off on every call but --queue, and a live queue marker withdrawn (below) ·
# --queue only: every commit after
# --reviewed touches docs/reviews/ alone, or with --fixed-at-budget carries its reproduction, and every merge after it
# resolves nothing by hand (below) · push <B>
# to itself · open and label the `landing` PR · then the action:
#   plain    point <B>'s upstream at origin/<d> (the review base), print `land: upstream origin/<d> (was …)`
#            and the tree line, `land: tree dirty: <paths>` or `land: digest <diff6>` (fresh-review's
#            Step 1 digest, byte for byte); result `pr open <url>`
#   --hold   comment `Landing held (ADR 0028 § 3)` plus the diagnosis; result `held <url>`
#   --queue  read protection, then ONE snapshot of check-runs and status on R (--reviewed) and HEAD. A
#            `failure` on either (HEAD's own pass for that name supersedes R's, and when a fix follows R under
#            --fixed-at-budget so does HEAD's run of it still pending) is `ci failed: <name>
#            (failure: <title>) <url>` and no merge. The merge decision reads HEAD alone: pending, infra
#            (cancelled, timed_out, startup_failure, action_required, stale, status error), green, or none.
#            No checks on HEAD is pending when CI exists (a workflow file in HEAD, or checks on origin/<d>'s
#            tip), and green only when there is no CI at all. Protected: auto-merge (`queued <url>`), or a
#            direct merge when that is refused and HEAD is green (`landed`), else `queued: needs merge`;
#            update-branch once when queued and behind. Unprotected: pending or infra is `queued: needs
#            merge` with no merge call; green is a direct merge, `landed`.
# The queue marker (ADR 0078 d2): a --queue that ends `queued: needs merge <url>` (any of its three exits) leaves the
# comment `Landing queued (ADR 0078 d2): <HEAD sha>` on the PR (`land: queue marker <sha>`), bound to that head: the
# landing carrier (land-carrier.py) follows it through GitHub's update-branch and its own conflict merges and merges
# it once green and clean. Optional: a failed post is `land: queue marker failed: <why>`, the result unchanged, and
# the PR stays unqueued. Every plain and --hold call on an open PR then reads the comments, right after the
# auto-merge switch-off and so before anything is pushed (`land-carrier.py marker`, the grammar's one copy), and a
# live marker for any head is withdrawn, `Landing withdrawn (ADR 0078 d2): <S>` (`land: queue withdrawn (<S>)`).
# Fail closed: a failed read, a missing or failing land-carrier.py, or a failed post is `stuck: queue withdrawal
# failed: <why>`, exit 1, nothing pushed. --hold's own comment stays optional.
# --fixed-at-budget (fresh-review § Rounds — The budget, ADR 0001; thread-skill ADR 0065): R is the head of the chain's
# third and last code round, and a blocking finding still open there is fixed until its reproduction passes, with no
# further review. So a code commit after R is accepted when its message carries a `Fixes-finding: #<n>[, #<m>…]`
# trailer (any case) and every id it names is a `blocking` row of that round's `## Confirm` table (budget_ids: the
# row's first cell and its last, nothing in between), and it adds or modifies a path: a commit that only deletes fixes
# nothing. Close's own close-out paths at the top level only (closeout_top: the top-level THREAD.md, a file directly
# under the top-level docs/handoffs/) ride like docs/reviews/; a nested THREAD.md or handoff doc is code, and fails
# closed. The round's doc is every review doc a commit in R..HEAD (^origin/<d>, full history) touched whose latest
# version there (its last before close's deletion commit) says `mode: code`, `round:` 3 or more and a `head:` R starts
# with (each value read by FM_AWK, quotes and a comment stripped), their rows together (a lost round's doc and its
# re-dispatch's); none is `stuck: --fixed-at-budget: no round-3 code review doc for <R7> on <B>`. A code commit
# outside the rule is `stuck: commits after <R7> name no blocking finding of the budget round (Fixes-finding: #<n>):
# <subjects>`, and with none of those, one whose trailer names blocking rows but which only deletes is `stuck: commits
# after <R7> only delete paths, which fixes no blocking finding: <subjects>`. Accepted fixes print `land: fixed at the
# budget: <N> commit(s) after <R7> (<doc>…)`. With no code commit after R the flag still lets close's own close-out
# commits ride after R, and changes nothing else.
# A decision record's round (ADR 0065 d9): a doc that also says `chain: decision-record` is the budget round's at any
# `round:` 1 or more, while every path <B> changes against origin/<d> passes Decision-record mode's test, read here on
# the real diff. Everything above then holds for it: each correction's trailer, the path it adds or modifies, and the
# merges after R. When the test fails and no other doc qualifies, the commits after R are unreviewed: `stuck: unreviewed
# commits after <R7>: <subjects> (chain: decision-record, but <B> changes <that path, or: no decision record>)`.
# Merges after R, with the flag or without: each is read by hand-merges.py beside this script (git 2.38+), the paths
# git's automatic merge of its two parents conflicts on plus those the merge's tree differs on: none for a clean
# automatic merge, and every path a resolution made by hand touched (one side taken, an edit, an evil edit, a binary
# kept as ours, a modify/delete left in the tree; `--remerge-diff` shows neither of the last two). One naming a path
# outside docs/reviews/ (and, under the flag, outside closeout_top) is `stuck: merges after <R7> resolve code no round
# reviewed: <subjects>`, read after the commit rules above (without the flag, after `stuck: unreviewed commits after
# <R7>: <subjects>`); a merge it cannot read (an octopus, git before 2.38, an object missing) is `stuck: cannot read
# merge <m7>: <its hand-merges: line>`.
# Every own-branch result but usage errors, preflight errors and the plain call's `pr open` ends by pointing
# <B>'s upstream back at origin/<B> (`land: upstream origin/<B> (was origin/<d>)`), when it is at origin/<d>.
# The review rounds (ADR 0058 d5): every --queue and --hold that gets past preflight, never a plain call, runs
# fresh-review's recorder once, from own_finish at the end of the call, whatever its result (a stuck fetch, a
# deadline, a merge), so each review doc on <B> is recorded in reviews.jsonl: `python3 <rr> --repo <top> --base
# refs/remotes/origin/<d> --branch-docs` (the full ref, so a local branch named origin/<d> never wins), <rr>
# being $THREAD_REVIEW_ROUND, else ~/.agents/skills/fresh-review/scripts/review-round.py. It is local work, so
# it runs outside `bounded` and the deadline, under its own LAND_RECORD_TIMEOUT (seconds, default 60). It is
# skipped, with a stderr line, when there is nothing to record against: `land: review rounds not recorded (no
# default branch)`, `(on <d>, the default branch)`, `(no origin/<d>)`, `land: review rounds: none on <B>` (no
# commit in origin/<d>..HEAD touches docs/reviews/; the recorder's own re-scan of recorded docs is its own),
# or `(no recorder at <rr>)`. Its stdout and stderr go to land.sh's stderr, then `land: recorded review
# rounds`, `land: review rounds not all recorded (<its first review-round: warning: line>)` when it exited 0
# with a warning, or `land: review rounds not recorded (<why>)`: timed out, or recorder exit <rc>. It never
# changes the result line or exit code.
# Results: pr open <url> · held <url> · queued <url> · queued: needs merge <url> (with its queue marker) · ci
# failed: … · landed · not landed: <reason> · stuck: <reason> (`stuck: queue withdrawal failed: <why>` among them).
# Exit 0 but stuck (1) and usage (2).
#
# Every network call runs under `bounded` (LAND_TIMEOUT seconds each, default 30; LAND_DEADLINE seconds
# overall, default 450), a wrapper over live-checkout.sh's lc_bounded (p39-16): each call runs in its own process
# group, killed at its budget and after a normal exit, and a TERM, INT or HUP to land.sh's group kills that group
# too, then stops land.sh with 143, 130 or 129 (lc_bounded dies of the signal, so a Ctrl-C never lets land.sh go on
# to its next call), so no call is ever orphaned unbounded. The Green tip read (green_read) runs under it
# too, inside LAND_DEADLINE: its own budget gb = min(60, what is left - 10), skipped under 1 s, under an outer bound
# of gb + 5, so it costs at most 65 s of the 450. The review-round recorder runs after them, under lc_bounded and
# LAND_RECORD_TIMEOUT alone: 450 + 60
# leaves close's 600 s Bash timeout 90 s for the local work. The body runs in a subshell whose fd 1 is
# stderr, so no child — a hook that daemonizes, git's own maintenance — can ever hold the caller's stdout;
# git's auto-gc and auto-maintenance are switched off for every git call here. bash 3.2-compatible (macOS);
# deliberately no `set -u`/`set -e`: every rc is checked, and every array expansion is guarded.
set -o pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)

# ---- environment -----------------------------------------------------------------------------------------
# A caller's GIT_DIR, GIT_WORK_TREE & co. (a git hook exports them) would override -C. Unset git's own list
# of repo-local vars, except the two config channels, which cannot move the repo.
for v in $(git rev-parse --local-env-vars 2>/dev/null); do
  case $v in GIT_CONFIG_COUNT|GIT_CONFIG_PARAMETERS) ;; *) unset "$v" ;; esac
done
# gc guard: no git call here may start a detached `gc --auto` / `maintenance run --auto` that outlives the
# run. Appended after any caller-set keys, which keep applying.
land_cfg_n=${GIT_CONFIG_COUNT:-0}
[[ $land_cfg_n =~ ^[0-9]+$ ]] || land_cfg_n=0
land_cfg_n=$((10#$land_cfg_n))
export "GIT_CONFIG_KEY_$land_cfg_n=gc.auto" "GIT_CONFIG_VALUE_$land_cfg_n=0"
land_cfg_n=$((land_cfg_n + 1))
export "GIT_CONFIG_KEY_$land_cfg_n=maintenance.auto" "GIT_CONFIG_VALUE_$land_cfg_n=false"
export GIT_CONFIG_COUNT=$((land_cfg_n + 1))
export LC_ALL=C GIT_TERMINAL_PROMPT=0 GH_PROMPT_DISABLED=1 GCM_INTERACTIVE=never

# ---- bounded: one network call, killed with its whole process group at the budget ----------------------
# A wrapper over live-checkout.sh's lc_bounded (p39-16), keeping the deadline: the deadline check and the budget
# are one read of SECONDS. 124: the deadline passed, nothing ran. 142: the call timed out. lc_bounded runs the
# argv directly (no shell, stdin from /dev/null) in its own process group, and kills that group at the budget and
# after a normal exit, so a leftover descendant cannot hold a pipe open. A TERM, INT or HUP to land.sh's group
# kills that group too, then lc_bounded dies of that signal and land.sh stops with 143, 130 or 129, so a signal
# never orphans a call, nor lets land.sh run its next step (bash goes on past a child that exits 130 after an INT,
# and stops only when the child died of it). bounded is defined
# here but usable only once live-checkout.sh is sourced (main's S1, own_main's O1); every call comes after that,
# and one before it would read as rc 127 (lc_bounded undefined), a classified failure, never a hang.
bounded() {
  local rem=$((LAND_DEADLINE - SECONDS)) t=$LAND_TIMEOUT
  [ "$rem" -lt 1 ] && return 124          # deadline: nothing run
  [ "$rem" -lt "$t" ] && t=$rem
  lc_bounded "$t" "$@"
}

# net_rc <rc> <step> required|optional <errfile> [git] — classify a bounded call's rc. 0 ok; 124 the
# deadline (an optional step prints its skip note); 1 a failure, with NET_ERR its first line (`timed out`
# on 142), or with `git` its git_line.
net_rc() {
  local rc=$1 step=$2 kind=$3 ef=$4 pick=first_line
  [ "${5:-}" = git ] && pick=git_line
  NET_ERR=
  [ "$rc" = 0 ] && return 0
  if [ "$rc" = 124 ]; then
    NET_ERR="deadline passed before $step"
    [ "$kind" = optional ] && echo "land: skipped $step: deadline"
    return 124
  fi
  [ -n "$ef" ] && [ -s "$ef" ] && cat "$ef"
  if [ "$rc" = 142 ]; then NET_ERR="timed out"; else NET_ERR=$($pick "$ef"); [ -n "$NET_ERR" ] || NET_ERR="rc $rc"; fi
  return 1
}

first_line() { [ -f "$1" ] && sed -n '/[^[:space:]]/{s/^[[:space:]]*//;p;q;}' "$1" | cut -c1-200; }

# git_line <errfile>: the line of a git network call's stderr that says why — the first ` ! [<status>]`
# ref line, `remote: error…` or `error:` line, trimmed (git pads sideband lines) and squeezed — else
# first_line. A push's first line is its `To <url>` header, and a transport failure's own first line
# beats git's generic `fatal:`.
git_line() {
  local l
  [ -f "$1" ] || return 0
  l=$(grep -m 1 -E '^ ! \[|^remote: error|^error:' "$1" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/[[:space:]][[:space:]]*/ /g' | cut -c1-200)
  [ -n "$l" ] && { printf '%s\n' "$l"; return 0; }
  first_line "$1"
}

result() { printf '%s\n' "$1" > "$LAND_RES"; }

usage() { echo "land: usage: land.sh [--slug <s>] [-F <msgfile>] [--commit-only] [--] <repo> [<path>…] | land.sh --origin-slug <repo> | land.sh --route [--] <repo> | land.sh --decision-record [--] <rel>… | land.sh --own-branch --branch <B> [--queue --reviewed <sha> [--fixed-at-budget] | --hold -F <diagnosis>] [--] <repo>"; exit 2; }

# phys <path>: PHYS_ANC is the nearest existing directory, physical; PHYS_TAIL the missing rest ('' or
# /a/b). PHYS is both joined. A `.` or `..` in the missing tail cannot be resolved, so it fails.
phys() {
  local p=$1 tail=
  case $p in /*) ;; *) p="$PWD/$p" ;; esac
  while [ "${#p}" -gt 1 ] && [ "${p%/}" != "$p" ]; do p=${p%/}; done
  if [ ! -d "$p" ]; then tail="/${p##*/}"; p=${p%/*}; [ -n "$p" ] || p=/; fi
  while [ ! -d "$p" ]; do tail="/${p##*/}$tail"; p=${p%/*}; [ -n "$p" ] || p=/; done
  PHYS_ANC=$(cd "$p" 2>/dev/null && pwd -P) || return 1
  [ "$PHYS_ANC" = / ] && PHYS_ANC=
  PHYS_TAIL=$tail
  PHYS="$PHYS_ANC$tail"
  [ -n "$PHYS_ANC" ] || PHYS_ANC=/
  case "$tail/" in */./*|*/../*|*//*) return 2 ;; esac
  return 0
}

# origin_slug <url> → <owner>/<name> for the three GitHub URL forms landing-register.py accepts.
origin_slug() {
  local u=$1 rest
  case $u in
    https://github.com/*) rest=${u#https://github.com/} ;;
    git@github.com:*) rest=${u#git@github.com:} ;;
    ssh://git@github.com/*) rest=${u#ssh://git@github.com/} ;;
    *) return 1 ;;
  esac
  rest=${rest%/}; rest=${rest%.git}
  [[ $rest =~ ^[A-Za-z0-9][A-Za-z0-9._-]*/[A-Za-z0-9._-]+$ ]] || return 1
  case ${rest#*/} in *[!.]*) ;; *) return 1 ;; esac
  printf '%s\n' "$rest"
}

# closeout_shaped <rel>: THREAD.md, */THREAD.md, or a file directly under (*/)docs/handoffs/.
closeout_shaped() {
  local r=$1 f=
  case $r in
    THREAD.md|*/THREAD.md) return 0 ;;
    docs/handoffs/*) f=${r#docs/handoffs/} ;;
    */docs/handoffs/*) f=${r##*/docs/handoffs/} ;;
    *) return 1 ;;
  esac
  [ -n "$f" ] || return 1
  case $f in */*) return 1 ;; esac
  return 0
}

# closeout_top <rel>: a top-level THREAD.md, or a file directly under the top-level docs/handoffs/: the close-out paths
# O10 lets ride after the reviewed commit under --fixed-at-budget. A nested one (src/THREAD.md, a seat's
# <home>/docs/handoffs/) is code there, which rides only by a Fixes-finding: trailer, so it fails closed.
closeout_top() {
  case $1 in
    THREAD.md) return 0 ;;
    docs/handoffs/?*) case ${1#docs/handoffs/} in */*) return 1 ;; esac; return 0 ;;
  esac
  return 1
}

# decision_record <rel>: the one test of what a decision record is (the header's Decision-record mode): an ADR, a design
# note or a glossary, never under a tests/ or fixtures/ directory. The list is closed: an unlisted home is no record.
decision_record() {
  local f=${1##*/} dir
  case /$1 in */tests/*|*/fixtures/*) return 1 ;; esac
  case $f in CONTEXT.md|CONTEXT-MAP.md) return 0 ;; ?*.md) ;; *) return 1 ;; esac
  dir=/$1; dir=${dir%/*}
  case $dir in */docs/adr|*/docs/design|*/docs/superpowers/specs) return 0 ;; esac
  return 1
}

# decision_only: stdin's NUL-separated paths hold a decision record, and nothing else but docs/reviews/ and closeout_top
# paths, which ride. On a miss DR_BAD is the first other path, or empty when there is no record. Give it stdin by a
# redirection, never a pipe: a pipe's subshell would lose DR_BAD.
decision_only() {
  local f any=
  DR_BAD=
  while IFS= read -r -d '' f; do
    case $f in docs/reviews/*) continue ;; esac
    closeout_top "$f" && continue
    decision_record "$f" || { DR_BAD=$f; return 1; }
    any=1
  done
  [ -n "$any" ]
}

# FM_AWK: the one front-matter reader of consumed() and budget_ids, an awk function. fm_kv(<line>) sets FM_K to the
# text before the line's first `:` and FM_V to the rest, with its leading blanks, a ` # comment`, trailing blanks and
# one pair of matching quotes stripped. Run it with `-v sq="'"`.
FM_AWK='function fm_kv(l,   q, n) {
  FM_K = l; sub(/:.*/, "", FM_K); FM_V = l; sub(/^[^:]*:[ \t]*/, "", FM_V)
  sub(/[ \t]+#.*$/, "", FM_V); sub(/[ \t]+$/, "", FM_V)
  n = length(FM_V); q = substr(FM_V, 1, 1)
  if (n >= 2 && (q == "\"" || q == sq) && substr(FM_V, n, 1) == q) FM_V = substr(FM_V, 2, n - 2)
}'

# review_doc <rel>: a file directly under the repo's docs/reviews/ (fresh-review's review docs).
review_doc() {
  case $1 in docs/reviews/?*) ;; *) return 1 ;; esac
  case ${1#docs/reviews/} in */*) return 1 ;; esac
  return 0
}

# consumed: stdin's front matter (a first `---` line to the next `---`) holds `status: consumed`. awk reads
# all of stdin, so a writer piping into it never meets SIGPIPE under pipefail.
consumed() {
  awk -v sq="'" "$FM_AWK"'
       { sub(/\r$/, "") }
       NR == 1 { fm = ($0 == "---"); next }
       fm && $0 == "---" { fm = 0; closed = 1; next }
       fm { fm_kv($0); if (FM_K == "status" && FM_V == "consumed") found = 1 }
       END { exit (found && closed) ? 0 : 1 }'
}

# consumed_review <rel>: a review doc tracked in HEAD and consumed: the copy on disk says so, or HEAD's
# when it is gone from disk (already `git rm`'d). Anything else under docs/reviews/ is never landed.
consumed_review() {
  local r=$1
  review_doc "$r" || return 1
  git -C "$top" cat-file -e "HEAD:$r" 2>/dev/null || return 1
  if [ -e "$top/$r" ] || [ -L "$top/$r" ]; then
    [ -f "$top/$r" ] && [ ! -L "$top/$r" ] && consumed < "$top/$r"
  else
    git -C "$top" cat-file blob "HEAD:$r" 2>/dev/null | consumed
  fi
}

# closeout_change <status> <rel>: one path of a carried commit (S9): a close-out path, or the deletion of a
# review doc. A carried deletion is checked by shape only; its consumed check ran when it was made (S1).
closeout_change() {
  closeout_shaped "$2" && return 0
  [ "$1" = D ] && review_doc "$2"
}

# The swept list mirrors daily-sweep.sh, test included: the sweep commits and pushes an entry only
# when it holds a .git directory (a .git file, a linked worktree, is skipped there and so here). Every
# $HOME/repos/concepts/<c>/ with a .git directory joins. The direct-save project repositories are read from
# the sweep's own list, $HOME/repos/workspaces/_shared/config/swept-repos.txt (_shared ADR 0019: one path per
# line, `~` for $HOME, blank lines and `#` comments skipped), as daily-sweep.sh reads it; the built-in four
# are the fall-back when that file is missing or lists none, as they are there.
swept() {
  local t=$1 e p line f="$HOME/repos/workspaces/_shared/config/swept-repos.txt"
  local -a direct=()
  if [ -f "$f" ]; then
    while IFS= read -r line || [ -n "$line" ]; do
      line=${line%%#*}
      line=${line#"${line%%[![:space:]]*}"}; line=${line%"${line##*[![:space:]]}"}
      [ -n "$line" ] || continue
      case $line in "~"|"~/"*) line=$HOME${line:1} ;; esac
      direct+=("$line")
    done < "$f"
  fi
  [ ${#direct[@]} -gt 0 ] || direct=("$HOME/Projects/Life/audio-archive" "$HOME/Projects/Life/grandma-shirleys-book" \
    "$HOME/Projects/Narcissus/narcissus-echo" "$HOME/Projects/Live Visuals Lab")
  for e in "$HOME/repos/workspaces" "$HOME/repos/obsidian" "$HOME/.claude" "$HOME/.agents" "$HOME/Projects" \
           ${direct[@]+"${direct[@]}"} "$HOME"/repos/concepts/*/; do
    [ -d "${e%/}/.git" ] || continue
    p=$(cd "$e" 2>/dev/null && pwd -P) || continue
    [ "$p" = "$t" ] && return 0
  done
  return 1
}

# route_class <top>: the route class of the repo at <top>, local only: swept by the daily sweep, then the landing
# register. Sets RC_CLASS (landable, deferred or pending) and RC_REASON (a deferred reason, or a pending stuck
# reason). The register reader's stderr passes through. Needs $tmpd. S2 and O2 call it; --route reads it through S2.
route_class() {
  local reg reg_rc
  RC_CLASS=landable; RC_REASON=
  if swept "$1"; then RC_CLASS=deferred; RC_REASON="swept by the daily sweep"; return 0; fi
  reg=$(python3 "$here/landing-register.py" check "$1" 2>"$tmpd/reg.err"); reg_rc=$?
  [ -s "$tmpd/reg.err" ] && cat "$tmpd/reg.err"
  case $reg_rc in
    0) ;;
    3) RC_CLASS=deferred; RC_REASON=$reg ;;
    4) RC_CLASS=deferred; RC_REASON="no GitHub origin" ;;
    *) RC_CLASS=pending; RC_REASON="landing register: $(first_line "$tmpd/reg.err")" ;;
  esac
  return 0
}

# The whole flow. It runs in a subshell whose fd 1 is stderr; its one result goes through result().
main() {
  SECONDS=0
  [[ ${LAND_TIMEOUT:-} =~ ^[1-9][0-9]*$ ]] || LAND_TIMEOUT=30
  [[ ${LAND_DEADLINE:-} =~ ^[0-9]+$ ]] || LAND_DEADLINE=450
  [[ ${LAND_RECORD_TIMEOUT:-} =~ ^[1-9][0-9]*$ ]] || LAND_RECORD_TIMEOUT=60
  LAND_TIMEOUT=$((10#$LAND_TIMEOUT)); LAND_DEADLINE=$((10#$LAND_DEADLINE))
  LAND_RECORD_TIMEOUT=$((10#$LAND_RECORD_TIMEOUT))

  if [ "${1:-}" = --own-branch ]; then shift; own_main "$@"; exit 1; fi

  local slug_arg= msgfile= commit_only= route_only= repo made= built= tip=HEAD tree= already= pending= class= reason= b= bref= d= top slug
  local GREEN_KIND=hold GREEN_SHA= GREEN_WHY=
  local -a paths=() rels=() list=()

  if [ "${1:-}" = --origin-slug ]; then
    [ $# -eq 2 ] && [ -n "$2" ] || usage
    phys "$2"; [ $? = 1 ] && exit 4
    slug=$(origin_slug "$(git -C "$PHYS_ANC" remote get-url origin 2>/dev/null)") || exit 4
    result "$slug"; exit 0
  fi
  if [ "${1:-}" = --decision-record ]; then
    shift
    case ${1:-} in --) shift ;; -*) usage ;; esac
    [ $# -ge 1 ] || usage
    if decision_only < <(printf '%s\0' "$@"); then result decision-record; exit 0; fi
    result "not decision-record: ${DR_BAD:-no decision record}"; exit 1
  fi
  if [ "${1:-}" = --route ]; then
    shift; [ "${1:-}" = -- ] && shift
    [ $# -eq 1 ] && [ -n "$1" ] || usage
    case $1 in -*) usage ;; esac
    route_only=1
  fi
  while [ -z "$route_only" ] && [ $# -gt 0 ]; do
    case $1 in
      --slug) [ $# -ge 2 ] || usage; slug_arg=$2; shift 2 ;;
      -F) [ $# -ge 2 ] && [ -n "$2" ] || usage; msgfile=$2; shift 2 ;;
      --commit-only) commit_only=1; shift ;;
      --) shift; break ;;
      -*) usage ;;
      *) break ;;
    esac
  done
  [ $# -ge 1 ] && [ -n "$1" ] || usage
  repo=$1; shift
  paths=("$@")
  if [ -n "$msgfile" ]; then
    [ -f "$msgfile" ] && [ -r "$msgfile" ] || { echo "land: message file not readable: $msgfile"; exit 2; }
  fi

  tmpd=$(mktemp -d "${TMPDIR:-/tmp}/land.XXXXXX") || { result "stuck: cannot create temp dir"; echo "land: nothing committed"; exit 1; }
  trap 'rm -rf "$tmpd"' EXIT
  if [ -z "$msgfile" ]; then msgfile=$tmpd/msg; printf '%s\n' '📝 docs(thread): close-out' > "$msgfile"; fi

  # stuck_early <reason>: stuck before any commit.  finish <line> <rc>: the one way out after S5.
  stuck_early() { result "stuck: $1"; echo "land: nothing committed"; exit 1; }
  finish() {
    if [ -n "$made" ]; then echo "land: commit $made"
    elif [ -n "$built" ]; then echo "land: nothing committed"  # a scratch commit that never reached origin
    fi
    result "$1"; exit "$2"
  }

  # The live-checkout primitive (lc_op, lc_ssh_rule, lc_fetch, lc_ff): a source that fails, or stops partway, is stuck,
  # never an undefined lc_op read as "no operation in progress".
  . "$here/live-checkout.sh" 2>/dev/null
  [ "$(type -t lc_loaded 2>/dev/null)" = function ] || stuck_early "cannot load $here/live-checkout.sh"

  # ---- S1. Local preflight ----------------------------------------------------------------------------
  phys "$repo"; [ $? = 1 ] && stuck_early "cannot resolve $repo"
  top=$(git -C "$PHYS_ANC" rev-parse --show-toplevel 2>"$tmpd/top.err") && [ -n "$top" ] \
    || stuck_early "not a git work tree: $(first_line "$tmpd/top.err")"
  top=$(cd "$top" && pwd -P) || stuck_early "cannot enter $top"
  local p rel
  for p in ${paths[@]+"${paths[@]}"}; do
    phys "$p" || stuck_early "path outside $top: $p"
    case $PHYS in "$top"/?*) rel=${PHYS#"$top"/} ;; *) stuck_early "path outside $top: $p" ;; esac
    if review_doc "$rel"; then
      consumed_review "$rel" \
        || stuck_early "not a close-out path: $rel (a review doc lands only as the deletion of a tracked, consumed one)"
    else
      closeout_shaped "$rel" || stuck_early "not a close-out path: $rel"
    fi
    rels+=("$rel")
  done
  cd "$top" || stuck_early "cannot enter $top"
  bref=$(git symbolic-ref -q HEAD) || stuck_early "detached HEAD"
  b=${bref#refs/heads/}
  local m
  if m=$(lc_op "$top"); then stuck_early "half-applied operation ($m)"; fi
  lc_ssh_rule "$top"

  # ---- S2. Route class, local only --------------------------------------------------------------------
  if [ -n "$commit_only" ]; then
    class=deferred; reason=commit-only
  else
    route_class "$top"; class=$RC_CLASS
    case $class in
      deferred) reason=$RC_REASON ;;
      pending) pending=$RC_REASON ;;
    esac
  fi

  # ---- S3. Default branch, landable class only ----------------------------------------------------------
  local out rc
  if [ "$class" = landable ]; then
    d=$(git symbolic-ref -q refs/remotes/origin/HEAD 2>/dev/null) && d=${d#refs/remotes/origin/}
    if [ -z "$d" ]; then
      out=$(bounded git ls-remote --symref origin HEAD 2>"$tmpd/lsr.err"); rc=$?
      net_rc "$rc" ls-remote required "$tmpd/lsr.err" git; rc=$?
      if [ "$rc" = 0 ]; then
        d=$(printf '%s\n' "$out" | awk '/^ref:/ { sub("refs/heads/", "", $2); print $2; exit }')
        [ -n "$d" ] || { class=pending; pending="default branch unresolved: origin sent no HEAD symref"; }
      elif [ "$rc" = 124 ]; then class=pending; pending=$NET_ERR
      else class=pending; pending="default branch unresolved: $NET_ERR"
      fi
    fi
    if [ "$class" = landable ] && [ "$b" != "$d" ]; then class=deferred; reason="on $b, not $d"; fi
  fi

  # ---- S3b. --route: the class S2-S3 reached, and nothing more -------------------------------------------
  if [ -n "$route_only" ]; then
    case $class in
      landable) result "landable $d"; exit 0 ;;
      deferred) result "not landed: $reason"; exit 0 ;;
      *) result "stuck: $pending"; exit 1 ;;
    esac
  fi

  # ---- S4. Refresh: only a landable repo on its default branch ------------------------------------------
  if [ "$class" = landable ] && [ "$b" = "$d" ]; then
    lc_fetch "$top" "$d" bounded 2>"$tmpd/fetch.err"; rc=$?
    net_rc "$rc" fetch required "$tmpd/fetch.err" git; rc=$?
    if [ "$rc" = 124 ]; then class=pending; pending=$NET_ERR
    elif [ "$rc" != 0 ]; then class=pending; pending="cannot fetch origin/$d: $NET_ERR"
    elif ! git rev-parse -q --verify HEAD >/dev/null; then
      git rev-parse -q --verify "refs/remotes/origin/$d" >/dev/null \
        && stuck_early "local branch has no common history with origin/$d"
    else
      # The live target (ADR 0084 d1): origin's tip, the Green tip, or nothing on a hold (green_read).
      green_read
      local ff=
      case $GREEN_KIND in
        origin) ff=$(git rev-parse "refs/remotes/origin/$d") ;;
        green) ff=$GREEN_SHA ;;
      esac
      if [ -z "$ff" ]; then
        if [ "$(git rev-parse HEAD)" != "$(git rev-parse "refs/remotes/origin/$d")" ] \
           && git merge-base --is-ancestor HEAD "refs/remotes/origin/$d"; then
          echo "land: not fast-forwarded: no move: $GREEN_WHY (never origin's tip)"
        fi
      elif [ "$(git rev-parse HEAD)" != "$ff" ] && git merge-base --is-ancestor HEAD "$ff"; then
        if primary_hold; then
          echo "land: held the primary checkout at $(git rev-parse --short HEAD), not fast-forwarded: $HOLD"
        else
          out=$(lc_ff "$top" "$d" ${GREEN_SHA:+"$GREEN_SHA"}); rc=$?
          case $rc in
            0) ;;
            3) if [ "$GREEN_KIND" = green ]; then
                 echo "land: ff refused: local changes overlap the Green tip $(printf '%s' "$GREEN_SHA" | cut -c1-12) ($out)"
               else
                 echo "land: ff refused: local changes overlap origin/$d ($out)"
               fi ;;
            *) echo "land: ff refused: $out" ;;
          esac
        fi
      fi
    fi
  fi

  # ---- S5. Stage and commit the handed paths ----------------------------------------------------------
  # A pending class that may be on the default branch commits nothing (a commit there is what strands on the
  # primary checkout, ADR 0078 d3): the paths stay as they are and a re-run lands them.
  if [ "$class" = pending ]; then
    local ld=$d
    [ -n "$ld" ] || ld=$(lc_default_local "$top" 2>/dev/null)
    [ -n "$ld" ] && [ "$b" != "$ld" ] || stuck_early "$pending"
  fi
  local commit_failed=
  commit_paths() {
    [ "${#list[@]}" -gt 0 ] || { echo "land: nothing committed"; return 0; }
    if git diff --cached --quiet -- "${list[@]}"; then echo "land: nothing committed"; return 0; fi
    git commit -q -F "$msgfile" -- "${list[@]}" 2>"$tmpd/commit.err" || { commit_failed=1; return 1; }
    made=$(git rev-parse HEAD)
  }
  if [ "$class" = landable ] && [ "$b" = "$d" ]; then
    scratch_build
  else
    for rel in ${rels[@]+"${rels[@]}"}; do
      if review_doc "$rel" && { [ -e "$rel" ] || [ -L "$rel" ]; }; then
        git rm -q -f -- "$rel" 2>"$tmpd/rm.err" || stuck_early "rm failed: $rel: $(first_line "$tmpd/rm.err")"
        list+=("$rel")
      elif [ -e "$rel" ] || [ -L "$rel" ]; then
        if ! git add -- "$rel" 2>"$tmpd/add.err"; then
          git check-ignore -q -- "$rel" && stuck_early "ignored: $rel"
          stuck_early "add failed: $rel: $(first_line "$tmpd/add.err")"
        fi
        list+=("$rel")
      elif git cat-file -e "HEAD:$rel" 2>/dev/null; then
        git rm -q --cached --ignore-unmatch -- "$rel" 2>"$tmpd/rm.err" \
          || stuck_early "add failed: $rel: $(first_line "$tmpd/rm.err")"
        list+=("$rel")
      elif git ls-files --error-unmatch -- "$rel" >/dev/null 2>&1; then
        git rm -q --cached -- "$rel" 2>"$tmpd/rm.err" || stuck_early "add failed: $rel: $(first_line "$tmpd/rm.err")"
        echo "land: dropped $rel (not on disk, index-only; unstaged)"
      else
        echo "land: dropped $rel (not on disk, never tracked)"
      fi
    done
    if ! commit_paths; then
      [ -s "$tmpd/commit.err" ] && cat "$tmpd/commit.err"
      stuck_early "commit failed: $(first_line "$tmpd/commit.err")"
    fi
    [ -s "$tmpd/commit.err" ] && cat "$tmpd/commit.err"
  fi

  # ---- S6. The deferred classes, and stuck results pending from S2–S4 -----------------------------------
  [ "$class" = deferred ] && finish "not landed: $reason" 0
  [ "$class" = pending ] && finish "stuck: $pending" 1

  # ---- S7. The ahead set A = origin/<d>..<tip> (the scratch commit, else HEAD) --------------------------
  local od="refs/remotes/origin/$d" ahead count
  ahead=$(git rev-list "$od..$tip" 2>"$tmpd/rl.err") || finish "stuck: cannot list commits ahead of origin/$d: $(first_line "$tmpd/rl.err")" 1
  count=$(printf '%s' "$ahead" | grep -c .)
  if [ "$count" = 0 ]; then
    delivered
    [ -z "$built" ] && echo "land: nothing to land"
    finish landed 0
  fi

  # ---- S8. Push access --------------------------------------------------------------------------------
  slug=$(origin_slug "$(git remote get-url origin 2>/dev/null)") || finish "stuck: origin is not a GitHub slug" 1
  out=$(bounded gh api "repos/$slug" --jq '.permissions.push | tostring' 2>"$tmpd/acc.err"); rc=$?
  net_rc "$rc" "push access" required "$tmpd/acc.err"; rc=$?
  [ "$rc" = 124 ] && finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || finish "stuck: cannot read push access: $NET_ERR" 1
  case $out in
    true) ;;
    false) finish "not landed: no push access" 0 ;;
    *) finish "stuck: push access unknown (token lacks permissions)" 1 ;;
  esac

  # ---- S9. Ahead-set validation: only close-out commits are carried ------------------------------------
  git merge-base "$tip" "$od" >/dev/null 2>&1 || finish "stuck: local branch has no common history with origin/$d" 1
  local c ps f st bad=() nbad=0 has_merge= subj
  for c in $ahead; do
    ps=$(git rev-list --parents -n 1 "$c"); set -- $ps; shift
    if [ $# -gt 1 ]; then
      has_merge=1; shift
      for p in "$@"; do git merge-base --is-ancestor "$p" "$od" || { bad+=("$c"); break; }; done
    else
      while IFS= read -r -d '' st && IFS= read -r -d '' f; do
        closeout_change "$st" "$f" || { bad+=("$c"); break; }
      done < <(git diff-tree --no-commit-id --name-status -r -z --root "$c")
    fi
  done
  nbad=${#bad[@]}
  if [ "$nbad" -gt 0 ]; then
    subj=; local i=0
    for c in ${bad[@]+"${bad[@]}"}; do
      [ "$i" -ge 3 ] && break
      subj="$subj${subj:+; }$(git log -1 --format=%s "$c")"; i=$((i + 1))
    done
    [ "$nbad" -gt 3 ] && subj="$subj (+$((nbad - 3)) more)"
    finish "stuck: local commits not from a close-out: $subj" 1
  fi
  local carried=$count
  [ -n "$built" ] && carried=$((count - 1))
  [ "$carried" -gt 0 ] && echo "land: carried $carried earlier close-out commit(s)"

  # ---- S10. Protection --------------------------------------------------------------------------------
  out=$(bounded gh api "repos/$slug/branches/$d" --jq .protected 2>"$tmpd/prot.err"); rc=$?
  net_rc "$rc" protection required "$tmpd/prot.err"; rc=$?
  [ "$rc" = 124 ] && finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || finish "stuck: cannot read branch protection: $NET_ERR" 1
  case $out in
    false) land_unprotected ;;
    true) land_protected ;;
    *) finish "stuck: cannot read branch protection: got '$out'" 1 ;;
  esac
}

# primary_hold: true when this checkout is the primary checkout and a rollout runs on it (ADR 0031), with
# the reason in $HOLD. Asked lazily, once, only where the checkout would move; primary-hold.sh is its one copy.
# A timed-out check holds, as a failed one does: holding only skips moving the checkout.
HOLD= HOLD_ASKED=
primary_hold() {
  local rc
  if [ -z "$HOLD_ASKED" ]; then
    HOLD_ASKED=1
    HOLD=$(bounded bash "$here/primary-hold.sh" "$top" 2>/dev/null); rc=$?
    [ "$rc" = 0 ] || HOLD="the running-rollout check did not answer (rc $rc)"
  fi
  [ -n "$HOLD" ]
}

# ---- S11. Unprotected: push the default branch, rebasing once in a scratch worktree if origin moved -------
land_unprotected() {
  local od="refs/remotes/origin/$d" old N rc
  old=$(git rev-parse HEAD)
  if git merge-base --is-ancestor "$od" "$tip"; then
    bounded git push origin "$tip:refs/heads/$d" 2>"$tmpd/push.err"; rc=$?
    net_rc "$rc" push required "$tmpd/push.err" git; rc=$?
    [ "$rc" = 124 ] && finish "stuck: $NET_ERR" 1
    [ "$rc" = 0 ] || finish "stuck: push refused: $NET_ERR" 1
    [ -n "$built" ] && made=$built
    delivered
    [ -n "$built" ] && primary_follow "$old" "$built" "land: close-out" "not moved to it"
    finish landed 0
  fi
  [ -n "$has_merge" ] && finish "stuck: local merge commit on $d; not rebased" 1
  [ $((LAND_DEADLINE - SECONDS)) -ge 1 ] || finish "stuck: deadline passed before rebase" 1
  scratch_rebase "$(git rev-parse "$tip")" "$od"; rc=$?
  if [ "$rc" != 0 ]; then
    [ "$rc" = 1 ] && finish "stuck: rebase conflict" 1
    finish "stuck: rebase failed: $(first_line "$tmpd/wt.err")" 1
  fi
  N=$(cat "$tmpd/rebased")
  if [ "$N" = "$(git rev-parse "$od")" ]; then
    echo "land: nothing to land"
    delivered
    built=
    primary_follow "$old" "$N" "land: rebase onto origin/$d" "not moved to it"
    finish landed 0
  fi
  bounded git push origin "$N:refs/heads/$d" 2>"$tmpd/push.err"; rc=$?
  net_rc "$rc" push required "$tmpd/push.err" git; rc=$?
  [ "$rc" = 124 ] && finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || finish "stuck: push refused: $NET_ERR" 1
  [ -n "$built" ] && made=$N
  delivered
  primary_follow "$old" "$N" "land: rebase onto origin/$d" "pushed the rebased tip without moving it"
  finish landed 0
}

# primary_follow <old> <new> <reflog msg> <held wording>: after a push to the default branch, move the checkout from
# <old> to <new>. A checkout that waits on the Green tip (GREEN_KIND not origin: a live checkout of a repo that publishes
# one, or a hold) never follows: <new> is no Green tip yet, and the Primary refresh moves it once it is (ADR 0084 d1).
# It is held while a rollout runs on the primary checkout, and a move git refuses over local changes is
# a note: the commit is on origin either way, and the checkout catches up at its next fast-forward. A handed file
# settle_handed left on disk with <new>'s blob is staged first (so the move keeps it) and unstaged again if the move is
# refused.
primary_follow() {
  local rc r added=()
  [ "$1" = "$2" ] && return 0
  if [ "$GREEN_KIND" != origin ]; then
    echo "land: not moved to $(printf '%s' "$2" | cut -c1-12): the checkout waits on the Green tip"
    return 0
  fi
  if primary_hold; then
    echo "land: held the primary checkout at $(git rev-parse --short HEAD), $4: $HOLD"
    return 0
  fi
  for r in ${list[@]+"${list[@]}"}; do
    if [ -f "$r" ] && [ ! -L "$r" ] \
       && [ "$(git hash-object --path="$r" -- "$r" 2>/dev/null)" = "$(git rev-parse -q --verify "$2:$r" 2>/dev/null)" ]; then
      git add -- "$r" 2>/dev/null && added+=("$r")
    fi
  done
  git update-index -q --refresh >/dev/null 2>&1   # read-tree -u trusts the stat cache, stale after settle_handed's restore
  move_branch "$1" "$2" "$3"; rc=$?
  [ "$rc" = 0 ] && return 0
  for r in ${added[@]+"${added[@]}"}; do git reset -q HEAD -- "$r" 2>/dev/null; done
  if [ "$rc" = 1 ]; then echo "land: ff refused: $MOVE_ERR"; else echo "land: ff refused: the branch moved during landing"; fi
  return 0
}

# move_branch <old> <new> <reflog msg>: move the checked-out branch $b from <old> to <new>. Two-tree checkout
# semantics refuse only when a changed path is dirty, staged or an untracked file in the way, and then change
# nothing; non-overlapping local changes are kept exactly. The ref moves by compare-and-swap. 0 moved; 1 the
# tree move was refused (MOVE_ERR says why); 2 the branch moved underneath, tree rolled back.
move_branch() {
  MOVE_ERR=
  if ! git read-tree -m -u "$1" "$2" 2>"$tmpd/rt.err"; then
    cat "$tmpd/rt.err"
    MOVE_ERR=$(first_line "$tmpd/rt.err")
    return 1
  fi
  if ! git update-ref -m "$3" "refs/heads/$b" "$2" "$1" 2>"$tmpd/ur.err"; then
    git read-tree -m -u "$2" "$1"
    return 2
  fi
  return 0
}

# in_landing <rel>: <rel> is a handoff doc HEAD lacks that origin/<d> or a close/ tip already holds (the peer guard's
# `keep landing`). Landing it again would add the same new file twice, and that PR would conflict with the first.
# grep reads all of stdin (no -q): under this script's pipefail, stopping at the first blob leaves cat-file a next line
# to die on (SIGPIPE), and a doc that is there would read as absent, the second landing this check exists to stop.
in_landing() {
  case $1 in docs/handoffs/*|*/docs/handoffs/*) ;; *) return 1 ;; esac
  [ -e "$1" ] || return 1
  git cat-file -e "HEAD:$1" 2>/dev/null && return 1
  git for-each-ref --format="%(refname):$1" "refs/remotes/origin/$d" refs/remotes/origin/close/ 2>/dev/null \
    | git cat-file --batch-check 2>/dev/null | grep ' blob ' >/dev/null
}

# scratch_build: S5 on a landable default branch. Stage the handed paths into a throwaway index (the checkout's own is
# not written), then build the close-out commit in a scratch worktree (ADR 0078 d3). Sets list, tree, built, tip
# (the commit, when there is one) and already (origin already holds every handed edit). A stuck here commits nothing.
scratch_build() {
  local idx=$tmpd/index rel base rc head
  GIT_INDEX_FILE=$idx git read-tree HEAD 2>"$tmpd/rt.err" || stuck_early "cannot read HEAD: $(first_line "$tmpd/rt.err")"
  for rel in ${rels[@]+"${rels[@]}"}; do
    if in_landing "$rel"; then
      echo "land: kept $rel (its landing has not reached this checkout)"
    elif review_doc "$rel" && { [ -e "$rel" ] || [ -L "$rel" ]; }; then
      GIT_INDEX_FILE=$idx git rm -q --cached -- "$rel" 2>"$tmpd/rm.err" || stuck_early "rm failed: $rel: $(first_line "$tmpd/rm.err")"
      list+=("$rel")
    elif [ -e "$rel" ] || [ -L "$rel" ]; then
      if ! GIT_INDEX_FILE=$idx git add -- "$rel" 2>"$tmpd/add.err"; then
        git check-ignore -q -- "$rel" && stuck_early "ignored: $rel"
        stuck_early "add failed: $rel: $(first_line "$tmpd/add.err")"
      fi
      list+=("$rel")
    elif git cat-file -e "HEAD:$rel" 2>/dev/null; then
      GIT_INDEX_FILE=$idx git rm -q --cached --ignore-unmatch -- "$rel" 2>"$tmpd/rm.err" \
        || stuck_early "add failed: $rel: $(first_line "$tmpd/rm.err")"
      list+=("$rel")
    elif git ls-files --error-unmatch -- "$rel" >/dev/null 2>&1; then
      echo "land: dropped $rel (not on disk, index-only; left staged)"
    else
      echo "land: dropped $rel (not on disk, never tracked)"
    fi
  done
  tree=$(GIT_INDEX_FILE=$idx git write-tree 2>"$tmpd/wtree.err") || stuck_early "cannot write the close-out tree: $(first_line "$tmpd/wtree.err")"
  head=$(git rev-parse HEAD)
  if [ "$tree" = "$(git rev-parse 'HEAD^{tree}')" ]; then echo "land: nothing committed"; return 0; fi
  # origin's tip, unless a commit is already stranded here: then HEAD, so the stranded commits are carried under this one.
  base=$(git rev-parse "refs/remotes/origin/$d")
  git merge-base --is-ancestor "$head" "$base" || base=$head
  scratch_commit "$base" "$tree"; rc=$?
  if [ "$rc" = 1 ] && [ "$base" != "$head" ]; then
    echo "land: 3-way conflict against origin/$d: built on $(git rev-parse --short "$head"), the checkout's own commit"
    base=$head
    scratch_commit "$base" "$tree"; rc=$?
  fi
  case $rc in
    0) built=$(cat "$tmpd/tip"); tip=$built ;;
    4) already=1; echo "land: nothing committed (origin/$d already holds these changes)" ;;
    *) stuck_early "cannot build the close-out commit: $(first_line "$tmpd/wt.err")" ;;
  esac
}

# scratch_commit <base> <tree>: in a detached scratch worktree at <base>, apply each handed path's HEAD-to-<tree> change
# as a 3-way diff and commit it, hooks off, the new tip in $tmpd/tip. 1 = a path conflicted against <base>; 4 = no
# change left against <base>; 3 = anything else (git's words in $tmpd/wt.err). A handed path's deletion that <base> has
# already made is skipped, so a retried deletion is no conflict. The patch comes from diff-tree, plumbing, because
# porcelain `git diff` reads diff.noprefix, color.ui and the like, and `git apply` cannot read what those make.
scratch_commit() (
  wtroot=$(mktemp -d "${TMPDIR:-/tmp}/land-wt.XXXXXX") || exit 3
  wt=$wtroot/wt
  trap 'git worktree remove --force "$wt" >/dev/null 2>&1; rm -rf "$wtroot"; git worktree prune >/dev/null 2>&1' EXIT
  GIT_LFS_SKIP_SMUDGE=1 git -c core.hooksPath=/dev/null worktree add -q --detach "$wt" "$1" 2>"$tmpd/wt.err" || exit 3
  for r in ${list[@]+"${list[@]}"}; do
    git diff-tree -p --binary --full-index HEAD "$2" -- "$r" > "$tmpd/p.patch" 2>"$tmpd/wt.err" || exit 3
    [ -s "$tmpd/p.patch" ] || continue
    if ! git cat-file -e "$2:$r" 2>/dev/null && ! git -C "$wt" cat-file -e "HEAD:$r" 2>/dev/null; then continue; fi
    git -C "$wt" apply --3way --whitespace=nowarn "$tmpd/p.patch" 2>"$tmpd/wt.err" || { cat "$tmpd/wt.err"; exit 1; }
  done
  git -C "$wt" diff --quiet --cached && exit 4
  git -C "$wt" -c core.hooksPath=/dev/null commit -q -F "$msgfile" 2>"$tmpd/wt.err" || exit 3
  git -C "$wt" rev-parse HEAD > "$tmpd/tip" 2>"$tmpd/wt.err" || exit 3
  exit 0
)

# delivered: the handed paths have reached origin (this run's commit is pushed, or origin already held them).
delivered() { if [ -n "$built$already" ]; then settle_handed; fi; }

# settle_handed: once the close-out is on origin, leave the checkout free to fast-forward (the header's scratch commit).
# THREAD.md goes back to HEAD's copy, only if it is still exactly as committed: one edited since keeps its edit, and
# a copy the caller staged (close's 7.1) is unstaged first, since a staged copy that differs from origin's would
# refuse the fast-forward. A checkout that waits on the Green tip (GREEN_KIND not origin) instead holds the copy origin
# will hold, the close-out commit's ($made, else origin/<d>'s when origin already held the edit): it does not follow
# the close-out (primary_follow), so HEAD's copy would read stale for the whole Green-tip lag, and live-checkout.sh's
# lc_landed lets the fast-forward replace it once origin's default branch holds it. A consumed review doc still on disk
# is removed, the removal the pathspec route does up front. Every other handed path stays as handed: a new or refreshed
# doc for its reader, a deletion gone.
settle_handed() {
  local r src
  for r in ${list[@]+"${list[@]}"}; do
    if git cat-file -e "$tree:$r" 2>/dev/null; then
      case $r in THREAD.md|*/THREAD.md) ;; *) continue ;; esac
      git cat-file -e "HEAD:$r" 2>/dev/null || continue
      if [ -L "$r" ]; then echo "land: kept $r (a symlink)"; continue; fi
      [ -f "$r" ] && [ "$(git hash-object --path="$r" -- "$r" 2>/dev/null)" = "$(git rev-parse -q --verify "$tree:$r")" ] \
        || { echo "land: kept $r (changed since it was committed)"; continue; }
      git diff --quiet --cached HEAD -- "$r" || git reset -q HEAD -- "$r" 2>/dev/null \
        || { echo "land: kept $r (could not unstage it)"; continue; }
      if [ "$GREEN_KIND" != origin ]; then
        src=${made:-refs/remotes/origin/$d}
        git cat-file -e "$src:$r" 2>/dev/null || src=refs/remotes/origin/$d
        if git restore --worktree --source="$src" -- "$r" 2>/dev/null; then
          echo "land: kept $r as the close-out's copy (the checkout waits on the Green tip)"
        else
          echo "land: kept $r (could not restore it)"
        fi
        continue
      fi
      git restore --worktree --source=HEAD -- "$r" 2>/dev/null || echo "land: kept $r (could not restore it)"
    elif review_doc "$r" && consumed_review "$r"; then
      rm -f -- "$r" 2>/dev/null || echo "land: kept $r (could not remove it)"
    fi
  done
}

# scratch_rebase <old> <onto>: rebase <old>'s commits onto <onto> once, in a detached scratch worktree, so
# the main tree, index and branch are untouched. Writes the new tip to $tmpd/rebased. 1 = conflict.
scratch_rebase() (
  wtroot=$(mktemp -d "${TMPDIR:-/tmp}/land-wt.XXXXXX") || exit 3
  wt=$wtroot/wt
  trap 'git worktree remove --force "$wt" >/dev/null 2>&1; rm -rf "$wtroot"; git worktree prune >/dev/null 2>&1' EXIT
  GIT_LFS_SKIP_SMUDGE=1 git -c core.hooksPath=/dev/null worktree add -q --detach "$wt" "$1" 2>"$tmpd/wt.err" || exit 3
  if ! git -C "$wt" -c core.hooksPath=/dev/null rebase -q --no-autostash --no-update-refs "$2" >"$tmpd/rb.err" 2>&1; then
    cat "$tmpd/rb.err"
    git -C "$wt" rebase --abort >/dev/null 2>&1
    exit 1
  fi
  git -C "$wt" rev-parse HEAD > "$tmpd/rebased" || exit 3
  exit 0
)

# ---- S12. Protected: push the tip unchanged to close/…, open or reuse the PR, label it, queue auto-merge ---
LAND_PR_FILTER='import json, sys
sha12, head, phase = sys.argv[1], sys.argv[2], sys.argv[3]
try:
    prs = json.load(sys.stdin)
except Exception:
    sys.exit(2)
if not isinstance(prs, list):
    sys.exit(2)
def mine(p):
    n = p.get("headRefName") or ""
    return (p.get("isCrossRepository") is False and n.startswith("close/")
            and (n.endswith("-" + sha12) or p.get("headRefOid") == head))
hits = [p for p in prs if isinstance(p, dict) and mine(p)]
order = ["OPEN"] if phase == "open" else ["OPEN", "MERGED", "CLOSED"]
for s in order:
    for p in hits:
        if p.get("state") == s:
            print("%s\t%s\t%s" % (s, p.get("number"), p.get("url")))
            sys.exit(0)'

# pr_lookup open|all → PR_HIT "<STATE>\t<n>\t<url>" or empty; 1 on any failure (message in NET_ERR).
pr_lookup() {
  local out rc
  out=$(bounded gh pr list -R "$slug" --state "$1" --limit 200 --json number,url,state,headRefName,headRefOid,isCrossRepository 2>"$tmpd/list.err"); rc=$?
  net_rc "$rc" "PR lookup" required "$tmpd/list.err"; rc=$?
  [ "$rc" = 124 ] && return 124
  [ "$rc" = 0 ] || return 1
  PR_HIT=$(printf '%s' "$out" | python3 -c "$LAND_PR_FILTER" "$sha12" "$head" "$1") || { NET_ERR="bad JSON from the PR list"; return 1; }
  return 0
}

# label_landing <n>: add the `landing` label to PR <n> over REST, creating the label once when it is missing.
# Optional throughout: a failure prints `land: label failed: …` and the landing goes on.
label_landing() {
  local out rc lerr ef=$tmpd/label.err
  out=$(bounded gh api --method POST "repos/$slug/issues/$1/labels" -f 'labels[]=landing' 2>&1 >/dev/null) ; rc=$?
  printf '%s\n' "$out" > "$ef"
  net_rc "$rc" label optional "$ef"; rc=$?
  [ "$rc" = 1 ] || return 0
  lerr=$NET_ERR
  out=$(bounded gh api --method POST "repos/$slug/labels" -f name=landing -f color=0e8a16 \
        -f description='thread close-out landing PR' 2>&1); rc=$?
  printf '%s\n' "$out" > "$tmpd/lc.err"
  case $out in *already_exists*) rc=0 ;; esac
  net_rc "$rc" "label create" optional "$tmpd/lc.err"; rc=$?
  if [ "$rc" = 124 ]; then
    echo "land: skipped label retry: deadline"
  else
    out=$(bounded gh api --method POST "repos/$slug/issues/$1/labels" -f 'labels[]=landing' 2>&1 >/dev/null); rc=$?
    printf '%s\n' "$out" > "$ef"
    net_rc "$rc" "label retry" optional "$ef"; rc=$?
    [ "$rc" = 1 ] && lerr=$NET_ERR
  fi
  [ "$rc" = 0 ] || echo "land: label failed: $lerr"
}

land_protected() {
  local head sha12 cdate s branch n url state rc out body title
  # no_pr <why>: pushed, but no PR holds it, so nothing carries the commit: not reported, and the local tracking ref
  # (the push wrote it) goes, so the peer guard never reads this branch as a landing still on its way.
  no_pr() { git update-ref -d "refs/remotes/origin/$branch" 2>/dev/null; finish "stuck: pr create failed: $1" 1; }
  head=$(git rev-parse "$tip"); sha12=$(printf '%s' "$head" | cut -c1-12)
  cdate=$(git log -1 --format=%cd --date=short "$tip")
  s=$(printf '%s' "$slug_arg" | tr '[:upper:]' '[:lower:]' | sed -e 's/[^a-z0-9-][^a-z0-9-]*/-/g' -e 's/^-*//' -e 's/-*$//' | cut -c1-40 | sed -e 's/-*$//')
  [ -n "$s" ] || s=$(basename "$top" | tr '[:upper:]' '[:lower:]' | sed -e 's/[^a-z0-9-][^a-z0-9-]*/-/g' -e 's/^-*//' -e 's/-*$//' | cut -c1-40 | sed -e 's/-*$//')
  [ -n "$s" ] || s=close-out
  branch="close/$cdate-$s-$sha12"

  # Lookup, two-phase: open PRs first, then every state. Any failure is stuck, never a blind push.
  PR_HIT=
  pr_lookup open; rc=$?
  if [ "$rc" = 0 ] && [ -z "$PR_HIT" ]; then pr_lookup all; rc=$?; fi
  [ "$rc" = 124 ] && finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || finish "stuck: cannot look up landing PR: $NET_ERR" 1
  IFS=$'\t' read -r state n url <<EOF
$PR_HIT
EOF
  case $state in
    OPEN) made=$built ;;  # the very commit is already on its close/ branch: a re-run of an identical scratch build
    MERGED) finish "stuck: close-out PR $url merged but $sha12 is not on origin/$d" 1 ;;
    CLOSED) finish "stuck: close-out PR $url was closed unmerged" 1 ;;
    *)
      bounded git push origin "$head:refs/heads/$branch" 2>"$tmpd/push.err"; rc=$?
      net_rc "$rc" push required "$tmpd/push.err" git; rc=$?
      [ "$rc" = 124 ] && finish "stuck: $NET_ERR" 1
      [ "$rc" = 0 ] || finish "stuck: push refused: $NET_ERR" 1
      title=$(git log -1 --format=%s "$tip")
      body=$tmpd/body
      printf '%s\n\n%s\n' "Landing for \`$sha12\` (ADR 0028)." \
        "Queued with auto-merge as a merge commit, so \`$sha12\` stays an ancestor of $d." > "$body"
      out=$(bounded gh api --method POST "repos/$slug/pulls" -f "title=$title" -f "head=$branch" -f "base=$d" \
            -F "body=@$body" --jq '[.number,.html_url]|@tsv' 2>"$tmpd/create.err"); rc=$?
      net_rc "$rc" "PR create" required "$tmpd/create.err"; rc=$?
      if [ "$rc" = 0 ]; then
        IFS=$'\t' read -r n url <<EOF
$out
EOF
      else
        local cerr=$NET_ERR
        PR_HIT=
        pr_lookup open; rc=$?
        IFS=$'\t' read -r state n url <<EOF
$PR_HIT
EOF
        [ "$rc" = 0 ] && [ "$state" = OPEN ] || no_pr "$cerr"
      fi
      [ -n "$n" ] && [ -n "$url" ] || no_pr "no PR number in the reply"
      made=$built
      ;;
  esac

  # Label (REST; a missing label is created once), queue, update the branch once. Each is optional.
  label_landing "$n"

  local res="queued: needs merge $url"
  bounded gh pr merge "$n" -R "$slug" --auto --merge 2>"$tmpd/merge.err"; rc=$?
  net_rc "$rc" merge optional "$tmpd/merge.err"; rc=$?
  [ "$rc" = 0 ] && res="queued $url"

  if ! git merge-base --is-ancestor "refs/remotes/origin/$d" "$tip"; then
    bounded gh api --method PUT "repos/$slug/pulls/$n/update-branch" >/dev/null 2>"$tmpd/ub.err"; rc=$?
    net_rc "$rc" update-branch optional "$tmpd/ub.err"; rc=$?
    [ "$rc" = 1 ] && echo "land: update-branch failed: $NET_ERR"
  fi
  delivered
  finish "$res" 0
}

# green_read: the checkout's live target, skills/_shared/scripts/green-tip.py's reading (ADR 0084 d1 and Decided for you
# 11; its docstring holds the rules), into GREEN_KIND: origin (a repo that publishes no Green tip, or no live checkout:
# origin's tip as ever), green (GREEN_SHA, the Green tip or a recorded verified commit before it) or hold (GREEN_WHY:
# nothing moves, never to origin's tip). The read's own budget is gb = min(60, LAND_DEADLINE - SECONDS - 10) under an
# outer bound of gb + 5, which bounded caps at what is left (at least gb + 10), so the resolver's own bound fires first
# and its children, kept in its group, die with that group; under 1 s of gb it is skipped (`land: skipped the Green tip
# read: deadline`). Every failure (a timeout, exit 1, a line it does not promise) is a hold.
green_read() {
  local gb out rc k s w
  GREEN_KIND=hold GREEN_SHA= GREEN_WHY=
  gb=$((LAND_DEADLINE - SECONDS - 10))
  [ "$gb" -gt 60 ] && gb=60
  if [ "$gb" -lt 1 ]; then
    echo "land: skipped the Green tip read: deadline"; GREEN_WHY="the Green tip read was skipped (deadline)"; return 0
  fi
  out=$(LAND_TIMEOUT=$((gb + 5)) bounded python3 "$here/green-tip.py" target --repo "$top" --branch "$d" --checkout \
        --budget "$gb" 2>"$tmpd/green.err"); rc=$?
  [ -s "$tmpd/green.err" ] && grep '^green-tip: WARN: ' "$tmpd/green.err"
  if [ "$rc" = 124 ]; then
    echo "land: skipped the Green tip read: deadline"; GREEN_WHY="the Green tip read was skipped (deadline)"; return 0
  fi
  if [ "$rc" = 142 ]; then GREEN_WHY="green-tip.py ran past $((gb + 5)) s"; return 0; fi
  k=${out%% *}; s=${out#* }; s=${s%% *}; w=${out#* * }
  case "$rc:$k:$s" in
    0:origin:*) GREEN_KIND=origin ;;
    0:green:*[!0-9a-f]*|0:green:) GREEN_WHY="green-tip.py exit 0: an unreadable line: $(printf '%s' "$out" | cut -c1-120)" ;;
    0:green:*) GREEN_KIND=green GREEN_SHA=$s ;;
    0:hold:*) GREEN_WHY=$w ;;
    0:*) GREEN_WHY="green-tip.py exit 0: an unreadable line: $(printf '%s' "$out" | cut -c1-120)" ;;
    *) GREEN_WHY="green-tip.py exit $rc: $(first_line "$tmpd/green.err")" ;;
  esac
}

# ==== own-branch mode (ADR 0028 §§ 1–3: close lands the session's own branch) ==============================
# Everything from here to `end own-branch mode` serves `--own-branch` only; the close-out route above never
# calls into it. It shares bounded, net_rc, the route helpers, move_branch and label_landing.

# Own-branch mode's python helpers print their fields joined by US (\x1f), never a tab: bash's `read` folds
# a run of whitespace IFS characters into one, so an empty field (a null check title, a status with no
# description, a deleted author's login) would shift every later field left. US is not whitespace, so
# `IFS=$'\x1f' read` keeps an empty field empty.
# The newest same-repo PR whose head is exactly $B: "<STATE>US<n>US<url>US<author>US<auto 0|1>", or nothing.
LAND_OWN_PR_FILTER='import json, sys
b = sys.argv[1]
try:
    prs = json.load(sys.stdin)
except Exception:
    sys.exit(2)
if not isinstance(prs, list):
    sys.exit(2)
hits = [p for p in prs if isinstance(p, dict) and p.get("isCrossRepository") is False and p.get("headRefName") == b]
if hits:
    p = max(hits, key=lambda p: p.get("number") or 0)
    a = (p.get("author") or {}).get("login") or ""
    print("\x1f".join(str(x) for x in (p.get("state"), p.get("number"), p.get("url"), a, 1 if p.get("autoMergeRequest") else 0)))'

# The CI snapshot: argv is HEAD check-runs, HEAD status, then R check-runs, R status ("" "" when R is HEAD), then the
# count of --fixed-at-budget fixes after R (0 without the flag).
# Prints `FAIL US <name> US <title> US <url>` (US-joined; <title> and <url> may be empty) for the first failure by name (R's failure superseded by HEAD's own
# completed success, neutral or skipped for that name, or, with fixes after R, by HEAD's run of it still pending: the
# fix may be what turns it green; HEAD's failed entry preferred), else an optional
# `INFRA US <name> (<conclusion>)[, …]` and `STATE US <empty|pending|infra|green>`, read from HEAD alone.
LAND_CHECKS_PY='import json, sys
INFRA = ("cancelled", "timed_out", "startup_failure", "action_required", "stale", "error")
PASS = ("success", "neutral", "skipped")
def one(s):
    return " ".join(str(s or "").split())
def load(cr, st):
    out = {}
    if not cr:
        return out
    a = json.load(open(cr))
    b = json.load(open(st))
    runs = a.get("check_runs") if isinstance(a, dict) else None
    sts = b.get("statuses") if isinstance(b, dict) else None
    if not isinstance(runs, list) or not isinstance(sts, list):
        raise ValueError("unexpected checks JSON")
    for r in sorted(runs, key=lambda r: r.get("id") or 0):
        out[one(r.get("name")) or "?"] = {"done": r.get("status") == "completed", "c": r.get("conclusion") or "",
                                          "t": one((r.get("output") or {}).get("title")), "u": r.get("html_url") or ""}
    for s in sts:
        n = one(s.get("context")) or "?"
        st = s.get("state") or ""
        if n not in out:
            out[n] = {"done": st != "pending", "c": "" if st == "pending" else st,
                      "t": one(s.get("description")), "u": s.get("target_url") or ""}
    return out
fixed = len(sys.argv) > 5 and sys.argv[5] not in ("", "0")
try:
    h = load(sys.argv[1], sys.argv[2])
    r = load(sys.argv[3], sys.argv[4])
except Exception as e:
    sys.stderr.write("land: checks JSON: %s\n" % e)
    sys.exit(2)
fails = dict((n, e) for n, e in h.items() if e["c"] == "failure")
for n, e in r.items():
    x = h.get(n)
    if n in fails or e["c"] != "failure" or (x and x["done"] and x["c"] in PASS) or (x and not x["done"] and fixed):
        continue
    fails[n] = e
if fails:
    n = sorted(fails)[0]
    print("\x1f".join(("FAIL", n, fails[n]["t"], fails[n]["u"])))
    sys.exit(0)
infra = ["%s (%s)" % (n, e["c"]) for n, e in sorted(h.items()) if e["done"] and e["c"] in INFRA]
if infra:
    print("INFRA\x1f" + ", ".join(infra))
state = "empty" if not h else "pending" if [n for n, e in h.items() if not e["done"]] else "infra" if infra else "green"
print("STATE\x1f" + state)'

# Does the base tip carry any check at all? argv: its check-runs and status files. Prints 1 or 0.
LAND_BASE_PY='import json, sys
try:
    a = json.load(open(sys.argv[1]))
    b = json.load(open(sys.argv[2]))
    print(1 if (a.get("total_count") or 0) > 0 or (b.get("statuses") or []) else 0)
except Exception:
    sys.exit(2)'

# own_finish <line> <rc>: the one way out once preflight passed. A --queue ending `queued: needs merge` with a PR
# leaves its queue marker first (own_mark_queued, all three such exits); then <B>'s upstream is restored, and a
# --queue or --hold records its review rounds (own_rounds), whatever the result.
own_finish() {
  if [ "$act" = --queue ] && [ -n "$n" ]; then
    case $1 in "queued: needs merge "*) own_mark_queued ;; esac
  fi
  [ -n "$own_restore" ] && restore_upstream
  [ -n "$act" ] && own_rounds
  result "$1"; exit "$2"
}

# own_mark_queued: the `Landing queued (ADR 0078 d2): <HEAD>` marker on PR $n, bound to the queued head; the landing
# carrier (land-carrier.py) merges a marked PR once it is green and clean. Optional: a failure prints `land: queue
# marker failed: <why>` and leaves the result as it was (the PR stays unqueued, listed by the carrier after a day).
own_mark_queued() {
  local out rc sha
  sha=$(git rev-parse HEAD 2>/dev/null) || { echo "land: queue marker failed: cannot read HEAD"; return 0; }
  printf '%s\n\n%s\n' "Landing queued (ADR 0078 d2): $sha" \
    "The landing carrier merges this PR at \`$(printf '%s' "$sha" | cut -c1-12)\` once it is green and clean, following GitHub's update-branch and its own conflict merges; a later plain or --hold land.sh call withdraws it." > "$tmpd/queued"
  out=$(bounded gh api --method POST "repos/$slug/issues/$n/comments" -F "body=@$tmpd/queued" 2>&1 >/dev/null); rc=$?
  printf '%s\n' "$out" > "$tmpd/qm.err"
  net_rc "$rc" "queue marker" optional "$tmpd/qm.err"; rc=$?
  if [ "$rc" = 0 ]; then echo "land: queue marker $sha"; else echo "land: queue marker failed: $NET_ERR"; fi
}

# own_withdraw_queue: a plain or --hold call withdraws a live `Landing queued` marker, whatever head it names, before
# anything is pushed. The comments are read through `land-carrier.py marker` (the one copy of the marker grammar); on
# `queued <S>` it posts `Landing withdrawn (ADR 0078 d2): <S>`. Fail closed: a read (gh, or a land-carrier.py missing
# or failing) or a post that fails returns 1 with NET_ERR saying why.
own_withdraw_queue() {
  local out rc s
  out=$(bounded gh api --paginate "repos/$slug/issues/$n/comments?per_page=100" 2>"$tmpd/cms.err"); rc=$?
  net_rc "$rc" "comments read" required "$tmpd/cms.err"; rc=$?
  [ "$rc" = 0 ] || return 1
  s=$(printf '%s' "$out" | python3 "$here/land-carrier.py" marker --login "$me" 2>"$tmpd/mk.err"); rc=$?
  if [ "$rc" != 0 ]; then NET_ERR="cannot read the queue marker: $(first_line "$tmpd/mk.err")"; [ -s "$tmpd/mk.err" ] || NET_ERR="cannot read the queue marker: exit $rc"; return 1; fi
  case $s in
    none) return 0 ;;
    "queued "*) s=${s#queued } ;;
    *) NET_ERR="cannot read the queue marker: unexpected '$s'"; return 1 ;;
  esac
  printf '%s\n\n%s\n' "Landing withdrawn (ADR 0078 d2): $s" \
    "A later land.sh call on this branch withdrew the queue: the landing carrier no longer merges this PR." > "$tmpd/withdrawn"
  out=$(bounded gh api --method POST "repos/$slug/issues/$n/comments" -F "body=@$tmpd/withdrawn" 2>&1 >/dev/null); rc=$?
  printf '%s\n' "$out" > "$tmpd/wd.err"
  net_rc "$rc" "queue withdrawal" required "$tmpd/wd.err"; rc=$?
  [ "$rc" = 0 ] || return 1
  echo "land: queue withdrawn ($s)"
}

# up_name: <B>'s upstream as <remote>/<branch>, or none.
up_name() {
  local r m
  r=$(git config "branch.$B.remote"); m=$(git config "branch.$B.merge")
  if [ -n "$r" ] && [ -n "$m" ]; then printf '%s/%s\n' "$r" "${m#refs/heads/}"; else echo none; fi
}

# restore_upstream: undo the plain call's review base. Only an upstream at origin/<d> is touched.
restore_upstream() {
  [ -n "$d" ] && [ "$B" != "$d" ] || return 0
  [ "$(git config "branch.$B.remote")" = origin ] && [ "$(git config "branch.$B.merge")" = "refs/heads/$d" ] || return 0
  git config "branch.$B.merge" "refs/heads/$B" && echo "land: upstream origin/$B (was origin/$d)"
}

# own_pr_list <state>: OWN_HIT from one bounded lookup; 1 on failure (NET_ERR), 124 on the deadline.
own_pr_list() {
  local out rc
  out=$(bounded gh pr list -R "$slug" --state "$1" --head "$B" --limit 30 --json number,url,state,headRefName,headRefOid,isCrossRepository,author,autoMergeRequest 2>"$tmpd/list.err"); rc=$?
  net_rc "$rc" "PR lookup" required "$tmpd/list.err"; rc=$?
  [ "$rc" = 124 ] && return 124
  [ "$rc" = 0 ] || return 1
  OWN_HIT=$(printf '%s' "$out" | python3 -c "$LAND_OWN_PR_FILTER" "$B") || { NET_ERR="bad JSON from the PR list"; return 1; }
  return 0
}

# ck_get <sha> <tag>: <sha>'s check-runs and combined status into $tmpd/<tag>.cr and .st. 1 on failure.
ck_get() {
  local out rc
  out=$(bounded gh api "repos/$slug/commits/$1/check-runs?per_page=100" 2>"$tmpd/ck.err"); rc=$?
  net_rc "$rc" checks required "$tmpd/ck.err" || return 1
  printf '%s\n' "$out" > "$tmpd/$2.cr"
  out=$(bounded gh api "repos/$slug/commits/$1/status" 2>"$tmpd/ck.err"); rc=$?
  net_rc "$rc" checks required "$tmpd/ck.err" || return 1
  printf '%s\n' "$out" > "$tmpd/$2.st"
}

# own_digest: fresh-review's Step 1 diff6, byte for byte, with @{upstream} as the plain call just set it.
own_digest() {
  local up
  local -a fmt
  up="$(git rev-parse --abbrev-ref '@{upstream}' 2>/dev/null || true)"
  fmt=(-c '%n %s %Y'); stat -c %n -- "$top" >/dev/null 2>&1 || fmt=(-f '%N %z %m')
  { git -C "$top" diff HEAD -- . ':!docs/reviews'
    [ -n "$up" ] && git -C "$top" diff "$up...HEAD" -- . ':!docs/reviews'
    git -C "$top" ls-files --others --exclude-standard -z -- . ':!docs/reviews' \
      | (cd "$top" && xargs -0 -r stat ${fmt[@]+"${fmt[@]}"} --) \
      | LC_ALL=C sort
  } | shasum -a 1 | cut -c1-6
}

# tree_line: `land: tree dirty: <up to 5 paths>` for any change or untracked file outside docs/reviews/
# (ignored files never count), else `land: digest <diff6>`.
tree_line() {
  local st paths n
  st=$(git status --porcelain --untracked-files=all -- . ':!docs/reviews' 2>"$tmpd/st.err") \
    || { echo "land: tree dirty: (git status failed: $(first_line "$tmpd/st.err"))"; return 0; }
  if [ -n "$st" ]; then
    n=$(printf '%s\n' "$st" | grep -c .)
    paths=$(printf '%s\n' "$st" | head -n 5 | cut -c4- | awk 'NR > 1 { printf ", " } { printf "%s", $0 }')
    [ "$n" -gt 5 ] && paths="$paths (+$((n - 5)) more)"
    echo "land: tree dirty: $paths"
  else
    echo "land: digest $(own_digest)"
  fi
}

# scratch_merge <old> <theirs>: merge <theirs> into <old> once with a merge commit, in a detached scratch
# worktree with hooks off, so the main tree, index and branch are untouched. Writes the tip to
# $tmpd/merged. 1 = conflict.
scratch_merge() (
  wtroot=$(mktemp -d "${TMPDIR:-/tmp}/land-wt.XXXXXX") || exit 3
  wt=$wtroot/wt
  trap 'git worktree remove --force "$wt" >/dev/null 2>&1; rm -rf "$wtroot"; git worktree prune >/dev/null 2>&1' EXIT
  GIT_LFS_SKIP_SMUDGE=1 git -c core.hooksPath=/dev/null worktree add -q --detach "$wt" "$1" 2>"$tmpd/wt.err" || exit 3
  if ! git -C "$wt" -c core.hooksPath=/dev/null merge -q --no-ff --no-edit "$2" >"$tmpd/mg.err" 2>&1; then
    cat "$tmpd/mg.err"
    git -C "$wt" merge --abort >/dev/null 2>&1
    exit 1
  fi
  git -C "$wt" rev-parse HEAD > "$tmpd/merged" || exit 3
  exit 0
)

# own_rounds: --queue's and --hold's one run of fresh-review's review-round recorder (the header's review rounds),
# from own_finish. It never reads $od (set only after O3): it works the base out itself. Local work only, so
# never `bounded`: lc_bounded under its own LAND_RECORD_TIMEOUT, outside LAND_DEADLINE. Its outcome is a stderr line only:
# always returns 0.
own_rounds() {
  local rr=${THREAD_REVIEW_ROUND:-$HOME/.agents/skills/fresh-review/scripts/review-round.py} rb rc w
  [ -n "$d" ] || { echo "land: review rounds not recorded (no default branch)"; return 0; }
  [ "$B" != "$d" ] || { echo "land: review rounds not recorded (on $d, the default branch)"; return 0; }
  rb="refs/remotes/origin/$d"
  git rev-parse -q --verify "$rb^{commit}" >/dev/null || { echo "land: review rounds not recorded (no origin/$d)"; return 0; }
  # The recorder walks with --full-history; so does this check. A failing rev-list leaves it to the recorder.
  if w=$(git rev-list -n 1 --full-history "$rb..HEAD" -- docs/reviews/ 2>/dev/null) && [ -z "$w" ]; then
    echo "land: review rounds: none on $B"; return 0
  fi
  if [ ! -f "$rr" ] || [ ! -r "$rr" ]; then
    echo "land: review rounds not recorded (no recorder at $rr)"; return 0
  fi
  lc_bounded "$LAND_RECORD_TIMEOUT" python3 "$rr" --repo "$top" --base "$rb" --branch-docs 2>"$tmpd/rr.err"; rc=$?
  cat "$tmpd/rr.err"
  case $rc in
    0)
      w=$(grep -m 1 '^review-round: warning:' "$tmpd/rr.err" | cut -c1-200)
      if [ -n "$w" ]; then echo "land: review rounds not all recorded ($w)"; else echo "land: recorded review rounds"; fi ;;
    142) echo "land: review rounds not recorded (timed out)" ;;
    *) echo "land: review rounds not recorded (recorder exit $rc)" ;;
  esac
  return 0
}

# budget_ids <R>: --fixed-at-budget's round (the header). The ids of the `## Confirm` rows (outside a fence) whose last
# cell is `blocking`, in every review doc a commit in <R>..HEAD (^origin/<d>, --full-history, so a merge whose other
# parent left docs/reviews/ as it was never hides <B>'s side) touched whose latest version there says
# `mode: code`, `round:` 3 or more and a `head:` of 7 or more hex characters that <R> starts with, go to
# $tmpd/blocking, one bare id (`1`, `A1`) a line, a doc's ids only once the whole doc qualifies; those docs' paths to
# BUDGET_DOC, space-joined. A doc at such a head that says `chain: decision-record` qualifies at `round:` 1 or more while
# decision_only passes on every path <B> changes (awk's DR; a git failure fails it). 1 when none qualifies, with
# BUDGET_NOTDR set when a marked doc would have but for that test, whose miss is in DR_BAD.
budget_ids() {
  local r=$1 p c v rc dr=
  BUDGET_DOC=; BUDGET_NOTDR=; DR_BAD=; : > "$tmpd/blocking"
  git diff --name-only -z --no-renames "$od...HEAD" > "$tmpd/brpaths" && decision_only < "$tmpd/brpaths" && dr=1
  while IFS= read -r p; do
    review_doc "$p" || continue
    v=
    for c in $(git rev-list --full-history --no-merges "$r..HEAD" "^$od" -- "$p"); do
      git cat-file -e "$c:$p" 2>/dev/null && { v=$c; break; }
    done
    [ -n "$v" ] && git show "$v:$p" > "$tmpd/bdoc" 2>/dev/null || continue
    R=$r DR=$dr awk -v sq="'" "$FM_AWK"'
         { sub(/\r$/, "") }
         NR == 1 { if ($0 != "---") { bad = 1; exit } fm = 1; next }
         fm && $0 == "---" { fm = 0; next }
         fm { fm_kv($0); f[FM_K] = FM_V; next }
         /^[ \t]*(```|~~~)/ { fence = !fence; next }
         fence { next }
         /^## / { on = ($0 ~ /^## Confirm[ \t]*$/); next }
         on && /^[ \t]*\|/ { l = $0; sub(/[ \t]+$/, "", l); sub(/\|$/, "", l); n = split(l, a, "|")
                              c = a[n]; gsub(/^[ \t`*]+|[ \t`*]+$/, "", c)
                              i = a[2]; gsub(/[ \t`*#]/, "", i)
                              if (c == "blocking" && i ~ /^[A-Za-z0-9]+$/) print i }
         END { h = f["head"]
               if (bad || fm || f["mode"] != "code" || f["round"] !~ /^[0-9]+$/) exit 1
               if (h !~ /^[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]+$/ || index(ENVIRON["R"], h) != 1) exit 1
               if (f["round"] + 0 >= 3) exit 0
               if (f["chain"] != "decision-record" || f["round"] + 0 < 1) exit 1
               if (ENVIRON["DR"] != "1") exit 3 }' \
      "$tmpd/bdoc" > "$tmpd/bids"; rc=$?
    [ "$rc" = 3 ] && BUDGET_NOTDR=1
    [ "$rc" = 0 ] || continue
    cat "$tmpd/bids" >> "$tmpd/blocking"
    BUDGET_DOC="$BUDGET_DOC${BUDGET_DOC:+ }$p"
  done < <(git -c core.quotePath=false log --full-history --no-merges --format= --name-only --no-renames "$r..HEAD" "^$od" -- docs/reviews/ | LC_ALL=C sort -u)
  [ -n "$BUDGET_DOC" ] || return 1
  BUDGET_NOTDR=
}

# budget_fixed <commit>: <commit>'s message carries a `Fixes-finding:` trailer (any case) naming one or more `#<id>`,
# and every id it names is in $tmpd/blocking.
budget_fixed() {
  local ids
  ids=$(git log -1 --format=%B "$1" | sed -n 's/^[Ff][Ii][Xx][Ee][Ss]-[Ff][Ii][Nn][Dd][Ii][Nn][Gg]:[[:space:]]*//p' \
        | grep -oE '#[A-Za-z0-9]+' | cut -c2-)
  [ -n "$ids" ] || return 1
  printf '%s\n' "$ids" | grep -vxF -f "$tmpd/blocking" >/dev/null && return 1
  return 0
}

# subjects <rev>…: the first three commit subjects, `; `-joined, with (+N more).
subjects() {
  local c s= i=0
  for c in "$@"; do
    [ "$i" -ge 3 ] && break
    s="$s${s:+; }$(git log -1 --format=%s "$c")"; i=$((i + 1))
  done
  [ "$#" -gt 3 ] && s="$s (+$(($# - 3)) more)"
  printf '%s\n' "$s"
}

own_main() {
  local B= act= rev= note= fixed= repo top b bref d= slug tmpd out rc m od ob own_restore= own_ref=
  local GREEN_KIND=hold GREEN_SHA= GREEN_WHY=
  local state n= url= login auto me R H R7= H7= st infra res prot wf fixedn=0
  while [ $# -gt 0 ]; do
    case $1 in
      --branch) [ $# -ge 2 ] && [ -n "$2" ] || usage; B=$2; shift 2 ;;
      --queue|--hold) [ -z "$act" ] || usage; act=$1; shift ;;
      --reviewed) [ $# -ge 2 ] && [ -n "$2" ] || usage; rev=$2; shift 2 ;;
      --fixed-at-budget) fixed=1; shift ;;
      -F) [ $# -ge 2 ] && [ -n "$2" ] || usage; note=$2; shift 2 ;;
      --) shift; break ;;
      -*) usage ;;
      *) break ;;
    esac
  done
  [ $# -eq 1 ] && [ -n "$1" ] && [ -n "$B" ] || usage
  case $B in -*) usage ;; esac
  repo=$1
  case $act in
    --queue) [ -n "$rev" ] && [ -z "$note" ] || usage ;;
    --hold) [ -n "$note" ] && [ -z "$rev" ] && [ -z "$fixed" ] || usage ;;
    *) [ -z "$rev" ] && [ -z "$note" ] && [ -z "$fixed" ] || usage ;;
  esac
  if [ -n "$note" ]; then
    [ -f "$note" ] && [ -r "$note" ] || { echo "land: diagnosis file not readable: $note"; exit 2; }
  fi

  tmpd=$(mktemp -d "${TMPDIR:-/tmp}/land.XXXXXX") || { result "stuck: cannot create temp dir"; exit 1; }
  trap 'rm -rf "$tmpd"; [ -z "$own_ref" ] || git update-ref -d "$own_ref" >/dev/null 2>&1' EXIT
  . "$here/live-checkout.sh" 2>/dev/null
  [ "$(type -t lc_loaded 2>/dev/null)" = function ] || { result "stuck: cannot load $here/live-checkout.sh"; exit 1; }

  # ---- O1. Preflight, local only; no upstream is touched on these ---------------------------------------
  phys "$repo"; [ $? = 1 ] && { result "stuck: cannot resolve $repo"; exit 1; }
  top=$(git -C "$PHYS_ANC" rev-parse --show-toplevel 2>"$tmpd/top.err") && [ -n "$top" ] \
    || { result "stuck: not a git work tree: $(first_line "$tmpd/top.err")"; exit 1; }
  top=$(cd "$top" && pwd -P) && cd "$top" || { result "stuck: cannot enter $top"; exit 1; }
  bref=$(git symbolic-ref -q HEAD) || { result "stuck: detached HEAD"; exit 1; }
  b=${bref#refs/heads/}
  if m=$(lc_op "$top"); then result "stuck: half-applied operation ($m)"; exit 1; fi
  [ "$b" = "$B" ] || { result "stuck: checkout moved: on $b, not $B"; exit 1; }
  git rev-parse -q --verify HEAD >/dev/null || { result "stuck: $B has no commits"; exit 1; }
  lc_ssh_rule "$top"
  own_restore=1
  d=$(git symbolic-ref -q refs/remotes/origin/HEAD 2>/dev/null) && d=${d#refs/remotes/origin/}

  # ---- O2. Route, local only ------------------------------------------------------------------------------
  route_class "$top"
  case $RC_CLASS in
    deferred) own_finish "not landed: $RC_REASON" 0 ;;
    pending) own_finish "stuck: $RC_REASON" 1 ;;
  esac
  slug=$(origin_slug "$(git remote get-url origin 2>/dev/null)") || own_finish "stuck: origin is not a GitHub slug" 1

  # ---- O3. The default branch; the own branch is never it -----------------------------------------------
  if [ -z "$d" ]; then
    out=$(bounded git ls-remote --symref origin HEAD 2>"$tmpd/lsr.err"); rc=$?
    net_rc "$rc" ls-remote required "$tmpd/lsr.err" git; rc=$?
    [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
    [ "$rc" = 0 ] || own_finish "stuck: default branch unresolved: $NET_ERR" 1
    d=$(printf '%s\n' "$out" | awk '/^ref:/ { sub("refs/heads/", "", $2); print $2; exit }')
    [ -n "$d" ] || own_finish "stuck: default branch unresolved: origin sent no HEAD symref" 1
  fi
  [ "$B" = "$d" ] && own_finish "not landed: on $d, the default branch" 0
  od="refs/remotes/origin/$d"; ob="refs/remotes/origin/$B"

  # ---- O4. Refresh origin/<d> and origin/<B> --------------------------------------------------------------
  lc_fetch "$top" "$d" bounded 2>"$tmpd/fetch.err"; rc=$?
  net_rc "$rc" fetch required "$tmpd/fetch.err" git; rc=$?
  [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || own_finish "stuck: cannot fetch origin/$d: $NET_ERR" 1
  out=$(bounded git ls-remote origin "refs/heads/$B" 2>"$tmpd/lsb.err"); rc=$?
  net_rc "$rc" ls-remote required "$tmpd/lsb.err" git; rc=$?
  [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || own_finish "stuck: cannot read origin/$B: $NET_ERR" 1
  if [ -n "$out" ]; then
    lc_fetch "$top" "$B" bounded 2>"$tmpd/fetch.err"; rc=$?
    net_rc "$rc" fetch required "$tmpd/fetch.err" git; rc=$?
    [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
    [ "$rc" = 0 ] || own_finish "stuck: cannot fetch origin/$B: $NET_ERR" 1
  elif git rev-parse -q --verify "$ob" >/dev/null; then
    git update-ref -d "$ob"
  fi
  echo "land: base $(git rev-parse "$od")"
  echo "land: head $(git rev-parse HEAD)"

  # ---- O5. A bare `git push` must never send <B> to <d> while the review base is origin/<d> ---------------
  m=$(git config push.default)
  case $m in upstream|tracking) own_finish "stuck: push.default=$m would push $B to $d" 1 ;; esac

  # ---- O6. Anything to land? ----------------------------------------------------------------------------
  git merge-base HEAD "$od" >/dev/null 2>&1 || own_finish "stuck: $B has no common history with origin/$d" 1
  if [ -z "$(git rev-list -n 1 "$od..HEAD")" ]; then
    echo "land: nothing to land"
    own_finish landed 0
  fi

  # ---- O7. Push access (S8) -------------------------------------------------------------------------------
  out=$(bounded gh api "repos/$slug" --jq '.permissions.push | tostring' 2>"$tmpd/acc.err"); rc=$?
  net_rc "$rc" "push access" required "$tmpd/acc.err"; rc=$?
  [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || own_finish "stuck: cannot read push access: $NET_ERR" 1
  case $out in
    true) ;;
    false) own_finish "not landed: no push access" 0 ;;
    *) own_finish "stuck: push access unknown (token lacks permissions)" 1 ;;
  esac

  # ---- O8. The PR for <B>: the newest same-repo PR with exactly that head decides --------------------------
  OWN_HIT=
  own_pr_list all; rc=$?
  [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || own_finish "stuck: cannot look up the PR for $B: $NET_ERR" 1
  IFS=$'\x1f' read -r state n url login auto <<EOF
$OWN_HIT
EOF
  case $state in
    OPEN)
      out=$(bounded gh api user --jq .login 2>"$tmpd/me.err"); rc=$?
      net_rc "$rc" "user lookup" required "$tmpd/me.err"; rc=$?
      [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
      [ "$rc" = 0 ] || own_finish "stuck: cannot read the GitHub login: $NET_ERR" 1
      me=$out
      [ -n "$login" ] && [ "$login" = "$me" ] || own_finish "not landed: PR $url belongs to ${login:-an unknown author}" 0
      if [ "$auto" = 1 ] && [ "$act" != --queue ]; then
        bounded gh pr merge "$n" -R "$slug" --disable-auto 2>"$tmpd/dis.err"; rc=$?
        net_rc "$rc" "auto-merge off" required "$tmpd/dis.err"; rc=$?
        [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
        [ "$rc" = 0 ] || own_finish "stuck: cannot switch auto-merge off on $url: $NET_ERR" 1
        echo "land: auto-merge off"
      fi
      # Like auto-merge, a queue marker is withdrawn before O9-O11 can push anything (ADR 0078 d2).
      if [ "$act" != --queue ]; then
        own_withdraw_queue || own_finish "stuck: queue withdrawal failed: $NET_ERR" 1
      fi
      ;;
    MERGED)
      own_ref=refs/land/pr-head
      bounded git fetch --no-tags --no-write-fetch-head origin "+refs/pull/$n/head:$own_ref" 2>"$tmpd/fetch.err"; rc=$?
      net_rc "$rc" fetch required "$tmpd/fetch.err" git; rc=$?
      [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
      [ "$rc" = 0 ] || own_finish "stuck: cannot fetch the head of $url: $NET_ERR" 1
      if git merge-base --is-ancestor HEAD "$own_ref"; then
        echo "land: merged in $url"
        own_finish landed 0
      fi
      n=; url=
      ;;
    CLOSED) own_finish "stuck: PR $url for $B was closed unmerged" 1 ;;
    *) n=; url= ;;
  esac

  # ---- O9. Reconcile with origin/<B>: fast-forward, or merge update-branch's commits; never force ----------
  if git rev-parse -q --verify "$ob" >/dev/null && ! git merge-base --is-ancestor "$ob" HEAD; then
    # origin/<B> carries origin/<d> commits HEAD lacks (update-branch's merges): a live checkout of a repo that
    # publishes a Green tip takes them only up to it (ADR 0084 d1; green_read).
    local mb mbs=
    for mb in $(git merge-base -a "$ob" "$od" 2>/dev/null); do   # -a: every merge base (a read)
      git merge-base --is-ancestor "$mb" HEAD || mbs="$mbs $mb"
    done
    if [ -n "$mbs" ]; then
      green_read
      case $GREEN_KIND in
        green)
          for mb in $mbs; do
            git merge-base --is-ancestor "$mb" "$GREEN_SHA" \
              || own_finish "stuck: origin/$B carries origin/$d commits past the Green tip ($(printf '%s' "$mb" | cut -c1-12), not at $(printf '%s' "$GREEN_SHA" | cut -c1-12)): the checkout runs live; land $B from a worktree (ADR 0084)" 1
          done ;;
        hold) own_finish "stuck: no move: $GREEN_WHY: the checkout runs live; land $B from a worktree (ADR 0084)" 1 ;;
      esac
    fi
    if git merge-base --is-ancestor HEAD "$ob"; then
      # Strictly behind (the guard above): live-checkout.sh's lc_ff, the overlap first, so a refusal over a local
      # change runs no merge and leaves ORIG_HEAD alone.
      out=$(lc_ff "$top" "$B"); rc=$?
      case $rc in
        0) ;;
        3) own_finish "stuck: ff refused: local changes overlap origin/$B ($out)" 1 ;;
        *) own_finish "stuck: ff refused: $out" 1 ;;
      esac
    else
      out=$(git rev-list --no-merges "HEAD..$ob" "^$od")
      if [ -n "$out" ]; then
        own_finish "stuck: origin/$B has commits this checkout lacks: $(subjects $out)" 1
      fi
      H=$(git rev-parse HEAD)
      [ $((LAND_DEADLINE - SECONDS)) -ge 1 ] || own_finish "stuck: deadline passed before the merge" 1
      scratch_merge "$H" "$ob"; rc=$?
      [ "$rc" = 1 ] && own_finish "stuck: merge conflict with origin/$B" 1
      [ "$rc" = 0 ] || own_finish "stuck: merge failed: $(first_line "$tmpd/wt.err")" 1
      move_branch "$H" "$(cat "$tmpd/merged")" "land: merge origin/$B"; rc=$?
      [ "$rc" = 1 ] && own_finish "stuck: merge refused: $MOVE_ERR" 1
      [ "$rc" = 0 ] || own_finish "stuck: branch moved during landing" 1
    fi
    echo "land: head $(git rev-parse HEAD) (reconciled with origin/$B)"
  fi

  # ---- O10. --queue: every commit after the reviewed one touches only docs/reviews/, or carries its reproduction
  # (--fixed-at-budget, the header; a decision record's marked round is the budget's while decision_only passes on <B>,
  # and its commits read as unreviewed once it does not), and every merge after it resolves nothing by hand ---------
  if [ "$act" = --queue ]; then
    R=$(git rev-parse -q --verify "$rev^{commit}") || own_finish "stuck: reviewed commit $rev not found" 1
    R7=$(printf '%s' "$R" | cut -c1-7)
    git merge-base --is-ancestor "$R" HEAD || own_finish "stuck: reviewed commit $R7 is not on $B" 1
    local c f st bad= del= mrg= code add
    BUDGET_DOC=; BUDGET_NOTDR=
    for c in $(git rev-list --no-merges "$R..HEAD" "^$od"); do
      code= add=
      while IFS= read -r -d '' st && IFS= read -r -d '' f; do
        case $f in docs/reviews/*) continue ;; esac
        if [ -n "$fixed" ] && closeout_top "$f"; then continue; fi
        code=1
        case $st in A|M|T) add=1 ;; esac
      done < <(git diff-tree --no-commit-id --name-status -r -z --root "$c")
      [ -n "$code" ] || continue
      if [ -n "$fixed" ] && [ -z "$BUDGET_NOTDR" ]; then
        if [ -z "$BUDGET_DOC" ]; then
          budget_ids "$R" || [ -n "$BUDGET_NOTDR" ] \
            || own_finish "stuck: --fixed-at-budget: no round-3 code review doc for $R7 on $B" 1
        fi
        if [ -z "$BUDGET_NOTDR" ] && budget_fixed "$c"; then
          if [ -n "$add" ]; then fixedn=$((fixedn + 1)); else del="$del $c"; fi
          continue
        fi
      fi
      bad="$bad $c"
    done
    # A merge after R is read by hand-merges.py (git 2.38+): the paths git's automatic merge of its two parents
    # conflicts on, and those its tree differs on. None for a clean automatic merge; every resolution made by hand
    # (one side taken, an edit, an evil edit, a binary kept as ours, a modify/delete left in the tree) names its
    # paths, so a resolution no round reviewed never rides.
    for c in $(git rev-list --merges "$R..HEAD" "^$od"); do
      python3 "$here/hand-merges.py" --repo "$top" "$c" > "$tmpd/rd" 2>"$tmpd/rd.err" \
        || own_finish "stuck: cannot read merge $(printf '%s' "$c" | cut -c1-7): $(first_line "$tmpd/rd.err")" 1
      while IFS= read -r -d '' f; do
        case $f in ''|docs/reviews/*) continue ;; esac
        if [ -n "$fixed" ] && closeout_top "$f"; then continue; fi
        mrg="$mrg $c"; break
      done < "$tmpd/rd"
    done
    if [ -n "$BUDGET_NOTDR" ]; then
      own_finish "stuck: unreviewed commits after $R7: $(subjects $bad) (chain: decision-record, but $B changes ${DR_BAD:-no decision record})" 1
    elif [ -n "$fixed" ]; then
      [ -n "$bad" ] && own_finish "stuck: commits after $R7 name no blocking finding of the budget round (Fixes-finding: #<n>): $(subjects $bad)" 1
      [ -n "$del" ] && own_finish "stuck: commits after $R7 only delete paths, which fixes no blocking finding: $(subjects $del)" 1
    elif [ -n "$bad" ]; then
      own_finish "stuck: unreviewed commits after $R7: $(subjects $bad)" 1
    fi
    [ -n "$mrg" ] && own_finish "stuck: merges after $R7 resolve code no round reviewed: $(subjects $mrg)" 1
    [ "$fixedn" = 0 ] || echo "land: fixed at the budget: $fixedn commit(s) after $R7 ($BUDGET_DOC)"
  fi

  # ---- O11. Push <B> to itself: never forced, never setting an upstream -----------------------------------
  bounded git push origin "refs/heads/$B:refs/heads/$B" 2>"$tmpd/push.err"; rc=$?
  net_rc "$rc" push required "$tmpd/push.err" git; rc=$?
  [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || own_finish "stuck: push refused: $NET_ERR" 1

  # ---- O12. Open the PR when there is none, and label it --------------------------------------------------
  if [ -z "$n" ]; then
    local title body=$tmpd/body cerr
    title=$(git log --reverse --no-merges --format=%s "$od..HEAD" | head -n 1)
    printf '%s\n' "Own-branch landing for \`$B\` (ADR 0028 § 2): reviewed by /fresh-review before its merge is queued." > "$body"
    out=$(bounded gh api --method POST "repos/$slug/pulls" -f "title=$title" -f "head=$B" -f "base=$d" \
          -F "body=@$body" --jq '[.number,.html_url]|@tsv' 2>"$tmpd/create.err"); rc=$?
    net_rc "$rc" "PR create" required "$tmpd/create.err"; rc=$?
    if [ "$rc" = 0 ]; then
      IFS=$'\t' read -r n url <<EOF
$out
EOF
    else
      cerr=$NET_ERR; OWN_HIT=
      own_pr_list open; rc=$?
      IFS=$'\x1f' read -r state n url login auto <<EOF
$OWN_HIT
EOF
      [ "$rc" = 0 ] && [ "$state" = OPEN ] || own_finish "stuck: pr create failed: $cerr" 1
    fi
    [ -n "$n" ] && [ -n "$url" ] || own_finish "stuck: pr create failed: no PR number in the reply" 1
  fi
  label_landing "$n"

  # ---- O13. The action --------------------------------------------------------------------------------------
  case $act in
    --hold)
      { printf '%s\n\n' 'Landing held (ADR 0028 § 3)'; cat "$note"; } > "$tmpd/hold"
      out=$(bounded gh api --method POST "repos/$slug/issues/$n/comments" -F "body=@$tmpd/hold" 2>&1 >/dev/null); rc=$?
      printf '%s\n' "$out" > "$tmpd/cm.err"
      net_rc "$rc" comment optional "$tmpd/cm.err"; rc=$?
      [ "$rc" = 0 ] || echo "land: comment failed: $NET_ERR"
      own_finish "held $url" 0
      ;;
    --queue) ;;
    *)
      m=$(up_name)
      git config "branch.$B.remote" origin && git config "branch.$B.merge" "refs/heads/$d" \
        || own_finish "stuck: review base unresolved (git config failed)" 1
      [ "$(git rev-parse --symbolic-full-name "$B@{upstream}" 2>/dev/null)" = "$od" ] \
        || own_finish "stuck: review base unresolved" 1
      echo "land: upstream origin/$d (was $m)"
      own_restore=
      tree_line
      own_finish "pr open $url" 0
      ;;
  esac

  # --queue: protection (S10), then one snapshot of R and HEAD. No polling, no waiting.
  out=$(bounded gh api "repos/$slug/branches/$d" --jq .protected 2>"$tmpd/prot.err"); rc=$?
  net_rc "$rc" protection required "$tmpd/prot.err"; rc=$?
  [ "$rc" = 124 ] && own_finish "stuck: $NET_ERR" 1
  [ "$rc" = 0 ] || own_finish "stuck: cannot read branch protection: $NET_ERR" 1
  case $out in true|false) prot=$out ;; *) own_finish "stuck: cannot read branch protection: got '$out'" 1 ;; esac

  H=$(git rev-parse HEAD)
  ck_get "$H" h || own_finish "stuck: cannot read checks: $NET_ERR" 1
  local rf= rs=
  if [ "$R" != "$H" ]; then
    ck_get "$R" r || own_finish "stuck: cannot read checks: $NET_ERR" 1
    rf=$tmpd/r.cr; rs=$tmpd/r.st
  fi
  H7=$(printf '%s' "$H" | cut -c1-7)
  echo "land: checks read R $R7 H $H7"
  out=$(python3 -c "$LAND_CHECKS_PY" "$tmpd/h.cr" "$tmpd/h.st" "$rf" "$rs" "$fixedn") || own_finish "stuck: cannot read checks: bad JSON" 1
  st=; infra=
  local k v1 v2 v3
  while IFS=$'\x1f' read -r k v1 v2 v3; do
    case $k in
      FAIL) own_finish "ci failed: $v1 (failure${v2:+: $v2})${v3:+ $v3}" 0 ;;
      INFRA) infra=$v1 ;;
      STATE) st=$v1 ;;
    esac
  done <<EOF
$out
EOF
  [ -n "$infra" ] && echo "land: checks infra: $infra"
  if [ "$st" = empty ]; then
    wf=$(git ls-tree -r --name-only HEAD -- .github/workflows | grep -cE '\.ya?ml$')
    if [ "${wf:-0}" -gt 0 ]; then
      echo "land: checks none yet (ci: workflows)"; st=pending
    else
      ck_get "$(git rev-parse "$od")" base || own_finish "stuck: cannot read checks: $NET_ERR" 1
      out=$(python3 -c "$LAND_BASE_PY" "$tmpd/base.cr" "$tmpd/base.st") || own_finish "stuck: cannot read checks: bad JSON" 1
      if [ "$out" = 1 ]; then echo "land: checks none yet (ci: base)"; st=pending
      else echo "land: checks none (no ci)"; st=none
      fi
    fi
  fi

  res="queued: needs merge $url"
  if [ "$prot" = true ]; then
    bounded gh pr merge "$n" -R "$slug" --auto --merge 2>"$tmpd/merge.err"; rc=$?
    net_rc "$rc" merge optional "$tmpd/merge.err"; rc=$?
    if [ "$rc" = 0 ]; then
      res="queued $url"
    elif [ "$st" = green ] || [ "$st" = none ]; then
      own_direct_merge
    fi
    if ! git merge-base --is-ancestor "$od" HEAD; then
      bounded gh api --method PUT "repos/$slug/pulls/$n/update-branch" >/dev/null 2>"$tmpd/ub.err"; rc=$?
      net_rc "$rc" update-branch optional "$tmpd/ub.err"; rc=$?
      [ "$rc" = 1 ] && echo "land: update-branch failed: $NET_ERR"
    fi
    own_finish "$res" 0
  fi
  case $st in
    pending|infra) echo "land: checks $st"; own_finish "$res" 0 ;;
  esac
  own_direct_merge
  own_finish "$res" 0
}

# own_direct_merge: merge the PR now, as a merge commit. Success ends the run `landed`; a failure leaves
# $res at `queued: needs merge` with the reason on stderr.
own_direct_merge() {
  local rc
  bounded gh pr merge "$n" -R "$slug" --merge 2>"$tmpd/direct.err"; rc=$?
  net_rc "$rc" "direct merge" optional "$tmpd/direct.err"; rc=$?
  [ "$rc" = 0 ] && own_finish landed 0
  echo "land: merge failed: $NET_ERR"
}
# ==== end own-branch mode ====================================================================================

# ---- parent: run the body with fd 1 on stderr, then print its one result line ----------------------------
land_out=; land_rc=1
if LAND_RES=$(mktemp "${TMPDIR:-/tmp}/land-res.XXXXXX"); then
  trap 'rm -f "$LAND_RES"' EXIT
  ( exec 1>&2; main "$@" )
  land_rc=$?
  IFS= read -r land_out < "$LAND_RES"
  if [ -z "$land_out" ] && [ "$land_rc" != 2 ] && [ "${1:-}" != --origin-slug ]; then
    land_out="stuck: land.sh failed (no result, rc $land_rc)"; land_rc=1
  fi
else
  land_out="stuck: cannot create temp file"
fi
[ -n "$land_out" ] && printf '%s\n' "$land_out"
exit "$land_rc"
