#!/usr/bin/env bash
# p64-8 (ADR 0088 d1 to d4): tests/lib/fast-tier.py's Mac reach, `select --mac` (M1-M8: a hub's SMOKE list, the walkers
# only on adds, the budget's direct tier and its hubs, no weights, FULL, today's header without --mac), its `cost`,
# `hubs` and `replay` commands on throwaway repos, and R7m on the real tree: each hub alone selects exactly the closure
# of its SMOKE line. tests/fast-tier.test.sh holds the rest of the selector (its check (l) controls included) and
# run.sh's modes (F28's flag and `== selection:` line, G8's Verifier:). Each throwaway repo has a local bare origin and a
# copy of the selector; no network, nothing written outside temp. Fixture basenames all start with zz, which no tracked
# file uses. bash 3.2-compatible (macOS).
set -uo pipefail
export PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
root=$(pwd -P)
SEL="$root/tests/lib/fast-tier.py"
TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home"; mkdir -p "$HOME"
export GIT_CONFIG_GLOBAL="$TMP/gitconfig"
unset $(git rev-parse --local-env-vars)
git config --global user.name "fast-tier-tests"; git config --global user.email "fast-tier-tests@example.invalid"
git config --global init.defaultBranch main
tab=$'\t'

# mkrepo <dir>: an empty repo whose origin is a local bare repo, holding a copy of the selector.
mkrepo() {
  rm -rf "$1" "$1.git"; mkdir -p "$1/tests/lib"
  git init -q --bare "$1.git"; git -C "$1" init -q; git -C "$1" remote add origin "$1.git"
  cp "$SEL" "$1/tests/lib/fast-tier.py"
}
# holds <text> <sub> <yes> <no>: <yes> when <text> holds <sub>, else <no> (a function: bash 3.2 misparses a case in $(...)).
holds() { case "$1" in *"$2"*) printf '%s' "$3" ;; *) printf '%s' "$4" ;; esac; }
# put <dir> <path> <text>: one file, its parents made.
put() { mkdir -p "$(dirname "$1/$2")"; printf '%s\n' "$3" > "$1/$2"; }
# map <dir> <line>...: the repo's tests/fast-tier.map.
map() { local d="$1"; shift; printf '%s\n' "$@" > "$d/tests/fast-tier.map"; }
# sel <dir> <arg>...: the select output on one line, tabs as |, lines joined by a space. It stages the fixture first, so
# its files are tracked, as carriers must be (an index read only; `git diff <merge base>` reads the working tree).
sel() { local d="$1"; shift; git -C "$d" add -A >/dev/null 2>&1; python3 "$d/tests/lib/fast-tier.py" select "$@" 2>&1 | tr '\t\n' '| ' | sed 's/ $//'; }
# selr <dir> <arg>...: the same with no staging, stdout only; stderr goes to $TMP/selr.err.
selr() { local d="$1"; shift; python3 "$d/tests/lib/fast-tier.py" select "$@" 2>"$TMP/selr.err" | tr '\t\n' '| ' | sed 's/ $//'; }
# push <dir> <msg>: commit everything and push it to origin's main, which origin/HEAD then names.
push() {
  git -C "$1" add -A && git -C "$1" commit -qm "$2" && git -C "$1" push -q origin HEAD:main 2>/dev/null &&
    git -C "$1" remote set-head origin main >/dev/null 2>&1
}

echo "== the Mac reach"
# M1-M8 on tests/fast-tier.test.sh S14's hub shape, grown: hub A (zzhuba) with a SMOKE list and a runner of it
# (zzruna), hub B (zzhubb) whose text names the leaf L (zzleafm), a plain carrier of L (zzcarm), a walker, a SLOW suite
# on A's HUB line, a READERS name and the fixture's own weights. Cost = 55 + 0.274 x shell s + 0.086 x node s, rounded.
D="$TMP/m"; mkrepo "$D"
put "$D" skills/x/scripts/zzhuba.py 'A = 1'
put "$D" skills/x/scripts/zzhubb.py 'LEAF = "zzleafm.py"'
put "$D" skills/x/scripts/zzleafm.py 'L = 1'
put "$D" skills/x/scripts/zzcarm.py 'C = "zzleafm.py"'
put "$D" skills/x/scripts/zzfullm.py 'F = 1'
put "$D" skills/x/ZZRD.md 'r'
put "$D" tests/zzsmokea.test.sh 'python3 skills/x/scripts/zzhuba.py'
put "$D" tests/zzruna.test.sh 'bash tests/zzsmokea.test.sh'
put "$D" tests/zzwidea.test.sh 'python3 skills/x/scripts/zzhuba.py wide'
put "$D" tests/zzslowm.test.sh 'python3 skills/x/scripts/zzhuba.py slow'
put "$D" tests/zzsmokeb.test.sh 'python3 skills/x/scripts/zzhubb.py'
put "$D" tests/zzwideb.test.sh 'python3 skills/x/scripts/zzhubb.py wide'
put "$D" tests/zzleafm.test.sh 'python3 skills/x/scripts/zzleafm.py'
put "$D" tests/zzcarm.test.sh 'python3 skills/x/scripts/zzcarm.py'
put "$D" tests/zzrd.test.sh 'cat skills/x/ZZRD.md'
put "$D" tests/zzw.test.mjs '// a walker'
printf '%s\t%s\n' 100 tests/zzsmokea.test.sh 60 tests/zzruna.test.sh 1000 tests/zzwidea.test.sh 2000 tests/zzslowm.test.sh \
  200 tests/zzsmokeb.test.sh 1000 tests/zzwideb.test.sh 100 tests/zzleafm.test.sh 100 tests/zzcarm.test.sh 100 tests/zzrd.test.sh \
  500 tests/zzw.test.mjs 40 tests/zznewm.test.sh > "$D/tests/shard-weights.tsv"
map "$D" '** ALSO tests/zzw.test.mjs' 'FOREIGN ZZRD.md' 'READERS ZZRD.md' 'SLOW tests/zzslowm.test.sh' \
  'skills/x/scripts/zzhuba.py HUB tests/zzsmokea.test.sh tests/zzwidea.test.sh tests/zzslowm.test.sh' \
  'skills/x/scripts/zzhuba.py SMOKE tests/zzsmokea.test.sh' \
  'skills/x/scripts/zzhubb.py HUB tests/zzsmokeb.test.sh tests/zzwideb.test.sh' 'skills/x/scripts/zzhubb.py SMOKE tests/zzsmokeb.test.sh' \
  'skills/x/scripts/zzfullm.py FULL' 'skills/x/ZZRD.md tests/zzrd.test.sh' 'skills/**' 'tests/*.test.*'
A=skills/x/scripts/zzhuba.py; B=skills/x/scripts/zzhubb.py; L=skills/x/scripts/zzleafm.py
ok "$(sel "$D" --mac --paths $A)" "FAST|-|-|1|mac|99|$A tests/zzruna.test.sh tests/zzsmokea.test.sh" \
  "M1: a hub under --mac selects its SMOKE closure (its runner too), never its HUB list or the walkers, and names itself"
ok "$(sel "$D" --mac --paths $L)" "FAST|-|-|1|mac|165|$B tests/zzcarm.test.sh tests/zzleafm.test.sh tests/zzsmokeb.test.sh" \
  "M2: a leaf a second hub names adds that hub's SMOKE list, not its HUB list, and the header names that hub"
ok "$(sel "$D" --mac --adds --paths $L)" "FAST|-|-|1|mac|208|$B tests/zzcarm.test.sh tests/zzleafm.test.sh tests/zzsmokeb.test.sh tests/zzw.test.mjs" \
  "M3: --adds brings the walkers back"
m5=$(sel "$D" --mac --budget 10 --paths $A $L)
m5w=$(sel "$D" --mac --budget 100000 --paths $A $L)
ok "$m5" "FAST|-|-|2|direct|126|$A tests/zzleafm.test.sh tests/zzruna.test.sh tests/zzsmokea.test.sh" \
  "M5: over the budget the direct tier keeps A's SMOKE closure and L's own namer, drops B's SMOKE and L's carrier's suite, and names only A"
ok "$m5w" "FAST|-|-|2|mac|208|$A,$B tests/zzcarm.test.sh tests/zzleafm.test.sh tests/zzruna.test.sh tests/zzsmokea.test.sh tests/zzsmokeb.test.sh" \
  "M5: … while an unbounded budget runs the Mac set and names both hubs"
sub=y; for e in ${m5#* }; do case " ${m5w#* } " in *" $e "*) ;; *) sub="$e" ;; esac; done
ok "$sub|$(( $(wc -w <<< "$m5") < $(wc -w <<< "$m5w") ))" "y|1" "M5h: the direct set is a strict subset of the Mac set"
ok "$(holds "$m5" zzw.test.mjs walker none)" none "M5c: a content-only diff over the budget runs no walker"
ok "$(sel "$D" --mac --adds --budget 10 --paths $A $L)" "FAST|-|-|2|direct|169|$A tests/zzleafm.test.sh tests/zzruna.test.sh tests/zzsmokea.test.sh tests/zzw.test.mjs" \
  "M5a: … and with --adds the direct tier keeps every walker"
m5r=$(sel "$D" --mac --adds --budget 10 --paths skills/x/ZZRD.md $L)
ok "$m5r" "FAST|-|-|2|direct|153|- tests/zzleafm.test.sh tests/zzrd.test.sh tests/zzw.test.mjs" \
  "M5r: a READERS path plus L over the budget: its readers line, L's own namer and the walkers, no hub"
sub=y; m5rw=$(sel "$D" --mac --adds --budget 100000 --paths skills/x/ZZRD.md $L)
for e in ${m5r#* }; do case " ${m5rw#* } " in *" $e "*) ;; *) sub="$e" ;; esac; done
ok "$sub" y "M5r: … a subset of the Mac set"
ok "$(sel "$D" --mac --skip-slow --paths tests/zzslowm.test.sh)" "FAST|-|-|1|direct|603|- tests/zzslowm.test.sh" \
  "M5: a SLOW suite the diff edits is costed, and the direct tier keeps it over the budget (it never drops a named test)"
mv "$D/tests/shard-weights.tsv" "$D/tests/shard-weights.off"
ok "$(sel "$D" --mac --budget 10 --paths $A $L | cut -d' ' -f1)" "FAST|-|-|2|mac|-|$A,$B" "M6: no weights file: predicted -, and never the direct tier"
mv "$D/tests/shard-weights.off" "$D/tests/shard-weights.tsv"
ok "$(sel "$D" --mac --paths skills/x/scripts/zzfullm.py)" "FULL|skills/x/scripts/zzfullm.py: marked FULL" "M7: FULL stays FULL under --mac"
ok "$(sel "$D" --paths $A)" "FAST|-|-|1 tests/zzruna.test.sh tests/zzslowm.test.sh tests/zzsmokea.test.sh tests/zzw.test.mjs tests/zzwidea.test.sh" \
  "M8: without --mac the header and the reach are today's: A's HUB list and the walkers"
ok "$(holds "$(sel "$D" --adds --paths $A)" "fast-tier: --adds, --skip-slow and --budget go with --mac" usage x)" usage \
  "M8: … and --adds without --mac is a usage error"
# cost: a weighted pair, a test costed by its size (zzc2 holds 50 bytes; zzc1's 9 bytes at 18 s give 2 s per byte, and
# zzgone's row has no file, so it gives no rate), and no weights file.
C="$TMP/mcost"; mkrepo "$C"
put "$C" tests/zzc1.test.sh 'echo zza'
put "$C" tests/zzc2.test.sh "echo $(printf 'z%.0s' $(seq 44))"
put "$C" tests/zzn.test.mjs '// n'
printf '%s\t%s\n' 18 tests/zzc1.test.sh 1 tests/zzgone.test.sh 100 tests/zzn.test.mjs > "$C/tests/shard-weights.tsv"
cost() { printf '%s\n' "$@" | python3 "$C/tests/lib/fast-tier.py" cost; }
ok "$(cost tests/zzc1.test.sh tests/zzn.test.mjs)|$(cost tests/zzc2.test.sh)" "69|82" \
  "cost: a weighted shell suite and node file, then an unweighted suite by its size at its kind's median rate"
rm "$C/tests/shard-weights.tsv"
ok "$(cost tests/zzc1.test.sh)" "-" "cost: … and no weights file is -"
ok "$(python3 "$D/tests/lib/fast-tier.py" hubs)" \
  "{\"hubs\": {\"$A\": {\"hub\": [\"tests/zzslowm.test.sh\", \"tests/zzsmokea.test.sh\", \"tests/zzwidea.test.sh\"], \"smoke\": [\"tests/zzsmokea.test.sh\"]}, \"$B\": {\"hub\": [\"tests/zzsmokeb.test.sh\", \"tests/zzwideb.test.sh\"], \"smoke\": [\"tests/zzsmokeb.test.sh\"]}}, \"walkers\": [\"tests/zzw.test.mjs\"]}" \
  "hubs: each hub's HUB and SMOKE entries and the walkers, one JSON line"
# M4: from git, an add and a delete each bring the walkers; a content edit beside a scratch path left out does not.
push "$D" base
echo 'L2 = 2' >> "$D/$L"; put "$D" .scratch/zzx.py 'x'
ok "$(selr "$D" --mac | cut -d' ' -f1)|$(holds "$(selr "$D" --mac)" zzw.test.mjs walker none)" "FAST|$(git -C "$D" rev-parse HEAD)|origin/HEAD|1|mac|165|$B|none" \
  "M4: a content-only diff from git runs no walker (a scratch path left out is no add)"
put "$D" tests/zznewm.test.sh 'echo new'
ok "$(holds "$(selr "$D" --mac)" zzw.test.mjs walker none)" walker "M4: … an untracked new test is an add"
rm -f "$D/tests/zznewm.test.sh"; rm "$D/tests/zzcarm.test.sh"
ok "$(holds "$(selr "$D" --mac)" zzw.test.mjs walker none)" walker "M4: … and so is a deleted file"
git -C "$D" checkout -q -- . && rm -rf "$D/.scratch"
# replay: three commits and a close-out merge it leaves out. c1 edits A (its wide reach costs A's HUB list less the SLOW
# suite, plus the walker), c2 edits L, c3 adds a test (A).
echo 'A2 = 2' >> "$D/$A"; git -C "$D" commit -qam 'edit A'; c1=$(git -C "$D" rev-parse --short=12 HEAD)
echo 'L2 = 2' >> "$D/$L"; git -C "$D" commit -qam 'edit L'; c2=$(git -C "$D" rev-parse --short=12 HEAD)
git -C "$D" checkout -qb side; put "$D" docs/zzside.md s; git -C "$D" add -A; git -C "$D" commit -qm side
git -C "$D" checkout -q main; git -C "$D" merge -q --no-ff -m 'Merge pull request #9 from o/close/zz' side
put "$D" tests/zznewm.test.sh 'echo new'; git -C "$D" add -A; git -C "$D" commit -qm 'add a test'
c3=$(git -C "$D" rev-parse --short=12 HEAD)
ok "$(python3 "$D/tests/lib/fast-tier.py" replay --count 3 | tr '\t\n' '| ' | sed 's/ $//')" \
  "$c3|109|mac|2|109|A|add a test $c2|482|mac|3|165|-|edit L $c1|416|mac|2|99|-|edit A median|416|109" \
  "replay: one line per commit, the merge left out, the add marked A, the SLOW suite left out of the wide cost, then the medians"
ok "$(python3 "$D/tests/lib/fast-tier.py" replay --count 3 --node-coef 0.2 | tail -1 | tr '\t' '|')" "median|473|165" \
  "replay: --node-coef reprices the node seconds"
plant=$(python3 - "$D/tests/lib/fast-tier.py" 2>&1 <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("ft", sys.argv[1]); ft = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ft)
ft.MAC_BUDGET = 0
orig = ft.Repo.select
def planted(self, paths, *a, **k):
    full, got = orig(self, paths, *a, **k)
    return full, (got | {"tests/zzplant.test.sh"}) if k.get("direct") else got
ft.Repo.select = planted
sys.stdout.flush()
print(f"rc {ft.main(['replay', '--count', '1'])}")
PY
)
ok "$(holds "$plant" "fast-tier: replay: $c3's direct tier is no subset of its Mac set: tests/zzplant.test.sh" named "$plant")|${plant##*rc }" "named|1" \
  "replay: a direct set that is no subset of its Mac set exits 1 and names the commit"

# R7m (ADR 0088 d2): the real tree's Mac reach through one index, as `select --mac --skip-slow` reads it: each hub alone
# selects exactly the closure of its SMOKE entries and names only itself, so a SMOKE line that drifts from its hub fails.
echo "== the real tree"
r7=$(python3 - "$SEL" <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("ft", sys.argv[1]); ft = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ft)
R, W = ft.Repo(), ft.read_weights()
def closure(s):
    s = set(s); todo = list(s)
    while todo:
        for r in R.ran_by.get(todo.pop(), ()):
            if r not in s:
                s.add(r); todo.append(r)
    return s
for h in sorted(R.smoke):
    full, _reach, got, _pred, hubs = ft.mac_selection(R, [h], False, True, ft.MAC_BUDGET, W)
    print(f"{'ok' if not full and got == closure(R.smoke[h]) and hubs == {h} else 'FAIL'}\tR7m: {h} under --mac selects "
          f"exactly its SMOKE closure ({full or len(got)})")
PY
)
n=0
while IFS=$tab read -r v msg; do ok "$v" ok "$msg"; n=$((n + 1)); done <<< "$r7"
ok "$n" 5 "R7m: the real-tree Mac reach printed a verdict for each of the five hubs"

echo; [ "$fail" -eq 0 ] && echo "fast-tier-mac: ALL PASS" || echo "fast-tier-mac: SOME FAILED"
exit "$fail"
