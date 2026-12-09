#!/usr/bin/env bash
# p18-3 (ADR 0035): one Human fix per refusal. lead-integrate.py auto_retry_verdict names the one fixed act that moves a
# set-aside block no agent may move (`inputs`' humanFix: {act, detail, handBack, label, raise}), and reads the one shared
# answer (`inputs`' answerRecorded, reconcile-rollout.py _answer_recorded). reconcile-rollout.py record-answer is the only
# writer of an answer, hand-back spends every live answer and takes `--answer <stamp>` as a compare-and-swap, and an
# answered block is never retried.
#   H  each Human-fix branch (H0a-H0f the answer overlay, a `left` question and a `left` null cause included; H2-H13,
#      H12 under an answer and a question; H10-same-infra, the same held stop twice running at Integration, a settings
#      block (ADR 0080) due for merge-settings.py free and its deadline, anchor, left, restored, spent change and spent
#      clear; the null cases). Some rows are read in reconcile-rollout-auto-retry.test.sh, on the A4 scenario that
#      builds the same block: H1, H3 (RACE and UNVERIFIED), H5 after a descope, H6, H7 at Integration, H8, H10's
#      merge-task text and declined merge, H11 and the autoRevise null case; H4 for an own run's question is read on
#      A3, H12's first read (its act and detail) on A6's invalid stamps and the cooling null case on A10; no H10 for a
#      budget spent at its first sighting is A18 spent's. H10's four openings other than the lead's own row are rows
#      on that row's note, read in process (intable, p58-8), with h9-iterations' note the canary of the swap
#   K  --max-review-rounds is an overlay humanFix ignores; the keys today's callers read are unchanged
#   L  the label forms, and `ask 2` after a spent answer
#   N  answerRecorded: the live forms, the dead keys, each re-entry stamp, ties and unparseable stamps (all but the
#      first two reads are rows on one plan-blocked note, each with the suite's own edits, read in process)
#   W  record-answer: the save, its refusals (a decision beside an open question included), --raise for all three
#      fields, --pr, the stamp bump, supersede
#   B  hand-back: --answer's compare-and-swap, the spend, a refused hand-back spends nothing
#   X  the races between the lead's Recorded answer, repair and the other verbs (auto-retry on an answered block is
#      reconcile-rollout-auto-retry.test.sh's A16)
# The blocks are built through the real `reconcile` (and `lead-integrate.py set-aside` for the lead's own rows).
# Hermetic: HOME is an empty dir of its own (rollout-settings.py reads ~/.config/thread/rollouts.toml), each scenario's
# Project root is a plain temp dir that groot makes a git checkout for mark-started (which arms the task window against
# it, p26-3, with the canary's records in a temp THREAD_GIT_ENV_DIR outside the scenario dir), and the Run record lands
# in each scenario's own dir. Every other git read of a root is an origin lookup, which on a plain root climbs through
# $TMP's parents, so the suite is hermetic only while mktemp's dir is outside any git checkout (reconcile-rollout.py
# drops every GIT_* before it calls git, so GIT_CEILING_DIRECTORIES cannot stop the climb). Temp notes only; no vault,
# no network.
# Usage: bash reconcile-rollout-human-fix.test.sh   (exit 0 = pass)
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
unset $(git rev-parse --local-env-vars 2>/dev/null)
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
LI="$HERE/../scripts/lead-integrate.py"
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'chmod -R u+w "$TMP" 2>/dev/null; rm -rf "$TMP"' EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
unset CLAUDE_CODE_SESSION_ID CLAUDE_CONFIG_DIR XDG_STATE_HOME
export THREAD_EVENTS_DIR="$TMP/events"
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
NOW=2026-10-03T09:00:00Z
S_NOW="2026-10-03T09:00+00:00"
PR=https://github.com/o/r/pull/5
REVISE='revise: rejected at Integration re-review — revise on the branch, then re-integrate'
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
Q='Which migration tool: alembic or yoyo?'

D=""
# scen <name>: a fresh tasks dir $D and its Project root $D/root, a plain dir. groot makes it a checkout for
# mark-started's --arm-repo (ms), the canary's arm being the one reader that needs one; every other git read of the
# root is an origin lookup, which a plain dir answers as an empty repo does (no origin).
scen() { D="$TMP/$1"; mkdir -p "$D/root"; echo "== $1"; export THREAD_EVENTS_DIR="$D/events" THREAD_GIT_ENV_DIR="$TMP/git-env/$1"; rm -rf "$HOME/.config"; }
mkro() {
  { printf -- '---\ntags: [task, rollout]\nstatus: in_progress\nprotocol_version: 5\nparallel_ceiling: 3\nprojects:\n  - "[[Proj]]"\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s/root`\n\n## Queue\n\n- [[%s]]\n- [[%s]]\n' "$D" "$A" "$B"; } > "$D/$RO.md"
}
mkt() {
  local s="$1" st="$2"; shift 2
  { printf -- '---\ntags: [task]\nstatus: %s\nscope: cross-cutting\nrollout: "[[%s]]"\n' "$st" "$RO"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\n**Do.**\n\n- add the migration\n- consider a rollback path\n'; } > "$D/$s.md"
}
fm() { grep -m1 "^$2:" "$D/$1.md" || echo "<none>"; }
setfm() {
  python3 - "$D/$1.md" "$2" "$3" <<'PY'
import re, sys
p, k, v = sys.argv[1:]
t = open(p).read()
head, body = t.split("\n---\n", 1)
lines = head.split("\n")
idx = [i for i, l in enumerate(lines) if re.match(r"^%s:" % re.escape(k), l)]
if v == "<drop>":
    lines = [l for i, l in enumerate(lines) if i not in idx]
elif idx:
    lines[idx[0]] = "%s: %s" % (k, v)
else:
    lines.append("%s: %s" % (k, v))
open(p, "w").write("\n".join(lines) + "\n---\n" + body)
PY
}
sec() { awk -v h="$2" '$0==h{on=1; next} on && /^## /{exit} on{print}' "$D/$1.md"; }
row() {
  python3 -c 'import json,sys
s, st, d = sys.argv[1:4]
r = {"slug": s, "scope": "cross-cutting", "status": st, "prUrl": "", "blockerDiagnosis": d}
if len(sys.argv) > 4: r.update(json.loads(sys.argv[4]))
print(json.dumps({"rolloutSlug": "ro", "tasks": [r]}))' "$@"
}
rec() { python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "${2:-2026-10-03T08:00:00Z}" <<<"$1" >/dev/null; }
lead() { printf '%s' "$3" | python3 "$LI" set-aside --note "$D/$1.md" --kind "$2" | python3 "$SCRIPT" reconcile --result - --tasks-dir "$D" --now "${4:-2026-10-03T08:00:00Z}" >/dev/null; }
inp() { python3 "$LI" inputs --note "$D/$1.md" --now "${INOW:-$NOW}" "${@:2}"; }
ar() { out=$(python3 "$SCRIPT" auto-retry --tasks "$1" --rollout "$D/$RO.md" --tasks-dir "$D" --now "${ANOW:-$NOW}" "${@:2}" 2>&1); rc=$?; }
ra() { out=$(python3 "$SCRIPT" record-answer --tasks "$1" --rollout "$D/$RO.md" --tasks-dir "$D" --now "${RNOW:-$NOW}" "${@:2}" 2>&1); rc=$?; }
hb() { out=$(python3 "$SCRIPT" hand-back --tasks "$1" --tasks-dir "$D" --now "${HNOW:-$NOW}" "${@:2}" 2>&1); rc=$?; }
# groot: make $D/root a git checkout (on master, no commits), once.
groot() { [ -d "$D/root/.git" ] || git -c init.defaultBranch=master init -q "$D/root"; }
# ms <slug> [now]: the lead's mark-started, which arms the task window (p26-3) against $D/root; a refusal fails loudly.
ms() {
  local o
  groot
  o=$(python3 "$SCRIPT" mark-started --tasks "$1" --tasks-dir "$D" --now "${2:-$NOW}" --arm-repo "$D/root" --arm-default master 2>&1) \
    || { echo "FAIL - mark-started $1 exited $?: $o"; fail=1; }
}
j() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); v=eval(sys.argv[1]); print(v if isinstance(v, str) else json.dumps(v, separators=(",", ":"), sort_keys=True))' "$2"; }
# hf <inputs json>: [act, handBack, raise] of humanFix, or null
hf() { j "$1" '[d["humanFix"]["act"], d["humanFix"]["handBack"], d["humanFix"]["raise"]] if d["humanFix"] else None'; }
fix() { j "$1" "d['humanFix']['$2'] if d['humanFix'] else None"; }
ans() { j "$1" '[d["answerRecorded"]["form"], d["answerRecorded"]["stamp"]] if d["answerRecorded"] else None'; }
# intable <base dir> [args…] <<'PY' … PY: a table of `inputs` reads in one process (p58-8, a copy of
# reconcile-rollout-auto-retry.test.sh's). The prelude loads lead-integrate.py once and copies the base dir's notes to
# a dir of its own under $TMP (its three notes; the base is never written);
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
planblock() {  # planblock <slug> <feedback> [now] [extra row json]
  local extra="${4:-}"; [ -n "$extra" ] || extra='{}'
  setfm "$1" status in_progress; setfm "$1" owner execute-test; rec "$(row "$1" plan-blocked "$2" "$extra")" "${3:-2026-10-03T08:00:00Z}"
}
# entry <slug> <line>: a hand-written `## Repair input` entry (the shape record-answer writes)
entry() { python3 - "$D/$1.md" "$2" <<'PY'
import sys
p, line = sys.argv[1:]
t = open(p).read()
if "\n## Repair input\n" in t:
    t = t.replace("\n## Repair input\n\n", "\n## Repair input\n\n" + line + "\n", 1)
else:
    t = t.rstrip("\n") + "\n\n## Repair input\n\n" + line + "\n"
open(p, "w").write(t)
PY
}
needs() { printf '\n## Needs you\n\n%s\n' "$2" >> "$D/$1.md"; }
# the lead's *Recorded answer* predicate, read off inputs
predicate() { j "$1" 'bool(d["answerRecorded"] and d["answerRecorded"]["form"] == "hand-back" and d["humanFix"] is None)'; }
SHA_A=$(sha12 "$FA"); SHA_B=$(sha12 "$FB")
RB1="{\"prUrl\":\"$PR\",\"reviewHistory\":[{\"round\":1,\"feedback\":[\"a\"]}]}"   # an own run's review-blocked row
# A malformed Overtime counter fails closed (cause 20, ADR 0070 d4): H9 or H10 by what the block's run spent, whatever the
# budget. It stands in for the spent budget these rows used to read (a spent budget is now an Overtime run or a take-out,
# p39-14), and hand-back never clears it, so a re-block after a hand-back stays his too.
FC="overtime_used: x"
SETTINGS_KEYS='["autoRetry","autoRetryWhy","autoRetryError","autoRetryClass","autoRetryBudget","autoRetriesUsed","quotaRetriesUsed","fingerprint","autoRetryRaise","autoRetryAfter"]'

# An Integration set-aside with a pr: and budget left (merge-task's exit 8, retryable): A, at Integration.
int_retryable() { mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"; lead "$A" integration "merge-task exit 8 three times: retryable: cannot read PR #5 (HTTP 502)"; }
# A plain rejection (the seeded revise's): A, blocked at its run.
plain_rejection() {
  mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00" "$@"
  local diag="$REVISE

Round 1 (Integration) rejection:
- the merge dropped the retry guard"
  local extra="{\"prUrl\":\"$PR\",\"reviewHistory\":[{\"round\":1,\"stage\":\"integration\",\"feedback\":[\"the merge dropped the retry guard\"]}],\"integration\":{\"outcome\":\"rejected\",\"path\":\"judge-only\",\"headSha\":\"$B40\",\"baseSha\":\"$C40\",\"anchor\":{\"headSha\":\"$A40\"},\"metrics\":{\"startedAt\":\"2026-10-03T07:00:00Z\"}}}"
  rec "$(row "$A" blocked "$diag" "$extra")"
}
# A review-blocked note re-entering a revise (its last Integration line rejected), lastRound 3.
revise_blocked() {
  mkt "$A" review "pr: $PR" "ready: 2026-10-03T06:00+00:00" "integrating: 2026-10-03T07:00+00:00" "$@"
  local extra="{\"prUrl\":\"$PR\",\"reviewHistory\":[{\"round\":1,\"feedback\":[\"a\"]},{\"round\":2,\"feedback\":[\"b\"]},{\"round\":3,\"stage\":\"integration\",\"feedback\":[\"c\"]}],\"integration\":{\"outcome\":\"rejected\",\"path\":\"judge-only\",\"headSha\":\"$B40\",\"baseSha\":\"$C40\",\"anchor\":{\"headSha\":\"$A40\"},\"metrics\":{\"startedAt\":\"2026-10-03T07:00:00Z\"}}}"
  rec "$(row "$A" review-blocked "" "$extra")"
}

# ── H0: the answer overlay ──────────────────────────────────────────────────────────────────────────────────────
scen h0a
mkro; mkt "$B" open
int_retryable
needs "$A" "$Q"
I=$(inp "$A"); FP=$(j "$I" 'd["fingerprint"]')
ok "$(hf "$I")" '["answer the question",true,null]' "H0a: (a question on a retryable Integration set-aside: H4, handBack true)"
ra "$A" --kind needs-you --ask "$Q" --answer "restore the closed PR first" --fingerprint "$FP" --form awaiting-repair
ok "$rc" 0 "H0a: record-answer --form awaiting-repair exits 0"
ok "$(sec "$A" '## Needs you')" "" "H0a: the section is removed"
I=$(inp "$A")
ok "$(j "$I" '[d["autoRetry"], d["answerRecorded"]["form"]]')" '[false,"awaiting repair"]' "H0a: the cause would retry, yet autoRetry is false"
has "$(j "$I" 'd["autoRetryWhy"]')" "answered for this block (awaiting repair, $S_NOW): " "H0a: why names the answer"
ok "$(hf "$I")" '["finish the recorded answer",false,null]' "H0a: H0, handBack false"
has "$(fix "$I" detail)" "(block $FP; awaiting repair): \"$Q\" → restore the closed PR first" "H0a: its detail is the entry line"
ok "$(predicate "$I")" false "H0a: the lead's Recorded answer predicate is false"
before=$(snap); ar "$A"
ok "$rc|$(snap)" "1|$before" "H0a: auto-retry exits 1 and writes nothing"
has "$out" "not auto-retryable: answered for this block" "H0a: auto-retry's ERROR names the answer"

scen h0b
mkro; mkt "$B" open
mkt "$A" in_progress "owner: execute-test"
rec "$(row "$A" blocked 'integration: base moved before the merge 4 times in a row')"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $FP): \"restore it?\" → yes"
I=$(inp "$A")
ok "$(ans "$I")" '["hand-back","2026-10-03T08:30+00:00"]' "H0b: a hand-written hand-back answer reads live"
ok "$(hf "$I")" '["finish the recorded answer",false,null]' "H0b: its cause is H6 (no pr:), so H0, never the lead's hand-back"
ok "$(predicate "$I")" false "H0b: the predicate is false"

scen h0c
mkro; mkt "$B" open
int_retryable; setfm "$A" pr '"#5"'
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $FP): \"hand it back?\" → yes"
I=$(inp "$A" --repo "$D/root")
ok "$(j "$I" 'd["prUrlError"] != ""')" true "H0c Integration: (a bare #5 with no GitHub origin: prUrlError)"
ok "$(hf "$I")|$(predicate "$I")" '["finish the recorded answer",false,null]|false' "H0c Integration: H0 over H7, the predicate false"
scen h0c-revise
mkro; mkt "$B" open
plain_rejection; setfm "$A" pr '"#5"'
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $FP): \"hand it back?\" → yes"
I=$(inp "$A" --repo "$D/root" --max-review-rounds 4)
ok "$(hf "$I")|$(predicate "$I")" '["finish the recorded answer",false,null]|false' "H0c revise-shaped: H0 over H7 (rule 10), the predicate false"

scen h0d
mkro; mkt "$B" open
mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"
lead "$A" integration "origin/audit-fix/p1-1-a does not exist — the PR branch is gone"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $FP): \"recut?\" → yes"
I=$(inp "$A")
ok "$(hf "$I")|$(predicate "$I")" '["finish the recorded answer",false,null]|false' "H0d: a hand-back answer on H8 is H0"

# H0e: a `## Needs you` question answered `left`. record-answer removes the section, so the item's what is no longer the
# question and its act is the cause's: execute § 6.5 (c) lists a `left` item by its form and never pushes it.
scen h0e
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA" 2026-10-03T08:00:00Z "{\"needsHuman\":\"$Q\"}"
ok "$(hf "$(inp "$A")")" '["answer the question",true,null]' "H0e: (a question: H4)"
ra "$A" --kind needs-you --ask "$Q" --answer "leave it for now" --fingerprint "$SHA_A" --form left
ok "$rc|$(sec "$A" '## Needs you')" "0|" "H0e: --form left on the question exits 0 and removes the section"
I=$(inp "$A")
ok "$(ans "$I")|$(predicate "$I")" "[\"left\",\"$S_NOW\"]|false" "H0e: answerRecorded reads left (the form § 6.5 (c) skips the push on); never the lead's"
ok "$(hf "$I")" '["hand back or defer",true,null]' "H0e: the act is now the cause's (H10), not answer the question: the item text changed"
has "$(fix "$I" detail)" "left on your answer of $S_NOW: malformed overtime_used" "H0e: its detail names the left answer, then the cause"
# H0f: a `left` answer on a block whose cause has no fix (a retry is due): the overlay's H10, never null.
scen h0f
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"
ok "$(j "$(inp "$A")" '[d["autoRetry"], d["humanFix"]]')" '[true,null]' "H0f: (the cause would retry: no fix)"
ra "$A" --kind decision --ask "retry it?" --answer "no, leave it" --fingerprint "$SHA_A" --form left
I=$(inp "$A")
ok "$(j "$I" 'd["autoRetry"]')|$(hf "$I")|$(ans "$I")" "false|[\"hand back or defer\",true,null]|[\"left\",\"$S_NOW\"]" "H0f: a left answer on a null cause reads H10, form left"
ok "$(fix "$I" detail)" "left on your answer of $S_NOW: nothing else holds it" "H0f: its detail"

# ── H1-H12 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
scen h2
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"; setfm "$A" rollout '"[[proj-rollout-missing]]"'
I=$(inp "$A")
ok "$(hf "$I")" "[\"fix its rollout: or defer\",false,null]" "H2: no rollout note"

scen h4-revise
mkro; mkt "$B" open
plain_rejection; setfm "$A" pr '"#5"'; needs "$A" "$Q"
I=$(inp "$A" --repo "$D/root" --max-review-rounds 4)
ok "$(hf "$I")" '["answer the question",false,null]' "H4: a prUrlError revise's question, handBack false (through H7)"

scen h5-refused
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"
out=$(python3 "$SCRIPT" descope --tasks "$A" --rollout "$D/$RO.md" --tasks-dir "$D" --now "$NOW" --part "add the migration" --optional --short mig --reason x 2>&1); rc=$?
ok "$rc" 3 "H5 refused: (descope exits 3: required scope)"
I=$(inp "$A")
ok "$(j "$I" 'd["autoRetryWhy"]')|$(hf "$I")" 'descope refused at Plan-blocked feedback run 1: Lachy decides the scope|["decide scope or defer",true,null]' "H5: a refused descope"
has "$(fix "$I" detail)" "descope refused (automatic) run=1 sha=$SHA_A, Plan-blocked feedback run 1: \"add the migration\" (optional)" "H5 refused: the record is its detail"

scen h7-revise
mkro; mkt "$B" open
plain_rejection; setfm "$A" pr '"#5"'
I=$(inp "$A" --repo "$D/root" --max-review-rounds 4)
ok "$(j "$I" 'd["autoRetryWhy"]')|$(hf "$I")" "autoRevise: step 1.2's seeded revise owns it|[\"fix the note's pr: or defer\",false,null]" "H7: the autoRevise form, handBack false"
setfm "$A" pr "$PR"
ok "$(hf "$(inp "$A" --repo "$D/root" --max-review-rounds 4)")" null "H7 control: without prUrlError the autoRevise form is null"
# H7r (ADR 0046): a decided RACE whose merge the RACE revert reverted on main never re-enters: H7, a re-land needs a
# new pr:. Undecided, the RACE decision (H3) comes first.
scen h7-reverted
mkro; mkt "$B" open
mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"
lead "$A" integration "RACE: the re-verify was red after the Flake check; its merge ffffffffffff is reverted on main by eeeeeeeeeeee"
F40=$(printf 'f%.0s' {1..40}); E40=$(printf 'e%.0s' {1..40})
{ printf '\n## Race log\n\n'
  printf -- "- 2026-10-03T07:10+00:00 [[%s]] RACE: PR #5 merged as %s on parent %s at head %s, not the integrated pair\n" "$A" "$F40" "$C40" "$B40"
  printf -- "- 2026-10-03T07:20+00:00 [[%s]] revert started: %s (re-verify rc 1, red after the Flake check)\n" "$A" "$F40"
  printf -- "- 2026-10-03T07:40+00:00 [[%s]] reverted on main: %s (revert PR #6 of PR #5's merge ffffffffffff; main back at cccccccccccc's tree); set aside for Lachy\n" "$A" "$E40"
} >> "$D/$RO.md"
I=$(inp "$A")
ok "$(hf "$I")" '["decide RACE",false,null]' "H7r: undecided, the RACE decision comes first (H3)"
python3 -c 'import sys
p, a = sys.argv[1:]
t = open(p).read()
open(p, "w").write(t.replace("## Notes\n\n", "## Notes\n\n- 2026-10-03 repair: [[%s]] RACE decided: re-land it\n" % a, 1))' "$D/$RO.md" "$A"
I=$(inp "$A")
ok "$(j "$I" 'd["autoRetryWhy"]')|$(hf "$I")" "its merge was reverted on main: re-land it through a new pr: or defer|[\"fix the note's pr: or defer\",false,null]" "H7r: decided and reverted → H7, handBack false"
has "$(fix "$I" detail)" "reverted on main: " "H7r: … its detail the reverted line"
setfm "$A" pr https://github.com/o/r/pull/7
hasnt "$(j "$(inp "$A")" 'd["autoRetryWhy"]')" "reverted on main" "H7r: a new pr: (a re-land) is no longer refused for the revert"

# H9: each budget, named by what the source run is (a fail-closed counter, FC, refuses it)
scen h9-plan
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "plan not approved after 3 rounds. Accumulated reviewer feedback:
Round 1: x"
I=$(inp "$A")
ok "$(hf "$I")" '["raise max_plan_rounds, hand back or defer",true,"max_plan_rounds"]' "H9: max_plan_rounds"
ok "$(fix "$I" detail)" "malformed overtime_used: 'x' (fails closed)" "H9: its detail is autoRetryWhy"
scen h9-review
mkro; mkt "$B" open
mkt "$A" in_progress "$FC" "owner: execute-test"
rec "$(row "$A" review-blocked "" "$RB1")"
ok "$(hf "$(inp "$A")")" '["raise max_review_rounds, hand back or defer",true,"max_review_rounds"]' "H9: max_review_rounds (review-blocked)"
scen h9-marker
mkro; mkt "$B" open
plain_rejection "max_review_rounds: 1" "$FC"
I=$(inp "$A" --max-review-rounds 1)
ok "$(j "$I" 'd["autoRevise"]')|$(hf "$I")" 'false|["raise max_review_rounds, hand back or defer",true,"max_review_rounds"]' "H9: a plain-rejection marker at the cap"
scen h9-iterations
mkro; mkt "$B" open
mkt "$A" in_progress "$FC" "owner: execute-test"
rec "$(row "$A" blocked 'the verifier stayed red after 3 iterations: test_migration fails')"
ok "$(hf "$(inp "$A")")" '["raise max_iterations, hand back or defer",true,"max_iterations"]' "H9: max_iterations (the implementer's own paragraph)"

# H10: each fixed opening and a plan-block that spent no plan rounds, under FC: no raise (merge-task's human text and a
# declined merge are read on auto-retry's A4 scenarios); a same-fingerprint block at Integration is a take-out
# (ADR 0070), with no humanFix
# The lead's own row runs end to end; the four other openings are rows on its note, read in process (h9-iterations'
# note, built with the same mkt, is the canary of the swap).
opening="workflow call failed: no result row"
scen "h10-$(sha12 "$opening")"
mkro; mkt "$B" open
mkt "$A" in_progress "$FC" "owner: execute-test"
lead "$A" own "$opening"
ok "$(hf "$(inp "$A")")" '["hand back or defer",true,null]' "H10: the opening \"${opening:0:30}\" spends no budget"
intable "$D" "$opening" "$NOW" "$TMP/h9-iterations" 'the verifier stayed red after 3 iterations: test_migration fails' \
  "transient infrastructure failure — x" "plan-divergence: the plan names a missing file" \
  "agent returned neither verified nor blocked" "workflow stage threw — see /workflows" <<'PY'
first, now, h9, h9_text, openings = ARGS[0], ARGS[1], ARGS[2], ARGS[3], ARGS[4:]
canary("H10: (canary) h9-iterations' note is the lead's row derived to its text", h9, (own(first), own(h9_text)))
for opening in openings:
    derive((own(first), own(opening)))
    I = inputs(now)
    ok([I["humanFix"]["act"], I["humanFix"]["handBack"], I["humanFix"]["raise"]] if I["humanFix"] else None,
       '["hand back or defer",true,null]', 'H10: the opening "%s" spends no budget' % opening[:30])
PY
scen h10-zero
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ok "$(hf "$(inp "$A")")" '["hand back or defer",true,null]' "H10: a fail-closed counter on a plan-block that spent no plan rounds"
scen h10-same
mkro; mkt "$B" open
int_retryable
ar "$A"; ok "$rc" 0 "H10 same: (the first retry)"
python3 "$SCRIPT" mark-integrating --tasks "$A" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1
lead "$A" integration "merge-task exit 8 three times: retryable: cannot read PR #5 (HTTP 502)" 2026-10-03T09:10:00Z
I=$(INOW=2026-10-03T09:10:00Z inp "$A")
ok "$(j "$I" 'd["autoRetryWhy"]')|$(hf "$I")|$(j "$I" 'd["takeOut"]["cause"]')" 'same feedback as the block last re-entered: the lead takes it out|null|same-feedback' \
  "H10 same: the same fingerprint at Integration is a take-out (ADR 0070), no humanFix"
# H10-same-infra (ADR 0033 d4 as amended, ADR 0080): a held infra stop at Integration (here no-runner, a settings block)
# that comes back the same after its retry is due for merge-settings.py `free` (the settings point): a null humanFix
# with the deadline as autoRetryAfter; a due block no `free` moved within 60 minutes of its anchor is Lachy's H10, its
# detail still the same-stop why.
NR='no-runner: required job "alpine" queued 47 minutes with no runner (run 7, job 8)'
nr_point() {  # nr_point <scenario>: A's no-runner block retried at 08:15, the same stop at 08:30 (the settings point)
  scen "$1"
  mkro; mkt "$B" open
  mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"
  lead "$A" integration "$NR"
  ANOW=2026-10-03T08:15:00Z ar "$A"; ok "$rc" 0 "$1: (the first retry, after its cool-down)"
  python3 "$SCRIPT" mark-integrating --tasks "$A" --tasks-dir "$D" --now 2026-10-03T08:20:00Z >/dev/null 2>&1
  lead "$A" integration "${NR/47 minutes/112 minutes}" 2026-10-03T08:30:00Z
}
sb() { j "$1" '[d["settingsBlock"][k] for k in ("state", "due", "freeNow")] if d["settingsBlock"] else None'; }
# msrow <slug> <line>…: rows appended to A's `## Merge settings` (the shapes merge-settings.py writes)
msrow() { local s="$1"; shift; { grep -q '^## Merge settings$' "$D/$s.md" || printf '\n## Merge settings\n\n'; printf '%s\n' "$@"; } >> "$D/$s.md"; }
FP_NR=$(sha12 $'no-runner\nalpine')
nr_point h10-same-infra
I=$(INOW=2026-10-03T09:00:00Z inp "$A")
ok "$(sb "$I")|$(j "$I" '[d["autoRetry"], d["humanFix"], d["autoRetryAfter"]]')" '["unfreed",true,true]|[false,null,"2026-10-03T09:30+00:00"]' \
  "H10 same infra: at 09:00 the block is due for free (the settings point), no humanFix, the deadline its autoRetryAfter"
has "$(j "$I" 'd["autoRetryWhy"]')" "settings block: merge-settings.py free changes the merge setting (ADR 0080); same stop twice running at Integration: no-runner:" \
  "H10 same infra: … its why names free and the same stop"
I=$(INOW=2026-10-03T09:30:00Z inp "$A")
ok "$(hf "$I")|$(sb "$I")|$(j "$I" 'd["autoRetryAfter"]')" '["hand back or defer",true,null]|["unfreed",true,true]|null' \
  "H10: no free within 60 minutes of the anchor: the deadline's H10, due and freeNow still true"
has "$(fix "$I" detail)" "settings repair did not run within 60 minutes of 2026-10-03T08:30+00:00: /thread:repair runs merge-settings.py free (ADR 0080); same stop twice running at Integration: no-runner: required job" \
  "H10 same infra: the detail names the deadline and the same stop"
# F4: a hand-back's `re-entered` row anchors the deadline: an identical block after it (no new run, the block stamp kept)
# is due, never the old deadline's H10.
nr_point h-anchor
HNOW=2026-10-03T09:00:00Z hb "$A"; ok "$rc|$(sec "$A" '## Merge settings' | grep -c 're-entered')" "0|2" "H anchor: (the hand-back wrote its boundary)"
python3 "$SCRIPT" mark-integrating --tasks "$A" --tasks-dir "$D" --now 2026-10-03T09:05:00Z >/dev/null 2>&1
lead "$A" integration "${NR/47 minutes/112 minutes}" 2026-10-03T09:10:00Z
I=$(INOW=2026-10-03T09:40:00Z inp "$A")
ok "$(sb "$I")|$(j "$I" '[d["humanFix"], d["autoRetryAfter"]]')" '["unfreed",true,true]|[null,"2026-10-03T10:00+00:00"]' \
  "H anchor: the deadline runs from the hand-back's re-entered row: due, not H10"
# left: H13; restored: H13 naming his restore; a change whose one re-entry is spent: H10, `did not free it`.
nr_point h13-left
msrow "$A" "- 2026-10-03T09:00:00+00:00 left $FP_NR: no-rights: this gh token has no admin rights on o/r"
I=$(INOW=2026-10-03T09:05:00Z inp "$A")
ok "$(hf "$I")|$(sb "$I")" '["change the merge setting, hand back or defer",true,null]|["left",true,false]' "H13: a block free left is Lachy's"
ok "$(fix "$I" detail)" "no-rights: this gh token has no admin rights on o/r" "H13: … its detail the cause and why"
nr_point h13-restored
msrow "$A" "- 2026-10-03T08:40:00+00:00 changing aaaaaaaaaaaa $FP_NR: protection o/r@master: removed \"alpine\"" \
  "- 2026-10-03T08:40:01+00:00 changed aaaaaaaaaaaa" "- 2026-10-03T08:50:00+00:00 restored aaaaaaaaaaaa"
I=$(INOW=2026-10-03T09:05:00Z inp "$A")
ok "$(fix "$I" act)" "change the merge setting, hand back or defer" "H13 restored: a setting he restored is never changed again"
has "$(fix "$I" detail)" "restored: you restored it on 2026-10-03T08:50:00+00:00" "H13 restored: … its detail says so"
nr_point h10-did-not-free
msrow "$A" "- 2026-10-03T08:40:00+00:00 changing aaaaaaaaaaaa $FP_NR: protection o/r@master: removed \"alpine\"" \
  "- 2026-10-03T08:40:01+00:00 changed aaaaaaaaaaaa" "- 2026-10-03T08:45:00+00:00 re-entered"
I=$(INOW=2026-10-03T09:05:00Z inp "$A")
ok "$(hf "$I")|$(sb "$I")" '["hand back or defer",true,null]|["changed",true,false]' "H10: a change whose re-entry is spent and the block back"
has "$(fix "$I" detail)" "; the merge setting changed for you on 2026-10-03T08:40:01+00:00 did not free it" "H10: … it did not free it"
# A cleared block (a `cleared` row: no write, another change had freed it) back after its one re-entry: H10 too, worded
# so it never says a setting changed.
nr_point h10-cleared
msrow "$A" "- 2026-10-03T08:40:01+00:00 cleared $FP_NR: another task's change freed it (no source requires \"alpine\")" \
  "- 2026-10-03T08:45:00+00:00 re-entered"
I=$(INOW=2026-10-03T09:05:00Z inp "$A")
ok "$(hf "$I")|$(sb "$I")" '["hand back or defer",true,null]|["changed",true,false]' "H10 cleared: a cleared block back after its re-entry"
has "$(fix "$I" detail)" "; merge-settings.py cleared it on 2026-10-03T08:40:01+00:00 with no setting changed, and that did not free it: another task's change freed it" \
  "H10 cleared: … its detail says nothing changed"
hasnt "$(fix "$I" detail)" "changed for you" "H10 cleared: … never \"changed for you\""
# A red required check (reasonClass merge-gate, the Verify line's real red) is no settings block.
scen sb-red
mkro; mkt "$B" open
mkt "$A" review "pr: $PR" "integrating: 2026-10-03T07:00+00:00"
lead "$A" own "merge-task: ERROR: a REQUIRED check FAILED on PR #5 (Ralph passed locally, but remote CI is red):"
ok "$(j "$(inp "$A")" 'd["settingsBlock"]')" null "a red required check (reasonClass merge-gate): settingsBlock null"

scen h12
mkro; mkt "$B" open
mkt "$A" open "auto_retries: -1"; planblock "$A" "$FA"
I=$(inp "$A")
ERR=$(j "$I" 'd["autoRetryError"]'); CLS=$(j "$I" 'd["autoRetryClass"]')
has "$ERR" "auto_retries on [[$A]] must be an integer >= 0" "H12: (autoRetryError names the stamp)"
ra "$A" --kind decision --ask "fix the budget?" --answer "leave it" --fingerprint "$SHA_A" --form left
ok "$rc" 0 "H12 answered: (a left answer)"
I=$(inp "$A")
ok "$(j "$I" 'd["autoRetryError"]')|$(j "$I" 'd["autoRetryClass"]')|$(j "$I" 'd["answerRecorded"]["form"]')" "$ERR|$CLS|left" \
  "H12 answered: the answer keeps the cause's autoRetryError and autoRetryClass (H12, status's flag)"
ok "$(fix "$I" act)" "fix the round budget" "H12 answered: the left answer keeps H12's act"
before=$(snap); ar "$A"
ok "$rc|$(snap)" "1|$before" "H12 answered: auto-retry exits 1, nothing written"
has "$out" "invalid round budget: auto_retries on [[$A]]" "H12 answered: … on the invalid budget, as before the answer"
scen h12-question
mkro; mkt "$B" open
mkt "$A" open "auto_retries: -1"; planblock "$A" "$FA" 2026-10-03T08:00:00Z "{\"needsHuman\":\"$Q\"}"
I=$(inp "$A")
ok "$(hf "$I")" '["answer the question",false,null]' "H12 under a question: H4, its handBack H12's (false)"
has "$(j "$I" 'd["autoRetryError"]')" "auto_retries on [[$A]] must be an integer >= 0" "H12 under a question: autoRetryError kept"

# H12b (p29-7, ADR 0048): max_iterations and max_plan_rounds are read live too, so a fixed stamp clears H12
scen h12b
mkro; mkt "$B" open
mkt "$A" open "max_iterations: 0"; planblock "$A" "$FA"
I=$(inp "$A")
ok "$(hf "$I")" '["fix the round budget",false,null]' "H12b: an invalid max_iterations stamp → H12"
has "$(j "$I" 'd["autoRetryError"]')" "max_iterations on [[$A]] must be an integer >= 1, got '0'" "H12b: … naming it"
setfm "$A" max_iterations 3
ok "$(j "$(inp "$A")" '[d["autoRetryError"], d["humanFix"]]')" '[null,null]' "H12b: once fixed, not H12 (the lead's own retry)"
setfm "$A" max_plan_rounds '"3"'
ok "$(hf "$(inp "$A")")" '["fix the round budget",false,null]' "H12b: a quoted max_plan_rounds → H12"
# H12c: the lead's own `invalid round budget:` row (execute § 3's task-level budget), fixed, under FC → H10.
# Driven from a queued (`open`) note, as § 3 runs it: no `status: in_progress` stamp and no mark-started precede the row.
scen h12c
mkro; mkt "$B" open
mkt "$A" open "max_plan_rounds: 0" "$FC"
lead "$A" own "invalid round budget: max_plan_rounds on [[$A]] must be an integer >= 1, got '0'"
ok "$(hf "$(inp "$A")")" '["fix the round budget",false,null]' "H12c: the own-run row reads H12 while the stamp is invalid"
setfm "$A" max_plan_rounds 3
ok "$(hf "$(inp "$A")")" '["hand back or defer",true,null]' "H12c: fixed under FC → H10, no raise (NO_BUDGET_OPENINGS)"

# the null cases: the way back is the lead's own
scen null
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"
ok "$(j "$(inp "$A")" '[d["autoRetry"], d["humanFix"]]')" '[true,null]' "null: autoRetry true"
setfm "$A" status in_progress
ok "$(j "$(inp "$A")" '[d["autoRetry"], d["humanFix"], d["answerRecorded"]]')" '[false,null,null]' "null: running"
scen null-answered
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ra "$A" --kind decision --ask "malformed overtime_used: hand it back?" --answer yes --fingerprint "$SHA_A" --form hand-back
I=$(inp "$A")
ok "$(j "$I" 'd["humanFix"]')|$(predicate "$I")" 'null|true' "null: a hand-back answer on a cause a hand-back moves (H10)"

# ── K: the --max-review-rounds overlay ───────────────────────────────────────────────────────────────────────────
scen k
mkro; mkt "$B" open
mkt "$A" in_progress "owner: execute-test" "$FC"
rec "$(row "$A" review-blocked "" "$RB1")"
I=$(inp "$A" --max-review-rounds 3)
ok "$(j "$I" '[d["autoRetry"], d["autoRetryWhy"], d["autoRetryAfter"], d["autoRetryRaise"]]')" '[false,"--max-review-rounds 3 is not the resolved max_review_rounds 4",null,null]' \
  "K: a mismatched K keeps today's why"
ok "$(hf "$I")" '["raise max_review_rounds, hand back or defer",true,"max_review_rounds"]' "K: humanFix ignores the flag (the fail-closed counter's H9)"
ok "$(hf "$(inp "$A")")" "$(hf "$I")" "K: the same humanFix without the flag"
scen k-retryable
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"
I=$(inp "$A" --max-review-rounds 3)
ok "$(j "$I" '[d["autoRetry"], d["humanFix"]]')" '[false,null]' "K: a retryable note under a mismatch has humanFix null"
ok "$(python3 -c 'import importlib.util,json,sys
s=importlib.util.spec_from_file_location("li",sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
print(json.dumps([list(m.AUTO_RETRY_KEYS[:10]), list(m.AUTO_RETRY_KEYS[10:])], separators=(",", ":")))' "$LI")" \
  "[$SETTINGS_KEYS,[\"humanFix\",\"answerRecorded\",\"settingsBlock\",\"overtime\",\"takeOut\"]]" \
  "K: today's ten verdict keys, in order, then humanFix, answerRecorded, settingsBlock, overtime and takeOut (p39-14)"
ok "$(python3 -c 'import importlib.util,json,sys
s=importlib.util.spec_from_file_location("li",sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
print(json.dumps(list(m.HUMAN_FIX_ACTS), separators=(",", ":"), ensure_ascii=False))' "$LI")" \
  '["finish the recorded answer","sign off gated input","fix its rollout: or defer","decide RACE","decide UNVERIFIED","answer the question","decide scope or defer","restore, recut or defer","fix the note'"'"'s pr: or defer","raise max_plan_rounds, hand back or defer","raise max_review_rounds, hand back or defer","raise max_iterations, hand back or defer","hand back or defer","fix the round budget","change the merge setting, hand back or defer"]' \
  "K: HUMAN_FIX_ACTS, the fixed vocabulary every act the H series reads comes from (the verdict refuses any other)"

# ── L: the label ─────────────────────────────────────────────────────────────────────────────────────────────────
scen l
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ok "$(fix "$(inp "$A")" label)" "(plan-blocked, Plan-blocked feedback run 1)" "L: (<status>, <section> run <n>)"
planblock "$A" "$FB" 2026-10-03T08:10:00Z
ok "$(fix "$(inp "$A")" label)" "(plan-blocked, Plan-blocked feedback run 2)" "L: the top run"
scen l-legacy
mkro; mkt "$B" open
mkt "$A" plan-blocked "$FC"; printf '\n## Plan-blocked feedback\n\nthe plan misses a step\n' >> "$D/$A.md"
ok "$(fix "$(inp "$A")" label)" "(plan-blocked, Plan-blocked feedback)" "L: a legacy section with no run"
scen l-ask
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA" 2026-10-03T08:00:00Z "{\"needsHuman\":\"$Q\"}"
ra "$A" --kind needs-you --ask "$Q" --answer "alembic" --fingerprint "$SHA_A" --form hand-back
ST=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]')
hb "$A" --answer "$ST"; ok "$rc" 0 "L: (the lead's hand-back --answer)"
ms "$A" 2026-10-03T09:01:00Z; setfm "$A" owner execute-test
rec "$(row "$A" plan-blocked "$FA" "{\"needsHuman\":\"$Q\"}")" 2026-10-03T09:10:00Z
ok "$(grep -c '^### Run ' "$D/$A.md")" 1 "L: (an identical re-block writes no run)"
I=$(INOW=2026-10-03T09:10:00Z inp "$A")
ok "$(ans "$I")|$(fix "$I" label)" "null|(plan-blocked, Plan-blocked feedback run 1, ask 2)" "L: the identical re-block after a spent answer is ask 2"

# ── N: answerRecorded ────────────────────────────────────────────────────────────────────────────────────────────
# The first two reads run end to end. The others are rows: each is the plan-blocked note a fresh mkt and planblock
# writes (kept once as n-base), with the suite's own edits on a copy of it (nrow), read in process through put.
scen n
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"
ok "$(ans "$(inp "$A")")" null "N: no ## Repair input"
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A): \"x\" → y"
ok "$(ans "$(inp "$A")")" '["hand-back","2026-10-03T08:30+00:00"]' "N: the live form hand-back"
mkt "$A" open; planblock "$A" "$FA"
keep n-base
NROWS="$TMP/n-rows"; NK=0; ND="$D"
# nrow <expected ans> <label>: a row on n-base, the edits that follow land on it (D points at the row's dir until nread)
nrow() { NK=$((NK+1)); D="$NROWS/$(printf %02d $NK)"; mkdir -p "$D"; cp "$TMP/kept/n-base/$A.md" "$D/"; printf '%s' "$1" > "$D/want"; printf '%s' "$2" > "$D/label"; }
for form in "; awaiting repair|awaiting repair" "; left|left"; do
  nrow "[\"${form#*|}\",\"2026-10-03T08:30+00:00\"]" "N: the live form ${form#*|}"
  entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A${form%%|*}): \"x\" → y"
done
for dead in "; handed back 2026-10-03T08:40+00:00" "; superseded 2026-10-03T08:40+00:00"; do
  nrow null "N: a dead key ($dead) never counts"
  entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A$dead): \"x\" → y"
done
nrow null "N: a (block -) entry never counts"
entry "$A" "- 2026-10-03T08:30+00:00 decision (block -): \"x\" → y"
nrow null "N: another fingerprint never counts"
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_B): \"x\" → y"
# each re-entry stamp alone being newer
nrow null "N: a run in another section newer than the answer"
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A): \"x\" → y"
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-10-03T08:45+00:00)\n\nan older red verifier\n\n<!-- run 1 end sha=%s -->\n' "$(sha12 'an older red verifier')" >> "$D/$A.md"
for stamp in "auto_retry_at|2026-10-03T08:45+00:00" "started|2026-10-03T08:45+00:00"; do
  nrow null "N: ${stamp%%|*} newer than the answer"
  entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A): \"x\" → y"
  setfm "$A" "${stamp%%|*}" "${stamp#*|}"
done
nrow null "N: an automatic descope entry newer than the answer"
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A): \"x\" → y"
printf '\n## Scope decision (automatic)\n\n- descoped (automatic) 2026-10-03T08:45+00:00, Plan-blocked feedback run 1: "x" is optional in the brief\n' >> "$D/$A.md"
nrow null "N: a tie with the re-entry stamp fails closed"
entry "$A" "- 2026-10-03T08:00+00:00 decision (block $SHA_A): \"x\" → y"
nrow null "N: an unparseable entry stamp fails closed"
entry "$A" "- yesterday decision (block $SHA_A): \"x\" → y"
nrow null "N: an unparseable re-entry stamp fails closed"
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A): \"x\" → y"
printf '\n## Review-blocked feedback\n\n### Run 1 (sometime)\n\nx\n' >> "$D/$A.md"
nrow '["hand-back","2026-10-03T08:40+00:00"]' "N: two live entries, the later wins"
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $SHA_A; left): \"x\" → leave it"
entry "$A" "- 2026-10-03T08:40+00:00 decision (block $SHA_A): \"x\" → hand it back"
# the chain: this row is the one above with one more entry
cp "$D/$A.md" "$NROWS/next.md"; nrow null "N: two live entries sharing the newest stamp fail closed"; cp "$NROWS/next.md" "$D/$A.md"
entry "$A" "- 2026-10-03T08:40+00:00 decision (block $SHA_A; awaiting repair): \"x\" → restore it"
D="$ND"
intable "$TMP/kept/n-base" "$NOW" "$NROWS" "$NK" <<'PY'
now, rows, n = ARGS[0], ARGS[1], int(ARGS[2])
for k in range(1, n + 1):
    d = os.path.join(rows, "%02d" % k)
    put(read(d, A))
    I = inputs(now)
    ok([I["answerRecorded"]["form"], I["answerRecorded"]["stamp"]] if I["answerRecorded"] else None,
       open(os.path.join(d, "want")).read(), open(os.path.join(d, "label")).read())
PY

# ── W: record-answer ─────────────────────────────────────────────────────────────────────────────────────────────
scen w-order
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "plan not approved after 3 rounds. Accumulated reviewer feedback:
Round 1: x" 2026-10-03T08:00:00Z "{\"needsHuman\":\"$Q\"}"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $FP; left): \"earlier\" → leave it"
before=$(snap)
ra "$A" --kind needs-you --ask "$Q" --answer "alembic" --fingerprint "$FP" --form hand-back --raise max_plan_rounds
ok "$rc" 1 "W: --raise on a needs-you own run exits 1 (H4 names no raise)"
ok "$(snap)" "$before" "W: … nothing written"
chmod 0444 "$D/$A.md"; before=$(snap)
ra "$A" --kind needs-you --ask "$Q" --answer "alembic" --fingerprint "$FP" --form awaiting-repair --pr "$PR"
ok "$rc|$(snap)" "1|$before" "W: an unwritable task note: exit 1, nothing written (one save)"
chmod 0644 "$D/$A.md"
ra "$A" --kind needs-you --ask "$Q" --answer "alembic" --fingerprint "$FP" --form awaiting-repair --pr "$PR"
ok "$rc|$out" "0|$A: answer recorded (awaiting-repair) $S_NOW [written]" "W: one stdout line"
ok "$(sec "$A" '## Needs you')|$(fm "$A" pr)" "|pr: $PR" "W: the section removed, pr: written"
ok "$(sec "$A" '## Repair input' | grep -v '^$')" "- 2026-10-03T08:30+00:00 decision (block $FP; superseded $S_NOW): \"earlier\" → leave it
- $S_NOW needs you (block $FP; awaiting repair): \"$Q\" → alembic" "W: the earlier live entry superseded, the entry last"
before=$(snap)
ra "$A" --kind needs-you --ask "$Q" --answer "alembic" --fingerprint "$FP" --form awaiting-repair --pr "$PR"
ok "$rc|$out|$(snap)" "0|$A: answer recorded (awaiting-repair) $S_NOW [no-change]|$before" "W: an identical re-run is [no-change] at its stamp"

scen w-refusals
mkro; mkt "$B" open
mkt "$A" in_progress "owner: execute-test"
rec "$(row "$A" blocked 'integration: base moved before the merge 4 times in a row')"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
before=$(snap)
ra "$A" --kind decision --ask "restore?" --answer yes --fingerprint "$FP" --form hand-back
ok "$rc|$(snap)" "1|$before" "W: --form hand-back at Integration with no pr: exits 1, nothing written"
has "$out" "a bare hand-back refuses it" "W: … says why"
ra "$A" --kind decision --ask "restore?" --answer yes --fingerprint 0123456789ab --form awaiting-repair
ok "$rc|$(snap)" "1|$before" "W: a fingerprint that is not the block's exits 1"
ra "$A" --kind decision --ask "restore?" --answer yes --fingerprint "$FP"
ok "$rc|$(snap)" "1|$before" "W: a fingerprint without --form exits 1"
ra "$A" --kind decision --ask "restore?" --answer yes --fingerprint - --form left
ok "$rc|$(snap)" "1|$before" "W: --form with - exits 1"
ra "$A" --kind decision --ask "x" --answer y --fingerprint "$FP" --form left --pr "$PR"
ok "$rc|$(snap)" "1|$before" "W: --pr with --form left exits 1"
ra "$A" --kind decision --ask "x" --answer y --fingerprint "$FP" --form left --raise max_iterations
ok "$rc|$(snap)" "1|$before" "W: --raise with --form left exits 1"
ra "$A" --kind needs-you --ask "x" --answer y --fingerprint "$FP" --form left
ok "$rc|$(snap)" "1|$before" "W: --kind needs-you with no question exits 1"
ra "$A" --kind decision --ask "restore?" --answer "restored PR #5" --fingerprint "$FP" --form hand-back --pr "$PR"
ok "$rc|$(fm "$A" pr)" "0|pr: $PR" "W: with --pr the hand-back answer is recorded (the pr: written before the entry)"
ok "$(predicate "$(inp "$A")")" true "W: … and the lead's predicate holds"
scen w-decision-question
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA" 2026-10-03T08:00:00Z "{\"needsHuman\":\"$Q\"}"
before=$(snap)
for form in hand-back awaiting-repair left; do
  ra "$A" --kind decision --ask "hand it back?" --answer yes --fingerprint "$SHA_A" --form "$form"
  ok "$rc|$(snap)" "1|$before" "W: --kind decision --form $form while the note holds a ## Needs you question exits 1, nothing written"
done
has "$out" "ERROR: record-answer: $A: the note holds a ## Needs you question: record its answer with --kind needs-you; nothing written" \
  "W: … its ERROR points to --kind needs-you"
I=$(inp "$A")
ok "$(hf "$I")|$(ans "$I")|$(sec "$A" '## Needs you' | grep -c "$Q")" '["answer the question",true,null]|null|1' "W: … the question stands, H4, no answer"
ra "$A" --kind needs-you --ask "$Q" --answer alembic --fingerprint "$SHA_A" --form hand-back
ok "$rc|$(sec "$A" '## Needs you')|$(predicate "$(inp "$A")")" "0||true" "W: the same answer as --kind needs-you records, removes the section, and the lead may act"
scen w-pr-url-error
mkro; mkt "$B" open
int_retryable; setfm "$A" pr '"#5"'
FP=$(j "$(inp "$A")" 'd["fingerprint"]'); before=$(snap)
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back
ok "$rc|$(snap)" "1|$before" "W: --form hand-back on a prUrlError at Integration exits 1"
scen w-dash
mkro; mkt "$B" open
mkt "$A" review "review_rounds_used: 1"
ra "$A" --kind decision --ask "hand it back?" --answer yes --fingerprint -
ok "$rc|$(sec "$A" '## Repair input' | grep -v '^$')" "0|- $S_NOW decision (block -): \"hand it back?\" → yes" "W: a PR-less review records (block -)"
before=$(snap); ra "$A" --kind decision --ask "hand it back?" --answer yes --fingerprint -
ok "$rc|$(snap)" "0|$before" "W: … an identical re-run is [no-change]"
ok "$(ans "$(inp "$A")")" null "W: … and a - entry never counts"

scen w-bump
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
RNOW=2026-10-03T08:00:00Z ra "$A" --kind decision --ask x --answer "leave it" --fingerprint "$SHA_A" --form left
ok "$rc|$out" "0|$A: answer recorded (left) 2026-10-03T08:01+00:00 [written]" "W: a stamp tying the last run is bumped one minute"
RNOW=2026-10-03T08:00:30Z ra "$A" --kind decision --ask x --answer "hand it back" --fingerprint "$SHA_A" --form hand-back
ok "$rc" 1 "W: a bump more than a minute ahead exits 1"
has "$out" "re-run in a minute" "W: … and says re-run"

scen w-raise-revise
mkro; mkt "$B" open
revise_blocked "max_review_rounds: 3"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
ra "$A" --kind decision --ask "one more round?" --answer yes --fingerprint "$FP" --form hand-back
ok "$rc" 1 "W: a revise re-entry with no round left and no --raise refuses --form hand-back"
ra "$A" --kind decision --ask "one more round?" --answer yes --fingerprint "$FP" --form hand-back --raise max_review_rounds
ok "$rc|$(fm "$A" max_review_rounds)" "0|max_review_rounds: 4" "W: --raise max_review_rounds on a revise writes lastRound + 1"
ok "$(sec "$RO" '## Notes' | grep 'raised')" "- 2026-10-03 repair: [[$A]] max_review_rounds raised to 4, one round" "W: … with its ## Notes line"
scen w-raise-revise-left
mkro; mkt "$B" open
revise_blocked "max_review_rounds: 5"
FP=$(j "$(inp "$A")" 'd["fingerprint"]'); before=$(snap)
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back --raise max_review_rounds
ok "$rc|$(snap)" "1|$before" "W: --raise max_review_rounds when k > lastRound (and the cause names none) exits 1"
scen w-raise-plan
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "plan not approved after 3 rounds. Accumulated reviewer feedback:
Round 1: x"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back --raise max_review_rounds
ok "$rc" 1 "W: a raise the cause does not name exits 1"
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back --raise max_plan_rounds
ok "$rc|$(fm "$A" max_plan_rounds)" "0|max_plan_rounds: 4" "W: --raise max_plan_rounds writes the resolved value + 1 (built-in 3)"
ok "$(sec "$RO" '## Notes' | grep 'raised')" "- 2026-10-03 repair: [[$A]] max_plan_rounds raised to 4, one round" "W: … with its ## Notes line"
scen w-raise-iterations
mkro "max_iterations: 5"; mkt "$B" open
mkt "$A" in_progress "$FC" "owner: execute-test"
rec "$(row "$A" blocked 'the verifier stayed red after 5 iterations: test_migration fails')"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back --raise max_iterations
ok "$rc|$(fm "$A" max_iterations)" "0|max_iterations: 6" "W: --raise max_iterations writes the resolved value + 1 (the rollout's 5)"
ok "$(sec "$RO" '## Notes' | grep 'raised')" "- 2026-10-03 repair: [[$A]] max_iterations raised to 6, one iteration" "W: … one iteration"
scen w-raise-own-review
mkro; mkt "$B" open
mkt "$A" in_progress "$FC" "owner: execute-test"
rec "$(row "$A" review-blocked "" "$RB1")"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back --raise max_plan_rounds
ok "$rc" 1 "W: --raise max_plan_rounds on a review H9 exits 1"
setfm "$RO" paused 2026-10-03T08:40+00:00
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back --raise max_review_rounds
ok "$rc|$(fm "$A" max_review_rounds)" "0|max_review_rounds: 5" "W: an own-run review H9 raise writes the resolved value + 1, under a stamped pause too"
scen w-raise-unresolved
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "plan not approved after 3 rounds. Accumulated reviewer feedback:
Round 1: x"
rm -rf "$D/root"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
ok "$(fix "$(inp "$A")" raise)" "max_plan_rounds" "W: (an unresolved budget is H9 here)"
before=$(snap)
ra "$A" --kind decision --ask x --answer y --fingerprint "$FP" --form hand-back --raise max_plan_rounds
ok "$rc|$(snap)" "1|$before" "W: an unresolvable value exits 1, nothing written"
has "$out" "make no raise: " "W: … with the resolver's line"

scen w-supersede
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ra "$A" --kind decision --ask x --answer "leave it" --fingerprint "$SHA_A" --form left
OLD=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]')
ra "$A" --kind decision --ask x --answer "hand it back" --fingerprint "$SHA_A" --form hand-back
NEW=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]')
ok "$OLD|$NEW" "$S_NOW|2026-10-03T09:01+00:00" "W: the second answer in the same minute is bumped past the first"
ok "$(sec "$A" '## Repair input' | grep -c "(block $SHA_A; superseded $NEW)")|$(sec "$A" '## Repair input' | grep -c "(block $SHA_A):")" "1|1" \
  "W: one live entry; the old one reads superseded"
before=$(snap); hb "$A" --answer "$OLD"
ok "$rc|$(snap)" "1|$before" "W: hand-back --answer <the superseded stamp> exits 1"

# ── B: hand-back ─────────────────────────────────────────────────────────────────────────────────────────────────
scen b
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ra "$A" --kind decision --ask x --answer "leave it" --fingerprint "$SHA_A" --form left
ST=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]'); before=$(snap)
hb "$A" --answer "$ST"
ok "$rc|$(snap)" "1|$before" "B: --answer on a left answer exits 1"
has "$out" "ERROR: hand-back: $A: the answer of $ST is spent, superseded, not a hand-back answer or no longer this block's; nothing written" "B: the ERROR line"
RNOW=2026-10-03T09:05:00Z ra "$A" --kind decision --ask x --answer "restore" --fingerprint "$SHA_A" --form awaiting-repair
ST=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]'); before=$(snap)
hb "$A" --answer "$ST"; ok "$rc|$(snap)" "1|$before" "B: --answer on an awaiting-repair answer exits 1"
hb "$A,$B" --answer "$ST"; ok "$rc|$(snap)" "2|$before" "B: --answer with two slugs is usage (exit 2)"
hb "$A" --answer 2026-10-03T08:59+00:00; ok "$rc|$(snap)" "1|$before" "B: --answer with another stamp exits 1"
entry "$A" "- 2026-10-03T07:30+00:00 decision (block $SHA_B; left): \"an older block\" → leave it"
hb "$A"
ok "$rc|$(fm "$A" status)" "0|status: in_progress" "B: a bare hand-back moves it"
ok "$(sec "$A" '## Repair input' | grep -c "; handed back $S_NOW)")|$(sec "$A" '## Repair input' | grep -cE "\(block [0-9a-f]{12}(; awaiting repair|; left)?\)")|$(sec "$A" '## Repair input' | grep -c "; superseded ")" "2|0|1" \
  "B: … and spends every live key (an older block's too) in its one save; a superseded one stays superseded"
scen b-refused
mkro; mkt "$B" open
mkt "$A" in_progress "owner: execute-test"
rec "$(row "$A" blocked 'integration: base moved before the merge 4 times in a row')"
FP=$(j "$(inp "$A")" 'd["fingerprint"]')
entry "$A" "- 2026-10-03T08:30+00:00 decision (block $FP): \"x\" → y"
before=$(snap); hb "$A"
ok "$rc|$(snap)" "1|$before" "B: a refused hand-back (Integration, no pr:) spends nothing"
scen b-auto-retry
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"
entry "$A" "- 2026-10-03T07:30+00:00 decision (block $SHA_B): \"x\" → y"
ar "$A"
ok "$rc|$(sec "$A" '## Repair input' | grep -c "(block $SHA_B)")" "0|1" "B: auto-retry is unchanged: it spends nothing (its auto_retry_at voids older answers)"

# ── X: the races ─────────────────────────────────────────────────────────────────────────────────────────────────
scen x-double
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ra "$A" --kind decision --ask x --answer "hand it back" --fingerprint "$SHA_A" --form hand-back
ST=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]')
hb "$A" --answer "$ST"; ok "$rc" 0 "X: the lead's hand-back --answer"
before=$(snap); hb "$A" --answer "$ST"
ok "$rc|$(snap)" "1|$before" "X: repair's --answer after it exits 1, nothing written"
ms "$A" 2026-10-03T09:01:00Z; setfm "$A" owner execute-test
rec "$(row "$A" plan-blocked "$FA")" 2026-10-03T09:10:00Z
before=$(snap); hb "$A" --answer "$ST"
ok "$rc|$(snap)" "1|$before" "X: after an identical re-block, repair's --answer exits 1 and the note is untouched"
I=$(INOW=2026-10-03T09:10:00Z inp "$A")
ok "$(ans "$I")|$(fix "$I" label)" "null|(plan-blocked, Plan-blocked feedback run 1, ask 2)" "X: … the re-block is a fresh ask"
scen x-supersede
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ra "$A" --kind decision --ask x --answer "hand it back" --fingerprint "$SHA_A" --form hand-back
LEAD=$(j "$(inp "$A")" 'd["answerRecorded"]["stamp"]')
ra "$A" --kind decision --ask x --answer "no: restore the PR first" --fingerprint "$SHA_A" --form awaiting-repair
before=$(snap); hb "$A" --answer "$LEAD"
ok "$rc|$(snap)" "1|$before" "X: repair superseded while the lead held the old stamp: the lead's --answer exits 1"
scen x-tie
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
entry "$A" "- 2026-10-03T08:00+00:00 decision (block $SHA_A): \"x\" → y"
I=$(inp "$A")
ok "$(ans "$I")|$(hf "$I")" 'null|["hand back or defer",true,null]' "X: a hand-written tie reads no answer, and the task is listed"
scen x-bare
mkro; mkt "$B" open
mkt "$A" open "$FC"; planblock "$A" "$FA"
ra "$A" --kind decision --ask x --answer y --fingerprint "$SHA_A" --form hand-back
hb "$A"; ok "$rc" 0 "X: a bare hand-back by hand"
ms "$A" 2026-10-03T09:01:00Z; setfm "$A" owner execute-test
rec "$(row "$A" plan-blocked "$FA")" 2026-10-03T09:10:00Z
I=$(INOW=2026-10-03T09:10:00Z inp "$A")
ok "$(ans "$I")|$(fix "$I" label)" "null|(plan-blocked, Plan-blocked feedback run 1, ask 2)" "X: it spent the answer, so the identical re-block is ask 2"
scen x-descope
mkro; mkt "$B" open
mkt "$A" open; planblock "$A" "$FA"
ra "$A" --kind decision --ask x --answer "hand it back" --fingerprint "$SHA_A" --form hand-back
before=$(snap)
out=$(python3 "$SCRIPT" descope --tasks "$A" --rollout "$D/$RO.md" --tasks-dir "$D" --now "$NOW" --part "a rollback path" --optional --short rollback --reason x 2>&1); rc=$?
ok "$rc|$(snap)" "1|$before" "X: descope on an answered block exits 1, nothing written or recorded"
has "$out" "ERROR: descope: $A: answered for this block ($S_NOW); the answer stands" "X: … its ERROR line"

echo
if [ "$fail" -eq 0 ]; then echo "reconcile-rollout human-fix: ALL PASS"; else echo "reconcile-rollout human-fix: FAILED"; fi
exit "$fail"
