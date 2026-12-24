# tests/lib/git-env-canary-fx.sh: the git-env canary's scene, shared by tests/git-env-canary.test.sh and
# tests/git-env-canary-target.test.sh (p70-5). Sourced by each after its own preamble, which sets TMP, CAN (the canary
# script) and the env (THREAD_EVENTS_DIR, THREAD_NOTE_LOCK_DIR, THREAD_HEAT_LEVEL); it binds the scene's names and the
# template's path, and creates nothing until a scene is built. bash 3.2-compatible (macOS).

g() { git -c user.name=t -c user.email=t@t -c init.defaultBranch=master -c commit.gpgsign=false "$@"; }

S=""; O=""; R=""; V=""; RO=""; C2=""
# scen <name>: a fresh origin ($O, bare, the only remote), the shared checkout $R (a clone on master), a second
# clone $C2 (another session pushing to origin), the vault $V with the rollout note $RO (Project root: $R) and the
# records under $S/state. The three repos are built once, in $SCENT, and each scene copies them (scentpl): the copy
# points both clones' origin at its own $O and refreshes their indexes (a copied file's inode and ctime are new). The
# seed's first commit holds a.txt, and whatever the suite's scen_seed <dir> writes beside it (git-env-canary.test.sh's
# close-out paths), so this file names none of them.
SCENT="$TMP/scen-template"
scentpl() {
  local X="$SCENT" s="$TMP/scen-seed"
  g init -q --bare "$X/origin.git"
  g init -q "$s"
  echo a > "$s/a.txt"
  if declare -F scen_seed >/dev/null; then scen_seed "$s"; fi
  g -C "$s" add -A; g -C "$s" commit -q -m init
  echo b >> "$s/a.txt"; g -C "$s" commit -q -am second
  g -C "$s" push -q "$X/origin.git" master
  g clone -q "$X/origin.git" "$X/repo"; g clone -q "$X/origin.git" "$X/clone2"
}
scen() {
  S="$TMP/$1"; O="$S/origin.git"; R="$S/repo"; C2="$S/clone2"; V="$S/vault"; RO="$V/ro.md"
  [ -d "$SCENT" ] || scentpl
  mkdir -p "$S" "$V"
  export THREAD_GIT_ENV_DIR="$S/state"
  cp -pR "$SCENT/." "$S/"
  for c in "$R" "$C2"; do g -C "$c" remote set-url origin "$O"; g -C "$c" update-index -q --refresh; done
  mkro "$R"
  echo "== $1"
}
# mkro <Project root | -> — the rollout note
mkro() {
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n---\n\n## Notes\n\n'
    [ "$1" = "-" ] || printf 'Project root: `%s`\n' "$1"
    printf '\n## Queue\n\n- [[A]]\n'; } > "$RO"
}
# mkt <slug> <status> [frontmatter lines...] — a task note linked to the rollout
mkt() {
  local s=$1 st=$2; shift 2
  { printf -- '---\ntags: [task]\nstatus: %s\nrollout: "[[ro]]"\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\nbody\n'; } > "$V/$s.md"
}
# can <verb> [args...] -> $rc, $out, $err. --tasks-dir is ${TD:-$V}.
can() {
  local verb=$1; shift
  python3 "$CAN" "$verb" --rollout "$RO" --tasks-dir "${TD:-$V}" "$@" > "$S/out" 2> "$S/err"; rc=$?
  out=$(cat "$S/out"); err=$(cat "$S/err")
}
arm() { can arm --slug "$1" --kind "${2:-task}"; }   # the canary binds R and B itself (p70-5); it takes neither flag (p77-2)
recp() { printf '%s/ro/%s.%s.json' "$THREAD_GIT_ENV_DIR" "$1" "${2:-task}"; }
# recf <slug> <kind> <field> — one record field as JSON ("<none>" when the record is absent)
recf() { local p; p=$(recp "$1" "$2"); [ -f "$p" ] || { echo "<none>"; return; }; python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1])).get(sys.argv[2])))' "$p" "$3"; }
