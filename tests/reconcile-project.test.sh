#!/usr/bin/env bash
# skills/_shared/scripts/reconcile-project.py — the project Drift detector (ADR 0026 § Decision 1).
# Runs against copies of the static fixture vault tests/fixtures/reconcile/vault (project slug `demo`, one
# note per case; the fixture itself is never written) with a fake `gh` first on PATH, so no network. Pins
# every detector, the unambiguous/ambiguous split, dry run writing nothing, --apply writing exactly the
# unambiguous list, idempotence, the gh-less paths, --kinds/--phases scoping, usage errors, an unknown slug, the phase's
# dependency on its task writes, the non-clobbering rollout move with its rollback, and the bound apply
# (--apply --only <dry-run json>: work landing between the review and the apply is listed, never written).
# Hermetic: every case works in its own copy under one mktemp dir; the chmod cases restore modes in the
# trap. bash 3.2-compatible (macOS).
set -uo pipefail
cd "$(dirname "$0")/.."
. tests/lib/assert.sh

root=$(pwd -P)
script=$root/skills/_shared/scripts/reconcile-project.py
fixture=$root/tests/fixtures/reconcile/vault

tmp=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
tmp=$(cd "$tmp" && pwd -P) || { echo 'FAIL - cd into the mktemp dir'; exit 1; }
if [ -z "$tmp" ] || [ ! -d "$tmp" ] || [ "$tmp" = "$root" ]; then echo "FAIL - mktemp gave no usable temp dir [$tmp]"; exit 1; fi
trap 'chmod -R u+rwX "$tmp" 2>/dev/null; rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin"
# The landing write reads the Primary refresh's live file and a stamped rollout's snapshot under HOME (ADR 0078 d1):
# both stay in temp.
export HOME="$tmp/home"; mkdir -p "$HOME"; unset XDG_STATE_HOME

# Fake gh: `gh pr view <url> --json state,mergedAt` answers from the case table below; anything else fails.
cat > "$tmp/bin/gh" <<'EOF'
#!/usr/bin/env bash
[ "$1 $2" = "pr view" ] || { echo "fake gh: unexpected $*" >&2; exit 1; }
case "$3" in
  */pull/42|*/pull/51|*/pull/81|*/pull/86|*/pull/35|*/pull/191|*/pull/411) echo '{"mergedAt":"2026-09-20T00:00:00Z","state":"MERGED"}' ;;
  */pull/82) echo '{"mergedAt":null,"state":"OPEN"}' ;;
  */pull/811) echo '{"mergedAt":null,"state":"CLOSED"}' ;;
  */pull/88) echo 'GraphQL: Could not resolve to a PullRequest (HTTP 404)' >&2; exit 1 ;;
  *) echo "fake gh: no case for $3" >&2; exit 1 ;;
esac
EOF
chmod +x "$tmp/bin/gh"

n=0
fresh() {  # fresh → $v, a new copy of the fixture vault
  n=$((n+1)); v="$tmp/case$n/vault"; mkdir -p "$tmp/case$n"; cp -R "$fixture" "$v"
}
# rp [args…] → $out, $err, $rc (fake gh first on PATH, today pinned)
rp() {
  PATH="$tmp/bin:$PATH" python3 "$script" --project demo --vault "$v" --today 2026-09-27 "$@" > "$tmp/out" 2> "$tmp/err"
  rc=$?; out=$(cat "$tmp/out"); err=$(cat "$tmp/err")
}
manifest() { (cd "$1" && find . -type f | LC_ALL=C sort | xargs shasum); }
# items <list> → sorted `kind slug` lines of that list in $tmp/out (JSON)
items() { python3 -c 'import json,sys
d = json.load(open(sys.argv[1]))
print("\n".join(sorted("%s %s" % (i["kind"], i["slug"]) for i in d[sys.argv[2]])))' "$tmp/out" "$1"; }
# field <list> <slug> <key> → that item's value (lists joined by ",")
field() { python3 -c 'import json,sys
d = json.load(open(sys.argv[1]))
for i in d[sys.argv[2]]:
    if i["slug"] == sys.argv[3]:
        x = i.get(sys.argv[4]); print(",".join(x) if isinstance(x, list) else x)' "$tmp/out" "$1" "$2" "$3"; }
# strs <key> → a top-level value, one line per list element
strs() { python3 -c 'import json,sys
x = json.load(open(sys.argv[1]))[sys.argv[2]]
print("\n".join(x) if isinstance(x, list) else x)' "$tmp/out" "$1"; }
lines() { printf '%s\n' "$@"; }
# Plain mode (no --only) is byte-identical to before the bound apply: execute's ceremony parses its text by
# section header. bound_keys → any --only-only JSON key present in $tmp/out; bound_lines → any such text line.
bound_keys() { python3 -c 'import json,sys
d = json.load(open(sys.argv[1])); print(" ".join(k for k in ("new_since_review", "reviewed_not_applied") if k in d))' "$tmp/out"; }
bound_lines() { printf '%s\n' "$out" | grep -E '^(New since review|Reviewed, not applied) \(|bound to the reviewed list'; }

# demo-p19-*: TaskNotes' own `in-progress` spelling is active, never a hold. demo-p3.5-*: a fractional phase
# (skills/_shared/vault-grammar.md § Phase and task filenames) is checked and closed like a whole one.
U_ALL=$(lines "phase demo-p1-alpha" "phase demo-p18-single" "phase demo-p4-merged" "rollout demo-rollout-2025-12-01" \
  "rollout demo-rollout-2025-12-02" "task demo-p4-2-merged" "task demo-p8-1-merged" "task demo-p8-10-shortid" \
  "task demo-p8-14-escalias" "task demo-p8-23-fenced" "task demo-p8-3-bullet" \
  "phase demo-p19-dashed" "phase demo-p3.5-frac" "task demo-p19-1-dashed" "task demo-p3.5-2-merged" | LC_ALL=C sort)
A_ALL=$(lines "phase demo-p17-broken" "phase demo-p5-partial" "phase demo-p6-archived-open" "phase demo-p9-review" \
  "rollout demo-rollout-2025-10-01" "task demo-p12-1-log" "task demo-p16-2-remain" "task demo-p5-2-partial" \
  "task demo-p8-11-closed" "task demo-p8-12-prose" "task demo-p8-13-pointer" "task demo-p8-15-notmerged" \
  "task demo-p8-16-cancelled" "task demo-p8-17-remaining" "task demo-p8-18-outstanding" "task demo-p8-19-todo" \
  "task demo-p8-20-boldopen" "task demo-p8-21-onlyitem" "task demo-p8-22-unchecked" "task demo-p8-24-broken" \
  "task demo-p8-4-followup" "task demo-p8-5-silent" "task demo-p8-6-owner" "task demo-p8-7-nonurl" \
  "task demo-p8-9-partial-log" | LC_ALL=C sort)


# ---- 1. dry run --------------------------------------------------------------------------------------
echo "# 1. dry run"
fresh; before=$(manifest "$v")
rp --json
ok "$rc" 0 "dry run exits 0"
ok "$(items unambiguous)" "$U_ALL" "unambiguous is exactly the expected set (tags-only classification: every task carries phase:)"
ok "$(items ambiguous)" "$A_ALL" "ambiguous is exactly the expected set"
has "$(field ambiguous demo-p5-2-partial reason)" "Open here" "partial merge (PR path) quotes the marker"
has "$(field ambiguous demo-p8-9-partial-log reason)" "Open here" "partial landing (log path) quotes the marker"
has "$(field ambiguous demo-p9-review reason)" "run /thread:repair" "review task under a retired rollout routes to repair"
has "$(field ambiguous demo-p8-11-closed reason)" "CLOSED but the completion log records it" "CLOSED PR vs a log record is a conflict"
has "$(field ambiguous demo-p8-12-prose reason)" "prose" "a prose-only log mention is ambiguous"
has "$(field ambiguous demo-p8-13-pointer reason)" "pointer" "a pointer bullet quotes the marker"
has "$(field ambiguous demo-p8-4-followup reason)" "filed" "a follow-up bullet quotes the marker"
has "$(field ambiguous demo-p8-5-silent reason)" "does not record it" "a done rollout whose log is silent"
has "$(field ambiguous demo-p12-1-log reason)" "does not record it" "a -v2 successor link never names the task"
has "$(field ambiguous demo-p8-7-nonurl reason)" "not a URL" "a bare-number pr: is ambiguous"
has "$(field ambiguous demo-p6-archived-open reason)" "demo-p6-1-archived-open" "archived-but-open names the task"
has "$(field ambiguous demo-rollout-2025-10-01 reason)" "destination exists" "a clashing rollout move is ambiguous"
# Partial-landing wordings beyond "Open here", each on a merged-PR task (and one via a phase's task).
has "$(field ambiguous demo-p8-17-remaining reason)" '"Remaining"' "partial landing: Remaining: items 1-2"
has "$(field ambiguous demo-p8-18-outstanding reason)" '"outstanding"' "partial landing: items are outstanding"
has "$(field ambiguous demo-p8-19-todo reason)" '"TODO"' "partial landing: TODO"
has "$(field ambiguous demo-p8-20-boldopen reason)" '"**Open:**"' "partial landing: a bold Open: label"
has "$(field ambiguous demo-p8-21-onlyitem reason)" '"Only item 0"' "partial landing: only item 0 landed"
has "$(field ambiguous demo-p16-2-remain reason)" '"remain"' "partial landing: items remain"
has "$(field ambiguous demo-p8-22-unchecked reason)" "unchecked - [ ] item" "an unchecked - [ ] item is ambiguous"
has "$(field unambiguous demo-p8-23-fenced reason)" "is MERGED" "a partial marker and - [ ] inside a fence are stripped"
has "$(field ambiguous demo-p8-24-broken reason)" "does not parse" "an unparseable task note is ambiguous"
has "$(field ambiguous demo-p17-broken reason)" "does not parse" "an unparseable phase note is ambiguous"
# Completion-log rows whose outcome is a non-landing.
has "$(field ambiguous demo-p8-15-notmerged reason)" "not merged" "a not-merged log row quotes the marker"
has "$(field ambiguous demo-p8-16-cancelled reason)" "cancelled" "a cancelled log bullet quotes the marker"
ok "$(field unambiguous demo-p18-single reason)" "all 1 task landed" "one landed task reads in the singular"
has "$(field unambiguous demo-p1-alpha reason)" "all 3 tasks landed" "several landed tasks read in the plural"
ok "$(field unambiguous demo-p4-merged depends_on)" "demo-p4-2-merged" "demo-p4 depends on its merged task"
ok "$(field unambiguous demo-p1-alpha depends_on)" "" "demo-p1 depends on nothing"
ok "$(field unambiguous demo-p19-dashed depends_on)" "demo-p19-1-dashed" "demo-p19 depends on its in-progress (dashed) task"
ok "$(field unambiguous demo-p3.5-frac depends_on)" "demo-p3.5-2-merged" "demo-p3.5 (fractional) depends on its merged task"
has "$(strs skipped)" "demo-p8-8-gh404" "a gh error is skipped, not evidence"
ok "$(strs gh)" "ok" "gh reported ok"
ok "$(strs applied)" "False" "applied is false"
ok "$(bound_keys)" "" "plain dry run --json has no new_since_review / reviewed_not_applied keys"
# demo-p15-noroll: its task is at review with no rollout: a human step, a hold, never "run /thread:repair".
# demo-p16-mixed: one parked task and one ambiguous task: the hold wins, resolving p16-2 could never close it.
# demo-cmux-1-merged: a merged-PR `demo-cmux-*` task shares the slug prefix but is not `demo-p<N>-*`.
for s in demo-p2-empty demo-p3-openwork demo-p10-trap demo-p11-review-live demo-p13-hold demo-p8-2-open-pr demo-p7-done \
         demo-p14-archived demo-p8-8-gh404 demo-rollout-2025-11-01 demo-rollout-2025-09-01 \
         demo-p15-noroll demo-p15-1-review demo-p16-mixed demo-cmux-1-merged; do
  case "$(items unambiguous; items ambiguous)" in *" $s"*) ok listed absent "$s is in neither list";; *) ok absent absent "$s is in neither list";; esac
done
ok "$(manifest "$v")" "$before" "dry run (json) writes nothing"
rp
ok "$rc" 0 "text dry run exits 0"
has "$out" "dry run: nothing written; pass --apply" "text header says dry run"
has "$out" "Unambiguous (15)" "text lists the unambiguous block"
has "$out" "Ambiguous (25)" "text lists the ambiguous block"
ok "$(bound_lines)" "" "plain text dry run has no New since review / Reviewed, not applied lines"
ok "$(manifest "$v")" "$before" "dry run (text) writes nothing"

# The short id is bounded: p8-1 never matches a `| p8-10 |` row; the escaped alias and a -v2 successor.
m=$(python3 -c 'import importlib.util, sys
s = importlib.util.spec_from_file_location("rp", sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
row = "| p8-10 | short-id row | #21 | landed |"
print(bool(m.find_mentions("demo-p8-1-merged", "demo", row)), bool(m.find_mentions("demo-p8-10-shortid", "demo", row)),
      bool(m.find_mentions("demo-p8-14-x", "demo", "| 1 | [[demo-p8-14-x\\|a]] | #1 |")),
      bool(m.find_mentions("demo-p12-1-log", "demo", "- [[demo-p12-1-log-v2]] → #20")))' "$script" 2>&1)
ok "$m" "False True True False" "mention matching: short-id bound, escaped alias, successor stem"
# A fractional phase's short id is p3.5-2, bounded the same way: never a `| p3.5-20 |` row.
m=$(python3 -c 'import importlib.util, sys
s = importlib.util.spec_from_file_location("rp", sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
print(m.short_id("demo-p3.5-2-merged", "demo"), bool(m.find_mentions("demo-p3.5-2-merged", "demo", "| p3.5-2 | #1 |")),
      bool(m.find_mentions("demo-p3.5-2-merged", "demo", "| p3.5-20 | #1 |")))' "$script" 2>&1)
ok "$m" "p3.5-2 True False" "mention matching: a fractional short id, bounded"

# The partial-landing and negative-marker patterns catch each non-landing wording, and miss plain landed prose.
m=$(python3 -c 'import importlib.util, sys
s = importlib.util.spec_from_file_location("rp", sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
part = ["Remaining: items 1-2.", "Items 1\u20132 remain.", "Items 1-2 are outstanding.", "item 1 not yet started",
        "TODO: items 1-2", "Part 2 still to do.", "Only item 0 landed.", "**Open:** items 1\u20132", "Open here: x", "Open: item 2"]
neg = ["| 3 | [[t]] | #12 | not merged |", "| abandoned |", "\u2192 #12 (cancelled)", "not dispatched (see #12)",
       "| skipped |", "unmerged", "| withdrawn |", "canceled"]
clean = ["Its PR merged; nobody ran mark-done.", "Reopened: then merged as #4.", "Landed as #7, profiled.", "opened the PR"]
print(" ".join(t for t in part if not m.PARTIAL_RE.search(t)) or "all-partial",
      "|", " ".join(t for t in neg if not m.NEGATIVE_RE.search(t)) or "all-negative",
      "|", " ".join(t for t in clean if m.PARTIAL_RE.search(t) or m.NEGATIVE_RE.search(t)) or "all-clean")' "$script" 2>&1)
ok "$m" "all-partial | all-negative | all-clean" "partial and negative patterns: every wording hits, landed prose does not"

# ---- 2. --apply --------------------------------------------------------------------------------------
echo "# 2. --apply"
rp --apply --json
ok "$rc" 0 "apply exits 0"
ok "$(strs applied)" "True" "applied is true"
ok "$(bound_keys)" "" "plain --apply --json has no new_since_review / reviewed_not_applied keys"
after=$(manifest "$v")
changed=$(printf '%s\n%s\n' "$before" "$after" | LC_ALL=C sort | uniq -u | sed 's/^[0-9a-f]*  //' | LC_ALL=C sort -u | tr '\n' ' ')
exp="./Work/Phases/demo-p1-alpha.md ./Work/Phases/demo-p18-single.md ./Work/Phases/demo-p19-dashed.md ./Work/Phases/demo-p3.5-frac.md ./Work/Phases/demo-p4-merged.md ./Work/Tasks/Archive/Rollouts/demo-rollout-2025-12-01.md ./Work/Tasks/Archive/Rollouts/demo-rollout-2025-12-02.md ./Work/Tasks/Archive/demo-rollout-2025-12-01.md ./Work/Tasks/demo-p19-1-dashed.md ./Work/Tasks/demo-p3.5-2-merged.md ./Work/Tasks/demo-p4-2-merged.md ./Work/Tasks/demo-p8-1-merged.md ./Work/Tasks/demo-p8-10-shortid.md ./Work/Tasks/demo-p8-14-escalias.md ./Work/Tasks/demo-p8-23-fenced.md ./Work/Tasks/demo-p8-3-bullet.md ./Work/Tasks/demo-rollout-2025-12-02.md "
ok "$changed" "$exp" "apply changed exactly the unambiguous file set"
F=$fixture/Work
want=$(awk '/^status: open$/ {print "status: done"; print "completed: 2026-09-27"; next} {print}' "$F/Phases/demo-p1-alpha.md")
ok "$(cat "$v/Work/Phases/demo-p1-alpha.md")" "$want" "demo-p1: status done, completed inserted directly after status (before owner)"
want=$(awk '/^status: open$/ {print "status: done"; next} /^completed:[[:space:]]*$/ {print "completed: 2026-09-27"; next} {print}' "$F/Phases/demo-p4-merged.md")
ok "$(cat "$v/Work/Phases/demo-p4-merged.md")" "$want" "demo-p4: the empty completed: line is filled in place"
for t in demo-p4-2-merged demo-p8-1-merged demo-p8-3-bullet demo-p8-10-shortid demo-p8-14-escalias demo-p8-23-fenced \
         demo-p19-1-dashed demo-p3.5-2-merged; do
  want=$(awk '/^status: (open|in_progress|in-progress)$/ {print "status: done"; next} {print}' "$F/Tasks/$t.md")
  ok "$(cat "$v/Work/Tasks/$t.md")" "$want" "$t: only the status line changed"
done
for r in Archive/demo-rollout-2025-12-01 demo-rollout-2025-12-02; do
  b=$(basename "$r")
  ok "$(shasum < "$v/Work/Tasks/Archive/Rollouts/$b.md")" "$(shasum < "$F/Tasks/$r.md")" "$b moved byte-identical"
  [ -e "$v/Work/Tasks/$r.md" ] && ok present gone "$b gone from its source" || ok gone gone "$b gone from its source"
done
ok "$(shasum < "$v/Work/Tasks/demo-rollout-2025-10-01.md")" "$(shasum < "$F/Tasks/demo-rollout-2025-10-01.md")" "clashing rollout stays in place"
ok "$(shasum < "$v/Work/Tasks/Archive/Rollouts/demo-rollout-2025-10-01.md")" "$(shasum < "$F/Tasks/Archive/Rollouts/demo-rollout-2025-10-01.md")" "clash destination untouched"
has "$(items ambiguous)" "rollout demo-rollout-2025-10-01" "the clash is still ambiguous in the apply output"
for p in demo-p19-dashed demo-p3.5-frac; do
  has "$(cat "$v/Work/Phases/$p.md")" "status: done
completed: 2026-09-27" "$p: closed (status done, completed inserted)"
done
ok "$(strs errors)" "" "apply reports no errors"

# ---- 3. idempotence ----------------------------------------------------------------------------------
echo "# 3. idempotence"
after=$(manifest "$v")
rp --apply
ok "$rc" 0 "second apply exits 0"
has "$out" "Unambiguous (0)" "second apply finds nothing unambiguous"
has "$out" "applied" "second apply header says applied"
ok "$(bound_lines)" "" "plain text --apply has no New since review / Reviewed, not applied lines"
ok "$(manifest "$v")" "$after" "second apply writes nothing"

# ---- 4. no gh ----------------------------------------------------------------------------------------
echo "# 4. no gh"
fresh; before=$(manifest "$v")
for mode in missing disabled; do
  if [ "$mode" = missing ]; then rp --json --gh-bin "$tmp/nope"; else rp --json --no-gh; fi
  ok "$rc" 0 "gh $mode: exits 0"
  ok "$(strs gh)" "$mode" "gh $mode: reported"
  has "$(strs skipped)" "PR evidence (gh unavailable)" "gh $mode: skipped names PR evidence"
  u=$(items unambiguous)
  for t in demo-p4-2-merged demo-p8-1-merged demo-p8-11-closed demo-p8-23-fenced; do
    case "$u" in *"task $t"*) ok U not-U "gh $mode: $t is not U (a URL pr: is never decided by the log)";; *) ok not-U not-U "gh $mode: $t is not U (a URL pr: is never decided by the log)";; esac
  done
  for t in demo-p8-3-bullet demo-p8-10-shortid demo-p8-14-escalias; do has "$u" "task $t" "gh $mode: $t is still U"; done
  has "$(items ambiguous)" "phase demo-p4-merged" "gh $mode: demo-p4 is ambiguous"
  has "$(items ambiguous)" "phase demo-p19-dashed" "gh $mode: demo-p19 (in-progress task, PR unverified) is ambiguous"
  has "$(items ambiguous)" "phase demo-p3.5-frac" "gh $mode: demo-p3.5 (PR unverified) is ambiguous"
  # A phase with other open work stays quiet even though one of its in-flight tasks has a PR URL.
  case "$(items unambiguous; items ambiguous)" in *"phase demo-p16-mixed"*) ok listed absent "gh $mode: demo-p16 (a hold plus an in-flight PR) is in neither list";; *) ok absent absent "gh $mode: demo-p16 (a hold plus an in-flight PR) is in neither list";; esac
done
ok "$(manifest "$v")" "$before" "no-gh dry runs write nothing"

# ---- 5. scoping and --kinds --------------------------------------------------------------------------
echo "# 5. scoping and --kinds"
rp --kinds phase --phases 1 --json
ok "$rc" 0 "--kinds phase --phases 1 exits 0"
ok "$(items unambiguous)" "phase demo-p1-alpha" "--phases 1: U is exactly demo-p1"
rp --kinds phase --phases 4 --json
ok "$rc" 0 "--kinds phase --phases 4 exits 0"
ok "$(items unambiguous)" "" "--kinds phase: demo-p4 is not U without task in --kinds"
ok "$(items ambiguous)" "phase demo-p4-merged" "--kinds phase: A is exactly demo-p4"
has "$(field ambiguous demo-p4-merged reason)" "needs task demo-p4-2-merged closed first" "--kinds phase: names the task to close"
rp --kinds phase --phases 4 --apply --json
ok "$rc" 0 "--kinds phase --phases 4 --apply exits 0"
ok "$(manifest "$v")" "$before" "--kinds phase --apply writes no task and no phase"
# --phases narrows task candidates too, with the default --kinds; rollout detection ignores it.
rp --phases 8 --json
ok "$rc" 0 "--phases 8 exits 0"
t8=$( (items unambiguous; items ambiguous) | grep '^task ')
ok "$(printf '%s\n' "$t8" | grep -cv '^task demo-p8-')" 0 "--phases 8: every task candidate is demo-p8-*"
has "$t8" "task demo-p8-1-merged" "--phases 8: lists p8 tasks"
has "$(items unambiguous)" "rollout demo-rollout-2025-12-02" "--phases 8: rollouts are still listed"
case "$(items unambiguous; items ambiguous)" in *"phase "*) ok listed absent "--phases 8: no phase listed (there is no p8 phase note)";; *) ok absent absent "--phases 8: no phase listed (there is no p8 phase note)";; esac
rp --phases 4 --json
ok "$rc" 0 "--phases 4 exits 0"
ok "$( (items unambiguous; items ambiguous) | grep '^task ')" "task demo-p4-2-merged" "--phases 4: the only task candidate is demo-p4-2-merged"
has "$(items unambiguous)" "phase demo-p4-merged" "--phases 4: demo-p4 is U with its task"
# A fractional phase is its own scope: --phases 3.5 reaches demo-p3.5-* only, --phases 3 never reaches it.
rp --kinds phase,task --phases 3.5 --json
ok "$rc" 0 "--phases 3.5 exits 0"
ok "$(items unambiguous)" "$(lines "phase demo-p3.5-frac" "task demo-p3.5-2-merged")" "--phases 3.5: U is exactly demo-p3.5 and its merged task"
ok "$(items ambiguous)" "" "--phases 3.5: nothing ambiguous"
rp --phases 3 --json
ok "$rc" 0 "--phases 3 exits 0"
p3=$(items unambiguous; items ambiguous)
case "$p3" in *"p3.5"*) ok listed absent "--phases 3: no p3.5 item";; *) ok absent absent "--phases 3: no p3.5 item";; esac
# The zero-padded form is checked on a phase with items, and with --kinds phase,task so the rollout items
# (which --phases never scopes) cannot fill the comparison: an empty 04 set never equals the 4 set.
rp --kinds phase,task --phases 4 --json; p4=$(items unambiguous; items ambiguous)
ok "$p4" "$(lines "phase demo-p4-merged" "task demo-p4-2-merged")" "--kinds phase,task --phases 4: demo-p4 and its task, nothing else"
rp --kinds phase,task --phases 04 --json; p04=$(items unambiguous; items ambiguous)
ok "$rc" 0 "--phases 04 exits 0"
ok "$p04" "$p4" "--phases 04 reads as --phases 4 (a non-empty set)"
# JSON phases: canonical, numeric order, deduplicated; a fractional phase stays its string, so 3.5 and 3.50
# (distinct phases) never print alike and 3.10 never prints as 3.1.
jphases() { python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))["phases"]))' "$tmp/out"; }
rp --kinds phase --phases 3.5,3 --json
ok "$(jphases)" '[3, "3.5"]' "--phases 3.5,3: JSON phases sorted numerically, whole numbers ints, fractional strings"
rp --kinds phase --phases 10,3.50,03,3.10,3.5,3 --json
ok "$(jphases)" '[3, "3.10", "3.5", "3.50", 10]' "--phases 10,3.50,03,3.10,3.5,3: 03 is 3, 3.5 and 3.50 distinct, 3.10 kept"
ok "$(manifest "$v")" "$before" "--phases dry runs write nothing"

# ---- 6. usage and dependency errors ------------------------------------------------------------------
echo "# 6. usage and dependency errors"
PATH="$tmp/bin:$PATH" python3 "$script" --vault "$v" > /dev/null 2>&1; ok "$?" 2 "missing --project exits 2"
mkdir -p "$tmp/novault"
PATH="$tmp/bin:$PATH" python3 "$script" --project demo --vault "$tmp/novault" > /dev/null 2>&1; ok "$?" 2 "a vault with no Work/ exits 2"
rp --kinds phase,nope; ok "$rc" 2 "a bad --kinds exits 2"
rp --phases x; ok "$rc" 2 "a bad --phases exits 2"
for bad in 3. 3.5.1 -1 .5; do rp --phases "$bad"; ok "$rc" 2 "--phases $bad (not a phase number) exits 2"; done
mkdir -p "$tmp/plug/skills/_shared/scripts"; cp "$script" "$tmp/plug/skills/_shared/scripts/"
PATH="$tmp/bin:$PATH" python3 "$tmp/plug/skills/_shared/scripts/reconcile-project.py" --project demo --vault "$v" --apply > "$tmp/out" 2> "$tmp/err"
ok "$?" 2 "a missing reconcile-rollout.py exits 2"
has "$(cat "$tmp/err")" "cannot load Note" "names the load failure"
has "$(cat "$tmp/err")" "reconcile-rollout.py" "names reconcile-rollout.py"
ok "$(manifest "$v")" "$before" "a load failure writes nothing"

# ---- 6b. an unknown slug ------------------------------------------------------------------------------
# A slug no note under Work/Phases, Work/Tasks or their archives carries is an error, never an empty dry run (an orient
# that passed the project note's name read it as "nothing to close"). A known slug with no drift keeps its empty lists.
echo "# 6b. an unknown slug"
v="$tmp/unknown/vault"; mkdir -p "$v/Work/Phases/Archive" "$v/Work/Tasks/Archive/Rollouts" "$v/Work/Projects/Art/Show"
# p6note <path under Work> <tag> <status> [project]
p6note() { printf -- '---\ntags: [%s]\nstatus: %s\nprojects:\n  - "[[%s]]"\n---\n\nbody\n' "$2" "$3" "${4:-Other}" > "$v/Work/$1.md"; }
p6note "Projects/Art/Show/AVP show" project active; p6note "Projects/Art/Bare" project active
p6note Tasks/xr-avp-p1-1-a task open "AVP show"; p6note Tasks/Archive/xr-avp-p2-1-b task done "AVP show"
p6note Tasks/other-p1-1-c task open "AVP show"; p6note Tasks/some-chore task open Bare
p6note Phases/Archive/filed-p1-x phase done; p6note Tasks/Archive/Rollouts/rolled-rollout-2025-01-01 rollout done
p6note Tasks/loose-chore task open
before=$(manifest "$v")
UNK='matches no phase, task or rollout note under Work/Phases, Work/Tasks or their archives'
while IFS='|' read -r slug tail label; do
  for mode in --json --apply; do
    rp --project "$slug" "$mode"
    ok "$rc|$out|$err" "2||reconcile-project: --project '$slug' $UNK$tail" "unknown slug $mode: $label"
  done
done <<'EOF'
no-such-project||no project note has that name
AVP show|; the notes of project "AVP show" use: xr-avp (2), other (1)|a project note's name names the slugs its notes use
avp-show|; the notes of project "AVP show" use: xr-avp (2), other (1)|so does that name written as a slug
Bare|; the notes of project "Bare" use no slug, so it has nothing to reconcile|a project with loose tasks only
xr||a sibling project's phased task (xr-avp-p1-1-a) is no note of xr
EOF
for slug in xr-avp filed rolled loose; do
  rp --project "$slug" --json
  ok "$rc|$err|$(items unambiguous)$(items ambiguous)$(strs skipped)" "0||" "a known slug with no drift exits 0 with empty lists: $slug"
done
ok "$(manifest "$v")" "$before" "an unknown slug writes nothing, --apply included"

# ---- 7. a phase depends on its task writes -----------------------------------------------------------
echo "# 7. phase depends on its task writes"
fresh
chmod 444 "$v/Work/Tasks/demo-p4-2-merged.md"
if [ -w "$v/Work/Tasks/demo-p4-2-merged.md" ]; then echo "SKIP - read-only file still writable (running as root)"
else
  rp --apply --json
  ok "$rc" 1 "a failed dependency exits 1"
  e=$(strs errors)
  has "$e" "task demo-p4-2-merged not written" "errors name the failed task write"
  has "$e" "phase demo-p4-merged skipped: dependency demo-p4-2-merged" "errors name the skipped phase"
  ok "$(shasum < "$v/Work/Phases/demo-p4-merged.md")" "$(shasum < "$F/Phases/demo-p4-merged.md")" "the skipped phase is byte-identical"
  ok "$(shasum < "$v/Work/Tasks/demo-p4-2-merged.md")" "$(shasum < "$F/Tasks/demo-p4-2-merged.md")" "the failed task is byte-identical"
  has "$(cat "$v/Work/Phases/demo-p1-alpha.md")" "status: done" "an independent phase is still written"
  has "$(cat "$v/Work/Tasks/demo-p8-1-merged.md")" "status: done" "an independent task is still written"
fi

# ---- 8. a missing Archive/Rollouts/ ------------------------------------------------------------------
echo "# 8. missing Archive/Rollouts"
fresh
rm -rf "$v/Work/Tasks/Archive/Rollouts"
rp --kinds rollout --apply
ok "$rc" 0 "rollout apply without Archive/Rollouts exits 0"
[ -d "$v/Work/Tasks/Archive/Rollouts" ] && ok made made "Archive/Rollouts created" || ok missing made "Archive/Rollouts created"
for r in Archive/demo-rollout-2025-12-01 demo-rollout-2025-12-02 demo-rollout-2025-10-01; do
  b=$(basename "$r")
  ok "$(shasum 2>/dev/null < "$v/Work/Tasks/Archive/Rollouts/$b.md")" "$(shasum < "$F/Tasks/$r.md")" "$b moved byte-identical"
  [ -e "$v/Work/Tasks/$r.md" ] && ok present gone "$b gone from its source" || ok gone gone "$b gone from its source"
done

# ---- 9. a move half-failure rolls back ---------------------------------------------------------------
echo "# 9. move rollback"
fresh
chmod 555 "$v/Work/Tasks"
if [ -w "$v/Work/Tasks" ]; then echo "SKIP - read-only dir still writable (running as root)"
else
  rp --kinds rollout --apply --json
  ok "$rc" 1 "a half-failed move exits 1"
  has "$(strs errors)" "demo-rollout-2025-12-02 not moved" "errors name the unmoved rollout"
  has "$(strs errors)" "(rolled back)" "the error says the half-move was rolled back"
  ok "$(shasum < "$v/Work/Tasks/demo-rollout-2025-12-02.md")" "$(shasum < "$F/Tasks/demo-rollout-2025-12-02.md")" "the source is byte-identical"
  [ -e "$v/Work/Tasks/Archive/Rollouts/demo-rollout-2025-12-02.md" ] && ok duplicate none "rolled back: no copy in Archive/Rollouts" || ok none none "rolled back: no copy in Archive/Rollouts"
  ok "$(shasum 2>/dev/null < "$v/Work/Tasks/Archive/Rollouts/demo-rollout-2025-12-01.md")" "$(shasum < "$F/Tasks/Archive/demo-rollout-2025-12-01.md")" "a writable source still moves"
fi
chmod u+w "$v/Work/Tasks"

# ---- 10. bound apply (--only) ------------------------------------------------------------------------
echo "# 10. bound apply (--only)"
# landp3: a live rollout lands demo-p3's only task between the dry run and the apply (demo-p3 becomes U).
landp3() { f="$v/Work/Tasks/demo-p3-1-open.md"; sed 's/^status: open$/status: done/' "$f" > "$f.new" && mv "$f.new" "$f"; }
# review → $tmp/review.json, the dry run's --json on the current copy $v (what a human reviewed)
review() { rp --json; cp "$tmp/out" "$tmp/review.json"; }
# changed_from <manifest> → the sorted, space-joined paths that differ from it now
changed_from() { printf '%s\n%s\n' "$1" "$(manifest "$v")" | LC_ALL=C sort | uniq -u | sed 's/^[0-9a-f]*  //' | LC_ALL=C sort -u | tr '\n' ' '; }
written_section() { printf '%s\n' "$out" | sed -n '/^Written (/,/^Errors (/p'; }
# reasons <list> → the distinct reasons in that list, one per line
reasons() { python3 -c 'import json,sys
print("\n".join(sorted({i["reason"] for i in json.load(open(sys.argv[1]))[sys.argv[2]]})))' "$tmp/out" "$1"; }
NO_LONGER_DRIFT="no longer drift (closed, moved or out of scope since review)"
exp_p3=$(printf '%s\n' $exp ./Work/Tasks/demo-p3-1-open.md | LC_ALL=C sort | tr '\n' ' ')
U_P3=$(printf '%s\n%s\n' "$U_ALL" "phase demo-p3-openwork" | LC_ALL=C sort)

# 1. landed between runs
fresh; before=$(manifest "$v"); v1=$v
review; cp "$tmp/review.json" "$tmp/review1.json"
ok "$(items unambiguous)" "$U_ALL" "review: the dry run lists U_ALL"
landp3
rp --apply --only "$tmp/review.json" --json
ok "$rc" 0 "bound apply exits 0"
ok "$(strs applied)" "True" "bound apply: applied is true"
ok "$(items unambiguous)" "$U_P3" "bound apply: unambiguous is still the full recomputed list"
ok "$(items new_since_review)" "phase demo-p3-openwork" "bound apply: the phase that landed since review is new"
ok "$(items reviewed_not_applied)" "" "bound apply: every reviewed item was applied"
ok "$(changed_from "$before")" "$exp_p3" "bound apply wrote exactly the reviewed U (plus the test's own landing)"
ok "$(shasum < "$v/Work/Phases/demo-p3-openwork.md")" "$(shasum < "$F/Phases/demo-p3-openwork.md")" "the new phase is not written"
case "$(strs written)" in *demo-p3-openwork*) ok written absent "written never names the new phase";; *) ok absent absent "written never names the new phase";; esac
ok "$(strs errors)" "" "bound apply reports no errors"
# text mode, same mutation on a fresh copy
fresh; review; landp3
rp --apply --only "$tmp/review.json"
ok "$rc" 0 "text bound apply exits 0"
has "$out" "applied (bound to the reviewed list: $tmp/review.json)" "text header names the reviewed list"
has "$out" "New since review (1)" "text lists the new-since-review block"
has "$out" "  - phase demo-p3-openwork: status: done" "text names the new phase under it"
has "$out" "Reviewed, not applied (0)" "text lists the reviewed-not-applied block"
ok "$(written_section | grep -c demo-p3-)" 0 "text Written never names p3 (demo-p3.5 is its own phase)"
has "$(written_section)" "Written (15)" "text Written lists the 15 reviewed writes"

# 2. a reviewed item turned ambiguous: `now ambiguous: <its ambiguous reason>`, for a human
fresh; review
printf '\nTODO: one more step.\n' >> "$v/Work/Tasks/demo-p8-3-bullet.md"
mid=$(shasum < "$v/Work/Tasks/demo-p8-3-bullet.md")
rp --apply --only "$tmp/review.json" --json
ok "$rc" 0 "a reviewed item gone ambiguous exits 0"
ok "$(items reviewed_not_applied)" "task demo-p8-3-bullet" "reviewed_not_applied names only it"
r=$(field reviewed_not_applied demo-p8-3-bullet reason)
ok "$r" "now ambiguous: $(field ambiguous demo-p8-3-bullet reason)" "the reason is now ambiguous plus its ambiguous reason"
case "$r" in "now ambiguous: "*) ok y y "the reason leads with now ambiguous";; *) ok "$r" "now ambiguous: …" "the reason leads with now ambiguous";; esac
has "$r" '"TODO"' "the reason quotes the partial-landing marker"
ok "$(shasum < "$v/Work/Tasks/demo-p8-3-bullet.md")" "$mid" "it is not written"
ok "$(items new_since_review)" "" "nothing new since review"

# 2b. a reviewed task that lands on its own between the review and the apply is benign, not ambiguous
fresh; review
f="$v/Work/Tasks/demo-p8-1-merged.md"; sed 's/^status: in_progress$/status: done/' "$f" > "$f.new" && mv "$f.new" "$f"
mid=$(shasum < "$f")
rp --apply --only "$tmp/review.json" --json
ok "$rc" 0 "a reviewed task landed on its own exits 0"
ok "$(items reviewed_not_applied)" "task demo-p8-1-merged" "reviewed_not_applied names only it"
ok "$(field reviewed_not_applied demo-p8-1-merged reason)" "$NO_LONGER_DRIFT" "its reason is benign: no longer drift"
case "$(items ambiguous)" in *demo-p8-1-merged*) ok ambiguous absent "it is not ambiguous";; *) ok absent absent "it is not ambiguous";; esac
ok "$(shasum < "$f")" "$mid" "it is not written again"
ok "$(items new_since_review)" "" "nothing new since review"
ok "$(strs errors)" "" "no errors"
rp --apply --only "$tmp/review.json"
has "$out" "  - task demo-p8-1-merged: $NO_LONGER_DRIFT" "text: Reviewed, not applied names it with the benign reason"

# 3. a reviewed phase whose dependency task was not reviewed
fresh; review
python3 -c 'import json,sys
d = json.load(open(sys.argv[1])); d["unambiguous"] = [i for i in d["unambiguous"] if i["slug"] != "demo-p4-2-merged"]
json.dump(d, open(sys.argv[2], "w"))' "$tmp/review.json" "$tmp/review-nop4.json"
rp --apply --only "$tmp/review-nop4.json" --json
ok "$rc" 0 "a withheld dependent phase exits 0 (withheld before apply, not skipped in it)"
ok "$(shasum < "$v/Work/Phases/demo-p4-merged.md")" "$(shasum < "$F/Phases/demo-p4-merged.md")" "the withheld phase is byte-identical"
ok "$(shasum < "$v/Work/Tasks/demo-p4-2-merged.md")" "$(shasum < "$F/Tasks/demo-p4-2-merged.md")" "the unreviewed task is byte-identical"
has "$(items new_since_review)" "task demo-p4-2-merged" "the unreviewed task is new since review"
has "$(items reviewed_not_applied)" "phase demo-p4-merged" "the phase is reviewed, not applied"
has "$(field reviewed_not_applied demo-p4-merged reason)" "demo-p4-2-merged" "the reason names the missing dependency"
ok "$(strs errors)" "" "no errors"

# 4. an empty reviewed list
fresh; before=$(manifest "$v")
printf '{"project":"demo","vault":"%s","applied":false,"unambiguous":[]}' "$v" > "$tmp/empty.json"
rp --apply --only "$tmp/empty.json" --json
ok "$rc" 0 "an empty reviewed list exits 0"
ok "$(manifest "$v")" "$before" "an empty reviewed list writes nothing"
ok "$(items new_since_review)" "$U_ALL" "everything is new since review"

# 5. usage errors (@V is the current copy's vault)
rp --only "$tmp/review.json"; ok "$rc" 2 "--only without --apply exits 2"
has "$err" "--only" "names --only"
rp --apply --only "$tmp/nope.json"; ok "$rc" 2 "a missing --only file exits 2"
bad() {
  printf '%s' "$1" | sed "s#@V#$v#g" > "$tmp/bad.json"; rp --apply --only "$tmp/bad.json"; ok "$rc" 2 "$2 exits 2"
  [ -z "${3:-}" ] || has "$err" "$3" "$2: the error says why"
}
bad 'not json' "invalid JSON" "not JSON"
bad '[1]' "a non-object JSON"
bad '{"project":"other","vault":"@V","applied":false,"unambiguous":[]}' "another project's dry run" "'other'"
bad '{"project":"demo","vault":"/elsewhere/vault","applied":false,"unambiguous":[]}' "another vault's dry run" "vault '/elsewhere/vault'"
bad '{"project":"demo","applied":false,"unambiguous":[]}' "a dry run with no vault" "vault None"
bad '{"project":"demo","vault":"@V","applied":true,"unambiguous":[]}' "an apply's output (applied: true)" "not a dry run"
bad '{"project":"demo","vault":"@V","applied":false}' "a missing unambiguous" "no unambiguous list"
bad '{"project":"demo","vault":"@V","applied":false,"unambiguous":{}}' "a non-list unambiguous" "no unambiguous list"
bad '{"project":"demo","vault":"@V","applied":false,"unambiguous":["x"]}' "a non-object item" "unambiguous item"
bad '{"project":"demo","vault":"@V","applied":false,"unambiguous":[{"kind":"bogus","slug":"x"}]}' "an item with a kind outside KINDS" "unambiguous item"
bad '{"project":"demo","vault":"@V","applied":false,"unambiguous":[{"kind":"task","slug":7}]}' "an item with a non-string slug" "unambiguous item"
bad '{"project":"demo","vault":"@V","applied":false,"unambiguous":[{"kind":"task","slug":""}]}' "an item with an empty slug" "unambiguous item"
ok "$(manifest "$v")" "$before" "usage errors write nothing"

# 6. stdin
fresh; before=$(manifest "$v"); review; landp3
rp --apply --only - --json < "$tmp/review.json"
ok "$rc" 0 "--only - exits 0"
ok "$(items new_since_review)" "phase demo-p3-openwork" "--only -: the new phase is listed"
ok "$(changed_from "$before")" "$exp_p3" "--only -: wrote exactly the reviewed U"

# 7. idempotence of the bound apply (on case 1's vault, with case 1's review)
v=$v1; after=$(manifest "$v")
rp --apply --only "$tmp/review1.json" --json
ok "$rc" 0 "a second bound apply exits 0"
ok "$(manifest "$v")" "$after" "a second bound apply writes nothing"
ok "$(strs written)" "" "a second bound apply lists no writes"
ok "$(items new_since_review)" "phase demo-p3-openwork" "the new phase is still listed, still unwritten"
ok "$(items reviewed_not_applied)" "$U_ALL" "the 15 items the first run wrote are reviewed, not applied"
ok "$(reasons reviewed_not_applied)" "$NO_LONGER_DRIFT" "each with the benign no-longer-drift reason, never now ambiguous"

# ---- P1. a rollout that waits on sign-off (ADR 0034) ------------------------------------------------------------
# execute § 4.5 step 5's sign-off form leaves the rollout open and paused (`paused_for: sign-off`) with a `not landed`
# bullet in its `## Completion log`. While it waits the note is live (T root), so rule 2(b) never reads its log; once a
# later full ceremony archives it, every task the bullet names has landed (done) or was deferred (no `rollout:`), and a
# merge whose mark-done never ran reads A on the `not landed` bullet, never U.
echo "# P1. a rollout awaiting sign-off"
P1R=demo-rollout-2026-10-20
WAIT="- [[demo-p40-1-gated]] not landed: awaiting your sign-off: spend: x — cap USD 70"
COUNT="- and 1 queued task(s) that wait on them (named in ## Pause log): sign off, then /thread:execute [[$P1R]]"
p1phase() { mkdir -p "$v/Work/Phases"; printf -- '---\ntags:\n  - phase\nstatus: open\nprojects:\n  - "[[Demo]]"\nphase: 40\n---\n\n# Demo phase 40\n' > "$v/Work/Phases/demo-p40-signoff.md"; }
# p1task <file> <status> [frontmatter lines...]
p1task() {
  local n="$1" f="$v/Work/Tasks/$1.md" st="$2"; shift 2
  { printf -- '---\ntags:\n  - task\nstatus: %s\nprojects:\n  - "[[Demo]]"\nphase: 40\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n# %s\n\nbody\n' "$n"; } > "$f"
}
# p1ro <dir under Work/Tasks or ""> <status> <log lines (one string)> [frontmatter lines...]
p1ro() {
  local d="$v/Work/Tasks${1:+/$1}" st="$2" log="$3"; shift 3
  mkdir -p "$d"
  { printf -- '---\ntags:\n  - task\n  - rollout\nstatus: %s\nprotocol_version: 5\nprojects:\n  - "[[Demo]]"\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Completion log\n\n%s\n' "$log"; } > "$d/$P1R.md"
}
ROL="rollout: \"[[$P1R]]\""
inlists() { (items unambiguous; items ambiguous) | grep -c " $1\$"; }
p1quiet() {  # p1quiet <label>: t, d and the phase are in neither list
  for s in demo-p40-1-gated demo-p40-2-after demo-p40-signoff; do ok "$(inlists "$s")" 0 "$1: $s is in neither list"; done
}

# P1a: the real waiting state: the rollout live in T root, t gate-pending, d open and waiting on it.
fresh; p1phase
p1ro "" open "$WAIT"$'\n'"$COUNT" 'paused: 2026-10-20T09:00+00:00' 'paused_for: sign-off'
p1task demo-p40-1-gated gate-pending "$ROL"
p1task demo-p40-2-after open "$ROL" 'depends-on: ["[[demo-p40-1-gated]]"]'
rp --phases 40 --no-gh --json
ok "$rc" 0 "P1a: exits 0"
p1quiet "P1a (waiting, live rollout)"
# signed, not yet merged: still no drift, and --apply writes nothing of it
p1task demo-p40-1-gated in_progress "$ROL" 'gates_signed: 2026-10-21T08:00+00:00'
rp --phases 40 --no-gh --json
p1quiet "P1a (signed, not merged)"
before=$(manifest "$v/Work/Phases"; cat "$v/Work/Tasks/demo-p40-1-gated.md" "$v/Work/Tasks/demo-p40-2-after.md")
rp --phases 40 --no-gh --kinds phase,task --apply --json
ok "$(manifest "$v/Work/Phases"; cat "$v/Work/Tasks/demo-p40-1-gated.md" "$v/Work/Tasks/demo-p40-2-after.md")" "$before" "P1a: --apply writes nothing of p40"

# P1b: the same log with the rollout in R: a gate-pending task is a HOLD, never a rule-2 candidate.
fresh; p1phase
p1ro Archive/Rollouts done "$WAIT"$'\n'"$COUNT"
p1task demo-p40-1-gated gate-pending "$ROL"
p1task demo-p40-2-after open "$ROL" 'depends-on: ["[[demo-p40-1-gated]]"]'
rp --phases 40 --no-gh --json
ok "$(inlists demo-p40-1-gated)" 0 "P1b: the gate-pending task is untouched"
ok "$(inlists demo-p40-signoff)" 0 "P1b: the phase is quiet (a hold)"

# P1c: the later archived state, after sign-off and the full ceremony: the `### <date>` block records both merges.
fresh; p1phase
p1ro Archive/Rollouts done "$WAIT"$'\n'"$COUNT"$'\n\n### 2026-10-21\n\n'"- [[demo-p40-1-gated]] → https://github.com/o/r/pull/42, merged 2026-10-21"$'\n'"- [[demo-p40-2-after]] → #43, merged 2026-10-21"
p1task demo-p40-1-gated done "$ROL" 'pr: https://github.com/o/r/pull/42'
p1task demo-p40-2-after done "$ROL" 'pr: https://github.com/o/r/pull/43'
rp --phases 40 --no-gh --json
ok "$(inlists demo-p40-1-gated)|$(inlists demo-p40-2-after)" "0|0" "P1c: done tasks are in neither list"
has "$(items unambiguous)" "phase demo-p40-signoff" "P1c: the phase is U"
rp --phases 40 --no-gh --kinds phase --apply --json
ok "$(grep -m1 '^status:' "$v/Work/Phases/demo-p40-signoff.md")" "status: done" "P1c: --apply closes the phase"

# P1d: Lachy declined: repair's defer cleared `rollout:` and reopened both; the archived log holds only the waiting bullet.
fresh; p1phase
p1ro Archive/Rollouts done "$WAIT"$'\n'"$COUNT"
p1task demo-p40-1-gated open
p1task demo-p40-2-after open 'depends-on: ["[[demo-p40-1-gated]]"]'
rp --phases 40 --no-gh --json
p1quiet "P1d (deferred)"

# P1e: the fail-safe: P1c's log, but t left in_progress (a merge whose mark-done never ran), no pr:.
fresh; p1phase
p1ro Archive/Rollouts done "$WAIT"$'\n'"$COUNT"$'\n\n### 2026-10-21\n\n'"- [[demo-p40-1-gated]] → https://github.com/o/r/pull/42, merged 2026-10-21"$'\n'"- [[demo-p40-2-after]] → #43, merged 2026-10-21"
p1task demo-p40-1-gated in_progress "$ROL"
p1task demo-p40-2-after done "$ROL" 'pr: https://github.com/o/r/pull/43'
rp --phases 40 --no-gh --json
ok "$(items ambiguous | grep -c '^task demo-p40-1-gated$')|$(items unambiguous | grep -c ' demo-p40-1-gated$')" "1|0" "P1e: t is Ambiguous, never Unambiguous"
has "$(field ambiguous demo-p40-1-gated reason)" "not landed" "P1e: its reason quotes the not landed bullet"
has "$(field ambiguous demo-p40-signoff reason)" "demo-p40-1-gated" "P1e: the phase is A, naming t"
before=$(cat "$v/Work/Tasks/demo-p40-1-gated.md")
rp --phases 40 --no-gh --apply --json
ok "$(cat "$v/Work/Tasks/demo-p40-1-gated.md")" "$before" "P1e: --apply leaves t byte-identical"

# ---- P2. a fix lands carried, owed or done (ADR 0078 d1) ----------------------------------------------------------
# apply lands each task through reconcile-rollout.py's _land_outcome: a fix (clears:) is carried (review + merged:),
# never done at merge; owed (status: done + its Proof log line) while an engine that reads it would hold it; a serial
# chain's task is done as today. The dry run names that write as the task's action, and leaves a phase over a carried
# landing open. A carried fix keeps its phase QUIET (the daily sweep closes it once proven); a phase closed over an
# owed landing is reopened by prove's carry-back (reconcile-rollout-prove.test.sh P28).
echo "# P2. a fix lands carried, owed or done"
export TZ=UTC
P2R=demo-rollout-2026-09-21
p2phase() { mkdir -p "$v/Work/Phases"; printf -- '---\ntags:\n  - phase\nstatus: open\nprojects:\n  - "[[Demo]]"\nphase: 41\n---\n\n# Demo phase 41\n' > "$v/Work/Phases/demo-p41-fixes.md"; }
p2task() {  # p2task <dir under Work/Tasks or ""> <status> [frontmatter lines...]: demo-p41-1-fix
  local d="$v/Work/Tasks${1:+/$1}" st="$2"; shift 2; mkdir -p "$d"
  { printf -- '---\ntags:\n  - task\nstatus: %s\nprojects:\n  - "[[Demo]]"\nphase: 41\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n# demo-p41-1-fix\n\nbody\n'; } > "$d/demo-p41-1-fix.md"
}
p2ro() {  # p2ro <dir under Work/Tasks or ""> <status> [frontmatter lines...]
  local d="$v/Work/Tasks${1:+/$1}" st="$2"; shift 2; mkdir -p "$d"
  { printf -- '---\ntags:\n  - task\n  - rollout\nstatus: %s\nprotocol_version: 5\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Completion log\n\n- [[demo-p41-1-fix]] → https://github.com/o/r/pull/411, merged 2026-09-20\n'; } > "$d/$P2R.md"
}
P2T="$tmp/p2.task"
p2fm() { python3 -c 'import re, sys
t = open(sys.argv[1]).read().split("\n---\n", 1)[0]
m = re.search(r"^" + re.escape(sys.argv[2]) + r":[ \t]*(.*)$", t, re.M)
print(m.group(1).strip() if m else "<none>")' "$v/Work/Tasks/demo-p41-1-fix.md" "$1"; }
CLR='clears:'; CLI='  - "the stuck work moved"'; PR411='pr: https://github.com/o/r/pull/411'
# P2a: a fix with no rollout (no engine read), its PR MERGED: the dry run names the carried write and leaves its phase
# open (Orient § 2 shows this list as the drift Lachy approves); apply lands it carried, never done, exit 0
fresh; p2phase; p2task "" in_progress "$PR411" "$CLR" "$CLI"
LEFT="phase demo-p41-fixes left open: [[demo-p41-1-fix]] lands carried (ADR 0078 d1)"
rp --phases 41 --json
ok "$rc|$(field unambiguous demo-p41-1-fix action)" "0|landed, carried (status: review)" "P2a: the dry run's action for a fix names the carried write"
ok "$(inlists demo-p41-fixes)|$(strs skipped)" "0|$LEFT" "P2a: … its phase is in neither list, one left open line"
rp --phases 41 --apply --json
ok "$rc|$(p2fm status)|$(p2fm merged)|$(p2fm live)" "0|review|2026-09-20T00:00+00:00|2026-09-20T00:00+00:00" "P2a: a fix lands carried (review + merged:, live: = merged: unwatched), exit 0"
has "$(strs written)" "task demo-p41-1-fix: landed, carried (status: review)" "P2a: … its Written line"
has "$(strs skipped)" "$LEFT" "P2a: … the phase is left open (skipped)"
ok "$(strs errors)|$(grep -m1 '^status:' "$v/Work/Phases/demo-p41-fixes.md")" "|status: open" "P2a: … no Errors entry; the phase stays open"
# P2b: owed: a live parallel rollout stamped to a snapshot without the marker reads the note, so it lands status: done
fresh; p2phase; mkdir -p "$HOME/snaps/abc/skills/execute/scripts"; echo 'x = 1' > "$HOME/snaps/abc/skills/execute/scripts/reconcile-rollout.py"
p2ro "" open 'engine_snapshot: "~/snaps/abc"'
p2task "" in_progress "$PR411" "rollout: \"[[$P2R]]\"" "$CLR" "$CLI"
rp --phases 41 --json
ok "$(field unambiguous demo-p41-1-fix action)|$(field unambiguous demo-p41-fixes depends_on)" \
   "landed, carry-back owed (status: done)|demo-p41-1-fix" "P2b: the dry run names the owed write; its phase closes on it"
rp --phases 41 --apply --json
ok "$rc|$(p2fm status)|$(p2fm merged)" "0|done|2026-09-20T00:00+00:00" "P2b: owed: status: done, merged: the fake gh's mergedAt, exit 0"
has "$(cat "$v/Work/Tasks/demo-p41-1-fix.md")" "landed, carry-back owed: engine abc reads a carried fix as awaiting Integration" "P2b: … the owed Proof log line"
has "$(strs written)" "task demo-p41-1-fix: landed, carry-back owed (status: done; engine abc" "P2b: … its Written line"
ok "$(strs errors)|$(grep -m1 '^status:' "$v/Work/Phases/demo-p41-fixes.md")" "|status: done" "P2b: … no Errors entry; the phase closes as today"
# P2c: a serial chain's task is out of scope: today's single status: done, no Proof log
fresh; p2phase; p2ro "" open 'shape: serial' 'engine_snapshot: "~/snaps/abc"'
p2task "" in_progress "$PR411" "rollout: \"[[$P2R]]\"" "$CLR" "$CLI"
rp --phases 41 --json
ok "$(field unambiguous demo-p41-1-fix action)" "status: done" "P2c: the dry run's action for a serial chain's task is status: done"
rp --phases 41 --apply --json
has "$(strs written)" "task demo-p41-1-fix: status: done" "P2c: a serial chain's task → today's status: done"
ok "$(grep -c 'Proof log' "$v/Work/Tasks/demo-p41-1-fix.md")" 0 "P2c: … no Proof log"
# P2d: a carried fix under a retired rollout keeps its phase QUIET; one moved into Archive/ by hand reads archived but review
fresh; p2phase; p2ro Archive/Rollouts done; p2task "" review "$PR411" "rollout: \"[[$P2R]]\"" 'merged: 2026-09-20T00:00+00:00' "$CLR" "$CLI"
rp --phases 41 --no-gh --json
ok "$(inlists demo-p41-fixes)" 0 "P2d: a carried fix under a retired rollout: its phase is QUIET"
rm "$v/Work/Tasks/demo-p41-1-fix.md"; p2task Archive review "$PR411" "rollout: \"[[$P2R]]\"" 'merged: 2026-09-20T00:00+00:00' "$CLR" "$CLI"
rp --phases 41 --no-gh --json
has "$(field ambiguous demo-p41-fixes reason)" "task demo-p41-1-fix is archived but review" "P2d: … in Archive/ it reads archived but review (A)"
# P2e: completion-log evidence alone on a fix → A: Live cannot be read without a pr: URL
fresh; p2phase; p2ro Archive/Rollouts done; p2task "" in_progress "rollout: \"[[$P2R]]\"" "$CLR" "$CLI"
rp --phases 41 --no-gh --json
has "$(field ambiguous demo-p41-1-fix reason)" "a fix (clears:) with no pr: URL: Live cannot be read; set pr: and run reconcile-rollout.py prove --tasks demo-p41-1-fix --land" \
    "P2e: log-only evidence on a fix (clears:) → A"
# P2f: apply reads the verdict again at write time: a task that turns into a fix between detect and apply lands
# carried, and its phase, U at detect, is left open (one skipped line, no error), never closed
fresh; p2phase; p2task "" in_progress "$PR411"
P2F=$(PATH="$tmp/bin:$PATH" python3 - "$script" "$v" <<'PY2'
import importlib.util, sys
from pathlib import Path
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("rp", sys.argv[1]); rp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rp)
mod = rp.load_engine()
det = rp.Detector(Path(sys.argv[2]), "demo", ["phase", "task"], {"41"}, "2026-09-27", "ok", "gh", engine=mod)
det.run()
print(sorted((i["kind"], i["action"]) for i in det.U))
f = Path(sys.argv[2]) / "Work/Tasks/demo-p41-1-fix.md"
f.write_text(f.read_text().replace("phase: 41\n", 'phase: 41\nclears:\n  - "the stuck work moved"\n', 1))
written, errors = rp.apply(det, mod)
print(written, errors, det.skipped)
PY2
)
has "$P2F" "[('phase', 'status: done + completed: 2026-09-27'), ('task', 'status: done')]" "P2f: detect read a plain task: the phase U"
has "$P2F" "['task demo-p41-1-fix: landed, carried (status: review)'] [] ['$LEFT']" "P2f: … apply lands it carried and leaves the phase open"
ok "$(grep -m1 '^status:' "$v/Work/Phases/demo-p41-fixes.md")" "status: open" "P2f: … the phase note stays open"

exit $fail
