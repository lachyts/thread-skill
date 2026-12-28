// skills/reflect/scripts/tune.py — the Reflection's only writer of rollouts.toml and the only writer of tunings.jsonl
// (p15-5, ADR 0032; of the settings file's two other writers, inert-paths.py writes only inert_paths and
// rollout-settings.py declare any other key Lachy has ruled on, a Tuning key included, read here as a hand edit): it edits
// only the picked keys, records one `tuning` line per by-hand Reflection, lands and reverts the weekly reading's knobs
// (p21-7, --auto and --revert), and writes nothing when anything is refused.
//
// Hermetic: each case gets its own mkdtemp HOME (so rollouts.toml is <HOME>/.config/thread/rollouts.toml), its own
// THREAD_EVENTS_DIR, an env built from scratch with that HOME as cwd, and a temp git repo whose origin is
// https://github.com/o/r.git (land.sh --origin-slug reads it locally, no network). The scores are built by hand in
// score.py's shape, except where the replace-failure case reads the record back through score.py itself.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { PYC_ENV } from './lib/pyc-env.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TUNE = path.join(root, 'skills', 'reflect', 'scripts', 'tune.py')
const FABLE_SWITCH = path.join(root, 'tests', 'lib', 'fable-switch.py') // the stub, on unless FABLE_STUB says
const SCORE = path.join(root, 'skills', 'reflect', 'scripts', 'score.py')
const SETTINGS = path.join(root, 'skills', '_shared', 'scripts', 'rollout-settings.py')
const RUN_RECORD = path.join(root, 'skills', '_shared', 'scripts', 'run_record.py')
const REAL_GIT = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim()
const TAKES_EFFECT = 'takes effect at the next /thread:schedule (or --regenerate); a rollout note already stamped keeps its own values'

// ---- helpers ----------------------------------------------------------------------------------------------

function tmpHome(t) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reflect-tune-')))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  return home
}

const evDir = (home) => path.join(home, 'events')
const env = (home, extra = {}) => ({ PATH: process.env.PATH, HOME: home, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV, THREAD_EVENTS_DIR: evDir(home), THREAD_FABLE_SWITCH: FABLE_SWITCH, ...extra })
const tomlPath = (home) => path.join(home, '.config', 'thread', 'rollouts.toml')
const tuningsPath = (home) => path.join(evDir(home), 'tunings.jsonl')
const lines = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))

function gitRepo(home, url = 'https://github.com/o/r.git', name = 'repo') {
  const dir = path.join(home, name)
  fs.mkdirSync(dir, { recursive: true })
  execFileSync(REAL_GIT, ['init', '-q', dir])
  if (url) execFileSync(REAL_GIT, ['-C', dir, 'remote', 'add', 'origin', url])
  return dir
}

function writeToml(home, text) {
  const p = tomlPath(home)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text)
  return p
}

const WINDOW = { since: '2026-10-05T00:00:00.000Z', until: '2026-10-05T12:00:00.000Z', activeStart: '2026-10-05T00:00:00.000Z', activeEnd: '2026-10-05T09:00:00.000Z', partial: false }
// score.py's ten scores (p21-2): the old seven, then the Hands-off rate and the Quality and Review churn slots
const HEADLINE = { throughput: 0.857, runningHours: 7, merges: 6, tokensPerMerge: 100000, setAsideRate: 0, conflictRate: 0, quotaStalls: 0,
  handsOffRate: 0.8333, quality: null, reviewChurn: null }
const P = (id, key, from, to, extra = {}) => ({ id, key, from, to, ranAt: from, ranAtCause: null, rule: `${key}-rule`, direction: Math.sign(to - from), evidence: `evidence for ${key}`, agreeing: 0, ...extra })

function writeScores(home, { repo = 'o/r', proposals = [], withheld = [], headline = HEADLINE, window = WINDOW, guardrails, ranAt, rollout = 'demo-rollout', binding = 'slot-bound' } = {}) {
  const p = path.join(home, 'score.json')
  fs.writeFileSync(p, JSON.stringify({ rollout, repo, window, headline, binding: { constraint: binding, why: 'x' }, proposals, withheld, flags: [],
    ...(guardrails ? { guardrails } : {}), ...(ranAt ? { ranAt } : {}) }))
  return p
}

function tune(home, args, { extra = {} } = {}) {
  const r = spawnSync('python3', ['-B', TUNE, ...args], { encoding: 'utf8', cwd: home, env: env(home, extra) })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr }
}

function resolved(home, repo) {
  const r = spawnSync('python3', ['-B', SETTINGS, '--repo', repo], { encoding: 'utf8', cwd: home, env: env(home) })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

// Refused (exit `code`): one `tune: ` line on stderr, the config bytes (or its absence) unchanged, no record.
function refusedNothingWritten(home, args, code, re, before) {
  const r = tune(home, args)
  assert.equal(r.status, code, `stderr: ${r.stderr}`)
  assert.match(r.stderr, re)
  assert.equal(r.stdout, '')
  if (before === null) assert.ok(!fs.existsSync(tomlPath(home)), 'no config created')
  else assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), before, 'the config is byte-identical')
  assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
  return r
}

const CONFIG = [
  '# operator settings',
  '[defaults]',
  'parallel_ceiling = 4',
  '',
  '[guardrails]',
  'quota_stalls = 0',
  '',
  '[repo."o/r"]',
  'parallel_ceiling = 3   # hand-raised for the Chorus run',
  'max_review_rounds = 4',
  '',
].join('\n')

// ---- picks --------------------------------------------------------------------------------------------------

test('pick p1 of p1, p2: only that key changes, its comment kept, and one tuning line lands', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 4, { ranAt: 3, rule: 'slot-bound-raise' }), P('p2', 'max_review_rounds', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CONFIG.replace('parallel_ceiling = 3   # hand', 'parallel_ceiling = 4   # hand'))
  const [l, ...rest] = lines(tuningsPath(home))
  assert.equal(rest.length, 0)
  assert.equal(l.kind, 'tuning')
  assert.equal(l.rollout, 'demo-rollout')
  assert.equal(l.task, null)
  assert.match(l.id, /^t-\d{8}T\d{6}Z-[0-9a-f]{6}$/)
  assert.equal(l.v, 2, 'a tuning line is v2: its ten scores')
  assert.equal(l.repo, 'o/r')
  assert.deepEqual(l.window, WINDOW)
  assert.deepEqual(l.scores, HEADLINE)
  assert.equal(l.binding, 'slot-bound')
  assert.deepEqual(l.applied, [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'evidence for parallel_ceiling', agreeing: 0 }])
  assert.equal(r.stdout.split('\n').filter(Boolean).at(-1), `applied parallel_ceiling 3 → 4 for o/r: ${TAKES_EFFECT}`)
  assert.match(r.stdout, new RegExp(`^recorded ${l.id} in `))
  assert.deepEqual(resolved(home, repo).settings.parallel_ceiling, { value: 4, source: 'file:repo' })
})

test('a proposal carrying a trade and a caution (p21-2) is pickable: they are Lachy\'s call, not a withhold', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 2, { rule: 'quota-bound-lower', serves: ['quotaStalls'], risks: ['throughput'],
    trade: null, caution: 'risks throughput, breached (4.667 running h against 4.0 h, <= 1 running h per task): a Guardrail against a Guardrail, Lachy decides' }),
  P('p2', 'max_review_rounds', 4, 5, { rule: 'review-rounds-raise', serves: ['handsOffRate'], risks: ['quality'], trade: { gains: ['handsOffRate'], costs: ['quality'] }, caution: null })] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1,p2', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(lines(tuningsPath(home))[0].applied.map((a) => [a.key, a.from, a.to, a.rule]),
    [['parallel_ceiling', 3, 2, 'quota-bound-lower'], ['max_review_rounds', 4, 5, 'review-rounds-raise']])
})

test('two picks: one line carrying both applied entries; a repeated id counts once', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 4), P('p2', 'max_review_rounds', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1,p2,p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  const all = lines(tuningsPath(home))
  assert.equal(all.length, 1)
  assert.deepEqual(all[0].applied.map((a) => [a.key, a.from, a.to]), [['parallel_ceiling', 3, 4], ['max_review_rounds', 4, 5]])
  const s = resolved(home, repo).settings
  assert.deepEqual([s.parallel_ceiling, s.max_review_rounds], [{ value: 4, source: 'file:repo' }, { value: 5, source: 'file:repo' }])
  assert.equal(r.stdout.split('\n').filter((x) => x.startsWith('applied ')).length, 2)
})

test('the first Tuning on a repo: no config, a [defaults]-only one, a comment-only one', (t) => {
  for (const [name, text, from, expected] of [
    ['no config', null, 4, '[repo."o/r"]\nparallel_ceiling = 5\n'],
    ['[defaults] only', '[defaults]\nparallel_ceiling = 2\n', 2, '[defaults]\nparallel_ceiling = 2\n\n[repo."o/r"]\nparallel_ceiling = 3\n'],
    ['comment only', '# nothing yet\n', 4, '# nothing yet\n\n[repo."o/r"]\nparallel_ceiling = 5\n'],
  ]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    if (text !== null) writeToml(home, text)
    const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', from, from + 1)] })
    const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
    assert.equal(r.status, 0, `${name}: ${r.stderr}`)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), expected, name)
    assert.deepEqual(resolved(home, repo).settings.parallel_ceiling, { value: from + 1, source: 'file:repo' }, name)
    assert.equal(lines(tuningsPath(home)).length, 1, name)
  }
})

test('a table without the key gets it inserted after its last key; the repo key matches ignoring case', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const text = '[repo."O/R"]\nmax_review_rounds = 4  # kept\n\n[repo."o/other"]\nparallel_ceiling = 9\n'
  writeToml(home, text)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), '[repo."O/R"]\nmax_review_rounds = 4  # kept\nparallel_ceiling = 5\n\n[repo."o/other"]\nparallel_ceiling = 9\n')
})

// [notify] is retired (ADR 0075 d2): rollout-settings.py skips it whole and a Tuning never touches it. tune.py edits
// rollouts.toml line by line, so the table survives byte for byte, and the result still resolves it as retired.
const NOTIFY_CONFIG = '[defaults]\nparallel_ceiling = 4\n\n[notify]\nntfy_topic = "t"   # the needs-you fallback\n'

test('a config ending in [notify] gains [repo."o/r"] after a Tuning, the [notify] lines byte for byte', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, NOTIFY_CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), `${NOTIFY_CONFIG}\n[repo."o/r"]\nparallel_ceiling = 5\n`)
  // The CLI never reads the retired table: it names it in `retired` and prints no notify key.
  const out = resolved(home, repo)
  assert.deepEqual(out.retired, ['notify'])
  assert.ok(!('notify' in out), 'no notify key')
})

test('an O/R origin is accepted for scores on o/r', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home, 'git@github.com:O/R.git')
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.match(fs.readFileSync(tomlPath(home), 'utf8'), /^\[repo\."o\/r"\]\nparallel_ceiling = 5\n$/)
})

test('a symlinked config: the target is edited and the link kept', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const target = path.join(home, 'dotfiles', 'rollouts.toml')
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, CONFIG)
  fs.mkdirSync(path.dirname(tomlPath(home)), { recursive: true })
  fs.symlinkSync(target, tomlPath(home))
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 4)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.ok(fs.lstatSync(tomlPath(home)).isSymbolicLink(), 'the link stays a link')
  assert.match(fs.readFileSync(target, 'utf8'), /^parallel_ceiling = 4 {3}# hand-raised/m)
  assert.deepEqual(fs.readdirSync(path.dirname(target)), ['rollouts.toml'], 'no temp file left beside the target')
})

test('--dry-run prints the diff and the line it would write, and writes nothing', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo, '--dry-run'])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^\+parallel_ceiling = 5$/m)
  assert.match(r.stdout, /^would record t-\S+ in \S+tunings\.jsonl: \{/m)
  assert.ok(!fs.existsSync(path.join(home, '.config')), 'no config, no directory')
  assert.ok(!fs.existsSync(evDir(home)))
})

// ---- identity -----------------------------------------------------------------------------------------------

test('identity: no origin, another repo, or a --repo that is no directory is refused, nothing written', (t) => {
  const home = tmpHome(t)
  writeToml(home, CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 4)] })
  refusedNothingWritten(home, ['--scores', scores, '--pick', 'p1', '--repo', gitRepo(home, null, 'bare')], 2, /^tune: --repo \S+ has no GitHub origin \(land\.sh exit 4\)/, CONFIG)
  refusedNothingWritten(home, ['--scores', scores, '--pick', 'p1', '--repo', gitRepo(home, 'https://github.com/o/other.git', 'other')], 2, /^tune: --repo \S+ is o\/other, but the scores are for o\/r\n$/, CONFIG)
  refusedNothingWritten(home, ['--scores', scores, '--pick', 'p1', '--repo', path.join(home, 'nope')], 2, /^tune: --repo \S+ is not a directory\n$/, CONFIG)
  refusedNothingWritten(home, ['--scores', scores, '--pick', 'p1'], 2, /^tune: --pick needs --repo/, CONFIG)
})

// ---- refusals -----------------------------------------------------------------------------------------------

test('refused with exit 2 and nothing written: stale from, unknown, withheld and same-key picks, dotted and inline forms', (t) => {
  const cases = [
    ['a stale from', CONFIG, [P('p1', 'parallel_ceiling', 4, 5)], [], 'p1', /^tune: p1's from is stale: parallel_ceiling is 3 now, not 4/],
    ['an unknown id', CONFIG, [P('p1', 'parallel_ceiling', 3, 4)], [], 'p9', /^tune: p9 is no proposal in the scores/],
    ['a withheld id', CONFIG, [P('p1', 'parallel_ceiling', 3, 4)], [{ ...P('p2', 'max_plan_rounds', 3, 3), reason: 'already at 3' }], 'p2', /^tune: p2 is withheld \(already at 3\)/],
    ['two picks on one key', CONFIG, [P('p1', 'parallel_ceiling', 3, 4), P('p2', 'parallel_ceiling', 3, 2)], [], 'p1,p2', /^tune: two picks on one key \(parallel_ceiling\)/],
    ['a dotted key under [repo]', '[repo]\n"o/r".parallel_ceiling = 3\n', [P('p1', 'parallel_ceiling', 3, 4)], [], 'p1', /dotted or inline-table form/],
    ['a top-level dotted key', 'repo."o/r".parallel_ceiling = 3\n', [P('p1', 'parallel_ceiling', 3, 4)], [], 'p1', /dotted or inline-table form/],
    ['an inline table', 'repo = { "o/r" = { parallel_ceiling = 3 } }\n', [P('p1', 'parallel_ceiling', 3, 4)], [], 'p1', /dotted or inline-table form/],
    ['a refused config', '[defaults]\nparallel_ceiling = 0\n', [P('p1', 'parallel_ceiling', 3, 4)], [], 'p1', /^tune: rollout-settings: \S+rollouts\.toml:2: \[defaults\] parallel_ceiling must be an integer >= 1/],
  ]
  for (const [name, text, proposals, withheld, pick, re] of cases) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, text)
    const scores = writeScores(home, { proposals, withheld })
    refusedNothingWritten(home, ['--scores', scores, '--pick', pick, '--repo', repo], 2, re, text)
  }
})

test('usage: --pick and --record-only are exclusive and one is required (--auto and --revert too)', (t) => {
  const home = tmpHome(t)
  const scores = writeScores(home)
  for (const args of [['--scores', scores], ['--scores', scores, '--pick', 'p1', '--record-only'],
    ['--scores', scores, '--auto', '--revert', 't-x', '--reflection', 'r-x']]) {
    const r = tune(home, args)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /^tune: /)
  }
})

// ---- partial failure ----------------------------------------------------------------------------------------

test('an unwritable events dir: exit 1, the config untouched (an absent one stays absent, no dir left)', (t) => {
  for (const text of [CONFIG, null]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    if (text !== null) writeToml(home, text)
    fs.writeFileSync(path.join(home, 'afile'), '')
    const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', text ? 3 : 4, text ? 4 : 5)] })
    const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo], { extra: { THREAD_EVENTS_DIR: path.join(home, 'afile', 'events') } })
    assert.equal(r.status, 1, r.stderr)
    assert.match(r.stderr, /run_record: warning: cannot write/)
    assert.match(r.stderr, /^tune: nothing applied: the Reflection's line could not be written/m)
    if (text === null) assert.ok(!fs.existsSync(path.join(home, '.config')), 'the created directory is removed again')
    else {
      assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), text)
      assert.deepEqual(fs.readdirSync(path.dirname(tomlPath(home))), ['rollouts.toml'], 'no temp file left')
    }
  }
})

test('a config directory that cannot be made: exit 1 with one tune: line, no traceback, nothing written', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const locked = path.join(home, 'locked')
  fs.mkdirSync(locked)
  const config = path.join(locked, 'thread', 'rollouts.toml')
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  fs.chmodSync(locked, 0o555)
  let r
  try {
    r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo, '--config', config])
  } finally {
    fs.chmodSync(locked, 0o755)
  }
  assert.equal(r.status, 1, r.stderr)
  assert.match(r.stderr, /^tune: cannot write next to .*rollouts\.toml: .*Permission denied.*\n$/)
  assert.doesNotMatch(r.stderr, /Traceback/)
  assert.equal(r.stdout, '')
  assert.deepEqual(fs.readdirSync(locked), [], 'no directory made')
  assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
})

// One Slot-bound run at ceiling 3 through run_record's own emit, for score.py to read back.
function slotBoundRecord(home) {
  const ev = []
  for (const [i, s] of ['a', 'b', 'c'].entries()) {
    const free = `2026-10-05T04:${i}0:00Z`
    const done = `2026-10-05T04:${i}5:00Z`
    ev.push(['2026-10-05T00:00:00Z', 'slot-taken', s, { settings: { parallel_ceiling: 3, max_review_rounds: 4, max_iterations: 3, max_plan_rounds: 3 } }],
      [free, 'slot-freed', s, { outcome: 'ready' }], [free, 'ready', s, {}], [free, 'lane-taken', s, {}],
      [done, 'lane-freed', s, { release: 'merge' }], [done, 'merged', s, {}])
  }
  ev.sort((x, y) => Date.parse(x[0]) - Date.parse(y[0]))
  const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("rr", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'for ts, kind, task, f in json.load(sys.stdin):', '    assert m.emit("demo-rollout", kind, task, f, ts=ts, strict=True)'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', body, RUN_RECORD], { encoding: 'utf8', cwd: home, env: env(home), input: JSON.stringify(ev) })
  assert.equal(r.status, 0, r.stderr)
}

test('a replace failure after the line landed: exit 1, the config unchanged, a voids line; score.py ignores the void', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 4, { ranAt: 3, rule: 'slot-bound-raise' })] })
  const harness = [
    'import importlib.util, sys',
    'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
    'tune = importlib.util.module_from_spec(spec); spec.loader.exec_module(tune)',
    'def boom(*a, **k):',
    '    raise OSError(28, "No space left on device")',
    'tune.os.replace = boom',
    'sys.exit(tune.main(sys.argv[2:]))',
  ].join('\n')
  const r = spawnSync('python3', ['-B', '-c', harness, TUNE, '--scores', scores, '--pick', 'p1', '--repo', repo], { encoding: 'utf8', cwd: home, env: env(home) })
  assert.equal(r.status, 1, r.stderr)
  assert.match(r.stderr, /^tune: rollouts\.toml was not written \(.*No space left on device\): nothing applied; t-\S+ voided by t-\S+\n$/)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CONFIG)
  assert.deepEqual(fs.readdirSync(path.dirname(tomlPath(home))), ['rollouts.toml'])
  const [applied, voids] = lines(tuningsPath(home))
  assert.equal(applied.applied.length, 1)
  assert.equal(voids.voids, applied.id)
  assert.deepEqual(voids.applied, [])
  assert.deepEqual(voids.scores, applied.scores)
  // score.py: the voided Tuning neither agrees with a new proposal nor serves as its cause
  slotBoundRecord(home)
  const sj = path.join(home, 'settings.json')
  fs.writeFileSync(sj, JSON.stringify(resolved(home, repo)))
  const s = spawnSync('python3', ['-B', SCORE, '--rollout', 'demo-rollout', '--until', '2026-10-05T06:00:00Z', '--settings', sj], { encoding: 'utf8', cwd: home, env: env(home) })
  assert.equal(s.status, 0, s.stderr)
  const out = JSON.parse(s.stdout)
  assert.equal(out.binding.constraint, 'slot-bound')
  assert.deepEqual(out.proposals.map((p) => [p.key, p.from, p.to, p.agreeing]), [['parallel_ceiling', 3, 4, 0]])
})

// ---- record-only --------------------------------------------------------------------------------------------

test('--record-only writes one line with applied [] and never reads the config (a refused one included)', (t) => {
  const home = tmpHome(t)
  const bad = writeToml(home, '[defaults]\nparallel_ceiling = 0\n')
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 4)] })
  const r = tune(home, ['--scores', scores, '--record-only'])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  const [l, ...rest] = lines(tuningsPath(home))
  assert.equal(rest.length, 0)
  assert.deepEqual(l.applied, [])
  assert.deepEqual(l.scores, HEADLINE)
  assert.match(r.stdout, new RegExp(`^recorded ${l.id} in \\S+: no Tuning applied`))
  assert.equal(fs.readFileSync(bad, 'utf8'), '[defaults]\nparallel_ceiling = 0\n')
})

test('--record-only from a trickle-bound score (p28-6) keeps its binding on the tuning line', (t) => {
  const home = tmpHome(t)
  const r = tune(home, ['--scores', writeScores(home, { binding: 'trickle-bound' }), '--record-only'])
  assert.equal(r.status, 0, r.stderr)
  const [l] = lines(tuningsPath(home))
  assert.equal(l.binding, 'trickle-bound')
})

test('--record-only from a last-start-bound score (p28-7) keeps its binding on the tuning line', (t) => {
  const home = tmpHome(t)
  const r = tune(home, ['--scores', writeScores(home, { binding: 'last-start-bound' }), '--record-only'])
  assert.equal(r.status, 0, r.stderr)
  const [l] = lines(tuningsPath(home))
  assert.equal(l.binding, 'last-start-bound')
})

test('--record-only from a stale seven-score headline (a v1 score.json) records the three new keys as null', (t) => {
  const home = tmpHome(t)
  const { handsOffRate, quality, reviewChurn, ...seven } = HEADLINE
  const r = tune(home, ['--scores', writeScores(home, { headline: seven }), '--record-only'])
  assert.equal(r.status, 0, r.stderr)
  const [l] = lines(tuningsPath(home))
  assert.equal(l.v, 2)
  assert.deepEqual(l.scores, { ...seven, handsOffRate: null, quality: null, reviewChurn: null })
})

test('null repo: --record-only writes nothing and says so (exit 0); --pick is exit 2', (t) => {
  const home = tmpHome(t)
  const scores = writeScores(home, { repo: null })
  const r = tune(home, ['--scores', scores, '--record-only'])
  assert.equal(r.status, 0)
  assert.equal(r.stdout, '')
  assert.equal(r.stderr, 'tune: not recorded: the scores carry no repo (no GitHub origin), so no baseline is kept\n')
  assert.ok(!fs.existsSync(evDir(home)))
  refusedNothingWritten(home, ['--scores', scores, '--pick', 'p1', '--repo', gitRepo(home)], 2, /^tune: p1 is no proposal in the scores \(proposals: none\)/, null)
})

// ---- --close (p21-6, ADR 0037 d4): close-score.py's record-only line, one per rollout ----------------------------

// A tunings.jsonl line written by hand in run_record's shape (the guard reads lines, it never re-validates them).
const handLine = (over = {}) => JSON.stringify({ v: 2, ts: '2026-10-05T12:00:00.000Z', host: 'h', rollout: 'demo-rollout', task: null,
  kind: 'tuning', id: 't-hand', repo: 'o/r', window: WINDOW, scores: HEADLINE, applied: [], ...over })

test('--record-only --close completion stamps close; a second run writes nothing and names the first line', (t) => {
  const home = tmpHome(t)
  const scores = writeScores(home)
  const r = tune(home, ['--scores', scores, '--record-only', '--close', 'completion'])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  const [l, ...rest] = lines(tuningsPath(home))
  assert.equal(rest.length, 0)
  assert.equal(l.close, 'completion')
  assert.deepEqual(l.applied, [])
  assert.match(r.stdout, new RegExp(`^recorded ${l.id} in \\S+: no Tuning applied`))
  const again = tune(home, ['--scores', scores, '--record-only', '--close', 'completion'])
  assert.equal(again.status, 0, again.stderr)
  assert.equal(again.stdout, `already recorded ${l.id} (completion) in ${tuningsPath(home)}: nothing written\n`)
  assert.equal(again.stderr, '')
  const sup = tune(home, ['--scores', scores, '--record-only', '--close', 'supersede'])
  assert.equal(sup.stdout, `already recorded ${l.id} (completion) in ${tuningsPath(home)}: nothing written\n`, 'one close line per rollout, whatever the kind')
  assert.equal(lines(tuningsPath(home)).length, 1)
})

test('--close is not blocked by a by-hand line, another rollout\'s close line, a voided close line or a malformed line', (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(evDir(home), { recursive: true })
  fs.writeFileSync(tuningsPath(home), [
    handLine({ id: 't-byhand' }),
    handLine({ id: 't-other', rollout: 'other-rollout', close: 'completion' }),
    handLine({ id: 't-void', close: 'completion' }),
    handLine({ id: 't-voider', voids: 't-void' }),
    '{"kind": "tuning", "rollout": "demo-rollout", "close": "completion", "id": "t-cut',
    '',
  ].join('\n'))
  const r = tune(home, ['--scores', writeScores(home), '--record-only', '--close', 'supersede'])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^recorded t-\S+ in /)
  const raw = fs.readFileSync(tuningsPath(home), 'utf8').split('\n').filter(Boolean)
  assert.equal(raw.length, 6, 'the five seeded lines and the new one')
  const last = JSON.parse(raw.at(-1))
  assert.equal(last.close, 'supersede')
  assert.equal(last.rollout, 'demo-rollout')
})

test('--close over a tunings.jsonl that cannot be read: exit 1, nothing written', { skip: process.getuid?.() === 0 && 'root ignores the mode' }, (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(evDir(home), { recursive: true })
  fs.writeFileSync(tuningsPath(home), `${handLine({ id: 't-byhand' })}\n`)
  fs.chmodSync(tuningsPath(home), 0o000)
  t.after(() => { try { fs.chmodSync(tuningsPath(home), 0o644) } catch { /* gone */ } })
  const r = tune(home, ['--scores', writeScores(home), '--record-only', '--close', 'completion'])
  fs.chmodSync(tuningsPath(home), 0o644)
  assert.equal(r.status, 1, r.stderr)
  assert.equal(r.stdout, '')
  assert.match(r.stderr, /^tune: tunings\.jsonl cannot be read: .*Permission denied.*: nothing written\n$/)
  assert.equal(lines(tuningsPath(home)).length, 1)
})

test('--close needs --record-only; a bad --close value is refused; both write nothing', (t) => {
  const home = tmpHome(t)
  writeToml(home, CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 3, 4, { ranAt: 3, rule: 'slot-bound-raise' })] })
  refusedNothingWritten(home, ['--scores', scores, '--pick', 'p1', '--repo', gitRepo(home), '--close', 'completion'], 2, /^tune: --close needs --record-only\n$/, CONFIG)
  refusedNothingWritten(home, ['--scores', scores, '--record-only', '--close', 'weekly'], 2, /^tune: argument --close: invalid choice/, CONFIG)
})

// ---- a serial score (p24-4): serial-score.py's, recorded only as its close line -------------------------------------

const SERIAL_HEADLINE = { throughput: 2.333, runningHours: 3, merges: 7, tokensPerMerge: null, setAsideRate: null, conflictRate: null,
  quotaStalls: null, handsOffRate: 0.8571, quality: 0.8571, reviewChurn: null }
function writeSerial(home, over = {}) {
  const p = path.join(home, 'serial-score.json')
  fs.writeFileSync(p, JSON.stringify({ rollout: 'demo-rollout', repo: null, shape: 'serial', window: WINDOW, headline: SERIAL_HEADLINE,
    binding: null, proposals: [], withheld: [], flags: [], ...over }))
  return p
}

test('a serial score records one close line: shape serial, repo null, its null scores kept; a second run writes nothing', (t) => {
  const home = tmpHome(t)
  const scores = writeSerial(home)
  const r = tune(home, ['--scores', scores, '--record-only', '--close', 'completion'])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  const [l, ...rest] = lines(tuningsPath(home))
  assert.equal(rest.length, 0)
  assert.deepEqual([l.shape, l.repo, l.close, l.applied, l.scores.quotaStalls, l.scores.merges, 'binding' in l], ['serial', null, 'completion', [], null, 7, false])
  assert.match(r.stdout, new RegExp(`^recorded ${l.id} in \\S+: no Tuning applied \\(a serial chain's close line: never a baseline\\)\n$`))
  const again = tune(home, ['--scores', scores, '--record-only', '--close', 'completion'])
  assert.equal(again.stdout, `already recorded ${l.id} (completion) in ${tuningsPath(home)}: nothing written\n`)
  assert.equal(lines(tuningsPath(home)).length, 1)
})

test('a serial score is refused, exit 2 and nothing written, by --record-only with no --close and by --pick, --auto and --revert', (t) => {
  const home = tmpHome(t)
  writeToml(home, CONFIG)
  const scores = writeSerial(home)
  refusedNothingWritten(home, ['--scores', scores, '--record-only'], 2, /^tune: a serial score is recorded only as its close line/, CONFIG)
  const repo = gitRepo(home)
  const rid = 'r-20261015T000000Z-abcdef'
  for (const args of [['--pick', 'p1', '--repo', repo], ['--auto', '--repo', repo, '--reflection', rid],
    ['--revert', 't-20261005T000000Z-abcdef', '--repo', repo, '--reflection', rid]]) {
    refusedNothingWritten(home, ['--scores', scores, ...args], 2, /^tune: a serial score proposes no Tuning/, CONFIG)
  }
})

test('a null repo with --close still writes nothing (exit 0); --dry-run --close prints the line with its close and writes nothing', (t) => {
  const home = tmpHome(t)
  const r = tune(home, ['--scores', writeScores(home, { repo: null }), '--record-only', '--close', 'completion'])
  assert.equal(r.status, 0)
  assert.equal(r.stdout, '')
  assert.equal(r.stderr, 'tune: not recorded: the scores carry no repo (no GitHub origin), so no baseline is kept\n')
  assert.ok(!fs.existsSync(evDir(home)))
  const d = tune(home, ['--scores', writeScores(home), '--record-only', '--close', 'completion', '--dry-run'])
  assert.equal(d.status, 0, d.stderr)
  assert.match(d.stdout, /^would record t-\S+ in \S+: \{.*"close": "completion"\}\n$/)
  assert.ok(!fs.existsSync(evDir(home)))
})

// ---- --auto and --revert (p21-7, ADR 0037 d5): the weekly reading's own landings ------------------------------------
// reflections.jsonl's lines are written by hand in run_record's shape; the knob id comes from run_record.knob_key itself.

const R0 = 'r-20261001T000000Z-000000'
const R1 = 'r-20261002T000000Z-111111'
const R2 = 'r-20261003T000000Z-222222'
const RNOW = 'r-20261006T000000Z-aaaaaa'
const reflectionsPath = (home) => path.join(evDir(home), 'reflections.jsonl')
const RAISE = () => P('p1', 'parallel_ceiling', 3, 4, { ranAt: 3, rule: 'slot-bound-raise', direction: 1 })
const OK_GUARDS = { throughput: { breached: false }, tokensPerMerge: { breached: false }, setAsideRate: { breached: false },
  conflictRate: { breached: false }, quotaStalls: { breached: false }, reviewChurn: { breached: false } }

function knobKey(repo, key, rule, direction) {
  const body = ['import importlib.util, sys', 'spec = importlib.util.spec_from_file_location("rr", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'print(m.knob_key(sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5])))'].join('\n')
  return execFileSync('python3', ['-B', '-c', body, RUN_RECORD, repo, key, rule, String(direction)], { encoding: 'utf8', env: { PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV } }).trim()
}
const KID = knobKey('o/r', 'parallel_ceiling', 'slot-bound-raise', 1)

const rline = (ts, kind, f) => JSON.stringify({ v: 1, ts, host: 'h', rollout: null, task: null, kind, ...f })
const knobLine = (ts, reflection, rollouts, over = {}) => rline(ts, 'proposal', { id: KID, altitude: 'knob', reflection, rollouts, repo: 'o/r',
  key: 'parallel_ceiling', rule: 'slot-bound-raise', direction: 1, from: 3, to: 4, ranAt: 3, landed: false, held: 'agreement 1 of 3', ...over })
const closeLine = (ts, id) => rline(ts, 'reflection', { id, since: '2026-09-24T00:00:00.000Z', until: ts, rollouts: [], escapesOnly: [],
  counts: { sightings: 0, newWatches: 0, rules: 0, bugs: 0, filed: 0, knobs: 1, landed: 0, reverted: 0, breaches: 0 }, quiet: true })
function writeReflections(home, rows) {
  fs.mkdirSync(evDir(home), { recursive: true })
  fs.writeFileSync(reflectionsPath(home), rows.map((r) => `${r}\n`).join(''))
}
// two closed earlier Reflections, one knob line each, on rollouts a and b
const TWO_AGREE = [knobLine('2026-10-01T01:00:00.000Z', R0, ['a']), closeLine('2026-10-01T02:00:00.000Z', R0),
  knobLine('2026-10-02T01:00:00.000Z', R1, ['b']), closeLine('2026-10-02T02:00:00.000Z', R1)]
const autoArgs = (scores, repo, reflection = RNOW) => ['--scores', scores, '--auto', '--repo', repo, '--reflection', reflection]
// p29-11 (ADR 0051): a Reflection's Time-lost ledger line, which reflect.py `ledger` writes before step 14's --auto. Check
// (6) holds a Parallel ceiling raise while it is load-topped, and with none at all.
const H0 = { stalls: 0, 'quota-bound': 0, load: 0, 'lane-bound': 0, rework: 0, 'plan-rejected': 0 }
const tlLine = (top, hours = {}, { reflection = RNOW, source = 'record' } = {}) => rline('2026-10-06T00:30:00.000Z', 'time-lost', {
  id: `tl-${source}-${reflection.slice(2)}`, source, reflection, since: '2026-09-29T00:00:00.000Z', until: '2026-10-06T00:00:00.000Z',
  hours: { ...H0, ...hours }, ...(source === 'record' ? { top } : { month: '2026-10', recorded: H0, rank: Object.keys(H0) }) })
const TL_NOW = tlLine('stalls', { stalls: 10, load: 2 })

// Held (exit 0): the reason printed, nothing written (no tunings line, the config byte-identical).
function held(home, args, re, configBefore) {
  const r = tune(home, args)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, re)
  assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), configBefore)
  return r
}

test('--auto lands a knob three Reflections agree on: one auto line with reflection, agreeing and agreed, the config edited', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, CONFIG)
  writeReflections(home, [...TWO_AGREE, TL_NOW])
  const r = tune(home, autoArgs(writeScores(home, { proposals: [RAISE()], guardrails: OK_GUARDS }), repo))
  assert.equal(r.status, 0, r.stderr)
  const [l, ...rest] = lines(tuningsPath(home))
  assert.equal(rest.length, 0)
  assert.deepEqual([l.auto, l.reflection, l.close, l.reverts], [true, RNOW, undefined, undefined])
  assert.deepEqual(l.applied, [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'evidence for parallel_ceiling', agreeing: 0, agreed: 3 }])
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CONFIG.replace('parallel_ceiling = 3   # hand', 'parallel_ceiling = 4   # hand'))
  assert.match(r.stdout, /^applied parallel_ceiling 3 → 4 for o\/r: /m)
})

test('--auto holds, exit 0 and nothing written, below three agreeing Reflections', (t) => {
  const cases = [
    ['no earlier Reflection', [], /^held parallel_ceiling: agreement 1 of 3$/m],
    ['one closed earlier Reflection', TWO_AGREE.slice(0, 2), /^held parallel_ceiling: agreement 2 of 3$/m],
    ['an earlier Reflection with no close line', [TWO_AGREE[0], TWO_AGREE[1], TWO_AGREE[2]], /^held parallel_ceiling: agreement 2 of 3$/m],
    ['an earlier line naming only a counted rollout', [knobLine('2026-10-01T01:00:00.000Z', R0, ['a']), closeLine('2026-10-01T02:00:00.000Z', R0),
      knobLine('2026-10-02T01:00:00.000Z', R1, ['a']), closeLine('2026-10-02T02:00:00.000Z', R1)], /^held parallel_ceiling: agreement 2 of 3$/m],
    ['this rollout named earlier', [knobLine('2026-10-01T01:00:00.000Z', R0, ['a']), closeLine('2026-10-01T02:00:00.000Z', R0),
      knobLine('2026-10-02T01:00:00.000Z', R1, ['demo-rollout']), closeLine('2026-10-02T02:00:00.000Z', R1)], /^held parallel_ceiling: agreement 2 of 3$/m],
    ['this Reflection\'s own earlier line', [...TWO_AGREE.slice(0, 2), knobLine('2026-10-02T01:00:00.000Z', RNOW, ['b'])], /^held parallel_ceiling: agreement 2 of 3$/m],
    ['a missing reflections.jsonl (no file at all)', null, /^held parallel_ceiling: agreement 1 of 3$/m],
  ]
  for (const [name, rows, re] of cases) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    if (rows !== null) writeReflections(home, rows)
    held(home, autoArgs(writeScores(home, { proposals: [RAISE()], guardrails: OK_GUARDS }), repo), re, CONFIG)
  }
})

test('--auto: the key\'s last move (a pick, an auto landing or a revert) resets the count; a voided move or a close line does not', (t) => {
  const tl = (ts, id, over = {}) => JSON.stringify({ v: 2, ts, host: 'h', rollout: 'x', task: null, kind: 'tuning', id, repo: 'O/R', window: WINDOW, scores: HEADLINE,
    applied: [{ key: 'parallel_ceiling', from: 2, to: 3, ranAt: 2, rule: 'other-rule', evidence: 'e', agreeing: 0 }], ...over })
  const after = '2026-10-02T12:00:00.000Z'
  const moves = [
    ['a pick', [tl(after, 't-pick')], false],
    ['an auto landing', [tl(after, 't-auto', { auto: true, reflection: R2, applied: [{ key: 'parallel_ceiling', from: 2, to: 3, ranAt: 2, rule: 'x', evidence: 'e', agreeing: 0, agreed: 3 }] })], false],
    ['a revert', [tl(after, 't-rev', { auto: true, reflection: R2, reverts: 't-old' })], false],
    ['a voided pick', [tl(after, 't-v'), tl(after, 't-vv', { applied: [], voids: 't-v' })], true],
    ['a close line', [tl(after, 't-close', { applied: [], close: 'completion' })], true],
  ]
  for (const [name, tunings, lands] of moves) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, [...TWO_AGREE, TL_NOW])
    fs.writeFileSync(tuningsPath(home), tunings.map((x) => `${x}\n`).join(''))
    const r = tune(home, autoArgs(writeScores(home, { proposals: [RAISE()], guardrails: OK_GUARDS }), repo))
    assert.equal(r.status, 0, `${name}: ${r.stderr}`)
    const added = lines(tuningsPath(home)).length - tunings.length
    if (lands) assert.equal(added, 1, `${name}: lands`)
    else {
      assert.match(r.stdout, /^held parallel_ceiling: agreement 1 of 3$/m, name)
      assert.equal(added, 0, name)
    }
  }
})

test('--auto holds a trade, a caution, a breach, a partial window, ranAt != from, and a key this Reflection already moved', (t) => {
  const prior = JSON.stringify({ v: 2, ts: '2026-10-05T13:00:00.000Z', host: 'h', rollout: 'x', task: null, kind: 'tuning', id: 't-mine', repo: 'o/r', window: WINDOW,
    scores: HEADLINE, auto: true, reflection: RNOW, reverts: 't-z', applied: [{ key: 'parallel_ceiling', from: 4, to: 3, ranAt: 4, rule: 'revert:x', evidence: 'e', agreeing: 0 }] })
  const cases = [
    ['a trade', { proposals: [RAISE()].map((p) => ({ ...p, trade: { gains: ['handsOffRate'], costs: ['quality'] } })) }, /^held parallel_ceiling: a trade \(gains handsOffRate, costs quality\): Lachy decides$/m],
    ['a caution', { proposals: [RAISE()].map((p) => ({ ...p, caution: 'risks throughput' })) }, /^held parallel_ceiling: a caution: Lachy decides$/m],
    ['a breach', { guardrails: { ...OK_GUARDS, conflictRate: { breached: true } } }, /^held parallel_ceiling: a Guardrail is breached \(conflictRate\)$/m],
    ['a partial window', { window: { ...WINDOW, partial: true } }, /^held parallel_ceiling: a partial window/m],
    ['ranAt != from', { proposals: [P('p1', 'parallel_ceiling', 3, 6, { ranAt: 5, rule: 'slot-bound-raise', direction: 1 })] }, /^held parallel_ceiling: from 3 is not the value the run ran at \(5\)$/m],
    ['already moved', {}, /^held parallel_ceiling: Reflection r-20261006T000000Z-aaaaaa already moved parallel_ceiling \(t-mine\)$/m, prior],
  ]
  for (const [name, over, re, tunings] of cases) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, TWO_AGREE)
    if (tunings) fs.writeFileSync(tuningsPath(home), `${tunings}\n`)
    const r = tune(home, autoArgs(writeScores(home, { proposals: [RAISE()], guardrails: OK_GUARDS, ...over }), repo))
    assert.equal(r.status, 0, `${name}: ${r.stderr}`)
    assert.match(r.stdout, re, name)
    assert.equal(fs.existsSync(tuningsPath(home)) ? lines(tuningsPath(home)).length : 0, tunings ? 1 : 0, `${name}: nothing written`)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CONFIG, name)
  }
})

test('--auto holds a ceiling raise on a load-topped Time-lost ledger and with none; an audit line is never read (p29-11, ADR 0051)', (t) => {
  const LOAD = /^held parallel_ceiling: machine load tops the Time-lost ledger \(12\.5 h of 20 h\): a Parallel ceiling raise waits \(ADR 0051\)$/m
  const NONE = /^held parallel_ceiling: no Time-lost ledger line for Reflection r-20261006T000000Z-aaaaaa: run reflect\.py ledger first$/m
  const cases = [
    ['a load-topped ledger', [tlLine('load', { load: 12.5, stalls: 7.5 })], LOAD],
    ['no ledger line: fails closed', [], NONE],
    ['another Reflection\'s line only', [tlLine('stalls', { stalls: 3 }, { reflection: R1 })], NONE],
    ['an audit line alone is no ledger line', [tlLine(null, { load: 40 }, { source: 'audit' })], NONE],
  ]
  for (const [name, rows, re] of cases) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, [...TWO_AGREE, ...rows])
    held(home, autoArgs(writeScores(home, { proposals: [RAISE()], guardrails: OK_GUARDS }), repo), re, CONFIG)
  }
  // the control: the same week without the load on top lands; an audit line finding 40 h of load beside a stalls-topped
  // record line lands too: audit lines are never read for the hold
  for (const rows of [[TL_NOW], [tlLine(null, { load: 40 }, { source: 'audit' }), TL_NOW]]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, [...TWO_AGREE, ...rows])
    const r = tune(home, autoArgs(writeScores(home, { proposals: [RAISE()], guardrails: OK_GUARDS }), repo))
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /^applied parallel_ceiling 3 → 4 for o\/r: /m)
  }
})

test('the load hold holds a ceiling raise only: a lower and a round-cap raise pass check (6) on a load-topped ledger', (t) => {
  const home = tmpHome(t)
  const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)', 'a = json.load(sys.stdin)',
    'print(json.dumps([m.load_hold(p, a["rid"], a["lines"]) for p in a["props"]]))'].join('\n')
  const lines = [JSON.parse(tlLine('load', { load: 12.5, stalls: 7.5 }))]
  const props = [RAISE(), P('p2', 'parallel_ceiling', 4, 3, { rule: 'quota-bound-lower', direction: -1 }),
    P('p3', 'max_review_rounds', 4, 5, { rule: 'review-rounds-raise', direction: 1 })]
  const r = spawnSync('python3', ['-B', '-c', body, TUNE], { encoding: 'utf8', env: env(home), input: JSON.stringify({ rid: RNOW, lines, props }) })
  assert.equal(r.status, 0, r.stderr)
  const [raise, lower, cap] = JSON.parse(r.stdout)
  assert.match(raise, /^machine load tops the Time-lost ledger/)
  assert.deepEqual([lower, cap], [null, null])
})

test('--auto reads: torn lines skipped; an unreadable reflections.jsonl is exit 1; a closed --reflection is exit 2', { skip: process.getuid?.() === 0 && 'root ignores the mode' }, (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, CONFIG)
  writeReflections(home, [...TWO_AGREE, TL_NOW, '{"kind": "proposal", "id": "torn'])
  const scores = writeScores(home, { proposals: [RAISE()], guardrails: OK_GUARDS })
  const ok = tune(home, [...autoArgs(scores, repo), '--dry-run'])
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /^would record t-\S+ in \S+: \{.*"agreed": 3.*"auto": true, "reflection": "r-20261006T000000Z-aaaaaa"\}$/m)
  fs.chmodSync(reflectionsPath(home), 0o000)
  t.after(() => { try { fs.chmodSync(reflectionsPath(home), 0o644) } catch { /* gone */ } })
  const bad = tune(home, autoArgs(scores, repo))
  fs.chmodSync(reflectionsPath(home), 0o644)
  assert.equal(bad.status, 1, bad.stderr)
  assert.match(bad.stderr, /^tune: reflections\.jsonl cannot be read: .*Permission denied.*: nothing written\n$/)
  assert.ok(!fs.existsSync(tuningsPath(home)))
  fs.appendFileSync(reflectionsPath(home), `${closeLine('2026-10-06T02:00:00.000Z', RNOW)}\n`)
  refusedNothingWritten(home, autoArgs(scores, repo), 2, /^tune: Reflection r-20261006T000000Z-aaaaaa is closed: nothing written\n$/, CONFIG)
  refusedNothingWritten(home, ['--scores', scores, '--revert', 't-x', '--repo', repo, '--reflection', RNOW], 2, /^tune: Reflection r-20261006T000000Z-aaaaaa is closed/, CONFIG)
})

// ---- --revert ----------------------------------------------------------------------------------------------

const AUTO_LINE = (over = {}) => JSON.stringify({ v: 2, ts: '2026-10-05T13:00:00.000Z', host: 'h', rollout: 'older', task: null, kind: 'tuning', id: 't-auto', repo: 'o/r',
  window: WINDOW, scores: HEADLINE, auto: true, reflection: R2,
  applied: [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'e', agreeing: 0, agreed: 3 }], ...over })
const LATER = { since: '2026-10-06T00:00:00.000Z', until: '2026-10-06T12:00:00.000Z', activeStart: '2026-10-06T00:00:00.000Z', activeEnd: '2026-10-06T09:00:00.000Z', partial: false }
const AT4 = CONFIG.replace('parallel_ceiling = 3   # hand', 'parallel_ceiling = 4   # hand')
const BREACH = { ...OK_GUARDS, tokensPerMerge: { breached: true } }
const RAN4 = { parallel_ceiling: 4, max_review_rounds: 4, max_iterations: 3, max_plan_rounds: 3 }

function revertCase(t, { tunings = [AUTO_LINE()], toml = AT4, scores = {} } = {}) {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, toml)
  fs.mkdirSync(evDir(home), { recursive: true })
  fs.writeFileSync(tuningsPath(home), tunings.map((x) => `${x}\n`).join(''))
  const sc = writeScores(home, { window: LATER, guardrails: BREACH, ranAt: RAN4, ...scores })
  return { home, repo, sc, args: ['--scores', sc, '--revert', 't-auto', '--repo', repo, '--reflection', RNOW] }
}

test('--revert lands the reverse as one auto line: revert:<rule>, reverts, no agreed, no close', (t) => {
  const { home, args } = revertCase(t)
  const r = tune(home, args)
  assert.equal(r.status, 0, r.stderr)
  const all = lines(tuningsPath(home))
  assert.equal(all.length, 2)
  const l = all[1]
  assert.deepEqual([l.auto, l.reflection, l.reverts, l.close], [true, RNOW, 't-auto', undefined])
  assert.equal(l.applied.length, 1)
  const [e] = l.applied
  assert.deepEqual([e.key, e.from, e.to, e.ranAt, e.rule, e.agreeing, 'agreed' in e], ['parallel_ceiling', 4, 3, 4, 'revert:slot-bound-raise', 0, false])
  assert.match(e.evidence, /^revert t-auto: breaches tokensPerMerge, which slot-bound-raise risks$/)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CONFIG)
  // a second revert of the same line is refused: already reverted
  const again = tune(home, args)
  assert.equal(again.status, 2, again.stderr)
  assert.match(again.stderr, /^tune: t-auto is not reverted: t-auto's parallel_ceiling is already reverted: nothing written\n$/)
  assert.equal(lines(tuningsPath(home)).length, 2)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CONFIG)
})

test('--revert refuses, exit 2 and nothing written: no auto line, reverted, a revert, a stale value, another repo, an earlier run, a partial window, a breach outside the rule\'s risks', (t) => {
  const cases = [
    ['a pick line', { tunings: [AUTO_LINE({ auto: undefined, reflection: undefined })] }, /not a standing auto line/],
    ['a voided auto line', { tunings: [AUTO_LINE(), JSON.stringify({ kind: 'tuning', ts: '2026-10-05T13:01:00.000Z', id: 't-v', repo: 'o/r', voids: 't-auto', applied: [] })] }, /not a standing auto line/],
    ['already reverted', { tunings: [AUTO_LINE(), AUTO_LINE({ id: 't-rev', reverts: 't-auto', ts: '2026-10-05T14:00:00.000Z',
      applied: [{ key: 'parallel_ceiling', from: 4, to: 3, ranAt: 4, rule: 'revert:slot-bound-raise', evidence: 'e', agreeing: 0 }] })], toml: CONFIG }, /already reverted|no longer holds/],
    ['a revert line', { tunings: [AUTO_LINE({ reverts: 't-zero' })] }, /itself a revert/],
    ['a stale value (a hand edit since)', { toml: CONFIG }, /no longer holds t-auto's parallel_ceiling 4 \(it is 3 now\)/],
    ['another repo', { tunings: [AUTO_LINE({ repo: 'o/other' })] }, /is o\/other's, but the scores are for o\/r/],
    ['a run that started before the auto line', { scores: { window: WINDOW } }, /started before t-auto landed/],
    ['a partial window', { scores: { window: { ...LATER, partial: true } } }, /a partial window/],
    ['a breach outside the rule\'s risks', { scores: { guardrails: { ...OK_GUARDS, throughput: { breached: true } } } }, /no breached Guardrail is among slot-bound-raise's risks \(breached: throughput\)/],
    ['a run at another value', { scores: { ranAt: { ...RAN4, parallel_ceiling: 5 } } }, /did not run at t-auto's parallel_ceiling 4/],
  ]
  for (const [name, opts, re] of cases) {
    const { home, args } = revertCase(t, opts)
    const before = fs.readFileSync(tuningsPath(home), 'utf8')
    const toml = fs.readFileSync(tomlPath(home), 'utf8')
    const r = tune(home, args)
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^tune: t-auto is not reverted: /, name)
    assert.match(r.stderr, re, name)
    assert.equal(fs.readFileSync(tuningsPath(home), 'utf8'), before, `${name}: tunings.jsonl unchanged`)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), toml, `${name}: the config unchanged`)
  }
})

// p61-2: capacity_max is one value for the Mac, so another repo's auto line of it is reverted on this run's breach, and
// the revert line names this run's repo; a per-repo entry of that line stays its own repo's.
const CAP67 = { key: 'capacity_max', from: 6, to: 7, ranAt: 6, rule: 'budget-count-raise', evidence: 'e', agreeing: 3, agreed: 3 }
const CAP7 = `schema = 4\n\n${CONFIG.replace('parallel_ceiling = 4\n', 'parallel_ceiling = 4\ncapacity_max = 7\n')}`
const RAN7 = { ...RAN4, parallel_ceiling: 3, capacity_max: 7 }

test('--revert of a capacity_max auto line another repo landed lands its reverse for the scores\' repo (p61-2)', (t) => {
  const { home, args } = revertCase(t, { tunings: [AUTO_LINE({ repo: 'o/other', applied: [CAP67] })], toml: CAP7, scores: { ranAt: RAN7 } })
  const r = tune(home, args)
  assert.equal(r.status, 0, r.stderr)
  const l = lines(tuningsPath(home))[1]
  assert.deepEqual([l.repo, l.reverts, l.applied.map((e) => [e.key, e.from, e.to, e.ranAt, e.rule])],
    ['o/r', 't-auto', [['capacity_max', 7, 6, 7, 'revert:budget-count-raise']]])
  assert.match(l.applied[0].evidence, /^revert t-auto \(landed for o\/other\): breaches tokensPerMerge, which budget-count-raise risks$/)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CAP7.replace('capacity_max = 7', 'capacity_max = 6'))
})

test('--revert of another repo\'s capacity_max line: a mixed line undoes capacity_max alone; a run at another value is refused (p61-2)', (t) => {
  const PC34 = { key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'e', agreeing: 0, agreed: 3 }
  const OTHER4 = `${CAP7}\n[repo."o/other"]\nparallel_ceiling = 4\n`
  const mixed = revertCase(t, { tunings: [AUTO_LINE({ repo: 'o/other', applied: [PC34, CAP67] })], toml: OTHER4, scores: { ranAt: RAN7 } })
  const r = tune(mixed.home, mixed.args)
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(lines(tuningsPath(mixed.home))[1].applied.map((e) => [e.key, e.from, e.to]), [['capacity_max', 7, 6]])
  assert.equal(fs.readFileSync(tomlPath(mixed.home), 'utf8'), OTHER4.replace('capacity_max = 7', 'capacity_max = 6'))
  const at6 = revertCase(t, { tunings: [AUTO_LINE({ repo: 'o/other', applied: [CAP67] })], toml: CAP7, scores: { ranAt: { ...RAN7, capacity_max: 6 } } })
  for (const [{ home, args }, re] of [[mixed, /^tune: t-auto is not reverted: t-auto's parallel_ceiling is o\/other's, but the scores are for o\/r: nothing written\n$/],
    [at6, /^tune: t-auto is not reverted: this run did not run at t-auto's capacity_max 7 \(ran at 6\): nothing written\n$/]]) {
    const before = [fs.readFileSync(tuningsPath(home), 'utf8'), fs.readFileSync(tomlPath(home), 'utf8')]
    const again = tune(home, args)
    assert.equal(again.status, 2, again.stderr)
    assert.match(again.stderr, re)
    assert.deepEqual([fs.readFileSync(tuningsPath(home), 'utf8'), fs.readFileSync(tomlPath(home), 'utf8')], before)
  }
})

test('usage: --auto and --revert are exclusive with --pick and --record-only; --reflection rules; --close needs --record-only', (t) => {
  const home = tmpHome(t)
  writeToml(home, CONFIG)
  const repo = gitRepo(home)
  const scores = writeScores(home, { proposals: [RAISE()] })
  for (const [args, re] of [
    [['--scores', scores, '--auto', '--record-only', '--reflection', RNOW], /not allowed with argument/],
    [['--scores', scores, '--revert', 't-x', '--pick', 'p1', '--reflection', RNOW], /not allowed with argument/],
    [['--scores', scores, '--reflection', RNOW], /one of the arguments/],
    [['--scores', scores, '--auto', '--repo', repo], /^tune: --auto and --revert need --reflection <id>/],
    [['--scores', scores, '--record-only', '--reflection', RNOW], /^tune: --reflection goes with --auto, --revert, --ceilings or --ceiling-revert only\n$/],
    [['--scores', scores, '--pick', 'p1', '--repo', repo, '--reflection', RNOW], /^tune: --reflection goes with --auto, --revert, --ceilings or --ceiling-revert only\n$/],
    [['--scores', scores, '--auto', '--repo', repo, '--reflection', 'week-1'], /^tune: --reflection week-1 is no r- id\n$/],
    [['--scores', scores, '--auto', '--repo', repo, '--reflection', RNOW, '--close', 'completion'], /^tune: --close needs --record-only\n$/],
    [['--scores', scores, '--revert', 't-x', '--repo', repo, '--reflection', RNOW, '--close', 'supersede'], /^tune: --close needs --record-only\n$/],
  ]) {
    refusedNothingWritten(home, args, 2, re, CONFIG)
  }
})

test('tune.py and the score.py it loads parse as python 3.8', () => {
  for (const script of [TUNE, SCORE]) {
    const r = spawnSync('python3', ['-B', '-c', 'import ast, sys\nast.parse(open(sys.argv[1]).read(), sys.argv[1], feature_version=(3, 8))', script], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${path.basename(script)}: ${r.stderr}`)
  }
})

// ---- KT1: the writer raises the file's schema (ADR 0043, p29-1) ----------------------------------------------------
// rollout-settings.py's add-a-key recipe: any writer that adds a key above the file's `schema` raises the file's top-level
// `schema` line in the same edit. tune.py does it through raise_schema(); patched in process here (the file's harness
// pattern), so the repo-scope parallel_ceiling reads as a schema-2 key.
const KT_PATCH = [
  'import importlib.util, sys',
  'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
  'tune = importlib.util.module_from_spec(spec); spec.loader.exec_module(tune)',
  'tune.RS.SCHEMA = 2; tune.RS.KEY_SCHEMA[("rollout", "parallel_ceiling")] = 2',
]
function ktTune(home, scores, repo, { identity = false } = {}) {
  const harness = [...KT_PATCH, ...(identity ? ['tune.raise_schema = lambda lines, *a: lines'] : []), 'sys.exit(tune.main(sys.argv[2:]))'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', harness, TUNE, '--scores', scores, '--pick', 'p1', '--repo', repo], { encoding: 'utf8', cwd: home, env: env(home) })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr }
}
function ktResolves(home, repo) {
  const r = spawnSync('python3', ['-B', '-c', [...KT_PATCH, 'import json', 'print(json.dumps(tune.RS.resolve(repo=sys.argv[2])))'].join('\n'), TUNE, repo],
    { encoding: 'utf8', cwd: home, env: env(home) })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

test('KT1 (a) a newer key into a file with no schema line: schema = 2 goes before the first table header', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, '# operator settings\n[defaults]\nmax_iterations = 3\n')
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = ktTune(home, scores, repo)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'),
    'schema = 2\n\n# operator settings\n[defaults]\nmax_iterations = 3\n\n[repo."o/r"]\nparallel_ceiling = 5\n')
  assert.equal(lines(tuningsPath(home)).length, 1, 'one tuning line')
  const after = ktResolves(home, repo)
  assert.deepEqual([after.schema.file, after.settings.parallel_ceiling], [2, { value: 5, source: 'file:repo' }])
})

test('KT1 (b) an existing schema = 1 line is rewritten in place; (c) a higher one is left as it is', (t) => {
  for (const [given, want] of [['schema = 1   # the file\'s version', 'schema = 2   # the file\'s version'], ['schema = 3', 'schema = 3']]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, `${given}\n\n[defaults]\nmax_iterations = 3\n`)
    const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
    const r = ktTune(home, scores, repo)
    assert.equal(r.status, 0, r.stderr)
    const text = fs.readFileSync(tomlPath(home), 'utf8')
    assert.equal(text, `${want}\n\n[defaults]\nmax_iterations = 3\n\n[repo."o/r"]\nparallel_ceiling = 5\n`, given)
    assert.equal(text.match(/^schema\b/gm).length, 1, `${given}: no second schema line`)
  }
})

test('KT1 (d) control: a writer that forgets the raise does not validate, and nothing is written', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = '[defaults]\nmax_iterations = 3\n'
  writeToml(home, config)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = ktTune(home, scores, repo, { identity: true })
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /^tune: the edit does not validate \(.*rollout\.parallel_ceiling is a schema-2 key but the file says schema = 1.*\): nothing written\n$/)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config, 'the config is byte-identical')
  assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
})

test('KT1 (e) with no newer key, no schema line is ever added', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, '[defaults]\nmax_iterations = 3\n')
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), '[defaults]\nmax_iterations = 3\n\n[repo."o/r"]\nparallel_ceiling = 5\n')
})

// ---- KT2: a Tuning never touches a repo's Inert paths (p29-3, ADR 0045) -------------------------------------------------
// inert_paths (schema 2) is written only by schedule's inert-paths.py record and drop: a Tuning keeps it, and an edit
// whose result changes any repo's inert_paths is refused with nothing written.

test('KT2 a Tuning keeps inert_paths: the line stays, the schema stays 2, and it resolves as before', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = 'schema = 2\n\n[repo."o/r"]\nparallel_ceiling = 4\ninert_paths = ["THREAD.md", "docs/handoffs/**"]\n\n[repo."o/other"]\ninert_paths = ["THREAD.md"]\n'
  writeToml(home, config)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config.replace('parallel_ceiling = 4', 'parallel_ceiling = 5'))
  const after = resolved(home, repo)
  assert.deepEqual([after.settings.parallel_ceiling, after.inert_paths], [{ value: 5, source: 'file:repo' },
    { value: ['THREAD.md', 'docs/handoffs/**'], source: 'file:repo' }])
})

test('KT2 control: an edit that drops another repo\'s inert_paths is refused, nothing written', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = 'schema = 2\n\n[repo."o/r"]\nparallel_ceiling = 4\n\n[repo."o/other"]\ninert_paths = ["THREAD.md"]\n'
  writeToml(home, config)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const harness = ['import importlib.util, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
    'tune = importlib.util.module_from_spec(spec); spec.loader.exec_module(tune)', 'edit = tune.edit_text',
    'tune.edit_text = lambda *a: edit(*a).replace(\'inert_paths = ["THREAD.md"]\\n\', "")', 'sys.exit(tune.main(sys.argv[2:]))'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', harness, TUNE, '--scores', scores, '--pick', 'p1', '--repo', repo], { encoding: 'utf8', cwd: home, env: env(home) })
  assert.equal(r.status, 2, r.stderr)
  assert.equal(r.stderr, "tune: the edit changes a repo's inert_paths: nothing written\n")
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config, 'the config is byte-identical')
  assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
})

// ---- KT3: a Tuning never touches a repo's test-credential class (ADR 0063) ------------------------------------------------
// test_credentials (schema 3) is declared on his ruling only, never a Tuning, and lives as ONE line in its repo table: the line-by-line edit keeps
// it byte-identical and inserts after it, an edit whose result changes any repo's class is refused with nothing written
// (the control patches edit_text, as KT2's does), and the sub-table form is refused before any edit. p56-6: the same
// for a repo's metered_keys (schema 9), one line beside the class.
const KT3_CLASS = 'test_credentials = { file = "/x/.env.local", keys = [{ name = "STRIPE_SECRET", prefix = "sk_test_" }, { name = "SUPABASE_SERVICE_ROLE_KEY", supabase_project = "geyyptxqiovujgbiecsp" }] }  # test mode only'
const KT3_METERED = 'metered_keys = { file = "/m/env", keys = [{ name = "CARTESIA_API_KEY", service = "Cartesia" }] }  # the voice engine'

test('KT3 (a) a pick beside the one-line class and metered keys keeps both byte-identical; the insert lands after them', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = `schema = 9\n\n[repo."o/r"]\nmax_iterations = 3\n${KT3_CLASS}\n${KT3_METERED}\n`
  writeToml(home, config)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), `${config}parallel_ceiling = 5\n`)
  const after = resolved(home, repo)
  assert.deepEqual([after.settings.parallel_ceiling, after.test_credentials.source, after.test_credentials.value.keys.map((k) => k.name)],
    [{ value: 5, source: 'file:repo' }, 'file:repo', ['STRIPE_SECRET', 'SUPABASE_SERVICE_ROLE_KEY']])
  assert.deepEqual(after.metered_keys, { value: { file: '/m/env', keys: [{ name: 'CARTESIA_API_KEY', service: 'Cartesia' }] }, source: 'file:repo' })
})

test('KT3 (b) control: an edit that rewrites another repo\'s class or metered keys is refused, nothing written', (t) => {
  for (const [from, to, key] of [['file = "/x/.env.local"', 'file = "/y/.env.local"', 'test_credentials'], ['file = "/m/env"', 'file = "/n/env"', 'metered_keys']]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    const config = `schema = 9\n\n[repo."o/r"]\nparallel_ceiling = 4\n\n[repo."o/other"]\n${KT3_CLASS}\n${KT3_METERED}\n`
    writeToml(home, config)
    const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
    const harness = ['import importlib.util, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
      'tune = importlib.util.module_from_spec(spec); spec.loader.exec_module(tune)', 'edit = tune.edit_text',
      `tune.edit_text = lambda *a: edit(*a).replace(${JSON.stringify(from)}, ${JSON.stringify(to)})`, 'sys.exit(tune.main(sys.argv[2:]))'].join('\n')
    const r = spawnSync('python3', ['-B', '-c', harness, TUNE, '--scores', scores, '--pick', 'p1', '--repo', repo], { encoding: 'utf8', cwd: home, env: env(home) })
    assert.equal(r.status, 2, r.stderr)
    assert.equal(r.stderr, `tune: the edit changes a repo's ${key}: nothing written\n`)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config, 'the config is byte-identical')
    assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
  }
})

test('KT3 (c) the sub-table form is refused with its remedy, nothing written', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = 'schema = 3\n\n[repo."o/r"]\nparallel_ceiling = 4\n\n[repo."o/r".test_credentials]\nfile = "/x/.env.local"\nkeys = [{ name = "STRIPE_SECRET", prefix = "sk_test_" }]\n'
  writeToml(home, config)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /test_credentials must be one line in that table: test_credentials = \{ file = "…", keys = \[ … \] \}/)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config, 'the config is byte-identical')
  assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
})

// p72-3: the same for read_keys (schema 11), ONE line in [defaults] or a repo table: a pick beside both keeps them
// byte-identical, and an edit that rewrites either is refused with nothing written.
const KT3_READ = (file) => `read_keys = { file = "${file}", keys = [{ name = "POSTHOG_PERSONAL_API_KEY", service = "PostHog" }] }  # his ruling`
const KT3_READ_CONFIG = `schema = 11\n\n[defaults]\nmax_iterations = 3\n${KT3_READ('/d/env')}\n\n[repo."o/r"]\nmax_iterations = 3\n${KT3_READ('/r/env')}\n`

test('KT3 (d) a pick beside a one-line read_keys in [defaults] and in a repo table keeps both byte-identical', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, KT3_READ_CONFIG)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), `${KT3_READ_CONFIG}parallel_ceiling = 5\n`)
  assert.deepEqual(resolved(home, repo).read_keys.value.file, '/r/env')
})

test('KT3 (e) control: an edit that rewrites [defaults]\' or a repo\'s read_keys is refused, nothing written', (t) => {
  for (const [from, to, why] of [['/d/env', '/e/env', '[defaults] read_keys'], ['/r/env', '/s/env', "a repo's read_keys"]]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, KT3_READ_CONFIG)
    const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
    const harness = ['import importlib.util, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
      'tune = importlib.util.module_from_spec(spec); spec.loader.exec_module(tune)', 'edit = tune.edit_text',
      `tune.edit_text = lambda *a: edit(*a).replace(${JSON.stringify(from)}, ${JSON.stringify(to)})`, 'sys.exit(tune.main(sys.argv[2:]))'].join('\n')
    const r = spawnSync('python3', ['-B', '-c', harness, TUNE, '--scores', scores, '--pick', 'p1', '--repo', repo], { encoding: 'utf8', cwd: home, env: env(home) })
    assert.equal(r.status, 2, r.stderr)
    assert.equal(r.stderr, `tune: the edit changes ${why}: nothing written\n`)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), KT3_READ_CONFIG, 'the config is byte-identical')
    assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
  }
})

// ---- KT4: a Tuning never touches the declared test Logins (p37-4) ---------------------------------------------------------
// test_logins (schema 5) is declared on his ruling only, never a Tuning, one line under [defaults]: an edit of another key keeps that line
// byte-identical, and an edit whose resolved test_logins differs from before is refused with nothing written (the control
// patches edit_text, as KT2's and KT3's do).
const KT4_LOGINS = 'test_logins = ["dummy"]   # the dummy Claude Login, probes only'

test('KT4 (a) a pick keeps the test_logins line byte-identical and it resolves as before', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = `schema = 5\n\n[defaults]\nspend_approval_usd = 200\n${KT4_LOGINS}\n\n[repo."o/r"]\nparallel_ceiling = 4\n`
  writeToml(home, config)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config.replace('parallel_ceiling = 4', 'parallel_ceiling = 5'))
  const after = resolved(home, repo)
  assert.deepEqual([after.settings.parallel_ceiling, after.test_logins], [{ value: 5, source: 'file:repo' }, { value: ['dummy'], source: 'file:defaults' }])
})

test('KT4 (b) control: an edit that changes test_logins is refused, nothing written', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = `schema = 5\n\n[defaults]\n${KT4_LOGINS}\n\n[repo."o/r"]\nparallel_ceiling = 4\n`
  writeToml(home, config)
  const scores = writeScores(home, { proposals: [P('p1', 'parallel_ceiling', 4, 5)] })
  const harness = ['import importlib.util, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
    'tune = importlib.util.module_from_spec(spec); spec.loader.exec_module(tune)', 'edit = tune.edit_text',
    'tune.edit_text = lambda *a: edit(*a).replace(\'["dummy"]\', \'["dummy", "other"]\')', 'sys.exit(tune.main(sys.argv[2:]))'].join('\n')
  const r = spawnSync('python3', ['-B', '-c', harness, TUNE, '--scores', scores, '--pick', 'p1', '--repo', repo], { encoding: 'utf8', cwd: home, env: env(home) })
  assert.equal(r.status, 2, r.stderr)
  assert.equal(r.stderr, 'tune: the edit changes test_logins: nothing written\n')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config, 'the config is byte-identical')
  assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
})

// ---- KT5: capacity_max and the Weights (p53-5, ADR 0083 d4 and DfL 13) ---------------------------------------------
// capacity_max is machine-wide (MACHINE_ONLY, schema 4): a Tuning writes it into [defaults]. A repo's Weight estimate
// (schema 6) goes into its repo table. Both raise the file's schema line in the same edit, and neither is stamped by a
// rollout note, so each prints its own effect line.
const CAP_EFFECT = 'takes effect at every rollout\'s next `next` call on this Mac, whatever its repo (machine-wide, read live while a fresh Capacity reading is in force); no rollout note stamps it'
const W_EFFECT = (repo) => `takes effect at ${repo}'s next \`next\` call or start, running rollouts included, for a kind with fewer than 3 measured tasks (read live); no rollout note stamps it`
const NO_GREEN_MAC = 'no green-Mac evidence: the held row\'s Weight fit the budget for 0 h of the count\'s 3 h (budget full 0 h, not recorded 3 h; ADR 0083 DfL 13): Lachy decides'
const CAPMAX = () => P('p1', 'capacity_max', 6, 7, { rule: 'budget-count-raise', direction: 1, caution: NO_GREEN_MAC })
// p57-5: the same raise where the record showed room behind the count (score.py's _count_room): no caution
const CAPMAX_ROOM = () => P('p1', 'capacity_max', 6, 7, { rule: 'budget-count-raise', direction: 1, caution: null })

test('KT5 (a) a Tuning raises capacity_max and the file\'s schema line together', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, '[defaults]\nparallel_ceiling = 4\n')
  const scores = writeScores(home, { binding: 'budget-bound', proposals: [CAPMAX()] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, 'WARN: tune: no tasks dir at ~/repos/obsidian/Work/Tasks: the reader check read no live rollout\n', 'the raise ran the reader check')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), 'schema = 4\n\n[defaults]\nparallel_ceiling = 4\ncapacity_max = 7\n')
  const after = resolved(home, repo)
  assert.deepEqual([after.schema.file, after.settings.capacity_max], [4, { value: 7, source: 'file:defaults' }])
  const [l] = lines(tuningsPath(home))
  assert.deepEqual([l.binding, l.applied.map((a) => [a.key, a.from, a.to, a.ranAt, a.rule])], ['budget-bound', [['capacity_max', 6, 7, 6, 'budget-count-raise']]])
  assert.equal(r.stdout.split('\n').filter(Boolean).at(-1), `applied capacity_max 6 → 7 for o/r: ${CAP_EFFECT}`)
})

test('KT5 (b) a Weight lower lands in the repo table at schema 6; (c) no [defaults] table gets one appended; (d) both at once', (t) => {
  {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    const scores = writeScores(home, { proposals: [P('p1', 'weight_mem_gb', 3, 2, { rule: 'weight-measured-lower', direction: -1 })] })
    const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
    assert.equal(r.status, 0, r.stderr)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), `schema = 6\n\n${CONFIG.replace('max_review_rounds = 4\n', 'max_review_rounds = 4\nweight_mem_gb = 2\n')}`)
    const after = resolved(home, repo)
    assert.deepEqual(after.weight, { mem_gb: { value: 2, source: 'file:repo' }, cores: { value: 2, source: 'built-in' } })
    assert.equal(r.stdout.split('\n').filter(Boolean).at(-1), `applied weight_mem_gb 3 → 2 for o/r: ${W_EFFECT('o/r')}`)
  }
  {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, '[repo."o/r"]\nparallel_ceiling = 3\n')
    const r = tune(home, ['--scores', writeScores(home, { proposals: [CAPMAX()] }), '--pick', 'p1', '--repo', repo])
    assert.equal(r.status, 0, r.stderr)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), 'schema = 4\n\n[repo."o/r"]\nparallel_ceiling = 3\n\n[defaults]\ncapacity_max = 7\n')
    assert.deepEqual(resolved(home, repo).settings.capacity_max, { value: 7, source: 'file:defaults' })
  }
  {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, '[defaults]\nparallel_ceiling = 4\n')
    const scores = writeScores(home, { proposals: [CAPMAX(), P('p2', 'weight_cores', 2, 1, { rule: 'weight-measured-lower', direction: -1 })] })
    const r = tune(home, ['--scores', scores, '--pick', 'p1,p2', '--repo', repo])
    assert.equal(r.status, 0, r.stderr)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), 'schema = 6\n\n[defaults]\nparallel_ceiling = 4\ncapacity_max = 7\n\n[repo."o/r"]\nweight_cores = 1\n')
    assert.deepEqual(lines(tuningsPath(home))[0].applied.map((a) => a.key), ['capacity_max', 'weight_cores'])
  }
})

test('KT5 (e) capacity_max set in dotted or inline form is refused, nothing written; a stale Weight from too', (t) => {
  for (const [text, proposals, re] of [
    // a top-level dotted defaults.capacity_max, then an inline defaults table
    ['schema = 4\ndefaults.capacity_max = 6\n', [CAPMAX()], /^tune: \[defaults\] is set in dotted or inline-table form in the config: edit it by hand\n$/],
    ['schema = 4\ndefaults = { capacity_max = 6 }\n', [CAPMAX()], /^tune: \[defaults\] is set in dotted or inline-table form/],
    // a stale Weight from: rollouts.toml's weight part, not the proposal's
    ['schema = 6\n\n[repo."o/r"]\nweight_mem_gb = 4\n', [P('p1', 'weight_mem_gb', 3, 2, { rule: 'weight-measured-lower', direction: -1 })],
      /^tune: p1's from is stale: weight_mem_gb is 4 now, not 3/],
  ]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, text)
    refusedNothingWritten(home, ['--scores', writeScores(home, { proposals }), '--pick', 'p1', '--repo', repo], 2, re, text)
  }
})

const WKID = knobKey('o/r', 'weight_mem_gb', 'weight-measured-lower', -1)
const LOWER = () => P('p1', 'weight_mem_gb', 3, 2, { rule: 'weight-measured-lower', direction: -1 })
const W_AGREE = TWO_AGREE.map((l) => {
  const d = JSON.parse(l)
  return d.kind === 'proposal' ? JSON.stringify({ ...d, id: WKID, key: 'weight_mem_gb', rule: 'weight-measured-lower', direction: -1, from: 3, to: 2, ranAt: 3 }) : l
})

test('KT5 (f) --auto holds a cautioned capacity_max raise, counts only room weeks toward an uncautioned one and lands it once per Reflection; lands an agreed Weight lower, and holds it on a load-topped ledger', (t) => {
  {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, [...TWO_AGREE, TL_NOW])
    held(home, autoArgs(writeScores(home, { proposals: [CAPMAX()], guardrails: OK_GUARDS }), repo), /^held capacity_max: a caution: Lachy decides$/m, CONFIG)
  }
  // p57-5, reading (b): an earlier budget-count-raise line held on the caution or on a partial window is passed over, its
  // rollouts never joining seen; every other rule counts as before
  const CKID = (repo = 'o/r') => knobKey(repo, 'capacity_max', 'budget-count-raise', 1)
  const capLine = (ts, r, rollouts, held, repo = 'o/r') => knobLine(ts, r, rollouts, { id: CKID(repo), repo, key: 'capacity_max', rule: 'budget-count-raise', from: 6, to: 7, ranAt: 6, held })
  const C1 = 'a caution: Lachy decides'
  const day = (d, h) => `2026-10-0${d}T0${h}:00:00.000Z`
  const R3 = 'r-20261004T000000Z-333333'
  const three = (held, rollouts = [['a'], ['b'], ['c']], line = capLine) => [R0, R1, R3].slice(0, held.length)
    .flatMap((r, i) => [line(day(i + 1, 1), r, rollouts[i], held[i]), closeLine(day(i + 1, 2), r)])
  {
    const ROWS = [
      ['two held on the caution', three([C1, C1]), 'budget-count-raise', 1],
      ['one cautioned, one partial window, one agreeing', three([C1, 'partial window', 'agreement 1 of 3']), 'budget-count-raise', 2],
      ['two not held on the caution', three(['agreement 1 of 3', 'agreement 2 of 3']), 'budget-count-raise', 3],
      ['a cautioned line naming x, then an uncautioned one naming x', three([C1, 'agreement 1 of 3'], [['x'], ['x']]), 'budget-count-raise', 2],
      ['control: two cautioned lines of slot-bound-raise', three([C1, C1], undefined, (ts, r, ro, held) => knobLine(ts, r, ro, { held })), 'slot-bound-raise', 3],
    ]
    const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
      'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)', 'a = json.load(sys.stdin)',
      'sc = {"repo": "o/r", "rollout": "demo-rollout"}',
      'print(json.dumps([m.agreement(sc, p, a["rid"], [], [json.loads(l) for l in rows]) for p, rows in a["rows"]]))'].join('\n')
    const props = { 'budget-count-raise': { key: 'capacity_max', rule: 'budget-count-raise', direction: 1 }, 'slot-bound-raise': { key: 'parallel_ceiling', rule: 'slot-bound-raise', direction: 1 } }
    const home = tmpHome(t)
    const r = spawnSync('python3', ['-B', '-c', body, TUNE], { encoding: 'utf8', env: env(home), input: JSON.stringify({ rid: RNOW, rows: ROWS.map(([, rows, rule]) => [props[rule], rows]) }) })
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(JSON.parse(r.stdout), ROWS.map((x) => x[3]), JSON.stringify(ROWS.map((x) => x[0])))
  }
  {
    // the CLI: two cautioned earlier lines leave an uncautioned raise at 1 of 3; two room weeks land it, once: a second
    // repo agreeing in the same Reflection is held by check (4), capacity_max being one value for the Mac
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, [...three([C1, C1]), TL_NOW])
    held(home, autoArgs(writeScores(home, { proposals: [CAPMAX_ROOM()], guardrails: OK_GUARDS }), repo), /^held capacity_max: agreement 1 of 3$/m, CONFIG)
    writeReflections(home, [...three(['agreement 1 of 3', 'agreement 2 of 3']),
      ...three(['agreement 1 of 3', 'agreement 2 of 3'], [['p'], ['q']], (ts, r, ro, h) => capLine(ts, r, ro, h, 'o/other')), TL_NOW])
    const r = tune(home, autoArgs(writeScores(home, { proposals: [CAPMAX_ROOM()], guardrails: OK_GUARDS }), repo))
    assert.equal(r.status, 0, r.stderr)
    const [l, ...rest] = lines(tuningsPath(home))
    assert.equal(rest.length, 0)
    assert.deepEqual(l.applied.map((a) => [a.key, a.from, a.to, a.rule, a.agreed]), [['capacity_max', 6, 7, 'budget-count-raise', 3]])
    assert.match(fs.readFileSync(tomlPath(home), 'utf8'), /^schema = 4\n[\s\S]*\[defaults\]\n[^[]*capacity_max = 7\n/)
    const other = gitRepo(home, 'https://github.com/o/other.git', 'other')
    const r2 = tune(home, autoArgs(writeScores(home, { repo: 'o/other', rollout: 'other-rollout', proposals: [CAPMAX_ROOM()], guardrails: OK_GUARDS }), other))
    assert.equal(r2.status, 0, r2.stderr)
    assert.match(r2.stdout, new RegExp(`^held capacity_max: Reflection ${RNOW} already moved capacity_max \\(${l.id}\\)$`, 'm'))
    assert.equal(lines(tuningsPath(home)).length, 1, 'at most one capacity_max line per Reflection')
  }
  {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, [...W_AGREE, tlLine('load', { load: 12.5, stalls: 7.5 })])
    held(home, autoArgs(writeScores(home, { proposals: [LOWER()], guardrails: OK_GUARDS }), repo),
      /^held weight_mem_gb: machine load tops the Time-lost ledger \(12\.5 h of 20 h\): a weight_mem_gb lower waits \(ADR 0051, ADR 0083\)$/m, CONFIG)
  }
  {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, CONFIG)
    writeReflections(home, [...W_AGREE, TL_NOW])
    const r = tune(home, autoArgs(writeScores(home, { proposals: [LOWER()], guardrails: OK_GUARDS }), repo))
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(lines(tuningsPath(home))[0].applied.map((a) => [a.key, a.from, a.to, a.agreed]), [['weight_mem_gb', 3, 2, 3]])
    assert.match(fs.readFileSync(tomlPath(home), 'utf8'), /^schema = 6\n[\s\S]*\[repo\."o\/r"\]\n[^[]*weight_mem_gb = 2\n/)
    assert.match(r.stdout, /^applied weight_mem_gb 3 → 2 for o\/r: takes effect at o\/r's next `next` call/m)
  }
})

test('KT5 (g) the load hold: a Weight lower and a capacity_max raise wait on a load-topped ledger, a Weight raise passes check (6)', (t) => {
  const home = tmpHome(t)
  const body = ['import importlib.util, json, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)', 'a = json.load(sys.stdin)',
    'print(json.dumps([m.load_hold(p, a["rid"], a["lines"]) for p in a["props"]]))'].join('\n')
  const ledger = [JSON.parse(tlLine('load', { load: 12.5, stalls: 7.5 }))]
  const props = [LOWER(), P('p2', 'weight_cores', 1, 2, { rule: 'weight-measured-raise', direction: 1 }), CAPMAX(), RAISE()]
  const r = spawnSync('python3', ['-B', '-c', body, TUNE], { encoding: 'utf8', env: env(home), input: JSON.stringify({ rid: RNOW, lines: ledger, props }) })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [
    'machine load tops the Time-lost ledger (12.5 h of 20 h): a weight_mem_gb lower waits (ADR 0051, ADR 0083)',
    null,
    'machine load tops the Time-lost ledger (12.5 h of 20 h): a capacity_max raise waits (ADR 0051, ADR 0083)',
    'machine load tops the Time-lost ledger (12.5 h of 20 h): a Parallel ceiling raise waits (ADR 0051)',
  ])
})

test('KT5 (h) --revert of a Weight auto line lands its reverse, rollouts.toml\'s value read from `weight`', (t) => {
  const W2 = `schema = 6\n\n${CONFIG.replace('max_review_rounds = 4\n', 'max_review_rounds = 4\nweight_mem_gb = 2\n')}`
  const { home, args } = revertCase(t, {
    tunings: [AUTO_LINE({ applied: [{ key: 'weight_mem_gb', from: 3, to: 2, ranAt: 3, rule: 'weight-measured-lower', evidence: 'e', agreeing: 0, agreed: 3 }] })],
    toml: W2, scores: { ranAt: { ...RAN4, capacity_max: null, weight_mem_gb: 2, weight_cores: 2 } } })
  const r = tune(home, args)
  assert.equal(r.status, 0, r.stderr)
  const l = lines(tuningsPath(home))[1]
  assert.deepEqual([l.reverts, l.applied.map((e) => [e.key, e.from, e.to, e.ranAt, e.rule])], ['t-auto', [['weight_mem_gb', 2, 3, 2, 'revert:weight-measured-lower']]])
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), W2.replace('weight_mem_gb = 2', 'weight_mem_gb = 3'))
})

// ---- KT6: the reader check (rollout-settings.py's header; p53-5) ----------------------------------------------------
// A capacity_max or Weight Tuning raises the file's schema, so before anything is written each live rollout's engine root
// reads the new file (inert-paths.py's reader_check()). The fixture: one live rollout note stamped at a usable snapshot
// whose rollout-settings.py is a pre-P29 stub that refuses any top-level `schema` line.
function preP29Tasks(home) {
  const snap = path.join(home, 'snap')
  const scripts = path.join(snap, 'skills', '_shared', 'scripts')
  fs.mkdirSync(scripts, { recursive: true })
  fs.writeFileSync(path.join(scripts, 'rollout-settings.py'), 'def resolve(repo=None, path=None):\n    for line in open(path):\n' +
    '        if line.startswith("schema"):\n            raise ValueError(\'unknown top-level key "schema"\')\n    return {}\n')
  fs.writeFileSync(path.join(scripts, 'engine-snapshot.py'), '# the snapshot marker\n')
  const genv = { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: '1' }
  const g = (...a) => execFileSync(REAL_GIT, ['-C', snap, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a],
    { encoding: 'utf8', env: genv }).trim()
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'pre-P29')
  const sha = g('rev-parse', 'HEAD')
  g('checkout', '-q', '--detach', sha)
  const td = path.join(home, 'tasks')
  fs.mkdirSync(td)
  fs.writeFileSync(path.join(td, 'ro.md'), `---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\nengine_snapshot: "${snap}"\nengine_sha: ${sha}\n---\n`)
  return { snap, td }
}

test('KT6 a schema raise runs the reader check: a pre-P29 live engine refuses it (exit 1, nothing written, a dry run too); no raise, no check', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const { snap, td } = preP29Tasks(home)
  const config = '[defaults]\nparallel_ceiling = 4\n'
  writeToml(home, config)
  const scores = writeScores(home, { binding: 'budget-bound', proposals: [CAPMAX()] })
  for (const extra of [[], ['--dry-run']]) {
    const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo, '--tasks-dir', td, ...extra])
    assert.equal(r.status, 1, r.stderr)
    assert.equal(r.stderr, `tune: [[ro]] runs on ${snap}, whose rollout-settings.py refuses the new file (unknown top-level key "schema"): ` +
      'update that checkout to a P29+ release, or wait for the rollout to finish\n' +
      'tune: nothing written: a live rollout\'s engine cannot read the raised `schema` line\n', extra.join(' '))
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config, 'byte-identical')
    assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
  }
  // the file already at schema 4: nothing is raised, so the pre-P29 engine is never asked
  writeToml(home, `schema = 4\n\n${config}`)
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo, '--tasks-dir', td])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), 'schema = 4\n\n[defaults]\nparallel_ceiling = 4\ncapacity_max = 7\n')
})

// ---- KT7: overtime_runs (p39-14, ADR 0070 d8) ------------------------------------------------------------------------
// A per-repo Tuning key (schema 8) no rollout note stamps: a pick lands in the repo table and raises the schema to 8,
// which runs the reader check. The floor: a Tuning moves it only between values >= 1, so a pick to or from 0 is refused
// (exit 2, nothing written) and --auto holds such a proposal with the same reason.
const OT_EFFECT = 'takes effect at o/r\'s next automatic retry, running rollouts included (read live); schedule stamps it on no rollout note'
const OT_FLOOR = 'overtime_runs moves by Tuning only between values >= 1 (0, no Overtime, is set by hand)'

test('KT7 (a) an overtime_runs pick lands in the repo table and raises the schema to 8, with the reader check', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, '[defaults]\nparallel_ceiling = 4\n')
  const scores = writeScores(home, { proposals: [P('p1', 'overtime_runs', 3, 2, { direction: -1 })] })
  const r = tune(home, ['--scores', scores, '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, 'WARN: tune: no tasks dir at ~/repos/obsidian/Work/Tasks: the reader check read no live rollout\n', 'the raise ran the reader check')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), 'schema = 8\n\n[defaults]\nparallel_ceiling = 4\n\n[repo."o/r"]\novertime_runs = 2\n')
  assert.deepEqual(resolved(home, repo).settings.overtime_runs, { value: 2, source: 'file:repo' })
  assert.equal(r.stdout.split('\n').filter(Boolean).at(-1), `applied overtime_runs 3 → 2 for o/r: ${OT_EFFECT}`)
})

test('KT7 (b) a pick to 0 or from 0 is refused by the floor, exit 2, rollouts.toml and tunings.jsonl untouched; --auto holds it', (t) => {
  for (const [toml, p] of [['[defaults]\nparallel_ceiling = 4\n', P('p1', 'overtime_runs', 1, 0, { direction: -1 })],
    ['schema = 8\n\n[repo."o/r"]\novertime_runs = 0\n', P('p1', 'overtime_runs', 0, 1, { direction: 1 })]]) {
    const home = tmpHome(t)
    const repo = gitRepo(home)
    writeToml(home, toml)
    refusedNothingWritten(home, ['--scores', writeScores(home, { proposals: [p] }), '--pick', 'p1', '--repo', repo], 2,
      new RegExp(`^tune: p1: ${OT_FLOOR.replace(/[()]/g, '\\$&')}: nothing written\\n$`), toml)
  }
  const home = tmpHome(t)
  const repo = gitRepo(home)
  writeToml(home, CONFIG)
  writeReflections(home, [...TWO_AGREE, TL_NOW])
  held(home, autoArgs(writeScores(home, { proposals: [P('p1', 'overtime_runs', 1, 0, { direction: -1 })], guardrails: OK_GUARDS }), repo),
    new RegExp(`^held overtime_runs: ${OT_FLOOR.replace(/[()]/g, '\\$&')}$`, 'm'), CONFIG)
})

// ---- KT8: the Fable ceilings (p46-10, ADR 0079 d6 and d9) -------------------------------------------------------------
// tune.py is the ceiling's one writer: --ceilings lands a ready arms role at step 14 (ADR 0037 d5), --ceiling-revert
// undoes a landing on its declared risk (arms.py's revertGuard), and --ceiling-yes applies Lachy's yes to a decision
// task's `- ceiling` item. Each move is one `ceiling` line in tunings.jsonl and one [defaults] key in rollouts.toml; the
// ladder's [share] is the seed for a role rollouts.toml does not set. The span is written by hand in span.json's shape.
function armsKey(role, signal) {
  const body = ['import importlib.util, sys', 'spec = importlib.util.spec_from_file_location("rr", sys.argv[1])',
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)', 'print(m.arms_key(sys.argv[2], sys.argv[3]))'].join('\n')
  return execFileSync('python3', ['-B', '-c', body, RUN_RECORD, role, signal], { encoding: 'utf8', env: { PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV } }).trim()
}
const CEILING_EFFECT = 'takes effect, read live, at each task\'s first dispatch and each Workflow call\'s doubled-review ' +
  'first reviewer on a p46-10+ engine snapshot (a stamped task keeps its arm; a rollout on an older snapshot keeps drawing on ladder.toml\'s [share] until it ends)'
const KB = armsKey('builder', 'win')
const ARM = { landed: 3, handsOffRate: 0.6667, escapes: 0, tokensPerMerge: 2000 }
const ARMS_EVIDENCE = 'opus 3 landed, Hands-off 0.6667, 0 Escape(s), tokens per merge 2000; fable 3 landed, Hands-off 1, 0 Escape(s), ' +
  `tokens per merge 2000; agreed with ${R1}, ${R0}`
const ready = (o = {}) => ({ verdict: 'win', signal: 'win', direction: 1, from: 50, to: 60, kid: KB, agreement: 3, agreedWith: [R1, R0], ready: true,
  item: null, held: 'agreed by 3 Reflections (ADR 0037 d5): tune.py --ceilings lands it at step 14', caution: '', opus: ARM,
  fable: { ...ARM, handsOffRate: 1 }, revertGuard: { widening: [], narrowing: [] }, ...o })
const ladderPath = (home) => path.join(home, '.config', 'thread', 'ladder.toml')
function ceilingHome(t, { toml = CONFIG, share = 'builder = 0.5', roles = { builder: ready() }, rid = RNOW, reflections = [] } = {}) {
  const home = tmpHome(t)
  writeToml(home, toml)
  fs.writeFileSync(ladderPath(home), `[[rung]]\nname = "opus-high"\nmodel = "opus"\neffort = "high"\njudge = "high"\nreview = "xhigh"\n\n[share]\n${share}\n`)
  writeReflections(home, reflections)
  const span = path.join(home, 'span.json')
  fs.writeFileSync(span, JSON.stringify({ reflection: rid, since: '2026-09-29T00:00:00.000Z', until: '2026-10-06T00:00:00.000Z', rollouts: [], arms: { roles } }))
  const td = path.join(home, 'vault-tasks')
  fs.mkdirSync(td)
  return { home, span, td }
}
const ceilingLines = (home) => (fs.existsSync(tuningsPath(home)) ? lines(tuningsPath(home)) : [])
const bytes = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null)

test('KT8 (a) --ceilings lands a ready role: schema raised to 10, one [defaults] key, one auto ceiling line; a re-run is held and writes nothing', (t) => {
  const { home, span, td } = ceilingHome(t)
  const args = ['--ceilings', '--span', span, '--reflection', RNOW, '--tasks-dir', td]
  const r = tune(home, args)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), `schema = 10\n\n${CONFIG.replace('parallel_ceiling = 4\n', 'parallel_ceiling = 4\nfable_ceiling_builder = 60\n')}`)
  const [l, ...rest] = ceilingLines(home)
  assert.equal(rest.length, 0)
  assert.deepEqual([l.kind, l.rollout, l.task, l.auto, l.reflection, l.reverts, l.decisionTask], ['ceiling', null, null, true, RNOW, undefined, undefined])
  assert.deepEqual(l.applied, [{ role: 'builder', from: 50, to: 60, rule: 'win', evidence: ARMS_EVIDENCE, kid: KB, agreed: 3 }])
  assert.equal(r.stdout, `recorded ${l.id} in ${tuningsPath(home)}\napplied ceiling builder 50 → 60: ${CEILING_EFFECT}\n`)
  const toml = fs.readFileSync(tomlPath(home), 'utf8')
  const again = tune(home, args)
  assert.equal(again.status, 0, again.stderr)
  assert.equal(again.stdout, `held ceiling builder: Reflection ${RNOW} already moved builder (${l.id})\n`)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), toml)
  assert.equal(ceilingLines(home).length, 1)
})

test('KT8 (b) --ceilings holds a stale from and leaves a role that is not ready alone; a closed Reflection or another\'s span is refused', (t) => {
  const declared = `schema = 10\n\n${CONFIG.replace('parallel_ceiling = 4\n', 'parallel_ceiling = 4\nfable_ceiling_builder = 40\n')}`
  const stale = ceilingHome(t, { toml: declared, roles: { builder: ready(), investigator: ready({ ready: false, held: 'agreement 1 of 3', kid: armsKey('investigator', 'win') }) } })
  held(stale.home, ['--ceilings', '--span', stale.span, '--reflection', RNOW, '--tasks-dir', stale.td],
    /^held ceiling builder: stale from: the ceiling is 40 now \(a hand edit or a declaration since span\)\n$/, declared)
  const closed = ceilingHome(t, { reflections: [closeLine('2026-10-06T01:00:00.000Z', RNOW)] })
  refusedNothingWritten(closed.home, ['--ceilings', '--span', closed.span, '--reflection', RNOW, '--tasks-dir', closed.td], 2,
    new RegExp(`^tune: Reflection ${RNOW} is closed: nothing written\\n$`), CONFIG)
  const other = ceilingHome(t, { rid: R2 })
  refusedNothingWritten(other.home, ['--ceilings', '--span', other.span, '--reflection', RNOW, '--tasks-dir', other.td], 2,
    new RegExp(`^tune: --span \\S+ is Reflection ${R2}'s, not ${RNOW}'s\\n$`), CONFIG)
})

test('KT8 (c) the schema raise runs the reader check: a pre-P29 live engine refuses it (exit 1, nothing written, a dry run too); at schema 10 no check runs', (t) => {
  const { home, span } = ceilingHome(t)
  const { td } = preP29Tasks(home)
  for (const extra of [[], ['--dry-run']]) {
    const r = tune(home, ['--ceilings', '--span', span, '--reflection', RNOW, '--tasks-dir', td, ...extra])
    assert.equal(r.status, 1, r.stderr)
    assert.match(r.stderr, /tune: nothing written: a live rollout's engine cannot read the raised `schema` line\n$/)
    assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), CONFIG, 'byte-identical')
    assert.ok(!fs.existsSync(tuningsPath(home)), 'no tunings.jsonl')
  }
  writeToml(home, `schema = 10\n\n${CONFIG}`)
  const r = tune(home, ['--ceilings', '--span', span, '--reflection', RNOW, '--tasks-dir', td])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '', 'no raise, no check')
  assert.match(fs.readFileSync(tomlPath(home), 'utf8'), /^\[defaults\]\nparallel_ceiling = 4\nfable_ceiling_builder = 60\n/m)
})

// A landing a later reading reverts: Reflection R1 (closed) moved builder 50 -> 60; this reading reads it at 60.
const LANDED = `schema = 10\n\n${CONFIG.replace('parallel_ceiling = 4\n', 'parallel_ceiling = 4\nfable_ceiling_builder = 60\n')}`
const GUARD = 'tokens per merge: fable 6000.0 over opus 2000.0 by more than 25 %'
const cline = (id, f, ts = '2026-10-02T03:00:00.000Z') => JSON.stringify({ v: 1, ts, host: 'h', rollout: null, task: null, kind: 'ceiling', id, ...f })
const LANDING = cline('t-land', { applied: [{ role: 'builder', from: 50, to: 60, rule: 'win', evidence: 'e', kid: KB, agreed: 3 }], auto: true, reflection: R1 })
function revertHome(t, { tunings = [LANDING], toml = LANDED, guard = [GUARD], reflections = [closeLine('2026-10-02T04:00:00.000Z', R1)], share } = {}) {
  const role = ready({ from: 60, to: 70, ready: false, item: null, held: 'a Guardrail is breached', revertGuard: { widening: guard, narrowing: [] } })
  const c = ceilingHome(t, { toml, reflections, share, roles: { builder: role, lead: role } })
  fs.writeFileSync(tuningsPath(c.home), tunings.map((x) => `${x}\n`).join(''))
  return { ...c, args: ['--ceiling-revert', 't-land', '--span', c.span, '--reflection', RNOW, '--tasks-dir', c.td] }
}

test('KT8 (d) --ceiling-revert lands the reverse on a measured widening guard: one auto line with reverts, revert:<signal>, no agreed', (t) => {
  const { home, args } = revertHome(t)
  const r = tune(home, args)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), LANDED.replace('fable_ceiling_builder = 60', 'fable_ceiling_builder = 50'))
  const l = ceilingLines(home)[1]
  assert.deepEqual([l.auto, l.reflection, l.reverts], [true, RNOW, 't-land'])
  assert.deepEqual(l.applied, [{ role: 'builder', from: 60, to: 50, rule: 'revert:win', evidence: `revert t-land: ${GUARD}`, kid: KB }])
  assert.match(r.stdout, /^applied ceiling builder 60 → 50: /m)
})

test('KT8 (e) --ceiling-revert refuses, exit 2 and nothing written: no guard, a hand edit, its own Reflection, an unclosed one, reverted, a revert, a lead landing', (t) => {
  const REVERTED = cline('t-rev', { applied: [{ role: 'builder', from: 60, to: 50, rule: 'revert:win', evidence: 'e' }], auto: true, reflection: R2, reverts: 't-land' },
    '2026-10-03T03:00:00.000Z')
  // p134-1: a standing auto landing that moved the lead (none exists; the lead is no drawn role since) is never reverted,
  // even with the span's lead role carrying a widening guard (a ladder naming `lead` is refused, p77-1)
  const LEAD_LANDING = cline('t-land', { applied: [{ role: 'lead', from: 50, to: 60, rule: 'win', evidence: 'e', kid: armsKey('lead', 'win'), agreed: 3 }],
    auto: true, reflection: R1 })
  const cases = [
    ['a rollout breach alone (an empty guard)', { guard: [] }, /no declared risk of a widening is read for builder/],
    ['a hand edit since', { toml: LANDED.replace('= 60', '= 70') }, /rollouts\.toml no longer holds t-land's builder 60 \(it is 70 now\): a hand edit, left alone/],
    ['the landing\'s own Reflection', { tunings: [LANDING.replace(R1, RNOW)] }, /landed in this Reflection/],
    ['an unclosed landing Reflection', { reflections: [] }, new RegExp(`t-land's Reflection ${R1} is not closed`)],
    ['already reverted', { tunings: [LANDING, REVERTED] }, /t-land's builder is already reverted/],
    ['a lead landing (no drawn role since p134-1)', { tunings: [LEAD_LANDING], share: 'builder = 0.5' }, /t-land's lead/],
  ]
  for (const [name, opts, re] of cases) {
    const { home, args } = revertHome(t, opts)
    const before = [bytes(tuningsPath(home)), bytes(tomlPath(home))]
    const r = tune(home, args)
    assert.equal(r.status, 2, `${name}: ${r.stderr}`)
    assert.match(r.stderr, /^tune: t-land is not reverted: /, name)
    assert.match(r.stderr, re, name)
    assert.deepEqual([bytes(tuningsPath(home)), bytes(tomlPath(home))], before, `${name}: nothing written`)
  }
  const { home, span, td } = revertHome(t, { tunings: [LANDING, REVERTED] })
  const r = tune(home, ['--ceiling-revert', 't-rev', '--span', span, '--reflection', RNOW, '--tasks-dir', td])
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /t-rev is itself a revert: a revert is never reverted/)
})

// Lachy's yes: the decision task lists the item, and the ceiling now is its from.
function yesHome(t, { toml = CONFIG, share = 'builder = 0.5', item } = {}) {
  const c = ceilingHome(t, { toml, share })
  fs.writeFileSync(path.join(c.td, 'thread-skill-decisions-2026-11-27.md'), ['---', 'tags: [task, decisions]', 'status: open', '---', '',
    `## Reflection ${R2}`, '', 'Fable ceilings for Lachy (…):', item, ''].join('\n'))
  return c
}
const yesArgs = (td, role, from, to, kid) => ['--ceiling-yes', '--role', role, '--from', String(from), '--to', String(to), '--kid', kid,
  '--task', 'thread-skill-decisions-2026-11-27', '--tasks-dir', td]

test('KT8 (f) --ceiling-yes lands a listed trade and a listed caution to 0, each one line carrying decisionTask; it refuses a stale from, an unlisted item, a wrong kid, a move that is no step and the lead', (t) => {
  const KT = armsKey('builder', 'trade-handsOff')
  const item = `- ceiling ${KT} at 50: Fable ceiling builder 50% -> 60% (trade-handsOff); a trade (gains handsOffRate, costs quality): Lachy decides; evidence e; rollouts [[a]]`
  const { home, td } = yesHome(t, { item })
  const r = tune(home, yesArgs(td, 'builder', 50, 60, KT))
  assert.equal(r.status, 0, r.stderr)
  const [l] = ceilingLines(home)
  assert.deepEqual([l.kind, l.auto, l.reflection, l.decisionTask], ['ceiling', undefined, undefined, 'thread-skill-decisions-2026-11-27'])
  assert.deepEqual(l.applied, [{ role: 'builder', from: 50, to: 60, rule: 'trade-handsOff', kid: KT,
    evidence: `Lachy's yes to [[thread-skill-decisions-2026-11-27]]'s - ceiling ${KT} at 50` }])
  assert.match(fs.readFileSync(tomlPath(home), 'utf8'), /^fable_ceiling_builder = 60$/m)
  // a second yes to the same item: the ceiling is 60 now, so its from is stale
  const toml = fs.readFileSync(tomlPath(home), 'utf8')
  const stale = tune(home, yesArgs(td, 'builder', 50, 60, KT))
  assert.equal(stale.status, 2)
  assert.equal(stale.stderr, 'tune: stale from: the builder ceiling is 60 now, not 50: record it with reflect.py moot\n')
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), toml)
  assert.equal(ceilingLines(home).length, 1)
  // a caution to 0 lands only this way
  const KL = armsKey('investigator', 'loss')
  const zero = yesHome(t, { share: 'investigator = 0.1', item: `- ceiling ${KL} at 10: Fable ceiling investigator 10% -> 0% (loss); a caution: Lachy decides; caution turns the investigator arm off (0 is set by hand)` })
  const z = tune(zero.home, yesArgs(zero.td, 'investigator', 10, 0, KL))
  assert.equal(z.status, 0, z.stderr)
  assert.match(fs.readFileSync(tomlPath(zero.home), 'utf8'), /^fable_ceiling_investigator = 0$/m)
  for (const [name, args, re] of [
    ['an unlisted item', yesArgs(td, 'builder', 60, 70, KT), /lists no `- ceiling \S+ at 60: Fable ceiling builder 60% -> 70%` line/],
    ['a wrong kid', yesArgs(td, 'builder', 60, 70, KL), /--kid \S+ is no ceiling id of builder/],
    ['a move that is no step', yesArgs(td, 'builder', 60, 80, KT), /one step of 10 points between 0 and 100, not 60 -> 80/],
    ['the lead, no drawn role since p134-1', yesArgs(td, 'lead', 60, 70, KT), /^tune: --role lead is no drawn role \(master-review, builder, investigator\)\n$/],
  ]) {
    const x = tune(home, args)
    assert.equal(x.status, 2, `${name}: ${x.stderr}`)
    assert.match(x.stderr, re, name)
    assert.equal(ceilingLines(home).length, 1, `${name}: nothing written`)
  }
})

test('KT8 (p81-1) the Fable switch off for a role: --ceilings holds it, --ceiling-revert and --ceiling-yes refuse, each naming the switch; nothing written', (t) => {
  const OFF = 'the Fable switch is off for builder (Chorus ADR 0137): no ceiling lands'
  const land = ceilingHome(t)
  const yes = yesHome(t, { item: `- ceiling ${KB} at 50: Fable ceiling builder 50% -> 60% (win); a caution: Lachy decides` })
  const undo = revertHome(t)
  for (const [home, args, status, stdout, stderr] of [
    [land.home, ['--ceilings', '--span', land.span, '--reflection', RNOW, '--tasks-dir', land.td], 0, `held ceiling builder: ${OFF}\n`, ''],
    [undo.home, undo.args, 2, '', `tune: t-land is not reverted: ${OFF}: nothing written\n`],
    [yes.home, yesArgs(yes.td, 'builder', 50, 60, KB), 2, '', `tune: ${OFF}: record it with reflect.py moot\n`],
  ]) {
    const before = [bytes(tuningsPath(home)), bytes(tomlPath(home))]
    // the other two roles on: the refusal is this role's own answer
    const r = tune(home, args, { extra: { FABLE_STUB: 'bare,master-review,investigator' } })
    assert.deepEqual([r.status, r.stdout, r.stderr], [status, stdout, stderr], args[0])
    assert.deepEqual([bytes(tuningsPath(home)), bytes(tomlPath(home))], before, `${args[0]}: nothing written`)
  }
})

test('KT8 (g) usage: the ceiling verbs\' flags, each refusal exit 2 and nothing written', (t) => {
  const home = tmpHome(t)
  writeToml(home, CONFIG)
  const repo = gitRepo(home)
  const scores = writeScores(home, { proposals: [RAISE()] })
  const span = path.join(home, 'span.json')
  for (const [args, re] of [
    [['--scores', scores, '--ceilings', '--span', span, '--reflection', RNOW], /^tune: --scores goes with --pick, --record-only, --auto or --revert only\n$/],
    [['--scores', scores, '--auto', '--repo', repo, '--reflection', RNOW, '--span', span], /^tune: --span goes with --ceilings or --ceiling-revert only\n$/],
    [['--ceilings', '--reflection', RNOW], /^tune: --ceilings and --ceiling-revert need --span <span\.json>/],
    [['--ceilings', '--span', span], /^tune: --ceilings and --ceiling-revert need --reflection <id>/],
    [['--ceiling-yes', '--repo', repo, '--role', 'builder', '--from', '50', '--to', '60', '--kid', 'abcdef01', '--task', 'd'], /^tune: --repo goes with no ceiling verb: a Fable ceiling is machine-wide\n$/],
    [['--scores', scores, '--pick', 'p1', '--repo', repo, '--role', 'builder'], /^tune: --role goes with --ceiling-yes only\n$/],
    [['--ceiling-yes', '--reflection', RNOW, '--role', 'builder', '--from', '50', '--to', '60', '--kid', 'abcdef01', '--task', 'd'],
      /^tune: --reflection goes with --auto, --revert, --ceilings or --ceiling-revert only\n$/],
    [['--ceiling-yes', '--role', 'builder', '--from', '50'], /^tune: --ceiling-yes needs --to, --kid, --task\n$/],
    [['--auto', '--repo', repo, '--reflection', RNOW], /^tune: --pick, --record-only, --auto and --revert need --scores <score\.json\|->\n$/],
  ]) {
    refusedNothingWritten(home, args, 2, re, CONFIG)
  }
})

test('KT8 (h) a knob pick keeps a ceiling line byte-identical, and a knob edit that moves one is refused', (t) => {
  const home = tmpHome(t)
  const repo = gitRepo(home)
  const config = `schema = 10\n\n[defaults]\nfable_ceiling_builder = 60   # landed by tune.py\n\n[repo."o/r"]\nparallel_ceiling = 3\n`
  writeToml(home, config)
  const r = tune(home, ['--scores', writeScores(home, { proposals: [RAISE()] }), '--pick', 'p1', '--repo', repo])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(fs.readFileSync(tomlPath(home), 'utf8'), config.replace('parallel_ceiling = 3', 'parallel_ceiling = 4'))
  // control: an edit_text that also moves the ceiling is refused by the knob's validation
  const home2 = tmpHome(t)
  writeToml(home2, config)
  const repo2 = gitRepo(home2)
  const harness = ['import importlib.util, sys', 'spec = importlib.util.spec_from_file_location("tune", sys.argv[1])',
    'tune = importlib.util.module_from_spec(spec); spec.loader.exec_module(tune)', 'real = tune.edit_text',
    'tune.edit_text = lambda text, slug, picks, doc: real(text, slug, picks, doc).replace("fable_ceiling_builder = 60", "fable_ceiling_builder = 70")',
    'sys.exit(tune.main(sys.argv[2:]))'].join('\n')
  const x = spawnSync('python3', ['-B', '-c', harness, TUNE, '--scores', writeScores(home2, { proposals: [RAISE()] }), '--pick', 'p1', '--repo', repo2],
    { encoding: 'utf8', cwd: home2, env: env(home2) })
  assert.equal(x.status, 2, x.stderr)
  assert.equal(x.stderr, 'tune: the edit changes a Fable ceiling: nothing written\n')
  assert.equal(fs.readFileSync(tomlPath(home2), 'utf8'), config)
})
