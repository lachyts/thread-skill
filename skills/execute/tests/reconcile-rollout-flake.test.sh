#!/usr/bin/env bash
# Flakes (ADR 0050, p29-9): reconcile-rollout.py's _record_flakes, through `record-verify` (the lead's Integration
# verify and RACE re-verify, from lead-integrate.py verify --diff-base's <out>.flake.json) and through `reconcile` (an
# engine row's `flakes`, a task call's or an integrator's). Each Flake is one `flake` Run-record event and one line in
# the `## Flake log` of one follow-up task per (repo, test), `<project>-followup-flake-<h>`.
#   R1  record-verify on a flake file: one event (test, repo o/r, sha, site, followup, count 1), one follow-up with the
#       task's projects and one log line; the file stamped `recorded`.
#   R2  the same file again: nothing new.
#   R3  a second task, the same test: a second line on the same note, priority high, the twice section; one note.
#   R4  that follow-up done: the next Flake files a -2 note; that one archived: a -3.
#   R5  a timeout file: one suite-timeout event, no note.
#   R6  a red or green file: nothing; no file (verify wrote none: noslot, a failed env_bootstrap): `nothing to
#       record`, exit 0; a malformed or unreadable file: ERROR, exit 1, nothing written.
#   R7  reconcile: an engine row's flakes (site task), the same row again (no-op), an integrate row (site integrate),
#       flakes not a list (ERROR, exit 1, nothing recorded), a bad entry (WARNING, skipped), an integrate row
#       reconciled with --no-verdict (none recorded, one line says why), whatever its outcome.
#   R8  --dry-run writes nothing, through either verb.
#   R9  a follow-up another process created meanwhile is appended to, never overwritten.
#   R10 a test id holding ]], backticks or | is written inside a code span.
#   R11 _failing_ids reads the last pass's first run (the Heat hold's re-queue, p31-4): a heat-stopped pass's output and
#       one before a Flake check's re-runs are dropped, the named re-run and the confirming run are never read.
#   R11s _selection_from (p64-8, ADR 0088 d5) on R11's bounds: the last pass's `== selection:` line, never a
#       heat-stopped pass's or a Flake check's re-runs'; marker None reads the first; a log with none is None.
#   R12 tests/lib/node-run.mjs's own spec output (p49-4: it pins the reporter, so CI and the Mac print alike), read end
#       to end: a failing subtest, its parent, a failing top-level test and a plain script's exit are the ids; spec's
#       `✖ failing tests:` summary header never is, and no TAP is printed.
#   R13 one call's failing lines of one test case are one Flake (p49-5): through reconcile, case 8b's assertion line
#       and its self-test's ALL PASS line give one event and one follow-up, keyed by the assertion line, the other
#       printed as folded. _flake_case reads the case id, after one file token where the line names one. A
#       _fold_flakes table: one file's one case folds into its least line, whatever the order listed, at each sha, an
#       exact repeat adding nothing; distinct case ids, files, pytest ids and a file against none never fold. A folded
#       line whose Flake's follow-up could not be written says (not logged).
# The alone check (p59-3, ADR 0050's 2026-12-03 amendment): schedule's baseline capture confirms a red that names no test
# id before it stops, by running each failed test file once more alone inside the same verify.
#   R14 its pure rules: failing_suites (the final list only, the tail rule, tails dropped, a label's block and its
#       `FAIL - ` names), section_ids (no marker), alone_plan (a row per why), alone_ran (the exact ok line) and
#       alone_green (the one rule for "confirmed green alone").
#   R15 lead-integrate.py verify --alone-rerun, end to end and unslotted, on one fixture repo: a file green alone, the
#       first of two red again, the second red, a label that is no file (the one plan row run end to end: its why and
#       `unplaced` reach the record, nothing re-run), an exit 0 that ran nothing, an empty command, an echoed verify
#       section, a green first run, the refusals, and the timing paths: no harness time left, a re-run past its
#       deadline (`rc "timeout"`, its section closed) and a TERM during a re-run (the record on disk still `signal`,
#       its file `rc: null`). The rc is always the verifier's.
#   R16 record-baseline: a baseline Flake's follow-up and Flake log line, the same rollout and sha again, a second
#       rollout note on the same sha (priority high, the twice section), --dry-run, and no Run-record line.
# Temp vault and repo only; no network. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
export THREAD_HEAT_LEVEL=0   # R15 runs lead-integrate's verify: never the Mac's real heat

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="$TMP/events"   # this suite reads the Run record: each scenario keeps its own dir (scen)
export THREAD_NOTE_LOCK_DIR="$TMP/note-locks"
export HOME="$TMP/home"; mkdir -p "$HOME"
NOW=2026-10-27T09:00:00Z
RO_SLUG=proj-rollout-2026-10-27
TEST_ID='tests/test_x.py::test_a'
SHA1=1111111111111111111111111111111111111111
SHA2=2222222222222222222222222222222222222222

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }
hasnt() { case "$1" in *"$2"*) echo "FAIL - $3: unexpected [$2] in [$1]"; fail=1;; *) echo "ok   - $3";; esac; }

# scen <name>: a repo whose origin is github.com/o/r, a rollout note naming it, and three task notes.
scen() {
  D="$TMP/$1"; T="$D/tasks"; mkdir -p "$T" "$D/repo"; export THREAD_EVENTS_DIR="$D/events"
  git -c init.defaultBranch=master init -q "$D/repo"; git -C "$D/repo" remote add origin https://github.com/o/r.git
  RO="$T/$RO_SLUG.md"
  printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n---\n\n## Notes\n\nProject root: `%s`\n\n## Queue\n\n- [[proj-p29-1-a]]\n- [[proj-p29-2-b]]\n- [[proj-p29-3-c]]\n' "$D/repo" > "$RO"
  for s in proj-p29-1-a proj-p29-2-b proj-p29-3-c; do
    printf -- '---\ntags: [task]\nstatus: in_progress\nscope: cross-cutting\nrollout: "[[%s]]"\nprojects:\n  - "[[Proj]]"\n  - "[[AI]]"\n---\n\n## Notes\n\n%s\n' "$RO_SLUG" "$s" > "$T/$s.md"
  done
  echo "== $1"
}
# setfm <file> <key> <value>: one frontmatter key rewritten in place.
setfm() { python3 - "$@" <<'PY'
import re, sys
p, k, v = sys.argv[1:]
t = open(p).read()
open(p, "w").write(re.sub(rf"(?m)^{re.escape(k)}:.*$", f"{k}: {v}", t, count=1))
PY
}
# fl <file> <verdict> <sha> [why] [timeout-json] [flakes-json]: a lead-integrate.py verify --diff-base record.
fl() { python3 - "$@" <<'PY'
import json, sys
p, verdict, sha = sys.argv[1:4]
why = sys.argv[4] if len(sys.argv) > 4 else ""
timeout = json.loads(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5] else None
flakes = json.loads(sys.argv[6]) if len(sys.argv) > 6 else (["tests/test_x.py::test_a"] if verdict == "flake" else [])
json.dump({"v": 1, "sha": sha, "diffBase": "0" * 40, "verdict": verdict, "why": why, "failing": flakes, "touched": [],
           "flakes": flakes, "timeout": timeout}, open(p, "w"))
PY
}
rv() { python3 "$SCRIPT" record-verify --rollout "$RO" --tasks "$1" --site "$2" --from "$3" --tasks-dir "$T" --now "$NOW" "${@:4}" > "$D/out" 2> "$D/err"; rc=$?
       out=$(cat "$D/out"); err=$(cat "$D/err"); }
recon() { printf '%s' "$1" | python3 "$SCRIPT" reconcile --result - --tasks-dir "$T" --now "$NOW" "${@:2}" > "$D/out" 2> "$D/err"; rc=$?
          out=$(cat "$D/out"); err=$(cat "$D/err"); }
# ev <kind>: that kind's events, one JSON object per line, compact, keys sorted, ts, host, v, rollout and kind dropped
ev() { cat "$THREAD_EVENTS_DIR/$RO_SLUG.jsonl" 2>/dev/null | python3 -c '
import json, sys
for l in sys.stdin:
    d = json.loads(l)
    if d["kind"] == sys.argv[1]:
        for k in ("ts", "host", "v", "rollout", "kind"):
            d.pop(k)
        print(json.dumps(d, sort_keys=True, separators=(",", ":")))' "$1"; }
nev() { ev "$1" | grep -c . || true; }
H=$(python3 -c 'import hashlib,sys; print(hashlib.sha256(("o/r\n" + sys.argv[1]).encode()).hexdigest()[:10])' "$TEST_ID")
FU="proj-followup-flake-$H"
fm() { grep -m1 "^$2:" "$1" | sed "s/^$2: *//" || true; }
loglines() { awk '/^## Flake log/{on=1; next} /^## /{on=0} on && /^- /' "$1"; }
flakenotes() { ls "$T" | grep -c 'followup-flake' || true; }

# ---- R1 ------------------------------------------------------------------------------------------------------
scen r1
fl "$D/f1.json" flake "$SHA1"
rv proj-p29-1-a integration "$D/f1.json"
ok "$rc|$err" "0|" "R1: record-verify on a flake file exits 0, nothing on stderr"
ok "$(ev flake)" "{\"count\":1,\"followup\":\"$FU\",\"repo\":\"o/r\",\"sha\":\"$SHA1\",\"site\":\"integration\",\"task\":\"proj-p29-1-a\",\"test\":\"$TEST_ID\"}" "R1: one flake event, its fields"
ok "$(flakenotes)" 1 "R1: one follow-up"
ok "$([ -f "$T/$FU.md" ] && echo yes || echo no)" yes "R1: … named <project>-followup-flake-<h>"
ok "$(loglines "$T/$FU.md")" "- 2026-10-27T09:00+00:00 [[proj-p29-1-a]] at ${SHA1:0:12} (integration)" "R1: … with one Flake log line"
ok "$(fm "$T/$FU.md" status)|$(fm "$T/$FU.md" priority)" "open|normal" "R1: … open, priority normal"
has "$(cat "$T/$FU.md")" $'projects:\n  - "[[Proj]]"\n  - "[[AI]]"' "R1: … the task's projects copied"
has "$(cat "$T/$FU.md")" "\`$TEST_ID\`" "R1: … the test named in a code span"
has "$(cat "$T/$FU.md")" "ADR 0050" "R1: … and ADR 0050"
hasnt "$(cat "$T/$FU.md")" "rollout:" "R1: … a loose task (no rollout:)"
has "$out" "flake: \`$TEST_ID\`" "R1: one flake: line on stdout"
ok "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("recorded", ""))' "$D/f1.json")" "2026-10-27T09:00+00:00" "R1: the file is stamped recorded"

# ---- R2 ------------------------------------------------------------------------------------------------------
before=$(cat "$T/$FU.md")
rv proj-p29-1-a integration "$D/f1.json"
ok "$rc|$(nev flake)|$(flakenotes)" "0|1|1" "R2: the same file again: exit 0, no new event or note"
ok "$(cat "$T/$FU.md")" "$before" "R2: … the follow-up unchanged"
has "$out" "[no-change]" "R2: … and it says so"

# ---- R3 ------------------------------------------------------------------------------------------------------
fl "$D/f2.json" flake "$SHA2"
rv proj-p29-2-b race "$D/f2.json"
ok "$rc|$(nev flake)|$(flakenotes)" "0|2|1" "R3: a second task, the same test: a second event, still one note"
ok "$(loglines "$T/$FU.md" | wc -l | tr -d ' ')" 2 "R3: … the same note gains a second line"
ok "$(fm "$T/$FU.md" priority)" high "R3: … priority high"
has "$(cat "$T/$FU.md")" "## The repo's to fix" "R3: … the twice section"
has "$(cat "$T/$FU.md")" "logged as a Flake twice" "R3: … saying it was logged twice"
ok "$(ev flake | tail -n 1 | python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(d["count"], d["site"], d["task"])')" "2 race proj-p29-2-b" "R3: … its event counts 2"

# ---- R4 ------------------------------------------------------------------------------------------------------
setfm "$T/$FU.md" status done
fl "$D/f3.json" flake "$SHA1"
rv proj-p29-3-c integration "$D/f3.json"
ok "$rc|$([ -f "$T/$FU-2.md" ] && echo yes || echo no)|$(loglines "$T/$FU-2.md" | wc -l | tr -d ' ')" "0|yes|1" "R4: the follow-up done → a fresh -2 note with one line"
ok "$(loglines "$T/$FU.md" | wc -l | tr -d ' ')" 2 "R4: … the done one untouched"
mkdir -p "$T/Archive/Tasks"; mv "$T/$FU-2.md" "$T/Archive/Tasks/"
fl "$D/f4.json" flake "$SHA2"
rv proj-p29-3-c race "$D/f4.json"
ok "$rc|$([ -f "$T/$FU-3.md" ] && echo yes || echo no)" "0|yes" "R4: the -2 archived → a -3 note"

# ---- R5 ------------------------------------------------------------------------------------------------------
scen r5
fl "$D/t.json" red "$SHA1" timeout '{"run": "named", "seconds": 1800}'
rv proj-p29-1-a integration "$D/t.json"
ok "$rc|$(ev suite-timeout)" "0|{\"run\":\"named\",\"seconds\":1800,\"sha\":\"$SHA1\",\"site\":\"integration\",\"task\":\"proj-p29-1-a\"}" "R5: a timeout file → one suite-timeout event"
ok "$(nev flake)|$(flakenotes)" "0|0" "R5: … and no Flake, no note"
has "$out" "suite-timeout:" "R5: … one suite-timeout: line"
rv proj-p29-1-a integration "$D/t.json"
ok "$(nev suite-timeout)" 1 "R5: … recorded once"

# ---- R6 ------------------------------------------------------------------------------------------------------
scen r6
fl "$D/r.json" red "$SHA1" touched; fl "$D/g.json" green "$SHA1"
rv proj-p29-1-a integration "$D/r.json"; r1=$rc
rv proj-p29-1-a race "$D/g.json"; r2=$rc
ok "$r1|$r2|$(nev flake)|$(nev suite-timeout)|$(flakenotes)" "0|0|0|0|0" "R6: a red or green file records nothing"
rv proj-p29-1-a integration "$D/missing.json"
ok "$rc|$err|$(flakenotes)|$(nev flake)|$(nev suite-timeout)" "0||0|0|0" "R6: no file (noslot, a failed env_bootstrap: verify wrote none) → exit 0, quiet, nothing written"
has "$out" "proj-p29-1-a: integration verify wrote no missing.json" "R6: … naming the file it found absent"
has "$out" "nothing to record" "R6: … and saying there is nothing to record"
rv proj-p29-1-a race "$D/no-such-dir/race-x.flake.json"
ok "$rc|$err" "0|" "R6: … a missing integration dir too (verify never got going)"
printf 'not json' > "$D/bad.json"
rv proj-p29-1-a integration "$D/bad.json"
ok "$rc|$(flakenotes)" "1|0" "R6: a malformed file → exit 1, nothing written"
has "$err" "ERROR: record-verify:" "R6: … one ERROR line"
printf '{"v": 2, "verdict": "flake"}' > "$D/v2.json"
rv proj-p29-1-a integration "$D/v2.json"
ok "$rc" 1 "R6: a record that is not v 1 → exit 1"
mkdir -p "$D/dir.json"
rv proj-p29-1-a integration "$D/dir.json"
ok "$rc" 1 "R6: an unreadable file (a directory) → exit 1"
ln -s "$D/gone.json" "$D/dangling.json"
rv proj-p29-1-a integration "$D/dangling.json"
ok "$rc" 1 "R6: a dangling symlink is unreadable, never absent → exit 1"
rv proj-p29-1-a lead "$D/g.json"
ok "$rc" 2 "R6: a --site other than integration or race → usage, exit 2"

# ---- R7 ------------------------------------------------------------------------------------------------------
scen r7
ROW='{"rolloutSlug": "'"$RO_SLUG"'", "tasks": [{"slug": "proj-p29-1-a", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/9", "reviewRoundsUsed": 1, "flakes": [{"test": "'"$TEST_ID"'", "sha": "'"$SHA1"'"}, {"test": "two\nlines", "sha": "'"$SHA1"'"}, {"test": "tests/test_y.py::t", "sha": "nothex"}]}]}'
recon "$ROW"
ok "$rc" 0 "R7: reconcile of a row with flakes exits 0"
ok "$(ev flake | python3 -c 'import json,sys; print([(d["site"], d["test"], d["count"]) for d in map(json.loads, sys.stdin)])')" "[('task', '$TEST_ID', 1)]" "R7: … one flake event, site task"
ok "$(grep -c '^WARNING: proj-p29-1-a: flakes entry' "$D/err")" 2 "R7: … each bad entry skipped with a WARNING"
has "$out" "flake: \`$TEST_ID\`" "R7: … one flake: line"
recon "$ROW"
ok "$rc|$(nev flake)|$(loglines "$T/$FU.md" | wc -l | tr -d ' ')" "0|1|1" "R7: the same row again: nothing new"
IROW='{"rolloutSlug": "'"$RO_SLUG"'", "tasks": [{"slug": "proj-p29-2-b", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/8", "reviewRoundsUsed": 1, "integration": {"outcome": "integrated", "path": "integrator"}, "flakes": [{"test": "'"$TEST_ID"'", "sha": "'"$SHA2"'"}]}]}'
setfm "$T/proj-p29-2-b.md" status review
recon "$IROW"
ok "$rc|$(ev flake | tail -n 1 | python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(d["site"], d["count"])')" "0|integrate 2" "R7: an integrate row's flakes: site integrate, the second line"
NROW='{"rolloutSlug": "'"$RO_SLUG"'", "tasks": [{"slug": "proj-p29-3-c", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/7", "reviewRoundsUsed": 1, "flakes": {"test": "x"}}]}'
recon "$NROW"
ok "$rc|$(nev flake)" "1|2" "R7: flakes not a list → exit 1, nothing recorded"
has "$err" "ERROR: proj-p29-3-c: flakes is not a list" "R7: … one ERROR line"
# --no-verdict (ADR 0053): the integrate call's canary check was non-zero, so a red its integrator saw may be the changed
# shared checkout's and its re-runs prove nothing: none of the row's flakes is recorded, whatever its outcome.
VTEST='tests/test_v.py::test_void'
for outcome in integrated rejected; do
  VROW='{"rolloutSlug": "'"$RO_SLUG"'", "tasks": [{"slug": "proj-p29-3-c", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/7", "reviewRoundsUsed": 1, "integration": {"outcome": "'"$outcome"'", "path": "integrator"}, "flakes": [{"test": "'"$VTEST"'", "sha": "'"$SHA1"'"}, {"test": "'"$TEST_ID"'", "sha": "'"$SHA1"'"}]}]}'
  setfm "$T/proj-p29-3-c.md" status review
  recon "$VROW" --no-verdict
  ok "$rc|$err|$(nev flake)|$(flakenotes)" "0||2|1" "R7: --no-verdict, an integrate row ($outcome) → exit 0, no flake event, no follow-up"
  has "$out" "proj-p29-3-c: 2 Flakes not recorded: --no-verdict" "R7: … one line says why ($outcome)"
  hasnt "$out" "flake: \`" "R7: … and no flake: line ($outcome)"
done
ok "$(loglines "$T/$FU.md" | wc -l | tr -d ' ')" 2 "R7: … the existing follow-up gains no line"
recon "$VROW"
ok "$rc|$(nev flake)|$(flakenotes)" "0|4|2" "R7: the same row without --no-verdict records both its Flakes (the void is the flag's alone)"

# ---- R8 ------------------------------------------------------------------------------------------------------
scen r8
fl "$D/f.json" flake "$SHA1"; fl "$D/t.json" red "$SHA1" timeout '{"run": "first", "seconds": 60}'
cp "$D/f.json" "$D/f.orig"
rv proj-p29-1-a integration "$D/f.json" --dry-run; r1=$rc
rv proj-p29-1-a integration "$D/t.json" --dry-run; r2=$rc
recon "$(printf '{"rolloutSlug": "%s", "tasks": [{"slug": "proj-p29-1-a", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/9", "reviewRoundsUsed": 1, "flakes": [{"test": "%s", "sha": "%s"}]}]}' "$RO_SLUG" "$TEST_ID" "$SHA1")" --dry-run; r3=$rc
ok "$r1|$r2|$r3|$(flakenotes)|$([ -e "$THREAD_EVENTS_DIR/$RO_SLUG.jsonl" ] && echo record || echo none)" "0|0|0|0|none" "R8: --dry-run writes no note and no event"
ok "$(cmp -s "$D/f.json" "$D/f.orig" && echo same || echo changed)" same "R8: … and never stamps the file"
has "$out" "(dry-run)" "R8: … and says so"

# ---- R9 ------------------------------------------------------------------------------------------------------
scen r9
python3 - "$SCRIPT" "$T" "$RO" "$TEST_ID" "$SHA1" <<'PY'
import importlib.util, sys, types
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
T, RO, test, sha = Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4], sys.argv[5]
real = m._flake_followup
def racing(tasks_dir, slug, h):
    path, found = real(tasks_dir, slug, h)
    # Another process creates the note between the lookup and the exclusive create.
    path.write_text("---\ntags: [task]\nstatus: open\npriority: normal\n---\n\n## Notes\n\nother\n\n## Flake log\n\n"
                    "- 2026-10-26T09:00+00:00 [[proj-x]] at aaaaaaaaaaaa (task)\n")
    return path, False
m._flake_followup = racing
args = types.SimpleNamespace(dry_run=False, now=m._iso_arg("2026-10-27T09:00:00Z"))
note = m.Note(T / "proj-p29-1-a.md")
lines, warns, errs = m._record_flakes(args, "proj-rollout-2026-10-27", "proj-p29-1-a", note, [{"test": test, "sha": sha}], "task", T,
                                      rollout_path=RO)
print("ERRS", errs)
PY
FUR=$(ls "$T" | grep followup-flake)
ok "$(loglines "$T/$FUR" | wc -l | tr -d ' ')|$(fm "$T/$FUR" priority)" "2|high" "R9: a follow-up created meanwhile is appended to (its line kept), never overwritten"
has "$(cat "$T/$FUR")" "other" "R9: … its own text kept"

# ---- R10 -----------------------------------------------------------------------------------------------------
scen r10
WEIRD='tests/t.py::test[a]]|b`c`]'
fl "$D/w.json" flake "$SHA1" "" "" "$(python3 -c 'import json,sys; print(json.dumps([sys.argv[1]]))' "$WEIRD")"
rv proj-p29-1-a integration "$D/w.json"
FUW=$(ls "$T" | grep followup-flake)
has "$(cat "$T/$FUW")" "\`\` $WEIRD \`\`" "R10: a test id holding ]], | and backticks is written in a longer code span"
ok "$(ev flake | python3 -c 'import json,sys; print(json.loads(sys.stdin.read())["test"])')" "$WEIRD" "R10: … and recorded verbatim"

# ---- R11 -----------------------------------------------------------------------------------------------------
# A verify log the Heat hold re-queued twice: pass 1 heat-stopped mid-run (no rc line), pass 2 ran its first run and
# was heat-stopped in the named re-run, pass 3's first run is the verdict, then its Flake check's runs.
fids() { python3 - "$SCRIPT" "$1" <<'PY'
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
print(json.dumps(rr._failing_ids(open(sys.argv[2])), separators=(",", ":")))
PY
}
printf '%s\n' '== verifier: make test' 'FAILED tests/a.py::t1 - hot' 'verify: heat stop (trapping) during the verifier: stopped its process group, no verdict; back in line' \
  '== verify slot 1 of 2 after 30s' '== verifier: make test' 'FAILED tests/b.py::t2 - x' '== verifier rc 1' '== named re-run: r tests/b.py::t2' \
  'verify: heat stop (trapping) during the named re-run: stopped its process group, no verdict; back in line' \
  '== verify slot 1 of 2 after 40s' '== verifier: make test' 'FAILED tests/c.py::t3 - x' 'FAILED tests/c.py::t4 - x' '== verifier rc 1' \
  '== named re-run: r tests/c.py::t3 tests/c.py::t4' 'FAILED tests/d.py::t5 - x' '== named re-run rc 0' '== confirming run: make test' \
  'FAILED tests/e.py::t6 - x' '== confirming run rc 1' > "$TMP/r11.log"
ok "$(fids "$TMP/r11.log")" '["tests/c.py::t3","tests/c.py::t4"]' "R11: _failing_ids reads only the last pass's first run"
printf '%s\n' '== env_bootstrap: b' 'FAILED tests/z.py::t0' '== env_bootstrap rc 0' '== verifier: make test' 'FAILED tests/c.py::t3 - x' > "$TMP/r11b.log"
ok "$(fids "$TMP/r11b.log")" '["tests/c.py::t3"]' "R11: … never the env_bootstrap's lines, and a run with no rc line (a deadline) is read to the end"
sel() { python3 - "$SCRIPT" "$1" "$2" <<'PY'
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
print(json.dumps(rr._selection_from(open(sys.argv[2]), **({"marker": None} if sys.argv[3] == "none" else {})),
                 separators=(",", ":")))
PY
}
printf '%s\n' '== verifier: make test' '== selection: wide, 9 test files, predicted 300s' 'verify: heat stop (trapping) during the verifier' \
  '== verifier: make test' '== selection: mac, 3 test files, predicted 120s, hubs a.py' 'FAILED tests/c.py::t3 - x' '== verifier rc 1' \
  '== named re-run: r tests/c.py::t3' '== selection: only, 1 test files, predicted -' '== named re-run rc 0' \
  '== confirming run: make test' '== selection: wide, 9 test files, predicted 300s' '== confirming run rc 0' > "$TMP/r11s.log"
ok "$(sel "$TMP/r11s.log" marker)|$(sel "$TMP/r11s.log" none)" \
  '{"reach":"mac","files":3,"predicted":120,"hubs":["a.py"]}|{"reach":"wide","files":9,"predicted":300}' \
  "R11s: the last pass's selection, never a re-run's; marker None reads the first"
ok "$(sel "$TMP/r11b.log" marker)" null "R11s: … and a log with none is None"

# ---- R12 -----------------------------------------------------------------------------------------------------
# A real node-run.mjs run (node's own bytes, so it follows the node line it runs on) at concurrency 1, in event order.
mkdir -p "$TMP/nr/tests"
cat > "$TMP/nr/tests/x.test.mjs" <<'JS'
import { test } from 'node:test'
test('passes', () => {})
test('outer', async (t) => { await t.test('inner fails', () => { throw new Error('x') }) })
test('top fails', () => { throw new Error('y') })
JS
printf 'process.exit(3)\n' > "$TMP/nr/tests/plain.test.mjs"
{ echo '== verifier: make test'
  (cd "$TMP/nr" && node "$HERE/../../../tests/lib/node-run.mjs" --test-concurrency=1 tests/x.test.mjs tests/plain.test.mjs 2>&1)
  echo '== verifier rc 1'; } > "$TMP/r12.log"
ok "$(fids "$TMP/r12.log")" '["inner fails","outer","top fails","tests/plain.test.mjs"]' "R12: node-run.mjs's spec output reads as its four failing ids"
hasnt "$(fids "$TMP/r12.log")" 'failing tests:' "R12: … never spec's \`✖ failing tests:\` summary header"
hasnt "$(cat "$TMP/r12.log")" 'TAP version' "R12: … and node-run.mjs prints spec, never TAP (the reporter pin)"

# ---- R13 -----------------------------------------------------------------------------------------------------
# One flake of tests/merge-task-base.test.sh case 8b, returned as its two failing lines (p49-5): the one end-to-end run
# through reconcile. The fold's own rule is the _fold_flakes table below.
scen r13
L8A='8b. --self-test-base under GIT_DIR + GIT_WORK_TREE exits 0'
L8B='8b. --self-test-base under GIT_DIR + GIT_WORK_TREE: ALL PASS'
H8=$(python3 -c 'import hashlib,sys; print(hashlib.sha256(("o/r\n" + sys.argv[1]).encode()).hexdigest()[:10])' "$L8A")
FU8="proj-followup-flake-$H8"
F8=$(python3 -c 'import json,sys; print(json.dumps([{"test": t, "sha": sys.argv[3]} for t in sys.argv[1:3]]))' "$L8A" "$L8B" "$SHA1")
recon "$(printf '{"rolloutSlug": "%s", "tasks": [{"slug": "proj-p29-1-a", "scope": "cross-cutting", "status": "review", "prUrl": "https://github.com/o/r/pull/9", "reviewRoundsUsed": 1, "flakes": %s}]}' "$RO_SLUG" "$F8")"
ok "$rc|$err" "0|" "R13a: reconcile of a row with both 8b lines exits 0, nothing on stderr"
ok "$(ev flake | python3 -c 'import json,sys; print([(d["test"], d["count"], d["followup"]) for d in map(json.loads, sys.stdin)])')" "[('$L8A', 1, '$FU8')]" "R13a: … one flake event, the assertion line's, count 1"
ok "$(flakenotes)|$(loglines "$T/$FU8.md" | wc -l | tr -d ' ')" "1|1" "R13a: … one follow-up, keyed by the assertion line, one Flake log line"
has "$out" "flake: \`$L8B\`" "R13a: … the ALL PASS line printed"
has "$out" "folded into \`$L8A\` (one test case, 8b) [no-change]" "R13a: … folded into the assertion line"
R13PY=$(python3 - "$SCRIPT" "$L8A" "$L8B" <<'PY'
import importlib.util, sys, types
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
a, b = sys.argv[2:4]
s1, s2 = "1" * 40, "2" * 40
print([rr._flake_case(t) for t in ("8b. x exits 0", "C1: y", "tests/x.test.sh: 8b. z", "tests/x.py::t", "outer", "2026-11-08: d")])
same = lambda *ts: [(t, s1, []) for t in ts]
rows = [  # (name, one call's entries, _fold_flakes' want)
    ("distinct case ids", [("3. a", s1), ("4. b", s1)], same("3. a", "4. b")),
    ("two files", [("tests/a.test.sh: 3. x", s1), ("tests/b.test.sh: 3. y", s1)],
     same("tests/a.test.sh: 3. x", "tests/b.test.sh: 3. y")),
    ("pytest ids", [("tests/test_x.py::test_a", s1), ("tests/test_x.py::test_b", s1)],
     same("tests/test_x.py::test_a", "tests/test_x.py::test_b")),
    ("a file against none", [("5. z", s1), ("tests/c.test.sh: 5. z", s1)], same("5. z", "tests/c.test.sh: 5. z")),
    ("one file, one case", [("tests/a.test.sh: 3. x", s1), ("tests/a.test.sh: 3. y", s1)],
     [("tests/a.test.sh: 3. x", s1, ["tests/a.test.sh: 3. y"])]),
    ("the 8b pair listed summary first", [(b, s1), (a, s1)], [(a, s1, [b])]),
    ("one case at two shas", [(a, s1), (b, s2)], [(a, s1, []), (a, s2, [b])]),
    ("an exact repeat", [(a, s1), (b, s1), (a, s1), (b, s1)], [(a, s1, [b])]),
]
print([(n, rr._fold_flakes(e)) for n, e, want in rows if rr._fold_flakes(e) != want])
# The kept line's follow-up could not be written: _record_flake returns None and records one error.
rr._record_flake = lambda *x: x[-1].append("unwritable") or None
out, warns, errs = rr._record_flakes(types.SimpleNamespace(dry_run=False, now=None), None, "proj-p29-1-a", None,
                                     [{"test": a, "sha": s1}, {"test": b, "sha": s1}], "task", None)
print(len(out), out[0].rsplit(" folded into ", 1)[-1] if out else "", len(errs), sep="|")
PY
)
ok "$(printf '%s\n' "$R13PY" | sed -n 1p)" "[(None, '8b'), (None, 'C1'), ('tests/x.test.sh', '8b'), None, None, None]" "R13: _flake_case reads the case id, after one file token, and None with no case id"
ok "$(printf '%s\n' "$R13PY" | sed -n 2p)" "[]" "R13: _fold_flakes folds one file's one case into its least line in either order, at each sha, once; distinct case ids, files, pytest ids and a file against none never fold"
ok "$(printf '%s\n' "$R13PY" | sed -n 3p)" "1|\`$L8A\` (one test case, 8b) (not logged)|1" "R13: a folded line whose Flake's follow-up could not be written says (not logged), never [no-change]"

# ---- R14 -----------------------------------------------------------------------------------------------------
# The alone check's pure rules, each a table: a row prints only when it fails.
echo "== r14"
mkdir -p "$TMP/r14/tests"; for i in 1 2 3 4 5 6; do : > "$TMP/r14/tests/f$i.test.sh"; done
R14PY=$(python3 - "$SCRIPT" "$TMP/r14" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
tree = sys.argv[2]
V, A, B = "make test: FAILED (1s)", "tests/a.test.sh", "tests/b.test.sh"
S = lambda label, *tests: {"label": label, "tests": list(tests)}
long = "L" * 400
rows = [  # (name, one verifier step's own lines, failing_suites' want)
    ("the final list only, tails dropped", [V, "  - tests/inner.test.sh", "node output", V,
                                            "  - tests/a.test.sh (timed out after 300s)", "  - bash syntax (69 files)"],
     [S(A), S("bash syntax")]),
    ("no verdict line", ["boom", "  - tests/a.test.sh"], []),
    ("an echoed inner list, then node's output", [V, "  - tests/a.test.sh", "✔ tests/x.test.mjs (1.5ms)"], []),
    ("a list, then make's line for a kill", [V, "  - tests/a.test.sh", "make: *** [test-fast] Error 143"], []),
    ("a list, a blank line, then make's Error 1", [V, "  - tests/a.test.sh", "", "make: *** [test-fast] Error 1", ""],
     [S(A)]),
    ("gmake's nested Error 1", [V, "  - tests/a.test.sh", "gmake[1]: *** [Makefile:9: test] Error 1"], [S(A)]),
    ("a block that opens on the suite's own heading", ["tests/a.test.sh: FAILED (0s)", "== tests/a.test.sh", "== s1",
                                                      "FAIL - A1 the thing: expected [y] got [n]", V, "  - tests/a.test.sh"],
     [S(A, "A1 the thing")]),
    ("a FAIL line under the next label's head is not the first label's",
     ["tests/a.test.sh: FAILED (0s)", "tests/b.test.sh: ok (0s)", "== tests/a.test.sh", "== tests/b.test.sh",
      "FAIL - B1 printed by a green suite: expected [y] got [n]", V, "  - tests/a.test.sh"], [S(A)]),
    ("a label with no heading names none and still reads", ["FAIL - A1 x: expected [y] got [n]", V, "  - tests/a.test.sh"],
     [S(A)]),
    ("names: the first cut, a whole line, a control character, the length cap, at most three",
     ["tests/a.test.sh: FAILED (0s)", "== tests/a.test.sh", "FAIL - N1 a: expected [y] got [x: expected [z]]",
      "FAIL - N2 [want] not in [got]", "FAIL - N1 a: expected [q] got [r]", "FAIL - N3\tb\x1b[0m: expected [y] got [n]",
      "FAIL - " + long, "FAIL - : expected [y] got [n]", V, "  - tests/a.test.sh"],
     [S(A, "N1 a", "N2 [want] not in [got]", "N3 b [0m")]),
    ("a long name is cut", ["== tests/a.test.sh", "FAIL - " + long, V, "  - tests/a.test.sh"], [S(A, "L" * rr.FLAKE_TEST_MAX)]),
]
print([(n, rr.failing_suites(lines)) for n, lines, want in rows if rr.failing_suites(lines) != want])
# section_ids reads every line it is handed; _failing_ids keeps its text window (R11, R12).
echoed = ["FAILED tests/a.py::t1 - x", "== verifier rc 1", "== verifier: y", "FAILED tests/b.py::t2 - x"]
print(rr.section_ids(echoed), rr._failing_ids(["== verifier: make test"] + echoed))
f = [f"tests/f{i}.test.sh" for i in range(1, 7)]
P = lambda why, files=(), unplaced=(): {"why": why, "files": list(files), "unplaced": list(unplaced)}
plans = [  # (name, ids, suites, rc, the re-run command, alone_plan's want)
    ("an id", ["tests/x.py::t"], [S(f[0])], 1, "r {tests}", P("named")),
    ("an id on a killed run", ["tests/x.py::t"], [S(f[0])], 143, "r {tests}", P("named")),
    ("a killed run", [], [S(f[0])], 143, "r {tests}", P("killed")),
    ("a step that died on a signal", [], [S(f[0])], -15, "r {tests}", P("killed")),
    ("no suite", [], [], 1, "r {tests}", P("none")),
    ("a label that is no file", [], [S(f[0]), S("fast-tier map check")], 1, "r {tests}",
     P("unplaced", [f[0]], ["fast-tier map check"])),
    ("a label holding a control character", [], [S("tests/f1.test.sh\tx")], 1, "r {tests}",
     P("unplaced", [], ["tests/f1.test.sh\tx"])),
    ("five files", [], [S(x) for x in f[:5]], 1, "r {tests}", P("", f[:5])),
    ("six files", [], [S(x) for x in f], 1, "r {tests}", P("too-many", f)),
    ("six files and no command", [], [S(x) for x in f], 1, "", P("too-many", f)),
    ("no command", [], [S(f[0])], 1, "", P("no-named-rerun", [f[0]])),
    ("one file twice", [], [S(f[0]), S("./" + f[0])], 2, "r {tests}", P("", [f[0]])),
]
print([(n, rr.alone_plan(i, s, tree, rc, cmd)) for n, i, s, rc, cmd, want in plans if rr.alone_plan(i, s, tree, rc, cmd) != want])
ran = [  # (lines, alone_ran's want for tests/a.test.sh)
    (["x", "tests/a.test.sh: ok (12s)"], True), (["tests/a.test.sh: ok (0s) and more"], False),
    (["tests/b.test.sh: ok (0s)"], False), (["x tests/a.test.sh: ok (0s)"], False),
    (["tests/a.test.sh: FAILED (0s)"], False), (["tests/aXtest.sh: ok (0s)"], False), ([], False),
]
print([lines for lines, want in ran if rr.alone_ran(lines, A) is not want])
sha = "1" * 40
F = lambda rc=0, ran=True, file=A: {"file": file, "rc": rc, "ran": ran, "tests": []}
R = lambda why="", files=None, **kw: dict({"v": 1, "sha": sha, "why": why, "files": [F()] if files is None else files}, **kw)
green = [  # (name, the record, alone_green's want)
    ("one file", R(), True), ("two files", R(files=[F(), F(file=B)]), True),
    ("an rc still null", R(files=[F(), F(None, False, B)]), False), ("a string rc", R(files=[F("0")]), False),
    ("a bool rc", R(files=[F(False)]), False), ("a float rc", R(files=[F(0.0)]), False),
    ("a timeout", R(files=[F("timeout")]), False), ("a red rc", R(files=[F(1)]), False),
    ("ran false", R(files=[F(0, False)]), False), ("ran not a bool", R(files=[F(0, 1)]), False),
    ("no file", R(files=[]), False), ("an unnamed file", R(files=[F(file="")]), False),
    ("a file that is no dict", R(files=["tests/a.test.sh"]), False), ("another sha", R(sha="2" * 40), False),
    ("a cut check", R("signal"), False), ("red again", R("red-again"), False), ("not v 1", R(v=2), False),
    ("no record", None, False), ("a list", [R()], False),
]
print([n for n, rec, want in green if rr.alone_green(rec, sha) is not want], rr.alone_green(R(sha=None), None))
PY
)
ok "$(printf '%s\n' "$R14PY" | sed -n 1p)" "[]" "R14: failing_suites reads only the final list at the output's tail, drops a label's tails, and names a label's block's FAIL lines"
ok "$(printf '%s\n' "$R14PY" | sed -n 2p)" "['tests/a.py::t1', 'tests/b.py::t2'] ['tests/b.py::t2']" "R14: section_ids reads every line it is handed, past an echoed marker; _failing_ids keeps its window"
ok "$(printf '%s\n' "$R14PY" | sed -n 3p)" "[]" "R14: alone_plan, a row per why: named, killed, none, unplaced, five files a go and six too-many, no command"
ok "$(printf '%s\n' "$R14PY" | sed -n 4p)" "[]" "R14: alone_ran takes the harness's exact ok line for that file, never a prefix or another file's"
ok "$(printf '%s\n' "$R14PY" | sed -n 5p)" "[] False" "R14: alone_green is true only for this sha's finished record whose every file ran, exited an integer 0"

# ---- R15 -----------------------------------------------------------------------------------------------------
# verify --alone-rerun end to end, unslotted. One fixture repo; each arm has its own dir A: the verifier prints A/v.out
# and exits A/v.rc, and the re-run (r.sh A <file>) lists its file in A/r.args, sleeps A/r.sleep (the sleep its child,
# its pid in A/r.cpid), exits 1 when A/red.<basename> exists and prints the harness's `<file>: ok (0s)` line unless
# A/quiet exists.
echo "== r15"
LI="$HERE/../scripts/lead-integrate.py"
X="$TMP/r15"; mkdir -p "$X/repo/tests"
git -c init.defaultBranch=master init -q "$X/repo"
for i in 1 2; do echo 'exit 0' > "$X/repo/tests/f$i.test.sh"; done
git -C "$X/repo" add tests && git -C "$X/repo" -c user.name=t -c user.email=t@t commit -q -m tests
XS=$(git -C "$X/repo" rev-parse HEAD)
cat > "$X/r.sh" <<'SH'
d=$1; f=$2; echo "$f" >> "$d/r.args"
[ -f "$d/r.sleep" ] && { sleep "$(cat "$d/r.sleep")" & echo $! > "$d/r.cpid"; wait; }
[ -e "$d/red.$(basename "$f")" ] && exit 1
[ -e "$d/quiet" ] || echo "$f: ok (0s)"
exit 0
SH
# arm <name> <rc> <failed label>...: A, and a full run in this harness's shape that failed those suites.
arm() {
  A="$X/$1"; mkdir -p "$A"; O="$A/o"; echo "$2" > "$A/v.rc"; shift 2
  { for l in "$@"; do echo "$l: FAILED (0s)"; done
    for l in "$@"; do echo "== $l"; echo "== s1"; echo "FAIL - T1 in $l: expected [y] got [n]"; done
    echo; echo "make test: FAILED (1s)"; for l in "$@"; do echo "  - $l"; done; } > "$A/v.out"
}
# avbg <verify args>: the arm's verify, started in the background, its pid in vp; av waits for it (vrc its exit).
avbg() { python3 "$LI" verify --tree "$X/repo" --out "$O" --timeout "${VT:-60}" --verifier "cat '$A/v.out'; exit \$(cat '$A/v.rc')" "$@" > /dev/null 2> "$A/err" & vp=$!; }
av() { avbg "$@"; wait "$vp"; vrc=$?; }
NRX() { printf "bash '%s/r.sh' '%s' {tests}" "$X" "$A"; }
# rj <python expr over d, the arm's alone record>
rj() { python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(json.dumps(eval(sys.argv[2]), separators=(",", ":")))' "$O.alone.json" "$1" 2>/dev/null || echo "<no alone.json>"; }
sections() { grep -c '^== alone re-run: ' "$O.log" || true; }
FILES='[[f["file"], f["rc"], f["ran"]] for f in d["files"]]'

arm green 1 tests/f1.test.sh
av --alone-rerun "$(NRX)"
ok "$vrc|$(cat "$O.rc")|$(rj 'd["why"]')|$(rj "$FILES")" '1|1|""|[["tests/f1.test.sh",0,true]]' "R15: a file green alone: why '', rc 0, ran true, and the verify's rc still the verifier's 1"
ok "$(rj '[d["v"], d["sha"], d["suites"], d["files"][0]["tests"], d["unplaced"]]')" "[1,\"$XS\",[{\"label\":\"tests/f1.test.sh\",\"tests\":[\"T1 in tests/f1.test.sh\"]}],[\"T1 in tests/f1.test.sh\"],[]]" \
  "R15: … the record holds the tree's sha, the failed suite and its FAIL name"
has "$(cat "$O.log")" "== alone re-run: bash '$X/r.sh' '$A' tests/f1.test.sh" "R15: … the log names the alone re-run"
has "$(cat "$O.log")" "== alone re-run rc 0" "R15: … and closes its section"

arm again 1 tests/f1.test.sh tests/f2.test.sh; : > "$A/red.f1.test.sh"
av --alone-rerun "$(NRX)"
ok "$(cat "$O.rc")|$(rj 'd["why"]')|$(rj "$FILES")|$(sections)" '1|"red-again"|[["tests/f1.test.sh",1,false],["tests/f2.test.sh",null,false]]|1' \
  "R15: the first of two files red again ends the check: one alone section, the second left rc null"

arm second 1 tests/f1.test.sh tests/f2.test.sh; : > "$A/red.f2.test.sh"
av --alone-rerun "$(NRX)"
ok "$(rj 'd["why"]')|$(rj "$FILES")|$(sections)" '"red-again"|[["tests/f1.test.sh",0,true],["tests/f2.test.sh",1,false]]|2' \
  "R15: the first green and the second red: both run, the check red-again"

arm unplaced 1 tests/f1.test.sh "fast-tier map check"
av --alone-rerun "$(NRX)"
ok "$(rj 'd["why"]')|$(rj 'd["unplaced"]')|$(sections)" '"unplaced"|["fast-tier map check"]|0' "R15: one failed label that is no test file refuses the whole check"

arm quiet 1 tests/f1.test.sh; : > "$A/quiet"
av --alone-rerun "$(NRX)"
ok "$(rj 'd["why"]')|$(rj "$FILES")|$(sections)" '"not-run"|[["tests/f1.test.sh",0,false]]|1' "R15: an exit 0 without the harness's ok line is not-run, never green"

arm nocmd 1 tests/f1.test.sh
av --alone-rerun ''
ok "$(rj 'd["why"]')|$(rj 'd["suites"][0]["label"]')|$(rj "$FILES")|$(sections)" '"no-named-rerun"|"tests/f1.test.sh"|[["tests/f1.test.sh",null,false]]|0' \
  "R15: an empty command reads and records what failed, and re-runs nothing"

# A suite that echoes a whole verify section, its list naming a real file that is green alone, before the run's own
# list, which names a step that is no test file: the step is read by its byte offsets, so the echo moves nothing.
arm echoed 1 "fast-tier map check"
{ printf '%s\n' '== verifier: x' 'make test: FAILED (1s)' '  - tests/f1.test.sh' '== verifier rc 1'; cat "$A/v.out"; } > "$A/v.new"; mv "$A/v.new" "$A/v.out"
av --alone-rerun "$(NRX)"
ok "$(rj 'd["why"]')|$(rj 'd["unplaced"]')|$(sections)" '"unplaced"|["fast-tier map check"]|0' "R15: an echoed verify section moves nothing: the step's own list is read"

arm green0 0
av --alone-rerun "$(NRX)"
ok "$vrc|$(rj 'd["why"]')|$(rj 'd["files"]')" '0|"green"|[]' "R15: a green first run records green, nothing to confirm"

arm refused 1 tests/f1.test.sh
for bad in "--alone-rerun x" "--alone-rerun {tests}{tests}" "--alone-rerun {tests} --diff-base HEAD" "--alone-rerun {tests} --outcome"; do
  av $bad
  ok "$vrc|$([ -e "$O.rc" ] && echo rc || echo none)|$([ -e "$O.alone.json" ] && echo record || echo none)" "2|none|none" "R15: $bad → exit 2, no rc, no record"
done

# The timing paths. None ends green alone, and each leaves the verifier's own rc. The sleeps are ~53 min, so only
# verify's kill ends one; the waits are liveness bounds (300 s for the re-run's child to start, 60 s for a killed one
# to vanish), generous and never a stopwatch.
within() { local end=$((SECONDS + $1)); shift; until "$@" 2>/dev/null; do [ "$SECONDS" -ge "$end" ] && return 1; sleep 0.1; done; }
dead() { ! kill -0 "$1"; }
# reaped <pid>: gone once the pid is; a survivor is killed by that recorded pid, so the suite never leaks it.
reaped() {
  [ -n "$1" ] || { echo "no pid"; return; }
  if within 60 dead "$1"; then echo gone; else kill -KILL "$1" 2>/dev/null; echo survived; fi
}
arm notime 1 tests/f1.test.sh
THREAD_VERIFY_HARNESS_S=600 av --alone-rerun "$(NRX)"
ok "$(cat "$O.rc")|$(rj 'd["why"]')|$(rj "$FILES")|$(sections)" '1|"no-time"|[["tests/f1.test.sh",null,false]]|0' "R15: no harness time left is no-time: nothing re-run, the rc the verifier's"

arm deadline 1 tests/f1.test.sh; echo 3208 > "$A/r.sleep"
VT=2 av --alone-rerun "$(NRX)"
ok "$(cat "$O.rc")|$(rj 'd["why"]')|$(rj "$FILES")|$(sections)" '1|"timeout"|[["tests/f1.test.sh","timeout",false]]|1' "R15: a re-run past its deadline is timeout, its rc \"timeout\", the verify's rc still 1"
has "$(cat "$O.log")" "verify: alone re-run of tests/f1.test.sh timed out after 2s; killed its process group" "R15: … the log names it, never as verify's own deadline"
ok "$(tail -n 1 "$O.log")" "== alone re-run rc timeout" "R15: … and its section is closed"
ok "$(reaped "$(cat "$A/r.cpid" 2>/dev/null)")" gone "R15: … the re-run's child is gone"

arm term 1 tests/f1.test.sh; echo 3209 > "$A/r.sleep"
VT=600 avbg --alone-rerun "$(NRX)"
rerunning() { test -s "$A/r.cpid" || ! kill -0 "$vp"; }
within 300 rerunning && test -s "$A/r.cpid" && st=sleeping || st="not sleeping (verify ended, or 300 s passed)"
ok "$st" sleeping "R15: the alone re-run's child sleeps before the TERM"
kill -TERM "$vp" 2>/dev/null; wait "$vp"; vrc=$?
ok "$vrc|$(cat "$O.rc")|$(rj 'd["why"]')|$(rj "$FILES")" '143|143|"signal"|[["tests/f1.test.sh",null,false]]' "R15: a TERM during a re-run is exit 143, the record still signal, its file rc null"
ok "$(reaped "$(cat "$A/r.cpid" 2>/dev/null)")" gone "R15: … the sleeping child is gone"

# ---- R16 -----------------------------------------------------------------------------------------------------
scen r16
printf -- '---\ntags: [task, rollout]\nstatus: open\nprojects:\n  - "[[Proj]]"\nprotocol_version: 5\n---\n\n## Notes\n\nProject root: `%s`\n' "$D/repo" > "$RO"
cp "$RO" "$T/proj-rollout-2026-10-27-2.md"
BF='tests/a.test.sh'
HB=$(python3 -c 'import hashlib,sys; print(hashlib.sha256(("o/r\n" + sys.argv[1]).encode()).hexdigest()[:10])' "$BF")
FUB="proj-followup-flake-$HB"
rb() { python3 "$SCRIPT" record-baseline --rollout "$1" --sha "$SHA1" --tasks-dir "$T" --now "$NOW" "${@:2}" > "$D/out" 2> "$D/err"; rc=$?
       out=$(cat "$D/out"); err=$(cat "$D/err"); }
rb "$RO" --flake "$BF" --dry-run
ok "$rc|$(flakenotes)" "0|0" "R16: --dry-run writes no follow-up"
has "$out" "-> [[$FUB]] (a new follow-up) (dry-run)" "R16: … and says what it would file"
rb "$RO" --flake "$BF"
ok "$rc|$err|$(flakenotes)" "0||1" "R16: record-baseline files one follow-up, nothing on stderr"
ok "$(loglines "$T/$FUB.md")" "- 2026-10-27T09:00+00:00 [[$RO_SLUG]] at ${SHA1:0:12} (baseline)" "R16: … named <project>-followup-flake-<h>, with its (baseline) Flake log line"
ok "$(fm "$T/$FUB.md" status)|$(fm "$T/$FUB.md" priority)" "open|normal" "R16: … open, priority normal"
has "$(cat "$T/$FUB.md")" $'projects:\n  - "[[Proj]]"' "R16: … the rollout note's projects copied"
has "$(cat "$T/$FUB.md")" "was red in schedule's baseline capture's full run" "R16: … and its note says how it flaked: red in the full run, green alone"
has "$out" "flake: \`$BF\` in o/r at ${SHA1:0:12} ([[$RO_SLUG]], baseline) -> [[$FUB]] (filed) [written]" "R16: … one flake: line on stdout"
before=$(cat "$T/$FUB.md")
rb "$RO" --flake "$BF"
ok "$rc|$(cat "$T/$FUB.md")" "0|$before" "R16: the same rollout and sha again changes nothing"
has "$out" "[no-change]" "R16: … and says so"
rb "$T/proj-rollout-2026-10-27-2.md" --flake "$BF"
ok "$rc|$(flakenotes)|$(loglines "$T/$FUB.md" | wc -l | tr -d ' ')|$(fm "$T/$FUB.md" priority)" "0|1|2|high" "R16: a second rollout note on the same sha adds a second line: priority high"
has "$(cat "$T/$FUB.md")" "## The repo's to fix" "R16: … and the twice section"
ok "$([ -e "$THREAD_EVENTS_DIR/$RO_SLUG.jsonl" ] && echo record || echo none)" none "R16: the Run record gains no line"
rb "$RO" --flake "tests/b.test.sh" --sha nothex
ok "$rc|$(flakenotes)" "1|1" "R16: a --sha that is no hex is exit 1, nothing written"
has "$err" "ERROR: record-baseline:" "R16: … one ERROR line"

echo; [ "$fail" -eq 0 ] && echo "reconcile-rollout-flake: ALL PASS" || echo "reconcile-rollout-flake: SOME FAILED"
exit "$fail"
