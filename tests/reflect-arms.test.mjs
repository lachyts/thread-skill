// skills/reflect/scripts/arms.py — the weekly reading's arms (p46-4, ADR 0079 d9): each drawn role's Opus and Fable
// arms side by side, the plans' before and after, the Fable calls by kind, and the Fable ceiling a role's share moves
// by once three Reflections agree (ADR 0037 d5; p46-10: tune.py lands it, and revertGuard names its declared risk).
// Every rule lives in arms.py's docstring; this pins the behaviour.
//
// Most cases call arms.reading() through one python harness (JSON in, JSON out, dict-backed stamps), so none waits on
// score.py. decide, close and moot run reflect.py on a hand-written span.json whose `arms` block is the harness's own
// reading, in a temp HOME, events dir and vault. One case runs `reflect.py span` end to end. Hermetic: each case gets its
// own mkdtemp HOME, THREAD_EVENTS_DIR and tasks dir, TZ pinned to Melbourne, and an env built from scratch.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { PYC_ENV } from './lib/pyc-env.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ARMS_PY = path.join(root, 'skills', 'reflect', 'scripts', 'arms.py')
const REFLECT = path.join(root, 'skills', 'reflect', 'scripts', 'reflect.py')
const RUN_RECORD = path.join(root, 'skills', '_shared', 'scripts', 'run_record.py')
const FABLE_SWITCH = path.join(root, 'tests', 'lib', 'fable-switch.py') // the stub, on unless FABLE_STUB says

// ---- helpers ----------------------------------------------------------------------------------------------

function setup(t) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reflect-arms-')))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const tasks = path.join(home, 'Tasks')
  for (const d of ['Archive/2026', 'Archive/Rollouts']) fs.mkdirSync(path.join(tasks, d), { recursive: true })
  for (const d of ['events', 'out']) fs.mkdirSync(path.join(home, d), { recursive: true })
  return { home, tasks, ev: path.join(home, 'events'), out: path.join(home, 'out') }
}
const env = (h) => ({ PATH: process.env.PATH, HOME: h.home, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV, TZ: 'Australia/Melbourne',
  THREAD_EVENTS_DIR: h.ev, GIT_CONFIG_GLOBAL: path.join(h.home, 'gitconfig'), THREAD_FABLE_SWITCH: FABLE_SWITCH, ...(h.env || {}) })
function reflect(h, args) {
  const r = spawnSync('python3', ['-B', REFLECT, ...args], { encoding: 'utf8', cwd: h.home, env: env(h) })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr }
}
function ok(h, args) {
  const r = reflect(h, args)
  assert.equal(r.status, 0, `${args[0]}: ${r.stderr}`)
  return r
}
const parse = (l) => { try { return JSON.parse(l) } catch { return null } }
const rlines = (h) => {
  const f = path.join(h.ev, 'reflections.jsonl')
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').map(parse).filter(Boolean) : []
}
const sha = (f) => (fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') : 'absent')

// The window: a past week, Melbourne midnight to midnight.
const SINCE = '2026-11-02T13:00:00.000Z'
const UNTIL = '2026-11-09T13:00:00.000Z'
const W = (d, hm) => `2026-11-0${d}T${hm}:00.000Z` // inside the window for d in 3..8
const BEFORE = (hm) => `2026-10-30T${hm}:00.000Z`  // before since
const AFTER = (hm) => `2026-11-10T${hm}:00.000Z`   // after until

// A record: rows [ts, kind, task, fields] -> [[ms, n, line]] in time then file order, as span reads one.
function rec(slug, rows) {
  return rows.map(([ts, kind, task, f = {}], n) => [Date.parse(ts), n, { v: 1, ts, host: 'h', rollout: slug, task, kind, ...f }])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
}
// One role-call segment line (run_record's role-call): written at `ts` (the fold), its call started at `start`.
const rc = (ts, task, role, start, o = {}) => [ts, 'role-call', task, { runId: o.runId ?? `wf-${task}`, startTime: Date.parse(start),
  call: 'task', role, model: o.model ?? (o.arm === 'fable' ? 'fable' : 'opus'), effort: 'high', dispatches: 1, outcome: 'completed',
  tokens: o.tokens ?? 1000, ...Object.fromEntries(Object.entries(o).filter(([k]) => !['runId', 'model', 'tokens'].includes(k))) }]
const verdict = (ts, task, round, v, digest = `d-${task}-${round}`) =>
  [ts, 'review-verdict', task, { round, verdict: v, findings: v === 'approve' ? 0 : 2, original: 0, regression: 0, digest }]
const slot = (ts, task, rung) => [ts, 'slot-taken', task, { settings: { parallel_ceiling: 2, ...(rung ? { rung } : {}) }, start: 'start' }]
const merged = (ts, task, pr = 1, o = {}) => [ts, 'merged', task, { pr, ...o }]

// A build task's week, day d: its Slot, a builder and a master-review call (one Workflow call), round 1, and its merge.
// A builder of `none` (a task that is not hard) runs with no arm on its line.
function build(task, d, { arm = 'opus', builder = arm, tokens = 1000, v = 'approve', climbs, extra = {} } = {}) {
  const c = climbs ? { climbs } : {}
  const b = builder === 'none' ? {} : { arm: builder }
  return [slot(W(d, '01:00'), task), rc(W(d, '04:00'), task, 'builder', W(d, '01:05'), { ...b, tokens, ...c, ...extra }),
    rc(W(d, '04:00'), task, 'master-review', W(d, '02:00'), { arm, tokens, ...extra }), verdict(W(d, '02:30'), task, 1, v),
    merged(W(d, '03:00'), task)]
}
const stampOf = (arm, builder = arm) => ({ 'master-review': arm, builder })
// The resolved Fable ceilings span passes arms.reading() (the seed rule's fable_ceilings()): {role: {percent, ...}}.
const ceil = (pct) => Object.fromEntries(Object.entries(pct).map(([r, p]) => [r, { percent: p, share: p / 100, source: 'rollouts' }]))

// arms.reading() over `a` (records, stamps, handsOff, escapes, ...), with its holds_row() and line(); a list of inputs
// reads each in one spawn.
const HARNESS = ['import importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("arms", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
  'def one(a):',
  '    recs = {k: [tuple(x) for x in v] for k, v in a["records"].items()}',
  '    stamps = a.get("stamps") or {}',
  '    block = m.reading(recs, a["since"], a["until"], read=a.get("read") or sorted(recs), arm_stamp=lambda t: stamps.get(t),',
  '        hands_off=a.get("handsOff") or {}, escapes=a.get("escapes") or [],',
  '        breaches=[tuple(x) for x in a.get("breaches") or []], ceiling=a.get("ceiling"), ceiling_error=a.get("ceilingError"),',
  '        bounds=a.get("bounds") or {"tokens_per_merge_pct": 25}, bounds_error=None, earlier=a.get("earlier") or [],',
  '        canon=lambda v: v.lower() if isinstance(v, str) else "", built_in=a.get("builtIn") or ["opus-high", "opus-xhigh"])',
  '    return {"block": block, "holds": m.holds_row(block), "line": m.line(block, a.get("rid", "r-20261109T130000Z-aaaaaa"), a["sinceZ"], a["untilZ"])}',
  'a = json.load(sys.stdin)',
  'print(json.dumps([one(x) for x in a] if isinstance(a, list) else one(a)))',
].join('\n')
const input = (a) => ({ since: Date.parse(a.sinceZ ?? SINCE), until: Date.parse(a.untilZ ?? UNTIL), sinceZ: a.sinceZ ?? SINCE, untilZ: a.untilZ ?? UNTIL, ...a })
function reading(h, a) {
  const r = spawnSync('python3', ['-B', '-c', HARNESS, ARMS_PY], { encoding: 'utf8', cwd: h.home, env: env(h),
    input: JSON.stringify(Array.isArray(a) ? a.map(input) : input(a)) })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
// The handsOff map span builds from each landing rollout's score.json: every listed task hands-off unless `acts` says.
const handsOff = (byRollout, acts = {}) => Object.fromEntries(Object.entries(byRollout).map(([r, ts]) =>
  [r, Object.fromEntries(ts.map((t) => [t, acts[t] ?? []]))]))
const pick = (arm, keys) => Object.fromEntries(keys.map((k) => [k, arm[k]]))
// A lead's entry in its rollout's record (run_record's lead-entry: its CLAUDE_CODE_SESSION_ID), and a Chorus footing
// line (a claim whose model pin is a word, `at` in epoch seconds): the lead's old state, which nothing reads since p134-1.
const entry = (ts, session) => [ts, 'lead-entry', null, { by: 'stage', session }]
const claim = (session, why, ts = W(3, '00:30')) => ({ v: 1, kind: 'dial', at: Date.parse(ts) / 1000, session, by: 'stage', why: 'claim',
  pins: { model: { by: 'companion', why } } })

// ---- the arms per drawn role ----------------------------------------------------------------------------------

test('both arms per drawn role, each figure with its count; a planted out-of-window row adds nothing', (t) => {
  const h = setup(t)
  const a = rec('ra', [...build('a1', 3), ...build('a2', 4, { v: 'changes' }), ...build('a3', 5),
    verdict(W(5, '05:00'), 'a2', 2, 'approve'),
    // planted outside the window: a call, a review and a merge before since, and a merge after until
    slot(BEFORE('01:00'), 'old'), rc(BEFORE('04:00'), 'old', 'master-review', BEFORE('02:00'), { arm: 'opus' }),
    verdict(BEFORE('02:30'), 'old', 1, 'changes'), merged(BEFORE('03:00'), 'old'),
    rc(AFTER('04:00'), 'late', 'master-review', AFTER('02:00'), { arm: 'opus' }), merged(AFTER('03:00'), 'late')])
  const b = rec('rb', [...build('b1', 3, { arm: 'fable', tokens: 3000 }), ...build('b2', 4, { arm: 'fable', tokens: 3000 }),
    ...build('b3', 6, { arm: 'fable', tokens: 3000 }),
    // an investigator task on each arm (scope: read-only lands read-only)
    slot(W(6, '01:00'), 'i1'), rc(W(6, '04:00'), 'i1', 'investigator', W(6, '01:05'), { arm: 'fable', tokens: 500 }), merged(W(6, '03:00'), 'i1', null, { readOnly: true }),
    slot(W(7, '01:00'), 'i2'), rc(W(7, '04:00'), 'i2', 'investigator', W(7, '01:05'), { arm: 'opus', tokens: 400 }), merged(W(7, '03:00'), 'i2', null, { readOnly: true }),
    entry(W(3, '00:10'), 's-rb')])
  const stamps = { a1: stampOf('opus'), a2: stampOf('opus'), a3: stampOf('opus'), b1: stampOf('fable'), b2: stampOf('fable'), b3: stampOf('fable'),
    i1: { investigator: 'fable' }, i2: { investigator: 'opus' }, old: stampOf('opus'), late: stampOf('opus') }
  const { block, holds, line } = reading(h, { records: { ra: a, rb: b }, stamps,
    handsOff: handsOff({ ra: ['a1', 'a2', 'a3'], rb: ['b1', 'b2', 'b3', 'i1', 'i2'] }, { a2: [{ kind: 'answer' }] }),
    escapes: [{ kind: 'escape', rollout: 'ra', task: 'a3', source: 'fixes', at: '2026-11-06', inWindow: true },
      { kind: 'escape', rollout: 'ra', task: 'a1', source: 'fixes', at: '2026-10-20', inWindow: false }] })
  assert.ok(holds)
  assert.deepEqual(Object.keys(block.roles), ['master-review', 'builder', 'investigator'], 'the three drawn roles: a rollout\'s lead is in no arm (p134-1)')
  assert.deepEqual(Object.keys(line.roles), ['master-review', 'builder', 'investigator'])
  const mr = block.roles['master-review']
  assert.deepEqual(pick(mr.opus, ['landed', 'handsOff', 'handsOffUnknown', 'handsOffRate', 'firstApprove', 'firstChanges', 'reviewRounds',
    'reviewedTasks', 'escapes', 'escapesPerLanded', 'calls', 'tokens', 'roleTokens', 'tokenTasks', 'tokensLeftOut', 'tokensPerMerge']),
  { landed: 3, handsOff: 2, handsOffUnknown: 0, handsOffRate: 0.6667, firstApprove: 2, firstChanges: 1, reviewRounds: 4, reviewedTasks: 3,
    escapes: 1, escapesPerLanded: 0.3333, calls: 3, tokens: 6000, roleTokens: 3000, tokenTasks: 3, tokensLeftOut: 0, tokensPerMerge: 2000 })
  assert.deepEqual(pick(mr.fable, ['landed', 'handsOff', 'handsOffRate', 'firstApprove', 'reviewRounds', 'escapes', 'calls', 'tokens', 'tokensPerMerge']),
    { landed: 3, handsOff: 3, handsOffRate: 1, firstApprove: 3, reviewRounds: 3, escapes: 0, calls: 3, tokens: 18000, tokensPerMerge: 6000 })
  assert.deepEqual([block.roles.builder.opus.landed, block.roles.builder.fable.landed, block.roles.builder.opus.roleTokens], [3, 3, 3000])
  const inv = block.roles.investigator
  assert.deepEqual([inv.opus.landed, inv.fable.landed, inv.opus.tokens, inv.fable.tokens, inv.opus.reviewRounds], [1, 1, 400, 500, 0])
  assert.deepEqual(mr.excluded, { fellBack: 0, fableRung: 0, unreachable: 0, none: 0 }, 'an investigator task has no master-review arm, so it is no `none` there')
  assert.deepEqual(block.tasks.map((x) => x.task).sort(), ['a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'i1', 'i2'], 'old and late hold no landed row')
  assert.ok(!block.calls.some((c) => ['old', 'late'].includes(c.task)), 'the planted calls hold no call row')
  assert.ok(!block.reviews.some((r) => r.task === 'old'))
  assert.deepEqual(block.escapes.map((x) => x.task), ['a3'], 'an Escape the sweep dated outside the window is no row')
})

test('each row by its own unit: a carried task lands once, at its first merge, its Escape with it; a resume\'s earlier segment, a re-merge, an earlier rejection and an earlier round 1 add nothing; a whole-life token line before since counts', (t) => {
  const h = setup(t)
  const a = rec('ra', [...build('c1', 4),
    // a resumed call: its first segment before since (climbs 2), its second in the window (climbs 1); one runId
    slot(BEFORE('00:30'), 'k1'), rc(BEFORE('04:00'), 'k1', 'master-review', BEFORE('02:00'), { arm: 'opus', tokens: 500, climbs: 2 }),
    rc(W(5, '04:00'), 'k1', 'master-review', W(5, '02:00'), { arm: 'opus', tokens: 700, climbs: 1 }), merged(W(5, '03:00'), 'k1'),
    merged(BEFORE('05:00'), 'o1'),
    slot(BEFORE('06:00'), 'p1'), [BEFORE('07:00'), 'set-aside', 'p1', { stage: 'plan', reasonClass: 'plan-rejected', setAsideAt: 'run' }],
    // two round-1 lines (two digests): the first review, a changes, came before since; the in-window approve is no first
    verdict(BEFORE('08:00'), 'v1', 1, 'changes', 'dA'), verdict(W(5, '06:00'), 'v1', 1, 'approve', 'dB')])
  // the carried task re-merged in rb, and o1 (first merged before since) re-merged in the window
  const b = rec('rb', [merged(W(6, '03:00'), 'c1', 2), merged(W(6, '04:00'), 'o1', 2)])
  const { block } = reading(h, { records: { ra: a, rb: b }, stamps: { c1: stampOf('opus'), k1: stampOf('opus'), o1: stampOf('fable'), v1: stampOf('fable') },
    handsOff: handsOff({ ra: ['c1', 'k1'], rb: ['c1', 'o1'] }),
    escapes: [{ kind: 'escape', rollout: 'rb', task: 'c1', source: 'fixes', at: '2026-11-07', inWindow: true }] })
  assert.deepEqual(block.tasks.map((x) => [x.task, x.rollout]), [['c1', 'ra'], ['k1', 'ra']], 'o1\'s re-merge places no landed row')
  assert.deepEqual(block.escapes.map((x) => [x.task, x.rollout]), [['c1', 'ra']])
  const mr = block.roles['master-review'].opus
  assert.deepEqual([mr.calls, mr.climbs], [2, 1], 'the resume\'s earlier segment adds no call and no climb')
  assert.equal(block.calls.find((c) => c.task === 'k1').startTime, W(5, '02:00'))
  assert.deepEqual([mr.tokens, mr.roleTokens, mr.tokenTasks], [3200, 2200, 2], 'k1\'s whole life, its segment before since included')
  const fv = block.roles['master-review'].fable
  assert.deepEqual([fv.firstApprove, fv.firstChanges, fv.reviewRounds, fv.reviewedTasks], [0, 0, 1, 1],
    'v1\'s first round 1 came before since: its in-window round 1 is a review row, never a first verdict')
  assert.deepEqual([block.plans.week.before.rejected, block.plans.toDate.before.rejected, block.plans.toDate.before.tasks], [0, 1, 3])
  assert.deepEqual(block.rejections, [], 'the earlier rejection is no row of this week')
})

test('exclusions: fellBack leaves one role, fableRung every role; tokensPartial and no role-call line leave tokens; no stamp and no armed call is none; the record wins over its stamp, flagged', (t) => {
  const h = setup(t)
  const r = rec('rx', [
    ...build('f1', 3).map((x) => (x[1] === 'role-call' && x[3].role === 'master-review' ? [x[0], x[1], x[2], { ...x[3], fellBack: true }] : x)),
    ...build('g1', 3).map((x) => (x[1] === 'role-call' && x[3].role === 'builder' ? [x[0], x[1], x[2], { ...x[3], fableRung: true }] : x)),
    ...build('t1', 4).map((x) => (x[1] === 'role-call' && x[3].role === 'builder' ? [x[0], x[1], x[2], { ...x[3], tokensPartial: true }] : x)),
    slot(W(4, '05:00'), 's1'), merged(W(4, '06:00'), 's1'),
    slot(W(5, '05:00'), 'n1'), merged(W(5, '06:00'), 'n1'),
    ...build('d1', 5)])
  const stamps = { f1: stampOf('opus'), g1: stampOf('opus'), t1: stampOf('opus'), s1: stampOf('opus'), d1: stampOf('fable', 'opus') }
  const { block } = reading(h, { records: { rx: r }, stamps, handsOff: handsOff({ rx: ['f1', 'g1', 't1', 's1', 'n1', 'd1'] }) })
  const mr = block.roles['master-review']
  assert.deepEqual(mr.excluded, { fellBack: 1, fableRung: 1, unreachable: 0, none: 1 })
  assert.deepEqual(block.roles.builder.excluded, { fellBack: 0, fableRung: 1, unreachable: 0, none: 1 }, 'f1 fell back on its master review only')
  assert.deepEqual([block.roles.builder.opus.landed, mr.opus.landed, mr.fable.landed], [4, 3, 0], 'd1\'s master review reads the record\'s opus')
  assert.deepEqual([mr.opus.tokenTasks, mr.opus.tokensLeftOut, mr.opus.tokens], [1, 2, 2000], 't1 (tokensPartial) and s1 (no role-call) are left out')
  assert.ok(block.flags.includes('arms: a stamp the record overrides: [[d1]] master-review: stamp fable, record opus'), JSON.stringify(block.flags))
  assert.equal(block.tasks.find((x) => x.task === 'g1').arms.builder, 'fableRung')
})

// p134-1 (ADR 0079 amended 2026-12-11): a rollout's lead is in no arm: every lead is Fable, Chorus's to open. The reading
// holds no lead role and no fableCalls.leads, reads no footing (so flags none), and a week whose only rows were a led
// rollout's unarmed Opus calls holds no row, so close writes no `arms` line for it.
test('a rollout\'s lead is in no arm: no lead role, no leads count, no footing flag; a led week of unarmed Opus calls holds no row', (t) => {
  const h = setup(t)
  const led = (slug, task, session) => rec(slug, [entry(W(3, '00:10'), session), ...build(task, 4, { arm: 'opus', builder: 'none' })])
  const records = { rd: led('rd', 'd1', 's-d'), rc: led('rc', 'c1', 's-c') }
  const stamps = Object.fromEntries(['d1', 'c1'].map((x) => [x, stampOf('opus', 'none')]))
  const unarmed = (slug, task, session) => rec(slug, [entry(W(3, '00:10'), session), slot(W(4, '01:00'), task),
    rc(W(4, '04:00'), task, 'builder', W(4, '01:05')), rc(W(4, '04:00'), task, 'master-review', W(4, '02:00')),
    verdict(W(4, '02:30'), task, 1, 'approve'), merged(W(4, '03:00'), task)])
  const [stamped, opusOnly] = reading(h, [{ records, stamps, handsOff: handsOff({ rd: ['d1'], rc: ['c1'] }) },
    { records: { ru: unarmed('ru', 'u1', 's-u') }, handsOff: handsOff({ ru: ['u1'] }) }])
  const { block, line } = stamped
  assert.deepEqual(Object.keys(block.roles), ['master-review', 'builder', 'investigator'], 'no lead role')
  assert.equal(line.roles.lead, undefined)
  assert.ok(!('leads' in block.fableCalls), JSON.stringify(block.fableCalls))
  assert.ok(!block.flags.some((f) => f.includes('footing')), JSON.stringify(block.flags))
  assert.ok(!block.cannotShow.some((c) => c.includes('lead')), JSON.stringify(block.cannotShow))
  assert.ok(block.tasks.every((x) => !('lead' in x.arms)), JSON.stringify(block.tasks))
  assert.deepEqual([block.roles['master-review'].opus.landed, block.roles['master-review'].rollouts], [2, ['rc', 'rd']], 'the drawn roles read as before')
  assert.deepEqual([opusOnly.holds, opusOnly.block.roles['master-review'].excluded.none], [false, 1], 'a led week of unarmed Opus calls holds no row')
})

// One week where `fableArm` wins (or loses, or trades) on the master review: three tasks per arm, the builder in no arm.
function week({ loss = false, trade = false, fableTokens = 1000, from = 50 } = {}) {
  const fa = loss ? 'opus' : 'fable'
  const ob = loss ? 'fable' : 'opus'
  const records = { rw: rec('rw', [...['o1', 'o2', 'o3'].flatMap((x, i) => build(x, 3 + i, { arm: ob, builder: 'none', tokens: ob === 'fable' ? fableTokens : 1000 })),
    ...['f1', 'f2', 'f3'].flatMap((x, i) => build(x, 3 + i, { arm: fa, builder: 'none', tokens: fa === 'fable' ? fableTokens : 1000 }))]) }
  const stamps = Object.fromEntries([...['o1', 'o2', 'o3'].map((x) => [x, stampOf(ob, 'none')]), ...['f1', 'f2', 'f3'].map((x) => [x, stampOf(fa, 'none')])])
  // the o-tasks carry one act; on a trade the f-tasks carry two Escapes
  const escapes = trade ? ['f1', 'f2'].map((x) => ({ kind: 'escape', rollout: 'rw', task: x, source: 'fixes', at: '2026-11-07', inWindow: true })) : []
  return { records, stamps, escapes, handsOff: handsOff({ rw: ['o1', 'o2', 'o3', 'f1', 'f2', 'f3'] }, { o2: [{ kind: 'answer' }] }), ceiling: ceil({ 'master-review': from }) }
}
const earlierLine = (rid, verdict, signal, from = 50, role = 'master-review') => ({ kind: 'arms', reflection: rid, roles: { [role]: { verdict, ...(signal ? { signal } : {}), from } } })
const R = (n) => `r-2026102${n}T000000Z-00000${n}`

const READY_HELD = 'agreed by 3 Reflections (ADR 0037 d5): tune.py --ceilings lands it at step 14'

test('the hold order: agreement first (a thin week skipped, anything else ends the walk), then a trade, a Guardrail, a caution, a move to 0, else ready', (t) => {
  const h = setup(t)
  const win = (o = {}) => ({ ...week(), ...o })
  const W2 = [earlierLine(R(1), 'win', 'win'), earlierLine(R(2), 'win', 'win')]
  const TRADES = [earlierLine(R(1), 'trade', 'trade-handsOff'), earlierLine(R(2), 'trade', 'trade-handsOff')]
  const OVER = 'tokens per merge: fable 6000.0 over opus 2000.0 by more than 25 %'
  const cases = [
    ['one winning week', win(), { held: 'agreement 1 of 3', item: null, agreement: 1 }],
    ['three agreeing weeks', win({ earlier: W2 }), { held: READY_HELD, item: null, agreement: 3, ready: true, to: 60, agreedWith: [R(2), R(1)] }],
    ['a thin week between is skipped', win({ earlier: [W2[0], earlierLine(R(3), 'thin'), W2[1]] }), { agreement: 3, ready: true, item: null }],
    ['an even week ends the walk', win({ earlier: [W2[0], earlierLine(R(3), 'even'), W2[1]] }), { agreement: 2, item: null }],
    ['the opposite signal ends it', win({ earlier: [W2[0], earlierLine(R(3), 'loss', 'loss'), W2[1]] }), { agreement: 2, item: null }],
    ['a trade week ends it', win({ earlier: [W2[0], earlierLine(R(3), 'trade', 'trade-handsOff'), W2[1]] }), { agreement: 2, item: null }],
    ['another from ends it', win({ earlier: [W2[0], earlierLine(R(3), 'win', 'win', 40), W2[1]] }), { agreement: 2, item: null }],
    ['a rollout breach holds a widening', win({ earlier: W2, breaches: [['rz', 'throughput']] }), { held: 'a Guardrail is breached ([[rz]] throughput)', item: null, agreement: 3 }],
    ['Fable\'s tokens over the bound hold a widening', { ...week({ fableTokens: 3000 }), earlier: W2 },
      { held: 'a Guardrail is breached (tokens per merge: fable 6000.0 over opus 2000.0 by more than 25 %)', item: null }],
    ['a loss at agreement 1', week({ loss: true }), { verdict: 'loss', held: 'agreement 1 of 3', item: null, to: 40 }],
    ['a loss over three agreeing weeks with a breach is a caution', { ...week({ loss: true }), breaches: [['rz', 'throughput']],
      earlier: [earlierLine(R(1), 'loss', 'loss'), earlierLine(R(2), 'loss', 'loss')] },
    { held: 'a caution: Lachy decides', caution: 'risks [[rz]] throughput: a Guardrail against a Guardrail', item: 'ceiling', direction: -1 }],
    ['a single trade week', week({ trade: true }), { verdict: 'trade', signal: 'trade-handsOff', held: 'agreement 1 of 3', item: null }],
    ['three agreeing trade weeks', { ...week({ trade: true }), earlier: TRADES },
      { held: 'a trade (gains handsOffRate, costs quality): Lachy decides', caution: '', item: 'ceiling', to: 60, direction: 1 }],
    ['a trade with Fable\'s tokens over the bound names the breach as its caution', { ...week({ trade: true, fableTokens: 3000 }), earlier: TRADES },
      { held: 'a trade (gains handsOffRate, costs quality): Lachy decides', caution: `risks ${OVER}`, breached: [OVER], item: 'ceiling' }],
    ['no ceiling for the role', win({ ceiling: ceil({ builder: 50 }) }),
      { from: null, held: 'no Fable ceiling for master-review (rollouts.toml fable_ceiling_master_review, else ladder.toml\'s [share])', item: null }],
    ['a refused ladder', win({ ceiling: null, ceilingError: 'ladder.toml is refused: unknown key' }), { from: null, item: null }],
    ['at the edge', win({ ceiling: ceil({ 'master-review': 100 }), earlier: W2 }), { from: 100, held: 'at the edge: a Fable ceiling of 100% cannot move up', item: null }],
    ['an agreed narrowing to 0 is a caution: 0 is set by hand', { ...week({ loss: true, from: 10 }),
      earlier: [earlierLine(R(1), 'loss', 'loss', 10), earlierLine(R(2), 'loss', 'loss', 10)] },
    { held: 'a caution: Lachy decides', caution: 'turns the master-review arm off (0 is set by hand)', item: 'ceiling', to: 0, ready: false }],
  ]
  const out = reading(h, cases.map((c) => c[1]))
  cases.forEach(([what, _a, want], i) => {
    const got = out[i].block.roles['master-review']
    assert.deepEqual(pick(got, Object.keys(want)), want, what)
  })
  assert.equal(out[1].block.roles['master-review'].kid, out[2].block.roles['master-review'].kid)
  assert.ok(out[15].block.flags.includes('arms: no Fable ceiling is read (ladder.toml is refused: unknown key)'))
  assert.ok(!out[14].block.flags.some((f) => f.includes('ceiling')), 'a ceiling with no role is no flag')
  // the over-bound trade's decision-task line prints its caution and both arms' tokens per merge
  const r = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("m", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'print(json.dumps([m.arms_item_line(x) for x in m.arms_items({"arms": json.load(sys.stdin)})]))'].join('\n'), REFLECT],
  { encoding: 'utf8', cwd: h.home, env: env(h), input: JSON.stringify(out[13].block) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [`- ceiling ${out[13].block.roles['master-review'].kid} at 50: Fable ceiling master-review 50% -> 60% ` +
    `(trade-handsOff); a trade (gains handsOffRate, costs quality): Lachy decides; caution risks ${OVER}; evidence opus 3 landed, ` +
    'Hands-off 0.6667, 0 Escape(s), tokens per merge 2000; fable 3 landed, Hands-off 1, 2 Escape(s), tokens per merge 6000; ' +
    `agreed with ${R(2)}, ${R(1)}; rollouts [[rw]]; a yes runs tune.py --ceiling-yes (SKILL.md § Deciding the decision task)`])
})

// p134-1: an earlier `arms` line written while the lead was measured holds a `lead` role and fableCalls.leads. Both are
// left unread, and a drawn role's agreement walk reads its own role alone.
test('an earlier arms line\'s lead role and leads count are left unread; a drawn role\'s agreement is unchanged', (t) => {
  const h = setup(t)
  const withLead = (rid, lead, leads) => {
    const l = earlierLine(rid, 'win', 'win')
    return { ...l, roles: { ...l.roles, lead }, fableCalls: { leads } }
  }
  const [a, b] = reading(h, [
    { ...week(), earlier: [withLead(R(1), { verdict: 'thin', from: 50 }, 0), withLead(R(2), { verdict: 'loss', signal: 'loss', from: 50, kid: '0a1b2c3d' }, 2)] },
    { ...week(), earlier: [earlierLine(R(1), 'win', 'win'), earlierLine(R(2), 'win', 'win')] }])
  assert.ok(!('lead' in a.block.roles), JSON.stringify(Object.keys(a.block.roles)))
  assert.ok(!('leads' in a.block.fableCalls), JSON.stringify(a.block.fableCalls))
  assert.equal(a.line.roles.lead, undefined)
  assert.deepEqual(a.block.roles['master-review'], b.block.roles['master-review'], 'the walk is per role')
  assert.deepEqual(pick(a.block.roles['master-review'], ['agreement', 'agreedWith', 'ready']), { agreement: 3, agreedWith: [R(2), R(1)], ready: true })
})

// p46-10: each role's revertGuard is CEILING_RISKS' measured lines, per direction, and nothing else: tune.py
// --ceiling-revert reverts a landing only on it.
test('revertGuard: only the role\'s own measured tokens per merge in the move\'s direction, with both arms at MIN_LANDED token tasks; never a rollout breach or the fail-closed line; span\'s ceilings reverts a closed landing on it, one item per role', (t) => {
  const h = setup(t)
  const guard = (a) => a.block.roles['master-review'].revertGuard
  const partial = (w) => ({ ...w, records: { rw: w.records.rw.map(([ms, n, d]) => [ms, n, d.task === 'f3' && d.kind === 'role-call' ? { ...d, tokensPartial: true } : d]) } })
  const [over, under, breach, unknown, thin] = reading(h, [
    week({ fableTokens: 3000 }), week({ fableTokens: 300 }), { ...week(), breaches: [['rz', 'conflictRate']] },
    { ...week(), records: { rw: week().records.rw.filter(([, , d]) => !(d.kind === 'role-call' && d.task.startsWith('f'))) } },
    partial(week({ fableTokens: 3000 })),
  ])
  assert.deepEqual(guard(over), { widening: ['tokens per merge: fable 6000.0 over opus 2000.0 by more than 25 %'], narrowing: [] })
  assert.deepEqual(guard(under), { widening: [], narrowing: ['tokens per merge: opus 2000.0 over fable 600.0 by more than 25 %'] })
  assert.deepEqual(guard(breach), { widening: [], narrowing: [] }, 'a rollout\'s conflict breach alone never reverts')
  assert.ok(breach.block.roles['master-review'].breached.includes('[[rz]] conflictRate'), 'control: it still holds a new widening')
  assert.deepEqual(guard(unknown), { widening: [], narrowing: [] }, 'tokens per merge unknown: no guard')
  assert.ok(unknown.block.roles['master-review'].breached.includes('tokens per merge unknown on an arm: a widening fails closed'), 'control: still held')
  assert.equal(thin.block.roles['master-review'].fable.tokenTasks, 2)
  assert.deepEqual(guard(thin), { widening: [], narrowing: [] }, 'fewer than MIN_LANDED token tasks on an arm: no guard')
  assert.ok(!('revertGuard' in over.line.roles['master-review']), 'line() never writes it')
  // span's `ceilings` reverts on it (step 14 runs --ceiling-revert once per revert item): a closed Reflection's auto line
  // that moved two roles, both still at their to, each with a widening guard, is one item per role, from and to swapped;
  // a role that is also ready is held behind its revert
  const widening = guard(over).widening
  const landing = { id: 't-c1', auto: true, reflection: R(1), applied: ['master-review', 'builder'].map((role) =>
    ({ role, from: 50, to: 60, rule: 'win', evidence: 'e', kid: '0123abcd', agreed: 3 })) }
  const roles = { 'master-review': { from: 60, to: 70, ready: true, signal: 'win', kid: '0123abcd', agreement: 3, revertGuard: { widening, narrowing: [] } },
    builder: { from: 60, revertGuard: { widening: ['builder guard'], narrowing: [] } } }
  const r = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("m", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'a = json.load(sys.stdin)', 'assert m.RR.emit(None, "ceiling", fields=a["line"], strict=True)',
    's = object.__new__(m.Span); s.ceiling_now = a["now"]',
    'print(json.dumps(s.ceilings({"roles": a["roles"]}, m.read_ceilings(), a["reflections"], a["rid"])))'].join('\n'), REFLECT],
  { encoding: 'utf8', cwd: h.home, env: env(h), input: JSON.stringify({ line: landing, roles, now: ceil({ 'master-review': 60, builder: 60 }),
    reflections: [{ kind: 'reflection', id: R(1) }], rid: 'r-20261109T130000Z-aaaaaa' }) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), { now: { 'master-review': 60, builder: 60, investigator: null }, land: [],
    revert: [{ tuning: 't-c1', role: 'master-review', from: 60, to: 50, breached: widening }, { tuning: 't-c1', role: 'builder', from: 60, to: 50, breached: ['builder guard'] }],
    held: [{ role: 'master-review', reason: 'a revert of master-review comes first this Reflection' }] })
})

test('plans: the split at the first Fable planner call off the Fable rung; each side counts its tasks, planned or not, and leaves out only the other model\'s; per100 for the week and to date', (t) => {
  const h = setup(t)
  const reject = (ts, task) => [ts, 'set-aside', task, { stage: 'plan', reasonClass: 'plan-rejected', setAsideAt: 'run' }]
  const plan = (ts, task, o) => rc(ts, task, 'planner', ts, { runId: `wf-${task}`, ...o })
  const r = rec('rp', [
    slot(BEFORE('01:00'), 'q0'), reject(BEFORE('02:00'), 'q0'),
    slot(W(3, '00:00'), 'p0', 'opus-high'), plan(W(3, '00:10'), 'p0', { model: 'fable', fableRung: true }),
    slot(W(3, '01:00'), 'p1'),
    slot(W(3, '02:00'), 'p2', 'opus-xhigh'), plan(W(3, '02:10'), 'p2', { model: 'opus' }), reject(W(3, '03:00'), 'p2'),
    slot(W(3, '04:00'), 'p3', 'fable-high'), reject(W(3, '05:00'), 'p3'),
    slot(W(4, '00:00'), 'p4'), plan(W(4, '00:05'), 'p4', { model: 'fable' }),
    slot(W(5, '00:00'), 'p5'), plan(W(5, '00:05'), 'p5', { model: 'fable' }), reject(W(5, '01:00'), 'p5'),
    slot(W(5, '02:00'), 'p6'),
    slot(W(6, '00:00'), 'p7'), plan(W(6, '00:05'), 'p7', { model: 'fable', fellBack: true }),
    slot(W(6, '01:00'), 'p8'), plan(W(6, '01:05'), 'p8', { model: 'opus' })])
  const { block, holds } = reading(h, { records: { rp: r } })
  const p = block.plans
  assert.equal(p.split, W(4, '00:05'), 'p0\'s earlier Fable-rung planner call places no split')
  assert.deepEqual(p.week, {
    before: { tasks: 2, rejected: 1, per100: 50, leftOut: 1, onFable: 2 },
    after: { tasks: 2, rejected: 1, per100: 50, fellBack: 1, onOpus: 1 } })
  assert.deepEqual(p.toDate.before, { tasks: 3, rejected: 2, per100: 66.7, leftOut: 1, onFable: 2 })
  assert.equal(p.note, 'planning has no Opus arm: a before and after, not a comparison')
  assert.ok(block.flags.some((f) => f.startsWith('arms: plans: 1 task(s) left out of the before side') && f.includes('p3 (fable-high)')), JSON.stringify(block.flags))
  assert.deepEqual(block.planTasks.map((x) => [x.task, x.side, x.leftOut]), [['p0', 'before', 'onFable'], ['p1', 'before', null],
    ['p2', 'before', null], ['p3', 'before', 'leftOut'], ['p4', 'before', 'onFable'], ['p5', 'after', null], ['p6', 'after', null],
    ['p7', 'after', 'fellBack'], ['p8', 'after', 'onOpus']])
  assert.ok(holds, 'a non-null split is a row')
  const [before] = reading(h, [{ records: { rp: rec('rp', [slot(W(3, '01:00'), 'p1'), reject(W(3, '02:00'), 'p1')]) } }])
  assert.deepEqual([before.block.plans.split, before.holds], [null, false], 'a plans-before-only week holds no row')
})

test('Fable calls by kind, each call once; a fell-back call only on its own line, written only when some fell back; cannotShow names the Login it cannot read', (t) => {
  const h = setup(t)
  const r = rec('rf', [
    rc(W(3, '04:00'), 'g1', 'builder', W(3, '01:00'), { arm: 'fable', fableRung: true }),
    rc(W(3, '04:00'), 'p5', 'planner', W(3, '02:00'), { model: 'fable' }),
    rc(W(3, '04:00'), 'p5', 'plan-judge', W(3, '02:10'), { model: 'fable' }),
    rc(W(4, '04:00'), 'b1', 'master-review', W(4, '01:00'), { arm: 'fable' }),
    rc(W(4, '04:00'), 'b1', 'integrator', W(4, '02:00'), { model: 'fable', call: 'integrate' }),
    rc(W(5, '04:00'), 'b2', 'master-review', W(5, '01:00'), { arm: 'fable', fellBack: true }),
    rc(W(5, '04:00'), 'b2', 'builder', W(5, '01:10'), { arm: 'opus' })])
  const [fb, none] = reading(h, [{ records: { rf: [...r, ...rec('rf', [entry(W(3, '00:10'), 's-rf')])] } },
    { records: { rf: rec('rf', [rc(W(4, '04:00'), 'b1', 'master-review', W(4, '01:00'), { arm: 'fable' })]) } }])
  assert.deepEqual(fb.block.fableCalls, { fableRung: 1, plans: 2, 'master-review': 1, builder: 0, investigator: 0, other: 1, firstReviewer: 0 })
  assert.deepEqual(fb.block.fellBack, { calls: 1, byKind: { fableRung: 0, plans: 0, 'master-review': 1, builder: 0, investigator: 0, other: 0, firstReviewer: 0 },
    line: '1 Fable call(s) fell back to Opus: another Login with Fable room would have carried them' })
  assert.ok(fb.block.cannotShow.some((c) => c.includes('whether another Login had Fable room')))
  assert.deepEqual([none.block.fellBack.calls, none.block.fellBack.line], [0, null])
  assert.equal(fb.line.fableCalls.firstReviewer, 0)
})

// p52-2 (ADR 0081 d2): a doubled master review's first reviewer is its own call kind, outside the draw: its Fable calls
// count in fableCalls.firstReviewer (a rerun on the rung in fellBack.byKind.firstReviewer), never in `other` or the master
// review's stats; the task leaves the master review's comparison as `unreachable`, its stamp never set against its record.
test('a doubled master review: firstReviewer calls, its fell-back rerun, the unreachable exclusion; a line before since adds nothing', (t) => {
  const h = setup(t)
  const fr = (task, d, o = {}) => rc(W(d, '04:00'), task, 'first-reviewer', W(d, '01:30'), { runId: `wf-${task}`, model: 'fable', ...o })
  // u1, u2: doubled (stamped master-review opus, so the master-review line, which carries no arm, would disagree);
  // u2's first reviewer fell back; u0's first-reviewer line started before since (its call is outside the window).
  const doubled = (task, d) => build(task, d).map((x) => (x[1] === 'role-call' && x[3].role === 'master-review'
    ? [x[0], x[1], x[2], Object.fromEntries(Object.entries(x[3]).filter(([k]) => k !== 'arm'))] : x))
  const r = rec('ru', [...doubled('u1', 3), fr('u1', 3), ...doubled('u2', 4), fr('u2', 4, { fellBack: true }),
    ...build('o1', 5),
    rc(BEFORE('04:00'), 'u0', 'first-reviewer', BEFORE('01:30'), { model: 'fable' })])
  const { block, holds, line } = reading(h, { records: { ru: r }, stamps: { u1: stampOf('opus'), u2: stampOf('opus'), o1: stampOf('opus'), u0: stampOf('opus') },
    handsOff: handsOff({ ru: ['u1', 'u2', 'o1'] }) })
  assert.ok(holds)
  assert.equal(block.fableCalls.firstReviewer, 1, 'u1\'s first reviewer; u0\'s started before since')
  assert.equal(block.fableCalls.other, 0, 'never other')
  assert.deepEqual([block.fellBack.calls, block.fellBack.byKind.firstReviewer], [1, 1], 'u2\'s rerun on the rung')
  const mr = block.roles['master-review']
  assert.deepEqual(mr.excluded, { fellBack: 0, fableRung: 0, unreachable: 2, none: 0 })
  assert.deepEqual([mr.opus.landed, mr.opus.calls], [1, 1], 'only o1 is compared on the master review')
  assert.equal(block.tasks.find((x) => x.task === 'u1').arms['master-review'], 'unreachable')
  assert.equal(block.roles.builder.opus.landed, 3, 'the builder still compares every task')
  assert.ok(!block.flags.some((f) => f.includes('a stamp the record overrides')), JSON.stringify(block.flags))
  assert.ok(!block.cannotShow.some((c) => c.includes('first reviewer')), 'the first reviewer is a call kind now')
  assert.equal(line.fableCalls.firstReviewer, 1)
  assert.equal(line.fellBack.byKind.firstReviewer, 1)
})

test('holds_row: an empty week and an all-none week hold none; the line is run_record\'s arms kind', (t) => {
  const h = setup(t)
  const none = rec('rn', [slot(W(3, '01:00'), 'n1'), merged(W(3, '02:00'), 'n1'), verdict(W(3, '01:30'), 'n1', 1, 'approve')])
  const [empty, allNone, real] = reading(h, [{ records: {} }, { records: { rn: none }, handsOff: handsOff({ rn: ['n1'] }) }, week()])
  assert.deepEqual([empty.holds, allNone.holds, real.holds], [false, false, true])
  assert.equal(allNone.block.roles['master-review'].excluded.none, 1)
  const r = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'm.check(None, "arms", None, json.load(sys.stdin)); print("ok")'].join('\n'), RUN_RECORD], { encoding: 'utf8', env: env(h), input: JSON.stringify(real.line) })
  assert.equal(r.stdout, 'ok\n', r.stderr)
})

// ---- the window check (reflect.py's window_flags) --------------------------------------------------------------------

test('window_flags holds each arms row to the window: a planted call flags arms.calls; the real reading flags nothing', (t) => {
  const h = setup(t)
  const { block } = reading(h, week())
  const planted = { ...block, calls: [...block.calls, { ...block.calls[0], startTime: BEFORE('01:00') }],
    escapes: [{ task: 'x', at: '2026-11-04', inWindow: false }] }
  const doc = (arms) => ({ since: SINCE, until: UNTIL, rollouts: [], arms })
  const r = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("m", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'print(json.dumps([m.window_flags(d, {}) for d in json.load(sys.stdin)]))'].join('\n'), REFLECT],
  { encoding: 'utf8', cwd: h.home, env: env(h), input: JSON.stringify([doc(planted), doc(block)]) })
  assert.equal(r.status, 0, r.stderr)
  const [bad, good] = JSON.parse(r.stdout)
  const F = (b, first) => `window: arms.${b} holds 1 row(s) outside [${SINCE}, ${UNTIL}], the first at ${first}: a reader read past its window`
  assert.deepEqual(bad, [F('calls', BEFORE('01:00')), F('escapes', '2026-11-04')])
  assert.deepEqual(good, [])
})

// ---- decide, close and moot on a Fable ceiling ---------------------------------------------------------------------------

const ARMS_LEAD = 'Fable ceilings for Lachy (ADR 0079 d9: a trade or a caution on a role\'s Fable ceiling is his call; an agreed move lands by itself at the weekly reading\'s step 14; a yes runs tune.py --ceiling-yes, a no is recorded when this task is done):'
const RID = (n) => `r-2026111${n}T000000Z-00000${n}`
function armsSpan(h, rid, block, until = UNTIL) {
  const p = path.join(h.out, `span-${rid}.json`)
  fs.writeFileSync(p, JSON.stringify({ reflection: rid, since: SINCE, until, previous: null, knobs: { revert: [], land: [], held: [] }, rollouts: [], arms: block }))
  return p
}

test('a ceiling on the decision task: decide lists it under its own lead, close refuses until it does and writes the arms line once, a later week keeps it open, moot answers it; ladder.toml and tunings.jsonl untouched', (t) => {
  const h = setup(t)
  const ladder = path.join(h.home, '.config', 'thread', 'ladder.toml')
  fs.mkdirSync(path.dirname(ladder), { recursive: true })
  fs.writeFileSync(ladder, '[[rung]]\nname = "opus-high"\nmodel = "opus"\neffort = "high"\njudge = "high"\nreview = "xhigh"\n\n[share]\nmaster-review = 0.5\n')
  const before = [sha(ladder), sha(path.join(h.ev, 'tunings.jsonl'))]
  const trades = [earlierLine(R(1), 'trade', 'trade-handsOff'), earlierLine(R(2), 'trade', 'trade-handsOff')]
  const [three, allNone] = reading(h, [{ ...week({ trade: true }), earlier: trades },
    { records: { rn: rec('rn', [slot(W(3, '01:00'), 'n1'), merged(W(3, '02:00'), 'n1')]) } }])
  const block = three.block
  const kid = block.roles['master-review'].kid
  const sp1 = armsSpan(h, RID(1), block)
  const early = reflect(h, ['close', '--span', sp1, '--tasks-dir', h.tasks])
  assert.equal(early.status, 2)
  assert.match(early.stderr, new RegExp(`held ceiling ${kid} at 50 has no decision task line from this Reflection: run decide`))
  assert.equal(ok(h, ['decide', '--span', sp1, '--tasks-dir', h.tasks, '--now', '2026-11-10T09:00+11:00']).stdout,
    'decision task thread-skill-decisions-2026-11-10 (new)\n')
  const slug = 'thread-skill-decisions-2026-11-10'
  const p = path.join(h.tasks, `${slug}.md`)
  const item = `- ceiling ${kid} at 50: Fable ceiling master-review 50% -> 60% (trade-handsOff); a trade (gains handsOffRate, costs quality): Lachy decides; ` +
    `evidence opus 3 landed, Hands-off 0.6667, 0 Escape(s), tokens per merge 2000; fable 3 landed, Hands-off 1, 2 Escape(s), tokens per merge 2000; ` +
    `agreed with ${R(2)}, ${R(1)}; rollouts [[rw]]; ` +
    'a yes runs tune.py --ceiling-yes (SKILL.md § Deciding the decision task)'
  assert.ok(fs.readFileSync(p, 'utf8').endsWith(`## Reflection ${RID(1)}\n\n${ARMS_LEAD}\n${item}\n`), fs.readFileSync(p, 'utf8'))
  assert.match(ok(h, ['close', '--span', sp1, '--tasks-dir', h.tasks]).stdout, /; arms written\n$/)
  const lines1 = rlines(h)
  assert.deepEqual(lines1.map((l) => [l.kind, l.reflection ?? l.id]), [['arms', RID(1)], ['reflection', RID(1)]])
  assert.deepEqual(pick(lines1[0].roles['master-review'], ['verdict', 'signal', 'from', 'to', 'kid', 'agreement', 'item']),
    { verdict: 'trade', signal: 'trade-handsOff', from: 50, to: 60, kid, agreement: 3, item: 'ceiling' })
  // a later week: still open, never listed twice; an arms line an earlier close wrote is never written again
  const sp2 = armsSpan(h, RID(2), block, '2026-11-16T13:00:00.000Z')
  ok(h, ['decide', '--span', sp2, '--tasks-dir', h.tasks, '--now', '2026-11-17T09:00+11:00'])
  const text2 = fs.readFileSync(p, 'utf8')
  assert.ok(text2.includes(`## Reflection ${RID(2)}\n\nNo new Fable ceilings; still open: ceiling ${kid} at 50 (see ## Still open)\n`), text2)
  assert.ok(text2.includes(`## Still open\n\nceiling ${kid} at 50 still open 2026-11-17: Reflection ${RID(2)}, rollouts [[rw]]\n`), text2)
  assert.equal(text2.split(`- ceiling ${kid} at 50: `).length, 2, 'listed once')
  fs.appendFileSync(path.join(h.ev, 'reflections.jsonl'), `${JSON.stringify({ ...lines1[0], ts: '2026-11-16T13:00:01.000Z', reflection: RID(2) })}\n`)
  assert.doesNotMatch(ok(h, ['close', '--span', sp2, '--tasks-dir', h.tasks]).stdout, /arms written/)
  assert.equal(rlines(h).filter((l) => l.kind === 'arms' && l.reflection === RID(2)).length, 1, 'a re-run writes no second arms line')
  // a yes that cannot apply: moot, under the item's own section
  assert.equal(ok(h, ['moot', '--task', slug, '--trade', kid, '--from', '50', '--why', 'tune.py: stale from: the ceiling is 60 now', '--tasks-dir', h.tasks,
    '--now', '2026-11-18T09:00+11:00']).stdout, `moot ceiling ${kid} at 50 in [[${slug}]] (## Reflection ${RID(1)})\n`)
  // a week whose block holds no row writes no arms line
  ok(h, ['close', '--span', armsSpan(h, RID(3), allNone.block, '2026-11-23T13:00:00.000Z'), '--tasks-dir', h.tasks])
  assert.deepEqual(rlines(h).filter((l) => l.reflection === RID(3) || l.id === RID(3)).map((l) => l.kind), ['reflection'])
  assert.deepEqual([sha(ladder), sha(path.join(h.ev, 'tunings.jsonl'))], before, 'nothing here writes ladder.toml or tunings.jsonl')
})

test('decide lists no ready ceiling: an agreed move lands at step 14, never on the decision task', (t) => {
  const h = setup(t)
  const [ready] = reading(h, [{ ...week(), earlier: [earlierLine(R(1), 'win', 'win'), earlierLine(R(2), 'win', 'win')] }])
  assert.equal(ready.block.roles['master-review'].ready, true)
  const r = ok(h, ['decide', '--span', armsSpan(h, RID(1), ready.block), '--tasks-dir', h.tasks, '--now', '2026-11-10T09:00+11:00'])
  assert.equal(r.stdout, 'no rule proposal or held trade: no decision task\n')
  assert.ok(!fs.existsSync(path.join(h.tasks, 'thread-skill-decisions-2026-11-10.md')), 'no decision task written')
})

// ---- span, end to end ---------------------------------------------------------------------------------------------

test('span reads the arms end to end: the stamps from the notes, Hands-off from score.py, the ceiling from rollouts.toml over ladder.toml\'s [share] seed, agreement from closed Reflections only, its landing in `ceilings`; no window flag; the lead\'s old state unread', (t) => {
  const h = setup(t)
  fs.mkdirSync(path.join(h.home, '.config', 'thread'), { recursive: true })
  fs.writeFileSync(path.join(h.home, '.config', 'thread', 'ladder.toml'),
    '[[rung]]\nname = "opus-high"\nmodel = "opus"\neffort = "high"\njudge = "high"\nreview = "xhigh"\n\n[share]\nmaster-review = 0.3\n')
  fs.writeFileSync(path.join(h.home, 'rollouts.toml'), 'schema = 10\n\n[defaults]\nfable_ceiling_master_review = 50\n')
  const { records, stamps } = week()
  // every line through run_record.emit, so each is a line the record would hold; o2's act is a Recorded answer
  const rows = records.rw.map(([_ms, _n, d]) => { const { v, ts, host, rollout, task, kind, ...f } = d; return [ts, kind, task, f, rollout] })
  rows.push([W(4, '02:15'), 'answer-recorded', 'o2', { answerKind: 'decision' }, 'rw'], [W(3, '00:10'), 'lead-entry', null, { by: 'stage', session: 's-rw' }, 'rw'])
  // the lead's old state, read by nothing since p134-1: a `lead=fable` stamp on the rollout note
  // and its Fable pin in Chorus's footing log, under the scratch HOME's state dir
  const stage = path.join(h.home, '.local', 'state', 'chorus', 'stage')
  fs.mkdirSync(stage, { recursive: true })
  fs.writeFileSync(path.join(stage, 'footing.jsonl'), [JSON.stringify({ v: 1, kind: 'turn', at: 1, session: 's-rw' }), 'not json the lead',
    JSON.stringify(claim('s-rw', 'fable: the lead'))].join('\n') + '\n')
  const emit = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("rr", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'for ts, kind, task, fields, r in json.load(sys.stdin):', '    assert m.emit(r, kind, task, fields, ts=ts, strict=True), (kind, task)'].join('\n'), RUN_RECORD],
  { encoding: 'utf8', env: env(h), input: JSON.stringify(rows) })
  assert.equal(emit.status, 0, emit.stderr)
  for (const [task, s] of Object.entries(stamps)) {
    fs.writeFileSync(path.join(h.tasks, `${task}.md`), ['---', 'tags: [task, ai]', 'status: done', 'rollout: "[[rw]]"',
      `arms: master-review=${s['master-review']} builder=${s.builder}`, '---', '', `# ${task}`, ''].join('\n'))
  }
  fs.writeFileSync(path.join(h.tasks, 'rw.md'), ['---', 'tags: [rollout]', 'status: in_progress', 'protocol_version: 5', 'arms: lead=fable', '---', '', '# rw', ''].join('\n'))
  // two closed Reflections agreed; a newer arms line whose Reflection never closed is no agreement and no break. The two
  // closed lines carry a lead role and fableCalls.leads, as the record holds them from before p134-1: left unread.
  const old = (rid, signal, ts, lead) => {
    const l = earlierLine(rid, signal, signal)
    const arms = lead ? { ...l, roles: { ...l.roles, lead: lead[0] }, fableCalls: { leads: lead[1] } } : l
    return [{ v: 1, ts, host: 'h', rollout: null, task: null, kind: 'arms', ...arms }, { v: 1, ts, host: 'h', rollout: null, task: null, kind: 'reflection', id: rid }]
  }
  const lines = [...old(R(1), 'win', '2026-10-21T00:00:00.000Z', [{ verdict: 'thin', from: 20 }, 0]),
    ...old(R(2), 'win', '2026-10-22T00:00:00.000Z', [{ verdict: 'loss', signal: 'loss', from: 20, kid: '0a1b2c3d' }, 1]),
    old(R(3), 'loss', '2026-10-23T00:00:00.000Z')[0]]
  fs.writeFileSync(path.join(h.ev, 'reflections.jsonl'), lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
  const out = path.join(h.out, 'span.json')
  ok(h, ['span', '--tasks-dir', h.tasks, '--config', path.join(h.home, 'rollouts.toml'), '--since', SINCE, '--until', UNTIL, '--out', out])
  const s = JSON.parse(fs.readFileSync(out, 'utf8'))
  assert.deepEqual(s.flags.filter((f) => f.startsWith('window: ')), [], 'the window check holds')
  const mr = s.arms.roles['master-review']
  assert.deepEqual([mr.opus.landed, mr.opus.handsOff, mr.fable.landed, mr.fable.handsOff], [3, 2, 3, 3], 'score.py\'s acts, read whole')
  assert.deepEqual(pick(mr, ['verdict', 'from', 'to', 'agreement', 'agreedWith', 'ready', 'item']),
    { verdict: 'win', from: 50, to: 60, agreement: 3, agreedWith: [R(2), R(1)], ready: true, item: null }, 'rollouts.toml\'s 50 over the seed\'s 30')
  assert.equal(s.arms.roles.lead, undefined, 'a rollout\'s lead is in no arm: its stamp, its footing pin and the earlier lead lines add nothing')
  assert.equal(s.arms.roles.builder.excluded.none, 6)
  assert.deepEqual(s.ceilings, { now: { 'master-review': 50, builder: null, investigator: null },
    land: [{ role: 'master-review', from: 50, to: 60, kid: mr.kid, signal: 'win', agreement: 3 }], revert: [], held: [] })
  assert.ok(s.cannotShow.some((c) => c.startsWith('arms: ')), 'a block that holds a row brings its cannotShow')
  // an old stamp that does not parse is no longer flagged: nothing reads it
  fs.writeFileSync(path.join(h.tasks, 'rw.md'), ['---', 'tags: [rollout]', 'status: in_progress', 'protocol_version: 5', 'arms: lead=maybe', '---', '', '# rw', ''].join('\n'))
  const out2 = path.join(h.out, 'span-2.json')
  ok(h, ['span', '--tasks-dir', h.tasks, '--config', path.join(h.home, 'rollouts.toml'), '--since', SINCE, '--until', UNTIL, '--out', out2])
  const s2 = JSON.parse(fs.readFileSync(out2, 'utf8'))
  assert.deepEqual([s2.flags.filter((f) => f.includes('does not parse')), s2.arms.roles.lead], [[], undefined])
  // p81-1: the Fable switch off for the role: the same agreed win and the same ceiling in rollouts.toml move nothing
  const out3 = path.join(h.out, 'span-3.json')
  ok({ ...h, env: { FABLE_STUB: 'off' } },
    ['span', '--tasks-dir', h.tasks, '--config', path.join(h.home, 'rollouts.toml'), '--since', SINCE, '--until', UNTIL, '--out', out3])
  const s3 = JSON.parse(fs.readFileSync(out3, 'utf8'))
  const off = s3.arms.roles['master-review']
  assert.deepEqual(pick(off, ['verdict', 'from', 'to', 'ready', 'item', 'held']), { verdict: 'win', from: null, to: null, ready: false, item: null,
    held: 'the Fable switch is off for master-review: no ceiling moves' })
  assert.deepEqual([off.opus, off.fable], [mr.opus, mr.fable], 'the comparison is unchanged')
  assert.deepEqual(s3.ceilings, { now: { 'master-review': null, builder: null, investigator: null }, land: [], revert: [], held: [] })
})

// ---- fresh-review's arms (p46-9, workspaces ADR 0014 d3) ----------------------------------------------------------------
//
// ARMS.review_reading over the rounds score.py's read_review_rounds gives (the reader rule's one copy), in one spawn per
// list of inputs: {lines: [review-round line], earlier: [review-arms line]} -> {block, holds, line}.
const SCORE_PY = path.join(root, 'skills', 'reflect', 'scripts', 'score.py')
const REVIEW_HARNESS = ['import importlib.util, json, sys',
  'def load(n, p):',
  '    spec = importlib.util.spec_from_file_location(n, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m',
  'arms, score = load("arms", sys.argv[1]), load("score", sys.argv[2])',
  'def one(a):',
  '    lines = [(score.to_ms(d["ts"]), n, d) for n, d in enumerate(a["lines"])]',
  '    rounds, _late = score.read_review_rounds(lines, score.to_ms(a.get("since", sys.argv[3])), score.to_ms(a.get("until", sys.argv[4])))',
  '    block = arms.review_reading(rounds, earlier=a.get("earlier") or [])',
  '    return {"block": block, "holds": arms.review_holds_row(block), "line": arms.review_line(block, "r-20261109T130000Z-aaaaaa", sys.argv[3], sys.argv[4])}',
  'a = json.load(sys.stdin)',
  'print(json.dumps([one(x) for x in a]))',
].join('\n')
function reviewReading(h, inputs) {
  const r = spawnSync('python3', ['-B', '-c', REVIEW_HARNESS, ARMS_PY, SCORE_PY, SINCE, UNTIL], { encoding: 'utf8', cwd: h.home, env: env(h),
    input: JSON.stringify(inputs) })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
const OPUS_ID = 'claude-opus-5-5'
const FABLE_ID = 'claude-fable-5-2'
let reviewDoc = 0
// One review-round line, its doc its own key, reviewed at `at` (a UTC Z stamp) and recorded at `ts`.
const rround = (arm, f = {}, at = W(4, '01:00'), ts = at) => ({ v: 1, ts, host: 'h', rollout: null, task: null, kind: 'review-round',
  repo: 'o/r', head: 'abc1234', digest: 'd', doc: `docs/reviews/${f.doc ?? `r${++reviewDoc}`}.md`, branch: 'feat/x', mode: 'code',
  status: 'consumed', reviewedAt: at, ...(arm ? { arm, model: arm === 'fable' ? FABLE_ID : OPUS_ID } : {}),
  ...Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'doc')) })
// An arm's rounds from [blocking, findings, regression] triples (a null leaves the key off).
const armRounds = (arm, triples) => triples.map(([blocking, findings, regression], i) => rround(arm, Object.fromEntries(
  Object.entries({ blocking, findings, regression }).filter(([, v]) => v !== null)), W(3 + (i % 5), '01:00')))
const tri = (blocking, findings, regression) => blocking.map((b) => [b, findings, regression])
const reviewEarlier = (rid, verdict, signal) => ({ kind: 'review-arms', reflection: rid, verdict, ...(signal ? { signal } : {}) })
const REVIEW_AGREED = 'agreed by 3 Reflections (ADR 0037 d5); fresh-review draws no Fable share yet (fresh-review p2-2): Lachy decides'

test('fresh-review\'s arms: both arms on the headline and guardrail; fallback and armless rounds excluded and counted; a simplify round unread', (t) => {
  const h = setup(t)
  const opus = Array.from({ length: 12 }, (_, i) => [i < 4 ? 0 : i < 8 ? 1 : 2, 5, i === 11 ? null : i < 6 ? 1 : 0])
  const fable = Array.from({ length: 12 }, (_, i) => [i < 6 ? 0 : 1, 4, i < 2 ? 1 : 0])
  const lines = [...armRounds('opus', opus), ...armRounds('fable', fable)]
  lines[lines.length - 1].model = OPUS_ID   // a model that contradicts its arm: read by its arm, reported in models
  lines.push(rround('fallback', { blocking: 3, findings: 9, regression: 9 }), rround('fallback', { blocking: 3, findings: 9, regression: 9 }),
    rround(null, { blocking: 3, findings: 9, regression: 9 }), rround(null, { blocking: 0 }), rround('Fable', { blocking: 0 }),
    rround('opus', { mode: 'simplify', blocking: 7, findings: 7, regression: 7 }))
  const [{ block }] = reviewReading(h, [{ lines }])
  const keys = ['rounds', 'graded', 'clean', 'roundsPerClean', 'classified', 'findings', 'regression', 'regressionShare', 'blocking',
    'blockingPerRound', 'models']
  assert.deepEqual(pick(block.opus, keys), { rounds: 12, graded: 12, clean: 4, roundsPerClean: 3, classified: 11, findings: 55,
    regression: 6, regressionShare: 0.1091, blocking: 12, blockingPerRound: 1, models: { [OPUS_ID]: 12 } })
  assert.deepEqual(pick(block.fable, keys), { rounds: 12, graded: 12, clean: 6, roundsPerClean: 2, classified: 12, findings: 48,
    regression: 2, regressionShare: 0.0417, blocking: 6, blockingPerRound: 0.5, models: { [OPUS_ID]: 1, [FABLE_ID]: 11 } })
  assert.deepEqual(block.excluded, { fallback: 2, none: 3 })
  assert.deepEqual([block.rounds.length, block.rounds.filter((r) => r.arm === 'none').length], [29, 3], 'a row per code round, the simplify one unread')
  assert.deepEqual(pick(block, ['verdict', 'signal', 'agreement', 'held', 'agreed']),
    { verdict: 'win', signal: 'win', agreement: 1, held: 'agreement 1 of 3', agreed: false })
  assert.deepEqual(block.breached, ['blocking per round: fable 0.5 under opus 1.0'], 'the Guardrail read beside the headline')
})

test('fresh-review\'s arms: the verdict and the hold order (thin, even, agreement walk, a trade, a breached widening, a narrowing caution, agreed)', (t) => {
  const h = setup(t)
  const opus = armRounds('opus', tri([0, 0, 1, 1, 1, 1, 1, 1, 1, 1], 5, 2))          // clean 2 of 10, 0.8 per round, share 0.4
  const winFair = armRounds('fable', tri([0, 0, 0, 0, 0, 2, 2, 2, 2, 2], 5, 1))      // clean 5, 1.0 per round, share 0.2
  const winLow = armRounds('fable', tri([0, 0, 0, 0, 0, 1, 1, 1, 1, 1], 5, 1))       // clean 5, 0.5 per round: the Guardrail
  const trade = armRounds('fable', tri([0, 0, 0, 0, 0, 1, 1, 1, 1, 1], 5, 3))        // cleaner, but share 0.6
  const loss = armRounds('fable', tri([0, 2, 2, 2, 2, 2, 2, 2, 2, 2], 5, 3))         // clean 1, 1.8 per round, share 0.6
  const two = (sig) => [reviewEarlier(R(1), sig === 'win' ? 'win' : sig === 'loss' ? 'loss' : 'trade', sig), reviewEarlier(R(2), 'thin'),
    reviewEarlier(R(3), sig === 'win' ? 'win' : sig === 'loss' ? 'loss' : 'trade', sig)]
  const out = reviewReading(h, [
    { lines: [...opus, ...winFair.slice(0, 9)] },                                                     // thin: 9 graded
    { lines: [...opus, ...armRounds('fable', tri([0, 0, 1, 1, 1, 1, 1, 1, 1, 1], 5, 2))] },             // even
    { lines: [...opus, ...winFair] },                                                                 // a win, agreement 1
    { lines: [...opus, ...winFair], earlier: [reviewEarlier(R(0), 'loss', 'loss'), ...two('win')] },  // agreed: R3, R2 skipped, R1; R0 ends
    { lines: [...opus, ...winFair], earlier: [reviewEarlier(R(1), 'win', 'win'), reviewEarlier(R(2), 'loss', 'loss'), reviewEarlier(R(3), 'win', 'win')] },
    { lines: [...opus, ...trade], earlier: two('trade-rounds') },
    { lines: [...opus, ...winLow], earlier: two('win') },
    { lines: [...opus, ...loss], earlier: two('loss') },
  ])
  const keys = ['verdict', 'signal', 'agreement', 'agreedWith', 'held', 'caution', 'agreed']
  const got = out.map(({ block }) => pick(block, keys))
  assert.match(got[0].held, /^thin: fewer than 10 graded rounds on an arm, or no classified finding \(opus 10, fable 9\)$/)
  assert.deepEqual(got[1], { verdict: 'even', signal: null, agreement: null, agreedWith: [], held: 'even: the two arms read the same on both headlines', caution: '', agreed: false })
  assert.deepEqual(got[2], { verdict: 'win', signal: 'win', agreement: 1, agreedWith: [], held: 'agreement 1 of 3', caution: '', agreed: false })
  assert.deepEqual(got[3], { verdict: 'win', signal: 'win', agreement: 3, agreedWith: [R(3), R(1)], held: REVIEW_AGREED, caution: '', agreed: true })
  assert.deepEqual([got[4].agreement, got[4].held], [2, 'agreement 2 of 3'], 'a loss line ends the walk')
  assert.deepEqual(got[5], { verdict: 'trade', signal: 'trade-rounds', agreement: 3, agreedWith: [R(3), R(1)],
    held: 'a trade (gains roundsPerClean, costs regressionShare): Lachy decides', caution: 'risks blocking per round: fable 0.5 under opus 0.8', agreed: false })
  assert.deepEqual([got[6].held, got[6].agreed], ['a Guardrail is breached (blocking per round: fable 0.5 under opus 0.8)', false])
  assert.deepEqual(got[7], { verdict: 'loss', signal: 'loss', agreement: 3, agreedWith: [R(3), R(1)], held: 'a caution: Lachy decides',
    caution: 'risks blocking per round: opus 0.8 under fable 1.8: a Guardrail against a Guardrail', agreed: false })
  assert.equal(out[3].block.kid, crypto.createHash('sha1').update('arms\nfresh-review\nwin').digest('hex').slice(0, 8))
})

test('fresh-review\'s arms: review_holds_row (an empty and an all-none week hold none) and review_line is run_record\'s review-arms kind', (t) => {
  const h = setup(t)
  const [empty, allNone, fallback, real] = reviewReading(h, [{ lines: [] }, { lines: [rround(null, { blocking: 0 })] },
    { lines: [rround('fallback', { blocking: 0 })] },
    { lines: [...armRounds('opus', tri([0, 0, 1, 1, 1, 1, 1, 1, 1, 1], 5, 2)), ...armRounds('fable', tri([0, 0, 0, 0, 0, 2, 2, 2, 2, 2], 5, 1))] }])
  assert.deepEqual([empty.holds, allNone.holds, fallback.holds, real.holds], [false, false, true, true])
  assert.deepEqual(real.line, { reflection: 'r-20261109T130000Z-aaaaaa', since: SINCE, until: UNTIL, verdict: 'win',
    opus: { rounds: 10, graded: 10, clean: 2, classified: 10, findings: 50, regression: 20, blocking: 8 },
    fable: { rounds: 10, graded: 10, clean: 5, classified: 10, findings: 50, regression: 10, blocking: 10 },
    excluded: { fallback: 0, none: 0 }, signal: 'win', kid: real.block.kid, agreement: 1, held: 'agreement 1 of 3' })
  const r = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("rr", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'for f in json.load(sys.stdin): m.check(None, "review-arms", None, f)', 'print("ok")'].join('\n'), RUN_RECORD],
  { encoding: 'utf8', env: env(h), input: JSON.stringify([real.line, empty.line]) })
  assert.equal(r.stdout, 'ok\n', r.stderr)
})

test('window_flags holds freshReviewArms.rounds to the window: a planted round flags it; the real reading flags nothing', (t) => {
  const h = setup(t)
  const [{ block }] = reviewReading(h, [{ lines: [rround('opus', { blocking: 0 }), rround('fable', { blocking: 1 })] }])
  const planted = { ...block, rounds: [...block.rounds, { at: BEFORE('01:00'), arm: 'opus' }] }
  const doc = (b) => ({ since: SINCE, until: UNTIL, rollouts: [], freshReviewArms: b })
  const r = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("m", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'print(json.dumps([m.window_flags(d, {}) for d in json.load(sys.stdin)]))'].join('\n'), REFLECT],
  { encoding: 'utf8', cwd: h.home, env: env(h), input: JSON.stringify([doc(planted), doc(block)]) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [[`window: freshReviewArms.rounds holds 1 row(s) outside [${SINCE}, ${UNTIL}], the first at ${BEFORE('01:00')}: a reader read past its window`], []])
})

test('span reads fresh-review\'s arms end to end: a round reviewed before since or after until adds nothing, a pending line\'s arm carries to its consumed line; no window flag', (t) => {
  const h = setup(t)
  const rows = [
    rround('opus', { blocking: 1, findings: 3, regression: 1 }, W(4, '01:00')),
    rround('fable', { doc: 'p1', status: 'pending', findings: 2 }, W(4, '02:00')),
    { ...rround(null, { doc: 'p1', blocking: 0, findings: 2, regression: 0 }, W(4, '02:00'), W(4, '03:00')), reviewedAt: undefined },
    // planted: recorded in the window, reviewed before since (late); recorded in the window, reviewed after until
    rround('fable', { blocking: 4, findings: 4, regression: 4 }, BEFORE('01:00'), W(5, '01:00')),
    rround('fable', { blocking: 4, findings: 4, regression: 4 }, AFTER('01:00'), W(5, '02:00')),
  ].map((d) => JSON.parse(JSON.stringify(d)))
  const emit = spawnSync('python3', ['-B', '-c', ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("rr", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'for d in json.load(sys.stdin):',
    '    f = {k: v for k, v in d.items() if k not in ("v", "ts", "host", "rollout", "task", "kind")}',
    '    assert m.emit(None, "review-round", None, f, ts=d["ts"], strict=True), d'].join('\n'), RUN_RECORD],
  { encoding: 'utf8', env: env(h), input: JSON.stringify(rows) })
  assert.equal(emit.status, 0, emit.stderr)
  const out = path.join(h.out, 'span.json')
  ok(h, ['span', '--tasks-dir', h.tasks, '--since', SINCE, '--until', UNTIL, '--out', out])
  const s = JSON.parse(fs.readFileSync(out, 'utf8'))
  assert.deepEqual(s.flags.filter((f) => f.startsWith('window: ')), [], 'the window check holds')
  const b = s.freshReviewArms
  assert.deepEqual([b.opus.rounds, b.opus.blocking, b.fable.rounds, b.fable.graded, b.fable.blocking, b.fable.regression, b.excluded],
    [1, 1, 1, 1, 0, 0, { fallback: 0, none: 0 }], 'the late and the after-until rounds add nothing; p1 reads fable')
  assert.deepEqual(b.fable.models, { [FABLE_ID]: 1 }, 'the model carries with the arm')
  assert.ok(s.cannotShow.some((c) => c.startsWith('fresh-review\'s arms: ')), 'a block that holds a row brings its cannotShow')
})

test('close writes one review-arms line before the reflection line when freshReviewArms holds a row, and none when it holds none', (t) => {
  const h = setup(t)
  const [real, allNone] = reviewReading(h, [{ lines: [rround('opus', { blocking: 0 }), rround('fallback', { blocking: 1 })] },
    { lines: [rround(null, { blocking: 0 })] }])
  const spanOf = (rid, block, until) => {
    const p = path.join(h.out, `span-${rid}.json`)
    fs.writeFileSync(p, JSON.stringify({ reflection: rid, since: SINCE, until, previous: null, knobs: { revert: [], land: [], held: [] },
      rollouts: [], arms: null, freshReviewArms: block }))
    return p
  }
  assert.match(ok(h, ['close', '--span', spanOf(RID(1), real.block, UNTIL), '--tasks-dir', h.tasks]).stdout, /; review arms written\n$/)
  ok(h, ['close', '--span', spanOf(RID(2), allNone.block, '2026-11-16T13:00:00.000Z'), '--tasks-dir', h.tasks])
  const got = rlines(h)
  assert.deepEqual(got.map((l) => [l.kind, l.reflection ?? l.id]), [['review-arms', RID(1)], ['reflection', RID(1)], ['reflection', RID(2)]])
  assert.deepEqual([got[0].verdict, got[0].excluded, got[0].opus.rounds], ['thin', { fallback: 1, none: 0 }, 1])
})
