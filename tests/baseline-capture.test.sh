#!/usr/bin/env bash
# p51-2: clean main is verified before the first dispatch (schedule step 2.6), skills/_shared/scripts/baseline-capture.py.
# In process, no git (the script loaded by path, as it loads its siblings):
#   B0  the verdict, a pure table: a row per branch the fixture cases never reach, read from verify's own lines only
#   B6  a stop before the verify is spawned (TERM, INT, HUP): no verdict, exit 128+n, its exit line last, nothing after
#   B7  earlier captures' files older than a day are pruned, never this run's own
# A fixture repo (a bare origin and its clone) whose verifier is a script on main:
#   B1  a red main records its baseline: one `- <id> — <reason>` line per failing test, the ids split back out of
#       the block as execute reads it (its knownBaselineFailures), the run held in a verify slot, the tree removed
#   B2  a green main records none, and its capture prunes an earlier one's old files
#   B3  a red main naming no test, a failed bootstrap and a missing origin/<default>
#   B4  the frame: the wait command its first line names reports its end inside the caller's turn (a fork's)
#   B5  a stop is passed on to the verify: no verdict, none recorded, the tree removed
# p59-3: a red that names no test is confirmed before it stops (the alone re-run, ADR 0050's 2026-12-03 amendment).
#   B0b the verdict through the verify's alone record, a pure table: only a record confirmed green alone is a flake,
#       every other one a stop that names what the record holds
#   B8  a file red in the full run and green alone: the schedule goes on, the file held in the baseline and listed
#   B9  the file red again alone: the stop stands, naming the file and its FAIL line
#   B10 a re-run that ran nothing, no declared command, a red with no failure list, a command without {tests}
#   B11 two failed files, the first red again: the check ends there
#   B12 a suite that echoes a verify section: the check reads the step's own bytes, never a marker in text
# Hermetic: temp repos, ssh disabled, the verify slots in a temp pool, the heat reading pinned.
set -uo pipefail
cd "$(dirname "$0")/.."
root=$(pwd)
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset VERIFY_SLOT_HELD
export TZ=UTC PYTHONDONTWRITEBYTECODE=1 GIT_SSH_COMMAND=false
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
tmp=$(cd "$(mktemp -d)" && pwd -P); trap 'chmod -R u+w "$tmp" 2>/dev/null; rm -rf "$tmp"' EXIT
export THREAD_EVENTS_DIR="$tmp/events" THREAD_VERIFY_SLOTS_DIR="$tmp/verify-slots" THREAD_HEAT_LEVEL=0
export THREAD_VERIFY_SLOT_POLL=0.1
BC="$root/skills/_shared/scripts/baseline-capture.py"
# bc [arg...] <<'PY': the Python on stdin, with the script loaded as `bc`; sys.argv[1] is its path, then the args.
bc() { python3 -c 'import importlib.util, sys
sys.dont_write_bytecode = True
s = importlib.util.spec_from_file_location("bc", sys.argv[1]); bc = importlib.util.module_from_spec(s)
s.loader.exec_module(bc)
exec(sys.stdin.read())' "$BC" "$@"; }

# ---- B0: the verdict, a pure table ----
ok "$(bc <<'PY'
V = "== verifier: bash check.sh\n"
RED = "not ok 1 - tests/a.test.sh\n"
rows = [  # (name, rc file text, log, the stop this script passed on, (status, rc, failing or why))
    ("noslot", "noslot\n", "verify: no verify slot within 30s (held: none read held); verifier not run\n", None,
     ("noverdict", "noslot", "no verify slot came in time")),
    ("heat", "heat\n", "verify: no verdict: the Mac was too hot within 30s; verifier not run to a verdict (rc heat)\n",
     None, ("noverdict", "heat", "the Mac was too hot, or the Capacity stopped suites")),
    ("the deadline's 124", "124\n", V + "ok 1 - tests/fine.test.sh\n"
     "verify: timed out after 60s during the verifier; killed its process group (rc 124)\n", None,
     ("noverdict", 124, "the verifier ran past its timeout")),
    ("the verifier's own 124", "124\n", V + RED + "== verifier rc 124\n", None, ("red", 124, ["tests/a.test.sh"])),
    ("the verifier's own 137", "137\n", V + RED + "== verifier rc 137\n", None, ("red", 137, ["tests/a.test.sh"])),
    ("stop text in the verifier's output", "1\n", V + RED + "FAIL - B5: expected [y] got [verify: stopped by signal "
     "15; killed]\nverify: stopped by signal 15; killed the process group (rc 143)\n== verifier rc 1\n", None,
     ("red", 1, ["tests/a.test.sh"])),
    ("bootstrap text in the verifier's output", "3\n", "== env_bootstrap: b\n== env_bootstrap rc 0\n" + V
     + "env_bootstrap failed; verifier not run\n" + RED + "== verifier rc 3\n", None, ("red", 3, ["tests/a.test.sh"])),
    ("verify's own stop", "143\n", V + "started\nverify: stopped by signal 15; killed the process group (rc 143)\n",
     None, ("noverdict", 143, "stopped by signal 15")),
    ("no rc", None, V + "started\n", None, ("noverdict", None, "no rc: the verify did not finish")),
    ("an unreadable rc", "1x\n", V + RED + "== verifier rc 1\n", None, ("noverdict", "1x", "an unreadable rc '1x'")),
    ("unnamed", "3\n", V + "boom\n== verifier rc 3\n", None, ("unnamed", 3, "")),
]
bad = []
for name, rc, log, stopped, want in rows:
    v = bc.verdict(rc, log, "master", "abcdef0123", "2026-11-18", stopped)
    got = (v["status"], v["rc"], v["failing"] or v["why"])
    # p47-18: only a red no baseline can hold stops schedule; every other verdict carries a null stop.
    stop_ok = (v["stop"] is None) if v["status"] != "unnamed" else (
        "red at abcdef0 (rc 3)" in (v["stop"] or "") and "names no failing test" in v["stop"])
    if got != want or (v["status"] != "red") != (v["block"] == "none") or not stop_ok:
        bad.append(f"{name}: {got} {v['block']!r} {v['stop']!r}")
print(bad or f"all {len(rows)} rows")
PY
)" "all 11 rows" "B0: the verdict reads verify's own lines: a row per branch the fixture cases never reach, and only unnamed stops"
ok "$(bc <<'PY'
n = bc.rr.FAILING_IDS_MAX
log = "== verifier: x\n" + "".join(f"not ok {i} - t{i}\n" for i in range(1, n + 2)) + "== verifier rc 1\n"
v = bc.verdict("1\n", log, "master", "abcdef0123", "2026-11-18")
print(v["status"], len(v["failing"]) == n, v["truncated"], v["block"].count("\n") + 1 == n, v["line"][:94])
print(v["stop"].startswith("stop: clean master has 50 or more reds at abcdef0"))
PY
)" "red True True True Baseline: 50 red on clean master at abcdef0 (cut at the parser's cap: more may be red): t1, t2
True" "B0: at the parser's cap the list is truncated, the line says so, and it stops schedule (p47-18)"

# ---- B0b: the verdict through the alone record (p59-3), a pure table ----
ok "$(bc <<'PY'
S = "abcdef0123"
V = "== verifier: bash check.sh\n"
UN = V + "boom\n== verifier rc 1\n"
A, B = "tests/a.test.sh", "tests/b.test.sh"
TODAY = ("stop: clean master is red at abcdef0 (rc 1) and its output names no failing test, so no task's verify could "
         "pass; fix master, then re-run")
IN = "(rc 1) in tests/a.test.sh (A1 the thing), not confirmed alone ("
def f(file, rc, ran, tests=("A1 the thing",)):
    return {"file": file, "rc": rc, "ran": ran, "tests": list(tests)}
def rec(why, files=(), unplaced=(), sha=S, suites=None):
    return {"v": 1, "sha": sha, "why": why, "files": list(files), "unplaced": list(unplaced),
            "suites": [{"label": A, "tests": ["A1 the thing"]}] if suites is None else suites}
# A closed alone re-run section whose output holds verify's own deadline and stop words: a step's output, never read.
ECHO = (V + "boom\n== verifier rc 124\n== alone re-run: bash r.sh tests/a.test.sh\nverify: timed out after 5s during "
        "the verifier; killed its process group (rc 124)\nverify: stopped by signal 15; killed the process group (rc "
        "143)\ntests/a.test.sh: ok (0s)\n== alone re-run rc 0\nverify: alone check: green alone: tests/a.test.sh\n")
rows = [  # (name, rc file text, log, the alone record, status, flakes, what the stop holds: a list, or the whole line)
    ("one file green alone", "1\n", UN, rec("", [f(A, 0, True)]), "flake", [A], None),
    ("two files green alone", "1\n", UN, rec("", [f(A, 0, True), f(B, 0, True, ())]), "flake", [A, B], None),
    ("the first of two red again", "1\n", UN, rec("red-again", [f(A, 3, False), f(B, None, False)]), "unnamed", [],
     ["(rc 1): tests/a.test.sh (A1 the thing) failed in the full run and again alone, so no task's"]),
    ("too many", "1\n", UN, rec("too-many", [f(f"tests/{i}.test.sh", None, False) for i in range(6)]), "unnamed", [],
     [IN + "6 failed files, over the 5 the check re-runs)"]),
    ("a re-run's deadline", "1\n", UN, rec("timeout", [f(A, "timeout", False)]), "unnamed", [],
     [IN + "tests/a.test.sh timed out alone)"]),
    ("no time", "1\n", UN, rec("no-time", [f(A, None, False)]), "unnamed", [], [IN + "no time left)"]),
    ("not run", "1\n", UN, rec("not-run", [f(A, 0, False)]), "unnamed", [],
     [IN + "the re-run exited 0 without running tests/a.test.sh)"]),
    ("killed", "1\n", UN, rec("killed"), "unnamed", [], [IN + "the run was killed)"]),
    ("unplaced", "1\n", UN, rec("unplaced", unplaced=["fast-tier map check"],
                                suites=[{"label": "fast-tier map check", "tests": []}]), "unnamed", [],
     ["(rc 1) in fast-tier map check, not confirmed alone (fast-tier map check is no test file)"]),
    ("no named re-run", "1\n", UN, rec("no-named-rerun", [f(A, None, False)]), "unnamed", [],
     [IN + "no `Named re-run:` declared)"]),
    ("named", "1\n", UN, rec("named"), "unnamed", [], [IN + "the run also names failing tests)"]),
    ("why '' with an rc still null", "1\n", UN, rec("", [f(A, 0, True), f(B, None, False)]), "unnamed", [],
     [IN + "the check did not finish)"]),
    ("why '' with a string rc", "1\n", UN, rec("", [f(A, "0", True)]), "unnamed", [], [IN + "the check did not finish)"]),
    ("why '' with ran false", "1\n", UN, rec("", [f(A, 0, False)]), "unnamed", [], [IN + "the check did not finish)"]),
    ("why '' with no file", "1\n", UN, rec(""), "unnamed", [], [IN + "the check did not finish)"]),
    ("a cut check", "1\n", UN, rec("signal", [f(A, None, False)]), "unnamed", [], [IN + "the check did not finish)"]),
    ("another sha's record", "1\n", UN, rec("", [f(A, 0, True)], sha="f" * 10), "unnamed", [], TODAY),
    ("no record", "1\n", UN, None, "unnamed", [], TODAY),
    ("no failure list", "1\n", UN, rec("none", suites=[]), "unnamed", [], TODAY),
    ("verify's words inside a closed alone re-run section", "124\n", ECHO, rec("", [f(A, 0, True)]), "flake", [A], None),
    ("a named red keeps its baseline", "1\n", V + "not ok 1 - tests/z.test.sh\n== verifier rc 1\n",
     rec("", [f(A, 0, True)]), "red", [], None),
]
bad = []
for name, rc, log, alone, status, flakes, stop in rows:
    v = bc.verdict(rc, log, "master", S, "2026-11-18", None, alone)
    held = (v["stop"] is None) if stop is None else (v["stop"] == stop if isinstance(stop, str) else
                                                     all(x in (v["stop"] or "") for x in stop))
    if (v["status"], v["flakes"]) != (status, flakes) or not held or v["alone"] is not alone:
        bad.append(f"{name}: {v['status']} {v['flakes']} {v['stop']!r}")
print(bad or f"all {len(rows)} rows")
v = bc.verdict("1\n", UN, "master", S, "2026-11-18", None, rec("", [f(A, 0, True, ("A1 `x`", "A2")), f(B, 0, True, ())]))
print(v["block"]); print(v["line"])
PY
)" "all 21 rows
- tests/a.test.sh — flaked on clean master at abcdef0: red in the full run, green alone (2026-11-18); failing line: \`\` A1 \`x\` \`\` (+1 more)
- tests/b.test.sh — flaked on clean master at abcdef0: red in the full run, green alone (2026-11-18)
Baseline: 2 flaked on clean master at abcdef0 (red in the full run, green alone): tests/a.test.sh, tests/b.test.sh" \
  "B0b: only a record confirmed green alone is a flake; every other one stops, naming what the record holds, and no record is today's line"

# ---- B6: a stop before the verify is spawned ----
ok "$(bc "$tmp" <<'PY'
import contextlib, io, json, os, signal
from pathlib import Path
after = []   # anything the capture did after the stop
bc._toplevel = lambda p: Path(p)
bc._main_sha = lambda repo, b: after.append("sha") or "0" * 40
bad = []
for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
    def fetch(repo, branch, sig=sig):   # the stop lands in the fetch
        signal.raise_signal(sig)
        after.append("fetch")
        return True
    bc._fetch = fetch
    o, e = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(o), contextlib.redirect_stderr(e):
        rc = bc.main(["--repo", sys.argv[2], "--default", "master", "--verifier", "true"])
    j = json.loads(o.getvalue())
    got = (rc, j["status"], j["why"], j["sha"], j["log"], j["block"], e.getvalue().splitlines()[-1], after)
    want = (128 + sig, "noverdict", f"stopped by signal {int(sig)}", None, None, "none",
            f"verify-slot: exit {128 + sig} (run {os.getpid()})", [])
    if got != want:
        bad.append(f"{sig.name}: {got}")
print(bad or "all 3 stops")
PY
)" "all 3 stops" "B6: a TERM, INT or HUP before the spawn ends the capture there: noverdict, exit 128+n, its exit line last"

# ---- B7: earlier captures' files older than a day are pruned, never this run's own ----
ok "$(bc "$tmp/prune" <<'PY'
import os
from pathlib import Path
d = Path(sys.argv[2]); d.mkdir()
(d / "main-5").mkdir()
for n in ("main-7.log", "main-7.rc", "main-8.log", "main-8.rc", "main-70.log", "main-9.log", "other.log"):
    (d / n).write_text("x")
    if n != "main-9.log":
        os.utime(d / n, (1e6, 1e6))
bc._prune(d, 7, now=1e6 + bc.PRUNE_AGE + 1)
print(" ".join(sorted(p.name for p in d.iterdir())))
PY
)" "main-5 main-7.log main-7.rc main-9.log other.log" \
  "B7: an earlier capture's main-<pid> files a day old go; its own pid's, a fresh one's and any other file stay"

git -c init.defaultBranch=master init -q --bare "$tmp/srv.git"
# main(<check.sh body>): commit a verifier script to origin's master from another clone, so the checkout under test
# holds a stale origin/master until the capture fetches it.
git -c init.defaultBranch=master clone -q "$tmp/srv.git" "$tmp/up" 2>/dev/null
main() {
  printf '%s\n' "$1" > "$tmp/up/check.sh"
  git -C "$tmp/up" add check.sh && git -C "$tmp/up" commit -qm c && git -C "$tmp/up" push -q origin HEAD:master
}
main 'exit 0'
git -c init.defaultBranch=master clone -q "$tmp/srv.git" "$tmp/repo" 2>/dev/null
cap() { out=$(python3 "$BC" --repo "$tmp/repo" --default master --verifier 'bash check.sh' --timeout 60 --slots 1 \
  --slot-wait 30 --date 2026-11-18 "$@" 2>"$tmp/err"); rc=$?; }
j() { printf '%s' "$out" | python3 -c 'import json,sys; v=json.load(sys.stdin)[sys.argv[1]]; print(v if isinstance(v, str) else json.dumps(v))' "$1"; }

# ---- B1: a red main records its baseline ----
main 'echo "ok 1 - tests/fine.test.sh"; echo "not ok 2 - tests/a.test.sh"; echo "not ok 3 - tests/b.test.sh # flaky?"; exit 1'
cap
sha=$(git --git-dir "$tmp/srv.git" rev-parse master)
ok "$rc|$(j status)|$(j sha)|$(j fetched)|$(j rc)" "0|red|$sha|true|1" "B1: a red main is captured red, on the fetched origin/master"
ok "$(j failing)" '["tests/a.test.sh", "tests/b.test.sh"]' "B1: … its failing tests read from the verifier's output"
ok "$(j block)" "- tests/a.test.sh — red on clean master at ${sha:0:7} before the first dispatch (2026-11-18)
- tests/b.test.sh — red on clean master at ${sha:0:7} before the first dispatch (2026-11-18)" \
  "B1: … one \`- <id> — <reason>\` block line per red"
# Execute reads the block's lines as knownBaselineFailures, `<test_id> — <reason>`: the id splits back out whole.
ok "$(j block | sed -e 's/^- //' -e 's/ — .*//' | paste -sd, -)" "tests/a.test.sh,tests/b.test.sh" \
  "B1: … each line splits back to its test id, the form a task's verify ignores"
ok "$(j line)" "Baseline: 2 red on clean master at ${sha:0:7}: tests/a.test.sh, tests/b.test.sh" "B1: … step 8's line names them"
ok "$(j stop)" "null" "B1: … a named, uncut red is a baseline, never a stop"
log=$(j log)
has "$(cat "$log")" "== verify slot 1 of 1 after" "B1: … the run held one of the machine's verify slots"
ok "$(ls "$tmp/repo/.claude/baseline" | grep -c '^tree-')" 0 "B1: … and its clean tree is removed"

# ---- B2: a green main records none ----
main 'echo "ok 1 - tests/fine.test.sh"; exit 0'
touch -t 202001010000 "$tmp/repo/.claude/baseline/main-1.log"
cap
sha=$(git --git-dir "$tmp/srv.git" rev-parse master)
ok "$rc|$(j status)|$(j block)|$(j failing)" "0|green|none|[]" "B2: a green main records none"
ok "$(j line)" "Baseline: none (clean master green at ${sha:0:7})" "B2: … and step 8's line says main is green"
ok "$(j stop)" "null" "B2: … and no stop"
ok "$([ -e "$tmp/repo/.claude/baseline/main-1.log" ] && echo kept || echo gone)|$([ -e "$log" ] && echo kept || echo gone)" \
  "gone|kept" "B2: … its capture pruned an earlier one's old log, and kept B1's"

# ---- B3: what records none, and what stops ----
main 'echo boom; exit 3'
cap
ok "$rc|$(j status)|$(j rc)|$(j block)" "0|unnamed|3|none" "B3: a red main naming no test records none"
has "$(j line)" "red at" "B3: … and its line still says main is red"
sha=$(git --git-dir "$tmp/srv.git" rev-parse master)
has "$(j stop)" "red at ${sha:0:7} (rc 3)" "B3: … and it stops schedule, naming main's rc (p47-18)"
main 'exit 0'
cap --bootstrap 'exit 4'
ok "$rc|$(j status)|$(j block)" "0|noverdict|none" "B3: a failed bootstrap is no verdict, none recorded"
has "$(j line)" "not captured: env_bootstrap failed (rc 4)" "B3: … its line names why"
ok "$(j stop)" "null" "B3: … and no stop: main's state is unknown"
cap --no-fetch
ok "$rc|$(j fetched)" "0|null" "B3: --no-fetch runs on the origin/master the repo holds"
out=$(python3 "$BC" --repo "$tmp/repo" --default nope --verifier true --timeout 60 2>"$tmp/err"); rc=$?
ok "$rc|$out" "2|" "B3: no origin/<default> is exit 2, nothing printed"
has "$(cat "$tmp/err")" "baseline-capture: no origin/nope" "B3: … with its one stderr line"

# ---- B4: the frame, so a fork waits for the capture inside its turn ----
main 'echo "not ok 1 - tests/a.test.sh"; exit 1'
python3 "$BC" --repo "$tmp/repo" --default master --verifier 'bash check.sh' --timeout 60 --slots 1 --slot-wait 30 \
  --date 2026-11-18 >"$tmp/bg.out" 2>&1 &
bg=$!
for _ in $(seq 200); do [ -s "$tmp/bg.out" ] && break; sleep 0.1; done
first=$(head -1 "$tmp/bg.out")
has "$first" "verify-slot: run $bg started; wait for its verdict with: python3 " "B4: its first line names the wait"
eval "${first#*wait for its verdict with: } --for 60" >/dev/null 2>"$tmp/wait.err"; wrc=$?
wait "$bg"
ok "$wrc|$(tail -1 "$tmp/wait.err")" "0|verify-slot: exit 0 (run $bg)" "B4: … which reports the capture's end"
out=$(grep '^{' "$tmp/bg.out")
ok "$(j status)|$(j failing)" 'red|["tests/a.test.sh"]' "B4: … its JSON line written before the exit line"

# ---- B5: a stop is passed on to the verify ----
main 'echo started; sleep 30; exit 0'
python3 "$BC" --repo "$tmp/repo" --default master --verifier 'bash check.sh' --timeout 60 --slots 1 --slot-wait 30 \
  --date 2026-11-18 >"$tmp/stop.out" 2>&1 &
bg=$!
for _ in $(seq 200); do grep -qs '^== verifier:' "$tmp/repo/.claude/baseline/main-$bg.log" && break; sleep 0.1; done
kill "$bg"; wait "$bg"; src=$?
out=$(grep '^{' "$tmp/stop.out")
ok "$src|$(j status)|$(j block)" "143|noverdict|none" "B5: a stopped capture is no verdict, none recorded, exit 128+n"
has "$(j line)" "not captured: stopped by signal 15" "B5: … its line names the stop"
has "$(cat "$(j log)")" "verify: stopped by signal 15" "B5: … passed on to the verify, which stopped its suite"
ok "$(ls "$tmp/repo/.claude/baseline" | grep -c '^tree-')" 0 "B5: … and the verify it passed the stop to removed its tree"
ok "$(tail -1 "$tmp/stop.out")" "verify-slot: exit 143 (run $bg)" "B5: … its exit line last"

# ---- B8 to B12: a red that names no test is confirmed alone before it stops (p59-3) ----
# hx <what `--only <file>` does> [the full run]: a verifier in this harness's shape on main. Its full run ends in the
# failure list, `make test: FAILED (Ns)` and one `  - <label>` line per failed suite; `--only <file>` is the alone re-run.
mkdir -p "$tmp/up/tests"; echo 'exit 0' > "$tmp/up/tests/a.test.sh"; echo 'exit 0' > "$tmp/up/tests/b.test.sh"
git -C "$tmp/up" add tests
FULL='echo "tests/a.test.sh: FAILED (0s)"; echo "== tests/a.test.sh"; echo "== s1"
echo "FAIL - A1 the thing: expected [y] got [n]"; echo; echo "make test: FAILED (1s)"; echo "  - tests/a.test.sh"; exit 1'
OKAY='echo "$2: ok (0s)"; exit 0'
hx() { main "if [ \"\${1:-}\" = --only ]; then $1; fi
${2:-$FULL}"; sha=$(git --git-dir "$tmp/srv.git" rev-parse master); }
NR='bash check.sh --only {tests}'
reruns() { grep -c '^== alone re-run: ' "$(j log)" || true; }
# aj <python expr over d, the capture's alone record beside its log>
aj() { python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(json.dumps(eval(sys.argv[2])))' "$(j log | sed 's/\.log$/.alone.json/')" "$1"; }

# B8: the task's Verify line, first half. The file passes alone: a Flake, held by its file, and the schedule goes on.
hx "$OKAY"
cap --named-rerun "$NR"
ok "$rc|$(j status)|$(j flakes)|$(j stop)|$(j rc)" '0|flake|["tests/a.test.sh"]|null|1' \
  "B8: a file red in the full run and green alone is a flake: listed, no stop, the verify's rc still 1"
ok "$(j block)" "- tests/a.test.sh — flaked on clean master at ${sha:0:7}: red in the full run, green alone (2026-11-18); failing line: \`A1 the thing\`" \
  "B8: … held in the baseline by its file, its FAIL line the reason"
ok "$(j block | sed -e 's/^- //' -e 's/ — .*//')" "tests/a.test.sh" "B8: … the line splits back to the file, as execute reads it"
ok "$(j line)" "Baseline: 1 flaked on clean master at ${sha:0:7} (red in the full run, green alone): tests/a.test.sh" "B8: … step 8's line says so"
has "$(cat "$(j log)")" "== alone re-run: bash check.sh --only tests/a.test.sh" "B8: … the file re-run alone, inside the same verify"
ok "$(grep -c '^== verify slot ' "$(j log)")|$(reruns)" "1|1" "B8: … which held its one verify slot throughout"
ok "$(aj '[d["why"], d["sha"], d["files"]]')" "[\"\", \"$sha\", [{\"file\": \"tests/a.test.sh\", \"rc\": 0, \"ran\": true, \"tests\": [\"A1 the thing\"]}]]" \
  "B8: … its record beside the log: this sha's, the file ran, exited 0 and printed its ok line"
ok "$(ls "$tmp/repo/.claude/baseline" | grep -c '^tree-')" 0 "B8: … and the clean tree is removed"

# B9: the Verify line's second half. The file fails alone too: a real red, and the stop names it.
hx 'echo "FAIL - A1 the thing: expected [y] got [n]"; exit 1'
cap --named-rerun "$NR"
ok "$rc|$(j status)|$(j block)|$(j flakes)" "0|unnamed|none|[]" "B9: a file red again alone is a real red: none recorded"
ok "$(j stop)" "stop: clean master is red at ${sha:0:7} (rc 1): tests/a.test.sh (A1 the thing) failed in the full run and again alone, so no task's verify could pass; fix master, then re-run" \
  "B9: … and it stops schedule, naming the file and its test (p47-18 holds)"

# B10: what is never confirmed.
hx 'exit 0'
cap --named-rerun "$NR"
ok "$(j status)|$(reruns)" "unnamed|1" "B10: a re-run that exits 0 and runs nothing stops"
has "$(j stop)" "not confirmed alone (the re-run exited 0 without running tests/a.test.sh)" "B10: … its stop says the file never ran"
hx "$OKAY"
cap
ok "$(j status)|$(reruns)" "unnamed|0" "B10: no declared command: nothing is re-run, the stop stands"
has "$(j stop)" "in tests/a.test.sh (A1 the thing), not confirmed alone (no \`Named re-run:\` declared)" "B10: … naming the suite, its test and why"
main 'echo boom; exit 3'
cap --named-rerun "$NR"
sha=$(git --git-dir "$tmp/srv.git" rev-parse master)
ok "$(j stop)|$(reruns)" "stop: clean master is red at ${sha:0:7} (rc 3) and its output names no failing test, so no task's verify could pass; fix master, then re-run|0" \
  "B10: a red with no failure list keeps today's stop, byte for byte, nothing re-run"
cap --named-rerun 'x'
ok "$rc|$out" "2|" "B10: a --named-rerun without {tests} is a usage error, exit 2"

# B11: two failed files, the first red again: the check ends there, and the second is never run.
hx 'case $2 in tests/a.test.sh) exit 1;; esac; echo "$2: ok (0s)"; exit 0' \
  'echo; echo "make test: FAILED (1s)"; echo "  - tests/a.test.sh"; echo "  - tests/b.test.sh"; exit 1'
cap --named-rerun "$NR"
ok "$(j status)|$(reruns)|$(aj '[d["why"]] + [[f["file"], f["rc"]] for f in d["files"]]')" \
  'unnamed|1|["red-again", ["tests/a.test.sh", 1], ["tests/b.test.sh", null]]' "B11: the first of two files red again ends the check: one re-run, the second left unrun"
has "$(j stop)" "(rc 1): tests/a.test.sh failed in the full run and again alone" "B11: … and the stop names the first"

# B12: a suite echoes a whole verify section whose list names a real file that is green alone, then the run's own list
# names a step that is no test file. The check reads the verifier step's own bytes, so the echo moves nothing.
hx "$OKAY" 'echo "== verifier: x"; echo "make test: FAILED (1s)"; echo "  - tests/a.test.sh"; echo "== verifier rc 1"
echo "make test: FAILED (1s)"; echo "  - fast-tier map check"; exit 1'
cap --named-rerun "$NR"
ok "$(j status)|$(reruns)|$(aj 'd["why"]')" 'unnamed|0|"unplaced"' "B12: an echoed verify section is never the step's own: nothing re-run, the stop stands"
has "$(j stop)" "in fast-tier map check, not confirmed alone (fast-tier map check is no test file)" "B12: … naming the run's own failed step"

exit $fail
