#!/usr/bin/env bash
# p70-5 (ADR 0085's amendment), executed: one command builds a lead's calls. A lead typed each call's flags from
# execute's templates (--default, --verifier, the log line's --started, the verify command whole), and every typed value
# was a chance to type a wrong one. lead-integrate.py prepare now reads origin's default branch once its fetch reached
# origin, and the rollout note's verifier:, env_bootstrap:, verify_timeout and named_rerun:, itself, and prints
# `commands`: each next command of its route whole, with absolute paths. revert reads the same values itself.
#   C68 prepare prints `commands`, each run here exactly as printed: a–b the verify route (each stop its own command with
#   its cause) and a refused push, c the merge route's cases (i) and (ii), d the skip route, e a shared file, f trouble,
#   set-aside and wait, g a refused flag's `run instead:`, h mac reads the rc; C68i prepare reads the verify values itself;
#   C68j its refusals and an explicit --verifier's best-effort read.
#   C69 an omitted --default reads origin after the fetch: a HEAD that names no branch is exit 8.
#   R4f–R4h revert's own reads: the Inert check from the note's verifier, a refused verifier: or env_bootstrap: failing
#   safe with its key named, a HEAD that names no branch exit 8.
# The fixture is lead-integrate.test.sh's (tests/lib/lead-integrate-fx.sh): a real bare "GitHub" origin, the fake gh
# (tests/lib/merge-task-env.sh), the project checkout, the task tree and a temp vault. The rest of prepare, revert and
# the Mac verdict is tests/lead-integrate.test.sh's.
# Hermetic: temp repos, PATH shim, ssh disabled, every merge-task interval 0; the verify slots in a temp pool
# (tests/lib/merge-task-env.sh exports THREAD_VERIFY_SLOTS_DIR).
set -uo pipefail
cd "$(dirname "$0")/.."
root=$(pwd)
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
# The slot marker (verify-slot.py, p34-1): C68a's verify runs guarded, so a suite run inside a slot never lends its own.
unset VERIFY_SLOT_HELD
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t

tmp=$(cd "$(mktemp -d)" && pwd -P); trap 'chmod -R u+w "$tmp" 2>/dev/null; rm -rf "$tmp"' EXIT
export THREAD_NOTE_LOCK_DIR="$tmp/note-locks"   # this suite's own: run.sh shares one across every suite
. tests/lib/merge-task-env.sh
. tests/lib/lead-integrate-fx.sh
export THREAD_VERIFY_SLOT_POLL=0.1

LI="$root/skills/execute/scripts/lead-integrate.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"
SLEEPER='import time; time.sleep(60)'   # a holder's stand-in: a live process carrying merge-task's arguments

# Each command runs exactly as printed (runc), under CH, an empty HOME of the fixture's own: the verify command passes no
# --slots, and the inert check and `call` read rollouts.toml, which run.sh's shared HOME holds refused.
real() { python3 -c 'import os,sys; print(os.path.realpath(sys.argv[1]))' "$1"; }
LIR=$(real "$LI"); RRR=$(real "$RR"); MTR=$(real "$MT")
cfx() { fx "$1"; CH="$F/chome"; mkdir -p "$CH"; }
nprep() { J=$(HOME="$CH" python3 "$LI" prepare --repo "$R" --slug "$SLUG" --note "$V/$SLUG.md" "$@" 2>"$F/prep.err"); prc=$?; }   # step 3's prepare: no --default, no --verifier
cmdof() { j "$J" "d[\"commands\"]$1"; }   # cmdof '["mac"]["pending"]': one command as prepare printed it
runc() { local c; c=$(cmdof "$1"); HOME="$CH" THREAD_EVENTS_DIR="$F/events" bash -c "$c${2:+ $2}" 2>"$F/runc.err"; }   # runc <key> [appended]: run it as printed
cset() { j "$J" '[k for k, v in d["commands"].items() if v and not isinstance(v, dict)] + [k + "." + s for k in ("mac", "call") for s, v in d["commands"][k].items() if v]'; }   # the commands printed
VCALL="python3 $LIR call --repo"

# C68a: the verify route, each command run as printed in step 3's order (mac pending, push, V, the log line, mac green),
# then the approving row piped to call.red: ` --row -` is the one thing a lead appends to a printed command.
cfx c68a
main m.txt "theirs" "theirs: m (#7)"
nprep; M=$(j "$J" 'd["mergeCommit"]'); S=$(j "$J" 'd["startedAt"]')
ok "$prc|$(j "$J" '[d["route"], d["default"], d["inert"]["why"]]')" \
  '0|["verify","master","no inert_paths for this repo in rollouts.toml: the verifier runs"]' \
  "C68a: no --default, no --verifier → route verify, default master read from origin, the note's verifier read (the inert check ran)"
ok "$(j "$J" 'bool(__import__("re").fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d", d["startedAt"]))')" true "C68a: … startedAt stamped in log-integration's --started form"
ok "$(cset)" '["logIntegration","verify","push","undo","mergeTask","mac.pending","mac.green","mac.red","mac.stoppedPushRefused","mac.stoppedNoslot","mac.stoppedBaseMoved","mac.stoppedCanary","mac.stoppedNoVerdict","mac.stoppedMergeTask","call.red","call.pushRefused"]' \
  "C68a: the verify route with no shared file prints the log line, verify, push, undo, mergeTask, every mac verdict (each stop its own), call.red and call.pushRefused"
ok "$(cmdof '["verify"]')" "python3 $LIR verify --tree $WT --out $R/.claude/integration/$SLUG --timeout 1800 --slot-wait 4800 --rollout $V/ro.md --slug $SLUG --verifier true --diff-base $B" \
  "C68a: commands.verify: the tree, its out stem, verify_timeout's default 1800 and its slot wait, the rollout, the note's verifier, main's sha"
ok "$(cmdof '["logIntegration"]')" "python3 $RRR log-integration --tasks $SLUG --tasks-dir $V --started $S --anchor $H0 --head $M --base $B" \
  "C68a: commands.logIntegration: prepare's startedAt and anchor, M and main's sha"
ok "$(cmdof '["mergeTask"]')" "$MTR --mac $R/.claude/integration/$SLUG.mac.json $R $PR $M $B" "C68a: commands.mergeTask: --mac, the note's PR, M and main's sha"
got=""; want=""
for s in stoppedPushRefused:push-refused stoppedNoslot:noslot stoppedBaseMoved:base-moved stoppedCanary:git-env-canary stoppedNoVerdict:no-verdict stoppedMergeTask:merge-task; do
  got="$got|$(cmdof "[\"mac\"][\"${s%%:*}\"]")"; want="$want|python3 $LIR mac --repo $R --slug $SLUG --head $M --state stopped --why ${s#*:}"
done
ok "$(cmdof '["mac"]["pending"]')$got|$(cmdof '["undo"]')" "python3 $LIR mac --repo $R --slug $SLUG --head $M --state pending$want|python3 $LIR undo --repo $R --slug $SLUG --merge $M --to $H0" \
  "C68a: commands.mac names M and its state, each stop its own cause (so merge-task's exit 11 never reads \`no why\`), undo drops M back to H0"
ok "$(cmdof '["call"]["red"]')|$(cmdof '["verifyWhy"]')" "$VCALL $R --slug $SLUG --note $V/$SLUG.md --after red|" "C68a: call.red; verifyWhy empty"
runc '["mac"]["pending"]' >/dev/null; mrc=$?
ok "$mrc|$(macf 'd["state"]')" "0|pending" "C68a: mac.pending as printed → pending"
runc '["push"]' >/dev/null; prc=$?
ok "$prc|$(git --git-dir "$MT_SRV" rev-parse "refs/heads/$BR")" "0|$M" "C68a: push as printed → origin's branch is M"
runc '["verify"]' >/dev/null
ok "$(cat "$R/.claude/integration/$SLUG.rc" 2>/dev/null)" 0 "C68a: verify as printed (the note's verifier, true) → rc 0"
runc '["logIntegration"]' >/dev/null; lrc=$?
ok "$lrc" 0 "C68a: logIntegration as printed → 0"
has "$(loglines)" " integrated path=lead pr=5 anchor=$H0 head=$M base=$B " "C68a: … its line names the anchor, M and main's sha"
runc '["mac"]["green"]' >/dev/null; mrc=$?
ok "$mrc|$(macf '[d["state"], d["why"]]')" '0|["green","rc 0"]' "C68a: mac.green as printed → green, its why the verify's rc"
ROW='{"slug":"proj-t5","status":"review","prUrl":"https://github.com/o/r/pull/5","reviewRoundsUsed":1,"reviewHistory":[]}'
CJ=$(printf '%s' "$ROW" | runc '["call"]["red"]' '--row -'); crc=$?
ok "$crc|$(j "$CJ" '[d["source"], d["args"]["integration"]["trouble"]]')" '0|["row",["red"]]' "C68a: call.red with ' --row -' appended reads the row on stdin → source row, trouble [red]"

# C68b: a refused push: push as printed exits 1, undo as printed drops M, mac.stoppedPushRefused ends the verdict and
# call.pushRefused builds the integrate call with trouble [].
cfx c68b
main m.txt "theirs" "theirs: m (#7)"
nprep; M=$(j "$J" 'd["mergeCommit"]')
onbranch commit -q --allow-empty -m "a repair pushed meanwhile"
runc '["mac"]["pending"]' >/dev/null
runc '["push"]' >/dev/null; prc=$?
ok "$prc" 1 "C68b: origin's branch moved after prepare → push as printed refuses (1)"
runc '["undo"]' >/dev/null; urc=$?
ok "$urc|$(git -C "$WT" rev-parse HEAD)" "0|$H0" "C68b: undo as printed → the tree back at H0"
runc '["mac"]["stoppedPushRefused"]' >/dev/null; mrc=$?
ok "$mrc|$(macf '[d["state"], d["why"]]')" '0|["stopped","push-refused"]' "C68b: mac.stoppedPushRefused as printed → stopped, push-refused"
CJ=$(runc '["call"]["pushRefused"]'); crc=$?
ok "$crc|$(j "$CJ" 'd["args"]["integration"]["trouble"]')" '0|[]' "C68b: call.pushRefused as printed → trouble []"

# C68c: the merge route. Case (i): the log line (the PR head, TB) and merge-task (the PR head, TB). Case (ii), once a
# pushed M is logged: no log line (logIntegration null, as step 3 says) and merge-task on the record's base.
cfx c68c
nprep; S=$(j "$J" 'd["startedAt"]')
ok "$prc|$(j "$J" '[d["route"], d["case"]]')|$(cset)" '0|["merge","i"]|["logIntegration","mergeTask"]' "C68c: main unmoved → merge, case (i): the log line and mergeTask, nothing else"
ok "$(cmdof '["logIntegration"]')|$(cmdof '["mergeTask"]')" \
  "python3 $RRR log-integration --tasks $SLUG --tasks-dir $V --started $S --anchor $H0 --head $H0 --base $TB|$MTR $R $PR $H0 $TB" \
  "C68c: case (i): logIntegration (H0, TB) and mergeTask (H0, TB), with no --mac"
runc '["logIntegration"]' >/dev/null
has "$(loglines)" " integrated path=lead pr=5 anchor=$H0 head=$H0 base=$TB " "C68c: … logIntegration as printed writes it"
main m.txt "theirs" "theirs: m (#7)"
nprep; M=$(j "$J" 'd["mergeCommit"]')
runc '["push"]' >/dev/null; runc '["logIntegration"]' >/dev/null
nprep
ok "$prc|$(j "$J" '[d["route"], d["case"]]')|$(cset)|$(cmdof '["mergeTask"]')" "0|[\"merge\",\"ii\"]|[\"mergeTask\"]|$MTR $R $PR $M $B" \
  "C68c: case (ii) after the pushed, logged M → no logIntegration, mergeTask on (M, the record's base)"

# C68d: the skip route (ADR 0045): push, the log line and merge-task with no --mac; no verify, mac or call.red.
ifx c68d '["THREAD.md"]'; CH="$IH"
main THREAD.md "a peer's close-out" "docs(thread): close-out"
J=$(HOME="$IH" THREAD_EVENTS_DIR="$IEV" python3 "$LI" prepare --repo "$R" --slug "$SLUG" --note "$V/$SLUG.md" 2>"$F/prep.err"); prc=$?
M=$(j "$J" 'd["mergeCommit"]'); S=$(j "$J" 'd["startedAt"]')
ok "$prc|$(j "$J" '[d["route"], d["default"]]')|$(cset)" '0|["skip","master"]|["logIntegration","push","undo","mergeTask","call.pushRefused"]' \
  "C68d: a THREAD.md-only move with no --default and no --verifier → skip (the note's verifier proved inert), default master; no verify or mac"
ok "$(cmdof '["logIntegration"]')|$(cmdof '["mergeTask"]')" \
  "python3 $RRR log-integration --tasks $SLUG --tasks-dir $V --started $S --anchor $H0 --head $M --base $B|$MTR $R $PR $M $B" "C68d: logIntegration (M, B) and mergeTask (M, B) with no --mac"
runc '["push"]' >/dev/null; prc=$?; runc '["logIntegration"]' >/dev/null; lrc=$?
ok "$prc|$lrc|$(git --git-dir "$MT_SRV" rev-parse "refs/heads/$BR")" "0|0|$M" "C68d: push and logIntegration as printed → 0, origin's branch M"
has "$(loglines)" " integrated path=lead pr=5 anchor=$H0 head=$M base=$B " "C68d: … the line names M and B"
unset SRV LOG_SSH GIT_SSH_COMMAND GIT_SSH_VARIANT

# C68e: a shared file: call.sharedGreen is printed and mergeTask is not (the green goes back to an integrator).
cfx c68e
main a.txt "$(printf 'a1\na2\na3\na4\nA5 theirs')" "theirs: a5 (#7)"
nprep
ok "$prc|$(j "$J" '[d["route"], d["sharedFiles"], d["commands"]["mergeTask"]]')|$(cmdof '["call"]["sharedGreen"]')" \
  "0|[\"verify\",[\"a.txt\"],null]|$VCALL $R --slug $SLUG --note $V/$SLUG.md --after shared-green" "C68e: a shared file → call.sharedGreen, no mergeTask"

# C68f: trouble prints call.trouble only, which runs as printed; set-aside and wait print nothing to run.
cfx c68f
main a.txt "$(printf 'A1 theirs\na2\na3\na4\na5')" "theirs: a1 (#7)"
nprep
ok "$prc|$(j "$J" 'd["route"]')|$(cset)|$(cmdof '["call"]["trouble"]')" "0|trouble|[\"call.trouble\"]|$VCALL $R --slug $SLUG --note $V/$SLUG.md" "C68f: a conflict → trouble, call.trouble only"
CJ=$(runc '["call"]["trouble"]'); crc=$?
ok "$crc|$(j "$CJ" 'd["args"]["integration"]["trouble"]')" '0|["conflict"]' "C68f: call.trouble as printed → the integrate call, trouble [conflict]"
python3 -c "$SLEEPER" merge-task.sh --mac "$(MACF)" & hp=$!
echo "$hp" > "$R/.claude/integration/$SLUG.merge-task.pid"
within 30 sh -c "ps -o command= -p $hp | grep -q time.sleep"
nprep
ok "$prc|$(j "$J" 'd["route"]')|$(cset)" "0|wait|[]" "C68f: a live merge-task of this task → wait, nothing to run"
kill "$hp"; wait "$hp" 2>/dev/null; rm -f "$R/.claude/integration/$SLUG.merge-task.pid"
git --git-dir "$MT_SRV" update-ref -d "refs/heads/$BR"
nprep
ok "$prc|$(j "$J" '[d["route"], d["default"]]')|$(cset)" '0|["set-aside","master"]|[]' "C68f: origin's branch gone → set-aside, default read, nothing to run"

# C68g: a flag prepare does not take is refused (exit 2) before any fetch or merge, naming the one command to run
# instead, which runs.
cfx c68g
main m.txt "theirs" "theirs: m (#7)"
nprep --verbose-typo
ok "$prc|$J|$(git -C "$WT" rev-parse HEAD)|$(git -C "$R" rev-parse refs/remotes/origin/master)" "2||$H0|$TB" "C68g: prepare --verbose-typo → exit 2, nothing printed, fetched or merged"
E=$(cat "$F/prep.err")
has "$E" "lead-integrate prepare: usage: unrecognized arguments: --verbose-typo; run instead: python3 $LIR prepare --repo $R --slug $SLUG --note $V/$SLUG.md" \
  "C68g: … the flag named, and the command without it"
INSTEAD=$(printf '%s' "$E" | sed -n 's/.*; run instead: //p')
J=$(HOME="$CH" bash -c "$INSTEAD" 2>/dev/null); prc=$?
ok "$prc|$(j "$J" 'd["route"]')" "0|verify" "C68g: the printed command runs → 0, route verify"

# C68h: mac green or red with no --why reads the verify's rc file, so the lead types none: `rc 1`, or `rc absent`.
cfx c68h
main m.txt "theirs" "theirs: m (#7)"
nprep
runc '["mac"]["pending"]' >/dev/null; echo 1 > "$R/.claude/integration/$SLUG.rc"
runc '["mac"]["red"]' >/dev/null; mrc=$?
ok "$mrc|$(macf '[d["state"], d["why"]]')" '0|["red","rc 1"]' "C68h: mac.red as printed after a red verify → why rc 1"
runc '["mac"]["pending"]' >/dev/null; rm -f "$R/.claude/integration/$SLUG.rc"
runc '["mac"]["red"]' >/dev/null; mrc=$?
ok "$mrc|$(macf 'd["why"]')" "0|rc absent" "C68h: … with no rc file → rc absent"

# C68i: the rollout note's env_bootstrap:, verify_timeout and named_rerun: reach commands.verify, each shell-quoted; an
# explicit --bootstrap wins.
cfx c68i
main m.txt "theirs" "theirs: m (#7)"
setkey "$V/ro.md" env_bootstrap '"touch .boot"'; setkey "$V/ro.md" verify_timeout 600; setkey "$V/ro.md" named_rerun '"bash run {tests}"'
nprep
ok "$prc|$(cmdof '["verify"]')" \
  "0|python3 $LIR verify --tree $WT --out $R/.claude/integration/$SLUG --timeout 600 --slot-wait 6000 --rollout $V/ro.md --slug $SLUG --bootstrap 'touch .boot' --verifier true --diff-base $B --named-rerun 'bash run {tests}'" \
  "C68i: env_bootstrap, verify_timeout 600 (slot wait 6000) and named_rerun from the note"
g -C "$WT" reset -q --hard "$H0"
nprep --bootstrap 'touch .b2'
has "$(cmdof '["verify"]')" " --bootstrap 'touch .b2' --verifier true " "C68i: an explicit --bootstrap wins"

# C68j: prepare's own reads refuse before any fetch (exit 2, nothing printed, fetched, merged or recorded). An explicit
# --verifier (an older snapshot's lead) is taken as given, the rest read best-effort: a refused verify_timeout leaves
# commands.verify null with verifyWhy, the route unchanged.
cfx c68j
main m.txt "theirs" "theirs: m (#7)"
REC="$R/.claude/integration/$SLUG.prepare.json"
nothing() { printf '%s|%s|%s|%s' "$J" "$(git -C "$WT" rev-parse HEAD)" "$(git -C "$R" rev-parse refs/remotes/origin/master)" "$([ -e "$REC" ] && echo kept || echo none)"; }
setkey "$V/ro.md" verifier '"a\b"'
nprep
ok "$prc|$(nothing)" "2||$H0|$TB|none" "C68j: a verifier: that is not one plainly quoted command → exit 2, nothing done"
has "$(cat "$F/prep.err")" "[[ro]]: verifier: " "C68j: … naming the rollout and the key"
has "$(cat "$F/prep.err")" "is not one plainly quoted command; nothing fetched or merged" "C68j: … and why"
nprep --verifier true
ok "$prc|$(j "$J" 'd["route"]')|$(cmdof '["verify"]')" \
  "0|verify|python3 $LIR verify --tree $WT --out $R/.claude/integration/$SLUG --timeout 1800 --slot-wait 4800 --rollout $V/ro.md --slug $SLUG --verifier true --diff-base $B" \
  "C68j: … an explicit --verifier is taken as given, the note's refused one never read"
g -C "$WT" reset -q --hard "$H0"; git -C "$R" update-ref refs/remotes/origin/master "$TB"
sed -i.bak '/^verifier:/d' "$V/ro.md"
nprep
ok "$prc|$(nothing)" "2||$H0|$TB|none" "C68j: no verifier: → exit 2, nothing done"
has "$(cat "$F/prep.err")" "[[ro]] has no verifier: (execute § 3); nothing fetched or merged" "C68j: … named"
setkey "$V/ro.md" verifier '"true"'; setkey "$V/ro.md" verify_timeout 0
nprep
ok "$prc|$(nothing)" "2||$H0|$TB|none" "C68j: verify_timeout 0 → exit 2, nothing done"
has "$(cat "$F/prep.err")" "[[ro]]: verify_timeout must be an integer from 1 to" "C68j: … named"
nprep --verifier true
ok "$prc|$(j "$J" '[d["route"], d["commands"]["verify"], d["commands"]["mac"]["pending"] is not None]')" '0|["verify",null,true]' \
  "C68j: … with an explicit --verifier: route verify, commands.verify null, the rest printed"
has "$(cmdof '["verifyWhy"]')" "[[ro]]: verify_timeout must be an integer from 1 to" "C68j: … verifyWhy names verify_timeout"

# C69: with no --default prepare asks origin once its fetch reached it: an origin whose HEAD names no branch is exit 8 (its
# Backoff), never a guessed main, and leaves no record; a --default given asks nothing. (An origin the fetch cannot reach
# is exit 8 before this read: lead-integrate.test.sh's C16.)
cfx c69
main m.txt "theirs" "theirs: m (#7)"
git --git-dir "$MT_SRV" symbolic-ref HEAD refs/heads/nope
nprep
ok "$prc|$J|$([ -e "$R/.claude/integration/$SLUG.prepare.json" ] && echo kept || echo none)|$(git -C "$WT" rev-parse HEAD)" "8||none|$H0" \
  "C69a: origin's HEAD names no branch → exit 8, nothing printed, recorded or merged"
has "$(cat "$F/prep.err")" "lead-integrate prepare: retryable: origin's default branch for $R did not resolve" "C69a: … named"
nprep --default master
ok "$prc|$(j "$J" '[d["route"], d["default"]]')" '0|["verify","master"]' "C69b: --default master → origin's HEAD never asked, route verify"

# R4f–R4h (p70-5): revert reads origin's default branch after its fetch, and the rollout note's verifier: and
# env_bootstrap:, itself. A refused verifier: is no stop (the revert must run): it fails safe, restores false.
rvn() { : > "$MT_STATE/gh.log"; J=$(HOME="$RVHOME" THREAD_EVENTS_DIR="$RVEV" python3 "$LI" revert --repo "$R" --slug "$SLUG" --merge "${RM:-$M}" --note "$V/$SLUG.md" --rollout "$V/ro.md" --gh-bin "$tmp/bin/gh" "$@" 2>"$F/rv.err"); rrc=$?; }   # revert as step 3 runs it
rvfx r4f '["THREAD.md"]'
main THREAD.md "a peer's close-out" "docs(thread): close-out"
rvn
ok "$rrc|$(j "$J" '[d["route"], d["restores"], d["restoresBy"]]')" '0|["pr",true,"inert"]' \
  "R4f: no --default, --verifier or --bootstrap → origin's default and the note's verifier read: restores by the Inert check"
rvfx r4g '["THREAD.md"]'
main THREAD.md "a peer's close-out" "docs(thread): close-out"
for key in verifier env_bootstrap; do
  setkey "$V/ro.md" verifier '"true"'; setkey "$V/ro.md" env_bootstrap '""'; setkey "$V/ro.md" "$key" '"a\b"'
  rvn
  ok "$rrc|$(j "$J" '[d["route"], d["restores"]]')" '0|["pr",false]' "R4g: a refused $key: → the revert still runs, restores false"
  has "$(j "$J" 'd["inert"]["why"]')" "rollout note's $key refused ($key: " "R4g: … inert.why names $key, the key refused"
done
unset SRV LOG_SSH GIT_SSH_COMMAND GIT_SSH_VARIANT
rvfx r4h
git --git-dir "$MT_SRV" symbolic-ref HEAD refs/heads/nope
rvn
ok "$rrc|$(npc)|$(git --git-dir "$MT_SRV" rev-parse -q --verify "refs/heads/thread-revert/$SLUG-${M:0:12}" || echo none)" "8|0|none" \
  "R4h: origin's HEAD names no branch → exit 8, nothing pushed, no PR"

echo; [ "$fail" -eq 0 ] && echo "lead-integrate-commands: ALL PASS" || echo "lead-integrate-commands: SOME FAILED"
exit "$fail"
