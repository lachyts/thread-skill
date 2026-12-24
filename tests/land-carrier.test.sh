#!/usr/bin/env bash
# skills/_shared/scripts/land-carrier.py — the landing carrier (ADR 0078 d2): every open `landing` PR, and every PR on a
# land.sh-named close/ branch, keeps moving until it merges. Bare "servers" under $SRV/o/<repo>.git (uploadpack.allowFilter,
# so the scratch clone is really partial) stand for GitHub; a temp global git config maps https://github.com/ onto them;
# tests/fixtures/land/fake-gh.py is `gh` (GH_SEARCH=prs), serving the PRs seeded into its prs.json; an opt-in `git` wrapper
# logs argv with the three prompt vars and copies the state file at each push ($GIT_SNAP). Every pass runs at a clock
# 20 minutes on from the last, so each is due.
#   C0 quiet passes and the rate limit · C1 C1b C1c update-branch, one per repo per pass · C2 an unsettled mergeability
#   C3 C3b C3d C3e C4 C4d the resolver · C5 C5b C5c C5d C5e C5f the rerun rule · C6 C6g C6h C6i merges and the binding
#   C7 C7n supersession and tombstones · C8 the clock · C9 C10 no write · C11 the deadline and a TERM
#   C12 discovery and scope · C13 a refused auto-merge falls through · C14 the prompt vars · C15 stuck and --slug
#   C16 marker · C17 --dry-run · C18 skipped PRs
#   C19 C19b C19c C19d C19e C19f C19g C19h C19i the fix task: filed once, noted, covered, read failures, the note lock
#   C20 C20b C20c C21 C22 a close-out's real red against its base, the hold, (d), the drop
#   C23 a close-out no check ever reports on, in a repo whose base has checks
#   C24 an own branch where merge commits are refused
#   C25 a close-out conflict the resolver leaves: its fix task
# The cases are grouped into shard_<n>() functions, each self-contained; run bare, this script starts one child per shard
# (`--shard <n>`), all at once, each with its own temp dir, then prints their output in shard order. Hermetic: HOME,
# XDG_STATE_HOME, TMPDIR, the global git config and the landing register are temp; the caller's GIT_DIR & co. are unset,
# and so are its three prompt vars and GIT_TRACE* (one already exported would let C14 pass with the carrier setting none).
set -uo pipefail
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset GIT_TERMINAL_PROMPT GH_PROMPT_DISABLED GCM_INTERACTIVE ${!GIT_TRACE*}

root=$(pwd -P)
CARRIER=$root/skills/_shared/scripts/land-carrier.py
MT=$root/skills/execute/scripts/merge-task.sh
self=$root/tests/land-carrier.test.sh

if [ "${1:-}" != --shard ]; then
  echo "== shards"
  ids=$(sed -n 's/^shard_\([0-9][0-9]*\)() {$/\1/p' "$self" | tr '\n' ' ')
  ok "$(awk '/^shard_[0-9]+\(\) \{$/{on=1; next} /^\}  # end shard_[0-9]+$/{on=0; next} !on && /^echo "== C/' "$self")" "" \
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
  [ "$fail" = 0 ] && echo "land-carrier.test.sh: ALL PASS" || echo "land-carrier.test.sh: FAILED"
  exit "$fail"
fi
shard=${2:-}

tmp=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
tmp=$(cd "$tmp" && pwd -P)
holders=()
cleanup() { local p; for p in ${holders[@]+"${holders[@]}"}; do kill -9 "$p" 2>/dev/null; done; rm -rf "$tmp"; }
trap cleanup EXIT
mkdir -p "$tmp/home" "$tmp/bin" "$tmp/gitw" "$tmp/srv/o" "$tmp/w" "$tmp/t" "$tmp/gh" "$tmp/state" "$tmp/snaps" "$tmp/events"
export HOME="$tmp/home" XDG_STATE_HOME="$tmp/state" TMPDIR="$tmp/t" LANDING_REGISTER="$tmp/register.md"
export THREAD_EVENTS_DIR="$tmp/events" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$tmp/gitconfig"
: > "$LANDING_REGISTER"
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master; git config --global advice.detachedHead false
git config --global url."file://$tmp/srv/".insteadOf https://github.com/
git config --global uploadpack.allowFilter true
cp tests/fixtures/land/fake-gh.py "$tmp/bin/gh"; chmod +x "$tmp/bin/gh"
REALGIT=$(command -v git)
cat > "$tmp/gitw/git" <<EOF
#!/bin/bash
printf '%s|%s|%s|%s\n' "\$*" "\${GIT_TERMINAL_PROMPT-}" "\${GH_PROMPT_DISABLED-}" "\${GCM_INTERACTIVE-}" >> "$tmp/git.log"
case " \$* " in *" push "*) if [ -n "\${GIT_SNAP:-}" ]; then k=\$(ls "$tmp/snaps" | grep -c '\.json\$'); cp "\$GIT_SNAP" "$tmp/snaps/push-\$k.json"; printf '%s\n' "\$*" > "$tmp/snaps/push-\$k.argv"; fi ;; esac
exec "$REALGIT" "\$@"
EOF
chmod +x "$tmp/gitw/git"
export PATH="$tmp/bin:$PATH" SRV="$tmp/srv" LOG_GH="$tmp/gh.log" GH_STATE="$tmp/gh" GH_SEARCH=prs
ST="$XDG_STATE_HOME/thread/landings.json"
: > "$LOG_GH"; : > "$tmp/git.log"

# ---- helpers -----------------------------------------------------------------------------------------------------------
lacks() { case "$1" in *"$2"*) ok n y "$3";; *) ok y y "$3";; esac; }
cnt() { printf '%s\n' "$1" | grep -cF -- "$2"; }
ghlog() { cat "$LOG_GH"; }
gitlog() { cat "$tmp/git.log"; }
T0=2026-11-10T10:00:00+11:00
at() { python3 -c 'import sys, datetime as d; print((d.datetime.fromisoformat(sys.argv[1]) + d.timedelta(minutes=int(sys.argv[2]))).isoformat())' "$T0" "$1"; }
CLK=0
# reset: a clean fake GitHub, no landings.json, no logs
reset() { rm -rf "$GH_STATE" "$ST" "$tmp/snaps"; mkdir -p "$GH_STATE" "$tmp/snaps"; : > "$LOG_GH"; : > "$tmp/git.log"; }
# carrier [VAR=value …] [-- <run args>…] → out, err, rc: one pass, the clock 20 minutes on (so it is due); logs reset first.
carrier() {
  local extra=()
  while [ $# -gt 0 ] && [ "$1" != -- ]; do extra+=("$1"); shift; done
  [ $# -gt 0 ] && shift
  CLK=$((CLK + 20))
  : > "$LOG_GH"; : > "$tmp/git.log"
  out=$(env ${extra[@]+"${extra[@]}"} python3 "$CARRIER" run --settle-wait 0 --now "$(at $CLK)" "$@" 2>"$tmp/err"); rc=$?
  err=$(cat "$tmp/err")
}
# ef <key> <field>: one field of one landings.json entry (None when absent)
ef() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["landings"].get(sys.argv[2], {}).get(sys.argv[3]))' "$ST" "$1" "$2" 2>/dev/null; }
keys() { python3 -c 'import json,sys; print(" ".join(sorted(json.load(open(sys.argv[1]))["landings"])))' "$ST" 2>/dev/null; }
stk() { python3 "$CARRIER" stuck "$@" 2>&1; }
sline() { python3 "$CARRIER" stuck "$@" 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin)["line"])'; }
srvsha() { git --git-dir "$SRV/o/$1.git" rev-parse -q --verify "refs/heads/$2"; }
bsha() { gh api "repos/o/$1/pulls/$2" | python3 -c 'import json,sys; print(json.load(sys.stdin)["base"]["sha"])'; }   # the fake's base.sha
prstate() { python3 -c 'import json,sys; print([p for p in json.load(open(sys.argv[1])) if p["number"] == int(sys.argv[2])][0]["state"])' "$GH_STATE/prs.json" "$1"; }
reruns() { cat "$GH_STATE/reruns.txt" 2>/dev/null | tr '\n' ' ' | sed 's/ $//'; }
cb() { printf 'close/2026-11-10-%s-%s' "$1" "$(printf '%s' "$1" | shasum | cut -c1-12)"; }
# repo <name>: a server o/<name> and a work clone $W at master: THREAD.md (front matter), src/c.txt, a.txt, a handoff doc
repo() {
  local n=$1
  git init -q --bare -b master "$SRV/o/$n.git"
  W="$tmp/w/$n"; git init -q -b master "$W"; mkdir -p "$W/src" "$W/docs/handoffs"
  printf -- '---\nlast_touched: 2026-11-01\n---\n# T\n\n## Session log\n\n- base entry\n' > "$W/THREAD.md"
  printf 'c1\nc2\nc3\nc4\nc5\nc6\nc7\nc8\n' > "$W/src/c.txt"
  echo a > "$W/a.txt"; echo h > "$W/docs/handoffs/h.md"
  git -C "$W" add -A; git -C "$W" commit -qm base
  git -C "$W" remote add origin "$SRV/o/$n.git"; git -C "$W" push -q origin master
}
# co <branch> [<from>]: check out <branch> in $W: origin's copy when it has one, else a new one off <from> (origin/master)
co() {
  git -C "$W" fetch -q origin
  if [ -n "${2:-}" ]; then git -C "$W" checkout -q -B "$1" "$2"
  elif git -C "$W" rev-parse -q --verify "refs/remotes/origin/$1" >/dev/null; then git -C "$W" checkout -q -B "$1" "origin/$1"
  else git -C "$W" checkout -q -B "$1" origin/master; fi
}
# ci <subject>: commit everything in $W and push the branch; C is the commit
ci() { git -C "$W" add -A; git -C "$W" commit -qm "$1"; git -C "$W" push -q origin "HEAD:refs/heads/$(git -C "$W" symbolic-ref --short HEAD)"; C=$(git -C "$W" rev-parse HEAD); }
# put <branch> <file> <line> [<from>]: append <line> to <file> on <branch>, commit, push; C is the commit
put() { co "$1" "${4:-}"; mkdir -p "$(dirname "$W/$2")"; printf '%s\n' "$3" >> "$W/$2"; ci "$1: $3"; }
# sub <branch> <file> <old> <new>: replace a line on <branch>, commit, push
sub() { co "$1"; python3 -c 'import sys; p,o,n=sys.argv[1:]; t=open(p).read(); assert o in t, o; open(p,"w").write(t.replace(o,n,1))' "$W/$2" "$3" "$4"; ci "$1: $3 -> $4"; }
# pr <repo> <branch> [<field>=<json>…] → N: a PR in the fake's state (open, labelled landing, by me, base master), its
# base.sha the base tip now, as GitHub records it at a create (it moves only when the head does)
pr() {
  N=$(python3 - "$GH_STATE/prs.json" "$@" <<'PY'
import json, os, subprocess, sys
f, repo, branch = sys.argv[1:4]
try:
    prs = json.load(open(f))
except FileNotFoundError:
    prs = []
n = max([p["number"] for p in prs] + [0]) + 1
p = {"number": n, "url": "https://github.com/o/%s/pull/%d" % (repo, n), "state": "OPEN", "headRefName": branch,
     "headRefOid": "", "isCrossRepository": False, "author": {"login": "me"}, "autoMergeRequest": None,
     "repo": "o/" + repo, "labels": ["landing"], "base": "master"}
for kv in sys.argv[4:]:
    k, _, v = kv.partition("=")
    p[k] = json.loads(v)
tip = lambda ref: subprocess.run(["git", "--git-dir", os.path.join(os.environ["SRV"], "o", repo + ".git"), "rev-parse",
                                  "-q", "--verify", "refs/heads/" + ref], capture_output=True, text=True).stdout.strip()
p["seenHead"], p["baseOid"] = tip(branch), tip(p["base"])
prs.insert(0, p)
json.dump(prs, open(f, "w"))
print(n)
PY
)
}
# setf <n> <field>=<json>…: edit a PR in the fake's state
setf() {
  python3 - "$GH_STATE/prs.json" "$@" <<'PY'
import json, sys
f, n = sys.argv[1], int(sys.argv[2])
prs = json.load(open(f))
for p in prs:
    if p["number"] == n:
        for kv in sys.argv[3:]:
            k, _, v = kv.partition("=")
            p[k] = json.loads(v)
json.dump(prs, open(f, "w"))
PY
}
# mark <repo> <n> <sha> [<prefix>]: a `Landing queued (ADR 0078 d2): <sha>` comment by me, the next id
mark() {
  python3 - "$GH_STATE/comments/o/$1/$2.json" "${4:-Landing queued (ADR 0078 d2): }$3" <<'PY'
import json, os, sys
f, body = sys.argv[1:3]
os.makedirs(os.path.dirname(f), exist_ok=True)
try:
    cs = json.load(open(f))
except FileNotFoundError:
    cs = []
cs.append({"id": max([c["id"] for c in cs] + [0]) + 1, "user": {"login": "me"}, "body": body + "\n\nmore", "head": ""})
json.dump(cs, open(f, "w"))
PY
}
AM='autoMergeRequest={"mergeMethod":"MERGE"}'   # a PR whose auto-merge is already queued
puts() { ghlog | grep -F -- "--method PUT" ; }
writes() { ghlog | grep -E -- '--method (PUT|POST|PATCH)|pr merge' ; }
# The fix task's vault (shards 7 and 8): $V, passed to a pass as `-- --vault "$V"`; every other case's HOME holds none.
V="$tmp/vault"; TK="$V/Work/Tasks"
vreset() { rm -rf "$V"; mkdir -p "$TK" "$V/Work/Projects/Alpha"; }
# fx <key> <field>: one field of an entry's fix record (None when absent)
fx() { python3 -c 'import json,sys; print((json.load(open(sys.argv[1]))["landings"].get(sys.argv[2], {}).get("fix") or {}).get(sys.argv[3]))' "$ST" "$1" "$2" 2>/dev/null; }
# proj <name> <repos entry> [<launch>]: a live project note under Alpha declaring the entry
proj() { { printf -- '---\ntags: [project]\narea: "[[Alpha]]"\nstatus: active\nrepos: ["%s"]\n' "$2"; [ -n "${3:-}" ] && printf 'launch: %s\n' "$3"; printf -- '---\n\n# %s\n' "$1"; } > "$V/Work/Projects/Alpha/$1.md"; }
# note <stem>: the fix task's text; nfiles <prefix>: how many task notes start with it
note() { cat "$TK/$1.md" 2>/dev/null; }
nfiles() { ls "$TK" 2>/dev/null | grep -c "^$1"; }
# nfm <stem> <python>: edit the note's text, `t`, in place
nfm() { python3 -c 'import sys; p=sys.argv[1]; t=open(p).read(); exec(sys.argv[2]); open(p,"w").write(t)' "$TK/$1.md" "$2"; }
# origin <repo>: the work clone's origin as GitHub names it (the insteadOf maps it onto the server)
origin() { git -C "$W" remote set-url origin "https://github.com/o/$1.git"; }
RED=(GH_CHECKS=fail "GH_STEPS=Run tests")   # one Actions job failing at its test step: a real red
lines() { grep -c -- "$2" "$TK/$1.md" 2>/dev/null; }   # lines <stem> <text>: how many of the note's lines hold it

shard_1() {
echo "== C0. quiet passes, and the rate limit"
python3 -c 'import ast, sys; ast.parse(open(sys.argv[1]).read(), sys.argv[1], feature_version=(3, 9))' "$CARRIER"; ok "$?" 0 "C0: the carrier parses as python 3.9, its floor"
reset; carrier
ok "$rc|$out" "0|" "C0: no PR: exit 0, nothing printed"
ok "$(cnt "$(ghlog)" "search prs")|$(cnt "$(ghlog)" "api user")" "2|0" "C0: … two searches and no api user"
has "$(ghlog)" "search prs --state open --author @me --label landing --limit 100 --json repository,number,url" "C0: … the labelled search"
has "$(ghlog)" "search prs --state open --author @me --head close --limit 100 --json repository,number,url" "C0: … and the close/ head search"
ok "$(ef _pass lastPass)" "$(at $CLK)" "C0: … lastPass is the pass's time"
cp "$ST" "$tmp/c0.json"; : > "$LOG_GH"
python3 "$CARRIER" run --now "$(at $((CLK + 5)))" > "$tmp/c0.out" 2>&1; rc=$?
ok "$rc|$(cat "$tmp/c0.out")|$(ghlog | grep -c .)" "3||0" "C0: 5 minutes on: exit 3 (not due), no output, no call"
ok "$(cmp -s "$ST" "$tmp/c0.json" && echo same)" same "C0: … landings.json byte-identical"
python3 "$CARRIER" run --now "$(at $((CLK + 15)))" >/dev/null 2>&1; rc=$?
ok "$rc|$(cnt "$(ghlog)" "search prs")" "0|2" "C0: 15 minutes on: it searches again"
python3 "$CARRIER" run --now "$(at $((CLK - 600)))" >/dev/null 2>&1; rc=$?
ok "$rc" 0 "C0: a lastPass in the future never blocks"
CLK=$((CLK + 20))

echo "== C1. behind and green: update-branch, expected_head_sha, updatedFrom"
reset; repo r1; B=$(cb r1); put "$B" THREAD.md "- r1 entry"; H=$C; put master a.txt "moved"; pr r1 "$B" "$AM"
carrier GH_CHECKS=pass
ok "$rc" 0 "C1: exit 0"
has "$(ghlog)" "api --method PUT repos/o/r1/pulls/$N/update-branch -f expected_head_sha=$H" "C1: update-branch pinned to the head"
has "$out" "o/r1#$N: update-branch requested (from ${H:0:12})" "C1: … and says so"
ok "$(ef "o/r1#$N" updatedFrom)|$(ef "o/r1#$N" kind)" "$H|close-out" "C1: updatedFrom recorded, kind close-out"
ok "$(ef "o/r1#$N" movedAt)" "$(at $CLK)" "C1: first sight starts the clock"

echo "== C1b. one update-branch per repo per pass"
reset; repo r1b; B1=$(cb r1b1); put "$B1" THREAD.md "- one"; B2=$(cb r1b2); put "$B2" a.txt "two" ; put master src/c.txt "moved"
pr r1b "$B1" "$AM"; N1=$N; pr r1b "$B2" "$AM"; N2=$N
repo r1c; B3=$(cb r1c); put "$B3" THREAD.md "- three"; put master a.txt moved; pr r1c "$B3" "$AM"; N3=$N
carrier GH_CHECKS=pass
ok "$(ghlog | grep -c 'update-branch')" 2 "C1b: two update-branches: one per repo"
ok "$(ghlog | grep -c 'repos/o/r1b/pulls/[0-9]*/update-branch')|$(ghlog | grep -c 'repos/o/r1c/pulls/[0-9]*/update-branch')" "1|1" "C1b: … one in each repo"
has "$(ghlog)" "repos/o/r1b/pulls/$N1/update-branch" "C1b: the first in order takes the slot"
ok "$(ef "o/r1b#$N2" outcome)" "waiting its turn to be brought current" "C1b: the other waits its turn"
carrier GH_CHECKS=pass
ok "$(ghlog | grep -c 'repos/o/r1b/pulls/[0-9]*/update-branch')" 1 "C1b: the next pass, one update-branch again"
has "$(ghlog)" "repos/o/r1b/pulls/$N2/update-branch" "C1b: … for the one that waited (least recently handled first)"

echo "== C1c. behind and pending, or behind and genuinely red: no update"
reset; repo r1d; B=$(cb r1d); put "$B" THREAD.md "- d"; put master a.txt moved; pr r1d "$B" "$AM"
carrier GH_CHECKS=pending
ok "$(writes | grep -c .)" 0 "C1c: pending: no write"
ok "$(ef "o/r1d#$N" outcome)" "waiting for its checks" "C1c: … waiting for its checks"
carrier GH_CHECKS=fail
ok "$(writes | grep -c .)" 0 "C1c: genuinely red: no write"
has "$(ef "o/r1d#$N" outcome)" "not re-run: a genuine failure in build (Run tests)" "C1c: … the outcome names the genuine step"

echo "== C2. an unknown mergeability is re-read; one that stays unknown is no act"
reset; repo r2; B=$(cb r2); put "$B" THREAD.md "- r2"; put master a.txt moved; pr r2 "$B" "$AM" 'mergeableState=["unknown","behind"]'
carrier GH_CHECKS=pass
ok "$(ghlog | grep -c "pulls/$N\$")" 2 "C2: read twice"
has "$(ghlog)" "pulls/$N/update-branch" "C2: … then update-branch"
setf "$N" 'mergeableState=["unknown","unknown","unknown","unknown"]'; m0=$(ef "o/r2#$N" movedAt)
carrier GH_CHECKS=pass
ok "$(ghlog | grep -c "pulls/$N\$")|$(writes | grep -c .)" "4|0" "C2: all unknown: four reads, no write"
ok "$(ef "o/r2#$N" outcome)|$(ef "o/r2#$N" movedAt)" "GitHub has not settled its mergeability|$m0" "C2: … has not settled, and movedAt unchanged"
}  # end shard_1

shard_2() {
echo "== C3. the resolver: both-add hunks and last_touched, newer side first"
reset
# r3h: the head's commit is the newer; r3b: the base's is. Each side adds a line at THREAD.md's end and moves last_touched.
side() {  # side <branch> <date> <line> <epoch>: last_touched and a line on <branch>, committed at <epoch>
  co "$1"; python3 -c 'import re,sys; p,d=sys.argv[1:]; t=open(p).read(); open(p,"w").write(re.sub(r"last_touched: [^\n]*", "last_touched: "+d, t, count=1))' "$W/THREAD.md" "$2"
  printf '%s\n' "$3" >> "$W/THREAD.md"; GIT_COMMITTER_DATE="$4 +0000" ci "$1: $3"
}
repo r3h; B3h=$(cb r3h); side "$B3h" 2026-11-03 "- head line" 1762900000; H3h=$C; side master 2026-11-02 "- base line" 1762800000; M3h=$C
pr r3h "$B3h" "$AM"; N3h=$N
repo r3b; B3b=$(cb r3b); side "$B3b" 2026-11-02 "- head line" 1762800000; H3b=$C; side master 2026-11-04 "- base line" 1762900000; M3b=$C
pr r3b "$B3b" "$AM"; N3b=$N
repo r3c; B3c=$(cb r3c); put "$B3c" docs/handoffs/h.md "head line"; H3c=$C; put master docs/handoffs/h.md "base line"; M3c=$C
pr r3c "$B3c" "$AM"; N3c=$N
# r3s: master moves after the PR's push, so GitHub's base.sha stays at the PR's base, stale
repo r3s; B3s=$(cb r3s); put "$B3s" THREAD.md "- head line"; H3s=$C; pr r3s "$B3s" "$AM"; N3s=$N; S3s=$(srvsha r3s master)
put master THREAD.md "- base line"; M3s=$C
ok "$(bsha r3s "$N3s")" "$S3s" "C3c: (the PR's base.sha is the tip before master moved)"
# r3d: two close-outs add one identical paragraph, the head a new one before it (12 Dec, #589)
repo r3d; B3d=$(cb r3d); put "$B3d" THREAD.md $'\nnew paragraph\n\nshared paragraph'; put master THREAD.md $'\nshared paragraph'
pr r3d "$B3d" "$AM"; N3d=$N
carrier PATH="$tmp/gitw:$PATH" GIT_SNAP="$ST" GH_CHECKS=pass
P=$(srvsha r3h "$B3h")
has "$out" "o/r3h#$N3h: resolved THREAD.md and pushed ${P:0:12}" "C3: resolved and pushed, and says so"
ok "$(git --git-dir "$SRV/o/r3h.git" rev-list --parents -n 1 "$P")" "$P $H3h $M3h" "C3: the pushed merge has parents [head, base]"
t=$(git --git-dir "$SRV/o/r3h.git" show "$P:THREAD.md")
ok "$(printf '%s\n' "$t" | tail -n 2 | tr '\n' '|')" "- head line|- base line|" "C3: both lines kept, the newer (head) first"
has "$t" "last_touched: 2026-11-03" "C3: … the later last_touched"
lacks "$t" "<<<<" "C3: … no conflict markers"
t=$(git --git-dir "$SRV/o/r3b.git" show "$(srvsha r3b "$B3b"):THREAD.md")
ok "$(printf '%s\n' "$t" | tail -n 2 | tr '\n' '|')" "- base line|- head line|" "C3: the base's newer line first when the base is newer"
has "$t" "last_touched: 2026-11-04" "C3: … and its later last_touched"
has "$(gitlog)" "clone --bare --filter=blob:none --no-tags --single-branch --branch master -c credential.helper= -c credential.helper=!gh auth git-credential -c core.hooksPath=/dev/null" \
  "C3: a bare partial clone, the inherited helpers cleared, then gh's, hooks off"
has "$(gitlog)" "write-tree --missing-ok" "C3: write-tree --missing-ok"
has "$(gitlog)" "-c core.hooksPath=/dev/null push origin $P:refs/heads/$B3h" "C3: pushed with hooks off, never forced"
lacks "$(gitlog | grep ' push ')" "--force" "C3: … no --force"
snap=$(grep -l -- "$P:refs/heads/" "$tmp"/snaps/push-*.argv | sed 's/argv$/json/')
ok "$(python3 -c 'import json,sys; e=json.load(open(sys.argv[1]))["landings"][sys.argv[2]]; print(e.get("pushed"), e.get("pushedFrom"))' "$snap" "o/r3h#$N3h" 2>/dev/null)" "$P $H3h" \
  "C3: the state file already held pushed and pushedFrom when the push ran (O1)"
ok "$(ls "$TMPDIR" | grep -c '^land-carrier-')" 0 "C3: no land-carrier-* directory left"
echo "== C14. the scratch clone runs under land.sh's prompt rule"
has "$(gitlog | grep 'clone --bare')" "|0|1|never" "C14: the clone's env carries GIT_TERMINAL_PROMPT=0 GH_PROMPT_DISABLED=1 GCM_INTERACTIVE=never"
echo "== C3b. a both-add hunk in a handoff doc is resolved"
P=$(srvsha r3c "$B3c")
has "$out" "o/r3c#$N3c: resolved docs/handoffs/h.md and pushed ${P:0:12}" "C3b: resolved"
ok "$(git --git-dir "$SRV/o/r3c.git" show "$P:docs/handoffs/h.md" | tr '\n' '|')" "h|base line|head line|" "C3b: both lines (a tie puts base first)"
echo "== C3c. master moved after the PR's push: the resolver merges the live tip, never the stale base.sha"
P=$(srvsha r3s "$B3s")
has "$out" "o/r3s#$N3s: resolved THREAD.md and pushed ${P:0:12}" "C3c: resolved and pushed"
ok "$(git --git-dir "$SRV/o/r3s.git" rev-list --parents -n 1 "$P")" "$P $H3s $M3s" "C3c: … a merge whose second parent is master's live tip"
echo "== C3d. a line both sides add is taken once"
P=$(srvsha r3d "$B3d")
has "$out" "o/r3d#$N3d: resolved THREAD.md and pushed ${P:0:12}" "C3d: resolved and pushed"
ok "$(git --git-dir "$SRV/o/r3d.git" show "$P:THREAD.md" | tail -n 5 | tr '\n' '|')" "- base entry||new paragraph||shared paragraph|" \
  "C3d: the shared paragraph once, the head's new one before it"
# _resolve_text's rows: <ours>|<theirs>|<head first>|<want>, lines split on ',', an empty field a blank line; one
# python3 run resolves every row, a line each
rows='a,,b|c|y|a,,b,c
a,,b|c|n|c,a,,b
- l1,- l2|- l2|y|- l1,- l2
n,,p,|p,|y|n,,p,
n,,p,|p,|n|n,,p,
h,s,a|k,s,b|y|h,s,a,k,s,b
,S,,A|,S,,B|y|,S,,A,,S,,B
,|c|y|,,c'
got=$(python3 - "$CARRIER" "$rows" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("lc", sys.argv[1]); lc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lc)
for row in sys.argv[2].splitlines():
    o, t, hf, _ = row.split("|")
    o, t = ([x + "\n" for x in s.split(",")] for s in (o, t))
    text = "x\n" + "".join([lc.OURS + "\n"] + o + [lc.BASE + "\n", lc.SEP + "\n"] + t + [lc.THEIRS + "\n"])
    out, why = lc._resolve_text(text, "THREAD.md", lambda: hf == "y")
    print(why or ",".join(out.splitlines()[1:]))
PY
)
k=0
while IFS='|' read -r o t hf want; do
  k=$((k + 1)); ok "$(printf '%s\n' "$got" | sed -n "${k}p")" "$want" "C3d: ours [$o] theirs [$t] head first $hf"
done <<< "$rows"

echo "== C3e. a side that already holds every line the other added is taken whole, its links repointed to a renamed task (#641)"
reset; repo r3e; B=$(cb r3e)
fm() { printf -- '---\nlast_touched: %s\n---\n# T\n\n' "$1"; }   # then the sections, by the caller
co master; { fm 2026-11-01; printf '%s\n' '**orient** filed [[x-followup-a-b]].' '' '1. [[r1]] runs.' '' '## Log' '' '- base entry'; } > "$W/THREAD.md"; ci "the merge base"
co "$B"; { fm 2026-11-04; printf '%s\n' '**r2 done**' '' '**r1 done**' '' '**orient** filed [[x-p7-4-a-b]].' '' '1. [[r1]] is done.' '' '## Log' '' '- r2 closed' '- r1 closed' '- base entry'; } > "$W/THREAD.md"; ci head; H=$C
co master; { fm 2026-11-01; printf '%s\n' '**r1 done**' '' '**orient** filed [[x-followup-a-b]].' '' '1. [[r1]] is done.' '' '## Log' '' '- r1 closed' '- base entry'; } > "$W/THREAD.md"; ci master
pr r3e "$B" "$AM"
carrier GH_CHECKS=pass
P=$(srvsha r3e "$B")
has "$out" "o/r3e#$N: resolved THREAD.md and pushed ${P:0:12}" "C3e: resolved and pushed"
ok "$(git --git-dir "$SRV/o/r3e.git" rev-parse "$P:THREAD.md")" "$(git -C "$W" rev-parse "$H:THREAD.md")" "C3e: … to the head's own THREAD.md"
# _side_whole's rows: <base>|<head>|<origin>|<want>, lines split on ',', `d<N>` THREAD.md's last_touched on day N; want is
# the side taken (`-` none: left to the hunk rules), a `d<N>` after it the date it then carries
rows='a|n,b,a|b,a|head
a|b,a|n,b,a|origin
a|n,b,a|c,a|-
a,z|n,a,z|a|-
a,z|n,a|a|head
a,[[x-followup-t]]|n,a,[[x-p1-2-t]]|a|-
a|n,[[x-p1-2-t]],a|[[x-followup-t]],a|head
a|n,[[x-p1-2-t|s]],a|[[x-t|s]],a|head
a|n,[[x-p1-2-t|s]],a|[[x-t|q]],a|-
a|n,[[x-followup-t]],a|[[x-p1-2-t]],a|-
a|n,[[x-p1-2-t]],a|[[x-p3-4-t]],a|-
a|n,[[x-p1-2-u]],a|[[x-followup-t]],a|-
a,b|n,c,b,a|c,b,a|head
a,b|n,a,b|b,a|-
a,l,z|a,m,z|a,z|-
a,l,z|a,z|a,m,z|-
a,l,z|a,m,c,z|a,c,z|-
p,a,q,b|p,c,q,n|p,n,q,b|-
a|n,[[y#s]],a|[[#s]],a|-
a|n,[[y#s]] [[#s]],a|[[#s]] [[y#s]],a|-
d1,a|d2,n,b,a|d3,b,a|head d3
d1,a|e,n,b,a|d3,b,a|-'
got=$(python3 -B - "$CARRIER" "$rows" <<'PY'
import importlib.util, re, sys
spec = importlib.util.spec_from_file_location("lc", sys.argv[1]); lc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lc)
day = re.compile(r"^d(\d)$")
def text(s):
    ls = s.split(",")
    head = ["---", "last_touched: 2026-11-0" + ls.pop(0)[1], "---"] if day.match(ls[0]) else []
    return "\n".join(head + ls) + "\n"
for row in sys.argv[2].splitlines():
    b, o, t, _ = re.split(r"\|(?![a-z]\]\])", row)
    b, o, t = map(text, (b, o, t))
    got = lc._side_whole(b, o, t, "THREAD.md", lambda: True)
    undated = lambda s: s and re.sub("last_touched: .*", "", s)
    name = "-" if got is None else "head" if undated(got) == undated(o) else "origin" if undated(got) == undated(t) else "?"
    d = re.search(r"last_touched: 2026-11-0(\d)", got or "")
    print(name + (" d" + d.group(1) if d else ""))
PY
)
k=0
while IFS= read -r row; do
  k=$((k + 1)); ok "$(printf '%s\n' "$got" | sed -n "${k}p")" "${row##*|}" "C3e: $row"
done <<< "$rows"

echo "== C4. ineligible conflicts: no push, and the outcome says why"
reset
repo r4a; B=$(cb r4a); sub "$B" THREAD.md "- base entry" "- base entry (head)"; sub master THREAD.md "- base entry" "- base entry (base)"; pr r4a "$B" "$AM"; N4a=$N
repo r4b; B=$(cb r4b); sub "$B" src/c.txt c2 c2-head; sub master src/c.txt c2 c2-base; pr r4b "$B" "$AM"; N4b=$N
repo r4c; B=$(cb r4c); put "$B" docs/handoffs/h.md "more"; co master; git -C "$W" rm -q docs/handoffs/h.md; ci "rm h"; pr r4c "$B" "$AM"; N4c=$N
repo r4e; B=$(cb r4e); sub "$B" THREAD.md "last_touched: 2026-11-01" "last_touched: someday"; sub master THREAD.md "last_touched: 2026-11-01" "last_touched: 2026-11-02"
pr r4e "$B" "$AM"; N4e=$N
carrier PATH="$tmp/gitw:$PATH" GH_CHECKS=pass
ok "$(gitlog | grep -c ' push ')" 0 "C4: nothing pushed"
has "$(ef "o/r4a#$N4a" outcome)" "not resolved: a conflict hunk in THREAD.md rewrites lines" "C4 (a): a rewrite hunk"
has "$(ef "o/r4b#$N4b" outcome)" "not resolved: src/c.txt conflicts, and it is no close-out path" "C4 (b): a code path conflicts"
has "$(ef "o/r4c#$N4c" outcome)" "not resolved: a CONFLICT (modify/delete) conflict on docs/handoffs/h.md" "C4 (c): modify/delete on a handoff doc"
has "$(ef "o/r4e#$N4e" outcome)" "not resolved: a conflict hunk in THREAD.md rewrites lines" "C4 (e): a last_touched that is no date"

echo "== C4d. a clean auto-merge of a code path beside a THREAD.md both-add is resolved"
reset; repo r4d; B=$(cb r4d)
co "$B"; sed -i.bak 's/^c1$/c1-head/' "$W/src/c.txt"; rm -f "$W/src/c.txt.bak"; printf -- '- head line\n' >> "$W/THREAD.md"; ci head; H=$C
co master; sed -i.bak 's/^c8$/c8-base/' "$W/src/c.txt"; rm -f "$W/src/c.txt.bak"; printf -- '- base line\n' >> "$W/THREAD.md"; ci base
pr r4d "$B" "$AM"
carrier GH_CHECKS=pass
P=$(srvsha r4d "$B")
has "$out" "o/r4d#$N: resolved THREAD.md and pushed ${P:0:12}" "C4d: resolved"
ok "$(git --git-dir "$SRV/o/r4d.git" show "$P:src/c.txt" | sed -n '1p;8p' | tr '\n' '|')" "c1-head|c8-base|" "C4d: … src/c.txt carries both sides' changes"
}  # end shard_2

shard_3() {
echo "== C5. a cancelled job is re-run, twice per head at most"
reset; repo r5; B=$(cb r5); put "$B" THREAD.md "- r5"; pr r5 "$B" "$AM"
carrier GH_CHECKS=cancelled
has "$(ghlog)" "api --method POST repos/o/r5/actions/runs/1/rerun-failed-jobs" "C5: rerun-failed-jobs on run 1"
has "$out" "o/r5#$N: re-ran run 1 (cancelled jobs)" "C5: … and says so"
ok "$(reruns)|$(ef "o/r5#$N" reruns)" "1|1" "C5: one rerun recorded"
carrier GH_CHECKS=cancelled
ok "$(reruns)|$(ef "o/r5#$N" reruns)" "1 1|2" "C5: a second pass, a second rerun"
carrier GH_CHECKS=cancelled
has "$(reruns)|$(ef "o/r5#$N" outcome)" "1 1|rerun budget spent" "C5: a third pass re-runs nothing: rerun budget spent"
put "$B" THREAD.md "- r5 more"
carrier GH_CHECKS=cancelled
ok "$(reruns)|$(ef "o/r5#$N" reruns)" "1 1 1|1" "C5: a new head resets the count"

echo "== C5b. a failed step is re-run only when it is setup; a status error never"
reset; repo r5b; B=$(cb r5b); put "$B" THREAD.md "- r5b"; pr r5b "$B" "$AM"
carrier GH_CHECKS=fail GH_STEPS="Configure (Debug)"
ok "$(reruns)" 1 "C5b: failure at Configure (Debug): re-run"
put "$B" THREAD.md "- next"
carrier GH_CHECKS=fail GH_STEPS="Run tests"
ok "$(reruns)" 1 "C5b: failure at Run tests: not re-run"
has "$(ef "o/r5b#$N" outcome)" "not re-run: a genuine failure in build (Run tests)" "C5b: … the outcome names it"
put "$B" THREAD.md "- again"
carrier GH_CHECKS=status-error
ok "$(reruns)" 1 "C5b: a status error: not re-run"
has "$(ef "o/r5b#$N" outcome)" "not re-run: status ci/legacy is error" "C5b: … the outcome names the status"

echo "== C5c. the classifier is merge-task.sh's own; with no merge-task.sh a failure is never re-run"
ok "$(printf 'Configure (Debug)\n' | bash "$MT" --classify-steps)|$(printf 'Run tests\n' | bash "$MT" --classify-steps)|$(printf 'Set up job\nInstall dependencies\n' | bash "$MT" --classify-steps)" \
  "infra|genuine|infra" "C5c: merge-task.sh --classify-steps: infra, genuine, infra"
mini="$tmp/mini/skills/_shared/scripts"; mkdir -p "$mini"
cp "$CARRIER" "$root/skills/_shared/scripts/background_job.py" "$root/skills/_shared/scripts/landing-register.py" "$mini/"
reset; repo r5c; B=$(cb r5c); put "$B" THREAD.md "- r5c"; pr r5c "$B" "$AM"
CLK=$((CLK + 20)); : > "$LOG_GH"
GH_CHECKS=fail GH_STEPS="Configure (Debug)" python3 "$mini/land-carrier.py" run --settle-wait 0 --now "$(at $CLK)" >/dev/null 2>&1
ok "$(reruns)" "" "C5c: a mini root with no merge-task.sh never re-runs a failure"
CLK=$((CLK + 20))
GH_CHECKS=cancelled python3 "$mini/land-carrier.py" run --settle-wait 0 --now "$(at $CLK)" >/dev/null 2>&1
ok "$(reruns)" 1 "C5c: … but still re-runs a cancelled job"

echo "== C5d. a genuine failure anywhere on the head beats every cancellation"
reset; repo r5d; B=$(cb r5d); put "$B" THREAD.md "- d"; pr r5d "$B" "$AM"
carrier GH_CHECKS=jobs GH_JOBS="1:failure:Run tests;1:cancelled:;1:cancelled:"
ok "$(reruns)" "" "C5d (i): the #149 shape (one failure, its siblings cancelled): no rerun"
has "$(ef "o/r5d#$N" outcome)" "Run tests" "C5d (i): … the outcome names Run tests"
put "$B" THREAD.md "- d2"
carrier GH_CHECKS=jobs GH_JOBS="1:cancelled:;2:failure:Run tests"
ok "$(reruns)" "" "C5d (ii): a cancelled run beside a genuine failure in another run: neither re-run"
put "$B" THREAD.md "- d3"
carrier GH_CHECKS=jobs GH_JOBS="1:cancelled:;2:failure:Set up job"
ok "$(reruns)|$(ef "o/r5d#$N" reruns)" "1 2|1" "C5d (iii): all proven: one POST per run, one rerun of the head"

echo "== C5e. timed_out and startup_failure go through the classifier; no failed step is genuine"
reset; repo r5e; B=$(cb r5e); put "$B" THREAD.md "- e"; pr r5e "$B" "$AM"
carrier GH_CHECKS=jobs GH_JOBS="1:timed_out:"
ok "$(reruns)" "" "C5e (i): timed out with no failed step: no rerun"
has "$(ef "o/r5e#$N" outcome)" "timed out with no failed step" "C5e (i): … says so"
put "$B" THREAD.md "- e2"
carrier GH_CHECKS=jobs GH_JOBS="1:timed_out:Set up job"
ok "$(reruns)" 1 "C5e (ii): timed out at Set up job: re-run"
put "$B" THREAD.md "- e3"
carrier GH_CHECKS=jobs GH_JOBS="1:startup_failure:"
ok "$(reruns)" 1 "C5e (iii): startup_failure with no step: no rerun"
put "$B" THREAD.md "- e4"
carrier GH_CHECKS=jobs GH_JOBS="1:action_required:"
has "$(reruns)|$(ef "o/r5e#$N" outcome)" "1|not re-run: job0 concluded action_required" "C5e (iv): action_required: no rerun"

echo "== C5f. a roll-up check is read through the shards it needs (p54-12)"
# The head's test.yml: `make test (ubuntu-latest)` is a roll-up (needs: shard, if: always()) over three shards. Its own
# step reads genuine, so without the roll-up read every red shard would leave it unproven and nothing re-run.
reset; repo r5f; B=$(cb r5f); co "$B"; mkdir -p "$W/.github/workflows"
cat > "$W/.github/workflows/test.yml" <<'YML'
name: test
on:
  pull_request:
jobs:
  shard:
    name: fast tier (shard ${{ matrix.shard }}/3)
    strategy:
      matrix:
        shard: [1, 2, 3]
    runs-on: ubuntu-latest
    steps:
      - run: bash tests/run.sh --fast --shard ${{ matrix.shard }}/3
  test:
    name: make test (ubuntu-latest)
    needs: shard
    if: ${{ always() }}
    runs-on: ubuntu-latest
    steps:
      - run: '[ "${{ needs.shard.result }}" = success ]'
YML
ci "the roll-up's workflow"; pr r5f "$B" "$AM"
RU='Run [ "${SHARDS}" = success ]'
SH=(GH_CHECKS=jobs GH_WORKFLOW=test "GH_JOB_NAMES=fast tier (shard 1/3);fast tier (shard 2/3);fast tier (shard 3/3);make test (ubuntu-latest)")
ok "$(printf '%s\n' "$RU" | bash "$MT" --classify-steps)" genuine "C5f: the roll-up's own step reads genuine"
carrier "${SH[@]}" "GH_JOBS=1:cancelled:;1:success:;1:success:;1:failure:$RU"
ok "$(reruns)|$(ef "o/r5f#$N" outcome)" "1|re-ran run 1 (cancelled jobs; 1 of 2)" "C5f (i): a shard cancelled, the roll-up failed: re-run"
put "$B" THREAD.md "- f2"
carrier "${SH[@]}" "GH_JOBS=1:success:;1:failure:Run actions/checkout@v5;1:success:;1:failure:$RU"
ok "$(reruns)|$(ef "o/r5f#$N" outcome)" "1 1|re-ran run 1 (infra steps Run actions/checkout@v5; 1 of 2)" \
  "C5f (ii): a shard failed in its checkout, the roll-up failed: re-run, the roll-up's step never classed"
put "$B" THREAD.md "- f3"
carrier "${SH[@]}" "GH_JOBS=1:failure:Run bash tests/run.sh --fast --shard 1/3;1:success:;1:cancelled:;1:failure:$RU"
has "$(reruns)|$(ef "o/r5f#$N" outcome)" \
  "1 1|not re-run: a genuine failure in fast tier (shard 1/3) (Run bash tests/run.sh --fast --shard 1/3)" \
  "C5f (iii): a shard failed in its test step, the roll-up failed: not re-run, the shard named"
put "$B" THREAD.md "- f4"
carrier GH_CHECKS=jobs GH_WORKFLOW=test "GH_JOB_NAMES=unit 1;unit 2;unit 3;make test (ubuntu-latest)" \
  "GH_JOBS=1:cancelled:;1:success:;1:success:;1:failure:$RU"
ok "$(reruns)" "1 1" "C5f (iv): a roll-up whose shards map to no job of the run is not proven: no rerun (fail-closed)"
has "$(ef "o/r5f#$N" outcome)" "not re-run: run 1: a roll-up check is not proven" "C5f (iv): … says so"

echo "== C13. a refused auto-merge falls through to update-branch, the resolver and the rerun"
reset
repo r13a; Ba=$(cb r13a); put "$Ba" THREAD.md "- a"; Ha=$C; put master a.txt moved; pr r13a "$Ba"; Na=$N
repo r13b; Bb=$(cb r13b); put "$Bb" THREAD.md "- head"; Hb=$C; put master THREAD.md "- base"; pr r13b "$Bb"; Nb=$N
repo r13c; Bc=$(cb r13c); put "$Bc" THREAD.md "- c"; Hc=$C; pr r13c "$Bc"; Nc=$N
carrier GH_MERGE=notallowed GH_CHECKS_MAP="$Ha=pass,$Hb=pass,$Hc=cancelled"
has "$(ghlog)" "pr merge $Na -R o/r13a --auto --merge" "C13: auto-merge asked for"
has "$(ghlog)" "repos/o/r13a/pulls/$Na/update-branch" "C13: refused and behind: update-branch the same pass"
has "$(ef "o/r13a#$Na" outcome)" "auto-merge not queued (GraphQL: Auto merge is not allowed" "C13: … the refusal noted"
ok "$(git --git-dir "$SRV/o/r13b.git" rev-list --parents -n 1 "$(srvsha r13b "$Bb")" | wc -w | tr -d ' ')" 3 "C13: refused and dirty: the resolver pushes a merge"
ok "$(reruns)" 1 "C13: refused and red with only infra: re-run"
}  # end shard_3

shard_4() {
echo "== C6. merges: auto-merge off, auto-merge allowed, a clean refusal, own-auto, own-marked, a stale marker"
reset; repo r6a; B=$(cb r6a); put "$B" THREAD.md "- a"; H=$C; pr r6a "$B"
carrier GH_AUTOMERGE=false GH_CHECKS=pass
has "$(ghlog)" "api --method PUT repos/o/r6a/pulls/$N/merge -f merge_method=merge -f sha=$H" "C6 (a): auto-merge off on the repo: PUT merge pinned to the head"
lacks "$(ghlog)" "--auto" "C6 (a): … no auto-merge asked for"
ok "$(prstate "$N")|$(keys)" "MERGED|_pass" "C6 (a): merged, and its entry dropped"
has "$out" "o/r6a#$N: merged at ${H:0:12}" "C6 (a): … and says so"
reset; repo r6b; B=$(cb r6b); put "$B" THREAD.md "- b"; pr r6b "$B"
carrier GH_CHECKS=pass
has "$(ghlog)" "pr merge $N -R o/r6b --auto --merge" "C6 (b): auto-merge allowed and off on the PR: queued"
ok "$(puts | grep -c .)|$out" "0|o/r6b#$N: auto-merge queued" "C6 (b): … no direct merge, and it says so"
reset; repo r6c; B=$(cb r6c); put "$B" THREAD.md "- c"; H=$C; pr r6c "$B"
carrier GH_MERGE=clean GH_CHECKS=pass
ok "$(ghlog | grep -nE -- '--auto --merge|pulls/[0-9]+/merge' | cut -d: -f2 | awk '{print $1}' | tr '\n' ' ')" "pr api " "C6 (c): the auto-merge refusal, then …"
has "$(ghlog)" "pulls/$N/merge -f merge_method=merge -f sha=$H" "C6 (c): … a direct merge in the same pass"
reset
repo r6d; put feat/d THREAD.md "- d"; pr r6d feat/d "$AM"; Nd=$N
repo r6e; put feat/e THREAD.md "- e"; He=$C; pr r6e feat/e; Ne=$N; mark r6e "$Ne" "$He"
repo r6f; put feat/f THREAD.md "- f"; Hf=$C; pr r6f feat/f; Nf=$N; mark r6f "$Nf" "$Hf"; put feat/f a.txt "after the queue"
carrier GH_CHECKS=pass
ok "$(writes | grep -c 'o/r6d')|$(ef "o/r6d#$Nd" kind)|$(ef "o/r6d#$Nd" outcome)" "0|own-auto|waiting for GitHub's auto-merge" "C6 (d): own-auto: no merge call, GitHub merges it"
has "$(ghlog)" "api --method PUT repos/o/r6e/pulls/$Ne/merge -f merge_method=merge -f sha=$He" "C6 (e): own-marked: PUT merge pinned to the bound head"
ok "$(writes | grep -c 'o/r6f')|$(ef "o/r6f#$Nf" kind)|$(ef "o/r6f#$Nf" cleared)" "0|own-unqueued|True" "C6 (f): a marker for an older head after an author push: own-unqueued, no write"

echo "== C6g. an own-marked PR the carrier brought current is followed and merged at the merge"
reset; repo r6g; put feat/g THREAD.md "- g"; S=$C; put master a.txt moved; pr r6g feat/g; mark r6g "$N" "$S"
carrier GH_UPDATE=merge GH_CHECKS=pass
M=$(srvsha r6g feat/g)
ok "$(ef "o/r6g#$N" bound)|$(git --git-dir "$SRV/o/r6g.git" log -1 --format=%ce "$M")" "$S|noreply@github.com" "C6g: bound to S, then a GitHub-made update-branch merge"
carrier GH_UPDATE=merge GH_CHECKS=pass
ok "$(ef "o/r6g#$N" bound)" "None" "C6g: (merged: the entry is gone)"
has "$(ghlog)" "api --method PUT repos/o/r6g/pulls/$N/merge -f merge_method=merge -f sha=$M" "C6g: the binding advanced to M, and PUT merge carries sha=M"

echo "== C6h. a head the binding cannot follow clears it, and a cleared binding stays cleared for its marker"
reset
repo r6h1; put feat/h THREAD.md "- h"; S1=$C; put master a.txt moved; pr r6h1 feat/h; N1=$N; mark r6h1 "$N1" "$S1"
co feat/h; git -C "$W" merge -q --no-ff --no-edit origin/master; git -C "$W" push -q origin feat/h
repo r6h2; put feat/h THREAD.md "- h"; S2=$C; put master a.txt moved; pr r6h2 feat/h; N2=$N; mark r6h2 "$N2" "$S2"
co feat/h; git -C "$W" merge -q --no-ff --no-commit origin/master >/dev/null 2>&1; echo extra >> "$W/a.txt"; git -C "$W" add -A
GIT_COMMITTER_NAME=GitHub GIT_COMMITTER_EMAIL=noreply@github.com git -C "$W" commit -qm "Merge branch 'master' into feat/h"; git -C "$W" push -q origin feat/h
carrier GH_CHECKS=pass
ok "$(writes | grep -c .)" 0 "C6h: no merge, no write"
ok "$(ef "o/r6h1#$N1" bound)|$(ef "o/r6h1#$N1" cleared)|$(ef "o/r6h1#$N1" kind)" "None|True|own-unqueued" "C6h (i): a session's own clean merge of master clears it"
ok "$(ef "o/r6h2#$N2" bound)|$(ef "o/r6h2#$N2" cleared)" "None|True" "C6h (ii): a GitHub-committer merge whose tree is not the clean merge clears it"
W="$tmp/w/r6h1"; git -C "$W" push -q -f origin "$S1:refs/heads/feat/h"; setf "$N1" 'mergeableState="clean"'
carrier GH_CHECKS=pass
ok "$(writes | grep -c 'o/r6h1')|$(ef "o/r6h1#$N1" kind)" "0|own-unqueued" "C6h (iii): forced back to S: still cleared for that marker, no merge"
mark r6h1 "$N1" "$S1"
carrier GH_CHECKS=pass
has "$(ghlog)" "api --method PUT repos/o/r6h1/pulls/$N1/merge -f merge_method=merge -f sha=$S1" "C6h (iii): a new queued marker on S starts over: PUT merge with sha=S"

echo "== C6i. a chain of carrier hops is followed from the last bound, never from S"
reset; repo r6i; put feat/i THREAD.md "- i"; S=$C; put master a.txt moved; pr r6i feat/i; mark r6i "$N" "$S"; m0=
carrier GH_UPDATE=merge GH_CHECKS=pass
M1=$(srvsha r6i feat/i); m0=$(ef "o/r6i#$N" movedAt)
ok "$(ef "o/r6i#$N" bound)|$(git --git-dir "$SRV/o/r6i.git" rev-list --parents -n 1 "$M1" | cut -d' ' -f2)" "$S|$S" "C6i (i): pass 1 binds S and update-branches to M1 [S, master]"
S0=$(srvsha r6i master); put master a.txt "moved again"
ok "$(bsha r6i "$N")" "$S0" "C6i (i): (master moved after the carrier's update-branch: the PR's base.sha is stale)"
carrier GH_UPDATE=merge GH_CHECKS=pass GH_SNAP="$ST"
M2=$(srvsha r6i feat/i)
ok "$(ef "o/r6i#$N" bound)|$(git --git-dir "$SRV/o/r6i.git" rev-list --parents -n 1 "$M2" | cut -d' ' -f2)" "$M1|$M1" "C6i (i): pass 2 still binds the GitHub merge M1 and update-branches again to M2 [M1, master']"
ok "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["landings"][sys.argv[2]]["bound"])' "$(ls "$GH_STATE"/snaps/*-put.json | head -1)" "o/r6i#$N")" "$M1" \
  "C6i (i): … the state file held bound=M1 when that PUT went (O1)"
ok "$(ef "o/r6i#$N" movedAt)" "$m0" "C6i (i): … the carrier's merges never move the clock"
carrier GH_UPDATE=merge GH_CHECKS=pass
has "$(ghlog)" "api --method PUT repos/o/r6i/pulls/$N/merge -f merge_method=merge -f sha=$M2" "C6i (i): pass 3 advances to M2 and merges with sha=M2"
reset; repo r6j; put feat/j THREAD.md "- j"; S=$C; put master a.txt moved; pr r6j feat/j; mark r6j "$N" "$S"
carrier GH_UPDATE=merge GH_CHECKS=pass
M1=$(srvsha r6j feat/j)
put master THREAD.md "- master's own line"
carrier GH_UPDATE=merge GH_CHECKS=pass
P=$(srvsha r6j feat/j)
ok "$(ef "o/r6j#$N" bound)|$(ef "o/r6j#$N" pushed)|$(ef "o/r6j#$N" pushedFrom)" "$M1|$P|$M1" "C6i (ii): bound advanced to M1, then the resolver pushed P from M1"
carrier GH_UPDATE=merge GH_CHECKS=pass
has "$(ghlog)" "api --method PUT repos/o/r6j/pulls/$N/merge -f merge_method=merge -f sha=$P" "C6i (ii): the next pass advances to P through pushedFrom and merges with sha=P"
}  # end shard_4

shard_5() {
echo "== C7. supersession: by base, by a later close-out, never across bases or by an own branch; tombstones"
reset
repo r7a; P=$(cb r7a); put "$P" THREAD.md "- p"; put master THREAD.md "- p"; pr r7a "$P" "$AM"; Na=$N
pl() {  # pl <repo> <L branch> [<L fields>…]: P adds "- p"; a later L adds "- p" and "- l"; Np, Nl
  local r=$1 l=$2; shift 2
  put "$(cb "$r-p")" THREAD.md "- p"; pr "$r" "$(cb "$r-p")" "$AM"; Np=$N
  put "$l" THREAD.md "- p"; put "$l" THREAD.md "- l"; pr "$r" "$l" "$AM" "$@"; Nl=$N
}
repo r7b; pl r7b "$(cb r7b-l)"; Pb=$Np; Lb=$Nl
repo r7c; git -C "$W" push -q origin master:dev; pl r7c "$(cb r7c-l)" 'base="dev"'; Pc=$Np
repo r7d; pl r7d feat/l; Pd=$Np
repo r7f; pl r7f "$(cb r7f-l)"; Pf=$Np; Lf=$Nl
repo r7g; pl r7g "$(cb r7g-l)"; Pg=$Np; Lg=$Nl
repo r7s; put "$(cb r7s)" THREAD.md "- p"; pr r7s "$(cb r7s)" "$AM"; Ns=$N; S7s=$(srvsha r7s master)   # base gains it later
repo r7h; pl r7h "$(cb r7h-l)"; Ph=$Np; Lh=$Nl                                                     # L is closed by M later
repo r7i; put "$(cb r7i-p)" THREAD.md "- p"; pr r7i "$(cb r7i-p)" "$AM"; Pi=$N                    # L, one commit, by base later
co "$(cb r7i-l)"; printf -- '- p\n- l\n' >> "$W/THREAD.md"; ci "- p and - l"; pr r7i "$(cb r7i-l)" "$AM"; Li=$N
repo r7r; sub "$(cb r7r-p)" THREAD.md "- base entry" "- base entry (rewritten)"; pr r7r "$(cb r7r-p)" "$AM"; Pr=$N
sub "$(cb r7r-l)" THREAD.md "- base entry" "- base entry (rewritten)"; put "$(cb r7r-l)" THREAD.md "- l"; pr r7r "$(cb r7r-l)" "$AM"; Lr=$N
carrier GH_CHECKS=pending
ok "$(prstate "$Na")|$(keys | tr ' ' '\n' | grep -c "^o/r7a#")" "CLOSED|0" "C7 (a): its lines on base, one commit: closed, the entry dropped"
has "$(cat "$GH_STATE/comments/o/r7a/$Na.json")" "Superseded (ADR 0078 d2): its lines are already on master" "C7 (a): … with a Superseded comment"
has "$(ghlog)" "api --method PATCH repos/o/r7a/pulls/$Na -f state=closed" "C7 (a): … then PATCH state=closed"
ok "$(prstate "$Pb")|$(ef "o/r7b#$Pb" supersededBy)" "CLOSED|o/r7b#$Lb" "C7 (b): carried by a later close-out: closed, supersededBy L"
has "$out" "o/r7b#$Pb: closed as superseded (https://github.com/o/r7b/pull/$Lb carries its lines)" "C7 (b): … and says so"
ok "$(prstate "$Pc")|$(ef "o/r7c#$Pc" outcome)" "OPEN|waiting for its checks" "C7 (c): an L on another base: kept (supersession read, no verdict)"
ok "$(prstate "$Pd")|$(ef "o/r7d#$Pd" outcome)" "OPEN|waiting for its checks" "C7 (d): an L on an own branch: kept"
ok "$(prstate "$Pr")|$(ef "o/r7r#$Pr" supersededBy)" "CLOSED|o/r7r#$Lr" \
  "C7 (r): P rewrites a THREAD.md line and L carries the rewrite and a new line: closed, supersededBy L"
ok "$(prstate "$Ns")|$(prstate "$Ph")|$(prstate "$Pi")" "OPEN|CLOSED|CLOSED" "C7 (a2) (h) (i): (P on r7s open; P on r7h and r7i closed by L)"
W="$tmp/w/r7s"; put master THREAD.md "- p"
ok "$(bsha r7s "$Ns")" "$S7s" "C7 (a2): (master gained P's lines after P's push: P's base.sha is stale)"
W="$tmp/w/r7h"; put "$(cb r7h-m)" THREAD.md "- m" "origin/$(cb r7h-l)"; pr r7h "$(cb r7h-m)" "$AM"; Mh=$N
W="$tmp/w/r7i"; co master; printf -- '- p\n- l\n' >> "$W/THREAD.md"; ci "the lines, by another route"
setf "$Lb" 'state="CLOSED"'; setf "$Lg" 'state="MERGED"'
carrier GH_CHECKS=pending
ok "$(prstate "$Pb")|$(ef "o/r7b#$Pb" supersededBy)" "OPEN|None" "C7 (e): L closed unmerged: P reopened"
has "$out" "o/r7b#$Pb: reopened (https://github.com/o/r7b/pull/$Lb closed unmerged)" "C7 (e): … and says so"
ok "$(keys | tr ' ' '\n' | grep -c "^o/r7g#$Pg\$")" 0 "C7 (g): L merged: P's tombstone dropped"
ok "$(ef "o/r7f#$Pf" supersededBy)" "o/r7f#$Lf" "C7 (f): (a tombstone stands while its L is open)"
ok "$(prstate "$Ns")|$(keys | tr ' ' '\n' | grep -c "^o/r7s#")" "CLOSED|0" \
  "C7 (a2): base gained P's lines after P's push: the next pass closes it, though its base.sha is stale"
ok "$(prstate "$Lh")|$(ef "o/r7h#$Lh" supersededBy)|$(prstate "$Ph")|$(ef "o/r7h#$Ph" supersededBy)" "CLOSED|o/r7h#$Mh|CLOSED|o/r7h#$Mh" \
  "C7 (h): L closed as superseded by M: P stays closed, its supersededBy passed on to M"
ok "$(prstate "$Li")|$(prstate "$Pi")|$(keys | tr ' ' '\n' | grep -c "^o/r7i#")" "CLOSED|CLOSED|0" \
  "C7 (i): L closed as superseded by base: P stays closed, its tombstone dropped"
carry() { ok "$(grep -c 'Reopened' "$GH_STATE/comments/o/$1/$2.json")|$(ghlog | grep -c "repos/o/$1/pulls/$2 -f state=open")" "0|0" "$3"; }
carry r7h "$Ph" "C7 (h): … no Reopened comment, no PATCH state=open"; carry r7i "$Pi" "C7 (i): … no Reopened comment, no PATCH state=open"
setf "$Lf" 'state="CLOSED"'
carrier GH_CHECKS=pending GH_PATCH=fail
ok "$(prstate "$Pf")|$(ef "o/r7f#$Pf" stuck)" "CLOSED|True" "C7 (f): the reopen fails: P stays closed and is flagged stuck"
has "$(sline --now "$(at $CLK)")" "o/r7f#$Pf: reopen failed (https://github.com/o/r7f/pull/$Lf closed unmerged)" "C7 (f): … listed by stuck at once"
carry r7h "$Ph" "C7 (h): the pass after: still no reopen"; carry r7i "$Pi" "C7 (i): the pass after: still no reopen"
ok "$(ef "o/r7h#$Ph" supersededBy)|$(ef "o/r7h#$Ph" outcome)" "o/r7h#$Mh|closed as superseded by https://github.com/o/r7h/pull/$Mh, which is open" \
  "C7 (h): … P's tombstone reads M, open"

echo "== C7n. a commit stranded under a close-out keeps it open, unless a later close-out carries both"
reset; repo r7n; P=$(cb r7n-p); put "$P" THREAD.md "- s"; X=$C; put "$P" THREAD.md "- c"
co master; printf -- '- s\n- c\n' >> "$W/THREAD.md"; ci "the lines, by another route"
pr r7n "$P" "$AM"; Pn=$N
carrier GH_CHECKS=pending
ok "$(prstate "$Pn")" OPEN "C7n: lines on base but two commits: not closed"
put "$(cb r7n-l)" THREAD.md "- l" "origin/$P"; pr r7n "$(cb r7n-l)" "$AM"; Ln=$N
carrier GH_CHECKS=pending
ok "$(prstate "$Pn")|$(ef "o/r7n#$Pn" supersededBy)" "CLOSED|o/r7n#$Ln" "C7n: an L carrying both commits: closed"

echo "== C8. the clock: 24 h unmoved is stuck; only an author's push restarts it"
reset; repo r8; B=$(cb r8); put "$B" THREAD.md "- r8"; pr r8 "$B" "$AM"
carrier GH_CHECKS=pending; t0=$(at $CLK)
CLK=$((CLK + 1440)); carrier GH_CHECKS=pending
has "$out" "o/r8#$N: stuck: unmoved since ${t0:0:16}: waiting for its checks" "C8 (a): unmoved for 24 h: stuck, and says so"
ok "$(ef "o/r8#$N" stuck)" True "C8 (a): … marked stuck"
carrier GH_CHECKS=pending
ok "$out" "" "C8 (a): … once"
ok "$(sline --now "$(at $CLK)")" "Landings: o/r8#$N: waiting for its checks (unmoved since ${t0:0:16})" "C8 (a): … and listed by stuck"
put "$B" THREAD.md "- an author's push"
carrier GH_CHECKS=pending
ok "$(ef "o/r8#$N" movedAt)|$(ef "o/r8#$N" stuck)" "$(at $CLK)|False" "C8 (b): an author push restarts movedAt"
m=$(ef "o/r8#$N" movedAt); put "$B" THREAD.md "- another push"
carrier GH_CHECKS=pending GH_COMMIT=fail
ok "$(ef "o/r8#$N" movedAt)" "$m" "C8 (d): a failed commits read restarts nothing"
reset; repo r8c; B=$(cb r8c); put "$B" THREAD.md "- c"; put master a.txt moved; pr r8c "$B" "$AM"
carrier GH_CHECKS=pass GH_UPDATE=merge; m=$(ef "o/r8c#$N" movedAt)
carrier GH_CHECKS=pending
ok "$(ef "o/r8c#$N" head)|$(ef "o/r8c#$N" movedAt)" "$(srvsha r8c "$B")|$m" "C8 (c): the carrier's update-branch merge is a new head that keeps the clock"
reset; repo r8e; B=$(cb r8e); put "$B" THREAD.md "- head"; put master THREAD.md "- base"; pr r8e "$B" "$AM"
carrier GH_CHECKS=pass; m=$(ef "o/r8e#$N" movedAt)
carrier GH_CHECKS=pending
ok "$(ef "o/r8e#$N" head)|$(ef "o/r8e#$N" movedAt)" "$(ef "o/r8e#$N" pushed)|$m" "C8 (e): the resolver's push is a new head that keeps the clock"

echo "== C9. own-unqueued and draft PRs: no write, stuck after a day"
reset; repo r9; put feat/u THREAD.md "- u"; pr r9 feat/u; Nu=$N; put feat/d THREAD.md "- d"; pr r9 feat/d 'draft=true'; Nd=$N
carrier GH_CHECKS=pass
ok "$(writes | grep -c .)|$(ef "o/r9#$Nu" outcome)|$(ef "o/r9#$Nd" outcome)" "0|not queued: left to its session|a draft: left to its session" \
  "C9: no write: left to its session"
CLK=$((CLK + 1440)); carrier GH_CHECKS=pass
ok "$(printf '%s\n' "$out" | grep -c ': stuck: unmoved since')" 2 "C9: … both stuck after 24 h"

echo "== C10. a repo on the landing register gets no write of any kind"
reset; repo r10; B=$(cb r10); put "$B" THREAD.md "- r10"; pr r10 "$B"; printf -- '- o/r10 — team repo\n' > "$LANDING_REGISTER"
carrier GH_CHECKS=pass
ok "$(writes | grep -c .)" 0 "C10: no write"
has "$(ef "o/r10#$N" outcome)" "landing register: listed o/r10: team repo" "C10: the outcome names the register"
: > "$LANDING_REGISTER"
}  # end shard_5

shard_6() {
echo "== C11. the deadline cuts a pass between PRs; a TERM stops the live child and keeps the written entries"
reset; repo r11; put "$(cb r11a)" THREAD.md "- a"; pr r11 "$(cb r11a)" "$AM" 'hang="pull"'; N1=$N
put "$(cb r11b)" THREAD.md "- b"; pr r11 "$(cb r11b)" "$AM"; N2=$N
# The pass runs on a virtual clock, so the runner's speed never moves the deadline: the clock stands still until PR 1's
# read starts, 2 s before the deadline, then moves on only by the bound of a call that ran past it.
cat > "$tmp/clocked.py" <<'PYD'
import importlib.util, os, sys, time, types
spec = importlib.util.spec_from_file_location("lc", os.environ["LC"]); lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
now, gh, run = [0.0], lc.gh, lc._run
def clocked_gh(*a, **kw):
    if a[-1] == os.environ["CUT_READ"]:
        now[0] = lc.DEADLINE_AT - 2
    return gh(*a, **kw)
def clocked_run(argv, timeout, **kw):
    res = run(argv, timeout, **kw)
    now[0] += timeout if res[3] else 0
    return res
lc.gh, lc._run = clocked_gh, clocked_run
lc.time = types.SimpleNamespace(**dict(vars(time), monotonic=lambda: now[0]))
sys.exit(lc.main())
PYD
real=$CARRIER; CARRIER="$tmp/clocked.py"
carrier LC="$real" CUT_READ="repos/o/r11/pulls/$N1" GH_CHECKS=pending PYTHONDONTWRITEBYTECODE=1
CARRIER=$real
ok "$rc" 0 "C11 (a): exit 0"
has "$(ef "o/r11#$N1" outcome)" "cannot read the PR: gh ran past 2 s" "C11 (a): PR 1's entry is written (its read stopped at the deadline)"
ok "$(keys | tr ' ' '\n' | grep -c "^o/r11#$N2\$")|$(ghlog | grep -c "pulls/$N2\$")" "0|0" "C11 (a): PR 2 untouched"
setf "$N1" 'hang=null'
carrier GH_CHECKS=pending
ok "$(ghlog | grep -E "pulls/($N1|$N2)\$" | head -1 | sed 's/.*pulls\///')" "$N2" "C11 (a): the next pass handles PR 2 first"
reset; repo r11t; put feat/a THREAD.md "- a"; pr r11t feat/a; N1=$N   # an own branch: its pass reads no later PR
put "$(cb r11tb)" THREAD.md "- b"; pr r11t "$(cb r11tb)" "$AM" 'hang="pull"'; N2=$N
CLK=$((CLK + 20)); rm -f "$GH_STATE/hang.pid"
GH_CHECKS=pending python3 "$CARRIER" run --settle-wait 0 --now "$(at $CLK)" > "$tmp/c11.out" 2>&1 & cpid=$!
i=0; while [ ! -s "$GH_STATE/hang.pid" ] && kill -0 "$cpid" 2>/dev/null && [ $i -lt 1200 ]; do sleep 0.1; i=$((i+1)); done
hp=$(cat "$GH_STATE/hang.pid" 2>/dev/null); holders+=("$hp")
kill -TERM "$cpid"; wait "$cpid"; rc=$?
ok "$rc" 143 "C11 (b): a TERM during PR 2's hung read: exit 143"
ok "$(ef "o/r11t#$N1" kind)" own-unqueued "C11 (b): PR 1's entry persists"
i=0; while kill -0 -- "-$hp" 2>/dev/null && [ $i -lt 100 ]; do sleep 0.1; i=$((i+1)); done
ok "$(kill -0 -- "-$hp" 2>/dev/null && echo alive || echo gone)" gone "C11 (b): the hung child's process group is gone"

echo "== C12. discovery and scope"
reset; carrier GH_SEARCH=fail
has "$out" "search failed: gh: HTTP 401: Bad credentials" "C12 (a): a failing search prints one line"
carrier GH_SEARCH=fail
ok "$out|$(sline --now "$(at $CLK)")" "|None" "C12 (a): … once, and is not listed within a day"
has "$(sline --now "$(at $((CLK + 1440)))")" "Landings: search: search failed: gh: HTTP 401: Bad credentials" "C12 (a): stuck lists the spell at 24 h"
carrier
ok "$(ef _pass searchFailedSince)" None "C12 (a): a search that works clears it"
reset
repo r12b; Bb=$(cb r12b); put "$Bb" THREAD.md "- b"; pr r12b "$Bb" "$AM" 'labels=[]'; Nb=$N
repo r12c; put close/fix-thing THREAD.md "- c"; pr r12c close/fix-thing 'labels=[]'; Nc=$N
repo r12d; put close/fix-thing THREAD.md "- d"; pr r12d close/fix-thing; Nd=$N
carrier PATH="$tmp/gitw:$PATH" GH_CHECKS=pass
ok "$(ef "o/r12b#$Nb" kind)" close-out "C12 (b): an unlabelled close-out with land.sh's branch is found by the --head close search"
ok "$(keys | tr ' ' '\n' | grep -c '^o/r12c#')|$(writes | grep -c 'o/r12c')|$(gitlog | grep 'clone' | grep -c 'o/r12c')" "0|0|0" \
  "C12 (c): an unlabelled close/fix-thing is out of scope: no entry, no write, no clone"
ok "$(ef "o/r12d#$Nd" kind)|$(writes | grep -c 'o/r12d')" "own-unqueued|0" "C12 (d): a labelled close/fix-thing takes the own-branch kinds: own-unqueued, no write"

echo "== C15. stuck: its JSON, a null line, the due rule, and _pass never an entry"
reset; mkdir -p "$(dirname "$ST")"
python3 - "$ST" "$(at 0)" "$(at 2000)" <<'PY'
import json, sys
p, old, future = sys.argv[1:]
e = lambda moved, **x: dict({"url": "https://github.com/o/x/pull/1", "kind": "close-out", "since": old, "movedAt": moved,
                             "outcome": "waiting for its checks"}, **x)
json.dump({"v": 1, "landings": {"_pass": {"lastPass": old}, "o/x#1": e(old), "o/x#2": e(future),
                                "o/x#3": e(old, supersededBy="o/x#4"), "o/x#5": e(old, supersededBy="o/x#4", stuck=True,
                                                                                  outcome="reopen failed")}}, open(p, "w"))
PY
j=$(stk --now "$(at 1500)")
ok "$(printf '%s' "$j" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(sorted(d), [sorted(r) for r in d["stuck"]][:1], [r["key"] for r in d["stuck"]])')" \
  "['line', 'state', 'stuck'] [['key', 'kind', 'movedAt', 'outcome', 'url']] ['o/x#1', 'o/x#5']" \
  "C15: {state, stuck: [{key, url, kind, movedAt, outcome}], line}: due a day after movedAt, a stuck tombstone; never a future movedAt, an unstuck tombstone or _pass"
has "$(sline --now "$(at 1500)")" "Landings: o/x#1: waiting for its checks (unmoved since ${T0:0:16}) · o/x#5: reopen failed" "C15: the line"
ok "$(sline --now "$(at 60)" | grep -c 'o/x#1')" 0 "C15: … within a day the entry is not due"
rm -f "$ST"; ok "$(sline)" None "C15: no file: a null line"
python3 "$CARRIER" stuck --now nope > /dev/null 2>&1; ok "$?" 2 "C15: a bad --now is usage, exit 2"
# --slug (open's landings line): one repo's rows, matched case-insensitively, and the search spell, which carries
# nothing in any repo. seed15 <since of the search spell>: o/x#1 and P/Y#9 a day old, then the spell.
seed15() {
python3 - "$ST" "$(at 0)" "$(at 10)" "$1" <<'PY'
import json, sys
p, t0, t1, sf = sys.argv[1:]
e = lambda url, moved: {"url": url, "kind": "close-out", "since": t0, "movedAt": moved, "outcome": "waiting for its checks"}
json.dump({"v": 1, "landings": {"_pass": {"lastPass": t0, "searchFailedSince": sf, "searchFailedWhy": "gh: HTTP 401"},
                                "o/x#1": e("https://github.com/o/x/pull/1", t0),
                                "P/Y#9": e("https://github.com/P/Y/pull/9", t1)}}, open(p, "w"))
PY
}
skeys() { stk "$@" | python3 -c 'import json,sys; d=json.load(sys.stdin); print([r["key"] for r in d["stuck"]], d["line"] is None)'; }
mkdir -p "$(dirname "$ST")"; seed15 "$(at 20)"
ok "$(skeys --now "$(at 1500)")" "['o/x#1', 'P/Y#9', 'search'] False" "C15 --slug: without it, every row in time order"
ok "$(skeys --slug o/x --now "$(at 1500)")" "['o/x#1', 'search'] False" "C15 --slug: o/x keeps its row and the search spell"
t20=$(at 20)
ok "$(sline --slug o/x --now "$(at 1500)")" \
  "Landings: o/x#1: waiting for its checks (unmoved since ${T0:0:16}) · search: search failed: gh: HTTP 401 (unmoved since ${t20:0:16})" \
  "C15 --slug: … its line holds o/x#1 and the spell, oldest first, never another repo's row"
ok "$(skeys --slug p/y --now "$(at 1500)")" "['P/Y#9', 'search'] False" "C15 --slug: p/y matches P/Y#9 (case-insensitive)"
# open's # thread:open-landings snippet, extracted from its fence and run under bash and zsh -f (the Bash tool is zsh),
# at a repo whose origin is GitHub's O/X and at one with no GitHub origin; its stuck read takes the wall clock, which
# is days past the seeded rows.
OPEN_MD=$root/skills/open/SKILL.md
awk '/^# thread:open-landings$/{on=1} on && /^```/{exit} on' "$OPEN_MD" > "$tmp/open-landings.sh"
git init -q "$tmp/c15gh"; git -C "$tmp/c15gh" remote add origin git@github.com:O/X.git
git init -q "$tmp/c15no"; git -C "$tmp/c15no" remote add origin https://example.com/o/x.git
shells=(bash); command -v zsh >/dev/null 2>&1 && shells+=("zsh -f")
for sh in "${shells[@]}"; do
  o=$(cd "$tmp" && CLAUDE_PLUGIN_ROOT="$root" top="$tmp/c15gh" $sh "$tmp/open-landings.sh" 2>/dev/null \
    | python3 -c 'import json,sys; print([r["key"] for r in json.load(sys.stdin)["stuck"]])')
  ok "$o" "['o/x#1', 'search']" "C15 open's snippet [$sh]: a GitHub origin O/X reads only o/x#1 and the search spell"
  o=$(cd "$tmp" && CLAUDE_PLUGIN_ROOT="$root" top="$tmp/c15no" $sh "$tmp/open-landings.sh" 2>/dev/null); rc=$?
  ok "$rc|$o" "0|" "C15 open's snippet [$sh]: no GitHub origin: no read, nothing printed"
done
seed15 "$(at 1400)"
ok "$(skeys --slug q/z --now "$(at 1500)")" "[] True" "C15 --slug: a repo with no row, the spell under a day: no rows, a null line"
for bad in bad o/ '' o/..; do
  o=$(python3 "$CARRIER" stuck --slug "$bad" 2>/dev/null); rc=$?
  ok "$rc|$o" "2|" "C15 --slug: '$bad' is usage, exit 2, nothing on stdout"
done

echo "== C16. marker: the newest marker-class comment by the login"
# mk <json>: the marker line and its rc, as "<line>|<rc>" (the line captured, so its newline never sits before the |).
# cm <id> <login> <body>: one comment object, into $c. The JSON is built by printf -v and passed as "$j", never written
# out inside "$(…)": bash 3.2 (macOS's /bin/bash) brace-expands a quoted {a,b} there, so each case split into words
# and passed vacuously on macOS while Linux failed it.
mk() { local o; o=$(printf '%s' "$1" | python3 "$CARRIER" marker --login me 2>/dev/null); echo "$o|$?"; }
cm() { printf -v c '{"id":%s,"user":{"login":"%s"},"body":"%s"}' "$1" "$2" "$3"; }
q='Landing queued (ADR 0078 d2): '
cm 1 me "${q}aaa"; a1=$c; cm 3 me "${q}bbb\\nmore"; b3=$c; cm 2 me 'Landing withdrawn (ADR 0078 d2): aaa'; w2=$c
cm 2 someone "${q}ccc"; s2=$c; cm 2 me 'Landing held (ADR 0028 § 3)\n\nwhy'; h2=$c
cm 7 me "${q}not-a-sha"; n7=$c; cm 8 me 'a plain comment'; p8=$c
j="[$a1][$b3,$w2]"; ok "$(mk "$j")" "queued bbb|0" "C16: concatenated pages, the newest by id"
j="[$a1,$s2]"; ok "$(mk "$j")" "queued aaa|0" "C16: another login's ignored"
j="[$a1,$h2]"; ok "$(mk "$j")" "none|0" "C16: after a hold: none"
j="[$a1,$w2]"; ok "$(mk "$j")" "none|0" "C16: after a withdrawal: none"
j="[$n7,$p8]"; ok "$(mk "$j")" "queued not-a-sha|0" "C16: any S, the head never consulted"
ok "$(mk 'not json')|$(mk '')" "|2||2" "C16: unreadable or empty JSON: exit 2"
printf '[]' | python3 "$CARRIER" marker >/dev/null 2>&1; ok "$?" 2 "C16: no --login: exit 2"

echo "== C17. --dry-run: would-lines, no state, no write, due or not"
reset; repo r17; B=$(cb r17); put "$B" THREAD.md "- r17"; H=$C; put master a.txt moved; pr r17 "$B" "$AM"
carrier GH_CHECKS=pass -- --dry-run
has "$out" "o/r17#$N: would request update-branch (from ${H:0:12})" "C17: a would-line"
ok "$([ -e "$ST" ] && echo written)|$(writes | grep -c .)" "|0" "C17: no state written, no write call"
mkdir -p "$(dirname "$ST")"; printf '{"v": 1, "landings": {"_pass": {"lastPass": "%s"}}}\n' "$(at $CLK)" > "$ST"
out=$(GH_CHECKS=pass python3 "$CARRIER" run --dry-run --settle-wait 0 --now "$(at $CLK)" 2>/dev/null); rc=$?
ok "$rc" 0 "C17: --dry-run runs even when not due"
has "$out" "would request update-branch" "C17: … and still says what it would do"

echo "== C18. another author's PR, or a head in another repo, is skipped"
reset; repo r18; put feat/x THREAD.md "- x"; pr r18 feat/x 'isCrossRepository=true'; Nx=$N
put feat/y THREAD.md "- y"; pr r18 feat/y 'author={"login":"someone"}'; Ny=$N
mkdir -p "$(dirname "$ST")"
printf '{"v": 1, "landings": {"o/r18#%s": {"url": "u", "since": "%s", "movedAt": "%s"}}}\n' "$Ny" "$(at $CLK)" "$(at $CLK)" > "$ST"
carrier GH_CHECKS=pass
ok "$(writes | grep -c .)" 0 "C18: no write"
ok "$(ef "o/r18#$Nx" outcome)" "skipped: its head is in another repository (fork/r18)" "C18: a cross-repo head is skipped"
ok "$(ef "o/r18#$Ny" outcome)" "skipped: the PR is someone's, not me's" "C18: another author's PR is skipped"
}  # end shard_6

shard_7() {
echo "== C19. a real red on an own branch files one fix task; a second pass files none"
reset; vreset; repo r19; origin r19; ln -s "$tmp/w" "$tmp/home/w"; proj P19 "~/w/r19" cc-x
put feat THREAD.md "- f"; H=$C; pr r19 feat "$AM" 'mergeableState="blocked"'; S19="landing-fix-o-r19-$N"; N19=$N
carrier "${RED[@]}" -- --vault "$V"
ok "$(nfiles landing-fix-)|$([ -f "$TK/$S19.md" ] && echo y)" "1|y" "C19 (1): exactly one task, $S19"
t=$(note "$S19")
has "$t" $'---\ntags: [task, alpha]\nstatus: open\n' "C19 (1): tags [task, alpha], status open"
has "$t" 'projects: ["[[P19]]", "[[Alpha]]"]' "C19 (1): … in P19 and its area"
has "$t" $'\nscheduled:\ndue:\n' "C19 (1): … undated (empty scheduled: and due:)"
has "$t" $'\nlaunch: cc-x\nlanding_pr: "o/r19#'"$N"$'"\n---\n' "C19 (1): … the project's launch:, and landing_pr:"
lacks "$t" "clears:" "C19 (1): … and no clears: (proven at Live; the carrier checks the landing moved)"
has "$t" "https://github.com/o/r19/pull/$N" "C19 (1): the body names the PR"
has "$t" '- `build`: https://github.com/o/r19/actions/runs/1/job/1' "C19 (1): … the failing check and its details"
has "$t" "##[error]boom: 2 tests failed" "C19 (1): … and its log down to the first error"
lacks "$t" "2026-11-10T09:59:58" "C19 (1): … the log's timestamps dropped"
has "$t" '- **Repo:** `~/w/r19`' "C19 (1): a Repo: line naming the repos: entry as written"
lacks "$t" "not a required check" "C19 (1): blocked, not unstable: no unstable clause"
lacks "$t" "mark the capture done" "C19 (1): … and no capture line"
has "$t" " ${H:0:12} (red): filed: not re-run: a genuine failure in build (Run tests)" "C19 (1): its Carrier log line"
has "$out" "o/r19#$N: fix task filed: [[$S19]]" "C19 (1): stdout says it was filed"
cp "$TK/$S19.md" "$tmp/c19.md"
carrier "${RED[@]}" -- --vault "$V"
ok "$(cmp -s "$TK/$S19.md" "$tmp/c19.md" && echo same)|$out" "same|" "C19 (2): a second pass: the note byte-identical, nothing printed"
put feat THREAD.md "- f2"
carrier "${RED[@]}" -- --vault "$V"
ok "$(lines "$S19" '(red): ')|$(lines "$S19" 'what to do now:')|$(lines "$S19" 'no longer covers')" "2|0|0" \
  "C19 (3): an author push, still red: one new (red) line, no new What to do (the same variant), no uncover line"
has "$out" "o/r19#$N: fix task noted: [[$S19]]" "C19 (3): … stdout says it was noted"
ok "$(fx "o/r19#$N" current)" True "C19 (3): … and it still covers the landing (the key wins over the author push)"
put feat THREAD.md "- f3"
carrier GH_CHECKS=pending -- --vault "$V"
ok "$(fx "o/r19#$N" current)|$(lines "$S19" 'this task no longer covers the landing: waiting for its checks')|$out" "False|1|" \
  "C19 (4): an author push, then pending: uncovered, one line saying so, nothing printed"
carrier "${RED[@]}" -- --vault "$V"
ok "$(lines "$S19" '(red): ')|$(fx "o/r19#$N" current)" "3|True" "C19 (5): the same head red: one new (red) line, covered again"

echo "== C19b. a covered landing is never stuck; a taken-out fix task lists it"
CLK=$((CLK + 1440)); carrier "${RED[@]}" -- --vault "$V"
ok "$(stk --now "$(at $CLK)" | grep -c "o/r19#$N")|$(sline --now "$(at $CLK)")|$(printf '%s\n' "$out" | grep -c 'stuck:')" "0|None|0" \
  "C19b: a day on, red and covered: no stuck row, a null line, no stuck: line"
carrier GH_CHECKS=404 -- --vault "$V"
ok "$(stk --now "$(at $CLK)" | grep -c "o/r19#$N")|$(fx "o/r19#$N" current)" "0|True" "C19b: an unread checks read keeps it covered"
nfm "$S19" 't = t.replace("status: open\n", "status: open\ntaken_out: 2\ntaken_out_next: rewrite\n", 1)'
carrier "${RED[@]}" -- --vault "$V"
has "$(sline --now "$(at $CLK)")" "o/r19#$N: its fix task [[$S19]] was taken out (taken_out_next: rewrite): " \
  "C19b: taken out (ADR 0070's marker): listed, naming the task and the marker"
nfm "$S19" 't = t.replace("taken_out_next: rewrite\n", "", 1)'
carrier "${RED[@]}" -- --vault "$V"
ok "$(stk --now "$(at $CLK)" | grep -c "o/r19#$N")" 0 "C19b: the marker removed: off the list again"

echo "== C19g. checks green uncover it, and a day-old landing then lists for its own reason"
carrier GH_CHECKS=pass -- --vault "$V"
has "$(sline --now "$(at $CLK)")" "o/r19#$N: waiting (mergeable_state blocked, checks green)" "C19g: listed for the stop the task does not cover"
ok "$(lines "$S19" 'no longer covers')|$(fx "o/r19#$N" open)|$(fx "o/r19#$N" current)" "2|True|False" \
  "C19g: … one more uncover line; the task open, no longer current"

echo "== C19h. the note lock: a held lock writes no line, and the next pass writes it once"
# The holder keeps the lock until the case kills it (or its shard is gone), never for a fixed time, so a slow runner's
# pass still meets the lock held; the wait for it ends early if the holder died before taking it.
python3 -B - "$CARRIER" "$TK/$S19.md" "$tmp/held" <<'PYH' &   # -B: no bytecode beside the script
import fcntl, importlib.util, os, sys, time
spec = importlib.util.spec_from_file_location("lc", sys.argv[1]); lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
lp = lc._note_lock_path(sys.argv[2]); lp.parent.mkdir(parents=True, exist_ok=True)
fh = open(lp, "a"); fcntl.flock(fh, fcntl.LOCK_EX)
open(sys.argv[3], "w").write("held\n")
ppid = os.getppid()
while os.getppid() == ppid:
    time.sleep(0.1)
PYH
hp=$!; holders+=("$hp")
i=0; while [ ! -s "$tmp/held" ] && kill -0 "$hp" 2>/dev/null && [ $i -lt 1200 ]; do sleep 0.1; i=$((i+1)); done
k0=$(fx "o/r19#$N" key); n0=$(lines "$S19" '(red): ')
put feat THREAD.md "- f4"; H4=$C
carrier THREAD_NOTE_LOCK_TIMEOUT=1 "${RED[@]}" -- --vault "$V"
ok "$(lines "$S19" '(red): ')|$(fx "o/r19#$N" key)" "$n0|$k0" "C19h: the lock held: no new line, fix.key unchanged"
has "$(ef "o/r19#$N" outcome)" "no fix task (cannot write $S19: timed out after 1s waiting for the note lock" "C19h: … the outcome says why"
kill "$hp"; wait "$hp" 2>/dev/null
carrier "${RED[@]}" -- --vault "$V"
ok "$(lines "$S19" " ${H4:0:12} (red): ")|$(fx "o/r19#$N" key)" "1|red:$H4:build" "C19h: the lock free: the next pass writes the line once"

echo "== C19i. _fm reads comment and blank lines and refuses any other shape; an unreadable note is never answered"
out=$(python3 -B - "$CARRIER" <<'PYF'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("lc", sys.argv[1]); lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
rows = [("---\nstatus: open\n\n# Optional launch context (qualifying dev tasks only)\n  # launch: cc-x\nlaunch: cc-x\n---\n",
         {"status": "open", "launch": "cc-x"}),
        ("---\nstatus: open\ncontexts: []\n  nested: x\n---\n", None),
        ("---\nstatus: open\nsummary: |\n  two lines\n---\n", None)]
print(" ".join(str(lc._fm(t) == want) for t, want in rows))
PYF
)
ok "$out" "True True True" "C19i (i): _fm reads comment and blank lines through; a nested map or a block scalar is unreadable"
nfm "$S19" 't = t.replace("contexts: []\n", "contexts: []\n  nested: x\n", 1)'
cp "$TK/$S19.md" "$tmp/c19i.md"; k0=$(fx "o/r19#$N" key)
CLK=$((CLK + 1440)); carrier "${RED[@]}" -- --vault "$V"
ok "$(cmp -s "$TK/$S19.md" "$tmp/c19i.md" && echo same)|$(nfiles landing-fix-)" "same|1" "C19i (ii): a day on, its note unreadable: no write, no second task"
has "$(ef "o/r19#$N" outcome)" "no fix task ([[$S19]]'s frontmatter cannot be read)" "C19i (ii): … the outcome names the note"
ok "$(fx "o/r19#$N" open)|$(fx "o/r19#$N" key)|$(stk --now "$(at $CLK)" | grep -c "o/r19#$N")" "None|$k0|1" \
  "C19i (ii): … fix.open null, fix.key unchanged, and listed"

echo "== C19c. an own branch unqueued a day, a draft too, gets a review task; a failed read, a draft close-out or a hold never"
reset; vreset
repo r19c; origin r19c; proj P19c "$W"; put feat THREAD.md "- c"; pr r19c feat; Nc=$N
put wip THREAD.md "- d"; pr r19c wip 'draft=true'; Nd=$N
repo r19c3; origin r19c3; proj P19c3 "$W"; put "$(cb r19c3)" THREAD.md "- d"; pr r19c3 "$(cb r19c3)" 'draft=true'; N3=$N
repo r19c4; origin r19c4; proj P19c4 "$W"; put feat/h THREAD.md "- h"; pr r19c4 feat/h; N4=$N; mark r19c4 "$N4" "" "Landing held (ADR 0028 § 3)"
carrier GH_CHECKS=pass -- --vault "$V"
ok "$(nfiles landing-fix-)" 0 "C19c: under a day: no task"
CLK=$((CLK + 1440)); carrier GH_CHECKS=pass -- --vault "$V"
t=$(note "landing-fix-o-r19c-$Nc")
has "$t" "(review): filed: unqueued a day on (not queued: left to its session)" "C19c (i): own-unqueued a day: one review task"
has "$t" "/fresh-review" "C19c (i): … its What to do names /fresh-review"
has "$(note "landing-fix-o-r19c-$Nd")" "(review): filed: unqueued a day on (a draft: left to its session)" \
  "C19c (v): an own draft a day on: its marker read then, no hold, one review task"
ok "$(nfiles landing-fix-o-r19c3-)|$(stk --now "$(at $CLK)" | grep -c "o/r19c3#$N3")" "0|1" "C19c (iii): a draft close-out: no task, listed"
ok "$(nfiles landing-fix-o-r19c4-)|$(stk --now "$(at $CLK)" | grep -c "o/r19c4#$N4")" "0|1" "C19c (iv): a held landing: no task, listed"
has "$(ef "o/r19c4#$N4" outcome)" "held (ADR 0028 § 3)" "C19c (iv): … its outcome says it is held"
reset; vreset; repo r19c2; origin r19c2; proj P19c2 "$W"; put feat THREAD.md "- c2"; pr r19c2 feat
carrier GH_CHECKS=pass -- --vault "$V"
CLK=$((CLK + 1440)); carrier GH_CHECKS=pass GH_COMMENTS=fail -- --vault "$V"
ok "$(nfiles landing-fix-)|$(stk --now "$(at $CLK)" | grep -c "o/r19c2#$N")" "0|1" "C19c (ii): its comments unread: no task, listed"

echo "== C19d. no live project declares the repo: no task, said why, listed"
reset; vreset; repo r19d; origin r19d; put feat THREAD.md "- d"; pr r19d feat "$AM"
carrier "${RED[@]}" -- --vault "$V"
ok "$(nfiles landing-fix-)" 0 "C19d: no task"
has "$(ef "o/r19d#$N" outcome)" "no fix task (no live project's repos: has origin o/r19d)" "C19d: … the outcome says why"
CLK=$((CLK + 1440)); carrier "${RED[@]}" -- --vault "$V"
ok "$(stk --now "$(at $CLK)" | grep -c "o/r19d#$N")" 1 "C19d: … listed a day on"

echo "== C19e. --dry-run says it would file, and writes nothing"
reset; vreset; repo r19e; origin r19e; proj P19e "$W"; put feat THREAD.md "- e"; pr r19e feat "$AM"
carrier "${RED[@]}" -- --vault "$V" --dry-run
has "$out" "o/r19e#$N: would file fix task [[landing-fix-o-r19e-$N]]" "C19e: a would-line"
ok "$(nfiles landing-fix-)|$([ -e "$ST" ] && echo state)" "0|" "C19e: no task, no state"

echo "== C19f. a red no pass has read for real files nothing"
reset; vreset; repo r19f; origin r19f; proj P19f "$W"; put feat THREAD.md "- f"; pr r19f feat "$AM"
TWO=(GH_CHECKS=jobs "GH_JOBS=1:failure:Run tests;1:failure:Run tests")
carrier "${TWO[@]}" GIT_CONFIG_COUNT=1 "GIT_CONFIG_KEY_0=url.file://$tmp/nowhere/.insteadOf" GIT_CONFIG_VALUE_0=https://github.com/o/r19f -- --vault "$V"
has "$(ef "o/r19f#$N" outcome)" "roll-up checks cannot be read (the clone failed" "C19f (i): the roll-up clone fails: unread"
ok "$(nfiles landing-fix-)" 0 "C19f (i): … no task"
mini="$tmp/mini19"; mkdir -p "$mini/skills/_shared/scripts" "$mini/skills/execute/scripts"
cp "$CARRIER" "$root/skills/_shared/scripts/background_job.py" "$root/skills/_shared/scripts/landing-register.py" "$mini/skills/_shared/scripts/"
printf '#!/bin/bash\nexit 1\n' > "$mini/skills/execute/scripts/merge-task.sh"
C0=$CARRIER; CARRIER="$mini/skills/_shared/scripts/land-carrier.py"
carrier "${RED[@]}" -- --vault "$V"
has "$(ef "o/r19f#$N" outcome)" "not re-run: the step classifier could not be read (exit 1" "C19f (ii): a classifier that exits 1: unread"
ok "$(nfiles landing-fix-)" 0 "C19f (ii): … no task"
v0=$(find "$V" -type f | sort | xargs cat | shasum)
carrier "${TWO[@]}" -- --vault "$V"
has "$(ef "o/r19f#$N" outcome)" "roll-up checks cannot be read (no lead-integrate" "C19f (iii): no roll-up reader in the bundle: unread"
ok "$(nfiles landing-fix-)|$(find "$V" -type f | sort | xargs cat | shasum)" "0|$v0" "C19f (iii): … no task, the vault untouched"
CARRIER=$C0
}  # end shard_7

shard_8() {
echo "== C20. a close-out red: a pending base only waits; a red one files a base task a day after it first reads red; a green one brings it current once, never chased"
# strict false: with no up-to-date rule GitHub reads a red head unstable, not behind, after the base moves; the carrier
# reads compare, not mergeable_state, so the chase is the same, and the noted line carries the unstable clause
reset; vreset; repo r20; origin r20; proj P20 "$W"
B=$(cb r20); put "$B" THREAD.md "- r20"; H=$C; put master a.txt moved; M=$C; pr r20 "$B" "$AM" 'strict=false'; S="landing-fix-o-r20-$N"
carrier GH_CHECKS=fail "GH_CHECKS_MAP=$M=pending" -- --vault "$V"
CLK=$((CLK + 1440)); carrier GH_CHECKS=fail "GH_CHECKS_MAP=$M=pending" -- --vault "$V"
ok "$(writes | grep -c .)|$(nfiles landing-fix-)|$(ef "o/r20#$N" baseRedSince)" "0|0|None" \
  "C20 (i): a day-old red close-out on a pending base: no write, no task, no base clock"
has "$(ef "o/r20#$N" outcome)" "; its base master reads pending at ${M:0:12}: waiting for it to turn green" "C20 (i): … waiting for its base"
carrier GH_CHECKS=fail -- --vault "$V"
ok "$(nfiles landing-fix-)" 0 "C20 (ii): the base reads red: under a day of it, no task, though the landing is a day old"
CLK=$((CLK + 1440)); carrier GH_CHECKS=fail -- --vault "$V"
ok "$(nfiles landing-fix-)|$(lines "$S" '(base): filed: ')|$(stk --now "$(at $CLK)" | grep -c "o/r20#$N")" "1|1|0" \
  "C20 (iii): a day after the base first read red: one base task, and no stuck row"
put master a.txt m3; M3=$C
carrier GH_CHECKS=fail "GH_CHECKS_MAP=$M3=pass" GH_UPDATE=merge -- --vault "$V"
ok "$(puts | grep -c "repos/o/r20/pulls/$N/update-branch -f expected_head_sha=$H")|$(nfiles landing-fix-)|$(lines "$S" 'no longer covers')|$(stk --now "$(at $CLK)" | grep -c "o/r20#$N")" \
  "1|1|1|1" "C20 (iv): the base moves green: one update-branch; the base task no longer covers it (one line), so it is listed"
H2=$(srvsha r20 "$B")
put master a.txt m4; M4=$C
carrier GH_CHECKS=fail "GH_CHECKS_MAP=$M4=pass" GH_UPDATE=merge -- --vault "$V"
ok "$(ghlog | grep -c update-branch)|$(lines "$S" " ${H2:0:12} (red): ")|$(ef "o/r20#$N" redHeld)|$(stk --now "$(at $CLK)" | grep -c "o/r20#$N")" \
  "0|1|$H2|0" "C20 (v): the base moves again while its CI runs: no second update-branch; one (red) line, held at that head, covered"
has "$(grep " ${H2:0:12} (red): " "$TK/$S.md")" 'what to do now: its diff is THREAD.md and handoff docs only' "C20 (v): … carrying the new What to do"
has "$(grep " ${H2:0:12} (red): " "$TK/$S.md")" 'fix it on `master` or re-run it' "C20 (v): … fix it on master or re-run it"
has "$(grep " ${H2:0:12} (red): " "$TK/$S.md")" '`build` is not a required check' "C20 (v): … and the unstable clause"

echo "== C20b. a held close-out is brought current only once its task closes (a carried fix counts)"
reset; vreset; repo r20b; origin r20b; proj P20b "$W"
B=$(cb r20b); put "$B" THREAD.md "- r20b"; H=$C; M=$(srvsha r20b master); pr r20b "$B" "$AM"; S="landing-fix-o-r20b-$N"
carrier GH_CHECKS=fail "GH_CHECKS_MAP=$M=pass" -- --vault "$V"
t=$(note "$S")
has "$t" "THREAD.md and handoff docs only" "C20b: up to date with a green base: a red task for the workflow's own red"
has "$t" "not a required check" "C20b: … its unstable clause"
put master a.txt moved; M2=$C; G=(GH_CHECKS=fail "GH_CHECKS_MAP=$M=pass,$M2=pass")
carrier "${G[@]}" -- --vault "$V"
ok "$(ghlog | grep -c update-branch)|$(lines "$S" '(red): ')" "0|1" "C20b: the base moves green: no update-branch, no new line"
has "$(ef "o/r20b#$N" outcome)" "held for its fix task [[$S]]" "C20b: … held for its task"
nfm "$S" 't = t.replace("status: open\n", "status: review\nmerged:\n", 1)'
carrier "${G[@]}" -- --vault "$V"
ok "$(ghlog | grep -c update-branch)" 0 "C20b: status: review with an empty merged: is no carried fix: still held"
nfm "$S" 't = t.replace("merged:\n", "merged: 2026-11-29\n", 1)'
carrier "${G[@]}" -- --vault "$V"
ok "$(ghlog | grep -c "repos/o/r20b/pulls/$N/update-branch")|$(nfiles landing-fix-)" "1|1" "C20b: a carried fix: brought current once, still one task"

echo "== C20c. a held close-out gets no resolver push; green lifts the hold; a scheduled task is left open at the drop"
reset; vreset; repo r20c; origin r20c; proj P20c "$W"
B=$(cb r20c); put "$B" THREAD.md "- head"; H=$C; M=$(srvsha r20c master); pr r20c "$B" "$AM"; S="landing-fix-o-r20c-$N"
carrier GH_CHECKS=fail "GH_CHECKS_MAP=$M=pass" -- --vault "$V"
put master THREAD.md "- base"; M2=$C
carrier PATH="$tmp/gitw:$PATH" GH_CHECKS=fail "GH_CHECKS_MAP=$M2=pass" -- --vault "$V"
ok "$(gitlog | grep -c ' push ')|$(srvsha r20c "$B")|$(fx "o/r20c#$N" current)" "0|$H|True" "C20c (i): dirty and held: no push, still covered"
has "$(ef "o/r20c#$N" outcome)" "dirty: held for its fix task [[$S]]" "C20c (i): … the outcome says it is held"
carrier PATH="$tmp/gitw:$PATH" "GH_CHECKS_MAP=$H=pass,$M2=pass" -- --vault "$V"
ok "$(gitlog | grep -c ' push ')|$([ "$(srvsha r20c "$B")" != "$H" ] && echo moved)|$(lines "$S" 'no longer covers')" "1|moved|1" \
  "C20c (ii): its head green: the hold lifts, one resolver push, one uncover line"
nfm "$S" 't = t.replace("status: open\n", "status: open\nrollout: \"[[r-x]]\"\n", 1)'
setf "$N" 'state="CLOSED"'
carrier GH_CHECKS=pending -- --vault "$V"
ok "$(lines "$S" 'the PR was closed; left open (it is stamped rollout: \[\[r-x\]\])')|$(lines "$S" '^status: open$')|$(keys | tr ' ' '\n' | grep -c "^o/r20c#")" \
  "1|1|0" "C20c (iii): closed while its task is scheduled: one closing line, left open, the entry gone"

echo "== C21. an own branch whose fix task is done is brought current once its base is green"
reset; vreset; repo r21; origin r21; proj P21 "$W"; put feat THREAD.md "- f"; H=$C; pr r21 feat "$AM"; S="landing-fix-o-r21-$N"
carrier "${RED[@]}" -- --vault "$V"
nfm "$S" 't = t.replace("status: open\n", "status: done\n", 1)'
put master a.txt moved; M2=$C
carrier "${RED[@]}" "GH_CHECKS_MAP=$M2=pass" GH_UPDATE=merge -- --vault "$V"
has "$out" "o/r21#$N: update-branch requested (from ${H:0:12})" "C21: the same red, its task done, the base green: update-branch"
ok "$(nfiles landing-fix-)" 1 "C21: … no second task"
carrier "${RED[@]}" "GH_CHECKS_MAP=$M2=pass" -- --vault "$V"
ok "$([ -f "$TK/$S-2.md" ] && echo y)|$(nfiles landing-fix-)" "y|2" "C21: red on the new head: the next numbered task, $S-2, past the closed root note"

echo "== C22. a write the carrier may not make uncovers it; a merge retires an unworked task"
reset; vreset; repo r22; origin r22; proj P22 "$W"; put feat THREAD.md "- f"; pr r22 feat "$AM"; S="landing-fix-o-r22-$N"
carrier "${RED[@]}" -- --vault "$V"
ok "$(nfiles landing-fix-)" 1 "C22: one red task"
printf -- '- o/r22 — team repo\n' > "$LANDING_REGISTER"; put master THREAD.md "- base"
carrier "${RED[@]}" -- --vault "$V"
has "$(ef "o/r22#$N" outcome)" "not pushed: no write (landing register: listed o/r22" "C22 (i): dirty on a listed repo: not pushed"
ok "$(fx "o/r22#$N" current)|$(lines "$S" 'no longer covers')" "False|1" "C22 (i): … uncovered, one line saying so"
: > "$LANDING_REGISTER"
setf "$N" 'state="MERGED"'
carrier GH_CHECKS=pending -- --vault "$V"
ok "$(lines "$S" 'the PR merged: nothing left for this landing; dropped: nothing is left for it to fix')|$(lines "$S" '^status: dropped$')|$(keys | tr ' ' '\n' | grep -c "^o/r22#")" \
  "1|1|0" "C22 (ii): merged while its task is open and unscheduled: retired (status: dropped), the entry gone"

echo "== C25. a close-out conflict the resolver leaves files one fix task per head and base tip, dropped at the merge"
reset; vreset; repo r25; origin r25; proj P25 "$W"; B=$(cb r25); S="landing-fix-o-r25-1"
sub "$B" THREAD.md "- base entry" "- base entry (head)"; H=$C; sub master THREAD.md "- base entry" "- base entry (base)"; M=$C
pr r25 "$B" "$AM"
carrier GH_CHECKS=pending -- --vault "$V"
has "$(note "$S")" " ${H:0:12} (conflict): filed: not resolved: a conflict hunk in THREAD.md rewrites lines, against master at ${M:0:12}" "C25: one conflict task"
has "$(note "$S")" "**What to do:** merge \`master\` into \`$B\` by hand" "C25: … its What to do"
cp "$TK/$S.md" "$tmp/c25.md"; CLK=$((CLK + 1440)); carrier GH_CHECKS=pending -- --vault "$V"
ok "$(cmp -s "$TK/$S.md" "$tmp/c25.md" && echo same)|$(nfiles landing-fix-)|$out|$(stk --now "$(at $CLK)" | grep -c "o/r25#$N")" "same|1||0" \
  "C25: a day on: the note byte-identical, no second task, nothing printed, and covered, so not listed"
put master a.txt moved; M=$C; carrier GH_CHECKS=pending -- --vault "$V"
ok "$(nfiles landing-fix-)|$(lines "$S" "(conflict): not resolved: .* at ${M:0:12}")|$(lines "$S" 'what to do now:')" "1|1|0" "C25: the base moves, still conflicting: one new line on the same task"
put master a.txt again; cp "$TK/$S.md" "$tmp/c25.md"; carrier THREAD_NOTE_LOCK_DIR="$tmp/bin/gh/x" GH_CHECKS=pass -- --vault "$V"
has "$(ef "o/r25#$N" outcome)" "no fix task (cannot write $S: " "C25: the base moves again, the checks green, the note's write refused"
ok "$(cmp -s "$TK/$S.md" "$tmp/c25.md" && echo same)|$(fx "o/r25#$N" current)" "same|True" "C25: … no line, and the task still covers the conflict"
sub master THREAD.md "- base entry (base)" "- base entry"; carrier GH_CHECKS=pending -- --vault "$V"
ok "$(lines "$S" 'no longer covers')|$(fx "o/r25#$N" current)" "1|False" "C25: the conflict gone: the task no longer covers it, one line"
setf "$N" 'state="MERGED"'; carrier GH_CHECKS=pending -- --vault "$V"
ok "$(lines "$S" '^status: dropped$')" 1 "C25: merged: the task is dropped"
ok "$(python3 -B - "$CARRIER" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("lc", sys.argv[1]); lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
print(*(lc._held({"redHeld": "h", "fix": {"open": True, "key": k}}, "h", {"cls": "red"}) for k in ("red:h:build", "conflict:h:t")))
PY
)" "True False" "C25: an open conflict task is no hold on a head once read red: the resolver still runs"
}  # end shard_8

shard_9() {
echo "== C23. no check on a close-out's head, though its base has some: read as none after an hour, then merged"
# The compression-engine#149 shape: nightly checks on master, none on the PR, no required check, no merge commits.
reset; MAP=
bare() { repo "$1"; MAP="$MAP${MAP:+,}$(srvsha "$1" master)=pass"; }   # bare <repo>: checks on its master, none elsewhere
bare r23a; put "$(cb r23a)" THREAD.md "- a"; Ha=$C; pr r23a "$(cb r23a)"; Na=$N
bare r23b; put "$(cb r23b)" a.txt "code"; pr r23b "$(cb r23b)"; Nb=$N
bare r23c; put "$(cb r23c)" THREAD.md "- c"; pr r23c "$(cb r23c)"; Nc=$N
bare r23d; put feat/d THREAD.md "- d"; pr r23d feat/d; Nd=$N; mark r23d "$Nd" "$C"
bare r23e; put "$(cb r23e)" THREAD.md "- e"; pr r23e "$(cb r23e)" 'mergeableState="blocked"'; Ne=$N
BARE=(GH_AUTOMERGE=false GH_METHODS=squash,rebase "GH_CHECKS_MAP=$MAP")
carrier "${BARE[@]}"
ok "$(ef "o/r23a#$Na" outcome)" "auto-merge is off on o/r23a; waiting for its checks" "C23: first seen with no check: it waits, CI may not have registered yet"
carrier "${BARE[@]}"; W="$tmp/w/r23c"; put "$(cb r23c)" THREAD.md "- c2"; carrier "${BARE[@]}"
ok "$(writes | grep -c .)|$(prstate "$Na")" "0|OPEN" "C23: … and still does 40 minutes on"
carrier "${BARE[@]}"
has "$(writes)" "api --method PUT repos/o/r23a/pulls/$Na/merge -f merge_method=squash -f sha=$Ha" "C23: an hour on: merged, by a method the repo allows"
ok "$(prstate "$Na")|$(keys | tr ' ' '\n' | grep -c '^o/r23a#')" "MERGED|0" "C23: … and its entry dropped"
ok "$(writes | grep -c .)" 1 "C23: … the only write of the pass"
has "$(ef "o/r23b#$Nb" outcome)" "waiting for its checks; none has reported, and a.txt is no close-out path" "C23 (b): a close/ branch that carries code keeps waiting, said why"
ok "$(ef "o/r23c#$Nc" outcome)" "auto-merge is off on o/r23c; waiting for its checks" "C23 (c): a new head starts the hour again"
ok "$(ef "o/r23d#$Nd" kind)|$(ef "o/r23d#$Nd" outcome)" "own-marked|waiting for its checks" "C23 (d): an own branch is never read so"
has "$(ef "o/r23e#$Ne" outcome)" "waiting (mergeable_state blocked, checks none)" "C23 (e): a required check that never reported (GitHub reads blocked): not merged"

echo "== C24. an own branch where merge commits are refused: rebased and linked to its review, or said once"
# The compression-engine shape: allow_merge_commit false, squash and rebase allowed.
reset; repo r24a; put feat/a THREAD.md "- a"; S=$C; pr r24a feat/a; Na=$N; mark r24a "$Na" "$S"
L=$(printf 'rebased %s' "$S" | shasum | cut -c1-40)   # the sha the fake's rebase PUT returns
carrier GH_METHODS=squash,rebase GH_CHECKS=pass
has "$(writes)" "api --method PUT repos/o/r24a/pulls/$Na/merge -f merge_method=rebase -f sha=$S" "C24 (a): rebased, pinned to the reviewed head"
has "$(writes)" "repos/o/r24a/issues/$Na/comments -f body=Landed by rebase (ADR 0078 d2): reviewed $S, landed $L" "C24 (a): … then one comment links the landed commits to the review"
ok "$(writes | grep -c .)|$(prstate "$Na")|$out" "2|MERGED|o/r24a#$Na: merged at ${S:0:12} by rebase (landed ${L:0:12})" "C24 (a): … the only writes, and it says so"
reset; repo r24b; put feat/b THREAD.md "- b"; S=$C; pr r24b feat/b; Nb=$N; mark r24b "$Nb" "$S"
carrier GH_METHODS=squash GH_CHECKS=pass
o1=$out; carrier GH_METHODS=squash GH_CHECKS=pass
ok "$(writes | grep -c .)|$(ef "o/r24b#$Nb" outcome)" "0|not merged: o/r24b allows only squash merges, which would drop its reviewed commits" "C24 (b): squash only: never merged, the reason its outcome"
ok "$o1|$out" "o/r24b#$Nb: not merged: o/r24b allows only squash merges, which would drop its reviewed commits|" "C24 (b): … said once"
reset; repo r24c; put feat/c THREAD.md "- c"; S=$C; pr r24c feat/c 'rebaseable=false'; Nc=$N; mark r24c "$Nc" "$S"
carrier GH_METHODS=squash,rebase GH_CHECKS=pass
ok "$(writes | grep -c .)|$out" "0|o/r24c#$Nc: not merged: o/r24c refuses merge commits, and GitHub cannot rebase this branch onto master" "C24 (c): a branch GitHub cannot rebase: no merge call, said why"
}  # end shard_9

# ---- run this child's shard -------------------------------------------------------------------------------------------
declare -F "shard_$shard" >/dev/null || { echo "FAIL - no shard_$shard"; exit 1; }
"shard_$shard"
echo
[ "$fail" = 0 ] && r="ALL PASS" || r=FAILED
echo "land-carrier.test.sh shard $shard: $r (${SECONDS}s)"
exit "$fail"
