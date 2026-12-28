// skills/_shared/scripts/run_record.py — the Run record's one writer (ADR 0032, p15-1).
//
// Every case runs the shipped file: the CLI through spawnSync/spawn, the importable API through a small
// `python3 -c` driver that loads it by path (the way p15-2's reconcile subcommands will). Hermetic: each case
// gets its own mkdtemp HOME, an env built from scratch (PATH plus what the case sets), and that HOME as cwd,
// so no default path, relative path or bytecode lands in the checkout or the real ~/.local/state.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { PYC_ENV } from './lib/pyc-env.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCRIPT = path.join(root, 'skills', '_shared', 'scripts', 'run_record.py')
const TS_RE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/
const SETTINGS = { parallel_ceiling: 3, max_review_rounds: 4, max_iterations: 3, max_plan_rounds: 3, rung: 'opus-xhigh' }

// ---- helpers ------------------------------------------------------------------------------------------

// beforeRemove(home) runs first in the same after-hook, so a case that locks a directory can unlock it.
function tmpHome(t, beforeRemove = () => {}) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'run-record-')))
  t.after(() => {
    beforeRemove(home)
    fs.rmSync(home, { recursive: true, force: true })
  })
  return home
}

const baseEnv = (home, env = {}) => ({ PATH: process.env.PATH, HOME: home, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV, ...env })

// run_record.py <args>, with HOME (and cwd) at `home`; `env` adds to the scratch env, never to process.env.
function cli(home, args, { env = {}, input, py = 'python3' } = {}) {
  const r = spawnSync(py, ['-B', SCRIPT, ...args], { encoding: 'utf8', cwd: home, env: baseEnv(home, env), input })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr }
}

// A python driver that loads the module by path as `m`, then runs `body`; it prints JSON on stdout.
const LOAD = [
  'import importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("run_record", sys.argv[1])',
  'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
].join('\n')
function api(home, body, { env = {}, args = [] } = {}) {
  const r = spawnSync('python3', ['-B', '-c', `${LOAD}\n${body}`, SCRIPT, ...args], { encoding: 'utf8', cwd: home, env: baseEnv(home, env) })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr }
}

const ev = (home) => path.join(home, 'ev')
const EV = (home, env = {}) => ({ THREAD_EVENTS_DIR: ev(home), ...env })
const lines = (file) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const listing = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [])

function emitOk(home, args, opts = {}) {
  const r = cli(home, ['emit', ...args], opts)
  assert.equal(r.stderr, '', `stderr for ${JSON.stringify(args)}`)
  assert.equal(r.status, 0, `status for ${JSON.stringify(args)}`)
  assert.equal(r.stdout, '')
  return r
}

// ---- 1. directory resolution ------------------------------------------------------------------------------

test('dir: THREAD_EVENTS_DIR wins over XDG_STATE_HOME and HOME', (t) => {
  const home = tmpHome(t)
  const r = cli(home, ['dir'], { env: { THREAD_EVENTS_DIR: `${home}/over`, XDG_STATE_HOME: `${home}/xdg` } })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, `${home}/over\n`)
})

test('dir: XDG_STATE_HOME with the override unset, then the HOME fallback', (t) => {
  const home = tmpHome(t)
  assert.equal(cli(home, ['dir'], { env: { XDG_STATE_HOME: `${home}/xdg` } }).stdout, `${home}/xdg/thread/events\n`)
  assert.equal(cli(home, ['dir']).stdout, `${home}/.local/state/thread/events\n`)
})

test('dir: an empty override counts as unset, and `~` expands to HOME', (t) => {
  const home = tmpHome(t)
  assert.equal(cli(home, ['dir'], { env: { THREAD_EVENTS_DIR: '', XDG_STATE_HOME: `${home}/xdg` } }).stdout, `${home}/xdg/thread/events\n`)
  assert.equal(cli(home, ['dir'], { env: { THREAD_EVENTS_DIR: '~/ev' } }).stdout, `${home}/ev\n`)
})

test('a relative XDG_STATE_HOME (or an empty one) is ignored, as the XDG spec says', (t) => {
  const home = tmpHome(t)
  for (const x of ['rel/state', '']) {
    assert.equal(cli(home, ['dir'], { env: { XDG_STATE_HOME: x } }).stdout, `${home}/.local/state/thread/events\n`, `XDG_STATE_HOME=${x}`)
  }
})

test('emit lands in the resolved directory: override, XDG, HOME', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed'], { env: { THREAD_EVENTS_DIR: `${home}/over`, XDG_STATE_HOME: `${home}/xdg` } })
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed'], { env: { XDG_STATE_HOME: `${home}/xdg` } })
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed'])
  for (const d of ['over', 'xdg/thread/events', '.local/state/thread/events']) {
    assert.equal(lines(path.join(home, d, 'r.jsonl')).length, 1, d)
  }
})

test('a relative THREAD_EVENTS_DIR is a warned write failure: exit 0, nothing written', (t) => {
  const home = tmpHome(t)
  const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'resumed'], { env: { THREAD_EVENTS_DIR: 'rel/ev' } })
  assert.equal(r.status, 0)
  assert.match(r.stderr, /^run_record: warning: .*relative.*\n$/)
  assert.deepEqual(listing(home), [])
  const d = cli(home, ['dir'], { env: { THREAD_EVENTS_DIR: 'rel/ev' } })
  assert.equal(d.status, 1)
  assert.equal(d.stdout, '')
  assert.match(d.stderr, /^run_record: .*relative/)
})

// ---- 2. UTC ------------------------------------------------------------------------------------------------

test('ts is UTC with a Z, millisecond precision, whatever the local zone', (t) => {
  const home = tmpHome(t)
  const before = Date.now()
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed'], { env: EV(home, { TZ: 'Australia/Melbourne' }) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.match(l.ts, TS_RE)
  assert.ok(Math.abs(Date.parse(l.ts) - before) < 5000, `${l.ts} is within 5 s of now`)
})

test('--ts with an offset converts to UTC; a Z stamp passes through; a naive stamp is refused', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed', '--ts', '2026-10-04T09:23:00+11:00'], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed', '--ts', '2026-10-04T09:23:00Z'], { env: EV(home) })
  assert.deepEqual(lines(f).map((l) => l.ts), ['2026-10-03T22:23:00.000Z', '2026-10-04T09:23:00.000Z'])
  const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'resumed', '--ts', '2026-10-04T09:23:00'], { env: EV(home) })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /^run_record: refused: .*\n$/)
  assert.equal(lines(f).length, 2)
})

// One accepted shape on every python: 3.9's fromisoformat refuses both of these, 3.11's takes them.
test('--ts takes a +HHMM offset (date %z) and a short fraction; a malformed stamp is refused', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed', '--ts', '2026-10-04T09:23:00+1100'], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed', '--ts', '2026-10-04T09:23:00.12Z'], { env: EV(home) })
  assert.deepEqual(lines(f).map((l) => l.ts), ['2026-10-03T22:23:00.000Z', '2026-10-04T09:23:00.120Z'])
  for (const bad of ['20261004T092300Z', '2026-10-04T25:00:00Z', 'yesterday']) {
    const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'resumed', '--ts', bad], { env: EV(home) })
    assert.equal(r.status, 2, bad)
    assert.match(r.stderr, /^run_record: refused: .*\n$/, bad)
  }
  assert.equal(lines(f).length, 2)
})

test('a DST-straddling pair (16:16+10:00 to 09:23+11:00) is 16 h 07 min apart', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed', '--ts', '2026-10-03T16:16:00+10:00'], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed', '--ts', '2026-10-04T09:23:00+11:00'], { env: EV(home) })
  const [a, b] = lines(path.join(ev(home), 'r.jsonl')).map((l) => Date.parse(l.ts))
  assert.equal(b - a, (16 * 60 + 7) * 60 * 1000)
})

// ---- 3. refusals ---------------------------------------------------------------------------------------------

const REFUSALS = [
  ['an unknown kind', ['--rollout', 'r', '--kind', 'bogus']],
  ['ceiling-changed (settings ride on slot-taken and idle-slots instead)', ['--rollout', 'r', '--kind', 'ceiling-changed', '--json', '{"parallel_ceiling":5}']],
  ['slot-taken without settings', ['--rollout', 'r', '--task', 't', '--kind', 'slot-taken']],
  ['slot-taken with a zero ceiling', ['--rollout', 'r', '--task', 't', '--kind', 'slot-taken', '--json', '{"settings":{"parallel_ceiling":0}}']],
  ['hold=foo', ['--rollout', 'r', '--kind', 'hold-started', '--json', '{"hold":"foo"}']],
  ['a task-scoped kind without --task', ['--rollout', 'r', '--kind', 'ready']],
  ['a non-object --json', ['--rollout', 'r', '--kind', 'resumed', '--json', '[1,2]']],
  ['an invalid --json', ['--rollout', 'r', '--kind', 'resumed', '--json', '{nope']],
  ['a common-key collision', ['--rollout', 'r', '--kind', 'resumed', '--json', '{"ts":"2026-10-04T00:00:00Z"}']],
  ['a NaN value', ['--rollout', 'r', '--kind', 'resumed', '--json', '{"x":NaN}']],
  ['call-journal without status', ['--rollout', 'r', '--kind', 'call-journal', '--json', '{"runId":"w1"}']],
  ['call-journal with startTime as a string (it is the journal\'s epoch-ms integer)', ['--rollout', 'r', '--kind', 'call-journal', '--json', '{"runId":"w1","status":"running","startTime":"2026-10-04T09:23:00+11:00"}']],
  ['a traversal rollout slug', ['--rollout', '../x', '--kind', 'resumed']],
  ['a rollout slug with a slash', ['--rollout', 'a/b', '--kind', 'resumed']],
  ['an empty rollout slug', ['--rollout', '', '--kind', 'resumed']],
  ['`reviews` as the rollout', ['--rollout', 'reviews', '--kind', 'resumed']],
  ['`tunings` as the rollout', ['--rollout', 'tunings', '--kind', 'resumed']],
  ['`tunings` as a carried from', ['--rollout', 'r', '--task', 't', '--kind', 'carried', '--json', '{"from":"[[Tunings]]"}']],
  ['`reflections` as the rollout', ['--rollout', 'reflections', '--kind', 'resumed']],
  ['`reflections` as a carried from', ['--rollout', 'r', '--task', 't', '--kind', 'carried', '--json', '{"from":"[[Reflections]]"}']],
  ['a tuning with a task', ['--rollout', 'r', '--task', 't', '--kind', 'tuning', '--json', JSON.stringify({ id: 't1', repo: 'o/r', window: { since: '2026-10-04T00:00:00.000Z', until: '2026-10-04T10:00:00.000Z' }, scores: { throughput: 1, runningHours: 2, merges: 2, tokensPerMerge: null, setAsideRate: 0, conflictRate: 0, quotaStalls: 0, handsOffRate: 1, quality: null, reviewChurn: null }, applied: [] })]],
  ['a traversal task slug', ['--rollout', 'r', '--task', '../x', '--kind', 'ready']],
  ['no rollout for a rollout kind', ['--kind', 'resumed']],
  ['a line over 16 KiB', ['--rollout', 'r', '--kind', 'quota-stall', '--json', JSON.stringify({ detail: 'x'.repeat(17000) })]],
  // take-out (p39-14, ADR 0070 d5): a dependant's line carries `with` and none of the task's own three fields; any other
  // cause carries all three and no `with`.
  ['take-out: a dependant with a stage', ['--rollout', 'r', '--task', 'd', '--kind', 'take-out', '--json', JSON.stringify({ cause: 'dependant', fingerprint: 'abcdef012345', with: 't', stage: 'plan' })]],
  ['take-out: a dependant without `with`', ['--rollout', 'r', '--task', 'd', '--kind', 'take-out', '--json', JSON.stringify({ cause: 'dependant', fingerprint: 'abcdef012345' })]],
  ['take-out: spent without a stage', ['--rollout', 'r', '--task', 't', '--kind', 'take-out', '--json', JSON.stringify({ cause: 'spent', fingerprint: 'abcdef012345', overtimeUsed: 3, overtimeBudget: 3 })]],
  ['take-out: `with` on a spent line', ['--rollout', 'r', '--task', 't', '--kind', 'take-out', '--json', JSON.stringify({ cause: 'spent', fingerprint: 'abcdef012345', stage: 'review', overtimeUsed: 3, overtimeBudget: 3, with: 'x' })]],
  ['take-out: an unknown cause', ['--rollout', 'r', '--task', 't', '--kind', 'take-out', '--json', JSON.stringify({ cause: 'deferred', fingerprint: 'abcdef012345', stage: 'review', overtimeUsed: 3, overtimeBudget: 3 })]],
  // auto-close (p60-1, ADR 0086): task-scoped, its run an int >= 1, its by a list.
  ['auto-close without a task', ['--rollout', 'r', '--kind', 'auto-close', '--json', JSON.stringify({ fingerprint: 'abcdef012345', run: 1, by: ['#422'] })]],
  ['auto-close with run 0', ['--rollout', 'r', '--task', 't', '--kind', 'auto-close', '--json', JSON.stringify({ fingerprint: 'abcdef012345', run: 0, by: ['#422'] })]],
  ['auto-close with by not a list', ['--rollout', 'r', '--task', 't', '--kind', 'auto-close', '--json', JSON.stringify({ fingerprint: 'abcdef012345', run: 1, by: '#422' })]],
  ['auto-retry: an Overtime raise of no round cap', ['--rollout', 'r', '--task', 't', '--kind', 'auto-retry', '--json', JSON.stringify({ stage: 'review', setAsideAt: 'run', retryClass: 'agent', used: 2, budget: 2, overtime: 1, overtimeBudget: 3, raiseField: 'parallel_ceiling', raiseTo: 5 })]],
  // auto-retry (p16-4): its stage is a block's, never a gate (a sign-off is no retry); stage and a budget >= 1 required.
  ['auto-retry at stage gate', ['--rollout', 'r', '--task', 't', '--kind', 'auto-retry', '--json', JSON.stringify({ stage: 'gate', setAsideAt: 'run', retryClass: 'agent', used: 1, budget: 2 })]],
  ['auto-retry without a stage', ['--rollout', 'r', '--task', 't', '--kind', 'auto-retry', '--json', JSON.stringify({ setAsideAt: 'run', retryClass: 'agent', used: 1, budget: 2 })]],
  ['auto-retry with budget 0 (auto_retries: 0 retries nothing)', ['--rollout', 'r', '--task', 't', '--kind', 'auto-retry', '--json', JSON.stringify({ stage: 'plan', setAsideAt: 'run', retryClass: 'agent', used: 1, budget: 0 })]],
  ['auto-retry set aside at a gate', ['--rollout', 'r', '--task', 't', '--kind', 'auto-retry', '--json', JSON.stringify({ stage: 'plan', setAsideAt: 'gate', retryClass: 'agent', used: 1, budget: 2 })]],
  ['auto-retry without a task', ['--rollout', 'r', '--kind', 'auto-retry', '--json', JSON.stringify({ stage: 'plan', setAsideAt: 'run', retryClass: 'agent', used: 1, budget: 2 })]],
  // The human acts (p21-2): each enum is closed, and each kind is task-scoped.
  ['answer-recorded with a bad answerKind', ['--rollout', 'r', '--task', 't', '--kind', 'answer-recorded', '--json', JSON.stringify({ answerKind: 'needs you' })]],
  ['answer-recorded with `ask` in place of answerKind', ['--rollout', 'r', '--task', 't', '--kind', 'answer-recorded', '--json', JSON.stringify({ ask: 'needs-you' })]],
  ['answer-recorded with a bad form', ['--rollout', 'r', '--task', 't', '--kind', 'answer-recorded', '--json', JSON.stringify({ answerKind: 'decision', form: 'awaiting repair' })]],
  ['answer-recorded with a raise that is no round cap', ['--rollout', 'r', '--task', 't', '--kind', 'answer-recorded', '--json', JSON.stringify({ answerKind: 'decision', raise: 'parallel_ceiling' })]],
  ['answer-recorded with pr not a bool', ['--rollout', 'r', '--task', 't', '--kind', 'answer-recorded', '--json', JSON.stringify({ answerKind: 'decision', pr: 'https://github.com/o/r/pull/7' })]],
  ['answer-recorded without a task', ['--rollout', 'r', '--kind', 'answer-recorded', '--json', JSON.stringify({ answerKind: 'decision' })]],
  ['gate-signed with standing not a bool', ['--rollout', 'r', '--task', 't', '--kind', 'gate-signed', '--json', JSON.stringify({ standing: 'no', gates: 1 })]],
  ['gate-signed with gates 0', ['--rollout', 'r', '--task', 't', '--kind', 'gate-signed', '--json', JSON.stringify({ standing: false, gates: 0 })]],
  // p60-2: `by` names Chorus's Upkeep signing for him, and nothing else
  ['gate-signed with a by other than upkeep', ['--rollout', 'r', '--task', 't', '--kind', 'gate-signed', '--json', JSON.stringify({ standing: false, gates: 1, by: 'lachy' })]],
  ['handed-back with a bad via', ['--rollout', 'r', '--task', 't', '--kind', 'handed-back', '--json', JSON.stringify({ via: 'lead', arm: 'run' })]],
  ['handed-back with a bad arm', ['--rollout', 'r', '--task', 't', '--kind', 'handed-back', '--json', JSON.stringify({ via: 'retry', arm: 'gate' })]],
  ['race-decided with a bad mark', ['--rollout', 'r', '--task', 't', '--kind', 'race-decided', '--json', JSON.stringify({ mark: 'race', by: 'resume' })]],
  ['race-decided with a bad by', ['--rollout', 'r', '--task', 't', '--kind', 'race-decided', '--json', JSON.stringify({ mark: 'RACE', by: 'mark-done' })]],
  // review-verdict (p21-3): one judged master-review round, task-scoped, its counts consistent.
  ['review-verdict without a task', ['--rollout', 'r', '--kind', 'review-verdict', '--json', JSON.stringify({ round: 1, verdict: 'changes', findings: 3, original: 2, regression: 0, digest: 'abcdef0123456789' })]],
  ['review-verdict without a digest', ['--rollout', 'r', '--task', 't', '--kind', 'review-verdict', '--json', JSON.stringify({ round: 1, verdict: 'changes', findings: 3, original: 2, regression: 0 })]],
  ['review-verdict with a verdict outside approve | changes', ['--rollout', 'r', '--task', 't', '--kind', 'review-verdict', '--json', JSON.stringify({ round: 1, verdict: 'reject', findings: 0, original: 0, regression: 0, digest: 'abcdef0123456789' })]],
  ['review-verdict at round 0', ['--rollout', 'r', '--task', 't', '--kind', 'review-verdict', '--json', JSON.stringify({ round: 0, verdict: 'approve', findings: 0, original: 0, regression: 0, digest: 'abcdef0123456789' })]],
  ['review-verdict with original + regression over findings', ['--rollout', 'r', '--task', 't', '--kind', 'review-verdict', '--json', JSON.stringify({ round: 2, verdict: 'changes', findings: 2, original: 2, regression: 1, digest: 'abcdef0123456789' })]],
  // The night record (p28-2): morning a UTC Z stamp, history an int >= 0, usualMinutes an int >= 1, a task on the T kinds.
  ['away-night with a naive morning', ['--rollout', 'r', '--kind', 'away-night', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00' })]],
  ['away-night with an offset morning (a UTC Z stamp only)', ['--rollout', 'r', '--kind', 'away-night', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00+11:00' })]],
  ['away-night without a morning', ['--rollout', 'r', '--kind', 'away-night']],
  ['last-start-held without a task', ['--rollout', 'r', '--kind', 'last-start-held', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00Z', scope: 'cross-cutting', history: 3, usualMinutes: 110 })]],
  ['last-start-held with a negative history', ['--rollout', 'r', '--task', 't', '--kind', 'last-start-held', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00Z', scope: 'cross-cutting', history: -1 })]],
  ['last-start-held with usualMinutes 0', ['--rollout', 'r', '--task', 't', '--kind', 'last-start-held', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00Z', scope: 'cross-cutting', history: 3, usualMinutes: 0 })]],
  ['last-start-held without a scope', ['--rollout', 'r', '--task', 't', '--kind', 'last-start-held', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00Z', history: 0 })]],
  ['ran-past-morning without a task', ['--rollout', 'r', '--kind', 'ran-past-morning', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00Z', slotTakenAt: '2026-10-03T07:30:00.000Z', scope: 'single-file', history: 3 })]],
  ['ran-past-morning with a naive slotTakenAt', ['--rollout', 'r', '--task', 't', '--kind', 'ran-past-morning', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00Z', slotTakenAt: '2026-10-03T07:30:00', scope: 'single-file', history: 3 })]],
  ['ran-past-morning with usualMinutes 0', ['--rollout', 'r', '--task', 't', '--kind', 'ran-past-morning', '--json', JSON.stringify({ morning: '2026-10-03T09:00:00Z', slotTakenAt: '2026-10-03T07:30:00.000Z', scope: 'single-file', history: 3, usualMinutes: 0 })]],
]

for (const [name, args] of REFUSALS) {
  test(`refused with exit 2, one line, nothing written: ${name}`, (t) => {
    const home = tmpHome(t)
    const r = cli(home, ['emit', ...args], { env: EV(home) })
    assert.equal(r.status, 2, `stderr: ${r.stderr}`)
    assert.equal(r.stdout, '')
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, 'one prefixed line on stderr')
    assert.deepEqual(listing(ev(home)), [], 'no file created')
  })
}

test('idle-slots (p28-1): a hold-trickle reason is accepted; an unknown reason is still refused', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-trickle', free: 3, settings: SETTINGS })], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.equal(l.reason, 'hold-trickle')
  assert.equal(l.free, 3)
  const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'trickle', free: 3, settings: SETTINGS })], { env: EV(home) })
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /^run_record: refused: \S.*\n$/)
})

test('idle-slots (p29-8): a hold-away-cap reason is accepted; an unknown reason is still refused', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-away-cap', free: 2, settings: SETTINGS })], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.equal(l.reason, 'hold-away-cap')
  const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-away', free: 2, settings: SETTINGS })], { env: EV(home) })
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /^run_record: refused: \S.*\n$/)
})

test('idle-slots (p30-3): a hold-pr reason (a row waits on a hold_until PR) is accepted; hold-until is refused', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-pr', free: 2, settings: SETTINGS })], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.equal(l.reason, 'hold-pr')
  assert.equal(l.free, 2)
  const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-until', free: 2, settings: SETTINGS })], { env: EV(home) })
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /^run_record: refused: \S.*\n$/)
})

test('slot-taken (p29-8): the cap in force is accepted; a malformed cap is refused, nothing written', (t) => {
  const home = tmpHome(t)
  const cap = { away: true, n: 4, file: 'fresh' }
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'slot-taken', '--json', JSON.stringify({ settings: SETTINGS, start: 'start', cap })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--task', 't2', '--kind', 'slot-taken', '--json',
    JSON.stringify({ settings: SETTINGS, start: 'restart', cap: { away: false, n: 2, file: 'missing' } })], { env: EV(home) })
  const [a, b] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(a.cap, cap)
  assert.deepEqual(b.cap, { away: false, n: 2, file: 'missing' })
  const BAD = [
    ['cap not an object', 4],
    ['n 0', { away: true, n: 0, file: 'fresh' }],
    ['n true', { away: true, n: true, file: 'fresh' }],
    ['n 2.5', { away: true, n: 2.5, file: 'fresh' }],
    ['away "yes"', { away: 'yes', n: 4, file: 'fresh' }],
    ['file "other"', { away: true, n: 4, file: 'other' }],
    ['a missing n', { away: true, file: 'fresh' }],
    ['an extra key', { away: true, n: 4, file: 'fresh', trickle: 2 }],
  ]
  for (const [label, bad] of BAD) {
    const r = cli(home, ['emit', '--rollout', 'r', '--task', 't', '--kind', 'slot-taken', '--json', JSON.stringify({ settings: SETTINGS, cap: bad })], { env: EV(home) })
    assert.equal(r.status, 2, `${label}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*cap.*\n$/, label)
  }
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, 2, 'no refused line was written')
})

test('p36-7: idle-slots hold-quota and a slot-taken cap set by the Capacity (by: capacity) are accepted; by other is refused', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-quota', free: 3, settings: SETTINGS })], { env: EV(home) })
  const cap = { away: false, n: 5, file: 'missing', by: 'capacity' }
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'slot-taken', '--json', JSON.stringify({ settings: SETTINGS, start: 'start', cap })], { env: EV(home) })
  const [a, b] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([a.kind, a.reason, b.cap], ['idle-slots', 'hold-quota', cap])
  const r = cli(home, ['emit', '--rollout', 'r', '--task', 't2', '--kind', 'slot-taken', '--json',
    JSON.stringify({ settings: SETTINGS, cap: { ...cap, by: 'other' } })], { env: EV(home) })
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /^run_record: refused: \S.*cap.*\n$/)
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, 2, 'the refused line was not written')
})

test('p53-2: slot-taken\'s cap carries the budget and the Weight, slot-freed a peak; each refused out of its shape', (t) => {
  const home = tmpHome(t)
  const capA = { away: false, n: 5, file: 'fresh', by: 'capacity', budget: { mem_gb: 12, cores: 8 }, weight: { mem_gb: 3, cores: 2 } }
  const capB = { away: true, n: 4, file: 'fresh', weight: { mem_gb: 3, cores: 2 } }
  const GOOD = [['ta', 'slot-taken', { settings: SETTINGS, start: 'start', cap: capA }],
    ['tb', 'slot-taken', { settings: SETTINGS, start: 'start', cap: capB }],
    ['ta', 'slot-freed', { outcome: 'ready', peak: { mem_gb: 3.1, cores: 2.4 } }],
    ['tb', 'slot-freed', { outcome: 'set-aside', peak: { mem_gb: 0, cores: 0 } }]]
  for (const [task, kind, fields] of GOOD) emitOk(home, ['--rollout', 'r', '--task', task, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
  const got = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(got.map((l) => l.cap ?? l.peak), [capA, capB, GOOD[2][2].peak, GOOD[3][2].peak], 'each line reads back as written')
  const BAD = [
    ['budget mem_gb 0', 'slot-taken', 'cap', { ...capA, budget: { mem_gb: 0, cores: 8 } }],
    ['weight with no cores', 'slot-taken', 'cap', { ...capB, weight: { mem_gb: 3 } }],
    ['budget with an extra key', 'slot-taken', 'cap', { ...capA, budget: { mem_gb: 12, cores: 8, x: 1 } }],
    ['weight mem_gb a string', 'slot-taken', 'cap', { ...capB, weight: { mem_gb: '3', cores: 2 } }],
    ['peak mem_gb -1', 'slot-freed', 'peak', { mem_gb: -1, cores: 1 }],
    ['peak mem_gb true', 'slot-freed', 'peak', { mem_gb: true, cores: 1 }],
    ['peak with an extra key', 'slot-freed', 'peak', { mem_gb: 1, cores: 1, since: 'x' }],
    ['peak a list', 'slot-freed', 'peak', [1, 1]],
  ]
  for (const [label, kind, key, value] of BAD) {
    const fields = kind === 'slot-taken' ? { settings: SETTINGS, cap: value } : { outcome: 'ready', peak: value }
    const r = cli(home, ['emit', '--rollout', 'r', '--task', 't', '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${label}: ${r.stderr}`)
    assert.match(r.stderr, new RegExp(`^run_record: refused: \\S.*${key}.*\\n$`), label)
  }
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, GOOD.length, 'no refused line was written')
  // A NaN, which the CLI's JSON never carries, through the API's check
  const nan = api(home, `try:
    m.check("r", "slot-freed", "t", {"outcome": "ready", "peak": {"mem_gb": float("nan"), "cores": 1}})
    print(json.dumps("accepted"))
except m.Refused as e:
    print(json.dumps(str(e)))`)
  assert.equal(nan.status, 0, nan.stderr)
  assert.match(JSON.parse(nan.stdout), /^slot-freed: peak must be /)
})

test('p53-4: slot-taken\'s cap carries max, idle-slots a bound (p57-5: and a count bound fits), suite lines a runningWeight; each refused out of its shape', (t) => {
  const home = tmpHome(t)
  const cap = { away: false, n: 4, file: 'fresh', by: 'capacity', budget: { mem_gb: 12, cores: 16 }, weight: { mem_gb: 16, cores: 2 }, max: 8 }
  const STARTED = { suite: 's-0123456789abcdef', by: 'integration', runner: 'lead', sha: 'a'.repeat(40), dirty: false, running: 2, runningWeight: { mem_gb: 12, cores: 5 } }
  const ENDED = { suite: 's-0123456789abcdef', by: 'integration', runner: 'lead', outcome: 'green', seconds: 3, runningWeight: { mem_gb: 0, cores: 0 } }
  const GOOD = [['ta', 'slot-taken', { settings: SETTINGS, start: 'start', cap }],
    [null, 'idle-slots', { reason: 'hold-trickle', free: 2, settings: SETTINGS, bound: 'memory and cores' }],
    [null, 'idle-slots', { reason: 'hold-away-cap', free: 1, settings: SETTINGS, bound: 'count' }],
    [null, 'idle-slots', { reason: 'hold-away-cap', free: 1, settings: SETTINGS, bound: 'count', fits: true }],
    [null, 'idle-slots', { reason: 'hold-trickle', free: 1, settings: SETTINGS, bound: 'count', fits: false }],
    ['ta', 'suite-started', STARTED], ['ta', 'suite-ended', ENDED]]
  for (const [task, kind, fields] of GOOD) {
    emitOk(home, ['--rollout', 'r', ...(task ? ['--task', task] : []), '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
  }
  const got = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(got.map((l) => l.cap ?? (l.bound && [l.bound, l.fits]) ?? l.runningWeight),
    [cap, ['memory and cores', undefined], ['count', undefined], ['count', true], ['count', false], STARTED.runningWeight,
      ENDED.runningWeight], 'each line reads back as written')
  const BAD = [
    ['max 0', 'ta', 'slot-taken', 'cap', { settings: SETTINGS, cap: { ...cap, max: 0 } }],
    ['max a string', 'ta', 'slot-taken', 'cap', { settings: SETTINGS, cap: { ...cap, max: '8' } }],
    ['bound weight', null, 'idle-slots', 'bound', { reason: 'hold-trickle', free: 2, settings: SETTINGS, bound: 'weight' }],
    ['fits a string', null, 'idle-slots', 'fits', { reason: 'hold-trickle', free: 2, settings: SETTINGS, bound: 'count', fits: 'yes' }],
    ['runningWeight without cores', 'ta', 'suite-started', 'runningWeight', { ...STARTED, runningWeight: { mem_gb: 3 } }],
    ['runningWeight negative', 'ta', 'suite-ended', 'runningWeight', { ...ENDED, runningWeight: { mem_gb: -1, cores: 0 } }],
  ]
  for (const [label, task, kind, key, fields] of BAD) {
    const r = cli(home, ['emit', '--rollout', 'r', ...(task ? ['--task', task] : []), '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${label}: ${r.stderr}`)
    assert.match(r.stderr, new RegExp(`^run_record: refused: \\S.*${key}.*\\n$`), label)
  }
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, GOOD.length, 'no refused line was written')
})

test('idle-slots (p28-2): a hold-last-start reason is accepted', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-last-start', free: 3, settings: SETTINGS })], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([l.kind, l.reason, l.free], ['idle-slots', 'hold-last-start', 3])
})

test('idle-slots (P41-3): a hold-surface reason (a surface wait) is accepted', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-surface', free: 2, settings: SETTINGS })], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([l.kind, l.reason, l.free], ['idle-slots', 'hold-surface', 2])
})

test('the night record (p28-2): away-night, last-start-held and ran-past-morning land in <rollout>.jsonl as v 1', (t) => {
  const home = tmpHome(t)
  const emit = (task, kind, f) => emitOk(home, ['--rollout', 'r', ...(task ? ['--task', task] : []), '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  emit(null, 'away-night', { morning: '2026-10-03T09:00:00Z' })
  emit('c1', 'last-start-held', { morning: '2026-10-03T09:00:00Z', scope: 'cross-cutting', history: 3, usualMinutes: 110 })
  emit('r1', 'last-start-held', { morning: '2026-10-03T09:00:00Z', scope: 'read-only', history: 0 })
  emit('s1', 'ran-past-morning', { morning: '2026-10-03T09:00:00Z', slotTakenAt: '2026-10-03T07:30:00.000Z', scope: 'single-file', history: 3, usualMinutes: 25 })
  emit('u1', 'ran-past-morning', { morning: '2026-10-03T09:00:00Z', slotTakenAt: '2026-10-03T06:00:00Z', scope: 'unscoped', history: 2 })
  const all = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(all.map((l) => [l.v, l.rollout, l.task, l.kind, l.morning]), [
    [1, 'r', null, 'away-night', '2026-10-03T09:00:00Z'], [1, 'r', 'c1', 'last-start-held', '2026-10-03T09:00:00Z'],
    [1, 'r', 'r1', 'last-start-held', '2026-10-03T09:00:00Z'], [1, 'r', 's1', 'ran-past-morning', '2026-10-03T09:00:00Z'],
    [1, 'r', 'u1', 'ran-past-morning', '2026-10-03T09:00:00Z']])
  assert.deepEqual([all[1].scope, all[1].history, all[1].usualMinutes, 'usualMinutes' in all[2]], ['cross-cutting', 3, 110, false])
  assert.deepEqual([all[3].slotTakenAt, all[3].usualMinutes, all[4].history], ['2026-10-03T07:30:00.000Z', 25, 2])
})

test('idle-slots hold-heat and completion-verify heat (p31-4, the Heat hold) are accepted; an unknown value is still refused', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'hold-heat', free: 3, settings: SETTINGS })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'completion-verify', '--json',
    JSON.stringify({ result: 'heat', rc: 'heat', sha: 'a'.repeat(40), attempt: 1 })], { env: EV(home) })
  const ls = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([ls[0].reason, ls[0].free, ls[1].result, ls[1].rc], ['hold-heat', 3, 'heat', 'heat'])
  for (const [kind, json] of [['idle-slots', { reason: 'heat', free: 3, settings: SETTINGS }],
    ['completion-verify', { result: 'hot', rc: 'heat', sha: 'a'.repeat(40), attempt: 1 }]]) {
    const r = cli(home, ['emit', '--rollout', 'r', '--kind', kind, '--json', JSON.stringify(json)], { env: EV(home) })
    assert.equal(r.status, 2, `${kind}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/)
  }
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, 2, 'the refused emits wrote nothing')
})

test('auto-retry (p16-4): a valid emit, and a quota retry with used 0 and its quotaRetries', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'auto-retry', '--json',
    JSON.stringify({ stage: 'review', setAsideAt: 'run', retryClass: 'agent', used: 1, budget: 2, fingerprint: 'abcdef012345', reviewRounds: 4 })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'auto-retry', '--json',
    JSON.stringify({ stage: 'integrate', setAsideAt: 'integration', retryClass: 'quota', used: 0, budget: 2, quotaRetries: 1 })], { env: EV(home) })
  const [a, b] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([a.kind, a.task, a.stage, a.used, a.budget, a.reviewRounds, a.fingerprint], ['auto-retry', 't', 'review', 1, 2, 4, 'abcdef012345'])
  assert.deepEqual([b.retryClass, b.used, b.quotaRetries, b.setAsideAt], ['quota', 0, 1, 'integration'])
})

test('auto-retry\'s Overtime fields and take-out (p39-14, ADR 0070): an Overtime retry, a task\'s take-out and its dependant\'s land', (t) => {
  const home = tmpHome(t)
  const emit = (task, kind, fields) => emitOk(home, ['--rollout', 'r', '--task', task, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
  emit('t', 'auto-retry', { stage: 'review', setAsideAt: 'run', retryClass: 'agent', used: 2, budget: 2, fingerprint: 'abcdef012345',
    reviewRounds: 5, overtime: 1, overtimeBudget: 3, raiseField: 'max_review_rounds', raiseTo: 5 })
  emit('t', 'take-out', { cause: 'spent', fingerprint: 'abcdef012345', stage: 'review', overtimeUsed: 3, overtimeBudget: 3,
    pr: 'https://github.com/o/r/pull/5', why: 'Round 4: the migration still misses the rollback' })
  emit('d', 'take-out', { cause: 'dependant', fingerprint: 'abcdef012345', with: 't' })
  const [a, b, c] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([a.overtime, a.overtimeBudget, a.raiseField, a.raiseTo], [1, 3, 'max_review_rounds', 5])
  assert.deepEqual([b.kind, b.task, b.cause, b.stage, b.overtimeUsed], ['take-out', 't', 'spent', 'review', 3])
  assert.deepEqual([c.task, c.cause, c.with, c.fingerprint, c.stage], ['d', 'dependant', 't', 'abcdef012345', undefined])
})

test('auto-close (p60-1, ADR 0086): the engine\'s close lands with its fields', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'auto-close', '--json',
    JSON.stringify({ fingerprint: 'abcdef012345', run: 2, by: ['#422', '#430'], dependants: 1 })], { env: EV(home) })
  const [a] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([a.kind, a.task, a.fingerprint, a.run, a.by, a.dependants], ['auto-close', 't', 'abcdef012345', 2, ['#422', '#430'], 1])
})

test('the human acts (p21-2): answer-recorded, gate-signed, handed-back and race-decided land with their fields', (t) => {
  const home = tmpHome(t)
  const emit = (kind, f) => emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  emit('answer-recorded', { answerKind: 'needs-you', form: 'hand-back', pr: false })
  emit('answer-recorded', { answerKind: 'decision', form: 'awaiting-repair', raise: 'max_review_rounds', pr: true })
  emit('answer-recorded', { answerKind: 'decision' })
  emit('gate-signed', { standing: false, gates: 2 })
  emit('gate-signed', { standing: true, gates: 1 })
  emit('gate-signed', { standing: false, gates: 1, by: 'upkeep' })
  for (const via of ['answer', 'descope', 'retry']) emit('handed-back', { via, arm: 'run' })
  emit('handed-back', { via: 'retry', arm: 'integration' })
  emit('race-decided', { mark: 'RACE', by: 'resume' })
  emit('race-decided', { mark: 'UNVERIFIED', by: 'hand-back' })
  emit('race-decided', { mark: 'RACE', by: 'auto-retry' })
  const all = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(all.map((l) => [l.kind, l.task, l.v]), [
    ['answer-recorded', 't', 1], ['answer-recorded', 't', 1], ['answer-recorded', 't', 1], ['gate-signed', 't', 1], ['gate-signed', 't', 1],
    ['gate-signed', 't', 1], ['handed-back', 't', 1], ['handed-back', 't', 1], ['handed-back', 't', 1], ['handed-back', 't', 1],
    ['race-decided', 't', 1], ['race-decided', 't', 1], ['race-decided', 't', 1]])
  assert.deepEqual([all[1].answerKind, all[1].form, all[1].raise, all[1].pr], ['decision', 'awaiting-repair', 'max_review_rounds', true])
  assert.deepEqual([all[3].standing, all[3].gates, all[3].by, all[4].standing], [false, 2, undefined, true])
  assert.deepEqual([all[5].standing, all[5].gates, all[5].by], [false, 1, 'upkeep'], 'p60-2: Upkeep\'s signing for him')
  assert.deepEqual(all.slice(6, 10).map((l) => [l.via, l.arm]), [['answer', 'run'], ['descope', 'run'], ['retry', 'run'], ['retry', 'integration']])
  assert.deepEqual(all.slice(10).map((l) => [l.mark, l.by]), [['RACE', 'resume'], ['UNVERIFIED', 'hand-back'], ['RACE', 'auto-retry']])
})

test('p64-8 (ADR 0088 d5, d6): suite-ended carries a selection and check-red lands; each refused out of its shape', (t) => {
  const home = tmpHome(t)
  const ENDED = { suite: 's-0123456789abcdef', by: 'task', runner: 'agent', outcome: 'green', seconds: 3 }
  const SEL = { reach: 'mac', files: 3, predicted: 120.5, hubs: ['skills/a.py'] }
  const RED = { repo: 'o/r', pr: 5, sha: 'a'.repeat(40), failing: ['tests/a.test.sh'] }
  const GOOD = [['suite-ended', { ...ENDED, selection: SEL }],
    ['suite-ended', { ...ENDED, selection: { reach: 'wide', files: 0, predicted: null } }],
    ['check-red', RED], ['check-red', { ...RED, runs: [7, 8] }]]
  for (const [kind, fields] of GOOD) {
    emitOk(home, ['--rollout', 'r', '--task', 'ta', '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
  }
  assert.deepEqual(lines(path.join(ev(home), 'r.jsonl')).map((l) => l.selection ?? [l.sha, l.runs]),
    [SEL, { reach: 'wide', files: 0, predicted: null }, [RED.sha, undefined], [RED.sha, [7, 8]]], 'each line reads back as written')
  const { pr: _pr, ...noPr } = RED
  const BAD = [
    ['reach wild', 'suite-ended', 'selection', { ...ENDED, selection: { ...SEL, reach: 'wild' } }],
    ['files negative', 'suite-ended', 'selection', { ...ENDED, selection: { ...SEL, files: -1 } }],
    ['9 hubs', 'suite-ended', 'selection', { ...ENDED, selection: { ...SEL, hubs: Array.from({ length: 9 }, (_, i) => `h${i}`) } }],
    ['a short sha', 'check-red', 'sha', { ...RED, sha: 'abcdef0' }],
    ['51 failing', 'check-red', 'failing', { ...RED, failing: Array.from({ length: 51 }, (_, i) => `t${i}`) }],
    ['no pr', 'check-red', 'pr', noPr],
  ]
  for (const [label, kind, key, fields] of BAD) {
    const r = cli(home, ['emit', '--rollout', 'r', '--task', 'ta', '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${label}: ${r.stderr}`)
    assert.match(r.stderr, new RegExp(`^run_record: refused: \\S.*${key}.*\\n$`), label)
  }
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, GOOD.length, 'no refused line was written')
})

test('flake and suite-timeout (p29-9, ADR 0050/0051): valid emits, with and without their optional fields', (t) => {
  const home = tmpHome(t)
  const emit = (kind, f) => emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  for (const site of ['task', 'integrate', 'integration', 'race']) {
    emit('flake', { test: 'tests/test_x.py::test_a', repo: 'o/r', sha: 'abcdef0123456789', site })
  }
  emit('flake', { test: 'tests/test_x.py::test_a', repo: 'o/r', sha: 'abcdef0', site: 'task', followup: 'proj-followup-flake-0123456789', count: 2 })
  for (const run of ['first', 'named', 'confirm']) emit('suite-timeout', { site: 'integration', run, seconds: 1800 })
  emit('suite-timeout', { site: 'race', run: 'first', seconds: 1, sha: 'abcdef0' })
  const all = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(all.map((l) => [l.kind, l.task, l.v]), [...Array(5).fill(['flake', 't', 1]), ...Array(4).fill(['suite-timeout', 't', 1])])
  assert.deepEqual(all.slice(0, 4).map((l) => l.site), ['task', 'integrate', 'integration', 'race'])
  assert.deepEqual([all[4].followup, all[4].count, all[4].test, all[4].repo], ['proj-followup-flake-0123456789', 2, 'tests/test_x.py::test_a', 'o/r'])
  assert.deepEqual(all.slice(5).map((l) => [l.site, l.run, l.seconds]), [['integration', 'first', 1800], ['integration', 'named', 1800], ['integration', 'confirm', 1800], ['race', 'first', 1]])
  assert.equal(all[8].sha, 'abcdef0')
})

test('flake and suite-timeout refuse a bad enum, a missing field and a missing task: exit 2, nothing written', (t) => {
  const home = tmpHome(t)
  const F = { test: 'tests/test_x.py::test_a', repo: 'o/r', sha: 'abcdef0', site: 'task' }
  const S = { site: 'integration', run: 'first', seconds: 60 }
  const drop = (o, k) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k))
  for (const [kind, f, task] of [
    ['flake', { ...F, site: 'lead' }, 't'], ['flake', { ...F, count: 0 }, 't'], ['flake', { ...F, count: 'two' }, 't'],
    ...['test', 'repo', 'sha', 'site'].map((k) => ['flake', drop(F, k), 't']), ['flake', F, null],
    ['suite-timeout', { ...S, site: 'task' }, 't'], ['suite-timeout', { ...S, run: 'second' }, 't'], ['suite-timeout', { ...S, seconds: 0 }, 't'],
    ...['site', 'run', 'seconds'].map((k) => ['suite-timeout', drop(S, k), 't']), ['suite-timeout', S, null],
  ]) {
    const r = cli(home, ['emit', '--rollout', 'r', ...(task ? ['--task', task] : []), '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
    assert.equal(r.status, 2, `${kind} ${JSON.stringify(f)}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/)
  }
  assert.ok(!fs.existsSync(path.join(ev(home), 'r.jsonl')), 'nothing written')
})

test('unknown extra keys are allowed beside the kind fields', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'ready', '--json', '{"pr":"https://github.com/o/r/pull/7","harness":"codex","extra":1}'], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.equal(l.harness, 'codex')
  assert.equal(l.extra, 1)
})

// ---- 4. best-effort writes -----------------------------------------------------------------------------------

function warnsNothingWritten(home, env, what) {
  const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'resumed'], { env })
  assert.equal(r.status, 0, `${what}: ${r.stderr}`)
  assert.equal(r.stdout, '')
  assert.match(r.stderr, /^run_record: warning: cannot write .*\n$/, what)
}

test('the events dir under a regular file (ENOTDIR) warns and exits 0', (t) => {
  const home = tmpHome(t)
  fs.writeFileSync(path.join(home, 'file'), '')
  warnsNothingWritten(home, { THREAD_EVENTS_DIR: `${home}/file/events` }, 'ENOTDIR')
  assert.equal(fs.readFileSync(path.join(home, 'file'), 'utf8'), '')
})

test('an unwritable parent (chmod 0500) warns and exits 0', { skip: process.getuid?.() === 0 && 'root ignores modes' }, (t) => {
  const home = tmpHome(t, (h) => fs.chmodSync(path.join(h, 'locked'), 0o700))
  fs.mkdirSync(path.join(home, 'locked'), { mode: 0o500 })
  fs.chmodSync(path.join(home, 'locked'), 0o500)
  warnsNothingWritten(home, { THREAD_EVENTS_DIR: `${home}/locked/events` }, 'EACCES')
  assert.deepEqual(listing(path.join(home, 'locked')), [])
})

test('a dangling-symlink events dir warns and never falls back elsewhere', (t) => {
  const home = tmpHome(t)
  fs.symlinkSync(path.join(home, 'gone'), path.join(home, 'link'))
  warnsNothingWritten(home, { THREAD_EVENTS_DIR: `${home}/link`, XDG_STATE_HOME: `${home}/xdg` }, 'dangling')
  assert.deepEqual(listing(home), ['link'], 'no target created, no XDG or HOME fallback')
})

// ---- 5. concurrency ------------------------------------------------------------------------------------------

function run(cmd, args, env, cwd) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { env, cwd, stdio: ['ignore', 'pipe', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => { err += d })
    p.on('close', (code) => resolve({ code, err }))
  })
}

test('concurrent emitters (4 importers x 300, 2 CLI loops) leave every line whole', async (t) => {
  const home = tmpHome(t)
  const env = baseEnv(home, EV(home))
  const worker = `${LOAD}
pad = "x" * 3000
for i in range(300):
    assert m.emit("conc", "quota-stall", fields={"detail": pad, "w": sys.argv[2], "i": i}, strict=True)`
  const loop = `for i in $(seq 1 25); do python3 -B "$1" emit --rollout conc --kind quota-stall --json "{\\"detail\\":\\"$(printf 'y%.0s' $(seq 1 3000))\\",\\"w\\":\\"$2\\",\\"i\\":$i}" || exit 1; done`
  const procs = [
    ...[0, 1, 2, 3].map((w) => run('python3', ['-B', '-c', worker, SCRIPT, `p${w}`], env, home)),
    ...[0, 1].map((w) => run('bash', ['-c', loop, 'loop', SCRIPT, `c${w}`], env, home)),
  ]
  for (const r of await Promise.all(procs)) assert.equal(r.code, 0, r.err)
  const raw = fs.readFileSync(path.join(ev(home), 'conc.jsonl'), 'utf8')
  assert.ok(raw.endsWith('\n'))
  const all = raw.split('\n').filter(Boolean).map((l) => JSON.parse(l))
  assert.equal(all.length, 4 * 300 + 2 * 25)
  for (const w of ['p0', 'p1', 'p2', 'p3']) assert.equal(all.filter((l) => l.w === w).length, 300, w)
  for (const w of ['c0', 'c1']) assert.equal(all.filter((l) => l.w === w).length, 25, w)
})

test('8 concurrent call-journal folders over overlapping runIds leave one line per runId', async (t) => {
  const home = tmpHome(t)
  const env = baseEnv(home, EV(home))
  // A stress check: every worker spins to a shared start instant, then folds the same runIds in the same
  // order, so the scans race head to head. It catches an unlocked fold only some of the time; the next test
  // is the deterministic check that the fold waits for the lock.
  const worker = `${LOAD}
import time
start = float(sys.argv[2])
while time.time() < start:
    pass
for i in range(40):
    for _ in range(2):
        assert m.emit("fold", "call-journal", fields={"runId": "w%02d" % i, "status": "completed", "tokens": 9}, strict=True)`
  const start = String(Date.now() / 1000 + 1.5)
  const res = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(() => run('python3', ['-B', '-c', worker, SCRIPT, start], env, home)))
  for (const r of res) assert.equal(r.code, 0, r.err)
  const all = lines(path.join(ev(home), 'fold.jsonl'))
  assert.equal(all.length, 40)
  assert.equal(new Set(all.map((l) => l.runId)).size, 40)
})

// A holder takes the flock; a fold of runId X starts and reaches the lock (its retry sleep is the signal; an
// unlocked fold never sleeps, so it finishes first and writes its line); the holder then appends a terminal X
// line and releases. A fold that waited for the lock re-scans, finds the terminal line and skips: 1 line.
test('a call-journal fold waits for the flock, then scans: a terminal line written meanwhile wins', async (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  fs.mkdirSync(ev(home))
  fs.writeFileSync(f, '')
  const terminal = JSON.stringify({ v: 1, ts: '2026-10-04T00:00:00.000Z', host: 'h', rollout: 'r', task: null, kind: 'call-journal', runId: 'X', status: 'completed' })
  const holder = spawn('python3', ['-B', '-c', [
    'import fcntl, sys',
    'fd = open(sys.argv[1], "a")',
    'fcntl.flock(fd, fcntl.LOCK_EX)',
    'print("held", flush=True)',
    'sys.stdin.readline()',
    'fd.write(sys.argv[2] + "\\n"); fd.flush()',
    'fcntl.flock(fd, fcntl.LOCK_UN)',
  ].join('\n'), f, terminal], { env: baseEnv(home), stdio: ['pipe', 'pipe', 'inherit'] })
  t.after(() => holder.kill())
  const holderDone = new Promise((resolve) => holder.on('close', resolve))
  await new Promise((resolve) => holder.stdout.once('data', resolve))
  const folder = spawn('python3', ['-B', '-c', `${LOAD}
real = m.time.sleep
said = []
def sleep(s):
    if not said:
        said.append(1)
        print("waiting", flush=True)
    real(s)
m.time.sleep = sleep
print(json.dumps(m.emit("r", "call-journal", fields={"runId": "X", "status": "running", "tokens": 1}, strict=True)))`, SCRIPT],
  { env: baseEnv(home, EV(home)), cwd: home, stdio: ['ignore', 'pipe', 'pipe'] })
  t.after(() => folder.kill())
  let out = ''
  let err = ''
  folder.stderr.on('data', (d) => { err += d })
  const folderDone = new Promise((resolve) => folder.on('close', resolve))
  // Release the holder once the fold is waiting on the lock, or once it has finished without waiting.
  await Promise.race([new Promise((resolve) => folder.stdout.on('data', (d) => { out += d; if (out.includes('waiting')) resolve() })), folderDone])
  holder.stdin.end('go\n')
  await holderDone
  const code = await folderDone
  assert.equal(code, 0, err)
  assert.equal(err, '')
  assert.match(out, /^waiting\ntrue\n$/, 'the fold waited on the lock, then returned True (skipped)')
  const all = lines(f)
  assert.equal(all.length, 1, 'only the holder\'s terminal line: the fold saw it after taking the lock')
  assert.equal(all[0].status, 'completed')
})

// ---- 6. shape ------------------------------------------------------------------------------------------------

test('common keys come first and in order, then the kind fields', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'slot-taken', '--json', JSON.stringify({ settings: SETTINGS, start: 'start' })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'idle-slots', '--json', JSON.stringify({ reason: 'queue-tail', free: 2, settings: SETTINGS })], { env: EV(home) })
  const raw = fs.readFileSync(path.join(ev(home), 'r.jsonl'), 'utf8').split('\n').filter(Boolean)
  const [a, b] = raw.map((l) => JSON.parse(l))
  assert.deepEqual(Object.keys(a), ['v', 'ts', 'host', 'rollout', 'task', 'kind', 'settings', 'start'])
  assert.deepEqual(Object.keys(b), ['v', 'ts', 'host', 'rollout', 'task', 'kind', 'reason', 'free', 'settings'])
  assert.equal(a.v, 1)
  assert.equal(a.task, 't')
  assert.equal(b.task, null)
  assert.match(a.host, /^[^.]+$/, 'the host is the first label only')
  assert.deepEqual(a.settings, SETTINGS)
  assert.ok(!raw[0].includes(': ') && !raw[0].includes(', '), 'compact separators')
})

test('review-round lands in reviews.jsonl with rollout and task null', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--kind', 'review-round', '--json', '{"repo":"thread-skill","head":"abc1234","digest":"d1","findings":3,"verdict":"changes"}'], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['reviews.jsonl'])
  const [l] = lines(path.join(ev(home), 'reviews.jsonl'))
  assert.equal(l.rollout, null)
  assert.equal(l.task, null)
  assert.equal(l.kind, 'review-round')
})

// ADR 0058: the doc's status, its branch, the diff size and the disposition counts are optional, checked when given.
// fresh-review ADR 0001 adds unconfirmed beside them: filed and unconfirmed never share a finding, so
// filed + unconfirmed <= findings when findings is given (for that check alone, an absent count reads as 0).
test('review-round (ADR 0058, fresh-review ADR 0001): status, branch, size and disposition counts are accepted; bad values are refused', (t) => {
  const home = tmpHome(t)
  const base = { repo: 'thread-skill', head: 'abc1234', digest: 'd1', doc: 'docs/review/x.md', findings: 12 }
  const full = { ...base, status: 'consumed', branch: 'feat/x', lines: 77, files: 3, blocking: 2, open: 1, filed: 8,
    unconfirmed: 3, recurring: 3, reversal: 1, rejected: 2 }
  emitOk(home, ['--kind', 'review-round', '--json', JSON.stringify({ ...base, status: 'pending', lines: 0, files: 0 })], { env: EV(home) })
  emitOk(home, ['--kind', 'review-round', '--json', JSON.stringify(full)], { env: EV(home) })
  // p34-5: open may equal blocking (every blocking finding still open), and reviewedAt is a UTC Z stamp; filed +
  // unconfirmed may equal findings (every finding filed or unconfirmed).
  const atCap = { ...base, blocking: 2, open: 2, filed: 9, unconfirmed: 3, reviewedAt: '2026-10-01T00:00:00.000Z' }
  emitOk(home, ['--kind', 'review-round', '--json', JSON.stringify(atCap)], { env: EV(home) })
  // With no findings there is nothing to hold the counts against: a line with no findings skips the check whatever
  // its filed and unconfirmed (e), and 0 is a count like any other (d).
  const { findings: _f, ...noFindings } = base
  emitOk(home, ['--kind', 'review-round', '--json', JSON.stringify({ ...noFindings, unconfirmed: 0 })], { env: EV(home) })
  emitOk(home, ['--kind', 'review-round', '--json', JSON.stringify({ ...noFindings, filed: 4, unconfirmed: 3 })], { env: EV(home) })
  const [a, b, c, d, e] = lines(path.join(ev(home), 'reviews.jsonl'))
  assert.deepEqual([a.status, a.lines, a.files, 'blocking' in a], ['pending', 0, 0, false])
  for (const k of Object.keys(full)) assert.deepEqual(b[k], full[k], k)
  assert.deepEqual([c.blocking, c.open, c.filed, c.unconfirmed, c.reviewedAt], [2, 2, 9, 3, '2026-10-01T00:00:00.000Z'])
  assert.deepEqual([d.unconfirmed, 'findings' in d], [0, false])
  assert.deepEqual([e.filed, e.unconfirmed, 'findings' in e], [4, 3, false])
  const BAD = [
    ['status "done"', { status: 'done' }], ['status ""', { status: '' }], ['branch ""', { branch: '' }],
    ['branch 3', { branch: 3 }], ['lines -1', { lines: -1 }], ['files 1.5', { files: 1.5 }],
    ['blocking true', { blocking: true }], ['open "1"', { open: '1' }], ['filed -1', { filed: -1 }],
    ['recurring null', { recurring: null }], ['reversal -2', { reversal: -2 }], ['rejected 0.5', { rejected: 0.5 }],
    ['reviewedAt "yesterday"', { reviewedAt: 'yesterday' }],
    ['reviewedAt with an offset', { reviewedAt: '2026-10-01T00:00:00+10:00' }],
    ['open over blocking', { blocking: 1, open: 2 }],
    ['unconfirmed -1', { unconfirmed: -1 }], ['unconfirmed 1.5', { unconfirmed: 1.5 }],
    ['unconfirmed "2"', { unconfirmed: '2' }], ['unconfirmed null', { unconfirmed: null }],
    ['unconfirmed true', { unconfirmed: true }],
    ['unconfirmed over findings', { findings: 2, unconfirmed: 7 }],
    ['filed + unconfirmed over findings', { filed: 8, unconfirmed: 5 }],
    ['filed over findings, no unconfirmed', { findings: 2, filed: 3 }],
  ]
  for (const [label, bad] of BAD) {
    const r = cli(home, ['emit', '--kind', 'review-round', '--json', JSON.stringify({ ...base, ...bad })], { env: EV(home) })
    assert.equal(r.status, 2, `${label}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, label)
  }
  const over = cli(home, ['emit', '--kind', 'review-round', '--json', JSON.stringify({ ...base, blocking: 1, open: 2 })], { env: EV(home) })
  assert.match(over.stderr, /review-round: open \(2\) exceeds blocking \(1\)/)
  const unconf = cli(home, ['emit', '--kind', 'review-round', '--json', JSON.stringify({ ...base, findings: 2, unconfirmed: 7 })], { env: EV(home) })
  assert.match(unconf.stderr, /review-round: filed \+ unconfirmed \(0 \+ 7\) exceed findings \(2\)/)
  assert.equal(lines(path.join(ev(home), 'reviews.jsonl')).length, 5, 'no refused line was written')
})

// ---- the review-verdict kind (p21-3: reconcile-rollout.py's one line per judged master-review round) ----------

test('review-verdict lands in <rollout>.jsonl with its task, with and without head', (t) => {
  const home = tmpHome(t)
  const base = { round: 1, verdict: 'changes', findings: 3, original: 2, regression: 0, digest: '464188ef5ed3159b' }
  emitOk(home, ['--rollout', 'r', '--task', '[[T]]', '--kind', 'review-verdict', '--json', JSON.stringify({ ...base, head: 'a'.repeat(40) })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'review-verdict', '--json', JSON.stringify({ ...base, round: 2, verdict: 'approve', findings: 0, original: 0 })], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['r.jsonl'], 'the rollout\'s own record, never reviews.jsonl')
  const [a, b] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([a.kind, a.task, a.round, a.verdict, a.findings, a.original, a.regression, a.digest, a.head],
    ['review-verdict', 't', 1, 'changes', 3, 2, 0, '464188ef5ed3159b', 'a'.repeat(40)])
  assert.deepEqual([b.round, b.verdict, b.findings], [2, 'approve', 0])
  assert.ok(!('head' in b), 'no head when the judge gave none')
})

test('verdict_digest is stable and pinned; verdict_key uses the head, else the digest', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
d = m.verdict_digest
out = {
  "pinned": d("changes", ["a.py:2 x"]),
  "again": d("changes", ["a.py:2 x"]),
  "approve": d("approve", []),
  "changesEmpty": d("changes", []),
  "other": d("changes", ["a.py:2 y"]),
  "head": list(m.verdict_key({"task": "t", "round": 1, "head": "a" * 40, "digest": "x"})),
  "emptyHead": list(m.verdict_key({"task": "t", "round": 1, "head": "", "digest": "x"})),
  "noHead": list(m.verdict_key({"task": "t", "round": 2, "digest": "y"})),
}
print(json.dumps(out))`)
  assert.equal(r.status, 0, r.stderr)
  const o = JSON.parse(r.stdout)
  assert.equal(o.pinned, '464188ef5ed3159b', 'the first 16 hex of sha256 over ["changes",["a.py:2 x"]]')
  assert.equal(o.again, o.pinned)
  assert.match(o.pinned, /^[0-9a-f]{16}$/)
  assert.notEqual(o.approve, o.changesEmpty, 'approve and an empty changes differ')
  assert.notEqual(o.other, o.pinned, 'two bullet lists differ')
  assert.deepEqual(o.head, ['t', 1, 'head', 'a'.repeat(40)])
  assert.deepEqual(o.emptyHead, ['t', 1, 'digest', 'x'])
  assert.deepEqual(o.noHead, ['t', 2, 'digest', 'y'])
})

test('the docstring carries the review-verdict and review-round reader rules and the Integration gap', (t) => {
  const home = tmpHome(t)
  const r = api(home, 'print(json.dumps(m.__doc__))')
  assert.equal(r.status, 0, r.stderr)
  const doc = JSON.parse(r.stdout).replace(/\s+/g, ' ')
  assert.match(doc, /- review-verdict: one line per verdict_key, \(task, round, head\) when the line carries a head, else \(task, round, digest\)\. Keep the first line per key\. The writer \(reconcile\) skips an entry whose key the record already holds/)
  assert.match(doc, /- review-round: dedupe on \(repo, doc\) when doc is present, else on \(repo, head, digest\), keeping the latest line/)
  assert.match(doc, /an Integration re-review rejection uses a review round but writes no line, so `round` skips it \(r1, r2, r4\)/)
  assert.match(doc, /verdict_digest\(verdict, feedback\) -> str/)
  assert.match(doc, /verdict_key\(line\) -> tuple/)
})

// ---- the tuning kind (skills/reflect/scripts/tune.py's one line per by-hand Reflection) --------------------------

const WINDOW = { since: '2026-10-04T00:00:00.000Z', until: '2026-10-04T10:00:00.000Z', activeStart: '2026-10-04T00:00:00.000Z', activeEnd: '2026-10-04T09:00:00.000Z', partial: false }
const SCORES = { throughput: 0.667, runningHours: 9, merges: 6, tokensPerMerge: 125000, setAsideRate: 0.1, conflictRate: null, quotaStalls: 0,
  handsOffRate: 0.8333, quality: null, reviewChurn: null }
const APPLIED = { key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'Slot-bound: Slots full 62% of 9 running h, lane 25% busy', agreeing: 0 }
const tuning = (over = {}) => ({ id: 't-1', repo: 'o/r', window: WINDOW, scores: SCORES, applied: [APPLIED], binding: 'slot-bound', ...over })

test('tuning lands in tunings.jsonl, its rollout kept as a stamp and its task null', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', '[[Demo-Rollout]]', '--kind', 'tuning', '--json', JSON.stringify(tuning())], { env: EV(home) })
  emitOk(home, ['--rollout', 'demo-rollout', '--kind', 'tuning', '--json', JSON.stringify(tuning({ id: 't-2', applied: [], voids: 't-1' }))], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['tunings.jsonl'], 'never the rollout\'s own record')
  const [a, b] = lines(path.join(ev(home), 'tunings.jsonl'))
  assert.equal(a.rollout, 'demo-rollout')
  assert.equal(a.task, null)
  assert.equal(a.kind, 'tuning')
  assert.deepEqual(a.window, WINDOW)
  assert.deepEqual(a.scores, SCORES)
  assert.deepEqual(a.applied, [APPLIED])
  assert.equal(b.voids, 't-1')
  assert.deepEqual(b.applied, [])
})

// The tuning line's schema is v2 (p21-2: the ten scores); every other kind stays v1, so a v1 tuning line still reads as
// a baseline with its seven.
test('a tuning line is v 2 with its ten scores; every other kind stays v 1', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning())], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'resumed'], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'tunings.jsonl'))
  assert.equal(l.v, 2)
  assert.deepEqual(Object.keys(l.scores).sort(), ['conflictRate', 'handsOffRate', 'merges', 'quality', 'quotaStalls', 'reviewChurn',
    'runningHours', 'setAsideRate', 'throughput', 'tokensPerMerge'])
  assert.equal(lines(path.join(ev(home), 'r.jsonl'))[0].v, 1)
  const r = api(home, 'print(json.dumps([m.VERSION, m.KIND_VERSIONS, list(m.SCORE_KEYS)]))')
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [1, { tuning: 2 }, ['throughput', 'runningHours', 'merges', 'tokensPerMerge', 'setAsideRate',
    'conflictRate', 'quotaStalls', 'handsOffRate', 'quality', 'reviewChurn']])
})

test('a tuning with binding trickle-bound (p28-6) is recorded; an unknown binding is still refused (below)', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ binding: 'trickle-bound' }))], { env: EV(home) })
  assert.equal(lines(path.join(ev(home), 'tunings.jsonl'))[0].binding, 'trickle-bound')
})

test('p53-5: a tuning with binding budget-bound, and applied entries on capacity_max and a Weight key, are recorded', (t) => {
  const home = tmpHome(t)
  const applied = [{ ...APPLIED, key: 'capacity_max', from: 6, to: 7, ranAt: 6, rule: 'budget-count-raise' },
    { ...APPLIED, key: 'weight_mem_gb', from: 3, to: 2, ranAt: 3, rule: 'weight-measured-lower' }]
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ binding: 'budget-bound', applied }))], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'tunings.jsonl'))
  assert.deepEqual([l.binding, l.applied.map((e) => e.key)], ['budget-bound', ['capacity_max', 'weight_mem_gb']])
})

test('a tuning with binding last-start-bound (p28-7) is recorded', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ binding: 'last-start-bound' }))], { env: EV(home) })
  assert.equal(lines(path.join(ev(home), 'tunings.jsonl'))[0].binding, 'last-start-bound')
})

test('a tuning with a null activeStart and activeEnd (no running time) is recorded', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ window: { since: WINDOW.since, until: WINDOW.until, activeStart: null, activeEnd: null } }))], { env: EV(home) })
  assert.equal(lines(path.join(ev(home), 'tunings.jsonl')).length, 1)
})

// A close line (p21-6, ADR 0037 d4): close-score.py's record-only line carries the close that wrote it.
test('a tuning with close completion or supersede is recorded with it', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ applied: [], close: 'completion' }))], { env: EV(home) })
  emitOk(home, ['--rollout', 's', '--kind', 'tuning', '--json', JSON.stringify(tuning({ id: 't-2', applied: [], close: 'supersede' }))], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'tunings.jsonl')).map((l) => [l.rollout, l.close]), [['r', 'completion'], ['s', 'supersede']])
})

// A serial close line (p24-4): close-score.py's serial path through tune.py --record-only --close completion. A chain
// has no one repo, so repo is null, and its parallel-only scores (quotaStalls among them) are null.
const SERIAL_SCORES = { ...SCORES, tokensPerMerge: null, setAsideRate: null, conflictRate: null, quotaStalls: null, reviewChurn: null }
// binding: undefined drops tuning()'s binding from the JSON: a serial line carries none
const serial = (over = {}) => tuning({ repo: null, scores: SERIAL_SCORES, applied: [], close: 'completion', shape: 'serial', binding: undefined, ...over })
test('a serial close line: repo null, quotaStalls null, shape serial, applied [], a close', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(serial())], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'tunings.jsonl'))
  assert.deepEqual([l.shape, l.repo, l.scores.quotaStalls, l.close, l.applied], ['serial', null, null, 'completion', []])
})

const { merges: _m, ...SCORES_LESS } = SCORES
const TUNING_REFUSALS = [
  ['a null repo on a parallel line', 'r', tuning({ repo: null })],
  ['an empty repo', 'r', tuning({ repo: '' })],
  ['quotaStalls null on a parallel line', 'r', tuning({ scores: { ...SCORES, quotaStalls: null } })],
  ['a shape other than serial', 'r', tuning({ shape: 'parallel' })],
  ['a serial line with a repo', 'r', serial({ repo: 'o/r' })],
  ['a serial line with no close', 'r', (({ close, ...rest }) => rest)(serial())],
  ['a serial line with an applied entry', 'r', serial({ applied: [APPLIED] })],
  ['a serial line with a binding', 'r', serial({ binding: 'none-clear' })],
  ['a serial line that voids another', 'r', serial({ voids: 't-0' })],
  ['a serial auto line', 'r', serial({ auto: true, reflection: 'r-20261015T000000Z-abcdef' })],
  ['a close outside the enum', 'r', tuning({ applied: [], close: 'weekly' })],
  ['no rollout', null, tuning()],
  ['scores missing a key', 'r', tuning({ scores: SCORES_LESS })],
  ['scores with an extra key', 'r', tuning({ scores: { ...SCORES, speed: 1 } })],
  ['scores with a string', 'r', tuning({ scores: { ...SCORES, throughput: 'fast' } })],
  ['merges null', 'r', tuning({ scores: { ...SCORES, merges: null } })],
  ['quotaStalls negative', 'r', tuning({ scores: { ...SCORES, quotaStalls: -1 } })],
  ['the seven v1 scores (a v2 line carries ten)', 'r', tuning({ scores: (({ handsOffRate, quality, reviewChurn, ...rest }) => rest)(SCORES) })],
  ['handsOffRate above 1', 'r', tuning({ scores: { ...SCORES, handsOffRate: 1.2 } })],
  ['handsOffRate below 0', 'r', tuning({ scores: { ...SCORES, handsOffRate: -0.1 } })],
  ['quality as a string', 'r', tuning({ scores: { ...SCORES, quality: 'good' } })],
  ['window with an extra key', 'r', tuning({ window: { ...WINDOW, tz: 'Australia/Melbourne' } })],
  ['window with no until', 'r', tuning({ window: { since: WINDOW.since } })],
  ['a naive activeEnd', 'r', tuning({ window: { ...WINDOW, activeEnd: '2026-10-04T09:00:00' } })],
  ['an offset since (UTC Z only)', 'r', tuning({ window: { ...WINDOW, since: '2026-10-04T11:00:00+11:00' } })],
  ['partial not a boolean', 'r', tuning({ window: { ...WINDOW, partial: 'no' } })],
  ['applied from == to', 'r', tuning({ applied: [{ ...APPLIED, to: 3 }] })],
  ['applied with an unknown key name', 'r', tuning({ applied: [{ ...APPLIED, key: 'verify_timeout' }] })],
  ['applied with an extra field', 'r', tuning({ applied: [{ ...APPLIED, note: 'x' }] })],
  ['applied with a zero ranAt', 'r', tuning({ applied: [{ ...APPLIED, ranAt: 0 }] })],
  ['applied evidence over 300 characters', 'r', tuning({ applied: [{ ...APPLIED, evidence: 'e'.repeat(301) }] })],
  ['applied rule over 64 characters', 'r', tuning({ applied: [{ ...APPLIED, rule: 'r'.repeat(65) }] })],
  ['applied with 9 entries', 'r', tuning({ applied: Array(9).fill(APPLIED) })],
  ['an unknown binding', 'r', tuning({ binding: 'cpu-bound' })],
  ['no id', 'r', (({ id, ...rest }) => rest)(tuning())],
]

for (const [name, rollout, fields] of TUNING_REFUSALS) {
  test(`tuning refused with exit 2, nothing written: ${name}`, (t) => {
    const home = tmpHome(t)
    const r = cli(home, ['emit', ...(rollout ? ['--rollout', rollout] : []), '--kind', 'tuning', '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `stderr: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/)
    assert.deepEqual(listing(ev(home)), [])
  })
}

test('a NaN score is refused through the API (the CLI\'s JSON never carries one)', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
f = json.loads(sys.argv[2]); f["scores"]["throughput"] = float("nan")
try:
    m.emit("r", "tuning", fields=f, strict=True); print("written")
except m.Refused as e:
    print("Refused")`, { env: EV(home), args: [JSON.stringify(tuning())] })
  assert.equal(r.stdout, 'Refused\n', r.stderr)
  assert.deepEqual(listing(ev(home)), [])
})

// ---- the auto line (p21-7, ADR 0037 d5): tune.py --auto / --revert, the weekly reading's own landing -------------

const AUTO = { auto: true, reflection: 'r-20261015T000000Z-abcdef' }
const AGREED = { ...APPLIED, agreed: 3 }

test('a tuning line takes auto, reflection, reverts and an applied entry\'s agreed', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ ...AUTO, applied: [AGREED] }))], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ id: 't-2', ...AUTO, reverts: 't-1',
    applied: [{ ...APPLIED, from: 4, to: 3, rule: 'revert:slot-bound-raise' }] }))], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning({ id: 't-3', ...AUTO, voids: 't-1', applied: [] }))], { env: EV(home) })
  const [a, b, c] = lines(path.join(ev(home), 'tunings.jsonl'))
  assert.deepEqual([a.auto, a.reflection, a.applied[0].agreed, a.applied[0].agreeing], [true, AUTO.reflection, 3, 0])
  assert.equal(b.reverts, 't-1')
  assert.equal(c.voids, 't-1')
})

const AUTO_REFUSALS = [
  ['auto false', tuning({ auto: false, reflection: AUTO.reflection })],
  ['auto without reflection', tuning({ auto: true, applied: [AGREED] })],
  ['reflection without auto', tuning({ reflection: AUTO.reflection })],
  ['a reflection that is no r- id', tuning({ auto: true, reflection: 'week-1', applied: [AGREED] })],
  ['reverts without auto', tuning({ reverts: 't-1' })],
  ['reverts with two entries', tuning({ ...AUTO, reverts: 't-1', applied: [APPLIED, { ...APPLIED, key: 'max_review_rounds' }] })],
  ['agreed on a pick line', tuning({ applied: [AGREED] })],
  ['agreed on a revert line', tuning({ ...AUTO, reverts: 't-1', applied: [AGREED] })],
  ['agreed 0', tuning({ ...AUTO, applied: [{ ...APPLIED, agreed: 0 }] })],
  ['an auto landing with an entry missing agreed', tuning({ ...AUTO, applied: [AGREED, { ...APPLIED, key: 'max_review_rounds' }] })],
  ['an unknown applied key beside agreed', tuning({ ...AUTO, applied: [{ ...AGREED, weight: 1 }] })],
  ['auto with close completion', tuning({ ...AUTO, applied: [], close: 'completion' })],
]

for (const [name, fields] of AUTO_REFUSALS) {
  test(`tuning refused with exit 2, nothing written: ${name}`, (t) => {
    const home = tmpHome(t)
    const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `stderr: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/)
    assert.deepEqual(listing(ev(home)), [])
  })
}

// ---- the Fable ceiling's line (p46-10, ADR 0079 d6 and d9): tune.py's --ceilings, --ceiling-revert and --ceiling-yes ----

const CROLE = { role: 'builder', from: 50, to: 60, rule: 'win', evidence: 'opus 5 landed; fable 5 landed', kid: '0123abcd' }
const CAUTO = { auto: true, reflection: 'r-20261127T000000Z-abcdef' }
const ceiling = (over = {}) => ({ id: 't-c1', applied: [{ ...CROLE, agreed: 3 }], ...CAUTO, ...over })

test('ceiling lands in tunings.jsonl with no rollout or task, beside a tuning line score.py and close_line still read alone', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--kind', 'ceiling', '--json', JSON.stringify(ceiling())], { env: EV(home) })
  emitOk(home, ['--kind', 'ceiling', '--json', JSON.stringify({ id: 't-c2', applied: [{ ...CROLE, from: 60, to: 50, rule: 'revert:win' }], ...CAUTO, reverts: 't-c1' })], { env: EV(home) })
  emitOk(home, ['--kind', 'ceiling', '--json', JSON.stringify({ id: 't-c3', applied: [{ ...CROLE, to: 40, rule: 'trade-quality' }], decisionTask: 'thread-skill-decisions-2026-11-27' })], { env: EV(home) })
  emitOk(home, ['--kind', 'ceiling', '--json', JSON.stringify({ id: 't-c4', applied: [], voids: 't-c3' })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--kind', 'tuning', '--json', JSON.stringify(tuning())], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['tunings.jsonl'])
  const all = lines(path.join(ev(home), 'tunings.jsonl'))
  assert.deepEqual(all.map((l) => [l.kind, l.rollout, l.task, l.v]), [['ceiling', null, null, 1], ['ceiling', null, null, 1], ['ceiling', null, null, 1],
    ['ceiling', null, null, 1], ['tuning', 'r', null, 2]])
  const SCORE_PY = path.join(root, 'skills', 'reflect', 'scripts', 'score.py')
  const r = spawnSync('python3', ['-B', '-c', `${LOAD}\nprint(json.dumps([d["id"] for d in m.load_tunings(sys.argv[2])]))`, SCORE_PY, ev(home)],
    { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), ['t-1'], 'score.py reads the tuning line alone')
  for (const [flags, what] of [[['--rollout', 'r'], 'a rollout'], [['--task', 't'], 'a task']]) {
    const x = cli(home, ['emit', ...flags, '--kind', 'ceiling', '--json', JSON.stringify(ceiling({ id: 't-c9' }))], { env: EV(home) })
    assert.equal(x.status, 2, what)
    assert.match(x.stderr, /ceiling has no rollout or task \(it lands in tunings\.jsonl\)/, what)
  }
  assert.equal(lines(path.join(ev(home), 'tunings.jsonl')).length, 5)
})

// Each row: [what, fields, the start of its Refused reason after `ceiling: `]. One spawn pushes every row through
// emit(strict=True); the routing test above keeps the CLI's own refusal (a rollout or a task) and its exit 2.
const AUTO_PAIR = 'auto and reflection go together'
const REVERTS = 'reverts needs auto, exactly one applied entry and a revert:<signal> rule'
const AGREED_ONLY = 'agreed is only on an auto landing\'s entries'
const FROM_TO = 'applied must be a list whose from and to are integers from 0 to 100 that differ'
const CEILING_REFUSALS = [
  ['auto without reflection', ceiling({ reflection: undefined }), AUTO_PAIR],
  ['reflection without auto', ceiling({ auto: undefined, applied: [CROLE] }), AUTO_PAIR],
  ['reverts without auto', { id: 't-x', applied: [{ ...CROLE, rule: 'revert:win' }], reverts: 't-c1' }, REVERTS],
  ['reverts with a rule that is no revert', ceiling({ reverts: 't-c1', applied: [CROLE] }), REVERTS],
  ['reverts with two entries', ceiling({ reverts: 't-c1', applied: [{ ...CROLE, rule: 'revert:win' }, { ...CROLE, role: 'investigator', rule: 'revert:win' }] }), REVERTS],
  ['decisionTask on an auto line', ceiling({ decisionTask: 'thread-skill-decisions-2026-11-27' }), 'decisionTask is only on Lachy\'s yes'],
  ['an auto landing entry missing agreed', ceiling({ applied: [{ ...CROLE, agreed: 3 }, { ...CROLE, role: 'investigator' }] }), 'every entry of an auto landing carries agreed'],
  ['agreed on a yes line', { id: 't-x', applied: [{ ...CROLE, agreed: 3 }], decisionTask: 'd' }, AGREED_ONLY],
  ['agreed on a revert', ceiling({ reverts: 't-c1', applied: [{ ...CROLE, rule: 'revert:win', agreed: 3 }] }), AGREED_ONLY],
  ['agreed 2', ceiling({ applied: [{ ...CROLE, agreed: 2 }] }), 'applied must be a list whose agreed is an integer >= 3'],
  ['applied [] with no voids', { id: 't-x', applied: [], decisionTask: 'd' }, 'applied is [] only on a void line'],
  ['a role twice', ceiling({ applied: [{ ...CROLE, agreed: 3 }, { ...CROLE, agreed: 3 }] }), 'applied must be a list naming each role at most once'],
  ['an unknown role', ceiling({ applied: [{ ...CROLE, role: 'planner', agreed: 3 }] }), 'applied must be a list whose role is one of'],
  ['the retired lead (p77-1)', ceiling({ applied: [{ ...CROLE, role: 'lead', agreed: 3 }] }), 'applied must be a list whose role is one of master-review, builder, investigator'],
  ['a to of 101', ceiling({ applied: [{ ...CROLE, to: 101, agreed: 3 }] }), FROM_TO],
  ['from equal to to', ceiling({ applied: [{ ...CROLE, to: 50, agreed: 3 }] }), FROM_TO],
  ['a rule that is no signal', ceiling({ applied: [{ ...CROLE, rule: 'slot-bound-raise', agreed: 3 }] }), 'applied must be a list whose rule is one of'],
  ['a kid that is no 8 hex', ceiling({ applied: [{ ...CROLE, kid: 'xyz', agreed: 3 }] }), 'applied must be a list whose kid is 8 lowercase hex'],
  ['an unknown entry key', ceiling({ applied: [{ ...CROLE, agreed: 3, key: 'parallel_ceiling' }] }), 'applied must be a list of objects with exactly the keys'],
  ['four entries', ceiling({ applied: ['master-review', 'builder', 'investigator', 'investigator'].map((role) => ({ ...CROLE, role, agreed: 3 })) }),
    'applied must be a list of at most 3 entries'],
  ['an id that is no t- id', ceiling({ id: 'c-1' }), 'id must be a t- id'],
]

test('ceiling refuses each malformed line with its own reason, nothing written', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
out = []
for f in json.loads(sys.argv[2]):
    try:
        m.emit(None, "ceiling", fields=f, strict=True); out.append("written")
    except m.Refused as e:
        out.append(str(e))
print(json.dumps(out))`, { env: EV(home), args: [JSON.stringify(CEILING_REFUSALS.map((c) => c[1]))] })
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  CEILING_REFUSALS.forEach(([what, , reason], i) => assert.ok(out[i].startsWith(`ceiling: ${reason}`), `${what}: ${out[i]}`))
  assert.deepEqual(listing(ev(home)), [])
})

// ---- the weekly reading's kinds (p21-7): watch, watch-raised, proposal, reflection, in reflections.jsonl -----------

const RID = 'r-20261015T000000Z-abcdef'
// the ids are computed by the module itself, so a test never restates the hash
function ids(home) {
  const r = api(home, 'print(json.dumps([m.watch_id("  asks mid-run ", " a gate the grill missed "), m.knob_key("O/R", "parallel_ceiling", "slot-bound-raise", 1)]))')
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
const COUNTS = { sightings: 1, newWatches: 1, rules: 1, bugs: 0, filed: 0, knobs: 1, landed: 0, reverted: 0, breaches: 0 }
const kinds = (wid, kid) => ({
  watch: { id: wid, rule: 'asks mid-run', shape: 'a gate the grill missed', rollouts: ['a', 'b'], count: 2, reflection: RID },
  raised: { id: wid, reflection: RID, via: 'declined' },
  rule: { id: wid, altitude: 'rule', reflection: RID, rollouts: ['a', 'b'], rule: 'asks mid-run', shape: 'a gate the grill missed', vaultTask: 'thread-skill-decisions-2026-10-16' },
  bug: { id: wid, altitude: 'bug', reflection: RID, rollouts: ['a'], rule: 'asks mid-run', shape: 'a gate the grill missed', vaultTask: 'thread-skill-bug-x', filed: true, auto: true, fixes: 'p1-1' },
  knob: { id: kid, altitude: 'knob', reflection: RID, rollouts: ['a'], repo: 'o/r', key: 'parallel_ceiling', rule: 'slot-bound-raise', direction: 1, from: 3, to: 4, ranAt: 3, landed: false, held: 'agreement 1 of 3' },
  reflection: { id: RID, since: '2026-10-08T13:00:00.000Z', until: '2026-10-15T13:00:00.000Z', rollouts: ['a', 'b'], escapesOnly: ['c'], counts: COUNTS, quiet: false },
})

test('the four weekly kinds land in reflections.jsonl as v 1, rollout and task null', (t) => {
  const home = tmpHome(t)
  const [wid, kid] = ids(home)
  assert.match(wid, /^[0-9a-f]{8}$/)
  const k = kinds(wid, kid)
  for (const [kind, f] of [['watch', k.watch], ['watch-raised', k.raised], ['proposal', k.rule], ['proposal', k.bug], ['proposal', k.knob], ['reflection', k.reflection]]) {
    emitOk(home, ['--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  }
  assert.deepEqual(listing(ev(home)), ['reflections.jsonl'])
  const all = lines(path.join(ev(home), 'reflections.jsonl'))
  assert.deepEqual(all.map((l) => [l.v, l.rollout, l.task, l.kind]), [[1, null, null, 'watch'], [1, null, null, 'watch-raised'],
    [1, null, null, 'proposal'], [1, null, null, 'proposal'], [1, null, null, 'proposal'], [1, null, null, 'reflection']])
})

test('p53-5: a knob proposal on a Weight key or capacity_max is accepted, its id its knob_key', (t) => {
  const home = tmpHome(t)
  const r = api(home, 'print(json.dumps([m.knob_key("o/r", "weight_cores", "weight-measured-lower", -1), m.knob_key("o/r", "capacity_max", "budget-count-raise", 1)]))')
  assert.equal(r.status, 0, r.stderr)
  const [wk, ck] = JSON.parse(r.stdout)
  const [wid, kid] = ids(home)
  const { knob } = kinds(wid, kid)
  emitOk(home, ['--kind', 'proposal', '--json', JSON.stringify({ ...knob, id: wk, key: 'weight_cores', rule: 'weight-measured-lower', direction: -1, from: 2, to: 1, ranAt: 2 })], { env: EV(home) })
  emitOk(home, ['--kind', 'proposal', '--json', JSON.stringify({ ...knob, id: ck, key: 'capacity_max', rule: 'budget-count-raise', from: 6, to: 7, ranAt: 6,
    held: 'a caution: Lachy decides' })], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'reflections.jsonl')).map((l) => l.key), ['weight_cores', 'capacity_max'])
})

test('watch-raised takes recurring, confirmed and declined; reflection takes cadence 14 or none, and repairsOnly', (t) => {
  const home = tmpHome(t)
  const [wid, kid] = ids(home)
  const k = kinds(wid, kid)
  for (const via of ['recurring', 'confirmed', 'declined']) emitOk(home, ['--kind', 'watch-raised', '--json', JSON.stringify({ ...k.raised, via })], { env: EV(home) })
  emitOk(home, ['--kind', 'reflection', '--json', JSON.stringify({ ...k.reflection, cadence: 14 })], { env: EV(home) })
  emitOk(home, ['--kind', 'reflection', '--json', JSON.stringify({ ...k.reflection, rollouts: [], escapesOnly: [], quiet: true, decisionTask: 'thread-skill-decisions-2026-10-16' })], { env: EV(home) })
  emitOk(home, ['--kind', 'reflection', '--json', JSON.stringify({ ...k.reflection, repairsOnly: ['d'] })], { env: EV(home) })
  const all = lines(path.join(ev(home), 'reflections.jsonl'))
  assert.deepEqual(all.map((l) => l.via ?? l.cadence ?? l.repairsOnly ?? null), ['recurring', 'confirmed', 'declined', 14, null, ['d']])
})

test('the weekly kinds are refused, exit 2 and nothing written, when malformed', (t) => {
  const home = tmpHome(t)
  const [wid, kid] = ids(home)
  const k = kinds(wid, kid)
  const { held, ...knobLanded } = k.knob
  const cases = [
    ['a watch with a rollout', 'watch', k.watch, ['--rollout', 'r']],
    ['a watch with a task', 'watch', k.watch, ['--task', 't']],
    ['a watch id that is not its hash', 'watch', { ...k.watch, id: '00000000' }],
    ['a watch with empty rollouts', 'watch', { ...k.watch, rollouts: [] }],
    ['a watch naming a reserved rollout', 'watch', { ...k.watch, rollouts: ['tunings'] }],
    ['a watch naming a rollout twice', 'watch', { ...k.watch, rollouts: ['a', 'a'] }],
    ['a watch with count 0', 'watch', { ...k.watch, count: 0 }],
    ['a watch with an unstripped rule', 'watch', { ...k.watch, rule: ' asks mid-run' }],
    ['a watch rule over 120 characters', 'watch', { ...k.watch, rule: 'r'.repeat(121) }],
    ['watch-raised via rejected', 'watch-raised', { ...k.raised, via: 'rejected' }],
    ['a reflection that is no r- id', 'watch-raised', { ...k.raised, reflection: 'week-42' }],
    ['a knob without key', 'proposal', (({ key, ...rest }) => rest)(k.knob)],
    ['a knob without from and to', 'proposal', (({ from, to, ...rest }) => rest)(k.knob)],
    ['a knob id that is not its knob_key', 'proposal', { ...k.knob, id: wid }],
    ['a knob direction 2', 'proposal', { ...k.knob, direction: 2 }],
    ['auto on an unlanded knob', 'proposal', { ...k.knob, auto: true }],
    ['held on a landed knob', 'proposal', { ...k.knob, landed: true }],
    ['auto on a rule', 'proposal', { ...k.rule, auto: true }],
    ['a rule without vaultTask', 'proposal', (({ vaultTask, ...rest }) => rest)(k.rule)],
    ['a bug without filed', 'proposal', (({ filed, auto, ...rest }) => rest)(k.bug)],
    ['auto on an unfiled bug', 'proposal', { ...k.bug, filed: false }],
    ['an unknown altitude', 'proposal', { ...k.rule, altitude: 'policy' }],
    ['a reflection counts missing a key', 'reflection', { ...k.reflection, counts: (({ breaches, ...rest }) => rest)(COUNTS) }],
    ['a reflection count negative', 'reflection', { ...k.reflection, counts: { ...COUNTS, bugs: -1 } }],
    ['a reflection cadence 10', 'reflection', { ...k.reflection, cadence: 10 }],
    ['a reflection with an empty repairsOnly', 'reflection', { ...k.reflection, repairsOnly: [] }],
    ['a reflection repairsOnly naming a reserved file', 'reflection', { ...k.reflection, repairsOnly: ['reflections'] }],
    ['a reflection with an offset until', 'reflection', { ...k.reflection, until: '2026-10-16T00:00:00+11:00' }],
  ]
  for (const [name, kind, fields, extra = []] of cases) {
    const r = cli(home, ['emit', ...extra, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, name)
    assert.deepEqual(listing(ev(home)), [], name)
  }
  // a landed knob with no held is fine, and so is it with auto
  emitOk(home, ['--kind', 'proposal', '--json', JSON.stringify({ ...knobLanded, landed: true, auto: true, tuning: 't-1' })], { env: EV(home) })
})

// ---- the Time-lost ledger's line (p29-11, ADR 0051): time-lost, and a watch's ledgerClass ----------------------------------

const H6 = { stalls: 3.5, 'quota-bound': 0.5, load: 0, 'lane-bound': 1, rework: 0, 'plan-rejected': 0 }
const TL = {
  record: { id: 'tl-record-20261015T000000Z-abcdef', source: 'record', reflection: RID, since: '2026-10-08T13:00:00.000Z',
    until: '2026-10-15T13:00:00.000Z', month: '2026-10', hours: H6, top: 'stalls', byCause: { stalls: { halt: 2, question: 1.5 }, 'quota-bound': { 'usage-limit': 0.5 } },
    rollouts: { stalls: [['a', 3.5]], 'lane-bound': [['a', 1]] }, other: { pause: 1 }, events: { 'quota-stall': 1 }, streak: 1 },
  audit: { id: 'tl-audit-20261105T000000Z-abcdef', source: 'audit', reflection: RID, since: '2026-10-21T13:00:00.000Z',
    until: '2026-11-05T13:00:00.000Z', month: '2026-11', hours: H6, recorded: H6, rank: ['stalls', 'lane-bound', 'quota-bound', 'load', 'rework', 'plan-rejected'],
    audit: { sources: [{ source: 'transcripts', read: true }, { source: 'mac-history', read: false, why: 'no pmset log kept' }],
      entries: [{ class: 'stalls', cause: 'question', rollout: 'a', from: '2026-10-22T00:00:00.000Z', to: '2026-10-22T03:30:00.000Z', hours: 3.5, what: 'a lead question', evidence: 'session x' }],
      gaps: [{ what: 'a lead question writes no line', evidence: 'session x 03:10' }] } },
  baseline: { id: 'tl-baseline-2026-10', source: 'baseline', since: '2026-08-31T14:00:00.000Z', until: '2026-10-21T13:00:00.000Z', month: '2026-10',
    ranges: [{ what: 'stalls', low: 150, high: 185 }], cites: [{ what: 'a spend gate', hours: 14 }] },
}

test('time-lost (p29-11) lands in reflections.jsonl as v 1, rollout and task null, for each source; a watch takes ledgerClass', (t) => {
  const home = tmpHome(t)
  // p57-4: a completion suite's run in the remainder is other/completion-verify
  for (const f of [TL.baseline, TL.record, TL.audit, { ...TL.record, id: 'tl-record-x', top: null, other: { 'completion-verify': 1 } }]) {
    emitOk(home, ['--kind', 'time-lost', '--json', JSON.stringify(f)], { env: EV(home) })
  }
  const [wid] = ids(home)
  const k = kinds(wid, 'x')
  emitOk(home, ['--kind', 'watch', '--json', JSON.stringify({ ...k.watch, ledgerClass: 'load' })], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['reflections.jsonl'])
  const all = lines(path.join(ev(home), 'reflections.jsonl'))
  assert.deepEqual(all.map((l) => [l.v, l.rollout, l.task, l.kind, l.source ?? l.ledgerClass]), [[1, null, null, 'time-lost', 'baseline'],
    [1, null, null, 'time-lost', 'record'], [1, null, null, 'time-lost', 'audit'], [1, null, null, 'time-lost', 'record'], [1, null, null, 'watch', 'load']])
})

test('time-lost is refused, exit 2 and nothing written, when malformed', (t) => {
  const home = tmpHome(t)
  const { month, ...auditNoMonth } = TL.audit
  const { audit, ...auditNoBlock } = TL.audit
  const [wid] = ids(home)
  const k = kinds(wid, 'x')
  const cases = [
    ['an unknown cause in byCause', 'time-lost', { ...TL.record, byCause: { stalls: { overnight: 2 } } }],
    ['a cause of another class', 'time-lost', { ...TL.record, byCause: { load: { halt: 2 } } }],
    ['recorded on a record line', 'time-lost', { ...TL.record, recorded: H6 }],
    ['top on an audit line', 'time-lost', { ...TL.audit, top: 'stalls' }],
    ['a missing month on an audit line', 'time-lost', auditNoMonth],
    ['an audit line with no audit block', 'time-lost', auditNoBlock],
    ['a record line with no reflection', 'time-lost', (({ reflection, ...rest }) => rest)(TL.record)],
    ['a record line with five classes', 'time-lost', { ...TL.record, hours: (({ rework, ...rest }) => rest)(H6) }],
    ['a negative hour', 'time-lost', { ...TL.record, hours: { ...H6, load: -1 } }],
    ['hours on a baseline line', 'time-lost', { ...TL.baseline, hours: H6 }],
    ['an unknown source', 'time-lost', { ...TL.record, source: 'guess' }],
    ['since after until', 'time-lost', { ...TL.record, since: '2026-10-16T00:00:00.000Z' }],
    ['an id that is no tl- id', 'time-lost', { ...TL.record, id: 'r-1' }],
    ['a top that is no class', 'time-lost', { ...TL.record, top: 'naps' }],
    ['nine contributors', 'time-lost', { ...TL.record, rollouts: { stalls: Array.from({ length: 9 }, (_x, i) => [`r${i}`, 1]) } }],
    ['an unknown other cause', 'time-lost', { ...TL.record, other: { lunch: 1 } }],
    ['an audit source no one reads', 'time-lost', { ...TL.audit, audit: { ...TL.audit.audit, sources: [{ source: 'vibes', read: true }] } }],
    ['eleven gaps', 'time-lost', { ...TL.audit, audit: { ...TL.audit.audit, gaps: Array.from({ length: 11 }, () => ({ what: 'w', evidence: 'e' })) } }],
    ['an entry with a cause of another class', 'time-lost', { ...TL.audit, audit: { ...TL.audit.audit, entries: [{ ...TL.audit.audit.entries[0], cause: 'lane' }] } }],
    ['a time-lost line with a rollout', 'time-lost', TL.record, ['--rollout', 'r']],
    ['a watch ledgerClass that is no class', 'watch', { ...k.watch, ledgerClass: 'naps' }],
  ]
  for (const [name, kind, fields, extra = []] of cases) {
    const r = cli(home, ['emit', ...extra, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, name)
    assert.deepEqual(listing(ev(home)), [], name)
  }
})

// ---- the attention ledger's line (p30-7, ADR 0056): attention, and a watch's circling ------------------------------------

const OWN = { yours: 2, priorities: 1, technical: 3, gate: 0, unknown: 1 }
const ATT = { reflection: RID, since: '2026-10-20T13:00:00.000Z', until: '2026-10-25T13:00:00.000Z',
  questions: { asked: 7, calls: 6, answered: 5, dismissed: 1, dropped: 0, open: 1, failed: 1, unparsed: 0, notes: 1, ownWords: 1, unlabelled: 1,
    recommended: { offered: 4, picked: 3 }, hoursHeld: 9.5,
    longest: [{ call: 'toolu_1', session: 'abcdef12', repo: 'o/r', header: 'Next move', hours: 4, outcome: 'answered' }],
    byRepo: { 'o/r': 6, other: 1 }, byOwner: OWN, hoursByOwner: { yours: 2, priorities: 1, technical: 6, gate: 0, unknown: 0.5 } },
  trails: { count: 2, rounds: 7, codeRounds: 6, findings: 20, regression: 5, engineStops: 0,
    docsOnly: { trails: 1, rounds: 2 }, longest: [{ label: '#211', rounds: 5, docsOnly: false }] },
  waits: [{ rollout: 'r', ask: '2026-10-20T13:00:00.000Z', scheduled: '2026-10-20T13:00:00.000Z', started: null, hours: 120, scheduleHours: 120, open: true }],
  circling: { W1: [{ slug: 'a-task', sessions: 3, questions: 2 }], W2: [{ slug: 'r', sessions: 1, questions: 0, hours: 60 }],
    dispatch: [{ slug: 'b-task', sessions: 4, questions: 0 }] } }

test('attention (p30-7) lands in reflections.jsonl as v 1, rollout and task null; a watch takes circling', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--kind', 'attention', '--json', JSON.stringify(ATT)], { env: EV(home) })
  const { waits, circling, ...bare } = ATT
  emitOk(home, ['--kind', 'attention', '--json', JSON.stringify(bare)], { env: EV(home) })
  const [wid] = ids(home)
  const k = kinds(wid, 'x')
  for (const rule of ['W1', 'W2']) emitOk(home, ['--kind', 'watch', '--json', JSON.stringify({ ...k.watch, circling: rule })], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['reflections.jsonl'])
  const all = lines(path.join(ev(home), 'reflections.jsonl'))
  assert.deepEqual(all.map((l) => [l.v, l.rollout, l.task, l.kind, l.kind === 'watch' ? l.circling : Object.keys(l.circling ?? {})]), [[1, null, null, 'attention', ['W1', 'W2', 'dispatch']], [1, null, null, 'attention', []],
    [1, null, null, 'watch', 'W1'], [1, null, null, 'watch', 'W2']])
})

test('attention and a circling watch are refused, exit 2 and nothing written, when malformed', (t) => {
  const home = tmpHome(t)
  const [wid] = ids(home)
  const k = kinds(wid, 'x')
  const q = ATT.questions
  const { trails, ...noTrails } = ATT
  const cases = [
    ['a missing trails', 'attention', noTrails],
    ['an owner key outside the five', 'attention', { ...ATT, questions: { ...q, byOwner: { ...OWN, mine: 0 } } }],
    ['an owner missing', 'attention', { ...ATT, questions: { ...q, byOwner: (({ gate, ...rest }) => rest)(OWN) } }],
    ['a negative count', 'attention', { ...ATT, questions: { ...q, open: -1 } }],
    ['more unlabelled than asked', 'attention', { ...ATT, questions: { ...q, unlabelled: 8 } }],
    ['byOwner not summing to asked', 'attention', { ...ATT, questions: { ...q, byOwner: { ...OWN, yours: 5 } } }],
    ['more picked than offered', 'attention', { ...ATT, questions: { ...q, recommended: { offered: 1, picked: 2 } } }],
    ['a negative hour', 'attention', { ...ATT, questions: { ...q, hoursHeld: -1 } }],
    ['a header over 60 characters', 'attention', { ...ATT, questions: { ...q, longest: [{ ...q.longest[0], header: 'h'.repeat(61) }] } }],
    ['thirteen repos', 'attention', { ...ATT, questions: { ...q, byRepo: Object.fromEntries(Array.from({ length: 13 }, (_x, i) => [`r${i}`, 1])) } }],
    ['six longest trails', 'attention', { ...ATT, trails: { ...ATT.trails, longest: Array.from({ length: 6 }, () => ATT.trails.longest[0]) } }],
    // fresh-review ADR 0001 retired the stop verdict and the simplify round: a line carrying their counts is refused on
    // write (an older line in reflections.jsonl still reads: attention.py's trend reads lines as they stand)
    ...['simplifyRounds', 'stopRounds', 'stops', 'stopsHanded'].map((k) => [`a retired trail count ${k}`, 'attention', { ...ATT, trails: { ...ATT.trails, [k]: 0 } }]),
    ...['stopRounds', 'stops', 'stopsHanded'].map((k) => [`a longest trail with the retired ${k}`, 'attention', { ...ATT, trails: { ...ATT.trails, longest: [{ ...ATT.trails.longest[0], [k]: 0 }] } }]),
    ['a longest trail with handedAfterStop', 'attention', { ...ATT, trails: { ...ATT.trails, longest: [{ ...ATT.trails.longest[0], handedAfterStop: [] }] } }],
    ['a trail count missing', 'attention', { ...ATT, trails: (({ codeRounds, ...rest }) => rest)(ATT.trails) }],
    ['a longest trail missing docsOnly', 'attention', { ...ATT, trails: { ...ATT.trails, longest: [{ label: '#211', rounds: 5 }] } }],
    ['seventeen waits', 'attention', { ...ATT, waits: Array.from({ length: 17 }, () => ATT.waits[0]) }],
    ['thirty-three W1 items', 'attention', { ...ATT, circling: { W1: Array.from({ length: 33 }, (_x, i) => ({ slug: `s${i}`, sessions: 3, questions: 0 })) } }],
    ['a circling slug that is no slug', 'attention', { ...ATT, circling: { W2: [{ slug: 'Rollouts', sessions: 1, questions: 0, hours: 50 }] } }],
    ['a reserved circling slug', 'attention', { ...ATT, circling: { W1: [{ slug: 'tunings', sessions: 3, questions: 0 }] } }],
    ['readings on the line', 'attention', { ...ATT, circling: { ...ATT.circling, readings: ['abcdef12'] } }],
    ['seventeen dispatch items', 'attention', { ...ATT, circling: { dispatch: Array.from({ length: 17 }, (_x, i) => ({ slug: `d${i}`, sessions: 3, questions: 0 })) } }],
    ['since after until', 'attention', { ...ATT, since: '2026-10-26T00:00:00.000Z' }],
    ['an attention line with a rollout', 'attention', ATT, ['--rollout', 'r']],
    ['a watch circling W3', 'watch', { ...k.watch, circling: 'W3' }],
    ['a watch with circling and ledgerClass', 'watch', { ...k.watch, circling: 'W1', ledgerClass: 'load' }],
  ]
  for (const [name, kind, fields, extra = []] of cases) {
    const r = cli(home, ['emit', ...extra, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, name)
    assert.deepEqual(listing(ev(home)), [], name)
  }
})

test('the Time-lost ledger\'s classes and causes are the schema\'s one copy; the docstring names how a ledger Watch counts and that gaps never count against quiet', (t) => {
  const home = tmpHome(t)
  const r = api(home, 'print(json.dumps({"doc": m.__doc__, "classes": m.TIME_LOST_CLASSES, "causes": m.TIME_LOST_CAUSES, "kinds": m.REFLECTION_KINDS}))')
  assert.equal(r.status, 0, r.stderr)
  const { doc, classes, causes, kinds: rk } = JSON.parse(r.stdout)
  assert.deepEqual(classes, ['stalls', 'quota-bound', 'load', 'lane-bound', 'rework', 'plan-rejected', 'held-by-design'])
  assert.deepEqual(Object.keys(causes), classes)
  assert.ok(causes.stalls.includes('take-out'), 'p39-14: a wait a take-out ends is its own stalls cause')
  assert.ok(rk.includes('time-lost'))
  assert.ok(rk.includes('attention'), 'p30-7: the attention line is a reflections.jsonl kind')
  const flat = doc.replace(/\s+/g, ' ')
  assert.ok(flat.includes('counts readings, not rollouts'), 'the Watch rule names the reading unit')
  assert.ok(flat.includes('A Monthly audit\'s gaps (a `time-lost` audit line\'s) never count against `quiet`'), 'the cadence rule names the gaps')
  assert.ok(flat.includes('reflect.py\'s Time-lost ledger (ledger.py) reads them; a score reads them in one place only: its stuck lane (score.py\'s Binding, p57-3), through ledger.py, and only over a lane-only stretch past the cap'))
  assert.ok(!flat.includes('a score never does'))
  assert.ok(!flat.includes('p29-11 scores them'))
})

test('check() refuses exactly what emit refuses, with the same message, and writes nothing', (t) => {
  const home = tmpHome(t)
  const [wid, kid] = ids(home)
  const k = kinds(wid, kid)
  const r = api(home, `
cases = json.loads(sys.argv[2])
out = []
for rollout, kind, fields in cases:
    got = []
    for fn in (m.check, lambda *a: m.emit(*a, strict=True)):
        try:
            fn(rollout, kind, None, fields)
            got.append("ok")
        except m.Refused as e:
            got.append(str(e))
    out.append(got)
print(json.dumps(out))`, { env: EV(home), args: [JSON.stringify([
    [null, 'watch', { ...k.watch, id: '00000000' }],
    [null, 'proposal', { ...k.knob, auto: true }],
    ['r', 'watch', k.watch],
    [null, 'reflection', { ...k.reflection, cadence: 10 }],
    ['r', 'tuning', tuning({ auto: true })],
    [null, 'reflection', k.reflection],
  ])] })
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  for (const [a, b] of out.slice(0, 5)) {
    assert.notEqual(a, 'ok')
    assert.equal(a, b)
  }
  assert.deepEqual(out[5], ['ok', 'ok'])
  // only the emit of the valid reflection line wrote anything
  assert.equal(lines(path.join(ev(home), 'reflections.jsonl')).length, 1)
  const c = api(home, `m.check(None, "reflection", None, json.loads(sys.argv[2])); print("ok")`, { env: EV(path.join(home, 'other')), args: [JSON.stringify(k.reflection)] })
  assert.equal(c.stdout, 'ok\n', c.stderr)
  assert.ok(!fs.existsSync(ev(path.join(home, 'other'))), 'check never creates the events dir')
})

test('the tuning keys are rollout-settings.py\'s TUNING_KEYS, and RESERVED holds all eight record files', (t) => {
  const home = tmpHome(t)
  const rs = path.join(root, 'skills', '_shared', 'scripts', 'rollout-settings.py')
  const r = api(home, `
spec2 = importlib.util.spec_from_file_location("rs", sys.argv[2]); rs = importlib.util.module_from_spec(spec2); spec2.loader.exec_module(rs)
print(json.dumps([list(m.TUNING_KEYS), list(rs.TUNING_KEYS), list(rs.KEYS), list(m.RESERVED), m.GRADE_LOG]))`, { args: [rs] })
  assert.equal(r.status, 0, r.stderr)
  const [mine, theirs, four, reserved, gradeLog] = JSON.parse(r.stdout)
  assert.deepEqual(mine, theirs)
  assert.deepEqual(mine, [...four, 'capacity_max', 'weight_mem_gb', 'weight_cores', 'overtime_runs'],
    'p53-5: the four a note stamps, then capacity_max and the Weights; p39-14: then overtime_runs')
  assert.deepEqual(reserved, ['reviews', 'tunings', 'reflections', 'grades', 'overlaps', 'master-runs', 'machine', 'cleared'])
  assert.equal(gradeLog, 'grades')
})

// ---- the Note overlap's kind (ADR 0067 d6; hooks/vault-note-overlap.py) -------------------------------------------

const OVERLAP = { note: 'Days/2026/2026-11/2026-W45/2026-11-03 Tue.md', holderRollout: 'ra', holderTask: 'a1',
  holderSince: '2026-11-03T10:00:00.123456Z', tool: 'Edit', via: 'agent' }

test('note-overlap (ADR 0067 d6) lands in overlaps.jsonl only, its rollout and task the editing run\'s', (t) => {
  const home = tmpHome(t)
  const r = api(home, 'print(m.emit("[[rb]]", "note-overlap", "b1", json.loads(sys.argv[2]), strict=True))', { env: EV(home), args: [JSON.stringify(OVERLAP)] })
  assert.equal(r.stdout, 'True\n', r.stderr)
  const { holderSince, tool, via, ...bare } = OVERLAP
  emitOk(home, ['--rollout', 'rb', '--task', 'b2', '--kind', 'note-overlap', '--json', JSON.stringify(bare)], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['overlaps.jsonl'], 'never rb.jsonl: no rollout\'s record grows a line')
  const [a, b] = lines(path.join(ev(home), 'overlaps.jsonl'))
  assert.deepEqual([a.v, a.rollout, a.task, a.kind, a.note, a.holderRollout, a.holderTask, a.holderSince, a.tool, a.via],
    [1, 'rb', 'b1', 'note-overlap', OVERLAP.note, 'ra', 'a1', OVERLAP.holderSince, 'Edit', 'agent'])
  assert.deepEqual([b.task, 'holderSince' in b, 'tool' in b, 'via' in b], ['b2', false, false, false])
})

test('note-overlap refusals: exit 2, one line and nothing written; `overlaps` is no rollout', (t) => {
  const home = tmpHome(t)
  const cases = [
    ['no task', OVERLAP, ['--rollout', 'rb']],
    ['no rollout', OVERLAP, ['--task', 'b1']],
    ['a reserved holderRollout', { ...OVERLAP, holderRollout: 'overlaps' }],
    ['a holderRollout that is no slug', { ...OVERLAP, holderRollout: 'Run A' }],
    ['a holderTask that is no slug', { ...OVERLAP, holderTask: 'A1' }],
    ['an empty note', { ...OVERLAP, note: '' }],
    ['a blank note', { ...OVERLAP, note: '   ' }],
    ['a note over 400 characters', { ...OVERLAP, note: 'x'.repeat(401) }],
    ['a tool outside Edit, Write and MultiEdit', { ...OVERLAP, tool: 'Bash' }],
    ['a via outside agent and leg', { ...OVERLAP, via: 'shell' }],
    ['a holderSince that is no UTC Z stamp', { ...OVERLAP, holderSince: '2026-11-03T10:00+11:00' }],
    ['no holderTask', (({ holderTask, ...rest }) => rest)(OVERLAP)],
  ]
  for (const [name, fields, extra = ['--rollout', 'rb', '--task', 'b1']] of cases) {
    const r = cli(home, ['emit', ...extra, '--kind', 'note-overlap', '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, name)
    assert.deepEqual(listing(ev(home)), [], name)
  }
  for (const args of [['--rollout', 'overlaps', '--kind', 'resumed'], ['--rollout', '[[Overlaps]]', '--task', 't', '--kind', 'ready'],
    ['--rollout', 'overlaps', '--task', 'b1', '--kind', 'note-overlap', '--json', JSON.stringify(OVERLAP)],
    ['--rollout', 'r', '--task', 't', '--kind', 'carried', '--json', '{"from":"[[overlaps]]"}']]) {
    const r = cli(home, ['emit', ...args], { env: EV(home) })
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stderr}`)
    assert.match(r.stderr, /reserved/)
    assert.deepEqual(listing(ev(home)), [])
  }
})

// ---- master's full-suite runs (p54-7; reconcile-rollout.py master-runs) --------------------------------------------

const MASTER = { repo: 'o/r', outcome: 'red', sha: 'a'.repeat(40), at: '2026-11-16T10:00:00Z', runId: 1002, attempt: 2,
  suites: ['tests/a.test.sh'], newSuites: ['tests/a.test.sh'], redKind: 'suites', since: 'g'.repeat(40), retest: 'rerun',
  followup: 'master-red-r-aaaaaaaaaaaa-2', merges: 2, prs: [101, 102] }

test('master-run (p54-7) lands in master-runs.jsonl alone, its rollout a provenance stamp and no task', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', '[[ro-a]]', '--kind', 'master-run', '--json', JSON.stringify(MASTER)], { env: EV(home) })
  emitOk(home, ['--rollout', 'ro-b', '--kind', 'master-run', '--json', JSON.stringify({ repo: 'o/r', outcome: 'unproven',
    sha: 'c'.repeat(40), at: '2026-11-16T10:00:00Z', ref: 'refs/thread/green', followup: 'master-green-unproven-r-cccccccccccc' })], { env: EV(home) })
  emitOk(home, ['--rollout', 'ro-a', '--kind', 'master-run', '--json', JSON.stringify({ repo: 'o/r', outcome: 'red', sha: 'b'.repeat(40),
    at: '2026-11-16T11:00:00Z', runId: 1003, attempt: 1, suites: ['A'], since: null, merges: null, prs: null, retest: 'covered',
    suitesTotal: 60 })], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['master-runs.jsonl'], 'never ro-a.jsonl: no rollout\'s record grows a line')
  const [a, b, c] = lines(path.join(ev(home), 'master-runs.jsonl'))
  assert.deepEqual([a.v, a.rollout, a.task, a.kind, a.repo, a.outcome, a.prs, a.retest], [1, 'ro-a', null, 'master-run', 'o/r', 'red', [101, 102], 'rerun'])
  assert.deepEqual([b.rollout, b.outcome, b.ref], ['ro-b', 'unproven', 'refs/thread/green'])
  assert.deepEqual([c.since, c.merges, c.prs, c.suitesTotal], [null, null, null, 60])
  const k = api(home, 'print(json.dumps([m.master_key(json.loads(l)) for l in open(sys.argv[2])]))', { args: [path.join(ev(home), 'master-runs.jsonl')] })
  assert.deepEqual(JSON.parse(k.stdout), [['o/r', 1002, 2, 'red'], ['o/r', 'c'.repeat(40), 'unproven'], ['o/r', 1003, 1, 'red']], k.stderr)
})

test('master-run refusals: exit 2, one line and nothing written; `master-runs` is no rollout', (t) => {
  const home = tmpHome(t)
  const names = (n) => Array.from({ length: n }, (_v, i) => `s${i}`)
  const cases = [
    ['no rollout', MASTER, []],
    ['a task', MASTER, ['--rollout', 'ro', '--task', 't']],
    ['a retest outside its five', { ...MASTER, retest: 'later' }],
    ['a redKind outside suites and publisher', { ...MASTER, redKind: 'shards' }],
    ['an outcome outside its five', { ...MASTER, outcome: 'flake' }],
    ['prs that are no integers', { ...MASTER, prs: ['#101'] }],
    ['a pr below 1', { ...MASTER, prs: [0] }],
    ['prs over MAX_MASTER_PRS', { ...MASTER, prs: Array.from({ length: 101 }, (_v, i) => i + 1) }],
    ['a since that is no string or null', { ...MASTER, since: 7 }],
    ['an empty since', { ...MASTER, since: '' }],
    ['suites over MAX_FAILING', { ...MASTER, suites: names(51) }],
    ['a suite over FAILING_NAME', { ...MASTER, suites: ['x'.repeat(201)] }],
    ['followups over MAX_MASTER_FOLLOWUPS', { ...MASTER, followups: names(51) }],
    ['an at that is no UTC Z stamp', { ...MASTER, at: '2026-11-16T10:00+11:00' }],
    ['a followup that is no slug', { ...MASTER, followup: 'Master Red' }],
    ['no sha', (({ sha, ...rest }) => rest)(MASTER)],
  ]
  for (const [name, fields, extra = ['--rollout', 'ro']] of cases) {
    const r = cli(home, ['emit', ...extra, '--kind', 'master-run', '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, name)
    assert.deepEqual(listing(ev(home)), [], name)
  }
  for (const args of [['--rollout', 'master-runs', '--kind', 'resumed'], ['--rollout', '[[Master-Runs]]', '--task', 't', '--kind', 'ready'],
    ['--rollout', 'master-runs', '--kind', 'master-run', '--json', JSON.stringify(MASTER)],
    ['--rollout', 'r', '--task', 't', '--kind', 'carried', '--json', '{"from":"[[master-runs]]"}']]) {
    const r = cli(home, ['emit', ...args], { env: EV(home) })
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stderr}`)
    assert.match(r.stderr, /reserved/)
    assert.deepEqual(listing(ev(home)), [])
  }
})

// ---- the Grade log's kind (p25-4, ADR 0041) ---------------------------------------------------------------------

const GRADE = { pass: 'g-20261020T010203Z-abc123', digest: '0123456789ab', project: 'Thread Skill', grade: 'One call',
  agentGrade: 'Ready', shape: 'parallel', size: 'S', decisions: 1, low: 1, held: false, gates: ['spend'],
  raised: ['confidence'], rank: 3, linked: 'thread-skill-rollout-2026-10-19' }

test('grade (p25-4) lands in grades.jsonl only, as v 1 with rollout null and its task kept', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--task', '[[Thread-Skill-P25-4]]', '--kind', 'grade', '--json', JSON.stringify(GRADE)], { env: EV(home) })
  const { raised, rank, linked, ...bare } = GRADE
  emitOk(home, ['--task', 't2', '--kind', 'grade', '--json',
    JSON.stringify({ ...bare, grade: 'Orient', agentGrade: 'Orient', shape: 'serial', size: 'L', gates: [], decisions: 0, low: 0, held: true })],
  { env: EV(home) })
  // ADR 0077 (p50-3): a confident Drop has no rank; a doubted one is a One call raised `doubt`.
  emitOk(home, ['--task', 't3', '--kind', 'grade', '--json',
    JSON.stringify({ ...bare, grade: 'Drop', agentGrade: 'Drop', gates: [], decisions: 0, low: 0 })], { env: EV(home) })
  emitOk(home, ['--task', 't4', '--kind', 'grade', '--json',
    JSON.stringify({ ...bare, agentGrade: 'Drop', gates: [], low: 0, raised: ['doubt'], rank: 2 })], { env: EV(home) })
  // p83-1: a Ready task he filed himself is a One call raised `filed`.
  emitOk(home, ['--task', 't5', '--kind', 'grade', '--json',
    JSON.stringify({ ...bare, gates: [], low: 0, raised: ['filed'], rank: 1 })], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['grades.jsonl'])
  const [a, b, c, d, e] = lines(path.join(ev(home), 'grades.jsonl'))
  assert.deepEqual([e.grade, e.agentGrade, e.raised], ['One call', 'Ready', ['filed']])
  assert.deepEqual([c.grade, 'rank' in c, d.grade, d.agentGrade, d.raised], ['Drop', false, 'One call', 'Drop', ['doubt']])
  assert.deepEqual([a.v, a.rollout, a.task, a.kind, a.pass, a.digest, a.grade, a.agentGrade, a.raised, a.gates, a.rank, a.linked],
    [1, null, 'thread-skill-p25-4', 'grade', GRADE.pass, GRADE.digest, 'One call', 'Ready', ['confidence'], ['spend'], 3, GRADE.linked])
  assert.deepEqual([b.task, b.grade, b.gates, b.held, 'raised' in b, 'rank' in b, 'linked' in b], ['t2', 'Orient', [], true, false, false, false])
})

// ADR 0079 decision 5 (p46-6): session-run work records the model and effort that ran on the line it already writes. A
// grade (the graders), a reflection (the Reflection), an audit line (the Monthly audit's reader) and an attention line
// (the owner labellers) take them; a time-lost record line is summed by script, so no model ran it. Each row: kind,
// task, the line, and whether it lands.
test('p46-6: grade, reflection, an audit and an attention line take the model and effort that ran; empty or on a record line is refused', (t) => {
  const home = tmpHome(t)
  const k = kinds('00000000', 'x')
  const RAN = { model: 'claude-fable-5-2', effort: 'high' }
  const rows = [
    ['grade', 't1', { ...GRADE, ...RAN }, true],
    ['reflection', null, { ...k.reflection, ...RAN }, true],
    ['time-lost', null, { ...TL.audit, ...RAN }, true],
    ['attention', null, { ...ATT, ...RAN }, true],
    ['time-lost', null, { ...TL.record, model: RAN.model }, false],
    ['grade', 't1', { ...GRADE, model: '' }, false],
    ['reflection', null, { ...k.reflection, effort: 7 }, false],
  ]
  for (const [kind, task, fields, lands] of rows) {
    const r = cli(home, ['emit', ...(task ? ['--task', task] : []), '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, lands ? 0 : 2, `${kind} ${JSON.stringify(fields.model)}: ${r.stderr}`)
  }
  const ran = [...lines(path.join(ev(home), 'grades.jsonl')), ...lines(path.join(ev(home), 'reflections.jsonl'))]
  assert.deepEqual(ran.map((l) => [l.kind, l.model, l.effort]),
    [['grade', RAN.model, 'high'], ['reflection', RAN.model, 'high'], ['time-lost', RAN.model, 'high'], ['attention', RAN.model, 'high']])
})

test('grade refusals (p25-4): exit 2, one line and nothing written', (t) => {
  const home = tmpHome(t)
  const cases = [
    ['a grade with a rollout', GRADE, ['--rollout', 'r', '--task', 't']],
    ['a grade with no task', GRADE, []],
    ['a grade outside the four', { ...GRADE, grade: 'Two calls' }],
    ['an agentGrade outside the four', { ...GRADE, agentGrade: 'ready' }],
    ['a shape outside the three', { ...GRADE, shape: 'solo' }],
    ['a size outside S, M and L', { ...GRADE, size: 'XL' }],
    ['a gate outside the kinds', { ...GRADE, gates: ['money'] }],
    ['a gate named twice', { ...GRADE, gates: ['spend', 'spend'] }],
    ['gates not a list', { ...GRADE, gates: 'spend' }],
    ['a raise why outside decisions and confidence', { ...GRADE, raised: ['hunch'] }],
    ['an empty raised', { ...GRADE, raised: [] }],
    ['a pass that is no g- id', { ...GRADE, pass: 'pass-1' }],
    ['a digest that is not 12 hex', { ...GRADE, digest: '0123456789AB' }],
    ['a reserved linked', { ...GRADE, linked: 'grades' }],
    ['a linked that is no slug', { ...GRADE, linked: 'Not A Slug' }],
    ['rank 0', { ...GRADE, rank: 0 }],
    ['low above decisions', { ...GRADE, low: 2 }],
    ['held not a bool', { ...GRADE, held: 'no' }],
    ['no project', (({ project, ...rest }) => rest)(GRADE)],
  ]
  for (const [name, fields, extra = ['--task', 't']] of cases) {
    const r = cli(home, ['emit', ...extra, '--kind', 'grade', '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, name)
    assert.deepEqual(listing(ev(home)), [], name)
  }
  const roll = cli(home, ['emit', '--rollout', 'r', '--task', 't', '--kind', 'grade', '--json', JSON.stringify(GRADE)], { env: EV(home) })
  assert.match(roll.stderr, /grade has no rollout \(it lands in grades\.jsonl\)/)
  // `grades` is reserved: no other kind takes it as a rollout, nor a carried line as its from
  for (const args of [['--rollout', 'grades', '--kind', 'resumed'], ['--rollout', '[[Grades]]', '--task', 't', '--kind', 'ready'],
    ['--rollout', 'r', '--task', 't', '--kind', 'carried', '--json', '{"from":"[[grades]]"}']]) {
    const r = cli(home, ['emit', ...args], { env: EV(home) })
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stderr}`)
    assert.match(r.stderr, /reserved/)
    assert.deepEqual(listing(ev(home)), [])
  }
})

test('title_key (p34-6): a titled note name keys a grade line, the name kept as its note; a name with no ASCII letter or digit is refused', (t) => {
  const home = tmpHome(t)
  const keys = api(home, [
    'out = {}',
    'for n in ["Layout broken \\u2014 library panel stays open", "Return the Adidas item", "Fix I rig stream",',
    '          "  Caf\\u00e9 au lait: v2.5 notes (draft).  ", "Stra\\u00dfe & co", "--Hello  --  World--",',
    '          "\\U0001d401\\U0001d428\\U0001d425\\U0001d41d title", "Don\'t forget", "Lachy\\u2019s kit", "Fix C:\\\\Users path"]:',
    '    out[n] = m.title_key(n)',
    'for n in ["\\u2014", "\\U0001f389", "  ", "", "\\u0395\\u03bb\\u03bb\\u03b7\\u03bd\\u03b9\\u03ba\\u03ac", "\\u4fee\\u590d"]:',
    '    try:',
    '        m.title_key(n); out[n] = None',
    '    except m.Refused as e:',
    '        out[n] = "refused: " + str(e)',
    'print(json.dumps(out))'].join('\n'))
  assert.equal(keys.status, 0, keys.stderr)
  const k = JSON.parse(keys.stdout)
  assert.equal(k['Layout broken — library panel stays open'], 'layout-broken-library-panel-stays-open')
  assert.equal(k['Return the Adidas item'], 'return-the-adidas-item')
  assert.equal(k['Fix I rig stream'], 'fix-i-rig-stream')
  assert.equal(k['  Café au lait: v2.5 notes (draft).  '], 'cafe-au-lait-v2.5-notes-draft')
  assert.equal(k['Straße & co'], 'strasse-co')
  assert.equal(k['--Hello  --  World--'], 'hello-world')
  // NFKD before the casefold, so a compatibility capital keeps its letter; apostrophes are deleted, as estate-dispatch's
  // project_slug deletes them; a backslash is one more separator.
  assert.equal(k['𝐁𝐨𝐥𝐝 title'], 'bold-title')
  assert.equal(k["Don't forget"], 'dont-forget')
  assert.equal(k['Lachy’s kit'], 'lachys-kit')
  assert.equal(k['Fix C:\\Users path'], 'fix-c-users-path')
  for (const n of ['—', '🎉', '  ', '', 'Ελληνικά', '修复']) assert.match(k[n], /^refused: .*no ASCII letter or digit/, JSON.stringify(n))
  // A grade line for a titled note: the key as its task, the exact name as its note.
  const NAME = 'Layout broken — library panel stays open'
  emitOk(home, ['--task', 'layout-broken-library-panel-stays-open', '--kind', 'grade', '--json', JSON.stringify({ ...GRADE, note: NAME })],
    { env: EV(home) })
  const raw = fs.readFileSync(path.join(ev(home), 'grades.jsonl'), 'utf8')
  assert.ok(/^[\x00-\x7f]*$/.test(raw), 'the line stays ASCII')
  const [a] = lines(path.join(ev(home), 'grades.jsonl'))
  assert.deepEqual([a.task, a.note], ['layout-broken-library-panel-stays-open', NAME])
  // A backslash is no path separator on macOS, where a vault note may hold one: its note is kept.
  const SLASHED = 'Fix C:\\Users path'
  emitOk(home, ['--task', 'fix-c-users-path', '--kind', 'grade', '--json', JSON.stringify({ ...GRADE, note: SLASHED })], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'grades.jsonl')).map((l) => l.note), [NAME, SLASHED])
  // A note that is not its task's name, a note that is a slug already, or one holding a path: refused, nothing written.
  for (const [why, task, note] of [['another task', 'something-else', NAME], ['a slug needs no note', 'fix-it', 'fix-it'],
    ['a capitalised slug needs no note', 'fix-it', 'Fix-It'], ['a path', 'dir-a-b', 'Dir/A b'], ['an empty note', 't', '']]) {
    const r = cli(home, ['emit', '--task', task, '--kind', 'grade', '--json', JSON.stringify({ ...GRADE, note })], { env: EV(home) })
    assert.equal(r.status, 2, `${why}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: grade: .*note.*\n$/, why)
  }
  assert.equal(lines(path.join(ev(home), 'grades.jsonl')).length, 2)
})

// ---- the Inert-path kinds (p29-3, ADR 0045): lead-integrate.py prepare's skip and its failed proof ---------------------
const SKIP = { repo: 'o/r', paths: ['THREAD.md'], pathsTotal: 1, base: 'b'.repeat(40), main: 'c'.repeat(40), head: 'd'.repeat(40), globs: ['THREAD.md'] }
const READER = { glob: 'THREAD.md', path: 'tests/t.sh', kind: 'name', line: 3, text: 'cat THREAD.md' }
const FAILED = { repo: 'o/r', paths: ['THREAD.md'], pathsTotal: 1, readers: [READER], globs: ['THREAD.md'], failed: ['THREAD.md'] }

test('verify-skipped and inert-proof-failed (p29-3) land in <rollout>.jsonl with their task, every reader kind and origin', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'verify-skipped', '--json', JSON.stringify(SKIP)], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'verify-skipped', '--json',
    JSON.stringify({ repo: 'o/r', paths: Array.from({ length: 200 }, (_, i) => `docs/handoffs/${i}.md`), pathsTotal: 250 })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'inert-proof-failed', '--json', JSON.stringify(FAILED)], { env: EV(home) })
  const kinds = ['name', 'walk', 'link', 'tool', 'symlink', 'unprovable', 'submodule']
  const origins = ['repo', 'cwd', 'path', 'input', 'open', 'depth']
  const readers = kinds.map((kind, i) => ({ glob: 'THREAD.md', path: `f${i}`, kind, ...(kind === 'walk' ? { origin: origins[i % origins.length] } : {}) }))
  readers.push(...origins.map((origin) => ({ glob: 'docs/handoffs/**', path: 'tests/x.py', kind: 'walk', origin, line: 0, text: 'x'.repeat(120) })))
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'inert-proof-failed', '--json', JSON.stringify({ ...FAILED, readers })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'inert-proof-failed', '--json',
    JSON.stringify({ repo: 'o/r', paths: [], pathsTotal: 0, readers: [], error: 'inert check error: ProofError: git cat-file --batch exited 128' })], { env: EV(home) })
  const all = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(all.map((l) => [l.kind, l.task, l.v]), [['verify-skipped', 't', 1], ['verify-skipped', 't', 1], ['inert-proof-failed', 't', 1],
    ['inert-proof-failed', 't', 1], ['inert-proof-failed', 't', 1]])
  assert.deepEqual([all[0].paths, all[0].pathsTotal, all[0].head, all[1].paths.length, all[1].pathsTotal], [['THREAD.md'], 1, 'd'.repeat(40), 200, 250])
  assert.deepEqual(all[2].readers, [READER])
  assert.equal(all[3].readers.length, 13)
  assert.deepEqual([all[4].readers, all[4].error], [[], 'inert check error: ProofError: git cat-file --batch exited 128'])
})

test('the Inert-path kinds are refused, exit 2 and nothing written, when malformed', (t) => {
  const home = tmpHome(t)
  const drop = (o, k) => { const c = { ...o }; delete c[k]; return c }
  const cases = [
    ['verify-skipped', 'no task', SKIP, []],
    ['inert-proof-failed', 'no task', FAILED, []],
    ['verify-skipped', 'no repo', drop(SKIP, 'repo')],
    ['verify-skipped', 'no paths', drop(SKIP, 'paths')],
    ['verify-skipped', 'no pathsTotal', drop(SKIP, 'pathsTotal')],
    ['verify-skipped', '201 paths', { ...SKIP, paths: Array.from({ length: 201 }, (_, i) => `d/${i}.md`) }],
    ['verify-skipped', 'a negative pathsTotal', { ...SKIP, pathsTotal: -1 }],
    ['inert-proof-failed', 'no repo', drop(FAILED, 'repo')],
    ['inert-proof-failed', 'no paths', drop(FAILED, 'paths')],
    ['inert-proof-failed', 'no readers', drop(FAILED, 'readers')],
    ['inert-proof-failed', 'readers [] with no error', { ...FAILED, readers: [] }],
    ['inert-proof-failed', 'a bad reader kind', { ...FAILED, readers: [{ ...READER, kind: 'step' }] }],
    ['inert-proof-failed', 'a bad origin', { ...FAILED, readers: [{ ...READER, kind: 'walk', origin: 'home' }] }],
    ['inert-proof-failed', '21 readers', { ...FAILED, readers: Array.from({ length: 21 }, () => READER) }],
    ['inert-proof-failed', 'a reader with no glob', { ...FAILED, readers: [drop(READER, 'glob')] }],
    ['inert-proof-failed', 'a reader with an unknown key', { ...FAILED, readers: [{ ...READER, why: 'x' }] }],
    ['inert-proof-failed', 'a negative line', { ...FAILED, readers: [{ ...READER, line: -1 }] }],
    ['inert-proof-failed', 'a 121-character text', { ...FAILED, readers: [{ ...READER, text: 'x'.repeat(121) }] }],
    ['inert-proof-failed', 'a 201-character error', { ...FAILED, readers: [], error: 'e'.repeat(201) }],
    ['inert-proof-failed', 'an empty error', { ...FAILED, readers: [], error: '' }],
  ]
  for (const [kind, name, fields, extra = ['--rollout', 'r', '--task', 't']] of cases) {
    const r = cli(home, ['emit', ...extra, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${kind} ${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, `${kind} ${name}`)
    assert.deepEqual(listing(ev(home)), [], `${kind} ${name}: nothing written`)
  }
})

// ---- the time-lost ledger's kinds (p29-10, ADR 0051): stops, entries, suites and why main moved ----------------------
const CALLS = [{ task: 'a', runId: 'wf_a1', call: 'task' }, { task: 'b' }]
const STOP = { cause: 'usage-limit', inferred: false, calls: CALLS, reason: "Login at its week's line" }
const SLEEP = { cause: 'mac-sleep', inferred: true, at: '2026-10-26T11:00:00.000Z', wake: '2026-10-26T20:00:00.000Z', calls: [] }
const SUITE = 's-0123456789abcdef'
const STARTED = { suite: SUITE, by: 'task', runner: 'agent', sha: 'a'.repeat(40), dirty: true, load: [3.2, 4, 5.5], diff: 'abcdef012345', waited: 12.5, running: 3 }
const ENDED = { suite: SUITE, by: 'task', runner: 'agent', outcome: 'red', seconds: 90.2, load: [1, 2, 3], rc: 1, failing: ['tests/a.py::t'], running: 2 }
const MOVER = { sha: 'c'.repeat(40), kind: 'rollout', rollout: 'other-rollout', task: 'other-task', pr: 'https://github.com/o/r/pull/9', source: 'record' }
const MOVED = { repo: 'o/r', pr: 7, base: 'b'.repeat(40), main: 'c'.repeat(40), inertOnly: true, moversTotal: 2,
  movers: [MOVER, { sha: 'd'.repeat(40), kind: 'peer' }], pathsTotal: 1, globs: ['THREAD.md'], refusal: 1 }

test('the ledger kinds (p29-10) land in <rollout>.jsonl as v 1 with their fields', (t) => {
  const home = tmpHome(t)
  const emit = (task, kind, f) => emitOk(home, ['--rollout', 'r', ...(task ? ['--task', task] : []), '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  emit(null, 'stopped', STOP)
  emit(null, 'stopped', SLEEP)
  emit(null, 'stopped', { cause: 'mac-restart', inferred: true, at: '2026-10-26T10:00:00Z', boot: '2026-10-26T12:00:00.123Z', calls: [] })
  emit(null, 'stopped', { cause: 'dead-lead', inferred: true, at: '2026-10-26T10:00:00Z', calls: Array.from({ length: 64 }, (_, i) => ({ task: `t${i}` })) })
  emit(null, 'lead-entry', { by: 'stage', session: 'sess-1', stop: 'usage-limit' })
  emit(null, 'lead-entry', { by: 'heartbeat' })
  emit('t', 'suite-started', STARTED)
  emit('t', 'suite-ended', ENDED)
  emit(null, 'suite-started', { suite: 's-fedcba9876543210', by: 'completion', runner: 'lead', sha: 'e'.repeat(40), dirty: false })
  emit('t', 'suite-ended', { suite: 's-1111111111111111', by: 'integration', runner: 'lead', outcome: 'noslot', seconds: 0, waited: 60 })
  emit('t', 'suite-ended', { suite: SUITE, by: 'race', runner: 'lead', outcome: 'timeout', seconds: 1800, rc: 124, timeout: 1800, step: 'verifier', failing: [] })
  emit('t', 'base-moved', MOVED)
  emit('t', 'base-moved', { ...MOVED, inertOnly: null, error: 'git fetch origin master failed: exit 128', movers: [], moversTotal: 0 })
  // p57-4: a refused Login, inferred from the lead's transcript, and the entry that resumes from it
  emit(null, 'stopped', { cause: 'login-refused', inferred: true, at: '2026-11-07T05:57:12.000Z', calls: CALLS, reason: 'a payment is past due' })
  emit(null, 'lead-entry', { by: 'heartbeat', stop: 'login-refused' })
  const all = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(all.map((l) => [l.v, l.kind, l.task]), [[1, 'stopped', null], [1, 'stopped', null], [1, 'stopped', null], [1, 'stopped', null],
    [1, 'lead-entry', null], [1, 'lead-entry', null], [1, 'suite-started', 't'], [1, 'suite-ended', 't'], [1, 'suite-started', null],
    [1, 'suite-ended', 't'], [1, 'suite-ended', 't'], [1, 'base-moved', 't'], [1, 'base-moved', 't'], [1, 'stopped', null], [1, 'lead-entry', null]])
  assert.deepEqual([all[13].cause, all[13].reason, all[14].stop], ['login-refused', 'a payment is past due', 'login-refused'])
  assert.deepEqual([all[0].calls, all[0].inferred, all[0].reason], [CALLS, false, "Login at its week's line"])
  assert.deepEqual([all[1].at, all[1].wake, all[2].boot, all[3].calls.length], [SLEEP.at, SLEEP.wake, '2026-10-26T12:00:00.123Z', 64])
  assert.deepEqual([all[4].by, all[4].session, all[4].stop, 'stop' in all[5]], ['stage', 'sess-1', 'usage-limit', false])
  assert.deepEqual([all[6].load, all[6].diff, all[6].running, all[7].failing, all[7].rc], [[3.2, 4, 5.5], 'abcdef012345', 3, ['tests/a.py::t'], 1])
  assert.deepEqual([all[9].outcome, 'rc' in all[9], all[10].timeout, all[10].step], ['noslot', false, 1800, 'verifier'])
  assert.deepEqual([all[11].movers, all[11].inertOnly, all[12].inertOnly, all[12].error], [MOVED.movers, true, null, 'git fetch origin master failed: exit 128'])
})

test('quota-stall (p29-10) takes runId and call; an old line with neither is still valid', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--task', 'q', '--kind', 'quota-stall', '--json', JSON.stringify({ stage: 'implement', detail: 'usage limit', runId: 'wf_q1', call: 'task' })], { env: EV(home) })
  emitOk(home, ['--rollout', 'r', '--task', 'q', '--kind', 'quota-stall', '--json', JSON.stringify({ stage: 'implement', detail: 'usage limit' })], { env: EV(home) })
  const [a, b] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([a.runId, a.call, 'runId' in b, 'call' in b], ['wf_q1', 'task', false, false])
  const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'quota-stall', '--json', JSON.stringify({ call: 'merge' })], { env: EV(home) })
  assert.equal(r.status, 2, r.stderr)
})

test('a heat suite-ended (the Heat hold) is a stopped run or a held wait, with no rc', (t) => {
  const home = tmpHome(t)
  const emit = (f) => emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'suite-ended', '--json', JSON.stringify(f)], { env: EV(home) })
  emit({ suite: SUITE, by: 'task', runner: 'agent', outcome: 'heat', seconds: 42, step: 'verifier', load: [9, 8, 7] })
  emit({ suite: 's-1111111111111111', by: 'integration', runner: 'lead', outcome: 'heat', seconds: 0, waited: 60 })
  const [a, b] = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual([a.outcome, 'rc' in a, a.step, b.outcome, b.waited, 'rc' in b], ['heat', false, 'verifier', 'heat', 60, false])
})

test('the ledger kinds are refused, exit 2 and nothing written, when malformed', (t) => {
  const home = tmpHome(t)
  const drop = (o, k) => { const c = { ...o }; delete c[k]; return c }
  const cases = [
    ['stopped', 'a bad cause', { ...STOP, cause: 'nap' }],
    ['stopped', 'no inferred', drop(STOP, 'inferred')],
    ['stopped', 'no calls', drop(STOP, 'calls')],
    ['stopped', '65 calls', { ...STOP, calls: Array.from({ length: 65 }, (_, i) => ({ task: `t${i}` })) }],
    ['stopped', 'a call with no task', { ...STOP, calls: [{ runId: 'wf_1' }] }],
    ['stopped', 'a call with a bad call', { ...STOP, calls: [{ task: 'a', call: 'merge' }] }],
    ['stopped', 'a call with an unknown key', { ...STOP, calls: [{ task: 'a', slot: 1 }] }],
    ['stopped', 'boot on a dead-lead', { cause: 'dead-lead', inferred: true, at: '2026-10-26T10:00:00Z', boot: '2026-10-26T11:00:00Z', calls: [] }],
    ['stopped', 'boot on a login-refused', { cause: 'login-refused', inferred: true, at: '2026-10-26T10:00:00Z', boot: '2026-10-26T11:00:00Z', calls: [] }],
    ['stopped', 'wake on a login-refused', { cause: 'login-refused', inferred: true, at: '2026-10-26T10:00:00Z', wake: '2026-10-26T11:00:00Z', calls: [] }],
    ['stopped', 'wake missing on a mac-sleep', drop(SLEEP, 'wake')],
    ['stopped', 'wake on a halt', { cause: 'halt', inferred: false, wake: '2026-10-26T11:00:00Z', calls: [] }],
    ['stopped', 'at after wake', { ...SLEEP, at: '2026-10-26T21:00:00Z' }],
    ['stopped', 'an inferred stop with no at', { cause: 'dead-lead', inferred: true, calls: [] }],
    ['stopped', 'a naive at', { ...SLEEP, at: '2026-10-26T11:00:00' }],
    ['stopped', 'a 201-character reason', { ...STOP, reason: 'r'.repeat(201) }],
    ['lead-entry', 'stop: mac-sleep', { by: 'stage', stop: 'mac-sleep' }],
    ['lead-entry', 'a bad by', { by: 'cron' }],
    ['lead-entry', 'no by', { session: 's' }],
    ['suite-started', 'a bad suite id', { ...STARTED, suite: 's-123' }],
    ['suite-started', 'a load of 2 numbers', { ...STARTED, load: [1, 2] }],
    ['suite-started', 'a negative load', { ...STARTED, load: [1, -2, 3] }],
    ['suite-started', 'no sha', drop(STARTED, 'sha')],
    ['suite-started', 'dirty "yes"', { ...STARTED, dirty: 'yes' }],
    ['suite-started', 'a diff that is not 12 hex', { ...STARTED, diff: 'xyz' }],
    ['suite-started', 'a bad runner', { ...STARTED, runner: 'human' }],
    ['suite-ended', 'outcome flaky', { ...ENDED, outcome: 'flaky' }],
    ['suite-ended', '51 failing names', { ...ENDED, failing: Array.from({ length: 51 }, (_, i) => `t${i}`) }],
    ['suite-ended', 'a 201-character failing name', { ...ENDED, failing: ['f'.repeat(201)] }],
    ['suite-ended', 'timeout on a red', { ...ENDED, timeout: 1800 }],
    ['suite-ended', 'rc on a noslot', { ...ENDED, outcome: 'noslot', failing: undefined }],
    ['suite-ended', 'rc on a heat', { ...ENDED, outcome: 'heat', failing: undefined }],
    ['suite-ended', 'rc 256', { ...ENDED, rc: 256 }],
    ['suite-ended', 'negative seconds', { ...ENDED, seconds: -1 }],
    ['suite-ended', 'a bad step', { ...ENDED, step: 'teardown' }],
    ['base-moved', 'no task', MOVED, ['--rollout', 'r']],
    ['base-moved', 'mover kind push', { ...MOVED, movers: [{ sha: 'c'.repeat(40), kind: 'push' }] }],
    ['base-moved', 'mover source vault', { ...MOVED, movers: [{ ...MOVER, source: 'vault' }] }],
    ['base-moved', '21 movers', { ...MOVED, movers: Array.from({ length: 21 }, () => MOVER) }],
    ['base-moved', 'inertOnly "yes"', { ...MOVED, inertOnly: 'yes' }],
    ['base-moved', 'inertOnly null with no error', { ...MOVED, inertOnly: null }],
    ['base-moved', 'no moversTotal', drop(MOVED, 'moversTotal')],
    ['base-moved', 'refusal 0', { ...MOVED, refusal: 0 }],
  ]
  const rolloutLevel = ['stopped', 'lead-entry']
  for (const [kind, name, fields, args = rolloutLevel.includes(kind) ? ['--rollout', 'r'] : ['--rollout', 'r', '--task', 't']] of cases) {
    const r = cli(home, ['emit', ...args, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${kind} ${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, `${kind} ${name}`)
    assert.deepEqual(listing(ev(home)), [], `${kind} ${name}: nothing written`)
  }
})

// p54-14 (ADR 0084 d5): the Engine catch-up's values, each accepted at its kind, and a malformed one refused (a by the
// enums never held stays refused: the ledger kinds' test above keeps `by: cron`).
test('the Engine catch-up (p54-14): its kind, the paused mode, the idle reason, the entry by and stop, and time-lost other', (t) => {
  const home = tmpHome(t)
  const CU = { from: 'a'.repeat(40), to: 'b'.repeat(40), fixes: ['x-p9-1'], release: 'x-p9-2', drainMinutes: 20, shape: 'parallel', outcome: 'moved' }
  const good = [['catch-up', CU], ['catch-up', { from: 'a'.repeat(40), shape: 'serial', outcome: 'not-moved', why: 'his pause' }],
    ['catch-up', { from: 'a'.repeat(40), shape: 'parallel', outcome: 'bound', drainMinutes: 161 }], ['paused', { mode: 'catch-up' }],
    ['idle-slots', { reason: 'catch-up-drain', free: 1, settings: { parallel_ceiling: 2 } }], ['lead-entry', { by: 'catch-up', stop: 'catch-up' }]]
  for (const [kind, f] of good) emitOk(home, ['--rollout', 'r', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  emitOk(home, ['--kind', 'time-lost', '--json', JSON.stringify({ ...TL.record, other: { 'catch-up': 0.5, 'catch-up-drain': 0.25 } })], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'r.jsonl')).map((l) => l.kind), good.map(([k]) => k))
  for (const [kind, f] of [['catch-up', { ...CU, outcome: 'moving' }], ['catch-up', { ...CU, shape: 'chain' }], ['catch-up', { to: CU.to, shape: 'parallel', outcome: 'moved' }],
    ['paused', { mode: 'catch-ups' }]]) {
    const r = cli(home, ['emit', '--rollout', 'r2', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
    assert.equal(r.status, 2, `${kind} ${JSON.stringify(f)}: ${r.stderr}`)
  }
  assert.ok(!listing(ev(home)).includes('r2.jsonl'), 'nothing written for a refused line')
})

// p55-5 (ADR 0085 d3, d5, d6 and d9): the Lead hand-over's values, each accepted at its kind, and a malformed one refused.
test('the Lead hand-over (p55-5): its kind, the paused mode, the idle reason, the entry stop, lead-error handOver and time-lost other', (t) => {
  const home = tmpHome(t)
  const good = [['hand-over', { outcome: 'drain', cause: 'compactions', session: 's1', count: 2 }],
    ['hand-over', { outcome: 'bound', cause: 'lead-error', drainMinutes: 161 }],
    ['hand-over', { outcome: 'handed', listed: true, session: 's1', gated: true }],
    ['hand-over', { outcome: 'not-handed', why: 'his pause' }], ['paused', { mode: 'hand-over' }],
    ['idle-slots', { reason: 'hand-over-drain', free: 1, settings: { parallel_ceiling: 2 } }], ['lead-entry', { by: 'stage', stop: 'hand-over' }],
    ['lead-error', { site: 'command', n: 3, bound: 3, over: true, handOver: true }]]
  for (const [kind, f] of good) emitOk(home, ['--rollout', 'r', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  emitOk(home, ['--kind', 'time-lost', '--json', JSON.stringify({ ...TL.record, other: { 'hand-over': 0.5, 'hand-over-drain': 0.25 } })], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'r.jsonl')).map((l) => l.kind), good.map(([k]) => k))
  for (const [kind, f] of [['hand-over', { outcome: 'handing' }], ['hand-over', { outcome: 'drain', cause: 'compaction' }],
    ['hand-over', { outcome: 'handed', listed: 'yes' }], ['paused', { mode: 'handover' }],
    ['lead-error', { site: 'command', n: 1, bound: 3, handOver: true }]]) {
    const r = cli(home, ['emit', '--rollout', 'r2', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
    assert.equal(r.status, 2, `${kind} ${JSON.stringify(f)}: ${r.stderr}`)
  }
  assert.ok(!listing(ev(home)).includes('r2.jsonl'), 'nothing written for a refused line')
})

// p69-4 (gap 1): a Stage quiet's values, each accepted at its kind; awaits stays mode hard's alone. Its time-lost cause is
// held-by-design's, never stalls' (ADR 0051's p69-2 ranking: a Mac-wide hold by design ranks apart).
test('a Stage quiet (p69-4): the paused mode, the idle reason, the entry stop and time-lost held-by-design quiet, never stalls quiet', (t) => {
  const home = tmpHome(t)
  const good = [['paused', { mode: 'quiet' }], ['idle-slots', { reason: 'quiet-drain', free: 1, settings: { parallel_ceiling: 2 } }],
    ['lead-entry', { by: 'stage', stop: 'quiet' }]]
  for (const [kind, f] of good) emitOk(home, ['--rollout', 'r', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  emitOk(home, ['--kind', 'time-lost', '--json', JSON.stringify({ ...TL.record, byCause: { 'held-by-design': { quiet: 1.5 } } })], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'r.jsonl')).map((l) => l.kind), good.map(([k]) => k))
  const r = cli(home, ['emit', '--rollout', 'r2', '--kind', 'paused', '--json', JSON.stringify({ mode: 'quiet', awaits: ['other-fix'] })], { env: EV(home) })
  assert.equal(r.status, 2, r.stderr)
  assert.ok(!listing(ev(home)).includes('r2.jsonl'), 'nothing written for a refused line')
  const st = cli(home, ['emit', '--kind', 'time-lost', '--json', JSON.stringify({ ...TL.record, id: 'tl-record-q', byCause: { stalls: { quiet: 1.5 } } })], { env: EV(home) })
  assert.equal(st.status, 2, st.stderr)
  assert.match(st.stderr, /stalls causes are among .*\(not 'quiet'\)/)
})

// ADR 0089: the release step's line, one per end and per `not launched` line of a note's ## Release log.
test('release (ADR 0089): its kind with and without a run\'s fields, and time-lost other; refused out of its shape', (t) => {
  const home = tmpHome(t)
  const at = '2026-12-11T03:00:00Z'
  const good = [{ result: 'red', startedAt: at, rc: '1', sha: 'a'.repeat(40), run: 2, log: '/x/release-r-2.log', said: 's'.repeat(300), followup: 'release-red-r' },
    { result: 'held', startedAt: at }]
  for (const f of good) emitOk(home, ['--rollout', 'r', '--kind', 'release', '--json', JSON.stringify(f)], { env: EV(home) })
  emitOk(home, ['--kind', 'time-lost', '--json', JSON.stringify({ ...TL.record, other: { release: 0.5 } })], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'r.jsonl')).map((l) => [l.kind, l.task, l.result, l.run ?? null]),
    [['release', null, 'red', 2], ['release', null, 'held', null]])
  for (const f of [{ result: 'flake', startedAt: at }, { result: 'green' }, { result: 'green', startedAt: at, run: 0 },
    { result: 'green', startedAt: at, said: 's'.repeat(301) }]) {
    const r = cli(home, ['emit', '--rollout', 'r2', '--kind', 'release', '--json', JSON.stringify(f)], { env: EV(home) })
    assert.equal(r.status, 2, `${JSON.stringify(f).slice(0, 80)}: ${r.stderr}`)
  }
  assert.ok(!listing(ev(home)).includes('r2.jsonl'), 'nothing written for a refused line')
})

// ADR 0080 (p47-9): merge-settings.py's four kinds, one line per change of a repo's merge settings and per verdict on it.
const CHANGED = { id: 'a'.repeat(12), repo: 'o/r', branch: 'master', source: 'ruleset', rulesetId: 42, block: 'unreported-context',
  change: 'replaced', context: 'build', newContext: 'build-and-test', before: '{"rules":[]}', after: '{"rules":[]}',
  undo: "printf '%s' '{}' | gh api …", fingerprint: 'b'.repeat(12) }
const LEFT = { repo: 'o/r', block: 'no-runner', cause: 'no-rights', why: 'this gh token has no admin rights on o/r', fingerprint: 'b'.repeat(12) }

test('the merge-settings kinds (ADR 0080) land with their fields, a task required', (t) => {
  const home = tmpHome(t)
  const emit = (kind, f) => emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', kind, '--json', JSON.stringify(f)], { env: EV(home) })
  emit('setting-changed', CHANGED)
  emit('setting-changed', { ...CHANGED, source: 'protection', rulesetId: undefined, change: 'removed', newContext: undefined, block: 'no-runner' })
  emit('setting-left', LEFT)
  emit('setting-restored', { id: 'a'.repeat(12) })
  emit('setting-dismissed', { id: 'a'.repeat(12) })
  const all = lines(path.join(ev(home), 'r.jsonl'))
  assert.deepEqual(all.map((l) => [l.kind, l.task]), [['setting-changed', 't'], ['setting-changed', 't'], ['setting-left', 't'],
    ['setting-restored', 't'], ['setting-dismissed', 't']])
  assert.deepEqual([all[0].rulesetId, all[0].newContext, 'rulesetId' in all[1], all[2].cause], [42, 'build-and-test', false, 'no-rights'])
})

test('the merge-settings kinds are refused, exit 2 and nothing written, when malformed', (t) => {
  const home = tmpHome(t)
  const drop = (o, k) => { const c = { ...o }; delete c[k]; return c }
  const cases = [
    ['setting-changed', 'no task', CHANGED, ['--rollout', 'r']],
    ['setting-changed', 'an id that is not 12 hex', { ...CHANGED, id: 'abc' }],
    ['setting-changed', 'a bad source', { ...CHANGED, source: 'branch' }],
    ['setting-changed', 'a bad block', { ...CHANGED, block: 'merge-gate' }],
    ['setting-changed', 'a bad change', { ...CHANGED, change: 'loosened' }],
    ['setting-changed', 'no undo', drop(CHANGED, 'undo')],
    ['setting-changed', 'rulesetId 0', { ...CHANGED, rulesetId: 0 }],
    ['setting-changed', 'a fingerprint that is not 12 hex', { ...CHANGED, fingerprint: 'x' }],
    ['setting-left', 'a bad cause', { ...LEFT, cause: 'busy' }],
    ['setting-left', 'no why', drop(LEFT, 'why')],
    ['setting-restored', 'no id', {}],
    ['setting-dismissed', 'an id that is not 12 hex', { id: 'zz' }],
  ]
  for (const [kind, name, fields, args = ['--rollout', 'r', '--task', 't']] of cases) {
    const r = cli(home, ['emit', ...args, '--kind', kind, '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${kind} ${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: \S.*\n$/, `${kind} ${name}`)
    assert.deepEqual(listing(ev(home)), [], `${kind} ${name}: nothing written`)
  }
})

test('rollout and task slugs normalise from wikilinks, note paths and any case', (t) => {
  const home = tmpHome(t)
  for (const r of ['[[Foo]]', '/p/Foo.md', 'FOO']) emitOk(home, ['--rollout', r, '--kind', 'resumed'], { env: EV(home) })
  for (const tk of ['[[Bar-Baz]]', '/Users/x/Work/Tasks/Bar-Baz.md', 'BAR-BAZ', '[[bar-baz|alias]]']) {
    emitOk(home, ['--rollout', 'foo', '--task', tk, '--kind', 'lane-taken'], { env: EV(home) })
  }
  assert.deepEqual(listing(ev(home)), ['foo.jsonl'])
  const all = lines(path.join(ev(home), 'foo.jsonl'))
  assert.equal(all.length, 7)
  assert.ok(all.every((l) => l.rollout === 'foo'))
  assert.deepEqual(all.slice(3).map((l) => l.task), ['bar-baz', 'bar-baz', 'bar-baz', 'bar-baz'])
})

test('--json - reads the fields from stdin; non-ASCII is escaped', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'quota-stall', '--json', '-'], { env: EV(home), input: '{"detail":"café — ok"}' })
  const raw = fs.readFileSync(path.join(ev(home), 'r.jsonl'), 'utf8')
  assert.ok(/^[\x00-\x7f]*$/.test(raw), 'ASCII only on disk')
  assert.equal(JSON.parse(raw).detail, 'café — ok')
})

// ---- 7. journal folds ----------------------------------------------------------------------------------------

test('call-journal folds: progress appends, a repeat or a post-terminal fold adds nothing', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  const fold = (o) => emitOk(home, ['--rollout', 'r', '--kind', 'call-journal', '--json', JSON.stringify(o)], { env: EV(home) })
  const count = () => lines(f).length
  fold({ runId: 'w1', status: 'running', tokens: 100, durationMs: 5000 })
  fold({ runId: 'w1', status: 'running', tokens: 100, durationMs: 5000 })
  assert.equal(count(), 1, '(i) an identical mid-run fold is absorbed')
  fold({ runId: 'w1', status: 'running', tokens: 300, durationMs: 9000 })
  assert.equal(count(), 2, '(ii) a mid-run fold with progress appends')
  fold({ runId: 'w1', status: 'completed', tokens: 900, durationMs: 20000 })
  assert.equal(count(), 3, '(iii) the terminal fold lands')
  fold({ runId: 'w1', status: 'completed', tokens: 900, durationMs: 20000 })
  fold({ runId: 'w1', status: 'completed', tokens: 1200, durationMs: 30000 })
  fold({ runId: 'w1', status: 'running', tokens: 5, durationMs: 1 })
  assert.equal(count(), 3, '(iv) nothing lands after a terminal line')
  fold({ runId: 'w2', status: 'killed', tokens: 7 })
  assert.equal(count(), 4, '(v) another runId appends')
  fold({ runId: 'w3', status: 'weird', tokens: 1 })
  fold({ runId: 'w3', status: 'completed', tokens: 2 })
  assert.equal(count(), 6, '(vii) an unknown status is non-terminal: kept, and the completed fold still lands')

  // (vi) The header's reader rule: per runId, the latest terminal line, else the latest line (in flight).
  const r = api(home, `
latest = {}
for raw in open(sys.argv[2]):
    try:
        d = json.loads(raw)
    except ValueError:
        continue
    if d.get("kind") != "call-journal":
        continue
    cur = latest.get(d["runId"])
    if cur is None or d["status"] in m.TERMINAL_STATUSES or cur["status"] not in m.TERMINAL_STATUSES:
        latest[d["runId"]] = d
print(json.dumps({k: [v["status"], v["tokens"]] for k, v in latest.items()}))`, { args: [f] })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), { w1: ['completed', 900], w2: ['killed', 7], w3: ['completed', 2] })
})

// p57-4: a resume keeps its runId and rewrites its journal with a new startTime, so the skip is per (runId, startTime).
test('call-journal folds per segment (p57-4): a resumed segment lands after the first one\'s terminal line; a terminal segment, or a line with no startTime after any terminal line, adds nothing', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  const fold = (o) => emitOk(home, ['--rollout', 'r', '--kind', 'call-journal', '--json', JSON.stringify(o)], { env: EV(home) })
  const count = () => lines(f).length
  fold({ runId: 'w1', status: 'completed', tokens: 500, startTime: 1000 })
  fold({ runId: 'w1', status: 'running', tokens: 600, startTime: 2000 })
  assert.equal(count(), 2, '(i) a non-terminal line for a new segment after another segment\'s terminal line is written')
  fold({ runId: 'w1', status: 'completed', tokens: 900, startTime: 2000 })
  assert.equal(count(), 3, '(ii) the resumed segment\'s terminal line lands')
  fold({ runId: 'w1', status: 'completed', tokens: 999, startTime: 2000 })
  fold({ runId: 'w1', status: 'completed', tokens: 1, startTime: 1000 })
  assert.equal(count(), 3, '(iii) a fold for a segment already terminal adds nothing')
  fold({ runId: 'w1', status: 'completed', tokens: 7 })
  assert.equal(count(), 3, '(iv) a line with no startTime keeps the runId rule: any terminal line skips it')
  fold({ runId: 'w2', status: 'running', tokens: 1 })
  fold({ runId: 'w2', status: 'running', tokens: 1, startTime: 5000 })
  fold({ runId: 'w2', status: 'completed', tokens: 2 })
  fold({ runId: 'w2', status: 'completed', tokens: 3, startTime: 6000 })
  assert.equal(count(), 7, '(v) a no-startTime terminal line holds back no int segment')
  fold({ runId: 'w2', status: 'running', tokens: 9 })
  assert.equal(count(), 7, '(vi) and a later no-startTime fold is skipped by any terminal line of the runId')
})

// p57-4 (gap 7): a hard pause held until named tasks land carries them as `awaits`.
test('paused takes awaits (p57-4): 1 to 8 distinct task slugs on mode hard; refused empty, nine, reserved, malformed or on any other mode', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  const nine = Array.from({ length: 9 }, (_x, i) => `t${i}`)
  for (const awaits of [['other-fix'], nine.slice(0, 8)]) emitOk(home, ['--rollout', 'r', '--kind', 'paused', '--json', JSON.stringify({ mode: 'hard', awaits })], { env: EV(home) })
  assert.deepEqual(lines(f).map((l) => l.awaits.length), [1, 8])
  const refusedCases = [[{ mode: 'hard', awaits: [] }, 'an empty list'], [{ mode: 'hard', awaits: nine }, 'nine'], [{ mode: 'hard', awaits: ['reviews'] }, 'a reserved slug'],
    [{ mode: 'hard', awaits: ['Not A Slug'] }, 'a malformed slug'], [{ mode: 'hard', awaits: ['a', 'a'] }, 'a repeat'],
    ...['soft', 'sign-off', 'catch-up', 'hand-over'].map((mode) => [{ mode, awaits: ['other-fix'] }, `on mode ${mode}`])]
  for (const [fields, name] of refusedCases) {
    const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'paused', '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: paused: /, name)
  }
  assert.equal(lines(f).length, 2, 'nothing refused was written')
})

// p57-4 (gap 4): the Stop hook's lead-wait line, and the one copy of the rule that says which waits are the lead's own.
test('lead-wait (p57-4) lands in <rollout>.jsonl with no reason or one of up to 200 characters, never a task; engine_wait reads WAIT_REASONS by prefix and the cool-downs', (t) => {
  const home = tmpHome(t)
  for (const f of [{}, { reason: 'r'.repeat(200) }]) emitOk(home, ['--rollout', 'r', '--kind', 'lead-wait', '--json', JSON.stringify(f)], { env: EV(home) })
  assert.deepEqual(lines(path.join(ev(home), 'r.jsonl')).map((l) => [l.kind, l.task, (l.reason ?? '').length]), [['lead-wait', null, 0], ['lead-wait', null, 200]])
  for (const [name, args] of [['a 201-character reason', ['--rollout', 'r', '--kind', 'lead-wait', '--json', JSON.stringify({ reason: 'r'.repeat(201) })]],
    ['a task', ['--rollout', 'r', '--task', 't', '--kind', 'lead-wait', '--json', '{}']]]) {
    assert.equal(cli(home, ['emit', ...args], { env: EV(home) }).status, 2, name)
  }
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, 2, 'nothing refused was written')
  const r = api(home, `
reasons = [p + " x" for p in m.WAIT_REASONS] + ["quota cool-down: x", "infra cool-down: y", "  trickle: 1/2", "awaiting lint-debt fix on main",
           "merge-task in flight for PR #5", "", None, "cool-down: x", "release needs your yes", "release: is staging ready?"]
print(json.dumps({"ends": ["lane-freed" in m.LEAD_WAIT_ENDS, "merged" in m.LEAD_WAIT_ENDS, "lead-entry" in m.LEAD_WAIT_ENDS],
                  "engine": [m.engine_wait(x) for x in reasons], "n": len(m.WAIT_REASONS)}))`)
  assert.equal(r.status, 0, r.stderr)
  const got = JSON.parse(r.stdout)
  assert.deepEqual(got.ends, [true, true, false], 'a lane release and a merge end an own wait; a heartbeat entry does not')
  assert.deepEqual(got.engine, [...Array(got.n).fill(true), true, true, true, false, false, false, false, false, false, false],
    'each prefix and both cool-downs are the engine\'s; the audit\'s reason, a merge in flight and a lead\'s own words on a release are not')
})

// p69-4 (gap 5): a lead-wait reason's class, on the 14 reasons the Monthly audit read from this Mac's records (in its
// order), and `class` on the line: question or quiet only, never on the closing form.
test('lead-wait class (p69-4): lead_wait_class reads the audit\'s 14 reasons as engine, quiet, question or none, an unrecognised one as question; class is question or quiet, beside a reason only', (t) => {
  const home = tmpHome(t)
  const REASONS = [
    ['post-rollout release: staging deploy in flight', 'engine'],
    ['post-rollout release: yarn release in flight', 'engine'],
    ['holding launches until the 13:45 Lunch restart passes', 'quiet'],
    [null, null],
    ["drained for the weekly limit on this Login; waiting for Chorus's resume on the next Login (p126-3 and p126-4 stopped between steps)", 'engine'],
    ['hand-over: draining (a Lead hand-over)', 'engine'],
    ['hand-over: draining (a Lead hand-over)', 'engine'],
    ['hand-over: draining (a Lead hand-over)', 'engine'],
    ["8 PRs held for Lachy's picture judgement; soft pause draining", 'question'],
    ["hand-over: draining (a Lead hand-over); 8 PRs held for Lachy's picture judgement", 'question'],
    ['needs you: [[chorus-p133-5-p127-3-read-a-marked-relay-as-the-stages-own]] and 8 picture holds', 'question'],
    ['hand-over: draining (a Lead hand-over)', 'engine'],
    ["lead hand-over draining: p132-6 lead-held for Lachy's picture check; p130-12 set aside plan-blocked for the fresh lead's retry", 'question'],
    ['hand-over: draining until the bound at 09:51, then a continuous fresh lead', 'engine'],
    ['awaiting lint-debt fix on main', 'question'],
    ['gated: x', null],
  ]
  const r = api(home, `print(json.dumps([m.lead_wait_class(x) for x in json.loads(${JSON.stringify(JSON.stringify(REASONS.map(([x]) => x)))})]))`)
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), REASONS.map(([, c]) => c))
  for (const f of [{ reason: 'q', class: 'question' }, { reason: 'q', class: 'quiet' }]) {
    emitOk(home, ['--rollout', 'r', '--kind', 'lead-wait', '--json', JSON.stringify(f)], { env: EV(home) })
  }
  for (const f of [{ reason: 'q', class: 'engine' }, { class: 'quiet' }]) {
    const x = cli(home, ['emit', '--rollout', 'r', '--kind', 'lead-wait', '--json', JSON.stringify(f)], { env: EV(home) })
    assert.equal(x.status, 2, `${JSON.stringify(f)}: ${x.stderr}`)
  }
  assert.deepEqual(lines(path.join(ev(home), 'r.jsonl')).map((l) => l.class), ['question', 'quiet'], 'nothing refused was written')
})

// p57-4 (gap 8): the Mac's sleep log, one file per Mac, outlives pmset's week.
test('machine-sleep (p57-4) lands in machine.jsonl alone, with no rollout or task and at no later than wake; machine is reserved', (t) => {
  const home = tmpHome(t)
  const SLEPT = { at: '2026-11-02T01:00:00.000Z', wake: '2026-11-02T02:00:00.000Z' }
  emitOk(home, ['--kind', 'machine-sleep', '--json', JSON.stringify(SLEPT)], { env: EV(home) })
  emitOk(home, ['--kind', 'machine-sleep', '--json', JSON.stringify({ at: SLEPT.wake, wake: SLEPT.wake })], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['machine.jsonl'])
  assert.deepEqual(lines(path.join(ev(home), 'machine.jsonl')).map((l) => [l.kind, l.rollout, l.task, l.at, l.wake]),
    [['machine-sleep', null, null, SLEPT.at, SLEPT.wake], ['machine-sleep', null, null, SLEPT.wake, SLEPT.wake]])
  for (const [name, args] of [['a rollout', ['--rollout', 'r', '--kind', 'machine-sleep', '--json', JSON.stringify(SLEPT)]],
    ['a task', ['--task', 't', '--kind', 'machine-sleep', '--json', JSON.stringify(SLEPT)]],
    ['at after wake', ['--kind', 'machine-sleep', '--json', JSON.stringify({ at: SLEPT.wake, wake: SLEPT.at })]],
    ['no wake', ['--kind', 'machine-sleep', '--json', JSON.stringify({ at: SLEPT.at })]],
    ['machine as a rollout', ['--rollout', 'machine', '--kind', 'resumed']],
    ['machine as a carried from', ['--rollout', 'r', '--task', 't', '--kind', 'carried', '--json', '{"from":"[[machine]]"}']]]) {
    const r = cli(home, ['emit', ...args], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
  }
  assert.deepEqual(listing(ev(home)), ['machine.jsonl'], 'nothing refused was written')
  assert.equal(lines(path.join(ev(home), 'machine.jsonl')).length, 2)
})

// p71-4 (ADR 0090 § p71-4): Cleared for you, the Stops pass's ledger, in cleared.jsonl alone with no rollout or task.
// A closing line carries did and undo; a began carries its `of` and neither; undoes, markedKey and stage hold their forms.
test('cleared (p71-4) lands in cleared.jsonl alone; a closing line needs did and undo, a began its of; cleared is reserved', (t) => {
  const home = tmpHome(t)
  const BASE = { act: 'signed', source: 'gate', key: 'abcdef012345', home: 't-gate', why: 'his ruling answers it' }
  const CLOSE = { ...BASE, did: 'signed it', undo: 'python3 -B rr sign-ruling --task t-gate --unsign', stage: 'run' }
  const OVER = { act: 'overturned', source: 'gate', key: 'abcdef012345', home: 't-gate', why: 'his words', did: 'undid it',
    undo: 'none: his own act', undoes: 'signed', markedKey: '0123456789ab' }
  const emit = (f) => emitOk(home, ['--kind', 'cleared', '--json', JSON.stringify(f)], { env: EV(home) })
  emit({ ...BASE, act: 'began', of: 'signed', stage: 'run' })
  emit(CLOSE)
  emit({ ...OVER, act: 'began', of: 'overturned', did: undefined, undo: undefined })
  emit(OVER)
  emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'gate-signed', '--json',
    JSON.stringify({ standing: false, gates: 1, by: 'stops-pass' })], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['cleared.jsonl', 'r.jsonl'])
  assert.deepEqual(lines(path.join(ev(home), 'cleared.jsonl')).map((l) => [l.kind, l.rollout, l.task, l.act, l.of, l.undo != null]),
    [['cleared', null, null, 'began', 'signed', false], ['cleared', null, null, 'signed', undefined, true],
      ['cleared', null, null, 'began', 'overturned', false], ['cleared', null, null, 'overturned', undefined, true]])
  assert.equal(lines(path.join(ev(home), 'r.jsonl'))[0].by, 'stops-pass')
  const J = (f) => ['--kind', 'cleared', '--json', JSON.stringify(f)]
  for (const [name, args] of [['a rollout', ['--rollout', 'r', ...J(CLOSE)]], ['a task', ['--task', 't', ...J(CLOSE)]],
    ['a closing line with no undo', J({ ...CLOSE, undo: undefined })], ['a closing line with no did', J({ ...CLOSE, did: undefined })],
    ['a began with its undo', J({ ...BASE, act: 'began', of: 'signed', undo: 'x' })], ['a began with no of', J({ ...BASE, act: 'began' })],
    ['a closing line with an of', J({ ...CLOSE, of: 'signed' })], ['undoes outside its enum', J({ ...OVER, undoes: 'left' })],
    ['undoes on a signed line', J({ ...CLOSE, undoes: 'signed' })], ['an overturned line with no undoes', J({ ...OVER, undoes: undefined })],
    ['markedKey not 12-hex', J({ ...OVER, markedKey: 'xyz' })], ['stage outside run|integration', J({ ...CLOSE, stage: 'lane' })],
    ['a key not 12-hex', J({ ...CLOSE, key: 'abc' })], ['an act outside its enum', J({ ...CLOSE, act: 'dropped' })],
    ['cleared as a rollout', ['--rollout', 'cleared', '--kind', 'resumed']],
    ['a gate-signed by someone else', ['--rollout', 'r', '--task', 't', '--kind', 'gate-signed', '--json', JSON.stringify({ standing: false, gates: 1, by: 'agent' })]]]) {
    const r = cli(home, ['emit', ...args], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
  }
  assert.equal(lines(path.join(ev(home), 'cleared.jsonl')).length, 4, 'nothing refused was written')
  assert.equal(lines(path.join(ev(home), 'r.jsonl')).length, 1)
})

// p72-1 (ADR 0090 § p72-1): the routes' three acts and their fields: handed-back (handedAt, reading, route), taken-back,
// checked (saw), and a precedent signature's `precedent`; and p72-9's tasked (waitsOn, filed). An unknown act still fails; a reading over 80 characters fails.
test('cleared (p72-1, p72-9): handed-back, taken-back, checked and tasked validate with their fields; a long reading is refused', (t) => {
  const home = tmpHome(t)
  const BASE = { source: 'set-aside', key: 'abcdef012345', home: 't-row', why: 'a signed-in session may take it',
    did: 'handed it back', undo: 'python3 -B leg wait-on --rollout r --task t-row --not-taken --overturn' }
  const emit = (f) => emitOk(home, ['--kind', 'cleared', '--json', JSON.stringify(f)], { env: EV(home) })
  emit({ ...BASE, act: 'began', of: 'handed-back', did: undefined, undo: undefined, handedAt: '2026-12-15T00:00:00+00:00' })
  emit({ ...BASE, act: 'handed-back', route: 'sign-in', handedAt: '2026-12-15T00:00:00+00:00',
    recordTs: '2026-12-15T00:00:00.000Z', reading: 'handed back: waits for a Leg' })
  emit({ ...BASE, act: 'taken-back', undo: 'none: his Hand it back is the way on' })
  emit({ ...BASE, act: 'checked', source: 'felt-check', route: 'felt', saw: 'gh pr checks: all green' })
  emit({ ...BASE, act: 'signed', source: 'gate', stage: 'run', route: 'precedent', precedent: 't-earlier' })
  emit({ ...BASE, act: 'tasked', source: 'felt-check', route: 'felt', waitsOn: ['t-check'], filed: 't-check', undo: 'none: drop [[t-check]]' })
  assert.deepEqual(lines(path.join(ev(home), 'cleared.jsonl')).map((l) => [l.act, l.reading ?? l.saw ?? l.precedent ?? l.filed ?? null]),
    [['began', null], ['handed-back', 'handed back: waits for a Leg'], ['taken-back', null],
      ['checked', 'gh pr checks: all green'], ['signed', 't-earlier'], ['tasked', 't-check']])
  const J = (f) => ['--kind', 'cleared', '--json', JSON.stringify(f)]
  for (const [name, args] of [['an act outside its enum', J({ ...BASE, act: 'handed-over' })],
    ['a reading over 80 characters', J({ ...BASE, act: 'handed-back', reading: 'x'.repeat(81) })]]) {
    const r = cli(home, ['emit', ...args], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
  }
  assert.equal(lines(path.join(ev(home), 'cleared.jsonl')).length, 6, 'nothing refused was written')
})

// p72-10 (ADR 0090 § p72-10): S6's schedule run of an item: a scheduled closing line names each rollout note it was placed
// in (`placed`), and no other line carries that field, its own began included.
test('cleared (p72-10): a scheduled line names where its run placed its tasks; placed anywhere else is refused', (t) => {
  const home = tmpHome(t)
  const LINE = { act: 'scheduled', source: 'task-wait', key: 'abcdef012345', home: 't-row', why: 'S6', thenTasks: ['f-fix'],
    waitsOn: ['f-fix'], did: 'scheduled it', undo: 'none: take the stamp off', placed: [{ rollout: 'r-other', tasks: ['f-fix'] }] }
  const J = (f) => ['--kind', 'cleared', '--json', JSON.stringify(f)]
  const BEGAN = { ...LINE, act: 'began', of: 'scheduled', did: undefined, undo: undefined, placed: undefined,
    wasIn: [{ rollout: 'r-old', tasks: ['f-fix'] }] }   // the stale link its --begin found
  emitOk(home, J(BEGAN), { env: EV(home) })
  emitOk(home, J(LINE), { env: EV(home) })
  const ONE = LINE.placed[0]
  for (const [name, f] of [['a scheduled line with no placed', { ...LINE, placed: undefined }],
    ['placed on a began', { ...BEGAN, placed: LINE.placed }], ['placed on a signed line', { ...LINE, act: 'signed' }],
    ['wasIn on a waits line', { ...LINE, act: 'waits', placed: undefined, wasIn: BEGAN.wasIn }],
    ['an empty placed', { ...LINE, placed: [] }], ['a placed entry with an extra key', { ...LINE, placed: [{ ...ONE, at: 'x' }] }],
    ['a placed entry with no tasks', { ...LINE, placed: [{ ...ONE, tasks: [] }] }]]) {
    const r = cli(home, ['emit', ...J(f)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
  }
  assert.deepEqual(lines(path.join(ev(home), 'cleared.jsonl')).map((l) => [l.act, l.placed ?? null]),
    [['began', null], ['scheduled', LINE.placed]], 'nothing refused was written')
})

// p72-2 (ADR 0090 § p72-2): a settled publish's signature: settled (1 to 8 changes of exactly change, task, section and
// date), oldValue and compact, only on a signed line or a began of one; stage leg and compact only beside settled.
test('cleared (p72-2): a settled publish signs with settled, oldValue, compact and stage leg; each misuse is refused', (t) => {
  const home = tmpHome(t)
  const ONE = { change: 'brighter-grey text change', task: 't-own', section: 'Approved gates', date: '2026-12-02' }
  const SIGNED = { act: 'signed', source: 'gate', key: 'abcdef012345', home: 't-own', why: 'his ruling',
    did: 'signed it; settled: …', undo: 'none: put back the old value (x) and publish again', stage: 'leg',
    settled: [ONE], oldValue: 'brighter-grey text change: none recorded on [[t-own]]' }
  const emit = (f) => emitOk(home, ['--kind', 'cleared', '--json', JSON.stringify(f)], { env: EV(home) })
  emit({ ...SIGNED, act: 'began', of: 'signed', did: undefined, undo: undefined, compact: true })
  emit(SIGNED)
  emit({ ...SIGNED, stage: 'run', compact: true })
  assert.deepEqual(lines(path.join(ev(home), 'cleared.jsonl')).map((l) => [l.act, l.stage, l.compact ?? null, l.settled.length]),
    [['began', 'leg', true, 1], ['signed', 'leg', null, 1], ['signed', 'run', true, 1]])
  const J = (f) => ['--kind', 'cleared', '--json', JSON.stringify(f)]
  const HIS = { act: 'his', source: 'gate', key: 'abcdef012345', home: 't-own', why: 'w', did: 'marked it', undo: 'none: x' }
  for (const [name, f] of [['a stage outside run|integration|leg', { ...SIGNED, stage: 'lane' }],
    ['settled not a list', { ...SIGNED, settled: ONE }], ['a settled entry with an extra key', { ...SIGNED, settled: [{ ...ONE, old: 'x' }] }],
    ['a settled date that is no date', { ...SIGNED, settled: [{ ...ONE, date: '2 Dec' }] }],
    ['nine settled changes', { ...SIGNED, settled: Array(9).fill(ONE) }],
    ['an 81-character change', { ...SIGNED, settled: [{ ...ONE, change: 'x'.repeat(81) }] }],
    ['a 1001-character oldValue', { ...SIGNED, oldValue: 'x'.repeat(1001) }], ['settled on a his line', { ...HIS, settled: [ONE] }],
    ['stage leg with no settled', { ...SIGNED, settled: undefined, oldValue: undefined }],
    ['compact with no settled', { ...SIGNED, stage: 'run', settled: undefined, oldValue: undefined, compact: true }],
    ['compact false', { ...SIGNED, compact: false }]]) {
    const r = cli(home, ['emit', ...J(f)], { env: EV(home) })
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
  }
  assert.equal(lines(path.join(ev(home), 'cleared.jsonl')).length, 3, 'nothing refused was written')
})

// p46-2 (ADR 0079 decision 8): one role-call line per role per journal segment, keyed by (runId, startTime, role).
const ROLE_CALL = {
  runId: 'wf_a', startTime: 1794522596016, call: 'task', role: 'master-review', model: 'fable', effort: 'high',
  dispatches: 2, outcome: 'review',
}
const ROLE_CALL_ALL = {
  ...ROLE_CALL, tokens: 1200, fresh: 2, replayed: 1, tokensPartial: true, models: ['claude-fable-5-2', 'claude-opus-5-5'],
  arm: 'fable', climbs: 1, fellBack: true, fableRung: true, refused: true,
}
const omitKey = (o, k) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k))

test('role-call validates with every optional field, and a duplicate (runId, startTime, role) writes one line', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  const emit = (o) => emitOk(home, ['--rollout', 'r', '--task', 't', '--kind', 'role-call', '--json', JSON.stringify(o)], { env: EV(home) })
  emit(ROLE_CALL_ALL)
  const [l] = lines(f)
  assert.deepEqual(omitKey(omitKey(omitKey(omitKey(omitKey(omitKey(l, 'v'), 'ts'), 'host'), 'rollout'), 'task'), 'kind'), ROLE_CALL_ALL)
  emit({ ...ROLE_CALL_ALL, tokens: 9 })
  assert.equal(lines(f).length, 1, 'the same (runId, startTime, role) is skipped, whatever else it holds')
  emit({ ...ROLE_CALL, role: 'builder' })
  emit({ ...ROLE_CALL, startTime: 1794522999999 })
  emit({ ...ROLE_CALL, runId: 'wf_b' })
  assert.equal(lines(f).length, 4, 'another role, segment or runId appends')
  emit({ ...ROLE_CALL, role: 'integrator', call: 'integrate' })
  assert.equal(lines(f).length, 5)
  // p52-2 (ADR 0081 d2): a doubled master review's first reviewer is its own role, fellBack when it reran on the rung.
  emit({ ...ROLE_CALL, role: 'first-reviewer', fellBack: true })
  assert.equal(lines(f).length, 6)
})

test('role-call refusals: its required fields, its closed enums, an arm off a drawn role, a non-int tokens', (t) => {
  const home = tmpHome(t)
  const bad = [
    ['no runId', omitKey(ROLE_CALL, 'runId')], ['no startTime', omitKey(ROLE_CALL, 'startTime')],
    ['no role', omitKey(ROLE_CALL, 'role')], ['no outcome', omitKey(ROLE_CALL, 'outcome')],
    ['a role off the enum', { ...ROLE_CALL, role: 'lead' }], ['a call off the enum', { ...ROLE_CALL, call: 'restart' }],
    ['an arm on the planner', { ...ROLE_CALL, role: 'planner', arm: 'fable' }], ['an arm none', { ...ROLE_CALL, arm: 'none' }],
    ['an arm on the first reviewer (p52-2: outside the draw)', { ...ROLE_CALL, role: 'first-reviewer', arm: 'fable' }],
    ['tokens a string', { ...ROLE_CALL, tokens: '12' }], ['dispatches 0', { ...ROLE_CALL, dispatches: 0 }],
    ['replayed 0', { ...ROLE_CALL, replayed: 0 }], ['fellBack false', { ...ROLE_CALL, fellBack: false }],
    ['refused false (p46-3: true or left out)', { ...ROLE_CALL, refused: false }],
    ['nine models', { ...ROLE_CALL, models: Array.from({ length: 9 }, (_, i) => `m${i}`) }],
    ['a repeated model', { ...ROLE_CALL, models: ['a', 'a'] }], ['startTime a string', { ...ROLE_CALL, startTime: '2026-11-13' }],
  ]
  for (const [what, o] of bad) {
    const r = cli(home, ['emit', '--rollout', 'r', '--task', 't', '--kind', 'role-call', '--json', JSON.stringify(o)], { env: EV(home) })
    assert.equal(r.status, 2, what)
    assert.match(r.stderr, /^run_record: refused: role-call: .*\n$/, what)
  }
  const noTask = cli(home, ['emit', '--rollout', 'r', '--kind', 'role-call', '--json', JSON.stringify(ROLE_CALL)], { env: EV(home) })
  assert.equal(noTask.status, 2, 'a task is required')
  assert.equal(listing(ev(home)).length, 0, 'nothing written')
})

// p46-3 (ADR 0079 decision 6): one fable-share line per arms draw, a task's (its task set); the task stays optional. A
// new line naming the lead is refused (p77-1); a stored one is never re-validated.
const SHARE_LINE = { ceiling: { 'master-review': 1, builder: 0.5 }, share: { 'master-review': 0.5, builder: 0.25 }, pace: 0.5 }

test('fable-share validates with or without a task, with the reading or with a why, and refuses each malformed field', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  const emit = (o, task) => cli(home, ['emit', '--rollout', 'r', ...(task ? ['--task', task] : []), '--kind', 'fable-share', '--json', JSON.stringify(o)], { env: EV(home) })
  const good = [
    [{ ...SHARE_LINE, login: 'login-a', fable: 40, general: 40.5, fetchedAt: '2026-11-13T09:50:00Z' }, 't'],
    [{ ceiling: { builder: 1 }, share: { builder: 0 }, pace: 0, why: 'no store' }, null],
  ]
  for (const [o, task] of good) assert.equal(emit(o, task).status, 0, JSON.stringify(o))
  assert.deepEqual(lines(f).map((l) => [l.task, l.pace]), [['t', 0.5], [null, 0]])
  for (const [what, o] of [
    ['a ceiling above 1', { ...SHARE_LINE, ceiling: { builder: 1.5 } }], ['a role not drawn', { ...SHARE_LINE, share: { planner: 0.5 } }],
    ['the retired lead in ceiling', { ...SHARE_LINE, ceiling: { lead: 1 } }], ['the retired lead in share', { ...SHARE_LINE, share: { lead: 0.5 } }],
    ['a pace above 1', { ...SHARE_LINE, pace: 1.2 }], ['an empty why', { ...SHARE_LINE, why: '' }],
    ['fable a string', { ...SHARE_LINE, fable: '40' }], ['general above 100', { ...SHARE_LINE, general: 101 }],
    ['no pace', omitKey(SHARE_LINE, 'pace')], ['fetchedAt not UTC Z', { ...SHARE_LINE, fetchedAt: '2026-11-13T09:50:00+11:00' }],
  ]) {
    const r = emit(o, 't')
    assert.equal(r.status, 2, what)
    assert.match(r.stderr, /^run_record: refused: fable-share: .*\n$/, what)
  }
  assert.equal(lines(f).length, 2, 'nothing more written')
})

// p46-4 (ADR 0079 d9): the arms reading's line, at most one per Reflection, reflect.py close its writer.
const LADDER_PY = path.join(root, 'skills', '_shared', 'scripts', 'ladder.py')
function armsLine(home) {
  const r = api(home, 'print(json.dumps({"kid": m.arms_key("master-review", "win"), "roles": m.ARMS_ROLES, "counts": m.ARMS_COUNT_KEYS}))')
  assert.equal(r.status, 0, r.stderr)
  const { kid, roles, counts } = JSON.parse(r.stdout)
  const zero = Object.fromEntries(counts.map((k) => [k, 0]))
  const role = { verdict: 'win', from: 50, to: 60, signal: 'win', kid, agreement: 3, held: 'a held reason', item: 'ceiling', ready: true,
    opus: { ...zero, landed: 3 }, fable: { ...zero, landed: 3 }, excluded: { fellBack: 1, fableRung: 0, none: 2 } }
  const side = { before: { tasks: 2, rejected: 1, leftOut: 0, onFable: 0 }, after: { tasks: 1, rejected: 0, fellBack: 0, onOpus: 0 } }
  return { kid, roles, fields: { reflection: RID, since: '2026-11-02T13:00:00.000Z', until: '2026-11-09T13:00:00.000Z',
    roles: { 'master-review': role, builder: { verdict: 'thin', from: null, opus: zero, fable: zero, excluded: { fellBack: 0, fableRung: 0, none: 0 } } },
    plans: { split: '2026-11-04T00:05:00.000Z', week: side, toDate: side },
    fableCalls: { fableRung: 0, plans: 2, 'master-review': 1, builder: 0, investigator: 0, other: 0, firstReviewer: null },
    fellBack: { calls: 1, byKind: { 'master-review': 1 } } } }
}

test('arms (p46-4) lands in reflections.jsonl; arms_key is pinned; ARMS_ROLES is ladder.py\'s SHARE_ROLES', (t) => {
  const home = tmpHome(t)
  const { kid, roles, fields } = armsLine(home)
  assert.equal(kid, crypto.createHash('sha1').update('arms\nmaster-review\nwin').digest('hex').slice(0, 8))
  const lr = spawnSync('python3', ['-B', '-c', `${LOAD}\nprint(json.dumps(m.SHARE_ROLES))`, LADDER_PY], { encoding: 'utf8', cwd: home, env: baseEnv(home) })
  assert.equal(lr.status, 0, lr.stderr)
  assert.deepEqual(roles, JSON.parse(lr.stdout), 'the roles a Reflection reads are the roles [share] may give a Fable share')
  emitOk(home, ['--kind', 'arms', '--json', JSON.stringify(fields)], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'reflections.jsonl'))
  assert.deepEqual([l.v, l.rollout, l.task, l.kind, l.roles['master-review'].kid], [1, null, null, 'arms', kid])
})

// p52-2 (ADR 0081 d2): excluded gains `unreachable` (a doubled master review sits outside the draw), and an older line's
// three-key set still reads; fellBack's byKind may count firstReviewer calls.
test('arms (p52-2): the four-key excluded set, the pre-p52-2 three-key set, and fellBack byKind firstReviewer all validate', (t) => {
  for (const [what, edit] of [
    ['the four-key excluded set', (f) => { f.roles['master-review'].excluded = { fellBack: 1, fableRung: 0, unreachable: 2, none: 2 } }],
    ['the pre-p52-2 three-key set', () => {}],
    ['fellBack byKind firstReviewer', (f) => { f.fellBack = { calls: 2, byKind: { 'master-review': 1, firstReviewer: 1 } }; f.fableCalls.firstReviewer = 3 }],
  ]) {
    const home = tmpHome(t)
    const { fields } = armsLine(home)
    edit(fields)
    const r = cli(home, ['emit', '--kind', 'arms', '--json', JSON.stringify(fields)], { env: EV(home) })
    assert.equal(r.status, 0, `${what}: ${r.stderr}`)
  }
  const home = tmpHome(t)
  const { fields } = armsLine(home)
  fields.roles['master-review'].excluded = { fellBack: 1, unreachable: 2, none: 2 }
  const r = cli(home, ['emit', '--kind', 'arms', '--json', JSON.stringify(fields)], { env: EV(home) })
  assert.equal(r.status, 2, 'control: a set that is neither form is refused')
})

test('arms refusals: an unknown role, a negative count, a bad verdict or signal, an item other than ceiling, a from of 101, a missing opus, a kid of another signal', (t) => {
  const home = tmpHome(t)
  const { fields } = armsLine(home)
  const mr = fields.roles['master-review']
  const withRole = (o) => ({ ...fields, roles: { ...fields.roles, 'master-review': { ...mr, ...o } } })
  const { opus, ...noOpus } = mr
  for (const [what, f] of [
    ['an unknown role', { ...fields, roles: { planner: mr } }], ['the retired lead role (p77-1)', { ...fields, roles: { ...fields.roles, lead: fields.roles.builder } }],
    ['the retired leads count (p77-1)', { ...fields, fableCalls: { ...fields.fableCalls, leads: 1 } }], ['no role', { ...fields, roles: {} }],
    ['a negative count', withRole({ fable: { ...mr.fable, escapes: -1 } })], ['a bad verdict', withRole({ verdict: 'draw' })],
    ['a bad signal', withRole({ signal: 'trade' })], ['an item other than ceiling', withRole({ item: 'trade' })],
    ['a from of 101', withRole({ from: 101 })], ['a missing opus', { ...fields, roles: { 'master-review': noOpus } }],
    ['a kid of another signal', withRole({ signal: 'loss' })], ['ready false', withRole({ ready: false })],
    ['a plans side with per100', { ...fields, plans: { ...fields.plans, week: { ...fields.plans.week, after: { ...fields.plans.week.after, per100: 0 } } } }],
  ]) {
    const r = cli(home, ['emit', '--kind', 'arms', '--json', JSON.stringify(f)], { env: EV(home) })
    assert.equal(r.status, 2, `${what}: ${r.stderr}`)
    assert.match(r.stderr, /^run_record: refused: arms: .*\n$/, what)
  }
  assert.deepEqual(listing(ev(home)), [], 'nothing written')
})

// p46-9 (workspaces ADR 0014 d3): fresh-review's arms line, and the arm and model a review-round carries (fresh-review p2-1).
test('review-arms (p46-9) lands in reflections.jsonl and refuses a bad verdict, extra count keys or a kid of another signal; review-round takes arm and model', (t) => {
  const home = tmpHome(t)
  const r = api(home, 'print(json.dumps({"kid": m.arms_key("fresh-review", "trade-rounds"), "counts": m.REVIEW_ARMS_COUNT_KEYS, "kinds": m.REFLECTION_KINDS}))')
  assert.equal(r.status, 0, r.stderr)
  const { kid, counts, kinds } = JSON.parse(r.stdout)
  assert.ok(kinds.includes('review-arms'))
  const zero = Object.fromEntries(counts.map((k) => [k, 0]))
  const fields = { reflection: RID, since: '2026-11-02T13:00:00.000Z', until: '2026-11-09T13:00:00.000Z', verdict: 'trade',
    opus: { ...zero, rounds: 12, graded: 12 }, fable: { ...zero, rounds: 12, graded: 11 }, excluded: { fallback: 2, none: 3 },
    signal: 'trade-rounds', kid, agreement: 1, held: 'agreement 1 of 3' }
  emitOk(home, ['--kind', 'review-arms', '--json', JSON.stringify(fields)], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'reflections.jsonl'))
  assert.deepEqual([l.rollout, l.task, l.kind, l.kid], [null, null, 'review-arms', kid])
  for (const [what, f] of [
    ['a bad verdict', { ...fields, verdict: 'draw' }], ['a bad signal', { ...fields, signal: 'trade-handsOff' }],
    ['an extra count key', { ...fields, opus: { ...fields.opus, landed: 1 } }], ['a missing excluded key', { ...fields, excluded: { fallback: 2 } }],
    ['a kid of another signal', { ...fields, signal: 'win' }], ['a kid with no signal', (({ signal, ...o }) => o)(fields)],
    ['since after until', { ...fields, since: '2026-11-10T13:00:00.000Z' }],
  ]) {
    const x = cli(home, ['emit', '--kind', 'review-arms', '--json', JSON.stringify(f)], { env: EV(home) })
    assert.equal(x.status, 2, `${what}: ${x.stderr}`)
    assert.match(x.stderr, /^run_record: refused: \S.*\n$/, what)
  }
  assert.equal(lines(path.join(ev(home), 'reflections.jsonl')).length, 1, 'no refused line was written')
  const base = { repo: 'o/r', head: 'abc1234', digest: 'd1', doc: 'docs/reviews/x.md' }
  for (const arm of ['opus', 'fable', 'fallback']) {
    emitOk(home, ['--kind', 'review-round', '--json', JSON.stringify({ ...base, arm, model: 'claude-opus-5-5' })], { env: EV(home) })
  }
  assert.deepEqual(lines(path.join(ev(home), 'reviews.jsonl')).map((x) => x.arm), ['opus', 'fable', 'fallback'])
  for (const bad of [{ arm: 'Fable' }, { model: '' }]) {
    assert.equal(cli(home, ['emit', '--kind', 'review-round', '--json', JSON.stringify({ ...base, ...bad })], { env: EV(home) }).status, 2, JSON.stringify(bad))
  }
})

test('call-journal takes startTime as the journal\'s epoch-ms integer, verbatim', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'r', '--kind', 'call-journal', '--json', '{"runId":"w1","status":"running","startTime":1788422612019}'], { env: EV(home) })
  const [l] = lines(path.join(ev(home), 'r.jsonl'))
  assert.equal(l.startTime, 1788422612019)
})

test('a call-journal fold whose lock stays busy past 5 s warns, exits 0 and writes nothing', (t) => {
  const home = tmpHome(t)
  const f = path.join(ev(home), 'r.jsonl')
  fs.mkdirSync(ev(home))
  fs.writeFileSync(f, '')
  const holder = spawn('python3', ['-B', '-c', 'import fcntl, sys, time\nfd = open(sys.argv[1], "a")\nfcntl.flock(fd, fcntl.LOCK_EX)\nprint("held", flush=True)\ntime.sleep(30)', f], { env: baseEnv(home), stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => holder.kill())
  return new Promise((resolve, reject) => {
    holder.stdout.once('data', () => {
      try {
        const t0 = Date.now()
        const r = cli(home, ['emit', '--rollout', 'r', '--kind', 'call-journal', '--json', '{"runId":"w1","status":"completed"}'], { env: EV(home) })
        assert.ok(Date.now() - t0 >= 4500, 'it waited for the lock')
        assert.equal(r.status, 0)
        assert.match(r.stderr, /^run_record: warning: cannot write .*lock.*\n$/)
        assert.equal(fs.readFileSync(f, 'utf8'), '')
        resolve()
      } catch (e) { reject(e) }
    })
  })
})

// ---- 8. review-round is not deduped ---------------------------------------------------------------------------

test('review-round is never deduped by the writer: idempotency is the emitter\'s job', (t) => {
  const home = tmpHome(t)
  const args = ['--kind', 'review-round', '--json', '{"repo":"r","head":"abc","digest":"d"}']
  emitOk(home, args, { env: EV(home) })
  emitOk(home, args, { env: EV(home) })
  assert.equal(lines(path.join(ev(home), 'reviews.jsonl')).length, 2)
})

// ---- 9. carry ------------------------------------------------------------------------------------------------

test('carried appends to the old and the new rollout files, each line naming its own file', (t) => {
  const home = tmpHome(t)
  emitOk(home, ['--rollout', 'new-r', '--task', 'T1', '--kind', 'carried', '--json', '{"from":"[[Old-R]]"}'], { env: EV(home) })
  assert.deepEqual(listing(ev(home)), ['new-r.jsonl', 'old-r.jsonl'])
  for (const slug of ['old-r', 'new-r']) {
    const [l] = lines(path.join(ev(home), `${slug}.jsonl`))
    assert.equal(l.rollout, slug)
    assert.equal(l.task, 't1')
    assert.equal(l.from, 'old-r')
    assert.equal(l.to, 'new-r')
  }
})

test('carried with the old file unwritable still writes the new one, with a warning', (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(path.join(ev(home), 'old-r.jsonl'), { recursive: true }) // a directory where the file goes
  const r = cli(home, ['emit', '--rollout', 'new-r', '--task', 't1', '--kind', 'carried', '--json', '{"from":"old-r"}'], { env: EV(home) })
  assert.equal(r.status, 0)
  assert.match(r.stderr, /^run_record: warning: cannot write .*old-r\.jsonl.*\n$/)
  assert.equal(lines(path.join(ev(home), 'new-r.jsonl')).length, 1)
})

// ---- 10. the importable API ------------------------------------------------------------------------------------

test('emit() never raises by default: a refusal prints one line and returns False', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
out = []
out.append(m.emit("x", "bogus"))
out.append(m.emit("x", "slot-taken", task="t"))
out.append(m.emit("x", "hold-started", fields={"hold": "foo"}))
print(json.dumps(out))`, { env: EV(home) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [false, false, false])
  const err = r.stderr.split('\n').filter(Boolean)
  assert.equal(err.length, 3)
  for (const l of err) assert.match(l, /^run_record: refused: /)
  assert.deepEqual(listing(ev(home)), [])
})

test('emit(strict=True) raises Refused for a refusal only', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
try:
    m.emit("x", "bogus", strict=True)
    print("no raise")
except m.Refused:
    print("Refused")`, { env: EV(home) })
  assert.equal(r.stdout, 'Refused\n', r.stderr)
  assert.deepEqual(listing(ev(home)), [])
})

test('lane-freed release=origin (ADR 0064): accepted strict with its origin; an ill-typed origin and unknown releases refused', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
out = [m.emit("x", "lane-freed", task="t", fields={"release": "origin", "origin": "o/r"}, strict=True)]
for f in ({"release": "origin", "origin": 7}, {"release": "yield"}):
    try:
        m.emit("x", "lane-freed", task="t", fields=f, strict=True)
        out.append("no raise")
    except m.Refused:
        out.append("Refused")
print(json.dumps(out))`, { env: EV(home) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [true, 'Refused', 'Refused'])
  const lines = fs.readFileSync(path.join(ev(home), 'x.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  assert.equal(lines.length, 1)
  assert.equal(lines[0].release, 'origin')
  assert.equal(lines[0].origin, 'o/r')
})

// p55-3 (ADR 0085 d8): a Lead error's line. Site merge-step alone carries the row's key and the pair it names.
test('lead-error: accepted with and without a task; a bad site, over false, a merge-step line with no row and a row on another site refused', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
row = {"site": "merge-step", "n": 1, "bound": 3, "call": "integrate", "row": {"startedAt": "2026-10-05T10:01+00:00"},
       "passed": "a" * 40, "named": "b" * 40}
out = [m.emit("x", "lead-error", task="t", fields=row, strict=True),
       m.emit("x", "lead-error", fields={"site": "command", "n": 3, "bound": 3, "over": True, "evidence": "usage: x"}, strict=True)]
for f in ({"site": "lane", "n": 1, "bound": 3}, {"site": "command", "n": 1, "bound": 3, "over": False},
          {k: v for k, v in row.items() if k != "row"}, {"site": "pre-check", "n": 1, "bound": 3, "passed": "a" * 40}):
    try:
        m.emit("x", "lead-error", task="t", fields=f, strict=True)
        out.append("no raise")
    except m.Refused:
        out.append("Refused")
print(json.dumps(out))`, { env: EV(home) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [true, true, 'Refused', 'Refused', 'Refused', 'Refused'])
  const got = lines(path.join(ev(home), 'x.jsonl'))
  assert.deepEqual(got.map((l) => [l.task, l.site, l.n, l.over ?? null, l.row ?? null]),
    [['t', 'merge-step', 1, null, { startedAt: '2026-10-05T10:01+00:00' }], [null, 'command', 3, true, null]])
})

test('an unexpected exception while writing is a warning and False, strict or not', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
def boom(*a):
    raise RuntimeError("boom")
m.os.write = boom
print(json.dumps([m.emit("x", "resumed"), m.emit("x", "resumed", strict=True)]))`, { env: EV(home) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [false, false])
  const err = r.stderr.split('\n').filter(Boolean)
  assert.equal(err.length, 2)
  for (const l of err) assert.match(l, /^run_record: warning: cannot write .*boom/)
})

test('a valid emit returns True; events_dir and record_path are pure', (t) => {
  const home = tmpHome(t)
  const r = api(home, `
ok = m.emit("x", "ready", task="t", fields={"pr": 7})
d = m.events_dir(env={"THREAD_EVENTS_DIR": "/a/b", "HOME": "/h"})
h = m.events_dir(env={"HOME": "/h"})
p = m.record_path("[[X]]", env={"XDG_STATE_HOME": "/s", "HOME": "/h"})
print(json.dumps([ok, d, h, p, m.normalise_slug("[[Foo|bar]]")]))`, { env: EV(home, { XDG_STATE_HOME: `${home}/xdg` }) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [true, '/a/b', '/h/.local/state/thread/events', '/s/thread/events/x.jsonl', 'foo'])
  assert.equal(lines(path.join(ev(home), 'x.jsonl')).length, 1)
})

// ---- 11. the header and KINDS agree ----------------------------------------------------------------------------

// Each catalogue entry is `kind [T] fields`, continued on deeper-indented lines. Its field list is what is left
// once the (parenthesised) notes and {nested} settings keys are stripped, up to the first full stop (prose
// follows it), split on , and ; with a trailing ? marking an optional field.
function catalogue(doc) {
  const docLines = doc.split('\n')
  const start = docLines.findIndex((l) => l.startsWith('Kinds'))
  assert.ok(start >= 0, 'a Kinds section')
  const end = docLines.findIndex((l, i) => i > start && /^\S/.test(l))
  const entries = []
  for (const l of docLines.slice(start + 1, end < 0 ? undefined : end)) {
    const m = /^ {2}([a-z][a-z-]*) +(?:(T) +)?(.*)$/.exec(l)
    if (m) entries.push({ kind: m[1], task: m[2] === 'T', text: m[3] })
    else if (l.trim() && entries.length) entries.at(-1).text += ` ${l.trim()}`
  }
  return entries.map(({ kind, task, text }) => {
    let s = text
    while (/\([^()]*\)/.test(s)) s = s.replace(/\([^()]*\)/g, '')
    s = s.replace(/\{[^{}]*\}/g, '').split('.')[0]
    const names = s.split(/[,;]/).map((x) => x.trim()).filter(Boolean)
    for (const n of names) assert.match(n, /^[A-Za-z]+\??$/, `${kind}: catalogue field ${JSON.stringify(n)} parses as a name`)
    const req = names.filter((n) => !n.endsWith('?')).sort()
    const opt = names.filter((n) => n.endsWith('?')).map((n) => n.slice(0, -1)).sort()
    return [kind, [task, req, opt]]
  })
}

test('the docstring catalogue matches KINDS: kinds, the task flag, required and optional fields', (t) => {
  const home = tmpHome(t)
  const r = api(home, `print(json.dumps({"doc": m.__doc__, "terminal": sorted(m.TERMINAL_STATUSES),
    "kinds": {k: [t, sorted(req), sorted(opt)] for k, (t, req, opt) in m.KINDS.items()}}))`)
  assert.equal(r.status, 0, r.stderr)
  const { doc, kinds: spec, terminal } = JSON.parse(r.stdout)
  const kinds = Object.keys(spec).sort()
  const entries = catalogue(doc)
  assert.deepEqual(entries.map(([k]) => k).sort(), kinds, 'the catalogue lists every kind once, and no other')
  for (const [kind, fields] of entries) assert.deepEqual(fields, spec[kind], `${kind}: [task required, required, optional]`)
  assert.ok(!kinds.includes('ceiling-changed'))
  for (const s of terminal) assert.ok(doc.includes(s), `terminal status ${s} in the docstring`)
  assert.match(doc, /Mirror contract \(p15-7\)/)
})

// ---- 12. the python 3.8 floor ----------------------------------------------------------------------------------

// Syntax only: ast.parse(feature_version=(3, 8)) catches match statements and 3.9+ grammar, not stdlib APIs added
// after 3.8 or a runtime `list[str]` subscript outside an annotation. The optional real run below covers those
// wherever an older system python exists.
test('the script parses as python 3.8 and defers annotations', () => {
  const r = spawnSync('python3', ['-B', '-c', 'import ast, sys\nast.parse(open(sys.argv[1]).read(), sys.argv[1], feature_version=(3, 8))', SCRIPT], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.match(fs.readFileSync(SCRIPT, 'utf8'), /^from __future__ import annotations$/m)
})

const SYS_PY = '/usr/bin/python3'
function sysPySkip() {
  if (!fs.existsSync(SYS_PY)) return `no ${SYS_PY}`
  // On macOS /usr/bin/python3 is a shim that pops a GUI install prompt when the command line tools are missing.
  if (process.platform === 'darwin' && spawnSync('xcode-select', ['-p']).status !== 0) return 'no command line tools'
  return false
}

test('one real emit under the system python', { skip: sysPySkip() }, (t) => {
  const home = tmpHome(t)
  const r = cli(home, ['emit', '--rollout', 'r', '--task', 't', '--kind', 'slot-taken', '--json', JSON.stringify({ settings: SETTINGS }), '--ts', '2026-10-04T09:23:00Z'], { env: EV(home), py: SYS_PY })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  const fold = { runId: 'w1', status: 'completed' }
  assert.equal(cli(home, ['emit', '--rollout', 'r', '--kind', 'call-journal', '--json', JSON.stringify(fold)], { env: EV(home), py: SYS_PY }).status, 0)
  for (const ts of ['2026-10-04T09:23:00+1100', '2026-10-04T09:23:00.12Z']) {
    const s = cli(home, ['emit', '--rollout', 'r', '--kind', 'resumed', '--ts', ts], { env: EV(home), py: SYS_PY })
    assert.equal(s.status, 0, `${ts}: ${s.stderr}`)
  }
  const all = lines(path.join(ev(home), 'r.jsonl'))
  assert.equal(all.length, 4)
  assert.deepEqual(all.map((l) => l.ts).filter((x, i) => i !== 1), ['2026-10-04T09:23:00.000Z', '2026-10-03T22:23:00.000Z', '2026-10-04T09:23:00.120Z'])
})
