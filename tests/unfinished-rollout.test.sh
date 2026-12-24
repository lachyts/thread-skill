#!/usr/bin/env bash
# At most one unfinished rollout per repo (schedule § 0; ADR 0027, ADR 0030 decision 1), and the supersede that
# carries a rollout's unlanded tasks into its successor:
#   C1-C27  skills/_shared/scripts/unfinished-rollout.py check: none / supersede / interrupted / file / refuse; C11p a
#           note not at protocol_version 5 is refused, no longer migrated (p58-10, ADR 0030 as amended 2026-12-01)
#   C28-C29 an approved queue (p30-4; vault-grammar § Approved queue) whose only marks are the Chorus Stage's ended room
#           stops reads as never started (reconcile-rollout.py approved_unrun): superseded, and paired as an interrupted
#           supersede; with a standing room stop, a hard pause's line, no on_merge or no hold_until it has run, so this
#           project's check joins it (ADR 0078 d6)
#   U1-U3   a rollout awaiting sign-off (ADR 0034: `paused_for: sign-off`) is unfinished, and its refusal names the
#           sign-off path (another project's) or the sign-off path beside --regenerate (this project's)
#   K1-K5   skills/execute/scripts/reconcile-rollout.py carry: preview, refusals (an open --from not at protocol 5
#           among them, p58-10), per-field writes with no legacy stamp mapped, re-runs, and the refusal of a prior that
#           holds an undecided RACE or UNVERIFIED
#   K5b     carry refuses a prior that holds an unacked git-env trip until its ack line (p14-6)
#   K5c     carry refuses a prior that holds an unacked Lane hold until `lane-ack` (p29-7, ADR 0048)
#   K7      carry prints an `order` line per clause of the prior's prose that orders two carried tasks (p17-2),
#           and again on a re-run while the prior is open (its tasks already on the new note), never once it closed
#   K8      carry previews and copies the prior's rollout-scope `hold_until` (p30-3): verbatim, once, a different
#           one on the new note kept with a WARN
#   K9      carry takes an approved queue whose only marks are ended room stops (p30-4, approved_unrun); a plain
#           one, a standing room stop or a pause_requested still refuse
#   I1-I7   § 0's interrupted finish, then a cancel: the incomplete note (reconcile-rollout.py incomplete) is
#           refused by `next`, reported by `status` and the check, until a completed supersede closes it.
#   I8      § 0's interrupted finish after step 6's carry already ran still prints the prior's `order` lines (p17-2)
#   I9      after step 7's end, `next` still refuses N while P is open beside it, naming step 7.5
#   R1-R7   unfinished-rollout.py running: land.sh's primary-checkout hold (ADR 0031), never a snapshotted rollout (R5, ADR 0043),
#           never an approved queue whose only marks are ended room stops (R6, p30-4), never a stuck serial chain with no
#           Queue row running (R7, ADR 0060 d1 as ADR 0066's 2026-11-05 amendment carries it), an unreadable one counted
#           with a WARN
#   S1-S16  shapes (ADR 0040, p24-2): the parallel check skips serial notes and refuses a run rooted in place in a
#           checkout a live serial chain works, before any supersede (S2c), naming whose note it is in each remedy
#           (S9), never a clone root beside an in-place chain (S13, ADR 0042), a reach-only chain's launch checkout
#           included (S16); the serial check (`--shape serial --surface <token>... [--checkout <dir>]...`) schedules a
#           chain over a live chain's surface with a takes-turns WARN (ADR 0067 d4), a chain in a checkout another
#           works with a works-too WARN, refuses only an unfinished parallel rollout's Project root (a --checkout entry
#           meeting it too, S15) and supersedes nothing; tokens compare literally (realpath and the vault mapping
#           only), save a checkout nested inside another by path, a separate repo, which never meets the outer one
#           (S14, p33-3)
#   X1-X15  a stuck rollout holds only what it waits on (ADR 0060, p33-2): a stuck chain's done rows' surfaces are
#           released (X1) while its set-aside and held rows' stay held (X2, X6, X7: a takes-turns WARN, never a
#           refusal), and every other chain state, an empty or malformed unlanded cell, holds the whole claim (X3-X5);
#           the parallel check's 2b reads the same
#           hold (X8), and never refuses on a set-aside row never begun (X8n, p71-2); a resuming chain waits its turn on
#           the chain scheduled on its released place, never the reverse (X9); a parallel rollout awaiting sign-off or halted on its set-asides releases its root to serial
#           chains only (X10, D5); the `hold` verb (X11); a resuming parallel rollout (X12); a chain whose
#           `surfaces:` reads as any holds only its unlanded rows' cells against a resume (X13); a resuming chain against a
#           parallel rollout's root: held while a call is in flight, paused or halted included, never by one idle and
#           paused or halted (X14; P41-3: a surface wait's marker releases it while idle, unless a call its marker lists
#           is in flight or an Integration has begun, an unreadable marker never, and a chain on an engine snapshot from
#           before P41-3 reads the old rule); the release WARNs and both --resume reads keep the nested-checkout rule
#           (X15, p33-3)
#   X16     check --surface-wait (P41-3; execute § 4.5 *Surface re-check*): the marker its refusal writes (a), deletes on a
#           pass (b), cannot delete (c) or write (d), an unanswered run (e), since carried (f), the deadline inside chain_hold
#           (g), --running required (h), exit 5 while a chain on a pre-P41-3 engine snapshot reaches the root (i-m),
#           legacy_reach (n), the exact run order (o) and a wikilinked --running entry, stored and read as its slug (p)
#   T1-T16  a resuming chain's order (ADR 0067 d4, rank-led by d9): a chain that has begun before one that has not, then
#           the estate rank, then the first to begin, slug order breaking ties, said as such (T1-T6); ADR 0060's yield, toward a later chain
#           only when it is free to run, so no cycle forms (T7, T11, T14 with three chains), a stuck chain working no
#           checkout (T7, T15: S3's released WARN holds at resume); for chains that work a checkout in place, the waits
#           at checkout level (T3, T5) and on another chain's open Leg in a checkout this one's next Leg works (T8, T9,
#           T10) or on a place it writes (T16), a take-over only on that (T10), a stalled chain no open Leg (T12); an
#           unreadable resuming chain is exit 2 (T13); two chains that both work in Chain copies (`chain_copies:`, ADR
#           0067 d2) meet only file to file: no checkout-level wait (T3c, T5c, T8c, T9c), the vault file waits kept (T16c,
#           T14c), a code file between them met at claim by rank instead (T1c, ADR 0067 d9), and one in place keeps the
#           checkout turn (T3m, T8m); S15c: a copied live chain gives no works-too WARN;
#           a copy chain's done row holds its cell until leg.py land stamps it (`pending`, ADR 0067 d3), a complete
#           chain with one is no ceremony WARN, and a parallel resume meets only rows not yet done (`undone`) (T17c)
#   T18     the order is rank-led (ADR 0067 d9) for chains in place: a stamped chain before an unstamped one in its
#           tier (T18a), a chain that has begun before a never-begun one whatever its stamp (T18b), the first to begin
#           among begun unstamped chains (T18c), the earlier `captured:` among never-begun ones, then slug (T18d)
#   T19     two copied chains (ADR 0067 d9): ADR 0060's yield still comes first, ahead of rank (T19a); an `any` meeting
#           still waits at begin (T19b); a code file with the holder's Leg open meets at claim, not begin (T19c); (O)'s
#           holder half: an earlier holder with no open Leg holds a later chain's begin, never the reverse (T19d), and
#           a later chain held so is no free chain to yield to (T19e); a bare `repo:<toplevel>` cell on a stuck chain's
#           set-aside row stands only an in-place peer, never another copied chain's begin, by the earlier-ward or the
#           later-ward yield, while a bare path in no checkout still does (T19f, T19g, ADR 0075 d4); two chains that
#           each publish webflow live (`ext:webflow`, p60-4) hold one publisher at a time at begin, the holder's Leg
#           open or not (T19h)
#   WL1-WL18 `waiting`, the Waiting list (ADR 0076); WL9 an open Leg's lapsed lease frees its place and lists its
#           chain with the take-over prompt (P36-15); WL11 a parallel rollout in a surface wait (P41-3); WL12 what it
#           reads after a begin wait (P41-3): a successor of a started hand-over still off the list, its place counted;
#           WL15 LEG_LEASE_LAPSE checked at load (RR_NAMES); WL16 the room and next read the budget (p57-6); a
#           passed-over row's held_on and held_since (p71-3): a holder at work (WL4), an idle one's set-aside and its
#           fail-soft read when gated_inputs.py will not load (WL17), a merge hold's pool with no gh run, and a
#           mark (WL18)
#   LH4     a Lead hand-over (p55-5, ADR 0085 d5): the state line `handing over since`, its Project root kept (the
#           `leads` row and the needs-you item are skills/execute/tests/reconcile-rollout-hand-over-leads.test.sh's)
#   NY1-NY17 `needs-you` (p48-1): every open needs-you item as one list: each gate kind verbatim, a spend gate the
#           standing approval signs never listed (its limit and month line read as approve-gates --standing reads them),
#           a gate-pending task with no gate listed as one item (fail closed), a set-aside only a person moves on (a
#           parallel one's Human fix, a chain's every one, a Leg preflight's as a sign-in), a hold_until or merge hold
#           that waits on him, a row schedule left out for a sign-in (its section pinned to schedule's S3.7, S4 and S6);
#           each drops out once signed, handed back, released or taken; an archived or done rollout never read; an
#           unreadable note's WARN carried in the JSON's warns (NY12); each limit's own month line (NY13, p48-2);
#           (NY14, p52-2) a Felt check on a landed task, its rollout archived, and a carried fix's try-again, with the
#           exact command naming this tree's reconcile-rollout.py and the tasks dir read; (NY15, p47-16) a merge
#           setting changed for you, on a live rollout's task, an archived rollout note, an archived task note and a
#           loose note, never one in another folder: the repair act only for a live rollout, else the exact commands
#           (run verbatim), dropping out once dismissed or restored; the owner, since and why of the stops
#           tests/needs-you-owner.test.sh's vault holds none of (p71-3): a hold_until (NY7), each left-out reading
#           (NY9) and a Felt check to try again (NY14); NY16 a serial set-aside's since from its Leg log line, and its
#           block stamp, with one WARN, when leg.py will not load; NY17 (p67-2) a row a hands-on step holds and its
#           dependants, his the day the line is written, their stop cards (Done on the row's own, a fold, another
#           project's dependant's card), freed once a done bullet names the step (stop-cards' and stops' freed[]), and
#           the exit and the text rule
#   W1-W3   one walk of the vault per check process (p41-2): a resume, a serial and a parallel check each walk the
#           tasks dir once with the CLI's verdict; _scan over the shared walk keeps its read, and off it walks afresh
#   J1-J10  this project's running rollout is joined (ADR 0078 d6): the check's `join`, the verb's rows, File-sets,
#           stamps, re-runs, refusals, WARNs, holds and a concurrent replay; J1b an Engine catch-up (p54-14) is joined
#   J11-J15 a never-started note a lead holds (a Run record lead-entry, a valued started_unattended:) is joined, with or
#           without --regenerate (p74-4); one nobody holds, `start: unattended` alone, an approved queue, a paused or an
#           incomplete one keep the refusal or supersede, the second read keeps its own join, and an unreadable record
#           reads as no hold
#   N1-N7   check --after-none (p65-3): schedule step 6's second read joins a note of this project written since § 0
#           read none, never supersedes, files or finishes
#   D1-D3   a task taken out of a rollout whose step 7 ended (repair's `defer`, a gate dropped late, with or
#           without its `## Queue` row) never wedges the queue, started or not.
#   P1-P13  two projects' parallel rollouts share a repo, each in its own clone (ADR 0064, p33-4): check's step 2c
#           refuses another project's rollout on this run's checkout (its clone, or that clone's in-place twin) and
#           drops one in its own clone with a WARN (P1-P5); the `clone` verb picks the default clone, this project's
#           `<T>-<slug>-rollout`, or refuses, with reuse by recorded root and every clone-name collision (P6-P8j); a
#           resume meets another project's rollout in its own clone, by the tie rule (P9-P10); `branches`, its
#           `unslug` lines included (P11, P11b);
#           hold's why (P12); usage (P13).
# Temp vaults, temp git repos with literal origin URLs (only `git remote get-url` reads them) and a stub gh.
# No vault, no network. bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")/.."
. tests/lib/assert.sh
. tests/lib/rollout-fixtures.sh   # away_file
unset $(git rev-parse --local-env-vars)   # git's own list of repo-local vars (GIT_DIR & co.)
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
root=$(pwd -P)
CHECK="$root/skills/_shared/scripts/unfinished-rollout.py"
LEGPY="$root/skills/execute/scripts/leg.py"   # T17c reads leg.py status's hold
RR="$root/skills/execute/scripts/reconcile-rollout.py"
TPL="$root/skills/schedule/rollout-template.md"

TMP=$(mktemp -d) || { echo 'FAIL - mktemp'; exit 1; }
TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
# An absent parallel_ceiling resolves through rollout-settings.py (~/.config/thread/rollouts.toml, p15-4): every
# call that reaches it runs with HOME=$EH, an empty dir, so only the built-in applies and the operator's file never does.
# Its one fresh Away file (p28-1, execute away.md), its Away cap 99 never binding (p29-8), runs each rollout to its own
# ceiling, never the Trickle or the Away cap; nx reads the real clock (no --now), so the file is written now and stays
# fresh for the suite's run.
EH="$TMP/settings-home"; mkdir -p "$EH"; away_file "$EH" "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # the Run record (run_record.py, ADR 0032) stays in temp
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)

hasnt() { case "$1" in *"$2"*) ok n y "$3";; *) ok y y "$3";; esac; }

S=""; T=""; R=""
DEMO='projects: ["[[Demo]]"]'
PAUSED='paused: 2026-09-30T10:00+00:00'
# scen <name> — a fresh vault (tasks dir $T) and the target repo $R (origin github.com/demo/repo)
scen() {
  S="$TMP/$1"; T="$S/vault/Work/Tasks"; R="$S/repo"; mkdir -p "$T"
  mkrepo "$R" https://github.com/demo/repo.git
  echo "== $1"
}
# mkrepo <dir> <origin-url | -> — a git repo whose origin is that URL ("-": a plain dir, no git)
mkrepo() { mkdir -p "$1"; [ "$2" = "-" ] && return 0; git -c init.defaultBranch=main init -q "$1" && git -C "$1" remote add origin "$2"; }
# mkro <path under $T> <Project root | -> [frontmatter lines...] — a rollout note at status $ST (default open) and
# protocol_version $PV (default 5); $BODY is appended to its body
mkro() {
  local f="$T/$1" rp="$2"; shift 2
  mkdir -p "$(dirname "$f")"
  { printf -- '---\ntags: [task, rollout]\nstatus: %s\nprotocol_version: %s\n' "${ST:-open}" "${PV:-5}"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\n'
    [ "$rp" = "-" ] || printf 'Project root: `%s`\n' "$rp"
    printf '\n%s\n' "${BODY:-}"; } > "$f"
}
# mkt <path under $T> <rollout slug | -> <status | -> [frontmatter lines...] — a task note
mkt() {
  local f="$T/$1" ro="$2" st="$3"; shift 3
  mkdir -p "$(dirname "$f")"
  { printf -- '---\ntags: [task]\n'
    [ "$st" = "-" ] || printf 'status: %s\n' "$st"
    [ "$ro" = "-" ] || printf 'rollout: "[[%s]]"\n' "$ro"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nbody\n'; } > "$f"
}
# chk [args...] -> $out (stdout), $err (stderr), $rc
chk() { python3 "$CHECK" check --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
# carry [args...] -> $out, $err, $rc. HOME is pinned to an empty dir, so no operator file reaches a carry.
carry() { HOME="$S/carry-home" python3 "$RR" carry --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
fm() { grep -m1 "^$2:" "$T/$1" || echo "<none>"; }   # fm <path under $T> <key> — the frontmatter line
# fmset <path under $T> <key> <value | -> — reconcile-rollout.py's Note.set (or, for "-", Note.remove), as
# schedule's frontmatter stamps
fmset() {
  python3 - "$RR" "$T/$1" "$2" "$3" <<'PY'
import importlib.util, sys
from pathlib import Path
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
note = rr.Note(Path(sys.argv[2]))
note.remove(sys.argv[3]) if sys.argv[4] == "-" else note.set(sys.argv[3], sys.argv[4])
note.save()
PY
}
# closeout <prior> <new> — step 7.5: stamp the prior note done + superseded_by, then move it to Archive/Rollouts/
closeout() { fmset "$1.md" status done; fmset "$1.md" superseded_by "\"[[$2]]\""; mkdir -p "$T/Archive/Rollouts"; mv "$T/$1.md" "$T/Archive/Rollouts/"; }
# render <slug> <prior slug | -> <queue rows> — the rollout template rendered as $T/<slug>.md for $R, its
# `supersedes:` uncommented to name the prior slug (none for "-")
render() {
  python3 - "$TPL" "$T/$1.md" "$R" "$2" "$3" <<'PY'
import sys
tpl, out, repo, prior, rows = sys.argv[1:]
vals = {
    "MAX_ITERATIONS": "3", "MAX_REVIEW_ROUNDS": "4", "MAX_PLAN_ROUNDS": "3", "PARALLEL_CEILING": "4",
    "PROJECT_NAME": "Demo", "DATE": "2026-10-01", "VERIFIER": "make test", "REPO_PATH": repo,
    "ROLLOUT_SLUG": out.rsplit("/", 1)[1][:-3], "THREAD_LINE": "",
    "QUEUE_TABLE": "| # | Task | Scope | Mode |\n|---|---|---|---|\n" + rows,
    "QUEUE_RATIONALE": "Carried in their old order.", "FILE_SETS": "- d: src/a.py",
    "KNOWN_BASELINE_FAILURES": "none", "POST_ROLLOUT_ITEMS": "none",
}
text = open(tpl).read()
for k, v in vals.items():
    text = text.replace("{{%s}}" % k, v)
if prior != "-":
    text = text.replace("# supersedes:", "supersedes:", 1).replace('"[[<prior-rollout-slug>]]"', f'"[[{prior}]]"', 1)
open(out, "w").write(text)
PY
}
row() { printf '| %s | [[%s\\|%s]] | single-file | %s |' "$1" "$2" "$2" "$3"; }   # row <n> <slug> <mode>
# nx <rollout slug> -> $out, $err, $rc — reconcile-rollout.py next --dry-run (the queue's start call)
nx() { HOME="$EH" python3 "$RR" next --rollout "$T/$1.md" --tasks-dir "$T" --dry-run > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
# inc <rollout slug> — status's `incomplete` field
inc() { HOME="$EH" python3 "$RR" status --rollout "$T/$1.md" --tasks-dir "$T" | python3 -c 'import json,sys; print(json.load(sys.stdin)["incomplete"])'; }
sums() { (cd "$T" && find . -name '*.md' -type f | LC_ALL=C sort | while read -r f; do printf '%s %s\n' "$f" "$(cksum < "$f")"; done); }
# step7end <rollout slug> — schedule step 7's last write: the `incomplete: true` the note was born with (step 6) removed
step7end() { fmset "$1.md" incomplete -; }
# starts — the `start` list of the last nx call's JSON
starts() { printf '%s' "$out" | python3 -c 'import json,sys; print(json.load(sys.stdin)["start"])'; }
sum1() { cksum < "$T/$1"; }

# ── C1-C2: nothing unfinished on this repo ───────────────────────────────────────────────────────────
scen c1
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "none|0" "C1: an empty vault prints none"

scen c2
mkrepo "$S/other" https://github.com/demo/other.git
mkro ro-x.md "$S/other" "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "none|0" "C2: a rollout on another path and origin is not this repo's"

# ── C3-C6: one unfinished rollout ─────────────────────────────────────────────────────────────────────
scen c3
mkro ro-p.md "$R" "$DEMO" "$PAUSED"
mkt t1.md ro-p in_progress 'owner: execute-old'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "C3: this project's paused rollout + --regenerate -> supersede"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-p|3" "C4: the same without --regenerate refuses"
has "$err" "--regenerate" "C4: stderr names --regenerate as the remedy"

scen c5
mkro ro-p.md "$R" "$DEMO"
mkt t1.md ro-p in_progress 'owner: execute-live'
for flag in "" --regenerate; do
  chk --repo "$R" --project Demo $flag
  ok "$out|$rc" "join ro-p|0" "C5: this project's rollout that has run and is not paused is joined (ADR 0078 d6) (${flag:-no flag})"
  hasnt "$err" "this run would have taken" "C5: … a join is no refusal: no would-take line (${flag:-no flag})"
done
has "$err" "WARN: --regenerate not applied: [[ro-p]] has run and is not paused (its task t1 carries owner: execute-live)" \
  "C5: with --regenerate, a WARN says it was not applied, with the never-started reason"
chk --repo "$R" --project Demo
hasnt "$err" "--regenerate not applied" "C5: … and without --regenerate there is no such WARN"

scen c6
mkro ro-o.md "$R" 'projects: ["[[Other]]"]' "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse ro-o|3" "C6/P1: another project's paused rollout on this run's checkout refuses"
has "$err" "runs from $R, which this run would share" "C6/P1: stderr names the shared checkout (ADR 0064: each project its own clone)"
# U3: an ordinary pause gets the shared-checkout line, with no sign-off wording.
ok "$err" "[[ro-o]] (Other; paused 2026-09-30T10:00+00:00) runs from $R, which this run would share (its clone, or that clone's in-place twin): two projects' rollouts on one repo each take their own clone (ADR 0064): re-run /thread:schedule Demo, whose § 0 resolves this project's clone" "U3: C6's stderr is the shared-checkout line"
hasnt "$err" "sign-off" "U3: … and names no sign-off"

# ── U1-U2: a rollout awaiting sign-off (ADR 0034) ─────────────────────────────────────────────────────
SIGNOFF='paused_for: sign-off'
scen u1
mkro ro-o.md "$R" 'projects: ["[[Other]]"]' "$PAUSED" "$SIGNOFF"
mkt t-gate.md ro-o gate-pending 'owner: execute-old'
mkt t-done.md ro-o done
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse ro-o|3" "U1: another project's rollout awaiting sign-off refuses"
has "$err" "awaiting sign-off since 2026-09-30T10:00+00:00" "U1: stderr names the sign-off pause"
has "$err" "[[t-gate]]" "U1: stderr names the waiting task"
has "$err" "runs from $R, which this run would share" "U1: … on this run's checkout (ADR 0064)"
# U1b: a --tasks run sharing no project keeps the old rule, and its remedy names the sign-off path
mkt x1.md - open
chk --repo "$R" --tasks x1 --regenerate
ok "$out|$rc" "refuse ro-o|3" "U1b: a --tasks run sharing no project still refuses it"
has "$err" "/thread:execute [[ro-o]]" "U1b: stderr names the sign-off path's execute"
has "$err" "/thread:repair [[ro-o]]" "U1b: stderr names /thread:repair to defer"
has "$err" "at most one unfinished rollout per repo and project" "U1b: stderr names the one-per-repo-and-project rule"

scen u2
mkro ro-p.md "$R" "$DEMO" "$PAUSED" "$SIGNOFF"
mkt t-gate.md ro-p gate-pending 'owner: execute-old'
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-p|3" "U2: this project's rollout awaiting sign-off refuses without --regenerate"
has "$err" "--regenerate" "U2: stderr names --regenerate"
has "$err" "the waiting tasks carry still gate-pending" "U2: … that the waiting tasks carry gate-pending"
has "$err" "sign off, then /thread:execute [[ro-p]]" "U2: … and the sign-off path"
has "$err" "awaiting sign-off since 2026-09-30T10:00+00:00: [[t-gate]]" "U2: its state names the waiting task"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "U2: with --regenerate it supersedes (eligibility unchanged)"

# ── C7-C8: repo identity ──────────────────────────────────────────────────────────────────────────────
scen c7
mkrepo "$S/clone" git@github.com:Demo/Repo.git
mkro ro-p.md "$S/clone" "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "C7: a second clone (ssh origin vs https, case-folded) is the same repo"
mkdir -p "$S/links"; ln -s "$R" "$S/links/repo"
mkro ro-p.md "$S/links/repo" "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "C7: a symlinked Project root matches by realpath"

scen c8
mkro ro-p.md "$S/gone" "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "none|0" "C8: a Project root that does not exist here is not counted"
has "$err" "ro-p: Project root $S/gone is not a git repo with an origin here: matched on its path only" "C8: … and WARNs"
mkrepo "$S/plain" -
mkro ro-p.md "$S/plain" "$DEMO" "$PAUSED"
chk --repo "$S/plain" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "C8: a plain non-git --repo still matches a rollout naming the same dir"
has "$err" "WARN: --repo $S/plain is not a git repo with an origin here: matched on its path only" "C8: … and WARNs for --repo"

# ── C9-C11: what is unfinished, and what counts as never started ─────────────────────────────────────
scen c9
ST=done mkro ro-done.md "$R" "$DEMO"
mkro Archive/Rollouts/ro-old.md "$R" "$DEMO"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "none|0" "C9: a done root rollout and an archived open one are not unfinished"

scen c10
mkro ro-p.md "$R" "$DEMO"
mkt t1.md ro-p open; mkt t2.md ro-p open
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "C10: a never-started rollout is eligible"

scen c11
mkro ro-p.md "$R" "$DEMO"
mkt t1.md ro-p review 'pr: https://github.com/demo/repo/pull/1' 'started: 2026-09-30T10:00+00:00' 'ready: 2026-09-30T11:00+00:00'
mkt t2.md ro-p done 'merged: 2026-09-30T12:00+00:00'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "C11: task status and started:/ready:/merged: never count as started"
for v in "task owner:" "task integrating:" "## Pause log" "pause_requested: true"; do
  mkro ro-p.md "$R" "$DEMO"
  mkt t1.md ro-p review 'pr: https://github.com/demo/repo/pull/1'
  case "$v" in
    "task owner:") mkt t1.md ro-p review 'pr: https://github.com/demo/repo/pull/1' 'owner: execute-x' ;;
    "task integrating:") mkt t1.md ro-p review 'pr: https://github.com/demo/repo/pull/1' 'integrating: 2026-09-30T13:00+00:00' ;;
    "## Pause log") BODY=$'## Pause log\n\n- 2026-09-30 paused' mkro ro-p.md "$R" "$DEMO" ;;
    "pause_requested: true") mkro ro-p.md "$R" "$DEMO" 'pause_requested: true' ;;
  esac
  chk --repo "$R" --project Demo --regenerate
  if [ "$v" = "pause_requested: true" ]; then
    ok "$out|$rc" "refuse ro-p|3" "C11: $v marks the rollout as run, and a draining one is refused (never joined)"
    has "$err" "is pausing" "C11: … its remedy says it is pausing"
  else
    ok "$out|$rc" "join ro-p|0" "C11: $v marks the rollout as run (not paused: joined, ADR 0078 d6)"
  fi
done
# C11p (p58-10; ADR 0030, amended 2026-12-01): a note not at protocol_version 5 is no longer migrated. Never started,
# paused, paired with a fresh N or beside another note, it is refused, never superseded, joined or paired as
# `interrupted`; its line states the version it read (never "before the queue" for a value above 5) and names
# `status: dropped` for its open tasks, and the would-take line stays last. Row: label|version read|refused slugs.
rm -f "$T/t2.md"; mkt t1.md ro-p open; mkt open1.md - open "$DEMO"
for row in "3 never started|3|ro-p" "3 paused|3|ro-p" "absent|none|ro-p" "6|6|ro-p" "3 paired with a fresh N|3|ro-n,ro-p" \
    "3 beside another unfinished note|3|ro-p,ro-q"; do
  label=${row%%|*}; rest=${row#*|}; v=${rest%%|*}; want=${rest#*|}
  rm -f "$T"/ro-*.md
  case "$label" in
    "3 never started") PV=3 mkro ro-p.md "$R" "$DEMO" 'wave_1_dispatched: 2026-09-29' 'merged_through_wave: 2' ;;
    "3 paused") PV=3 mkro ro-p.md "$R" "$DEMO" "$PAUSED" ;;
    absent) mkro ro-p.md "$R" "$DEMO"; sed -i.bak '/^protocol_version:/d' "$T/ro-p.md"; rm -f "$T/ro-p.md.bak" ;;
    6) PV=6 mkro ro-p.md "$R" "$DEMO" ;;
    "3 paired"*) PV=3 mkro ro-p.md "$R" "$DEMO" "$PAUSED"; mkro ro-n.md "$R" "$DEMO" 'supersedes: "[[ro-p]]"' ;;
    "3 beside"*) PV=3 mkro ro-p.md "$R" "$DEMO" "$PAUSED"; mkro ro-q.md "$R" "$DEMO" ;;
  esac
  flags="--regenerate"; case "$label" in "3 paired"*) flags="--regenerate -" ;; esac
  for flag in $flags; do
    [ "$flag" = "-" ] && flag=""
    chk --repo "$R" --project Demo $flag
    ok "$out|$rc" "refuse $want|3" "C11p [$label${flag:+ $flag}]: refused, never superseded, joined or paired"
    has "$err" "is at protocol_version $v, not the protocol_version 5 queue this engine runs" "C11p [$label${flag:+ $flag}]: … stating the version read"
    has "$err" '`status: dropped` to free its open tasks' "C11p [$label${flag:+ $flag}]: … naming the drop for its open tasks"
    hasnt "$err" "--regenerate to supersede" "C11p [$label${flag:+ $flag}]: … never a supersede"
    ok "$(printf '%s\n' "$err" | tail -1)" "this run would have taken: [[open1]]" "C11p [$label${flag:+ $flag}]: … the would-take line last"
  done
  case "$label" in
    "3 never started")
      has "$err" '`status: done` once its PR has landed' "C11p [$label]: a started task is done once its PR has landed"
      has "$err" 'back to `status: open` only when its PR is closed unmerged or it has none' "C11p [$label]: … open only when its PR closed unmerged or it has none"
      hasnt "$err" "to free its tasks" "C11p [$label]: … and the drop frees only its open tasks" ;;
    6) hasnt "$err" "before the queue" "C11p [6]: a version above 5 is never said to come before the queue"
       hasnt "$err" "predates" "C11p [6]: … nor to predate it" ;;
  esac
done
rm -f "$T/open1.md"

# ── C12-C13: a complete rollout, and two unfinished ──────────────────────────────────────────────────
scen c12
mkro ro-c.md "$R" "$DEMO" 'merged_through_wave: 1'
mkt t1.md ro-c done; mkt t2.md ro-c done
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "none|0" "C12: a complete rollout whose ceremony never ran is not counted"
has "$err" "WARN: ro-c: every task merged but its completion ceremony never ran (status open)" "C12: … and WARNs"
has "$err" "## Post-rollout" "C12: the WARN names the ## Post-rollout steps"
mkro ro-p.md "$R" "$DEMO" "$PAUSED"
mkt t3.md ro-p open
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "C12: beside a paused rollout of this project, exactly supersede the other"

scen c13
mkro ro-a.md "$R" "$DEMO" "$PAUSED"
mkro ro-b.md "$R" "$DEMO"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse ro-a,ro-b|3" "C13: two unfinished rollouts refuse both"

# ── C14-C15: this project's ───────────────────────────────────────────────────────────────────────────
scen c14
mkro ro-d.md "$R" "$DEMO" "$PAUSED"
mkt x1.md - open 'projects: ["[[Demo]]", "[[AI]]"]'
mkt Archive/x2.md - open 'projects:' '  - "[[Demo]]"'
chk --repo "$R" --tasks x1,x2 --regenerate
ok "$out|$rc" "supersede ro-d|0" "C14: --tasks takes the intersection of the tasks' projects (root, then Archive)"
mkt x2.md - open 'projects: ["[[Other]]"]'
chk --repo "$R" --tasks x1,x2 --regenerate
ok "$out|$rc" "refuse ro-d|3" "C14: tasks sharing no project count no rollout as this project's"
has "$err" "WARN: the named tasks share no project" "C14: … and WARN"

scen c15
mkro zzz-rollout-2026-10-01.md "$R" 'projects: ["[[Demo Proj]]"]' "$PAUSED"
for p in "[[Demo Proj]]" "demo proj" demo-proj; do
  chk --repo "$R" --project "$p" --regenerate
  ok "$out|$rc" "supersede zzz-rollout-2026-10-01|0" "C15: --project $p matches projects [[Demo Proj]]"
done
rm "$T/zzz-rollout-2026-10-01.md"
mkro demo-proj-rollout-2026-10-01.md "$R" 'projects: ["[[Other]]"]' "$PAUSED"
chk --repo "$R" --project demo-proj --regenerate
ok "$out|$rc" "refuse demo-proj-rollout-2026-10-01|3" "C15 control: the filename never makes a rollout this project's"

# ── C16-C20: an interrupted supersede ─────────────────────────────────────────────────────────────────
P=demo-rollout-2026-09-23; N=demo-rollout-2026-10-01
scen c16
mkro $P.md "$R" "$DEMO" "$PAUSED"
mkt t1.md $P open; mkt t2.md $P done
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "interrupted $P $N|0" "C16: P paused + N never started naming it -> interrupted"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse $P,$N|3" "C16: … without --regenerate refuses both"
has "$err" "$N is incomplete" "C16: stderr says N is incomplete"
has "$err" "died before closing $P out, so its tasks may be unstamped" "C16: … because the run died before closing P out"
has "$err" "never /thread:execute [[$N]] as written" "C16: stderr forbids executing N as written"
mkt t1.md $P done
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "interrupted $P $N|0" "C16b: P whose every linked task merged is still paired"
hasnt "$err" "completion ceremony" "C16b: … with no ceremony WARN"
mkro ro-x.md "$R" "$DEMO"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse $P,$N,ro-x|3" "C16c: a pair plus a third unfinished rollout refuses all three"
has "$err" "$N is incomplete" "C16c: … and carries the pair's incomplete line"

scen c17
mkro $P.md "$R" "$DEMO" "$PAUSED"
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
mkt t1.md $N in_progress 'owner: execute-new'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse $P,$N|3" "C17: an N that has run is no pair"
has "$err" "/thread:repair" "C17: … the interrupted supersede whose new rollout has run routes to /thread:repair"

scen c18
mkro $P.md "$R" "$DEMO" "$PAUSED"
ST=done mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $P|0" "C18: an N at done (no superseded_by) is not unfinished; P alone is superseded"

scen c19
mkro $P.md "$R" "$DEMO"
mkt t1.md $P in_progress 'owner: execute-again'
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse $P,$N|3" "C19: a reinstated P (not paused, has run) is no pair"

scen c20
mkro $P.md "$R" "$DEMO" "$PAUSED"
mkro $N.md "$R" 'projects: ["[[Other]]"]' "supersedes: \"[[$P]]\""
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse $P,$N|3" "C20: a pair whose N is another project's refuses"
has "$err" "/thread:schedule Other --regenerate" "C20: … and names N's project's schedule run"

# ── C21-C22: no Project root; usage errors ────────────────────────────────────────────────────────────
scen c21
mkro ro-p.md - "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "none|0" "C21: a rollout with no Project root line is not counted"
has "$err" "WARN: ro-p: no Project root line: not counted" "C21: … and WARNs"

scen c22
usage() {  # usage <label> <args...>
  local label="$1"; shift
  python3 "$CHECK" "$@" > "$S.out" 2> "$S.err"; rc=$?
  ok "$rc|$(cat "$S.out")|$(wc -l < "$S.err" | tr -d ' ')" "2||1" "C22: $label exits 2, no stdout, one stderr line"
  has "$(cat "$S.err")" "unfinished-rollout:" "C22: $label names the script"
}
usage "no verb"
usage "no --repo" check --tasks-dir "$T" --project Demo
usage "a missing --repo" check --tasks-dir "$T" --repo "$S/nope" --project Demo
usage "neither --project nor --tasks" check --tasks-dir "$T" --repo "$R"
usage "both --project and --tasks" check --tasks-dir "$T" --repo "$R" --project Demo --tasks x
usage "a --tasks note not found" check --tasks-dir "$T" --repo "$R" --tasks nope
usage "a missing tasks dir" check --tasks-dir "$S/none" --repo "$R" --project Demo
mkdir -p "$S/plugin/skills/_shared/scripts"; cp "$CHECK" "$S/plugin/skills/_shared/scripts/"
python3 "$S/plugin/skills/_shared/scripts/unfinished-rollout.py" check --tasks-dir "$T" --repo "$R" --project Demo > "$S.out" 2> "$S.err"; rc=$?
ok "$rc|$(cat "$S.out")" "2|" "C22: reconcile-rollout.py unloadable exits 2 with no stdout"
has "$(cat "$S.err")" "unfinished-rollout: cannot load" "C22: … and says so"

# ── C23-C25: a stamped but unmoved superseded note (file) ────────────────────────────────────────────
scen c23
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
ST=done mkro $P.md "$R" "$DEMO" "superseded_by: \"[[$N]]\""
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "file $P $P.md|0" "C23: P stamped done + superseded_by in the root -> file"
mkdir -p "$T/Archive"; mv "$T/$P.md" "$T/Archive/"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "file $P Archive/$P.md|0" "C23: … filed by the daily sweep into bare Archive/ -> file from there"
mkdir -p "$T/Archive/Rollouts"; mv "$T/Archive/$P.md" "$T/Archive/Rollouts/"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $N|0" "C23: … once in Archive/Rollouts/ it is never filed again"

scen c24
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
ST=done mkro $P.md "$R" "$DEMO" "superseded_by: \"[[$N]]\""
mkdir -p "$T/Archive/Rollouts"; cp "$T/$P.md" "$T/Archive/Rollouts/$P.md"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $N|0" "C24: a collision in Archive/Rollouts/ is never a file line (no § 0 loop)"
has "$err" "Archive/Rollouts/$P.md already exists" "C24: … and WARNs"
rm "$T/Archive/Rollouts/$P.md"
ST=done mkro $P.md "$R" "$DEMO" 'superseded_by: "[[ghost]]"'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $N|0" "C24: a superseded_by naming no note is never a file line"
has "$err" "superseded_by names no note" "C24: … and WARNs"
rm "$T/$P.md"
mkrepo "$S/other" https://github.com/demo/other.git
ST=done mkro ro-other.md "$S/other" "$DEMO" "superseded_by: \"[[$N]]\""
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $N|0" "C24: another repo's misfiled note is not this check's"
hasnt "$err" "ro-other" "C24: … and stays silent"

scen c25
ST=done mkro zeta.md "$R" "$DEMO" 'superseded_by: "[[ro-x]]"'
ST=done mkro alpha.md "$R" 'projects: ["[[Other]]"]' 'superseded_by: "[[ro-x]]"'
mkro ro-x.md "$R" "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "file alpha alpha.md|0" "C25: two misfiled notes -> the first by slug (whatever its project)"
mkdir -p "$T/Archive/Rollouts"; mv "$T/alpha.md" "$T/Archive/Rollouts/"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "file zeta zeta.md|0" "C25: … then the next"
mv "$T/zeta.md" "$T/Archive/Rollouts/"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-x|0" "C25: after the moves, the paused rollout is superseded"

# ── C26: a complete P named by a started N ────────────────────────────────────────────────────────────
scen c26
mkro $P.md "$R" "$DEMO" "$PAUSED"
mkt t1.md $P done
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
mkt t2.md $N in_progress 'owner: execute-new'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse $P,$N|3" "C26: a complete P named by a started N is never dropped"
hasnt "$err" "completion ceremony" "C26: … gets no ceremony WARN"
has "$err" "/thread:repair" "C26: … and routes to /thread:repair"

# ── C27: a note is born incomplete (step 6) and stays so until step 7's last write ─────────────────────
scen c27
render ro-q - "$(row 1 q1 —)
$(row 2 q2 —)"
ok "$(fm ro-q.md incomplete | sed 's/ *#.*//')" "incomplete: true" "C27: step 6 writes the note born incomplete (the template's stamp)"
mkt q1.md ro-q open
mkt q2.md - open "$DEMO"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-q|3" "C27: a run that died inside step 7 (q2 unstamped) leaves a note refused without --regenerate"
has "$err" "ro-q is incomplete: it carries incomplete: true" "C27: … stderr names the stamp"
has "$err" "re-run with --regenerate to supersede it; never /thread:execute [[ro-q]] as written" "C27: … and the remedy"
nx ro-q
ok "$rc|$out" "1|" "C27: next refuses it (no JSON)"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-q|0" "C27: with --regenerate it is superseded"
has "$err" "WARN: ro-q is incomplete (it carries incomplete: true" "C27: … with a WARN that the supersede finishes it"
fmset q2.md rollout '"[[ro-q]]"'; step7end ro-q
nx ro-q
ok "$rc|$(starts)" "0|['q1', 'q2']" "C27: once step 7 stamps q2 and ends, next runs the note"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-q|3" "C27: … and the check refuses it without --regenerate only as an unfinished rollout"
hasnt "$err" "is incomplete" "C27: … never as incomplete"
mkt q1.md ro-q in_progress 'owner: execute-x'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "join ro-q|0" "C27 control: once it has run it is an ordinary running rollout (joined, ADR 0078 d6)"
hasnt "$err" "is incomplete" "C27 control: … never judged incomplete"

# ── C28-C29: an approved queue whose only marks are the Stage's ended room stops (p30-4; approved_unrun) ──
# The Chorus Stage's room stops (step-boundary.py's lines under `## Pause log`) are no run mark on an approved queue
# (`on_merge: regenerate` beside a rollout hold_until), so its regenerate supersedes it, as schedule's Under the chain.
# runs it. Anywhere else a room stop still counts, and so does a standing one or a hard pause's line.
RS_ENDED=$'## Pause log\n\n- 2026-10-01T10:00+00:00 room stop: L1 at its week\'s line; stopping at a step boundary: none; lane: none\n- 2026-10-01T11:00+00:00 room stop ended'
RS_STANDS=$'## Pause log\n\n- 2026-10-01T10:00+00:00 room stop: L1 at its week\'s line; stopping at a step boundary: none; lane: none'
RS_HARD=$'## Pause log\n\n- 2026-10-01T10:00+00:00 room stop: L1 at its week\'s line; stopping at a step boundary: none; lane: none\n- 2026-10-01T11:00+00:00 room stop ended\n- 2026-10-01T12:00+00:00 hard pause: runs none'
AQ_HOLD='hold_until: {pr: o/r#202, merged: true}'; AQ_ON='on_merge: regenerate'
scen c28
BODY="$RS_ENDED" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON"
mkt t1.md $P open
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $P|0" "C28: an approved queue whose only marks are ended room stops is superseded"
BODY="$RS_ENDED" mkro $P.md "$R" "$DEMO" "$AQ_HOLD"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "join $P|0" "C28 control: the same note with no on_merge has run (joined, ADR 0078 d6)"
has "$err" "WARN: --regenerate not applied: [[$P]] has run and is not paused (it has a ## Pause log section)" "C28 control: … with its reason"
BODY="$RS_ENDED" mkro $P.md "$R" "$DEMO" "$AQ_ON"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "join $P|0" "C28 control: … and with no hold_until"
BODY="$RS_STANDS" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "join $P|0" "C28 control: a room stop that still stands has run (joined)"
has "$err" "a room stop stands since 2026-10-01T10:00+00:00" "C28 control: … naming the standing room stop"
BODY="$RS_HARD" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "join $P|0" "C28 control: a hard pause's Pause log line with no paused: stamp has run (joined)"
has "$err" "it has a ## Pause log line that is no room stop" "C28 control: … naming it"

scen c29
BODY="$RS_ENDED" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON"
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\"" "$AQ_HOLD"
mkt t1.md $N open
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "interrupted $P $N|0" "C29: the I8 pair: the approved P with ended room stops and its N -> interrupted"

# ── S1-S14: shapes (ADR 0040) ─────────────────────────────────────────────────────────────────────────
# mkser <path under $T> [frontmatter lines...] — a serial rollout note (`shape: serial`, no Project root) at status
# $ST (default open); its surfaces: come among the frontmatter lines
mkser() {
  local f="$T/$1"; shift
  mkdir -p "$(dirname "$f")"
  { printf -- '---\ntags: [task, rollout]\nstatus: %s\nprotocol_version: 5\nshape: serial\n' "${ST:-open}"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nA chain.\n'; } > "$f"
}
chs() { chk --shape serial "$@"; }   # chs [args...] — the serial check
OTHER='projects: ["[[Other]]"]'

scen s1
mkrepo "$S/other" https://github.com/demo/other.git
mkser ser.md "$DEMO" 'surfaces:' "  - \"repo:$S/other\""
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "none|0" "S1: a serial note on another checkout is not this parallel check's"
hasnt "$err" "no Project root line" "S1: … and never WARNs for its missing Project root"

for c in "eq /repo" "up " "in /repo/sub"; do
  set -- $c; scen "s2-$1"; v="$S${2:-}"
  mkser ser.md "$DEMO" "surfaces: [\"repo:$v\"]"
  chk --repo "$R" --project Demo --regenerate
  ok "$out|$rc" "refuse ser|3" "S2: a serial note whose repo: is \$S${2:-} (equal to, containing or inside --repo) refuses"
  has "$err" "[[ser]] (Demo; never started) is a serial chain working repo:$v in place, where this run would share its index and HEAD (ADR 0042)" "S2: … with the working-in-place line"
done

scen s2b
mkser ser.md "$DEMO"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ser|3" "S2b: a serial note with no surfaces: reads as any and refuses"
has "$err" "WARN: ser: no surfaces: read as any" "S2b: … with the read-as-any WARN"
mkser ser.md "$DEMO" 'surfaces: ["bogus:x"]'
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ser|3" "S2b: a serial note with a malformed token refuses"
has "$err" "WARN: ser: surfaces: bogus:x is not a surface token" "S2b: … naming the token"
has "$err" ": read as any" "S2b: … read as any"

scen s2c
mkro ro-p.md "$R" "$DEMO"
mkser ser.md "$DEMO" "surfaces: [\"repo:$R\"]"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse ser|3" "S2c: this project's eligible parallel note plus an overlapping serial chain, --regenerate: refuse the chain"
hasnt "$out" "supersede" "S2c: … never supersede"
rm "$T/ser.md"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "S2c control: without the chain the same run supersedes"

scen s3
mkro ro-p.md "$R" "$DEMO" "$PAUSED" 'shape: parallel'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "S3: an explicit shape: parallel reads like no key"
mkro ro-p.md "$R" "$DEMO" "$PAUSED" 'shape: "Parallel"  # ADR 0040'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc|$err" "supersede ro-p|0|" "S3: … quoted, capitalised and commented, with no WARN"

scen s4
mkser theirs.md "$OTHER" 'surfaces: ["ext:cms"]'
chs --surface ext:CMS --project Demo
ok "$out|$rc" "none|0" "S4: a serial check against another project's overlapping chain schedules it (ADR 0067 d4)"
has "$err" "WARN: [[theirs]] (Other; never started) also predicts ext:cms, which this chain predicts as ext:CMS: they take turns on it by rank (ADR 0067 d4, d9)" "S4: … with the takes-turns WARN naming the pair"
hasnt "$err" "until a chain lands each finished task" "S4: … with no interim tail: a copy chain's done row holds its place until it lands (ADR 0067 d3)"
chs --surface ext:dns --project Demo
ok "$out|$rc" "none|0" "S4: a disjoint chain prints none"
hasnt "$err" "also predicts" "S4: … with no WARN"
chs --surface vault:Work/A --surface ext:dns --project Demo
ok "$out|$rc" "none|0" "S4: a chain with no repo: token is checked on its other tokens"

scen s5
mkser c.md "$DEMO" 'surfaces: ["ext:cms"]'; mkt t1.md c done; mkt t2.md c done
ST=done mkser d.md "$DEMO" 'surfaces: ["ext:cms"]'
ST=dropped mkser dr.md "$DEMO" 'surfaces: ["ext:cms"]'
mkser Archive/ar.md "$DEMO" 'surfaces: ["ext:cms"]'
chs --surface ext:cms --project Demo
ok "$out|$rc" "none|0" "S5: complete, done, dropped and archived chains are not live"
has "$err" "WARN: c: every task merged but its completion ceremony never ran" "S5: … the complete one with the ceremony WARN"

for c in "eq /repo" "up " "in /repo/sub"; do
  set -- $c; scen "s6-$1"; v="$S${2:-}"
  mkro ro-x.md "$R" "$OTHER"
  chs --surface "repo:$v" --project Demo
  ok "$out|$rc" "refuse ro-x|3" "S6: a serial check against a parallel rollout whose root meets repo:\$S${2:-} refuses"
  has "$err" "[[ro-x]] (Other; never started) is an unfinished parallel rollout whose Project root $R (repo:$R) overlaps this chain's repo:$v" "S6: … naming the pair"
done
chs --surface any --project Demo
ok "$out|$rc" "refuse ro-x|3" "S6: any refuses too"
chs --surface "repo:$S/elsewhere" --project Demo
ok "$out|$rc" "none|0" "S6 control: a disjoint repo: prints none"
mkro ro-n.md - "$OTHER"
chs --surface "repo:$S/elsewhere" --project Demo
has "$err" "WARN: ro-n: no Project root line: not counted" "S6: a parallel note with no Project root WARNs and is not counted"

scen s7
mkrepo "$S/other" https://github.com/demo/other.git
mkro ro-p.md "$S/other" "$DEMO" "$PAUSED"
chs --surface ext:x --project Demo --regenerate
ok "$out|$rc" "none|0" "S7: a serial run with --regenerate never supersedes"
has "$err" "WARN: a serial run supersedes nothing (ADR 0040, p24-2): --regenerate ignored" "S7: … and says so"
uerr() {  # uerr <label> <check args...>
  local label="$1"; shift
  python3 "$CHECK" check --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?
  ok "$rc|$(cat "$S.out")|$(wc -l < "$S.err" | tr -d ' ')" "2||1" "S7: $label exits 2, no stdout, one stderr line"
  has "$(cat "$S.err")" "unfinished-rollout:" "S7: $label names the script"
}
uerr "--surface with parallel" --repo "$R" --project Demo --surface ext:x
uerr "serial without --surface" --shape serial --project Demo
uerr "serial with --repo" --shape serial --repo "$R" --surface ext:x --project Demo
for bad in repo:relative "repo:~/x" bogus:x; do uerr "a malformed --surface $bad" --shape serial --surface "$bad" --project Demo; done
uerr "parallel without --repo" --project Demo
uerr "an unknown --shape" --shape diagonal --repo "$R" --project Demo

scen s8
mkro ro-p.md "$R" "$DEMO" "$PAUSED" 'shape: diagonal'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "S8: an unknown shape reads as parallel"
has "$err" "WARN: ro-p: unknown shape diagonal: read as parallel" "S8: … with a WARN"

scen s9   # the remedies, as 2b names them: a parallel run rooted in place where live chains hold files
mkser mine.md "$DEMO" "surfaces: [\"repo:$R//f.py\"]"
mkser theirs.md "$OTHER" "surfaces: [\"repo:$R//g/\"]"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse mine,theirs|3" "S9: two chains with file tokens in --repo's checkout refuse a parallel run there in place"
has "$err" "[[mine]] (Demo; never started) is a serial chain working repo:$R//f.py in place" "S9: … naming the file token"
has "$err" "[[mine]] (Demo; never started)" "S9: this project's never-started chain, with its project"
has "$err" "run it (\`/thread:execute [[mine]]\` from its first row's launch) or stamp [[mine]] \`status: dropped\` to free its tasks (step 1 then takes them again), then re-run" "S9: … gets the run-or-drop remedy"
has "$err" "[[theirs]] (Other; never started)" "S9: another project's never-started chain, with its project"
has "$err" "stamp [[theirs]] \`status: dropped\`" "S9: … gets the drop remedy too"
rm "$T/mine.md" "$T/theirs.md"
mkser inc.md "$DEMO" 'incomplete: true' "surfaces: [\"repo:$R//inc.py\"]"
chk --repo "$R" --project Demo
has "$err" "inc is incomplete: it carries incomplete: true" "S9: an incomplete chain gets its incomplete line"
has "$err" "stamp [[inc]] \`status: dropped\`" "S9: … plus the drop remedy"
rm "$T/inc.md"
mkser ran.md "$DEMO" "surfaces: [\"repo:$R//ran.py\"]"; mkt r1.md ran in_progress 'owner: leg-1'
chk --repo "$R" --project Demo
has "$err" "[[ran]] (Demo; has run: " "S9: a chain whose task carries owner: has run"
has "$err" "wait for it to finish, or /thread:status then /thread:repair" "S9: … and gets wait-or-status-repair"
hasnt "$err" "status: dropped" "S9: … never the drop remedy"
rm "$T/ran.md" "$T/r1.md"
mkser legged.md "$DEMO" "surfaces: [\"repo:$R//legged.py\"]"; printf '\n## Leg log\n\n- 2026-10-20T10:00+00:00 Leg 1 began: leg-1 session s in cc-x from /x\n' >> "$T/legged.md"
chk --repo "$R" --project Demo
has "$err" "[[legged]] (Demo; has run: " "S9: a chain with a ## Leg log and no owners has run"
hasnt "$err" "status: dropped" "S9: … so it never gets the drop remedy"

scen s10
mkser q.md "$DEMO" 'surfaces:' '  - "vault:Work/A, B/x"'
chs --surface "vault:Work/A, B" --project Demo
ok "$out|$rc" "none|0" "S10: a --surface with a comma arrives whole and overlaps: scheduled"
has "$err" "WARN: [[q]] (Demo; never started) also predicts vault:Work/A, B/x, which this chain predicts as vault:Work/A, B" "S10: … with the takes-turns WARN"
chs --surface "vault:Work/A" --project Demo
ok "$out|$rc" "none|0" "S10 control: vault:Work/A does not meet vault:Work/A, B/x"
hasnt "$err" "also predicts" "S10 control: … no WARN"

scen s11
mkdir -p "$S/plugin/skills/_shared/scripts" "$S/plugin/skills/execute/scripts"
cp "$CHECK" "$S/plugin/skills/_shared/scripts/"; cp "$RR" "$S/plugin/skills/execute/scripts/"
python3 "$S/plugin/skills/_shared/scripts/unfinished-rollout.py" check --tasks-dir "$T" --repo "$R" --project Demo > "$S.out" 2> "$S.err"; rc=$?
ok "$rc|$(cat "$S.out")" "2|" "S11: serial-chains.py unloadable exits 2 with no stdout"
has "$(cat "$S.err")" "unfinished-rollout: cannot load" "S11: … says so"
has "$(cat "$S.err")" "serial-chains.py" "S11: … naming serial-chains.py"

scen s12
mkdir -p "$S/vault/Work/Code"
mkro ro-v.md "$S/vault/Work/Code" "$OTHER"
chs --surface vault:Work --project Demo
ok "$out|$rc" "refuse ro-v|3" "S12: a parallel rollout rooted in the vault meets a vault: token (the vault mapping)"
chs --surface vault:Other --project Demo
ok "$out|$rc" "none|0" "S12 control: a disjoint vault: token passes"

# S13 (ADR 0042, an invariant pin: surface tokens compare `repo:<realpath>` literally, so this held at c096776): a
# rollout clone beside its in-place checkout. A clone root never overlaps an in-place serial chain, so the two coexist
# as peers; a chain that claims repo:<clone>, or a pre-P26 root in place, still refuses.
scen s13
mkrepo "$S/repo-rollout" https://github.com/demo/repo.git
mkser ser.md "$DEMO" "surfaces: [\"repo:$R\"]"
chk --repo "$S/repo-rollout" --project Demo
ok "$out|$rc" "none|0" "S13: --repo <clone> against an in-place serial chain → none: the two coexist"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ser|3" "S13: --repo <in-place> against the same chain → refuse (a pre-P26 root)"
mkser ser.md "$DEMO" "surfaces: [\"repo:$S/repo-rollout\"]"
chk --repo "$S/repo-rollout" --project Demo
ok "$out|$rc" "refuse ser|3" "S13: --repo <clone> against a chain that claims repo:<clone> → refuse"

# S14 (p33-3): a checkout nested inside another by path (the ~/Projects monorepo holding its own Narcissus clone) is a
# separate repo with its own index, so a chain on the outer checkout and a rollout rooted in the nested one are
# disjoint; a path inside the outer checkout itself, or a nested checkout under a directory in no checkout (a path-only
# claim covers everything beneath it), still overlaps.
scen s14
M="$S/mono"; mkrepo "$M" https://github.com/demo/mono.git; mkrepo "$M/nested" https://github.com/demo/nested.git
mkdir -p "$M/sub" "$M/nested/deep"
mkro ro-n.md "$M/nested" "$OTHER"
chs --surface "repo:$M" --project Demo
ok "$out|$rc" "none|0" "S14: a serial chain on repo:<outer> against a parallel rollout rooted in a nested checkout → none"
chs --surface "repo:$M/nested/deep" --project Demo
ok "$out|$rc" "refuse ro-n|3" "S14 control: a path inside the nested checkout still meets its root"
mkro ro-n.md "$M/sub" "$OTHER"
chs --surface "repo:$M" --project Demo
ok "$out|$rc" "refuse ro-n|3" "S14 control: a root inside the outer checkout itself still refuses"
rm "$T/ro-n.md"
mkser ser.md "$OTHER" "surfaces: [\"repo:$M\"]"
chk --repo "$M/nested" --project Demo
ok "$out|$rc" "none|0" "S14: --repo <nested checkout> against a serial chain on repo:<outer> → none"
chk --repo "$M/sub" --project Demo
ok "$out|$rc" "refuse ser|3" "S14 control: --repo inside the outer checkout against the same chain → refuse"
chs --surface "repo:$M/nested" --project Demo
ok "$out|$rc" "none|0" "S14: a chain on the nested checkout against a live chain on repo:<outer> → none"
hasnt "$err" "also predicts" "S14: … with no takes-turns WARN: they share no place"
chs --surface "repo:$M//nested-not-yet/x" --project Demo
ok "$out|$rc" "none|0" "S14 control: a path not there yet inside the outer checkout reads as the outer one's"
has "$err" "WARN: [[ser]] (Other; never started) also predicts repo:$M, which this chain predicts as repo:$M//nested-not-yet/x" "S14 control: … a takes-turns WARN, never a refusal"
mkser ser.md "$OTHER" "surfaces: [\"repo:$S\"]"
chs --surface "repo:$M/nested" --project Demo
ok "$out|$rc" "none|0" "S14 control: a path-only claim on a directory in no checkout still covers a checkout beneath it"
has "$err" "WARN: [[ser]] (Other; never started) also predicts repo:$S, which this chain predicts as repo:$M/nested" "S14 control: … so they take turns"

# ── X1-X15: a stuck rollout holds only what it waits on (ADR 0060, p33-2) ─────────────────────────────
# mkchain <slug> <projects line> <row>... — a serial note with a `## Queue` table (a row is
# `<task>~<status>~<Surfaces cell>[~<frontmatter line, \n for a newline>]...`, an extra `@<folder>` setting that row's
# Launch folder), its surfaces: the union of the cells' tokens (or $SURF's list lines), each Launch cell from $LFOLD
# (default /x), a `## Leg log` ($LOG; default Leg 1 began, then closed `chain stuck: 1 set aside`; `-`: no Leg log, never
# started), $COPIES as one more frontmatter line when set (`chain_copies: []`: the chain works in Chain copies, ADR 0067
# d2) and one task note per row (its status, rollout:, and leg: 1 when done; a set-aside status gets
# `leg_base: ["/x@0000000"]`, a row begun with no record of what stands, which holds its cell (p71-2); NOBASE=1 leaves it
# off: a row never begun, which holds nothing)
mkchain() {
  python3 - "$T" "$@" <<'PY'
import os, re, sys
T, slug, proj, *rows = sys.argv[1:]
log = os.environ.get("LOG", "- 2026-10-29T10:00+00:00 Leg 1 began: leg-1 session s in cc-x from /x\n"
                            "- 2026-10-29T12:10+00:00 Leg 1 closed: chain stuck: 1 set aside")
toks, lines = [], []
for i, r in enumerate(rows, 1):
    t, st, cell, *extra = r.split("~")
    toks += [x for x in re.findall(r"`([^`]+)`", cell) if x not in toks]
    folder = next((e[1:] for e in extra if e.startswith("@")), os.environ.get("LFOLD") or "/x")
    lines.append(f"| {i} | [[{t}\\|{t}]] | `cc-x` from `{folder}` | {cell} |")
    fm = [f"status: {st}", f'rollout: "[[{slug}]]"'] + (["leg: 1"] if st == "done" else [])
    fm += [e.replace("\\n", "\n") for e in extra if not e.startswith("@")]
    if st in ("blocked", "review-blocked", "plan-blocked", "gate-pending") and os.environ.get("NOBASE") != "1" \
            and not any(e.startswith("leg_base:") for e in extra):
        fm.append('leg_base: ["/x@0000000"]')
    open(f"{T}/{t}.md", "w").write("---\ntags: [task]\n" + "\n".join(fm) + "\n---\n\n## Notes\n\nbody\n")
surf = os.environ.get("SURF")
surf = surf if surf is not None else "\n".join(f'  - "{x}"' for x in toks)
copies = os.environ.get("COPIES") or ""
copies = copies + "\n" if copies else ""
text = (f"---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\n{copies}{proj}\nsurfaces:\n{surf}\n---\n\n"
        "## Notes\n\nA chain.\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n" + "\n".join(lines) + "\n")
if log != "-":
    text += f"\n## Leg log\n\n{log}\n"
open(f"{T}/{slug}.md", "w").write(text)
PY
}
VA='`vault:Work/Projects/A`'; VB='`vault:Work/Projects/B`'; VC='`vault:Work/Projects/C`'
# stuck5 <slug> [t5's status] [more rows...] — contacts-admin's shape: four rows done on A, the fifth set aside on B
stuck5() { local s=$1 st=${2:-blocked}; shift; [ $# -gt 0 ] && shift
  mkchain "$s" "$DEMO" t1~done~"$VA" t2~done~"$VA" t3~done~"$VA" t4~done~"$VA" t5~"$st"~"$VB" "$@"; }
STUCKWHY="Demo; chain stuck (1 set aside): it holds only its unlanded rows' surfaces (ADR 0060)"

scen x1
stuck5 ca
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc" "none|0" "X1: a chain whose last unlanded row is set aside releases its done rows' surface: a chain on it schedules"
has "$err" "WARN: [[ca]] ($STUCKWHY) released vault:Work/Projects/A, which this run claims" "X1: … with the release WARN"
chs --surface vault:Work/Projects/A/sub.md --project Other
ok "$out|$rc" "none|0" "X1: … a place inside the released one too"
scen x2
stuck5 ca
chs --surface vault:Work/Projects/B --project Other
ok "$out|$rc" "none|0" "X2: the set-aside row's own surface is still held: scheduled with a takes-turns WARN, never refused (ADR 0067 d4)"
has "$err" "WARN: [[ca]] (Demo; has run: " "X2: … naming the stuck chain"
has "$err" "also predicts vault:Work/Projects/B, which this chain predicts as vault:Work/Projects/B: they take turns on it" "X2: … and the held pair"
hasnt "$err" "released" "X2: … not as released"
chs --surface vault:Work/Projects --project Other
ok "$out|$rc" "none|0" "X2: a token containing the held one: scheduled"
has "$err" "also predicts vault:Work/Projects/B, which this chain predicts as vault:Work/Projects" "X2: … with the takes-turns WARN"
scen x3
stuck5 ca in_progress
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc" "none|0" "X3: control: t5 handed back (claimable), the chain reads ready and holds its whole claim"
has "$err" "also predicts vault:Work/Projects/A" "X3: … so a takes-turns WARN"
hasnt "$err" "released" "X3: … no release WARN"
scen x4
LOG="- 2026-10-29T10:00+00:00 Leg 1 began: leg-1 session s in cc-x from /x" stuck5 ca
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc" "none|0" "X4: a Leg open (live) holds the whole claim"
has "$err" "also predicts vault:Work/Projects/A" "X4: … a takes-turns WARN"
scen x5
SURF=$'  - "vault:Work/Projects/A"\n  - "vault:Work/Projects/B"' \
  mkchain ca "$DEMO" t1~done~"$VA" t2~done~"$VA" t5~blocked~""
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc" "none|0" "X5: an unlanded row with an empty Surfaces cell fails closed to the whole claim"
has "$err" "also predicts vault:Work/Projects/A" "X5: … a takes-turns WARN"
has "$err" "WARN: ca: chain stuck, but row [[t5]]'s Surfaces cell is empty or holds a token parse_token refuses: it holds its whole claim" "X5: … with a WARN"
SURF=$'  - "vault:Work/Projects/A"\n  - "vault:Work/Projects/B"' \
  mkchain ca "$DEMO" t1~done~"$VA" t2~done~"$VA" t5~blocked~'`bogus:x`'
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc|$(printf '%s' "$err" | grep -c 'also predicts vault:Work/Projects/A')" "none|0|1" "X5: … and so does a malformed one"
has "$err" "WARN: ca: chain stuck, but row [[t5]]'s Surfaces cell" "X5: … with the WARN"
stuck5 ca blocked t6~in_progress~"$VC"~'owner: lachy'
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc|$(printf '%s' "$err" | grep -c 'also predicts vault:Work/Projects/A')" "none|0|1" "X5: a stuck chain with a row in progress (owned by hand, never claimable) holds its whole claim"
has "$err" "WARN: ca: chain stuck, but [[t6]] reads in progress: it holds its whole claim" "X5: … with the WARN"
SURF=$'  - "vault:Work/Projects/A"' mkchain ca "$DEMO"
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc|$(printf '%s' "$err" | grep -c 'also predicts vault:Work/Projects/A')" "none|0|1" "X5: a stuck chain whose ## Queue has no rows holds its whole claim"
has "$err" "WARN: ca: chain stuck, but its ## Queue has no rows: it holds its whole claim" "X5: … with the WARN"
scen x6
stuck5 ca blocked t6~open~"$VC"~'depends-on:\n  - "[[t5]]"'
chs --surface vault:Work/Projects/C --project Other
ok "$out|$rc" "none|0" "X6: a queued row held behind the set-aside row keeps its surface"
has "$err" "also predicts vault:Work/Projects/C" "X6: … a takes-turns WARN"
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc" "none|0" "X6: … the done rows' surface is still released"
scen x7
stuck5 ca gate-pending
chs --surface vault:Work/Projects/A --project Other
ok "$out|$rc" "none|0" "X7: a gate-pending row counts as set aside: the rest is released"
chs --surface vault:Work/Projects/B --project Other
ok "$out|$rc" "none|0" "X7: … its own surface is held"
has "$err" "also predicts vault:Work/Projects/B" "X7: … a takes-turns WARN"
scen x8
mkrepo "$S/r1" https://github.com/demo/r1.git
mkchain ca "$DEMO" t1~done~"\`repo:$S/r1\`" t2~done~"\`repo:$S/r1\`" t5~blocked~"\`repo:$R\`"
chk --repo "$S/r1" --project Other
ok "$out|$rc" "none|0" "X8: a parallel run on a repo only a stuck chain's done rows claim: none (2b)"
has "$err" "WARN: [[ca]] (Demo; chain stuck (1 set aside)" "X8: … with the release WARN"
chk --repo "$R" --project Other
ok "$out|$rc" "refuse ca|3" "X8: … on the set-aside row's repo: refuse"
has "$err" "[[ca]] (Demo; has run: " "X8: … naming the chain"
# X8n (p71-2): the same set-aside row never begun (no leg_base:, no claimed line) holds nothing of its cell (its hold
# read: tests/leg-set-aside-hold.test.sh H2), so the parallel check no longer refuses on it
scen x8n
mkrepo "$S/r1" https://github.com/demo/r1.git
NOBASE=1 mkchain ca "$DEMO" t1~done~"\`repo:$S/r1\`" t5~blocked~"\`repo:$R\`"
chk --repo "$R" --project Other
ok "$out|$rc" "none|0" "X8n: a parallel run on the repo of a set-aside row never begun is not refused"
scen x9
stuck5 ca
LOG=- mkchain cb "$OTHER" u1~open~"$VA"
chs --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/B
ok "$out|$rc" "refuse cb|3" "X9: resuming the stuck chain while another holds its smoke row's surface refuses"
has "$err" "[[cb]] (Other; never started) holds \`vault:Work/Projects/A\` for an unlanded row, which this chain writes as \`vault:Work/Projects/A\` (ADR 0060): [[ca]] waits its turn: re-run once [[cb]] lands its rows there" "X9: … with the waits-its-turn remedy line"
chs --resume cb --surface vault:Work/Projects/A
ok "$out|$rc" "none|0" "X9: the chain scheduled on the released place resumes against ca's unlanded rows: none (no deadlock)"
chs --resume ca --surface vault:Work/Projects/B
ok "$out|$rc" "none|0" "X9: … and ca's set-aside row's own surface is no one else's"
mkt u1.md cb done
chs --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/B
ok "$out|$rc" "none|0" "X9: once cb is done, ca resumes"
uerr2() { python3 "$CHECK" check --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?; ok "$rc|$(cat "$S.out")" "2|" "X9: $label exits 2"; }
label="--resume naming no note" uerr2 --shape serial --resume nosuch --surface ext:x
has "$(cat "$S.err")" "unfinished-rollout: --resume nosuch: no rollout note" "X9: … naming it"
scen x10
EV0=$THREAD_EVENTS_DIR; export THREAD_EVENTS_DIR="$S/events"
em() { python3 "$root/skills/_shared/scripts/run_record.py" emit --rollout "$1" --kind "$2" --json "$3" --ts "$4" > /dev/null || { echo "FAIL - emit $2"; fail=1; }; }
halt_rec() { rm -rf "$S/events"; em p lead-entry '{"by":"heartbeat","session":"S"}' 2026-10-30T10:00:00Z
  em p stopped "{\"cause\":\"halt\",\"inferred\":false,\"calls\":[],\"reason\":\"$1\"}" 2026-10-30T10:05:00Z; }
mkro p.md "$R" "$OTHER" "$PAUSED" 'paused_for: sign-off'; mkt pt1.md p gate-pending; mkt pt2.md p done
chs --surface "repo:$R" --project Demo
ok "$out|$rc" "none|0" "X10: a parallel rollout awaiting sign-off holds no Project root against a serial chain"
has "$err" "WARN: [[p]] (Other; awaiting sign-off) is released (ADR 0060)" "X10: … with a WARN"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse p|3" "X10: … the parallel check still counts it as the repo's one unfinished parallel rollout (D5)"
mkro p.md "$R" "$OTHER"; mkt pt1.md p blocked 'owner: lead'
halt_rec "nothing can start: 1 set aside"
chs --surface "repo:$R" --project Demo
ok "$out|$rc" "none|0" "X10: halted on its set-asides (the Run record's open halt): released"
has "$err" "WARN: [[p]] (Other; halted: nothing can start: 1 set aside) is released (ADR 0060)" "X10: … with a WARN"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse p|3" "X10: … still refused by the parallel check (D5)"
mkt pt3.md p in_progress 'owner: lead'
chs --surface "repo:$R" --project Demo
ok "$out|$rc" "refuse p|3" "X10: a task running: it holds its root"
rm "$T/pt3.md"
mkro p.md "$R" "$OTHER" "$PAUSED"
chs --surface "repo:$R" --project Demo
ok "$out|$rc" "refuse p|3" "X10: paused by hand: it holds its root"
mkro p.md "$R" "$OTHER"
halt_rec "UNVERIFIED undecided: [[pt1]]"
chs --surface "repo:$R" --project Demo
ok "$out|$rc" "refuse p|3" "X10: an UNVERIFIED halt holds its root"
rm -rf "$S/events"; mkdir -p "$S/events/p.jsonl"
chs --surface "repo:$R" --project Demo
ok "$out|$rc" "refuse p|3" "X10: an unreadable Run record holds its root (fail closed)"
export THREAD_EVENTS_DIR="$EV0"
scen x11
hv() { python3 "$CHECK" hold --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); }
jv() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$out" "$1"; }
stuck5 ca
hv --rollout ca
ok "$rc|$(jv '[d["rollout"], d["shape"], d["scope"], d["held"], d["released"]]')" \
   "0|['ca', 'serial', 'stuck', ['vault:Work/Projects/B'], ['vault:Work/Projects/A']]" "X11: hold: a stuck chain holds its set-aside row's surface and lists what it released"
has "$(jv 'd["why"]')" "it holds only its unlanded rows' surfaces" "X11: … and why"
ok "$(jv 'list(d)')" "['rollout', 'shape', 'scope', 'why', 'held', 'released', 'rows']" "X11: … its keys, in order"
stuck5 ca in_progress
hv --rollout "[[ca]]"
ok "$(jv '[d["scope"], d["held"], d["released"]]')" "['whole', ['vault:Work/Projects/A', 'vault:Work/Projects/B'], []]" "X11: a ready chain holds its whole claim"
mkro p.md "$R" "$OTHER" "$PAUSED" 'paused_for: sign-off'; mkt pt1.md p gate-pending
hv --rollout p
ok "$(jv '[d["shape"], d["scope"], d["held"], d["released"]]')" "['parallel', 'released', [], ['repo:$R']]" "X11: a parallel rollout awaiting sign-off releases its root"
mkt pt2.md p in_progress 'owner: lead'
hv --rollout p
ok "$(jv '[d["scope"], d["held"], d["released"]]')" "['whole', ['repo:$R'], []]" "X11: … one with a running task holds it"
mkdir -p "$S/home/.config/thread/leases"
printf '{"rollout": "p", "written_at": "2026-10-30T10:00:00Z", "since": "2026-10-30T10:00:00Z", "why": "[[cx]] writes repo:%s", "holders": ["cx"], "live": []}\n' "$R" > "$S/home/.config/thread/leases/p.surface-wait.json"
HOME="$S/home" hv --rollout p
ok "$(jv '[d["scope"], d["held"], d["released"]]')" "['released', [], ['repo:$R']]" "X11: … idle in a surface wait (its running task not live in the marker), it releases its root (P41-3)"
has "$(jv 'd["why"]')" "surface wait: [[cx]] writes repo:$R: it holds no Project root against serial chains" "X11: … why names the surface wait"
ST=done mkro pd.md "$R" "$OTHER"
hv --rollout pd
ok "$(jv '[d["scope"], d["held"]]')" "['none', []]" "X11: a done note holds nothing"
hv --rollout nosuch
ok "$rc|$out" "2|" "X11: a note not found exits 2"
scen x12
mkro p.md "$R" "$OTHER"; mkt pt1.md p open 'owner: lead'
LOG=- mkchain cq "$DEMO" q1~open~"\`repo:$R\`"
HOME="$S/home" chk --resume p --repo "$R"
ok "$out|$rc" "refuse cq|3" "X12: a resuming parallel rollout refuses while a chain's unlanded row holds its root"
ok "$(ls -A "$S/home/.config/thread/leases" 2>/dev/null)" "" "X12: … and, without --surface-wait, writes no surface-wait marker (P41-3)"
has "$err" "holds \`repo:$R\` for an unlanded row, which this rollout writes as \`repo:$R\` (ADR 0060): [[p]] waits its turn" "X12: … waits its turn"
mkchain cq "$DEMO" q1~done~"\`repo:$R\`" q2~blocked~'`ext:cms`'
chk --resume p --repo "$R"
ok "$out|$rc" "none|0" "X12: … and passes when only the chain's done rows cover it"
scen x13
mkro p.md "$R" "$OTHER"; mkt pt1.md p open 'owner: lead'
mkrepo "$S/other" https://github.com/demo/other.git
SURF='  - "rep:/x/other"' LOG=- mkchain cz "$DEMO" z1~open~"\`repo:$S/other\`"
chk --resume p --repo "$R"
ok "$out|$rc" "none|0" "X13: a chain whose surfaces: reads as any (a typo) holds only its unlanded rows' cells against a resume"
has "$err" "WARN: cz: surfaces: rep:/x/other is not a surface token" "X13: … with its read-as-any WARN"
hasnt "$err" "holds \`any\`" "X13: … and never says it holds any for an unlanded row"
LOG=- mkchain cb "$OTHER" u1~open~'`ext:cms`'
chs --resume cb --surface ext:cms
ok "$out|$rc" "none|0" "X13: … nor against a resuming chain on another place"
chk --repo "$R" --project Other
ok "$out|$rc" "refuse cz|3" "X13: a new schedule still meets it as any"
SURF='  - "rep:/x/other"' LOG=- mkchain cz "$DEMO" z1~open~'`bogus:x`'
chk --resume p --repo "$R"
ok "$out|$rc" "refuse cz|3" "X13: … and so does a resume once its unlanded row's cell is malformed too (fail closed)"
has "$err" "[[cz]] (Demo; never started) holds \`any\` for an unlanded row" "X13: … naming any"
scen x14
EV0=$THREAD_EVENTS_DIR; export THREAD_EVENTS_DIR="$S/events"
LOG=- mkchain ca "$DEMO" a1~open~"\`repo:$R\`"
mkro p.md "$R" "$OTHER"; mkt pt1.md p in_progress 'owner: lead'; mkt pt2.md p open
chs --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14: a resuming chain refuses while a running parallel rollout holds its root"
has "$err" "[[p]] (Other; " "X14: … naming it"
has "$err" "holds \`repo:$R\`, its Project root, which this chain writes as \`repo:$R\` (ADR 0060): [[ca]] waits its turn" "X14: … and the waits-its-turn line"
mkt pt1.md p open
halt_rec "surface held: [[ca]] writes repo:$R"
chs --resume ca --surface "repo:$R"
ok "$out|$rc" "none|0" "X14: halted by its own surface re-check with nothing in flight, it is no holder (no deadlock, ADR 0060 d5)"
mkro p.md "$R" "$OTHER" "$PAUSED"
chs --resume ca --surface "repo:$R"
ok "$out|$rc" "none|0" "X14: paused with nothing in flight, it is no holder"
mkt pt1.md p in_progress 'owner: lead'
chs --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14: paused with a task still in progress (the pause's drain), it holds its root"
mkro p.md "$R" "$OTHER" 'pause_requested: true'
chs --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14: … and so does a pending pause"
mkro p.md "$R" "$OTHER"
chs --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14: halted with a call still in flight (execute § 7), it holds its root"
mkt pt1.md p review 'owner: lead' 'pr: https://github.com/demo/repo/pull/1' 'integrating: 2026-10-30T10:10+00:00'
chs --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14: … and in Integration too"
# P41-3: a parallel rollout in a surface wait (its marker in $S/home) holds its root only for a call in flight that its
# marker lists, or an Integration already begun; an unreadable marker holds by the old rule, never released.
swm() { mkdir -p "$S/home/.config/thread/leases"; printf '%s\n' "$2" > "$S/home/.config/thread/leases/$1.surface-wait.json"; }
mkj() { printf '{"rollout": "%s", "written_at": "2026-10-30T10:00:00Z", "since": "2026-10-30T10:00:00Z", "why": "[[%s]] writes repo:%s", "holders": ["%s"], "live": [%s]}' "$1" "$2" "$R" "$2" "$3"; }
chsw() { HOME="$S/home" chk --shape serial "$@"; }
STOPLOG="- 2026-10-28T10:00+00:00 Leg 1 began: leg-1 session s in cc-x from /x
- 2026-10-28T10:00+00:00 Leg 1 closed: stopped: out of time"
OLDSNAP="$S/old-snap"; mkdir -p "$OLDSNAP/skills/_shared/scripts"
printf '# an engine from before P41-3\n' > "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
rm -rf "$S/events"; mkro p.md "$R" "$OTHER"; mkt pt1.md p in_progress 'owner: lead'; mkt pt2.md p open
swm p "$(mkj p ca '')"
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "none|0" "X14 (P41-3): idle in a surface wait, its in_progress row not live in the marker: no holder against a chain that reads it"
swm p "$(mkj p ca '"pt1"')"
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14 (P41-3): … with that row live in its marker, it holds its root"
swm p "$(mkj p ca '')"
mkt pt1.md p review 'owner: lead' 'pr: https://github.com/demo/repo/pull/1' 'integrating: 2026-10-30T10:10+00:00'
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14 (P41-3): … an Integration already begun holds it under the marker"
mkt pt1.md p review 'owner: lead' 'pr: https://github.com/demo/repo/pull/1'
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "none|0" "X14 (P41-3): … one only awaiting Integration does not (next holds it)"
mkt pt1.md p open; swm p 'not json'
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14 (P41-3): an unreadable marker, P idle and not halted: it holds its root (fail closed)"
mkt pt1.md p in_progress 'owner: lead'; swm p "$(mkj p ca '')"
LOG=- mkchain ca "$DEMO"$'\n'"engine_snapshot: \"$OLDSNAP\"" a1~open~"\`repo:$R\`"
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14 (P41-3): a resuming chain on an engine snapshot from before P41-3 reads P by the old rule"
LOG=- mkchain ca "$DEMO"$'\n'"engine_snapshot: \"$S/gone-snap\"" a1~open~"\`repo:$R\`"
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X14 (P41-3): … and so does one whose snapshot is gone"
printf '\n# --surface-wait\n' >> "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
LOG=- mkchain ca "$DEMO"$'\n'"engine_snapshot: \"$OLDSNAP\"" a1~open~"\`repo:$R\`"
chsw --resume ca --surface "repo:$R"
ok "$out|$rc" "none|0" "X14 (P41-3): control: a snapshot whose copy names --surface-wait reads the marker"
printf '# an engine from before P41-3\n' > "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
# The three-chain case: P's marker names only c1; c2 meets P's root only through a smoke row, on another file than c1's
rm -f "$T/ca.md" "$T/a1.md"
LOG=- mkchain c1 "$DEMO" k1~open~"\`repo:$R//a.py\`"
LOG="$STOPLOG" mkchain c2 "$OTHER" m1~done~"\`repo:$R//b.py\`" m2~open~"$VA"
mkt pt1.md p open; swm p "$(mkj p c1 '')"
chsw --resume c2 --surface "repo:$R//b.py" --surface vault:Work/Projects/A
ok "$out|$rc" "none|0" "X14 (P41-3): three chains: P waits on c1, and c2, reaching P's root only through a smoke row, passes it"
rm -f "$S/home/.config/thread/leases/p.surface-wait.json"
chsw --resume c2 --surface "repo:$R//b.py" --surface vault:Work/Projects/A
ok "$out|$rc" "refuse p|3" "X14 (P41-3): … control: with no marker, idle P holds it"
export THREAD_EVENTS_DIR="$EV0"

# ── X16 (P41-3): check --surface-wait, the parallel lead's Surface re-check, owns the rollout's surface-wait marker ──
scen x16
EV0=$THREAD_EVENTS_DIR; export THREAD_EVENTS_DIR="$S/events"
MK="$S/home/.config/thread/leases/p.surface-wait.json"; mkdir -p "$S/home"   # the marker needs a home dir
chw() { HOME="$S/home" chk "$@"; }
mj() { python3 -c 'import json, sys; d = json.load(open(sys.argv[1])); print(eval(sys.argv[2]))' "$MK" "$1"; }
there() { [ -e "$1" ] && echo y || echo n; }
STOPLOG="- 2026-10-28T10:00+00:00 Leg 1 began: leg-1 session s in cc-x from /x
- 2026-10-28T10:00+00:00 Leg 1 closed: stopped: out of time"
OLDSNAP="$S/old-snap"; mkdir -p "$OLDSNAP/skills/_shared/scripts"
printf '# an engine from before P41-3\n' > "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
mkro p.md "$R" "$OTHER"; mkt pt1.md p in_progress 'owner: lead'
LOG=- mkchain cq "$DEMO" q1~open~"\`repo:$R\`"
chw --resume p --repo "$R" --surface-wait --running pt1
ok "$out|$rc" "refuse cq|3" "X16 (a): a chain on P's root: refuse, exit 3"
ok "$(mj '[d["rollout"], d["why"], d["holders"], d["live"]]')" "['p', '[[cq]] writes repo:$R', ['cq'], ['pt1']]" \
   "X16 (a): … and the marker names the first holder, its token, the holders and the live calls"
ok "$(mj 'd["since"] == d["written_at"]')" "True" "X16 (a): … since is now on a first refusal"
has "$err" "holds \`repo:$R\` for an unlanded row, which this rollout writes as \`repo:$R\`" "X16 (a): … today's holder line"
# (h) --running is required; every refusal before the marker is touched leaves it byte-identical
cp "$MK" "$S/mk0"
chw --resume p --repo "$R" --surface-wait
ok "$rc|$out" "2|" "X16 (h): --surface-wait without --running exits 2"
has "$err" "--surface-wait needs --running" "X16 (h): … saying so"
cmp -s "$MK" "$S/mk0"; ok "$?" 0 "X16 (h): … the marker byte-identical"
chw --resume p --repo "$R" --running pt1
ok "$rc|$out" "2|" "X16 (h): --running without --surface-wait exits 2"
has "$err" "--running is --surface-wait's" "X16 (h): … saying so"
cmp -s "$MK" "$S/mk0"; ok "$?" 0 "X16 (h): … the marker byte-identical"
chw --resume p --repo /nonexistent --surface-wait --running ""
ok "$rc|$out" "2|" "X16 (h): check's own validation (a --repo that is no directory) exits 2"
has "$err" "not a directory" "X16 (h): … saying so"
cmp -s "$MK" "$S/mk0"; ok "$?" 0 "X16 (h): … the marker byte-identical"
chw --shape serial --resume p --surface "repo:$R" --surface-wait --running ""
ok "$rc|$out" "2|" "X16 (h): --surface-wait on a serial check exits 2"
has "$err" "--surface-wait is the parallel resume check's" "X16 (h): … saying so"
# (f) since carries over across refusals
since0=$(mj 'd["since"]')
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc|$(mj 'd["since"]')|$(mj 'd["live"]')" "refuse cq|3|$since0|[]" "X16 (f): a second refusal carries since over, live from --running"
# (b) a pass deletes it
mkchain cq "$DEMO" q1~done~"\`repo:$R\`"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc|$(there "$MK")" "none|0|n" "X16 (b): once the row is done the check passes and the marker is gone"
# (c) a marker it cannot delete
mkdir -p "$MK/x"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$rc|$out" "2|" "X16 (c): a directory at the marker path: exit 2"
has "$err" "cannot delete" "X16 (c): … cannot delete"
rm -rf "$MK"
# (d) a marker it cannot write
LOG=- mkchain cq "$DEMO" q1~open~"\`repo:$R\`"
chmod 555 "$S/home/.config/thread/leases"
chw --resume p --repo "$R" --surface-wait --running ""
chmod 755 "$S/home/.config/thread/leases"
ok "$rc|$out|$(there "$MK")" "2||n" "X16 (d): a refusal whose marker cannot be written: exit 2"
has "$err" "cannot write" "X16 (d): … cannot write"
# (e) a check its deadline cuts is unanswered, exit 4, and writes the marker
THREAD_SURFACE_CHECK_DEADLINE=0.001 chw --resume p --repo "$R" --surface-wait --running pt1
ok "$out|$rc" "unanswered|4" "X16 (e): a check cut by its deadline: unanswered, exit 4"
ok "$(mj 'd["why"].startswith("surface re-check unanswered after")')|$(mj 'd["holders"]')|$(mj 'd["live"]')" "True|[]|['pt1']" \
   "X16 (e): … its marker says so"
since1=$(mj 'd["since"]')
chw --resume p --repo "$R" --surface-wait --running pt1
ok "$out|$rc|$(mj 'd["why"]')|$(mj 'd["since"]')" "refuse cq|3|[[cq]] writes repo:$R|$since1" \
   "X16 (e, f): a normal run deletes it and writes its own, since carried over from the unanswered one"
# (g) the deadline fires inside chain_hold: SurfaceDeadline is a BaseException, so no `except Exception` swallows it
cat > "$S/x16g.py" <<'PY'
import contextlib, importlib.util, io, json, os, sys, time, types
check, tasks, repo, mk, mode = sys.argv[1:6]
spec = importlib.util.spec_from_file_location("ur_x16g", check)
ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
state = {"entered": False, "finished": False}
class StubRefuse(Exception):
    pass
class StubChain:
    def __init__(self, ctx):
        state["entered"] = True
        time.sleep(10)
        state["finished"] = True
stub = types.SimpleNamespace(Chain=StubChain, Refuse=StubRefuse, chain_read=lambda ctx, chain: {})
ur.load_leg = lambda rr: stub
if mode == "fake":
    class Fake(Exception):
        pass
    ur.SurfaceDeadline = Fake
os.environ["THREAD_SURFACE_CHECK_DEADLINE"] = "1"
sys.argv = ["unfinished-rollout.py", "check", "--tasks-dir", tasks, "--resume", "p", "--repo", repo, "--surface-wait",
            "--running", "pt1"]
out, t0 = io.StringIO(), time.time()
with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
    try:
        rc = ur.main()
    except SystemExit as e:
        rc = e.code
took = time.time() - t0
why = json.load(open(mk))["why"] if os.path.exists(mk) else None
print(f"{out.getvalue().strip()}|{rc}|{state['entered']}|{state['finished']}|{why}|{took < 5}")
if mode == "real":
    print(issubclass(ur.SurfaceDeadline, BaseException) and not issubclass(ur.SurfaceDeadline, Exception))
PY
gout=$(HOME="$S/home" python3 "$S/x16g.py" "$CHECK" "$T" "$R" "$MK" real)
ok "$(printf '%s' "$gout" | head -1)" "unanswered|4|True|False|surface re-check unanswered after 1 s|True" \
   "X16 (g): the alarm inside chain_hold reads unanswered (exit 4), the stub cut mid-sleep, in under 5 s"
ok "$(printf '%s' "$gout" | sed -n 2p)" "True" "X16 (g): … SurfaceDeadline is a BaseException, never an Exception"
gout=$(HOME="$S/home" python3 "$S/x16g.py" "$CHECK" "$T" "$R" "$MK" fake)
hasnt "$gout" "unanswered|4" "X16 (g): control: with an Exception in its place, chain_read_of swallows it and the run is no unanswered"
# (i) a legacy holder: cq on an engine snapshot from before P41-3 reaches P's root, so P halts as before (exit 5)
LOG=- mkchain cq "$DEMO"$'\n'"engine_snapshot: \"$OLDSNAP\"" q1~open~"\`repo:$R\`"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc|$(there "$MK")" "refuse cq|5|n" "X16 (i): a refusal while a chain on a pre-P41-3 snapshot reaches the root: exit 5, no marker"
has "$err" "legacy: [[cq]]: its engine snapshot $OLDSNAP is from before P41-3: it reads no surface wait, so this rollout halts as before P41-3 (ADR 0043, ADR 0060 d5)" \
   "X16 (i): … with its legacy line"
has "$err" "holds \`repo:$R\` for an unlanded row" "X16 (i): … after today's holder line"
HOME="$S/home" python3 "$CHECK" hold --tasks-dir "$T" --rollout p > "$S.out" 2> "$S.err"
ok "$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["scope"])' "$S.out")" "whole" "X16 (i): … and hold reads P whole"
# (l) without --surface-wait the same fixture is today's exit 3
chw --resume p --repo "$R"
ok "$out|$rc" "refuse cq|3" "X16 (l): without --surface-wait, today's refusal (exit 3)"
printf '\n# --surface-wait\n' >> "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc|$(there "$MK")" "refuse cq|3|y" "X16 (i): control: a snapshot whose copy names --surface-wait is current: exit 3 and a marker"
printf '# an engine from before P41-3\n' > "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
# (j) a gone snapshot reads as legacy
LOG=- mkchain cq "$DEMO"$'\n'"engine_snapshot: \"$S/gone-snap\"" q1~open~"\`repo:$R\`"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc" "refuse cq|5" "X16 (j): a stamp naming a gone snapshot reads as legacy: exit 5"
has "$err" "legacy: [[cq]]: its engine snapshot $S/gone-snap cannot be read" "X16 (j): … cannot be read"
# (k) three parties: P refuses on unstamped c1; legacy c2 meets P's root only through a smoke row
rm -f "$T/cq.md" "$T/q1.md"
LOG=- mkchain c1 "$DEMO" k1~open~"\`repo:$R\`"
LOG="$STOPLOG" mkchain c2 "$OTHER"$'\n'"engine_snapshot: \"$OLDSNAP\"" m1~done~"\`repo:$R//b.py\`" m2~open~"$VA"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc|$(there "$MK")" "refuse c1|5|n" "X16 (k): a legacy chain reaching the root only through a smoke row: exit 5, no marker"
has "$err" "legacy: [[c2]]" "X16 (k): … naming it"
LOG="$STOPLOG" mkchain c2 "$OTHER" m1~done~"\`repo:$R//b.py\`" m2~open~"$VA"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc|$(there "$MK")" "refuse c1|3|y" "X16 (k): … with c2 unstamped, exit 3 and a marker"
# (m) a later row launches in P's root: legacy_reach reads every unlanded row's launch folder
rm -f "$T/c2.md" "$T/m1.md" "$T/m2.md"
LOG=- mkchain c3 "$OTHER"$'\n'"engine_snapshot: \"$OLDSNAP\"" r1~open~'`vault:Work/Projects/Z`' r2~open~'`vault:Work/Projects/Y`'~"@$R"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc" "refuse c1|5" "X16 (m): a legacy chain with a later row launched in P's root: exit 5"
has "$err" "legacy: [[c3]]" "X16 (m): … naming it"
LOG=- mkchain c3 "$OTHER"$'\n'"engine_snapshot: \"$OLDSNAP\"" r1~open~'`vault:Work/Projects/Z`' r2~open~'`vault:Work/Projects/Y`'~"@/x"
chw --resume p --repo "$R" --surface-wait --running ""
ok "$out|$rc" "refuse c1|3" "X16 (m): control: launched from /x, it reaches nothing there: exit 3"
# (n) legacy_reach itself, in-process
nout=$(python3 - "$CHECK" "$T" "$R" <<'PY'
import importlib.util, sys
from pathlib import Path
check, tasks, repo = sys.argv[1:4]
spec = importlib.util.spec_from_file_location("ur_x16n", check)
ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
SC = ur.load_sc()
git, vault = SC.Git(), ur.vault_root(Path(tasks))
z = SC.parse_token("vault:Work/Projects/Z")
base = {"claim": [z], "unlanded": [z], "ws": [z], "wsFolders": []}
print(("repo", repo) in ur.legacy_reach({**base, "folders": [repo]}, git, vault),
      ("repo", repo) in ur.legacy_reach({**base, "folders": []}, git, vault),
      ("repo", repo) in ur.legacy_reach({"claim": [f"repo:{repo}//x.py"], "unlanded": [], "ws": [], "folders": [],
                                         "wsFolders": []}, git, vault))
PY
)
ok "$nout" "True False True" "X16 (n): legacy_reach takes an unlanded row's launch folder's checkout, and turn's of its claim"
# (o) the run order: the delete runs with no timer armed, before the compute, which runs with it armed
printf '{"rollout": "p", "written_at": "2026-11-01T00:00:00Z", "since": "2026-11-01T00:00:00Z", "why": "x", "holders": ["c1"], "live": []}\n' > "$MK"
oout=$(HOME="$S/home" THREAD_SURFACE_CHECK_DEADLINE=30 python3 - "$CHECK" "$T" "$R" "$MK" <<'PY'
import contextlib, importlib.util, io, json, os, signal, sys
check, tasks, repo, mk = sys.argv[1:5]
spec = importlib.util.spec_from_file_location("ur_x16o", check)
ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
rec = []
load_rr, check_resume = ur.load_rr, ur.check_resume
def wrapped_rr():
    rr = load_rr()
    drop = rr._surface_wait_drop
    def logged(stem):
        rec.append((signal.getitimer(signal.ITIMER_REAL)[0], os.path.exists(mk)))
        return drop(stem)
    rr._surface_wait_drop = logged
    return rr
def wrapped_cr(*a, **k):
    rec.append(("compute", signal.getitimer(signal.ITIMER_REAL)[0]))
    return check_resume(*a, **k)
ur.load_rr, ur.check_resume = wrapped_rr, wrapped_cr
def run(*extra):
    sys.argv = ["unfinished-rollout.py", "check", "--tasks-dir", tasks, "--resume", "p", "--repo", repo, "--surface-wait",
                *extra]
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        try:
            return ur.main()
        except SystemExit as e:
            return e.code
rc = run("--running", "pt1")
ok = len(rec) == 2 and rec[0] == (0.0, True) and rec[1][0] == "compute" and rec[1][1] > 0
print(ok, rc, json.load(open(mk))["since"], signal.getitimer(signal.ITIMER_REAL)[0])
rec.clear()
print(run(), rec)
PY
)
ok "$(printf '%s' "$oout" | head -1)" "True 3 2026-11-01T00:00:00Z 0.0" \
   "X16 (o): the delete runs unarmed with the marker standing, then the compute armed; since carried; disarmed after"
ok "$(printf '%s' "$oout" | sed -n 2p)" "2 []" "X16 (o): … and a missing --running exits 2 before reconcile-rollout.py loads"
# (p) a wikilinked --running entry is stored as its slug, as `next --running` reads it: an entry left `[[pt1]]` would
# match no stem, so parallel_hold would read pt1's call in flight as none and release P's root while pt1 still writes it
chw --resume p --repo "$R" --surface-wait --running '[[pt1]]'
ok "$out|$rc|$(mj 'd["live"]')" "refuse c1|3|['pt1']" "X16 (p): a wikilinked --running entry is written to live as its slug"
chw --shape serial --resume c1 --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X16 (p): … so pt1's call in flight, live in the marker, still holds P's root against a resuming chain"
printf '{"rollout": "p", "written_at": "2026-11-01T00:00:00Z", "since": "2026-11-01T00:00:00Z", "why": "x", "holders": ["c1"], "live": ["[[pt1]]"]}\n' > "$MK"
chw --shape serial --resume c1 --surface "repo:$R"
ok "$out|$rc" "refuse p|3" "X16 (p): … and a marker whose live holds the wikilink reads it as its slug too"
export THREAD_EVENTS_DIR="$EV0"
# X15 (p33-3 beside ADR 0060): the release WARNs and both --resume reads keep the nested-checkout rule, as the schedule
# checks do: a checkout nested inside another by path is its own repo, so it never meets a hold or a release on the
# outer one, while a path inside the outer checkout itself still does.
scen x15
M="$S/mono"; mkrepo "$M" https://github.com/demo/mono.git; mkrepo "$M/nested" https://github.com/demo/nested.git
mkdir -p "$M/sub"
mkchain cq "$DEMO" q1~done~"\`repo:$M\`" q2~blocked~'`ext:cms`'
chk --repo "$M/nested" --project Other
ok "$out|$rc" "none|0" "X15: a parallel run on a checkout nested in a stuck chain's released place → none"
hasnt "$err" "released repo:$M," "X15: … with no released WARN: the nested checkout is a separate repo"
chs --surface "repo:$M/nested" --project Other
ok "$out|$rc" "none|0" "X15: a chain on the nested checkout → none"
hasnt "$err" "released repo:$M," "X15: … with no released WARN either"
chk --repo "$M/sub" --project Other
ok "$out|$rc" "none|0" "X15 control: a parallel run inside the outer checkout itself → none"
has "$err" "released repo:$M, which this run claims" "X15 control: … with the released WARN"
mkro p.md "$M/nested" "$OTHER"; mkt pt1.md p open 'owner: lead'
LOG=- mkchain cq "$DEMO" q1~open~"\`repo:$M\`"
chk --resume p --repo "$M/nested"
ok "$out|$rc" "none|0" "X15: a resuming parallel rollout in the nested checkout never waits on a chain's unlanded row on the outer one"
mkro p.md "$M/sub" "$OTHER"
chk --resume p --repo "$M/sub"
ok "$out|$rc" "refuse cq|3" "X15 control: … one rooted inside the outer checkout itself waits its turn"
rm "$T/cq.md"
LOG=- mkchain ca "$DEMO" a1~open~"\`repo:$M\`"
mkro p.md "$M/nested" "$OTHER"; mkt pt1.md p in_progress 'owner: lead'
chs --resume ca --surface "repo:$M"
ok "$out|$rc" "none|0" "X15: a resuming chain on the outer checkout never waits on a running parallel rollout in the nested one"
mkro p.md "$M/sub" "$OTHER"
chs --resume ca --surface "repo:$M"
ok "$out|$rc" "refuse p|3" "X15 control: … one rooted inside the outer checkout itself holds it"

# S15 (ADR 0067 d4, a chain that works it in place): --checkout, the chain's checkouts from serial-chains.py. Two chains on
# different files of one checkout are both scheduled, with a WARN that they work it a chain at a time; a --checkout entry meets an
# in-place parallel root as a token does, so a chain that names no file there still refuses beside it, never beside a
# clone root (S13).
scen s15
W="$S/w"; mkrepo "$W" https://github.com/demo/w.git; W2="$S/w2"; mkrepo "$W2" https://github.com/demo/w2.git
LOG=- LFOLD="$W" mkchain ca "$DEMO" a1~open~"\`repo:$W//a.py\`"
chs --surface "repo:$W//b.py" --checkout "$W" --project Other
ok "$out|$rc" "none|0" "S15: a chain on another file of a live chain's checkout is scheduled"
has "$err" "WARN: [[ca]] (Demo; never started) works $W in place too, with no Chain copy: the two work it a chain at a time: the one that comes first (by rank: a chain that has begun before one that has not, then estate rank, then the first to begin, else by slug) lands every unlanded row it has there before the other begins a Leg in it" "S15: … with the works-too WARN, chain-level"
chs --surface "vault:Work/Tasks/x.md" --checkout "$W" --project Other
has "$err" "WARN: [[ca]] (Demo; never started) works $W in place too" "S15: … a chain that names no file there, through its --checkout"
chs --surface "repo:$W//a.py" --checkout "$W" --project Other
has "$err" "also predicts repo:$W//a.py" "S15 control: one naming the same file gets the takes-turns WARN instead"
hasnt "$err" "works $W in place too" "S15 control: … and only that one"
chs --surface "repo:$W2//b.py" --checkout "$W2" --project Other
ok "$out|$rc|$err" "none|0|" "S15 control: a chain in another checkout: no WARN"
COPIES='chain_copies: []' LOG=- LFOLD="$W" mkchain ca "$DEMO" a1~open~"\`repo:$W//a.py\`"
chs --surface "repo:$W//b.py" --checkout "$W" --project Other
ok "$out|$rc|$err" "none|0|" "S15c: a live chain in its own Chain copies gives no works-too WARN"
chs --surface "repo:$W//a.py" --checkout "$W" --project Other
has "$err" "also predicts repo:$W//a.py" "S15c: … while one naming the same file still gets the takes-turns WARN"
LOG=- LFOLD="$W" mkchain ca "$DEMO" a1~open~"\`repo:$W//a.py\`"
mkro ro-x.md "$R" "$OTHER"
chs --surface "vault:Work/Tasks/x.md" --checkout "$R" --project Demo
ok "$out|$rc" "refuse ro-x|3" "S15: a reach-only chain whose --checkout is an in-place parallel root refuses"
has "$err" "[[ro-x]] (Other; never started) is an unfinished parallel rollout whose Project root $R (repo:$R) overlaps this chain's repo:$R" "S15: … naming the root"
mkrepo "$S/repo-rollout" https://github.com/demo/repo.git
mkro ro-x.md "$S/repo-rollout" "$OTHER"
chs --surface "vault:Work/Tasks/x.md" --checkout "$R" --project Demo
ok "$out|$rc" "none|0" "S15: … never one rooted in its clone (S13)"
for c in "with parallel|--repo $R --project Demo --checkout $R" "relative|--shape serial --surface ext:x --checkout rel/dir --project Demo"; do
  label=${c%%|*}; set -- ${c#*|}
  python3 "$CHECK" check --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?
  ok "$rc|$(cat "$S.out")|$(wc -l < "$S.err" | tr -d ' ')" "2||1" "S15: a --checkout $label exits 2, no stdout, one stderr line"
done

# S16: 2b reads a chain's unlanded rows' launch checkouts too: a parallel run rooted in place where a reach-only chain's
# unlanded row is launched would share its index and HEAD; one in the clone would not.
scen s16
LOG=- LFOLD="$R" mkchain cr "$DEMO" r1~open~'`vault:Work/Tasks/r1.md`'
chk --repo "$R" --project Other
ok "$out|$rc" "refuse cr|3" "S16: a parallel run in place where a reach-only chain's unlanded row is launched refuses"
has "$err" "[[cr]] (Demo; never started) is a serial chain working repo:$R in place, where this run would share its index and HEAD (ADR 0042)" "S16: … naming the checkout"
mkrepo "$S/repo-rollout" https://github.com/demo/repo.git
chk --repo "$S/repo-rollout" --project Other
ok "$out|$rc" "none|0" "S16: … a run in its rollout clone does not"
mkt r1.md cr done
chk --repo "$R" --project Other
ok "$out|$rc" "none|0" "S16: … nor once its row has landed"

# ── T1-T13: a resuming chain's order, its yield and the interim waits (ADR 0067 d4) ──────────────────────
# lg <began stamp> [closed] — a Leg log: Leg 1 began from $LFOLD (or /x), then closed `stopped: out of time` unless
# the second argument is `open`.
lg() { printf -- '- %s Leg 1 began: leg-1 session s in cc-x from %s' "$1" "${LFOLD:-/x}"
  [ "${2:-}" = open ] || printf '\n- %s Leg 1 closed: stopped: out of time' "$1"; }
D28=2026-10-28T10:00+00:00; D29=2026-10-29T10:00+00:00
tscen() { scen "$1"; W="$S/w"; mkrepo "$W" https://github.com/demo/w.git; W2="$S/w2"; mkrepo "$W2" https://github.com/demo/w2.git; }
tscen t1
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain hb "$DEMO" b1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W" mkchain rn "$OTHER" n1~open~"\`repo:$W//f.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "refuse hb|3" "T1: a never-begun chain waits on an idle begun holder of the same file (O)"
has "$err" "[[hb]] (Demo; has run: " "T1: … naming it"
has "$err" "holds \`repo:$W//f.py\` for an unlanded row and began first, which this chain writes as \`repo:$W//f.py\` (ADR 0067 d4): [[rn]] waits its turn: re-run once [[hb]] lands its rows there" "T1: … with the began-first line"
chs --resume hb --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T1: … and the holder's resume passes"
tscen t2
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain ea "$DEMO" a1~open~"\`repo:$W//f.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain la "$OTHER" b1~open~"\`repo:$W//f.py\`"
chs --resume ea --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T2: the chain that began first passes against a later begun holder"
chs --resume la --surface "repo:$W//f.py"
ok "$out|$rc" "refuse ea|3" "T2: … and the later one waits"
tscen t3
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain ea "$DEMO" a1~open~"\`repo:$W//a.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain la "$OTHER" b1~open~"\`repo:$W//b.py\`"
chs --resume la --surface "repo:$W//b.py"
ok "$out|$rc" "refuse ea|3" "T3: (interim) two chains on different files of one checkout: the later waits"
has "$err" "[[ea]] (Demo; has run: " "T3: … naming the earlier"
has "$err" "holds \`repo:$W\` for an unlanded row and began first, which this chain writes as \`repo:$W\`" "T3: … at checkout level, repo:\$W"
chs --resume ea --surface "repo:$W//a.py"
ok "$out|$rc" "none|0" "T3: … the earlier passes"
LOG=$(LFOLD="$W2" lg $D28) LFOLD="$W2" mkchain ea "$DEMO" a1~open~"\`repo:$W2//a.py\`"
chs --resume la --surface "repo:$W//b.py"
ok "$out|$rc" "none|0" "T3 control: the holder in another checkout: the later passes"
tscen t4
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain za "$DEMO" a1~open~"\`repo:$W//f.py\`"
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain ab "$OTHER" b1~open~"\`repo:$W//f.py\`"
chs --resume za --surface "repo:$W//f.py"
ok "$out|$rc" "refuse ab|3" "T4: equal began stamps break by slug: the higher slug waits"
has "$err" "holds \`repo:$W//f.py\` for an unlanded row and comes first by slug (both began at the same stamp)" "T4: … saying so, never began first"
hasnt "$err" "began first" "T4: … only that"
chs --resume ab --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T4: … the lower passes"
tscen t5
LOG=- LFOLD="$W" mkchain na "$DEMO" a1~open~"\`repo:$W//a.py\`"
LOG=- LFOLD="$W" mkchain nb "$OTHER" b1~open~"\`repo:$W//b.py\`"
chs --resume nb --surface "repo:$W//b.py"
ok "$out|$rc" "refuse na|3" "T5: two never-begun chains in one checkout: the higher slug waits"
has "$err" "holds \`repo:$W\` for an unlanded row and comes first by slug (neither has begun)" "T5: … by slug"
chs --resume na --surface "repo:$W//a.py"
ok "$out|$rc" "none|0" "T5: … only the lower slug passes"
tscen t6
LOG=$(lg $D28) mkchain ea "$DEMO" a1~open~"$VA"
LOG=$(lg $D29) mkchain la "$OTHER" b1~open~"$VA"
chs --resume la --surface vault:Work/Projects/A
ok "$out|$rc" "refuse ea|3" "T6: two chains on one vault place, both scheduled: the later waits, so they never deadlock"
chs --resume ea --surface vault:Work/Projects/A
ok "$out|$rc" "none|0" "T6: … the earlier passes"
# T7-T8: a stuck earlier A (x.py done, its smoke row; y.py set aside, its own) and a later B on x.py, all in $W.
tscen t7
LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: chain stuck: 1 set aside" LFOLD="$W" mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W//y.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain sb "$OTHER" b1~open~"\`repo:$W//x.py\`"
chs --resume sb --surface "repo:$W//x.py"
ok "$out|$rc" "none|0" "T7: a stuck earlier chain works no checkout (ADR 0060): the later one on its released file passes"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W//y.py"
ok "$out|$rc" "refuse sb|3" "T7: … and the stuck one, resumed, yields to it (Y: whoever released a place yields it)"
has "$err" "[[sb]] (Other; has run: " "T7: … naming it"
has "$err" "holds \`repo:$W//x.py\` for an unlanded row, which this chain writes as \`repo:$W//x.py\` (ADR 0060): [[sa]] waits its turn" "T7: … by ADR 0060's yield, on the file"
mkt a2.md sa open
chs --resume sb --surface "repo:$W//x.py"
ok "$out|$rc" "refuse sa|3" "T7 control: once sa's row is claimable again it works \$W, and the later one waits (O)"
has "$err" "holds \`repo:$W\` for an unlanded row and began first" "T7 control: … at checkout level"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W//y.py"
ok "$out|$rc" "none|0" "T7 control: … while sa no longer yields to a chain that waits on it"
tscen t8
LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: chain stuck: 1 set aside" LFOLD="$W" mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W//y.py\`"
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" mkchain sb "$OTHER" b1~open~"\`repo:$W//x.py\`"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W//y.py"
ok "$out|$rc" "refuse sb|3" "T8: … with the later one's Leg open, the earlier waits on it (M)"
has "$err" "[[sb]] (Other; has run: " "T8: … naming it"
has "$err" "holds \`repo:$W\` with its open Leg 1, where this chain's next Leg works as \`repo:$W\` (ADR 0067 d4: a chain works it in place): [[sa]] waits its turn: re-run once [[sb]]'s Leg 1 closes" "T8: … and its open Leg"
# T9: an earlier R whose next Leg smoke-tests a row in $W (its own rows in $W2) and a later H with an open Leg in $W.
tscen t9
LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: handoff to Leg 2 in cc-x from $W2" mkchain rr "$DEMO" r1~done~"\`repo:$W//x.py\`"~"@$W" r2~open~"\`repo:$W2//z.py\`"~"@$W2"
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" mkchain hh "$OTHER" h1~open~"\`repo:$W//h.py\`"
chs --resume rr --surface "repo:$W//x.py" --surface "repo:$W2//z.py"
ok "$out|$rc" "refuse hh|3" "T9: an earlier chain whose next Leg works in a checkout another's open Leg works waits (M)"
has "$err" "holds \`repo:$W\` with its open Leg 1" "T9: … naming the checkout"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain hh "$OTHER" h1~open~"\`repo:$W//h.py\`"
chs --resume rr --surface "repo:$W//x.py" --surface "repo:$W2//z.py"
ok "$out|$rc" "none|0" "T9 control: once that Leg closes, the earlier passes"
# T10: a take-over (R's own Leg open, dead) waits only on another chain's open Leg.
tscen t10
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" mkchain rt "$DEMO" r1~open~"\`repo:$W//r.py\`"
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain he "$OTHER" h1~open~"\`repo:$W//h.py\`"
chs --resume rt --surface "repo:$W//r.py"
ok "$out|$rc" "none|0" "T10: a take-over passes an earlier idle chain in its checkout (T)"
LOG=$(LFOLD="$W" lg $D28 open) LFOLD="$W" mkchain he "$OTHER" h1~open~"\`repo:$W//h.py\`"
chs --resume rt --surface "repo:$W//r.py"
ok "$out|$rc" "refuse he|3" "T10 control: … but waits on its open Leg (M)"
has "$err" "with its open Leg 1" "T10 control: … naming it"
# T11: each chain's smoke row on the other's own place (vault): only the later one yields.
tscen t11
LOG=$(lg $D28) mkchain ya "$DEMO" a1~done~"$VA" a2~open~"$VB"
LOG=$(lg $D29) mkchain yb "$OTHER" b1~done~"$VB" b2~open~"$VA"
chs --resume ya --surface vault:Work/Projects/A --surface vault:Work/Projects/B
ok "$out|$rc" "none|0" "T11: a mutual yield: the earlier chain passes"
chs --resume yb --surface vault:Work/Projects/B --surface vault:Work/Projects/A
ok "$out|$rc" "refuse ya|3" "T11: … only the later one waits"
has "$err" "[[ya]] (Demo; has run: " "T11: … by ADR 0060's yield"
has "$err" "holds \`vault:Work/Projects/B\` for an unlanded row, which this chain writes as \`vault:Work/Projects/B\` (ADR 0060): [[yb]] waits its turn" "T11: … its line kept verbatim"
# T12: a stalled chain (a row in progress, its Leg closed) has no open Leg.
tscen t12
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain re "$DEMO" r1~open~"\`repo:$W//r.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain hs "$OTHER" h1~in_progress~"\`repo:$W//h.py\`"~'owner: leg-1'
chs --resume re --surface "repo:$W//r.py"
ok "$out|$rc" "none|0" "T12: a stalled chain is no open Leg: the earlier chain passes"
chs --resume hs --surface "repo:$W//h.py"
ok "$out|$rc" "refuse re|3" "T12: … and the stalled one's resume waits on it (O)"
# T13: a resuming chain leg.py cannot read fails closed.
tscen t13
printf 'no frontmatter\n' > "$T/bad.md"
python3 "$CHECK" check --tasks-dir "$T" --shape serial --resume bad --surface ext:x > "$S.out" 2> "$S.err"; rc=$?
ok "$rc|$(cat "$S.out")|$(wc -l < "$S.err" | tr -d ' ')" "2||1" "T13: an unreadable resuming chain exits 2, no stdout, one stderr line"
has "$(cat "$S.err")" "unfinished-rollout: --resume bad: its chain is unreadable" "T13: … naming it"

# T14 (the round-1 review's repro): three chains whose waits would close a cycle. ca (first) smoke-tests F, which cc
# owns; cb owns H, which ca owns; cc owns G, which cb owns. ca's yield toward cc lands only on a chain free to run, and
# cc waits on cb, so ca goes first: every wait points down the order and the chain that began first runs.
D27=2026-10-27T10:00+00:00; D30=2026-10-30T10:00+00:00
tscen t14
LOG=$(lg $D27) mkchain ca "$DEMO" a1~done~"$VA" a2~open~"$VC"
LOG=$(lg $D28) mkchain cb "$OTHER" b1~open~"$VC" b2~open~"$VB"
LOG=$(lg $D29) mkchain cc "$OTHER" c1~open~"$VB" c2~open~"$VA"
chs --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/C
ok "$out|$rc" "none|0" "T14: three chains: the first passes, its yield toward a chain that waits on another dropped"
chs --resume cb --surface vault:Work/Projects/C --surface vault:Work/Projects/B
ok "$out|$rc" "refuse ca|3" "T14: … the second waits on the first (O)"
has "$err" "holds \`vault:Work/Projects/C\` for an unlanded row and began first" "T14: … on the place they share"
chs --resume cc --surface vault:Work/Projects/B --surface vault:Work/Projects/A
ok "$out|$rc" "refuse cb|3" "T14: … and the third on the second (O): no cycle, so a Leg begins"
hasnt "$err" "[[ca]]" "T14: … and never on the first, whose smoke row only it owns"
fmset cb.md status dropped
chs --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/C
ok "$out|$rc" "refuse cc|3" "T14 control: with the middle chain gone the third waits on no one, so the first yields to it (Y)"
has "$err" "holds \`vault:Work/Projects/A\` for an unlanded row, which this chain writes as \`vault:Work/Projects/A\` (ADR 0060): [[ca]] waits its turn" "T14 control: … ADR 0060's line"
chs --resume cc --surface vault:Work/Projects/B --surface vault:Work/Projects/A
ok "$out|$rc" "none|0" "T14 control: … and the third passes"
# T15 (the round-1 review's repro): S3 schedules a chain on a stuck chain's released file in its checkout. The released
# WARN says the stuck one reclaims it on resume and waits its turn: so it does, and the new chain never waits on it.
tscen t15
LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: chain stuck: 1 set aside" LFOLD="$W" mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W//y.py\`"
chs --surface "repo:$W//x.py" --checkout "$W" --project Other
ok "$out|$rc" "none|0" "T15: a chain on a stuck chain's released file is scheduled"
has "$err" "released repo:$W//x.py, which this run claims: it reclaims it on resume and then waits its turn while this run holds it" "T15: … with the released WARN"
hasnt "$err" "works $W in place too" "T15: … and no works-too WARN: a stuck chain works no checkout"
LOG=- LFOLD="$W" mkchain nc "$OTHER" n1~open~"\`repo:$W//x.py\`"
chs --resume nc --surface "repo:$W//x.py"
ok "$out|$rc" "none|0" "T15: its first Leg begins: it never waits on the stuck chain"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W//y.py"
ok "$out|$rc" "refuse nc|3" "T15: … and the stuck chain, resumed, waits its turn, as the WARN said"
# T16: (M)'s file half. ca does not yield to cc while cc waits on cb, so ca's Leg 2 opens on F; once cb is gone cc is
# free, and its Leg waits on ca's open Leg wherever their write sets meet (vault places have no checkout).
tscen t16
LOG="- $D27 Leg 1 began: leg-1 session s in cc-x from /x
- $D27 Leg 1 closed: stopped: out of time" mkchain ca "$DEMO" a1~done~"$VA" a2~open~"$VC"
LOG=$(lg $D28) mkchain cb "$OTHER" b1~open~"$VB"
LOG=$(lg $D29) mkchain cc "$OTHER" c1~open~"$VB" c2~open~"$VA"
chs --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/C
ok "$out|$rc" "none|0" "T16: the first chain goes first: the later owner of its smoke row waits on another"
LOG="- $D27 Leg 1 began: leg-1 session s in cc-x from /x
- $D27 Leg 1 closed: stopped: out of time
- $D30 Leg 2 began: leg-2 session s in cc-x from /x" mkchain ca "$DEMO" a1~done~"$VA" a2~open~"$VC"
fmset cb.md status dropped
chs --resume cc --surface vault:Work/Projects/B --surface vault:Work/Projects/A
ok "$out|$rc" "refuse ca|3" "T16: once free, the later chain waits on the first one's open Leg on that place (M)"
has "$err" "[[ca]] (Demo; has run: " "T16: … naming it"
has "$err" "holds \`vault:Work/Projects/A\` with its open Leg 2, which this chain writes as \`vault:Work/Projects/A\` (ADR 0060): [[cc]] waits its turn: re-run once [[ca]]'s Leg 2 closes" "T16: … and its open Leg"
chs --resume cc --surface vault:Work/Projects/B
ok "$out|$rc" "none|0" "T16 control: a Leg writing none of the open Leg's places passes"

# T1c-T16c (ADR 0067 d2): two chains that both work in Chain copies (`chain_copies:` on both notes) share no index or
# HEAD, so they meet only file to file: the checkout-level waits are gone (T3c, T5c, T8c, T9c), the vault file waits stay
# (T16c, T14c), and with one chain in place the checkout turn stands (T3m, T8m). Code-file contention between two copied
# chains moved to claim (ADR 0067 d9, T1c): an idle holder's open row holds nothing at begin.
export COPIES='chain_copies: []'
tscen t1c
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain hb "$DEMO" b1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W" mkchain rn "$OTHER" n1~open~"\`repo:$W//f.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T1c: two copied chains on one code file: the idle holder's b1 is open, not held, so the later begins (ADR 0067 d9)"
tscen t3c
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain ea "$DEMO" a1~open~"\`repo:$W//a.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain la "$OTHER" b1~open~"\`repo:$W//b.py\`"
chs --resume la --surface "repo:$W//b.py"
ok "$out|$rc" "none|0" "T3c: two copied chains on different files of one checkout: the later passes"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" COPIES= mkchain la "$OTHER" b1~open~"\`repo:$W//b.py\`"
chs --resume la --surface "repo:$W//b.py"
ok "$out|$rc" "refuse ea|3" "T3m: control: the later one in place: it still waits at checkout level"
has "$err" "holds \`repo:$W\` for an unlanded row and began first" "T3m: … on repo:\$W"
tscen t5c
LOG=- LFOLD="$W" mkchain na "$DEMO" a1~open~"\`repo:$W//a.py\`"
LOG=- LFOLD="$W" mkchain nb "$OTHER" b1~open~"\`repo:$W//b.py\`"
chs --resume nb --surface "repo:$W//b.py"
ok "$out|$rc" "none|0" "T5c: two never-begun copied chains in one checkout: the higher slug passes"
chs --resume na --surface "repo:$W//a.py"
ok "$out|$rc" "none|0" "T5c: … and so does the lower"
tscen t8c
LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: chain stuck: 1 set aside" LFOLD="$W" mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W//y.py\`"
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" mkchain sb "$OTHER" b1~open~"\`repo:$W//z.py\`"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W//y.py"
ok "$out|$rc" "none|0" "T8c: a copied chain beside another's open Leg in its checkout, on another file: (M)'s checkout half is gone"
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" COPIES= mkchain sb "$OTHER" b1~open~"\`repo:$W//z.py\`"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W//y.py"
ok "$out|$rc" "refuse sb|3" "T8m: control: that open Leg's chain in place: the earlier waits on it (M)"
has "$err" "holds \`repo:$W\` with its open Leg 1, where this chain's next Leg works as \`repo:$W\` (ADR 0067 d4: a chain works it in place)" "T8m: … at checkout level"
tscen t9c
LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: handoff to Leg 2 in cc-x from $W2" mkchain rr "$DEMO" r1~done~"\`repo:$W//x.py\`"~"@$W" r2~open~"\`repo:$W2//z.py\`"~"@$W2"
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" mkchain hh "$OTHER" h1~open~"\`repo:$W//h.py\`"
chs --resume rr --surface "repo:$W//x.py" --surface "repo:$W2//z.py"
ok "$out|$rc" "none|0" "T9c: a copied chain whose next Leg works where another copied chain's open Leg works passes"
tscen t14c
LOG=$(lg $D27) mkchain ca "$DEMO" a1~done~"$VA" a2~open~"$VC"
LOG=$(lg $D28) mkchain cb "$OTHER" b1~open~"$VC" b2~open~"$VB"
LOG=$(lg $D29) mkchain cc "$OTHER" c1~open~"$VB" c2~open~"$VA"
chs --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/C
ok "$out|$rc" "none|0" "T14c: three copied chains: the first passes"
chs --resume cb --surface vault:Work/Projects/C --surface vault:Work/Projects/B
ok "$out|$rc" "refuse ca|3" "T14c: … the second waits on the first (O)"
chs --resume cc --surface vault:Work/Projects/B --surface vault:Work/Projects/A
ok "$out|$rc" "refuse cb|3" "T14c: … and the third on the second (O), as T14"
tscen t16c
LOG="- $D27 Leg 1 began: leg-1 session s in cc-x from /x
- $D27 Leg 1 closed: stopped: out of time
- $D30 Leg 2 began: leg-2 session s in cc-x from /x" mkchain ca "$DEMO" a1~done~"$VA" a2~open~"$VC"
LOG=$(lg $D29) mkchain cc "$OTHER" c1~open~"$VB" c2~open~"$VA"
chs --resume cc --surface vault:Work/Projects/B --surface vault:Work/Projects/A
ok "$out|$rc" "refuse ca|3" "T16c: two copied chains: (M)'s file half still waits on the open Leg's place"
has "$err" "holds \`vault:Work/Projects/A\` with its open Leg 2, which this chain writes as \`vault:Work/Projects/A\` (ADR 0060)" "T16c: … naming it"
# T17c (ADR 0067 d3): a Chain copy's done row holds its cell until leg.py land stamps it landed (`leg_claims:`, a
# leg_head and no `leg_landed:`: hold_of's `pending`), so a later chain that takes its file turn begins with that work;
# a parallel resume meets only rows not yet done (`undone`).
HD='leg_head: ["/c@0123456789abcdef0123456789abcdef01234567"]'
tscen t17c
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" h1~done~"\`repo:$W//f.py\`"~"$HD"~"leg_claims: [\"repo:$W//f.py\"]" h2~open~"\`repo:$W//g.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain rn "$OTHER" r1~open~"\`repo:$W//f.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "refuse hb|3" "T17c: H's done row, not yet landed from its copy, holds R's resume on f.py"
has "$err" "holds \`repo:$W//f.py\` for an unlanded row and began first" "T17c: … as an unlanded row (O)"
out=$(python3 "$LEGPY" status --rollout "$T/hb.md" --tasks-dir "$T")
ok "$(python3 -c 'import json, sys; h = json.loads(sys.argv[1])["hold"]; print(h["undone"], h["pending"], h["unlanded"])' "$out")" \
   "['repo:$W//g.py'] ['h1'] ['repo:$W//g.py', 'repo:$W//f.py']" "T17c: leg.py's hold: undone, pending and unlanded"
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" h1~done~"\`repo:$W//f.py\`"~"$HD"~"leg_claims: [\"repo:$W//f.py\"]"~"leg_landed: $D29" h2~open~"\`repo:$W//g.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T17c: control: once landed (leg_landed:), it holds nothing there"
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" h1~done~"\`repo:$W//f.py\`"~"$HD" h2~open~"\`repo:$W//g.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T17c: control: a done row with no leg_claims: (done before them) holds nothing"
rm "$T/h2.md"   # h1 alone: H's every row done
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" h1~done~"\`repo:$W//f.py\`"~"$HD"~"leg_claims: [\"repo:$W//f.py\"]"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "refuse hb|3" "T17c: h1 as H's only row (every row done, not landed): still refused"
hasnt "$err" "completion ceremony never ran" "T17c: … with no ceremony WARN: it is not complete until it lands"
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" h1~done~"\`repo:$W//f.py\`"~"$HD"~"leg_claims: [\"repo:$W//f.py\"]"~"leg_landed: $D29"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T17c: … once landed: none"
has "$err" "WARN: hb: every task merged but its completion ceremony never ran" "T17c: … and the ceremony WARN"
tscen t17c2
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" h1~done~"\`repo:$W//f.py\`"~"$HD"~"leg_claims: [\"repo:$W//f.py\"]"
mkro p.md "$W" "$OTHER"; mkt pt1.md p open 'owner: lead'
chk --resume p --repo "$W"
ok "$out|$rc" "none|0" "T17c: a parallel resume beside H's unlanded done row: none (its clone integrates through origin)"
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" h1~open~"\`repo:$W//f.py\`"
chk --resume p --repo "$W"
ok "$out|$rc" "refuse hb|3" "T17c: control: with h1 open, the parallel resume waits"
unset COPIES

# ── T18: the order is rank-led (ADR 0067 d9), here for chains in place ─────────────────────────────────────────────
# rk <n> — an estate rank stamp, as orient-all's rank-stamp writes it (the pass time pinned)
rk() { printf 'estate_rank: %s\nestate_rank_at: "2026-10-30T09:00:00+00:00"' "$1"; }
tscen t18a
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain ea "$DEMO" a1~open~"\`repo:$W//f.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain la "$OTHER"$'\n'"$(rk 1)" b1~open~"\`repo:$W//f.py\`"
chs --resume la --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T18a: a stamped chain that began later goes first: its resume passes"
chs --resume ea --surface "repo:$W//f.py"
ok "$out|$rc" "refuse la|3" "T18a: … and the earlier-begun unstamped one waits on it"
has "$err" "holds \`repo:$W//f.py\` for an unlanded row and ranks above (estate rank 1), which this chain writes as \`repo:$W//f.py\` (ADR 0067 d4)" "T18a: … saying it ranks above"
tscen t18b
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain mx "$DEMO" x1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W" mkchain ny "$OTHER"$'\n'"$(rk 1)"$'\ncaptured: 2026-09-28' y1~open~"\`repo:$W//f.py\`"
chs --resume mx --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T18b: a mid-run chain beside a never-begun one stamped rank 1 and captured a month earlier: its resume passes"
chs --resume ny --surface "repo:$W//f.py"
ok "$out|$rc" "refuse mx|3" "T18b: … and the never-begun one waits: a chain that has begun always comes first"
has "$err" "for an unlanded row and began first" "T18b: … saying it began first"
tscen t18c
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain ca "$DEMO"$'\ncaptured: 2026-10-01' a1~open~"\`repo:$W//f.py\`"
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain cb "$OTHER"$'\ncaptured: 2026-10-20' b1~open~"\`repo:$W//f.py\`"
chs --resume ca --surface "repo:$W//f.py"
ok "$out|$rc" "refuse cb|3" "T18c: two begun unstamped chains: the one that began first goes first, though captured later"
has "$err" "for an unlanded row and began first" "T18c: … saying it began first"
hasnt "$err" "scheduled first" "T18c: … never that it was scheduled first"
chs --resume cb --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T18c: … and its own resume passes"
tscen t18d
LOG=- LFOLD="$W" mkchain na "$DEMO"$'\ncaptured: 2026-10-20' a1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W" mkchain nb "$OTHER"$'\ncaptured: 2026-10-01' b1~open~"\`repo:$W//f.py\`"
chs --resume na --surface "repo:$W//f.py"
ok "$out|$rc" "refuse nb|3" "T18d: two never-begun chains: the earlier schedule goes first, whatever the slug"
has "$err" "for an unlanded row and was scheduled first" "T18d: … saying it was scheduled first"
chs --resume nb --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T18d: … and its own resume passes"
LOG=- LFOLD="$W" mkchain nb "$OTHER"$'\ncaptured: 2026-10-20' b1~open~"\`repo:$W//f.py\`"
chs --resume nb --surface "repo:$W//f.py"
ok "$out|$rc" "refuse na|3" "T18d: control: an equal captured date falls back to slug"
has "$err" "comes first by slug (neither has begun)" "T18d: … in today's words"

# ── T19: two copied chains (ADR 0067 d9): ADR 0060's yield first, an `any` meeting at begin, a code file at claim, and
# (O)'s holder half for a holder with no open Leg ───────────────────────────────────────────────────────────────────
export COPIES='chain_copies: []'
tscen t19a
LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: chain stuck: 1 set aside" LFOLD="$W" mkchain sa "$DEMO"$'\n'"$(rk 1)" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W//y.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain sb "$OTHER"$'\n'"$(rk 2)" b1~open~"\`repo:$W//x.py\`"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W//y.py"
ok "$out|$rc" "refuse sb|3" "T19a: the stuck rank-1 chain yields its released place to the rank-2 chain scheduled on it (ADR 0060 first)"
has "$err" "holds \`repo:$W//x.py\` for an unlanded row, which this chain writes as \`repo:$W//x.py\` (ADR 0060): [[sa]] waits its turn" "T19a: … by ADR 0060's yield, whatever their ranks"
chs --resume sb --surface "repo:$W//x.py"
ok "$out|$rc" "none|0" "T19a: … and the rank-2 chain's resume passes"
tscen t19b
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" SURF='  - "any"' mkchain hb "$DEMO" b1~open~""
LOG=- LFOLD="$W" mkchain rn "$OTHER" n1~open~"\`repo:$W//f.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "refuse hb|3" "T19b: an earlier copied chain whose row's cell is bad holds any: a later one still waits at begin (O)"
has "$err" "holds \`any\` for an unlanded row and began first" "T19b: … naming any"
tscen t19c
LOG=$(LFOLD="$W" lg $D28 open) LFOLD="$W" mkchain hb "$DEMO" b1~in_progress~"\`repo:$W//f.py\`"~'owner: leg-1'
LOG=- LFOLD="$W" mkchain rn "$OTHER" n1~open~"\`repo:$W//f.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T19c: a code file whose holder's Leg is open, its row in progress: no begin wait, (M)'s file half included: they meet at claim"
tscen t19d
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain hb "$DEMO" b1~in_progress~"\`repo:$W//f.py\`"~'owner: leg-1'
LOG=- LFOLD="$W" mkchain rn "$OTHER" n1~open~"\`repo:$W//f.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "refuse hb|3" "T19d: an earlier copied chain with no open Leg and a row in progress on the file holds a later begin ((O)'s holder half)"
has "$err" "holds \`repo:$W//f.py\` for an unlanded row and began first, and has no open Leg to finish or land it, which this chain writes as \`repo:$W//f.py\` (ADR 0067 d9): [[rn]] waits its turn" "T19d: … in the holder half's words"
LOG=$(LFOLD="$W" lg $D28 open) LFOLD="$W" mkchain hb "$DEMO" b1~in_progress~"\`repo:$W//f.py\`"~'owner: leg-1'
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T19d: control: with its Leg open, the holder runs: none (they meet at claim)"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain hb "$DEMO" b1~in_progress~"\`repo:$W//f.py\`"~'owner: leg-1'
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain rn "$OTHER" n1~open~"\`repo:$W//f.py\`"
chs --resume rn --surface "repo:$W//f.py"
ok "$out|$rc" "none|0" "T19d: control: a later holder with no open Leg never holds an earlier chain's begin"
tscen t19e
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain sa "$DEMO" h1~done~"\`repo:$W//f.py\`"~"$HD"~"leg_claims: [\"repo:$W//f.py\"]" s1~done~"\`repo:$W//x.py\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain sb "$OTHER" b1~open~"\`repo:$W//x.py\`" b2~open~"\`repo:$W//f.py\`"
chs --resume sb --surface "repo:$W//x.py" --surface "repo:$W//f.py"
ok "$out|$rc" "refuse sa|3" "T19e: the later chain waits on the earlier one's unlanded h1 ((O)'s holder half)"
has "$err" "and has no open Leg to finish or land it" "T19e: … in the holder half's words"
chs --resume sa --surface "repo:$W//f.py" --surface "repo:$W//x.py"
ok "$out|$rc" "none|0" "T19e: … and the earlier one never yields its smoke row's place to a chain that waits on it (the free test)"
# T19f-T19g (ADR 0075 d4): a bare `repo:<toplevel>` cell in a copied chain stands only an in-place peer, never another
# copied chain's begin: ADR 0060's yield, earlier-ward (T19f) and later-ward (T19g), skips a `repo:`-`repo:` pair with a
# bare toplevel on either side; their files meet at claim and at land. A bare path in no checkout still meets (T19f).
SA_LOG="- $D28 Leg 1 began: leg-1 session s in cc-x from $W
- $D28 Leg 1 closed: chain stuck: 1 set aside"
tscen t19f
LOG="$SA_LOG" LFOLD="$W" mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain sb "$OTHER" b1~done~"\`repo:$W//g.py\`" b2~open~"\`repo:$W//f.py\`"
chs --resume sb --surface "repo:$W//g.py" --surface "repo:$W//f.py"
ok "$out|$rc|$err" "none|0|" "T19f: an earlier stuck copied chain's bare repo cell on its set-aside row never stands a later copied chain's begin"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W"
ok "$out|$rc" "none|0" "T19f: … nor the later one the earlier's"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" COPIES= mkchain sb "$OTHER" b1~done~"\`repo:$W//g.py\`" b2~open~"\`repo:$W//f.py\`"
chs --resume sb --surface "repo:$W//g.py" --surface "repo:$W//f.py"
ok "$out|$rc" "refuse sa|3" "T19f: control: the later chain in place: the bare cell still stands its begin"
has "$err" "holds \`repo:$W\` for an unlanded row and began first" "T19f: … on the bare repo:\$W"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain sb "$OTHER" b1~done~"\`repo:$W//g.py\`" b2~open~"\`repo:$W//f.py\`"
LOG="$SA_LOG" LFOLD="$W" COPIES= mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W\`"
chs --resume sb --surface "repo:$W//g.py" --surface "repo:$W//f.py"
ok "$out|$rc" "refuse sa|3" "T19f: control: the bare cell's chain in place: it still stands a copied chain's begin"
PLAIN="$S/plain"; mkrepo "$PLAIN" -
LOG="$SA_LOG" LFOLD="$W" mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$PLAIN\`"
LOG=$(LFOLD="$W" lg $D29) LFOLD="$W" mkchain sb "$OTHER" b1~done~"\`repo:$PLAIN/g\`" b2~open~"\`repo:$W//f.py\`"
chs --resume sb --surface "repo:$PLAIN/g" --surface "repo:$W//f.py"
ok "$out|$rc" "refuse sa|3" "T19f: control: a bare path in no checkout is no Chain copy: it still stands a copied chain's begin (ADR 0060)"
has "$err" "holds \`repo:$PLAIN\` for an unlanded row, which this chain writes as \`repo:$PLAIN/g\` (ADR 0060)" "T19f: … by the yield"
tscen t19g
LOG=$(LFOLD="$W" lg $D28) LFOLD="$W" mkchain sb "$OTHER" b1~done~"\`repo:$W//g.py\`" b2~open~"\`repo:$W//f.py\`"
LOG="- $D29 Leg 1 began: leg-1 session s in cc-x from $W
- $D29 Leg 1 closed: chain stuck: 1 set aside" LFOLD="$W" mkchain sa "$DEMO" a1~done~"\`repo:$W//x.py\`" a2~blocked~"\`repo:$W\`"
chs --resume sb --surface "repo:$W//g.py" --surface "repo:$W//f.py"
ok "$out|$rc|$err" "none|0|" "T19g: an earlier copied chain never yields to a later stuck copied chain's bare repo cell (the later-ward yield)"
chs --resume sa --surface "repo:$W//x.py" --surface "repo:$W"
ok "$out|$rc" "none|0" "T19g: … and the later one begins too: they meet file to file at claim"
# T19h (p60-4): two copied chains that each publish webflow live (`ext:webflow`, which their live publish gates claim)
# hold one publisher at a time: unlike a code file (T19c), the earlier one's row in progress under an open Leg still
# holds the later begin, and so does its idle unlanded row.
tscen t19h
for c in "open|in_progress|its Leg open, its publish row in progress" "closed|open|its Leg closed, its publish row unlanded"; do
  IFS='|' read -r leg st label <<< "$c"
  LOG=$(LFOLD="$W" lg $D28 "$leg") LFOLD="$W" mkchain hb "$DEMO" b1~"$st"~'`ext:webflow`'~'owner: leg-1'
  LOG=- LFOLD="$W" mkchain rn "$OTHER" n1~open~'`ext:webflow`'
  chs --resume rn --surface ext:webflow
  ok "$out|$rc" "refuse hb|3" "T19h: the second webflow publisher waits at begin behind the first, $label"
done
unset COPIES SA_LOG PLAIN

# ── P1-P13: two projects' parallel rollouts share a repo, each in its own clone (ADR 0064, p33-4) ──────────────────────
# $R in place (origin demo/repo), with $R-rollout (D), $R-other-rollout and $R-third-rollout, all clones of it.
OP='projects: ["[[Other]]"]'; TP='projects: ["[[Third]]"]'
pclones() { local x; for x in rollout other-rollout third-rollout "$@"; do mkrepo "$R-$x" https://github.com/demo/repo.git; done; }
clo() { python3 "$CHECK" clone --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
brs() { python3 "$CHECK" branches --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
OWN="is another project's unfinished rollout on this repo, in its own clone"
scen p2; pclones
mkro ro-o.md "$R-other-rollout" "$OP" "$PAUSED"
chk --repo "$R-rollout" --project Demo --regenerate
ok "$out|$rc" "none|0" "P2: another project's rollout in its own clone, this run at D: none"
has "$err" "WARN: [[ro-o]] (Other; paused 2026-09-30T10:00+00:00) $OWN $R-other-rollout: both run, and Integration takes one merge at a time per origin (ADR 0064)" "P2: … with the WARN"
mkro ro-o.md "$R" "$OP" "$PAUSED"
chk --repo "$R-rollout" --project Demo
ok "$out|$rc" "refuse ro-o|3" "P2b: a legacy rollout in place at D's in-place twin refuses"
has "$err" "[[ro-o]] (Other; paused 2026-09-30T10:00+00:00) runs from $R, which this run would share (its clone, or that clone's in-place twin)" "P2b: … naming the twin"
mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"
chk --repo "$R-rollout" --project Demo
ok "$out|$rc" "refuse ro-o|3" "P2c: another project's rollout in the same clone refuses"
chk --repo "$R" --project Demo
ok "$out|$rc" "none|0" "P2d: estate-scan's stand-in --repo <T>, another project's rollout in D: none"
has "$err" "WARN: [[ro-o]] (Other; paused 2026-09-30T10:00+00:00) $OWN $R-rollout" "P2d: … with the WARN"
mkro ro-o.md "$R-other-rollout" "$OP" "$PAUSED"
mkro ro-d.md "$R-rollout" "$DEMO" "$PAUSED"; mkt t1.md ro-d in_progress 'owner: execute-old'
chk --repo "$R-rollout" --project Demo --regenerate
ok "$out|$rc" "supersede ro-d|0" "P3: --regenerate supersedes this project's paused rollout beside another project's"
has "$err" "WARN: [[ro-o]] (Other; paused 2026-09-30T10:00+00:00) $OWN" "P3: … the other one WARNed"
rm "$T/t1.md" "$T/ro-d.md"
P4P=demo-rollout-2026-09-23; P4N=other-rollout-2026-10-01
mkro $P4P.md "$R-rollout" "$DEMO" "$PAUSED"
mkro $P4N.md "$R-other-rollout" "$OP" "supersedes: \"[[$P4P]]\""
chk --repo "$R-rollout" --project Demo --regenerate
ok "$out|$rc" "refuse $P4P,$P4N|3" "P4: a supersedes: link across projects still counts (C20), in separate clones too"
has "$err" "WARN: [[ro-o]] (Other; paused 2026-09-30T10:00+00:00) $OWN" "P4: … while ro-o, in no link, is dropped with the WARN"
has "$err" "/thread:schedule Other --regenerate" "P4: … and names N's project's schedule run"
rm "$T/$P4P.md" "$T/$P4N.md"
mkt x1.md - open 'projects: ["[[Demo]]"]'; mkt x2.md - open 'projects: ["[[AI]]"]'
chk --repo "$R-rollout" --tasks x1,x2 --regenerate
ok "$out|$rc" "refuse ro-o|3" "P5: --tasks sharing no project keeps the old one-per-repo refusal (C14)"
has "$err" "WARN: the named tasks share no project" "P5: … and WARNs"

# the clone verb (D2)
scen p6
clo --repo "$R" --project Demo
ok "$out|$rc" "default|0" "P6: nothing unfinished: the default clone"
pclones; mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "project demo|0" "P7: another project in D, P absent (it need not exist): project demo"
clo --repo "$R" --project "[[Demo]]"
ok "$out|$rc" "project demo|0" "P7: … a wikilink names the same project"
scen p8; pclones demo-rollout x-rollout
mkro ro-d.md "$R-demo-rollout" "$DEMO" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "project demo|0" "P8: reuse by recorded root: this project's rollout in <T>-demo-rollout"
mkro ro-d.md "$R-x-rollout" "$DEMO" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "project x|0" "P8: … in <T>-x-rollout (a renamed project keeps its clone)"
mkro ro-d.md "$R-rollout" "$DEMO" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "default|0" "P8: … in D: default"
mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "project demo|0" "P8b: this project's and another's both in D: its own clone"
has "$err" "WARN: this project's [[ro-d]] runs from $R-rollout, which another project's [[ro-o]] also holds" "P8b: … with the WARN"
rm "$T/ro-d.md"; mkro ro-t.md "$R-demo-rollout" "$TP" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-o,ro-t|3" "P8c: D and P both taken by other projects: refuse"
has "$err" "[[ro-o]] (Other; paused 2026-09-30T10:00+00:00) runs from $R-rollout: another project's rollout holds that clone" "P8c: … naming each taker"
has "$err" "[[ro-t]] (Third; paused 2026-09-30T10:00+00:00) runs from $R-demo-rollout" "P8c: … both"
has "$err" "wait for one of them to finish, or /thread:status then /thread:repair" "P8c: … and the remedy"
rm "$T/ro-t.md"; mkro ro-o.md "$R" "$OP" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-o|3" "P8c: a legacy rollout in place at <T> holds every clone"
has "$err" "runs from $R: in place, so it holds every clone of this repo" "P8c: … and says so"
scen p8d; pclones; mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"; mkrepo "$R-demo" https://github.com/demo/repo.git
clo --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-o|3" "P8d: <T>-demo a same-origin main checkout: P collides (the probe's exit 3 (a))"
has "$err" "$R-demo-rollout is not a usable rollout clone: $R-demo is a checkout (origin demo/repo), so $R-demo-rollout is its own rollout clone's name" "P8d: … the probe's collision line, verbatim"
has "$err" "no clone free" "P8d: … and the remedy"
scen p8e; pclones lachys-tools-rollout
mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"
clo --repo "$R" --project "Lachy's Tools"
ok "$out|$rc" "project lachys-tools|0" "P8e: --project \"Lachy's Tools\" → lachys-tools"
mkro ro-l.md "$R-lachys-tools-rollout" 'projects: ["[[Lachy’s Tools]]"]' "$PAUSED"
clo --repo "$R" --project lachys-tools
ok "$out|$rc" "project lachys-tools|0" "P8e: … and the reverse: a rollout of [[Lachy’s Tools]] is mine for lachys-tools, reused"
ok "$(python3 - "$CHECK" "$root/skills/_shared/scripts/estate-dispatch.py" <<'PYP'
import importlib.util, sys
sys.dont_write_bytecode = True
def load(n, p):
    spec = importlib.util.spec_from_file_location(n, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
u, d = load("ur", sys.argv[1]), load("ed", sys.argv[2])
names = ["Lachy's Tools", "Lachy’s Tools", "Thread Skill", "Café Déjà", "  --x--  ", "AI", "obsidian-vault", "Ünïcode Ñame", ""]
bad = [n for n in names if u.project_slug(n) != d.project_slug(n) or u.project_slug(u.project_slug(n)) != u.project_slug(n)]
print("parity" if not bad else "differs: %r" % bad)
PYP
)" parity "P8e: project_slug matches estate-dispatch.project_slug, and is idempotent"
scen p8f; pclones
clo --repo "$R-rollout" --project Demo
ok "$out|$rc" "default|0" "P8f: Local: itself a rollout clone → default"
has "$err" "is itself a rollout clone" "P8f: … with a WARN"
scen p8g; pclones demo-rollout
mkro ro-d1.md "$R-rollout" "$DEMO" "$PAUSED"; mkro ro-d2.md "$R-demo-rollout" "$DEMO" "$PAUSED"
clo --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-d1,ro-d2|3" "P8g: this project's rollouts in two clones: refuse"
has "$err" "run from 2 clones" "P8g: … naming the two clones"
scen p8h; pclones; mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"; mkrepo "$R-demo" https://github.com/o/elsewhere.git
clo --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-o|3" "P8h: <T>-demo an unrelated repo: P collides (its own clone's name)"
has "$err" "$R-demo is a checkout (origin o/elsewhere)" "P8h: … naming its origin"
ok "$([ -e "$R-demo-rollout" ] && echo made || echo absent)" absent "P8h: … and nothing is created"
scen p8i; pclones
clo --repo "$R" --project "Thread Rollout"
ok "$out|$rc" "default|0" "P8i control: slug thread-rollout with D free → default"
mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"
clo --repo "$R" --project "Thread Rollout"
ok "$out|$rc" "refuse ro-o|3" "P8i: slug thread-rollout (ends in -rollout) has no clone of its own: refuse"
has "$err" "WARN: project slug thread-rollout takes no clone of its own" "P8i: … with the WARN"
scen p8j; pclones; mkro ro-o.md "$R-rollout" "$OP" "$PAUSED"; mkrepo "$R-x" https://github.com/demo/repo.git
clo --repo "$R" --project "X Demo"
ok "$out|$rc" "refuse ro-o|3" "P8j: a same-origin <T>-x intercepts the walk from <T>-x-demo-rollout: P collides (b)"
has "$err" "it would read as $R-x's rollout clone, not $R's" "P8j: … naming <T>-x"

# check --resume, parallel: another project's rollout in the same clone (D4)
scen p9; pclones
EV0=$THREAD_EVENTS_DIR; export THREAD_EVENTS_DIR="$S/events"
mkro ro-d.md "$R-rollout" "$DEMO"; mkt d1.md ro-d open
mkro ro-o.md "$R-rollout" "$OP"; mkt o1.md ro-o open 'owner: lead-o'
chk --resume ro-d --repo "$R-rollout"
ok "$out|$rc" "refuse ro-o|3" "P9: a fresh rollout resuming in a clone another project's has run in waits"
has "$err" "[[ro-o]] (Other; has run: " "P9: … naming the holder"
has "$err" "holds \`repo:$R-rollout\`, its Project root, which this rollout writes as \`repo:$R-rollout\` (ADR 0064): [[ro-d]] waits its turn: two projects' rollouts never share a clone: /thread:schedule Demo --regenerate moves it to its own clone" "P9: … and the line"
chk --resume ro-o --repo "$R-rollout"
ok "$out|$rc" "none|0" "P9: … the one that has run never waits on a fresh one"
mkdir -p "$S/home"; HOME="$S/home" chk --resume ro-d --repo "$R-rollout" --surface-wait --running ""
ok "$out|$rc" "refuse ro-o|3" "X14 (P41-3, clone): the clone holder is a surface wait too: exit 3"
ok "$(python3 -c 'import json, sys; d = json.load(open(sys.argv[1])); print([d["holders"], d["why"]])' "$S/home/.config/thread/leases/ro-d.surface-wait.json")" \
   "[['ro-o'], '[[ro-o]] writes repo:$R-rollout']" "X14 (P41-3, clone): … its marker names the holder and repo:<clone>"
HOME="$S/home" python3 "$CHECK" hold --tasks-dir "$T" --rollout ro-d > "$S.out" 2> "$S.err"
ok "$(python3 -c 'import json, sys; d = json.load(open(sys.argv[1])); print(d["scope"], d["why"].startswith("surface wait: [[ro-o]] writes repo:"))' "$S.out")" \
   "released True" "X14 (P41-3, clone): … and hold reads it released, why the surface wait"
rm -f "$S/home/.config/thread/leases/ro-d.surface-wait.json"
mkt d1.md ro-d open 'owner: lead-d'
em ro-o lead-entry '{"by":"heartbeat","session":"S"}' 2026-10-30T10:00:00Z
em ro-d lead-entry '{"by":"heartbeat","session":"S"}' 2026-10-30T11:00:00Z
chk --resume ro-d --repo "$R-rollout"
ok "$out|$rc" "refuse ro-o|3" "P9: both have run: the later start waits"
chk --resume ro-o --repo "$R-rollout"
ok "$out|$rc" "none|0" "P9: … the earlier start does not"
rm -rf "$S/events"
chk --resume ro-o --repo "$R-rollout"
ok "$out|$rc" "refuse ro-d|3" "P9: no records: slug order (ro-d < ro-o) holds"
chk --resume ro-d --repo "$R-rollout"
ok "$out|$rc" "none|0" "P9: … and ro-d resumes"
mkro ro-o.md "$R-other-rollout" "$OP"
chk --resume ro-d --repo "$R-rollout"
ok "$out|$rc" "none|0" "P10: separate clones: ro-d resumes"
chk --resume ro-o --repo "$R-other-rollout"
ok "$out|$rc" "none|0" "P10: … and so does ro-o"
export THREAD_EVENTS_DIR="$EV0"

# branches (D10)
scen p11; pclones; mkrepo "$S/other" https://github.com/demo/other.git
mkro ro-o.md "$R-other-rollout" "$OP"; mkt other-p1-fix.md ro-o open; mkt other-p2-x.md ro-o done
mkro ro-d.md "$R-rollout" "$DEMO" "$PAUSED"; mkt demo-p4-z.md ro-d open
mkro ro-e.md "$S/other" "$OP"; mkt other-p5-w.md ro-e open
brs --repo "$R-rollout" --tasks demo-p1-fix,demo-p2-x,demo-p4-z,demo-p5-w
ok "$out|$rc" "collide demo-p1-fix audit-fix/p1-fix [[ro-o]] [[other-p1-fix]]|0" "P11: a collision with another rollout's unlanded task; none for a done one, the same slug (carried) or another origin"
brs --repo "$R-rollout" --tasks demo-p6-v,ai-p6-v,demo-p7
ok "$out|$rc" "collide ai-p6-v audit-fix/p6-v - [[demo-p6-v]]|0" "P11: two named tasks on one branch: the later collides"
brs --repo "$R-rollout" --tasks demo-p7
ok "$out|$rc" "none|0" "P11: … none otherwise"
# P11b: the 2026-11-02 halt (p47-6): a note named with spaces has no branch git takes, so it never reaches a queue;
# capitals and `_` are refused as non-slugs, and a name with no ASCII letter or digit folds to no slug: `-`.
brs --repo "$R-rollout" --tasks "demo-p7,Chorus multi-photo import workflow,Demo-P8_x,写真"
ok "$out|$rc" "unslug [[Chorus multi-photo import workflow]] chorus-multi-photo-import-workflow
unslug [[Demo-P8_x]] demo-p8-x
unslug [[写真]] -|0" "P11b: a task note whose name is not a slug: one unslug line naming the slug to rename it to, or - for none"
ok "$(python3 - "$CHECK" "$root/skills/execute/scripts/lead-integrate.py" <<'PYP'
import importlib.util, sys
sys.dont_write_bytecode = True
def load(n, p):
    spec = importlib.util.spec_from_file_location(n, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
u, li = load("ur", sys.argv[1]), load("li", sys.argv[2])
slugs = ["thread-skill-p33-4-x", "demo", "a-b", "-lead", "trail-", "x--y"]
bad = [x for x in slugs if "audit-fix/" + u.short_alias(x) != li.branch_of(x)]
print("parity" if not bad else "differs: %r" % bad)
PYP
)" parity "P11: short_alias matches lead-integrate.branch_of"

# hold's why (P12) and usage (P13)
scen p12
mkro p.md "$R" "$OP" "$PAUSED" 'paused_for: sign-off'; mkt pt1.md p gate-pending
python3 "$CHECK" hold --tasks-dir "$T" --rollout p > "$S.out" 2> "$S.err"
has "$(cat "$S.out")" "and is still this project's one unfinished parallel rollout on this repo" "P12: hold's why names this project's one unfinished parallel rollout on this repo"
scen p13; mkdir -p "$S/plain"
ue() { python3 "$CHECK" "$@" > "$S.out" 2> "$S.err"; ok "$?|$(cat "$S.out")" "2|" "P13: $label exits 2"; }
label="clone with no --project" ue clone --tasks-dir "$T" --repo "$R"
label="clone --repo missing" ue clone --tasks-dir "$T" --repo "$S/nowhere" --project Demo
label="clone --repo outside git" ue clone --tasks-dir "$T" --repo "$S/plain" --project Demo
label="clone with a missing tasks dir" ue clone --tasks-dir "$S/none" --repo "$R" --project Demo
label="branches with no --tasks" ue branches --tasks-dir "$T" --repo "$R"
label="branches with an empty --tasks" ue branches --tasks-dir "$T" --repo "$R" --tasks ,
label="branches --repo missing" ue branches --tasks-dir "$T" --repo "$S/nowhere" --tasks a

# ── K1-K4: carry ──────────────────────────────────────────────────────────────────────────────────────
# Every queue state: a merged, folded (g) and other (h) task is kept; a queued, running, awaiting-integration,
# integrating (i: `integrating:` and no Lane log) and set-aside (f) one is carried. The prior note's and d's legacy
# `model: fable` are left alone: this engine's carry maps no legacy stamp (p58-10; ADR 0029, amended 2026-12-01).
scen k
mkro $P.md "$R" "$DEMO" "$PAUSED" 'model: fable'
mkt a.md $P done 'owner: execute-old' 'wave: 1'
mkt b.md $P review 'pr: https://github.com/demo/repo/pull/2' 'owner: execute-old' 'wave: 1' 'started: 2026-09-29T10:00+00:00'
mkt d.md $P open 'wave: 2' 'model: fable'
mkt e.md $P in_progress 'owner: execute-old' 'integrating: 2026-09-29T11:00+00:00'
mkt f.md $P blocked 'owner: execute-old' 'wave: 2'
mkt g.md $P merged 'merged_into: "[[d]]"'
mkt h.md $P dropped
mkt i.md $P review 'pr: https://github.com/demo/repo/pull/9' 'owner: execute-old' 'wave: 2' 'integrating: 2026-09-30T09:30+00:00' 'started: 2026-09-29T10:00+00:00'
before=$(sums)
carry --from "$T/$P.md" --dry-run
ok "$rc" 0 "K1: carry --dry-run without --to exits 0"
ok "$(printf '%s\n' "$out" | grep -E '^(carry|keep) ')" "keep a merged
carry b awaiting-integration
carry d queued
carry e running
carry f set-aside
keep g folded
keep h other
carry i integrating" "K1: … one carry/keep line per linked note, sorted"
ok "$(sums)" "$before" "K1: … and writes nothing"

mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
before=$(sums)
refuse() {  # refuse <label> <args...> — exit 2, one ERROR line, nothing written
  local label="$1"; shift
  carry "$@"
  ok "$rc" 2 "K2: $label exits 2"
  has "$err" "ERROR:" "K2: $label prints an ERROR"
  ok "$(sums)" "$before" "K2: $label writes nothing"
}
refuse "from == to" --from "$T/$P.md" --to "$T/$P.md"
refuse "a missing --to" --from "$T/$P.md" --to "$T/nope.md"
mkdir -p "$T/Archive"; cp "$T/$N.md" "$T/Archive/$N.md"; before=$(sums)
refuse "a --to under Archive/" --from "$T/$P.md" --to "$T/Archive/$N.md"
rm "$T/Archive/$N.md"
mkro ro-ns.md "$R" "$DEMO"; before=$(sums)
refuse "a --to with no supersedes:" --from "$T/$P.md" --to "$T/ro-ns.md"
for st in done dropped; do
  ST=$st mkro ro-st.md "$R" "$DEMO" "supersedes: \"[[$P]]\""; before=$(sums)
  refuse "a --to at $st" --from "$T/$P.md" --to "$T/ro-st.md"
done
printf -- '---\ntags: [task]\nstatus: open\nsupersedes: "[[%s]]"\n---\n\nbody\n' "$P" > "$T/ro-untagged.md"; before=$(sums)
refuse "an untagged --to" --from "$T/$P.md" --to "$T/ro-untagged.md"
mkro ro-run.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
mkt r1.md ro-run in_progress 'owner: execute-new'; before=$(sums)
refuse "a --to that has run" --from "$T/$P.md" --to "$T/ro-run.md"
refuse "a --from that is not a rollout" --from "$T/a.md" --to "$T/$N.md"
ST=done mkro ro-fd.md "$R" "$DEMO" "$PAUSED" 'superseded_by: "[[ro-elsewhere]]"'
mkro ro-fdn.md "$R" "$DEMO" 'supersedes: "[[ro-fd]]"'; before=$(sums)
refuse "a --from done and superseded by another note" --from "$T/ro-fd.md" --to "$T/ro-fdn.md"
mkro ro-live.md "$R" "$DEMO"
mkt l1.md ro-live in_progress 'owner: execute-live'
mkro ro-livn.md "$R" "$DEMO" 'supersedes: "[[ro-live]]"'; before=$(sums)
refuse "a --from that has run and is not paused" --from "$T/ro-live.md" --to "$T/ro-livn.md"
# A note not at protocol_version 5 is no longer migrated (p58-10): an open one is refused, where the base engine
# carried it; a closed one keeps its closed line, so the protocol refusal never reaches a done or dropped note.
PV=3 mkro ro-p3.md "$R" "$DEMO"
mkro ro-p3n.md "$R" "$DEMO" 'supersedes: "[[ro-p3]]"'; before=$(sums)
refuse "an open --from at protocol_version 3" --from "$T/ro-p3.md" --to "$T/ro-p3n.md"
has "$err" "--from ro-p3 is at protocol_version 3: only a protocol-5 queue is carried" "K2: … its line names the version read"
has "$err" "to free its open tasks" "K2: … and the drop for its open tasks"
ST=done PV=3 mkro ro-p3d.md "$R" "$DEMO"
mkro ro-p3dn.md "$R" "$DEMO" 'supersedes: "[[ro-p3d]]"'; before=$(sums)
refuse "a done --from at protocol_version 3" --from "$T/ro-p3d.md" --to "$T/ro-p3dn.md"
has "$err" "--from ro-p3d is done: a closed rollout carries nothing" "K2: … its closed line, checked before the version"
hasnt "$err" "status: dropped" "K2: … never the drop remedy"
refuse "no --to without --dry-run" --from "$T/$P.md"

pa=$(sum1 a.md); pg=$(sum1 g.md); ph=$(sum1 h.md); pp=$(sum1 $P.md)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc" 0 "K3: carry exits 0"
ok "$(fm b.md rollout)|$(fm b.md owner)|$(fm b.md wave)|$(fm b.md status)|$(fm b.md pr)|$(fm b.md started)" \
  "rollout: \"[[$N]]\"|<none>|<none>|status: review|pr: https://github.com/demo/repo/pull/2|started: 2026-09-29T10:00+00:00" \
  "K3: a carried review task is re-pointed; owner: and wave: cleared; status, pr: and started: kept"
ok "$(fm d.md rollout)|$(fm d.md wave)|$(fm d.md status)" "rollout: \"[[$N]]\"|<none>|status: open" "K3: a carried open task loses its legacy wave:"
ok "$(fm e.md rollout)|$(fm e.md owner)|$(fm e.md integrating)|$(fm e.md status)" "rollout: \"[[$N]]\"|<none>|<none>|status: in_progress" "K3: a carried in_progress task loses owner: and integrating:"
ok "$(fm f.md rollout)|$(fm f.md owner)|$(fm f.md wave)|$(fm f.md status)" "rollout: \"[[$N]]\"|<none>|<none>|status: blocked" "K3: a carried set-aside task is re-pointed, its status kept"
ok "$(fm i.md rollout)|$(fm i.md owner)|$(fm i.md integrating)|$(fm i.md wave)|$(fm i.md status)" "rollout: \"[[$N]]\"|<none>|<none>|<none>|status: review" "K3: a carried integrating task loses owner:, integrating: and wave:, its status kept"
ok "$(fm d.md model)|$(fm d.md rung)|$(fm e.md rung)|$(printf '%s\n' "$out" | grep -c '^restamp ')" "model: fable|<none>|<none>|0" \
  "K3: no legacy mapping: d keeps its model: with no rung:, e inherits no rung from the prior's model:, no restamp line"
ok "$(sum1 a.md)|$(sum1 g.md)|$(sum1 h.md)|$(sum1 $P.md)" "$pa|$pg|$ph|$pp" "K3: the kept tasks and the prior note are untouched"
ok "$(sed -n '1,4p' "$T/b.md")" "---
tags: [task]
status: review
rollout: \"[[$N]]\"" "K3: the rollout: line is rewritten in place"

before=$(sums)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)" "0|[no-change]" "K4: a re-run is a no-op"
ok "$(printf '%s\n' "$out" | grep -c '^carry ')" 0 "K4: … nothing left to carry"
ok "$(sums)" "$before" "K4: … and writes nothing"
sed -i.bak "s/^status: open\$/status: done/" "$T/$P.md"; rm -f "$T/$P.md.bak"
python3 - "$T/$P.md" "$N" <<'PY'
import sys
p, n = sys.argv[1:]
head, rest = open(p).read().split("\n---\n", 1)
open(p, "w").write(head + f'\nsuperseded_by: "[[{n}]]"' + "\n---\n" + rest)
PY
before=$(sums)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)" "0|[no-change]" "K4: a done --from superseded by --to re-runs as a no-op"
ok "$(sums)" "$before" "K4: … writing nothing"

# ── K5: carry refuses a prior that holds an undecided RACE or UNVERIFIED ─────────────────────────────
scen k5
BODY=$'## Race log\n\n- 2026-09-30T09:55+00:00 [[r1]] RACE: PR #5 merged as fff on parent ccc; re-verify it' \
  mkro $P.md "$R" "$DEMO" "$PAUSED"
mkt r1.md $P review 'pr: https://github.com/demo/repo/pull/5'
mkt q1.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
before=$(sums)
carry --from "$T/$P.md" --dry-run
ok "$rc" 2 "K5: carry --dry-run refuses a prior holding an undecided RACE"
has "$err" "[[r1]] (RACE)" "K5: … naming the held task"
has "$err" "/thread:repair [[$P]]" "K5: … and /thread:repair"
ok "$(sums)" "$before" "K5: … writing nothing"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc" 2 "K5: carry refuses it for real too"
ok "$(sums)" "$before" "K5: … writing nothing"
python3 - "$T/$P.md" <<'PY'
import sys
p = sys.argv[1]
t = open(p).read()
open(p, "w").write(t.replace("## Notes\n\n", "## Notes\n\n- 2026-09-30 repair: [[r1]] RACE decided: the merge stands\n", 1))
PY
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc" 0 "K5: with the RACE decided: line in ## Notes, it carries"
ok "$(fm r1.md rollout)|$(fm q1.md rollout)" "rollout: \"[[$N]]\"|rollout: \"[[$N]]\"" "K5: … both unlanded tasks"

# ── K5b: carry refuses a prior that holds an unacked git-env trip (p14-6) ───────────────────────────────
scen k5b
BODY=$'## Git-env log\n\n- 2026-09-30T09:50:00+00:00 git-env trip [[g1]] task: refs/heads/main aaa→bbb; repo /r' \
  mkro $P.md "$R" "$DEMO" "$PAUSED"
mkt g1.md $P in_progress
mkt q1.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
before=$(sums)
carry --from "$T/$P.md" --dry-run
ok "$rc" 2 "K5b: carry --dry-run refuses a prior holding an unacked git-env trip"
has "$err" "holds an unacked git-env trip: [[g1]]" "K5b: … naming the tripped window's task"
has "$err" "/thread:repair [[$P]]" "K5b: … and /thread:repair"
ok "$(sums)" "$before" "K5b: … writing nothing"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(sums)" "2|$before" "K5b: carry refuses it for real too, writing nothing"
printf -- '- 2026-09-30T10:05:00+00:00 git-env ack [[g1]]: refs/heads/main at bbb, core.bare false\n' >> "$T/$P.md"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc" 0 "K5b: with the git-env ack line, it carries"
ok "$(fm g1.md rollout)|$(fm q1.md rollout)" "rollout: \"[[$N]]\"|rollout: \"[[$N]]\"" "K5b: … both unlanded tasks"

# ── K5c: carry refuses a prior that holds an unacked Lane hold until lane-ack (p29-7, ADR 0048) ──────────────────
# The carry strips `integrating:` and never copies the `## Lane log`, so the held task would integrate unacked.
scen k5c
BODY=$'## Lane log\n\n- 2026-09-30T09:50+00:00 lane hold [[a1]] merge-task-abort: ERROR: merge-task aborted (70): set -u' \
  mkro $P.md "$R" "$DEMO" "$PAUSED"
mkt a1.md $P review 'pr: https://github.com/demo/repo/pull/7' 'integrating: 2026-09-30T09:40+00:00'
mkt q1.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
before=$(sums)
carry --from "$T/$P.md" --dry-run
ok "$rc" 2 "K5c: carry --dry-run refuses a prior holding an unacked Lane hold"
ok "$err" "ERROR: carry: --from $P holds an unacked Lane hold: [[a1]]: record Lachy's ack first with /thread:repair [[$P]]" \
  "K5c: … its one ERROR line names the held task and /thread:repair"
ok "$out" "" "K5c: … no carry line"
ok "$(sums)" "$before" "K5c: … writing nothing"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(sums)" "2|$before" "K5c: carry refuses it for real too, writing nothing"
ok "$(fm a1.md integrating)|$(fm a1.md rollout)" "integrating: 2026-09-30T09:40+00:00|rollout: \"[[$P]]\"" \
  "K5c: … the held task keeps integrating: and its rollout"
python3 "$RR" lane-ack --rollout "$T/$P.md" --tasks a1 --fix "rebuilt merge-task's bash" --tasks-dir "$T" \
  --now 2026-09-30T10:05:00Z > "$S.ack" 2>&1
ok "$?|$(cat "$S.ack")" "0|a1: lane ack [written]" "K5c: (lane-ack records Lachy's ack)"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc" 0 "K5c: after lane-ack, it carries"
ok "$(fm a1.md rollout)|$(fm q1.md rollout)" "rollout: \"[[$N]]\"|rollout: \"[[$N]]\"" "K5c: … both unlanded tasks"

# ── K7: carry prints an `order` line per clause of the prior's prose that orders two carried tasks ─────
# The "Dependencies:" line is modelled on chorus-rollout-2026-09-30's lead rules (an order kept only in prose,
# never in depends-on:), in demo slugs. The → line is synthetic: that note has no task arrow chain. ORDER's
# line 2 is expected noise: p37-4 is kept (landed), so the clause orders only p36-2 and p36-6, and schedule
# step 3 proposes nothing for it. No line comes from: p35-3 after p37-4 (one carried task), p39-2 after p39-1
# (both running, none queued), p40-2 after p40-1 (p40-1 is ambiguous), the p32-4 / p33-1 line (its cue words
# sit only inside the names), the bare-slug p33-1 / p30-1 line (its one cue word sits inside a bare slug),
# p30-2b after p30-1 (p30-2b is no short id: p30-2 runs on into a letter), the HTML comment (its `-->` is no
# arrow), "Kept apart in review" (no cue) and the fenced line. The carried demo-p30-10-sweep keeps every
# p30-1 from resolving to it: p30-10 is never p30-1. A fractional phase's short id resolves (vault-grammar.md:
# `p<PHASE_N>-<M>`), matched literally: the carried demo-p305-1-trap would make p3.5-1 ambiguous (no line) if
# the `.` matched any character. Each malformed id sits beside one that resolves, so a matcher that let it
# name a task would print a line: p3.50-2 after p3.5-1 gives none (p3.50 is not p3.5, so p3.50-2 never names
# demo-p3.5-2-wire), nor does p3.5-2 after p3.5.1-1 (p3.5.1 is no phase number, so p3.5.1-1 never names the
# carried demo-p3.5.1-1-deep).
scen k7
BODY='**The lead'"'"'s rules for this run:**
- Dependencies: p30-2 after p30-1; p35-3 after p37-4; p37-4 after p36-2, p36-6; p39-2 after p39-1.
- [[demo-p38-5-column]] → [[demo-p38-6-column-reads]]
- p41-3 needs p40-2'"'"'s measured answers.
- p40-2 after p40-1.
- [[demo-p32-4-turn-opened-after-a-restart|p32-4]] and [[demo-p33-1-then-the-rest]] share one card.
- demo-p30-2-restart after demo-p30-1-ledger
- demo-p33-1-then-the-rest and demo-p30-1-ledger share one card.
- p30-2b after p30-1.
- p3.5-2 after p3.5-1.
- p3.50-2 after p3.5-1.
- p3.5-2 after p3.5.1-1.
<!-- p30-1 p30-2 -->
- Kept apart in review: [[demo-p30-1-ledger]], [[demo-p36-2-ritual]]

```
p36-6 after p35-3
```' mkro $P.md "$R" "$DEMO" "$PAUSED"
for t in demo-p30-1-ledger demo-p30-2-restart demo-p30-10-sweep demo-p35-3-voice demo-p36-2-ritual demo-p36-6-raycast \
  demo-p38-5-column demo-p38-6-column-reads demo-p32-4-turn-opened-after-a-restart demo-p33-1-then-the-rest demo-p40-1-probe \
  side-p40-1-probe demo-p40-2-fix demo-p41-3-conductor demo-p3.5-1-probe demo-p3.5-2-wire demo-p305-1-trap \
  demo-p3.5.1-1-deep; do
  mkt $t.md $P open; done
mkt demo-p39-1-sessions.md $P in_progress 'owner: execute-old'
mkt demo-p39-2-asides.md $P in_progress 'owner: execute-old'
mkt demo-p37-4-settings.md $P done
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
ORDER="order demo-p30-2-restart,demo-p30-1-ledger: Dependencies: p30-2 after p30-1
order demo-p36-2-ritual,demo-p36-6-raycast: p37-4 after p36-2, p36-6
order demo-p38-5-column,demo-p38-6-column-reads: [[demo-p38-5-column]] → [[demo-p38-6-column-reads]]
order demo-p41-3-conductor,demo-p40-2-fix: p41-3 needs p40-2's measured answers.
order demo-p30-2-restart,demo-p30-1-ledger: demo-p30-2-restart after demo-p30-1-ledger
order demo-p3.5-2-wire,demo-p3.5-1-probe: p3.5-2 after p3.5-1."
before=$(sums)
carry --from "$T/$P.md" --dry-run
ok "$rc" 0 "K7: the preview exits 0"
ok "$(printf '%s\n' "$out" | grep '^order ')" "$ORDER" "K7: … one order line per clause naming two carried tasks (one queued) and an ordering word"
ok "$(printf '%s\n' "$out" | sed -n '/^order /,$p')" "$ORDER
(dry-run)" "K7: … printed together, right before the trailer"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "demo-p32-4" "K7: … no hint from cue words inside a slug or an alias"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "demo-p33-1" "K7: … nor from the other name in that clause"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "demo-p39" "K7: … nor from a clause whose tasks have all started"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "demo-p30-10" "K7: … a p30-1 never names demo-p30-10-sweep"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "p30-2b" "K7: … nor does p30-2b name demo-p30-2-restart"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "demo-p305" "K7: … a fractional p3.5-1 is matched literally, never demo-p305-1-trap"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "p3.50" "K7: … p3.50-2 never names demo-p3.5-2-wire (p3.50 is not p3.5)"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "p3.5.1" "K7: … nor p3.5.1-1 demo-p3.5.1-1-deep (p3.5.1 is no phase number)"
hasnt "$(printf '%s\n' "$out" | grep '^order ')" "<!--" "K7: … and an HTML comment's --> is no arrow"
ok "$(sums)" "$before" "K7: … and the preview writes nothing"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)" "0|[written: 20]" "K7: carry exits 0, every carried note written"
ok "$(printf '%s\n' "$out" | grep '^order ')" "$ORDER" "K7: … printing the same order lines"
# A re-run while P is still open (the window § 0's interrupted finish meets: step 6's carry ran, the run died
# before step 7.5) reads P's prose against the tasks already on N, so it prints the same lines.
before=$(sums)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$(printf '%s\n' "$out" | grep -c '^carry ')" "0|[no-change]|0" "K7: a re-run carries nothing"
ok "$(printf '%s\n' "$out" | grep '^order ')" "$ORDER" "K7: … and, P still open, prints the same order lines from the tasks on N"
ok "$(sums)" "$before" "K7: … writing nothing"
closeout $P $N
carry --from "$T/Archive/Rollouts/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$(printf '%s\n' "$out" | grep -c '^order ')" "0|[no-change]|0" \
  "K7: a closed P (done, superseded_by N: its step 7 confirmed them) re-runs with no order line"

# ── K8: carry copies a standing rollout-scope hold_until into the new note (p30-3; vault-grammar § Hold until) ──
# A hold kept only as prose was lost in the 10-21 → 10-26 regenerate (Q50). The preview names the prior's hold with the
# parser `next` reads it by, and the carry copies its lines verbatim (the block form with its continuation lines) after
# `parallel_ceiling:`, else after `status:`; an identical hold already on the new note changes nothing, and a different
# one is kept with a WARN. The prior is never written. A prior with no hold changes nothing: K1-K7 above are that case.
scen k8
mkro $P.md "$R" "$DEMO" "$PAUSED" 'hold_until: {pr: o/r#202, merged: true}  # the engine fix lands first'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" 'parallel_ceiling: 2' "supersedes: \"[[$P]]\""
before=$(sums)
carry --from "$T/$P.md" --dry-run
ok "$rc|$out" "0|carry a queued
hold_until pr=o/r#202 merged=true
(dry-run)" "K8: the preview prints the hold_until line after the carry lines, before the trailer"
ok "$(sums)" "$before" "K8: … and writes nothing"
pp=$(sum1 $P.md)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | grep '^hold_until ')|$(printf '%s\n' "$out" | tail -1)" "0|hold_until pr=o/r#202 merged=true|[written: 2]" \
  "K8: carry prints it again and writes the task and the new note"
ok "$(grep -A1 '^parallel_ceiling:' "$T/$N.md" | tail -1)" "hold_until: {pr: o/r#202, merged: true}  # the engine fix lands first" \
  "K8: … the line copied verbatim, right after parallel_ceiling:"
ok "$(grep -c '^hold_until:' "$T/$N.md")" 1 "K8: … once"
ok "$(sum1 $P.md)" "$pp" "K8: … and the prior is never written"
before=$(sums)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$err" "0|[no-change]|" "K8: an interrupted re-run copies nothing again, with no WARN"
ok "$(sums)" "$before" "K8: … writing nothing"

scen k8-block
mkro $P.md "$R" "$DEMO" "$PAUSED" 'hold_until:' '  pr: "#202"' '  merged: true'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
carry --from "$T/$P.md" --dry-run
ok "$(printf '%s\n' "$out" | grep '^hold_until ')" "hold_until pr=#202 merged=true" "K8: the block form's preview line"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(sed -n '/^status:/,/^protocol_version:/p' "$T/$N.md")" '0|status: open
hold_until:
  pr: "#202"
  merged: true
protocol_version: 5' "K8: … copied with its continuation lines, after status: when there is no parallel_ceiling:"

scen k8-unreadable
mkro $P.md "$R" "$DEMO" "$PAUSED" 'hold_until: {pr: o/r#202, merged: false}'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | grep '^hold_until ')|$(fm $N.md hold_until)" \
  "0|hold_until unreadable: merged must be true|hold_until: {pr: o/r#202, merged: false}" "K8: an unreadable hold is named and copied verbatim, so it still fails closed"

scen k8-same
mkro $P.md "$R" "$DEMO" "$PAUSED" 'hold_until: {pr: o/r#202, merged: true}'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\"" 'hold_until: {pr: o/r#202, merged: true}'
pn=$(sum1 $N.md)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$err|$(sum1 $N.md)" "0|[written: 1]||$pn" "K8: an identical hold already on the new note changes nothing there"

scen k8-differs
mkro $P.md "$R" "$DEMO" "$PAUSED" 'hold_until: {pr: o/r#202, merged: true}'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\"" 'hold_until: {pr: o/r#303}'
pn=$(sum1 $N.md)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$(sum1 $N.md)" "0|[written: 1]|$pn" "K8: a different hold on the new note is kept"
ok "$err" "WARN: carry: hold_until on $N differs from $P's; $N's kept" "K8: … with one WARN line"

# ── K8s: carry copies the prior's hand-set security_checks: into the new note (execute § 3, the Security check opt-in) ──
# Schedule never stamps it, so a --regenerate that dropped it would turn the operator's scan off unseen. The preview names
# it after the hold_until line (or after the carry and keep lines when there is none) and before the order
# lines; the carry copies its line verbatim after hold_until's whole block (else parallel_ceiling:, else status:) in the
# same save as the hold, so the new note counts once. A prior with false or none adds nothing; a different value already
# on the new note is kept with a WARN; a bad value is copied verbatim, so it still fails closed at the next entry.
scen k8s
mkro $P.md "$R" "$DEMO" "$PAUSED" 'hold_until:' '  pr: o/r#202' '  merged: true' 'security_checks: true'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" 'parallel_ceiling: 2' "supersedes: \"[[$P]]\""
before=$(sums)
carry --from "$T/$P.md" --dry-run
ok "$rc|$out" "0|carry a queued
hold_until pr=o/r#202 merged=true
security_checks true
(dry-run)" "K8s: the preview prints security_checks after the hold_until line, before the trailer"
ok "$(sums)" "$before" "K8s: … and writes nothing"
pp=$(sum1 $P.md)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | grep '^security_checks ')|$(printf '%s\n' "$out" | tail -1)|$err" "0|security_checks true|[written: 2]|" \
  "K8s: carry prints it again; the hold and the key land in one save, the new note counted once"
ok "$(sed -n '/^parallel_ceiling:/,/^supersedes:/p' "$T/$N.md")" 'parallel_ceiling: 2
hold_until:
  pr: o/r#202
  merged: true
security_checks: true
supersedes: "[[demo-rollout-2026-09-23]]"' "K8s: … copied right after hold_until's whole block"
ok "$(grep -c '^security_checks:' "$T/$N.md")" 1 "K8s: … once"
ok "$(sum1 $P.md)" "$pp" "K8s: … and the prior is never written"
before=$(sums)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$err" "0|[no-change]|" "K8s: an interrupted re-run copies nothing again, with no WARN"
ok "$(sums)" "$before" "K8s: … writing nothing"

scen k8s-alone
mkro $P.md "$R" "$DEMO" "$PAUSED" 'security_checks: true'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" 'parallel_ceiling: 2' "supersedes: \"[[$P]]\""
carry --from "$T/$P.md" --dry-run
ok "$rc|$out" "0|carry a queued
security_checks true
(dry-run)" "K8s: with no hold, the preview prints it after the carry lines"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$(grep -A1 '^parallel_ceiling:' "$T/$N.md" | tail -1)" "0|[written: 2]|security_checks: true" \
  "K8s: … copied right after parallel_ceiling:"

scen k8s-status
mkro $P.md "$R" "$DEMO" "$PAUSED" 'security_checks: "true"  # opted in'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(grep -A1 '^status:' "$T/$N.md" | tail -1)" '0|security_checks: "true"  # opted in' \
  "K8s: … verbatim, right after status: when there is no parallel_ceiling:"

scen k8s-order
BODY='- [[demo-p1-1-a]] → [[demo-p1-2-b]]' mkro $P.md "$R" "$DEMO" "$PAUSED" 'security_checks: true'
mkt demo-p1-1-a.md $P open
mkt demo-p1-2-b.md $P open
carry --from "$T/$P.md" --dry-run
ok "$rc|$(printf '%s\n' "$out" | grep -n '^security_checks \|^order ' | cut -d: -f1 | tr '\n' ' ')|$(printf '%s\n' "$out" | grep -c '^order ')" "0|3 4 |1" \
  "K8s: the security_checks line prints before the order lines"

for v in false none; do
  scen "k8s-$v"
  if [ "$v" = false ]; then mkro $P.md "$R" "$DEMO" "$PAUSED" 'security_checks: false'; else mkro $P.md "$R" "$DEMO" "$PAUSED"; fi
  mkt a.md $P open
  mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
  pn=$(sum1 $N.md)
  carry --from "$T/$P.md" --to "$T/$N.md"
  ok "$rc|$(printf '%s\n' "$out" | grep -c '^security_checks ')|$(printf '%s\n' "$out" | tail -1)|$(sum1 $N.md)|$err" "0|0|[written: 1]|$pn|" \
    "K8s: a prior with security_checks $v prints no line and adds no write"
done

scen k8s-differs
mkro $P.md "$R" "$DEMO" "$PAUSED" 'security_checks: true'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\"" 'security_checks: false'
pn=$(sum1 $N.md)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | tail -1)|$(sum1 $N.md)" "0|[written: 1]|$pn" "K8s: a different value on the new note is kept"
ok "$err" "WARN: carry: security_checks on $N differs from $P's; $N's kept" "K8s: … with one WARN line"

scen k8s-bad
mkro $P.md "$R" "$DEMO" "$PAUSED" 'security_checks: yes'
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
carry --from "$T/$P.md" --dry-run
ok "$(printf '%s\n' "$out" | grep '^security_checks ')" "security_checks yes" "K8s: a bad prior value is previewed"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(fm $N.md security_checks)" "0|security_checks: yes" "K8s: … and copied verbatim, so it still fails closed at the next entry"

# ── K9: carry takes an approved queue whose only marks are ended room stops (p30-4; approved_unrun) ─────────
scen k9
BODY="$RS_ENDED" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON"
mkt a.md $P open
mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(fm a.md rollout)|$(fm $N.md on_merge)" "0|rollout: \"[[$N]]\"|<none>" "K9: carry takes it (the hold copied, never on_merge)"
ok "$(fm $N.md hold_until)" "$AQ_HOLD" "K9: … its hold copied"
for form in plain stands requested; do
  case "$form" in
    plain) BODY="$RS_ENDED" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" ;;
    stands) BODY="$RS_STANDS" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON" ;;
    requested) BODY="$RS_ENDED" mkro $P.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON" 'pause_requested: true' ;;
  esac
  mkt a.md $P open; mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
  before=$(sums)
  carry --from "$T/$P.md" --to "$T/$N.md"
  ok "$rc" 2 "K9 control [$form]: refused"
  has "$err" "has run and is not paused" "K9 control [$form]: … has run and is not paused"
  ok "$(sums)" "$before" "K9 control [$form]: … nothing written"
done

# ── I1-I7: § 0 finishes an interrupted supersede, then the run is cancelled ──────────────────────────
scen i
U=https://github.com/demo/repo/pull
mkro $P.md "$R" "$DEMO" "$PAUSED"
mkt b.md $P review "pr: $U/2" 'started: 2026-09-23T10:00+00:00'
mkt d.md $P open
mkt n1.md - open "$DEMO"
# The run that wrote N died before step 6's carry: N's queue names two carried tasks and a new one, n1.
render $N $P "$(row 1 b 'carried (awaiting-integration)')
$(row 2 d 'carried (queued)')
$(row 3 n1 —)"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "interrupted $P $N|0" "I1: P paused + N never started naming it -> interrupted"
nx $N
ok "$rc" 1 "I1: next refuses N before the finish"

# § 0's finish: stamp N incomplete (it still carries the stamp it was born with), carry, close P out. Then
# the user cancels at step 1.
fmset $N.md incomplete true
ok "$(grep -c '^incomplete:' "$T/$N.md")" 1 "I2: the finish's stamp on a note born incomplete stays one line"
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc" 0 "I2: the finish's carry exits 0"
closeout $P $N
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $N|0" "I2: the re-run check supersedes N"
has "$err" "WARN: $N is incomplete (it carries incomplete: true" "I2: … and WARNs that N is incomplete"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse $N|3" "I2: after the cancel, a run without --regenerate refuses N"
has "$err" "$N is incomplete: it carries incomplete: true" "I2: … saying N is incomplete"
has "$err" "never /thread:execute [[$N]] as written" "I2: … and forbidding execute"

nx $N
ok "$rc|$out" "1|" "I3: next refuses the cancelled N (no JSON): P is closed, so only the stamp holds it"
has "$err" "ERROR: $N is incomplete: it carries incomplete: true" "I3: … naming the stamp"
has "$err" "never run it as written; supersede it with /thread:schedule Demo --regenerate" "I3: … and the remedy, naming its project"
has "$(inc $N)" "it carries incomplete: true" "I3: status reports it incomplete"

fmset n1.md rollout "\"[[$N]]\""
nx $N
ok "$rc" 1 "I4: the stamp alone holds back a note whose every row links back (an all-carried queue)"
has "$(inc $N)" "it carries incomplete: true" "I4: status still reports it"

# A run that reached step 7's end removed the stamp: N's rows are never judged after that.
step7end $N
nx $N
ok "$rc|$(starts)" "0|['d', 'n1']" "I5 control: no stamp, P closed -> next runs N"
ok "$(inc $N)" "None" "I5 control: status reports nothing incomplete"

python3 "$RR" defer --tasks d --tasks-dir "$T" > /dev/null
nx $N
ok "$rc|$(starts)" "0|['n1']" "I6: a task taken out after step 7 (its row left in place) never wedges N"
ok "$(inc $N)" "None" "I6: … and status reports nothing incomplete"
fmset d.md rollout "\"[[$N]]\""

fmset $N.md incomplete true
N2=demo-rollout-2026-10-01-2
render $N2 $N "$(row 1 b 'carried (awaiting-integration)')
$(row 2 d 'carried (queued)')
$(row 3 n1 'carried (queued)')"
carry --from "$T/$N.md" --to "$T/$N2.md"
ok "$rc" 0 "I7: a later --regenerate carries N's tasks into N2"
nx $N2
ok "$rc" 1 "I7: N2 is refused until its own step 7 ends"
step7end $N2
closeout $N $N2
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede $N2|0" "I7: once N is closed out, only N2 is unfinished"
hasnt "$err" "incomplete" "I7: … and nothing is incomplete"
nx $N2
ok "$rc" 0 "I7: next runs N2"

# ── I8: § 0's interrupted finish prints the order lines P kept only in prose ─────────────────────────
# The likelier crash window: step 6's carry had already moved P's unlanded tasks to N, then the run died before
# step 7 wrote the confirmed depends-on:. The finish's carry finds no task left on P to carry, yet it still reads
# P's prose against the tasks on N, so the order reaches step 1's confirm and step 3.
scen i8
BODY='- Dependencies: p30-2 after p30-1.' mkro $P.md "$R" "$DEMO" "$PAUSED"
mkt demo-p29-1-shipped.md $P done
render $N $P "$(row 1 demo-p30-1-ledger 'carried (queued)')
$(row 2 demo-p30-2-restart 'carried (queued)')"
mkt demo-p30-1-ledger.md $N open; mkt demo-p30-2-restart.md $N open
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "interrupted $P $N|0" "I8: P paused, its tasks already on N -> interrupted"
before=$(sums)
carry --from "$T/$P.md" --to "$T/$N.md"
ok "$rc|$(printf '%s\n' "$out" | grep -E '^(carry|keep) ' | tr '\n' ' ')" "0|keep demo-p29-1-shipped merged " \
  "I8: the finish's carry finds nothing left on P to carry"
ok "$(printf '%s\n' "$out" | sed -n '/^order /,$p')" "order demo-p30-2-restart,demo-p30-1-ledger: Dependencies: p30-2 after p30-1.
[no-change]" "I8: … and still prints P's order line, from the tasks on N, right before the trailer"
ok "$(sums)" "$before" "I8: … writing nothing"
carry --from "$T/$P.md" --to "$T/$N.md" --dry-run
has "$out" "order demo-p30-2-restart,demo-p30-1-ledger: " "I8: a --dry-run with --to prints it too"
carry --from "$T/$P.md" --dry-run
ok "$rc|$(printf '%s\n' "$out" | grep -c '^order ')" "0|0" "I8 control: with no --to, only P's own tasks are read: no order line"
# I9: a crash after step 7's end, before the close-out: N no longer carries its stamp, yet next refuses it while P is
# open beside it, naming the close-out that ends it and no cause it cannot know, through a symlinked path too.
step7end $N
nx $N
ok "$rc" 1 "I9: next refuses N after step 7's end while P is open"
has "$err" "ERROR: $N is incomplete: its supersedes: names [[$P]], still unfinished beside it" "I9: … because P is still open beside it"
has "$err" "step 7.5" "I9: … naming the close-out that ends it"
hasnt "$err" "died" "I9: … and no cause it cannot know"
ln -s "$S/vault" "$S/vlink"
HOME="$EH" python3 "$RR" next --rollout "$S/vlink/Work/Tasks/$N.md" --tasks-dir "$T" --dry-run > "$S.out" 2> "$S.err"; rc=$?
ok "$rc" 1 "I9: … also when --rollout reaches N through a symlinked vault path"
HOME="$EH" python3 "$RR" next --rollout "$T/$N.md" --tasks-dir "$S/vlink/Work/Tasks" --dry-run > "$S.out" 2> "$S.err"; rc=$?
ok "$rc" 1 "I9: … or --tasks-dir does"

# ── D1-D3: a task taken out of a rollout whose step 7 ended never wedges its queue ──────────────────
# D1: the queue has run (a started), then repair defers the started task, so the note reads never started again.
scen d1
render ro-d - "$(row 1 a —)
$(row 2 e —)
$(row 3 g —)"
mkt a.md ro-d in_progress 'owner: execute-d' 'started: 2026-10-01T10:00+00:00'
mkt e.md ro-d open
mkt g.md ro-d open
step7end ro-d
nx ro-d
ok "$rc|$(starts)" "0|['e', 'g']" "D1: the started queue runs (a holds a slot)"
python3 "$RR" defer --tasks a --rollout "$T/ro-d.md" --tasks-dir "$T" > /dev/null
ok "$(fm a.md rollout)|$(fm a.md owner)|$(grep -c '\[\[a\\|' "$T/ro-d.md")" "<none>|<none>|1" \
  "D1: defer clears a's rollout: and owner:, and leaves its ## Queue row"
nx ro-d
ok "$rc|$(starts)" "0|['e', 'g']" "D1: started, then deferred: next still runs the queue"
ok "$(inc ro-d)" "None" "D1: … and status reports nothing incomplete"

# D2: three stamped rows, never started; a gate dropped after step 7 by clearing g's rollout: (its row left).
scen d2
render ro-g - "$(row 1 e —)
$(row 2 f —)
$(row 3 g —)"
mkt e.md ro-g open; mkt f.md ro-g open; mkt g.md ro-g open
step7end ro-g
python3 "$RR" defer --tasks g --tasks-dir "$T" > /dev/null
nx ro-g
ok "$rc|$(starts)" "0|['e', 'f']" "D2: a dropped task's leftover row never wedges a never-started queue"
chk --repo "$R" --project Demo
hasnt "$err" "is incomplete" "D2: … and the check never calls it incomplete"

# D3: the drop as schedule step 8 spells it: rollout: cleared, then its ## Queue row and ## File-sets line removed.
python3 - "$T/ro-g.md" <<'PY'
import sys
p = sys.argv[1]
lines = open(p).read().split("\n")
open(p, "w").write("\n".join(l for l in lines if "[[g\\|" not in l and not l.startswith("- g:")))
PY
ok "$(grep -c '\[\[g' "$T/ro-g.md")" 0 "D3: g's row is gone"
nx ro-g
ok "$rc|$(starts)" "0|['e', 'f']" "D3: … and next runs the rest"

# ---- running: the rollouts that may have a lead on the primary checkout (ADR 0031's hold) ----------------
# run [args...] -> $out, $err, $rc
run() { python3 "$CHECK" running --tasks-dir "$T" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
scen r1
run
ok "$rc|$out" "0|none" "R1: no rollout note → none"
# started = a lead mark (an owner: on a linked task); every note below is started unless it says otherwise
mkro ro-live.md "$R"; mkt t-live.md ro-live open "owner: lead"
mkro ro-other.md /elsewhere/repo; mkt t-other.md ro-other open "owner: lead"   # any repo: one primary checkout
PV=3 mkro ro-proto3.md "$R"; mkt t-proto3.md ro-proto3 open "owner: lead"
mkro ro-paused.md "$R" "$PAUSED"; mkt t-paused.md ro-paused open "owner: lead"
ST=done mkro ro-done.md "$R"; mkt t-done.md ro-done done "owner: lead"
ST=dropped mkro ro-dropped.md "$R"
mkdir -p "$T/Archive"; mkro Archive/ro-filed.md "$R"; mkt t-filed.md ro-filed open "owner: lead"
mkro ro-fresh.md "$R"; mkt t-fresh.md ro-fresh open                            # never started
mkro ro-incomplete.md "$R" "incomplete: true"; mkt t-inc.md ro-incomplete open  # never started either
run
ok "$rc|$out" "0|running ro-live
running ro-other" "R2: started, protocol 5, open, unpaused, live, any repo; never protocol 3, paused, done, dropped, archived, never-started or incomplete"
mkro ro-ceremony.md "$R"; mkt t-c1.md ro-ceremony done "owner: lead"; mkt t-c2.md ro-ceremony done "owner: lead"
run
has "$out" "running ro-ceremony" "R3: every task done but its completion ceremony not run: still running"
run --tasks-dir "$S/nowhere"
ok "$rc|$out" "0|none" "R4: a missing tasks dir (no vault) → none"
# R5 (ADR 0043): a rollout on its Engine snapshot never runs on the primary checkout, so it holds nothing
mkro ro-snap.md "$R" 'engine_snapshot: "~/repos/tools/plug-snapshots/0123456789ab"' "engine_sha: $(printf '0%.0s' $(seq 40))"
mkt t-snap.md ro-snap open "owner: lead"
run
hasnt "$out" "ro-snap" "R5: a started rollout stamped engine_snapshot: is never running"
has "$out" "running ro-live" "R5: … an unsnapshotted one still is"

# R6 (p30-4): an approved queue whose only marks are the Stage's ended room stops has run nothing, so it holds nothing;
# a plain rollout with the same room stops has run, and still does
BODY="$RS_ENDED" mkro ro-aq.md "$R" "$AQ_HOLD" "$AQ_ON"; mkt t-aq.md ro-aq open
BODY="$RS_ENDED" mkro ro-rs.md "$R" "$AQ_HOLD"; mkt t-rs.md ro-rs open
run
hasnt "$out" "ro-aq" "R6: an approved queue with only ended room stops is not running"
has "$out" "running ro-rs" "R6: … a plain one with the same room stops is"

# R7 (ADR 0060 d1, as ADR 0066's 2026-11-05 amendment carries it to the primary hold): an unstamped serial chain that reads
# stuck with no Queue row running has no Leg open and uses no index or HEAD, so it holds nothing on the Primary checkout
scen r7
stuck5 ca
run
ok "$rc|$out" "0|none" "R7a: an unstamped stuck chain (four rows done, the fifth set aside, no Leg open) is not running"
stuck5 ca in_progress
run
ok "$rc|$out" "0|running ca" "R7b: with its fifth row handed back in progress, the chain is not stuck: running"
stuck5 ca blocked t6~in_progress~"$VC"~'owner: lachy'
run
ok "$rc|$out" "0|running ca" "R7b: a stuck chain with a row in progress (owned by hand) still runs"
LOG="- 2026-10-29T10:00+00:00 Leg 1 began: leg-1 session s in cc-x from /x" stuck5 ca
run
ok "$rc|$out" "0|running ca" "R7c: a chain with a Leg open runs"
stuck5 ca
mkdir -p "$S/plug"; cp -R "$root/skills" "$S/plug/skills"; printf 'raise RuntimeError("boom")\n' > "$S/plug/skills/execute/scripts/leg.py"
python3 "$S/plug/skills/_shared/scripts/unfinished-rollout.py" running --tasks-dir "$T" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err")
ok "$rc|$out" "0|running ca" "R7d: a copy whose leg.py raises on import still counts the chain as running (fails closed)"
has "$err" "WARN: ca: its chain is unreadable (leg.py would not load (exit 2)): counted as running" "R7d: … with the WARN"

# W1-W3 (p41-2): one walk of the vault per check process. The surface re-check (leg.py begin's, 60 s) once read every
# task note twice per unfinished serial note (note_state's _scan and leg.py's Chain): ~7.7 s on a busy Mac.
# wcount <args...> -> $out "<walks>|<rc>|<stdout>": the check run in-process, counting rglob walks of the tasks dir.
wcount() {
  out=$(python3 - "$CHECK" "$T" "$@" 2> "$S.err" <<'PY'
import contextlib, importlib.util, io, pathlib, sys
check, tasks, args = sys.argv[1], pathlib.Path(sys.argv[2]), sys.argv[3:]
walks = []
real_rglob = pathlib.Path.rglob
def rglob(self, pattern, *a, **k):
    if self == tasks:
        walks.append(pattern)
    return real_rglob(self, pattern, *a, **k)
pathlib.Path.rglob = rglob
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("ur", check); ur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ur)
sys.argv = ["unfinished-rollout.py", "check", "--tasks-dir", str(tasks)] + args
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    try:
        rc = ur.main()
    except SystemExit as e:
        rc = e.code
print(f"{len(walks)}|{rc}|{buf.getvalue().strip()}")
PY
)
}
scen w1
stuck5 ca
LOG=- mkchain cb "$OTHER" u1~open~"$VA"
LOG=- mkchain cc "$OTHER" v1~open~"$VC" v2~open~"$VC"
mkro ro-p.md "$R" "$DEMO"; mkt p1.md ro-p in_progress
mkdir -p "$T/Archive"; mkt Archive/old.md cb done
chs --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/B
cli="$out|$rc"
wcount --shape serial --resume ca --surface vault:Work/Projects/A --surface vault:Work/Projects/B
ok "$out" "1|${cli#*|}|${cli%|*}" "W1: a resuming chain's check walks the vault once, three serial notes and a parallel one read, its verdict the CLI's"
chs --surface vault:Work/Projects/C --project Other
cli="$out|$rc"
wcount --shape serial --surface vault:Work/Projects/C --project Other
ok "$out" "1|${cli#*|}|${cli%|*}" "W1: … and so does the serial schedule check"
chk --repo "$R" --project Other
cli="$out|$rc"
wcount --repo "$R" --project Other
ok "$out" "1|${cli#*|}|${cli%|*}" "W1: … and the parallel check"
# W2: _scan over the shared walk keeps its old read: the rollout note in neither list (by stem, then its resolved path),
# a same-stem copy elsewhere kept in the index, a root copy preferred, fresh containers per call; off, each read walks.
mkt Archive/cb.md - done
out=$(python3 - "$RR" "$T" <<'PY'
import importlib.util, pathlib, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
T = pathlib.Path(sys.argv[2])
out = []
def read(rollout):
    linked, index = rr._scan(rollout, T)
    return sorted(p.stem for p, _ in linked), str(index["cb"][0].relative_to(T)) if "cb" in index else None, index
# spelt through a `..` so only the resolved path matches the walk's own
odd = T / "Archive" / ".." / "cb.md"
out.append(read(odd)[:2])
rr._share_walks()
first = read(T / "cb.md")
first[2].clear()
out.append(read(T / "cb.md")[:2])
out.append(sorted(read(T / "ca.md")[0]))
(T / "u2.md").write_text('---\ntags: [task]\nstatus: open\nrollout: "[[cb]]"\n---\n')
out.append(read(T / "cb.md")[0])
rr._WALKS = None
out.append(read(T / "cb.md")[0])
print(out)
PY
)
ok "$out" "[(['old', 'u1'], 'Archive/cb.md'), (['old', 'u1'], 'Archive/cb.md'), ['t1', 't2', 't3', 't4', 't5'], ['old', 'u1'], ['old', 'u1', 'u2']]" \
  "W2: _scan leaves the rollout note out (a same-stem archived copy kept), shared reads match, and off it walks afresh"
# W3: a note the walk cannot read raises from _scan as it always did, unless it is the rollout note itself
out=$(python3 - "$RR" "$T" <<'PY'
import importlib.util, pathlib, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
T = pathlib.Path(sys.argv[2])
real = rr.Note
def note(path, *a):
    if path.stem in ("u1", "cc"):
        raise PermissionError(13, "denied", str(path))
    return real(path, *a)
rr.Note = note
out = []
for r in ("ca", "cc"):
    try:
        out.append(len(rr._scan(T / f"{r}.md", T)[0]))
    except PermissionError as e:
        out.append(pathlib.Path(e.filename).stem)
print(out)
PY
)
ok "$out" "['cc', 'u1']" "W3: the first unreadable note raises from _scan, in walk order, the rollout note itself never read"

# ── WL1-WL7 (p44-1, ADR 0076): `waiting`, the Waiting list: which chain starts next, read in one process ─────────────
# wl [args...] -> $out, $err, $rc: the verb at $WNOW, HOME pinned to $S/home (its capacity.json from capf; no Away file,
# so the fallback is the Trickle, 2), and no boot or wake of the Mac (a lease lapses on its own stamp alone). wj <expr>
# reads $out's JSON as d.
WNOW=2026-11-08T10:00:00+00:00
UN=$'\nstart: unattended\nchain_copies: []'   # stamped, and a vault-only chain's key: no chain works in place (ADR 0075 d4)
wl() { HOME="$S/home" THREAD_MACHINE_TIMES='{}' python3 "$CHECK" waiting --tasks-dir "$T" --now "$WNOW" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
wj() { python3 -c 'import json, sys; d = json.loads(sys.argv[1]); print(eval(sys.argv[2]))' "$out" "$1"; }
# capf <capacity> [written_at] — Chorus's capacity.json in $S/home (capacity_max: the built-in 6)
capf() { mkdir -p "$S/home/.config/thread"; printf '{"capacity": %s, "written_at": "%s"}\n' "$1" "${2:-$WNOW}" > "$S/home/.config/thread/capacity.json"; }
HO=$'\n'"- $D29 Leg 1 closed: handoff to Leg 2 in cc-x from /x"
tscen wl1
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 2)" a1~open~"\`repo:$W//a.py\`"
LOG=- LFOLD="$W2" mkchain wb "$OTHER$UN"$'\n'"$(rk 1)" b1~open~"\`repo:$W2//b.py\`"
LOG=- mkchain wc "$OTHER" c1~open~"$VC"
LOG=$(lg $D29 open) mkchain wd "$OTHER$UN" d1~open~'`vault:Work/Projects/D`'
LOG="$(lg $D28 open)$HO"$'\n'"- $D29 Leg 1 hand-over: started sess-9" mkchain we "$OTHER$UN" e1~open~'`vault:Work/Projects/E`'
LOG="$(lg $D28 open)$HO"$'\n'"- $D29 Leg 1 hand-over: listed" mkchain wf "$OTHER$UN"$'\n'"$(rk 3)" f1~open~'`vault:Work/Projects/F`'
capf 4
wl
ok "$rc|$(wj '[w["slug"] for w in d["waiting"]]')" "0|['wf', 'wb', 'wa']" "WL1: stamped chains with no Leg wait in order_key's order (one that has begun, then estate rank 1, 2)"
ok "$(wj '[w["rank"] for w in d["waiting"]]')|$(wj '[w["held_by"] for w in d["waiting"]]')" "[1, 2, 3]|[None, None, None]" "WL1: … each its place on the list, none held"
ok "$(wj 'list(d)')" "['room', 'running', 'cap', 'waiting', 'next', 'leads']" "WL1: … the JSON's keys, in order"
ok "$(wj 'd["running"]')|$(wj 'd["cap"]')|$(wj 'd["room"]')" "2|{'n': 4, 'by': 'capacity', 'why': None}|2" \
  "WL1: an open Leg and a started hand-over each hold a place: Capacity 4, 2 running, room 2"
ok "$(wj 'd["next"]')" "wf" "WL1: … and next is the first chain on the list"
ok "$(wj '[(w["title"], w["cwd"], w["harness"], w["prompt"].split(chr(10))[0]) for w in d["waiting"][1:2]]')" \
  "[('Leg 1: wb', '$W2', 'claude', '/thread:execute [[wb]]')]" "WL1: … with the Leg's title, launch folder, harness and prompt"
has "$(wj 'd["waiting"][0]["prompt"]')" "Leg 2 of the serial chain" "WL1: a listed hand-over is on the list, for its next Leg"
hasnt "$out" '"wc"' "WL1: an unstamped chain is absent"
hasnt "$out" '"wd"' "WL1: … a chain with an open Leg too"
hasnt "$out" '"we"' "WL1: … and one handed over to a started session"
capf 2
wl
ok "$(wj 'd["room"]')|$(wj 'd["next"]')|$(wj 'len(d["waiting"])')" "0|None|3" "WL2: no room: next is null, and the list still reads whole"
capf 5 2026-11-08T09:00:00+00:00
wl
ok "$(wj 'd["cap"]["n"]')|$(wj 'd["cap"]["by"]')|$(wj 'd["room"]')|$(wj 'd["next"]')" "2|trickle|0|None" \
  "WL2: a stale Capacity falls back to the Trickle (2), so 2 running leave no room"
has "$(wj 'd["cap"]["why"]')" "is over 10 minutes old" "WL2: … saying why"
rm -f "$S/home/.config/thread/capacity.json"; fmset wd.md status dropped
wl
ok "$(wj 'd["cap"]')|$(wj 'd["running"]')|$(wj 'd["next"]')" "{'n': 2, 'by': 'trickle', 'why': 'no file'}|1|wf" \
  "WL2: no Capacity file: the Trickle too; a dropped chain's open Leg no longer counts"
tscen wl3
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" mkchain hh "$OTHER" h1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)" a1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W2" mkchain wb "$OTHER$UN"$'\n'"$(rk 2)" b1~open~"\`repo:$W2//g.py\`"
capf 4
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')" "[('wa', 'hh'), ('wb', None)]" \
  "WL3: a held front chain keeps its place, held by the chain whose open Leg writes its file"
ok "$(wj 'd["next"]')|$(wj 'd["running"]')" "wb|1" "WL3: … and is passed over: next is the second"
fmset hh.md status dropped
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["next"]')" "[('wa', None), ('wb', None)]|wa" \
  "WL3: once the hold clears, the front chain is next again"
tscen wl4
mkro ro-p.md "$W" "$DEMO"; mkt p1.md ro-p in_progress "owner: lead-1"
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)" a1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W2" mkchain wb "$OTHER$UN"$'\n'"$(rk 2)" b1~open~"\`repo:$W2//g.py\`"
capf 3
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["next"]')" "[('wa', 'ro-p'), ('wb', None)]|wb" \
  "WL4: a parallel rollout with a call in flight holds its Project root: the chain there is passed over"
ok "$(wj 'd["running"]')|$(wj 'd["room"]')" "1|2" "WL4: … and its running task holds a place"
ok "$(wj '[(w["slug"], w.get("held_on", "-"), w.get("held_since", "-")) for w in d["waiting"]]')" \
  "[('wa', 'system', None), ('wb', '-', '-')]" \
  "WL4: … a holder at work holds it on the system, since nothing; a row not passed over carries neither key (p71-3)"
# WL11 (P41-3): ro-p in a surface wait, its marker in $S/home: idle, it holds nothing against a chain that reads the
# marker, and only its calls in flight hold a place; a chain on an engine snapshot from before P41-3 reads the old rule
OLDSNAP="$S/old-snap"; mkdir -p "$OLDSNAP/skills/_shared/scripts"
printf '# an engine from before P41-3\n' > "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
swl() { mkdir -p "$S/home/.config/thread/leases"; printf '{"rollout": "ro-p", "written_at": "%s", "since": "%s", "why": "[[x]] writes repo:/x", "holders": ["x"], "live": [%s]}\n' "$WNOW" "$WNOW" "$1" > "$S/home/.config/thread/leases/ro-p.surface-wait.json"; }
swl ''
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["next"]')|$(wj 'd["running"]')" "[('wa', None), ('wb', None)]|wa|0" \
  "WL11: idle in a surface wait, ro-p holds no Project root and no place: the chain there is next"
swl '"p1"'
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["running"]')" "[('wa', 'ro-p'), ('wb', None)]|1" \
  "WL11: … its call in flight, live in the marker, holds both"
swl ''
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)"$'\n'"engine_snapshot: \"$OLDSNAP\"" a1~open~"\`repo:$W//f.py\`"
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["next"]')" "[('wa', 'ro-p'), ('wb', None)]|wb" \
  "WL11: a chain on an engine snapshot from before P41-3 reads ro-p by the old rule: held"
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)"$'\n'"engine_snapshot: \"$S/gone-snap\"" a1~open~"\`repo:$W//f.py\`"
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]][0]')" "('wa', 'ro-p')" "WL11: … and so does one whose snapshot is gone"
printf '\n# --surface-wait\n' >> "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)"$'\n'"engine_snapshot: \"$OLDSNAP\"" a1~open~"\`repo:$W//f.py\`"
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]][0]')" "('wa', None)" "WL11: control: a snapshot whose copy names --surface-wait reads the marker"
printf '# an engine from before P41-3\n' > "$OLDSNAP/skills/_shared/scripts/unfinished-rollout.py"
mkt p1.md ro-p open
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)"$'\n'"engine_snapshot: \"$OLDSNAP\"" a1~open~"\`repo:$W//f.py\`"
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]][0]')" "('wa', 'ro-p')" "WL11: ro-p with nothing in progress, the legacy chain still reads it held (idle, not halted)"
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)" a1~open~"\`repo:$W//f.py\`"
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]][0]')" "('wa', None)" "WL11: … and an unstamped one reads the marker: not held"
rm -f "$S/home/.config/thread/leases/ro-p.surface-wait.json"
scen wl5
LOG=- mkchain wp "$DEMO$UN"$'\n'"$PAUSED" p1~open~'`vault:Work/Projects/P`'
mkchain ws "$DEMO$UN" s1~done~"$VB" s2~blocked~"$VC"
LOG=- mkchain wi "$DEMO$UN"$'\nincomplete: true' i1~open~'`vault:Work/Projects/A/i.md`'
LOG="$(lg $D28 open)"$'\n'"- $D29 Leg 1 closed: halted: surface held" mkchain wh "$DEMO$UN" h1~open~'`vault:Work/Projects/A/h.md`'
LOG=- mkchain wo "$DEMO$UN" o1~open~'`vault:Work/Projects/A/o.md`'
capf 3
wl
ok "$rc|$(wj '[w["slug"] for w in d["waiting"]]')|$(wj 'd["next"]')" "0|['wo']|wo" \
  "WL5: a paused, stuck, incomplete or halted chain needs Lachy: off the list"
scen wl6
wl
ok "$rc|$out" '0|{"room": 2, "running": 0, "cap": {"n": 2, "by": "trickle", "why": "no file"}, "waiting": [], "next": null, "leads": []}' \
  "WL6: an empty vault waits on nothing"
python3 "$CHECK" waiting --tasks-dir "$S/none" > "$S.out" 2> "$S.err"; rc=$?
ok "$rc|$(cat "$S.out")" "2|" "WL7: a missing tasks dir is exit 2, with no stdout"
python3 "$CHECK" waiting --tasks-dir "$T" --now yesterday > "$S.out" 2> "$S.err"; rc=$?
ok "$rc|$(cat "$S.out")" "2|" "WL7: … and so is a --now that is no ISO time"
has "$(cat "$S.err")" "unfinished-rollout: --now yesterday" "WL7: … with one line saying so"
tscen wl8
LOG="$(LFOLD="$W" lg $D28 open)$HO"$'\n'"- $D29 Leg 1 hand-over: listed" mkchain wz "$OTHER$UN" z1~done~'`vault:Work/Projects/Z`'
capf 3
wl
ok "$rc|$(wj '[w["slug"] for w in d["waiting"]]')|$(wj 'd["next"]')" "0|['wz']|wz" \
  "WL8: an in-place chain with every row done and its last Leg handed off waits for its Complete Leg"
ok "$(wj '[(w["title"], w["cwd"], w["harness"], w["held_by"]) for w in d["waiting"]]')" "[('Leg 2: wz', '$W', 'claude', None)]" \
  "WL8: … in the last Leg's folder, on claude (a Complete Leg's restart names no harness), its empty write set never held"
has "$(wj 'd["waiting"][0]["prompt"]')" "/thread:execute [[wz]]"$'\n'"Leg 2 of the serial chain" "WL8: … its prompt the Leg prompt for Leg 2"
LOG="$(LFOLD="$W" lg $D28 open)"$'\n'"- $D29 Leg 1 closed: stopped: land waits" mkchain wy "$OTHER$UN"$'\n'"$(rk 1)" y1~done~'`vault:Work/Projects/Y`'
wl
ok "$(wj '[(w["slug"], w["title"]) for w in d["waiting"]]')|$(wj 'd["next"]')" "[('wy', 'Leg 2: wy'), ('wz', 'Leg 2: wz')]|wy" \
  "WL8: … and so does a completable one whose last Leg stopped, in order_key's order"
has "$err" "WARN: wz: every task merged but its completion ceremony never ran" "WL8: … serial_notes' ceremony WARN still on stderr"
tscen wl9
LOG=$(lg $D29 open) mkchain wd "$OTHER$UN" d1~open~'`vault:Work/Projects/D`'
LOG=- mkchain wo "$OTHER$UN" o1~open~'`vault:Work/Projects/O`'
# lease <stem> <written_at> — a Leg lease (by: leg) in $S/home, as leg.py begin writes it
lease() { mkdir -p "$S/home/.config/thread/leases"; printf '{"rollout": "%s", "written_at": "%s", "by": "leg"}\n' "$1" "$2" > "$S/home/.config/thread/leases/$1.json"; }
capf 1
wl
ok "$(wj 'd["running"]')|$(wj 'd["room"]')|$(wj 'd["next"]')" "1|0|None" "WL9: an open Leg with no lease file holds its place"
lease wd 2026-11-08T09:00:00Z
wl
ok "$(wj 'd["running"]')|$(wj 'd["room"]')" "1|0" "WL9: … and so does one whose Leg lease is 60 minutes old"
hasnt "$out" '"wd"' "WL9: … its chain off the list (its Leg is open)"
lease wd 2026-11-08T08:00:00Z
wl
ok "$(wj 'd["running"]')|$(wj 'd["room"]')|$(wj 'd["next"]')" "0|1|wd" \
  "WL9: an open Leg whose Leg lease is over 90 minutes old adds nothing to running: its session died, so the room frees"
ok "$(wj '[(w["slug"], w["title"], w["prompt"].split(chr(10))[0]) for w in d["waiting"]]')" \
  "[('wd', 'Leg 2: wd', '/thread:execute [[wd]] --take-over'), ('wo', 'Leg 1: wo', '/thread:execute [[wo]]')]" \
  "WL9: … and its chain is listed for Leg 2 with the take-over prompt, so the Stage restarts it (P36-15)"
tscen wl10
LOG=- mkchain wo "$OTHER$UN" o1~open~'`vault:Work/Projects/O`'
capf 4
printf '[defaults]\ncapacity_max = "lots"\n' > "$S/home/.config/thread/rollouts.toml"
wl
ok "$(wj 'd["cap"]["n"]')|$(wj 'd["cap"]["by"]')" "2|trickle" "WL10: a fresh Capacity whose capacity_max will not resolve falls back to the Trickle"
has "$(wj 'd["cap"]["why"]')" "rollouts.toml" "WL10: … and why names the refused file, never null"
# WL12 (P41-3): what `waiting` reads after a begin wait. begin writes nothing, so the successor of a started hand-over
# that waits at begin still reads as that Leg session: off the list and its place counted (ADR 0076 d3), and begin's
# JSON says so (listed false, its unlisted why), so legs.md § Begin lists it as a needs-you item; a stamped chain with
# no Leg session stays on the list, held (listed true).
tscen wl12
LOG=$(LFOLD="$W" lg $D29 open) LFOLD="$W" mkchain hh "$OTHER" h1~open~"\`repo:$W//f.py\`"
LOG="$(LFOLD="$W" lg $D28 open)"$'\n'"- $D29 Leg 1 closed: handoff to Leg 2 in cc-x from $W"$'\n'"- $D29 Leg 1 hand-over: started sess-9" \
  LFOLD="$W" mkchain ws "$DEMO$UN"$'\n'"$(rk 1)" s1~open~"\`repo:$W//f.py\`"
LOG=- LFOLD="$W" mkchain wn "$OTHER$UN"$'\n'"$(rk 2)" n1~open~"\`repo:$W//f.py\`"
capf 4
# lb <slug> [session] -> $out, $rc: leg.py begin in $W (session sess-9 by default), HOME and the lock dir in $S
lb() { (cd "$W" && HOME="$S/home" THREAD_LEG_LOCK_DIR="$S/locks" python3 "$LEGPY" begin --rollout "$T/$1.md" --tasks-dir "$T" \
  --vault "$S/vault" --session "${2:-sess-9}" --cwd "$W") > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); }
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["running"]')|$(wj 'd["room"]')" "[('wn', 'hh')]|2|2" \
  "WL12: before any begin: ws, handed off to started sess-9, is off the list; its session and hh's open Leg hold places"
cp "$T/ws.md" "$S/ws0"
lb ws
ok "$rc|$(wj 'd["beginWait"]')|$(wj 'd["listed"]')|$(wj 'd["unlisted"]')" "3|held|False|its Leg session stands (handover started sess-9)" \
  "WL12: sess-9's begin waits on hh (exit 3, held) and says the Waiting list will not list ws"
has "$(wj 'd["status_line"]')" 'state=waiting reason="begin wait: surface held: [[hh]] holds ' "WL12: … its status line a begin wait, never halted"
cmp -s "$T/ws.md" "$S/ws0"; ok "$?" 0 "WL12: … with nothing written"
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["running"]')|$(wj 'd["room"]')|$(wj 'd["next"]')" "[('wn', 'hh')]|2|2|None" \
  "WL12: after it, waiting reads the same: ws still off the list and its session still counted (so legs.md lists that wait)"
lb wn sess-n
ok "$rc|$(wj 'd["beginWait"]')|$(wj 'd["listed"]')|$(wj '"unlisted" in d')" "3|held|True|False" \
  "WL12: a stamped chain with no Leg session: its begin wait is listed"
wl
ok "$(wj '[(w["slug"], w["held_by"]) for w in d["waiting"]]')|$(wj 'd["running"]')" "[('wn', 'hh')]|2" \
  "WL12: … and waiting still lists it, held by hh, its begin wait counting no place"

# WL13 (P44-4, ADR 0076 d4): a Leg's `hand-over: listed` and repair's `restart: Leg N listed` are on the list, holding no
# place; a stamped chain whose last Leg handed off by hand is off it (its paste-ready prompt is its one start path)
tscen wl13
LOG="$(lg $D28 open)$HO"$'\n'"- $D29 Leg 1 hand-over: listed" mkchain wl "$OTHER$UN"$'\n'"$(rk 1)" l1~open~'`vault:Work/Projects/L`'
LOG="$(lg $D28)"$'\n'"- $D29 restart: Leg 2 listed" mkchain wr "$OTHER$UN"$'\n'"$(rk 2)" r1~open~'`vault:Work/Projects/R`'
LOG="$(lg $D28 open)$HO"$'\n'"- $D29 Leg 1 hand-over: manual (no harness)" mkchain wm "$OTHER$UN"$'\n'"$(rk 3)" m1~open~'`vault:Work/Projects/M`'
capf 4
wl
ok "$rc|$(wj '[(w["slug"], w["title"]) for w in d["waiting"]]')" "0|[('wl', 'Leg 2: wl'), ('wr', 'Leg 2: wr')]" \
  "WL13: a listed hand-over and a stopped chain repair listed both wait, for their Leg 2"
hasnt "$out" '"wm"' "WL13: … a stamped chain whose last Leg handed off by hand is absent"
ok "$(wj 'd["running"]')|$(wj 'd["room"]')" "0|4" "WL13: … and none of them holds a place"
# WL14 (P44-4): a Leg closed with a handoff and no hand-over line yet is its chain's session: off the list, and its place
# counted until LEG_LEASE_LAPSE (90 min) after its close (a Leg that died inside /thread:close holds the room no longer)
tscen wl14
LOG="$(lg $D28 open)"$'\n'"- 2026-11-08T09:30+00:00 Leg 1 closed: handoff to Leg 2 in cc-x from /x" \
  mkchain wc "$OTHER$UN"$'\n'"$(rk 1)" c1~open~'`vault:Work/Projects/C`'
LOG=- mkchain wo "$OTHER$UN"$'\n'"$(rk 2)" o1~open~'`vault:Work/Projects/O`'
capf 4
wl
ok "$(wj '[w["slug"] for w in d["waiting"]]')|$(wj 'd["running"]')|$(wj 'd["room"]')" "['wo']|1|3" \
  "WL14: 30 min after its handoff close with no hand-over line, the closing Leg keeps its chain off the list and holds a place"
capf 4 2026-11-08T11:30:00+00:00
wl --now 2026-11-08T11:30:00+00:00
ok "$(wj '[w["slug"] for w in d["waiting"]]')|$(wj 'd["running"]')|$(wj 'd["room"]')" "['wo']|0|4" \
  "WL14: 2 h after it, the chain is still off the list, but its Leg counts nothing (lapsed)"
# WL15 (P44-4 review): leg_session reads LEG_LEASE_LAPSE through LEG.rr, so RR_NAMES checks it at load: a plugin copy
# whose reconcile-rollout.py renamed it is exit 2 before anything is read, never an AttributeError mid-count
P15="$S/plugin15"; mkdir -p "$P15"; cp -R "$root/skills" "$P15/"
sed 's/^LEG_LEASE_LAPSE = /LEG_LEASE_LAPSE_RENAMED = /' "$root/skills/execute/scripts/reconcile-rollout.py" \
  > "$P15/skills/execute/scripts/reconcile-rollout.py"
ok "$(grep -c '^LEG_LEASE_LAPSE = ' "$P15/skills/execute/scripts/reconcile-rollout.py")" 0 "WL15: control setup: the copy renamed LEG_LEASE_LAPSE"
HOME="$S/home" THREAD_MACHINE_TIMES='{}' python3 "$P15/skills/_shared/scripts/unfinished-rollout.py" waiting --tasks-dir "$T" \
  --now 2026-11-08T11:30:00+00:00 > "$S.out" 2> "$S.err"; rc=$?
ok "$rc|$(cat "$S.out")" "2|" "WL15: a reconcile-rollout.py without LEG_LEASE_LAPSE exits 2 at load, no stdout"
has "$(cat "$S.err")" "LEG_LEASE_LAPSE" "WL15: … its cannot-load line naming the constant"
rm -rf "$P15"
# WL16 (p57-6, ADR 0083 d4): while the budget admits, the room's count is capacity_max (the built-in 6) and the room is
# held to the budget less the Weights running (two open Legs' sessions, 3 GB and 2 cores each); next skips a chain whose
# next Leg's Weight does not fit (wh: its row's kind w8 measured 8 GB from three past peaks of project Other), and a Mac
# with nothing running always fits one. No budget is today's room: C (2) less 2 running.
tscen wl16
mkdir -p "$T/Archive/Rollouts" "$S/events"
printf -- '---\ntags: [task, rollout]\nstatus: done\nprotocol_version: 5\n%s\n---\n' "$OTHER" > "$T/Archive/Rollouts/old-ro.md"
for i in 1 2 3; do
  printf -- '---\ntags: [task]\nstatus: done\nscope: w8\nrollout: "[[old-ro]]"\n---\n' > "$T/Archive/w8-past$i.md"
  printf '{"ts": "2026-11-07T12:00:00.000Z", "rollout": "old-ro", "task": "w8-past%s", "kind": "slot-freed", "outcome": "ready", "peak": {"mem_gb": 8, "cores": 2}}\n' "$i" >> "$S/events/old-ro.jsonl"
done
LOG=$(lg $D29 open) mkchain la "$OTHER" a1~open~'`vault:Work/Projects/LA`'
LOG=$(lg $D29 open) mkchain lb "$OTHER" b1~open~'`vault:Work/Projects/LB`'
LOG=- mkchain wh "$OTHER$UN"$'\n'"$(rk 1)" h1~open~'`vault:Work/Projects/H`'~'scope: w8'
LOG=- mkchain wq "$OTHER$UN"$'\n'"$(rk 2)" q1~open~'`vault:Work/Projects/Q`'
# capb <budget json> — a fresh Capacity of 2 carrying that budget
capb() { mkdir -p "$S/home/.config/thread"; printf '{"capacity": 2, "written_at": "%s", "budget": %s}\n' "$WNOW" "$1" > "$S/home/.config/thread/capacity.json"; }
capf 2
THREAD_EVENTS_DIR="$S/events" wl
ok "$(wj '[d["room"], d["running"], d["next"], [w["slug"] for w in d["waiting"]]]')" "[0, 2, None, ['wh', 'wq']]" \
  "WL16: no budget: C 2 less 2 running leaves no room, as before"
capb '{"mem_gb": 12, "cores": 8}'
THREAD_EVENTS_DIR="$S/events" wl
ok "$(wj '[d["room"], d["running"], d["cap"], d["next"]]')" "[2, 2, {'n': 2, 'by': 'capacity', 'why': None}, 'wq']" \
  "WL16: a 12 GB budget less two sessions' 6 holds two built-in places past C, and next passes over wh's 8 GB for wq"
ok "$(wj 'list(d)')" "['room', 'running', 'cap', 'waiting', 'next', 'leads']" "WL16: … the JSON's keys, in order"
capb '{"mem_gb": 8, "cores": 8}'
THREAD_EVENTS_DIR="$S/events" wl
ok "$(wj '[d["room"], d["next"]]')" "[0, None]" "WL16: an 8 GB budget leaves 2 GB, under one session's 3: no room"
fmset la.md status dropped; fmset lb.md status dropped; capb '{"mem_gb": 2, "cores": 1}'
THREAD_EVENTS_DIR="$S/events" wl
ok "$(wj '[d["room"], d["running"], d["next"]]')" "[1, 0, 'wh']" "WL16: with nothing running one always fits: wh, whatever its Weight"
# WL17 (p71-3): an idle parallel holder with only a set-aside holds the row on the system, since nothing; a skills copy
# whose gated_inputs.py raises (the held-on read loads it for its standing read; nothing else this fixture reads does)
# still prints the list (exit 0) as before, held_on and held_since on no row, one WARN.
tscen wl17
mkro ro-p.md "$W" "$DEMO"; mkt p1.md ro-p blocked "$DEMO"
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)" a1~open~"\`repo:$W//f.py\`"
capf 3
wl
ok "$rc|$(wj '[(w["slug"], w["held_by"], w["held_on"], w["held_since"]) for w in d["waiting"]]')|$(wj 'd["running"]')" \
  "0|[('wa', 'ro-p', 'system', None)]|0" "WL17: an idle parallel holder with a set-aside: the system's, since nothing"
WL17H=$out
mkdir -p "$S/plug"; cp -R "$root/skills" "$S/plug/skills"
printf 'raise RuntimeError("boom")\n' > "$S/plug/skills/_shared/scripts/gated_inputs.py"
HOME="$S/home" THREAD_MACHINE_TIMES='{}' python3 "$S/plug/skills/_shared/scripts/unfinished-rollout.py" waiting --tasks-dir "$T" \
  --now "$WNOW" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err")
ok "$rc|$(python3 -c 'import json, sys
h, c = json.loads(sys.argv[1]), json.loads(sys.argv[2])
for w in h["waiting"]:
    w.pop("held_on"); w.pop("held_since")
print(h == c, sorted({k for w in c["waiting"] for k in w if k in ("held_on", "held_since")}))' "$WL17H" "$out")" "0|True []" \
  "WL17: a copy whose gated_inputs.py raises prints the healthy list less held_on and held_since, on no row"
ok "$(printf '%s\n' "$err" | grep -c '^WARN: ')" 1 "WL17: … with one WARN"
has "$err" "WARN: the held-on read failed (" "WL17: … naming the held-on read"
rm -rf "${S:?}/plug"
# WL18 (p71-3): a parallel holder's merge hold is its pool: the row reads the system's, since the hold's own since in
# needs-you, and gh is never run for the rollout's hold_until; a his mark on the hold makes it his.
tscen wl18
WU=https://github.com/demo/w/pull/9
mkro ro-m.md "$W" "$DEMO" 'hold_until: {pr: demo/w#7, merged: true}'
mkt m1.md ro-m review "$DEMO" "pr: $WU" 'integrating: 2026-11-12T08:00+00:00'
python3 "$RR" hold --tasks m1 --hold merge --state start --tasks-dir "$T" > /dev/null 2>&1
LOG=- LFOLD="$W" mkchain wa "$DEMO$UN"$'\n'"$(rk 1)" a1~open~"\`repo:$W//f.py\`"
capf 3
mkdir -p "$S/ghstub"; printf '#!/bin/sh\necho called >> "%s"\nexit 1\n' "$S/gh-called" > "$S/ghstub/gh"; chmod +x "$S/ghstub/gh"
# hsince: the merge hold's since in needs-you's list
hsince() { HOME="$EH" python3 "$CHECK" needs-you --tasks-dir "$T" --now 2026-11-12T09:00:00Z --gh-bin "$S/no-gh" 2> /dev/null \
  | python3 -c 'import json, sys; print([i["since"] for i in json.load(sys.stdin)["items"] if i["act"] == "go ahead or decline the merge"][0])'; }
PATH="$S/ghstub:$PATH" wl
ok "$rc|$(wj '[(w["slug"], w["held_by"], w["held_on"]) for w in d["waiting"]]')|$([ -e "$S/gh-called" ] && echo gh-run || echo no-gh)" \
  "0|[('wa', 'ro-m', 'system')]|no-gh" "WL18: a parallel holder's merge hold: the system's, and gh never runs"
ok "$(wj 'd["waiting"][0]["held_since"]')" "$(hsince)" "WL18: … since the merge hold's since in needs-you"
K18=$(python3 -c 'import hashlib, sys; print(hashlib.sha256(f"{sys.argv[1]}\n{sys.argv[2]}".encode()).hexdigest()[:12])' \
  hold "merge hold: awaiting your go-ahead ($WU)")
printf '\n## Stops pass\n\n- %s his (hold %s): go ahead\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$K18" >> "$T/m1.md"
PATH="$S/ghstub:$PATH" wl
ok "$(wj '[(w["slug"], w["held_on"]) for w in d["waiting"]]')|$(wj 'd["waiting"][0]["held_since"]')" "[('wa', 'him')]|$(hsince)" \
  "WL18: a his mark on the merge hold holds the row on him"

# ── J1-J10: this project's running rollout is joined in place (ADR 0078 d6) ────────────────────────────
# jn [args...] -> $out, $err, $rc — reconcile-rollout.py join at a fixed --now, whose date is the rows' `joined <date>`
jn() { HOME="$EH" python3 "$RR" join --tasks-dir "$T" --now 2026-10-01T12:00+00:00 "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
qrows() { sed -n '/^## Queue/,/^## /p' "$T/$1.md" | grep '^|' | tail -n +3; }   # qrows <rollout> — its ## Queue data rows
QB=$'## Queue\n\n| # | Task | Scope | Mode |\n|---|---|---|---|\n| 1 | [[t1\\|t1]] | single-file | — |'
scen j1
mkro ro-p.md "$R" "$DEMO"
mkt t1.md ro-p in_progress 'owner: execute-live'
mkt fix.md - open "$DEMO"
for flag in "" --regenerate; do
  chk --repo "$R" --project Demo $flag
  ok "$out|$rc" "join ro-p|0" "J1: this project's running rollout reads join (${flag:-no flag})"
  hasnt "$err" "this run would have taken" "J1: … and no would-take line (${flag:-no flag})"
done
has "$err" "WARN: --regenerate not applied: [[ro-p]]" "J1: --regenerate, not applied to a running rollout, says so"
chk --repo "$R" --project Demo
hasnt "$err" "--regenerate not applied" "J1: … never without the flag"
chk --repo "$R" --tasks fix
ok "$out|$rc" "join ro-p|0" "J1: the --tasks form (its tasks share Demo) gives the same verdict"
mkro ro-p.md "$R" "$DEMO" 'pause_requested: true'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse ro-p|3" "J1: a draining rollout (pause_requested) is refused, never joined"
has "$err" "is pausing (pause_requested): let it drain" "J1: … its remedy: let it drain, then --regenerate"
PV=3 mkro ro-p.md "$R" "$DEMO"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "refuse ro-p|3" "J1: a protocol-3 rollout that has run is refused (no longer migrated), never joined"
has "$err" "is at protocol_version 3, not the protocol_version 5 queue" "J1: … with the not-5 line"
hasnt "$err" "hard-pause" "J1: … and no hard-pause migration remedy"
mkro ro-p.md "$R" "$DEMO" 'incomplete: true'; mkt t1.md ro-p open
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-p|3" "J1: an incomplete never-started note is still refused without --regenerate"
mkro ro-p.md "$R" "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-p|0" "J1: a paused one with --regenerate is still superseded"

# J1b (p54-14): an Engine catch-up (`paused_for: catch-up`) is the engine's own pause, never his: joined in its drain and
# its move window, never superseded or refused as pausing; carry refuses it; an idle one keeps its Project root
# (parallel_hold reads it unpaused). J1's draining refusal is the control.
scen j1b
CUL=$'\n## Catch-up log\n\n- 2026-10-01T09:00+00:00 drain [[r]] (p9) at 0123456789ab from 0123456789ab: [[f]]\n'
BODY="$QB$CUL" mkro ro-p.md "$R" "$DEMO" 'pause_requested: true' 'paused_for: catch-up'
mkt t1.md ro-p in_progress 'owner: execute-live'
mkt fix.md - open "$DEMO"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "join ro-p|0" "J1b: a catch-up's drain reads join, never is pausing"
jn --rollout "$T/ro-p.md" --tasks fix
ok "$rc|$(fm fix.md rollout)" '0|rollout: "[[ro-p]]"' "J1b: … and join joins a task during the drain"
BODY="$QB$CUL" mkro ro-p.md "$R" "$DEMO" "$PAUSED" 'paused_for: catch-up'
mkt t1.md ro-p blocked 'owner: execute-live'
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "join ro-p|0" "J1b: its move window (paused: under paused_for: catch-up) reads join, never supersede"
carry --from "$T/ro-p.md" --dry-run
ok "$rc" 2 "J1b: carry --from a catching-up rollout is refused"
has "$err" "is catching up (an Engine catch-up): it resumes by itself; nothing carried" "J1b: … saying why"
python3 "$CHECK" hold --tasks-dir "$T" --rollout ro-p > "$S.out" 2> "$S.err"
ok "$(python3 -c 'import json, sys; d = json.load(open(sys.argv[1])); print(d["scope"], d["why"].split(":")[0])' "$S.out")" \
   "whole not halted on its set-asides" "J1b: an idle catch-up keeps its Project root, read unpaused (his pause would read paused)"

scen j2
render ro - "$(row 1 r1 —)
$(row 2 r2 —)
$(row 3 r3 —)"
fmset ro.md parallel_ceiling 2; step7end ro
mkt r1.md ro in_progress 'owner: lead' "$DEMO"; mkt r2.md ro open "$DEMO"; mkt r3.md ro open "$DEMO"
mkt fix.md - open "$DEMO"
jn --rollout "$T/ro.md" --tasks fix --files fix=src/f.py
ok "$rc|$(qrows ro | head -1)" "0|| 1 | [[fix\|fix]] | — | joined 2026-10-01 |" "J2: the joined row is the queue's first, Mode joined <date>"
ok "$(qrows ro | cut -d'|' -f2 | tr -d ' ' | tr '\n' ,)" "1,2,3,4," "J2: … and the # cells run 1..4"
ok "$(grep -c '^- fix: src/f.py$' "$T/ro.md")" 1 "J2: its ## File-sets line"
ok "$(fm fix.md rollout)" 'rollout: "[[ro]]"' "J2: the task is stamped to the rollout"
ok "$(printf '%s' "$out" | grep -E '^(join|fileset|lead|hold)')" "join fix row
fileset fix src/f.py
lead none" "J2: stdout: its row, its file-set, no lead lease here and no hold"
nx ro
ok "$rc|$(starts)" "0|['fix']" "J2: next starts the joined task in the one free slot; r2 and r3 wait"

scen j3
render ro - "$(row 1 r1 —)"
step7end ro
mkt r1.md ro in_progress 'owner: lead' "$DEMO"; mkt fix.md - open "$DEMO"
jn --rollout "$T/ro.md" --tasks fix --files fix=src/f.py
before=$(sums)
jn --rollout "$T/ro.md" --tasks fix --files fix=src/f.py
ok "$rc|$(sums)" "0|$before" "J3: a re-run writes nothing"
has "$out" "join fix already" "J3: … its row reads already"
has "$out" "[no-change]" "J3: … [no-change]"
fmset fix.md status in_progress; fmset fix.md owner lead; before=$(sums)
jn --rollout "$T/ro.md" --tasks FIX
ok "$rc|$(sums)" "0|$before" "J3: once its lead started it, a re-run (any case) is still no refusal and writes nothing"
has "$out" "join fix already" "J3: … and reads already"

scen j4
render ro - "$(row 1 r1 —)
$(row 2 r2 —)"
step7end ro
mkt r1.md ro open "$DEMO"; mkt r2.md ro open "$DEMO"; mkt fa.md - open "$DEMO"; mkt fb.md - open "$DEMO" 'solo: true'
jn --rollout "$T/ro.md" --tasks fa
jn --rollout "$T/ro.md" --tasks fb
ok "$(qrows ro)" "| 1 | [[fa\|fa]] | — | joined 2026-10-01 |
| 2 | [[fb\|fb]] | — | joined 2026-10-01, solo |
| 3 | [[r1\|r1]] | single-file | — |
| 4 | [[r2\|r2]] | single-file | — |" "J4: two joins keep their order above the original rows, # sequential; a Solo task's Mode says so"

scen j5
j5base() { rm -rf "$T"; mkdir -p "$T"; BODY="$QB" mkro ro.md "$R" "$DEMO" "$@"; mkt t1.md ro in_progress 'owner: lead' "$DEMO"; mkt fix.md - open "$DEMO"; }
j5() {  # j5 <label> <ERROR text> [jn args...] — refused (exit 2) with its ERROR line, nothing written
  local label="$1" want="$2" before; shift 2; before=$(sums)
  jn "$@"
  ok "$rc|$(sums)" "2|$before" "J5: $label: refused, nothing written"
  has "$err" "ERROR: join: $want" "J5: $label: … with its ERROR line"
}
j5base "$PAUSED"; j5 paused "--rollout ro is paused" --rollout "$T/ro.md" --tasks fix
j5base 'pause_requested: true'; j5 "pause_requested" "--rollout ro is pausing" --rollout "$T/ro.md" --tasks fix
j5base 'shape: serial'; j5 serial "--rollout ro is a serial rollout" --rollout "$T/ro.md" --tasks fix
ST=done j5base; j5 done "--rollout ro is done" --rollout "$T/ro.md" --tasks fix
j5base 'superseded_by: "[[ro2]]"'; j5 superseded "--rollout ro is superseded by [[ro2]]" --rollout "$T/ro.md" --tasks fix
j5base 'incomplete: true'; mkt t1.md ro open "$DEMO"; j5 incomplete "--rollout ro is incomplete (" --rollout "$T/ro.md" --tasks fix
PV=3 j5base; j5 "protocol 3" "--rollout ro is at protocol_version 3" --rollout "$T/ro.md" --tasks fix
j5base; mkt t1.md ro done "$DEMO"; j5 complete "--rollout ro is complete" --rollout "$T/ro.md" --tasks fix
j5base; mkro ro.md "$R" "$DEMO"; j5 "no queue" "--rollout ro: its ## Queue holds neither a table nor a list item" --rollout "$T/ro.md" --tasks fix
j5base; mkt fix.md - in_progress "$DEMO"; j5 "a task not open" "task fix is in_progress" --rollout "$T/ro.md" --tasks fix
j5base; mkro ro2.md "$R" "$DEMO"; mkt fix.md ro2 open "$DEMO"; j5 "a task on another live rollout" "task fix is on another live rollout, [[ro2]]" --rollout "$T/ro.md" --tasks fix
j5base; mkt fix.md - open "$OTHER"; j5 "a task sharing no project" "task fix: its projects: share none of [[ro]]'s" --rollout "$T/ro.md" --tasks fix
j5base; j5 "a missing task" "task nosuch: no note directly in" --rollout "$T/ro.md" --tasks fix,nosuch
j5base; BODY="$QB" mkro Archive/ro.md "$R" "$DEMO"; j5 "an archived rollout" "--rollout $T/Archive/ro.md is not directly in the tasks dir" --rollout "$T/Archive/ro.md" --tasks fix
j5base; j5 "a --files slug not in --tasks" "usage: --files other: not one of --tasks" --rollout "$T/ro.md" --tasks fix --files other=a.py

scen j6
render ro - "$(row 1 r1 —)
$(row 2 r2 —)"
step7end ro
mkt r1.md ro in_progress 'owner: lead' "$DEMO"; mkt r2.md ro open "$DEMO" 'priority: high'; mkt fix.md - open "$DEMO"
jn --rollout "$T/ro.md" --tasks fix
ok "$rc" 0 "J6: a join beside a higher-priority queued task still joins"
has "$err" "WARN: join: [[r2]] (high) outrank the joined [[fix]] (normal)" "J6: … with the priority WARN"

scen j7
render ro - "$(row 1 r1 —)
$(row 2 r2 —)"
step7end ro
awk '{print} /^## Notes$/ && !d {print ""; print "- retry first: [[r2]]"; d=1}' "$T/ro.md" > "$S.tmp" && mv "$S.tmp" "$T/ro.md"
mkt r1.md ro in_progress 'owner: lead' "$DEMO"; mkt r2.md ro open "$DEMO"; mkt fix.md - open "$DEMO"
jn --rollout "$T/ro.md" --tasks fix
has "$err" "WARN: join: [[r2]] is ranked above the joined tasks" "J7: a list line above the table ranking a queued task: the rank WARN"
fmset r2.md status in_progress
jn --rollout "$T/ro.md" --tasks fix
hasnt "$err" "is ranked above" "J7 control: the same line naming a running task: no WARN"

scen j8
render ro - "$(row 1 r1 —)"
step7end ro
mkt r1.md ro in_progress 'owner: lead' "$DEMO"; mkt fix.md - open "$DEMO"
before=$(sums)
jn --rollout "$T/ro.md" --tasks fix --files fix=src/f.py --dry-run
ok "$rc|$(sums)" "0|$before" "J8: --dry-run writes nothing"
has "$out" "join fix row" "J8: … reports the row it would write"
has "$out" "(dry-run)" "J8: … and ends (dry-run)"

scen j9
EV0=$THREAD_EVENTS_DIR; export THREAD_EVENTS_DIR="$S/events"
BODY="$QB"$'\n\n'"$RS_STANDS" mkro p.md "$R" "$DEMO"
mkt pt1.md p in_progress 'owner: lead' "$DEMO"; mkt fix.md - open "$DEMO"
jn --rollout "$T/p.md" --tasks fix
ok "$rc|$(qrows p | head -1)" "0|| 1 | [[fix\|fix]] | — | joined 2026-10-01 |" "J9: a standing room stop never refuses: the row is written"
has "$out" "lead none" "J9: … no lead lease here"
has "$out" "hold room-stop: a room stop stands on [[p]]: nothing starts until the Stage resumes its lead" "J9: … its hold line"
BODY="$QB" mkro p.md "$R" "$DEMO"; mkt fix2.md - open "$DEMO"
halt_rec "nothing can start: 1 set aside"
jn --rollout "$T/p.md" --tasks fix2
ok "$rc" 0 "J9: an open halt never refuses"
has "$out" "hold halt: its lead halted (nothing can start: 1 set aside) and has not re-entered: /thread:execute [[p]]" "J9: … its hold line names the halt and the resume"
export THREAD_EVENTS_DIR="$EV0"

scen j10
render ro - "$(row 1 r1 —)
$(row 2 r2 —)"
python3 - "$RR" "$T/ro.md" > "$S.out" 2>&1 <<'PY'
import importlib.util, sys
from pathlib import Path
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); rr = importlib.util.module_from_spec(spec); spec.loader.exec_module(rr)
p = Path(sys.argv[2])
a, b = rr.Note(p), rr.Note(p)
a.apply(rr._join_edit, [("fix-a", "fix-a", "—", False)], [("fix-a", ["src/a.py"])], "2026-10-01")
b.apply(rr._join_edit, [("fix-b", "fix-b", "—", False)], [("fix-b", ["src/b.py"])], "2026-10-01")
a.save(); b.save()
c = rr.Note(p)
c.apply(rr._join_edit, [("fix-a", "fix-a", "—", False)], [("fix-a", ["src/a.py"])], "2026-10-01")
print("dirty" if c.dirty else "clean"); c.save()
PY
ok "$?|$(cat "$S.out")" "0|clean" "J10: two joins saved over one read replay cleanly, and a third of the same task changes nothing"
ok "$(qrows ro)" "| 1 | [[fix-a\|fix-a]] | — | joined 2026-10-01 |
| 2 | [[fix-b\|fix-b]] | — | joined 2026-10-01 |
| 3 | [[r1\|r1]] | single-file | — |
| 4 | [[r2\|r2]] | single-file | — |" "J10: … each row once, in save order, above the originals, # shifted once"
ok "$(grep -c '^- fix-a: src/a.py$' "$T/ro.md")|$(grep -c '^- fix-b: src/b.py$' "$T/ro.md")" "1|1" "J10: … one File-sets line each"

# ── J11-J15: a never-started note a lead holds is joined, never superseded or refused (p74-4, ADR 0078 Decided 16)
# Held: a Run record `lead-entry` line, or a valued `started_unattended:`; never `start: unattended` alone, an approved
# queue, a paused note or an incomplete one. Each case runs in its own scenario with its own Run record dir, so no
# lead-entry line outlives its case.
EV0=$THREAD_EVENTS_DIR
hscen() { scen "$1"; export THREAD_EVENTS_DIR="$S/events"; mkdir -p "$S/events"; }
# hlead <rollout> <ts> — a lead-entry line in its Run record (pickups.test.sh's lead() form)
hlead() { printf '{"v":1,"ts":"%s","host":"h","rollout":"%s","task":null,"kind":"lead-entry","by":"stage"}\n' "$2" "$1" >> "$THREAD_EVENTS_DIR/$1.jsonl"; }
hscen j11
mkro ro-h.md "$R" "$DEMO"; mkt t1.md ro-h open
hlead ro-h 2026-12-15T23:27:00.000Z
before=$(sums)
chk --repo "$R" --project Demo
ok "$out|$rc" "join ro-h|0" "J11: a never-started note whose lead has entered reads join, never refuse"
has "$err" "WARN: [[ro-h]] (Demo) has not started, but a lead holds it (a lead entered 2026-12-15T23:27:00.000Z): this run joins its queue" "J11: … and says a lead holds it"
hasnt "$err" "this run would have taken" "J11: … a join: no would-take line"
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc|$(sums)" "join ro-h|0|$before" "J11: with --regenerate it still joins, never supersedes, writing nothing"
has "$err" "WARN: --regenerate not applied: [[ro-h]] has not started, but a lead holds it (a lead entered" "J11: … and says --regenerate was not applied"
hscen j12
mkro ro-h.md "$R" "$DEMO" 'started_unattended: 2026-12-15T09:00+10:30'; mkt t1.md ro-h open
chk --repo "$R" --project Demo
ok "$out|$rc" "join ro-h|0" "J12: a valued started_unattended: (the Stage started its lead), no record line, reads join"
has "$err" "a lead holds it (started_unattended: 2026-12-15T09:00+10:30)" "J12: … naming the stamp"
hscen j13
for fm in "" 'start: unattended'; do
  if [ -n "$fm" ]; then mkro ro-h.md "$R" "$DEMO" "$fm"; else mkro ro-h.md "$R" "$DEMO"; fi; mkt t1.md ro-h open
  chk --repo "$R" --project Demo
  ok "$out|$rc" "refuse ro-h|3" "J13: a never-started note nobody holds is still refused (${fm:-no stamp})"
  has "$err" "re-run with --regenerate" "J13: … naming --regenerate (${fm:-no stamp})"
  chk --repo "$R" --project Demo --regenerate
  ok "$out|$rc" "supersede ro-h|0" "J13: … and superseded with --regenerate (${fm:-no stamp})"
done
hscen j13b
mkro ro-h.md "$R" "$DEMO" "$AQ_HOLD" "$AQ_ON"; mkt t1.md ro-h open
hlead ro-h 2026-12-15T23:27:00.000Z
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-h|0" "J13b: an approved queue is never held: its own lead's regenerate supersedes it"
hscen j14
mkro ro-h.md "$R" "$DEMO" "$PAUSED"; mkt t1.md ro-h open
hlead ro-h 2026-12-15T23:27:00.000Z
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-h|0" "J14: a paused note whose lead entered is superseded with --regenerate"
hscen j15
mkro ro-h.md "$R" "$DEMO" 'incomplete: true'; mkt t1.md ro-h open
hlead ro-h 2026-12-15T23:27:00.000Z
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "supersede ro-h|0" "J15: an incomplete note is never read as held: superseded with --regenerate"
has "$err" "ro-h is incomplete" "J15: … with its incomplete WARN"
mkro ro-h.md "$R" "$DEMO"   # complete now; the record keeps its lead-entry line
chk --repo "$R" --project Demo --after-none
ok "$out|$rc" "join ro-h|0" "J15: the second read joins a held note as before"
has "$err" "was written since § 0 read none" "J15: … with its own WARN"
hasnt "$err" "but a lead holds it" "J15: … never the held one"
hscen j15b
mkro ro-h.md "$R" "$DEMO"; mkt t1.md ro-h open
mkdir -p "$S/events/ro-h.jsonl"   # an unreadable record
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-h|3" "J15b: an unreadable Run record reads as no hold: refused as before"
export THREAD_EVENTS_DIR="$EV0"

# ── N1-N7: check --after-none (p65-3): schedule step 6's second read, once § 0 read none ─────────────────────────────
# § 0's rule holds only at the moment it reads: another run may write a note of this project before step 6 writes this
# run's. The second read joins it (running or never started), never supersedes, files or finishes; a note still
# incomplete, or an interrupted pair, stops the run with a re-run remedy.
scen n1
mkt fix.md - open "$DEMO"
chk --repo "$R" --project Demo
ok "$out|$rc" "none|0" "N1: § 0's read finds nothing unfinished"
render ro-q - "$(row 1 q1 —)"; step7end ro-q; mkt q1.md ro-q open "$DEMO"   # a peer's schedule writes its note meanwhile
before=$(sums)
chk --repo "$R" --project Demo --after-none
ok "$out|$rc|$(sums)" "join ro-q|0|$before" "N1: the second read joins a never-started note of this project written since, writing nothing"
has "$err" "WARN: [[ro-q]] (Demo; never started) was written since § 0 read none: this run joins it and writes no note of its own (schedule step 6, p65-3)" "N1: … and says so"
hasnt "$err" "this run would have taken" "N1: … a join: no would-take line"
chk --repo "$R" --project Demo
ok "$out|$rc" "refuse ro-q|3" "N1 control: without the flag (§ 0's read) the same never-started note refuses"
chk --repo "$R" --project Demo --regenerate --after-none
ok "$out|$rc" "join ro-q|0" "N1: with --regenerate the second read still joins, never supersedes"
has "$err" "WARN: --regenerate not applied: [[ro-q]] was written since § 0 read none, so this run joins it, never supersedes it (p65-3)" "N1: … and says --regenerate was not applied"
jn --rollout "$T/ro-q.md" --tasks fix
ok "$rc|$(fm fix.md rollout)|$(qrows ro-q | head -1)" '0|rollout: "[[ro-q]]"|| 1 | [[fix\|fix]] | — | joined 2026-10-01 |' "N1: step 7's join takes the run's task first in that queue"

scen n2
mkt fix.md - open "$DEMO"
mkrepo "$S/other" https://github.com/demo/other.git
mkro ro-x.md "$S/other" "$DEMO" "$PAUSED"
chk --repo "$R" --project Demo --after-none
ok "$out|$rc" "none|0" "N2: with only open tasks and another origin's rollout, the second read reads none: the run writes its note"

scen n3
mkt fix.md - open "$DEMO"
render ro-q - "$(row 1 q1 —)"; step7end ro-q; mkt q1.md ro-q in_progress 'owner: execute-live' "$DEMO"
chk --repo "$R" --project Demo --after-none
ok "$out|$rc" "join ro-q|0" "N3: a running note of this project written since § 0 read none is joined"
has "$err" "was written since § 0 read none: this run joins it and writes no note of its own" "N3: … with the WARN"

scen n4
mkt fix.md - open "$DEMO"
render ro-q - "$(row 1 q1 —)"; mkt q1.md ro-q open "$DEMO"   # a peer mid steps 6-7: still incomplete: true
for flag in "" --regenerate; do
  chk --repo "$R" --project Demo $flag --after-none
  ok "$out|$rc" "refuse ro-q|3" "N4: an incomplete note written since § 0 read none stops the run (${flag:-no flag})"
  has "$err" "another /thread:schedule may still be writing it, so this run writes no second note beside it" "N4: … another run may still be writing it (${flag:-no flag})"
  has "$err" "this run would have taken: [[fix]]" "N4: … and names what it would have taken (${flag:-no flag})"
  hasnt "$err" "--regenerate to supersede" "N4: … never a supersede remedy (${flag:-no flag})"
  hasnt "$err" "finish it with" "N4: … nor a finish (${flag:-no flag})"
done
render ro-r - "$(row 1 r1 —)"; step7end ro-r; mkt r1.md ro-r open "$DEMO"
chk --repo "$R" --project Demo --after-none
ok "$out|$rc" "refuse ro-q,ro-r|3" "N4: two notes written since: rule 5 refuses both"
has "$err" "at most one unfinished rollout per repo and project" "N4: … with rule 5's header"
has "$err" "[[ro-q]] (Demo; never started) was written since § 0 read none and is incomplete" "N4: … and the after-none line for the incomplete one"
hasnt "$err" "--regenerate to supersede" "N4: … never a supersede remedy"

scen n4b
mkro $P.md "$R" "$DEMO" "$PAUSED"; mkt t1.md $P open
render $N $P "$(row 1 t1 —)"   # a peer's supersede in flight: N incomplete, naming P
chk --repo "$R" --project Demo --regenerate
ok "$out|$rc" "interrupted $P $N|0" "N4b control: § 0's read with --regenerate finishes the pair as interrupted"
for flag in --regenerate ""; do
  chk --repo "$R" --project Demo $flag --after-none
  ok "$out|$rc" "refuse $P,$N|3" "N4b: a pair written since § 0 read none stops the run, never interrupted (${flag:-no flag})"
  has "$err" "to supersede [[$P]] and is incomplete" "N4b: … N was written to supersede P (${flag:-no flag})"
  has "$err" "may still be writing it" "N4b: … and another run may still be writing it (${flag:-no flag})"
  hasnt "$err" "--regenerate to supersede" "N4b: … never a supersede remedy (${flag:-no flag})"
  hasnt "$err" "finish it with" "N4b: … nor a finish (${flag:-no flag})"
done

scen n5
mkt fix.md - open "$DEMO"
mkro ro-q.md "$R" "$DEMO" "$PAUSED"; mkt q1.md ro-q in_progress 'owner: execute-old'
for flag in "" --regenerate; do
  chk --repo "$R" --project Demo $flag --after-none
  ok "$out|$rc" "refuse ro-q|3" "N5: a paused note is refused by the second read, never superseded (${flag:-no flag})"
done
BODY="$QB$CUL" mkro ro-q.md "$R" "$DEMO" "$PAUSED" 'paused_for: catch-up'
chk --repo "$R" --project Demo --after-none
ok "$out|$rc" "join ro-q|0" "N5: an Engine catch-up (the engine's own pause) is joined"

scen n6
PV=4 mkro ro-q.md "$R" "$DEMO"; mkt q1.md ro-q in_progress 'owner: execute-live'
chk --repo "$R" --project Demo --after-none --regenerate
ok "$out|$rc" "refuse ro-q|3" "N6: a note not at protocol 5 is refused ahead of the second read's join"
has "$err" "is at protocol_version 4, not the protocol_version 5 queue" "N6: … with old_protocol's line"
hasnt "$err" "was written since" "N6: … and no join WARN"

scen n7
ST=done mkro $N.md "$R" "$DEMO" "supersedes: \"[[$P]]\""
ST=done mkro $P.md "$R" "$DEMO" "superseded_by: \"[[$N]]\""
chk --repo "$R" --project Demo
ok "$out|$rc" "file $P $P.md|0" "N7 control: § 0's read files a misfiled superseded note"
chk --repo "$R" --project Demo --after-none
ok "$out|$rc" "none|0" "N7: the second read files nothing"
has "$err" "WARN: $P: superseded but filed at $P.md: the next § 0 files it (--after-none files nothing, p65-3)" "N7: … and leaves it to the next § 0"
python3 "$CHECK" check --tasks-dir "$T" --shape serial --surface "repo:$R" --project Demo --after-none > "$S.out" 2> "$S.err"
ok "$?|$(cat "$S.out")|$(grep -c '^unfinished-rollout:' "$S.err")|$(wc -l < "$S.err" | tr -d ' ')" "2||1|1" "N7: --after-none with --shape serial exits 2, no stdout, one stderr line"
python3 "$CHECK" check --tasks-dir "$T" --repo "$R" --project Demo --resume x --after-none > "$S.out" 2> "$S.err"
ok "$?|$(cat "$S.out")|$(grep -c '^unfinished-rollout:' "$S.err")|$(wc -l < "$S.err" | tr -d ' ')" "2||1|1" "N7: --after-none with --resume exits 2, no stdout, one stderr line"

# ── NY1-NY11 (p48-1): `needs-you`, every open needs-you item across every rollout as one list ─────────────────────────
# ny [args...] -> $out, $err, $rc; nyj <python expr over d> — a read of the last ny's JSON
ny() { HOME="$EH" python3 "$CHECK" needs-you --tasks-dir "$T" --now 2026-11-12T09:00:00Z --gh-bin "$S/bin/gh" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
nyj() { printf '%s' "$out" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1]))' "$1"; }
# rows: one `kind|source|rollout|task|text|act` line per item
rows() { nyj '"\n".join("|".join(str(i[k]) for k in ("kind","source","rollout","task","text","act")) for i in d["items"])'; }
# osw: one `task|owner|since|why` line per item (p71-3)
osw() { nyj '"\n".join("|".join(str(i[k]) for k in ("task","owner","since","why")) for i in d["items"])'; }
# gatepend <path under $T> <rollout> <gate>... — a gate-pending task with those gates awaiting sign-off
gatepend() {
  local f="$1" ro="$2"; shift 2
  mkt "$f" "$ro" gate-pending "$DEMO"
  { printf '\n## Gated inputs (awaiting sign-off)\n\n'; for g in "$@"; do printf -- '- %s\n' "$g"; done; } >> "$T/$f"
}
# blocked <path under $T> <rollout> <first line> [frontmatter lines...] — a task set aside at its run with that diagnosis
blocked() {
  local f="$1" ro="$2" why="$3"; shift 3
  mkt "$f" "$ro" blocked "$DEMO" "$@"
  printf '\n## Blocker diagnosis\n\n%s\nmore detail\n' "$why" >> "$T/$f"
}

scen ny1
ny
ok "$out|$rc" '{"count": 0, "his": 0, "clearing": 0, "items": [], "warns": []}|0' "NY1: an empty vault lists nothing"

# NY2: every gate kind, verbatim; a spend gate the standing approval is off for is listed with its ASK why.
scen ny2
mkro ro-a.md "$R" "$DEMO"
gatepend g1.md ro-a 'spend: image calls — cap 5 USD' 'irreversible: delete the release branch' 'credential: STRIPE_KEY for the live account' 'publish: the post'
ny
ok "$(rows)" "spend|gate|ro-a|g1|spend: image calls — cap 5 USD|sign off gated input
irreversible|gate|ro-a|g1|irreversible: delete the release branch|sign off gated input
credential|gate|ro-a|g1|credential: STRIPE_KEY for the live account|sign off gated input
irreversible|gate|ro-a|g1|publish: the post|sign off gated input" "NY2: each gate verbatim, with its kind (an unknown kind reads irreversible, fail closed)"
ok "$(nyj 'd["count"], d["items"][0]["project"], d["items"][0]["detail"][:24], d["items"][1]["detail"]')" \
  "(4, 'Demo', 'standing approval off (b', None)" "NY2: … with its project, and the spend gate's ASK why as its detail"

# NY3: a spend gate the standing approval covers never appears; one past its limit, or past the month line, still does.
scen ny3
mkro ro-a.md "$R" "$DEMO" 'spend_approval_usd: 10'
gatepend g1.md ro-a 'spend: image calls — cap 5 USD' 'spend: render farm — cap 50 USD'
gatepend g2.md ro-a 'spend: more image calls — cap 6 USD'
ny
ok "$(rows)" "spend|gate|ro-a|g1|spend: render farm — cap 50 USD|sign off gated input
spend|gate|ro-a|g2|spend: more image calls — cap 6 USD|sign off gated input" \
  "NY3: a covered spend gate signs itself and never appears; one over the limit, and one past the month line (5 + 6 > 10), are listed"
has "$(nyj 'd["items"][0]["detail"]')" "over the standing approval's US\$10" "NY3: … the over-limit gate says why"
has "$(nyj 'd["items"][1]["detail"]')" "past the US\$10 month line" "NY3: … the gate past the month line says why"
# The list's reading is a copy of approve-gates --standing's: on the same notes, its dry run signs exactly the gate the
# list leaves off and asks exactly the two it lists.
HOME="$EH" python3 "$RR" approve-gates --standing --dry-run --tasks g1,g2 --rollout "$T/ro-a.md" --tasks-dir "$T" \
  --now 2026-11-12T09:00:00Z > "$S.ag" 2>&1
ok "$(grep -c '^g1: gate approved under the standing approval: spend: image calls — cap 5 USD ' "$S.ag")|$(grep -c \
  '^ASK: ' "$S.ag")|$(grep -c '^ASK: g1: spend: render farm — cap 50 USD: ' "$S.ag")|$(grep -c \
  '^ASK: g2: spend: more image calls — cap 6 USD: ' "$S.ag")" "1|2|1|1" \
  "NY3: … approve-gates --standing's dry run signs the one gate left off and asks exactly the two listed"
ok "$(fm g1.md status)|$(grep -c 'Needs-you log' "$T/ro-a.md")" "status: gate-pending|0" "NY3: … (the dry run wrote nothing)"

# NY4: a gate signed (the task leaves gate-pending) drops out.
fmset g2.md status open
fmset g1.md status open
ny
ok "$out" '{"count": 0, "his": 0, "clearing": 0, "items": [], "warns": []}' "NY4: once its gates are signed, nothing is listed"
# … but a gate-pending task whose section lists no gate (blank lines only, or no section) is one item, fail closed:
# approve-gates refuses it, so only he moves it on.
gatepend g3.md ro-a
printf '\n\n' >> "$T/g3.md"
mkt g4.md ro-a gate-pending "$DEMO"
ny
ok "$(rows)" "irreversible|gate|ro-a|g3|gate-pending, but its ## Gated inputs (awaiting sign-off) lists no gate|sign off gated input
irreversible|gate|ro-a|g4|gate-pending, but its ## Gated inputs (awaiting sign-off) lists no gate|sign off gated input" \
  "NY4: a gate-pending task with no gate listed is one irreversible item, fail closed"
HOME="$EH" python3 "$RR" approve-gates --tasks g3 --rollout "$T/ro-a.md" --tasks-dir "$T" --dry-run > "$S.ag" 2>&1
has "$(cat "$S.ag")" "g3: no gates under '## Gated inputs (awaiting sign-off)' — nothing to sign off" \
  "NY4: … (approve-gates refuses it: nothing to sign off)"

# NY5: a parallel set-aside only a person moves on (its Human fix), never one the lead re-enters itself; handed back, gone.
scen ny5
mkro ro-a.md "$R" "$DEMO"
# b1's malformed Overtime counter fails closed (ADR 0070 d4): his, whatever its budget (a spent budget alone is the lead's
# Overtime or take-out, p39-14)
blocked b1.md ro-a 'the migration needs a decision on the schema' 'overtime_used: x'
blocked b2.md ro-a 'transient infrastructure failure — the agent died'
printf '\n## Needs you\n\nWhich schema should the migration keep?\n' >> "$T/b2.md"
ny
ok "$(rows)" "hands-on|set-aside|ro-a|b1|the migration needs a decision on the schema|raise max_iterations, hand back or defer
hands-on|set-aside|ro-a|b2|transient infrastructure failure — the agent died|answer the question" \
  "NY5: each set-aside only he moves on, its reason and its Human fix's act"
ok "$(nyj 'd["items"][1]["detail"]')" "Which schema should the migration keep?" "NY5: … a ## Needs you question is its detail"
fmset b1.md status open
fmset b1.md overtime_used -
fmset b2.md status open
ny
ok "$out" '{"count": 0, "his": 0, "clearing": 0, "items": [], "warns": []}' "NY5: handed back, they drop out"
# a block the lead retries itself (a retry left, a feedback fingerprint) is no item
python3 "$RR" reconcile --result - --tasks-dir "$T" --now 2026-11-12T08:00:00Z > /dev/null 2>&1 <<'JSON'
{"rolloutSlug": "ro-a", "tasks": [{"slug": "b1", "scope": "single-file", "status": "blocked", "prUrl": "", "blockerDiagnosis": "the verifier was red on test_x"}]}
JSON
ok "$(fm b1.md status)" "status: blocked" "NY5: … (b1 is set aside again, at its run)"
ny
ok "$out" '{"count": 0, "his": 0, "clearing": 0, "items": [], "warns": []}' "NY5: a block the lead's own automatic retry re-enters is no item"

# NY6: a serial chain's set-aside is always his (no Leg retries one); a Leg preflight's set-aside is a sign-in. Each
# diagnosis is the first line leg.py set-aside writes (pinned below, with legs.md § Preflight's reason).
scen ny6
mkro ro-s.md - "$DEMO" 'shape: serial'
blocked s1.md ro-s 'Set aside by Leg 2 of [[ro-s]]: preflight: mcp__claude_ai_Webflow did not answer'
blocked s2.md ro-s 'Set aside by Leg 2 of [[ro-s]]: the copy needs his voice'
printf '\n## Needs you\n\nWhich tone should the copy take?\n' >> "$T/s2.md"
ny
ok "$(rows)" "sign-in|set-aside|ro-s|s1|Set aside by Leg 2 of [[ro-s]]: preflight: mcp__claude_ai_Webflow did not answer|hand back or defer
hands-on|set-aside|ro-s|s2|Set aside by Leg 2 of [[ro-s]]: the copy needs his voice|hand back or defer" \
  "NY6: a chain's set-asides, a preflight's as a sign-in"
ok "$(nyj 'd["items"][0]["detail"], d["items"][1]["detail"]')" "(None, 'Which tone should the copy take?')" \
  "NY6: … a ## Needs you question is its detail"
ok "$(grep -cF 'diag = f"Set aside by Leg {n} of [[{ctx.slug}]]: {reason.strip()}"' "$LEGPY")|$(grep -cF -- \
  '--reason "preflight: <namespace> did not answer"' "$root/skills/execute/legs.md")" "1|1" \
  "NY6: … leg.py set-aside writes that first line, and legs.md § Preflight that reason"

# NY7: a hold_until that waits on him (unreadable, or its PR closed unmerged); one that waits on the merge is no item.
scen ny7
mkdir -p "$S/bin" "$S/gh"
cat > "$S/bin/gh" <<'EOF'
#!/usr/bin/env bash
f="$GHDIR/pr-$(printf '%s' "$3" | tr -c 'A-Za-z0-9' '_').json"; [ -f "$f" ] && { cat "$f"; exit 0; }; echo "no PR $3" >&2; exit 1
EOF
chmod +x "$S/bin/gh"
export GHDIR="$S/gh"
U7=https://github.com/demo/repo/pull
printf '{"state":"CLOSED","mergedAt":null,"url":"%s/7"}\n' "$U7" > "$S/gh/pr-$(printf '%s' "$U7/7" | tr -c 'A-Za-z0-9' '_').json"
printf '{"state":"OPEN","mergedAt":null,"url":"%s/8"}\n' "$U7" > "$S/gh/pr-$(printf '%s' "$U7/8" | tr -c 'A-Za-z0-9' '_').json"
mkro ro-h.md "$R" "$DEMO" 'hold_until: {pr: nonsense}'
mkt h1.md ro-h open "$DEMO" 'hold_until: {pr: demo/repo#7, merged: true}'
mkt h2.md ro-h open "$DEMO" 'hold_until: {pr: demo/repo#8, merged: true}'
ny
ok "$(rows)" "hands-on|hold|ro-h|None|hold until: hold_until unreadable (pr is not owner/repo#N, a PR URL or a PR number)|remove or fix hold_until on [[ro-h]]
hands-on|hold|ro-h|h1|hold until demo/repo#7 merges (CLOSED)|remove or fix hold_until on [[h1]]" \
  "NY7: an unreadable rollout hold and a task's closed-PR hold are listed; an open PR's hold waits on the merge"
ok "$(nyj 'd["items"][1]["detail"]')" "$U7/7" "NY7: … the closed PR's URL is its detail"
ok "$(osw)" "None|system|None|The Demo rollout is held until a pull request merges, and that hold cannot clear by itself.
h1|system|None|H1 is held until a pull request merges, and that hold cannot clear by itself." \
  "NY7: … each the system's, with no stamp, its why naming the rollout or the task (p71-3)"

# NY8: an open merge hold in the Run record (a --gated merge) is his to release; once it ends, gone.
scen ny8
mkro ro-m.md "$R" "$DEMO"
mkt m1.md ro-m review "$DEMO" "pr: $U7/9" 'integrating: 2026-11-12T08:00+00:00'
python3 "$RR" hold --tasks m1 --hold merge --state start --tasks-dir "$T" > /dev/null 2>&1
ny
ok "$(rows)" "hands-on|hold|ro-m|m1|merge hold: awaiting your go-ahead ($U7/9)|go ahead or decline the merge" "NY8: an open merge hold is listed"
python3 "$RR" hold --tasks m1 --hold merge --state end --tasks-dir "$T" > /dev/null 2>&1
ny
ok "$out" '{"count": 0, "his": 0, "clearing": 0, "items": [], "warns": []}' "NY8: … and drops out once it ends"

# NY9: a row schedule left out for a sign-in (its ## Left out at schedule line) is listed until a live rollout takes it.
scen ny9
mkt l1.md - open "$DEMO"
printf '\n## Left out at schedule\n\n- 2026-11-10 l1: needs mcp__claude_ai_Webflow, which did not read signed in: sign in to claude.ai Webflow, then /thread:orient --steer\n' >> "$T/l1.md"
mkt l2.md - open "$DEMO"
ny
ok "$(rows)" "sign-in|left-out|None|l1|2026-11-10 l1: needs mcp__claude_ai_Webflow, which did not read signed in: sign in to claude.ai Webflow, then /thread:orient --steer|sign in, then /thread:orient --steer" \
  "NY9: the left-out row is listed with its line; a plain open task is not"
ok "$(osw)" "l1|his|2026-11-10|L1 was left out of its chain and waits for you to sign in." \
  "NY9: … a sign-in is his, since its entry's date (p71-3)"
mkro ro-l.md - "$DEMO" 'shape: serial'
fmset l1.md rollout '"[[ro-l]]"'
ny
ok "$out" '{"count": 0, "his": 0, "clearing": 0, "items": [], "warns": []}' "NY9: … once a live rollout takes it, it drops out"
# … and its one producer writes what it reads: schedule § Serial path names LEFT_OUT_SECTION, with the line's form, in
# S3.7 and S4's re-run, and S6 removes it, so a rename on either side fails here.
LO=$(sed -n 's/^LEFT_OUT_SECTION = "\([^"]*\)".*/\1/p' "$CHECK")
skpara() { awk -v a="$1" -v b="$2" 'index($0, a) == 1 {on = 1} index($0, b) == 1 {on = 0} on' \
  "$root/skills/schedule/SKILL.md" | tr '\n' ' '; }   # skpara <from> <to>: a schedule step, its lines joined
has "$(skpara '**S3.7. ' '**S4. ')" "gets one line under its task note's \`$LO\` (the section made at the note's end when absent): \`- <YYYY-MM-DD> <its leftOut line>\`" \
  "NY9: … schedule S3.7 writes LEFT_OUT_SECTION ($LO), one \`- <YYYY-MM-DD> <its leftOut line>\` line per row left out"
has "$(skpara '**S4. ' '**S5. ')" "writes the \`$LO\` line (S3.7) of each row its \`leftOut\` names" \
  "NY9: … and a later S4 re-run writes it for each row it leaves out"
has "$(skpara '**S6. ' '**S7. ')" "its \`$LO\` section, when S2.5, S3.7 or S4 wrote one, on this run or an earlier one, is removed" \
  "NY9: … and S6 removes it from each member it stamps"
# NY9 (p56-3): a row left out for an unsigned gate is listed by the first state that holds: its own hold (the approve
# act, the line built from the gates still unsigned), a dependant's row's hold, then a signed gate line's steer act.
GI="$root/skills/_shared/scripts/gated_inputs.py"
SC="$root/skills/_shared/scripts/serial-chains.py"
NG='irreversible: publish the page live'
NK='credential: the Stripe live keys'
nfr() { printf '; /thread:schedule --tasks %s asks you to approve it, and chains it once approved' "$1"; }
# lo <file> <section> <lines> — append a section to a task note
lo() { printf '\n%s\n\n%s\n' "$2" "$3" >> "$T/$1"; }
scen ny9g
mkt u1.md - open "$DEMO"; lo u1.md '## Left out at schedule' "- 2026-11-20 u1: unsigned gate: $NG$(nfr u1)"
mkt u2.md - open "$DEMO"; lo u2.md '## Left out at schedule' "- 2026-11-20 u2: unsigned gate: $NG$(nfr u2)"
lo u2.md '## Gated inputs (awaiting sign-off)' "- $NG"
lo u2.md '## Approved gates' '- irreversible: delete the old branch (approved 2026-11-21, asked ahead at orient)'
DEP="d1: depends on [[u1]], left out: approve [[u1]]'s unsigned gate (/thread:schedule --tasks u1 asks), then /thread:orient --steer"
mkt d1.md - open "$DEMO"; lo d1.md '## Left out at schedule' "- 2026-11-20 $DEP"
mkt u3.md - open "$DEMO"
lo u3.md '## Left out at schedule' "- 2026-11-20 u3: unsigned gate: $NG$(nfr u3); also needs mcp__x__*, which did not read signed in from its launch cc-a from /f: sign in to x, then /thread:orient --steer"
lo u3.md '## Approved gates' "- $NG (approved 2026-11-21, asked ahead at schedule)"
mkt u4.md - open "$DEMO"
lo u4.md '## Left out at schedule' "- 2026-11-18 u4: unsigned gate: $NK$(nfr u4)
- 2026-11-20 u4: needs mcp__x__*, which did not read signed in: sign in to x, then /thread:orient --steer"
ny
ok "$(rows)" "irreversible|left-out|None|d1|2026-11-20 $DEP|approve [[u1]]'s gate: /thread:schedule --tasks u1 asks it; then /thread:orient --steer
irreversible|left-out|None|u1|u1: unsigned gate: $NG$(nfr u1)|approve the gate: /thread:schedule --tasks u1 asks it
irreversible|left-out|None|u2|u2: unsigned gate: $NG$(nfr u2)|approve the gate: /thread:schedule --tasks u2 asks it
sign-in|left-out|None|u3|2026-11-20 u3: unsigned gate: $NG$(nfr u3); also needs mcp__x__*, which did not read signed in from its launch cc-a from /f: sign in to x, then /thread:orient --steer|sign in, then /thread:orient --steer
credential|left-out|None|u4|u4: unsigned gate: $NK$(nfr u4)|approve the gate: /thread:schedule --tasks u4 asks it" \
  "NY9: a held row reads the approve act with its gate line, by its own hold (a pending bullet's too), a dependant by its row's; a signed gate line with a sign-in clause reads the sign-in act; a gate entry under a later sign-in entry still lists the gate"
NW='a sign-off its gate does not name as a payment, a sign-in change or stored user data'
ok "$(osw)" "d1|system|2026-11-20|D1 was left out of its chain: u1 comes first and waits for $NW.
u1|system|2026-11-20|U1 was left out of its chain and waits for $NW.
u2|system|2026-11-20|U2 was left out of its chain and waits for $NW.
u3|his|2026-11-20|U3 was left out of its chain and waits for you to sign in.
u4|his|2026-11-18|U4 was left out of its chain and waits for your yes to use an account or a key." \
  "NY9: … an unclassed gate is the system's, a credential and a sign-in his, each since its earliest entry's date (p71-3)"
lo u1.md '## Approved gates' "- $NG (approved 2026-11-21, asked ahead at schedule)"
ny
ok "$(rows | grep -E '^[^|]*\|[^|]*\|[^|]*\|(d1|u1)\|')" "hands-on|left-out|None|d1|2026-11-20 $DEP|/thread:orient --steer
hands-on|left-out|None|u1|2026-11-20 u1: unsigned gate: $NG$(nfr u1)|/thread:orient --steer" \
  "NY9: … once the row's bullet is written, its dependant and the signed row read the steer act alone"
ok "$(osw | grep -E '^(d1|u1)\|')" "d1|system|2026-11-20|D1 was left out of its chain and waits to be scheduled again.
u1|system|2026-11-20|U1 was left out of its chain and waits to be scheduled again." \
  "NY9: … the system's, its why the steer's (p71-3)"
ok "$(sed -n 's/^LEFT_OUT_SECTION = "\([^"]*\)".*/\1/p' "$SC")" "$LO" "NY9: … serial-chains.py's LEFT_OUT_SECTION is this script's"
GT=$(sed -n 's/^GATE_TOKEN = "\([^"]*\)".*/\1/p' "$GI")
has "$(skpara '**S4. ' '**S5. ')" "\`<slug>: $GT: <gate>" "NY9: … and schedule S4 names the gate line gated_inputs.py's GATE_TOKEN ($GT) marks"

# NY10: an archived rollout, or a done one, is never read, whatever its tasks still hold.
scen ny10
mkro Archive/ro-old.md "$R" "$DEMO"
gatepend g1.md ro-old 'irreversible: delete the old branch'
ST=done mkro ro-done.md "$R" "$DEMO"
gatepend g2.md ro-done 'irreversible: delete another branch'
ny
ok "$out|$rc" '{"count": 0, "his": 0, "clearing": 0, "items": [], "warns": []}|0' "NY10: an archived or a done rollout lists nothing"

# NY11: usage.
scen ny11
ny --now nope
ok "$rc|$out" "2|" "NY11: a --now that is no ISO time is exit 2, no stdout"
has "$err" "unfinished-rollout: --now nope: not an ISO time" "NY11: … with one line saying so"
HOME="$EH" python3 "$CHECK" needs-you --tasks-dir "$S/none" > "$S.out" 2> "$S.err"; rc=$?
ok "$rc|$(cat "$S.out")" "2|" "NY11: a missing tasks dir is exit 2"

# NY12: a note that cannot be read, anywhere under the tasks dir (Archive included), leaves every live rollout's items
# unlisted; its WARN rides in the JSON's warns as well as on stderr, so a partial list never reads as all clear.
scen ny12
if [ "$(id -u)" = 0 ]; then
  echo "ok   - NY12: skipped as root (chmod 000 reads anyway)"
else
  mkro ro-a.md "$R" "$DEMO"
  gatepend g1.md ro-a 'irreversible: delete the release branch'
  mkt Archive/old.md - done "$DEMO"
  chmod 000 "$T/Archive/old.md"
  ny
  ok "$(nyj 'd["count"], len(d["warns"])')" "(0, 1)" "NY12: one unrelated unreadable archived note leaves the rollout's items unlisted"
  has "$(nyj 'd["warns"][0]')" "WARN: ro-a: a note under the tasks dir cannot be read (" "NY12: … its WARN is in the JSON"
  has "$err" "WARN: ro-a: a note under the tasks dir cannot be read (" "NY12: … and on stderr"
  chmod 644 "$T/Archive/old.md"
  # with no live rollout, one directly in the tasks dir still warns: an item it holds (a left-out row) is not listed
  fmset ro-a.md status done
  mkt l1.md - open "$DEMO"
  chmod 000 "$T/l1.md"
  ny
  ok "$(nyj 'd["count"], len(d["warns"])')|$rc" "(0, 1)|0" "NY12: an unreadable note in the tasks dir, no live rollout: one WARN"
  has "$(nyj 'd["warns"][0]')" "WARN: l1: cannot be read (" "NY12: … naming it in the JSON"
  has "$(nyj 'd["warns"][0]')" "): an item it holds is not listed" "NY12: … and saying what is not listed"
  chmod 644 "$T/l1.md"
fi

# NY13 (p48-2): the list reads each limit's own month line, as approve-gates --standing does: a US$200 signing under
# gx's task stamp never counts toward the rollout's US$10 line, and still counts toward gx's own US$1500 line.
scen ny13
BODY=$(printf '%s\n\n%s' '## Needs-you log' '- 2026-11-05T10:00+11:00 [[gx]] signed under the standing approval: US$200 (month to date US$200 of US$1500, task): spend: crowd pilot — cap 200 USD') \
  mkro ro-a.md "$R" "$DEMO" 'spend_approval_usd: 10'
gatepend g1.md ro-a 'spend: image calls — cap 5 USD'
gatepend gx.md ro-a 'spend: more crowd pilot — cap 1400 USD'
fmset gx.md spend_approval_usd 1500
ny
ok "$(rows)" "spend|gate|ro-a|gx|spend: more crowd pilot — cap 1400 USD|sign off gated input" \
  "NY13: gx's task-limited US\$200 is off the rollout's line (g1 signs itself), and on gx's own (200 + 1400 > 1500)"
has "$(nyj 'd["items"][0]["detail"]')" "would reach US\$1600 with this gate, past the US\$1500 month line (task)" \
  "NY13: … gx's ASK names its own line's total"
HOME="$EH" python3 "$RR" approve-gates --standing --dry-run --tasks g1,gx --rollout "$T/ro-a.md" --tasks-dir "$T" \
  --now 2026-11-12T09:00:00Z > "$S.ag" 2>&1
ok "$(grep -c '^g1: gate approved under the standing approval: spend: image calls — cap 5 USD ' "$S.ag")|$(grep -c \
  '^ASK: ' "$S.ag")|$(grep -c '^ASK: gx: spend: more crowd pilot — cap 1400 USD: ' "$S.ag")" "1|1|1" \
  "NY13: … approve-gates --standing's dry run signs g1 and asks exactly gx"

# NY14 (p52-2, ADR 0081 d3): a Felt check is his to try, outside any live rollout: an open check on a landed task (its
# rollout archived) and a carried fix's try-again once its fix landed; never an unlanded, closed or not-yet-Live note.
scen ny14
ST=done mkro Archive/Rollouts/ro-old.md "$R" "$DEMO"
feltline() { printf '\n## Felt check\n\n- 2026-11-10T10:00+11:00 %s\n' "$2" >> "$T/$1"; }
mkt Archive/2026/u1.md ro-old done "$DEMO" 'merged: 2026-11-10T09:00+11:00'
feltline Archive/2026/u1.md 'open: try [[u1]] by hand once it is live (an Unreachable surface: marked by plan)'
mkt x1.md ro-old review "$DEMO" 'pr: https://github.com/demo/repo/pull/4' 'merged: 2026-11-10T09:00+11:00' 'live: 2026-11-10T09:30+11:00'
feltline x1.md 'failed: never opens (Lachy) -> [[x1-fix]]'
mkt x1-fix.md - done "$DEMO" 'merged: 2026-11-11T09:00+11:00'
mkt u2.md ro-old review "$DEMO" 'pr: https://github.com/demo/repo/pull/5'
feltline u2.md 'open: try [[u2]] by hand once it is live (an Unreachable surface: marked by plan)'
mkt u3.md ro-old done "$DEMO" 'merged: 2026-11-10T09:00+11:00'
feltline u3.md 'passed: it works (Lachy)'
mkt u4.md ro-old review "$DEMO" 'pr: https://github.com/demo/repo/pull/6' 'merged: 2026-11-10T09:00+11:00' 'clears:' '  - "x"'
feltline u4.md 'open: try [[u4]] by hand once it is live (an Unreachable surface: marked by paths: a.swift)'
ny
ok "$(rows)" "$(printf '%s\n%s' \
  "hands-on|felt-check|ro-old|u1|try [[u1]] by hand once it is live (an Unreachable surface: marked by plan)|try it by hand, then record it: reconcile-rollout.py felt-check from any thread-skill root at p52-2 or later (never the rollout's snapshot)" \
  "hands-on|felt-check|ro-old|x1|try [[x1]] again: its fix [[x1-fix]] landed (failed 2026-11-10T10:00+11:00)|try it by hand, then record it: reconcile-rollout.py felt-check from any thread-skill root at p52-2 or later (never the rollout's snapshot)")" \
  "NY14: an archived landed task's open check and a carried fix's try-again; not the unlanded, closed or not-yet-Live notes"
ok "$(nyj 'd["items"][0]["detail"]')" "python3 -B $RR felt-check --task u1 --tasks-dir $T --passed|--failed \"<what you saw>\"" \
  "NY14: … its detail is the exact command: this tree's reconcile-rollout.py, the tasks dir read"
ok "$(nyj 'd["items"][0]["project"]')" "Demo" "NY14: … with its project"
ok "$(osw | grep '^x1|')" "x1|his|None|X1 waits for you to try it by hand again." \
  "NY14: … the try-again row is his, with no stamp, its why the felt-again one (p71-3)"

# NY15 (p47-16, ADR 0080 d5): every open changed-for-you row, across every rollout, archived ones included, as one item
# with its before, after, undo and the exact commands; a dismissed, restored or void row never; a note outside the root
# and Archive/ never read.
scen ny15
msec() {  # msec <path under $T> <id> <context> [<closing verb>…]: a `## Merge settings` section, last in the note
  local f="$T/$1" id="$2" c="$3" v; shift 3
  printf '\n## Merge settings\n\n- 2026-11-10T10:00:00+00:00 changing %s ffffffffffff: protection demo/repo@main: removed "%s"\n' "$id" "$c" >> "$f"
  printf '  %s before: {"b":1}\n  %s after: {"a":1}\n  %s undo: true\n' "$id" "$id" "$id" >> "$f"
  for v in "$@"; do printf -- '- 2026-11-10T10:00:01+00:00 %s %s\n' "$v" "$id" >> "$f"; done
}
msadd() {  # msadd <path under $T> <id> [<closing verb>…]: one more change in the note's last section
  local f="$T/$1" id="$2" v; shift 2
  printf -- '- 2026-11-10T10:00:00+00:00 changing %s ffffffffffff: protection demo/repo@main: removed "x"\n  %s before: {}\n  %s after: {}\n  %s undo: true\n' \
    "$id" "$id" "$id" "$id" >> "$f"
  for v in "$@"; do printf -- '- 2026-11-10T10:00:01+00:00 %s %s\n' "$v" "$id" >> "$f"; done
}
mkro ro-live.md "$R" "$DEMO"; mkt t-live.md ro-live done "$DEMO"; msec t-live.md 111111111111 ci changed
ST=done mkro Archive/Rollouts/ro-old.md "$R" "$DEMO"; msec Archive/Rollouts/ro-old.md 222222222222 arm changed
mkt Archive/2026/t-old.md ro-old done "$DEMO"; msec Archive/2026/t-old.md 333333333333 dangling
msadd Archive/2026/t-old.md 444444444444 changed restored; msadd Archive/2026/t-old.md 555555555555 changed dismissed
msadd Archive/2026/t-old.md 666666666666 void
mkt "loose one.md" - done "$DEMO"; msec "loose one.md" 777777777777 lint changed
mkt Sub/x.md - done "$DEMO"; msec Sub/x.md 888888888888 sub changed
MSA="restore or dismiss with the command in its detail; an engine-snapshot: refusal names the root to re-run it from"
ms_items() { nyj '"\n".join("|".join(str(i[k]) for k in ("kind","rollout","project","task","text","act")) for i in d["items"] if i["source"] == "merge-setting")'; }
ny
ok "$rc|$(ms_items)" "0|$(printf '%s\n' \
  "hands-on|None|Demo|loose one|merge setting changed for you: removed \"lint\"|$MSA" \
  "hands-on|ro-old|Demo|ro-old|merge setting changed for you: removed \"arm\"|$MSA" \
  "hands-on|ro-live|Demo|t-live|merge setting changed for you: removed \"ci\"|restore or dismiss with /thread:repair [[ro-live]]" \
  "hands-on|ro-old|Demo|t-old|merge setting changed for you: removed \"dangling\"|$MSA")" \
  "NY15: four open rows in task order: the repair act only for the live rollout's, the commands for an archived or loose one; never Sub/x, a restored, dismissed or void row"
ok "$(nyj 'd["count"] == len([i for i in d["items"] if i["source"] == "merge-setting"])')" True "NY15: … and nothing else is listed"
ok "$(nyj '[i["detail"].split(chr(10))[0] for i in d["items"] if i["task"] == "t-old"][0]')" "unconfirmed: its write was never read back" \
  "NY15: … an unconfirmed row's detail opens with its unconfirmed line"
qs() { python3 -c 'import shlex,sys; print(shlex.quote(sys.argv[1]))' "$1"; }
MSPY="$root/skills/execute/scripts/merge-settings.py"
TAIL="--note $(qs "$T/loose one.md") --id 777777777777 --tasks-dir $(qs "$T")"
ok "$(nyj '[i["detail"] for i in d["items"] if i["task"] == "loose one"][0]')" "$(printf '%s\n' '→ before: {"b":1}' '→ after: {"a":1}' '→ undo: true' \
  "→ restore: python3 -B $(qs "$MSPY") restore $TAIL" "→ dismiss: python3 -B $(qs "$MSPY") dismiss $TAIL")" \
  "NY15: … its detail: the before, after and undo, then the exact restore and dismiss commands, shell-quoted"
DISMISS=$(nyj '[i["detail"] for i in d["items"] if i["task"] == "loose one"][0]' | sed -n 's/^→ dismiss: //p')
(cd "$S" && sh -c "$DISMISS") > "$S.dm" 2>&1
ok "$?|$(grep -c '^- .* dismissed 777777777777$' "$T/loose one.md")" "0|1" "NY15: the dismiss command run verbatim dismisses the row"
ny; ok "$(nyj 'len([i for i in d["items"] if i["source"] == "merge-setting"])')" 3 "NY15: … and it drops out"
printf -- '- 2026-11-11T10:00:00+00:00 restored 111111111111\n' >> "$T/t-live.md"
ny; ok "$(nyj '[i["task"] for i in d["items"] if i["source"] == "merge-setting"]')" "['ro-old', 't-old']" "NY15: a restored row drops out too"

# NY16 (p71-3): a serial set-aside's since is its standing Leg log `set aside` line, read through leg.py; a skills copy
# whose leg.py raises still lists it (exit 0), its since the block's `### Run 1 (<stamp>)`, every other key the same,
# with one WARN.
scen ny16
BODY=$'## Leg log\n\n- 2026-11-11T08:00+00:00 Leg 1 began: leg-1 session s in cc-x from /x\n- 2026-11-11T09:00+00:00 Leg 1 set aside [[s1]] (blocked): the copy needs his voice\n- 2026-11-11T09:10+00:00 Leg 1 closed: chain stuck: 1 set aside' \
  mkro ro-s.md - "$DEMO" 'shape: serial'
mkt s1.md ro-s blocked "$DEMO"
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-11-10T07:00+00:00)\n\nSet aside by Leg 1 of [[ro-s]]: the copy needs his voice\nmore detail\n' >> "$T/s1.md"
ny
ok "$rc|$(osw)|$err" "0|s1|system|2026-11-11T09:00:00Z|S1 stopped while being built.|" \
  "NY16: the healthy tree reads since from the Leg log's set aside line, no WARN"
NY16H=$(nyj 'json.dumps(d["items"])')
mkdir -p "$S/plug"; cp -R "$root/skills" "$S/plug/skills"; printf 'raise RuntimeError("boom")\n' > "$S/plug/skills/execute/scripts/leg.py"
HOME="$EH" python3 "$S/plug/skills/_shared/scripts/unfinished-rollout.py" needs-you --tasks-dir "$T" --now 2026-11-12T09:00:00Z \
  --gh-bin "$S/bin/gh" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err")
ok "$rc|$(osw)" "0|s1|system|2026-11-10T07:00:00Z|S1 stopped while being built." \
  "NY16: a copy whose leg.py raises still lists the set-aside, its since the block stamp"
ok "$(python3 -c 'import json, sys
h, c = json.loads(sys.argv[1]), json.loads(sys.argv[2])["items"]
print(len(h) == len(c) and all({k: v for k, v in a.items() if k != "since"} == {k: v for k, v in b.items() if k != "since"} for a, b in zip(h, c)))' "$NY16H" "$out")" \
  True "NY16: … every other key as the healthy tree prints it"
ok "$(printf '%s\n' "$err" | grep -c '^WARN: ')" 1 "NY16: … with one WARN on stderr"
has "$err" "WARN: leg.py will not load (" "NY16: … saying leg.py will not load"
rm -rf "${S:?}/plug"

# NY17 (p67-2, ADR 0034's 2026-12-16 amendment): a row a hands-on step holds is listed the day its line is written,
# his, with what waits on it; his Done is its own card's (stop-cards), a dependant's card offers no schedule, and once a
# done bullet names the step the row is freed: the system's, counted in clearing, in stop-cards' and stops' freed[],
# never a card or a stop. Bound to the step by text: an old or same-day bullet for another step clears nothing.
scen ny17
SFR='; say when it is done, and it is scheduled again with what waits on it'
STEP_LINE="h2: hands-on step: create the account$SFR"
SDEP() { printf "%s: depends on [[h2]], left out: do [[h2]]'s hands-on step, then /thread:orient --steer" "$1"; }
SA="do it, then say Done on its card at the project's next /thread:orient"
SRA="do [[h2]]'s hands-on step, then say Done on its card at its project's next /thread:orient"
mkt h2.md - open 'projects: ["[[A]]"]'; lo h2.md '## Left out at schedule' "- 2026-11-20 $STEP_LINE"
mkt h4.md - open 'projects: ["[[A]]"]'; lo h4.md '## Left out at schedule' "- 2026-11-20 $(SDEP h4)"
ny
ok "$(rows)" "hands-on|left-out|None|h2|$STEP_LINE|$SA
hands-on|left-out|None|h4|2026-11-20 $(SDEP h4)|$SRA" "NY17: the row and its dependant are listed the day the line is written"
ok "$(osw)" "h2|his|2026-11-20|H2 waits for a step only your hands can do. Also waiting on it: h4.
h4|his|2026-11-20|H4 was left out of its chain: h2 comes first and waits for a step only your hands can do." \
  "NY17: … both his, since the line's date, the row's why naming what waits on it"
ok "$(nyj 'd["items"][0]["detail"]')" "step: create the account
waiting on it: [[h4]]" "NY17: … its detail the step and what waits on it"
sc() { HOME="$EH" THREAD_ORIENT_SEEN_FILE="$S/seen.json" python3 "$CHECK" stop-cards --tasks-dir "$T" --now 2026-11-22T09:00:00Z \
  --gh-bin "$S/bin/gh" "$@" > "$S.out" 2> "$S.err"; rc=$?; out=$(cat "$S.out"); err=$(cat "$S.err"); }
sc --project A
ok "$rc|$(nyj '[c["stop"]["task"] for c in d["cards"]]')" "0|['h2']" "NY17: stop-cards --project A gives h2's card alone: h4 folds into it"
ok "$(nyj '[(o["label"], o["land"]) for o in d["cards"][0]["options"]], d["cards"][0]["skip"], d["cards"][0]["recommended"]')" \
  "([('Not yet', 'none'), ('Done', 'step-done'), ('In my words', 'reshuffle')], 'Not yet', None)" \
  "NY17: … Not yet, Done (landing step-done) and In my words; no recommendation, so a skip is Not yet"
ok "$(nyj '[(r["label"], r["text"]) for r in d["cards"][0]["rows"] if r["label"] in ("Your step", "Waiting on it")]')" \
  "[('Your step', 'create the account'), ('Waiting on it', 'h4')]" "NY17: … its rows name the step and what waits on it"
ok "$(nyj 'd["cards"][0]["stop"]["dependants"]')" "[{'slug': 'h4', 'state': 'left out', 'owner': 'his'}]" \
  "NY17: … and stop.dependants carries h4 for the Done's land"
# Another project's dependant: its own card offers no schedule and no Done; with both projects named it folds.
mkt h4b.md - open 'projects: ["[[B]]"]'; lo h4b.md '## Left out at schedule' "- 2026-11-20 $(SDEP h4b)"
sc --project B
ok "$(nyj '[c["stop"]["task"] for c in d["cards"]], [o["label"] for o in d["cards"][0]["options"]], d["cards"][0]["skip"]')" \
  "(['h4b'], ['Not yet', 'In my words'], 'Not yet')" "NY17: another project's dependant gets a card with no Schedule it and no Done"
ok "$(nyj '[r["text"] for r in d["cards"][0]["rows"] if r["label"] == "Waits on"], d["cards"][0]["options"][0]["description"]')" \
  "(['h2 (A)'], \"It stays out until [[h2]]'s step is done; that task's own card takes your Done.\")" \
  "NY17: … its Waits on row names the row and its project"
sc --project A --project B
ok "$(nyj '[c["stop"]["task"] for c in d["cards"]], [x["slug"] for x in d["cards"][0]["stop"]["dependants"]]')" \
  "(['h2'], ['h4', 'h4b'])" "NY17: … with both projects named, it folds into h2's card"
# The text rule: a bullet for another step, an old one or one dated the same day, clears nothing.
lo h2.md '## Hands-on steps done' '- plug in the headset (done 2026-11-20, his word)'
ny
ok "$(nyj '[(i["task"], i["owner"], i["act"]) for i in d["items"] if i["task"] == "h2"]')" "[('h2', 'his', \"$SA\")]" \
  "NY17: a same-day bullet that names another step keeps h2 held"
printf -- '- create the account; it took ten minutes (done 2026-11-21, his word)\n' >> "$T/h2.md"
ny
FD="the project's next default or Steer-only /thread:orient schedules it without asking about the step again (its § 6, an orient-all child orient included; schedule's Pre-flight still asks any decision its grade names)"
ok "$(rows)" "hands-on|left-out|None|h2|2026-11-20 $STEP_LINE|$FD
hands-on|left-out|None|h4|2026-11-20 $(SDEP h4)|$FD
hands-on|left-out|None|h4b|2026-11-20 $(SDEP h4b)|$FD" "NY17: once a done bullet (his Note after it) names the step, the row and its dependants are freed"
ok "$(osw)" "h2|system|2026-11-20|H2 was left out for a hands-on step that is now done; your project's next orient schedules it without asking about the step again.
h4|system|2026-11-20|H4 was left out for a hands-on step that is now done; your project's next orient schedules it without asking about the step again.
h4b|system|2026-11-20|H4b was left out for a hands-on step that is now done; your project's next orient schedules it without asking about the step again." \
  "NY17: … the system's, its why naming what clears it"
ok "$(nyj 'd["his"], d["clearing"], d["count"], any("with no question" in i["act"] + i["why"] for i in d["items"])')" \
  "(0, 3, 3, False)" "NY17: … counted in clearing (his + clearing == count), and never promised with no question"
sc --project A
ok "$(nyj 'd["cards"], d["freed"]')" "([], [{'task': 'h2', 'project': 'A'}, {'task': 'h4', 'project': 'A'}])" \
  "NY17: … stop-cards gives no card, and its freed[] names the project's freed rows"
HOME="$EH" python3 "$CHECK" stops --tasks-dir "$T" --now 2026-11-22T09:00:00Z --gh-bin "$S/bin/gh" > "$S.out" 2> "$S.err"; out=$(cat "$S.out")
ok "$(nyj '[x["task"] for x in d["freed"]], [x["home"] for x in d["freed"]], d["stops"], d["due"]')" \
  "(['h2', 'h4', 'h4b'], ['h2', 'h4', 'h4b'], [], 0)" "NY17: … stops lists them in freed[], never in stops[] or due"
# The exit: § 6 took the step entries off (the done bullet kept), so nothing is listed; a gate line written later reads
# the gate's state, never freed.
mkt h4.md - open 'projects: ["[[A]]"]'; mkt h4b.md - open 'projects: ["[[B]]"]'
mkt h2.md - open 'projects: ["[[A]]"]'; lo h2.md '## Hands-on steps done' '- create the account (done 2026-11-21, his word)'
ny
ok "$(nyj 'd["count"]')" 0 "NY17: with the step entries taken off and the done bullet kept, neither is listed"
NG17='irreversible: publish the page live'
lo h2.md '## Left out at schedule' "- 2026-11-20 $STEP_LINE
- 2026-11-22 h2: unsigned gate: $NG17; /thread:schedule --tasks h2 asks you to approve it, and chains it once approved"
ny
ok "$(nyj '[(i["kind"], i["why"]) for i in d["items"]]')" \
  "[('irreversible', 'H2 was left out of its chain and waits for a sign-off its gate does not name as a payment, a sign-in change or stored user data.')]" \
  "NY17: a fresh gate line after the freed step line reads the gate's state, not freed"

# ── LH4 (p55-5, ADR 0085 d5): a Lead hand-over's state line and the Project root it keeps. The state goes through the
# engine's own writers: next at a planted count of 2 drains and stamps paused:. (`waiting`'s `leads` row and
# `needs-you`'s hand-over item, LH1-LH3, are skills/execute/tests/reconcile-rollout-hand-over-leads.test.sh's.)
scen lh4
mkro ro-d.md "$R" "$DEMO"; mkt ro-d-t.md ro-d open "$DEMO"
mkdir -p "$EH/.config/thread/compactions/ro-d"; printf '{"version": 1, "count": 2, "told": 2}\n' > "$EH/.config/thread/compactions/ro-d/s-d.json"
HOME="$EH" CLAUDE_CODE_SESSION_ID=s-d python3 "$RR" record-entry --rollout "$T/ro-d.md" --by stage --now 2026-11-08T08:00:00Z >/dev/null
HOME="$EH" CLAUDE_CODE_SESSION_ID=s-d python3 "$RR" next --rollout "$T/ro-d.md" --tasks-dir "$T" --running "" --now 2026-11-08T09:00:00Z >/dev/null 2>&1
chs --surface "repo:$R" --project Other
ok "$rc" 3 "LH4: a serial check on a handing-over rollout's Project root refuses (it keeps its root)"
has "$err" "[[ro-d]] (Demo; handing over since 2026-11-08T09:00+00:00) is an unfinished parallel rollout" "LH4: … its state line handing over since its paused:"

echo
if [ "$fail" -eq 0 ]; then echo "unfinished-rollout: ALL PASS"; else echo "unfinished-rollout: FAILED"; fi
exit "$fail"
