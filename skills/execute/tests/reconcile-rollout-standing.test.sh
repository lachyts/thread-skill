#!/usr/bin/env bash
# A gate never holds an unattended rollout (ADR 0034, p18-2): reconcile-rollout.py's half.
#   S1-S6  approve-gates --standing: a spend gate the standing approval covers is signed and annotated (p18-7's probe
#          reads 9 and passes at 50), anything else stays pending as an ASK line (a fast-mode gate across three
#          Logins, a credential, the reviewer's 70 USD gate), mixed declarations split, the limit resolves task ->
#          rollout -> rollouts.toml -> built-in 0 (off), bad stamps and a refused file write nothing, and a stop at
#          Integration still routes by its stage.
#   Q1-Q2  `next`'s awaiting-sign-off verdict: only gate-pending tasks and their queued dependants (a folded member
#          included) remain; any other set-aside, a RACE or an UNVERIFIED keeps `stuck`.
#   Q3-Q5  await-sign-off (the sign-off pause), status's pausedFor and clear-pause's STILL-AWAITING refusal, then the
#          reinstate once signed (by hand, or by a raised standing approval).
#   S7     ADR 0038's one-line gates through approve-gates --standing: p19-10's restated gate (cap 24 USD) and p19-5's
#          (cap 50 USD total) are signed; p19-10's original one-line gate, which the full reading refuses on its two
#          `each`, is signed too since p37-4, priced from its cap (US$24 with its `--max-cost-usd 4`). It runs at a
#          US$200 limit, so the month line (S9) never touches its pricing; S9c3 is the first two gates at US$50.
#   S8     ADR 0038's bounce, end to end from the engine: a priced gate (cap 24 USD) whose sub-bullet spends 40, flagged
#          on both plan rounds, is plan-blocked when the judge obeys the usd-null rule; a judge that wrongly bounces it
#          leaves `## Gate bounce (awaiting sign-off)` on the gate-pending note, and the standing approval asks instead of
#          signing (the same gate without the section is signed). Lachy's sign-off removes it; other rows settle it.
#   S9     the month line (p30-8, ADR 0034's 2026-10-27 amendment): each signing is logged in the rollout note's
#          `## Needs-you log`, and a covered gate still asks when this calendar month's standing-approved spend (every
#          rollout note's log: the live ones in the tasks dir, Archive/ and Archive/Rollouts/, dated names only, each
#          once by real path) would pass the limit with it: Verify's US$30 signs and US$250 asks; the sum runs across
#          notes, calls, gates and slugs, inclusive; dry-run writes and locks nothing; bare sign-offs, push lines, other
#          sections, undated notes and task notes never count; an unreadable dated note or an unlistable directory
#          asks; a held standing-spend lock exits 1, while a slug that needs no month read still asks; each limit keeps
#          its own month line (p48-2): a logged signing counts only toward the line its `(…, <source>)` tag names (a
#          task stamp's: that task's lines; a rollout stamp's: that rollout note's; rollouts.toml's: every line with its
#          tag), and a line with no readable tag counts toward every line.
#   S10    a declared test credential signs itself (ADR 0063, p34-8): p8-1's two verbatim credential gates
#          (smart-slider-rollout-2026-10-28) are signed at the built-in 0 spend limit when the repo's one-line
#          `test_credentials` class declares their keys, its file holds them with their declared prefix or Supabase
#          project, and the rollout's verbatim env_bootstrap refreshes that file with a plain cp; a live or production
#          gate, a wrong or missing value, a guarded or reversed copy, no class (another repo, a serial Leg) and a
#          bounce all ask; a refused class form exits 1, but a gate the reading's class-independent steps refuse
#          still asks without resolving it; a spend gate beside one still logs alone; a bad spend stamp errors only a
#          slug that resolves the limit. No value from the file is ever printed or written.
#   S11    no spend gate under the line pauses a rollout (p37-4, ADR 0034's 2026-11-05 amendment): chorus-rollout-
#          2026-11-02's verbatim probe gate, which the full reading refuses on a bare number in its prose, is priced
#          from its cap alone and signs at US$1 (exit 0, no ASK); prose around a readable cap signs at the cap, while a
#          rate, multiplier, per-Login word, other currency, malformed amount, no cap, an amount over the line and an
#          irreversible gate still ask. The dummy Claude Login, declared in `[defaults] test_logins` (schema 5), signs
#          its credential gate (on a serial note too: it is machine-wide); another Login, a deny word, another
#          credential, an `@` or a conjunction beside it, a bounce and no declaration ask; a per/each on the cap
#          itself asks; a refused file is exit 1; an env token keeps the ADR 0063 path. Since p48-4 `cap 1 USD x 3`
#          signs at its widest (US$3) and the A$500 gate prices at its ceiling rate (US$586, over the line).
#   S12    a spend plainly under the limit never asks (p48-4, ADR 0034's 2026-11-13 amendment): the Verify's four
#          verbatim gates (thread-skill-rollout-2026-10-26's two, the 11-03 smart-slider two) sign as before, with no
#          widest suffix; the ruling's split, range, counted rate and other currency sign at their widest, each detail
#          naming the cap-only reading's why, each annotated with its total exposure; an undecided cap, a further
#          rate, a count in another unit and an approximate amount still ask; a bounced note signs none of them.
#   S13    a metered API key on file signs with its spend (p56-6, ADR 0063's 2026-11-26 amendment): chorus-p113-3's
#          verbatim voice-key gate, its two keys declared in the repo's one-line `metered_keys` (schema 9) and present
#          in their file, rides the spend gate the standing approval signs in the same pass or signed earlier (at the
#          US$200 limit, the built-in 0 or a bad stamp: a rider reads no limit), named once in its annotation, in the
#          gates' declared order; no spend gate, another service's, one over the limit, past the month line, off or
#          signed by hand, a key missing from its file or the file itself, an undeclared key, another service's key,
#          a production word and a bounce ask with their whys; no metered keys (no table, another repo's, a serial
#          note) keep today's ASK byte-identical; a schema-8 file holding the key is exit 1; with both classes
#          declared a test credential keeps the class path. No value from the file is ever printed or written.
#   S14    a spend gate that names no amount goes back once (p56-7, ADR 0034's 2026-11-29 amendment): the Verify's
#          `spend: x — no cap`, bounced on both plan rounds, is gate-pending with no climb, never plan-blocked; reconcile
#          writes the bounce section; the standing approval asks with the pricer's null reading and signs nothing;
#          Lachy's sign-off flips it to in_progress.
#   S15    a pending list that names no gate kind is re-planned, never asked (p59-2, ADR 0013's 2026-12-03 amendment):
#          p47-16's shape, reconciled gate-pending by the real verb, goes plan-blocked with the fixed reason under
#          `## Plan-blocked feedback` (no approval, Needs-you line, gate-signed or second set-aside), `next` sets it
#          aside at its run, and the real `auto-retry` re-plans it (1/2; 2/2 on a different sha after an earlier
#          retry); the same lines again write no second run and `auto-retry` refuses them as the same feedback (the
#          take-out); --dry-run writes nothing; a mixed list, a `pr:`, a serial note and a bounce keep today's ASK; a
#          refused rollouts.toml still re-plans; bare approve-gates still signs.
#   S16    a month set to cross the spend line is asked before the run (p60-3, ADR 0034's 2026-12-03 amendment):
#          unfinished-rollout.py spend-ahead, read-only. The Verify: US$520 signed and a run that could add US$150 (a
#          prose US$100, a pending cap-50 gate) asks one question whose yes says what it signs, and builds each task's
#          month-line stamp and bullet; written as step 7 writes them, a re-read skips both as the answer's, and
#          approve-gates --standing then signs both with no ASK on their own task lines, the shared line still at
#          US$520 (shown apart as otherLines); unstamped, the same gates ask mid-run; on US$300 nothing is asked. The
#          window (last month, outside the section, an undated note; an untagged line counts), the skips, a gate naming
#          no amount at the line, exactly at the line, above it with no task counted, off, exit 1 and 2, a join's own
#          line (and every task skipped), the serial limit ([defaults], as a Leg signs), an amount above the line (a
#          priced gate raised, prose not), his named ceiling, another shared line, and the two kinds of stamp told
#          apart. It writes nothing.
#   S17    a read-only read with a declared read key is never a gate (p72-3, ADR 0063's 2026-12-20 amendment): the 16
#          Dec PostHog gate, its key declared in `[defaults] read_keys` (schema 11) and present in its file, signs at
#          the built-in 0 with no ASK and no Needs-you line, its stop's Stops pass key on one Cleared for you pair
#          (route read-key, his ruling); a cut closing line reads unrecorded and --finish writes it again once, and a
#          began never signed stands and is refused; a second act, no read keys and a key missing from its file ask
#          with their whys, another credential keeps the class why; a serial note signs a [defaults] key; a dry run
#          writes nothing; a refused file asks with the refusal and exits 1; an unwritable Cleared for you exits 1
#          with the note untouched; a signing that leaves another gate pending keeps the task gate-pending, and its
#          did says so. No value from the file is ever printed or written.
#   G1-G4  gate-pricer (ADR 0038): the gated_inputs.py path while the standing approval is on, "" with its why while it
#          is off (built-in 0, or a task stamp of 0), and exit 1 with an ERROR line and no stdout on a bad stamp or a
#          refused rollouts.toml. It writes nothing.
# Temp notes only; no vault, no network. HOME is pinned on every call that reaches rollout-settings.py (tests/run.sh
# seeds a refused rollouts.toml in its scratch HOME). bash 3.2-compatible (macOS).
set -uo pipefail
export TZ=UTC PYTHONDONTWRITEBYTECODE=1

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/reconcile-rollout.py"
UNFINISHED="$HERE/../../_shared/scripts/unfinished-rollout.py"
TMP="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$TMP"' EXIT
export THREAD_EVENTS_DIR="$TMP/events"  # this suite reads the Run record, so it keeps its own dir
export THREAD_NOTE_LOCK_DIR="${TMP}/note-locks"   # the note save lock stays in temp too (reconcile-rollout.py _note_lock_path)
export THREAD_HEAT_LEVEL=0   # the Heat hold's reading, pinned: a hot Mac never flips an assertion
NOW=2026-10-14T09:00:00Z
DATE=2026-10-14

fail=0
ok() { if [ "$1" = "$2" ]; then echo "ok   - $3"; else echo "FAIL - $3: expected [$2] got [$1]"; fail=1; fi; }
has() { case "$1" in *"$2"*) echo "ok   - $3";; *) echo "FAIL - $3: [$2] not in [$1]"; fail=1;; esac; }
hasnt() { case "$1" in *"$2"*) echo "FAIL - $3: unexpected [$2] in [$1]"; fail=1;; *) echo "ok   - $3";; esac; }

# Settings homes: H50 holds `[defaults] spend_approval_usd = 50`, H200 `= 200` (Lachy's, 2026-10-23); HE is empty (the
# built-in 0, off); HR is refused.
H50="$TMP/home50"; mkdir -p "$H50/.config/thread"; printf '[defaults]\nspend_approval_usd = 50\n' > "$H50/.config/thread/rollouts.toml"
H200="$TMP/home200"; mkdir -p "$H200/.config/thread"; printf '[defaults]\nspend_approval_usd = 200\n' > "$H200/.config/thread/rollouts.toml"
HE="$TMP/home-empty"; mkdir -p "$HE"
HR="$TMP/home-refused"; mkdir -p "$HR/.config/thread"; printf '[defaults]\nspend_approval_usd = -5\n' > "$HR/.config/thread/rollouts.toml"
HH="$H50"   # the home the helpers below pass

D=""
scen() { D="$TMP/$1"; mkdir -p "$D/repo"; echo "== $1"; }
# mkro [frontmatter lines...] — the rollout note $D/ro.md (schedule order $ORDER, default the slugs a b)
mkro() {
  { printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 4\n'
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nProject root: `%s`\n\n## Queue\n\n%s\n' "$D/repo" "${ORDER:-- [[a]]}"; } > "$D/ro.md"
}
# mkt <slug> <status|-> [frontmatter lines...] — a task note linked to ro (or to $RO's note when set)
mkt() {
  local s="$1" st="$2"; shift 2
  { printf -- '---\ntags: [task]\n'
    [ "$st" = "-" ] || printf 'status: %s\n' "$st"
    printf 'rollout: "[[%s]]"\n' "${RO:-ro}"
    for l in "$@"; do printf '%s\n' "$l"; done
    printf -- '---\n\n## Notes\n\nbody %s\n' "$s"; } > "$D/$s.md"
}
# gate <slug> <gate>... — append the pending section reconcile writes for a gate-pending stop
gate() {
  local s="$1"; shift
  { printf '\n## Gated inputs (awaiting sign-off)\n\n'; for g in "$@"; do printf -- '- %s\n' "$g"; done; } >> "$D/$s.md"
}
fm() { grep -m1 "^$2:" "$D/$1.md" || echo "<none>"; }
# section <slug> <heading> — the section's non-blank lines
section() { awk -v h="$2" '$0 == h {on=1; next} /^## /{on=0} on && NF' "$D/$1.md"; }
sa() {  # sa <slugs> [extra args] — approve-gates --standing on $D/ro.md (or $RONOTE when set); $out (stdout+stderr), $rc
  local t="$1"; shift
  out=$(HOME="$HH" python3 "$SCRIPT" approve-gates --standing --tasks "$t" --rollout "${RONOTE:-$D/ro.md}" --tasks-dir "$D" \
    --date "$DATE" --now "$NOW" "$@" 2>&1); rc=$?
}
nxt() { HOME="$HE" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW" --dry-run "$@"; }
st() { HOME="$HE" python3 "$SCRIPT" status --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW"; }
aso() { out=$(python3 "$SCRIPT" await-sign-off --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW" 2>&1); rc=$?; }
cpz() { out=$(python3 "$SCRIPT" clear-pause --rollout "$D/ro.md" --tasks-dir "$D" 2>&1); rc=$?; }
q() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(json.dumps(eval(sys.argv[1]), separators=(",", ":"), sort_keys=True, ensure_ascii=False))' "$2"; }
events() { cat "$THREAD_EVENTS_DIR/ro.jsonl" 2>/dev/null; }

# p18-7's real gates (chorus-rollout-2026-10-10), verbatim from its archived note's `## Approved gates`.
PROBE="spend: the fast-mode probe (\`scripts/stage/probe-fast.py\`). Phase A is free (\`get_usage\` only, every signed-in Claude Login). Phase B runs seven Turns on \`claude-opus-5-5\` on ONE Login that passes the cap (three standard, four fast), drawn from that Login's usage credits. Cap US\$5 total, held by the client's \`max_budget_usd=5\` and the script stopping before any Turn once the cumulative \`total_cost_usd\` reaches US\$4."
FAST="spend: the live feature, Claude fast mode on each run of questions on the Session he is on, drawn from that Login's usage credits (extra usage). Cap US\$50 per Login (per account) per calendar month, enforced in code: fast is asked only while the Login's extra-usage monthly limit reads at or under \`fast_credit_cap\` (5000 minor units, USD or AUD only) with used credits under it, and unknown, stale, unlimited or over-cap credits keep it standard."
FAST3="spend: Claude fast mode on the Session he is on, drawn from that Login's usage credits (extra usage) — cap US\$50 per Login per month across 3 Logins"
CRED='credential: the Replicate API key from 1Password'
SEVENTY='spend: image API — cap US$40, plus US$30 for the fallback'
ANN9="(approved $DATE under the standing approval: total exposure US\$9, limit US\$50 from file:defaults)"

# ── S1: p18-7's probe passes the standing US$50 approval ─────────────────────────────────────────────
scen s1
mkro; mkt a gate-pending 'owner: lead-1'; gate a "$PROBE"
sa a
ok "$rc" 0 "S1: the probe is covered: exit 0"
ok "$(section a '## Approved gates')" "- $PROBE $ANN9" "S1: the approved line is the gate plus the standing annotation"
has "$(section a '## Approved gates')" 'total exposure US$9' "S1: the annotation records the total exposure, cap plus stop line"
ok "$(fm a status)|$(fm a gates_signed)" "status: in_progress|gates_signed: 2026-10-14T09:00+00:00" "S1: it flips to in_progress with gates_signed:"
ok "$(section a '## Gated inputs (awaiting sign-off)')" "" "S1: the pending section is gone"
has "$out" "a: gate approved under the standing approval: $PROBE (exposure US\$9 of US\$50, file:defaults)" "S1: the approval line"

# ── S2: fast mode across three Logins asks ───────────────────────────────────────────────────────────
scen s2
mkro; mkt a gate-pending; gate a "spend: fast mode — cap US\$50 per Login per month across 3 Logins"
before=$(cat "$D/a.md")
sa a
ok "$rc" 3 "S2: 150 over 50: exit 3"
ok "$(printf '%s\n' "$out" | grep -c '^ASK: ')" 1 "S2: one ASK line"
has "$out" "ASK: a: spend: fast mode — cap US\$50 per Login per month across 3 Logins: total exposure US\$150 is over the standing approval's US\$50 (file:defaults)" "S2: the ASK line names the exposure"
ok "$(cat "$D/a.md")" "$before" "S2: the note is byte-identical (still gate-pending, nothing approved)"

# ── S3: a credential, and the reviewer's 70 USD gate, still stop ─────────────────────────────────────
scen s3
mkro; mkt a gate-pending; gate a "$CRED"; mkt b gate-pending; gate b "$SEVENTY"
ORDER=$'- [[a]]\n- [[b]]' mkro
before=$(cat "$D/a.md" "$D/b.md")
sa a,b
ok "$rc" 3 "S3: exit 3"
has "$out" "ASK: a: $CRED: deny word: API key" "S3: a credential outside the test-credential class never passes (ADR 0063: its deny word)"
has "$out" "ASK: b: $SEVENTY: total exposure US\$70 is over" "S3: US\$40 plus US\$30 is 70, over 50"
ok "$(cat "$D/a.md" "$D/b.md")" "$before" "S3: both notes untouched"

# ── S4: a mixed declaration splits; a re-run writes nothing ──────────────────────────────────────────
scen s4
mkro; mkt a gate-pending; gate a "$PROBE" "$CRED"
sa a
ok "$rc" 3 "S4: one covered, one left: exit 3"
ok "$(section a '## Approved gates')" "- $PROBE $ANN9" "S4: the probe moved"
ok "$(section a '## Gated inputs (awaiting sign-off)')" "- $CRED" "S4: the credential stays pending"
ok "$(fm a status)|$(fm a gates_signed)" "status: gate-pending|<none>" "S4: still gate-pending"
before=$(cat "$D/a.md")
sa a
ok "$rc|$(cat "$D/a.md")" "3|$before" "S4: a re-run exits 3 and leaves the note byte-identical"
hasnt "$out" "gate approved" "S4: a re-run approves nothing"
# the manual sign-off moves only the remainder, one line per gate
out=$(python3 "$SCRIPT" approve-gates --tasks a --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1); rc=$?
ok "$rc|$(section a '## Approved gates' | wc -l | tr -d ' ')" "0|2" "S4: Lachy's sign-off moves the credential; two approved lines"
ok "$(fm a status)" "status: in_progress" "S4: signed, it flips"
sa a
ok "$rc" 0 "S4: --standing on a fully approved note is [no-change], exit 0"
has "$out" "[no-change]" "S4: … and says so"

# ── S5: settings, the ask-ahead stamp and refusals ───────────────────────────────────────────────────
scen s5
mkro; mkt a gate-pending; gate a "$PROBE"
before=$(cat "$D/a.md")
HH="$HE" sa a
ok "$rc|$(cat "$D/a.md")" "3|$before" "S5: no rollouts.toml (built-in 0): even the probe asks, nothing written"
has "$out" "standing approval off (built-in 0): set [defaults] spend_approval_usd in ~/.config/thread/rollouts.toml" "S5: the ASK names the off approval"
mkt b gate-pending 'spend_approval_usd: 150'; gate b "$FAST3"
sa b
ok "$rc" 0 "S5: a task stamp of 150 covers the count-phrased fast-mode gate"
ok "$(section b '## Approved gates')" "- $FAST3 (approved $DATE under the standing approval: total exposure US\$150, limit US\$150 from task)" "S5: annotated with source task"
mkt c gate-pending 'spend_approval_usd: 150'; gate c "$FAST"
before=$(cat "$D/c.md")
sa c
ok "$rc|$(cat "$D/c.md")" "3|$before" "S5: the same stamp never covers the verbatim uncounted gate"
has "$out" "ASK: c: $FAST: per-Login cap with no Login count" "S5: … per-Login cap with no Login count"
for bad in -1 fifty; do
  mkt d gate-pending "spend_approval_usd: $bad"; gate d "$PROBE"
  before=$(cat "$D/d.md")
  sa d
  ok "$rc|$(cat "$D/d.md")" "1|$before" "S5: a stamp of $bad exits 1, nothing written"
  has "$out" "spend_approval_usd on [[d]] must be an integer >= 0" "S5: … naming the stamp ($bad)"
done
# This mkro rewrites ro.md, wiping b's US$150 Needs-you log line, so e's US$9 sums against 0 this month. Were the log
# kept, e asking (150 + 9 is past the rollout's 10 month line) would be the month line working, not a bug to fix.
mkro 'spend_approval_usd: 10'
mkt e gate-pending; gate e "$PROBE"
sa e
ok "$rc" 0 "S5: a rollout stamp of 10 covers the probe (9)"
has "$(section e '## Approved gates')" "limit US\$10 from rollout" "S5: … with source rollout"
mkro
mkt f gate-pending; gate f "$PROBE"
before=$(cat "$D/f.md")
HH="$HR" sa f
ok "$rc|$(cat "$D/f.md")" "1|$before" "S5: a refused rollouts.toml exits 1, nothing written"
has "$out" "rollout settings refused" "S5: … and says so"
out=$(HOME="$H50" python3 "$SCRIPT" approve-gates --standing --tasks f --tasks-dir "$D" --now "$NOW" 2>&1); rc=$?
ok "$rc|$(cat "$D/f.md")" "1|$before" "S5: --standing without --rollout exits 1, nothing written"
has "$out" "ERROR: --standing needs --rollout" "S5: … with its ERROR line"

# ── S6: a stop at Integration still routes by its stage ──────────────────────────────────────────────
scen s6
mkro; mkt a gate-pending 'pr: https://github.com/o/r/pull/7'; gate a "$PROBE"
printf '\n## Integration log\n\n2026-10-13T10:00+00:00 set-aside path=integrator pr=7 anchor=%s head=%s base=%s wait=1 duration=2 triggers=-\n' \
  "$(printf 'a%.0s' $(seq 40))" "$(printf 'b%.0s' $(seq 40))" "$(printf 'c%.0s' $(seq 40))" >> "$D/a.md"
sa a
ok "$rc|$(fm a status)|$(fm a ready)" "0|status: review|ready: 2026-10-14T09:00+00:00" "S6: at Integration it goes to review with ready:"

# ── S7: ADR 0038's one-line gates (a Cap that holds its split) ───────────────────────────────────────
scen s7
# p19-10's original gate, from its archived note's line 157 (the `## Approved plan` quote, `> - ` stripped).
P19_10='spend: `claude plugin eval` re-runs of close-deletes-consumed-keeps-legacy and close-pending-doc-owns-continuation, --runs 3 each, Opus model and judge, before and after the fix plus at most one more iteration (up to 6 invocations, each --max-cost-usd 4) — cap 20 USD'
ONE24='spend: claude plugin eval re-runs of the two close cases — cap 24 USD'
ONE50='spend: two make evals runs, pre-trim and post-trim — cap 50 USD total'
ORDER=$'- [[a]]\n- [[b]]\n- [[c]]' mkro
mkt a gate-pending; gate a "$ONE24"
mkt b gate-pending; gate b "$ONE50"
mkt c gate-pending; gate c "$P19_10"
HH="$H200" sa a,b,c
# p37-4 flips c by design: the full reading still refuses its two `each`, and the cap-only reading prices it at its cap
# plus its `--max-cost-usd 4` amount, US$24, so all three sign (24 + 50 + 24 = 98, within the US$200 month line).
ok "$rc" 0 "S7: all three signed: exit 0"
has "$out" "a: gate approved under the standing approval: $ONE24 (exposure US\$24 of US\$200, file:defaults)" "S7: p19-10's restated gate signs US\$24"
has "$out" "b: gate approved under the standing approval: $ONE50 (exposure US\$50 of US\$200, file:defaults)" "S7: p19-5's one-line gate signs US\$50"
has "$out" "c: gate approved under the standing approval: $P19_10 (exposure US\$24 of US\$200, file:defaults; cap-only pricing, the full reading refused: per/each outside the cap clause: each, each)" "S7: p19-10's original gate signs US\$24 from its cap (p37-4), naming its two each"
ok "$(fm c status)|$(section c '## Approved gates')" "status: in_progress|- $P19_10 (approved $DATE under the standing approval: total exposure US\$24, limit US\$200 from file:defaults)" "S7: … c.md is written"
ok "$(section ro '## Needs-you log' | wc -l | tr -d ' ')|$(section ro '## Needs-you log' | tail -1 | sed 's/.*month to date US\$\([0-9]*\) of.*/\1/')" "3|98" "S7: three log lines, month to date US\$98 of US\$200"

# ── S8: a gate the plan judge flagged never reaches the standing approval (ADR 0038, p23-1 round 2) ──────────────
# The reviewer's reproduction, end to end: the engine (task.workflow.js, through tests/lib/engine.mjs) runs a plan whose
# gate line prices (`cap 24 USD`, US$24, under the US$50 limit) while its sub-bullet spends 40, the plan judge flagging it
# on both rounds. Obeying the fragment (no gateBounce: the gate priced), the row is plan-blocked, so approve-gates
# --standing has nothing to sign. A judge that wrongly lists it in gateBounce gets the bounce override (gate-pending);
# reconcile writes the bounce paragraph under `## Gate bounce (awaiting sign-off)`, and while it stands the standing
# approval signs nothing on the note: an ASK, never `gate approved under the standing approval`. The same gate on a note
# without the section is signed (the control: the section is what refuses). Lachy's sign-off removes both sections.
ROOTDIR="$(cd "$HERE/../../.." && pwd)"
S8_JS=$(cat <<'JS'
import { runTask, VERIFY_SLOT } from './tests/lib/engine.mjs'
const [slug, bounce, gateArg] = process.argv.slice(1)
const G24 = gateArg || 'spend: eval re-runs — cap 24 USD'
const plan = `Planned on: abc\n### Files to modify\n- x\n### Gated inputs\n- ${G24}\n  - 10 invocations at --max-cost-usd 4 (40 USD)\n### Risks / unknowns\n- none`
const feedback = ['the sub-bullet spends 40 USD (10 invocations at --max-cost-usd 4) against a Cap of 24 USD: raise the Cap or trim the runs']
const args = { rolloutSlug: 'ro', repoPath: '/repo', verifier: 'make test', date: '2026-10-14',
  verifySlot: VERIFY_SLOT, // required (estate ADR 0009 d4)
  gatePricer: '/x/skills/_shared/scripts/gated_inputs.py',
  task: { slug, taskPath: `/vault/${slug}.md`, scope: 'cross-cutting', planGate: true, maxIterations: 3, maxReviewRounds: 3, maxPlanRounds: 2, rung: 'opus-high' } }
const out = await runTask(args, async (prompt, opts) => {
  const kind = opts.label.split(':')[0]
  if (kind === 'plan' || kind === 'plan-revise') return { ready: true, blocked: false, blockerCause: '', plan }
  if (kind === 'plan-judge') return { verdict: 'changes', feedback, ...(bounce === 'yes' ? { gateBounce: [G24] } : {}) }
  throw new Error('S8: unexpected agent ' + opts.label)
})
if (out.error) throw out.error
process.stdout.write(JSON.stringify(out.result))
JS
)
s8row() { (cd "$ROOTDIR" && node --input-type=module -e "$S8_JS" "$1" "$2" "${3:-}"); }  # s8row <slug> <yes|no> [gate] — the result JSON (gate defaults to G24)
rec() { HOME="$HE" python3 "$SCRIPT" reconcile --result "$1" --tasks-dir "$D" --now "$NOW" >/dev/null 2>&1; }
G24='spend: eval re-runs — cap 24 USD'
BOUNCE_H='## Gate bounce (awaiting sign-off)'
scen s8
ORDER=$'- [[a]]\n- [[b]]\n- [[c]]' mkro
ok "$(printf '%s\n' "$G24" | python3 -I "$HERE/../../_shared/scripts/gated_inputs.py" exposure -)" '{"usd": "24", "why": ""}' "S8: the gate's own line prices US\$24, under the limit"
# the judge obeys the fragment: no gateBounce for a priced gate, so an ordinary changes, plan-blocked
mkt b in_progress
s8row b no > "$TMP/s8-b.json"
ok "$(q "$(cat "$TMP/s8-b.json")" '[d["tasks"][0]["status"], d["tasks"][0]["gatedInputs"], [c["stage"] for c in d["tasks"][0]["climbs"]]]')" '["plan-blocked",[],["plan"]]' "S8: obeyed, the engine row is plan-blocked and climbed"
rec "$TMP/s8-b.json"
ok "$(fm b status)|$(section b "$BOUNCE_H")" "status: plan-blocked|" "S8: … reconciled plan-blocked, no bounce section"
sa b
ok "$rc" 1 "S8: --standing refuses a note that is not gate-pending (exit 1)"
hasnt "$out" "gate approved under the standing approval" "S8: … and signs nothing"
# a judge that wrongly bounces the priced gate: gate-pending with the bounce, which the standing approval never signs
mkt a in_progress
s8row a yes > "$TMP/s8-a.json"
ok "$(q "$(cat "$TMP/s8-a.json")" '[d["tasks"][0]["status"], d["tasks"][0]["gatedInputs"], d["tasks"][0]["climbs"]]')" "[\"gate-pending\",[\"$G24\"],[]]" "S8: wrongly bounced, the engine row is gate-pending with no climb"
rec "$TMP/s8-a.json"
ok "$(fm a status)|$(section a '## Gated inputs (awaiting sign-off)')" "status: gate-pending|- $G24" "S8: reconciled gate-pending with the gate pending"
BS=$(section a "$BOUNCE_H")
has "$BS" "bounced by the plan judge (ADR 0038): it still read these gates as unpriceable after one bounce, so they go to sign-off as written, never to the standing approval:" "S8: the bounce section opens with the engine's paragraph"
has "$BS" "  - $G24" "S8: … names the flagged gate"
has "$BS" "its round-2 feedback:" "S8: … and the round"
has "$BS" "  - the sub-bullet spends 40 USD (10 invocations at --max-cost-usd 4) against a Cap of 24 USD: raise the Cap or trim the runs" "S8: … with the judge's feedback for the person who signs"
rec "$TMP/s8-a.json"
ok "$(section a "$BOUNCE_H")|$(grep -cxF "$BOUNCE_H" "$D/a.md")" "$BS|1" "S8: a re-reconcile keeps one bounce section, its text unchanged (upserted, never duplicated)"
before=$(cat "$D/a.md")
sa a
ok "$rc" 3 "S8: --standing on the bounced note exits 3"
hasnt "$out" "gate approved under the standing approval" "S8: the bounced gate never reaches the standing approval's signature"
has "$out" "ASK: a: $G24: the plan judge bounced this plan (ADR 0038; its feedback is under $BOUNCE_H), so the standing approval signs none of its gates; the pricer reads: exposure US\$24" "S8: … it is an ASK naming the bounce and the pricer's reading"
ok "$(cat "$D/a.md")" "$before" "S8: … and the note is byte-identical"
# the control: the same gate on a gate-pending note without the bounce section is signed
mkt c gate-pending; gate c "$G24"
sa c
ok "$rc" 0 "S8 (control): without the bounce section the same gate is covered"
has "$out" "c: gate approved under the standing approval: $G24 (exposure US\$24 of US\$50, file:defaults)" "S8 (control): … under the standing approval"
# Lachy's sign-off removes both sections and sends the task on
out=$(python3 "$SCRIPT" approve-gates --tasks a --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1); rc=$?
ok "$rc|$(fm a status)" "0|status: in_progress" "S8: Lachy's sign-off flips the bounced note"
ok "$(section a '## Gated inputs (awaiting sign-off)')|$(section a "$BOUNCE_H")" "|" "S8: … removing the pending and the bounce sections"
ok "$(section a '## Approved gates')" "- $G24 (approved $DATE)" "S8: … recording his sign-off"
# a later gate-pending row without a bounce, or any other row, settles an older bounce section
mkt d in_progress
s8row d yes > "$TMP/s8-d.json"; rec "$TMP/s8-d.json"
ok "$(section d "$BOUNCE_H" | head -1 | cut -c1-37)" "bounced by the plan judge (ADR 0038):" "S8: d carries a bounce"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); r=d["tasks"][0]; r["blockerDiagnosis"]=r["blockerDiagnosis"].split("\n\n")[0]; json.dump(d, open(sys.argv[2], "w"))' "$TMP/s8-d.json" "$TMP/s8-d2.json"
rec "$TMP/s8-d2.json"
ok "$(fm d status)|$(section d "$BOUNCE_H")" "status: gate-pending|" "S8: a gate-pending row with no bounce paragraph removes the section"
rec "$TMP/s8-d.json"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); r=d["tasks"][0]; r["status"]="plan-blocked"; r["gatedInputs"]=[]; json.dump(d, open(sys.argv[2], "w"))' "$TMP/s8-d.json" "$TMP/s8-d3.json"
rec "$TMP/s8-d3.json"
ok "$(fm d status)|$(section d "$BOUNCE_H")" "status: plan-blocked|" "S8: a row of another status removes it too"

# ── S9: the month line (p30-8; ADR 0034's 2026-10-27 amendment, Chorus ADR 0108 d4) ───────────────────────────────
# Spend is never asked ahead: a covered gate is signed and its signing logged in the rollout note's `## Needs-you log`,
# and it still asks when this calendar month's standing-approved spend on its limit's own line (summed per limit from
# every rollout note's log) would pass the limit with it. LOG(x, m, gate) is that line at NOW, under the H200 limit unless named.
logl() {  # logl <slug> <x> <m> <gate> [limit] [source] — the standing approval's Needs-you log line at NOW
  printf -- '- 2026-10-14T09:00+00:00 [[%s]] signed under the standing approval: US$%s (month to date US$%s of US$%s, %s): %s' \
    "$1" "$2" "$3" "${5:-200}" "${6:-file:defaults}" "$4"
}
mkarch() {  # mkarch <path> [log line] — an archived rollout note, its `## Needs-you log` holding the line
  { printf -- '---\ntags: [task, rollout]\nstatus: done\n---\n\n## Queue\n\n- [[x]]\n'
    [ -z "${2:-}" ] || printf '\n## Needs-you log\n\n%s\n' "$2"; } > "$1"
}
R30='spend: replicate credits — cap 30 USD'
R250='spend: replicate credits — cap 250 USD'
DECOY='- 2026-10-03T10:00+00:00 [[z1]] signed under the standing approval: US$500 (month to date US$500 of US$200, file:defaults): spend: z1 — cap 500 USD'

# S9a: Verify's US$30 asks nothing and is signed, its signing logged below `## Queue`
scen s9a
mkro; mkt a gate-pending; gate a "$R30"
HH="$H200" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S9a: Verify's US\$30 is signed by the standing approval: exit 0, in_progress"
ok "$(section a '## Approved gates')" "- $R30 (approved $DATE under the standing approval: total exposure US\$30, limit US\$200 from file:defaults)" "S9a: … annotated as before"
ok "$(section ro '## Needs-you log')" "$(logl a 30 30 "$R30")" "S9a: the signing is the rollout note's one Needs-you log line"
ok "$(grep '^## ' "$D/ro.md" | tail -1)" "## Needs-you log" "S9a: … in a section created at the note's end, below ## Queue"
hasnt "$out" "ASK:" "S9a: nothing asks"

# S9b: Verify's US$250 still reaches him
scen s9b
mkro; mkt a gate-pending; gate a "$R250"
before=$(cat "$D/a.md" "$D/ro.md")
HH="$H200" sa a
ok "$rc" 3 "S9b: Verify's US\$250 asks: exit 3"
has "$out" "ASK: a: $R250: total exposure US\$250 is over the standing approval's US\$200 (file:defaults)" "S9b: … over the per-gate limit"
ok "$(cat "$D/a.md" "$D/ro.md")" "$before" "S9b: a.md and ro.md byte-identical (no Needs-you log)"

# S9c: the month line sums every rollout note's log (live, Archive/, Archive/Rollouts/, a -2 ordinal), this month only,
# inclusive, and across calls (S9j: the tasks dir itself, the dedupe, and what never counts there)
scen s9c
mkro; mkt a gate-pending; gate a "$R30"
printf '\n## Needs-you log\n\n%s\n%s\n' \
  '- 2026-10-02T10:00+00:00 [[old1]] signed under the standing approval: US$100 (month to date US$100 of US$200, file:defaults): spend: x — cap 100 USD' \
  '- 2026-09-30T10:00+00:00 [[old0]] signed under the standing approval: US$150 (month to date US$150 of US$200, file:defaults): spend: y — cap 150 USD' >> "$D/ro.md"
mkdir -p "$D/Archive/Rollouts"
mkarch "$D/Archive/Rollouts/x-rollout-2026-10-01.md" '- 2026-10-05T10:00+00:00 [[x1]] signed under the standing approval: US$40 (month to date US$140 of US$200, file:defaults): spend: x1 — cap 40 USD'
mkarch "$D/Archive/y-rollout-2026-10-02-2.md" '- 2026-10-07T10:00+00:00 [[y1]] signed under the standing approval: US$30 (month to date US$170 of US$200, file:defaults): spend: y1 — cap 30 USD'
HH="$H200" sa a
ok "$rc" 0 "S9c: 100 + 40 + 30 this month, plus 30, lands exactly on the US\$200 line: signed (inclusive)"
ok "$(section ro '## Needs-you log' | tail -1)" "$(logl a 30 200 "$R30")" "S9c: … logged at month to date US\$200"
P10='spend: one more probe — cap 10 USD'
mkt b gate-pending; gate b "$P10"
before=$(cat "$D/b.md" "$D/ro.md")
HH="$H200" sa b
ok "$rc" 3 "S9c: a later call's US\$10 is past the month line: exit 3"
has "$out" "ASK: b: $P10: this month's (2026-10) standing approvals would reach US\$210 with this gate, past the US\$200 month line (file:defaults)" "S9c: … the ASK names the month line (a's persisted line was read)"
ok "$(cat "$D/b.md" "$D/ro.md")" "$before" "S9c: b.md and ro.md byte-identical across the call"

# S9c2: two gates on one note: the first signs, the second is past the month line
scen s9c2
B150='spend: batch one — cap 150 USD'; B60='spend: batch two — cap 60 USD'
mkro; mkt a gate-pending; gate a "$B150" "$B60"
HH="$H200" sa a
ok "$rc|$(fm a status)" "3|status: gate-pending" "S9c2: one gate signed, one left: exit 3, still gate-pending"
ok "$(section a '## Approved gates')" "- $B150 (approved $DATE under the standing approval: total exposure US\$150, limit US\$200 from file:defaults)" "S9c2: batch one approved"
ok "$(section a '## Gated inputs (awaiting sign-off)')" "- $B60" "S9c2: batch two alone stays pending"
has "$out" "ASK: a: $B60: this month's (2026-10) standing approvals would reach US\$210 with this gate, past the US\$200 month line (file:defaults)" "S9c2: … asking past the month line"
ok "$(section ro '## Needs-you log')" "$(logl a 150 150 "$B150")" "S9c2: one log line, batch one's"

# S9c3: S7's two gates at US$50 in one call: the running sum crosses slugs
scen s9c3
ORDER=$'- [[a]]\n- [[b]]' mkro
mkt a gate-pending; gate a "$ONE24"
mkt b gate-pending; gate b "$ONE50"
before=$(cat "$D/b.md")
sa a,b
ok "$rc" 3 "S9c3: a signs, b asks: exit 3"
has "$out" "a: gate approved under the standing approval: $ONE24 (exposure US\$24 of US\$50, file:defaults)" "S9c3: a's US\$24 signs"
has "$out" "ASK: b: $ONE50: this month's (2026-10) standing approvals would reach US\$74 with this gate, past the US\$50 month line (file:defaults)" "S9c3: b's US\$50 alone is covered, but a's US\$24 earlier in the call puts it past the line"
ok "$(cat "$D/b.md")" "$before" "S9c3: b.md byte-identical"
ok "$(section ro '## Needs-you log')" "$(logl a 24 24 "$ONE24" 50)" "S9c3: one log line, a's"

# S9d: dry-run writes nothing and takes no lock
scen s9d
mkro; mkt a gate-pending; gate a "$R30"
before=$(cat "$D/a.md" "$D/ro.md")
out=$(THREAD_NOTE_LOCK_DIR="$TMP/locks-dry" HOME="$H200" python3 "$SCRIPT" approve-gates --standing --tasks a --rollout "$D/ro.md" \
  --tasks-dir "$D" --date "$DATE" --now "$NOW" --dry-run 2>&1); rc=$?
ok "$rc" 0 "S9d: dry-run exits 0"
has "$out" "(dry-run)" "S9d: … and says so"
ok "$(cat "$D/a.md" "$D/ro.md")" "$before" "S9d: a.md and ro.md byte-identical"
if [ ! -e "$TMP/locks-dry/standing-spend.lock" ]; then echo "ok   - S9d: no standing-spend lock taken"; else echo "FAIL - S9d: a standing-spend lock was taken"; fail=1; fi

# S9e: Lachy's bare sign-off logs nothing and never counts
scen s9e
mkro; mkt a gate-pending; gate a "$R30"
before=$(cat "$D/ro.md")
out=$(python3 "$SCRIPT" approve-gates --tasks a --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1); rc=$?
ok "$rc|$(cat "$D/ro.md")" "0|$before" "S9e: a bare sign-off leaves ro.md byte-identical"
R200='spend: replicate credits — cap 200 USD'
mkt b gate-pending; gate b "$R200"
HH="$H200" sa b
ok "$rc" 0 "S9e: a later US\$200 gate is signed: the bare sign-off's 30 is not counted"
ok "$(section ro '## Needs-you log')" "$(logl b 200 200 "$R200")" "S9e: … logged at month to date US\$200"

# S9f: push lines and other sections never count; the new line goes inside the log section
scen s9f
mkro; mkt a gate-pending; gate a "$R30"
printf '\n## Needs-you log\n\n%s\n%s\n\n## Completion log\n\n%s\n' \
  '- 2026-10-14T08:00+00:00 [[z]] pushed via push: sign off gated input: spend: probe — cap 190 USD' \
  '- 2026-10-14T08:01+00:00 [[z]] push failed: [[y]] signed under the standing approval: US$190' \
  '- 2026-10-14T08:02+00:00 [[y]] signed under the standing approval: US$190 (month to date US$190 of US$200, file:defaults): spend: q — cap 190 USD' >> "$D/ro.md"
cl=$(section ro '## Completion log')
HH="$H200" sa a
ok "$rc" 0 "S9f: a push line, a quoted mark and a Completion log line are not counted: signed"
ok "$(section ro '## Needs-you log' | tail -1)" "$(logl a 30 30 "$R30")" "S9f: the new line is the log section's last, month to date US\$30"
ok "$(section ro '## Completion log')" "$cl" "S9f: the Completion log is unchanged"

# S9g: an unreadable dated rollout note, or a directory it cannot list, asks (fail closed); an undated note is never
# opened
if [ "$(id -u)" = 0 ]; then
  echo "ok   - S9g: skipped as root (chmod 000 reads anyway)"
else
  scen s9g
  mkro; mkt a gate-pending; gate a "$R30"
  mkdir -p "$D/Archive/Rollouts"
  W="$D/Archive/Rollouts/w-rollout-2026-10-03.md"
  mkarch "$W"; chmod 000 "$W"
  before=$(cat "$D/a.md")
  HH="$H200" sa a
  ok "$rc" 3 "S9g: an unreadable rollout note: exit 3"
  has "$out" "cannot read $W for this month's standing approvals" "S9g: … the ASK names it"
  ok "$(cat "$D/a.md")" "$before" "S9g: a.md byte-identical"
  chmod 644 "$W"
  chmod 000 "$D/Archive/Rollouts"
  before=$(cat "$D/a.md" "$D/ro.md")
  HH="$H200" sa a
  chmod 755 "$D/Archive/Rollouts"
  ok "$rc" 3 "S9g: a directory that exists but cannot be listed: exit 3"
  has "$out" "ASK: a: $R30: cannot read $D/Archive/Rollouts for this month's standing approvals (" "S9g: … the ASK names the directory"
  ok "$(cat "$D/a.md" "$D/ro.md")" "$before" "S9g: a.md and ro.md byte-identical"
  U="$D/z-p1-1-rollout-face.md"
  mkarch "$U" "$DECOY"; chmod 000 "$U"
  HH="$H200" sa a
  ok "$rc" 0 "S9g: an unreadable undated note is never opened: signed"
  chmod 644 "$U"
fi

# S9h: the standing-spend lock is taken; held elsewhere, the call exits 1 and writes nothing for a slug that needed the
# month read, while a later slug that needs none (b, over the per-gate limit) still asks
scen s9h
ORDER=$'- [[a]]\n- [[b]]' mkro; mkt a gate-pending; gate a "$R30"; mkt b gate-pending; gate b "$R250"
mkdir -p "$TMP/locks-held"
python3 -c 'import fcntl, sys, time
f = open(sys.argv[1], "a"); fcntl.flock(f, fcntl.LOCK_EX); open(sys.argv[2], "w").close(); time.sleep(60)' \
  "$TMP/locks-held/standing-spend.lock" "$TMP/held" &
HOLDER=$!
for _ in $(seq 100); do [ -e "$TMP/held" ] && break; sleep 0.1; done
before=$(cat "$D/a.md" "$D/b.md" "$D/ro.md")
out=$(THREAD_NOTE_LOCK_DIR="$TMP/locks-held" THREAD_NOTE_LOCK_TIMEOUT=1 HOME="$H200" python3 "$SCRIPT" approve-gates --standing \
  --tasks a,b --rollout "$D/ro.md" --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1); rc=$?
kill "$HOLDER" 2>/dev/null; wait "$HOLDER" 2>/dev/null
ok "$rc" 1 "S9h: a held standing-spend lock: exit 1"
has "$out" "ERROR: a: " "S9h: … an ERROR for a, which needed the month read"
has "$out" "standing-spend.lock" "S9h: … naming the lock"
has "$out" "ASK: b: $R250: total exposure US\$250 is over the standing approval's US\$200 (file:defaults)" "S9h: b, after it and needing no month read, still asks"
ok "$(cat "$D/a.md" "$D/b.md" "$D/ro.md")" "$before" "S9h: a.md, b.md and ro.md byte-identical"

# S9i: a task stamp sets its own per-gate limit and its own month line (p48-2: the defaults' lines are not on it)
scen s9i
R120='spend: replicate credits — cap 120 USD'
mkro; mkt a gate-pending 'spend_approval_usd: 300'; gate a "$R120"
printf '\n## Needs-you log\n\n%s\n' \
  '- 2026-10-02T10:00+00:00 [[old1]] signed under the standing approval: US$170 (month to date US$170 of US$200, file:defaults): spend: x — cap 170 USD' >> "$D/ro.md"
HH="$H200" sa a
ok "$rc" 0 "S9i: 120 is within the task's own US\$300 line: signed"
ok "$(section ro '## Needs-you log' | tail -1)" "$(logl a 120 120 "$R120" 300 task)" "S9i: … logged against the task's line: the defaults' 170 is not on the task's line"

# S9j: the live layout. A dated rollout note sits in the tasks dir beside its tasks, so the dir's listing finds it as
# well as --rollout, here given by a second spelling of the same file (`repo/..`: pathlib collapses a `./` but keeps a
# `..`, so only the real path dedupes it): it counts once. Another project's live dated note in the same dir counts;
# an undated note and a task note there, each holding a US$500 standing line this month, never count.
scen s9j
X=x-rollout-2026-10-14; XP="$D/repo/../$X.md"
R60='spend: replicate credits — cap 60 USD'
ORDER=$'- [[a]]\n- [[b]]' mkro; mv "$D/ro.md" "$D/$X.md"
printf '\n## Needs-you log\n\n%s\n' \
  '- 2026-10-03T10:00+00:00 [[x0]] signed under the standing approval: US$100 (month to date US$100 of US$200, file:defaults): spend: x0 — cap 100 USD' >> "$D/$X.md"
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n---\n\n## Queue\n\n- [[y1]]\n\n## Needs-you log\n\n%s\n' \
  '- 2026-10-04T10:00+00:00 [[y1]] signed under the standing approval: US$40 (month to date US$40 of US$200, file:defaults): spend: y1 — cap 40 USD' \
  > "$D/y-rollout-2026-10-09.md"
mkarch "$D/z-p1-1-rollout-face.md" "$DECOY"
mkt c open; printf '\n## Needs-you log\n\n%s\n' "$DECOY" >> "$D/c.md"
RO=$X mkt a gate-pending; gate a "$R60"
RONOTE="$XP" HH="$H200" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S9j: its own note's 100 (listed and named, counted once) + another live note's 40 + 60 lands on the US\$200 line: signed"
ok "$(section "$X" '## Needs-you log' | tail -1)" "$(logl a 60 200 "$R60")" "S9j: … logged in the dated note at month to date US\$200 (neither decoy's US\$500 counted)"
ok "$(section y-rollout-2026-10-09 '## Needs-you log' | wc -l | tr -d ' ')" 1 "S9j: the other project's note is read, never written"
RO=$X mkt b gate-pending; gate b "$P10"
before=$(cat "$D/b.md" "$D/$X.md")
RONOTE="$XP" HH="$H200" sa b
ok "$rc" 3 "S9j: a later call's US\$10 is past the month line: exit 3"
has "$out" "ASK: b: $P10: this month's (2026-10) standing approvals would reach US\$210 with this gate, past the US\$200 month line (file:defaults)" "S9j: … at US\$210, each note still counted once"
ok "$(cat "$D/b.md" "$D/$X.md")" "$before" "S9j: b.md and the rollout note byte-identical across the call"

# S9k: each limit keeps its own month line (p48-2). The incident, from giflab-rollout-2026-11-10: GifLab p16-1's US$200
# crowd pilot was signed under its task's own US$1,500 limit, then two US$1 Animately gates under the [defaults] US$200
# line read "would reach US$264" and asked. A logged signing counts only toward the line of the limit its tag names.
SL() {  # SL <date> <slug> <x> <m> <t> <tag> <gate> — a standing line on <date> (<tag> empty: the pre-tag form)
  if [ -n "$6" ]; then
    printf -- '- %sT10:00+00:00 [[%s]] signed under the standing approval: US$%s (month to date US$%s of US$%s, %s): %s' "$1" "$2" "$3" "$4" "$5" "$6" "$7"
  else
    printf -- '- %sT10:00+00:00 [[%s]] signed under the standing approval: US$%s (month to date US$%s of US$%s): %s' "$1" "$2" "$3" "$4" "$5" "$7"
  fi
}
P1='spend: one probe — cap 1 USD'; P5='spend: a small batch — cap 5 USD'; P140='spend: a bigger batch — cap 140 USD'
G50='spend: crowd-rating follow-up — cap 50 USD'
scen s9k
ORDER=$'- [[a]]\n- [[b]]\n- [[c]]\n- [[g1]]' mkro
printf '\n## Needs-you log\n\n%s\n%s\n%s\n' \
  "$(SL 2026-10-10 g1 200 263 1500 task 'spend: crowd-rating pilot — cap 200 USD')" \
  "$(SL 2026-10-11 d1 45 45 200 file:defaults 'spend: d1 — cap 45 USD')" \
  "$(SL 2026-09-28 c 500 500 600 task 'spend: c last month — cap 500 USD')" >> "$D/ro.md"
mkdir -p "$D/Archive/Rollouts"
mkarch "$D/Archive/Rollouts/x-rollout-2026-10-01.md" "$(SL 2026-10-05 d2 18 63 200 file:defaults 'spend: d2 — cap 18 USD')"
mkarch "$D/Archive/Rollouts/o-rollout-2026-10-05.md" "$(SL 2026-10-06 r0 190 190 200 rollout 'spend: r0 — cap 190 USD')"
mkt a gate-pending; gate a "$P1"
HH="$H200" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S9k: Verify's US\$1 under file:defaults signs: the task-limited US\$200 and another rollout's US\$190 are not on its line"
ok "$(section ro '## Needs-you log' | tail -1)" "$(logl a 1 64 "$P1")" "S9k: … logged at month to date US\$64 (45 + 18 + 1)"
hasnt "$out" "ASK:" "S9k: … and nothing asks"
mkt b gate-pending; gate b "$P140"
before=$(cat "$D/b.md" "$D/ro.md")
HH="$H200" sa b
ok "$rc" 3 "S9k: a default-source total past US\$200 still asks: exit 3"
has "$out" "ASK: b: $P140: this month's (2026-10) standing approvals would reach US\$204 with this gate, past the US\$200 month line (file:defaults)" "S9k: … at US\$204, the defaults' own line"
ok "$(cat "$D/b.md" "$D/ro.md")" "$before" "S9k: b.md and ro.md byte-identical"
mkt c gate-pending 'spend_approval_usd: 100'; gate c "$P5"
HH="$H200" sa c
ok "$rc" 0 "S9k: a task stamp's line is the task's alone: c's US\$5 signs under its US\$100"
ok "$(section ro '## Needs-you log' | tail -1)" "$(logl c 5 5 "$P5" 100 task)" "S9k: … at month to date US\$5 (g1's 200, the defaults' 64 and c's September 500 not counted)"
mkt g1 gate-pending 'spend_approval_usd: 1500'; gate g1 "$G50"
HH="$H200" sa g1
ok "$rc" 0 "S9k: g1's own new US\$50 signs"
ok "$(section ro '## Needs-you log' | tail -1)" "$(logl g1 50 250 "$G50" 1500 task)" "S9k: … its earlier task line counts: month to date US\$250"

# S9k2: a rollout stamp's line is that rollout note's: its own rollout lines count, another note's never do
scen s9k2
P20='spend: a probe — cap 20 USD'; P160='spend: a batch — cap 160 USD'
ORDER=$'- [[r]]\n- [[s]]' mkro 'spend_approval_usd: 200'
printf '\n## Needs-you log\n\n%s\n' "$(SL 2026-10-08 r1 30 30 200 rollout 'spend: r1 — cap 30 USD')" >> "$D/ro.md"
mkdir -p "$D/Archive/Rollouts"
mkarch "$D/Archive/Rollouts/o-rollout-2026-10-05.md" "$(SL 2026-10-06 r0 190 190 200 rollout 'spend: r0 — cap 190 USD')"
mkt r gate-pending; gate r "$P20"
HH="$H200" sa r
ok "$rc" 0 "S9k2: another rollout's US\$190 is not on this rollout's line: signed"
ok "$(section ro '## Needs-you log' | tail -1)" "$(logl r 20 50 "$P20" 200 rollout)" "S9k2: … at month to date US\$50 (its own note's 30 counts)"
mkt s gate-pending; gate s "$P160"
HH="$H200" sa s
ok "$rc" 3 "S9k2: past this rollout's own line: exit 3"
has "$out" "ASK: s: $P160: this month's (2026-10) standing approvals would reach US\$210 with this gate, past the US\$200 month line (rollout)" "S9k2: … at US\$210"

# S9k3: fail closed: a standing line with no tag, or an unknown one, counts toward every line
scen s9k3
P60='spend: a batch — cap 60 USD'
ORDER=$'- [[a]]\n- [[t]]' mkro
printf '\n## Needs-you log\n\n%s\n%s\n' \
  "$(SL 2026-10-03 u1 100 100 200 '' 'spend: u1 — cap 100 USD')" \
  "$(SL 2026-10-04 u2 50 150 200 bogus 'spend: u2 — cap 50 USD')" >> "$D/ro.md"
mkt a gate-pending; gate a "$P60"
mkt t gate-pending 'spend_approval_usd: 200'; gate t "$P60"
before=$(cat "$D/a.md" "$D/t.md" "$D/ro.md")
HH="$H200" sa a,t
ok "$rc" 3 "S9k3: both ask: exit 3"
has "$out" "ASK: a: $P60: this month's (2026-10) standing approvals would reach US\$210 with this gate, past the US\$200 month line (file:defaults)" "S9k3: the untagged and unknown-tag lines count toward the defaults' line"
has "$out" "ASK: t: $P60: this month's (2026-10) standing approvals would reach US\$210 with this gate, past the US\$200 month line (task)" "S9k3: … and toward a task stamp's line"
ok "$(cat "$D/a.md" "$D/t.md" "$D/ro.md")" "$before" "S9k3: a.md, t.md and ro.md byte-identical"

# ── S10: a declared test credential signs itself (ADR 0063, p34-8) ─────────────────────────────────────────────────
# The Verify: p8-1's two gates, verbatim from Archive/smart-slider-p8-1-credit-packs-on-the-slider.md, and its rollout's
# env_bootstrap, verbatim (its `# from …` comment included) with the source path swapped for $SRC. The class lives in
# the home's rollouts.toml (HC: schema 3 and the one-line class, NO spend_approval_usd anywhere, so the limit is the
# built-in 0; HCS adds `[defaults] spend_approval_usd = 200`). Each scenario's repo is a git clone whose origin is
# Animately/optimizer. The values are fakes; none may reach stdout, stderr or a note.
G1="credential: Stripe test-mode keys STRIPE_SECRET (sk_test_) and STRIPE_PUBLISHABLE_KEY (pk_test_) in the task tree's .env.local"
G2="credential: staging Supabase SUPABASE_SERVICE_ROLE_KEY (project geyyptxqiovujgbiecsp) in the task tree's .env.local"
mkdir -p "$TMP/s10"
SRC="$TMP/s10/source.env.local"
jwt() { python3 -c 'import base64, json, sys
b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
print("%s.%s.%s" % (b({"alg": "HS256", "typ": "JWT"}), b({"iss": "supabase", "ref": sys.argv[1], "role": "service_role"}), "c2lnRkFLRQ"))' "$1"; }
JWT=$(jwt geyyptxqiovujgbiecsp)
JWT_OTHER=$(jwt abcdefghijklmnopqrst)
srcok() { printf '%s\n' '# staging and Stripe test mode only' 'ENVIRONMENT=staging' 'STRIPE_SECRET=sk_test_FAKE51secretvalue' \
  'export STRIPE_PUBLISHABLE_KEY="pk_test_FAKE51publishable"' "SUPABASE_SERVICE_ROLE_KEY=$JWT" > "$SRC"; }
srcok
CLASS="test_credentials = { file = \"$SRC\", keys = [{ name = \"STRIPE_SECRET\", prefix = \"sk_test_\" }, { name = \"STRIPE_PUBLISHABLE_KEY\", prefix = \"pk_test_\" }, { name = \"SUPABASE_SERVICE_ROLE_KEY\", supabase_project = \"geyyptxqiovujgbiecsp\" }] }"
HC="$TMP/home-class"; mkdir -p "$HC/.config/thread"
printf 'schema = 3\n\n[repo."Animately/optimizer"]\n%s   # Stripe test mode and staging Supabase only\n' "$CLASS" > "$HC/.config/thread/rollouts.toml"
HCS="$TMP/home-class-spend"; mkdir -p "$HCS/.config/thread"
printf 'schema = 3\n\n[defaults]\nspend_approval_usd = 200\n\n[repo."Animately/optimizer"]\n%s\n' "$CLASS" > "$HCS/.config/thread/rollouts.toml"
BOOT="env_bootstrap: yarn install --immutable && git submodule update --init library && (cp $SRC .env.local 2>/dev/null || true)  # from smart-slider-rollout-2026-10-18"
ANN1="(approved $DATE under the standing approval: test credential STRIPE_SECRET, STRIPE_PUBLISHABLE_KEY present in $SRC, class from file:repo)"
ANN2="(approved $DATE under the standing approval: test credential SUPABASE_SERVICE_ROLE_KEY present in $SRC, class from file:repo)"
OFF="no test-credential class for this repo (set test_credentials in its [repo.\"owner/name\"] table in ~/.config/thread/rollouts.toml)"
REFRESH="the rollout's env_bootstrap may not refresh $SRC into the task tree:"
s10() {  # s10 <name> [origin] — a scenario whose repo is a git clone with that GitHub origin (default Animately/optimizer)
  scen "$1"
  ( unset $(git rev-parse --local-env-vars 2>/dev/null)
    git init -q "$D/repo" && git -C "$D/repo" remote add origin "https://github.com/${2:-Animately/optimizer}" )
}
novalue() {  # novalue <text> <label> — no fake value from $SRC appears
  hasnt "$1" "FAKE" "$2: no prefix-key value printed or written"
  hasnt "$1" "$JWT" "$2: … nor the service key"
}

# S10a: the Verify, at the built-in 0 spend limit
s10 s10a
mkro "$BOOT"; mkt a gate-pending; gate a "$G1" "$G2"
HH="$HC" sa a
ok "$rc" 0 "S10a: p8-1's two credential gates are signed at the built-in 0 limit: exit 0"
ok "$(section a '## Approved gates')" "- $G1 $ANN1
- $G2 $ANN2" "S10a: both in ## Approved gates with the credential annotation"
ok "$(fm a status)|$(fm a gates_signed)" "status: in_progress|gates_signed: 2026-10-14T09:00+00:00" "S10a: it flips to in_progress with gates_signed:"
has "$out" "a: gate approved under the standing approval: $G1 (test credential STRIPE_SECRET, STRIPE_PUBLISHABLE_KEY present in $SRC, file:repo) [written]" "S10a: the approval line names the keys, the file and the source"
has "$out" "a: every gate signed under the standing approval -> status in_progress" "S10a: … and the route"
hasnt "$out" "ASK:" "S10a: nothing asks"
novalue "$out$(cat "$D/a.md" "$D/ro.md")" "S10a"
hasnt "$(cat "$D/ro.md")" 'signed under the standing approval: US$' "S10a: no month line is logged for a credential"
ok "$(section ro '## Needs-you log')" "" "S10a: no Needs-you log line"
ok "$(events | tail -1 | python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(d["kind"], d["task"], d["standing"], d["gates"])')" "gate-signed a True 2" "S10a: the event is gate-signed, standing, 2 gates"
sa a
ok "$rc|$(echo "$out" | grep -c '\[no-change\]')" "0|1" "S10a: a re-run on the signed note is [no-change]"

# S10b: a live Stripe gate asks at the deny word; a live key under the test gate asks at the proof
s10 s10b
G1L="credential: Stripe live keys STRIPE_SECRET (sk_live_) and STRIPE_PUBLISHABLE_KEY (pk_live_) in the task tree's .env.local"
mkro "$BOOT"; mkt a gate-pending; gate a "$G1L"
before=$(cat "$D/a.md" "$D/ro.md")
HH="$HC" sa a
ok "$rc|$(cat "$D/a.md" "$D/ro.md")" "3|$before" "S10b: the sk_live_ gate asks (exit 3), nothing written"
has "$out" "ASK: a: $G1L: deny word: live" "S10b: … at its deny word"
printf '%s\n' 'STRIPE_SECRET=sk_live_FAKE51livevalue' 'STRIPE_PUBLISHABLE_KEY=pk_test_FAKE51publishable' "SUPABASE_SERVICE_ROLE_KEY=$JWT" > "$SRC"
mkt b gate-pending; gate b "$G1"
before=$(cat "$D/b.md")
HH="$HC" sa b
ok "$rc|$(cat "$D/b.md")" "3|$before" "S10b: the test gate with an sk_live_ value in the file asks, nothing written"
has "$out" "ASK: b: $G1: STRIPE_SECRET in $SRC does not start with sk_test_" "S10b: … the proof names the key, the file and the prefix"
novalue "$out" "S10b"
srcok

# S10c: the production Supabase project asks at its deny word; a wrong or unprovable service key asks at the proof
s10 s10c
G2P="credential: production Supabase SUPABASE_SERVICE_ROLE_KEY (project abcdefghijklmnopqrst) in the task tree's .env.local"
mkro "$BOOT"; mkt a gate-pending; gate a "$G2P"
before=$(cat "$D/a.md")
HH="$HC" sa a
ok "$rc|$(cat "$D/a.md")" "3|$before" "S10c: the production project asks (exit 3), nothing written"
has "$out" "ASK: a: $G2P: deny word: production" "S10c: … at its deny word"
mkt b gate-pending; gate b "$G2"
before=$(cat "$D/b.md")
printf '%s\n' "SUPABASE_SERVICE_ROLE_KEY=$JWT_OTHER" > "$SRC"
HH="$HC" sa b
ok "$rc|$(cat "$D/b.md")" "3|$before" "S10c: a service key for another project asks, nothing written"
has "$out" "ASK: b: $G2: SUPABASE_SERVICE_ROLE_KEY in $SRC is not a key for Supabase project geyyptxqiovujgbiecsp" "S10c: … naming the declared project"
printf '%s\n' 'SUPABASE_SERVICE_ROLE_KEY=sb_secret_FAKE51newformat' > "$SRC"
HH="$HC" sa b
ok "$rc|$(cat "$D/b.md")" "3|$before" "S10c: a new-format sb_secret_ key asks, nothing written"
has "$out" "ASK: b: $G2: SUPABASE_SERVICE_ROLE_KEY in $SRC is not a legacy JWT service key, so its project cannot be proved" "S10c: … its project cannot be proved"
hasnt "$out" "$JWT_OTHER" "S10c: the other project's key is never printed"
novalue "$out" "S10c"
srcok

# S10d: p8-1's real failure: approved but absent. The file holds none of the three keys, so each gate asks at the stop,
# naming every missing key; once the keys are added to the source a re-run signs both (the remedy)
s10 s10d
mkro "$BOOT"; mkt a gate-pending; gate a "$G1" "$G2"
printf '%s\n' 'ENVIRONMENT=staging' 'SUPABASE_URL=https://geyyptxqiovujgbiecsp.supabase.co' 'SUPABASE_ANON_KEY=anon-FAKE' > "$SRC"
before=$(cat "$D/a.md" "$D/ro.md")
HH="$HC" sa a
ok "$rc" 3 "S10d: keys absent from the file: exit 3"
has "$out" "ASK: a: $G1: STRIPE_SECRET is not set in $SRC; STRIPE_PUBLISHABLE_KEY is not set in $SRC" "S10d: the Stripe gate names both missing keys"
has "$out" "ASK: a: $G2: SUPABASE_SERVICE_ROLE_KEY is not set in $SRC" "S10d: the Supabase gate names its missing key"
ok "$(cat "$D/a.md" "$D/ro.md")" "$before" "S10d: the notes are byte-identical"
srcok
HH="$HC" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S10d: the keys added to the source, a re-run signs both"

# S10e: the bootstrap must refresh the file with a plain cp; no class asks; a refused class form exits 1
s10 s10e
mkt a gate-pending; gate a "$G1"
e10() {  # e10 <frontmatter line|-> <label> <expected why> — the ASK for $G1 under that rollout frontmatter, nothing written
  if [ "$1" = "-" ]; then mkro; else mkro "$1"; fi
  local b; b=$(cat "$D/a.md")
  HH="${HH10:-$HC}" sa a
  ok "$rc|$(cat "$D/a.md")" "3|$b" "S10e: $2: exit 3, nothing written"
  has "$out" "ASK: a: $G1: $3" "S10e: $2: the ASK says why"
}
e10 - "no env_bootstrap" "the rollout's env_bootstrap does not provide $SRC"
e10 "env_bootstrap: yarn install && cp $TMP/s10/other.env.local .env.local" "a bootstrap that copies another file" "the rollout's env_bootstrap does not provide $SRC"
e10 "env_bootstrap: '[ -f .env.local ] || cp $SRC .env.local'" "a copy guarded by a test" "$REFRESH its copy runs only after a test"
e10 "env_bootstrap: cp -n $SRC .env.local" "cp -n" "$REFRESH its cp skips an existing copy (-n, -u or -i)"
e10 "env_bootstrap: cp .env.local $SRC" "a reversed copy" "$REFRESH its cp writes the file instead of reading it"
e10 "env_bootstrap: ln -s $SRC .env.local" "a symlink" "$REFRESH it names the file outside a plain cp"
e10 "env_bootstrap: \"cp \\\"$SRC\\\" .env.local\"" "a value the frontmatter reader refuses" "env_bootstrap: "
HOTHER="$TMP/home-class-other"; mkdir -p "$HOTHER/.config/thread"
printf 'schema = 3\n\n[repo."o/other"]\n%s\n' "$CLASS" > "$HOTHER/.config/thread/rollouts.toml"
HH10="$HOTHER" e10 "$BOOT" "a class for another repo only" "$OFF"
HH10="$H50" e10 "$BOOT" "no repo table" "$OFF"
HSUB="$TMP/home-class-subtable"; mkdir -p "$HSUB/.config/thread"
printf 'schema = 3\n\n[repo."Animately/optimizer".test_credentials]\nfile = "%s"\nkeys = [{ name = "STRIPE_SECRET", prefix = "sk_test_" }]\n' "$SRC" > "$HSUB/.config/thread/rollouts.toml"
mkro "$BOOT"
before=$(cat "$D/a.md")
HH="$HSUB" sa a
ok "$rc|$(cat "$D/a.md")" "1|$before" "S10e: a refused class form (the sub-table) exits 1, nothing written"
has "$out" "ERROR: a: rollout settings refused: " "S10e: … the ERROR names the refusal"
has "$out" "test_credentials must be one line in that table" "S10e: … and its remedy"
# A gate no class could ever sign asks at the reading's class-independent steps and never resolves the class (ADR 0063
# d2): under the same refused file S3's deny-word gate asks (exit 3), and beside it a task stamp still signs its spend.
# (The metered reading refuses that gate too, at `1Password`, so it reads no settings at all: row e runs the routing.)
mkt c gate-pending; gate c "$CRED"
before=$(cat "$D/c.md")
HH="$HSUB" sa c
ok "$rc|$(cat "$D/c.md")" "3|$before" "S10e: a deny-word gate under the refused class form asks (exit 3), nothing written"
has "$out" "ASK: c: $CRED: deny word: API key" "S10e: … at its deny word"
hasnt "$out" "rollout settings refused" "S10e: … and never resolves the class"
mkt d gate-pending 'spend_approval_usd: 50'; gate d "$CRED" "$PROBE"
HH="$HSUB" sa d
ok "$rc" 3 "S10e: a task stamp under the refused class form: the spend gate signs, the deny-word gate asks (exit 3)"
ok "$(section d '## Approved gates')" "- $PROBE (approved $DATE under the standing approval: total exposure US\$9, limit US\$50 from task)" "S10e: … the probe signed from the task stamp"
ok "$(section d '## Gated inputs (awaiting sign-off)')" "- $CRED" "S10e: … the credential still pending"
has "$out" "ASK: d: $CRED: deny word: API key" "S10e: … at its deny word"
# p56-6: a gate the class refuses for want of a mode word passes the metered reading's class-independent steps, so the
# refused file is read to route it. It still asks with the class's why, never exit 1, and the stamped spend gate signs.
KEYCRED='credential: OPENAI_API_KEY for the probe'
mkt e gate-pending 'spend_approval_usd: 50'; gate e "$KEYCRED" "$PROBE"
HH="$HSUB" sa e
ok "$rc" 3 "S10e: an env-key gate with no mode word under the refused class form: the spend gate signs, it asks (exit 3)"
ok "$(section e '## Approved gates')" "- $PROBE (approved $DATE under the standing approval: total exposure US\$9, limit US\$50 from task)" "S10e: … the probe signed from the task stamp"
has "$out" "ASK: e: $KEYCRED: no test-mode, staging or sandbox word" "S10e: … at the class reading's why"
hasnt "$out" "rollout settings refused" "S10e: … and the refused file never turns its ASK into exit 1"

# S10f: beside a spend gate (HCS: limit 200): one save signs both, and only the spend gate logs a Needs-you line; an
# irreversible gate still asks
s10 s10f
mkro "$BOOT"; mkt a gate-pending; gate a "$PROBE" "$G1"
HH="$HCS" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S10f: the probe and the Stripe gate are both signed: exit 0, in_progress"
ok "$(section a '## Approved gates')" "- $PROBE (approved $DATE under the standing approval: total exposure US\$9, limit US\$200 from file:defaults)
- $G1 $ANN1" "S10f: each with its own annotation"
ok "$(section ro '## Needs-you log')" "$(logl a 9 9 "$PROBE")" "S10f: one Needs-you log line, the spend gate's"
has "$out" "a: gate approved under the standing approval: $PROBE (exposure US\$9 of US\$200, file:defaults)" "S10f: the spend line is unchanged"
ok "$(events | tail -1 | python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(d["kind"], d["standing"], d["gates"])')" "gate-signed True 2" "S10f: one gate-signed event for both"
IRR='irreversible: wipe the staging bucket once the test passes'
mkt b gate-pending; gate b "$IRR"
before=$(cat "$D/b.md")
HH="$HCS" sa b
ok "$rc|$(cat "$D/b.md")" "3|$before" "S10f: an irreversible gate still asks, nothing written"
has "$out" "ASK: b: $IRR: not a spend gate" "S10f: … not a spend gate"

# S10g: a bounced note asks, unchanged; --dry-run writes nothing
s10 s10g
mkro "$BOOT"; mkt a gate-pending; gate a "$G1" "$G2"
printf '\n%s\n\nbounced by the plan judge (ADR 0038): it still read these gates as unpriceable after one bounce\n' "$BOUNCE_H" >> "$D/a.md"
before=$(cat "$D/a.md")
HH="$HC" sa a
ok "$rc|$(cat "$D/a.md")" "3|$before" "S10g: a bounced note's credential gates ask (exit 3), nothing written"
has "$out" "ASK: a: $G1: the plan judge bounced this plan (ADR 0038; its feedback is under $BOUNCE_H), so the standing approval signs none of its gates; the pricer reads: not a spend gate" "S10g: … with the bounce why, unchanged"
mkt b gate-pending; gate b "$G1" "$G2"
before=$(cat "$D/b.md" "$D/ro.md"); ev=$(events | wc -l | tr -d ' ')
HH="$HC" sa b --dry-run
ok "$rc|$(cat "$D/b.md" "$D/ro.md")" "0|$before" "S10g: --dry-run exits 0 and writes nothing"
has "$out" "b: gate approved under the standing approval: $G1 (test credential STRIPE_SECRET, STRIPE_PUBLISHABLE_KEY present in $SRC, file:repo) (dry-run)" "S10g: … and says so"

# S10h: a Leg: a serial note has no Project root, so no class resolves and the gate asks
s10 s10h
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\n%s\n---\n\n## Queue\n\n- [[a]]\n' "$BOOT" > "$D/ro.md"
mkt a gate-pending; gate a "$G1"
before=$(cat "$D/a.md")
HH="$HC" sa a
ok "$rc|$(cat "$D/a.md")" "3|$before" "S10h: on a serial note the credential asks (exit 3), nothing written"
has "$out" "ASK: a: $G1: $OFF" "S10h: … no class (a Leg never signs one)"

# S10i: the class is its own switch: a bad spend stamp errors only a slug that resolves the limit
s10 s10i
ORDER=$'- [[h]]\n- [[i]]' mkro "$BOOT"
mkt h gate-pending 'spend_approval_usd: fifty'; gate h "$G1" "$G2"
HH="$HC" sa h
ok "$rc|$(fm h status)" "0|status: in_progress" "S10i: a bad spend stamp beside credential gates alone: both signed, exit 0"
mkt i gate-pending 'spend_approval_usd: fifty'; gate i "$PROBE" "$G1"
before=$(cat "$D/i.md")
HH="$HC" sa i
ok "$rc|$(cat "$D/i.md")" "1|$before" "S10i: beside a spend gate the same stamp exits 1, the note byte-identical"
has "$out" "spend_approval_usd on [[i]] must be an integer >= 0" "S10i: … naming the stamp"

# ── S11: no spend gate under the line pauses a rollout (p37-4, ADR 0034's 2026-11-05 amendment) ──────────────────────
# The Verify: chorus-rollout-2026-11-02's probe gate, verbatim from Archive/chorus-a-steer-that-leads-with-a-local-
# command-tag-reads-lost.md:54 (` (approved 2026-11-03)` stripped), which the full reading refuses on the bare `4` of
# "Haiku 4.5" once "per the task note" is no rate: priced from its cap alone it signs at US$1. And its credential gate,
# verbatim from :55, signs as a declared test Login. HL holds `schema = 5`, the US$200 limit and `test_logins =
# ["dummy"]`; HLR holds `test_logins` under `schema = 4`, which is refused.
STEER="spend: live probe of a tag-led Steer into a running Turn (Haiku 4.5, CLI 2.1.314 and the day's pin, per the task note's 'Measure first') — cap 1 USD"
DUMMY='credential: the dummy Claude Login, to run that probe'
HL="$TMP/home-logins"; mkdir -p "$HL/.config/thread"
printf 'schema = 5\n\n[defaults]\nspend_approval_usd = 200\ntest_logins = ["dummy"]\n' > "$HL/.config/thread/rollouts.toml"
HLR="$TMP/home-logins-refused"; mkdir -p "$HLR/.config/thread"
printf 'schema = 4\n\n[defaults]\nspend_approval_usd = 200\ntest_logins = ["dummy"]\n' > "$HLR/.config/thread/rollouts.toml"
CAPONLY='cap-only pricing, the full reading refused:'
LOGIN_ANN="(approved $DATE under the standing approval: test Login dummy, from file:defaults)"
NO_LOGINS='no test Logins declared (set [defaults] test_logins in ~/.config/thread/rollouts.toml)'

# S11a: the Verify's spend gate signs at US$1 from its cap, exit 0, no ASK
scen s11a
mkro; mkt a gate-pending; gate a "$STEER"
HH="$H200" sa a
ok "$rc" 0 "S11a: the verbatim probe gate signs: exit 0"
hasnt "$out" "ASK:" "S11a: … and nothing asks"
has "$out" "a: gate approved under the standing approval: $STEER (exposure US\$1 of US\$200, file:defaults; $CAPONLY a number outside the cap clause: 4)" "S11a: the approval line names the cap-only pricing and the full reading's why"
ok "$(section a '## Approved gates')" "- $STEER (approved $DATE under the standing approval: total exposure US\$1, limit US\$200 from file:defaults)" "S11a: … annotated as any standing approval, total exposure US\$1"
ok "$(section ro '## Needs-you log')" "$(logl a 1 1 "$STEER")" "S11a: one Needs-you log line, US\$1"
ok "$(fm a status)" "status: in_progress" "S11a: it flips to in_progress"

# S11b: prose around a readable cap signs at the cap; a rate, plural, per-Login word, malformed amount, no cap, and an
# amount over the line all still ask; irreversible gates still ask; a per/each on the cap itself asks whatever follows
# it (`per GB`, `each for the images`: review round 1, never priced as a bare total). Since p48-4 a multiplier on the
# cap signs at its widest, and another currency prices at its ceiling rate (A$500 reads 586, over the line).
scen s11b
S11_SIGN=('spend: probe — cap 1 USD (Haiku 4.5)' 'spend: probe — cap 1 USD for the 3 probes' 'spend: soft probe — cap 1 USD')
S11_WHY=('unrecognised clause: (Haiku 4.5)' 'unrecognised clause: for the 3 probes' 'widening word outside the cap clause: soft')
S11_WIDE=('spend: probe — cap 1 USD x 3')
S11_ASK=('spend: probe, US$500 per run — cap 1 USD' 'spend: probe, US$5k per run — cap 1 USD'
  'spend: fast mode — cap 50 USD, per Login per month' 'spend: fast mode at US$2 per-Login — cap 5 USD'
  'spend: probe, A$500 of credits — cap 1 USD' 'spend: 3 runs — cap 500 USD' 'spend: probe — no cap' "$FAST"
  "irreversible: wipe the dummy Login's history" 'spend: egress — cap US$0.10 per GB'
  'spend: probes — cap US$5 each for the images')
S11_ASKWHY=("total exposure US\$501 is over the standing approval's US\$200 (file:defaults)"
  'malformed amount: US$5k' 'per-Login cap with no Login count' 'per-Login cap with no Login count'
  "total exposure US\$586 is over the standing approval's US\$200 (file:defaults)"
  "total exposure US\$500 is over the standing approval's US\$200 (file:defaults)"
  'no cap clause' 'per-Login cap with no Login count' 'not a spend gate' 'unrecognised clause: per GB'
  'unrecognised clause: each for the images')
ord=""; i=0
for g in "${S11_SIGN[@]}" "${S11_WIDE[@]}" "${S11_ASK[@]}"; do i=$((i + 1)); ord="$ord- [[g$i]]"$'\n'; done
ORDER="$ord" mkro
i=0; slugs=""
for g in "${S11_SIGN[@]}" "${S11_WIDE[@]}" "${S11_ASK[@]}"; do i=$((i + 1)); mkt "g$i" gate-pending; gate "g$i" "$g"; slugs="$slugs${slugs:+,}g$i"; done
HH="$H200" sa "$slugs"
ok "$rc" 3 "S11b: the readable caps sign, the rest ask: exit 3"
for k in 0 1 2; do
  has "$out" "g$((k + 1)): gate approved under the standing approval: ${S11_SIGN[$k]} (exposure US\$1 of US\$200, file:defaults; $CAPONLY ${S11_WHY[$k]})" "S11b: ${S11_SIGN[$k]} signs at US\$1 from its cap"
done
has "$out" "g4: gate approved under the standing approval: ${S11_WIDE[0]} (exposure US\$3 of US\$200, file:defaults; widest pricing, the cap-only reading refused: unrecognised clause: x 3)" "S11b: ${S11_WIDE[0]} signs at its widest, US\$3 (p48-4)"
for k in $(seq 0 $((${#S11_ASK[@]} - 1))); do
  has "$out" "ASK: g$((k + 5)): ${S11_ASK[$k]}: ${S11_ASKWHY[$k]}" "S11b: ${S11_ASK[$k]} asks (${S11_ASKWHY[$k]})"
done
ok "$(printf '%s\n' "$out" | grep -c '^ASK: ')" "${#S11_ASK[@]}" "S11b: one ASK per gate that cannot be signed"
ok "$(section ro '## Needs-you log' | wc -l | tr -d ' ')|$(section ro '## Needs-you log' | tail -1 | sed 's/.*month to date US\$\([0-9]*\) of.*/\1/')" "4|6" "S11b: four log lines, month to date US\$6 of the US\$200 line"

# S11c: the dummy Claude Login, a declared test Login, signs itself; a deny word, env key, credential noun, `@` or
# conjunction beside it, or another Login, asks (a second thing in plain prose with none of these is the residual
# tests/gated-inputs.test.mjs pins)
scen s11c
LIVE='credential: a live probe on the dummy Login'
L_ASK=('credential: the animately Login' 'credential: the Logins' 'credential: access to the dummy Claude Login'
  "credential: the dummy Login's OAuth token" 'credential: the dummy Claude Login and the live Stripe account'
  'credential: the dummy Claude Login and the Stripe test account' 'credential: the dummy Login and the GitHub PAT'
  "credential: the dummy Login and Lachy's Gmail" 'credential: the dummy Login, then sign in as lachy@animately.com')
L_WHY=('animately is not a declared test Login' 'more than one Login: Logins' 'deny word: access' 'deny word: OAuth'
  'deny word: live' 'another credential beside the Login: account' 'another credential beside the Login: PAT'
  'something joined to the Login: and' 'an address beside the Login: lachy@animately.com')
ORDER=$'- [[a]]\n- [[b]]\n- [[c]]' mkro
mkt a gate-pending; gate a "$DUMMY"
HH="$HL" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S11c: the verbatim dummy-Login gate signs: exit 0, in_progress"
ok "$(section a '## Approved gates')" "- $DUMMY $LOGIN_ANN" "S11c: … annotated as a declared test Login, from file:defaults"
has "$out" "a: gate approved under the standing approval: $DUMMY (test Login dummy, file:defaults) [written]" "S11c: … its approval line"
ok "$(section ro '## Needs-you log')" "" "S11c: … and no Needs-you log line (no spend, no month line)"
mkt b gate-pending; gate b "$DUMMY"
before=$(cat "$D/b.md")
HH="$H200" sa b
ok "$rc|$(cat "$D/b.md")" "3|$before" "S11c: with no test Logins declared (built-in []) it asks, nothing written"
has "$out" "ASK: b: $DUMMY: $NO_LOGINS" "S11c: … naming the key to set"
mkt c gate-pending; gate c "$LIVE"
HH="$HL" sa c
ok "$rc" 0 "S11c: a live probe on the dummy Login signs (live before probe, run or test is no deny word)"
ORDER=""; i=0
for g in "${L_ASK[@]}"; do i=$((i + 1)); ORDER="$ORDER- [[l$i]]"$'\n'; done
mkro; ORDER=""
i=0; slugs=""
for g in "${L_ASK[@]}"; do i=$((i + 1)); mkt "l$i" gate-pending; gate "l$i" "$g"; slugs="$slugs${slugs:+,}l$i"; done
before=$(cat "$D"/l*.md)
HH="$HL" sa "$slugs"
ok "$rc|$(cat "$D"/l*.md)" "3|$before" "S11c: every other Login shape asks, nothing written"
for k in $(seq 0 $((${#L_ASK[@]} - 1))); do
  has "$out" "ASK: l$((k + 1)): ${L_ASK[$k]}: ${L_WHY[$k]}" "S11c: ${L_ASK[$k]} asks (${L_WHY[$k]})"
done

# S11d: a bounced note asks, the Login gate included, naming the bounce
scen s11d
mkro; mkt a gate-pending; gate a "$DUMMY" "$STEER"
printf '\n%s\n\nbounced by the plan judge (ADR 0038): it still read these gates as unpriceable after one bounce\n' "$BOUNCE_H" >> "$D/a.md"
before=$(cat "$D/a.md")
HH="$HL" sa a
ok "$rc|$(cat "$D/a.md")" "3|$before" "S11d: a bounced note signs nothing (exit 3), nothing written"
has "$out" "ASK: a: $DUMMY: the plan judge bounced this plan (ADR 0038; its feedback is under $BOUNCE_H), so the standing approval signs none of its gates; the pricer reads: not a spend gate" "S11d: the Login gate asks, naming the bounce"
has "$out" "ASK: a: $STEER: the plan judge bounced this plan (ADR 0038; its feedback is under $BOUNCE_H), so the standing approval signs none of its gates; the pricer reads: exposure US\$1" "S11d: the cap-only gate asks too, its pricer reading its cap"

# S11e: a Leg: the test Logins are machine-wide, so a serial note (no Project root) signs the Login gate
scen s11e
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\n---\n\n## Queue\n\n- [[a]]\n' > "$D/ro.md"
mkt a gate-pending; gate a "$DUMMY"
HH="$HL" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S11e: on a serial note the dummy-Login gate signs"
ok "$(section a '## Approved gates')" "- $DUMMY $LOGIN_ANN" "S11e: … with the test-Login annotation"

# S11f: a refused rollouts.toml (test_logins under schema 4) is exit 1 for the Login gate's slug, nothing written
scen s11f
mkro; mkt a gate-pending; gate a "$DUMMY"
before=$(cat "$D/a.md")
HH="$HLR" sa a
ok "$rc|$(cat "$D/a.md")" "1|$before" "S11f: a refused file exits 1, nothing written"
has "$out" "ERROR: a: rollout settings refused: " "S11f: … the ERROR names the refusal"
has "$out" "rollout.test_logins is a schema-5 key but the file says schema = 4" "S11f: … and the raise remedy"

# S11g: a gate holding an env token and the word Login keeps the ADR 0063 class path
scen s11g
CLS_LOGIN='credential: test-mode STRIPE_SECRET (sk_test_) for the dummy Login'
mkro; mkt a gate-pending; gate a "$CLS_LOGIN"
HH="$HL" sa a
ok "$rc" 3 "S11g: an env-token gate naming a Login asks: exit 3"
has "$out" "ASK: a: $CLS_LOGIN: $OFF" "S11g: … with the class path's why, never the Login reading's"

# ── S12: a spend plainly under the limit never asks (p48-4, ADR 0034's 2026-11-13 amendment) ─────────────────────────
# The Verify: every spend gate under US$200 of thread-skill-rollout-2026-10-26 (p27-5's two) and of the 2026-11-03
# smart-slider rollout, verbatim from their archived notes' `## Approved gates`, ` (approved …)` stripped. They sign
# before p48-4 too (a regression pin), so none carries the widest suffix.
WIDEST='widest pricing, the cap-only reading refused:'
V27='spend: scored `claude plugin eval` runs through `make evals` on Opus model and judge with transcripts kept, one invocation per case: `make evals EVAL_ARGS="--case <name> --runs 3 --concurrency 3 --max-cost-usd 5 --trust-plugin --keep-temp --output-dir <scratch>/invN --report <scratch>/invN/report.html --json <scratch>/invN/run.json"` for handoff-ends-with-next, handoff-router-dispatch-skips-next and handoff-manual-dry-run, the same with `--runs 1` for handoff-fork-now, then at most one reserve re-run of one case after a B1/B2 fix — cap 15 USD'
V27R='spend: one scored `make evals` invocation of handoff-router-dispatch-skips-next at --runs 3 (Opus model and judge, --trust-plugin --keep-temp, scratch output) on the branch head, to score its amended grader — cap 3 USD'
VSS1='spend: AWS Cost Explorer API requests — cap 5 USD'
VSS2='spend: AWS CloudWatch Logs Insights queries and S3 reads for the caught-upload corpus and end-to-end timings — cap 10 USD'

# S12a: the Verify's four gates sign at US$20, 3, 5 and 10, exit 0
scen s12a
ORDER=$'- [[v1]]\n- [[v2]]\n- [[v3]]\n- [[v4]]' mkro
mkt v1 gate-pending; gate v1 "$V27"; mkt v2 gate-pending; gate v2 "$V27R"
mkt v3 gate-pending; gate v3 "$VSS1"; mkt v4 gate-pending; gate v4 "$VSS2"
HH="$H200" sa v1,v2,v3,v4
ok "$rc" 0 "S12a: the Verify's four gates sign: exit 0"
has "$out" "v1: gate approved under the standing approval: $V27 (exposure US\$20 of US\$200, file:defaults; $CAPONLY per/each outside the cap clause: per) [written]" "S12a: p27-5's gate signs at US\$20 from its cap"
has "$out" "v2: gate approved under the standing approval: $V27R (exposure US\$3 of US\$200, file:defaults; $CAPONLY a number outside the cap clause: 3) [written]" "S12a: p27-5's re-score signs at US\$3 from its cap"
has "$out" "v3: gate approved under the standing approval: $VSS1 (exposure US\$5 of US\$200, file:defaults) [written]" "S12a: smart-slider's US\$5 gate signs in full"
has "$out" "v4: gate approved under the standing approval: $VSS2 (exposure US\$10 of US\$200, file:defaults) [written]" "S12a: smart-slider's US\$10 gate signs in full"
hasnt "$out" "widest pricing" "S12a: … none priced at its widest"
ok "$(section ro '## Needs-you log' | wc -l | tr -d ' ')|$(section ro '## Needs-you log' | tail -1 | sed 's/.*month to date US\$\([0-9.]*\) of.*/\1/')" "4|38" "S12a: four log lines, month to date US\$38"

# S12b: the ruling's wordings sign at their widest; what the widest reading cannot read still asks (S11b pins the per-GB,
# no-cap and per-Login asks through all three readings)
scen s12b
W_SIGN=('spend: x — cap 10 USD for the runs; cap 5 USD for the judge' 'spend: x — cap US$40 to US$60'
  'spend: x — cap US$0.50 per call, at most 40 calls' 'spend: x — cap 30 AUD')
W_USD=(15 60 20 35.10)
W_WHY=('2 cap clauses' 'range: US$40 to US$60' 'unrecognised clause: per call' 'no cap clause')
W_ASK=('spend: x — cap TBD; last run cost US$10' 'spend: x — cap US$0.50 per call, at most 40 calls per day'
  'spend: x — cap US$1 per run, up to 10 runs across 3 models' 'spend: x — cap ~US$5')
W_ASKWHY=('no cap clause' 'unrecognised clause: per call' 'unrecognised clause: per run' 'no cap clause')
ord=""; i=0
for g in "${W_SIGN[@]}" "${W_ASK[@]}"; do i=$((i + 1)); ord="$ord- [[w$i]]"$'\n'; done
ORDER="$ord" mkro
i=0; slugs=""
for g in "${W_SIGN[@]}" "${W_ASK[@]}"; do i=$((i + 1)); mkt "w$i" gate-pending; gate "w$i" "$g"; slugs="$slugs${slugs:+,}w$i"; done
HH="$H200" sa "$slugs"
ok "$rc" 3 "S12b: the widest prices sign, the rest ask: exit 3"
for k in 0 1 2 3; do
  has "$out" "w$((k + 1)): gate approved under the standing approval: ${W_SIGN[$k]} (exposure US\$${W_USD[$k]} of US\$200, file:defaults; $WIDEST ${W_WHY[$k]}) [written]" "S12b: ${W_SIGN[$k]} signs at its widest, US\$${W_USD[$k]}"
  ok "$(section "w$((k + 1))" '## Approved gates')" "- ${W_SIGN[$k]} (approved $DATE under the standing approval: total exposure US\$${W_USD[$k]}, limit US\$200 from file:defaults)" "S12b: … annotated with its total exposure"
done
for k in 0 1 2 3; do
  has "$out" "ASK: w$((k + 5)): ${W_ASK[$k]}: ${W_ASKWHY[$k]}" "S12b: ${W_ASK[$k]} asks (${W_ASKWHY[$k]})"
done
ok "$(printf '%s\n' "$out" | grep -c '^ASK: ')" 4 "S12b: one ASK per gate the widest reading cannot read"
ok "$(section ro '## Needs-you log' | wc -l | tr -d ' ')|$(section ro '## Needs-you log' | tail -1 | sed 's/.*month to date US\$\([0-9.]*\) of.*/\1/')" "4|130.10" "S12b: four log lines, month to date US\$130.10"

# S12c: a bounced note signs none of them, the widest gate included, naming the pricer's widest reading
scen s12c
mkro; mkt a gate-pending; gate a "${W_SIGN[0]}"
printf '\n%s\n\nbounced by the plan judge (ADR 0038): it still read these gates as unpriceable after one bounce\n' "$BOUNCE_H" >> "$D/a.md"
before=$(cat "$D/a.md")
HH="$H200" sa a
ok "$rc|$(cat "$D/a.md")" "3|$before" "S12c: a bounced note signs nothing (exit 3), nothing written"
has "$out" "ASK: a: ${W_SIGN[0]}: the plan judge bounced this plan (ADR 0038; its feedback is under $BOUNCE_H), so the standing approval signs none of its gates; the pricer reads: exposure US\$15" "S12c: the split gate asks, its pricer reading US\$15"

# ── S13: a metered API key on file signs with its spend (p56-6, ADR 0063's 2026-11-26 amendment) ──────────────────────
# The Verify: chorus-p113-3's two gates, verbatim from Archive/chorus-p113-3-the-voice-says-pr.md:45-46 (their
# annotations stripped). Its repo is a clone whose origin is o/chorus; HM declares the two voice keys as metered keys
# (schema 9) beside the US$200 limit, HM0 the same keys with no spend_approval_usd anywhere (the built-in 0). The values
# are fakes in a temp file whose path holds no `)`; none may reach stdout, stderr or a note.
SP13="spend: sample synthesis of the candidate PR forms on the paid Cartesia and ElevenLabs engines, plus ElevenLabs Scribe speech-to-text of the samples — cap 3 USD"
CR13="credential: CARTESIA_API_KEY and ELEVENLABS_API_KEY, read from the environment or ~/.config/chorus/env (calibrate.py's \`load_keys\`) into the scratch sampler's process only; never printed, logged or written."
mkdir -p "$TMP/s13"
MSRC="$TMP/s13/chorus.env"
msrcok() { printf '%s\n' '# the voice engines' 'CARTESIA_API_KEY=sk_car_FAKE51cartesia' 'export ELEVENLABS_API_KEY="FAKE51elevenlabs"' > "$MSRC"; }
msrcok
METERED="metered_keys = { file = \"$MSRC\", keys = [{ name = \"CARTESIA_API_KEY\", service = \"Cartesia\" }, { name = \"ELEVENLABS_API_KEY\", service = \"ElevenLabs\" }] }"
HM="$TMP/home-metered"; mkdir -p "$HM/.config/thread"
printf 'schema = 9\n\n[defaults]\nspend_approval_usd = 200\n\n[repo."o/chorus"]\n%s   # the paid voice engines\n' "$METERED" > "$HM/.config/thread/rollouts.toml"
HM0="$TMP/home-metered-0"; mkdir -p "$HM0/.config/thread"
printf 'schema = 9\n\n[repo."o/chorus"]\n%s\n' "$METERED" > "$HM0/.config/thread/rollouts.toml"
SPANN13="(approved $DATE under the standing approval: total exposure US\$3, limit US\$200 from file:defaults)"
SPPART13='sample synthesis of the candidate PR forms on the paid Cartesia and ElevenLabs e …'
MANN13="(approved $DATE under the standing approval: metered key CARTESIA_API_KEY, ELEVENLABS_API_KEY present in $MSRC, class from file:repo, with its spend gate: $SPPART13)"
MDETAIL13="metered key CARTESIA_API_KEY, ELEVENLABS_API_KEY present in $MSRC, file:repo, with its spend gate: $SPPART13"
UNNAMED13='no spend gate on this task names Cartesia, ElevenLabs (a metered key signs only with its spend gate: name Cartesia, ElevenLabs in the task'"'"'s spend gate)'
UNSIGNED13='the spend gate naming Cartesia, ElevenLabs is not signed under the standing approval (a metered key signs only with a spend gate it signed)'
NOMODE='no test-mode, staging or sandbox word'
s13() { s10 "$1" "${2:-o/chorus}"; }
apg() {  # apg <slug> <line>... — append a `## Approved gates` section holding the lines
  local s="$1"; shift
  { printf '\n## Approved gates\n\n'; for l in "$@"; do printf '%s\n' "$l"; done; } >> "$D/$s.md"
}
mnovalue() { hasnt "$1" "FAKE" "$2: no metered key value printed or written"; }

# S13a: the Verify, at the US$200 limit: both gates sign, in their declared order, the credential riding the spend gate
s13 s13a
mkro; mkt a gate-pending; gate a "$SP13" "$CR13"
HH="$HM" sa a
ok "$rc" 0 "S13a: p113-3's spend and voice-key gates are both signed: exit 0"
ok "$(section a '## Approved gates')" "- $SP13 $SPANN13
- $CR13 $MANN13" "S13a: both in ## Approved gates, in declared order, the credential naming its one spend gate once"
has "$out" "a: gate approved under the standing approval: $CR13 ($MDETAIL13) [written]" "S13a: the approval line names the keys, the file, the source and the spend gate"
hasnt "$out" "ASK:" "S13a: nothing asks"
ok "$(section ro '## Needs-you log')" "$(logl a 3 3 "$SP13")" "S13a: one Needs-you log line, the spend gate's"
ok "$(fm a status)" "status: in_progress" "S13a: it flips to in_progress"
ok "$(events | tail -1 | python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(d["kind"], d["task"], d["standing"], d["gates"])')" "gate-signed a True 2" "S13a: the event is gate-signed, standing, 2 gates"
mnovalue "$out$(cat "$D/a.md" "$D/ro.md")" "S13a"
HH="$HM" sa a
ok "$rc|$(echo "$out" | grep -c '\[no-change\]')" "0|1" "S13a: a re-run on the signed note is [no-change]"

# S13b: the incident's state: the spend gate standing-signed on 20 Nov, the voice-key gate alone pending. It signs at
# the US$200 limit, at the built-in 0 and beside a bad spend stamp: a rider reads no limit
SPLINE13="- $SP13 (approved 2026-11-20 under the standing approval: total exposure US\$3, limit US\$200 from file:defaults)"
for row in "200|$HM|-" "0|$HM0|-" "stamp|$HM|spend_approval_usd: fifty"; do
  lbl="${row%%|*}"; rest="${row#*|}"; home="${rest%%|*}"; stamp="${rest#*|}"
  s13 "s13b-$lbl"
  mkro
  if [ "$stamp" = "-" ]; then mkt a gate-pending; else mkt a gate-pending "$stamp"; fi
  apg a "$SPLINE13"; gate a "$CR13"
  HH="$home" sa a
  ok "$rc|$(fm a status)" "0|status: in_progress" "S13b ($lbl): the voice-key gate signs alone: exit 0, in_progress"
  ok "$(section a '## Approved gates')" "$SPLINE13
- $CR13 $MANN13" "S13b ($lbl): … riding the earlier standing line"
  ok "$(section ro '## Needs-you log')" "" "S13b ($lbl): … with no Needs-you line"
  hasnt "$out" "ASK:" "S13b ($lbl): nothing asks"
done

# S13c: the credential listed before its spend gate still rides it, signed in the same pass; the order is kept
s13 s13c
mkro; mkt a gate-pending; gate a "$CR13" "$SP13"
HH="$HM" sa a
ok "$rc" 0 "S13c: the credential before its spend gate: both signed, exit 0"
ok "$(section a '## Approved gates')" "- $CR13 $MANN13
- $SP13 $SPANN13" "S13c: … in their declared order"
ok "$(echo "$out" | grep 'gate approved' | cut -c1-40 | tr '\n' '|')" "a: gate approved under the standing appr|a: gate approved under the standing appr|" "S13c: two approval lines"
has "$(echo "$out" | grep -m1 'gate approved')" "$CR13" "S13c: … the credential's printed first"

# S13d: what asks, the credential left pending, each with its exact why
s13 s13d
OTHER13='spend: a probe on Replicate — cap 3 USD'
OVER13='spend: sample synthesis on the paid Cartesia and ElevenLabs engines — cap 300 USD'
d13() {  # d13 <slug> <label> <expected why> [home] — the slug's voice-key gate asks with that why
  HH="${4:-$HM}" sa "$1"
  ok "$rc" 3 "S13d: $2: exit 3"
  has "$out" "ASK: $1: $CR13: $3" "S13d: $2: the ASK says why"
  ok "$(section "$1" '## Gated inputs (awaiting sign-off)' | grep -c 'CARTESIA_API_KEY')" 1 "S13d: $2: the credential stays pending"
}
ORDER=$'- [[n1]]\n- [[n2]]\n- [[n3]]\n- [[n4]]\n- [[n5]]' mkro
mkt n1 gate-pending; gate n1 "$CR13"
before=$(cat "$D/n1.md")
d13 n1 "no spend gate" "$UNNAMED13"
ok "$(cat "$D/n1.md")" "$before" "S13d: no spend gate: nothing written"
mkt n2 gate-pending; gate n2 "$OTHER13" "$CR13"
d13 n2 "a spend gate naming another service" "$UNNAMED13"
ok "$(section n2 '## Approved gates' | grep -c Replicate)" 1 "S13d: … the other service's spend gate signs alone"
mkt n3 gate-pending; gate n3 "$OVER13" "$CR13"
d13 n3 "the spend gate over the limit" "$UNSIGNED13"
has "$out" "ASK: n3: $OVER13: total exposure US\$300 is over the standing approval's US\$200 (file:defaults)" "S13d: … the spend gate asks with its own why"
mkt n4 gate-pending; gate n4 "$SP13" "$CR13"
d13 n4 "the standing approval off (built-in 0), both pending, no earlier signed spend line" "$UNSIGNED13" "$HM0"
has "$out" "ASK: n4: $SP13: standing approval off (built-in 0): set [defaults] spend_approval_usd in ~/.config/thread/rollouts.toml" "S13d: … the spend gate asks with its off why"
ok "$(section n4 '## Approved gates')" "" "S13d: … and nothing is signed"
mkt n5 gate-pending; apg n5 "- $SP13 (approved 2026-11-20)"; gate n5 "$CR13"
d13 n5 "a spend gate signed by hand only" "$UNSIGNED13"
s13 s13d-month
mkro
printf '\n## Needs-you log\n\n%s\n' "$(SL 2026-10-03 p0 199 199 200 file:defaults 'spend: p0 — cap 199 USD')" >> "$D/ro.md"
mkt a gate-pending; gate a "$SP13" "$CR13"
d13 a "the spend gate past the month line" "$UNSIGNED13"
has "$out" "ASK: a: $SP13: this month's (2026-10) standing approvals would reach US\$202 with this gate, past the US\$200 month line (file:defaults)" "S13d: … the spend gate asks with its month why"
s13 s13d-file
ORDER=$'- [[k1]]\n- [[k2]]\n- [[u1]]\n- [[u2]]\n- [[p1]]\n- [[b1]]\n- [[r1]]' mkro
printf '%s\n' 'CARTESIA_API_KEY=sk_car_FAKE51cartesia' > "$MSRC"
mkt k1 gate-pending; gate k1 "$SP13" "$CR13"
d13 k1 "a key missing from the file" "ELEVENLABS_API_KEY is not set in $MSRC"
rm -f "$MSRC"
mkt k2 gate-pending; gate k2 "$CR13"
before=$(cat "$D/k2.md")
d13 k2 "the file missing" "$MSRC is not a regular file"
ok "$(cat "$D/k2.md")" "$before" "S13d: the file missing: nothing written"
msrcok
U1='credential: CARTESIA_API_KEY and OPENAI_API_KEY for the voice probe'
U2='credential: CARTESIA_API_KEY and the Stripe secret key for the voice probe'
P1='credential: CARTESIA_API_KEY for the production voice probe'
mkt u1 gate-pending; gate u1 "$SP13" "$U1"
mkt u2 gate-pending; gate u2 "$SP13" "$U2"
mkt p1 gate-pending; gate p1 "$SP13" "$P1"
HH="$HM" sa u1,u2,p1
ok "$rc" 3 "S13d: an undeclared key, another service and a production word ask: exit 3"
has "$out" "ASK: u1: $U1: OPENAI_API_KEY is not a declared metered key" "S13d: an undeclared env key beside a declared one asks, naming it"
has "$out" "ASK: u2: $U2: Stripe is not the declared service of a key it names" "S13d: another service's key beside a declared one asks (the guard)"
has "$out" "ASK: p1: $P1: deny word: production" "S13d: a production word asks"
mkt b1 gate-pending; gate b1 "$SP13" "$CR13"
printf '\n%s\n\nbounced by the plan judge (ADR 0038): it still read these gates as unpriceable after one bounce\n' "$BOUNCE_H" >> "$D/b1.md"
before=$(cat "$D/b1.md")
HH="$HM" sa b1
ok "$rc|$(cat "$D/b1.md")" "3|$before" "S13d: a bounced note signs nothing (exit 3), nothing written"
has "$out" "ASK: b1: $CR13: the plan judge bounced this plan (ADR 0038; its feedback is under $BOUNCE_H), so the standing approval signs none of its gates; the pricer reads: not a spend gate" "S13d: … the voice-key gate names the bounce"
mkt r1 gate-pending; gate r1 "$SP13" "$CR13"
before=$(cat "$D/r1.md" "$D/ro.md")
HH="$HM" sa r1 --dry-run
ok "$rc|$(cat "$D/r1.md" "$D/ro.md")" "0|$before" "S13d: --dry-run exits 0 and writes nothing"
has "$out" "r1: gate approved under the standing approval: $CR13 ($MDETAIL13) (dry-run)" "S13d: … and says what it would sign"
mnovalue "$out" "S13d"

# S13e: no metered keys (no repo table, another repo's table, a serial note): today's ASK, byte-identical
s13 s13e
HMO="$TMP/home-metered-other"; mkdir -p "$HMO/.config/thread"
printf 'schema = 9\n\n[repo."o/other"]\n%s\n' "$METERED" > "$HMO/.config/thread/rollouts.toml"
mkro; mkt a gate-pending; gate a "$CR13"
for h in "$H200" "$HMO"; do
  before=$(cat "$D/a.md")
  HH="$h" sa a
  ok "$rc|$(cat "$D/a.md")" "3|$before" "S13e: no metered keys for this repo ($h): exit 3, nothing written"
  ok "$(echo "$out" | grep '^ASK:')" "ASK: a: $CR13: $NOMODE" "S13e: … today's ASK, byte-identical"
done
s13 s13e-serial
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\n---\n\n## Queue\n\n- [[a]]\n' > "$D/ro.md"
mkt a gate-pending; gate a "$SP13" "$CR13"
HH="$HM" sa a
ok "$rc" 3 "S13e: on a serial note the voice-key gate asks: exit 3"
ok "$(echo "$out" | grep '^ASK:')" "ASK: a: $CR13: $NOMODE" "S13e: … a Leg resolves no repo table, so today's ASK"

# S13f: a refused rollouts.toml (metered_keys under schema 8) is exit 1 for the slug, nothing written (its spend gate
# reads the limit; the voice-key gate alone would ask, as S10e's row e does)
s13 s13f
HMR="$TMP/home-metered-refused"; mkdir -p "$HMR/.config/thread"
printf 'schema = 8\n\n[repo."o/chorus"]\n%s\n' "$METERED" > "$HMR/.config/thread/rollouts.toml"
mkro; mkt a gate-pending; gate a "$SP13" "$CR13"
before=$(cat "$D/a.md" "$D/ro.md")
HH="$HMR" sa a
ok "$rc|$(cat "$D/a.md" "$D/ro.md")" "1|$before" "S13f: a refused file exits 1, nothing written"
has "$out" "ERROR: a: rollout settings refused: " "S13f: … the ERROR names the refusal"
has "$out" "rollout.metered_keys is a schema-9 key but the file says schema = 8" "S13f: … and the raise remedy"

# S13g: both classes declared: S10a's two test-credential gates still sign on the class path
s10 s13g
HBOTH="$TMP/home-both"; mkdir -p "$HBOTH/.config/thread"
printf 'schema = 9\n\n[repo."Animately/optimizer"]\n%s\nmetered_keys = { file = "%s", keys = [{ name = "CARTESIA_API_KEY", service = "Cartesia" }] }\n' "$CLASS" "$MSRC" > "$HBOTH/.config/thread/rollouts.toml"
mkro "$BOOT"; mkt a gate-pending; gate a "$G1" "$G2"
HH="$HBOTH" sa a
ok "$rc" 0 "S13g: both classes declared, p8-1's gates sign: exit 0"
ok "$(section a '## Approved gates')" "- $G1 $ANN1
- $G2 $ANN2" "S13g: … each with the test-credential annotation"

# ── S14: a spend gate that names no amount goes back once, then to sign-off (p56-7, ADR 0034's 2026-11-29 amendment) ──
# The task's Verify through S8's engine driver: the judge bounces `spend: x — no cap` (its `exposure -` prints null) on
# both rounds. Before p56-7 the cap backstop made that a climbing `changes`, plan-blocked; now it is gate-pending.
NOCAP='spend: x — no cap'
scen s14
mkro; mkt a in_progress
s8row a yes "$NOCAP" > "$TMP/s14.json"
ok "$(q "$(cat "$TMP/s14.json")" '[d["tasks"][0]["status"], d["tasks"][0]["gatedInputs"], d["tasks"][0]["climbs"]]')" "[\"gate-pending\",[\"$NOCAP\"],[]]" "S14: bounced on both rounds, the engine row is gate-pending with no climb"
rec "$TMP/s14.json"
ok "$(fm a status)|$(section a '## Gated inputs (awaiting sign-off)')|$(section a "$BOUNCE_H" | head -1 | cut -c1-37)" "status: gate-pending|- $NOCAP|bounced by the plan judge (ADR 0038):" "S14: reconciled gate-pending, the gate pending, the bounce section written"
sa a
ok "$rc" 3 "S14: --standing on the bounced note exits 3"
has "$out" "ASK: a: $NOCAP: the plan judge bounced this plan (ADR 0038; its feedback is under $BOUNCE_H), so the standing approval signs none of its gates; the pricer reads: no cap clause" "S14: … an ASK naming the bounce and the pricer's null reading"
hasnt "$out" "gate approved under the standing approval" "S14: … and signs nothing"
out=$(python3 "$SCRIPT" approve-gates --tasks a --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1); rc=$?
ok "$rc|$(fm a status)|$(section a "$BOUNCE_H")" "0|status: in_progress|" "S14: Lachy's sign-off flips it to in_progress and removes the bounce section"

# ── S15: a pending list that names no gate kind is re-planned, never asked (p59-2, ADR 0013's 2026-12-03 amendment) ──
# p47-16's stop (2026-11-28): a plan's feedback map, `- **Round 1**` …, read as gates. The engine no longer makes such a
# stop from plan text, but an agent's own kindless stop still can: the standing approval sends it back plan-blocked,
# and the existing Automatic retry re-plans it. The gate-pending notes are made by the real reconcile from a hand-written
# row, so the Run record holds its real stage-`gate` set-aside line.
KL1='**Round 1**'; KL2='**Round 2**'
s15row() {  # s15row <slug> <line>... — a gate-pending result row whose gatedInputs are the lines, at $TMP/s15-<slug>.json
  local s="$1"; shift
  python3 -c 'import json,sys; g=sys.argv[2:]; print(json.dumps({"rolloutSlug":"ro","tasks":[{"slug":sys.argv[1],"scope":"cross-cutting","status":"gate-pending","prUrl":"","gatedInputs":g,"blockerDiagnosis":"gated inputs await human sign-off (a declared gate always pauses — ADR 0008):\n" + "\n".join("- " + x for x in g)}]}))' "$s" "$@" > "$TMP/s15-$s.json"
}
restamp() { python3 -c 'import re,sys; p=sys.argv[1]; t=open(p).read(); t=re.sub(r"(?m)^owner: .*\n", "", t); t=re.sub(r"(?m)^status: .*$", "status: in_progress\nowner: lead-1", t, count=1); open(p, "w").write(t)' "$D/$1.md"; }
s15pend() { restamp "$1"; s15row "$1" "$KL1" "$KL2"; rec "$TMP/s15-$1.json"; }   # in_progress with an owner, then gate-pending
s15ar() { out=$(HOME="$HE" python3 "$SCRIPT" auto-retry --tasks "$1" --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW" 2>&1); rc=$?; }
runsha() { sed -n "s/^<!-- run $2 end sha=\([0-9a-f]*\) -->$/\1/p" "$D/$1.md"; }
REPLAN="re-plan: none of its 2 pending line(s) names a gate kind (spend, credential, irreversible), so there is nothing to sign -> status plan-blocked"
KA_REASON='re-plan: none of the pending gated inputs names a gate kind, so there is nothing to sign (ADR 0013).'

# S15a: the route and its retry
scen s15a
ORDER='- [[ka]]' mkro; mkt ka in_progress 'owner: lead-1'; s15pend ka
ok "$(fm ka status)|$(section ka '## Gated inputs (awaiting sign-off)')" "status: gate-pending|- $KL1
- $KL2" "S15a: the real reconcile set it gate-pending on the two lines"
sa0=$(events | grep '"task":"ka"' | grep -c '"kind":"set-aside"')
ok "$sa0" 1 "S15a: … with one set-aside line in the Run record"
sa ka
ok "$rc|$out" "0|ka: $REPLAN [written]" "S15a: --standing exits 0 with its re-plan: line"
FB=$(section ka '## Plan-blocked feedback')
ok "$(fm ka status)|$(section ka '## Gated inputs (awaiting sign-off)')|$(section ka '## Approved gates')" "status: plan-blocked||" "S15a: plan-blocked, no pending section, no approval"
ok "$(printf '%s\n' "$FB" | grep -c '^### Run ')|$(printf '%s\n' "$FB" | sed -n 2p)" "1|$KA_REASON" "S15a: one run under Plan-blocked feedback, opening the fixed reason"
has "$FB" '"spend:", "credential:" or "irreversible:"' "S15a: … naming the three kinds"
has "$FB" "nested two or more spaces under its gate" "S15a: … the nesting remedy"
has "$FB" "- $KL1" "S15a: … and the first pending line"
has "$FB" "- $KL2" "S15a: … and the second"
ok "$(section ro '## Needs-you log')" "" "S15a: the rollout note gains no Needs-you log line"
ok "$(events | grep '"task":"ka"' | grep -c '"kind":"gate-signed"')|$(events | grep '"task":"ka"' | grep -c '"kind":"set-aside"')" "0|1" "S15a: the Run record gains no gate-signed and no second set-aside line"
J=$(nxt)
ok "$(q "$J" '[[e for e in d["setAside"] if e["slug"] == "ka"], d["awaitingSignOff"]]')" '[[{"setAsideAt":"run","slug":"ka","status":"plan-blocked"}],[]]' "S15a: next sets it aside at its run, never awaiting sign-off"
R1=$(runsha ka 1)
s15ar ka
ok "$rc|$out" "0|ka: auto-retry 1/2 (plan; feedback $R1) plan-blocked->in_progress [written]" "S15a: the real auto-retry re-plans it, at stage plan, on run 1's sha"
L=$(events | tail -1)
has "$L" '"kind":"auto-retry"' "S15a: the Run record's last line is the auto-retry"
has "$L" '"stage":"plan"' "S15a: … at stage plan"
ok "$(fm ka status)|$(fm ka handed_back | cut -d: -f1)" "status: in_progress|handed_back" "S15a: the note is handed back in_progress"
ok "$(q "$(nxt --running '')" 'd["restart"]')" '["ka"]' "S15a: next lists it in restart"

# S15c: the repeat (S15a's note, the same lines again): no second run, and auto-retry refuses the same feedback
s15pend ka
ok "$(fm ka status)" "status: gate-pending" "S15c: the same lines reconcile gate-pending again"
sa ka
ok "$rc|$out" "0|ka: $REPLAN [written]" "S15c: --standing re-plans it again"
ok "$(section ka '## Plan-blocked feedback' | grep -c '^### Run ')|$(runsha ka 1)|$(fm ka auto_retry_sha)" "1|$R1|auto_retry_sha: $R1" "S15c: still one run, its sha the auto_retry_sha"
s15ar ka
ok "$rc" 1 "S15c: auto-retry refuses the repeat (exit 1)"
has "$out" "not auto-retryable: same feedback as the block last re-entered: the lead takes it out" "S15c: … as the same feedback, the take-out's"
ok "$(fm ka status)" "status: plan-blocked" "S15c: … the note stays plan-blocked, never gate-pending"

# S15b: p47-16's shape: an earlier plan-block, retried by the real verb, then a stop on lines that name no kind
scen s15b
ORDER='- [[kb]]' mkro; mkt kb in_progress 'owner: lead-1'
python3 -c 'import json; print(json.dumps({"rolloutSlug":"ro","tasks":[{"slug":"kb","scope":"cross-cutting","status":"plan-blocked","prUrl":"","blockerDiagnosis":"plan not approved after 2 rounds. Accumulated reviewer feedback:\nRound 1: name the callers"}]}))' > "$TMP/s15-kb0.json"
rec "$TMP/s15-kb0.json"
s15ar kb
ok "$rc|$(fm kb auto_retries_used)|$(fm kb auto_retry_sha)" "0|auto_retries_used: 1|auto_retry_sha: $(runsha kb 1)" "S15b: the first plan-block is retried by the real verb"
s15pend kb
sa kb
ok "$rc|$(fm kb status)" "0|status: plan-blocked" "S15b: the kindless stop is re-planned"
R2=$(runsha kb 2)
ok "$([ -n "$R2" ] && [ "auto_retry_sha: $R2" != "$(fm kb auto_retry_sha)" ] && echo differs)" "differs" "S15b: … as Run 2, its sha other than auto_retry_sha"
s15ar kb
ok "$rc|$out" "0|kb: auto-retry 2/2 (plan; feedback $R2) plan-blocked->in_progress [written]" "S15b: auto-retry re-plans it 2/2 on Run 2's sha"

# S15d-j: dry-run, the four guards, a refused settings file, and Lachy's bare sign-off
scen s15d
ORDER=$'- [[kd]]\n- [[ke]]\n- [[kf]]\n- [[kh]]\n- [[ki]]\n- [[kj]]' mkro
mkt kd in_progress 'owner: lead-1'; s15pend kd
before=$(cat "$D/kd.md")
sa kd --dry-run
ok "$rc|$out|$(cat "$D/kd.md")" "0|kd: $REPLAN (dry-run)|$before" "S15d: --dry-run prints the line and writes nothing"
mkt ke gate-pending; gate ke 'spend: image API — cap 70 USD' "$KL1"
before=$(cat "$D/ke.md")
sa ke
ok "$rc|$(cat "$D/ke.md")" "3|$before" "S15e: a spend gate beside a kindless line keeps today's ASK (exit 3), nothing written"
has "$out" "ASK: ke: $KL1:" "S15e: … the kindless line asks"
hasnt "$out" "re-plan:" "S15e: … and nothing is re-planned"
mkt kf gate-pending 'pr: https://github.com/o/r/pull/9'; gate kf "$KL1" "$KL2"
before=$(cat "$D/kf.md")
sa kf
ok "$rc|$(cat "$D/kf.md")" "3|$before" "S15f: with a pr: (no plan to redo) it keeps today's ASK, nothing written"
has "$out" "ASK: kf: $KL1:" "S15f: … each line asks"
mkt kh gate-pending; gate kh "$KL1"; printf '\n%s\n\nbounced by the plan judge (ADR 0038): x\n' "$BOUNCE_H" >> "$D/kh.md"
before=$(cat "$D/kh.md")
sa kh
ok "$rc|$(cat "$D/kh.md")" "3|$before" "S15h: a bounced note keeps today's ASK, nothing written"
has "$out" "ASK: kh: $KL1: the plan judge bounced this plan" "S15h: … naming the bounce"
mkt ki gate-pending; gate ki "$KL1" "$KL2"
HH="$HR" sa ki
ok "$rc|$out|$(fm ki status)" "0|ki: $REPLAN [written]|status: plan-blocked" "S15i: a refused rollouts.toml still re-plans (it reads no setting)"
mkt kj in_progress 'owner: lead-1'; s15pend kj
out=$(python3 "$SCRIPT" approve-gates --tasks kj --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1); rc=$?
ok "$rc|$(fm kj status)|$(section kj '## Approved gates')" "0|status: in_progress|- $KL1 (approved $DATE)
- $KL2 (approved $DATE)" "S15j: Lachy's bare sign-off still signs such lines, as today"
scen s15g
ORDER='- [[kg]]' mkro 'shape: serial'; mkt kg gate-pending; gate kg "$KL1" "$KL2"
before=$(cat "$D/kg.md")
sa kg
ok "$rc|$(cat "$D/kg.md")" "3|$before" "S15g: on a serial chain's note it keeps today's ASK, nothing written"
has "$out" "ASK: kg: $KL1:" "S15g: … each line asks"

# ── S16: a month set to cross the spend line is asked before the run (p60-3, ADR 0034's 2026-12-03 amendment) ──────
# unfinished-rollout.py spend-ahead, read-only, before schedule writes a note: this month's signings on the line the run's
# unstamped tasks will sign against, plus what its spend tasks could add, and the one question when the two cross it.
# December 2026 (NOW16); H600 holds `[defaults] spend_approval_usd = 600`, Lachy's 26 Nov line.
NOW16=2026-12-03T09:00:00Z
DATE16=2026-12-03
H600="$TMP/home600"; mkdir -p "$H600/.config/thread"; printf '[defaults]\nspend_approval_usd = 600\n' > "$H600/.config/thread/rollouts.toml"
B50='spend: replicate probe — cap 50 USD'
B100='spend: replicate credits — cap 100 USD'
ledl() {  # ledl <slug> <x> <m> [source] [day] [month] — a standing Needs-you log line (December unless named)
  printf -- '- %s-%sT10:00+00:00 [[%s]] signed under the standing approval: US$%s (month to date US$%s of US$600, %s): spend: %s — cap %s USD' \
    "${6:-2026-12}" "${5:-02}" "$1" "$2" "$3" "${4:-file:defaults}" "$1" "$2"
}
mkledger() {  # mkledger <line>... — the archived dated rollout note whose ## Needs-you log holds the lines
  mkdir -p "$D/Archive/Rollouts"
  { printf -- '---\ntags: [task, rollout]\nstatus: done\n---\n\n## Queue\n\n- [[x]]\n\n## Needs-you log\n\n'
    for l in "$@"; do printf '%s\n' "$l"; done; } > "$D/Archive/Rollouts/x-rollout-2026-12-01.md"
}
mkrank() {  # mkrank <slug>[:<kind>+<kind>]... — the Pre-flight's rank.json, each row's gates
  python3 - "$D/rank.json" "$@" <<'PY'
import json, sys
rows = [{"slug": a.partition(":")[0], "gates": [g for g in a.partition(":")[2].split("+") if g]} for a in sys.argv[2:]]
json.dump({"schema": 1, "tasks": rows, "runs": [], "decisions": [], "orient": [], "unpark": []}, open(sys.argv[1], "w"))
PY
}
spa() {  # spa <tasks> [extra args] — spend-ahead over $D; $out (stdout), $err (stderr), $rc
  local t="$1"; shift
  out=$(HOME="${HH16:-$H600}" python3 "$UNFINISHED" spend-ahead --rank "$D/rank.json" --tasks "$t" --tasks-dir "$D" --now "$NOW16" "$@" 2>"$TMP/spa.err"); rc=$?
  err=$(cat "$TMP/spa.err")
}
sums() { find "$D" -name '*.md' -type f | sort | xargs cat | shasum; }
subst() {  # subst <slug> <regex> <replacement> — one in-place edit of the note, its first match
  python3 -c 'import re, sys; p = sys.argv[1]; t = open(p).read(); open(p, "w").write(re.sub(sys.argv[2], sys.argv[3], t, count=1, flags=re.M))' \
    "$D/$1.md" "$2" "$3"
}
pend() { subst "$1" '^status: open$' 'status: gate-pending'; }
relink() { local r="$1"; shift; for s in "$@"; do subst "$s" '^rollout: .*$' "rollout: \"[[$r]]\""; done; }
applyrec() {  # applyrec — $out's record[] written as step 7 writes it: the stamp below status:, the bullet in its section
  printf '%s' "$out" | python3 -c '
import json, re, sys
for r in json.load(sys.stdin)["record"]:
    p = "%s/%s.md" % (sys.argv[1], r["slug"])
    t = open(p).read()
    t = re.sub(r"^(status: .*)$", lambda m: "%s\nspend_approval_usd: %d" % (m.group(1), r["spend_approval_usd"]), t, count=1, flags=re.M)
    open(p, "w").write(t.rstrip("\n") + "\n\n## Decisions (asked ahead %s)\n\n%s\n" % (sys.argv[2], r["line"]))' "$D" "$DATE16"
}
dated() {  # dated <slug> — this scenario's rollout note under a dated name the ledger reads (RO and RONOTE set too)
  mkro; mv "$D/ro.md" "$D/$1.md"; RO="$1"; RONOTE="$D/$1.md"
}
mkab() {  # task a (prose US$100) and task b (a pending cap-50 spend bullet), both open and graded spend
  mkt a open; printf '\nIt needs about US$100 of Replicate credits.\n' >> "$D/a.md"
  mkt b open; gate b "$B50"
  mkrank a:spend b:spend
}

# S16a: the Verify: US$520 signed and a run that could add US$150 asks once, the record built for step 7
scen s16a
mkab; mkledger "$(ledl z1 300 300)" "$(ledl z2 220 520)"
before=$(sums)
spa a,b
ok "$rc|$err" "0|" "S16a: exit 0, nothing on stderr"
ok "$(q "$out" '[d["ask"], d["month"], d["line"], d["signed"], d["add"], d["total"], d["grant"]]')" '[true,"2026-12",{"limit":600,"source":"file:defaults"},520,150,670,1200]' "S16a: US\$520 signed plus US\$150 is US\$670, over the US\$600 line: asked"
ok "$(q "$out" '[[t["slug"], t["usd"], t["how"], t["stamp"], t["covered"]] for t in d["tasks"]]')" '[["a",100,"amounts",600,true],["b",50,"gates",600,true]]' "S16a: a reads its prose's US\$100, b its gate's US\$50"
ok "$(q "$out" '[len(d["questions"]), d["questions"][0]["header"], d["questions"][0]["multiSelect"], [o["label"] for o in d["questions"][0]["options"]]]')" '[1,"Month line",false,["Go past the line for these tasks","Keep the line"]]' "S16a: one question, its two options, no multi-select"
Q16=$(q "$out" 'd["questions"][0]["question"]')
has "$Q16" "December 2026's standing approvals look set to cross the US\$600 month line (file:defaults). Signed so far: US\$520. This run could add US\$150: [[a]] US\$100 (the amounts its note names), [[b]] US\$50 (its spend gate). Together: US\$670." "S16a: the question names the month, the line, the signed, each task and the total"
ok "${Q16##*). }" "Together: US\$670.\"" "S16a: … and ends on the total (the JSON string's closing quote), asking for no Note"
hasnt "$Q16" "(Recommended)" "S16a: no recommendation"
YES16=$(q "$out" 'd["questions"][0]["options"][0]["description"]')
for p in 'a spend it can price on its own month line' 'up to US$600 a spend and US$600 a month' 'up to US$1200 this month across them' 'still reaches you mid-run' 'until it lands'; do
  has "$YES16" "$p" "S16a: the yes says what it signs: $p"
done
hasnt "$YES16" "no further question" "S16a: the yes never promises no further question"
hasnt "$YES16" "with no stop" "S16a: … nor a run with no stop"
ok "$(q "$out" '[[r["slug"], r["spend_approval_usd"]] for r in d["record"]]')" '[["a",600],["b",600]]' "S16a: record[] stamps each counted task at the line"
RA=$(q "$out" 'd["record"][0]["line"]')
for p in 'This task was counted at US$100 (the amounts its note names)' 'up to 600 USD a gate and a month (spend_approval_usd)' "never this task's budget"; do
  has "$RA" "$p" "S16a: a's record line: $p"
done
has "$(q "$out" 'd["record"][1]["line"]')" 'counted at US$50 (its spend gate)' "S16a: b's record line"
has "$(q "$out" 'd["statement"]')" "Month line: December 2026 US\$520 signed of the US\$600 line (file:defaults); this run could add US\$150, together US\$670: asked." "S16a: the statement"
ok "$(sums)" "$before" "S16a: the read wrote nothing"

# S16b: his yes written as step 7 writes it: asked once, then no spend stop, and the shared line stays at US$520
applyrec
spa a,b
ok "$(q "$out" '[d["ask"], d["tasks"], [s["why"] for s in d["skipped"]]]')" '[false,[],["its own limit (the month-line answer'"'"'s, asked 2026-12-03)","its own limit (the month-line answer'"'"'s, asked 2026-12-03)"]]' "S16b: re-read, both skipped as the month-line answer's: never asked again"
dated p-rollout-2026-12-02
relink p-rollout-2026-12-02 a b
pend a; gate a "$B100"; pend b
sa a,b --now "$NOW16" --date "$DATE16"
ok "$rc" 0 "S16b: approve-gates --standing signs both: exit 0"
hasnt "$out" "ASK:" "S16b: … with no ASK (no spend stop)"
ok "$(section p-rollout-2026-12-02 '## Needs-you log' | sed 's/^.*(month to date/(month to date/; s/):.*$/)/')" "(month to date US\$100 of US\$600, task)
(month to date US\$50 of US\$600, task)" "S16b: each signing is on its own task-tagged month line"
RO=""; RONOTE=""
mkt c open; gate c "$B100"; mkrank c:spend
spa c
ok "$(q "$out" '[d["ask"], d["signed"], d["otherLines"]]')" '[true,520,{"named":150,"shared":0,"tags":[],"total":150}]' "S16b: a third task reads the shared line still at US\$520, the US\$150 shown apart"
has "$(q "$out" 'd["questions"][0]["question"]')" "Another US\$150 is signed this month outside this line: US\$150 on limits you named for a task or a rollout." "S16b: … and the question says so"

# S16c: the control: the same two gate-pending notes with no month-line stamp ask mid-run
scen s16c
dated p-rollout-2026-12-02
mkt a gate-pending; gate a "$B100"; mkt b gate-pending; gate b "$B50"
mkledger "$(ledl z1 300 300)" "$(ledl z2 220 520)"
HH="$H600" sa a,b --now "$NOW16" --date "$DATE16"
ok "$rc" 3 "S16c: unstamped, a's US\$100 asks: exit 3"
has "$out" "ASK: a: $B100: this month's (2026-12) standing approvals would reach US\$620 with this gate, past the US\$600 month line (file:defaults)" "S16c: … past the US\$600 month line, mid-run"
RO=""; RONOTE=""

# S16d: the same run on US$300 signed asks nothing; the standing approval signs both on the shared line
scen s16d
mkab; mkledger "$(ledl z1 300 300)"
spa a,b
ok "$(q "$out" '[d["ask"], d["signed"], d["add"], d["questions"], d["record"]]')" '[false,300,150,[],[]]' "S16d: US\$300 plus US\$150 stays under: no question, no record"
has "$(q "$out" 'd["statement"]')" "this run could add US\$150: under the line, nothing asked." "S16d: the statement"
dated p-rollout-2026-12-02
relink p-rollout-2026-12-02 a b
pend a; gate a "$B100"; pend b
HH="$H600" sa a,b --now "$NOW16" --date "$DATE16"
ok "$rc" 0 "S16d: approve-gates --standing signs both: exit 0"
has "$out" "(exposure US\$100 of US\$600, file:defaults)" "S16d: … on the shared line"
RO=""; RONOTE=""

# S16e: the window pin (CLAUDE.md's review rule 2): last month's lines, a line outside the section and an undated note's
# add nothing; an untagged line of this month adds to signed (fails closed) and nothing to otherLines
scen s16e
mkab
mkledger "$(ledl z1 520 520)" "$(ledl z2 400 400 file:defaults 20 2026-11)" "$(ledl z3 400 400 task 25 2026-11)" \
  "$(ledl z4 400 400 file:repo 28 2026-11)" \
  '- 2026-12-02T11:00+00:00 [[z5]] signed under the standing approval: US$10 (hand-written): spend: z5 — cap 10 USD'
{ printf -- '---\ntags: [task, rollout]\nstatus: done\n---\n\n## Notes\n\n%s\n\n## Needs-you log\n\n' "$(ledl y1 300 300)"; } > "$D/Archive/Rollouts/y-rollout-2026-12-01.md"
{ printf -- '---\ntags: [task, rollout]\nstatus: done\n---\n\n## Needs-you log\n\n%s\n' "$(ledl w1 300 300 file:repo)"; } > "$D/Archive/w-rollout.md"
spa a,b
ok "$(q "$out" '[d["signed"], d["otherLines"]]')" '[530,{"named":0,"shared":0,"tags":[],"total":0}]' "S16e: only this month's section lines count: 520 tagged plus 10 untagged; nothing outside the window"

# S16f: a task whose grade names no spend is skipped, its note's US$900 unread; one already running is skipped
scen s16f
mkt c open; printf '\nIt talks about US$900 of credits.\n' >> "$D/c.md"; mkt d in_progress; gate d "$B50"
mkrank c:credential d:spend
spa c,d
ok "$(q "$out" '[d["ask"], d["tasks"], d["skipped"]]')" '[false,[],[{"slug":"c","why":"no spend gate recorded"},{"slug":"d","why":"not queued (running)"}]]' "S16f: skipped with their whys"
has "$(q "$out" 'd["statement"]')" "this run holds no spend its grades name: nothing asked." "S16f: the statement"

# S16g: a gate naming no amount counts at the line, so US$100 signed plus it asks
scen s16g
mkt a open; gate a 'spend: some API — no cap'; mkrank a:spend; mkledger "$(ledl z1 100 100)"
spa a
ok "$(q "$out" '[d["ask"], d["add"], [[t["usd"], t["unpriced"], t["stamp"], t["words"]] for t in d["tasks"]]]')" '[true,600,[[600,1,600,"its gate names no amount, so the line'"'"'s US$600"]]]' "S16g: counted at US\$600: 100 + 600 asks"

# S16h: exactly at the line does not ask (inclusive, as covered() is)
scen s16h
mkt b open; gate b "$B50"; mkrank b:spend; mkledger "$(ledl z1 550 550)"
spa b
ok "$(q "$out" '[d["ask"], d["total"]]')" '[false,600]' "S16h: 550 + 50 is exactly 600: nothing asked"

# S16h2: signed already above the line and no task counted asks nothing: a run with no spend puts no sign-off
scen s16h2
mkt c open; mkrank c:credential
mkledger '- 2026-12-02T11:00+00:00 [[z1]] signed under the standing approval: US$650 (hand-written): spend: z1 — cap 650 USD'
spa c
ok "$(q "$out" '[d["ask"], d["signed"], d["tasks"], d["questions"], d["record"]]')" '[false,650,[],[],[]]' "S16h2: US\$650 signed of US\$600 and nothing counted: no question, no record"
has "$(q "$out" 'd["statement"]')" "US\$650 signed of the US\$600 line (file:defaults); this run holds no spend its grades name: nothing asked." "S16h2: the statement"

# S16i: the built-in 0 is off: nothing asked, and the statement says so
scen s16i
mkab
HH16="$HE" spa a,b
ok "$(q "$out" '[d["ask"], d["line"], d["statement"]]')" '[false,{"limit":0,"source":"built-in"},"Month line: standing approval off (built-in 0): every spend gate reaches you mid-run; nothing asked."]' "S16i: off at the built-in 0"

# S16j: what cannot be read exits 1 with one stderr line and no question; --repo with --rollout is usage
scen s16j
mkab; mkledger "$(ledl z1 300 300)"
HH16="$HR" spa a,b
ok "$rc|$out|$(printf '%s\n' "$err" | wc -l | tr -d ' ')" "1||1" "S16j: a refused rollouts.toml: exit 1, no stdout, one stderr line"
has "$err" "rollout settings refused" "S16j: … naming it"
spa a,nope
ok "$rc|$out" "1|" "S16j: a --tasks slug with no note: exit 1, no stdout"
has "$err" "[[nope]]" "S16j: … naming it"
printf '\377\376 not utf-8\n' > "$D/u-rollout-2026-12-02.md"
spa a,b
ok "$rc|$out" "1|" "S16j: an unreadable dated rollout note: exit 1, no stdout"
has "$err" "u-rollout-2026-12-02.md" "S16j: … naming it"
spa a,b --repo "$D/repo" --rollout ro
ok "$rc|$out" "2|" "S16j: --repo with --rollout is usage: exit 2"

# S16k: a join: --rollout reads that rollout's own stamp and its own line; every task skipped still prints the line
scen s16k
mkro 'spend_approval_usd: 100'; mv "$D/ro.md" "$D/k-rollout-2026-12-02.md"
printf '\n## Needs-you log\n\n%s\n' "$(ledl k1 30 30 rollout)" >> "$D/k-rollout-2026-12-02.md"
mkledger "$(ledl z1 500 500)"
mkt b open; gate b "$B50"; mkrank b:spend
spa b --rollout k-rollout-2026-12-02
ok "$(q "$out" '[d["line"], d["signed"], d["ask"], d["otherLines"]["shared"]]')" '[{"limit":100,"source":"rollout"},30,false,500]' "S16k: the rollout's own US\$100 line, its own US\$30 signed, the shared line apart"
mkt b open 'spend_approval_usd: 200'
spa b --rollout k-rollout-2026-12-02
ok "$rc|$(q "$out" '[d["line"], d["tasks"], d["ask"], d["skipped"][0]["why"]]')" '0|[{"limit":100,"source":"rollout"},[],false,"its own limit (named)"]' "S16k (4b): every task skipped: exit 0, the line still printed"
has "$(q "$out" 'd["statement"]')" "Month line: December 2026 US\$30 signed of the US\$100 line (rollout); this run holds no spend its grades name: nothing asked." "S16k (4b): … with its statement"

# S16m: the serial limit: with neither flag the read resolves [defaults], the line a Leg's serial note signs on
scen s16m
HM="$TMP/home-repo100"; mkdir -p "$HM/.config/thread"
printf '[defaults]\nspend_approval_usd = 600\n\n[repo."o/r"]\nspend_approval_usd = 100\n' > "$HM/.config/thread/rollouts.toml"
( unset $(git rev-parse --local-env-vars 2>/dev/null)
  git init -q "$D/repo" && git -C "$D/repo" remote add origin "https://github.com/o/r" )
mkt b open; gate b "$B50"; mkrank b:spend
HH16="$HM" spa b --repo "$D/repo"
ok "$(q "$out" 'd["line"]')" '{"limit":100,"source":"file:repo"}' "S16m: --repo reads the repo table"
HH16="$HM" spa b
ok "$(q "$out" 'd["line"]')" '{"limit":600,"source":"file:defaults"}' "S16m: neither flag reads [defaults]"
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\n---\n\n## Queue\n\n- [[b]]\n' > "$D/s-rollout-2026-12-02.md"
relink s-rollout-2026-12-02 b; pend b
HH="$HM" RONOTE="$D/s-rollout-2026-12-02.md" sa b --now "$NOW16" --date "$DATE16"
ok "$rc" 0 "S16m: the serial note, with no Project root, signs it: exit 0"
has "$out" "(exposure US\$50 of US\$600, file:defaults)" "S16m: … on the same [defaults] line"

# S16n: an amount above the line for one task: a priced gate is stamped at its amount; prose stays at the line
scen s16n
mkt x open; gate x 'spend: the big batch — cap 900 USD'
mkt y open; printf '\nIt needs about US$900 of credits.\n' >> "$D/y.md"
mkrank x:spend y:spend
spa x,y
ok "$(q "$out" '[[t["slug"], t["usd"], t["stamp"], t["covered"]] for t in d["tasks"]]')" '[["x",900,900,true],["y",900,600,false]]' "S16n: x stamped at its US\$900, y at the line, not covered"
Q16=$(q "$out" 'd["questions"][0]["question"]')
has "$Q16" "[[x]] US\$900 (its spend gate; above US\$600 for one task: a yes signs it up to US\$900)" "S16n (a): the raised task"
has "$Q16" "a yes covers US\$600 of it, so its spend may still reach you mid-run" "S16n (b): the task a yes does not cover"
has "$(q "$out" 'd["questions"][0]["options"][0]["description"]')" "(for [[x]], US\$900)" "S16n: the yes names the raised stamp"
applyrec
dated p-rollout-2026-12-02
relink p-rollout-2026-12-02 x y
pend x; pend y; gate y 'spend: the batch — cap 900 USD'
sa x --now "$NOW16" --date "$DATE16"
ok "$rc" 0 "S16n (a): x's US\$900 signs on its own line: exit 0"
has "$out" "(exposure US\$900 of US\$900, task)" "S16n (a): … under its task stamp"
sa y --now "$NOW16" --date "$DATE16"
has "$out" "ASK: y: spend: the batch — cap 900 USD: total exposure US\$900 is over the standing approval's US\$600 (task)" "S16n (b): y's US\$900 gate still asks, as the question said"
RO=""; RONOTE=""

# S16o and S16p: his named ceiling counts at its amount; past the line it is asked, the record keeping his ceiling
scen s16o
mkt n open
printf '\n## Decisions (asked ahead 2026-12-01)\n\n- Spend: Lachy approved up to 50 USD total exposure for this task at /thread:schedule (summed across Logins, a recurring cap counted per month).\n' >> "$D/n.md"
mkrank n:spend; mkledger "$(ledl z1 520 520)"
spa n
ok "$(q "$out" '[d["ask"], d["add"], d["tasks"][0]["how"], d["tasks"][0]["words"]]')" '[false,50,"named","the limit you named for it"]' "S16o: his named US\$50 counts: 570, under"
mkledger "$(ledl z1 580 580)"
spa n
ok "$(q "$out" '[d["ask"], d["total"]]')" '[true,630]' "S16p: on US\$580 signed it asks"
has "$(q "$out" 'd["record"][0]["line"]')" "counted at US\$50 (the ceiling Lachy named for it, which still caps the task)" "S16p: the record keeps his ceiling"

# S16q: another shared line's signing is shown apart, named by its tag, and never in signed
scen s16q
mkab; mkledger "$(ledl z1 520 520)" "$(ledl r1 40 40 file:repo)"
spa a,b
ok "$(q "$out" '[d["signed"], d["otherLines"]]')" '[520,{"named":0,"shared":40,"tags":["file:repo"],"total":40}]' "S16q: file:repo's US\$40 apart"
has "$(q "$out" 'd["questions"][0]["question"]')" "Another US\$40 is signed this month outside this line: US\$40 on the settings' file:repo line." "S16q: … named in the question"

# S16r: the two stamps apart: a stamp equal to its Month line bullet is the answer's record; any other stamp is named
scen s16r
ML='- Month line: Lachy answered "Go past the line for these tasks" at /thread:schedule (December 2026: US$520 signed of the US$600 line, file:defaults; this run set to add US$150). This task was counted at US$100 (the amounts its note names). Its spend gates sign on its own month line up to 600 USD a gate and a month (spend_approval_usd): that is the sign-off ceiling, never this task'"'"'s budget, so the plan'"'"'s Cap stays what the work needs.'
mkt r1 open 'spend_approval_usd: 600'; printf '\n## Decisions (asked ahead 2026-12-01)\n\n%s\n' "$ML" >> "$D/r1.md"
mkt r2 open 'spend_approval_usd: 900'; printf '\n## Decisions (asked ahead 2026-12-01)\n\n%s\n' "$ML" >> "$D/r2.md"
mkt r3 open 'spend_approval_usd: 600'
mkrank r1:spend r2:spend r3:spend
spa r1,r2,r3
ok "$(q "$out" '[s["why"] for s in d["skipped"]]')" '["its own limit (the month-line answer'"'"'s, asked 2026-12-01)","its own limit (named)","its own limit (named)"]' "S16r: only the stamp equal to its bullet reads as the month-line answer's"

# ── G1-G4: gate-pricer, the plan judge's pricer path for one call (ADR 0038) ─────────────────────────
GI="$(cd "$HERE/../../_shared/scripts" && pwd -P)/gated_inputs.py"
gp() {  # gp <home> <slugs> — gate-pricer; $out (stdout), $err (stderr), $rc
  local h="$1" t="$2"
  out=$(HOME="$h" python3 "$SCRIPT" gate-pricer --tasks "$t" --rollout "$D/ro.md" --tasks-dir "$D" 2>"$TMP/gp.err"); rc=$?
  err=$(cat "$TMP/gp.err")
}
scen g1
mkro; mkt a open; mkt b in_progress
before=$(cat "$D/ro.md" "$D/a.md" "$D/b.md"); ev=$(events | wc -l | tr -d ' ')
gp "$H50" a,b
ok "$rc|$err" "0|" "G1: exit 0, nothing on stderr"
ok "$(printf '%s\n' "$out" | wc -l | tr -d ' ')" 2 "G1: one JSON line per slug"
ok "$(q "$(printf '%s\n' "$out" | head -1)" '[d["slug"], d["limit"], d["source"], d["why"], sorted(d)]')" '["a",50,"file:defaults","",["gatePricer","limit","slug","source","why"]]' "G1: on at 50 from file:defaults, the keys"
gpath=$(q "$(printf '%s\n' "$out" | head -1)" 'd["gatePricer"]')
ok "$gpath" "\"$GI\"" "G1: gatePricer is the plugin's gated_inputs.py"
case "$GI" in /*/gated_inputs.py) [ -f "$GI" ] && echo "ok   - G1: an absolute path to an existing file" || { echo "FAIL - G1: $GI is no file"; fail=1; } ;; *) echo "FAIL - G1: $GI not absolute"; fail=1 ;; esac
ok "$(cat "$D/ro.md" "$D/a.md" "$D/b.md")|$(events | wc -l | tr -d ' ')" "$before|$ev" "G1: it writes nothing and records nothing"
scen g2
mkro; mkt a open
gp "$HE" a
ok "$rc" 0 "G2: the built-in 0 exits 0"
ok "$(q "$out" '[d["gatePricer"], d["limit"], d["source"], d["why"]]')" '["",0,"built-in","standing approval off (built-in 0)"]' "G2: off, gatePricer \"\""
scen g3
mkro; mkt a open 'spend_approval_usd: 0'
gp "$H50" a
ok "$(q "$out" '[d["gatePricer"], d["limit"], d["source"], d["why"]]')" '["",0,"task","standing approval off (task 0)"]' "G3: a task stamp of 0 turns it off for that task"
scen g4
mkro; mkt a open 'spend_approval_usd: fifty'; mkt b open
gp "$H50" a
ok "$rc|$out" "1|" "G4: a bad stamp exits 1 with no stdout"
has "$err" "ERROR: a: spend_approval_usd on [[a]] must be an integer >= 0" "G4: … and an ERROR line naming it"
gp "$HR" b
ok "$rc|$out" "1|" "G4: a refused rollouts.toml exits 1 with no stdout"
has "$err" "ERROR: b: rollout settings refused" "G4: … and an ERROR line"
sed -i.bak 's/^rollout: .*/rollout: "[[other]]"/' "$D/b.md" && rm -f "$D/b.md.bak"
gp "$H50" b
ok "$rc|$out" "1|" "G4: a task of another rollout exits 1 with no stdout"
has "$err" "its rollout: is" "G4: … naming its rollout"
gp "$H50" nope
ok "$rc|$out" "1|" "G4: a missing note exits 1 with no stdout"

# ── Q1: only gate-pending tasks and their queued dependants remain ───────────────────────────────────
scen q1
ORDER=$'- [[g]]\n- [[d]]\n- [[e]]\n- [[m]]\n- [[x]]' mkro
mkt g gate-pending 'owner: lead-1'; gate g "spend: fast mode — cap US\$50 per Login per month across 3 Logins"
mkt d open 'depends-on: ["[[g]]"]'
mkt m merged 'merged_into: "[[g]]"'
mkt e open 'depends-on: ["[[m]]"]'
mkt x done
J=$(nxt)
ok "$(q "$J" 'd["halt"]')" '"awaiting-sign-off"' "Q1: the verdict is awaiting-sign-off, never stuck"
ok "$(q "$J" 'd["awaitingSignOff"]')" '[{"slug":"g","why":"gate-pending"},{"slug":"d","why":"depends on [[g]]"},{"slug":"e","why":"depends on [[g]]"}]' "Q1: awaitingSignOff names the gate and both dependants (one through a folded member)"

# ── Q2: any other set-aside keeps `stuck` ────────────────────────────────────────────────────────────
scen q2
ORDER=$'- [[g]]\n- [[r]]' mkro
mkt g gate-pending; gate g "$CRED"
mkt r review-blocked 'pr: https://github.com/o/r/pull/9'
J=$(nxt)
ok "$(q "$J" '[d["halt"], d["awaitingSignOff"]]')" '["stuck",[]]' "Q2: gate-pending plus review-blocked is stuck"
mkt r review 'pr: https://github.com/o/r/pull/9'
printf '\n## Race log\n\n- 2026-10-14T08:00+00:00 [[r]] RACE: merged as an unverified combination\n' >> "$D/ro.md"
J=$(nxt)
ok "$(q "$J" '[d["halt"], d["awaitingSignOff"]]')" '["race",[]]' "Q2: gate-pending plus a RACE hold is not awaiting sign-off (the RACE holds the lane: halt race)"
ORDER=$'- [[g]]\n- [[r]]' mkro
mkt r blocked
printf '\n## Blocker diagnosis\n\n### Run 1 (2026-10-14T08:00+00:00)\n\nUNVERIFIED: the merge was never re-verified\n\n<!-- run 1 end sha=000000000000 -->\n' >> "$D/r.md"
J=$(nxt)
ok "$(q "$J" '[d["halt"], d["awaitingSignOff"], [h["kind"] for h in d["raceHold"]]]')" '["stuck",[],["UNVERIFIED"]]' "Q2: gate-pending plus an UNVERIFIED is not awaiting sign-off"
Q2=$D

# ── Q3: await-sign-off stamps the sign-off pause ─────────────────────────────────────────────────────
D="$TMP/q1"; echo "== q3"
ok "$(python3 "$UNFINISHED" running --tasks-dir "$D")" "running ro" "Q3: before the pause the rollout reads as running (primary hold)"
aso
ok "$rc" 0 "Q3: await-sign-off exits 0"
ok "$(fm ro paused)|$(fm ro paused_for)" "paused: 2026-10-14T09:00+00:00|paused_for: sign-off" "Q3: paused: and paused_for: sign-off"
ok "$(section ro '## Pause log')" "- 2026-10-14T09:00+00:00 awaiting sign-off: [[g]] (gate-pending), [[d]] (depends on [[g]]), [[e]] (depends on [[g]]): sign off, then /thread:execute [[ro]]" "Q3: the Pause log line names every waiting task"
has "$(events)" '"kind":"paused","mode":"sign-off"' "Q3: the Run record holds paused mode=sign-off"
before=$(cat "$D/ro.md")
aso
ok "$rc|$(cat "$D/ro.md")" "0|$before" "Q3: a re-run is a no-op"
has "$out" "[no-change]" "Q3: … and says [no-change]"
ok "$(python3 "$UNFINISHED" running --tasks-dir "$D")" "none" "Q3: afterwards the rollout no longer reads as running"
D="$Q2"
before=$(cat "$D/ro.md")
aso
ok "$rc|$(cat "$D/ro.md")" "1|$before" "Q3: on a stuck rollout it exits 1 and writes nothing"
has "$out" "is not awaiting sign-off" "Q3: … and says why"

# ── Q4: status reports pausedFor ─────────────────────────────────────────────────────────────────────
D="$TMP/q1"; echo "== q4"
ok "$(q "$(st)" '[d["paused"], d["pausedFor"]]')" '["2026-10-14T09:00+00:00","sign-off"]' "Q4: status reports pausedFor sign-off"
scen q4-hard
mkro 'paused: 2026-10-14T08:00+00:00'; mkt a open
ok "$(q "$(st)" 'd["pausedFor"]')" 'null' "Q4: a hard pause has no pausedFor"

# ── Q5: re-entry ──────────────────────────────────────────────────────────────────────────────────────
D="$TMP/q1"; echo "== q5"
before=$(cat "$D/ro.md"); ev=$(events | grep -c '"resumed"')
cpz
ok "$rc|$(cat "$D/ro.md")" "3|$before" "Q5: clear-pause under a sign-off pause with the gate unsigned exits 3, both stamps kept"
ok "$out" "STILL-AWAITING: [[g]]: spend: fast mode — cap US\$50 per Login per month across 3 Logins" "Q5: it prints each pending gate"
ok "$(events | grep -c '"resumed"')" "$ev" "Q5: no resumed is recorded"
out=$(python3 "$SCRIPT" approve-gates --tasks g --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1)
cpz
ok "$rc|$(fm ro paused)|$(fm ro paused_for)" "0|<none>|<none>" "Q5: once signed, clear-pause exits 0 and removes both stamps"
has "$(events)" '"resumed"' "Q5: … and records resumed"
J=$(HOME="$HE" python3 "$SCRIPT" next --rollout "$D/ro.md" --tasks-dir "$D" --now "$NOW" --dry-run --running "")
ok "$(q "$J" 'd["restart"]')" '["g"]' "Q5: next --running \"\" restarts the signed task"
scen q5-raise
mkro; mkt g gate-pending; gate g "spend: fast mode — cap US\$50 per Login per month across 3 Logins"
HR2="$TMP/home-raise"; mkdir -p "$HR2/.config/thread"; printf '[defaults]\nspend_approval_usd = 50\n' > "$HR2/.config/thread/rollouts.toml"
HH="$HR2" sa g
ok "$rc" 3 "Q5: at 50 the standing approval asks"
aso
ok "$rc|$(fm ro paused_for)" "0|paused_for: sign-off" "Q5: the sign-off pause stands"
printf '[defaults]\nspend_approval_usd = 200\n' > "$HR2/.config/thread/rollouts.toml"
HH="$HR2" sa g
ok "$rc|$(fm g status)" "0|status: in_progress" "Q5: raised to 200, Reinstate's standing approval signs it"
cpz
ok "$rc|$(fm ro paused)|$(fm ro paused_for)" "0|<none>|<none>" "Q5: then clear-pause clears the sign-off pause"
scen q5-hard
mkro 'paused: 2026-10-14T08:00+00:00'; mkt a open
cpz
ok "$rc|$(fm ro paused)" "0|<none>" "Q5: a hard pause with no paused_for clears exactly as before"
has "$out" "pause cleared" "Q5: … with its message"

# ── S17: a read-only read with a declared read key is never a gate (p72-3, ADR 0063's 2026-12-20 amendment) ──────────
# The Verify: the 16 Dec gate, verbatim from the task note. HRK declares POSTHOG_PERSONAL_API_KEY as a `[defaults]` read
# key (schema 11) with no spend_approval_usd (the built-in 0: a read key reads no limit); its value is a fake in a temp
# file and may reach no output or note. The stub gh lets `unfinished-rollout.py stops` read the stop's key.
RK17='credential: read PostHog project 79817 with the key already on this Mac (POSTHOG_PERSONAL_API_KEY), read-only, aggregate counts only, for this task'
mkdir -p "$TMP/s17"
RKF="$TMP/s17/rk.env"; printf 'POSTHOG_PERSONAL_API_KEY=phx_FAKE72posthog\n' > "$RKF"
RKLINE="read_keys = { file = \"$RKF\", keys = [{ name = \"POSTHOG_PERSONAL_API_KEY\", service = \"PostHog\" }] }"
HRK="$TMP/home-read"; mkdir -p "$HRK/.config/thread"; printf 'schema = 11\n\n[defaults]\n%s\n' "$RKLINE" > "$HRK/.config/thread/rollouts.toml"
GH17="$TMP/s17/gh"; printf '#!/bin/sh\necho %s\n' "'{\"state\":\"CLOSED\",\"url\":\"https://github.com/o/r/pull/7\"}'" > "$GH17"; chmod +x "$GH17"
K17=1e017fc92970   # _pass_mark_key("gate", RK17), as the Stops pass reads it
RKANN17="(approved $DATE under the standing approval: read key POSTHOG_PERSONAL_API_KEY present in $RKF, read-only, from file:defaults)"
RKDETAIL17="read key POSTHOG_PERSONAL_API_KEY present in $RKF, read-only, file:defaults"
CLR="$THREAD_EVENTS_DIR/cleared.jsonl"
clines() { [ -f "$CLR" ] && wc -l < "$CLR" | tr -d ' ' || echo 0; }
stops17() { HOME="$HRK" python3 "$UNFINISHED" stops --tasks-dir "$D" --now "$NOW" --gh-bin "$GH17" 2>/dev/null; }
rr17() { out=$(HOME="$HRK" python3 "$SCRIPT" "$@" --tasks-dir "$D" --now "$NOW" --gh-bin "$GH17" 2>&1); rc=$?; }
rknovalue() { hasnt "$1" "FAKE" "$2: no read key value printed or written"; }

# S17a: the Verify: the stop's key is the pass's; the standing approval signs it with no ASK, one Cleared for you pair
scen s17a
mkro 'projects: ["[[Demo]]"]'; mkt a gate-pending; gate a "$RK17"
ok "$(q "$(stops17)" '[(x["task"], x["key"]) for x in d["stops"]]')" "[[\"a\",\"$K17\"]]" "S17a: the Stops pass lists the stop under key $K17"
N0=$(clines)
HH="$HRK" sa a
ok "$rc|$(fm a status)" "0|status: in_progress" "S17a: the 16 Dec gate is signed at the built-in 0: exit 0, in_progress"
ok "$(section a '## Approved gates')" "- $RK17 $RKANN17" "S17a: the Approved gates bullet names the read key, its file and source"
has "$out" "a: gate approved under the standing approval: $RK17 ($RKDETAIL17) [written]" "S17a: the approval line"
hasnt "$out" "ASK:" "S17a: nothing asks"
ok "$(section ro '## Needs-you log')" "" "S17a: no Needs-you log line (no limit, no month line)"
ok "$(( $(clines) - N0 ))" 2 "S17a: one Cleared for you pair"
ok "$(tail -2 "$CLR" | python3 -c 'import json,sys
for l in sys.stdin:
    d = json.loads(l)
    print(d["act"], d.get("of"), d["key"], d["home"], d["route"], d["stage"], d["stopKind"], d["stopTask"], d["stopRollout"], d["project"], d["text"] == sys.argv[1], d["ruling"], d["where"], sep="|")' "$RK17")" \
  "began|signed|$K17|a|read-key|run|credential|a|ro|Demo|True|Yes, never ask for read-only reads|~/.config/thread/rollouts.toml read_keys (file:defaults)
signed|None|$K17|a|read-key|run|credential|a|ro|Demo|True|Yes, never ask for read-only reads|~/.config/thread/rollouts.toml read_keys (file:defaults)" \
  "S17a: began (of signed) then signed, each with the key, route, stage, stop, ruling and where"
has "$(tail -1 "$CLR")" '"undo":"none: ' "S17a: … the closing line's undo is a none: sentence"
rknovalue "$out$(cat "$D/a.md" "$D/ro.md" "$CLR")" "S17a"
HH="$HRK" sa a
ok "$rc|$(echo "$out" | grep -c '\[no-change\]')|$(( $(clines) - N0 ))" "0|1|2" "S17a: a re-run is [no-change], no second pair"

# S17h: a cut after the save: the closing line dropped, the stop reads unrecorded, stands false; --finish writes it again
S17A=$D
DUE0=$(q "$(stops17)" 'd["due"]')
DROP=$(python3 -c 'import sys
p = sys.argv[1]; ls = open(p).read().splitlines(); print(ls.pop()); open(p, "w").write("\n".join(ls) + "\n")' "$CLR")
J=$(stops17)
ok "$(q "$J" '[(u["home"], u["of"], u["stands"]) for u in d["unrecorded"]]')|$(( $(q "$J" 'd["due"]') - DUE0 ))" '[["a","signed",false]]|1' \
  "S17h: the cut closing line is unrecorded, stands false, counted in due"
rr17 stops-record --finish --key "$K17" --home a
ok "$rc|$(python3 -c 'import json, sys; a, b = json.loads(sys.argv[1]), json.loads(open(sys.argv[2]).read().splitlines()[-1]); [x.pop(k) for x in (a, b) for k in ("ts", "host")]; print(a == b)' "$DROP" "$CLR")" \
  "0|True" "S17h: --finish writes the dropped line again, every field but ts and host"
before=$(cat "$CLR"); rr17 stops-record --finish --key "$K17" --home a
ok "$rc|$(cat "$CLR")" "0|$before" "S17h: a second --finish is no change"
# S17h2: a planted began for a gate no `## Approved gates` line holds stands true, and --finish refuses it
python3 -c 'import json, sys
p = sys.argv[1]; b = json.loads(open(p).read().splitlines()[-2])
b.update(key="aaaaaaaaaaaa", text=b["text"] + " and write the cohort")
open(p, "a").write(json.dumps(b, separators=(",", ":")) + "\n")' "$CLR"
ok "$(q "$(stops17)" '[(u["key"], u["stands"]) for u in d["unrecorded"]]')" '[["aaaaaaaaaaaa",true]]' "S17h2: a began whose gate was never signed stands true"
before=$(cat "$CLR"); rr17 stops-record --finish --key aaaaaaaaaaaa --home a
ok "$rc|$(cat "$CLR")" "1|$before" "S17h2: … and --finish refuses it, nothing written"

# S17b-d: a second act, no read keys, the key missing from its file: each asks with its why, nothing written
RKNONE="$TMP/s17/none.env"; printf 'OTHER_KEY=x\n' > "$RKNONE"
HRK0="$TMP/home-read-missing"; mkdir -p "$HRK0/.config/thread"
printf 'schema = 11\n\n[defaults]\nread_keys = { file = "%s", keys = [{ name = "POSTHOG_PERSONAL_API_KEY", service = "PostHog" }] }\n' "$RKNONE" > "$HRK0/.config/thread/rollouts.toml"
NORK='no read keys declared (set read_keys in [defaults] or a [repo."owner/name"] table of ~/.config/thread/rollouts.toml, on his ruling)'
for row in "b|$HRK|$RK17 and write the cohort|it names a second act (and write)" "c|$HE|$RK17|$NORK" \
  "d|$HRK0|$RK17|POSTHOG_PERSONAL_API_KEY is not set in $RKNONE"; do
  lbl="${row%%|*}"; rest="${row#*|}"; home="${rest%%|*}"; rest="${rest#*|}"; g="${rest%%|*}"; why="${rest#*|}"
  scen "s17$lbl"; mkro; mkt a gate-pending; gate a "$g"
  before=$(cat "$D/a.md" "$D/ro.md"); N0=$(clines)
  HH="$home" sa a
  ok "$rc|$(cat "$D/a.md" "$D/ro.md")|$(( $(clines) - N0 ))" "3|$before|0" "S17$lbl: exit 3, nothing written, no Cleared for you line"
  ok "$(echo "$out" | grep '^ASK:')" "ASK: a: $g: $why" "S17$lbl: the ASK names its why"
done
# S17c2: any other credential keeps the class reading's why, byte-identical, with read keys declared
scen s17c2; mkro; mkt a gate-pending; gate a "$KEYCRED"
HH="$HRK" sa a
ok "$rc|$(echo "$out" | grep '^ASK:')" "3|ASK: a: $KEYCRED: $NOMODE" "S17c2: another credential asks at the class reading's why"

# S17e: a serial note (no Project root): a Leg resolves [defaults], so the [defaults] read key signs
scen s17e
printf -- '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nshape: serial\n---\n\n## Queue\n\n- [[a]]\n' > "$D/ro.md"
mkt a gate-pending; gate a "$RK17"
HH="$HRK" sa a
ok "$rc|$(fm a status)|$(section a '## Approved gates')" "0|status: in_progress|- $RK17 $RKANN17" "S17e: on a serial note the [defaults] read key signs"

# S17f: --dry-run prints the would-sign line and writes nothing, no Cleared for you line
scen s17f; mkro; mkt a gate-pending; gate a "$RK17"
before=$(cat "$D/a.md" "$D/ro.md"); N0=$(clines)
HH="$HRK" sa a --dry-run
ok "$rc|$(cat "$D/a.md" "$D/ro.md")|$(( $(clines) - N0 ))" "0|$before|0" "S17f: a dry run exits 0, the note and Cleared for you unchanged"
has "$out" "a: gate approved under the standing approval: $RK17 ($RKDETAIL17) (dry-run)" "S17f: … with the would-sign line"

# S17g: a refused rollouts.toml (read_keys over two lines): the read gate asks with the refusal, its slug exits 1
scen s17g; mkro; mkt a gate-pending; gate a "$RK17"
HRKR="$TMP/home-read-refused"; mkdir -p "$HRKR/.config/thread"
printf 'schema = 11\n\n[defaults]\nread_keys = { file = "%s", keys = [\n  { name = "POSTHOG_PERSONAL_API_KEY", service = "PostHog" }] }\n' "$RKF" > "$HRKR/.config/thread/rollouts.toml"
before=$(cat "$D/a.md" "$D/ro.md"); N0=$(clines)
HH="$HRKR" sa a
ok "$rc|$(cat "$D/a.md" "$D/ro.md")|$(( $(clines) - N0 ))" "1|$before|0" "S17g: a refused file exits 1, nothing written"
has "$out" "ASK: a: $RK17: rollout settings refused: " "S17g: … the read gate asks with the refusal"
has "$out" "ERROR: a: rollout settings refused: " "S17g: … and the ERROR names it"

# S17i: Cleared for you cannot be written (its events dir a plain file): exit 1, the note still gate-pending
scen s17i; mkro; mkt a gate-pending; gate a "$RK17"
before=$(cat "$D/a.md"); : > "$TMP/s17/events-file"
out=$(THREAD_EVENTS_DIR="$TMP/s17/events-file" HOME="$HRK" python3 "$SCRIPT" approve-gates --standing --tasks a --rollout "$D/ro.md" \
  --tasks-dir "$D" --date "$DATE" --now "$NOW" 2>&1); rc=$?
ok "$rc|$(cat "$D/a.md")" "1|$before" "S17i: exit 1, the note untouched (still gate-pending)"
has "$out" "ERROR: a: Cleared for you could not be written; the task note unwritten" "S17i: … the ERROR says Cleared for you could not be written"

# S17j: a partial signing: an irreversible gate left pending keeps the task gate-pending, and the did says so, no move
scen s17j; mkro 'projects: ["[[Demo]]"]'; mkt a gate-pending; IRR17='irreversible: drop the production analytics table'
gate a "$RK17" "$IRR17"
N0=$(clines)
HH="$HRK" sa a
ok "$rc|$(fm a status)|$(section a '## Gated inputs (awaiting sign-off)')|$(( $(clines) - N0 ))" "3|status: gate-pending|- $IRR17|2" \
  "S17j: exit 3, still gate-pending with the irreversible gate pending, one Cleared for you pair"
ok "$(tail -1 "$CLR" | python3 -c 'import json, sys; d = json.load(sys.stdin); print(d["gatesLeft"], d["did"], d["undo"], sep="|")')" \
  "1|signed [[a]]'s read-only read under the standing approval: a declared read key (~/.config/thread/rollouts.toml read_keys (file:defaults)), its other gates still wait for sign-off (1 left, status gate-pending)|none: the read is made once [[a]] runs; to stop the next one, take its key out of ~/.config/thread/rollouts.toml read_keys (file:defaults) on his words (rollout-settings.py declare)" \
  "S17j: the did names the gate left and the status kept, never a move; the undo names the declaration once"

echo
if [ "$fail" -eq 0 ]; then echo "reconcile-rollout-standing: ALL PASS"; else echo "reconcile-rollout-standing: SOME FAILED"; fi
exit "$fail"
