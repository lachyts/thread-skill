#!/usr/bin/env bash
# ADR 0066 as amended 2026-11-05 (p37-7) and by ADR 0075 d2 (P41-5: no notice is ever sent), executed:
# skills/_shared/scripts/primary-refresh.py, the Primary refresh. A bare "origin" and clones of it stand for the primary
# and an --also checkout. The seed commits the real bundle files (primary-refresh.py bundle's table) plus a stub
# primary-hold.sh (it prints $HOLD_FILE's text, after running $HOLD_HOOK, a test's snippet for what happens during the
# hold, when there is one). install runs first, into $tmp/bin, and job() runs the plist's own
# ProgramArguments (read with plistlib, so --log and --job-shape are in it) plus each arm's flags, outside any work tree,
# as launchd does; run() is a checkout copy (no install marker) at its repo path, with background_job.py beside it. A
# stuck spell is read by the `stuck` verb (/thread:status's Primary refresh line); no pass prints `notified` or
# `would notify`.
#   install   I1 I5 R8 I4 (the job's flags and env pinned beside JOB_SHAPE) I3 I2, I7 I7b I7c I8 (background_job.py:
#             a copy that cannot load it, and `bundle`, which never loads it), Q1-Q4 (the prune at install)
#   a pass    R1-R9, R4/N1-N3, R4b-R4k (the repair of a diverged primary, ADR 0078 d4), F1 B1 D1 (the fetch and the ssh
#             rule), O1 O2 (the overlap), X1 (the helper's contract)
#   spells    P0-P2 (since, kindSince, outcome), U1 (an entry from before p37-7), M1 H1 N5, T1 T2 (timeouts and a TERM),
#             K1 L1 J1
#   stuck     ST1-ST7 (the read-only verb: its due rule, its line, no write, no freshness check)
#   proven    LV1-LV6 (ADR 0078 d1: the live file beside the state, never pruned by a pass, pruned at install; the prove
#             step, its log line, its spell and its bound)
#   self-update  S1-S5, S6a-S6j (the smoke; S6j a candidate whose own background_job.py is broken), S7 (the
#             transition), S8 S9, S10a-S10c (the candidate's table), I6 (the frozen contract)
#   carrier   LC1-LC6 (the landing carrier, ADR 0078 d2: run last in an installed pass, its lines, its exit 3, the
#             `carrier` spell of kind broken, the primary's copy as the fallback, never under --dry-run or from a checkout)
#   green     GR0-GR7, GR-W, GR-T1-GR-T4, GR-B, GR-R (ADR 0084 d1, p54-6: the fast-forward, the repair and the
#             self-update stop at the Green tip; the waits file and its 2 h line; holds that move nothing, never to
#             origin's tip; an untested ref never followed, gh once per 15 min; past; a kept THREAD.md; the transition
#             across p54-6; a fetch that moves origin/<d> mid-pass never followed), GR-M (p74-1: the master run's
#             re-run, its cause in the wait and the line, a red never re-run, past and caught up)
#   run lock  LK1-LK3 (p61-3, woven into S6h's round: a held lock makes a real pass print one busy line and touch
#             nothing; a dry run takes no lock; the smoke's --dry-run child runs while its parent holds it), LK5-LK7 (the
#             lock's name and its fail-open, the bounded wait, the (state, fd) pair)
# Origins over ssh are git@github.com:o/origin.git, served by tests/fixtures/land/fake-ssh.sh on PATH as `ssh`. Every pid
# an arm records is checked gone (`gone`). Hermetic: HOME, XDG_STATE_HOME and every path live under mktemp; commits carry
# an inline identity; global/system git config is ignored; no server runs.
set -uo pipefail
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset GIT_SSH_COMMAND GIT_SSH SMOKE_MARK SMOKE_ARGV HANG_PIDS STUB LK_PROBE LK_SEEN
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 NO_PROXY=127.0.0.1 no_proxy=127.0.0.1
root=$(pwd -P)
pr="$root/skills/_shared/scripts/primary-refresh.py"
SELF=skills/_shared/scripts/primary-refresh.py
LCR=skills/_shared/scripts/live-checkout.sh

tmp=$(mktemp -d); tmp=$(cd "$tmp" && pwd -P)
cleanup() { rm -rf "$tmp"; }
trap cleanup EXIT
export HOME="$tmp/home" XDG_STATE_HOME="$tmp/state" HOLD_FILE="$tmp/hold" HOLD_HOOK="$tmp/hold-hook"
export SRV="$tmp/srv" LOG_SSH="$tmp/ssh.log" HOOK_PID="$tmp/hook.pid"
mkdir -p "$HOME/.config/thread" "$tmp/out" "$tmp/sshbin" "$tmp/countbin" "$SRV/o"; : > "$LOG_SSH"
DS="$XDG_STATE_HOME/thread/primary-refresh.json"   # the default state file: the job's, and install's prune's
cp tests/fixtures/land/fake-ssh.sh "$tmp/sshbin/ssh"; cp tests/fixtures/land/fake-gh.py "$tmp/sshbin/gh"; chmod +x "$tmp/sshbin/ssh" "$tmp/sshbin/gh"
export PATH="$tmp/sshbin:$PATH" LOG_GH="$tmp/gh.log" GH_STATE="$tmp/gh"; : > "$LOG_GH"
g() { git -c user.name=t -c user.email=t@t -c init.defaultBranch=master "$@"; }
lacks() { case "$1" in *"$2"*) ok n y "$3";; *) ok y y "$3";; esac; }
gone() {  # gone <pid> <label>: the pid is gone within 5 s (reaping included); no pid recorded is a FAIL, never a pass
  [ -n "$1" ] || { ok "no pid recorded" gone "$2"; return; }
  local i=0
  while kill -0 "$1" 2>/dev/null && [ $i -lt 50 ]; do sleep 0.1; i=$((i+1)); done
  ok "$(kill -0 "$1" 2>/dev/null && echo alive || echo gone)" gone "$2"
}
# at <minutes>: T0 plus that many minutes, ISO
T0=2026-11-10T10:00:00+11:00
at() { python3 -c 'import sys, datetime as d; print((d.datetime.fromisoformat(sys.argv[1]) + d.timedelta(minutes=int(sys.argv[2]))).isoformat())' "$T0" "$1"; }
# sv <state file> <key> <field>: one field of one entry (None when absent)
sv() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["stuck"].get(sys.argv[2], {}).get(sys.argv[3]))' "$@" 2>/dev/null; }
skeys() { python3 -c 'import json,sys; print(" ".join(sorted(json.load(open(sys.argv[1]))["stuck"])))' "$1" 2>/dev/null; }
# stk <stuck args>: the `stuck` verb's whole output; sline: its line alone (None when null)
stk() { python3 "$pr" stuck "$@" 2>&1; }
sline() { python3 "$pr" stuck "$@" 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin)["line"])'; }
mode_of() { python3 -c 'import os,stat,sys; print(oct(stat.S_IMODE(os.stat(sys.argv[1]).st_mode))[2:].zfill(4))' "$1"; }

# ---- fixtures -------------------------------------------------------------------------------------------------------
g init -q --bare "$tmp/origin.git"; ln -s "$tmp/origin.git" "$SRV/o/origin.git"
g clone -q "$tmp/origin.git" "$tmp/seed" 2>/dev/null
python3 "$pr" bundle > "$tmp/table"
while read -r m rel irel; do mkdir -p "$tmp/seed/$(dirname "$rel")"; cp -p "$root/$rel" "$tmp/seed/$rel"; done < "$tmp/table"
printf '[ -f "$HOLD_HOOK" ] && bash "$HOLD_HOOK" >/dev/null 2>&1\n[ -f "$HOLD_FILE" ] && cat "$HOLD_FILE"\nexit 0\n' > "$tmp/seed/skills/_shared/scripts/primary-hold.sh"
cp -p "$root/skills/_shared/scripts/land.sh" "$root/skills/_shared/scripts/landing-register.py" "$tmp/seed/skills/_shared/scripts/"   # the carry runs the primary's land.sh
echo one > "$tmp/seed/a.txt"
g -C "$tmp/seed" add -A && g -C "$tmp/seed" commit -qm one && g -C "$tmp/seed" push -q origin master 2>/dev/null
g clone -q "$tmp/origin.git" "$tmp/primary" 2>/dev/null
g clone -q "$tmp/origin.git" "$tmp/agents" 2>/dev/null
# land <file> <text>: a commit on origin through the seed
land() { mkdir -p "$(dirname "$tmp/seed/$1")"; echo "$2" > "$tmp/seed/$1"; g -C "$tmp/seed" add -A; g -C "$tmp/seed" commit -qm "$2"; g -C "$tmp/seed" push -q origin master 2>/dev/null; }
# edit <seed file> <old> <new>: replace the one occurrence; commit <msg>: commit and push the seed
edit() {
  python3 - "$tmp/seed/$1" "$2" "$3" <<'PY'
import sys
p, old, new = sys.argv[1:]
t = open(p).read()
assert t.count(old) == 1, f"{p}: {old!r} occurs {t.count(old)} times"
open(p, "w").write(t.replace(old, new))
PY
}
commit() { g -C "$tmp/seed" add -A; g -C "$tmp/seed" commit -qm "$1"; g -C "$tmp/seed" push -q origin master 2>/dev/null; }
# real: the seed's bundle files back to this tree's
real() { while read -r m rel irel; do cp -p "$root/$rel" "$tmp/seed/$rel"; done < "$tmp/table"; }
# run()'s copy sits at its repo path in a mini plugin root that holds background_job.py and no other helper, so
# live-checkout.sh still comes from the primary.
RUNC="$tmp/run/skills/_shared/scripts"; mkdir -p "$RUNC"; cp "$pr" "$root/skills/_shared/scripts/background_job.py" "$RUNC/"
run() { (cd "$tmp/out" && python3 "$RUNC/primary-refresh.py" run --primary "$tmp/primary" "$@") 2>&1; }
head_of() { git -C "$1" rev-parse HEAD; }
# hold_lock <arm> <lock> <ready> [<go> <state> <primary> <since>]: another pass's run lock, held in the background (its
# pid in HOLD_PID, stopped by it): it flocks <lock>, writes <ready>, then sleeps, at most 120 s, so an aborted run leaves
# nothing behind. With <go> it waits for that file instead (at most 120 s), sleeps 1 s, writes <state> holding one held
# spell for <primary> from <since>, and lets go. Returns once <ready> is written (a bounded wait, as T2's).
hold_lock() {
  local arm=$1 i=0; shift; rm -f "$2"
  python3 - "$@" <<'PY' &
import fcntl, json, os, sys, time
lock, ready = sys.argv[1:3]
os.makedirs(os.path.dirname(lock), exist_ok=True)
fd = os.open(lock, os.O_RDWR | os.O_CREAT, 0o600)
fcntl.flock(fd, fcntl.LOCK_EX)
open(ready, "w").write("ready")
end = time.monotonic() + 120
if len(sys.argv) > 3:
    go, state, primary, since = sys.argv[3:7]
    while not os.path.exists(go) and time.monotonic() < end:
        time.sleep(0.1)
    time.sleep(1)
    with open(state, "w") as f:
        json.dump({"v": 1, "stuck": {primary: {"since": since, "kind": "held", "kindSince": since, "outcome": "x"}}}, f)
else:
    while time.monotonic() < end:
        time.sleep(1)
PY
  HOLD_PID=$!
  while [ ! -s "$2" ] && [ $i -lt 300 ]; do sleep 0.1; i=$((i+1)); done
  ok "$([ -s "$2" ] && echo held || echo 'not held in 30 s')" held "$arm: (another pass holds the run lock)"
}
# lk_state: the default state directory's listing, then each of its three files' checksum, or absent
lk_state() {
  ls -a "$XDG_STATE_HOME/thread"
  for f in primary-refresh.json primary-live.json primary-green.json; do
    printf '%s ' "$f"; if [ -e "$XDG_STATE_HOME/thread/$f" ]; then shasum < "$XDG_STATE_HOME/thread/$f"; else echo absent; fi
  done
}
tip() { git -C "$tmp/seed" rev-parse HEAD; }
same() { cmp -s "$1" "$2" && echo same || echo differs; }

# ---- I1 / I5 / R8 / I4: install writes the bundle and the job ---------------------------------------------------------
out=$(python3 "$pr" install --primary "$tmp/primary" --also "$tmp/agents" --bin-dir "$tmp/bin" --plist "$tmp/job.plist" --log "$tmp/job.log" 2>&1)
has "$out" "launchctl bootstrap gui/" "I1: install prints the bootstrap step"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "I1: the installed copy is this script"
bad=; while read -r m rel irel; do
  [ "$(same "$root/$rel" "$tmp/bin/$irel")|$(mode_of "$tmp/bin/$irel")" = "same|$m" ] || bad="$bad $irel"
done < "$tmp/table"
ok "${bad:-none}" none "I1: an empty bin directory gets every bundle file, byte for byte, with its mode"
ok "$(cd "$tmp/bin" && find . -type f | sed 's|^\./||' | LC_ALL=C sort | tr '\n' ' ')" \
  "$( (cut -d' ' -f3 "$tmp/table"; echo primary-refresh.installed) | LC_ALL=C sort | tr '\n' ' ')" \
  "I5: … exactly the table's install-rels plus the marker"
ok "$(wc -l < "$tmp/table" | tr -d ' ')|$(grep -cE '^0[0-7]{3} [A-Za-z0-9._/-]+ [A-Za-z0-9._/-]+$' "$tmp/table")" "10|10" \
  "I5: primary-refresh.py bundle prints ten lines in the strict form"
lacks "$(cat "$tmp/table")" "ntfy-push" "I5: … and no ntfy-push.py row (ADR 0075 d2: a self-update removes the installed copy)"
has "$(head -1 "$tmp/table")" "0755 skills/_shared/scripts/primary-refresh.py primary-refresh.py" "I5: … the copy's own row first"
JOB=(); while IFS= read -r -d '' a; do JOB+=("$a"); done < <(python3 -c 'import plistlib,sys; sys.stdout.write("\0".join(plistlib.load(open(sys.argv[1],"rb"))["ProgramArguments"]) + "\0")' "$tmp/job.plist")
args=$(python3 -c 'import plistlib,sys; j=plistlib.load(open(sys.argv[1],"rb")); print(j["Label"], j["StartInterval"], j["RunAtLoad"], " ".join(j["ProgramArguments"][1:]))' "$tmp/job.plist")
ok "$args" "com.thread.primary-refresh 300 True $tmp/bin/primary-refresh.py run --primary $tmp/primary --also $tmp/agents --log $tmp/job.log --job-shape 1" \
  "R8: the job runs the installed copy every 300 s, with --primary, each --also, --log and --job-shape"
ok "$(python3 - "$tmp/job.plist" "$pr" <<'PY'
import importlib.util, plistlib, sys
sys.dont_write_bytecode = True
j = plistlib.load(open(sys.argv[1], "rb"))
spec = importlib.util.spec_from_file_location("pr", sys.argv[2]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
flags = [a for a in j["ProgramArguments"][2:] if a == "run" or a.startswith("--")]
print(m.JOB_SHAPE, " ".join(flags), " ".join(sorted(j["EnvironmentVariables"])))
PY
)" "1 run --primary --also --log --job-shape PATH" \
  "I4: the job's flags and env keys are pinned beside JOB_SHAPE 1: change either and bump JOB_SHAPE with this pin"
job() { (cd "$tmp/out" && "${JOB[@]}" "$@") 2>&1; }
JOB0=(); for a in "${JOB[@]}"; do JOB0+=("$a"); done; JOB0=("${JOB0[@]:0:$((${#JOB0[@]}-2))}")   # less --job-shape 1
job0() { (cd "$tmp/out" && "${JOB0[@]}" "$@") 2>&1; }

# ---- R3 / R1 / R9 / R2 / R5 / R6: one pass ---------------------------------------------------------------------------
has "$(job)" "primary: current" "R3: a primary at origin's tip reads current"
land a.txt two
echo "[[x-rollout]] running on it" > "$HOLD_FILE"
before=$(head_of "$tmp/primary")
out=$(job)
has "$out" "held: [[x-rollout]] running on it" "R1: the primary's own primary-hold.sh output holds it"
has "$out" "agents: moved" "R9: an --also checkout behind origin is fast-forwarded while the primary's hold stands"
ok "$(head_of "$tmp/agents")" "$(tip)" "R9: … to origin's tip"
ok "$(head_of "$tmp/primary")" "$before" "R1: … and nothing moved"
printf 'exit 3\n' > "$tmp/primary/skills/_shared/scripts/primary-hold.sh"
has "$(job)" "held: the hold check exited 3" "R1: a hold check that exits non-zero holds"
mv "$tmp/primary/skills/_shared/scripts/primary-hold.sh" "$tmp/hold.bak"
has "$(job)" "held: no skills/_shared/scripts/primary-hold.sh in the primary" "R1: a primary with no hold script holds"
mv "$tmp/hold.bak" "$tmp/primary/skills/_shared/scripts/primary-hold.sh"
g -C "$tmp/primary" checkout -q -- skills/_shared/scripts/primary-hold.sh
ok "$(head_of "$tmp/primary")" "$before" "R1: … and nothing moved"
has "$(job)" "agents: current" "R9: … and current after"
rm -f "$HOLD_FILE"
has "$(job --dry-run)" "would move" "R2: --dry-run says it would move"
ok "$(head_of "$tmp/primary")" "$before" "R2: … and moves nothing"
has "$(job)" "primary: moved" "R2: a clear, behind primary is fast-forwarded"
ok "$(head_of "$tmp/primary")" "$(tip)" "R2: … to origin's tip"
land a.txt three
touch "$tmp/primary/.git/index.lock"
has "$(job)" "busy: index.lock present" "R5: an index.lock skips the pass"
rm -f "$tmp/primary/.git/index.lock"
touch "$tmp/primary/.git/MERGE_HEAD"
has "$(job)" "busy: a merge in progress" "R5: a merge in progress skips the pass"
rm -f "$tmp/primary/.git/MERGE_HEAD"; mkdir "$tmp/primary/.git/sequencer"
has "$(job)" "busy: a cherry-pick or revert sequence in progress" "R5: … and so does a sequencer with no CHERRY_PICK_HEAD"
rm -rf "$tmp/primary/.git/sequencer"
g -C "$tmp/primary" checkout -q -b side
has "$(job)" "busy: on side, not master" "R5: a primary off its default branch is left alone"
g -C "$tmp/primary" checkout -q master
echo mine > "$tmp/primary/a.txt"; before=$(head_of "$tmp/primary")
has "$(job)" "primary: refused: local changes overlap origin/master (a.txt)" "R6: a dirty file origin changes refuses the fast-forward, naming it"
ok "$(head_of "$tmp/primary")|$(cat "$tmp/primary/a.txt")" "$before|mine" "R6: … HEAD stays and the edit is untouched"
g -C "$tmp/primary" checkout -q -- a.txt
echo note > "$tmp/primary/untouched.txt"
has "$(job)" "primary: moved" "R6: an uncommitted file origin never touches does not stop a move"
rm -f "$tmp/primary/untouched.txt"

# ---- R4 / N1-N3: ahead, then diverged; the spell and its reading ---------------------------------------------------------
echo local > "$tmp/primary/b.txt"; g -C "$tmp/primary" add b.txt; g -C "$tmp/primary" commit -qm local
has "$(job)" "primary: ahead 1: left to its landing route" "R4: a primary ahead of origin is left to its landing route"
land a.txt four
echo "[[r-rollout]] running on it" > "$HOLD_FILE"
has "$(job --now 2026-11-01T10:00:00+11:00)" "diverged (ahead 1, behind 1)" "R4: a diverged primary is never integrated, and reads diverged even while held"
rm -f "$HOLD_FILE"
ok "$(git -C "$tmp/primary" log -1 --format=%s)" "local" "R4: … its HEAD stays its own"
land a.txt five   # N1: origin moves on during the spell
out=$(job --now 2026-11-01T20:00:00+11:00)
ok "$(sline --now 2026-11-01T20:00:00+11:00)" None "R4: inside 24 h the stuck read names nothing"
ok "$(sv "$DS" "$tmp/primary" since)|$(sv "$DS" "$tmp/primary" kind)" "2026-11-01T10:00:00+11:00|diverged" "R4: … the spell dated from its first diverged pass"
g -C "$tmp/primary" remote set-url origin "$tmp/nowhere.git"   # N2: a blip (the fetch fails) mid-spell
has "$(job --now 2026-11-02T06:00:00+11:00)" "primary: fetch failed: " "N2: a fetch that fails reads fetch failed"
ok "$(sv "$DS" "$tmp/primary" since)|$(sv "$DS" "$tmp/primary" kind)|$(sv "$DS" "$tmp/primary" kindSince)" \
  "2026-11-01T10:00:00+11:00|fetch-failed|2026-11-02T06:00:00+11:00" "N2: … its since kept, its kind and kindSince the new kind's"
g -C "$tmp/primary" remote set-url origin "$tmp/origin.git"
land a.txt six
out=$(job --now 2026-11-02T10:30:00+11:00)
lacks "$out" "notif" "N1: no pass notifies, nor says it would"
ok "$(sline --now 2026-11-02T10:30:00+11:00)" \
  "Primary refresh: primary: diverged (ahead 1, behind 3): not carried (not landed: no GitHub origin) (stuck since 2026-11-01T10:00; git -C $tmp/primary status)" \
  "N1/N2: once the spell is 24 h old the stuck read names it, though origin moved and a fetch failed within it: outcome first, then dated from the spell's start"
ok "$(sv "$DS" "$tmp/primary" kind)" stuck "N1: … and the repair blocked a day is recorded stuck (ADR 0078 d4)"
g -C "$tmp/primary" reset -q --hard origin/master
job >/dev/null
ok "$(skeys "$DS")" "" "R4: a checkout back to current ends its spell"
touch "$tmp/primary/.git/index.lock"; echo "[[w-rollout]] running on it" > "$HOLD_FILE"
has "$(job --now 2026-11-03T12:00:00+11:00)" "primary: current" "N3: a primary at origin's tip reads current, lock and hold or not"
job --now 2026-11-04T13:00:00+11:00 >/dev/null
ok "$(skeys "$DS")" "" "N3: … so a day at origin's tip under a hold starts no spell"
rm -f "$HOLD_FILE"; land a.txt seven
has "$(job --now 2026-11-04T09:00:00+11:00)" "primary: busy: index.lock present" "N3: behind origin with an index.lock reads busy"
rm -f "$tmp/primary/.git/index.lock"; echo "[[y-rollout]] running on it" > "$HOLD_FILE"
has "$(job --now 2026-11-04T21:00:00+11:00)" "primary: held: [[y-rollout]]" "N3: a held pass reads held"
ok "$(sline --now 2026-11-04T21:00:00+11:00)" None "N3: … and inside 24 h the stuck read names nothing"
lacks "$(job --now 2026-11-05T09:30:00+11:00)" "notif" "N3: a day later the pass notifies nothing"
has "$(sline --now 2026-11-05T09:30:00+11:00)" "Primary refresh: primary: held: [[y-rollout]] running on it (stuck since 2026-11-04T09:00" \
  "N3: … and the stuck read names the then-current kind and its holders, dated from the busy pass (a new kind never restarts the 24 h)"
rm -f "$HOLD_FILE"; job >/dev/null
ok "$(skeys "$DS")" "" "N3: a current pass ends the spell"

# ---- R4b-R4i: the repair of a diverged primary (ADR 0078 d4): reset when the content is on origin, else carry ---------------
S="$tmp/s-r4.json"; P4="$tmp/primary"
rep() { python3 -c 'import json,sys; e=json.load(open(sys.argv[1]))["stuck"].get(sys.argv[2],{}); print((e.get("repair") or {}).get(sys.argv[3]))' "$S" "$P4" "$1"; }
refof() { git -C "$P4" rev-parse -q --verify "$1" 2>/dev/null || echo none; }
nrefs() { git -C "$P4" for-each-ref refs/thread/primary-backup | grep -c .; }
localcommit() { echo "$2" > "$P4/$1"; g -C "$P4" add "$1"; g -C "$P4" commit -qm "${3:-local $1}"; }
# R4b: every file the ahead commits touch equals origin's: a backup ref, then reset --keep
B4="refs/thread/primary-backup/20261110T100000"
localcommit r4.txt same; h=$(head_of "$P4"); land r4.txt same; land r4b.txt r4b; echo kept > "$P4/r4-untracked.txt"
out=$(job --state "$S" --now "$(at 0)" --dry-run)
has "$out" "primary: would reset ${h:0:12} to origin/master at $(tip | cut -c1-12) (ahead 1, behind 2: their content is already on origin)" "R4b: --dry-run says it would reset"
ok "$(head_of "$P4")|$(refof "$B4")|$([ -e "$S" ] && echo written)" "$h|none|" "R4b: … moves nothing, writes no backup ref and no state"
out=$(job --state "$S" --now "$(at 0)")
has "$out" "primary: repaired: reset ${h:0:12} to origin/master at $(tip | cut -c1-12) (ahead 1, behind 2: their content is already on origin; backup $B4)" "R4b: a diverged primary whose commits are already on origin is reset"
ok "$(head_of "$P4")|$(refof "$B4")" "$(tip)|$h" "R4b: … to origin's tip, the backup ref holding its old head"
ok "$(cat "$P4/r4-untracked.txt")" kept "R4b: … an uncommitted file it never touched kept (reset --keep)"
ok "$(skeys "$S")|$(sv "$S" "repaired:$P4" kind)|$(sv "$S" "repaired:$P4" backup)|$(sv "$S" "repaired:$P4" head)" "repaired:$P4|repaired|$B4|$h" "R4b: … the state records the repair and its backup ref, the spell ended"
job --state "$S" --now "$(at 5)" >/dev/null
ok "$(skeys "$S")" "repaired:$P4" "R4b: … the record stands on later passes"
ok "$(sline --state "$S" --now "$(at 4000)")" None "R4b: … and the stuck read never names a repair record"
rm -f "$P4/r4-untracked.txt"
# R4c: an uncommitted edit origin's change would overwrite refuses the reset, no backup ref left behind
localcommit r4c.txt same; h=$(head_of "$P4"); land r4c.txt same; land r4z.txt z; echo mine > "$P4/r4z.txt"; n=$(nrefs)
has "$(job --state "$S" --now "$(at 10)")" "primary: diverged (ahead 1, behind 2): repair refused: local changes overlap origin/master (r4z.txt)" "R4c: a local edit overlapping origin refuses the reset, naming it"
ok "$(head_of "$P4")|$(nrefs)|$(cat "$P4/r4z.txt")" "$h|$n|mine" "R4c: … HEAD, the edit and the backup refs as they were"
rm -f "$P4/r4z.txt"
has "$(job --state "$S" --now "$(at 15)")" "primary: repaired:" "R4c: cleared, the next pass repairs it"
# R4d: an unlanded change (a THREAD.md that differs from origin's) is never reset, only carried
land THREAD.md origin-thread; job --state "$S" --now "$(at 16)" >/dev/null
localcommit THREAD.md local-thread "r4d close-out"; h=$(head_of "$P4"); land a.txt r4d; n=$(nrefs)
has "$(job --state "$S" --now "$(at 20)")" "primary: diverged (ahead 1, behind 1): not carried (not landed: no GitHub origin)" "R4d: a change not on origin goes to land.sh, here with nowhere to land"
ok "$(head_of "$P4")|$(nrefs)|$(cat "$P4/THREAD.md")" "$h|$n|local-thread" "R4d: … the primary untouched, no backup ref"
ok "$(sv "$S" "$P4" kind)|$(rep head)|$(rep result)|$(rep at)" "diverged|$h|not landed: no GitHub origin|$(at 20)" "R4d: … its spell recording the carry's result"
job --state "$S" --now "$(at 25)" >/dev/null
ok "$(rep at)" "$(at 20)" "R4d: … within the hour land.sh is not asked again"
job --state "$S" --now "$(at 85)" >/dev/null
ok "$(rep at)" "$(at 85)" "R4d: … after it, it is"
# R4e: a repair blocked a day is recorded stuck (ADR 0078 d4), named by the stuck read. A checkout copy with a land.sh of
# its own still runs the primary's: the decoy's result would replace the one the stuck read names below.
printf 'echo "stuck: the copy'"'"'s own land.sh ran"; exit 1\n' > "$RUNC/land.sh"
run --state "$S" --now "$(at 1500)" >/dev/null
rm -f "$RUNC/land.sh"
ok "$(sv "$S" "$P4" kind)" stuck "R4e: a repair still blocked a day on is recorded stuck"
has "$(sline --state "$S" --now "$(at 1500)")" "Primary refresh: primary: diverged (ahead 1, behind 1): not carried (not landed: no GitHub origin) (stuck since $(at 20 | cut -c1-16)" "R4e: … named by the stuck read"
# R4f: the close-out commit goes to one landing PR, the primary untouched; a second pass opens no second one
g -C "$P4" remote set-url origin git@github.com:o/origin.git; : > "$LOG_GH"
out=$(job --state "$S" --now "$(at 1600)")
has "$out" "primary: diverged (ahead 1, behind 1): carried: queued https://" "R4f: a close-out commit is carried to a queued landing PR"
ok "$(head_of "$P4")" "$h" "R4f: … the primary untouched"
cb=$(git --git-dir "$tmp/origin.git" for-each-ref --format='%(refname:short)' refs/heads/close/ | head -1)
has "$cb" "close/" "R4f: … its commit pushed to a close/ branch"
ok "$(git --git-dir "$tmp/origin.git" rev-parse "refs/heads/$cb")" "$h" "R4f: … holding the primary's head"
ok "$(grep -c 'POST repos/o/origin/pulls' "$LOG_GH")" 1 "R4f: … one PR opened"
ok "$(rep result | cut -d' ' -f1)|$(rep head)" "queued|$h" "R4f: … recorded on the spell"
g1=$(grep -vc '^search prs' "$LOG_GH")
has "$(job --state "$S" --now "$(at 1700)")" "carried: queued https://" "R4f: a later pass on the same head still reads carried"
ok "$(grep -vc '^search prs' "$LOG_GH")" "$g1" "R4f: … with no gh call but the landing carrier's searches (the PR's upkeep is the carrier's)"
# R4g: the PR merges: the primary is then only behind, so it fast-forwards and the spell ends
g -C "$tmp/seed" fetch -q origin "+refs/heads/$cb:refs/remotes/origin/$cb"; g -C "$tmp/seed" merge -q --no-edit "origin/$cb"; g -C "$tmp/seed" push -q origin master 2>/dev/null
has "$(job --state "$S" --now "$(at 1800)")" "primary: moved" "R4g: the landing merged: a plain fast-forward"
ok "$(head_of "$P4")|$(skeys "$S")" "$(tip)|repaired:$P4" "R4g: … at origin's tip, the spell ended"
# R4h: a local commit that is no close-out stays put: recorded, never carried, never reset
localcommit r4h.txt code "code change"; h=$(head_of "$P4"); land a.txt r4h; n=$(nrefs); g1=$(grep -c 'POST repos/o/origin/pulls' "$LOG_GH")
has "$(job --state "$S" --now "$(at 1810)")" "primary: diverged (ahead 1, behind 1): not carried (stuck: local commits not from a close-out: code change)" "R4h: a non-close-out local commit is left, and named"
ok "$(head_of "$P4")|$(nrefs)|$(grep -c 'POST repos/o/origin/pulls' "$LOG_GH")" "$h|$n|$g1" "R4h: … no reset, no PR"
g -C "$P4" reset -q --hard origin/master
# R4i: a hold leaves it, and a primary off its default branch is never touched
localcommit r4i.txt same; h=$(head_of "$P4"); land r4i.txt same; land a.txt r4i; n=$(nrefs); echo "[[h-rollout]] running on it" > "$HOLD_FILE"
has "$(job --state "$S" --now "$(at 1900)")" "primary: diverged (ahead 1, behind 2): repair held: [[h-rollout]] running on it" "R4i: a hold leaves a diverged primary as it is"
ok "$(head_of "$P4")|$(nrefs)" "$h|$n" "R4i: … no reset and no backup ref"
rm -f "$HOLD_FILE"; g -C "$P4" reset -q --hard origin/master
g -C "$P4" checkout -q -b r4side; localcommit r4s.txt x; h=$(head_of "$P4"); land a.txt r4side; n=$(nrefs)
has "$(job --state "$S" --now "$(at 1950)")" "primary: diverged (ahead 1, behind 1): repair waits (on r4side, not master)" "R4i: a primary on another branch is left"
ok "$(head_of "$P4")|$(nrefs)" "$h|$n" "R4i: … untouched"
g -C "$P4" checkout -q master; g -C "$P4" branch -q -D r4side; g -C "$P4" reset -q --hard origin/master; g -C "$P4" remote set-url origin "$tmp/origin.git"; g -C "$P4" fetch -q origin
# R4j: a commit made during the hold (land.sh's, a Codex Leg's: primary-commit-guard.py's Accepted misses) is not on the
# verdict the pass read before the hold, so the reset waits and the next pass reads it again
localcommit r4j.txt same; h=$(head_of "$P4"); land r4j.txt same; land a.txt r4j; n=$(nrefs)
printf '%s\n' "cd '$P4' && echo during > r4j-during.txt && git add r4j-during.txt && git -c user.name=t -c user.email=t@t commit -qm during" > "$HOLD_HOOK"
out=$(job --state "$S" --now "$(at 2000)"); rm -f "$HOLD_HOOK"
has "$out" "primary: diverged (ahead 1, behind 2): repair waits (HEAD moved during the pass)" "R4j: a commit made during the hold stops the reset"
ok "$(git -C "$P4" rev-parse HEAD^)|$(git -C "$P4" log -1 --format=%s)|$(nrefs)|$(cat "$P4/r4j-during.txt")|$(git -C "$P4" status --porcelain)|$(sv "$S" "$P4" kind)" "$h|during|$n|during||diverged" \
  "R4j: … HEAD, the working tree and the backup refs as that commit left them, kind diverged"
has "$(job --state "$S" --now "$(at 2005)")" "primary: diverged (ahead 2, behind 2): not carried" "R4j: … and the next pass re-reads the content: the new commit is not on origin, so no reset"
g -C "$P4" reset -q --hard origin/master
# R4k: a reset --keep git refuses after the backup ref is written (an index.lock taken during the hold) removes the ref
localcommit r4k.txt same; h=$(head_of "$P4"); land r4k.txt same; land a.txt r4k; n=$(nrefs)
printf '%s\n' ": > '$P4/.git/index.lock'" > "$HOLD_HOOK"
out=$(job --state "$S" --now "$(at 2100)"); rm -f "$HOLD_HOOK" "$P4/.git/index.lock"
has "$out" "primary: diverged (ahead 1, behind 2): repair refused: git reset --keep: " "R4k: an index.lock taken during the hold refuses the reset, in git's words"
ok "$(head_of "$P4")|$(nrefs)" "$h|$n" "R4k: … HEAD as it was, the backup ref removed again"
has "$(job --state "$S" --now "$(at 2110)")" "primary: repaired:" "R4k: cleared, the next pass repairs it"

# ---- R7: never a linked worktree or a Rollout clone -----------------------------------------------------------------
g -C "$tmp/primary" worktree add -q --detach "$tmp/wt" 2>/dev/null
has "$(run --primary "$tmp/wt" --state "$tmp/s-r7.json")" "not a primary checkout: a linked worktree" "R7: a linked worktree is no primary"
g clone -q "$tmp/origin.git" "$tmp/primary-rollout" 2>/dev/null
has "$(run --primary "$tmp/primary-rollout" --state "$tmp/s-r7.json")" "not a primary checkout: a Rollout clone" "R7: a Rollout clone is no primary"
has "$(run --primary "$tmp/primary/skills" --state "$tmp/s-r7.json")" "not its own toplevel" "R7: a folder inside a checkout is no primary"
g -C "$tmp/primary" worktree remove --force "$tmp/wt"

# ---- P0-P2: the spell's since, kindSince and outcome ------------------------------------------------------------------------
# P0: a fresh spell that changes kind keeps its since; its kindSince and outcome are the new kind's
S="$tmp/s-p.json"
land p0.txt p0; echo "[[x-rollout]] running on it" > "$HOLD_FILE"
has "$(job --state "$S" --now "$(at 0)")" "primary: held:" "P0: held at T0"
rm -f "$HOLD_FILE"; land p.txt "origin p"; echo mine > "$tmp/primary/p.txt"
has "$(job --state "$S" --now "$(at 120)")" "primary: refused: local changes overlap origin/master (p.txt)" "P0: … refused at T0+2h"
ok "$(sv "$S" "$tmp/primary" since)|$(sv "$S" "$tmp/primary" kind)|$(sv "$S" "$tmp/primary" kindSince)|$(sv "$S" "$tmp/primary" outcome)" \
  "$(at 0)|refused|$(at 120)|refused: local changes overlap origin/master (p.txt)" "P0: … since kept at T0, kindSince the refusal's, outcome the latest"
out=$(job --state "$S" --now "$(at 180)")
lacks "$out" "notif" "P0: … and at T0+3h nothing notifies"
ok "$(sv "$S" "$tmp/primary" kindSince)" "$(at 120)" "P0: … a pass of the same kind keeps kindSince"
ok "$(sv "$S" "$tmp/primary" notifiedKinds)" None "P0: … and a spell holds no notifiedKinds"
rm -f "$tmp/primary/p.txt"; job --state "$S" >/dev/null
# P1: held for a day, named by the stuck read; refused once the hold clears, named as refused at once (the spell is old)
S="$tmp/s-p1.json"
land p1a p1a; echo "[[x-rollout]] running on it" > "$HOLD_FILE"
job --state "$S" --now "$(at 0)" >/dev/null
lacks "$(job --state "$S" --now "$(at 1440)")" "notif" "P1: held from T0: at T0+24h no pass notifies"
has "$(sline --state "$S" --now "$(at 1440)")" "Primary refresh: primary: held: [[x-rollout]] running on it (stuck since $(at 0 | cut -c1-16)" "P1: … and the stuck read names it"
rm -f "$HOLD_FILE"; land p1.txt "origin p1"; echo mine > "$tmp/primary/p1.txt"
has "$(job --state "$S" --now "$(at 1800)")" "primary: refused: local changes overlap origin/master (p1.txt)" "P1: the hold clears at T0+30h, and the overlap reads refused"
has "$(sline --state "$S" --now "$(at 1800)")" "Primary refresh: primary: refused: local changes overlap origin/master (p1.txt) (stuck since $(at 0 | cut -c1-16)" \
  "P1: … the stuck read names the refusal at once, dated from the spell's start"
# P2: back to held, then busy: each pass's outcome is the latest; since never moves
echo "[[x-rollout]] running on it" > "$HOLD_FILE"
has "$(job --state "$S" --now "$(at 1920)")" "primary: held:" "P2: back to held at T0+32h"
rm -f "$HOLD_FILE"; touch "$tmp/primary/.git/index.lock"
has "$(job --state "$S" --now "$(at 2100)")" "primary: busy: index.lock present" "P2: busy at T0+35h"
ok "$(sv "$S" "$tmp/primary" since)|$(sv "$S" "$tmp/primary" kind)|$(sv "$S" "$tmp/primary" kindSince)|$(sv "$S" "$tmp/primary" outcome)" \
  "$(at 0)|busy|$(at 2100)|busy: index.lock present" "P2: … since still T0, the kind, kindSince and outcome the busy pass's"
rm -f "$tmp/primary/.git/index.lock" "$tmp/primary/p1.txt"
has "$(job --state "$S")" "primary: moved" "P2: cleared, the primary moves"
ok "$(skeys "$S")" "" "P2: … and the spell ends"

# ---- U1: an entry in the shape before p37-7, and one an earlier copy notified -------------------------------------------------
S="$tmp/s-u1.json"
printf '{"v": 1, "stuck": {"%s": {"since": "%s", "notified": "%s"}}}\n' "$tmp/primary" "$(at 0)" "$(at 1440)" > "$S"
has "$(sline --state "$S" --now "$(at 1450)")" "Primary refresh: primary: stuck (kind not yet read) (stuck since $(at 0 | cut -c1-16); git -C $tmp/primary status)" \
  "U1: an old entry with no kind is named at 24 h as stuck (kind not yet read)"
land u1a u1a; echo "[[x-rollout]] running on it" > "$HOLD_FILE"
lacks "$(job --state "$S" --now "$(at 1500)")" "notif" "U1: its held pass at T0+25h notifies nothing"
ok "$(sv "$S" "$tmp/primary" kind)|$(sv "$S" "$tmp/primary" kindSince)|$(sv "$S" "$tmp/primary" notified)|$(sv "$S" "$tmp/primary" since)|$(sv "$S" "$tmp/primary" notifiedKinds)" \
  "held|$(at 1500)|$(at 1440)|$(at 0)|None" "U1: … it takes that pass's kind, its since kept, its old notified kept exactly, no notifiedKinds written"
has "$(sline --state "$S" --now "$(at 1500)")" "Primary refresh: primary: held: [[x-rollout]] running on it (stuck since $(at 0 | cut -c1-16)" "U1: … and the stuck read names it by its kind now"
rm -f "$HOLD_FILE"; job --state "$S" >/dev/null
ok "$(skeys "$S")" "" "U1: a current pass ends it"

# ---- M1: the five-holder spell keeps every holder ---------------------------------------------------------------------------
mkdir -p "$tmp/m1"; g clone -q "$tmp/origin.git" "$tmp/m1/thread-skill" 2>/dev/null
land m1 m1; S="$tmp/s-m1.json"
hs=""; for d in 2026-10-29 2026-10-30 2026-10-31 2026-11-01 2026-11-02; do hs="$hs[[mac-data-mcp-rollout-$d]] "; done
echo "${hs}running on it" > "$HOLD_FILE"
job --primary "$tmp/m1/thread-skill" --state "$S" --now "$(at 0)" >/dev/null
job --primary "$tmp/m1/thread-skill" --state "$S" --now "$(at 1440)" >/dev/null
m=$(sline --state "$S" --now "$(at 1440)")
has "$m" "Primary refresh: thread-skill: held: [[mac-data-mcp-rollout-2026-10-29]]" "M1: a five-holder hold is named at 24 h, outcome first"
ok "$(printf '%s' "$m" | grep -o '\[\[mac-data-mcp-rollout-[0-9-]*\]\]' | grep -c .)" 5 "M1: … all five holders whole, with no cut"
has "$m" "running on it (stuck since $(at 0 | cut -c1-16); git -C $tmp/m1/thread-skill status)" "M1: … and its tail"
rm -f "$HOLD_FILE"

# ---- H1: a multi-line hold error is one line ----------------------------------------------------------------------------------
S="$tmp/s-h1.json"
printf 'echo "line one" >&2\necho "line two" >&2\nexit 3\n' > "$tmp/primary/skills/_shared/scripts/primary-hold.sh"
land h1 h1
has "$(job --state "$S" --now "$(at 0)")" "primary: held: the hold check exited 3: line one line two" "H1: two stderr lines and exit 3 read as one held: line"
ok "$(sline --state "$S" --now "$(at 1440)" | grep -c .)" 1 "H1: … and the stuck read's line is one line"
has "$(sline --state "$S" --now "$(at 1440)")" "primary: held: the hold check exited 3: line one line two (stuck since" "H1: … naming it"
g -C "$tmp/primary" checkout -q -- skills/_shared/scripts/primary-hold.sh; job --state "$S" >/dev/null

# ---- N5: a primary that has gone is still named --------------------------------------------------------------------------------
S="$tmp/s-n5.json"
mv "$tmp/primary" "$tmp/primary.away"
has "$(job --state "$S" --now "$(at 0)")" "primary: not a primary checkout: not a git checkout" "N5: a primary moved away reads not a primary checkout"
ok "$(sline --state "$S" --now "$(at 1439)")" None "N5: … not named before 24 h"
has "$(sline --state "$S" --now "$(at 1440)")" "Primary refresh: primary: not a primary checkout: not a git checkout (stuck since" "N5: … and named at 24 h"
mv "$tmp/primary.away" "$tmp/primary"; job --state "$S" >/dev/null

# ---- T1: the fast-forward is bounded, and its timeout is named at once ---------------------------------------------------------
printf '#!/bin/sh\necho $$ > "$HOOK_PID"\nexec sleep 60\n' > "$tmp/primary/.git/hooks/post-merge"; chmod +x "$tmp/primary/.git/hooks/post-merge"
S="$tmp/s-t1.json"; land t1 t1; rm -f "$HOOK_PID"
out=$(job --state "$S" --now "$(at 0)" --ff-timeout 2)
has "$out" "primary: timed out: git merge --ff-only ran past 2 s and was stopped: the working tree may be partly updated (git -C $tmp/primary status)" "T1: a hung merge is stopped at --ff-timeout"
lacks "$out" "notif" "T1: … and nothing is sent"
has "$(sline --state "$S" --now "$(at 0)")" "Primary refresh: primary: timed out: git merge --ff-only ran past 2 s" "T1: … the stuck read names a timed-out spell at once"
gone "$(cat "$HOOK_PID")" "T1: … the hook it ran is gone"
S="$tmp/s-t1b.json"; land t1b t1b; echo "[[x-rollout]] running on it" > "$HOLD_FILE"
job --state "$S" --now "$(at 0)" >/dev/null
rm -f "$HOLD_FILE" "$HOOK_PID"
has "$(job --state "$S" --now "$(at 5)" --ff-timeout 2)" "primary: timed out:" "T1: a spell held 5 minutes, then the hold clears and the merge hangs"
has "$(sline --state "$S" --now "$(at 5)")" "primary: timed out: git merge --ff-only ran past 2 s and was stopped: the working tree may be partly updated (git -C $tmp/primary status) (stuck since $(at 0 | cut -c1-16)" \
  "T1: … named at once, dated from the spell's start"
gone "$(cat "$HOOK_PID")" "T1: … the hook is gone"
job --state "$S" >/dev/null

# ---- T2: a TERM to a pass stops its live child -------------------------------------------------------------------------------
land t2 t2; rm -f "$HOOK_PID"
(cd "$tmp/out" && exec "${JOB[@]}" --state "$tmp/s-t2.json" > "$tmp/t2.out" 2>&1) & ppid=$!
i=0; while [ ! -s "$HOOK_PID" ] && [ $i -lt 300 ]; do sleep 0.1; i=$((i+1)); done
ok "$([ -s "$HOOK_PID" ] && echo started || echo 'not started in 30 s')" started "T2: the merge's post-merge hook started (the TERM lands mid-merge)"
t0=$SECONDS; kill -TERM "$ppid"; wait "$ppid"; rc=$?; dt=$((SECONDS - t0))
ok "$rc" 143 "T2: a TERM mid-merge: the pass exits 143"
ok "$([ "$dt" -le 7 ] && echo fast || echo "slow ${dt}s")" fast "T2: … within KILL_GRACE + 2 s"
gone "$(cat "$HOOK_PID")" "T2: … the hook it ran is gone"
has "$(cat "$tmp/t2.out")" "stopped by signal 15" "T2: … and says so"
rm -f "$tmp/primary/.git/hooks/post-merge"
has "$(job --state "$tmp/s-t2.json")" "primary: current" "T2: the next pass reads current"

# ---- K1: a corrupt state is one WARN, never a traceback, and rewritten valid ---------------------------------------------------
S="$tmp/s-k1.json"
for c in bytes list since5 sincex; do
  case $c in
    bytes) printf '\377\376{' > "$S" ;;
    list) echo '[]' > "$S" ;;
    since5) echo '{"v": 1, "stuck": {"x": {"since": 5}}}' > "$S" ;;
    sincex) echo '{"v": 1, "stuck": {"x": {"since": "x"}}}' > "$S" ;;
  esac
  out=$(job --state "$S")
  ok "$(printf '%s\n' "$out" | grep -c '^WARN: primary-refresh: state')|$(printf '%s\n' "$out" | grep -c Traceback)" "1|0" "K1 $c: one WARN, no traceback"
  has "$out" "primary: current" "K1 $c: … the pass completes"
  ok "$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d["v"], d["stuck"])' "$S")" "1 {}" "K1 $c: … and the state is rewritten valid"
done
# K1b: a stored self-update spell whose notifiedKinds is no list, on a pass whose fetch fails (so nothing touches it)
S="$tmp/s-k1b.json"
printf '{"v": 1, "stuck": {"self-update": {"since": "%s", "kind": "refused", "kindSince": "%s", "outcome": "x", "notifiedKinds": 5, "tip": "%s", "tipAt": "%s"}}}\n' \
  "$(at 0)" "$(at 0)" "$(tip)" "$(at 0)" > "$S"
g -C "$tmp/primary" remote set-url origin "$tmp/nowhere.git"
out=$(job --state "$S" --now "$(at 1500)")
lacks "$out" "Traceback" "K1b: a malformed notifiedKinds on a spell this pass never touched is no traceback"
lacks "$out" "WARN" "K1b: … and no WARN: an old notice field is never read"
ok "$(sv "$S" self-update notifiedKinds)|$(sv "$S" self-update since)" "5|$(at 0)" "K1b: … the entry kept as read"
has "$(sline --state "$S" --now "$(at 1500)")" "primary-refresh self-update: x (stuck since $(at 0 | cut -c1-16))" "K1b: … and the stuck read names it at 24 h"
g -C "$tmp/primary" remote set-url origin "$tmp/origin.git"
# K1c: old notice fields, malformed or not, are never a reason to rewrite: a pass that changes nothing leaves the file as it was
S="$tmp/s-k1c.json"
printf '{"v": 1, "stuck": {"%s": {"since": "%s", "kind": "held", "kindSince": "%s", "outcome": "x", "notifiedKinds": 5, "notified": "not a time", "notifyFailed": 7, "notifyWhy": "w"}}}\n' \
  "$tmp/gone" "$(at 0)" "$(at 0)" > "$S"
cp -p "$S" "$tmp/k1c.before"
has "$(job --state "$S")" "primary: current" "K1c: (a pass that reads current)"
ok "$(same "$tmp/k1c.before" "$S")" same "K1c: … leaves a file holding old notify fields byte for byte"

# ---- L1: the log rotates at 1 MiB, never under --dry-run ------------------------------------------------------------------------
L="$tmp/big.log"; head -c 1048577 /dev/zero | tr '\0' x > "$L"
job --log "$L" --dry-run >/dev/null
ok "$(wc -c < "$L" | tr -d ' ')|$([ -e "$L.1" ] && echo rotated)" "1048577|" "L1: a --dry-run pass never rotates"
(cd "$tmp/out" && "${JOB[@]}" --log "$L" >> "$L" 2>&1)
ok "$(wc -c < "$L.1" | tr -d ' ')" 1048577 "L1: a log over 1 MiB moves to .1"
has "$(cat "$L")" "primary-refresh $tmp/primary: current" "L1: … and the pass writing to it carries on in a fresh log"
mkdir -p "$tmp/nolog"; rmdir "$tmp/nolog"
lacks "$(job --log "$tmp/nolog/x.log")" "Traceback" "L1: a missing log directory skips rotation"

# ---- J1: a job older than the copy is recorded, and named at 24 h -----------------------------------------------------------------
S="$tmp/s-j1.json"
has "$(job0 --state "$S" --now "$(at 0)")" "primary: job: the launchd job predates this copy (job shape 0, wants 1): re-run primary-refresh.py install and the launchctl line it prints" \
  "J1: the installed copy run without --job-shape logs the job line"
lacks "$(job0 --state "$S" --now "$(at 60)")" "job: the launchd job" "J1: … on its first pass only"
ok "$(sline --state "$S" --now "$(at 60)")" None "J1: … and the stuck read names nothing inside 24 h"
out=$(job0 --state "$S" --now "$(at 1440)")
lacks "$out" "job: the launchd job" "J1: no pass logs it again, a day on"
lacks "$out" "notif" "J1: … and nothing is sent"
ok "$(sline --state "$S" --now "$(at 1440)")" \
  "Primary refresh: primary-refresh job: the launchd job predates this copy (job shape 0, wants 1): re-run primary-refresh.py install and the launchctl line it prints (stuck since $(at 0 | cut -c1-16))" \
  "J1: the stuck read names the job at 24 h, with no git tail"
has "$(job --state "$S" --now "$(at 1500)")" "primary: job: current" "J1: a pass with the plist's argv clears it"
ok "$(skeys "$S")" "" "J1: … the spell gone"
has "$(job0 --state "$tmp/s-j1b.json" --dry-run)" "job: the launchd job predates" "J1: --dry-run only prints"
ok "$([ -e "$tmp/s-j1b.json" ] && echo written)" "" "J1: … and writes no state"
lacks "$(run --state "$tmp/s-j1c.json")" "job:" "J1: the checkout copy (no marker) never checks the job"

# ---- ST1-ST7: the stuck read (status's Primary refresh line): read-only, point in time --------------------------------------------
mkdir -p "$tmp/st"; S="$tmp/st/s-st.json"; rm -f "$S"
out=$(stk --state "$S"); rc=$?
ok "$rc|$(printf '%s' "$out" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["stuck"], d["line"])')" "0|[] None" "ST1: an absent file reads no spell and a null line, exit 0"
ok "$([ -e "$S" ] && echo written)" "" "ST1: … and writes none"
seed() {  # seed <file> <key> <since> <kind> <outcome>: one entry
  python3 - "$@" <<'PY'
import json, sys
p, key, since, kind, outcome = sys.argv[1:]
try:
    d = json.load(open(p))
except (OSError, ValueError):
    d = {"v": 1, "stuck": {}}
d["stuck"][key] = {"since": since, "kind": kind, "kindSince": since, "outcome": outcome}
json.dump(d, open(p, "w"))
PY
}
seed "$S" "$tmp/primary" "$(at 0)" held "held: [[q-rollout]] running on it"
ok "$(sline --state "$S" --now "$(at 1380)")" None "ST2: a spell 23 h old is not named"
ok "$(sline --state "$S" --now "$(at 1500)")" "Primary refresh: primary: held: [[q-rollout]] running on it (stuck since $(at 0 | cut -c1-16); git -C $tmp/primary status)" \
  "ST2: … at 25 h it is, with its git tail"
S3="$tmp/s-st3.json"; rm -f "$S3"
seed "$S3" "$tmp/agents" "$(at 0)" timed-out "timed out: git merge --ff-only ran past 600 s and was stopped"
has "$(sline --state "$S3" --now "$(at 1)")" "Primary refresh: agents: timed out:" "ST3: a timed-out spell 1 minute old is named at once"
ok "$(sline --state "$S3" --now "$(at -60)")" None "ST3: … a since in the future is not due, timed-out or not"
# order and names: oldest first; self-update and job named as the copy's, no git tail; any other key as itself
seed "$S" self-update "$(at -600)" refused "origin's bundle at abc failed its smoke run (x): the installed copy is kept"
seed "$S" job "$(at -300)" stale-job "the launchd job predates this copy"
seed "$S" junk "$(at -100)" held "h"
ok "$(sline --state "$S" --now "$(at 1500)")" \
  "Primary refresh: primary-refresh self-update: origin's bundle at abc failed its smoke run (x): the installed copy is kept (stuck since $(at -600 | cut -c1-16)) · primary-refresh job: the launchd job predates this copy (stuck since $(at -300 | cut -c1-16)) · junk: h (stuck since $(at -100 | cut -c1-16)) · primary: held: [[q-rollout]] running on it (stuck since $(at 0 | cut -c1-16); git -C $tmp/primary status)" \
  "ST3: spells oldest first, joined with ' · '; the copy's own named as such with no git tail; a junk key named as itself"
ok "$(stk --state "$S" --now "$(at 1500)" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(sorted(d), [s["key"] for s in d["stuck"]], sorted(d["stuck"][0]))')" \
  "['line', 'state', 'stuck', 'waits'] ['self-update', 'job', 'junk', '$tmp/primary'] ['key', 'kind', 'name', 'outcome', 'since']" \
  "ST7: the JSON's keys are exactly state, stuck, waits and line, each spell {key, name, kind, since, outcome}"
S4="$tmp/s-st4.json"; printf '{not json' > "$S4"
out=$(stk --state "$S4" --now "$(at 1500)"); rc=$?
ok "$rc|$(printf '%s\n' "$out" | grep -c '^WARN: ')|$(printf '%s\n' "$out" | grep -c Traceback)" "0|1|0" "ST4: a corrupt file is one WARN, no traceback, exit 0"
has "$out" '"line": null' "ST4: … and a null line"
ok "$(cat "$S4")" "{not json" "ST4: … the file left as it was"
out=$(stk --state "$S" --now yesterday); rc=$?
ok "$rc" 2 "ST5: a bad --now exits 2"
has "$out" "ERROR: primary-refresh stuck: usage: --now 'yesterday' is not an ISO timestamp" "ST5: … with a usage ERROR"
out=$(run --ntfy-server x --state "$tmp/s-st5.json"); rc=$?
ok "$rc" 2 "ST5: run --ntfy-server is no longer an option (exit 2)"
cp -p "$S" "$tmp/st6.before"; ls -a "$(dirname "$S")" > "$tmp/st6.ls.before"
stk --state "$S" --now "$(at 1500)" >/dev/null
ok "$(same "$tmp/st6.before" "$S")" same "ST6: stuck leaves the state file byte for byte"
ls -a "$(dirname "$S")" > "$tmp/st6.ls.after"
ok "$(same "$tmp/st6.ls.before" "$tmp/st6.ls.after")" same "ST6: … and no temp file beside it"
S7="$tmp/s-st7.json"; rm -f "$S7"
old=$(python3 -c 'import datetime as d; print((d.datetime.now().astimezone() - d.timedelta(days=30)).isoformat(timespec="seconds"))')
seed "$S7" "$tmp/agents" "$old" diverged "diverged (ahead 1, behind 9): never integrated here"
touch -t "$(python3 -c 'import datetime as d; print((d.datetime.now() - d.timedelta(days=30)).strftime("%Y%m%d%H%M"))')" "$S7"
has "$(sline --state "$S7")" "Primary refresh: agents: diverged (ahead 1, behind 9): never integrated here (stuck since ${old:0:16}" \
  "ST7: a 30-day-old spell in a file last written 30 days ago is still named: no window, no freshness check"
grep -q "no freshness check" "$pr"; ok "$?" 0 "ST7: the docstring says the read has no freshness check"

# ---- F1 / B1 / D1: the fetch -----------------------------------------------------------------------------------------------------
git -C "$tmp/primary" update-ref refs/remotes/origin/feat HEAD; g -C "$tmp/seed" push -q origin HEAD:refs/heads/feat/x 2>/dev/null
land f1 f1
out=$(job)
lacks "$out" "fetch failed" "F1: a stale origin/feat against origin's feat/x is no fetch failure (one branch fetched)"
has "$out" "primary: moved" "F1: … the primary moves"
git -C "$tmp/primary" update-ref -d refs/remotes/origin/feat; g -C "$tmp/seed" push -q origin :refs/heads/feat/x 2>/dev/null
g -C "$tmp/primary" remote set-url origin git@github.com:o/origin.git; land b1 b1; : > "$LOG_SSH"
has "$(job)" "primary: moved" "B1: an ssh origin fetches"
has "$(cat "$LOG_SSH")" "-o BatchMode=yes" "B1: … with -o BatchMode=yes, the operator having set no ssh command"
git -C "$tmp/primary" config core.sshCommand "$tmp/sshbin/ssh"; land b1b b1b; : > "$LOG_SSH"
has "$(job)" "primary: moved" "B1: with the primary's core.sshCommand set it fetches"
ok "$(grep -c . "$LOG_SSH")|$(grep -c BatchMode "$LOG_SSH")" "1|0" "B1: … through it, never BatchMode"
git -C "$tmp/primary" config --unset core.sshCommand; g -C "$tmp/primary" remote set-url origin "$tmp/origin.git"
git -C "$tmp/primary" remote set-head origin -d; land d1 d1
out=$(job)
has "$out" "primary: moved" "D1: origin/HEAD deleted: master is read locally, and the pass moves"
git -C "$tmp/primary" update-ref -d refs/remotes/origin/master; g -C "$tmp/primary" remote set-url origin "$tmp/nowhere.git"
out=$(job)
has "$out" "primary: fetch failed: cannot resolve origin's default branch" "D1: no default branch to read, origin unreachable: fetch failed"
lacks "$out" "busy" "D1: … never busy"
g -C "$tmp/primary" remote set-url origin "$tmp/origin.git"; git -C "$tmp/primary" fetch -q origin; git -C "$tmp/primary" remote set-head origin master
has "$(job)" "primary: current" "D1: (restored)"

# ---- O1 / O2: the overlap -----------------------------------------------------------------------------------------------------------
printf 'x\n' > "$tmp/seed/my file.txt"; printf 'x\n' > "$tmp/seed/café.txt"; commit "o1"
echo mine > "$tmp/primary/my file.txt"; echo mine > "$tmp/primary/café.txt"; rm -f "$tmp/primary/.git/ORIG_HEAD"
has "$(job)" "primary: refused: local changes overlap origin/master (café.txt, my file.txt)" "O1: a space and a non-ASCII name, named unquoted"
job >/dev/null
ok "$([ -e "$tmp/primary/.git/ORIG_HEAD" ] && echo written)" "" "O1: … and after two passes ORIG_HEAD was never written"
echo "[[x-rollout]] running on it" > "$HOLD_FILE"
has "$(job)" "primary: held: [[x-rollout]] running on it" "O2: held and an overlap reads held: the hold is read first"
rm -f "$HOLD_FILE" "$tmp/primary/my file.txt" "$tmp/primary/café.txt"
has "$(job)" "primary: moved" "O1: (cleared)"

# ---- X1: the helper's contract: anything it does not promise is broken, never current or moved -----------------------------------
B="$tmp/bin/$LCR"; export REAL_LC="$tmp/primary/$LCR" CHECK_MARK="$tmp/check.mark"
stub() {
  cat > "$B" <<'EOF'
#!/usr/bin/env bash
case "$1:${STUB:-}" in
  check:hello) : > "$CHECK_MARK"; echo hello; exit 0 ;;
  check:exit1) : > "$CHECK_MARK"; exit 1 ;;
  ff:lie) echo "moved $(git -C "$2" rev-parse HEAD) $(git -C "$2" rev-parse "refs/remotes/origin/$3")"; exit 0 ;;
  fetch:fail) echo "fatal: x" >&2; exit 1 ;;
  check:*) : > "$CHECK_MARK" ;;
esac
exec bash "$REAL_LC" "$@"
EOF
  chmod 0755 "$B"
}
S="$tmp/s-x1.json"
for c in hello exit1 lie fail; do
  land "x1-$c" "$c"; stub; rm -f "$CHECK_MARK"; before=$(head_of "$tmp/primary")
  out=$(STUB=$c job --state "$S")
  case $c in
    hello) has "$out" "primary: broken: live-checkout.sh check: unrecognised output \"hello\"" "X1 (a): a check that prints hello reads broken" ;;
    exit1) has "$out" "primary: broken: live-checkout.sh check: exit 1" "X1 (b): a check that exits 1 with no output reads broken" ;;
    lie) has "$out" "primary: broken: live-checkout.sh ff: said moved to $(tip | cut -c1-12), HEAD is ${before:0:12}" "X1 (c): an ff that says moved without moving reads broken" ;;
    fail) has "$out" "primary: fetch failed: fatal: x" "X1 (d): a fetch that exits 1 reads fetch failed"
          ok "$([ -e "$CHECK_MARK" ] && echo ran)" "" "X1 (d): … and nothing after it runs on the stale refs" ;;
  esac
  ok "$(head_of "$tmp/primary")" "$before" "X1 $c: HEAD unmoved"
  lacks "$out" "primary: current" "X1 $c: … no line reads current"
  lacks "$out" "primary: moved" "X1 $c: … nor moved"
  case $c in fail) want=fetch-failed ;; *) want=broken ;; esac
  ok "$(sv "$S" "$tmp/primary" kind)" "$want" "X1 $c: … the spell's kind is $want"
  if [ "$c" = fail ]; then
    lacks "$out" "self-update" "X1 (d): no fetch, no self-update"
    cp -p "$root/$LCR" "$B"
  else
    has "$out" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12) (installed $LCR)" "X1 $c: … and the same pass's self-update restores the real helper"
  fi
  ok "$(same "$root/$LCR" "$B")|$(mode_of "$B")" "same|0755" "X1 $c: … the helper is the real one again"
done
has "$(job --state "$S")" "primary: moved" "X1: (healed, the primary moves)"

# ---- S1-S5: the installed copy updates itself through its smoke run -------------------------------------------------------------------
newer() { echo "$1" >> "$tmp/seed/$SELF"; commit "$1"; }
newer "# a newer refresh"
out=$(job)
has "$out" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12) (installed primary-refresh.py)" "S1: origin's committed script is staged, smoked and installed"
ok "$(tail -1 "$tmp/bin/primary-refresh.py")" "# a newer refresh" "S1: … with its content"
ok "$(ls -a "$tmp/bin" | grep -c '^\.stage-')" 0 "S1: … and no stage is left behind"
newer "# moved by another route"
g -C "$tmp/primary" fetch -q origin && g -C "$tmp/primary" merge -q --ff-only origin/master
out=$(job)
has "$out" "primary: current" "S2: a primary another route moved reads current"
ok "$(tail -1 "$tmp/bin/primary-refresh.py")" "# moved by another route" "S2: … and the copy still catches up"
echo "# half-written, uncommitted" >> "$tmp/primary/$SELF"
job >/dev/null
ok "$(tail -1 "$tmp/bin/primary-refresh.py")" "# moved by another route" "S3: an uncommitted edit in the primary never reaches the copy"
g -C "$tmp/primary" checkout -q -- "$SELF"
newer "def broken(:"
out=$(job)
has "$out" "does not compile" "S3: a committed script that does not compile is refused"
ok "$(tail -1 "$tmp/bin/primary-refresh.py")" "# moved by another route" "S3: … and the copy is kept"
g -C "$tmp/seed" revert --no-edit HEAD >/dev/null 2>&1; g -C "$tmp/seed" push -q origin master 2>/dev/null
out=$(job)
lacks "$out" "self-update" "S3: a revert back to the script the copy runs is current: no line"
ok "$(skeys "$XDG_STATE_HOME/thread/primary-refresh.json")" "" "S3: … and the refusal's spell is cleared"
# S4: fetch first: a primary whose origin ref is stale and whose fetch fails never self-updates from the stale ref
old=$(git -C "$tmp/seed" rev-parse HEAD~4)
g -C "$tmp/primary" reset -q --hard "$old"; git -C "$tmp/primary" update-ref refs/remotes/origin/master "$old"
g -C "$tmp/primary" remote set-url origin "$tmp/nowhere.git"; before=$(shasum < "$tmp/bin/primary-refresh.py")
out=$(job)
has "$out" "primary: fetch failed:" "S4: an unreachable origin reads fetch failed"
lacks "$out" "self-update" "S4: … with no self-update line"
ok "$(shasum < "$tmp/bin/primary-refresh.py")" "$before" "S4: … and the copy is unchanged"
g -C "$tmp/primary" remote set-url origin "$tmp/origin.git"
out=$(job)
has "$out" "primary: moved" "S4: once origin answers the pass fetches its real tip and moves"
lacks "$out" "self-update" "S4: … whose bundle is the copy's: no smoke, no line"
ok "$(shasum < "$tmp/bin/primary-refresh.py")" "$before" "S4: … and the copy is unchanged"
# S5: only the copy install placed rewrites itself
mkdir -p "$tmp/cache/9.9.9"; cp "$pr" "$tmp/cache/9.9.9/primary-refresh.py"
(cd "$tmp/out" && python3 "$tmp/cache/9.9.9/primary-refresh.py" run --primary "$tmp/primary" --state "$tmp/s-s5.json" >/dev/null 2>&1)
ok "$(same "$pr" "$tmp/cache/9.9.9/primary-refresh.py")" same "S5: a copy outside git with no install marker (a version cache) is never rewritten"
g init -q "$tmp/devtree"; mkdir -p "$tmp/devtree/s"; cp "$pr" "$tmp/devtree/s/primary-refresh.py"
(cd "$tmp/out" && python3 "$tmp/devtree/s/primary-refresh.py" run --primary "$tmp/primary" --state "$tmp/s-s5.json" >/dev/null 2>&1)
ok "$(same "$pr" "$tmp/devtree/s/primary-refresh.py")" same "S5: nor is a copy inside a git work tree (a checkout's own script)"
real; commit "real again"; job >/dev/null
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "S5: (the copy is this tree's script again)"

# ---- S6a-S6d: a candidate that fails its smoke run is refused once per tip, and reported at 24 h ---------------------------------------
S="$tmp/s-s6.json"; export SMOKE_MARK="$tmp/smoke.mark"; : > "$SMOKE_MARK"
edit "$SELF" 'def main(argv=None):' 'if "bundle" not in sys.argv:
    if os.environ.get("SMOKE_MARK"):
        open(os.environ["SMOKE_MARK"], "a").write("x\n")
    raise RuntimeError("s6a: broken at run time")


def main(argv=None):'
commit s6a; t6a=$(tip | cut -c1-12)
out=$(job --state "$S" --now "$(at 0)")
has "$out" "self-update: origin's bundle at $t6a failed its smoke run (exit 1: RuntimeError: s6a: broken at run time): the installed copy is kept" "S6a: a candidate that raises at run time is refused by its smoke run"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")|$(grep -c . "$SMOKE_MARK")" "same|1" "S6a: … the copy unchanged, the candidate run once"
ok "$(sv "$S" self-update kind)|$(sv "$S" self-update tip | cut -c1-12)" "refused|$t6a" "S6a: … the self-update spell records the refused tip"
lacks "$(job --state "$S" --now "$(at 60)")" "self-update" "S6a: a second pass on the same tip prints no self-update line"
ok "$(grep -c . "$SMOKE_MARK")" 1 "S6a: … and smokes nothing"
real; edit "$SELF" '    me = Path(__file__).resolve()
    t12 = tip[:12]
    rc, src, _ = git(' '    raise RuntimeError("s6b")
    me = Path(__file__).resolve()
    t12 = tip[:12]
    rc, src, _ = git('
commit s6b; t6b=$(tip | cut -c1-12)
has "$(job --state "$S" --now "$(at 120)")" "self-update: origin's bundle at $t6b failed its smoke run (no self-update: current line)" "S6b: a candidate whose self_update raises is refused"
real; edit "$SELF" '    if frc != 0:' '    if frc == 0:'
commit s6c; t6c=$(tip | cut -c1-12)
out=$(job --state "$S" --now "$(at 180)")
has "$out" "self-update: origin's bundle at $t6c failed its smoke run (fetch failed: exit 0)" "S6c: a candidate whose fetch parse is broken is refused, though the parent's fetch passed"
has "$out" "primary: moved" "S6c: … (the parent's own pass moved)"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "S6c: … the copy unchanged"
job --state "$S" --now "$(at 1380)" >/dev/null
ok "$(sline --state "$S" --now "$(at 1380)")" None "S6d: a refusal standing since+23h is not named"
lacks "$(job --state "$S" --now "$(at 1440)")" "notif" "S6d: … at since+24h no pass notifies"
ok "$(sline --state "$S" --now "$(at 1440)")" "Primary refresh: primary-refresh self-update: origin's bundle at $t6c failed its smoke run (fetch failed: exit 0): the installed copy is kept (stuck since $(at 0 | cut -c1-16))" \
  "S6d: … and the stuck read names the bundle and the spell's start"
real; edit "$SELF" '    if frc != 0:' '    if frc == 0:'; echo "# s6d, a second refused tip" >> "$tmp/seed/$SELF"; commit s6d
has "$(job --state "$S" --now "$(at 1500)")" "failed its smoke run" "S6d: a second refused tip in the spell is refused"
ok "$(sv "$S" self-update since)" "$(at 0)" "S6d: … and the spell keeps its since"
real; echo "# s6d fixed" >> "$tmp/seed/$SELF"; commit "s6d fixed"
has "$(job --state "$S" --now "$(at 1680)")" "self-update: the installed bundle now matches" "S6d: a fixed bundle installs"
ok "$(sv "$S" self-update kind)" None "S6d: … and the self-update entry is removed"
unset SMOKE_MARK
real; commit "real again"; job >/dev/null

# ---- S6e / S6f: the smoke fetches for real, through the candidate's own helper ------------------------------------------------------------
S="$tmp/s-s6e.json"
edit "$LCR" '"+refs/heads/${2:-}:refs/remotes/origin/${2:-}"' '"+refs/heads/nope-${2:-}:refs/remotes/origin/${2:-}"'
commit s6e; t6e=$(tip | cut -c1-12)
out=$(job --state "$S")
has "$out" "self-update: origin's bundle at $t6e failed its smoke run (fetch failed: fatal: couldn't find remote ref refs/heads/nope-master)" "S6e: a staged helper whose fetch fails refuses the candidate"
has "$out" "primary: moved" "S6e: … while the parent, on the installed helper, moves"
ok "$(same "$root/$LCR" "$B")" same "S6e: … and the installed helper is kept"
real; commit "real again"; job --state "$S" >/dev/null
cat > "$tmp/countbin/ssh" <<EOF
#!/usr/bin/env bash
n=\$(( \$(cat "\$SSH_COUNT" 2>/dev/null || echo 0) + 1 )); echo \$n > "\$SSH_COUNT"
[ "\$n" -le "\${SSH_OK:-1}" ] || { echo "count-ssh: connection \$n refused" >&2; exit 255; }
exec "$tmp/sshbin/ssh" "\$@"
EOF
chmod +x "$tmp/countbin/ssh"; export SSH_COUNT="$tmp/ssh.count"
g -C "$tmp/primary" remote set-url origin git@github.com:o/origin.git
S="$tmp/s-s6f.json"; echo "# s6f" >> "$tmp/seed/$SELF"; commit s6f; t6f=$(tip | cut -c1-12)
rm -f "$SSH_COUNT"; out=$(PATH="$tmp/countbin:$PATH" SSH_OK=1 job --state "$S" --now "$(at 0)")
has "$out" "primary: moved" "S6f: origin over ssh: the parent's fetch passes"
has "$out" "self-update: origin's bundle at $t6f failed its smoke run (fetch failed: " "S6f: … the smoke's own fetch fails, so the candidate is refused"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")|$(sv "$S" self-update kind)" "same|refused" "S6f: … the copy unchanged, the spell refused"
rm -f "$SSH_COUNT"; out=$(PATH="$tmp/countbin:$PATH" SSH_OK=1 job --state "$S" --now "$(at 60)")
lacks "$out" "self-update" "S6f: the next pass on the same tip smokes nothing"
ok "$(cat "$SSH_COUNT")" 1 "S6f: … its one connection the parent's fetch"
rm -f "$SSH_COUNT"; out=$(PATH="$tmp/countbin:$PATH" SSH_OK=2 job --state "$S" --now "$(at 1440)")
has "$out" "self-update: the installed bundle now matches origin/master at $t6f" "S6f: at tipAt+24h, origin answering, it smokes again and installs"
ok "$(sv "$S" self-update kind)" None "S6f: … and the spell is cleared"
g -C "$tmp/primary" remote set-url origin "$tmp/origin.git"
real; commit "real again"; job >/dev/null

# ---- S6g / S6h: the smoke runs the job's own argv --------------------------------------------------------------------------------------
S="$tmp/s-s6g.json"
edit "$SELF" '    r.add_argument("--job-shape", type=int, default=0, help="the shape install wrote into the job (absent: 0)")
' ''
commit s6g; t6g=$(tip | cut -c1-12)
out=$(job --state "$S")
has "$out" "self-update: origin's bundle at $t6g failed its smoke run (exit 2: primary-refresh.py: error: unrecognized arguments: --job-shape 1)" \
  "S6g: a candidate whose parser drops --job-shape, which the plist passes, is refused"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "S6g: … the copy unchanged"
real; edit "$SELF" 'def cmd_run(args):
    global _STAMP
' 'def cmd_run(args):
    global _STAMP
    if os.environ.get("SMOKE_ARGV"):
        open(os.environ["SMOKE_ARGV"], "wb").write("\0".join(sys.argv[1:]).encode())
    if os.environ.get("LK_PROBE") and "--dry-run" in sys.argv:
        import fcntl
        fd = os.open(os.environ["LK_PROBE"], os.O_RDWR | os.O_CREAT, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            seen = "free"
        except BlockingIOError:
            seen = "held"
        os.close(fd)
        open(os.environ["LK_SEEN"], "w").write(seen)
'
commit s6h; export SMOKE_ARGV="$tmp/argv"
# ---- LK1-LK3: the run lock (p61-3), in S6h's round: origin is one ahead and its bundle differs, so an unlocked real
# pass would move the Primary, sweep the bin's leftover stages and stage the candidate
LK="$XDG_STATE_HOME/thread/primary-refresh.lock"
mkdir -p "$tmp/bin/.stage-lk"; : > "$tmp/bin/.stage-lk/f"
hold_lock LK1 "$LK" "$tmp/lk1.ready"; lkpid=$HOLD_PID
snap=$(lk_state); before=$(head_of "$tmp/primary")
out=$(job --lock-wait 0); rc=$?
ok "$rc|$(printf '%s\n' "$out" | wc -l | tr -d ' ')|${out#* }" "0|1|primary-refresh $tmp/primary: busy: another pass holds $LK (waited 0 s)" \
  "LK1: a real pass while another holds the run lock prints one busy line naming the lock, exit 0"
ok "$(head_of "$tmp/primary")|$([ "$(head_of "$tmp/primary")" = "$(tip)" ] && echo at-tip || echo behind)" "$before|behind" \
  "LK1: … the Primary not moved"
ok "$([ -f "$tmp/bin/.stage-lk/f" ] && echo kept || echo swept)|$(same "$pr" "$tmp/bin/primary-refresh.py")" "kept|same" \
  "LK1: … the holder's stage kept and nothing installed"
ok "$(lk_state)" "$snap" "LK1: … the state, live and waits files as they were, and no new file"
ok "$(python3 - "$root/skills/execute/scripts/reconcile-rollout.py" "$out" <<'PY'
import importlib.util, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
o = m._primary_outcome(sys.argv[2]) or ""
print(o.startswith(m.RESET_PRIMARY_RETRIED), o.startswith(m.RESET_PRIMARY_RECORDED))
PY
)" "True False" "LK1b: a fired reset-primary reads the busy line as not recorded (RESET_PRIMARY_RETRIED): it stays due"
out=$(job --dry-run)
has "$out" "primary: would move" "LK2: a dry run while the lock is held runs (it takes no lock)"
has "$out" "self-update: would install" "LK2: … through its self-update's compare"
lacks "$out" "another pass holds" "LK2: … and never reads busy"
kill "$lkpid"; wait "$lkpid" 2>/dev/null; gone "$lkpid" "LK3: (the holder is stopped)"
export LK_PROBE="$LK" LK_SEEN="$tmp/lk.seen"; rm -f "$LK_SEEN"
has "$(job)" "self-update: the installed bundle now matches" "S6h: a candidate that records its argv passes its smoke"
ok "$(cat "$LK_SEEN" 2>/dev/null)" held "LK3: the smoke's --dry-run child ran, and passed, while its parent held the run lock"
ok "$([ -e "$tmp/bin/.stage-lk" ] && echo kept || echo swept)" swept "LK3: … and the pass that holds the lock sweeps a leftover stage"
unset LK_PROBE LK_SEEN
argv_is() { python3 -c 'import sys; print(" ".join(open(sys.argv[1], "rb").read().decode().split("\0")))' "$SMOKE_ARGV"; }
got=$(argv_is); stage=$(printf '%s\n' "$got" | sed -n 's|.* --log \([^ ]*\)/smoke\.log .*|\1|p')
has "$stage" "$tmp/bin/.stage-" "S6h: (the stage is beside the copy)"
ok "$got" "${JOB[*]:2:5} --log $stage/smoke.log --job-shape 1 --state $stage/smoke-state.json --dry-run" \
  "S6h: … its argv is the plist's own, --log replaced in place, --state and --dry-run added, nothing else changed"
echo "# s6h, with --now" >> "$tmp/seed/$SELF"; commit "s6h now"
job --now 2026-11-12T10:00:00+11:00 >/dev/null
got=$(argv_is); stage=$(printf '%s\n' "$got" | sed -n 's|.* --log \([^ ]*\)/smoke\.log .*|\1|p')
ok "$got" "${JOB[*]:2:5} --log $stage/smoke.log --job-shape 1 --now 2026-11-12T10:00:00+11:00 --state $stage/smoke-state.json --dry-run" \
  "S6h: a run with --now carries the pass's stamp in its place"
unset SMOKE_ARGV LK_PROBE LK_SEEN; real; commit "real again"; job >/dev/null
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "S6h: (the copy is this tree's script again)"

# ---- LK5-LK7: the run lock's name and fail-open, its bounded wait, and its (state, fd) pair (p61-3) ----------------------
mkdir "$tmp/s-lk5.lock"
out=$(run --state "$tmp/s-lk5.json"); rc=$?
has "$out" "WARN: primary-refresh: cannot take the run lock $tmp/s-lk5.lock" "LK5: s.json's lock is s.lock; one that cannot be taken is one WARN"
ok "$rc" 0 "LK5: … exit 0"
has "$out" "primary: current" "LK5: … and the pass runs unlocked (fail open)"
lacks "$out" "another pass holds" "LK5: … never busy"
S="$tmp/s-lk6.json"; rm -f "$S" "$tmp/lk6.go"
hold_lock LK6 "$tmp/s-lk6.lock" "$tmp/lk6.ready" "$tmp/lk6.go" "$S" "$tmp/primary" "$(at 0)"; lkpid=$HOLD_PID
out=$(run --state "$S" --lock-wait 1); rc=$?
ok "$rc|$(printf '%s\n' "$out" | wc -l | tr -d ' ')|${out#* }" "0|1|primary-refresh $tmp/primary: busy: another pass holds $tmp/s-lk6.lock (waited 1 s)" \
  "LK6a: a lock still held at --lock-wait's bound reads busy, naming the wait"
ok "$([ -e "$S" ] && echo written || echo absent)" absent "LK6a: … and writes no state"
touch "$tmp/lk6.go"
out=$(run --state "$S" --lock-wait 60)
has "$out" "primary: current" "LK6b: a pass waits for a holder that lets go inside its bound, then runs whole"
lacks "$out" "another pass holds" "LK6b: … never busy"
wait "$lkpid" 2>/dev/null; gone "$lkpid" "LK6b: (the holder let go)"
ok "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["stuck"])' "$S" 2>&1)" "{}" \
  "LK6b: … it read the spell the holder wrote before letting go, and cleared it"
ok "$(python3 - "$pr" "$tmp/lk7" <<'PY' 2>/dev/null
import importlib.util, os, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("pr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
d = sys.argv[2]
names = [m._lock_file(f"{d}/{n}").name for n in ("s.json", "s", "s.lock")]
os.makedirs(f"{d}/dir.lock")
os.close(0)  # stdin closed: the lock is fd 0, which a truth test would read as no fd
first = m._run_lock(f"{d}/x.lock", 0)
second = m._run_lock(f"{d}/x.lock", 0)
os.close(0)
third = m._run_lock(f"{d}/x.lock", 0)
print(" ".join(names), first, second, third[0], m._run_lock(f"{d}/dir.lock", 0))
PY
)" "s.lock s.lock s.lock.lock ('held', 0) ('busy', None) held ('unlocked', None)" \
  "LK7: s.json and s lock as s.lock, s.lock as s.lock.lock; held as fd 0, then busy, held again once closed; a directory runs unlocked"

# ---- S6i: a smoke stopped at its bound stops what its candidate started -----------------------------------------------------------------
S="$tmp/s-s6i.json"
edit "$LCR" '    default)
      [ $# -eq 2 ]' '    default)
      if [ -n "${HANG_PIDS:-}" ]; then sleep 600 & echo "$$ $!" > "$HANG_PIDS"; wait; fi
      [ $# -eq 2 ]'
commit s6i; t6i=$(tip | cut -c1-12); rm -f "$tmp/hang.pids"
t0=$SECONDS; out=$(HANG_PIDS="$tmp/hang.pids" job --state "$S" --smoke-timeout 3); dt=$((SECONDS - t0))
has "$out" "primary: moved" "S6i: the parent's pass, on the installed helper, is unaffected"
has "$out" "self-update: origin's bundle at $t6i failed its smoke run (ran past 3 s and was stopped)" "S6i: a candidate whose staged helper hangs is stopped at --smoke-timeout"
ok "$([ "$dt" -le 15 ] && echo bounded || echo "slow ${dt}s")" bounded "S6i: … the pass done within 3 + SMOKE_GRACE + 2 s"
ok "$(wc -w < "$tmp/hang.pids" 2>/dev/null | tr -d ' ')" 2 "S6i: the candidate's helper recorded itself and its sleep"
for p in $(cat "$tmp/hang.pids"); do gone "$p" "S6i: … the candidate's helper and its sleep are gone ($p)"; done
ok "$(same "$root/$LCR" "$B")" same "S6i: … and the installed helper is unchanged"
real; echo "# s6i fixed" >> "$tmp/seed/$LCR"; commit "s6i fixed"
has "$(job --state "$S")" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12) (installed $LCR)" "S6i: a fixed tip then installs"
real; commit "real again"; job >/dev/null

# ---- S6j: a candidate whose own background_job.py is broken is refused, though the held primary's is good --------------
# The primary is held, so it keeps the good module: a load that fell back to it on a broken file would pass this smoke
# (held: is no denied outcome) and install the broken file into the bin.
S="$tmp/s-s6j.json"; BJR=skills/_shared/scripts/background_job.py; echo "[[x-rollout]] running on it" > "$HOLD_FILE"
echo 'raise RuntimeError("s6j")' >> "$tmp/seed/$BJR"; commit s6j; t6j=$(tip | cut -c1-12)
out=$(job --state "$S")
has "$out" "primary: held: [[x-rollout]] running on it" "S6j: the primary is held, so it is not moved"
ok "$(same "$root/$BJR" "$tmp/primary/$BJR")" same "S6j: … and keeps the good background_job.py (the arm's precondition)"
has "$out" "self-update: origin's bundle at $t6j failed its smoke run (exit 1: ERROR: primary-refresh run: cannot load skills/_shared/scripts/backgroun): the installed copy is kept" \
  "S6j: the candidate's own broken module is its ERROR, never the primary's good one, so the smoke refuses it"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")|$(same "$root/$BJR" "$tmp/bin/$BJR")" "same|same" "S6j: … the copy and the bin's module unchanged"
ok "$(sv "$S" self-update kind)" refused "S6j: … the self-update spell refused"
rm -f "$HOLD_FILE"; real; commit "real again"; job >/dev/null

# ---- S7 / S8 / S9: the transition, a held primary, and an install that fails partway --------------------------------------------------
rm -rf "$tmp/bin/skills"; land s7 s7
out=$(job)
has "$out" "primary: moved" "S7: a copy with no helpers beside it runs the primary's live-checkout.sh"
has "$out" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12) (installed $(cut -d' ' -f3 "$tmp/table" | sed 1d | paste -sd, - | sed 's/,/, /g'))" \
  "S7: … then installs every bundle file"
bad=; while read -r m rel irel; do [ "$(same "$root/$rel" "$tmp/bin/$irel")|$(mode_of "$tmp/bin/$irel")" = "same|$m" ] || bad="$bad $irel"; done < "$tmp/table"
ok "${bad:-none}" none "S7: … each with its parents made and its mode"
echo "[[x-rollout]] running on it" > "$HOLD_FILE"; land s8 s8; echo "# s8" >> "$tmp/seed/$SELF"; commit s8
out=$(job)
has "$out" "primary: held:" "S8: a held primary behind origin"
has "$out" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12)" "S8: … still self-updates"
rm -f "$HOLD_FILE"; real; commit "real again"; job >/dev/null
S="$tmp/s-s9.json"; export SMOKE_MARK="$tmp/smoke9.mark"; : > "$SMOKE_MARK"
real; edit "$SELF" 'def cmd_run(args):
    global _STAMP
' 'def cmd_run(args):
    global _STAMP
    if os.environ.get("SMOKE_MARK"):
        open(os.environ["SMOKE_MARK"], "a").write("x\n")
'
commit s9; L9="$tmp/bin/skills/_shared/scripts/ladder.py"; rm -f "$L9"; mkdir -p "$L9/x"
out=$(job --state "$S")
has "$out" "self-update: installed 0 of 2 files, then skills/_shared/scripts/ladder.py failed (" "S9: a directory where ladder.py goes stops the install partway"
ok "$(sv "$S" self-update kind)|$(grep -c . "$SMOKE_MARK")|$(same "$pr" "$tmp/bin/primary-refresh.py")" "install-failed|1|same" "S9: … install-failed, smoked once, the old copy kept (it goes last)"
rm -rf "$L9"
out=$(job --state "$S")
has "$out" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12) (installed skills/_shared/scripts/ladder.py, primary-refresh.py)" "S9: once it is removed the next pass finishes the install"
ok "$(grep -c . "$SMOKE_MARK")|$(sv "$S" self-update kind)" "1|None" "S9: … with no second smoke, and the entry cleared"
unset SMOKE_MARK; real; commit "real again"; job >/dev/null

# ---- S10a-S10c: the candidate's own table -------------------------------------------------------------------------------------------------
X="skills/_shared/scripts/extra.txt"; addrow() { edit "$SELF" '    ("0755", GREEN_REL, GREEN_REL),
)' '    ("0755", GREEN_REL, GREEN_REL),
    ("0644", "skills/_shared/scripts/extra.txt", "skills/_shared/scripts/extra.txt"),
)'; }
addrow; echo extra > "$tmp/seed/$X"; chmod 0644 "$tmp/seed/$X"; commit s10a
out=$(job)
has "$out" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12) (installed $X, primary-refresh.py)" "S10a: a file the candidate's table adds is staged, smoked and installed"
ok "$(cat "$tmp/bin/$X")|$(mode_of "$tmp/bin/$X")" "extra|0644" "S10a: … with its content and the table's mode"
lacks "$(job)" "self-update" "S10a: the next pass: the script equal and every row matching, no line"
echo other > "$tmp/bin/other.txt"
real; git -C "$tmp/seed" rm -q "$X"; commit s10b
out=$(job)
has "$out" "self-update: the installed bundle now matches origin/master at $(tip | cut -c1-12) (installed primary-refresh.py; removed $X)" "S10b: a file the candidate drops is removed"
ok "$([ -e "$tmp/bin/$X" ] && echo there)|$(cat "$tmp/bin/other.txt")" "|other" "S10b: … gone, and a file in no table is untouched"
addrow; echo extra > "$tmp/seed/$X"; echo "# s10b2" >> "$tmp/seed/$SELF"; commit s10b2; job >/dev/null
ok "$(cat "$tmp/bin/$X" 2>/dev/null)" extra "S10b: (the row back)"
S="$tmp/s-s10.json"; export SMOKE_MARK="$tmp/smoke10.mark"; : > "$SMOKE_MARK"
real; edit "$SELF" 'def cmd_run(args):
    global _STAMP
' 'def cmd_run(args):
    global _STAMP
    if os.environ.get("SMOKE_MARK"):
        open(os.environ["SMOKE_MARK"], "a").write("x\n")
'
git -C "$tmp/seed" rm -q "$X"; commit s10b3
rm -f "$tmp/bin/$X"; mkdir -p "$tmp/bin/$X/sub"; : > "$tmp/bin/$X/sub/f"
out=$(job --state "$S")
has "$out" "self-update: installed 0 of 2 files, then $X failed (" "S10b: an unlink that fails reads install-failed"
ok "$(sv "$S" self-update kind)|$(grep -c . "$SMOKE_MARK")" "install-failed|1" "S10b: … after one smoke"
rm -rf "$tmp/bin/$X"
has "$(job --state "$S")" "self-update: the installed bundle now matches" "S10b: fixed, the next pass finishes it"
ok "$(grep -c . "$SMOKE_MARK")|$(sv "$S" self-update kind)" "1|None" "S10b: … with no second smoke"
unset SMOKE_MARK; real; commit "real again"; job >/dev/null
S="$tmp/s-s10c.json"
snap() { (cd "$tmp" && find bin x -type f 2>/dev/null | LC_ALL=C sort | while read -r f; do printf '%s %s\n' "$f" "$(shasum < "$f")"; done); }
for c in dotdot nocopy; do
  real
  case $c in
    dotdot) edit "$SELF" '    ("0755", GREEN_REL, GREEN_REL),
)' '    ("0755", GREEN_REL, GREEN_REL),
    ("0644", "../x", "../x"),
)' ;;
    nocopy) edit "$SELF" '    ("0755", SELF_REL, COPY),
' '' ;;
  esac
  commit "s10c $c"; before=$(snap)
  has "$(job --state "$S")" "self-update: the candidate's bundle table is unreadable (" "S10c $c: a bad table is refused"
  ok "$(snap)" "$before" "S10c $c: … and nothing outside the stage is written"
done
real; commit "real again"; job >/dev/null
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "S10c: (the copy is this tree's script again)"

# ---- LC1-LC6: the landing carrier, run at the end of an installed pass (ADR 0078 d2) ----------------------------------------
LS="$XDG_STATE_HOME/thread/landings.json"; S="$tmp/s-lc.json"; CR=skills/_shared/scripts/land-carrier.py
ok "$(grep -E " $CR | skills/_shared/scripts/landing-register.py | skills/execute/scripts/merge-task.sh " "$tmp/table" | cut -d' ' -f1 | tr '\n' ' ')" "0755 0755 0755 " \
  "LC6: the carrier, the register reader and merge-task.sh are bundle rows, 0755 each"
ok "$(grep -n '' "$tmp/table" | grep -E "land-carrier|ladder|green-tip" | cut -d: -f1 | tr '\n' ' ')" "6 9 10 " "LC6: … before the ladder.py row (row 9) and green-tip.py's (row 10, last)"
ok "$(for f in "$CR" skills/_shared/scripts/landing-register.py skills/execute/scripts/merge-task.sh; do mode_of "$tmp/bin/$f"; done | tr '\n' ' ')" "0755 0755 0755 " "LC6: … installed with their modes"
rm -f "$LS"; : > "$LOG_GH"
out=$(job --state "$S" --now "$(at 3000)")
ok "$(grep -c '^search prs' "$LOG_GH")" 2 "LC1: an installed pass runs the landing carrier: its two searches"
lacks "$out" "landing carrier" "LC1: … a quiet carrier pass prints nothing"
ok "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["landings"]["_pass"]["lastPass"])' "$LS")" "$(at 3000)" "LC1: … and its lastPass is the pass's stamp"
cat > "$tmp/seed/$CR" <<'PY'
#!/usr/bin/env python3
import os, sys, time
f = os.environ.get("CARRIER_STUB", "")
mode = open(f).read().strip() if f and os.path.exists(f) else "line"
if os.environ.get("CARRIER_PID"):
    open(os.environ["CARRIER_PID"], "w").write(str(os.getpid()))
if mode == "boom":
    sys.stderr.write("boom\n")
    sys.exit(1)
if mode == "notdue":
    sys.exit(3)
if mode == "sleep":
    time.sleep(60)
print("o/x#1: merged at 0123456789ab")
PY
chmod 0755 "$tmp/seed/$CR"; commit "lc stub"; export CARRIER_STUB="$tmp/carrier.stub" CARRIER_PID="$tmp/carrier.pid"
echo line > "$CARRIER_STUB"
out=$(job --state "$S" --now "$(at 3100)")
has "$out" "self-update: the installed bundle now matches" "LC2: (the stub carrier installed by the self-update)"
has "$out" "$(at 3100) primary-refresh $tmp/primary: landing carrier: o/x#1: merged at 0123456789ab" "LC2: each carrier line is logged as landing carrier: <line>"
echo boom > "$CARRIER_STUB"
out=$(job --state "$S" --now "$(at 3200)")
has "$out" "primary-refresh $tmp/primary: landing carrier: broken: exit 1: boom" "LC3: a carrier that exits 1 is broken: exit 1: <its last stderr line>"
ok "$(sv "$S" carrier kind)|$(sv "$S" carrier since)|$(sv "$S" carrier outcome)" "broken|$(at 3200)|broken: exit 1: boom" "LC3: … the carrier spell opens, kind broken"
echo notdue > "$CARRIER_STUB"
out=$(job --state "$S" --now "$(at 3300)")
lacks "$out" "landing carrier" "LC3: a not-due exit 3 prints nothing"
ok "$(sv "$S" carrier since)|$(sv "$S" carrier outcome)" "$(at 3200)|broken: exit 1: boom" "LC3: … and leaves the spell, its since included, as it was"
ok "$(sline --state "$S" --now "$(at 4639)" | grep -c 'landing carrier')" 0 "LC3: stuck does not name it before 24 h"
has "$(sline --state "$S" --now "$(at 4640)")" "landing carrier: broken: exit 1: boom (stuck since $(at 3200 | cut -c1-16))" "LC3: … and names it as landing carrier at 24 h from its since"
echo line > "$CARRIER_STUB"
job --state "$S" --now "$(at 3400)" >/dev/null
ok "$(sv "$S" carrier since)" None "LC3: an exit-0 pass ends the spell"
echo sleep > "$CARRIER_STUB"; rm -f "$CARRIER_PID"
out=$(job --state "$S" --now "$(at 3500)" --carrier-timeout 2)
has "$out" "primary-refresh $tmp/primary: landing carrier: ran past 2 s and was stopped" "LC3b: a carrier past --carrier-timeout is stopped and says so"
gone "$(cat "$CARRIER_PID" 2>/dev/null)" "LC3b: … the stub is gone"
ok "$(sv "$S" carrier kind)" broken "LC3b: … kind broken, never timed-out"
ok "$(sline --state "$S" --now "$(at 3501)" | grep -c 'landing carrier')|$(sline --state "$S" --now "$(at 4940)" | grep -c 'landing carrier')" "0|1" \
  "LC3b: … so stuck names it at 24 h, not at once"
unset CARRIER_STUB CARRIER_PID; real; commit "real again"; job --state "$S" >/dev/null
ok "$(same "$root/$CR" "$tmp/bin/$CR")|$(same "$root/$CR" "$tmp/primary/$CR")" "same|same" "LC4: (the real carrier back in the bin and the primary)"
before=$(python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))["stuck"].get("carrier"), sort_keys=True))' "$S")
rm -f "$tmp/bin/$CR" "$tmp/primary/$CR"; g -C "$tmp/primary" remote set-url origin "$tmp/nowhere.git"; : > "$LOG_GH"; rm -f "$LS"
out=$(job --state "$S" --now "$(at 3700)")
ok "$(grep -c '^search prs' "$LOG_GH")" 0 "LC4: with no carrier beside the copy or in the primary: no carrier run"
lacks "$out" "landing carrier" "LC4: … nothing printed"
ok "$(python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))["stuck"].get("carrier"), sort_keys=True))' "$S")" "$before" "LC4: … the carrier spell untouched"
g -C "$tmp/primary" checkout -q -- "$CR"; : > "$LOG_GH"
out=$(job --state "$S" --now "$(at 3800)")
ok "$(grep -c '^search prs' "$LOG_GH")" 2 "LC4b: the bin's copy gone, on a pass whose fetch fails: the primary's copy runs"
g -C "$tmp/primary" remote set-url origin "$tmp/origin.git"; job --state "$S" >/dev/null
ok "$(same "$root/$CR" "$tmp/bin/$CR")" same "LC4b: (the next fetched pass installs it again)"
: > "$LOG_GH"; rm -f "$LS"
job --state "$S" --now "$(at 3900)" --dry-run >/dev/null; run --state "$tmp/s-lc5.json" >/dev/null
ok "$(grep -c '^search prs' "$LOG_GH")" 0 "LC5: --dry-run, and the checkout copy, never run the carrier"

# ---- I6: the frozen self-update contract ---------------------------------------------------------------------------------------------------
# An installed copy in the field sends every candidate exactly these tokens and reads exactly these lines back. They are
# literal here on purpose, never read from the code: a change to any of them strands every installed copy (ADR 0066's
# 2026-11-05 amendment), so it must be made here too, with an ADR note and a re-install step.
out=$(cd "$tmp/out" && python3 "$tmp/bin/primary-refresh.py" run --primary "$tmp/primary" --state "$tmp/s-i6.json" --log "$tmp/i6.log" --now 2026-11-20T10:00:00+11:00 --dry-run 2>&1)
has "$out" "2026-11-20T10:00:00+11:00 primary-refresh $tmp/primary: current" "I6: run --primary --state --log --now --dry-run: an '<ISO> primary-refresh <P>: <outcome>' line"
has "$out" "primary-refresh $tmp/primary: self-update: current" "I6: … and an installed copy's 'self-update: current' line"
out=$(python3 "$tmp/bin/primary-refresh.py" bundle)
ok "$(printf '%s\n' "$out" | grep -cvE '^0[0-7]{3} [A-Za-z0-9._/-]+ [A-Za-z0-9._/-]+$')" 0 "I6: bundle prints '<mode> <repo-rel> <install-rel>' lines"
has "$out" "0755 skills/_shared/scripts/primary-refresh.py primary-refresh.py" "I6: … the copy's own row among them"

# ---- I2 / I3: install's interpreter, PATH and printed line -------------------------------------------------------------------------------
rc=$(python3 - "$pr" "$tmp/primary" "$tmp/bin3" <<'PY' 2>/dev/null
import runpy, sys
sys.version_info = (3, 10, 0)
sys.argv = [sys.argv[1], "install", "--primary", sys.argv[2], "--bin-dir", sys.argv[3], "--plist", sys.argv[3] + "/j.plist"]
try:
    runpy.run_path(sys.argv[0], run_name="__main__")
except SystemExit as e:
    print(e.code)
PY
)
ok "$rc|$([ -e "$tmp/bin3" ] && echo wrote)" "2|" "I2: install on a python older than 3.11 exits 2, writing nothing"
mkdir -p "$tmp/a b"
out=$(python3 "$pr" install --primary "$tmp/primary" --bin-dir "$tmp/bin2" --plist "$tmp/a b/job.plist" --log "$tmp/job2.log" 2>&1)
py=$(python3 -c 'import plistlib,sys; print(plistlib.load(open(sys.argv[1],"rb"))["ProgramArguments"][0])' "$tmp/a b/job.plist")
has "$out" "the job runs $py" "I3: install says which python the job runs"
want=$(python3 - "$py" "$(command -v git)" <<'PY'
import os, sys
out = []
for d in (os.path.dirname(sys.argv[2]), os.path.dirname(sys.argv[1]), "/usr/bin", "/bin", "/usr/sbin", "/sbin"):
    if d and d not in out:
        out.append(d)
print(":".join(out))
PY
)
ok "$(python3 -c 'import plistlib,sys; print(plistlib.load(open(sys.argv[1],"rb"))["EnvironmentVariables"]["PATH"])' "$tmp/a b/job.plist")" "$want" \
  "I3: the job's PATH is git's directory, python's, then the system's, de-duplicated"
has "$out" "launchctl bootout gui/$(id -u)/com.thread.primary-refresh 2>/dev/null; while launchctl print gui/$(id -u)/com.thread.primary-refresh >/dev/null 2>&1; do sleep 1; done; launchctl bootstrap gui/$(id -u) '$tmp/a b/job.plist'" \
  "I3: the printed line waits for the bootout, and quotes a plist path with a space"

# ---- Q1-Q4: install drops the spells of checkouts the job does not watch; a pass never prunes ------------------------------
# The default state file is the job's (the plist names no --state); I3's install above is the last that touched it, and no
# arm after this one reads it.
qseed() {
  python3 - "$DS" "$tmp" "$(at 0)" <<'PY'
import json, os, sys
p, t, since = sys.argv[1:]
e = lambda kind, **x: dict({"since": since, "kind": kind, "kindSince": since, "outcome": kind}, **x)
d = {"v": 1, "stuck": {f"{t}/primary": e("held"), f"{t}/agents": e("diverged", notified=since, notifiedKinds=["diverged"]),
                       "self-update": e("refused"), "job": e("stale-job"), "carrier": e("broken"), f"{t}/gone": e("busy"),
                       f"repaired:{t}/primary": e("repaired"), f"repaired:{t}/gone": e("repaired")}}
os.makedirs(os.path.dirname(p), exist_ok=True)
json.dump(d, open(p, "w"))
PY
}
entry() { python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))["stuck"].get(sys.argv[2]), sort_keys=True))' "$1" "$2"; }
qseed; for k in "$tmp/primary" "$tmp/agents" self-update job carrier "repaired:$tmp/primary"; do entry "$DS" "$k"; done > "$tmp/q1.kept.before"
out=$(python3 "$pr" install --primary "$tmp/primary" --also "$tmp/agents" --bin-dir "$tmp/binq" --plist "$tmp/q.plist" --log "$tmp/q.log" 2>&1)
ok "$(skeys "$DS")" "$(printf '%s\n' "$tmp/agents" "$tmp/primary" carrier job "repaired:$tmp/primary" self-update | LC_ALL=C sort | tr '\n' ' ' | sed 's/ $//')" \
  "Q1: install keeps the spells of the checkouts it watches, self-update, job, the landing carrier's and the primary's repair record, and drops the rest"
has "$out" "primary-refresh install: dropped spell: $tmp/gone (not watched by this job)" "Q1: … one line per dropped spell"
has "$out" "primary-refresh install: dropped spell: repaired:$tmp/gone (not watched by this job)" "Q1: … a repair record of a checkout it does not watch among them"
ok "$(printf '%s\n' "$out" | grep -c 'dropped spell:')" 2 "Q1: … and only those two"
for k in "$tmp/primary" "$tmp/agents" self-update job carrier "repaired:$tmp/primary"; do entry "$DS" "$k"; done > "$tmp/q1.kept.after"
ok "$(same "$tmp/q1.kept.before" "$tmp/q1.kept.after")" same "Q1: … each kept entry exactly as seeded, an old notified field included"
has "$(printf '%s\n' "$out" | tail -1)" "next: launchctl bootout" "Q1: … before install's next: line, still last"
qseed
(cd "$tmp/out" && python3 "$tmp/binq/primary-refresh.py" run --primary "$tmp/primary" >/dev/null 2>&1)
ok "$(skeys "$DS" | tr ' ' '\n' | grep -cxF -e "$tmp/agents" -e "$tmp/gone")" 2 "Q2: a hand-run of the installed copy with only --primary keeps the agents and gone spells: a pass never prunes"
qseed; run >/dev/null
ok "$(skeys "$DS" | tr ' ' '\n' | grep -cxF -e "$tmp/agents" -e "$tmp/gone")" 2 "Q2: … nor does a run of the repo copy"
qseed; python3 "$pr" install --primary "$tmp/primary" --also "$tmp/agents" --bin-dir "$tmp/binq" --plist "$tmp/q.plist" --log "$tmp/q.log" >/dev/null 2>&1
cp -p "$DS" "$tmp/q3.before"
out=$(python3 "$pr" install --primary "$tmp/primary" --also "$tmp/agents" --bin-dir "$tmp/binq" --plist "$tmp/q.plist" --log "$tmp/q.log" 2>&1)
lacks "$out" "dropped spell:" "Q3: an install with nothing to drop drops nothing"
ok "$(same "$tmp/q3.before" "$DS")" same "Q3: … and leaves the file byte for byte"
rm -f "$DS"
out=$(python3 "$pr" install --primary "$tmp/primary" --bin-dir "$tmp/binq" --plist "$tmp/q.plist" --log "$tmp/q.log" 2>&1)
ok "$([ -e "$DS" ] && echo written)" "" "Q4: an install with no state file creates none"
printf '{not json' > "$DS"
out=$(python3 "$pr" install --primary "$tmp/primary" --bin-dir "$tmp/binq" --plist "$tmp/q.plist" --log "$tmp/q.log" 2>&1)
ok "$(cat "$DS")" "{not json" "Q4: … and leaves a corrupt one as it was, for the job's next pass"
lacks "$out" "dropped spell:" "Q4: … printing no dropped spell"
grep -q "One job per state file" "$pr"; ok "$?" 0 "Q4: the docstring names one job per state file"

# ---- I7 / I7b / I7c / I8: a copy that cannot load background_job.py, and `bundle`, which never loads it ----------------
# I7: a lone copy (its plugin root $tmp/lone holds nothing) pointed at a folder inside a checkout: no module beside it or
# in the primary, so it exits 1 before it reads the primary (R7's `not a primary checkout` never prints).
mkdir -p "$tmp/lone/x/y/z"; cp "$pr" "$tmp/lone/x/y/z/primary-refresh.py"
tail7="run primary-refresh.py install from a checkout that holds the whole bundle"
out=$(cd "$tmp/out" && python3 "$tmp/lone/x/y/z/primary-refresh.py" run --primary "$tmp/primary/skills" --state "$tmp/s-i7.json" 2>&1); rc=$?
ok "$rc|$out" "1|ERROR: primary-refresh run: cannot load skills/_shared/scripts/background_job.py (no file beside the copy or in $tmp/primary/skills): $tail7" \
  "I7: a copy with no background_job.py beside it or in the primary exits 1 with one ERROR line"
lacks "$out" "Traceback" "I7: … no traceback"
ok "$([ -e "$tmp/s-i7.json" ] && echo written)" "" "I7: … and no state"
out=$(cd "$tmp/out" && python3 "$tmp/lone/x/y/z/primary-refresh.py" install --primary "$tmp/primary/skills" --bin-dir "$tmp/bin7" --plist "$tmp/bin7/j.plist" 2>&1); rc=$?
ok "$rc|$out|$([ -e "$tmp/bin7" ] && echo wrote)" "2|ERROR: primary-refresh install: cannot load skills/_shared/scripts/background_job.py (no file beside the copy or in $tmp/primary/skills): $tail7|" \
  "I7b: install from that copy exits 2 with the same line, writing nothing"
# I7c: a copy whose own module is there but broken, beside a primary with a good one: the ERROR, never the primary's
mkdir -p "$tmp/lone2/skills/_shared/scripts"; cp "$pr" "$tmp/lone2/skills/_shared/scripts/"
echo 'raise RuntimeError("i7c")' > "$tmp/lone2/skills/_shared/scripts/background_job.py"
ok "$(same "$root/skills/_shared/scripts/background_job.py" "$tmp/primary/skills/_shared/scripts/background_job.py")" same "I7c: (the primary holds a good module)"
out=$(cd "$tmp/out" && python3 "$tmp/lone2/skills/_shared/scripts/primary-refresh.py" run --primary "$tmp/primary" --state "$tmp/s-i7c.json" 2>&1); rc=$?
ok "$rc|$out" "1|ERROR: primary-refresh run: cannot load skills/_shared/scripts/background_job.py ($tmp/lone2/skills/_shared/scripts/background_job.py raised RuntimeError: i7c): $tail7" \
  "I7c: a broken module beside the copy is one ERROR line naming it, exit 1, and the primary's is never loaded instead"
lacks "$out" "Traceback" "I7c: … no traceback"
ok "$([ -e "$tmp/s-i7c.json" ] && echo written)" "" "I7c: … and no state"
# I8: `bundle` loads no helper, so the lone copy prints the whole table
python3 "$tmp/lone/x/y/z/primary-refresh.py" bundle > "$tmp/i8.out" 2> "$tmp/i8.err"; rc=$?
ok "$rc|$(same "$tmp/i8.out" "$tmp/table")|$(wc -c < "$tmp/i8.err" | tr -d ' ')" "0|same|0" "I8: bundle from a copy with no helper beside it prints the ten-row table, stderr empty"

# ---- LV1-LV6: the live file and the prove step (ADR 0078 d1) -----------------------------------------------------------
LF="$XDG_STATE_HOME/thread/primary-live.json"
lv() { python3 -c 'import json, sys
d = json.load(open(sys.argv[1]))
print(eval(sys.argv[2], {"d": d, "live": d["live"]}))' "$1" "$2" 2>&1; }
rm -f "$LF"; job >/dev/null
ok "$(lv "$LF" 'sorted(live)')" "['$tmp/agents', '$tmp/primary']" "LV1: a job pass writes one live entry per checkout"
run >/dev/null
ok "$(lv "$LF" 'sorted(live)')" "['$tmp/agents', '$tmp/primary']" "LV1: … a hand-run with --also left off keeps the --also entry"
ok "$(lv "$LF" 'sorted(live["'"$tmp/primary"'"])')" "['branch', 'head', 'origin', 'primary', 'since']" "LV2: an entry's shape"
ok "$(lv "$LF" '[live["'"$tmp/primary"'"][k] for k in ("origin", "head", "branch", "primary")]')" \
   "['$tmp/origin.git', '$(head_of "$tmp/primary")', 'master', True]" "LV2: … origin, head, branch and primary read from the checkout"
ok "$(lv "$LF" 'live["'"$tmp/agents"'"]["primary"]')" False "LV2: … an --also checkout is not the primary"
cp "$LF" "$tmp/lv2.before"; python3 -c 'import os, sys; os.utime(sys.argv[1], (1000000000, 1000000000))' "$LF"
run >/dev/null
ok "$(same "$tmp/lv2.before" "$LF")|$(python3 -c 'import os, sys; print(int(os.stat(sys.argv[1]).st_mtime))' "$LF")" "same|1000000000" \
   "LV2: … a pass with nothing changed leaves it byte for byte, unwritten"
rm -f "$LF"; run --dry-run >/dev/null
ok "$([ -e "$LF" ] && echo written)" "" "LV2: … no live file under --dry-run"
# LV3: install's prune drops a live entry it does not watch, and keeps the prove spell
job >/dev/null
python3 - "$LF" "$DS" <<'PYQ'
import json, sys
lf, ds = sys.argv[1:]
d = json.load(open(lf)); d["live"]["/nowhere/stray"] = {"origin": "x", "head": "0" * 40, "branch": "", "since": "x", "primary": False}
json.dump(d, open(lf, "w"))
s = {"v": 1, "stuck": {"prove": {"since": "2026-11-09T10:00:00+11:00", "kind": "prove-failed", "kindSince": "2026-11-09T10:00:00+11:00", "outcome": "failed (exit 3)"}}}
json.dump(s, open(ds, "w"))
PYQ
out=$(python3 "$pr" install --primary "$tmp/primary" --also "$tmp/agents" --bin-dir "$tmp/binq" --plist "$tmp/q.plist" --log "$tmp/q.log" 2>&1)
has "$out" "dropped live entry: /nowhere/stray (not watched by this job)" "LV3: install drops a live entry the job does not watch"
ok "$(lv "$LF" 'sorted(live)')" "['$tmp/agents', '$tmp/primary']" "LV3: … and keeps the watched ones"
ok "$(sv "$DS" prove kind)" prove-failed "LV3: … the prove spell is kept"
rm -f "$DS"
# LV4-LV6: the prove step, against a stub at the primary's reconcile-rollout.py (a checkout copy, under --prove)
STUBP="$tmp/primary/skills/execute/scripts/reconcile-rollout.py"; mkdir -p "$(dirname "$STUBP")"
cat > "$STUBP" <<'PYS'
import os, sys, time
open(os.environ["PROVE_ARGV"], "w").write(" ".join(sys.argv[1:]))
open(os.environ["PROVE_PID"], "w").write(str(os.getpid()))
mode = open(os.environ["PROVE_MODE"]).read().strip() if os.path.exists(os.environ["PROVE_MODE"]) else "ok"
if mode == "hang":
    time.sleep(30)
print("fixture: judged")
print("prove: 1 carried, 0 proven, 0 carried back, 0 owed, 0 waiting carry-back")
if mode == "fail":
    print("ERROR: prove: broken", file=sys.stderr); sys.exit(3)
PYS
export PROVE_ARGV="$tmp/prove.argv" PROVE_PID="$tmp/prove.pid" PROVE_MODE="$tmp/prove.mode"
LS="$tmp/lv/state.json"; mkdir -p "$tmp/lv"; rm -f "$PROVE_ARGV" "$PROVE_MODE"
out=$(run --prove --state "$LS" --now "$(at 0)")
ok "$(cat "$PROVE_ARGV")" "prove --all --live-file $tmp/lv/primary-live.json" "LV4: the step runs prove --all --live-file <the live file beside --state>"
has "$out" "primary-refresh prove: prove: 1 carried, 0 proven, 0 carried back, 0 owed, 0 waiting carry-back" "LV4: … its last stdout line is the log line"
ok "$([ -e "$tmp/lv/primary-live.json" ] && echo written)" written "LV4: … beside a live file written first"
rm -f "$PROVE_ARGV"; out=$(run --prove --dry-run --state "$LS")
ok "$([ -e "$PROVE_ARGV" ] && echo ran)" "" "LV4: … never under --dry-run"
lacks "$out" "primary-refresh prove:" "LV4: … and no prove line then"
echo fail > "$PROVE_MODE"; out=$(run --prove --state "$LS" --now "$(at 0)")
has "$out" "primary-refresh prove: failed (exit 3: ERROR: prove: broken)" "LV5: exit 3 is one failed line"
ok "$(sv "$LS" prove kind)" prove-failed "LV5: … it opens the prove spell"
has "$(python3 "$pr" stuck --state "$LS" --now "$(at 1500)" 2>&1)" "primary-refresh prove: failed (exit 3: ERROR: prove: broken) (stuck since" "LV5: … named on the stuck line after 24 h"
echo ok > "$PROVE_MODE"; run --prove --state "$LS" --now "$(at 10)" >/dev/null
ok "$(sv "$LS" prove kind)" None "LV5: exit 0 clears it"
mv "$STUBP" "$tmp/stub.keep"; out=$(run --prove --state "$LS" --now "$(at 20)")
has "$out" "primary-refresh prove: skipped (no skills/execute/scripts/reconcile-rollout.py in $tmp/primary)" "LV5: a missing script is a skip"
ok "$(sv "$LS" prove kind)" None "LV5: … opening no spell"
mv "$tmp/stub.keep" "$STUBP"; echo hang > "$PROVE_MODE"; rm -f "$PROVE_PID"
out=$(run --prove --prove-timeout 1 --state "$LS" --now "$(at 30)")
has "$out" "primary-refresh prove: timed out after 1 s" "LV6: the step is bounded"
gone "$(cat "$PROVE_PID" 2>/dev/null)" "LV6: … the stub is stopped"
ok "$(sv "$LS" prove kind)" prove-failed "LV6: … and the spell opens"
rm -rf "$tmp/primary/skills/execute"; rm -f "$PROVE_MODE"

# ---- GR: the Green tip (ADR 0084 d1, p54-6): the primary moves to it and never past it ---------------------------------
# Its own record; the origin is the local path (no GitHub slug, so gh is never asked) but in GR5. The seed gains
# full-suite.yml's green-tip job here, so every arm above ran on a repo that publishes no Green tip (origin's tip, as ever).
export THREAD_GREEN_TIP_FILE="$tmp/green-tip.json"; OK="$tmp/origin.git"; mkdir -p "$tmp/gr"
g -C "$tmp/primary" checkout -q -- skills/execute 2>/dev/null   # LV6 removed it
grec() { python3 - "$THREAD_GREEN_TIP_FILE" "$@" <<'PY'
import json, sys
f, key, shas = sys.argv[1], sys.argv[2], sys.argv[3:]
json.dump({"v": 1, "repos": {key: {"verified": [{"sha": x, "at": "2026-11-01T10:00:00+11:00", "by": "test"} for x in shas],
                                   "unverified": []}}}, open(f, "w"))
PY
}
setgreen() { git --git-dir "$OK" update-ref refs/thread/green "$1"; }
green_at() { setgreen "$1"; grec "$OK" "$@"; }   # green_at <sha> [<older verified>…]: the ref there, recorded verified
c12() { printf '%s' "$1" | cut -c1-12; }
gstub() {  # gstub <file> <kind> <cause> <why>: a green-tip.py whose resolve() always reads <kind> (origin: origin's tip)
  cat > "$1" <<PY
import subprocess
def resolve(repo, branch, **kw):
    o = subprocess.run(["git", "-C", str(repo), "rev-parse", "refs/remotes/origin/" + branch], capture_output=True, text=True).stdout.strip()
    k = "$2"
    return {"kind": k, "target": o if k == "origin" else None, "green": None, "origin": o, "behind": 0 if k == "origin" else None,
            "publishes": True, "verified": None, "stepped": False, "fallback": None, "cause": "$3" or None, "why": "$4"}
PY
}
real; mkdir -p "$tmp/seed/.github/workflows"
printf 'jobs:\n  green-tip:\n    name: publish the Green tip\n    env:\n      GREEN_REF: refs/thread/green\n' > "$tmp/seed/.github/workflows/full-suite.yml"
commit "the green-tip job"; G1=$(tip); green_at "$G1"; job >/dev/null
ok "$(head_of "$tmp/primary")" "$G1" "GR0: (the primary at the job's commit, the Green tip, recorded)"

# GR1 / GR-W: the fast-forward stops at the Green tip; a wait shows only after 2 h at the same Green tip
S="$tmp/gr/s.json"; WF="$tmp/gr/primary-green.json"
land gr1.txt one; G=$(tip); land gr1b.txt two; O=$(tip); green_at "$G" "$G1"
out=$(job --state "$S" --now "$(at 0)")
has "$out" "primary: moved $(c12 "$G1")..$(c12 "$G") (1 commits) to the Green tip (1 behind origin/master)" "GR1: the fast-forward stops at the Green tip"
ok "$(head_of "$tmp/primary")" "$G" "GR1: … HEAD is the Green tip, not origin's tip"
lacks "$out" "self-update" "GR1: … its bundle is the copy's: no self-update line"
out=$(job --state "$S" --now "$(at 5)")
has "$out" "primary: current at the Green tip $(c12 "$G") (1 behind origin/master: waits on the Green tip)" "GR1: the next pass: current at the Green tip"
ok "$(sv "$S" "$tmp/primary" kind | grep . || echo None)" None "GR1: … with no spell"
wl() { python3 "$pr" stuck --state "$S" --now "$1" 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin); print(sorted(w["key"] for w in d["waits"]), d["line"])'; }
ok "$(wl "$(at 10)")" "['$tmp/agents', '$tmp/primary'] None" "GR-W: 10 min in: waits holds the entry, the line is null"
has "$(sline --state "$S" --now "$(at 130)")" "primary: waits on the Green tip $(c12 "$G"), 1 behind origin/master (since $(at 0 | cut -c1-16))" "GR-W: 130 min in: the line names the wait"
ok "$(python3 -c 'import json, os, sys
st = json.load(open(sys.argv[3]))["stuck"] if os.path.exists(sys.argv[3]) else {}
print(sys.argv[2] in json.load(open(sys.argv[1]))["green"], sys.argv[2] in st)' "$WF" "$tmp/primary" "$S" 2>&1)" "True False" \
   "GR-W: … the wait lives in primary-green.json, never primary-refresh.json's stuck map (no older stuck, no Chorus FILES reader opens it)"
land gr1c.txt three; O2=$(tip); green_at "$O" "$G" "$G1"
has "$(job --state "$S" --now "$(at 200)")" "primary: moved $(c12 "$G")..$(c12 "$O") (1 commits) to the Green tip (1 behind origin/master)" "GR-W: the Green tip moves, still behind origin"
ok "$(sline --state "$S" --now "$(at 270)")" None "GR-W: … since reset: 70 min after the move, null"
has "$(sline --state "$S" --now "$(at 330)")" "primary: waits on the Green tip $(c12 "$O"), 1 behind origin/master (since $(at 200 | cut -c1-16))" "GR-W: … 130 min after it, named"
green_at "$O2" "$O"; job --state "$S" --now "$(at 400)" >/dev/null
ok "$(head_of "$tmp/primary")|$(wl "$(at 600)")" "$O2|[] None" "GR-W: at origin's tip, the entries drop"
mkdir -p "$XDG_STATE_HOME/thread"; printf '{"v": 1, "green": {"%s": {"since": "x"}, "/nowhere/w": {"since": "x"}}}\n' "$tmp/primary" > "$XDG_STATE_HOME/thread/primary-green.json"
out=$(python3 "$pr" install --primary "$tmp/primary" --also "$tmp/agents" --bin-dir "$tmp/binq" --plist "$tmp/q.plist" --log "$tmp/q.log" 2>&1)
has "$out" "dropped waits entry: /nowhere/w (not watched by this job)" "GR-W: install's prune drops an unwatched checkout's wait"
ok "$(python3 -c 'import json,sys; print(sorted(json.load(open(sys.argv[1]))["green"]))' "$XDG_STATE_HOME/thread/primary-green.json")" "['$tmp/primary']" "GR-W: … and keeps a watched one's"
rm -f "$DS" "$XDG_STATE_HOME/thread/primary-green.json"

# GR2: the repair of a diverged primary resets to the Green tip, and waits for content not yet at it
echo gr2 > "$tmp/primary/gr2.txt"; g -C "$tmp/primary" add gr2.txt; g -C "$tmp/primary" commit -qm "local gr2"; L=$(head_of "$tmp/primary")
land gr2.txt gr2; N=$(tip); land gr2b.txt z; green_at "$N" "$O2"
out=$(job --state "$tmp/gr/s2.json")
has "$out" "primary: repaired: reset $(c12 "$L") to the Green tip $(c12 "$N") of origin/master (ahead 1, behind 2: their content is already on origin; backup refs/thread/primary-backup/" \
   "GR2: a diverged primary whose content is on origin resets to the Green tip, never past it"
ok "$(head_of "$tmp/primary")" "$N" "GR2: … HEAD is the Green tip"
P2=$(tip); echo gr2c > "$tmp/primary/gr2c.txt"; g -C "$tmp/primary" add gr2c.txt; g -C "$tmp/primary" commit -qm "local gr2c"
land gr2c.txt gr2c; land gr2d.txt y; green_at "$P2" "$N"
has "$(job --state "$tmp/gr/s2.json")" "primary: diverged (ahead 1, behind 3): repair waits (its content is on origin/master, not yet at the Green tip $(c12 "$P2"))" \
   "GR2: content on origin but not yet at the Green tip: the repair waits"
green_at "$(tip)"; job --state "$tmp/gr/s2.json" >/dev/null; job >/dev/null
ok "$(head_of "$tmp/primary")" "$(tip)" "GR2: (once the Green tip holds it, the repair resets, and the primary is current)"

# GR3: the self-update installs from the Green tip's blobs, not origin's
echo "# gr3" >> "$tmp/seed/$SELF"; commit gr3; G3=$(tip); echo "# gr3 later" >> "$tmp/seed/$SELF"; commit "gr3 later"; green_at "$G3" "$(git -C "$tmp/seed" rev-parse HEAD~2)"
out=$(job --state "$tmp/gr/s3.json")
has "$out" "self-update: the installed bundle now matches the Green tip $(c12 "$G3") of origin/master (installed primary-refresh.py)" "GR3: the self-update installs the Green tip's bundle"
ok "$(tail -1 "$tmp/bin/primary-refresh.py")" "# gr3" "GR3: … its content, not origin's tip's"
real; commit "real again (gr3)"; green_at "$(tip)"; job >/dev/null
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "GR3: (the copy is this tree's script again)"

# GR4: holds: nothing moves, never to origin's tip, and a real pass makes no self-update
S="$tmp/gr/s4.json"; job --state "$S" >/dev/null   # seen
git --git-dir "$OK" update-ref -d refs/thread/green; echo "# gr4" >> "$tmp/seed/$SELF"; commit gr4; H4=$(head_of "$tmp/primary")
out=$(job --state "$S" --now "$(at 0)")
has "$out" "primary: no move: refs/thread/green is gone from origin after it was seen (" "GR4 (a): the ref gone after it was seen: no move"
has "$out" "(never origin's tip)" "GR4 (a): … never origin's tip"
lacks "$out" "self-update" "GR4 (a): … and no self-update line, though origin's bundle differs"
ok "$(head_of "$tmp/primary")|$(sv "$S" "$tmp/primary" kind)" "$H4|green-held" "GR4 (a): HEAD unmoved, the spell green-held"
has "$(sline --state "$S" --now "$(at 1440)")" "primary: no move: refs/thread/green is gone from origin after it was seen" "GR4 (a): … named by stuck at 24 h"
setgreen "$(tip)"; git --git-dir "$OK" config uploadpack.hideRefs refs/thread/green; git -C "$tmp/primary" update-ref refs/thread/fetched/green "$(tip)"
has "$(job --state "$S")" "primary: no move: refs/thread/green is gone from origin after it was seen" "GR4 (b): a ref a fetch cannot bring (hideRefs), a stale fetched copy planted: no move, the copy never read"
ok "$(head_of "$tmp/primary")" "$H4" "GR4 (b): … HEAD unmoved"
git --git-dir "$OK" config --unset uploadpack.hideRefs; git --git-dir "$OK" update-ref -d refs/thread/green
GB="$tmp/bin/skills/_shared/scripts/green-tip.py"; cp "$GB" "$tmp/gr/green-tip.real"
gstub "$GB" hold unreachable "refs/thread/green: origin did not answer (stub)"
out=$(job --state "$S")
has "$out" "primary: fetch failed: refs/thread/green: origin did not answer (stub)" "GR4 (c): an unreachable ref: fetch failed (retried, transient)"
lacks "$out" "self-update" "GR4 (c): … no self-update line"
cp "$tmp/gr/green-tip.real" "$GB"
echo "c4d" >> "$tmp/primary/THREAD.md"; g -C "$tmp/primary" add THREAD.md; g -C "$tmp/primary" commit -qm "📝 docs(thread): close-out"
has "$(job --state "$S" --now "$(at 60)")" "primary: diverged (ahead 1, behind 1): not carried (not landed: no GitHub origin)" "GR4 (d): a diverged primary under the hold: the carry still runs"
g -C "$tmp/primary" reset -q --hard "$H4"; echo e4 > "$tmp/primary/gr4e.txt"; g -C "$tmp/primary" add gr4e.txt; g -C "$tmp/primary" commit -qm "local e4"
land gr4e.txt e4; L4=$(head_of "$tmp/primary"); nb=$(git -C "$tmp/primary" for-each-ref refs/thread/primary-backup/ | grep -c .)
out=$(job --state "$S" --now "$(at 120)")
has "$out" "primary: diverged (ahead 1, behind 2): repair waits (no Green tip to reset to: refs/thread/green is gone from origin after it was seen" "GR4 (e): a landed diverged primary under the hold: the reset waits"
ok "$(head_of "$tmp/primary")|$(git -C "$tmp/primary" for-each-ref refs/thread/primary-backup/ | grep -c .)" "$L4|$nb" "GR4 (e): … HEAD unmoved, no backup ref written"
g -C "$tmp/primary" reset -q --hard "$(tip)"; g -C "$tmp/primary" commit -q --allow-empty -m "local f"
has "$(job --state "$S")" "primary: ahead 1: left to its landing route" "GR4 (f): an ahead primary under the hold reads ahead, as ever"
g -C "$tmp/primary" reset -q --hard HEAD~2; : > "$tmp/primary/.git/index.lock"
has "$(job --state "$S")" "primary: busy: index.lock present" "GR4 (f): … and an index.lock reads busy"
rm -f "$tmp/primary/.git/index.lock"; real; commit "real again (gr4)"; green_at "$(tip)"; job >/dev/null
ok "$(head_of "$tmp/primary")|$(same "$pr" "$tmp/bin/primary-refresh.py")" "$(tip)|same" "GR4: (healed: the primary at the Green tip, the copy this tree's)"

# GR5: a ref moved to origin's untested tip is never followed; gh is asked once per 15 min, never under --dry-run
g -C "$tmp/primary" remote set-url origin git@github.com:o/origin.git; V=$(tip); land gr5.txt five; O5=$(tip)
setgreen "$O5"; grec o/origin "$V"; : > "$LOG_GH"
run --state "$tmp/gr/s5.json" --now "$(at 0)" >/dev/null; out=$(run --state "$tmp/gr/s5.json" --now "$(at 5)")
ok "$(grep -c 'check-runs' "$LOG_GH")" 1 "GR5: two passes 5 min apart: one gh check-runs read (fake gh's runs are named build)"
has "$out" "primary: current at the Green tip $(c12 "$V") (1 behind origin/master: waits on the Green tip)" "GR5: … the unverified ref at origin's tip is not followed: the step back to the recorded commit"
run --state "$tmp/gr/s5.json" --now "$(at 16)" >/dev/null
ok "$(grep -c 'check-runs' "$LOG_GH")" 2 "GR5: 16 min on: asked again"
cp "$THREAD_GREEN_TIP_FILE" "$tmp/gr/rec.before"
out=$(run --state "$tmp/gr/s5.json" --now "$(at 40)" --dry-run)
ok "$(grep -c 'check-runs' "$LOG_GH")|$(same "$tmp/gr/rec.before" "$THREAD_GREEN_TIP_FILE")" "2|same" "GR5: a --dry-run pass asks no gh and leaves the record byte-identical"
g -C "$tmp/primary" remote set-url origin "$OK"; green_at "$O5" "$V"; job >/dev/null

# GR6: a primary pulled by hand past the Green tip is never moved back
land gr6.txt six; G6=$(git -C "$tmp/seed" rev-parse HEAD~1); green_at "$G6"
g -C "$tmp/primary" fetch -q origin; g -C "$tmp/primary" merge -q --ff-only origin/master
out=$(job --state "$tmp/gr/s6.json")
has "$out" "primary: past the Green tip $(c12 "$G6") by 1 (on origin/master): waits on the Green tip" "GR6: pulled by hand to origin's tip: past the Green tip by 1"
ok "$(head_of "$tmp/primary")|$(sv "$tmp/gr/s6.json" "$tmp/primary" kind | grep . || echo None)" "$(tip)|None" "GR6: … unmoved, with no spell"

# GR7: a kept THREAD.md (a landed close-out's copy) never holds the move back
green_at "$(tip)"; job >/dev/null; land THREAD.md n7; N7=$(tip); land THREAD.md n7b; N7b=$(tip); land gr7.txt o; green_at "$N7b"
printf 'n7\n' > "$tmp/primary/THREAD.md"
out=$(job --state "$tmp/gr/s7.json")
has "$out" "primary: moved" "GR7: the Green tip past the landed copy, which it changed again: moved"
has "$out" "to the Green tip" "GR7: … to the Green tip"
ok "$(head_of "$tmp/primary")|$(cat "$tmp/primary/THREAD.md")|$(git -C "$tmp/primary" status --porcelain)" "$N7b|n7b|" "GR7: … THREAD.md is the Green tip's, the tree clean"
land THREAD.md b7; B7=$(tip); land THREAD.md n7c; land gr7b.txt o; green_at "$B7"; printf 'n7c\n' > "$tmp/primary/THREAD.md"
job --state "$tmp/gr/s7.json" >/dev/null
ok "$(head_of "$tmp/primary")|$(cat "$tmp/primary/THREAD.md")|$(git -C "$tmp/primary" status --porcelain)" "$B7|n7c| M THREAD.md" "GR7: a Green tip at an earlier commit that changed THREAD.md: moved there, the landed copy kept"
g -C "$tmp/primary" checkout -q -- THREAD.md; green_at "$(tip)"; job >/dev/null

# GR-T1 / GR-B: the transition: an older copy (origin's tip) installs p54-6's merge M; the new copy then takes the
# bundle back to the Green tip G = M~1, its candidate's dry run accepting a stage built at origin's tip
gstub "$GB" origin "" "origin/master: an older copy's rule"
G=$(tip); green_at "$G"; echo "# gr-t1 mark" >> "$tmp/seed/$SELF"; commit "gr-t1"; M=$(tip)
out=$(job --state "$tmp/gr/st.json")
has "$out" "self-update: the installed bundle now matches origin/master at $(c12 "$M") (installed skills/_shared/scripts/green-tip.py, primary-refresh.py)" \
   "GR-T1: the older rule installs M: M's candidate reads current through its origin arm, never refused"
ok "$(tail -1 "$tmp/bin/primary-refresh.py")|$(same "$root/skills/_shared/scripts/green-tip.py" "$GB")" "# gr-t1 mark|same" "GR-T1: … the bin holds M's script, and the real green-tip.py"
out=$(job --state "$tmp/gr/st.json")
has "$out" "primary: past the Green tip $(c12 "$G") by 1" "GR-B: the new copy: the primary past the Green tip"
has "$out" "self-update: the installed bundle now matches the Green tip $(c12 "$G") of origin/master (installed primary-refresh.py)" "GR-B: … the bundle follows the Green tip back"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "GR-B: … the bin's copy loses M's mark"
out=$(job --state "$tmp/gr/st.json")
lacks "$out" "self-update" "GR-B: a further pass: no self-update line"
ok "$(ls -a "$tmp/bin" | grep -c '^\.stage-')" 0 "GR-B: … and no stage left"

# GR-T2: no step back across p54-6: a Green tip whose green-tip.py reads origin (a pre-p54-6 copy) is refused
real; gstub "$tmp/seed/skills/_shared/scripts/green-tip.py" origin "" "origin/master: an older copy's rule"; commit "gr-t2 old reader"; G2=$(tip)
real; echo "# gr-t2 mark" >> "$tmp/seed/$SELF"; commit "gr-t2"; green_at "$(tip)" "$G2"; job --state "$tmp/gr/st2.json" >/dev/null
ok "$(tail -1 "$tmp/bin/primary-refresh.py")" "# gr-t2 mark" "GR-T2: (the bin at G2+1, marked)"
green_at "$G2"; cp "$tmp/bin/primary-refresh.py" "$tmp/gr/bin.before"
out=$(job --state "$tmp/gr/st2.json")
has "$out" "self-update: the Green tip's bundle at $(c12 "$G2") failed its smoke run (no self-update: current line): the installed copy is kept" \
   "GR-T2: G2's candidate compares with origin's tip and is refused: nothing installs back across p54-6"
ok "$(same "$tmp/gr/bin.before" "$tmp/bin/primary-refresh.py")|$(sv "$tmp/gr/st2.json" self-update kind)|$(sv "$tmp/gr/st2.json" self-update tip)" "same|refused|$G2" \
   "GR-T2: … the bin unchanged, the spell refused at G2"

# GR-T3: an older copy's frozen reading of this candidate (I6's tokens): on an empty record its dry run holds and
# still reads current, through its origin arm, asking no gh
rm -f "$THREAD_GREEN_TIP_FILE"; : > "$LOG_GH"
out=$(cd "$tmp/out" && python3 "$tmp/bin/primary-refresh.py" run --primary "$tmp/primary" --state "$tmp/gr/t3.json" --log "$tmp/gr/t3.log" --now 2026-11-20T10:00:00+11:00 --dry-run 2>&1)
has "$out" "primary-refresh $tmp/primary: no move:" "GR-T3: run --primary --state --log --now --dry-run on an empty record: a no move: line"
has "$out" "primary-refresh $tmp/primary: self-update: current" "GR-T3: … and a self-update: current line"
ok "$(grep -c . "$LOG_GH")" 0 "GR-T3: … asking no gh"
ok "$(python3 -c 'print("no move:".startswith(("fetch failed:", "not a primary checkout:", "broken:", "unreadable")))')" False \
   "GR-T3: no move: starts with none of an older copy's denied prefixes"

# GR-T4: a new copy refuses a candidate whose green-tip.py always holds
real; gstub "$tmp/seed/skills/_shared/scripts/green-tip.py" hold unverified "a stub that always holds"; commit "gr-t4"; green_at "$(tip)"
out=$(job --state "$tmp/gr/st4.json")
has "$out" "failed its smoke run (no move: a stub that always holds" "GR-T4: a candidate whose resolver always holds is refused (no move: is denied)"
real; commit "real again (gr)"; green_at "$(tip)"; job >/dev/null
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")|$(same "$root/skills/_shared/scripts/green-tip.py" "$GB")" "same|same" "GR: (the copy and its resolver this tree's again)"

# GR-R: the pass moves to the commit the resolver verified, never to origin/<d> as another fetch leaves it mid-pass
# (merge-task's in-place refresh, land.sh S4, a cut: this Primary is a self-rollout's twin). The resolver reads
# origin's tip O, moves refs/remotes/origin/master to N (that other fetch: a commit no full suite passed), then answers
# green O. Both checkouts reach O, never N, in origin's words, and the self-update installs nothing from N.
grace() {  # grace <file>: that resolver; the ref moves only while $GR_RACE names N
  cat > "$1" <<'PY'
import os, subprocess
def resolve(repo, branch, **kw):
    ref = "refs/remotes/origin/" + branch
    o = subprocess.run(["git", "-C", str(repo), "rev-parse", ref], capture_output=True, text=True).stdout.strip()
    if os.environ.get("GR_RACE"):
        subprocess.run(["git", "-C", str(repo), "update-ref", ref, os.environ["GR_RACE"]], capture_output=True)
    return {"kind": "green", "target": o, "green": o, "origin": o, "behind": 0, "publishes": True, "verified": True,
            "stepped": False, "fallback": None, "cause": None, "why": "the Green tip %s, 0 behind origin/%s" % (o[:12], branch)}
PY
}
P=$(tip); grace "$tmp/seed/skills/_shared/scripts/green-tip.py"; commit "gr-r resolver"; O=$(tip)
cp -p "$tmp/seed/skills/_shared/scripts/green-tip.py" "$GB"
echo "# gr-r mark" >> "$tmp/seed/$SELF"; g -C "$tmp/seed" commit -qam "gr-r untested"; N=$(tip)
for c in primary agents; do g -C "$tmp/$c" fetch -q "$tmp/seed" master:refs/gr/n; done; g -C "$tmp/seed" reset -q --hard "$O"
ok "$(head_of "$tmp/primary")|$(head_of "$tmp/agents")|$(git --git-dir "$OK" rev-parse master)" "$P|$P|$O" "GR-R: (both checkouts one behind origin's tip O; N on no origin branch)"
out=$(GR_RACE="$N" job --state "$tmp/gr/sr.json")
has "$out" "primary: moved $(c12 "$P")..$(c12 "$O") (1 commits)" "GR-R: the primary moves to O, the commit the resolver read"
ok "$(head_of "$tmp/primary")|$(head_of "$tmp/agents")" "$O|$O" "GR-R: … both checkouts stand at O, never at N"
lacks "$out" "$(c12 "$N")" "GR-R: … no line names N"
lacks "$out" "Green tip" "GR-R: … in origin's words (the Green tip was origin's tip when read)"
lacks "$out" "self-update" "GR-R: … and the self-update reads O's bundle, the installed one: nothing from N"
ok "$(same "$pr" "$tmp/bin/primary-refresh.py")" same "GR-R: … the bin's copy lacks N's mark"
out=$(GR_RACE="$N" job --state "$tmp/gr/sr.json")
has "$out" "primary: current" "GR-R: the next pass, raced again: current at O"
ok "$(head_of "$tmp/primary")|$(head_of "$tmp/agents")" "$O|$O" "GR-R: … neither checkout moves to N"
for c in primary agents; do g -C "$tmp/$c" update-ref -d refs/gr/n; done
real; commit "real again (gr-r)"; green_at "$(tip)"; job >/dev/null
ok "$(head_of "$tmp/primary")|$(same "$pr" "$tmp/bin/primary-refresh.py")|$(same "$root/skills/_shared/scripts/green-tip.py" "$GB")" "$(tip)|same|same" \
   "GR-R: (healed: the primary at the Green tip, the copy and its resolver this tree's)"

# GR-M (p74-1): the master run. The primary's origin is git@github.com:o/origin.git over the fake ssh; V, the recorded
# Green tip, trails origin's tip. An inline gh serves master's newest `full suite` run per endpoint from $GHM (the first
# repos/ argument, / mapped to _; <file>.rc an exit) and logs each argv. Every pass is run(), the checkout copy: no
# prove, self-update, job check or carrier, so the gh sees only the master run's calls.
mkdir -p "$tmp/ghm" "$tmp/ghmd" "$tmp/grm"; export GHM="$tmp/ghmd" LOG_GHM="$tmp/ghm.log"; : > "$LOG_GHM"
cat > "$tmp/ghm/gh" <<'EOF'
#!/usr/bin/env bash
( IFS='|'; printf '%s\n' "$*" ) >> "$LOG_GHM"
ep=; for a in "$@"; do case $a in repos/*) ep=$a; break ;; esac; done
f="$GHM/${ep//\//_}"
[ -f "$f.rc" ] && exit "$(cat "$f.rc")"
[ -f "$f" ] && { cat "$f"; exit 0; }
echo "gh: Not Found (HTTP 404)" >&2; exit 1
EOF
chmod +x "$tmp/ghm/gh"
# ghm <id> <number> <head> <attempt> <failed shard|->: run <number> (concluded failure) as its list, its attempt's jobs
# and its re-run's empty reply: the eight shards passed but two macOS ones cancelled with no steps, or <failed shard>
# failed alone; the publisher skipped
ghm() {
  rm -f "${GHM:?}"/*
  CREATED=$(at 0) python3 - "$GHM" "$@" <<'PY'
import json, os, sys
d, rid, num, head, attempt, failed = sys.argv[1:7]
rid, num, attempt = int(rid), int(num), int(attempt)
def ep(p):
    return os.path.join(d, ("repos/o/origin/" + p).replace("/", "_"))
json.dump({"total_count": 1, "workflow_runs": [{"id": rid, "run_number": num, "run_attempt": attempt, "status": "completed",
           "conclusion": "failure", "head_sha": head, "html_url": "https://github.com/o/origin/actions/runs/%d" % rid,
           "created_at": os.environ["CREATED"]}]},
          open(ep("actions/workflows/full-suite.yml/runs"), "w"))
jobs = []
for i, (o, k) in enumerate((o, k) for o in ("ubuntu-latest", "macos-latest") for k in (1, 2, 3, 4)):
    shard = "%s, shard %d/4" % (o, k)
    c = ("cancelled" if o == "macos-latest" and k in (2, 3) else "success") if failed == "-" else \
        ("failure" if shard == failed else "success")
    jobs.append({"id": 7000 + i, "name": "full suite (%s)" % shard, "status": "completed", "conclusion": c,
                 "steps": [] if c == "cancelled" else [{"name": "Run tests", "conclusion": c}]})
jobs.append({"id": 7008, "name": "publish the Green tip", "status": "completed", "conclusion": "skipped", "steps": []})
json.dump({"total_count": len(jobs), "jobs": jobs}, open(ep("actions/runs/%d/attempts/%d/jobs" % (rid, attempt)), "w"))
open(ep("actions/runs/%d/rerun-failed-jobs" % rid), "w").close()
PY
}
mrp() { PATH="$tmp/ghm:$PATH" run --state "$tmp/grm/s.json" "$@"; }
gwait() { python3 -c 'import json,sys; e=json.load(open(sys.argv[1]))["green"].get(sys.argv[2], {}); print(e.get("causeKind"), e.get("cause"))' "$tmp/grm/primary-green.json" "$tmp/primary" 2>&1; }
greruns() { python3 -c 'import json,sys; print([(x["run"], x["attempt"], x["result"]) for x in json.load(open(sys.argv[1]))["repos"]["o/origin"].get("reruns", [])])' "$THREAD_GREEN_TIP_FILE" 2>&1; }
posts() { grep -c '|POST|' "$LOG_GHM"; }
INFRA="suite never ran to the end (2 jobs cancelled, run again)"
g -C "$tmp/primary" remote set-url origin git@github.com:o/origin.git; V=$(tip); land grm.txt m; OM=$(tip)
setgreen "$V"; grec o/origin "$V"; ghm 50013076445 272 "$OM" 1 -
out=$(mrp --now "$(at 0)")
has "$out" "primary: current at the Green tip $(c12 "$V") (1 behind origin/master: waits on the Green tip)" "GR-M (a): the primary waits at the Green tip"
has "$out" "primary-refresh $tmp/primary: master run: re-ran run 272 (id 50013076445; 2 jobs cancelled; 1 of 2)" \
   "GR-M (a): … master's newest run, two shards never given a runner: re-run, one line"
ok "$(posts)|$(gwait)|$(greruns)" "1|infra $INFRA|[(50013076445, 1, 'made')]" \
   "GR-M (a): … one POST; the wait names its cause; the ledger, in green-tip.json, holds the ask"
mrp --now "$(at 5)" >/dev/null
ok "$(posts)|$(gwait)" "1|infra $INFRA" "GR-M (a): 5 min on, not listed yet: no second POST"
has "$(sline --state "$tmp/grm/s.json" --now "$(at 130)")" "(since $(at 0 | cut -c1-16)): $INFRA" "GR-M (a): stuck's 2 h line appends the cause"
ok "$(stk --state "$tmp/grm/s.json" --now "$(at 130)" | python3 -c 'import json,sys; w=json.load(sys.stdin)["waits"][0]; print(w["causeKind"], w["cause"])')" \
   "infra $INFRA" "GR-M (a): … and its waits row carries cause and causeKind"
: > "$LOG_GHM"; mrp --now "$(at 10)" --dry-run >/dev/null
ok "$(grep -c . "$LOG_GHM")" 0 "GR-M (a): a --dry-run pass asks no gh"
echo 1 > "$GHM/repos_o_origin_actions_workflows_full-suite.yml_runs.rc"; mrp --now "$(at 15)" >/dev/null
ok "$(gwait)" "infra $INFRA" "GR-M (a): a list read that fails leaves the cause as it was"
ghm 50013076445 272 "$OM" 2 "macos-latest, shard 3/4"; : > "$LOG_GHM"; mrp --now "$(at 20)" >/dev/null
ok "$(posts)|$(gwait)" "0|red suite red (run 272, attempt 2: full suite (macos-latest, shard 3/4))" \
   "GR-M (b): its re-run meets a real failure: red, never re-run, the wait says so"
land grm2.txt p; OP=$(tip); ghm 50013076446 273 "$OP" 1 -
g -C "$tmp/primary" fetch -q origin; g -C "$tmp/primary" merge -q --ff-only origin/master; : > "$LOG_GHM"
out=$(mrp --now "$(at 30)")
has "$out" "primary: past the Green tip $(c12 "$V") by 2 (on origin/master): waits on the Green tip" "GR-M (c): pulled by hand past the Green tip"
ok "$(grep -c '|POST|repos/o/origin/actions/runs/50013076446/rerun-failed-jobs' "$LOG_GHM")|$(posts)" "1|1" \
   "GR-M (c): … the Green tip still trails origin: the newest run is re-run all the same"
ok "$(stk --state "$tmp/grm/s.json" --now "$(at 30)" | python3 -c 'import json,sys; print(json.load(sys.stdin)["waits"])')" "[]" \
   "GR-M (c): … with no waits entry (a primary past the Green tip waits on nothing)"
mrp --now "$(at 35)" >/dev/null
ok "$(posts)" 1 "GR-M (c): a second past pass asks nothing: the ledger lives in green-tip.json, not the wait"
ghm 50013076446 273 "$OP" 2 -; mrp --now "$(at 36)" >/dev/null; ghm 50013076446 273 "$OP" 3 -
has "$(mrp --now "$(at 96)")" "master run: re-ran run 273 (id 50013076446; 2 jobs cancelled; ask 3, one an hour)" \
   "GR-M (c): … both prompt re-runs spent, an hour on: asked again, its line never says 3 of 2 (p83-7)"
setgreen "$OP"; grec o/origin "$OP"; : > "$LOG_GHM"
has "$(mrp --now "$(at 100)")" "primary: current" "GR-M (d): the Green tip catches up"
ok "$(grep -c . "$LOG_GHM")" 0 "GR-M (d): … no gh call"
g -C "$tmp/primary" remote set-url origin "$OK"; green_at "$(tip)"; job >/dev/null

ok "$(ls -a "$tmp/bin" | grep -c '^\.stage-')" 0 "no stage is left beside the copy"
exit $fail
