// skills/_shared/scripts/gated_inputs.py — the gated-input sweep and the standing approval's exposure reading
// (ADR 0008, ADR 0034; p18-2). The module is the one home of both readings: schedule § 3.6 runs its `sweep` CLI over
// every candidate, and `reconcile-rollout.py approve-gates --standing` prices each pending gate with `exposure`.
//
// Pinned here:
// - p18-7's two real gates (chorus-rollout-2026-10-10), verbatim from the archived note's `## Approved gates`: the probe
//   reads 9 (its `Cap US$5 total` plus the `reaches US$4` stop line) and passes; the fast-mode gate asks;
// - every exposure rule, each failure with its `why`, and the accepted residuals (ADR 0034 § Consequences, *A
//   fail-closed reading*) so a later change cannot "fix" one silently;
// - the widening words (a cap that is not the ceiling asks, inside the clause and outside it), a count whose unit is not
//   the per-unit token's, and one multiplier list for both sites;
// - ask ahead: the count-phrased rewording prices, the uncounted one still asks, and schedule's own Planner example
//   prices to exactly 150 (the guidance is coupled to the parser);
// - the annotation round-trips through reconcile-rollout.py's GATE_ANNOT_RE and the engine's unapprovedGates, so an
//   approved gate always matches its declaration (no resume cache, no prompt changes);
// - the sweep: p18-7's verbatim capture flags spend (and so did the old list: the 2026-10-10 miss was by eye), the new
//   words flag where the old list is silent, and the currency amount marker never flags a shell variable while the old
//   literal `$` does;
// - p37-4 (ADR 0034's 2026-11-05 amendment, unpriceable never means asked): the verbatim gate that stopped
//   chorus-rollout-2026-11-02 reads null in full and US$1 in the standing reading, covered at 200, its CLI line exactly
//   {"usd": "1", "why": ""}; the reading is monotone (a US$ amount is never dropped); outside the clause per/each is a
//   rate only before a unit, and on the cap any per/each/every asks in both readings; 7(ix) holds every per-unit word;
//   the cap-only clause signs prose and still asks on a rate, multiplier, %, plus, widening word, currency or per-unit
//   noun; the accepted residuals; and the test-Login reading, each why (an `@` or a conjunction beside the Login
//   asks) and its residual (a second thing in plain prose);
// - p48-4 (ADR 0034's 2026-11-13 amendment, a spend plainly under the limit never asks): the ruling's wordings (a split,
//   plus, a range, a counted rate, a multiplier, another currency, a bound synonym) priced at their widest, each with
//   the cap-only reading's why as `widest`; the ceiling table; the CLI's widest line; WIDENING's `±` and uncapped
//   words asking in both earlier readings; each widest step's why; the Verify corpus (a regression pin); per-unit gates
//   left to the full reading; the residuals r1, r2 and r5 and the named over-asks; the PR review's four under-reads,
//   each gate not covered at 200 (a unit's counts summed, two multipliers on a rate asking; a multiplier range at its
//   top; a dollar marker after its number; an ISO 4217 code off the table asking, in rule 6 too); its second review's
//   (a repeated-marker range, a grouped N and an unspaced em dash read whole; W5e's backstop asking on a multiplier
//   read only in part, each why pinned; `thrice`, `quadruple` and `N-fold` in every reading; an unknown letters-`$`
//   marker asking in rule 6); and the plan judge's other-currency sentence coupled to the pricer;
// - the test-credential reading (ADR 0063): each step's why, in order (the class-independent steps first); p8-1's two
//   gates, p8-2's and p8-3's staging gate (verbatim) read their keys; the deny cases, the known false asks and the
//   accepted residuals (a second credential in prose, the GitHub PAT: the annotation names only the proved keys);
//   schedule's test-credential Planner examples read their keys (the guidance is coupled to the reader);
// - the env-file read: a FIFO, a device, a symlink to one and a directory never block or read (isfile patched too), the
//   1 MiB cap, the dotenv edges and the JWT edges, no value in any why; the bootstrap-refresh shapes; the credential
//   annotation round-trips through GATE_ANNOT_RE and the engine's unapprovedGates, the gate's own parentheses kept;
// - p39-3 (the sweep records a declared test Login): the Verify (tests/fixtures/gated-inputs/test-login.md, the archived
//   Steer note's credential gate, reads `{names: ["dummy"]}` with ["dummy"] and asks with []; with no logins, today's
//   shape); the line rule (only a `credential:` gate line naming a Login reads, its `(approved …)` suffix in any case,
//   the standing approval's own annotation, `>` markers and a CR stripped; prose, a numbered line and a Planner line get
//   no key); APPROVED_SUFFIX_RE against GATE_ANNOT_RE (pattern, flags and an uppercase strip); schedule § 7's test-Login
//   Planner line coupled to the reader; the CLI's lazy read of `[defaults] test_logins` (declared, none, a refused file
//   with its one stderr line and exit 1, laziness for a note with no Login gate or one stopped at steps 1-6, stderr in
//   note order) and its no-bytecode load (a copy of three scripts, with a control that drops the flags);
// - p56-3 (an unsigned gate holds its serial row): the `## Left out at schedule` gate line's build-and-read round trip
//   (two gates, a trailing sign-in clause, a dependant's remedy naming its row), neither form holding a gate word,
//   § 3.5 phrase or plain ask of its own; hold_kind and approved_date; and unsigned_hold's rows: a pending gate signed
//   by its exact text only (spend skipped, a kindless line irreversible), a left-out gate by equal text or a later
//   same-kind bullet of his (never older, another kind's or a standing approval's), the residual that bullet names
//   another act, every entry read, and one row per gate whose `pending` marks a gate still awaiting sign-off;
// - p56-6 (a metered API key on file signs with its spend, ADR 0063's 2026-11-26 amendment): the metered-key reading's
//   whys in order and its own deny list ("API key", "token", "secret" and "access" pass it and still deny in the class
//   and Login readings), chorus-p113-3's verbatim gate reading both keys; the service guard; metered_names,
//   metered_proof and approved_spend_gates; metered_spend's service match in any spelling (never `Cartesian` for
//   `Cartesia`), one gate for two services named once, and its two whys; the annotation (brackets, the 80-character
//   cut, stripped like any sign-off); and schedule § 7's metered-key Planner example coupled to the reader.
// - p72-3 (a read-only read with a declared read key is never a gate, ADR 0063's 2026-12-20 amendment): the read-key
//   reading's whys in order on the 16 Dec gate and its variants (live and prod pass, a joined read verb passes), with
//   read_key_names, and read_only_why's one difference without the Mac clause (its whys are the reading's step 2, and
//   the Mac clause is p72-1's, pinned through the route by tests/stops-routes.test.sh R2); read_key_proof (present,
//   empty, unreadable, the reading's why) and read_key_annotation (its form, a `)` raising, stripped like any
//   sign-off); and schedule § 7's read-key Planner example coupled to the reader.
// - p59-2 (a plan bullet naming no gate kind never pauses a task): names_kind and the engine's GATE_KIND agree on a
//   pending line with its marker stripped, over a fixed list, and the one place they differ (a leftover marker) is named.
// - p60-3 (a month set to cross the spend line is asked before the run, ADR 0034's 2026-12-03 amendment): spend_ahead's
//   reading order (his named ceiling, read from schedule step 7's own Spend line, then the spend gate lines, then the
//   prose, line by line, each value once), what it never reads (`## Approved gates`, the record bullets, code), and the
//   month-line bullet's build-and-read round trip: its kind is `month line`, it holds no credential or irreversible hit,
//   and month_line_record reads its stamp and the date of the section above it.
// - p60-4 (a live publish gate claims its external system): live_publish_systems reads only a whole irreversible gate
//   line (its `>` and list markers stripped) that holds a publish word, `live` and a system's word, a bracketed gate
//   whose commas would end the sweep's clause included, never prose, another line, a gate in a fenced block, a
//   lookalike domain, another gate kind or a publish that never says live.
// - p72-14 (a task that only stages claims its system): staging_systems reads one sentence that holds a staging act and
//   a system's word, the fenced Resume prompt included, and names nothing for a state, a noun, a place, a negated act,
//   work staged in a checkout, another fence or a plan; the two sentences it claims wrongly are pinned as its limit.
// - p67-2 (a hands-on step holds its row, ADR 0034's 2026-12-16 amendment): the recall floor (p16-1's verbatim line
//   reads its step, the record sections' own words and code read nothing), the step line's build-and-read round trip
//   (after a gate line, before a sign-in), the dependant's remedy after an ` and ` join, neither form holding a gate
//   word, § 3.5 phrase or plain ask; hands_on_hold bound to the step by text (an old or same-day bullet for another
//   step clears nothing); step_done; and the `hands-on` verb's JSON (no verdict key).
// - p72-2 (a publish of settled work is not fenced, ADR 0090 § p72-2): part 12 on the real 18 Dec gate and 2 Dec line
//   (each change's text, words and references), publish_hits and publish_verb (one verb, never two in one hit, a fact
//   never a hit), the act a change names, the leading frame dropped, the reference and rider forms, REF_LABELS, and
//   approving_units and held_unit, each form once.
//
// - p79-1 (a credential a note declares is asked before the run, ADR 0034's 2026-12-27 amendment): declared_credentials'
//   allowlist, each form read and each never read, a plain negative among them; open_credentials' ladder, one row per way
//   a bullet could sign a gate it does not name (a Note, an agent's signature, a paraphrase whose scope is wider or
//   narrower or whose act is another, two gates, two bullets), and per form a bullet is read in; a pending gate open
//   exactly when unsigned_hold holds it; the two copies of reconcile-rollout.py's; what a class records, every class
//   Planner template declared included, and when the settings are read; and declared_classes' four classes with a repo
//   and without.
//
// Hermetic: python3 -I -B (no bytecode next to the module), THREAD_EVENTS_DIR in temp (reconcile-rollout.py is only
// imported, never run), and every sweep CLI spawn under a temp HOME. It writes only under mktemp dirs; test 7 of p39-3
// copies three scripts there and runs them without -B.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { loadEngine } from './lib/engine.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MODULE = path.join(root, 'skills', '_shared', 'scripts', 'gated_inputs.py')
const RECONCILE = path.join(root, 'skills', 'execute', 'scripts', 'reconcile-rollout.py')
const FIXTURES = path.join(root, 'tests', 'fixtures', 'gated-inputs')
const EVENTS = fs.mkdtempSync(path.join(os.tmpdir(), 'gated-inputs-events-'))
process.on('exit', () => fs.rmSync(EVENTS, { recursive: true, force: true }))

// One python process per batch: [{op, ...}] -> [result]. Decimals come back as strings.
const DRIVER = `import importlib.util, json, sys
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
gi = load("gi", sys.argv[1])
rr = None
out = []
for req in json.loads(sys.argv[3]):
    op = req["op"]
    if op == "exposure":
        r = gi.exposure(req["gate"]); out.append({"usd": None if r["usd"] is None else str(r["usd"]), "why": r["why"]})
    elif op == "covered":
        r = gi.covered(req["gate"], req["limit"]); out.append({"covered": r["covered"], "usd": None if r["usd"] is None else str(r["usd"]), "why": r["why"]})
    elif op == "standing":
        r = gi.standing_exposure(req["gate"]); o = {"usd": None if r["usd"] is None else str(r["usd"]), "why": r["why"], "capOnly": r["capOnly"]}
        if r.get("widest"):
            o["widest"] = r["widest"]
        out.append(o)
    elif op == "widest":
        r = gi.widest_exposure(req["gate"]); out.append({"usd": None if r["usd"] is None else str(r["usd"]), "why": r["why"]})
    elif op == "ceiling":
        out.append({k: str(v) for k, v in gi.CEILING_USD.items()})
    elif op == "login":
        out.append(gi.login_reading(req["gate"], req.get("logins")))
    elif op == "has_login":
        out.append(gi.has_login_phrase(req["gate"]))
    elif op == "login_annotation":
        try:
            out.append(gi.login_annotation(req["date"], req["names"], req["source"]))
        except ValueError as e:
            out.append({"error": str(e)})
    elif op == "annotation":
        out.append(gi.annotation(req["date"], req["usd"], req["limit"], req["source"]))
    elif op == "strip":
        rr = rr or load("rr", sys.argv[2]); out.append(rr._norm_gate(req["line"]) == rr._norm_gate(req["gate"]) and rr.GATE_ANNOT_RE.sub("", req["line"]) == req["gate"])
    elif op == "hits":
        out.append(gi.hits(req["text"], getattr(gi, req["list"])))
    elif op == "sweep":
        out.append(gi.sweep(gi.body_of(open(req["path"], encoding="utf-8").read()), req.get("logins")))
    elif op == "sweep_text":
        out.append(gi.sweep(req["text"], req.get("logins")))
    elif op == "suffix_re":
        rr = rr or load("rr", sys.argv[2])
        out.append([[r.pattern, r.flags] for r in (gi.APPROVED_SUFFIX_RE, rr.GATE_ANNOT_RE)])
    elif op == "lists":
        out.append({k: list(getattr(gi, k)) for k in ("UNIT_NOUNS", "PERIOD_ADVERBS")})
    elif op == "credential":
        out.append(gi.credential_reading(req["gate"], req.get("cls")))
    elif op == "covered_cred":
        out.append(gi.credential_covered(req["gate"], req["cls"], req["bootstrap"]))
    elif op == "proof":
        out.append(gi.env_proof(req["cls"], req["names"]))
    elif op == "patched_proof":
        real = gi.os.path.isfile
        gi.os.path.isfile = lambda p: True
        try:
            out.append(gi.env_proof(req["cls"], req["names"]))
        finally:
            gi.os.path.isfile = real
    elif op == "read_env":
        env, why = gi.read_env(req["path"]); out.append({"env": env, "why": why})
    elif op == "bootstrap":
        out.append(gi.bootstrap_refreshes(req["cmd"], req["file"]))
    elif op == "cred_annotation":
        try:
            out.append(gi.credential_annotation(req["date"], req["names"], req["file"], req["source"]))
        except ValueError as e:
            out.append({"error": str(e)})
    elif op == "call":
        try:
            out.append(getattr(gi, req["fn"])(*req["args"]))
        except ValueError as e:
            out.append({"error": str(e)})
    elif op == "const":
        out.append(getattr(gi, req["name"]))
    elif op == "hold":
        rr = rr or load("rr", sys.argv[2])
        out.append(gi.unsigned_hold(req.get("pending", ""), req.get("approved", ""), req.get("left", ""), rr._norm_gate))
    elif op == "held":
        out.append(gi.held_unit(req["sentence"], req["after"], lambda t: t in req["done"]))
    elif op == "units":
        out.append(gi.approving_units(req["answer"], req.get("question"), lambda t: t in req.get("done", [])))
    elif op == "open":   # classes: the declared classes, or null for a settings file that will not resolve
        reads = []
        def classes():
            reads.append(1); return (req["classes"], None) if req["classes"] else (None, "refused")
        out.append({**gi.open_credentials(req["text"], classes), "reads": len(reads)})
    elif op == "copies":   # this module's copies beside reconcile-rollout.py's own
        rr = rr or load("rr", sys.argv[2])
        out.append({"signature": [[m.HIS_SIGNATURE_RE.pattern, m.HIS_SIGNATURE_RE.flags] for m in (gi, rr)],
                    "norm": [[m._norm_gate(line) for line in req["lines"]] for m in (gi, rr)]})
    elif op == "spend_ahead":
        r = gi.spend_ahead(req["text"]); out.append({**r, "usd": str(r["usd"])})
print(json.dumps(out))
`
function py(reqs, env = {}) {
  const r = spawnSync('python3', ['-I', '-B', '-c', DRIVER, MODULE, RECONCILE, JSON.stringify(reqs)], {
    encoding: 'utf8',
    env: { ...process.env, THREAD_EVENTS_DIR: EVENTS, ...env },
  })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
const exposure = (gate) => py([{ op: 'exposure', gate }])[0]
const covered = (gate, limit) => py([{ op: 'covered', gate, limit }])[0]
const standing = (gate) => py([{ op: 'standing', gate }])[0]
const num = (usd) => (usd === null ? null : Number(usd))

// p18-7's real gates, verbatim from Archive/chorus-p18-7-fast-while-held.md `## Approved gates`, ` (approved 2026-10-12)`
// stripped.
const PROBE = "spend: the fast-mode probe (`scripts/stage/probe-fast.py`). Phase A is free (`get_usage` only, every signed-in Claude Login). Phase B runs seven Turns on `claude-opus-5-5` on ONE Login that passes the cap (three standard, four fast), drawn from that Login's usage credits. Cap US$5 total, held by the client's `max_budget_usd=5` and the script stopping before any Turn once the cumulative `total_cost_usd` reaches US$4."
const FAST = "spend: the live feature, Claude fast mode on each run of questions on the Session he is on, drawn from that Login's usage credits (extra usage). Cap US$50 per Login (per account) per calendar month, enforced in code: fast is asked only while the Login's extra-usage monthly limit reads at or under `fast_credit_cap` (5000 minor units, USD or AUD only) with used credits under it, and unknown, stale, unlimited or over-cap credits keep it standard."
// The gate that stopped chorus-rollout-2026-11-02 (p37-4), verbatim from
// Archive/chorus-a-steer-that-leads-with-a-local-command-tag-reads-lost.md:54, ` (approved 2026-11-03)` stripped.
const STEER = "spend: live probe of a tag-led Steer into a running Turn (Haiku 4.5, CLI 2.1.314 and the day's pin, per the task note's 'Measure first') — cap 1 USD"
// The count-phrased rewording the ask-ahead Planner line asks for.
const FAST_COUNTED = "spend: Claude fast mode on the Session he is on, drawn from that Login's usage credits (extra usage) — cap US$50 per Login per month across 3 Logins"

// ---- p18-7's real gates ----------------------------------------------------------------------------------

test("p18-7's probe reads 9 (its cap plus its US$4 stop line) and is covered at 50 and at 9, not at 8", () => {
  assert.deepEqual(exposure(PROBE), { usd: '9', why: '' })
  const [a, b, c] = py([{ op: 'covered', gate: PROBE, limit: 50 }, { op: 'covered', gate: PROBE, limit: 9 },
    { op: 'covered', gate: PROBE, limit: 8 }])
  assert.equal(a.covered, true, 'at 50')
  assert.equal(b.covered, true, 'at 9: the limit is inclusive')
  assert.equal(c.covered, false, 'at 8')
})

test("p18-7's fast-mode gate asks: a per-Login cap with no Login count", () => {
  assert.deepEqual(exposure(FAST), { usd: null, why: 'per-Login cap with no Login count' })
})

// ---- gates that price ------------------------------------------------------------------------------------

test('gates that price: totals, monthly caps, per-unit counts, decimals and every USD amount summed', () => {
  const cases = [
    ['spend: fast mode — cap US$50 per Login per month across three Logins', 150],
    ['spend: x — cap US$15 per Login per month across 3 Logins', 45],
    ['spend: x — cap US$50 total', 50],
    ['spend: a paid API — cap USD 5', 5], // a bare cap is a total (the engine's own shape)
    ['spend: x — cap USD 5 — for the probe', 5], // a clause that ends at an em-dash is a total
    ['spend: x — cap US$ 4.50, then stop', 4.5], // the `.` terminator never splits a decimal
    ['spend: x — cap US$50.01', 50.01],
    ['spend: x — cap US$1,000 total', 1000],
    ['spend: x — cap $20', 20],
    ['spend: x — cap 20 USD per month', 20],
    ['spend: x — capped at US$5', 5],
    ['spend: CI every month — cap US$15', 15], // rule 7(iii)'s control: `every month` outside the clause is x1
    ['spend: OpenAI GPT-4o API — cap US$10', 10], // an identifier's digit is no bare number
    ['spend: image API — cap US$40, plus US$30 for the fallback', 70],
    ['spend: image API — cap US$40 and US$30 for the retry model', 70],
    ['spend: x — cap US$20 per account per month across 2 Logins', 40], // Login and account are one unit
    ['spend: x — cap US$20 per Login across 2 accounts', 40],
    ['spend: x — cap US$20 per seat across two seats', 40],
  ]
  const got = py(cases.map(([gate]) => ({ op: 'exposure', gate })))
  cases.forEach(([gate, usd], i) => assert.deepEqual([num(got[i].usd), got[i].why], [usd, ''], gate))
  const [a, b, c] = py([{ op: 'covered', gate: cases[0][0], limit: 50 }, { op: 'covered', gate: cases[2][0], limit: 50 },
    { op: 'covered', gate: cases[6][0], limit: 50 }])
  assert.equal(a.covered, false, '150 is over 50')
  assert.equal(b.covered, true, 'exactly 50 is covered (inclusive)')
  assert.equal(c.covered, false, '50.01 is over 50')
  const [d, e] = py([{ op: 'covered', gate: cases[1][0], limit: 50 }, { op: 'covered', gate: cases[13][0], limit: 50 }])
  assert.equal(d.covered, true, '15 x 3 = 45 is covered')
  assert.equal(e.covered, false, 'US$40 plus US$30 is 70, over 50')
})

// ---- the accepted residuals (ADR 0034 § Consequences, *A fail-closed reading*) ---------------------------------

// Rule 7(iii) is a list, never a blanket `every`: p18-7's probe reads "every signed-in Claude Login" and must pass
// (ADR 0034 decision 1). So `every`, `a` or `an` before a noun NOT on UNIT_NOUNS reads x1. That is safe: the engine's
// GATED_INPUTS_CHECK (task.workflow.js) makes an approved cap "a CEILING to respect, never a target (blowing it is a
// verifier/review failure, not a re-ask)", and the annotation records the approval as "total exposure", so spending the
// cap per push or per image is a review failure, never an approved spend.
test('accepted residual (ADR 0034 § Consequences): every/a/an before a noun outside UNIT_NOUNS reads ×1; the cap is the task\'s total ceiling', () => {
  const [push, image, day, probe, ann] = py([
    { op: 'exposure', gate: 'spend: CI on every push — cap US$5' },
    { op: 'exposure', gate: 'spend: image API, one call every image — cap US$5' },
    { op: 'exposure', gate: 'spend: a run every day — cap US$5' },
    { op: 'exposure', gate: PROBE },
    { op: 'annotation', date: '2026-10-14', usd: 5, limit: 50, source: 'file:defaults' },
  ])
  assert.equal(num(push.usd), 5, 'every push reads x1')
  assert.equal(num(image.usd), 5, 'every image reads x1')
  assert.equal(day.usd, null, 'control: every day (a listed noun) asks')
  assert.match(day.why, /^recurring unit outside the cap clause/)
  assert.equal(num(probe.usd), 9, "control: the probe's `every signed-in Claude Login` passes")
  assert.ok(ann.includes('total exposure US$5'), ann)
  const lists = py([{ op: 'lists' }])[0]
  assert.ok(!lists.UNIT_NOUNS.map((n) => n.toLowerCase()).includes('month'), 'month is the counting period, never a unit')
})

test('accepted residual (ADR 0034 § Consequences): a number word outside the clause with no Login/account/seat/user noun is not counted', () => {
  assert.equal(num(exposure('spend: x — cap US$5 total, seven Turns').usd), 5)
})

// ---- ask ahead ------------------------------------------------------------------------------------------------------

test('ask ahead: the count-phrased fast-mode gate prices to 150; the verbatim uncounted one still asks', () => {
  const [a, b, c] = py([{ op: 'covered', gate: FAST_COUNTED, limit: 150 }, { op: 'covered', gate: FAST_COUNTED, limit: 149 },
    { op: 'covered', gate: FAST, limit: 150 }])
  assert.deepEqual([num(a.usd), a.covered], [150, true], 'covered at 150 (inclusive)')
  assert.equal(b.covered, false, 'not covered at 149')
  assert.deepEqual([c.covered, c.why], [false, 'per-Login cap with no Login count'], 'an ask-ahead stamp of 150 never covers the uncounted gate')
})

test("schedule's own Planner example prices to exactly 150 (the guidance is coupled to the parser)", () => {
  const schedule = fs.readFileSync(path.join(root, 'skills', 'schedule', 'SKILL.md'), 'utf8')
  const s7 = schedule.slice(schedule.indexOf('### 7. '), schedule.indexOf('### 7.5. '))
  const line = s7.split('\n').find((l) => l.startsWith('- Planner:'))
  assert.ok(line, 'schedule § 7 has a `- Planner:` line')
  const example = (line.match(/`(spend:[^`]*)`/) ?? [])[1]
  assert.ok(example, 'the Planner line holds a backticked `spend:` example')
  assert.deepEqual(exposure(example), { usd: '150', why: '' }, example)
})

// ---- never covered ----------------------------------------------------------------------------------------------

test('never covered: each failure names its rule', () => {
  const cases = [
    // 1. kind
    ['credential: the Stripe key for the probe — cap US$5', 'not a spend gate'],
    ['irreversible: publish the release, cap US$5', 'not a spend gate'],
    ['the probe — cap US$5', 'not a spend gate'],
    // 3. the cap clause
    ['spend: x — limit US$5', 'no cap clause'],
    ['spend: x — cap US$5 and cap US$6', '2 cap clauses'],
    ['spend: x — cap A$50', 'no cap clause'],
    ['spend: x — cap 50 AUD', 'no cap clause'],
    // 4. every token's tail
    ['spend: x — cap US$1k total', 'malformed amount: US$1k'],
    ['spend: x — cap US$2m', 'malformed amount: US$2m'],
    ['spend: x — cap US$1.5K', 'malformed amount: US$1.5K'],
    ['spend: x — cap US$5 thousand', 'magnitude word: US$5 thousand'],
    ['spend: x — cap US$40–60', 'range: US$40–60'],
    ['spend: x — cap US$40 to US$60', 'range: US$40 to US$60'],
    ['spend: x — cap US$5, plus US$1k later', 'malformed amount: US$1k'], // the tail rule covers every token
    // 5. the clause whitelist
    ['spend: x — cap US$20/Login/month', 'unrecognised clause: /Login'],
    ['spend: x — cap US$20 × 3 Logins', 'unrecognised clause: × 3 Logins'],
    ['spend: x — cap US$20 for 3 accounts', 'unrecognised clause: for 3 accounts'],
    ['spend: x — cap US$5 / Login', 'unrecognised clause: / Login'],
    ['spend: x — cap US$5 total for two Logins', 'unrecognised clause: for two Logins'],
    ['spend: x — cap US$5 each', 'unrecognised clause: each'],
    ['spend: x — cap US$5 per day', 'unrecognised clause: per day'],
    ['spend: x — cap US$5 nightly', 'unrecognised clause: nightly'],
    ['spend: x — cap US$5 (US$15 with retries)', 'unrecognised clause: (US$15 with retries)'], // a second amount inside
    ['spend: x — cap US$50 per Login per account across 3 Logins', 'more than one per-unit token'],
    ['spend: x — cap US$5 double', 'unrecognised clause: double'],
    // 7. rule 7, round 3's reviewer shapes
    ['spend: nightly eval — cap US$20', 'period outside the cap clause: nightly'],
    ['spend: CI each night — cap US$10', 'per/each outside the cap clause: each'],
    ['spend: fast mode on the Logins — cap US$15 per month', 'plural unit outside the cap clause: Logins'],
    ['spend: fast mode across Logins — cap US$15/month', 'plural unit outside the cap clause: Logins'],
    // 7. the rest
    ['spend: one call each — cap US$5 total', 'per/each outside the cap clause: each'],
    ['spend: x — cap US$5. Per day after that', 'per/each outside the cap clause: Per'],
    ['spend: fast mode on each Login — cap US$15 per month', 'per/each outside the cap clause: each'],
    ['spend: x — cap US$5 total, 3 Logins', 'plural unit outside the cap clause: Logins'],
    ['spend: x — cap US$5 total, three Logins', 'plural unit outside the cap clause: Logins'],
    ['spend: CI every night — cap US$5', 'recurring unit outside the cap clause: every night'],
    ['spend: a run every day — cap US$5', 'recurring unit outside the cap clause: a run, every day'],
    ['spend: x — cap US$5 total, /user', 'per-unit slash outside the cap clause: /user'],
    ['spend: x — cap US$5, US$5 each for the runs', 'per/each outside the cap clause: each'],
    ['spend: x — cap US$5 total, run twice', 'multiplier outside the cap clause: twice'],
    ['spend: probe, run double — cap US$45', 'multiplier outside the cap clause: double'], // one list with rule 5's
    ['spend: x — cap US$5 total, then triple it', 'multiplier outside the cap clause: triple'],
    ['spend: x — cap US$5 total, plus 20%', 'percentage outside the cap clause: %'],
    // 6. currency
    ['spend: x — cap US$5 total, plus fifty dollars for retries', 'non-USD or ambiguous currency: dollars'],
    ['spend: x — cap US$5, plus 2k USD', 'non-USD or ambiguous currency: 2k USD'],
    ['spend: x — cap US$5, plus 5000 minor units', 'non-USD or ambiguous currency: 5000 minor units'],
    ['spend: x — cap US$5, plus A$20', 'non-USD or ambiguous currency: A$2'],
    ['spend: x — cap US$5, plus fifty USD', 'non-USD or ambiguous currency: fifty USD'],
    // 8. bare numbers
    ['spend: x — cap US$5 total, plus 30 more for retries', 'a number outside the cap clause: 30'],
    ['spend: x — cap US$5 total, then 2 more Turns', 'a number outside the cap clause: 2'],
  ]
  const got = py(cases.map(([gate]) => ({ op: 'exposure', gate })))
  cases.forEach(([gate, why], i) => assert.deepEqual(got[i], { usd: null, why }, gate))
})

// A cap whose own wording says it is not the ceiling never reads as the bare cap (ADR 0034: anything it cannot price
// asks). WIDENING is one list for rule 5 (inside the clause) and rule 7 (outside it).
test('never covered: a widening word inside or outside the cap clause asks in full; inside the clause it is never read as the bare cap', () => {
  const cases = [
    // the review's shapes, each read as the bare cap and approved at 50 before WIDENING
    ['spend: x — cap US$50 (no hard limit: overage possible)', 'unrecognised clause: (no hard limit'],
    ['spend: x — cap US$50 plus overage', 'unrecognised clause: plus overage'],
    ['spend: x — cap US$50, overage billed at cost', 'widening word outside the cap clause: overage'],
    ['spend: x — cap US$45 + tax', 'unrecognised clause: + tax'],
    ['spend: x — cap US$50 plus VAT', 'unrecognised clause: plus VAT'],
    ['spend: x — cap US$50 before tax', 'unrecognised clause: before tax'],
    ['spend: x — cap US$50 before discounts', 'unrecognised clause: before discounts'], // `before` alone, clause-only
    ['spend: x — cap US$50 excluding overage charges', 'unrecognised clause: excluding overage charges'],
    ['spend: x — cap US$50 soft', 'unrecognised clause: soft'],
    ['spend: x — cap US$50 to start', 'unrecognised clause: to start'],
    ['spend: x — cap US$50 initially', 'unrecognised clause: initially'],
    ['spend: x — cap US$50 for now', 'unrecognised clause: for now'],
    ['spend: x, plus overage at the provider rate — cap US$45', 'widening word outside the cap clause: plus, overage'],
    // the rest of the list, inside and outside
    ['spend: x — cap US$50 ex GST', 'unrecognised clause: ex GST'],
    ['spend: x — cap US$50 exclusive of fees', 'unrecognised clause: exclusive of fees'],
    ['spend: x — cap US$50 excl. taxes', 'unrecognised clause: excl'], // the `.` ends the clause; `excl` stays in it
    ['spend: x — cap US$50 uncapped', 'unrecognised clause: uncapped'],
    ['spend: x — cap US$50 or more', 'unrecognised clause: or more'],
    ['spend: x — cap US$50 at least', 'unrecognised clause: at least'],
    ['spend: x — cap US$50 minimum', 'unrecognised clause: minimum'],
    ['spend: x — cap US$50 approx', 'unrecognised clause: approx'],
    ['spend: x — cap US$50, plus fees', 'widening word outside the cap clause: plus, fees'],
    ['spend: x — cap US$50, may exceed', 'widening word outside the cap clause: exceed'],
    ['spend: x — cap US$50; soft, no hard cap', 'widening word outside the cap clause: soft, no hard cap'],
    ['spend: x + VAT — cap US$50', 'widening word outside the cap clause: +, VAT'],
    ['spend: x — cap US$50, roughly, for now', 'widening word outside the cap clause: roughly, for now'],
    ['spend: x — cap US$50, initially', 'widening word outside the cap clause: initially'],
  ]
  const got = py(cases.flatMap(([gate]) => [{ op: 'exposure', gate }, { op: 'covered', gate, limit: 50 }]))
  cases.forEach(([gate, why], i) => {
    assert.deepEqual(got[2 * i], { usd: null, why }, gate)
    // p37-4: the standing reading prices a gate whose widening word sits outside the cap clause from its cap alone
    // (an accepted residual of the cap-only reading: the cap stays the implementer's ceiling); one inside the clause
    // still asks there too.
    const inside = why.startsWith('unrecognised clause: ')
    assert.equal(got[2 * i + 1].covered, !inside, `${gate}: ${inside ? 'never covered' : 'covered from its cap'} at 50`)
  })
  // controls: `plus` with an amount after it is an amount (summed), and `before` outside the clause is the probe's own
  // "stopping before any Turn", so p18-7's probe still reads 9 and the count-phrased fast-mode gate still reads 150
  const [plus, probe, fast] = py([{ op: 'exposure', gate: 'spend: image API — cap US$40, plus US$30 for the fallback' },
    { op: 'exposure', gate: PROBE }, { op: 'exposure', gate: FAST_COUNTED }])
  assert.deepEqual(plus, { usd: '70', why: '' }, '`plus US$30` is an amount')
  assert.deepEqual(probe, { usd: '9', why: '' }, 'PROBE still reads 9')
  assert.deepEqual(fast, { usd: '150', why: '' }, 'FAST_COUNTED still reads 150')
})

test('never covered: a count whose noun is not the per-unit token\'s unit asks (a Login can hold several users)', () => {
  const [user, seat] = py([{ op: 'exposure', gate: 'spend: x — cap US$20 per user per month across 2 Logins' },
    { op: 'exposure', gate: 'spend: x — cap US$20 per seat across 3 accounts' }])
  assert.deepEqual(user, { usd: null, why: 'count unit does not match the per-unit token' }, 'per user across Logins')
  assert.deepEqual(seat, { usd: null, why: 'count unit does not match the per-unit token' }, 'per seat across accounts')
  assert.equal(covered('spend: x — cap US$20 per user per month across 2 Logins', 50).covered, false, 'never covered at 50')
})

test('identifiers are never the cap word, an amount, a per or a budget hit', () => {
  const gate = 'spend: the probe (`fast_credit_cap`, `max_budget_usd=5`, `total_cost_usd`, `per_call_cap`) — cap US$5 total'
  assert.deepEqual(exposure(gate), { usd: '5', why: '' })
  assert.deepEqual(py([{ op: 'hits', text: 'held by max_budget_usd', list: 'OLD_SPEND' }])[0], [])
})

test('a limit of 0 covers nothing, the probe included', () => {
  assert.equal(covered(PROBE, 0).covered, false)
  assert.equal(covered('spend: x — cap US$1 total', 0).covered, false)
})

// ---- the annotation round trip ---------------------------------------------------------------------------------

test("the annotation is stripped by GATE_ANNOT_RE and the engine's unapprovedGates, p18-7's own gates included", () => {
  const T = loadEngine(['unapprovedGates'])
  const gates = [PROBE, FAST, 'spend: a paid API — cap USD 5']
  const anns = py([
    { op: 'annotation', date: '2026-10-14', usd: 9, limit: 50, source: 'file:defaults' },
    { op: 'annotation', date: '2026-10-14', usd: '150', limit: 150, source: 'task' },
    { op: 'annotation', date: '2026-10-14', usd: '4.5', limit: 50, source: 'rollout' },
  ])
  assert.equal(anns[0], '(approved 2026-10-14 under the standing approval: total exposure US$9, limit US$50 from file:defaults)')
  assert.equal(anns[2], '(approved 2026-10-14 under the standing approval: total exposure US$4.50, limit US$50 from rollout)')
  for (const ann of anns) {
    assert.ok(ann.startsWith('(approved ') && ann.indexOf(')') === ann.length - 1, `one ')' and it is last: ${ann}`)
  }
  const stripped = py(gates.map((gate, i) => ({ op: 'strip', gate, line: `${gate} ${anns[i]}` })))
  assert.deepEqual(stripped, [true, true, true], 'GATE_ANNOT_RE strips each, `(per account)` and the backticked path included')
  gates.forEach((gate, i) => assert.deepEqual([...T.unapprovedGates([gate], [`${gate} ${anns[i]}`])], [], gate))
})

// ---- the sweep ---------------------------------------------------------------------------------------------------

const words = (list) => [...new Set(list.map((h) => h.word))].sort()

test("the p18-7 sweep: its verbatim capture flags spend, and the old list as a script flags it too (the miss was by eye)", () => {
  const p = path.join(FIXTURES, 'chorus-p18-7.md')
  const [s] = py([{ op: 'sweep', path: p }])
  for (const w of ['credit', 'credits', 'fast mode']) assert.ok(words(s.spend).includes(w), `spend flags ${w}: ${words(s.spend)}`)
  const text = fs.readFileSync(p, 'utf8')
  const [old] = py([{ op: 'hits', text, list: 'OLD_SPEND' }])
  assert.ok(words(old).includes('credits'), 'honest control: the old list flags `credits` ("show the the api credits")')
})

test('the new words flag where the old list is silent; "audit" and "audio" never flag AUD', () => {
  const text = fs.readFileSync(path.join(FIXTURES, 'new-words.md'), 'utf8')
  const [neu, old, audit] = py([{ op: 'hits', text, list: 'SPEND' }, { op: 'hits', text, list: 'OLD_SPEND' },
    { op: 'hits', text: 'an audit of the audio', list: 'SPEND' }])
  for (const w of ['fast mode', 'extra usage', 'credit', 'AUD', 'per month', 'max_budget']) {
    assert.ok(words(neu).includes(w), `the sweep flags ${w}: ${words(neu)}`)
  }
  assert.deepEqual(old, [], 'the old list flags nothing')
  assert.deepEqual(audit, [])
})

test('the currency amount marker: shell variables never flag, the old literal $ does', () => {
  const text = fs.readFileSync(path.join(FIXTURES, 'shell-vars.md'), 'utf8')
  const [neu, old] = py([{ op: 'hits', text, list: 'SPEND' }, { op: 'hits', text, list: 'OLD_SPEND' }])
  assert.deepEqual(neu, [], 'no spend on a note of shell variables')
  assert.ok(words(old).includes('$'), 'honest control: the old literal $ flags it (the regression a mechanical old list brings)')
})

// p51-3: the three gates signed mid-run (Watches 4fe713ab twice, c8bd9cd4), each note's lines as schedule swept them.
// The provenance comment is dropped first: it names the gate, the note never did.
const swept = (name) => fs.readFileSync(path.join(FIXTURES, name), 'utf8').replace(/<!--[\s\S]*?-->/g, '')

test('p51-3: the three notes whose gates were signed mid-run flag them now; the old lists flag none (honest control)', () => {
  const cases = [
    ['chorus-p84-7.md', 'credential', ['Cartesia', 'ElevenLabs']],
    ['smart-slider-p8-1.md', 'credential', ['Stripe', 'live keys', 'test mode']],
    ['thread-skill-p33-4.md', 'irreversible', ['scratch repo']],
  ]
  const reqs = cases.flatMap(([name]) => [{ op: 'sweep_text', text: swept(name) },
    { op: 'hits', text: swept(name), list: 'OLD_CREDENTIAL' }, { op: 'hits', text: swept(name), list: 'OLD_IRREVERSIBLE' }])
  const got = py(reqs)
  cases.forEach(([name, kind, want], i) => {
    const [s, oldCred, oldIrr] = got.slice(3 * i, 3 * i + 3)
    assert.deepEqual(words(s[kind]), want, `${name}: the sweep flags its ${kind} by the thing it names`)
    assert.deepEqual([oldCred, oldIrr], [[], []], `${name}: the lists before p51-3 flag nothing (the miss)`)
  })
})

test('p51-3: each credential and irreversible thing flags by its word; near misses stay quiet', () => {
  const flag = [
    ['credential', 'set CARTESIA_API_KEY in the env', 'env key'], ['credential', 'FAL_KEY loads', 'env key'],
    ['credential', 'GH_CROSS_REPO_TOKEN is missing', 'env key'], ['credential', 'a sk_test_ key', 'key prefix'],
    ['credential', 'pk_live_ only', 'key prefix'], ['credential', 'the test-mode keys', 'test mode'],
    ['credential', 'switch to live mode', 'live mode'], ['credential', 'no live key here', 'live keys'],
    ['credential', 'the service-role key', 'service role'], ['credential', 'copy .env.local over', '.env'],
    ['credential', 'the PostHog insight', 'PostHog'], ['credential', 'via Eleven Labs', 'Eleven Labs'],
    ['irreversible', 'on a scratch private GitHub repo', 'scratch repo'], ['irreversible', 'gh repo delete it', 'gh repo'],
    ['irreversible', 'then force-push the branch', 'force-push'], ['irreversible', 'git push --force', 'force-push'],
    ['irreversible', 'DROP TABLE gifs', 'drop table'], ['irreversible', 'deploying the app to production', 'to production'],
    ['irreversible', 'then deletes the throwaway staging user', 'delete the'],
    // p56-1: the first four rows are the gates the Legs of four chains (seo-rollout-2026-11-16-3,
    // website-re-design-rollout-2026-11-10, -11-16-2 and -11-17) wrote when they set their tasks aside, each verbatim
    // less its `irreversible: ` prefix; the fifth is the noun shape of seo-tools-hub-title-meta-refresh's gate, asked
    // ahead. Each `irreversible:` prefix was always read (IRREVERSIBLE_WORDS): the miss was that no gate text was in
    // the note when schedule swept it, so the sweep now reads the live-publish act itself. The last row is a note as
    // schedule swept it, before its first Slot: animately-search-page-noindex's body line (vault 445d4b05), which hit
    // nothing before p56-1.
    ['irreversible', 'publish the /tools/change-speed-gif rewrite for the button screen (/app/speed) live to animately.co via Webflow: drop smart frame removal, the file-size readout, edit history/undo, the desktop runtime readout and side-by-side compare from the visible copy and the FAQPage JSON-LD, and drop \'smart frame removal\' from the meta and OG description', 'live publish'],
    ['irreversible', 'publish animately.co live to ship the footer Icons8 attribution restyle and the .s2-sub mobile gutter fix (Webflow has no staging on this site, so any publish is live)', 'live publish'],
    ['irreversible', 'switch the Body (All Pages) font on animately.co from Montserrat to Inter, remove Montserrat from the WebFont.load call, and publish the site live (every publish on this site is live and also ships any other unpublished Designer changes)', 'live publish'],
    ['irreversible', 'publish animately.co live to test whether includeInSitemap: false on a throwaway, non-ranking page also renders noindex (no staging: any publish ships every pending edit)', 'live publish'],
    ['irreversible', 'a live publish of this title/meta', 'live publish'],
    ['irreversible', 'Note every publish on this site is LIVE (no staging) — gate the publish.', 'live publish'],
    // p79-3 (Watch 29988412): a write to his real Contacts, the nickname task's own wording first (its gate's
    // `irreversible: ` prefix dropped, as above). Then the rows a read, a test copy or a noun beside the write must not
    // hide, and the gate a live vault note names (icloud-google-contacts-consolidation).
    ...[
      'extend `contacts_update` to write a nickname, and resolve a Said name to its Person through the contact link Photos stores.',
      "add 'Cat' as the nickname on her real contact card so the Said name resolves",
      'write the nickname "Cat" (that one field only) on her real contact card',
      'Writes a nickname to a contact card.', 'then edit his contacts', 'adding a birthday to the person in Contacts',
      'set the note field in `Contacts.app`', 'delete the old number from the address book', "change a contact's nickname",
      'merge the two Google contacts', 'call mcp__google-contacts-personal__delete_contact on it',
      'write the test nickname to his real contact card', 'copies a fake contact card, then adds it to his address book',
      'save the number\nto the contact card', 'add the email from his contact card to the address book',
      'replace the photo on her real contact card', 'sync the nicknames into Contacts',
      'migrate the 639 iCloud-only contacts into Google', 'reads his contacts and updates the contact card',
      'write the nickname to the matching contact card', 'set the nickname using Contacts.app',
    ].map((text) => ['irreversible', text, 'contacts write']),
  ]
  const quiet = ['the KEY_COUNT and KEYS map', 'a desk_test_ prefix', 'the .environment var', 'stripe the rows',
    'supabase in lower case', 'the scratch dir', 'promote the default branch', 'delete the branch', 'a striped AWSOME',
    'publish to staging', 'save as draft', 'publish a preview link', 'push the branch, then check the live site',
    'push the commit and live-reload', 'a deploy to staging.\n\nThe live site stays', 'push the branch\n- check the live site',
    'push the branch\n## The live site', 'push the branch\n| the live site |',
    // p79-3: a read of his Contacts, a test copy of them, the vault's Contact notes and a contact sheet
    'Read the nickname from each contact card in Contacts and print it.', 'only reads Contacts, never changes a field',
    'add the names from his contacts to the report', 'write a script that reads the address book',
    'write a script that lists his contacts', 'add a check that finds contact cards with no nickname',
    'set the Photos name by matching the contact card',
    'contacts_verify_sync reads the card back', 'the contact card shows a nickname',
    'write a nickname to a test address book', 'write a nickname to a contact card in a test address book',
    'write to a test copy of his address book',
    'call contacts_update on a throwaway address book', 'update a fake Contacts store',
    'update the Contacts note', 'edit the live contact vault', 'write `Contacts/Ruth.md`', 'add a row to [[Contacts admin]]', 'write the contact sheet',
    'update the row\n- a contact card', 'update the report, then open the contact card', 'keep a set of contact cards']
  const got = py([...flag.map(([, text]) => ({ op: 'sweep_text', text })), ...quiet.map((text) => ({ op: 'sweep_text', text }))])
  flag.forEach(([kind, text, word], i) => assert.deepEqual(words(got[i][kind]), [word], text))
  quiet.forEach((text, i) => {
    const s = got[flag.length + i]
    assert.deepEqual([s.credential, s.irreversible], [[], []], text)
  })
})

test('p51-3: the credential readings still deny only the old irreversible words, never the things the sweep reads', () => {
  const cls = { file: '~/.env.local', keys: [{ name: 'STRIPE_SECRET', prefix: 'sk_test_' }] }
  const [scratch, wipe] = py([
    { op: 'credential', gate: 'credential: test-mode STRIPE_SECRET (sk_test_), then delete the scratch repo', cls },
    { op: 'credential', gate: 'credential: test-mode STRIPE_SECRET (sk_test_), then wipe it', cls },
  ])
  assert.deepEqual(scratch, { names: ['STRIPE_SECRET'], why: '' }, 'a thing the sweep reads never denies a test credential')
  assert.equal(wipe.why, 'deny word: wipe', 'control: an old irreversible word still denies')
})

test('the currency amount marker: amounts flag as `$ amount`; code-only bare amounts, zero amounts and shell text do not', () => {
  const flag = ['about $5 of calls', 'about $ 5', 'US$5', '~A$690', 'AU$ 8.50/mo', 'NZ$5', 'C$5', 'a sub-$5 dust', '`US$5`',
    '$0.50 a call', '$05', 'US$', 'US$5 then $0']
  // p63-3: a zero amount names a free thing, never spend to sign.
  const quiet = ['`$5`', 'PATH=$PATH:bin', '$HOME/x', 'it costs $0', 'US$0 a month', 'US$ 0', '$0.00 on the free tier', 'A$0',
    'about 0 USD', '$0, nothing paid']
  const note = '## Notes\n\nThe health check runs on the free tier: $0 a month, nothing to sign.\n'
  const got = py([...flag, ...quiet].map((text) => ({ op: 'hits', text, list: 'SPEND' })).concat([{ op: 'sweep_text', text: note }]))
  flag.forEach((text, i) => {
    assert.deepEqual(words(got[i]), ['$ amount'], text)
    for (const h of got[i]) assert.equal(h.at, text, `${text}: its at holds the whole match`)
  })
  quiet.forEach((text, i) => assert.deepEqual(got[flag.length + i], [], text))
  assert.deepEqual(got.at(-1).spend, [], 'a note whose only amount is $0')
})

test('the sweep CLI prints one JSON line per note, body only, each hit with its word and an `at` holding it', (t) => {
  // p39-3: every spawn under a temp HOME, so the operator's own rollouts.toml never enters the reading
  const H = fs.mkdtempSync(path.join(os.tmpdir(), 'gated-inputs-home-'))
  t.after(() => fs.rmSync(H, { recursive: true, force: true }))
  const env = { ...process.env, HOME: H, THREAD_EVENTS_DIR: EVENTS }
  const r = spawnSync('python3', ['-I', '-B', MODULE, 'sweep', path.join(FIXTURES, 'chorus-p18-7.md'), path.join(FIXTURES, 'shell-vars.md')],
    { encoding: 'utf8', env })
  assert.equal(r.status, 0, r.stderr)
  const lines = r.stdout.trim().split('\n').map((l) => JSON.parse(l))
  assert.deepEqual(lines.map((l) => l.slug), ['chorus-p18-7', 'shell-vars'])
  for (const l of lines) assert.deepEqual(Object.keys(l), ['slug', 'spend', 'credential', 'irreversible'])
  for (const h of lines[0].spend) {
    assert.deepEqual(Object.keys(h), ['word', 'at'])
    assert.ok(h.at.toLowerCase().includes(h.word.toLowerCase()), `${h.word} in ${h.at}`)
    assert.ok(!h.at.includes('\n'), 'newlines are folded')
  }
  const bad = spawnSync('python3', ['-I', '-B', MODULE, 'sweep', path.join(FIXTURES, 'no-such-note.md')], { encoding: 'utf8', env })
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /^gated_inputs: .*no-such-note\.md: /)
  assert.equal(spawnSync('python3', ['-I', '-B', MODULE], { encoding: 'utf8', env }).status, 2)
})

// ---- ADR 0038: a Cap is a promise. The stdin form `exposure -` the plan judge runs, and the one-line gate ----------
// The pricer's rules do not change (ADR 0038 § Consequences, *No pricer change*): `exposure -` reads ONE gate on stdin
// and prints the same reading as one JSON line, {"usd": "<amount>" | null, "why": "<reason>"}. The plan judge runs it
// on each top-level spend gate the engine parsed (task.workflow.js gatePricingBlock), quoted `<<'EOF'` so `$` and
// backticks in a gate never expand.

// p19-10's original gate (thread-skill-rollout-2026-10-17), from its archived note's line 157: the `## Approved plan`
// quote of its `### Gated inputs`, `> - ` stripped. Its line 49 (`## Approved gates`) carries the same gate plus
// ` (approved 2026-10-18)`, which prices `unrecognised clause: …` instead, so the bare form is the one the judge sees.
const P19_10 = 'spend: `claude plugin eval` re-runs of close-deletes-consumed-keeps-legacy and close-pending-doc-owns-continuation, --runs 3 each, Opus model and judge, before and after the fix plus at most one more iteration (up to 6 invocations, each --max-cost-usd 4) — cap 20 USD'
// ADR 0038 decision 1's restatements: the Cap holds the whole spend, the split goes in sub-bullets.
const P19_10_ONE_LINE = 'spend: claude plugin eval re-runs of the two close cases — cap 24 USD'
const P19_5_ONE_LINE = 'spend: two make evals runs, pre-trim and post-trim — cap 50 USD total'

// `exposure -` with `input` on stdin; args and env overridable. Returns {status, out (parsed when one JSON line), stderr}.
function cli(input, args = ['exposure', '-'], env = {}) {
  const r = spawnSync('python3', ['-I', '-B', MODULE, ...args], { input, env: { ...process.env, ...env } })
  const stdout = r.stdout.toString('utf8')
  let out = null
  try { out = JSON.parse(stdout) } catch { out = null }
  return { status: r.status, stdout, out, stderr: r.stderr.toString('utf8') }
}

test('ADR 0038: `exposure -` prices the one-line gates and names p19-10\'s `each`', () => {
  assert.ok(!P19_10.includes('(approved'), 'the fixture is the bare gate from line 157, never the annotated line 49')
  for (const [gate, want] of [
    [P19_10_ONE_LINE, { usd: '24', why: '' }],
    ['spend: claude plugin eval re-runs of the two close cases — cap 20 USD', { usd: '20', why: '' }],
    [P19_5_ONE_LINE, { usd: '50', why: '' }],
    ['spend: two make evals runs (pre-trim and post-trim) — cap 50 USD total', { usd: '50', why: '' }],
    // p37-4: the CLI prints the standing reading, so p19-10's gate prints its cap-only amount (its cap plus its
    // `--max-cost-usd 4`) and the plan judge never bounces it on wording alone; exposure() still asks (below).
    [P19_10, { usd: '24', why: '' }],
  ]) {
    const r = cli(gate + '\n')
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout.split('\n').filter(Boolean).length, 1, 'one JSON line')
    assert.deepEqual(r.out, want, gate)
  }
  const [full, stand] = py([{ op: 'exposure', gate: P19_10 }, { op: 'standing', gate: P19_10 }])
  assert.deepEqual(full, { usd: null, why: 'per/each outside the cap clause: each, each' }, 'the full reading still names its two each')
  assert.deepEqual(stand, { usd: '24', why: '', capOnly: 'per/each outside the cap clause: each, each' }, 'the standing reading carries it as capOnly')
})

// p37-4: the CLI prints standing_exposure()'s {usd, why}, never capOnly.
test('ADR 0038: `exposure -` agrees with standing_exposure() and holds under LC_ALL=C (the em dash still prices)', () => {
  const gates = [PROBE, FAST, FAST_COUNTED, 'spend: image API — cap US$40, plus US$30 for the fallback',
    'credential: the Replicate API key', 'spend: fast mode — cap US$12.50 per month', 'spend: x — cap 5 USD and cap 3 USD',
    STEER, P19_10, 'spend: probe — cap 1 USD x 3']
  const want = py(gates.map((gate) => ({ op: 'standing', gate })))
  gates.forEach((gate, i) => {
    for (const env of [{}, { LC_ALL: 'C', LANG: 'C' }]) {
      const r = cli(gate, undefined, env)
      assert.equal(r.status, 0, r.stderr)
      assert.deepEqual([num(r.out.usd), r.out.why], [num(want[i].usd), want[i].why], `${gate} ${JSON.stringify(env)}`)
    }
  })
  assert.deepEqual(cli(STEER + '\n').out, { usd: '1', why: '' }, 'the verbatim Steer gate prints exactly its cap, no capOnly key')
  const c = cli(P19_10_ONE_LINE + '\r\n', undefined, { LC_ALL: 'C', LANG: 'C' })
  assert.deepEqual(c.out, { usd: '24', why: '' }, 'a CRLF line under LC_ALL=C')
  // p48-4: a `€` with no number beside it is no amount, so the widest reading prices the bare gate at 2; `, soft` keeps
  // it asking, its why the cap-only reading's
  assert.equal(cli('spend: x — cap 2 USD for the €-priced tier, soft').stdout.includes('€'), true, 'the why is UTF-8, never ASCII-escaped')
})

test('ADR 0038: `exposure` misuse exits 2 naming the stdin form; two lines ask; bad UTF-8 exits 1', () => {
  for (const args of [['exposure'], ['exposure', P19_10_ONE_LINE], ['exposure', '-', 'extra']]) {
    const r = cli(P19_10_ONE_LINE, args)
    assert.equal(r.status, 2, JSON.stringify(args))
    assert.match(r.stderr, /exposure - <<'EOF'/, 'the usage line names the stdin form')
    assert.equal(r.stdout, '', 'nothing on stdout')
  }
  for (const empty of ['', '\n', '  \n\n']) {
    const r = cli(empty)
    assert.equal(r.status, 2, JSON.stringify(empty))
    assert.match(r.stderr, /no gate on stdin/)
  }
  const two = cli(`${P19_10_ONE_LINE}\n${P19_5_ONE_LINE}\n`)
  assert.equal(two.status, 0)
  assert.deepEqual(two.out, { usd: null, why: 'stdin holds 2 lines: pass one gate' })
  const bad = cli(Buffer.from([0x73, 0x70, 0xff, 0xfe, 0x0a]))
  assert.equal(bad.status, 1)
  assert.equal(bad.stdout, '')
})

test("ADR 0038: the judge's quoted heredoc keeps `$` literal; an unquoted one expands it away (control)", () => {
  const run = (open) => spawnSync('bash', ['-c', `python3 -I -B '${MODULE}' exposure - ${open}\nspend: probe — cap $5\nEOF\n`], { encoding: 'utf8' })
  const quoted = run("<<'EOF'")
  assert.equal(quoted.status, 0, quoted.stderr)
  assert.deepEqual(JSON.parse(quoted.stdout), { usd: '5', why: '' })
  const bare = run('<<EOF')
  assert.equal(bare.status, 0, bare.stderr)
  assert.deepEqual(JSON.parse(bare.stdout), { usd: null, why: 'no cap clause' }, 'unquoted, `$5` expands to nothing')
})

test('ADR 0038 pipeline: sub-bullets are commentary, the one gate prices 24 through `exposure -` and the standing approval signs it', () => {
  const T = loadEngine(['parseGatedInputs'])
  const plan = [
    'Planned on: abc', '### Files to modify', '- x', '### Gated inputs',
    `- ${P19_10_ONE_LINE}`,
    '  - up to 6 invocations at --max-cost-usd 4, --runs 3 each',
    ' - one more iteration at most, each --max-cost-usd 4',
    '\t- before and after the fix, Opus model and judge',
    '### Risks / unknowns', '- none',
  ].join('\n')
  const gates = Array.from(T.parseGatedInputs(plan))
  assert.deepEqual(gates, [P19_10_ONE_LINE], 'a 2-space, a one-space and a tab sub-bullet are all commentary')
  assert.deepEqual(cli(gates[0] + '\n').out, { usd: '24', why: '' })
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-promise-'))
  try {
    const home = path.join(D, 'home')
    fs.mkdirSync(path.join(home, '.config', 'thread'), { recursive: true })
    fs.writeFileSync(path.join(home, '.config', 'thread', 'rollouts.toml'), '[defaults]\nspend_approval_usd = 50\n')
    fs.mkdirSync(path.join(D, 'repo'))
    fs.writeFileSync(path.join(D, 'ro.md'), `---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 4\n---\n\n## Notes\n\nProject root: \`${path.join(D, 'repo')}\`\n\n## Queue\n\n- [[a]]\n`)
    fs.writeFileSync(path.join(D, 'a.md'), `---\ntags: [task]\nstatus: gate-pending\nrollout: "[[ro]]"\n---\n\n## Notes\n\nbody\n\n## Gated inputs (awaiting sign-off)\n\n${gates.map((g) => '- ' + g).join('\n')}\n`)
    const r = spawnSync('python3', ['-I', '-B', RECONCILE, 'approve-gates', '--standing', '--tasks', 'a', '--rollout', path.join(D, 'ro.md'),
      '--tasks-dir', D, '--date', '2026-10-18', '--now', '2026-10-18T09:00:00Z'],
    { encoding: 'utf8', env: { ...process.env, HOME: home, THREAD_EVENTS_DIR: EVENTS } })
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.ok(r.stdout.includes(`a: gate approved under the standing approval: ${P19_10_ONE_LINE} (exposure US$24 of US$50, file:defaults)`), r.stdout)
  } finally {
    fs.rmSync(D, { recursive: true, force: true })
  }
})

// ---- p37-4: unpriceable never means asked (ADR 0034's 2026-11-05 amendment) -------------------------------------------
// The standing reading prices a gate the full reading refuses from its one readable cap: rules 1-4 and 6 as ever, rule 5
// against the cap-only leftover list, outside the clause only plurals (7(ii)) and per-unit words (7(ix)), the value
// rule 9's sum. Each pin below names the reading it holds.

test('p37-4 the verbatim Steer gate: null in full on the bare 4, US$1 standing, covered at 200, the CLI exactly {usd: "1", why: ""}', () => {
  const [full, stand, cov] = py([{ op: 'exposure', gate: STEER }, { op: 'standing', gate: STEER }, { op: 'covered', gate: STEER, limit: 200 }])
  assert.deepEqual(full, { usd: null, why: 'a number outside the cap clause: 4' }, '"per the task note" is no rate; the bare 4 of "Haiku 4.5" is')
  assert.deepEqual(stand, { usd: '1', why: '', capOnly: 'a number outside the cap clause: 4' })
  assert.deepEqual([cov.covered, cov.usd], [true, '1'])
  const r = cli(STEER + '\n')
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(r.out, { usd: '1', why: '' }, 'no capOnly key: the plan judge reads {usd, why} only')
  assert.equal(r.stdout, '{"usd": "1", "why": ""}\n')
})

test('p37-4 monotone: a USD amount outside the clause is summed in both readings, and a malformed one asks in both', () => {
  const [a, b, c, d] = py([{ op: 'standing', gate: 'spend: probe, US$500 — cap 1 USD' },
    { op: 'standing', gate: 'spend: probe, US$500 per run — cap 1 USD' },
    { op: 'exposure', gate: 'spend: probe, US$5k per run — cap 1 USD' }, { op: 'standing', gate: 'spend: probe, US$5k per run — cap 1 USD' }])
  assert.deepEqual(a, { usd: '501', why: '', capOnly: '' }, 'priced in full')
  assert.deepEqual(b, { usd: '501', why: '', capOnly: 'per/each outside the cap clause: per' }, 'cap-only, never below the full sum')
  assert.deepEqual(c, { usd: null, why: 'malformed amount: US$5k' })
  assert.deepEqual(d, { usd: null, why: 'malformed amount: US$5k', capOnly: '' })
})

test('p37-4 Do 2: per/each is a rate only before a unit; prose per is none; 7(ix) holds the per-Login words', () => {
  const prose = ['spend: image batch per the brief — cap US$5', 'spend: x per the task note — cap US$5', 'spend: x per ADR 0038 — cap US$5']
  const proseGot = py(prose.map((gate) => ({ op: 'exposure', gate })))
  // `per ADR 0038` drops its per but keeps its bare number, which only the full reading asks
  assert.deepEqual(proseGot, [{ usd: '5', why: '' }, { usd: '5', why: '' }, { usd: null, why: 'a number outside the cap clause: 0038' }])
  const rates = [['per run', 'per'], ['per-run', 'per'], ['per-call', 'per'], ['per-image', 'per'], ['per 1,000 tokens', 'per'],
    ['Per day', 'Per'], ['each night', 'each'], ['each of the runs', 'each'], ['one call each', 'each'], ['each --max-cost-usd 4', 'each'],
    ['per/run', 'per'], ['per 1k', 'per'], ['3 each, then', 'each']]
  const rateGot = py(rates.map(([w]) => ({ op: 'exposure', gate: `spend: x ${w} — cap US$5` })))
  rates.forEach(([w, word], i) => assert.equal(rateGot[i].why.startsWith(`per/each outside the cap clause: ${word}`), true, `${w}: ${rateGot[i].why}`))
  const [five] = py([{ op: 'exposure', gate: 'spend: x — cap US$5, US$5 each for the runs' }])
  assert.deepEqual(five, { usd: null, why: 'per/each outside the cap clause: each' }, '`US$5 each`: straight after a digit')
  for (const w of ['per-Login', 'each Login']) {
    assert.deepEqual(exposure(`spend: x ${w} — cap US$5`), { usd: null, why: `per/each outside the cap clause: ${w.slice(0, 3) === 'per' ? 'per' : 'each'}` }, w)
  }
  // 7(ix): a per-unit word no earlier rule names, in both readings
  for (const w of ['per the dummy Login', 'each new Login']) {
    const g = `spend: x ${w} — cap 5 USD`
    const [f, st] = py([{ op: 'exposure', gate: g }, { op: 'standing', gate: g }])
    assert.deepEqual(f, { usd: null, why: 'per-Login cap with no Login count' }, `${w}: full`)
    assert.deepEqual(st, { usd: null, why: 'per-Login cap with no Login count', capOnly: '' }, `${w}: standing`)
  }
  assert.deepEqual([exposure(PROBE), exposure(FAST_COUNTED)], [{ usd: '9', why: '' }, { usd: '150', why: '' }], 'PROBE and FAST_COUNTED unchanged')
})

// Review round 1 (p37-4): RATE_RE is rule 7(i)'s alone. On the cap itself any per/each/every asks in both readings,
// whatever follows it, as before p37-4: a rate on the cap never prices as a bare total. `_clause()` reads a substring,
// so RATE_RE's `(?<=\d\s)each` could never see the cap's digit there.
test('p37-4 a per/each/every on the cap itself asks in both readings, whatever follows; prose per outside the clause still prices', () => {
  // [gate, its clause]: the review's shapes, each priced as its bare cap before this pin
  const gates = [['spend: egress — cap US$0.10 per GB', 'per GB'], ['spend: x — cap US$5 per developer', 'per developer'],
    ['spend: x — cap US$5 per org', 'per org'], ['spend: x — cap US$2 per sample', 'per sample'],
    ['spend: probes — cap US$5 each for the images', 'each for the images'],
    ['spend: probes — cap US$5 each across the models', 'each across the models'],
    // p48-4 moved `cap US$2 per developer for 3 developers` to its own block: the widest reading counts it, 6
    ['spend: x — cap US$5 per generated image', 'per generated image']]
  const got = py(gates.flatMap(([gate]) => [{ op: 'exposure', gate }, { op: 'standing', gate }]))
  gates.forEach(([gate, c], i) => {
    assert.deepEqual(got[2 * i], { usd: null, why: `unrecognised clause: ${c}` }, `${gate}: full`)
    assert.deepEqual(got[2 * i + 1], { usd: null, why: `unrecognised clause: ${c}`, capOnly: '' }, `${gate}: standing`)
  })
  assert.equal(covered('spend: egress — cap US$0.10 per GB', 200).covered, false, 'a per-GB cap is never covered as a 10-cent total')
  // controls: the prose `per` outside the clause prices in both readings, and so does a month on the cap
  const [prose, proseSt, month] = py([{ op: 'exposure', gate: 'spend: x per the task note — cap US$5' },
    { op: 'standing', gate: 'spend: x per the task note — cap US$5' }, { op: 'standing', gate: 'spend: x — cap US$5 per month' }])
  assert.deepEqual([prose, proseSt, month], [{ usd: '5', why: '' }, { usd: '5', why: '', capOnly: '' }, { usd: '5', why: '', capOnly: '' }])
})

// ADR 0034's 2026-11-05 amendment, residuals (iii) and (iv): outside the clause a per/each rate RATE_RE cannot see (its
// unit not straight after it, or off RATE_UNITS) reads x1 in the full reading, the value the cap-only reading gives
// anyway; the same words on the cap ask (the test above).
test('accepted residual (ADR 0034 amendment iii, iv): outside the clause `per generated image` and `each such call` read x1', () => {
  const gates = ['spend: image API per generated image — cap US$5', 'spend: image API, each such call — cap US$5']
  const got = py(gates.flatMap((gate) => [{ op: 'exposure', gate }, { op: 'standing', gate }]))
  gates.forEach((gate, i) => {
    assert.deepEqual(got[2 * i], { usd: '5', why: '' }, `${gate}: full`)
    assert.deepEqual(got[2 * i + 1], { usd: '5', why: '', capOnly: '' }, `${gate}: standing`)
  })
})

test('p37-4 the cap-only clause: prose beside the cap signs at it; a rate, multiplier, %, plus, widening word, currency or per-unit noun asks', () => {
  // signs at the cap, capOnly the full reading's why (the last three are accepted residuals: a count on the cap with no
  // rate word reads as the cap, the implementer's ceiling)
  const sign = ['(Haiku 4.5)', 'for the 3 probes', 'for 3 runs', 'for 10k tokens', 'for both probes']
  const signGot = py(sign.map((c) => ({ op: 'standing', gate: `spend: probe — cap 1 USD ${c}` })))
  sign.forEach((c, i) => assert.deepEqual(signGot[i], { usd: '1', why: '', capOnly: `unrecognised clause: ${c}` }, c))
  // still asks, with the full reading's why (p48-4 moved `x 3`, `3x`, `three times`, `for the dummy Login` and `(US$15
  // with retries)` to its own block: the widest reading prices them)
  const ask = ['plus 20%', 'plus 30 more', '+ 2', 'per big run', '/1k tokens', 'a day', 'for 3 Logins',
    'soft', 'before tax', 'each', 'per day', 'every run', 'daily', 'per new Login']
  const askGot = py(ask.flatMap((c) => [{ op: 'exposure', gate: `spend: probe — cap US$1 ${c}` }, { op: 'standing', gate: `spend: probe — cap US$1 ${c}` }]))
  ask.forEach((c, i) => {
    assert.deepEqual(askGot[2 * i], { usd: null, why: `unrecognised clause: ${c}` }, `${c}: full`)
    assert.deepEqual(askGot[2 * i + 1], { usd: null, why: `unrecognised clause: ${c}`, capOnly: '' }, `${c}: standing`)
  })
  const [perLogin, counted] = py([{ op: 'standing', gate: 'spend: x — cap US$1 per Login' }, { op: 'standing', gate: 'spend: x — cap US$1 per Login across 3 Logins' }])
  assert.deepEqual(perLogin, { usd: null, why: 'per-Login cap with no Login count', capOnly: '' })
  assert.deepEqual(counted, { usd: '3', why: '', capOnly: '' }, 'the per-unit count still multiplies')
})

test('p37-4 cap-only outside the clause: rules 1-4 and 6, plurals and per-unit words ask; other prose reads as the cap (accepted residuals)', () => {
  // p48-4 moved `cap 1 USD and cap 2 USD`, `cap 30 AUD`, `cap US$1k`, `cap US$40 to US$60`, `A$500 of credits` and
  // `probe in dollars` to its own block: the widest reading prices them
  const ask = [['credential: the dummy Login — cap 1 USD', 'not a spend gate'], ['spend: probe — no cap', 'no cap clause'],
    ['spend: fast mode on the Logins — cap 1 USD', 'plural unit outside the cap clause: Logins'],
    ['spend: fast mode — cap 50 USD, per Login per month', 'per-Login cap with no Login count'],
    ['spend: fast mode at US$2 per-Login — cap 5 USD', 'per-Login cap with no Login count'],
    ['spend: fast mode on every Login — cap 5 USD', 'per-Login cap with no Login count'],
    ['spend: fast mode on a Login — cap 5 USD', 'per-Login cap with no Login count'],
    ['spend: fast mode, US$2/Login — cap 5 USD', 'per-Login cap with no Login count'],
    [FAST, 'per-Login cap with no Login count']]
  const askGot = py(ask.map(([gate]) => ({ op: 'standing', gate })))
  ask.forEach(([gate, why], i) => assert.deepEqual(askGot[i], { usd: null, why, capOnly: '' }, gate))
  const waived = [['spend: soft probe — cap 1 USD', 'widening word outside the cap clause: soft'], ['spend: 3 runs — cap 1 USD', 'a number outside the cap clause: 3'],
    ['spend: probe, plus 20% — cap 1 USD', 'percentage outside the cap clause: %'], ['spend: probe ×3 — cap 1 USD', 'multiplier outside the cap clause: ×'],
    ['spend: CI each night — cap 1 USD', 'per/each outside the cap clause: each']]
  const waivedGot = py(waived.map(([gate]) => ({ op: 'standing', gate })))
  waived.forEach(([gate, why], i) => assert.deepEqual(waivedGot[i], { usd: '1', why: '', capOnly: why }, gate))
  assert.deepEqual(standing('spend: CI on every push — cap 1 USD'), { usd: '1', why: '', capOnly: '' }, 'every push: x1 in full already')
  assert.equal(num(standing(PROBE).usd), 9, "control: p18-7's `every signed-in Claude Login` still passes in full")
})

// ---- p48-4: a spend plainly under the limit never asks (ADR 0034's 2026-11-13 amendment) ------------------------------
// A gate neither earlier reading prices is read at its widest: every amount its line names (a range at its top, a rate
// times its stated most count, a split summed, another currency at its ceiling rate), so long as one amount comes
// straight after a cap word. `widest` carries the cap-only reading's why. The p37-4 pins above that still read null
// (per developer, each for the images, per day, every run, daily, a day, /1k tokens, plus 30 more, + 2, US$5k per run,
// …) now run through all three readings.

// [gate, usd at its widest, the cap-only reading's why]
const P48_RULING = [
  ['spend: x — cap 10 USD for the runs; cap 5 USD for the judge', '15', '2 cap clauses'],
  ['spend: x — cap US$10 plus US$5 for the judge', '15', 'unrecognised clause: plus US$5 for the judge'],
  ['spend: probe — cap US$1 (US$15 with retries)', '16', 'unrecognised clause: (US$15 with retries)'],
  ['spend: x — cap US$40 to US$60', '60', 'range: US$40 to US$60'],
  ['spend: x — cap 10-15 USD', '15', 'no cap clause'],
  ['spend: x — cap US$0.50 per call, at most 40 calls', '20', 'unrecognised clause: per call'],
  ['spend: x — cap 2 USD per run for 5 runs', '10', 'unrecognised clause: per run for 5 runs'],
  ['spend: x — cap 2 USD per run for five runs', '10', 'unrecognised clause: per run for five runs'],
  ['spend: x — cap US$1 each, at most 5 images', '5', 'unrecognised clause: each'],
  ['spend: x — cap US$1 per call, at most 10 calls; cap US$2 per run, at most 5 runs', '20', '2 cap clauses'],
  ['spend: x — cap US$0.50 per call, 40-50 calls', '25', 'unrecognised clause: per call'],
  ['spend: gpt-4.1 calls — cap 10 USD; cap US$0.01 per call, at most 500 calls', '15', '2 cap clauses'],
  ['spend: probe — cap 1 USD x 3', '3', 'unrecognised clause: x 3'],
  ['spend: probe — cap US$1 three times', '3', 'unrecognised clause: three times'],
  ['spend: x — cap 10 USD; cap 5 USD, run twice', '30', '2 cap clauses'],
  ['spend: x — cap US$2 per developer for 3 developers', '6', 'unrecognised clause: per developer for 3 developers'],
  ['spend: x — up to US$5', '5', 'no cap clause'],
  ['spend: x — max A$30', '35.10', 'no cap clause'],
  ['spend: x — budget of €20', '33.80', 'no cap clause'],
  ['spend: x — limit: US$10', '10', 'no cap clause'],
]

test('p48-4 the ruling\'s wordings price at their widest, `widest` naming the cap-only refusal, and are covered at 200', () => {
  const got = py(P48_RULING.flatMap(([gate]) => [{ op: 'standing', gate }, { op: 'covered', gate, limit: 200 }]))
  P48_RULING.forEach(([gate, usd, widest], i) => {
    assert.deepEqual(got[2 * i], { usd, why: '', capOnly: '', widest }, gate)
    assert.deepEqual([got[2 * i + 1].covered, got[2 * i + 1].usd], [true, usd], `${gate}: covered at 200`)
  })
})

test('p48-4 the ceiling table, and another currency read at its ceiling rate (a word at the widest currency it names)', () => {
  const cur = [['spend: x — cap 30 AUD', '35.10'], ['spend: x — cap A$30', '35.10'], ['spend: x — cap €20', '33.80'],
    ['spend: x — cap £10', '22.30'], ['spend: x — cap 50 dollars', '58.50'], ['spend: x — cap 1000 JPY', '14'],
    ['spend: x — cap 50 cents', '0.85']]
  const [table, ...got] = py([{ op: 'ceiling' }, ...cur.map(([gate]) => ({ op: 'standing', gate }))])
  assert.deepEqual(table, { USD: '1', AUD: '1.17', NZD: '0.93', CAD: '1.16', EUR: '1.69', GBP: '2.23', JPY: '0.0140' })
  cur.forEach(([gate, usd], i) => assert.deepEqual(got[i], { usd, why: '', capOnly: '', widest: 'no cap clause' }, gate))
})

test('p48-4 the CLI prints the widest amount with an empty why, never the widest key', () => {
  const r = cli('spend: x — cap 30 AUD\n')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, '{"usd": "35.10", "why": ""}\n')
})

// Round 2: WIDENING gains `±` and the uncapped words, so inside the cap clause both earlier readings ask on them (each
// signed at 10 before p48-4). Control: the widening test's `cap US$50; soft, no hard cap` stays covered at 50, unedited
// (outside the clause the cap-only reading still waives them, p37-4's residual).
test('p48-4 WIDENING gains `±` and the uncapped words: on the cap they ask in both earlier readings', () => {
  const cases = [['spend: x — cap US$10 ± 2', 'unrecognised clause: ± 2'],
    ['spend: x — cap US$10 (no limit on retries)', 'unrecognised clause: (no limit on retries)'],
    ['spend: x — cap US$10 (unlimited retries)', 'unrecognised clause: (unlimited retries)']]
  const got = py(cases.flatMap(([gate]) => [{ op: 'exposure', gate }, { op: 'standing', gate }, { op: 'covered', gate, limit: 200 }]))
  cases.forEach(([gate, why], i) => {
    assert.deepEqual(got[3 * i], { usd: null, why }, `${gate}: full`)
    assert.deepEqual(got[3 * i + 1], { usd: null, why, capOnly: '' }, `${gate}: standing`)
    assert.equal(got[3 * i + 2].covered, false, `${gate}: never covered`)
  })
})

test('p48-4 still asks: each widest step names its why, and the standing reading keeps the cap-only why with no widest key', () => {
  const steps = [
    ['credential: x — cap 1 USD', 'not a spend gate'],
    ['spend: x — cap US$5 per Login across 3 Logins; cap US$1 for the judge', 'a per-unit word: per Login'],
    ['spend: x — cap US$5 plus 20%', 'a percentage: %'],
    ['spend: x — cap US$50 soft', 'a widening word: soft'],
    ['spend: x — US$10 so far, no cap', 'a widening word: no cap'],
    ['spend: x — cap TBD; last run cost US$10', 'a widening word: cap TBD'],
    ['spend: OpenAI usage — no limit set; last month US$12', 'a widening word: no limit'],
    ['spend: x — not capped; US$10 so far', 'a widening word: not capped'],
    ['spend: x — without a cap; US$10 so far', 'a widening word: without a cap'],
    ['spend: x — cap: none; US$10 so far', 'a widening word: cap: none'],
    ['spend: probe — no cap', 'a widening word: no cap'],
    ['spend: x — cap US$10 ± 2', 'a widening word: ±'],
    ['spend: x — cap 10 USD; cap 5 USD, typically', 'a widening word: typically'],
    ['spend: x — cap 30 AUD, unlimited retries', 'a widening word: unlimited'],
    ['spend: x — cap US$5; cap US$1 plus 30 more', 'a widening word: plus'],
    ['spend: x — cap fifty USD', 'an amount in words: fifty USD'],
    ['spend: x — cap 5000 minor units', 'minor units: 5000 minor units'],
    ['spend: x — cap ¥1000', 'an unknown or ambiguous currency: ¥'],
    ['spend: x — cap HK$5', 'an unknown or ambiguous currency: HK$'],
    ['spend: x — cap ~US$5', 'an approximate amount: ~'],
    ['spend: x — cap c. US$10', 'an approximate amount: c.'],
    ['spend: x — cap est. US$10', 'an approximate amount: est.'],
    ['spend: x — cap ≈US$10', 'an approximate amount: ≈'],
    ['spend: x — cap US$5x', 'malformed amount: US$5x'],
    ['spend: some API', 'it names no amount'],
    ['spend: x — US$10 for the runs', 'it states no cap'],
    ['spend: rate-limit probe — US$10', 'it states no cap'],
    ['spend: x — run `--max-cost-usd 4`; US$10 so far', 'it states no cap'],
    ['spend: x — the cap is US$10', 'it states no cap'], // a named over-ask: a word between the cap and its amount
    ['spend: x — cap US$1 before discounts', 'a widening word: before'],
    ['spend: x — cap US$5 per 1k tokens', 'a rate per a count: per 1'],
    ['spend: x — cap US$0.50 per call, at most 40 calls per day', 'a rate beyond the amounts: per day'],
    ['spend: x — cap US$1 per call, at most 5 calls, all models', 'a count in words: all'],
    ['spend: x — cap US$1 per run, up to 10 runs across 3 models', 'a count in another unit: 3 models'],
    ['spend: x — cap US$0.50 per call, at most 40 runs', 'a count in another unit: 40 runs'],
    ['spend: Haiku 4.5 — cap US$0.01 per call, at most 500 calls', 'a number the rate cannot place: 4.5'],
    ['spend: x — cap US$0.50 per call, at most 40', 'a number the rate cannot place: 40'],
    ['spend: x — cap US$0.10 per GB', 'a rate with no stated most: US$0.10 per GB'],
  ]
  const got = py(steps.flatMap(([gate]) => [{ op: 'widest', gate }, { op: 'standing', gate }]))
  steps.forEach(([gate, why], i) => {
    assert.deepEqual(got[2 * i], { usd: null, why }, `${gate}: widest`)
    const st = got[2 * i + 1]
    assert.deepEqual([st.usd, 'widest' in st, st.capOnly], [null, false, ''], `${gate}: standing null, no widest key`)
  })
  // the standing reading keeps the cap-only reading's why, as before p48-4
  assert.deepEqual(got[2 * 10 + 1], { usd: null, why: 'no cap clause', capOnly: '' }, 'spend: probe — no cap')
  assert.deepEqual(got[2 * 5 + 1], { usd: null, why: 'no cap clause', capOnly: '' }, 'cap TBD')
})

test('p48-4 over the line, now priced: A$500 of credits reads 586 and is not covered at 200', () => {
  const gate = 'spend: probe, A$500 of credits — cap 1 USD'
  const [st, cov] = py([{ op: 'standing', gate }, { op: 'covered', gate, limit: 200 }])
  assert.deepEqual(st, { usd: '586', why: '', capOnly: '', widest: 'non-USD or ambiguous currency: A$5' })
  assert.deepEqual([cov.covered, cov.usd], [false, '586'])
})

// The Verify: the spend gates under US$200 of thread-skill-rollout-2026-10-26 (p27-5's two, from its archived note's
// `## Approved gates`) and of the 2026-11-03 smart-slider rollout, verbatim with their ` (approved …)` suffixes
// stripped. They already sign before p48-4 (a regression pin); Cartesia's free-tier gate, the vault's own null, still
// asks.
const P27_5 = 'spend: scored `claude plugin eval` runs through `make evals` on Opus model and judge with transcripts kept, one invocation per case: `make evals EVAL_ARGS="--case <name> --runs 3 --concurrency 3 --max-cost-usd 5 --trust-plugin --keep-temp --output-dir <scratch>/invN --report <scratch>/invN/report.html --json <scratch>/invN/run.json"` for handoff-ends-with-next, handoff-router-dispatch-skips-next and handoff-manual-dry-run, the same with `--runs 1` for handoff-fork-now, then at most one reserve re-run of one case after a B1/B2 fix — cap 15 USD'
const P27_5_RESCORE = 'spend: one scored `make evals` invocation of handoff-router-dispatch-skips-next at --runs 3 (Opus model and judge, --trust-plugin --keep-temp, scratch output) on the branch head, to score its amended grader — cap 3 USD'
const SS_COST = 'spend: AWS Cost Explorer API requests — cap 5 USD'
const SS_SPEED = 'spend: AWS CloudWatch Logs Insights queries and S3 reads for the caught-upload corpus and end-to-end timings — cap 10 USD'
const CARTESIA = 'spend: Cartesia API usage (adapter live verification: one voices listing + one short timestamp-granularity synth call; then bake-off auditions) — cap: free tier only, $0 — no subscription or paid plan; if free-tier credits cannot cover the felt test, stop and report rather than upgrade.'

test('p48-4 the Verify: the 10-26 and 11-03 spend gates sign at 20, 3, 5 and 10 with no widest key; Cartesia still asks', () => {
  const gates = [[P27_5, '20'], [P27_5_RESCORE, '3'], [SS_COST, '5'], [SS_SPEED, '10']]
  const got = py([...gates.flatMap(([gate]) => [{ op: 'standing', gate }, { op: 'covered', gate, limit: 200 }]), { op: 'standing', gate: CARTESIA }])
  gates.forEach(([gate, usd], i) => {
    assert.deepEqual([got[2 * i].usd, 'widest' in got[2 * i]], [usd, false], gate)
    assert.equal(got[2 * i + 1].covered, true, `${gate}: covered at 200`)
  })
  assert.deepEqual(got[8], { usd: null, why: 'no cap clause', capOnly: '' }, 'Cartesia: `+` with no amount after it')
})

test('p48-4 a per-unit gate is the full reading\'s alone', () => {
  const [counted, split, aud] = py([{ op: 'standing', gate: 'spend: x — cap US$5 per Login across 3 Logins' },
    { op: 'standing', gate: 'spend: x — cap US$5 per Login across 3 Logins; cap US$1 for the judge' },
    { op: 'standing', gate: 'spend: x — cap 30 AUD per Login across 2 Logins' }])
  assert.deepEqual(counted, { usd: '15', why: '', capOnly: '' })
  assert.deepEqual(split, { usd: null, why: '2 cap clauses', capOnly: '' })
  assert.deepEqual(aud, { usd: null, why: 'no cap clause', capOnly: '' })
})

test('p48-4 the pins the ruling flips, and the edges: bound words, ranges, magnitudes, months and several rates', () => {
  // moved from the p37-4 tests above (the rest of their flips are rows of P48_RULING, the currency test and A$500's)
  const flips = [['spend: probe — cap US$1 3x', '3', 'unrecognised clause: 3x'],
    ['spend: probe — cap US$1 for the dummy Login', '1', 'unrecognised clause: for the dummy Login'],
    ['spend: x — cap 1 USD and cap 2 USD', '3', '2 cap clauses'],
    ['spend: x — cap US$1k', '1000', 'malformed amount: US$1k'],
    ['spend: probe in dollars — cap 1 USD', '1', 'non-USD or ambiguous currency: dollars']]
  const edges = [
    ['spend: x — cap US$5 up to US$10', '15'], // two governed amounts
    ['spend: x — budget: €20', '33.80'], ['spend: x — limited to US$10', '10'], ['spend: x — ceiling of US$5', '5'],
    ['spend: x — no more than US$5', '5'], // a bound word, never a negation
    ['spend: x — capped at most US$5', '5'], // overlapping bound words
    ['spend: x — max US$5 — 10 USD', '15'], // a spaced em dash is the clause separator: two amounts
    ['spend: x — max US$10–5', '10'], // a descending range reads its max
    ['spend: x — max €10 to US$15', '25.35'], // a currency on either end, the higher ceiling
    ['spend: x — max US$5 or US$10', '10'], ['spend: x — max 5k USD', '5000'],
    ['spend: x — max US$20/month for 3 months', '20'], // a month counts x1, as in the full reading
    ['spend: x — max US$1 per call, at most 5 calls; max US$2 per run, at most 3 runs', '11'], // several rates sum
    ['spend: x — cap US$10; no capacity issues', '10'], // `no capacity` is no negation
    ['spend: x — cap (US$10)', null], ['spend: x — hard-cap US$10', null], // over-asks: it states no cap
    ['spend: x — max US$1 per run, at most 3 runs, --runs 3', null], // a stray number on a rate line
    ['spend: x — max US$5-a-day', null], // a hyphenated rate is still a rate beyond the amounts
    ['spend: x — cap US$5 plus fees', null], ['spend: x — cap US$5 + one short', null],
  ]
  const got = py([...flips.map(([gate]) => ({ op: 'standing', gate })), ...edges.map(([gate]) => ({ op: 'widest', gate }))])
  flips.forEach(([gate, usd, widest], i) => assert.deepEqual(got[i], { usd, why: '', capOnly: '', widest }, gate))
  edges.forEach(([gate, usd], i) => assert.equal(got[flips.length + i].usd, usd, `${gate}: ${got[flips.length + i].why}`))
})

test('p48-4 accepted residuals r1, r2 and r5, and the named over-asks', () => {
  const cases = [
    ['spend: x — cap 30 AUD for 3 runs', '35.10'], // r1: a count beside a total, on a line with no rate, reads once
    ['spend: x — cap 10 USD; cap 5 USD; 1000 rupees for the API', '15'], // r2: an unknown currency word is not read…
    ['spend: x — cap US$1 per call, at most 5 calls; 1000 rupees', null], // …but on a rate line it is a count in another unit
    ['spend: x — cap $10; cap $5', '15'], // r5: a bare $ is USD
    ['spend: x — cap 10 USD; cap 5 USD for the judge, per the brief', null], // over-ask: prose per
    ['spend: soft launch probe — cap 10 USD; cap 5 USD', null], // over-ask: a widening word in the description
  ]
  const got = py(cases.map(([gate]) => ({ op: 'standing', gate })))
  cases.forEach(([gate, usd], i) => assert.equal(got[i].usd, usd, `${gate}: ${got[i].why}`))
})

// Round 2 of the PR's review: four under-reads, each gate's true widest reading over the line (or off the table), so
// each is pinned not covered at 200. `[gate, usd at its widest | null, why]`, read by the widest reading alone.
function widestAt200(cases) {
  const got = py(cases.flatMap(([gate]) => [{ op: 'widest', gate }, { op: 'covered', gate, limit: 200 }]))
  cases.forEach(([gate, usd, why], i) => {
    assert.deepEqual(got[2 * i], { usd, why: why || '' }, gate)
    assert.equal(got[2 * i + 1].covered, usd !== null && Number(usd) <= 200, `${gate}: covered at 200 iff its widest is`)
  })
}

test('p48-4 W5c(iv): a unit counted more than once sums its counts, each range at its top; two multipliers on a rate ask', () => {
  widestAt200([
    ['spend: API, cap US$1 per call, at most 150 calls; and 150 calls for the retry pass', '300'], // read 150 before
    ['spend: x — cap US$1 each, at most 5 images, 3-4 images for the retry', '9'],
    ['spend: x — cap US$0.50 per call, 40-50 calls', '25'], // control: one count, its range at its top
    ['spend: x — cap US$5 each, x3, x4', null, 'more than one multiplier on a rate: x3, x4'], // they may compound
    ['spend: x — cap US$5 each, x3', '15'], // control: one multiplier counts the each
  ])
  assert.deepEqual(standing('spend: API, cap US$1 per call, at most 150 calls; and 150 calls for the retry pass'),
    { usd: '300', why: '', capOnly: '', widest: 'unrecognised clause: per call' })
})

test('p48-4 W5/W6: a multiplier range reads at its top, after the amount or unattached', () => {
  widestAt200([
    ['spend: API, max US$60, run 3-4 times', '240'], // read 60 before: `_NUM_START` refused the 4 after `-`
    ['spend: API, max US$10, run 2-3x', '30'], // read 10
    ['spend: API, max US$10, x3-4', '40'], // read 30
    ['spend: API, max US$10, ×3–4', '40'],
    ['spend: API, max US$10, run two or three times', '30'],
    ['spend: API, max US$10, run 3 to 4 times', '40'], // control: read so before
    ['spend: API, max US$10 x 3 to 4', '40'], // straight after the amount (Q_MULT_RE), read 30 before
    ['spend: API, max US$10 2-3x', '30'],
    ['spend: x — cap US$5 each, run 3-4 times', '20'], // on a rate line, the each's count
  ])
})

test('p48-4 W3: a dollar marker after its number is an amount (r5: a bare `$` is USD), and rule 6 asks on it', () => {
  widestAt200([
    ['spend: API, max US$10 and 500$ for the retries', '510'], // read 10 before
    ['spend: API, max US$10 and 500 US$ for the retries', '510'],
    ['spend: API, max US$10 and 500 A$ for the retries', '595'],
    ['spend: API, max US$10 and 500€ for the retries', '855'], // control: a trailing € read so before
    ['spend: x — max US$10 for 3 $5 runs', '15'], // a `$` before a number is that number's prefix (r1 waives the 3)
    ['spend: x — max US$10 (`echo 5 $HOME`)', '10'], // a `$` before a letter is a shell variable, no amount
  ])
  // the cap-only reading read rule 2's tokens alone, so `cap US$10 and 500$` signed at 10: rule 6 now asks on it, and
  // the widest reading prices it
  const gate = 'spend: API, cap US$10 and 500$ for the retries'
  const [full, st, cov] = py([{ op: 'exposure', gate }, { op: 'standing', gate }, { op: 'covered', gate, limit: 200 }])
  assert.deepEqual(full, { usd: null, why: 'non-USD or ambiguous currency: 500$' })
  assert.deepEqual(st, { usd: '510', why: '', capOnly: '', widest: 'non-USD or ambiguous currency: 500$' })
  assert.equal(cov.covered, false)
  assert.equal(standing('spend: API, cap US$10 and 500 A$ for the retries').usd, '595')
})

test('p48-4 W2(f) and rule 6: a number beside an ISO 4217 code off the table asks in every reading; a word never', () => {
  widestAt200([
    ['spend: API, max US$10 and 50 KWD', null, 'an unknown or ambiguous currency: KWD'], // about US$163: read 10 before
    ['spend: API, max US$10 and CHF 500', null, 'an unknown or ambiguous currency: CHF'],
    ['spend: API, max US$10 and 50KWD', null, 'an unknown or ambiguous currency: KWD'],
    ['spend: x — max US$10 on a PHP 8 runtime', null, 'an unknown or ambiguous currency: PHP'], // a named over-ask
    ['spend: API, max US$10 (GPT 4)', '10'], // GPT is no ISO code
    ['spend: API, max US$10, try 3 times', '30'], // upper case only: `try` is a word, never TRY
    ['spend: API, max US$10 and 50 kwd', '10'], // r2: a code in lower case is a word, not read
  ])
  const cases = [['spend: API, cap US$10 and 50 KWD', 'non-USD or ambiguous currency: KWD'],
    ['spend: API, cap US$10 and CHF 500', 'non-USD or ambiguous currency: CHF']]
  const got = py(cases.flatMap(([gate]) => [{ op: 'exposure', gate }, { op: 'standing', gate }]))
  cases.forEach(([gate, why], i) => {
    assert.deepEqual(got[2 * i], { usd: null, why }, `${gate}: full`)
    assert.deepEqual(got[2 * i + 1], { usd: null, why, capOnly: '' }, `${gate}: the cap-only reading signed it at 10 before`)
  })
})

// Round 3, the PR's second review: one range joiner for amounts and counts (an unspaced em dash included), one N for a
// multiplier and a noun count (thousands grouped by commas), and a marked range whose far end repeats its marker. Each
// read below its widest before; `3x-4x` names US$240, over the line.
test('p48-4 round 3: a repeated-marker range, a grouped N and an unspaced em dash read whole, at the top', () => {
  widestAt200([
    ['spend: API, max US$60, 3x-4x', '240'], // read 180 before: covered at 200
    ['spend: API, max US$60, run 3x-4x', '240'],
    ['spend: API, max US$60 3x-4x', '240'], // straight after the amount
    ['spend: API, max US$10, 3x–4x', '40'], // read 120 before: two multipliers
    ['spend: API, max US$10, 3x—4x', '40'],
    ['spend: API, max US$10, x3-x4', '40'], // read 120 before
    ['spend: API, max US$10, ×3–×4', '40'],
    ['spend: API, max US$10, 3×–4×', '40'],
    ['spend: API, max US$0.25 x 1,000', '250'], // read 0.25 before: `x 1`, the WE passing on the comma
    ['spend: API, max US$0.25 × 1,000 renders', '250'],
    ['spend: API, max US$0.25, run 1,000 times', '250'],
    ['spend: API, max US$60, x3—4', '240'], // read 180 before: an unspaced em dash joins a count as it joins an amount
    ['spend: x — cap US$1 per call, at most 40—50 calls', '50'], // and a noun count's
    ['spend: API, max US$10, run thrice', '30'], // a multiplier word, read as `triple` is
  ])
})

// W5e, the multiplier backstop: a multiplier marker left once the phrases are read, or a number touching a read one,
// asks; it never reads the multiplier at its bottom.
test('p48-4 W5e: a multiplier the grammar reads only in part asks, its why naming it', () => {
  const why = (m) => `a multiplier the reading cannot place: ${m}`
  widestAt200([
    ['spend: API, max US$60, 3x-4', null, why('3x-4')], // read 180 before
    ['spend: API, max US$60, 3x or 4', null, why('3x or 4')], // read 180
    ['spend: API, max US$10 x 1.5', null, why('x 1.5')], // read 10: a decimal multiplier asks (a named over-ask)
    ['spend: API, max US$10, 1.5x', null, why('1.5x')],
    ['spend: API, max US$10, x 1,0000', null, why('x 1,0000')],
    ['spend: API, max US$10, 3 × 4 runs', null, why('3 × 4')], // read 30
    ['spend: API, max US$10, 4 x3', null, why('4 x3')],
    ['spend: API, max US$10, x three hundred', null, why('x three hundred')], // read 30
    ['spend: API, max US$10, 2kx', null, why('2kx')], // read 10
    ['spend: API, max US$10, x thirteen', null, why('x thirteen')], // read 10: N in words stops at twelve
    ['spend: API, max US$10, x(3-4)', null, why('x(3-4)')], // read 10
    ['spend: API, max US$0.25 * 1000 renders', null, why('* 1000')], // read 0.25
    ['spend: API, max US$10, run several times', null, why('times')], // read 10
    ['spend: API, max US$10, tenfold', null, why('tenfold')],
    ['spend: x — cap US$5 each, run 3x-4', null, why('3x-4')], // on a rate line too, before W5c
    ['spend: x — max US$10 for response times', null, why('times')], // a named over-ask: `times` in prose
    ['spend: x — max US$10/month (cron `0 5 * * *`)', null, why('5 *')], // a named over-ask: a cron line's `*`
    ['spend: x — max US$10 for 512x512 renders', '10'], // control: an `x` inside a token is no multiplier
    ['spend: x — max US$10, run quintuple', '10'], // r3: a multiplier word off the lists reads x1
  ])
})

test('p48-4 round 3: MULTIPLIER gains `thrice`, `quadruple` and `N-fold`, and the cap-only clause a `*`, each read x1 before', () => {
  const cases = [['spend: x — cap US$1 thrice', 'unrecognised clause: thrice', '3'],
    ['spend: x — cap US$1 * 3', 'unrecognised clause: * 3', null], // the cap-only reading signed it at 1
    ['spend: x — cap US$1 quadruple', 'unrecognised clause: quadruple', '4'],
    ['spend: x — cap US$1 tenfold', 'unrecognised clause: tenfold', null],
    // outside the clause the cap-only reading waives a multiplier, as it does `run twice` (p37-4's residual)
    ['spend: x — cap US$1, 3-fold', 'multiplier outside the cap clause: 3-fold', '1']]
  const got = py(cases.flatMap(([gate]) => [{ op: 'exposure', gate }, { op: 'standing', gate }]))
  cases.forEach(([gate, why, usd], i) => {
    assert.deepEqual(got[2 * i], { usd: null, why }, `${gate}: full`)
    assert.equal(got[2 * i + 1].usd, usd, `${gate}: standing`)
  })
})

test('p48-4 round 3: rule 6 asks on an unknown letters-`$` marker beside a number, so no reading signs at the cap', () => {
  const cases = [['spend: API, cap US$10 and S$500 for the retries', 'non-USD or ambiguous currency: S$5', 'S$'],
    ['spend: API, cap US$10 and HK$500 for the retries', 'non-USD or ambiguous currency: HK$5', 'HK$'],
    ['spend: API, cap US$10 and 500 HK$ for the retries', 'non-USD or ambiguous currency: 500 HK$', 'HK$']]
  // controls: a known dollar after its number still prices (round 2), and a shell variable is no marker
  const controls = [['spend: API, cap US$10 and 500 A$ for the retries', '595'], ['spend: API, cap US$10 (`echo $HOME`)', '10']]
  const got = py([...cases.flatMap(([gate]) => [{ op: 'exposure', gate }, { op: 'standing', gate },
    { op: 'widest', gate }, { op: 'covered', gate, limit: 200 }]), ...controls.map(([gate]) => ({ op: 'standing', gate }))])
  cases.forEach(([gate, why, mark], i) => {
    assert.deepEqual(got[4 * i], { usd: null, why }, `${gate}: full`)
    assert.deepEqual(got[4 * i + 1], { usd: null, why, capOnly: '' }, `${gate}: the cap-only reading signed it at 10 before`)
    assert.deepEqual(got[4 * i + 2], { usd: null, why: `an unknown or ambiguous currency: ${mark}` }, `${gate}: widest`)
    assert.equal(got[4 * i + 3].covered, false, `${gate}: never covered`)
  })
  controls.forEach(([gate, usd], i) => assert.equal(got[4 * cases.length + i].usd, usd, gate))
})

test("p48-4, p56-7 the plan judge's cap-count and other-currency sentences are coupled to the pricer: each example prints what the fragment says", () => {
  const T = loadEngine(['gatePricingBlock'])
  const frag = T.gatePricingBlock({ gatePricer: '/x/gated_inputs.py' }, 'Planned on: abc\n### Gated inputs\n- spend: x — cap 1 USD\n### Risks / unknowns\n- none').replace(/\s+/g, ' ')
  const none = frag.match(/List a gate whose "usd" is null whatever its own line holds: no amount at all \(`([^`]+)`, `([^`]+)`\)/)
  const split = frag.match(/a split of two or more caps prices at their sum \(`([^`]+)` prints (\d+)\)/)
  const cur = frag.match(/The pricer prices a cap in another currency at its ceiling rate \(`([^`]+)` prints an amount\); one it still cannot read, such as `([^`]+)`, which it reports as "no cap clause", may be listed\./)
  assert.ok(none && split && cur, frag)
  assert.deepEqual(cli(`${none[1]}\n`).out, { usd: null, why: 'no cap clause' }, none[1])
  assert.deepEqual(cli(`spend: x — ${none[2]}\n`).out, { usd: null, why: 'no cap clause' }, none[2])
  assert.deepEqual(cli(`spend: x — ${split[1]}\n`).out, { usd: split[2], why: '' }, split[1])
  assert.deepEqual(cli(`spend: x — ${cur[1]}\n`).out, { usd: '35.10', why: '' })
  assert.deepEqual(cli(`spend: x — ${cur[2]}\n`).out, { usd: null, why: 'no cap clause' })
})

// ---- the test-Login reading (p37-4) ---------------------------------------------------------------------------------
const LOGINS = ['dummy']
const NO_LOGINS = 'no test Logins declared (set [defaults] test_logins in ~/.config/thread/rollouts.toml)'
const DUMMY = 'credential: the dummy Claude Login, to run that probe'   // verbatim from the archived Steer note's line 55

test('p37-4 the test-Login reading: each why in order; names matched ignoring case, a possessive, Claude optional, a live probe', () => {
  const ok = [[DUMMY, ['dummy']], ['credential: a live probe on the dummy Login', ['dummy']], ["credential: the Dummy Login's history", ['dummy']],
    ['credential: the dummy login, live-run', ['dummy']], ['- Credential: the dummy Claude Login', ['dummy']],
    ['credential: the dummy Login, then the dummy Claude Login again', ['dummy']]]
  assert.deepEqual(py(ok.map(([gate]) => ({ op: 'login', gate, logins: LOGINS }))), ok.map(([, names]) => ({ names, why: '' })))
  const cases = [
    ['spend: the dummy Login — cap 1 USD', 'not a credential gate'],
    ['credential: access to the dummy Claude Login', 'deny word: access'],   // a known false ask, pinned
    ["credential: the dummy Claude Login's session token", 'deny word: token'],   // a known false ask, pinned
    ["credential: the dummy Login's OAuth token", 'deny word: OAuth'],
    ['credential: the dummy Claude Login and the live Stripe account', 'deny word: live'],
    ['credential: livemode on the dummy Login', 'deny word: livemode'],
    ['credential: the production dummy Login', 'deny word: production'],
    ['credential: wipe the dummy Login', 'deny word: wipe'],
    ['credential: the dummy Login and STRIPE_SECRET', 'an env key beside a Login: STRIPE_SECRET'],
    ['credential: the dummy Claude Login and the Stripe test account', 'another credential beside the Login: account'],
    ['credential: the dummy Login and the GitHub PAT', 'another credential beside the Login: PAT'],
    ['credential: the dummy Login and its API', 'another credential beside the Login: API'],
    ['credential: the dummy Login from .env.local', 'another credential beside the Login: .env'],
    ['credential: the dummy Login and the deploy keys', 'another credential beside the Login: keys'],
    // step 5 (review round 1): nothing joined beside the Login; each of these signed as `test Login dummy` before it
    ["credential: the dummy Login and Lachy's Gmail", 'something joined to the Login: and'],
    ['credential: the dummy Login and the Supabase service role', 'something joined to the Login: and'],
    ['credential: the dummy Login and the GitHub admin rights on lachyts/thread-skill', 'something joined to the Login: and'],
    ['credential: the dummy Login, then sign in as lachy@animately.com', 'an address beside the Login: lachy@animately.com'],
    ['credential: the dummy Login (lachy+dummy@animately.com).', 'an address beside the Login: lachy+dummy@animately.com'],
    ['credential: the dummy Login plus the Stripe dashboard', 'something joined to the Login: plus'],
    ['credential: the dummy Login & the deploy box', 'something joined to the Login: &'],
    ['credential: the dummy Login + Gmail', 'something joined to the Login: +'],
    ["credential: the dummy Login as well as Lachy's Gmail", 'something joined to the Login: as well as'],
    ['credential: the dummy Login along  with Gmail', 'something joined to the Login: along with'],
    ['credential: the dummy Login; the main Login', 'something joined to the Login: ;'],
    ['credential: the dummy Login OR the main Login', 'something joined to the Login: OR'],
    // a known false ask, pinned: two declared Logins joined by `and` ask too (list them with a comma or `then`)
    ['credential: the dummy Login and the dummy Claude Login', 'something joined to the Login: and'],
    ['credential: the Logins', 'more than one Login: Logins'],
    ['credential: Login for the probe', 'a Login it cannot name'],
    ['credential: the dummy account', 'another credential beside the Login: account'],
    ['credential: the dummy probe', 'it names no Login'],
    ['credential: the animately Login', 'animately is not a declared test Login'],
    ['credential: the Claude Login', 'the is not a declared test Login'],   // the leftmost name wins
    ['credential: the dummy Login, then the animately Login', 'animately is not a declared test Login'],
    // the order: steps 2-4 name their own word before step 5's conjunction (`and STRIPE_SECRET`, `and the GitHub PAT`
    // above), and step 5 runs before the naming steps 6-8, so a second Login joined by `and` asks on its conjunction
    ['credential: the dummy Login and the animately Login', 'something joined to the Login: and'],
  ]
  const got = py(cases.map(([gate]) => ({ op: 'login', gate, logins: LOGINS })))
  cases.forEach(([gate, why], i) => assert.deepEqual(got[i], { names: null, why }, gate))
  // steps 1-6 need no Logins: a gate they pass says NO_LOGINS_WHY with none declared, [] or null
  const [none, empty, pre, joined] = py([{ op: 'login', gate: DUMMY, logins: null }, { op: 'login', gate: DUMMY, logins: [] },
    { op: 'login', gate: 'credential: access to the dummy Claude Login', logins: null },
    { op: 'login', gate: "credential: the dummy Login and Lachy's Gmail", logins: null }])
  assert.deepEqual([none, empty], [{ names: null, why: NO_LOGINS }, { names: null, why: NO_LOGINS }])
  assert.deepEqual(pre, { names: null, why: 'deny word: access' }, 'a deny word says so with no Logins')
  assert.deepEqual(joined, { names: null, why: 'something joined to the Login: and' }, 'a conjunction says so with no Logins')
  // the accepted residual (module docstring 5; ADR 0034 amendment vi): a second thing in plain prose with no deny word,
  // env key, credential noun, `@` or conjunction passes; the annotation names only the Login
  const residual = ['credential: the dummy Login to push to the npm registry', "credential: the dummy Login, then Lachy's Gmail"]
  assert.deepEqual(py(residual.map((gate) => ({ op: 'login', gate, logins: LOGINS }))), residual.map(() => ({ names: ['dummy'], why: '' })))
  assert.deepEqual(py([{ op: 'login', gate: 'credential: the Dummy Login', logins: ['DUMMY'] }])[0], { names: ['DUMMY'], why: '' }, 'the declared spelling')
})

test('p37-4 has_login_phrase: a Login word and no env token; the class path keeps an env-token gate', () => {
  const got = py([DUMMY, 'credential: the Logins', 'credential: test-mode STRIPE_SECRET (sk_test_) for the dummy Login',
    'credential: the dummy account', 'credential: Stripe test-mode keys STRIPE_SECRET (sk_test_)', 'Login: no colon text'].map((gate) => ({ op: 'has_login', gate })))
  assert.deepEqual(got, [true, true, false, false, false, false])
})

test('p37-4 login_annotation: its text, one `)` last, stripped by GATE_ANNOT_RE and unapprovedGates; a `)` in a part raises', () => {
  const T = loadEngine(['unapprovedGates'])
  const [ann, bad] = py([{ op: 'login_annotation', date: '2026-10-14', names: ['dummy'], source: 'file:defaults' },
    { op: 'login_annotation', date: '2026-10-14', names: ['a)'], source: 'file:defaults' }])
  assert.equal(ann, '(approved 2026-10-14 under the standing approval: test Login dummy, from file:defaults)')
  assert.match(bad.error, /an annotation part holds a '\)'/)
  assert.deepEqual(py([{ op: 'strip', gate: DUMMY, line: `${DUMMY} ${ann}` }]), [true])
  assert.deepEqual([...T.unapprovedGates([DUMMY], [`${DUMMY} ${ann}`])], [])
})

// ---- p39-3: the sweep records a declared test Login -----------------------------------------------------------------
// schedule § 3.6 and orient reshuffle R3 (c) record a credential hit whose `login.names` the sweep set, never asking it
// ahead; every other hit keeps today's rule. The CLI reads the declared test Logins itself, lazily (module docstring 1).
const TEST_LOGIN = path.join(FIXTURES, 'test-login.md')
const DUMMY_READ = { names: ['dummy'], why: '' }
// The credential hits schedule § 3.6 would still ask ahead: those whose `login.names` the sweep did not set.
const asked = (s) => s.credential.filter((h) => !h.login?.names)

test('p39-3 the sweep records a declared test Login: recorded with ["dummy"], asked with []', () => {
  const [rec, ask, today] = py([{ op: 'sweep', path: TEST_LOGIN, logins: ['dummy'] }, { op: 'sweep', path: TEST_LOGIN, logins: [] },
    { op: 'sweep', path: TEST_LOGIN }])
  for (const s of [rec, ask, today]) {
    assert.deepEqual([s.spend, s.irreversible], [[], []], 'the fixture holds no spend or irreversible hit')
    assert.ok(s.credential.length > 0, 'its gate is a credential hit')
  }
  for (const h of rec.credential) assert.deepEqual(h.login, DUMMY_READ, h.at)
  assert.deepEqual(asked(rec), [], 'with ["dummy"] nothing is asked ahead')
  for (const h of ask.credential) assert.deepEqual(h.login, { names: null, why: NO_LOGINS }, h.at)
  assert.ok(asked(ask).length > 0, 'with [] it asks ahead as today')
  for (const h of today.credential) assert.deepEqual(Object.keys(h), ['word', 'at'], "with no logins: today's shape")
})

test('p39-3 the line rule: only a `credential:` gate line naming a Login reads; its `(approved …)` suffix, `>` markers and CR stripped', () => {
  const GATE = `- ${DUMMY}`
  const TOKEN = { names: null, why: 'deny word: token' }
  const cases = [
    ['Mind the token count of the brief.', null],   // prose: no key
    ["- credential: the dummy Claude Login's session token", TOKEN],   // both hits, one line reading
    ['- credential: the animately Login', { names: null, why: 'animately is not a declared test Login' }],
    [`${GATE} (approved 2026-11-03)`, DUMMY_READ],   // the verbatim Steer line, its suffix kept
    [`${GATE} (Approved 2026-11-03)`, DUMMY_READ],
    [`${GATE} (approved 2026-11-06 under the standing approval: test Login dummy, from file:defaults)`, DUMMY_READ],
    [`> ${GATE}`, DUMMY_READ],
    [`> > ${GATE} (approved 2026-11-03)\r\nthe next line`, DUMMY_READ],
    [`  ${GATE}`, DUMMY_READ],   // an indented sub-bullet is a gate (gate_kind strips the marker)
    ['- Credential: the Dummy Login, to run the probe', DUMMY_READ],   // the declared spelling
    [`1. ${DUMMY}`, null],   // a numbered line is no gate: fail closed
    ['- Planner: word each test-Login gate as `credential: the <name> Claude Login, <use>`; keep `token` off that line', null],
    ['- credential: the dummy Login and the GitHub PAT', { names: null, why: 'another credential beside the Login: PAT' }],
  ]
  const got = py(cases.map(([text]) => ({ op: 'sweep_text', text, logins: LOGINS })))
  cases.forEach(([text, want], i) => {
    assert.ok(got[i].credential.length > 0, `${text}: a credential hit`)
    for (const h of got[i].credential) {
      if (want === null) assert.deepEqual(Object.keys(h), ['word', 'at'], `${text}: no login key`)
      else assert.deepEqual(h.login, want, `${text}: ${h.word}`)
    }
  })
  assert.equal(got[1].credential.length, 2, 'credential and token: both hits on the one line')
  // control: unstripped, the standing approval's own annotation names a second Login, `test`
  assert.deepEqual(py([{ op: 'login', gate: cases[5][0], logins: LOGINS }])[0], { names: null, why: 'test is not a declared test Login' })
})

test('p39-3 APPROVED_SUFFIX_RE is GATE_ANNOT_RE (pattern and flags), and both strip an uppercase `(Approved …)`', () => {
  const [[gi, rr]] = py([{ op: 'suffix_re' }])
  assert.deepEqual(gi, rr, 'the copy holds the same pattern and flags')
  // behavioural: the annotation reads `test is not a declared test Login` unless stripped, so a case-sensitive copy fails
  const line = `${DUMMY} (Approved 2026-11-06 under the standing approval: test Login dummy, from file:defaults)`
  const [stripped, s] = py([{ op: 'strip', gate: DUMMY, line }, { op: 'sweep_text', text: `- ${line}`, logins: LOGINS }])
  assert.equal(stripped, true, 'GATE_ANNOT_RE strips it')
  assert.deepEqual(s.credential.map((h) => h.login), [DUMMY_READ], 'APPROVED_SUFFIX_RE strips it')
})

test("p39-3 schedule's test-Login Planner line is coupled to the reader: its example reads dummy; each word it keeps off asks", () => {
  const schedule = fs.readFileSync(path.join(root, 'skills', 'schedule', 'SKILL.md'), 'utf8')
  const s7 = schedule.slice(schedule.indexOf('### 7. '), schedule.indexOf('### 7.5. '))
  const line = s7.split('\n').find((l) => l.startsWith('- Planner: word each test-Login gate'))
  assert.ok(line, 'schedule § 7 has the test-Login Planner line')
  const examples = [...line.matchAll(/`(credential: [^`]*<name>[^`]*)`/g)].map((m) => m[1])
  assert.deepEqual(examples, ['credential: the <name> Claude Login, <use>'], 'one backticked example')
  const fill = (use) => examples[0].replace('<name>', 'dummy').replace('<use>', use)
  assert.deepEqual(py([{ op: 'login', gate: fill('to run the probe'), logins: LOGINS }])[0], DUMMY_READ, 'the example, filled')
  const off = ['access', 'token', 'session token', 'OAuth', 'secret', 'live Stripe', 'prod', 'API', 'account', 'key', 'PAT', '.env',
    'and the main Login', 'as lachy@x.com', 'STRIPE_KEY']
  const got = py(off.map((w) => ({ op: 'login', gate: fill(`to run the probe with ${w}`), logins: LOGINS })))
  off.forEach((w, i) => {
    assert.equal(got[i].names, null, `${w} asks`)
    assert.ok(got[i].why && got[i].why !== NO_LOGINS, `${w}: ${got[i].why}`)
  })
  assert.deepEqual(py([{ op: 'login', gate: fill('for a live probe'), logins: LOGINS }])[0], DUMMY_READ, 'control: a live probe reads dummy')
})

// The CLI's lazy settings read: every spawn under a temp HOME, so the operator's own rollouts.toml never enters.
const DECLARED = 'schema = 5\n\n[defaults]\ntest_logins = ["dummy"]\n'
const REFUSED = 'schema = 4\n\n[defaults]\ntest_logins = ["dummy"]\n'   // test_logins is a schema-5 key
const REFUSED_LINE = /^gated_inputs: test_logins: .*rollouts\.toml:\d+: rollout\.test_logins is a schema-5 key but the file says schema = 4/
function tempHome(t, toml) {
  const H = fs.mkdtempSync(path.join(os.tmpdir(), 'gated-inputs-home-'))
  t.after(() => fs.rmSync(H, { recursive: true, force: true }))
  if (toml != null) {
    fs.mkdirSync(path.join(H, '.config', 'thread'), { recursive: true })
    fs.writeFileSync(path.join(H, '.config', 'thread', 'rollouts.toml'), toml)
  }
  return H
}
const sweepCli = (H, notes, { script = MODULE, flags = ['-I', '-B'] } = {}) => spawnSync('python3', [...flags, script, 'sweep', ...notes],
  { encoding: 'utf8', env: { ...process.env, HOME: H, THREAD_EVENTS_DIR: EVENTS } })
const jsonLines = (r) => r.stdout.split('\n').filter(Boolean).map((l) => JSON.parse(l))
const errLines = (r) => r.stderr.split('\n').filter(Boolean)
const logins = (r) => jsonLines(r).flatMap((l) => l.credential.map((h) => h.login))

test('p39-3 the CLI reads the declared test Logins: ["dummy"] records, no file reads NO_LOGINS_WHY, both exit 0 with no stderr', (t) => {
  const declared = sweepCli(tempHome(t, DECLARED), [TEST_LOGIN])
  assert.deepEqual([declared.status, declared.stderr], [0, ''])
  assert.ok(logins(declared).length > 0)
  for (const l of logins(declared)) assert.deepEqual(l, DUMMY_READ)
  const none = sweepCli(tempHome(t, null), [TEST_LOGIN])
  assert.deepEqual([none.status, none.stderr], [0, ''])
  for (const l of logins(none)) assert.deepEqual(l, { names: null, why: NO_LOGINS })
})

test('p39-3 a refused rollouts.toml: one test_logins stderr line, exit 1, and the note still printed with no login key', (t) => {
  const r = sweepCli(tempHome(t, REFUSED), [TEST_LOGIN])
  assert.equal(r.status, 1)
  assert.equal(errLines(r).length, 1, r.stderr)
  assert.match(errLines(r)[0], REFUSED_LINE)
  assert.equal(jsonLines(r).length, 1)
  for (const h of jsonLines(r)[0].credential) assert.deepEqual(Object.keys(h), ['word', 'at'], 'no login: every hit keeps the ask')
})

test('p39-3 the read is lazy: a refused file never errs a note with no Login gate, nor one whose reading stops at steps 1-6', (t) => {
  const H = tempHome(t, REFUSED)
  const plain = sweepCli(H, [path.join(FIXTURES, 'chorus-p18-7.md'), path.join(FIXTURES, 'shell-vars.md')])
  assert.deepEqual([plain.status, plain.stderr], [0, ''], 'no credential gate: the file is never read')
  const note = path.join(H, 'deny.md')
  fs.writeFileSync(note, "# A probe\n\n- credential: the dummy Claude Login's session token\n")
  const deny = sweepCli(H, [note])
  assert.deepEqual([deny.status, deny.stderr], [0, ''], 'steps 1-6 never read the settings')
  assert.deepEqual(logins(deny), [{ names: null, why: 'deny word: token' }, { names: null, why: 'deny word: token' }])
})

test('p39-3 stderr follows note order: an unreadable note first, then the one test_logins line, written once', (t) => {
  const r = sweepCli(tempHome(t, REFUSED), [path.join(FIXTURES, 'no-such-note.md'), TEST_LOGIN, TEST_LOGIN])
  assert.equal(r.status, 1)
  const err = errLines(r)
  assert.equal(err.length, 2, r.stderr)
  assert.match(err[0], /^gated_inputs: .*no-such-note\.md: /)
  assert.match(err[1], REFUSED_LINE)
  assert.equal(jsonLines(r).length, 2, 'both readable notes printed')
  for (const l of jsonLines(r)) for (const h of l.credential) assert.deepEqual(Object.keys(h), ['word', 'at'])
})

test('p39-3 the CLI writes no bytecode: a copy of the three scripts run with no -B leaves no __pycache__ (control: without the flag it does)', (t) => {
  const H = tempHome(t, DECLARED)
  const dirs = ['copy', 'ctl'].map((n) => fs.mkdtempSync(path.join(os.tmpdir(), `gated-inputs-${n}-`)))
  t.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })
  const [C, D] = dirs
  const src = path.join(root, 'skills', '_shared', 'scripts')
  for (const d of dirs) for (const f of ['gated_inputs.py', 'rollout-settings.py', 'ladder.py']) fs.copyFileSync(path.join(src, f), path.join(d, f))
  const FLAG = 'sys.dont_write_bytecode = True'
  const text = fs.readFileSync(MODULE, 'utf8')
  assert.equal(text.split(FLAG).length, 2, 'the loader sets the flag on exactly one line')
  fs.writeFileSync(path.join(D, 'gated_inputs.py'), text.replace(FLAG, 'pass'))
  // rollout-settings.py guards its own load of ladder.py (p58-2), so the control drops that file's flags too
  fs.writeFileSync(path.join(D, 'rollout-settings.py'), fs.readFileSync(path.join(src, 'rollout-settings.py'), 'utf8').replaceAll(FLAG, 'pass'))
  const caches = (dir) => fs.readdirSync(dir, { recursive: true }).filter((p) => p.split(path.sep).includes('__pycache__'))
  // plain `python3 -I` (no -B, no pycache prefix): -I ignores PYTHONDONTWRITEBYTECODE, so the harness cannot mask it
  const r = sweepCli(H, [TEST_LOGIN], { script: path.join(C, 'gated_inputs.py'), flags: ['-I'] })
  assert.deepEqual([r.status, r.stderr], [0, ''])
  assert.deepEqual(logins(r), [DUMMY_READ], 'the loader ran')
  assert.deepEqual(caches(C), [], 'no __pycache__ beside the copied scripts')
  const c = sweepCli(H, [TEST_LOGIN], { script: path.join(D, 'gated_inputs.py'), flags: ['-I'] })
  assert.deepEqual([c.status, c.stderr], [0, ''])
  const made = fs.existsSync(path.join(D, '__pycache__')) ? fs.readdirSync(path.join(D, '__pycache__')) : []
  assert.ok(made.some((f) => /^rollout-settings\.cpython-.*\.pyc$/.test(f)), `control: rollout-settings bytecode written: ${made}`)
  assert.ok(made.some((f) => /^ladder\.cpython-.*\.pyc$/.test(f)), `control: ladder bytecode written: ${made}`)
})

// ---- the test-credential reading (ADR 0063) -----------------------------------------------------------------------
// p8-1's two gates, verbatim from Archive/smart-slider-p8-1-credit-packs-on-the-slider.md (the ` (approved …)` stripped);
// p8-2's and p8-3's staging gates, verbatim from smart-slider-rollout-2026-10-28's task notes.
const P8_1_G1 = "credential: Stripe test-mode keys STRIPE_SECRET (sk_test_) and STRIPE_PUBLISHABLE_KEY (pk_test_) in the task tree's .env.local"
const P8_1_G2 = "credential: staging Supabase SUPABASE_SERVICE_ROLE_KEY (project geyyptxqiovujgbiecsp) in the task tree's .env.local"
const P8_2_G = "credential: staging Supabase SUPABASE_SERVICE_ROLE_KEY (project geyyptxqiovujgbiecsp) in the task tree's .env.local, for the Verify run (a throwaway staging test user topped up with add_credits, then the 5-GIF batch spends its credits)"
const P8_3_G = "credential: the staging Supabase SUPABASE_SERVICE_ROLE_KEY (project geyyptxqiovujgbiecsp), already in this task tree's copied .env.local, used by Verify to create a throwaway test user, fetch its sign-in code, read its credit balance and delete it"
const REF = 'geyyptxqiovujgbiecsp'
const CLS = { file: '/x/.env.local', keys: [{ name: 'STRIPE_SECRET', prefix: 'sk_test_' }, { name: 'STRIPE_PUBLISHABLE_KEY', prefix: 'pk_test_' },
  { name: 'SUPABASE_SERVICE_ROLE_KEY', supabase_project: REF }] }
const OFF = 'no test-credential class for this repo (set test_credentials in its [repo."owner/name"] table in ~/.config/thread/rollouts.toml)'
const reading = (gate, cls = CLS) => py([{ op: 'credential', gate, cls }])[0]

test('the test-credential reading: each step names its why, the class-independent steps first', () => {
  const cases = [
    ['spend: x — cap US$5 total', CLS, 'not a credential gate'],
    ['credential: test-mode STRIPE_SECRET (sk_test_), then wipe the test customers', CLS, 'deny word: wipe'],
    ["credential: STRIPE_SECRET (sk_test_) in the task tree's .env.local", CLS, 'no test-mode, staging or sandbox word'],
    ['credential: the tests read STRIPE_SECRET (sk_test_)', CLS, 'no test-mode, staging or sandbox word'], // `tests` is no mode word
    [P8_1_G1, null, OFF],
    ['credential: test-mode STRIPE_WEBHOOK_SECRET (whsec_)', CLS, 'STRIPE_WEBHOOK_SECRET is not a declared test credential'],
    ["credential: Stripe test-mode keys in the task tree's .env.local", CLS, 'it names no declared test credential'],
    ['credential: test-mode STRIPE_SECRET (pk_test_)', CLS, 'pk_test_ is not the declared prefix of a key it names'],
    ['credential: staging SUPABASE_SERVICE_ROLE_KEY (project abcdefghijklmnopqrst)', CLS,
      'abcdefghijklmnopqrst is not the declared Supabase project of a key it names'],
    ['credential: staging STRIPE_SECRET (sk_test_) for project geyyptxqiovujgbiecsp', CLS,
      'geyyptxqiovujgbiecsp is not the declared Supabase project of a key it names'], // a ref of a key it does not name
  ]
  const got = py(cases.map(([gate, cls]) => ({ op: 'credential', gate, cls })))
  cases.forEach(([gate, , why], i) => assert.deepEqual(got[i], { names: null, why }, gate))
})

test("p8-1's two gates, p8-2's and p8-3's staging gates read their declared keys", () => {
  const got = py([P8_1_G1, P8_1_G2, P8_2_G, P8_3_G, `- Credential: ${P8_1_G2.slice('credential: '.length)}`].map((gate) => ({ op: 'credential', gate, cls: CLS })))
  assert.deepEqual(got, [
    { names: ['STRIPE_SECRET', 'STRIPE_PUBLISHABLE_KEY'], why: '' },
    { names: ['SUPABASE_SERVICE_ROLE_KEY'], why: '' },
    { names: ['SUPABASE_SERVICE_ROLE_KEY'], why: '' },
    { names: ['SUPABASE_SERVICE_ROLE_KEY'], why: '' },
    { names: ['SUPABASE_SERVICE_ROLE_KEY'], why: '' }, // a list marker and a capitalised kind are normalised first
  ])
})

test('the deny rules: live or prod at a word start or after _, the irreversible list and the deny nouns, the whole word quoted', () => {
  const cases = [
    ['credential: test-mode SUPABASE_PROD_KEY', 'PROD'],
    ['credential: test-mode STRIPE_LIVE_KEY', 'LIVE'],
    ['credential: test-mode STRIPE_SECRET (sk_prod_)', 'prod'],
    ['credential: Production Supabase SUPABASE_SERVICE_ROLE_KEY', 'Production'],
    ['credential: test-mode STRIPE_SECRET with livemode off', 'livemode'],
    ['credential: test-mode STRIPE_SECRET (sk_live_)', 'live'],
    ['credential: Stripe live keys STRIPE_SECRET (sk_live_)', 'live'],
    ['credential: staging SUPABASE_SERVICE_ROLE_KEY, then delete production rows', 'delete production'],
    ['credential: staging SUPABASE_SERVICE_ROLE_KEY, which cannot be undone', 'cannot be undone'],
    ['credential: the staging Postgres password', 'password'],
    ['credential: a test-mode GitHub token GH_TOKEN', 'token'],
    ['credential: staging OAuth client STAGING_CLIENT_ID', 'OAuth'],
    ['credential: the staging ssh key', 'ssh'],
    ['credential: the staging deploy private key', 'private key'],
    ['credential: the staging AWS access key AWS_KEY_ID', 'access key'],
    ['credential: staging read access to SUPABASE_SERVICE_ROLE_KEY', 'access'],
    ['credential: the staging session cookies', 'cookies'],
    ['credential: test-mode STRIPE_SECRET from the keychain', 'keychain'],
    ['credential: test-mode STRIPE_SECRET from 1Password', '1Password'],
    ['credential: the staging GPG passphrase', 'passphrase'],
  ]
  const got = py(cases.map(([gate]) => ({ op: 'credential', gate, cls: CLS })))
  cases.forEach(([gate, word], i) => assert.deepEqual(got[i], { names: null, why: `deny word: ${word}` }, gate))
})

test('the order: a gate no class could sign says its own why, with or without a class (S3\'s Replicate gate)', () => {
  const CRED = 'credential: the Replicate API key from 1Password'
  assert.deepEqual(reading(CRED, CLS), { names: null, why: 'deny word: API key' })
  assert.deepEqual(reading(CRED, null), { names: null, why: 'deny word: API key' })
  assert.deepEqual(reading("credential: Stripe live keys STRIPE_SECRET (sk_live_)", null), { names: null, why: 'deny word: live' })
})

test('known false asks (ADR 0063 residual ii): Stripe\'s own "API keys" and "secret key", STRIPE_PRODUCT_ID, "lives"', () => {
  const cases = [
    ['credential: test-mode STRIPE_PRODUCT_ID', 'deny word: PRODUCT'],
    ["credential: Stripe test-mode API keys STRIPE_SECRET (sk_test_) in the task tree's .env.local", 'deny word: API keys'],
    ['credential: Stripe test secret key STRIPE_SECRET (sk_test_)', 'deny word: secret'],
    ['credential: the test-mode STRIPE_SECRET (sk_test_) that lives in .env.local', 'deny word: lives'],
  ]
  const got = py(cases.map(([gate]) => ({ op: 'credential', gate, cls: CLS })))
  cases.forEach(([gate, why], i) => assert.deepEqual(got[i], { names: null, why }, gate))
})

test('accepted residual (i): a second credential in prose, and the GitHub PAT, pass the reading; the annotation names only the proved key', () => {
  const PROSE = 'credential: test-mode STRIPE_SECRET (sk_test_) and the Replicate key from the vault'
  const PAT = "credential: test-mode STRIPE_SECRET (sk_test_) and the GitHub PAT in the task tree's .env.local"
  assert.deepEqual(reading(PROSE), { names: ['STRIPE_SECRET'], why: '' })
  assert.deepEqual(reading(PAT), { names: ['STRIPE_SECRET'], why: '' }, '`PAT` has no _, so it is no env token, and no deny noun')
  const [ann] = py([{ op: 'cred_annotation', date: '2026-11-01', names: reading(PAT).names, file: CLS.file, source: 'file:repo' }])
  assert.equal(ann, '(approved 2026-11-01 under the standing approval: test credential STRIPE_SECRET present in /x/.env.local, class from file:repo)',
    'the boundary: the annotation names STRIPE_SECRET alone and the file')
})

test("schedule's test-credential Planner examples read their keys (the guidance is coupled to the reader); API keys inserted asks", () => {
  const schedule = fs.readFileSync(path.join(root, 'skills', 'schedule', 'SKILL.md'), 'utf8')
  const s7 = schedule.slice(schedule.indexOf('### 7. '), schedule.indexOf('### 7.5. '))
  const line = s7.split('\n').find((l) => l.startsWith('- Planner: word each test-credential gate'))
  assert.ok(line, 'schedule § 7 has the test-credential Planner line')
  const examples = [...line.matchAll(/`(credential: [^`]*<NAME>[^`]*)`/g)].map((m) => m[1])
  assert.equal(examples.length, 2, 'two backticked examples, a prefix key and a project key')
  const fill = (ex, k) => ex.replace('<NAME>', k.name).replace('<prefix>', k.prefix ?? '').replace('<ref>', k.supabase_project ?? '')
  const filled = [fill(examples[0], CLS.keys[0]), fill(examples[1], CLS.keys[2])]
  assert.deepEqual(py(filled.map((gate) => ({ op: 'credential', gate, cls: CLS }))),
    [{ names: ['STRIPE_SECRET'], why: '' }, { names: ['SUPABASE_SERVICE_ROLE_KEY'], why: '' }], filled.join(' | '))
  assert.deepEqual(reading(filled[0].replace('test-mode', 'test-mode API keys')), { names: null, why: 'deny word: API keys' }, 'control')
})

// ---- the env file and the value proof (ADR 0063) --------------------------------------------------------------------

// One driver run under a 10 s deadline: a read that blocked (a FIFO opened without O_NONBLOCK) fails the test, never the suite.
function pyT(reqs) {
  const r = spawnSync('python3', ['-I', '-B', '-c', DRIVER, MODULE, RECONCILE, JSON.stringify(reqs)], {
    encoding: 'utf8', timeout: 10000, env: { ...process.env, THREAD_EVENTS_DIR: EVENTS },
  })
  assert.equal(r.signal, null, 'the read returned (no block)')
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
function scratch(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gated-env-'))
  t.after(() => fs.rmSync(d, { recursive: true, force: true }))
  return d
}
const clsAt = (file) => ({ ...CLS, file })
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
const JWT = (payload) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.c2ln`

test('a FIFO, a device, a symlink to one and a directory are never read, nor block, even with isfile patched to True', (t) => {
  const d = scratch(t)
  const fifo = path.join(d, 'fifo.env')
  assert.equal(spawnSync('mkfifo', [fifo]).status, 0, 'mkfifo')
  const link = path.join(d, 'zero.env')
  fs.symlinkSync('/dev/zero', link)
  const dir = path.join(d, 'dir.env')
  fs.mkdirSync(dir)
  for (const f of [fifo, '/dev/zero', link, dir]) {
    const [plain, patched] = pyT([{ op: 'proof', cls: clsAt(f), names: ['STRIPE_SECRET'] }, { op: 'patched_proof', cls: clsAt(f), names: ['STRIPE_SECRET'] }])
    assert.deepEqual(plain, { ok: false, why: `${f} is not a regular file` }, `${f}: never opened`)
    assert.deepEqual(patched, { ok: false, why: `${f} is not a regular file` }, `${f}: swapped after the check, fstat refuses it`)
  }
  const missing = path.join(d, 'none.env')
  assert.deepEqual(pyT([{ op: 'proof', cls: clsAt(missing), names: ['STRIPE_SECRET'] }])[0], { ok: false, why: `${missing} is not a regular file` })
})

test('the 1 MiB cap: one byte over asks; exactly 1 MiB holding the key reads', (t) => {
  const d = scratch(t)
  const head = 'STRIPE_SECRET=sk_test_FAKE51capvalue\n'
  const exact = path.join(d, 'exact.env')
  fs.writeFileSync(exact, head + '#'.repeat((1 << 20) - head.length - 1) + '\n')
  assert.equal(fs.statSync(exact).size, 1 << 20)
  const over = path.join(d, 'over.env')
  fs.writeFileSync(over, head + '#'.repeat((1 << 20) - head.length) + '\n')
  const [a, b] = pyT([{ op: 'proof', cls: clsAt(exact), names: ['STRIPE_SECRET'] }, { op: 'proof', cls: clsAt(over), names: ['STRIPE_SECRET'] }])
  assert.deepEqual(a, { ok: true, why: '' })
  assert.deepEqual(b, { ok: false, why: `${over} is over 1 MiB` })
})

test('the dotenv parse: export, both quotes, an unclosed quote, ` #`, CRLF, the last assignment, an empty value; non-UTF-8 asks', (t) => {
  const d = scratch(t)
  const f = path.join(d, 'a.env')
  fs.writeFileSync(f, ['# a comment', '', 'export A_KEY=one', 'B_KEY="two words" # trailing', "C_KEY='three'", 'D_KEY="unclosed',
    'E_KEY=five # a comment', 'F_KEY=six#kept', 'G_KEY=first', 'G_KEY=second', 'H_KEY=', 'I_KEY=   ', 'J_KEY = spaced', 'not a line', 'K_KEY=crlf\r', ''].join('\n'))
  const bad = path.join(d, 'bad.env')
  fs.writeFileSync(bad, Buffer.from([0x41, 0x5f, 0x4b, 0x3d, 0xff, 0xfe, 0x0a]))
  const [r, nb] = pyT([{ op: 'read_env', path: f }, { op: 'read_env', path: bad }])
  assert.deepEqual(r, { env: { A_KEY: 'one', B_KEY: 'two words', C_KEY: 'three', E_KEY: 'five', F_KEY: 'six#kept', G_KEY: 'second', J_KEY: 'spaced', K_KEY: 'crlf' }, why: null })
  assert.deepEqual(nb, { env: null, why: `${bad} is not UTF-8` })
})

test('the value proof: missing keys all named, a wrong prefix, and every JWT edge; no value in any why', (t) => {
  const d = scratch(t)
  const write = (name, lines) => { const f = path.join(d, name); fs.writeFileSync(f, lines.join('\n') + '\n'); return f }
  const none = write('none.env', ['ENVIRONMENT=staging', 'SUPABASE_ANON_KEY=anon-FAKE', 'STRIPE_PUBLISHABLE_KEY='])
  const live = write('live.env', ['STRIPE_SECRET=sk_live_FAKE51value', 'STRIPE_PUBLISHABLE_KEY=pk_test_FAKE51value'])
  const [missing, wrong] = pyT([{ op: 'proof', cls: clsAt(none), names: ['STRIPE_SECRET', 'STRIPE_PUBLISHABLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] },
    { op: 'proof', cls: clsAt(live), names: ['STRIPE_SECRET', 'STRIPE_PUBLISHABLE_KEY'] }])
  assert.deepEqual(missing, { ok: false, why: `STRIPE_SECRET is not set in ${none}; STRIPE_PUBLISHABLE_KEY is not set in ${none}; SUPABASE_SERVICE_ROLE_KEY is not set in ${none}` })
  assert.deepEqual(wrong, { ok: false, why: `STRIPE_SECRET in ${live} does not start with sk_test_` })
  const LEGACY = (f) => `SUPABASE_SERVICE_ROLE_KEY in ${f} is not a legacy JWT service key, so its project cannot be proved`
  const cases = [
    ['nodots-FAKE', 'legacy'],
    [`${b64({ alg: 'HS256' })}.${b64({ ref: REF })}`, 'legacy'], // two parts
    [`${b64({ alg: 'HS256' })}.!!FAKE!!.c2ln`, 'legacy'], // bad base64url
    [`${b64({ alg: 'HS256' })}.${b64('[1,2]')}.c2ln`, 'legacy'], // a payload that is no JSON object
    [`${b64({ alg: 'HS256' })}.${b64('not json')}.c2ln`, 'legacy'],
    ['sb_secret_FAKE51newformat', 'legacy'],
    [JWT({ ref: 'abcdefghijklmnopqrst', role: 'service_role' }), 'other'],
    [JWT({ role: 'service_role' }), 'other'], // no ref
    [JWT({ ref: REF, role: 'service_role' }), 'ok'],
  ]
  const files = cases.map(([value], i) => write(`jwt${i}.env`, [`SUPABASE_SERVICE_ROLE_KEY=${value}`]))
  const got = pyT(files.map((f) => ({ op: 'proof', cls: clsAt(f), names: ['SUPABASE_SERVICE_ROLE_KEY'] })))
  cases.forEach(([value, want], i) => {
    const expect = want === 'ok' ? { ok: true, why: '' } : want === 'legacy' ? { ok: false, why: LEGACY(files[i]) }
      : { ok: false, why: `SUPABASE_SERVICE_ROLE_KEY in ${files[i]} is not a key for Supabase project ${REF}` }
    assert.deepEqual(got[i], expect, value)
    assert.ok(!JSON.stringify(got[i]).includes(value), `no value in the why: ${value}`)
  })
  assert.ok(!JSON.stringify([missing, wrong]).includes('FAKE'), 'no value in the missing or prefix whys')
})

// ---- the bootstrap refresh (ADR 0063 d4) ----------------------------------------------------------------------------

// HOME is pinned to /Users/lachlants, so F and T name one file on every runner: a word counts as what the shell passes, so
// `~/`, `$HOME/` and `${HOME}/` serve a class declaring F and the reverse, while a quoted `~` or a single-quoted `$HOME`
// (which the shell never expands: under p8-1's `|| true` the copy fails silently and the stale copy stays) asks.
test('bootstrap_refreshes: a plain cp of the file passes (p8-1\'s verbatim line, ~/, $HOME, ${HOME}, cp -v); every other shape asks', () => {
  const HOME = { HOME: '/Users/lachlants' }
  const F = '/Users/lachlants/repos/animately/optimizer/.env.local'
  const T = '~/repos/animately/optimizer/.env.local'
  const P8_1 = `yarn install --immutable && git submodule update --init library && (cp ${F} .env.local 2>/dev/null || true)`
  const okCases = [[P8_1, F], [`cp ${T} .env.local`, T], ['cp $HOME/repos/animately/optimizer/.env.local .env.local', T],
    ['cp "${HOME}/repos/animately/optimizer/.env.local" .env.local', T], [`cp -v ${F} .env.local`, F], [`yarn install; cp -- ${F} ./.env.local`, F],
    [`cp ${T} .env.local`, F], [`cp ${F} .env.local`, T], ['cp "$HOME"/repos/animately/optimizer/.env.local .env.local', F],
    [`test -f .env.example\ncp ${F} .env.local`, F], [`cp ${F} \\\n  .env.local`, F]]
  assert.deepEqual(py(okCases.map(([cmd, file]) => ({ op: 'bootstrap', cmd, file })), HOME), okCases.map(() => ({ ok: true, why: '' })), 'accepted')
  const PRE = `the rollout's env_bootstrap may not refresh ${F} into the task tree: `
  const NONE = `the rollout's env_bootstrap does not provide ${F}`
  const QUOTED = (file) => `the rollout's env_bootstrap may not refresh ${file} into the task tree: it names the file with a quoted ~ or a single-quoted $HOME, which the shell never expands`
  const refusedT = [
    [`cp "${T}" .env.local`, QUOTED(T)],
    ["cp '$HOME/repos/animately/optimizer/.env.local' .env.local", QUOTED(T)],
    ["cp '${HOME}/repos/animately/optimizer/.env.local' .env.local", QUOTED(T)],
    [`cp \\${T} .env.local`, QUOTED(T)],
    ['cp $HOMEDIR/repos/animately/optimizer/.env.local .env.local', `the rollout's env_bootstrap does not provide ${T}`],
  ]
  const gotT = py(refusedT.map(([cmd]) => ({ op: 'bootstrap', cmd, file: T })), HOME)
  refusedT.forEach(([cmd, why], i) => assert.deepEqual(gotT[i], { ok: false, why }, cmd))
  const refused = [
    [`cp "${T}" .env.local`, QUOTED(F)],
    [`(test -f .env.example)&&cp ${F} .env.local`, PRE + 'its copy runs only after a test'],
    [`test -f .env.example &&\ncp ${F} .env.local`, PRE + 'its copy runs only after a test'],
    ['', NONE],
    [`cp ${F}.bak .env.local`, NONE],
    [`yarn install # cp ${F} .env.local`, NONE],
    [`[ -f .env.local ] || cp ${F} .env.local`, PRE + 'its copy runs only after a test'],
    [`test -f .env.example && cp ${F} .env.local`, PRE + 'its copy runs only after a test'],
    [`test -f ${F} && cp ${F} .env.local`, PRE + 'it names the file outside a plain cp'], // the test names it too
    [`[ -f x ] && echo copying && cp ${F} .env.local`, PRE + 'its copy runs only after a test'],
    [`cp -n ${F} .env.local`, PRE + 'its cp skips an existing copy (-n, -u or -i)'],
    [`cp -u ${F} .env.local`, PRE + 'its cp skips an existing copy (-n, -u or -i)'],
    [`cp -vi ${F} .env.local`, PRE + 'its cp skips an existing copy (-n, -u or -i)'],
    [`cp --no-clobber ${F} .env.local`, PRE + 'its cp skips an existing copy (-n, -u or -i)'],
    [`cp --update=older ${F} .env.local`, PRE + 'its cp skips an existing copy (-n, -u or -i)'],
    [`cp .env.local ${F}`, PRE + 'its cp writes the file instead of reading it'],
    [`ln -s ${F} .env.local`, PRE + 'it names the file outside a plain cp'],
    [`rsync ${F} .env.local`, PRE + 'it names the file outside a plain cp'],
    [`if true; then cp ${F} .env.local; fi`, PRE + 'it names the file outside a plain cp'],
    [`cp '${F} .env.local`, "the rollout's env_bootstrap is not one shell command"],
  ]
  const got = py(refused.map(([cmd]) => ({ op: 'bootstrap', cmd, file: F })), HOME)
  refused.forEach(([cmd, why], i) => assert.deepEqual(got[i], { ok: false, why }, cmd))
})

test('credential_covered: the reading, then the bootstrap, then the proof', (t) => {
  const d = scratch(t)
  const f = path.join(d, 'src.env')
  fs.writeFileSync(f, `STRIPE_SECRET=sk_test_FAKE51a\nSTRIPE_PUBLISHABLE_KEY=pk_test_FAKE51b\nSUPABASE_SERVICE_ROLE_KEY=${JWT({ ref: REF, role: 'service_role' })}\n`)
  const boot = `yarn install && (cp ${f} .env.local 2>/dev/null || true)`
  const got = py([
    { op: 'covered_cred', gate: P8_1_G1, cls: clsAt(f), bootstrap: boot },
    { op: 'covered_cred', gate: P8_1_G2, cls: clsAt(f), bootstrap: boot },
    { op: 'covered_cred', gate: 'credential: the Replicate API key', cls: clsAt(f), bootstrap: '' },
    { op: 'covered_cred', gate: P8_1_G1, cls: clsAt(f), bootstrap: '' },
    { op: 'covered_cred', gate: P8_1_G1, cls: clsAt(path.join(d, 'none.env')), bootstrap: `cp ${path.join(d, 'none.env')} .env.local` },
  ])
  assert.deepEqual(got[0], { covered: true, names: ['STRIPE_SECRET', 'STRIPE_PUBLISHABLE_KEY'], why: '' })
  assert.deepEqual(got[1], { covered: true, names: ['SUPABASE_SERVICE_ROLE_KEY'], why: '' })
  assert.deepEqual(got[2], { covered: false, names: null, why: 'deny word: API key' }, 'the reading first: no bootstrap is read')
  assert.deepEqual(got[3], { covered: false, names: ['STRIPE_SECRET', 'STRIPE_PUBLISHABLE_KEY'], why: `the rollout's env_bootstrap does not provide ${f}` })
  assert.deepEqual(got[4], { covered: false, names: ['STRIPE_SECRET', 'STRIPE_PUBLISHABLE_KEY'], why: `${path.join(d, 'none.env')} is not a regular file` })
})

test("the credential annotation strips through GATE_ANNOT_RE and the engine's unapprovedGates, the gate's own parentheses kept", () => {
  const T = loadEngine(['unapprovedGates'])
  const gates = [P8_1_G1, P8_1_G2]
  const anns = py([
    { op: 'cred_annotation', date: '2026-11-01', names: ['STRIPE_SECRET', 'STRIPE_PUBLISHABLE_KEY'], file: '~/repos/animately/optimizer/.env.local', source: 'file:repo' },
    { op: 'cred_annotation', date: '2026-11-01', names: ['SUPABASE_SERVICE_ROLE_KEY'], file: '/x/.env.local', source: 'file:repo' },
    { op: 'cred_annotation', date: '2026-11-01', names: ['STRIPE_SECRET'], file: '/x/(old).env', source: 'file:repo' },
  ])
  assert.equal(anns[0], '(approved 2026-11-01 under the standing approval: test credential STRIPE_SECRET, STRIPE_PUBLISHABLE_KEY present in ~/repos/animately/optimizer/.env.local, class from file:repo)')
  assert.match(anns[2].error, /an annotation part holds a '\)'/, 'a ) in a part raises')
  for (const ann of anns.slice(0, 2)) assert.ok(ann.startsWith('(approved ') && ann.indexOf(')') === ann.length - 1, `one ')' and it is last: ${ann}`)
  const stripped = py(gates.map((gate, i) => ({ op: 'strip', gate, line: `${gate} ${anns[i]}` })))
  assert.deepEqual(stripped, [true, true], 'GATE_ANNOT_RE strips each; `(sk_test_)` and `(project …)` stay')
  gates.forEach((gate, i) => assert.deepEqual([...T.unapprovedGates([gate], [`${gate} ${anns[i]}`])], [], gate))
})

// ADR 0089, The gate reading: the ceremony's release step is the repo's ruled act, but a task's plan that declares a
// production release is a gate as before: the sweep flags it, the engine stops on it, and no reading signs it.
test('ADR 0089: a plan that declares a production release still gates, and the standing approval never signs it', () => {
  const gate = 'irreversible: release develop to main, deploying the app to production'
  const T = loadEngine(['parseGatedInputs', 'unapprovedGates'])
  const declared = Array.from(T.parseGatedInputs(`### Gated inputs\n- ${gate}\n### Risks / unknowns\n- none`))
  assert.deepEqual([...T.unapprovedGates(declared, [])], [gate])
  const [sweep, read] = py([{ op: 'sweep_text', text: gate }, { op: 'standing', gate }])
  assert.ok(words(sweep.irreversible).includes('to production'), JSON.stringify(sweep))
  assert.deepEqual([read.usd, read.why], [null, 'not a spend gate'])
})

// ---- p56-3: an unsigned gate holds its serial row ------------------------------------------------------------

test('p56-3 the unsigned hold: the gate line round trip, no gate word of its own, and unsigned_hold\'s rows', () => {
  const G = 'irreversible: publish the page live'
  const K = 'credential: the Stripe live keys'
  const frame = (s) => `; /thread:schedule --tasks ${s} asks you to approve it, and chains it once approved`
  const LINE = `g1: unsigned gate: ${G}${frame('g1')}`
  const SIGN_IN = 'also needs mcp__x__*, which did not read signed in from its launch cc-a from /f: sign in to x, then /thread:orient --steer'
  const REMEDY = "approve [[g1]]'s unsigned gate (/thread:schedule --tasks g1 asks)"
  const DEP = `d1: depends on [[g1]], left out: ${REMEDY}, then /thread:orient --steer`
  const call = (fn, ...args) => ({ op: 'call', fn, args })
  const [line, two, remedy, read1, read2, readClause, readDep, readSignIn, depRow, depOfDirect, token, ...kinds] = py([
    call('gate_line', 'g1', [G]), call('gate_line', 'g2', [G, K]), call('gate_remedy', 'g1'),
    call('read_gate_line', `- 2026-11-20 ${LINE}`), call('read_gate_line', `g2: unsigned gate: ${G} | ${K}${frame('g2')}`),
    call('read_gate_line', `- 2026-11-20 ${LINE}; ${SIGN_IN}`), call('read_gate_line', `- 2026-11-20 ${DEP}`),
    call('read_gate_line', '- 2026-11-20 l1: needs mcp__x__*, which did not read signed in: sign in to x, then /thread:orient --steer'),
    call('dependant_row', `- 2026-11-20 ${DEP}`), call('dependant_row', `- 2026-11-20 ${LINE}`),
    { op: 'const', name: 'GATE_TOKEN' },
    ...['spend: a probe', K, 'Irreversible: drop it', 'publish the page', 'note: do it'].map((g) => call('hold_kind', g)),
  ])
  assert.equal(line, LINE)
  assert.equal(remedy, REMEDY)
  assert.deepEqual(read1, { date: '2026-11-20', gates: [G], clause: null }, 'the direct line reads back')
  assert.deepEqual(read2, { date: null, gates: [G, K], clause: null }, 'two gates on one line, no date')
  assert.equal(two, `g2: unsigned gate: ${G} | ${K}${frame('g2')}`)
  assert.deepEqual(readClause, { date: '2026-11-20', gates: [G], clause: SIGN_IN }, 'a trailing sign-in clause is kept apart')
  assert.deepEqual([readDep, readSignIn, depRow, depOfDirect], [null, null, 'g1', null], 'the dependant form names its row')
  assert.ok(token && LINE.includes(token) && DEP.includes(token), 'GATE_TOKEN marks both forms')
  assert.deepEqual(kinds, ['spend', 'credential', 'irreversible', 'irreversible', 'irreversible'], 'hold_kind fails closed')
  // Neither form holds a gate word of its own: the dependant line and the direct line's frame hit nothing, and the
  // direct line's hits are its gate's own words (J1's control).
  const SECTION_35 = /\b(?:don't action until|do not action until|hold for|until a release|until the next release|gated on a release|not decide)\b|\bsign(?:s|ed|ing)?[- ]?off\b/i
  const PLAIN_ASK = /(?<!\b(?:had|used) to )\b(?:and ask|ask (?:which|him|lachy|the user|in plain text|once)|asks? lachy for|confirm with the user|offer to create)\b/i
  const words = (r) => Object.fromEntries(Object.entries(r).map(([k, hs]) => [k, hs.map((h) => h.word).sort()]))
  const [dep, frameOnly, direct, gateOnly] = py([DEP, `g1: unsigned gate: x${frame('g1')}`, `${LINE}; ${SIGN_IN}`, G]
    .map((text) => ({ op: 'sweep_text', text })))
  assert.deepEqual(words(dep), { spend: [], credential: [], irreversible: [] }, 'the dependant line hits nothing')
  assert.deepEqual(words(frameOnly), { spend: [], credential: [], irreversible: [] }, 'the direct frame hits nothing')
  assert.deepEqual(words(direct), words(gateOnly), "the direct line's only hits are its gate's words")
  for (const text of [DEP, `g1: unsigned gate: x${frame('g1')}; ${SIGN_IN}`]) {
    assert.ok(!SECTION_35.test(text) && !PLAIN_ASK.test(text), `no § 3.5 phrase or plain ask: ${text}`)
  }
  // approved_date: the date in the closing annotation, any case, a standing approval's too.
  assert.deepEqual(py([
    call('approved_date', `- ${G} (approved 2026-11-20, asked ahead at schedule)`), call('approved_date', `- ${G} (approved 2026-11-21)`),
    call('approved_date', `- ${G}`), call('approved_date', `- ${K} (Approved 2026-11-22 under the standing approval: test Login dummy, from defaults)`),
  ]), ['2026-11-20', '2026-11-21', null, '2026-11-22'])
  // unsigned_hold: [label, {pending, approved, left}, rows].
  const E = (date, gates = [G], slug = 'g1') => `- ${date} ${slug}: unsigned gate: ${gates.join(' | ')}${frame(slug)}`
  const ap = (gate, date, tail = ', asked ahead at orient') => `- ${gate} (approved ${date}${tail})`
  const row = (from, pending = false, gate = G, kind = 'irreversible') => ({ kind, gate, from, pending })
  const OTHER = 'irreversible: delete the old branch'
  const PIPED = 'credential: the deploy token, piped by `op read x | gh auth login`, never `a \\| b` |'
  const [piped] = py([call('gate_line', 'g1', [PIPED, K])])
  const cases = [
    ['a pending gate holds', { pending: `- ${G}` }, [row('set-aside', true)]],
    ['… signed by its exact text', { pending: `- ${G}`, approved: ap(G, '2026-11-01') }, []],
    ['… never by the date rule', { pending: `- ${G}`, approved: ap(OTHER, '2026-11-30') }, [row('set-aside', true)]],
    ['a pending spend line is skipped', { pending: '- spend: a probe — cap US$5' }, []],
    ['a kindless pending line reads irreversible', { pending: '- publish the page' }, [row('set-aside', true, 'publish the page')]],
    ['a left-out gate holds', { left: E('2026-11-20') }, [row('left-out')]],
    ['… an older same-kind bullet leaves it held', { left: E('2026-11-20'), approved: ap(OTHER, '2026-11-19') }, [row('left-out')]],
    ['… one dated on its date signs it', { left: E('2026-11-20'), approved: ap(OTHER, '2026-11-20') }, []],
    ['… equal text signs it whatever its date', { left: E('2026-11-20'), approved: ap(G, '2026-11-01') }, []],
    ['… a bullet with no date and other text does not', { left: E('2026-11-20'), approved: `- ${OTHER}` }, [row('left-out')]],
    ['… a later bullet of the other kind does not', { left: E('2026-11-20'), approved: ap(K, '2026-11-21') }, [row('left-out')]],
    ['… a later standing approval does not', { left: E('2026-11-20', [K]), approved: ap('credential: the dummy Claude Login', '2026-11-21',
      ' under the standing approval: test Login dummy, from defaults') }, [row('left-out', false, K, 'credential')]],
    ['… an entry with no date signs by equal text only', { left: E('2026-11-20').replace('- 2026-11-20 ', '- '),
      approved: ap(OTHER, '2026-11-21') }, [row('left-out')]],
    // J3, the pinned residual: a later same-kind bullet naming another act signs the entry (S4's by-act check guards it).
    ['residual: a later same-kind bullet of another act signs the entry', { left: E('2026-11-20'), approved: ap(OTHER, '2026-11-21') }, []],
    ['every entry is read: a gate under a later sign-in entry holds',
      { left: `${E('2026-11-18')}\n- 2026-11-20 g1: needs mcp__x__*, which did not read signed in: sign in to x, then /thread:orient --steer` },
      [row('left-out')]],
    ['… two entries of one gate, a bullet between them: the later one holds',
      { left: `${E('2026-11-18')}\n${E('2026-11-20')}`, approved: ap(OTHER, '2026-11-19') }, [row('left-out')]],
    ['a dependant entry holds nothing', { left: `- 2026-11-20 ${DEP}` }, []],
    ['two gates, one holding the separator: each reads back whole, so its own bullet signs it', { left: `- 2026-11-20 ${piped}`,
      approved: ap(PIPED, '2026-11-01') }, [row('left-out', false, K, 'credential')]],
    ['two gates, one signed: the other holds', { left: E('2026-11-20', [G, K]), approved: ap(G, '2026-11-21') },
      [row('left-out', false, K, 'credential')]],
    // Round 3 item 1: one row per gate, `pending` marking the bullet still awaiting sign-off.
    ['an entry and a pending bullet in the same words: one row, pending', { left: E('2026-11-20'), pending: `- ${G}` },
      [row('left-out', true)]],
    // Round 2 item 1: the entry signed by date, the pending bullet still held by its exact text.
    ['an entry signed by date, its gate still pending: one set-aside row', { left: E('2026-11-20'), pending: `- ${G}`,
      approved: ap(OTHER, '2026-11-21') }, [row('set-aside', true)]],
    ['a Note beside the sign-off leaves the pending bullet held', { left: E('2026-11-20'), pending: `- ${G}`,
      approved: ap(`${G}; he said go`, '2026-11-21', ', asked ahead at schedule') }, [row('set-aside', true)]],
  ]
  const got = py(cases.map(([, q]) => ({ op: 'hold', ...q })))
  cases.forEach(([label, , want], i) => assert.deepEqual(got[i], want, label))
})

// ---- p67-2: a hands-on step holds its row ------------------------------------------------------------------------

test('p67-2 the hands-on step: the recall floor, the line forms\' round trip, no gate word of its own, the text-bound hold and the verb', () => {
  const call = (fn, ...args) => ({ op: 'call', fn, args })
  // giflab-p16-1's line 31 (vault 5ed27f418), verbatim: the step that stopped its Leg 1 within minutes.
  const P16 = '**Account (Lachy, 2026-11-07):** Lachy creates the crowd-service account and adds the card himself; hand him a short ' +
    'hands-on step (about 10 minutes) once the service is picked, then record where the API keys live. Budget: up to ' +
    'US$1,500 a month while the panel is built and calibrated; spend inside it without asking.'
  const S = 'create the crowd-service account and add your card'
  const FRAME = '; say when it is done, and it is scheduled again with what waits on it'
  const LINE = `h2: hands-on step: ${S}${FRAME}`
  const GL = "h2: unsigned gate: irreversible: publish the page live; /thread:schedule --tasks h2 asks you to approve it, and chains it once approved"
  const SIGN_IN = 'also needs mcp__x__*, which did not read signed in from its launch cc-a from /f: sign in to x, then /thread:orient --steer'
  const words = (hs) => hs.map((h) => h.word)
  const [p16, quest, prose, code, sections, line, two, readLine, readClause, readSign, readGate, readDep, remedy, depRow, ownRow,
    frame, token, gateToken] = py([
    call('hands_on_hits', P16), call('hands_on_hits', 'plug in the Quest, then wear the headset and turn on Developer Mode.'),
    call('hands_on_hits', 'a handsome page; Lachy reviews it.'),
    call('hands_on_hits', 'Run `hands-on step` and\n```\nLachy creates the account\n```\n'),
    call('hands_on_hits', `body\n\n## Left out at schedule\n\n- 2026-11-20 ${LINE}\n\n## Hands-on steps done\n\n- plug in the headset (done 2026-11-21, his word)\n\n## Notes\n\nplug in the Quest\n`),
    call('step_line', 'h2', [S]), call('step_line', 'h2', [S, 'plug in the headset']),
    call('read_step_line', `- 2026-11-20 ${LINE}`), call('read_step_line', `- 2026-11-20 ${GL}; also hands-on step: ${S} | plug in the headset; ${SIGN_IN}`),
    call('read_step_line', `- 2026-11-20 ${LINE}; ${SIGN_IN}`), call('read_step_line', `- 2026-11-20 ${GL}`),
    call('read_step_line', "- 2026-11-20 h4: depends on [[h2]], left out: do [[h2]]'s hands-on step, then /thread:orient --steer"),
    call('step_remedy', 'h2'),
    call('step_dependant_row', "- 2026-11-20 h4: depends on [[h2]], left out: approve [[h2]]'s unsigned gate (/thread:schedule --tasks h2 asks) and do [[h2]]'s hands-on step, then /thread:orient --steer"),
    call('step_dependant_row', `- 2026-11-20 ${LINE}`),
    { op: 'const', name: 'STEP_FRAME' }, { op: 'const', name: 'STEP_TOKEN' }, { op: 'const', name: 'GATE_TOKEN' },
  ])
  assert.deepEqual(words(p16), ['Lachy does it', 'an account', 'a card', 'hands-on'], "p16-1's line reads its step four ways")
  assert.deepEqual(words(quest), ['plug in', 'the headset', 'Developer Mode'])
  assert.deepEqual([prose, code], [[], []], 'handsome, prose with no step, and code read nothing')
  assert.deepEqual(words(sections), ['plug in'], "the record sections' own words are no hit; the Notes after them are")
  assert.equal(line, LINE)
  assert.equal(two, `h2: hands-on step: ${S} | plug in the headset${FRAME}`)
  assert.deepEqual(readLine, { date: '2026-11-20', steps: [S] }, 'the direct line reads back')
  assert.deepEqual(readClause, { date: '2026-11-20', steps: [S, 'plug in the headset'] }, 'the clause after a gate line reads back, its sign-in apart')
  assert.deepEqual(readSign, { date: '2026-11-20', steps: [S] }, 'a trailing sign-in clause is no step')
  assert.deepEqual([readGate, readDep], [null, null], 'a gate line alone and a dependant line hold no step')
  assert.equal(remedy, "do [[h2]]'s hands-on step")
  assert.deepEqual([depRow, ownRow], ['h2', null], 'the remedy names its row after an ` and ` join; a direct line is no dependant\'s')
  assert.equal(frame, FRAME)
  assert.ok(LINE.includes(token) && remedy.includes(token) && !LINE.includes(gateToken) && !remedy.includes(gateToken),
    'STEP_TOKEN marks both forms, GATE_TOKEN neither')
  // The frame and the remedy hold no gate word, § 3.5 phrase or plain ask of their own.
  const SECTION_35 = /\b(?:don't action until|do not action until|hold for|until a release|until the next release|gated on a release|not decide)\b|\bsign(?:s|ed|ing)?[- ]?off\b/i
  const PLAIN_ASK = /(?<!\b(?:had|used) to )\b(?:and ask|ask (?:which|him|lachy|the user|in plain text|once)|asks? lachy for|confirm with the user|offer to create)\b/i
  const none = { spend: [], credential: [], irreversible: [] }
  for (const [text, got] of [FRAME, remedy, `h4: depends on [[h2]], left out: ${remedy}, then /thread:orient --steer`]
    .map((text) => [text, py([{ op: 'sweep_text', text }])[0]])) {
    assert.deepEqual(got, none, `no sweep hit: ${text}`)
    assert.ok(!SECTION_35.test(text) && !PLAIN_ASK.test(text), `no § 3.5 phrase or plain ask: ${text}`)
  }
  // hands_on_hold: [label, left, done, the steps still held]. Bound to the step by its text, never a date.
  const E = (date, steps) => `- ${date} ${'h2: hands-on step: ' + steps.join(' | ') + FRAME}`
  const B = (text, date) => `- ${text} (done ${date}, his word)`
  const A = 'plug in the headset'
  const cases = [
    ['no bullet holds', E('2026-11-20', [S]), '', [S]],
    ['an equal bullet clears it (case, space and a full stop aside)', E('2026-11-20', [S]), B('Create the  crowd-service account and add your card.', '2026-11-19'), []],
    ['a bullet with his Note clears it', E('2026-11-20', [S]), B(`${S}; took ten minutes`, '2026-11-21'), []],
    ['an old bullet for A and an entry for B: B holds', `${E('2026-11-10', [A])}\n${E('2026-11-20', [S])}`, B(A, '2026-11-12'), [S]],
    ['a same-day bullet for A: B holds', E('2026-11-20', [S]), B(A, '2026-11-20'), [S]],
    ['a later bullet naming another step: it holds', E('2026-11-20', [S]), B(A, '2026-11-25'), [S]],
    ['two steps, one done: the other holds', E('2026-11-20', [S, A]), B(A, '2026-11-21'), [S]],
    ['two entries of one step: one row, its first date', `${E('2026-11-18', [S])}\n${E('2026-11-20', [S])}`, '', [S]],
    ['a gate line alone holds no step', `- 2026-11-20 ${GL}`, '', []],
  ]
  const got = py(cases.map(([, left, done]) => call('hands_on_hold', left, done)))
  cases.forEach(([label, , , want], i) => assert.deepEqual(got[i].map((r) => r.step), want, label))
  assert.deepEqual(got[0], [{ step: S, date: '2026-11-20', from: 'left-out' }])
  assert.equal(got[7][0].date, '2026-11-18')
  // step_done: equal text, the Note form; a prefix with no `;` after it is no match.
  const D = (text) => [{ text, date: null }]
  assert.deepEqual(py([call('step_done', 'Plug in  the headset', D('plug in the headset')), call('step_done', A, D(`${A}; ten minutes`)),
    call('step_done', A, D(`${A} and the Quest`)), call('step_done', A, D('plug in'))]).map((r) => r !== null), [true, true, false, false])
  // The verb: one JSON line, no verdict; bullet A and a hit for B give done A, held empty, handsOn B.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gated-inputs-hands-on-'))
  try {
    const note = path.join(dir, 'h2.md')
    fs.writeFileSync(note, `---\nstatus: open\n---\n\n## Notes\n\nLachy adds the card himself.\n\n## Hands-on steps done\n\n${B(A, '2026-11-20')}\n`)
    const r = cli(null, ['hands-on', note])
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(Object.keys(r.out), ['slug', 'handsOn', 'held', 'done'], 'no settled key: the session judges each hit')
    assert.deepEqual([r.out.slug, words(r.out.handsOn), r.out.held, r.out.done], ['h2', ['Lachy does it', 'a card'], [], [{ text: A, date: '2026-11-20' }]])
    fs.writeFileSync(note, `---\nstatus: open\n---\n\n## Left out at schedule\n\n${E('2026-11-20', [S])}\n`)
    assert.deepEqual(cli(null, ['hands-on', note]).out.held, [{ step: S, date: '2026-11-20' }])
    const bad = cli(null, ['hands-on', path.join(dir, 'gone.md'), note])
    assert.deepEqual([bad.status, bad.stdout.trim().split('\n').length, /^gated_inputs: .*gone\.md: /.test(bad.stderr)], [1, 1, true],
      'an unreadable note prints one stderr line, exit 1, the rest still printed')
    assert.equal(cli(null, ['hands-on']).status, 2, 'usage')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

// ---- p59-2: a pending line that names no gate kind -----------------------------------------------------------------

test('p59-2 names_kind reads a gate kind as the engine\'s GATE_KIND does, on a line with its marker stripped', () => {
  // The unit: each side's text as production hands it over, its list marker already stripped (the engine's item text
  // after parseGatedInputs' marker match; reconcile's pending line after `re.sub(r"^[-*]\s+", "", …)`).
  const { GATE_KIND } = loadEngine(['GATE_KIND'])
  const rows = [['spend: x', true], ['Credential : K', true], ['irreversible: y', true], ['spend:', true],
    ['credentials: K', false], ['the spend: x', false], ['**spend:** x', false], ['Spend - x', false], ['**Round 1**', false],
    ['None', false], ['', false]]
  const kinds = py(rows.map(([g]) => ({ op: 'call', fn: 'names_kind', args: [g] })))
  rows.forEach(([g, want], i) => {
    assert.equal(kinds[i], want, `names_kind(${JSON.stringify(g)})`)
    assert.equal(GATE_KIND.test(g), want, `GATE_KIND(${JSON.stringify(g)})`)
  })
  // The one place they differ: text that still starts with a marker after production's strip reads as a kind in Python
  // (gate_kind strips a marker itself) and as none in the engine. Python's side keeps today's ASK and the engine's side
  // re-plans, so neither signs or drops anything.
  const [marked] = py([{ op: 'call', fn: 'names_kind', args: ['- spend: x'] }])
  assert.deepEqual([marked, GATE_KIND.test('- spend: x')], [true, false], 'a leftover marker: a kind in Python, none in the engine')
})

// ---- p56-6: a metered API key on file signs with its spend (ADR 0063's 2026-11-26 amendment) --------------------------
// chorus-p113-3's two gates, verbatim from Archive/chorus-p113-3-the-voice-says-pr.md:45-46 (the annotations stripped).
const P113_SPEND = 'spend: sample synthesis of the candidate PR forms on the paid Cartesia and ElevenLabs engines, plus ElevenLabs Scribe speech-to-text of the samples — cap 3 USD'
const P113_CRED = "credential: CARTESIA_API_KEY and ELEVENLABS_API_KEY, read from the environment or ~/.config/chorus/env (calibrate.py's `load_keys`) into the scratch sampler's process only; never printed, logged or written."
const MCLS = { file: '/x/chorus.env', keys: [{ name: 'CARTESIA_API_KEY', service: 'Cartesia' }, { name: 'ELEVENLABS_API_KEY', service: 'ElevenLabs' }] }
const NO_METERED = 'no metered keys for this repo (set metered_keys in its [repo."owner/name"] table in ~/.config/thread/rollouts.toml)'
const BOTH = ['CARTESIA_API_KEY', 'ELEVENLABS_API_KEY']
const mcall = (fn, ...args) => ({ op: 'call', fn, args })
const metered = (gate, cls = MCLS) => py([mcall('metered_reading', gate, cls)])[0]

test('p56-6 the metered-key reading: each why in order; its deny list; names in text order, each once', () => {
  const cases = [
    ['spend: x — cap US$5 total', MCLS, 'not a credential gate'],
    ['credential: CARTESIA_API_KEY for the live voice probe', MCLS, 'deny word: live'],
    ['credential: CARTESIA_API_KEY on the production engine', MCLS, 'deny word: production'],
    ['credential: CARTESIA_LIVE_KEY', MCLS, 'deny word: LIVE'],
    ...['irreversible', 'cannot be undone', 'delete production', 'wipe'].map((w) => [`credential: CARTESIA_API_KEY, then ${w} the voices`, MCLS, `deny word: ${w}`]),
    ...['password', 'passphrase', 'private key', 'ssh', 'OAuth', '1Password', 'keychain', 'cookie'].map((w) => [`credential: CARTESIA_API_KEY and the ${w}`, MCLS, `deny word: ${w}`]),
    ['credential: the Cartesia API key', MCLS, 'it names no env key'],
    [P113_CRED, null, NO_METERED],
    ['credential: CARTESIA_API_KEY and OPENAI_API_KEY', MCLS, 'OPENAI_API_KEY is not a declared metered key'],
  ]
  const got = py(cases.map(([gate, cls]) => mcall('metered_reading', gate, cls)))
  cases.forEach(([gate, , why], i) => assert.deepEqual(got[i], { names: null, why }, gate))
  const [order, p113] = py([mcall('metered_reading', '- Credential: ELEVENLABS_API_KEY then CARTESIA_API_KEY, and ELEVENLABS_API_KEY again', MCLS),
    mcall('metered_reading', P113_CRED, MCLS)])
  assert.deepEqual(order, { names: ['ELEVENLABS_API_KEY', 'CARTESIA_API_KEY'], why: '' }, 'text order, each once, a list marker stripped')
  assert.deepEqual(p113, { names: BOTH, why: '' }, "p113-3's verbatim gate reads both keys")
  // control: "API key", "token", "secret" and "access" pass here, and still deny under the class and Login readings
  const prose = ['API key', 'token', 'secret', 'access'].map((w) => `credential: CARTESIA_API_KEY, the voice ${w} for the dummy Login`)
  const [m, c, l] = [prose.map((g) => mcall('metered_reading', g, MCLS)), prose.map((gate) => ({ op: 'credential', gate, cls: CLS })),
    prose.map((gate) => ({ op: 'login', gate, logins: LOGINS }))].map((reqs) => py(reqs))
  prose.forEach((g, i) => {
    assert.deepEqual(m[i], { names: ['CARTESIA_API_KEY'], why: '' }, `metered: ${g}`)
    assert.match(c[i].why, /^deny word: /, `class: ${g}`)
    assert.match(l[i].why, /^deny word: /, `Login: ${g}`)
  })
})

test('p56-6 the service guard: another listed service beside a declared key asks; its own service, in any spelling, passes', () => {
  const cases = [
    ['credential: CARTESIA_API_KEY and the Stripe secret key', 'Stripe is not the declared service of a key it names'],
    ['credential: CARTESIA_API_KEY for the ElevenLabs probe', 'ElevenLabs is not the declared service of a key it names'],
    ['credential: CARTESIA_API_KEY, then replicate the run', 'replicate is not the declared service of a key it names'],
    ['credential: ELEVENLABS_API_KEY for the Eleven Labs probe', ''],
    ['credential: CARTESIA_API_KEY for the cartesia probe', ''],
    ['credential: CARTESIA_API_KEY only', ''],   // the env name itself is no service match
    // a listed name that holds the declared service as a word is the key's own, as metered_spend reads it
    ['credential: OPENAI_API_KEY for the OpenAI API probe', '', { file: '/x', keys: [{ name: 'OPENAI_API_KEY', service: 'OpenAI' }] }],
  ]
  const got = py(cases.map(([gate, , cls = MCLS]) => mcall('metered_reading', gate, cls)))
  cases.forEach(([gate, why], i) => assert.equal(got[i].why, why, gate))
})

test('p56-6 metered_names, metered_proof and approved_spend_gates', (t) => {
  const d = scratch(t)
  const f = path.join(d, 'voice.env')
  fs.writeFileSync(f, 'CARTESIA_API_KEY=sk_car_FAKE51value\nELEVENLABS_API_KEY=\n')
  const STAND = `- ${P113_SPEND} (approved 2026-11-20 under the standing approval: total exposure US$3, limit US$200 from file:defaults)`
  const APPROVED = [STAND, '- spend: a hand-signed probe — cap 5 USD (approved 2026-11-20)',
    '- spend: an asked-ahead probe — cap 9 USD (approved 2026-11-19, asked ahead at schedule)',
    `- ${P113_CRED} (approved 2026-11-23 under the standing approval: metered key CARTESIA_API_KEY present in /x, class from file:repo, with its spend gate: x)`,
    '- irreversible: delete the scratch repo (approved 2026-11-20)'].join('\n')
  const [names, none, other, missing, absent, spend] = pyT([mcall('metered_names', P113_CRED, MCLS), mcall('metered_names', P113_CRED, null),
    mcall('metered_names', 'credential: OPENAI_API_KEY and CARTESIA_API_KEY', MCLS), mcall('metered_proof', { ...MCLS, file: f }, BOTH),
    mcall('metered_proof', { ...MCLS, file: path.join(d, 'none.env') }, BOTH), mcall('approved_spend_gates', APPROVED)])
  assert.deepEqual([names, none, other], [BOTH, [], ['CARTESIA_API_KEY']])
  assert.deepEqual(missing, { ok: false, why: `ELEVENLABS_API_KEY is not set in ${f}` }, 'an empty value reads as absent')
  assert.deepEqual(absent, { ok: false, why: `${path.join(d, 'none.env')} is not a regular file` })
  assert.ok(!JSON.stringify([missing, absent]).includes('FAKE'), 'no value in any why')
  assert.deepEqual(spend, { standing: [P113_SPEND], other: ['spend: a hand-signed probe — cap 5 USD', 'spend: an asked-ahead probe — cap 9 USD'] },
    'a standing spend line is standing; a bare and an asked-ahead one are other; a credential or irreversible line is neither')
})

test('p56-6 metered_spend: the service names its spend gate in any spelling; one gate for two services is named once; the two whys', () => {
  const EL = { file: '/x', keys: [{ name: 'ELEVENLABS_API_KEY', service: 'ElevenLabs' }] }
  const CA = { file: '/x', keys: [{ name: 'CARTESIA_API_KEY', service: 'Cartesia' }] }
  const spell = ['Eleven Labs', 'eleven-labs', 'ELEVENLABS', 'ElevenLabs Scribe'].map((s) => `spend: ${s} speech-to-text — cap 3 USD`)
  const got = py([...spell.map((g) => mcall('metered_spend', EL, ['ELEVENLABS_API_KEY'], [g], [])),
    mcall('metered_spend', CA, ['CARTESIA_API_KEY'], ['spend: Cartesian synthesis — cap 3 USD'], []),
    mcall('metered_spend', MCLS, BOTH, ['spend: Cartesia — cap 1 USD', 'spend: ElevenLabs — cap 2 USD'], []),
    mcall('metered_spend', MCLS, BOTH, [P113_SPEND], []),
    mcall('metered_spend', MCLS, BOTH, [], ['spend: Cartesia — cap 1 USD']),
    mcall('metered_spend', MCLS, BOTH, [], [])])
  spell.forEach((g, i) => assert.deepEqual(got[i], { gates: [g], why: '' }, g))
  const UNNAMED = (s) => `no spend gate on this task names ${s} (a metered key signs only with its spend gate: name ${s} in the task's spend gate)`
  const UNSIGNED = (s) => `the spend gate naming ${s} is not signed under the standing approval (a metered key signs only with a spend gate it signed)`
  const [, , , , cartesian, two, one, mixed, none] = got
  assert.deepEqual(cartesian, { gates: [], why: UNNAMED('Cartesia') }, '`Cartesian` never names `Cartesia`')
  assert.deepEqual(two.gates, ['spend: Cartesia — cap 1 USD', 'spend: ElevenLabs — cap 2 USD'], 'two services, two gates')
  assert.deepEqual(one, { gates: [P113_SPEND], why: '' }, "one gate naming both services is listed once (the incident's)")
  assert.deepEqual(mixed, { gates: [], why: `${UNNAMED('ElevenLabs')}; ${UNSIGNED('Cartesia')}` }, 'unnamed first, then unsigned')
  assert.deepEqual(none, { gates: [], why: UNNAMED('Cartesia, ElevenLabs') })
})

test("p56-6 metered_annotation: its text, the gate's parentheses as brackets, the 80-character cut, stripped like any sign-off; a `)` raises", () => {
  const T = loadEngine(['unapprovedGates'])
  const [ann, paren, cut, bad] = py([mcall('metered_annotation', '2026-11-26', BOTH, '~/.config/chorus/env', 'file:repo', [P113_SPEND]),
    mcall('metered_annotation', '2026-11-26', ['CARTESIA_API_KEY'], '/x', 'file:repo', ['spend: probe (Cartesia) — cap 1 USD', 'spend: b — cap 2 USD']),
    mcall('metered_annotation', '2026-11-26', ['CARTESIA_API_KEY'], '/x', 'file:repo', [`spend: Cartesia ${'y'.repeat(500)}`]),
    mcall('metered_annotation', '2026-11-26', ['CARTESIA_API_KEY'], '/x/(old)', 'file:repo', ['spend: a — cap 1 USD'])])
  assert.equal(ann, '(approved 2026-11-26 under the standing approval: metered key CARTESIA_API_KEY, ELEVENLABS_API_KEY present in ~/.config/chorus/env, class from file:repo, with its spend gate: sample synthesis of the candidate PR forms on the paid Cartesia and ElevenLabs e …)')
  assert.ok(paren.endsWith('with its spend gate: probe [Cartesia] — cap 1 USD | b — cap 2 USD)'), paren)
  assert.ok(cut.endsWith(`with its spend gate: Cartesia ${'y'.repeat(71)} …)`), 'cut to 80 characters plus ` …`')
  for (const a of [ann, paren, cut]) assert.ok(a.indexOf(')') === a.length - 1, `one ')' and it is last: ${a}`)
  assert.match(bad.error, /an annotation part holds a '\)'/, 'a ) in a part raises')
  assert.deepEqual(py([{ op: 'strip', gate: P113_CRED, line: `${P113_CRED} ${ann}` }]), [true], 'GATE_ANNOT_RE strips it')
  assert.deepEqual([...T.unapprovedGates([P113_CRED], [`${P113_CRED} ${ann}`])], [], 'the engine reads it signed')
})

test("p56-6 schedule's metered-key Planner example reads its keys (the guidance is coupled to the reader); live or another service asks", () => {
  const schedule = fs.readFileSync(path.join(root, 'skills', 'schedule', 'SKILL.md'), 'utf8')
  const s7 = schedule.slice(schedule.indexOf('### 7. '), schedule.indexOf('### 7.5. '))
  const line = s7.split('\n').find((l) => l.startsWith('- Planner: word each metered-key gate'))
  assert.ok(line, 'schedule § 7 has the metered-key Planner line')
  const examples = [...line.matchAll(/`(credential: [^`]*<NAME>[^`]*)`/g)].map((m) => m[1])
  assert.equal(examples.length, 1, 'one backticked example')
  const fill = (ex) => ex.replace('<NAME>', 'CARTESIA_API_KEY').replace('<NAME>', 'ELEVENLABS_API_KEY').replace('<file>', '~/.config/chorus/env')
  const gate = fill(examples[0])
  assert.deepEqual(metered(gate), { names: BOTH, why: '' }, gate)
  const [live, other] = py([gate.replace("the probe's", "the live probe's"), gate.replace("the probe's", "the Stripe probe's")]
    .map((g) => mcall('metered_reading', g, MCLS)))
  assert.deepEqual([live.why, other.why], ['deny word: live', 'Stripe is not the declared service of a key it names'])
})

// ---- p72-3: a read-only read with a declared read key is never a gate (ADR 0063's 2026-12-20 amendment) -----------
// The 16 Dec gate, verbatim from the task note (thread-skill-p72-3's brief).
const RK_GATE = 'credential: read PostHog project 79817 with the key already on this Mac (POSTHOG_PERSONAL_API_KEY), read-only, aggregate counts only, for this task'
const RKCLS = { file: '/x/read.env', keys: [{ name: 'POSTHOG_PERSONAL_API_KEY', service: 'PostHog' }] }
const NO_READ_KEYS = 'no read keys declared (set read_keys in [defaults] or a [repo."owner/name"] table of ~/.config/thread/rollouts.toml, on his ruling)'
const POSTHOG = ['POSTHOG_PERSONAL_API_KEY']
const rkRead = (body) => `credential: read ${body}`

test('p72-3 the read-key reading: the 16 Dec gate signs with a declared key; each refusal names its why, first failure wins; read_only_why differs only by the Mac clause', () => {
  const cases = [
    [RK_GATE, RKCLS, ''],
    [RK_GATE, null, NO_READ_KEYS],
    [`${RK_GATE} and write the cohort`, RKCLS, 'it names a second act (and write)'],
    [`${RK_GATE}, then update the dashboard`, RKCLS, 'it names a second act (then update)'],
    [rkRead('PostHog event counts with POSTHOG_PERSONAL_API_KEY, read-only, last 30 days, for this task'), RKCLS, ''],   // no Mac clause
    [rkRead('PostHog live event counts and query the prod funnel with POSTHOG_PERSONAL_API_KEY, read-only'), RKCLS, ''],   // live, prod, a read verb joined
    [rkRead('PostHog counts with OPENAI_API_KEY, read-only'), RKCLS, 'OPENAI_API_KEY is not a declared read key'],
    [rkRead('Stripe charges with POSTHOG_PERSONAL_API_KEY, read-only'), RKCLS, 'Stripe is not the declared service of POSTHOG_PERSONAL_API_KEY'],
    [rkRead('the event counts with POSTHOG_PERSONAL_API_KEY, read-only'), RKCLS, 'it does not name PostHog, the declared service of POSTHOG_PERSONAL_API_KEY'],
    [rkRead('PostHog counts with POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_API_KEY, read-only'), RKCLS, 'it names more than one key'],
    [rkRead('PostHog counts with the personal API key, read-only'), RKCLS, 'it names no env key'],
    [rkRead('PostHog counts with POSTHOG_PERSONAL_API_KEY, the password, read-only'), RKCLS, 'deny word: password'],
    [rkRead('PostHog counts with POSTHOG_PERSONAL_API_KEY, read-only, irreversible'), RKCLS, 'deny word: irreversible'],
    [rkRead('PostHog counts with POSTHOG_PERSONAL_API_KEY, read-only, US$5'), RKCLS, 'it names a spend'],
    [rkRead('PostHog counts with a new key, read-only'), RKCLS, 'it names a write (new key)'],
    ['spend: x — cap US$5 total', RKCLS, 'not a credential gate'],
  ]
  const noMac = rkRead('PostHog counts with POSTHOG_PERSONAL_API_KEY, read-only')
  const got = py([...cases.flatMap(([gate, cls]) => [mcall('read_key_reading', gate, cls), mcall('read_key_names', gate, cls)]),
    mcall('read_only_why', noMac), mcall('read_only_why', noMac, false)])
  cases.forEach(([gate, , why], i) => {
    const names = why ? null : POSTHOG
    assert.deepEqual([got[2 * i], got[2 * i + 1]], [{ names, why }, names], gate)
  })
  assert.deepEqual(got.slice(-2), ['it does not say the key is already on this Mac', null], 'read_only_why: only the Mac clause differs')
})

test('p72-3 read_key_proof and read_key_annotation: present, missing, unreadable; the form; a `)` raises', (t) => {
  const d = scratch(t)
  const f = path.join(d, 'read.env')
  fs.writeFileSync(f, 'POSTHOG_PERSONAL_API_KEY=phx_FAKE72value\n')
  const empty = path.join(d, 'empty.env')
  fs.writeFileSync(empty, 'POSTHOG_PERSONAL_API_KEY=\n')
  const T = loadEngine(['unapprovedGates'])
  const [ok, missing, absent, unread, ann, bad] = pyT([mcall('read_key_proof', RK_GATE, { ...RKCLS, file: f }),
    mcall('read_key_proof', RK_GATE, { ...RKCLS, file: empty }), mcall('read_key_proof', RK_GATE, { ...RKCLS, file: path.join(d, 'none.env') }),
    mcall('read_key_proof', rkRead('PostHog counts with OPENAI_API_KEY, read-only'), { ...RKCLS, file: f }),
    mcall('read_key_annotation', '2026-12-20', POSTHOG, f, 'file:defaults'),
    mcall('read_key_annotation', '2026-12-20', POSTHOG, '/x/(old)', 'file:defaults')])
  assert.deepEqual(ok, { ok: true, why: '' })
  assert.deepEqual(missing, { ok: false, why: `POSTHOG_PERSONAL_API_KEY is not set in ${empty}` }, 'an empty value reads as absent')
  assert.deepEqual(absent, { ok: false, why: `${path.join(d, 'none.env')} is not a regular file` })
  assert.deepEqual(unread, { ok: false, why: 'OPENAI_API_KEY is not a declared read key' }, "the reading's why when it names no key")
  assert.ok(!JSON.stringify([ok, missing, absent]).includes('FAKE'), 'no value in any why')
  assert.equal(ann, `(approved 2026-12-20 under the standing approval: read key POSTHOG_PERSONAL_API_KEY present in ${f}, read-only, from file:defaults)`)
  assert.match(bad.error, /an annotation part holds a '\)'/, 'a ) in a part raises')
  assert.deepEqual(pyT([{ op: 'strip', gate: RK_GATE, line: `${RK_GATE} ${ann}` }]), [true], 'GATE_ANNOT_RE strips it')
  assert.deepEqual([...T.unapprovedGates([RK_GATE], [`${RK_GATE} ${ann}`])], [], 'the engine reads it signed')
})

test("p72-3 schedule's read-key Planner example reads its key (the guidance is coupled to the reader)", () => {
  const schedule = fs.readFileSync(path.join(root, 'skills', 'schedule', 'SKILL.md'), 'utf8')
  const s7 = schedule.slice(schedule.indexOf('### 7. '), schedule.indexOf('### 7.5. '))
  const line = s7.split('\n').find((l) => l.startsWith('- Planner: word each read-key gate'))
  assert.ok(line, 'schedule § 7 has the read-key Planner line')
  const examples = [...line.matchAll(/`(credential: [^`]*<NAME>[^`]*)`/g)].map((m) => m[1])
  assert.equal(examples.length, 1, 'one backticked example')
  const gate = examples[0].replace('<service>', 'PostHog').replace('<what>', 'event counts').replace('<NAME>', 'POSTHOG_PERSONAL_API_KEY')
    .replace('<the scope>', 'aggregate counts only')
  assert.deepEqual(py([mcall('read_key_reading', gate, RKCLS)]), [{ names: POSTHOG, why: '' }], gate)
})

// ---- p60-3: a month set to cross the spend line is asked before the run (ADR 0034's 2026-12-03 amendment) ----------
// schedule step 7's ask-ahead block, read from the skill so the reader is coupled to the line the session writes.
const SCHEDULE_MD = fs.readFileSync(path.join(root, 'skills', 'schedule', 'SKILL.md'), 'utf8')
const ASKED_BLOCK = SCHEDULE_MD.slice(SCHEDULE_MD.indexOf('```\n## Decisions (asked ahead <YYYY-MM-DD>)') + 4)
const SPEND_LINE = ASKED_BLOCK.split('\n').find((l) => l.startsWith('- Spend: Lachy approved up to <N> USD'))
const PLANNER_LINE = ASKED_BLOCK.split('\n').find((l) => l.startsWith('- Planner: word each spend gate'))
const named = (n, by = 'schedule') => SPEND_LINE.replace('<N>', String(n)).replace('/thread:schedule', `/thread:${by}`)
const ahead = (text) => py([{ op: 'spend_ahead', text }])[0]
const read = (r) => [r.usd, r.how, r.unpriced, r.malformed, r.exact]

test('p60-3 spend_ahead: gate lines, prose read per line, each value once, at its ceiling rate; no amount is unpriced', () => {
  assert.ok(SPEND_LINE && PLANNER_LINE, "schedule step 7's ask-ahead block has its Spend and Planner lines")
  const rows = [
    ['- spend: probe — cap 50 USD', ['50', 'gates', 0, 0, true], 'one priced gate'],
    ['- spend: a — cap 50 USD\n- spend: b — cap 30 USD', ['80', 'gates', 0, 0, true], 'two gates sum'],
    ['- spend: x — no cap', ['0', 'gates', 1, 0, false], 'a gate naming no amount is unpriced'],
    ['- Spend: about US$30 of credits', ['30', 'gates', 0, 0, false], 'a gate the standing reading refuses counts its own amount, never unpriced'],
    ['It needs about US$100 of Replicate credits.', ['100', 'amounts', 0, 0, false], 'prose'],
    ['About US$100 of credits.\nAgain: US$100 of credits.', ['100', 'amounts', 0, 0, false], 'the same amount named twice counts once'],
    ['- spend: x — cap 30 AUD', ['35.10', 'gates', 0, 0, true], 'another currency at its ceiling rate (r1)'],
    ['It uses Replicate credits.', ['0', 'none', 1, 0, false], 'a note naming no amount'],
    ['About US$100 of credits\nand $20.50x more later', ['100', 'amounts', 0, 1, false], '4c: a malformed line adds nothing; the other lines count'],
    ['Only $20.50x here', ['0', 'none', 1, 1, false], '4c: a malformed amount alone is unpriced'],
    ['- spend: a — cap 50 USD\n\nProse names US$900 of credits.', ['50', 'gates', 0, 0, true], 'a gate line present: the prose is not read'],
  ]
  const got = py(rows.map(([text]) => ({ op: 'spend_ahead', text })))
  rows.forEach(([text, want, label], i) => assert.deepEqual(read(got[i]), want, `${label}: ${JSON.stringify(text)}`))
  assert.equal(got[1].gates, 2, 'gates counts the spend gate lines read')
})

test("p60-3 spend_ahead: his named ceiling (step 7's verbatim Spend line, reshuffle's form) wins; records, code and Approved gates add nothing", () => {
  const step7 = `## Decisions (asked ahead 2026-12-03)\n\n${named(50)}\n${PLANNER_LINE}\n`
  assert.deepEqual(read(ahead(step7)), ['50', 'named', 0, 0, false], "step 7's block reads 50, its Planner line's 50 USD adding nothing")
  assert.deepEqual(read(ahead(named(50, 'orient'))), ['50', 'named', 0, 0, false], "reshuffle's /thread:orient form reads the same")
  assert.deepEqual(read(ahead(`- [[m]]: ${named(50).slice(2)}\n- [[n]]: ${named(30).slice(2)}\n- [[m]]: ${named(40).slice(2)}`)),
    ['70', 'named', 0, 0, false], 'a combined note: the last line per prefix counts, the prefixes summed')
  assert.deepEqual(read(ahead(`${named(50)}\n- spend: probe — cap 900 USD\nProse names US$700.`)), ['50', 'named', 0, 0, false],
    'the ceiling wins over a gate line and over prose')
  const noAdd = [
    ['## Approved gates\n\n- spend: probe — cap 50 USD (approved 2026-12-01, asked ahead at schedule)\n\n## Notes\n\nNothing priced.', 'a spend bullet under ## Approved gates'],
    [`## Decisions (recorded 2026-12-03)\n\n${PLANNER_LINE}`, 'the recorded Planner line'],
    ['- Month line: Lachy answered "Go past the line for these tasks" at /thread:schedule (December 2026: US$520 signed of the US$600 line, file:defaults; this run set to add US$150). This task was counted at US$100 (the amounts its note names).', 'the Month line bullet'],
    ['- [[m]]: Month line: Lachy answered at /thread:schedule (US$520 signed of the US$600 line).', 'a prefixed Month line bullet'],
    ['```\nspend: x — cap 50 USD\nUS$70\n```\nThe `US$40` call.', 'an amount inside a fence or inline code'],
  ]
  for (const [text, label] of noAdd) assert.deepEqual(read(ahead(text)), ['0', 'none', 1, 0, false], label)
})

test('p60-3 the month-line bullet: kind `month line`, no credential or irreversible hit, its words; month_line_record reads it back', () => {
  const args = (how, usd = 50) => ['schedule', 'December 2026', 520, 600, 'file:defaults', 150, usd, how, 600]
  const [bullet, namedBullet] = py([mcall('month_line_bullet', ...args('its spend gate')),
    mcall('month_line_bullet', ...args('the ceiling Lachy named for it, which still caps the task'))])
  assert.equal(bullet, '- Month line: Lachy answered "Go past the line for these tasks" at /thread:schedule (December 2026: US$520 signed of the US$600 line, file:defaults; this run set to add US$150). This task was counted at US$50 (its spend gate). Its spend gates sign on its own month line up to 600 USD a gate and a month (spend_approval_usd): that is the sign-off ceiling, never this task\'s budget, so the plan\'s Cap stays what the work needs.')
  assert.ok(namedBullet.includes('This task was counted at US$50 (the ceiling Lachy named for it, which still caps the task)'), namedBullet)
  const [kind, swept] = py([mcall('gate_kind', bullet), { op: 'sweep_text', text: bullet }])
  assert.equal(kind, 'month line', 'its kind is never spend')
  assert.deepEqual([swept.credential, swept.irreversible], [[], []], 'no credential or irreversible sweep hit')
  const note = (b) => `---\ntags: [task]\nspend_approval_usd: 600\n---\n\n## Notes\n\nx\n\n## Decisions (asked ahead 2026-12-03)\n\n${b}\n`
  const [plain, prefixed, none, fenced, other] = py([mcall('month_line_record', note(bullet)),
    mcall('month_line_record', note(`- [[m]]: ${bullet.slice(2)}`)), mcall('month_line_record', note('- Spend: x')),
    mcall('month_line_record', note('```\n' + bullet + '\n```')),
    mcall('month_line_record', `## Decisions (recorded 2026-12-01)\n\n${bullet.replace('up to 600 USD', 'up to 900 USD')}`)])
  assert.deepEqual(plain, { usd: 600, asked: '2026-12-03' }, 'the round trip')
  assert.deepEqual(prefixed, { usd: 600, asked: '2026-12-03' }, 'through a [[m]]: prefix')
  assert.deepEqual([none, fenced], [null, null], 'no bullet, or one inside a fence, reads none')
  assert.deepEqual(other, { usd: 900, asked: null }, 'a section that is no asked-ahead one gives no date')
})

test('p60-4 live_publish_systems: an irreversible gate line that publishes a system live names it; prose and lookalikes do not', () => {
  const CO = 'irreversible: publish animately.co live after the toggle (approved 2026-11-25)'
  const rows = [
    // [text, systems, label]
    [`- ${CO}`, ['webflow'], 'an Approved gates bullet'],
    [`> 1. ${CO}`, ['webflow'], 'a quoted, numbered gate line'],
    ['- irreversible: publish the /tools/x rewrite live to animately.co via Webflow: drop the readout', ['webflow'], 'the system named after `live` on its line'],
    ['- irreversible: switch the font on animately.co, and publish the site live (no staging)', ['webflow'], 'the system named before the publish on its line'],
    ['- irreversible: publish the /tools/change-speed-gif copy fix (step 2 and the two speed FAQ answers, visible and FAQPage JSON-LD, slider to Slow Down / Speed Up stepper) live to animately.co via Webflow (approved 2026-11-12)', ['webflow'], 'a gate whose commas end the sweep\'s clause before `live` (Archive/site-change-speed-slider-not-shipped)'],
    ['- irreversible: publish `animately.co` live', ['webflow'], 'a system named in inline code'],
    ['- irreversible: publish the site live\nanimately.co is named on the next line', [], 'a system named only on another line'],
    ['```\n- irreversible: publish animately.co live\n```', [], 'a gate quoted in a fenced block'],
    ['A task whose gate says "irreversible: publish animately.co live" claims it.', [], 'prose quoting a gate'],
    ['Publish animately.co live once the gate is signed.', [], 'a brief that is no gate line'],
    ['- irreversible: publish animately.com live', [], 'a lookalike domain'],
    ['- spend: publish animately.co live — cap US$5', [], 'another gate kind'],
    ['- irreversible: publish animately.co to staging', [], 'a publish that never says live'],
    ['- irreversible: publish the live-preview build to animately.co', [], '`live-` is no whole-word live'],
  ]
  const got = py(rows.map(([text]) => mcall('live_publish_systems', text)))
  rows.forEach(([, want, label], i) => assert.deepEqual(Object.keys(got[i]), want, label))
  assert.equal(got[1].webflow, `> 1. ${CO}`, 'at is the gate line, its outer whitespace stripped')
})

test('p72-14 staging_systems: a sentence that stages work in a system names it; a state, a noun, a negation, local work and code do not', () => {
  // The 18 Dec row's one staging sentence (Archive/site-pass-compress-256kb-most-gifs-fit-claim-unverified), cut short.
  const INCIDENT = 'run it through copy/knowledge/voice.md gates, then stage it in Webflow per the copy loop (check FAQPage structured data carries the same text).'
  const LOOP = 'Build the schematic into animately.co/api via the normal design loop (Propose → Verify → Stage → Review → Publish).'
  const W = ['webflow']
  const rows = [
    // [text, systems, label]: the act joined to the system by in, on, into or to
    [`## Resume prompt\n\n\`\`\`\nDraft a replacement answer,\n${INCIDENT}\n\`\`\`\n`, W, 'the incident, inside the fenced Resume prompt'],
    ['Edit the FAQ and stage in Webflow.', W, 'no object'],
    ['Stage copy changes in Webflow.', W, 'an object off the short list'],
    ['Stage FAQ and meta edits in Webflow.', W, 'an object joined by and'],
    ['Stage 2 CMS items in Webflow.', W, 'a count, never a numbered label'],
    ['Stage any fix in Webflow.', W, 'any fix'],
    ['Stage corrected copy on animately.co', W, 'the other system word, no full stop'],
    ['A task that only stages in Webflow', W, "this task's own title"],
    ['A task that stages copy in Webflow.', W, '`that` before a verb is no determiner'],
    ['Stage the diff in Webflow.', W, 'a local word before the preposition'],
    ['The answer must be staged in Webflow.', W, 'must be staged'],
    ['Do not publish it but stage it in Webflow', W, 'a negation another clause holds'],
    ['Do not only stage it in Webflow: publish it.', W, 'not only'],
    ['Stage the item in `Webflow`.', W, 'the system in backticks'],
    ['> - Stage the FAQ in Webflow.', W, 'a quoted list item'],
    ['Stage copy via Webflow.', W, 'another preposition'],
    ['Stage meta edits on the live Webflow site.', W, 'a word before the system'],
    ['Stage corrected copy on https://www.animately.co/faq.', W, "a page's URL"],
    ['Leave it staged in Webflow', W, 'leave it staged'],
    ['Get them staged in Webflow.', W, 'get them staged'],
    // the system elsewhere in the sentence
    ['Row 1 stages its Webflow copy change only (no publish).', W, 'its Webflow copy'],
    ['It stages Webflow copy.', W, "the system's own word as the object"],
    ['Stage the FAQ,\nthe meta description, and the card copy, all of them Webflow fields.', W, 'one act wrapped over two lines, with commas'],
    ['In Webflow, stage the two CMS items.', W, 'the system before the act'],
    ['Update the item in Webflow and stage it, never publish.', W, 'a negation after the act'],
    ['Update the item in Webflow and stage it, then log it in the repo.', W, 'a local word outside its clause'],
    ['Take the Webflow page through Propose, Verify, Stage, Review.', W, 'the listed loop'],
    [LOOP, W, 'the loop with arrows'],
    ['Take animately.co/api through Propose → Verify → Stage → Review on its own branch.', W, 'the loop, a local word in its clause'],
    ['Take the page on animately.co through Propose > Verify > Stage.', W, 'a loop that ends at Stage'],
    ['Take the page on animately.co through Propose, Verify, Stage (no publish).', W, 'a loop that ends at Stage, then a bracket'],
    ['Take the Webflow page through Propose, Verify, then Stage but never publish.', W, 'a loop that ends at then Stage'],
    ['Update the FAQ in Webflow, leaving the copy staged.', W, 'the system before leaving … staged'],
    // the known limit: these claim, with a WARN (part 14)
    ['Read whether the other chain stages its change in Webflow', W, "limit: someone else's staging"],
    ['Read the Webflow page, stage the note, then commit it.', W, 'limit: another clause stages something else'],
    // a place, and other uses of the noun
    ['Confirm in Webflow where each button points, repoint the two on animately.co, verify on staging and then live.', [], 'verify on staging'],
    ['The Leg stopped before staging on an unexplained 10:02 Webflow edit.', [], 'staging with no object'],
    ['The chain that claims ext:webflow was staging for a site publish.', [], 'staging for a publish'],
    ['Webflow is signed in, and the Stage now opens the Leg on a Login signed in to Webflow.', [], 'the Chorus Stage'],
    ['Every trailing-slash URL redirects to the Webflow staging host.', [], 'the staging host'],
    ['Hold the real widget stage inside a mock Webflow page.', [], 'the widget stage'],
    ['Check the stage in Webflow before the review.', [], 'a determiner before stage'],
    ['List the stages in Webflow.', [], 'a determiner before stages'],
    ['Stage two of the Webflow refresh is read only.', [], 'stage two of'],
    ['Stage 2 of the refresh in Webflow is read only.', [], 'stage 2 of, the near form'],
    ['Push the copy to staging on animately.co.', [], 'to staging'],
    // a state, and a negated act
    ['Read the two CMS items staged in Webflow and list them.', [], 'items staged'],
    ['Check what Webflow has staged.', [], 'has staged'],
    ['Get the two CMS items staged in Webflow and list them.', [], 'get, to read'],
    ['Leave what is staged in Webflow alone.', [], 'leave what is staged'],
    ['Do not stage anything in Webflow.', [], 'do not stage'],
    ['Never stage the change in Webflow: read it.', [], 'never stage'],
    ["Don't stage the item in Webflow.", [], "don't stage"],
    ['Read Webflow without staging the item.', [], 'without staging'],
    ['It stages nothing in Webflow.', [], 'stages nothing'],
    // work staged locally
    ['Read the Webflow page and stage the diff in the repo.', [], 'staged in the repo'],
    ['Stage the diff in the repo, then read the Webflow page.', [], 'staged in the repo first'],
    ['Read the page on animately.co, then stage the note with git add.', [], 'git add'],
    ['Read the Webflow page, verify, stage the diff in the repo.', [], 'verify, then a verb: no loop step'],
    ['Leave the diff staged, then read the Webflow page.', [], 'a local word inside leave … staged'],
    // where it reads
    ['- Stage the FAQ copy\n- Read the Webflow page', [], 'two list items'],
    ['Run `stage it in Webflow` from the palette.', [], 'an act in inline code'],
    ['## Notes\n\n```\nstage it in Webflow\n```\n', [], 'a fence outside the Resume prompt'],
    ['## Approved plan\n\nStage it in Webflow.\n\n## Notes\n\nRead it.', [], 'the Approved plan'],
    ['## Approved plan\n\n```\n## Notes\n```\n\nStage it in Webflow.\n', [], 'a plan whose fence quotes a heading'],
    ['## Approved plan\n\n```\n## Notes\n```\n\n## Notes\n\nStage it in Webflow.\n', W, 'the section after that plan'],
    ['Stage the copy on animately.com.', [], 'a lookalike domain'],
  ]
  const got = py(rows.map(([text]) => mcall('staging_systems', text)))
  rows.forEach(([text, want, label], i) => assert.deepEqual(Object.keys(got[i]), want, `${label}: ${text}`))
  const row1 = rows.findIndex(([text]) => text.startsWith('Row 1 '))
  assert.equal(got[row1].webflow, 'Row 1 stages its Webflow copy change only (no publish).', 'at is the act and the system in their sentence')
})

// ---- p71-3: what a rollback cannot undo (part 10) --------------------------------------------------------------------

// The replay of 16 Dec 2026: every `irreversible:` gate line in the vault's tasks (Work/Tasks, Archive included), its
// list marker and `(approved …)` suffix stripped, `sort -u`, verbatim, each with the class cannot_undo reads (null: a
// sign-off its gate does not name as a payment, a sign-in change or stored user data, the system's to sign). The last
// line's suffix holds a nested `(…)`, so the suffix rule leaves it on, as the replay did.
const P71_REPLAY = [
  ["irreversible: Verify creates one throwaway staging Supabase user (p8-3-verify-<ts>@example.com), spends 1 of its 3 staging signup credits, then deletes the user and any leftover credits rows through the admin API and service-role REST; no credit is ever added by hand, and if the signup row is missing or not 3 the run cleans up and stops to report", "sign-in"],
  ["irreversible: a Money path change goes live unasked (ADR-0021) only if the leg needs a change under the listed paths; reading them does not.", "payment"],
  ["irreversible: a live Webflow publish of animately.co (no staging); any publish also ships whatever else is staged", null],
  ["irreversible: commit + safepush of the audio-archive repo, `_ledger.db` only (row #235 filed) — publishes to its private GitHub remote", null],
  ["irreversible: create a private scratch GitHub repo (lachyts/zz-thread-p33-4-e2e), open and merge two PRs in it with the script-driven live rig (tests/e2e/parallel-rollouts-one-repo.live.sh), then delete it", null],
  ["irreversible: delete branch `fix/link-venue-clash-keeps-card` locally and on origin, after its review docs are copied to `docs/reviews/` and ADR 0013 cites the copy", null],
  ["irreversible: delete the local-only unmerged branch worktree-agent-a55bcb824cff1774a in ~/repos/workspaces", null],
  ["irreversible: live publish of the two false-FAQ fixes only: the video-to-gif formats FAQ's 'Then drop it onto the page as usual.' line corrected, and FAQ 67e2d47d 'Video uploads are limited to 10 seconds' corrected or removed on reduce-frames and crop (\"Fix both now\")", null],
  ["irreversible: live publish of the video-to-gif body fix only: the 'just drop the file in' line corrected to how a video is actually added (\"fix it\")", null],
  ["irreversible: live publish of the video-to-gif meta description and closing-text fix only: \"Drop in an MP4\" corrected to how a video is actually added (\"Fix them now under the same approval, since the wording is the same false claim\")", null],
  ["irreversible: live publish of this title/meta change, after its baseline and review (\"Sign both now\")", null],
  ["irreversible: merge develop into main on Animately/optimizer, deploying to production (animately.co/app)", null],
  ["irreversible: one-time move of live state `~/.local/state/chorus/recaps/` (615 surface dirs on 2026-09-05) → `~/.local/state/chorus/summaries/`, performed by `_migrate()` on the first store call after both launchd units restart; idempotent, merge-safe, nothing deleted except same-named duplicate records; verified by the count-equality + absent-dir check above; recovery is the single inverse `mv`.", null],
  ["irreversible: publish animately.co live after moving meaningful small faint-grey text to the brighter grey (text/tertiary below large size to text/secondary); any publish also ships whatever else is staged", null],
  ["irreversible: publish animately.co live after turning off the Search Results utility page's sitemap or indexing setting in the Webflow Designer (only if that setting exists)", null],
  ["irreversible: publish animately.co live to ship the Disable indexing toggle on /search (Webflow has no staging on this site, so any publish is live)", null],
  ["irreversible: publish animately.co live to ship the footer Icons8 attribution restyle and the .s2-sub mobile gutter fix (Webflow has no staging on this site, so any publish is live)", null],
  ["irreversible: publish animately.co live to test whether 301 redirects, registered-script applies, variable edits and collection-schema changes move the site's lastUpdated", null],
  ["irreversible: publish animately.co live to test whether includeInSitemap: false on a throwaway, non-ranking page also renders noindex (no staging: any publish ships every pending edit)", null],
  ["irreversible: publish animately.co live to test whether sitemap-inclusion writes move the page's, item's or site's lastUpdated", null],
  ["irreversible: publish the /tools/change-speed-gif copy fix (step 2 and the two speed FAQ answers, visible and FAQPage JSON-LD, slider to Slow Down / Speed Up stepper) live to animately.co via Webflow", null],
  ["irreversible: publish the /tools/change-speed-gif rewrite for the button screen (/app/speed) live to animately.co via Webflow: drop smart frame removal, the file-size readout, edit history/undo, the desktop runtime readout and side-by-side compare from the visible copy and the FAQPage JSON-LD, and drop 'smart frame removal' from the meta and OG description", null],
  ["irreversible: publish the refreshed /tools/video-to-gif copy to live animately.co (Tools item 660165df0d24fc1fc944c4ff fields, 2 FAQ edits + 4 new FAQ items, feature card 67ea688c fix), per ~/Projects/Animately/seo/26-11-08_video-to-gif-refresh/ship-plan.md", null],
  ["irreversible: release develop to main, which deploys to production, with the release command, and revert that release on main when its live check fails; Lachy's ruling in optimizer ADR-0021 decision 2, a release needs no ask", null],
  ["irreversible: reset `fseventsd`, the macOS file-watcher process, on his Mac through the admin rule he installs himself: \"Also restart the Mac while Away\" (the widest reach offered: a system process at any hour, the whole Mac just before 7:00)", null],
  ["irreversible: restart his Mac at 06:30 when a Mac fault outlives its reset, politely and never forced: \"Yes to the restart just before morning but I would say that should happen at just before 7:00 rather than 9:00. There are times when I'll start work at 7:00 so let's make it at 7:00.\"", null],
  ["irreversible: switch the Body (All Pages) font on animately.co from Montserrat to Inter, remove Montserrat from the WebFont.load call, and publish the site live (every publish on this site is live and also ships any other unpublished Designer changes)", null],
  ["irreversible: trim every skill description over 700 chars and make 700 a hard cap in tests/contracts/manifest.test.mjs — approve only once the pre-trim eval baseline is committed under docs/evals/", null],
  ["irreversible: trim every skill description over 700 chars and make 700 a hard cap in tests/contracts/manifest.test.mjs — approve only once the pre-trim eval baseline is committed under docs/evals/ (approved 2026-10-16, asked ahead at orient: Lachy approved on condition that the baseline is the release Opus `make evals` record from [[thread-skill-release-3-2-0]], `docs/evals/2026-10-16-release-4-0.md` (the release became 4.0.0); if no such record is committed under docs/evals/ when you plan, stop)", null],
]

test('p71-3 cannot_undo: the 29 real irreversible lines read 2 his (a payment, a sign-in) and 27 the system\'s', () => {
  const got = py(P71_REPLAY.map(([gate]) => mcall('cannot_undo', gate)))
  P71_REPLAY.forEach(([gate, want], i) => assert.equal(got[i], want, gate.slice(0, 90)))
  assert.deepEqual([P71_REPLAY.length, got.filter((x) => x !== null).length], [29, 2])
})

test('p71-3 cannot_undo: one made gate per class, whole words only, the estate\'s narrowed words and the kind label read nothing', () => {
  const rows = [
    // [gate, class, label]
    ['irreversible: refund the last invoice to the customer', 'payment', 'a payment word'],
    ['irreversible: turn on SSO for the team', 'sign-in', 'a sign-in word'],
    ['irreversible: drop table users on the live database', 'stored user data', 'a stored-data word'],
    ['irreversible: rotate the signing key; this cannot be undone', 'says it cannot be undone', 'the fourth class: a gate that says so'],
    ['- irreversible: delete the user accounts older than a year', 'stored user data', "the sweep's `delete the` pattern on accounts, a list marker stripped"],
    ['irreversible: `stripe` webhook replay', 'payment', 'inline code is read'],
    ['irreversible: charge the card and reset the password', 'payment', 'two classes: the first in class order'],
    ['irreversible: authorise the deploy', null, 'whole word: authorise is no auth'],
    ['irreversible: discharge the queue', null, 'whole word: discharge is no charge'],
    ['irreversible: redraw the schematic', null, 'whole word: schematic is no schema'],
    ['irreversible: git checkout the release branch', null, 'narrowed: a bare checkout is a git checkout'],
    ['irreversible: move the rollout to the other Login', null, 'narrowed: a Login is a Claude Login'],
    ['irreversible: migrate the docs folder', null, 'narrowed: files and docs migrate'],
    ['irreversible: change the collection schema in Webflow', null, 'narrowed: a Webflow collection schema'],
    ['irreversible: publish the pricing page copy live', null, "narrowed: a pricing page's copy is a publish"],
    ['irreversible: delete the scratch repo', null, "narrowed: the sweep's `delete the` never on a repo"],
    ['billing: rename the page', null, 'the kind label alone decides nothing'],
    ['irreversible: publish the page live (approved 2026-12-01, the payment page)', null, 'a class word only inside the (approved …) suffix is not read'],
  ]
  const got = py(rows.map(([gate]) => mcall('cannot_undo', gate)))
  rows.forEach(([, want, label], i) => assert.equal(got[i], want, label))
  const [dated, undated, bare] = py([mcall('entry_date', '- 2026-11-20 u1: unsigned gate: x'), mcall('entry_date', '- u1: x'),
    mcall('entry_date', '2026-11-18 u4: y')])
  assert.deepEqual([dated, undated, bare], ['2026-11-20', null, '2026-11-18'], 'entry_date: a dated entry, an undated one, no marker')
})

// ---- p72-2: the changes a live publish names (part 12) -----------------------------------------------------------
const FAQ = '6a6531a0934cb3b910b32d2f'
const TOOLS = '6a62b9343cf63153b61ae65f'
const G18 = `irreversible: publish animately.co live with the brighter-grey text change and, in the same publish, the corrected 256KB resize FAQ answer another chain staged on 2026-12-18 (FAQs item ${FAQ}, Tools item ${TOOLS})`
const G2 = 'irreversible: publish animately.co live after moving meaningful small faint-grey text to the brighter grey (text/tertiary below large size to text/secondary); any publish also ships whatever else is staged (approved 2026-12-02, asked ahead at orient)'
const PUSH = 'irreversible: publish animately.co copy and push the iOS app live'
const DEPLOY = 'irreversible: deploy the pricing API and publish animately.co live'
const pick = (cs, k) => cs.map((c) => c[k])

test('p72-2 publish_changes: the real 18 Dec gate names two changes, the 2 Dec line two clauses and an open rider', () => {
  const [g18, g2] = py([mcall('publish_changes', G18), mcall('publish_changes', G2)])
  assert.deepEqual(pick(g18, 'text'), ['brighter-grey text change', 'corrected 256KB resize FAQ answer another chain staged on 2026-12-18'])
  assert.deepEqual(pick(g18, 'words'), [['brighter', 'grey', 'text'], ['corrected', '256kb', 'resize', 'faq', 'answer']])
  assert.deepEqual([pick(g18, 'ids'), pick(g18, 'act'), pick(g18, 'open')], [[[], [FAQ, TOOLS]], [null, null], [false, false]],
    'the ids go to the change before them; `in the same publish` is dropped, never an act')
  assert.deepEqual(pick(g2, 'raw'), ['publish animately.co live after moving meaningful small faint-grey text to the brighter grey',
    'text/tertiary below large size to text/secondary', 'ships whatever else is staged'])
  assert.deepEqual([pick(g2, 'open'), g2.map((c) => c.words.includes('size'))], [[false, false, true], [false, true, false]],
    '`any publish` is all frame and dropped; the rider is open; `size` sits only in the second clause')
})

test('p72-2 publish_hits and publish_verb: one publish verb, never two in one hit, and a fact about the site is no hit', () => {
  const rows = [
    // [gate, hits, the verb's text or null]
    [G18, 1, 'publish'],
    [G2, 1, 'publish'],
    [PUSH, 1, null],
    [DEPLOY, 1, null],
    ['irreversible: publish animately.co live with the pricing copy, and push the iOS app live', 2, null],
    [`${G18}, and push the pricing tier live`, 2, null],
    ['irreversible: publish animately.co live (Webflow has no staging on this site, so any publish is live)', 1, 'publish'],
  ]
  const got = py(rows.flatMap(([g]) => [mcall('publish_hits', g), mcall('publish_verb', g)]))
  rows.forEach(([g, n, verb], i) => {
    const [hits, span] = [got[2 * i], got[2 * i + 1]]
    const bare = g.replace(/^irreversible:/, 'irreversible:').replace(/\s*\(approved [^)]*\)\s*$/, '')
    assert.deepEqual([hits.length, span && bare.slice(span[0], span[1])], [n, verb], g.slice(0, 80))
  })
})

test('p72-2 publish_changes: each act, and the leading frame dropped from the text only', () => {
  const rows = [
    // [gate, texts, acts]
    [`${G18}, and release the new pricing tier`, ['brighter-grey text change', 'corrected 256KB resize FAQ answer another chain staged on 2026-12-18', 'release the new pricing tier'], [null, null, 'release']],
    ['irreversible: publish animately.co live with the brighter-grey text change, and deploy the pricing API', ['brighter-grey text change', 'deploy the pricing API'], [null, 'deploy']],
    [PUSH, ['copy', 'push the iOS app live'], ['publish', 'push']],
    [DEPLOY, ['deploy the pricing API'], ['deploy']],
    ['irreversible: publish animately.co live with the this-week banner', ['this-week banner'], [null]],
    ['irreversible: publish animately.co live; brighter-grey text change', ['brighter-grey text change'], [null]],
  ]
  const got = py(rows.map(([g]) => mcall('publish_changes', g)))
  rows.forEach(([g, texts, acts], i) => assert.deepEqual([pick(got[i], 'text'), pick(got[i], 'act')], [texts, acts], g.slice(-60)))
  assert.deepEqual(got[4][0].words, ['week', 'banner'], 'its words are read whole: `this` is a frame word wherever it sits')
  assert.deepEqual(py([mcall('publish_words', 'the →→→ amber — footer gradient -> x/y')])[0], ['amber', 'footer', 'gradient', 'x', 'y'],
    'a part with no letter or digit (an arrow, a dash) is no word')
})

test('p72-2 publish_changes: references, the site facts and every rider form', () => {
  const head = 'irreversible: publish animately.co live with the corrected FAQ answer'
  const rows = [
    // [gate, [[ids, links, open] per change]]
    [`${head} another chain staged`, [[[], [], false]]],
    [`${head} ([[site-pass-x]])`, [[[], ['site-pass-x'], false]]],
    [`${head} ([[site-pass-x]], FAQs item ${FAQ})`, [[[FAQ], ['site-pass-x'], false]]],
    [`${head} (CMS collection field ${TOOLS})`, [[[TOOLS], [], false]]],
    [`${head} (the site has no staging)`, [[[], [], false]]],
    [`${head}; any publish is live`, [[[], [], false]]],
    ...['and whatever else is staged', 'plus anything else', 'and everything staged', 'and the rest', 'and any other pending changes',
      'and other Designer changes', 'and more', 'etc'].map((r) => [`${head}, ${r}`, [[[], [], false], [[], [], true]]]),
  ]
  const got = py(rows.map(([g]) => mcall('publish_changes', g)))
  rows.forEach(([g, want], i) => assert.deepEqual(got[i].map((c) => [c.ids, c.links, c.open]), want, g.slice(head.length)))
  assert.deepEqual(py([{ op: 'const', name: 'REF_LABELS' }])[0], ['item', 'items', 'faq', 'faqs', 'tool', 'tools', 'cms', 'collection', 'page', 'field'])
})

test('p72-2 approving_units and held_unit: the settling forms and the held ones, each once', () => {
  const units = [
    // [answer, question, done, units]
    ['Yes', 'Publish the brighter-grey text change?', [], ['Publish the brighter-grey text change?']],
    ['Yes, ship it', 'Ship the grey text?', [], ['Ship the grey text?']],
    ['Lachy: yes, publish it (asked at /thread:schedule; recommended: No)', 'Publish the grey text?', [], ['Publish the grey text?']],
    ['Yes', 'Publish the grey text or wait?', [], []],
    ['Yes', 'Should the grey text go out?', [], []],
    ['Yes', 'Publish the grey text once the audit lands?', [], []],
    ['Go ahead with the brighter-grey text change', null, [], ['Go ahead with the brighter-grey text change']],
    ['Approved: the grey text. Publish it with the FAQ. Then rest.', null, [], ['Approved: the grey text.', 'Publish it with the FAQ.']],
    ['Keep the faint grey (recommended: publish it)', null, [], []],
    ['**Fix now, promise what\'s proven** (Lachy, x). Now: the FAQ line is corrected. Later, when it ships: more.', 'What may the pages say?', [],
      ["Fix now, promise what's proven (Lachy, x).", 'Now: the FAQ line is corrected.']],
  ]
  const held = [
    // [sentence, the sentence after it, done, held]
    ['Publish animately.co live after moving the grey text', '', [], false],
    ['Publish it (the site has no staging)', '', [], false],
    ['Now: the FAQ is corrected (once [[p11]] is live).', 'Later, when it ships: more.', ['p11'], false],
    ['Now: the FAQ is corrected (once [[p11]] is live).', 'Later, when it ships: more.', [], true],
    ['Yes, once the audit is done', '', [], true],
    ['Yes, remove it', '', [], true],
    ['Yes, kept as it is', '', [], true],
    ["Ship it, but don't wait", '', [], true],
    ['Ship the grey text.', 'Not until Monday.', [], true],
    ['Ship the grey text.', 'Only once the audit is done.', [], true],
  ]
  const got = py([...units.map(([answer, question, done]) => ({ op: 'units', answer, question, done })),
    ...held.map(([sentence, after, done]) => ({ op: 'held', sentence, after, done }))])
  units.forEach(([a, , , want], i) => assert.deepEqual(got[i], want, a))
  held.forEach(([s, n, , want], i) => assert.equal(got[units.length + i], want, `${s} | ${n}`))
})

// ---- p79-1: a credential a note declares is asked before the run (ADR 0034's 2026-12-27 amendment) -------------------
const CROWD = 'credential: the crowd service account for the probe'
const HOOK = 'credential: the deploy hook of the marketing site'
const HIS = (gate, d = '2026-12-27') => `- ${gate} (approved ${d}, asked ahead at schedule)`
const LEAD = (gate) => `- ${gate} (approved 2026-12-27, signed by the lead)`
const AWAITING = '## Gated inputs (awaiting sign-off)'
const noteOf = (gates, bullets = []) => `# T\n\n${gates.map((g) => `- ${g}\n`).join('')}` +
  (bullets.length ? `\n## Approved gates\n\n${bullets.join('\n')}\n` : '')
const NONE = { logins: [], test: null, metered: null, read: null }
const opens = (rows) => py(rows.map(({ text, classes = NONE }) => ({ op: 'open', text, classes })))

test('p79-1 declared_credentials: each form it reads, in the note\'s own words, and each it never reads', () => {
  const P = (gate) => ({ gate, pending: true })
  const Q = (gate) => ({ gate, pending: false })
  const rows = [
    ['a list item', `- ${CROWD}\n1. ${HOOK}\n * credentials: the third one`, [Q(CROWD), Q(HOOK), Q('credential: the third one')]],
    ['a bold kind, a bold line', '- **credential:** the A account\n- **Credential: the B account**\n- **credentials**: the C account',
      ['A', 'B', 'C'].map((x) => Q(`credential: the ${x} account`))],
    ['soft-wrapped, ended by a nested item', '- credential: the crowd service\n  account for the probe\n  - created for this\n    alone\n', [Q(CROWD)]],
    ['a label line, its parts', `**Gates to approve** (with caps): ${CROWD} · irreversible: the site · ${HOOK}.`, [Q(CROWD), Q(`${HOOK}.`)]],
    ['a label, its colon inside, in a list item, a code span', `- **Gated input:** \`${CROWD}\`. Signed once.`, [Q(CROWD)]],
    ['a label straight under another line', `**Goal:** probe it\n**Gate:** ${CROWD}`, [Q(CROWD)]],
    ['a label over a list', `**Gated inputs (ADR 0008):**\n- ${CROWD}`, [Q(CROWD)]],
    ['a sign-off outside its section is cut, never read', `- ${CROWD} (approved 2026-12-18)`, [Q(CROWD)]],
    ['pending, and a repeat', `- ${CROWD}\n- ${CROWD.toUpperCase().replace('CREDENTIAL', 'Credential')}\n\n${AWAITING}\n\n- ${CROWD}\n- ${HOOK}\n`, [P(CROWD), P(HOOK)]],
    ...['none of the live keys, only the A account', 'no-reply mailbox password', 'No. 2 mailbox password', 'not needed until the live run: the A account',
      'no `live` key, the A account only', 'no (live) key: the A account']
      .map((words) => [`a gate that only starts with a negative: ${words}`, `- credential: ${words}`, [Q(`credential: ${words}`)]]),
    ['no gate', '- credentials: None\n- **credential:** None.\n- credential: none — it reads a file\n- credential: none needed\n- credential:\n' +
      '**Gated inputs: `None`**\n**Gated inputs:** None\n' +
      ['not needed', 'Not required.', 'not applicable', 'n/a', 'N/A (it reads a file)', 'no', 'No.', 'no - it reads a file', 'no (it reads a file)', '`None`', '-', '—'].map((no) => `- credential: ${no}\n`).join(''), []],
    ['the record sections', `## Approved gates\n\n- ${CROWD}\n\n## Left out at schedule\n\n- ${HOOK}`, []],
    ['fenced, quoted, backticked, nested', `\`\`\`\n- ${CROWD}\n\`\`\`\n> - ${CROWD}\n- \`${CROWD}\`\n- a step\n  - ${CROWD}`, []],
    ['prose', `**Gates:** it needs his ChatGPT login (a credential, asked ahead)\n\n${CROWD}\n\nA credential: maybe.\n**Gatekeeper:** ${CROWD}`, []],
  ]
  const got = py(rows.map(([, text]) => mcall('declared_credentials', text)))
  rows.forEach(([label, , want], i) => assert.deepEqual(got[i], want, label))
})

test('p79-1 open_credentials: a bullet signs the one gate it names, and a paraphrase only when nothing else could be meant', () => {
  const INCIDENT = 'credential: a production test account for the live check (an email and password, or a stored session), created for this ' +
    "purpose and holding no payment method. Where the command reads it from (the caller's environment, never the repo) is part of the plan."
  const STAMP = '(approved 2026-12-27 under the standing approval: test Login dummy, from file:defaults)'
  const wider = (more) => [`the bullet adds${more}`, [CROWD], [HIS(CROWD + more)], [CROWD]]
  const narrower = (more) => [`the gate adds${more}`, [CROWD + more], [HIS(CROWD)], [CROWD + more]]
  const differ = (label, a, b) => [label, [CROWD + a], [HIS(CROWD + b)], [CROWD + a]]
  // Two acts with one credential, each way round: his sign-off for either never signs the other.
  const acts = (gate, a, b) => [[a, b], [b, a]].map(([x, y]) => [`declared "${x}", signed "${y}"`, [`${gate}, ${x}`], [HIS(`${gate}, ${y}`)], [`${gate}, ${x}`]])
  const rows = [ // [label, the gates declared, the bullets, the gates left open]
    ['no bullet', [CROWD], [], [CROWD]],
    ['equal words, any signer, case and space aside', [CROWD], [LEAD(CROWD.replace('crowd service', 'Crowd  service'))], []],
    ['the gate and his Note', [CROWD], [HIS(`${CROWD}; the new mailbox`)], []],
    ['a Note an agent signed', [CROWD], [LEAD(`${CROWD}; the new mailbox`)], [CROWD]],
    ['(a) one of two signed with a Note', [CROWD, HOOK], [HIS(`${HOOK}; go`)], [CROWD]],
    ['(a) and signed twice', [CROWD, HOOK], [HIS(HOOK), HIS(`${HOOK}; go`)], [CROWD]],
    ['(b) a standing approval for another thing', [CROWD], [`- credential: the dummy Claude Login ${STAMP}`], [CROWD]],
    ['(b) even in nearly its words', [CROWD], [`- ${CROWD}, once ${STAMP}`], [CROWD]],
    ['(c) his bullet for another nameless act', [CROWD], [HIS('credential: the registrar account')], [CROWD]],
    ['his paraphrase', [CROWD], [HIS('credential: a crowd service account for his probe')], []],
    ["the incident's", [INCIDENT], ["- credential: a production test account for the live check's checkout leg. (approved 2026-12-18)"], []],
    ...[', with STRIPE_SECRET', ' on Supabase', ' and the dummy Login', " and the registrar's password", ' and the registrar account', ' and a Login',
      ', deleting them from the table']
      .flatMap((more) => [wider(more), narrower(more)]),
    differ('another key prefix', ' (sk_test_)', ' (sk_live_)'),
    differ('another mode', ', staging', ', production'),
    differ('another project', ' (project geyyptxqiovujgbiecsp)', ' (project abcdefghijklmnopqrst)'),
    differ('another address', ' as a@x.com', ' as b@x.com'),
    differ('two Logins, not one', ' and the two Logins', ' and the Login'),
    ...acts('credential: the production Supabase service role', 'to delete the stale rows', 'read-only'),
    ...acts('credential: the crowd service account', 'to post the paid job', 'to list the jobs only'),
    ...acts(CROWD, 'deleting the stale rows', 'reading them'),
    ...acts(CROWD, 'reads the rows, then deletes them from the table', 'read-only'),
    ...acts(CROWD, 'to delete the stale rows', 'to delete the customers table'),
    ...acts(CROWD, 'to charge the card', 'once'),
    ['one act in other words', [`${CROWD}, read-only, to list the jobs`], [HIS('credential: a crowd service account for his probe: reads only, to list jobs')], []],
    ...['- **credential:** x', '- **credential: x**', '- credentials: x', '1. Credential: x'].map((form) =>
      [`a bullet in the form ${form}`, [CROWD], [HIS(form.replace('x', CROWD.slice(12))).slice(2)], []]),
    ['a bold bullet with his Note, and one an agent signed', [CROWD, HOOK],
      [HIS(`**credential:** ${CROWD.slice(12)}; go`), LEAD(`**credential:** ${HOOK.slice(12)}; go`)], [HOOK]],
    ['two gates, one paraphrase', [CROWD, HOOK], [HIS('credential: a crowd service account for his probe')], [CROWD, HOOK]],
    ['one gate, two paraphrases', [CROWD], [HIS(`${CROWD} run`), HIS(`${CROWD} leg`)], [CROWD]],
    ['a paraphrase the lead signed', [CROWD], [LEAD(`${CROWD} run`)], [CROWD]],
    ['two shared words are enough when it has no more', ['credential: the deploy hook'], [HIS('credential: deploy hook, once')], []],
    ['one is not', ['credential: the hook'], [HIS('credential: hook, once')], ['credential: the hook']],
    ["a longer gate's bullet never signs its opening", [CROWD, `${CROWD}; then the registrar`], [HIS(`${CROWD}; then the registrar; go`)], [CROWD]],
    ['another kind of bullet', [CROWD], [HIS(CROWD.replace('credential', 'irreversible'))], [CROWD]],
  ]
  const got = opens(rows.map(([, gates, bullets]) => ({ text: noteOf(gates, bullets) })))
  rows.forEach(([label, gates, , want], i) => {
    assert.deepEqual(got[i].open.map((g) => g.gate), want, label)
    assert.deepEqual([got[i].signed, got[i].recorded], [gates.filter((g) => !want.includes(g)), []], label)
  })
  const [fenced] = opens([{ text: `- ${CROWD}\n\n\`\`\`\n## Approved gates\n${HIS(CROWD)}\n\`\`\`\n` }])
  assert.deepEqual(fenced.open.map((g) => g.gate), [CROWD], 'an example in a fence signs nothing')
})

test('p79-1 a pending gate is open exactly when unsigned_hold holds it, never signed by other words and never recorded', () => {
  const LOGIN = 'credential: the dummy Claude Login, to run the probe'
  const rows = [[], [HIS(CROWD)], [LEAD(CROWD)], [HIS(`${CROWD}; go`)], [HIS(`${CROWD} run`)], [HIS(HOOK)],
    [HIS(`**credential:** ${CROWD.slice(12)}`)]].map((b) => [CROWD, b]).concat([[LOGIN, []]])
  const held = py(rows.map(([gate, b]) => ({ op: 'hold', pending: `- ${gate}`, approved: b.join('\n') })))
  const got = opens(rows.map(([gate, b]) => ({ text: `${noteOf([gate], b)}\n${AWAITING}\n\n- ${gate}\n`, classes: { ...NONE, logins: LOGINS } })))
  rows.forEach(([gate, b], i) => assert.deepEqual(got[i].open, held[i].map((r) => ({ gate: r.gate, pending: true })), `${gate} ${b}`))
  assert.deepEqual(held.map((h) => h.length), [1, 0, 0, 1, 1, 1, 1, 1], 'control: both readings hold and free')
})

test("p79-1 the copies of reconcile-rollout.py's _norm_gate and HIS_SIGNATURE_RE are its own", () => {
  const [{ signature, norm }] = py([{ op: 'copies', lines: [HIS(CROWD), `* ${CROWD.toUpperCase()}  `, `${CROWD}  (Approved 2026-12-27 by x)`, `1. ${CROWD}`, ''] }])
  assert.deepEqual(signature[0], signature[1])
  assert.deepEqual(norm[0], norm[1])
})

test('p79-1 what a class records: every class Planner template declared, never a looser line; the settings are read once, only for a gate they could record', () => {
  const s7 = SCHEDULE_MD.slice(SCHEDULE_MD.indexOf('### 7. '), SCHEDULE_MD.indexOf('### 7.5. '))
  const FILL = [['test-credential', { NAME: 'STRIPE_SECRET', prefix: 'sk_test_' }], ['test-credential', { NAME: 'SUPABASE_SERVICE_ROLE_KEY', ref: REF }],
    ['test-Login', { name: 'dummy', use: 'to run the probe' }], ['metered-key', { NAME: 'CARTESIA_API_KEY', file: '~/x.env' }],
    ['read-key', { service: 'PostHog', what: 'event counts', NAME: POSTHOG[0], 'the scope': 'counts only' }]]
  const nth = {}
  const templates = FILL.map(([kind, fills]) => {
    const line = s7.split('\n').find((l) => l.startsWith(`- Planner: word each ${kind} gate`)) ?? ''
    const example = [...line.matchAll(/`(credential: [^`]*<[^`]*)`/g)][nth[kind] = (nth[kind] ?? -1) + 1]?.[1] ?? ''
    return [example.replace(/<([^>]+)>/g, (_, k) => fills[k] ?? _), kind.toLowerCase()]
  })
  const classes = { logins: LOGINS, test: CLS, metered: MCLS, read: RKCLS }
  const all = opens([{ text: noteOf(templates.map(([g]) => g)), classes }])[0]
  assert.deepEqual([all.recorded, all.open, all.reads], [templates.map(([gate, c]) => ({ gate, class: c })), [], 1])
  const LOOSE = 'credential: the ElevenLabs API key in ~/.config/chorus/env'
  const WORDED = "credential: ELEVENLABS_API_KEY, read from ~/.config/chorus/env into the probe's process only"
  const LOGIN = templates[2][0]
  const text = noteOf([LOOSE, WORDED, LOGIN]) + '\n## Decisions (recorded 2026-12-27)\n\n- Planner: word each metered-key gate as one line\n'
  const shape = (r) => [r.open.map((g) => g.gate), r.recorded.map((g) => g.class), r.why, r.reads]
  const got = opens([{ text, classes }, { text, classes: null }, { text }, { text: noteOf([LOOSE, CROWD]), classes: null },
    { text: noteOf([LOGIN], [HIS(LOGIN)]), classes: null }, { text: '# T\n', classes: null }]).map(shape)
  assert.deepEqual(got, [
    [[LOOSE], ['metered-key', 'test-login'], null, 1],
    [[LOOSE, WORDED, LOGIN], [], 'refused', 1],
    [[LOOSE, WORDED, LOGIN], [], null, 1],
    [[LOOSE, CROWD], [], null, 0], // no class could record either, so a refused file is no part of why they are open
    [[], [], null, 0],
    [[], [], null, 0],
  ])
})

test("p79-1 declared_classes: a repo's four classes, and [defaults] alone with none", (t) => {
  const keys = (cls, more) => `{ file = "${cls.file}", keys = [${cls.keys.map((k) => `{ name = "${k.name}", ${more(k)} }`).join(', ')}] }`
  const H = tempHome(t, `schema = 11\n\n[defaults]\ntest_logins = ["dummy"]\nread_keys = ${keys(RKCLS, (k) => `service = "${k.service}"`)}\n\n` +
    `[repo."acme/widget"]\ntest_credentials = ${keys(CLS, (k) => (k.prefix ? `prefix = "${k.prefix}"` : `supabase_project = "${k.supabase_project}"`))}\n` +
    `metered_keys = ${keys(MCLS, (k) => `service = "${k.service}"`)}\n`)
  const repo = path.join(H, 'widget')
  const gitEnv = { ...process.env }   // git's repo-local names scrubbed, so the remote lands on this repo and no other
  for (const n of spawnSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)) delete gitEnv[n]
  for (const args of [['init', '-q', repo], ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/acme/widget.git']]) {
    assert.equal(spawnSync('git', args, { encoding: 'utf8', env: gitEnv }).status, 0, args.join(' '))
  }
  const both = { logins: LOGINS, read: RKCLS }
  assert.deepEqual(py([mcall('declared_classes', repo), mcall('declared_classes')], { HOME: H }),
    [[{ ...both, test: CLS, metered: MCLS }, null], [{ ...both, test: null, metered: null }, null]])
})
