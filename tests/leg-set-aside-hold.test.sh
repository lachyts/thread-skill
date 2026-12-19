#!/usr/bin/env bash
# p71-2 (ADR 0090 § p71-2): a task set aside holds no work that does not depend on it (skills/execute/scripts/leg.py's
# hold_of, aside_holds and set-aside's stamps; skills/_shared/scripts/unfinished-rollout.py `waiting`, `hold`, `check`).
#   H1  the Verify fixture: a stuck chain whose only row was set aside and reverted holds nothing; a later chain over the
#       same folder is `next`, held by nothing.
#   H2  the live shape of 15 Dec: a holder whose one row was set aside before anyone claimed it holds neither its file
#       nor its `ext:` place: two completable chains (rule Y) and two never started (rule O) run.
#   H3  a stamped standing file holds that file alone, against a smoke row (Y) and an in-place writer (O); a copied
#       writer meets it at claim, by rank, as today.
#   H4  the legacy and fail-closed readings: an older engine's set-aside holds its cell, one it reverted holds only what
#       no revert undoes; a damaged record holds the cell.
#   H5  a named wait holds only what stands while it waits; a plain dependency, and a stamp claimed since, hold the cell.
#   H6  an unowned row in progress no longer widens a stuck chain to its whole claim; a person's still does.
#   H7  must not break: an empty cell fails closed, an open Leg's (M) holds, a ready chain never yields for a released
#       cell, and a hand-back brings the cell back.
#   H8  the legacy reader: a chain on an engine snapshot from before p71-2 reads every chain by the old rule; its stop
#       his while its row's ## Launch does not declare the server, the system's in its routed twin (p72-1).
#   H9  (p72-1) the Stops pass's hand-back and take-back leave the hold as it was: a never-begun row holds nothing and
#       a begun row its cell, before the hand-back and after wait-on --not-taken.
#   P1-P2 (p71-3, ADR 0090 § p71-3) the Waiting list says whose stop holds a passed-over row, and since when: a holder at
#       work gives none; a serial holder gives the stops of the rows that hold the place its line names (and of the
#       rows those wait on); with two holders the his stop decides. W2, W9 and H8 read it on their own fixtures.
#   W1-W10  the writer, through leg.py: what each set-aside stamps, the carry rule, the gate at a first claim,
#       --nothing-stands, a person's row, and claim's re-entry.
#   W11 (p72-2) a gate met mid-work: set-aside --mid-work keeps the row's in-place places at its first claim; beside
#       --nothing-stands, or on a block set-aside, it is usage.
# Temp vaults (one per scenario), a temp git repo for repo: tokens, HOME, the lock dirs and the Run record temp; --now
# and --session pinned. Fast tier. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
LEG="$root/skills/execute/scripts/leg.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"
UR="$root/skills/_shared/scripts/unfinished-rollout.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
git config --global user.name t; git config --global user.email t@t.invalid; git config --global init.defaultBranch master
export LANDING_REGISTER="$TMP/register.md"; : > "$LANDING_REGISTER"
export THREAD_LEG_LOCK_DIR="$TMP/locks" THREAD_EVENTS_DIR="$TMP/events" TMPDIR="$TMP/t" THREAD_HEAT_LEVEL=0
export THREAD_CHAIN_COPY_DIR="$TMP/chains" THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh"
mkdir -p "$TMPDIR" "$TMP/bin"
printf '#!/bin/sh\nexit 1\n' > "$TMP/bin/gh"; chmod +x "$TMP/bin/gh"; export PATH="$TMP/bin:$PATH"

F="$TMP/launch"; R="$TMP/r"; mkdir -p "$F" "$R"
git init -q "$R"; echo base > "$R/a.txt"; git -C "$R" add -A; git -C "$R" commit -qm base
SHA=$(git -C "$R" rev-parse HEAD)
NOW=2026-12-15T00:00+00:00
B1="- 2026-12-01T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F"
B2="- 2026-12-02T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F"
STUCK="- 2026-12-02T06:00+00:00 Leg 1 closed: chain stuck: 1 set aside"
L() { printf -- '- 2026-12-01T01:00+00:00 Leg 1 %s' "$1"; }   # one Leg 1 log line
# vscen <name>: a fresh vault ($V, tasks at $T) for one scenario, so each `waiting` reads only its own chains
vscen() { V="$TMP/$1/vault"; T="$V/Work/Tasks"; mkdir -p "$T"; git init -q "$V"; echo "== $1"; }
# mkc <rollout> <row>...: a serial note, `start: unattended` (UN=0 leaves it off), one Queue row per
# <slug>~<status>~<token>[,<token>]...[~<frontmatter line>]... (`\n` in a line is a newline; a done row is `leg: 1`),
# launched from $F. COPIES: its `chain_copies:` value (default `[]`; `-` writes no key). LOG: its Leg log lines; XFM:
# more rollout frontmatter.
mkc() {
  python3 - "$T" "$F" "$@" <<'PY'
import os, sys
T, F, slug, *rows = sys.argv[1:]
toks, lines = [], []
for i, r in enumerate(rows, 1):
    t, st, cell, *extra = r.split("~")
    mine = [x for x in cell.split(",") if x]
    toks += [x for x in mine if x not in toks]
    lines.append(f"| {i} | [[{t}\\|{t}]] | `cc-demo` from `{F}` | {' '.join(f'`{x}`' for x in mine)} |")
    fm = [f"status: {st}", f'rollout: "[[{slug}]]"'] + (["leg: 1"] if st == "done" else [])
    fm += [e.replace("\\n", "\n") for e in extra]
    open(f"{T}/{t}.md", "w").write("---\ntags: [task]\n" + "\n".join(fm) + '\nprojects:\n  - "[[Demo]]"\n---\n\n## Notes\n\nDo it.\n')
un = "" if os.environ.get("UN") == "0" else "start: unattended\n"
cp = os.environ.get("COPIES", "[]")
cp = "" if cp == "-" else f"chain_copies: {cp}\n"
xfm = os.environ.get("XFM", "")
xfm = xfm.replace("\\n", "\n") + "\n" if xfm else ""
text = ("---\ntags:\n  - task\n  - rollout\nstatus: open\nprojects:\n  - \"[[Demo]]\"\ncaptured: 2026-12-01\n"
        f"protocol_version: 5\nshape: serial\n{un}{cp}{xfm}surfaces:\n"
        + "".join(f'  - "{x}"\n' for x in toks) + "---\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n"
        + "\n".join(lines) + "\n\n## Post-rollout\n\nRollout-specific items go here:\n")
log = os.environ.get("LOG", "")
if log:
    text += f"\n## Leg log\n\n{log}\n"
open(f"{T}/{slug}.md", "w").write(text)
PY
}
# mkt <slug> <status> [frontmatter line]...: a loose task note, in no rollout
mkt() {
  local s=$1 st=$2 l; shift 2
  { printf -- '---\ntags: [task]\nstatus: %s\nprojects:\n  - "[[Demo]]"\n' "$st"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nDo %s.\n' "$s"; } > "$T/$s.md"
}
# fm <slug> <key> <value>: set (or add) one frontmatter key; fm <slug> <key> drops it. fmv <slug> <key>: its value
fm() {
  python3 - "$T/$1.md" "$2" "${3-}" "$#" <<'PY'
import re, sys
p, k, v, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
head, sep, body = open(p).read()[4:].partition("\n---\n")
lines = [x for x in head.split("\n") if not re.match(rf"^{re.escape(k)}:", x)]
if n == 3:
    lines.insert(1, f"{k}: {v}")
open(p, "w").write("---\n" + "\n".join(lines) + sep + body)
PY
}
fmv() { python3 -c 'import re, sys
t = open(sys.argv[1]).read().split("\n---\n", 1)[0]
m = re.search(r"^" + re.escape(sys.argv[2]) + r":[ \t]*(.*)$", t, re.M)
print(m.group(1).strip() if m else "<none>")' "$T/$1.md" "$2"; }
# hb <slug>: a hand-back, by hand: in progress, no owner
hb() { fm "$1" owner; fm "$1" status in_progress; }

# leg <rollout> <verb> [args]… → $out $rc (session SESS, default s1)
leg() {
  local ro=$1; shift
  out=$(cd "$F" && python3 "$LEG" "$@" --rollout "$T/$ro.md" --tasks-dir "$T" --vault "$V" --now "$NOW" \
        --session "${SESS:-s1}" 2>"$TMP/err"); rc=$?
}
q() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$out" "$1" 2>/dev/null; }
ur() { out=$(cd "$F" && python3 "$UR" "$@" --tasks-dir "$T" 2>"$TMP/err"); rc=$?; }
waiting() { ur waiting --now "$NOW"; W=$out; }
w() { out=$W q "$1"; }
row() { out=$W q "next((x['held_by'] for x in d['waiting'] if x['slug'] == '$1'), 'off')"; }
# held <slug>: its (held_by, held_on, held_since), `-` for a key it does not carry (p71-3)
held() { out=$W q "next(((x['held_by'], x.get('held_on', '-'), x.get('held_since', '-')) for x in d['waiting'] if x['slug'] == '$1'), 'off')"; }
hold() { ur hold --rollout "$1"; }
chk() { ur check --shape serial --resume "$@"; }
VERR() { cat "$TMP/err"; }

# ════ H1: the Verify fixture ═════════════════════════════════════════════════════════════════════════════════════════
vscen h1
COPIES="[\"$R -> $TMP/chains/h1a\"]" LOG="$B1"$'\n'"$(L 'claimed [[a1]]')"$'\n'"$(L "reverted $SHA in $TMP/chains/h1a")"$'\n'"$(L 'set aside [[a1]] (blocked): r')"$'\n'"$STUCK" \
  mkc h1a "a1~blocked~repo:$R//dir/~leg_base: [\"$TMP/chains/h1a@$SHA\"]~leg_standing: []"
COPIES="[\"$R -> $TMP/chains/h1b\"]" LOG="$B2"$'\n'"$STUCK" mkc h1b "b1~done~repo:$R//dir/s.txt" "b2~open~repo:$R//dir/"
waiting
ok "$(w 'd["next"]')|$(row h1b)" "h1b|None" "H1: the second chain over the folder is next, held by nothing"
hold h1a
ok "$(q '[d["scope"], d["held"], d["released"]]')|$(q 'd["rows"][0]["holds"]')" "['stuck', [], ['repo:$R//dir/']]|[]" \
  "H1: the stuck chain whose only row was set aside and reverted holds nothing, and releases its claim"
ok "$(q 'list(d)')" "['rollout', 'shape', 'scope', 'why', 'held', 'released', 'rows']" "H1: the hold verb names its rows"

# ════ H2: the live shape (a row set aside at a preflight, never claimed) ═════════════════════════════════════════════
vscen h2
LOG="$B1"$'\n'"$(L 'set aside [[h1]] (blocked): preflight: cms did not answer')"$'\n'"$STUCK" COPIES="[\"$R -> $TMP/chains/h2h\"]" \
  mkc h2h "h1~blocked~ext:cms,repo:$R//h2/tokens.md"
for c in 1 2; do
  COPIES="[\"$R -> $TMP/chains/h2c$c\"]" LOG="$B2"$'\n'"$STUCK" mkc h2c$c "c${c}~done~repo:$R//h2/tokens.md"
  COPIES="[\"$R -> $TMP/chains/h2n$c\"]" mkc h2n$c "n${c}~open~ext:cms"
done
waiting
ok "$(row h2c1)|$(row h2c2)|$(row h2n1)|$(row h2n2)" "None|None|None|h2n1" \
  "H2: the completable chains' smoke rows (Y) and the never-started chains' ext:cms rows (O) run: the second waits only on its peer"
hold h2h; ok "$(q '[d["held"], d["rows"][0]["holdsWhy"]]')" "[[], 'never begun']" "H2: the holder holds nothing: its row never began"

# ════ H3: a standing file holds that file alone ══════════════════════════════════════════════════════════════════════
vscen h3
COPIES="[\"$R -> $TMP/chains/h3a\"]" LOG="$B1"$'\n'"$(L 'claimed [[a1]]')"$'\n'"$(L 'set aside [[a1]] (blocked): r')"$'\n'"$STUCK" \
  mkc h3a "a1~blocked~repo:$R//dir/~leg_base: [\"$TMP/chains/h3a@$SHA\"]~leg_standing: [\"repo:$R//dir/f.py\"]"
COPIES="[\"$R -> $TMP/chains/h3b\"]" LOG="$B2"$'\n'"$STUCK" mkc h3b "b1~done~repo:$R//dir/f.py" "b2~open~vault:Work/H3/B"
COPIES="[\"$R -> $TMP/chains/h3g\"]" LOG="$B2"$'\n'"$STUCK" mkc h3g "g1~done~repo:$R//dir/g.py" "g2~open~vault:Work/H3/G"
COPIES="[\"$R -> $TMP/chains/h3w\"]" mkc h3w "w1~open~repo:$R//dir/f.py"
hold h3a
ok "$(q '[d["held"], d["rows"][0]["holds"], d["rows"][0]["holdsWhy"]]')" \
  "[['repo:$R//dir/f.py'], ['repo:$R//dir/f.py'], 'set aside, standing work']" "H3: the row holds its standing file alone"
ok "$(q 'd["released"]')" "['repo:$R//dir/']" "H3: … and released names its folder whole (the claim less held, by exact token): status § 5 prints it less the held files"
waiting
ok "$(row h3b)|$(row h3g)" "h3a|None" "H3: a smoke row on the standing file yields to it (Y); one on another file of the folder does not"
ok "$(row h3w)" "None" "H3: writer control: a copied writer of the file is no begin wait (they meet at claim, by rank)"
rm -f "${T:?}/h3w.md" "${T:?}/w1.md"   # the copied writer leaves, so the in-place one below is the only writer
COPIES=- mkc h3x "x1~open~repo:$R//dir/f.py"
chk h3x --surface "repo:$R//dir/f.py"
ok "$out|$rc" "refuse h3a|3" "H3: … the same writer in place waits on the standing file (O)"

# ════ H4: the legacy and fail-closed readings ════════════════════════════════════════════════════════════════════════
vscen h4
C4="$TMP/chains/h4"; BASE="leg_base: [\"$C4@$SHA\"]"
aside() { printf '%s\n%s\n%s\n%s' "$B1" "$(L "claimed [[$1]]")" "$(L "set aside [[$1]] (blocked): r")" "$STUCK"; }
LOG="$(aside a1x)" COPIES="[\"$R -> $C4\"]" mkc h4a "a1x~blocked~repo:$R//h4a/~$BASE"
REV="$B1"$'\n'"$(L 'claimed [[b1x]]')"$'\n'"$(L "reverted $SHA in $C4")"$'\n'"$(L 'set aside [[b1x]] (blocked): r')"
REV="$REV"$'\n'"$(L 'claimed [[b2x]]')"$'\n'"$(L "reverted $SHA in $C4")"$'\n'"$(L 'set aside [[b2x]] (blocked): r')"$'\n'"$STUCK"
LOG="$REV" COPIES="[\"$R -> $C4\"]" mkc h4b "b1x~blocked~repo:$R//h4b/~$BASE" "b2x~blocked~vault:Work/H4/B,repo:$R//h4b2/~$BASE"
LOG="$(aside c1x)" COPIES="[\"$R -> $C4\"]" mkc h4c "c1x~blocked~repo:$R//h4c/~leg_base: []"
LOG="$(aside d1x)" COPIES="[\"$R -> $C4\"]" mkc h4d "d1x~blocked~repo:$R//h4d/~leg_base: [\"garbage\"]"
LOG="$(aside e1x)" COPIES="[\"$R -> $C4\"]" mkc h4e "e1x~blocked~repo:$R//h4e/~$BASE~leg_standing: [\"cell\"]"
LOG="$(aside f1x)" COPIES="[\"$R -> $C4\"]" mkc h4f "f1x~blocked~repo:$R//h4f/~$BASE~leg_standing: [\"bogus:x\"]"
LOG="$(aside g1x)" COPIES="[\"$R -> $C4\"]" mkc h4g "g1x~blocked~repo:$R//h4g/"
hold h4a; ok "$(q 'd["held"]')" "['repo:$R//h4a/']" "H4: an older engine's set-aside of a begun row, no record: its cell"
hold h4b; ok "$(q 'd["held"]')|$(q '[x["holdsWhy"] for x in d["rows"]]')" \
  "['vault:Work/H4/B']|['set aside, reverted by an older engine', 'set aside, reverted by an older engine']" \
  "H4: one it reverted holds none of its copied repo: cell, and keeps a vault: token beside it"
hold h4c; ok "$(q 'd["held"]')" "['repo:$R//h4c/']" "H4: leg_base: [] and no record: its cell"
hold h4d; ok "$(q 'd["held"]')" "['repo:$R//h4d/']" "H4: a damaged leg_base item and no record: its cell"
hold h4e; ok "$(q '[d["held"], d["rows"][0]["holdsWhy"]]')" "[['repo:$R//h4e/'], 'set aside, no standing record: its whole cell']" \
  "H4: the cell sentinel: its cell"
hold h4f; ok "$(q 'd["held"]')" "['repo:$R//h4f/']" "H4: a malformed stamp token: its cell"
hold h4g; ok "$(q 'd["held"]')" "['repo:$R//h4g/']" "H4: no leg_base key but a claimed line: its cell"

# ════ H5: a named wait ══════════════════════════════════════════════════════════════════════════════════════════════
vscen h5
mkt fu5 open; mkt fu5b open
waited() { printf '%s\n%s\n%s\n%s' "$B1" "$(L "claimed [[$1]]")" "$(L "set aside [[$1]] (open): r; waits on [[fu5]]")" "$STUCK"; }
NW='blocked-by:\n  - "[[fu5]]"'
LOG="$(waited n1)" mkc h5a "n1~open~vault:Work/H5/N~$NW~leg_base: []~leg_standing: []"
LOG="$B1"$'\n'"$STUCK" mkc h5b "m1~open~vault:Work/H5/M~depends-on:\n  - \"[[fu5b]]\""
LOG="$(waited k1)"$'\n'"- 2026-12-03T00:00+00:00 Leg 2 began: leg-2 session s0 in cc-demo from $F"$'\n'"- 2026-12-03T00:01+00:00 Leg 2 claimed [[k1]]"$'\n'"- 2026-12-03T00:02+00:00 Leg 2 closed: chain stuck: 0 set aside" \
  mkc h5c "k1~open~vault:Work/H5/C~$NW~leg_base: []~leg_standing: []"
leg h5a status; ok "$(q '[d["hold"]["unlanded"], d["hold"]["rows"][0]["holds"]]')" "[[], []]" "H5: a named wait holds nothing of its released cell"
leg h5b status; ok "$(q 'd["hold"]["unlanded"]')" "['vault:Work/H5/M']" "H5: a plain dependency with no stamp holds its cell"
leg h5c status; ok "$(q 'd["hold"]["unlanded"]')" "['vault:Work/H5/C']" "H5: a stamp with a claim since is not read: its cell"
fm fu5 status done
leg h5a status; ok "$(q '[d["hold"]["unlanded"], d["hold"]["rows"][0]["holds"], d["hold"]["rows"][0]["holdsWhy"]]')" \
  "[['vault:Work/H5/N'], ['vault:Work/H5/N'], None]" "H5: once the awaited task is done, its cell again"

# ════ H6: an unowned row in progress ═══════════════════════════════════════════════════════════════════════════════
vscen h6
mkt fu6 open
LOG="$B1"$'\n'"$STUCK" mkc h6s "s1~in_progress~repo:$R//h6/x.py~depends-on:\n  - \"[[fu6]]\""
COPIES=- mkc h6p "p1~open~repo:$R//h6/other.py"
hold h6s; ok "$(q '[d["scope"], d["held"]]')" "['stuck', ['repo:$R//h6/x.py']]" "H6: a stuck chain's unowned row in progress holds its cell, no more"
chk h6p --surface "repo:$R//h6/other.py"
ok "$out|$rc|$(VERR | grep -c 'reads in progress')" "none|0|0" "H6: … so an in-place peer on another file of the checkout runs, with no WARN"
fm s1 owner lachy
hold h6s; ok "$(q '[d["scope"], d["held"]]')" "['whole', ['repo:$R//h6/x.py']]" "H6: control: a person's row in progress widens it"
chk h6p --surface "repo:$R//h6/other.py"
ok "$out|$rc|$(VERR | grep -c 'chain stuck, but \[\[s1\]\] reads in progress')" "refuse h6s|3|1" "H6: … and the peer waits its checkout turn, with the WARN"

# ════ H7: must not break ═══════════════════════════════════════════════════════════════════════════════════════════
vscen h7
LOG="$B1"$'\n'"$STUCK" mkc h7a "a0~done~vault:Work/H7/A0" "a1~blocked~~leg_standing: []"
hold h7a; ok "$(q '[d["scope"], d["held"]]')" "['whole', ['vault:Work/H7/A0']]" "H7: a set-aside row with an empty cell fails closed to the whole claim"
LOG="$B1" mkc h7b "b1~blocked~vault:Work/H7/B~leg_base: []~leg_standing: []" "b2~open~vault:Work/H7/B2"
mkc h7c "c1~open~vault:Work/H7/B"
LOG="$B1"$'\n'"$STUCK" mkc h7d "d1~blocked~vault:Work/H7/D~leg_base: []~leg_standing: []" "d2~open~vault:Work/H7/D2"
mkc h7e "e1~open~vault:Work/H7/D"
waiting
ok "$(row h7c)" "h7b" "H7: an open Leg still holds another chain off its released row's place (M)"
ok "$(row h7d)|$(row h7e)" "None|None" "H7: a ready chain never yields for its released cell, and a chain on it runs"
hb d1; leg h7d status
ok "$(q '[d["hold"]["unlanded"], d["hold"]["rows"][0]["holds"], d["hold"]["rows"][0]["holdsWhy"]]')" \
  "[['vault:Work/H7/D', 'vault:Work/H7/D2'], ['vault:Work/H7/D'], None]" "H7: after a hand-back the row's cell is back"

# ════ H8: the legacy reader ═══════════════════════════════════════════════════════════════════════════════════════
vscen h8
SNAP="$TMP/snap"; mkdir -p "$SNAP/skills/_shared/scripts"
printf '# an engine from before p71-2\n# --surface-wait\ndef leads_back(\n' > "$SNAP/skills/_shared/scripts/unfinished-rollout.py"
LOG="$B1"$'\n'"$(L 'set aside [[h1]] (blocked): preflight')"$'\n'"$STUCK" COPIES="[\"$R -> $TMP/chains/h8h\"]" \
  mkc h8h "h1~blocked~ext:cms,repo:$R//h8/tokens.md"
printf '\n## Blocker diagnosis\n\nSet aside by Leg 1 of [[h8h]]: preflight: mcp__claude_ai_Webflow did not answer\n' >> "$T/h1.md"
XFM="engine_snapshot: \"$SNAP\"" COPIES="[\"$R -> $TMP/chains/h8r\"]" LOG="$B2"$'\n'"$STUCK" mkc h8r "r1~done~repo:$R//h8/tokens.md"
waiting; ok "$(row h8r)" "h8h" "H8: a chain on a snapshot from before p71-2 still reads the holder's whole cell, as its own begin does"
ok "$(held h8r)" "('h8h', 'him', '2026-12-01T01:00:00Z')" \
  "H8 (p71-3): … so its stop is read by that rule too: the never-begun row's preflight sign-in, his, since its line"
chk h8r --surface "repo:$R//h8/tokens.md"; ok "$out|$rc" "refuse h8h|3" "H8: … and check --resume agrees"
printf 'byCell\n' >> "$SNAP/skills/_shared/scripts/unfinished-rollout.py"
waiting; ok "$(row h8r)" "None" "H8: a snapshot that carries the new reading reads it: freed"
# H8's routed twin (p72-1): the same shape, the row's note declaring the server under ## Launch: the system's
vscen h8t
SNAPT="$TMP/snapt"; mkdir -p "$SNAPT/skills/_shared/scripts"
printf '# an engine from before p71-2\n# --surface-wait\ndef leads_back(\n' > "$SNAPT/skills/_shared/scripts/unfinished-rollout.py"
LOG="$B1"$'\n'"$(L 'set aside [[t1]] (blocked): preflight')"$'\n'"$STUCK" COPIES="[\"$R -> $TMP/chains/h8th\"]" \
  mkc h8th "t1~blocked~ext:cms,repo:$R//h8t/tokens.md"
printf '\n## Blocker diagnosis\n\nSet aside by Leg 1 of [[h8th]]: preflight: mcp__claude_ai_Webflow did not answer\n\n## Launch\n\n- **MCP:** required `mcp__claude_ai_Webflow__*`\n' >> "$T/t1.md"
XFM="engine_snapshot: \"$SNAPT\"" COPIES="[\"$R -> $TMP/chains/h8tr\"]" LOG="$B2"$'\n'"$STUCK" mkc h8tr "u1~done~repo:$R//h8t/tokens.md"
waiting; ok "$(held h8tr)" "('h8th', 'system', '2026-12-01T01:00:00Z')" \
  "H8 (p72-1): its routed twin, the server declared under ## Launch: the system's (the Stops pass hands it back first)"

# ════ H9: the Stops pass's hand-back and take-back leave the hold as it was (p72-1) ═══════════════════════════════════
vscen h9
RN() { out=$(python3 "$RR" "$@" --tasks-dir "$T" --now "${RNOW:-$NOW}" --gh-bin "$TMP/bin/gh" 2>"$TMP/err"); rc=$?; }
key9() { python3 -c 'import hashlib, sys; print(hashlib.sha256(("set-aside\n" + sys.argv[1]).encode()).hexdigest()[:12])' "$1"; }
PRE9() { printf 'Set aside by Leg 1 of [[%s]]: preflight: webflow did not answer' "$1"; }
LOG="$B1"$'\n'"$(L 'set aside [[n1]] (blocked): preflight')"$'\n'"$STUCK" mkc h9n "n1~blocked~vault:Work/H9/N"
LOG="$B1"$'\n'"$(L 'claimed [[g1]]')"$'\n'"$(L 'set aside [[g1]] (blocked): preflight')"$'\n'"$STUCK" mkc h9g "g1~blocked~vault:Work/H9/G"
for x in "n1 h9n" "g1 h9g"; do set -- $x
  printf '\n## Blocker diagnosis\n\n### Run 1 (2026-12-01T01:00+00:00)\n\n%s\n\n## Launch\n\n- **MCP:** required `mcp__webflow__*`\n' "$(PRE9 $2)" >> "$T/$1.md"
done
hold h9n; N9=$(q 'd["held"]'); hold h9g; G9=$(q 'd["held"]')
ok "$N9|$G9" "[]|['vault:Work/H9/G']" "H9: before: the never-begun row holds nothing, the begun row its cell"
T21=2026-12-15T21:00+00:00
for x in "n1 h9n" "g1 h9g"; do set -- $x; K9=$(key9 "$(PRE9 $2)")
  RN stops-record --begin --act handed-back --key "$K9" --home $1 --why 'a signed-in session may take it'; a=$rc
  out=$(python3 "$RR" hand-back --tasks $1 --tasks-dir "$T" --now "$NOW" 2>"$TMP/err"); b=$?
  RN stops-record --finish --key "$K9" --home $1; ok "$a|$b|$rc" "0|0|0" "H9: the pass hands [[$1]] back"
  NOW=$T21 leg $2 wait-on --task $1 --not-taken --why 'no signed-in session took it'; ok "$rc|$(fmv $1 status)" "0|blocked" "H9: … and takes it back"
done
hold h9n; ok "$(q 'd["held"]')" "$N9" "H9: after: the never-begun row still holds nothing"
hold h9g; ok "$(q 'd["held"]')" "$G9" "H9: after: the begun row still holds its cell"

# ════ W1-W6: the writer, through leg.py ═══════════════════════════════════════════════════════════════════════════
vscen w
mkt fu open; mkt fu2 open
mkc wa "w1~open~vault:Work/W/1" "w2~open~vault:Work/W/2" "w3~open~vault:Work/W/3" "w4~open~vault:Work/W/4" \
       "w5~open~vault:Work/W/5" "w6~open~vault:Work/W/6"
leg wa begin --cwd "$F"; ok "$rc" 0 "W: Leg 1 begins"
leg wa set-aside --task w3 --reason "a sign-in"
ok "$rc|$(q 'd["standing"]')|$(fmv w3 leg_standing)" "0|[]|[]" "W3: a queued row set aside before any claim stamps nothing standing"
leg wa claim --task w1; ok "$rc|$(q '"reentry" in d')" "0|False" "W6: a first claim prints no reentry"
leg wa set-aside --task w1 --reason "blocked on a key"
ok "$rc|$(q 'd["standing"]')|$(fmv w1 leg_standing)" "0|['vault:Work/W/1']|[\"vault:Work/W/1\"]" "W1: a claim then a plain set-aside stamps its vault place"
leg wa claim --task w2; leg wa set-aside --task w2 --reason r --nothing-stands
ok "$rc|$(fmv w2 leg_standing)" "0|[]" "W2: --nothing-stands stamps nothing standing"
leg wa claim --task w4; leg wa set-aside --task w4 --kind gate --gate "Spend: 1 USD on the API" --reason "unapproved gate"
ok "$rc|$(q 'd["status"]')|$(fmv w4 leg_standing)" "0|gate-pending|[]" "W4: a gate set-aside at a first claim stamps nothing standing"
leg wa claim --task w5; leg wa set-aside --task w5 --reason r --waits-on fu
ok "$rc|$(q 'd["status"]')|$(fmv w5 leg_standing)" "0|open|[\"vault:Work/W/5\"]" "W5: a named wait keeps its place"
leg wa claim --task w6; leg wa set-aside --task w6 --reason r --waits-on fu2 --nothing-stands
ok "$rc|$(fmv w6 leg_standing)" "0|[]" "W5: … and with --nothing-stands releases it"
leg wa close --outcome stuck --cwd "$F"; ok "$rc" 0 "W: Leg 1 closes stuck"
hold wa
ok "$(q 'd["held"]')|$(q '[(x["slug"], x["holdsWhy"]) for x in d["rows"] if x["holds"]]')" \
  "['vault:Work/W/1', 'vault:Work/W/5']|[('w1', 'set aside, standing work'), ('w5', 'set aside, standing work')]" \
  "W1: the chain holds only the places whose work stands"
mkc wb1 "x1~open~vault:Work/W/1"
mkc wbx "y2~open~vault:Work/W/2" "y3~open~vault:Work/W/3" "y4~open~vault:Work/W/4" "y6~open~vault:Work/W/6"
waiting; ok "$(row wb1)|$(row wbx)" "wa|None" "W2: a chain on a place whose work stands waits; one on the released places runs"
ok "$(held wb1)|$(held wbx)" "('wa', 'system', '2026-12-15T00:00:00Z')|(None, '-', '-')" \
  "W2 (p71-3): wb1 is held by w1's plain set-aside, the system's, since its line (w4's his spend gate holds nothing of it); wbx carries neither key"
# W6: the re-entry. w1 handed back; w3 handed back as an older engine's row (no stamp)
hb w1; fm w3 leg_standing; hb w3
SESS=s2 leg wa begin --cwd "$F"; ok "$rc|$(q 'd["leg"]')" "0|2" "W6: Leg 2 begins"
SESS=s2 leg wa claim --task w1
ok "$rc|$(q '[d["reentry"], d["kept"]]')|$(fmv w1 leg_standing)" "0|[True, []]|<none>" "W6: a claim after a clear prints reentry and drops the stamp"
SESS=s2 leg wa set-aside --task w1 --reason "still blocked"
SESS=s2 leg wa claim --task w3; ok "$rc|$(q 'd["reentry"]')" "0|True" "W6: … and so does an older engine's never-claimed row"
SESS=s2 leg wa set-aside --task w3 --reason "still a sign-in"; ok "$(fmv w3 leg_standing)" "[\"vault:Work/W/3\"]" "W6: claimed, its place stands at the next set-aside"

# ════ W7-W10: the carry, the gate at a later claim, a person's row ═══════════════════════════════════════════════════
vscen wc
mkc wc "c7~open~ext:cms" "c7b~open~ext:cms2" "c8~open~vault:Work/C8" "c8b~open~vault:Work/C8b" "c9~open~vault:Work/C9" \
       "c9b~open~vault:Work/C9b" "c10~in_progress~vault:Work/C10~owner: lachy"
leg wc begin --cwd "$F"; ok "$rc" 0 "W7: Leg 1 begins"
leg wc set-aside --task c7 --reason "preflight: cms did not answer"; hb c7
leg wc set-aside --task c7 --reason "preflight: cms did not answer"
ok "$rc|$(q '[d["carried"], d["standing"], d["kept"]]')|$(fmv c7 leg_standing)" "0|[True, [], []]|[]" \
  "W7: never claimed, handed back and set aside again: the carry keeps nothing standing"
leg wc set-aside --task c7b --reason "preflight"; fm c7b leg_standing; hb c7b
leg wc set-aside --task c7b --reason "preflight"
ok "$rc|$(q 'd["carried"]')|$(fmv c7b leg_standing)" "0|True|[]" "W7: … an older engine's row (no stamp) reads never begun, stamped so"
leg wc claim --task c8; leg wc set-aside --task c8 --reason r --nothing-stands; hb c8
leg wc set-aside --task c8 --reason r
ok "$rc|$(q 'd["carried"]')|$(fmv c8 leg_standing)" "0|True|[]" "W8: released, handed back and set aside again with no flag: still nothing"
leg wc claim --task c8b; leg wc set-aside --task c8b --reason r; hb c8b
leg wc set-aside --task c8b --reason r --nothing-stands
ok "$rc|$(q 'd["carried"]')|$(fmv c8b leg_standing)" "0|True|[\"vault:Work/C8b\"]" "W8: control: its place stood, and --nothing-stands with no claim since keeps it"
leg wc claim --task c9; leg wc set-aside --task c9 --kind gate --gate "Spend: 1 USD on the API" --reason gate
ok "$rc|$(fmv c9 leg_standing)" "0|[]" "W9: a gate at the row's first claim stamps nothing"
leg wc claim --task c9b; leg wc set-aside --task c9b --reason r; hb c9b
leg wc claim --task c9b; ok "$rc|$(q 'd["reentry"]')" "0|True" "W9: c9b claimed again"
leg wc set-aside --task c9b --kind gate --gate "Spend: 1 USD on the API" --reason gate
ok "$rc|$(fmv c9b leg_standing)" "0|[\"vault:Work/C9b\"]" "W9: a gate at a later claim keeps its place"
leg wc set-aside --task c10 --reason "his own"
ok "$rc|$(q 'd["standing"]')|$(fmv c10 leg_standing)" "0|['cell']|[\"cell\"]" "W10: a person's row, never claimed by a Leg: no record, so the cell"
leg wc close --outcome stuck --cwd "$F"; ok "$rc" 0 "W7: Leg 1 closes stuck"
hold wc
ok "$(q '[(x["slug"], x["holds"]) for x in d["rows"] if x["holds"]]')" \
  "[('c8b', ['vault:Work/C8b']), ('c9b', ['vault:Work/C9b']), ('c10', ['vault:Work/C10'])]" "W10: hold reads the person's row as its cell"
mkc wd "d1~open~ext:cms" "d2~open~ext:cms2"
mkc we "e1~open~vault:Work/C9b"; mkc wf "f1~open~vault:Work/C8b"
waiting; ok "$(row wd)" "None" "W7: a never-started chain over the released ext: places is held by nothing"
ok "$(held we)|$(held wf)" "('wc', 'him', '2026-12-15T00:00:00Z')|('wc', 'system', '2026-12-15T00:00:00Z')" \
  "W9 (p71-3): one holder, two readings: the row on C9b's place is held by its spend gate (his), the one on C8b's by a plain set-aside"

# ════ W11 (p72-2): a gate met mid-work keeps the row's places ═════════════════════════════════════════════════════
vscen w11
mkc w11 "m1~open~ext:webflow" "m2~open~ext:webflow" "m3~open~ext:webflow"
leg w11 begin --cwd "$F"; leg w11 claim --task m1
leg w11 set-aside --task m1 --kind gate --gate "irreversible: publish animately.co live" --mid-work --reason gate
ok "$rc|$(fmv m1 leg_standing)" "0|[\"ext:webflow\"]" "W11: a gate met mid-work (--mid-work) at the row's first claim keeps its place"
leg w11 claim --task m2; B0=$(shasum "$T/m2.md")
leg w11 set-aside --task m2 --kind gate --gate "irreversible: publish animately.co live" --mid-work --nothing-stands --reason gate
ok "$rc|$(shasum "$T/m2.md")" "2|$B0" "W11: --mid-work beside --nothing-stands is usage, the note unchanged"
leg w11 set-aside --task m2 --kind gate --gate "irreversible: publish animately.co live" --reason gate
leg w11 set-aside --task m3 --reason r --mid-work; ok "$rc" 2 "W11: --mid-work on a block set-aside is usage"
leg w11 close --outcome stuck --cwd "$F"; ok "$rc" 0 "W11: Leg 1 closes stuck"
hold w11; ok "$(q '{x["slug"]: x["holds"] for x in d["rows"]}["m1"], {x["slug"]: x["holds"] for x in d["rows"]}["m2"]')" \
  "(['ext:webflow'], [])" "W11: hold reads m1 holding ext:webflow, and m2, set aside at its first claim with no flag, holding nothing"

# ════ P1-P2 (p71-3): the stop that holds a passed-over row ═════════════════════════════════════════════════════════
vscen hw
LOG="$B1"$'\n'"$(L 'claimed [[a1]]')"$'\n'"$(L 'set aside [[a1]] (gate-pending): a credential')" \
  mkc hwa "a1~gate-pending~vault:Work/HW/A~leg_standing: [\"vault:Work/HW/A\"]" "a2~open~vault:Work/HW/A2~depends-on:\n  - \"[[a1]]\""
printf '\n## Gated inputs (awaiting sign-off)\n\n- credential: the deploy key\n' >> "$T/a1.md"
mkc hwb "b1~open~vault:Work/HW/A"; mkc hwc "c1~open~vault:Work/HW/A2"
waiting
ok "$(held hwb)|$(held hwc)|$(w 'd["running"]')" "('hwa', 'system', None)|('hwa', 'system', None)|1" \
  "P1: a holder at work (its Leg open) gives no stop: both rows read the system's, since unknown"
printf '%s\n' "$STUCK" >> "$T/hwa.md"
waiting
ok "$(held hwb)|$(held hwc)" "('hwa', 'him', '2026-12-01T01:00:00Z')|('hwa', 'him', '2026-12-01T01:00:00Z')" \
  "P1: closed stuck, the row on A is held by a1's credential gate, his, since its line; the row on A2 by a2, which waits on a1"
vscen th
LOG="$B1"$'\n'"- 2026-12-01T02:00+00:00 Leg 1 claimed [[ta1]]"$'\n'"- 2026-12-01T03:00+00:00 Leg 1 set aside [[ta1]] (blocked): r"$'\n'"$STUCK" \
  mkc tha "ta1~blocked~vault:Work/TH/A~leg_standing: [\"vault:Work/TH/A\"]"
TB="- 2026-12-03T00:00+00:00 Leg 1 began: leg-1 session s0 in cc-demo from $F"$'\n'"- 2026-12-03T02:00+00:00 Leg 1 claimed [[tb1]]"
TB="$TB"$'\n'"- 2026-12-03T03:00+00:00 Leg 1 set aside [[tb1]] (gate-pending): a credential"
LOG="$TB"$'\n'"- 2026-12-03T06:00+00:00 Leg 1 closed: chain stuck: 1 set aside" \
  mkc thb "tb1~gate-pending~vault:Work/TH/B~leg_standing: [\"vault:Work/TH/B\"]"
printf '\n## Gated inputs (awaiting sign-off)\n\n- credential: the deploy key\n' >> "$T/tb1.md"
mkc thl "l1~open~vault:Work/TH/A,vault:Work/TH/B"
waiting
ok "$(held thl)" "('tha', 'him', '2026-12-03T03:00:00Z')" \
  "P2: two holders: held_by the first, but held on him by the other's gate, since that his stop's line, not the older plain one"

echo
if [ "$fail" -eq 0 ]; then echo "leg-set-aside-hold: ALL PASS"; else echo "leg-set-aside-hold: FAILED"; fi
exit "$fail"
