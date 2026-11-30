#!/usr/bin/env bash
# default-branch.sh <repoPath> — origin's default branch for the repo at <repoPath>, asked of the remote
# (skills/execute/SKILL.md § 4, "Resolve defaultBranch"). Execute calls it through the
# `# thread:default-branch-resolver` wrapper there; it lives in a script because Claude Code substitutes
# skill arguments into every positional `$N` in a SKILL.md body, awk's `$2` included (p5-2).
#
# stdout: the branch name · Exit 0, or 1 with a stderr line when the remote does not answer (never a
# guessed `main`), or 2 on a usage error. Always run as `bash "<path>"`. bash 3.2-compatible (macOS).
# An empty <repoPath> is a usage error: `git -C ""` would quietly answer for the CWD's repo.
#
# The ls-remote is bounded (p39-22, ADR 0066): it runs under live-checkout.sh's lc_bounded, in its own process group
# with stdin from /dev/null, cut at DEFAULT_BRANCH_TIMEOUT seconds (30 when unset or empty; a non-integer or 0 reads
# as 1, lc_bounded's own reading). A cut is no answer: exit 1, `… git ls-remote timed out after <t>s`. 30 s is land.sh's
# LAND_TIMEOUT default for the same `git ls-remote --symref origin HEAD`, inside every outer bound its callers hold
# except the guard's, which hands it its own. The load fails closed: a live-checkout.sh that is missing, or whose
# source stopped partway, is exit 1 with `default-branch: cannot load <path>`, and origin is never asked (never an
# unbounded ask, never a guessed name).
#
# The caller rule. A caller that KILLs this script's group leaves the ls-remote with no bound at all: lc_bounded's
# alarm is a process of that group and dies with it, and the call sits in its own (live-checkout.sh's header,
# lc_bounded). So a KILL-first caller sets DEFAULT_BRANCH_TIMEOUT itself, below its own kill. There is one:
# engine-snapshot.py's `_fetch_default` (30 s under 60 s). A TERM-first caller needs nothing: the TERM reaches
# lc_bounded's handler, which kills the call's group. hooks/primary-commit-guard.py is one (a TERM at 5 s, a KILL 1 s
# later of whatever is left), and still hands the script 5 s, for a hook stopped before its TERM.
[ $# -eq 1 ] && [ -n "$1" ] || { echo "default-branch: usage: default-branch.sh <repoPath>" >&2; exit 2; }
R=$1
# A caller's GIT_DIR & co. (a git hook exports them) would override -C and answer for another repo (p12-3).
# Unset git's own list of repo-local vars, except the two config channels, which cannot move the repo.
for v in $(git rev-parse --local-env-vars 2>/dev/null); do case $v in GIT_CONFIG_COUNT|GIT_CONFIG_PARAMETERS) ;; *) unset "$v" ;; esac; done
here=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
lc="$here/../../_shared/scripts/live-checkout.sh"
. "$lc" 2>/dev/null   # lc_bounded
[ "$(type -t lc_loaded 2>/dev/null)" = function ] \
  || { echo "default-branch: cannot load $lc: origin not asked for $R" >&2; exit 1; }
t=${DEFAULT_BRANCH_TIMEOUT:-30}
case $t in ''|*[!0-9]*) t=1 ;; *) t=$((10#$t)); [ "$t" -ge 1 ] || t=1 ;; esac
out=$(lc_bounded "$t" git -C "$R" ls-remote --symref origin HEAD 2>/dev/null); rc=$?
[ "$rc" -ne 142 ] || { echo "cannot resolve origin's default branch for $R: git ls-remote timed out after ${t}s" >&2; exit 1; }
b=$(printf '%s\n' "$out" | awk '/^ref:/ { sub("refs/heads/", "", $2); print $2; exit }')
[ -n "$b" ] || { echo "cannot resolve origin's default branch for $R" >&2; exit 1; }
echo "$b"
