// skills/_shared/scripts/estate-rank.py — the estate pass's ranker and the snooze record's one writer and reader
// (CONTEXT.md **Readiness grade**, **Review load**, **Unpark offer**, **Ranked slate**; ADR 0041;
// skills/_shared/readiness-grade.md). Every case runs the shipped script under one temp dir S: the fixture vault V,
// a fake HOME and the grades files the per-project grading agents would return, written by hand here. The scan is
// the real one (`estate-scan.py --vault V --today 2026-10-20 --deadline 0`, which starts no subprocess), run once and
// shared, so the ranker is pinned to the scan's actual schema; the cases that need a blocker mutate that JSON in
// memory into S/scan-*.json. Every rank run passes --today 2026-10-20; the snooze, unpark and kill cases (R1-R4: the
// Unpark offer's writes, p25-3) write only copies of V. R6 (schedule's Pre-flight, ADR 0047) ranks a vault of its own, VP.
// R9 (p48-3, ADR 0034's 2026-11-20 amendment) ranks a vault of its own, VL, under temp HOMEs holding rollouts.toml.
// R10 (p50-3, ADR 0077: the Drop grade and its doubt rules) ranks a vault of its own, VD.
// R11 (p60-6: the term check) ranks V's scan under two temp HOMEs of its own, one holding Act's declared repo's CONTEXT.md.
// R12 (p68-1, ADR 0047's 2026-12-16 amendment: a fork that rests on a probe) ranks a vault of its own, VR.
// R13 (p79-2, ADR 0047's 2026-12-28 amendment: a pick the brief hands him) ranks a vault of its own, VW; R14 runs the
// `picks` verb over one table of phrasings, the closed set of them.
// R15 (p83-1, Chorus ADR 0129 rulings 27 to 30: a task he filed) ranks a vault of its own, VF, twice: marked and not.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { root } from './lib/contract-text.mjs'

// The scripts dirs' __pycache__ as this file found them, before any run: each one's mtime, null when it is absent.
// Python writes a .pyc by renaming it into place, which moves its dir's mtime, so the read-only checks hold this
// file's runs to leaving them as they were. A stray that an earlier run outside the suite left (an agent's bare
// `python3` in the checkout) is no write of this file's and must not fail it (p58-4); run.sh's tree check holds
// every write of the whole run.
const PYCACHE = ['_shared'].map((d) => path.join(root, 'skills', d, 'scripts', '__pycache__'))
const pycache = () => PYCACHE.map((d) => { try { return fs.statSync(d).mtimeMs } catch { return null } })
const PYCACHE_BEFORE = pycache()

const RANK = path.join(root, 'skills', '_shared', 'scripts', 'estate-rank.py')
const SCAN = path.join(root, 'skills', '_shared', 'scripts', 'estate-scan.py')
const TODAY = '2026-10-20'

// The estate-scan suite's base env: git's repo-local names scrubbed, the real user base pinned (a `pip install
// --user` PyYAML resolves under HOME, which every run swaps), HOME and the events dir inside S.
const drop = spawnSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
const base = { ...process.env }
for (const name of drop) delete base[name]
base.PYTHONUSERBASE ??= spawnSync('python3', ['-c', 'import site; print(site.getuserbase())'], { encoding: 'utf8' }).stdout.trim()

const S = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'estate-rank-')))
after(() => fs.rmSync(S, { recursive: true, force: true }))
const HOME = path.join(S, 'home')
fs.mkdirSync(HOME, { recursive: true })
const env = { ...base }
for (const name of ['CLAUDE_PLUGIN_ROOT', 'PYTHONDONTWRITEBYTECODE']) delete env[name]
Object.assign(env, { HOME, THREAD_EVENTS_DIR: process.env.THREAD_TEST_EVENTS_DIR || path.join(S, 'events') })

const mkdir = (p) => fs.mkdirSync(p, { recursive: true })
const write = (p, text) => { mkdir(path.dirname(p)); fs.writeFileSync(p, text) }
const once = (fn) => { let v; return () => (v ??= fn()) }

// ---- Vault V -------------------------------------------------------------------------------------------------
const V = path.join(S, 'v')
const fm = (lines, body = '\n# Note\n') => `---\n${lines}\n---\n${body}`
const P = (name, status, rest = '') =>
  write(path.join(V, 'Work', 'Projects', `${name}.md`), fm(`tags:\n  - project${status ? `\nstatus: ${status}` : ''}${rest}`))
const T = (slug, status, projects, rest = '') => write(path.join(V, 'Work', 'Tasks', `${slug}.md`),
  fm(`tags:\n  - task\nstatus: ${status}\nprojects:${projects.length ? projects.map((p) => `\n  - "[[${p}]]"`).join('') : ' []'}${rest}`,
    `\n# Task ${slug}\n`))
const links = (key, list) => (list.length ? `\n${key}:${list.map((l) => `\n  - "${l.startsWith('[[') ? l : `[[${l}]]`}"`).join('')}` : '')

P('Crown', 'crowned', '\ncrowned: 2026-10-01\nrepos:\n  - ~/repos/crown')
P('Act', 'active', '\nrepos:\n  - ~/repos/act')
P('Shared', 'active', '\nrepos:\n  - ~/repos/act')
P('Two', 'active', '\nrepos:\n  - ~/repos/two-a\n  - ~/repos/two-b')
P('Que', 'queued')
P('QueCrowned', 'queued', '\ncrowned: 2026-09-01')  // a `crowned:` date on a queued project: not crowned
P('Lab', 'active')
P('Dep', 'active', '\nrepos:\n  - ~/repos/dep')
P('Hold', 'active')
P('Holdy', 'on-hold')  // standing other
P('Bare', '')  // standing none
P('Stale', 'active', '\nsnoozed_until: 2026-12-01\nsnoozed_ready: 9')  // snooze keys on an unparked project mean nothing
P('ParkOffer', 'parked')
P('ParkSnoozed', 'parked', '\nsnoozed_until: 2026-10-25\nsnoozed_ready: 2')
P('ParkGrown', 'parked', '\nsnoozed_until: 2026-10-25\nsnoozed_ready: 1')
P('ParkExpired', 'parked', '\nsnoozed_until: 2026-10-20\nsnoozed_ready: 1')
P('ParkDateOnly', 'parked', '\nsnoozed_until: 2026-10-30')
P('ParkBadDate', 'parked', '\nsnoozed_until: soon')
P('ParkNoReady', 'parked')
P('ParkDepOnly', 'parked')
P('ParkChain', 'parked')
P('ParkOrient', 'parked')  // its only task is Orient: no orient session and no Unpark offer
P('ParkCaps', 'Parked')  // a capitalised status reads as parked in the scan and in the snooze writer alike
P('DoneProj', 'parked', '\ndone: true')  // dead: not in the scan, refused by the snooze writer
write(path.join(V, 'Work', 'Projects', 'Area', 'Area.md'), fm('tags:\n  - area'))

T('crown-low', 'open', ['Crown'])
T('crown-par', 'open', ['Crown'])
for (const s of ['act-ready-l', 'act-call', 'act-grill', 'act-orient', 'act-tie-a', 'act-tie-b', 'act-event']) T(s, 'open', ['Act'])
T('act-later', 'open', ['Act'], '\ndue: 2026-11-20')
T('act-edge14', 'open', ['Act'], '\ndue: 2026-11-03')
T('act-edge15', 'open', ['Act'], '\ndue: 2026-11-04')
T('act-today', 'open', ['Act'], '\ndue: 2026-10-20')
T('act-baddue', 'open', ['Act'], '\ndue: soon-ish')
T('act-inprog', 'in-progress', ['Act'])
T('act-review', 'review', ['Act'])
T('act-hold', 'blocked', ['Act'])
T('act-thrice', 'open', ['Act'], '\ntaken_out: 3\ntaken_out_next: you')  // taken out three times: his (ADR 0070 d6)
T('multi-a', 'open', ['Act', 'Crown'])
for (const s of ['shared-par', 'shared-tie', 'shared-eye']) T(s, 'open', ['Shared'])
for (const s of ['two-repo', 'two-norepo', 'two-badrepo']) T(s, 'open', ['Two'])
T('que-call', 'open', ['Que'], '\ndue: 2026-10-25')
T('que-overdue', 'open', ['Que'], '\ndue: 2026-10-01')
for (const s of ['que-serial', 'que-orient', 'que-grill']) T(s, 'open', ['Que'])
T('qc-top', 'open', ['QueCrowned'])
const LAB = Array.from({ length: 25 }, (_, i) => `lab-${String(i + 1).padStart(2, '0')}`)
// lab-25 was taken out twice (ADR 0070 d6): case 3's raise reads it as Orient
for (const s of LAB) T(s, 'open', ['Lab'], s === 'lab-25' ? '\ntaken_out: 2\ntaken_out_next: rewrite' : '')
T('loose', 'open', [])
T('hold-only', 'open', ['Hold'], links('depends-on', ['act-orient']))
// Dep's tasks and what each depends on (case 16's table).
const DEP_LINKS = {
  'dep-same-a': [], 'dep-same-b': ['dep-same-a'], 'dep-on-inflight': ['act-inprog'], 'dep-call': [],
  'dep-on-call': ['dep-call'], 'dep-on-grill': ['act-grill'], 'dep-on-orient': ['act-orient'], 'dep-ungraded': [],
  'dep-on-ungraded': ['dep-ungraded'], 'dep-invalid': [], 'dep-on-invalid': ['dep-invalid'], 'dep-on-hold': ['act-hold'],
  'dep-on-unhomed': ['loose'], 'dep-on-landed': ['dep-landed', 'no-such-task'], 'dep-on-held': ['dep-on-call'],
  'dep-cycle-a': ['dep-cycle-b'], 'dep-cycle-b': ['dep-cycle-a'], 'dep-self': ['dep-self'], 'dep-on-parked': ['po-a'],
  'dep-alias': ['[[Work/Tasks/dep-call|the call]]'], 'dep-case': ['DEP-CALL'], 'dep-call-held': ['dep-ungraded'],
}
for (const [s, l] of Object.entries(DEP_LINKS)) T(s, 'open', ['Dep'], links('depends-on', l))
T('dep-blocked-by', 'open', ['Dep'], links('blocked-by', ['dep-call']))
T('dep-landed', 'done', ['Dep'])
T('po-a', 'open', ['ParkOffer'])
T('po-b', 'open', ['ParkOffer'])
T('ps-a', 'open', ['ParkSnoozed'])
T('pg-a', 'open', ['ParkGrown'])
T('pg-b', 'open', ['ParkGrown'])
T('pe-a', 'open', ['ParkExpired'])
T('pd-a', 'open', ['ParkDateOnly'])
T('pb-a', 'open', ['ParkBadDate'])
T('pn-call', 'open', ['ParkNoReady'], '\ndue: 2026-10-21')
T('pdo-a', 'open', ['ParkDepOnly'], links('depends-on', ['act-orient']))
T('pc-a', 'open', ['ParkChain'])
T('pc-b', 'open', ['ParkChain'], links('depends-on', ['pc-a']))
T('por-orient', 'open', ['ParkOrient'])

// ---- The scan, once ------------------------------------------------------------------------------------------
const scanRun = spawnSync('python3', [SCAN, '--vault', V, '--today', TODAY, '--deadline', '0'],
  { encoding: 'utf8', cwd: S, env, timeout: 60000 })
const SCAN_FILE = path.join(S, 'scan.json')
fs.writeFileSync(SCAN_FILE, scanRun.stdout)
let SCANNED = null
try { SCANNED = JSON.parse(scanRun.stdout) } catch { /* the first case names it */ }
const scanned = () => { assert.equal(scanRun.status, 0, scanRun.stderr); assert.ok(SCANNED, 'the scan printed JSON'); return SCANNED }

// ---- The grades ----------------------------------------------------------------------------------------------
const D = (question, recommendation, options, confidence = 'high') =>
  ({ question, recommendation, options, confidence, why: 'fixture: src/x.py:12' })
const one = () => [D('Which way?', 'left', ['left', 'right'])]
const G = (slug, grade, shape, extra = {}) => ({ slug, grade, shape, size: 'S', why: `fixture grade for ${slug}`, ...extra })
const DEP_READY = [...Object.keys(DEP_LINKS).filter((s) => !['dep-call', 'dep-ungraded', 'dep-invalid', 'dep-call-held'].includes(s)),
  'dep-blocked-by']
const MAIN = {
  Crown: [G('crown-low', 'Ready', 'session', { size: 'M' }), G('crown-par', 'Ready', 'parallel')],
  Act: [
    G('act-ready-l', 'Ready', 'parallel', { size: 'L' }),
    G('act-call', 'One call', 'parallel', { size: 'M', decisions: one() }),
    G('act-grill', 'Grill', 'serial', { size: 'M', decisions: [D('Schema?', 'flat', ['flat', 'nested'], 'medium'),
      D('Cache?', 'none', ['none', 'lru'], 'medium')] }),
    G('act-orient', 'Orient', 'serial', { size: 'L' }),
    ...['act-tie-a', 'act-tie-b', 'act-later', 'act-edge14', 'act-edge15', 'act-today', 'act-baddue'].map((s) => G(s, 'Ready', 'serial')),
    G('act-event', 'Ready', 'serial', { deadline: { date: '2026-10-22', why: 'the festival opens' } }),
    G('multi-a', 'Ready', 'serial', { size: 'M' }),
  ],
  Shared: [G('shared-par', 'Ready', 'parallel'), G('shared-tie', 'Ready', 'serial'),
    G('shared-eye', 'Ready', 'serial', { eyeCheck: true })],
  Two: [G('two-repo', 'Ready', 'parallel', { size: 'M', repo: '~/repos/two-a' }), G('two-norepo', 'Ready', 'parallel', { size: 'M' }),
    G('two-badrepo', 'Ready', 'parallel', { repo: '~/repos/elsewhere' })],
  Que: [
    G('que-call', 'One call', 'parallel', { gates: ['spend'], decisions: [D('Pay for the API?', 'yes, capped', ['yes, capped', 'no'])] }),
    G('que-serial', 'Ready', 'serial'), G('que-overdue', 'Ready', 'serial', { size: 'M' }), G('que-orient', 'Orient', 'session'),
    G('que-grill', 'Grill', 'serial', { decisions: [D('A?', 'a', ['a', 'b']), D('B?', 'a', ['a', 'b']), D('C?', 'a', ['a', 'b'])] }),
  ],
  QueCrowned: [G('qc-top', 'Ready', 'serial', { size: 'L' })],
  Hold: [G('hold-only', 'Ready', 'serial')],
  Dep: [...DEP_READY.map((s) => G(s, 'Ready', 'parallel')), G('dep-call', 'One call', 'parallel', { decisions: one() }),
    G('dep-call-held', 'One call', 'parallel', { decisions: one() }), G('dep-invalid', 'One call', 'parallel', { decisions: [] })],
}
const R = (slug) => G(slug, 'Ready', 'serial')
const PARKED = [
  { project: 'ParkOffer', tasks: [R('po-a'), G('po-b', 'One call', 'serial', { decisions: one() })] },
  { project: 'ParkSnoozed', tasks: [R('ps-a')] },
  { project: 'ParkGrown', tasks: [R('pg-a'), R('pg-b')] },
  { project: 'ParkExpired', tasks: [R('pe-a')] },
  { project: 'ParkDateOnly', tasks: [R('pd-a')] },
  { project: 'ParkBadDate', tasks: [R('pb-a')] },
  { project: 'ParkNoReady', tasks: [G('pn-call', 'One call', 'serial', { decisions: one() })] },
  { project: 'ParkDepOnly', tasks: [R('pdo-a')] },
  { project: 'ParkChain', tasks: [R('pc-a'), R('pc-b')] },
  { project: 'ParkOrient', tasks: [G('por-orient', 'Orient', 'serial')] },
]
const gradesFile = (name, data) => { const p = path.join(S, `grades-${name}.json`); write(p, JSON.stringify(data, null, 2) + '\n'); return p }
const MAIN_FILES = [...Object.entries(MAIN).map(([project, tasks]) => gradesFile(project, { project, tasks })),
  gradesFile('parked', PARKED)]  // the parked projects as one array file

// ---- Running it ----------------------------------------------------------------------------------------------
// `stdinFile` feeds a file to the child's stdin by descriptor: a spawnSync `input` larger than a pipe buffer (the scan is
// about 67 KB) intermittently never reaches EOF on macOS, which left `--scan -` blocked in read() until the timeout.
function py(args, { stdinFile, extra = {} } = {}) {
  const fd = stdinFile ? fs.openSync(stdinFile, 'r') : null
  let r
  try {
    r = spawnSync('python3', [RANK, ...args], { encoding: 'utf8', cwd: S, env: { ...env, ...extra }, timeout: 60000,
      stdio: [fd ?? 'ignore', 'pipe', 'pipe'] })
  } finally {
    if (fd !== null) fs.closeSync(fd)
  }
  let json = null
  try { json = JSON.parse(r.stdout) } catch { /* left null: the case's own assertion names it */ }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json }
}
const rank = (files, more = [], opts = {}) =>
  py(['rank', '--scan', SCAN_FILE, '--today', TODAY, ...files.flatMap((f) => ['--grades', f]), ...more], opts)
const ok = (run) => { assert.equal(run.status, 0, run.stderr); assert.ok(run.json, `no JSON on stdout: ${run.stdout.slice(0, 300)}`); return run.json }
const main = once(() => rank(MAIN_FILES))
const row = (j, slug) => { const r = j.tasks.find((t) => t.slug === slug); assert.ok(r, `a task row for ${slug}`); return r }
const runOf = (j, id) => { const r = j.runs.find((x) => x.id === id); assert.ok(r, `a run ${id}: ${j.runs.map((x) => x.id).join(', ')}`); return r }
const refusal = (run, re) => {
  assert.equal(run.status, 2, run.stderr)
  assert.equal(run.stdout, '')
  const lines = run.stderr.split('\n').filter(Boolean)
  assert.equal(lines.length, 1, run.stderr)
  assert.match(lines[0], /^estate-rank: /)
  if (re) assert.match(lines[0], re)
}
const ROOT = (name) => path.join(HOME, 'repos', name)

// mtime and size of every file under a dir, and its bytes, for the read-only and refusal cases.
function snap(dir) {
  const out = {}
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      const st = fs.lstatSync(p)
      out[p] = `${e.isDirectory() ? 'd' : 'f'}:${st.mtimeMs}:${st.size}`
      if (e.isDirectory()) walk(p)
    }
  }
  walk(dir)
  return out
}
function bytes(dir) {
  const out = {}
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else out[path.relative(dir, p)] = fs.readFileSync(p, 'utf8')
    }
  }
  walk(dir)
  return out
}
const BEFORE = snap(V)
const copyVault = (name) => {
  const d = path.join(S, name)
  fs.rmSync(d, { recursive: true, force: true })
  mkdir(path.dirname(d))
  fs.cpSync(V, d, { recursive: true })
  return d
}
const gradeable = (j) => j.tasks.filter((t) => t.statusClass === 'active' && !t.inFlight && t.projects.length &&
  [null, 'rewrite'].includes(t.taken_out_next)).map((t) => t.slug)

// Case 2's field check, run over every graded row of a run.
function fieldsHold(j) {
  for (const t of j.tasks) {
    assert.ok(['Ready', 'One call', 'Grill', 'Orient', 'Drop'].includes(t.grade), `${t.slug} grade ${t.grade}`)
    assert.ok(['parallel', 'serial', 'session'].includes(t.shape), `${t.slug} shape ${t.shape}`)
    if (t.grade === 'One call' || t.grade === 'Grill') assert.ok(t.decisions.length >= 1, `${t.slug}: a ${t.grade} with no decision`)
    for (const d of t.decisions) {
      assert.ok(typeof d.recommendation === 'string' && d.recommendation.trim(), `${t.slug}: a decision with no recommendation`)
      assert.ok(d.options.length >= 2 && d.options.length <= 4, `${t.slug}: ${d.options.length} options`)
      assert.equal(d.options[0], d.recommendation, `${t.slug}: the recommendation comes first`)
      assert.ok(['high', 'medium', 'low'].includes(d.confidence), `${t.slug}: confidence ${d.confidence}`)
    }
  }
}

// ---- 1. Integration --------------------------------------------------------------------------------------------
test('1. integration: schema 1, every gradeable task once across tasks, ungraded and invalid; skipped names each reason', () => {
  const s = scanned()
  const j = ok(main())
  assert.equal(j.schema, 1)
  assert.equal(j.today, TODAY)
  assert.deepEqual(j.scan, { today: TODAY, vault: s.vault, deadlineHit: s.deadlineHit, vaultErrors: 0 })
  const seen = [...j.tasks.map((t) => t.slug), ...j.ungraded.map((t) => t.slug), ...j.invalid.map((t) => t.slug)]
  assert.deepEqual([...seen].sort(), gradeable(s).sort(), 'every gradeable task exactly once')
  assert.equal(new Set(seen).size, seen.length)
  assert.deepEqual(j.skipped, [{ slug: 'act-hold', why: 'hold' }, { slug: 'act-inprog', why: 'in flight' },
    { slug: 'act-review', why: 'in flight' }, { slug: 'act-thrice', why: 'needs you' }, { slug: 'loose', why: 'unhomed' }])
  assert.deepEqual(j.ungraded.map((t) => t.slug), ['dep-ungraded', ...LAB])
  assert.deepEqual(j.ungraded[0], { slug: 'dep-ungraded', home: 'Dep', why: 'no grade' })
  assert.deepEqual(j.invalid.map((t) => [t.slug, t.home, t.errors]), [['dep-invalid', 'Dep', ['One call needs at least one decision']]])
  // A task linked to [[Act]] and then [[Crown]] is graded once, under its first live project.
  const m = row(j, 'multi-a')
  assert.equal(m.home, 'Act')
  assert.deepEqual(m.projects, ['Act', 'Crown'])
  assert.equal(m.standing, 'active')
  assert.equal(m.title, 'Task multi-a')
  assert.equal(j.counts.graded, j.tasks.length)
  assert.equal(j.counts.ungraded, j.ungraded.length)
  assert.equal(j.counts.invalid, j.invalid.length)
  assert.equal(j.counts.ranked, j.tasks.filter((t) => t.rank !== null).length)
  // The scan from stdin reads the same.
  const piped = py(['rank', '--scan', '-', '--today', TODAY, ...MAIN_FILES.flatMap((f) => ['--grades', f])],
    { stdinFile: SCAN_FILE })
  assert.equal(piped.status, 0, piped.stderr)
  assert.equal(piped.stdout, main().stdout)
})

// ---- 2. Acceptance: fields -------------------------------------------------------------------------------------
test('2. acceptance: every graded task carries its grade and shape, and every One call or Grill a recommended answer', () => {
  const j = ok(main())
  assert.ok(j.tasks.length > 40, `${j.tasks.length} graded rows`)
  fieldsHold(j)
  const c = row(j, 'que-call')
  assert.deepEqual(c.decisions, [{ question: 'Pay for the API?', recommendation: 'yes, capped', options: ['yes, capped', 'no'],
    confidence: 'high', why: 'fixture: src/x.py:12' }])
})

// ---- 3. The raise ----------------------------------------------------------------------------------------------
const hi = () => D('Q?', 'a', ['a', 'b'], 'high')
const lo = () => D('Q?', 'a', ['a', 'b'], 'low')
const md = () => D('Q?', 'a', ['a', 'b'], 'medium')
const nc = () => { const d = D('Q?', 'a', ['a', 'b']); delete d.confidence; return d }
const RAISE = [
  ['lab-01', 'Ready', [], 'Ready', []],
  ['lab-02', 'Ready', [hi()], 'One call', [['Ready', 'One call', 'decisions']]],
  ['lab-03', 'One call', [lo()], 'Grill', [['One call', 'Grill', 'confidence']]],
  ['lab-04', 'One call', [nc()], 'Grill', [['One call', 'Grill', 'confidence']]],
  ['lab-05', 'One call', [md(), md()], 'Grill', [['One call', 'Grill', 'decisions']]],
  ['lab-06', 'Grill', [hi()], 'Grill', []],
  ['lab-07', 'Grill', [lo()], 'Orient', [['Grill', 'Orient', 'confidence']]],
  ['lab-08', 'Orient', [lo()], 'Orient', []],
  ['lab-09', 'Ready', [lo()], 'Grill', [['Ready', 'One call', 'decisions'], ['One call', 'Grill', 'confidence']]],
  ['lab-10', 'one-call', [hi()], 'One call', []],
  ['lab-11', 'ONE CALL', [hi()], 'One call', []],
  ['lab-12', 'one_call', [hi()], 'One call', []],
  ['lab-25', 'Ready', [hi()], 'Orient', [['Ready', 'Orient', 'rewrite']]],
]
test('3. the raise: decisions imply a grade, low (or missing) confidence raises one step, Orient never rises; a task taken out twice is Orient', () => {
  const file = gradesFile('raise', { project: 'Lab', tasks: RAISE.map(([slug, grade, decisions]) => G(slug, grade, 'serial', { decisions })) })
  const j = ok(rank([file]))
  fieldsHold(j)
  for (const [slug, agent, , grade, raised] of RAISE) {
    const t = row(j, slug)
    assert.equal(t.grade, grade, slug)
    assert.equal(t.agentGrade, agent.startsWith('one') || agent === 'ONE CALL' ? 'One call' : agent, `${slug} agentGrade`)
    assert.deepEqual(t.raised, raised.map(([from, to, why]) => ({ from, to, why })), slug)
  }
  assert.equal(row(j, 'lab-04').decisions[0].confidence, 'low')
  assert.ok(j.warnings.some((w) => w.includes('lab-04') && w.includes('confidence')), j.warnings.join('\n'))
})

// ---- 4. Validation ---------------------------------------------------------------------------------------------
test('4. validation: a bad entry is invalid with every error, never guessed; the soft fields warn and default', () => {
  const noRec = D('Q?', 'x', ['x', 'y']); delete noRec.recommendation
  const noOpts = D('Q?', 'x', ['x', 'y']); delete noOpts.options
  const lab = [
    G('lab-01', 'Maybe', 'serial'),
    G('lab-02', 'Ready', 'batch'),
    G('lab-03', 'One call', 'serial', { decisions: [noRec] }),
    G('lab-04', 'One call', 'serial', { decisions: [] }),
    G('lab-05', 'Grill', 'serial', { decisions: [] }),
    G('lab-06', 'One call', 'serial', { decisions: [noOpts] }),
    G('lab-07', 'One call', 'serial', { decisions: [D('Q?', 'left', 'left or right')] }),
    G('lab-08', 'One call', 'serial', { decisions: [D('Q?', 'left', ['left'])] }),
    G('lab-09', 'One call', 'serial', { decisions: [D('Q?', 'a', ['a', 'b', 'c', 'd', 'e'])] }),
    G('lab-10', 'One call', 'serial', { decisions: [D('Q?', 'left', ['left', 'Left'])] }),
    G('lab-11', 'One call', 'serial', { decisions: [D('Q?', 'left', ['left', ' '])] }),
    G('lab-12', 'One call', 'serial', { decisions: [D('Q?', 'up', ['left', 'right'])] }),
    G('lab-13', 'Ready', 'serial', { decisions: 'none' }),
    G('lab-14', 'Orient', 'session'),
    G('lab-15', 'Ready', 'serial'),
    G('lab-16', 'One call', 'serial', { decisions: [D('Q?', 'second', ['first', 'second'])] }),
    G('lab-17', 'One call', 'serial', { decisions: [D('Q?', ' keep it ', ['Keep It', 'drop it'])] }),
    G('lab-18', 'Ready', 'serial', { size: 'XL' }),
    G('lab-19', 'Ready', 'serial', { gates: ['spend', 'bribery'] }),
    G('lab-20', 'Ready', 'serial'),
    G('lab-22', 'Maybe', 'batch'),
    G('lab-23', 'Ready', 'serial', { deadline: { date: '2026-01-01', why: 'the launch was in January' } }),
    G('lab-24', 'Ready', 'serial', { deadline: { date: TODAY, why: 'the booking window closes tonight' } }),
    G('act-inprog', 'Ready', 'serial'),
    G('ghost', 'Ready', 'serial'),
  ]
  // The other file comes first and grades lab-20 too, but under another project: the home's entry wins.
  const elsewhere = gradesFile('elsewhere', { project: 'Elsewhere', tasks: [G('lab-20', 'Orient', 'serial')] })
  const j = ok(rank([elsewhere, gradesFile('validation', { project: 'Lab', tasks: lab })]))
  fieldsHold(j)
  const errs = Object.fromEntries(j.invalid.map((t) => [t.slug, t.errors]))
  const EXPECT = {
    'lab-01': /^grade "Maybe" is not one of Ready, One call, Grill, Orient, Drop$/,
    'lab-02': /^shape "batch" is not one of parallel, serial, session$/,
    'lab-03': /^decision 1: no recommendation$/,
    'lab-06': /^decision 1: no options$/,
    'lab-07': /^decision 1: options is not a list$/,
    'lab-08': /^decision 1: needs 2 to 4 options, has 1$/,
    'lab-09': /^decision 1: needs 2 to 4 options, has 5$/,
    'lab-10': /^decision 1: option "Left" is given twice$/,
    'lab-11': /^decision 1: option 2 is empty$/,
    'lab-12': /^decision 1: recommendation "up" is not one of its options$/,
    'lab-13': /^decisions is not a list$/,
  }
  assert.deepEqual(Object.keys(errs).sort(), [...Object.keys(EXPECT), 'lab-04', 'lab-05', 'lab-22'].sort())
  for (const [slug, re] of Object.entries(EXPECT)) assert.ok(errs[slug].some((e) => re.test(e)), `${slug}: ${JSON.stringify(errs[slug])}`)
  assert.deepEqual(errs['lab-04'], ['One call needs at least one decision'])
  assert.deepEqual(errs['lab-05'], ['Grill needs at least one decision'])
  assert.equal(errs['lab-22'].length, 2, 'every error is listed')
  assert.equal(row(j, 'lab-14').grade, 'Orient')
  assert.equal(row(j, 'lab-15').grade, 'Ready')
  const second = row(j, 'lab-16').decisions[0]
  assert.equal(second.recommendation, 'second')
  assert.deepEqual(second.options, ['second', 'first'])
  const cased = row(j, 'lab-17').decisions[0]
  assert.equal(cased.recommendation, 'Keep It')
  assert.deepEqual(cased.options, ['Keep It', 'drop it'])
  assert.equal(row(j, 'lab-18').size, 'M')
  assert.equal(row(j, 'lab-18').agentMinutes, 80)
  assert.deepEqual(row(j, 'lab-19').gates, ['spend'])
  assert.equal(row(j, 'lab-20').grade, 'Ready', "the home's entry wins over the first")
  const warned = (re) => assert.ok(j.warnings.some((w) => re.test(w)), `no warning ${re}: ${j.warnings.join('\n')}`)
  // A grader deadline before today has passed and cannot be met: dropped with a warning, never ranked as overdue
  // (the scan's overdue `due:` keeps its place: case 5's que-overdue). One on today counts.
  const past = row(j, 'lab-23')
  assert.deepEqual([past.deadline, past.dueSoon], [null, false])
  warned(/^lab-23: deadline 2026-01-01 is before today, already past; dropped$/)
  assert.ok(!j.warnings.some((w) => w.startsWith('lab-24')), j.warnings.join('\n'))
  assert.deepEqual(row(j, 'lab-24').deadline, { date: TODAY, source: 'grader', why: 'the booking window closes tonight' })
  assert.equal(row(j, 'lab-24').dueSoon, true)
  assert.ok(row(j, 'lab-24').rank < past.rank, 'the past deadline puts lab-23 nowhere near the top')
  warned(/lab-18.*size/)
  warned(/lab-19.*bribery/)
  warned(/lab-20/)
  warned(/act-inprog/)
  warned(/ghost/)
  assert.ok(!j.tasks.some((t) => t.slug === 'act-inprog'), 'in-flight work is never graded')
  assert.ok(j.ungraded.some((t) => t.slug === 'lab-21'))
})

// ---- 5. Acceptance: ranking --------------------------------------------------------------------------------------
test('5. acceptance: a due-soon task ranks above a higher-leverage undated one; parked comes last whatever its deadline', () => {
  const j = ok(main())
  const r = (slug) => row(j, slug).rank
  const call = row(j, 'que-call')
  assert.equal(call.dueSoon, true)
  assert.deepEqual(call.deadline, { date: '2026-10-25', source: 'due', why: null })
  assert.ok(row(j, 'act-ready-l').leverage > call.leverage)
  assert.ok(r('que-call') < r('act-ready-l'), 'due soon above the higher-leverage undated task')
  assert.ok(r('que-call') < r('crown-low') && r('que-call') < r('crown-par'), "due soon above the crowned project's undated work")
  assert.ok(r('que-overdue') < r('que-call'), 'an overdue task is due soon, and the earliest deadline goes first')
  assert.equal(row(j, 'act-later').dueSoon, false, 'a deadline beyond the fortnight is no deadline tier')
  assert.ok(r('act-later') > r('crown-low'))
  const ev = row(j, 'act-event')
  assert.deepEqual(ev.deadline, { date: '2026-10-22', source: 'grader', why: 'the festival opens' })
  assert.ok(r('act-today') < r('act-event') && r('act-event') < r('que-call'), "the grader's event deadline counts")
  assert.equal(row(j, 'act-today').dueSoon, true, 'due today is due soon')
  assert.equal(row(j, 'act-edge14').dueSoon, true, 'due on today + 14 is due soon')
  assert.equal(row(j, 'act-edge15').dueSoon, false, 'today + 15 is not')
  assert.equal(row(j, 'act-baddue').deadline, null, 'a raw due: that is not a date is ignored')
  const parked = row(j, 'pn-call')
  assert.equal(parked.dueSoon, true)
  for (const t of j.tasks) if (t.rank !== null && t.standing !== 'parked') assert.ok(t.rank < parked.rank, `${t.slug} above parked`)
  // The ranks are 1..n over the graded tasks other than Orient; Orient follows, unranked.
  const ranked = j.tasks.filter((t) => t.rank !== null)
  assert.deepEqual(ranked.map((t) => t.rank), ranked.map((_, i) => i + 1))
  assert.deepEqual(j.tasks.filter((t) => t.rank === null).map((t) => t.slug), ['act-orient', 'por-orient', 'que-orient'])
})

// ---- 6. Leverage ---------------------------------------------------------------------------------------------------
test('6. leverage: agent minutes over attention minutes (deciding plus reviewing), exactly', () => {
  const j = ok(main())
  const t = (slug) => row(j, slug)
  assert.equal(t('two-repo').leverage, 40)
  assert.deepEqual(t('two-repo').review, { pr: 1, signOff: 0, eyeCheck: 0, minutes: 2 })
  assert.equal(t('que-serial').leverage, 30)
  assert.equal(t('que-serial').attentionMinutes, 0)
  assert.equal(t('que-call').leverage, 7.5)
  assert.equal(t('que-call').decisionMinutes, 1)
  assert.deepEqual(t('que-call').review, { pr: 1, signOff: 1, eyeCheck: 0, minutes: 3 },
    "a spend-only gate still costs a sign-off: the ranker cannot see the standing approval's limit (ADR 0034's 2026-10-27 amendment, residual (x))")
  assert.equal(t('que-call').attentionMinutes, 4)
  assert.equal(t('crown-low').leverage, 1)
  assert.equal(t('crown-low').attentionMinutes, 80, 'a session task holds Lachy for its whole length')
  assert.deepEqual(t('shared-eye').review, { pr: 0, signOff: 0, eyeCheck: 1, minutes: 3 })
  assert.equal(t('shared-eye').leverage, 10)
  assert.equal(t('act-grill').decisionMinutes, 4)
  assert.equal(t('que-grill').decisionMinutes, 6)
  assert.equal(t('act-orient').decisionMinutes, 0)
})

// ---- 7. Undated order -----------------------------------------------------------------------------------------------
test('7. undated work: crowned first (standing crowned only), then leverage, then standing, name and slug', () => {
  const j = ok(main())
  const r = (slug) => row(j, slug).rank
  assert.ok(r('crown-low') < r('act-ready-l'), 'a crowned low-leverage task above an active high-leverage one')
  const qc = row(j, 'qc-top')
  assert.equal(qc.standing, 'queued', 'a `crowned:` date on a queued project is not crowned')
  for (const slug of ['crown-low', 'crown-par']) assert.ok(r(slug) < qc.rank, `${slug} above qc-top`)
  const band = j.tasks.filter((t) => t.rank !== null && !t.dueSoon && t.standing !== 'crowned' && t.standing !== 'parked')
  assert.equal(band[0].slug, 'qc-top', 'the highest leverage leads the middle band')
  for (let i = 1; i < band.length; i++) assert.ok(band[i - 1].leverage >= band[i].leverage, `${band[i - 1].slug} before ${band[i].slug}`)
  // Leverage 30 four ways: active before queued, then name, then slug.
  assert.ok(r('act-tie-a') < r('act-tie-b') && r('act-tie-b') < r('shared-tie') && r('shared-tie') < r('que-serial'))
})

// ---- 8. Runs ---------------------------------------------------------------------------------------------------------
test('8. runs: grouped by home, shape and root, with their Review load, blockers and the roots they share', () => {
  const j = ok(main())
  const act = ROOT('act')
  const two = runOf(j, `Two/parallel/${ROOT('two-a')}`)
  assert.deepEqual([two.root, two.why, two.ready], [ROOT('two-a'), null, ['two-repo']])
  const unknown = runOf(j, 'Two/parallel/-')
  assert.deepEqual([unknown.root, unknown.why, unknown.ready], [null, 'repo unknown', ['two-norepo', 'two-badrepo']])
  const que = runOf(j, 'Que/parallel/-')
  assert.deepEqual([que.root, que.why, que.waiting], [null, 'no repo declared', ['que-call']])
  const a = runOf(j, `Act/parallel/${act}`)
  assert.deepEqual(a.sameRoot, [`Shared/parallel/${act}`])
  assert.deepEqual(runOf(j, `Shared/parallel/${act}`).sameRoot, [`Act/parallel/${act}`])
  assert.deepEqual([a.ready, a.waiting, a.blocked], [['act-ready-l'], ['act-call'], []])
  // L's 180 agent minutes (p50-5) plus M's 80 (p61-4).
  assert.deepEqual([a.agentMinutes, a.decisionMinutes, a.review, a.leverage],
    [260, 1, { pr: 2, signOff: 0, eyeCheck: 0, minutes: 4 }, 52])
  // Review load sums only the members that can start or wait on a decision; blocked ones are listed, not summed.
  for (const run of j.runs) {
    const live = [...run.ready, ...run.waiting].map((s) => row(j, s))
    assert.equal(run.agentMinutes, live.reduce((n, t) => n + t.agentMinutes, 0), run.id)
    assert.equal(run.decisionMinutes, live.reduce((n, t) => n + t.decisionMinutes, 0), run.id)
    assert.equal(run.review.minutes, live.reduce((n, t) => n + t.review.minutes, 0), run.id)
    for (const s of run.blocked) assert.ok(row(j, s).blockedBy.length > 0, `${s} is held`)
    for (const s of [...run.ready, ...run.waiting]) assert.deepEqual(row(j, s).blockedBy, [], `${s} is not held`)
    if (run.shape === 'serial') assert.equal(run.root, null, `${run.id}: a serial run has no root`)
  }
  const dep = runOf(j, `Dep/parallel/${ROOT('dep')}`)
  assert.ok(dep.blocked.length > 5)
  assert.notEqual(dep.agentMinutes, [...dep.ready, ...dep.waiting, ...dep.blocked].length * 30)
  for (const t of j.tasks) {
    if (t.shape === 'session' || t.grade === 'Orient') {
      assert.equal(t.run, null, `${t.slug} is in no run`)
      assert.ok(!j.runs.some((x) => [...x.ready, ...x.waiting, ...x.blocked].includes(t.slug)), `${t.slug} in a run`)
    }
  }
  assert.equal(runOf(j, 'ParkOffer/serial/-').parked, true)
  assert.equal(a.parked, false)
  const hold = runOf(j, 'Hold/serial/-')
  assert.deepEqual([hold.ready, hold.waiting, hold.blocked, hold.rank], [[], [], ['hold-only'], null])
  const ranks = j.runs.map((x) => x.rank)
  const firstNull = ranks.indexOf(null)
  assert.ok(firstNull > 0 && ranks.slice(firstNull).every((x) => x === null), `null ranks last: ${JSON.stringify(ranks)}`)
  const live = ranks.slice(0, firstNull)
  assert.deepEqual(live, [...live].sort((x, y) => x - y), 'runs by the rank of their best startable member')
  for (const run of j.runs.filter((x) => x.rank !== null)) {
    assert.equal(run.rank, Math.min(...[...run.ready, ...run.waiting].map((s) => row(j, s).rank)), run.id)
  }
  assert.equal(row(j, 'two-repo').run, two.id)
  assert.equal(row(j, 'two-repo').root, ROOT('two-a'))
  // A blocker and an unchecked entry on the scan's repo row are copied verbatim (unchecked never means clear).
  const s = JSON.parse(fs.readFileSync(SCAN_FILE, 'utf8'))
  const repo = s.repos.find((x) => x.path === act)
  assert.ok(repo, `a scan repo row for ${act}`)
  repo.blockers = [{ check: 'landing-register', why: 'listed fixture/act: a fixture listing' }]
  repo.unchecked = [{ check: 'default-branch', why: 'deadline' }]
  const blockedScan = path.join(S, 'scan-blocked.json')
  write(blockedScan, JSON.stringify(s))
  const b = ok(py(['rank', '--scan', blockedScan, '--today', TODAY, ...MAIN_FILES.flatMap((f) => ['--grades', f])]))
  for (const id of [`Act/parallel/${act}`, `Shared/parallel/${act}`]) {
    assert.deepEqual(runOf(b, id).blockers, repo.blockers, id)
    assert.deepEqual(runOf(b, id).unchecked, repo.unchecked, id)
  }
})

// ---- 8b. ADR 0064: two projects' runs on one repo read their home project's own clone ---------------------------------
test('8b. runs: a run reads rolloutRoot, blockers and unchecked from its home project\'s row; sameRoot keys on rolloutRoot', () => {
  const act = ROOT('act')
  const s = JSON.parse(fs.readFileSync(SCAN_FILE, 'utf8'))
  const repo = s.repos.find((x) => x.path === act)
  assert.ok(repo, `a scan repo row for ${act}`)
  const own = (project, rolloutRoot, blockers = [], unchecked = []) => ({ project, clone: null, rolloutRoot, selfRollout: null, root: rolloutRoot, blockers, unchecked })
  repo.blockers = [{ check: 'landing-register', why: 'the row, never read when the project has its own entry' }]
  repo.projects = [own('Act', `${act}-rollout`, [{ check: 'unfinished-rollout', why: 'refuse act-rollout' }]),
    own('Shared', `${act}-shared-rollout`, [], [{ check: 'default-branch', why: 'deadline' }])]
  const file = path.join(S, 'scan-projects.json')
  write(file, JSON.stringify(s))
  const j = ok(py(['rank', '--scan', file, '--today', TODAY, ...MAIN_FILES.flatMap((f) => ['--grades', f])]))
  const a = runOf(j, `Act/parallel/${act}`)
  const b = runOf(j, `Shared/parallel/${act}`)
  assert.deepEqual([a.rolloutRoot, a.blockers, a.unchecked], [`${act}-rollout`, repo.projects[0].blockers, []])
  assert.deepEqual([b.rolloutRoot, b.blockers, b.unchecked], [`${act}-shared-rollout`, [], repo.projects[1].unchecked])
  assert.deepEqual([a.sameRoot, b.sameRoot], [[], []], 'their own clones are two roots')
  repo.projects[1].rolloutRoot = `${act}-rollout`
  write(file, JSON.stringify(s))
  const k = ok(py(['rank', '--scan', file, '--today', TODAY, ...MAIN_FILES.flatMap((f) => ['--grades', f])]))
  assert.deepEqual(runOf(k, `Act/parallel/${act}`).sameRoot, [`Shared/parallel/${act}`], 'control: one clone is one root')
})

// ---- 9. decisions[] ---------------------------------------------------------------------------------------------------
test('9. decisions: One calls first, then Grills, each in rank order, with minutes to cut at a budget', () => {
  const j = ok(main())
  assert.deepEqual(j.decisions.map((d) => [d.slug, d.round]), [['que-call', 'one-call'], ['act-call', 'one-call'],
    ['dep-call', 'one-call'], ['dep-call-held', 'one-call'], ['act-grill', 'grill'], ['que-grill', 'grill']])
  let cum = 0
  for (const d of j.decisions) {
    const t = row(j, d.slug)
    assert.ok(d.round === 'one-call' ? d.grade === 'One call' : d.grade === 'Grill')
    assert.equal(d.minutes, t.decisions.length * (d.grade === 'One call' ? 1 : 2), d.slug)
    cum += d.minutes
    assert.equal(d.cumulativeMinutes, cum, d.slug)
    assert.deepEqual(d.decisions, t.decisions)
    assert.equal(d.home, t.home)
  }
  const held = j.decisions.find((d) => d.slug === 'dep-call-held')
  assert.deepEqual(held.blockedBy, [{ slug: 'dep-ungraded', why: 'ungraded' }])
  for (const parked of ['po-b', 'pn-call']) assert.ok(!j.decisions.some((d) => d.slug === parked), `${parked} waits on its Unpark offer`)
  assert.equal(j.counts.decisionMinutes, cum)
})

// ---- 10. orient[] -------------------------------------------------------------------------------------------------------
test('10. orient: the Orient tasks, grouped by project; a parked project gets no orient session', () => {
  const j = ok(main())
  assert.deepEqual(j.orient, [{ project: 'Act', note: 'Work/Projects/Act.md', tasks: ['act-orient'] },
    { project: 'Que', note: 'Work/Projects/Que.md', tasks: ['que-orient'] }])
  // A parked project's Orient task stays in tasks[], unranked, and waits on its Unpark offer as its decisions do;
  // with no Ready work there is no offer either, so the pass leaves the shelved project alone.
  const po = row(j, 'por-orient')
  assert.deepEqual([po.grade, po.standing, po.rank, po.run], ['Orient', 'parked', null, null])
  assert.ok(!j.orient.some((o) => o.project === 'ParkOrient' || o.tasks.includes('por-orient')), JSON.stringify(j.orient))
  assert.ok(!j.unpark.some((u) => u.project === 'ParkOrient'))
  assert.equal(j.counts.orient, 3, 'counts.orient counts every Orient task, parked included')
})

// ---- 11. Acceptance: Unpark -----------------------------------------------------------------------------------------------
test('11. acceptance: each parked project with ready work yields an Unpark offer, unless snoozed and not grown', () => {
  const j = ok(main())
  const u = Object.fromEntries(j.unpark.map((x) => [x.project, x]))
  assert.deepEqual(j.unpark.map((x) => x.project), ['ParkBadDate', 'ParkChain', 'ParkDateOnly', 'ParkExpired', 'ParkGrown',
    'ParkOffer', 'ParkSnoozed'])
  assert.deepEqual(u.ParkOffer, { project: 'ParkOffer', note: 'Work/Projects/ParkOffer.md', ready: 1, readyTasks: ['po-a'],
    offer: true, why: u.ParkOffer.why, snooze: null, options: ['unpark', 'snooze', 'kill'],
    snoozeWrite: { snoozed_until: '2026-11-03', snoozed_ready: 1 } })
  const sn = u.ParkSnoozed
  assert.equal(sn.offer, false)
  assert.ok(!('options' in sn), 'no options when not offered')
  assert.deepEqual(sn.snooze, { until: '2026-10-25', ready: 2 })
  assert.ok(sn.why.includes('2026-10-25') && /1 ready now/.test(sn.why) && /2 at the snooze/.test(sn.why), sn.why)
  assert.equal(u.ParkGrown.offer, true, 'ready work grew')
  assert.equal(u.ParkGrown.ready, 2)
  assert.equal(u.ParkExpired.offer, true, 'the fortnight has passed')
  assert.equal(u.ParkDateOnly.offer, false)
  assert.deepEqual(u.ParkDateOnly.snooze, { until: '2026-10-30', ready: null })
  assert.equal(u.ParkBadDate.offer, true)
  assert.equal(u.ParkBadDate.snooze, null)
  assert.ok(j.warnings.some((w) => w.includes('ParkBadDate') && w.includes('snoozed_until')), j.warnings.join('\n'))
  assert.ok(!u.ParkNoReady, 'a One call is no ready work')
  assert.ok(!u.ParkDepOnly, 'its only Ready task is held by an Orient dependency')
  assert.ok(!u.ParkOrient, 'an Orient task is no ready work')
  assert.deepEqual([u.ParkChain.offer, u.ParkChain.ready, u.ParkChain.readyTasks], [true, 2, ['pc-a', 'pc-b']],
    'a dependency inside the same parked project does not hold')
  assert.equal(j.counts.unpark, 7)
  assert.equal(j.counts.offers, 5)
})

// ---- 12. Snooze round trip -------------------------------------------------------------------------------------------------
test('12. snooze: two keys written in place, then not offered until the ready work grows or the fortnight passes', () => {
  const VS = copyVault('v-snooze')
  const note = path.join(VS, 'Work', 'Projects', 'ParkOffer.md')
  const before = fs.readFileSync(note, 'utf8')
  const w = py(['snooze', 'ParkOffer', '--ready', '1', '--vault', VS, '--today', TODAY])
  assert.equal(w.status, 0, w.stderr)
  assert.equal(w.stdout, 'snoozed Work/Projects/ParkOffer.md until 2026-11-03 (ready 1)\n')
  assert.equal(w.stderr, '')
  assert.equal(fs.readFileSync(note, 'utf8'),
    before.replace('status: parked\n---', 'status: parked\nsnoozed_until: "2026-11-03"\nsnoozed_ready: 1\n---'))
  const offerOf = (run) => ok(run).unpark.find((x) => x.project === 'ParkOffer')
  const snoozed = offerOf(rank(MAIN_FILES, ['--vault', VS]))
  assert.equal(snoozed.offer, false)
  assert.deepEqual(snoozed.snooze, { until: '2026-11-03', ready: 1 })
  const grown = PARKED.map((p) => (p.project === 'ParkOffer' ? { ...p, tasks: [R('po-a'), R('po-b')] } : p))
  const files = [...MAIN_FILES.slice(0, -1), gradesFile('parked-grown', grown)]
  const more = offerOf(rank(files, ['--vault', VS]))
  assert.deepEqual([more.offer, more.ready], [true, 2], 'the ready work grew')
  assert.equal(offerOf(py(['rank', '--scan', SCAN_FILE, '--today', '2026-11-03', '--vault', VS,
    ...MAIN_FILES.flatMap((f) => ['--grades', f])])).offer, true, 'the fortnight has passed')
  const again = py(['snooze', 'ParkOffer', '--ready', '2', '--vault', VS, '--today', '2026-10-21'])
  assert.equal(again.status, 0, again.stderr)
  assert.equal(fs.readFileSync(note, 'utf8'),
    before.replace('status: parked\n---', 'status: parked\nsnoozed_until: "2026-11-04"\nsnoozed_ready: 2\n---'), 'both keys overwritten in place')
})

// ---- 13. Snooze refusals and parity ------------------------------------------------------------------------------------------
test('13. snooze refuses anything but a parked project, writing nothing; it agrees with the scan on what is parked', () => {
  const VR = copyVault('v-refuse')
  write(path.join(VR, 'Work', 'Projects', 'ParkDup.md'),
    fm('tags:\n  - project\nstatus: parked\nsnoozed_until: 2026-10-01\nsnoozed_until: 2026-10-02'))
  // A flow-mapping frontmatter: cutting the snooze line would cut the whole mapping, so --clear refuses it.
  write(path.join(VR, 'Work', 'Projects', 'ParkFlow.md'),
    fm('{tags: [project], status: parked, snoozed_until: "2026-10-30", snoozed_ready: 1}'))
  const held = bytes(VR)
  const cases = [
    [['Act'], /Work\/Projects\/Act\.md is not parked \(standing: active\); only a parked project is snoozed/],
    [['Nope'], /no note/],
    [['Area'], /area note/],
    [['DoneProj'], /done/],
    [['ParkDup'], /more than once/],
    [['ParkOffer', '-1'], /--ready/],
    [['ParkOffer', 'x'], /--ready/],
  ]
  for (const [[name, ready = '0'], re] of cases) {
    refusal(py(['snooze', name, '--ready', ready, '--vault', VR, '--today', TODAY]), re)
  }
  const clears = [
    [['DoneProj', '--clear'], /done.*only a live project's snooze is cleared/],
    [['Nope', '--clear'], /no note/],
    [['ParkFlow', '--clear'], /clearing the snooze would change other frontmatter; left alone/],
    [['ParkOffer', '--clear', '--ready', '1'], /not allowed with/],
    [['ParkOffer'], /required/],
  ]
  for (const [args, re] of clears) refusal(py(['snooze', ...args, '--vault', VR, '--today', TODAY]), re)
  assert.deepEqual(bytes(VR), held, 'nothing written')
  // Parity: for every project the scan lists, the writer accepts it exactly when the scan's standing is parked.
  const s = scanned()
  assert.ok(s.projects.some((p) => p.name === 'ParkCaps' && p.standing === 'parked' && p.status === 'Parked'))
  assert.ok(s.projects.some((p) => p.standing === 'other') && s.projects.some((p) => p.standing === 'none'))
  for (const [i, p] of s.projects.entries()) {
    const d = copyVault(path.join('parity', String(i)))
    const r = py(['snooze', p.name, '--ready', '0', '--vault', d, '--today', TODAY])
    assert.equal(r.status === 0, p.standing === 'parked', `${p.name} (${p.standing}): exit ${r.status} ${r.stderr}`)
  }
})

// ---- 14. Usage ------------------------------------------------------------------------------------------------------------
test('14. usage: a bad verb, flag, scan or grades file is exit 2 with one line; a missing vault exit 3; empty grades are fine', () => {
  const g = MAIN_FILES[0]
  const notJson = path.join(S, 'not-json.json')
  write(notJson, 'not json\n')
  const schema2 = path.join(S, 'scan-schema-2.json')
  write(schema2, JSON.stringify({ ...scanned(), schema: 2 }))
  const number = path.join(S, 'grades-number.json')
  write(number, '42\n')
  refusal(py(['frob']))
  refusal(py([]))
  refusal(py(['rank', '--scan', SCAN_FILE, '--grades', g, '--bogus']))
  refusal(py(['rank', '--scan', notJson, '--grades', g]), /not JSON/)
  refusal(py(['rank', '--scan', schema2, '--grades', g]), /schema/)
  refusal(py(['rank', '--scan', SCAN_FILE, '--grades', notJson]), /not JSON/)
  refusal(py(['rank', '--scan', SCAN_FILE, '--grades', number]), /not an object or array/)
  refusal(py(['rank', '--scan', SCAN_FILE, '--grades', g, '--today', '2026-13-45']), /--today/)
  for (const run of [py(['rank', '--scan', SCAN_FILE, '--grades', g, '--vault', path.join(S, 'no-vault')]),
    py(['snooze', 'ParkOffer', '--ready', '0', '--vault', path.join(S, 'no-vault')])]) {
    assert.equal(run.status, 3, run.stderr)
    assert.match(run.stderr, /^estate-rank: /)
  }
  const empty = path.join(S, 'grades-empty.json')
  write(empty, '[]\n')
  const j = ok(rank([empty]))
  assert.deepEqual([j.tasks, j.runs, j.decisions, j.orient, j.unpark, j.invalid], [[], [], [], [], [], []])
  assert.equal(j.ungraded.length, gradeable(scanned()).length)
})

// ---- 15. Determinism and read-only -------------------------------------------------------------------------------------------
test('15. determinism and read-only: reruns are byte-equal, the vault is untouched, no bytecode is written', () => {
  assert.equal(rank(MAIN_FILES).stdout, main().stdout)
  assert.ok(!('PYTHONDONTWRITEBYTECODE' in env), 'the runs leave bytecode to the script')
  assert.deepEqual(snap(V), BEFORE, 'rank writes nothing in the vault')
  assert.deepEqual(pycache(), PYCACHE_BEFORE, 'no bytecode written beside the scripts')
})

// ---- 16. Dependencies -------------------------------------------------------------------------------------------------------
test('16. dependencies: what holds a task, why, and which group of its run it sits in', () => {
  const j = ok(main())
  const dep = runOf(j, `Dep/parallel/${ROOT('dep')}`)
  const groupOf = (slug) => ['ready', 'waiting', 'blocked'].find((g) => dep[g].includes(slug))
  const H = (slug, why) => [{ slug, why }]
  const TABLE = [
    ['dep-same-b', [], 'ready'],  // a Ready dependency in the same run
    ['dep-same-a', [], 'ready'],
    ['dep-on-inflight', [], 'ready'],  // in flight: it lands without Lachy
    ['dep-on-call', H('dep-call', 'One call'), 'blocked'],
    ['dep-on-grill', H('act-grill', 'Grill'), 'blocked'],
    ['dep-on-orient', H('act-orient', 'Orient'), 'blocked'],
    ['dep-on-ungraded', H('dep-ungraded', 'ungraded'), 'blocked'],
    ['dep-on-invalid', H('dep-invalid', 'invalid'), 'blocked'],
    ['dep-on-hold', H('act-hold', 'hold'), 'blocked'],
    ['dep-on-unhomed', H('loose', 'unhomed'), 'blocked'],
    ['dep-on-landed', [], 'ready'],  // landed, or no task at all: satisfied
    ['dep-on-held', H('dep-on-call', 'held'), 'blocked'],  // transitive
    ['dep-cycle-a', H('dep-cycle-b', 'cycle'), 'blocked'],
    ['dep-cycle-b', H('dep-cycle-a', 'cycle'), 'blocked'],
    ['dep-self', H('dep-self', 'cycle'), 'blocked'],
    ['dep-on-parked', H('po-a', 'parked'), 'blocked'],  // Ready, but in another, parked project
    ['dep-alias', H('dep-call', 'One call'), 'blocked'],  // [[Work/Tasks/dep-call|the call]]
    ['dep-case', H('dep-call', 'One call'), 'blocked'],  // [[DEP-CALL]]
    ['dep-blocked-by', H('dep-call', 'One call'), 'blocked'],  // the blocked-by: key
    ['dep-call-held', H('dep-ungraded', 'ungraded'), 'blocked'],  // a held One call
    ['dep-call', [], 'waiting'],
  ]
  for (const [slug, blockedBy, group] of TABLE) {
    assert.deepEqual(row(j, slug).blockedBy, blockedBy, slug)
    assert.equal(groupOf(slug), group, slug)
  }
  assert.deepEqual(row(j, 'dep-on-landed').dependsOn, ['dep-landed', 'no-such-task'])
  assert.deepEqual(row(j, 'pdo-a').blockedBy, H('act-orient', 'Orient'))
  assert.deepEqual(row(j, 'pc-b').blockedBy, [])
  assert.deepEqual(row(j, 'act-orient').blockedBy, [], 'an Orient task carries no hold')
  // A hold never moves a rank: the held task keeps its leverage place.
  assert.ok(row(j, 'dep-on-call').rank < row(j, 'dep-call').rank, 'leverage 15 above 10, held or not')
  const whys = new Set(j.tasks.flatMap((t) => t.blockedBy.map((b) => b.why)))
  assert.deepEqual([...whys].sort(), ['Grill', 'One call', 'Orient', 'cycle', 'held', 'hold', 'invalid', 'parked', 'ungraded', 'unhomed'])
  assert.equal(j.counts.held, j.tasks.filter((t) => t.blockedBy.length).length)
})

// ---- 17. Snooze --clear -----------------------------------------------------------------------------------------------
test('17. snooze --clear: clearing the record means a project parked again is offered again', () => {
  const VC = copyVault('v-clear')
  const note = path.join(VC, 'Work', 'Projects', 'ParkOffer.md')
  const before = fs.readFileSync(note, 'utf8')
  const offerOf = (vault) => ok(rank(MAIN_FILES, ['--vault', vault])).unpark.find((x) => x.project === 'ParkOffer')
  const parkedAgain = () => fs.writeFileSync(note, fs.readFileSync(note, 'utf8').replace('status: queued', 'status: parked'))
  const unparked = () => fs.writeFileSync(note, fs.readFileSync(note, 'utf8').replace('status: parked', 'status: queued'))
  assert.equal(py(['snooze', 'ParkOffer', '--ready', '1', '--vault', VC, '--today', TODAY]).status, 0)
  assert.equal(offerOf(VC).offer, false, 'snoozed')
  // The gap the clear closes: unparked without it, then parked again inside the fortnight, the old snooze comes back
  // and hides the offer.
  unparked()
  parkedAgain()
  assert.equal(offerOf(VC).offer, false, 'a stale snooze outlives the parking it was given for')
  // A hand unpark with --clear (unpark itself makes the same removal in its own save, R1). Parked again, it is offered.
  const c = py(['snooze', 'ParkOffer', '--clear', '--vault', VC])
  assert.equal(c.status, 0, c.stderr)
  assert.equal(c.stdout, 'cleared the snooze on Work/Projects/ParkOffer.md\n')
  assert.equal(c.stderr, '')
  assert.equal(fs.readFileSync(note, 'utf8'), before, 'both keys gone, every other byte kept')
  unparked()
  parkedAgain()
  assert.deepEqual([offerOf(VC).offer, offerOf(VC).snooze], [true, null], 'offered again: no stale snooze')
  // Nothing to clear: untouched, exit 0.
  const st = fs.statSync(note).mtimeMs
  const none = py(['snooze', 'ParkOffer', '--clear', '--vault', VC])
  assert.deepEqual([none.status, none.stdout, none.stderr], [0, 'no snooze on Work/Projects/ParkOffer.md\n', ''])
  assert.equal(fs.statSync(note).mtimeMs, st)
  // Any live project, parked or not: an unparked project's stale keys go too.
  const stale = path.join(VC, 'Work', 'Projects', 'Stale.md')
  const s0 = fs.readFileSync(stale, 'utf8')
  assert.equal(py(['snooze', 'Stale', '--clear', '--vault', VC]).status, 0)
  assert.equal(fs.readFileSync(stale, 'utf8'), s0.replace('\nsnoozed_until: 2026-12-01\nsnoozed_ready: 9', ''))
  // A key given twice is removed both times; a date-only record (one key) is cleared too.
  const dup = path.join(VC, 'Work', 'Projects', 'ParkDup.md')
  write(dup, fm('tags:\n  - project\nstatus: parked\nsnoozed_until: 2026-10-01\nsnoozed_until: 2026-10-02\ncolour: blue'))
  assert.equal(py(['snooze', 'ParkDup', '--clear', '--vault', VC]).status, 0)
  assert.equal(fs.readFileSync(dup, 'utf8'), fm('tags:\n  - project\nstatus: parked\ncolour: blue'))
  const dateOnly = path.join(VC, 'Work', 'Projects', 'ParkDateOnly.md')
  assert.equal(py(['snooze', 'ParkDateOnly', '--clear', '--vault', VC]).status, 0)
  assert.ok(!fs.readFileSync(dateOnly, 'utf8').includes('snoozed_'))
  assert.deepEqual(snap(V), BEFORE, 'only the copy was written')
})

// ---- R1-R5. The Unpark offer's other writes: unpark and kill (p25-3), and a decision's fork -------------------------
const projectNote = (vault, name) => path.join(vault, 'Work', 'Projects', `${name}.md`)
const rescan = (vault) => {
  const r = spawnSync('python3', [SCAN, '--vault', vault, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

test('R1. unpark: one save sets status queued and clears the snooze; the project leaves the parked set', () => {
  const VU = copyVault('v-unpark')
  const note = projectNote(VU, 'ParkSnoozed')
  const before = fs.readFileSync(note, 'utf8')
  const ino = fs.statSync(note).ino
  const r = py(['unpark', 'ParkSnoozed', '--vault', VU])
  assert.deepEqual([r.status, r.stdout, r.stderr], [0, 'unparked Work/Projects/ParkSnoozed.md (status: queued)\n', ''])
  assert.equal(fs.readFileSync(note, 'utf8'),
    before.replace('status: parked\nsnoozed_until: 2026-10-25\nsnoozed_ready: 2', 'status: "queued"'))
  assert.equal(fs.statSync(note).ino, ino, 'written in place')
  const p = rescan(VU).projects.find((x) => x.name === 'ParkSnoozed')
  assert.deepEqual([p.standing, p.parked], ['queued', false])
  // A parked project with no snooze: only the status line changes.
  const plain = projectNote(VU, 'ParkOffer')
  const b2 = fs.readFileSync(plain, 'utf8')
  assert.equal(py(['unpark', 'ParkOffer', '--vault', VU]).status, 0)
  assert.equal(fs.readFileSync(plain, 'utf8'), b2.replace('status: parked', 'status: "queued"'))
  assert.deepEqual(snap(V), BEFORE, 'only the copy was written')
})

test('R2. kill: Mark done in one save (done, completed, no crowned stamp, no snooze); the project leaves the scan', () => {
  const VK = copyVault('v-kill')
  write(projectNote(VK, 'ParkCrowned'), fm('tags:\n  - project\nstatus: parked\ncrowned: 2026-09-01\nsnoozed_until: 2026-10-25\nsnoozed_ready: 1\ncolour: blue'))
  const note = projectNote(VK, 'ParkCrowned')
  const r = py(['kill', 'ParkCrowned', '--vault', VK, '--today', TODAY])
  assert.deepEqual([r.status, r.stdout, r.stderr], [0, `killed Work/Projects/ParkCrowned.md (done: true, completed ${TODAY})\n`, ''])
  assert.equal(fs.readFileSync(note, 'utf8'),
    fm(`tags:\n  - project\nstatus: parked\ncolour: blue\ndone: true\ncompleted: "${TODAY}"`))
  const offer = projectNote(VK, 'ParkOffer')
  const before = fs.readFileSync(offer, 'utf8')
  assert.equal(py(['kill', 'ParkOffer', '--vault', VK, '--today', TODAY]).status, 0)
  assert.equal(fs.readFileSync(offer, 'utf8'), before.replace('status: parked\n---', `status: parked\ndone: true\ncompleted: "${TODAY}"\n---`))
  const names = rescan(VK).projects.map((x) => x.name)
  for (const n of ['ParkOffer', 'ParkCrowned']) assert.ok(!names.includes(n), `${n} is done: out of the scan`)
  // An umbrella whose only sub-project is done, or archived, is killed like any other.
  write(path.join(VK, 'Work', 'Projects', 'Umb2', 'Umb2.md'), fm('tags:\n  - project\nstatus: parked'))
  write(path.join(VK, 'Work', 'Projects', 'Umb2', 'Old.md'), fm('tags:\n  - project\nstatus: active\ndone: true'))
  write(path.join(VK, 'Work', 'Projects', 'Umb2', 'Archive', 'Gone.md'), fm('tags:\n  - project\nstatus: active'))
  assert.equal(py(['kill', 'Umb2', '--vault', VK, '--today', TODAY]).status, 0)
  assert.deepEqual(snap(V), BEFORE, 'only the copy was written')
})

test('R3. unpark and kill refuse anything but a parked live project, an umbrella with a live sub-project, and a key held twice', () => {
  const VR = copyVault('v-unpark-refuse')
  write(path.join(VR, 'Work', 'Projects', 'Umb', 'Umb.md'), fm('tags:\n  - project\nstatus: parked'))
  write(path.join(VR, 'Work', 'Projects', 'Umb', 'Sub.md'), fm('tags:\n  - project\nstatus: active'))
  write(projectNote(VR, 'ParkTwice'), fm('tags:\n  - project\nstatus: parked\nstatus: parked\ndone: false\ndone: false'))
  const held = bytes(VR)
  for (const verb of ['unpark', 'kill']) {
    const cases = [
      ['Act', /Work\/Projects\/Act\.md is not parked \(standing: active\)/],
      ['DoneProj', /done/],
      ['Area', /area note/],
      ['Nope', /no note/],
      ['ParkTwice', /more than once/],
    ]
    for (const [name, re] of cases) refusal(py([verb, name, '--vault', VR, ...(verb === 'kill' ? ['--today', TODAY] : [])]), re)
  }
  refusal(py(['kill', 'Umb', '--vault', VR, '--today', TODAY]), /umbrella with 1 live sub-project \(Work\/Projects\/Umb\/Sub\.md\)/)
  refusal(py(['unpark', 'ParkOffer', '--today', TODAY, '--vault', VR]), /unrecognized arguments: --today/)
  refusal(py(['kill', 'ParkOffer', '--ready', '1', '--vault', VR]))
  assert.deepEqual(bytes(VR), held, 'nothing written')
})

test('R4. unpark and kill agree with the scan on what is parked', () => {
  const s = scanned()
  for (const [i, p] of s.projects.entries()) {
    for (const verb of ['unpark', 'kill']) {
      const d = copyVault(path.join(`parity-${verb}`, String(i)))
      const r = py([verb, p.name, '--vault', d, ...(verb === 'kill' ? ['--today', TODAY] : [])])
      assert.equal(r.status === 0, p.standing === 'parked', `${verb} ${p.name} (${p.standing}): exit ${r.status} ${r.stderr}`)
    }
  }
})

test('R5. a decision fork passes through the ranker when given, and nothing changes when it is not', () => {
  assert.ok(!main().stdout.includes('"fork"'), 'no fork key without one in the grades')
  const forked = (fork) => gradesFile(`fork-${fork === '' ? 'empty' : 'set'}`, { project: 'Lab', tasks: [G('lab-01', 'One call', 'serial',
    { decisions: [{ ...D('Keep v3 or v4?', 'v4', ['v4', 'v3']), fork }] })] })
  const t = row(ok(rank([forked('Keep v3 or v4')])), 'lab-01')
  assert.deepEqual(t.decisions[0], { question: 'Keep v3 or v4?', recommendation: 'v4', options: ['v4', 'v3'], confidence: 'high',
    why: 'fixture: src/x.py:12', fork: 'Keep v3 or v4' })
  assert.ok(!('fork' in row(ok(rank([forked('')])), 'lab-01').decisions[0]), 'an empty fork is left out')
})

// ---- R6. A carried task still queued is gradeable at schedule's Pre-flight (ADR 0047) -----------------------------
// Its own vault VP: project Pf and a live, never-started prior rollout `prior`. q is open and linked to it (carried,
// still queued), s is in_progress and linked to it (carried, started), r-on-q is Ready work that depends on q.
// Without --superseding q is in flight, skipped, and its grade warned and ignored, so nothing waits on it; with
// `--superseding prior` (schedule § 1.5) q is graded, and r-on-q is held by q's grade; s stays in flight either way.
test('R6. rank --superseding: a carried queued task is graded and holds its dependants; a started one stays in flight', () => {
  const VP = path.join(S, 'pf')
  const TP = (slug, status, rest = '') => write(path.join(VP, 'Work', 'Tasks', `${slug}.md`),
    fm(`tags:\n  - task\nstatus: ${status}\nprojects:\n  - "[[Pf]]"${rest}`, `\n# Task ${slug}\n`))
  write(path.join(VP, 'Work', 'Projects', 'Pf.md'), fm('tags:\n  - project\nstatus: active'))
  write(path.join(VP, 'Work', 'Tasks', 'prior.md'), fm('tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[Pf]]"'))
  TP('q', 'open', '\nrollout: "[[prior]]"')
  TP('s', 'in_progress', '\nrollout: "[[prior]]"')
  TP('r-on-q', 'open', links('depends-on', ['q']))
  const sc = spawnSync('python3', [SCAN, '--vault', VP, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(sc.status, 0, sc.stderr)
  const scanFile = path.join(S, 'scan-pf.json')
  write(scanFile, sc.stdout)
  assert.deepEqual(JSON.parse(sc.stdout).tasks.filter((t) => t.slug !== 'r-on-q').map((t) => [t.slug, t.inFlight]), [['q', true], ['s', true]],
    'the scan leaves both carried tasks in flight: the exception is the ranker\'s, at the Pre-flight only')
  const grades = gradesFile('pf', { project: 'Pf', tasks: [G('q', 'One call', 'parallel', { decisions: one() }), G('s', 'Ready', 'parallel'),
    G('r-on-q', 'Ready', 'parallel')] })
  const pf = (more = []) => ok(py(['rank', '--scan', scanFile, '--today', TODAY, '--grades', grades, ...more]))
  const plain = pf()
  assert.deepEqual(plain.skipped, [{ slug: 'q', why: 'in flight' }, { slug: 's', why: 'in flight' }])
  assert.ok(plain.warnings.some((w) => /^grade for q .*the task is in flight, never graded; ignored$/.test(w)), plain.warnings.join('\n'))
  assert.deepEqual(row(plain, 'r-on-q').blockedBy, [], 'an in-flight dependency holds nothing')
  assert.ok(!plain.tasks.some((t) => t.slug === 'q'))
  for (const sup of ['prior', '[[prior]]', path.join(VP, 'Work', 'Tasks', 'prior.md')]) {
    const j = pf(['--superseding', sup])
    assert.deepEqual(j.skipped, [{ slug: 's', why: 'in flight' }], sup)
    assert.equal(row(j, 'q').grade, 'One call', sup)
    assert.deepEqual(row(j, 'r-on-q').blockedBy, [{ slug: 'q', why: 'One call' }], `${sup}: held by q's grade`)
    assert.ok(j.warnings.some((w) => /^grade for s .*the task is in flight, never graded; ignored$/.test(w)), j.warnings.join('\n'))
    assert.equal(j.counts.gradeable, 2)
  }
  // Another rollout's name leaves q in flight.
  assert.deepEqual(pf(['--superseding', 'other-rollout']).skipped, plain.skipped)
})

// ---- R7. The Owner (ADR 0054): only his decisions are asked, counted and charged; the rest are ruled now ----------
// readiness-grade.md § Each decision: `owner` yours, priorities or technical (missing, unknown or `gate` read as his),
// `goal` and `stakes` required with an explicit `owner: yours`; a fork, a low-confidence priorities call and a ruled
// call naming a gated input the task is gated by read as his; a technical guess is the executing session's.
test('R7. owner and Framing: his decisions asked and counted, the rest ruled into decidedForYou, the backstop and the switches', () => {
  const O = (q, rec, opts, owner, extra = {}) => ({ ...D(q, rec, opts, extra.confidence ?? 'high'), owner, ...extra })
  const FR = { goal: 'Ties to the goal.', stakes: ['gains a; costs b', 'gains c; costs d'] }
  const his = (q = 'Who?') => O(q, 'a', ['a', 'b'], 'yours', FR)
  const lab = [
    G('lab-01', 'One call', 'serial', { decisions: [O('Schema?', 'flat', ['flat', 'nested'], 'technical'), his()] }),
    G('lab-02', 'Grill', 'serial', { decisions: [O('A?', 'a', ['a', 'b'], 'technical'), O('B?', 'a', ['a', 'b'], 'technical', { confidence: 'medium' })] }),
    G('lab-03', 'Grill', 'serial', { decisions: [] }),
    G('lab-04', 'Ready', 'serial', { decisions: [O('Log format?', 'jsonl', ['jsonl', 'text'], 'technical')] }),
    G('lab-05', 'Ready', 'serial', { decisions: [O('Retry?', 'twice', ['twice', 'never'], 'technical', { confidence: 'low' })] }),
    G('lab-06', 'Ready', 'serial', { decisions: [O('Cost or polish?', 'polish', ['polish', 'cost'], 'priorities', { confidence: 'low' })] }),
    G('lab-07', 'One call', 'serial', { decisions: [O('Q?', 'a', ['a', 'b'], 'whatever')] }),
    G('lab-08', 'One call', 'serial', { decisions: [O('Next move?', 'a', ['a', 'b'], 'gate')] }),
    G('lab-09', 'One call', 'serial', { decisions: [O('Keep v3?', 'v4', ['v4', 'v3'], 'technical', { fork: 'Keep v3 or v4' })] }),
    G('lab-10', 'One call', 'serial', { decisions: [O('Index?', 'btree', ['btree', 'hash'], ' Technical '), his()] }),
    G('lab-11', 'Grill', 'serial', { decisions: [his(), O('A?', 'a', ['a', 'b'], 'technical'), O('B?', 'a', ['a', 'b'], 'technical', { confidence: 'medium' })] }),
    G('lab-12', 'One call', 'serial', { decisions: [O('Who?', 'a', ['a', 'b'], 'yours')] }),
    G('lab-13', 'One call', 'serial', { decisions: [O('Who?', 'a', ['a', 'b'], 'yours', { goal: 'g', stakes: ['only one'] })] }),
    G('lab-14', 'One call', 'serial', { decisions: [D('Who?', 'a', ['a', 'b'])] }),
    G('lab-15', 'One call', 'serial', { decisions: [O('Order?', 'second', ['first', 'second'], 'yours', { goal: 'g', stakes: ['s-first', 's-second'] })] }),
    G('lab-16', 'Ready', 'serial', { gates: ['credential'], decisions: [O('Which API key?', 'the deploy one', ['the deploy one', 'a new one'], 'technical')] }),
    G('lab-17', 'Ready', 'serial', { decisions: [O('Which API key?', 'the deploy one', ['the deploy one', 'a new one'], 'technical')] }),
    G('lab-18', 'Ready', 'serial', { gates: ['spend'], decisions: [O('Pay for the API?', 'yes, capped', ['yes, capped', 'no'], 'priorities')] }),
  ]
  const j = ok(rank([gradesFile('owner', { project: 'Lab', tasks: lab })]))
  fieldsHold(j)
  const t = (slug) => row(j, slug)
  const warned = (re) => assert.ok(j.warnings.some((w) => re.test(w)), `no warning ${re}: ${j.warnings.join('\n')}`)
  const errs = Object.fromEntries(j.invalid.map((x) => [x.slug, x.errors]))
  // A One call with a ruled and a decision of his: one asked, one ruled, still a One call, charged for one.
  assert.deepEqual([t('lab-01').grade, t('lab-01').decisions.map((d) => d.question), t('lab-01').decisionMinutes], ['One call', ['Who?'], 1])
  assert.deepEqual(t('lab-01').decidedForYou, [{ question: 'Schema?', recommendation: 'flat', options: ['flat', 'nested'], confidence: 'high',
    why: 'fixture: src/x.py:12', owner: 'technical' }])
  assert.ok(!('owner' in t('lab-01').decisions[0]), 'his decisions keep today\'s shape, no owner key')
  assert.deepEqual([t('lab-01').decisions[0].goal, t('lab-01').decisions[0].stakes], [FR.goal, FR.stakes])
  // A Grill whose every decision is ruled is invalid; an empty one keeps today's message.
  assert.deepEqual(errs['lab-02'], ['Grill needs at least one decision Lachy owns (owner yours)'])
  assert.deepEqual(errs['lab-03'], ['Grill needs at least one decision'])
  // Ready stays Ready with a ruled call; a technical guess is dropped, never raising; a priorities guess is his.
  assert.deepEqual([t('lab-04').grade, t('lab-04').raised, t('lab-04').decidedForYou.length], ['Ready', [], 1])
  assert.deepEqual([t('lab-05').grade, t('lab-05').decisions, t('lab-05').decidedForYou], ['Ready', [], []])
  warned(/^lab-05 decision 1: a technical decision at low confidence is left to the executing session \(grill-fit 2\(a\)\), never ruled; dropped$/)
  assert.deepEqual([t('lab-06').grade, t('lab-06').raised.map((r) => r.why)], ['Grill', ['decisions', 'confidence']])
  warned(/^lab-06 decision 1: a priorities decision at low confidence is his to make; read as yours/)
  // Unknown, gate and a fork read as his, each warned; odd spacing and case are normalised.
  for (const s of ['lab-07', 'lab-08', 'lab-09']) assert.deepEqual([t(s).decisions.length, t(s).decidedForYou], [1, []], s)
  warned(/^lab-07 decision 1: owner "whatever" is not yours, priorities or technical; read as yours/)
  warned(/^lab-08 decision 1: owner gate is never a task decision's owner/)
  warned(/^lab-09 decision 1: it answers an open fork, which stays Lachy's; owner technical read as yours/)
  assert.equal(t('lab-10').decidedForYou[0].owner, 'technical')
  // The less sure ruled call first.
  assert.deepEqual(t('lab-11').decidedForYou.map((d) => [d.question, d.confidence]), [['B?', 'medium'], ['A?', 'high']])
  // An explicit owner yours needs its Framing; a grade with no owner is warned and asked as built.
  const FRAMING = 'decision 1: a decision of his needs a `goal` and one `stakes` line per option (asking.md § 3)'
  assert.deepEqual(errs['lab-12'], [FRAMING])
  assert.deepEqual(errs['lab-13'], [FRAMING])
  assert.equal(t('lab-14').grade, 'One call')
  warned(/^lab-14 decision 1: no owner, read as yours; asked without its goal and stakes$/)
  // stakes follow their options when the recommendation moves first.
  assert.deepEqual([t('lab-15').decisions[0].options, t('lab-15').decisions[0].stakes], [['second', 'first'], ['s-second', 's-first']])
  // The backstop: a ruled call naming a credential on a credential-gated task is his; the same call ungated stays
  // ruled; a spend call stays priorities (Chorus ADR 0108 d4).
  assert.deepEqual([t('lab-16').grade, t('lab-16').decisions.map((d) => d.question), t('lab-16').decidedForYou], ['One call', ['Which API key?'], []])
  warned(/^lab-16 decision 1: names a credential input \("API key"\) on a task gated credential; read as yours \(ADR 0008\)$/)
  assert.deepEqual([t('lab-17').grade, t('lab-17').decidedForYou.map((d) => d.owner)], ['Ready', ['technical']])
  assert.deepEqual([t('lab-18').grade, t('lab-18').decidedForYou.map((d) => d.owner)], ['Ready', ['priorities']])
  assert.ok(!j.warnings.some((w) => /^lab-1[78] /.test(w)), j.warnings.join('\n'))
})

// ---- R8. A task the scan could not read: named, never graded, and it holds its dependants -------------------------------
test('R8. an unreadTasks row is skipped `unreadable` with its reason and note, holds a task that depends on it, and is never graded', () => {
  const s = JSON.parse(fs.readFileSync(SCAN_FILE, 'utf8'))
  s.tasks.find((t) => t.slug === 'dep-same-a').dependsOn = ['dep-unread']
  const why = 'frontmatter does not parse (line 7, next_action)'
  s.unreadTasks = [
    { slug: 'dep-unread', note: 'Work/Tasks/dep-unread.md', why },
    { slug: 'DEP-CALL', note: 'Work/Tasks/DEP-CALL.md', why: 'frontmatter does not parse' },  // a scan task's slug: ignored
    'not a row', { slug: 7, why: 'a number for a slug' }, { slug: 'no-why' },  // malformed: ignored, never a crash
  ]
  const file = path.join(S, 'scan-unread.json')
  write(file, JSON.stringify(s))
  const extra = gradesFile('unread', { project: 'Dep', tasks: [G('dep-unread', 'Ready', 'parallel')] })
  const j = ok(py(['rank', '--scan', file, '--today', TODAY, ...[...MAIN_FILES, extra].flatMap((f) => ['--grades', f])]))
  const m = ok(main())
  assert.deepEqual(j.skipped.filter((x) => x.slug === 'dep-unread'),
    [{ slug: 'dep-unread', why: 'unreadable', reason: why, note: 'Work/Tasks/dep-unread.md' }])
  assert.deepEqual(j.skipped.filter((x) => x.slug !== 'dep-unread'), m.skipped, 'the malformed and duplicate rows add nothing')
  assert.equal(j.counts.skipped, m.counts.skipped + 1)
  // Unknown is not done: a dependency nobody can read holds, as a skipped one does (readiness-grade.md § Dependencies).
  assert.deepEqual(row(j, 'dep-same-a').blockedBy, [{ slug: 'dep-unread', why: 'unreadable' }])
  assert.ok(!j.tasks.some((t) => t.slug === 'dep-unread'), 'never graded')
  assert.ok(j.warnings.some((w) => /^grade for dep-unread \(.*\): the task is unreadable, never graded; ignored$/.test(w)), j.warnings.join('\n'))
  // The duplicate leaves its scan task as it was.
  assert.deepEqual(row(j, 'dep-call'), row(m, 'dep-call'))
  // A malformed list is no list: ignored.
  s.unreadTasks = 5
  write(file, JSON.stringify(s))
  const k = ok(py(['rank', '--scan', file, '--today', TODAY, ...MAIN_FILES.flatMap((f) => ['--grades', f])]))
  assert.deepEqual(k.skipped, m.skipped)
})

// ---- R9. A recorded test-Login gate costs no sign-off (p48-3, ADR 0034's 2026-11-20 amendment) -------------------------
// Its own vault VL: project Lg and seven tasks, each graded Ready, parallel, with a hand-written body. The ranker reads a
// task gated `credential` alone from its note (recorded_login()): its sign-off is waived only when every credential hit
// is a `credential:` gate line naming only declared test Logins, under the temp HOME's rollouts.toml, with schedule §
// 7's recorded test-Login Planner line (copied verbatim) left out of the reading. lg-crlf's CRLF frontmatter holds a
// credential word, which a reading of the body that missed its fence would charge. Run A declares ["dummy"]; B has no
// file (the built-in []: an explicit `test_logins = []` is refused); C's file is refused (a schema-5 key under schema 4);
// D reads C's HOME with only the notes that never reach the declaration, so no warning proves no read.
test('R9. a credential-only gate naming only a declared test Login costs no sign-off; anything else, no declaration or a refused file still charges, and the file is read only when a note needs it', () => {
  const VL = path.join(S, 'lg')
  const PLANNER = '- Planner: word each test-Login gate as one line naming only the Login, `credential: the <name> Claude ' +
    'Login, <use>`, the Login from <the declared Logins>; keep off that line deny words (`access`, `token`, `session ' +
    'token`, `OAuth`, `secret`, a `live` before anything but probe, run or test, `prod`), env keys and other credentials ' +
    '(account, key, PAT, API, `.env`), an `@` address and any `and`, `or`, `plus`, `as well as`, `along with`, `together ' +
    'with`, `&`, `+` or `;` (list two Logins with a comma or `then`), so the standing approval can read it (p37-4). Any ' +
    'other credential is its own `credential:` line and reaches Lachy mid-run.'
  const GATE = '- credential: the dummy Claude Login, to run a live probe'
  const TL = (slug, body, rest = '', eol = '\n') => write(path.join(VL, 'Work', 'Tasks', `${slug}.md`),
    fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Lg]]"${rest}`, `\n# Task ${slug}\n\n${body}\n`).replace(/\n/g, eol))
  write(path.join(VL, 'Work', 'Projects', 'Lg.md'), fm('tags:\n  - project\nstatus: active'))
  TL('lg-dummy', `${GATE}\n\n## Decisions (recorded 2026-10-20)\n\n${PLANNER}`)
  TL('lg-crlf', GATE, '\nsummary: rotate the probe token', '\r\n')
  TL('lg-prose', `${GATE}\n\nUses Stripe test mode.`)
  TL('lg-deny', "- credential: the dummy Claude Login's session token")
  TL('lg-undeclared', '- credential: the main Claude Login, to run a probe')
  TL('lg-mixed', GATE)
  TL('lg-nohit', 'Refactor the parser.')
  const sc = spawnSync('python3', [SCAN, '--vault', VL, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(sc.status, 0, sc.stderr)
  const scanLg = path.join(S, 'scan-lg.json')
  write(scanLg, sc.stdout)
  const FREE = ['lg-dummy', 'lg-crlf']
  const CHARGED = ['lg-prose', 'lg-deny', 'lg-undeclared', 'lg-mixed', 'lg-nohit']
  const LAZY = ['lg-deny', 'lg-prose', 'lg-nohit', 'lg-mixed']
  const grade = (s) => G(s, 'Ready', 'parallel', { gates: s === 'lg-mixed' ? ['credential', 'irreversible'] : ['credential'] })
  const all = gradesFile('lg', { project: 'Lg', tasks: [...FREE, ...CHARGED].map(grade) })
  const lazy = gradesFile('lg-lazy', { project: 'Lg', tasks: LAZY.map(grade) })
  const home = (name, toml) => {
    const h = path.join(S, `home-${name}`)
    if (toml === null) mkdir(h)
    else write(path.join(h, '.config', 'thread', 'rollouts.toml'), toml)
    return h
  }
  const lg = (h, grades) => ok(py(['rank', '--scan', scanLg, '--today', TODAY, '--grades', grades], { extra: { HOME: h } }))
  const told = (j) => j.warnings.filter((w) => /^test_logins: /.test(w))
  const signOffs = (j, slugs) => slugs.map((s) => [s, row(j, s).review.signOff])
  const refused = home('lg-c', 'schema = 4\n\n[defaults]\ntest_logins = ["dummy"]\n')

  const a = lg(home('lg-a', 'schema = 5\n\n[defaults]\ntest_logins = ["dummy"]\n'), all)
  for (const s of FREE) {
    assert.deepEqual(row(a, s).review, { pr: 1, signOff: 0, eyeCheck: 0, minutes: 2 }, s)
    assert.deepEqual([row(a, s).attentionMinutes, row(a, s).leverage, row(a, s).gates], [2, 15, ['credential']], s)
  }
  assert.deepEqual(CHARGED.map((s) => [s, row(a, s).review.signOff, row(a, s).leverage]), CHARGED.map((s) => [s, 1, 10]))
  assert.deepEqual(told(a), [])

  const b = lg(home('lg-b', null), all)
  assert.deepEqual(signOffs(b, [...FREE, ...CHARGED]), [...FREE, ...CHARGED].map((s) => [s, 1]), 'none declared: charged')
  assert.equal(row(b, 'lg-dummy').leverage, 10)
  assert.deepEqual(told(b), [], 'the built-in [] is a configured state, never a failure')
  assert.equal(runOf(b, 'Lg/parallel/-').review.signOff - runOf(a, 'Lg/parallel/-').review.signOff, 2)

  const c = lg(refused, all)
  assert.deepEqual(signOffs(c, [...FREE, ...CHARGED]), [...FREE, ...CHARGED].map((s) => [s, 1]), 'a refused file: charged')
  assert.equal(told(c).length, 1, `one read per run, though three notes reach it: ${c.warnings.join('\n')}`)
  assert.match(told(c)[0], /^test_logins: .*schema-5 key/)
  assert.equal(c.counts.warnings, c.warnings.length)

  const d = lg(refused, lazy)
  assert.deepEqual(signOffs(d, LAZY), LAZY.map((s) => [s, 1]))
  assert.deepEqual(told(d), [], 'no note reached the declaration, so the refused file was never read')
})

// ---- R10. The Drop grade (p50-3, ADR 0077 d4): a confident Drop leaves the slate for drop[]; any doubt is a One call ----
// Its own vault VD: project Dp, Ready dp-keep, and Drops graded every way the doubt rules read. dp-kept's note records
// a `Drop this task?` answered Keep it; dp-redrop's a Keep it and then a later Drop it; dp-restored's carries a past
// drop's `## Notes` line at status open; dp-buser's body says `Depends on [[dp-bneeded]]`; dp-gone's note is deleted
// after the scan; dp-rewrite was taken out twice. One scan, one rank run, many assertions.
test('R10. Drop: a confident one is in drop[], never ranked; a doubt (confidence, a duplicate of nothing, a dependant, a recorded keep or a restore, an unreadable note) is a One call asking it', () => {
  const VD = path.join(S, 'vd')
  const asked = (date, answer) => `\n## Decisions (asked ahead ${date})\n\n- Drop this task? It looks stale: old → ${answer} ` +
    '(asked at /thread:orient-all; recommended: Drop it)\n'
  const TD = (slug, rest = '', body = '') => write(path.join(VD, 'Work', 'Tasks', `${slug}.md`),
    fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Dp]]"${rest}`, `\n# Task ${slug}\n${body}`))
  write(path.join(VD, 'Work', 'Projects', 'Dp.md'), fm('tags:\n  - project\nstatus: active'))
  for (const s of ['dp-keep', 'dp-dup', 'dp-stale', 'dp-meh', 'dp-noconf', 'dp-ghost', 'dp-self', 'dp-a', 'dp-b', 'dp-chain',
    'dp-needed', 'dp-bneeded', 'dp-gone', 'dp-bad1', 'dp-bad2', 'dp-bad3']) TD(s)
  TD('dp-user', links('depends-on', ['dp-needed']))
  TD('dp-buser', '', '\nDepends on [[dp-bneeded]]\n')
  TD('dp-restored', '', '\n## Notes\n\n- 2026-10-05 dropped by /thread:orient-all: stale: old (reversible: set status back to open and ' +
    'move it out of Archive/)\n')
  TD('dp-kept', '', asked('2026-10-01', 'Keep it'))
  TD('dp-redrop', '', asked('2026-10-01', 'Keep it') + asked('2026-10-10', 'Drop it'))
  TD('dp-rewrite', '\ntaken_out: 2\ntaken_out_next: rewrite')
  const sc = spawnSync('python3', [SCAN, '--vault', VD, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(sc.status, 0, sc.stderr)
  const scanVd = path.join(S, 'scan-vd.json')
  write(scanVd, sc.stdout)
  fs.rmSync(path.join(VD, 'Work', 'Tasks', 'dp-gone.md'))
  const X = (slug, drop, extra = {}) => G(slug, 'Drop', 'serial', { drop: { confidence: 'high', why: `fixture drop for ${slug}`, ...drop }, ...extra })
  const dup = (of, more = {}) => ({ reason: 'duplicate', of, ...more })
  const STALE = { reason: 'stale' }
  const grades = gradesFile('drop', { project: 'Dp', tasks: [
    G('dp-keep', 'Ready', 'serial'), G('dp-user', 'Ready', 'serial'), G('dp-buser', 'Ready', 'serial'),
    X('dp-dup', dup('[[dp-keep]]')), X('dp-stale', STALE), X('dp-meh', dup('dp-keep', { confidence: 'medium' })),
    X('dp-noconf', { reason: 'stale', confidence: undefined }), X('dp-ghost', dup('no-such')), X('dp-self', dup('[[dp-self]]')),
    X('dp-a', dup('dp-b')), X('dp-b', dup('dp-a')), X('dp-chain', dup('dp-dup')), X('dp-needed', STALE), X('dp-kept', STALE),
    X('dp-bneeded', STALE), X('dp-restored', STALE), X('dp-redrop', STALE), X('dp-gone', STALE), X('dp-rewrite', STALE),
    X('dp-bad1', STALE, { decisions: one() }), G('dp-bad2', 'Drop', 'serial'), X('dp-bad3', { reason: 'duplicate' }),
  ] })
  const j = ok(py(['rank', '--scan', scanVd, '--today', TODAY, '--grades', grades]))
  fieldsHold(j)
  const t = (slug) => row(j, slug)
  // A confident Drop (no `Drop this task?` bullet in its note: never asked) has no rank and no run, and is listed in drop[],
  // a duplicate's `of` given as a link (dp-dup's `[[dp-keep]]`) cleaned to the matched slug.
  for (const s of ['dp-dup', 'dp-stale', 'dp-redrop']) {
    assert.deepEqual([t(s).grade, t(s).rank, t(s).run, t(s).decisions, t(s).raised, t(s).blockedBy], ['Drop', null, null, [], [], []], s)
  }
  assert.deepEqual(j.drop, [
    { slug: 'dp-dup', note: 'Work/Tasks/dp-dup.md', home: 'Dp', reason: 'duplicate', of: 'dp-keep', why: 'fixture drop for dp-dup' },
    { slug: 'dp-redrop', note: 'Work/Tasks/dp-redrop.md', home: 'Dp', reason: 'stale', of: null, why: 'fixture drop for dp-redrop' },
    { slug: 'dp-stale', note: 'Work/Tasks/dp-stale.md', home: 'Dp', reason: 'stale', of: null, why: 'fixture drop for dp-stale' }])
  assert.deepEqual(t('dp-dup').drop, { reason: 'duplicate', of: 'dp-keep', confidence: 'high', why: 'fixture drop for dp-dup' })
  const DROPPED = j.drop.map((d) => d.slug)
  const inRuns = j.runs.flatMap((r) => [...r.ready, ...r.waiting, ...r.blocked])
  for (const s of DROPPED) {
    assert.ok(!inRuns.includes(s) && !j.decisions.some((d) => d.slug === s) && !j.orient.some((o) => o.tasks.includes(s)), s)
  }
  assert.deepEqual([j.counts.drop, j.counts.ranked, j.counts.graded], [3, j.tasks.filter((x) => x.rank !== null).length, j.tasks.length])
  assert.deepEqual(j.tasks.slice(-3).map((x) => x.slug), ['dp-dup', 'dp-redrop', 'dp-stale'], 'Drops follow Orient, by home and slug')
  // Any doubt makes it a One call asking `Drop this task?`: (a) a confidence short of high recommends Drop it.
  const asks = (s, rec, cause) => {
    const r = t(s)
    assert.deepEqual([r.grade, r.agentGrade, r.raised, r.decisions.length], ['One call', 'Drop', [{ from: 'Drop', to: 'One call', why: 'doubt' }], 1], s)
    const d = r.decisions[0]
    assert.deepEqual([d.recommendation, d.options, d.confidence], [rec, rec === 'Drop it' ? ['Drop it', 'Keep it'] : ['Keep it', 'Drop it'], 'medium'], s)
    assert.ok(d.question.startsWith('Drop this task? '), d.question)
    assert.ok(d.goal && d.stakes.length === 2 && d.why, s)
    if (cause) assert.ok(d.question.endsWith(` (${cause})`), `${s}: ${d.question}`)
    assert.ok(j.decisions.some((x) => x.slug === s && x.round === 'one-call'), `${s} is in the One-call round`)
    return d
  }
  assert.equal(asks('dp-meh', 'Drop it').question, 'Drop this task? It duplicates [[dp-keep]]: fixture drop for dp-meh')
  assert.equal(asks('dp-noconf', 'Drop it').question, 'Drop this task? It looks stale: fixture drop for dp-noconf')
  assert.ok(j.warnings.some((w) => /^dp-noconf: drop confidence .* read as low/.test(w)), j.warnings.join('\n'))
  // (b) a duplicate of no open task, of itself, or of another Drop recommends Keep it: mutual duplicates both stay.
  asks('dp-ghost', 'Keep it', '[[no-such]] is no open task')
  assert.equal(asks('dp-self', 'Keep it', 'it names itself').question, 'Drop this task? It duplicates [[dp-self]]: fixture drop for dp-self (it names itself)')
  for (const [s, of] of [['dp-a', 'dp-b'], ['dp-b', 'dp-a'], ['dp-chain', 'dp-dup']]) asks(s, 'Keep it', `[[${of}]] is graded Drop too`)
  // (c) a task another depends on is never dropped unseen, and its dependant waits on the One call.
  asks('dp-needed', 'Keep it', '[[dp-user]] depends on it')
  assert.deepEqual(t('dp-user').blockedBy, [{ slug: 'dp-needed', why: 'One call' }])
  // A body-only dependant counts too: schedule's Pre-flight reads a *Depends on* line as a dependency.
  asks('dp-bneeded', 'Keep it', '[[dp-buser]] depends on it')
  // (d) a recorded answer other than Drop it keeps it, and so does a past drop he undid; the latest answer decides; an
  // unreadable note fails closed.
  asks('dp-kept', 'Keep it', 'you kept it on 2026-10-01')
  asks('dp-restored', 'Keep it', 'you restored it after its drop on 2026-10-05')
  asks('dp-gone', 'Keep it', 'its note could not be read')
  // (e) taken out twice: Orient wins over Drop.
  assert.deepEqual([t('dp-rewrite').grade, t('dp-rewrite').raised], ['Orient', [{ from: 'Drop', to: 'Orient', why: 'rewrite' }]])
  // (f) a Drop with decisions, with no drop object, or a duplicate with no `of`, is invalid.
  const errs = Object.fromEntries(j.invalid.map((x) => [x.slug, x.errors]))
  assert.deepEqual(Object.keys(errs).sort(), ['dp-bad1', 'dp-bad2', 'dp-bad3'])
  assert.ok(errs['dp-bad1'].some((e) => /a Drop carries no decisions/.test(e)), errs['dp-bad1'].join('; '))
  assert.ok(errs['dp-bad2'].some((e) => /a Drop needs its drop object/.test(e)), errs['dp-bad2'].join('; '))
  assert.ok(errs['dp-bad3'].some((e) => /drop: a duplicate needs `of`/.test(e)), errs['dp-bad3'].join('; '))
})

// ---- R11. The term check (p60-6; readiness-grade.md § Each decision, **Plain words, whether before how.**) ----------------
// Its own grades file over the shared scan: act-grill, a Grill with six decisions of his, and act-call, a One call with a
// ruled decision and an ownerless one, ranked under two temp HOMEs: home-terms-none has no glossary; home-terms holds
// ~/repos/act/CONTEXT.md (Act's declared repo, as the scan's project row writes it), whose second bold span wraps a line.
test('R11. terms[]: a decision of his using a bare word after "the" or "his" that neither its title nor its glossary holds gets a row, and nothing else changes', () => {
  const FR = { owner: 'yours', goal: 'Ties to the goal.', stakes: ['gains a; costs b', 'gains c; costs d'] }
  const his = (question, options, extra = {}) => ({ ...D(question, options[0], options), ...FR, ...extra })
  const grill = [
    his('Should Thursday ask only after you and the ring disagreed?', ['Only then', 'Every week'],  // the -ed rule
      { stakes: ['gains a; costs the rings', 'gains c; costs d'] }),  // a flagged word's other form flags no more
    his('How should a quiet week count?', ['As agreement', 'As nothing'],  // only in the why
      { why: 'a week with no gap between the ring and his words can count as agreement' }),
    his('When should Thursday ask?', ['Every week', 'Only after the gap'], { recommendation: 'Every week' }),  // an option
    his("Should Thursday weigh your Oura ring's morning read?", ['Yes', 'No'],  // said in full first
      { stakes: ['counts the ring; costs a read', 'never compares'] }),
    his('Keep the slate, or grow the pile?', ['Keep', 'Grow']),  // the glossary's
    his('Should Thursday raise the bar, or keep the grill?', ['Yes', 'No']),  // prose beside a span clears nothing; the title's grill
  ]
  const call = [{ ...D('Keep the ring?', 'yes', ['yes', 'no']), owner: 'technical' }, D('Move the ring?', 'yes', ['yes', 'no'])]
  const file = gradesFile('terms', { project: 'Act', tasks: [G('act-grill', 'Grill', 'serial', { size: 'M', decisions: grill }),
    G('act-call', 'One call', 'parallel', { size: 'M', decisions: call })] })
  const none = path.join(S, 'home-terms-none')
  mkdir(none)
  const glossed = path.join(S, 'home-terms')
  write(path.join(glossed, 'repos', 'act', 'CONTEXT.md'),
    '# Act glossary\n\n- **Slate** — the ranked list.\n- **Keep\n  pile** — what he keeps beside the bar; see **Slate**.\n')
  const [a, b] = [none, glossed].map((HOME) => ok(rank([file], [], { extra: { HOME } })))
  const ROW = (slug, decision, terms) => ({ slug, decision, question: (slug === 'act-call' ? call : grill)[decision - 1].question, terms })
  const want = [ROW('act-call', 2, ['ring']), ROW('act-grill', 1, ['ring']), ROW('act-grill', 2, ['ring', 'words']),
    ROW('act-grill', 3, ['gap']), ROW('act-grill', 5, ['slate', 'pile']), ROW('act-grill', 6, ['bar'])]
  assert.deepEqual(a.terms, want, 'no glossary')
  assert.deepEqual(b.terms, want.filter((r) => !(r.slug === 'act-grill' && r.decision === 5)), 'the glossary clears slate and pile')
  for (const j of [a, b]) {
    assert.equal(j.counts.terms, j.terms.length)
    const g = row(j, 'act-grill')
    assert.deepEqual([g.grade, typeof g.rank, j.invalid], ['Grill', 'number', []])
    assert.deepEqual(g.decisions.map((d) => d.question), grill.map((d) => d.question), 'the grader\'s order')
    const c = row(j, 'act-call')
    assert.deepEqual([c.grade, c.decidedForYou.map((d) => d.question)], ['One call', ['Keep the ring?']])
    assert.ok(!j.warnings.some((w) => /"(ring|slate|pile|bar|gap|words)"/.test(w)), j.warnings.join('\n'))
  }
  assert.deepEqual([b.tasks, b.drop, b.warnings], [a.tasks, a.drop, a.warnings], 'the rows change nothing else')
})

// ---- R12. A fork that rests on a probe is asked once the probe has run (p68-1, ADR 0047's 2026-12-16 amendment) -------
// Its own vault VR, project Pr. Uncut: c133 (chorus-p133-5's own words), graded One call with probeFirst; c133-orient,
// graded Orient with it; c133-ready, graded Ready with it. Cut builds carry orient's `probe first:` line under `## Notes`:
// bd-open, bd-refirst (its grade marks probeFirst again) and bd-noedge (no depends-on) on pr-ready (Ready); bd-call on
// pr-call (a One call); bd-flight on pr-flight (in progress); bd-unread on pr-unread (its frontmatter does not parse);
// bd-dep and bd-dep2 chain below bd-open. Landed and lost probes sit in Work/Tasks/Archive: pr-done (done, a result line),
// pr-drop (dropped, a result line), pr-nores (done, none); bd-nowhere names no note, bd-self itself. dr-mark, a Drop, and
// plain-call carry no probe rule.
test('R12. probe first: an uncut fork goes to Orient; a cut build waits on its open probe with its dependants and is asked with the result once it lands; a lost probe sends it to Orient', () => {
  const VR = path.join(S, 'vr')
  const TR = path.join(VR, 'Work', 'Tasks')
  write(path.join(VR, 'Work', 'Projects', 'Pr.md'), fm('tags:\n  - project\nstatus: active'))
  const task = (slug, rest = '', body = '', dir = TR, status = 'open') => write(path.join(dir, `${slug}.md`),
    fm(`tags:\n  - task\nstatus: ${status}\nprojects:\n  - "[[Pr]]"${rest}`, `\n# Task ${slug}\n${body}`))
  const FORK = 'mark only the relays at rest, or every relay'
  const marker = (probe, at = '2026-10-18T08:00:00Z') => `\n## Notes\n\n- ${at} probe first: [[${probe}]]; its fork, after it lands: ${FORK}\n`
  const RESULT = 'a checkpoint costs 40 ms a turn'
  const result = `\n## Notes\n\n- 2026-10-19T09:00:00Z probe result: ${RESULT}\n`
  const ARCHIVE = path.join(TR, 'Archive')
  task('c133', '', '\nMeasure the file-checkpoint cost first; it can change what marking at-rest relays means.\n')
  for (const s of ['c133-orient', 'c133-ready', 'pr-ready', 'pr-call', 'plain-call']) task(s)
  task('pr-flight', '', '', TR, 'in-progress')
  write(path.join(TR, 'pr-unread.md'), '---\ntags: [task\nstatus: open\n---\n\n# Task pr-unread\n')
  task('bd-open', links('depends-on', ['pr-ready']), marker('pr-ready'))
  task('bd-refirst', links('depends-on', ['pr-ready']), marker('pr-ready'))
  task('bd-noedge', '', marker('pr-ready'))
  task('bd-dep', links('depends-on', ['bd-open']))
  task('bd-dep2', links('depends-on', ['bd-dep']))
  task('bd-call', links('depends-on', ['pr-call']), marker('pr-call'))
  task('bd-flight', links('depends-on', ['pr-flight']), marker('pr-flight'))
  task('bd-unread', links('depends-on', ['pr-unread']), marker('pr-unread'))
  task('pr-done', '', result, ARCHIVE, 'done')
  task('pr-drop', '', result, ARCHIVE, 'dropped')
  task('pr-nores', '', '\n## Notes\n\n- 2026-10-19 landed\n', ARCHIVE, 'done')
  task('bd-done', '', marker('pr-done'))
  task('bd-drop', '', marker('pr-drop'))
  task('bd-nores', '', marker('pr-nores'))
  task('bd-nowhere', '', marker('pr-nowhere'))
  task('bd-self', '', marker('bd-self'))
  task('bd-ready-landed', '', marker('pr-done'))
  task('bd-answered', '', marker('pr-done', '2026-10-19T08:00:00Z') + '\n## Decisions (asked ahead 2026-10-20)\n\n' +
    `- [[bd-answered]] Mark only the relays at rest? → Mark only at rest (asked at /thread:schedule; recommended: Mark only at rest)\n`)
  task('dr-mark', '', marker('pr-ready'))
  const sc = spawnSync('python3', [SCAN, '--vault', VR, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(sc.status, 0, sc.stderr)
  const scanVr = path.join(S, 'scan-vr.json')
  write(scanVr, sc.stdout)
  const FR = { owner: 'yours', goal: 'Keeps the Stage honest about what it marks.', stakes: ['gains a; costs b', 'gains c; costs d'] }
  const relays = (extra = {}) => [{ ...D('Mark only the relays at rest?', 'Mark only at rest', ['Mark only at rest', 'Mark every relay']), ...FR, ...extra }]
  const call = (slug, extra = {}) => G(slug, 'One call', 'serial', { decisions: relays(), ...extra })
  const PROBE = 'measure the file-checkpoint cost'
  const grades = gradesFile('probe', { project: 'Pr', tasks: [
    call('c133', { probeFirst: PROBE }), G('c133-orient', 'Orient', 'serial', { probeFirst: PROBE }),
    G('c133-ready', 'Ready', 'serial', { probeFirst: PROBE }), R('pr-ready'), call('pr-call'),
    ...['bd-open', 'bd-noedge', 'bd-dep', 'bd-dep2', 'bd-flight', 'bd-unread', 'bd-done', 'bd-drop', 'bd-nores', 'bd-nowhere',
      'bd-self'].map((s) => call(s)),
    call('bd-refirst', { probeFirst: PROBE }), call('bd-call', { decisions: relays({ probe: 'pr-call', probeResult: 'made up' }) }),
    R('bd-ready-landed'), R('bd-answered'), G('plain-call', 'One call', 'serial', { decisions: one() }),
    G('dr-mark', 'Drop', 'serial', { drop: { reason: 'stale', confidence: 'high', why: 'fixture: overtaken' } }),
  ] })
  const j = ok(py(['rank', '--scan', scanVr, '--today', TODAY, '--grades', grades]))
  fieldsHold(j)
  const t = (slug) => row(j, slug)
  const asked = (slug) => j.decisions.some((d) => d.slug === slug)
  const oriented = (slug) => j.orient.some((o) => o.tasks.includes(slug))
  const termed = (slug) => j.terms.some((x) => x.slug === slug)
  const warned = (re) => assert.ok(j.warnings.some((w) => re.test(w)), j.warnings.join('\n'))
  // Uncut: the fork rests on a probe the task has not run, so it goes to Orient, unasked, its mark kept on the row.
  assert.deepEqual([t('c133').grade, t('c133').raised, t('c133').probeFirst, t('c133').decisionMinutes, 'probeLine' in t('c133')],
    ['Orient', [{ from: 'One call', to: 'Orient', why: 'probe first' }], PROBE, 0, false])
  assert.deepEqual([oriented('c133'), asked('c133'), termed('c133')], [true, false, false])
  assert.deepEqual([t('c133-orient').grade, t('c133-orient').raised, t('c133-orient').probeFirst, oriented('c133-orient')],
    ['Orient', [], PROBE, true])
  assert.deepEqual([t('c133-ready').grade, 'probeFirst' in t('c133-ready')], ['Ready', false])
  warned(/^c133-ready: probeFirst on a task with no fork of his; ignored$/)
  // Cut, its probe open: the build waits on it whatever the probe's grade, in flight or unread included, one row per
  // slug, and is in no round; a mark on it is ignored; its dependants are held `held`, transitively.
  for (const [build, probe] of [['bd-open', 'pr-ready'], ['bd-refirst', 'pr-ready'], ['bd-noedge', 'pr-ready'], ['bd-call', 'pr-call'],
    ['bd-flight', 'pr-flight'], ['bd-unread', 'pr-unread']]) {
    const r = t(build)
    assert.deepEqual([r.grade, r.raised, r.blockedBy, r.probeLine, asked(build), oriented(build), termed(build)],
      ['One call', [], [{ slug: probe, why: 'probe' }], { probe, fork: FORK, state: 'open' }, false, false, false], build)
  }
  assert.ok(runOf(j, 'Pr/serial/-').blocked.includes('bd-open'))
  assert.equal('probeFirst' in t('bd-refirst'), false)
  warned(/^bd-refirst: probeFirst ignored: its note's `probe first:` line names its probe \[\[pr-ready\]\] \(it is cut\)$/)
  assert.deepEqual([t('bd-dep').blockedBy, t('bd-dep2').blockedBy], [[{ slug: 'bd-open', why: 'held' }], [{ slug: 'bd-dep', why: 'held' }]])
  assert.ok(asked('bd-dep') && asked('bd-dep2'), 'a probe-bound dependant stays in decisions[], held')
  for (const k of ['probe', 'probeResult']) {
    warned(new RegExp(`^bd-call decision 1: ${k} is the ranker's, read from the note's \`probe first:\` line; ignored$`))
    assert.equal(k in t('bd-call').decisions[0], false, k)
  }
  // Landed: asked like any One call, the probe's result on each decision of his, its words term-checked as usual.
  const done = t('bd-done')
  assert.deepEqual([done.grade, done.blockedBy, done.probeLine, asked('bd-done'), termed('bd-done')],
    ['One call', [], { probe: 'pr-done', fork: FORK, state: 'landed', result: RESULT }, true, true])
  assert.deepEqual([done.decisions[0].probe, done.decisions[0].probeResult], ['pr-done', RESULT])
  assert.deepEqual(j.decisions.find((d) => d.slug === 'bd-done').decisions[0].probeResult, RESULT)
  assert.deepEqual([t('bd-answered').grade, t('bd-answered').probeLine.state], ['Ready', 'landed'])
  // Lost: Orient, raised probe first, with the why; never invalid or ungraded.
  for (const [build, probe, why, from] of [['bd-drop', 'pr-drop', 'was dropped before it ran', 'One call'],
    ['bd-nores', 'pr-nores', 'left no `probe result:` line', 'One call'], ['bd-nowhere', 'pr-nowhere', 'is no task note', 'One call'],
    ['bd-self', 'bd-self', 'names the task itself', 'One call'],
    ['bd-ready-landed', 'pr-done', 'has landed, and no grade puts its fork', 'Ready']]) {
    const r = t(build)
    assert.deepEqual([r.grade, r.raised, r.probeLine, oriented(build), asked(build)],
      ['Orient', [{ from, to: 'Orient', why: 'probe first' }], { probe, fork: FORK, state: 'lost', why }, true, false], build)
  }
  // Controls: a Drop reads no probe; a plain One call carries nothing new; nothing went invalid or ungraded.
  assert.deepEqual([t('dr-mark').grade, t('dr-mark').blockedBy, 'probeLine' in t('dr-mark')], ['Drop', [], false])
  const plain = t('plain-call')
  assert.deepEqual(['probeFirst' in plain, 'probeLine' in plain, Object.keys(plain.decisions[0]).filter((k) => k.startsWith('probe'))],
    [false, false, []])
  assert.deepEqual([j.invalid, j.ungraded], [[], []])
  assert.equal(j.counts.decisions, j.decisions.length)
})

// ---- R13. A pick the brief hands him is asked before the run (p79-2, ADR 0047's 2026-12-28 amendment) -------------------
// Its own vault VW, project Wo, one row per task: its slug, its note's body, its grade and what the ranker makes of it
// ({grade, from (the grade the pick raised it from), open (each open line's nouns), settled, warn, termed}).
test('R13. a pick the brief hands him: with no answer on record and no decision asking it the task goes to Orient, whatever its grade; an answer, a question or a settled entry that names it lets it run', () => {
  const VW = path.join(S, 'vw')
  write(path.join(VW, 'Work', 'Projects', 'Wo.md'), fm('tags:\n  - project\nstatus: active'))
  const CARD = 'The wording comes to him on a card.'
  // smart-slider-p11-5's own two lines, the case this answers (Watch 5d389d35).
  const P115 = "- **The wording is Lachy's** (he steers widget look and copy). Bring him the candidate lines as a card before this ships, each shown in the widget.\n\n" +
    '**Verify:** Lachy has picked the wording from a card; the stories show both states.'
  const BOTH = 'The wording and the icon come to him.'
  const LINES = 'The wording is his, so bring him the candidate lines.'
  const ahead = (...rows) => '\n\n## Decisions (asked ahead 2026-10-18)\n\n' +
    rows.map(([q, a]) => `- ${q} → ${a} (asked at /thread:schedule; recommended: B)`).join('\n')
  const WHICH = ['Which wording ships on the strip?', 'B']
  const SIZE = ['After a fit, should the preview show the smaller picture at its real size?', 'Real size']
  const ask = (question, extra = {}) => ({ ...D(question, 'The short one', ['The short one', 'The long one']), owner: 'yours',
    goal: 'Keeps the strip plain to a visitor.', stakes: ['gains a; costs b', 'gains c; costs d'], ...extra })
  const ready = (extra = {}) => ({ grade: 'Ready', shape: 'parallel', ...extra })
  const call = (question, extra = {}) => ({ grade: 'One call', shape: 'parallel', decisions: [ask(question)], ...extra })
  const settle = (entry, line = CARD) => ready({ picksSettled: [{ line, ...entry }] })
  const OPEN = (open = [['wording']], from = 'Ready') => ({ grade: 'Orient', from, open })
  const RUNS = { grade: 'Ready' }
  const ROWS = [
    // Nobody has made the pick.
    ['bare', CARD, ready(), OPEN()],
    ['p115-other', P115 + ahead(SIZE), ready(), OPEN([['wording'], ['wording']])],
    ['icon-left', BOTH + ahead(WHICH), ready(), OPEN([['icon']])],
    ['line-word', CARD + ahead(['Which line of the strip holds the size?', 'The second']), ready(), OPEN()],
    ['defers', CARD + ahead([WHICH[0], 'Wait for the build']), ready(), OPEN()],
    ['later-wait', CARD + ahead(WHICH, [WHICH[0], 'Wait: show me both first']), ready(), OPEN()],
    ['decided-section', `${CARD}\n\n## Decided for you (2026-10-18)\n\n- Which wording ships? → B`, ready(), OPEN()],
    ['decided-sub', `${CARD}${ahead(SIZE)}\n\n### Decided for you\n\n#### Technical\n\n- Which wording ships? → B`, ready(), OPEN()],
    ['kept-drop', CARD + ahead(['Drop this task? It looks stale: the wording shipped', 'Keep it']), ready(), OPEN()],
    ['other-call', CARD, call('Which page carries the strip?'), OPEN([['wording']], 'One call')],
    ['noun-lost', CARD, call('Which exact words should a visitor read under a shrunk picture?'), OPEN([['wording']], 'One call')],
    // He has made it, or this pass asks it.
    ['answered', CARD + ahead(WHICH), ready(), RUNS],
    ['p115-answered', P115 + ahead(SIZE, WHICH), ready(), RUNS],
    ['both-answered', BOTH + ahead(WHICH, ['Which icon leads it?', 'The arrow']), ready(), RUNS],
    ['generic', 'Bring Lachy the options before it ships.' + ahead(['Which option should the dial open on?', 'The first']), ready(), RUNS],
    ['grilled', `${CARD}\n\n## Decisions (2026-10-18 grill)\n\n- ${WHICH.join(' → ')}`, ready(), RUNS],
    ['handed-back', `${CARD}\n\n## Repair input\n\n- 2026-10-18T09:40+11:00 needs you (block 12f55d7def4f; handed back 2026-10-18T09:40+11:00): ` +
      '"For the strip, which wording should ship: A "Made smaller" or B?" → B: names the size.', ready(), RUNS],
    ['agent-ruled', `${CARD}\n\n## Repair input\n\n- 2026-10-18T09:40+11:00 decision (block 12f55d7def4f): "Which wording ships?" → B`,
      ready(), OPEN()],
    ['left-aside', `${CARD}\n\n## Repair input\n\n- 2026-10-18T09:40+11:00 needs you (block 12f55d7def4f; superseded 2026-10-18T10:02+11:00): ` +
      '"Which wording ships?" → B\n- 2026-10-18T10:02+11:00 needs you (block 12f55d7def4f; left): "Which wording ships?" → Leave it out of this run', ready(), OPEN()],
    ['ruling', `${CARD}\n\n## Notes\n\n- 2026-10-18T09:40:00Z orient ruling: which wording ships → B`, ready(), RUNS],
    ['asks-it', CARD, call('Which of these is the wording?'), { grade: 'One call', termed: true }],
    ['asks-plainly', CARD, call('Which wording, meaning the exact words a visitor reads under a shrunk picture, should ship?'), { grade: 'One call' }],
    ['session', CARD, ready({ shape: 'session' }), RUNS],
    ['said-not-handed', 'The test expects "the wording comes to him" and `bring him the options`.\n\n```\nThe wording comes to him.\n```', ready(), RUNS],
    // The grader's own word for it: a recorded question that names the pick otherwise, or a line that hands him none.
    ['settled-asked', LINES + ahead(['What should that line say?', 'Made smaller']), settle({ answered: 'what should  that line say?' }, LINES),
      { ...RUNS, settled: 'The wording is his, so bring him the candidate lines" (answered: What should that line say?)' }],
    ['settled-none', CARD, settle({ notAPick: 'the card is the one p11-4 already showed him' }),
      { ...RUNS, settled: 'The wording comes to him on a card" (not a pick: the card is the one p11-4 already showed him)' }],
    ['no-such-question', CARD, settle({ answered: 'What should the strip say?' }), { ...OPEN(), warn: 'no question he has answered' }],
    ['deferred-question', CARD + ahead(['What should the strip say?', 'Not yet']), settle({ answered: 'What should the strip say?' }),
      { ...OPEN(), warn: 'no question he has answered' }],
    ['other-noun', BOTH + ahead(WHICH), settle({ answered: WHICH[0] }, BOTH), { ...OPEN([['icon']]), warn: 'settles only wording' }],
    ['both-keys', CARD + ahead(['What should the strip say?', 'B']), settle({ answered: 'What should the strip say?', notAPick: 'x' }),
      { ...OPEN(), warn: 'needs its line and one of answered or notAPick' }],
    ['bare-why', CARD, settle({ why: 'the implementer can choose' }), { ...OPEN(), warn: 'needs its line and one of answered or notAPick' }],
    ['no-such-line', CARD, settle({ notAPick: 'x' }, 'The colour comes to him.'), { ...OPEN(), warn: 'names no open pick' }],
    // Beside the probe (R12) and the Drop (R10).
    ['draws-ahead', CARD, { grade: 'Orient', shape: 'parallel', probeFirst: 'the wording tiles' }, { grade: 'Orient', open: [['wording']] }],
    ['choice-task', `${CARD}\n\n**Verify:** a \`- <stamp> probe result: …\` line names the three wordings.`, ready(), RUNS],
    ['waits', `${CARD}\n\n## Notes\n\n- 2026-10-18T08:00:00Z probe first: [[choice-task]]; its fork, after it lands: which wording`, ready(), RUNS],
    ['landed', `${CARD}\n\n## Notes\n\n- 2026-10-18T08:00:00Z probe first: [[tiles]]; its fork, after it lands: which wording`,
      call('Which tile ships?'), { grade: 'One call' }],
    ['drop-sure', CARD, { grade: 'Drop', shape: 'parallel', drop: { reason: 'stale', confidence: 'high', why: 'the wording shipped' } },
      { grade: 'Drop', open: [['wording']] }],
    ['drop-doubted', CARD, { grade: 'Drop', shape: 'parallel', drop: { reason: 'stale', confidence: 'low', why: 'the wording shipped' } },
      { grade: 'One call', open: [['wording']] }],
  ]
  const task = (slug, body, dir = path.join(VW, 'Work', 'Tasks'), status = 'open') => write(path.join(dir, `${slug}.md`),
    fm(`tags:\n  - task\nstatus: ${status}\nprojects:\n  - "[[Wo]]"`, `\n# Task ${slug}\n\n${body}\n`))
  for (const [slug, body] of ROWS) task(slug, body)
  task('tiles', '## Notes\n\n- 2026-10-19T09:00:00Z probe result: three tiles, A to C', path.join(VW, 'Work', 'Tasks', 'Archive'), 'done')
  const sc = spawnSync('python3', [SCAN, '--vault', VW, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(sc.status, 0, sc.stderr)
  const scanVw = path.join(S, 'scan-vw.json')
  write(scanVw, sc.stdout)
  const grades = gradesFile('picks', { project: 'Wo', tasks: ROWS.map(([slug, , { grade, shape, ...extra }]) => G(slug, grade, shape, extra)) })
  const j = ok(py(['rank', '--scan', scanVw, '--today', TODAY, '--grades', grades]))
  fieldsHold(j)
  assert.deepEqual([j.invalid, j.ungraded], [[], []])
  const oriented = j.orient.flatMap((o) => o.tasks)
  for (const [slug, , , want] of ROWS) {
    const r = row(j, slug)
    const raised = r.raised.filter((x) => x.why === 'pick')
    assert.deepEqual([r.grade, raised, (r.picks ?? []).map((p) => p.open), oriented.includes(slug), j.terms.some((x) => x.slug === slug)],
      [want.grade, want.from ? [{ from: want.from, to: 'Orient', why: 'pick' }] : [], want.open ?? [], want.grade === 'Orient', Boolean(want.termed)], slug)
    const said = j.warnings.filter((w) => w.startsWith(`${slug}: `))
    if (want.settled) assert.deepEqual(said, [`${slug}: the grade settled a pick its brief hands him: "${want.settled}`], slug)
    else if (want.warn) assert.ok(said.length === 1 && said[0].includes(want.warn), `${slug}: ${said.join('\n')}`)
    else assert.deepEqual(said, [], slug)
    assert.equal('picksSettled' in r, Boolean(want.settled), slug)
  }
  assert.deepEqual(row(j, 'bare').picks, [{ line: CARD, said: 'The wording comes to him on a card', nouns: ['wording'], open: ['wording'] }])
  assert.equal(row(j, 'bare').rank, null)
  assert.ok(row(j, 'answered').rank > 0)
  assert.deepEqual(row(j, 'settled-none').picksSettled,
    [{ line: CARD, notAPick: 'the card is the one p11-4 already showed him', said: 'The wording comes to him on a card' }])
})

// ---- R14. The `picks` verb: the phrasings that hand him a pick, a closed set (p79-2) ------------------------------------
// One note per row, one run. Each row is a line and the nouns it hands him ([] for a line that hands him none); a third
// entry is what the note records, and a fourth what that leaves open.
test('R14. picks: the closed set of phrasings that hand him a pick, the noun each one names, and what the note leaves open; an unreadable note exits 2', () => {
  const asked = (q) => `\n\n## Decisions (asked ahead 2026-10-18)\n\n- ${q} → B`
  const ROWS = [
    // Real notes: smart-slider-p9-4, smart-slider-p11-5, the elbow landing, quote-videos-p2-4.
    ["The on-screen note's wording is widget copy, which Lachy steers: bring him the copy before it ships.", ['copy']],
    ["- **The wording is Lachy's** (he steers widget look and copy). Bring him the candidate lines as a card before this ships.", ['wording', 'line']],
    ['**Verify:** Lachy has picked the wording from a card; the stories show both states.', ['wording']],
    ['- What the landing should show there is a look-and-feel call (which saving the dial opens on): bring Lachy the options in the widget before it ships.', ['option']],
    ['Bring the corpus pipeline choice to Lachy: he steers pipelines (which corpus, which model).', ['choice']],
    // The five forms.
    ['The wording comes to him first.', ['wording']],
    ['The wording does not ship before it comes to him.', ['wording']],
    ['The two mock-ups go back to Lachy.', ['mockup']],
    ['Each layout is brought to him at Integration.', ['layout']],
    ['The palette is put to him as a card.', ['palette']],
    ['Show Lachy three icons in the strip.', ['icon']],
    ['Give him a card with three wordings.', ['wording']],
    ['Put the title to him.', ['title']],
    ['The colour is his to choose.', ['colour']],
    ['The final say on the wording and the icon is his.', ['wording', 'icon']],
    ['The layout stays his — he steers how it looks.', ['layout']],
    ['The label is his pick.', ['label']],
    ['- **Verify:** he picked which thumbnail ships.', ['thumbnail']],
    // Coordinated nouns, and the noun a phrase is about.
    ['The wording, the icon and its colour come to him.', ['wording', 'icon', 'colour']],
    ['The wording, which Lachy steers, and the icon are his.', ['wording', 'icon']],
    ['Show him the wording and update the label.', ['wording']],
    ['Once the layout is in, the wording comes to him.', ['wording']],
    ['The label ships before the page goes to him.', []],
    ['The label wording comes to him.', ['wording']],
    ['The wording of the label comes to him.', ['wording']],
    ['Bring him two mock-ups of the layout.', ['layout']],
    // Not his pick: a no, a pick already made, another subject, somebody else's words.
    ['The wording never comes to him.', []],
    ['The wording no longer comes to him.', []],
    ['The wording does not come to him.', []],
    ["Do not bring him the options, and don't ever show him the layout.", []],
    ['If not, bring him the options.', ['option']],
    ['Do not put the service choice to him again.', []],
    ['He picked **2** on the card.', []],
    ['He picks at one sitting [[the-wording-is-his]].', []],
    ['The strip was shown to him first.', []],
    ['The palette is his favourite.', []],
    ['The wording comes to himself, and the label goes to Lachy\'s page.', []],
    ['Lachy has picked the wording from a card.', []],
    ['The page says “bring him the options” and `the wording comes to him`.', []],
    ['## The wording comes to him\n\n## Blocker diagnosis (2026-10-18)\n\nThe wording comes to him.\n\n### Tried\n\nBring him the options.', []],
    ['### Decided for you\n\nThe wording comes to him.\n\n## Scope\n\nThe icon comes to him.', ['icon']],
    // One canonical noun, both sides.
    ['Bring him the copies.' + asked('Which copy ships?'), ['copy'], []],
    ['Bring him the mock-ups.' + asked('Which mockup ships?'), ['mockup'], []],
    ['The color comes to him.' + asked('Which colours lead?'), ['colour'], []],
    ['The label and the title come to him.' + asked('Which **title** ships?'), ['label', 'title'], ['label']],
    ['Bring him the candidate lines.' + asked('Which option ships?'), ['line'], ['line']],
  ]
  const dir = path.join(S, 'picks')
  const files = ROWS.map(([body], i) => { const p = path.join(dir, `n${String(i).padStart(2, '0')}.md`); write(p, fm('tags:\n  - task', `\n${body}\n`)); return p })
  const run = py(['picks', ...files])
  assert.equal(run.status, 0, run.stderr)
  const out = run.stdout.trim().split('\n').map((l) => JSON.parse(l))
  assert.deepEqual(out.map((o) => o.note), files)
  for (const [i, [body, nouns, open]] of ROWS.entries()) {
    const flat = (key) => [...new Set(out[i].picks.flatMap((p) => p[key]))]
    assert.deepEqual(flat('nouns'), nouns, body)
    if (open) assert.deepEqual(flat('open'), open, body)
  }
  const [real] = out[1].picks
  assert.deepEqual([real.said, real.open], ["The wording is Lachy's", ['wording']])
  const missing = path.join(dir, 'none.md')
  const bad = py(['picks', files[5], missing])
  assert.equal(bad.status, 2)
  assert.deepEqual(JSON.parse(bad.stdout).note, files[5])
  assert.match(bad.stderr, /^estate-rank: cannot read the note .*none\.md: [^\n]+\n$/)
})

// ---- R15. A task he filed (p83-1, Chorus ADR 0129 rulings 27 to 30): nothing starts or drops it unasked -----------------
// Its own vault VF, scanned twice from one table of tasks: `his` with `filed_by: lachy` on each, `audit` with
// `filed_by: seat-audit`, which reads as no marker. ff-carried links a rollout being superseded; ff-on needs ff-ready.
test('R15. a task he filed: Ready becomes a One call asking to take it up, a confident Drop is asked, every decision of his carries when he filed it; another filed_by value changes nothing', () => {
  const scanOf = (name, mark) => {
    const VF = path.join(S, name)
    const TF = (slug, rest = '') => write(path.join(VF, 'Work', 'Tasks', `${slug}.md`),
      fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Ff]]"${rest}`, `\n# Task ${slug}\n`))
    write(path.join(VF, 'Work', 'Projects', 'Ff.md'), fm('tags:\n  - project\nstatus: active'))
    write(path.join(VF, 'Work', 'Tasks', 'prior.md'), fm('tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[Ff]]"'))
    for (const s of ['ff-ready', 'ff-drop', 'ff-meh', 'ff-grill', 'ff-orient']) TF(s, `${mark}\ncaptured: 2026-10-15`)
    TF('ff-undated', mark)
    TF('ff-carried', `${mark}\nrollout: "[[prior]]"`)
    TF('ff-on', links('depends-on', ['ff-ready']))
    const sc = spawnSync('python3', [SCAN, '--vault', VF, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
    assert.equal(sc.status, 0, sc.stderr)
    write(path.join(S, `scan-${name}.json`), sc.stdout.replaceAll(VF, 'VF'))
    return path.join(S, `scan-${name}.json`)
  }
  const stale = (confidence) => ({ drop: { reason: 'stale', confidence, why: 'the page is gone' } })
  const grades = gradesFile('filed', { project: 'Ff', tasks: [
    G('ff-ready', 'Ready', 'serial'), G('ff-undated', 'Ready', 'serial'), G('ff-on', 'Ready', 'serial'), G('ff-carried', 'Ready', 'serial'),
    G('ff-drop', 'Drop', 'serial', stale('high')), G('ff-meh', 'Drop', 'serial', stale('low')), G('ff-orient', 'Orient', 'serial'),
    G('ff-grill', 'Grill', 'serial', { decisions: [D('Schema?', 'flat', ['flat', 'nested']), D('Cache?', 'none', ['none', 'lru'])] })] })
  const rank = (name, mark) => ok(py(['rank', '--scan', scanOf(name, mark), '--vault', path.join(S, name), '--today', TODAY,
    '--superseding', 'prior', '--grades', grades]))
  const j = rank('vf-his', '\nfiled_by: lachy')
  fieldsHold(j)
  const t = (slug) => row(j, slug)

  const ask = t('ff-ready')
  assert.deepEqual([ask.grade, ask.agentGrade, ask.raised, ask.decisions.length],
    ['One call', 'Ready', [{ from: 'Ready', to: 'One call', why: 'filed' }], 1])
  const d = ask.decisions[0]
  assert.deepEqual([d.question, d.recommendation, d.options, d.confidence, d.filed], ['Take this task up now?', 'Take it up now',
    ['Take it up now', "Not now: it stays in its project's list"], 'medium', '2026-10-15'])
  assert.ok(d.why && d.goal && d.stakes.length === 2)
  assert.ok(j.decisions.some((x) => x.slug === 'ff-ready' && x.round === 'one-call'), 'it is asked in the One-call round')
  assert.deepEqual(t('ff-on').blockedBy, [{ slug: 'ff-ready', why: 'One call' }], 'a task that needs it waits on his yes')
  assert.equal(t('ff-undated').decisions[0].filed, '', 'no captured date reads as none')

  assert.deepEqual(j.drop, [], 'a confident Drop of his is never dropped unseen')
  assert.deepEqual([t('ff-drop').grade, t('ff-drop').raised], ['One call', [{ from: 'Drop', to: 'One call', why: 'doubt' }]])
  const gone = t('ff-drop').decisions[0]
  assert.deepEqual([gone.question, gone.recommendation, gone.filed], ['Drop this task? It looks stale: the page is gone', 'Drop it', '2026-10-15'])
  assert.equal(t('ff-meh').decisions[0].filed, '2026-10-15', 'a Drop already doubted says it too')

  assert.deepEqual([t('ff-grill').grade, t('ff-grill').raised, t('ff-grill').decisions.map((x) => [x.question, x.filed])],
    ['Grill', [], [['Schema?', '2026-10-15'], ['Cache?', '2026-10-15']]], 'a Grill keeps its grade and its questions')
  assert.deepEqual([t('ff-orient').grade, t('ff-orient').raised, t('ff-orient').decisions], ['Orient', [], []])
  assert.deepEqual([t('ff-carried').grade, t('ff-carried').raised, t('ff-carried').decisions], ['Ready', [], []],
    'a queued task carried on a supersede has his yes already')

  assert.deepEqual(rank('vf-audit', '\nfiled_by: seat-audit'), rank('vf-none', ''), 'another value is no marker')
  assert.equal(row(rank('vf-caps', '\nfiled_by: "Lachy"'), 'ff-ready').grade, 'One call', 'quotes and case are dropped')
})
