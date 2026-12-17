# tests/lib/lead-integrate-fx.sh: the lead Integration's fixture, shared by tests/lead-integrate.test.sh and
# tests/lead-integrate-commands.test.sh (p70-5). Sourced by each after `. tests/lib/assert.sh` and
# `. tests/lib/merge-task-env.sh` (its fake gh, MT and $tmp/bin; this file's mkpr replaces that file's), with root and tmp
# set. It binds the task's names (SLUG, BR, PR) and the template's path, and creates nothing until a fixture is built.
# bash 3.2-compatible (macOS).

SLUG=proj-t5; BR=audit-fix/t5; PR=https://github.com/o/r/pull/5
g() { git -c init.defaultBranch=master "$@"; }

# fx <name>: a fresh scenario. Origin (MT_SRV) holds master (base.txt, a.txt) and the task branch $BR (one
# commit: a.txt line 1 and t.txt — H0, the approved head); p is a pusher clone; R the project checkout; WT the
# task tree as the engine's setup leaves it; V the vault: ro.md and $SLUG.md (review, pr: #5, ready:, and the
# integrating: step 3's mark-integrating stamps before every prepare, p26-1). The repos are built once, in $FXT
# (fxtpl), and each scenario copies them: the copy points p's and R's origin at its own MT_SRV, points the task tree's
# .git at R's admin dir and has git worktree repair write R's side, and refreshes each index (a copied file's inode and
# ctime are new).
FXT="$tmp/fx-template"
fxtpl() {
  local X="$FXT" S="$FXT/srv/github.com/o/r.git"
  g init -q --bare "$S"
  g clone -q "$S" "$X/p" 2>/dev/null
  printf 'base\n' > "$X/p/base.txt"; printf 'a1\na2\na3\na4\na5\n' > "$X/p/a.txt"
  g -C "$X/p" add . && g -C "$X/p" commit -q -m base && g -C "$X/p" push -q origin master
  g -C "$X/p" checkout -q -b "$BR"
  printf 'A1 task\na2\na3\na4\na5\n' > "$X/p/a.txt"; printf 'task\n' > "$X/p/t.txt"
  g -C "$X/p" add . && g -C "$X/p" commit -q -m "task t5" && g -C "$X/p" push -q origin "$BR"
  g -C "$X/p" checkout -q master
  g clone -q "$S" "$X/repo" 2>/dev/null
  g -C "$X/repo" worktree add -q "$X/repo/.claude/worktrees/$SLUG" -b "$BR" "origin/$BR" >/dev/null 2>&1
}
fx() {
  echo "== $1"
  F="$tmp/$1"; mkdir -p "$F"
  export MT_STATE="$F/st" MT_SRV="$F/srv/github.com/o/r.git"
  mkdir -p "$MT_STATE/pr"; echo false > "$MT_STATE/mq"
  [ -d "$FXT" ] || fxtpl
  cp -pR "$FXT/." "$F/"
  R="$F/repo"; WT="$R/.claude/worktrees/$SLUG"
  g -C "$F/p" remote set-url origin "$MT_SRV"; g -C "$R" remote set-url origin "$MT_SRV"
  printf 'gitdir: %s\n' "$R/.git/worktrees/$SLUG" > "$WT/.git"; g -C "$R" worktree repair "$WT" >/dev/null 2>&1
  for c in "$F/p" "$R" "$WT"; do g -C "$c" update-index -q --refresh; done
  TB=$(git -C "$F/p" rev-parse master); B=$TB; H0=$(git -C "$F/p" rev-parse "$BR")
  V="$F/vault"; mkdir -p "$V"
  printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 2\nverifier: "true"\n---\n\nProject root: `%s`\n\n## Queue\n\n- [[%s]]\n' "$R" "$SLUG" > "$V/ro.md"
  printf -- '---\ntags: [task]\nstatus: review\nscope: cross-cutting\nrollout: "[[ro]]"\npr: %s\nready: 2026-10-02T11:00+00:00\nintegrating: 2026-10-02T11:30+00:00\nreview_rounds_used: 1\n---\n\n## Notes\n\nt5\n' "$PR" > "$V/$SLUG.md"
}
# main <file> <content> [subject]: a commit on origin's master from p; B is the new tip.
main() {
  g -C "$F/p" checkout -q master; g -C "$F/p" pull -q --ff-only origin master 2>/dev/null
  printf '%s\n' "$2" > "$F/p/$1"; g -C "$F/p" add "$1"; g -C "$F/p" commit -q -m "${3:-main $1}"; g -C "$F/p" push -q origin master
  B=$(git -C "$F/p" rev-parse HEAD)
}
# onbranch <cmd…>: run a git command in p on origin's $BR, then push it (a repair, an integrator, an own-run merge).
onbranch() { g -C "$F/p" fetch -q origin; g -C "$F/p" checkout -q -B "$BR" "origin/$BR"; g -C "$F/p" "$@" >/dev/null; g -C "$F/p" push -q origin "$BR"; g -C "$F/p" checkout -q master; }
# j <json> <python expr over d>: one value of a JSON document (strings bare, the rest as compact JSON).
j() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); v=eval(sys.argv[1]); print(v if isinstance(v, str) else json.dumps(v, separators=(",", ":"), ensure_ascii=False))' "$2"; }
loglines() { awk '/^## Integration log/{on=1; next} /^## /{on=0} on && NF' "$V/$SLUG.md"; }
# setkey <note> <key> <value>: set (or add) one frontmatter key.
setkey() {
  python3 - "$1" "$2" "$3" <<'PY'
import re, sys
p, k, v = sys.argv[1:]
t = open(p).read()
head, rest = t.split("\n---\n", 1)
lines = head.split("\n")
for i, l in enumerate(lines):
    if re.match(rf"^{re.escape(k)}:", l):
        lines[i] = f"{k}: {v}"
        break
else:
    lines.append(f"{k}: {v}")
open(p, "w").write("\n".join(lines) + "\n---\n" + rest)
PY
}
mkpr() {  # mkpr <n> <head>: GitHub's PR n (audit-fix/t5 into master) with its head at <head>
  local d="$MT_STATE/pr/$1"; rm -rf "$d"; mkdir -p "$d"
  echo OPEN > "$d/state"; echo master > "$d/baseRefName"; echo "$2" > "$d/headRefOid"
  echo "$BR" > "$d/headRefName"; echo CLEAN > "$d/mergeStateStatus"; echo "https://github.com/o/r/pull/$1" > "$d/url"
}
# within <s> <cmd…>: poll <cmd> every 0.1 s until it succeeds (0) or <s> s of wall clock pass (1).
within() { local end=$((SECONDS + $1)); shift; until "$@" 2>/dev/null; do [ "$SECONDS" -ge "$end" ] && return 1; sleep 0.1; done; }

# ifx <name> [inert_paths TOML value]: fx with the ssh origin, HOME and the record of its own. The clone's GitHub ssh
# origin is served by the fake ssh (land.sh --origin-slug reads `remote get-url`), HOME holds a rollouts.toml of its own
# when a value is given, and the Run record its own dir (the Inert cases read it, so THREAD_TEST_EVENTS_DIR does not
# apply). The caller unsets SRV LOG_SSH GIT_SSH_COMMAND GIT_SSH_VARIANT once its ssh cases end.
ifx() {
  [ -x "$tmp/bin/fake-ssh" ] || { cp "$root/tests/fixtures/land/fake-ssh.sh" "$tmp/bin/fake-ssh"; chmod +x "$tmp/bin/fake-ssh"; }
  fx "$1"
  export SRV="$F/srv/github.com" LOG_SSH="$F/ssh.log" GIT_SSH_COMMAND="$tmp/bin/fake-ssh" GIT_SSH_VARIANT=ssh
  g -C "$R" remote set-url origin git@github.com:o/r.git
  IH="$F/home"; IEV="$F/events"; mkdir -p "$IH/.config/thread"
  if [ -n "${2-}" ]; then printf 'schema = 2\n\n[repo."o/r"]\ninert_paths = %s\n' "$2" > "$IH/.config/thread/rollouts.toml"; fi
}

# rvfx <name> [inert_paths]: the RACE revert's fixture (ADR 0046). fx (or ifx, for the Inert cases) plus M, the task's
# squash merge on origin's master (PR #5 MERGED as M), the rollout's RACE line and `revert started: M`, and a queued
# proj-t6. srv refuses a non-fast-forward push, the fake gh's squash takes the PR head's tree (squash.tree head) and a PR
# it opened follows its branch (headRefOid.live). RVHOME is the HOME revert runs under: ifx's, else an empty one.
rvfx() {
  if [ $# -gt 1 ]; then ifx "$1" "$2"; RVHOME="$IH"; else fx "$1"; RVHOME="$tmp/rv-home"; mkdir -p "$RVHOME"; fi
  RVEV="$F/events"; mkdir -p "$RVEV"
  git --git-dir "$MT_SRV" config receive.denyNonFastForwards true
  g -C "$F/p" fetch -q origin; g -C "$F/p" checkout -q master
  g -C "$F/p" merge -q --squash "origin/$BR" >/dev/null 2>&1; g -C "$F/p" commit -q -m "task t5 (#5)"; g -C "$F/p" push -q origin master
  M=$(git -C "$F/p" rev-parse HEAD); B=$M
  mkpr 5 "$H0"; echo MERGED > "$MT_STATE/pr/5/state"; echo "$M" > "$MT_STATE/pr/5/mergeCommit"
  echo head > "$MT_STATE/squash.tree"
  printf -- '- [[proj-t6]]\n' >> "$V/ro.md"
  printf -- '---\ntags: [task]\nstatus: open\nrollout: "[[ro]]"\n---\n\nt6\n' > "$V/proj-t6.md"
  printf '\n## Race log\n\n- 2026-10-02T12:00+00:00 [[%s]] RACE: PR #5 merged as %s on parent %s at head %s, not the integrated pair (head %s, base %s); origin/master holds an unverified combination; re-verify it\n- 2026-10-02T12:10+00:00 [[%s]] revert started: %s (re-verify rc 1, red after the Flake check)\n' \
    "$SLUG" "$M" "$TB" "$H0" "$H0" "$TB" "$SLUG" "$M" >> "$V/ro.md"
}
npc() { grep -c '^pr create' "$MT_STATE/gh.log"; }   # the revert PRs the fake gh opened

# The Mac verdict (p54-15): its file, and one field of it.
MACF() { printf '%s' "$R/.claude/integration/$SLUG.mac.json"; }
macf() { j "$(cat "$(MACF)" 2>/dev/null || echo '{}')" "$1"; }
