#!/usr/bin/env bash
# The queue side of reconcile-rollout.py (ADR 0030 decisions 1 and 4, and its no-cursor consequence):
# `next` (which tasks start), the per-task `started:` / `merged:` / `integrating:` / `ready:` stamps, `status`
# (queue states, the timeline and the progress line), `resume` (a merged PR whose note was never
# marked, p6-8) against a stub gh, and the RACE / UNVERIFIED hold on `resume`, `next` and `hand-back`
# (p12-12). Temp notes only; no vault, no network.
# Usage: bash reconcile-rollout-queue.test.sh   (exit 0 = pass)
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
. "$HERE/../../../tests/lib/rollout-fixtures.sh"   # away_file
TMP="$(cd "$(mktemp -d)" && pwd -P)"   # physical: the stub gh logs the cwd gh ran in (macOS /var -> /private/var)
trap 'rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # the Run record (run_record.py, ADR 0032) stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
NOW=2026-10-02T14:05:00Z

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }
hasnt() { case "$1" in *"$2"*) echo "FAIL - $3: unexpected [$2] in [$1]"; fail=1;; *) echo "ok   - $3";; esac; }

D=""
# scen <name>: every scenario's rollout is ro, so mark-started's canary arm (p26-3) keeps its records per scenario, in temp.
scen() { D="$TMP/$1"; mkdir -p "$D/repo"; echo "== $1"; export THREAD_GIT_ENV_DIR="$TMP/git-env/$1"; }
# mkro <body> [frontmatter lines...] — the rollout note $D/ro.md; <body> is its schedule order and blocks.
mkro() {
  local body="$1"; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s`\n\n%s\n' "$D/repo" "$body"; } > "$D/ro.md"
}
# mkt <slug> <status|-> [frontmatter lines...] — a task note linked to ro ("-" writes no status line).
mkt() {
  local s="$1" st="$2"; shift 2
  { printf -- '---\ntags: [task]\n'
    [ "$st" = "-" ] || printf 'status: %s\n' "$st"
    printf 'rollout: "[[ro]]"\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nbody %s\n' "$s"; } > "$D/$s.md"
}
# setkey <slug> <key> <value> — replace or add one frontmatter line; delkey <slug> <key> removes it.
setkey() {
  python3 - "$D/$1.md" "$2" "$3" <<'PY'
import re, sys
p, k, v = sys.argv[1:]
t = open(p).read()
head, rest = t.split("\n---\n", 1)
lines = head.split("\n")
new = f"{k}: {v}"
for i, l in enumerate(lines):
    if re.match(rf"^{re.escape(k)}:", l):
        lines[i] = new
        break
else:
    lines.append(new)
open(p, "w").write("\n".join(lines) + "\n---\n" + rest)
PY
}
delkey() { python3 - "$D/$1.md" "$2" <<'PY'
import re, sys
p, k = sys.argv[1:]
t = open(p).read()
head, rest = t.split("\n---\n", 1)
head = "\n".join(l for l in head.split("\n") if not re.match(rf"^{re.escape(k)}:", l))
open(p, "w").write(head + "\n---\n" + rest)
PY
}
fm() { grep -m1 "^$2:" "$D/$1.md" || echo "<none>"; }   # fm <slug> <key> — the frontmatter line
# An absent parallel_ceiling resolves through rollout-settings.py (~/.config/thread/rollouts.toml, p15-4): every
# call that reaches it runs with HOME=$EH, an empty dir, so only the built-in applies and the operator's file never does.
# The dir holds one fresh Away file (p28-1, execute away.md) whose Away cap (99, p29-8) never binds, so each rollout runs
# to its own ceiling, never the Trickle or the Away cap (reconcile-rollout-trickle.test.sh pins those): Away from the
# day's start, it never lapses at any --now used here.
EH="$TMP/settings-home"; mkdir -p "$EH"; away_file "$EH" 2026-10-02T00:00:00Z
nxt() { HOME="$EH" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW" "$@"; }
# status reads the operator's ladder file (its `ladder` key, each task's rungDrift): HOME is pinned to an empty
# dir (the built-in ladder) unless $SH names another, so the operator's file never reaches the assertions.
SH="$TMP/status-home"; mkdir -p "$SH"
st() { HOME="$SH" python3 "$SCRIPT" status --rollout "$D/ro.md" --tasks-dir "$D" --now "${2:-$NOW}"; }
# q <json> <python-expr over d> — compact JSON of the expression
q() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(json.dumps(eval(sys.argv[1]), separators=(",", ":"), sort_keys=True, ensure_ascii=False))' "$2"; }
holds='{h["slug"]: h["reason"] for h in d["hold"]}'

# ── dependency wait ──────────────────────────────────────────────────────────────────────────────
scen dep-wait
mkro $'- [[a]]\n- [[b]]'
mkt a open
mkt b open 'depends-on:' '  - "[[a]]"'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["a"]' "next: dependency wait starts only the free task"
ok "$(q "$J" "$holds")" '{"b":"depends on [[a]] (open)"}' "next: the dependant is held on its open dependency"
ok "$(q "$J" 'd["halt"]')" 'null' "next: no halt while something starts"
setkey a status done
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["b"]' "next: once the dependency is done the dependant starts"

# ── a set-aside task frees its slot; its dependants wait ─────────────────────────────────────────
scen set-aside
mkro $'- [[a]]\n- [[b]]\n- [[c]]' 'parallel_ceiling: 1'
mkt a blocked
mkt b open 'depends-on: ["[[a]]"]'
mkt c open
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["c"]' "next: a set-aside task frees its slot (ceiling 1, c starts)"
ok "$(q "$J" "$holds")" '{"b":"depends on [[a]] (blocked)"}' "next: the set-aside task's dependant waits"
ok "$(q "$J" 'd["setAside"]')" '[{"setAsideAt":"run","slug":"a","status":"blocked"}]' "next: the set-aside list names it"
ok "$(q "$J" 'd["slotsInUse"]')" '0' "next: a set-aside task holds no slot"

# ── dependencies outside the rollout, archived notes and the root-copy preference ────────────────
scen outside
mkro $'- [[b]]\n- [[c]]\n- [[e]]'
mkdir -p "$D/Archive/2026"
printf -- '---\ntags: [task]\nstatus: done\n---\n\nx\n' > "$D/Archive/2026/x.md"
printf -- '---\ntags: [task]\nstatus: open\n---\n\ny root\n' > "$D/y.md"
printf -- '---\ntags: [task]\nstatus: done\n---\n\ny archived\n' > "$D/Archive/2026/y.md"
mkt b open 'blocked-by: x'
mkt c open 'blocked-by: "[[y]]"'
mkt e open 'depends-on: [x, "[[y]]"]'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["b"]' "next: a dependency on an archived done note outside the rollout is satisfied"
ok "$(q "$J" "$holds")" '{"c":"depends on [[y]] (open)","e":"depends on [[y]] (open)"}' "next: the root copy wins over an archived one (a mixed inline list too)"

# ── a dependency link with a heading or block anchor names its note ──────────────────────────────
scen dep-anchor
mkro $'- [[a]]\n- [[b]]\n- [[c]]\n- [[d]]\n- [[e]]'
mkt a done; mkt e open
mkt b open 'depends-on:' '  - "[[a#Notes]]"'
mkt c open 'blocked-by: "[[a#^blk|alias]]"'
mkt d open 'depends-on: [[e#Plan (round 1)]]'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["b","c","e"]' "next: [[a#Notes]] and [[a#^blk|alias]] resolve to a (done)"
ok "$(q "$J" "$holds")" '{"d":"depends on [[e]] (open)"}' "next: [[e#Plan (round 1)]] waits on e, not on a missing note"

# ── affine tombstones ────────────────────────────────────────────────────────────────────────────
scen tombstone
mkro $'- [[u]]\n- [[b]]\n- [[b2]]\n- [[b3]]'
mkt t merged 'merged_into: "[[u]]"'
mkt u open
mkt b open 'depends-on:' '  - t'
printf -- '---\ntags: [task]\nstatus: merged\nmerged_into: "[[gone]]"\n---\n\nt2\n' > "$D/t2.md"
mkt b2 open 'depends-on: [[t2]]'
mkt b3 open 'depends-on: [missing-note]'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["u"]' "next: the combined unit starts"
ok "$(q "$J" "$holds")" '{"b":"depends on [[t]] (folded into [[u]] (open))","b2":"depends on [[t2]] (folded into [[gone]] (note not found))","b3":"depends on [[missing-note]] (note not found)"}' \
  "next: a tombstone dependency waits for its unit; a missing target or note holds"
setkey u status done
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["b"]' "next: once the combined unit is done the tombstone's dependant starts"
J=$(st)
ok "$(q "$J" '[d["counts"]["folded"], d["counts"]["total"]]')" '[1,4]' "status: a linked tombstone is folded, outside N"

# ── the parallel ceiling ─────────────────────────────────────────────────────────────────────────
scen ceiling
mkro $'- [[a]]\n- [[b]]\n- [[c]]\n- [[d]]' 'parallel_ceiling: 2'
mkt a open; mkt b open; mkt c open; mkt d open
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["a","b"]' "next: ceiling 2 starts two"
ok "$(q "$J" "$holds")" '{"c":"ceiling: 2/2 slots in use","d":"ceiling: 2/2 slots in use"}' "next: the rest are held for the ceiling"
setkey a status in_progress
J=$(nxt)
ok "$(q "$J" '[d["start"], d["running"], d["slotsInUse"]]')" '[["b"],["a"],1]' "next: one in_progress task leaves one slot"
mkro $'- [[a]]\n- [[b]]\n- [[c]]\n- [[d]]' 'parallel_ceiling: 0'
HOME="$EH" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" >/dev/null 2>"$D/err"; rc=$?
ok "$rc" 1 "next: parallel_ceiling 0 is an error (exit 1)"
has "$(cat "$D/err")" "parallel_ceiling" "next: the error names parallel_ceiling"
has "$(cat "$D/err")" "fix the rollout note's parallel_ceiling: stamp" "next: … and the note-stamp remedy"
hasnt "$(cat "$D/err")" "rollouts.toml" "next: … never the settings file"
J=$(st)
ok "$(q "$J" '[d["ceiling"], d["ceilingCause"]]')" '[null,"stamp"]' "status: an invalid stamp is ceilingCause stamp"

# ── an absent parallel_ceiling resolves from the operator's rollouts.toml (p15-4) ─────────────────
# Each scenario's HOME is its own $D/home, so the resolver reads only the file the scenario writes there.
rs_toml() { mkdir -p "$D/home/.config/thread"; printf '%s\n' "$@" > "$D/home/.config/thread/rollouts.toml"; }
# rnxt writes the scenario's fresh Away file first, as $EH holds one (an away.json beside rollouts.toml never reaches the
# resolver).
rnxt() { away_file "$D/home" 2026-10-02T00:00:00Z
  HOME="$D/home" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW" "$@"; }
rst() { HOME="$D/home" python3 "$SCRIPT" status --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW"; }
reroot() {  # reroot <path|-> — point the rollout's Project root line elsewhere, or drop it ("-")
  python3 - "$D/ro.md" "$D/repo" "$1" <<'PY'
import sys
p, old, new = sys.argv[1:]
t = open(p).read()
line = "Project root: `%s`\n" % old
open(p, "w").write(t.replace(line, "" if new == "-" else "Project root: `%s`\n" % new, 1))
PY
}
five=$'- [[a]]\n- [[b]]\n- [[c]]\n- [[d]]\n- [[e]]'
scen settings-none
mkro "$five"; mkdir -p "$D/home"
mkt a open; mkt b open; mkt c open; mkt d open; mkt e open
ok "$(q "$(rnxt)" 'd["start"]')" '["a","b","c","d"]' "settings: absent key, no rollouts.toml -> the built-in 4"
ok "$(q "$(rst)" '[d["ceiling"], d["ceilingError"], d["ceilingCause"]]')" '[4,null,null]' "settings: status ceiling 4, ceilingError and ceilingCause null"
scen settings-defaults
mkro "$five"; rs_toml '[defaults]' 'parallel_ceiling = 2'
mkt a open; mkt b open; mkt c open; mkt d open; mkt e open
ok "$(q "$(rnxt)" 'd["start"]')" '["a","b"]' "settings: [defaults] parallel_ceiling = 2 holds next at 2"
scen settings-repo
mkro "$five"; rs_toml '[defaults]' 'parallel_ceiling = 2' '[repo."o/r"]' 'parallel_ceiling = 1'
git init -q "$D/repo"; git -C "$D/repo" remote add origin https://github.com/o/r
mkt a open; mkt b open; mkt c open; mkt d open; mkt e open
ok "$(q "$(rnxt)" 'd["start"]')" '["a"]' "settings: [repo.\"o/r\"] matches the Project root's origin -> 1"
# mark-started --rollout's progress line resolves the ceiling too: two merged tasks of 60 min each leave 3 pending,
# so ~remaining is 60 x ceil(3 / ceiling): ~3h at the repo table's 1, ~2h at [defaults]' 2, ~1h at the built-in 4.
scen settings-progress
mkro "$five"; rs_toml '[defaults]' 'parallel_ceiling = 2' '[repo."o/r"]' 'parallel_ceiling = 1'
git init -q "$D/repo"; git -C "$D/repo" remote add origin https://github.com/o/r
for s in a b; do mkt $s done 'started: 2026-10-02T10:00+00:00' 'merged: 2026-10-02T11:00+00:00'; done
mkt c in_progress; mkt d open; mkt e open
out=$(HOME="$D/home" python3 "$SCRIPT" mark-started --tasks c --tasks-dir "$D" --now "$NOW" --rollout "$D/ro.md" --arm-repo "$D/repo" --arm-default master); rc=$?
ok "$rc" 0 "settings: mark-started --rollout exits 0"
has "$out" "progress: 2/5 merged, 1 running, 2 queued" "settings: … and prints its progress line"
has "$out" "~3h remaining (rough)" "settings: mark-started's ~remaining uses the repo table's ceiling 1"
# Control: the same notes, read through status's progress line (the same _progress_line), move with the ceiling:
# the repo table's 1 again, then [defaults]' 2 with the repo table gone, then the built-in 4 with no file. A fresh Away
# file whose Away cap (99) never binds keeps the ETA at the ceiling's width (p28-6: the ETA reads the Trickle's limit).
away_file "$D/home" 2026-10-02T00:00:00Z
has "$(q "$(rst)" 'd["progress"]')" "~3h remaining (rough)" "settings: control: the repo table's 1 gives ~3h"
rs_toml '[defaults]' 'parallel_ceiling = 2'
has "$(q "$(rst)" 'd["progress"]')" "~2h remaining (rough)" "settings: control: [defaults]' 2 gives ~2h"
rm -f "$D/home/.config/thread/rollouts.toml"
has "$(q "$(rst)" 'd["progress"]')" "~1h remaining (rough)" "settings: control: no rollouts.toml (built-in 4) gives ~1h"
rm -f "$D/home/.config/thread/away.json"
has "$(q "$(rst)" 'd["progress"]')" "~2h remaining (rough)" "settings: control: no away.json reads the Trickle's 2 under the built-in 4: ~2h"
scen settings-refused
mkro "$five"; rs_toml '# operator settings' '[defaults]' 'parallel_ceiling = 0'
mkt a open; mkt b open
rnxt >/dev/null 2>"$D/err"; rc=$?
ok "$rc" 1 "settings: a refused rollouts.toml makes next exit 1"
has "$(cat "$D/err")" "rollouts.toml:3: [defaults] parallel_ceiling must be an integer >= 1" "settings: … naming the file and line"
has "$(cat "$D/err")" "stamp parallel_ceiling: on the rollout note" "settings: … and the remedy"
J=$(rst); rc=$?
ok "$rc" 0 "settings: status still exits 0 on a refused rollouts.toml"
ok "$(q "$J" 'd["ceiling"]')" 'null' "settings: status ceiling null"
has "$(q "$J" 'd["ceilingError"]')" "rollouts.toml:3:" "settings: status ceilingError names the file and line"
has "$(q "$J" 'd["ceilingError"]')" "rollouts.toml at line 3, or stamp parallel_ceiling" "settings: … with the file's remedy"
ok "$(q "$J" 'd["ceilingCause"]')" '"file"' "settings: status ceilingCause file"
setkey ro parallel_ceiling 2
ok "$(q "$(rnxt)" 'd["start"]')" '["a","b"]' "settings: a present parallel_ceiling never consults the (refused) file"
scen settings-gone-root
mkro "$five"; mkdir -p "$D/home"; reroot "$D/gone"
mkt a open; mkt b open; mkt c open; mkt d open; mkt e open
rnxt >/dev/null 2>"$D/err"; rc=$?
ok "$rc" 1 "settings: absent key with a Project root that is not a directory -> next exits 1"
has "$(cat "$D/err")" "--repo $D/gone: not a directory" "settings: … with the resolver's reason"
has "$(cat "$D/err")" "stamp parallel_ceiling" "settings: … and the remedy"
J=$(rst)
ok "$(q "$J" 'd["ceiling"]')" 'null' "settings: status ceiling null for the gone root"
has "$(q "$J" 'd["ceilingError"]')" "not a directory" "settings: status ceilingError says why"
has "$(q "$J" 'd["ceilingError"]')" "the Project root is gone or has no readable origin: stamp parallel_ceiling" "settings: … with the root's remedy"
hasnt "$(q "$J" 'd["ceilingError"]')" "fix " "settings: … never a file fix (no rollouts.toml exists here)"
ok "$(q "$J" 'd["ceilingCause"]')" '"root"' "settings: status ceilingCause root, with no rollouts.toml at all"
setkey ro parallel_ceiling 3
ok "$(q "$(rnxt)" 'd["start"]')" '["a","b","c"]' "settings: the same note with parallel_ceiling: 3 runs at 3"
scen settings-no-root
mkro "$five"; rs_toml '[defaults]' 'parallel_ceiling = 2' '[repo."o/r"]' 'parallel_ceiling = 1'; reroot -
git init -q "$D/repo"; git -C "$D/repo" remote add origin https://github.com/o/r
mkt a open; mkt b open; mkt c open; mkt d open; mkt e open
ok "$(q "$(rnxt)" 'd["start"]')" '["a","b"]' "settings: no Project root line -> [defaults] applies (no repo table can)"
scen settings-present-wins
mkro "$five" 'parallel_ceiling: 1'; rs_toml '[defaults]' 'parallel_ceiling = 5'
mkt a open; mkt b open; mkt c open; mkt d open; mkt e open
ok "$(q "$(rnxt)" 'd["start"]')" '["a"]' "settings: a present parallel_ceiling: 1 beats the file's 5"

# ── a priority change between calls reorders the live queue ──────────────────────────────────────
scen priority
mkro $'- [[p]]\n- [[q]]' 'parallel_ceiling: 1'
mkt p open 'priority: normal'
mkt q open 'priority: low  # not urgent'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["p"]' "next: schedule order breaks a priority tie (p first)"
setkey q priority high
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["q"]' "next: q edited to priority high starts first on the next call"
setkey q priority medium
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["p"]' "next: medium reads as normal"

# ── schedule rank: list items and table rows rank, prose never does ──────────────────────────────
# The `## Queue` table escapes its alias pipe (`[[slug\|alias]]`), and a lead's note can mention a
# later task above the list. Neither may reorder the queue.
scen rank
mkro $'**Re-run:** [[c]] was re-planned, see [[c#Notes]].\n\n| # | Task |\n|---|---|\n| 1 | [[a\\|A]] |\n| 2 | [[b#Plan\\|B]] |\n\n```\n- [[d]]\n```\n\n- [[c]]\n1. [[d]]' 'parallel_ceiling: 1'
mkt a open; mkt b open; mkt c open; mkt d open
J=$(st)
ok "$(q "$J" '[t["slug"] for t in d["tasks"]]')" '["a","b","c","d"]' "status: rank from table rows and list items, never prose or a code block"
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["a"]' "next: the first table row starts first"

# ── overlap tiebreak (in flight and within one call) ─────────────────────────────────────────────
scen overlap
mkro $'- [[r]]\n- [[x]]\n- [[y]]\n\n## File-sets\n\n- r: src/f1.py\n- x: src/f1.py\n- y: src/f2.py' 'parallel_ceiling: 2'
mkt r in_progress; mkt x open; mkt y open
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["y"]' "next: y (no overlap with running r) beats earlier-ranked x"
ok "$(q "$J" "$holds")" '{"x":"ceiling: 2/2 slots in use"}' "next: x is held for the ceiling"
setkey r status open
setkey r priority high
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["r","y"]' "next: the greedy pick re-sorts within one call (y's overlap 0 beats x's 1)"
scen overlap-glob
mkro $'- [[r]]\n- [[x]]\n- [[y]]\n\n## File-sets\n\n- r: docs/*.md\n- x: docs/a.md\n- y: lib/b.py' 'parallel_ceiling: 2'
mkt r in_progress; mkt x open; mkt y open
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["y"]' "next: a glob in File-sets overlaps by fnmatch"

# ── Solo ─────────────────────────────────────────────────────────────────────────────────────────
scen solo-alone
mkro $'- [[s]]\n- [[a]]'
mkt s open 'solo: true'; mkt a open
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["s"]' "next: a Solo task with nothing started starts alone"
ok "$(q "$J" "$holds")" '{"a":"behind solo [[s]]"}' "next: the rest wait behind it"

scen solo-second
mkro $'- [[a]]\n- [[s]]\n- [[c]]'
mkt a open 'priority: high'; mkt s open 'solo: true'; mkt c open
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["a"]' "next: Solo second in order: a starts"
ok "$(q "$J" "$holds")" '{"c":"behind solo [[s]]","s":"solo: waits for 1 started task(s) to merge or be set aside"}' \
  "next: picking stops at the Solo task with slots left"
setkey a status in_progress
J=$(nxt)
ok "$(q "$J" '[d["start"], d["hold"][0]["slug"]]')" '[[],"s"]' "next: while a runs nothing more starts"
setkey a status done
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["s"]' "next: after a merges the Solo task starts"
ok "$(q "$J" "$holds")" '{"c":"behind solo [[s]]"}' "next: c still waits behind it"
setkey s status in_progress
J=$(nxt)
ok "$(q "$J" '[d["start"], d["hold"]]')" '[[],[{"reason":"behind solo [[s]]","slug":"c"}]]' "next: nothing starts beside a running Solo task"
setkey s status done
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["c"]' "next: after the Solo task merges the queue resumes"

scen solo-integration
mkro $'- [[a]]\n- [[s]]'
mkt a review 'pr: https://github.com/o/r/pull/1'; mkt s open 'solo: yes'
J=$(nxt)
ok "$(q "$J" '[d["start"], d["awaitingIntegration"]]')" '[[],["a"]]' "next: a Solo task waits for the Integration line"
setkey a integrating 2026-10-02T13:00+00:00
J=$(nxt)
ok "$(q "$J" '[d["start"], d["integrating"]]')" '[[],["a"]]' "next: … and for a task integrating"
setkey a status done
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["s"]' "next: once a is done the Solo task starts"

# A queued Solo task's rank beats priority: (p17-2): the head Solo task (the first queued one by rank whose
# dependencies are met) holds every task ranked below it, whatever their priority:. The 2026-10-03 shape: a
# Solo pair at normal ranked ahead of three high tasks.
scen solo-rank
mkro $'- [[s1]]\n- [[s2]]\n- [[h1]]\n- [[h2]]\n- [[h3]]' 'parallel_ceiling: 4'
mkt s1 open 'solo: true'; mkt s2 open 'solo: true'
mkt h1 open 'priority: high'; mkt h2 open 'priority: high'; mkt h3 open 'priority: high'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["s1"]' "next: a head Solo task at normal starts ahead of high tasks ranked below it"
ok "$(q "$J" "$holds")" '{"h1":"behind solo [[s1]]","h2":"behind solo [[s1]]","h3":"behind solo [[s1]]","s2":"behind solo [[s1]]"}' \
  "next: … every task below it waits behind it, the second Solo task included"
setkey s1 status done
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["s2"]' "next: once it merges the second Solo task is the head and starts alone"
ok "$(q "$J" "$holds")" '{"h1":"behind solo [[s2]]","h2":"behind solo [[s2]]","h3":"behind solo [[s2]]"}' "next: … the high tasks wait behind it"
setkey s2 status done
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["h1","h2","h3"]' "next: once both merge the high tasks start"

# Rows above the head Solo task keep priority order among themselves (a low one included) and start ahead of it.
scen solo-rank-ahead
mkro $'- [[a]]\n- [[b]]\n- [[s]]\n- [[c]]' 'parallel_ceiling: 4'
mkt a open 'priority: low'; mkt b open 'priority: high'; mkt s open 'solo: true'; mkt c open 'priority: high'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["b","a"]' "next: the rows above the head Solo task start in priority order, the low one too"
ok "$(q "$J" "$holds")" '{"c":"behind solo [[s]]","s":"solo: waits for 2 started task(s) to merge or be set aside"}' \
  "next: … a high task below the Solo task waits behind it"

# The head is the FIRST queued Solo task by rank: a high task between two Solo rows waits behind the first, and
# the second waits too. Were the head the last Solo row, h would rank above it and start ahead of s1.
scen solo-rank-head
mkro $'- [[s1]]\n- [[h]]\n- [[s2]]' 'parallel_ceiling: 4'
mkt s1 open 'solo: true'; mkt h open 'priority: high'; mkt s2 open 'solo: true'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["s1"]' "next: the first Solo row is the head and starts alone"
ok "$(q "$J" "$holds")" '{"h":"behind solo [[s1]]","s2":"behind solo [[s1]]"}' \
  "next: … the high task between the two Solo rows and the second Solo row wait behind it"

# A full ceiling holds only the head Solo task and the rows above it on the ceiling: a freed slot goes to one of
# them, never to a row below the head, which waits behind it whatever its priority: (status's Queued row agrees).
scen solo-rank-ceiling
mkro $'- [[a]]\n- [[b]]\n- [[c]]\n- [[s]]\n- [[d]]' 'parallel_ceiling: 2'
mkt a open; mkt b open; mkt c open; mkt s open 'solo: true'; mkt d open 'priority: high'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["a","b"]' "next: the rows above the head Solo task fill the ceiling"
ok "$(q "$J" "$holds")" '{"c":"ceiling: 2/2 slots in use","d":"behind solo [[s]]","s":"ceiling: 2/2 slots in use"}' \
  "next: … the head and the row above it wait on the ceiling; the high row below the head waits behind it"
setkey a status done; setkey b status in_progress
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["c"]' "next: a freed slot goes to the row above the head, not to the high row below it"
ok "$(q "$J" "$holds")" '{"d":"behind solo [[s]]","s":"solo: waits for 2 started task(s) to merge or be set aside"}' \
  "next: … the head now waits for the started tasks, and d still waits behind it"

# A Solo task its dependency holds is not the head, so it holds nothing (no wedged tail). Passes before and after p17-2.
scen solo-rank-dep
mkro $'- [[x]]\n- [[s]]\n- [[c]]' 'parallel_ceiling: 4'
mkt x in_progress; mkt s open 'solo: true' 'depends-on: [[x]]'; mkt c open 'priority: high'
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["c"]' "next: a Solo task held by its dependency holds nothing below it"
has "$(q "$J" '[h["reason"] for h in d["hold"] if h["slug"] == "s"]')" "depends on [[x]]" "next: … it waits on its dependency"

# ── --running: the default counts every in_progress note as live ─────────────────────────────────
scen running
mkro $'- [[x]]\n- [[y]]' 'parallel_ceiling: 1'
mkt x in_progress; mkt y open
J=$(nxt)
ok "$(q "$J" '[d["running"], d["restart"], d["start"], d["slotsInUse"]]')" '[["x"],[],[],1]' "next: by default an in_progress note holds a slot"
J=$(nxt --running '')
ok "$(q "$J" '[d["running"], d["restart"], d["start"], d["slotsInUse"]]')" '[[],["x"],[],1]' "next: --running '' lists the stalled note in restart, within the slots"
J=$(nxt --running x,bogus 2>"$D/err")
ok "$(q "$J" 'd["running"]')" '["x"]' "next: --running x keeps x live"
has "$(cat "$D/err")" "bogus" "next: a listed slug that is not in_progress gets a WARN"
mkro $'- [[x]]\n- [[y]]' 'parallel_ceiling: 2'
J=$(nxt --running '')
ok "$(q "$J" '[d["restart"], d["start"]]')" '[["x"],["y"]]' "next: restarts come first, new starts fill the rest"

# ── soft pause drains ────────────────────────────────────────────────────────────────────────────
scen pause
mkro $'- [[x]]\n- [[y]]' 'pause_requested: true'
mkt x in_progress; mkt y open
J=$(nxt)
ok "$(q "$J" '[d["start"], d["pauseRequested"], d["pausedNow"], d["halt"]]')" '[[],true,false,null]' "next: a pause request starts nothing while x runs"
ok "$(q "$J" "$holds")" '{"y":"pause requested: draining"}' "next: … holding y as draining"
ok "$(grep -c '^paused:' "$D/ro.md")" 0 "next: no paused stamp while draining"
setkey x status done
cp "$D/ro.md" "$D/ro.before"
J=$(nxt --dry-run)
cmp -s "$D/ro.md" "$D/ro.before"; ok "$?" 0 "next --dry-run writes nothing"
J=$(nxt)
ok "$(q "$J" '[d["pausedNow"], d["halt"], d["paused"]]')" '[true,"paused","2026-10-02T14:05+00:00"]' "next: drained, it stamps the pause and halts paused"
ok "$(fm ro paused)" "paused: 2026-10-02T14:05+00:00" "next: paused stamp written"
ok "$(fm ro pause_requested)" "<none>" "next: pause_requested removed"
J=$(nxt)
ok "$(q "$J" '[d["pausedNow"], d["halt"], d["start"]]')" '[false,"paused",[]]' "next: a paused rollout stays paused"
ok "$(q "$J" "$holds")" '{"y":"paused"}' "next: … holding y as paused"

# ── an Engine catch-up's drain (p54-14): the soft pause's, marked paused_for: catch-up ────────────────────────────────
scen catch-up
mkro $'- [[x]]\n- [[y]]\n\n## Catch-up log\n\n- 2026-10-02T14:00+00:00 drain [[r]] (p9) at 0123456789ab from 0123456789ab: [[f]]' \
  'pause_requested: true' 'paused_for: catch-up'
mkt x in_progress; mkt y open
J=$(nxt)
ok "$(q "$J" '[d["start"], d["halt"]]')|$(q "$J" "$holds")" '[[],null]|{"y":"catch-up: draining (an Engine catch-up)"}' \
   "next: a catch-up drain starts nothing while x runs, holding y as catch-up: draining"
ok "$(tail -1 "$THREAD_EVENTS_DIR/ro.jsonl" | q "$(cat)" '[d["kind"], d["reason"]]')" '["idle-slots","catch-up-drain"]' "next: … its idle Slots read catch-up-drain"
setkey x status done
J=$(nxt)
ok "$(q "$J" '[d["pausedNow"], d["halt"]]')|$(fm ro paused_for)|$(fm ro pause_requested)" '[true,"catch-up"]|paused_for: catch-up|<none>' \
   "next: drained, it stamps paused:, keeps paused_for and halts catch-up"
ok "$(grep '"kind":"paused"' "$THREAD_EVENTS_DIR/ro.jsonl" | tail -1 | q "$(cat)" 'd["mode"]')" '"catch-up"' "next: … the paused line's mode catch-up"
ok "$(q "$(nxt)" "$holds")" '{"y":"catch-up: moving"}' "next: … holding y as catch-up: moving"

# ── halt ─────────────────────────────────────────────────────────────────────────────────────────
scen halt-complete
mkro $'- [[a]]'
mkt a done
J=$(nxt)
ok "$(q "$J" '[d["halt"], d["progress"]]')" '["complete","progress: 1/1 merged — rollout complete"]' "next: halt complete"
# The ceremony's idempotence guard (p19-14): a rollout whose ceremony already ran (`status: done`, filed under
# Archive/Rollouts/) halts "done", never "complete", so no entry (repair's hand-off included) runs it twice. A
# done note still in Work/Tasks/ is an interrupted ceremony: it halts "complete", so a re-entry finishes it.
scen halt-done
mkro $'- [[a]]' 'completed: 2026-10-02'
sed -i.bak 's/^status: open$/status: done/' "$D/ro.md" && rm -f "$D/ro.md.bak"
mkt a done
J=$(nxt)
ok "$(q "$J" 'd["halt"]')" '"complete"' "next: a done rollout note still in Work/Tasks/ (an interrupted ceremony) halts complete"
mkdir -p "$D/Archive/Rollouts"; mv "$D/ro.md" "$D/Archive/Rollouts/ro.md"
J=$(HOME="$EH" python3 "$SCRIPT" next --rollout "$D/Archive/Rollouts/ro.md" --tasks-dir "$D" --now "$NOW")
ok "$(q "$J" '[d["halt"], d["progress"]]')" '["done","progress: 1/1 merged — rollout complete"]' "next: a done, archived rollout halts done (the ceremony already ran)"
J=$(cd "$D/Archive/Rollouts" && HOME="$EH" python3 "$SCRIPT" next --rollout ro.md --tasks-dir "$D" --now "$NOW")
ok "$(q "$J" 'd["halt"]')" '"done"' "next: a relative --rollout given from inside the archive still halts done"
sed -i.bak 's/^status: done$/status: open/' "$D/Archive/Rollouts/ro.md" && rm -f "$D/Archive/Rollouts/ro.md.bak"
J=$(HOME="$EH" python3 "$SCRIPT" next --rollout "$D/Archive/Rollouts/ro.md" --tasks-dir "$D" --now "$NOW")
ok "$(q "$J" 'd["halt"]')" '"complete"' "next: an archived note not stamped done is no finished ceremony: halt complete"
scen halt-stuck
mkro $'- [[a]]\n- [[b]]'
mkt a blocked; mkt b open 'depends-on: [[a]]'
J=$(nxt)
ok "$(q "$J" 'd["halt"]')" '"stuck"' "next: a set-aside task and its dependant halt as stuck"
# p60-5: a queued task whose `scheduled:` is after today in Melbourne is held `scheduled <date>`, as a dependency holds
# it, and never halts the rollout: NOW (14:05Z on the 2nd) is 00:05 on the 3rd in Melbourne (AEST, +10).
scen scheduled
mkro $'- [[a]]\n- [[b]]\n- [[c]]'
mkt a open 'scheduled: 2026-10-04'; mkt b open 'scheduled: 2026-10-03'; mkt c open
J=$(nxt --dry-run)
ok "$(q "$J" "[d['start'], $holds, d['halt']]")" '[["b","c"],{"a":"scheduled 2026-10-04"},null]' \
  "next: a task scheduled after today in Melbourne is held; one due there today (still the 2nd in UTC) starts"
setkey b status done; setkey c status done
J=$(nxt --dry-run)
ok "$(q "$J" "[d['start'], $holds, d['halt']]")" '[[],{"a":"scheduled 2026-10-04"},null]' \
  "next: with only the dated task left the halt stays null, never stuck"
J=$(HOME="$EH" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" --now 2026-10-03T14:30:00Z --dry-run)
ok "$(q "$J" "[d['start'], d['hold']]")" '[["a"],[]]' "next: on its Melbourne date the task starts"
setkey c status blocked
J=$(nxt --dry-run)
ok "$(q "$J" "[d['start'], $holds, d['halt']]")" '[[],{"a":"scheduled 2026-10-04"},"stuck"]' \
  "next: beside a set-aside task the dated one hides nothing: the halt is stuck"
scen halt-awaiting
mkro $'- [[a]]\n- [[b]]'
mkt a review 'pr: https://github.com/o/r/pull/1'; mkt b open 'depends-on: [[a]]'
J=$(nxt)
ok "$(q "$J" '[d["halt"], d["awaitingIntegration"]]')" '[null,["a"]]' "next: no halt while a task awaits Integration"
scen halt-empty
mkro $'nothing linked'
J=$(nxt)
ok "$(q "$J" '[d["halt"], d["progress"]]')" '["empty","progress: 0/0 merged"]' "next: halt empty with N = 0"

# ── a read-only task is done on approval ─────────────────────────────────────────────────────────
scen read-only
mkro $'- [[r]]\n- [[b]]\n- [[w]]\n- [[z]]'
mkt r in_progress 'scope: read-only' 'started: 2026-10-02T13:05+00:00'
mkt b open 'depends-on: [[r]]'
mkt w review 'scope: read-only'
mkt z review 'scope: cross-cutting'
printf '{"rolloutSlug":"ro","tasks":[{"slug":"r","status":"review","prUrl":"","reviewRoundsUsed":0,"planRoundsUsed":0}]}' > "$D/res.json"
python3 "$SCRIPT" reconcile --result "$D/res.json" --tasks-dir "$D" --now "$NOW" >/dev/null || { echo "FAIL - reconcile exit"; fail=1; }
ok "$(fm r status)" "status: done" "reconcile: a read-only review row with no PR is written done"
ok "$(fm r merged)" "merged: 2026-10-02T14:05+00:00" "reconcile: … stamped merged: at its approval (its completion time)"
python3 "$SCRIPT" reconcile --result "$D/res.json" --tasks-dir "$D" --now 2026-10-02T16:00:00Z >/dev/null
ok "$(fm r merged)" "merged: 2026-10-02T14:05+00:00" "reconcile: … a re-reconcile keeps the first stamp"
J=$(nxt)
ok "$(q "$J" 'd["start"]')" '["b"]' "next: its dependant starts"
ok "$(q "$J" 'd["setAside"]')" '[{"setAsideAt":"run","slug":"z","status":"review"}]' "next: review without a PR on another scope is set aside"
J=$(st)
ok "$(q "$J" '{t["slug"]: t["queueState"] for t in d["tasks"]}')" '{"b":"queued","r":"merged","w":"merged","z":"set-aside"}' "status: a legacy read-only review counts as merged"
ok "$(q "$J" '[d["timeline"]["tasks"], d["timeline"]["avgTaskMinutes"], d["timeline"]["lastMerged"]]')" \
  '[[{"durationMinutes":60,"merged":"2026-10-02T14:05+00:00","slug":"r","started":"2026-10-02T13:05+00:00"}],60.0,"2026-10-02T14:05+00:00"]' \
  "status: the read-only task's duration counts in the timeline"

# ── stamps ───────────────────────────────────────────────────────────────────────────────────────
scen stamps
git -c init.defaultBranch=master init -q "$D/repo"   # the Project root mark-started arms against (p26-3)
mkro $'- [[a]]\n- [[b]]\n- [[c]]\n- [[g]]'
mkt a in_progress 'integrating: 2026-10-01T09:00+00:00'
mkt b done
mkt c review 'pr: https://github.com/o/r/pull/3' 'ready: 2026-10-02T12:00+00:00'
mkt g in_progress
out=$(HOME="$EH" python3 "$SCRIPT" mark-started --tasks a,b,g --tasks-dir "$D" --now "$NOW" --rollout "$D/ro.md" --arm-repo "$D/repo" --arm-default master 2>"$D/err"); rc=$?
ok "$rc" 1 "mark-started: refusing a done note exits 1"
has "$(cat "$D/err")" "b:" "mark-started: the refusal names the note"
ok "$(fm a started)" "started: 2026-10-02T14:05+00:00" "mark-started: exact stamp"
fm a started | grep -Eq '^started: [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}[+-][0-9]{2}:[0-9]{2}$'
ok "$?" 0 "mark-started: offset-bearing minute format"
ok "$(fm g started)" "started: 2026-10-02T14:05+00:00" "mark-started: still processes the rest"
ok "$(fm b started)" "<none>" "mark-started: the done note is untouched"
ok "$(fm a integrating)" "<none>" "mark-started: removes integrating:"
has "$out" "progress: 1/4 merged" "mark-started --rollout prints the progress line"
HOME="$EH" python3 "$SCRIPT" mark-started --tasks a --tasks-dir "$D" --now 2026-10-02T16:00:00Z --arm-repo "$D/repo" --arm-default master >/dev/null; rc=$?
ok "$rc" 0 "mark-started: a restart (arming again) exits 0"
ok "$(fm a started)" "started: 2026-10-02T14:05+00:00" "mark-started: the first start wins"
python3 "$SCRIPT" mark-integrating --tasks c --tasks-dir "$D" --now 2026-10-02T15:10:00Z >/dev/null; rc=$?
ok "$rc" 0 "mark-integrating: a review note with a PR"
ok "$(fm c integrating)" "integrating: 2026-10-02T15:10+00:00" "mark-integrating: exact stamp"
python3 "$SCRIPT" mark-integrating --tasks c --tasks-dir "$D" --now 2026-10-02T15:30:00Z >/dev/null
ok "$(fm c integrating)" "integrating: 2026-10-02T15:10+00:00" "mark-integrating: the first wins"
python3 "$SCRIPT" mark-integrating --tasks g --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1; rc=$?
ok "$rc" 1 "mark-integrating: refuses a note that is not review with a PR"
ok "$(fm g integrating)" "<none>" "mark-integrating: … and writes nothing there"
out=$(HOME="$EH" python3 "$SCRIPT" mark-done --tasks c --tasks-dir "$D" --now 2026-10-02T15:45:00Z --rollout "$D/ro.md"); rc=$?
ok "$rc" 0 "mark-done: review -> done"
ok "$(fm c status)" "status: done" "mark-done: status done"
ok "$(fm c merged)" "merged: 2026-10-02T15:45+00:00" "mark-done: exact merged stamp on a PR task"
ok "$(fm c integrating)" "<none>" "mark-done: removes integrating:"
has "$out" "progress: 2/4 merged" "mark-done --rollout prints the progress line"
python3 "$SCRIPT" defer --tasks a,c --tasks-dir "$D" >/dev/null
ok "$(fm a started)|$(fm c merged)|$(fm c integrating)|$(fm c ready)" "<none>|<none>|<none>|<none>" "defer clears started:, merged:, integrating: and ready:"

# ── ready: when a task joined the Integration queue (p12-16) ─────────────────────────────────────
# Stamped on a move to review from another status, for a non-read-only row that carries no
# `integration` (readyAt is when the approving own or seeded revise call returned); a re-reconcile and
# an Integration row never move it.
scen ready-stamp
mkro $'- [[a]]\n- [[n]]\n- [[r1]]\n- [[r2]]\n- [[r3]]'
mkt a in_progress 'scope: cross-cutting'
mkt n -
mkt r1 in_progress 'scope: read-only'
mkt r2 in_progress
mkt r3 in_progress 'scope: read-only'
rrow() { printf '{"rolloutSlug":"ro","tasks":[%s]}' "$1" > "$D/res.json"; }   # rrow <row json>
rrec() { python3 "$SCRIPT" reconcile --result "$D/res.json" --tasks-dir "$D" --now "$1" >/dev/null; }   # rrec <now>
IJ='"integration":{"outcome":"%s","path":"integrator","anchor":{"headSha":"a","taskBase":"b"},"headSha":"d","baseSha":"c","triggers":[],"metrics":{"startedAt":"%s"}}'
PRA='"prUrl":"https://github.com/o/r/pull/1"'
rrow "{\"slug\":\"a\",\"status\":\"review\",\"scope\":\"cross-cutting\",$PRA,\"reviewRoundsUsed\":1,\"planRoundsUsed\":0}"
rrec 2026-10-02T14:05:00Z
ok "$(fm a status)|$(fm a ready)" "status: review|ready: 2026-10-02T14:05+00:00" "reconcile: in_progress -> review stamps ready:"
fm a ready | grep -Eq '^ready: [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}[+-][0-9]{2}:[0-9]{2}$'
ok "$?" 0 "reconcile: ready: has the offset-bearing minute format"
cp "$D/a.md" "$D/a.before"
rrec 2026-10-02T16:00:00Z
cmp -s "$D/a.md" "$D/a.before"; ok "$?" 0 "reconcile: review -> review at a later --now is byte-identical"
rrow "{\"slug\":\"a\",\"status\":\"blocked\",\"scope\":\"cross-cutting\",$PRA,$(printf "$IJ" rejected 2026-10-02T16:10+00:00)}"
rrec 2026-10-02T16:30:00Z
ok "$(fm a status)|$(fm a ready)" "status: blocked|ready: 2026-10-02T14:05+00:00" "reconcile: an Integration rejection leaves ready: alone"
rrow "{\"slug\":\"a\",\"status\":\"review\",\"scope\":\"cross-cutting\",$PRA,\"reviewRoundsUsed\":2,\"planRoundsUsed\":0}"
rrec 2026-10-02T17:00:00Z
ok "$(fm a status)|$(fm a ready)" "status: review|ready: 2026-10-02T17:00+00:00" "reconcile: the seeded revise's approval overwrites ready:"
rrow "{\"slug\":\"a\",\"status\":\"blocked\",\"scope\":\"cross-cutting\",$PRA,$(printf "$IJ" set-aside 2026-10-02T17:10+00:00)}"
rrec 2026-10-02T17:30:00Z
rrow "{\"slug\":\"a\",\"status\":\"review\",\"scope\":\"cross-cutting\",$PRA,\"reviewRoundsUsed\":2,\"planRoundsUsed\":0,$(printf "$IJ" integrated 2026-10-02T18:00+00:00)}"
rrec 2026-10-02T19:00:00Z
ok "$(fm a status)|$(fm a ready)" "status: review|ready: 2026-10-02T17:00+00:00" "reconcile: an integrated row re-entering review from a set-aside does not stamp ready:"
rrow '{"slug":"n","status":"review","prUrl":"https://github.com/o/r/pull/2","reviewRoundsUsed":1,"planRoundsUsed":0}'
rrec 2026-10-02T14:05:00Z
ok "$(fm n status)|$(fm n ready)" "status: review|ready: 2026-10-02T14:05+00:00" "reconcile: a note with no status: line moving to review is stamped"
rrow '{"slug":"r1","status":"review","scope":"read-only","prUrl":"","reviewRoundsUsed":1,"planRoundsUsed":0}'
rrec 2026-10-02T14:05:00Z
ok "$(fm r1 status)|$(fm r1 ready)" "status: done|<none>" "reconcile: read-only with no PR is done, never stamped ready:"
rrow '{"slug":"r2","status":"review","scope":"read-only","prUrl":"https://github.com/o/r/pull/4","reviewRoundsUsed":1,"planRoundsUsed":0}'
rrec 2026-10-02T14:05:00Z
ok "$(fm r2 status)|$(fm r2 ready)" "status: review|<none>" "reconcile: read-only with a PR stays review, never stamped ready:"
rrow '{"slug":"r3","status":"review","prUrl":"https://github.com/o/r/pull/5","reviewRoundsUsed":1,"planRoundsUsed":0}'
rrec 2026-10-02T14:05:00Z
ok "$(fm r3 status)|$(fm r3 ready)" "status: review|<none>" "reconcile: a row with no scope on a read-only note is never stamped"
python3 "$SCRIPT" defer --tasks a,n --tasks-dir "$D" >/dev/null
ok "$(fm a ready)|$(fm n ready)" "<none>|<none>" "defer clears ready:"

# ── status: queue states, timeline and progress line ─────────────────────────────────────────────
scen status
mkro $'- [[s-a]]\n- [[s-b]]\n- [[s-c]]\n- [[s-d]]\n- [[s-e]]\n- [[s-f]]' 'parallel_ceiling: 4'
mkt s-a done 'started: 2026-10-02T10:00+00:00' 'merged: 2026-10-02T10:30+00:00' 'pr: https://github.com/o/r/pull/1'
mkt s-b done 'started: 2026-10-02T10:15+00:00' 'merged: 2026-10-02T11:15+00:00' 'pr: https://github.com/o/r/pull/2'
mkt s-c in_progress 'started: 2026-10-02T11:00+00:00' 'owner: execute-test'
mkt s-d review 'started: 2026-10-02T10:20+00:00' 'pr: https://github.com/o/r/pull/4'
mkt s-e blocked 'started: 2026-10-02T10:40+00:00' 'priority: high'
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-10-02T11:00+00:00)\n\nverifier red: flaky fixture\n\n<!-- run 1 end sha=000000000000 -->\n' >> "$D/s-e.md"
mkt s-f open 'depends-on: [[s-e]]' 'solo: true'
mkt s-t merged 'merged_into: "[[s-a]]"'
mkt s-x dropped
J=$(st "" 2026-10-02T12:00:00Z)
ok "$(q "$J" 'd["counts"]')" '{"awaitingIntegration":1,"folded":1,"integrating":0,"merged":2,"other":1,"queued":1,"running":1,"setAside":1,"setAsideAtIntegration":0,"total":6}' "status: counts"
ok "$(q "$J" 'd["progress"]')" '"progress: 2/6 merged, 1 running, 1 awaiting integration, 1 queued, 1 set aside — 2h elapsed, ~45m remaining (rough)"' "status: exact progress line"
ok "$(q "$J" 'd["timeline"]')" '{"avgTaskMinutes":45.0,"complete":false,"durationsUsed":2,"elapsedLabel":"2h","elapsedMinutes":120,"etaBy":"trickle","etaWidth":2,"firstStarted":"2026-10-02T10:00+00:00","lastMerged":"2026-10-02T11:15+00:00","remainingEstimateMinutes":45,"remainingLabel":"~45m (rough)","tasks":[{"durationMinutes":30,"merged":"2026-10-02T10:30+00:00","slug":"s-a","started":"2026-10-02T10:00+00:00"},{"durationMinutes":60,"merged":"2026-10-02T11:15+00:00","slug":"s-b","started":"2026-10-02T10:15+00:00"},{"durationMinutes":null,"merged":null,"slug":"s-d","started":"2026-10-02T10:20+00:00"},{"durationMinutes":null,"merged":null,"slug":"s-e","started":"2026-10-02T10:40+00:00"},{"durationMinutes":null,"merged":null,"slug":"s-c","started":"2026-10-02T11:00+00:00"}]}' "status: exact timeline"
ok "$(q "$J" '[t["slug"] for t in d["tasks"]]')" '["s-a","s-b","s-c","s-d","s-e","s-f","s-t","s-x"]' "status: tasks sorted by schedule rank"
ok "$(q "$J" '{t["slug"]: [t["queueState"], t["setAsideAt"]] for t in d["tasks"]}')" '{"s-a":["merged",null],"s-b":["merged",null],"s-c":["running",null],"s-d":["awaiting-integration",null],"s-e":["set-aside","run"],"s-f":["queued",null],"s-t":["folded",null],"s-x":["other",null]}' "status: queue states"
ok "$(q "$J" '[t for t in d["tasks"] if t["slug"] == "s-f"][0]')" '{"blockerSummary":"","holdUntil":null,"integrating":null,"lastStart":null,"merged":null,"pr":null,"priority":"normal","queueState":"queued","rung":null,"rungDrift":"","setAsideAt":null,"slug":"s-f","solo":true,"started":null,"status":"open","waitingOn":["depends on [[s-e]] (blocked)"],"weight":{"cores":2.0,"history":0,"mem_gb":3.0,"source":{"cores":"built-in","mem_gb":"built-in"}}}' "status: a queued task's row (weight, p53-3: the built-in, no history)"
ok "$(q "$J" '[[t["blockerSummary"], t["priority"]] for t in d["tasks"] if t["slug"] == "s-e"][0]')" '["verifier red: flaky fixture","high"]' "status: blockerSummary is the latest run"
ok "$(q "$J" 'sorted(set(k for t in d["tasks"] for k in t))')" \
  '["blockerSummary","holdUntil","integrating","lastStart","merged","pr","priority","queueState","rung","rungDrift","setAsideAt","slug","solo","started","status","waitingOn","weight"]' "status: the exact row keys (no owner key; holdUntil, p30-3; lastStart, p28-7; weight, p53-3)"
ok "$(q "$J" 'sorted(d)')" \
  '["ceiling","ceilingCause","ceilingError","chainStart","counts","gitEnvHold","holdUntil","incomplete","ladder","laneLog","lastStarts","mainRed","onMerge","pause_requested","paused","pausedFor","progress","rollout","rolloutPath","rolloutStatus","speedHolds","tasks","timeline","trickle"]' "status: the exact top-level keys (no stored cursor; gitEnvHold, p14-6; ceilingError and ceilingCause, p15-4; pausedFor, ADR 0034; holdUntil, p30-3; onMerge and chainStart, p30-4; trickle, p28-6; mainRed, p29-2; laneLog, p29-7; lastStarts, p28-7; speedHolds, p54-13)"
setkey s-d integrating 2026-10-02T11:50+00:00
printf '\n### Run 2 (2026-10-02T11:30+00:00)\n\nIntegration: conflict in a.py\n\n<!-- run 2 end sha=111111111111 -->\n' >> "$D/s-e.md"
J=$(st "" 2026-10-02T12:00:00Z)
ok "$(q "$J" 'd["progress"]')" '"progress: 2/6 merged, 1 running, 1 integrating, 1 queued, 1 set aside (1 at Integration) — 2h elapsed, ~45m remaining (rough)"' "status: integrating and set aside at Integration shown apart"
ok "$(q "$J" '[d["counts"]["integrating"], d["counts"]["setAsideAtIntegration"], d["counts"]["awaitingIntegration"]]')" '[1,1,0]' "status: integrating counts"
J=$(nxt --now 2026-10-02T12:00:00Z)
ok "$(q "$J" '[d["integrating"], d["setAside"]]')" '[["s-d"],[{"setAsideAt":"integration","slug":"s-e","status":"blocked"}]]' "next: integrating and setAsideAt integration"

scen status-complete
mkro $'- [[a]]\n- [[b]]'
mkt a done 'started: 2026-10-02T10:00+00:00' 'merged: 2026-10-02T10:30+00:00'
mkt b done 'started: 2026-10-02T10:10+00:00' 'merged: 2026-10-02T11:00+00:00'
J=$(st "" 2026-10-02T12:00:00Z)
ok "$(q "$J" '[d["progress"], d["timeline"]["complete"], d["timeline"]["elapsedMinutes"], d["timeline"]["remainingEstimateMinutes"]]')" \
  '["progress: 2/2 merged — rollout complete in 1h",true,60,null]' "status: complete measures elapsed to the last merge"
delkey a started; delkey a merged; delkey b started; delkey b merged
J=$(st "" 2026-10-02T12:00:00Z)
ok "$(q "$J" '[d["progress"], d["timeline"]]')" '["progress: 2/2 merged — rollout complete",null]' "status: no stamps -> timeline null"
HOME="$SH" python3 "$SCRIPT" status --rollout "$D/ro.md" --tasks-dir "$D" > "$D/st.json"; ok "$?" 0 "status runs without --now"

# ── status: each task's rung, and rung drift on the unlanded rows only (ADR 0029) ─────────────────
scen status-rung
mkro $'- [[on]]\n- [[gone]]\n- [[bad]]\n- [[landed]]\n- [[none]]'
mkt on open 'rung: opus-xhigh'
mkt gone open 'rung: gone'
mkt bad open 'rung: Opus-X'
mkt landed done 'rung: gone' 'pr: https://github.com/o/r/pull/7'
mkt none open 'rung:'
J=$(st)
ok "$(q "$J" 'd["ladder"]')" '{"error":null,"rungs":["opus-high","opus-xhigh"],"source":"built-in"}' "status: the built-in ladder, as status read it"
ok "$(q "$J" '{t["slug"]: [t["queueState"], t["rung"], t["rungDrift"]] for t in d["tasks"]}')" \
  '{"bad":["queued","Opus-X","Opus-X"],"gone":["queued","gone","gone"],"landed":["merged","gone",""],"none":["queued",null,""],"on":["queued","opus-xhigh",""]}' \
  "status: a rung on the ladder is no drift; an off-ladder or malformed one drifts while unlanded; a merged one never; an empty rung: is none"
mkdir -p "$TMP/status-home-file/.config/thread"
printf '[[rung]]\nname = "r-low"\nmodel = "opus"\neffort = "high"\njudge = "high"\nreview = "xhigh"\n\n[[rung]]\nname = "gone"\nmodel = "opus"\neffort = "xhigh"\njudge = "high"\nreview = "xhigh"\n' \
  > "$TMP/status-home-file/.config/thread/ladder.toml"
J=$(SH="$TMP/status-home-file" st)
ok "$(q "$J" '[d["ladder"]["rungs"], d["ladder"]["source"].endswith("/.config/thread/ladder.toml"), d["ladder"]["error"]]')" '[["r-low","gone"],true,null]' "status: the operator's file decides the ladder"
ok "$(q "$J" '{t["slug"]: t["rungDrift"] for t in d["tasks"]}')" '{"bad":"Opus-X","gone":"","landed":"","none":"","on":"opus-xhigh"}' "status: drift follows the file"
mkdir -p "$TMP/status-home-bad/.config/thread"
printf '[[rung]]\nname = "Opus"\n' > "$TMP/status-home-bad/.config/thread/ladder.toml"
J=$(SH="$TMP/status-home-bad" st); rc=$?
ok "$rc" 0 "status: a refused ladder file still exits 0"
ok "$(q "$J" '[d["ladder"]["rungs"], d["ladder"]["source"].endswith("/.config/thread/ladder.toml"), bool(d["ladder"]["error"])]')" '[[],true,true]' "status: a refused ladder: no rungs, its path, an error"
has "$(q "$J" 'd["ladder"]["error"]')" "$TMP/status-home-bad/.config/thread/ladder.toml:1: rung 1: " "status: … the error names the file and its line (<path>:<line>: <reason>)"
ok "$(q "$J" 'sorted(set(t["rungDrift"] for t in d["tasks"]))')" '[""]' "status: … and no row drifts"

# ── resume: a merged PR whose note was never marked (p6-8), against a stub gh ────────────────────
scen resume
mkro $'- [[r-merged]]'
mkdir -p "$D/bin" "$D/gh"
cat > "$D/bin/gh" <<'EOF'
#!/usr/bin/env bash
echo "$PWD|$*" >> "$GHLOG"
key() { printf '%s' "$1" | tr -c 'A-Za-z0-9' '_'; }
case "$1 $2" in
  "pr view")   f="$GHDIR/pr-$(key "$3").json"; [ -f "$f" ] && { cat "$f"; exit 0; }; echo "no PR $3" >&2; exit 1 ;;
  "repo view") if [ "$3" = "--json" ]; then f="$GHDIR/default-cwd"; else f="$GHDIR/default-$(key "$3")"; fi
               [ -f "$f" ] && { cat "$f"; exit 0; }; echo "no repo" >&2; exit 1 ;;
esac
exit 2
EOF
chmod +x "$D/bin/gh"
export GHLOG="$D/gh.log" GHDIR="$D/gh"
pr() { printf '{"state":"%s","mergedAt":%s,"baseRefName":"%s","url":"%s"}\n' "$2" "$3" "$4" "$5" > "$D/gh/pr-$(printf '%s' "$1" | tr -c 'A-Za-z0-9' '_').json"; }
U=https://github.com/o/r/pull
echo main > "$D/gh/default-o_r"; echo main > "$D/gh/default-cwd"
mkt r-merged in_progress "pr: $U/1" 'owner: execute-test';  pr "$U/1" MERGED '"2026-10-01T03:24:56Z"' main "$U/1"
mkt r-nopr in_progress
mkt r-wrongbase in_progress "pr: $U/2";                     pr "$U/2" MERGED '"2026-10-01T04:00:00Z"' release "$U/2"
mkt r-open review "pr: \"$U/3\"";                           pr "$U/3" OPEN null main "$U/3"
mkt r-rb review-blocked "pr: $U/5" 'merged: 2026-09-30T01:00+00:00'; pr "$U/5" MERGED '"2026-10-01T05:00:00Z"' main "$U/5"
mkt r-bare review 'pr: 7' 'integrating: 2026-10-01T02:00+00:00'; pr 7 MERGED '"2026-10-01T06:00:00Z"' main "https://github.com/o/r/pull/7"
mkt r-fail review "pr: $U/9"
mkt r-done done "pr: $U/10"
sums() { for f in "$D"/r-*.md; do cksum < "$f"; done; }
before=$(sums)
HOME="$EH" python3 "$SCRIPT" resume --rollout "$D/ro.md" --tasks-dir "$D" --gh-bin "$D/bin/gh" --now "$NOW" --dry-run >/dev/null 2>&1; rc=$?
ok "$rc" 1 "resume --dry-run: a gh failure still exits 1"
ok "$(sums)" "$before" "resume --dry-run writes nothing"
: > "$GHLOG"
out=$(HOME="$EH" python3 "$SCRIPT" resume --rollout "$D/ro.md" --tasks-dir "$D" --gh-bin "$D/bin/gh" --now "$NOW" 2>"$D/err"); rc=$?
ok "$rc" 1 "resume: a gh failure exits 1"
has "$(cat "$D/err")" "r-fail" "resume: the ERROR names the failing note"
ok "$(fm r-merged status)|$(fm r-merged merged)" "status: done|merged: 2026-10-01T03:24+00:00" "resume (p6-8): in_progress + MERGED on the default base -> done, merged: from mergedAt"
ok "$(fm r-nopr status)" "status: in_progress" "resume: in_progress with no pr: is untouched"
ok "$(fm r-wrongbase status)" "status: in_progress" "resume: merged into another base -> unchanged"
has "$out" "r-wrongbase" "resume: … with a line for it"
ok "$(fm r-open status)" "status: review" "resume: OPEN -> unchanged"
ok "$(fm r-rb status)|$(fm r-rb merged)" "status: done|merged: 2026-09-30T01:00+00:00" "resume: review-blocked + MERGED -> done, existing merged: kept"
ok "$(fm r-bare status)|$(fm r-bare integrating)" "status: done|<none>" "resume: a bare pr: number resolves; integrating: removed"
ok "$(grep -c "^$D/repo|pr view 7 " "$GHLOG")|$(grep -c "^$D/repo|repo view --json" "$GHLOG")" "1|1" "resume: a bare pr: runs gh in the Project root"
ok "$(grep -c 'repo view o/r ' "$GHLOG")" 1 "resume: the default branch is looked up once per repo"
hasnt "$(cat "$GHLOG")" "pull/10" "resume: a done note is not queried"
has "$out" "progress: " "resume prints the progress line"

# ── race-hold: an undecided RACE or UNVERIFIED holds `resume`, `next` and `hand-back` (status § 3's definitions)
# h-race hit merge-task's exit 5: the Race log names it (aliased and in another case) and it still reads
# review + pr: + integrating:. h-unv's merge-task exit 8 ran out and it is set aside at Integration with an
# UNVERIFIED: reason. Every PR reads MERGED on main (stub gh), so only the hold keeps `resume` off them.
scen race-hold
mkdir -p "$D/bin"
cat > "$D/bin/gh" <<'EOF'
#!/usr/bin/env bash
case "$1 $2" in
  "pr view") printf '{"state":"MERGED","mergedAt":"2026-10-02T13:55:00Z","baseRefName":"main","url":"%s"}\n' "$3" ;;
  "repo view") echo main ;;
  *) exit 2 ;;
esac
EOF
chmod +x "$D/bin/gh"
U=https://github.com/o/r/pull
mkro $'- [[h-race]]\n- [[h-unv]]\n- [[h-plain]]\n- [[h-done]]\n- [[h-old]]\n- [[h-dep]]\n\n## Race log\n\n- 2026-10-02T13:55+00:00 [[H-Race|the RACE task]] RACE: PR #40 merged as fff on parent ccc at head aaa, not the integrated pair; re-verify it\n- 2026-10-02T09:10+00:00 [[h-done]] RACE: PR #43 merged as ddd; re-verify it\n- 2026-10-02T14:00+00:00 repair: [[h-race]] RACE decided: the merge stands (a decision outside ## Notes)'
mkt h-race review "pr: $U/40" 'owner: execute-test' 'integrating: 2026-10-02T13:30+00:00'
mkt h-unv blocked "pr: $U/41" 'owner: execute-test'
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-10-02T13:40+00:00)\n\nintegration: merge-task exit 8 three times: UNVERIFIED: PR #41 merged as eee; not verifiable yet; re-run to verify\n\n<!-- run 1 end sha=000000000000 -->\n' >> "$D/h-unv.md"
mkt h-plain review "pr: $U/42"
mkt h-done done "pr: $U/43" 'merged: 2026-10-02T09:30+00:00'
mkt h-old blocked
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-10-02T10:00+00:00)\n\nintegration: merge-task exit 8 three times: UNVERIFIED: PR #44 merged as 444; re-run to verify\n\n<!-- run 1 end sha=000000000000 -->\n\n### Run 2 (2026-10-02T11:00+00:00)\n\nintegration: merge declined at the --gated hold\n\n<!-- run 2 end sha=111111111111 -->\n' >> "$D/h-old.md"
mkt h-dep open 'depends-on:' '  - "[[h-race]]"'
held() { cksum < "$D/h-race.md"; cksum < "$D/h-unv.md"; }
before=$(held)
rsm() { HOME="$EH" python3 "$SCRIPT" resume --rollout "$D/ro.md" --tasks-dir "$D" --gh-bin "$D/bin/gh" --now "$NOW" 2>"$D/err"; }
notes_line() {  # notes_line <line> — add a line at the top of the rollout's ## Notes
  python3 - "$D/ro.md" "$1" <<'PY'
import sys
p, line = sys.argv[1:]
t = open(p).read()
open(p, "w").write(t.replace("## Notes\n\n", "## Notes\n\n" + line + "\n", 1))
PY
}
out=$(rsm); rc=$?
ok "$rc" 3 "resume: an undecided RACE or UNVERIFIED exits 3"
ok "$(grep -c '^HOLD: ' "$D/err")" 2 "resume: one HOLD line per held task"
has "$(cat "$D/err")" 'HOLD: [[h-race]] RACE undecided: no "repair: [[h-race]] RACE decided:" line on ro; /thread:repair [[ro]]' "resume: the RACE HOLD line names the decision and repair"
has "$(cat "$D/err")" 'HOLD: [[h-unv]] UNVERIFIED undecided:' "resume: the UNVERIFIED HOLD line"
ok "$(held)" "$before" "resume: both held notes are byte-identical"
ok "$(fm h-plain status)" "status: done" "resume: the plain merged PR is flipped done"
hasnt "$(cat "$D/err")" "h-done" "resume: a done Race-log task is no hold"
hasnt "$(cat "$D/err")" "h-old" "resume: UNVERIFIED only in an older run is no hold"
J=$(nxt --running "")
ok "$(q "$J" '[d["integrating"], d["awaitingIntegration"], d["start"], d["restart"]]')" '[[],[],[],[]]' "next: neither held task integrates, and nothing starts"
ok "$(q "$J" 'd["setAside"]')" '[{"setAsideAt":"race","slug":"h-race","status":"review"},{"setAsideAt":"race","slug":"h-unv","status":"blocked"},{"setAsideAt":"integration","slug":"h-old","status":"blocked"}]' "next: both held tasks are set aside at race; an older UNVERIFIED stays at integration"
ok "$(q "$J" 'd["raceHold"]')" '[{"kind":"RACE","slug":"h-race"},{"kind":"UNVERIFIED","slug":"h-unv"}]' "next: raceHold in rank order with its kind"
ok "$(q "$J" "$holds")" '{"h-dep":"depends on [[h-race]] (review)"}' "next: the dependant waits on the held task"
ok "$(q "$J" '[d["halt"], d["laneHold"]]')" '["race",[{"hold":"race","revert":false,"slug":"h-race"}]]' "next: the undecided RACE holds the lane (laneHold, revert false), and nothing else moves → halt race"
J=$(st)
ok "$(q "$J" '{t["slug"]: [t["queueState"], t["setAsideAt"]] for t in d["tasks"] if t["slug"] in ("h-race", "h-unv")}')" '{"h-race":["integrating",null],"h-unv":["set-aside","integration"]}' "status: reports the stored state (status § 3 renders the RACE)"
# The held RACE whose integrating: stands is still in flight: the lead's re-verify holds the lane on it. A soft
# pause never drains past it (status § 3's in-flight RACE reads no paused: stamp, and the heartbeat ends on one),
# and a solo waits for it; nothing else is in flight here.
setkey ro pause_requested true
J=$(nxt --running "")
ok "$(q "$J" '[d["pausedNow"], d["paused"], d["pauseRequested"], d["halt"]]')" '[false,null,true,"race"]' "next: a soft pause does not drain past a held RACE that carries integrating: (the halt is race)"
ok "$(fm ro paused)|$(fm ro pause_requested)" "<none>|pause_requested: true" "next: … and writes no paused: stamp"
delkey h-race integrating
J=$(nxt --running "" --dry-run)
ok "$(q "$J" '[d["pausedNow"], d["halt"]]')" '[true,"race"]' "next: once its integrating: is gone, the drain completes (dry-run); race outranks paused"
setkey h-race integrating 2026-10-02T13:30+00:00
delkey ro pause_requested
mkt h-solo open 'solo: true'
J=$(nxt --running "")
ok "$(q "$J" '[d["start"], [h["reason"] for h in d["hold"] if h["slug"] == "h-solo"]]')" '[[],["solo: waits for 1 started task(s) to merge or be set aside"]]' "next: a solo waits for the held RACE that carries integrating:"
rm "$D/h-solo.md"
# hand-back refuses a held task as carry does (exit 2, one ERROR naming it and repair, nothing written), so a
# "retry [[task]]" never slips it into the Integration queue ahead of Lachy's decision.
hb() { local s="$1"; shift; python3 "$SCRIPT" hand-back --tasks "$s" --tasks-dir "$D" --now "$NOW" "$@" 2>"$D/err"; }
before=$(held)
out=$(hb h-unv); rc=$?
ok "$rc|$(grep -c '^ERROR: ' "$D/err")" "2|1" "hand-back: an undecided UNVERIFIED is refused, exit 2, one ERROR"
has "$(cat "$D/err")" "ERROR: hand-back: [[h-unv]] UNVERIFIED undecided: no \"repair: [[h-unv]] RACE decided:\" line on ro: record Lachy's decision first with /thread:repair [[ro]]" "hand-back: the ERROR names the task and /thread:repair"
out=$(hb h-race --dry-run); rc=$?
ok "$rc|$(grep -c '^ERROR: ' "$D/err")" "2|1" "hand-back --dry-run: a held RACE is refused too"
ok "$(held)" "$before" "hand-back: both held notes are byte-identical"
setkey h-unv rollout '"[[gone]]"'
out=$(hb h-unv); rc=$?
ok "$rc" 2 "hand-back: a rollout: naming no note leaves no decision to read, so the UNVERIFIED still holds"
has "$(cat "$D/err")" "/thread:repair [[gone]]" "hand-back: … and the ERROR names that rollout"
setkey h-unv rollout '"[[ro]]"'
ok "$(held)" "$before" "hand-back: … (the fixture is restored byte for byte)"
# One decided (the aliased form, in ## Notes): it flips; the other is still held.
notes_line '- 2026-10-02 repair: [[H-RACE|R]] RACE decided: the merge stands'
out=$(rsm); rc=$?
ok "$rc" 3 "resume: one decided, one not -> still exit 3"
ok "$(grep -c '^HOLD: ' "$D/err")|$(grep -c 'h-unv' "$D/err")" "1|1" "resume: … naming only the undecided one"
ok "$(fm h-race status)" "status: done" "resume: the decided RACE flips done"
out=$(hb h-unv); rc=$?
ok "$rc" 2 "hand-back: the UNVERIFIED is still refused while only the RACE is decided"
notes_line '- 2026-10-02 repair: [[h-unv]] RACE decided: re-verified by hand, the merge stands'
out=$(hb h-unv); rc=$?
ok "$rc" 0 "hand-back: once decided, the UNVERIFIED task re-enters"
has "$out" "h-unv: blocked->review" "hand-back: … at Integration"
J=$(nxt --running "")
ok "$(q "$J" '[d["awaitingIntegration"], d["raceHold"]]')" '[["h-unv"],[]]' "next: … it awaits Integration, no longer held"
out=$(rsm); rc=$?
ok "$rc" 0 "resume: both decided -> exit 0"
ok "$(fm h-unv status)" "status: done" "resume: the decided UNVERIFIED flips done"
J=$(nxt --running "")
ok "$(q "$J" 'd["raceHold"]')" '[]' "next: no raceHold once both are decided"

# ── the git-env hold (p14-6, ADR 0046; execute § 4.5 *Git-env canary*) ────────────────────────────────────────────
# An unacked `git-env trip` line on the rollout's `## Git-env log` holds what it threatens. A bare checkout (`core.bare
# false→true`, `core.bare true at arm`, a failed state check's `core.bare true`) holds the whole queue: nothing starts or
# restarts, every stalled or queued task is held, and `halt` is "git-env" ahead of every other verdict. Any other trip
# holds the Integration lane only (`laneHold`): starts and restarts go on, and `halt` is "git-env" once nothing else
# moves. A later `git-env ack` line naming the slug lifts it; a subset ack leaves the rest. A miss line holds nothing.
gelog() {  # gelog <line> — append one line under ## Git-env log (created when absent)
  python3 - "$D/ro.md" "$1" <<'PY2'
import sys
p, line = sys.argv[1:]
t = open(p).read()
if "\n## Git-env log\n" not in t:
    t = t.rstrip("\n") + "\n\n## Git-env log\n\n"
open(p, "w").write(t.rstrip("\n") + "\n" + line + "\n")
PY2
}
TRIP() { printf -- '- 2026-10-02T13:%s:00+00:00 git-env trip [[%s]] %s: refs/heads/master %s→%s; repo %s' "$1" "$2" "$3" "$(printf 'a%.0s' {1..40})" "$(printf 'b%.0s' {1..40})" "$D/repo"; }
scen git-env-hold
mkro $'- [[g-int]]\n- [[g-await]]\n- [[g-q]]\n- [[g-run]]\n- [[g-stall]]'
mkt g-int review 'pr: https://github.com/o/r/pull/1' 'integrating: 2026-10-02T13:00+00:00'
mkt g-await review 'pr: https://github.com/o/r/pull/2'
mkt g-q open
mkt g-run in_progress
mkt g-stall in_progress
gelog "$(TRIP 30 g-int integrate)"
J=$(nxt --running g-run)
ok "$(q "$J" '[d["halt"], d["start"], d["restart"], [h["slug"] for h in d["gitEnvHold"]], [h["kind"] for h in d["gitEnvHold"]], [h["scope"] for h in d["gitEnvHold"]]]')" '[null,["g-q"],["g-stall"],["g-int"],["integrate"],["lane"]]' \
  "git-env: a refs/heads trip (lane scope) → g-q starts and g-stall restarts, no halt while g-run runs"
ok "$(q "$J" '[d["laneHold"], d["integrating"], d["awaitingIntegration"]]')" '[[{"hold":"git-env","slug":"g-int"}],["g-int"],["g-await"]]' "git-env: … laneHold names g-int: the lane is held"
ok "$(q "$J" "$holds")" '{}' "git-env: … no git-env hold reasons"
ok "$(q "$(st)" '[[h["slug"], h["scope"]] for h in d["gitEnvHold"]]')" '[["g-int","lane"]]' "git-env: status carries gitEnvHold with its scope"
gelog "$(TRIP 31 g-run task)"
gelog '- 2026-10-02T13:40:00+00:00 git-env ack [[g-int]]: refs/heads/master at bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb, core.bare false'
J=$(nxt --running g-run)
ok "$(q "$J" '[d["halt"], [h["slug"] for h in d["gitEnvHold"]], d["laneHold"]]')" '[null,["g-run"],[{"hold":"git-env","slug":"g-run"}]]' "git-env: a subset ack → the rest still held"
gelog '- 2026-10-02T13:41:00+00:00 git-env ack [[G-Run|alias]]: refs/heads/master at bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb, core.bare false'
J=$(nxt --running g-run)
ok "$(q "$J" '[d["halt"], d["gitEnvHold"], d["start"], d["restart"]]')" '[null,[],["g-q"],["g-stall"]]' "git-env: acked (an alias, any case) → no hold, and the queue starts again"
ok "$(q "$(st)" 'd["gitEnvHold"]')" '[]' "git-env: … status gitEnvHold []"
gelog "$(TRIP 50 g-int verify)"
ok "$(q "$(nxt --running g-run)" '[d["halt"], [h["slug"] for h in d["gitEnvHold"]]]')" '[null,["g-int"]]' "git-env: a trip after an ack naming the slug holds again (no halt while g-run runs)"

# The RACE path: a git-env halt at a RACE site writes a `git-env halt` Race log line beside the RACE line. Under
# the trip, the halt is git-env; once acked, the task is an undecided RACE (named once), out of integrating and start.
scen git-env-race
mkro $'- [[x]]\n- [[y]]\n\n## Race log\n\n- 2026-10-02T13:20+00:00 [[x]] RACE: PR #9 merged as fff on parent ccc; re-verify it\n- 2026-10-02T13:25+00:00 [[x]] re-verify stopped: git-env halt (rc absent)'
mkt x review 'pr: https://github.com/o/r/pull/9' 'integrating: 2026-10-02T13:10+00:00'
mkt y open
gelog "$(TRIP 24 x race-verify)"
J=$(nxt --running "")
ok "$(q "$J" '[d["halt"], [h["kind"] for h in d["gitEnvHold"]]]')" '[null,["race-verify"]]' "git-env RACE: an unacked race-verify trip (a lane hold) → y starts, no halt"
gelog '- 2026-10-02T13:45:00+00:00 git-env ack [[x]]: refs/heads/master at bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb, core.bare false'
J=$(nxt --running "")
ok "$(q "$J" '[d["gitEnvHold"], d["raceHold"], "x" in d["integrating"], "x" in d["start"], d["halt"] == "git-env"]')" \
  '[[],[{"kind":"RACE","slug":"x"}],false,false,false]' "git-env RACE: acked → gitEnvHold [], raceHold names x once (RACE), x neither integrating nor started"

# The integrate-call path: its row is reconciled under an unacked trip (the Integration log line written,
# integrating: removed); next still halts git-env; after the ack the task awaits Integration.
scen git-env-integrate
mkro $'- [[gi]]'
mkt gi review 'pr: https://github.com/o/r/pull/7' 'ready: 2026-10-02T09:00+00:00' 'integrating: 2026-10-02T10:00+00:00'
gelog "$(TRIP 05 gi integrate)"
python3 -c 'import json; a="a"*40
print(json.dumps({"rolloutSlug":"ro","tasks":[{"slug":"gi","scope":"cross-cutting","status":"review","prUrl":"https://github.com/o/r/pull/7",
  "integration":{"outcome":"integrated","path":"integrator","anchor":{"headSha":a},"headSha":"b"*40,"baseSha":"c"*40,"triggers":["conflict"],
  "metrics":{"startedAt":"2026-10-02T10:00+00:00","waitMinutes":60,"durationMinutes":5}}}]}))' \
  | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "$NOW" > /dev/null
ok "$(fm gi integrating)|$(grep -c ' integrated path=integrator ' "$D/gi.md")" "<none>|1" "git-env integrate: the row reconciles under the trip (integrating: removed, its Integration log line written)"
ok "$(q "$(nxt --running "")" '[d["halt"], d["awaitingIntegration"], d["laneHold"]]')" '["git-env",["gi"],[{"hold":"git-env","slug":"gi"}]]' "git-env integrate: … next halts git-env once only lane work is left"
gelog '- 2026-10-02T13:45:00+00:00 git-env ack [[gi]]: refs/heads/master at bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb, core.bare false'
ok "$(q "$(nxt --running "")" '[d["halt"], d["awaitingIntegration"]]')" '[null,["gi"]]' "git-env integrate: after the ack it awaits Integration"

# ── git-env scope (ADR 0046): a bare checkout holds the whole rollout, any other trip the lane ───────────────────────
LINE() { printf -- '- 2026-10-02T13:%s:00+00:00 git-env trip [[%s]] %s: %s; repo %s' "$1" "$2" "$3" "$4" "$D/repo"; }
scen ge-scope
mkro $'- [[s-a]]\n- [[s-b]]\n- [[s-q]]'
mkt s-a review 'pr: https://github.com/o/r/pull/1'
mkt s-b done
mkt s-q done
gelog "$(TRIP 30 s-a integrate)"
J=$(nxt --running "")
ok "$(q "$J" '[d["halt"], d["start"], d["awaitingIntegration"], d["laneHold"]]')" '["git-env",[],["s-a"],[{"hold":"git-env","slug":"s-a"}]]' "ge-scope: only lane work left under a lane trip → halt git-env, never complete"
gelog '- 2026-10-02T13:31:00+00:00 git-env ack [[s-a]]: refs/heads/master at bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb, core.bare false'
gelog "$(LINE 32 s-a task 'record not armed, and the state check failed: refs/heads/master aaa holds commits not on origin master (bbb)')"
gelog "$(LINE 33 s-a task 'record not armed')"
gelog "$(LINE 34 s-b task 'core.bare false→true')"
gelog "$(LINE 35 s-q task 'core.bare true at arm')"
gelog "$(LINE 36 s-q verify 'record missing, and the state check failed: core.bare true')"
gelog "$(LINE 37 s-q task 'core.bare true→false')"
ok "$(q "$(st)" '[h["scope"] for h in d["gitEnvHold"]]')" '["lane","lane","rollout","rollout","rollout","lane"]' "ge-scope: a failed state check and an old record not armed read lane; core.bare false→true, true at arm and a failed check's core.bare true read rollout; true→false reads lane"
scen ge-whole
mkro $'- [[w-a]]\n- [[w-q]]'
mkt w-a review 'pr: https://github.com/o/r/pull/1'
mkt w-q open
gelog "$(TRIP 30 w-a integrate)"
J=$(nxt --running "")
ok "$(q "$J" '[d["halt"], d["start"]]')" '[null,["w-q"]]' "ge-whole: a lane trip → w-q starts"
gelog "$(LINE 31 w-a task 'core.bare false→true')"
J=$(nxt --running "")
ok "$(q "$J" '[d["halt"], d["start"], d["restart"]]')" '["git-env",[],[]]' "ge-whole: a bare trip beside it → the whole rollout: halt git-env, nothing starts"
ok "$(q "$J" "$holds")" '{"w-q":"git-env hold: /thread:repair"}' "ge-whole: … the queued task held with the git-env reason"
gelog '- 2026-10-02T13:40:00+00:00 git-env ack [[w-a]]: refs/heads/master at bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb, core.bare false'
J=$(nxt --running "")
ok "$(q "$J" '[d["halt"], d["gitEnvHold"], d["laneHold"], d["start"]]')" '[null,[],[],["w-q"]]' "ge-whole: one ack naming both lines → no hold"
gelog "$(TRIP 50 w-a integrate)"
ok "$(q "$(nxt --running "")" '[d["halt"], d["start"], [h["scope"] for h in d["gitEnvHold"]]]')" '[null,["w-q"],["lane"]]' "ge-whole: a later lane line → the lane again"
scen ge-miss
mkro $'- [[m-a]]'
mkt m-a open
gelog "- 2026-10-02T13:30:00+00:00 git-env miss [[m-a]] task: record not armed; refs/heads/master at $(printf 'a%.0s' {1..40}); ls-remote origin master $(printf 'a%.0s' {1..40}); origin/master $(printf 'a%.0s' {1..40}) after a fetch; master on origin; no tracked changes; core.bare false; holds nothing; repo $D/repo"
J=$(nxt --running "")
ok "$(q "$J" '[d["gitEnvHold"], d["laneHold"], d["start"], d["halt"]]')" '[[],[],["m-a"],null]' "ge-miss: a miss line alone holds nothing"

# ── a RACE holds the Integration lane, never the whole rollout (ADR 0046) ──────────────────────────────────────────
M9=$(printf 'f%.0s' {1..40})
RLOG=$'\n\n## Race log\n\n- 2026-10-02T13:20+00:00 [[x]] RACE: PR #9 merged as '"$M9"' on parent ccc at head aaa, not the integrated pair (head aaa, base ccc); origin/master holds an unverified combination; re-verify it'
racelog() {  # racelog <line…> — append lines under ## Race log
  python3 - "$D/ro.md" "$@" <<'PY2'
import sys
p, lines = sys.argv[1], sys.argv[2:]
t = open(p).read()
head, sep, rest = t.partition("\n## Race log\n\n")
i = rest.find("\n## ")
block, tail = (rest, "") if i < 0 else (rest[:i], rest[i:])
block = block.rstrip("\n") + "\n" + "\n".join(lines) + "\n"
open(p, "w").write(head + sep + block + tail)
PY2
}
LI="$HERE/../scripts/lead-integrate.py"
setaside() { printf '%s' "$2" | python3 "$LI" set-aside --note "$D/$1.md" --kind integration | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "$NOW" > /dev/null; }
scen race-lane
mkro $'- [[x]]\n- [[y]]\n- [[z]]'"$RLOG"
mkt x review 'pr: https://github.com/o/r/pull/9' 'integrating: 2026-10-02T13:10+00:00'
mkt y open
mkt z review 'pr: https://github.com/o/r/pull/10'
J=$(nxt --running "")
ok "$(q "$J" '[d["start"], d["laneHold"], d["halt"], d["mainRed"]]')" '[["y"],[{"hold":"race","revert":false,"slug":"x"}],null,[]]' "race-lane: an undecided RACE → y starts, laneHold names x (revert false)"
setkey y status done
J=$(nxt --running "")
ok "$(q "$J" '[d["start"], d["awaitingIntegration"], d["halt"]]')" '[[],["z"],"race"]' "race-lane: … once nothing else moves (z awaits behind the held lane) → halt race"
racelog "- 2026-10-02T13:40+00:00 [[x]] revert started: $M9 (re-verify rc 1, red after the Flake check)"
J=$(nxt --running "")
ok "$(q "$J" '[d["laneHold"], d["halt"]]')" '[[{"hold":"race","revert":true,"slug":"x"}],null]' "race-lane: a pending revert → revert true, the lane moves (no halt)"
gelog "$(TRIP 41 z integrate)"
J=$(nxt --running "")
ok "$(q "$J" '[d["laneHold"], d["halt"]]')" '[[{"hold":"git-env","slug":"z"},{"hold":"race","revert":true,"slug":"x"}],"git-env"]' "race-lane: … plus a lane trip → halt git-env once nothing moves"
# revert-tail: the landing tail's line, then the set-aside row. Pending until the row removes integrating:.
scen revert-tail
mkro $'- [[x]]\n- [[z]]'"$RLOG" 'pause_requested: true'
mkt x review 'pr: https://github.com/o/r/pull/9' 'integrating: 2026-10-02T13:10+00:00'
mkt z review 'pr: https://github.com/o/r/pull/10'
racelog "- 2026-10-02T13:40+00:00 [[x]] revert started: $M9 (re-verify rc 1, red after the Flake check)" \
  "- 2026-10-02T13:41+00:00 [[x]] revert opened: PR #11 https://github.com/o/r/pull/11" \
  "- 2026-10-02T13:50+00:00 [[x]] reverted on main: $(printf 'e%.0s' {1..40}) (revert PR #11 of PR #9's merge ffffffffffff; main back at cccccccccccc's tree); set aside for Lachy"
J=$(nxt --running "")
ok "$(q "$J" '[d["laneHold"], d["halt"], d["pausedNow"]]')" '[[{"hold":"race","revert":true,"slug":"x"}],null,false]' "revert-tail: the line written, integrating: still standing → revert true (pending), no halt, the soft pause not drained"
setaside x "RACE: the re-verify was red after the Flake check; its merge ffffffffffff is reverted on main by eeeeeeeeeeee"
J=$(nxt --running "")
ok "$(fm x integrating)|$(q "$J" '[d["laneHold"], d["raceHold"], d["awaitingIntegration"], d["halt"]]')" '<none>|[[],[{"kind":"RACE","slug":"x"}],["z"],null]' "revert-tail: after the real set-aside row → x leaves laneHold (still in raceHold), z awaits, no halt"
scen revert-unverified
mkro $'- [[x]]\n- [[z]]'"$RLOG"
mkt x review 'pr: https://github.com/o/r/pull/9' 'integrating: 2026-10-02T13:10+00:00'
mkt z review 'pr: https://github.com/o/r/pull/10'
racelog "- 2026-10-02T13:40+00:00 [[x]] revert started: $M9 (re-verify rc 1, red after the Flake check)" \
  "- 2026-10-02T13:50+00:00 [[x]] reverted on main: $(printf 'e%.0s' {1..40}) (revert PR #11 of PR #9's merge ffffffffffff; main not re-verified: 1 commit(s) landed after ffffffffffff); set aside for Lachy"
setaside x "RACE: the re-verify was red after the Flake check; its merge ffffffffffff is reverted on main by eeeeeeeeeeee; main not re-verified: 1 commit(s) landed after ffffffffffff"
J=$(nxt --running "")
ok "$(q "$J" '[d["laneHold"], d["awaitingIntegration"], d["halt"]]')" '[[{"hold":"race","revert":false,"slug":"x"}],["z"],"race"]' "revert-unverified: main not re-verified → the lane stays held (revert false), z does not move, halt race"
scen revert-restored
mkro $'- [[x]]\n- [[z]]'"$RLOG"
mkt x review 'pr: https://github.com/o/r/pull/9' 'integrating: 2026-10-02T13:10+00:00'
mkt z done 'pr: https://github.com/o/r/pull/10'
racelog "- 2026-10-02T13:40+00:00 [[x]] revert started: $M9 (re-verify rc 1, red after the Flake check)" \
  "- 2026-10-02T13:50+00:00 [[x]] reverted on main: $(printf 'e%.0s' {1..40}) (revert PR #11 of PR #9's merge ffffffffffff; main back at cccccccccccc's tree); set aside for Lachy"
setaside x "RACE: the re-verify was red after the Flake check; its merge ffffffffffff is reverted on main by eeeeeeeeeeee"
J=$(nxt --running "")
ok "$(q "$J" '[d["laneHold"], d["raceHold"], d["halt"]]')" '[[],[{"kind":"RACE","slug":"x"}],"stuck"]' "revert-restored: a reverted, restored RACE with nothing left → stuck (the decision is Lachy's)"
# main-red: a revert that did not land holds the whole rollout at once, until Lachy's RACE decided: line.
scen main-red
mkro $'- [[x]]\n- [[y]]\n- [[s]]\n- [[l]]'"$RLOG"
mkt x review 'pr: https://github.com/o/r/pull/9' 'integrating: 2026-10-02T13:10+00:00'
mkt y open
mkt s in_progress
mkt l in_progress
racelog "- 2026-10-02T13:40+00:00 [[x]] revert started: $M9 (re-verify rc 1, red after the Flake check)" \
  "- 2026-10-02T13:45+00:00 [[x]] revert did not land: conflict in a.py"
J=$(nxt --running l)
ok "$(q "$J" '[d["start"], d["restart"]]')" '[[],[]]' "main-red: a queued and a stalled task, nothing starts or restarts"
ok "$(q "$J" '[h["reason"][:46] for h in d["hold"]]')" '["main red: the revert of [[x]] did not land: /t","main red: the revert of [[x]] did not land: /t"]' "main-red: … y and s held with the main red reason"
ok "$(q "$J" '[[m["slug"], m["why"], m["stamp"]] for m in d["mainRed"]]')" '[["x","conflict in a.py","2026-10-02T13:45+00:00"]]' "main-red: mainRed names x and why"
ok "$(q "$J" '[d["laneHold"], d["halt"], d["running"]]')" '[[{"hold":"race","revert":false,"slug":"x"}],"race",["l"]]' "main-red: laneHold x (revert false), halt race at once with l live"
ok "$(q "$(st)" '[m["slug"] for m in d["mainRed"]]')" '["x"]' "main-red: status carries mainRed"
setkey ro paused 2026-10-02T13:50+00:00
ok "$(q "$(nxt --running l)" 'd["halt"]')" '"race"' "main-red: … under paused: the halt is still race"
delkey ro paused
gelog "$(LINE 46 x task 'core.bare false→true')"
J=$(nxt --running l)
ok "$(q "$J" '[d["halt"], sorted(set(h["reason"] for h in d["hold"]))]')" '["git-env",["git-env hold: /thread:repair"]]' "main-red: … a bare trip beside it → halt git-env, every hold git-env"
gelog '- 2026-10-02T13:47:00+00:00 git-env ack [[x]]: refs/heads/master at bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb, core.bare false'
setkey x status dropped
J=$(nxt --running l)
ok "$(q "$J" '[[m["slug"] for m in d["mainRed"]], d["start"], d["halt"]]')" '[["x"],[],"race"]' "main-red: x dropped by hand → mainRed still x, nothing starts"
setkey x status review
notes_line '- 2026-10-02 repair: [[x]] RACE decided: keep main as it stands'
J=$(nxt --running l)
ok "$(q "$J" '[d["mainRed"], d["start"], d["restart"]]')" '[[],["y"],["s"]]' "main-red: Lachy's RACE decided: line → mainRed [], y starts, s restarts"
# The guards: a decided, reverted RACE never re-enters through resume or hand-back; a new merged pr: passes both.
scen revert-guards
mkdir -p "$D/bin"
cat > "$D/bin/gh" <<'EOG'
#!/usr/bin/env bash
case "$1 $2" in
  "pr view") printf '{"state":"MERGED","mergedAt":"2026-10-02T13:55:00Z","baseRefName":"main","url":"%s"}\n' "$3" ;;
  "repo view") echo main ;;
  *) exit 2 ;;
esac
EOG
chmod +x "$D/bin/gh"
mkro $'- [[x]]'"$RLOG"
mkt x blocked 'pr: https://github.com/o/r/pull/9'
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-10-02T13:55+00:00)\n\nintegration: RACE: the re-verify was red after the Flake check; its merge ffffffffffff is reverted on main by eeeeeeeeeeee\n\n<!-- run 1 end sha=000000000000 -->\n' >> "$D/x.md"
racelog "- 2026-10-02T13:40+00:00 [[x]] revert started: $M9 (re-verify rc 1, red after the Flake check)" \
  "- 2026-10-02T13:50+00:00 [[x]] reverted on main: $(printf 'e%.0s' {1..40}) (revert PR #11 of PR #9's merge ffffffffffff; main back at cccccccccccc's tree); set aside for Lachy"
notes_line '- 2026-10-02 repair: [[x]] RACE decided: re-land it'
x0=$(cksum < "$D/x.md")
out=$(HOME="$EH" python3 "$SCRIPT" resume --rollout "$D/ro.md" --tasks-dir "$D" --gh-bin "$D/bin/gh" --now "$NOW" 2>"$D/err"); rc=$?
ok "$rc|$(fm x status)|$(cksum < "$D/x.md")" "0|status: blocked|$x0" "revert-guards: resume leaves a decided, reverted RACE alone"
has "$out" "x: its merge was reverted on main: re-land it through a new pr: or defer (/thread:repair) [no-change]" "revert-guards: … saying why"
out=$(python3 "$SCRIPT" hand-back --tasks x --tasks-dir "$D" --now "$NOW" 2>"$D/err"); rc=$?
ok "$rc|$(grep -c '^ERROR: ' "$D/err")|$(cksum < "$D/x.md")" "2|1|$x0" "revert-guards: hand-back refuses it (exit 2, one ERROR, nothing written)"
has "$(cat "$D/err")" "its merge was reverted on main" "revert-guards: … naming the revert"
setkey x pr https://github.com/o/r/pull/12
out=$(python3 "$SCRIPT" hand-back --tasks x --tasks-dir "$D" --now "$NOW" 2>"$D/err"); rc=$?
ok "$rc|$(fm x status)" "0|status: review" "revert-guards: a new pr: (a re-land) passes hand-back"
out=$(HOME="$EH" python3 "$SCRIPT" resume --rollout "$D/ro.md" --tasks-dir "$D" --gh-bin "$D/bin/gh" --now "$NOW" 2>"$D/err"); rc=$?
ok "$rc|$(fm x status)" "0|status: done" "revert-guards: … and resume lands the new merged pr:"

# ── the Integration queue's order (p17-1) ─────────────────────────────────────────────────────────
# `awaitingIntegration` lists a task a queued task depends on (depends-on or blocked-by) first, then the oldest
# `ready:` (compared as instants; missing or unparseable last), then schedule order. `integrating` stays first, and
# `hold` stays in schedule order.
scen lane-order
mkro $'- [[a]]\n- [[b]]\n- [[c]]\n- [[d]]\n- [[e]]\n- [[f]]'
mkt a review 'pr: https://github.com/o/r/pull/1' 'ready: 2026-10-02T12:00+00:00'
mkt b review 'pr: https://github.com/o/r/pull/2' 'ready: 2026-10-02T10:00+00:00'
mkt c review 'pr: https://github.com/o/r/pull/3' 'ready: 2026-10-02T11:00+00:00'
mkt d open
mkt e review 'pr: https://github.com/o/r/pull/5' 'ready: 2026-10-02T09:00+00:00' 'integrating: 2026-10-02T13:00+00:00'
mkt f open
J=$(nxt)
ok "$(q "$J" '[d["awaitingIntegration"], d["integrating"]]')" '[["b","c","a"],["e"]]' "lane-order: the oldest ready: first, not schedule order; an integrating task stays in integrating"
setkey d depends-on '["[[a]]"]'
J=$(nxt)
ok "$(q "$J" 'd["awaitingIntegration"]')" '["a","b","c"]' "lane-order: a task a queued task depends on goes first"
ok "$(q "$J" "$holds")" '{"d":"depends on [[a]] (review)"}' "lane-order: … while its dependant is held on it"
setkey d depends-on '["[[A]]"]'
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["a","b","c"]' "lane-order: the dependency's slug compares case-insensitively"
delkey d depends-on; setkey d blocked-by '["[[c]]"]'
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["c","b","a"]' "lane-order: blocked-by counts like depends-on"
setkey f depends-on '["[[a]]"]'
J=$(nxt)
ok "$(q "$J" 'd["awaitingIntegration"]')" '["c","a","b"]' "lane-order: two waited-on tasks go first, oldest ready: first among them"
ok "$(q "$J" '[h["slug"] for h in d["hold"]]')" '["d","f"]' "lane-order: hold stays in schedule order"
delkey f depends-on; delkey d blocked-by; setkey d depends-on '["[[a]]"]'
setkey d status in_progress
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["b","c","a"]' "lane-order: a running dependant is not waiting on the lane"
setkey d status blocked
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["b","c","a"]' "lane-order: nor is a set-aside one"
setkey d status open; delkey d depends-on
delkey b ready
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["c","a","b"]' "lane-order: no ready: sorts after every stamped task"
setkey b ready 'yesterday'
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["c","a","b"]' "lane-order: an unparseable ready: sorts last too"
setkey a ready '2026-10-02T11:00+00:00'
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["a","c","b"]' "lane-order: an equal ready: falls back to schedule order"
setkey a ready '2026-10-02T21:00+10:00'; setkey c ready '2026-10-02T11:30Z'
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["a","c","b"]' "lane-order: ready: compares as instants (21:00+10:00 is before 11:30Z)"
setkey a ready '2026-10-02T12:00+00:00'; setkey b ready '2026-10-02T10:00+00:00'; setkey c ready '1970-01-01T00:00Z'
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["c","b","a"]' "lane-order: a ready: at the epoch is the oldest, not a missing one"

# A dependency on a folded member (an affine tombstone: `status: merged`, `merged_into: [[u]]`, schedule step 4.5,
# which never rewrites the dependants) waits on its combined unit, so the lane takes that unit first: the order
# and the hold reason resolve the chain through one helper (_fold_unit) and are asserted together here.
scen lane-order-fold
mkro $'- [[a]]\n- [[u]]\n- [[q]]'
mkt a review 'pr: https://github.com/o/r/pull/1' 'ready: 2026-10-02T09:00+00:00'
mkt u review 'pr: https://github.com/o/r/pull/2' 'ready: 2026-10-02T10:00+00:00'
mkt m merged 'merged_into: "[[u]]"'
mkt q open
ok "$(q "$(nxt)" 'd["awaitingIntegration"]')" '["a","u"]' "lane-order fold: with no dependant, the oldest ready: first"
setkey q depends-on '["[[m]]"]'
J=$(nxt)
ok "$(q "$J" 'd["awaitingIntegration"]')" '["u","a"]' "lane-order fold: a dependency on a folded member puts its combined unit first"
ok "$(q "$J" "$holds")" '{"q":"depends on [[m]] (folded into [[u]] (review))"}' "lane-order fold: … the unit its dependant's hold reason names"
mkt m2 merged 'merged_into: "[[M]]"'
setkey q depends-on '["[[m2]]"]'
J=$(nxt)
ok "$(q "$J" 'd["awaitingIntegration"]')" '["u","a"]' "lane-order fold: a two-step chain (m2 into m into u) puts u first"
ok "$(q "$J" "$holds")" '{"q":"depends on [[m2]] (folded into [[u]] (review))"}' "lane-order fold: … and the hold reason names u too"
setkey m merged_into '"[[m2]]"'
J=$(nxt)
ok "$(q "$J" 'd["awaitingIntegration"]')" '["a","u"]' "lane-order fold: a merged_into: cycle reaches no unit, so the order is ready:'s"
ok "$(q "$J" "$holds")" '{"q":"depends on [[m2]] (folded into [[m2]] (merged))"}' "lane-order fold: … and the cycle holds its dependant"

# ── the Start when ready stamp (p23-6; vault grammar § Rollout start stamp) ──────────────────────
# `next` reports a top-level `start: unattended` (startUnattended) and, on every non-dry-run call that gets past its
# refusals (the lead's), removes it (startCleared), so the Chorus Stage never starts a second lead. A refused `next`
# writes nothing: the stamp waits. Chorus's record, `started_unattended:`, is never touched.
su='[d["startUnattended"], d["startCleared"]]'
scen start-when-ready
mkro $'- [[x]]' 'start: unattended'
mkt x open
cp "$D/ro.md" "$D/ro.before"
J=$(nxt --dry-run)
ok "$(q "$J" "$su")" '[true,false]' "start: --dry-run reports the stamp and clears nothing"
cmp -s "$D/ro.md" "$D/ro.before"; ok "$?" 0 "start: --dry-run leaves the note byte-identical"
J=$(nxt)
ok "$(q "$J" "$su")" '[true,true]' "start: the lead's next reports the stamp and clears it"
ok "$(fm ro start)" "<none>" "start: the start: unattended line is gone"
ok "$(q "$J" 'd["start"]')" '["x"]' "start: … and the queue still starts x"
grep -v '^start: unattended$' "$D/ro.before" > "$D/ro.expect"
cmp -s "$D/ro.md" "$D/ro.expect"; ok "$?" 0 "start: every other line of the note is unchanged"
ok "$(q "$(nxt)" "$su")" '[false,false]' "start: a second next finds no stamp"
scen start-forms
mkro $'- [[x]]' 'start: "Unattended"  # by the offer'
mkt x open
ok "$(q "$(nxt)" "$su")" '[true,true]' "start: a quoted, any-case stamp with a comment is the stamp"
ok "$(fm ro start)" "<none>" "start: … and it is cleared"
mkro $'- [[x]]' "start: 'unattended'" 'start: unattended'
ok "$(q "$(nxt)" "$su")" '[true,true]' "start: duplicate stamps read as one"
ok "$(grep -c '^start:' "$D/ro.md")" 0 "start: … and every one is removed, so none can re-arm the Stage"
mkro $'- [[x]]' 'start: manual'
cp "$D/ro.md" "$D/ro.before"
ok "$(q "$(nxt)" "$su")" '[false,false]' "start: start: manual is no stamp"
cmp -s "$D/ro.md" "$D/ro.before"; ok "$?" 0 "start: … and its line is kept"
mkro $'- [[x]]' 'start: manual' 'start: unattended'
ok "$(q "$(nxt)" "$su")" '[false,true]' "start: the first start: line is the one read (manual), yet a later stamp is still removed"
ok "$(fm ro start)" "start: manual" "start: … and start: manual beside it stays"
mkro $'- [[x]]' 'start:'
ok "$(q "$(nxt)" "$su")" '[false,false]' "start: an empty start: is no stamp"
mkro $'- [[x]]' 'meta:' '  start: unattended'
cp "$D/ro.md" "$D/ro.before"
ok "$(q "$(nxt)" "$su")" '[false,false]' "start: an indented start: under another key is no stamp"
cmp -s "$D/ro.md" "$D/ro.before"; ok "$?" 0 "start: … and it is left alone"
mkro $'- [[x]]\n\nstart: unattended'
cp "$D/ro.md" "$D/ro.before"
ok "$(q "$(nxt)" "$su")" '[false,false]' "start: a body line is never read"
cmp -s "$D/ro.md" "$D/ro.before"; ok "$?" 0 "start: … and the body is unchanged"
mkro $'- [[x]]' 'started_unattended: 2026-10-18T21:00  # the Chorus Stage started its lead'
cp "$D/ro.md" "$D/ro.before"
ok "$(q "$(nxt)" "$su")" '[false,false]' "start: Chorus's started_unattended: record is no stamp"
cmp -s "$D/ro.md" "$D/ro.before"; ok "$?" 0 "start: … and next never touches it"
scen start-refused
mkro $'- [[x]]' 'incomplete: true' 'start: unattended'
mkt x open
nxt >/dev/null 2>"$D/err"; rc=$?
ok "$rc" 1 "start: an incomplete stamped rollout is refused (exit 1)"
has "$(cat "$D/err")" "ERROR:" "start: … with an ERROR line"
ok "$(fm ro start)" "start: unattended" "start: … and the stamp waits for the Stage"
mkro $'- [[x]]' 'parallel_ceiling: 0' 'start: unattended'
nxt >/dev/null 2>"$D/err"; rc=$?
ok "$rc" 1 "start: an invalid ceiling is refused (exit 1)"
ok "$(fm ro start)" "start: unattended" "start: … and the stamp stays"
scen start-paused
mkro $'- [[x]]' 'paused: 2026-10-01T09:00+00:00' 'start: unattended'
mkt x open
J=$(nxt)
ok "$(q "$J" "[d['halt']] + $su")" '["paused",true,true]' "start: a paused rollout's lead next halts paused and still clears the stamp"
ok "$(fm ro start)" "<none>" "start: … the stamp is gone"
ok "$(fm ro paused)" "paused: 2026-10-01T09:00+00:00" "start: … and paused: is kept"
# One call, two writes: a soft pause that drains (nothing live) is saved first, then the stamp's clear saves the same
# note again. Both must land.
scen start-drain
mkro $'- [[x]]' 'pause_requested: true' 'start: unattended'
mkt x open
J=$(nxt)
ok "$(q "$J" "[d['pausedNow'], d['halt']] + $su")" '[true,"paused",true,true]' "start: a drained soft pause and the stamp's clear land in one next"
ok "$(fm ro paused)" "paused: 2026-10-02T14:05+00:00" "start: … the paused: stamp is written"
ok "$(fm ro pause_requested)" "<none>" "start: … pause_requested: is removed"
ok "$(grep -c '^start:' "$D/ro.md")" 0 "start: … and no start: line is left"

# ── serial: a `shape: serial` note (ADR 0040) runs as Legs (execute legs.md, p24-3), so next refuses it, before its ceiling ──
# A hand-written serial note: no Project root, no parallel_ceiling, and a start: unattended stamp that must wait.
scen serial
printf -- '%s\n' '---' 'tags: [task, rollout]' 'status: open' 'protocol_version: 5' 'shape: serial' 'start: unattended' \
  'surfaces:' '  - "ext:cms"' '---' '' '## Queue' '' '| # | Task | Launch | Surfaces |' '|---|---|---|---|' \
  '| 1 | [[x\|x]] | `claude` from `~/repos/obsidian` | `ext:cms` |' > "$D/ro.md"
mkt x open
cp "$D/ro.md" "$D/ro.before"
for dry in "" --dry-run; do
  nxt $dry > "$D/out" 2> "$D/err"; rc=$?
  ok "$rc|$(cat "$D/out")" "1|" "serial: next ${dry:-(lead)} refuses a serial note: exit 1, no stdout"
  has "$(cat "$D/err")" "a serial rollout runs as Legs, never through next: /thread:execute [[ro]] runs its next Leg (execute legs.md)" \
    "serial: … naming why and the Leg route (${dry:-lead})"
  hasnt "$(cat "$D/err")" "parallel_ceiling is absent" "serial: … before its ceiling is read (${dry:-lead})"
  cmp -s "$D/ro.md" "$D/ro.before"; ok "$?" 0 "serial: … and the note is byte-identical, start: kept (${dry:-lead})"
done
scen serial-control
mkro $'- [[x]]' 'shape: parallel'
mkt x open
J=$(nxt --dry-run); rc=$?
ok "$rc|$(q "$J" 'd["start"]')" '0|["x"]' "serial control: shape: parallel with a Project root runs as today"

# ── a comment-only value reads as no value (_scalar; YAML reads `key:   # x` as null) ─────────────────────────
# Note.get strips the space before the comment, so `_scalar` once saw `# cleared` with no space to drop and read it
# as a value: a rollout whose paused: stamp was cleared to a comment read as paused, a task with `integrating:   # x`
# as integrating.
scen comment-only
mkro $'- [[x]]' 'paused:   # cleared by hand'
mkt x open
J=$(nxt --dry-run)
ok "$(q "$J" '[d["paused"], d["halt"], d["start"]]')" '[null,null,["x"]]' "comment-only: paused:   # cleared → not paused, x starts"
scen comment-only-integrating
mkro $'- [[x]]'
mkt x review 'pr: https://github.com/o/r/pull/1' 'integrating:   # none yet'
J=$(nxt --dry-run)
ok "$(q "$J" '[d["integrating"], d["awaitingIntegration"]]')" '[[],["x"]]' "comment-only: integrating:   # none yet → awaiting Integration, never integrating"
scen bare-pr
# A bare `#N` pr: is a value (the code builds a PR URL from it), never a comment: only `# …` or a lone `#` is one.
mkro $'- [[x]]'
mkt x review 'pr: #7' 'integrating: 2026-10-02T10:00+00:00'
ok "$(python3 - "$SCRIPT" "$D/x.md" <<'PY'
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
n = m.Note(Path(sys.argv[2]))
print(m._pr(n), m._holds_lane(n), repr(m._scalar("# optional")), repr(m._scalar("#")))
PY
)" "#7 True '' ''" "bare-pr: pr: #7 reads #7 and holds the lane; '# optional' and a lone # read as none"
scen comment-only-list
mkro $'- [[x]]'
mkt x open 'depends-on:' '  - # none yet'
ok "$(python3 - "$SCRIPT" "$D/x.md" <<'PY'
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.Note(Path(sys.argv[2])).get_list("depends-on"))
PY
)" "[]" "comment-only: get_list reads a block list whose only item is a comment as empty"

echo
if [ "$fail" -eq 0 ]; then echo "reconcile-rollout-queue: ALL PASS"; else echo "reconcile-rollout-queue: FAILED"; fi
exit "$fail"
