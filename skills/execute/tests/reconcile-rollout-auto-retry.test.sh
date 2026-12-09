#!/usr/bin/env bash
# p16-4 (ADR 0033): execute's lead re-enters agent-fixable set-asides by itself. One decision function,
# lead-integrate.py auto_retry_verdict, which `inputs` prints to every caller (autoRetry, autoRetryWhy,
# autoRetryError, autoRetryClass, autoRetryBudget, the counters, fingerprint, autoRetryRaise, autoRetryAfter), and
# one writing verb, reconcile-rollout.py auto-retry, which re-runs the verdict before it writes: the rollout's
# `## Notes` line, the task note (hand-back's own transition, the markers, the raise) and the Run record events.
#   A1  a first and second plan-block retried, a third a take-out (no Overtime)   A2 an identical fingerprint is taken out
#   A3  a `## Needs you` question never retries, and its humanFix (reconcile-rollout-human-fix.test.sh's H4 for an own
#       run's question)   A4 every excluded kind, and each one's humanFix on the same read
#       (reconcile-rollout-human-fix.test.sh's H1, H3, H5 after a descope, H6, H7 at Integration, H8, H10's merge-task
#       text and declined merge, H11 and the autoRevise null case); merge-task's human texts 2 to 9 are rows on text 1's
#       notes   A5 merge-task's fixable exit-1 texts; A5c's no-runner and its two controls are rows on A5c-int's
#       first stop
#   A5b the fixable texts read in the reason's own cause (from its last `ERROR:` line), as the record's reasonClass
#   A6  the budget: task, rollout, rollouts.toml and built-in; invalid stamps (and their humanFix, human-fix's H12 first
#       read; the stamps 1.5, true, "2" and empty are rows on -1's note); a refused file; the assertions
#   A7  the records (the brief untouched, repair's raise regex, a re-run, a partial write)   A8 the raise
#   A9  an Integration set-aside (A9b's and A9c's reasons are rows on A9's first stop)   A10 infra blocks and their
#       cool-down (human-fix's cooling null case)
#   A11 quota blocks and theirs   A12 the budget lifetime
#   A13 the queue   A14 the Run record   A15 the pins (merge-task.sh, lead-integrate.py, execute SKILL.md, the cool-downs)
#   A16 an answered block (ADR 0035: `inputs`' answerRecorded) is never retried
#   A17 a repeat stall at Integration (ADR 0033 d4 as amended): the same held stop twice running is Lachy's, the exempt
#       routes still cool, and a kill that names no wait carries the last real reason on its second line; a first stop's
#       infra cool-down is asserted only where no other scenario pins it (a17first's check); pairs 2 to 4, b 3 and d 1,
#       2, 3 and 5 are rows on pair 1's notes, c 2 to 4 on c 1's (and its kept first stop)
#   A18 a settings block (ADR 0080): the same stop is the settings point, 22a re-enters a changed block exactly once
#       (the `re-entered` boundary in the verb's one save, a set-aside in the same minute included), an
#       unreported-context block on another head is the same stop, and a budget spent at the first sighting gets its one
#       cool-down retry free before the same stop is due, never the budget's H10 (once: a second first sighting past it
#       is H10)
# The blocks are built through the real `reconcile` (and `lead-integrate.py set-aside` for the lead's own rows). A row
# read in process (intable, p58-8) is a scenario's notes with its diagnosis swapped, read through lead-integrate.py's
# own main(); four canaries (A6, A9, A17b, A17c) check the swap against a second scenario built end to end.
# Hermetic: HOME is an empty dir of its own (rollout-settings.py reads ~/.config/thread/rollouts.toml), each
# scenario's Project root is a plain temp dir that groot makes a git checkout for mark-started (which arms the task
# window against it, p26-3, with the canary's records in a temp THREAD_GIT_ENV_DIR outside the scenario dir, so `snap`
# never sees them), and this suite reads the Run record, so it keeps its own THREAD_EVENTS_DIR per scenario and ignores
# THREAD_TEST_EVENTS_DIR. Every other git read of a root is an origin lookup, which on a plain root climbs through
# $TMP's parents, so the suite is hermetic only while mktemp's dir is outside any git checkout (reconcile-rollout.py
# drops every GIT_* before it calls git, so GIT_CEILING_DIRECTORIES cannot stop the climb). Temp notes only; no vault,
# no network.
# Usage: bash reconcile-rollout-auto-retry.test.sh   (exit 0 = pass)
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
unset $(git rev-parse --local-env-vars 2>/dev/null)
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOTDIR="$(cd "$HERE/../../.." && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
LI="$HERE/../scripts/lead-integrate.py"
MT="$HERE/../scripts/merge-task.sh"
SKILL="$HERE/../SKILL.md"
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'chmod -R u+w "$TMP" 2>/dev/null; rm -rf "$TMP"' EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
unset CLAUDE_CODE_SESSION_ID CLAUDE_CONFIG_DIR XDG_STATE_HOME
export THREAD_EVENTS_DIR="$TMP/events"   # the Run record (run_record.py, ADR 0032); each scenario points it at its own dir
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
export THREAD_HEAT_LEVEL=0   # the Heat hold's reading, pinned: a hot Mac never flips an assertion
NOW=2026-10-03T09:00:00Z
PR=https://github.com/o/r/pull/5
REVISE='revise: rejected at Integration re-review — revise on the branch, then re-integrate'
TRANSIENT='transient infrastructure failure — the agent process died mid-run on a terminal API/connection error'
A40=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa; B40=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb; C40=cccccccccccccccccccccccccccccccccccccccc

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }
hasnt() { case "$1" in *"$2"*) echo "FAIL - $3: unexpected [$2] in [$1]"; fail=1;; *) echo "ok   - $3";; esac; }

A=proj-p1-1-a
B=proj-p1-2-b
RO=proj-rollout-2026-10-03
FA='Round 1: the plan misses the migration step'
FB='Round 1: the plan still misses the rollback path'
FC='Round 1: the plan names no test for the rollback'

D=""
# scen <name>: a fresh tasks dir $D and its Project root $D/root, a plain dir. groot makes it a checkout for
# mark-started's --arm-repo (ms), the canary's arm being the one reader that needs one; every other git read of the
# root is an origin lookup, which a plain dir answers as an empty repo does (no origin).
scen() {
  D="$TMP/$1"; mkdir -p "$D/root"; echo "== $1"
  export THREAD_EVENTS_DIR="$D/events" THREAD_GIT_ENV_DIR="$TMP/git-env/$1"
  rm -rf "$HOME/.config"
}
# mkro [frontmatter lines...] — the rollout note: Project root $D/root, a queue, an empty ## Notes section
mkro() {
  { printf -- '---\ntags: [task, rollout]\nstatus: in_progress\nprotocol_version: 5\nparallel_ceiling: 3\nprojects:\n  - "[[Proj]]"\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s/root`\n\n## Queue\n\n- [[%s]]\n- [[%s]]\n' "$D" "$A" "$B"; } > "$D/$RO.md"
}
# mkt <slug> <status> [frontmatter lines...] — a task note linked to the rollout, with a brief
mkt() {
  local s="$1" st="$2"; shift 2
  { printf -- '---\ntags: [task]\nstatus: %s\nscope: cross-cutting\nrollout: "[[%s]]"\n' "$st" "$RO"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\n**Do.**\n\n- add the migration\n- consider a rollback path\n'; } > "$D/$s.md"
}
fm() { grep -m1 "^$2:" "$D/$1.md" || echo "<none>"; }
setfm() {  # setfm <slug> <key> <value>: replace or add a frontmatter line
  python3 - "$D/$1.md" "$2" "$3" <<'PY'
import re, sys
p, k, v = sys.argv[1:]
t = open(p).read()
head, body = t.split("\n---\n", 1)
lines = head.split("\n")
idx = [i for i, l in enumerate(lines) if re.match(r"^%s:" % re.escape(k), l)]
if idx:
    lines[idx[0]] = "%s: %s" % (k, v)
else:
    lines.append("%s: %s" % (k, v))
open(p, "w").write("\n".join(lines) + "\n---\n" + body)
PY
}
body() { python3 -c 'import sys; print(open(sys.argv[1]).read().split("\n---\n", 1)[1], end="")' "$D/$1.md"; }
sec() { awk -v h="$2" '$0==h{on=1; next} on && /^## /{exit} on{print}' "$D/$1.md"; }
# row <slug> <status> <blockerDiagnosis> [extra json object merged in]
row() {
  python3 -c 'import json,sys
s, st, d = sys.argv[1:4]
r = {"slug": s, "scope": "cross-cutting", "status": st, "prUrl": "", "blockerDiagnosis": d}
if len(sys.argv) > 4: r.update(json.loads(sys.argv[4]))
print(json.dumps({"rolloutSlug": "ro", "tasks": [r]}))' "$@"
}
rec() { python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "${2:-2026-10-03T08:00:00Z}" <<<"$1" >/dev/null; }
# lead <slug> <kind> <reason> [now]: the lead's own set-aside row (lead-integrate.py set-aside), reconciled
lead() { printf '%s' "$3" | python3 "$LI" set-aside --note "$D/$1.md" --kind "$2" | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "${4:-2026-10-03T08:00:00Z}" >/dev/null; }
inp() { python3 "$LI" inputs --note "$D/$1.md" --now "${INOW:-$NOW}" "${@:2}"; }
ar() { out=$(python3 "$SCRIPT" auto-retry --tasks "$1" --rollout "$D/$RO.md" --tasks-dir "$D" --now "${ANOW:-$NOW}" "${@:2}" 2>&1); rc=$?; }
# groot: make $D/root a git checkout (on master, no commits), once.
groot() { [ -d "$D/root/.git" ] || git -c init.defaultBranch=master init -q "$D/root"; }
# ms <slug> [now]: the lead's mark-started, which arms the task window (p26-3) against $D/root; a refusal fails loudly.
ms() {
  local o
  groot
  o=$(python3 "$SCRIPT" mark-started --tasks "$1" --tasks-dir "$D" --now "${2:-$NOW}" --arm-repo "$D/root" --arm-default master 2>&1) \
    || { echo "FAIL - mark-started $1 exited $?: $o"; fail=1; }
}
nxt() { python3 "$SCRIPT" next --rollout "$D/$RO.md" --tasks-dir "$D" --now "$NOW" --running "$1" --dry-run 2>/dev/null; }
j() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); v=eval(sys.argv[1]); print(v if isinstance(v, str) else json.dumps(v, separators=(",", ":"), sort_keys=True))' "$2"; }
# hf <inputs json>: [act, handBack, raise] of humanFix, or null
hf() { j "$1" '[d["humanFix"]["act"], d["humanFix"]["handBack"], d["humanFix"]["raise"]] if d["humanFix"] else None'; }
fix() { j "$1" "d['humanFix']['$2'] if d['humanFix'] else None"; }
# intable <base dir> [args…] <<'PY' … PY: a table of `inputs` reads in one process (p58-8). The prelude loads
# lead-integrate.py once and copies the base's three notes to a dir of its own under $TMP (the base is never written);
# the body (its args in ARGS, never in its source) builds each row's note there and reads it with `li.main(["inputs",
# …])`, the verb's own entry. derive((old, new), …, base=): the base notes (or another dir's) with each old diagnosis
# swapped for its new one, text and run-marker sha (`rr._sha12(rr._normalise(…))`) alike, refused unless each old one
# sits exactly once in the task note and inside no other; diag() and own() build a diagnosis as set-aside does (an
# Integration row, an own run).
# put(text): a task note as given. canary(label, real dir, (old, new)…, base=): a scenario's own notes equal the base's
# derived ones (the Project root line aside), so a derivation that drifts from what the engine writes turns red.
IFS= read -r -d '' INPY <<'PY' || true
import contextlib, importlib.util, io, json, os, re, shutil, sys, tempfile
LI, SRC, A, B, RO, TMP = sys.argv[1:7]
ARGS = sys.argv[7:]
_spec = importlib.util.spec_from_file_location("lead_integrate", LI)
li = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(li)
rr = li.rr
WORK = tempfile.mkdtemp(prefix="intable-", dir=TMP)
for _s in (A, B, RO):
    if os.path.exists(os.path.join(SRC, _s + ".md")):
        shutil.copyfile(os.path.join(SRC, _s + ".md"), os.path.join(WORK, _s + ".md"))
TASK, ROLL = os.path.join(WORK, A + ".md"), os.path.join(WORK, RO + ".md")
def read(d, slug):
    with open(os.path.join(d, slug + ".md"), encoding="utf-8") as f:
        return f.read()
BASE, BASE_RO = read(SRC, A), read(SRC, RO)
bad = 0
def show(v):
    return v if isinstance(v, str) else json.dumps(v, separators=(",", ":"), sort_keys=True)
def ok(got, want, label):
    global bad
    if show(got) == want:
        print("ok   - " + label)
    else:
        print("FAIL - %s: expected [%s] got [%s]" % (label, want, show(got))); bad = 1
def has(got, want, label):
    global bad
    if want in show(got):
        print("ok   - " + label)
    else:
        print("FAIL - %s: [%s] not in [%s]" % (label, want, show(got))); bad = 1
def sha(diagnosis):
    return rr._sha12(rr._normalise(diagnosis))
def diag(reason):
    return li.integration_marker("set-aside", reason, [])
def own(reason):
    return li.own_run_diagnosis(reason)
def swap(task, roll, pairs):
    olds = [o for o, _ in pairs]
    for o in olds:
        if task.count(o) != 1 or olds.count(o) != 1 or any(o != p and o in p for p in olds):
            print("FAIL - intable: derive: the old diagnosis %r is not once in the base note, or sits inside another" % o)
            sys.exit(1)
    for i, (o, _) in enumerate(pairs):
        task, roll = (t.replace(o, "\0%d\0" % i).replace(sha(o), "\1%d\1" % i) for t in (task, roll))
    for i, (_, n) in enumerate(pairs):
        task, roll = (t.replace("\0%d\0" % i, n).replace("\1%d\1" % i, sha(n)) for t in (task, roll))
    return task, roll
def write(task, roll):
    for p, t in ((TASK, task), (ROLL, roll)):
        with open(p, "w", encoding="utf-8") as f:
            f.write(t)
def derive(*pairs, base=None):
    write(*swap(BASE, BASE_RO, pairs) if base is None else swap(read(base, A), read(base, RO), pairs))
def put(text):
    write(text, BASE_RO)
def inputs(now, *extra):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = li.main(["inputs", "--note", TASK, "--now", now, *extra])
    return json.loads(buf.getvalue()) if rc == 0 else {"exit": rc}
def canary(label, real, *pairs, base=SRC):
    root = lambda t: re.sub(r"(?m)^Project root: `[^`]*`$", "Project root: <root>", t)
    task, roll = swap(read(base, A), read(base, RO), pairs)
    ok([read(real, A) == task, root(read(real, RO)) == root(roll)], "[true,true]", label)
PY
intable() { local dir="$1"; shift; python3 -c "$INPY"$'\n'"$(cat)"$'\nsys.exit(1 if bad else 0)' "$LI" "$dir" "$A" "$B" "$RO" "$TMP" "$@" || fail=1; }
# keep <name>: the scenario's notes as they stand, for a table that reads them later ($TMP/kept/<name>, outside $D)
keep() { mkdir -p "$TMP/kept/$1" && cp "$D"/*.md "$TMP/kept/$1/"; }
snap() { (cd "$D" && find . -path ./events -prune -o -type f -print | LC_ALL=C sort | while read -r f; do printf '%s\n' "$f"; cat "$f"; done) | shasum | cut -c1-40; }
sha12() { python3 -c 'import hashlib,sys; print(hashlib.sha256(sys.argv[1].encode()).hexdigest()[:12])' "$1"; }
# The Run record: cnt = its line count; since <n> [expr] = each later line as kind:task (or expr over d)
cnt() { [ -f "$THREAD_EVENTS_DIR/$RO.jsonl" ] && wc -l < "$THREAD_EVENTS_DIR/$RO.jsonl" | tr -d ' ' || echo 0; }
since() {
  [ -f "$THREAD_EVENTS_DIR/$RO.jsonl" ] || { echo ""; return; }
  tail -n +"$(( $1 + 1 ))" "$THREAD_EVENTS_DIR/$RO.jsonl" | python3 -c 'import json,sys
e = sys.argv[1] if len(sys.argv) > 1 else None
out = []
for l in sys.stdin:
    d = json.loads(l)
    out.append(json.dumps(eval(e), separators=(",", ":"), sort_keys=True) if e else "%s:%s" % (d["kind"], d.get("task") or "-"))
print(" ".join(out))' "${@:2}"
}
lastev() { python3 -c 'import json,sys
for l in reversed(open(sys.argv[1]).read().splitlines()):
    d = json.loads(l)
    if d["kind"] == sys.argv[2]:
        print(json.dumps(eval(sys.argv[3]), separators=(",", ":"), sort_keys=True)); break' "$THREAD_EVENTS_DIR/$RO.jsonl" "$1" "$2"; }
notes_lines() { sec "$RO" '## Notes' | grep -c "auto-retry: \[\[$1\]\]"; }
# planblock <slug> <feedback> [now]: a running task (in_progress, owner) plan-blocks through the real reconcile
planblock() { setfm "$1" status in_progress; setfm "$1" owner execute-test; rec "$(row "$1" plan-blocked "$2")" "${3:-2026-10-03T08:00:00Z}"; }
SHA_A=$(sha12 "$FA"); SHA_B=$(sha12 "$FB"); SHA_C=$(sha12 "$FC")
S_NOW="2026-10-03T09:00+00:00"   # NOW as _stamp writes it: an auto-retry line's stamp and its auto_retry_at

# ── A1: a first and second plan-block retried automatically; the third stops (the spec's queue test) ────────────
scen a1
mkro
mkt "$A" in_progress "owner: execute-test"
mkt "$B" open
planblock "$A" "$FA"
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryWhy"], d["autoRetryError"], d["autoRetryClass"], d["autoRetriesUsed"], d["quotaRetriesUsed"]]')" \
  '[true,"",null,"agent",0,0]' "A1: inputs → autoRetry true, class agent, used 0"
ok "$(j "$I" 'd["autoRetryBudget"]')" '{"autoRetries":{"source":"built-in","value":2},"maxReviewRounds":{"source":"built-in","value":4},"overtimeRuns":{"source":"built-in","value":3}}' \
  "A1: the budget resolves to the built-ins (2, 4 rounds, and an Overtime of 3)"
ok "$(j "$I" 'd["fingerprint"]')" "$SHA_A" "A1: the fingerprint is the Plan-blocked run-1 marker sha"
ok "$(grep -c "<!-- run 1 end sha=$SHA_A -->" "$D/$A.md")" 1 "A1: (the marker carries that sha)"
ok "$(j "$I" '[d["autoRetryRaise"], d["autoRetryAfter"]]')" '[null,null]' "A1: no raise, no cool-down"
M=$(cnt)
ar "$A" --auto-retries 2 --fingerprint "$SHA_A"
ok "$rc" 0 "A1: auto-retry exits 0"
ok "$out" "$A: auto-retry 1/2 (plan; feedback $SHA_A) plan-blocked->in_progress [written]" "A1: one stdout line"
ok "$(fm "$A" status)|$(fm "$A" owner)|$(fm "$A" handed_back)" "status: in_progress|<none>|handed_back: 2026-10-03T09:00+00:00" \
  "A1: hand-back's own transition (in_progress, owner: cleared, handed_back:)"
ok "$(fm "$A" auto_retries_used)|$(fm "$A" auto_retry_sha)|$(fm "$A" auto_retry_at)|$(fm "$A" quota_retries_used)" \
  "auto_retries_used: 1|auto_retry_sha: $SHA_A|auto_retry_at: 2026-10-03T09:00+00:00|<none>" "A1: used 1, sha A, auto_retry_at; no quota counter"
ok "$(sec "$RO" '## Notes' | grep 'auto-retry:')" "- $S_NOW auto-retry: [[$A]] 1/2 (plan; feedback $SHA_A)" "A1: one rollout ## Notes line, in the exact format (stamped with its auto_retry_at)"
ok "$(since "$M")" "auto-retry:$A" "A1: one auto-retry event"
ok "$(lastev auto-retry '[d["stage"], d["setAsideAt"], d["retryClass"], d["used"], d["budget"], d["fingerprint"]]')" \
  "[\"plan\",\"run\",\"agent\",1,2,\"$SHA_A\"]" "A1: its fields"
NX=$(nxt "")
ok "$(j "$NX" '[d["restart"], d["halt"]]')" "[[\"$A\"],null]" "A1: next --running \"\" restarts it; no halt"
# the second block: B → retry 2
ms "$A"
planblock "$A" "$FB" 2026-10-03T09:10:00Z
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetriesUsed"], d["fingerprint"]]')" "[true,1,\"$SHA_B\"]" "A1 re-block B: autoRetry true, used 1, fingerprint B"
ar "$A" --auto-retries 2 --fingerprint "$SHA_B"
ok "$rc|$out" "0|$A: auto-retry 2/2 (plan; feedback $SHA_B) plan-blocked->in_progress [written]" "A1 re-block B: retry 2/2"
ok "$(fm "$A" auto_retries_used)|$(fm "$A" auto_retry_sha)" "auto_retries_used: 2|auto_retry_sha: $SHA_B" "A1: used 2, sha B"
ok "$(notes_lines "$A")" 2 "A1: two Notes lines"
# the third block: C → the budget spent and (overtime_runs: 0) no Overtime: a take-out, so the verb writes nothing
# (reconcile-rollout-overtime.test.sh runs the Overtime and the take-out)
ms "$A"
planblock "$A" "$FC" 2026-10-03T09:20:00Z
setfm "$A" overtime_runs 0
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryWhy"], d["autoRetriesUsed"], d["takeOut"]["cause"]]')" \
  '[false,"budget: 2/2 used; overtime 0/0 used: the lead takes it out",2,"spent"]' "A1 re-block C: autoRetry false, the budget spent: a take-out"
before=$(snap); M=$(cnt)
ar "$A" --auto-retries 2 --fingerprint "$SHA_C"
ok "$rc" 1 "A1 third: the verb exits 1"
has "$out" "ERROR: auto-retry: $A: not auto-retryable: budget: 2/2 used; overtime 0/0 used: the lead takes it out; nothing written" "A1 third: one ERROR line"
ok "$(snap)" "$before" "A1 third: both notes byte-identical"
ok "$(since "$M")" "" "A1 third: nothing recorded"
setfm "$B" status done
NX=$(nxt "")
ok "$(j "$NX" '[d["halt"], [e["slug"] for e in d["setAside"]]]')" "[\"stuck\",[\"$A\"]]" "A1: every set-aside exhausted (and nothing else to start) → halt stuck"

# ── A2: an identical fingerprint stops at once ─────────────────────────────────────────────────────────────
scen a2
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
ar "$A"
ok "$rc" 0 "A2: the first retry (no assertions passed) exits 0"
ms "$A"
planblock "$A" "$FA" 2026-10-03T09:10:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 1 "A2: reconcile wrote no new run for the identical feedback"
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryWhy"], d["fingerprint"], d["autoRetriesUsed"]]')" \
  "[false,\"same feedback as the block last re-entered: the lead takes it out\",\"$SHA_A\",1]" "A2: autoRetry false at once, with budget left (a take-out, ADR 0070)"
before=$(snap)
ar "$A"
ok "$rc|$(snap)" "1|$before" "A2: the verb exits 1 and writes nothing"
has "$out" "same feedback as the block last re-entered" "A2: the ERROR names why"

# ── A3: a `## Needs you` question never retries, with budget left ───────────────────────────────────────────
scen a3
mkro; mkt "$A" open; mkt "$B" open
ASK='{"needsHuman":"Which API key?"}'
ASK_RB="{\"prUrl\":\"$PR\",\"reviewHistory\":[{\"round\":1,\"feedback\":[\"x\"]}],\"needsHuman\":\"Which API key?\"}"
for st in plan-blocked blocked review-blocked; do
  mkt "$A" in_progress "owner: execute-test" "pr: $PR"
  extra=$ASK; [ "$st" = review-blocked ] && extra=$ASK_RB
  rec "$(row "$A" "$st" "the feedback" "$extra")"
  I=$(inp "$A")
  ok "$(j "$I" '[d["status"], d["autoRetry"], d["autoRetryWhy"], d["autoRetriesUsed"], d["humanFix"]["act"], d["humanFix"]["handBack"], d["humanFix"]["raise"], d["humanFix"]["detail"]]')" \
    "[\"$st\",false,\"needs a human: the note's ## Needs you question\",0,\"answer the question\",true,null,\"Which API key?\"]" \
    "A3 $st: needsHuman → false, budget untouched; humanFix H4, handBack true, the question its detail"
  before=$(snap); ar "$A"
  ok "$rc|$(snap)" "1|$before" "A3 $st: the verb exits 1, nothing written"
done

# ── A4: each excluded kind never retries, and the verb writes nothing ──────────────────────────────────────
# Each scenario also reads its block's humanFix, the H row reconcile-rollout-human-fix.test.sh names for it (H1, H3,
# H5, H6, H7, H8, H10, H11 and the autoRevise null case), on the same `inputs` read.
# excluded <label> <expected why fragment> [expected verb exit]: its read stays in I (no --repo)
excluded() {
  I=$(inp "$A")
  ok "$(j "$I" 'd["autoRetry"]')" false "A4 $1: autoRetry false"
  has "$(j "$I" 'd["autoRetryWhy"]')" "$2" "A4 $1: why names it"
  before=$(snap); M=$(cnt)
  ar "$A"
  ok "$rc|$(snap)|$(since "$M")" "${3:-1}|$before|" "A4 $1: the verb exits ${3:-1}, writes and records nothing"
}
scen a4-gate
mkro; mkt "$A" in_progress "owner: execute-test"; mkt "$B" open
GATED='{"gatedInputs":["spend: Replicate — cap USD 5","credential: a token"]}'
rec "$(row "$A" gate-pending "" "$GATED")"
excluded gate-pending "gate-pending: sign-off is the human's"
ok "$(hf "$I")" '["sign off gated input",false,null]' "H1: a gate"
ok "$(fix "$I" detail)|$(fix "$I" label)" "spend: Replicate — cap USD 5; credential: a token|(gate-pending)" "H1: the pending gates, label (gate-pending)"

scen a4-race
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
printf '\n## Race log\n\n- 2026-10-03T08:30+00:00 [[%s]] RACE: PR #5 merged as x\n' "$A" >> "$D/$RO.md"
excluded RACE "RACE undecided" 2
ok "$(hf "$I")" '["decide RACE",false,null]' "H3: an undecided RACE"
ok "$(fix "$I" detail)" "- 2026-10-03T08:30+00:00 [[$A]] RACE: PR #5 merged as x" "H3 RACE: the Race log line"
has "$out" "ERROR: auto-retry: [[$A]] RACE undecided: no \"repair: [[$A]] RACE decided:\" line on $RO" "A4 RACE: hand-back's ERROR line, for auto-retry"

scen a4-unverified
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "UNVERIFIED: PR #5 merged as abc; not verifiable yet; re-run to verify"
excluded UNVERIFIED "UNVERIFIED undecided" 2
ok "$(hf "$I")" '["decide UNVERIFIED",false,null]' "H3: an undecided UNVERIFIED"
has "$(fix "$I" detail)" "UNVERIFIED: PR #5 merged as abc" "H3 UNVERIFIED: its line"

scen a4-branch-gone
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "origin/audit-fix/p1-1-a does not exist — the PR branch is gone"
excluded "branch gone" "the PR branch is gone"
ok "$(hf "$I")|$(fix "$I" detail)" '["restore, recut or defer",false,null]|origin/audit-fix/p1-1-a does not exist — the PR branch is gone' "H8: the branch is gone"

# merge-task's exit-1 texts that need a human (each pinned against merge-task.sh in A15)
HUMAN_TEXTS=(
  "ERROR: PR #5 is 'CLOSED' (not OPEN/MERGED) — nothing was merged. Resolve manually."
  "ERROR: PR #5's head branch audit-fix/p1-1-a is not on origin (PR head $A40): merge-task merges only a same-repo head"
  "ERROR: PR #5 targets 'release', not the default branch 'main' — nothing was merged."
  "ERROR: merge queue required on main: merge-task cannot pin the base — nothing was merged."
  "ERROR: PR #5 is BLOCKED but required checks are already green — a NON-check gate is in the way"
  "ERROR: GitHub refused to merge PR #5: Repository rule violations found — nothing was merged."
  "ERROR: gh reported success but PR #5 is not confirmed merged (queued or auto-merge?); auto-merge disable ok"
  "ERROR: PR #5 stays BEHIND although origin/main is still the integrated base $B40 — nothing was merged."
  "ERROR: PR #5 unexpected mergeStateStatus='DRAFT' — nothing was merged."
)
# Text 1 end to end (the verb's refusal, H10); texts 2 to 9 are rows on its notes, read in process.
scen a4-merge-task-1
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" own "merge-task: ${HUMAN_TEXTS[0]}"
excluded "merge-task text 1" "merge-task needs a human: merge-task: ${HUMAN_TEXTS[0]}"
ok "$(hf "$I")" '["hand back or defer",true,null]' "H10: merge-task's human text"
intable "$D" "$NOW" "${HUMAN_TEXTS[@]}" <<'PY'
now, first, texts = ARGS[0], ARGS[1], ARGS[2:]
for i, text in enumerate(texts, 2):
    derive((own("merge-task: " + first), own("merge-task: " + text)))
    I = inputs(now)
    ok(I.get("autoRetry"), "false", "A4 merge-task text %d: autoRetry false" % i)
    has(I.get("autoRetryWhy"), "merge-task needs a human: merge-task: " + text, "A4 merge-task text %d: why names it" % i)
PY

scen a4-declined
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "merge declined at the --gated hold"
excluded declined "merge declined at the --gated hold"
ok "$(hf "$I")" '["hand back or defer",true,null]' "H10: a declined merge"

scen a4-review-no-pr
mkro; mkt "$A" review "review_rounds_used: 1"; mkt "$B" open
excluded "review with no pr:" "approved without a PR"
ok "$(hf "$I")|$(fix "$I" label)" '["hand back or defer",true,null]|(review, no PR)' "H11: a code-writing review with no PR"

scen a4-integration-no-pr
mkro; mkt "$A" in_progress "owner: execute-test"; mkt "$B" open
rec "$(row "$A" blocked 'integration: base moved before the merge 4 times in a row')"
ok "$(j "$(nxt "")" '[e["setAsideAt"] for e in d["setAside"]]')" '["integration"]' "A4: (set aside at Integration)"
excluded "Integration with no pr:" "set aside at Integration with no pr:"
ok "$(hf "$I")" '["restore, recut or defer",false,null]' "H6: at Integration with no pr:, never hand-back"
ok "$(fix "$I" detail)" "base moved before the merge 4 times in a row; restore finds its branch's PR (repair § 4), and a MERGED one is § 3c's PR-less merge" "H6: the block's first line, then § 4 and § 3c"

# p17-1's prUrlError: a pr: the engine refuses, on a way back that launches on it (here at Integration), is a human's:
# no launch goes ahead on it, so a hand-back alone never moves it (`inputs`' humanFix H7, `fix the note's pr: or defer`).
# The verb reads the pr: against the rollout's Project root, the lead's `inputs --repo <repoPath>`, so the two agree.
scen a4-pr-url-error
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "merge-task exit 8 three times: origin unreachable"
setfm "$A" pr '"#5"'
excluded "a bare #5 and no GitHub origin (prUrlError)" "the note's pr: gives no PR URL the engine takes"
I=$(inp "$A" --repo "$D/root")
ok "$(j "$I" '[d["autoRetry"], d["prUrlError"] != ""]')" '[false,true]' \
  "A4 prUrlError: inputs --repo <a Project root with no GitHub origin> → autoRetry false"
ok "$(hf "$I")" "[\"fix the note's pr: or defer\",false,null]" "H7: at Integration, handBack false"
ok "$(fix "$I" detail)" "$(j "$I" 'd["prUrlError"]')" "H7: its detail is prUrlError"
git init -q "$D/root" && git -C "$D/root" remote add origin https://github.com/o/r
ok "$(j "$(inp "$A" --repo "$D/root")" '[d["autoRetry"], d["prUrl"], d["prUrlError"]]')" "[true,\"$PR\",\"\"]" \
  "A4 prUrlError control: a GitHub origin builds the PR URL → autoRetry true"
ar "$A"
ok "$rc|$(fm "$A" status)" "0|status: review" "A4 prUrlError control: the verb reads the same Project root, so it agrees: exit 0, back to review"

scen a4-autorevise
mkro; mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
DIAG="$REVISE

Round 1 (Integration) rejection:
- the merge dropped the retry guard"
EXTRA="{\"prUrl\":\"$PR\",\"reviewHistory\":[{\"round\":1,\"stage\":\"integration\",\"feedback\":[\"the merge dropped the retry guard\"]}],\"integration\":{\"outcome\":\"rejected\",\"path\":\"judge-only\",\"headSha\":\"$B40\",\"baseSha\":\"$C40\",\"anchor\":{\"headSha\":\"$A40\"},\"metrics\":{\"startedAt\":\"2026-10-03T07:00:00Z\"}}}"
rec "$(row "$A" blocked "$DIAG" "$EXTRA")"
ok "$(j "$(inp "$A" --max-review-rounds 4)" '[d["autoRevise"], d["humanFix"]]')" '[true,null]' "A4: (inputs --max-review-rounds 4 → autoRevise true); null: autoRevise"
excluded "autoRevise true" "autoRevise: step 1.2's seeded revise owns it"

scen a4-descoped
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
printf '\n## Scope decision (automatic)\n\n- descoped (automatic) 2026-10-03T07:00+00:00, Plan-blocked feedback run 1: "x" is optional in the brief\n<!-- descope run=1 part=%s mode=optional -->\n' "$(sha12 x)" >> "$D/$A.md"
excluded "plan-blocked after a descope" "plan-blocked again after an automatic descope"
ok "$(hf "$I")" '["decide scope or defer",true,null]' "H5: plan-blocked after a descope"
ok "$(fix "$I" detail)" "plan-blocked again after an automatic descope (Plan-blocked feedback run 1)" "H5: its detail"
setfm "$A" descope_armed 2026-10-03T07:00+00:00
ok "$(j "$(inp "$A")" 'd["autoRetry"]')" true "A4 control: with descope_armed: standing (the descope's own hand-back pending) it is retryable"

# ── A5: merge-task's fixable exit-1 texts retry, at the task's own run ──────────────────────────────────────
i=0
for text in "ERROR: PR #5 has a MERGE CONFLICT with main (mergeStateStatus=DIRTY) on the integrated base — nothing was merged." \
            "ERROR: a REQUIRED check FAILED on PR #5 (Ralph passed locally, but remote CI is red):"; do
  i=$((i+1)); scen "a5-$i"
  mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
  lead "$A" own "merge-task: $text"
  I=$(inp "$A")
  ok "$(j "$I" '[d["autoRetry"], d["autoRetryClass"]]')" '[true,"agent"]' "A5 ${text:10:20}: autoRetry true"
  ar "$A"
  ok "$rc|$(fm "$A" status)" "0|status: in_progress" "A5 ${text:10:20}: its own run (in_progress)"
  has "$out" "(integrate; feedback " "A5: the stage is integrate (merge-task's exit 1, ADR 0032's table)"
  ok "$(lastev auto-retry '[d["stage"], d["setAsideAt"]]')" '["integrate","run"]' "A5: stage integrate, setAsideAt run"
done

# A5b (ADR 0068 d4): the fixable texts are read in the reason's own cause (reconcile-rollout.py _merge_task_cause: from
# its last `ERROR:` line to the end), the same text the record's reasonClass reads (reconcile-rollout-record.test.sh
# 12d). merge-task.sh prints its red-check line before each infra rerun, so a reason the lead kept whole (the mark, a
# rerun, then a different stop) is that later stop's, a human's, never a retry; the mark again as the last `ERROR:` line
# is still the red check's, and retries.
RERUN=$'  infra-classify: only setup/infra steps failed — transient flake. Re-running failed jobs:\n    - Set up job\n  infra rerun 1/2 triggered — re-watching required checks…'
RED=$'merge-task: ERROR: a REQUIRED check FAILED on PR #5 (Ralph passed locally, but remote CI is red):\n'"$RERUN"
NEVER="$RED"$'\nERROR: required checks never appeared for PR #5 — no CI runs in flight on its head SHA, nothing is coming'
GATE="$RED"$'\nERROR: PR #5 is BLOCKED but required checks are already green — a NON-check gate is in the way'
AGAIN="$RED"$'\nERROR: a REQUIRED check FAILED on PR #5 (Ralph passed locally, but remote CI is red):\n  infra-classify: a genuine (non-infra) step failed — HALTING (fail-closed). Failed steps:\n  Diagnose: gh pr checks 5 -R o/r — push a fix to the branch, re-integrate, then re-run merge-task.sh.'
# (The mark, a rerun, then checks that never appeared is GitHub's stop, no human's: A5c-own reads it infra, ADR 0069.)
for c in "gate|$GATE|ERROR: PR #5 is BLOCKED but required checks are already green — a NON-check gate"; do
  name=${c%%|*}; rest=${c#*|}; reason=${rest%|*}; stop=${rest##*|}
  scen "a5b-$name"
  mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
  lead "$A" own "$reason"
  I=$(inp "$A")
  ok "$(j "$I" 'd["autoRetry"]')" false "A5b $name: the mark, a rerun, then a later stop: autoRetry false"
  has "$(j "$I" 'd["autoRetryWhy"]')" "merge-task needs a human: $stop" "A5b $name: spent as merge-task needs a human, naming the later stop"
  ok "$(j "$I" '[d["humanFix"]["act"], d["humanFix"]["handBack"]]')" '["hand back or defer",true]' "A5b $name: H10"
  before=$(snap); M=$(cnt)
  ar "$A"
  ok "$rc|$(snap)|$(since "$M")" "1|$before|" "A5b $name: the verb exits 1, writes and records nothing"
done
scen a5b-again
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" own "$AGAIN"
ok "$(j "$(inp "$A")" '[d["autoRetry"], d["autoRetryClass"]]')" '[true,"agent"]' "A5b again (control): the mark as the last ERROR: line retries"
ar "$A"
ok "$rc|$(fm "$A" status)" "0|status: in_progress" "A5b again: its own run (in_progress)"
for frag in "triggered — re-watching required checks" "required checks never appeared for PR #"; do
  ok "$(grep -c -F -- "$frag" "$MT" | awk '{print ($1 > 0)}')" 1 "A5b: \"$frag\" is merge-task.sh's text"
done

# A5c (ADR 0069 d3): merge-task's GitHub-side exit 1 (required checks that never appeared, no red check in its own cause)
# is no code fix's and no human's: the lead sets it aside at Integration (`merge-task exit 1, GitHub-side: `), and it
# retries as infra, after the cool-down, within the budget; never `merge-task needs a human`.
GH_NEVER="ERROR: required checks never appeared for PR #5 — no CI runs in flight on its head SHA, nothing is coming"
scen a5c-int
mkro; mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "merge-task exit 1, GitHub-side: $GH_NEVER"
I=$(INOW=2026-10-03T08:05:00Z inp "$A")
ok "$(j "$I" '[d["autoRetryClass"], d["autoRetry"], d["autoRetryAfter"]]')" '["infra",false,"2026-10-03T08:15+00:00"]' \
  "A5c-int: the GitHub-side exit 1 at Integration → infra, cooling 15 minutes"
ok "$(j "$I" 'd["humanFix"]')" null "A5c-int: no human fix while it cools"
# A5c-no-runner (ADR 0069, amended 2026-11-11): merge-task's exit-4 no-runner set-aside is infra too: no code fix clears
# it and a runner coming back does, so it cools down on its first block; a second naming the same job, its minutes and
# ids aside, is the settings point: merge-settings.py frees it (ADR 0080, A18), never a cool-down again.
# The controls: a non-check gate, and a `ci<TAB>fail` cell after the never-appeared line, as the flattened one-line
# reason carries it. These three are rows on a5c-int's first stop, read in process (kept for A9's canary too).
GH_FAIL="$GH_NEVER ci"$'\t'"fail"$'\t'"1m"$'\t'"https://github.com/o/r/actions/runs/7/job/8"
keep a5c-first
intable "$D" "merge-task exit 1, GitHub-side: $GH_NEVER" "$NOW" \
  "gate|merge-task exit 1, GitHub-side: ERROR: PR #5 is BLOCKED but required checks are already green — a NON-check gate is in the way" \
  "fail|merge-task exit 1, GitHub-side: $GH_FAIL" <<'PY'
first, now, rows = ARGS[0], ARGS[1], ARGS[2:]
derive((diag(first), diag('integration: no-runner: required job "self-hosted" queued 47 minutes with no runner (run 7, job 8)')))
I = inputs("2026-10-03T08:05:00Z")
ok([I["autoRetryClass"], I["autoRetry"], I["autoRetryAfter"], I["humanFix"]], '["infra",false,"2026-10-03T08:15+00:00",null]',
   "A5c-no-runner: a required job no runner took → infra, cooling 15 minutes, no human fix")
for r in rows:
    name, reason = r.split("|", 1)
    derive((diag(first), diag(reason)))
    ok(inputs(now)["autoRetryClass"], "agent", "A5c-int control (%s): no GitHub-side stop behind the opening → agent" % name)
PY
ANOW=2026-10-03T08:15:00Z ar "$A"
ok "$rc|$(fm "$A" status)|$(fm "$A" ready)" "0|status: review|ready: 2026-10-03T08:15+00:00" "A5c-int: past the cool-down → review, ready: restamped"
ok "$(lastev auto-retry '[d["stage"], d["setAsideAt"], d["retryClass"]]')" '["integrate","integration","infra"]' \
  "A5c-int: stage integrate, setAsideAt integration, retryClass infra"
scen a5c-int-spent
mkro; mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "merge-task exit 1, GitHub-side: $GH_NEVER"
setfm "$A" auto_retries_used 2
I=$(INOW=2026-10-03T11:59:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryAfter"], d["humanFix"]]')" '[false,"2026-10-03T12:00+00:00",null]' \
  "A5c-int: the budget still bounds it: past it the Overtime's 240-minute cool-down (ADR 0070 d3), no humanFix"
# A5c-cancel (ADR 0073 d4): merge-task's CANCELLED required check (a CI timeout, after its one re-run) is GitHub's stop
# too: set aside at Integration with the GitHub-side opening, it retries as infra after the cool-down, never a human's.
GH_CANCEL="ERROR: a REQUIRED check was CANCELLED on PR #5: a CI timeout or another stop on GitHub's side, no test failed; cancelled again after 1 re-run of its failed jobs: ci (run 7). Nothing was merged (ADR 0073 d4: GitHub-side, the automatic retry takes it)."
scen a5c-int-cancel
mkro; mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "merge-task exit 1, GitHub-side: $GH_CANCEL"
I=$(INOW=2026-10-03T08:05:00Z inp "$A")
ok "$(j "$I" '[d["autoRetryClass"], d["autoRetry"], d["autoRetryAfter"], d["humanFix"]]')" '["infra",false,"2026-10-03T08:15+00:00",null]' \
  "A5c-cancel: a cancelled required check at Integration → infra, cooling 15 minutes, no human fix"
ANOW=2026-10-03T08:15:00Z ar "$A"
ok "$rc|$(fm "$A" status)" "0|status: review" "A5c-cancel: past the cool-down → review"
ok "$(lastev auto-retry '[d["stage"], d["setAsideAt"], d["retryClass"]]')" '["integrate","integration","infra"]' \
  "A5c-cancel: stage integrate, setAsideAt integration, retryClass infra"
# A5c-own: a legacy note set aside at its own run with the GitHub-side text (p96-12's shape) reads infra too, and
# re-enters at its own run; a red check (a `fail` cell) in its own cause stays a human's.
i=0
for reason in "merge-task: $GH_NEVER" "$NEVER"; do
  i=$((i+1)); scen "a5c-own-$i"
  mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
  lead "$A" own "$reason"
  I=$(INOW=2026-10-03T08:05:00Z inp "$A")
  ok "$(j "$I" '[d["autoRetryClass"], d["autoRetry"], d["autoRetryAfter"], d["humanFix"]]')" '["infra",false,"2026-10-03T08:15+00:00",null]' \
    "A5c-own $i: a legacy own-run GitHub-side stop → infra, cooling 15 minutes"
  ANOW=2026-10-03T08:15:00Z ar "$A"
  ok "$rc|$(fm "$A" status)" "0|status: in_progress" "A5c-own $i: past the cool-down → its own run"
done
scen a5c-own-fail
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" own "$NEVER"$'\nci\tfail\t1m\thttps://github.com/o/r/actions/runs/7/job/8'
I=$(inp "$A")
has "$(j "$I" 'd["autoRetryWhy"]')" "merge-task needs a human: ERROR: required checks never appeared" "A5c-own control: a fail cell in its own cause stays a human's"
ok "$(j "$I" '[d["humanFix"]["act"], d["humanFix"]["handBack"]]')" '["hand back or defer",true]' "A5c-own control: H10"

# ── A6: the budget ───────────────────────────────────────────────────────────────────────────────────────
scen a6-task-zero
mkro; mkt "$A" open "auto_retries: 0"; mkt "$B" open
planblock "$A" "$FA"
before=$(snap); M=$(cnt)
ar "$A" --auto-retries 2
ok "$rc|$(snap)" "1|$before" "A6: task auto_retries: 0 with --auto-retries 2 → exit 1, both notes byte-identical"
has "$out" "the note changed since \`inputs\`" "A6: the mismatch names the note change"
ar "$A"
ok "$rc|$(snap)|$(since "$M")" "1|$before|" "A6: the same without the flag → exit 1, nothing written or recorded"
has "$out" "auto_retries is 0" "A6: why"

scen a6-rollout
mkro "auto_retries: 1"; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
ok "$(j "$(inp "$A")" 'd["autoRetryBudget"]["autoRetries"]')" '{"source":"rollout","value":1}' "A6: a rollout-level auto_retries: 1 → source rollout"
setfm "$A" auto_retries 3
ok "$(j "$(inp "$A")" 'd["autoRetryBudget"]["autoRetries"]')" '{"source":"task","value":3}' "A6: the task's stamp wins over the rollout's"

scen a6-toml
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
mkdir -p "$HOME/.config/thread"
printf '[defaults]\nauto_retries = 3\nmax_review_rounds = 5\n' > "$HOME/.config/thread/rollouts.toml"
ok "$(j "$(inp "$A")" 'd["autoRetryBudget"]')" '{"autoRetries":{"source":"file:defaults","value":3},"maxReviewRounds":{"source":"file:defaults","value":5},"overtimeRuns":{"source":"built-in","value":3}}' \
  "A6: rollouts.toml [defaults] → file:defaults"
git init -q "$D/root" && git -C "$D/root" remote add origin https://github.com/o/r
printf '[defaults]\nauto_retries = 3\n[repo."o/r"]\nauto_retries = 1\n' > "$HOME/.config/thread/rollouts.toml"
ok "$(j "$(inp "$A")" 'd["autoRetryBudget"]["autoRetries"]')" '{"source":"file:repo","value":1}' "A6: a repo table for the Project root's origin → file:repo"
# run.sh's refused file: no retry, no halt, and inputs still exits 0 (status-repair's must() relies on it)
printf '[defaults]\nparallel_ceiling = 0\n' > "$HOME/.config/thread/rollouts.toml"
I=$(inp "$A"); irc=$?
ok "$irc|$(j "$I" '[d["autoRetry"], d["autoRetryError"], d["autoRetryBudget"]]')" '0|[false,null,null]' "A6: a refused rollouts.toml → exit 0, autoRetry false, no autoRetryError"
has "$(j "$I" 'd["autoRetryWhy"]')" "auto_retries unresolved: " "A6: why: unresolved, in the resolver's words"
before=$(snap); ar "$A"
ok "$rc|$(snap)" "1|$before" "A6: the verb exits 1, nothing written"
setfm "$A" auto_retries 2; setfm "$A" max_review_rounds 4; setfm "$A" overtime_runs 3
ok "$(j "$(inp "$A")" '[d["autoRetry"], d["autoRetryBudget"]["autoRetries"]["source"]]')" '[true,"task"]' "A6: all three keys stamped → the file is never read"
rm -rf "$HOME/.config"

scen a6-root-gone
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
mkdir -p "$HOME/.config/thread"; printf '[repo."o/r"]\nauto_retries = 1\n' > "$HOME/.config/thread/rollouts.toml"
rm -rf "$D/root"
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryError"]]')" '[false,null]' "A6: a Project root that is gone → no retry and no halt"
has "$(j "$I" 'd["autoRetryWhy"]')" "not a directory" "A6: why names the root"
rm -rf "$HOME/.config"

# The stamp -1 end to end (the verb's refusal too); the other four are rows on its note, read in process, with
# a6-task-zero's note as the canary of the stamp swap.
stamp=-1
scen "a6-invalid-$(sha12 "x$stamp")"
mkro; mkt "$A" open "auto_retries: $stamp"; mkt "$B" open
planblock "$A" "$FA"
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryError"] is not None, d["humanFix"]["act"], d["humanFix"]["handBack"], d["humanFix"]["raise"], d["humanFix"]["detail"] == d["autoRetryError"]]')" \
  '[false,true,"fix the round budget",false,null,true]' "A6: auto_retries: [$stamp] → autoRetryError; humanFix H12, its detail autoRetryError"
has "$(j "$I" 'd["autoRetryError"]')" "auto_retries on [[$A]] must be an integer >= 0" "A6: [$stamp]: the error names the field and the note"
before=$(snap); ar "$A"
ok "$rc|$(snap)" "1|$before" "A6: [$stamp]: the verb exits 1, nothing written"
has "$out" "invalid round budget: auto_retries on [[$A]]" "A6: [$stamp]: the ERROR names the round budget"
intable "$D" "$NOW" "$TMP/a6-task-zero" '1.5' 'true' '"2"' '' <<'PY'
now, zero, stamps = ARGS[0], ARGS[1], ARGS[2:]
def stamped(s):
    assert BASE.count("auto_retries: -1\n") == 1, "the base note holds one auto_retries: -1 line"
    return BASE.replace("auto_retries: -1\n", "auto_retries: %s\n" % s)
ok(read(zero, A) == stamped("0"), "true", "A6: (canary) a6-task-zero's note is the -1 note with the stamp 0")
for s in stamps:
    put(stamped(s))
    I = inputs(now)
    ok([I["autoRetry"], I["autoRetryError"] is not None, I["humanFix"]["act"], I["humanFix"]["handBack"], I["humanFix"]["raise"],
        I["humanFix"]["detail"] == I["autoRetryError"]], '[false,true,"fix the round budget",false,null,true]',
       "A6: auto_retries: [%s] → autoRetryError; humanFix H12, its detail autoRetryError" % s)
    has(I["autoRetryError"], "auto_retries on [[%s]] must be an integer >= 0" % A, "A6: [%s]: the error names the field and the note" % s)
PY
scen a6-invalid-rounds
mkro "max_review_rounds: 0"; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
has "$(j "$(inp "$A")" 'd["autoRetryError"]')" "max_review_rounds on [[$RO]] must be an integer >= 1, got '0'" "A6: a rollout max_review_rounds: 0 names the rollout"

scen a6-assert
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
before=$(snap)
ar "$A" --fingerprint 0123456789ab
ok "$rc|$(snap)" "1|$before" "A6: a --fingerprint mismatch → exit 1, nothing written"
has "$out" "is not the block's $SHA_A: the note changed since \`inputs\`" "A6: the mismatch names the block's sha"
ar "$A" --fingerprint nothex
ok "$rc|$(snap)" "2|$before" "A6: a malformed --fingerprint is usage (exit 2)"
I=$(inp "$A" --max-review-rounds 3)
ok "$(j "$I" '[d["autoRetry"], d["autoRetryWhy"]]')" '[false,"--max-review-rounds 3 is not the resolved max_review_rounds 4"]' \
  "A6: a --max-review-rounds that disagrees with the resolution → false"
ok "$(j "$(inp "$A" --max-review-rounds 4)" 'd["autoRetry"]')" true "A6: an agreeing --max-review-rounds → true"

# ── A7: the records ─────────────────────────────────────────────────────────────────────────────────────────
items() { python3 - "$SCRIPT" "$D/$1.md" <<'PY'
import importlib.util, json, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
_lines, items, fenced = m._brief_items(m.Note(Path(sys.argv[2])))
print(json.dumps([i[3] for i in items] + fenced))
PY
}
scen a7
mkro; mkt "$A" open "max_review_rounds: 3"; mkt "$B" open
planblock "$A" "$FA"
b0=$(body "$A"); i0=$(items "$A")
ar "$A"
ok "$rc" 0 "A7: retried"
ok "$(body "$A")" "$b0" "A7: the task note's body is byte-identical (the line goes to the rollout, never the brief)"
ok "$(items "$A")" "$i0" "A7: descope's _brief_items are unchanged"
before=$(snap)
ar "$A"
ok "$rc|$(snap)" "1|$before" "A7: a re-run after success exits 1 and writes nothing"
has "$out" "not auto-retryable: not set aside (running)" "A7: (it is running now)"
# a partial write: the task note unwritable → exit 1 with the Notes line written; the re-run writes one line, then the note
ms "$A"; planblock "$A" "$FB" 2026-10-03T09:10:00Z
chmod 0444 "$D/$A.md"
ANOW=2026-10-03T09:15:00Z ar "$A"
ok "$rc|$(notes_lines "$A")|$(fm "$A" status)|$(fm "$A" auto_retry_at)" "1|2|status: plan-blocked|auto_retry_at: $S_NOW" \
  "A7 partial: exit 1, the Notes line written, the task note not (its auto_retry_at is still the first retry's)"
has "$out" "a re-run finishes the records" "A7 partial: the ERROR says a re-run finishes it"
chmod 0644 "$D/$A.md"
ANOW=2026-10-03T09:16:00Z ar "$A"
ok "$rc|$(notes_lines "$A")|$(fm "$A" status)|$(fm "$A" auto_retries_used)|$(fm "$A" auto_retry_at)" \
  "0|2|status: in_progress|auto_retries_used: 2|auto_retry_at: 2026-10-03T09:16+00:00" \
  "A7 partial: the re-run leaves one line for the retry (stamped after the note's auto_retry_at) and writes the task note"
ok "$(sec "$RO" '## Notes' | grep 'auto-retry:' | tail -1)" "- 2026-10-03T09:15+00:00 auto-retry: [[$A]] 2/2 (plan; feedback $SHA_B)" \
  "A7 partial: the line is the first attempt's, kept"
# --dry-run writes and records nothing
ms "$A"; planblock "$A" "$FC" 2026-10-03T09:20:00Z
setfm "$A" auto_retries 3
before=$(snap); M=$(cnt)
ar "$A" --dry-run
ok "$rc|$(snap)|$(since "$M")" "0|$before|" "A7: --dry-run exits 0, writes and records nothing"
has "$out" "$A: auto-retry 3/3 (plan; feedback $SHA_C) plan-blocked->in_progress (dry-run)" "A7: --dry-run prints the outcome"
# a hand-back resets the counters, so a later genuine retry can read exactly like an earlier one but for its stamp
# (the same n/N, stage and feedback): it is a new line, one per retry, never taken for an unfinished write
scen a7-hand-back
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
ar "$A"
ok "$rc|$(notes_lines "$A")" "0|1" "A7 hand-back: the first retry (1/2, feedback A)"
ms "$A" 2026-10-03T09:01:00Z; setfm "$A" owner execute-test
rec "$(row "$A" plan-blocked "$FB" '{"needsHuman":"Which migration tool?"}')" 2026-10-03T09:10:00Z
has "$(j "$(INOW=2026-10-03T09:10:00Z inp "$A")" 'd["autoRetryWhy"]')" "needs a human" "A7 hand-back: (the second block asks a human)"
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now 2026-10-03T09:20:00Z >/dev/null 2>&1
ok "$(fm "$A" auto_retries_used)|$(fm "$A" auto_retry_at)" "<none>|auto_retry_at: $S_NOW" "A7 hand-back: (the counters cleared, auto_retry_at kept)"
ms "$A" 2026-10-03T09:21:00Z; setfm "$A" owner execute-test
rec "$(row "$A" plan-blocked "$FA" '{"needsHuman":""}')" 2026-10-03T09:30:00Z
I=$(INOW=2026-10-03T09:30:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetriesUsed"], d["fingerprint"]]')" "[true,0,\"$SHA_A\"]" "A7 hand-back: feedback A again, on the fresh budget"
M=$(cnt)
ANOW=2026-10-03T09:30:00Z ar "$A"
ok "$rc|$out" "0|$A: auto-retry 1/2 (plan; feedback $SHA_A) plan-blocked->in_progress [written]" \
  "A7 hand-back: the same count, stage and feedback as the first retry"
ok "$(notes_lines "$A")" 2 "A7 hand-back: a second Notes line (one per retry, so the Auto-retried row and the Completion log count both)"
ok "$(sec "$RO" '## Notes' | grep 'auto-retry:' | tail -1)" "- 2026-10-03T09:30+00:00 auto-retry: [[$A]] 1/2 (plan; feedback $SHA_A)" \
  "A7 hand-back: stamped with this retry's auto_retry_at"
ok "$(since "$M")" "auto-retry:$A" "A7 hand-back: its event"
ok "$(since 0 | tr ' ' '\n' | grep -c "^auto-retry:$A$")" "$(notes_lines "$A")" "A7 hand-back: as many Notes lines as auto-retry events"

# ── A8: the raise ───────────────────────────────────────────────────────────────────────────────────────────
scen a8
mkro; mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00" "max_review_rounds: 3"; mkt "$B" open
EXTRA="{\"prUrl\":\"$PR\",\"reviewHistory\":[{\"round\":1,\"feedback\":[\"a\"]},{\"round\":2,\"feedback\":[\"b\"]},{\"round\":3,\"stage\":\"integration\",\"feedback\":[\"c\"]}],\"integration\":{\"outcome\":\"rejected\",\"path\":\"judge-only\",\"headSha\":\"$B40\",\"baseSha\":\"$C40\",\"anchor\":{\"headSha\":\"$A40\"},\"metrics\":{\"startedAt\":\"2026-10-03T07:00:00Z\"}}}"
rec "$(row "$A" review-blocked "" "$EXTRA")"
I=$(inp "$A")
ok "$(j "$I" '[d["status"], d["resumeAt"], d["lastRound"], d["autoRetry"], d["autoRetryRaise"], d["autoRetryBudget"]["maxReviewRounds"]]')" \
  '["review-blocked","revise",3,true,4,{"source":"task","value":3}]' "A8: review-blocked, last log rejected, lastRound 3, K 3 → autoRetryRaise 4"
FP=$(j "$I" 'd["fingerprint"]')
ar "$A"
ok "$rc|$(fm "$A" max_review_rounds)" "0|max_review_rounds: 4" "A8: the verb writes max_review_rounds: 4 on the task note"
ok "$out" "$A: auto-retry 1/2 (integrate; feedback $FP; max_review_rounds raised to 4) review-blocked->in_progress [written]" "A8: stdout names the raise"
L=$(sec "$RO" '## Notes' | grep 'auto-retry:')
ok "$L" "- $S_NOW auto-retry: [[$A]] 1/2 (integrate; feedback $FP); max_review_rounds raised to 4, one round" "A8: the Notes line carries repair's raise wording"
ok "$(printf '%s\n' "$L" | python3 -c 'import re,sys; m=re.search(r"\[\[%s\]\].*max_review_rounds raised to (\d+), one round" % re.escape(sys.argv[1]), sys.stdin.read()); print(m.group(1) if m else "")' "$A")" 4 \
  "A8: repair's already-raised rule finds the raise line in the rollout's ## Notes"
ok "$(lastev auto-retry '[d["stage"], d["reviewRounds"]]')" '["integrate",4]' "A8: the event carries reviewRounds 4 (the set-aside line's stage)"
I=$(inp "$A")
ok "$(j "$I" '[d["resumeAt"], d["lastRound"]]')" '["revise",3]' "A8: inputs then gives resumeAt revise (Restart routing's seeded revise)"
RES=$(cd "$ROOTDIR" && node --input-type=module -e "
  import { loadEngine } from './tests/lib/engine.mjs'
  const T = loadEngine(['resumeArgsError'])
  const i = JSON.parse(process.argv[1])
  const resume = { stage: 'revise', prUrl: i.pr, branch: i.branch, worktreePath: '/repo/.claude/worktrees/$A', reviewHistory: i.history, reviewRoundsUsed: i.lastRound, plan: '' }
  const task = { slug: '$A', scope: 'cross-cutting', maxReviewRounds: 4, resume }
  process.stdout.write(JSON.stringify([T.resumeArgsError({ repoPath: '/repo', task }), resume.reviewRoundsUsed + 1 <= task.maxReviewRounds]))
" "$I")
ok "$RES" '["",true]' "A8: the seeded revise's resume args (maxReviewRounds 4) pass resumeArgsError, with a round left"
# an own-run review-blocked: no raise (its own call restarts the review loop)
scen a8-own
mkro; mkt "$A" in_progress "owner: execute-test" "max_review_rounds: 2"; mkt "$B" open
EXTRA="{\"prUrl\":\"$PR\",\"reviewHistory\":[{\"round\":1,\"feedback\":[\"a\"]},{\"round\":2,\"feedback\":[\"b\"]}]}"
rec "$(row "$A" review-blocked "" "$EXTRA")"
I=$(inp "$A")
ok "$(j "$I" '[d["resumeAt"], d["autoRetry"], d["autoRetryRaise"]]')" '["own",true,null]' "A8: an own-run review-blocked task → no raise"
ar "$A"
ok "$rc|$(fm "$A" max_review_rounds)" "0|max_review_rounds: 2" "A8 own: max_review_rounds unchanged"
hasnt "$(sec "$RO" '## Notes')" "raised" "A8 own: no raise suffix"

# ── A9: an Integration set-aside rejoins the Integration queue ──────────────────────────────────────────────
scen a9
mkro; mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" integration "merge-task exit 8 three times: retryable: cannot read PR #5 (HTTP 502)"
ok "$(j "$(nxt "")" '[e["setAsideAt"] for e in d["setAside"]]')" '["integration"]' "A9: (set aside at Integration)"
# A9b (p29-7, ADR 0048): the lead's own Integration set-asides that are the environment's read infra; merge-task exit 8
# three times (A9's own reason) stays agent. A9c (ADR 0069 d3): a third exit 8 while GitHub settles a PR's mergeability
# (MERGE_TASK_SETTLING_MARK) reads infra; A9b's 502 is the control that every other exit-8 text stays agent. All are
# rows on A9's first stop, read in process before its retry, with A5c-int's first stop as the canary of the derivation.
intable "$D" "merge-task exit 8 three times: retryable: cannot read PR #5 (HTTP 502)" "$NOW" "$TMP/kept/a5c-first" \
  "merge-task exit 1, GitHub-side: $GH_NEVER" \
  "A9b|prepare: origin unreachable three times: fatal: unable to access 'https://github.com/o/r/'" \
  "A9b|merge-task signalled twice (143): the run ended on SIGTERM" \
  "A9c|merge-task exit 8 three times: retryable: PR #5 stays UNKNOWN with nothing required on main (not protected, and this plan holds no rulesets) after 6 re-polls: GitHub has not settled its mergeability yet; nothing merged; re-run" \
  "A9c|merge-task exit 8 three times: retryable: no required check is reported for PR #5 and nothing runs on its head, but main's gate is unreadable (branches/main: gh: Server Error (HTTP 502)): GitHub has not settled its mergeability yet; nothing merged; re-run" <<'PY'
first, now, a5c, a5c_reason, rows = ARGS[0], ARGS[1], ARGS[2], ARGS[3], ARGS[4:]
canary("A9: (canary) its first stop is A5c-int's derived to its reason", SRC, (diag(a5c_reason), diag(first)), base=a5c)
derive()
ok(inputs(now)["autoRetryClass"], "agent", "A9b: merge-task exit 8 three times stays agent (ADR 0033's tested contract)")
for r in rows:
    tag, reason = r.split("|", 1)
    derive((diag(first), diag(reason)))
    I = inputs("2026-10-03T08:05:00Z")
    label = ("A9b: %s… → infra, cooling 15 minutes (INFRA_LEAD_OPENINGS)" % reason.split(":", 1)[0] if tag == "A9b" else
             "A9c: %s… → infra, cooling 15 minutes (MERGE_TASK_SETTLING_MARK)" % reason[42:82])
    ok([I["autoRetryClass"], I["autoRetry"], I["autoRetryAfter"]], '["infra",false,"2026-10-03T08:15+00:00"]', label)
PY
M=$(cnt)
ar "$A"
ok "$rc|$(fm "$A" status)|$(fm "$A" ready)" "0|status: review|ready: 2026-10-03T09:00+00:00" "A9: → review with ready: restamped"
has "$out" "blocked->review" "A9: stdout: blocked->review"
ok "$(j "$(nxt "")" 'd["awaitingIntegration"]')" "[\"$A\"]" "A9: next lists it awaiting Integration"
ok "$(since "$M")" "ready:$A auto-retry:$A" "A9: a ready event, then auto-retry"
ok "$(lastev auto-retry '[d["stage"], d["setAsideAt"], d["retryClass"]]')" '["integrate","integration","agent"]' "A9: stage integrate, setAsideAt integration"

# ── A10: infra blocks: a short cool-down, no same-fingerprint stop; the budget still bounds them ───────────────
scen a10-transient
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$TRANSIENT"
I=$(INOW=2026-10-03T08:00:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryClass"], d["autoRetryAfter"], d["autoRetryWhy"], d["humanFix"]]')" \
  '[false,"infra","2026-10-03T08:15+00:00","infra cool-down: retries at 2026-10-03T08:15+00:00",null]' \
  "A10: a TRANSIENT plan-block → infra, cooling 15 minutes from its run stamp (INFRA_COOLDOWN_MIN[0]); humanFix null"
before=$(snap)
ANOW=2026-10-03T08:14:00Z ar "$A"
ok "$rc|$(snap)" "1|$before" "A10: the verb refuses while it cools (nothing written)"
has "$out" "not auto-retryable: infra cool-down: retries at 2026-10-03T08:15+00:00" "A10: the ERROR names the cool-down"
ok "$(j "$(INOW=2026-10-03T08:15:00Z inp "$A")" '[d["autoRetry"], d["autoRetryClass"], d["autoRetryAfter"]]')" '[true,"infra",null]' "A10: at +15 → retryable"
ANOW=2026-10-03T08:15:00Z ar "$A"; ok "$rc|$(fm "$A" auto_retry_at)" "0|auto_retry_at: 2026-10-03T08:15+00:00" "A10: retry 1"
ms "$A" 2026-10-03T08:16:00Z; planblock "$A" "$TRANSIENT" 2026-10-03T08:30:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 1 "A10: the identical transient wrote no new run"
ok "$(j "$(INOW=2026-10-03T08:30:00Z inp "$A")" '[d["autoRetry"], d["autoRetriesUsed"], d["autoRetryAfter"]]')" '[false,1,"2026-10-03T09:15+00:00"]' \
  "A10: the identical re-block cools 60 minutes from the last retry (INFRA_COOLDOWN_MIN[1], the later base)"
ok "$(j "$(INOW=2026-10-03T09:15:00Z inp "$A")" '[d["autoRetry"], d["autoRetriesUsed"]]')" '[true,1]' \
  "A10: then the identical transient is still retryable (infra: no fingerprint stop)"
ANOW=2026-10-03T09:15:00Z ar "$A"; ok "$rc|$(fm "$A" auto_retries_used)" "0|auto_retries_used: 2" "A10: retry 2"
ms "$A" 2026-10-03T09:16:00Z; planblock "$A" "$TRANSIENT" 2026-10-03T09:30:00Z
ok "$(j "$(INOW=2026-10-03T09:30:00Z inp "$A")" '[d["autoRetry"], d["autoRetryAfter"], d["humanFix"]]')" '[false,"2026-10-03T13:15+00:00",null]' \
  "A10: the third, past the budget, waits the Overtime's 240-minute cool-down (ADR 0070 d3)"
setfm "$A" auto_retries 3
ok "$(j "$(INOW=2026-10-03T09:30:00Z inp "$A")" 'd["autoRetryAfter"]')" "2026-10-03T13:15+00:00" "A10: a third retry (auto_retries: 3) cools 240 minutes"
setfm "$A" auto_retries 5; setfm "$A" auto_retries_used 4
ok "$(j "$(INOW=2026-10-03T09:30:00Z inp "$A")" 'd["autoRetryAfter"]')" "2026-10-03T13:15+00:00" "A10: the last cool-down repeats"
scen a10-dead
mkro; mkt "$A" in_progress "owner: execute-test"; mkt "$B" open
lead "$A" own "workflow call failed: no result row"
ok "$(j "$(INOW=2026-10-03T08:14:00Z inp "$A")" '[d["autoRetry"], d["autoRetryClass"], d["autoRetryAfter"]]')" '[false,"infra","2026-10-03T08:15+00:00"]' \
  "A10: a non-quota dead call → infra, cooling"
ANOW=2026-10-03T08:15:00Z ar "$A"; ok "$rc" 0 "A10 dead: retry 1, after its cool-down"
setfm "$A" status in_progress; ms "$A" 2026-10-03T08:16:00Z; lead "$A" own "workflow call failed: no result row" 2026-10-03T08:30:00Z
ok "$(j "$(INOW=2026-10-03T09:14:00Z inp "$A")" 'd["autoRetryAfter"]')" "2026-10-03T09:15+00:00" "A10 dead: the identical dead call cools 60 minutes"
ok "$(j "$(INOW=2026-10-03T09:15:00Z inp "$A")" 'd["autoRetry"]')" true "A10 dead: then it is still retryable"
ANOW=2026-10-03T09:15:00Z ar "$A"; ok "$rc" 0 "A10 dead: retry 2"
setfm "$A" status in_progress; ms "$A" 2026-10-03T09:16:00Z; lead "$A" own "workflow call failed: no result row" 2026-10-03T09:30:00Z
ok "$(j "$(INOW=2026-10-03T12:00:00Z inp "$A")" 'd["autoRetryWhy"]')" "infra cool-down: retries at 2026-10-03T13:15+00:00" \
  "A10 dead: the third, past the budget, waits the Overtime's cool-down"
scen a10-legacy
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$TRANSIENT"
python3 - "$D/$A.md" <<'PY2'
import re, sys
p = sys.argv[1]; t = open(p).read()
open(p, "w").write(re.sub(r"^### Run (\d+) \([^)]*\)", r"### Run \1", t, flags=re.M))
PY2
ok "$(j "$(INOW=2026-10-04T08:00:00Z inp "$A")" '[d["autoRetry"], d["autoRetryWhy"]]')" '[false,"infra: no block stamp to time the cool-down from (fails closed)"]' \
  "A10: an infra block with no run stamp and no auto_retry_at fails closed"

# ── A11: quota blocks: free retries after a cool-down ─────────────────────────────────────────────────────
scen a11
mkro; mkt "$A" in_progress "owner: execute-test"; mkt "$B" open
QT='workflow call failed: API Error: usage limit reached'
lead "$A" own "$QT" 2026-10-03T10:00:00Z
I=$(INOW=2026-10-03T10:00:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryClass"], d["autoRetryAfter"], d["autoRetryWhy"]]')" \
  '[false,"quota","2026-10-03T10:30+00:00","quota cool-down: retries at 2026-10-03T10:30+00:00"]' "A11: at T → false, autoRetryAfter T+30"
before=$(snap)
ANOW=2026-10-03T10:29:00Z ar "$A"
ok "$rc|$(snap)" "1|$before" "A11: the verb refuses while it cools (nothing written)"
I=$(INOW=2026-10-03T10:30:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryClass"]]')" '[true,"quota"]' "A11: at T+30 → true, class quota"
M=$(cnt)
ANOW=2026-10-03T10:30:00Z ar "$A"
ok "$rc|$(fm "$A" quota_retries_used)|$(fm "$A" auto_retries_used)|$(fm "$A" auto_retry_at)" \
  "0|quota_retries_used: 1|<none>|auto_retry_at: 2026-10-03T10:30+00:00" "A11: quota_retries_used 1, auto_retries_used absent, auto_retry_at"
has "$out" "$A: auto-retry quota 1/5 (implement; feedback " "A11: stdout counts the quota retry"
has "$(sec "$RO" '## Notes')" "auto-retry: [[$A]] quota 1/5 (implement; feedback " "A11: the Notes line counts the quota retry"
ok "$(lastev auto-retry '[d["retryClass"], d["used"], d["quotaRetries"], d["budget"]]')" '["quota",0,1,2]' "A11: the event: quota, used 0, quotaRetries 1"
setfm "$A" status in_progress; ms "$A" 2026-10-03T10:31:00Z
lead "$A" own "$QT" 2026-10-03T10:40:00Z
I=$(INOW=2026-10-03T11:00:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryAfter"]]')" '[false,"2026-10-03T11:30+00:00"]' "A11: an identical re-block → after = auto_retry_at + 60"
setfm "$A" quota_retries_used 5
ok "$(j "$(INOW=2026-10-04T10:00:00Z inp "$A")" '[d["autoRetry"], d["overtime"]["used"]]')" '[true,0]' "A11: after 5, its cool-down passed → an Overtime run (ADR 0070 d3)"
setfm "$A" quota_retries_used 1; setfm "$A" auto_retries 0
ok "$(j "$(INOW=2026-10-04T10:00:00Z inp "$A")" '[d["autoRetry"], d["takeOut"]["cause"]]')" '[false,"no-overtime"]' "A11: auto_retries: 0 → no quota retry: a take-out"
setfm "$A" auto_retries 2; setfm "$A" quota_retries_used x
ok "$(j "$(INOW=2026-10-04T10:00:00Z inp "$A")" '[d["autoRetry"], d["quotaRetriesUsed"]]')" '[false,null]' "A11: a malformed counter fails closed"

# A11b (p46-3, ADR 0079 d7): the engine's allowance block (a Fable dispatch died twice and its Opus rerun died too) retries
# as a quota block, on the quota cool-downs and spending no budget; the transient block beside it stays infra.
scen a11b
mkro; mkt "$A" in_progress "owner: execute-test"; mkt "$B" in_progress "owner: execute-test"
ALLOW='allowance refusal — a dispatch on Fable died twice, read as its Login Fable allowance refused (ADR 0079 d7), and its rerun on Opus died too.'
rec "$(row "$A" blocked "$ALLOW" '{"allowance":{"refused":["implement:a"],"fellBack":1}}')" 2026-10-03T10:00:00Z
rec "$(row "$B" blocked "$TRANSIENT")" 2026-10-03T10:00:00Z
ok "$(j "$(INOW=2026-10-03T10:00:00Z inp "$A")" '[d["autoRetry"], d["autoRetryClass"], d["autoRetryAfter"], d["humanFix"]]')" \
  '[false,"quota","2026-10-03T10:30+00:00",null]' "A11b: an allowance block → quota, cooling 30 minutes (QUOTA_COOLDOWN_MIN[0]), no human fix"
ok "$(j "$(INOW=2026-10-03T10:00:00Z inp "$B")" '[d["autoRetryClass"], d["autoRetryAfter"]]')" '["infra","2026-10-03T10:15+00:00"]' \
  "A11b: the transient block beside it stays infra (15 minutes)"
ANOW=2026-10-03T10:30:00Z ar "$A"
ok "$rc|$(fm "$A" quota_retries_used)|$(fm "$A" auto_retries_used)" "0|quota_retries_used: 1|<none>" "A11b: the retry: quota_retries_used 1, no budget spent"
# The control: the agent's own block that names the mark mid-text (a verifier red quoting an `allowance refusal:` test)
# is no allowance block; only a block whose own reason opens with the mark is.
C=proj-p1-3-c; mkt "$C" in_progress "owner: execute-test"
rec "$(row "$C" blocked "verifier red: tests/engine-ladder.test.mjs 'allowance refusal: a dead Fable dispatch reruns once on Opus' fails")" 2026-10-03T10:00:00Z
ok "$(j "$(INOW=2026-10-03T10:00:00Z inp "$C")" '[d["autoRetry"], d["autoRetryClass"]]')" '[true,"agent"]' \
  "A11b control: a block that quotes the mark mid-text stays agent"

# A11c (p47-12, Watch ef8ad104): the engine's classifier stop is never re-entered by itself, whatever budget is left: the
# same brief meets the same classifier, so it waits for Lachy, H5 `decide scope or defer`. The verb writes nothing. Its
# retry class is agent even when the agent's own words, quoted after the opening, name the transient mark.
scen a11c
mkro; mkt "$A" in_progress "owner: execute-test"
CLF='classifier stop at plan (plan:a) — a safety classifier stopped the agent (p47-12). The agent said: A safety classifier stopped this planning round; no transient infrastructure failure.'
rec "$(row "$A" blocked "$CLF")" 2026-10-03T10:00:00Z
I=$(INOW=2026-10-04T10:00:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["autoRetryClass"], d["autoRetryAfter"], d["takeOut"]]')|$(hf "$I")" '[false,"agent",null,null]|["decide scope or defer",true,null]' \
  "A11c: a classifier stop → no automatic retry, class agent, no cool-down, no take-out; H5 for Lachy"
has "$(fix "$I" detail)" "classifier stop at plan (plan:a)" "A11c: the fix names the stop and its stage"
before=$(snap)
ANOW=2026-10-04T10:00:00Z ar "$A"
ok "$rc|$(snap)" "1|$before" "A11c: the verb refuses it (nothing written)"

# ── A12: the budget's lifetime ───────────────────────────────────────────────────────────────────────────────
scen a12-hand-back
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"; ar "$A"; ms "$A"
planblock "$A" "$FB" 2026-10-03T09:10:00Z
hb=$(python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now "$NOW" 2>&1)
ok "$hb" "$A: plan-blocked->in_progress (set aside at its run; owner: cleared) [written]" "A12: hand-back's stdout is unchanged"
ok "$(fm "$A" auto_retries_used)|$(fm "$A" quota_retries_used)|$(fm "$A" auto_retry_sha)" "<none>|<none>|auto_retry_sha: $SHA_B" \
  "A12: hand-back clears both counters and re-stamps the sha with the block it re-enters"
ok "$(fm "$A" auto_retry_at)" "auto_retry_at: 2026-10-03T09:00+00:00" "A12: hand-back keeps auto_retry_at"
ms "$A"; planblock "$A" "$FB" 2026-10-03T09:20:00Z
ok "$(j "$(inp "$A")" '[d["autoRetry"], d["autoRetryWhy"], d["autoRetriesUsed"]]')" '[false,"same feedback as the block last re-entered: the lead takes it out",0]' \
  "A12: after a human hand-back an identical re-block stops at once (a take-out)"
setfm "$A" status in_progress; planblock "$A" "$FC" 2026-10-03T09:30:00Z
ok "$(j "$(inp "$A")" '[d["autoRetry"], d["autoRetriesUsed"]]')" '[true,0]' "A12: new feedback is retryable on a fresh budget"
ar "$A"; ok "$rc|$(fm "$A" auto_retries_used)" "0|auto_retries_used: 1" "A12: and retries with used 1"

scen a12-hand-back-none
mkro; mkt "$A" review "review_rounds_used: 1" "auto_retry_sha: 0123456789ab" "auto_retries_used: 1"; mkt "$B" open
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
ok "$(fm "$A" auto_retry_sha)|$(fm "$A" auto_retries_used)" "<none>|<none>" "A12: a hand-back of a block with no fingerprint removes the sha"

scen a12-carry
mkro "paused: 2026-10-03T08:00+00:00"; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
for k in "auto_retries_used: 1" "quota_retries_used: 2" "auto_retry_sha: $SHA_A" "auto_retry_at: 2026-10-03T08:30+00:00"; do setfm "$A" "${k%%:*}" "${k#*: }"; done
{ printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nsupersedes: "[[%s]]"\n---\n\n## Queue\n' "$RO"; } > "$D/proj-rollout-2026-10-04.md"
cr=$(python3 "$SCRIPT" carry --from "$D/$RO.md" --to "$D/proj-rollout-2026-10-04.md" --tasks-dir "$D" 2>&1)
has "$cr" "carry $A set-aside" "A12 carry: (carried)"
ok "$(fm "$A" auto_retries_used)|$(fm "$A" quota_retries_used)|$(fm "$A" auto_retry_sha)|$(fm "$A" auto_retry_at)" \
  "<none>|<none>|auto_retry_sha: $SHA_A|auto_retry_at: 2026-10-03T08:30+00:00" "A12: carry clears the counters and keeps the sha"

scen a12-defer
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"; ar "$A"
setfm "$A" quota_retries_used 1
df=$(python3 "$SCRIPT" defer --tasks "$A" --rollout "$D/$RO.md" --tasks-dir "$D" 2>&1)
ok "$(fm "$A" auto_retries_used)|$(fm "$A" quota_retries_used)|$(fm "$A" auto_retry_sha)|$(fm "$A" auto_retry_at)" "<none>|<none>|<none>|<none>" \
  "A12: defer clears all four markers"
has "$df" "auto_retries_used/quota_retries_used/auto_retry_sha/auto_retry_at/overtime_used/auto_retry_raised cleared" "A12: defer's line lists them"

scen a12-leave
mkro; mkt "$A" in_progress "owner: execute-test"; mkt "$B" open
GATED='{"gatedInputs":["spend: x — cap USD 1"]}'
rec "$(row "$A" gate-pending "" "$GATED")"
for k in "auto_retries_used: 1" "quota_retries_used: 2" "auto_retry_sha: $SHA_A" "auto_retry_at: 2026-10-03T08:30+00:00"; do setfm "$A" "${k%%:*}" "${k#*: }"; done
python3 "$SCRIPT" approve-gates --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
ok "$(fm "$A" status)" "status: in_progress" "A12: (approve-gates ran)"
ms "$A"
ok "$(fm "$A" auto_retries_used)|$(fm "$A" quota_retries_used)|$(fm "$A" auto_retry_sha)|$(fm "$A" auto_retry_at)" \
  "auto_retries_used: 1|quota_retries_used: 2|auto_retry_sha: $SHA_A|auto_retry_at: 2026-10-03T08:30+00:00" "A12: approve-gates and mark-started leave the markers"

# ── A13: the queue ──────────────────────────────────────────────────────────────────────────────────────────
scen a13
mkro; setfm "$RO" parallel_ceiling 1; mkt "$A" open; mkt "$B" in_progress "owner: execute-test"
planblock "$A" "$FA"; ar "$A"
NX=$(nxt "$B")
ok "$(j "$NX" '[d["restart"], [h["reason"] for h in d["hold"] if h["slug"] == "'"$A"'"], d["halt"]]')" '[[],["ceiling: 1/1 slots in use"],null]' \
  "A13: with the ceiling full the retried task is ceiling-held, never over-launched"

# ── A14: the Run record ─────────────────────────────────────────────────────────────────────────────────────
scen a14
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
ok "$(lastev set-aside 'd["stage"]')" '"plan"' "A14: (the block's set-aside line, stage plan)"
ar "$A"
ok "$(lastev auto-retry 'd["stage"]')" "$(lastev set-aside 'd["stage"]')" "A14: the auto-retry's stage equals the preceding set-aside line's"
scen a14-recordless
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" own "merge-task: ERROR: PR #5 has a MERGE CONFLICT with main (mergeStateStatus=DIRTY) on the integrated base — nothing was merged."
rm -f "$THREAD_EVENTS_DIR/$RO.jsonl"
ar "$A"
ok "$rc|$(lastev auto-retry '[d["stage"], d["setAsideAt"]]')" '0|["integrate","run"]' "A14: with no record, the stage table: merge-task's own run → integrate"
scen a14-unwritable
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
: > "$TMP/a-file"
THREAD_EVENTS_DIR="$TMP/a-file/events" ar "$A"
ok "$rc|$(fm "$A" status)" "0|status: in_progress" "A14: an unwritable events dir still exits 0 and writes the notes"
has "$out" "run_record: warning: cannot write" "A14: (the record warns)"

# ── A16: an answered block is never retried (ADR 0035 decision 3) ───────────────────────────────────────────────
# A block with budget left reads `autoRetry: true` until Lachy's answer is recorded for it: from then on the verdict
# refuses it (`answered for this block …`), so only the lead's *Recorded answer* (a `hand-back` answer) or repair moves
# it, and the verb writes nothing.
scen a16
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"
ok "$(j "$(inp "$A")" 'd["autoRetry"]')" true "A16: (retryable before the answer)"
python3 "$SCRIPT" record-answer --tasks "$A" --rollout "$D/$RO.md" --tasks-dir "$D" --now "$NOW" --kind decision --ask "x" --answer "leave it" \
  --fingerprint "$SHA_A" --form left >/dev/null 2>&1
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["answerRecorded"]["form"]]')" '[false,"left"]' "A16: answered → autoRetry false"
has "$(j "$I" 'd["autoRetryWhy"]')" "answered for this block (left, $S_NOW)" "A16: the why names the answer"
before=$(snap); M=$(cnt)
ar "$A" --auto-retries 2 --fingerprint "$SHA_A"
ok "$rc|$(snap)|$(since "$M")" "1|$before|" "A16: the verb exits 1, writes and records nothing"
has "$out" "not auto-retryable: answered for this block" "A16: its ERROR line"

# ── A17: a repeat stall at Integration (compression-engine-rollout-2026-11-08 replay; ADR 0033 d4 as amended) ──────
# A kill, a GitHub-side exit 1 or a no-runner set-aside that comes back as the stop last re-entered (_stop_key: equal
# but for its numbers, a kill read as the wait it was in) spends no more retries: H10, so the lane goes to work that can
# move. An origin outage, a settling exit 8, a dead call and a transient keep d4's exemption; an agent keeps d6's.
mig() { python3 "$SCRIPT" mark-integrating --tasks "$1" --tasks-dir "$D" --now "$2" >/dev/null 2>&1 || { echo "FAIL - mark-integrating $1"; fail=1; }; }
# a17int <name>: a fresh scenario with A awaiting Integration (a pr:, integrating:)
a17int() { scen "a17-$1"; mkro; mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open; }
# a17first <label> <reason> [check]: A's first stop at 08:00 is retried at 08:15 and re-enters Integration at 08:20.
# With a third argument it first asserts that stop cools 15 minutes as infra: the rows that leave it out stop first on
# a reason another scenario pins so (GH_NEVER A5c-int, GH_CANCEL A5c-cancel, a no-runner job A5c-no-runner, a kill
# A17a's call), and their later assertions hold only for an infra stop. A checked first stop is kept
# ($TMP/kept/a17first-<label>), for the rows read on it in process.
a17first() {
  lead "$A" integration "$2"
  if [ -n "${3:-}" ]; then
    keep "a17first-${1// /-}"
    ok "$(j "$(INOW=2026-10-03T08:05:00Z inp "$A")" '[d["autoRetryClass"], d["autoRetry"], d["autoRetryAfter"]]')" \
      '["infra",false,"2026-10-03T08:15+00:00"]' "A17 $1: the first stop → infra, cooling 15 minutes"
  fi
  ANOW=2026-10-03T08:15:00Z ar "$A"; ok "$rc" 0 "A17 $1: (the first stop retried)"
  mig "$A" 2026-10-03T08:20:00Z
}
REFUSED='[false,null,"hand back or defer",true,null]'
refused() { j "$1" '[d["autoRetry"], d["autoRetryAfter"], d["humanFix"]["act"], d["humanFix"]["handBack"], d["humanFix"]["raise"]] if d["humanFix"] else [d["autoRetry"], d["autoRetryAfter"], None]'; }
SAME="same stop twice running at Integration: "
WAITING="PR #5 — required checks not created yet; CI in flight on head — waiting"

# A17a: p2-1's shape: the same kill twice running, its reason written whole the second time (no Run 2)
R1="merge-task signalled twice (143): last wait: $WAITING on: build (in_progress), alpine (queued, no runner)…"
a17int a
a17first a "$R1" check
lead "$A" integration "$R1" 2026-10-03T08:30:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 1 "A17a: the identical kill wrote no Run 2"
I=$(INOW=2026-10-03T09:30:00Z inp "$A")
ok "$(refused "$I")" "$REFUSED" "A17a: the same kill twice running → autoRetry false, no cool-down, H10 hand back or defer"
has "$(j "$I" 'd["autoRetryWhy"]')" "${SAME}merge-task signalled twice (143)" "A17a: the why names the same stop"
has "$(j "$I" 'd["autoRetryWhy"]')" "alpine (queued, no runner)" "A17a: … and the job it waited on"
ok "$(j "$I" 'd["autoRetriesUsed"]')" 1 "A17a: with budget left"
before=$(snap)
ANOW=2026-10-03T09:30:00Z ar "$A"
ok "$rc|$(snap)" "1|$before" "A17a: the verb exits 1 and writes nothing"
has "$out" "not auto-retryable: ${SAME}merge-task signalled twice" "A17a: its ERROR names the same stop"
# After a same-stop refusal Lachy's hand-back re-stamps the sha: an identical stop goes straight back to him.
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now 2026-10-03T10:00:00Z >/dev/null 2>&1
ok "$(fm "$A" status)|$(fm "$A" auto_retries_used)" "status: review|<none>" "A17a: (handed back, the counters cleared)"
mig "$A" 2026-10-03T10:05:00Z
lead "$A" integration "$R1" 2026-10-03T10:10:00Z
I=$(INOW=2026-10-03T12:00:00Z inp "$A")
ok "$(refused "$I")" "$REFUSED" "A17a: after a hand-back the identical stop is refused at once"
has "$(j "$I" 'd["autoRetryWhy"]')" "$SAME" "A17a: … as the same stop"

# A17a pairs: each second stop is a new run and the same stop: a kill's numbers, its job list, its form (the trap's
# `last wait:` or a SIGKILL's bare wait line) and the old text before `waiting on:` existed all read alike. Pair 1 runs
# end to end; pairs 2 to 4 are rows on its notes (two runs, the first retried), read in process, as are b 3 and d 1, 2,
# 3 and 5 below.
P1_FIRST="merge-task signalled twice (143): last wait: $WAITING on: build (in_progress), alpine (queued)…"
P1_SECOND="merge-task signalled twice (130): last wait: $WAITING on: alpine (queued)…"
a17int a-pair-1
a17first "a pair 1" "$P1_FIRST"
lead "$A" integration "$P1_SECOND" 2026-10-03T08:30:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 2 "A17a pair 1: (the second stop is a run of its own)"
I=$(INOW=2026-10-03T09:30:00Z inp "$A")
ok "$(refused "$I")" "$REFUSED" "A17a pair 1: the same stop → refused"
has "$(j "$I" 'd["autoRetryWhy"]')" "$SAME" "A17a pair 1: the why names the same stop"
PAIR1="$D"
# a17rows <args…> <<'PY': a table on pair 1's notes (ARGS: its first and second reason, SAME, REFUSED, then the args)
a17rows() { intable "$PAIR1" "$P1_FIRST" "$P1_SECOND" "$SAME" "$REFUSED" "$@"; }
a17rows "pair 2" "merge-task signalled twice (143): last wait: $WAITING on: alpine (queued)…" "merge-task signalled twice (143): last wait: $WAITING on: alpine (queued, no runner)…" \
        "pair 3" "merge-task signalled twice (143): last wait: $WAITING on: alpine (queued)…" "merge-task signalled twice (143): $WAITING on: alpine (queued)…" \
        "pair 4" "merge-task signalled twice (143): ${WAITING}…" "merge-task signalled twice (143): last wait: $WAITING on: alpine (queued)…" <<'PY'
first0, second0, SAME, REFUSED, rows = ARGS[0], ARGS[1], ARGS[2], ARGS[3], ARGS[4:]
for k in range(0, len(rows), 3):
    label, first, second = rows[k:k + 3]
    derive((diag(first0), diag(first)), (diag(second0), diag(second)))
    I = inputs("2026-10-03T09:30:00Z")
    ok([I["autoRetry"], I["autoRetryAfter"], I["humanFix"]["act"], I["humanFix"]["handBack"], I["humanFix"]["raise"]], REFUSED,
       "A17a %s: the same stop → refused" % label)
    has(I["autoRetryWhy"], SAME, "A17a %s: the why names the same stop" % label)
PY

# A17b: the other held routes, a GitHub-side exit 1 (never appeared, CANCELLED) and a no-runner set-aside. b 1 and b 2
# run end to end (b 2's notes are pair 1's derived to its reasons, a canary); b 3 is a row on pair 1's notes.
HELD=" job \"alpine\" queued 47 minutes with no runner (run 7, job 8)"
HELD2=" job \"alpine\" queued 112 minutes with no runner (run 9, job 11)"
i=0
while IFS='|' read -r first second chk; do
  i=$((i+1)); a17int "b-$i"
  a17first "b $i" "$first" "$chk"
  lead "$A" integration "$second" 2026-10-03T08:30:00Z
  I=$(INOW=2026-10-03T09:30:00Z inp "$A")
  ok "$(refused "$I")" "$REFUSED" "A17b $i: ${first:0:40}… twice running → refused"
  has "$(j "$I" 'd["autoRetryWhy"]')" "$SAME${first:0:20}" "A17b $i: the why names the same stop"
done <<EOF
merge-task exit 1, GitHub-side: $GH_NEVER|merge-task exit 1, GitHub-side: $GH_NEVER
merge-task exit 1, GitHub-side: $GH_NEVER; held only by jobs no runner took:$HELD|merge-task exit 1, GitHub-side: $GH_NEVER; held only by jobs no runner took:$HELD2|check
EOF
a17rows "merge-task exit 1, GitHub-side: $GH_NEVER; held only by jobs no runner took:$HELD" \
        "merge-task exit 1, GitHub-side: $GH_NEVER; held only by jobs no runner took:$HELD2" \
        "merge-task exit 1, GitHub-side: $GH_CANCEL" "merge-task exit 1, GitHub-side: ${GH_CANCEL/ci (run 7)/ci (run 9)}" <<'PY'
first0, second0, SAME, REFUSED = ARGS[:4]
b2 = ARGS[4:6]
first, second = ARGS[6:8]
canary("A17b 2: (canary) its notes are pair 1's derived to its reasons", os.path.join(TMP, "a17-b-2"),
       (diag(first0), diag(b2[0])), (diag(second0), diag(b2[1])))
derive((diag(first0), diag(first)), (diag(second0), diag(second)))
I = inputs("2026-10-03T09:30:00Z")
ok([I["autoRetry"], I["autoRetryAfter"], I["humanFix"]["act"], I["humanFix"]["handBack"], I["humanFix"]["raise"]], REFUSED,
   "A17b 3: %s… twice running → refused" % first[:40])
has(I["autoRetryWhy"], SAME + first[:20], "A17b 3: the why names the same stop")
PY

# A17c: the exempt routes keep d4's exemption: the identical second stop cools 60 minutes from auto_retry_at
# (INFRA_COOLDOWN_MIN[1]) with no human fix, then reads retryable. c 1 runs end to end (its notes are b 1's derived to
# its reason, a canary); c 2 to 4 are rows on its notes, and on its first stop (kept by a17first) for the 08:05 check.
C1="prepare: origin unreachable three times: fatal: unable to access 'https://github.com/o/r/'"
a17int c-1
a17first "c 1" "$C1" check
lead "$A" integration "$C1" 2026-10-03T08:30:00Z
ok "$(j "$(INOW=2026-10-03T09:00:00Z inp "$A")" '[d["autoRetry"], d["autoRetryClass"], d["autoRetryAfter"], d["humanFix"]]')" \
  '[false,"infra","2026-10-03T09:15+00:00",null]' "A17c 1: ${C1:0:40}… twice → still cooling, no human fix"
ok "$(j "$(INOW=2026-10-03T09:15:00Z inp "$A")" 'd["autoRetry"]')" true "A17c 1: … then retryable (exempt)"
intable "$D" "$C1" "$TMP/kept/a17first-c-1" "merge-task exit 1, GitHub-side: $GH_NEVER" \
  "merge-task exit 8 three times: retryable: PR #5 stays UNKNOWN with nothing required on main (not protected, and this plan holds no rulesets) after 6 re-polls: GitHub has not settled its mergeability yet; nothing merged; re-run" \
  "workflow call failed: no result row" \
  "$TRANSIENT" <<'PY'
c1, first_stop, b1, rows = ARGS[0], ARGS[1], ARGS[2], ARGS[3:]
canary("A17c 1: (canary) its notes are b 1's derived to its reason", SRC, (diag(b1), diag(c1)), base=os.path.join(TMP, "a17-b-1"))
for i, reason in enumerate(rows, 2):
    derive((diag(c1), diag(reason)), base=first_stop)
    I = inputs("2026-10-03T08:05:00Z")
    ok([I["autoRetryClass"], I["autoRetry"], I["autoRetryAfter"]], '["infra",false,"2026-10-03T08:15+00:00"]',
       "A17 c %d: the first stop → infra, cooling 15 minutes" % i)
    derive((diag(c1), diag(reason)))
    I = inputs("2026-10-03T09:00:00Z")
    ok([I["autoRetry"], I["autoRetryClass"], I["autoRetryAfter"], I["humanFix"]], '[false,"infra","2026-10-03T09:15+00:00",null]',
       "A17c %d: %s… twice → still cooling, no human fix" % (i, reason[:40]))
    ok(inputs("2026-10-03T09:15:00Z")["autoRetry"], "true", "A17c %d: … then retryable (exempt)" % i)
PY

# A17d: the controls. A held stop, then a different one, stays retryable after the cool-down: another route, or the same
# opening with another stop (_stop_key): a kill in one wait then in another, one no-runner job then another, a
# GitHub-side never-appeared then a CANCELLED. d 4 runs end to end (its first stop is a settings block, whose retry
# writes a `## Merge settings` row no derivation makes); the others are rows on pair 1's notes.
a17int d-4
a17first "d one no-runner job, then another" "no-runner: required$HELD"
lead "$A" integration "no-runner: required job \"arm64\" queued 47 minutes with no runner (run 7, job 9)" 2026-10-03T08:30:00Z
ok "$(j "$(INOW=2026-10-03T09:30:00Z inp "$A")" '[d["autoRetry"], d["autoRetryClass"]]')" '[true,"infra"]' \
  "A17d one no-runner job, then another: a held stop, then a different one → retryable"
a17rows "a kill, then no-runner" "$R1" "no-runner: required$HELD" \
        "a kill in the in-flight wait, then in the required-checks wait" "$R1" "merge-task signalled twice (143): last wait: PR #5 — waiting on required checks: ci" \
        "a kill in the in-flight wait, then in a BEHIND re-poll" "$R1" "merge-task signalled twice (143): last wait: PR #5 reads BEHIND on an unmoved base — re-polling (1/6)…" \
        "a GitHub-side never-appeared, then a CANCELLED" "merge-task exit 1, GitHub-side: $GH_NEVER" "merge-task exit 1, GitHub-side: $GH_CANCEL" <<'PY'
first0, second0, rows = ARGS[0], ARGS[1], ARGS[4:]
for k in range(0, len(rows), 3):
    label, first, second = rows[k:k + 3]
    derive((diag(first0), diag(first)), (diag(second0), diag(second)))
    I = inputs("2026-10-03T09:30:00Z")
    ok([I["autoRetry"], I["autoRetryClass"]], '[true,"infra"]', "A17d %s: a held stop, then a different one → retryable" % label)
PY
# p1-1's shape: auto_retry_sha came from a plan block, so the first Integration stop is no repeat; its identical second,
# with the budget spent too, names the same stop, never `budget: 2/2 used`.
scen a17-d-plan-sha
mkro; mkt "$A" open; mkt "$B" open
planblock "$A" "$FA"; ar "$A"
ok "$(fm "$A" auto_retry_sha)" "auto_retry_sha: $SHA_A" "A17d p1-1: (the sha is a plan block's)"
setfm "$A" status review; setfm "$A" pr "$PR"; setfm "$A" integrating "2026-10-03T09:10+00:00"
lead "$A" integration "$R1" 2026-10-03T09:20:00Z
ok "$(j "$(INOW=2026-10-03T10:20:00Z inp "$A")" '[d["autoRetry"], d["autoRetryClass"], d["autoRetriesUsed"]]')" '[true,"infra",1]' \
  "A17d p1-1: the first Integration stop after a plan-block retry → retryable (a sha in another section is no repeat)"
ANOW=2026-10-03T10:20:00Z ar "$A"; ok "$rc|$(fm "$A" auto_retries_used)" "0|auto_retries_used: 2" "A17d p1-1: (retried, the budget spent)"
mig "$A" 2026-10-03T10:25:00Z
lead "$A" integration "$R1" 2026-10-03T10:40:00Z
I=$(INOW=2026-10-03T12:00:00Z inp "$A")
ok "$(refused "$I")" "$REFUSED" "A17d p1-1: the identical second stop → refused"
has "$(j "$I" 'd["autoRetryWhy"]')" "$SAME" "A17d p1-1: … as the same stop, not the budget"
# An agent keeps d6: an exit 8 that differs only in its numbers is new feedback.
a17int d-agent
lead "$A" integration "merge-task exit 8 three times: retryable: cannot read PR #5 (HTTP 502)"
ar "$A"; ok "$rc" 0 "A17d agent: (retried)"
mig "$A" 2026-10-03T09:05:00Z
lead "$A" integration "merge-task exit 8 three times: retryable: cannot read PR #5 (HTTP 503)" 2026-10-03T09:10:00Z
ok "$(j "$(INOW=2026-10-03T09:10:00Z inp "$A")" '[d["autoRetry"], d["autoRetryClass"]]')" '[true,"agent"]' \
  "A17d agent: an agent stop equal but for its numbers stays retryable (d6 unchanged)"

# A17e: a kill that names no wait carries the last real reason (the block last re-entered) on its second line, which
# no first-line reader sees: it stays infra and merge-task, a different stop from the reason it carries.
NR="no-runner: required$HELD"
KILL="merge-task signalled twice (143): Terminated"
CARRIED="last real reason (Blocker diagnosis run 1, 2026-10-03T08:00+00:00): $NR"
a17int e
a17first e "$NR"
lead "$A" integration "$KILL" 2026-10-03T08:30:00Z
ok "$(sec "$A" '## Blocker diagnosis' | awk '/^### Run 2 /{on=1; next} on && NF {print; n++} n == 2 {exit}')" "integration: $KILL
$CARRIED" "A17e: Run 2 is the kill, then the last real reason, labelled with its run and stamp"
I=$(INOW=2026-10-03T09:00:00Z inp "$A")
ok "$(j "$I" '[d["autoRetryClass"], d["autoRetry"], d["autoRetryAfter"]]')" '["infra",false,"2026-10-03T09:30+00:00"]' \
  "A17e: the kill stays infra and is a different stop from the one it carries (cooling)"
ok "$(lastev set-aside 'd["reasonClass"]')" '"merge-task"' "A17e: the set-aside's reasonClass is the kill's (merge-task)"
ok "$(j "$(INOW=2026-10-03T09:30:00Z inp "$A")" 'd["autoRetry"]')" true "A17e: … then retryable"
ANOW=2026-10-03T09:30:00Z ar "$A"; ok "$rc" 0 "A17e: (the kill retried)"
mig "$A" 2026-10-03T09:35:00Z
lead "$A" integration "$KILL" 2026-10-03T09:40:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 2 "A17e: the second identical kill re-carries the same line verbatim: no Run 3"
I=$(INOW=2026-10-03T11:00:00Z inp "$A")
ok "$(refused "$I")" "$REFUSED" "A17e: the same kill twice running → refused"
has "$(j "$I" 'd["autoRetryWhy"]')" "${SAME}$KILL; $CARRIED" "A17e: the why holds the kill and the reason it carries"
# A kill that names its wait carries nothing: the trap's `last wait:` form, and a SIGKILL's bare wait line, here a
# re-poll's, which never says `waiting`.
i=0
while IFS='|' read -r label kill; do
  i=$((i+1)); a17int "e-wait-$i"
  a17first "e wait $i" "$NR"
  lead "$A" integration "$kill" 2026-10-03T08:30:00Z
  hasnt "$(sec "$A" '## Blocker diagnosis')" "last real reason" "A17e: a kill naming its wait ($label) carries nothing"
done <<EOF
the trap's form|$R1
a SIGKILL's re-poll|merge-task signalled twice (137): PR #5 reads BEHIND on an unmoved base — re-polling (1/6)…
EOF
# The bounds: no auto_retry_sha; an own-run block on top (retried); auto_retry_sha naming another block.
a17int e-no-sha
lead "$A" integration "$NR"
setfm "$A" status review; setfm "$A" integrating "2026-10-03T08:20+00:00"
lead "$A" integration "$KILL" 2026-10-03T08:30:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")|$(sec "$A" '## Blocker diagnosis' | grep -c 'last real reason')" "2|0" "A17e: no auto_retry_sha → no carry"
scen a17-e-own
mkro; mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; mkt "$B" open
lead "$A" own "merge-task: ERROR: PR #5 has a MERGE CONFLICT with main (mergeStateStatus=DIRTY) on the integrated base — nothing was merged."
ar "$A"; ok "$rc" 0 "A17e own: (the own-run block retried)"
setfm "$A" status review; setfm "$A" integrating "2026-10-03T09:10+00:00"
lead "$A" integration "$KILL" 2026-10-03T09:20:00Z
hasnt "$(sec "$A" '## Blocker diagnosis')" "last real reason" "A17e: an own-run block on top → no carry"
a17int e-other-sha
a17first "e other sha" "$NR"
setfm "$A" auto_retry_sha 0123456789ab
lead "$A" integration "$KILL" 2026-10-03T08:30:00Z
hasnt "$(sec "$A" '## Blocker diagnosis')" "last real reason" "A17e: auto_retry_sha naming another block → no carry"

# ── A18: a settings block (ADR 0080, p47-9) ──────────────────────────────────────────────────────────────────────
# A no-runner or unreported-context block is a settings block: the same stop twice running is the settings point,
# where merge-settings.py `free` changes the merge setting (a null humanFix, its deadline as autoRetryAfter); a block
# whose setting changed (a `changed` row) re-enters once, past the same stop and the budget (22a); the verb's one save
# writes the `re-entered` boundary that consumes it, so the block back, in the same minute too, is H10.
FP_NR=$(sha12 $'no-runner\nalpine')
msrow() { local s="$1"; shift; { grep -q '^## Merge settings$' "$D/$s.md" || printf '\n## Merge settings\n\n'; printf '%s\n' "$@"; } >> "$D/$s.md"; }
reentered() { sec "$A" '## Merge settings' | grep -c ' re-entered$'; }
a18() { a17int "$1"; a17first "$1" "no-runner: required$HELD"; lead "$A" integration "no-runner: required$HELD2" 2026-10-03T08:30:00Z; }
a18 settings-point
I=$(INOW=2026-10-03T09:00:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["humanFix"], d["autoRetryAfter"], d["settingsBlock"]["state"], d["settingsBlock"]["due"]]')" \
  '[false,null,"2026-10-03T09:30+00:00","unfreed",true]' "A18: the same no-runner stop twice running → the settings point, due for free"
ok "$(reentered)" 1 "A18: (the first retry wrote its boundary)"
# 22a: a changed block re-enters at once, past the same stop and a spent budget
setfm "$A" auto_retries_used 2
msrow "$A" "- 2026-10-03T09:00:10+00:00 changing aaaaaaaaaaaa $FP_NR: protection o/r@master: removed \"alpine\"" \
  "  aaaaaaaaaaaa before: {}" "  aaaaaaaaaaaa after: {}" "  aaaaaaaaaaaa undo: true" "- 2026-10-03T09:00:11+00:00 changed aaaaaaaaaaaa"
I=$(INOW=2026-10-03T09:01:00Z inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["humanFix"], d["settingsBlock"]["state"]]')" '[true,null,"changed"]' \
  "A18 22a: a changed block → autoRetry true despite the same stop and 2/2 used"
ANOW=2026-10-03T09:01:00Z ar "$A"
ok "$rc|$(fm "$A" status)|$(reentered)" "0|status: review|2" "A18 22a: the verb re-enters it and writes exactly one re-entered row in its save"
# S1: the identical block back in the same minute (no new run), and with a new text: H10 `did not free it`
mig "$A" 2026-10-03T09:01:20Z
lead "$A" integration "no-runner: required$HELD2" 2026-10-03T09:01:40Z
I=$(INOW=2026-10-03T09:01:50Z inp "$A")
ok "$(refused "$I")" "$REFUSED" "A18 S1: the identical block in the same minute → H10, never a second 22a"
has "$(j "$I" 'd["autoRetryWhy"]')" "the merge setting changed for you on 2026-10-03T09:00:11+00:00 did not free it" "A18 S1: … it did not free it"
setfm "$A" status review; setfm "$A" integrating "2026-10-03T09:01:20+00:00"
lead "$A" integration "no-runner: required${HELD2/112 minutes/113 minutes}" 2026-10-03T09:01:45Z
ok "$(grep -c '^### Run ' "$D/$A.md")|$(refused "$(INOW=2026-10-03T09:01:50Z inp "$A")")" "3|$REFUSED" \
  "A18 S1: a new text in the same minute (a run of its own) → H10 too"
# a hand-back of a re-entry block writes the boundary too
a18 hand-back-boundary
msrow "$A" "- 2026-10-03T09:00:10+00:00 changing aaaaaaaaaaaa $FP_NR: protection o/r@master: removed \"alpine\"" \
  "- 2026-10-03T09:00:11+00:00 changed aaaaaaaaaaaa"
python3 "$SCRIPT" hand-back --tasks "$A" --tasks-dir "$D" --now 2026-10-03T09:02:00Z >/dev/null 2>&1
ok "$(fm "$A" status)|$(reentered)" "status: review|2" "A18: a hand-back of a changed block writes its boundary"
# a failed task save writes no row, and the verdict stays 22a
a18 failed-save
msrow "$A" "- 2026-10-03T09:00:10+00:00 changing aaaaaaaaaaaa $FP_NR: protection o/r@master: removed \"alpine\"" \
  "- 2026-10-03T09:00:11+00:00 changed aaaaaaaaaaaa"
chmod a-w "$D/$A.md"
ANOW=2026-10-03T09:01:00Z ar "$A"
chmod u+w "$D/$A.md"
ok "$rc|$(reentered)|$(j "$(INOW=2026-10-03T09:01:00Z inp "$A")" 'd["autoRetry"]')" "1|1|true" \
  "A18: a failed task save leaves no boundary row, and the verdict stays 22a"
# R4: an unreported-context block carries no sha, so the same rename on another head is the same stop
UR="unreported-context: required check \"build\" is reported by no check run or status on the PR's head, and no run on it is in flight"
a17int ur; a17first ur "$UR" check
lead "$A" integration "$UR" 2026-10-03T08:30:00Z
I=$(INOW=2026-10-03T09:00:00Z inp "$A")
ok "$(j "$I" '[d["autoRetryClass"], d["settingsBlock"]["kind"], d["settingsBlock"]["contexts"], d["settingsBlock"]["due"]]')" \
  '["infra","unreported-context",["build"],true]' "A18 R4: unreported-context on a second head is the same stop: due for free"
ok "$(lastev set-aside 'd["reasonClass"]')" '"unreported-context"' "A18: its set-aside's reasonClass is unreported-context"
# A18 spent (ADR 0080 d2): a budget already spent at a settings block's first sighting (auto_retries_used equal to
# auto_retries, 2 of 2) never makes it due: it gets its one infra cool-down retry, 15 minutes, free of the budget (the
# verb takes the counter one past it, as 22a's re-entry does), and only the identical stop after that retry is the
# settings point. No-runner and unreported-context alike.
for k in nr ur; do
  r="no-runner: required$HELD"; r2="no-runner: required$HELD2"; [ "$k" = ur ] && { r=$UR; r2=$UR; }
  a17int "spent-$k"; setfm "$A" auto_retries_used 2
  lead "$A" integration "$r"
  I=$(INOW=2026-10-03T08:05:00Z inp "$A")
  ok "$(j "$I" '[d["autoRetry"], d["humanFix"], d["autoRetryAfter"], d["settingsBlock"]["state"], d["settingsBlock"]["due"], d["settingsBlock"]["freeNow"]]')" \
    '[false,null,"2026-10-03T08:15+00:00","unfreed",false,false]' "A18 spent ($k): the first sighting with 2/2 used → not due, the 15-minute cool-down"
  hasnt "$(j "$I" 'd["autoRetryWhy"]')" "budget:" "A18 spent ($k): … never the budget's H10"
  ok "$(j "$(INOW=2026-10-03T08:15:00Z inp "$A")" '[d["autoRetry"], d["settingsBlock"]["due"]]')" '[true,false]' \
    "A18 spent ($k): … then retryable, still not due"
  ANOW=2026-10-03T08:15:00Z ar "$A"
  ok "$rc|$(fm "$A" status)|$(fm "$A" auto_retries_used)" "0|status: review|auto_retries_used: 3" \
    "A18 spent ($k): auto-retry re-enters it, its counter one past the budget"
  mig "$A" 2026-10-03T08:20:00Z
  lead "$A" integration "$r2" 2026-10-03T08:30:00Z
  I=$(INOW=2026-10-03T08:35:00Z inp "$A")
  ok "$(j "$I" '[d["autoRetry"], d["humanFix"], d["settingsBlock"]["state"], d["settingsBlock"]["due"], d["settingsBlock"]["freeNow"]]')" \
    '[false,null,"unfreed",true,true]' "A18 spent ($k): the identical stop after that retry → the settings point, due"
  has "$(j "$I" 'd["autoRetryWhy"]')" "; same stop twice running at Integration: " "A18 spent ($k): … its why the same stop, never the budget"
done
# The free retry is given once: another settings stop after it, its counter past the budget, is cause 24's Overtime run
# (ADR 0070 d3: after the 240-minute cool-down), never a second free retry.
a17int spent-once; setfm "$A" auto_retries_used 2
lead "$A" integration "no-runner: required$HELD"
ANOW=2026-10-03T08:15:00Z ar "$A"; ok "$rc" 0 "A18 spent: (the free retry)"
mig "$A" 2026-10-03T08:20:00Z
lead "$A" integration 'no-runner: required job "arm64" queued 47 minutes with no runner (run 7, job 9)' 2026-10-03T08:30:00Z
I=$(INOW=2026-10-03T09:40:00Z inp "$A")
ok "$(refused "$I")|$(j "$I" 'd["settingsBlock"]["due"]')" '[false,"2026-10-03T12:30+00:00",null]|false' \
  "A18 spent: a second first sighting past the budget → 24's Overtime cool-down, never a second free retry"
has "$(j "$I" 'd["autoRetryWhy"]')" "infra cool-down: retries at 2026-10-03T12:30+00:00" "A18 spent: … its why the Overtime's cool-down"

# ── A15: the pins ───────────────────────────────────────────────────────────────────────────────────────────
pin() {
  python3 - "$SCRIPT" <<'PY'
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(json.dumps({"fix": list(m.MERGE_TASK_FIXABLE), "gone": m.BRANCH_GONE_MARK, "declined": m.DECLINED_MARK,
                  "cool": list(m.QUOTA_COOLDOWN_MIN), "infra": list(m.INFRA_COOLDOWN_MIN), "keys": list(m.AUTO_RETRY_KEYS),
                  "mtInfra": list(m.MERGE_TASK_INFRA), "settling": m.MERGE_TASK_SETTLING_MARK, "noRunner": m.NO_RUNNER_OPENING,
                  "unreported": m.UNREPORTED_OPENING,
                  "ghOpening": m.MERGE_TASK_GITHUB_OPENING, "lastWait": m.MERGE_TASK_LAST_WAIT_MARK,
                  "sameStop": list(m.SAME_STOP_OPENINGS), "waitWords": list(m.MERGE_TASK_WAIT_WORDS)}))
PY
}
P=$(pin)
while IFS= read -r frag; do
  ok "$(grep -c -F -- "$frag" "$MT" | awk '{print ($1 > 0)}')" 1 "A15: MERGE_TASK_FIXABLE \"$frag\" is merge-task.sh's text"
done < <(j "$P" '"\n".join(d["fix"])')
ok "$(j "$P" 'len(d["fix"])')" 2 "A15: (two fixable texts)"
while IFS= read -r frag; do
  ok "$(grep -c -F -- "$frag" "$MT" | awk '{print ($1 > 0)}')" 1 "A15: MERGE_TASK_INFRA \"$frag\" is merge-task.sh's text"
done < <(j "$P" '"\n".join(d["mtInfra"])')
ok "$(grep -c -F -- "$(j "$P" 'd["settling"]')" "$MT" | awk '{print ($1 > 0)}')" 1 "A15: MERGE_TASK_SETTLING_MARK is merge-task.sh's text"
ok "$(grep -c -F -- "$(j "$P" 'd["noRunner"]')" "$MT" | awk '{print ($1 > 0)}')" 1 "A15: NO_RUNNER_OPENING is merge-task.sh's exit-4 text"
ok "$(grep -c -F -- "set_aside \"$(j "$P" 'd["unreported"]') " "$MT" | awk '{print ($1 > 0)}')" 1 "A15: UNREPORTED_OPENING is merge-task.sh's exit-4 text"
ok "$(grep -F -- 'set_aside "unreported-context:' "$MT" | grep -cE 'IHEAD|S_HEAD')" 0 \
  "A15: merge-task's unreported-context set-aside names no head sha (_stop_key reads two heads alike)"
ok "$(grep -c -F -- "$(j "$P" 'd["ghOpening"]')" "$SKILL" | awk '{print ($1 > 0)}')" 1 "A15: MERGE_TASK_GITHUB_OPENING is execute SKILL.md's reason"
ok "$(grep -c -F -- "$(j "$P" 'd["lastWait"]')" "$MT" | awk '{print ($1 > 0)}')" 1 "A15: MERGE_TASK_LAST_WAIT_MARK is merge-task.sh's signal line"
# Every wait merge-task.sh names (each wait_line call) holds a wait word, so a SIGKILL's bare wait line reads as a wait.
unworded() {  # the wait_line calls in merge-task.sh holding none of the words in $1 (`|`-joined): `ok`, or `none` found
  python3 - "$MT" "$1" <<'PY'
import re, sys
words = sys.argv[2].split("|")
calls = [l.strip() for l in open(sys.argv[1]) if re.match(r"\s*wait_line \"", l)]
bad = [c for c in calls if not any(w in c for w in words)]
print("none" if not calls else "; ".join(bad) or "ok")
PY
}
ok "$(unworded "$(j "$P" '"|".join(d["waitWords"])')")" ok "A15: every wait_line in merge-task.sh names its wait by one of MERGE_TASK_WAIT_WORDS"
ok "$(j "$P" 'd["sameStop"]')" '["merge-task signalled twice","merge-task exit 1, GitHub-side:","no-runner:","unreported-context:"]' \
  "A15: SAME_STOP_OPENINGS (the held Integration routes, the two settings blocks among them)"
for frag in "same stop twice running" "last real reason"; do
  ok "$(grep -c -F -- "$frag" "$SKILL" | awk '{print ($1 > 0)}')" 1 "A15: execute SKILL.md states \"$frag\""
done
for frag in "(not OPEN/MERGED)" "is not on origin" "not the default branch" "merge queue required" "a NON-check gate" \
            "GitHub refused to merge" "is not confirmed merged" "stays BEHIND" "unexpected mergeStateStatus"; do
  ok "$(grep -c -F -- "$frag" "$MT" | awk '{print ($1 > 0)}')" 1 "A15: the human text \"$frag\" (A4) is merge-task.sh's"
done
ok "$(grep -c -F -- "$(j "$P" 'd["gone"]')" "$LI" | awk '{print ($1 > 0)}')" 1 "A15: BRANCH_GONE_MARK is lead-integrate.py prepare's text"
ok "$(grep -c -F -- "$(j "$P" 'd["declined"]')" "$SKILL" | awk '{print ($1 > 0)}')" 1 "A15: DECLINED_MARK is execute SKILL.md's decline reason"
ok "$(j "$P" 'd["cool"]')" '[30,60,120,240,480]' "A15: QUOTA_COOLDOWN_MIN"
ok "$(j "$P" 'd["infra"]')" '[15,60,240]' "A15: INFRA_COOLDOWN_MIN"
ok "$(grep -c -F -- "a short cool-down, 15, then 60, then 240 minutes (the last repeating)" "$SKILL" | awk '{print ($1 > 0)}')" 1 \
  "A15: execute SKILL.md states INFRA_COOLDOWN_MIN"
ok "$(grep -c -F -- "after a cool-down of 30, 60, 120, 240, then 480 minutes" "$SKILL" | awk '{print ($1 > 0)}')" 1 \
  "A15: execute SKILL.md states QUOTA_COOLDOWN_MIN"
ok "$(j "$P" 'd["keys"]')" '["auto_retries_used","quota_retries_used","auto_retry_sha","auto_retry_at","overtime_used","auto_retry_raised"]' "A15: the six markers"

echo
if [ "$fail" -eq 0 ]; then echo "reconcile-rollout auto-retry: ALL PASS"; else echo "reconcile-rollout auto-retry: FAILED"; fi
exit "$fail"
