// skills/reflect/scripts/ledger.py and reflect.py's Time-lost ledger (p29-11, ADR 0051), part 1 of 2: the hours each
// cause class cost, summed from the Run record across every rollout and ranked by cause (L1, G1, and HALT_WAITS
// against execute's SKILL § 7), and trended week on week, where a class that tops it two readings running opens a
// Watch counted in readings (L2-L4). A load-topped ledger holding a Parallel ceiling raise, the Monthly audit on the
// month's first reading, before its ledger, and its gaps in the decision task, never against `quiet`, are the -audit
// part's. Every rule lives in ledger.py's docstring (the model), reflect.py's and run_record.py's; this pins the
// behaviour. tests/lib/reflect-ledger-fixtures.mjs holds the fixtures both parts use, and says how each case stays
// hermetic.
// Reach (tests/fast-tier.map): each part names every script the unsplit file named, so each runs on the changes it
// did: contract-text.mjs land.sh ledger.py reflect-due.py reflect.py run_record.py score.py tune.py.
// This part also names reconcile-rollout.py (its NOT_LIVE_KINDS, which ledger.py's must match), so it is on that hub's line.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { section } from './lib/contract-text.mjs'
import { PYC_ENV } from './lib/pyc-env.mjs'
import { root, LEDGER, RUN_RECORD, setup, reflect, ok, refused, rlines, tl, emitAll, py, rolloutNote, done, ledgerCli,
  S, T, idle, H0, CLASSES, FIXTURE, LSINCE, LUNTIL, SERIAL_LEFT_OUT, fixture, span, stallDay,
  closeLine, suite, SHA } from './lib/reflect-ledger-fixtures.mjs'

const EXECUTE_SKILL = path.join(root, 'skills', 'execute', 'SKILL.md')
const RECONCILE = path.join(root, 'skills', 'execute', 'scripts', 'reconcile-rollout.py')

// ---- L1: the ledger sums fixture records across rollouts by class and ranks them ------------------------------------

test('ledger.py parses as python 3.9', () => {
  const r = spawnSync('python3', ['-B', '-c', 'import ast, sys\nast.parse(open(sys.argv[1]).read(), sys.argv[1], feature_version=(3, 9))', LEDGER], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
})

test('L1: the ledger sums fixture records across rollouts by class and cause, ranks them by cause and names each class\'s contributors', (t) => {
  const h = setup(t)
  fixture(h)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  const row = b.row
  // p69-2: l-caps' Trickle hour and l-holds' merge hold (its one merge held: a --gated run) are held by design
  assert.deepEqual(row.hours, { stalls: 28.25, 'quota-bound': 1, load: 3.417, 'lane-bound': 3.5, rework: 1.5, 'plan-rejected': 1, 'held-by-design': 2 },
    JSON.stringify(row.byCause))
  assert.deepEqual(row.byCause, {
    stalls: { 'cool-down': 0.25, 'dead-lead': 2, gate: 4, halt: 3, 'hand-back': 1, 'hold-git-env': 5, 'hold-race': 1,
      'lead-absent': 1.5, 'mac-sleep': 1, question: 8, unexplained: 1, watchdog: 0.5 },
    'quota-bound': { 'cool-down': 0.5, 'usage-limit': 0.5 },
    load: { heat: 0.667, 'hold-heat': 1, 'slot-wait': 1.25, timeout: 0.5 },
    'lane-bound': { lane: 3.5 },
    rework: { integration: 1, race: 0.5 },
    'plan-rejected': { 'plan-rejected': 1 },
    'held-by-design': { 'hold-merge': 1, 'hold-trickle': 1 },
  })
  assert.deepEqual(row.other, { pause: 0.5, revise: 0.5 }, 'the soft pause and the revise are reported, never ranked')
  assert.equal(row.top, 'stalls')
  assert.deepEqual(b.ranking, ['stalls', 'lane-bound', 'load', 'rework', 'quota-bound', 'plan-rejected', 'held-by-design'],
    'a tie below the top keeps the class order; held by design ranks apart, last')
  assert.deepEqual(row.rollouts.stalls, [['l-waits', 12], ['l-remainder', 3.75], ['l-live', 3], ['l-stops', 3], ['l-caps', 2], ['l-holds', 2],
    ['l-ledger-only', 2], ['l-lane', 0.5]], 'ranked by hours, then slug, at most 8')
  assert.deepEqual(row.rollouts['lane-bound'], [['l-lane', 2], ['l-holds', 1.5]], 'the stop and the rework leave the lane; the pause does too')
  assert.deepEqual(row.rollouts['quota-bound'], [['l-remainder', 0.5], ['l-stops', 0.5]])
  assert.deepEqual(row.rollouts.load, [['l-caps', 2], ['l-lane', 1.417]], 'l-lane\'s completion suite: its hour\'s wait and its heat run are load (p57-4)')
  assert.deepEqual(row.events, { 'base-moved': 1, 'base-moved-inert': 1, 'quota-stall': 1, stopped: 10 })
  const flags = b.flags.join('\n')
  assert.match(flags, /\[\[l-remainder\]\]: the wait at 2026-10-06T01:00:00\.000Z: \[\[f1\]\] moved on with no recorded mover/)
  assert.match(flags, /\[\[l-waits\]\]: the halt at 2026-10-06T08:00:00\.000Z: a wait over set-asides of different reasonClasses \(gate, review-rounds\) is classed by the first moved \(\[\[e2\]\], gate\)/)
  assert.match(flags, /\[\[l-live\]\]: the wait at 2026-10-11T21:00:00\.000Z: still waiting: \[\[g1\]\]'s needs-human set-aside/)
  assert.match(flags, /\[\[l-waits\]\]: a halt at 2026-10-06T15:00:00\.000Z whose reason no HALT_WAITS prefix matches/)
  assert.ok(!b.flags.some((f) => /l-waits.*the halt at 2026-10-06T01:00/.test(f)), 'a question over one set-aside is no mixed wait')
  // the live serial chain is in none of the hours above, and flagged
  assert.ok(b.flags.includes(SERIAL_LEFT_OUT), flags)
  assert.ok(!CLASSES.some((c) => row.rollouts[c].some(([slug]) => slug === 'l-serial')) && !b.intervals.some((i) => i.rollout === 'l-serial'))
  // p69-2: each question a rollout stood on, its hours the stalls/question above (a halt answered, a wait still standing)
  assert.deepEqual(b.questions.map((q) => [q.rollout, q.task, q.asked, q.answered, q.hours]), [
    ['l-waits', 'e1', '2026-10-06T01:00:00.000Z', '2026-10-06T06:00:00.000Z', 5], ['l-live', 'g1', '2026-10-11T21:00:00.000Z', null, 3]])
  // the leads the Monthly audit starts from
  assert.deepEqual(b.leads.filter((l) => l.kind !== 'pause').map((l) => [l.rollout, l.kind, l.hours]), [['l-remainder', 'lead-absent', 1.5], ['l-remainder', 'unexplained', 1]])
  // the record line it would write passes run_record
  py(h, RUN_RECORD, 'm.check(None, "time-lost", None, dict(a, reflection="r-x", id="tl-record-x")) or True', row)
})

// G1 (ADR 0064): an origin yield's gap is lane-bound/lane, never stalls. x runs a Slot 01:00-02:00, integrates from 02:00,
// yields the origin lane at 02:20 (lane-freed release=origin), takes it again at 02:50 and merges at 03:00. Control: the
// same lane hours as two tasks with no yield leave the gap outside the lane, as today.
function yieldRecord(gap) {
  const base = [[T('06', '01:00'), 'slot-taken', 'x', S('start')], [T('06', '01:00'), 'run-bound', 'x', { runId: 'w-x', journalDir: '/j', call: 'task' }],
    [T('06', '02:00'), 'slot-freed', 'x', { outcome: 'ready' }], [T('06', '02:00'), 'ready', 'x', { pr: 1 }]]
  if (gap === 'origin') {
    return [...base, [T('06', '02:00'), 'lane-taken', 'x', {}], [T('06', '02:20'), 'lane-freed', 'x', { release: 'origin', origin: 'o/r' }],
      [T('06', '02:50'), 'lane-taken', 'x', {}], [T('06', '03:00'), 'lane-freed', 'x', { release: 'merge', path: 'lead', triggers: [], conflict: false }],
      [T('06', '03:00'), 'merged', 'x', { pr: 1 }]]
  }
  return [...base, [T('06', '02:00'), 'lane-taken', 'x', {}], [T('06', '02:20'), 'lane-freed', 'x', { release: 'merge', path: 'lead', triggers: [], conflict: false }],
    [T('06', '02:20'), 'merged', 'x', { pr: 1 }], [T('06', '02:50'), 'lane-taken', 'y', {}],
    [T('06', '03:00'), 'lane-freed', 'y', { release: 'merge', path: 'lead', triggers: [], conflict: false }], [T('06', '03:00'), 'merged', 'y', { pr: 2 }]]
}

test('G1: an origin yield\'s gap is priced lane-bound/lane, so stalls/unexplained stays 0; with no yield the gap is no lane time', (t) => {
  const h = setup(t)
  emitAll(h, 'g-yield', yieldRecord('origin'))
  done(h, 'g-yield')
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.equal(b.row.byCause['lane-bound']?.lane, 1, 'the holdings (30 min) and the yield\'s gap (30 min): one hour of lane')
  assert.equal(b.row.byCause.stalls?.unexplained ?? 0, 0, 'the gap never reads as stalls/unexplained')
  const c = setup(t)
  emitAll(c, 'g-plain', yieldRecord('plain'))
  done(c, 'g-plain')
  const bc = ledgerCli(c, LSINCE, LUNTIL)
  assert.equal(bc.row.byCause['lane-bound']?.lane, 0.5, 'control: two separate tasks hold the lane 30 minutes between them')
})

// ---- A1-A6 (p57-1): an absent lead's silence in the lane or under a Mac-wide hold is stalls/lead-absent ---------------

// One rollout's priced hours by `class/cause` (the block's intervals) and the hours of its lead-absent leads.
function per(b, slug) {
  const hours = {}
  for (const i of b.intervals.filter((x) => x.rollout === slug)) hours[`${i.class}/${i.cause}`] = (hours[`${i.class}/${i.cause}`] ?? 0) + i.hours
  return { hours, absent: b.leads.filter((l) => l.rollout === slug && l.kind === 'lead-absent').map((l) => l.hours) }
}
// Each case's priced hours: every key of `want` (a 0 is an absence), and its lead-absent leads' hours.
function priced(b, cases) {
  for (const [slug, , want, absent] of cases) {
    const got = per(b, slug)
    for (const [k, v] of Object.entries(want)) assert.equal(got.hours[k] ?? 0, v, `${slug} ${k}: ${JSON.stringify(got.hours)}`)
    assert.deepEqual(got.absent, absent, `${slug}: its lead-absent leads`)
  }
}
// Every case's lines as one emitAll, a case's slug its rollout, then each case's note (done, or live with `live`).
function plant(h, cases, live = []) {
  emitAll(h, null, cases.flatMap(([slug, events]) => events.map((e) => [...e.slice(0, 4), slug])))
  for (const [slug] of cases) {
    if (live.includes(slug)) rolloutNote(h, slug)
    else done(h, slug)
  }
}
const D = (hm) => T('06', hm)
const beat = (ts) => [ts, 'lead-entry', null, { by: 'heartbeat' }]
const slot = (task, from, to) => [[from, 'slot-taken', task, S('start')], [to, 'slot-freed', task, { outcome: 'ready' }]]
const holding = (from, to) => [[from, 'lane-taken', 'x', {}], [to, 'lane-freed', 'x', { release: 'merge', path: 'lead', triggers: [], conflict: false }],
  [to, 'merged', 'x', { pr: 1 }]]
const byTs = (...parts) => parts.flat().sort((x, y) => Date.parse(x[0]) - Date.parse(y[0]))
const sleep = (at, wake, written) => [[written, 'stopped', null, { cause: 'mac-sleep', inferred: true, calls: [], at, wake }], beat(written)]
const ci = (seconds) => [D('03:00'), 'ci-headroom', 'x', { repo: 'o/r', pr: 1, job: 'test', seconds, conclusion: 'success', timeoutMinutes: null, limitSource: 'unread' }]
// A suite `by` from `from` to `to` (a task's is its agent's, the rest the lead's), `more` its suite-started's extra fields.
const lead = (by, from = D('01:00'), to = D('02:30'), more = {}) => {
  const su = suite(1, by, by === 'task' ? 'agent' : 'lead')
  return [[from, 'suite-started', 'x', { ...su, sha: SHA, dirty: false, ...more }],
    [to, 'suite-ended', 'x', { ...su, outcome: 'green', seconds: (Date.parse(to) - Date.parse(from)) / 1000, rc: 0 }]]
}
const NONE = { 'stalls/lead-absent': 0 }

test('A1-A3, A6: a lane held 6 h with no line is 6 h of stalls/lead-absent; a heartbeat, a recorded stop, a CI run or the lead\'s own suite and its slot wait covers its part, and only a piece over 40 minutes is an absence', (t) => {
  const h = setup(t)
  const lane6 = byTs(slot('x', D('00:00'), D('01:00')), holding(D('01:00'), D('07:00')))
  const lane2 = byTs(slot('x', D('00:00'), D('01:00')), holding(D('01:00'), D('03:00')))
  const cases = [
    ['a1-silent', lane6, { 'stalls/lead-absent': 6, 'lane-bound/lane': 0 }, [6]],
    ['a1-ticking', byTs(lane6, ['01:40', '02:20', '03:00', '03:40', '04:20', '05:00', '05:40', '06:20'].map((hm) => beat(D(hm)))),
      { 'lane-bound/lane': 6, ...NONE }, []],
    ['a2-stop', byTs(lane6, [[D('05:00'), 'stopped', null, { cause: 'dead-lead', inferred: true, calls: [], at: D('02:00') }],
      [D('05:00'), 'lead-entry', null, { by: 'watchdog', stop: 'dead-lead' }]]), { 'stalls/dead-lead': 3, 'stalls/lead-absent': 3, 'lane-bound/lane': 0 }, [1, 2]],
    ['a3-ci-90', byTs(lane2, [ci(5400)]), { 'lane-bound/lane': 2, ...NONE }, []],
    ['a3-ci-30', byTs(lane2, [ci(1800)]), { 'stalls/lead-absent': 1.5, 'lane-bound/lane': 0.5 }, [1.5]],
    ['a3-ci-null', byTs(lane2, [ci(null)]), { 'stalls/lead-absent': 2, 'lane-bound/lane': 0 }, [2]],
    ['a3-suite-lead', byTs(lane2, lead('integration')), { 'lane-bound/lane': 2, 'rework/integration': 0, ...NONE }, []],
    ['a3-suite-agent', byTs(lane2, lead('task')), { 'stalls/lead-absent': 2, 'lane-bound/lane': 0 }, [2]],
    // the hour the lead's suite waited on a verify slot is the Mac's load, never also a lead that is gone
    ['a3-suite-waited', byTs(lane2, lead('integration', D('02:00'), D('02:30'), { waited: 3600 })),
      { 'lane-bound/lane': 2, 'load/slot-wait': 1, ...NONE }, []],
    // a sleep inside the gap keeps its own cause, and the 15 minutes either side of it are no absence
    ['a6-lane-sleep', byTs(slot('x', D('00:00'), D('01:00')), holding(D('01:00'), D('04:00')), sleep(D('01:15'), D('03:45'), D('04:00'))),
      { 'stalls/mac-sleep': 2.5, 'lane-bound/lane': 0.5, ...NONE }, []],
  ]
  plant(h, cases)
  priced(ledgerCli(h, LSINCE, LUNTIL), cases)
})

test('A4-A6: a not-running stretch under a Mac-wide hold with no line for 6 h is stalls/lead-absent, never the hold\'s class; a ticking marker, any other marker or a sleep keeps its cause', (t) => {
  const h = setup(t)
  const under = (...lines) => byTs(slot('x', D('00:00'), D('01:00')), lines, slot('y', D('07:00'), D('08:00')))
  const holds = [['hold-trickle', 'held-by-design/hold-trickle'], ['hold-away-cap', 'held-by-design/hold-away-cap'], ['hold-heat', 'load/hold-heat'],
    ['hold-quota', 'quota-bound/hold-quota'], ['hold-last-start', 'other/hold-last-start']]
  const cases = [
    ...holds.map(([reason, own]) => [`a4-${reason}`, under([D('01:00'), 'idle-slots', null, idle(reason)]), { 'stalls/lead-absent': 6, [own]: 0 }, [6]]),
    ['a4-ticking', under(...['01:00', '01:40', '02:20', '03:00', '03:40', '04:20', '05:00', '05:40', '06:20'].map((hm) => [D(hm), 'idle-slots', null, idle('hold-trickle')])),
      { 'held-by-design/hold-trickle': 6, ...NONE }, []],
    ['a4-dependency', under([D('01:00'), 'idle-slots', null, idle('dependency')]), { 'other/dependency': 6, ...NONE }, []],
    ['a6-marker-sleep', byTs(slot('x', D('00:00'), D('01:00')), [[D('01:00'), 'idle-slots', null, idle('hold-trickle')]],
      sleep(D('01:15'), D('03:45'), D('04:00')), slot('y', D('04:00'), D('05:00'))), { 'stalls/mac-sleep': 2.5, 'held-by-design/hold-trickle': 0.25, ...NONE }, []],
  ]
  plant(h, cases)
  priced(ledgerCli(h, LSINCE, LUNTIL), cases)
})

// p57-4 (gap 2): a refused Login's inferred stop covers the lead's silence: x holds the lane 01:00-03:00; its Login is
// refused from 01:10, and the entry at 02:50 infers the stop there. Control: the same entry with no stop line.
test('R1 (p57-4): a login-refused stop is stalls/login-refused and covers the silence, so nothing is stalls/lead-absent; one before since adds nothing', (t) => {
  const h = setup(t)
  const refused = (d, stop = true) => byTs(slot('x', T(d, '00:00'), T(d, '01:00')), holding(T(d, '01:00'), T(d, '03:00')),
    stop ? [[T(d, '02:50'), 'stopped', null, { cause: 'login-refused', inferred: true, calls: [], at: T(d, '01:10'), reason: 'a payment is past due' }]] : [],
    [[T(d, '02:50'), 'lead-entry', null, { by: 'heartbeat', ...(stop ? { stop: 'login-refused' } : {}) }]])
  const cases = [
    ['r-refused', refused('06'), { 'stalls/login-refused': 1.667, 'lane-bound/lane': 0.334, ...NONE }, []],
    ['r-control', refused('06', false), { 'stalls/login-refused': 0, 'stalls/lead-absent': 1.833, 'lane-bound/lane': 0.167 }, [1.833]],
  ]
  plant(h, cases)
  priced(ledgerCli(h, LSINCE, LUNTIL), cases)
  const w = setup(t)
  plant(w, [['r-before', refused('04')]])
  assert.deepEqual(ledgerCli(w, LSINCE, LUNTIL).row.hours, H0, 'a login-refused stop before since adds nothing')
})

// p69-4 (gap 3, the 11-26 shape): a run of 429 rate_limit refusals is an inferred usage-limit with the refusal's text,
// priced quota-bound/usage-limit as any usage limit is: x's Slot 00:00-04:00, refused from 00:30, the entry at 03:30.
test('R2 (p69-4): an inferred usage-limit with a refusal\'s reason is quota-bound/usage-limit; one before since adds nothing', (t) => {
  const h = setup(t)
  const spent = (d) => byTs(slot('x', T(d, '00:00'), T(d, '04:00')),
    [[T(d, '03:30'), 'stopped', null, { cause: 'usage-limit', inferred: true, calls: [{ task: 'x' }], at: T(d, '00:30'), reason: 'You\'ve hit your monthly spend limit' }]],
    [[T(d, '03:30'), 'lead-entry', null, { by: 'heartbeat', stop: 'usage-limit' }]])
  const cases = [['r2-spent', spent('06'), { 'quota-bound/usage-limit': 3, 'stalls/login-refused': 0, ...NONE }, []]]
  plant(h, cases)
  priced(ledgerCli(h, LSINCE, LUNTIL), cases)
  const w = setup(t)
  plant(w, [['r2-before', spent('04')]])
  assert.deepEqual(ledgerCli(w, LSINCE, LUNTIL).row.hours, H0, 'an inferred usage-limit before since adds nothing')
})

// p69-4 (gap 2, the 11-19 shape): a mac-sleep the record holds live lines inside (DarkWake kept the lead running) owns
// only [at, the first) and [the last, wake). x's Slot runs from 06T18:00 to 09T20:00; the sleep at 06T19:00 wakes
// 72 h later and is written at 09T19:05 with its entry. Inside it, the lead's heartbeats from 06T20:00 to 07T14:00.
const slept = (d0, d3, inside) => byTs(slot('x', T(d0, '18:00'), T(d3, '20:00')), inside.map((ts) => beat(ts)),
  sleep(T(d0, '19:00'), T(d3, '19:00'), T(d3, '19:05')))
const SL_INSIDE = [T('06', '20:00'), T('06', '22:00'), T('07', '08:00'), T('07', '14:00')]

test('SL1 (p69-4): a mac-sleep with live lines inside is priced only up to the first and from the last; with none, or one at its start or wake, whole; one before since adds nothing; reconcile-rollout.py\'s stop_spans agrees', (t) => {
  const h = setup(t)
  const cases = [
    ['sl-cut', slept('06', '09', SL_INSIDE), { 'stalls/mac-sleep': 54, ...NONE }, []],
    ['sl-whole', slept('06', '09', []), { 'stalls/mac-sleep': 72, ...NONE }, []],
    ['sl-edges', slept('06', '09', [T('06', '19:00'), T('09', '19:00')]), { 'stalls/mac-sleep': 72, ...NONE }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.deepEqual(b.intervals.filter((i) => i.rollout === 'sl-cut' && i.cause === 'mac-sleep').map((i) => [i.from, i.to]),
    [['2026-10-06T19:00:00.000Z', '2026-10-06T20:00:00.000Z'], ['2026-10-07T14:00:00.000Z', '2026-10-09T19:00:00.000Z']])
  // the stop model's two readers cut the same sleep the same way (reconcile-rollout.py's for `moving` and active=)
  const body = ['import importlib.util, json, sys', 'def load(name, script):', '    spec = importlib.util.spec_from_file_location(name, script)',
    '    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m',
    'led, rec = load("led", sys.argv[1]), load("rec", sys.argv[2])', 'out = {}',
    'for slug in sys.argv[4:]:', '    path = "%s/%s.jsonl" % (sys.argv[3], slug)', '    timed = led.SCORE.read_lines(path)[0]',
    '    raw = [json.loads(x) for x in open(path) if x.strip()]',
    '    a = [[s["cause"], s["start"], s["end"]] for s in led.stop_spans(timed, 0)]',
    '    b = [[s["cause"], rec._ms(s["start"]), rec._ms(s["end"])] for s in rec.stop_spans(raw)]',
    '    out[slug] = [a, b, sorted({s["index"] for s in rec.stop_spans(raw)})]', 'print(json.dumps(out))'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, LEDGER, RECONCILE, h.ev, 'sl-cut', 'sl-whole', 'sl-edges'], { encoding: 'utf8', cwd: h.home,
    env: { PATH: process.env.PATH, HOME: h.home, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV, THREAD_EVENTS_DIR: h.ev } })
  assert.equal(r.status, 0, r.stderr)
  const got = JSON.parse(r.stdout)
  for (const slug of ['sl-cut', 'sl-whole', 'sl-edges']) assert.deepEqual(got[slug][0], got[slug][1], slug)
  assert.deepEqual([got['sl-cut'][0].length, got['sl-cut'][2].length, got['sl-whole'][0].length], [2, 1, 1], 'two spans of one line')
  // CLAUDE.md's review rule 2: the same cut sleep wholly before since adds nothing
  const w = setup(t)
  plant(w, [['sl-before', slept('01', '04', [T('01', '20:00'), T('02', '14:00')])]])
  assert.deepEqual(ledgerCli(w, LSINCE, LUNTIL).row.hours, H0, 'a sleep before since adds nothing')
})

// The stop model's sign of the lead's life has one copy, reconcile-rollout.py's NOT_LIVE_KINDS; ledger.py's absent-lead
// reading keeps its own, and the two must hold the same kinds.
test('ledger.py\'s NOT_LIVE_KINDS is reconcile-rollout.py\'s, the stop model\'s one copy', (t) => {
  const h = setup(t)
  const body = ['import importlib.util, json, sys', 'def kinds(script):', '    spec = importlib.util.spec_from_file_location("m", script)',
    '    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)', '    return sorted(m.NOT_LIVE_KINDS)',
    'print(json.dumps([kinds(script) for script in sys.argv[1:]]))'].join('\n')
  // its own spawn (the py helper's pattern), both scripts in one python: reconcile-rollout.py is an engine script, so the
  // env names its temp THREAD_EVENTS_DIR here (tests/contracts/run-record-hermetic.test.mjs)
  const r = spawnSync('python3', ['-B', '-c', body, LEDGER, RECONCILE], { encoding: 'utf8', cwd: h.home,
    env: { PATH: process.env.PATH, HOME: h.home, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV, THREAD_EVENTS_DIR: h.ev } })
  assert.equal(r.status, 0, r.stderr)
  const [ledger, reconcile] = JSON.parse(r.stdout)
  assert.deepEqual(ledger, reconcile)
})

// CLAUDE.md's review rule 2: a silence's bounds come from the whole record, and only its part inside the window is priced.
test('A window (p57-1): a silence before since adds nothing; one across since or until is priced inside the window only; a live tail runs to until', (t) => {
  const h = setup(t)
  const day = (d, hm) => T(d, hm)
  const late = (to) => byTs(slot('x', day('11', '22:30'), day('11', '23:30')), holding(day('11', '23:30'), to))
  const cases = [
    ['w-before', byTs(slot('x', day('04', '00:00'), day('04', '01:00')), holding(day('04', '01:00'), day('04', '07:00')), slot('z', day('06', '00:00'), day('06', '01:00'))),
      { 'lane-bound/lane': 0, ...NONE }, []],
    ['w-since', byTs(slot('x', day('04', '21:00'), day('04', '22:00')), holding(day('04', '22:00'), day('05', '01:00'))),
      { 'stalls/lead-absent': 1, 'lane-bound/lane': 0 }, [1]],
    ['w-tail', byTs(slot('x', day('11', '20:00'), day('11', '21:00')), [[day('11', '21:00'), 'lane-taken', 'x', {}]]), { 'stalls/lead-absent': 3, 'lane-bound/lane': 0 }, [3]],
    ['w-tail-30', byTs(slot('x', day('11', '22:30'), day('11', '23:30')), [[day('11', '23:30'), 'lane-taken', 'x', {}]]), { 'lane-bound/lane': 0.5, ...NONE }, []],
    ['w-until-6h', late('2026-10-12T05:30:00Z'), { 'stalls/lead-absent': 0.5, 'lane-bound/lane': 0 }, [0.5]],
    ['w-until-35', late('2026-10-12T00:05:00Z'), { 'lane-bound/lane': 0.5, ...NONE }, []],
  ]
  plant(h, cases, ['w-tail', 'w-tail-30'])
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  const absent = (slug) => b.intervals.filter((i) => i.rollout === slug && i.cause === 'lead-absent').map((i) => [i.from, i.to])
  assert.deepEqual(absent('w-since'), [[LSINCE, '2026-10-05T01:00:00.000Z']], 'from since, never before it')
  assert.deepEqual(absent('w-tail'), [['2026-10-11T21:00:00.000Z', LUNTIL]], 'a live tail runs to until')
  assert.deepEqual(absent('w-until-6h'), [['2026-10-11T23:30:00.000Z', LUNTIL]], 'to until, never past it')
})

// ---- C1 (p57-4, gap 6): the lead's completion verify after the last merge is priced, never stalls/unexplained ------------

// x's Slot 00:00-01:00, the lane 01:00-01:30 and its merge, a heartbeat at 03:00 ending the record; with `outcome`, the
// completion suite waited 10 min for a verify slot (01:50-02:00) and ran 20 min (02:00-02:20); null, it never ended.
const completion = (d, outcome) => {
  const su = suite(1, 'completion')
  const end = outcome === 'green' ? { rc: 0 } : { step: 'verifier' }
  return byTs(slot('x', T(d, '00:00'), T(d, '01:00')), holding(T(d, '01:00'), T(d, '01:30')), [beat(T(d, '03:00'))],
    outcome === undefined ? [] : [[T(d, '02:00'), 'suite-started', null, { ...su, sha: SHA, dirty: false, waited: 600 }]],
    outcome ? [[T(d, '02:20'), 'suite-ended', null, { ...su, outcome, seconds: 1200, ...end }]] : [])
}

test('C1 (p57-4): a completion suite\'s slot wait is load/slot-wait and its run other/completion-verify, never stalls/unexplained; a heat run is load/heat; an unfinished one counts and prices 0; one before since adds nothing', (t) => {
  const h = setup(t)
  const cases = [
    ['c-control', completion('06'), { 'stalls/unexplained': 1.5, 'load/slot-wait': 0, 'other/completion-verify': 0, ...NONE }, []],
    ['c-green', completion('06', 'green'), { 'stalls/unexplained': 1, 'load/slot-wait': 0.167, 'other/completion-verify': 0.333, ...NONE }, []],
    ['c-heat', completion('07', 'heat'), { 'stalls/unexplained': 1, 'load/slot-wait': 0.167, 'load/heat': 0.333, 'other/completion-verify': 0, ...NONE }, []],
    ['c-open', completion('08', null), { 'stalls/unexplained': 1.333, 'load/slot-wait': 0.167, 'other/completion-verify': 0, ...NONE }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  // the run's hours are checked per rollout above (priced); the row adds the one unfinished suite's count
  assert.equal(b.row.events['suite-unfinished'], 1, JSON.stringify(b.row))
  // CLAUDE.md's review rule 2: the same suite wholly before since adds nothing to any sum or count
  const w = setup(t)
  plant(w, [['c-before', completion('04', 'green')], ['c-before-open', completion('03', null)]])
  const bw = ledgerCli(w, LSINCE, LUNTIL)
  assert.deepEqual([bw.row.hours, bw.row.other, bw.row.events], [H0, {}, {}], JSON.stringify(bw.row))
})

// ADR 0089: x's Slot, lane and merge as above, a heartbeat at 03:00, and the release step's `release` line at 02:20 for a
// run started at 01:50; null, no release.
const released = (d, result) => byTs(slot('x', T(d, '00:00'), T(d, '01:00')), holding(T(d, '01:00'), T(d, '01:30')), [beat(T(d, '03:00'))],
  result ? [[T(d, '02:20'), 'release', null, { result, startedAt: T(d, '01:50') }]] : [])

test('REL (ADR 0089): the release step\'s time is other/release, never stalls/unexplained, whatever its result; one before since adds nothing', (t) => {
  const h = setup(t)
  const cases = [
    ['rel-control', released('06', null), { 'stalls/unexplained': 1.5, 'other/release': 0, ...NONE }, []],
    ['rel-green', released('06', 'green'), { 'stalls/unexplained': 1, 'other/release': 0.5, ...NONE }, []],
    ['rel-busy', released('07', 'busy'), { 'stalls/unexplained': 1, 'other/release': 0.5, ...NONE }, []],
  ]
  plant(h, cases)
  priced(ledgerCli(h, LSINCE, LUNTIL), cases)
  const w = setup(t)
  plant(w, [['rel-before', released('04', 'green')]])
  const bw = ledgerCli(w, LSINCE, LUNTIL)
  assert.deepEqual([bw.row.hours, bw.row.other, bw.row.events], [H0, {}, {}], JSON.stringify(bw.row))
})

// ---- Q1-Q3 (p57-4, gap 4): the lead's own wait a lead-wait records is stalls/question ---------------------------------

const AUDIT = 'awaiting lint-debt fix on main'
const wait = (ts, reason) => [ts, 'lead-wait', null, reason === undefined ? {} : { reason }]
// x set aside (transient) at 01:00 under an awaiting-hand-back marker; its auto-retry re-takes the Slot at 03:00
const coolDown = (...more) => byTs([[D('00:00'), 'slot-taken', 'x', S('start')],
  [D('01:00'), 'set-aside', 'x', { stage: 'implement', reasonClass: 'transient', setAsideAt: 'run' }],
  [D('01:00'), 'slot-freed', 'x', { outcome: 'set-aside' }], [D('01:00'), 'idle-slots', null, idle('awaiting-hand-back')],
  [D('03:00'), 'auto-retry', 'x', { stage: 'implement', setAsideAt: 'run', retryClass: 'infra', used: 1, budget: 2 }],
  [D('03:00'), 'slot-taken', 'x', S('hand-back')], [D('04:00'), 'slot-freed', 'x', { outcome: 'ready' }]], ...more.map((e) => [e]))
// x's Slot 00:00-01:00, nothing running until y's Slot at 03:00, `more` in between
const idleTail = (...more) => byTs(slot('x', D('00:00'), D('01:00')), slot('y', D('03:00'), D('04:00')), ...more.map((e) => [e]))

test('Q1 (p57-4): an own wait is stalls/question, flagged, where its control is its mover\'s; it ends at its closing form, another reason, a hold, an answer or a stop; an engine reason changes nothing', (t) => {
  const h = setup(t)
  const cases = [
    ['q-audit', coolDown(wait(D('01:05'), AUDIT)), { 'stalls/question': 1.917, 'stalls/cool-down': 0.083 }, []],
    ['q-control', coolDown(), { 'stalls/question': 0, 'stalls/cool-down': 2 }, []],
    ['q-hold-pr', idleTail(wait(D('01:00'), AUDIT), wait(D('02:00'), 'held until o/r#5 merges'), [D('02:00'), 'idle-slots', null, idle('hold-pr')]),
      { 'stalls/question': 1, 'other/hold-pr': 1, 'stalls/unexplained': 0 }, []],
    ['q-closed', idleTail(wait(D('01:00'), AUDIT), wait(D('02:00')), [D('02:00'), 'idle-slots', null, idle('dependency')]),
      { 'stalls/question': 1, 'other/dependency': 1, 'stalls/unexplained': 0 }, []],
    ['q-answer', coolDown(wait(D('01:00'), AUDIT), [D('02:00'), 'answer-recorded', 'q', { answerKind: 'needs-you', form: 'hand-back' }],
      [D('02:00'), 'idle-slots', null, idle('awaiting-hand-back')]), { 'stalls/question': 1, 'stalls/cool-down': 1 }, []],
    ['q-hold', idleTail(wait(D('01:00'), AUDIT), [D('02:00'), 'hold-started', null, { hold: 'git-env' }], [D('02:30'), 'hold-ended', null, { hold: 'git-env' }]),
      { 'stalls/question': 1, 'stalls/hold-git-env': 0.5, 'stalls/unexplained': 0.5 }, []],
    ['q-stop', idleTail(wait(D('01:00'), AUDIT), [D('03:00'), 'stopped', null, { cause: 'dead-lead', inferred: true, calls: [], at: D('01:00') }],
      [D('03:00'), 'lead-entry', null, { by: 'stage', stop: 'dead-lead' }]), { 'stalls/question': 0, 'stalls/dead-lead': 2 }, []],
    ['q-trickle', idleTail(wait(D('01:00'), 'trickle: 4/4 tasks running on this Mac')), { 'stalls/question': 0, 'stalls/unexplained': 2 }, []],
    ['q-lane-held', idleTail(wait(D('01:00'), 'lane held: RACE undecided: [[x]]')), { 'stalls/question': 0, 'stalls/unexplained': 2 }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.ok(b.flags.includes(`[[q-audit]]: the lead's own wait at 2026-10-06T01:05:00.000Z (${AUDIT}): stalls/question`), b.flags.join('\n'))
  assert.ok(!b.flags.some((f) => /q-(trickle|lane-held|stop)\]\]: the lead's own wait/.test(f)), 'an engine reason, or a wait a stop owns, is never flagged')
})

test('Q2 (p57-4): a free-form wait under a held lane prices nothing and ends at the lane\'s release; before the last merge the completion tail keeps gap 6\'s price; after it, the suite still does and the rest is question', (t) => {
  const h = setup(t)
  // the reviewer's (a): the line under the lane, then the lane freed and merged, then a cool-down wait on y
  const lane = (...more) => byTs(slot('x', D('00:00'), D('01:00')), holding(D('01:00'), D('01:30')),
    [[D('01:30'), 'slot-taken', 'y', S('start')], [D('02:00'), 'set-aside', 'y', { stage: 'implement', reasonClass: 'transient', setAsideAt: 'run' }],
      [D('02:00'), 'slot-freed', 'y', { outcome: 'set-aside' }], [D('02:00'), 'idle-slots', null, idle('awaiting-hand-back')],
      [D('03:00'), 'auto-retry', 'y', { stage: 'implement', setAsideAt: 'run', retryClass: 'infra', used: 1, budget: 2 }],
      [D('03:00'), 'slot-taken', 'y', S('hand-back')], [D('04:00'), 'slot-freed', 'y', { outcome: 'ready' }]], ...more.map((e) => [e]))
  const cases = [
    ['q-lane', lane(wait(D('01:10'), 'merge-task in flight for PR #5')), {}, []],
    ['q-lane-control', lane(), {}, []],
    // the reviewer's (b): the same line before the last merge, then the completion suite (C1's c-green)
    ['q-merge', byTs(completion('06', 'green'), [wait(D('01:10'), 'merge-task in flight for PR #5')]),
      { 'stalls/question': 0, 'stalls/unexplained': 1, 'load/slot-wait': 0.167, 'other/completion-verify': 0.333 }, []],
    // an own wait from 01:50, the suite's slot wait's start: its wait and run keep their price, the rest of the tail is question
    ['q-after', byTs(completion('06', 'green'), [wait(D('01:50'), AUDIT)]),
      { 'stalls/question': 0.667, 'stalls/unexplained': 0.333, 'load/slot-wait': 0.167, 'other/completion-verify': 0.333 }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.deepEqual(per(b, 'q-lane').hours, per(b, 'q-lane-control').hours, 'every hour equals the control without the line')
  assert.ok(!b.flags.some((f) => f.includes('merge-task in flight')), 'no flag names the reason')
})

test('Q3 (p57-4): an own wait ended before since adds nothing; one that starts before since prices only its part inside', (t) => {
  const h = setup(t)
  const cases = [
    ['q-ended', byTs(slot('x', T('04', '20:00'), T('04', '21:00')), [wait(T('04', '21:00'), AUDIT)], slot('y', T('04', '22:00'), T('04', '23:00')),
      slot('z', T('05', '01:00'), T('05', '02:00'))), { 'stalls/question': 0, 'stalls/unexplained': 1 }, []],
    ['q-across', byTs(slot('x', T('04', '22:00'), T('04', '23:00')), [wait(T('04', '23:00'), AUDIT)], slot('y', T('05', '01:00'), T('05', '02:00'))),
      { 'stalls/question': 1, 'stalls/unexplained': 0 }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.deepEqual(b.intervals.filter((i) => i.rollout === 'q-across' && i.cause === 'question').map((i) => [i.from, i.to]), [[LSINCE, '2026-10-05T01:00:00.000Z']])
})

// Q4 (p69-4, gap 5): a lead-wait's class (its `class`, else run_record's lead_wait_class of its reason) prices it: a
// Stage quiet's wait is held-by-design/quiet with no question row, an engine-class reason (a line from before p69-4) none
const QUIET_WHY = 'holding launches until the 13:45 Lunch restart passes'
const classed = (ts, reason, cls) => [ts, 'lead-wait', null, { reason, class: cls }]

test('Q4 (p69-4): a quiet wait is held-by-design/quiet with no question row; an engine-class line from before p69-4 prices no own wait; a classed question keeps Q1\'s price; a quiet wait ended before since adds nothing', (t) => {
  const h = setup(t)
  const cases = [
    ['q4-quiet', idleTail(classed(D('01:00'), QUIET_WHY, 'quiet')), { 'held-by-design/quiet': 2, 'stalls/question': 0, 'stalls/unexplained': 0 }, []],
    ['q4-quiet-old', idleTail(wait(D('01:00'), QUIET_WHY)), { 'held-by-design/quiet': 2, 'stalls/question': 0 }, []],
    ['q4-engine-old', idleTail(wait(D('01:00'), 'hand-over: draining (a Lead hand-over)')), { 'stalls/question': 0, 'held-by-design/quiet': 0, 'stalls/unexplained': 2 }, []],
    ['q4-question', coolDown(classed(D('01:05'), AUDIT, 'question')), { 'stalls/question': 1.917, 'stalls/cool-down': 0.083 }, []],
    ['q4-ended', byTs(slot('x', T('04', '20:00'), T('04', '21:00')), [classed(T('04', '21:00'), QUIET_WHY, 'quiet')], slot('y', T('04', '22:00'), T('04', '23:00')),
      slot('z', T('05', '01:00'), T('05', '02:00'))), { 'held-by-design/quiet': 0, 'stalls/unexplained': 1 }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.deepEqual(b.questions.map((q) => q.rollout), ['q4-question'], JSON.stringify(b.questions))
  assert.ok(b.flags.includes(`[[q4-quiet]]: the lead's own wait at 2026-10-06T01:00:00.000Z (${QUIET_WHY}): held-by-design/quiet`), b.flags.join('\n'))
  assert.ok(!b.flags.some((f) => f.startsWith('[[q4-engine-old]]: the lead\'s own wait')), 'an engine-class reason opens no own wait')
})

// ---- p69-2 (ADR 0051's 2026-12-17 amendment): holds by design rank apart, and each question's wait is listed -----------

test('BD1 (p69-2): the Away cap and a --gated run\'s merge holds are held by design, never stalls and never the top; each merge hold is judged on its own, so one after an unheld merge stays stalls', (t) => {
  const h = setup(t)
  // nothing running 01:00-03:00 under a Mac-wide hold marker, the lead live (a heartbeat every 30 minutes)
  const under = (reason) => byTs(slot('x', D('00:00'), D('01:00')), [[D('01:00'), 'idle-slots', null, idle(reason)]],
    ['01:30', '02:00', '02:30'].map((hm) => beat(D(hm))), slot('y', D('03:00'), D('04:00')))
  const merge = (task, from, to, held) => [[from, 'lane-taken', task, {}], ...(held ? [[from, 'hold-started', task, { hold: 'merge' }],
    [to, 'hold-ended', task, { hold: 'merge' }]] : []), [to, 'lane-freed', task, { release: 'merge', path: 'lead', triggers: [], conflict: false }],
  [to, 'merged', task, { pr: 1 }]]
  const cases = [
    ['bd-away-cap', under('hold-away-cap'), { 'held-by-design/hold-away-cap': 2, 'stalls/hold-away-cap': 0, ...NONE }, []],
    // every merge held first: a --gated run
    ['bd-gated', byTs(slot('x', D('00:00'), D('01:00')), merge('x', D('01:00'), D('03:00'), true)),
      { 'held-by-design/hold-merge': 2, 'stalls/hold-merge': 0 }, []],
    // --gated, then continuous partway: the two holds before its first unheld merge stay by design
    ['bd-switched', byTs(slot('x', D('00:00'), D('01:00')), merge('x', D('01:00'), D('02:00'), true), merge('y', D('02:00'), D('03:00'), true),
      merge('z', D('03:00'), D('03:30'), false)), { 'held-by-design/hold-merge': 2, 'stalls/hold-merge': 0 }, []],
    // a merge landed with no hold before it: the run is not --gated there, so its exit-7 hold is a wait on him
    ['bd-exit7', byTs(slot('x', D('00:00'), D('01:00')), merge('x', D('01:00'), D('01:30'), false), merge('y', D('01:30'), D('03:30'), true)),
      { 'held-by-design/hold-merge': 0, 'stalls/hold-merge': 2 }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.deepEqual([b.row.hours.stalls, b.row.hours['held-by-design']], [2, 6], JSON.stringify(b.row.byCause))
  assert.equal(b.row.top, 'stalls', 'held by design outweighs stalls and still never tops the ledger')
  assert.equal(b.ranking.at(-1), 'held-by-design')
  assert.deepEqual(b.watch.class, 'stalls')
})

test('QL1 (p69-2): the ledger lists each question with its hours inside the window; one asked before since lists only its part after since, one wholly before since has no row, and an answer after until or a stop reads answered null', (t) => {
  const h = setup(t)
  const answered = (task, at) => [[at, 'lead-entry', null, { by: 'lachy', stop: 'halt' }], [at, 'answer-recorded', task, { answerKind: 'needs-you', form: 'hand-back' }],
    [at, 'handed-back', task, { via: 'answer', arm: 'run' }], [at, 'slot-taken', task, S('hand-back')]]
  const asked = (task, at) => [[at, 'set-aside', task, { stage: 'implement', reasonClass: 'needs-human', setAsideAt: 'run' }],
    [at, 'slot-freed', task, { outcome: 'set-aside' }], [at, 'stopped', null, { cause: 'halt', inferred: false, calls: [], reason: 'nothing can start: 1 set aside' }]]
  plant(h, [['ql-week', byTs(
    // q0: asked and answered the day before since (2 h): no row
    [[T('04', '09:00'), 'slot-taken', 'q0', S('start')]], asked('q0', T('04', '10:00')), answered('q0', T('04', '12:00')),
    [[T('04', '13:00'), 'slot-freed', 'q0', { outcome: 'ready' }]],
    // q1: stood 3 h, 1 h of it before since: 2 h
    [[T('04', '22:00'), 'slot-taken', 'q1', S('start')]], asked('q1', T('04', '23:00')), answered('q1', T('05', '02:00')),
    [[T('05', '03:00'), 'slot-freed', 'q1', { outcome: 'ready' }]],
    // the lead's own wait, 1 h, ended by the next Slot
    [wait(T('05', '03:00'), 'which picture reads truer?')], slot('q2', T('05', '04:00'), T('05', '05:00')))],
  // answered is read only up to the reading's end, and a stop is no answer: an own wait a sleep cut short at 21:00, and
  // one standing at until whose ending Slot comes after it, each answered null
  ['ql-late', byTs(slot('x', T('11', '19:00'), T('11', '20:00')), [wait(T('11', '20:00'), 'which cut reads truer?')],
    sleep(T('11', '21:00'), T('11', '22:00'), T('11', '22:00')), slot('y', T('11', '22:00'), T('11', '23:00')),
    [wait(T('11', '23:00'), 'which ending holds?')], slot('z', T('12', '01:00'), T('12', '02:00')))]])
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.equal(b.row.byCause.stalls.question, 5, JSON.stringify(b.row.byCause))
  assert.deepEqual(b.questions, [
    { rollout: 'ql-week', task: 'q1', asked: '2026-10-04T23:00:00.000Z', answered: '2026-10-05T02:00:00.000Z', from: LSINCE, to: '2026-10-05T02:00:00.000Z', hours: 2 },
    { rollout: 'ql-late', task: null, asked: '2026-10-11T20:00:00.000Z', answered: null, from: '2026-10-11T20:00:00.000Z', to: '2026-10-11T21:00:00.000Z',
      hours: 1, reason: 'which cut reads truer?' },
    { rollout: 'ql-late', task: null, asked: '2026-10-11T23:00:00.000Z', answered: null, from: '2026-10-11T23:00:00.000Z', to: LUNTIL, hours: 1,
      reason: 'which ending holds?' },
    { rollout: 'ql-week', task: null, asked: '2026-10-05T03:00:00.000Z', answered: '2026-10-05T04:00:00.000Z', from: '2026-10-05T03:00:00.000Z',
      to: '2026-10-05T04:00:00.000Z', hours: 1, reason: 'which picture reads truer?' },
  ])
})

// WAIT_REASONS (run_record.py's one copy) against the prose that names the engine's waiting reasons, both directions:
// forward, each prefix is a reason execute's SKILL prints; reverse, every reason form § 6's `waiting` bullet names, the
// clauses of the sentence after it and step 1.6's `lane held:` forms are among them.
const WAIT_SENTENCE = [
  ['`reason` appears only on `halted`, on a hold and on a retry cool-down (§4.5 step 1.5)', ['gated:', 'review required:', 'cool-down']],
  ['a room stop (§ Room stop)', ['room stop']],
  ["a PR hold's wait (§4.5 step 1.5)", ['held until']],
  ["an approved queue's wait or supersede (§4.5 step 1.5, the **Approved queue** route)", ['approved queue waits:']],
  ['a Trickle or Away-cap wait (§4.5 step 1.6)', ['trickle:', 'away cap:']],
  ['a Heat hold (§4.5 step 1.6)', ['heat:']],
  ['a quota hold (§4.5 step 1.6)', ['quota:']],
  ['a surface wait (§4.5 *Surface re-check*)', ['surface wait:']],
  ['a last-starts wait (§4.5 step 1.6)', ['last start:']],
  ['a catch-up wait (§4.5 step 1.6)', ['catch-up wait:']],
  ["the completion verify's wait (§4.5 step 5)", ['completion verify']],
  ["the release step's wait (§4.5 step 5)", ['release in flight', 'release: stopped']],
]
// The reason forms the reverse pins read: § 6's `waiting` bullet's backticked spans from its hold sentence (the three no
// reason left out, a leading reason=" stripped) and step 1.6's `lane held:` forms.
function waitForms(md) {
  const s6 = section(md, /^### 6\. /) ?? ''
  const bullet = (s6.split('\n').find((l) => l.startsWith('- `waiting` — ')) ?? '')
  const tail = bullet.slice(bullet.indexOf("A hold's `waiting` carries its `reason=`"))
  const spans = [...tail.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((x) => !['waiting', 'reason=', 'hand-over'].includes(x))
    .map((x) => x.replace(/^reason="/, '').replace(/"$/, ''))
  return { s6, tail, spans, held: [...md.matchAll(/reason="(lane held:[^"]*)"/g)].map((m) => m[1]) }
}
function waitPins(md, reasons, engine) {
  const bad = []
  const { s6, tail, spans, held } = waitForms(md)
  for (const p of reasons) if (!md.includes(`reason="${p}`) && !tail.includes(`\`${p}`)) bad.push(`forward: ${p}`)
  for (const x of spans) if (!engine(x)) bad.push(`bullet: ${x}`)
  const sentence = (s6.split('\n').find((l) => l.startsWith('`reason` appears only on ')) ?? '').split('. ')[0].replace(/\.$/, '')
  const clauses = sentence.split(/, and on /)
  if (JSON.stringify(clauses) !== JSON.stringify(WAIT_SENTENCE.map(([c]) => c))) bad.push(`sentence: ${JSON.stringify(clauses)}`)
  for (const [, ps] of WAIT_SENTENCE) for (const p of ps) if (p !== 'cool-down' && !reasons.includes(p)) bad.push(`table: ${p}`)
  if (!held.length) bad.push('lane held: no form')
  for (const x of held) if (!engine(x)) bad.push(`lane held: ${x}`)
  return bad
}

test('WAIT_REASONS: each prefix is a reason execute\'s SKILL prints, and every waiting reason form its § 6 and step 1.6 name is the engine\'s; a renamed or a new reason fails the pin', (t) => {
  const h = setup(t)
  const md = fs.readFileSync(EXECUTE_SKILL, 'utf8')
  const { spans, held } = waitForms(md)
  const { reasons, checked } = py(h, RUN_RECORD, '{"reasons": list(m.WAIT_REASONS), "checked": {x: m.engine_wait(x) for x in a}}',
    [...spans, ...held, 'new wait: …'])
  const engine = (x) => checked[x] === true
  assert.deepEqual(waitPins(md, reasons, engine), [])
  // the controls: a renamed reason fails forward; a new backticked reason in the bullet, or a new clause, fails reverse
  assert.deepEqual(waitPins(md.replaceAll('`approved queue waits: …`', '`approved queue wait: …`').replaceAll('reason="approved queue waits:', 'reason="approved queue wait:'),
    reasons, (x) => x !== 'approved queue wait: …' && engine(x)).filter((b) => b.startsWith('forward')), ['forward: approved queue waits:'])
  assert.ok(waitPins(md.replace("an Away-cap wait's (`away cap: …`)", "an Away-cap wait's (`away cap: …`), a new wait's (`new wait: …`)"), reasons, engine)
    .includes('bullet: new wait: …'), 'a new reason form in the bullet')
  assert.ok(waitPins(md.replace("and on the release step's wait (§4.5 step 5).", "and on the release step's wait (§4.5 step 5), and on a new wait (§4.5 step 9)."), reasons, engine)
    .some((b) => b.startsWith('sentence: ')), 'a new clause in the sentence')
  assert.ok(waitPins(md.replace(", and on the release step's wait (§4.5 step 5).", '.'), reasons, engine)
    .some((b) => b.startsWith('sentence: ')), 'the release clause dropped')
})

test('L1 controls: a sign-off pause re-moded hard moves its 2 h to other; a quota cool-down re-classed infra moves to stalls', (t) => {
  const h = setup(t)
  fixture(h, { 'l-caps': FIXTURE['l-caps'].map((e) => (e[1] === 'paused' ? [e[0], 'paused', null, { mode: 'hard' }] : e)) })
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([b.row.hours.stalls, b.row.byCause.stalls.gate, b.row.other.pause], [26.25, 2, 2.5])
  const h2 = setup(t)
  fixture(h2, { 'l-remainder': FIXTURE['l-remainder'].map((e) => (e[2] === 'f5' && e[1] === 'set-aside' ? [e[0], e[1], e[2], { ...e[3], reasonClass: 'transient' }]
    : e[2] === 'f5' && e[1] === 'auto-retry' ? [e[0], e[1], e[2], { stage: 'implement', setAsideAt: 'run', retryClass: 'infra', used: 1, budget: 2 }] : e)) })
  const c = ledgerCli(h2, LSINCE, LUNTIL)
  assert.deepEqual([c.row.hours['quota-bound'], c.row.byCause['quota-bound'], c.row.byCause.stalls['cool-down'], c.row.hours.stalls],
    [0.5, { 'usage-limit': 0.5 }, 0.75, 28.75])
})

test('L1 (p54-14): the soft pause re-moded catch-up moves its 0.5 h to other.catch-up, every class unchanged; one before since adds nothing', (t) => {
  const h = setup(t)
  fixture(h, { 'l-holds': FIXTURE['l-holds'].map((e) => (e[1] === 'paused' ? [e[0], 'paused', null, { mode: 'catch-up' }] : e)) })
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual(b.row.other, { 'catch-up': 0.5, revise: 0.5 }, 'an Engine catch-up is the engine\'s own pause, never his')
  assert.deepEqual(b.row.rollouts['lane-bound'], [['l-lane', 2], ['l-holds', 1.5]], 'still subtracted from the lane, as his pause is')
  assert.deepEqual(b.row.hours, { stalls: 28.25, 'quota-bound': 1, load: 3.417, 'lane-bound': 3.5, rework: 1.5, 'plan-rejected': 1, 'held-by-design': 2 })
  const h2 = setup(t)
  emitAll(h2, 'l-early', [[T('04', '00:00'), 'paused', null, { mode: 'catch-up' }], [T('04', '02:00'), 'resumed', null, {}]])
  done(h2, 'l-early')
  assert.equal(ledgerCli(h2, LSINCE, LUNTIL).row.other['catch-up'] ?? 0, 0, 'a catch-up pause before since adds nothing')
})

test('L1 (p55-5): the soft pause re-moded hand-over moves its 0.5 h to other.hand-over, every class unchanged; a hand-over-drain marker is other; one before since adds nothing', (t) => {
  const h = setup(t)
  fixture(h, {
    'l-holds': FIXTURE['l-holds'].map((e) => (e[1] === 'paused' ? [e[0], 'paused', null, { mode: 'hand-over' }] : e)),
    'l-caps': FIXTURE['l-caps'].map((e) => (e[1] === 'idle-slots' && e[3].reason === 'hold-trickle' ? [e[0], e[1], e[2], idle('hand-over-drain')] : e)),
  })
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([b.row.other['hand-over'], b.row.other['hand-over-drain'], b.row.other.pause ?? 0], [0.5, 1, 0],
    'a Lead hand-over and its drain are the engine\'s own, never his pause and never a stall')
  assert.deepEqual(b.row.rollouts['lane-bound'], [['l-lane', 2], ['l-holds', 1.5]], 'still subtracted from the lane, as his pause is')
  assert.deepEqual(b.row.hours, { stalls: 28.25, 'quota-bound': 1, load: 3.417, 'lane-bound': 3.5, rework: 1.5, 'plan-rejected': 1, 'held-by-design': 1 },
    'every class unchanged but the hour the drain marker took out of held-by-design')
  const h2 = setup(t)
  emitAll(h2, 'l-early', [[T('04', '00:00'), 'paused', null, { mode: 'hand-over' }], [T('04', '02:00'), 'resumed', null, {}]])
  done(h2, 'l-early')
  assert.equal(ledgerCli(h2, LSINCE, LUNTIL).row.other['hand-over'] ?? 0, 0, 'a hand-over pause before since adds nothing')
})

// p69-4 (gap 6, the 12-05 shape): a Lead hand-over's pause with no fresh lead past its 45-minute grace is a leaderless
// wait. x's Slot ends as the pause opens; `handed` is the handed line {at, listed?, session} (null: none), `entries`
// the lead-entries inside the pause [ts, session], and y's Slot runs the hour after its `resumed`.
const Z = (d, hms) => `2026-10-${d}T${hms}Z`
const plus1h = (ts) => new Date(Date.parse(ts) + 3600000).toISOString()
const handOver = (pause, handed, entries, resumed) => byTs(slot('x', new Date(Date.parse(pause) - 3600000).toISOString(), pause),
  [[pause, 'paused', null, { mode: 'hand-over' }]],
  handed ? [[handed.at, 'hand-over', null, { outcome: 'handed', ...(handed.listed === undefined ? {} : { listed: handed.listed }), session: handed.session ?? 'H' }]] : [],
  entries.map(([ts, session]) => [ts, 'lead-entry', null, { by: 'stage', session }]), [[resumed, 'resumed', null, {}]], slot('y', resumed, plus1h(resumed)))

test('HO1-HO8 (p69-4): a handed-over pause past its grace with no fresh lead is stalls/lead-absent, a lead for the audit; a fresh lead inside the grace, no handed line or the handing session leaves it other/hand-over; held to the window', (t) => {
  const h = setup(t)
  const HO = (hms) => Z('06', hms)
  const cases = [
    ['ho1-listed', handOver(HO('21:00:00'), { at: HO('21:00:10'), listed: true }, [[Z('07', '22:00:00'), 'F']], Z('07', '22:30:00')),
      { 'stalls/lead-absent': 24.25, 'other/hand-over': 1.25 }, [24.25]],
    ['ho2-36h', handOver(HO('08:00:00'), { at: HO('08:00:10') }, [[Z('07', '20:00:00'), 'F']], Z('07', '20:30:00')),
      { 'stalls/lead-absent': 35.25, 'other/hand-over': 1.25 }, [35.25]],
    ['ho3-in-grace', handOver(HO('21:00:00'), { at: HO('21:00:10') }, [[HO('21:20:00'), 'F']], HO('23:20:00')),
      { 'stalls/lead-absent': 0, 'other/hand-over': 2.333 }, []],
    ['ho4-handing', handOver(HO('21:00:00'), { at: HO('21:00:10') }, [[HO('22:00:00'), 'H'], [Z('07', '02:00:00'), 'F']], Z('07', '02:30:00')),
      { 'stalls/lead-absent': 4.25, 'other/hand-over': 1.25 }, [4.25]],
    ['ho5-manual', handOver(HO('21:00:00'), { at: HO('21:30:00'), listed: false }, [[Z('07', '01:30:00'), 'F']], Z('07', '02:00:00')),
      { 'stalls/lead-absent': 4, 'other/hand-over': 1 }, [4]],
    ['ho6-unhanded', handOver(HO('21:00:00'), null, [[Z('07', '01:00:00'), 'F']], Z('07', '01:00:00')),
      { 'stalls/lead-absent': 0, 'other/hand-over': 4 }, []],
    ['ho7-across', handOver(Z('04', '20:00:00'), { at: Z('04', '20:00:10') }, [[Z('05', '04:00:00'), 'F']], Z('05', '04:30:00')),
      { 'stalls/lead-absent': 4, 'other/hand-over': 0.5 }, [4]],
    ['ho8-7min', handOver(HO('21:00:00'), { at: HO('21:00:10') }, [[HO('21:07:00'), 'F']], HO('21:30:00')),
      { 'stalls/lead-absent': 0, 'other/hand-over': 0.5 }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.deepEqual(b.intervals.filter((i) => i.rollout === 'ho1-listed' && i.cause === 'lead-absent').map((i) => [i.from, i.to]),
    [['2026-10-06T21:45:00.000Z', '2026-10-07T22:00:00.000Z']], 'from the grace\'s end to the fresh lead\'s first entry')
  assert.deepEqual(b.intervals.filter((i) => i.rollout === 'ho7-across' && i.cause === 'lead-absent').map((i) => [i.from, i.to]),
    [[LSINCE, '2026-10-05T04:00:00.000Z']], 'from since, never before it')
  assert.ok(!b.leads.some((l) => /^ho/.test(l.rollout) && l.kind === 'pause'), 'a hand-over is never his pause')
  // CLAUDE.md's review rule 2: one wholly before since adds nothing
  const w = setup(t)
  plant(w, [['ho-before', handOver(Z('02', '21:00:00'), { at: Z('02', '21:00:10') }, [[Z('03', '22:00:00'), 'F']], Z('03', '22:30:00'))]])
  const bw = ledgerCli(w, LSINCE, LUNTIL)
  assert.deepEqual([bw.row.hours, bw.row.other], [H0, {}], JSON.stringify(bw.row))
  // the grace is the lead's own unopened bound (reconcile-rollout.py's HAND_OVER_UNOPENED_MINUTES), one number
  assert.equal(py(h, RUN_RECORD, 'm.HAND_OVER_GRACE_MINUTES'), py(h, RECONCILE, 'm.HAND_OVER_UNOPENED_MINUTES'))
})

test('L1 (p69-4): the soft pause re-moded quiet moves its 0.5 h to held-by-design/quiet, never stalls, his pause or a pause lead; a quiet-drain marker is held-by-design/quiet', (t) => {
  const h = setup(t)
  fixture(h, {
    'l-holds': FIXTURE['l-holds'].map((e) => (e[1] === 'paused' ? [e[0], 'paused', null, { mode: 'quiet' }] : e)),
    'l-caps': FIXTURE['l-caps'].map((e) => (e[1] === 'idle-slots' && e[3].reason === 'hold-trickle' ? [e[0], e[1], e[2], idle('quiet-drain')] : e)),
  })
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([b.row.byCause['held-by-design'].quiet, b.row.byCause.stalls.quiet ?? 0, b.row.other.pause ?? 0], [1.5, 0, 0],
    'a Stage quiet and its drain are held by design, never stalls and never his pause')
  assert.deepEqual(b.row.rollouts['lane-bound'], [['l-lane', 2], ['l-holds', 1.5]], 'still out of the lane, as his pause is')
  assert.deepEqual(b.row.hours, { stalls: 28.25, 'quota-bound': 1, load: 3.417, 'lane-bound': 3.5, rework: 1.5, 'plan-rejected': 1, 'held-by-design': 2.5 },
    'held-by-design gains the pause, and the drain marker\'s hour stays in it; stalls is unchanged')
  assert.ok(!b.leads.some((l) => l.rollout === 'l-holds' && l.kind === 'pause'), 'no pause lead')
})

// p69-4 (gap 1, the 11-13 shape): a Stage quiet's pause (`paused mode=quiet` 00:30:49) with x's Slot before it and y's
// after its `resumed`; `inside` the lines between. Its pause is the Stage's: held-by-design/quiet, priced after the stops.
const quietPause = (day, inside, resumed = Z(day, '10:35:20')) => byTs(slot('x', Z(day, '00:00:00'), Z(day, '00:30:49')),
  [[Z(day, '00:29:57'), 'lead-entry', null, { by: 'stage', session: 'S' }], [Z(day, '00:30:49'), 'paused', null, { mode: 'quiet' }]],
  inside, [[resumed, 'resumed', null, {}]], slot('y', resumed, plus1h(resumed)))

test('LQ (p69-4): a Stage quiet\'s pause is held-by-design/quiet, a Login refused inside it keeps its cause; his takeover is his pause from its line; held to the window', (t) => {
  const h = setup(t)
  const OAUTH = 'Failed to authenticate: OAuth session expired and could not be refreshed'
  const cases = [
    // L-Q (E16m's record): the stop from the first refusal to the entry; the quiet either side of it
    ['lq-oauth', quietPause('06', [[Z('06', '10:34:52'), 'stopped', null, { cause: 'login-refused', inferred: true, calls: [], at: Z('06', '03:15:18'), reason: OAUTH }],
      [Z('06', '10:34:52'), 'lead-entry', null, { by: 'stage', session: 'S', stop: 'login-refused' }]]),
    { 'held-by-design/quiet': 2.749, 'stalls/login-refused': 7.326, 'other/pause': 0 }, []],
    // L-H: record-pause's takeover at 02:00, `resumed` then his `paused mode=hard` at one ts
    ['lq-takeover', quietPause('06', [[Z('06', '02:00:00'), 'resumed', null, {}], [Z('06', '02:00:00'), 'paused', null, { mode: 'hard' }]]),
      { 'held-by-design/quiet': 1.486, 'other/pause': 8.589 }, []],
    // L-R, the stated residual: the quiet's line open until clear-pause's `resumed` is held-by-design/quiet whole
    ['lq-residual', quietPause('06', []), { 'held-by-design/quiet': 10.075, 'other/pause': 0 }, []],
    // L-D: a dangling flag leaves no line, so his hard pause after it is his alone
    ['lq-his', byTs(slot('x', Z('07', '00:00:00'), Z('07', '00:30:00')), [[Z('07', '00:30:00'), 'paused', null, { mode: 'hard' }],
      [Z('07', '02:30:00'), 'resumed', null, {}]], slot('y', Z('07', '02:30:00'), Z('07', '03:30:00'))), { 'held-by-design/quiet': 0, 'other/pause': 2 }, []],
    // L-S: one straddling since prices only its part after since; one wholly before it adds nothing
    ['lq-across', byTs(slot('x', Z('04', '21:00:00'), Z('04', '22:00:00')), [[Z('04', '22:00:00'), 'paused', null, { mode: 'quiet' }],
      [Z('05', '02:00:00'), 'resumed', null, {}]], slot('y', Z('05', '02:00:00'), Z('05', '03:00:00'))), { 'held-by-design/quiet': 2 }, []],
    ['lq-before', byTs(slot('x', Z('04', '20:00:00'), Z('04', '21:00:00')), [[Z('04', '21:00:00'), 'paused', null, { mode: 'quiet' }],
      [Z('04', '23:00:00'), 'resumed', null, {}]], slot('y', Z('05', '01:00:00'), Z('05', '02:00:00'))), { 'held-by-design/quiet': 0, 'stalls/unexplained': 1 }, []],
  ]
  plant(h, cases)
  const b = ledgerCli(h, LSINCE, LUNTIL)
  priced(b, cases)
  assert.deepEqual(b.leads.filter((l) => /^lq-/.test(l.rollout) && l.kind === 'pause').map((l) => l.rollout).sort(), ['lq-his', 'lq-takeover'],
    'only his own pause is a pause lead')
  assert.deepEqual(b.intervals.filter((i) => i.rollout === 'lq-across' && i.cause === 'quiet').map((i) => [i.from, i.to]),
    [[LSINCE, '2026-10-05T02:00:00.000Z']], 'from since, never before it')
})

test('L1 (p57-4): the soft pause re-moded hard with awaits moves its 0.5 h from other.pause to other.dependency, every class unchanged and no pause lead; one before since adds nothing', (t) => {
  const h = setup(t)
  fixture(h, { 'l-holds': FIXTURE['l-holds'].map((e) => (e[1] === 'paused' ? [e[0], 'paused', null, { mode: 'hard', awaits: ['other-fix'] }] : e)) })
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([b.row.other.dependency, b.row.other.pause ?? 0], [0.5, 0], 'a pause held until another task lands is a dependency wait, never his own pause')
  assert.deepEqual(b.row.rollouts['lane-bound'], [['l-lane', 2], ['l-holds', 1.5]], 'still subtracted from the lane, as his pause is')
  assert.deepEqual(b.row.hours, { stalls: 28.25, 'quota-bound': 1, load: 3.417, 'lane-bound': 3.5, rework: 1.5, 'plan-rejected': 1, 'held-by-design': 2 })
  assert.ok(!b.leads.some((l) => l.rollout === 'l-holds' && l.kind === 'pause'), 'no pause lead for the audit')
  const h2 = setup(t)
  emitAll(h2, 'l-early', [[T('04', '00:00'), 'paused', null, { mode: 'hard', awaits: ['other-fix'] }], [T('04', '02:00'), 'resumed', null, {}]])
  done(h2, 'l-early')
  assert.equal(ledgerCli(h2, LSINCE, LUNTIL).row.other.dependency ?? 0, 0, 'an awaiting pause before since adds nothing')
})

test('L1 controls (p36-7): the hold-heat stretch re-marked hold-quota (the quota hold) moves its 1 h from load to quota-bound', (t) => {
  const h = setup(t)
  fixture(h, { 'l-caps': FIXTURE['l-caps'].map((e) => (e[1] === 'idle-slots' && e[3].reason === 'hold-heat' ? [e[0], e[1], e[2], idle('hold-quota')] : e)) })
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.equal(b.row.byCause['quota-bound']['hold-quota'], 1, 'the quota hold is quota-bound')
  assert.equal(b.row.byCause.load['hold-heat'] ?? 0, 0, 'and no longer load')
})

test('L1: a stop open across a window with no line in it is counted on a live rollout, to until; archived, it ends at its last line', (t) => {
  const h = setup(t)
  emitAll(h, 'l-open', [
    [T('04', '00:00'), 'slot-taken', 'h1', S('start')],
    [T('04', '01:00'), 'slot-freed', 'h1', { outcome: 'ready' }],
    [T('04', '02:00'), 'stopped', null, { cause: 'watchdog', inferred: false, calls: [] }],
  ])
  rolloutNote(h, 'l-open')
  const live = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([live.row.hours.stalls, live.row.byCause.stalls, live.row.top], [168, { watchdog: 168 }, 'stalls'])
  assert.ok(live.flags.some((f) => /\[\[l-open\]\]: a watchdog stop at 2026-10-04T02:00:00\.000Z is still open at the record's end: it runs to until/.test(f)), live.flags.join('\n'))
  fs.rmSync(path.join(h.tasks, 'l-open.md'))
  done(h, 'l-open')
  const closed = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([closed.row.hours, closed.row.top], [H0, null], 'archived: the stop ends at the last line, before the window')
})

// p46-2: fold-journals writes role-call lines after the fact, as it writes call-journal lines: never a record's tail.
test('L1: a role-call line is never the tail: an archived rollout\'s open stop still ends at its last real line', (t) => {
  const h = setup(t)
  const role = { runId: 'wf_h1', startTime: Date.parse(T('04', '00:00')), call: 'task', role: 'builder', model: 'opus', effort: 'high', dispatches: 1, outcome: 'review' }
  emitAll(h, 'l-role', [
    [T('04', '00:00'), 'slot-taken', 'h1', S('start')],
    [T('04', '01:00'), 'slot-freed', 'h1', { outcome: 'ready' }],
    [T('04', '02:00'), 'stopped', null, { cause: 'watchdog', inferred: false, calls: [] }],
    [T('06', '03:00'), 'role-call', 'h1', role],
  ])
  done(h, 'l-role')
  const closed = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([closed.row.hours, closed.row.top], [H0, null], 'the stop ends at the stopped line, never at the fold')
})

for (const reasonClass of ['no-runner', 'unreported-context']) {
  test(`L1: a wait still open on a ${reasonClass} set-aside reads stalls/cool-down, never a hand-back`, (t) => {
    const h = setup(t)
    emitAll(h, 'l-github', [
      [T('11', '20:00'), 'slot-taken', 'n1', S('start')],
      [T('11', '21:00'), 'set-aside', 'n1', { stage: 'integrate', reasonClass, setAsideAt: 'integration' }],
      [T('11', '21:00'), 'slot-freed', 'n1', { outcome: 'set-aside' }],
      [T('11', '21:00'), 'idle-slots', null, idle('awaiting-hand-back')],
    ])
    rolloutNote(h, 'l-github')
    const b = ledgerCli(h, LSINCE, LUNTIL)
    assert.deepEqual(b.row.byCause.stalls, { 'cool-down': 3 }, b.flags.join('\n'))
  })
}

// p46-3 (ADR 0079 d7): an allowance block writes no quota-stall and retries as quota, so its wait is quota-bound whether it
// still waits (its reasonClass) or an auto-retry with retryClass quota moved it.
test('L1: an allowance set-aside\'s wait is quota-bound/cool-down, still waiting or moved by its quota auto-retry', (t) => {
  for (const [name, moved, want] of [['still waiting', [], 3], ['moved by its quota auto-retry', [
    [T('11', '22:30'), 'auto-retry', 'w1', { stage: 'implement', setAsideAt: 'run', retryClass: 'quota', used: 0, budget: 2, quotaRetries: 1 }],
    [T('11', '22:30'), 'slot-taken', 'w1', S('hand-back')],
  ], 1.5]]) {
    const h = setup(t)
    emitAll(h, 'l-allow', [
      [T('11', '20:00'), 'slot-taken', 'w1', S('start')],
      [T('11', '21:00'), 'set-aside', 'w1', { stage: 'implement', reasonClass: 'allowance', setAsideAt: 'run' }],
      [T('11', '21:00'), 'slot-freed', 'w1', { outcome: 'set-aside' }],
      [T('11', '21:00'), 'idle-slots', null, idle('awaiting-hand-back')],
      ...moved,
    ])
    rolloutNote(h, 'l-allow')
    const b = ledgerCli(h, LSINCE, LUNTIL)
    assert.deepEqual(b.row.byCause['quota-bound'], { 'cool-down': want }, `${name}: ${b.flags.join('\n')}`)
    const stalls = b.row.byCause.stalls || {}
    assert.ok(!('cool-down' in stalls) && !('hand-back' in stalls), `${name}: never stalls: ${JSON.stringify(b.row.byCause)}`)
  }
})

test('L1 controls: a live serial chain and a superseding rollout not yet run price 0 h, flagged; re-shaped parallel, the chain prices from its first engine line; the carried rollout from its first Slot', (t) => {
  const h = setup(t)
  emitAll(h, 'l-serial', FIXTURE['l-serial'])
  rolloutNote(h, 'l-serial', { shape: 'serial' })
  // a supersede's carry, written at schedule time: the new rollout's note open, its record a carried line alone
  emitAll(h, 'l-super', [[T('08', '00:00'), 'carried', 'u1', { from: 'l-old' }]])
  rolloutNote(h, 'l-super', { status: 'open' })
  const b = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual([b.row.hours, b.row.top, b.intervals], [H0, null, []], JSON.stringify(b.row.byCause))
  assert.ok(b.flags.includes(SERIAL_LEFT_OUT), b.flags.join('\n'))
  assert.ok(b.flags.includes('[[l-super]]: no engine line yet (acts or carried lines alone): nothing priced'), b.flags.join('\n'))
  // archived, the chain is still left out (a closed chain's record is no parallel rollout's either)
  fs.rmSync(path.join(h.tasks, 'l-serial.md'))
  rolloutNote(h, 'l-serial', { status: 'done', archived: true, shape: 'serial' })
  assert.deepEqual(ledgerCli(h, LSINCE, LUNTIL).row.hours, H0)
  // the controls: the same record under a parallel note is priced from its first engine line (the suite at 07 02:00, not
  // the gate-signed at 00:00) to until, nothing running: 118 h of stalls; the carried rollout, once it takes a Slot
  // (11 00:00 .. 01:00), from that Slot to until: 23 h, never from its carry on the 8th
  fs.rmSync(path.join(h.tasks, 'Archive', 'Rollouts', 'l-serial.md'))
  rolloutNote(h, 'l-serial')
  emitAll(h, 'l-super', [[T('11', '00:00'), 'slot-taken', 'u1', S('start')], [T('11', '01:00'), 'slot-freed', 'u1', { outcome: 'ready' }]])
  const c = ledgerCli(h, LSINCE, LUNTIL)
  assert.deepEqual(c.row.rollouts.stalls, [['l-serial', 118], ['l-super', 23]], JSON.stringify(c.row.byCause))
  assert.ok(c.flags.includes('[[l-serial]]: no slot-taken: its live span starts at its first engine line (a suite-started at 2026-10-07T02:00:00.000Z)'), c.flags.join('\n'))
})

test('HALT_WAITS: each prefix is a reason="<prefix> of execute\'s SKILL § 7; a renamed reason fails the pin', (t) => {
  const h = setup(t)
  const waits = py(h, LEDGER, '[p for p, _c in m.HALT_WAITS]')
  assert.deepEqual(waits, ['nothing can start:', 'RACE undecided:', 'UNVERIFIED undecided:', 'git-env trip:', 'git-env canary failed', 'awaiting sign-off:'])
  const s7 = section(fs.readFileSync(EXECUTE_SKILL, 'utf8'), /^### 7\. /)
  assert.ok(s7, 'execute § 7')
  const unpinned = (text) => waits.filter((w) => !text.includes(`reason="${w}`))
  assert.deepEqual(unpinned(s7), [])
  assert.deepEqual(unpinned(s7.replace('reason="nothing can start:', 'reason="nothing could start:')), ['nothing can start:'], 'the control')
})

// ---- the readings: real spans, then the writers -------------------------------------------------------------------------

// Reading k's window: a week of September 2026 (before the baseline's end, so no audit is due).
const WEEK = (k) => {
  const d = (n) => new Date(Date.UTC(2026, 8, n)).toISOString()
  return { since: d(1 + 7 * (k - 1)), until: d(8 + 7 * (k - 1)), day: d(3 + 7 * (k - 1)).slice(0, 10) }
}

// A whole reading on a stall-topped rollout of its own: span, ledger, decide ({} decisions), close. Returns the span.
function reading(h, k, { decide = true } = {}) {
  const w = WEEK(k)
  stallDay(h, `w${k}`, w.day)
  const sp = span(h, w.since, w.until)
  ok(h, ['ledger', '--span', sp.out])
  ok(h, ['attention', '--span', sp.out]) // p30-7: step 13b, before decide and close
  if (decide) {
    const dec = path.join(sp.dir, 'decisions.json')
    fs.writeFileSync(dec, '{}')
    sp.decide = ok(h, ['decide', '--span', sp.out, '--decisions', dec, '--tasks-dir', h.tasks, '--now', w.until]).stdout
  }
  sp.close = ok(h, ['close', '--span', sp.out]).stdout
  return sp
}

const STALLS_WID = (h) => py(h, LEDGER, 'm.watch_id("stalls")')

test('L2: the trend reads persisted rows, not re-summed records; an audit row sits in weeks with its recorded and missed, never as previous', (t) => {
  const h = setup(t)
  const RA = 'r-20260901T000000Z-00000a'
  const RB = 'r-20260905T000000Z-00000b'
  const RC = 'r-20260907T000000Z-00000c'
  const line = (rid, source, hours, extra) => [WEEK(1).until, 'time-lost', null, { id: `tl-${source}-${rid.slice(2)}`, source, reflection: rid,
    since: WEEK(1).since, until: WEEK(1).until, hours: { ...H0, ...hours }, ...extra }, null]
  // RA's row says 99 h of stalls; no record holds that week, so a re-sum would read 0
  emitAll(h, null, [line(RA, 'record', { stalls: 99 }, { top: 'stalls', month: '2026-09' }),
    line(RB, 'audit', { 'lane-bound': 40 }, { month: '2026-09', recorded: { ...H0, stalls: 5, 'lane-bound': 10 }, rank: ['lane-bound', 'stalls', 'quota-bound', 'load', 'rework', 'plan-rejected'],
      audit: { sources: [{ source: 'transcripts', read: true }], entries: [], gaps: [] } }),
    line(RC, 'record', { 'lane-bound': 3 }, { top: 'lane-bound', month: '2026-09' })])
  stallDay(h, 'w2', WEEK(2).day)
  const { s } = span(h, WEEK(2).since, WEEK(2).until)
  const L = s.ledger
  assert.deepEqual(L.weeks.map((w) => [w.source, w.reflection]), [['record', RA], ['audit', RB], ['record', RC], ['record', s.reflection]])
  assert.deepEqual([L.weeks[0].hours.stalls, L.weeks[0].top], [99, 'stalls'], 'the persisted row, not a re-sum')
  assert.deepEqual([L.weeks[1].hours['lane-bound'], L.weeks[1].recorded['lane-bound'], L.weeks[1].missed['lane-bound'], L.weeks[1].missed.stalls, L.weeks[1].missed.load],
    [40, 10, 0.8, 0, null], 'found / (found + recorded), per class')
  assert.deepEqual([L.previous.reflection, L.previous.source], [RC, 'record'], 'previous skips the audit row')
  assert.deepEqual([L.delta.stalls, L.delta['lane-bound']], [2, -3])
  assert.deepEqual([L.row.top, L.streak], ['stalls', 1], 'RC topped lane-bound: the streak starts again')
})

test('L3 and L4: the baseline seeds once; a class topping two readings running opens a Watch counted in readings, which recurs into a rule item, closes on a no and returns two readings later', (t) => {
  const h = setup(t)
  const r1 = reading(h, 1)
  assert.deepEqual([r1.s.ledger.baseline.id, r1.s.ledger.baseline.month, r1.s.ledger.baseline.since, r1.s.ledger.baseline.until],
    ['tl-baseline-2026-10', '2026-10', '2026-08-31T14:00:00.000Z', '2026-10-21T13:00:00.000Z'])
  assert.deepEqual([r1.s.ledger.baseline.ranges[0].low, r1.s.ledger.baseline.ranges[0].high, r1.s.ledger.baseline.top], [150, 185, 'stalls'])
  assert.deepEqual([r1.s.ledger.row.top, r1.s.ledger.watch.sighted], ['stalls', false])
  assert.equal(rlines(h).filter((l) => l.kind === 'watch').length, 0, 'reading 1: no Watch')
  const wid = STALLS_WID(h)
  // reading 2: the Watch opens, new, so not quiet, and no decision task alone
  const r2 = reading(h, 2)
  assert.equal(r2.s.ledger.watch.sighted, true)
  const w2 = rlines(h).filter((l) => l.kind === 'watch')
  assert.deepEqual(w2.map((l) => [l.id, l.ledgerClass, l.count, l.rollouts, l.reflection, l.shape]),
    [[wid, 'stalls', 1, ['w2'], r2.s.reflection, 'stalls tops the Time-lost ledger']])
  assert.equal(r2.decide, 'no rule proposal or held trade: no decision task\n')
  assert.deepEqual([closeLine(h, r2.s.reflection).counts.newWatches, closeLine(h, r2.s.reflection).quiet], [1, false])
  // reading 3: it recurs (two readings), and decide writes the rule item
  const r3 = reading(h, 3)
  assert.match(r3.decide, /^decision task thread-skill-decisions-2026-09-22 /)
  const task = path.join(h.tasks, 'thread-skill-decisions-2026-09-22.md')
  assert.match(fs.readFileSync(task, 'utf8'), new RegExp(`^- ${wid}: rule ADR 0051: a class that tops the Time-lost ledger two readings running; shape stalls tops the Time-lost ledger; rollouts \\[\\[w2\\]\\], \\[\\[w3\\]\\]`, 'm'))
  assert.equal(closeLine(h, r3.s.reflection).counts.rules, 1)
  // a plain raise of a one-reading Watch is refused in readings' words; Lachy's no closes the cycle
  ok(h, ['raised', '--watch', wid, '--reflection', r3.s.reflection, '--declined'])
  fs.writeFileSync(task, fs.readFileSync(task, 'utf8').replace('status: open', 'status: done'))
  // reading 4: a new cycle of one reading: not new, not offered
  const r4 = reading(h, 4)
  assert.equal(r4.decide, 'no rule proposal or held trade: no decision task\n')
  assert.deepEqual([closeLine(h, r4.s.reflection).counts.newWatches, closeLine(h, r4.s.reflection).counts.rules], [0, 0])
  const one = reflect(h, ['raised', '--watch', wid, '--reflection', r4.s.reflection])
  assert.equal(one.status, 2)
  assert.match(one.stderr, /^reflect: Watch \S+ is seen in one reading: a plain raise needs two/)
  // reading 5: two later readings show it again: a rule item again
  const r5 = reading(h, 5)
  assert.equal(closeLine(h, r5.s.reflection).counts.rules, 1)
  assert.ok(rlines(h).some((l) => l.kind === 'proposal' && l.altitude === 'rule' && l.id === wid && l.reflection === r5.s.reflection))
  assert.equal(tl(h, 'baseline').length, 1, 'the baseline line is written once')
  assert.deepEqual(tl(h, 'record').map((l) => l.streak), [1, 2, 3, 4, 5])
  // the model never writes the ledger's Watch
  refused(h, ['watch', '--span', r5.out, '--rollout', 'w5', '--rule', 'ADR 0051: a class that tops the Time-lost ledger two readings running',
    '--shape', 'stalls tops the Time-lost ledger', '--count', '1'], /is reflect\.py ledger's alone/)
})

test('L4: an audit row between two readings never moves the top or the Watch; the same hours as a record row do', (t) => {
  const audit = (rid) => [WEEK(2).since, 'time-lost', null, { id: `tl-audit-${rid.slice(2)}`, source: 'audit', reflection: rid, since: WEEK(1).until,
    until: WEEK(2).since, month: '2026-09', hours: { ...H0, 'lane-bound': 40 }, recorded: H0, rank: ['lane-bound', 'stalls', 'quota-bound', 'load', 'rework', 'plan-rejected'],
    audit: { sources: [{ source: 'transcripts', read: true }], entries: [], gaps: [] } }, null]
  const record = (rid) => [WEEK(2).since, 'time-lost', null, { id: `tl-record-${rid.slice(2)}`, source: 'record', reflection: rid, since: WEEK(1).until,
    until: WEEK(2).since, month: '2026-09', hours: { ...H0, 'lane-bound': 40 }, top: 'lane-bound' }, null]
  const RX = 'r-20260908T000000Z-0000ff'
  for (const [insert, opens] of [[audit, true], [record, false]]) {
    const h = setup(t)
    reading(h, 1, { decide: false })
    emitAll(h, null, [insert(RX)])
    const r2 = reading(h, 2, { decide: false })
    assert.equal(r2.s.ledger.row.top, 'stalls')
    assert.deepEqual([r2.s.ledger.watch.sighted, r2.s.ledger.streak], opens ? [true, 2] : [false, 1])
    assert.equal(rlines(h).filter((l) => l.kind === 'watch' && l.ledgerClass === 'stalls').length, opens ? 1 : 0, insert.name)
  }
})
