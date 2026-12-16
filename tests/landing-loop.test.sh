#!/usr/bin/env bash
# skills/close/scripts/landing-loop.py — close's own-branch landing loop and its count in git (ADR 0065 d2 as amended,
# ADR 0070; p39-13), and the merge reading it loads, skills/_shared/scripts/hand-merges.py (p70-1: case 32). Cases 1-13
# and 20-32 run it against temp repos, each with a local bare origin; cases 14-19 read canned checks through an inline
# gh stub on PATH (counter files per endpoint and commit, so a check can appear on a later read). The clock is the
# case's own: `tick` exports GIT_AUTHOR_DATE and GIT_COMMITTER_DATE as the next second of it (default start
# 2026-12-01T00:01:00Z) before each commit the fixture or the script makes, every createdAt is a literal, and record
# files are matched by suffix, so no assertion depends on the date the suite runs. Hermetic: HOME, the global git config
# and TMPDIR are temp, and the caller's GIT_DIR & co. are unset. bash 3.2-compatible (macOS).
set -uo pipefail
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
root=$(pwd -P)
LL=$root/skills/close/scripts/landing-loop.py

tmp=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
tmp=$(cd "$tmp" && pwd -P) || { echo 'FAIL - cd into the mktemp dir'; exit 1; }
if [ -z "$tmp" ] || [ ! -d "$tmp" ] || [ "$tmp" = "$root" ]; then echo "FAIL - mktemp gave no usable dir [$tmp]"; exit 1; fi
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/home" "$tmp/bin" "$tmp/stub" "$tmp/r" "$tmp/s" "$tmp/t"
export HOME="$tmp/home" TMPDIR="$tmp/t"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$tmp/gitconfig"
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master
git config --global advice.detachedHead false
export STUB="$tmp/stub"
cat > "$tmp/bin/gh" <<'GH'
#!/usr/bin/env bash
# The gh stub: each call is logged; `pr view` prints $STUB/pr.json; `api …/commits/<sha>/check-runs…` and `…/status`
# print $STUB/<sha>.<cr|st>.<n> for that endpoint's n-th read (the highest one at or below n, else an empty list);
# `run rerun` exits with $STUB/rerun.rc (0). With $STUB/hang present every call hangs on a child sleep.
printf '%s\n' "$*" >> "$STUB/log"
if [ -e "$STUB/hang" ]; then sleep 300 & echo $! > "$STUB/hang.pid"; wait; exit 1; fi
case $1 in
  pr) cat "$STUB/pr.json"; exit 0 ;;
  run) exit "$(cat "$STUB/rerun.rc" 2>/dev/null || echo 0)" ;;
  api)
    p=$2; sha=${p#*/commits/}; sha=${sha%%/*}
    case $p in *check-runs*) k=cr; e='{"check_runs":[]}' ;; *) k=st; e='{"statuses":[]}' ;; esac
    c="$STUB/$sha.$k.count"; n=$(( $(cat "$c" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$c"
    while [ "$n" -gt 0 ]; do [ -f "$STUB/$sha.$k.$n" ] && { cat "$STUB/$sha.$k.$n"; exit 0; }; n=$((n - 1)); done
    printf '%s\n' "$e"; exit 0 ;;
esac
echo "gh stub: unknown call: $*" >&2; exit 1
GH
chmod +x "$tmp/bin/gh"
export PATH="$tmp/bin:$PATH"

# ---- helpers ---------------------------------------------------------------------------------------------------------
LAND_BODY='Own-branch landing for `feat/x` (ADR 0028 § 2): reviewed by /fresh-review before its merge is queued.'
ep() { python3 -c 'import datetime,sys; print(int(datetime.datetime.fromisoformat(sys.argv[1].replace("Z","+00:00")).timestamp()))' "$1"; }
clock() { CLK=$(ep "${1:-2026-12-01T00:01:00Z}"); }
tick() { CLK=$((CLK + 1)); export GIT_AUTHOR_DATE="$CLK +0000" GIT_COMMITTER_DATE="$CLK +0000"; }
# prjson <createdAt> [<body>]: gh pr view's reply.
prjson() { python3 -c 'import json,sys; print(json.dumps({"createdAt": sys.argv[1], "body": sys.argv[2]}))' "$1" "${2:-$LAND_BODY}" > "$STUB/pr.json"; }
# mk <name> [<clock start>]: $R, a clone on feat/x one commit past origin/master; SINCE back to its default.
mk() {
  clock "${2:-}"; SINCE=2026-12-01T00:00:00Z
  R="$tmp/r/$1"; git init -q --bare "$tmp/s/$1.git"; git init -q "$R"
  echo base > "$R/a.txt"; tick; git -C "$R" add -A; git -C "$R" commit -qm base
  git -C "$R" remote add origin "$tmp/s/$1.git"; git -C "$R" push -q origin master; git -C "$R" fetch -q origin
  git -C "$R" checkout -q -b feat/x
  mkdir -p "$R/src" "$R/docs/reviews"; echo w > "$R/src/w.txt"; tick; git -C "$R" add -A; git -C "$R" commit -qm "✨ feat: work"
}
run() { out=$(python3 "$LL" "$@" 2>"$tmp/err"); rc=$?; err=$(cat "$tmp/err"); }
llw() { local s=$1; shift; run "$s" --repo "$R" --base origin/master --since "$SINCE" "$@"; }
llt() { tick; llw "$@"; }
get() { printf '%s\n' "$out" | sed -n "s/^$1: //p" | head -n 1; }
head7() { git -C "$R" rev-parse --short=7 "${1:-HEAD}"; }
trl() { git -C "$R" log -1 --format='%(trailers:key=Landing-round,valueonly)' "${1:-HEAD}" | sed '/^$/d'; }
# doc <name> <round> [<status> [<more front-matter lines>]]: docs/reviews/<name>.md, a code round's doc, committed.
doc() {
  local f=$1 r=$2 st=${3:-pending} more=${4:-}
  { printf -- '---\nhead: %s\ndiff_digest: abc123\nmode: code\neffort: xhigh\n' "$(head7)"
    [ -n "$r" ] && printf 'round: %s\n' "$r"
    [ -n "$more" ] && printf '%s\n' "$more"
    printf 'status: %s\n---\n\n| # | file:line | summary | failure scenario |\n|---|---|---|---|\n' "$st"
    printf '| 1 | a.txt:1 | x | y |\n| 2 | a.txt:2 | x | y |\n| 3 | a.txt:3 | x | y |\n'
  } > "$R/docs/reviews/$f.md"
  tick; git -C "$R" add -f "docs/reviews/$f.md"; git -C "$R" commit -qm "📝 docs(review): fresh-review $f"
}
cons() { llt consume --doc "docs/reviews/$1.md" --outcome "${2:-next}"; }
# trail <n> <outcome> <doc>: an empty commit carrying the trailer by hand.
trail() { tick; git -C "$R" commit -q --allow-empty -m "📝 docs(review): consume $3" -m "Landing-round: $1 $2 docs/reviews/$3.md"; }
marker() { tick; git -C "$R" commit -q --allow-empty -m "🔧 chore(review): landing opened" -m "Landing-round: 0 open $SINCE"; }
code() { echo "$2" >> "$R/$1"; tick; git -C "$R" add -A; git -C "$R" commit -qm "🐛 fix: $1"; }
cfg() { mkdir -p "$tmp/h$1/.config/thread"; printf '%s\n' "$2" > "$tmp/h$1/.config/thread/rollouts.toml"; }
# crj <file> <name|status|conclusion|id|url>...: a check-runs reply; stj <file> <context|state>...: a status reply.
crj() { python3 - "$@" <<'PY'
import json, sys
runs = []
for i, a in enumerate(sys.argv[2:]):
    n, s, c, rid, u = (a.split("|") + ["", "", "", ""])[:5]
    runs.append({"id": int(rid or i + 1), "name": n, "status": s, "conclusion": c or None, "html_url": u, "details_url": u})
json.dump({"total_count": len(runs), "check_runs": runs}, open(sys.argv[1], "w"))
PY
}
stj() { python3 - "$@" <<'PY'
import json, sys
json.dump({"statuses": [dict(zip(("context", "state"), a.split("|"))) for a in sys.argv[2:]]}, open(sys.argv[1], "w"))
PY
}
stubreset() { rm -rf "$STUB"; mkdir -p "$STUB"; }
AR=https://github.com/o/r/actions/runs

echo "== 1. no trailers: nothing counted"
mk c1; llw count
ok "$rc" 0 "case 1: exit 0"
ok "$(get counting)|$(get round)|$(get before)|$(get pending)|$(get overtime)|$(get last)" "none|0|none|none|0|none" "case 1: an empty reading"
ok "$(get allowance)" 3 "case 1: the built-in allowance"

echo "== 2. trailers 1 and 2: round 2 and its doc; a dev-time round 3 with no trailer is ignored"
mk c2; doc r1 1; cons r1; doc r2 2; cons r2; c2=$(git -C "$R" rev-parse HEAD); doc d3 3 consumed
llw count
ok "$(get counting)|$(get round)" "trailers|2" "case 2: round 2 from the trailers"
ok "$(get before)" "$c2 docs/reviews/r2.md" "case 2: before is the round-2 consume commit and its doc"
has "$(git -C "$R" show "$c2:docs/reviews/r2.md")" "round: 2" "case 2: before reads back with git show"
ok "$(get last)" "round 2 next" "case 2: last is the round-2 trailer"

echo "== 3. a tie on the highest round: the newer commit wins"
mk c3; trail 1 next r1; trail 2 next r2a; trail 2 next r2b; llw count
ok "$(get before)" "$(git -C "$R" rev-parse HEAD) docs/reviews/r2b.md" "case 3: the newest round-2 trailer"

echo "== 4. a trailer before --since is ignored, and an out-of-order old date never stops the walk"
mk c4 2026-11-30T00:00:00Z; trail 5 next old; clock 2026-12-01T00:01:00Z
doc r1 1; cons r1; ok "$rc" 0 "case 4: round 1 consumed past the old trailer"
GIT_COMMITTER_DATE="$(ep 2026-11-01T00:00:00Z) +0000" git -C "$R" commit -q --allow-empty -m "an old date"
doc r2 2; cons r2; llw count
ok "$(get round)|$(get before)" "2|$(git -C "$R" rev-parse HEAD) docs/reviews/r2.md" "case 4: round 2, read past the old-dated commit"

echo "== 5. the allowance: rollouts.toml's overtime_runs, or unresolved"
mk c5; cfg 5 "$(printf 'schema = 8\n[defaults]\novertime_runs = 1')"
HOME="$tmp/h5" llw count; ok "$(get allowance)" 1 "case 5: overtime_runs = 1"
cfg 5 '[defaults'; HOME="$tmp/h5" llw count
ok "$rc" 0 "case 5 malformed: count still exits 0"
has "$(get allowance)" "unresolved (" "case 5 malformed: allowance unresolved"

echo "== 6. consume: one commit by pathspec with the trailer; staged work stays staged"
mk c6; doc r1 1; echo s > "$R/staged.txt"; git -C "$R" add staged.txt; h0=$(git -C "$R" rev-parse HEAD)
cons r1
ok "$rc" 0 "case 6: exit 0"
ok "$out" "consume: docs/reviews/r1.md round 1 next $(head7)" "case 6: the result line"
ok "$(git -C "$R" rev-list --count "$h0..HEAD")" 1 "case 6: one commit"
ok "$(trl)" "1 next docs/reviews/r1.md" "case 6: the trailer"
ok "$(git -C "$R" show --name-only --format= HEAD)" "docs/reviews/r1.md" "case 6: only the doc"
has "$(git -C "$R" show HEAD:docs/reviews/r1.md)" "status: consumed" "case 6: committed consumed"
ok "$(git -C "$R" diff --cached --name-only)" "staged.txt" "case 6: staged.txt still staged"

echo "== 7. consume refuses lost: 1 and accepts lost: 2"
mk c7; doc r1 1 pending 'lost: 1'; h0=$(git -C "$R" rev-parse HEAD); cons r1
ok "$rc" 2 "case 7 lost 1: exit 2"
ok "$err" "consume: lost round docs/reviews/r1.md: re-dispatch it first" "case 7 lost 1: the refusal"
ok "$(git -C "$R" rev-parse HEAD)" "$h0" "case 7 lost 1: HEAD unchanged"
doc r1 1 pending 'lost: 2'; cons r1
ok "$rc|$(trl)" "0|1 next docs/reviews/r1.md" "case 7 lost 2: consumed"

echo "== 8. a second consume reads already consumed, before and after the sweep"
mk c8; doc r1 1; cons r1; c8=$(head7); h0=$(git -C "$R" rev-parse HEAD); cons r1
ok "$rc|$out" "0|consume: already consumed docs/reviews/r1.md at $c8" "case 8: already consumed"
ok "$(git -C "$R" rev-parse HEAD)" "$h0" "case 8: nothing committed"
llt sweep; cons r1
ok "$rc|$out" "0|consume: already consumed docs/reviews/r1.md at $c8" "case 8: still, with the doc deleted"

echo "== 9. a hand-consumed doc gets an empty commit with the trailer (after the open marker: with none it reads legacy)"
mk c9; marker; doc r1 1 consumed; echo s > "$R/staged.txt"; git -C "$R" add staged.txt; cons r1
ok "$rc|$(trl)" "0|1 next docs/reviews/r1.md" "case 9: the trailer"
ok "$(git -C "$R" diff-tree --no-commit-id -r HEAD)" "" "case 9: an empty commit"
ok "$(git -C "$R" diff --cached --name-only)" "staged.txt" "case 9: staged.txt still staged"

echo "== 10. consume refuses a round other than the next"
mk c10; doc r2 2; cons r2
ok "$rc" 2 "case 10: exit 2"
has "$err" "is round 2, not the landing's next round 1" "case 10: the refusal"

echo "== 11. sweep deletes every consumed doc in one commit, then has nothing to delete"
mk c11; doc r1 1; cons r1; doc r2 2; cons r2; llt sweep
ok "$rc|$out" "0|sweep: deleted 2 $(head7)" "case 11: deleted 2"
ok "$(git -C "$R" show --name-status --format= HEAD | sort | tr '\t\n' ' ')" "D docs/reviews/r1.md D docs/reviews/r2.md " "case 11: one deletion commit"
ok "$([ -e "$R/docs/reviews/r1.md" ] || echo gone)" gone "case 11: gone from disk"
llt sweep; ok "$out" "sweep: nothing to delete" "case 11: nothing left"

echo "== 12. record in a default-deny repo: two commits, overtime 1; a wrong k or one past the allowance is refused"
mk c12; printf '*\n!docs/reviews/*.md\n' > "$R/.gitignore"; tick; git -C "$R" add -f .gitignore; git -C "$R" commit -qm ignore
h0=$(git -C "$R" rev-parse HEAD); llt record --overtime 1 --kind re-run --key 'ci build (failure: Tests)' --check build --check lint
ok "$rc" 0 "case 12: exit 0"
ok "$out" "record: overtime 1 re-run $(head7 HEAD~1) $(head7)" "case 12: the result line"
ok "$(git -C "$R" rev-list --count "$h0..HEAD")" 2 "case 12: two commits"
rec=$(git -C "$R" show --name-status --format= HEAD~1)
case $rec in "A	docs/reviews/"*"-overtime-1-$(head7 "$h0").txt") ok y y "case 12: the record added";; *) ok "$rec" "A …-overtime-1-<H7>.txt" "case 12: the record added";; esac
ok "$(git -C "$R" show --name-status --format= HEAD | cut -c1)" D "case 12: then deleted"
llw count
ok "$(get overtime)|$(get last)|$(get last-key)" "1|record 1 re-run|ci build (failure: Tests)" "case 12: counted"
ok "$(printf '%s\n' "$out" | sed -n 's/^last-check: //p' | tr '\n' ' ')" "build lint " "case 12: its checks"
for k in 1 3; do llt record --overtime "$k" --kind re-run --key x; ok "$rc" 2 "case 12: k $k refused"; done
cfg 12 "$(printf 'schema = 8\n[defaults]\novertime_runs = 1')"
HOME="$tmp/h12" llt record --overtime 2 --kind re-run --key x
ok "$rc" 2 "case 12: above the allowance, exit 2"; has "$err" "record: above the allowance" "case 12: above the allowance"

echo "== 13. a record from before --since counts nothing"
mk c13 2026-11-30T00:00:00Z; SINCE=2026-11-01T00:00:00Z llt record --overtime 1 --kind re-run --key old
ok "$rc" 0 "case 13: the old record written"
clock 2026-12-01T00:01:00Z; llw count; ok "$(get overtime)" 0 "case 13: overtime 0"
llt record --overtime 1 --kind fix --key new; ok "$rc" 0 "case 13: run 1 accepted"

echo "== 14. rerun: one gh run rerun per Actions run; a status or an app check cannot; an absent name is none"
mk c14; stubreset; H=$(git -C "$R" rev-parse HEAD)
crj "$STUB/$H.cr.1" "build|completed|failure|1|$AR/11/job/1" "lint|completed|failure|2|$AR/11/job/2" "app|completed|failure|3|https://app.example/x"
stj "$STUB/$H.st.1" "ci/legacy|failure"
run rerun --repo "$R" --slug o/r --reviewed "$H"
ok "$rc" 0 "case 14: exit 0"
ok "$out" "$(printf 'rerun: cannot app (not an Actions run)\nrerun: started build 11\nrerun: cannot ci/legacy (a status)\nrerun: started lint 11')" "case 14: the lines"
ok "$(grep -c '^run rerun 11 --failed -R o/r$' "$STUB/log")" 1 "case 14: one rerun of run 11"
run rerun --repo "$R" --slug o/r --reviewed "$H" --check test
ok "$out" "rerun: none test" "case 14: --check test is none"
echo 1 > "$STUB/rerun.rc"; run rerun --repo "$R" --slug o/r --reviewed "$H" --check build
has "$out" "rerun: failed build" "case 14: a failed rerun"

echo "== 15. the registration race: a check that registers late is waited for"
mk c15; stubreset; Rv=$(git -C "$R" rev-parse HEAD); tick; git -C "$R" commit -q --allow-empty -m r
H=$(git -C "$R" rev-parse HEAD)
crj "$STUB/$Rv.cr.1" "build|completed|failure|1|$AR/1/job/1"
crj "$STUB/$H.cr.1" "lint|completed|success|1"
crj "$STUB/$H.cr.3" "lint|completed|success|1" "build|completed|success|2"
run wait --repo "$R" --slug o/r --reviewed "$Rv" --check build --interval 0.05 --bound 30
ok "$rc|$out" "0|$(printf 'check build H success R failure\nwait: done')" "case 15: done on build's run"

echo "== 16. settle: a name absent on H while every H check is done settles as H none"
stubreset; crj "$STUB/$Rv.cr.1" "build|completed|failure|1|$AR/1/job/1"; crj "$STUB/$H.cr.1" "lint|completed|success|1"
run wait --repo "$R" --slug o/r --reviewed "$Rv" --check build --interval 0.05 --bound 30 --settle-reads 3
ok "$rc|$out" "0|$(printf 'check build H none R failure\nwait: done')" "case 16: H none after three reads"
ok "$(grep -c "commits/$H/check-runs" "$STUB/log")" 3 "case 16: three reads of H"

echo "== 17. the H wait: no --check waits on R's failed names only"
stubreset; crj "$STUB/$Rv.cr.1" "build|completed|failure|1|$AR/1/job/1" "lint|completed|success|2"
crj "$STUB/$H.cr.1" "build|completed|success|1" "lint|completed|success|2"
run wait --repo "$R" --slug o/r --reviewed "$Rv" --interval 0.05 --bound 30
ok "$out" "$(printf 'check build H success R failure\nwait: done')" "case 17: only build"

echo "== 18. no failure on R and no --check: done with no read of H"
stubreset; crj "$STUB/$Rv.cr.1" "build|completed|success|1"
run wait --repo "$R" --slug o/r --reviewed "$Rv" --interval 0.05 --bound 30
ok "$rc|$out" "0|wait: done" "case 18: done"
ok "$(grep -c "commits/$H/" "$STUB/log")" 0 "case 18: H never read"

echo "== 19. the deadline: a hung call is killed with its group; a pending H is cut"
stubreset; touch "$STUB/hang"; t0=$SECONDS
run wait --repo "$R" --slug o/r --reviewed "$Rv" --check build --bound 2 --call-timeout 10
ok "$rc" 3 "case 19 hang: exit 3"; has "$out" "wait: unreadable" "case 19 hang: unreadable"
ok "$([ $((SECONDS - t0)) -lt 60 ] && echo y)" y "case 19 hang: returned long before the stub's 300 s sleep"
pid=$(cat "$STUB/hang.pid" 2>/dev/null); i=0
while [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null && [ "$i" -lt 100 ]; do sleep 0.1; i=$((i + 1)); done
ok "$([ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null && echo gone)" gone "case 19 hang: the stub's child is gone"
stubreset; crj "$STUB/$Rv.cr.1" "build|completed|failure|1|$AR/1/job/1"; crj "$STUB/$H.cr.1" "build|in_progress||1"
run wait --repo "$R" --slug o/r --reviewed "$Rv" --bound 2 --interval 0.2
ok "$rc|$out" "0|$(printf 'check build H pending R failure\nwait: cut')" "case 19 pending: cut"

echo "== 20. --bound past 560 is refused"
run wait --repo "$R" --slug o/r --reviewed "$Rv" --bound 561
ok "$rc" 2 "case 20: exit 2"; has "$err" "--bound" "case 20: names --bound"

echo "== 21. GIT_DIR and GIT_INDEX_FILE never redirect it"
mk c21; doc r1 1; cons r1
GIT_DIR=/nonexistent GIT_INDEX_FILE=/nonexistent llw count
ok "$rc|$(get round)" "0|1" "case 21: --repo read"

echo "== 22. open: the marker, once; read whatever its time; another PR's ignored; a pending round 1 resumed"
mk c22; prjson 2026-12-01T00:00:00Z; echo s > "$R/staged.txt"; git -C "$R" add staged.txt
tick; run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
ok "$rc|$(get since)|$(get open)" "0|2026-12-01T00:00:00Z|marked $(head7)" "case 22: marked"
ok "$(trl)|$(git -C "$R" diff-tree --no-commit-id -r HEAD)" "0 open 2026-12-01T00:00:00Z|" "case 22: an empty marker commit"
ok "$(git -C "$R" diff --cached --name-only)" staged.txt "case 22: staged.txt still staged"
llw count; ok "$(get counting)|$(get round)|$(get last)" "trailers|0|round 0 open" "case 22: counted"
h0=$(git -C "$R" rev-parse HEAD); tick; run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
ok "$(get open)|$(git -C "$R" rev-parse HEAD)" "already $(head7)|$h0" "case 22: a second open is already"
doc d3 3 consumed; llw count; ok "$(get round)" 0 "case 22: a dev-time round 3 after the marker counts nothing"
doc r1 1; llw count
ok "$(get last)|$(get pending)" "round 0 open|docs/reviews/r1.md round 1" "case 22 U1: round 1 pending"
doc r1 1 pending 'lost: 1'; llw count; ok "$(get pending)" "docs/reviews/r1.md round 1 lost 1" "case 22 U1: lost 1"
mk c22s; prjson 2026-12-01T00:00:05Z; CLK=$(( $(ep 2026-12-01T00:00:05Z) - 6 ))
tick; run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
SINCE=2026-12-01T00:00:05Z llw count
ok "$(get counting)|$(get last)" "trailers|round 0 open" "case 22 skew: the marker 5 s before createdAt counts"
SINCE=2026-12-01T00:00:05Z; doc r1 1; cons r1; llw count
ok "$(get round)|$(get before)" "1|$(git -C "$R" rev-parse HEAD) docs/reviews/r1.md" "case 22 skew: a consume after the marker counts, dated before createdAt"
mk c22o; tick; git -C "$R" commit -q --allow-empty -m other -m "Landing-round: 0 open 2026-11-15T00:00:00Z"
llw count; ok "$(get counting)|$(get last)" "none|none" "case 22: another createdAt's marker is ignored"

echo "== 23. legacy: an old close's landing reads its consumed docs until its first trailer"
legacy() {
  mk "$1" "$2"; prjson "$3"; SINCE=$3; doc r1 1 consumed; c1=$(git -C "$R" rev-parse HEAD); doc r2 2
  tick; run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
}
legacy c23 2026-12-01T00:01:00Z 2026-12-01T00:00:00Z; h0=$(git -C "$R" rev-parse HEAD)
ok "$(get open)|$(git -C "$R" rev-parse HEAD)" "legacy 1|$h0" "case 23: open: legacy 1, nothing committed"
llw count
ok "$(get counting)|$(get round)|$(get before)" "legacy 1|1|$c1 docs/reviews/r1.md" "case 23: legacy round 1"
has "$(git -C "$R" show "$c1:docs/reviews/r1.md")" "round: 1" "case 23: before reads back"
ok "$(get pending)|$(get last)" "docs/reviews/r2.md round 2|legacy round 1" "case 23: round 2 pending"
cons r2; ok "$rc" 0 "case 23: round 2 consumed"
llw count; ok "$(get counting)|$(get round)" "trailers|2" "case 23: then the trailers"
legacy c23b 2027-01-01T00:00:00Z 2026-12-31T23:59:59Z
ok "$(get open)" "legacy 1" "case 23: a second before the cutoff is legacy"
mk c23v; prjson 2026-12-01T00:00:00Z; doc r1 1
tick; run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
ok "$(get open)" "marked $(head7)" "case 23 variant: a pending round 1 only is marked"
mk c23t; for f in r1a r1b; do printf -- '---\nmode: code\nround: 1\nstatus: consumed\n---\n' > "$R/docs/reviews/$f.md"; done
tick; git -C "$R" add -f docs/reviews; git -C "$R" commit -qm "📝 docs(review): two round-1 docs"; llw count
ok "$rc|$(get counting)|$(get before | cut -d' ' -f1)" "0|legacy 1|$(git -C "$R" rev-parse HEAD)" "case 23 tie: two round-1 docs in one commit"

echo "== 24. take-out: recorded, sticky, and never spends a run"
mk c24; trail 1 next r1; trail 2 next r2; doc r3 3; cons r3 queue
llt record --overtime 1 --kind re-run --key 'ci build' --check build
llt takeout --stage 're-run build' --why x
ok "$rc|$out" "0|takeout: 1 re-run build $(head7 HEAD~1) $(head7)" "case 24: the result line"
case $(git -C "$R" show --name-status --format= HEAD~1) in "A	docs/reviews/"*-take-out-*.txt) ok y y "case 24: the record added";; *) ok n y "case 24: the record added";; esac
llw count
ok "$(get last)|$(get last-why)|$(get overtime)" "take-out 1 re-run build|x|1" "case 24: last is the take-out"
cons r3 held; has "$out" "consume: already consumed docs/reviews/r3.md" "case 24: round 3 already consumed"
doc r4 4 pending 'overtime: 1'; cons r4 held
ok "$rc|$(trl)" "0|4 held docs/reviews/r4.md" "case 24: a pending round 4 consumed held"
llw count; before=$out; ok "$(get last)" "take-out 1 re-run build" "case 24: last stays the take-out"
git -C "$R" push -q origin feat/x; llw count; ok "$out" "$before" "case 24: the same after a push"
llt takeout --stage again --why y; has "$out" "takeout: already taken out at" "case 24: a second take-out is already"

echo "== 25. verify-re-run: its then, and the refusals"
mk c25; llt record --overtime 1 --kind verify-re-run --key 'verify make test: FAIL #3' --then next
ok "$rc" 0 "case 25: exit 0"
llw count; ok "$(get last)|$(get last-key)|$(get last-then)" "record 1 verify-re-run|verify make test: FAIL #3|next" "case 25: last-then"
for args in "--then next --check build" "" ; do
  llt record --overtime 2 --kind verify-re-run --key x $args; ok "$rc" 2 "case 25: refused [$args]"
done
llt record --overtime 2 --kind re-run --key x --then next; ok "$rc" 2 "case 25: --then on a re-run refused"
llt record --overtime 2 --kind verify-re-run --key x --then review:1; ok "$rc" 0 "case 25: --then review:1"

echo "== 26. after: code and close-out commits counted apart; docs/reviews/ and a clean merge add nothing"
mk c26; trail 1 next r1; code src/w.txt more; llw count; ok "$(get after)" "1 1" "case 26: a src/ commit"
code THREAD.md closed; llw count; ok "$(get after)" "2 1" "case 26: a top-level close-out"
doc r2 2; llw count; ok "$(get after)" "2 1" "case 26: a docs/reviews/-only commit"
O="$tmp/o26"; git clone -q "$tmp/s/c26.git" "$O"; echo m > "$O/m.txt"; tick; git -C "$O" add -A; git -C "$O" commit -qm m
git -C "$O" push -q origin master; git -C "$R" fetch -q origin; tick; git -C "$R" merge -q --no-ff --no-edit origin/master
llw count; ok "$(get after)" "2 1" "case 26: a clean merge"

echo "== 27. pending: only the next round, added after the newest trailer"
mk c27; trail 1 next r1; doc r3 3; llw count; ok "$(get pending)" none "case 27: another round's doc"
mk c27b; doc r2 2; trail 1 next r1; llw count; ok "$(get pending)" none "case 27: added before the newest trailer"
mk c27c; trail 1 next r1; trail 2 next r2; doc r3 3
llt record --overtime 1 --kind verify-re-run --key 'verify x' --then budget; llw count
ok "$(get last)|$(get pending)|$(get last-then)" "record 1 verify-re-run|docs/reviews/r3.md round 3|budget" "case 27: R2's budget case"

echo "== 28. the gate: run 2 past an allowance of 1 is refused, and the take-out is accepted"
mk c28; cfg 28 "$(printf 'schema = 8\n[defaults]\novertime_runs = 1')"
HOME="$tmp/h28" llt record --overtime 1 --kind re-run --key x; ok "$rc" 0 "case 28: run 1"
HOME="$tmp/h28" llt record --overtime 2 --kind fix --key y
ok "$rc" 2 "case 28: run 2 refused"; has "$err" "record: above the allowance" "case 28: above the allowance"
HOME="$tmp/h28" llt takeout --stage 'Overtime spent (fix)' --why y; ok "$rc" 0 "case 28: the take-out"

echo "== 29. the legacy bound: a hand-made PR, or one created at or after the cutoff, is marked"
mk c29; prjson 2026-12-01T00:00:00Z "my PR"; doc d3 3 consumed
tick; run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
llw count; ok "$(get round)" 0 "case 29 (a): round 0"
mk c29b 2027-02-01T00:01:00Z; prjson 2027-02-01T00:00:00Z; doc d3 3 consumed
GIT_COMMITTER_DATE="$(ep 2027-01-31T23:59:00Z) +0000" run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
ok "$(get open)" "marked $(head7)" "case 29 (b): marked"
SINCE=2027-02-01T00:00:00Z llw count; ok "$(get round)|$(get last)" "0|round 0 open" "case 29 (b): the early marker counts"
mk c29c 2027-01-01T00:01:00Z; prjson 2027-01-01T00:00:00Z; doc d3 3 consumed
tick; run open --repo "$R" --base origin/master --pr https://github.com/o/r/pull/1
ok "$(get open)" "marked $(head7)" "case 29 (c): exactly the cutoff is marked"

echo "== 30. a fix and its review round are one run"
mk c30; trail 1 next r1; trail 2 next r2; doc r3 3; cons r3 queue
llt record --overtime 1 --kind fix --key 'ci build'; llw count; ok "$(get overtime)" 1 "case 30: overtime 1"
doc r4 4 pending 'overtime: 1'; cons r4 queue; llw count
ok "$(get round)|$(get overtime)|$(get last)" "4|1|round 4 queue" "case 30: the review round spends nothing"
llt record --overtime 1 --kind review --key z; ok "$rc" 2 "case 30: run 1 again refused"
llt record --overtime 2 --kind re-run --key z; ok "$rc" 0 "case 30: run 2 accepted"

echo "== 31. a resumed doc with no Confirm table: pending, then consumed with the table close appends"
mk c31; doc r1 1; cons r1; doc r2 2 pending "$(printf 'tree: %s\nbase: %s' "$(git -C "$R" rev-parse HEAD)" "$(git -C "$R" rev-parse origin/master)")"
llw count; ok "$(get pending)" "docs/reviews/r2.md round 2" "case 31: pending, no lost"
printf '\n## Confirm\n\n| # | verdict |\n|---|---|\n| 1 | filed |\n| 2 | filed |\n| 3 | rejected |\n' >> "$R/docs/reviews/r2.md"
h0=$(git -C "$R" rev-parse HEAD); cons r2
ok "$rc|$(git -C "$R" rev-list --count "$h0..HEAD")" "0|1" "case 31: one commit"
d=$(git -C "$R" show HEAD:docs/reviews/r2.md); has "$d" "## Confirm" "case 31: the table committed"; has "$d" "status: consumed" "case 31: consumed"

echo "== 32. after: a merge that kept a binary as ours, or left a modify/delete in the tree, counts (p70-1)"
# (a) both sides change a binary a.txt and the merge keeps ours; (b) master deletes a.txt that feat/x modified and the
# merge keeps it; --remerge-diff shows neither, hand-merges.py's conflict list does. (c) an octopus reads unknown, the
# helper's exit 3.
# omaster <name> <cmd…>: a clone of the server runs <cmd> in its master and pushes; $R fetches it.
omaster() { local O="$tmp/o$1"; shift; git clone -q "$tmp/s/$(basename "$R").git" "$O"; (cd "$O" && "$@")
  tick; git -C "$O" add -A; git -C "$O" commit -qm o; git -C "$O" push -q origin master; git -C "$R" fetch -q origin; }
mmerge() { tick; git -C "$R" merge -q --no-ff --no-edit origin/master >/dev/null 2>&1; }
mk c32; printf 'r\0x' > "$R/a.txt"; tick; git -C "$R" add -A; git -C "$R" commit -qm bin; trail 1 next r1
omaster 32 sh -c "printf 'o\\0x' > a.txt"; mmerge; git -C "$R" checkout -q --ours a.txt
git -C "$R" add a.txt; tick; git -C "$R" commit -q --no-edit
llw count; ok "$(get after)" "1 1" "case 32 (a): a binary kept as ours"
mk c32b; code a.txt mine; trail 1 next r1; omaster 32b git rm -q a.txt; mmerge
git -C "$R" add a.txt; tick; git -C "$R" commit -q --no-edit
llw count; ok "$(get after)" "1 1" "case 32 (b): a modify/delete left in the tree"
mk c32c; trail 1 next r1
for s in s1 s2; do git -C "$R" checkout -q -b "$s" feat/x; echo "$s" > "$R/$s.txt"; tick; git -C "$R" add -A
  git -C "$R" commit -qm "$s"; done
git -C "$R" checkout -q feat/x; tick; git -C "$R" merge -q --no-ff --no-edit s1 s2 >/dev/null 2>&1
ok "$(git -C "$R" rev-list --parents -n 1 HEAD | wc -w | tr -d ' ')" 4 "case 32 (c): the octopus has three parents"
llw count; ok "$(get after)" unknown "case 32 (c): an octopus merge reads unknown"
hm() { out=$(python3 "$root/skills/_shared/scripts/hand-merges.py" --repo "$R" HEAD 2>"$tmp/err"); rc=$?
  err=$(cat "$tmp/err"); }
hm; ok "$rc|$out" "3|" "case 32 (c): hand-merges.py gives exit 3 and no paths for the octopus"
has "$err" "hand-merges: it has 3 parents" "case 32 (c): … and says why on stderr"
# (d) a clean merge of an unrelated history re-runs as it was made (merge-tree --allow-unrelated-histories): no path.
u=$(printf '100644 blob %s\tu.txt\n' "$(echo u | git -C "$R" hash-object -w --stdin)" | git -C "$R" mktree)
tick; u=$(git -C "$R" commit-tree "$u" -m u)
tick; git -C "$R" merge -q --no-edit --allow-unrelated-histories "$u" >/dev/null 2>&1
hm; ok "$rc|$out|$err" "0||" "case 32 (d): a clean merge of an unrelated history lists no path"

echo
[ "$fail" = 0 ] && echo "landing-loop.test.sh: ALL PASS" || echo "landing-loop.test.sh: FAILED"
exit "$fail"
