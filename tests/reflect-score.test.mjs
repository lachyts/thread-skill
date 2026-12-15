// skills/reflect/scripts/score.py — a Reflection's scoring script (p15-5, ADR 0032; p21-2, ADR 0037 d1): the two
// headlines (Hands-off rate, Quality's slot), the Guardrails (Throughput's absolute bound among them) against a baseline,
// Slot and lane utilisation, load, the binding constraint and the weighed proposals.
//
// Hermetic: each case gets its own mkdtemp HOME and THREAD_EVENTS_DIR, an env built from scratch, and that HOME
// as cwd. Same-host record lines go through run_record.py's own emit (one python process per fixture, each line
// with its ts), so every fixture passes the real schema; the one other-host record is written by hand in
// run_record's line format, because emit stamps `host` itself and refuses a host field. The rollout note and the
// settings JSON are temp files. TZ is pinned to Melbourne, so a note's `captured` midnight is the one Lachy sees.
// Times: Mon = 2026-10-05, all UTC.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { PYC_ENV } from './lib/pyc-env.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCORE = path.join(root, 'skills', 'reflect', 'scripts', 'score.py')
const ESCAPES = path.join(root, 'skills', 'reflect', 'scripts', 'escapes.py') // score.py loads it
const LEDGER = path.join(root, 'skills', 'reflect', 'scripts', 'ledger.py') // score.py's stuck lane loads it (p57-3)
const RUN_RECORD = path.join(root, 'skills', '_shared', 'scripts', 'run_record.py')

// ---- helpers ----------------------------------------------------------------------------------------------

function tmpHome(t) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reflect-score-')))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  return home
}

const evDir = (home) => path.join(home, 'events')
const baseEnv = (home, env = {}) => ({ PATH: process.env.PATH, HOME: home, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV, TZ: 'Australia/Melbourne', THREAD_EVENTS_DIR: evDir(home), ...env })

// `2026-10-0<day>T<hh:mm>:00Z`; at('06:30') is Monday.
const D = (day, hm) => `2026-10-0${day}T${hm}:00Z`
const at = (hm) => D(5, hm)
const ms = (stamp) => Date.parse(stamp)
const Z = (stamp) => new Date(ms(stamp)).toISOString() // the scorer's UTC form, milliseconds included
const S = (c, extra = {}) => ({ parallel_ceiling: c, max_review_rounds: 4, max_iterations: 3, max_plan_rounds: 3, ...extra })

// Every event through run_record.emit(strict=True) in one python process: [ts, kind, task, fields, rollout?].
function emitAll(home, rollout, events) {
  const body = [
    'import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("run_record", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'for ts, kind, task, fields, r in json.load(sys.stdin):',
    '    assert m.emit(r, kind, task, fields, ts=ts, strict=True), (kind, task, ts)',
  ].join('\n')
  const rows = events.map(([ts, kind, task = null, fields = {}, r = rollout]) => [ts, kind, task, fields, r])
  const r = spawnSync('python3', ['-B', '-c', body, RUN_RECORD], { encoding: 'utf8', cwd: home, env: baseEnv(home), input: JSON.stringify(rows) })
  assert.equal(r.status, 0, r.stderr)
}

// One task's life: a Slot from..to (ready at its end), then a lane holding, then its merge. A terminal call journal
// ends a minute before the Slot frees, unless journal is false (or an object to merge into the journal line). The
// journal line is stamped at the Slot's end, or at `fold` (fold-journals stamps the fold time, not the call's).
// `cap` goes on the slot-taken (p29-8, p53-2, p53-4) and `peak` on the slot-freed (p53-2), when given.
function life(slug, { from, to, c, lane, settings, journal = true, merged = true, tokens = 100000, outcome = 'ready', fold = to, cap, peak, run = slug }) {
  const out = [
    [from, 'slot-taken', slug, { settings: settings || S(c), start: 'start', ...(cap ? { cap } : {}) }],
    [from, 'run-bound', slug, { runId: `wf_${run}`, journalDir: '/nonexistent/workflows', call: 'task' }],
    [to, 'slot-freed', slug, { outcome, ...(peak ? { peak } : {}) }],
  ]
  if (outcome === 'ready') out.push([to, 'ready', slug, { pr: 7 }])
  if (journal) {
    const j = { runId: `wf_${run}`, status: 'completed', mode: 'task', startTime: ms(from), durationMs: ms(to) - ms(from) - 60000, tokens }
    out.push([fold, 'call-journal', null, typeof journal === 'object' ? { ...j, ...journal } : j])
  }
  if (lane) {
    out.push([lane[0], 'lane-taken', slug, {}])
    out.push([lane[1], 'lane-freed', slug, { release: 'merge', path: 'lead', triggers: [], conflict: false }])
    if (merged) out.push([lane[1], 'merged', slug, { pr: 7 }])
  }
  return out
}

const byTs = (events) => [...events].sort((a, b) => ms(a[0]) - ms(b[0]))

// A Slot-bound run at ceiling c: c Slots from 00:00, the i-th freeing at 04:00 + 10(i-1) min, each integrating
// for 10 min straight away (so no wait, no climb). Running time: 4 h + c x 10 min.
function saturated(c, { settings, prefix = 't', start = 0 } = {}) {
  const hm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
  const ev = []
  for (let i = 0; i < c; i++) {
    const free = start + 240 + 10 * i
    ev.push(...life(`${prefix}${i + 1}`, { from: at(hm(start)), to: at(hm(free)), c, settings: settings && settings(i), lane: [at(hm(free)), at(hm(free + 10))] }))
  }
  return ev
}

// `capacity_max` adds that key to `settings` (p36-7); `weight` is resolve()'s top-level `weight` (p53-3), e.g. W(3, 2).
function writeSettings(home, values, { file = null, repo = 'o/r', guardrails = {}, capacity_max = null, weight = null } = {}) {
  const settings = {}
  for (const k of ['parallel_ceiling', 'max_review_rounds', 'max_iterations', 'max_plan_rounds']) {
    settings[k] = { value: values[k] ?? { parallel_ceiling: 4, max_review_rounds: 4, max_iterations: 3, max_plan_rounds: 3 }[k], source: file ? 'file:repo' : 'built-in' }
  }
  if (capacity_max !== null) settings.capacity_max = { value: capacity_max, source: file ? 'file:defaults' : 'built-in' }
  const g = { tokens_per_merge_pct: 25, set_aside_rate_points: 5, conflict_rate_points: 10, quota_stalls: 0, review_churn_pct: 40, hours_per_task: 1.5, ...guardrails }
  const doc = {
    path: file || path.join(home, '.config', 'thread', 'rollouts.toml'), file: !!file, repo,
    settings, guardrails: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { value: v, source: 'built-in' }])),
    ...(weight ? { weight } : {}),
  }
  const p = path.join(home, 'settings.json')
  fs.writeFileSync(p, JSON.stringify(doc))
  return p
}

function writeToml(home, mtime) {
  const p = path.join(home, '.config', 'thread', 'rollouts.toml')
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, '[defaults]\nparallel_ceiling = 3\n')
  const t = new Date(mtime)
  fs.utimesSync(p, t, t)
  return p
}

function writeNote(home, fm) {
  const p = path.join(home, 'demo-rollout-2026-10-04.md')
  const lines = ['---', 'tags: [rollout]', 'status: in_progress', 'protocol_version: 5', ...Object.entries(fm).map(([k, v]) => `${k}: ${v}`), '---', '', '# demo', '']
  fs.writeFileSync(p, lines.join('\n'))
  return p
}

function score(home, args, { env = {}, rollout = 'demo' } = {}) {
  const r = spawnSync('python3', ['-B', SCORE, '--rollout', rollout, ...args], { encoding: 'utf8', cwd: home, env: baseEnv(home, env) })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json: r.status === 0 && r.stdout ? JSON.parse(r.stdout) : null }
}

function scored(home, args, opts) {
  const r = score(home, args, opts)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stderr, /^score: \S+: .*\n$/, 'one summary line on stderr')
  return r.json
}

// Every proposal and withheld entry keeps its sign: sign(to - from) == direction (a proposal) and to == ranAt + direction.
function signsHold(out) {
  for (const p of out.proposals) {
    assert.equal(Math.sign(p.to - p.from), p.direction, `${p.id}: sign(to - from) is its direction`)
    assert.equal(p.to, p.ranAt + p.direction, `${p.id}: to = ranAt + direction`)
  }
  for (const w of out.withheld) {
    assert.equal(w.to, w.ranAt + w.direction, `${w.id}: to = ranAt + direction`)
    assert.ok(Math.sign(w.to - w.from) !== w.direction || /Guardrail|lane \d+% busy|whole GB/.test(w.reason), `${w.id}: withheld for a reason`)
  }
}

const has = (list, re) => list.some((x) => re.test(x))

// ---- 1. a Slot-bound run ------------------------------------------------------------------------------------

// Ceiling 3. Slots: a 00-02, b 00-03, c 00-04, d 02-05, e 03-05:30, f 04-06 (full 00:00-05:00). Each integrates for
// 20 min as its Slot frees; f takes the lane at 06:00 and holds it to 11:00, through a soft pause (06:30-08:30) and a
// merge hold with no Slot open (09:00-11:00). Running: 00:00-06:30 and 08:30-09:00 = 7 h.
function slotBound() {
  return byTs([
    ...life('a', { from: at('00:00'), to: at('02:00'), c: 3, lane: [at('02:00'), at('02:20')] }),
    ...life('b', { from: at('00:00'), to: at('03:00'), c: 3, lane: [at('03:00'), at('03:20')] }),
    ...life('c', { from: at('00:00'), to: at('04:00'), c: 3, lane: [at('04:00'), at('04:20')] }),
    ...life('d', { from: at('02:00'), to: at('05:00'), c: 3, lane: [at('05:00'), at('05:20')] }),
    ...life('e', { from: at('03:00'), to: at('05:30'), c: 3, lane: [at('05:30'), at('05:50')] }),
    ...life('f', { from: at('04:00'), to: at('06:00'), c: 3, lane: [at('06:00'), at('11:00')] }),
    [at('05:00'), 'idle-slots', null, { reason: 'queue-tail', free: 1, settings: S(3) }],
    [at('06:00'), 'idle-slots', null, { reason: 'pause-drain', free: 3, settings: S(3) }],
    [at('06:30'), 'paused', null, { mode: 'soft' }],
    [at('08:30'), 'resumed', null, {}],
    [at('09:00'), 'hold-started', 'f', { hold: 'merge' }],
    [at('11:00'), 'hold-ended', 'f', { hold: 'merge' }],
  ])
}

test('slot-bound: running time leaves out the pause and the hold, and the ceiling is proposed one up', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', slotBound())
  const out = scored(home, ['--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 }), '--note', writeNote(home, { parallel_ceiling: 3, captured: '2026-10-04' })])
  assert.equal(out.window.since, Z(at('00:00')), 'the default --since is the first slot-taken')
  assert.equal(out.window.until, Z(at('12:00')))
  assert.equal(out.window.activeStart, Z(at('00:00')))
  assert.equal(out.window.activeEnd, Z(at('09:00')), 'the last active instant, not --until')
  assert.equal(out.window.partial, false)
  assert.equal(out.runningTime.hours, 7)
  assert.deepEqual(out.runningTime.excludedHours, { 'hold-merge': 2, idle: 1, paused: 2 })
  assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [
    ['paused', Z(at('06:30')), Z(at('08:30'))], ['hold-merge', Z(at('09:00')), Z(at('11:00'))], ['idle', Z(at('11:00')), Z(at('12:00'))]])
  assert.equal(out.merges.count, 6)
  assert.equal(out.throughput, 0.857)
  assert.equal(out.slots.ceiling, 3)
  assert.deepEqual(out.slots.ceilingSteps, [{ at: Z(at('00:00')), value: 3 }], 'one entry: the ceiling never changed')
  assert.equal(out.slots.fullShare, 0.7143)
  assert.equal(out.slots.utilisation, 0.7857)
  assert.equal(out.slots.capacityHours, 21)
  assert.deepEqual(out.slots.idleHours, { 'pause-drain': 1.5, 'queue-tail': 1.5, unexplained: 1.5 }, 'markers label their idle span; an unmarked one is unexplained')
  assert.equal(out.lane.busyShare, 0.381)
  assert.equal(out.lane.integrations, 6)
  assert.equal(out.lane.waitsClimbing, false)
  assert.equal(out.binding.constraint, 'slot-bound')
  assert.deepEqual(out.headline, { throughput: 0.857, runningHours: 7, merges: 6, tokensPerMerge: 100000, setAsideRate: 0, conflictRate: 0, quotaStalls: 0,
    handsOffRate: 0.8333, quality: null, reviewChurn: null }, 'f\'s merge hold is an act: 5 of 6 hands-off')
  assert.equal(out.proposals.length, 1)
  const [p] = out.proposals
  assert.deepEqual([p.id, p.key, p.from, p.to, p.ranAt, p.ranAtCause, p.rule, p.direction, p.agreeing], ['p1', 'parallel_ceiling', 3, 4, 3, null, 'slot-bound-raise', 1, 0])
  assert.match(p.evidence, /^Slot-bound: Slots full 71% of 7\.0 running h at ceiling 3; lane 38% busy/)
  assert.ok(p.evidence.length <= 300)
  assert.deepEqual(out.withheld, [])
  assert.ok(has(out.flags, /no baseline/), 'the first Reflection on a repo has no baseline')
  signsHold(out)
})

// ---- 1b. a run the Trickle held (p28-6) ----------------------------------------------------------------------

// Ceiling 4. a runs 00:00-02:00 with a hold-trickle marker (free 3) at 00:00; no Slot is open 02:00-03:00, the lead
// re-checking at each tick (markers at 02:00, 02:20, 02:40, free 4); b runs 03:00-05:00 with a marker at 03:00.
// `reason` swaps every marker's reason; `drop` leaves out the 02:20 and 02:40 ticks.
function trickleHeld({ reason = 'hold-trickle', drop = false } = {}) {
  const mark = (hm, free) => [at(hm), 'idle-slots', null, { reason, free, settings: S(4) }]
  return byTs([
    ...life('a', { from: at('00:00'), to: at('02:00'), c: 4 }),
    ...life('b', { from: at('03:00'), to: at('05:00'), c: 4 }),
    mark('00:00', 3), mark('02:00', 4), ...(drop ? [] : [mark('02:20', 4), mark('02:40', 4)]), mark('03:00', 3),
  ])
}

// `next`'s idle-slots marker at every 20-min tick in [from, to), minutes after 00:00, while a Slot is free.
const hmOf = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
function ticks(from, to, reason, free, c) {
  const out = []
  for (let m = from; m < to; m += 20) out.push([at(hmOf(m)), 'idle-slots', null, { reason, free, settings: S(c) }])
  return out
}

test('trickle-bound: no-Slot-open time held by the Trickle scores as hold-trickle and binds', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', trickleHeld())
  const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  assert.deepEqual(out.runningTime.excludedHours, { 'hold-trickle': 1 })
  assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [['hold-trickle', Z(at('02:00')), Z(at('03:00'))]])
  assert.match(out.runningTime.excluded[0].why, /Trickle.*not Lachy's/)
  assert.equal(out.runningTime.hours, 4)
  assert.equal(out.slots.idleHours['hold-trickle'], 12, '3 free Slots x 4 running h')
  assert.equal(out.binding.constraint, 'trickle-bound')
  assert.equal(out.binding.why, 'the Mac-wide cap kept Slots free 100% of the time (running time plus 1 h with no Slot open; Slot time it held: the Trickle 16 h, the Away cap 0 h)')
  assert.ok(has(out.flags, /^trickle-bound: no rollout key moves this \(the Trickle is the Mac-wide cap in ~\/\.config\/thread\/away\.json\)$/))
  assert.ok(has(out.flags, /^throughput: read under the Mac-wide cap \(trickle-bound\): .* not at the ceiling 4$/))
  assert.deepEqual(out.proposals, [], 'no slot-bound raise')
  assert.deepEqual(out.withheld, [])
  assert.equal(out.thresholds.trickleBound, 0.5)
  assert.equal(out.thresholds.holdMarkerSpanMinutes, 40)
})

// A day run the Trickle held with its Slots open at the Trickle's room, every tick marking hold-trickle: the cap left
// (ceiling - Trickle) of the ceiling free, so against Slot capacity it held only 33%, 40% (with a queue tail) and 25%.
// Read by time, as slot-bound's full share, it kept a Slot free 100%, 80% and 100% of the run.
test('trickle-bound: a day run the Trickle held with Slots open binds, read by time and not by Slot capacity', (t) => {
  const two = (to, c) => [...life('a', { from: at('00:00'), to: at('04:00'), c }), ...life('b', { from: at('00:00'), to: at(to), c })]
  const cases = [
    { name: 'ceiling 3 at Trickle 2', c: 3, until: '04:00', ev: [...two('04:00', 3), ...ticks(0, 240, 'hold-trickle', 1, 3)],
      idle: { 'hold-trickle': 4 }, capacity: 12, share: 100, trickle: 4 },
    { name: 'ceiling 4 at Trickle 2, then a one-hour queue tail', c: 4, until: '05:00',
      ev: [...two('05:00', 4), ...ticks(0, 240, 'hold-trickle', 2, 4), ...ticks(240, 300, 'queue-tail', 3, 4)],
      idle: { 'hold-trickle': 8, 'queue-tail': 3 }, capacity: 20, share: 80, trickle: 8 },
    { name: 'ceiling 4 at a Trickle of 3', c: 4, until: '04:00',
      ev: [...two('04:00', 4), ...life('c', { from: at('00:00'), to: at('04:00'), c: 4 }), ...ticks(0, 240, 'hold-trickle', 1, 4)],
      idle: { 'hold-trickle': 4 }, capacity: 16, share: 100, trickle: 4 },
  ]
  for (const k of cases) {
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs(k.ev))
    const out = scored(home, ['--until', at(k.until), '--settings', writeSettings(home, { parallel_ceiling: k.c })])
    assert.deepEqual(out.runningTime.excluded, [], `${k.name}: a Slot open throughout`)
    assert.deepEqual(out.slots.idleHours, k.idle, k.name)
    assert.equal(out.slots.capacityHours, k.capacity, k.name)
    assert.equal(out.binding.constraint, 'trickle-bound', k.name)
    assert.equal(out.binding.why, `the Mac-wide cap kept Slots free ${k.share}% of the time (running time plus 0 h with no Slot open; Slot time it held: the Trickle ${k.trickle} h, the Away cap 0 h)`, k.name)
    assert.deepEqual(out.proposals, [], `${k.name}: no rollout key moves it`)
  }
})

test('trickle-bound controls: a marker labels 40 min at most; dependency markers are no Trickle; the Away cap binds, Heat does not', (t) => {
  const settings = (home) => ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })]
  {
    const home = tmpHome(t)
    emitAll(home, 'demo', trickleHeld({ drop: true }))
    const out = scored(home, settings(home))
    assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [
      ['hold-trickle', Z(at('02:00')), Z(at('02:40'))], ['idle', Z(at('02:40')), Z(at('03:00'))]], 'a silent lead past the span reads idle')
  }
  {
    const home = tmpHome(t)
    emitAll(home, 'demo', trickleHeld({ reason: 'dependency' }))
    const out = scored(home, settings(home))
    assert.deepEqual(out.runningTime.excludedHours, { idle: 1 })
    assert.equal(out.binding.constraint, 'dependency-bound')
  }
  {
    const home = tmpHome(t)
    emitAll(home, 'demo', trickleHeld({ reason: 'hold-away-cap' }))
    const out = scored(home, settings(home))
    assert.deepEqual(out.runningTime.excludedHours, { 'hold-away-cap': 1 })
    assert.equal(out.binding.constraint, 'trickle-bound')
    assert.match(out.binding.why, /^the Mac-wide cap kept Slots free 100% of the time \(running time plus 1 h with no Slot open; Slot time it held: the Trickle 0 h, the Away cap 16 h\)$/)
  }
  {
    const home = tmpHome(t)
    emitAll(home, 'demo', trickleHeld({ reason: 'hold-heat' }))
    const out = scored(home, settings(home))
    assert.deepEqual(out.runningTime.excludedHours, { 'hold-heat': 1 })
    assert.match(out.runningTime.excluded[0].why, /Heat hold/)
    assert.notEqual(out.binding.constraint, 'trickle-bound')
    assert.ok(!has(out.flags, /^trickle-bound/))
  }
  {
    // the head of a no-Slot stretch before its first Mac-wide marker (within the span) takes that marker's label
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs([
      ...life('a', { from: at('00:00'), to: at('02:00'), c: 4 }),
      ...life('b', { from: at('03:00'), to: at('05:00'), c: 4 }),
      [at('02:10'), 'idle-slots', null, { reason: 'hold-trickle', free: 4, settings: S(4) }],
      [at('02:30'), 'idle-slots', null, { reason: 'hold-trickle', free: 4, settings: S(4) }],
    ]))
    const out = scored(home, settings(home))
    assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [
      ['hold-trickle', Z(at('02:00')), Z(at('03:00'))]], 'back-filled from the stretch start, the last marker spanning to b')
  }
  for (const [before, want] of [
    // ... unless another reason is in force there: the queue-tail marked at 01:00 still holds when a stops at 02:00,
    // so only the hold-trickle marker's own span reads as the Trickle (and adds nothing to its held time)
    ['queue-tail', [['idle', Z(at('02:00')), Z(at('02:30'))], ['hold-trickle', Z(at('02:30')), Z(at('03:00'))]]],
    // ... while the same Mac-wide reason in force there back-fills
    ['hold-trickle', [['hold-trickle', Z(at('02:00')), Z(at('03:00'))]]],
  ]) {
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs([
      ...life('a', { from: at('00:00'), to: at('02:00'), c: 4 }),
      ...life('b', { from: at('03:00'), to: at('05:00'), c: 4 }),
      [at('01:00'), 'idle-slots', null, { reason: before, free: 3, settings: S(4) }],
      [at('02:30'), 'idle-slots', null, { reason: 'hold-trickle', free: 4, settings: S(4) }],
    ]))
    const out = scored(home, settings(home))
    assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), want, `${before} in force at the stop`)
  }
  {
    // the cap kept a Slot free half the time (three Slots at a Trickle of 3, 00:00-03:00, of 6 h), but the dependency
    // waits after it left 9 Slot-hours idle to the cap's 3: the larger reason binds, never the Trickle
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs([
      ...['a', 'b', 'c'].flatMap((s) => life(s, { from: at('00:00'), to: at('03:00'), c: 4 })),
      ...life('d', { from: at('03:00'), to: at('06:00'), c: 4 }),
      ...ticks(0, 180, 'hold-trickle', 1, 4), ...ticks(180, 360, 'dependency', 3, 4),
    ]))
    const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
    assert.deepEqual(out.slots.idleHours, { dependency: 9, 'hold-trickle': 3 })
    assert.equal(out.binding.constraint, 'dependency-bound')
    assert.ok(!has(out.flags, /^trickle-bound/))
  }
  {
    // a run the Trickle held with no Slot ever open: the window starts at its first line, nothing runs, and the cap
    // held all of its time
    const home = tmpHome(t)
    emitAll(home, 'demo', ticks(0, 60, 'hold-trickle', 4, 4))
    const out = scored(home, ['--until', at('01:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
    assert.equal(out.runningTime.hours, 0)
    assert.deepEqual(out.runningTime.excludedHours, { 'hold-trickle': 1 })
    assert.equal(out.throughput, null)
    assert.equal(out.binding.constraint, 'trickle-bound')
  }
})

// ---- 1b'. a run the budget held (p53-5, ADR 0083 d4 and DfL 13) ---------------------------------------------------
// While the budget admits, `next` stamps idle-slots' `bound` on a hold-trickle or hold-away-cap marker (p53-4) and
// slot-taken's cap.max. trickleHeld()'s shape with every marker carrying `bound` (or none, per tick).

const CAP = (max = 6) => ({ away: false, n: 4, file: 'fresh', by: 'capacity', budget: { mem_gb: 12, cores: 8 }, weight: { mem_gb: 3, cores: 2 }, max })
const W = (mem, cores, source = 'built-in') => ({ mem_gb: { value: mem, source }, cores: { value: cores, source } })
// budget-count-raise's caution while the record shows no room (p57-5): the count's held time C, F of it fitting, X full, U not recorded
const NO_GREEN_MAC = (f, c, x, u) => `no green-Mac evidence: the held row's Weight fit the budget for ${f} h of the count's ${c} h (budget full ${x} h, not recorded ${u} h; ADR 0083 DfL 13): Lachy decides`
// bounds: the bound of each marker at 00:00, 02:00, 02:20, 02:40 and 03:00 (null: none); fits (p57-5): each one's
// `fits`, undefined for none. The count's held time per marker: 2 h, then 20 min each (no Slot open), then 2 h.
function budgetHeld(bounds, { max = 6, fits = [] } = {}) {
  const at5 = ['00:00', '02:00', '02:20', '02:40', '03:00']
  const free = [3, 4, 4, 4, 3]
  return byTs([
    ...life('a', { from: at('00:00'), to: at('02:00'), c: 4, cap: CAP(max) }),
    ...life('b', { from: at('03:00'), to: at('05:00'), c: 4, cap: CAP(max) }),
    ...at5.map((hm, i) => [at(hm), 'idle-slots', null, { reason: 'hold-trickle', free: free[i], settings: S(4), ...(bounds[i] ? { bound: bounds[i] } : {}),
      ...(fits[i] !== undefined ? { fits: fits[i] } : {}) }]),
  ])
}

test('budget-bound: a budget-held week reads budget-bound with the short part named', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', budgetHeld(Array(5).fill('memory')))
  const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 }, { capacity_max: 6 })])
  assert.equal(out.binding.constraint, 'budget-bound')
  assert.equal(out.binding.short, 'memory')
  assert.equal(out.binding.why, 'the budget kept Slots free 100% of the time (running time plus 1 h with no Slot open; held: the count 0 h, memory 5 h, cores 0 h, memory and cores 0 h)')
  assert.deepEqual(out.budget, { admitted: 2, heldHours: { count: 0, memory: 5, cores: 0, 'memory and cores': 0 }, countHeldHours: { fits: 0, full: 0, unknown: 0 }, unboundHeldHours: 0, short: 'memory' })
  assert.ok(has(out.flags, /^budget-bound: memory and cores are the budget's \(Chorus's capacity\.json\): no rollout key moves them$/), JSON.stringify(out.flags))
  assert.ok(has(out.flags, /^throughput: read under the budget \(budget-bound\): .* not at the ceiling 4$/))
  assert.ok(!has(out.flags, /^trickle-bound/), 'never also trickle-bound')
  assert.deepEqual(out.runningTime.excludedHours, { 'hold-trickle': 1 }, 'the excluded kind keeps its name')
  assert.deepEqual([out.proposals, out.withheld], [[], []], 'the budget is Chorus\'s: no rollout key moves memory')
  assert.equal(out.ranAt.capacity_max, 6, 'cap.max on the window\'s slot-taken lines')
})

test('budget-bound on the count: a capacity_max raise one past the value it ran at, cautioned on a record from before p57-5; withheld once rollouts.toml is there', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', budgetHeld(['count', 'count', 'count', 'count', 'memory']))
  const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 }, { capacity_max: 6 })])
  assert.equal(out.binding.constraint, 'budget-bound')
  assert.deepEqual(out.budget.heldHours, { count: 3, memory: 2, cores: 0, 'memory and cores': 0 })
  assert.deepEqual(out.budget.countHeldHours, { fits: 0, full: 0, unknown: 3 }, 'no `fits`: not recorded')
  assert.equal(out.binding.short, 'count')
  assert.ok(has(out.flags, /^budget-bound: capacity_max, the hard count, held it; the record shows no green Mac there \(the held row's Weight fit the budget for 0 h of the count's 3 h\): a raise is Lachy's$/), JSON.stringify(out.flags))
  assert.equal(out.proposals.length, 1, JSON.stringify(out.withheld))
  const [p] = out.proposals
  assert.deepEqual([p.key, p.from, p.to, p.ranAt, p.rule, p.direction, p.ranAtCause, p.agreeing], ['capacity_max', 6, 7, 6, 'budget-count-raise', 1, null, 0])
  assert.equal(p.caution, NO_GREEN_MAC(0, 3, 0, 3))
  assert.ok(p.caution.length < 200, 'the decision task keeps 200 characters')
  assert.deepEqual([p.serves, p.trade], [['throughput'], null])
  assert.equal(p.evidence, "Budget-bound: capacity_max held Slots free 3 h, the Weight fitting the budget for 0 h of it (the budget's other parts 2 h) in 4.0 running h; lane 0% busy (ran at 6)")
  signsHold(out)
  // rollouts.toml already at 7: withheld on the sign, as every rule is
  const home2 = tmpHome(t)
  emitAll(home2, 'demo', budgetHeld(['count', 'count', 'count', 'count', 'memory']))
  const out2 = scored(home2, ['--until', at('05:00'), '--settings', writeSettings(home2, { parallel_ceiling: 4 }, { capacity_max: 7 })])
  assert.deepEqual(out2.proposals, [])
  assert.equal(out2.withheld.length, 1)
  assert.match(out2.withheld[0].reason, /^rollouts\.toml already at 7, at or past this run's evidence \(ran at 6 → 7\)/)
  signsHold(out2)
})

// p57-5: a count marker's `fits` splits the count's held time, and the record shows room (no caution) when the held row's
// Weight fit for strictly more than half of it, not-recorded time counted against.
test('budget-count-raise drops its caution where the record shows room: the held row\'s Weight fit at every count hold (p57-5)', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', budgetHeld(['count', 'count', 'count', 'count', 'memory'], { fits: [true, true, true, true] }))
  const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 }, { capacity_max: 6 })])
  assert.deepEqual(out.budget.countHeldHours, { fits: 3, full: 0, unknown: 0 })
  assert.equal(out.binding.why, 'the budget kept Slots free 100% of the time (running time plus 1 h with no Slot open; held: the count 3 h, memory 2 h, cores 0 h, memory and cores 0 h)', 'binding.why byte-equal')
  assert.ok(has(out.flags, /^budget-bound: capacity_max, the hard count, held it; the record shows room \(the held row's Weight fit the budget for 3 h of the count's 3 h\): a raise needs no caution$/), JSON.stringify(out.flags))
  assert.equal(out.proposals.length, 1, JSON.stringify(out.withheld))
  const [p] = out.proposals
  assert.deepEqual([p.key, p.from, p.to, p.rule, p.caution], ['capacity_max', 6, 7, 'budget-count-raise', null])
  assert.equal(p.evidence, "Budget-bound: capacity_max held Slots free 3 h, the Weight fitting the budget for 3 h of it (the budget's other parts 2 h) in 4.0 running h; lane 0% busy (ran at 6)")
  assert.equal(out.thresholds.countFitsShare, 0.5)
  signsHold(out)
})

test('budget-count-raise keeps its caution unless the Weight fit for more than half the count\'s held time (p57-5)', (t) => {
  const C = 'count', M = 'memory', _ = undefined
  // [label, bounds, fits, countHeldHours, lifts, rewrite]; rewrite: each count marker's `fits` replaced on disk (the
  // emit refuses a non-bool, a hand-edited or foreign line need not)
  const ROWS = [
    ['the budget full at every count hold', [C, C, C, C, M], [false, false, false, false], { fits: 0, full: 3, unknown: 0 }, false],
    ['fit for exactly half', [C, M, M, M, C], [true, _, _, _, false], { fits: 2, full: 2, unknown: 0 }, false],
    ['fit for just over half', [C, C, M, M, C], [true, true, _, _, false], { fits: 2.333, full: 2, unknown: 0 }, true],
    ['fits on a memory marker, and a non-bool fits on the count\'s', [C, C, C, C, M], [true, true, true, true, true], { fits: 0, full: 0, unknown: 3 }, false, 'yes'],
  ]
  for (const [label, bounds, fits, want, lifts, rewrite] of ROWS) {
    const home = tmpHome(t)
    emitAll(home, 'demo', budgetHeld(bounds, { fits }))
    if (rewrite !== undefined) {
      const f = path.join(evDir(home), 'demo.jsonl')
      fs.writeFileSync(f, fs.readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
        .map((d) => (d.kind === 'idle-slots' && d.bound === 'count' ? { ...d, fits: rewrite } : d)).map((d) => JSON.stringify(d) + '\n').join(''))
    }
    const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 }, { capacity_max: 6 })])
    assert.deepEqual(out.budget.countHeldHours, want, label)
    assert.equal(out.binding.short, 'count', label)
    assert.equal(out.proposals.length, 1, `${label}: ${JSON.stringify(out.withheld)}`)
    assert.equal(out.proposals[0].caution, lifts ? null : NO_GREEN_MAC(want.fits, out.budget.heldHours.count, want.full, want.unknown), label)
  }
})

test('budget-bound control: C or the Trickle holding longer than the budget keeps trickle-bound, its why byte-equal', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', budgetHeld([null, null, null, null, 'memory']))
  const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  assert.equal(out.binding.constraint, 'trickle-bound')
  assert.equal(out.binding.why, 'the Mac-wide cap kept Slots free 100% of the time (running time plus 1 h with no Slot open; Slot time it held: the Trickle 16 h, the Away cap 0 h)')
  assert.deepEqual(out.budget, { admitted: 2, heldHours: { count: 0, memory: 2, cores: 0, 'memory and cores': 0 }, countHeldHours: { fits: 0, full: 0, unknown: 0 }, unboundHeldHours: 3, short: 'memory' })
  assert.ok(!has(out.flags, /^budget-bound/))
  // a pre-p53-4 record (budget with no max, no bound) reads as C held it, and capacity_max ran at nothing
  const home2 = tmpHome(t)
  const old = { away: false, n: 4, file: 'fresh', by: 'capacity', budget: { mem_gb: 12, cores: 8 }, weight: { mem_gb: 3, cores: 2 } }
  emitAll(home2, 'demo', byTs([...life('a', { from: at('00:00'), to: at('02:00'), c: 4, cap: old }), ...life('b', { from: at('03:00'), to: at('05:00'), c: 4, cap: old }),
    ...['00:00', '02:00', '02:20', '02:40', '03:00'].map((hm) => [at(hm), 'idle-slots', null, { reason: 'hold-trickle', free: 3, settings: S(4) }])]))
  const out2 = scored(home2, ['--until', at('05:00'), '--settings', writeSettings(home2, { parallel_ceiling: 4 })])
  assert.equal(out2.binding.constraint, 'trickle-bound')
  assert.deepEqual([out2.budget.admitted, out2.budget.unboundHeldHours, out2.budget.short, out2.ranAt.capacity_max], [0, 5, null, null])
})

// capacity_max is machine-wide ([defaults] only): another repo's Tuning of it is this one's cause and
// agreement, named with its repo; a parallel_ceiling Tuning there is neither (same_repo(), which cause() and agreeing()
// read, pinned on the same line below).
test('budget-count-raise reads capacity_max machine-wide: another repo\'s Tuning causes and agrees, named with its repo', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', budgetHeld(['count', 'count', 'count', 'count', 'memory']))
  const w = { since: D(4, '00:00'), until: D(4, '10:00'), activeStart: D(4, '00:00'), activeEnd: D(4, '09:00'), partial: false }
  emitAll(home, 'older-run', [[at('02:30'), 'tuning', null, { id: 't-other', repo: 'o/other', window: w, scores: SC(),
    applied: [{ key: 'capacity_max', from: 6, to: 7, ranAt: 6, rule: 'budget-count-raise', evidence: 'Budget-bound', agreeing: 0 },
      { key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'Slot-bound', agreeing: 0 }] }]])
  const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 }, { capacity_max: 7 })])
  const [x] = out.withheld
  assert.deepEqual([x.key, x.from, x.to, x.ranAt, x.agreeing], ['capacity_max', 7, 7, 6, 1])
  assert.equal(x.ranAtCause, `Tuning t-other moved it on ${Z(at('02:30'))} (for o/other)`)
  const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("score", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)', 'ts = m.load_tunings(sys.argv[2])',
    'print(json.dumps([m.agreeing(ts, "o/r", "capacity_max", "budget-count-raise", 1), m.agreeing(ts, "o/r", "parallel_ceiling", "slot-bound-raise", 1),',
    '                  m.agreeing(ts, "o/other", "parallel_ceiling", "slot-bound-raise", 1),',
    '                  m.same_repo("capacity_max", "o/other", "o/r"), m.same_repo("parallel_ceiling", "o/other", "o/r")]))'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, SCORE, evDir(home)], { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [1, 0, 1, true, false], 'o/other\'s parallel_ceiling entry speaks for o/other alone')
})

// CLAUDE.md, Review rule: one row planted outside each new reading's window adds nothing.
test('the budget holds only its window: ticks ending past the marker span before --since add nothing; cap.max before it never sets ranAt', (t) => {
  const early = (hm, bound, fits) => [D(4, hm), 'idle-slots', null, { reason: 'hold-trickle', free: 4, settings: S(4), bound, ...(fits === undefined ? {} : { fits }) }]
  const ev = () => byTs([...budgetHeld([null, null, null, null, null]),
    early('20:00', 'memory'), early('20:20', 'memory'), early('20:40', 'memory'), // its last span ends 21:20, hours before --since
    early('22:00', 'count', true), early('22:20', 'count', true), // p57-5: the count fitting, its last span ending 23:00
    ...['x', 'y', 'z'].flatMap((s, i) => life(s, { from: D(4, `1${i}:00`), to: D(4, `1${i}:30`), c: 4, cap: CAP(9) }))])
  const home = tmpHome(t)
  emitAll(home, 'demo', ev())
  const out = scored(home, ['--since', at('00:00'), '--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 }, { capacity_max: 6 })])
  assert.deepEqual(out.budget, { admitted: 2, heldHours: { count: 0, memory: 0, cores: 0, 'memory and cores': 0 }, countHeldHours: { fits: 0, full: 0, unknown: 0 }, unboundHeldHours: 5, short: null })
  assert.equal(out.binding.constraint, 'trickle-bound', 'never budget-bound')
  assert.ok(!out.proposals.some((p) => p.rule === 'budget-count-raise'), 'nothing lifts')
  assert.equal(out.ranAt.capacity_max, 6, 'three slot-taken lines at cap.max 9 before --since are no evidence')
  // the control: the same record read from the day before counts both
  const home2 = tmpHome(t)
  emitAll(home2, 'demo', ev())
  const out2 = scored(home2, ['--since', D(4, '00:00'), '--until', at('05:00'), '--settings', writeSettings(home2, { parallel_ceiling: 4 }, { capacity_max: 6 })])
  assert.ok(out2.budget.heldHours.memory > 0, JSON.stringify(out2.budget))
  assert.ok(out2.budget.countHeldHours.fits > 0 && out2.budget.countHeldHours.fits === out2.budget.heldHours.count, JSON.stringify(out2.budget))
  assert.equal(out2.ranAt.capacity_max, 9)
})

// ---- 1b''. each kind's measured Weight beside its estimate (p53-5, ADR 0083 DfL 8 and 9) -----------------------------

// Four tasks one after another at ceiling 4 (none-clear), each with a slot-freed peak; t1 and t2 single-file, t3 and t4
// cross-cutting. `early` plants t1's own earlier Slot before --since, with a 40 GB peak; `late` its own later Slot
// after an --until of 06:00, started at another Weight (cap.weight 40 GB, 3 cores).
function weighed(home, mems, { early = false, late = false, notes = true } = {}) {
  const ev = mems.flatMap((mem, i) => life(`t${i + 1}`, { from: at(`0${i}:00`), to: at(`0${i}:50`), c: 4, cap: CAP(), peak: { mem_gb: mem, cores: 1 } }))
  if (early) ev.push(...life('t1', { from: D(4, '20:00'), to: D(4, '21:00'), c: 4, run: 't1-early', cap: CAP(), peak: { mem_gb: 40, cores: 3 } }))
  if (late) {
    ev.push(...life('t1', { from: at('07:00'), to: at('07:50'), c: 4, run: 't1-late', cap: { ...CAP(), weight: { mem_gb: 40, cores: 3 } },
      peak: { mem_gb: 40, cores: 3 } }))
  }
  emitAll(home, 'demo', byTs(ev))
  const tasks = path.join(home, 'vault', 'Work', 'Tasks')
  fs.mkdirSync(path.join(tasks, 'Archive'), { recursive: true })
  if (notes) {
    for (const [i, scope] of ['single-file', 'single-file', 'cross-cutting', 'cross-cutting'].entries()) {
      fs.writeFileSync(path.join(tasks, i === 3 ? 'Archive' : '', `t${i + 1}.md`), ['---', 'tags: [task]', 'status: done', `scope: ${scope}`, '---', '', `# t${i + 1}`, ''].join('\n'))
    }
  }
  return tasks
}

test('weights: each kind\'s measured Weight beside the estimate, and one whole step toward it per part', (t) => {
  const home = tmpHome(t)
  const tasks = weighed(home, [0.5, 0.6, 0.8, 0.9])
  const out = scored(home, ['--since', at('00:00'), '--until', at('06:00'), '--tasks-dir', tasks, '--settings', writeSettings(home, { parallel_ceiling: 4 }, { weight: W(3, 2) })])
  assert.deepEqual(out.weights.estimate, W(3, 2))
  assert.deepEqual(out.weights.measured, { mem_gb: 0.83, cores: 1, tasks: 4 })
  assert.deepEqual(out.weights.tasks.map((x) => [x.task, x.kind, x.mem_gb, x.cores, x.at]), [
    ['t1', 'single-file', 0.5, 1, Z(at('00:50'))], ['t2', 'single-file', 0.6, 1, Z(at('01:50'))],
    ['t3', 'cross-cutting', 0.8, 1, Z(at('02:50'))], ['t4', 'cross-cutting', 0.9, 1, Z(at('03:50'))]], 'an Archive note is read too')
  assert.deepEqual(out.weights.kinds, [
    { kind: 'cross-cutting', tasks: 2, measured: null, started: { mem_gb: 3, cores: 2 } },
    { kind: 'single-file', tasks: 2, measured: null, started: { mem_gb: 3, cores: 2 } }])
  assert.equal(out.weights.noNote, 0)
  assert.deepEqual([out.ranAt.weight_mem_gb, out.ranAt.weight_cores], [3, 2])
  assert.equal(out.binding.constraint, 'none-clear')
  assert.deepEqual(out.proposals.map((p) => [p.key, p.from, p.to, p.ranAt, p.rule, p.direction]), [
    ['weight_mem_gb', 3, 2, 3, 'weight-measured-lower', -1], ['weight_cores', 2, 1, 2, 'weight-measured-lower', -1]], 'one step, never 3 → 1')
  assert.match(out.proposals[0].evidence, /^measured upper quartile 0\.83 over 4 tasks \(target 1\); the estimate 3 \(built-in\)/)
  assert.ok(!has(out.flags, /^weights: /), JSON.stringify(out.flags))
  signsHold(out)
})

test('weights: a measure above the estimate raises it one step; a fractional estimate is withheld; no settings weight proposes nothing', (t) => {
  {
    const home = tmpHome(t)
    const tasks = weighed(home, [4, 5, 6, 7])
    const out = scored(home, ['--since', at('00:00'), '--until', at('06:00'), '--tasks-dir', tasks, '--settings', writeSettings(home, { parallel_ceiling: 4 }, { weight: W(3, 1, 'file:repo') })])
    assert.deepEqual(out.weights.measured, { mem_gb: 6.25, cores: 1, tasks: 4 })
    assert.deepEqual(out.proposals.map((p) => [p.key, p.from, p.to, p.rule, p.direction, p.serves, p.risks]), [
      ['weight_mem_gb', 3, 4, 'weight-measured-raise', 1, [], ['throughput']]], 'cores already at its target 1: no rule')
    signsHold(out)
  }
  {
    const home = tmpHome(t)
    const tasks = weighed(home, [0.5, 0.6, 0.8, 0.9])
    const out = scored(home, ['--since', at('00:00'), '--until', at('06:00'), '--tasks-dir', tasks, '--settings', writeSettings(home, { parallel_ceiling: 4 }, { weight: W(0.8, 1.0, 'file:repo') })])
    assert.deepEqual([out.ranAt.weight_mem_gb, out.ranAt.weight_cores], [0.8, 1], '1.0 reads 1')
    assert.deepEqual(out.proposals, [])
    assert.equal(out.withheld.length, 1)
    assert.deepEqual([out.withheld[0].key, out.withheld[0].reason], ['weight_mem_gb', 'a Tuning moves a Weight in whole GB and cores: weight_mem_gb is 0.8, edit it by hand'])
    signsHold(out)
  }
  {
    const home = tmpHome(t)
    const tasks = weighed(home, [0.5, 0.6, 0.8, 0.9], { notes: false })
    fs.writeFileSync(path.join(tasks, 't2.md'), ['---', 'tags: [task]', 'scope: single-file', '---', ''].join('\n'))
    const out = scored(home, ['--since', at('00:00'), '--until', at('06:00'), '--tasks-dir', tasks, '--settings', writeSettings(home, { parallel_ceiling: 4 })])
    assert.equal(out.weights.estimate, null)
    assert.deepEqual(out.weights.measured, { mem_gb: 0.83, cores: 1, tasks: 4 }, 'a task with no note stays in the pooled measure')
    assert.equal(out.weights.noNote, 3)
    assert.deepEqual(out.weights.kinds.map((k) => [k.kind, k.tasks]), [['single-file', 1]])
    assert.deepEqual([out.ranAt.weight_mem_gb, out.ranAt.weight_cores, out.proposals], [null, null, []])
    assert.ok(has(out.flags, /^weights: --settings carries no `weight`/), JSON.stringify(out.flags))
    assert.ok(has(out.flags, /^weights: 3 task\(s\) with a peak have no readable note \(\[\[t1\]\], \[\[t3\]\], \[\[t4\]\]\): pooled, in no kind$/))
  }
})

test('weights: rollouts.toml changed after the run began is flagged only beside a Weight rule', (t) => {
  const CHANGED = /^weights: rollouts\.toml changed after the run began: the Weights' ranAt is its value now$/
  const newer = (home) => { // a settings file written now, after every fixture's activeStart
    const f = path.join(home, 'rollouts.toml')
    fs.writeFileSync(f, 'schema = 6\n')
    return writeSettings(home, { parallel_ceiling: 4 }, { file: f, weight: W(3, 2, 'file:repo') })
  }
  {
    // no peak: no measure, no Weight rule, no flag
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs(life('a', { from: at('00:00'), to: at('02:00'), c: 4, cap: CAP() })))
    const out = scored(home, ['--until', at('03:00'), '--settings', newer(home)])
    assert.deepEqual([out.weights.measured, out.proposals.concat(out.withheld).filter((p) => p.key.startsWith('weight_'))], [null, []])
    assert.ok(!has(out.flags, CHANGED), JSON.stringify(out.flags))
  }
  {
    const home = tmpHome(t)
    const tasks = weighed(home, [0.5, 0.6, 0.8, 0.9])
    const out = scored(home, ['--since', at('00:00'), '--until', at('06:00'), '--tasks-dir', tasks, '--settings', newer(home)])
    assert.deepEqual(out.proposals.map((p) => p.key), ['weight_mem_gb', 'weight_cores'])
    assert.ok(has(out.flags, CHANGED), JSON.stringify(out.flags))
  }
})

test('weights hold only their window: a 40 GB peak before --since for a task with an in-window peak changes neither its row nor the measure; a start after --until no kind\'s `started`', (t) => {
  const run = (opts) => {
    const home = tmpHome(t)
    const tasks = weighed(home, [0.5, 0.6, 0.8, 0.9], opts)
    return scored(home, ['--since', at('00:00'), '--until', at('06:00'), '--tasks-dir', tasks, '--settings', writeSettings(home, { parallel_ceiling: 4 }, { weight: W(3, 2) })])
  }
  const [plain, planted, late] = [run({}), run({ early: true }), run({ late: true })]
  assert.deepEqual(planted.weights, plain.weights)
  assert.deepEqual(planted.weights.tasks[0], { task: 't1', kind: 'single-file', mem_gb: 0.5, cores: 1, at: Z(at('00:50')) })
  assert.deepEqual(planted.proposals.map((p) => [p.key, p.to]), plain.proposals.map((p) => [p.key, p.to]))
  assert.deepEqual(late.weights, plain.weights)
  assert.deepEqual(late.weights.kinds.map((k) => [k.kind, k.started]), [['cross-cutting', { mem_gb: 3, cores: 2 }], ['single-file', { mem_gb: 3, cores: 2 }]],
    'the latest slot-taken in the window, never t1\'s start after --until')
  {
    // the control: read past it, t1's later start is its kind's latest
    const home = tmpHome(t)
    const tasks = weighed(home, [0.5, 0.6, 0.8, 0.9], { late: true })
    const out = scored(home, ['--since', at('00:00'), '--until', at('08:00'), '--tasks-dir', tasks, '--settings', writeSettings(home, { parallel_ceiling: 4 }, { weight: W(3, 2) })])
    assert.deepEqual(out.weights.kinds.map((k) => [k.kind, k.started]), [['cross-cutting', { mem_gb: 3, cores: 2 }], ['single-file', { mem_gb: 40, cores: 3 }]])
  }
  // the control: read from the day before, the early peak is t1's highest
  const home = tmpHome(t)
  const tasks = weighed(home, [0.5, 0.6, 0.8, 0.9], { early: true })
  const out = scored(home, ['--since', D(4, '00:00'), '--until', at('06:00'), '--tasks-dir', tasks, '--settings', writeSettings(home, { parallel_ceiling: 4 }, { weight: W(3, 2) })])
  assert.deepEqual([out.weights.tasks[0].mem_gb, out.weights.tasks[0].at], [40, Z(at('00:50'))], 'one figure per task, its highest; at its latest line')
})

// ---- 1c. a run the last starts held (p28-7) ------------------------------------------------------------------

test('last-start-bound: no-Slot-open time the last starts held scores as hold-last-start and binds (p28-7)', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', trickleHeld({ reason: 'hold-last-start' }))
  const out = scored(home, ['--until', at('05:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  assert.deepEqual(out.runningTime.excludedHours, { 'hold-last-start': 1 })
  assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [['hold-last-start', Z(at('02:00')), Z(at('03:00'))]])
  assert.match(out.runningTime.excluded[0].why, /last starts .*Morning.*not Lachy's/)
  assert.equal(out.runningTime.hours, 4)
  assert.equal(out.slots.idleHours['hold-last-start'], 12, '3 free Slots x 4 running h')
  assert.equal(out.binding.constraint, 'last-start-bound')
  assert.equal(out.binding.why, 'the last starts kept Slots free 100% of the time (running time plus 1 h with no Slot open; Slot time they held: 16 h)')
  assert.ok(has(out.flags, /^last-start-bound: no rollout key moves this \(the last starts hold starts that would run past the Morning or an expected return; the night record, `nights`, reads only the Morning's holds and their fallback\)$/))
  assert.ok(has(out.flags, /^throughput: read under the last starts \(last-start-bound\): .* not at the ceiling 4$/))
  assert.ok(!has(out.flags, /^trickle-bound/))
  assert.deepEqual(out.proposals, [], 'no slot-bound raise')
  assert.deepEqual(out.withheld, [])
  assert.equal(out.thresholds.lastStartBound, 0.5)
})

test('last-start-bound controls: a marker labels 40 min at most; the Trickle outranks it; Heat binds neither', (t) => {
  const settings = (home, until = '05:00') => ['--until', at(until), '--settings', writeSettings(home, { parallel_ceiling: 4 })]
  {
    const home = tmpHome(t)
    emitAll(home, 'demo', trickleHeld({ reason: 'hold-last-start', drop: true }))
    const out = scored(home, settings(home))
    assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [
      ['hold-last-start', Z(at('02:00')), Z(at('02:40'))], ['idle', Z(at('02:40')), Z(at('03:00'))]], 'a silent lead past the span reads idle')
  }
  {
    // the Trickle held a Slot free 00:00-02:00 and the last starts 02:00-04:00: both rules hold at 50%, the Trickle first
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs([
      ...life('a', { from: at('00:00'), to: at('04:00'), c: 4 }),
      ...ticks(0, 120, 'hold-trickle', 3, 4), ...ticks(120, 240, 'hold-last-start', 3, 4),
    ]))
    const out = scored(home, settings(home, '04:00'))
    assert.deepEqual(out.slots.idleHours, { 'hold-last-start': 6, 'hold-trickle': 6 })
    assert.equal(out.binding.constraint, 'trickle-bound')
    assert.ok(!has(out.flags, /^last-start-bound/))
  }
  {
    const home = tmpHome(t)
    emitAll(home, 'demo', trickleHeld({ reason: 'hold-heat' }))
    const out = scored(home, settings(home))
    assert.ok(!['trickle-bound', 'last-start-bound'].includes(out.binding.constraint), out.binding.constraint)
    assert.ok(!has(out.flags, /^last-start-bound/))
  }
  {
    // a run the last starts alone held with no Slot ever open: the trickle-bound path, read as last-start-bound (the
    // header's Running time)
    const home = tmpHome(t)
    emitAll(home, 'demo', ticks(0, 60, 'hold-last-start', 4, 4))
    const out = scored(home, settings(home, '01:00'))
    assert.equal(out.runningTime.hours, 0)
    assert.deepEqual(out.runningTime.excludedHours, { 'hold-last-start': 1 })
    assert.equal(out.throughput, null)
    assert.equal(out.binding.constraint, 'last-start-bound')
    assert.ok(!has(out.flags, /^trickle-bound/))
  }
})

// ---- 1d. the nights (p28-7) -------------------------------------------------------------------------------------

// Two records, demo (scored) and other, Mon 2026-10-05 and Tue 2026-10-06, the Morning 09:00. Night 1: markers in
// both (demo's at 05:00, other's at 07:00); c1 (3 runs, 110 min) and c2 (1 run) held; f1 (1 run, taken 06:30) a
// fallback overrun, u1 (3 runs, 25 min, taken 08:00) an underestimate, x1 (no history, taken 08:00) unchecked, and in
// other d1 (3 runs, 25 min) taken at 05:00, before other's marker: unchecked. Night 2: demo's marker only. Wed's marker
// (written Tue 10:00) is outside the window; other's Sunday night (no demo marker) is not demo's.
const M1 = at('09:00')
const M2 = D(6, '09:00')
const ran = (ts, task, S, history, usual, r) => [ts, 'ran-past-morning', task, { morning: M1, slotTakenAt: Z(S), scope: 'single-file', history, ...(usual ? { usualMinutes: usual } : {}) }, r]
function twoNights(extra = []) {
  return byTs([
    [at('05:00'), 'away-night', null, { morning: M1 }],
    [at('07:00'), 'away-night', null, { morning: M1 }, 'other'],
    [at('07:30'), 'last-start-held', 'c1', { morning: M1, scope: 'cross-cutting', history: 3, usualMinutes: 110 }],
    [at('07:30'), 'last-start-held', 'c2', { morning: M1, scope: 'read-only', history: 1 }],
    ran(at('09:20'), 'f1', at('06:30'), 1),
    ran(at('09:21'), 'u1', at('08:00'), 3, 25),
    ran(at('09:22'), 'x1', at('08:00'), 0),
    ran(at('09:23'), 'd1', at('05:00'), 3, 25, 'other'),
    [D(6, '05:00'), 'away-night', null, { morning: M2 }],
    [D(6, '10:00'), 'away-night', null, { morning: D(7, '09:00') }],
    [D(4, '07:00'), 'away-night', null, { morning: D(4, '09:00') }, 'other'],
    [D(4, '07:30'), 'last-start-held', 'o1', { morning: D(4, '09:00'), scope: 'cross-cutting', history: 0 }, 'other'],
    ...extra,
  ])
}

test('the nights: per night held and ran past, fallback overruns told from underestimates (p28-7)', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', twoNights())
  const out = scored(home, ['--since', D(4, '00:00'), '--until', D(6, '12:00')])
  const n = out.nights
  assert.deepEqual(n.nights.map((x) => x.morning), [Z(M1), Z(M2)], 'Wed\'s Morning is outside the window, Sunday\'s not demo\'s')
  const [a, b] = n.nights
  assert.equal(typeof a.host, 'string')
  assert.deepEqual([a.marked, a.rollouts, a.held, a.heldBy, a.ranPast, a.ranPastBy],
    [true, ['demo', 'other'], 2, { fallback: 1, history: 1 }, 4, { fallback: 1, underestimate: 1, unchecked: 2 }])
  assert.deepEqual(a.heldTasks, [
    { rollout: 'demo', task: 'c1', scope: 'cross-cutting', history: 3, usualMinutes: 110 },
    { rollout: 'demo', task: 'c2', scope: 'read-only', history: 1, usualMinutes: null }])
  assert.deepEqual(a.ranPastTasks.map((e) => [e.rollout, e.task, e.class, e.ranAtLeastMinutes, e.slotTakenAt]), [
    ['demo', 'f1', 'fallback', 150, Z(at('06:30'))], ['demo', 'u1', 'underestimate', 60, Z(at('08:00'))],
    ['demo', 'x1', 'unchecked', 60, Z(at('08:00'))], ['other', 'd1', 'unchecked', 240, Z(at('05:00'))]])
  assert.deepEqual([b.marked, b.rollouts, b.held, b.ranPast], [true, ['demo'], 0, 0], 'night 2: a zero-hold night')
  assert.deepEqual(n.totals, { nights: 2, zeroHold: 1, held: 2, ranPast: 4, fallback: 1, underestimate: 1, unchecked: 2 })
  assert.deepEqual(n.suggest, [], 'one fallback overrun, one night above the Trickle: nothing suggested')
  assert.ok(has(n.flags, /^nights: no slot-taken cap by day in the window: the Trickle is read as the built-in 2$/), JSON.stringify(n.flags))
  assert.ok(!has(out.flags, /^nights/), 'the nights\' flags stay in their block')
  assert.ok(!['last-start-bound'].includes(out.binding.constraint))
})

test('the nights: a second fallback overrun suggests a longer fallback, two nights above the Trickle a higher one', (t) => {
  const home = tmpHome(t)
  const cap = (hm, task, away, n) => [at(hm), 'slot-taken', task, { settings: S(4), cap: { away, n, file: 'fresh' } }]
  emitAll(home, 'demo', twoNights([
    ran(at('09:24'), 'f2', at('06:45'), 2),
    ran(D(6, '09:30'), 'g1', D(6, '08:00'), 3, 30), ran(D(6, '09:31'), 'g2', D(6, '08:00'), 3, 30),
    ran(D(6, '09:32'), 'g3', D(6, '08:00'), 3, 30),
    ran(at('09:40'), 'f1', at('06:30'), 1, undefined, 'other'), // f1 carried to other: counted once
    cap('01:00', 's9', false, 3), cap('02:00', 's8', false, 2), cap('03:00', 's7', true, 4),
  ].map((e) => (e[2] && e[2][0] === 'g' ? [e[0], e[1], e[2], { ...e[3], morning: M2 }, e[4]] : e))))
  const out = scored(home, ['--since', D(4, '00:00'), '--until', D(6, '12:00')])
  const n = out.nights
  assert.deepEqual(n.totals, { nights: 2, zeroHold: 0, held: 2, ranPast: 8, fallback: 2, underestimate: 4, unchecked: 2 })
  assert.ok(has(n.flags, /^nights: \[\[f1\]\]'s ran-past-morning line for the Morning 2026-10-05T09:00:00\.000Z repeats in \[\[other\]\]: counted once$/), JSON.stringify(n.flags))
  assert.ok(!has(n.flags, /built-in/), 'the day\'s Trickle is read from slot-taken\'s cap')
  assert.deepEqual(n.suggest.map((s) => s.rule), ['last-start-fallback-raise', 'trickle-raise'])
  const [f, tr] = n.suggest
  assert.deepEqual([f.key, f.fromHours, f.toHours], ['LAST_START_FALLBACK', 2, 3])
  assert.match(f.where, /reconcile-rollout\.py \(a code change: file a Thread Skill task\)$/)
  assert.match(f.evidence, /^2 fallback overrun\(s\) .*the longest ran at least 150 min \(\[\[f1\]\], \[\[f2\]\]\)$/)
  assert.deepEqual([tr.key, tr.from, tr.to], ['trickle', 2, 5], 'the latest by-day cap is 2; night 1 ran 5 past the Morning')
  assert.match(tr.trade, /Lachy decides \(Chorus ADR 0104 d2\)$/)
  assert.deepEqual(out.proposals.filter((p) => /trickle|LAST_START/.test(p.key)), [], 'never a tune.py proposal')
})

test('the nights: a Capacity cap (by: capacity, p36-7) is never read as the Trickle; only one in the window counts', (t) => {
  const cap = (ts, task, c) => [ts, 'slot-taken', task, { settings: S(4), cap: { file: 'fresh', ...c } }]
  const above = [ran(at('09:24'), 'f2', at('06:45'), 2), ran(D(6, '09:30'), 'g1', D(6, '08:00'), 3, 30),
    ran(D(6, '09:31'), 'g2', D(6, '08:00'), 3, 30), ran(D(6, '09:32'), 'g3', D(6, '08:00'), 3, 30)]
  const nightsOf = (home, extra) => {
    emitAll(home, 'demo', twoNights([...above, ...extra].map((e) => (e[2] && e[2][0] === 'g' ? [e[0], e[1], e[2], { ...e[3], morning: M2 }, e[4]] : e))))
    return scored(home, ['--since', D(4, '00:00'), '--until', D(6, '12:00')]).nights
  }
  {
    // the Trickle's caps as before, then a later in-window Capacity cap of 5: N is still the latest Trickle cap, 2
    const n = nightsOf(tmpHome(t), [cap(at('01:00'), 's9', { away: false, n: 3 }), cap(at('02:00'), 's8', { away: false, n: 2 }),
      cap(at('04:00'), 's6', { away: false, n: 5, by: 'capacity' })])
    const tr = n.suggest.find((s) => s.rule === 'trickle-raise')
    assert.deepEqual([tr.from, tr.to], [2, 5], 'the Capacity\'s 5 is never the day\'s Trickle')
    assert.ok(!has(n.flags, /Capacity/), JSON.stringify(n.flags))
  }
  {
    // only Capacity caps by day in the window, and a Trickle cap stamped after --until (the window rule): no
    // trickle-raise, and the flag says why
    const n = nightsOf(tmpHome(t), [cap(at('01:00'), 's9', { away: false, n: 4, by: 'capacity' }),
      cap(D(6, '13:00'), 's5', { away: false, n: 1 })])
    assert.deepEqual(n.suggest.map((s) => s.rule), ['last-start-fallback-raise'], 'no Trickle to raise')
    assert.ok(has(n.flags, /^nights: the day's cap was the Capacity \(by: capacity\) in the window: no Trickle to raise$/), JSON.stringify(n.flags))
    assert.ok(!has(n.flags, /built-in/), 'the Trickle cap after --until adds nothing, and the built-in is not read')
  }
  for (const [label, ts] of [['after --until', D(6, '13:00')], ['before --since', D(3, '23:00')]]) {
    // no cap by day in the window, and one Capacity cap stamped outside it (the window rule, CLAUDE.md rule 2): it adds
    // nothing, so the built-in Trickle is read and the trickle-raise still fires
    const n = nightsOf(tmpHome(t), [cap(ts, 's4', { away: false, n: 6, by: 'capacity' })])
    assert.ok(has(n.flags, /^nights: no slot-taken cap by day in the window: the Trickle is read as the built-in 2$/),
      `${label}: ${JSON.stringify(n.flags)}`)
    const tr = n.suggest.find((s) => s.rule === 'trickle-raise')
    assert.ok(tr, `${label}: the trickle-raise still fires`)
    assert.deepEqual([tr.from, tr.to], [2, 5], `${label}: from the built-in 2`)
    assert.ok(!has(n.flags, /the day's cap was the Capacity/), `${label}: the out-of-window Capacity cap is never read`)
  }
})

test('night_record: unmarked, unreadable, history without usualMinutes and other-host lines; a pure function', (t) => {
  const home = tmpHome(t)
  const line = (ts, kind, task, f, host = 'h1') => [ms(ts), 0, { ts: Z(ts), kind, task, host, ...f }]
  const records = {
    a: [
      line(at('07:00'), 'away-night', null, { morning: M1 }),
      line(at('09:10'), 'ran-past-morning', 'h3', { morning: M1, slotTakenAt: Z(at('08:00')), scope: 'x', history: 3 }),
      line(at('09:11'), 'ran-past-morning', 'bad', { morning: M1, slotTakenAt: 'never', scope: 'x', history: 0 }),
      line(at('09:12'), 'last-start-held', 'nm', { morning: M2, scope: 'x', history: 0 }),
      line(at('07:00'), 'away-night', null, { morning: M1 }, 'h2'),
    ],
  }
  const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("s", sys.argv[1])',
    's = importlib.util.module_from_spec(spec); spec.loader.exec_module(s)',
    'recs = {k: [tuple(x) for x in v] for k, v in json.loads(sys.argv[2]).items()}',
    'a = s.night_record(recs, int(sys.argv[3]), int(sys.argv[4]))',
    'b = s.night_record(recs, int(sys.argv[3]), int(sys.argv[4]))',
    'assert a == b',
    'print(json.dumps(a))'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, SCORE, JSON.stringify(records), String(ms(D(4, '00:00'))), String(ms(D(6, '12:00')))],
    { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(r.status, 0, r.stderr)
  const n = JSON.parse(r.stdout)
  assert.deepEqual(n.nights.map((x) => [x.morning, x.host, x.marked, x.held, x.ranPast]), [
    [Z(M1), 'h1', true, 0, 1], [Z(M1), 'h2', true, 0, 0], [Z(M2), 'h1', false, 1, 0]], 'a night per (host, morning)')
  assert.equal(n.nights[0].ranPastTasks[0].class, 'unchecked')
  assert.ok(has(n.flags, /^nights: \[\[h3\]\]'s ran-past-morning line in \[\[a\]\] reads 3 past runs and no usualMinutes: unchecked$/), JSON.stringify(n.flags))
  assert.ok(has(n.flags, /^nights: \[\[bad\]\]'s ran-past-morning line in \[\[a\]\] has no readable slotTakenAt: skipped$/))
  assert.ok(has(n.flags, /^nights: the Morning 2026-10-06T09:00:00\.000Z has held or ran-past lines and no away-night marker$/))
  assert.deepEqual(n.totals, { nights: 2, zeroHold: 1, held: 1, ranPast: 1, fallback: 0, underestimate: 0, unchecked: 1 })
  const empty = spawnSync('python3', ['-B', '-c', body, SCORE, '{}', '0', '1'], { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.deepEqual(JSON.parse(empty.stdout), { nights: [], totals: { nights: 0, zeroHold: 0, held: 0, ranPast: 0, fallback: 0, underestimate: 0, unchecked: 0 }, flags: [], suggest: [] })
})

// ---- 2. a lane-bound run ------------------------------------------------------------------------------------

// Ceiling 4. Six tasks, each holding the lane 1.5 h back to back from 01:00 to 10:00; the ready -> lane waits climb
// 0, 30, 60, 120, 180, 240 min. Slots carry 15 of 40 Slot-hours.
test('lane-bound: the lane is the binding constraint and no key is proposed', (t) => {
  const home = tmpHome(t)
  const spec = [['t1', '00:00', '01:00', '01:00', '02:30'], ['t2', '00:00', '02:00', '02:30', '04:00'], ['t3', '00:00', '03:00', '04:00', '05:30'],
    ['t4', '00:00', '03:30', '05:30', '07:00'], ['t5', '01:00', '04:00', '07:00', '08:30'], ['t6', '02:00', '04:30', '08:30', '10:00']]
  emitAll(home, 'demo', byTs(spec.flatMap(([s, a, b, l1, l2]) => life(s, { from: at(a), to: at(b), c: 4, lane: [at(l1), at(l2)] }))))
  const out = scored(home, ['--until', at('10:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  assert.equal(out.runningTime.hours, 10)
  assert.equal(out.lane.busyShare, 0.9)
  assert.deepEqual(out.lane.waitsMinutes, [0, 30, 60, 120, 180, 240])
  assert.equal(out.lane.waitFirstThirdMean, 15)
  assert.equal(out.lane.waitLastThirdMean, 210)
  assert.equal(out.lane.waitsClimbing, true)
  assert.equal(out.slots.utilisation, 0.375)
  assert.equal(out.binding.constraint, 'lane-bound')
  assert.deepEqual(out.proposals, [])
  assert.deepEqual(out.withheld, [])
  assert.ok(has(out.flags, /no key moves this/))
  assert.equal(out.throughput, 0.6)
  assert.deepEqual([out.guardrails.throughput.tasks, out.guardrails.throughput.allowanceHours, out.guardrails.throughput.breached], [6, 9, true],
    '10 running h against 1.5 h for each of 6 tasks')
})

// Ceiling 2, Slots full 00:00-10:00 and the lane held 03:00-10:00 (70% of running time, waits flat): Slot-bound,
// and the raise is shown but withheld, because the extra Slot's work would queue on the lane.
test('slot-bound with the lane 60-80% busy: the raise is withheld with the lane\'s share, never silently dropped', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([
    ...life('a', { from: at('00:00'), to: at('03:00'), c: 2, lane: [at('03:00'), at('06:00')] }),
    ...life('b', { from: at('00:00'), to: at('06:00'), c: 2, lane: [at('06:00'), at('10:00')] }),
    ...life('c', { from: at('03:00'), to: at('10:00'), c: 2, merged: false }),
    ...life('d', { from: at('06:00'), to: at('10:00'), c: 2, merged: false }),
  ]))
  const out = scored(home, ['--until', at('10:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  assert.equal(out.runningTime.hours, 10)
  assert.equal(out.lane.busyShare, 0.7)
  assert.equal(out.lane.waitsClimbing, false)
  assert.equal(out.binding.constraint, 'slot-bound')
  assert.deepEqual(out.proposals, [])
  assert.equal(out.withheld.length, 1)
  const [w] = out.withheld
  assert.deepEqual([w.key, w.from, w.to, w.ranAt, w.rule, w.direction], ['parallel_ceiling', 2, 3, 2, 'slot-bound-raise', 1])
  assert.equal(w.reason, 'lane 70% busy, at or above 60%: a raise would queue on the Integration lane')
  signsHold(out)
})

// ---- 2b. a stuck lane (p57-3) --------------------------------------------------------------------------------

// A lane-only stretch counts as running for LANE_ONLY_CAP (2 h) of each holding; the rest is excluded as
// lane-only-over-cap. The stuck lane reads that excluded time back where the record shows a live lead (outside
// ledger.py's absent-lead silences and every recorded stop), for the Binding rule and the raise's lane hold alone.
const clock = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const minute = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))
// The lead's heartbeat: a lead-entry every 20 minutes, from..to included.
const beats = (from, to) => Array.from({ length: (minute(to) - minute(from)) / 20 + 1 }, (_, i) => [at(clock(minute(from) + 20 * i)), 'lead-entry', null, { by: 'heartbeat' }])
// A Slot with no Integration of its own: from..to, ready at its end.
const slotOnly = (slug, from, to, c = 4) => life(slug, { from, to, c, merged: false })
// A lane holding from..to, freed with `release` (none: still held), and its merged line on a merge.
const holding = (slug, from, to, release) => [[from, 'lane-taken', slug, {}],
  ...(release ? [[to, 'lane-freed', slug, { release, path: 'lead', triggers: [], conflict: false }]] : []),
  ...(release === 'merge' ? [[to, 'merged', slug, { pr: 7 }]] : [])]
const setAside = (slug, ts) => [ts, 'set-aside', slug, { stage: 'integrate', reasonClass: 'merge-task' }]
const ciJob = (slug, ts, job, seconds) => [ts, 'ci-headroom', slug, { repo: 'o/r', pr: 7, job, seconds, conclusion: seconds === null ? null : 'success', timeoutMinutes: 60, limitSource: 'workflow' }]
const marker = (ts, c = 4) => [ts, 'idle-slots', null, { reason: 'dependency', free: c, settings: S(c) }]
// A dead lead found late: an inferred stop written at `written` for `since`, and the watchdog's entry beside it.
const deadLead = (since, written) => [[written, 'stopped', null, { cause: 'dead-lead', inferred: true, calls: [], at: since }],
  [written, 'lead-entry', null, { by: 'watchdog', stop: 'dead-lead' }]]

// Ceiling 4. Slots a and b 00:00-03:00, then the lane alone: a 03:00-07:00, b 07:00-11:00, a 11:00-17:00, each set
// aside at its end. Running: 3 h of Slots + 2 h of each holding = 9 h; 8 h past the cap.
const stuckRun = (lead = true) => byTs([
  ...slotOnly('a', at('00:00'), at('03:00')), ...slotOnly('b', at('00:00'), at('03:00')),
  ...holding('a', at('03:00'), at('07:00'), 'set-aside'), setAside('a', at('07:00')),
  ...holding('b', at('07:00'), at('11:00'), 'set-aside'), setAside('b', at('11:00')),
  ...holding('a', at('11:00'), at('17:00'), 'set-aside'), setAside('a', at('17:00')),
  ...(lead ? beats('03:20', '16:40') : []),
])
const STUCK_WHY = 'lane held 82% of running time with the 8 h it stood past the 2 h lane-only cap under a live lead counted (67% without); '
  + '[[a]]\'s Integration stood 6 h of it over 2 holdings, set aside as merge-task'

test('a stuck lane under a live lead reads lane-bound; with no lead line the same stretch still does not count (p57-3)', (t) => {
  const run = (lead) => {
    const home = tmpHome(t)
    emitAll(home, 'demo', stuckRun(lead))
    return scored(home, ['--until', at('17:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  }
  const out = run(true)
  assert.equal(out.binding.constraint, 'lane-bound')
  assert.equal(out.binding.why, STUCK_WHY)
  assert.deepEqual([out.runningTime.hours, out.runningTime.excludedHours['lane-only-over-cap'], out.lane.busyShare, out.throughput], [9, 8, 0.6667, 0],
    'running time, the cap\'s cut, the busy share and Throughput are as with no stuck lane')
  assert.deepEqual([out.lane.stuckHours, out.lane.stuckShare], [8, 0.8235])
  assert.deepEqual(out.lane.stuck, { task: 'a', hours: 6, holdings: 2, check: 'set aside as merge-task' })
  assert.ok(has(out.flags, /no key moves this/))
  assert.deepEqual(out.proposals, [])
  // the control: the same record with no lead line reads as before p57-3
  const bare = run(false)
  assert.equal(bare.binding.constraint, 'none-clear')
  assert.deepEqual([bare.runningTime.hours, bare.runningTime.excludedHours['lane-only-over-cap']], [9, 8])
  assert.deepEqual([bare.lane.stuckHours, bare.lane.stuckShare, bare.lane.stuck], [0, null, null])
})

// The base of the two tests below: Slot a 00:00-01:00, then a holds the lane alone from 01:00 (to 13:00 when freed).
// Running 3 h (the Slot and 2 h of the holding), the lane busy 2 h of it, 10 h past the cap.
const stuckBase = (release, extra = []) => byTs([...slotOnly('a', at('00:00'), at('01:00')), ...holding('a', at('01:00'), at('13:00'), release), ...extra])
const liveBase = (extra = []) => stuckBase('set-aside', [setAside('a', at('13:00')), ...beats('01:20', '12:40'), ...extra])
const stuckScore = (t, events, args = ['--until', at('13:00')]) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', events)
  return scored(home, [...args, '--settings', writeSettings(home, { parallel_ceiling: 4 })])
}

test('a stuck lane counts only the part a live lead stood through: a silence and a recorded stop are out, a CI job is in', (t) => {
  const rows = [
    ['the lead dies at 04:00', stuckBase('set-aside', [setAside('a', at('13:00')), ...beats('01:20', '04:00')]), 1, 0.75, 'none-clear', 'set aside as merge-task'],
    ['a dead lead recorded 05:00-09:00', stuckBase('set-aside', [setAside('a', at('13:00')), ...beats('01:20', '05:00'), ...beats('09:20', '12:40'), ...deadLead(at('05:00'), at('09:00'))]),
      6, 0.8889, 'lane-bound', 'set aside as merge-task'],
    ['no heartbeat, a 12 h CI job', stuckBase('merge', [ciJob('a', at('13:00'), 'alpine', 43200)]), 10, 0.9231, 'lane-bound', 'the check alpine (720 min)'],
  ]
  for (const [name, events, stuck, share, constraint, check] of rows) {
    const out = stuckScore(t, events)
    assert.deepEqual([out.runningTime.hours, out.lane.busyShare, out.lane.stuckHours, out.lane.stuckShare, out.binding.constraint, out.lane.stuck.check],
      [3, 0.6667, stuck, share, constraint, check], name)
  }
})

// CLAUDE.md's review rule: the stuck lane holds only time inside [since, until], and no line after --until bounds it.
test('a stuck lane holds only time in the window: none before --since, none after --until, and no line after --until is read', (t) => {
  // (a) the whole stretch is before --since
  const before = stuckScore(t, liveBase(slotOnly('b', D(6, '00:00'), D(6, '01:00'))), ['--since', D(6, '00:00'), '--until', D(6, '01:00')])
  assert.deepEqual([before.runningTime.hours, before.lane.stuckHours, before.lane.stuckShare], [1, 0, null], 'a stretch before --since adds nothing')
  // (b) --since inside the stretch, after the capped 2 h: no running time, and the lane held all of what stood
  const inside = stuckScore(t, liveBase(), ['--since', at('09:00'), '--until', at('13:00')])
  assert.deepEqual([inside.runningTime.hours, inside.lane.busyShare, inside.lane.stuckHours, inside.lane.stuckShare, inside.throughput], [0, null, 4, 1, null])
  assert.equal(inside.binding.constraint, 'lane-bound')
  assert.equal(inside.binding.why, 'lane held 100% of running time with the 4 h it stood past the 2 h lane-only cap under a live lead counted (no running time without); '
    + '[[a]]\'s Integration stood 4 h of it over 1 holding, set aside as merge-task')
  assert.ok(has(inside.flags, /^zero running time: Throughput is null$/) && has(inside.flags, /no key moves this/), JSON.stringify(inside.flags))
  assert.deepEqual([inside.proposals, inside.withheld], [[], []])
  // (c) a dead lead from 07:40, written at 09:00: read at --until 09:00, never at --until 08:00
  const late = stuckBase(null, [...beats('01:20', '07:40'), marker(at('08:00')), ...deadLead(at('07:40'), at('09:00'))])
  const cut = stuckScore(t, late, ['--until', at('08:00')])
  assert.deepEqual([cut.runningTime.excludedHours['lane-only-over-cap'], cut.lane.stuckHours, cut.lane.stuckShare, cut.lane.stuck.check],
    [5, 5, 0.875, 'still held at the last line read'], 'the stop written after --until is not read')
  assert.equal(stuckScore(t, late, ['--until', at('09:00')]).lane.stuckHours, 4.667, 'the control: read, the stop takes 07:40-08:00 out')
})

// Ceiling 1: Slot a 00:00-06:00 (full 75% of 8 running h), then the lane alone 06:00-18:00. The lane is 25% busy by
// running time and 67% with the 10 h it stood: the raise's lane hold reads the second, and says so.
test('the raise\'s lane hold reads the lane share with the stuck time, and its reason and evidence say so', (t) => {
  const run = (lead) => {
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs([...slotOnly('a', at('00:00'), at('06:00'), 1), ...holding('a', at('06:00'), at('18:00'), 'set-aside'), setAside('a', at('18:00')),
      ...(lead ? beats('06:20', '17:40') : [])]))
    return scored(home, ['--until', at('18:00'), '--settings', writeSettings(home, { parallel_ceiling: 1 })])
  }
  const out = run(true)
  assert.deepEqual([out.binding.constraint, out.lane.busyShare, out.lane.stuckHours, out.lane.stuckShare], ['slot-bound', 0.25, 10, 0.6667])
  assert.deepEqual(out.proposals, [])
  assert.equal(out.withheld.length, 1)
  const [w] = out.withheld
  assert.deepEqual([w.key, w.from, w.to, w.ranAt, w.rule], ['parallel_ceiling', 1, 2, 1, 'slot-bound-raise'])
  assert.equal(w.reason, 'lane 25% busy, 67% with the 10 h it stood past the 2 h lane-only cap under a live lead counted, at or above 60%: a raise would queue on the Integration lane')
  assert.equal(w.evidence, 'Slot-bound: Slots full 75% of 8.0 running h at ceiling 1; lane 25% busy, 67% with the 10 h it stood past the 2 h lane-only cap under a live lead counted (ran at 1)')
  signsHold(out)
  const bare = run(false)
  assert.deepEqual(bare.withheld, [])
  assert.equal(bare.proposals.length, 1)
  assert.equal(bare.proposals[0].evidence, 'Slot-bound: Slots full 75% of 8.0 running h at ceiling 1; lane 25% busy (ran at 1)')
  signsHold(bare)
})

// _stuck_check() reads what pair() kept (the holdings and their `open` key, the set-asides, the ci-headroom jobs) and
// nothing else, so its forms are read there, in one python process: a lane holds [[a]] from 01:00, to 13:00 when freed.
// The first test of this section and the window test's (b) pin the why that carries the check, end to end.
test('a stuck lane\'s check names what its Integration waited on: eight forms', (t) => {
  const held = (release, extra = []) => byTs([...holding('a', at('01:00'), at('13:00'), release), ...extra])
  const rows = [
    [held('set-aside', [setAside('a', at('13:00'))]), 'set aside as merge-task'],
    [held('set-aside'), 'set aside, no cause recorded'],
    [held('merge', [ciJob('a', at('12:59'), 'alpine', 5400), ciJob('a', at('12:59'), 'lint', 60)]), 'the check alpine (90 min)'],
    [held('merge', [ciJob('a', at('12:59'), 'lint', 60), ciJob('a', at('12:59'), 'alpine', null)]), 'the check alpine (never started or never finished)'],
    [held('merge'), 'merged, no check recorded'],
    ...['reject', 'halt', 'origin'].map((release) => [held(release), `no check recorded (released by ${release})`]),
    [held(null), 'still held at the last line read'],
    [held(null, holding('b', at('13:00'))), 'no check recorded (its holding ended with no recorded release)'],
  ]
  const records = rows.map(([events]) => events.map(([ts, kind, task, f], n) => [ms(ts), n, { ts: Z(ts), kind, task, ...f }]))
  const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("s", sys.argv[1])',
    's = importlib.util.module_from_spec(spec); spec.loader.exec_module(s)',
    'out = []',
    'for lines in json.loads(sys.argv[2]):',
    '    sc = s.Score(None)',
    '    sc.pair([tuple(x) for x in lines], int(sys.argv[3]))',
    '    out.append(sc._stuck_check(sc.holdings[0]))',
    'print(json.dumps(out))'].join('\n')
  const home = tmpHome(t)
  const r = spawnSync('python3', ['-B', '-c', body, SCORE, JSON.stringify(records), String(ms(at('13:00')))], { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), rows.map(([, check]) => check))
})

// The stuck lane reads the ledger kinds through ledger.py, loaded by path only when a stretch ran past the cap. A copy
// of score.py with no ledger.py beside it scores as with no stuck lane, flagged, never a crash.
test('ledger.py absent: the stuck lane is flagged and counts nothing', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', stuckRun())
  const plugin = path.join(home, 'plugin', 'skills')
  for (const [from, to] of [[SCORE, path.join(plugin, 'reflect', 'scripts', 'score.py')], [RUN_RECORD, path.join(plugin, '_shared', 'scripts', 'run_record.py')]]) {
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(from, to)
  }
  const r = spawnSync('python3', ['-B', path.join(plugin, 'reflect', 'scripts', 'score.py'), '--rollout', 'demo', '--until', at('17:00')], { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.ok(has(out.flags, /^stuck lane: ledger\.py did not load \(FileNotFoundError: .*\): no lane-only stretch past the cap is counted$/), JSON.stringify(out.flags))
  assert.deepEqual([out.lane.stuckHours, out.lane.stuckShare, out.lane.stuck, out.binding.constraint, out.runningTime.hours], [0, null, null, 'none-clear', 9])
})

// ---- 3. direction and cause -------------------------------------------------------------------------------------

test('(a) rollouts.toml edited after the run started, already past the evidence: withheld', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  const toml = writeToml(home, at('01:00'))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 5 }, { file: toml })])
  assert.equal(out.binding.constraint, 'slot-bound')
  assert.deepEqual(out.proposals, [])
  assert.equal(out.withheld.length, 1)
  const [w] = out.withheld
  assert.deepEqual([w.key, w.from, w.to, w.ranAt], ['parallel_ceiling', 5, 4, 3])
  assert.equal(w.ranAtCause, 'rollouts.toml was edited after the run started')
  assert.equal(w.reason, 'rollouts.toml already at 5, at or past this run\'s evidence (ran at 3 → 4); rollouts.toml was edited after the run started')
  signsHold(out)
})

test('(b) a rollout-note override (ran at 5, rollouts.toml at 3 since before scheduling): proposed 3 → 6', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(5)))
  const toml = writeToml(home, '2026-10-01T00:00:00Z')
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 }, { file: toml }), '--note', writeNote(home, { parallel_ceiling: 5, captured: '2026-10-04' })])
  assert.equal(out.withheld.length, 0)
  const [p] = out.proposals
  assert.deepEqual([p.key, p.from, p.to, p.ranAt, p.direction], ['parallel_ceiling', 3, 6, 5, 1])
  assert.equal(p.ranAtCause, 'ran at 5 by a rollout-note override; rollouts.toml has said 3 since before this rollout was scheduled')
  signsHold(out)
})

test('(c) a mid-run ceiling change: ran at the time-weighted value, flagged with the split', (t) => {
  const home = tmpHome(t)
  // ceiling 3 from 00:00 (three Slots to 07:00), then 5 from 07:00 (five Slots to 10:00)
  const ev = []
  for (const s of ['a', 'b', 'c']) ev.push(...life(s, { from: at('00:00'), to: at('07:00'), c: 3, lane: [at('07:00'), at('07:00')] }))
  for (const s of ['d', 'e', 'f', 'g', 'h']) ev.push(...life(s, { from: at('07:00'), to: at('10:00'), c: 5, merged: false }))
  emitAll(home, 'demo', byTs(ev))
  const out = scored(home, ['--until', at('10:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.equal(out.runningTime.hours, 10)
  assert.equal(out.slots.ceiling, 3, '7 h at 3 against 3 h at 5')
  assert.deepEqual(out.slots.ceilingSteps, [{ at: Z(at('00:00')), value: 3 }, { at: Z(at('07:00')), value: 5 }], 'the changes only')
  assert.ok(has(out.flags, new RegExp(`^ceiling changed mid-window 3 → 5 at ${Z(at('07:00')).replace(/\./g, '\\.')} \\(a note or task override\\): split with --since/--until$`)))
  const [p] = out.proposals
  assert.deepEqual([p.from, p.to, p.ranAt, p.ranAtCause], [3, 4, 3, null])
  signsHold(out)
})

test('(c) the ran-at value differs from rollouts.toml after a mid-run change: the cause names the change', (t) => {
  const home = tmpHome(t)
  const ev = []
  for (const s of ['a', 'b', 'c']) ev.push(...life(s, { from: at('00:00'), to: at('07:00'), c: 3, lane: [at('07:00'), at('07:00')] }))
  for (const s of ['d', 'e', 'f', 'g', 'h']) ev.push(...life(s, { from: at('07:00'), to: at('10:00'), c: 5, merged: false }))
  emitAll(home, 'demo', byTs(ev))
  const out = scored(home, ['--until', at('10:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  const [p] = out.proposals
  assert.deepEqual([p.from, p.to, p.ranAt], [2, 4, 3])
  assert.equal(p.ranAtCause, `changed mid-window 3 → 5 at ${Z(at('07:00'))} (a note or task override)`)
})

test('(d) a prior Tuning already moved the key: withheld with its id', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  emitAll(home, 'older-run', [[at('02:00'), 'tuning', null, {
    id: 't-prior', repo: 'o/r', window: { since: D(4, '00:00'), until: D(4, '10:00'), activeStart: D(4, '00:00'), activeEnd: D(4, '09:00'), partial: false },
    scores: { throughput: 1, runningHours: 9, merges: 9, tokensPerMerge: null, setAsideRate: 0, conflictRate: 0, quotaStalls: 0, handsOffRate: 1, quality: null, reviewChurn: null },
    applied: [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'Slot-bound', agreeing: 0 }],
  }]])
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  const [w] = out.withheld
  assert.deepEqual([w.from, w.to, w.ranAt, w.agreeing], [4, 4, 3, 1])
  assert.equal(w.ranAtCause, `Tuning t-prior moved it on ${Z(at('02:00'))}`)
  assert.equal(w.reason, `rollouts.toml already at 4, at or past this run's evidence (ran at 3 → 4); Tuning t-prior moved it on ${Z(at('02:00'))}`)
  assert.deepEqual(out.proposals, [])
})

test('(e) rollouts.toml changed between the captured day and the first Slot: the cause is unclear', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(5)))
  const toml = writeToml(home, D(4, '12:00')) // after captured 2026-10-04's Melbourne midnight (03T14:00Z), before Mon 00:00Z
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 }, { file: toml }), '--note', writeNote(home, { parallel_ceiling: 5, captured: '2026-10-04' })])
  const [p] = out.proposals
  assert.deepEqual([p.from, p.to, p.ranAt], [3, 6, 5])
  assert.equal(p.ranAtCause, 'unclear: rollouts.toml changed around schedule time')
})

test('(e) the rollout note now differs from what the run ran at: named', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(5)))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 }), '--note', writeNote(home, { parallel_ceiling: 6, captured: '2026-10-04' })])
  assert.equal(out.proposals[0].ranAtCause, 'the rollout note now says 6; the run ran at 5')
})

test('(f) quota-bound at 4 with rollouts.toml at 4: proposed 4 → 3', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...saturated(4), [at('02:00'), 'quota-stall', null, { stage: 'implement', detail: 'usage limit' }]]))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  assert.equal(out.binding.constraint, 'quota-bound')
  const [p] = out.proposals
  assert.deepEqual([p.key, p.from, p.to, p.ranAt, p.direction, p.rule], ['parallel_ceiling', 4, 3, 4, -1, 'quota-bound-lower'])
  assert.equal(out.guardrails.quotaStalls.breached, true, 'a stall breaches the absolute bound with no baseline')
  assert.equal(out.guardrails.throughput.breached, false, '4.667 running h against 6 h for 4 tasks')
  assert.deepEqual([p.serves, p.risks, p.trade, p.caution], [['quotaStalls'], ['throughput'], null, null], 'no Guardrail it risks is breached: no caution')
  signsHold(out)
})

test('(f) a lower is never withheld by a Guardrail: with Throughput breached it stays proposed, with a caution for Lachy', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...saturated(4), [at('02:00'), 'quota-stall', null, { stage: 'implement', detail: 'usage limit' }]]))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 }, { guardrails: { hours_per_task: 1.0 } })])
  assert.equal(out.guardrails.throughput.breached, true, '4.667 running h against 4 h')
  assert.deepEqual(out.withheld, [])
  const [p] = out.proposals
  assert.equal(p.rule, 'quota-bound-lower')
  assert.match(p.caution, /^risks throughput, breached \(4\.667 running h against 4\.0 h, <= 1 running h per task\): a Guardrail against a Guardrail, Lachy decides$/)
  signsHold(out)
})

test('(g) quota-bound at 5 with rollouts.toml at 3: withheld, already past 5 - 1', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...saturated(5), [at('02:00'), 'quota-stall', null, {}]]))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 }), '--note', writeNote(home, { parallel_ceiling: 5, captured: '2026-10-04' })])
  assert.deepEqual(out.proposals, [])
  const [w] = out.withheld
  assert.deepEqual([w.from, w.to, w.ranAt, w.direction], [3, 4, 5, -1])
  assert.match(w.reason, /^rollouts\.toml already at 3, at or past this run's evidence \(ran at 5 → 4\); ran at 5 by a rollout-note override/)
  signsHold(out)
})

test('(h) quota-bound at ceiling 1: the drop to 0 is dropped and flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...saturated(1), [at('02:00'), 'quota-stall', null, {}]]))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 1 })])
  assert.deepEqual(out.proposals, [])
  assert.deepEqual(out.withheld, [])
  assert.ok(has(out.flags, /^quota-bound-lower: parallel_ceiling would drop to 0 \(ran at 1\): dropped$/))
})

test('(i) round caps: the most common slot-taken value is ran-at, and a task override is flagged', (t) => {
  const home = tmpHome(t)
  const caps = [4, 4, 6]
  const ev = saturated(3, { settings: (i) => S(3, { max_review_rounds: caps[i] }) })
  ev.push([at('03:00'), 'set-aside', 't1', { stage: 'review', reasonClass: 'review-rounds', setAsideAt: 'run' }])
  ev.push([at('03:30'), 'set-aside', 't2', { stage: 'review', reasonClass: 'review-rounds', setAsideAt: 'run' }])
  emitAll(home, 'demo', byTs(ev))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3, max_review_rounds: 4 })])
  const p = out.proposals.find((x) => x.key === 'max_review_rounds')
  assert.deepEqual([p.from, p.to, p.ranAt, p.rule, p.ranAtCause], [4, 5, 4, 'review-rounds-raise', null])
  assert.ok(has(out.flags, /^max_review_rounds: 1 of 3 tasks ran with a task override$/))
  // Throughput sits exactly on its bound here (4.5 running h for 3 tasks at 1.5 h each): compared in ms and strictly
  // greater, so not breached. This test and the next two rely on that.
  assert.deepEqual(out.guardrails.throughput, { value: 0.667, runningHours: 4.5, tasks: 3, allowanceHours: 4.5,
    bound: '<= 1.5 running h per task', baseline: null, breached: false })
  assert.deepEqual([p.serves, p.trade, p.caution], [['handsOffRate'], null, null], 'Quality is unscored: no trade yet')
  assert.ok(p.risks.includes('quality') && p.risks.includes('throughput') && p.risks.includes('reviewChurn'), JSON.stringify(p.risks))
  for (const e of [...out.proposals, ...out.withheld]) {
    for (const k of ['serves', 'risks', 'trade', 'caution']) assert.ok(k in e, `${e.id} carries ${k}`)
  }
  signsHold(out)
})

test('(i) Throughput past its bound withholds the round raise it risks, never the slot-bound raise it serves', (t) => {
  const home = tmpHome(t)
  const caps = [4, 4, 6]
  const ev = saturated(3, { settings: (i) => S(3, { max_review_rounds: caps[i] }) })
  ev.push([at('03:00'), 'set-aside', 't1', { stage: 'review', reasonClass: 'review-rounds', setAsideAt: 'run' }])
  ev.push([at('03:30'), 'set-aside', 't2', { stage: 'review', reasonClass: 'review-rounds', setAsideAt: 'run' }])
  emitAll(home, 'demo', byTs(ev))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3, max_review_rounds: 4 }, { guardrails: { hours_per_task: 1.0 } })])
  assert.equal(out.guardrails.throughput.breached, true, '4.5 running h against 3 h')
  const w = out.withheld.find((x) => x.rule === 'review-rounds-raise')
  assert.match(w.reason, /^a raise while a Guardrail is breached: throughput 4\.5 running h against 3\.0 h \(<= 1 running h per task, 3 task\(s\)\)$/)
  assert.deepEqual(out.proposals.map((x) => x.rule), ['slot-bound-raise'], 'the slot-bound raise serves Throughput, so it is never withheld by it')
  signsHold(out)
})

test('(i) a round cap whose ran-at differs from rollouts.toml by a task spread names the spread', (t) => {
  const home = tmpHome(t)
  const caps = [4, 4, 6]
  const ev = saturated(3, { settings: (i) => S(3, { max_plan_rounds: caps[i] }) })
  ev.push([at('03:00'), 'set-aside', 't1', { stage: 'plan', reasonClass: 'plan-rejected', setAsideAt: 'run' }])
  ev.push([at('03:30'), 'set-aside', 't2', { stage: 'plan', reasonClass: 'plan-rejected', setAsideAt: 'run' }])
  emitAll(home, 'demo', byTs(ev))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3, max_plan_rounds: 3 })])
  const p = out.proposals.find((x) => x.key === 'max_plan_rounds')
  assert.deepEqual([p.from, p.to, p.ranAt, p.rule, p.ranAtCause], [3, 5, 4, 'plan-rejected-raise', '1 of 3 tasks ran with a task override'])
})

test('(i) needs-human set-asides (p16-3, a stop on a question) raise no round cap', (t) => {
  // reconcile-rollout.py classes a review or plan judge's question stop needs-human, not review-rounds or
  // plan-rejected: another round can never answer a question, so two of each must propose nothing on the caps.
  const home = tmpHome(t)
  const ev = saturated(3, { settings: () => S(3, { max_review_rounds: 4, max_plan_rounds: 3 }) })
  ev.push([at('03:00'), 'set-aside', 't1', { stage: 'review', reasonClass: 'needs-human', setAsideAt: 'run' }])
  ev.push([at('03:10'), 'set-aside', 't2', { stage: 'review', reasonClass: 'needs-human', setAsideAt: 'run' }])
  ev.push([at('03:20'), 'set-aside', 't3', { stage: 'plan', reasonClass: 'needs-human', setAsideAt: 'run' }])
  ev.push([at('03:30'), 'set-aside', 't1', { stage: 'plan', reasonClass: 'needs-human', setAsideAt: 'run' }])
  emitAll(home, 'demo', byTs(ev))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3, max_review_rounds: 4, max_plan_rounds: 3 })])
  const rules = [...out.proposals, ...out.withheld].map((x) => x.rule)
  assert.ok(!rules.includes('review-rounds-raise') && !rules.includes('plan-rejected-raise'), JSON.stringify(rules))
  assert.ok(![...out.proposals, ...out.withheld].some((x) => x.key === 'max_review_rounds' || x.key === 'max_plan_rounds'))
  assert.equal(out.headline.setAsideRate > 0, true, 'the four set-asides still count toward the set-aside rate')
})

// ---- 4. the baseline ----------------------------------------------------------------------------------------------

const SC = (over = {}) => ({ throughput: 1, runningHours: 4, merges: 4, tokensPerMerge: 100000, setAsideRate: 0.1, conflictRate: 0, quotaStalls: 0,
  handsOffRate: 0.8, quality: null, reviewChurn: null, ...over })
const tuningLine = (ts, id, window, { repo = 'o/r', scores = SC(), applied = [], voids } = {}) =>
  [ts, 'tuning', null, { id, repo, window: { since: window[0], until: window[1], activeStart: window[2], activeEnd: window[3], partial: window[4] ?? false }, scores, applied, ...(voids ? { voids } : {}) }, 'older-run']

// Two set-asides on a saturated(3) run: a set-aside rate of 2 / (3 closed + 3 Integrations) = 0.3333.
const withSetAsides = () => byTs([...saturated(3), [at('03:00'), 'set-aside', 't1', { stage: 'implement', reasonClass: 'blocked', setAsideAt: 'run' }],
  [at('03:30'), 'set-aside', 't2', { stage: 'implement', reasonClass: 'blocked', setAsideAt: 'run' }]])

test('baseline: the latest line ending before this run began, so a set-aside rise withholds the raise', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', withSetAsides())
  emitAll(home, 'x', [
    tuningLine(D(4, '21:00'), 't-base', [D(4, '10:00'), D(4, '21:00'), D(4, '10:00'), D(4, '20:00')], { scores: SC({ setAsideRate: 0.1 }) }),
    tuningLine(D(3, '21:00'), 't-older', [D(3, '10:00'), D(3, '21:00'), D(3, '10:00'), D(3, '20:00')], { scores: SC({ setAsideRate: 0.5 }) }),
    tuningLine(D(5, '04:00'), 't-overlap', [D(4, '22:00'), D(5, '04:00'), D(4, '22:00'), D(5, '03:00')], { scores: SC({ setAsideRate: 0.5 }) }),
  ])
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.equal(out.baseline.id, 't-base')
  assert.deepEqual([out.baseline.v, out.handsOff.baseline], [2, 0.8], 'a v2 line: its Hands-off rate is the baseline')
  assert.ok(!has(out.flags, /a v1 line/))
  assert.equal(out.headline.setAsideRate, 0.3333)
  assert.equal(out.guardrails.setAsideRate.baseline, 0.1)
  assert.equal(out.guardrails.setAsideRate.breached, true)
  assert.deepEqual(out.proposals, [])
  assert.match(out.withheld[0].reason, /^a raise while a Guardrail is breached: setAsideRate 0\.3333 \(baseline 0\.1, bound \+5 points\)$/)
  assert.ok(!has(out.flags, /no baseline/))
})

test('baseline: a late Reflection (its line stamped after the next run began) still serves, on its active span', (t) => {
  const home = tmpHome(t)
  // Run B starts Tue 09:00; run A was active until Mon 18:00 and its Reflection ran Tue 12:00.
  const shift = 33 * 3600e3 // Mon 00:00 -> Tue 09:00, the journals' startTime with it
  emitAll(home, 'demo', byTs(saturated(3, { prefix: 'b' }).map(([ts, kind, task, f]) =>
    [new Date(ms(ts) + shift).toISOString(), kind, task, 'startTime' in f ? { ...f, startTime: f.startTime + shift } : f])))
  emitAll(home, 'x', [tuningLine(D(6, '12:00'), 't-a', [D(5, '08:00'), D(6, '12:00'), D(5, '08:00'), D(5, '18:00')], { scores: SC({ setAsideRate: 0 }) })])
  const out = scored(home, ['--until', D(6, '16:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.equal(out.window.activeStart, Z(D(6, '09:00')))
  assert.equal(out.baseline.id, 't-a')
})

test('baseline: a partial line only when no complete one qualifies; activeEnd null never; another repo never', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  emitAll(home, 'x', [
    tuningLine(D(4, '21:00'), 't-partial', [D(4, '10:00'), D(4, '21:00'), D(4, '10:00'), D(4, '21:00'), true]),
    tuningLine(D(4, '20:00'), 't-whole', [D(4, '08:00'), D(4, '20:00'), D(4, '08:00'), D(4, '19:00')]),
    tuningLine(D(4, '23:00'), 't-null', [D(4, '22:00'), D(4, '23:00'), null, null]),
    tuningLine(D(4, '23:30'), 't-other', [D(4, '22:00'), D(4, '23:30'), D(4, '22:00'), D(4, '23:00')], { repo: 'o/other' }),
  ])
  const settings = writeSettings(home, { parallel_ceiling: 3 })
  const out = scored(home, ['--until', at('06:00'), '--settings', settings])
  assert.equal(out.baseline.id, 't-whole', 'a complete line beats a later partial one')
  assert.ok(!has(out.flags, /partial Reflection/))

  const home2 = tmpHome(t)
  emitAll(home2, 'demo', byTs(saturated(3)))
  emitAll(home2, 'x', [
    tuningLine(D(4, '21:00'), 't-partial', [D(4, '10:00'), D(4, '21:00'), D(4, '10:00'), D(4, '21:00'), true]),
    tuningLine(D(4, '23:00'), 't-null', [D(4, '22:00'), D(4, '23:00'), null, null]),
  ])
  const out2 = scored(home2, ['--until', at('06:00'), '--settings', writeSettings(home2, { parallel_ceiling: 3 })])
  assert.equal(out2.baseline.id, 't-partial')
  assert.ok(has(out2.flags, /^baseline: only a partial Reflection's line qualifies \(t-partial\)/))

  const home3 = tmpHome(t)
  emitAll(home3, 'demo', byTs(saturated(3)))
  emitAll(home3, 'x', [tuningLine(D(4, '23:00'), 't-null', [D(4, '22:00'), D(4, '23:00'), null, null]),
    tuningLine(D(4, '23:30'), 't-other', [D(4, '22:00'), D(4, '23:30'), D(4, '22:00'), D(4, '23:00')], { repo: 'o/other' })])
  const out3 = scored(home3, ['--until', at('06:00'), '--settings', writeSettings(home3, { parallel_ceiling: 3 })])
  assert.equal(out3.baseline, null)
  assert.ok(has(out3.flags, /^no baseline/))
})

test('baseline: the repo matches ignoring case', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  emitAll(home, 'x', [tuningLine(D(4, '21:00'), 't-upper', [D(4, '10:00'), D(4, '21:00'), D(4, '10:00'), D(4, '20:00')], { repo: 'O/R' })])
  const out = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r', '--settings', writeSettings(home, { parallel_ceiling: 3 }, { repo: null })])
  assert.equal(out.repo, 'o/r')
  assert.equal(out.baseline.id, 't-upper')
})

test('a voided line: its applied neither agrees nor causes, its scores still a baseline', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  const applied = [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'Slot-bound', agreeing: 0 }]
  const w = [D(4, '10:00'), D(4, '21:00'), D(4, '10:00'), D(4, '20:00')]
  emitAll(home, 'x', [
    tuningLine(D(4, '21:00'), 't-x', w, { applied }),
    tuningLine(D(4, '21:01'), 't-v', w, { voids: 't-x' }),
    tuningLine(at('02:00'), 't-y', [at('01:00'), at('02:00'), null, null], { applied }),
    tuningLine(at('02:01'), 't-yv', [at('01:00'), at('02:00'), null, null], { voids: 't-y' }),
  ])
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
  assert.ok(['t-x', 't-v'].includes(out.baseline.id), 'a voided line\'s scores still serve as the baseline')
  const [w0] = out.withheld
  assert.equal(w0.agreeing, 0, 'a voided applied never agrees')
  assert.notEqual(w0.ranAtCause, `Tuning t-y moved it on ${Z(at('02:00'))}`, 'a voided Tuning is never the cause')
  assert.equal(w0.ranAtCause, 'unclear: rollouts.toml changed around schedule time')
})

test('baseline: a v1 line (seven scores) still serves, flagged, with no Hands-off rate baseline', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', withSetAsides())
  // written by hand in run_record's line format: the writer now refuses seven scores
  const v1 = { v: 1, ts: Z(D(4, '21:00')), host: 'h', rollout: 'older-run', task: null, kind: 'tuning', id: 't-v1', repo: 'o/r',
    window: { since: Z(D(4, '10:00')), until: Z(D(4, '21:00')), activeStart: Z(D(4, '10:00')), activeEnd: Z(D(4, '20:00')), partial: false },
    scores: { throughput: 1, runningHours: 4, merges: 4, tokensPerMerge: 100000, setAsideRate: 0.1, conflictRate: 0, quotaStalls: 0 }, applied: [] }
  fs.mkdirSync(evDir(home), { recursive: true })
  fs.appendFileSync(path.join(evDir(home), 'tunings.jsonl'), JSON.stringify(v1) + '\n')
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.deepEqual([out.baseline.id, out.baseline.v], ['t-v1', 1])
  assert.ok(has(out.flags, /^baseline t-v1 is a v1 line: no Hands-off rate, Quality or Review churn baseline$/), out.flags.join('\n'))
  assert.equal(out.handsOff.baseline, null)
  assert.equal(out.guardrails.setAsideRate.breached, true, 'its old Guardrails still compare')
  assert.equal(out.guardrails.reviewChurn.baseline, null)
})

// ---- 6. the two headlines (p21-2, ADR 0037 d1) -------------------------------------------------------------------

// A task set aside at 01:00 and re-entered at 02:00 (a slot-taken start=hand-back), landing at 03:00: `between` are its
// [kind, fields] events at 01:30, after the set-aside and before the restart.
function handedBack(slug, between, stage = 'implement') {
  return [
    [at('00:00'), 'slot-taken', slug, { settings: S(11), start: 'start' }],
    [at('01:00'), 'slot-freed', slug, { outcome: 'set-aside' }],
    [at('01:00'), 'set-aside', slug, { stage, reasonClass: stage === 'gate' ? 'gate' : 'blocked', setAsideAt: stage === 'gate' ? 'gate' : 'run' }],
    ...between.map(([kind, f]) => [at('01:30'), kind, slug, f]),
    [at('02:00'), 'slot-taken', slug, { settings: S(11), start: 'hand-back' }],
    [at('03:00'), 'slot-freed', slug, { outcome: 'ready' }],
    [at('03:00'), 'merged', slug, { pr: 7 }],
  ]
}
// A task whose Slot runs 00:00-01:00 and lands at 01:10, `after` events between its Slot's end and the merge.
function landed(slug, after = []) {
  return [
    [at('00:00'), 'slot-taken', slug, { settings: S(11), start: 'start' }],
    [at('01:00'), 'slot-freed', slug, { outcome: 'ready' }],
    ...after.map(([hm, kind, f]) => [at(hm), kind, slug, f]),
    [at('01:10'), 'merged', slug, { pr: 7 }],
  ]
}

// Ten landed tasks, five with an act from Lachy, and one that never lands.
function handsOffRecord() {
  return byTs([
    ...landed('h01'),
    ...landed('h02', [['01:00', 'hold-started', { hold: 'merge' }], ['01:10', 'hold-ended', { hold: 'merge' }]]),
    ...handedBack('h03', [['answer-recorded', { answerKind: 'needs-you', form: 'hand-back', pr: false }], ['handed-back', { via: 'answer', arm: 'run' }]]),
    ...handedBack('h04', [['gate-signed', { standing: true, gates: 1 }]], 'gate'),
    ...handedBack('h05', [['handed-back', { via: 'descope', arm: 'run' }]], 'plan'),
    ...handedBack('h06', [['handed-back', { via: 'retry', arm: 'run' }]]),
    ...landed('h07', [['01:00', 'hold-started', { hold: 'race' }], ['01:10', 'hold-ended', { hold: 'race' }]]),
    ...handedBack('h08', [['gate-signed', { standing: false, gates: 2 }]], 'gate'),
    ...landed('h09', [['01:00', 'hold-started', { hold: 'race' }], ['01:05', 'race-decided', { mark: 'RACE', by: 'resume' }], ['01:10', 'hold-ended', { hold: 'race' }]]),
    ...handedBack('h10', [['auto-retry', { stage: 'implement', setAsideAt: 'run', retryClass: 'agent', used: 1, budget: 2 }]]),
    [at('00:00'), 'slot-taken', 'h11', { settings: S(11), start: 'start' }],
    [at('01:00'), 'slot-freed', 'h11', { outcome: 'set-aside' }],
    [at('01:00'), 'set-aside', 'h11', { stage: 'implement', reasonClass: 'blocked', setAsideAt: 'run' }],
    [at('01:30'), 'answer-recorded', 'h11', { answerKind: 'decision', form: 'left', pr: false }],
  ])
}

test('hands-off rate: the landed tasks with no act from Lachy, read from the verbs\' events only', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', handsOffRecord())
  const out = scored(home, ['--until', at('04:00'), '--settings', writeSettings(home, { parallel_ceiling: 11 })])
  const h = out.handsOff
  assert.deepEqual([h.rate, h.landed, h.handsOff], [0.5, 10, 5])
  assert.deepEqual(Object.fromEntries(h.tasks.map((x) => [x.task, x.acts.map((a) => a.kind)])), {
    h01: [], h02: ['mergeHold'], h03: ['answer'], h04: [], h05: [], h06: ['retry'], h07: [], h08: ['signOff'], h09: ['raceDecided'], h10: [],
  }, 'h11 never landed: its answer is outside the denominator')
  assert.deepEqual(h.byKind, { answer: 1, signOff: 1, retry: 1, mergeHold: 1, raceDecided: 1 })
  assert.deepEqual(h.notCounted, { standingApproval: 1, automaticHandBack: 2, raceReverified: 1, automaticClose: 0, upkeepSignOff: 0, stopsPass: 0 })
  const [answer] = h.tasks.find((x) => x.task === 'h03').acts
  assert.equal(answer.at, Z(at('01:30')))
  assert.match(answer.detail, /needs-you/)
  assert.equal(h.baseline, null, 'no baseline')
  assert.ok(!has(out.flags, /no recorded cause/), out.flags.join('\n'))
  assert.equal(out.headline.handsOffRate, 0.5)
  // no --repo and no tasks dir under the scratch HOME: every Escape source is unread, so Quality is null; no review round
  assert.deepEqual([out.headline.quality, out.headline.reviewChurn], [out.escapes.quality, out.reviewChurn.value])
  assert.deepEqual([out.headline.quality, out.headline.reviewChurn], [null, null])
  assert.ok(!('quality' in out), 'Quality is escapes.quality (p21-4): no placeholder object')
  assert.deepEqual(out.guardrails.reviewChurn, { value: 'unknown', bound: '<=40%', baseline: null, breached: false, roundsPerLandedTask: null })
  assert.match(score(home, ['--until', at('04:00')]).stderr, /^score: demo: hands-off 0\.5 \(5 of 10\), /)
})

// p60-1 (ADR 0086): an `auto-close` is the engine's act. A closed task has no `merged` line, so it is no landed task: the
// close is counted in notCounted.automaticClose alone, from the run's start to until, and moves nothing else.
test('hands-off rate: an auto-close in [run start, until] is notCounted.automaticClose and moves no other reading', (t) => {
  const base = tmpHome(t)
  emitAll(base, 'demo', handsOffRecord())
  const want = scored(base, ['--until', at('04:00')])
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([
    ...handsOffRecord(),
    [at('01:30'), 'auto-close', 'h11', { fingerprint: 'abcdef012345', run: 1, by: ['#422'], dependants: 0 }],
    [at('05:00'), 'auto-close', 'h12', { fingerprint: '0123456789ab', run: 1, by: ['#430'] }], // after until
  ]))
  const out = scored(home, ['--until', at('04:00')])
  assert.equal(out.handsOff.notCounted.automaticClose, 1, 'the one in the window; the one after until adds nothing')
  assert.deepEqual({ ...out.handsOff, notCounted: { ...out.handsOff.notCounted, automaticClose: 0 } }, want.handsOff,
    'the rate, landed, every task\'s acts and byKind are unchanged')
  assert.deepEqual([out.throughput, out.escapes.quality, out.merges], [want.throughput, want.escapes.quality, want.merges])
})

// p60-2 (ADR 0034's 2026-12-04 amendment): a `gate-signed` by=upkeep is Chorus's Upkeep signing for him on his standing
// word, no act of his: counted in notCounted.upkeepSignOff alone, inside [run start, the task's merge], as a Standing
// approval is. h01 lands at 01:10 with no act: one signing inside, one after its merge and one after until.
test('hands-off rate: an Upkeep signing in [run start, merge] is notCounted.upkeepSignOff, never a signOff act', (t) => {
  const base = tmpHome(t)
  emitAll(base, 'demo', handsOffRecord())
  const want = scored(base, ['--until', at('04:00')])
  const home = tmpHome(t)
  const up = (hm) => [at(hm), 'gate-signed', 'h01', { standing: false, gates: 1, by: 'upkeep' }]
  emitAll(home, 'demo', byTs([...handsOffRecord(), up('00:30'), up('02:00'), up('05:00')]))
  const out = scored(home, ['--until', at('04:00')])
  assert.equal(out.handsOff.notCounted.upkeepSignOff, 1, 'the one before its merge; after the merge or until adds nothing')
  assert.deepEqual({ ...out.handsOff, notCounted: { ...out.handsOff.notCounted, upkeepSignOff: 0 } }, want.handsOff,
    'the rate, landed, every task\'s acts and byKind are unchanged: no signOff')
})

// p71-4 (ADR 0090 § p71-4): a Stops pass's acts are no act of his. A `gate-signed` by=stops-pass, and an
// `answer-recorded` line a Cleared for you `answered` line names (its stopRollout, stopTask and recordTs, the same
// instant in any offset), are counted in notCounted.stopsPass alone. A line naming another instant, or none, leaves the
// answer his.
test('hands-off rate: a Stops pass\'s signing and its ledger-named answer are notCounted.stopsPass, never his act', (t) => {
  const answered = (recordTs) => [at('01:40'), 'cleared', null, { act: 'answered', source: 'set-aside', key: 'a'.repeat(12),
    home: 'p01', why: 'his ruling answers it', did: 'recorded his ruling', undo: 'none: an answer handed back is not taken back',
    stopRollout: 'demo', stopTask: 'p01', recordTs }, null]
  const record = byTs(handedBack('p01', [['gate-signed', { standing: false, gates: 1, by: 'stops-pass' }],
    ['answer-recorded', { answerKind: 'needs-you', form: 'hand-back', pr: false }]]))
  for (const [name, ledger, rate, stopsPass, kinds] of [
    ['the same instant in another offset', [answered('2026-10-05T12:30:00+11:00')], 1, 2, []],
    ['the same instant in UTC', [answered(at('01:30'))], 1, 2, []],
    ['control: no ledger line', [], 0, 1, ['answer']],
    ['control: a ledger line naming another instant', [answered(at('01:31'))], 0, 1, ['answer']],
  ]) {
    const home = tmpHome(t)
    emitAll(home, 'demo', [...record, ...ledger])
    const h = scored(home, ['--until', at('04:00')]).handsOff
    assert.deepEqual([h.rate, h.notCounted.stopsPass, h.tasks[0].acts.map((a) => a.kind)], [rate, stopsPass, kinds], name)
  }
})

// The header's window: an act counts for a task from the run's start (the record's first slot-taken, 00:00 here) to
// the task's first merge, both ends inclusive. h01 lands at 01:10 and h07 (a race hold, no decision) at 01:10.
test('hands-off rate: an act before the run\'s start or after the task\'s merge never counts; one on either edge does', (t) => {
  const base = tmpHome(t)
  emitAll(base, 'demo', handsOffRecord())
  const want = scored(base, ['--until', at('04:00')]).handsOff
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([
    ...handsOffRecord(),
    [D(4, '23:59'), 'answer-recorded', 'h01', { answerKind: 'decision', form: 'left', pr: false }], // before the run's start
    [at('01:11'), 'gate-signed', 'h01', { standing: false, gates: 1 }], // after h01's merge
    [at('01:20'), 'race-decided', 'h07', { mark: 'RACE', by: 'resume' }], // after h07's merge: it stays a green re-verify
  ]))
  const out = scored(home, ['--until', at('04:00')])
  assert.deepEqual(out.handsOff, want, 'the rate, every task\'s acts, byKind and notCounted are unchanged')
  assert.deepEqual([out.handsOff.rate, out.handsOff.tasks.find((x) => x.task === 'h01').acts, out.handsOff.notCounted.raceReverified], [0.5, [], 1])
  assert.deepEqual(out.handsOff.byKind, { answer: 1, signOff: 1, retry: 1, mergeHold: 1, raceDecided: 1 })
  const edge = tmpHome(t)
  emitAll(edge, 'demo', byTs([
    ...handsOffRecord(),
    [at('00:00'), 'answer-recorded', 'h01', { answerKind: 'decision', form: 'left', pr: false }], // at the run's start
    [at('01:10'), 'gate-signed', 'h01', { standing: false, gates: 1 }], // at h01's merge
  ]))
  const e = scored(edge, ['--until', at('04:00')]).handsOff
  assert.deepEqual([e.rate, e.landed, e.handsOff], [0.4, 10, 4])
  assert.deepEqual(e.tasks.find((x) => x.task === 'h01').acts.map((a) => [a.kind, a.at]), [['answer', Z(at('00:00'))], ['signOff', Z(at('01:10'))]])
  assert.deepEqual(e.byKind, { answer: 2, signOff: 2, retry: 1, mergeHold: 1, raceDecided: 1 })
})

test('hands-off rate: a hand-back with no recorded cause (a record from before p21-2) is flagged and reads hands-off', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...landed('l1'), ...handedBack('l2', [])]))
  const out = scored(home, ['--until', at('04:00')])
  assert.deepEqual([out.handsOff.rate, out.handsOff.landed], [1, 2])
  assert.ok(has(out.flags, new RegExp(`^\\[\\[l2\\]\\]: slot-taken start=hand-back at ${Z(at('02:00')).replace(/\./g, '\\.')} .*no recorded cause: not counted`)), out.flags.join('\n'))
})

test('hands-off rate: nothing landed is null, flagged; a git-env hold is a rollout-level wait', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', [[at('00:00'), 'slot-taken', 'a', { settings: S(2) }], [at('01:00'), 'slot-freed', 'a', { outcome: 'set-aside' }],
    [at('01:30'), 'hold-started', null, { hold: 'git-env' }], [at('02:00'), 'hold-ended', null, { hold: 'git-env' }]])
  const out = scored(home, ['--until', at('03:00')])
  assert.deepEqual([out.handsOff.rate, out.handsOff.landed, out.headline.handsOffRate], [null, 0, null])
  assert.ok(has(out.flags, /^hands-off rate: nothing landed in the window/))
  assert.ok(has(out.flags, /git-env hold .*rollout-level wait/))
})

// An act's own line is no activity of the task's call: an open Slot whose call has no journal ends at its last real
// activity + GRACE, however late Lachy's acts on it come.
test('an act stamped while an untimed call is open never extends its Slot', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', [
    [at('00:00'), 'slot-taken', 'a', { settings: S(2) }],
    [at('00:00'), 'run-bound', 'a', { runId: 'wf_a', journalDir: '/nonexistent' }],
    [at('02:00'), 'answer-recorded', 'a', { answerKind: 'decision' }],
    [at('02:00'), 'race-decided', 'a', { mark: 'RACE', by: 'hand-back' }],
  ])
  const out = scored(home, ['--until', at('06:00')])
  assert.equal(out.runningTime.hours, 0.5, 'the Slot ends at its start + 30 min, not at 02:30')
  assert.equal(out.window.activeEnd, Z(at('00:30')))
})

// p28-2: the night record is `next`'s reading of a Morning after the fact. A dead lead's Slot (s1, taken at 07:30, its
// call wf_1 with no journal) still open at the 09:00 Morning gets a ran-past-morning line at the next lead's 12:00
// call (execute away.md § The night record): that line, the night's marker and a held line are no activity of the
// call, so its never-finished cap, the running time and Throughput read as they do with no night line at all.
test('a night-record line never extends an untimed call\'s Slot (p28-2)', (t) => {
  const slot = [
    [at('07:30'), 'slot-taken', 's1', { settings: S(2) }],
    [at('07:30'), 'run-bound', 's1', { runId: 'wf_1', journalDir: '/nonexistent' }],
  ]
  const night = [
    [at('07:00'), 'away-night', null, { morning: at('09:00') }],
    [at('07:30'), 'last-start-held', 'c1', { morning: at('09:00'), scope: 'cross-cutting', history: 3, usualMinutes: 110 }],
    [at('12:00'), 'ran-past-morning', 's1', { morning: at('09:00'), slotTakenAt: '2026-10-05T07:30:00.000Z', scope: 'single-file', history: 3, usualMinutes: 25 }],
  ]
  const run = (events) => {
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs(events))
    return scored(home, ['--since', at('07:30'), '--until', at('14:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  }
  const bare = run(slot)
  const out = run([...slot, ...night])
  for (const o of [bare, out]) {
    assert.equal(o.runningTime.hours, 0.5, 'the Slot ends at its last activity (07:30) + 30 min, not at 12:30')
    assert.equal(o.window.activeEnd, Z(at('08:00')))
    assert.ok(has(o.flags, new RegExp(`^call wf_1 never finished: capped at last activity \\+ 30 min \\(${Z(at('08:00')).replace(/\./g, '\\.')}\\)$`)))
    assert.equal(o.guardrails.throughput.breached, false, '0.5 running h against one task\'s 1.5 h allowance')
  }
  assert.deepEqual(out.guardrails.throughput, bare.guardrails.throughput, 'Throughput reads as with no night line')
  const flags = (o) => o.flags.map((f) => f.replace(/reflect-score-[^/]+/g, 'HOME')) // each run its own temp HOME
  assert.deepEqual(flags(out), flags(bare), 'and so does every flag')
})

// p46-2: fold-journals writes role-call lines after the fact, as it writes call-journal lines. A role-call stamped long
// after an untimed call's last line moves neither that task's last activity (its never-finished cap) nor the record's
// last line (the window's active end): the score reads as with no role-call at all.
test('a role-call line never moves a task\'s last activity or the record\'s last line (p46-2)', (t) => {
  const slot = [
    [at('07:30'), 'slot-taken', 's1', { settings: S(2) }],
    [at('07:30'), 'run-bound', 's1', { runId: 'wf_1', journalDir: '/nonexistent' }],
  ]
  const roles = ['planner', 'builder', 'master-review'].map((role) => [at('12:00'), 'role-call', 's1',
    { runId: 'wf_1', startTime: ms(at('07:30')), call: 'task', role, model: 'opus', effort: 'high', dispatches: 1, outcome: 'review', tokens: 10, fresh: 1 }])
  const run = (events) => {
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs(events))
    return scored(home, ['--since', at('07:30'), '--until', at('14:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  }
  const bare = run(slot)
  const out = run([...slot, ...roles])
  for (const o of [bare, out]) {
    assert.equal(o.runningTime.hours, 0.5, 'the Slot ends at its last activity (07:30) + 30 min, not at 12:30')
    assert.equal(o.window.activeEnd, Z(at('08:00')))
  }
  const flags = (o) => o.flags.map((f) => f.replace(/reflect-score-[^/]+/g, 'HOME')) // each run its own temp HOME
  assert.deepEqual(flags(out), flags(bare), 'every flag reads as with no role-call')
})

// p29-10 (ADR 0051): the time-lost ledger's kinds (stopped, lead-entry, suite-started, suite-ended, base-moved; p57-4's
// lead-wait) are not
// scored yet (p29-11 scores them). Interleaved anywhere, a task's suites inside an untimed call's Slot and a halt after
// the record's last line included, they leave every score, flag and window byte-equal; and a concurrent record whose
// only late lines are ledger lines (a heartbeat's entries, a halt) never reads as live past its last real line. The one
// exception is the stuck lane (p57-3, section 2b): a lane-only stretch past the cap, which this fixture does not have.
const ledgerScore = (t, events, others = []) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(events))
  for (const [slug, evs] of others) emitAll(home, slug, byTs(evs))
  const out = scored(home, ['--until', D(5, '14:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  return JSON.parse(JSON.stringify(out).replace(/reflect-score-[^/"]+/g, 'HOME'))
}
const SUITE_ID = (n) => `s-${String(n).padStart(16, '0')}`
test('the ledger kinds (p29-10) are skipped: a record scores byte-equal with or without them', (t) => {
  const untimed = [
    [at('07:00'), 'slot-taken', 'g', { settings: S(3) }],
    [at('07:00'), 'run-bound', 'g', { runId: 'wf_g', journalDir: '/nonexistent' }],
  ]
  const ledger = [
    [at('00:00'), 'lead-entry', null, { by: 'stage', session: 'A' }],
    [at('00:20'), 'lead-entry', null, { by: 'heartbeat', session: 'A' }],
    [at('01:00'), 'suite-started', 'a', { suite: SUITE_ID(1), by: 'task', runner: 'agent', sha: 'a'.repeat(40), dirty: false, load: [1, 2, 3], running: 3 }],
    [at('01:30'), 'suite-ended', 'a', { suite: SUITE_ID(1), by: 'task', runner: 'agent', outcome: 'red', seconds: 1800, rc: 1, failing: ['t::x'] }],
    [at('05:10'), 'base-moved', 'f', { repo: 'o/r', pr: 7, base: 'b'.repeat(40), main: 'c'.repeat(40), inertOnly: false, moversTotal: 0, movers: [] }],
    [at('06:10'), 'stopped', null, { cause: 'mac-sleep', inferred: true, at: at('06:05'), wake: at('06:08'), calls: [] }],
    [at('07:40'), 'suite-started', 'g', { suite: SUITE_ID(2), by: 'task', runner: 'agent', sha: 'd'.repeat(40), dirty: true, diff: 'abcdef012345' }],
    [at('08:10'), 'suite-ended', 'g', { suite: SUITE_ID(2), by: 'task', runner: 'agent', outcome: 'green', seconds: 1800, rc: 0 }],
    [at('09:30'), 'stopped', null, { cause: 'dead-lead', inferred: true, at: at('09:00'), calls: [{ task: 'g', runId: 'wf_g', call: 'task' }] }],
    [at('09:30'), 'lead-entry', null, { by: 'stage', session: 'B', stop: 'dead-lead' }],
    [at('13:00'), 'stopped', null, { cause: 'halt', inferred: false, calls: [], reason: 'stuck' }],
    // p57-4: the Stop hook's own-wait lines, one inside g's untimed call and one after the record's last line
    [at('07:50'), 'lead-wait', null, { reason: 'awaiting lint-debt fix on main' }],
    [at('13:30'), 'lead-wait', null, {}],
  ]
  const bare = ledgerScore(t, [...slotBound(), ...untimed])
  const out = ledgerScore(t, [...slotBound(), ...untimed, ...ledger])
  assert.deepEqual(out, bare)
  assert.ok(has(out.flags, /^call wf_g never finished: capped at last activity \+ 30 min/), 'g\'s suites never extend its untimed call')
})

test('ledger-only late lines (p29-10) never extend a concurrent record\'s live span', (t) => {
  const other = [
    [at('00:00'), 'slot-taken', 'o1', { settings: S(2) }],
    [at('00:00'), 'run-bound', 'o1', { runId: 'wf_o1', journalDir: '/nonexistent' }],
    [at('01:00'), 'slot-freed', 'o1', { outcome: 'set-aside' }],
  ]
  const late = [
    [at('03:00'), 'lead-entry', null, { by: 'heartbeat' }],
    [at('05:00'), 'lead-entry', null, { by: 'heartbeat' }],
    [at('06:00'), 'stopped', null, { cause: 'halt', inferred: false, calls: [] }],
  ]
  const bare = ledgerScore(t, slotBound(), [['other', other]])
  const out = ledgerScore(t, slotBound(), [['other', [...other, ...late]]])
  assert.deepEqual(out, bare)
})

test('Throughput counts the tasks whose Slot or lane holding overlaps a mid-run window (a --since split)', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', slotBound())
  const out = scored(home, ['--since', at('04:30'), '--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.deepEqual([out.guardrails.throughput.tasks, out.guardrails.throughput.allowanceHours, out.guardrails.throughput.breached], [3, 4.5, false],
    'd, e and f overlap 04:30; a, b and c ended before it, Slot and lane holding both')
  const split = scored(home, ['--since', at('04:10'), '--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.deepEqual([split.guardrails.throughput.tasks, split.guardrails.throughput.allowanceHours], [4, 6],
    'c\'s Slot ended at 04:00, but it integrates 04:00-04:20, inside the window: it earns its allowance too')
})

// A supersede's carried awaiting-integration tasks: c1-c4 were carried in from old-demo and only integrate here (no
// Slot in this record), one after another for an hour each from 01:10; s1 runs a Slot 00:00-01:00 and integrates
// 01:00-01:10. Running time is 00:00-04:16 (each lane-only stretch is under the 2 h cap): 4.267 h for five landed
// tasks. Counting Slots alone gave 1 task, a 1.5 h allowance and a false breach that withholds every round raise.
test('Throughput: lane-only landed tasks (a supersede\'s carried ones) earn their allowance; no false breach', (t) => {
  const home = tmpHome(t)
  const carried = ['c1', 'c2', 'c3', 'c4']
  const lanes = [['01:10', '02:10'], ['02:10', '03:10'], ['03:10', '04:10'], ['04:10', '04:16']]
  emitAll(home, 'demo', byTs([
    ...carried.map((c) => [at('00:00'), 'carried', c, { from: 'old-demo' }]),
    ...life('s1', { from: at('00:00'), to: at('01:00'), c: 2, lane: [at('01:00'), at('01:10')] }),
    ...carried.flatMap((c, i) => [
      [at(lanes[i][0]), 'lane-taken', c, {}],
      [at(lanes[i][1]), 'lane-freed', c, { release: 'merge', path: 'lead', triggers: [], conflict: false }],
      [at(lanes[i][1]), 'merged', c, { pr: 7 }],
    ]),
  ]))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  assert.deepEqual([out.merges.count, out.runningTime.hours], [5, 4.267])
  assert.deepEqual(out.guardrails.throughput, { value: 1.172, runningHours: 4.267, tasks: 5, allowanceHours: 7.5,
    bound: '<= 1.5 running h per task', baseline: null, breached: false })
  assert.deepEqual(Object.keys(out.guardrails), ['throughput', 'tokensPerMerge', 'setAsideRate', 'conflictRate', 'quotaStalls', 'reviewChurn'],
    'the Guardrails, in score.py GUARDRAILS\' order (the weigh() test pins that tuple)')
})

// ---- ADR 0064: an origin yield is a pause inside one Integration (R1-R4) -------------------------------------------
// x runs a Slot 09:00-10:00 (ready at 10:00) and integrates from 10:00; at 10:20 its lead yields the origin lane to
// another rollout's Integration (lane-freed release=origin), takes it again at 10:50, and merges at 11:00 with a
// resolved conflict. The yield's 30 minutes hold no lane.
function originYield({ first = { release: 'origin', origin: 'o/r' }, between = [] } = {}) {
  return byTs([
    ...life('x', { from: at('09:00'), to: at('10:00'), c: 2 }),
    [at('10:00'), 'lane-taken', 'x', {}],
    [at('10:20'), 'lane-freed', 'x', first],
    ...between,
    [at('10:50'), 'lane-taken', 'x', {}],
    [at('11:00'), 'lane-freed', 'x', { release: 'merge', path: 'integrator', triggers: ['conflict'], conflict: true }],
    [at('11:00'), 'merged', 'x', { pr: 7 }],
  ])
}

test('R1: an origin yield and its re-take are one Integration; the gap is no lane busy time', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', originYield())
  const out = scored(home, ['--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  assert.equal(out.lane.integrations, 1, 'one Integration across the yield')
  assert.equal(out.lane.conflicts, 1, 'its conflict, from its last holding')
  assert.equal(out.lane.integratorPath, 1, '… and its integrator path')
  assert.equal(out.headline.conflictRate, 1, 'conflict rate 1.0 (one conflicting Integration of one)')
  assert.equal(out.lane.busyHours, 0.5, '10:00-10:20 and 10:50-11:00: the 30-minute gap held no lane')
  assert.deepEqual(out.lane.waitsMinutes, [0], 'ready -> the first holding, at 10:00')
})

test('R2 (control): a set-aside release, its set-aside line and a hand-back between: two Integrations', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', originYield({
    first: { release: 'set-aside', path: 'lead', triggers: [], conflict: false },
    between: [[at('10:20'), 'set-aside', 'x', { stage: 'integrate', reasonClass: 'merge-task', setAsideAt: 'integration' }],
      [at('10:40'), 'handed-back', 'x', { via: 'retry', arm: 'integration' }]],
  }))
  const out = scored(home, ['--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  assert.equal(out.lane.integrations, 2)
})

test('R3: an origin yield, then a from-file carried line: each record counts its own Integration', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([
    ...life('x', { from: at('09:00'), to: at('10:00'), c: 2 }),
    [at('10:00'), 'lane-taken', 'x', {}],
    [at('10:20'), 'lane-freed', 'x', { release: 'origin', origin: 'o/r' }],
  ]))
  emitAll(home, 'demo2', byTs([
    [at('10:30'), 'carried', 'x', { from: 'demo' }],
    [at('10:50'), 'lane-taken', 'x', {}],
    [at('11:00'), 'lane-freed', 'x', { release: 'merge', path: 'lead', triggers: [], conflict: false }],
    [at('11:00'), 'merged', 'x', { pr: 7 }],
  ]))
  const a = scored(home, ['--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })], { rollout: 'demo' })
  const b = scored(home, ['--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })], { rollout: 'demo2' })
  assert.deepEqual([a.lane.integrations, b.lane.integrations], [1, 1], 'the carrying rollout counts its own, from its own first holding')
})

test('R4: an Integration begun before --since that continues inside the window counts 0 there, its conflict too', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', originYield())
  const out = scored(home, ['--since', at('10:30'), '--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  assert.equal(out.lane.integrations, 0)
  assert.equal(out.lane.conflicts, 0, 'the continuation\'s conflict is not counted')
})

test('weigh(): a trade only when both headlines it names are scored', () => {
  const body = [
    'import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("score", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'print(json.dumps([m.weigh("review-rounds-raise", {"handsOffRate": 0.8, "quality": None}),',
    '                  m.weigh("review-rounds-raise", {"handsOffRate": 0.8, "quality": 0.9}),',
    '                  m.weigh("slot-bound-raise", {"handsOffRate": 0.8, "quality": 0.9}),',
    '                  m.weigh("slot-bound-raise", {"handsOffRate": None, "quality": None}),',
    '                  m.weigh("quota-bound-lower", {"handsOffRate": 0.8, "quality": 0.9}), list(m.HEADLINES),',
    '                  m.weigh("no-such-rule", {"handsOffRate": 0.8, "quality": 0.9}), list(m.GUARDRAILS),',
    '                  m.weigh("plan-rejected-raise", {"handsOffRate": 0.8, "quality": 0.9})]))',
  ].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, SCORE], { encoding: 'utf8', env: { PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV } })
  assert.equal(r.status, 0, r.stderr)
  const [rrNull, rrTrade, slot, slotNull, lower, headlines, undeclared, guardrails, plan] = JSON.parse(r.stdout)
  assert.equal(rrNull.trade, null, 'Quality unscored: no trade')
  assert.deepEqual(rrTrade.trade, { gains: ['handsOffRate'], costs: ['quality'] })
  assert.deepEqual([slot.trade, slotNull.trade], [null, null], 'a slot-bound raise names no headline')
  assert.deepEqual([lower.serves, lower.risks, lower.trade], [['quotaStalls'], ['throughput'], null])
  assert.deepEqual(headlines, ['handsOffRate', 'quality'])
  assert.deepEqual(guardrails, ['throughput', 'tokensPerMerge', 'setAsideRate', 'conflictRate', 'quotaStalls', 'reviewChurn'])
  assert.deepEqual(undeclared, { serves: [], risks: guardrails, trade: null }, 'a rule RULE_EFFECTS does not declare fails closed: it risks every Guardrail')
  // Review churn's absolute bound (p21-3) withholds any raise, as it did when it landed: every raise risks it
  for (const w of [rrTrade, slot, plan]) assert.ok(w.risks.includes('reviewChurn'), JSON.stringify(w.risks))
  assert.deepEqual(plan.trade, { gains: ['handsOffRate'], costs: ['quality'] }, 'both round raises trade once Quality is scored')
})

// Every rule propose() can emit has a declared effect, so none reaches weigh()'s fail-closed default by accident: the
// rule names written in propose()'s source are exactly RULE_EFFECTS' keys. A new rule fails here until it is declared.
test('the rules propose() emits are exactly RULE_EFFECTS\' keys', () => {
  const body = [
    'import importlib.util, inspect, json, re, sys',
    'spec = importlib.util.spec_from_file_location("score", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'src = inspect.getsource(m.Score.propose)',
    'print(json.dumps([sorted(set(re.findall(r\'"([a-z]+(?:-[a-z]+)*-(?:raise|lower))"\', src))), sorted(m.RULE_EFFECTS)]))',
  ].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, SCORE], { encoding: 'utf8', env: { PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV } })
  assert.equal(r.status, 0, r.stderr)
  const [emitted, declared] = JSON.parse(r.stdout)
  assert.deepEqual(emitted, ['budget-count-raise', 'plan-rejected-raise', 'quota-bound-lower', 'review-rounds-raise', 'slot-bound-raise',
    'weight-measured-lower', 'weight-measured-raise'], 'the scan found the seven rules')
  assert.deepEqual(emitted, declared)
})

// The fail-closed default end to end: with review-rounds-raise's declaration removed in memory, a breached Throughput
// still withholds that raise (with no declaration it risks every Guardrail), never lets it through.
test('an undeclared rule\'s raise is withheld by any breached Guardrail', (t) => {
  const home = tmpHome(t)
  const ev = saturated(3, { settings: () => S(3, { max_review_rounds: 4 }) })
  ev.push([at('03:00'), 'set-aside', 't1', { stage: 'review', reasonClass: 'review-rounds', setAsideAt: 'run' }])
  ev.push([at('03:30'), 'set-aside', 't2', { stage: 'review', reasonClass: 'review-rounds', setAsideAt: 'run' }])
  emitAll(home, 'demo', byTs(ev))
  const settings = writeSettings(home, { parallel_ceiling: 4, max_review_rounds: 4 }, { guardrails: { hours_per_task: 1.0 } })
  const body = [
    'import importlib.util, sys',
    'spec = importlib.util.spec_from_file_location("score", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'del m.RULE_EFFECTS["review-rounds-raise"]',
    'sys.exit(m.main(sys.argv[2:]))',
  ].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, SCORE, '--rollout', 'demo', '--until', at('06:00'), '--settings', settings],
    { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.guardrails.throughput.breached, true, '4.5 running h against 3 h')
  const w = out.withheld.find((x) => x.rule === 'review-rounds-raise')
  assert.ok(w, JSON.stringify(out.proposals))
  assert.deepEqual([w.serves, w.risks], [[], ['throughput', 'tokensPerMerge', 'setAsideRate', 'conflictRate', 'quotaStalls', 'reviewChurn']])
  assert.match(w.reason, /^a raise while a Guardrail is breached: throughput /)
})

// ---- 5. edge cases --------------------------------------------------------------------------------------------

test('no merge: Throughput 0.0; zero running time: null, flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', [...life('a', { from: at('00:00'), to: at('02:00'), c: 2, outcome: 'set-aside' })])
  const out = scored(home, ['--until', at('03:00'), '--settings', writeSettings(home, {})])
  assert.equal(out.merges.count, 0)
  assert.equal(out.throughput, 0)
  assert.equal(out.headline.runningHours, 2)
  const z = scored(home, ['--since', at('02:30'), '--until', at('03:00')])
  assert.equal(z.throughput, null)
  assert.ok(has(z.flags, /^zero running time/))
  assert.deepEqual([z.guardrails.throughput.tasks, z.guardrails.throughput.breached], [0, false], 'zero running time never breaches')
})

test('no record: an empty score, flagged, exit 0', (t) => {
  const home = tmpHome(t)
  const out = scored(home, ['--until', at('03:00'), '--repo-slug', 'o/r'])
  assert.ok(has(out.flags, /^no record$/))
  assert.deepEqual(out.headline, { throughput: null, runningHours: 0, merges: 0, tokensPerMerge: null, setAsideRate: null, conflictRate: null, quotaStalls: 0,
    handsOffRate: null, quality: null, reviewChurn: null })
  assert.deepEqual(out.proposals, [])
})

test('a mid-run tail: an open Slot whose call is still active runs to --until, and the window is partial', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', [
    [at('00:00'), 'slot-taken', 'a', { settings: S(2) }],
    [at('00:00'), 'run-bound', 'a', { runId: 'wf_a', journalDir: '/nonexistent' }],
    [at('02:40'), 'call-journal', null, { runId: 'wf_a', status: 'running', startTime: ms(at('00:00')), durationMs: 160 * 60000 }],
  ])
  const out = scored(home, ['--until', at('03:00')])
  assert.equal(out.window.partial, true)
  assert.equal(out.window.activeEnd, Z(at('03:00')))
  assert.equal(out.runningTime.hours, 3)
})

test('a stale non-terminal journal: the Slot is capped at last activity + 30 min, never days later', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', [
    [at('08:00'), 'slot-taken', 'a', { settings: S(2) }],
    [at('08:00'), 'run-bound', 'a', { runId: 'wf_a', journalDir: '/nonexistent' }],
    [at('10:00'), 'call-journal', null, { runId: 'wf_a', status: 'running', startTime: ms(at('08:00')), durationMs: 2 * 3600e3 }],
  ])
  const out = scored(home, ['--until', D(8, '12:00')])
  assert.equal(out.window.partial, false)
  assert.equal(out.window.activeEnd, Z(at('10:30')))
  assert.equal(out.runningTime.hours, 2.5)
  assert.ok(has(out.flags, new RegExp(`^call wf_a never finished: capped at last activity \\+ 30 min \\(${Z(at('10:30')).replace(/\./g, '\\.')}\\)$`)))
  const nf = out.runningTime.excluded.find((e) => e.kind === 'never-finished')
  assert.deepEqual([nf.start, nf.end], [Z(at('10:30')), Z(D(8, '12:00'))])
})

test('a non-terminal journal with no durationMs falls back to the task\'s last record line, flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', [
    [at('08:00'), 'slot-taken', 'a', { settings: S(2) }],
    [at('08:00'), 'run-bound', 'a', { runId: 'wf_a', journalDir: '/nonexistent' }],
    [at('09:00'), 'quota-stall', 'a', {}],
    [at('09:10'), 'call-journal', null, { runId: 'wf_a', status: 'running' }],
  ])
  const out = scored(home, ['--until', at('20:00')])
  assert.equal(out.window.activeEnd, Z(at('09:30')), 'the task\'s last line (09:00) + 30 min')
  assert.ok(has(out.flags, /^call wf_a has no durationMs: \[\[a\]\]'s last activity is its last record line/))
})

test('a dead lead: a terminal call with its Slot left open is excluded past the grace, flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([
    ...life('a', { from: at('00:00'), to: at('09:00'), c: 2, journal: { durationMs: 2 * 3600e3 }, lane: [at('09:00'), at('09:10')] }),
  ]))
  const out = scored(home, ['--until', at('09:10')])
  assert.equal(out.runningTime.hours, 2.667, '00:00-02:30 and the 10-min Integration')
  const gap = out.runningTime.excluded.find((e) => e.kind === 'lead-absent')
  assert.deepEqual([gap.start, gap.end], [Z(at('02:30')), Z(at('09:00'))])
  assert.ok(has(out.flags, /^lead absent: \[\[a\]\]'s call wf_a ended at/))
})

// p29-12: reconcile stamps a Slot-ending row's events at its call's own end (here 02:00) and carries the moment the
// lead turned to it as reconciledAt (09:00). The Slot reads to that release, so the dead-lead reading above holds
// unchanged; the ready line at the call's end makes the lane wait the true one.
test('a slot-freed stamped at its call\'s end reads to its reconciledAt: lead absent as before, the true lane wait', (t) => {
  const home = tmpHome(t)
  const late = { stamp: 'call-end', reconciledAt: Z(at('09:00')) }
  emitAll(home, 'demo', byTs([
    [at('00:00'), 'slot-taken', 'a', { settings: S(2), start: 'start' }],
    [at('00:00'), 'run-bound', 'a', { runId: 'wf_a', journalDir: '/nonexistent/workflows', call: 'task' }],
    [at('02:00'), 'slot-freed', 'a', { outcome: 'ready', ...late }],
    [at('02:00'), 'ready', 'a', { pr: 7, ...late }],
    [at('09:00'), 'call-journal', null, { runId: 'wf_a', status: 'completed', mode: 'task', startTime: ms(at('00:00')), durationMs: 2 * 3600e3, tokens: 100000 }],
    [at('09:00'), 'lane-taken', 'a', {}],
    [at('09:10'), 'lane-freed', 'a', { release: 'merge', path: 'lead', triggers: [], conflict: false }],
    [at('09:10'), 'merged', 'a', { pr: 7 }],
  ]))
  const out = scored(home, ['--until', at('09:10')])
  assert.equal(out.runningTime.hours, 2.667, 'as the dead-lead case: 00:00-02:30 and the 10-min Integration')
  const gap = out.runningTime.excluded.find((e) => e.kind === 'lead-absent')
  assert.deepEqual([gap.start, gap.end], [Z(at('02:30')), Z(at('09:00'))])
  assert.ok(has(out.flags, /^lead absent: \[\[a\]\]'s call wf_a ended at/))
  assert.deepEqual(out.lane.waitsMinutes, [420], 'the wait for the lane runs from the call\'s end, not the lead\'s turn')
  // Control: the same record with no reconciledAt reads the Slot as freed at the call's end, with no lead absence.
  const home2 = tmpHome(t)
  emitAll(home2, 'demo', byTs([
    [at('00:00'), 'slot-taken', 'a', { settings: S(2), start: 'start' }],
    [at('00:00'), 'run-bound', 'a', { runId: 'wf_a', journalDir: '/nonexistent/workflows', call: 'task' }],
    [at('02:00'), 'slot-freed', 'a', { outcome: 'ready' }],
    [at('09:00'), 'call-journal', null, { runId: 'wf_a', status: 'completed', mode: 'task', startTime: ms(at('00:00')), durationMs: 2 * 3600e3, tokens: 100000 }],
  ]))
  const out2 = scored(home2, ['--until', at('09:10')])
  assert.ok(!out2.runningTime.excluded.some((e) => e.kind === 'lead-absent'), 'no reconciledAt: no lead-absent gap')
})

// fold-journals stamps a call-journal line with the fold time (here 12:00), so a split at 06:00 must still read it.
test('journals folded after --until are read, and each call is clamped to --until', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([
    ...life('a', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')], fold: at('12:00') }),
    ...life('b', { from: at('00:00'), to: at('10:00'), c: 2, lane: [at('10:00'), at('10:10')], tokens: 300000, fold: at('12:00') }),
  ]))
  const early = scored(home, ['--until', at('06:00')])
  assert.equal(early.runningTime.hours, 6, 'b\'s call ran past 06:00: its Slot is active to --until')
  assert.deepEqual(early.runningTime.excluded, [])
  assert.equal(early.window.partial, true, 'a Slot still running at --until')
  assert.equal(early.merges.count, 1)
  assert.equal(early.headline.tokensPerMerge, 400000, 'both calls started in the window')
  assert.ok(!has(early.flags, /never finished|no call journal/))
  const whole = scored(home, ['--until', at('12:00')])
  assert.equal(whole.runningTime.hours, 10.167)
  assert.equal(whole.window.partial, false)
  assert.equal(whole.headline.tokensPerMerge, 200000)
})

// A restart after a dead lead re-takes the open Slot (keeping its first start) and binds a second call: the gap
// between the first call's last activity and the second call's start is not running time.
test('a dead lead inside one Slot: the gap between its calls is excluded and labelled', (t) => {
  const restart = (wf1) => byTs([
    [at('00:00'), 'slot-taken', 'a', { settings: S(2) }],
    [at('00:00'), 'run-bound', 'a', { runId: 'wf1', journalDir: '/nonexistent', call: 'task' }],
    [at('09:00'), 'slot-taken', 'a', { settings: S(2) }],
    [at('09:00'), 'run-bound', 'a', { runId: 'wf2', journalDir: '/nonexistent', call: 'task' }],
    [at('10:00'), 'slot-freed', 'a', { outcome: 'ready' }],
    [at('11:00'), 'call-journal', null, { runId: 'wf1', startTime: ms(at('00:00')), durationMs: 3600e3, tokens: 5, ...wf1 }],
    [at('11:00'), 'call-journal', null, { runId: 'wf2', status: 'completed', startTime: ms(at('09:00')), durationMs: 3600e3, tokens: 5 }],
  ])
  const home = tmpHome(t)
  emitAll(home, 'demo', restart({ status: 'running' }))
  const out = scored(home, ['--until', at('10:00')])
  assert.equal(out.runningTime.hours, 2.5, '00:00-01:30 (wf1 + grace) and 09:00-10:00 (wf2)')
  assert.deepEqual(out.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [['never-finished', Z(at('01:30')), Z(at('09:00'))]])
  assert.ok(has(out.flags, /^call wf1 never finished: its last activity was .*; wf2 re-took \[\[a\]\]'s Slot at /))
  assert.equal(out.window.activeEnd, Z(at('10:00')))

  const home2 = tmpHome(t)
  emitAll(home2, 'demo', restart({ status: 'failed' }))
  const out2 = scored(home2, ['--until', at('10:00')])
  assert.equal(out2.runningTime.hours, 2.5)
  assert.deepEqual(out2.runningTime.excluded.map((e) => [e.kind, e.start, e.end]), [['lead-absent', Z(at('01:30')), Z(at('09:00'))]])
  assert.ok(has(out2.flags, /^lead absent: \[\[a\]\]'s call wf1 ended at .*; the next call wf2 started at /))
})

// p57-4 (gap 3, thread-skill-rollout-2026-10-31's shape): a gate-pending resume keeps its runId and rewrites its journal
// with a new startTime, and fold-journals writes one call-journal line per segment. a's call runs 00:00-01:59 and sets
// the task aside at its gate; signed at 05:00, the resume re-takes its Slot and runs the same runId 05:00-06:59. b merges
// at 01:10, so the tokens read at an --until before the resume.
const resumed = (segments) => byTs([
  ...life('b', { from: at('00:00'), to: at('01:00'), c: 2, lane: [at('01:00'), at('01:10')] }),
  [at('00:00'), 'slot-taken', 'a', { settings: S(2), start: 'start' }],
  [at('00:00'), 'run-bound', 'a', { runId: 'wf_r', journalDir: '/nonexistent', call: 'task' }],
  [at('02:00'), 'set-aside', 'a', { stage: 'gate', reasonClass: 'gate', setAsideAt: 'gate' }],
  [at('02:00'), 'slot-freed', 'a', { outcome: 'set-aside' }],
  [at('05:00'), 'gate-signed', 'a', { standing: false, gates: 1 }],
  [at('05:00'), 'slot-taken', 'a', { settings: S(2), start: 'resume' }],
  [at('05:00'), 'run-bound', 'a', { runId: 'wf_r', journalDir: '/nonexistent', call: 'task', resumedFrom: 'wf_r' }],
  [at('07:00'), 'slot-freed', 'a', { outcome: 'ready' }],
  [at('07:00'), 'ready', 'a', { pr: 8 }],
  [at('07:00'), 'lane-taken', 'a', {}],
  [at('07:10'), 'lane-freed', 'a', { release: 'merge', path: 'lead', triggers: [], conflict: false }],
  [at('07:10'), 'merged', 'a', { pr: 8 }],
  ...segments.map(([start, tokens]) => [at('09:00'), 'call-journal', null, { runId: 'wf_r', status: 'completed', mode: 'task',
    startTime: ms(at(start)), durationMs: 2 * 3600e3 - 60000, tokens }]),
])

test('a resumed call (p57-4): with both segments folded the resumed Slot is active for its journal\'s span, no lead absent, tokens the two segments\' sum; the first alone reads lead-absent; each segment held to the window', (t) => {
  const run = (segments, args) => {
    const home = tmpHome(t)
    emitAll(home, 'demo', resumed(segments))
    return scored(home, args)
  }
  const both = run([['00:00', 100000], ['05:00', 300000]], ['--until', at('08:00')])
  assert.equal(both.runningTime.hours, 4.167, 'a\'s two Slots 00:00-02:00 (b inside it) and 05:00-07:00, its lane 07:00-07:10')
  assert.ok(!both.runningTime.excluded.some((e) => e.kind === 'lead-absent') && !has(both.flags, /lead absent/), JSON.stringify(both.flags))
  assert.equal(both.headline.tokensPerMerge, 250000, '(100000 + 100000 + 300000) / 2 merges')
  const first = run([['00:00', 100000]], ['--until', at('08:00')])
  assert.ok(has(first.flags, /^lead absent: \[\[a\]\]'s call wf_r ended at .* but its Slot stayed open until /), 'control: the resumed Slot reads lead-absent')
  assert.equal(first.headline.tokensPerMerge, 100000)
  // (i) --until between the segments: the resumed segment adds nothing, and the reading is the one without its line
  const pick = (o) => JSON.stringify([o.runningTime, o.flags.filter((f) => !f.startsWith('escapes: ')), o.headline, o.window]) // escapes names its temp HOME
  assert.equal(pick(run([['00:00', 100000], ['05:00', 300000]], ['--until', at('04:00')])), pick(run([['00:00', 100000]], ['--until', at('04:00')])))
  // (ii) --since between the segments' startTimes: the tokens are the second segment's alone
  assert.equal(run([['00:00', 100000], ['05:00', 300000]], ['--since', at('03:00'), '--until', at('08:00')]).headline.tokensPerMerge, 300000)
})

test('a call-journal line with no startTime beside an int segment (p57-4): the run-bound reads the int segment; its tokens are placed by the runId\'s first run-bound', (t) => {
  const record = byTs([
    [at('00:00'), 'slot-taken', 'a', { settings: S(2), start: 'start' }],
    [at('00:00'), 'run-bound', 'a', { runId: 'wf_q', journalDir: '/nonexistent', call: 'task' }],
    [at('02:00'), 'slot-freed', 'a', { outcome: 'ready' }],
    [at('02:00'), 'ready', 'a', { pr: 7 }],
    [at('02:00'), 'lane-taken', 'a', {}],
    [at('02:10'), 'lane-freed', 'a', { release: 'merge', path: 'lead', triggers: [], conflict: false }],
    [at('02:10'), 'merged', 'a', { pr: 7 }],
    // the untimed line first: once a terminal line is there, the writer skips an untimed one (run_record's fold)
    [at('03:00'), 'call-journal', null, { runId: 'wf_q', status: 'completed', mode: 'task', tokens: 50 }],
    [at('03:00'), 'call-journal', null, { runId: 'wf_q', status: 'completed', mode: 'task', startTime: ms(at('00:05')), durationMs: 3600e3, tokens: 100 }],
  ])
  const home = tmpHome(t)
  emitAll(home, 'demo', record)
  const out = scored(home, ['--since', at('00:00'), '--until', at('03:00')])
  assert.ok(has(out.flags, /^lead absent: \[\[a\]\]'s call wf_q ended at 2026-10-05T01:05:00\.000Z/), 'the int segment\'s end, never the untimed line\'s')
  assert.equal(out.headline.tokensPerMerge, 150)
  assert.equal(scored(home, ['--since', at('00:02'), '--until', at('03:00')]).headline.tokensPerMerge, 100, 'the untimed line sits at the run-bound, 00:00')
})

test('no call journal: the Slot ends at its slot-freed, flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', life('a', { from: at('00:00'), to: at('02:00'), c: 2, journal: false, lane: [at('02:00'), at('02:10')] }))
  const out = scored(home, ['--until', at('03:00')])
  assert.equal(out.runningTime.hours, 2.167)
  assert.ok(has(out.flags, /^no call journal for \[\[a\]\]: its Slot ends at its slot-freed$/))
  assert.equal(out.headline.tokensPerMerge, null)
  assert.equal(out.guardrails.tokensPerMerge.value, 'unknown')
})

test('load: an overlapping same-host record counts; another host\'s lines are parsed and ignored; reviews and tunings never', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  emitAll(home, 'other-run', byTs(life('z', { from: at('01:00'), to: at('03:00'), c: 2, lane: [at('03:00'), at('03:10')] })))
  emitAll(home, 'old-run', byTs(life('y', { from: D(1, '01:00'), to: D(1, '03:00'), c: 2 })))
  emitAll(home, 'x', [tuningLine(at('02:00'), 't-z', [at('01:00'), at('02:00'), null, null])])
  emitAll(home, 'x', [[at('02:00'), 'review-round', null, { repo: 'o/r', head: 'abc', digest: 'd' }, null]])
  const foreign = { v: 1, ts: '2026-10-05T01:00:00.000Z', host: 'elsewhere-box', rollout: 'far-run', task: 'q', kind: 'slot-taken', settings: S(9) }
  fs.appendFileSync(path.join(evDir(home), 'far-run.jsonl'), JSON.stringify(foreign) + '\n' + JSON.stringify({ ...foreign, kind: 'merged', ts: '2026-10-05T02:00:00.000Z' }) + '\n')
  const out = scored(home, ['--until', at('06:00')])
  assert.deepEqual(out.load.rollouts.map((r) => [r.rollout, r.start, r.end, r.slotsTaken, r.merges]), [['other-run', Z(at('01:00')), Z(at('03:10')), 1, 1]])
  assert.equal(out.load.otherHostLinesIgnored, 2)
  assert.notEqual(out.host, 'elsewhere-box')
})

// demo ran Mon 00:00-02:10; other ran Tue 00:00-05:10; the Reflection runs Wed. Load is the overlap with demo's running
// time, never with the [since, until] window, so a later rollout is no load.
test('load: a Reflection run long after the rollout never counts a later same-host rollout', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(life('a', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] })))
  emitAll(home, 'other', byTs(life('z', { from: D(6, '00:00'), to: D(6, '05:00'), c: 2, lane: [D(6, '05:00'), D(6, '05:10')] })))
  emitAll(home, 'during', byTs(life('y', { from: at('01:00'), to: at('04:00'), c: 2 })))
  const out = scored(home, ['--until', D(7, '00:00')])
  assert.equal(out.runningTime.hours, 2.167)
  assert.deepEqual(out.load.rollouts.map((r) => [r.rollout, r.start, r.end, r.hours]), [['during', Z(at('01:00')), Z(at('02:10')), 1.167]],
    'only the overlap with demo\'s running time: other is no load, during counts up to 02:10')
})

// The 3.0.0 E2E's row 16: busy took two Slots at 00:00 and, its calls running long, wrote nothing after 00:25, so
// its last line precedes demo's run (01:00-01:40). Its Slots are still open, so it is load through the run. done
// freed its only Slot at 00:20 before the run began: no load. lost took a Slot on Sunday and never freed it: its
// span is bounded by this run's window, so it counts against this run and is flagged, never counted forever.
test('load: a quiet concurrent record with open Slots counts through the run; a freed one does not; a lost slot-freed is flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(life('a', { from: at('01:00'), to: at('01:30'), c: 2, lane: [at('01:30'), at('01:40')] })))
  emitAll(home, 'busy', [
    [at('00:00'), 'slot-taken', 'p65-1', { settings: S(5), start: 'start' }],
    [at('00:00'), 'slot-taken', 'p66-1', { settings: S(5), start: 'start' }],
    [at('00:25'), 'run-bound', 'p66-1', { runId: 'wf_p66', journalDir: '/nonexistent/workflows', call: 'task' }],
  ])
  emitAll(home, 'done', byTs(life('y', { from: at('00:00'), to: at('00:20'), c: 2 })))
  emitAll(home, 'lost', [[D(4, '09:00'), 'slot-taken', 'q', { settings: S(1), start: 'start' }]])
  const out = scored(home, ['--until', D(7, '00:00')])
  assert.equal(out.runningTime.hours, 0.667)
  assert.deepEqual(out.load.rollouts.map((r) => [r.rollout, r.start, r.end, r.hours, r.slotsTaken, r.slotsOpen]), [
    ['busy', Z(at('01:00')), Z(at('01:40')), 0.667, 0, 2],
    ['lost', Z(at('01:00')), Z(at('01:40')), 0.667, 0, 1],
  ], 'busy and lost are live through the run on their open Slots; done is not')
  assert.ok(has(out.flags, /^load: \[\[busy\]\] has 2 Slot\(s\) with no slot-freed \(\[\[p65-1\]\], \[\[p66-1\]\]\): read as live past its last line \(2026-10-05T00:25:00\.000Z\) to this run's end; a lost slot-freed overcounts it$/), out.flags.join('\n'))
  assert.ok(has(out.flags, /^load: \[\[lost\]\] has 1 Slot\(s\) with no slot-freed \(\[\[q\]\]\)/))
  assert.ok(!has(out.flags, /\[\[done\]\]/))
})

test('reviews and tunings are refused as the scored rollout (exit 2)', (t) => {
  const home = tmpHome(t)
  for (const r of ['reviews', '[[tunings]]']) {
    const x = score(home, ['--until', at('03:00')], { rollout: r })
    assert.equal(x.status, 2, r)
    assert.match(x.stderr, /^score: rollout '(reviews|tunings)' is reserved/)
    assert.equal(x.stdout, '')
  }
})

test('an unparsable line is skipped and flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  fs.appendFileSync(path.join(evDir(home), 'demo.jsonl'), '{"v":1,"ts":"2026-10-05T0\n')
  const out = scored(home, ['--until', at('06:00')])
  assert.ok(has(out.flags, /^1 record line\(s\) did not parse: skipped$/))
  assert.equal(out.merges.count, 3)
})

test('--since/--until take +10/+11 offsets across the DST change; a naive stamp is exit 2', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([
    ...life('a', { from: '2026-10-03T14:00:00Z', to: '2026-10-03T17:00:00Z', c: 2, lane: ['2026-10-03T17:00:00Z', '2026-10-03T17:10:00Z'] }),
  ]))
  // 2026-10-04 00:00+10:00 is 03T14:00Z; 04:10+11:00 is 03T17:10Z (Melbourne moved to +11 at 02:00 local)
  const out = scored(home, ['--since', '2026-10-04T00:00:00+10:00', '--until', '2026-10-04T04:10:00+11:00'])
  assert.equal(out.window.since, '2026-10-03T14:00:00.000Z')
  assert.equal(out.window.until, '2026-10-03T17:10:00.000Z')
  assert.equal(out.runningTime.hours, 3.167)
  const bad = score(home, ['--until', '2026-10-04T04:10:00'])
  assert.equal(bad.status, 2)
  assert.match(bad.stderr, /^score: ts .* has no offset or Z\n$/)
})

test('null repo: nothing proposed, flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', slotBound())
  const out = scored(home, ['--until', at('12:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 }, { repo: null })])
  assert.equal(out.repo, null)
  assert.equal(out.binding.constraint, 'slot-bound')
  assert.deepEqual(out.proposals, [])
  assert.deepEqual(out.withheld, [])
  assert.ok(has(out.flags, /^no repo identity \(no GitHub origin\): nothing to tune, no baseline kept$/))
})

test('a --note given as the --rollout path is read; an unreadable --note is exit 1', (t) => {
  const home = tmpHome(t)
  const note = writeNote(home, { parallel_ceiling: 5, captured: '2026-10-04' })
  emitAll(home, 'demo-rollout-2026-10-04', byTs(saturated(5)))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })], { rollout: note })
  assert.equal(out.rollout, 'demo-rollout-2026-10-04')
  assert.equal(out.proposals[0].ranAtCause, 'ran at 5 by a rollout-note override; rollouts.toml has said 3 since before this rollout was scheduled')
  const bad = score(home, ['--note', path.join(home, 'missing.md')])
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /^score: cannot read --note /)
})

test('score.py and the escapes.py and ledger.py it loads parse as python 3.8, and score.py writes nothing into the events dir', (t) => {
  for (const script of [SCORE, ESCAPES, LEDGER]) {
    const r = spawnSync('python3', ['-B', '-c', 'import ast, sys\nast.parse(open(sys.argv[1]).read(), sys.argv[1], feature_version=(3, 8))', script], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${path.basename(script)}: ${r.stderr}`)
  }
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(saturated(3)))
  const before = fs.readdirSync(evDir(home)).map((f) => [f, fs.readFileSync(path.join(evDir(home), f), 'utf8')])
  scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.deepEqual(fs.readdirSync(evDir(home)).map((f) => [f, fs.readFileSync(path.join(evDir(home), f), 'utf8')]), before)
})

// ---- Review churn (p21-3, ADR 0037 d1) ----------------------------------------------------------------------------
// Engine rounds are the record's review-verdict lines (reconcile-rollout.py writes one per judged master-review round);
// /fresh-review rounds are reviews.jsonl's review-round lines (p15-7). Churn = Σregression / Σfindings over both.

const rv = (ts, task, round, verdict, findings, original, regression, extra = {}) =>
  [ts, 'review-verdict', task, { round, verdict, findings, original, regression, digest: `d-${task}-${round}`, ...extra }]
const rr = (ts, fields) => [ts, 'review-round', null, fields, null]

// t1: r1 changes (3 original), r2 changes (2 regression, answering r1's fix), r3 approve; merged. Head-less, so each
// line's identity is its digest.
function churnFixture() {
  return byTs([
    ...life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] }),
    rv(at('00:30'), 't1', 1, 'changes', 3, 3, 0),
    rv(at('01:00'), 't1', 2, 'changes', 2, 0, 2),
    rv(at('01:30'), 't1', 3, 'approve', 0, 0, 0),
  ])
}

test('(a) review churn: a round that only answers the last round\'s fix scores churn > 0, with rounds per landed task', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', churnFixture())
  const out = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.equal(out.reviewChurn.value, 0.4)
  assert.deepEqual([out.reviewChurn.findings, out.reviewChurn.original, out.reviewChurn.regression, out.reviewChurn.unclassified, out.reviewChurn.rounds], [5, 3, 2, 0, 3])
  assert.deepEqual(out.reviewChurn.engine, { rounds: 3, findings: 5, original: 3, regression: 2, unclassified: 0, landedTasks: 1, roundsPerLandedTask: 3 })
  assert.deepEqual(out.reviewChurn.freshReview, { rounds: 0, findings: 0, original: 0, regression: 0, unclassified: 0, unattributed: 0 })
  assert.deepEqual(out.guardrails.reviewChurn, { value: 0.4, bound: '<=40%', baseline: null, breached: false, roundsPerLandedTask: 3 })
  assert.ok(!has(out.flags, /review churn unknown/))
})

test('(b) review churn: a one-round task approved first time scores 0.0, not null', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] }),
    rv(at('01:00'), 't1', 1, 'approve', 0, 0, 0)]))
  const out = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.equal(out.reviewChurn.value, 0)
  assert.equal(out.reviewChurn.engine.roundsPerLandedTask, 1)
  assert.equal(out.guardrails.reviewChurn.value, 0)
  assert.equal(out.guardrails.reviewChurn.breached, false)
})

test('(c) review churn: no round recorded reads as unknown, never 0', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] })))
  const out = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.equal(out.reviewChurn.value, null)
  assert.equal(out.reviewChurn.rounds, 0)
  assert.equal(out.guardrails.reviewChurn.value, 'unknown')
  assert.equal(out.guardrails.reviewChurn.breached, false, 'a null guardrail never breaches')
  assert.ok(has(out.flags, /^review churn unknown: no review rounds recorded$/))
  assert.ok(has(out.flags, /^review churn: landed task\(s\) with no recorded review round: \[\[t1\]\]/))
  assert.equal(out.reviewChurn.engine.roundsPerLandedTask, null)
})

function gitOrigin(dir, url) {
  fs.mkdirSync(dir, { recursive: true })
  for (const args of [['init', '-q', dir], ['-C', dir, 'remote', 'add', 'origin', url]]) {
    const r = spawnSync('git', args, { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir, GIT_CONFIG_NOSYSTEM: '1' } })
    assert.equal(r.status, 0, r.stderr)
  }
  return dir
}

test('(d) review churn: /fresh-review rounds are attributed by repo (owner/name or path), deduped on (repo, doc) else (repo, head, digest)', (t) => {
  const home = tmpHome(t)
  const clone = gitOrigin(path.join(home, 'clone'), 'https://github.com/O/R.git')
  const other = gitOrigin(path.join(home, 'other'), 'git@github.com:o/other.git')
  emitAll(home, 'demo', byTs(life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] })))
  const c = (findings, original, regression) => ({ findings, original, regression })
  emitAll(home, 'x', [
    rr(at('00:10'), { repo: 'O/R', head: 'h1', digest: 'g1', doc: 'docs/reviews/a.md', ...c(4, 4, 0) }),
    rr(at('00:20'), { repo: 'O/R', head: 'h1', digest: 'g1', doc: 'docs/reviews/a.md', ...c(4, 3, 1) }), // same (repo, doc): the latest kept
    rr(at('00:30'), { repo: 'O/R', head: 'h2', digest: 'g2', doc: 'docs/reviews/b.md', ...c(2, 0, 2) }),
    rr(at('00:31'), { repo: 'O/R', head: 'h2', digest: 'g2', doc: 'docs/reviews/c.md', ...c(2, 0, 2) }), // another doc: a round of its own
    rr(at('00:40'), { repo: clone, head: 'h3', digest: 'g3', ...c(1, 1, 0) }), // by path
    rr(at('00:41'), { repo: clone, head: 'h3', digest: 'g3', ...c(1, 1, 0) }), // doc-less duplicate: collapses
    rr(at('00:50'), { repo: path.join(clone, '.claude', 'worktrees', 'gone'), head: 'h4', digest: 'g4', ...c(2, 1, 0) }), // a deleted worktree
    rr(at('01:00'), { repo: 'o/other', head: 'h5', digest: 'g5', ...c(9, 0, 9) }), // another repo
    rr(at('01:01'), { repo: other, head: 'h6', digest: 'g6', ...c(9, 0, 9) }), // another repo by path
    // swept into the window at a landing's end, but reviewed long before it: its round is not this window's
    rr(at('01:10'), { repo: 'O/R', head: 'h7', digest: 'g7', doc: 'docs/reviews/old.md', reviewedAt: '2026-01-01T00:00:00.000Z', ...c(8, 0, 8) }),
  ])
  // a.md's latest (4: 3 original, 1 regression), b.md and c.md (2 regression each), the clone (1 original) and the
  // deleted worktree (2: 1 original, 1 unclassified); o/other and the other clone are another repo's
  const bySlug = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.deepEqual(bySlug.reviewChurn.freshReview, { rounds: 5, findings: 11, original: 5, regression: 5, unclassified: 1, unattributed: 0 })
  assert.equal(bySlug.reviewChurn.value, 0.4545)
  const bySettings = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, {}, { repo: 'o/r' })])
  assert.deepEqual(bySettings.reviewChurn.freshReview, bySlug.reviewChurn.freshReview, '--settings\' repo with no --repo-slug')
  const none = scored(home, ['--until', at('06:00')])
  assert.deepEqual(none.reviewChurn.freshReview, { rounds: 0, findings: 0, original: 0, regression: 0, unclassified: 0, unattributed: 7 })
  assert.equal(none.reviewChurn.value, null)
  assert.ok(has(none.flags, /^review churn: 7 \/fresh-review round\(s\) in reviews\.jsonl could not be attributed/))
})

test('(e) review churn: one verdict_key dedupe feeds both the sums and rounds per landed task', (t) => {
  // a replayed head-less r1 (same digest, later ts: what a signed-gate resume writes when the writer skip is bypassed)
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...churnFixture(), rv(at('01:45'), 't1', 1, 'changes', 3, 3, 0)]))
  const out = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.equal(out.reviewChurn.value, 0.4)
  assert.equal(out.reviewChurn.engine.rounds, 3)
  assert.equal(out.reviewChurn.engine.roundsPerLandedTask, 3, 'not 4')
  // two r1 lines with the same head and different digests: one round, the first line's findings
  const same = tmpHome(t)
  emitAll(same, 'demo', byTs([...life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] }),
    rv(at('00:30'), 't1', 1, 'changes', 4, 2, 2, { head: 'a'.repeat(40), digest: 'first' }),
    rv(at('00:40'), 't1', 1, 'changes', 1, 1, 0, { head: 'a'.repeat(40), digest: 'second' })]))
  const s = scored(same, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.deepEqual([s.reviewChurn.engine.rounds, s.reviewChurn.engine.findings, s.reviewChurn.value, s.reviewChurn.engine.roundsPerLandedTask], [1, 4, 0.5, 1])
  // two head-less r1 lines with different digests (a fresh re-judge after a cache miss): two rounds, both counted
  const two = tmpHome(t)
  emitAll(two, 'demo', byTs([...life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] }),
    rv(at('00:30'), 't1', 1, 'changes', 4, 2, 2, { digest: 'one' }),
    rv(at('00:40'), 't1', 1, 'changes', 1, 1, 0, { digest: 'two' })]))
  const w = scored(two, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.deepEqual([w.reviewChurn.engine.rounds, w.reviewChurn.engine.findings, w.reviewChurn.engine.roundsPerLandedTask], [2, 5, 2])
})

// p34-5 F15: a round first recorded in the window but reviewed before it (land.sh's sweep of a skipped arrival emit)
// counts in no window (a round belongs to the window it was reviewed in, Lachy's 2026-10-28 ruling), and is flagged
// when it is this score's repo's: never another repo's or an unattributed one. Its reviewedAt may sit on its pending
// line alone: the reader fills it from the newest line of the doc that carries one.
test('(e2) review churn: a round first recorded in the window but reviewed before it is counted in no window and flagged', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs(life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] })))
  const c = (findings, original, regression) => ({ findings, original, regression })
  emitAll(home, 'x', [
    rr(at('00:30'), { repo: 'o/r', head: 'h1', digest: 'g1', doc: 'docs/reviews/swept.md', reviewedAt: '2026-01-01T00:00:00.000Z', ...c(4, 4, 0) }),
    rr(at('00:40'), { repo: 'o/other', head: 'h2', digest: 'g2', doc: 'docs/reviews/other.md', reviewedAt: '2026-01-01T00:00:00.000Z', ...c(3, 3, 0) }),
    rr(at('00:50'), { repo: 'o/r', head: 'h3', digest: 'g3', doc: 'docs/reviews/f.md', status: 'pending', reviewedAt: '2026-01-02T00:00:00.000Z', ...c(2, 2, 0) }),
    rr(at('01:00'), { repo: 'o/r', head: 'h3', digest: 'g3', doc: 'docs/reviews/f.md', status: 'consumed', ...c(2, 1, 1) }),
  ])
  const late = /^review churn: (\d+) \/fresh-review round\(s\) first recorded in this window but reviewed before it: counted in no window$/
  const mine = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.deepEqual(mine.reviewChurn.freshReview, { rounds: 0, findings: 0, original: 0, regression: 0, unclassified: 0, unattributed: 0 })
  assert.deepEqual(mine.flags.filter((f) => late.test(f)).map((f) => f.match(late)[1]), ['2'], JSON.stringify(mine.flags))
  const none = scored(home, ['--until', at('06:00')])
  assert.deepEqual(none.reviewChurn.freshReview.unattributed, 0, 'a late round is never unattributed')
  assert.ok(!has(none.flags, late), 'an unattributed late round is never counted')
})

// A Slot-bound run (saturated(3)) whose t1 review rounds churned 50%.
const churned = () => byTs([...saturated(3), rv(at('01:00'), 't1', 1, 'changes', 2, 1, 1)])

test('(f) review churn: 50% against the 40% bound is breached, and a raise is withheld naming it', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', churned())
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.equal(out.binding.constraint, 'slot-bound')
  assert.deepEqual(out.guardrails.reviewChurn, { value: 0.5, bound: '<=40%', baseline: null, breached: true, roundsPerLandedTask: 1 })
  assert.deepEqual(out.proposals, [])
  assert.match(out.withheld[0].reason, /^a raise while a Guardrail is breached: reviewChurn 0\.5 \(baseline None, bound <=40%\)$/)
  assert.ok(has(out.flags, /^review churn: landed task\(s\) with no recorded review round: \[\[t2\]\], \[\[t3\]\]/))
  signsHold(out)
})

test('(g) review churn: [guardrails] review_churn_pct 60 raises the bound, and the raise is proposed', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', churned())
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 }, { guardrails: { review_churn_pct: 60 } })])
  assert.deepEqual(out.guardrails.reviewChurn, { value: 0.5, bound: '<=60%', baseline: null, breached: false, roundsPerLandedTask: 1 })
  assert.equal(out.proposals[0].key, 'parallel_ceiling')
})

test('(h) the p21-2 hand-off: the headline\'s reviewChurn slot carries reviewChurn.value', (t) => {
  // p21-2 gave the headline (tune.py's `scores`) a reviewChurn slot and landed second, so it wired the slot: the
  // tripwire p21-3 left is now a plain assertion, never vacuous.
  const home = tmpHome(t)
  emitAll(home, 'demo', churnFixture())
  const out = scored(home, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.ok('reviewChurn' in out.headline, JSON.stringify(out.headline))
  assert.equal(out.reviewChurn.value, 0.4)
  assert.equal(out.headline.reviewChurn, out.reviewChurn.value)
})

// t1 merged, with review-verdict lines given as [hh:mm, round, verdict, findings, original, regression]
const landedWith = (...verdicts) => byTs([...life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] }),
  ...verdicts.map(([ts, round, verdict, f, o, r]) => rv(at(ts), 't1', round, verdict, f, o, r))])

test('(i) review churn: findings none of which was classified read as unknown, never 0, and never breach', (t) => {
  // a head-less round (or no tree, or no path:line cite): 3 findings, 0 original, 0 regression
  const home = tmpHome(t)
  emitAll(home, 'demo', landedWith(['00:30', 1, 'changes', 3, 0, 0], ['01:00', 2, 'approve', 0, 0, 0]))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, {}, { guardrails: { review_churn_pct: 0 } })])
  assert.equal(out.reviewChurn.value, null)
  assert.deepEqual([out.reviewChurn.findings, out.reviewChurn.original, out.reviewChurn.regression, out.reviewChurn.unclassified, out.reviewChurn.rounds], [3, 0, 0, 3, 2])
  assert.equal(out.guardrails.reviewChurn.value, 'unknown')
  assert.equal(out.guardrails.reviewChurn.breached, false, 'unknown never breaches, not even a 0% bound')
  assert.ok(has(out.flags, /^review churn unknown: 3 finding\(s\), none classified \(no head, no tree or no path:line cite\)$/))
  assert.ok(!has(out.flags, /no review rounds recorded/))
  assert.ok(!has(out.flags, /low coverage/), 'the unknown flag says it, once')
})

test('(j) review churn: more than half the findings unclassified is flagged low coverage; half is not', (t) => {
  const low = tmpHome(t)
  emitAll(low, 'demo', landedWith(['00:30', 1, 'changes', 5, 1, 1]))
  const l = scored(low, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.equal(l.reviewChurn.value, 0.2)
  assert.equal(l.reviewChurn.unclassified, 3)
  assert.ok(has(l.flags, /^review churn: low coverage: 3 of 5 finding\(s\) unclassified \(no head, no tree or no path:line cite\)/))
  const half = tmpHome(t)
  emitAll(half, 'demo', landedWith(['00:30', 1, 'changes', 4, 1, 1]))
  const h = scored(half, ['--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.equal(h.reviewChurn.value, 0.25)
  assert.ok(!has(h.flags, /low coverage/))
})

test('(k) review churn: the breach is decided from the integer sums, not the rounded fraction', (t) => {
  const breach = (bound, f, o, r) => {
    const home = tmpHome(t)
    emitAll(home, 'demo', landedWith(['00:30', 1, 'changes', f, o, r]))
    return scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, {}, { guardrails: { review_churn_pct: bound } })]).guardrails.reviewChurn
  }
  // exactly at the bound: 11/20 * 100 is 55.00000000000001 and 7/25 * 100 is 28.000000000000004 in floats
  assert.deepEqual(breach(55, 20, 9, 11), { value: 0.55, bound: '<=55%', baseline: null, breached: false, roundsPerLandedTask: 1 })
  assert.equal(breach(28, 25, 18, 7).breached, false, '7 of 25 is at a 28% bound')
  assert.equal(breach(55, 20, 8, 12).breached, true, 'one over the bound breaches')
  // a decimal bound reads as the decimal it prints as: 141 of 1000 is at 14.1%, 142 is over
  assert.equal(breach(14.1, 1000, 859, 141).breached, false)
  assert.equal(breach(14.1, 1000, 858, 142).breached, true)
  // 4-place rounding cannot hide a breach: 40001/100001 rounds to 0.4, yet it is over 40%
  const over = breach(40, 100001, 60000, 40001)
  assert.deepEqual([over.value, over.breached], [0.4, true])
})

// A reading holds only its window's rows (CLAUDE.md's review rule): each source's sums read the rounds in [--since,
// --until] alone; rounds per landed task is the one declared wider read, each landed task's rounds over its whole record.
test('(l) review churn holds only rounds in the window: an engine round before --since and /fresh-review rounds reviewed before --since or after --until add nothing to the sums; rounds per landed task reads the task\'s whole record', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] }),
    rv(at('00:10'), 't1', 1, 'changes', 4, 4, 0), // before --since: out of the sums
    rv(at('00:30'), 't1', 2, 'changes', 2, 0, 2)]))
  const c = (findings, original, regression) => ({ findings, original, regression })
  emitAll(home, 'x', [
    rr(at('00:05'), { repo: 'o/r', head: 'h1', digest: 'g1', doc: 'docs/reviews/before.md', reviewedAt: Z(at('00:01')), ...c(8, 8, 0) }), // reviewed and recorded before --since
    rr(at('00:40'), { repo: 'o/r', head: 'h2', digest: 'g2', doc: 'docs/reviews/in.md', ...c(3, 2, 1) }),
    rr(at('07:00'), { repo: 'o/r', head: 'h3', digest: 'g3', doc: 'docs/reviews/after.md', ...c(9, 0, 9) }), // after --until
  ])
  const out = scored(home, ['--since', at('00:20'), '--until', at('06:00'), '--repo-slug', 'o/r'])
  assert.deepEqual(out.reviewChurn.engine, { rounds: 1, findings: 2, original: 0, regression: 2, unclassified: 0, landedTasks: 1, roundsPerLandedTask: 2 },
    'the 00:10 round is out of the sums, in rounds per landed task')
  assert.deepEqual(out.reviewChurn.freshReview, { rounds: 1, findings: 3, original: 2, regression: 1, unclassified: 0, unattributed: 0 })
  assert.deepEqual([out.reviewChurn.rounds, out.reviewChurn.findings, out.reviewChurn.regression, out.reviewChurn.value], [2, 5, 3, 0.6])
  assert.ok(!has(out.flags, /first recorded in this window/), 'the early round was recorded before the window too: no late round')
})

// Quality's landed set is the window's: an earlier landing and its fixer are an earlier window's, never this one's.
test('Quality holds only tasks landed in the window: a task merged before --since is neither landed nor an Escape', (t) => {
  const home = tmpHome(t)
  emitAll(home, 'demo', byTs([...life('a', { from: at('00:00'), to: at('01:00'), c: 2, lane: [at('01:00'), at('01:10')] }),
    ...life('b', { from: at('03:00'), to: at('04:00'), c: 2, lane: [at('04:00'), at('04:10')] })]))
  const tasks = path.join(home, 'vault', 'Work', 'Tasks')
  fs.mkdirSync(tasks, { recursive: true })
  const note = (slug, fm) => fs.writeFileSync(path.join(tasks, `${slug}.md`), ['---', 'tags: [task]', ...fm, '---', '', `# ${slug}`, ''].join('\n'))
  note('a', ['status: done']); note('b', ['status: done'])
  note('fix-a', ['status: open', 'fixes: "[[a]]"']); note('fix-b', ['status: open', 'fixes: "[[b]]"'])
  const out = scored(home, ['--since', at('02:00'), '--until', at('06:00'), '--repo-slug', 'o/r', '--tasks-dir', tasks])
  assert.deepEqual(out.merges.tasks, ['b'])
  assert.deepEqual([out.escapes.landed, out.escapes.count], [1, 1])
  assert.deepEqual(out.escapes.tasks.map((x) => [x.task, x.evidence.map((e) => e.note)]), [['b', ['fix-b']]])
})

// ---- the weekly reading's reads (p21-7, ADR 0037 d5) ----------------------------------------------------------------
// ranAt is each key's ran-at value, computed once; a spread is flagged only for a key a proposal uses. An auto line's
// applied entries (with agreed) count like a pick's; a close line adds nothing. landed_from is the landed set's one rule.

test('ranAt holds the ceiling and each cap, a spread included; a spread on an unproposed key adds no flag', (t) => {
  const home = tmpHome(t)
  const caps = [4, 4, 6]
  emitAll(home, 'demo', byTs(saturated(3, { settings: (i) => S(3, { max_review_rounds: caps[i], max_iterations: 2 }) })))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 3 })])
  assert.deepEqual(out.ranAt, { parallel_ceiling: 3, max_review_rounds: 4, max_iterations: 2, max_plan_rounds: 3,
    capacity_max: null, weight_mem_gb: null, weight_cores: null }, 'no budget-admitted Slot and no settings weight: null (p53-5)')
  assert.ok(!out.proposals.concat(out.withheld).some((p) => p.key === 'max_review_rounds'), 'no review-rounds proposal')
  assert.ok(!has(out.flags, /task override/), `no spread flag for an unproposed key: ${JSON.stringify(out.flags)}`)
})

test('an auto line with agreed gives the same agreeing, ranAtCause and baseline as a pick line; a close line adds nothing', (t) => {
  const run = (over) => {
    const home = tmpHome(t)
    emitAll(home, 'demo', byTs(saturated(3)))
    emitAll(home, 'older-run', [[at('02:00'), 'tuning', null, {
      id: 't-prior', repo: 'o/r', window: { since: D(4, '00:00'), until: D(4, '10:00'), activeStart: D(4, '00:00'), activeEnd: D(4, '09:00'), partial: false },
      scores: SC(), applied: [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'Slot-bound', agreeing: 0 }],
      ...over,
    }]])
    const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 4 })])
    const [w] = out.withheld
    return [w.agreeing, w.ranAtCause, out.baseline && out.baseline.id]
  }
  const pick = run({})
  assert.deepEqual(pick, [1, `Tuning t-prior moved it on ${Z(at('02:00'))}`, 't-prior'])
  const auto = run({ auto: true, reflection: 'r-20261005T000000Z-abcdef',
    applied: [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'Slot-bound', agreeing: 2, agreed: 3 }] })
  assert.deepEqual(auto, pick)
  const close = run({ applied: [], close: 'completion' })
  assert.equal(close[0], 0, 'a close line\'s empty applied never agrees')
  assert.equal(close[2], 't-prior', 'and it still serves as the baseline')
})

test('landed_from: the same escapes.landed and pr-conflict flag as the score, and a pure function', (t) => {
  const home = tmpHome(t)
  const ev = life('t1', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:00'), at('02:10')] })
  ev.push([at('02:20'), 'merged', 't1', { pr: 8 }])
  emitAll(home, 'demo', byTs([...ev, ...life('t2', { from: at('00:00'), to: at('02:00'), c: 2, lane: [at('02:10'), at('02:30')] })]))
  const out = scored(home, ['--until', at('06:00'), '--settings', writeSettings(home, { parallel_ceiling: 2 })])
  assert.equal(out.escapes.landed, out.merges.count)
  assert.ok(has(out.flags, /^escapes: \[\[t1\]\]'s merged lines carry 2 different prs \(7, 8\): the latest is read$/), JSON.stringify(out.flags))
  const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("s", sys.argv[1])',
    's = importlib.util.module_from_spec(spec); spec.loader.exec_module(s)',
    'print(json.dumps(s.landed_from([(1, "a", 7, False), (2, "a", None, False), (3, "b", "#9", True), (9, "c", 1, False)], 0, 5)))'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, SCORE], { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(r.status, 0, r.stderr)
  const [landed, flags] = JSON.parse(r.stdout)
  assert.deepEqual(Object.keys(landed).sort(), ['a', 'b'])
  assert.deepEqual([landed.a.pr, landed.b.readOnly, flags], [7, true, []])
})
