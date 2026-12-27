#!/usr/bin/env bash
# skills/_shared/scripts/serial-chains.py plan: schedule § Serial path's S2 (ADR 0040, p24-2). A serial set's
# chains (surface overlap and dependencies), each member's surfaces and where they came from, its launch, and
# ruling (c)'s session lane:
#   P1   grouping and order: disjoint chains, overlap and dependency edges, the phase / launch / M / slug tie-break,
#        a cycle refused, an outside dependency listed; one chain per first project (ADR 0074 d1), two projects or
#        a member with no project apart
#   P2   derivation and sources: the real `## Launch` shapes, Read and MCP items skipped, non-path spans skipped,
#        the vault, a path in no checkout, --surface (always unions in), the added-only member, an empty `surfaces:`
#   P2b  reach (a launch folder, a where-label value at any depth, a toplevel span) names only the checkout a member
#        works, predicting nothing there (its own task note only), so two workspace launchers' members form two
#        chains; a path below a toplevel is a file or folder token, declared or derived; two members naming one file
#        share a chain, sibling files do not; the ledgers are bookkeeping; a linked worktree keys to its main
#        worktree, a second clone and a --separate-git-dir checkout to their own toplevel (their markers are never read)
#   P2c  the default (the vault only, for a member naming no project and no path) and its stated limit; a declared
#        `any`
#   P2d  launch commands (`--add-dir` and a leading `cd`, fenced or in a span) and the first project's `Local:` (for a
#        member that places itself nowhere) are derived claims; a fenced path no such command names, a comment, a Read item, a declared member, a second
#        project's `Local:` and a backticked `Local:` with no path claim nothing; a `## Launch` path that is `/` or
#        the home directory is never claimed (a WARN for an undeclared member)
#   P3   the token grammar and the overlap grammar (pure: keyed `repo:<toplevel>//<path>` tokens, a bare one covering
#        its checkout, checkouts_of), symlinks, clones, a checkout nested inside another (p33-3), a comma inside a
#        token, sibling subdirectories, a malformed token
#   P4   ruling (c): a member on a checkout of lachyts/thread-skill (a `## Launch` `--add-dir` or `cd` path, declared
#        or not, one not made yet included, its surface, its launch folder) goes to the session lane; its project's
#        `Local:` or `repos:` sends it there only when it places itself nowhere (no declared `surfaces:`, no `launch:`
#        of its own in a checkout outside the vault, no checkout named in its `## Launch`, `touches:`, an added surface
#        or a body path the plan reads); a member of a thread-skill project placed elsewhere is chained, and reaches
#        that `Local:` no more (p67-1), so an alias-less one naming another checkout only in its `## Launch` opens there
#   P5   launch: by_alias then plain_aliases, the null, missing and unknown refusals, the project's `launch:` (a
#        task's `launch: claude` overriding it), the alias-less member (from its one repo, its project's `Local:`
#        included while it places itself nowhere; left out with its line when it names two checkouts, p67-1), a
#        missing launch-folders file; a row commits only to the checkout it launches from (ADR 0074 d3): a `repo:`
#        surface in another checkout (added, declared, `touches:`, a **Files:** span) refuses an aliased row with its
#        remedies, a launcher there named first (its toplevel's before a deeper one's), and a row committing to two is
#        left out with its line, never offered a launch; a **Read...** path, `--add-dir` and `Local:` reach do not; an
#        alias-less row opens from the one checkout it names, whatever else it reaches
#   P7   vault chains claim their own project places (ADR 0059): a vault-root launch or path narrows to the first
#        project's place (a folder note's folder, else the note and its would-be folder) and the member's own task
#        note; Work/Tasks is bookkeeping; the whole-vault fallbacks; --surface adds; a code row never opens where its
#        Leg cannot finish it (ruling (c) first, read through `works`; a vault launch whose prediction names a checkout
#        refuses, and one whose label names one is routed there; a row naming two checkouts, alias-less, by a label and
#        an added surface, or from a vault launch, is left out with its line and offered no relaunch, p67-1); the serial
#        check schedules every chain, a shared place WARNing that they take turns by rank (ADR 0067 d4, d9), and names
#        this project's live chain whatever its surfaces (p63-5)
#   P8   the 2026-11-02 replan fixture (docs/spikes/2026-11-02-replan.py) over a synthetic estate: only the same-file
#        pair and the declared-bare pairs clash, and no workspaces or Projects pair appears
#   P9   the Chain copy helpers (ADR 0067 d2, pure): read_chain_copies (absent, [], inline and block lists, quoted
#        commas and spaces, malformed items), fmt_chain_copies' round trip, copy_name's -<k>-, copy_folder (a nested
#        checkout to the inner one) and its inverse primary_folder, read_surfaces through read_list
#   R1-R5 the estate rank (ADR 0067 d9, pure): read_estate_rank reads a valid pair and nothing malformed (R1-R4), and
#        rank_tokens keeps `repo:` and `any`, never vault or `ext:` (R5)
#   P10  the sign-in helpers (ADR 0074 d2, pure): required_mcp reads every `**MCP:**` line's first clause (a required
#        list, backticked or bare, and a line with no `required` word), drops the optional part, and reads `none`,
#        `optional`, a path span and another label as nothing; mcp_server names a namespace's server
#   P11  sign-ins at S3.7 (ADR 0074 d2): each member's `mcp`; `--signed-out <namespace>@<alias>` leaves out the members
#        needing that namespace from that launch (case-folded, one launch apart from another) and their in-set
#        dependants (depends-on, blocked-by, --dep, transitively, a dependant listed before its dependency too), each
#        in `leftOut` with its line; an alias-less row keys on its folder (realpath, so a symlink matches); a
#        session-lane member is never left out, but carries the closure to a member depending on it (directly or
#        through another lane member); a key that matches nothing WARNs; a refused alias (no folder) never matches a
#        folder key, and exits 3 with no traceback
#   P12  an unsigned gate holds its row (p56-3, ADR 0034; gated_inputs.py's unsigned_hold): `--unsigned <slug>=<gate>`
#        leaves a one-task cluster out with its `unsigned gate` line and writes no chain, unfinished-rollout.py
#        needs-you lists that line, and a second run with no flag leaves it out again from the note's own record until
#        a bullet signs it (an older same-kind bullet does not); a dependant leaves with a line holding no kind word, an
#        independent row stays chained, a lane row carries the closure; a deferred note's pending bullet holds (spend
#        never), its `pending` mark surviving its record line until the bullet goes; two gates on a row, one whose words
#        hold an apostrophe (p79-1), and a row both signed out and unsigned on one line; the exit 2 cases, the carry of a flag whose member left, the lane WARN
#   P13  a live publish gate claims its external system (p60-4): two undeclared members whose signed gates publish
#        animately.co live claim `ext:webflow` with a WARN, so they share one chain, the second behind the first; a
#        declared member and a gate that never says live claim nothing new; with no project and no path one claims
#        `vault` beside `ext:webflow`, its default WARN naming the system; and a member whose brief only stages there
#        (p72-14) claims it too, by its fenced Resume prompt, with the same WARN tail: it shares a chain with a
#        publisher, and as its own chain takes turns with one; one that only reads what is staged claims nothing, a
#        declaration stands, and a member with both a gate and a staging sentence gets the gate's one WARN
#   P14  a code task with no ## Launch (p63-5): with no `launch:` of its own and no `surfaces:`, its `touches:` and,
#        while it would otherwise open in the vault, the paths its body names (a backticked span or a bare ~/ path)
#        decide its launch: one checkout gives its launcher when that folder holds the files named (else claude from
#        the toplevel), with a WARN; a project launch in a checkout keeps the body unread, and a ledger path decides
#        nothing; two checkouts leave it out with its line (p67-1), a code path in none while it would open in the
#        vault refuses it; a vault-only body, a version or host name, a task's own launch: and a ## Launch keep
#        today's reading
#   P15  a row works the one checkout it names (p67-1): a member that names its checkout itself no longer reaches its
#        first project's `Local:` (the p66-4 shape plans on one checkout, a placed member's relative touches: key to
#        it); an alias-less row opens from the one checkout it names; an aliased row whose where-label names one
#        checkout other than its launch's is routed there with a WARN (that checkout's launcher, else claude from it),
#        a label restating its launch folder aside; a **Launch:** item naming an alias names nothing, another label or
#        toplevel span in its launch's checkout stops the route (in either span order), and a row requiring an MCP
#        namespace keeps its launch; a row naming two is left out with its line and its dependants, the rest chained,
#        an --unsigned naming it WARNed, needs-you listing the cut as the system's, its line free of gate words; the
#        fix the line names clears it
#   P16  a hands-on step holds its row (p67-2, ADR 0034; gated_inputs.py's hands_on_hold): `--hands-on <slug>=<step>`
#        leaves the row out with its `hands-on step` line, the rest of its project chained; a run with no flag holds it
#        again from its record until a `## Hands-on steps done` bullet names the step, a flag repeating it then dropped
#        with a WARN and a new step held; a dependant leaves with the step remedy; a gate, a step and a sign-in give
#        one line in that order; the exit 2 cases and the lane WARN; with no flag and no record the plan is today's
#   P6   exit 2, a malformed, folder-less alias-less or cx-* --signed-out included
# Temp vaults, temp git repos with literal origin URLs (only `git rev-parse` and `git remote get-url` read them).
# No vault, no network. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)   # git's own list of repo-local vars (GIT_DIR & co.)
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
root=$(pwd -P)
SC="$root/skills/_shared/scripts/serial-chains.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # serial-chains.py loads reconcile-rollout.py: its Run record stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)

hasnt() { case "$1" in *"$2"*) ok n y "$3";; *) ok y y "$3";; esac; }

# mkrepo <dir> <origin-url> — a git repo whose origin is that URL
mkrepo() { mkdir -p "$1"; git -c init.defaultBranch=main init -q "$1" && git -C "$1" remote add origin "$2"; }
G="$TMP/g";   mkrepo "$G" https://github.com/demo/g.git;  mkdir -p "$G/sub/a" "$G/sub/b"; : > "$G/sub/file.txt"
G2="$TMP/g2"; mkrepo "$G2" git@github.com:demo/g.git       # a second clone of G's origin
H="$TMP/h";   mkrepo "$H" https://github.com/demo/h.git
TS="$TMP/ts"; mkrepo "$TS" https://github.com/lachyts/thread-skill.git
TS2="$TMP/ts2"; mkrepo "$TS2" git@github.com:lachyts/thread-skill
TS3="$TMP/ts3"; mkrepo "$TS3" https://github.com/LachyTS/Thread-Skill/
N="$TMP/plain"; mkdir -p "$N/a" "$N/b"                     # a directory in no checkout
mkdir -p "$TMP/links"; ln -s "$G" "$TMP/links/g"
# A workspaces monorepo: two workspaces, three launchers, each with a marker naming its workspace directory. The
# markers are here on purpose: the plan never reads them, so every launcher claims the one checkout.
W="$TMP/w"; mkrepo "$W" https://github.com/demo/workspaces.git
for l in aw/launchers/seo aw/launchers/web ow/launchers/full; do
  mkdir -p "$W/$l"; printf '{"workspace_dir": "%s"}\n' "$W/${l%%/*}" > "$W/$l/.workspace-launch.json"
done
mkdir -p "$W/aw/docs" "$W/_shared/x"
LF="$TMP/launch-folders.json"
cat > "$LF" <<EOF
{"schema_version": 1,
 "by_alias": {"cc-a-seo": "$W/aw/launchers/seo", "cc-a-web": "$W/aw/launchers/web", "cc-o": "$W/ow/launchers/full",
              "cx-a-seo": "$W/aw/launchers/seo", "cc-gone": "$TMP/gone"},
 "plain_aliases": {"cc-w": "$W", "cc-g": "$G", "cc-gsub": "$G/sub", "cc-ts": "$TS", "cc-null": null, "cc-n": "$N",
                   "cc-gwt": "$TMP/gw-wt"}}
EOF

S=""; V=""; T=""
# scen <name> — a fresh vault $V (tasks at $T, projects under $V/Work/Projects)
scen() { S="$TMP/$1"; V="$S/vault"; T="$V/Work/Tasks"; mkdir -p "$T" "$V/Work/Projects/Area" "$V/Work/X"; echo "== $1"; }
# mkt <slug> [frontmatter lines...] — a task note; $BODY (when set) is its ## Notes text, $LAUNCH its ## Launch body
mkt() {
  local s="$1"; shift
  { printf -- '---\ntags: [task]\nstatus: open\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\n%s\n' "${BODY:-body}"
    [ -z "${LAUNCH:-}" ] || printf '\n## Launch\n\n%s\n' "$LAUNCH"; } > "$T/$s.md"
}
# mkp <name> [frontmatter lines...] — a project note at Work/Projects/Area/<name>.md; $PBODY is its body
mkp() {
  local n="$1"; shift
  { printf -- '---\ntags: [project]\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n%s\n' "${PBODY:-}"; } > "$V/Work/Projects/Area/$n.md"
}
# plan [args...] -> $out (stdout), $err (stderr), $rc
plan() { python3 "$SC" plan --vault "$V" --launch-folders "${LFX:-$LF}" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
# j <python expression over d> — compact JSON of it, from the last plan's stdout
j() { printf '%s' "$out" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(json.dumps(eval(sys.argv[1]), separators=(",", ":"), sort_keys=True, ensure_ascii=False))' "$1"; }
chains='[c["tasks"] for c in d["chains"]]'
mem() { j "{m: v[\"$2\"] for c in d[\"chains\"] for m, v in c[\"members\"].items()}[\"$1\"]"; }   # mem <slug> <field>
left='[x["slug"] for x in d["leftOut"]]'
# why <slug> — the last plan's leftOut line for it, raw
why() { printf '%s' "$out" | python3 -c 'import json, sys; d = json.load(sys.stdin); print(next((x["why"] for x in d["leftOut"] if x["slug"] == sys.argv[1]), "<none>"))' "$1"; }

# ── P1: grouping and order ────────────────────────────────────────────────────────────────────────────
scen p1
mkt a 'surfaces: ["ext:cms-a"]'; mkt b 'surfaces: ["ext:cms-b"]'; mkt c 'surfaces: ["ext:CMS-A"]'
plan --tasks a,b
ok "$rc|$(j "$chains")|$err" '0|[["a"],["b"]]|' "P1: two declared disjoint tasks give two chains, exit 0, nothing on stderr"
plan --tasks a,c
ok "$(j "$chains")" '[["a","c"]]' "P1: an overlap (ext: case-folded) gives one chain"
mkt d 'surfaces: ["ext:d"]' 'depends-on: ["[[e]]"]'; mkt e 'surfaces: ["ext:e"]'
plan --tasks d,e
ok "$(j "$chains")" '[["e","d"]]' "P1: a depends-on: between disjoint tasks gives one chain, its dependency first"
mkt f 'surfaces: ["ext:f"]'; mkt gg 'surfaces: ["ext:g"]'
plan --tasks f,gg --dep f=gg
ok "$(j "$chains")" '[["gg","f"]]' "P1: --dep does the same"
# Ties: within a phase, rows of the previous row's launch first; a -p2- row after every -p1- row (even of the same
# launch), a slug with no phase after both; then M, then the slug.
for x in "x-p1-1 cc-a-seo" "x-p1-2 cc-a-web" "x-p1-3 cc-a-seo" "x-p1-4 cc-a-web" "x-p2-1 cc-a-seo" "xnum cc-a-web"; do
  set -- $x; mkt "$1" "launch: $2" 'surfaces: ["ext:same"]'
done
plan --tasks xnum,x-p2-1,x-p1-4,x-p1-3,x-p1-2,x-p1-1
ok "$(j "$chains")" '[["x-p1-1","x-p1-3","x-p1-2","x-p1-4","x-p2-1","xnum"]]' "P1: phase, then same launch as the previous row, then M, then slug"
mkt cy1 'surfaces: ["ext:c1"]' 'depends-on: ["[[cy2]]"]'; mkt cy2 'surfaces: ["ext:c2"]' 'depends-on: ["[[cy1]]"]'
plan --tasks cy1,cy2
ok "$rc|$out" "3|" "P1: a dependency cycle exits 3 with no stdout"
has "$err" "REFUSE: dependency cycle among [[cy1]], [[cy2]]" "P1: … naming the cycle"
mkt ex1 'surfaces: ["ext:x1"]' 'depends-on: ["[[outside]]"]'
plan --tasks ex1
ok "$(j 'd["chains"][0]["externalDeps"]')" '[{"dependsOn":"outside","task":"ex1"}]' "P1: a dependency outside the set is listed in externalDeps"
# One chain per project (ADR 0074 d1): a shared first `projects:` link joins members whatever their surfaces.
mkp PA; mkp PB
mkt pa1 'projects: ["[[PA]]"]' 'surfaces: ["ext:pa1"]' 'depends-on: ["[[pa3]]"]'
mkt pa2 'projects: ["[[PA]]"]' 'surfaces: ["ext:pa2"]'
mkt pa3 'projects: ["[[PA]]"]' 'surfaces: ["ext:pa3"]'
plan --tasks pa1,pa2,pa3
ok "$rc|$(j "$chains")|$err" '0|[["pa2","pa3","pa1"]]|' "P1: three same-project members with disjoint surfaces give one chain, in dependency order"
mkt pb1 'projects: ["[[PB]]"]' 'surfaces: ["ext:pb1"]'
plan --tasks pa2,pb1
ok "$(j "$chains")" '[["pa2"],["pb1"]]' "P1: members of two projects with disjoint surfaces give two chains"
mkt pa4 'projects: ["[[pa]]"]' 'surfaces: ["ext:pa4"]'
plan --tasks pa2,pa4
ok "$(j "$chains")" '[["pa2","pa4"]]' "P1: the first project compares case-folded"
mkt pn1 'surfaces: ["ext:pn1"]'
plan --tasks pa2,pn1
ok "$(j "$chains")" '[["pa2"],["pn1"]]' "P1: a member with no projects: link is grouped by surface and dependency alone"
mkt pc1 'projects: ["[[PB]]", "[[PA]]"]' 'surfaces: ["ext:pc1"]'
plan --tasks pa2,pc1
ok "$(j "$chains")" '[["pa2"],["pc1"]]' "P1: only the first projects: link groups"
mkt pl-p1-1 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:pl1"]'
mkt pl-p1-2 'projects: ["[[PA]]"]' 'launch: cc-a-web' 'surfaces: ["ext:pl2"]'
mkt pl-p1-3 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:pl3"]'
plan --tasks pl-p1-2,pl-p1-3,pl-p1-1
ok "$(j "$chains")|$(mem pl-p1-2 launch)" "[[\"pl-p1-1\",\"pl-p1-3\",\"pl-p1-2\"]]|{\"alias\":\"cc-a-web\",\"folder\":\"$W/aw/launchers/web\"}" "P1: one project's rows of two launches are one chain, each row keeping its launch (a Leg boundary inside it)"

# ── P2: derivation and sources ────────────────────────────────────────────────────────────────────────
scen p2
LAUNCH="- **Repo:** \`$G\`" mkt d1
LAUNCH="- **Repo:** \`$G\` — branch off \`main\`, one PR." mkt d2
LAUNCH="- **Repos:** \`$G\`,
  \`$H\`" mkt d3 'launch: cc-g'   # a label and a toplevel span name two checkouts: left out (P15)
LAUNCH="- **Launch:** \`claude\` from \`$G\`" mkt d4
LAUNCH="\`cc-x\` — cwd \`$G/sub\`" mkt d5
LAUNCH="- **Repo:** \`$G/sub/file.txt\`" mkt d6
LAUNCH="- **Repo:** \`$G/sub/new.py\`" mkt d7
LAUNCH="- **Read first:** \`$H\`, \`$G/sub\`
- **MCP:** \`$H\`
- **Repo:** \`$G\`" mkt d8
LAUNCH="- **Launch:** \`cc-a-seo\`, then \`/seo:impact\` and \`/morning\`" mkt d9
LAUNCH="- **Notes:** \`$V/Work/X\`" mkt d10
LAUNCH="- **Engine:** \`$N\`" mkt d11
# A where-label value (**Repo:**, **Launch:**, at any depth) names where the member works, never what it writes: it
# predicts nothing in $G, so it claims only its own task note, with a WARN (ADR 0067 d4).
for t in d1 d2 d4 d6 d7 d8; do
  plan --tasks $t
  ok "$(mem $t surfaces)|$(mem $t source)|$(mem $t works)" "[\"vault:Work/Tasks/$t.md\"]|\"derived\"|[\"$G\"]" "P2: $t's ## Launch names \$G as where it works: works [\$G], its own task note its only claim (derived)"
  has "$(j 'd["warns"]')" "WARN: $t: names no file in $G: it predicts nothing there, so it orders against no chain's files (ADR 0067 d4); declare \`surfaces:\` for the files it writes" "P2: … with the predicts-nothing WARN"
done
plan --tasks d7
hasnt "$(j 'd["warns"]')" "does not exist yet" "P2: a **Repo:** value not there yet keeps no token, so no through-its-ancestor WARN"
plan --tasks d5
ok "$(mem d5 surfaces)|$(mem d5 works)" "[\"repo:$G//sub/\"]|[\"$G\"]" "P2: d5's unlabelled cwd span is a prediction: a folder token repo:\$G//sub/"
plan --tasks d3
ok "$rc|$(j "$left")" '0|["d3"]' "P2: **Repos:** with a continuation line: both toplevels name a checkout, so the row is left out (p67-1)"
has "$(why d3)" "d3: it names the checkouts $G, $H, and a row works only the one checkout it launches from" "P2: … its line naming both"
LAUNCH="- **Files:** \`$G/sub/new.py\`, \`$G/sub/file.txt\`" mkt d16 'launch: cc-g'
plan --tasks d16
ok "$(mem d16 surfaces)|$(mem d16 works)" "[\"repo:$G//sub/file.txt\",\"repo:$G//sub/new.py\"]|[\"$G\"]" "P2: **Files:** spans below the toplevel are file tokens"
has "$(j 'd["warns"]')" "d16: $G/sub/new.py does not exist yet: claimed through its nearest existing ancestor $G/sub" "P2: … a file not there yet with the through-its-ancestor WARN"
LAUNCH="- **Repo:** \`$G\` (also edits \`$G/sub/file.txt\`)" mkt d17
plan --tasks d17
ok "$(mem d17 surfaces)|$(mem d17 works)" "[\"repo:$G//sub/file.txt\"]|[\"$G\"]" "P2: a later span below the toplevel on a **Repo:** line is a prediction"
plan --tasks d9
ok "$(mem d9 surfaces)|$(mem d9 source)" '["vault"]|"default"' "P2: /seo:impact, /morning and alias spans give no token"
plan --tasks d10
ok "$(mem d10 surfaces)" '["vault:Work/X"]' "P2: a vault path gives vault:<rel>"
plan --tasks d11
ok "$(mem d11 surfaces)" "[\"repo:$N\"]" "P2: a directory in no checkout is claimed path-only"
has "$(j 'd["warns"]')" "d11: $N is in no git checkout: repo:$N covers everything beneath it" "P2: … with the covers-everything WARN"
plan --tasks d1 --surface d1=ext:cms
ok "$(mem d1 surfaces)|$(mem d1 source)|$(mem d1 added)|$(mem d1 works)" "[\"ext:cms\"]|\"derived\"|[\"ext:cms\"]|[\"$G\"]" "P2: --surface adds a token, listed in added (its reach names no file, so no own-note claim)"
plan --tasks d1 --surface "d1=$G/sub/file.txt"
ok "$(mem d1 surfaces)|$(mem d1 added)" "[\"repo:$G//sub/file.txt\"]|[\"repo:$G//sub/file.txt\"]" "P2: an added path below the toplevel is a file token"
mkt d13 'surfaces: ["ext:a"]'
plan --tasks d13 --surface "d13=$H"
ok "$(mem d13 surfaces)|$(mem d13 source)|$(mem d13 added)" "[\"ext:a\",\"repo:$H\"]|\"declared\"|[\"repo:$H\"]" "P2: a declared member plus --surface keeps both (declared, added set; a toplevel stays bare)"
mkt d14
plan --tasks d14 --surface d14=ext:only
ok "$(mem d14 surfaces)|$(mem d14 source)|$(mem d14 added)" '["ext:only"]|"derived"|["ext:only"]' "P2: an added-only member reads derived, added set"
hasnt "$(j 'd["warns"]')" "d14: no surface" "P2: … with no default WARN"
LAUNCH="- **Repo:** \`$G\`" mkt d15 'surfaces: []'
plan --tasks d15
ok "$(mem d15 surfaces)|$(mem d15 source)|$(mem d15 works)" "[\"vault:Work/Tasks/d15.md\"]|\"derived\"|[\"$G\"]" "P2: an empty surfaces: [] reads as absent"
# touches: are predicted file tokens: a relative item keyed to the member's one checkout, an absolute one claimed.
mkt d18 'launch: cc-g' 'touches:' '  - sub/file.txt' '  - "sub/a/"' "  - $G/sub/b/x.py"
plan --tasks d18
ok "$rc|$(mem d18 surfaces)|$(mem d18 works)" "0|[\"repo:$G//sub/a/\",\"repo:$G//sub/b/x.py\",\"repo:$G//sub/file.txt\"]|[\"$G\"]" "P2: touches: relative items keyed to its one checkout, an absolute one claimed (in another checkout it refuses, P5)"
LAUNCH="\`\`\`
cc-g --add-dir $H
\`\`\`" mkt d19 'launch: cc-g' "touches: [sub/file.txt]"
plan --tasks d19
ok "$(mem d19 surfaces)|$(mem d19 works)" "[\"vault:Work/Tasks/d19.md\"]|[\"$G\",\"$H\"]" "P2: relative touches: with two checkouts are skipped"
has "$(j 'd["warns"]')" "d19: its touches: sub/file.txt name paths in a checkout, and it works 2 checkouts ($G, $H): not claimed" "P2: … with one WARN"

# ── P2b: reach names a checkout; a path below its toplevel is a file or folder token (ADR 0067 d4) ─────────
scen p2b
co() { j "[c[\"checkouts\"] for c in d[\"chains\"]]"; }   # each chain's checkouts
mkt w1 'launch: cc-a-seo'; mkt w2 'launch: cc-a-web'; mkt w3 'launch: cc-o'; mkt w4 'launch: cc-w'
plan --tasks w1
ok "$(mem w1 surfaces)|$(mem w1 works)|$(mem w1 launch)" "[\"vault:Work/Tasks/w1.md\"]|[\"$W\"]|{\"alias\":\"cc-a-seo\",\"folder\":\"$W/aw/launchers/seo\"}" "P2b: cc-a-seo's launcher folder is reach: it works \$W (never \$W/aw) and predicts nothing there"
has "$(j 'd["warns"]')" "w1: names no file in $W: it predicts nothing there" "P2b: … with the predicts-nothing WARN"
plan --tasks w1,w2
ok "$rc|$(j "$chains")|$(co)" "0|[[\"w1\"],[\"w2\"]]|[[\"$W\"],[\"$W\"]]" "P2b: two profiles of one workspace: two chains, each with checkouts [\$W], exit 0"
plan --tasks w1,w3
ok "$rc|$(j "$chains")|$(co)" "0|[[\"w1\"],[\"w3\"]]|[[\"$W\"],[\"$W\"]]" "P2b: two workspaces of one checkout: two chains, exit 0"
plan --tasks w4,w1
ok "$(j "$chains")" '[["w1"],["w4"]]' "P2b: cc-w (the checkout itself) and cc-a-seo: two chains"
LAUNCH="- **Repo:** \`$W/aw/docs\`" mkt w5
LAUNCH="- **Repo:** \`$W/_shared/x\`" mkt w6
plan --tasks w5,w6
ok "$(mem w5 surfaces)|$(mem w6 works)|$(j "$chains")" "[\"vault:Work/Tasks/w5.md\"]|[\"$W\"]|[[\"w5\"],[\"w6\"]]" "P2b: a **Repo:** value at depth is reach: two chains"
mkt w7 'launch: cc-gsub'
plan --tasks w7
ok "$(mem w7 surfaces)|$(mem w7 works)" "[\"vault:Work/Tasks/w7.md\"]|[\"$G\"]" "P2b: a launch folder below the toplevel names that checkout"
mkt w8 'surfaces:' "  - repo:$W/aw"; mkt w8b "surfaces: [\"repo:$W\"]"
plan --tasks w8
ok "$(mem w8 surfaces)|$(mem w8 source)|$(mem w8 works)" "[\"repo:$W//aw/\"]|\"declared\"|[\"$W\"]" "P2b: a declared repo: inside a checkout is a folder token at its own depth"
plan --tasks w8b
ok "$(mem w8b surfaces)" "[\"repo:$W\"]" "P2b: a declared repo: toplevel stays bare (it covers the whole checkout)"
mkt w9 'launch: cc-a-seo' 'surfaces: ["vault:Work/X"]'
plan --tasks w9
ok "$(mem w9 surfaces)|$(mem w9 works)" '["vault:Work/X"]|[]' "P2b: a declaration replaces the launch-folder reach"
mkt w10 'launch: cx-a-seo'
plan --tasks w1,w10
ok "$(j "$chains")|$(j '[m["launch"]["alias"] for c in d["chains"] for m in c["members"].values()]')" '[["w1"],["w10"]]|["cc-a-seo","cx-a-seo"]' "P2b: cc-a-seo and cx-a-seo are different launches of one folder"
LAUNCH="- **Files:** \`$W/aw/docs/x.md\`" mkt w11 'launch: cc-a-seo'
LAUNCH="- **Files:** \`$W/aw/docs/x.md\`" mkt w12 'launch: cc-a-web'
LAUNCH="- **Files:** \`$W/aw/docs/y.md\`" mkt w13 'launch: cc-a-web'
plan --tasks w11
ok "$(mem w11 surfaces)|$(mem w11 works)" "[\"repo:$W//aw/docs/x.md\"]|[\"$W\"]" "P2b: a **Files:** span is a file token, keyed to its toplevel"
plan --tasks w11,w12,w13
ok "$(j "$chains")|$(co)" "[[\"w11\",\"w12\"],[\"w13\"]]|[[\"$W\"],[\"$W\"]]" "P2b: two members naming one file share a chain (two launches); a sibling file is another chain"
mkt w20 "surfaces: [\"repo:$W//aw/docs/\"]"
plan --tasks w11,w13,w20
ok "$(j "$chains")" '[["w11","w13","w20"]]' "P2b: a folder token covers the files inside it"
# The ledgers every run appends to are bookkeeping (ADR 0067 d5): derived ones dropped silently, an added one with a
# WARN, a declared one kept.
mkdir -p "$W/_shared/state/thread-events" "$G/docs/reviews"
LAUNCH="- **Ledger:** \`$W/_shared/state/thread-events/x.jsonl\`, \`$G/docs/reviews/r.md\`" mkt w14 'launch: cc-w'
plan --tasks w14
ok "$(mem w14 surfaces)|$(mem w14 works)" "[\"vault:Work/Tasks/w14.md\"]|[\"$W\"]" "P2b: a Run record or review-doc span is bookkeeping, never a claim"
hasnt "$out" "thread-events" "P2b: … named nowhere in the plan"
plan --tasks w14 --surface "w14=$W/_shared/state/thread-events/y.jsonl"
ok "$(mem w14 added)" '[]' "P2b: an added ledger path is dropped"
has "$(j 'd["warns"]')" "w14: --surface $W/_shared/state/thread-events/y.jsonl is a ledger every run appends to" "P2b: … with a WARN"
mkt w15 "surfaces: [\"repo:$G/docs/reviews/r.md\"]"
plan --tasks w15
ok "$(mem w15 surfaces)" "[\"repo:$G//docs/reviews/r.md\"]" "P2b: a declared ledger is kept (a declaration is deliberate)"
# Keys: a linked worktree's path keys to its main worktree, so it reads the same from any copy; a second clone, and a
# --separate-git-dir checkout, are their own.
GW="$TMP/gw"; mkrepo "$GW" https://github.com/demo/gw.git; : > "$GW/a.txt"
git -C "$GW" add a.txt && git -C "$GW" -c user.name=t -c user.email=t@t.invalid commit -qm a
git -C "$GW" worktree add -q "$TMP/gw-wt" -b wt 2>/dev/null
git init -q --separate-git-dir "$TMP/sep.git" "$TMP/sep"; : > "$TMP/sep/f.txt"
LAUNCH="- **Files:** \`$TMP/gw-wt/a.txt\`" mkt k20
LAUNCH="- **Files:** \`$G2/x.txt\`" mkt k21
LAUNCH="- **Files:** \`$TMP/sep/f.txt\`" mkt k22
LAUNCH="- **Files:** \`$GW/a.txt\`" mkt k23
plan --tasks k20
ok "$(mem k20 surfaces)" "[\"repo:$GW//a.txt\"]" "P2b: a file in a linked worktree keys to the main worktree"
plan --tasks k21
ok "$(mem k21 surfaces)" "[\"repo:$G2//x.txt\"]" "P2b: a second clone keeps its own key"
plan --tasks k22
ok "$(mem k22 surfaces)" "[\"repo:$TMP/sep//f.txt\"]" "P2b: a --separate-git-dir checkout keys to its own toplevel"
plan --tasks k20,k23
ok "$(j "$chains")" '[["k20","k23"]]' "P2b: the linked worktree's file and the main worktree's are one place"

# ── P2c: the default ──────────────────────────────────────────────────────────────────────────────────
scen p2c
mkt f1; mkt f2 'surfaces: ["vault:Work/X"]'; mkt f3 "surfaces: [\"repo:$G\"]"; mkt f4 'surfaces: ["any"]'; mkt f5 'surfaces: ["ext:cms"]'
plan --tasks f1
ok "$(mem f1 surfaces)|$(mem f1 source)" '["vault"]|"default"' "P2c: no source claims the vault (default)"
has "$(j 'd["warns"]')" "f1: no surface declared or derived: it claims only the vault; declare \`surfaces:\`" "P2c: … with a WARN to declare surfaces:"
plan --tasks f1,f2
ok "$(j "$chains")" '[["f1","f2"]]' "P2c: the default shares a chain with a vault:Work/X task"
plan --tasks f1,f3
ok "$(j "$chains")" '[["f1"],["f3"]]' "P2c: … but not with a declared repo: task (the stated limit)"
plan --tasks f2,f3,f4,f5
ok "$(j "$chains")" '[["f2","f4","f5","f3"]]' "P2c: a declared any overlaps a repo:, an ext: and a vault task (rows of one launch kept together)"

# ── P2d: launch commands and the first project's Local: ───────────────────────────────────────────────
scen p2d
F='```'
LAUNCH="$F""bash
cc-g --add-dir $H
$F

No MCP required." mkt c1 'launch: cc-g'
plan --tasks c1
ok "$(mem c1 surfaces)|$(mem c1 source)|$(mem c1 works)" "[\"vault:Work/Tasks/c1.md\"]|\"derived\"|[\"$G\",\"$H\"]" "P2d: a fenced cc-g --add-dir \$H is reach: it works \$H beside the launch folder's checkout"
LAUNCH="$F""bash
cc-g
cat $H/README.md
$F" mkt c2 'launch: cc-g'
plan --tasks c2
ok "$(mem c2 works)" "[\"$G\"]" "P2d control: a fenced block with no --add-dir reaches nothing extra (a path a command only reads)"
LAUNCH="$F""bash
# cc-g --add-dir $H
cc-g
$F
- **Read first:** \`cc-g --add-dir $H\`" mkt c3 'launch: cc-g'
plan --tasks c3
ok "$(mem c3 works)" "[\"$G\"]" "P2d control: a commented-out --add-dir and one in a Read item reach nothing"
LAUNCH="$F""sh
cc-g --add-dir \"\$HOME/h\" \\
  --add-dir=$N/a
$F" mkt c4 'launch: cc-g'
HOME="$TMP" plan --tasks c4
ok "$(mem c4 surfaces)|$(mem c4 works)" "[\"repo:$N/a\"]|[\"$G\",\"$H\"]" "P2d: a continued line's --add-dir \"\$HOME/…\" and --add-dir=<path> both count (reach in a checkout, path-only in none)"
# A bare home or root would contain every repo token (the whole estate): never claimed. HOME=$TMP, so ~/h is $H.
LAUNCH="$F""sh
cd ~ && cc-g --add-dir ~ ~/h
cc-g --add-dir /
$F
- **Repo:** \`~/\`" mkt c6 'launch: cc-g'
HOME="$TMP" plan --tasks c6
ok "$rc|$(mem c6 works)|$(mem c6 source)" "0|[\"$G\",\"$H\"]|\"derived\"" "P2d: cd ~, --add-dir ~, --add-dir / and a \`~/\` span reach nothing; ~/h after --add-dir ~ still does"
ok "$(j '[w for w in d["warns"] if "is / or the home directory" in w]' | python3 -c 'import json,sys; print(len(json.load(sys.stdin)))')" 4 "P2d: … each with a WARN naming it"
has "$(j 'd["warns"]')" "c6: its ## Launch --add-dir ~ is / or the home directory (or above it): not claimed" "P2d: … the WARN names the flag and the path"
hasnt "$(j 'd["warns"]')" "repo:$TMP " "P2d: … and no path-only claim on the home directory"
LAUNCH="$F""sh
cc-g --add-dir ~
$F" mkt c7 'launch: cc-g' 'surfaces: ["ext:c7"]'
HOME="$TMP" plan --tasks c7
ok "$(mem c7 surfaces)|$(j 'd["warns"]')" '["ext:c7"]|[]' "P2d control: a declared member's --add-dir ~ draws no WARN (its declaration is its claim)"
LAUNCH="$F""sh
cc-g --add-dir ~/h
$F" mkt c8 'launch: cc-g'
HOME="$TMP" plan --tasks c8
ok "$(mem c8 works)" "[\"$G\",\"$H\"]" "P2d control: a path below the home directory is reach"
hasnt "$(j 'd["warns"]')" "is / or the home directory" "P2d control: … with no home-directory WARN"
LAUNCH="- **Launch:** \`cd $H && claude\`" mkt c5
plan --tasks c5
ok "$(mem c5 surfaces)|$(mem c5 works)|$(mem c5 launch)" "[\"vault:Work/Tasks/c5.md\"]|[\"$H\"]|{\"alias\":\"claude\",\"folder\":\"$H\"}" "P2d: a leading cd in an inline launch span reaches its checkout, which the alias-less row opens from"
PBODY="Repo: x · Local: \`$H/\` · more" mkp HProj
PBODY="Local: \`$N/b\`" mkp NProj
mkp Bare
PBODY="(not a single repo, so no \`Local:\` marker): scouts in \`$G/sub\`" mkp NoLocal
mkt k1 'launch: cc-g' 'projects: ["[[HProj]]"]'
plan --tasks k1
ok "$(mem k1 surfaces)|$(mem k1 source)|$(mem k1 works)" "[\"vault:Work/Tasks/k1.md\"]|\"derived\"|[\"$G\"]" "P2d: a member with a launch of its own in a checkout places itself, so it never reaches its first project's Local: (p67-1)"
PBODY="Local: \`$H/\`" mkp HProjL 'launch: cc-g'
mkt k1b 'projects: ["[[HProjL]]"]'
plan --tasks k1b
ok "$(mem k1b surfaces)|$(mem k1b source)|$(mem k1b works)" "[\"vault:Work/Tasks/k1b.md\"]|\"derived\"|[\"$G\",\"$H\"]" "P2d: a member that places itself nowhere reaches its first project's Local: checkout beside its project's launch folder"
mkt k2 'projects: ["[[HProj]]"]' 'surfaces: ["ext:k"]'
plan --tasks k2
ok "$(mem k2 surfaces)" '["ext:k"]' "P2d control: a declared member never claims its project's Local:"
mkt k3 'projects: ["[[Bare]]", "[[HProj]]"]'
plan --tasks k3
ok "$(mem k3 surfaces)|$(mem k3 source)" '["vault:Work/Projects/Area/Bare","vault:Work/Projects/Area/Bare.md","vault:Work/Tasks/k3.md"]|"derived"' "P2d control: a second project's Local: is not claimed (the first project's place is, P7)"
mkt k4 'projects: ["[[NProj]]"]'
plan --tasks k4
ok "$(mem k4 surfaces)" "[\"repo:$N/b\"]" "P2d: a Local: in no checkout is claimed path-only"
mkt k5 'projects: ["[[NoLocal]]"]'
plan --tasks k5
ok "$(mem k5 surfaces)" '["vault:Work/Projects/Area/NoLocal","vault:Work/Projects/Area/NoLocal.md","vault:Work/Tasks/k5.md"]' "P2d control: a backticked \`Local:\` that names no path claims nothing (its project's place only, P7)"
LAUNCH="- **Repo:** \`$H\`" mkt k6
plan --tasks k6,k1b
ok "$(j "$chains")|$(j '[c["checkouts"] for c in d["chains"]]')" "[[\"k1b\"],[\"k6\"]]|[[\"$G\"],[\"$H\"]]" "P2d: a member working \$H and one whose project's Local: is \$H are two chains (reach predicts nothing; a chain's checkouts are its surfaces' and its launch folders', never a Local: reach)"

# ── P3: the overlap grammar ───────────────────────────────────────────────────────────────────────────
ovl() {
  python3 - "$SC" "$@" <<'PY'
import importlib.util, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("sc", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(" ".join("y" if m.overlaps(a, b) else "n" for a, b in zip(sys.argv[2::2], sys.argv[3::2])))
PY
}
echo "== p3 (the grammar)"
ptok() {
  python3 - "$SC" "$@" <<'PY'
import importlib.util, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("sc", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
out = []
for t in sys.argv[2:]:
    try:
        out.append(m.fmt_token(m.parse_token(t)))
    except ValueError:
        out.append("ERR")
print(" ".join(out))
PY
}
ok "$(ptok repo:/x//a/b.py repo:/x//a/ repo:/x// repo:///x//./a repo:/x//../y repo:/x///abs repo:/x/./y//a/../b repo:/x/)" \
   "repo:/x//a/b.py repo:/x//a/ repo:/x repo:/x//a ERR ERR repo:/x/y//b repo:/x" "P3: keyed tokens round-trip; an empty rel is bare; a ..-escaping or absolute rel is refused"
ok "$(ovl repo:/x//a.py repo:/x//a.py  repo:/x//a/ repo:/x//a/b.py  repo:/x//a.py repo:/x//b.py  repo:/x repo:/x//a.py)" "y y n y" "P3: a file meets itself and its folder, never a sibling; a bare toplevel covers every file under it"
ok "$(ovl repo:/x//a/b repo:/x/a//b  repo:/X//a repo:/x//a  repo:/x//a repo:/x//ab  repo:/x//a/ repo:/x//a)" "n y n y" "P3: keys /x and /x/a are apart with no resolver; keys and paths compare case-folded; a folder mark is information only"
cko() {
  python3 - "$SC" "$@" <<'PY'
import importlib.util, json, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("sc", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
toks, folders, vault = json.loads(sys.argv[2]), json.loads(sys.argv[3]), sys.argv[4]
print(json.dumps(m.checkouts_of(toks, folders, m.Git().toplevel, vault), separators=(",", ":")))
PY
}
ok "$(ovl vault:Work/A vault:Work/AB  vault:Work vault:Work/A  vault vault:Work/A  vault:work/a vault:Work/A/b)" "n y y y" "P3: vault tokens overlap on a segment-boundary prefix (case-folded); vault overlaps every vault token"
ok "$(ovl ext:CMS ext:cms  ext:cms ext:cms2  repo:/A/b repo:/a/b/c  repo:/a/b repo:/a/bc)" "y n y n" "P3: ext: by case-folded equality; repo: by containment at a / boundary, case-folded"
ok "$(ovl vault:Work ext:Work  repo:/x vault:x  ext:x repo:/x  any ext:x  any vault  repo:/x any)" "n n n y y y" "P3: kinds never cross, save any"
scen p3
mkt s1 "surfaces: [\"repo:$TMP/links/g\"]"; mkt s2 "surfaces: [\"repo:$G\"]"; mkt s3 "surfaces: [\"repo:$G2\"]"
plan --tasks s1,s2
ok "$(mem s1 surfaces)|$(j "$chains")" "[\"repo:$G\"]|[[\"s1\",\"s2\"]]" "P3: a symlinked repo: equals its target"
plan --tasks s2,s3
ok "$(j "$chains")" '[["s2"],["s3"]]' "P3: two clones of one origin are disjoint"
GN="$G/nested"; mkrepo "$GN" https://github.com/demo/nested.git   # a separate checkout nested inside G by path (p33-3)
mkdir -p "$GN/deep"
mkt sx1 "surfaces: [\"repo:$G\"]"; mkt sx2 "surfaces: [\"repo:$GN\"]"; mkt sx3 "surfaces: [\"repo:$G/sub/a\"]"
mkt sx4 "surfaces: [\"repo:$GN/deep\"]"
plan --tasks sx1,sx2
ok "$(mem sx2 surfaces)|$(j "$chains")" "[\"repo:$GN\"]|[[\"sx1\"],[\"sx2\"]]" "P3: a checkout nested inside another by path is its own repo: two chains"
plan --tasks sx1,sx4
ok "$(mem sx4 surfaces)|$(j "$chains")" "[\"repo:$GN//deep/\"]|[[\"sx1\"],[\"sx4\"]]" "P3: … a path inside the nested checkout keys to the nested one, never the outer: two chains"
plan --tasks sx2,sx4
ok "$(j "$chains")" '[["sx2","sx4"]]' "P3 control: a path inside the nested checkout meets the nested checkout: one chain"
plan --tasks sx1,sx3
ok "$(mem sx3 surfaces)|$(j "$chains")" "[\"repo:$G//sub/a/\"]|[[\"sx1\",\"sx3\"]]" "P3 control: a path inside the outer checkout keys to it, and its bare toplevel covers it: one chain"
mkt q1 'surfaces:' '  - "vault:Work/A, B"'; mkt q2 'surfaces: ["vault:Work/A, B/x"]'
plan --tasks q1,q2
ok "$(mem q1 surfaces)|$(mem q2 surfaces)|$(j "$chains")" '["vault:Work/A, B"]|["vault:Work/A, B/x"]|[["q1","q2"]]' "P3: a comma inside a declared token stays one token, and overlaps"
mkt sd1 "surfaces: [\"repo:$G/sub/a\"]"; mkt sd2 "surfaces: [\"repo:$G/sub/b\"]"
plan --tasks sd1,sd2
ok "$(j "$chains")" '[["sd1"],["sd2"]]' "P3: two declared sibling subdirectories of one checkout are two folders: two chains"
ok "$(cko "[\"repo:$G//sub/a/\", \"repo:$H\", \"vault:Work/X\", \"ext:x\"]" "[\"$W/aw/launchers/seo\", \"$V/Work/X\", \"$N/a\"]" "$V")" "[\"$G\",\"$H\",\"$W\"]"    "P3: checkouts_of: a keyed token's key, a bare toplevel and a launch folder's toplevel; a vault folder and one in no checkout skipped"
mkt sn1 "surfaces: [\"repo:$N/a\"]"; mkt sn2 "surfaces: [\"repo:$N/b\"]"
plan --tasks sn1,sn2
ok "$(mem sn1 surfaces)|$(j "$chains")" "[\"repo:$N/a\"]|[[\"sn1\"],[\"sn2\"]]" "P3: two declared sibling subdirectories of a non-checkout stay path-only: two chains"
mkt m1 'surfaces: ["bogus:x"]'; mkt m2 'surfaces: ["repo:relative/path"]'
plan --tasks m1,m2
ok "$rc|$out" "3|" "P3: a malformed declared token exits 3"
has "$err" "REFUSE: m1: surfaces: bogus:x is not a surface token" "P3: … naming the task and its value"
has "$err" "REFUSE: m2: surfaces: repo:relative/path is not a surface token" "P3: … every malformed one"

# ── P4: ruling (c) ────────────────────────────────────────────────────────────────────────────────────
scen p4
mkt r1 "surfaces: [\"repo:$TS\"]"; mkt r2 "surfaces: [\"repo:$TS2\"]"; mkt r3 "surfaces: [\"repo:$TS3\"]"
plan --tasks r1,r2,r3
ok "$rc|$(j "$chains")|$(j '[s["slug"] for s in d["sessionLane"]]')" '0|[]|["r1","r2","r3"]' "P4: a repo: checkout of lachyts/thread-skill (https, ssh, a case variant) goes to the session lane"
has "$(j 'd["sessionLane"][0]["why"]')" "its surface repo:$TS is a checkout of github.com/lachyts/thread-skill" "P4: … with a why naming the source"
mkt r4 'launch: cc-ts'
plan --tasks r4
ok "$(j '[s["slug"] for s in d["sessionLane"]]')" '["r4"]' "P4: launch: cc-ts with no ## Launch goes to the session lane"
mkt r4b 'launch: cc-ts' 'surfaces: ["ext:z"]'
plan --tasks r4b
has "$(j 'd["sessionLane"][0]["why"]')" "its launch folder $TS (cc-ts) is a checkout of github.com/lachyts/thread-skill" "P4: … through its launch folder, even when it declares surfaces"
# A project whose Local: (mid-line) or repos: is a thread-skill checkout decides only for a member that places itself
# nowhere: ruling (c) reads where a task works, never the project it is filed under.
PBODY="Repo: [x](https://github.com/x) · Local: \`$TS\` and more" mkp TSProj
mkp TSRepos 'repos:' "  - $TS2"
PBODY="Local: \`$TS\`" mkp TSElse 'launch: cc-g'
PBODY="Local: \`$TS\`" mkp TSHome 'launch: cc-ts'
PO="is a checkout of github.com/lachyts/thread-skill"
lane='{s["slug"]: s["why"] for s in d["sessionLane"]}'
chained='sorted(t for c in d["chains"] for t in c["tasks"])'
mkt v1 'projects: ["[[TSProj]]"]' 'launch: cc-g' "surfaces: [\"repo:$G//sub/file.txt\"]"
mkt v2 'projects: ["[[TSProj]]"]'
mkt v3 'projects: ["[[TSProj]]"]' 'launch: cc-g' "surfaces: [\"repo:$TS//x.py\"]"
plan --tasks v1,v2,v3
ok "$rc|$(j "$chains")|$(mem v1 launch)" "0|[[\"v1\"]]|{\"alias\":\"cc-g\",\"folder\":\"$G\"}" "P4: a thread-skill project's member declaring only another repo's surface, launching there, is chained"
ok "$(j "$lane")" "{\"v2\":\"its project [[TSProj]]'s Local: $TS $PO\",\"v3\":\"its surface repo:$TS//x.py $PO\"}" "P4: … with neither, its project's Local: sends it to the session lane; a thread-skill surface does too"
# Each way a member places itself ends the fallback: declared surfaces (ext: only too), its own launch in a checkout
# outside the vault, a ## Launch reach path, a derived or added repo: surface, a body path; the rest still fall back.
mkt r5 'projects: ["[[TSProj]]"]' 'surfaces: ["ext:x"]'
mkt r6 'projects: ["[[TSRepos]]"]' 'surfaces: ["ext:y"]'
LAUNCH="- **Repo:** \`$G\`" mkt v4 'projects: ["[[TSProj]]"]' 'launch: cc-g'
mkt v5 'projects: ["[[TSProj]]"]' 'launch: cc-g'
LAUNCH="- **Launch:** \`claude\` from \`$G\`" mkt v9b 'projects: ["[[TSProj]]"]' 'launch: claude' "surfaces: [\"repo:$G//sub/file.txt\"]"
mkt v11 'projects: ["[[TSProj]]"]' "touches: [\"$G/sub/file.txt\"]"
BODY="It edits \`$G\`." mkt v12 'projects: ["[[TSProj]]"]'
mkt v13 'projects: ["[[TSProj]]"]'
LAUNCH="- **Repo:** \`$G\`" mkt v16 'projects: ["[[TSRepos]]"]'
mkt r6b 'projects: ["[[TSRepos]]"]'
mkt v6 'projects: ["[[TSHome]]"]' 'surfaces: ["ext:x"]'
mkt v7 'projects: ["[[TSElse]]"]'
mkt v8 'projects: ["[[TSProj]]"]' 'launch: claude'
mkt v14 'projects: ["[[TSProj]]"]' 'touches: [x.py]'
mkt v15 'projects: ["[[TSProj]]"]' 'launch: cc-n'
plan --tasks r5,r6,v4,v5,v9b,v11,v12,v13,v16,r6b,v6,v7,v8,v14,v15 --surface "v13=$G/sub/file.txt"
ok "$rc|$(j "$chained")" '0|["r5","r6","v11","v12","v13","v16","v4","v5","v9b"]' "P4: a thread-skill project's member that places itself (surfaces, its own launch, a ## Launch path, touches:, a body path, --surface) is chained"
ok "$(mem v4 works)|$(mem v11 surfaces)|$(mem v13 launch)|$(mem v16 launch)" "[\"$G\"]|[\"repo:$G//sub/file.txt\"]|{\"alias\":\"claude\",\"folder\":\"$G\"}|{\"alias\":\"claude\",\"folder\":\"$G\"}" "P4: … its first project's Local: no reach (p67-1), its touches: claimed, an alias-less row opening in the checkout it names"
while IFS='|' read -r t w; do
  ok "$(j "$lane.get(\"$t\")")" "\"$w $PO\"" "P4: $t goes to the session lane: $w"
done <<EOF
r6b|its project [[TSRepos]]'s repos: $TS2
v6|its launch folder $TS (cc-ts)
v7|its project [[TSElse]]'s Local: $TS
v8|its project [[TSProj]]'s Local: $TS
v14|its surface repo:$TS//x.py
v15|its project [[TSProj]]'s Local: $TS
EOF
# An alias-less row naming another checkout only in its ## Launch places itself there, so it reaches its first
# project's Local: no more (p67-1, ADR 0067 d4): it opens in the one checkout it names, with no surfaces: (v9b above).
LAUNCH="- **Launch:** \`claude\` from \`$G\`" mkt v9 'projects: ["[[TSProj]]"]' 'launch: claude'
plan --tasks v9
ok "$rc|$(j "$chains")|$(mem v9 launch)|$(j 'd["sessionLane"]')" "0|[[\"v9\"]]|{\"alias\":\"claude\",\"folder\":\"$G\"}|[]" "P4: an alias-less thread-skill project member naming another checkout only in its ## Launch is chained there, never laned"
LAUNCH="- **Launch:** \`cd $TS/newdir && claude\`" mkt v10
plan --tasks v10
ok "$(j "$lane")" "{\"v10\":\"its ## Launch cd $TS/newdir $PO\"}" "P4: a launch-command path not made yet inside a thread-skill checkout goes to the session lane"
mkt r7 "surfaces: [\"repo:$G\"]"
plan --tasks r7
ok "$(j "$chains")|$(j 'd["sessionLane"]')" '[["r7"]]|[]' "P4 control: another origin gives a chain"
F='```'
LAUNCH="$F""bash
cc-a-seo --add-dir $TS
$F" mkt r8 'launch: cc-a-seo'
plan --tasks r8
ok "$(j "$chains")|$(j '[s["slug"] for s in d["sessionLane"]]')" '[]|["r8"]' "P4: a fenced cc-a-seo --add-dir <thread-skill> with no project Local: goes to the session lane"
has "$(j 'd["sessionLane"][0]["why"]')" "its ## Launch --add-dir $TS is a checkout of github.com/lachyts/thread-skill" "P4: … with a why naming the --add-dir path"
LAUNCH="$F""bash
cc-a-seo --add-dir $TS
$F" mkt r9 'launch: cc-a-seo' 'surfaces: ["ext:z"]'
plan --tasks r9
has "$(j 'd["sessionLane"][0]["why"]')" "its ## Launch --add-dir $TS" "P4: … even when it declares surfaces"
LAUNCH="- **Launch:** \`cd $TS2 && claude\`" mkt r10
plan --tasks r10
has "$(j 'd["sessionLane"][0]["why"]')" "its ## Launch cd $TS2 is a checkout of github.com/lachyts/thread-skill" "P4: a leading cd in an inline launch span does the same"
LAUNCH="- **Repo:** \`$TS/sub\`" mkt r12
plan --tasks r12
ok "$(j '[s["slug"] for s in d["sessionLane"]]')" '["r12"]' "P4: a **Repo:** value inside a thread-skill checkout (reach, no token) goes to the session lane"
has "$(j 'd["sessionLane"][0]["why"]')" "its ## Launch path $TS/sub is a checkout of github.com/lachyts/thread-skill" "P4: … through its ## Launch path"
LAUNCH="$F""bash
cc-a-seo --add-dir $H
$F" mkt r11 'launch: cc-a-seo'
plan --tasks r11
ok "$(j "$chains")|$(j 'd["sessionLane"]')" '[["r11"]]|[]' "P4 control: an --add-dir on another origin gives a chain"

# ── P5: launch ────────────────────────────────────────────────────────────────────────────────────────
scen p5
mkt l1 'launch: cc-a-web'; mkt l2 'launch: cc-g'
plan --tasks l1
ok "$(mem l1 launch)" "{\"alias\":\"cc-a-web\",\"folder\":\"$W/aw/launchers/web\"}" "P5: a by_alias alias gives its folder"
plan --tasks l2
ok "$(mem l2 launch)" "{\"alias\":\"cc-g\",\"folder\":\"$G\"}" "P5: a plain_aliases alias gives its folder"
mkt l3 'launch: cc-null'; mkt l4 'launch: cc-gone'; mkt l5 'launch: cc-nope'
plan --tasks l3
ok "$rc|$out" "3|" "P5: a null alias exits 3"
has "$err" "l3: cc-null has no launch folder: set \`launch:\` to an alias with one, or remove it so its Leg opens with \`claude\`" "P5: … with the has-no-folder remedy"
plan --tasks l4
ok "$rc" 3 "P5: a missing launch folder exits 3"
has "$err" "l4: launch folder $TMP/gone for cc-gone is missing: fix launch-folders.json or the task's \`launch:\`" "P5: … with the missing-folder remedy"
plan --tasks l5
ok "$rc" 3 "P5: an unknown alias exits 3"
has "$err" "l5: unknown alias cc-nope" "P5: … naming it"
plan --tasks l3,l4,l5
ok "$(printf '%s\n' "$err" | grep -c '^REFUSE:')" 3 "P5: every refusal is reported"
mkt l6 'launch: cc-o'
plan --tasks l1,l6 --dep l6=l1
ok "$rc|$(j "$chains")|$(j '[[m, v["launch"]["alias"]] for c in d["chains"] for m, v in c["members"].items()]')" '0|[["l1","l6"]]|[["l1","cc-a-web"],["l6","cc-o"]]' "P5: two aliases in one chain exit 0, each row keeping its own launch"
mkp LProj 'launch: cc-g'
mkt l7 'projects: ["[[LProj]]"]'
plan --tasks l7
ok "$(mem l7 launch)|$(mem l7 works)" "{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"$G\"]" "P5: the project's launch: applies when the task has none"
mkt l7c 'projects: ["[[LProj]]"]' 'launch: claude' "surfaces: [\"repo:$H\"]"
plan --tasks l7c
ok "$(mem l7c launch)" "{\"alias\":\"claude\",\"folder\":\"$H\"}" "P5: a task's launch: claude overrides its project's launch:, so it opens claude from its one repo"
mkt l8 "surfaces: [\"repo:$G\"]"; mkt l9 'surfaces: ["ext:x"]'; mkt l10 "surfaces: [\"repo:$G\", \"repo:$H\"]"
plan --tasks l8,l9
ok "$(mem l8 launch)" "{\"alias\":\"claude\",\"folder\":\"$G\"}" "P5: an alias-less row opens claude from its single repo"
ok "$(mem l9 launch)" "{\"alias\":\"claude\",\"folder\":\"$V\"}" "P5: … or from the vault root with zero repos"
plan --tasks l10
ok "$rc|$(j "$chains")|$(j "$left")" '0|[]|["l10"]' "P5: an alias-less row writing two checkouts is left out (its Leg could finish only one; p67-1)"
has "$(why l10)" "l10: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3)" "P5: … naming them, read from its surfaces' checkouts"
has "$(why l10)" "$G by its surfaces: repo:$G (drop it from \`surfaces:\`)" "P5: … each with its declared source and fix"
mkt l12 "surfaces: [\"repo:$G//sub/file.txt\", \"repo:$H//x.py\"]"
plan --tasks l12
ok "$rc|$(j "$left")" '0|["l12"]' "P5: … and so do file tokens in two checkouts, read from the surfaces' checkouts (ADR 0074 d3)"
PBODY="Local: \`$H\`" mkp HLocal
mkt l11 'projects: ["[[HLocal]]"]'
plan --tasks l11
ok "$(mem l11 launch)|$(mem l11 works)|$(mem l11 surfaces)" "{\"alias\":\"claude\",\"folder\":\"$H\"}|[\"$H\"]|[\"vault:Work/Tasks/l11.md\"]" "P5: an alias-less row whose project's Local: is its one repo opens claude from it"
# A row commits only to the checkout it launches from (ADR 0074 d3): the checkouts of its `repo:` surfaces, declared,
# derived or added, aliased or not. Reach (an --add-dir, a project's Local:) and a **Read...** path predict nothing.
mkt l13 'launch: cc-g'
plan --tasks l13 --surface "l13=$H/x.py"
ok "$rc|$out" "3|" "P5: an aliased row whose added surface sits in another checkout exits 3 (ADR 0074 d3)"
has "$err" "REFUSE: l13: its launch cc-g opens in $G, in the checkout $G, but it commits to the checkout $H: a review cannot leave the Session's cwd, so its Leg could never finish it (ADR 0074 d3)" "P5: … naming its launch, the other checkout and why"
has "$err" "; launch it from $H, split it into one task per checkout chained by \`depends-on:\`" "P5: … with no launcher in that checkout, the remedy names a launch from it, then the split"
has "$err" "or, for a checkout it only reads, declare \`surfaces:\` without that checkout or move the path under a **Read...** item" "P5: … and the read-only remedy"
plan --tasks l13 --surface "l13=$G/sub/file.txt"
ok "$rc|$(mem l13 launch)|$(mem l13 surfaces)" "0|{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"repo:$G//sub/file.txt\"]" "P5: a row whose only checkout is its launch's passes"
mkt l14 'launch: cc-a-seo'
plan --tasks l14 --surface "l14=$G/sub/file.txt"
ok "$rc|$out" "3|" "P5: a workspace launch committing to another repo exits 3 (the 11-07 metrics row)"
has "$err" "REFUSE: l14: its launch cc-a-seo opens in $W/aw/launchers/seo, in the checkout $W, but it commits to the checkout $G" "P5: … naming both"
has "$err" "; launch it with \`cc-g\` (its folder $G is in $G), split it" "P5: … its remedy naming that checkout's launcher"
# launcher_for: a launcher at the checkout's toplevel comes before a deeper one, whatever the file order (here the
# deeper one is first, as by_alias is read before plain_aliases).
LFD="$TMP/lf-deeper.json"
cat > "$LFD" <<EOF
{"schema_version": 1,
 "by_alias": {"cc-gdeep": "$G/sub", "cc-a-seo": "$W/aw/launchers/seo"},
 "plain_aliases": {"cc-g": "$G"}}
EOF
LFX="$LFD" plan --tasks l14 --surface "l14=$G/sub/file.txt"
ok "$rc|$out" "3|" "P5: … with a deeper launcher listed first in that checkout"
has "$err" "; launch it with \`cc-g\` (its folder $G is in $G), split it" "P5: … its remedy names the toplevel's launcher before the deeper one's"
hasnt "$err" "cc-gdeep" "P5: … and never the deeper one"
# A relaunch fixes a row only when it commits to one checkout (ADR 0074 d3's "that checkout"): a row committing to two
# names two, so it is left out with its line (p67-1), its remedy the cut, never a launch.
mkt l23 'launch: cc-g' 'touches:' '  - sub/file.txt' "  - $H/x.py"
plan --tasks l23
ok "$rc|$(j "$left")" '0|["l23"]' "P5: an aliased row committing to its launch's checkout and another is left out"
has "$(why l23)" "l23: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3): cut it one task per checkout at the next reshuffle, chained by \`depends-on:\`" "P5: … naming both checkouts, its remedy the cut"
has "$(why l23)" "for a checkout it only reads, clear what names it there: $G by its touches: sub/file.txt (declare \`surfaces:\` without it); $H by its touches: $H/x.py (declare \`surfaces:\` without it)" "P5: … then what names each, a relative touches: item too, with its fix"
hasnt "$(why l23)" "launch it with" "P5: … offering no launcher (a launch from $H would still be refused for $G)"
hasnt "$(why l23)" "launch it from" "P5: … nor a launch from either checkout"
mkt l24 'launch: cc-g' "surfaces: [\"repo:$H//x.py\", \"repo:$W//_shared/x/\"]"
plan --tasks l24
ok "$rc|$(j "$left")" '0|["l24"]' "P5: an aliased row committing to two other checkouts is left out"
has "$(why l24)" "l24: it names the checkouts $H, $W, and a row works only the one checkout it launches from (ADR 0074 d3): cut it" "P5: … naming both, its remedy the cut"
hasnt "$(why l24)" "launch it with" "P5: … offering no launcher, though $W has one (cc-w)"
hasnt "$(why l24)" "launch it from" "P5: … nor a launch from either checkout"
mkt l15 'launch: cc-g' "surfaces: [\"repo:$H//x.py\"]"
mkt l16 'launch: cc-g' "touches: [\"$H/x.py\"]"
LAUNCH="- **Files:** \`$H/x.py\`" mkt l17 'launch: cc-g'
for t in "l15 a declared" "l16 a touches:" "l17 a **Files:**"; do
  plan --tasks ${t%% *}
  ok "$rc|$out" "3|" "P5: ${t#* } path in another checkout refuses an aliased row too"
  has "$err" "REFUSE: ${t%% *}: its launch cc-g opens in $G, in the checkout $G, but it commits to the checkout $H" "P5: … naming it"
done
plan --tasks l13,l15
ok "$(printf '%s\n' "$err" | grep -c '^REFUSE:')" 1 "P5: … one refusal per row (l13 alone passes)"
LAUNCH="- **Read first:** \`$H/x.py\`" mkt l18 'launch: cc-g'
plan --tasks l18
ok "$rc|$(mem l18 works)" "0|[\"$G\"]" "P5: a path in another checkout under a **Read...** item is no prediction, so no refusal"
F='```'
LAUNCH="$F""bash
cc-g --add-dir $H
$F" mkt l19 'launch: cc-g' 'projects: ["[[HLocal]]"]'
plan --tasks l19
ok "$rc|$(mem l19 works)" "0|[\"$G\",\"$H\"]" "P5: --add-dir and Local: reach into another checkout is not refused (ADR 0059 d4's read-only reach)"
mkt l20 'launch: cc-n'
plan --tasks l20 --surface "l20=$G/sub/file.txt"
ok "$rc|$out" "3|" "P5: a launch folder in no checkout committing to one exits 3"
has "$err" "REFUSE: l20: its launch cc-n opens in $N, in no checkout, but it commits to the checkout $G" "P5: … saying so"
mkt l21 'launch: cc-gwt'
plan --tasks l21 --surface "l21=$TMP/gw/a.txt"
ok "$rc|$(mem l21 surfaces)" "0|[\"repo:$TMP/gw//a.txt\"]" "P5: a launch in a linked worktree commits to its main worktree's key, so it passes"
LAUNCH="- **Files:** \`$G/sub/file.txt\`" mkt l22 'projects: ["[[HLocal]]"]'
plan --tasks l22
ok "$rc|$(mem l22 launch)|$(mem l22 works)" "0|{\"alias\":\"claude\",\"folder\":\"$G\"}|[\"$G\"]" "P5: an alias-less row opens from the one checkout its surfaces name, its project's Local: no reach once it names one (p67-1)"
plan --tasks l12
has "$(why l12)" "l12: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3)" "P5: an alias-less row whose surfaces name two checkouts is left out by d3, naming them"
hasnt "$(why l12)" "leg.py done finishes only commits" "P5: … not by ADR 0059 d4's works-based refusal"
LFX="$TMP/none.json" plan --tasks l2
ok "$rc|$out" "3|" "P5: a missing launch-folders file while an alias needs it exits 3"
has "$err" "l2: launch alias cc-g needs $TMP/none.json, which is missing or unreadable" "P5: … naming the path"
LFX="$TMP/none.json" plan --tasks l9
ok "$rc|$(j "$chains")" '0|[["l9"]]' "P5: with no alias it exits 0"
has "$(j 'd["warns"]')" "$TMP/none.json is missing or unreadable" "P5: … with a WARN"

# ── P7: vault chains claim their own project places (ADR 0059) ───────────────────────────────────────
scen p7
mkrepo "$V" https://github.com/demo/obsidian.git   # the vault is a checkout, as ~/repos/obsidian is
# mkpp <path under Work/Projects> [frontmatter lines...] — a project note anywhere under Work/Projects; $PBODY is its body
mkpp() {
  local f="$V/Work/Projects/$1"; shift
  mkdir -p "$(dirname "$f")"
  { printf -- '---\ntags: [project]\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n%s\n' "${PBODY:-}"; } > "$f"
}
mkpp "Life (area)/Contacts admin.md"; mkpp "Life (area)/Obsidian Vault.md"   # flat siblings in one area folder
mkpp "Art/Narc/Narc.md"; mkpp "Art/Narc/Narc sub.md"                          # a folder note and a project inside it
PBODY="Local: \`$TS\`" mkpp "Code/TSProj7.md"
ln -s "$V" "$S/vlink"
LFX7="$S/lf.json"
cat > "$LFX7" <<EOF
{"schema_version": 1, "by_alias": {},
 "plain_aliases": {"cc-v": "$V", "cc-vl": "$S/vlink", "cc-vc": "$S/VAULT", "cc-g": "$G"}}
EOF
UR="$root/skills/_shared/scripts/unfinished-rollout.py"
# chk7 <chain index> [check args...] — the serial check over that chain of the last plan's surfaces -> $cout, $crc, $cerr
chk7() {
  local i="$1" t; shift
  local sv=()
  while IFS= read -r t; do [ -n "$t" ] && sv+=(--surface "$t"); done <<EOF
$(printf '%s' "$out" | python3 -c 'import json,sys; print("\n".join(json.load(sys.stdin)["chains"][int(sys.argv[1])]["surfaces"]))' "$i")
EOF
  python3 "$UR" check --tasks-dir "$T" --shape serial ${sv[@]+"${sv[@]}"} "$@" > "$S.cout" 2> "$S.cerr"; crc=$?
  cout=$(cat "$S.cout"); cerr=$(cat "$S.cerr")
}
CA='"vault:Work/Projects/Life (area)/Contacts admin","vault:Work/Projects/Life (area)/Contacts admin.md"'
OV='"vault:Work/Projects/Life (area)/Obsidian Vault","vault:Work/Projects/Life (area)/Obsidian Vault.md"'
# 1. A member with only a project claims that project's place and its own task note, never the whole vault.
mkt a1 'projects: ["[[Contacts admin]]"]'
LFX="$LFX7" plan --tasks a1
ok "$rc|$(mem a1 surfaces)|$(mem a1 source)|$(mem a1 launch)|$(j 'd["warns"]')" "0|[$CA,\"vault:Work/Tasks/a1.md\"]|\"derived\"|{\"alias\":\"claude\",\"folder\":\"$V\"}|[]" "P7: a flat project's member claims its note, its would-be folder and its own task note (derived, no WARN)"
# 2. A launch from the vault root (an alias, a symlinked alias, a ## Launch path) narrows the same way.
mkt a2 'projects: ["[[Contacts admin]]"]' 'launch: cc-v'
mkt a3 'projects: ["[[Contacts admin]]"]' 'launch: cc-vl'
LAUNCH="- **Repo:** \`$V\`" mkt b1 'projects: ["[[Obsidian Vault]]"]'
for x in "a2 $CA" "a3 $CA" "b1 $OV"; do
  m="${x%% *}"; want="${x#* }"
  LFX="$LFX7" plan --tasks "$m"
  ok "$rc|$(mem "$m" surfaces)" "0|[$want,\"vault:Work/Tasks/$m.md\"]" "P7: $m, launched at the vault root, claims its project's place and its own note"
  hasnt "$(mem "$m" surfaces)" '"vault"' "P7: … never the whole vault"
  hasnt "$(j 'd["warns"]')" "no surface declared" "P7: … with no default WARN"
  hasnt "$(j 'd["warns"]')" "is the vault root" "P7: … and no root-hit WARN"
done
LFX="$LFX7" plan --tasks a2
ok "$(mem a2 launch)" "{\"alias\":\"cc-v\",\"folder\":\"$V\"}" "P7: a2 keeps its vault launch"
if [ -d "$S/VAULT" ]; then   # a case-insensitive volume (APFS): a case-variant alias is the vault root too
  mkt a4 'projects: ["[[Contacts admin]]"]' 'launch: cc-vc'
  LFX="$LFX7" plan --tasks a4
  ok "$rc|$(mem a4 surfaces)" "0|[$CA,\"vault:Work/Tasks/a4.md\"]" "P7: a case-variant vault alias narrows the same way"
else
  echo "skip - P7: a case-variant vault alias (case-sensitive volume)"
fi
# 3. Two projects in one area folder are two chains; one project is one chain.
mkt c1 'projects: ["[[Contacts admin]]"]' 'launch: cc-v'
LFX="$LFX7" plan --tasks a1,b1
ok "$rc|$(j "$chains")" '0|[["a1"],["b1"]]' "P7: members of sibling flat projects in one area folder form two chains"
LFX="$LFX7" plan --tasks a1,c1
ok "$(j "$chains")" '[["a1","c1"]]' "P7: two members of one project form one chain"
# 4. The Verify line, end to end: chain A live, a chain in another project schedules beside it, one in A's refuses.
LFX="$LFX7" plan --tasks a1
{ printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\nprojects: ["[[Contacts admin]]"]\nsurfaces:\n'
  printf '%s' "$out" | python3 -c 'import json,sys; [print("  - \"%s\"" % t) for t in json.load(sys.stdin)["chains"][0]["surfaces"]]'
  printf -- '---\n\n## Notes\n\nChain A.\n'; } > "$T/ca-rollout-2026-10-31.md"
mkt b2 'projects: ["[[Obsidian Vault]]"]' 'launch: cc-v'
LFX="$LFX7" plan --tasks b1,b2
ok "$rc|$(j "$chains")" '0|[["b1","b2"]]' "P7: two Obsidian Vault members form one chain"
chk7 0 --tasks b1,b2
ok "$cout|$crc" "none|0" "P7: … and the serial check lets it schedule beside the live Contacts admin chain"
hasnt "$cerr" "this project's live chain" "P7: … naming another project's chain as no live chain of its own"
LFX="$LFX7" plan --tasks c1
chk7 0 --tasks c1
ok "$cout|$crc" "none|0" "P7: a second chain in the Contacts admin project is scheduled (ADR 0067 d4)"
has "$cerr" "WARN: [[ca-rollout-2026-10-31]] (Contacts admin; never started) also predicts vault:Work/Projects/Life (area)/Contacts admin" "P7: … with the takes-turns WARN"
has "$cerr" "they take turns on it by rank (ADR 0067 d4, d9)" "P7: … saying they take turns by rank"
has "$cerr" "WARN: [[ca-rollout-2026-10-31]] (Contacts admin; never started) is this project's live chain, and this run writes a second one beside it" "P7: … and naming it as this project's live chain (p63-5)"
mkt c2 'projects: ["[[Contacts admin]]"]' 'surfaces: ["ext:crm"]'
LFX="$LFX7" plan --tasks c2
chk7 0 --tasks c2
ok "$cout|$crc" "none|0" "P7: a second Contacts admin chain on a place the live one never predicts is scheduled"
has "$cerr" "WARN: [[ca-rollout-2026-10-31]] (Contacts admin; never started) is this project's live chain, and this run writes a second one beside it" "P7: … and the check still names this project's live chain (p63-5)"
hasnt "$cerr" "also predicts" "P7: … with no takes-turns WARN"
# 5. The fallbacks: no project and no path, a vault-root path with no project, a project with no note.
mkt n1
LFX="$LFX7" plan --tasks n1
ok "$(mem n1 surfaces)|$(mem n1 source)" '["vault"]|"default"' "P7: a member naming no project and no path claims the whole vault (default)"
has "$(j 'd["warns"]')" "n1: no surface declared or derived: it claims only the vault; declare \`surfaces:\` for any repo or external system it writes" "P7: … with the default WARN, verbatim"
chk7 0 --tasks n1
ok "$cout|$crc" "none|0" "P7: … and its check schedules it beside chain A"
has "$cerr" "WARN: [[ca-rollout-2026-10-31]] (Contacts admin; never started) also predicts" "P7: … taking turns with it"
LAUNCH="- **Repo:** \`$V\`" mkt n2
LFX="$LFX7" plan --tasks n2
ok "$(mem n2 surfaces)|$(mem n2 source)" '["vault"]|"derived"' "P7: a vault-root path with no project claims the whole vault (derived)"
has "$(j 'd["warns"]')" "n2: its ## Launch path $V is the vault root and it names no project: it claims the whole vault" "P7: … with the root-hit WARN"
hasnt "$(j 'd["warns"]')" "no surface declared" "P7: … and not the default one"
mkt m1 'projects: ["[[Ghost]]"]'
LFX="$LFX7" plan --tasks m1
ok "$(mem m1 surfaces)|$(mem m1 source)" '["vault"]|"default"' "P7: a first project with no note claims the whole vault (default)"
has "$(j 'd["warns"]')" "m1: no surface declared or derived" "P7: … with the default WARN"
has "$(j 'd["warns"]')" "m1: its first project [[Ghost]] has no note under Work/Projects: its vault claim cannot narrow to it" "P7: … and one naming the missing project"
# 6. A folder note claims its folder, so a project inside it shares the chain.
mkt e1 'projects: ["[[Narc]]"]'; mkt e2 'projects: ["[[Narc sub]]"]'
LFX="$LFX7" plan --tasks e1
ok "$(mem e1 surfaces)" '["vault:Work/Projects/Art/Narc","vault:Work/Tasks/e1.md"]' "P7: a folder note's member claims the folder"
LFX="$LFX7" plan --tasks e1,e2
ok "$(j "$chains")" '[["e1","e2"]]' "P7: … so a project inside it shares the chain"
# 7. Bookkeeping: a task or rollout note under Work/Tasks is never a claim.
printf -- '---\ntags: [task, rollout]\nstatus: done\n---\n' > "$T/some-rollout.md"   # a rollout note the row names
LAUNCH="- **Notes:** \`$V/Work/Tasks/some-rollout.md\`" mkt k1 'projects: ["[[Contacts admin]]"]'
LFX="$LFX7" plan --tasks k1
ok "$(mem k1 surfaces)|$(mem k1 source)" "[$CA,\"vault:Work/Tasks/k1.md\"]|\"derived\"" "P7: a ## Launch path under Work/Tasks is bookkeeping, never a claim"
hasnt "$out" "some-rollout" "P7: … named nowhere in the plan"
# 8. --surface adds: the vault root narrows, a literal vault is kept, a path under Work/Tasks is dropped.
LFX="$LFX7" plan --tasks a1 --surface "a1=$V"
ok "$(mem a1 surfaces)|$(mem a1 added)" "[$CA,\"vault:Work/Tasks/a1.md\"]|[]" "P7: an added vault-root path narrows to the project's place"
has "$(j 'd["warns"]')" "a1: --surface $V is the vault root: it claims its first project's place and its own task note instead" "P7: … with a WARN"
LFX="$LFX7" plan --tasks a1 --surface a1=vault
ok "$(mem a1 surfaces)|$(mem a1 added)" '["vault"]|["vault"]' "P7: an added literal vault token is kept as written"
LFX="$LFX7" plan --tasks a1 --surface "a1=$V/Work/Tasks"
ok "$(mem a1 surfaces)|$(mem a1 added)" "[$CA,\"vault:Work/Tasks/a1.md\"]|[]" "P7: an added path under Work/Tasks is dropped"
has "$(j 'd["warns"]')" "a1: --surface $V/Work/Tasks is under Work/Tasks: task and rollout notes are bookkeeping, never a claim (ADR 0059)" "P7: … with a WARN"
# 9. A code row never opens where its Leg cannot finish it.
LAUNCH="- **Repos:** \`$G\`, \`$H\`" mkt r1
LFX="$LFX7" plan --tasks r1
ok "$rc|$(j "$left")" '0|["r1"]' "P7: an alias-less row naming two checkouts is left out (p67-1)"
has "$(why r1)" "r1: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3)" "P7: … naming both and why"
LAUNCH="- **Files:** \`$G/sub/file.txt\`" mkt r2 'launch: cc-v'
LFX="$LFX7" plan --tasks r2
ok "$rc|$out" "3|" "P7: a vault launch writing a checkout exits 3"
has "$err" "REFUSE: r2: its launch cc-v opens in $V, inside the vault, but it writes the checkout $G" "P7: … naming the launch and the checkout"
has "$err" "so give it a \`launch:\` whose folder is in that checkout, split it" "P7: … its remedy a launch from that checkout first"
LAUNCH="- **Repo:** \`$G\`" mkt r2b 'launch: cc-v'
LFX="$LFX7" plan --tasks r2b
ok "$rc|$(mem r2b launch)|$(mem r2b works)" "0|{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"$G\"]" "P7: a vault launch whose label names one checkout is routed there (p67-1)"
has "$(j 'd["warns"]')" "WARN: r2b: its ## Launch names the checkout $G as where it works, not its launch cc-v's ($V): it launches with \`cc-g\` from $G" "P7: … with the route WARN naming the vault launch"
mkt r7 'launch: cc-v' "surfaces: [\"repo:$G//sub/file.txt\", \"repo:$H//x.py\"]"
LFX="$LFX7" plan --tasks r7
ok "$rc|$(j "$left")" '0|["r7"]' "P7: a vault launch committing to two checkouts is left out (p67-1)"
has "$(why r7)" "r7: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3): cut it one task per checkout" "P7: … its remedy the cut (ADR 0074 d3 refuses it from any one launch)"
hasnt "$(why r7)" "give it a \`launch:\`" "P7: … offering no relaunch"
LAUNCH="- **Files:** \`$G/sub/file.txt\`" mkt r3 'launch: cc-vl'
LFX="$LFX7" plan --tasks r3
ok "$rc" 3 "P7: … and so does a symlinked vault launch"
has "$err" "REFUSE: r3: its launch cc-vl opens in $S/vlink, inside the vault" "P7: … caught through its realpath"
if [ -d "$S/VAULT" ]; then
  LAUNCH="- **Files:** \`$G/sub/file.txt\`" mkt r5 'launch: cc-vc'
  LFX="$LFX7" plan --tasks r5
  ok "$rc" 3 "P7: … and a case-variant vault launch"
else
  echo "skip - P7: a case-variant vault launch (case-sensitive volume)"
fi
LAUNCH="- **Repos:** \`$G\`, \`$N\`" mkt r4
LFX="$LFX7" plan --tasks r4
ok "$rc|$(mem r4 launch)" "0|{\"alias\":\"claude\",\"folder\":\"$G\"}" "P7: an alias-less row with one checkout and a path-only place opens from the checkout"
LAUNCH="- **Repo:** \`$G\`" mkt r6 'launch: cc-g'
LFX="$LFX7" plan --tasks r6 --surface "r6=$H/x.py"
ok "$rc|$(j "$left")" '0|["r6"]' "P7: an aliased row whose label names its launch's checkout and whose added surface sits in another is left out (p67-1)"
has "$(why r6)" "r6: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3)" "P7: … naming both"
has "$(why r6)" "$G by its ## Launch path $G (move it under a **Read...** item); $H by --surface $H/x.py (drop its \`--surface\`)" "P7: … the label and the added path, each with its fix"
LFX="$LFX7" plan --tasks r6 --surface "r6=$G/sub/file.txt"
ok "$rc|$(mem r6 surfaces)|$(mem r6 launch)" "0|[\"repo:$G//sub/file.txt\"]|{\"alias\":\"cc-g\",\"folder\":\"$G\"}" "P7: a row whose only checkout is its launch's passes"
# 10. Ruling (c) comes first: a session-lane member is never refused for its launch.
LAUNCH="- **Repos:** \`$TS\`, \`$G\`" mkt t1
mkt t2 'launch: cc-v' 'projects: ["[[TSProj7]]"]'
LFX="$LFX7" plan --tasks a1,t1,t2
ok "$rc|$(j "$chains")|$(j '[s["slug"] for s in d["sessionLane"]]')" '0|[["a1"]]|["t1","t2"]' "P7: two code rows of thread-skill go to the session lane, unrefused"
# 11. A legacy whole-vault chain overlaps every vault chain: a WARN, never a refusal (ADR 0067 d4).
{ printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\nsurfaces: ["vault"]\n'
  printf -- '---\n\n## Notes\n\nA legacy chain.\n'; } > "$T/legacy-rollout.md"
LFX="$LFX7" plan --tasks b1
chk7 0 --tasks b1
ok "$cout|$crc" "none|0" "P7: a legacy note claiming the whole vault no longer refuses: it takes turns"
has "$cerr" "WARN: [[legacy-rollout]] (no project; never started) also predicts vault, which this chain predicts as" "P7: … with the takes-turns WARN"

# ── P8: the 2026-11-02 replan fixture (ADR 0067 d4) ───────────────────────────────────────────────────
# A synthetic estate in the 2026-11-02 shape, re-planned through docs/spikes/2026-11-02-replan.py (read-only), with
# HOME holding the default --vault and launch-folders file: a workspaces monorepo with three launchers whose tasks name
# it only as where they work (five as `**Repo:** <toplevel>`, one at depth); an .agents-like checkout whose tasks
# launch from it (ADR 0074 d3), one reaching the workspaces by --add-dir, and name distinct files (a **Files:** span,
# `touches:`, declared surfaces), and one `**Repo:** ~/.agents/skills/` (reach at depth); a Projects monorepo reached
# by `Local:`; two chains naming one file, two naming sibling files of one folder, and one declaring the bare .agents
# toplevel.
echo "== p8"
PH="$TMP/p8home"; PV="$PH/repos/obsidian"; PT="$PV/Work/Tasks"; mkdir -p "$PT" "$PV/Work/Projects"
PW="$PH/repos/workspaces"; mkrepo "$PW" https://github.com/demo/workspaces.git
for l in aw/launchers/seo aw/launchers/web ow/launchers/full; do mkdir -p "$PW/$l"; done
mkdir -p "$PW/_shared/state"
cat > "$PW/_shared/state/launch-folders.json" <<EOF
{"schema_version": 1,
 "by_alias": {"cc-a-seo": "$PW/aw/launchers/seo", "cc-a-web": "$PW/aw/launchers/web", "cc-o": "$PW/ow/launchers/full"},
 "plain_aliases": {"cc-ag": "$PH/.agents"}}
EOF
PA="$PH/.agents"; mkrepo "$PA" https://github.com/demo/agents.git; mkdir -p "$PA/skills/x" "$PA/skills/w" "$PA/skills/z"
PP="$PH/Projects"; mkrepo "$PP" https://github.com/demo/projects.git; mkdir -p "$PP/narc"
# p8t <slug> <project> [frontmatter lines...] — a task note in the P8 vault; $LAUNCH (when set) is its ## Launch body
p8t() {
  local s="$1" pr="$2"; shift 2
  { printf -- '---\ntags: [task]\nstatus: open\nprojects: ["[[%s]]"]\n' "$pr"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nbody\n'
    [ -z "${LAUNCH:-}" ] || printf '\n## Launch\n\n%s\n' "$LAUNCH"; } > "$PT/$s.md"
}
for p in SEO Web Ops Ops2 Ops3 AgA SameA AgB AgC AgD SibA SibB Decl; do printf -- '---\ntags: [project]\n---\n' > "$PV/Work/Projects/$p.md"; done
for p in ProjA ProjB; do printf -- '---\ntags: [project]\n---\n\nLocal: `~/Projects`\n' > "$PV/Work/Projects/$p.md"; done
F='```'
LAUNCH='- **Repo:** `~/repos/workspaces`' p8t seo1 SEO 'launch: cc-a-seo'
LAUNCH='- **Repo:** `~/repos/workspaces/aw/`' p8t seo2 SEO 'launch: cc-a-seo'
LAUNCH='- **Repo:** `~/repos/workspaces`' p8t web1 Web 'launch: cc-a-web'
# Three projects of one launcher, so they stay three chains (one project's members are one chain, ADR 0074 d1).
for x in "ops1 Ops" "ops2 Ops2" "ops3 Ops3"; do LAUNCH='- **Repo:** `~/repos/workspaces`' p8t ${x%% *} ${x#* } 'launch: cc-o'; done
LAUNCH="$F""bash
cc-ag --add-dir ~/repos/workspaces
$F
- **Files:** \`~/.agents/skills/x/SKILL.md\`" p8t ag1 AgA 'launch: cc-ag'
LAUNCH='- **Files:** `~/.agents/skills/x/SKILL.md`' p8t sf1 SameA 'launch: cc-ag'
LAUNCH='- **Repo:** `~/.agents`' p8t ag2 AgB 'touches: [skills/y/run.py]'
p8t ag3 AgC 'surfaces:' '  - "repo:~/.agents/skills/z/"'
LAUNCH='- **Repo:** `~/.agents/skills/`' p8t ag4 AgD
LAUNCH='- **Files:** `~/.agents/skills/w/a.md`' p8t sib1 SibA 'launch: cc-ag'
LAUNCH='- **Files:** `~/.agents/skills/w/b.md`' p8t sib2 SibB 'launch: cc-ag'
p8t dclr Decl 'surfaces: ["repo:~/.agents"]'
p8t pa1 ProjA; p8t pb1 ProjB
cat > "$TMP/p8-args.txt" <<'EOF'
2 | SEO | --tasks seo1,seo2
3 | Web | --tasks web1
4 | Ops | --tasks ops1,ops2,ops3
5 | AgA | --tasks ag1
6 | SameA | --tasks sf1
7 | AgB | --tasks ag2
8 | AgC | --tasks ag3
9 | AgD | --tasks ag4
10 | SibA | --tasks sib1
11 | SibB | --tasks sib2
12 | Decl | --tasks dclr
13 | ProjA | --tasks pa1
14 | ProjB | --tasks pb1
EOF
rp=$(cd "$root" && HOME="$PH" python3 docs/spikes/2026-11-02-replan.py "$TMP/p8-args.txt" 2>&1); rprc=$?
ov=$(printf '%s\n' "$rp" | sed -n '/^OVERLAPS$/,/^$/p' | sed '1d;/^$/d' | awk '{print $1, $2, $3, $4}')
ok "$rprc|$(printf '%s\n' "$rp" | grep -c ' ERR ')" "0|0" "P8: the replan runs every batch, none in error"
ok "$ov" "AgA#0 <-> SameA#0 file
AgA#0 <-> Decl#0 checkout
SameA#0 <-> Decl#0 checkout
AgB#0 <-> Decl#0 checkout
AgC#0 <-> Decl#0 checkout
SibA#0 <-> Decl#0 checkout
SibB#0 <-> Decl#0 checkout" "P8: only the same-file pair and the declared-bare pairs clash"
ok "$(printf '%s\n' "$rp" | tail -1)" "chains 15 with any clash 7 (checkout-wide 1)" "P8: … and only the declared-bare chain is checkout-wide"
hasnt "$ov" "SEO" "P8: no workspaces pair (five **Repo:** toplevels and one at depth name where they work)"
hasnt "$ov" "Ops" "P8: … nor between the chains of one launcher's three projects"
hasnt "$ov" "Proj" "P8: no Projects pair (a Local: reach predicts nothing)"
hasnt "$ov" "AgD" "P8: a **Repo:** ~/.agents/skills/ value predicts nothing, not even beside the declared toplevel"
has "$rp" "AgB#0 ['repo:$PA//skills/y/run.py']" "P8: a relative touches: item keyed to the member's one checkout"

# ── P9: the Chain copy helpers (ADR 0067 d2; pure) ────────────────────────────────────────────────────
echo "== p9 (chain copies)"
# pc <python body over m (the module) and Note> — the body's printed lines
pc() {
  python3 - "$SC" "$RR" "$1" <<'PY'
import importlib.util, sys
from pathlib import Path
sys.dont_write_bytecode = True
def load(name, p):
    spec = importlib.util.spec_from_file_location(name, p); mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod); return mod
m, rr = load("sc", sys.argv[1]), load("rr", sys.argv[2])
note = lambda fm: rr.Note(Path("/x/n.md"), "---\n" + fm + "\n---\nbody\n")
def rd(fm):
    try:
        return repr(m.read_chain_copies(note(fm)))
    except ValueError:
        return "ERR"
exec(sys.argv[3])
PY
}
ok "$(pc 'print(rd("shape: serial"), rd("chain_copies: []"), rd("chain_copies:"))')" "None [] []" \
   "P9: read_chain_copies: absent is None (in place); [] and an empty key are copy mode with nothing to copy"
ok "$(pc 'print(rd("chain_copies: [\"/x/r -> /s/r-ro\", \"/x/q -> /s/q-ro\"]"))')" "[('/x/r', '/s/r-ro'), ('/x/q', '/s/q-ro')]" \
   "P9: an inline list reads as pairs"
ok "$(pc 'print(rd("chain_copies:\n  - \"/x/a, b -> /s/a, b-ro\"\n  - /x/c d -> /s/c d-ro"))')" "[('/x/a, b', '/s/a, b-ro'), ('/x/c d', '/s/c d-ro')]" \
   "P9: a block list, a comma inside quotes and a space, never split"
ok "$(pc 'p = [("/x/a, b", "/s/a, b-ro"), ("/x/c", "/s/c-ro")]; print(m.read_chain_copies(note("chain_copies: " + m.fmt_chain_copies(p))) == p, m.fmt_chain_copies([]))')" "True []" \
   "P9: fmt_chain_copies round-trips through read_chain_copies"
ok "$(pc 'print(rd("chain_copies: [\"/x/r\"]"), rd("chain_copies: [\"x/r -> /s/r\"]"), rd("chain_copies: [\"/x/r -> \"]"), rd("chain_copies: [\"/x/r -> s\"]"))')" "ERR ERR ERR ERR" \
   "P9: a malformed item (no ->, a relative or empty side) is a ValueError"
ok "$(pc 'print(m.copy_name("/x/r", "ro"), m.copy_name("/y/r", "ro", [("/x/r", "/s/r-ro")]), m.copy_name("/z/R", "ro", [("/x/r", "/s/r-ro"), ("/y/r", "/s/r-2-ro")]), m.copy_name("/x/r", "ro", [("/x/r", "/s/r-ro")]))')" \
   "r-ro r-2-ro R-3-ro r-ro" "P9: copy_name: <basename>-<slug>, -<k>- when another checkout holds the name (case-folded)"
ok "$(pc 'P = [("/x/r", "/s/r-ro"), ("/x/r/inner", "/s/inner-ro"), ("/x/q", "/s/q-ro")]
print(m.copy_folder("/x/r", P), m.copy_folder("/x/r/sub/l", P), m.copy_folder("/X/R/Sub", P), m.copy_folder("/x/r/inner/a", P), m.copy_folder("/x/rr", P), m.copy_folder("/v/w", P), m.copy_folder("/x/r", []))')" \
   "/s/r-ro /s/r-ro/sub/l /s/r-ro/Sub /s/inner-ro/a None None None" \
   "P9: copy_folder: the root, a subfolder, case-folded, a nested checkout to the inner one; outside or no pairs → None"
ok "$(pc 'P = [("/x/r", "/s/r-ro"), ("/x/r/inner", "/s/inner-ro")]
print(m.primary_folder("/s/r-ro", P), m.primary_folder("/s/r-ro/sub/l", P), m.primary_folder("/s/inner-ro/a", P), m.primary_folder("/x/r", P), m.primary_folder("/s/r-row", P))')" \
   "/x/r /x/r/sub/l /x/r/inner/a None None" "P9: primary_folder is copy_folder's inverse"
ok "$(pc 'print(m.read_surfaces(note("surfaces:\n  - \"repo:/x//a, b.py\"\n  - ext:x")), m.read_surfaces(note("shape: serial")), m.read_list(note("shape: serial"), "surfaces"))')" \
   "['repo:/x//a, b.py', 'ext:x'] [] None" "P9: read_surfaces reads through read_list, [] when absent"

# ── R1-R5: the estate rank and the counted tokens (ADR 0067 d9; pure) ──────────────────────────────────
echo "== r (estate rank)"
# er <frontmatter> — read_estate_rank over a note with it, given reconcile-rollout.py's stamp parser: (n, at, ts) or None
er() { FM="$1" pc 'import os; r = m.read_estate_rank(note(os.environ["FM"]), rr._parse_ts); print(r if r is None else (r["n"], r["at"], int(r["ts"])))'; }
ok "$(er $'estate_rank: 2\nestate_rank_at: "2026-11-03T09:00:00+00:00"')" "(2, '2026-11-03T09:00:00+00:00', 1793696400)" \
   "R1: a valid pair reads as (n, at, ts)"
ok "$(er 'shape: serial')|$(er 'estate_rank: 1')|$(er 'estate_rank_at: "2026-11-03T09:00:00+00:00"')" "None|None|None" \
   "R2: unstamped, or one key without the other, reads as None"
ok "$(er $'estate_rank: "0"\nestate_rank_at: 2026-11-03T09:00+00:00')|$(er $'estate_rank: x\nestate_rank_at: 2026-11-03T09:00+00:00')|$(er $'estate_rank: -1\nestate_rank_at: 2026-11-03T09:00+00:00')" \
   "None|None|None" "R3: an n of 0, x or -1 reads as None"
ok "$(er $'estate_rank: 1\nestate_rank_at: "yesterday"')|$(er $'estate_rank: 1\nestate_rank_at: 2026-13-40T09:00+00:00')" "None|None" \
   "R4: a stamp _parse_ts refuses reads as None"
ok "$(pc 'print([m.fmt_token(x) for x in m.rank_tokens(["repo:/x//a.py", "vault", "vault:Work/A", "ext:cms", "any", "repo:/x//a.py", "bogus:z", ("repo", "/y")])])')" \
   "['repo:/x//a.py', 'any', 'repo:/y']" "R5: rank_tokens keeps repo: and any, in order, once each; vault, ext: and a malformed token never"

# ── P10: the sign-in helpers (ADR 0074 d2; pure) ──────────────────────────────────────────────────────
echo "== p10 (sign-in helpers)"
# rq <## Launch text> — required_mcp over it, as compact JSON
rq() { L="$1" pc 'import json, os; print(json.dumps(m.required_mcp(os.environ["L"]), separators=(",", ":")))'; }
ok "$(rq '- **MCP:** required `mcp__a__*`, `mcp__b__*`')" '["mcp__a__*","mcp__b__*"]' "P10: a backticked required list"
ok "$(rq '- **MCP:** required `mcp__a__*`, `mcp__b__*`; optional `mcp__c__*`')" '["mcp__a__*","mcp__b__*"]' \
   "P10: … with its optional part dropped"
ok "$(rq '- **MCP:** required mcp__a__*, mcp__b__*')|$(rq '- **MCP:** required mcp__a__* (needs A), mcp__b__*')" \
   '["mcp__a__*","mcp__b__*"]|["mcp__a__*","mcp__b__*"]' "P10: bare items, a parenthesis between them"
ok "$(rq '- **MCP:** `mcp__gsc__*`, `mcp__webflow__*`')" '["mcp__gsc__*","mcp__webflow__*"]' \
   "P10: the 11-07 row, with no required word, reads its first clause as required"
ok "$(rq '- **MCP:** `mcp__fal-ai__*` (required)')|$(rq '- **MCP:** `mcp__webflow__*`, `mcp__playwright__*`; optional `mcp__posthog__*`')" \
   '["mcp__fal-ai__*"]|["mcp__webflow__*","mcp__playwright__*"]' "P10: a trailing (required), and a later optional clause dropped"
ok "$(rq '- **MCP:** none required')|$(rq '- **MCP:** none')|$(rq '- **MCP:** none required; optional `mcp__gsc__*`')|$(rq '- **MCP:** None required (`mcp__codex__codex` optional)')|$(rq '- **MCP:** required none; optional `mcp__x__*`')|$(rq '- **MCP:** optional `mcp__eagle__*`')|$(rq '- **MCP:** `/tmp/h`')" \
   '[]|[]|[]|[]|[]|[]|[]' "P10: none, optional-first, required none and a path span read as nothing"
ok "$(rq '- **MCP:** required `mcp__gsc__*` (`enhanced_search_analytics`); GA4 optional context.')|$(rq '- **MCP:** required `mcp__gsc__*`; `mcp__webflow__*` optional')" \
   '["mcp__gsc__*"]|["mcp__gsc__*"]' "P10: only the first clause is read"
ok "$(rq $'- **MCP:** required `mcp__a__*`\n- **Repo:** `/x`\n- **MCP:** required `mcp__a__*`, `mcp__b__*`')" '["mcp__a__*","mcp__b__*"]' \
   "P10: two lines, a repeat read once, in first-seen order"
ok "$(rq '- **MCP:** required `mcp__codex__codex`')|$(rq '- **Repo:** `mcp__x__*`')" '["mcp__codex__codex"]|[]' \
   "P10: a tool name is a namespace too; another label's mcp__ token is not"
ok "$(pc 'print(m.mcp_server("mcp__webflow__*"), m.mcp_server("mcp__claude_ai_Linear__*"), m.mcp_server("mcp__fal-ai__*"), m.mcp_server("mcp__codex__codex"), m.mcp_server("odd"))')" \
   "webflow claude_ai_Linear fal-ai codex odd" "P10: mcp_server names the server, and a token with none as itself"

# ── P11: sign-ins leave out at S3.7 (ADR 0074 d2) ─────────────────────────────────────────────────────
scen p11
mkp PA
NEED='- **MCP:** required `mcp__nowhere__*`'
LAUNCH='- **MCP:** required `mcp__nowhere__*`; optional `mcp__opt__*`' mkt sw1 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw1"]'
mkt sw2 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw2"]' 'depends-on: ["[[sw1]]"]'
mkt sw3 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw3"]' 'blocked-by: ["[[sw2]]"]'
mkt sw4 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw4"]'
mkt sw5 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw5"]'
mkt sw6 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw6"]'
LAUNCH='- **MCP:** `mcp__nowhere__*`, `mcp__other__*`' mkt sw7 'projects: ["[[PA]]"]' 'launch: cc-a-web' 'surfaces: ["ext:sw7"]'
LAUNCH="- **Repo:** \`$G\`
$NEED" mkt sw8
LAUNCH="- **Repo:** \`$H\`
$NEED" mkt sw9
LAUNCH="$NEED" mkt sw10 'launch: cc-ts' 'surfaces: ["ext:sw10"]'
LAUNCH="$NEED" mkt sw11 'launch: cc-gone' 'surfaces: ["ext:sw11"]'
SEVEN=(--tasks sw1,sw2,sw3,sw4,sw5,sw6,sw7 --dep sw5=sw4 --dep sw6=sw2)
plan "${SEVEN[@]}"
ok "$rc|$(mem sw1 mcp)|$(mem sw7 mcp)|$(mem sw4 mcp)|$(j 'd["leftOut"]')" '0|["mcp__nowhere__*"]|["mcp__nowhere__*","mcp__other__*"]|[]|[]' \
   "P11: each member's mcp is its required list (the optional part dropped), and with no --signed-out nothing is left out"
plan "${SEVEN[@]}" --signed-out 'mcp__nowhere__*@cc-a-seo'
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["sw4","sw5","sw7"]]|["sw1","sw2","sw3","sw6"]' \
   "P11: a signed-out namespace leaves out the row needing it from that launch, and every member depending on it (depends-on, blocked-by, --dep, transitively)"
ok "$(why sw1)" "sw1: needs mcp__nowhere__*, which did not read signed in from its launch cc-a-seo from $W/aw/launchers/seo: sign in to nowhere, then /thread:orient --steer" \
   "P11: … the direct row's line names the namespace, its launch and folder, and the server to sign in to"
has "$(why sw2)" "sw2: depends on [[sw1]], left out: sign in to nowhere, then /thread:orient --steer" "P11: … a dependant's names the row it waits on"
ok "$(why sw3)|$(why sw6)" "sw3: depends on [[sw2]], left out: sign in to nowhere, then /thread:orient --steer|sw6: depends on [[sw2]], left out: sign in to nowhere, then /thread:orient --steer" \
   "P11: … through blocked-by and --dep, by its first left-out dependency"
ok "$(j '[e for c in d["chains"] for e in c["externalDeps"]]')|$(j 'd["warns"]')" '[]|[]' "P11: … a left-out member is no external dependency, and a matched key WARNs nothing"
plan "${SEVEN[@]}" --signed-out 'mcp__nowhere__*@CC-A-SEO'
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["sw4","sw5","sw7"]]|["sw1","sw2","sw3","sw6"]' "P11: the alias is case-folded"
plan "${SEVEN[@]}" --signed-out 'mcp__nowhere__*@cc-a-web'
ok "$rc|$(j "$left")" '0|["sw7"]' "P11: one namespace on two launches: only the launch that did not read signed in loses its rows"
for k in 'mcp__nowhere__*@cc-a-seo:/elsewhere' 'mcp__unused__*@cc-a-seo'; do
  plan "${SEVEN[@]}" --signed-out "$k"
  ok "$rc|$(j "$left")" '0|[]' "P11: $k leaves nothing out"
  has "$(j 'd["warns"]')" "WARN: --signed-out $k: it leaves out no chain member" "P11: … and WARNs"
done
plan --tasks sw1,sw2 --signed-out 'mcp__nowhere__*@cc-a-seo'
ok "$rc|$(j "$chains")|$(j "$left")" '0|[]|["sw1","sw2"]' "P11: every member left out gives no chain, exit 0"
plan --tasks sw3,sw2,sw1,sw4 --signed-out 'mcp__nowhere__*@cc-a-seo'
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["sw4"]]|["sw3","sw2","sw1"]' \
   "P11: a dependant listed before its dependency still leaves (the fixpoint's second pass), leftOut in notes order"
ok "$(why sw3)" "sw3: depends on [[sw2]], left out: sign in to nowhere, then /thread:orient --steer" "P11: … sw3 by sw2"
# A session-lane row is never left out, but carries the closure: sw12 (lane) waits on sw1, sw13 (lane) on sw12, so
# sw15 (on sw12) and sw14 (on sw13, through two lane rows) leave; listed dependants first, so it takes three passes.
mkt sw12 'projects: ["[[PA]]"]' 'launch: cc-ts' 'surfaces: ["ext:sw12"]' 'depends-on: ["[[sw1]]"]'
mkt sw13 'projects: ["[[PA]]"]' 'launch: cc-ts' 'surfaces: ["ext:sw13"]' 'depends-on: ["[[sw12]]"]'
mkt sw14 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw14"]' 'depends-on: ["[[sw13]]"]'
mkt sw15 'projects: ["[[PA]]"]' 'launch: cc-a-seo' 'surfaces: ["ext:sw15"]' 'depends-on: ["[[sw12]]"]'
LANE=(--tasks sw14,sw15,sw13,sw12,sw1,sw4)
lane='[s["slug"] for s in d["sessionLane"]]'
plan "${LANE[@]}"
ok "$rc|$(j "$lane")|$(j "$left")|$(j 'sorted(e["task"] + ">" + e["dependsOn"] for c in d["chains"] for e in c["externalDeps"])')" \
   '0|["sw13","sw12"]|[]|["sw14>sw13","sw15>sw12"]' "P11: with no --signed-out, a chain row's dependency on a lane row is an external one"
plan "${LANE[@]}" --signed-out 'mcp__nowhere__*@cc-a-seo'
ok "$rc|$(j "$chains")|$(j "$lane")|$(j "$left")" '0|[["sw4"]]|["sw13","sw12"]|["sw14","sw15","sw1"]' \
   "P11: a member depending on a lane row that waits on a left-out one leaves, directly or through another lane row; the lane rows stay in the lane"
ok "$(why sw15)" "sw15: depends on [[sw12]], a session-lane row waiting on [[sw1]], left out: sign in to nowhere, then /thread:orient --steer" \
   "P11: … its line names the lane row and the left-out row it waits on"
ok "$(why sw14)" "sw14: depends on [[sw13]], a session-lane row waiting on [[sw1]], left out: sign in to nowhere, then /thread:orient --steer" \
   "P11: … through two lane rows, the first left-out row reached"
ok "$(j '[e for c in d["chains"] for e in c["externalDeps"]]')|$(j 'd["warns"]')" '[]|[]' "P11: … no external dependency is left on a lane row"
plan --tasks sw8,sw9
ok "$rc|$(j "$chains")|$(mem sw8 launch)" "0|[[\"sw8\"],[\"sw9\"]]|{\"alias\":\"claude\",\"folder\":\"$G\"}" "P11: two alias-less rows in two folders"
plan --tasks sw8,sw9 --signed-out "mcp__nowhere__*@claude:$G"
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["sw9"]]|["sw8"]' "P11: an alias-less key leaves out only the row launched from its folder"
has "$(why sw8)" "from its launch claude from $G: sign in to nowhere" "P11: … its line naming claude and the folder"
plan --tasks sw8,sw9 --signed-out "mcp__nowhere__*@claude:$TMP/links/g"
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["sw9"]]|["sw8"]' "P11: … matched by realpath (a symlink to the folder)"
plan --tasks sw4,sw10 --signed-out 'mcp__nowhere__*@cc-ts'
ok "$rc|$(j '[s["slug"] for s in d["sessionLane"]]')|$(j "$left")" '0|["sw10"]|[]' "P11: a session-lane member is never left out"
has "$(j 'd["warns"]')" "WARN: --signed-out mcp__nowhere__*@cc-ts: it leaves out no chain member" "P11: … so its key WARNs"
plan --tasks sw11 --signed-out "mcp__nowhere__*@cc-gone:$TMP/gone"
ok "$rc|$out" "3|" "P11: a refused alias (no launch folder) never matches a folder key: the run exits 3 on its refusal"
has "$err" "REFUSE: sw11: launch folder $TMP/gone for cc-gone is missing" "P11: … naming it"
hasnt "$err" "Traceback" "P11: … with no traceback"

# ── P12: an unsigned gate holds its row (p56-3, ADR 0034) ─────────────────────────────────────────────
scen p12
mkp PG
GT='irreversible: publish the page live'
KT='credential: the Stripe live keys'
FR() { printf '; /thread:schedule --tasks %s asks you to approve it, and chains it once approved' "$1"; }
L1="g1: unsigned gate: $GT$(FR g1)"
# mkg <slug> <left-out lines> <approved lines> <pending lines> [frontmatter...] — a task note with those sections ('' none)
mkg() {
  local s="$1" lo="$2" ap="$3" pe="$4"; shift 4
  mkt "$s" "$@"
  [ -z "$lo" ] || printf '\n## Left out at schedule\n\n%s\n' "$lo" >> "$T/$s.md"
  [ -z "$pe" ] || printf '\n## Gated inputs (awaiting sign-off)\n\n%s\n' "$pe" >> "$T/$s.md"
  [ -z "$ap" ] || printf '\n## Approved gates\n\n%s\n' "$ap" >> "$T/$s.md"
}
uns() { j "[x.get(\"unsigned\") for x in d[\"leftOut\"] if x[\"slug\"] == \"$1\"][0]"; }   # uns <slug>: its leftOut row's unsigned
mkg g1 '' '' '' 'surfaces: ["ext:g1"]'
plan --tasks g1 --unsigned "g1=$GT"
ok "$rc|$(j "$chains")|$(j "$left")|$(why g1)" "0|[]|[\"g1\"]|$L1" \
   "P12: (a) a one-task cluster with an unsigned irreversible gate writes no chain, its row left out with the gate line"
ok "$(uns g1)" '[{"from":"flag","gate":"irreversible: publish the page live","kind":"irreversible","pending":false}]' \
   "P12: … its unsigned row names the gate, read from the flag"
# (b) S2.5 writes that line; needs-you lists it, and a second run with no flag leaves the row out from the record.
mkg g1 "- 2026-11-20 $L1" '' '' 'surfaces: ["ext:g1"]'
HOME="$S" python3 "$UR" needs-you --tasks-dir "$T" --now 2026-11-25T09:00:00Z > "$S.ny" 2> "$S.nyerr"
ok "$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print("\n".join("|".join(str(i[k]) for k in ("kind","source","rollout","task","text","act")) for i in d["items"]))' "$S.ny")" \
   "irreversible|left-out|None|g1|$L1|approve the gate: /thread:schedule --tasks g1 asks it" \
   "P12: (b) unfinished-rollout.py needs-you lists the row with its gate line and the approve act"
plan --tasks g1
ok "$rc|$(j "$chains")|$(j "$left")|$(why g1)|$(j '[r["from"] for r in d["leftOut"][0]["unsigned"]]')" "0|[]|[\"g1\"]|$L1|[\"left-out\"]" \
   "P12: … a second run with no flag writes no chain either: the note's own record holds the row"
# (c) signed: the same gate in ## Approved gates, or a same-kind bullet dated on or after the entry; an older one is none.
for c in "$GT (approved 2026-11-21, asked ahead at schedule)|0|[[\"g1\"]]|[]|signed in its own words, the chain is written" \
         "irreversible: delete the old branch (approved 2026-11-19, asked ahead at orient)|0|[]|[\"g1\"]|an irreversible bullet in other words dated before the entry leaves it out" \
         "irreversible: delete the old branch (approved 2026-11-20, asked ahead at orient)|0|[[\"g1\"]]|[]|one dated on the entry's date chains it"; do
  IFS='|' read -r b want_rc want_chains want_left label <<< "$c"
  mkg g1 "- 2026-11-20 $L1" "- $b" '' 'surfaces: ["ext:g1"]'
  plan --tasks g1
  ok "$rc|$(j "$chains")|$(j "$left")" "$want_rc|$want_chains|$want_left" "P12: (c) $label"
done
# (d) a dependant leaves with its via line, holding no kind word and no unsigned field; an independent row stays chained.
mkg gd1 '' '' '' 'projects: ["[[PG]]"]' 'surfaces: ["ext:gd1"]'
mkg gd2 '' '' '' 'projects: ["[[PG]]"]' 'surfaces: ["ext:gd2"]' 'depends-on: ["[[gd1]]"]'
mkg gd3 '' '' '' 'projects: ["[[PG]]"]' 'surfaces: ["ext:gd3"]'
plan --tasks gd1,gd2,gd3 --unsigned "gd1=$GT"
ok "$rc|$(j "$chains")|$(j "$left")|$(uns gd2)" '0|[["gd3"]]|["gd1","gd2"]|null' \
   "P12: (d) a dependant leaves with its row, with no unsigned field; an independent row of the project stays chained"
ok "$(why gd2)" "gd2: depends on [[gd1]], left out: approve [[gd1]]'s unsigned gate (/thread:schedule --tasks gd1 asks), then /thread:orient --steer" \
   "P12: … its line names the row and the approve remedy, no kind word"
mkg gd4 '' '' '' 'projects: ["[[PG]]"]' 'launch: cc-ts' 'surfaces: ["ext:gd4"]' 'depends-on: ["[[gd1]]"]'
mkg gd5 '' '' '' 'projects: ["[[PG]]"]' 'surfaces: ["ext:gd5"]' 'depends-on: ["[[gd4]]"]'
plan --tasks gd5,gd4,gd1 --unsigned "gd1=$GT"
ok "$rc|$(j "$lane")|$(j "$left")|$(why gd5)" "0|[\"gd4\"]|[\"gd5\",\"gd1\"]|gd5: depends on [[gd4]], a session-lane row waiting on [[gd1]], left out: approve [[gd1]]'s unsigned gate (/thread:schedule --tasks gd1 asks), then /thread:orient --steer" \
   "P12: … a member depending on a lane row that waits on the held row leaves too"
# (e) a deferred note's pending section holds (spend never); its pending mark survives its record line until it goes.
PS='- spend: the probe — cap US$5'
mkg ge1 '' '' "- $GT" 'surfaces: ["ext:ge1"]'
mkg ge2 '' '' "$PS" 'surfaces: ["ext:ge2"]'
plan --tasks ge1,ge2
ok "$rc|$(j "$chains")|$(j "$left")|$(uns ge1)|$(why ge1)" "0|[[\"ge2\"]]|[\"ge1\"]|[{\"from\":\"set-aside\",\"gate\":\"$GT\",\"kind\":\"irreversible\",\"pending\":true}]|ge1: unsigned gate: $GT$(FR ge1)" \
   "P12: (e) a pending irreversible bullet holds its row; a pending spend bullet alone is chained"
LE="- 2026-11-20 ge1: unsigned gate: $GT$(FR ge1)"
mkg ge1 "$LE" '' "- $GT" 'surfaces: ["ext:ge1"]'
plan --tasks ge1
ok "$(j '[(r["from"], r["pending"]) for r in d["leftOut"][0]["unsigned"]]')" '[["left-out",true]]' \
   "P12: … its line written, the next run reads one row from the record, still pending"
mkg ge1 "$LE" "- $GT; he said go (approved 2026-11-21, asked ahead at schedule)" "- $GT" 'surfaces: ["ext:ge1"]'
plan --tasks ge1
ok "$(j "$left")|$(j '[(r["from"], r["pending"]) for r in d["leftOut"][0]["unsigned"]]')" '["ge1"]|[["set-aside",true]]' \
   "P12: … signed with a Note, the pending bullet left in place: still out, held by that bullet"
mkg ge1 "$LE" "- $GT; he said go (approved 2026-11-21, asked ahead at schedule)" "$PS" 'surfaces: ["ext:ge1"]'
plan --tasks ge1
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["ge1"]]|[]' "P12: … the pending bullet removed, the spend bullet kept: chained"
# (f) two gates on one row, one signed; a row both signed out and unsigned gets one line, its dependant both remedies.
plan --tasks g1 --unsigned "g1=$GT" --unsigned "g1=$KT"
ok "$(why g1)|$(j '[r["kind"] for r in d["leftOut"][0]["unsigned"]]')" "g1: unsigned gate: $GT | $KT$(FR g1)|[\"irreversible\",\"credential\"]" \
   "P12: (f) two gates on one row are both named on its line"
mkg gf4 '' '' '' 'surfaces: ["ext:gf4"]'
QT="credential: the crowd-service account's API keys, in his name"
plan --tasks gf4 --unsigned 'gf4=credential: the crowd-service account'\''s API keys, in his name'
ok "$rc|$(j "$left")|$(uns gf4)|$(why gf4)" \
   "0|[\"gf4\"]|[{\"from\":\"flag\",\"gate\":\"$QT\",\"kind\":\"credential\",\"pending\":false}]|gf4: unsigned gate: $QT$(FR gf4)" \
   "P12: … a declared gate's apostrophe, written '\\'' as S3.5 writes it, reaches its row and its line whole (p79-1)"
mkg gf1 "- 2026-11-20 gf1: unsigned gate: $GT | $KT$(FR gf1)" "- $GT (approved 2026-11-21, asked ahead at schedule)" '' 'surfaces: ["ext:gf1"]'
plan --tasks gf1
ok "$(j "$left")|$(uns gf1)" "[\"gf1\"]|[{\"from\":\"left-out\",\"gate\":\"$KT\",\"kind\":\"credential\",\"pending\":false}]" \
   "P12: … one signed, only the other holds"
LAUNCH="$NEED" mkg gf2 '' '' '' 'launch: cc-a-seo' 'surfaces: ["ext:gf2"]'
mkg gf3 '' '' '' 'launch: cc-a-seo' 'surfaces: ["ext:gf3"]' 'depends-on: ["[[gf2]]"]'
plan --tasks gf2,gf3 --unsigned "gf2=$GT" --signed-out 'mcp__nowhere__*@cc-a-seo'
ok "$rc|$(j "$left")|$(why gf2)" "0|[\"gf2\",\"gf3\"]|gf2: unsigned gate: $GT$(FR gf2); also needs mcp__nowhere__*, which did not read signed in from its launch cc-a-seo from $W/aw/launchers/seo: sign in to nowhere, then /thread:orient --steer" \
   "P12: … a row both unsigned and signed out gets one line, the gate first"
ok "$(why gf3)" "gf3: depends on [[gf2]], left out: approve [[gf2]]'s unsigned gate (/thread:schedule --tasks gf2 asks) and sign in to nowhere, then /thread:orient --steer" \
   "P12: … its dependant's remedy names both"
# (g) exit 2, the carry of a flag whose member left, and the lane WARN.
u2() {  # u2 <label> <plan args...>
  local label="$1"; shift
  python3 "$SC" plan --vault "$V" --launch-folders "$LF" "$@" > "$S.out" 2> "$S.err"; rc=$?
  ok "$rc|$(cat "$S.out")|$(wc -l < "$S.err" | tr -d ' ')" "2||1" "P12: (g) $label exits 2, no stdout, one stderr line"
}
u2 "an --unsigned with no =" --tasks g1 --unsigned g1
u2 "a spend --unsigned" --tasks g1 --unsigned 'g1=spend: the probe — cap US$5'
has "$(cat "$S.err")" "spend is never held" "P12: … naming spend"
u2 "an --unsigned with no act" --tasks g1 --unsigned 'g1=irreversible:  '
u2 "an --unsigned with no kind" --tasks g1 --unsigned 'g1=publish the page'
u2 "an --unsigned for a member dropped from --tasks" --tasks gd3 --unsigned "gd1=$GT"
has "$(cat "$S.err")" "serial-chains: --unsigned gd1=$GT: gd1 is not one of --tasks" "P12: … in --surface's and --dep's words"
plan --tasks gd3
ok "$rc|$(j "$chains")" '0|[["gd3"]]' "P12: … and the same run without it exits 0"
plan --tasks gd4,gd1 --unsigned "gd4=$GT"
ok "$rc|$(j "$lane")|$(j "$left")" '0|["gd4"]|[]' "P12: an --unsigned session-lane member is never left out"
has "$(j 'd["warns"]')" "WARN: --unsigned gd4=$GT: gd4 is a session-lane member, never left out" "P12: … and WARNs"

# ── P13: a live publish gate claims its external system (p60-4) ──────────────────────────────────────────
# The 2026-11-25 fixture: two members of two projects, each with a signed "publish animately.co live" gate and no
# declared surface, claim ext:webflow, so the second stands behind the first in one chain; a declared member keeps its
# declaration, and a gate that publishes to staging claims nothing.
scen p13
mkp PW1; mkp PW2
PUB='- irreversible: publish animately.co live after the change (approved 2026-11-25)'
WW="(- irreversible: publish animately.co live after the change (approved 2026-11-25)): it claims ext:webflow, so it takes turns with every chain that claims it (p60-4); declare \`surfaces:\` if that is not what it writes"
mkg w1 '' "$PUB" '' 'projects: ["[[PW1]]"]'
mkg w2 '' "$PUB" '' 'projects: ["[[PW2]]"]'
plan --tasks w2,w1
ok "$rc|$(j "$chains")|$(mem w1 surfaces)|$(mem w2 source)" \
   '0|[["w1","w2"]]|["ext:webflow","vault:Work/Projects/Area/PW1","vault:Work/Projects/Area/PW1.md","vault:Work/Tasks/w1.md"]|"derived"' \
   "P13: two undeclared members whose gates publish animately.co live claim ext:webflow: one chain, the second behind the first"
ok "$(j 'd["warns"]')" "[\"WARN: w2: its gate publishes webflow live $WW\",\"WARN: w1: its gate publishes webflow live $WW\"]" \
   "P13: … each with a WARN naming the derived token, in --tasks order"
mkg w3 '' "$PUB" '' 'projects: ["[[PW2]]"]' 'surfaces: ["vault:Work/X"]'
mkg w4 '' '- irreversible: publish animately.co to staging' '' 'projects: ["[[PW1]]"]'
plan --tasks w3,w4
ok "$rc|$(j "$chains")|$(mem w3 surfaces)|$(j 'd["warns"]')" '0|[["w3"],["w4"]]|["vault:Work/X"]|[]' \
   "P13: control: a declared member keeps its declaration, and a gate that never says live claims nothing"
# With no project and no path it still claims the vault (the default), and the default WARN names the system it claims
# beside it instead of saying it claims only the vault.
mkg w5 '' "$PUB" ''
plan --tasks w5
ok "$rc|$(mem w5 surfaces)|$(mem w5 source)|$(j 'd["warns"]')" \
   "0|[\"ext:webflow\",\"vault\"]|\"derived\"|[\"WARN: w5: no file surface declared or derived: it claims the whole vault beside ext:webflow; declare \`surfaces:\` for any repo or other external system it writes\",\"WARN: w5: its gate publishes webflow live $WW\"]" \
   "P13: with no project and no path it claims the vault and ext:webflow, its default WARN naming the system"
# A brief that only stages there (p72-14): the 18 Dec row's shape, no gate, its one staging sentence in the fenced
# Resume prompt. A publish ships everything staged, so it claims the system too, with p60-4's WARN tail.
SW="which ships everything staged on each publish (Draft the answer, then stage it in Webflow per the copy loop.): it claims ext:webflow, so it takes turns with every chain that claims it (p60-4); declare \`surfaces:\` if that is not what it writes"
BODY=$'body\n\n## Resume prompt\n\n```\nDraft the answer,\nthen stage it in Webflow per the copy loop.\n```' mkt s1 'projects: ["[[PW2]]"]'
plan --tasks s1,w1
ok "$rc|$(j "$chains")|$(mem s1 surfaces)|$(mem s1 source)|$(j 'd["warns"]')" \
   "0|[[\"s1\",\"w1\"]]|[\"ext:webflow\",\"vault:Work/Projects/Area/PW2\",\"vault:Work/Projects/Area/PW2.md\",\"vault:Work/Tasks/s1.md\"]|\"derived\"|[\"WARN: s1: its work stages in webflow, $SW\",\"WARN: w1: its gate publishes webflow live $WW\"]" \
   "P13: a member that only stages in Webflow claims ext:webflow with its own WARN, and shares a chain with one that publishes there (p72-14)"
BODY='Read the two CMS items staged in Webflow and list them.' mkt s2 'projects: ["[[PW1]]"]'
BODY='Stage it in Webflow.' mkt s3 'projects: ["[[PW2]]"]' 'surfaces: ["vault:Work/Y"]'
plan --tasks s2,s3
ok "$rc|$(mem s2 surfaces)|$(mem s3 surfaces)|$(j 'd["warns"]')" \
   '0|["vault:Work/Projects/Area/PW1","vault:Work/Projects/Area/PW1.md","vault:Work/Tasks/s2.md"]|["vault:Work/Y"]|[]' \
   "P13: control: a member that only reads what is staged claims nothing, and a declared stager keeps its declaration"
BODY='Stage it in Webflow.' mkg s4 '' "$PUB" '' 'projects: ["[[PW1]]"]'
plan --tasks s4
ok "$rc|$(j '[t for t in d["chains"][0]["surfaces"] if t.startswith("ext:")]')|$(j 'd["warns"]')" \
   "0|[\"ext:webflow\"]|[\"WARN: s4: its gate publishes webflow live $WW\"]" \
   "P13: a member that stages there and holds a gate that publishes there gets one claim and one WARN, the gate's"
# Two chains: the publisher's is written, and the stager's is scheduled beside it, taking turns on the system.
plan --tasks w1
{ printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\nprojects: ["[[PW1]]"]\nsurfaces:\n'
  printf '%s' "$out" | python3 -c 'import json,sys; [print("  - \"%s\"" % t) for t in json.load(sys.stdin)["chains"][0]["surfaces"]]'
  printf -- '---\n\n## Notes\n\nThe publisher.\n'; } > "$T/pw1-rollout-2026-12-18.md"
plan --tasks s1
chk7 0 --tasks s1
ok "$cout|$crc" "none|0" "P13: a chain that only stages in Webflow is scheduled beside the chain that publishes it"
has "$cerr" "WARN: [[pw1-rollout-2026-12-18]] (PW1; never started) also predicts ext:webflow" "P13: … its check naming the system they share"
has "$cerr" "they take turns on it by rank" "P13: … and saying they take turns on it"

# ── P14: a code task with no ## Launch launches in its repo (p63-5) ──────────────────────────────────────
# The 3-4 Dec estate pass gave such rows the vault (or their project's) launch, and their Legs set them aside, "work
# lies outside the chain's checkouts". A member with no ## Launch, no `launch:` of its own and no `surfaces:` reads its
# `touches:` and, while it would otherwise open in the vault, the paths its body names (a backticked path span, or a
# bare ~/ path, outside a fence). A ledger path decides nothing, and a launcher is taken only when its folder holds
# the files named. $M is a monorepo whose only launcher sits in its folder a/.
scen p14
M="$TMP/mono"; mkrepo "$M" https://github.com/demo/mono.git; mkdir -p "$M/a" "$M/b"
LFX="$TMP/lf-p14.json"
cat > "$LFX" <<EOF
{"schema_version": 1,
 "by_alias": {"cc-a-web": "$W/aw/launchers/web", "cc-vault": "$V/Work/X", "cc-ma": "$M/a"},
 "plain_aliases": {"cc-g": "$G"}}
EOF
mkp WebProj 'launch: cc-a-web'
mkp VaultProj 'launch: cc-vault'
DW="it has no ## Launch, and its body or touches: name"
# p14row <slug> <want launch> <want surfaces> <label> — one plan of that member alone, exit 0
p14row() {
  plan --tasks "$1"
  ok "$rc|$(mem "$1" launch)|$(mem "$1" surfaces)" "0|$2|$3" "P14: $4"
}
BODY="Fix the parse in \`$G/sub/file.txt\`." mkt d1
BODY="Fix the parse in \`$G/sub/file.txt\`." mkt d2 'projects: ["[[WebProj]]"]'
BODY="The fix lies in ~/h/x.py, see there." mkt d3
mkt d4 'projects: ["[[WebProj]]"]' "touches: [\"$G/sub/file.txt\"]"
BODY="Fix the parse in \`$G/sub/file.txt\`." mkt d10 'projects: ["[[VaultProj]]"]'
BODY="Read the rows of \`$W/_shared/state/thread-events/\`." mkt d11 'projects: ["[[VaultProj]]"]'
BODY="Fix the parse in \`$M/b/file.txt\`." mkt d12
BODY="Fix the parse in \`$M/a/file.txt\`." mkt d13
for r in "d1|{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"repo:$G//sub/file.txt\"]|a body path span in a checkout takes that checkout's launcher" \
         "d2|{\"alias\":\"cc-a-web\",\"folder\":\"$W/aw/launchers/web\"}|[\"vault:Work/Tasks/d2.md\"]|a project launch in a checkout keeps its body unread" \
         "d3|{\"alias\":\"claude\",\"folder\":\"$H\"}|[\"repo:$H//x.py\"]|a bare ~/ body path in a checkout with no launcher takes claude from it" \
         "d4|{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"repo:$G//sub/file.txt\"]|a touches: path takes its checkout's launcher over its project's launch" \
         "d10|{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"repo:$G//sub/file.txt\"]|a body path takes its checkout's launcher over a project launch in the vault" \
         "d11|{\"alias\":\"cc-vault\",\"folder\":\"$V/Work/X\"}|[\"vault:Work/X\"]|a body naming only a ledger keeps its project's launch" \
         "d12|{\"alias\":\"claude\",\"folder\":\"$M\"}|[\"repo:$M//b/file.txt\"]|a launcher in a sibling folder of the file is not taken: claude from the toplevel" \
         "d13|{\"alias\":\"cc-ma\",\"folder\":\"$M/a\"}|[\"repo:$M//a/file.txt\"]|a launcher whose folder holds the file is taken"; do
  IFS='|' read -r m wl wsf lab <<EOF
$r
EOF
  HOME="$TMP" p14row "$m" "$wl" "$wsf" "$lab"
done
plan --tasks d2,d4
has "$(j 'd["warns"]')" "WARN: d4: $DW the checkout $G: it launches with \`cc-g\` from $G, not its project's launch cc-a-web; give it a ## Launch to launch it elsewhere" "P14: … the touches: row with a WARN naming the launch it took"
hasnt "$(j 'd["warns"]')" "WARN: d2: $DW" "P14: … and the row whose body is unread with none"
# Two checkouts: left out with its line (p67-1); a code path it cannot place while it would open in the vault: refused,
# never given the vault.
BODY="Edit \`$G/sub/file.txt\` and \`$H/x.py\`." mkt d5
plan --tasks d5
ok "$rc|$(j "$left")" '0|["d5"]' "P14: a body naming files in two checkouts is left out"
has "$(why d5)" "d5: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3)" "P14: … naming both"
has "$(why d5)" "$G by its body path $G/sub/file.txt (declare \`surfaces:\` without it); $H by its body path $H/x.py (declare \`surfaces:\` without it)" "P14: … each by its body path, with its fix"
BODY="Repair the rows of \`_shared/knowledge/METHOD.md\`." mkt d6
plan --tasks d6
ok "$rc|$out" "3|" "P14: a body naming a code path in no checkout it can place, with a vault launch, exits 3"
has "$err" "REFUSE: d6: it has no ## Launch and names \`_shared/knowledge/METHOD.md\` in no checkout it can place, so its Leg would open in the vault ($V), where it cannot commit them (ADR 0074 d3)" "P14: … naming the path and the vault"
# Controls: a vault-only body, a body of host names, versions and ledgers, a task's own launch: and a ## Launch keep
# today's reading.
BODY="Update \`Work/Projects/Area/WebProj.md\` and \`$V/Work/X/n.md\`." mkt d7
plan --tasks d7
ok "$rc|$(mem d7 launch)" "0|{\"alias\":\"claude\",\"folder\":\"$V\"}" "P14: control: a body naming only vault paths keeps its vault launch"
BODY="Pin \`v1.2/3.x\`, cite \`example.com/docs/page.html\` and log to \`docs/reviews/r1.md\`." mkt d7v
plan --tasks d7v
ok "$rc|$(mem d7v launch)" "0|{\"alias\":\"claude\",\"folder\":\"$V\"}" "P14: control: a version, a host name and a ledger path are no code path"
BODY="Fix \`$H/x.py\`." mkt d8 'launch: cc-g'
BODY="Fix \`$H/x.py\`." LAUNCH="- **Repo:** \`$G\`" mkt d9
plan --tasks d8,d9
ok "$rc|$(mem d8 launch)|$(mem d8 surfaces)|$(mem d9 launch)|$(mem d9 surfaces)" \
   "0|{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"vault:Work/Tasks/d8.md\"]|{\"alias\":\"claude\",\"folder\":\"$G\"}|[\"vault:Work/Tasks/d9.md\"]" \
   "P14: control: a task with its own launch: or a ## Launch never reads its body"
LFX=""

# ── P15: a row works the one checkout it names (p67-1) ───────────────────────────────────────────────────
# The 4 Dec estate pass wrote chains whose rows work a checkout the chain has no Chain copy of, and Leg 1 set 14 aside.
# A member that names its checkout itself no longer reaches its first project's Local:; an aliased row whose where-label
# names one checkout other than its launch's is routed there; a row naming two is left out with its line, the rest of
# the chain written, and needs-you lists it with the cut.
scen p15
RW="its ## Launch names the checkout"
# 1. The p66-4 shape: alias-less, its project's Local: a thread-skill checkout, its ## Launch naming $G.
PBODY="Local: \`$TS\`" mkp TSP
LAUNCH="- **Launch:** \`claude\` from \`$G\`
- **Repo:** \`$G\`
- **MCP:** none required
- **Read first:** \`$TS/x.sh\`, read only" mkt a1 'projects: ["[[TSP]]"]' 'launch: claude'
plan --tasks a1
ok "$rc|$(j "$chains")|$(mem a1 launch)|$(mem a1 works)|$(j 'd["sessionLane"]')" "0|[[\"a1\"]]|{\"alias\":\"claude\",\"folder\":\"$G\"}|[\"$G\"]|[]" \
   "P15: a p66-4-shaped member plans on the one checkout its ## Launch names, its project's Local: no reach"
LAUNCH="- **Repo:** \`$G\`" mkt a2 'projects: ["[[TSP]]"]' 'launch: cc-g' 'touches: [sub/file.txt]'
plan --tasks a2
ok "$rc|$(mem a2 surfaces)|$(mem a2 works)" "0|[\"repo:$G//sub/file.txt\"]|[\"$G\"]" "P15: … so a placed member's relative touches: key to its one checkout (p36-22)"
PBODY="Local: \`$H\`" mkp HL 'launch: cc-g'
mkt a3 'projects: ["[[HL]]"]'
plan --tasks a3
ok "$(mem a3 works)" "[\"$G\",\"$H\"]" "P15: control: a member that places itself nowhere still reaches its project's Local:"
LAUNCH="- **Repo:** \`$G\`
\`\`\`bash
claude --add-dir $H
\`\`\`" mkt x1
plan --tasks x1
ok "$rc|$(mem x1 launch)|$(mem x1 works)" "0|{\"alias\":\"claude\",\"folder\":\"$G\"}|[\"$G\",\"$H\"]" "P15: an alias-less row opens from the one checkout it names, whatever else it reaches"
# 2. The route: an aliased row whose where-label names one checkout other than its launch's opens there.
LAUNCH="- **Repo:** \`$G\`" mkt r1 'launch: cc-a-seo'
LAUNCH="- **Repo:** \`$H\`" mkt r2 'launch: cc-a-seo'
LAUNCH="- **Repo:** \`$G\`" mkt r3 'launch: cc-ts'
LAUNCH="- **Launch:** \`cc-a-seo\` from \`$W/aw/launchers/seo\`
- **Repo:** \`$G\`" mkt r4 'launch: cc-a-seo'
LAUNCH="- **Repo:** \`$G/sub/\`" mkt r5 'launch: cc-a-seo'
LAUNCH="- **Workspace:** \`$W/aw\`
- **Repo:** \`$G\`" mkt r6 'launch: cc-a-seo'
SEO="$W/aw/launchers/seo"
while IFS='|' read -r t al fo c oa of lab; do
  plan --tasks "$t"
  ok "$rc|$(mem "$t" launch)|$(mem "$t" works)|$(j '[c["checkouts"] for c in d["chains"]]')|$(j 'd["sessionLane"]')|$(j "$left")" \
     "0|{\"alias\":\"$al\",\"folder\":\"$fo\"}|[\"$c\"]|[[\"$c\"]]|[]|[]" "P15: $lab"
  has "$(j 'd["warns"]')" "WARN: $t: $RW $c as where it works, not its launch $oa's ($of): it launches with \`$al\` from $fo and works that checkout's Chain copy (ADR 0067 d4, ADR 0074 d3)" "P15: … $t with the route WARN"
done <<EOF
r1|cc-g|$G|$G|cc-a-seo|$SEO|a cc-a-seo row whose **Repo:** is \$G is routed to cc-g
r2|claude|$H|$H|cc-a-seo|$SEO|… one whose **Repo:** checkout has no launcher opens claude from it
r3|cc-g|$G|$G|cc-ts|$TS|… a cc-ts row routed to \$G is chained, never laned
r4|cc-g|$G|$G|cc-a-seo|$SEO|… a **Launch:** item naming its alias names no checkout, and its path restating the launch leaves works
r5|cc-g|$G|$G|cc-a-seo|$SEO|… a label at depth takes the toplevel's launcher before a deeper one
r6|cc-g|$G|$G|cc-a-seo|$SEO|… a label restating its launch folder (one holding it) decides no route and leaves works
EOF
LAUNCH="- **Repo:** \`$G\`" mkt r0 'launch: cc-g'
plan --tasks r0
hasnt "$(j 'd["warns"]')" "$RW" "P15: control: a label in its own launch's checkout routes nothing"
# A **Launch:** item naming an alias states that launch: its paths are reach only (the audio-intake shape, its --add-dir
# in prose), so with a label restating the launch folder nothing routes, and it keeps base's works.
LAUNCH="- **Launch:** \`cc-g\` — repo as cwd, \`$W\` on \`--add-dir\`
- **Engine:** \`$G/\`" mkt r7 'launch: cc-g'
plan --tasks r7
ok "$rc|$(mem r7 launch)|$(mem r7 works)" "0|{\"alias\":\"cc-g\",\"folder\":\"$G\"}|[\"$G\",\"$W\"]" "P15: a **Launch:** item naming its alias gives no label: its --add-dir in prose routes nothing"
hasnt "$(j 'd["warns"]')" "$RW" "P15: … with no route WARN"
# A label in the launch folder's checkout that does not restate the launch folder counts, so it stops the route.
LAUNCH="- **Repo:** \`$G\`
- **Workspace:** \`$W/aw/docs\`" mkt r8 'launch: cc-a-seo'
plan --tasks r8
ok "$rc|$(j "$left")" '0|["r8"]' "P15: a label in its launch's checkout that is not its launch folder stops the route: it names two"
has "$(why r8)" "$W by its ## Launch path $W/aw/docs (move it under a **Read...** item)" "P15: … its line naming that label"
# A route never drops a seat's servers: a row whose ## Launch requires an MCP namespace keeps its launch.
LAUNCH="- **Repo:** \`$G\`
- **MCP:** required \`mcp__x__*\`" mkt r9 'launch: cc-a-seo'
plan --tasks r9
ok "$rc|$(mem r9 launch)|$(mem r9 works)" "0|{\"alias\":\"cc-a-seo\",\"folder\":\"$SEO\"}|[\"$G\",\"$W\"]" "P15: a row requiring an MCP namespace is never routed: it keeps its launch"
has "$(j 'd["warns"]')" "WARN: r9: $RW $G as where it works, not its launch cc-a-seo's ($SEO), but it requires mcp__x__*, which a route could leave behind: it keeps \`cc-a-seo\`, unrouted (ADR 0067 d4); give it a \`launch:\` whose folder is in $G and that carries them" "P15: … with a WARN naming its namespaces"
# A toplevel span in the launch folder's checkout is never restated (a/b: the span order changes nothing): beside a
# label naming another checkout it names two, and in a thread-skill checkout it is ruling (c)'s source.
while IFS='|' read -r t al l s lab; do
  LAUNCH="- **Repo:** \`$l\`; \`$s\` too" mkt "$t" "launch: $al"
  plan --tasks "$t"
  case "$t" in
    t*) ok "$rc|$(j "$left")|$(j "$chains")" "0|[\"$t\"]|[]" "P15: $lab is left out, naming two" ;;
    *)  ok "$rc|$(j '[s["slug"] for s in d["sessionLane"]]')" "0|[\"$t\"]" "P15: $lab goes to the session lane" ;;
  esac
done <<EOF
t1|cc-w|$G|$W|a cc-w row whose label is \$G and whose span is its own \$W
t2|cc-w|$W|$G|… and one whose label is \$W and whose span is \$G
u1|cc-ts|$G|$TS|a cc-ts row whose label is \$G and whose span is its own \$TS
u2|cc-ts|$TS|$G|… and one whose label is \$TS and whose span is \$G
EOF
# 3. Two checkouts: the row and its dependant are left out with their lines, the rest of the project chained.
mkp SP
LAUNCH="- **Repo:** \`$G\`
- **Files:** \`$H/x.py\`
- **MCP:** required \`mcp__x__*\`" mkt s1 'projects: ["[[SP]]"]' 'launch: cc-a-seo'
mkt s2 'projects: ["[[SP]]"]' 'surfaces: ["ext:s2"]'
mkt s3 'projects: ["[[SP]]"]' 'surfaces: ["ext:s3"]' 'depends-on: ["[[s1]]"]'
# An --unsigned and a --signed-out naming it change nothing: it is cut before any gate or sign-in is asked.
plan --tasks s1,s2,s3 --unsigned 's1=credential: x' --signed-out 'mcp__x__*@cc-a-seo'
ok "$rc|$(j "$chains")|$(j "$left")|$(j '[x.get("unsigned") for x in d["leftOut"]]')" '0|[["s2"]]|["s1","s3"]|[null,null]' \
   "P15: a row naming two checkouts is left out with its dependant, no unsigned field even when --unsigned names it, the rest chained, exit 0"
has "$(j 'd["warns"]')" "WARN: --unsigned s1=credential: x: s1 names two checkouts and is left out to be cut first, never held for a gate (p67-1)" "P15: … the --unsigned with a WARN"
hasnt "$(j 'd["warns"]')" "it leaves out no chain member" "P15: … and a --signed-out key it matches still leaves one out"
L1=$(why s1); L3=$(why s3)
hasnt "$L1" "unsigned gate" "P15: … its line holds no gate"
hasnt "$L1" "sign in" "P15: … and no sign-in"
has "$L1" "s1: it names the checkouts $G, $H, and a row works only the one checkout it launches from (ADR 0074 d3): cut it one task per checkout at the next reshuffle, chained by \`depends-on:\`, then /thread:orient --steer" "P15: … its line names both checkouts and the cut"
has "$L1" "$H by its ## Launch path $H/x.py (move it under a **Read...** item)" "P15: … and what names each, with the fix that clears it"
ok "$L3" "s3: depends on [[s1]], left out: cut [[s1]] one task per checkout at the next reshuffle, then /thread:orient --steer" "P15: … its dependant's line names the row to cut"
printf '\n## Left out at schedule\n\n- 2026-12-16 %s\n' "$L1" >> "$T/s1.md"
printf '\n## Left out at schedule\n\n- 2026-12-16 %s\n' "$L3" >> "$T/s3.md"
HOME="$S" python3 "$UR" needs-you --tasks-dir "$T" --now 2026-12-16T09:00:00Z > "$S.ny" 2> "$S.nyerr"
nyi() { python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); i=next((i for i in d["items"] if i["task"]==sys.argv[2]), {}); print("|".join(str(i.get(k)) for k in sys.argv[3:]))' "$S.ny" "$@"; }
ok "$(nyi s1 kind source owner act why)" "hands-on|left-out|system|cut it one task per checkout at the next reshuffle (/thread:orient), then /thread:orient --steer|S1 was left out of its chain: it names more than one checkout and waits to be cut into one task per checkout." \
   "P15: needs-you lists the row as the system's, its act the cut at the next reshuffle"
ok "$(nyi s3 kind owner act why)" "hands-on|system|cut [[s1]] one task per checkout at the next reshuffle (/thread:orient), then /thread:orient --steer|S3 was left out of its chain: s1 comes first and waits to be cut into one task per checkout." \
   "P15: … and its dependant with the row to cut"
hasnt "$(nyi s1 act)$(nyi s3 act)" "sign in" "P15: … neither act a sign-in"
sw=$(python3 - "$root/skills/_shared/scripts/gated_inputs.py" "$L1" "$L3" <<'PY'
import importlib.util, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("gi", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(sum(len(v) for t in sys.argv[2:] for v in m.sweep(t).values()))
PY
)
ok "$sw" 0 "P15: … and neither line holds a spend, credential or irreversible hit for the gate sweep"
# 4. The remedy the line names clears it: a checkout it only reads moves under **Read...**, or out of what it predicts.
LAUNCH="- **Repo:** \`$G\`
- **Workspace:** \`$H\`" mkt s4
plan --tasks s4
ok "$rc|$(j "$left")" '0|["s4"]' "P15: an alias-less row whose labels name two checkouts is left out"
has "$(why s4)" "$H by its ## Launch path $H (move it under a **Read...** item)" "P15: … its line naming the label and its fix"
LAUNCH="- **Repo:** \`$G\`
- **Read first:** \`$H\`" mkt s4
plan --tasks s4
ok "$rc|$(j "$chains")|$(mem s4 launch)|$(mem s4 works)" "0|[[\"s4\"]]|{\"alias\":\"claude\",\"folder\":\"$G\"}|[\"$G\"]" "P15: … moved under **Read...**, it is chained on the one checkout"
LAUNCH="- **Repo:** \`$G\`" mkt s5 'launch: cc-g' "touches: [\"$H/x.py\"]"
plan --tasks s5
ok "$rc|$(j "$left")" '0|["s5"]' "P15: an aliased row whose touches: name another checkout is left out"
has "$(why s5)" "$H by its touches: $H/x.py (declare \`surfaces:\` without it)" "P15: … its line naming the touches: item and its fix"
LAUNCH="- **Repo:** \`$G\`" mkt s5 'launch: cc-g' "touches: [\"$H/x.py\"]" "surfaces: [\"repo:$G//sub/file.txt\"]"
plan --tasks s5
ok "$rc|$(j "$chains")" '0|[["s5"]]' "P15: … with surfaces: declared without it, it is chained"

# ── P16: a hands-on step holds its row (p67-2, ADR 0034's 2026-12-16 amendment) ──────────────────────────
# The brief's fixture: h1, h2 and h3 of one project, h3 not depending on h2. The step is the session's S2.5 reading
# (`--hands-on`), then the row's own `## Left out at schedule` line, until a `## Hands-on steps done` bullet names it.
scen p16
mkp PH
HS='create the crowd-service account and add your card'
SF='; say when it is done, and it is scheduled again with what waits on it'
HL="h2: hands-on step: $HS$SF"
# mkh <slug> <left-out lines> <done lines> [frontmatter...] — a member of PH with those sections ('' none)
mkh() {
  local s="$1" lo="$2" dn="$3"; shift 3
  mkt "$s" 'projects: ["[[PH]]"]' "surfaces: [\"ext:$s\"]" "$@"
  [ -z "$lo" ] || printf '\n## Left out at schedule\n\n%s\n' "$lo" >> "$T/$s.md"
  [ -z "$dn" ] || printf '\n## Hands-on steps done\n\n%s\n' "$dn" >> "$T/$s.md"
}
hon() { j "[x.get(\"handsOn\") for x in d[\"leftOut\"] if x[\"slug\"] == \"$1\"][0]"; }   # hon <slug>: its leftOut row's handsOn
mkh h1 '' ''; mkh h2 '' ''; mkh h3 '' ''
plan --tasks h1,h2,h3
BARE=$out
mkh h2 '' "- plug in the headset (done 2026-11-20, his word)"
plan --tasks h1,h2,h3
ok "$rc|$out" "0|$BARE" "P16: with no flag and no step record the plan is today's, byte for byte (a done bullet alone holds nothing)"
mkh h2 '' ''
plan --tasks h1,h2,h3 --hands-on "h2=$HS"
ok "$rc|$(j "$chains")|$(j "$left")|$(why h2)|$(hon h2)" "0|[[\"h1\",\"h3\"]]|[\"h2\"]|$HL|[{\"from\":\"flag\",\"step\":\"$HS\"}]" \
   "P16: --hands-on leaves the row out with its step line; the rest of its project stays chained"
mkh h2 "- 2026-11-20 $HL" ''
plan --tasks h1,h2,h3
ok "$rc|$(j "$chains")|$(why h2)|$(hon h2)" "0|[[\"h1\",\"h3\"]]|$HL|[{\"from\":\"left-out\",\"step\":\"$HS\"}]" \
   "P16: … its line written, a run with no flag holds it again from the record"
mkh h2 "- 2026-11-20 $HL" "- $HS. (done 2026-11-21, his word)"
plan --tasks h1,h2,h3
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["h1","h2","h3"]]|[]' "P16: a done bullet naming the step chains it"
plan --tasks h1,h2,h3 --hands-on "h2=$HS"
ok "$rc|$(j "$chains")" '0|[["h1","h2","h3"]]' "P16: … and the same flag after his Done is dropped"
has "$(j 'd["warns"]')" "WARN: --hands-on h2=$HS: h2's step is marked done under ## Hands-on steps done, so it is not held" \
   "P16: … with its WARN"
plan --tasks h1,h2,h3 --hands-on 'h2=plug in the headset'
ok "$rc|$(j "$left")|$(hon h2)" '0|["h2"]|[{"from":"flag","step":"plug in the headset"}]' \
   "P16: a new step on an old bullet holds the row again"
hasnt "$(j 'd["warns"]')" "marked done" "P16: … with no WARN"
# A dependant leaves with the step remedy, no kind word; after the bullet both chain.
mkh h2 '' ''
mkh h4 '' '' 'depends-on: ["[[h2]]"]'
plan --tasks h2,h4 --hands-on "h2=$HS"
ok "$rc|$(j "$left")|$(why h4)|$(hon h4)" "0|[\"h2\",\"h4\"]|h4: depends on [[h2]], left out: do [[h2]]'s hands-on step, then /thread:orient --steer|null" \
   "P16: a dependant leaves with the row, its remedy the step, no handsOn field"
mkh h2 "- 2026-11-20 $HL" "- $HS (done 2026-11-21, his word)"
mkh h4 "- 2026-11-20 h4: depends on [[h2]], left out: do [[h2]]'s hands-on step, then /thread:orient --steer" '' 'depends-on: ["[[h2]]"]'
plan --tasks h2,h4
ok "$rc|$(j "$chains")|$(j "$left")" '0|[["h2","h4"]]|[]' "P16: … after the bullet, both chain"
# A gate, a step and a sign-in on one row: one line, in that order; its dependant names all three remedies.
LAUNCH="$NEED" mkh hs '' '' 'launch: cc-a-seo'
mkh hd '' '' 'launch: cc-a-seo' 'depends-on: ["[[hs]]"]'
plan --tasks hs,hd --unsigned "hs=$GT" --hands-on 'hs=plug in the headset' --signed-out 'mcp__nowhere__*@cc-a-seo'
ok "$rc|$(why hs)" "0|hs: unsigned gate: $GT$(FR hs); also hands-on step: plug in the headset; also needs mcp__nowhere__*, which did not read signed in from its launch cc-a-seo from $W/aw/launchers/seo: sign in to nowhere, then /thread:orient --steer" \
   "P16: a gate, a step and a sign-in give one line, the gate first and the sign-in last"
ok "$(why hd)" "hd: depends on [[hs]], left out: approve [[hs]]'s unsigned gate (/thread:schedule --tasks hs asks) and do [[hs]]'s hands-on step and sign in to nowhere, then /thread:orient --steer" \
   "P16: … its dependant's remedy names all three"
# Exit 2, and the lane WARN.
h2u() {  # h2u <label> <plan args...>
  local label="$1"; shift
  python3 "$SC" plan --vault "$V" --launch-folders "$LF" "$@" > "$S.out" 2> "$S.err"; rc=$?
  ok "$rc|$(cat "$S.out")|$(wc -l < "$S.err" | tr -d ' ')" "2||1" "P16: $label exits 2, no stdout, one stderr line"
}
h2u "a --hands-on with no =" --tasks h2 --hands-on h2
h2u "a --hands-on with no step" --tasks h2 --hands-on 'h2=  '
h2u "a step holding |" --tasks h2 --hands-on 'h2=a | b'
h2u "a step holding ;" --tasks h2 --hands-on 'h2=a; b'
has "$(cat "$S.err")" "a step holds no \`|\` and no \`;\`" "P16: … saying why"
h2u "a --hands-on for a member outside --tasks" --tasks h1 --hands-on "h2=$HS"
has "$(cat "$S.err")" "serial-chains: --hands-on h2=$HS: h2 is not one of --tasks" "P16: … in --unsigned's words"
mkh hl '' '' 'launch: cc-ts'
plan --tasks hl,h1 --hands-on 'hl=plug in the headset'
ok "$rc|$(j "$lane")|$(j "$left")" '0|["hl"]|[]' "P16: a --hands-on session-lane member is never left out"
has "$(j 'd["warns"]')" "WARN: --hands-on hl=plug in the headset: hl is a session-lane member, never left out" "P16: … and WARNs"

# ── P6: exit 2────────────────────────────────────────────────────────────────────────────────────────
scen p6
mkt a 'surfaces: ["ext:a"]'
usage() {  # usage <label> <python3 args...>
  local label="$1"; shift
  python3 "$@" > "$S.out" 2> "$S.err"; rc=$?
  ok "$rc|$(cat "$S.out")|$(wc -l < "$S.err" | tr -d ' ')" "2||1" "P6: $label exits 2, no stdout, one stderr line"
  has "$(cat "$S.err")" "serial-chains:" "P6: $label names the script"
}
usage "no --tasks" "$SC" plan --vault "$V" --launch-folders "$LF"
usage "a missing note" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a,nope
usage "a --surface with no =" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --surface a
usage "a --surface of an unknown kind" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --surface a=bogus:x
usage "a relative repo: --surface" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --surface a=repo:rel
usage "a --surface for a non-member" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --surface zz=ext:x
usage "a --dep with no =" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --dep a
usage "a --signed-out with no @" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --signed-out 'mcp__x__*'
usage "a --signed-out with no alias" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --signed-out 'mcp__x__*@'
usage "a --signed-out with no namespace" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --signed-out '@cc-a-seo'
usage "an alias-less --signed-out with no folder" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --signed-out 'mcp__x__*@claude'
has "$(cat "$S.err")" "<namespace>@claude:<folder>" "P6: … naming the folder form"
usage "a cx-* --signed-out" "$SC" plan --vault "$V" --launch-folders "$LF" --tasks a --signed-out 'mcp__x__*@cx-a-seo'
has "$(cat "$S.err")" "cx-*" "P6: … naming cx-*"
mkdir -p "$S/alone/skills/_shared/scripts"; cp "$SC" "$S/alone/skills/_shared/scripts/"
usage "reconcile-rollout.py unloadable" "$S/alone/skills/_shared/scripts/serial-chains.py" plan --vault "$V" --launch-folders "$LF" --tasks a
has "$(cat "$S.err")" "serial-chains: cannot load" "P6: … says so"
mkdir -p "$S/bare/skills/_shared/scripts" "$S/bare/skills/execute/scripts"
cp "$SC" "$S/bare/skills/_shared/scripts/"; cp "$RR" "$S/bare/skills/execute/scripts/"
usage "plugin.json unreadable" "$S/bare/skills/_shared/scripts/serial-chains.py" plan --vault "$V" --launch-folders "$LF" --tasks a
has "$(cat "$S.err")" "plugin.json" "P6: … names plugin.json"
has "$(cat "$S.err")" "ruling (c) cannot be checked" "P6: … and fails closed"

echo
if [ "$fail" -eq 0 ]; then echo "serial-chains: ALL PASS"; else echo "serial-chains: FAILED"; fi
exit "$fail"
