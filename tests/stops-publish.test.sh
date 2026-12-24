#!/usr/bin/env bash
# p72-2 (ADR 0090 § p72-2): a publish of settled work is not fenced (skills/execute/scripts/reconcile-rollout.py's
# _settled_publish, _gate_refusal, _pass_refusal, sign-ruling and its --publish; skills/_shared/scripts/
# unfinished-rollout.py needs-you's owner; skills/execute/scripts/leg.py set-aside --mid-work).
#   P1  the Done-when gate of 18 Dec: needs-you reads it the system's, naming each change's settling record;
#       sign-ruling signs it, its Cleared line carries settled and oldValue; nothing of his is left.
#   P2  the owner/writer table through both CLIs: an unsettled change (a link with no id, a live act naming no Webflow
#       site) and a fence word read his, with its waits and detail, and sign-ruling refuses them, nothing written; a
#       settling control signs. Every other reason is read once, in P4.
#   P3  the agreement table: owner and sign-ruling agree on each mix of gates, the Integration stage included, and a
#       publish of 8 long changes signs within every field's cap.
#   P4  the record and note fences, in one python process over _settled_publish and _gate_refusal: freshness, Rule A,
#       his record's forms, the newest rule, the candidates, done and waiting states, each change's unsettled reason,
#       the live act's site, the fence words and the publish-verb rule; the compact form.
#   P5  the Leg form: sign-ruling --publish at a Leg's claim and mid-work, its re-runs and cut runs, its own refusals
#       and --unsign; leg.py set-aside --mid-work keeps the row's places.
# Temp vaults only, the base built once and copied per scenario, each with its own events dir; HOME, the lock dirs and
# the Run record are temp; --now pinned on every verb and a stub gh. Fast tier. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
unset $(git rev-parse --local-env-vars)
unset CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID XDG_STATE_HOME THREAD_LEG_LOCK_TIMEOUT
root=$(pwd -P)
UR="$root/skills/_shared/scripts/unfinished-rollout.py"
RR="$root/skills/execute/scripts/reconcile-rollout.py"
LEG="$root/skills/execute/scripts/leg.py"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home" THREAD_EVENTS_DIR="$TMP/events" THREAD_NOTE_LOCK_DIR="$TMP/note-locks" THREAD_LEG_LOCK_DIR="$TMP/locks"
export TMPDIR="$TMP/t" THREAD_MACHINE_TIMES='{}' THREAD_HEAT_LEVEL=0
export GIT_CONFIG_GLOBAL="$TMP/gitconfig" GIT_CONFIG_NOSYSTEM=1
export LANDING_REGISTER="$TMP/register.md" THREAD_CHAIN_COPY_DIR="$TMP/chains" THREAD_LAUNCH_ALIASES="$TMP/aliases.zsh"
mkdir -p "$HOME/.agents/knowledge" "$TMPDIR" "$TMP/bin"; : > "$LANDING_REGISTER"
git config --global user.name t; git config --global user.email t@t.invalid; git config --global init.defaultBranch master
GH="$TMP/bin/gh"; printf '#!/bin/sh\nexit 1\n' > "$GH"; chmod +x "$GH"; export PATH="$TMP/bin:$PATH"
HLD="$HOME/.agents/knowledge/how-lachy-decides.md"
PUB='Publish, and stop asking for these'
printf '# How Lachy decides\n\n## Publishing\n\n%s\n' "$PUB" > "$HLD"
F="$TMP/launch"; mkdir -p "$F"   # a launch folder that is no git checkout
NOW=2026-12-19T00:00:00Z

OWN=t-own; STG=site-pass-compress-256kb-most-gifs-fit-claim-unverified; P11=smart-slider-p11-1-clamp-stopgap-link-to-editor-resize
FUP=website-re-design-followup-publish-the-corrected-256kb-resize-faq; SEO=seo-256kb-inbound-links-crawl-fix
DEV=smart-slider-p4-2-developer-seo-content
FAQ=6a6531a0934cb3b910b32d2f; TOOLS=6a62b9343cf63153b61ae65f; IDS="(FAQs item $FAQ, Tools item $TOOLS)"
G18="irreversible: publish animately.co live with the brighter-grey text change and, in the same publish, the corrected 256KB resize FAQ answer another chain staged on 2026-12-18 $IDS"
A="brighter-grey text change"; B="corrected 256KB resize FAQ answer another chain staged on 2026-12-18"
SA="$A ([[$OWN]] Approved gates 2026-12-02)"; SB="$B ([[$STG]] Decisions (2026-12-02, make-it-fit grill) 2026-12-02)"
OLD="$A: none recorded on [[$OWN]]; $B: [[$STG]] Old answer"

# mkbase <dir>: the 18 Dec shape, built once: a serial chain whose own task is gate-pending on the 18 Dec gate, with its
# real 2 Dec approved line (rider included) and records; the done staging note; p11-1 done; the open follow-up holding
# both ids; a parked note holding the Tools id; a FAQ-id holder with an unrelated ## Needs you.
mkbase() {
  local T="$1/Work/Tasks"; mkdir -p "$T/Archive"
  cat > "$T/pub.md" <<EOT
---
tags: [task, rollout]
status: open
protocol_version: 5
projects: ["[[Demo]]"]
shape: serial
start: unattended
chain_copies: []
surfaces:
  - "ext:webflow"
---

## Notes

## Queue

| # | Task | Launch | Surfaces |
|---|---|---|---|
| 1 | [[$OWN\\|$OWN]] | \`cc-demo\` from \`$F\` | \`ext:webflow\` |
EOT
  cat > "$T/$OWN.md" <<EOT
---
tags: [task]
status: gate-pending
projects: ["[[Demo]]"]
rollout: "[[pub]]"
---

# Brighten the small grey text

## Notes

Move meaningful small tertiary text to text/secondary in Webflow.

## Decisions (asked ahead 2026-11-18)

- § 3.5 gate: does "Each publish waits on Lachy's sign-off" hold this task out of a rollout? → No: keep it, it holds nothing (asked at /thread:schedule; recommended: Yes: keep it out, it is a gate)

## Decided for you (2026-11-18)

- Should the fix use text/secondary everywhere? → text/secondary everywhere (decided for you at /thread:schedule, technical: the Do line says so.)

## Decisions (signed 2026-11-25)

- Pre-publish check, already staged on animately.co: the site's \`lastUpdated\` is after its \`lastPublished\`. Two FAQ items staged since 2026-11-03 (\`6ae93aa6c4695622cd27d366\`, \`6ae93aa503adebb581b9d55d\`) have no live page. → Lachy: ship it anyway; this earlier staged state is not a stop. Anything staged after 2026-11-25 that is not this task's own still is.

## Approved gates

- irreversible: publish animately.co live after moving meaningful small faint-grey text to the brighter grey (text/tertiary below large size to text/secondary); any publish also ships whatever else is staged (approved 2026-12-02, asked ahead at orient)

## Gated inputs (awaiting sign-off)

- $G18
EOT
  cat > "$T/Archive/$STG.md" <<EOT
---
tags: [task]
status: done
projects: ["[[Demo]]"]
---

# The 256KB claim

## Decisions (2026-12-02, make-it-fit grill)

- What may the size pages say? → **Fix now, promise what's proven** (Lachy, optimizer ADR-0020 decision 8). Now: the FAQ line is corrected to say large GIFs need a smaller picture, and points at the way (the widget's link into the editor's Resize tool, once [[$P11]] is live). Later, when make-it-fit ships: the page says it fits the GIF for that destination, and says "every GIF" only if every GIF in the build's test set fitted ([[smart-slider-p11-2-fit-recipes-corpus-test]]).

## Result (2026-12-18, Leg 2): staged, not published

The corrected FAQ answer and its structured data are staged in Webflow.

**New answer** (FAQs item \`$FAQ\`, \`body\`; used by this page only):

> Usually, if your GIF is over 2 MB.

**Structured data:** the same answer is in \`faq-json-ld\` on Tools item \`$TOOLS\` (links absolute).

**Old answer**, to put back if needed: \`<p>Not usually.</p>\`
EOT
  printf -- '---\ntags: [task]\nstatus: done\n---\n\n## Notes\n\nThe stopgap link.\n' > "$T/Archive/$P11.md"
  printf -- '---\ntags: [task]\nstatus: open\nprojects: ["[[Demo]]"]\n---\n\n## Notes\n\nPublish the corrected FAQ answer %s.\n' \
    "$IDS" > "$T/$FUP.md"
  printf -- '---\ntags: [task]\nstatus: parked\n---\n\n## Notes\n\nThe Tools item %s links in.\n' "$TOOLS" > "$T/$SEO.md"
  printf -- '---\ntags: [task]\nstatus: open\n---\n\n## Notes\n\nThe FAQ item %s is quoted here.\n\n## Needs you\n\nWhich docs page goes first?\n' \
    "$FAQ" > "$T/$DEV.md"
  git init -q "$1"
}
mkbase "$TMP/base"
# P2's vault: the base plus his own-note yes to three second acts (a release, a push and a deploy), and a newer yes to
# the iOS app, which no Webflow publish settles
cp -R "$TMP/base" "$TMP/base2"
printf '\n## Decisions (asked ahead 2026-12-10)\n\n%s\n%s\n%s\n' '- Push the iOS app with it? → Yes, push the iOS app to TestFlight' \
  '- Deploy the pricing API with it? → Yes, deploy the pricing API' \
  '- Release the new pricing tier with it? → Yes, release the new pricing tier' >> "$TMP/base2/Work/Tasks/$OWN.md"
printf '\n## Decisions (asked ahead 2026-12-12)\n\n- Ship the new iOS onboarding app? → Yes\n' >> "$TMP/base2/Work/Tasks/$OWN.md"
IOS='irreversible: publish animately.co and the new iOS onboarding app live'

# use <name> [base]: a copy of the base vault ($V, tasks at $T) and its own events dir
use() {
  V="$TMP/$1"; T="$V/Work/Tasks"; cp -R "$TMP/${2:-base}" "$V"
  export THREAD_EVENTS_DIR="$TMP/$1-events"; mkdir -p "$THREAD_EVENTS_DIR"
}
# setgate <slug> <gate>...: the note's pending gates, replaced
setgate() {
  python3 - "$T/$1.md" "${@:2}" <<'PY'
import re, sys
p, gates = sys.argv[1], sys.argv[2:]
s = open(p).read()
body = "".join(f"- {g}\n" for g in gates)
s = re.sub(r"(## Gated inputs \(awaiting sign-off\)\n\n)(?:- .*\n)+", lambda m: m.group(1) + body, s)
open(p, "w").write(s)
PY
}
sec() { printf '\n%s\n\n%s\n' "$2" "$3" >> "$T/$1.md"; }
# fm <slug> <key> <value>: set (or add) one frontmatter key; fm <slug> <key> drops it. st <slug> <key>: its value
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
st() { python3 -c 'import re, sys
t = open(sys.argv[1]).read().split("\n---\n", 1)[0]
m = re.search(r"^" + re.escape(sys.argv[2]) + r":[ \t]*(.*)$", t, re.M)
print(m.group(1).strip() if m else "<none>")' "$T/$1.md" "$2"; }
q() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$1" "$2" 2>&1; }
# R <verb> [args]...: reconcile-rollout.py over $T; sign <task> [args]...: sign-ruling on his publishing ruling
R() { out=$(python3 "$RR" "$@" --tasks-dir "$T" 2>"$TMP/err"); rc=$?; err=$(cat "$TMP/err"); }
sign() { local t=$1; shift; R sign-ruling --task "$t" --ruling "$PUB" --where "$HLD" --why 'his ruling' "$@" --now "$NOW" --gh-bin "$GH"; }
needs() { N=$(python3 "$UR" needs-you --tasks-dir "$T" --now "$NOW" --gh-bin "$GH" 2>"$TMP/err"); }
# it <task> <expr>: <expr> over the task's gate items (as x), one per item, joined by ` ;; `
it() { q "$N" "' ;; '.join(str($2) for x in d['items'] if x['task'] == '$1' and x['source'] == 'gate')"; }
waits() { it "$1" "x['why'].rsplit(' waits for ', 1)[-1]"; }
waiting() { W=$(q "$(python3 "$UR" waiting --tasks-dir "$T" --now "$NOW" 2>"$TMP/err")" "[x['slug'] for x in d['waiting']]"); }
last() { tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl"; }
lines() { [ -f "$THREAD_EVENTS_DIR/cleared.jsonl" ] && wc -l < "$THREAD_EVENTS_DIR/cleared.jsonl" | tr -d ' ' || echo 0; }
# snap: one hash over every note and the events dir (byte-identity)
snap() { (cd "$TMP" && find "$(basename "$V")" "$(basename "$THREAD_EVENTS_DIR")" -name .git -prune -o -type f -print | sort \
          | xargs shasum 2>/dev/null | shasum); }
# GATE_WAITS's clauses (unfinished-rollout.py), each with its full stop
W_UNSETTLED='your yes, since its gate publishes a change you have not settled.'
W_FENCED='your yes, since its gate names an act the Stops pass never signs.'
W_SIBLING='a sign-off taken together with another gate of its task, which the Stops pass cannot sign.'

echo "== P1 the Done-when gate"
use p1
waiting; ok "$W" "[]" "P1: before, the chain waits on the gate: the Waiting list holds nothing"
needs
ok "$(it $OWN 'x["owner"] + " | " + x["detail"]')" "system | settled: $SA; $SB" \
  "P1: needs-you reads the 18 Dec gate the system's, naming each change's settling record"
sign $OWN; ok "$rc" 0 "P1: sign-ruling signs it on his publishing ruling"
C=$(last)
ok "$(q "$C" "[(e['change'], e['task'], e['section'], e['date']) for e in d['settled']]")" \
  "[('$A', '$OWN', 'Approved gates', '2026-12-02'), ('$B', '$STG', 'Decisions (2026-12-02, make-it-fit grill)', '2026-12-02')]" \
  "P1: its Cleared line's settled holds the two changes and their records"
ok "$(q "$C" "d['oldValue']")" "$OLD" "P1: oldValue names the staging note's Old answer, and none recorded for the own change"
has "$(q "$C" "d['did']")" "; settled: $A by [[$OWN]] Approved gates 2026-12-02; " "P1: did names the settling records"
ok "$(q "$C" "(d['did'].endswith('; once published, its way back is the old value: ' + d['oldValue']), 'compact' in d)")" \
  "(True, False)" "P1: did ends with the old value; no compact"
ok "$(st $OWN status)|$(st $OWN gates_signed)" "in_progress|2026-12-19T00:00+00:00" "P1: the note runs again, gates_signed stamped"
ok "$(grep -c -F -- "- $G18 (approved 2026-12-19, signed by the Stops pass on his ruling)" "$T/$OWN.md")" 1 \
  "P1: its approved line ends with the Stops pass's annotation"
needs; ok "$(q "$N" "[x['task'] or x['rollout'] for x in d['items'] if x['owner'] == 'his']")" "[]" \
  "P1: a second needs-you lists nothing of his"
waiting; ok "$W" "['pub']" "P1: and the Waiting list holds the chain again"

echo "== P2 the owner/writer table"
# <name>~<kind>~<gate>~<a>~<b>: kind u (unsettled: a the change, b its why), f (fenced: a the fence word) or s (settles: a
# the detail). Each row is P2's vault with its own pending gate; each refusal leaves the vault as it was. One row of each
# kind checks that needs-you's owner and sign-ruling agree; P4 reads every other reason once.
P2=(
"link~u~irreversible: publish animately.co live with the corrected FAQ line ([[$STG]])~corrected FAQ line~a link with no Webflow item id"
"ios~u~$IOS~new iOS onboarding app live~the live act names no Webflow site"
"two18~f~$G18, and push the pricing tier live~live publish"
"legs~s~irreversible: publish animately.co live with the $A and, in the same publish, the corrected 256KB resize FAQ answer ([[$STG]], FAQs item $FAQ, Tools item $TOOLS)~settled: $SA; corrected 256KB resize FAQ answer ([[$STG]] Decisions (2026-12-02, make-it-fit grill) 2026-12-02)"
)
for r in "${P2[@]}"; do
  IFS='~' read -r n k g a b <<< "$r"
  use "p2-$n" base2; setgate $OWN "$g"; needs; B0=$(snap); sign $OWN
  case $k in
    u) ok "$(it $OWN 'x["owner"] + " | " + x["detail"]')|$(waits $OWN)|$rc|$err|$(snap)" \
         "his | unsettled: $a ($b)|$W_UNSETTLED|1|ERROR: sign-ruling: $OWN: a live publish of webflow: $a is not settled ($b): $g; nothing written|$B0" \
         "P2 $n: his, its change unsettled ($b), and sign-ruling refuses it, nothing written";;
    f) ok "$(it $OWN 'x["owner"] + " | " + x["detail"]')|$(waits $OWN)|$rc|$err|$(snap)" \
         "his | an irreversible thing ($a): $g|$W_FENCED|1|ERROR: sign-ruling: $OWN: an irreversible thing ($a): $g; nothing written|$B0" \
         "P2 $n: his, fenced by $a, and sign-ruling refuses it, nothing written";;
    s) ok "$(it $OWN 'x["owner"] + " | " + x["detail"]')|$rc" "system | $a|0" "P2 $n: a settling control: the system's, and it signs";;
  esac
done

echo "== P3 the agreement table"
# Row a is P1's (a settled publish: the system's, signed). Rows h to j are read once elsewhere: a second live publish on
# the line (P2's two18, P4's 2-hit gate), the release with his own-note yes (P4's verb rows), and one hit holding two
# verbs, each piece with his yes (P4's fence and verb rows).
HL16='credential: read PostHog project 79817 with the key already on this Mac (POSTHOG_PERSONAL_API_KEY), read-only, aggregate counts only, for this task'
CRED='credential: use the Algolia admin key for the search probe'
INTLOG='2026-12-18T23:00+00:00 set-aside path=integrator pr=9 anchor=- head=- base=- wait=- duration=- triggers=-'
intg() { fm $OWN pr 'https://github.com/o/r/pull/9'; sec $OWN '## Integration log' "$INTLOG"; }
# mk8 <arrows 0|1> <slug length>: 8 changes of about 110 characters, no act word in any, each with its link and FAQ id;
# each linked note done, its launch grill's bare yes on the change, every other one with its **Old value**. Prints the gate.
mk8() {
  python3 - "$T" "$1" "$2" <<'PY'
import sys
T, arrows, n = sys.argv[1], sys.argv[2] == "1", int(sys.argv[3])
parts = []
for i, c in enumerate(("amber", "cobalt", "crimson", "emerald", "indigo", "magenta", "saffron", "teal")):
    words = f"the {c} footer gradient beneath the testimonial carousel on the annual plan landing view with rounded corners"
    slug, fid = (f"{c}-footer-gradient-" + "-".join(["carousel"] * 30))[:n].rstrip("-"), f"{i + 1:02d}" + "a" * 22
    old = f"\n**Old value** (FAQs item {fid}, body): <p>was {c}</p>\n" if i % 2 == 0 else ""
    open(f"{T}/{slug}.md", "w").write("---\ntags: [task]\nstatus: done\n---\n\n## Decisions (2026-12-02, launch grill)\n\n"
                                       f"- Publish {words}? → Yes\n{old}")
    parts.append(("→" * 60 + " " if arrows else "") + f"{words} ([[{slug}]], FAQs item {fid})")
print("irreversible: publish animately.co live with " + ", ".join(parts))
PY
}
# p3 <name> <owners> <exit> <gate>...: every gate item's owner/route and sign-ruling's exit, read together (PRE: a
# function run on the row's vault first); a refusal writes nothing
p3() {
  local n=$1 want=$2 wrc=$3; shift 3
  use "p3-$n"; setgate $OWN "$@"; ${PRE:-:}; needs; B0=$(snap); sign $OWN
  ok "$(it $OWN 'x["owner"] + "/" + str(x.get("route"))')|$rc|$([ "$rc" = 0 ] || [ "$B0" = "$(snap)" ] && echo kept)" \
    "$want|$wrc|kept" "P3 $n"
}
p3 'b: a settled publish beside an ordinary credential is his, sign-ruling refused' 'his/None ;; his/None' 1 "$G18" "$CRED"
p3 'b: … beside a read-only credential' 'his/None ;; his/None' 1 "$G18" "$HL16"
p3 'c: … beside a payment' 'his/None ;; his/None' 1 "$G18" 'irreversible: switch the Stripe checkout live'
p3 'c: … beside a spend' 'his/None ;; his/None' 1 "$G18" 'spend: 5 USD on the API'
p3 'c: … beside a force-push' 'his/None ;; his/None' 1 "$G18" 'irreversible: force-push the old branch to origin'
p3 'd: a read-only credential at the run stage routes read-only and signs' 'system/read-only' 0 "$HL16"
ok "$(q "$(last)" 'd["stage"]')|$(st $OWN status)" "run|in_progress" "P3 d: stage run"
PRE=intg p3 'e: a read-only credential at Integration is his' 'his/None' 1 "$HL16"
PRE=intg p3 'f: a settled publish at Integration is the system'"'"'s and signs' 'system/None' 0 "$G18"
ok "$(q "$(last)" 'd["stage"]')|$(st $OWN status)" "integration|review" "P3 f: stage integration, back to review"
use p3-g; G8=$(mk8 0 180); setgate $OWN "$G8"; needs
ok "$(it $OWN 'x["owner"]')" system "P3 g: a settled publish of 8 long changes is the system's"
sign $OWN; C=$(last)
ok "$rc|$(q "$C" "(len(d['did']) <= 2000, '… and' in d['did'], len(d['oldValue']) <= 1000, len(d['settled']), max(len(e['change']) for e in d['settled']) <= 80, 'compact' in d)")|$(($(tail -1 "$THREAD_EVENTS_DIR/cleared.jsonl" | wc -c) <= 16384))" \
  "0|(True, True, True, 8, True, False)|1" \
  "P3 g: it signs, every field within its cap: did fitted with its … and, oldValue, 8 changes each cut to 80, no compact, one line"

echo "== P4 the record and note fences"
cat > "$TMP/p4.py" <<'PY'
# P4: the record and note fences, in one process (argv: reconcile-rollout.py, the base tasks dir, P2's)
import importlib.util, json, os, shutil, sys, tempfile
from pathlib import Path
spec = importlib.util.spec_from_file_location("rr", sys.argv[1])
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)
gi, base, base2 = R._gated(), Path(sys.argv[2]), Path(sys.argv[3])
E = os.environ
OWN, STG, P11, FUP, DEV, FAQ, TOOLS, G18, B, IOS = (E[k] for k in ("OWN", "STG", "P11", "FUP", "DEV", "FAQ", "TOOLS", "G18",
                                                                 "B", "IOS"))
GC = "irreversible: publish animately.co live with the cobalt footer gradient"
NOONE = "no one clause or sentence of his on this task holds all its words"
NEWEST = "his newest word on it (2026-12-10, %s) does not settle it"
LATE, ASKS = "[[%s]] is not done and stages or speaks to it", "[[%s]] has an open question or a pending gate on it"
WAITS = "[[%s]] waits on you (## Needs you or a pending gate)"
YES5 = "\n## Decisions (asked ahead 2026-12-05)\n\n- Publish the cobalt footer gradient? → Yes\n"


def copy(src=base):
    t = Path(tempfile.mkdtemp()) / "Tasks"
    shutil.copytree(src, t)
    return t


def note(t, slug):
    p = t / f"{slug}.md"
    return p if p.exists() else t / "Archive" / f"{slug}.md"


def add(t, slug, text):
    with open(note(t, slug), "a") as fh:
        fh.write(text)


def sub(t, slug, old, new):
    p = note(t, slug)
    s = p.read_text()
    assert old in s, (slug, old)
    p.write_text(s.replace(old, new, 1))


def approve(t, line):   # one more line under the own note's ## Approved gates
    sub(t, OWN, "(approved 2026-12-02, asked ahead at orient)\n", f"(approved 2026-12-02, asked ahead at orient)\n- {line}\n")


def read(t, gate=G18):
    R._PUBLISH_IDX.clear()
    R._PRECEDENTS.clear()
    got = R._settled_publish(gi, t, OWN, R.Note(t / f"{OWN}.md"), gate)
    return "system" if not got["unsettled"] else "; ".join(u["why"] for u in got["unsettled"])


def refuse(t, gate):   # _gate_refusal's reading of one gate, as needs-you's owner and sign-ruling read it
    R._PUBLISH_IDX.clear()
    R._PRECEDENTS.clear()
    n = R.Note(t / f"{OWN}.md")
    got = R._gate_refusal(gi, gate, lambda g: R._settled_publish(gi, t, OWN, n, g))
    return "system" if got is None else f"{got['waits']} | {got['why']}"


def row(label, got, want):
    print(f"{label}\t{got}\t{want}")


# c0, freshness: each call reads the notes afresh (the index dropped, as sign-ruling does)
t = copy()
row("P4 c0: the base settles both changes (c1: the open follow-up holding both ids is no candidate)", read(t), "system")
add(t, STG, f"\n## Needs you\n\nShould FAQs item {FAQ} keep its old wording?\n")
row("P4 c0: a ## Needs you on the staging note, read afresh: his", read(t), f"[[{STG}]] waits on you (## Needs you or a pending gate)")
note(t, STG).unlink()
row("P4 c0 (c6): the staging note deleted: his", read(t), "no task stages or records it")
# Rule A
row("P4 Rule A: a third word only in a parenthesised clause: his", read(copy(), "irreversible: publish animately.co live with the brighter grey text size"), NOONE)
row("P4 Rule A: a 2-word change: his", read(copy(), "irreversible: publish animately.co live with the grey text"), "too few words to trace")
# the accepted forms, each settling on its own
for label, rec in (("Publish X? → Yes", "- Publish the cobalt footer gradient? → Yes"),
                   ("→ Yes, ship it", "- Publish the cobalt footer gradient? → Yes, ship it"),
                   ("→ Go ahead with …", "- The footer? → Go ahead with the cobalt footer gradient"),
                   ("→ Ship …", "- The footer? → Ship the cobalt footer gradient"),
                   ("→ Publish …", "- The footer? → Publish the cobalt footer gradient"),
                   ("→ Approved: …", "- The footer? → Approved: the cobalt footer gradient"),
                   ("→ Do it: …", "- The footer? → Do it: the cobalt footer gradient"),
                   ("→ Fix now: …", "- The footer? → Fix now: the cobalt footer gradient")):
    t = copy(); add(t, OWN, f"\n## Decisions (asked ahead 2026-12-10)\n\n{rec}\n")
    row(f"P4 accepted: {label} settles", read(t, GC), "system")
for label, suffix in (("(approved <date>)", "(approved 2026-12-10)"),
                      ("asked ahead at schedule", "(approved 2026-12-10, asked ahead at schedule)"),
                      ("Lachy's quote, relayed", "(approved 2026-12-10, Lachy's \"yes, the footer\", relayed by the Dot handoff)")):
    t = copy(); approve(t, f"{GC} {suffix}")
    row(f"P4 accepted: a signed line, {label}, settles", read(t, GC), "system")
# his, by form: each holds every word of the change, so a misread would settle it
for label, rec in (("→ Remove …", "- The footer? → Remove the cobalt footer gradient"),
                   ("→ Retire it", "- Publish the cobalt footer gradient? → Retire it"),
                   ("→ Retire them", "- Publish the cobalt footer gradient and the banner? → Retire them"),
                   ("a pick unlike its recommendation", "- Publish the cobalt footer gradient? → No: keep it staged (asked at /thread:schedule; recommended: Yes: publish the cobalt footer gradient)"),
                   ("→ Ship the grey text alone", "- Publish the cobalt footer gradient with the grey text? → Ship the grey text alone"),
                   ("→ No", "- Publish the cobalt footer gradient? → No"),
                   ("→ Yes, … once …", "- Publish the cobalt footer gradient? → Yes, publish the cobalt footer gradient once the banner lands"),
                   ("X. Only once …", "- The footer? → Publish the cobalt footer gradient. Only once the banner lands."),
                   ("… not the banner", "- The footer? → Ship the cobalt footer gradient, not the banner"),
                   ("Yes, remove", "- The footer? → Yes, remove the cobalt footer gradient"),
                   ("Fix now. Remove", "- The footer? → Fix now: the cobalt footer gradient. Remove it after."),
                   ("a parenthesised once", "- The footer? → Publish the cobalt footer gradient (once the banner lands)"),
                   ("a next sentence opening Not until", "- The footer? → Publish the cobalt footer gradient. Not until Monday."),
                   ("a later sentence that waits", "- The footer? → Publish the cobalt footer gradient. The banner can go too. Wait on the cobalt footer gradient until Monday.")):
    t = copy(); add(t, OWN, f"\n## Decisions (asked ahead 2026-12-10)\n\n{rec}\n")
    row(f"P4 his: {label}", read(t, GC), NOONE)
for label, line in (("a signed conditional line", f"{GC} once the banner lands (approved 2026-12-10)"),
                    ("a spend line", "spend: 5 USD to render the cobalt footer gradient (approved 2026-12-10)"),
                    ("a credential line", "credential: the Webflow key to edit the cobalt footer gradient (approved 2026-12-10)"),
                    ("a staging-push line", "irreversible: push the cobalt footer gradient to the Webflow staging site (approved 2026-12-10)"),
                    ("the Stops pass's line", f"{GC} (approved 2026-12-10, signed by the Stops pass on his ruling)"),
                    ("a Leg's settled-publish line", f"{GC} (approved 2026-12-10, settled publish, signed by its Leg on his ruling)"),
                    ("a standing line", f"{GC} (approved 2026-12-10, under the standing approval)"),
                    ("an Upkeep line", f"{GC} (approved 2026-12-10, signed by Upkeep for Lachy)"),
                    ("a signed line whose live act names no Webflow site",
                     "irreversible: publish animately.co and the cobalt footer gradient live (approved 2026-12-10)")):
    t = copy(); approve(t, line)
    row(f"P4 his: {label}", read(t, GC), NOONE)
for label, text, want in (("a Stops-pass Notes line", "\n## Notes\n\n- 2026-12-10 signed by the Stops pass on his ruling: publish animately.co live with the cobalt footer gradient\n", NOONE),
                    ("a Decided-for-you bullet", "\n## Decided for you (2026-12-10)\n\n- Publish the cobalt footer gradient? → Yes\n", NOONE),
                    ("a lead heading", "\n## Decisions (2026-12-10, lead)\n\n- Publish the cobalt footer gradient? → Yes\n", NOONE),
                    ("a Decided-for-you sub-heading", "\n## Decisions (asked ahead 2026-12-10)\n\n### Decided for you\n\n- Publish the cobalt footer gradient? → Yes\n", NOONE),
                    ("a decided-for-Lachy bullet", "\n## Decisions (asked ahead 2026-12-10)\n\n- Publish the cobalt footer gradient? → Yes (decided for Lachy by the lead)\n", NOONE),
                    ("a newer record replacing an older one", YES5 + "\n## Decisions (asked ahead 2026-12-10)\n\n- The footer? → Hold the cobalt footer gradient\n", NEWEST % "Decisions (asked ahead 2026-12-10)"),
                    ("a same-date disagreement", "\n## Decisions (asked ahead 2026-12-10)\n\n- Publish the cobalt footer gradient? → Yes\n\n## Decisions (2026-12-10, launch grill)\n\n- The footer? → Wait on the cobalt footer gradient\n", NEWEST % "Decisions (2026-12-10, launch grill)")):
    t = copy(); add(t, OWN, text)
    row(f"P4 his: {label}", read(t, GC), want)
t = copy(); add(t, OWN, "\n## Decisions (asked ahead 2026-12-10)\n\n- The footer? → Hold the cobalt footer gradient\n" + YES5.replace("12-05", "12-12"))
row("P4 control: a newer yes replaces an older hold", read(t, GC), "system")
# the newest rule on the staging note
for label, text, want in (("a newer Keep the old FAQ answer", "\n## Decisions (2026-12-10, review grill)\n\n- The corrected 256KB resize FAQ answer? → Keep the old FAQ answer\n", NEWEST % "Decisions (2026-12-10, review grill)"),
                          ("a newer The old FAQ answer stays", "\n## Decisions (2026-12-10, review grill)\n\n- The corrected 256KB resize FAQ answer? → The old FAQ answer stays\n", NEWEST % "Decisions (2026-12-10, review grill)"),
                          ("a same-date Hold it", "\n## Decisions (2026-12-02, review grill)\n\n- The corrected 256KB resize FAQ answer? → Hold it until the editor ships\n", (NEWEST % "Decisions (2026-12-02, review grill)").replace("2026-12-10", "2026-12-02")),
                          ("control: a newer bare yes", "\n## Decisions (2026-12-10, review grill)\n\n- Publish the corrected 256KB resize FAQ answer? → Yes\n", "system")):
    t = copy(); add(t, STG, text)
    row(f"P4 newest on the staging note: {label}", read(t), want)
t = copy(); add(t, OWN, "\n## Decisions (asked ahead 2026-12-10)\n\n- Ship the corrected 256KB FAQ answer in this publish too? → Not yet, after the review\n")
row("P4 own note: Not yet on the FAQ answer makes change B his", read(t), "he spoke about it on this task")
# the candidates
t = copy(); add(t, FUP, "\n## Decisions (asked ahead 2026-12-10)\n\n- Publish the corrected FAQ answer? → Yes\n")
row("P4 c2: the open follow-up with a bare yes is a candidate, not done: his", read(t), LATE % FUP)
t = copy(); add(t, FUP, f"\n## Result (2026-12-18)\n\n**New answer** (FAQs item `{FAQ}`, `body`)\n")
row("P4 c3: the open follow-up with a staging line: his", read(t), LATE % FUP)
t = copy(); (t / "Archive" / "second-holder.md").write_text(f"---\ntags: [task]\nstatus: done\n---\n\n## Result (2026-12-18)\n\n**Structured data** (Tools item `{TOOLS}`) and **New answer** (FAQs item `{FAQ}`, `body`)\n")
row("P4 c4: a second done holder with a staging line settles", read(t), "system")
t = copy(); sub(t, DEV, "Which docs page goes first?", f"Which docs page quotes FAQs item {FAQ}?")
row("P4 c5: the FAQ-id holder's question names the id: his", read(t), ASKS % DEV)
# done states
t = copy(); sub(t, P11, "status: done", "status: open")
row("P4 done: p11-1 not done holds the grill's once [[p11-1]] is live: his", read(t), "no record of his on a done task that stages it settles it")
t = copy(); sub(t, STG, "status: done", "status: open")
row("P4 done: the staging note not done: his", read(t), LATE % STG)
# waiting states
t = copy(); add(t, STG, "\n## Needs you\n\nWhich wording?\n")
row("P4 waiting: a ## Needs you on the staging note: his", read(t), WAITS % STG)
t = copy(); add(t, STG, "\n## Gated inputs (awaiting sign-off)\n\n- irreversible: publish animately.co live\n")
row("P4 waiting: a pending gate on the staging note: his", read(t), WAITS % STG)
t = copy(); add(t, DEV, f"\n## Gated inputs (awaiting sign-off)\n\n- irreversible: publish animately.co live with FAQs item {FAQ}\n")
row("P4 waiting: a touching note's pending gate naming the id: his", read(t), ASKS % DEV)
t = copy(); sub(t, STG, "status: done", "status: gate-pending")
add(t, STG, "\n## Gated inputs (awaiting sign-off)\n\n- irreversible: publish animately.co live\n\n## Stops pass\n\n- 2026-12-15T00:00+00:00 his (gate 0123456789ab): his to sign\n")
row("P4 waiting: a standing his mark on a gate-pending staging note: his", read(t), WAITS % STG)
G1 = f"irreversible: publish animately.co live with the corrected 256KB resize FAQ answer (FAQs item {FAQ})"
row("P4 waiting: control: a gate naming only the FAQ id settles", read(copy(), G1), "system")
t = copy(); (t / "set-aside-row.md").write_text(f"---\ntags: [task]\nstatus: blocked\n---\n\n## Result (2026-12-18, Leg 1): set aside\n\n**Old value** (FAQs item {FAQ}, body): <p>Not usually.</p>\n")
row("P4 waiting: a set-aside row whose only Result line is its Old value: his", read(t, G1), LATE % "set-aside-row")
# the publish-verb rule: not one Webflow publish, so the live publish stays a fence word (P2's vault)
ONE = "not one Webflow publish"
for label, gate, want in (("a 2-hit gate", "irreversible: publish animately.co live with the pricing copy, and push the iOS app live", f"{ONE}; {ONE}"),
                          ("publish … and push … live", "irreversible: publish animately.co brighter-grey text and push the iOS app live", f"{ONE}; {ONE}"),
                          ("deploy … and publish … live", "irreversible: deploy the pricing API and publish animately.co live", ONE)):
    t = copy(base2)
    row(f"P4 verb: {label} is not one Webflow publish and keeps its fence word, the 12-10 yeses present",
        (read(t, gate), refuse(t, gate)), (want, f"fenced | an irreversible thing (live publish): {gate}"))
row("P4 verb: the release gate with its yes names a second act", read(copy(base2), G18 + ", and release the new pricing tier"), "names a second act (release)")
# the other fence words, each its own
for label, gate, word in (("a fence word beside a settled publish", G18 + ", and deploy the API to production", "to production"),
                          ("a live publish of no system", "irreversible: live publish of the FAQ fix only", "live publish"),
                          ("one hit holding two verbs", "irreversible: deploy and publish animately.co live with the brighter-grey text change", "live publish")):
    row(f"P4 fence: {label}", refuse(copy(base2), gate), f"fenced | an irreversible thing ({word}): {gate}")
# each change's unsettled reason, read once (P2's vault)
IDS, PUB_ = f"(FAQs item {FAQ}, Tools item {TOOLS})", "irreversible: publish animately.co live with "
NOREC = "no record of his on a done task that stages it settles it"
for label, gate, want in (("a word in no one clause of the signed line", PUB_ + "the small grey text size change on the pricing page", NOONE),
                          ("vague words only", PUB_ + "the staged changes", "too few words to trace"),
                          ("another chain's change with no reference", PUB_ + B, "another chain's change names no task or item"),
                          ("most, a quantifier no label covers", PUB_ + f"the FAQ answer that most GIFs compress under 256KB {IDS}", NOREC),
                          ("most large GIFs", PUB_ + f"the FAQ answer that most large GIFs fit 256KB {IDS}", NOREC),
                          ("every GIF", PUB_ + f"the FAQ answer that every GIF fits 256KB {IDS}", NOREC),
                          ("a number his record never says", PUB_ + f"the FAQ answer that large GIFs fit under 512KB {IDS}", NOREC),
                          ("an own-note record of a referenced change", PUB_ + f"a new FAQ item {IDS}", "he spoke about it on this task"),
                          ("a rider after a comma", G18 + ", and whatever else is staged", "an open-ended set of changes"),
                          ("a rider after a semicolon", G18 + "; any publish also ships whatever else is staged", "an open-ended set of changes")):
    row(f"P4 unsettled: {label}", read(copy(base2), gate), want)
# the live act's site: a change the act publishes live names animately.co or Webflow, itself or after its live
LIVE = "the live act names no Webflow site"
row("P4 live act: animately.co and the iOS app live, his newest yes to the iOS app: his", read(copy(base2), IOS), LIVE)
t = copy(base2); add(t, OWN, YES5)
row("P4 live act: the iOS app live, then a change on animately.co, each with his yes: his",
    read(t, "irreversible: publish the new iOS onboarding app live, with the cobalt footer gradient on animately.co"), LIVE)
t = copy(); add(t, OWN, YES5)
row("P4 live act control: the act's destination names the site after a cut: settles",
    read(t, "irreversible: publish the cobalt footer gradient (no staging) live to animately.co"), "system")
# the compact form: 8 changes of 60 `→` each, too long for one line in full
rec, HLD, PUB = R._run_record(), E["HLD"], E["PUB"]
COLS = ("amber", "cobalt", "crimson", "emerald", "indigo", "magenta", "saffron", "teal")


def fields(arrows):   # a Leg's closing fields (stage leg, whose undo names the old value) over 8 long changes
    ch, refs = [], []
    for i, c in enumerate(COLS):
        text = ("→" * 60 + " " if arrows else "") + (f"the {c} footer gradient beneath the testimonial carousel on the "
                                                     "annual plan landing view with rounded corners")
        task = f"{c}-footer-gradient-on-the-annual-plan-page"
        ch.append({"change": text, "task": task, "section": "Decisions (2026-12-02, launch grill)", "date": "2026-12-02",
                   "old": f"[[{task}]] Old value"})
        refs.append(f"{text} ([[{task}]], FAQs item {i + 1:02d}{'a' * 22})")
    stop = {"source": "gate", "key": "0123456789ab", "home": OWN, "kind": "irreversible", "task": OWN, "rollout": "pub",
            "text": "irreversible: publish animately.co live with " + ", ".join(refs), "project": "Demo"}
    return {**R._stops_base(stop, "signed", "his ruling"), "ruling": PUB, "where": HLD, "stage": "leg",
            **R._settled_fields(ch)}


def size(f):
    did, undo = R._stops_did_undo(f, base)
    return rec.line_bytes("cleared", {**f, "did": did, "undo": undo})


f = fields(True)
g = R._settled_fit(f, base, rec)
row("P4 compact: 8 changes of 60 → each fit as compact, each change ≤ 24, oldValue ≤ 300",
    (g.get("compact"), max(len(x["change"]) for x in g["settled"]) <= 24, 0 < len(g["oldValue"]) <= 300), "(True, True, True)")
row("P4 compact: the full line is over MAX_LINE, the fitted one within it", (size(f) > rec.MAX_LINE, size(g) <= rec.MAX_LINE),
    "(True, True)")
d1, d2 = R._stops_did_undo(g, base)[0], R._stops_did_undo(g, base)[0]
row("P4 compact: did, composed twice from the fitted fields, is the same, naming the changes by count",
    (d1 == d2, "; settled: 8 changes (its settled field)" in d1), "(True, True)")
a = fields(False)
row("P4 compact: an ASCII line within MAX_LINE comes back unchanged", (R._settled_fit(a, base, rec) == a, "compact" in a), "(True, False)")
PY
P4=$(OWN=$OWN STG=$STG P11=$P11 FUP=$FUP DEV=$DEV FAQ=$FAQ TOOLS=$TOOLS G18=$G18 B=$B IOS=$IOS HLD=$HLD PUB=$PUB \
     python3 "$TMP/p4.py" "$RR" "$TMP/base/Work/Tasks" "$TMP/base2/Work/Tasks" 2>&1); p4rc=$?
ok "$p4rc|$(printf '%s\n' "$P4" | grep -c "$(printf '\t')")" "0|88" "P4: one process reads every row"
while IFS="$(printf '\t')" read -r l g w; do [ -n "$w" ] && ok "$g" "$w" "$l"; done <<< "$P4"

echo "== P5 the Leg form"
LNOW=2026-12-19T00:00+00:00
G3="$G18, and the new pricing banner"
# leg <verb> [args]...: leg.py on the chain legc, from its launch folder ($LF, default $F)
leg() {
  out=$(cd "${LF:-$F}" && python3 "$LEG" "$@" --rollout "$T/legc.md" --tasks-dir "$T" --vault "$V" --now "$LNOW" \
        --session s1 2>"$TMP/err"); rc=$?; err=$(cat "$TMP/err")
}
lq() { q "$out" "$1"; }
# luse <name> [base]: a copy whose own task is the open row of the serial chain legc (no pending gate), launched from
# $LF, its Surfaces ext:webflow; lstart: Leg 1 begins and claims it (owner leg-1), unless NOSTART is set
luse() {
  use "$@"; rm -f "$T/pub.md"
  python3 - "$T" "${LF:-$F}" "$OWN" <<'PY'
import re, sys
T, F, own = sys.argv[1:]
p = f"{T}/{own}.md"
s = open(p).read().replace("status: gate-pending", "status: open").replace('rollout: "[[pub]]"', 'rollout: "[[legc]]"')
open(p, "w").write(re.sub(r"\n## Gated inputs \(awaiting sign-off\)\n\n(?:- .*\n)+", "\n", s))
open(f"{T}/legc.md", "w").write(
    "---\ntags:\n  - task\n  - rollout\nstatus: open\nprojects:\n  - \"[[Demo]]\"\ncaptured: 2026-12-01\nprotocol_version: 5\n"
    "shape: serial\nstart: unattended\nchain_copies: []\nsurfaces:\n  - \"ext:webflow\"\n---\n\n## Queue\n\n"
    "| # | Task | Launch | Surfaces |\n|---|---|---|---|\n"
    f"| 1 | [[{own}\\|{own}]] | `cc-demo` from `{F}` | `ext:webflow` |\n")
PY
  [ -n "${NOSTART:-}" ] || lstart
}
lstart() { leg begin --cwd "${LF:-$F}"; leg claim --task $OWN; }
# pub <gate>: the Leg's --publish on his publishing ruling (PR: another ruling)
pub() { R sign-ruling --task $OWN --publish "$1" --ruling "${PR:-$PUB}" --where "$HLD" --why 'the staged list' --now "$NOW" --gh-bin "$GH"; }
drop() { python3 -c 'import sys; p = sys.argv[1]; l = open(p).read().splitlines(True); open(p, "w").write("".join(l[:-1]))' \
           "$THREAD_EVENTS_DIR/cleared.jsonl"; }
began() { tail -2 "$THREAD_EVENTS_DIR/cleared.jsonl" | head -1; }
# same <line> <line>: whether two Cleared lines agree on every field but ts
same() { python3 -c 'import json, sys; a, b = (json.loads(x) for x in sys.argv[1:]); a.pop("ts"); b.pop("ts"); print(a == b)' "$1" "$2"; }

luse p5
ok "$(st $OWN status)|$(st $OWN owner)" "in_progress|leg-1" "P5: Leg 1 begins and claims the row"
pub "$G18"; C=$(last); K=$(q "$C" 'd["key"]')
ok "$rc|$(st $OWN status)|$(st $OWN owner)" "0|in_progress|leg-1" "P5: at the claim, --publish signs the 18 Dec gate; the Leg works on"
ok "$(grep -c -F -- "- $G18 (approved 2026-12-19, settled publish, signed by its Leg on his ruling)" "$T/$OWN.md")|$(grep -c -F -- "- 2026-12-19 Webflow publish signed by its Leg on his ruling: \"$PUB\" ($HLD); 2 settled change(s)" "$T/$OWN.md")|$(grep -c "^- 2026-12-19T00:00+00:00 signed (gate $K): the staged list$" "$T/$OWN.md")" \
  "1|1|1" "P5: it writes the Leg's approved line, one Notes line and one Stops pass entry"
ok "$(q "$(began)" '(d["act"], d["of"], d["stage"])')|$(q "$C" '(d["act"], d["stage"], d["project"], len(d["settled"]), d["oldValue"])')" \
  "('began', 'signed', 'leg')|('signed', 'leg', 'Demo', 2, '$OLD')" "P5: one pair, stage leg, with settled, oldValue and project"
ok "$(cat "$THREAD_EVENTS_DIR"/*.jsonl | grep -c '"gate-signed"')" 0 "P5: no gate-signed event: the Leg's row was never set aside"
has "$(q "$C" 'd["undo"]')" "none: put back the old value ($OLD) and publish again" "P5: its undo is the old value, published again"
has "$(q "$C" 'd["did"]')" "on his ruling at $HLD (for its Leg to publish now)" "P5: its did is true when it is signed, before the publish"
B0=$(snap); pub "$G18"; ok "$rc|$out|$(snap)" "0|$OWN: publish already signed [no-change]|$B0" "P5: a second run is no-change"
R sign-ruling --task $OWN --unsign --why 'he keeps it' --now "$NOW" --gh-bin "$GH"
ok "$rc|$(snap)" "1|$B0" "P5: --unsign refuses a Leg's publish, nothing written"
has "$err" "[[$OWN]]'s publish was signed by its Leg, which no verb unsigns: none: put back the old value" "P5: … naming its none: undo"
R sign-ruling --task $OWN --publish "$G18" --precedent other --ruling "$PUB" --where "$HLD" --why w --now "$NOW" --gh-bin "$GH"
ok "$rc|$(snap)" "2|$B0" "P5: --publish beside --precedent is usage"

# mid-work: the staged list grew past what he settled
luse p5-mid; B0=$(snap); pub "$G3"
ok "$rc|$(snap)" "1|$B0" "P5 mid-work: a third, unsettled change is refused, nothing written"
has "$err" "a live publish of webflow: new pricing banner is not settled" "P5 mid-work: … naming the change"
leg set-aside --task $OWN --kind gate --gate "$G3" --mid-work --revert --reason "unsettled publish: x"
ok "$rc|$(snap)" "2|$B0" "P5 mid-work: --revert beside a gate set-aside is usage, nothing written"
leg set-aside --task $OWN --kind gate --gate "$G3" --mid-work --reason "unsettled publish: ${err#ERROR: }"
ok "$rc|$(lq '(d["status"], d["reverted"], d["standing"])')|$(st $OWN status)|$(st $OWN leg_standing)" \
  "0|('gate-pending', [], ['ext:webflow'])|gate-pending|[\"ext:webflow\"]" \
  "P5 mid-work: set aside --mid-work, the row's place stands (ext:webflow), nothing reverted"
luse p5-twin; leg set-aside --task $OWN --kind gate --gate "$G3" --reason "unsettled publish"
ok "$rc|$(st $OWN leg_standing)" "0|[]" "P5 mid-work control: the same set-aside without --mid-work releases the row's places"
# Row B: launched from a git checkout and worked in its Chain copy, a Task: commit there after the claim
RB="$TMP/rb"; mkdir -p "$RB"; git init -q "$RB"; echo base > "$RB/a.txt"; git -C "$RB" add -A; git -C "$RB" commit -qm base
git -C "$RB" remote add origin https://github.com/o/rb.git; git -C "$RB" update-ref refs/remotes/origin/master HEAD
NOSTART=1 LF=$RB luse p5-git; LF=$RB leg copies; CB="$THREAD_CHAIN_COPY_DIR/rb-legc"
LF=$CB lstart; echo banner > "$CB/banner.txt"; git -C "$CB" add -A; git -C "$CB" commit -qm "stage the banner" -m "Task: [[$OWN]]"
HEAD0=$(git -C "$CB" rev-parse HEAD)
LF=$CB leg set-aside --task $OWN --kind gate --gate "$G3" --mid-work --reason "unsettled publish"
ok "$rc|$(lq '(d["reverted"], [k["why"] for k in d["kept"]])')|$(git -C "$CB" rev-parse HEAD)|$(st $OWN leg_standing)" \
  "0|([], ['a gate set-aside reverts nothing'])|$HEAD0|[\"repo:$RB//banner.txt\", \"ext:webflow\"]" \
  "P5 mid-work in a Chain copy: nothing reverted, HEAD as it was; the commit's file and the row's place both stand"

# re-runs: a run cut after its note write closes by --finish, or by running --publish again
luse p5-cut; pub "$G18"; DROP=$(last); drop
R stops-record --finish --key "$K" --home $OWN --now "$NOW" --gh-bin "$GH"
ok "$rc|$(same "$(last)" "$DROP")" "0|True" "P5: a began left open is closed by stops-record --finish, the same line"
luse p5-again; pub "$G18"; DROP=$(last); drop; pub "$G18"
ok "$rc|$(same "$(last)" "$DROP")|$(grep -c "signed (gate $K)" "$T/$OWN.md")" "0|True|1" \
  "P5: … and by running --publish again, the note written once"
# cut runs close the same: 8 long changes, ASCII (one full line) and with 60 → each (over MAX_LINE in full, so compact;
# short links, so more of its clauses fit its capped fields)
for v in "0 180 False" "1 40 True"; do
  set -- $v
  luse "p5-a$1"; G8=$(mk8 "$1" "$2"); pub "$G8"; A=$(last)
  luse "p5-b$1"; G8=$(mk8 "$1" "$2"); pub "$G8"; DROP=$(last); BEG=$(began); drop
  R stops-record --finish --key "$(q "$DROP" 'd["key"]')" --home $OWN --now "$NOW" --gh-bin "$GH"
  ok "$rc|$(same "$(last)" "$A")|$(same "$(last)" "$DROP")|$(q "$BEG" '"compact" in d')$(q "$A" '"compact" in d')$(q "$(last)" '"compact" in d')" \
    "0|True|True|$3$3$3" "P5 cut run ($([ "$1" = 1 ] && echo '60 → each' || echo ASCII)): --finish writes the line the run would have, compact $3 on all three"
done

# --publish's own refusals, each exit 1 with nothing written (mid-work's third change above is its one _pass_refusal
# refusal: P2, P3 and P4 read the rest)
luse p5-no; cp "$T/$OWN.md" "$TMP/own.md"; cp "$T/legc.md" "$TMP/legc.md"
B0=$(snap); pub 'irreversible: publish the post live'; ok "$rc|$(snap)" "1|$B0" "P5 refused: not one Webflow publish, nothing written"
has "$err" "not one Webflow irreversible: publish" "P5 refused: not one Webflow publish: its why"
B0=$(snap); PR='Publish whatever is staged, any time.' pub "$G18"; ok "$rc|$(snap)" "1|$B0" "P5 refused: a quote not in --where"
# each vault edit is refused, then put back
put() { cp "$TMP/own.md" "$T/$OWN.md"; cp "$TMP/legc.md" "$T/legc.md"; }
refuse() { B0=$(snap); pub "$G18"; ok "$rc|$(snap)" "1|$B0" "P5 refused: $1, nothing written"; has "$err" "$2" "P5 refused: $1: $2"; put; }
fm $OWN owner lachy; refuse 'a row no Leg owns' 'only the Leg that claimed it signs its publish'
fm legc shape parallel; refuse 'a parallel rollout' 'is no serial chain'
fm legc paused 2026-12-18T00:00+00:00; refuse 'a paused rollout' 'is paused'
sec $OWN '## Gated inputs (awaiting sign-off)' "- $G18"; refuse 'a pending gate section' 'a pending gate'
sec $OWN '## Stops pass' "- 2026-12-18T00:00+00:00 his (gate $K): his to sign"; refuse 'his newest Stops pass word' 'a Stops pass mark of his stands on this task'
sec $OWN '## Stops pass' "- 2026-12-18T00:00+00:00 overturned (gate $K): he keeps it"; refuse 'an overturned signature' 'the newest Stops pass word on this gate is overturned'
pub "$G18"; ok "$rc" 0 "P5 refusals' control: the same copy, put back, signs"

echo
[ "$fail" = 0 ] && echo "ALL PASS" || { echo "SOME FAILED"; exit 1; }
