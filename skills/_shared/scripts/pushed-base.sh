#!/usr/bin/env bash
# pushed-base.sh [--also <dir>]… <repoPath> <defaultBranch> [<cited-path>…] — the pushed-base dispatch
# blocker (skills/_shared/execution-fit.md § Dispatch blockers, p12-15). Rollout worktrees branch from a
# freshly fetched origin/<default>, and agents read only the task note, the rollout note and the repo (never
# THREAD.md), so anything that exists only in a local clone is invisible to them. Called only through the
# `# thread:pushed-base-check` snippet there (schedule § 0 and step 2, execute § 2.7); it lives in a script
# because Claude Code substitutes skill arguments into every positional `$N` in a SKILL.md body (p5-2).
#
# The clone set: <repoPath>'s toplevel first, then every candidate that is a work tree whose raw
# remote.origin.url (not `remote get-url`, which applies insteadOf) normalises to the same owner/name the
# merge-task way, de-duplicated by `pwd -P` toplevel. Candidates come from each `--also <dir>` (the project
# note's `Local:` path; an empty <dir> is a no-op, a non-clone is noted and skipped) and from every
# directory-source plugin marketplace in known_marketplaces.json, read through
# skills/execute/scripts/self-rollout-check.sh --list-dirs so that file stays the one registry parser (a
# registry entry for another repo is skipped silently). schedule § 0 and execute § 2.6 force a separate rollout clone exactly
# when repoPath is a directory-source marketplace, so the registry names the primary checkout exactly then.
#
# Every member is fetched with --prune (`origin/<b>` and `origin/close/*`, remote-tracking refs only; any
# failure is exit 2), each fetch under live-checkout.sh's lc_bounded (p39-22): its own process group, stdin from
# /dev/null, cut at PUSHED_BASE_FETCH_TIMEOUT seconds a member (60 when unset or empty; a non-integer or 0 reads as 1),
# a cut read as `fetch failed in <c>: timed out after <t>s`, and a TERM, INT or HUP to this script's group kills the
# fetch's group too. Then:
#   Block — a member whose local <b> is ahead of origin/<b> blocks (exit 3) when some of that content is not
#     on origin/<b>, with its `log --oneline` and a remedy built from close's repo-state.sh line when that
#     member's HEAD is <b> (queued / stranded / split, merge-task's three patterns), else a generic one; both
#     name the reset that drops the local copies once landed. Ahead commits whose content is already on
#     origin/<b> (no file they touch differs: a squash or cherry-picked PR) are a note naming that reset;
#     ahead commits touching only THREAD.md are a note. An ahead set touching no file blocks. A reset that
#     would move the primary checkout while an unsnapshotted rollout runs on it says to wait (primary-hold.sh,
#     ADR 0031; ADR 0043: a rollout on its Engine snapshot holds nothing). A member on <b> that waits on the
#     Green tip (skills/_shared/scripts/green-tip.py waits: a live checkout of a repo that publishes one, the
#     primary checkout of a directory-source marketplace among them; read locally) is named no reset: a reset to
#     origin/<b> would take live code past the Green tip (ADR 0084 d1), so the remedy says the Primary refresh's
#     repair drops the local copies, resetting it to the Green tip once the tip holds them. Every other member
#     keeps `reset --keep origin/<b>` (or `branch -f`, <b> not checked out).
#     A blocking member whose first-parent line holds a serial chain's land merge is also put to land-chain.py classify,
#     which names each commit no finished chain put there. When every blocking member's are all a finished chain's and no
#     member could not be read, stderr ends in one line per member, `pushed-base: chain-only: land-chain.py land --repo
#     <c> --branch <b> (finished: [[X]], …)`: what a rollout runs to land them (execution-fit.md § Pushed base). The exit
#     stays 3. With PUSHED_BASE_ROLLOUT set (execute § 2.7 exports its rollout note there), that rollout's owed mark is
#     written first (land-chain.py owe), the one thing this script writes outside a clone's tracking refs; when it cannot
#     be, owe's own line says so and no chain-only line is printed.
#   Clone-rooted (ADR 0042) — when <repoPath>'s toplevel is a rollout clone (`self-rollout-check.sh --in-place`
#     names its twin: every rollout scheduled after P26, and every self-rollout), the root keeps the rule above and
#     every other member is a peer: the in-place checkout, the primary checkout of a self-rollout among them. A
#     peer blocks only when its ahead commits touch a scoping cited path; any other ahead peer is one note naming
#     up to three of its commits (plus the ADR 0031 wait for a held primary). A cited path scopes a member when it
#     resolves there as the Warn half resolves it (relative paths and globs in every member, `~/` and absolute paths
#     only in the member that contains them, made member-relative; THREAD.md dropped) and is not an existing
#     directory in that member, its toplevel included: such a directory is noted once per member,
#     `cited directory <p> does not scope <member>'s ahead commits`, so a task body naming a repo root never
#     re-blocks every peer. With no cited paths (schedule § 0; execute § 2.7 when no not-yet-merged task cites one,
#     `reconcile-rollout.py cited`) no peer blocks.
#   Warn — each cited path on its own (never batched): a relative path in every member, an absolute or ~/
#     one in the member containing it (else a note). Per (member, path): `diff HEAD` + `diff --cached`
#     (uncommitted), `diff origin/<b>...HEAD` three-dot AND `diff origin/<b> HEAD` two-dot (committed on the
#     checked-out branch and still different from origin, so a squash-merged branch is silent) and
#     `ls-files --others --exclude-standard` (untracked). The work tree is never diffed against origin/<b>,
#     so a checkout behind origin stays silent. A git failure marks only that (member, path) pair. Branches
#     that are not checked out are not read (local <b> is covered by the block). THREAD.md is dropped.
#
# stdout: `pushed` on exit 0, else nothing · stderr: notes, WARN lines, the block report.
# Exit 0 pushed · 3 a local <b> ahead in some member · 2 usage error or the check failed.
# Always run as `bash "<path>"`. bash 3.2-compatible (macOS).
set -uo pipefail

# A caller's GIT_DIR & co. (a git hook exports them) would override -C and read another repo (p12-3).
for v in $(git rev-parse --local-env-vars 2>/dev/null); do case $v in GIT_CONFIG_COUNT|GIT_CONFIG_PARAMETERS) ;; *) unset "$v" ;; esac; done
export LC_ALL=C

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
. "$here/live-checkout.sh" 2>/dev/null   # lc_bounded (the fetch); lc_ahead_content, which the Primary refresh reads too
[ "$(type -t lc_loaded 2>/dev/null)" = function ] || { echo "pushed-base: cannot load $here/live-checkout.sh" >&2; exit 2; }
REPO_STATE="$here/../../close/scripts/repo-state.sh"
SELF_CHECK="$here/../../execute/scripts/self-rollout-check.sh"
LAND_CHAIN="$here/../../execute/scripts/land-chain.py"

usage() { echo "pushed-base: usage: pushed-base.sh [--also <dir>]… <repoPath> <defaultBranch> [<cited-path>…]" >&2; exit 2; }
note() { echo "pushed-base: note: $*" >&2; }
expand() { case "$1" in "~") printf '%s\n' "$HOME" ;; "~/"*) printf '%s\n' "$HOME/${1#\~/}" ;; *) printf '%s\n' "$1" ;; esac; }

also=()
while [ $# -gt 0 ] && [ "$1" = --also ]; do
  [ $# -ge 2 ] || usage
  [ -z "$2" ] || also+=("$2")
  shift 2
done
[ $# -ge 2 ] || usage
R=$1; b=$2; shift 2
[ -n "$R" ] && [ -n "$b" ] || usage
R=$(expand "$R")
[ "$(git -C "$R" rev-parse --is-inside-work-tree 2>/dev/null)" = true ] || { echo "pushed-base: $R is not a git work tree" >&2; exit 2; }
t=$(git -C "$R" rev-parse --show-toplevel 2>/dev/null) && top=$(cd "$t" 2>/dev/null && pwd -P) \
  || { echo "pushed-base: cannot resolve the toplevel of $R" >&2; exit 2; }

id_of() {  # id_of <clone>: owner/name from the raw origin URL, lowercased; nothing when it does not normalise
  local u
  u=$(git -C "$1" config --get remote.origin.url 2>/dev/null) || return 0
  case "$u" in *github.com:*) u=${u#*github.com:} ;; *github.com/*) u=${u#*github.com/} ;; *) return 0 ;; esac
  u=${u%/}; u=${u%.git}
  case "$u" in ?*/?*) printf '%s\n' "$u" | tr '[:upper:]' '[:lower:]' ;; esac
}
id=$(id_of "$top")

# ---- the clone set ------------------------------------------------------------------------------------
members=("$top")
candidate() {  # candidate <path> <also|registry>
  local p c t m
  p=$(expand "$1")
  if [ -d "$p" ] && t=$(git -C "$p" rev-parse --show-toplevel 2>/dev/null) && [ -n "$t" ] \
     && c=$(cd "$t" 2>/dev/null && pwd -P) && [ "$(id_of "$c")" = "$id" ]; then
    for m in "${members[@]}"; do [ "$m" = "$c" ] && return 0; done
    members+=("$c")
  elif [ "$2" = also ]; then
    note "$1 is not a clone of $id: skipped"
  fi
}
if [ -z "$id" ]; then
  [ ${#also[@]} -eq 0 ] || note "origin of $top does not name a GitHub owner/name: other clones not checked"
else
  for a in ${also[@]+"${also[@]}"}; do candidate "$a" also; done
  if [ -f "$SELF_CHECK" ]; then
    dirs=$(bash "$SELF_CHECK" --list-dirs); lrc=$?
    if [ "$lrc" -ne 0 ]; then
      note "self-rollout-check.sh --list-dirs exited $lrc: clones in the plugin marketplace registry not checked"
    elif [ -n "$dirs" ]; then
      while IFS= read -r d; do [ -n "$d" ] && candidate "$d" registry; done <<EOF
$dirs
EOF
    fi
  else
    note "self-rollout-check.sh not found at $SELF_CHECK: clones in the plugin marketplace registry not checked"
  fi
fi

# ---- clone-rooted: the root is a rollout clone (ADR 0042), so every other member is a peer ------------------
clone_rooted=0
if [ -f "$SELF_CHECK" ] && bash "$SELF_CHECK" --in-place "$top" >/dev/null 2>&1; then clone_rooted=1; fi

# ---- fetch every member: origin/<b> and origin/close/* (remote-tracking refs only) ---------------------
# --prune with explicit refspecs touches only those destinations: a close/… branch deleted on origin (its
# landing PR merged or closed) drops its tracking ref, so repo-state never reads its commits as queued.
# Each fetch is bounded (p39-22, the header): PUSHED_BASE_FETCH_TIMEOUT seconds a member, read as lc_bounded reads it.
ft=${PUSHED_BASE_FETCH_TIMEOUT:-60}
case $ft in ''|*[!0-9]*) ft=1 ;; *) ft=$((10#$ft)); [ "$ft" -ge 1 ] || ft=1 ;; esac
for c in "${members[@]}"; do
  e=$(lc_bounded "$ft" git -C "$c" fetch -q --prune origin "+refs/heads/$b:refs/remotes/origin/$b" "+refs/heads/close/*:refs/remotes/origin/close/*" 2>&1); frc=$?
  [ "$frc" -eq 0 ] && continue
  if [ "$frc" -eq 142 ]; then why="timed out after ${ft}s"
  else why=$(printf '%s\n' "$e" | head -n 1); [ -n "$why" ] || why="exit $frc"; fi
  echo "pushed-base: fetch failed in $c: $why" >&2
  exit 2
done

# ---- path helpers: the Warn half and the clone-rooted scoping resolve cited paths the same way ------------
resolve() {  # resolve <absolute path>: the deepest existing ancestor through `pwd -P`, plus the rest as written
  local p="$1" rest='' d
  while [ "${#p}" -gt 1 ] && [ "${p%/}" != "$p" ]; do p=${p%/}; done
  while [ -n "$p" ] && [ ! -d "$p" ]; do rest="/${p##*/}$rest"; p=${p%/*}; done
  [ -n "$p" ] || p=/
  d=$(cd "$p" 2>/dev/null && pwd -P) || d=$p
  [ "$d" = / ] && d=''
  printf '%s%s\n' "$d" "$rest"
}
within() {  # within <member> <resolved path>: prints the path relative to the member, or fails
  case "$2" in
    "$1") printf '.\n' ;;
    "$1"/*) case "/${2#"$1"/}/" in */../*) return 1 ;; esac; printf '%s\n' "${2#"$1"/}" ;;
    *) return 1 ;;
  esac
}
member_rel() {  # member_rel <member> <cited path as written>: the path relative to the member, or fail
  local q p
  q=$2; while [ "${#q}" -gt 1 ] && [ "${q%/}" != "$q" ]; do q=${q%/}; done
  [ "${q##*/}" = THREAD.md ] && return 1
  p=$(expand "$2")
  case "$p" in
    /*) within "$1" "$(resolve "$p")" ;;
    *) within "$1" "$(resolve "$1/$p")" ;;
  esac
}
peer_scoped() {  # peer_scoped <member> [<cited path>…]: 0 when the member's ahead commits touch a scoping cited path
  local m="$1" raw rel o; shift
  local -a specs=()
  for raw in "$@"; do
    [ -n "$raw" ] || continue
    rel=$(member_rel "$m" "$raw") || continue
    if [ "$rel" = . ] || [ -d "$m/$rel" ]; then
      note "cited directory $raw does not scope $m's ahead commits"
      continue
    fi
    specs+=("$rel")
  done
  [ ${#specs[@]} -gt 0 ] || return 1
  o=$(git -C "$m" -c core.quotePath=false diff --no-renames --name-only "$up...refs/heads/$b" -- "${specs[@]}" 2>/dev/null) || return 0
  [ -n "$o" ]
}

# ---- block: a member's local <b> ahead of origin/<b> --------------------------------------------------
# Ancestry alone over-counts: a commit landed by a squash or cherry-picked PR stays "ahead" for ever. So an
# ahead member blocks only when some of its content is not on origin/<b>: a file the ahead commits touch
# (merges included) differs between origin/<b> and local <b>. THREAD.md is set aside first. Landed content
# that origin/<b> has since changed blocks, and so does an ahead set that touches no file (empty commits,
# net-zero changes): with nothing to compare, the gate stays conservative. The test itself is live-checkout.sh's
# lc_ahead_content, which the Primary refresh's repair of a diverged primary reads too (ADR 0078 d4).
blocked=0 broken=0 unchained=0
chained=() finished=()   # the blocking members whose ahead commits are all a finished serial chain's, and its chains
up="refs/remotes/origin/$b"
reset_hint() {  # reset_hint <member>: the command that drops local <b>'s landed commits
  if [ "$(git -C "$1" symbolic-ref -q HEAD 2>/dev/null)" = "refs/heads/$b" ]; then
    printf 'git -C %q reset --keep origin/%s' "$1" "$b"
  else
    printf 'git -C %q branch -f %s origin/%s' "$1" "$b" "$b"
  fi
}
held_hint() {  # held_hint <member>: the wait a reset of the primary checkout needs (ADR 0031), else nothing
  local h
  h=$(bash "$here/primary-hold.sh" "$1" 2>/dev/null)
  [ -z "$h" ] || printf ' once no rollout runs on this primary checkout (ADR 0031; now: %s)' "$h"
}
waits_green() {  # waits_green <member>: 0 when it is on <b> and waits on the Green tip (green-tip.py waits, local)
  [ "$(git -C "$1" symbolic-ref -q HEAD 2>/dev/null)" = "refs/heads/$b" ] || return 1
  [ "$(python3 "$here/green-tip.py" waits --repo "$1" --branch "$b" 2>/dev/null)" = waits ]
}
# drops [<when>]: the clause that drops the current member's ($c) local copies of landed commits, <when> after its verb
# ($rh, $hh and $lw are the member's, set once per ahead member). One that waits on the Green tip is the Primary
# refresh's repair to reset (ADR 0084 d1), and its own hold covers ADR 0031's wait.
drops() {
  if [ "$lw" = 1 ]; then
    printf "the Primary refresh's repair drops the local copies%s, resetting %s to the Green tip once the tip holds them (ADR 0084 d1: a reset to origin/%s takes live code past the Green tip)" "${1:-}" "$c" "$b"
  else
    printf '`%s` drops the local copies%s%s' "$rh" "${1:-}" "$hh"
  fi
}
for c in "${members[@]}"; do
  git -C "$c" rev-parse -q --verify "refs/heads/$b" >/dev/null 2>&1 || continue
  # git's stderr passes through (it says why); a failure blocks, never skips.
  n=$(git -C "$c" rev-list --count "$up..refs/heads/$b") || {
    echo "pushed-base: cannot count $b against origin/$b in $c" >&2; broken=1; continue; }
  [ "$n" -gt 0 ] || continue
  hh=$(held_hint "$c")   # the wait a reset of this member needs, once per ahead member (ADR 0031)
  rh=$(reset_hint "$c"); lw=0; if waits_green "$c"; then lw=1; fi   # drops' reset, once per ahead member
  # The files the ahead commits touch (merge-base..<b>), and which of them differ from origin/<b> now.
  touched=() differ=() other=0 drc=
  while IFS= read -r -d '' r; do
    case "$r" in
      T*) touched+=("${r#T}") ;;
      D*) differ+=("${r#D}") ;;
      =*) drc=${r#=} ;;
    esac
  done < <(lc_ahead_content "$c" "$up" "refs/heads/$b")
  case $drc in
    0|3) ;;   # none of them differs, or nothing touched at all (which blocks below)
    1) [ ${#differ[@]} -gt 0 ] || other=1
       for f in ${differ[@]+"${differ[@]}"}; do [ "${f##*/}" = THREAD.md ] || other=1; done ;;
    *) other=1 ;;   # a failure blocks, never skips
  esac
  if [ ${#touched[@]} -gt 0 ] && [ "$other" = 0 ]; then
    only_thread=1
    for f in "${touched[@]}"; do [ "${f##*/}" = THREAD.md ] || only_thread=0; done
    if [ "$only_thread" = 1 ]; then
      note "local $b in $c is $n commit(s) ahead of origin/$b, touching only THREAD.md: not a blocker (agents never read THREAD.md)"
    elif [ ${#differ[@]} -gt 0 ]; then
      note "local $b in $c is $n commit(s) ahead of origin/$b, but beyond THREAD.md their content is already on origin/$b (landed by a squash or cherry-picked PR): not a blocker (agents never read THREAD.md)"
    else
      note "local $b in $c is $n commit(s) ahead of origin/$b, but their content is already on origin/$b (landed by a squash or cherry-picked PR): not a blocker; $(drops)"
    fi
    continue
  fi
  if [ "$clone_rooted" = 1 ] && [ "$c" != "$top" ] && ! peer_scoped "$c" "$@"; then
    shown=$(git -C "$c" log --no-decorate --format='%h %s' -n 3 "$up..refs/heads/$b" 2>/dev/null | paste -sd ';' - | sed 's/;/; /g')
    [ "$n" -le 3 ] || shown="$shown; …"
    note "local $b in $c is $n commit(s) ahead of origin/$b ($shown): $c is a peer of the clone-rooted Project root $top, and none of them touches a path a not-yet-merged task cites: not a blocker (ADR 0042); they land by PR as usual, and $(drops ' once they have')"
    continue
  fi
  blocked=1
  echo "pushed-base: local $b in $c is $n commit(s) ahead of origin/$b: rollout worktrees branch from origin/$b, so agents will not see them:" >&2
  git -C "$c" log --oneline --no-decorate "$up..refs/heads/$b" 2>&1 | sed 's/^/  /' >&2
  line=''
  if [ "$(git -C "$c" symbolic-ref -q HEAD 2>/dev/null)" = "refs/heads/$b" ] && [ -f "$REPO_STATE" ]; then
    raw=$(bash "$REPO_STATE" "$c" 2>/dev/null) || raw=''
    case "$raw" in "on $b, "*" not on origin/$b"*) line=$raw ;; esac
  fi
  if [ -n "$line" ]; then
    echo "pushed-base: $line" >&2
    case "$line" in
      *"queued in"*", "*" stranded") echo "pushed-base: remedy: wait for the landing PR for the queued ones; land the stranded ones on origin/$b by PR (ADR 0025), then re-run; once their content is on origin/$b (a squash merge included), $(drops)" >&2 ;;
      *"queued in"*) echo "pushed-base: remedy: a close/… landing PR already carries them: wait for GitHub to merge it, then re-run; do not open a second PR" >&2 ;;
      *) echo "pushed-base: remedy: land them on origin/$b by PR first ($b is PR-only, ADR 0025), then re-run; once their content is on origin/$b (a squash merge included), $(drops)" >&2 ;;
    esac
  else
    echo "pushed-base: remedy: land them on origin/$b by PR first (ADR 0025); if a close/… landing PR already carries them (git branch -r --contains <sha>), wait for it to merge and re-run instead; once their content is on origin/$b (a squash merge included), $(drops)" >&2
  fi
  # git alone first, so an ordinary block starts no classifier.
  if [ -n "$(git -C "$c" log -n 1 --first-parent --format=%h -F --grep='🔀 land: merge chain/' "$up..refs/heads/$b" 2>/dev/null)" ]; then
    said=$(python3 "$LAND_CHAIN" classify --repo "$c" --branch "$b"); crc=$?
    if [ "$crc" = 0 ] && [ -n "$said" ]; then
      chained+=("$c"); finished+=("$(printf '%s\n' "$said" | sed 's/.*/[[&]]/' | paste -sd ',' - | sed 's/,/, /g')")
      continue
    fi
    [ -z "$said" ] || printf '%s\n' "$said" >&2
  fi
  unchained=1
done
if [ ${#chained[@]} -gt 0 ] && [ "$unchained$broken" = 00 ]; then
  if [ -n "${PUSHED_BASE_ROLLOUT:-}" ]; then
    for c in "${chained[@]}"; do
      python3 "$LAND_CHAIN" owe --rollout "$PUSHED_BASE_ROLLOUT" --repo "$c" --branch "$b" || { chained=(); break; }
    done
  fi
  for i in ${chained[@]+"${!chained[@]}"}; do
    printf 'pushed-base: chain-only: land-chain.py land --repo %q --branch %q (finished: %s)\n' "${chained[$i]}" "$b" "${finished[$i]}" >&2
  done
fi
[ "$blocked" = 0 ] || exit 3
[ "$broken" = 0 ] || exit 2

# ---- warn: each cited path on its own ------------------------------------------------------------------
warns=''
cant() {  # cant <path> <loc> <git output>: that (member, path) pair only
  warns="$warns
pushed-base: WARN: $1$2: could not compare ($(printf '%s\n' "$3" | head -n 1))"
}
keep_in() {  # keep_in <lines> <allowed lines>: the non-empty lines of the first that appear in the second
  K="$2" awk 'BEGIN { n = split(ENVIRON["K"], a, "\n"); for (i = 1; i <= n; i++) if (a[i] != "") k[a[i]] = 1 }
              $0 != "" && ($0 in k)' <<EOF
$1
EOF
}
compare() {  # compare <member> <relpath>
  local m="$1" p="$2" loc='' o o2 br f kind what
  [ "$m" = "$top" ] || loc=" in $m"
  br=$(git -C "$m" symbolic-ref -q --short HEAD 2>/dev/null) || br='(detached HEAD)'
  for kind in head cached branch untracked; do
    case $kind in
      head)      o=$(git -C "$m" -c core.quotePath=false diff --no-renames --name-only HEAD -- "$p" 2>&1) ;;
      cached)    o=$(git -C "$m" -c core.quotePath=false diff --no-renames --name-only --cached -- "$p" 2>&1) ;;
      branch)    # committed on the branch (three-dot) AND still different from origin/<b> (two-dot): a branch
                 # whose PR was squash-merged, like a checkout merely behind, stays silent
                 o2=''
                 o=$(git -C "$m" -c core.quotePath=false diff --no-renames --name-only "$up...HEAD" -- "$p" 2>&1) \
                   && { o2=$(git -C "$m" -c core.quotePath=false diff --no-renames --name-only "$up" HEAD -- "$p" 2>&1) || { o=$o2; false; }; } \
                   && o=$(keep_in "$o" "$o2") ;;
      untracked) o=$(git -C "$m" -c core.quotePath=false ls-files --others --exclude-standard -- "$p" 2>&1) ;;
    esac || { cant "$p" "$loc" "$o"; return 0; }
    [ -n "$o" ] || continue
    while IFS= read -r f; do
      [ "${f##*/}" = THREAD.md ] && continue
      case $kind in
        head|cached) what='uncommitted change' ;;
        branch)      what="committed on the checked-out branch $br but not on origin/$b" ;;
        untracked)   what='untracked' ;;
      esac
      warns="$warns
pushed-base: WARN: $f$loc: $what: agents see origin/$b's copy, not this one"
    done <<EOF
$o
EOF
  done
}
for raw in "$@"; do
  [ -n "$raw" ] || continue
  q=$raw; while [ "${#q}" -gt 1 ] && [ "${q%/}" != "$q" ]; do q=${q%/}; done
  [ "${q##*/}" = THREAD.md ] && continue
  p=$(expand "$raw")
  case "$p" in
    /*)
      full=$(resolve "$p"); hit=0
      for m in "${members[@]}"; do
        if rel=$(within "$m" "$full"); then compare "$m" "$rel"; hit=1; break; fi
      done
      [ "$hit" = 1 ] || note "$raw is outside every known clone of ${id:-$top}: not compared" ;;
    *)
      for m in "${members[@]}"; do
        if rel=$(within "$m" "$(resolve "$m/$p")"); then compare "$m" "$rel"
        else note "$raw escapes $m: not compared"; fi
      done ;;
  esac
done
[ -z "$warns" ] || printf '%s\n' "$warns" | sed '/^$/d' | sort -u >&2
echo pushed
exit 0
