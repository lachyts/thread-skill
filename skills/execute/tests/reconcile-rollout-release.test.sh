#!/usr/bin/env bash
# The release step (ADR 0089): reconcile-rollout.py release, read mode and --run, over release-supervisor.py, and the
# live-gap reading, on fixture repos whose only remote is a local bare one. Nothing real is released.
#   R1  one run, recorded once, through the CLI as the ceremony runs it; a second --run prints it and launches nothing.
#   R2  no `release:`: absent, the note untouched, --run refused.
#   R3  a red: one task (its fields, the one re-run rule, nothing a gate sweep reads), never a second; its tree and an
#       ignored file kept until the task is done and a later release launches; a green's tree removed.
#   R4  what reaches the release: the KILL of --run (joined or settled later), a TERM to --run, to the supervisor, a
#       shutdown's order and its control, a TERM before the command starts, the deadline, a helper a command leaves.
#   R5  an undecided read launches whatever the last line is: none, `stopped`, a `stopped` outcome still on disk.
#   R6  a pause: nothing launched or written; a run in flight is still joined.
#   R7  exported git location variables never reach the bootstrap, the command, --run's own git or live-gap.
#   R8  the counts: `cut`, the third no-verdict run, `busy` (two rollouts on one origin, the eighth), a lock held past
#       every deadline, the bootstrap, the rest after a miss.
#   R9  `held`: a red completion verify, a chain not on origin; an undecided completion verify is exit 2.
#   R10 the wait for the sha's own push runs.
#   R11 in process: the sums, the values refused, the lines' grammar, a supervisor that will not start.
#   R12 a note that cannot be written: exit 1, nothing launched.
#   R13 live-gap; a repo the landing register lists is never read.
# Waits poll for a file or a pid's end (a 10 s liveness bound); retry ages come from seeded stamps and --now, never from a
# sleep. Temp repos and notes only; no vault, no network. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
SWEEP="$HERE/../../_shared/scripts/gated_inputs.py"
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'chmod -R u+w "$TMP" 2>/dev/null; rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="$TMP/events" THREAD_NOTE_LOCK_DIR="$TMP/note-locks" THREAD_GIT_ENV_DIR="$TMP/git-env"
export THREAD_VERIFY_SLOTS_DIR="$TMP/verify-slots" THREAD_COMPLETION_TREE_DIR="$TMP/trees"
export THREAD_HEAT_LEVEL=0   # no release reads the Mac's heat; pinned as every suite beside `next` or `--run` is
export HOME="$TMP/home"; mkdir -p "$HOME"
NOW=2026-10-24T09:00:00Z
RO_S=ro-rollout-2026-10-24
g() { git -c user.email=t@t -c user.name=t -c init.defaultBranch=master -c commit.gpgsign=false "$@"; }

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }
hasnt() { case "$1" in *"$2"*) echo "FAIL - $3: unexpected [$2] in [$1]"; fail=1;; *) echo "ok   - $3";; esac; }

# quick.py [NAME=seconds…] -- <argv…> — the CLI with its polls shortened (and any module constant given), never its rules
cat > "$TMP/quick.py" <<'PY'
import importlib.util, os, sys
script, *rest = sys.argv[1:]
spec = importlib.util.spec_from_file_location("rr", script); rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
i = rest.index("--")
for kv in ["RELEASE_POLL=0.05", "RELEASE_GH_POLL=0.05", *rest[:i]]:
    k, v = kv.split("="); setattr(rr, k, type(getattr(rr, k))(v))
if os.environ.get("ON_JOIN"):   # a file made once this --run has found the release in flight and joined it
    join = rr._ReleaseCall.join
    rr._ReleaseCall.join = lambda *a, **k: (open(os.environ["ON_JOIN"], "w").close(), join(*a, **k))[1]
sys.argv = [script, *rest[i + 1:]]
sys.exit(rr.main())
PY

D=""; RO=""; SHA=""; SERIAL=""; URL=""
# scen <name> <the release command's script body | -> [extra frontmatter line…] — a repo whose origin/master is merged
# main (its configured url $URL when set, served by the same local bare repo) and its rollout note, `shape: serial` under
# SERIAL=1. The command counts each of its starts in $D/count.
scen() {
  D="$TMP/$1"; mkdir -p "$D/tasks"; RO="$D/tasks/$RO_S.md"; export THREAD_EVENTS_DIR="$D/events"
  g init -q --bare "$D/origin.git"; g init -q "$D/repo"
  echo a > "$D/repo/a.txt"; echo kept > "$D/repo/.gitignore"; g -C "$D/repo" add -A; g -C "$D/repo" commit -q -m init
  g -C "$D/repo" remote add origin "${URL:-$D/origin.git}"
  [ -z "$URL" ] || g -C "$D/repo" config "url.$D/origin.git.insteadOf" "$URL"
  g -C "$D/repo" push -q origin master; g -C "$D/origin.git" symbolic-ref HEAD refs/heads/master
  SHA=$(git -C "$D/repo" rev-parse master)
  local name="$1" body="${2:--}"; shift; [ $# -gt 0 ] && shift
  printf 'echo x >> %s/count\n%s\n' "$D" "$body" > "$D/cmd.sh"
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprojects:\n  - "[[Demo]]"\nprotocol_version: 5\nverifier: "true"\n'
    [ "$body" = "-" ] || printf 'release: "bash %s/cmd.sh"\n' "$D"
    for l in "$@"; do printf '%s\n' "$l"; done
    [ -z "$SERIAL" ] || printf 'shape: serial\nsurfaces:\n  - "repo:%s"\n' "$D/repo"
    printf -- '---\n\n## Notes\n\nProject root: `%s`\n\n## Queue\n\n- [[a]]\n' "$D/repo"; } > "$RO"
  echo "== $name"
}
argv() { printf '%s\n' release --rollout "$RO" --tasks-dir "$D/tasks" --gh-bin "$TMP/gh" --now "$NOW"; }
rel() { python3 "$TMP/quick.py" "$SCRIPT" ${PATCH:-} -- $(argv) "$@" > "$D/out" 2> "$D/err"; rc=$?
        out=$(cat "$D/out"); err=$(cat "$D/err"); }
# bg — a --run in the background, its pid in $bp, its output in a file of its own; ended() waits for it: $rc, $out
bg() { bo="$D/bg.$((++bgs))"; python3 "$TMP/quick.py" "$SCRIPT" -- $(argv) --run > "$bo" 2>&1 & bp=$!; }
bgs=0
ended() { wait "$bp"; rc=$?; out=$(cat "$bo"); }
# js <key>… — the keys' values from the JSON line, joined with |
js() { python3 -c 'import json,sys; d=json.loads(sys.argv[1] or "{}"); print("|".join("null" if d.get(k) is None else str(d.get(k)) for k in sys.argv[2:]))' "$out" "$@"; }
count() { cat "$D/count" 2>/dev/null | wc -l | tr -d ' '; }
lines() { grep -cE -e "$1" "$RO" || true; }
tasks() { ls "$D/tasks" | grep -cv '^ro-rollout' || true; }
red() { printf '%s/tasks/release-red-%s.md' "$D" "$RO_S"; }
tree() { printf '%s/trees/release-%s-%s' "$TMP" "$RO_S" "$1"; }
run_file() { printf '%s/repo/.git/thread/release-%s-%s' "$D" "$RO_S" "$1"; }
events() { cat "$THREAD_EVENTS_DIR/$RO_S.jsonl" 2>/dev/null | python3 -c '
import json, sys
print(",".join("%s/%s" % (d["result"], d.get("run")) for d in map(json.loads, sys.stdin) if d["kind"] == "release"))'; }
# seed <text after the stamp>… — hand-written log lines at 08:00, as earlier calls left them; `%s` is the sha
seed() {
  python3 - "$RO" "$SHA" "${AT:-2026-10-24T08:00+00:00}" "$@" <<'PY'
import sys
ro, sha, at, *rows = sys.argv[1:]
t = open(ro).read()
if "## Release log" not in t:
    t = t.rstrip("\n") + "\n\n## Release log\n\n"
open(ro, "w").write(t + "".join(f"- {at} {r.replace('%s', sha)}\n" for r in rows))
PY
}
fm() { python3 - "$RO" "$1" <<'PY'
import sys
t = open(sys.argv[1]).read(); open(sys.argv[1], "w").write(t.replace("status: open\n", "status: open\n" + sys.argv[2] + "\n", 1))
PY
}
# until_ <test expression> — up to 10 s for it to hold
until_() { for _ in $(seq 1 200); do eval "$1" 2>/dev/null && return 0; sleep 0.05; done; echo "FAIL - never: $1"; fail=1; return 1; }
spid() { python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["pid"])' "$(run_file "${1:-1}").holder.json"; }
free() { python3 -c '
import fcntl, sys
for p in sys.argv[1:]:
    fcntl.flock(open(p, "a"), fcntl.LOCK_EX | fcntl.LOCK_NB)' "$@" 2>/dev/null && echo free || echo held; }
WAITS='touch "$(dirname "$0")/up"; i=0; while [ ! -f "$(dirname "$0")/go" ] && [ $i -lt 600 ]; do sleep 0.05; i=$((i + 1)); done'

# ── R1 ────────────────────────────────────────────────────────────────────────────────────────────────────────
scen r1 'echo building; echo "live: v1"; echo; echo noise >&2; git rev-parse HEAD > "$(dirname "$0")/saw"'
echo b > "$D/repo/b.txt"; g -C "$D/repo" add -A; g -C "$D/repo" commit -q -m "not merged"
python3 "$SCRIPT" release --rollout "$RO" --tasks-dir "$D/tasks" --run > "$D/out" 2> "$D/err"; rc=$?; out=$(cat "$D/out")
ok "$rc|$(js ran result run rc said)|$(count)" "0|True|green|1|0|live: v1|1" "R1: --run runs the declared command once: green, its last non-empty stdout line said, never stderr's"
ok "$(lines ' run 1 started at ')|$(lines " run 1 at $SHA rc 0 -> green: .*; said: live: v1 \(log ")|$(events)" "1|1|green/1" "R1: … one started line, one end line, one release record"
ok "$(cat "$D/saw")" "$SHA" "R1: … in a tree at origin's merged tip, never the shared checkout's HEAD"
ok "$(git -C "$D/repo" worktree list | wc -l | tr -d ' ')|$(tasks)" "1|0" "R1: … its tree removed, no task"
before=$(cksum < "$RO")
rel --run; ok "$rc|$(js ran result decided)|$(count)|$(cksum < "$RO")" "0|False|green|True|1|$before" "R1: a second --run prints the decided result and launches nothing"
rel; ok "$(js state summary)" "green|Release: green at ${SHA:0:12} (\`bash $D/cmd.sh\`): live: v1" "R1: the read is decided, with the Completion log's line"

# ── R2 ────────────────────────────────────────────────────────────────────────────────────────────────────────
scen r2 -
before=$(cksum < "$RO")
rel; ok "$rc|$out" '0|{"command": null, "state": "absent"}' "R2: no release: → absent"
rel --run; ok "$rc|$(cksum < "$RO")|$(events)" "2|$before|" "R2: … --run refuses (2), the note byte-identical"

# ── R3 ────────────────────────────────────────────────────────────────────────────────────────────────────────
scen r3 'echo evidence > kept; echo "ROLLED BACK to v0 | \`x\` [[y]]"; exit 3'
rel --run; ok "$rc|$(js result rc followup)|$(count)" "0|red|3|release-red-$RO_S|1" "R3: a command that exits 3 → red at once, exit 0"
ok "$(lines "rc 3 -> red: .*; fix task \[\[release-red-$RO_S\]\] \(log .*; tree $(tree 1)\)")|$(cat "$(tree 1)/kept")" "1|evidence" "R3: … its tree kept, an ignored file readable at the path the line names"
body=$(cat "$(red)")
for want in "priority: high" '  - "[[Demo]]"' "release_red_of: \"[[$RO_S]]\"" "\`$SHA\` (rc 3)" "- Its report line: \`ROLLED BACK to v0 / 'x' [y]\`" \
            "$(run_file 1).log" "worktree remove --force $(tree 1)"; do has "$body" "$want" "R3: the fix task holds [$want]"; done
RULE="Who runs the release again: never this task. Worked in a rollout, fix and merge only: that rollout's own completion runs the command next. Worked by hand, the session runs \`bash $D/cmd.sh\` from the repo once the fix is on \`master\`, or straight away when the report line asks only for a look or another run. The repo's \`Release:\` line is its authority. A run first settles what this one left."
ok "$(grep -cF "$RULE" "$(red)")|$(grep -v 'Who runs the release again' "$(red)" | grep -ciE '(re-?run|run (it|the command|the release)|do not run|never run)')" "1|0" "R3: … who runs it again, once, and no other sentence says to run it or not"
ok "$(python3 "$SWEEP" sweep "$(red)" | python3 -c 'import json, sys; d = json.load(sys.stdin); print(d["spend"] + d["credential"] + d["irreversible"])')" "[]" "R3: … and a gate sweep of it finds nothing"
rel; ok "$(js state followup)" "red|release-red-$RO_S" "R3: the read is red with its task"
has "$(js summary)" "Release: RED at ${SHA:0:12} (rc 3, run 1): ROLLED BACK to v0" "R3: … its summary led by the command's own words"
# the same repo's next releases, by other rollouts: the tree goes only once the red's task is done
other() { python3 - "$RO" "$D/tasks/$1.md" <<'PY'
import sys
t = open(sys.argv[1]).read(); open(sys.argv[2], "w").write(t[:t.index("## Release log")])
PY
  printf 'exit %s\n' "$2" > "$D/cmd.sh"; local keep="$RO"; RO="$D/tasks/$1.md"; rel --run; RO="$keep"; }
other ro-rollout-2026-10-25 0; ok "$(js result)|$(test -d "$(tree 1)" && echo kept)" "green|kept" "R3: a later release leaves an open red's tree"
python3 -c 'import sys; t = open(sys.argv[1]).read(); open(sys.argv[1], "w").write(t.replace("status: open", "status: done", 1))' "$(red)"
mkdir "$D/tasks/Archive"; mv "$(red)" "$D/tasks/Archive/"
other ro-rollout-2026-10-26 0; ok "$(js result)|$(test -d "$(tree 1)" && echo kept)" "green|" "R3: … and removes it once its task is done"
# a red whose task is already filed (here in the Archive) files no second one
python3 - "$RO" <<'PY'
import sys
t = open(sys.argv[1]).read(); open(sys.argv[1], "w").write(t[:t.index("## Release log")])
PY
printf 'exit 4\n' > "$D/cmd.sh"; rel --run
ok "$(js result followup)|$(test -e "$(red)" && echo second)" "red|release-red-$RO_S|" "R3: a second red never files a second task, the first in the Archive included"

# ── R4 ────────────────────────────────────────────────────────────────────────────────────────────────────────
scen r4a "$WAITS; echo out"
bg; until_ '[ -f "$D/up" ]'; kill -KILL "$bp"; ended; sp=$(spid)
rel; ok "$(js state pid run)" "in-flight|$sp|1" "R4: --run killed outright: its release is still in flight, its supervisor's pid printed"
touch "$D/go"; until_ '! kill -0 $sp'
rel; ok "$(js state)" "run" "R4: … ended with no line yet: run"
rel --run; ok "$rc|$(js ran result)|$(lines ' rc 0 -> green: .*said: out ')|$(count)|$(events)" "0|False|settled|1|1|green/1" "R4: … the next --run records it and launches nothing"
ok "$(ls "$D/repo/.git/thread" | grep -c json)" "0" "R4: … its holder and outcome files gone"

scen r4b "touch $TMP/r4b/up; sleep 300" 'release_timeout: 1'
bg; until_ '[ -f "$D/up" ]'; cp=$(pgrep -P "$(spid)"); kill -KILL "$bp"; ended; sp=$(spid); until_ '! kill -0 $sp'
ok "$(kill -0 -- "-$cp" 2>/dev/null && echo live)|$(free "$D/repo/.git/thread/release-$RO_S.lock" "$TMP"/note-locks/release-*.lock)" "|free" "R4: past its bound with nobody watching: the command's group stopped, both locks free"
rel --run; ok "$(js result)|$(lines 'rc absent -> red: it ran past its 1 s bound and was stopped: the release may be half made; fix task')|$(grep -cF 'the release may be half made' "$(red)")|$(grep -c 'Who runs the release again' "$(red)")" "settled|1|1|1" "R4: … recorded red, its task saying it may be half made, the rule unchanged"

scen r4c "$WAITS"
bg; until_ '[ -f "$D/up" ]'; kill -TERM "$bp"; ended
ok "$rc|$(js result)" "143|null" "R4: TERM to --run → 143, no line of its own"
fm 'paused: 2026-10-24T08:30+00:00'
ON_JOIN="$D/go" rel --run; ok "$rc|$(js result)|$(count)|$(lines ' -> ')" "0|green|1|1" "R4: … the release went on, and a later --run joins it under a pause and records its end"

scen r4d "$WAITS"
bg; until_ '[ -f "$D/up" ]'; cp=$(pgrep -P "$(spid)"); kill -TERM "$(spid)"; ended
ok "$rc|$(js result)|$(tasks)|$(kill -0 -- "-$cp" 2>/dev/null && echo live)|$(test -d "$(tree 1)" && echo tree)" "0|stopped|0||" "R4: TERM to the supervisor → stopped: the command's group ended, no task, no tree"

scen r4e "$WAITS"
bg; until_ '[ -f "$D/up" ]'; sp=$(spid); cp=$(pgrep -P "$sp"); kill -TERM -- "-$cp"
until_ '! kill -0 "$cp"'; kill -TERM "$sp"; ended   # a zombie's pid still answers, so it is gone once the supervisor read its exit
ok "$(js result)|$(tasks)" "stopped|0" "R4: a shutdown's order, the command TERMed just before its supervisor → stopped"
scen r4f "$WAITS"
bg; until_ '[ -f "$D/up" ]'; kill -TERM -- "-$(pgrep -P "$(spid)")"; ended
ok "$(js result rc)|$(tasks)" "red|-15|1" "R4: control: the command TERMed alone → its rc stands, red"

scen r4h 'echo out' 'env_bootstrap: "kill -TERM $PPID"'
rel --run; log="$(run_file 1).log"
ok "$(js result)|$(grep -c '^== bootstrap: ' "$log")|$(grep -c '^== release: ' "$log")|$(tasks)" "stopped|1|0|0" "R4: TERM to the supervisor as the bootstrap ends → stopped, the command never started"

scen r4g "python3 -c 'import subprocess as s; print(s.Popen([\"sleep\", \"300\"], start_new_session=True, stdin=s.DEVNULL, stdout=s.DEVNULL, stderr=s.DEVNULL).pid)'"
rel --run; hp=$(js said)
ok "$(js result)|$(kill -0 "$hp" && echo live)|$(free "$D/repo/.git/thread/release-$RO_S.lock" "$TMP"/note-locks/release-*.lock)" "green|live|free" "R4: a helper the command left in its own session holds neither lock"
kill "$hp" 2>/dev/null

# ── R5 ────────────────────────────────────────────────────────────────────────────────────────────────────────
scen r5 'exit 0'
seed 'run 1 started at %s (log /x)' 'run 1 at %s rc absent -> stopped: by hand (log /x)'
rel; ok "$(js state)" "run" "R5: a last line of stopped reads run"
AT=2026-10-24T09:00+00:00 seed 'run 2 started at %s (log /x)'
mkdir -p "$D/repo/.git/thread"; printf '{"v": 1, "run": 2, "sha": "%s", "ended": "signal", "signal": 15, "rc": null, "step": "command", "startedAt": "2026-10-24T08:40:00Z", "endedAt": "2026-10-24T08:50:00Z"}' "$SHA" > "$(run_file 2).outcome.json"
rel --run; ok "$rc|$(js result)|$(lines 'run 2 at .* -> stopped: ')|$(count)" "0|settled|1|0" "R5: a stopped outcome found after a restart is recorded, printed settled, nothing launched"
ok "$(python3 -c 'import json, sys; d = json.loads(open(sys.argv[1]).read().strip().split("\n")[-1]); print(d["startedAt"], d["ts"][:19])' "$THREAD_EVENTS_DIR/$RO_S.jsonl")" "2026-10-24T08:40:00Z 2026-10-24T08:50:00" "R5: … its record spans the run's own time, never the hours nobody watched"
rel --run; ok "$(js result run)|$(count)" "green|3|1" "R5: … and the next --run launches at once, with no rest after a stopped"

# ── R6 ────────────────────────────────────────────────────────────────────────────────────────────────────────
for key in 'paused: 2026-10-24T08:30+00:00' 'pause_requested: true'; do
  scen "r6${key%%:*}" 'exit 0'; fm "$key"; before=$(cksum < "$RO")
  rel --run; ok "$rc|$(js result)|$(count)|$(cksum < "$RO")" "0|paused|0|$before" "R6: ${key%%:*} → paused, nothing launched, the note byte-identical"
done

# ── R7 ────────────────────────────────────────────────────────────────────────────────────────────────────────
where='git rev-parse --show-toplevel; git rev-parse --path-format=absolute --git-common-dir'
URL=https://github.com/O/R.git scen r7 "$where" "env_bootstrap: \"cd . && $where\""
cat > "$TMP/gh" <<'SH'
#!/usr/bin/env bash
# `gh api <endpoint>`: each read is logged; its reply is $GH/<n>.json by its turn, else $GH/<kind>.json, else no answer
echo "$2" >> "$GH/asked"
case "$2" in *head_sha=*) k=settle;; *actions/runs*) k=runs;; *pulls*) k=pulls;; esac
echo x >> "$GH/$k.n"; n=$(wc -l < "$GH/$k.n" | tr -d ' ')
for f in "$GH/$k.$n.json" "$GH/$k.json"; do [ -f "$f" ] && exec cat "$f"; done
echo "gh: no network" >&2; exit 1
SH
chmod +x "$TMP/gh"; export GH="$D"
g init -q --bare "$D/x-origin.git"; g init -q "$D/x"; g -C "$D/x" commit -q --allow-empty -m x
g -C "$D/x" remote add origin "$D/x-origin.git"; g -C "$D/x" push -q origin master
state() { (unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE; cksum < "$D/x/.git/config"; git -C "$D/x" for-each-ref; git -C "$D/x" worktree list; ls "$D/x/.git"); }
before=$(state)
export GIT_DIR="$D/x/.git" GIT_WORK_TREE="$D/x" GIT_INDEX_FILE="$D/x/.git/index" THREAD_VERIFY_BASE=abc
rel --run; saw="$(sed -n 's/^\(\/.*\)/\1/p' "$(run_file 1).log") $(cat "$(run_file 1).stdout")"
python3 "$SCRIPT" live-gap --rollout "$RO" --tasks-dir "$D/tasks" --gh-bin "$TMP/gh" > "$D/lg" 2>&1
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE THREAD_VERIFY_BASE
ok "$(js result)" "green" "R7: a caller's exported GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE"
ok "$(echo $saw)" "$(tree 1) $D/repo/.git $(tree 1) $D/repo/.git" "R7: … the bootstrap and the command both stand in the release tree of the fixture's repo"
ok "$(state)" "$before" "R7: … the exported repo's refs, config, worktrees and files unchanged"
has "$(cat "$D/lg")" "Live gap: o/r:" "R7: … and live-gap reads the fixture's origin"

# ── R8 ────────────────────────────────────────────────────────────────────────────────────────────────────────
scen r8a 'exit 0'
seed 'run 1 started at %s (log /x)'
rel --run; ok "$(js result)|$(lines 'run 1 at .* rc absent -> cut: ')|$(count)" "settled|1|0" "R8: a started line with no outcome and a free lock → cut, nothing launched"
PATCH=RELEASE_REST=0 rel --run; ok "$(js result run)" "green|2" "R8: … and the release launches again"
scen r8b 'exit 0'
seed 'not launched -> unrun: x' 'not launched -> stopped: never a line' 'not launched -> settling: x' 'run 1 started at %s (log /x)' 'run 1 at %s rc absent -> cut: x (log /x)' 'run 2 started at %s (log /x)'
rel --run; ok "$(js result)|$(lines 'run 2 at .* -> red: no verdict in three runs \(the last: ')|$(count)|$(tasks)" "settled|1|0|1" "R8: the third unrun or cut is a red with its task, a settling line uncounted"
rel --run; ok "$(js result)|$(count)" "red|0" "R8: … decided: nothing launches"

scen r8c "$WAITS"
AT=2026-10-24T08:59+00:00; seed 'run 1 started at %s (log /x)'; unset AT; mkdir -p "$D/repo/.git/thread"
python3 -c '
import fcntl, sys, time
fh = open(sys.argv[1], "a"); fcntl.flock(fh, fcntl.LOCK_EX); open(sys.argv[2], "w").close(); time.sleep(300)' "$D/repo/.git/thread/release-$RO_S.lock" "$D/held" &
hp=$!; until_ '[ -f "$D/held" ]'
rel --run --cap 201; ok "$rc|$(js result)|$(lines 'not launched -> red: run 1 is in flight past its deadline \(pid unknown\)')|$(tasks)" "0|red|1|1" "R8: a lock held past every deadline → one red naming the process, one task"
rel --run --cap 201; ok "$(js result)|$(lines ' -> ')|$(tasks)" "red|1|1" "R8: … recorded once"
kill "$hp"; wait "$hp" 2>/dev/null

scen r8d "$WAITS" 'release_timeout: 100'
cp "$RO" "$D/tasks/b-rollout-2026-10-24.md"
bg; until_ '[ -f "$D/up" ]'; a=$bp; A="$RO"; RO="$D/tasks/b-rollout-2026-10-24.md"
rel; ok "$(js state)" "run" "R8: while A's release holds the origin, B's read is run, never in-flight"
rel --run --cap 400; ok "$(js result)|$(lines 'not launched -> busy: .* held by ro-rollout-2026-10-24 \(pid [0-9]+, since ')|$(count)" "busy|1|1" "R8: … B's --run, at its launch-by, is busy naming A; nothing launched"
PATCH=RELEASE_BUSY_MAX=2 rel --run --cap 400
ok "$(js result)|$(lines '-> red: nothing launched in 2 calls in a row: ')" "red|1" "R8: … the last allowed busy on one holder is a red"
python3 - "$RO" <<'PY'
import sys
t = open(sys.argv[1]).read(); open(sys.argv[1], "w").write(t[:t.index("## Release log")])
PY
bg; touch "$D/go"; ended
ok "$(js result)|$(count)" "green|2" "R8: … and once A is done, B's --run launches"
wait "$a"; ok "$(grep -c ' -> green' "$A")" "1" "R8: … A's own recorded too"

scen r8e 'exit 0' 'env_bootstrap: "exit 7"'
rel --run; ok "$(js result)|$(lines 'rc 7 -> unrun: the env_bootstrap failed')|$(count)|$(tasks)" "unrun|1|0|0" "R8: a failed bootstrap → unrun, the command never run, no task"
scen r8f 'exit 0' 'env_bootstrap: "sleep 300"' 'release_timeout: 1'
rel --run; ok "$(js result)|$(lines 'rc absent -> unrun: the env_bootstrap took the whole 1 s bound')|$(count)" "unrun|1|0" "R8: the bootstrap's time is the release's: the bound reached in it → unrun"
scen r8g 'exit 0'
AT=2026-10-24T08:55+00:00; seed 'not launched -> unrun: x'; unset AT; before=$(cksum < "$RO")
python3 - "$SCRIPT" $(argv) --run > "$D/out" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
slept = []
rr._release_pause = lambda s, stopped: slept.append(round(s))
sys.argv = sys.argv[1:]; rr.main(); print(slept)
PY
out=$(head -1 "$D/out"); ok "$(js result)|$(tail -1 "$D/out")|$(count)|$(cksum < "$RO")" "rested|[300]|0|$before" "R8: a call 300 s after an unrun rests the other 300 s, launches and writes nothing"
NOW=2026-10-24T09:05:00Z; rel --run; NOW=2026-10-24T09:00:00Z; ok "$(js result)|$(count)" "green|1" "R8: … and 600 s after it, launches"

# ── R9 ────────────────────────────────────────────────────────────────────────────────────────────────────────
scen r9a 'exit 0' 'completion_verifier: "make all"'
before=$(cksum < "$RO")
rel; a=$rc; rel --run; ok "$a|$rc|$(cksum < "$RO")|$(count)" "2|2|$before|0" "R9: a completion verify declared and undecided → exit 2 from both, nothing written"
printf '\n## Completion verify log\n\n- 2026-10-24T08:00+00:00 attempt 2 at %s rc 1 -> red: x (run r; log -)\n' "$SHA" >> "$RO"
printf -- '---\nstatus: open\n---\n\n# Fix it\n\n## Notes\n\nRed.\n\n**Verify:** green.\n' > "$D/tasks/completion-red-$RO_S.md"
rel --run; ok "$rc|$(js result)|$(count)|$(tasks)|$(lines 'not launched -> held: the completion verify is red')" "0|held|0|1|1" "R9: a red completion verify holds the release, filing no task of its own"
rel --run; RULE="- The release of [[$RO_S]] is held on this red. Who runs the release again: never this task."
ok "$(grep -cF -- "$RULE" "$D/tasks/completion-red-$RO_S.md")|$(tail -1 "$D/tasks/completion-red-$RO_S.md" | cut -c1-26)" "1|- The release of [[ro-roll" "R9: … the open completion-red task gains the rule, once"
rel; hasnt "$(js summary)" "Who runs the release again" "R9: … so the summary line does not repeat it"
rm "$D/tasks/completion-red-$RO_S.md"; rel; has "$(js summary)" "Release: held, not launched: the completion verify is red. Who runs the release again" "R9: … and carries it when no open task does"
if [ "$(id -u)" -eq 0 ]; then echo "ok   - R9: (root ignores a read-only task: skipped)"; else
  scen r9c 'exit 0' 'completion_verifier: "make all"'; t="$D/tasks/completion-red-$RO_S.md"
  printf '\n## Completion verify log\n\n- 2026-10-24T08:00+00:00 attempt 2 at %s rc 1 -> red: x (run r; log -)\n' "$SHA" >> "$RO"
  printf -- '---\nstatus: open\n---\n\n# Fix it\n\n## Notes\n\nRed.\n' > "$t"; chmod 444 "$t"
  rel --run; has "$(js result)|$err" "held|release: WARN $t not updated" "R9: an open completion-red task that will not save leaves the release held, and says so"
  rel; has "$(js summary)" "the completion verify is red. Who runs the release again" "R9: … and the summary line carries the rule"
fi

SERIAL=1 scen r9b 'exit 0'
echo b > "$D/repo/b.txt"; g -C "$D/repo" add -A; g -C "$D/repo" commit -q -m "feat: a" -m "Task: [[a]]"; HEAD_=$(git -C "$D/repo" rev-parse HEAD)
printf -- '---\nstatus: done\nrollout: "[[%s]]"\nleg_base: ["%s@%s"]\nleg_head: ["%s@%s"]\n---\n\nDo a.\n' "$RO_S" "$D/repo" "$SHA" "$D/repo" "$HEAD_" > "$D/tasks/a.md"
cp "$RO" "$D/note"; rel --run
ok "$(js result why)|$(count)" "held|origin/master (${SHA:0:12}) does not hold the chain's commits: [[a]]'s leg_head ${HEAD_:0:12} is not in it|0" "R9: a chain whose commits are not on origin is held, named by origin's branch and never HEAD"
cp "$D/note" "$RO"; g -C "$D/repo" push -q origin master; rel --run; ok "$(js result sha)" "green|$HEAD_" "R9: … landed, it releases origin's tip"

# ── R10 ───────────────────────────────────────────────────────────────────────────────────────────────────────
runs() { python3 -c '
import json, sys
print(json.dumps({"workflow_runs": [dict(zip(("id", "workflow_id", "name", "status", "conclusion", "created_at", "run_number", "head_sha", "html_url"),
      (i, wf, wf, st, c or None, at, i, "f" * 40, f"https://x/{i}"))) for i, (wf, st, c, at) in enumerate((a.split(",") for a in sys.argv[1:]), 1)]}))' "$@"; }
T=2026-10-24T08:00:00Z
URL=https://github.com/O/R.git
settle() { scen "$1" 'exit 0' 'release_timeout: 100'; export GH="$D"; }
settle r10a; runs "ci,in_progress,,$T" > "$D/settle.1.json"; runs "ci,completed,failure,$T" "gate,waiting,,$T" > "$D/settle.json"
rel --run; ok "$(js result)|$(cat "$D/settle.n" | wc -l | tr -d ' ')|$(count)" "green|2|1" "R10: a push run still going on the sha is waited for; a waiting one is not"
has "$(cat "$D/asked")" "repos/o/r/actions/runs?head_sha=$SHA&event=push" "R10: … read for that sha alone"
settle r10b; runs "ci,in_progress,,$T" > "$D/settle.json"
rel --run --cap 401; ok "$(js result)|$(lines 'not launched -> settling: 1 push run\(s\) still going on')|$(count)" "settling|1|0" "R10: one that outlasts the launch-by → settling, nothing launched"
seed 'not launched -> settling: 2' 'not launched -> settling: 3' 'not launched -> settling: 4' 'not launched -> settling: 5'
rel --run --cap 401; ok "$(js result)|$(count)" "green|1" "R10: … after five such lines the next call launches"
settle r10c; rel --run; ok "$(js result)|$(count)" "green|1" "R10: gh unreadable → not waited for"
has "$err" "WARN the push runs on ${SHA:0:12} are unread" "R10: … and said"
URL=""

# ── R11 ───────────────────────────────────────────────────────────────────────────────────────────────────────
scen r11 'exit 0'
python3 - "$SCRIPT" "$RO" "$TMP" <<'PY'; [ $? -eq 0 ] || fail=1
import importlib.util, pathlib, sys
script, ro, tmp = sys.argv[1:]
spec = importlib.util.spec_from_file_location("rr", script); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
bad = 0
def ok(got, want, what):
    global bad
    good = got == want; bad |= not good
    print(f"ok   - {what}" if good else f"FAIL - {what}: expected [{want}] got [{got}]")
text = open(ro).read()
def note(*fm, log=()):
    t = text.replace("status: open\n", "status: open\n" + "".join(x + "\n" for x in fm), 1)
    return rr.Note(pathlib.Path(ro), t + ("\n## Release log\n\n" + "\n".join("- 2026-10-24T08:00+00:00 " + x for x in log) + "\n" if log else ""))
def config(*fm):
    try:
        return rr._release_config(note(*fm))[2]
    except rr.CompletionValueError as e:
        return "refused " + str(e).split(":")[0].split(" ")[0]
ok([config(*x) for x in ([], ["release_timeout:"], ["release_timeout: # s"], ["release_timeout: 90"], ["release_timeout: '6000'"])],
   [6000, 6000, 6000, 90, 6000], "R11: release_timeout, absent, empty, a comment, a value, the most")
ok([config(x) for x in ("release_timeout: 0", "release_timeout: 6001", "release_timeout: soon", "env_bootstrap: [a]")],
   ["refused release_timeout"] * 3 + ["refused env_bootstrap"], "R11: … and what it refuses")
cap, most, grace = rr.HARNESS_MAX_S, rr.MAX_RELEASE_TIMEOUT, 10
launch_by = cap - rr.RELEASE_LAUNCH_MARGIN - most
ok((launch_by, launch_by + most + grace < cap - rr.RELEASE_JOIN_MARGIN < cap, (rr.RELEASE_BUSY_MAX - 1) * launch_by + launch_by >= launch_by + most),
   (900, True, True), "R11: at the default bound a run ends inside a joiner's wait, and that inside the cap")
ok(len({rr._release_origin_lock(u) for u in ("git@github.com:O/R.git", "https://github.com/o/r", "ssh://git@github.com/O/R")}), 1,
   "R11: one GitHub origin has one lock, whatever its url's form")
who = "busy: this repo's release is held by a (pid %d, since 1)"
busy = lambda *log: rr._release_state(note(log=["not launched -> " + x for x in log])).busy[1]
ok([busy(who % 1, who % 2), busy(who % 1, who.replace("since 1", "since 2") % 1), busy(who % 1, "unrun: x", who % 1), busy(who % 1, "unrun: x")],
   [2, 1, 1, 0], "R11: busy counts the tail's lines on one holder, its pid aside; a new holder or another line restarts it")
s = "a" * 40
d = rr._release_lines(note(log=[f"run 2 at {s} rc 1 -> red: the why (with) words; said: v1 (log of it); fix task [[t]] (log /a b/x (log y).log; tree /t)"]))[0]
ok([d[k] for k in ("n", "rc", "result", "why", "said", "followup", "log", "tree")],
   [2, "1", "red", "the why (with) words", "v1 (log of it)", "t", "/a b/x (log y).log", "/t"],
   "R11: an end line reads back as it was written")
sys.exit(bad)
PY
python3 - "$SCRIPT" $(argv) --run > "$D/out" <<'PY'
import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
rr.RELEASE_SUPERVISOR_PY = pathlib.Path(sys.argv[1]).with_name("no-such-supervisor.py")
sys.argv = sys.argv[1:]; sys.exit(rr.main())
PY
out=$(cat "$D/out"); ok "$(js result)|$(lines 'run 1 at .* -> unrun: its supervisor would not start: ')|$(count)|$(test -d "$(tree 1)" && echo tree)" "unrun|1|0|" "R11: a supervisor that will not start → the started run is unrun, its tree gone"
scen r11b - 'release: "a" b'
python3 "$SCRIPT" verify-timeout --rollout "$RO" > /dev/null 2> "$D/err"; rc=$?
ok "$rc|$(grep -c '^ERROR: release: ' "$D/err")" "2|1" "R11: verify-timeout, run at every entry, refuses a release value the reader cannot represent"
rel; ok "$(js state)" "run" "R11: … the read asks for --run"
rel --run; ok "$rc|$(js result)|$(tasks)" "0|red|1" "R11: … which records it as a red with its task"
has "$(cat "$(red)")" "the session runs the repo's release command from the repo once the fix is on the default branch" "R11: … the rule naming no command it could not read"

# ── R12 ───────────────────────────────────────────────────────────────────────────────────────────────────────
if [ "$(id -u)" -eq 0 ]; then echo "ok   - R12: (root ignores a read-only note: skipped)"; else
  scen r12 'exit 0'; chmod 444 "$RO"
  rel --run; ok "$rc|$(count)|$(test -d "$(tree 1)" && echo tree)|$(events)" "1|0||" "R12: a started line that cannot be saved → exit 1, nothing launched, no tree"
  chmod 644 "$RO"; printf 'exit 5\n' > "$D/cmd.sh"; chmod 555 "$D/tasks"; rel --run; chmod 755 "$D/tasks"
  ok "$rc" "1" "R12: … the same with a folder that takes no save"
fi

# ── R13 ───────────────────────────────────────────────────────────────────────────────────────────────────────
lg() { python3 "$TMP/quick.py" "$SCRIPT" -- live-gap --rollout "$RO" --tasks-dir "$D/tasks" --gh-bin "$TMP/gh" --now "$NOW" "$@" > "$D/lg" 2>&1; rc=$?; }
scen r13a -; lg; ok "$rc|$(cat "$D/lg")" "0|Live gap: not read (no checkout with a GitHub origin)" "R13: no GitHub origin → not read, exit 0, release: or not"
URL=https://github.com/O/R.git scen r13b -; export GH="$D"; URL=""
printf -- '---\nstatus: done\nrollout: "[[%s]]"\nstarted: 2026-10-24T07:00:00Z\n---\n' "$RO_S" > "$D/tasks/a.md"
printf -- '---\nstatus: done\nrollout: "[[%s]]"\nstarted: 2026-10-24T08:30:00Z\n---\n' "$RO_S" > "$D/tasks/b.md"
lg; ok "$rc|$(grep -c 'not read (gh: no network)' "$D/lg")" "0|2" "R13: gh unreadable → each read says so, exit 0"
runs "deploy,completed,failure,$T" "e2e,in_progress,,$T" "ci,completed,failure,$T" "ci,completed,success,2026-10-24T08:30:00Z" "old,completed,failure,2026-10-24T06:59:00Z" "gate,waiting,,$T" > "$D/runs.json"
python3 -c '
import json
pr = lambda n, ref, at, *labels: {"number": n, "title": f"t{n}", "html_url": f"https://x/pr{n}", "created_at": at, "head": {"ref": ref}, "labels": [{"name": x} for x in labels]}
print(json.dumps([pr(1, "close/2026-10-01-a-slug-0123456789ab", "2026-10-20T09:00:00Z"), pr(2, "topic", "2026-10-24T08:15:00Z", "landing"), pr(3, "topic", "2026-10-24T08:15:00Z"), pr(4, "close/notes", "2026-10-24T08:15:00Z")]))' > "$D/pulls.json"
lg; ok "$rc|$(sed 's/ at f*: / /' "$D/lg")" "0|Live gap: o/r: deploy is red (failure) on master https://x/1
Live gap: o/r: e2e is still going (in_progress) on master https://x/2
Live gap: o/r: gate is still going (waiting) on master https://x/6
Live gap: o/r: landing PR #1 not merged, open 4d: t1 https://x/pr1
Live gap: o/r: landing PR #2 not merged, open 45m: t2 https://x/pr2" "R13: the newest run per workflow since the first started:, red or going, and the landing PRs; a red a newer green replaced, a run from before the rollout and other PRs left out"
runs "e2e,completed,success,$T" > "$D/runs.json"; runs "e2e,in_progress,,$T" > "$D/runs.$(($(wc -l < "$D/runs.n") + 1)).json"; echo '[]' > "$D/pulls.json"
lg --wait 60; ok "$rc|$(cat "$D/lg")" "0|Live gap: o/r: nothing between merged and live (push runs on master, landing PRs)" "R13: --wait waits for a going run, then finds nothing in the way"
# A repo the landing register lists, here by an origin owner its owners line leaves out (p74-3): one line, gh never asked.
# The register reads origin as git reports it, so the fixture's insteadOf comes off; GIT_ALLOW_PROTOCOL=file keeps any
# read of the GitHub url off the network.
printf -- '---\nowners: lachyts\n---\n' > "$D/owners.md"; printf -- '---\nowners: lachyts, O\n---\n' > "$D/owners-o.md"
g -C "$D/repo" config --unset "url.$D/origin.git.insteadOf"; export GIT_ALLOW_PROTOCOL=file
asked=$(wc -l < "$D/asked" | tr -d " "); LANDING_REGISTER="$D/owners.md" lg
ok "$rc|$(cat "$D/lg")|$(wc -l < "$D/asked" | tr -d " ")" "0|Live gap: o/r: not landed: listed O/R: O is not an owner agents land for (owners: lachyts); push runs and landing PRs not read|$asked" "R13: a repo the landing register lists → one not landed line, gh never asked"
LANDING_REGISTER="$D/owners-o.md" lg
ok "$rc|$(cat "$D/lg")|$(wc -l < "$D/asked" | tr -d " ")" "0|Live gap: o/r: push runs not read (origin unread)|$((asked + 1))" "R13: … its owner on the owners line → read as before"
unset GIT_ALLOW_PROTOCOL

if [ "$fail" = 0 ]; then echo "ALL PASS"; else echo "FAILED"; fi
exit "$fail"
