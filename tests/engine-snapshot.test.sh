#!/usr/bin/env bash
# skills/_shared/scripts/engine-snapshot.py: a rollout runs on its Engine snapshot (ADR 0043, p29-1;
# skills/_shared/engine-snapshot.md).
#   S1-S8  cut: a detached, locked worktree at origin's fresh tip (no Green tip published); the Primary's own state never reaches it; an
#          unreachable origin; a version-cache copy (nested in an unrelated repo, through a symlink; and bare) has no
#          git Primary and fetches nothing; a tip without the script; a nested home; a squatter; two cuts at one tip
#   A1-A3  adopt: the two stamps below protocol_version:, idempotent, ~/-form; refused from the Primary and on an
#          archived note; a Reinstate move rewrites them in place and logs it under ## Notes
#   A4     adopt and leg.py copies (schedule S5) keep both stamps in either order and interleaved; copies exits 6
#          naming the adopt when a stamp it read is gone from the note it leaves (p63-6)
#   R1-R4  resolve: the hand-over is tied to the rendered text's git `ident` prose id, never a disk hash; no
#          protocol_version read; a moved Primary changes nothing a stamped note runs; unusable snapshots; the
#          unstamped root (the Primary, or a cache copy's own realpath); an archived note whose snapshot is gone
#   M1     the move rule: a hard pause moves, a sign-off pause never does (and cuts nothing), a serial chain moves only
#          after a `stopped` close, until its next Leg begins; an unstamped note is stamped at the same parallel moment
#          and at a serial chain's first Leg or first after any close, never mid-Leg (a take-over) nor with no git
#          Primary; an Engine catch-up's open line (paused_for: catch-up, a serial take with no Leg open) moves, its
#          made or closed one never
#   M2     the held move (p72-13): move-held on a chain held behind another and on one all done whose Complete never ran
#          writes both stamps and one ## Notes line; a live Leg, an archived note and a repeat are refused, nothing cut or
#          written; the rest of the rule is one table over held_move; forward only, read under the Leg lock; `stops`'
#          engines[]
#   G1-G3b the guards: every wrong-root CLI refuses with `engine-snapshot:` and writes nothing (a task-keyed
#          reconcile-rollout verb with --rollout left off, and reconcile's stdin rows, included); the exemptions
#          (`join` and prove among them, ADR 0078 d6 and d1);
#          file-followup after Complete, and the retire race closed by the archived grace and close's re-resolve
#   G4     schedule step 6's defer of a Pre-flight leaver (ADR 0047): refused from this run's root, then run from
#          the prior's root before its carry, which carries only the rest; step 6's flags only
#   K1     rollouts.toml's schema: a newer file's unknown key is ignored by an older reader, a typo still refused
#   T1-T2  retire: the keep-list, the archived grace, an unreadable Archive, no Archive, no git Primary
#   H1     ADR 0031's hold: only an unsnapshotted running rollout holds; a snapshot stands for its Primary; a cache
#          copy holds nothing
#   C1-C5  the cut at the Green tip (ADR 0084 d1, p54-6): the Green tip one behind origin's tip; cut --at by hand (an
#          off-branch commit and a non-commit refused); an unverified ref at origin's tip steps back; a vanished ref
#          cuts the recorded verified commit; nothing recorded is exit 3 naming cut --at, nothing cut
# Hermetic: HOME, the global git config, the vault, the events dir, the note locks and the canary's state are temp;
# origin is a local bare repo seeded from this tree's files (tracked and new, never ignored), so nothing reaches the
# network. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME GIT_SSH_COMMAND
root=$(pwd -P)

T=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
T=$(cd "$T" && pwd -P)
trap 'chmod -R u+rwX "$T" 2>/dev/null; rm -rf "$T"' EXIT
export HOME="$T/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$T/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid
git config --global init.defaultBranch master; git config --global advice.detachedHead false
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$T/events}"   # the Run record (run_record.py) stays in temp
export THREAD_NOTE_LOCK_DIR="$T/note-locks" THREAD_GIT_ENV_DIR="$T/git-env" THREAD_LEG_LOCK_DIR="$T/leg-locks"
export THREAD_VERIFY_SLOTS_DIR="$T/verify-slots" TMPDIR="$T/tmp"
export THREAD_HEAT_LEVEL=0   # the Heat hold's reading, pinned: a hot Mac never flips an assertion
mkdir -p "$TMPDIR" "$T/bin"
printf '#!/bin/sh\necho "gh $*" >> "%s/gh.log"\nexit 1\n' "$T" > "$T/bin/gh"; chmod +x "$T/bin/gh"
export PATH="$T/bin:$PATH"
export MERGE_TASK_CHECK_INTERVAL=0 MERGE_TASK_STATE_INTERVAL=0 MERGE_TASK_CONFIRM_INTERVAL=0 \
       MERGE_TASK_READ_INTERVAL=0 MERGE_TASK_READ_TRIES=1 MERGE_TASK_HEAD_LAG_INTERVAL=0
TASKS="$HOME/repos/obsidian/Work/Tasks"; mkdir -p "$TASKS/Archive/Rollouts"
NOW=2026-10-26T10:00:00Z

hasnt() { case "$1" in *"$2"*) ok n y "$3";; *) ok y y "$3";; esac; }
# es <root> <verb> [args...] → $out $err $rc: that root's engine-snapshot.py
es() { local r="$1"; shift; python3 "$r/skills/_shared/scripts/engine-snapshot.py" "$@" > "$T/out" 2> "$T/err"; rc=$?
  out=$(cat "$T/out"); err=$(cat "$T/err"); }
# j <python expr over d>: a field of the last JSON on $out (strings bare, the rest as JSON)
j() { printf '%s' "$out" | python3 -c 'import json, sys
try:
    d = json.load(sys.stdin)
    v = eval(sys.argv[1], {"d": d})
except Exception as e:
    print("<%s>" % type(e).__name__); sys.exit(0)
print(v if isinstance(v, str) else json.dumps(v))' "$1"; }
# py <root> <script rel> [args...] → $out $err $rc
py() { local r="$1" s="$2"; shift 2; python3 "$r/$s" "$@" > "$T/out" 2> "$T/err" < /dev/null; rc=$?
  out=$(cat "$T/out"); err=$(cat "$T/err"); }
mtime() { python3 -c 'import os, sys; print(int(os.stat(sys.argv[1]).st_mtime))' "$1"; }
setmtime() { python3 -c 'import os, sys; t = float(sys.argv[2]); os.utime(sys.argv[1], (t, t))' "$1" "$2"; }
iso() { python3 -c 'import sys, datetime; print(datetime.datetime.fromtimestamp(float(sys.argv[1]), datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))' "$1"; }
embedded() { grep -o '\$Id: [0-9a-f]* \$' "$1" | head -1 | sed 's/^\$Id: //; s/ \$$//'; }

# seed <dir>: this tree's plugin files, tracked and new (never ignored), as they are on disk, so a file not yet
# `git add`ed (engine-snapshot.py itself while it was written) reaches the fixture origin; no __pycache__.
seed() {
  local d="$1"
  mkdir -p "$d"
  if git -C "$root" rev-parse --show-toplevel >/dev/null 2>&1; then
    git -C "$root" ls-files -z --cached --others --exclude-standard -- skills hooks .claude-plugin .gitattributes \
      | (cd "$root" && python3 -c 'import os, shutil, sys
for p in sys.stdin.buffer.read().split(b"\0"):
    p = p.decode()
    if not p or not os.path.isfile(p) or "__pycache__" in p.split("/"):
        continue
    dst = os.path.join(sys.argv[1], p)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(p, dst)' "$d")
  else
    local p; for p in skills hooks .claude-plugin .gitattributes; do [ -e "$root/$p" ] && cp -R "$root/$p" "$d/"; done
    find "$d" -name __pycache__ -prune -exec rm -rf {} +
  fi
}

# The origin and its one writer W; the Primary P is a clone of it at $T/tools/plug.
ORIGIN="$T/srv/plug.git"; W="$T/work"
git init -q --bare -b master "$ORIGIN"; git clone -q "$ORIGIN" "$W" 2>/dev/null
seed "$W"; git -C "$W" add -A; git -C "$W" commit -qm v1; git -C "$W" push -q origin master
# push <file> <line>: a commit on origin's master
push() { mkdir -p "$(dirname "$W/$1")"; printf '%s\n' "$2" >> "$W/$1"; git -C "$W" add -A; git -C "$W" commit -qm "edit $1"
  git -C "$W" push -q origin master; }
tip() { git --git-dir "$ORIGIN" rev-parse refs/heads/master; }
mkdir -p "$T/tools"; git clone -q "$ORIGIN" "$T/tools/plug"; P="$T/tools/plug"; H="$T/tools/plug-snapshots"
# The target repo the notes' Project root names: its origin a local bare repo on a github.com/o/r path.
TSRV="$T/tsrv/github.com/o/r.git"; git init -q --bare -b master "$TSRV"
git clone -q "$TSRV" "$T/target" 2>/dev/null; git -C "$T/target" commit -q --allow-empty -m base; git -C "$T/target" push -q origin master

# ro <name> [frontmatter line]...: a parallel rollout note in $TASKS (protocol 5, Project root $T/target); $BODY
# goes at its end. sro: the same, serial, with a one-row Queue in $T/launch and $BODY (its Leg log) after it; $SURF
# (default ext:x) is its one surface, so a chain that begins a Leg can stand clear of the others' holds.
ro() { local f="$TASKS/$1.md"; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n'; local l; for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s`\n\n%s' "$T/target" "${BODY:-}"; } > "$f"; }
mkdir -p "$T/launch"
sro() { local n="$1" s="${SURF:-ext:x}"; shift
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprojects:\n  - "[[Demo]]"\nprotocol_version: 5\n'
    local l; for l in "$@"; do printf '%s\n' "$l"; done
    printf -- 'shape: serial\nchain_copies: []\nsurfaces:\n  - "%s"\n---\n\n## Notes\n\nA chain.\n\n## Queue\n\n' "$s"
    printf -- '| # | Task | Launch | Surfaces |\n|---|---|---|---|\n| 1 | [[%s-t1\\|%s-t1]] | `cc-demo` from `%s` | `%s` |\n' "$n" "$n" "$T/launch" "$s"
    printf -- '\n## Post-rollout\n\nRollout-specific items go here:\n\n\n%s' "${BODY:-}"; } > "$TASKS/$n.md"
  printf -- '---\ntags: [task]\nstatus: open\nprojects:\n  - "[[Demo]]"\nrollout: "[[%s]]"\n---\n\n## Notes\n\nDo it.\n' "$n" > "$TASKS/$n-t1.md"; }
fmv() { python3 -c 'import re, sys
t = open(sys.argv[1]).read().split("\n---\n", 1)[0]
m = re.search(r"^" + re.escape(sys.argv[2]) + r":[ \t]*(.*)$", t, re.M)
print(m.group(1).strip() if m else "<none>")' "$1" "$2"; }
# The snapshot dirs under $H, as one sorted line
snaps() { ls "$H" 2>/dev/null | grep -E '^[0-9a-f]{12}$' | tr '\n' ' '; }

# ════ S4: a version-cache copy has no git Primary, so cut fetches nothing ═══════════════════════════════════════
echo "== S4"
CC="$T/claude-config"; git init -q "$CC"; git -C "$CC" remote add origin "$T/nowhere.git"
CACHE="$CC/plugins/cache/thread/thread/9.9.9"; mkdir -p "$CACHE"
cp -R "$W/skills" "$W/hooks" "$W/.claude-plugin" "$CACHE/"
LINKDIR="$HOME/.claude-profiles/p/plugins/cache/thread/thread"; mkdir -p "$LINKDIR"; ln -s "$CACHE" "$LINKDIR/9.9.9"
CL="$LINKDIR/9.9.9"
es "$CL" cut --verb execute
ok "$rc|$out" "4|" "S4a: cut from a cache copy nested in another repo, through a symlink → exit 4, stdout empty"
has "$err" "no git Primary (the plugin root is not its work tree's toplevel (a version-cache install))" "S4a: … the stderr reason"
ok "$(find "$T" -name '*-snapshots' -type d | wc -l | tr -d ' ')" 0 "S4a: … no *-snapshots directory anywhere (no fetch: exit 4, never 2)"
BARE="$T/cache"; mkdir -p "$BARE"; cp -R "$W/skills" "$W/hooks" "$W/.claude-plugin" "$BARE/"
es "$BARE" cut
ok "$rc|$out" "4|" "S4b: cut from a bare cp -R copy → exit 4, stdout empty"

# ════ S1: cut from the Primary ══════════════════════════════════════════════════════════════════════════════════
echo "== S1"
V1=$(tip)
es "$P" cut --verb execute --tasks-dir "$TASKS"
ok "$rc" 0 "S1: cut from the Primary → 0"
S1="$H/${V1:0:12}"
ok "$(j 'd["snapshot"]')|$(j 'd["sha"]')|$(j 'd["reused"]')|$(j 'd["primary"]')|$(j 'd["default"]')" \
   "$S1|$V1|false|$P|master" "S1: … the snapshot at <primary>-snapshots/<sha12>, origin's tip, fresh, on master"
ok "$(git -C "$S1" rev-parse HEAD)|$(git -C "$S1" symbolic-ref -q HEAD || echo detached)" "$V1|detached" "S1: … detached at the tip"
ok "$(git -C "$P" worktree list --porcelain | grep -A4 "^worktree $S1\$" | grep -c '^locked thread Engine snapshot (ADR 0043)$')" 1 \
   "S1: … locked with the snapshot reason"
X=$(embedded "$S1/skills/execute/SKILL.md")
ok "$X" "$(git -C "$S1" rev-parse HEAD:skills/execute/SKILL.md)" "S1: … its execute SKILL.md carries \$Id: <its blob id> \$ (git ident)"
ok "$(j 'd["prose"]["rootId"]')|$(j 'd["prose"]["identical"]')" "$X|false" "S1: … prose.rootId is that id; no --prose-id is never identical"
ok "$([ -f "$H/.cut/${V1:0:12}" ] && echo y)" y "S1: … its .cut marker"
ok "$(git -C "$P" status --porcelain)" "" "S1: … the Primary's tree untouched"
ok "$(j 'd["from"]')|$(j 'd["green"]')|$(j 'd["origin"]')" "origin|null|$V1" "S1: … from origin: a repo that publishes no Green tip cuts origin's tip"

# ════ S2: the Primary's own state never reaches a snapshot ══════════════════════════════════════════════════════
echo "== S2"
git -C "$P" checkout -q -b feature; echo local > "$P/local.txt"; git -C "$P" add local.txt; git -C "$P" commit -qm unpushed
echo dirty >> "$P/hooks/hooks.json"
push notes/v2.txt v2; V2=$(tip)      # origin moves; the Primary's origin/master is now stale
phead=$(git -C "$P" rev-parse HEAD)
es "$P" cut --tasks-dir "$TASKS"
S2="$H/${V2:0:12}"
ok "$rc|$(j 'd["sha"]')" "0|$V2" "S2: a stale origin/master in the Primary → the cut fetches and snapshots origin's new tip"
ok "$([ -e "$S2/local.txt" ] && echo y || echo n)|$(git -C "$S2" status --porcelain)" "n|" "S2: … no unpushed commit, no dirty file in it"
ok "$(git -C "$P" rev-parse HEAD)|$(git -C "$P" symbolic-ref --short HEAD)|$(tail -1 "$P/hooks/hooks.json")" "$phead|feature|dirty" \
   "S2: … the Primary's branch, commit and dirty file untouched"
git -C "$P" checkout -q -- hooks/hooks.json; git -C "$P" checkout -q master; git -C "$P" merge -q --ff-only origin/master

# ════ S3: an unreachable origin ═════════════════════════════════════════════════════════════════════════════════
echo "== S3"
mkdir -p "$T/s3"; git clone -q "$ORIGIN" "$T/s3/plug"; git -C "$T/s3/plug" remote set-url origin "$T/nowhere.git"
es "$T/s3/plug" cut
ok "$rc|$out" "2|" "S3: an unreachable origin → exit 2, stdout empty"
ok "$([ -e "$T/s3/plug-snapshots" ] && echo made || echo none)" none "S3: … nothing created"

# ════ S5: a tip without the script ══════════════════════════════════════════════════════════════════════════════
echo "== S5"
mkdir -p "$T/s5"; git clone -q --bare "$ORIGIN" "$T/s5/plug.git"; git clone -q "$T/s5/plug.git" "$T/s5/plug"
git clone -q "$T/s5/plug.git" "$T/s5/w"; git -C "$T/s5/w" rm -q skills/_shared/scripts/engine-snapshot.py
git -C "$T/s5/w" commit -qm "drop the script"; git -C "$T/s5/w" push -q origin master
es "$T/s5/plug" cut
ok "$rc|$out" "3|" "S5: origin's tip lacks engine-snapshot.py → exit 3"
has "$err" "predates Engine snapshots" "S5: … says why"
ok "$([ -e "$T/s5/plug-snapshots" ] && echo made || echo none)" none "S5: … nothing created"

# ════ S6: a home inside another work tree ═══════════════════════════════════════════════════════════════════════
echo "== S6"
git init -q "$T/outer"; git clone -q "$ORIGIN" "$T/outer/plug"
es "$T/outer/plug" cut
ok "$rc|$out" "3|" "S6: <primary>-snapshots would sit in an outer work tree that tracks it → exit 3"
ok "$([ -e "$T/outer/plug-snapshots" ] && echo made || echo none)" none "S6: … nothing created"
echo 'plug-snapshots/' > "$T/outer/.gitignore"
# p39-22: a stub default-branch.sh records the budget the cut hands it, under an exported 999
printf '#!/usr/bin/env bash\necho "${DEFAULT_BRANCH_TIMEOUT:-unset}" > "%s"\necho master\n' "$T/db.budget" \
  > "$T/outer/plug/skills/execute/scripts/default-branch.sh"
DEFAULT_BRANCH_TIMEOUT=999 es "$T/outer/plug" cut
ok "$rc" 0 "S6 control: the outer tree ignores it → 0"
ok "$(cat "$T/db.budget" 2>/dev/null)" 30 \
  "S6 control: … default-branch.sh is handed its 30 s bound, whatever the caller exported (inside the cut's 60 s KILL)"

# ════ S7: a squatter at <home>/<sha12> ══════════════════════════════════════════════════════════════════════════
echo "== S7"
push notes/v3.txt v3; V3=$(tip); mkdir -p "$H/${V3:0:12}"; echo mine > "$H/${V3:0:12}/keep.txt"
es "$P" cut
ok "$rc" 3 "S7: a directory already at <home>/<sha12> that is no snapshot → exit 3"
has "$err" "move it aside" "S7: … the remedy"
ok "$(cat "$H/${V3:0:12}/keep.txt")" mine "S7: … the squatter untouched"
rm -rf "$H/${V3:0:12}"

# ════ S8: two concurrent cuts at one tip ════════════════════════════════════════════════════════════════════════
echo "== S8"
python3 "$P/skills/_shared/scripts/engine-snapshot.py" cut > "$T/c1" 2>/dev/null & c1=$!
python3 "$P/skills/_shared/scripts/engine-snapshot.py" cut > "$T/c2" 2>/dev/null & c2=$!
wait "$c1"; r1=$?; wait "$c2"; r2=$?
S3S="$H/${V3:0:12}"
ok "$r1|$r2" "0|0" "S8: two cuts at one tip both exit 0"
ok "$( (out=$(cat "$T/c1"); j 'd["reused"]'; out=$(cat "$T/c2"); j 'd["reused"]') | sort | tr '\n' ' ')" "false true " \
   "S8: … one creates, the other reuses"
ok "$( (out=$(cat "$T/c1"); j 'd["snapshot"]'; out=$(cat "$T/c2"); j 'd["snapshot"]') | sort -u)" "$S3S" "S8: … one snapshot"

# ════ A1-A3: adopt ══════════════════════════════════════════════════════════════════════════════════════════════
echo "== A1"
ro a1
es "$S3S" adopt --rollout "$TASKS/a1.md"
ok "$rc|$(j 'd["changed"]')|$(j 'd["from"]')|$(j 'd["sha"]')" "0|true|null|$V3" "A1: adopt from a snapshot → stamped, no move"
ok "$(sed -n '4,6p' "$TASKS/a1.md" | tr '\n' '|')" "protocol_version: 5|engine_snapshot: \"$S3S\"|engine_sha: $V3|" \
   "A1: … the two stamps just below protocol_version:"
cp "$TASKS/a1.md" "$T/a1.before"
es "$S3S" adopt --rollout a1 --tasks-dir "$TASKS"
ok "$rc|$(j 'd["changed"]')" "0|false" "A1: a second adopt (by slug) → changed false"
cmp -s "$TASKS/a1.md" "$T/a1.before"; ok "$?" 0 "A1: … the note byte-equal"
# ~/-form: a Primary under HOME stamps its snapshot as ~/…
mkdir -p "$HOME/repos/tools"; git clone -q "$ORIGIN" "$HOME/repos/tools/hplug"
es "$HOME/repos/tools/hplug" cut; HS=$(j 'd["snapshot"]')
ro a1h; es "$HS" adopt --rollout "$TASKS/a1h.md"
ok "$(fmv "$TASKS/a1h.md" engine_snapshot)" "\"~/repos/tools/hplug-snapshots/${V3:0:12}\"" "A1: a snapshot under HOME is stamped in ~/-form"
es "$P" resolve --rollout "$TASKS/a1h.md"
ok "$rc|$(j 'd["root"]')" "0|$HS" "A1: … and resolves with the current HOME"

echo "== A2"
ro a2; cp "$TASKS/a2.md" "$T/a2.before"
es "$P" adopt --rollout "$TASKS/a2.md"
ok "$rc" 2 "A2: adopt from the Primary → exit 2"
cmp -s "$TASKS/a2.md" "$T/a2.before"; ok "$?" 0 "A2: … nothing written"
cp "$TASKS/a2.md" "$TASKS/Archive/Rollouts/a2x.md"; cp "$TASKS/a2.md" "$T/a2x.before"
es "$S3S" adopt --rollout "$TASKS/Archive/Rollouts/a2x.md"
ok "$rc" 2 "A2: adopt on an archived note → exit 2"
cmp -s "$TASKS/Archive/Rollouts/a2x.md" "$T/a2x.before"; ok "$?" 0 "A2: … nothing written"
rm -f "$TASKS/Archive/Rollouts/a2x.md"

echo "== A3"
push notes/v4.txt v4; V4=$(tip)
es "$P" cut; S4S=$(j 'd["snapshot"]')
es "$S4S" adopt --rollout "$TASKS/a1.md" --now "$NOW"
ok "$rc|$(j 'd["changed"]')|$(j 'd["from"]')" "0|true|$V3" "A3: adopt from a newer snapshot → a move from the old sha"
ok "$(sed -n '5,6p' "$TASKS/a1.md" | tr '\n' '|')" "engine_snapshot: \"$S4S\"|engine_sha: $V4|" "A3: … the stamps rewritten in place"
ok "$(grep -c '^engine_s' "$TASKS/a1.md")" 2 "A3: … no second stamp line"
ok "$(grep -c "^- 2026-10-26T10:00.* engine snapshot moved at reinstate: ${V3:0:12} → ${V4:0:12} (ADR 0043)\$" "$TASKS/a1.md")" 1 \
   "A3: … the move logged under ## Notes"

echo "== A4"
# p63-6: schedule S5's adopt then `leg.py copies` on a never-copied chain note keeps both stamps under each interleaving
# the code allows (copies takes the Leg lock, adopt does not; each saves through Note.save's lock and journal), and
# copies exits 6 when the note it leaves has lost a stamp it read. inproc <leg|es> <note> <hook>: that verb run in
# this process from $S3S, the hook (a shell line) run just before its note save, so it lands between read and save.
cat > "$T/a4.py" <<'PY'
import importlib.util, subprocess, sys
which, root, note, tasks, hook = sys.argv[1:6]
def load(name, rel):
    spec = importlib.util.spec_from_file_location(name, root + rel)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m
if which == "leg":
    m = load("leg_a4", "/skills/execute/scripts/leg.py")
    orig = m.save
    def save(ctx, n):
        subprocess.run(hook, shell=True, check=True)
        return orig(ctx, n)
    m.save = save
    sys.exit(m.main(["copies", "--rollout", note, "--tasks-dir", tasks, "--session", "s1"]))
m = load("es_a4", "/skills/_shared/scripts/engine-snapshot.py")
load_rr = m._load_rr
def _load_rr():
    rr = load_rr()
    orig = rr.Note.save
    def save(self, *a, **k):
        subprocess.run(hook, shell=True, check=True)
        return orig(self, *a, **k)
    rr.Note.save = save
    return rr
m._load_rr = _load_rr
sys.exit(m.main(["adopt", "--rollout", note]) or 0)
PY
inproc() { (cd "$T/launch" && python3 "$T/a4.py" "$1" "$S3S" "$TASKS/$2.md" "$TASKS" "$3") > "$T/out" 2> "$T/err"; rc=$?
  out=$(cat "$T/out"); err=$(cat "$T/err"); }
legc() { (cd "$T/launch" && python3 "$S3S/skills/execute/scripts/leg.py" copies --rollout "$TASKS/$1.md" --tasks-dir "$TASKS" \
  --session s1) > "$T/out" 2> "$T/err" < /dev/null; rc=$?; out=$(cat "$T/out"); err=$(cat "$T/err"); }
nocc() { sro "$1"; python3 -c 'import sys; p = sys.argv[1]; t = open(p).read()
open(p, "w").write(t.replace("chain_copies: []\n", "", 1))' "$TASKS/$1.md"; }   # S5's note: no chain_copies: yet
stamps() { echo "$(fmv "$TASKS/$1.md" engine_snapshot)|$(fmv "$TASKS/$1.md" engine_sha)|$(fmv "$TASKS/$1.md" chain_copies)"; }
ADOPT="python3 '$S3S/skills/_shared/scripts/engine-snapshot.py' adopt --rollout"
nocc a4a; es "$S3S" adopt --rollout "$TASKS/a4a.md"; legc a4a
ok "$rc|$(stamps a4a)" "0|\"$S3S\"|$V3|[]" "A4: adopt, then copies (S5's order) → both stamps kept, chain_copies: [] stamped"
nocc a4b; inproc leg a4b "$ADOPT '$TASKS/a4b.md' > /dev/null"
ok "$rc|$(stamps a4b)" "0|\"$S3S\"|$V3|[]" "A4: adopt lands between copies' read and its save → both stamps kept"
nocc a4c; inproc es a4c "cd '$T/launch' && python3 '$S3S/skills/execute/scripts/leg.py' copies --rollout '$TASKS/a4c.md' --tasks-dir '$TASKS' > /dev/null"
ok "$rc|$(stamps a4c)" "0|\"$S3S\"|$V3|[]" "A4: copies lands between adopt's read and its save → both stamps kept"
# the guard: a writer outside the journal drops the stamps while copies runs
nocc a4d; es "$S3S" adopt --rollout "$TASKS/a4d.md"
inproc leg a4d "python3 -c 'import re, sys; p = sys.argv[1]; t = open(p).read(); open(p, \"w\").write(re.sub(r\"(?m)^engine_s\\w+:.*\\n\", \"\", t))' '$TASKS/a4d.md'"
ok "$rc|$(j 'd["exit"]')|$(j 'd["lost"]')|$(stamps a4d)" '6|6|["engine_snapshot", "engine_sha"]|<none>|<none>|[]' \
   "A4: a stamp lost while copies ran → exit 6, naming both keys"
has "$err" "engine-snapshot.py adopt --rollout $TASKS/a4d.md" "A4: … and the adopt that re-stamps it"
has "$err" "$S3S/skills/_shared/scripts/" "A4: … from the snapshot the note named"

# ════ R1: the hand-over is tied to the rendered text ════════════════════════════════════════════════════════════
echo "== R1"
git -C "$P" merge -q --ff-only origin/master
X1=$(embedded "$P/skills/execute/SKILL.md")          # the session renders v1
push skills/execute/SKILL.md "A v2 line."; V5=$(tip)   # v2 lands on origin
git -C "$P" pull -q --ff-only                          # the Primary pulls v2
X2=$(embedded "$P/skills/execute/SKILL.md")
ok "$([ -n "$X1" ] && [ -n "$X2" ] && [ "$X1" != "$X2" ] && echo y)" y "R1: v1 and v2 carry different prose ids"
es "$P" cut --verb execute --prose-id "$X1"; B=$(j 'd["snapshot"]')
ok "$(j 'd["sha"]')|$(j 'd["prose"]["identical"]')" "$V5|false" "R1: cut B at v2; the v1 render is not identical (cut's rule)"
ro r1; es "$B" adopt --rollout "$TASKS/r1.md"
es "$P" resolve --rollout "$TASKS/r1.md" --verb execute --prose-id "$X1"
ok "$rc|$(j 'd["root"]')|$(j 'd["same"]')|$(j 'd["prose"]["identical"]')" "0|$B|false|false" "R1: resolve with the v1 id → root B, not identical"
es "$P" resolve --rollout "$TASKS/r1.md" --verb execute --prose-id "$X2"
ok "$(j 'd["prose"]["rootId"]')|$(j 'd["prose"]["identical"]')" "$X2|true" "R1: … with the v2 id → identical"
es "$P" resolve --rollout "$TASKS/r1.md" --verb execute
ok "$(j 'd["prose"]["identical"]')" false "R1: … no id → not identical"
es "$P" resolve --rollout "$TASKS/r1.md" --verb execute --prose-id '$Id$'
ok "$(j 'd["prose"]["identical"]')" false "R1: … a bare \$Id\$ is no id"
printf 'An edit under the same id line.\n' >> "$P/skills/execute/SKILL.md"
es "$P" resolve --rollout "$TASKS/r1.md" --verb execute --prose-id "$X2"
ok "$(j 'd["prose"]["identical"]')" false "R1: … an edit to the Primary's copy under the X2 line → not identical"
git -C "$P" checkout -q -- skills/execute/SKILL.md
es "$B" resolve --rollout "$TASKS/r1.md" --verb execute --prose-id "$X2"
ok "$(j 'd["same"]')|$(j 'd["prose"]["identical"]')" "true|true" "R1: from B: same and identical"
es "$P" cut --verb execute --prose-id "$X2"
ok "$(j 'd["reused"]')|$(j 'd["prose"]["identical"]')" "true|true" "R1: cut at the same tip reuses B; the v2 id is identical"

# ════ R2-R4 ═════════════════════════════════════════════════════════════════════════════════════════════════════
echo "== R2"
sed 's/^protocol_version: 5$/protocol_version: 99/' "$TASKS/r1.md" > "$TASKS/r2.md"
es "$P" resolve --rollout "$TASKS/r2.md"
ok "$rc|$(j 'd["root"]')" "0|$B" "R2: protocol_version: 99 resolves the same (resolve never reads it)"

echo "== R3"
push notes/v6.txt v6; git -C "$P" pull -q --ff-only; git -C "$P" checkout -q -b elsewhere; echo moved >> "$P/hooks/hooks.json"
es "$P" resolve --rollout "$TASKS/r1.md"
ok "$rc|$(j 'd["root"]')|$(j 'd["sha"]')" "0|$B|$V5" "R3: a pulled, branched, dirty Primary → root is still the snapshot"
ok "$(j 'd["primary"]')|$(j 'd["ahead"]')|$(j 'd["behind"]')" "$P|0|1" "R3: … the snapshot's own counts against the Primary's HEAD (0 ahead, 1 behind it)"
py "$B" skills/execute/scripts/reconcile-rollout.py touched-phases --rollout "$TASKS/r1.md" --tasks-dir "$TASKS"
hasnt "$err" "engine-snapshot:" "R3: … the guards from the snapshot still pass"
git -C "$P" checkout -q -- hooks/hooks.json; git -C "$P" checkout -q master

echo "== R4"
ro r4g 'engine_snapshot: "'"$H"'/000000000000"' "engine_sha: $V5"
es "$P" resolve --rollout "$TASKS/r4g.md"
ok "$rc|$out" "3|" "R4: a live note whose snapshot is gone → exit 3, stdout empty"
has "$err" "is gone: restore it at its sha" "R4: … the reason and the remedy"
ro r4m "engine_snapshot: \"$B\"" "engine_sha: $V4"
es "$P" resolve --rollout "$TASKS/r4m.md"
ok "$rc" 3 "R4: a snapshot not at the stamped sha → exit 3"; has "$err" "is moved (HEAD ${V5:0:12}, not ${V4:0:12})" "R4: … moved"
echo edit >> "$S4S/hooks/hooks.json"
es "$P" resolve --rollout "$TASKS/a1.md"
ok "$rc" 3 "R4: an edited snapshot → exit 3"; has "$err" "edited (tracked files changed)" "R4: … edited"
git -C "$S4S" checkout -q -- hooks/hooks.json
ro r4u
es "$P" resolve --rollout "$TASKS/r4u.md"
ok "$rc|$(j 'd["root"]')|$(j 'd["same"]')|$(j 'd["snapshot"]')" "0|$P|true|null" "R4: an unstamped note's root is the Primary (from the Primary)"
es "$B" resolve --rollout "$TASKS/r4u.md"
ok "$(j 'd["root"]')|$(j 'd["same"]')" "$P|false" "R4: … and from a snapshot of it"
es "$CL" resolve --rollout "$TASKS/r4u.md"
ok "$rc|$(j 'd["root"]')|$(j 'd["primary"]')" "0|$CACHE|null" "R4: from the nested cache copy (through its symlink) → its realpath, never $CC"
es "$BARE" resolve --rollout "$TASKS/r4u.md"
ok "$(j 'd["root"]')|$(j 'd["primary"]')" "$BARE|null" "R4: … and the bare cache copy's"
cp "$TASKS/r4g.md" "$TASKS/Archive/Rollouts/r4a.md"
es "$P" resolve --rollout r4a --tasks-dir "$TASKS"
ok "$rc|$(j 'd["archived"]')|$(j 'd["gone"]')|$(j 'd["root"]')" "0|true|true|$P" "R4: an archived note whose snapshot is gone → 0, gone, the unstamped root"

# ════ M1: the move rule ═════════════════════════════════════════════════════════════════════════════════════════
echo "== M1"
due() { es "$P" resolve --rollout "$TASKS/$1.md"; j 'd["move"]["due"]'; }
# dw <name> [root]: resolve from that root (the Primary by default) → rc|due|why; the why says which branch fired
dw() { es "${2:-$P}" resolve --rollout "$TASKS/$1.md"; printf '%s|%s|%s' "$rc" "$(j 'd["move"]["due"]')" "$(j 'd["move"]["why"]')"; }
STAMP="engine_snapshot: \"$B\""; SHA="engine_sha: $V5"
ro m1h "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00"
ok "$(due m1h)" true "M1: a hard pause (paused: alone) → due"
ro m1s "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00" 'superseded_by: "[[m1h]]"'
ok "$(due m1s)" false "M1: … with superseded_by: → not due"
ro m1u "paused: 2026-10-26T09:00+00:00"
ok "$(dw m1u)" "0|true|a hard pause: this /thread:execute is its Reinstate, which stamps the unstamped note (ADR 0043)" \
   "M1: … no stamp → due, its Reinstate stamps it"
ro m1d "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00"; sed -i.bak 's/^status: open$/status: done/' "$TASKS/m1d.md"; rm -f "$TASKS/m1d.md.bak"
ok "$(due m1d)" false "M1: … status done → not due"
ro m1g "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00" "paused_for: sign-off"
es "$P" resolve --rollout "$TASKS/m1g.md"
ok "$(j 'd["move"]["due"]')|$(j 'd["move"]["why"]')" "false|sign-off pause (ADR 0034): the engine's own pause, never a move" \
   "M1: a sign-off pause → not due, the sign-off why"
# the session holds a signed-gate record; origin moves; execute § 1.5's sequence with move.due false is resolve alone
mkdir -p "$T/session"; echo '{"gate": "spend: x", "handle": "wf_signed"}' > "$T/session/signed-gate.json"
push notes/v7.txt v7; V7=$(tip)
es "$P" resolve --rollout "$TASKS/m1g.md" --verb execute
ok "$rc|$(j 'd["move"]["due"]')|$(j 'd["root"]')" "0|false|$B" "M1: … § 1.5 resolves on its snapshot and moves nothing"
ok "$([ -e "$H/${V7:0:12}" ] || [ -e "$H/.cut/${V7:0:12}" ] && echo cut || echo none)|$(cat "$T/session/signed-gate.json")" \
   'none|{"gate": "spend: x", "handle": "wf_signed"}' "M1: … no new snapshot, no .cut marker, the signed-gate record kept"
py "$B" skills/execute/scripts/reconcile-rollout.py clear-pause --rollout "$TASKS/m1g.md" --tasks-dir "$TASKS"
ok "$rc|$(fmv "$TASKS/m1g.md" paused)|$(fmv "$TASKS/m1g.md" paused_for)" "0|<none>|<none>" "M1: clear-pause (signed) from the snapshot reinstates it"
ok "$(due m1g)" false "M1: … unpaused → not due"
sed -i.bak 's/^engine_sha: .*/&\npaused: 2026-10-26T11:00+00:00/' "$TASKS/m1g.md"; rm -f "$TASKS/m1g.md.bak"
ok "$(due m1g)" true "M1: … a later hard pause → due"
# serial
LOG='## Leg log

- 2026-10-26T08:00+00:00 Leg 1 began: leg-1 session s1 in cc-demo from '"$T/launch"'
'
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: stopped: Lachy stopped the chain
" sro m1r "$STAMP" "$SHA"
ok "$(due m1r)" true "M1: serial: Leg 1 closed stopped → due"
es "$P" cut; MS=$(j 'd["snapshot"]')
es "$MS" adopt --rollout "$TASKS/m1r.md"; ok "$rc|$(j 'd["from"]')" "0|$V5" "M1: … cut and adopt move it"
(cd "$T/launch" && python3 "$MS/skills/execute/scripts/leg.py" begin --rollout "$TASKS/m1r.md" --tasks-dir "$TASKS" --session s2 \
   --now 2026-10-26T09:00+00:00 > "$T/out" 2> "$T/err"); rc=$?
ok "$rc" 0 "M1: … leg.py begin from the new snapshot → 0"; hasnt "$(cat "$T/err")" "engine-snapshot:" "M1: … the guard passes there"
ok "$(due m1r)" false "M1: … Leg 2 began → not due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: halted: a red verify
" sro m1t "$STAMP" "$SHA"
ok "$(due m1t)" false "M1: serial: a halted close → not due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: halted: a red verify
- 2026-10-26T08:40+00:00 halt cleared: fixed
" sro m1c "$STAMP" "$SHA"
ok "$(due m1c)" false "M1: … halt cleared → still not due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: handoff to Leg 2 in cc-demo from $T/launch
" sro m1o "$STAMP" "$SHA"
ok "$(due m1o)" false "M1: serial: a handoff close → not due"
# an Engine catch-up (p54-14; engine-snapshot.py's header, the Catch-up log): its open line makes the move due
CUL=$'## Catch-up log\n\n- 2026-10-26T08:50+00:00 drain [[x-p9-2]] (p9) at 0123456789ab from 0123456789ab: [[x-p9-1]]\n'
CUW="an Engine catch-up drained: the lead's own move (ADR 0084 d5)"
BODY="$CUL" ro m1cu "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00" "paused_for: catch-up"
ok "$(dw m1cu)" "0|true|$CUW" "M1: paused_for: catch-up with an open drain line → due"
BODY="$CUL- 2026-10-26T09:05+00:00 moved 0123456789ab → 0123456789ab (drain 15 min)
" ro m1cm "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00" "paused_for: catch-up"
ok "$(dw m1cm)" "0|false|an Engine catch-up whose move is made or closed: clear-pause resumes it" "M1: … the log ending moved → not due"
ro m1cn "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00" "paused_for: catch-up"
ok "$(dw m1cn)" "0|false|an Engine catch-up whose move is made or closed: clear-pause resumes it" "M1: … no log → not due"
TAKE=$'\n## Catch-up log\n\n- 2026-10-26T08:50+00:00 take at 0123456789ab from 0123456789ab: [[x-p9-1]]\n'
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: handoff to Leg 2 in cc-demo from $T/launch
$TAKE" sro m1ct "$STAMP" "$SHA"
ok "$(dw m1ct)" "0|true|an Engine catch-up's take: this Leg begin moves the chain" "M1: serial, an open take, no Leg open → due"
BODY="$LOG$TAKE" sro m1cb "$STAMP" "$SHA"
ok "$(dw m1cb)" "0|false|serial: no Leg has closed stopped" "M1: … a Leg open (began last) → not due"
# ── an unstamped note is stamped at the same moments (ADR 0043, as amended by p36-1). The tip is V7, MS its snapshot.
NOPRI="unstamped, and no git Primary (a version-cache install): nothing to cut, so it runs from the plugin root"
PSTAMP="a hard pause: this /thread:execute is its Reinstate, which stamps the unstamped note (ADR 0043)"
ro m1ua
ok "$(dw m1ua)" "0|false|not paused: only a Reinstate (a hard pause, then /thread:execute) moves a rollout" \
   "M1: unstamped, unpaused (a launch, a heartbeat, a cold resume) → not due"
ro m1ug "paused: 2026-10-26T09:00+00:00" "paused_for: sign-off"
ok "$(dw m1ug)" "0|false|sign-off pause (ADR 0034): the engine's own pause, never a move" "M1: unstamped, a sign-off pause → not due"
ro m1ux "paused: 2026-10-26T09:00+00:00" "paused_for: drain"
ok "$(dw m1ux)" "0|false|the engine's own pause (paused_for: drain), never a move" "M1: unstamped, another paused_for: → not due"
# p69-4: a Stage quiet's drained pause (paused_for: quiet) moves as his hard pause does, stamped or not
ro m1q "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00" "paused_for: quiet"
ok "$(dw m1q)" "0|true|a hard pause: this /thread:execute is its Reinstate" "M1: a Stage quiet's paused: → due, as a hard pause"
ro m1uq "paused: 2026-10-26T09:00+00:00" "paused_for: quiet"
ok "$(dw m1uq)" "0|true|$PSTAMP" "M1: … unstamped → due, its Reinstate stamps it"
ro m1us "paused: 2026-10-26T09:00+00:00" 'superseded_by: "[[m1h]]"'
ok "$(dw m1us)" "0|false|superseded: nothing runs it" "M1: unstamped, hard-paused, superseded → not due"
ro m1ud "paused: 2026-10-26T09:00+00:00"; sed -i.bak 's/^status: open$/status: done/' "$TASKS/m1ud.md"; rm -f "$TASKS/m1ud.md.bak"
ok "$(dw m1ud)" "0|false|status done: nothing runs it" "M1: unstamped, hard-paused, status done → not due"
ro m1uz "paused: 2026-10-26T09:00+00:00"; mv "$TASKS/m1uz.md" "$TASKS/Archive/Rollouts/m1uz.md"
es "$P" resolve --rollout "$TASKS/Archive/Rollouts/m1uz.md"
ok "$rc|$(j 'd["move"]["due"]')|$(j 'd["move"]["why"]')" "0|false|archived: the rollout is finished" \
   "M1: unstamped, hard-paused, archived → not due"
rm -f "$TASKS/Archive/Rollouts/m1uz.md"
# a version-cache install has nothing to cut: never due there
ro m1v "paused: 2026-10-26T09:00+00:00"
ok "$(dw m1v "$CL")" "0|false|$NOPRI" "M1: unstamped, hard-paused, from a cache copy (no git Primary) → not due, the no-Primary why"
ok "$(dw m1v)" "0|true|$PSTAMP" "M1: … the same note from the Primary → due"
# execute § 1.5's cut + adopt stamp m1u: a first stamp (changed true, from null), which § 4.5's handle drop keys on
es "$P" cut --verb execute
ok "$rc|$(j 'd["snapshot"]')|$(j 'd["reused"]')" "0|$MS|true" "M1: m1u's Reinstate: § 1.5's cut at V7 reuses its snapshot"
es "$MS" adopt --rollout "$TASKS/m1u.md"
ok "$rc|$(j 'd["changed"]')|$(j 'd["from"]')|$(j 'd["sha"]')" "0|true|null|$V7" "M1: … adopt stamps it: changed, from null (a first stamp)"
ok "$(fmv "$TASKS/m1u.md" engine_snapshot)|$(fmv "$TASKS/m1u.md" engine_sha)" "\"$MS\"|$V7" "M1: … the stamps name the snapshot"
ok "$(grep -c 'engine snapshot moved at reinstate' "$TASKS/m1u.md")" 0 "M1: … no move line under ## Notes"
dw m1u > "$T/dw"
ok "$(cat "$T/dw")|$(j 'd["root"]')" "0|true|a hard pause: this /thread:execute is its Reinstate|$MS" \
   "M1: … re-resolve: due until clear-pause (the stamped why), root the snapshot"
py "$P" skills/execute/scripts/reconcile-rollout.py clear-pause --rollout "$TASKS/m1u.md" --tasks-dir "$TASKS"
ok "$rc" 2 "M1: … clear-pause from the Primary now refuses (the hand-over is required)"
has "$err" "engine-snapshot:" "M1: … with the engine-snapshot: line"
py "$MS" skills/execute/scripts/reconcile-rollout.py clear-pause --rollout "$TASKS/m1u.md" --tasks-dir "$TASKS"
ok "$rc|$(due m1u)" "0|false" "M1: … clear-pause from the snapshot reinstates it → not due"
# serial, unstamped: due when no Leg is open (its first Leg, or the first begun after any close)
SFIRST="0|true|serial, unstamped: its first Leg stamps it (ADR 0043)"
SAFTER="0|true|serial, unstamped: the first Leg begun after Leg 1's close stamps it (ADR 0043)"
SOPEN=": stamped at the first Leg begun after a close"
BODY= sro m1n
ok "$(dw m1n)" "$SFIRST" "M1: serial, unstamped, no ## Leg log → due, its first Leg stamps it"
BODY=$'## Leg log\n\n' sro m1e
ok "$(dw m1e)" "$SFIRST" "M1: … an empty ## Leg log → due"
BODY="$LOG" sro m1l
ok "$(dw m1l)" "0|false|serial, unstamped: Leg 1 is open (a resume or a take-over)$SOPEN" \
   "M1: … Leg 1 open (the state --resume and --take-over resolve on) → not due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: halted: a red verify
" sro m1uh
ok "$(dw m1uh)" "$SAFTER" "M1: … Leg 1 closed halted → due"
ok "$(dw m1uh "$CL")" "0|false|$NOPRI" "M1: … from a cache copy → not due, the no-Primary why"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: halted: a red verify
- 2026-10-26T08:40+00:00 halt cleared: fixed
" sro m1uc
ok "$(dw m1uc)" "$SAFTER" "M1: … halted, then halt cleared → due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: handoff to Leg 2 in cc-demo from $T/launch
" sro m1uo
ok "$(dw m1uo)" "$SAFTER" "M1: … a handoff close → due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: stopped: Lachy stopped the chain
" sro m1ur
ok "$(dw m1ur)" "$SAFTER" "M1: … a stopped close → due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: chain stuck: 1 set aside
" sro m1uk
ok "$(dw m1uk)" "$SAFTER" "M1: … a chain stuck close → due"
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: handoff to Leg 2 in cc-demo from $T/launch
- 2026-10-26T08:35+00:00 Leg 2 began: leg-2 session s2 in cc-demo from $T/launch
" sro m1u2
ok "$(dw m1u2)" "0|false|serial, unstamped: Leg 2 is open (a resume or a take-over)$SOPEN" "M1: … closed, then Leg 2 began → not due"
# the take-over: § 1.5 resolves before `leg.py begin --take-over`, so the taking Leg runs on the Primary until it closes
SURF=ext:m1k BODY="$LOG" sro m1k
ok "$(dw m1k)" "0|false|serial, unstamped: Leg 1 is open (a resume or a take-over)$SOPEN" "M1: take-over: Leg 1 open → not due"
(cd "$T/launch" && python3 "$P/skills/execute/scripts/leg.py" begin --take-over --rollout "$TASKS/m1k.md" --tasks-dir "$TASKS" \
   --session s9 --now 2026-10-26T09:00+00:00 > "$T/out" 2> "$T/err"); rc=$?
ok "$rc" 0 "M1: … leg.py begin --take-over from the Primary → 0"
hasnt "$(cat "$T/err")" "engine-snapshot:" "M1: … the guard passes (an unstamped note)"
ok "$(grep -c 'Leg 1 closed: lost (taken over by Leg 2)' "$TASKS/m1k.md")|$(fmv "$TASKS/m1k.md" engine_snapshot)" "1|<none>" \
   "M1: … Leg 1 closed lost, the note still unstamped"
ok "$(dw m1k)" "0|false|serial, unstamped: Leg 2 is open (a resume or a take-over)$SOPEN" \
   "M1: … Leg 2 open → not due: the take-over Leg stays on the Primary"
# a chain's first Leg: § 1.5's cut + adopt stamp it, and its begin then runs from the snapshot
SURF=ext:m1f BODY= sro m1f
ok "$(dw m1f)" "$SFIRST" "M1: a first Leg → due"
es "$P" cut --verb execute
ok "$rc|$(j 'd["snapshot"]')|$(j 'd["reused"]')" "0|$MS|true" "M1: … § 1.5's cut reuses V7's snapshot"
es "$MS" adopt --rollout "$TASKS/m1f.md"
ok "$rc|$(j 'd["changed"]')|$(j 'd["from"]')" "0|true|null" "M1: … adopt stamps it: changed, from null"
dw m1f > "$T/dw"
ok "$(cat "$T/dw")|$(j 'd["root"]')" "0|false|serial: no Leg has closed stopped|$MS" \
   "M1: … re-resolve → not due (the stamped rule: no loop), root the snapshot"
cp "$TASKS/m1f.md" "$T/m1f.before"
(cd "$T/launch" && python3 "$P/skills/execute/scripts/leg.py" begin --rollout "$TASKS/m1f.md" --tasks-dir "$TASKS" --session s1 \
   --now 2026-10-26T09:00+00:00 > "$T/out" 2> "$T/err"); rc=$?
ok "$rc" 2 "M1: … leg.py begin from the Primary → exit 2"; has "$(cat "$T/err")" "engine-snapshot:" "M1: … the engine-snapshot: line"
cmp -s "$TASKS/m1f.md" "$T/m1f.before"; ok "$?" 0 "M1: … the note byte-equal"
(cd "$T/launch" && python3 "$MS/skills/execute/scripts/leg.py" begin --rollout "$TASKS/m1f.md" --tasks-dir "$TASKS" --session s1 \
   --now 2026-10-26T09:00+00:00 > "$T/out" 2> "$T/err"); rc=$?
ok "$rc" 0 "M1: … from the snapshot → 0"; hasnt "$(cat "$T/err")" "engine-snapshot:" "M1: … the guard passes there"
ok "$(grep -c 'Leg 1 began:' "$TASKS/m1f.md")" 1 "M1: … one Leg 1 began: line"
ok "$(dw m1f)" "0|false|serial: no Leg has closed stopped" "M1: … Leg 1 open on its snapshot → not due"

# ════ M2: the held move (p72-13, ADR 0090 § p72-13) ═════════════════════════════════════════════════════════════
echo "== M2"
# Its own vault, so `waiting` and `stops` read only its chains. $OLD is a snapshot whose unfinished-rollout.py carries
# none of the three readers' probes (an engine from before P41-3); the real file is then put back, so origin's tip $MN
# is a commit no snapshot holds yet: a refusal that cut anything shows in $H.
MV="$T/m2/vault/Work/Tasks"; mkdir -p "$MV/Archive/Rollouts"; URF=skills/_shared/scripts/unfinished-rollout.py
echo '# an engine from before P41-3' > "$W/$URF"; git -C "$W" commit -qam "an old engine"; git -C "$W" push -q origin master; MO=$(tip)
es "$P" cut --tasks-dir "$MV"; OLD=$(j 'd["snapshot"]')
cp "$P/$URF" "$W/$URF"; git -C "$W" commit -qam "the current engine"; git -C "$W" push -q origin master; MN=$(tip); NEW="$H/${MN:0:12}"
OLDST="engine_snapshot: \"$OLD\""$'\n'"engine_sha: $MO"
# mc <chain> <task>~<status>~<token>[~<frontmatter line>]...: a chain in $MV, `chain_copies: []` (without the key it
# would read blocked, and move for the wrong reason), `start: unattended` (UN=0 leaves it off), stamped on $OLD (ST:
# other stamp lines, empty for none); LEGS: its Leg log (never M1's LOG); FM: one more frontmatter line
mc() {
  ST="${ST-$OLDST}" UN="${UN:-1}" LEGS="${LEGS:-}" FM="${FM:-}" SHAPE="${SHAPE-shape: serial}" python3 - "$MV" "$T/launch" "$@" <<'PY'
import os, sys
T, F, slug, *rows = sys.argv[1:]
E = os.environ
toks, lines = [], []
for i, r in enumerate(rows, 1):
    t, st, tok, *extra = r.split("~")
    toks.append(tok)
    lines.append(f"| {i} | [[{t}\\|{t}]] | `cc-demo` from `{F}` | `{tok}` |")
    fm = [f"status: {st}", f'rollout: "[[{slug}]]"'] + (["leg: 1"] if st == "done" else []) + extra
    open(f"{T}/{t}.md", "w").write("---\ntags: [task]\n" + "\n".join(fm) + '\nprojects:\n  - "[[Demo]]"\n---\n\n## Notes\n\nDo it.\n')
fm = ["status: open", "projects:", '  - "[[Demo]]"', "captured: 2026-10-01", "protocol_version: 5"]
fm += [x for x in (E["ST"], E["SHAPE"], "chain_copies: []", "" if E["UN"] == "0" else "start: unattended", E["FM"]) if x]
text = "---\ntags: [task, rollout]\n" + "\n".join(fm) + "\nsurfaces:\n" + "".join(f'  - "{x}"\n' for x in dict.fromkeys(toks))
text += "---\n\n## Notes\n\nA chain.\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n" + "\n".join(lines) + "\n"
open(f"{T}/{slug}.md", "w").write(text + (f"\n## Leg log\n\n{E['LEGS']}\n" if E["LEGS"] else ""))
PY
}
lb() { echo "- 2026-10-${1}T08:00+00:00 Leg 1 began: leg-1 session s1 in cc-demo from $T/launch"; }   # lb <day>
lc() { printf '\n- 2026-10-21T09:00+00:00 Leg 1 closed: %s' "$1"; }                                  # lc <outcome>
HOFF="handoff to Leg 2 in cc-demo from $T/launch"; LOST=$(lc 'lost (its session died)')
RL=$'\n- 2026-10-21T10:00+00:00 restart: Leg 2'; HOM=$'\n- 2026-10-21T09:05+00:00 Leg 1 hand-over: manual (no thread tool)'
AS=$'\n- 2026-10-20T08:10+00:00 Leg 1 set aside [['
# hh holds two cells by the whole-cell reading alone: rows set aside, never begun (p71-2 d1's rule 2 reads them empty)
ST="" LEGS="$(lb 20)${AS}hh1]] (blocked): preflight${AS}hh2]] (blocked): preflight$(lc 'chain stuck: 2 set aside')" \
  mc hh "hh1~blocked~ext:m2a" "hh2~blocked~ext:m2b"
ST="" LEGS="$(lb 20)$LOST" mc hq "hq1~open~ext:m2c"                                       # holds ext:m2c on every engine
mc hr "hr1~open~ext:m2a"                                                                 # held by hh, never begun
LEGS="$(lb 21)$(lc "$HOFF")$HOM$RL listed" mc hs "hs1~done~ext:m2s" "hs2~open~ext:m2b"    # held, its restart listed
LEGS="$(lb 21)$(lc 'chain stuck: 1 set aside')" mc dd "dd1~done~ext:m2d"                  # all done, no Complete
LEGS="$(lb 21)$(lc 'chain stuck: 1 set aside')$RL listed" mc de "de1~done~ext:m2e"        # … its restart listed
LEGS="$(lb 21)$(lc "$HOFF")$HOM" mc df "df1~done~ext:m2f"                                 # … awaiting its successor
LEGS="$(lb 21)$(lc 'chain stuck: 0 set aside')" mc ks "ks1~done~ext:m2g" 'ks2~open~ext:m2g~blocked-by: "[[m2-outside]]"'
UN=0 mc kn "kn1~open~ext:m2h"                                                            # the two live shapes: ks, kn
printf -- '---\ntags: [task]\nstatus: open\nprojects:\n  - "[[Demo]]"\n---\n\n## Notes\n\nOutside.\n' > "$MV/m2-outside.md"
LEGS="$(lb 21)" mc lv "lv1~in_progress~ext:m2i~owner: leg-1"                              # a Leg open
LEGS="$(lb 21)$LOST$RL pending (session s2)" mc lp "lp1~open~ext:m2j"
LEGS="$(lb 21)$LOST$RL started s2" mc lt "lt1~open~ext:m2k"
LEGS="$(lb 21)$(lc "$HOFF")" mc lw "lw1~done~ext:m2l"                                     # all done, its last Leg closing
FM="paused: 2026-10-26T09:00+00:00" UN=0 mc pa "pa1~open~ext:m2m"
ST="$STAMP"$'\n'"$SHA" mc bd "bd1~open~ext:m2c"                                          # held, on an engine with every probe
UN=0 mc lk "lk1~open~ext:m2n"                                                            # movable, for the lock
mkeep() { cp "$MV/$1.md" "$T/m2.$1"; }
msame() { cmp -s "$MV/$1.md" "$T/m2.$1" && echo same || echo changed; }
mv2() { mkeep "$1"; es "$P" move-held --rollout "$MV/$1.md" --tasks-dir "$MV"; }
adh() { mkeep "$2"; es "$1" adopt --held --rollout "$MV/$2.md" --tasks-dir "$MV"; }   # adh <root> <chain>
# mdiff <chain>: every line the move changed, a log line's stamp cut
mdiff() { diff "$T/m2.$1" "$MV/$1.md" | grep '^[<>]' | sed -e 's/^\(> - \)[0-9][0-9T:+-]* /\1/' | tr '\n' '|'; }
stops() { py "$P" "$URF" stops --tasks-dir "$MV"; }
DUE='d["due"] - sum(x["held"] is None for x in d["stops"])'   # what the engines add to due (no broken or unrecorded here)
wheld() { py "$P" "$URF" waiting --tasks-dir "$MV"; j "next((x['held_by'] for x in d['waiting'] if x['slug'] == '$1'), 'off')"; }

ok "$(wheld hr)" hh "M2: before, hr is held by hh: its engine reads the whole cell of a row nobody began"
stops
ok "$(j 'sorted(x["rollout"] for x in d["engines"])')" '["dd", "de", "df", "hr", "hs", "kn", "ks", "lk"]' \
  "M2: stops lists each movable chain an older reader still reads: none with a Leg or a pause, nor one whose engine has every probe"
ok "$(j '[[x["project"], x["engine"], x["old"], x["why"]] for x in d["engines"] if x["rollout"] == "hr"]')" \
  "[[\"Demo\", \"${MO:0:12}\", \"its engine snapshot $OLD is from before P41-3\", \"held by [[hh]]\"]]" \
  "M2: … each with its project, its engine, what that lacks and why it may move"
ok "$(j "$DUE")" 8 "M2: … and due counts them, so a day with no stop still starts the pass"

# the refusals come first, while origin's tip has no snapshot
before=$(snaps)
mrefused() { ok "$rc|$out|$(msame "$1")" "5||same" "M2: $3 → exit 5, the note byte-equal"; has "$err" "$2" "M2: … saying why"; }
mv2 lv; mrefused lv "a Leg is live (open Leg 1)" "a chain with a live Leg"
cp "$MV/hr.md" "$MV/Archive/Rollouts/m2ar.md"
es "$P" move-held --rollout "$MV/Archive/Rollouts/m2ar.md" --tasks-dir "$MV"
ok "$rc|$out|$(cmp -s "$MV/Archive/Rollouts/m2ar.md" "$MV/hr.md" && echo same)" "2||same" "M2: an archived note → exit 2, nothing written"
rm -f "$MV/Archive/Rollouts/m2ar.md"
ok "$(snaps)|$([ -e "$H/.cut/${MN:0:12}" ] && echo cut || echo none)" "$before|none" "M2: … and no refusal cut a snapshot, though origin moved"
# the rest of the rule, one table through held_move
SHAPE="" mc xp "xp1~open~ext:x1"
ST="" mc xu "xu1~open~ext:x2"
FM='superseded_by: "[[hr]]"' mc xs "xs1~open~ext:x3"
LEGS="$(lb 21)$LOST"$'\n\n## Catch-up log\n\n- 2026-10-21T10:00+00:00 take at 0123456789ab from 0123456789ab: [[f]]' UN=0 mc xt "xt1~open~ext:x4"
LEGS="$(lb 21)$(lc 'halted: a red verify')" mc xh "xh1~open~ext:x5"
FM="paused: 2026-10-26T09:00+00:00" LEGS="$(lb 21)$LOST" mc xd "xd1~done~ext:x6"
LEGS="$(lb 21)$(lc 'stopped: out of time')" UN=0 mc xo "xo1~open~ext:x7"
mc xf "xf1~open~ext:x8"
LEGS="$(lb 21)$LOST$RL listed" mc xr "xr1~open~ext:x9"
LEGS="$(lb 21)$LOST$RL listed" mc xi "xi1~open~ext:x10~scheduled: 2099-01-01"
LEGS="$(lb 21)$LOST$RL listed" mc xe "xe1~dropped~ext:x11"
LEGS="$(lb 21)$LOST$RL manual (no thread tool)" mc xm "xm1~open~ext:x12"
LEGS="$(lb 21)$LOST" mc xl "xl1~in_progress~ext:x14~owner: leg-1"                         # stalled: a lost Leg's claim
FM="incomplete: true" mc xn "xn1~open~ext:x15"
LEGS="$(lb 21)$(lc "$HOFF")"$'\n- 2026-10-21T09:05+00:00 Leg 1 hand-over: started s2' mc xv "xv1~open~ext:x16"
# stopped, and stalled, each listed again by repair and held by hh: the listed restart supersedes what the chain read
LEGS="$(lb 21)$(lc 'stopped: out of time')$RL listed" mc xq "xq1~open~ext:m2a"
LEGS="$(lb 21)$LOST$RL listed" mc xk "xk1~in_progress~ext:m2b~owner: leg-1"
mc xb "xb1~open~ext:x13"; echo 'no frontmatter' > "$MV/xg.md"   # xb's hold will not read (below), nor xg's note
python3 - "$P" "$MV" > "$T/m2.table" 2> "$T/err" <<'PY'
import importlib.util, sys
from datetime import datetime, timezone
from pathlib import Path
spec = importlib.util.spec_from_file_location("ur_m2", sys.argv[1] + "/skills/_shared/scripts/unfinished-rollout.py")
U = importlib.util.module_from_spec(spec)
spec.loader.exec_module(U)
rr, tasks, now = U.load_rr(), Path(sys.argv[2]), datetime.now(timezone.utc)
leg = U.load_leg(rr)
hold_of = leg.hold_of
def planted(chain, read):
    if chain.ctx.slug == "xb":
        raise leg.Refuse(1, "planted")
    return hold_of(chain, read)
leg.hold_of = planted
NOLEG = "no Leg of it begins by itself: "
for slug, want, why in (
        ("xp", False, "not a serial chain"), ("xu", False, "unstamped"), ("xs", False, "superseded"),
        ("xt", False, "an Engine catch-up's take is open"), ("xh", False, "its chain reads halted"),
        ("pa", False, "its chain reads paused"), ("xd", False, "its chain reads paused"),
        ("xo", False, "its chain reads stopped"), ("xf", False, "free to run"), ("xr", False, "free to run"),
        ("xi", False, "its chain is idle"), ("xe", False, "every row has left the chain"),
        ("xm", True, NOLEG + "its chain reads restarting"), ("xb", None, "its hold cannot be read"),
        ("xg", None, "its note cannot be read"),
        ("lp", False, "a Leg is live (restart Leg 2 (pending))"), ("lt", False, "a Leg is live (restart Leg 2 (started))"),
        ("lw", False, "a Leg is live (closing Leg 1 (session s1))"), ("xv", False, "a Leg is live (handover started s2)"),
        ("xl", False, "its chain reads stalled"), ("xn", False, "its chain reads incomplete"),
        ("xq", True, "held by [[hh]]"), ("xk", True, "held by [[hh]]"), ("hs", True, "held by [[hh]]"),
        ("de", True, "every task is done"), ("df", True, "every task is done"),
        ("ks", True, NOLEG + "its chain reads stuck"), ("kn", True, NOLEG + "no start: unattended"),
        ("bd", True, "held by [[hq]]")):   # bd: on an engine with every probe, so never listed, yet it may move by name
    got = U.held_move(rr, tasks, tasks / (slug + ".md"), now)
    print("ok" if got[0] is want and got[1].startswith(why) else "%s: %r, not %r" % (slug, got, (want, why)))
warns = []
rows = [r["rollout"] for r in U.engine_rows(rr, tasks, now, warns) if r["rollout"].startswith("x")]
print(rows, [w.split(": ")[1] for w in warns])
PY
ok "$(sort "$T/m2.table" | uniq -c | tr -s ' ' | tr '\n' '|')" " 1 ['xk', 'xm', 'xq'] ['xb']| 29 ok|" \
  "M2: held_move: the refusals, a listed restart that is free, idle, empty or held (its last Leg stopped or its chain stalled), all-done chains, the two live shapes and two unreadable ones; engine_rows lists the movable ones and WARNs once of one it cannot read"
rm -f "$MV"/x*.md

# the moves
MOVED="< engine_snapshot: \"$OLD\"|< engine_sha: $MO|> engine_snapshot: \"$NEW\"|> engine_sha: $MN|> - engine snapshot moved while held: ${MO:0:12} → ${MN:0:12} (ADR 0090 § p72-13)|"
moved() {  # moved <chain> <why> <label>
  mv2 "$1"
  ok "$rc|$(j '[d["rollout"], d["snapshot"], d["sha"], d["from"], d["changed"], d["why"]]')" \
    "0|[\"$1\", \"$NEW\", \"$MN\", \"$MO\", true, \"$2\"]" "M2: $3 → moved to origin's tip"
  ok "$(mdiff "$1")" "$MOVED" "M2: … the two stamps and one line under ## Notes, nothing else"; }
moved hr "held by [[hh]]" "a chain held behind another"
ok "$(wheld hr)" null "M2: … it reads by the current rules: free, since hh's row was never begun"
py "$NEW" "$URF" check --shape serial --resume hr --surface ext:m2a --tasks-dir "$MV"
ok "$rc|$out" "0|none" "M2: … and its begin's own check, from the new root, agrees"
moved dd "every task is done and its Complete never ran" "an all-done chain whose Complete never ran"
stops
ok "$(j 'sorted(x["rollout"] for x in d["engines"])')|$(j "$DUE")" '["de", "df", "hs", "kn", "ks", "lk"]|6' "M2: a moved chain leaves the list, and due"
# a repeat: the rule is read before any cut, so a chain its move freed is no longer held
push notes/m2.txt m2; before=$(snaps)
mv2 hr; mrefused hr "free to run: its next Leg begins by itself" "a repeat on a chain its move freed"
ok "$(snaps)" "$before" "M2: … nothing cut"
adh "$NEW" dd; ok "$rc|$(j '[d["from"], d["changed"]]')|$(msame dd)" "0|[null, false]|same" \
  "M2: a repeat on an all-done chain at that sha → changed false, still one line"
adh "$B" dd; mrefused dd "is not past the rollout's ${MN:0:12}" "from a snapshot behind the chain's (forward only)"
# the Leg lock: held past its bound, and taken before the first read
mkeep lk
python3 - "$THREAD_LEG_LOCK_DIR" "$NEW" "$MV" > "$T/out" 2> "$T/err" <<'PY'
import fcntl, os, subprocess, sys
d, root, tasks = sys.argv[1:4]
os.makedirs(d, exist_ok=True)
with open(d + "/lk.lock", "a") as f:
    fcntl.flock(f, fcntl.LOCK_EX)
    sys.exit(subprocess.run([sys.executable, root + "/skills/_shared/scripts/engine-snapshot.py", "adopt", "--held", "--rollout",
                             tasks + "/lk.md", "--tasks-dir", tasks], env=dict(os.environ, THREAD_LEG_LOCK_TIMEOUT="0.1")).returncode)
PY
rc=$?; out=$(cat "$T/out"); err=$(cat "$T/err"); mrefused lk "/lk.lock" "a Leg verb holding the chain's lock"
python3 - "$NEW" "$MV/lk.md" "$(lb 21)" > "$T/out" 2> "$T/err" <<'PY'
import importlib.util, sys
root, note, line = sys.argv[1:4]
spec = importlib.util.spec_from_file_location("es_m2", root + "/skills/_shared/scripts/engine-snapshot.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
load = m._held_mods
def _held_mods():   # a Leg begins while the move waits on the lock: its line lands before the lock is handed over
    U, rr, leg = load()
    enter = leg.Lock.__enter__
    def __enter__(self):
        with open(note, "a") as f:
            f.write("\n## Leg log\n\n" + line + "\n")
        return enter(self)
    leg.Lock.__enter__ = __enter__
    return U, rr, leg
m._held_mods = _held_mods
sys.exit(m.main(["adopt", "--held", "--rollout", note]))
PY
rc=$?; ok "$rc|$(fmv "$MV/lk.md" engine_sha)" "5|$MO" "M2: a Leg that began while the move waited on the lock → exit 5, no stamp written"
has "$(cat "$T/err")" "a Leg is live (open Leg 1)" "M2: … the rule is read under the lock"

# ════ G1: every wrong-root CLI refuses ══════════════════════════════════════════════════════════════════════════
echo "== G1"
ro g1 "$STAMP" "$SHA" "paused: 2026-10-26T09:00+00:00"
printf -- '---\ntags: [task]\nstatus: review\nrollout: "[[g1]]"\nintegrating: 2026-10-26T09:00+00:00\npr: https://github.com/o/r/pull/7\n---\n\n## Notes\n\nA task.\n' > "$TASKS/gt1.md"
BODY="$LOG" sro sg1 "$STAMP" "$SHA"
refused() {  # refused <label> <note>...: $rc 2, an engine-snapshot: line naming B, every note byte-equal
  local l="$1" n; shift
  ok "$rc" 2 "G1: $l from the Primary → exit 2"
  has "$err" "engine-snapshot: [[" "G1: … $l prints the engine-snapshot: line"
  has "$err" "$B" "G1: … naming the snapshot to re-run from"
  for n in "$@"; do cmp -s "$TASKS/$n.md" "$T/before.$n"; ok "$?" 0 "G1: … $l wrote nothing to $n"; done
}
keep() { local n; for n in "$@"; do cp "$TASKS/$n.md" "$T/before.$n"; done; }
keep g1 gt1 sg1
py "$P" skills/execute/scripts/reconcile-rollout.py clear-pause --rollout "$TASKS/g1.md" --tasks-dir "$TASKS"; refused "reconcile-rollout clear-pause" g1
py "$P" skills/execute/scripts/reconcile-rollout.py carry --from "$TASKS/g1.md" --dry-run --tasks-dir "$TASKS"; refused "reconcile-rollout carry --from" g1
# lane-hold and lane-ack require --rollout: the guard asks about the note it names (and the --tasks slug's rollout)
py "$P" skills/execute/scripts/reconcile-rollout.py lane-hold --rollout "$TASKS/g1.md" --tasks gt1 --cause merge-task-abort --tasks-dir "$TASKS"; refused "reconcile-rollout lane-hold --rollout" g1 gt1
py "$P" skills/execute/scripts/reconcile-rollout.py lane-ack --rollout "$TASKS/g1.md" --tasks gt1 --fix "fixed" --tasks-dir "$TASKS"; refused "reconcile-rollout lane-ack --rollout" g1
# the task-keyed verbs with --rollout left off: the guard asks about each --tasks slug's rollout (and reconcile's rows')
evsum() { find "$THREAD_EVENTS_DIR" -type f -exec cksum {} + 2>/dev/null | sort; }
ev0=$(evsum)
py "$P" skills/execute/scripts/reconcile-rollout.py hand-back --tasks gt1 --tasks-dir "$TASKS"; refused "reconcile-rollout hand-back --tasks (no --rollout)" gt1 g1
py "$P" skills/execute/scripts/reconcile-rollout.py approve-gates --tasks gt1 --tasks-dir "$TASKS"; refused "reconcile-rollout approve-gates --tasks (no --rollout)" gt1 g1
py "$P" skills/execute/scripts/reconcile-rollout.py mark-done --tasks gt1 --tasks-dir "$TASKS"; refused "reconcile-rollout mark-done --tasks (no --rollout)" gt1 g1
ROW='{"tasks": [{"slug": "gt1", "status": "review", "prUrl": "https://github.com/o/r/pull/7"}]}'
printf '%s' "$ROW" | python3 "$P/skills/execute/scripts/reconcile-rollout.py" reconcile --result - --tasks-dir "$TASKS" > "$T/out" 2> "$T/err"; rc=$?
err=$(cat "$T/err"); refused "reconcile-rollout reconcile --result - (its row's task)" gt1 g1
ok "$(evsum)" "$ev0" "G1: … none of them wrote the Run record"
py "$P" skills/execute/scripts/git-env-canary.py check-all --rollout "$TASKS/g1.md" --tasks-dir "$TASKS"; refused "git-env-canary check-all" g1
ok "$([ -e "$T/git-env/g1" ] || [ -e "$T/git-env/g1.lock" ] && echo made || echo none)" none "G1: … the canary made no state"
echo "a room stop" | python3 "$P/skills/execute/scripts/step-boundary.py" begin --rollout "$TASKS/g1.md" > "$T/out" 2> "$T/err"; rc=$?
err=$(cat "$T/err"); refused "step-boundary begin" g1
py "$P" skills/execute/scripts/leg.py next --rollout "$TASKS/sg1.md" --tasks-dir "$TASKS"; refused "leg.py next" sg1
py "$P" skills/reflect/scripts/close-score.py --rollout "$TASKS/g1.md" --close completion; refused "close-score" g1
th=$(git -C "$T/target" rev-parse HEAD)
py "$P" skills/execute/scripts/lead-integrate.py prepare --repo "$T/target" --slug gt1 --default master --note "$TASKS/gt1.md"
refused "lead-integrate prepare" gt1 g1
ok "$(git -C "$T/target" rev-parse HEAD)|$(git -C "$T/target" rev-list --merges --count HEAD)" "$th|0" "G1: … the task tree's HEAD unchanged, no merge"
echo "own reason" | python3 "$P/skills/execute/scripts/lead-integrate.py" set-aside --note "$TASKS/gt1.md" --kind own > "$T/out" 2> "$T/err"; rc=$?
err=$(cat "$T/err"); refused "lead-integrate set-aside" gt1; ok "$(cat "$T/out")" "" "G1: … set-aside printed no row"
# call (p55-2): its args carry paths built from its own root, so both forms are guarded
py "$P" skills/execute/scripts/lead-integrate.py call --repo "$T/target" --slug gt1 --note "$TASKS/gt1.md"
refused "lead-integrate call" gt1; ok "$(cat "$T/out")" "" "G1: … call printed no args"
py "$P" skills/execute/scripts/lead-integrate.py call --revise --repo "$T/target" --slug gt1 --note "$TASKS/gt1.md"
refused "lead-integrate call --revise" gt1; ok "$(cat "$T/out")" "" "G1: … call --revise printed no args"
# merge-settings.py (ADR 0080): free, restore and dismiss are guarded; rows is a read, exempt (G2)
py "$P" skills/execute/scripts/merge-settings.py free --note "$TASKS/gt1.md" --repo "$T/target" --tasks-dir "$TASKS"
refused "merge-settings free" gt1 g1
py "$P" skills/execute/scripts/merge-settings.py dismiss --note "$TASKS/gt1.md" --id aaaaaaaaaaaa --tasks-dir "$TASKS"
refused "merge-settings dismiss" gt1 g1
# … and on a rollout note, which holds the repo check's own rows (ADR 0080 d6): the guard reads the note itself
py "$P" skills/execute/scripts/merge-settings.py check --note "$TASKS/g1.md" --repo "$T/target" --tasks-dir "$TASKS"
refused "merge-settings check" g1
py "$P" skills/execute/scripts/merge-settings.py restore --note "$TASKS/g1.md" --id aaaaaaaaaaaa --tasks-dir "$TASKS"
refused "merge-settings restore of a rollout note's row" g1
py "$P" skills/execute/scripts/merge-settings.py dismiss --note "$TASKS/g1.md" --id aaaaaaaaaaaa --tasks-dir "$TASKS"
refused "merge-settings dismiss of a rollout note's row" g1
# … and on an archived task note (p47-16), with --tasks-dir or without it: the guard finds its rollout from the tasks
# dir its Archive folder sits in, never only beside the note
mkdir -p "$TASKS/Archive/2026"; cp "$TASKS/gt1.md" "$TASKS/Archive/2026/gt9.md"; cp "$TASKS/gt1.md" "$T/before.gt9"
py "$P" skills/execute/scripts/merge-settings.py dismiss --note "$TASKS/Archive/2026/gt9.md" --id aaaaaaaaaaaa --tasks-dir "$TASKS"
refused "merge-settings dismiss of an archived task note's row" g1
cmp -s "$TASKS/Archive/2026/gt9.md" "$T/before.gt9"; ok "$?" 0 "G1: … wrote nothing to the archived note"
py "$P" skills/execute/scripts/merge-settings.py dismiss --note "$TASKS/Archive/2026/gt9.md" --id aaaaaaaaaaaa
refused "merge-settings dismiss of an archived task note's row, no --tasks-dir" g1
cmp -s "$TASKS/Archive/2026/gt9.md" "$T/before.gt9"; ok "$?" 0 "G1: … wrote nothing to the archived note"
rm -f "$TASKS/Archive/2026/gt9.md"; rmdir "$TASKS/Archive/2026"
rm -f "$T/gh.log"
out=$(bash "$P/skills/execute/scripts/merge-task.sh" "$T/target" https://github.com/o/r/pull/7 "$(printf 'a%.0s' $(seq 40))" "$(printf 'b%.0s' $(seq 40))" 2>"$T/err"); rc=$?
err=$(cat "$T/err"); refused "merge-task" gt1 g1
ok "$([ -s "$T/gh.log" ] && echo called || echo none)|$([ -e "$T/target/.claude/merge-task" ] && echo made || echo none)" "none|none" \
   "G1: … merge-task made no gh call and no counter dir"
# the same commands from the right root print no engine-snapshot: line
py "$B" skills/execute/scripts/git-env-canary.py check-all --rollout "$TASKS/g1.md" --tasks-dir "$TASKS"; hasnt "$err" "engine-snapshot:" "G1: from B: the canary passes the guard"
py "$B" skills/execute/scripts/leg.py next --rollout "$TASKS/sg1.md" --tasks-dir "$TASKS"; hasnt "$err" "engine-snapshot:" "G1: from B: leg.py passes"
py "$B" skills/reflect/scripts/close-score.py --rollout "$TASKS/g1.md" --close completion; hasnt "$err" "engine-snapshot:" "G1: from B: close-score passes"
py "$B" skills/execute/scripts/lead-integrate.py prepare --repo "$T/target" --slug gt1 --default master --note "$TASKS/gt1.md"
hasnt "$err" "engine-snapshot:" "G1: from B: lead-integrate prepare passes"
py "$B" skills/execute/scripts/merge-settings.py free --note "$TASKS/gt1.md" --repo "$T/target" --tasks-dir "$TASKS"
hasnt "$err" "engine-snapshot:" "G1: from B: merge-settings free passes the guard"; ok "$rc" 5 "G1: … to its own reading (no settings block: 5)"
echo "own reason" | python3 "$B/skills/execute/scripts/lead-integrate.py" set-aside --note "$TASKS/gt1.md" --kind own > "$T/setaside.row" 2> "$T/err"
hasnt "$(cat "$T/err")" "engine-snapshot:" "G1: from B: set-aside passes"
py "$B" skills/execute/scripts/reconcile-rollout.py approve-gates --tasks gt1 --tasks-dir "$TASKS"
ok "$rc" 1 "G1: from B: approve-gates --tasks gt1 passes the guard to its own status check → 1"
hasnt "$err" "engine-snapshot:" "G1: … no engine-snapshot: line"; has "$err" "refusing to approve gates" "G1: … its own refusal"
# set-aside's row ({rolloutSlug, tasks}), reconciled from B through stdin (the guard reads it once), then handed back
python3 "$B/skills/execute/scripts/reconcile-rollout.py" reconcile --result - --tasks-dir "$TASKS" --now "$NOW" < "$T/setaside.row" > "$T/out" 2> "$T/err"; rc=$?
ok "$rc|$(fmv "$TASKS/gt1.md" status)" "0|blocked" "G1: from B: reconcile --result - passes the guard and writes the row it read once from stdin"
hasnt "$(cat "$T/err")" "engine-snapshot:" "G1: … no engine-snapshot: line"
py "$B" skills/execute/scripts/reconcile-rollout.py hand-back --tasks gt1 --tasks-dir "$TASKS" --now "$NOW"
ok "$rc" 0 "G1: from B: hand-back --tasks gt1 passes the guard and hands it back → 0"
hasnt "$err" "engine-snapshot:" "G1: … no engine-snapshot: line"
out=$(bash "$B/skills/execute/scripts/merge-task.sh" "$T/target" https://github.com/o/r/pull/7 "$(printf 'a%.0s' $(seq 40))" "$(printf 'b%.0s' $(seq 40))" 2>&1)
hasnt "$out" "engine-snapshot:" "G1: from B: merge-task passes the guard"; ok "$([ -s "$T/gh.log" ] && echo called)" called "G1: … and reaches gh"
echo "a room stop" | python3 "$B/skills/execute/scripts/step-boundary.py" begin --rollout "$TASKS/g1.md" > "$T/out" 2> "$T/err"; rc=$?
ok "$rc" 0 "G1: from B: step-boundary begin → 0"; hasnt "$(cat "$T/err")" "engine-snapshot:" "G1: … no engine-snapshot: line"
py "$B" skills/execute/scripts/reconcile-rollout.py clear-pause --rollout "$TASKS/g1.md" --tasks-dir "$TASKS"
ok "$rc|$(fmv "$TASKS/g1.md" paused)" "0|<none>" "G1: from B: clear-pause writes"

# ════ G2: the exemptions ════════════════════════════════════════════════════════════════════════════════════════
echo "== G2"
pass() { hasnt "$err" "engine-snapshot:" "G2: $1 from the Primary passes"; }
py "$P" skills/execute/scripts/reconcile-rollout.py status --rollout "$TASKS/g1.md" --tasks-dir "$TASKS"; pass "reconcile-rollout status"
py "$P" skills/execute/scripts/reconcile-rollout.py fold-journals --rollout "$TASKS/g1.md" --dry-run; pass "fold-journals"
py "$P" skills/execute/scripts/reconcile-rollout.py join --rollout "$TASKS/g1.md" --tasks gt1 --dry-run --tasks-dir "$TASKS"
pass "join"; ok "$rc" 2 "G2: … join reaches the verb (g1 has no ## Queue: its own refusal, exit 2)"
has "$err" "ERROR: join:" "G2: … with its ERROR: join: line"
# prove (ADR 0078 d1): status's Carried line, reflect § 17 and close run it from the session's own root on any rollout
py "$P" skills/execute/scripts/reconcile-rollout.py prove --rollout "$TASKS/g1.md" --tasks-dir "$TASKS" --dry-run --no-gh --json; pass "prove --rollout"
ok "$rc" 0 "G2: … prove --rollout on the snapshot-stamped g1 exits 0"
py "$P" skills/execute/scripts/reconcile-rollout.py prove --tasks gt1 --tasks-dir "$TASKS" --dry-run --no-gh; pass "prove --tasks"
py "$P" skills/execute/scripts/step-boundary.py stands --rollout "$TASKS/g1.md"; pass "step-boundary stands"
py "$P" skills/execute/scripts/leg.py status --rollout "$TASKS/sg1.md" --tasks-dir "$TASKS"; pass "leg.py status"
py "$P" skills/execute/scripts/lead-integrate.py inputs --note "$TASKS/gt1.md"; pass "lead-integrate inputs"
py "$P" skills/execute/scripts/lead-integrate.py plan --note "$TASKS/gt1.md"; pass "lead-integrate plan"
py "$P" skills/execute/scripts/merge-settings.py rows --note "$TASKS/gt1.md"; pass "merge-settings rows"
rm -f "$T/gh.log"
out=$(bash "$P/skills/execute/scripts/merge-task.sh" "$T/target" https://github.com/o/r/pull/8 "$(printf 'a%.0s' $(seq 40))" "$(printf 'b%.0s' $(seq 40))" 2>&1)
hasnt "$out" "engine-snapshot:" "G2: merge-task on a PR no live note names passes"; ok "$([ -s "$T/gh.log" ] && echo called)" called "G2: … and reaches gh"
py "$P" skills/execute/scripts/reconcile-rollout.py touched-phases --rollout "$TASKS/r4u.md" --tasks-dir "$TASKS"; pass "an unstamped note"
py "$B" skills/execute/scripts/reconcile-rollout.py touched-phases --rollout "$TASKS/r4u.md" --tasks-dir "$TASKS"
hasnt "$err" "engine-snapshot:" "G2: an unstamped note from a snapshot passes"
py "$P" skills/execute/scripts/reconcile-rollout.py touched-phases --rollout "$TASKS/Archive/Rollouts/r4a.md" --tasks-dir "$TASKS"
pass "an archived note whose snapshot is gone"
py "$B" skills/execute/scripts/reconcile-rollout.py touched-phases --rollout "$TASKS/r4g.md" --tasks-dir "$TASKS"
ok "$rc" 2 "G2: a live note whose snapshot is gone refuses from any root"; has "$err" "is gone" "G2: … with gone"

# ════ G4: schedule step 6's defer of a Pre-flight leaver, from the prior's root, before its carry ═══════════════
# schedule § 1.5 (ADR 0047) leaves out a carried task still queued; step 6 takes it off the prior with the existing
# `defer --tasks --rollout` (flags every snapshot has), run from the prior's root, then carries the rest from there.
echo "== G4"
G4EV="$T/g4-events"
ro g4 "$STAMP" "$SHA"
ro g4n 'supersedes: "[[g4]]"'
g4t() { printf -- '---\ntags: [task]\nstatus: %s\nprojects:\n  - "[[Demo]]"\nrollout: "[[g4]]"\n---\n\n## Notes\n\nA task.\n' "$2" > "$TASKS/$1.md"; }
g4t g4-q open; g4t g4-q2 open; g4t g4-s in_progress
keep g4 g4n g4-q g4-q2 g4-s
THREAD_EVENTS_DIR="$G4EV" py "$P" skills/execute/scripts/reconcile-rollout.py defer --tasks g4-q --rollout "$TASKS/g4.md" --tasks-dir "$TASKS"
ok "$rc" 2 "G4: defer of a prior's task from this run's root (the Primary) → exit 2"
has "$err" "engine-snapshot: [[" "G4: … the engine-snapshot: line"; has "$err" "$B" "G4: … naming the prior's snapshot"
for n in g4 g4-q; do cmp -s "$TASKS/$n.md" "$T/before.$n"; ok "$?" 0 "G4: … $n byte-identical"; done
THREAD_EVENTS_DIR="$G4EV" py "$B" skills/execute/scripts/reconcile-rollout.py defer --tasks g4-q --rollout "$TASKS/g4.md" --tasks-dir "$TASKS"
ok "$rc" 0 "G4: the same defer from the prior's root → 0"; hasnt "$err" "engine-snapshot:" "G4: … no engine-snapshot: line"
ok "$(fmv "$TASKS/g4-q.md" rollout)|$(fmv "$TASKS/g4-q.md" status)" "<none>|open" "G4: … g4-q is unlinked and open"
THREAD_EVENTS_DIR="$G4EV" py "$B" skills/execute/scripts/reconcile-rollout.py carry --from "$TASKS/g4.md" --to "$TASKS/g4n.md" --tasks-dir "$TASKS"
ok "$rc" 0 "G4: then the carry from the prior's root → 0"
has "$out" "carry g4-q2 queued" "G4: … carries the queued task left in"; has "$out" "carry g4-s running" "G4: … and the started one"
hasnt "$out" "g4-q " "G4: … and never names the leaver"
ok "$(fmv "$TASKS/g4-q2.md" rollout)|$(fmv "$TASKS/g4-s.md" rollout)|$(fmv "$TASKS/g4-q.md" rollout)" \
   '"[[g4n]]"|"[[g4n]]"|<none>' "G4: … g4-q2 and g4-s link g4n, g4-q links nothing"
# rec <record> [kind]: the sorted tasks of a Run record's lines (of that kind), one line; none when it is absent
rec() { python3 -c 'import json, sys
try:
    rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
except OSError:
    rows = []
print(" ".join(sorted(str(r.get("task")) for r in rows if len(sys.argv) < 3 or r.get("kind") == sys.argv[2])))' "$@"; }
ok "$(rec "$G4EV/g4n.jsonl" carried)" "g4-q2 g4-s" "G4: … g4n's Run record carries g4-q2 and g4-s only"
case " $(rec "$G4EV/g4.jsonl") " in *" g4-q "*) ok has none "G4: … and g4's record has no line for g4-q";; *) ok none none "G4: … and g4's record has no line for g4-q";; esac

# ════ K1: the settings schema across versions ═══════════════════════════════════════════════════════════════════
echo "== K1"
mkdir -p "$HOME/.config/thread"
# p72-3 raised SCHEMA to 11, so the newer file says schema = 12.
printf 'schema = 12\n\n[defaults]\nfoo_bar = 3\nparallel_ceiling = 3\n' > "$HOME/.config/thread/rollouts.toml"
py "$B" skills/_shared/scripts/rollout-settings.py
ok "$rc|$(j 'd["ignored"]')|$(j 'd["schema"]')|$(j 'd["settings"]["parallel_ceiling"]["value"]')" \
   '0|["defaults.foo_bar"]|{"file": 12, "engine": 11}|3' "K1: a schema-12 file's unknown key is ignored by the snapshot's reader"
py "$B" skills/execute/scripts/reconcile-rollout.py verify-timeout --rollout "$TASKS/r1.md"
ok "$rc" 0 "K1: … verify-timeout on a stamped note runs (no exit 3)"
printf 'schema = 12\n\n[defaults]\nparalel_ceiling = 3\n' > "$HOME/.config/thread/rollouts.toml"
py "$B" skills/_shared/scripts/rollout-settings.py
ok "$rc" 2 "K1: … a near-miss typo is still refused"; has "$err" "paralel_ceiling" "K1: … naming it"
rm -f "$HOME/.config/thread/rollouts.toml"

# ════ H1: ADR 0031's hold ═══════════════════════════════════════════════════════════════════════════════════════
echo "== H1"
HH="$T/h1home"; HT="$HH/repos/obsidian/Work/Tasks"; mkdir -p "$HT"
mkh() {  # mkh <name> [frontmatter line]: a started protocol-5 rollout (its task carries owner:)
  printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n%s\n---\n' "${2:-}" > "$HT/$1.md"
  printf -- '---\ntags: [task]\nstatus: open\nrollout: "[[%s]]"\nowner: lead\n---\n' "$1" > "$HT/$1-task.md"; }
mkh h-snap "$STAMP"; mkh h-old
out=$(HOME="$HH" python3 "$P/skills/_shared/scripts/unfinished-rollout.py" running)
ok "$out" "running h-old" "H1: running leaves out a snapshotted note and lists the unsnapshotted one"
out=$(HOME="$HH" bash "$B/skills/_shared/scripts/primary-hold.sh" "$P")
ok "$out" "[[h-old]] running on it" "H1: primary-hold from a snapshot holds its Primary for the unsnapshotted rollout"
out=$(HOME="$HH" bash "$P/skills/_shared/scripts/primary-hold.sh" "$P")
ok "$out" "[[h-old]] running on it" "H1: … and from the Primary itself, as before"
out=$(HOME="$HH" bash "$B/skills/_shared/scripts/primary-hold.sh" "$B")
ok "$out" "" "H1: … the snapshot directory itself is never held"
out=$(HOME="$HH" bash "$CL/skills/_shared/scripts/primary-hold.sh" "$CC")
ok "$out" "" "H1: from the nested cache copy: its enclosing repo is never held"
out=$(HOME="$HH" bash "$CL/skills/_shared/scripts/primary-hold.sh" "$P")
ok "$out" "" "H1: … nor any other checkout (no hold, as today)"
rm -f "$HT/h-old.md" "$HT/h-old-task.md"
out=$(HOME="$HH" bash "$B/skills/_shared/scripts/primary-hold.sh" "$P")
ok "$out" "" "H1: only a snapshotted rollout runs → nothing holds"

# ════ G3: file-followup after Complete, then the retire race ════════════════════════════════════════════════════
echo "== G3"
push notes/v8.txt v8; V8=$(tip); es "$P" cut; GS=$(j 'd["snapshot"]')
BODY="$LOG- 2026-10-26T08:30+00:00 Leg 1 closed: chain complete
" sro g3 'completed: 2026-10-26'
es "$GS" adopt --rollout "$TASKS/g3.md"
sed -i.bak 's/^status: open$/status: done/' "$TASKS/g3.md"; rm -f "$TASKS/g3.md.bak"
mv "$TASKS/g3.md" "$TASKS/Archive/Rollouts/g3.md"; AM=$(mtime "$TASKS/Archive/Rollouts/g3.md")
py "$GS" skills/execute/scripts/leg.py file-followup --rollout g3 --tasks-dir "$TASKS" --title "audit the site" --why "after the chain"
ok "$rc|$(j 'd["pointer"]')" "0|false" "G3: file-followup from the snapshot after Complete → 0, no pointer"
ok "$(ls "$TASKS" | grep -c 'followup-audit-the-site')" 1 "G3: … the task filed"
py "$P" skills/execute/scripts/leg.py file-followup --rollout g3 --tasks-dir "$TASKS" --title "audit again" --why x
ok "$rc" 2 "G3: … from the Primary it refuses"; has "$err" "engine-snapshot:" "G3: … with the engine-snapshot: line"
es "$GS" retire --tasks-dir "$TASKS"
has "$out" "kept ${V8:0:12}: own root" "G3: retire from the snapshot keeps its own root"
es "$P" retire --tasks-dir "$TASKS" --now "$(iso $((AM + 3600)))"
has "$out" "kept ${V8:0:12}: archived [[g3]] within 24h" "G3: retire from the Primary an hour later keeps it for the archived note"
ok "$([ -d "$GS" ] && echo y)" y "G3: … the snapshot stays"

echo "== G3b"
setmtime "$H/.cut/${V8:0:12}" "$AM"
es "$P" retire --tasks-dir "$TASKS" --now "$(iso $((AM + 25 * 3600)))"
has "$out" "retired ${V8:0:12}" "G3b: another session's sweep past the grace retires it"
ok "$([ -f "$GS/skills/execute/scripts/leg.py" ] && echo y || echo n)|$(git -C "$P" worktree list | grep -c "$GS")" "n|0" \
   "G3b: … its leg.py is no file, its worktree gone"
es "$P" resolve --rollout g3 --tasks-dir "$TASKS"
ok "$rc|$(j 'd["gone"]')|$(j 'd["root"]')" "0|true|$P" "G3b: close's fallback: resolve again → gone, the Primary"
py "$P" skills/execute/scripts/leg.py file-followup --rollout g3 --tasks-dir "$TASKS" --title "audit once more" --why y
ok "$rc" 0 "G3b: … file-followup from that root → 0"; ok "$(ls "$TASKS" | grep -c 'followup-audit-once-more')" 1 "G3b: … the task filed"

# ════ T1-T2: retire ═════════════════════════════════════════════════════════════════════════════════════════════
echo "== T1"
push notes/t1a.txt a; es "$P" cut; N1=$(j 'd["sha12"]')
ro t1n "engine_snapshot: \"$H/$N1\"" "engine_sha: $(tip)" "paused: 2026-10-26T09:00+00:00"
push notes/t1b.txt b; es "$P" cut; N2=$(j 'd["sha12"]')
push notes/t1c.txt c; es "$P" cut; N3=$(j 'd["sha12"]')
setmtime "$H/.cut/$N1" 1000000000; setmtime "$H/.cut/$N3" 1000000000
es "$P" retire --tasks-dir "$T/nowhere"
ok "$rc|$(printf '%s\n' "$out" | grep -c '^retired')" "0|0" "T1: a missing tasks dir → everything kept"
has "$out" "kept $N3: the tasks dir $T/nowhere cannot be read" "T1: … saying why"
es "$P" retire --tasks-dir "$TASKS"
ok "$rc" 0 "T1: retire from the Primary → 0"
has "$out" "kept $N1: named by [[t1n]]" "T1: a hard-paused live note's snapshot is kept"
has "$out" "kept $N2: unnamed, cut 0h ago, within the 24h grace" "T1: an unnamed snapshot with a young .cut is kept"
has "$out" "retired $N3" "T1: an unnamed snapshot with an old .cut is retired"
ok "$([ -e "$H/$N3" ] && echo y || echo n)|$(git -C "$P" worktree list | grep -c "$H/$N3")|$([ -e "$H/.cut/$N3" ] && echo y || echo n)" \
   "n|0|n" "T1: … removed, pruned and its marker gone"
es "$H/$N2" retire --tasks-dir "$TASKS"
has "$out" "kept $N2: own root" "T1: from a snapshot, its own root is kept"

echo "== T2"
push notes/t2.txt t2; es "$P" cut; N4=$(j 'd["sha12"]')
ro t2n; es "$H/$N4" adopt --rollout "$TASKS/t2n.md"; mv "$TASKS/t2n.md" "$TASKS/Archive/Rollouts/t2n.md"
AM=$(mtime "$TASKS/Archive/Rollouts/t2n.md"); setmtime "$H/.cut/$N4" "$AM"
es "$P" retire --tasks-dir "$TASKS" --now "$(iso $((AM + 3600)))"
has "$out" "kept $N4: archived [[t2n]] within 24h" "T2: archived an hour ago → kept"
chmod 000 "$TASKS/Archive/Rollouts"
es "$P" retire --tasks-dir "$TASKS" --now "$(iso $((AM + 25 * 3600)))"
ok "$rc|$(printf '%s\n' "$out" | grep -c '^retired')" "0|0" "T2: Archive/Rollouts cannot be listed → everything kept, exit 0"
has "$out" "cannot be listed" "T2: … saying why"
chmod 755 "$TASKS/Archive/Rollouts"
es "$P" retire --tasks-dir "$TASKS" --now "$(iso $((AM + 25 * 3600)))"
has "$out" "retired $N4" "T2: archived 25 h ago → retired"
push notes/t2b.txt t2b; es "$P" cut; N5=$(j 'd["sha12"]'); setmtime "$H/.cut/$N5" 1000000000
mkdir -p "$T/t2vault/Work/Tasks"
es "$P" retire --tasks-dir "$T/t2vault/Work/Tasks"
has "$out" "retired $N5" "T2: no Archive/Rollouts dir → the old orphan is retired"
es "$CL" retire --tasks-dir "$TASKS"
ok "$rc|$out" "0|retire: no git Primary (the plugin root is not its work tree's toplevel (a version-cache install)): nothing to retire" \
   "T2: from the nested cache copy → no git Primary, exit 0"

# ════ C1-C5: the cut at the Green tip (ADR 0084 d1, p54-6) ══════════════════════════════════════════════════════
# The origin is a local path (no GitHub slug), so gh is never asked: only a recorded commit verifies.
echo "== C1"
REC="$HOME/.local/state/thread/green-tip.json"
grec() { mkdir -p "$(dirname "$REC")"; python3 - "$REC" "$ORIGIN" "$@" <<'PY'
import json, sys
f, key, shas = sys.argv[1], sys.argv[2], sys.argv[3:]
json.dump({"v": 1, "repos": {key: {"verified": [{"sha": x, "at": "2026-11-01T10:00:00+11:00", "by": "test"} for x in shas],
                                   "unverified": []}}}, open(f, "w"))
PY
}
mkdir -p "$W/.github/workflows"
printf 'jobs:\n  green-tip:\n    name: publish the Green tip\n    env:\n      GREEN_REF: refs/thread/green\n' > "$W/.github/workflows/full-suite.yml"
git -C "$W" add -A; git -C "$W" commit -qm "the green-tip job"; git -C "$W" push -q origin master; G1=$(tip)
push notes/c1.txt c1; O1=$(tip); git --git-dir "$ORIGIN" update-ref refs/thread/green "$G1"; grec "$G1"
es "$P" cut --tasks-dir "$TASKS"
ok "$rc|$(j 'd["sha"]')|$(j 'd["from"]')|$(j 'd["green"]')|$(j 'd["origin"]')" "0|$G1|green|$G1|$O1" "C1: the cut is at the Green tip, one behind origin's tip"
ok "$(git -C "$H/${G1:0:12}" rev-parse HEAD)" "$G1" "C1: … the snapshot sits at it"
echo "== C2"
es "$P" cut --at "$O1" --tasks-dir "$TASKS"
ok "$rc|$(j 'd["sha"]')|$(j 'd["from"]')" "0|$O1|at" "C2: cut --at origin's tip, by hand: at that commit"
side=$(git -C "$P" commit-tree -p "$G1" -m side "$G1^{tree}"); before=$(snaps)
es "$P" cut --at "$side" --tasks-dir "$TASKS"
ok "$rc|$out|$(snaps)" "3||$before" "C2: … an off-branch commit: exit 3, nothing cut"
has "$err" "not origin/master or an ancestor of it" "C2: … saying why"
es "$P" cut --at "$(git -C "$P" rev-parse "$G1^{tree}")" --tasks-dir "$TASKS"
ok "$rc|$out|$(snaps)" "3||$before" "C2: … a tree, not a commit: exit 3, nothing cut"
echo "== C3"
git --git-dir "$ORIGIN" update-ref refs/thread/green "$O1"; grec "$G1"
es "$P" cut --tasks-dir "$TASKS"
ok "$rc|$(j 'd["sha"]')|$(j 'd["from"]')|$(j 'd["green"]')" "0|$G1|verified|$O1" "C3: the ref at origin's untested tip: the cut steps back to the recorded commit"
echo "== C4"
git --git-dir "$ORIGIN" update-ref -d refs/thread/green
es "$P" cut --tasks-dir "$TASKS"
ok "$rc|$(j 'd["sha"]')|$(j 'd["from"]')" "0|$G1|verified" "C4: the ref gone after it was seen: the newest recorded verified commit"
has "$(j 'd["why"]')" "gone from origin after it was seen" "C4: … the why says so"
echo "== C5"
git --git-dir "$ORIGIN" update-ref refs/thread/green "$O1"; rm -f "$REC"; before=$(snaps)
es "$P" cut --tasks-dir "$TASKS"
ok "$rc|$out|$(snaps)" "3||$before" "C5: nothing recorded: exit 3, nothing cut, never origin's tip"
has "$err" "engine-snapshot cut: no Green tip to cut at (" "C5: … no Green tip to cut at"
has "$err" "cut --at <sha> (ADR 0084 Decided for you 8)" "C5: … naming cut --at"

echo
if [ "$fail" -eq 0 ]; then echo "engine-snapshot: ALL PASS"; else echo "engine-snapshot: FAILED"; fi
exit "$fail"
