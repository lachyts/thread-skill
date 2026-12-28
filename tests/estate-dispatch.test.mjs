// skills/_shared/scripts/estate-dispatch.py — the estate pass's deterministic half after the ranker (ADR 0041;
// CONTEXT.md **Decision round**, **Dispatch plan**; skills/orient-all/SKILL.md is its one caller). Every case runs the
// shipped script under one temp dir S: the fixture vault V, a fake HOME, and the grades files the grading agents
// would return, written by hand. The scan is the real one (`estate-scan.py --vault V --today 2026-10-20 --deadline 0`,
// which starts no subprocess, so every rollout summary is null and every repo check unchecked); the rollout summaries,
// one blocker and two clones' rolloutRoot are injected into a copy of its JSON, as the status probes and repo checks
// would have found them. The rank is the real `estate-rank.py rank` over that copy. Both run once and are shared.
// The notes three schedule forks would have written are added to V after the scan, as they land after it in a real
// pass. record writes only copies of V, and log (D16) only its own events dirs under S. D15c is an orient item's folder
// (p66-1), over a vault VO and a HOME of its own. D17-D21 are schedule's
// Pre-flight (schedule § 1.5, ADR 0047), over a vault of their own, VF; D22 is the question gate's (ADR 0054) over VF
// with a second grades file: his decisions asked in the Framing, the rest written as Decided for you. D25 is the
// Pre-flight's gate ahead (p56-2): `preflight --ask-gates` reads a gated task's note through
// skills/_shared/scripts/gated_inputs.py's sweep, over a vault of its own. D26-D28 are the Drop grade's (p50-3, ADR 0077):
// the `drop` verb, preflight's drop and dropped routes, and rounds, plan and log over Drops, over a vault of their own,
// VDR, each write on its own fresh copy. D30 is the Pre-flight's hands-on step (p67-2): `preflight --hands-on`, over a
// vault of its own, VH. D32 is the credential a note declares (p79-1): `preflight` reads it on every call through
// gated_inputs.py's open_credentials, over a vault of its own, VC. D31 is a fork that rests on a probe (p68-1, ADR 0047's 2026-12-16 amendment): preflight, rounds,
// plan and log over a vault of its own, VQ, and two copies of it.
// D33 is a pick the brief hands him (p79-2, ADR 0047's 2026-12-28 amendment): preflight and log over a vault of its own,
// VK. D34 pins the shapes estate-rank.py copies to read his answers.
// D35 and D36 are a task he filed (p83-1, Chorus ADR 0129 rulings 27 to 30), over a vault of their own, VY: what
// preflight, rounds and plan do with one, then the `place` and `drop` writes, each on its own fresh copy.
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
const PYCACHE = ['_shared', 'execute'].map((d) => path.join(root, 'skills', d, 'scripts', '__pycache__'))
const pycache = () => PYCACHE.map((d) => { try { return fs.statSync(d).mtimeMs } catch { return null } })
const PYCACHE_BEFORE = pycache()

const DISPATCH = path.join(root, 'skills', '_shared', 'scripts', 'estate-dispatch.py')
const RANK = path.join(root, 'skills', '_shared', 'scripts', 'estate-rank.py')
const SCAN = path.join(root, 'skills', '_shared', 'scripts', 'estate-scan.py')
const RR = path.join(root, 'skills', 'execute', 'scripts', 'reconcile-rollout.py')
const TODAY = '2026-10-20'

// The estate-rank suite's base env: git's repo-local names scrubbed, the real user base pinned (a `pip install --user`
// PyYAML resolves under HOME, which every run swaps), HOME, the events dir and the Leg lock dir inside S.
const drop = spawnSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
const base = { ...process.env }
for (const name of drop) delete base[name]
base.PYTHONUSERBASE ??= spawnSync('python3', ['-c', 'import site; print(site.getuserbase())'], { encoding: 'utf8' }).stdout.trim()

const S = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'estate-dispatch-')))
after(() => fs.rmSync(S, { recursive: true, force: true }))
const HOME = path.join(S, 'home')
fs.mkdirSync(HOME, { recursive: true })
const env = { ...base }
for (const name of ['CLAUDE_PLUGIN_ROOT', 'PYTHONDONTWRITEBYTECODE']) delete env[name]
Object.assign(env, { HOME, THREAD_EVENTS_DIR: process.env.THREAD_TEST_EVENTS_DIR || path.join(S, 'events'),
  THREAD_LEG_LOCK_DIR: path.join(S, 'leg-locks') })

const mkdir = (p) => fs.mkdirSync(p, { recursive: true })
const write = (p, text) => { mkdir(path.dirname(p)); fs.writeFileSync(p, text) }
const once = (fn) => { let v; return () => (v ??= fn()) }
const ROOT = (name) => path.join(HOME, 'repos', name)

// ---- Vault V -------------------------------------------------------------------------------------------------
const V = path.join(S, 'v')
const TASKS = path.join(V, 'Work', 'Tasks')
const fm = (lines, body = '\n# Note\n') => `---\n${lines}\n---\n${body}`
const P = (name, status, rest = '') =>
  write(path.join(V, 'Work', 'Projects', `${name}.md`), fm(`tags:\n  - project${status ? `\nstatus: ${status}` : ''}${rest}`))
const repos = (...names) => `\nrepos:${names.map((n) => `\n  - ~/repos/${n}`).join('')}`
const links = (key, list) => (list.length ? `\n${key}:${list.map((l) => `\n  - "[[${l}]]"`).join('')}` : '')
const T = (slug, status, projects, rest = '', body = '') => write(path.join(TASKS, `${slug}.md`),
  fm(`tags:\n  - task\nstatus: ${status}${links('projects', projects)}${rest}`, `\n# Task ${slug}\n${body}`))

P('Crown', 'crowned', `\ncrowned: 2026-10-01${repos('crown')}`)
P('Act', 'active', `\narea: "[[Tools]]"${repos('shared')}`)
P('Shared', 'active', repos('shared'))
P('Mira', 'active', repos('mira'))
P('Mirb', 'active', repos('mirb'))
P('Two', 'active', repos('two-a', 'two-b'))
P('Dup One', 'active', repos('dup1'))
P('dup-one', 'active', repos('dup1'))
P("Lachy's Tools", 'active', repos('lt1'))
P('Lachys Tools', 'active', repos('lt2'))
P('Café', 'active', repos('cafe1'))
P('Cafe', 'active', repos('cafe2'))
P('Ser', 'active')
P('Ser2', 'active')
P('Blk', 'active', repos('blk'))
P('NoRepo', 'active')
P('ParkA', 'parked', repos('parka'))
P('Holds', 'active')
P('Lab', 'active')
P('Grl', 'active')
P('Sess', 'active')
P('Bo', 'queued')
P('Rec', 'active')
P('Deps', 'active', repos('deps'))
P('Chain', 'active', repos('chain'))

for (const s of ['crown-a', 'crown-b']) T(s, 'open', ['Crown'])
T('act-a', 'open', ['Act'])
T('act-call', 'open', ['Act'])
T('act-dep', 'open', ['Act'], links('depends-on', ['act-call']))
T('act-orient', 'open', ['Act'])
T('act-held', 'open', ['Act'], links('depends-on', ['act-orient']))
T('act-on-park', 'open', ['Act'], links('depends-on', ['pa-ready']))
T('act-cyc-a', 'open', ['Act'], links('depends-on', ['act-cyc-b']))
T('act-cyc-b', 'open', ['Act'], links('depends-on', ['act-cyc-a']))
T('shared-a', 'open', ['Shared'])
T('mira-a', 'open', ['Mira'])
T('mirb-a', 'open', ['Mirb'])
for (const s of ['two-a1', 'two-b1', 'two-none']) T(s, 'open', ['Two'])
T('dup1-a', 'open', ['Dup One'])
T('dup2-a', 'open', ['dup-one'])
T('lt1-a', 'open', ["Lachy's Tools"])
T('lt2-a', 'open', ['Lachys Tools'])
T('cafe1-a', 'open', ['Café'])
T('cafe2-a', 'open', ['Cafe'])
for (const s of ['ser-a', 'ser-b']) T(s, 'open', ['Ser'])
T('ser2-a', 'open', ['Ser2'])
T('blk-a', 'open', ['Blk'])
T('nr-a', 'open', ['NoRepo'])
T('pa-ready', 'open', ['ParkA'])
T('pa-call', 'open', ['ParkA'])
T('pa-held', 'open', ['ParkA'], links('depends-on', ['act-orient']))
T('oc-orient', 'open', ['Holds'], links('depends-on', ['act-orient']))
T('rdy-mid', 'open', ['Holds'], links('depends-on', ['act-orient']))
T('oc-chain', 'open', ['Holds'], links('depends-on', ['rdy-mid']))
T('oc-on-call', 'open', ['Holds'], links('depends-on', ['act-call']))
const LAB = Array.from({ length: 30 }, (_, i) => `lab-${String(i + 1).padStart(2, '0')}`)
for (const s of LAB) T(s, 'open', ['Lab'])
for (const s of ['grl-a', 'grl-b']) T(s, 'open', ['Grl'])
T('sess-a', 'open', ['Sess'])
T('bo-orient', 'open', ['Bo'])
// Ready work on a dependency the ranker lets pass (Ready, unheld) but no scheduled run will hold: the same-root waiter's
// task (dup-one's: Dup One, of one projectSlug, takes the root), a blocked run's, session-lane work; and, held in turn,
// work on one of them. Act's task on Shared's is scheduled: Shared, another project on Act's root, goes after it.
T('act-on-dup', 'open', ['Act'], links('depends-on', ['dup2-a']))
T('act-on-shared', 'open', ['Act'], links('depends-on', ['shared-a']))
T('deps-blk', 'open', ['Deps'], links('depends-on', ['blk-a']))
T('deps-sess', 'open', ['Deps'], links('depends-on', ['sess-a']))
T('chain-a', 'open', ['Chain'], links('depends-on', ['deps-blk']))
// Dependencies outside the scan, for rank copies to name: reconcile-rollout's _dep_status holds a row until its
// dependency lands, so a dropped note, an archived open one (by tag or by folder) or a link to no note never frees it; a
// done note and a tombstone folded into a done unit hold nothing; a tombstone folded into an open unit holds as that unit.
T('gone-dropped', 'dropped', ['Rec'])
write(path.join(TASKS, 'gone-archived.md'), fm('tags:\n  - task\n  - archived\nstatus: open\nprojects:\n  - "[[Rec]]"'))
write(path.join(TASKS, 'Archive', 'gone-shelved.md'), fm('tags:\n  - task\nstatus: open\nprojects:\n  - "[[Rec]]"'))
T('tomb-open', 'merged', ['Rec'], '\nmerged_into: "[[dup2-a]]"')
T('tomb-done', 'merged', ['Rec'], '\nmerged_into: "[[rec-done]]"')

// The record cases' tasks (ungraded: an ungraded task holds nothing it does not block).
const END = '- 2026-10-19T10:00:00Z orient end: run 1, job 2, partial: fork for Lachy: Keep v3 or v4; evidence: x.py:3; ' +
  'fork for Lachy: Cache size; evidence: y.py:9'
T('rec-new', 'open', ['Rec'])
T('rec-ext', 'open', ['Rec'], '', `\n## Decisions (asked ahead ${TODAY})\n\n- Older? → yes (asked at /thread:schedule; recommended: yes)\n\n## Integration log\n\n- a line\n`)
T('rec-fork', 'open', ['Rec'], '', `\n## Notes\n\n${END}\n\n## Plan\n\nSteps.\n`)
T('rec-done', 'done', ['Rec'])
T('rec-inprog', 'in_progress', ['Rec'])
T('rec-inprog2', 'in-progress', ['Rec'])
T('rec-review', 'review', ['Rec'])
T('rec-live', 'open', ['Rec'], '\nrollout: "[[clean-rollout-2026-10-19]]"')
T('rec-arch', 'open', ['Rec'], '\nrollout: "[[arch-rollout-2026-10-01]]"')
write(path.join(TASKS, 'rec-nonl.md'), fm('tags:\n  - task\nstatus: open\nprojects:\n  - "[[Rec]]"', '\n# Task rec-nonl'))
write(path.join(TASKS, 'Archive', 'Rollouts', 'arch-rollout-2026-10-01.md'),
  fm('tags:\n  - rollout\nstatus: done\nprotocol_version: 5'))

// The gate-pending tasks, each in its rollout. gate-two's section holds two gates and a sub-bullet under the first.
const GATE_TWO = '- spend: a paid image API — cap 50 USD\n  - 10 runs at 5 USD each\n- credential: the deploy token'
const BOUNCE = 'bounced by the plan judge (ADR 0038): the cap is not one priceable total.\n\n- spend: images — every push'
const gate = (slug, rollout, body) => T(slug, 'gate-pending', ['Crown'], `\nrollout: "[[${rollout}]]"`,
  `\n## Gated inputs (awaiting sign-off)\n\n${body}\n`)
gate('gate-two', 'live-rollout-2026-10-19', GATE_TWO)
T('gate-bounced', 'gate-pending', ['Crown'], '\nrollout: "[[live-rollout-2026-10-19]]"',
  `\n## Gated inputs (awaiting sign-off)\n\n- spend: images — cap 20 USD\n\n## Gate bounce (awaiting sign-off)\n\n${BOUNCE}\n`)
T('gate-needs', 'gate-pending', ['Crown'], '\nrollout: "[[live-rollout-2026-10-19]]"',
  '\n## Gated inputs (awaiting sign-off)\n\n- spend: x — cap 5 USD\n\n## Needs you\n\nWhich card?\n')
gate('gate-so', 'signoff-rollout-2026-10-19', '- irreversible: publish the post')
gate('gate-paused', 'paused-rollout-2026-10-19', '- spend: y — cap 5 USD')
gate('gate-drain', 'drain-rollout-2026-10-19', '- spend: z — cap 5 USD')
gate('gate-unread', 'unread-rollout-2026-10-19', '- spend: w — cap 5 USD')

// The live rollouts, one per hold, and a clean one.
function RO(slug, rest = '', body = `\nProject root: \`${path.join(S, `root-${slug.split('-')[0]}`)}\`\n`) {
  const version = rest.includes('protocol_version:') ? '' : '\nprotocol_version: 5'
  write(path.join(TASKS, `${slug}.md`),
    fm(`tags:\n  - rollout\nstatus: open${version}${rest}\nprojects:\n  - "[[Crown]]"`, `\n# Rollout ${slug}\n${body}`))
}
RO('clean-rollout-2026-10-19')
RO('paused-rollout-2026-10-19', '\npaused: 2026-10-19T10:00+11:00')
RO('signoff-rollout-2026-10-19', '\npaused: 2026-10-19T10:00+11:00\npaused_for: sign-off')
RO('drain-rollout-2026-10-19', '\npause_requested: true')
RO('live-rollout-2026-10-19')
RO('stamped-rollout-2026-10-19', '\nstart: unattended')
RO('sup-rollout-2026-10-18', '\nsuperseded_by: "[[gone-rollout-2026-10-19]]"')
RO('lin-rollout-2026-10-17')
RO('v4-rollout-2026-10-19', '\nprotocol_version: 4\nsupersedes: "[[lin-rollout-2026-10-17]]"')
RO('inc-rollout-2026-10-19')
RO('ser-rollout-2026-10-19', '\nshape: serial', '\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n')
RO('unread-rollout-2026-10-19')
// An owner tag on the live rollout's running task.
T('live-running', 'in_progress', ['Crown'], '\nrollout: "[[live-rollout-2026-10-19]]"\nowner: lead-abc12345')

// ---- The scan, once, and its injected copy ---------------------------------------------------------------------
const scanRun = spawnSync('python3', [SCAN, '--vault', V, '--today', TODAY, '--deadline', '0'],
  { encoding: 'utf8', cwd: S, env, timeout: 60000 })
let RAW = null
try { RAW = JSON.parse(scanRun.stdout) } catch { /* the first case names it */ }
const COUNTS = (o = {}) => ({ merged: 0, running: 0, integrating: 0, awaitingIntegration: 0, queued: 1, setAside: 0,
  setAsideAtIntegration: 0, folded: 0, other: 0, total: 1, ...o })
const SUM = (o = {}) => ({ rolloutStatus: 'open', paused: null, pause_requested: false, pausedFor: null, incomplete: null,
  ceiling: 4, ceilingError: null, counts: COUNTS(), progress: '0/1 merged', gitEnvHold: 0, setAside: [], running: [],
  awaitingIntegration: [], pendingSignOffs: [], awaitingSignOff: false, ...o })
const aside = (slug, extra = {}) => ({ slug, status: 'gate-pending', setAsideAt: 'gate', ...extra })
const PAUSE = '2026-10-19T10:00+11:00'
const SUMMARIES = {
  'clean-rollout-2026-10-19': SUM(),
  'paused-rollout-2026-10-19': SUM({ paused: PAUSE, setAside: [aside('gate-paused')], pendingSignOffs: ['gate-paused'] }),
  'signoff-rollout-2026-10-19': SUM({ paused: PAUSE, pausedFor: 'sign-off', awaitingSignOff: true,
    setAside: [aside('gate-so')], pendingSignOffs: ['gate-so'] }),
  'drain-rollout-2026-10-19': SUM({ pause_requested: true, setAside: [aside('gate-drain')], pendingSignOffs: ['gate-drain'] }),
  'live-rollout-2026-10-19': SUM({ counts: COUNTS({ running: 1, total: 4 }), running: ['live-running'],
    setAside: [aside('gate-two'), aside('gate-bounced'), aside('gate-needs', { needsHuman: 'Which card?' })],
    pendingSignOffs: ['gate-two', 'gate-bounced', 'gate-needs'] }),
  'stamped-rollout-2026-10-19': SUM(),
  'sup-rollout-2026-10-18': SUM(),
  'lin-rollout-2026-10-17': SUM(),
  'v4-rollout-2026-10-19': SUM(),
  'inc-rollout-2026-10-19': SUM({ incomplete: 'a queued task names no rollout' }),
  'ser-rollout-2026-10-19': SUM(),
}
const BLOCKER = [{ check: 'landing-register', why: 'listed fixture/blk: a fixture listing' }]
const CLONE = path.join(S, 'clone')
function injected(raw) {
  const s = structuredClone(raw)
  for (const r of s.rollouts) if (r.slug in SUMMARIES) { r.summary = SUMMARIES[r.slug]; r.error = null }
  s.rollouts.find((r) => r.slug === 'live-rollout-2026-10-19').waitsOn = [{ task: 'live-running', dependency: 'far-x', project: 'Far' }]
  for (const r of s.repos) {
    if (r.path === ROOT('blk')) r.blockers = BLOCKER
    if (r.path === ROOT('mira') || r.path === ROOT('mirb')) r.rolloutRoot = CLONE
  }
  return s
}
const SCAN_FILE = path.join(S, 'scan.json')
if (RAW) write(SCAN_FILE, JSON.stringify(injected(RAW)))
const scanned = () => { assert.equal(scanRun.status, 0, scanRun.stderr); assert.ok(RAW, 'the scan printed JSON'); return injected(RAW) }

// ---- The grades, and the rank, once ----------------------------------------------------------------------------
const LONG60 = 'Keep the flat-file store and migrate it in a second pass now'
const REC40 = 'Ship the lab rig on the old firmware now'
// No question a script builds asks for his Note, or trails a space where that line was (ADR 0054's 2026-12-28 amendment).
const noClosing = (text) => assert.ok(!/what would make/i.test(text) && text === text.trimEnd(), text)
// The orient prompt's last line for a project ticked on the pick list (ADR 0061): a big project's (PICK_LINE, its
// counts), and a small project's (PICK_LINE_SMALL), ticked for its Orient tasks alone.
const PICKED = (counts) => `Ticked on orient-all's pick list on ${TODAY} (${counts}): this project keeps its own session, so its ` +
  'One calls and Grills are asked here and its rollout is scheduled here.'
const PICKED_SMALL = (orient) => `Ticked on orient-all's pick list on ${TODAY} for its ${orient}.`
// A small project's orient prompt line for the sign-offs the pass's own round asks on its rollouts (ROUND_LINE, p71-5).
const ROUND_ASKS = (gates) => `orient-all's own round asks the sign-offs of ${gates.map((g) => `[[${g}]]`).join(', ')} this pass; ` +
  'leave those to it.'
// An opened big project's orient prompt line for the repair that asks a live rollout's pending sign-offs
// (SIGN_OFF_LINE), and for any other repair the pass starts on a rollout of its project (REPAIR_LINE, p71-5).
const ASKS = (rollout, gates) => `orient-all is starting /thread:repair [[${rollout}]] beside this session, which asks its pending ` +
  `sign-offs (${gates.map((g) => `[[${g}]]`).join(', ')}) and that rollout's other stops; leave them to it.`
const REPAIRS = (rollout) => `orient-all is starting /thread:repair [[${rollout}]] beside this session, which asks that ` +
  "rollout's stops; leave them to it."
assert.equal(LONG60.length, 60)
assert.equal(REC40.length, 40)
const D = (question, recommendation, options, extra = {}) =>
  ({ question, recommendation, options, confidence: 'high', why: 'fixture: src/x.py:12', ...extra })
const one = (q = 'Which way?') => [D(q, 'left', ['left', 'right'])]
const G = (slug, grade, shape, extra = {}) => ({ slug, grade, shape, size: 'S', why: `fixture grade for ${slug}`, ...extra })
const R = (slug, shape = 'parallel', extra = {}) => G(slug, 'Ready', shape, extra)
const GRADES = {
  Crown: [R('crown-a'), R('crown-b')],
  Act: [R('act-a', 'parallel', { size: 'M' }),
    G('act-call', 'One call', 'parallel', { decisions: [D('Which store?', 'sqlite', ['sqlite', LONG60], { fork: 'Store choice' })] }),
    R('act-dep'), G('act-orient', 'Orient', 'serial'), R('act-held'), R('act-on-park'), R('act-cyc-a'), R('act-cyc-b'),
    R('act-on-shared'), R('act-on-dup')],
  Shared: [R('shared-a')],
  Mira: [R('mira-a')],
  Mirb: [R('mirb-a')],
  Two: [R('two-a1', 'parallel', { repo: '~/repos/two-a' }), R('two-b1', 'parallel', { repo: '~/repos/two-b' }), R('two-none')],
  'Dup One': [R('dup1-a')],
  'dup-one': [R('dup2-a')],
  "Lachy's Tools": [R('lt1-a')],
  'Lachys Tools': [R('lt2-a')],
  'Café': [R('cafe1-a')],
  Cafe: [R('cafe2-a')],
  Ser: [R('ser-a', 'serial'), R('ser-b', 'serial')],
  Ser2: [R('ser2-a', 'serial')],
  Blk: [R('blk-a')],
  NoRepo: [R('nr-a')],
  ParkA: [R('pa-ready'), G('pa-call', 'One call', 'parallel', { decisions: one() }), R('pa-held')],
  Holds: [G('oc-orient', 'One call', 'serial', { decisions: one() }), R('rdy-mid', 'serial'),
    G('oc-chain', 'One call', 'serial', { decisions: one() }), G('oc-on-call', 'One call', 'serial', { decisions: one() })],
  Lab: LAB.map((s) => G(s, 'One call', 'serial', { decisions: s === 'lab-01' ? [D('Firmware?', REC40, [REC40, 'Wait'])] : one(`${s}?`) })),
  Grl: [G('grl-a', 'Grill', 'serial', { decisions: [D('Schema?', 'flat', ['flat', 'nested']), D('Cache?', 'none', ['none', 'lru'])] }),
    G('grl-b', 'Grill', 'serial', { decisions: [D('Keep v3 or v4?', 'v4', ['v4', 'v3'], { fork: 'Keep v3 or v4' }), D('Size?', 'small', ['small', 'large'])] })],
  Sess: [R('sess-a', 'session')],
  Bo: [G('bo-orient', 'Orient', 'serial')],
  Deps: [R('deps-blk'), R('deps-sess')],
  Chain: [R('chain-a')],
}
const GRADE_FILES = Object.entries(GRADES).map(([project, tasks], i) => {
  const p = path.join(S, 'grades', `grades-${String(i).padStart(2, '0')}.json`)
  write(p, JSON.stringify({ project, tasks }, null, 2) + '\n')
  return p
})
const RANK_FILE = path.join(S, 'rank.json')
const rankRun = RAW ? spawnSync('python3', [RANK, 'rank', '--scan', SCAN_FILE, '--today', TODAY,
  ...GRADE_FILES.flatMap((f) => ['--grades', f])], { encoding: 'utf8', cwd: S, env, timeout: 60000 }) : null
if (rankRun?.status === 0) write(RANK_FILE, rankRun.stdout)
let RANKED = null
try { RANKED = JSON.parse(rankRun?.stdout) } catch { /* the first case names it */ }
const ranked = () => { scanned(); assert.equal(rankRun.status, 0, rankRun.stderr); assert.ok(RANKED, 'the rank printed JSON'); return RANKED }

// ---- The notes three schedule forks wrote, after the scan ---------------------------------------------------
const W1 = path.join(S, 'w1')
const W2 = path.join(S, 'w2')
const WROTE_PAR = path.join(TASKS, 'wrote-par-rollout-2026-10-20.md')
const WROTE_SER = path.join(TASKS, 'wrote-ser-rollout-2026-10-20.md')
const WROTE_CX = path.join(TASKS, 'wrote-cx-rollout-2026-10-20.md')
const QUEUE = (alias, folder) => `\n## Queue\n\n| # | Task | Launch | Surfaces |\n|---|---|---|---|\n` +
  `| 1 | [[ser-a\\|a]] | \`${alias}\` from \`${folder}\` | \`repo:x\` |\n| 2 | [[ser-b\\|b]] | \`${alias}\` from \`${folder}\` | |\n`
write(WROTE_PAR, fm('tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[Act]]"',
  `\n# Rollout\n\nProject root: \`${path.join(S, 'root-act')}\`\n`))
write(WROTE_SER, fm('tags:\n  - rollout\nstatus: open\nshape: serial\nprotocol_version: 5\nprojects:\n  - "[[Ser]]"', QUEUE('cc-thread', W1)))
write(WROTE_CX, fm('tags:\n  - rollout\nstatus: open\nshape: serial\nprotocol_version: 5\nprojects:\n  - "[[Ser2]]"', QUEUE('cx-ops', W2)))

// ---- Running it ------------------------------------------------------------------------------------------------
function py(args, extra = {}) {
  const r = spawnSync('python3', [DISPATCH, ...args], { encoding: 'utf8', cwd: S, env: { ...env, ...extra }, timeout: 60000,
    stdio: ['ignore', 'pipe', 'pipe'] })
  let json = null
  try { json = JSON.parse(r.stdout) } catch { /* left null: the case's own assertion names it */ }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json }
}
const ok = (run) => { assert.equal(run.status, 0, run.stderr); assert.ok(run.json, `no JSON on stdout: ${run.stdout.slice(0, 300)}`); return run.json }
const refusal = (run, re, code = 2) => {
  assert.equal(run.status, code, `${run.stderr}${run.stdout}`)
  assert.equal(run.stdout, '')
  const lines = run.stderr.split('\n').filter(Boolean)
  assert.equal(lines.length, 1, run.stderr)
  assert.match(lines[0], /^estate-dispatch: /)
  if (re) assert.match(lines[0], re)
}
const keep = (name, text) => { const p = path.join(S, 'out', name); write(p, text); return p }
const rounds = (budget, more = []) => { ranked(); return py(['rounds', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--budget', String(budget), ...more]) }
const R30 = once(() => rounds(30))
const R60 = once(() => rounds(60))
const plan = (more = []) => { ranked(); return py(['plan', '--rank', RANK_FILE, '--scan', SCAN_FILE, ...more]) }
const PLAN = once(() => plan())
const planFile = (name, run) => keep(`${name}.json`, ok(run) && run.stdout)
const PLAN_FILE = once(() => planFile('plan', PLAN()))
const SIGNED_FILE = once(() => planFile('plan-signed', plan(['--signed', 'gate-so'])))
const sessions = (planPath, more = []) => py(['sessions', '--plan', planPath, ...more])
const entryOf = (j, run) => { const e = j.schedule.find((x) => x.run === run); assert.ok(e, `a schedule entry ${run}: ${j.schedule.map((x) => x.run).join(', ')}`); return e }
const waitOf = (j, run) => { const e = j.waiting.find((x) => x.run === run); assert.ok(e, `a waiting run ${run}: ${j.waiting.map((x) => x.run).join(', ')}`); return e }
const rolloutOf = (j, slug) => { const r = j.rollouts.find((x) => x.slug === slug); assert.ok(r, slug); return r }
const runId = (project, shape, rootName) => `${project}/${shape}/${rootName ? ROOT(rootName) : '-'}`
// Every plan the suite reads, with the rank it was planned from, for D8b's invariants.
const allPlans = []
const tracked = (run, rk = null) => { const j = ok(run); allPlans.push({ j, rk }); return j }
// A rank copy with some tasks' dependsOn[] replaced, planned (the ranker's own holds are left as they were).
function planWith(name, deps, more = []) {
  const rk = structuredClone(ranked())
  for (const [slug, list] of Object.entries(deps)) rk.tasks.find((t) => t.slug === slug).dependsOn = list.map((d) => `[[${d}]]`)
  return { rk, j: tracked(py(['plan', '--rank', keep(`rank-${name}.json`, JSON.stringify(rk)), '--scan', SCAN_FILE, ...more]), rk) }
}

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
const BEFORE = snap(V)
const copyVault = (name) => {
  const d = path.join(S, 'copies', name)
  fs.rmSync(d, { recursive: true, force: true })
  mkdir(path.dirname(d))
  fs.cpSync(V, d, { recursive: true })
  return d
}

// ---- D1. slices --------------------------------------------------------------------------------------------------
test('D1. slices: one file per home with its rows and repos; skipped tasks absent; an existing file is exit 2', () => {
  scanned()
  const dir = path.join(S, 'slices')
  const j = ok(py(['slices', '--scan', SCAN_FILE, '--dir', dir]))
  const files = fs.readdirSync(dir).sort()
  assert.equal(files.length, j.homes.length)
  assert.deepEqual(j.homes.map((h) => path.basename(h.file)), files)
  for (const [i, f] of files.entries()) assert.match(f, new RegExp(`^${String(i + 1).padStart(2, '0')}-[a-z0-9-]+\\.json$`))
  const crown = JSON.parse(fs.readFileSync(j.homes.find((h) => h.project === 'Crown').file, 'utf8'))
  assert.equal(crown.project.name, 'Crown')
  assert.equal(crown.today, TODAY)
  assert.deepEqual(crown.tasks.map((t) => t.slug), ['crown-a', 'crown-b'])
  assert.deepEqual(crown.repos.map((r) => r.path), [ROOT('crown')])
  const all = j.homes.flatMap((h) => h.tasks)
  for (const s of ['gate-two', 'rec-inprog', 'rec-review', 'rec-live', 'live-running']) assert.ok(!all.includes(s), `${s} is not gradeable`)
  assert.ok(all.includes('rec-arch'), 'a task whose rollout is archived is gradeable')
  assert.equal(j.gradeable, all.length)
  assert.ok(j.skipped >= 5)
  assert.ok(j.homes.some((h) => h.project === 'Dup One') && j.homes.some((h) => h.project === 'dup-one'))
  assert.equal(new Set(files).size, files.length, 'same-slug names get distinct files')
  const held = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]))
  refusal(py(['slices', '--scan', SCAN_FILE, '--dir', dir]), /already holds/)
  assert.deepEqual(Object.fromEntries(fs.readdirSync(dir).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')])), held)
})

// ---- D1b. slices: the agent cap (p50-2) ----------------------------------------------------------------------------
test('D1b. slices fits the grading agents under the agent cap: big slices alone, every slice once, a grading floor', () => {
  // The first message, on the plain function: [sizes, cap, rollouts] -> [slice indexes per agent, status agents started].
  // The status agents take at most cap // 2 of it, so a busy estate (rollouts >= cap - 1) still grades on half the cap.
  const FIT = [
    [[9, 1, 1, 1, 1, 1], 2, 0, [[[0], [1, 2, 3, 4, 5]], 0]],
    [[1, 5, 1, 4, 1], 2, 0, [[[0, 3, 4], [1, 2]], 0]],
    [[2, 2, 2], 5, 1, [[[0], [1], [2]], 1]],
    [[2, 2], 6, 5, [[[0], [1]], 4]],
    [[1, 1, 1, 1, 1, 1], 4, 3, [[[0, 2, 4], [1, 3, 5]], 2]],
    [[3, 1, 2], 1, 5, [[[0, 1, 2]], 0]],
  ]
  const PYG = 'import importlib.util, json, sys\nsys.dont_write_bytecode = True\n' +
    's = importlib.util.spec_from_file_location("d", sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)\n' +
    'print(json.dumps([m.fit_agents(*c) for c in json.loads(sys.argv[2])]))'
  const g = spawnSync('python3', ['-c', PYG, DISPATCH, JSON.stringify(FIT.map((c) => c.slice(0, 3)))], { encoding: 'utf8', env })
  assert.equal(g.status, 0, g.stderr)
  assert.deepEqual(JSON.parse(g.stdout), FIT.map((c) => c[3]))

  // The verb: the cap from --cap, else the env, else 20, and the fixture's 12 rollouts and 25 slices through it.
  const R = scanned().rollouts.length
  const sl = (name, args, extra = {}) => ok(py(['slices', '--scan', SCAN_FILE, '--dir', path.join(S, 'cap', name), ...args],
    { CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '', ...extra }))
  const wide = sl('wide', ['--cap', String(R + 99)])
  const files = wide.homes.map((h) => h.file)
  assert.deepEqual([R, files.length], [12, 25], 'the rows below are counted for 12 rollouts and 25 slices')
  assert.deepEqual(wide.agents, wide.homes.map((h) => ({ files: [h.file], tasks: h.tasks.length })), 'room for all: one each')
  assert.deepEqual(wide.status, { start: R, later: 0 })
  for (const [name, args, extra, cap, agents, start] of [
    ['tight', ['--cap', '4'], {}, 4, 2, 2],
    ['env', [], { CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '13' }, 13, 7, 6],
    ['default', [], {}, 20, 10, 10],
    ['bad-env', [], { CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '²' }, 20, 10, 10],
    ['full', ['--cap', '1'], {}, 1, 1, 0],
  ]) {
    const j = sl(name, args, extra)
    assert.equal(j.cap, cap, name)
    assert.equal(j.agents.length, agents, name)
    assert.deepEqual(j.status, { start, later: R - start }, name)
    const at = (f) => path.basename(f)
    assert.deepEqual(j.agents.flatMap((a) => a.files).map(at).sort(), files.map(at).sort(), `${name}: every slice once`)
  }
  for (const bad of ['0', '²']) {
    const dir = path.join(S, 'cap', `bad-${bad}`)
    refusal(py(['slices', '--scan', SCAN_FILE, '--dir', dir, '--cap', bad]), new RegExp(`--cap ${bad}: not a positive whole number`))
    assert.ok(!fs.existsSync(dir), `a bad --cap ${bad} writes nothing`)
  }
})

// ---- D2. rounds: sign-offs -----------------------------------------------------------------------------------------
test('D2. rounds: sign-offs asked under no pause and the sign-off pause only; gates raw and as approve-gates signs them', () => {
  const j = ok(R30())
  const so = Object.fromEntries(j.signOffs.map((x) => [x.slug, x]))
  assert.deepEqual(j.signOffs.filter((x) => x.ask).map((x) => x.slug).sort(), ['gate-bounced', 'gate-so', 'gate-two'])
  assert.deepEqual([so['gate-paused'].why, so['gate-drain'].why, so['gate-needs'].why, so['gate-unread'].why],
    ['paused', 'draining', 'needs you', 'status unread'])
  for (const s of ['gate-paused', 'gate-drain', 'gate-needs', 'gate-unread']) assert.equal(so[s].ask, false, s)
  assert.equal(so['gate-unread'].rollout, 'unread-rollout-2026-10-19', 'a null summary still finds its gate-pending tasks')
  assert.equal(so['gate-two'].gateText, GATE_TWO, 'the section raw, the nested sub-bullet kept')
  assert.deepEqual(so['gate-two'].gates, ['spend: a paid image API — cap 50 USD', '10 runs at 5 USD each', 'credential: the deploy token'])
  assert.deepEqual([so['gate-bounced'].bounced, so['gate-bounced'].bounce], [true, BOUNCE])
  assert.deepEqual([so['gate-two'].bounced, so['gate-two'].bounce], [false, ''])
  // Charged first, and asked at a zero budget.
  const zero = ok(rounds(0))
  assert.equal(zero.minutes.signOffs, 3)
  assert.equal(zero.index.filter((x) => x.kind === 'sign-off').length, 3)
  assert.deepEqual([zero.oneCalls, zero.grill, zero.unpark], [[], [], []])
  // The count approve-gates signs, on a copy.
  const VC = copyVault('approve')
  const ag = spawnSync('python3', [RR, 'approve-gates', '--dry-run', '--tasks', 'gate-two', '--tasks-dir', path.join(VC, 'Work', 'Tasks')],
    { encoding: 'utf8', env, timeout: 60000 })
  assert.equal(ag.status, 0, ag.stderr)
  assert.match(ag.stdout, new RegExp(`^gate-two: ${so['gate-two'].gates.length} gate\\(s\\) approved`))
  // A near-miss heading empties both: the heading is reconcile-rollout's constant, not a copy.
  const VN = copyVault('near-miss')
  const note = path.join(VN, 'Work', 'Tasks', 'gate-two.md')
  fs.writeFileSync(note, fs.readFileSync(note, 'utf8').replace('## Gated inputs (awaiting sign-off)', '## Gated inputs (awaiting signoff)'))
  const near = ok(rounds(30, ['--vault', VN])).signOffs.find((x) => x.slug === 'gate-two')
  assert.deepEqual([near.gateText, near.gates, near.ask], ['', [], false])
})

// ---- D2b. --needs-you: the sign-offs are the needs-you list's gate items (p71-5) ------------------------------------
// needsYou(items, warns): a needs-you JSON file, each item a gate of [rollout, task]
const needsYou = (name, gates, warns = []) => keep(`needs-you-${name}.json`, JSON.stringify({ count: gates.length, his: 0,
  clearing: gates.length, items: gates.map(([rollout, task]) => ({ kind: 'irreversible', source: 'gate', rollout, project: 'X',
    task, text: 'irreversible: x', act: 'sign off gated input', detail: null, owner: 'system', since: null, why: 'x', proposal: null })),
  warns }))
test('D2b. rounds --needs-you: only the list\'s gates are asked, each rollout it read taking its reading', () => {
  const j = ok(rounds(30, ['--needs-you', needsYou('two', [['live-rollout-2026-10-19', 'gate-two']])]))
  assert.deepEqual(j.signOffs.map((x) => [x.slug, x.ask]), [['gate-two', true]])
  assert.equal(j.minutes.signOffs, 1)
  assert.deepEqual(j.live.find((x) => x.slug === 'live-rollout-2026-10-19').pendingSignOffs, ['gate-two'])
  assert.deepEqual(j.live.find((x) => x.slug === 'signoff-rollout-2026-10-19').pendingSignOffs, [], 'a rollout the list read with no gate has none')
  refusal(rounds(30, ['--needs-you', keep('needs-you-bad.json', '{"items": 3}')]), /--needs-you .*: not unfinished-rollout\.py needs-you's JSON/)
  refusal(rounds(30, ['--needs-you', keep('needs-you-text.txt', 'not json')]), /not unfinished-rollout\.py needs-you's JSON/)
})

// ---- D3. rounds: the cut -------------------------------------------------------------------------------------------
test('D3. rounds: sign-offs first, then One calls, Unpark offers and Grills, stopping at the first that does not fit', () => {
  const j = ok(rounds(10))
  assert.equal(j.minutes.signOffs, 3)
  assert.deepEqual(j.oneCalls.map((x) => x.slug), ['oc-on-call', 'lab-01', 'lab-02', 'lab-03', 'lab-04', 'lab-05', 'lab-06'])
  assert.deepEqual([j.unpark, j.grill], [[], []])
  assert.equal(j.later[0].slug, 'lab-07', 'the first overflow stops the cut')
  assert.deepEqual(j.later.map((x) => x.kind), [...Array(25).fill('one-call'), 'unpark', 'grill', 'grill'])
  assert.deepEqual([j.later.at(-3).project, j.later.at(-1).slug], ['ParkA', 'grl-b'])
  assert.equal(j.minutes.used, 10)
  assert.ok(j.minutes.used - j.minutes.signOffs <= 10 - j.minutes.signOffs)
  const big = ok(R60())
  assert.deepEqual(big.unpark.map((u) => u.project), ['ParkA'])
  assert.deepEqual(big.grill.map((g) => g.slug), ['grl-a', 'grl-b'])
  assert.deepEqual(big.later, [])
  assert.equal(big.minutes.used, 3 + 32 + 1 + 8)
  assert.ok(big.minutes.used <= 60)
  for (const b of [0, 1, 4, 10, 30, 60]) {
    const r = ok(rounds(b))
    assert.ok(r.minutes.used - r.minutes.signOffs <= Math.max(0, b - r.minutes.signOffs), `budget ${b}: ${JSON.stringify(r.minutes)}`)
  }
})

// ---- D4. rounds: holds -------------------------------------------------------------------------------------------
test('D4. rounds: a One call held by Orient, directly or through a held Ready chain, is skipped; one held by a One call stays', () => {
  const j = ok(R60())
  assert.deepEqual(j.skipped.map((x) => [x.kind, x.slug]), [['one-call', 'oc-chain'], ['one-call', 'oc-orient']])
  assert.deepEqual(j.skipped[0].blockedBy, [{ slug: 'rdy-mid', why: 'held' }])
  const kept = j.oneCalls.find((x) => x.slug === 'oc-on-call')
  assert.deepEqual(kept.blockedBy, [{ slug: 'act-call', why: 'One call' }])
  assert.ok(!j.later.some((x) => ['oc-chain', 'oc-orient'].includes(x.slug)), 'a skipped task is charged nothing')
})

// ---- D5. payloads ------------------------------------------------------------------------------------------------
// A sign-off question shows its gates: every gate line inside its `Sign off` description, and the count in its text.
function signOffShowsGates(question, gates) {
  const desc = question.options.find((o) => o.label === 'Sign off')?.description ?? ''
  return gates.every((g) => desc.includes(g)) && question.question.includes(`${gates.length} gated input`)
}
test('D5. payloads: at most 4 questions a call, short headers and labels, the recommendation marked, every text unique', () => {
  const j = ok(R60())
  const qs = j.asks.flat()
  assert.ok(j.asks.every((a) => a.length >= 1 && a.length <= 4))
  assert.equal(qs.length, j.index.length)
  assert.deepEqual(qs.map((q) => q.question), j.index.map((x) => x.question))
  assert.equal(new Set(qs.map((q) => q.question)).size, qs.length, 'every text unique')
  assert.deepEqual([...new Set(j.index.map((x) => x.kind))], ['sign-off', 'one-call', 'unpark'], 'sign-offs, One calls, Unpark')
  for (const q of qs) {
    assert.ok(q.question.startsWith('[['), q.question)
    noClosing(q.question)
    assert.ok(q.header.length <= 12, q.header)
    assert.equal(q.multiSelect, false)
    assert.ok(q.options.length >= 2 && q.options.length <= 4)
    assert.equal(new Set(q.options.map((o) => o.label)).size, q.options.length)
    for (const o of q.options) {
      assert.ok(o.label.length <= 40, `label over 40: ${o.label}`)
      assert.ok(o.description.length > 0)
    }
  }
  for (const [i, x] of j.index.entries()) {
    const q = qs[i]
    assert.deepEqual(q.options.map((o) => o.label), x.labels)
    assert.equal(x.texts.length, x.labels.length)
    const recommended = q.options.filter((o) => o.label.endsWith(' (Recommended)'))
    if (x.kind === 'one-call') {
      assert.equal(recommended.length, 1)
      assert.equal(q.options[0], recommended[0])
      assert.equal(x.recommended, x.texts[0])
    } else {
      assert.deepEqual([recommended.length, x.recommended], [0, null], `${x.kind} carries no recommendation`)
    }
  }
  const call = j.index.findIndex((x) => x.slug === 'act-call')
  assert.equal(j.index[call].fork, 'Store choice')
  const opts = qs[call].options
  assert.deepEqual(opts[0], { label: 'sqlite (Recommended)', description: 'fixture: src/x.py:12' })
  assert.equal(opts[1].label, '2. Keep the flat-file store and migrate…')
  assert.ok(opts[1].description.startsWith(LONG60))
  assert.deepEqual(j.index[call].texts, ['sqlite', LONG60])
  const lab = j.index.findIndex((x) => x.slug === 'lab-01')
  assert.ok(qs[lab].options[0].label.startsWith('1. ') && qs[lab].options[0].label.endsWith('… (Recommended)'),
    `a 40-character recommendation is shortened: ${qs[lab].options[0].label}`)
  assert.ok(qs[lab].options[0].description.startsWith(REC40))
  assert.equal(j.index[lab].texts[0], REC40)
  // Sign-offs: the gates shown, the bounce named.
  for (const so of j.signOffs.filter((x) => x.ask)) {
    const i = j.index.findIndex((x) => x.kind === 'sign-off' && x.slug === so.slug)
    assert.ok(signOffShowsGates(qs[i], so.gates), so.slug)
    assert.deepEqual(qs[i].options.map((o) => o.label), ['Sign off', 'Not now'])
    assert.equal(j.index[i].bounced, so.bounced)
    if (so.bounced) assert.ok(qs[i].question.includes('ADR 0038') && qs[i].question.includes('## Gate bounce (awaiting sign-off)'))
  }
  const two = j.index.findIndex((x) => x.slug === 'gate-two')
  const dropped = structuredClone(qs[two])
  dropped.options[0].description = dropped.options[0].description.replace(' · credential: the deploy token', '')
  assert.equal(signOffShowsGates(dropped, j.signOffs.find((x) => x.slug === 'gate-two').gates), false, 'control: a gate dropped')
  const un = qs[j.index.findIndex((x) => x.kind === 'unpark')]
  assert.deepEqual(un.options.map((o) => o.label), ['unpark', 'snooze', 'kill'])
  assert.ok(un.options[2].description.includes('pa-ready') && un.options[2].description.includes('3 open tasks'), un.options[2].description)
})

// ---- D6. top and live ----------------------------------------------------------------------------------------------
test('D6. rounds: top holds --top rows in rank order, live carries each rollout state', () => {
  const j = ok(rounds(30, ['--top', '5']))
  const rk = ranked()
  assert.deepEqual(j.top.map((t) => t.slug), rk.tasks.filter((t) => t.rank !== null).slice(0, 5).map((t) => t.slug))
  assert.deepEqual(j.top.map((t) => t.rank), [1, 2, 3, 4, 5])
  const live = Object.fromEntries(j.live.map((x) => [x.slug, x]))
  assert.equal(live['paused-rollout-2026-10-19'].paused, PAUSE)
  assert.equal(live['signoff-rollout-2026-10-19'].awaitingSignOff, true)
  assert.equal(live['drain-rollout-2026-10-19'].pauseRequested, true)
  assert.equal(live['live-rollout-2026-10-19'].live, 1)
  assert.equal(live['unread-rollout-2026-10-19'].error, 'deadline')
  assert.equal(j.live.length, scanned().rollouts.length)
  assert.deepEqual(j.waitsOn, [{ rollout: 'live-rollout-2026-10-19', task: 'live-running', dependency: 'far-x', project: 'Far' }],
    'rounds carries each live rollout\'s cross-project wait (ADR 0078 d7)')
})

// ---- D7. Acceptance: decisions gate dispatch ---------------------------------------------------------------------------
test('D7. acceptance: plan schedules decided members whose holds clear, and nothing else', () => {
  const act = runId('Act', 'parallel', 'shared')
  const j = tracked(PLAN())
  assert.deepEqual(entryOf(j, runId('Crown', 'parallel', 'crown')).members, ['crown-a', 'crown-b'], 'Ready is scheduled')
  assert.deepEqual(entryOf(j, act).members, ['act-a', 'act-on-shared'])
  assert.ok(j.undecided.some((x) => x.slug === 'act-call' && x.grade === 'One call'), 'an undecided One call waits')
  assert.deepEqual(j.held.find((x) => x.slug === 'act-dep').blockedBy, [{ slug: 'act-call', why: 'One call' }])
  const d = tracked(plan(['--decided', 'act-call']))
  assert.deepEqual(entryOf(d, act).members, ['act-a', 'act-dep', 'act-on-shared', 'act-call'], 'decided, and its dependant clears')
  assert.ok(!d.undecided.some((x) => x.slug === 'act-call') && !d.held.some((x) => x.slug === 'act-dep'))
  for (const p of [j, d]) {
    assert.deepEqual(p.held.find((x) => x.slug === 'act-held').blockedBy, [{ slug: 'act-orient', why: 'Orient' }], 'Orient-held stays')
    assert.ok(p.held.some((x) => x.slug === 'act-on-park'), 'a parked dependency holds without --unparked')
    for (const c of ['act-cyc-a', 'act-cyc-b']) assert.ok(p.held.some((x) => x.slug === c), `${c}: a cycle never clears`)
  }
  const u = tracked(plan(['--unparked', 'ParkA', '--decided', 'act-cyc-a', '--decided', 'act-cyc-b']))
  assert.ok(entryOf(u, act).members.includes('act-on-park'), 'the parked hold clears once its home is unparked')
  for (const c of ['act-cyc-a', 'act-cyc-b']) assert.ok(u.held.some((x) => x.slug === c), `${c} stays held, decided or not`)
  assert.deepEqual(entryOf(tracked(plan(['--unparked', 'Work/Projects/ParkA.md'])), act).members, ['act-a', 'act-on-park', 'act-on-shared'],
    '--unparked takes the note too')
  // A dependency the ranker lets pass but no scheduled entry holds: the member is held, whatever is decided.
  const rk = ranked()
  const NOT = (slug) => [{ slug, why: 'dependency not scheduled' }]
  const WANT = { 'act-on-dup': 'dup2-a', 'deps-blk': 'blk-a', 'deps-sess': 'sess-a', 'chain-a': 'deps-blk' }
  for (const p of [j, d, u]) {
    for (const [slug, dep] of Object.entries(WANT)) {
      assert.deepEqual(rk.tasks.find((t) => t.slug === slug).blockedBy, [], `${slug}: the ranker holds nothing`)
      assert.deepEqual(p.held.find((x) => x.slug === slug)?.blockedBy, NOT(dep), `${slug} waits on ${dep}`)
      assert.ok(!p.schedule.some((e) => e.members.includes(slug)), `${slug} is not scheduled`)
    }
  }
  assert.ok(entryOf(j, act).members.includes('act-a'), 'the run keeps its other members')
  // A dependency in a run that goes after its own on one root (another project's, p39-10) is scheduled: no hold.
  for (const p of [j, d, u]) {
    assert.ok(entryOf(p, act).members.includes('act-on-shared'), 'act-on-shared goes with Act')
    assert.ok(entryOf(p, runId('Shared', 'parallel', 'shared')).members.includes('shared-a'), 'its dependency goes too')
    assert.ok(!p.held.some((x) => x.slug === 'act-on-shared'))
  }
})

// ---- D8. plan: runs ---------------------------------------------------------------------------------------------------
test('D8. plan: a blocker, an unknown or undeclared repo, a shared root and a parked run wait; the rest are scheduled', () => {
  const j = tracked(PLAN())
  const rk = ranked()
  assert.deepEqual(waitOf(j, runId('Blk', 'parallel', 'blk')).why,
    { kind: 'blocker', detail: 'landing-register: listed fixture/blk: a fixture listing' })
  const crownRun = rk.runs.find((r) => r.id === runId('Crown', 'parallel', 'crown'))
  assert.ok(crownRun.unchecked.length > 0 && crownRun.blockers.length === 0)
  entryOf(j, crownRun.id)
  assert.equal(waitOf(j, runId('Two', 'parallel')).why.kind, 'repo unknown')
  assert.equal(waitOf(j, runId('NoRepo', 'parallel')).why.kind, 'no repo declared')
  // The root contest (p39-10): one run per projectSlug on a root. dup-one, of Dup One's projectSlug, waits on Dup
  // One's root; Shared, another project on Act's, goes in a batch after Act's, its after[] naming Act.
  const dupOne = runId('Dup One', 'parallel', 'dup1')
  const dupTwo = runId('dup-one', 'parallel', 'dup1')
  const dup = waitOf(j, dupTwo)
  assert.equal(dup.why.kind, 'same root')
  assert.equal(dup.why.detail, `${dupOne} goes on ${ROOT('dup1')}`)
  const shared = entryOf(j, runId('Shared', 'parallel', 'shared'))
  const actRun = entryOf(j, runId('Act', 'parallel', 'shared'))
  assert.deepEqual([shared.after, actRun.after], [[actRun.run], []])
  assert.ok(shared.batch > actRun.batch, `Shared in batch ${shared.batch}, after Act's ${actRun.batch}`)
  const mirb = entryOf(j, runId('Mirb', 'parallel', 'mirb'))
  const miraRun = entryOf(j, runId('Mira', 'parallel', 'mira'))
  assert.deepEqual(mirb.after, [miraRun.run], 'matching rolloutRoots with different roots are one root')
  assert.ok(mirb.batch > miraRun.batch, `Mirb in batch ${mirb.batch}, after Mira's ${miraRun.batch}`)
  for (const e of j.schedule) if (![shared.run, mirb.run].includes(e.run)) assert.deepEqual(e.after, [], e.run)
  for (const e of j.schedule) {
    assert.ok(!e.args.includes('--regenerate'), e.run)
    assert.equal(e.args, `--tasks ${e.members.join(',')}`)
    const rows = e.members.map((s) => rk.tasks.find((t) => t.slug === s))
    for (const k of ['pr', 'signOff', 'eyeCheck', 'minutes']) assert.equal(e.review[k], rows.reduce((n, t) => n + t.review[k], 0), `${e.run} ${k}`)
  }
  assert.deepEqual(j.schedule.filter((e) => e.shape === 'serial').map((e) => e.run), ['Ser/serial/-', 'Ser2/serial/-'])
  for (const e of j.schedule.filter((x) => x.shape === 'serial')) assert.equal(e.root, null)
  const park = waitOf(j, runId('ParkA', 'parallel', 'parka'))
  assert.equal(park.why.kind, 'parked')
  const u = tracked(plan(['--unparked', 'ParkA', '--decided', 'pa-call']))
  assert.deepEqual(entryOf(u, park.run).members, ['pa-ready'], 'only its Ready, unheld members go')
  for (const w of ['Holds/serial/-', 'Lab/serial/-', 'Grl/serial/-']) assert.equal(waitOf(j, w).why.kind, 'nothing decided', w)
  assert.ok(!j.waiting.some((w) => w.run === runId('Act', 'parallel', 'shared')))
  // A run whose every member depends on a task no scheduled entry holds (a blocked run's, session-lane work) waits, and
  // so, at the fixpoint, does a run whose member depends on one of its members.
  const deps = waitOf(j, runId('Deps', 'parallel', 'deps'))
  assert.deepEqual([deps.members, deps.why], [[], { kind: 'dependency not scheduled',
    detail: 'every member left depends on a task no scheduled run holds: blk-a, sess-a' }])
  assert.deepEqual(waitOf(j, runId('Chain', 'parallel', 'chain')).why,
    { kind: 'dependency not scheduled', detail: 'every member left depends on a task no scheduled run holds: deps-blk' })
  // The pre-hold: a member whose dependency cannot go whatever the root contest decides (here a blocked run's task) is
  // held before any root is contested, so its run never takes the root, and the next run on it goes.
  const act = runId('Act', 'parallel', 'shared')
  const mira = runId('Mira', 'parallel', 'mira')
  const { j: m } = planWith('mira-on-blk', { 'mira-a': ['blk-a'] })
  assert.deepEqual(waitOf(m, mira).why,
    { kind: 'dependency not scheduled', detail: 'every member left depends on a task no scheduled run holds: blk-a' })
  assert.deepEqual([entryOf(m, mirb.run).members, entryOf(m, mirb.run).after], [['mirb-a'], []],
    'the next run on the root goes once the root is free, after nothing')
  // The review's probe: Act's act-a depends on Mirb's task. Mira never takes the clone root, so Mirb goes, act-a goes
  // with it, and Act keeps its root: the lower-ranked Shared goes after it.
  const { j: ma } = planWith('mira-act', { 'mira-a': ['blk-a'], 'act-a': ['mirb-a'] })
  assert.ok(entryOf(ma, act).members.includes('act-a'), 'act-a is scheduled, its dependency with it')
  assert.deepEqual(entryOf(ma, mirb.run).members, ['mirb-a'])
  assert.deepEqual(entryOf(ma, shared.run).after, [act])
  assert.ok(!ma.held.some((x) => x.slug === 'act-a' || x.slug === 'act-on-shared'))
  assert.deepEqual(ma.held.find((x) => x.slug === 'act-on-dup').blockedBy, [{ slug: 'dup2-a', why: 'dependency not scheduled' }])
  // A genuine late hold, a same-root cascade the pre-hold cannot foresee: crown-a and crown-b depend on dup2-a, whose
  // run loses the dup1 root to Dup One (one projectSlug), and dup1-a depends on crown-a. The first choice holds both
  // Crown members (and act-on-dup); the second holds dup1-a, so Dup One empties and frees the root, and dup-one goes.
  // crown-a and crown-b stay held, so the plan never flips back, and say why: their dependency was scheduled only after
  // they were held, and they go next pass.
  const crown = runId('Crown', 'parallel', 'crown')
  const { j: late } = planWith('late', { 'crown-a': ['dup2-a'], 'crown-b': ['dup2-a'], 'dup1-a': ['crown-a'] })
  assert.deepEqual([entryOf(late, dupTwo).members, entryOf(late, dupTwo).after], [['dup2-a'], []])
  const LATE = [{ slug: 'dup2-a', why: 'dependency scheduled late' }]
  for (const s of ['crown-a', 'crown-b', 'act-on-dup']) assert.deepEqual(late.held.find((x) => x.slug === s)?.blockedBy, LATE, s)
  assert.deepEqual(late.held.find((x) => x.slug === 'dup1-a').blockedBy, [{ slug: 'crown-a', why: 'dependency not scheduled' }])
  assert.deepEqual(waitOf(late, crown).why, { kind: 'dependency scheduled late',
    detail: 'every member left was held before its dependency was scheduled, and goes next pass: dup2-a' })
  assert.deepEqual(waitOf(late, dupOne).why,
    { kind: 'dependency not scheduled', detail: 'every member left depends on a task no scheduled run holds: crown-a' })
  // Dependencies outside the scan. reconcile-rollout holds a row until its dependency lands, and a dropped note, an
  // archived open one (by tag or in the Archive folder) or a link to no note never does, so the member is held; a landed
  // dependency, or a tombstone folded into a landed unit, holds nothing; a tombstone folded into an open unit holds as it.
  const { j: g } = planWith('gone', { 'crown-a': ['gone-dropped', 'rec-done'], 'crown-b': ['tomb-done', 'rec-done'],
    'lt1-a': ['gone-archived'], 'lt2-a': ['gone-shelved'], 'cafe1-a': ['no-such-task'], 'cafe2-a': ['tomb-open'] })
  assert.deepEqual(entryOf(g, crown).members, ['crown-b'], 'a landed dependency, direct or folded, holds nothing')
  const gone = (slug) => g.held.find((x) => x.slug === slug)?.blockedBy
  assert.deepEqual(gone('crown-a'), [{ slug: 'gone-dropped', why: 'dependency dropped' }])
  assert.deepEqual(gone('lt1-a'), [{ slug: 'gone-archived', why: 'dependency dropped' }])
  assert.deepEqual(gone('lt2-a'), [{ slug: 'gone-shelved', why: 'dependency dropped' }])
  assert.deepEqual(gone('cafe1-a'), [{ slug: 'no-such-task', why: 'dependency not found' }])
  assert.deepEqual(gone('cafe2-a'), [{ slug: 'dup2-a', why: 'dependency not scheduled' }], 'a tombstone holds as its unit')
  assert.deepEqual(waitOf(g, runId("Lachy's Tools", 'parallel', 'lt1')).why,
    { kind: 'dependency not scheduled', detail: 'every member left depends on a task no scheduled run holds: gone-archived' })
})

// ---- D8b. plan: batches ----------------------------------------------------------------------------------------------
// Every dependency why is read against the final schedule: no held member or waiting run names, as not scheduled, a task
// some entry holds as a member, nor, as scheduled late, one no entry holds.
function whysHonest(j) {
  const members = new Set(j.schedule.flatMap((e) => e.members))
  const check = (who, slug, why) => {
    if (why === 'dependency not scheduled') assert.ok(!members.has(slug), `${who} names ${slug} not scheduled, but it is`)
    if (why === 'dependency scheduled late') assert.ok(members.has(slug), `${who} names ${slug} scheduled late, but it is not`)
  }
  for (const h of j.held) for (const b of h.blockedBy) check(h.slug, b.slug, b.why)
  for (const w of j.waiting) for (const s of w.why.detail.split(': ').pop().split(', ')) check(w.run, s, w.why.kind)
}
function batchesHold(j) {
  const by = {}
  for (const e of j.schedule) (by[e.batch] ??= []).push(e)
  const nums = Object.keys(by).map(Number).sort((a, b) => a - b)
  assert.deepEqual(nums, nums.map((_, i) => i + 1), 'batches number from 1 with no gaps')
  for (const [b, es] of Object.entries(by)) {
    for (const x of es) for (const y of es) {
      if (x !== y) assert.ok(!x.batchKeys.some((k) => y.batchKeys.includes(k)), `batch ${b}: ${x.run} and ${y.run} share a key`)
    }
  }
}
// Every scheduled member's open, not-in-flight dependencies are scheduled members too (reconcile-rollout holds the row
// until each lands).
function depsScheduled(j, rk = ranked()) {
  const key = (link) => String(link).replace(/^\[\[|\]\]$/g, '').split('|')[0].split('#')[0].split('/').pop().replace(/\.md$/i, '').trim().toLowerCase()
  const open = new Map()
  for (const t of scanned().tasks) if (!open.has(t.slug.toLowerCase())) open.set(t.slug.toLowerCase(), t)
  const members = new Set(j.schedule.flatMap((e) => e.members))
  for (const s of members) {
    for (const link of rk.tasks.find((t) => t.slug === s).dependsOn) {
      const t = open.get(key(link))
      if (t && !t.inFlight) assert.ok(members.has(t.slug), `${s} depends on ${t.slug}, which no scheduled entry holds`)
    }
  }
}
// D8c (ADR 0064): Act and Shared both declare ~/repos/shared. With each in its own clone (the scan's projects[] entries,
// injected as estate-scan finds them), both are scheduled, on one origin in different batches; with both on D they
// still contest the root.
function scanPlan(name, edit) {
  const s = structuredClone(scanned())
  edit(s)
  const scanPath = keep(`scan-${name}.json`, JSON.stringify(s))
  const r = spawnSync('python3', [RANK, 'rank', '--scan', scanPath, '--today', TODAY, ...GRADE_FILES.flatMap((f) => ['--grades', f])],
    { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(r.status, 0, r.stderr)
  return tracked(py(['plan', '--rank', keep(`rank-${name}.json`, r.stdout), '--scan', scanPath]))
}
function sharedPlan(name, shared) {
  return scanPlan(name, (s) => {
    const row = s.repos.find((r) => r.path === ROOT('shared'))
    row.github = 'O/Shared'
    const own = (project, at) => ({ project, clone: null, rolloutRoot: at, selfRollout: null, root: at, blockers: [], unchecked: [] })
    row.projects = [own('Act', `${ROOT('shared')}-rollout`), own('Shared', shared)]
  })
}
test('D8c. plan: two projects in their own clones of one repo are both scheduled, in different batches; on one clone the later goes after', () => {
  const j = sharedPlan('own-clones', `${ROOT('shared')}-shared-rollout`)
  const act = entryOf(j, runId('Act', 'parallel', 'shared'))
  const sh = entryOf(j, runId('Shared', 'parallel', 'shared'))
  assert.deepEqual([act.origin, sh.origin], ['o/shared', 'o/shared'], 'the scan row\'s github, lower-cased')
  assert.deepEqual([act.rolloutRoot, sh.rolloutRoot], [`${ROOT('shared')}-rollout`, `${ROOT('shared')}-shared-rollout`])
  assert.notEqual(act.batch, sh.batch, 'one origin: never one batch')
  batchesHold(j)
  assert.deepEqual([act.after, sh.after], [[], []], 'their own clones: neither goes after the other')
  // On one clone (a first pass: neither has a rollout, so both read the default free) Shared goes in a batch after
  // Act's, so its fork's § 0 `clone` reads Act's note and picks Shared's own clone (p39-10).
  const c = sharedPlan('one-clone', `${ROOT('shared')}-rollout`)
  const [ca, cs] = [entryOf(c, act.run), entryOf(c, sh.run)]
  assert.deepEqual([ca.rolloutRoot, cs.rolloutRoot], [`${ROOT('shared')}-rollout`, `${ROOT('shared')}-rollout`])
  assert.deepEqual([ca.after, cs.after], [[], [act.run]])
  assert.ok(cs.batch > ca.batch, `Shared in batch ${cs.batch}, after Act's ${ca.batch}`)
  batchesHold(c)
})

// D8d (p39-10): a run that goes after another on its root takes a batch after that run's, not merely another one. Crown
// and Mira share an origin, so Mira goes in batch 2; Mirb, on Mira's clone with no origin and no key Crown's batch
// holds, would fit batch 1, and goes in batch 3. No session starts for it from the plan alone: a lead starts only from
// a note its fork wrote (sessions --wrote), and its fork runs after Mira's.
test('D8d. plan: a run after another on its root takes a batch after that one\'s, whatever the origin', () => {
  const j = scanPlan('after-floor', (s) => {
    for (const r of s.repos) if (r.path === ROOT('crown') || r.path === ROOT('mira')) r.github = 'O/M'
  })
  const [crown, mira, mirb] = [runId('Crown', 'parallel', 'crown'), runId('Mira', 'parallel', 'mira'),
    runId('Mirb', 'parallel', 'mirb')].map((id) => entryOf(j, id))
  assert.deepEqual([crown.origin, mira.origin, mirb.origin], ['o/m', 'o/m', null])
  assert.deepEqual([crown.batch, mira.batch], [1, 2], 'one origin: Mira after Crown')
  assert.deepEqual(mirb.after, [mira.run])
  assert.equal(mirb.batch, 3, 'after Mira\'s batch, though batch 1 holds no key or origin of its')
  batchesHold(j)
  const plan = keep('plan-after-floor.json', JSON.stringify(j))
  const items = ok(sessions(plan)).items
  assert.ok(!items.some((x) => x.kind === 'execute' && /mir[ab]/i.test(`${x.note} ${x.title}`)), JSON.stringify(items))
})

test('D8b. plan: entries whose names may meet on one note slug never share a batch; serial entries follow, one each', () => {
  const j = tracked(PLAN())
  const e = (project, shape = 'parallel', rootName) => j.schedule.find((x) => x.project === project && x.shape === shape &&
    (rootName === undefined || x.root === ROOT(rootName)))
  assert.deepEqual([e('Two', 'parallel', 'two-a').batch, e('Two', 'parallel', 'two-b').batch], [1, 2])
  assert.deepEqual(e('Two', 'parallel', 'two-a').batchKeys, ['two'])
  for (const [a, b] of [["Lachy's Tools", 'Lachys Tools'], ['Café', 'Cafe']]) {
    assert.notEqual(e(a).batch, e(b).batch, `${a} and ${b} are batched apart`)
  }
  assert.deepEqual([e("Lachy's Tools").batchKeys, e('Lachys Tools').batchKeys], [['lachystools'], ['lachystools']])
  assert.deepEqual([e('Café').batchKeys, e('Cafe').batchKeys], [['caf', 'cafe'], ['cafe']])
  assert.deepEqual([e("Lachy's Tools").projectSlug, e('Café').projectSlug, e('Dup One').projectSlug], ['lachys-tools', 'cafe', 'dup-one'])
  assert.equal(e('Crown').batch, 1)
  assert.equal(e('Mira').batch, 1, 'a non-conflicting entry joins the lowest free batch')
  const top = Math.max(...j.schedule.filter((x) => x.shape === 'parallel').map((x) => x.batch))
  const serial = j.schedule.filter((x) => x.shape === 'serial').map((x) => x.batch)
  assert.deepEqual(serial, [top + 1, top + 2])
  assert.deepEqual(j.schedule.map((x) => x.batch), [...j.schedule.map((x) => x.batch)].sort((a, b) => a - b), 'listed by batch')
  for (const { j: p, rk } of allPlans) {
    batchesHold(p)
    depsScheduled(p, rk ?? ranked())
    whysHonest(p)
  }
  assert.ok(allPlans.some(({ j: p }) => p.held.some((h) => h.blockedBy.some((b) => b.why === 'dependency scheduled late'))),
    'some plan holds a member late')
  // The control: the round-2 plan, which named a scheduled task as not scheduled, fails the invariant.
  const bad = structuredClone(allPlans.find(({ j: p }) => p.schedule.some((x) => x.members.includes('mirb-a'))).j)
  bad.held.push({ slug: 'act-a', run: 'Act/parallel/x', grade: 'Ready', blockedBy: [{ slug: 'mirb-a', why: 'dependency not scheduled' }] })
  assert.throws(() => whysHonest(bad), /mirb-a not scheduled, but it is/)
})

// ---- D9. plan: orient whatever the budget -------------------------------------------------------------------------------
test('D9. plan: orient[] is the rank orient list whatever the budget, parked projects left out', () => {
  const rk = ranked()
  const want = rk.orient.map((o) => o.project)
  assert.deepEqual(want, ['Act', 'Bo'])
  const base = tracked(PLAN())
  assert.deepEqual(base.orient, [{ name: 'Act', note: 'Work/Projects/Act.md', area: ['Tools'] }, { name: 'Bo', note: 'Work/Projects/Bo.md', area: [] }])
  for (const b of [0, 60]) {
    const f = keep(`rounds-${b}.json`, ok(rounds(b)) && rounds(b).stdout)
    assert.deepEqual(tracked(plan(['--rounds', f, '--assume-answered'])).orient, base.orient, `budget ${b}`)
  }
})

// ---- D10. plan: rollouts and reinstate ------------------------------------------------------------------------------------
test('D10. plan: each live rollout carries its holds; execute, repair and reinstate follow from them', () => {
  const j = tracked(PLAN())
  const HOLD = {
    'clean-rollout-2026-10-19': [], 'paused-rollout-2026-10-19': ['paused'], 'signoff-rollout-2026-10-19': ['paused'],
    'drain-rollout-2026-10-19': ['draining'], 'live-rollout-2026-10-19': ['live queue'],
    'stamped-rollout-2026-10-19': ['start stamp'], 'sup-rollout-2026-10-18': ['superseded'],
    'lin-rollout-2026-10-17': ['lineage'], 'v4-rollout-2026-10-19': ['version'], 'inc-rollout-2026-10-19': ['incomplete'],
    'ser-rollout-2026-10-19': ['serial'], 'unread-rollout-2026-10-19': ['status unread'],
  }
  assert.deepEqual(j.rollouts.map((r) => r.slug).sort(), Object.keys(HOLD).sort())
  for (const [slug, holds] of Object.entries(HOLD)) assert.deepEqual(rolloutOf(j, slug).holds, holds, slug)
  assert.deepEqual(j.rollouts.filter((r) => r.canExecute).map((r) => r.slug), ['clean-rollout-2026-10-19'])
  assert.deepEqual(j.rollouts.filter((r) => !r.canRepair).map((r) => r.slug).sort(),
    ['lin-rollout-2026-10-17', 'ser-rollout-2026-10-19', 'sup-rollout-2026-10-18', 'unread-rollout-2026-10-19', 'v4-rollout-2026-10-19'])
  assert.deepEqual(j.reinstate, [])
  assert.deepEqual(rolloutOf(j, 'live-rollout-2026-10-19').owners, ['lead-abc12345'])
  const s = tracked(plan(['--signed', 'gate-so']))
  const so = rolloutOf(s, 'signoff-rollout-2026-10-19')
  assert.deepEqual([so.reinstate, so.canExecute], [true, true])
  assert.deepEqual(s.reinstate, ['signoff-rollout-2026-10-19'])
  assert.equal(rolloutOf(s, 'paused-rollout-2026-10-19').canExecute, false, 'a plain pause never reinstates')
  const partial = tracked(plan(['--signed', 'gate-two']))
  assert.deepEqual([rolloutOf(partial, 'signoff-rollout-2026-10-19').reinstate, rolloutOf(partial, 'signoff-rollout-2026-10-19').holds],
    [false, ['paused']])
  assert.equal(rolloutOf(tracked(plan(['--signed', 'gate-two', '--signed', 'gate-bounced', '--signed', 'gate-needs'])),
    'live-rollout-2026-10-19').reinstate, false, 'a live, unpaused rollout never reinstates')
})

// p54-14: an Engine catch-up (pausedFor: catch-up, its drain or its move) holds `catching up` in place of paused or
// draining, and no reinstate item starts: the live lead moves it. p55-5: a Lead hand-over (pausedFor: hand-over) holds
// `handing over` the same way: a fresh lead resumes it. D10's paused rollout is the control ("paused by you").
test('D10b. plan: an Engine catch-up holds catching up, a Lead hand-over handing over, never paused or draining, and status action 8 starts nothing', () => {
  for (const [pausedFor, hold, why] of [['catch-up', 'catching up', /an Engine catch-up: the live lead moves it/],
    ['hand-over', 'handing over', /a Lead hand-over: a fresh lead resumes it/]]) {
    const scan = scanned()
    const cu = (slug, o) => { scan.rollouts.find((r) => r.slug === slug).summary = SUM({ ...SUMMARIES[slug], pausedFor, ...o }) }
    cu('paused-rollout-2026-10-19', {})
    cu('drain-rollout-2026-10-19', {})
    const scanPath = keep(`scan-${pausedFor}.json`, JSON.stringify(scan))
    ranked()
    const run = py(['plan', '--rank', RANK_FILE, '--scan', scanPath])
    const j = ok(run)
    for (const slug of ['paused-rollout-2026-10-19', 'drain-rollout-2026-10-19']) assert.deepEqual(rolloutOf(j, slug).holds, [hold], `${pausedFor}: ${slug}`)
    const planPath = keep(`plan-${pausedFor}.json`, run.stdout)
    const s8 = ok(sessions(planPath, ['--status', 'paused-rollout-2026-10-19=8']))
    assert.equal(s8.items.find((x) => x.rollout === 'paused-rollout-2026-10-19'), undefined, pausedFor)
    assert.match(s8.left.find((x) => x.rollout === 'paused-rollout-2026-10-19').why, why)
  }
})

// p69-4: a Stage quiet's drained pause (pausedFor: quiet) holds `paused` as his does, and status action 8 starts
// nothing; its why names the Stage's quiet, never "paused by you" (D10's control)
test('D10c. plan: a Stage quiet\'s pause holds paused, and status action 8 names the quiet, never paused by you', () => {
  const scan = scanned()
  const slug = 'paused-rollout-2026-10-19'
  scan.rollouts.find((r) => r.slug === slug).summary = SUM({ ...SUMMARIES[slug], pausedFor: 'quiet' })
  const scanPath = keep('scan-quiet.json', JSON.stringify(scan))
  ranked()
  const run = py(['plan', '--rank', RANK_FILE, '--scan', scanPath])
  assert.deepEqual(rolloutOf(ok(run), slug).holds, ['paused'])
  const s8 = ok(sessions(keep('plan-quiet.json', run.stdout), ['--status', `${slug}=8`]))
  assert.equal(s8.items.find((x) => x.rollout === slug), undefined)
  assert.match(s8.left.find((x) => x.rollout === slug).why, /paused for a Stage quiet: the Stage reinstates it when the quiet ends/)
})

// ---- D11. --assume-answered ----------------------------------------------------------------------------------------------
test('D11. plan: --assume-answered --rounds F equals passing F\'s slugs as --decided, byte for byte', () => {
  const r = ok(R30())
  const f = keep('rounds-30.json', R30().stdout)
  const slugs = [...r.oneCalls, ...r.grill].map((x) => x.slug)
  assert.ok(slugs.length > 10)
  const a = plan(['--rounds', f, '--assume-answered'])
  const b = plan(slugs.flatMap((s) => ['--decided', s]))
  assert.equal(a.status, 0, a.stderr)
  assert.equal(a.stdout, b.stdout)
  tracked(a)
  assert.ok(entryOf(a.json, 'Lab/serial/-').members.length > 0, 'an answered One call is scheduled')
  refusal(plan(['--assume-answered']), /--rounds/)
  refusal(plan(['--rounds', f]), /--assume-answered/)
})

// ---- D12. Acceptance: decisions written into task notes ---------------------------------------------------------------
test('D12. acceptance: record writes each answer into its task note, folded to one line, and refuses what it must', () => {
  const VR = copyVault('record')
  const rec = (task, q, a, r, more = []) => py(['record', '--task', task, '--question', q, '--answer', a, '--recommended', r,
    '--today', TODAY, '--vault', VR, ...more])
  const file = (slug) => path.join(VR, 'Work', 'Tasks', `${slug}.md`)
  const read = (slug) => fs.readFileSync(file(slug), 'utf8')
  const B = (q, a, r) => `- ${q} → ${a} (asked at /thread:orient-all; recommended: ${r})`
  // A new section, by byte diff.
  const before = read('rec-new')
  const ino = fs.statSync(file('rec-new')).ino
  let w = rec('rec-new', 'Which way?', 'left', 'left')
  assert.deepEqual([w.status, w.stdout, w.stderr], [0, 'recorded Work/Tasks/rec-new.md: Which way? → left\n', ''])
  assert.equal(read('rec-new'), `${before}\n## Decisions (asked ahead ${TODAY})\n\n${B('Which way?', 'left', 'left')}\n`)
  assert.equal(fs.statSync(file('rec-new')).ino, ino, 'written in place')
  // The same answer again: no change.
  const mt = fs.statSync(file('rec-new')).mtimeMs
  w = rec('rec-new', 'Which way?', 'left', 'left')
  assert.equal(w.status, 0, w.stderr)
  assert.match(w.stdout, /\[no-change\]/)
  assert.equal(fs.statSync(file('rec-new')).mtimeMs, mt)
  // The question as the rounds index words it, `[[<slug>]] ` first (an alias and any case too): the self-link is cut,
  // so it is the same answer, no change, and the note never links to itself.
  for (const q of ['[[rec-new]] Which way?', '[[Rec-New|that task]]  Which\n way?']) {
    w = rec('rec-new', q, 'left', 'left')
    assert.deepEqual([w.status, w.stdout], [0, 'Work/Tasks/rec-new.md: Which way? → left [no-change]\n'], q)
  }
  assert.equal(fs.statSync(file('rec-new')).mtimeMs, mt)
  assert.ok(!read('rec-new').includes('[[rec-new]]'))
  // A second answer the same day extends the section; a new date makes a new section.
  rec('rec-new', 'Cache?', 'none', 'lru')
  assert.equal(read('rec-new'), `${before}\n## Decisions (asked ahead ${TODAY})\n\n${B('Which way?', 'left', 'left')}\n${B('Cache?', 'none', 'lru')}\n`)
  const later = py(['record', '--task', 'rec-new', '--question', 'Q?', '--answer', 'A', '--recommended', 'A', '--today', '2026-10-21', '--vault', VR])
  assert.equal(later.status, 0, later.stderr)
  assert.ok(read('rec-new').endsWith(`\n\n## Decisions (asked ahead 2026-10-21)\n\n${B('Q?', 'A', 'A')}\n`))
  // Extended in place, before a following ## Integration log.
  rec('rec-ext', 'Store?', 'sqlite', 'sqlite')
  assert.ok(read('rec-ext').includes(`(asked at /thread:schedule; recommended: yes)\n${B('Store?', 'sqlite', 'sqlite')}\n\n## Integration log\n`), read('rec-ext'))
  // No trailing newline.
  const nonl = read('rec-nonl')
  rec('rec-nonl', 'Q?', 'yes', 'yes')
  assert.equal(read('rec-nonl'), `${nonl}\n\n## Decisions (asked ahead ${TODAY})\n\n${B('Q?', 'yes', 'yes')}\n`)
  // The fold: line breaks and runs of spaces become one space, so the bullet is one line.
  const f0 = read('rec-ext')
  w = rec('rec-ext', 'Keep\n  it?', 'Keep v3\n\n  but  log it\n', 'Keep v3')
  assert.equal(w.status, 0, w.stderr)
  assert.ok(read('rec-ext').includes(`\n${B('Keep it?', 'Keep v3 but log it', 'Keep v3')}\n`))
  assert.equal(read('rec-ext').split('\n').length, f0.split('\n').length + 1, 'one line added')
  // --fork appends orient's ruling line as the last ## Notes line.
  w = rec('rec-fork', 'Keep v3 or v4?', 'v4', 'v4', ['--fork', 'Keep  v3 or v4'])
  assert.equal(w.status, 0, w.stderr)
  assert.match(read('rec-fork'), new RegExp(`${END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\n- \\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z orient ruling: Keep v3 or v4 → v4\n\n## Plan\n`))
  // An open task whose rollout is archived is not in flight: it records.
  assert.equal(rec('rec-arch', 'Q?', 'yes', 'yes').status, 0)
  // A leading link to another task is the question's own text, kept.
  assert.equal(rec('rec-arch', '[[rec-new]] first?', 'yes', 'yes').status, 0)
  assert.ok(read('rec-arch').includes(`\n${B('[[rec-new]] first?', 'yes', 'yes')}\n`), read('rec-arch'))
  // Refusals: exit 2, the file byte-identical.
  const cases = [
    ['no-such-task', [], /no task note/],
    ['rec-done', [], /not Active/],
    ['rec-inprog', [], /in flight/],
    ['rec-inprog2', [], /in flight/],
    ['rec-review', [], /not Active/],
    ['rec-live', [], /in flight/],
    ['rec-new', ['--fork', 'Keep v3 or v4'], /names no `fork for Lachy/],
    ['rec-fork', ['--fork', 'Something else'], /names no `fork for Lachy/],
  ]
  for (const [slug, more, re] of cases) {
    const held = fs.existsSync(file(slug)) ? read(slug) : null
    refusal(rec(slug, 'Q?', 'A', 'A', more), re)
    if (held !== null) assert.equal(read(slug), held, slug)
  }
  const held = read('rec-new')
  refusal(rec('rec-new', 'Q?', ' \n\t ', 'A'), /--answer is empty/)
  refusal(rec('rec-new', ' [[rec-new]] ', 'A', 'A'), /--question is empty once its leading \[\[rec-new\]\] is stripped/)
  assert.equal(read('rec-new'), held)
  assert.deepEqual(snap(V), BEFORE, 'only the copy was written')
})

// ---- D13. usage ---------------------------------------------------------------------------------------------------------
test('D13. usage: a bad verb, flag (log\'s included), input, budget, status or written note is exit 2 with one line; a missing vault exit 3', () => {
  ranked()
  const notJson = keep('not-json.json', 'not json\n')
  const scan2 = keep('scan-2.json', JSON.stringify({ ...scanned(), schema: 2 }))
  const rank2 = keep('rank-2.json', JSON.stringify({ ...ranked(), schema: 2 }))
  const plan2 = keep('plan-2.json', JSON.stringify({ ...ok(PLAN()), schema: 2 }))
  refusal(py(['frob']))
  refusal(py([]), /a verb is required: slices \| rounds \| plan \| sessions \| record \| decided-for-you \| log \| preflight \| rank-stamp \| drop \| place$/)
  refusal(py(['log', '--rank', RANK_FILE]), /--scan/)
  refusal(py(['log', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--budget', '5']), /--budget/)
  refusal(py(['rounds', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--budget', '5', '--bogus']))
  refusal(py(['rounds', '--rank', RANK_FILE, '--scan', notJson, '--budget', '5']), /not JSON/)
  refusal(py(['rounds', '--rank', notJson, '--scan', SCAN_FILE, '--budget', '5']), /not JSON/)
  refusal(py(['rounds', '--rank', RANK_FILE, '--scan', scan2, '--budget', '5']), /schema/)
  refusal(py(['plan', '--rank', rank2, '--scan', SCAN_FILE]), /schema/)
  refusal(py(['rounds', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--budget', '-1']), /--budget/)
  refusal(py(['rounds', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--budget', 'lots']), /--budget/)
  refusal(sessions(plan2), /schema/)
  refusal(sessions(notJson), /not JSON/)
  refusal(sessions(PLAN_FILE(), ['--status', 'clean-rollout-2026-10-19=14']), /1 to 13/)
  refusal(sessions(PLAN_FILE(), ['--status', 'clean-rollout-2026-10-19=0']), /1 to 13/)
  refusal(sessions(PLAN_FILE(), ['--status', 'unknown=6']), /rollout of the plan/)
  refusal(plan(['--status', 'bad']), /rollout of the scan/)
  refusal(plan(['--status', 'clean-rollout-2026-10-19=14']), /1 to 13/)
  refusal(sessions(PLAN_FILE(), ['--open', 'Nope']), /--open Nope: no project on the plan's pick list/)
  const noPick = keep('plan-no-pick.json', JSON.stringify({ ...ok(PLAN()), pick: [], pickAsk: [], pickIndex: null }))
  refusal(sessions(noPick, ['--open', 'Act']), /--open Act: no project on the plan's pick list/)
  const unpicked = { ...ok(PLAN()) }
  delete unpicked.pick
  refusal(sessions(keep('plan-unpicked.json', JSON.stringify(unpicked))), /has no pick list/)
  refusal(sessions(PLAN_FILE(), ['--wrote', path.join(V, 'Work', 'Projects', 'Act.md')]), /directly in/)
  refusal(sessions(PLAN_FILE(), ['--wrote', path.join(TASKS, 'Archive', 'Rollouts', 'arch-rollout-2026-10-01.md')]), /directly in/)
  refusal(py(['record', '--task', 'rec-new', '--question', 'Q', '--answer', 'A', '--recommended', 'A', '--today', 'soon', '--vault', V]), /--today/)
  const none = path.join(S, 'no-vault')
  for (const run of [py(['rounds', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--budget', '5', '--vault', none]),
    py(['plan', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--vault', none]),
    sessions(PLAN_FILE(), ['--vault', none]),
    py(['record', '--task', 'x', '--question', 'Q', '--answer', 'A', '--recommended', 'A', '--vault', none])]) {
    refusal(run, /no vault/, 3)
  }
})

// ---- D14. read-only and determinism -----------------------------------------------------------------------------------
test('D14. read-only and determinism: rounds, plan and sessions write nothing in the vault, and reruns are byte-equal', () => {
  ranked()
  assert.ok(!('PYTHONDONTWRITEBYTECODE' in env), 'the runs leave bytecode to the script')
  const runs = [
    () => rounds(30),
    () => plan(['--decided', 'act-call', '--unparked', 'ParkA', '--signed', 'gate-so']),
    () => sessions(SIGNED_FILE(), ['--wrote', WROTE_PAR, '--wrote', WROTE_SER, '--status', 'clean-rollout-2026-10-19=13', '--open', 'Act']),
    () => py(['decided-for-you', '--rank', RANK_FILE, '--tasks', 'act-a,act-call,grl-a']),
  ]
  for (const run of runs) {
    const a = run()
    assert.equal(a.status, 0, a.stderr)
    assert.equal(run().stdout, a.stdout)
  }
  const d = path.join(S, 'slices-again')
  const s1 = py(['slices', '--scan', SCAN_FILE, '--dir', d])
  fs.rmSync(d, { recursive: true, force: true })
  assert.equal(py(['slices', '--scan', SCAN_FILE, '--dir', d]).stdout, s1.stdout)
  assert.deepEqual(snap(V), BEFORE, 'the vault is untouched')
  assert.deepEqual(pycache(), PYCACHE_BEFORE, 'no bytecode written beside the scripts')
})

// ---- D15. Acceptance: sessions start on the allow-list ----------------------------------------------------------------
test('D15. acceptance: sessions starts written notes, live rollouts only on the allow-list behind the plan holds, orients last', () => {
  const wrote = ok(sessions(PLAN_FILE(), ['--wrote', WROTE_PAR, '--wrote', WROTE_SER, '--wrote', WROTE_CX]))
  const [par, ser, cx] = wrote.items
  assert.deepEqual([par.kind, par.rollout, par.cwd, par.prompt, par.manual, par.title],
    ['execute', 'wrote-par-rollout-2026-10-20', path.join(S, 'root-act'), '/thread:execute [[wrote-par-rollout-2026-10-20]]', false,
      'Execute: wrote-par-rollout-2026-10-20'])
  assert.deepEqual([ser.kind, ser.cwd, ser.alias, ser.manual, ser.title], ['leg', W1, 'cc-thread', false, 'Leg 1: wrote-ser-rollout-2026-10-20'])
  assert.equal(ser.launch, `cc-thread from ${W1}`, 'an in-place Leg 1 item carries its launch line')
  assert.ok(ser.prompt.startsWith('/thread:execute [[wrote-ser-rollout-2026-10-20]]\n'))
  // P44-4 (ADR 0076 d4): orient-all § 7 step 4 lists a Leg item on the Chorus Stage by its vault-relative note.
  assert.equal(ser.note, 'Work/Tasks/wrote-ser-rollout-2026-10-20.md', 'a Leg item names the note § 7 step 4 stamps')
  assert.deepEqual([cx.kind, cx.alias, cx.manual], ['leg', 'cx-ops', true])
  // The allow-list, on the clean rollout.
  const CLEAN = 'clean-rollout-2026-10-19'
  for (let n = 1; n <= 13; n++) {
    const j = ok(sessions(PLAN_FILE(), ['--status', `${CLEAN}=${n}`]))
    const item = j.items.find((x) => x.rollout === CLEAN)
    const want = { 6: 'execute', 7: 'repair', 11: 'repair', 13: 'execute' }[n]
    assert.equal(item?.kind, want, `action ${n}`)
    const left = j.left.find((x) => x.rollout === CLEAN)
    assert.equal(left ? left.action : null, want ? null : n, `action ${n} left`)
    if (item) assert.equal(item.prompt, `/thread:${want === 'repair' ? 'repair' : 'execute'} [[${CLEAN}]]`)
  }
  const one = (planPath, slug, n) => {
    const j = ok(sessions(planPath, ['--status', `${slug}=${n}`]))
    return { item: j.items.find((x) => x.rollout === slug), left: j.left.find((x) => x.rollout === slug) }
  }
  const vetoes = [
    ['paused-rollout-2026-10-19', 8, 'paused'], ['live-rollout-2026-10-19', 13, 'live queue'],
    ['live-rollout-2026-10-19', 6, 'live queue'], ['stamped-rollout-2026-10-19', 13, 'start stamp'],
    ['drain-rollout-2026-10-19', 9, 'draining'], ['sup-rollout-2026-10-18', 7, 'superseded'],
    ['ser-rollout-2026-10-19', 13, 'serial'],
  ]
  for (const [slug, n, hold] of vetoes) {
    const r = one(PLAN_FILE(), slug, n)
    assert.equal(r.item, undefined, `${slug} ${n}`)
    assert.ok(r.left.holds.includes(hold), `${slug}: ${JSON.stringify(r.left)}`)
    assert.equal(r.left.action, n)
  }
  assert.match(one(PLAN_FILE(), 'paused-rollout-2026-10-19', 8).left.why, /paused by you: the reinstate is yours/)
  assert.match(one(PLAN_FILE(), 'signoff-rollout-2026-10-19', 8).left.why, /a gate is still unsigned/)
  const re = one(SIGNED_FILE(), 'signoff-rollout-2026-10-19', 8)
  assert.deepEqual([re.item?.kind, re.item?.prompt], ['execute', '/thread:execute [[signoff-rollout-2026-10-19]]'])
  assert.equal(one(PLAN_FILE(), 'live-rollout-2026-10-19', 7).item?.kind, 'repair', 'repair runs beside a live lead')
  // A sign-off pause every gate signed but another hold stands on (a start stamp: the Stage starts it; serial: Legs
  // run it) gets no item at action 8: the reinstate needs canExecute too. Two copies of the sign-off rollout, each with
  // one more line, in a vault copy and a scan copy that carry them.
  const VS = copyVault('signoff-held')
  const so = fs.readFileSync(path.join(TASKS, 'signoff-rollout-2026-10-19.md'), 'utf8')
  const sc = scanned()
  const soRow = sc.rollouts.find((r) => r.slug === 'signoff-rollout-2026-10-19')
  const HELD = { 'sostamp-rollout-2026-10-19': ['\nstart: unattended', 'start stamp'], 'soserial-rollout-2026-10-19': ['\nshape: serial', 'serial'] }
  for (const [slug, [line]] of Object.entries(HELD)) {
    assert.ok(so.includes('\npaused_for: sign-off'))
    write(path.join(VS, 'Work', 'Tasks', `${slug}.md`), so.replace('\npaused_for: sign-off', `\npaused_for: sign-off${line}`))
    sc.rollouts.push({ ...structuredClone(soRow), slug, note: `Work/Tasks/${slug}.md` })
  }
  const heldPlan = ok(py(['plan', '--rank', RANK_FILE, '--scan', keep('scan-signoff-held.json', JSON.stringify(sc)), '--vault', VS,
    '--signed', 'gate-so']))
  const heldFile = keep('plan-signoff-held.json', JSON.stringify(heldPlan))
  for (const [slug, [, hold]] of Object.entries(HELD)) {
    const r = rolloutOf(heldPlan, slug)
    assert.deepEqual([r.reinstate, r.canExecute, r.holds.includes('paused'), r.holds.includes(hold)], [true, false, true, true], slug)
    for (const n of [8, 6, 13]) {
      const got = one(heldFile, slug, n)
      assert.equal(got.item, undefined, `${slug} at action ${n}`)
      assert.ok(got.left.holds.includes(hold), `${slug}: ${JSON.stringify(got.left)}`)
    }
    assert.equal(one(heldFile, slug, 8).left.why, `status action 8 (\`paused\`): every gate signed, but held by ${hold}`)
  }
  assert.equal(one(heldFile, 'signoff-rollout-2026-10-19', 8).item?.kind, 'execute', 'the signed sign-off pause alone reinstates')
  // No --status: status unread.
  const bare = ok(sessions(PLAN_FILE()))
  assert.deepEqual(bare.left.map((x) => [x.action, x.why]).filter(([a]) => a !== null), [])
  assert.equal(bare.left.length, ok(PLAN()).rollouts.length)
  // Order: written notes, live executes, repairs, orients last. Act and Bo are small projects with an Orient task, so
  // each is on the pick list and gets its orient only when ticked (ADR 0061).
  assert.ok(!bare.items.some((x) => x.kind === 'orient'), 'no orient starts unticked')
  const all = ok(sessions(SIGNED_FILE(), ['--wrote', WROTE_PAR, '--wrote', WROTE_SER, '--status', 'signoff-rollout-2026-10-19=8',
    '--status', `${CLEAN}=11`, '--status', 'live-rollout-2026-10-19=7', '--open', 'Act', '--open', 'Bo']))
  assert.deepEqual(all.items.map((x) => [x.kind, x.rollout ?? x.project]), [
    ['execute', 'wrote-par-rollout-2026-10-20'], ['leg', 'wrote-ser-rollout-2026-10-20'],
    ['execute', 'signoff-rollout-2026-10-19'], ['repair', CLEAN], ['repair', 'live-rollout-2026-10-19'],
    ['orient', 'Act'], ['orient', 'Bo']])
  const act = all.items.find((x) => x.kind === 'orient' && x.project === 'Act')
  assert.equal(act.prompt, `/thread:orient [[Act]]\norient-all wrote [[wrote-par-rollout-2026-10-20]] for this project on ${TODAY} ` +
    `and is starting its execute; leave that rollout to it, its tasks are in flight.\n${PICKED_SMALL('1 Orient task')}`)
  assert.equal(act.why, 'ticked on the pick list')
  const bo = all.items.find((x) => x.project === 'Bo')
  assert.equal(bo.prompt, `/thread:orient [[Bo]]\n${PICKED_SMALL('1 Orient task')}`)
  // p66-1: no repo, area or alias, and an empty HOME, so no folder: it is manual and names each miss.
  assert.deepEqual([bo.cwd, bo.cwdFrom, bo.manual, bo.notStarted], [null, null, true,
    'no folder: home: no qualifying repo; projects: no area; launch: no alias; repos: no declared folder below ~/Projects'])
  assert.equal(ok(sessions(PLAN_FILE(), ['--open', 'Act'])).items.find((x) => x.project === 'Act').prompt,
    `/thread:orient [[Act]]\n${PICKED_SMALL('1 Orient task')}`)
  for (const x of all.items) {
    assert.ok(x.title.length <= 60, x.title)
    assert.ok(x.tldr && !x.tldr.includes('/'), `a tldr with no paths: ${x.tldr}`)
  }
})

// ---- D15b. A serial note in Chain copies (ADR 0067 d2) ----------------------------------------------------------------
test('D15b. sessions: a serial note in Chain copies opens Leg 1 in row 1\'s folder inside its copy, with its paste line; a malformed chain_copies: is manual', () => {
  const VC = copyVault('chain-copies')
  const W3 = path.join(S, 'w3')
  const COPY = path.join(S, 'chains', 'w3-copy-rollout-2026-10-20')
  const aliases = path.join(S, 'launch-aliases.zsh')
  write(aliases, `alias cc-thread='cd ~/repos/tools/thread-skill && cc --add-dir "$HOME/v"'\n`)
  const note = (slug, copies) => {
    const p = path.join(VC, 'Work', 'Tasks', `${slug}.md`)
    write(p, fm(`tags:\n  - rollout\nstatus: open\nshape: serial\nchain_copies: ${copies}\nprotocol_version: 5\nprojects:\n  - "[[Ser]]"`,
      QUEUE('cc-thread', path.join(W3, 'sub'))))
    return p
  }
  const good = note('copy-rollout-2026-10-20', `["${W3} -> ${COPY}"]`)
  const bad = note('badcopy-rollout-2026-10-20', `["${W3}"]`)
  const j = ok(py(['sessions', '--plan', PLAN_FILE(), '--vault', VC, '--wrote', good, '--wrote', bad], { THREAD_LAUNCH_ALIASES: aliases }))
  const [leg, broken] = j.items
  assert.deepEqual([leg.kind, leg.cwd, leg.alias, leg.manual], ['leg', path.join(COPY, 'sub'), 'cc-thread', false])
  assert.equal(leg.launch, `cd ${path.join(COPY, 'sub')} && cc --add-dir "$HOME/v"`, 'the copy\'s paste line, never the alias itself')
  assert.deepEqual([broken.kind, broken.cwd, broken.manual], ['leg', path.join(W3, 'sub'), true])
  assert.match(broken.why, /^chain_copies: .*: fix the note$/)
})

// ---- D15c. An orient item opens in its own project's folder (p66-1) ---------------------------------------------------
// Its own vault VO and HOME HO, a hand-made plan whose pick list holds one small project per rung, a launch-folders file
// LF, and a fake `git` first on PATH that marks any run: the rungs read no git (thread-placement's Estate is never built).
test('D15c. sessions: an orient item\'s cwd is the first folder rung that answers (home, projects, launch, repos); with none it is manual and names each miss', () => {
  const VO = path.join(S, 'vo')
  const HO = path.join(S, 'home-orient')
  const LAUNCH = (x) => path.join(S, 'launch', x)
  const list = (key, items) => `\n${key}:${items.map((x) => `\n  - ${x}`).join('')}`
  const PO = (name, rest = '', tags = ['project']) => write(path.join(VO, 'Work', 'Projects', `${name}.md`),
    fm(`${list('tags', tags).slice(1)}\nstatus: active${rest}`))
  PO('Homed', `\narea: Zone\nlaunch: cc-homed${list('repos', ['~/repos/homed', '~/Projects/HomedDir'])}`)
  PO('Areaed', `\narea: Zone\nlaunch: cc-areaed${list('repos', ['~/Projects/AreaedDir'])}`)
  PO('Aliased', `\nlaunch: cc-aliased${list('repos', ['~/Projects/AliasedDir'])}`)
  PO('Plain', '\nlaunch: cc-plain')
  PO('Declared', `\narea: Art${list('repos', ['~/.agents/declared', '~/Projects/NotThere', '~/Projects/Declared'])}`)
  PO('UnknownAlias', '\nlaunch: cc-nope')
  PO('Folderless', `\narea: Zone\nlaunch: claude${list('repos', ['~/Projects', '~/Projects/_archive/Folderless'])}`)
  PO('Gone', `\narea: Zone\nlaunch: cc-gone${list('repos', ['~/repos/homed'])}`, ['project', 'archived'])
  PO('GoneBare', '', ['project', 'archived'])
  for (const d of [['repos', 'homed', '.git'], ['Projects', 'Zone', 'Homed'], ['Projects', 'HomedDir'], ['Projects', 'Zone', 'Areaed'],
    ['Projects', 'AreaedDir'], ['Projects', 'AliasedDir'], ['.agents', 'declared'], ['Projects', 'Declared'],
    ['Projects', '_archive', 'Folderless'], ['Projects', 'Zone', 'Gone']]) mkdir(path.join(HO, ...d))
  for (const x of ['homed', 'areaed', 'aliased', 'gone', 'plain']) mkdir(LAUNCH(x))
  const LF = keep('launch-folders.json', JSON.stringify({
    by_alias: Object.fromEntries(['homed', 'areaed', 'aliased', 'gone'].map((x) => [`cc-${x}`, LAUNCH(x)])),
    plain_aliases: { 'cc-plain': LAUNCH('plain') } }))
  const NAMES = ['Homed', 'Areaed', 'Aliased', 'Plain', 'Declared', 'UnknownAlias', 'Folderless', 'Gone', 'GoneBare']
  const planO = keep('plan-orient.json', JSON.stringify({ schema: 1, vault: VO, today: TODAY, rollouts: [], orient: [], schedule: [],
    pick: NAMES.map((name) => ({ name, note: `Work/Projects/${name}.md`, link: name, own: false, orient: 1, rollouts: [] })) }))
  const RAN = path.join(S, 'git-ran')
  write(path.join(S, 'fakebin', 'git'), `#!/bin/sh\n: > "${RAN}"\n`)
  fs.chmodSync(path.join(S, 'fakebin', 'git'), 0o755)
  const run = (more) => ok(py(['sessions', '--plan', planO, ...more], { HOME: HO, PATH: `${path.join(S, 'fakebin')}:${env.PATH}` }))
  const j = run(['--launch-folders', LF, ...NAMES.flatMap((n) => ['--open', n])])
  assert.deepEqual(j.items.map((x) => [x.kind, x.project]), NAMES.map((n) => ['orient', n]))
  const by = Object.fromEntries(j.items.map((x) => [x.project, x]))
  const FOUND = {
    Homed: [path.join(HO, 'repos', 'homed'), 'home'], // the thread home beats ~/Projects, the alias and the declared folder
    Areaed: [path.join(HO, 'Projects', 'Zone', 'Areaed'), 'projects'], // ~/Projects/<Area>/<Project> beats the alias and repos
    Aliased: [LAUNCH('aliased'), 'launch'], // no thread home, an alias: its folder (the task's Verify), ahead of repos
    Plain: [LAUNCH('plain'), 'launch'], // an alias in plain_aliases
    Declared: [path.join(HO, 'Projects', 'Declared'), 'repos'], // past one outside ~/Projects and one missing
    Gone: [LAUNCH('gone'), 'launch'], // not live: rungs 1 and 2 would answer, and only the alias is read
  }
  for (const [n, [cwd, from]] of Object.entries(FOUND)) {
    assert.deepEqual([by[n].cwd, by[n].cwdFrom, by[n].manual, 'notStarted' in by[n]], [cwd, from, false, false], n)
  }
  const none = by.Folderless // the task's Verify: neither a thread home nor an alias, so listed not started
  assert.deepEqual([none.cwd, none.cwdFrom, none.manual], [null, null, true])
  assert.equal(none.notStarted, 'no folder: home: no qualifying repo; projects: ~/Projects/Zone/Folderless missing; launch: no alias; ' +
    'repos: no declared folder below ~/Projects')
  assert.deepEqual([none.prompt, none.why], [`/thread:orient [[Folderless]]\n${PICKED_SMALL('1 Orient task')}`, 'ticked on the pick list'])
  assert.deepEqual([by.UnknownAlias.cwd, by.UnknownAlias.manual], [null, true])
  assert.match(by.UnknownAlias.notStarted, /; launch: UnknownAlias: unknown alias cc-nope: /)
  assert.deepEqual([by.GoneBare.cwd, by.GoneBare.manual, by.GoneBare.notStarted],
    [null, true, 'no folder: Work/Projects/GoneBare.md is not a live project note; launch: no alias'])
  // A launch-folders file that is missing fails the launch rung alone, with resolve_launch's reason.
  const bare = run(['--open', 'Plain']).items[0]
  assert.equal(bare.cwd, null)
  assert.match(bare.notStarted, /^no folder: home: no qualifying repo; projects: no area; launch: Plain: launch alias cc-plain needs .*launch-folders\.json, which is missing or unreadable/)
  assert.ok(!fs.existsSync(RAN), 'no git ran')
  // The sibling: a repair item with no Project root is manual, as an execute item is.
  const pj = JSON.parse(fs.readFileSync(PLAN_FILE(), 'utf8'))
  pj.rollouts.find((r) => r.slug === 'clean-rollout-2026-10-19').projectRoot = null
  const repair = ok(sessions(keep('plan-no-root.json', JSON.stringify(pj)), ['--status', 'clean-rollout-2026-10-19=7'])).items[0]
  assert.deepEqual([repair.kind, repair.cwd, repair.manual], ['repair', null, true])
})

// ---- D16. log: the Grade log (p25-4) ----------------------------------------------------------------------------------
test('D16. log: one grade line per graded task, Orient included, under one pass; reruns, a half pass, a dry run, a titled name (keyed), a name with no key (skipped) and refusals', () => {
  const rk = ranked()
  const sc = scanned()
  const evOf = (name) => path.join(S, 'grade-ev', name)
  const log = (rankFile, scanFile, ev, more = []) => py(['log', '--rank', rankFile, '--scan', scanFile, ...more], { THREAD_EVENTS_DIR: ev })
  const fileOf = (ev) => path.join(ev, 'grades.jsonl')
  const linesOf = (ev) => fs.readFileSync(fileOf(ev), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  const PASS = /g-\d{8}T\d{6}Z-[0-9a-f]{6}/
  // The real rank and scan: one line per rank task, in rank order, Orient included.
  const EV = evOf('one')
  const first = log(RANK_FILE, SCAN_FILE, EV)
  assert.equal(first.status, 0, first.stderr)
  assert.equal(first.stderr, '')
  assert.match(first.stdout, new RegExp(`^logged ${rk.tasks.length} grade\\(s\\), pass ${PASS.source}\\n$`))
  const lines = linesOf(EV)
  assert.deepEqual(lines.map((l) => l.task), rk.tasks.map((t) => t.slug.toLowerCase()))
  assert.ok(lines.some((l) => l.grade === 'Orient') && lines.some((l) => l.grade === 'Ready'), 'Orient and Ready both logged')
  for (const k of ['pass', 'ts', 'digest']) assert.equal(new Set(lines.map((l) => l[k])).size, 1, `one ${k}`)
  assert.match(lines[0].pass, new RegExp(`^${PASS.source}$`))
  assert.match(lines[0].digest, /^[0-9a-f]{12}$/)
  assert.equal(first.stdout.trim().split(' ').at(-1), lines[0].pass)
  const rowOf = Object.fromEntries(sc.tasks.map((r) => [r.slug.toLowerCase(), r]))
  rk.tasks.forEach((t, i) => {
    const l = lines[i]
    const want = { v: 1, rollout: null, kind: 'grade', project: t.home, grade: t.grade, agentGrade: t.agentGrade, shape: t.shape,
      size: t.size, decisions: t.decisions.length, low: t.decisions.filter((d) => d.confidence === 'low').length,
      held: t.blockedBy.length > 0, gates: t.gates }
    for (const [k, v] of Object.entries(want)) assert.deepEqual(l[k], v, `${t.slug}: ${k}`)
    assert.deepEqual(l.raised, t.raised.length ? t.raised.map((r) => r.why) : undefined, `${t.slug}: raised`)
    assert.equal(l.rank, t.rank ?? undefined, `${t.slug}: rank`)
    assert.equal(rowOf[l.task]?.rollout ?? null, null, `${t.slug}: the fixture rows link no rollout`)
    assert.equal(l.linked, undefined)
    assert.deepEqual(['model' in l, 'effort' in l], [false, false], `${t.slug}: no --model, no model (p46-6)`)
  })
  const by = Object.fromEntries(lines.map((l) => [l.task, l]))
  assert.deepEqual([by['act-orient'].grade, by['act-orient'].shape, 'rank' in by['act-orient']], ['Orient', 'serial', false])
  assert.deepEqual([by['act-held'].held, by['act-a'].held, by['act-a'].size, by['act-a'].rank >= 1], [true, false, 'M', true])
  assert.deepEqual([by['act-call'].grade, by['act-call'].decisions, by['grl-a'].grade, by['grl-a'].decisions], ['One call', 1, 'Grill', 2])
  // A rerun of the same pass is `exists`, byte-identical.
  const bytes = fs.readFileSync(fileOf(EV))
  const again = log(RANK_FILE, SCAN_FILE, EV)
  assert.equal(again.status, 0, again.stderr)
  assert.equal(again.stdout, `exists ${lines[0].pass} (${lines.length} grade(s))\n`)
  assert.deepEqual(fs.readFileSync(fileOf(EV)), bytes)
  // A pass whose write stopped half-way: the rerun writes only the missing line, under the same pass and ts.
  fs.writeFileSync(fileOf(EV), bytes.toString('utf8').split('\n').filter(Boolean).slice(0, -1).map((l) => `${l}\n`).join(''))
  const half = log(RANK_FILE, SCAN_FILE, EV)
  assert.equal(half.status, 0, half.stderr)
  assert.equal(half.stdout, `completed ${lines[0].pass}: 1 more\n`)
  assert.deepEqual(fs.readFileSync(fileOf(EV)), bytes, 'the completed pass is the whole pass again')
  // The same rank at another path is another pass ($S is mktemp'd per pass).
  const copy = keep('rank-copy.json', fs.readFileSync(RANK_FILE, 'utf8'))
  const other = log(copy, SCAN_FILE, EV)
  assert.equal(other.status, 0, other.stderr)
  assert.match(other.stdout, /^logged \d+ grade\(s\), pass /)
  const both = linesOf(EV)
  assert.equal(both.length, 2 * lines.length)
  assert.equal(new Set(both.map((l) => l.pass)).size, 2)
  assert.equal(new Set(both.map((l) => l.digest)).size, 2)
  // The rarer fields, from a rank and scan copy: raised whys, gates, low decisions and the linked rollout, normalised; a
  // reserved or non-slug rollout links nothing.
  const rk2 = structuredClone(rk)
  const crown = rk2.tasks.find((t) => t.slug === 'crown-a')
  Object.assign(crown, { grade: 'Grill', gates: ['spend', 'credential'],
    raised: [{ from: 'Ready', to: 'One call', why: 'decisions' }, { from: 'One call', to: 'Grill', why: 'confidence' }],
    decisions: [{ question: 'Q?', recommendation: 'a', options: ['a', 'b'], confidence: 'low', why: 'w' }] })
  const sc2 = structuredClone(sc)
  const setRow = (slug, rollout) => { sc2.tasks.find((r) => r.slug === slug).rollout = rollout }
  setRow('crown-a', 'Crown-Rollout-2026-10-20')
  setRow('crown-b', 'grades')
  setRow('act-a', 'not a slug!')
  const EV2 = evOf('two')
  const two = log(keep('rank-fields.json', JSON.stringify(rk2)), keep('scan-fields.json', JSON.stringify(sc2)), EV2)
  assert.equal(two.status, 0, two.stderr)
  const by2 = Object.fromEntries(linesOf(EV2).map((l) => [l.task, l]))
  assert.deepEqual([by2['crown-a'].grade, by2['crown-a'].gates, by2['crown-a'].raised, by2['crown-a'].decisions, by2['crown-a'].low,
    by2['crown-a'].linked], ['Grill', ['spend', 'credential'], ['decisions', 'confidence'], 1, 1, 'crown-rollout-2026-10-20'])
  assert.deepEqual(['linked' in by2['crown-b'], 'linked' in by2['act-a']], [false, false])
  // A titled note (estate-scan's slug is the raw file stem, so a vault note named with spaces, capitals or an em dash)
  // is logged under run_record's title_key, its exact name kept as `note` (p34-6). Only a name with no key is skipped
  // and named, never a refusal: one with no ASCII letter or digit, or a titled name whose key is another graded task's.
  // A backslash is legal in a macOS note name and slug_of keeps it: it keys like any other separator and is logged.
  const VAULT_NAME = 'Autorun next command after handoff'
  const DASHED = 'Layout broken — library panel stays open'
  const SLASHED = 'Fix C:\\Users path'
  const rk3 = structuredClone(rk)
  rk3.tasks.splice(1, 0, ...[VAULT_NAME, DASHED, SLASHED].map((slug) => ({ ...structuredClone(rk.tasks[0]), slug })))
  const EV5 = evOf('vault-name')
  const rank3 = keep('rank-vault-name.json', JSON.stringify(rk3))
  const named = log(rank3, SCAN_FILE, EV5)
  assert.equal(named.status, 0, named.stderr)
  assert.equal(named.stderr, '')
  const kept5 = linesOf(EV5)
  assert.match(named.stdout, new RegExp(`^logged ${rk3.tasks.length} grade\\(s\\), pass ${PASS.source}\\n$`))
  const keyOf = { [VAULT_NAME]: 'autorun-next-command-after-handoff', [DASHED]: 'layout-broken-library-panel-stays-open',
    [SLASHED]: 'fix-c-users-path' }
  assert.deepEqual(kept5.map((l) => l.task), rk3.tasks.map((t) => keyOf[t.slug] ?? t.slug.toLowerCase()), 'every task logged, in rank order')
  assert.deepEqual(kept5.map((l) => l.note), rk3.tasks.map((t) => (keyOf[t.slug] ? t.slug : undefined)), 'a note only for a titled name')
  const named2 = log(rank3, SCAN_FILE, EV5)
  assert.equal(named2.status, 0, named2.stderr)
  assert.equal(named2.stdout, `exists ${kept5[0].pass} (${rk3.tasks.length} grade(s))\n`)
  assert.equal(linesOf(EV5).length, rk3.tasks.length, 'the rerun writes nothing')
  // Skipped and named: a name with no ASCII letter or digit; a titled name whose key a slug-named task of the pass holds,
  // even ranked before that task (a slug-named task holds its key first, whatever the rank order); and of two titled
  // names with one key, the later in rank order.
  const NOKEY = '!!!'
  const TWIN = rk.tasks[2].slug
  const CLASH = TWIN.replace(/-/g, ' ').toUpperCase()
  const [TITLED, TITLED_TWIN] = ['Fix I rig stream', 'Fix I-rig stream']
  const rk7 = structuredClone(rk3)
  const as = (slug) => ({ ...structuredClone(rk.tasks[0]), slug })
  rk7.tasks.unshift(as(CLASH))
  rk7.tasks.push(as(TITLED), as(NOKEY), as(TITLED_TWIN))
  assert.ok(rk7.tasks.findIndex((x) => x.slug === CLASH) < rk7.tasks.findIndex((x) => x.slug === TWIN), 'the clash ranks first')
  const EV7 = evOf('vault-name-skips')
  const skips = log(keep('rank-vault-name-skips.json', JSON.stringify(rk7)), SCAN_FILE, EV7)
  assert.equal(skips.status, 0, skips.stderr)
  assert.equal(skips.stderr, `estate-dispatch: skipped ${CLASH}: its key '${TWIN.toLowerCase()}' is another graded task's\n`
    + `estate-dispatch: skipped ${NOKEY}: note '${NOKEY}' has no ASCII letter or digit to key it by\n`
    + `estate-dispatch: skipped ${TITLED_TWIN}: its key 'fix-i-rig-stream' is another graded task's\n`)
  assert.equal(skips.stdout.replace(PASS, '<pass>'),
    `logged ${rk3.tasks.length + 1} grade(s), pass <pass>; 3 skipped (no key): ${CLASH}, ${NOKEY}, ${TITLED_TWIN}\n`)
  const kept7 = linesOf(EV7)
  assert.deepEqual(kept7.map((l) => l.task), [...kept5.map((l) => l.task), 'fix-i-rig-stream'], 'the rest are logged')
  assert.deepEqual([kept7.find((l) => l.task === TWIN.toLowerCase()).note, kept7.at(-1).note], [undefined, TITLED],
    'the slug-named task keeps its key, the first titled name its own')
  // A refused field still refuses the whole pass, a skipped name beside it or not.
  const rk4 = structuredClone(rk3)
  rk4.tasks[0].grade = 'Maybe'
  const EV6 = evOf('vault-name-refused')
  refusal(log(keep('rank-vault-name-bad.json', JSON.stringify(rk4)), SCAN_FILE, EV6), /refused the grade line/)
  assert.ok(!fs.existsSync(EV6), 'nothing written')
  // --dry-run prints the lines and writes nothing.
  const EV3 = evOf('dry')
  const dry = log(RANK_FILE, SCAN_FILE, EV3, ['--dry-run'])
  assert.equal(dry.status, 0, dry.stderr)
  assert.equal(dry.stdout.split('\n').filter((l) => l.startsWith('would log grade ')).length, rk.tasks.length)
  assert.match(dry.stdout, /^dry run, nothing written: logged \d+ grade\(s\), pass /m)
  assert.ok(!fs.existsSync(EV3), 'a dry run creates nothing')
  // A rank or scan that is not JSON, or of another schema: exit 2, nothing written.
  const notJson = keep('log-not-json.json', 'nope\n')
  const scanSchema = keep('log-scan-2.json', JSON.stringify({ ...sc, schema: 2 }))
  const EV4 = evOf('refused')
  refusal(log(notJson, SCAN_FILE, EV4), /not JSON/)
  refusal(log(RANK_FILE, scanSchema, EV4), /schema/)
  refusal(log(keep('rank-bad-grade.json', JSON.stringify({ ...rk, tasks: [{ ...rk.tasks[0], grade: 'Maybe' }] })), SCAN_FILE, EV4), /refused/)
  assert.ok(!fs.existsSync(EV4), 'nothing written')
  // An events dir under a regular file: run_record warns and nothing lands, exit 1; the vault is untouched.
  const blocker = keep('events-blocker', 'a file\n')
  const blocked = log(RANK_FILE, SCAN_FILE, blocker)
  assert.equal(blocked.status, 1, blocked.stderr)
  assert.equal(blocked.stdout, '')
  assert.match(blocked.stderr, /run_record: warning: cannot write/)
  assert.match(blocked.stderr, /^estate-dispatch: .*grade/m)
  assert.equal(fs.readFileSync(blocker, 'utf8'), 'a file\n')
  assert.deepEqual(snap(V), BEFORE, 'the vault is untouched')
})

// ---- The Pre-flight fixture (D17-D21; schedule § 1.5, ADR 0047) --------------------------------------------------
// Its own vault VF, scanned with --deadline 0 like V: project Pf and a live, never-started prior rollout `prior`.
// r Ready, c One call, g a Grill of two decisions, o Orient; d1 depends on o and d2 on d1; q open and linked to the
// prior (carried, still queued); s in_progress and linked to it (carried, started), depending on o; u open and left
// ungraded; co a One call and uo open and ungraded, both depending on o, so they leave whatever Lachy answers; e
// linked to the prior at an empty status; x open and never named. The rank is the real one, run with
// `--superseding prior` as schedule § 1.5 runs it. record writes only copies of VF, log only its own events dir.
const VF = path.join(S, 'vf')
const VF_TASKS = path.join(VF, 'Work', 'Tasks')
const TF = (slug, status, rest = '') => write(path.join(VF_TASKS, `${slug}.md`),
  fm(`tags:\n  - task\nstatus: ${status}\nprojects:\n  - "[[Pf]]"${rest}`, `\n# Task ${slug}\n`))
write(path.join(VF, 'Work', 'Projects', 'Pf.md'), fm('tags:\n  - project\nstatus: active'))
write(path.join(VF_TASKS, 'prior.md'), fm('tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[Pf]]"'))
const CARRIED = '\nrollout: "[[prior]]"'
for (const s of ['r', 'c', 'g', 'o', 'u', 'x']) TF(s, 'open')
TF('d1', 'open', links('depends-on', ['o']))
TF('d2', 'open', links('depends-on', ['d1']))
TF('q', 'open', CARRIED)
TF('s', 'in_progress', CARRIED + links('depends-on', ['o']))
TF('e', '', CARRIED)
TF('co', 'open', links('depends-on', ['o']))
TF('uo', 'open', links('depends-on', ['o']))
const PF = ['r', 'c', 'g', 'o', 'd1', 'd2', 'q', 's', 'u', 'co', 'uo']
const vfScanRun = spawnSync('python3', [SCAN, '--vault', VF, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
const VF_SCAN = path.join(S, 'pf', 'scan.json')
if (vfScanRun.status === 0) write(VF_SCAN, vfScanRun.stdout)
const VF_GRADES = path.join(S, 'pf', 'grades-01.json')
write(VF_GRADES, JSON.stringify({ project: 'Pf', tasks: [R('r', 'serial'), G('c', 'One call', 'serial', { decisions: one() }),
  G('g', 'Grill', 'serial', { decisions: [D('Schema?', 'flat', ['flat', 'nested']), D('Cache?', 'none', ['none', 'lru'])] }),
  G('o', 'Orient', 'serial'), R('d1', 'serial'), R('d2', 'serial'), R('q', 'serial'),
  G('co', 'One call', 'serial', { decisions: one('Which side?') })] }, null, 2) + '\n')
const VF_RANK = path.join(S, 'pf', 'rank.json')
const vfRankRun = vfScanRun.status === 0 ? spawnSync('python3', [RANK, 'rank', '--scan', VF_SCAN, '--today', TODAY, '--grades', VF_GRADES,
  '--superseding', 'prior'], { encoding: 'utf8', cwd: S, env, timeout: 60000 }) : null
if (vfRankRun?.status === 0) write(VF_RANK, vfRankRun.stdout)
const pfRanked = () => {
  assert.equal(vfScanRun.status, 0, vfScanRun.stderr)
  assert.equal(vfRankRun?.status, 0, vfRankRun?.stderr)
  return JSON.parse(vfRankRun.stdout)
}
const VF_BEFORE = snap(VF)
const preflight = (more = [], rankFile = VF_RANK, scanFile = VF_SCAN) =>
  py(['preflight', '--rank', rankFile, '--scan', scanFile, ...more])
const PRE = (more = []) => { pfRanked(); return preflight(['--tasks', PF.join(','), '--kept', 's', ...more]) }
const outOf = (j) => j.out.map((o) => [o.slug, o.why, o.via ?? null])
// A copy of a fixture vault whose notes take `lines` (appended as written), each answer in `answers` recorded through
// the real `record`, and a copy of the scan pointing at it: preflight reads a decided One call's or Grill's note in the
// scan's vault (p51-4).
function recordedIn(name, src, scanFile, answers, lines = {}) {
  const dir = path.join(S, 'recorded', name)
  fs.cpSync(src, dir, { recursive: true })
  for (const [slug, text] of Object.entries(lines)) fs.appendFileSync(path.join(dir, 'Work', 'Tasks', `${slug}.md`), text)
  for (const [slug, question, answer, more = []] of answers) {
    const w = py(['record', '--task', slug, '--question', `[[${slug}]] ${question}`, '--answer', answer, '--recommended', answer,
      '--today', TODAY, '--vault', dir, ...more])
    assert.equal(w.status, 0, w.stderr)
  }
  return keep(`scan-${name}.json`, JSON.stringify({ ...JSON.parse(fs.readFileSync(scanFile, 'utf8')), vault: dir }))
}

// ---- D17. slices: the Pre-flight's graded set -----------------------------------------------------------------------
test('D17. slices --tasks keeps only the named gradeable tasks; --superseding makes a carried queued one gradeable', () => {
  assert.equal(vfScanRun.status, 0, vfScanRun.stderr)
  const sl = (name, more) => py(['slices', '--scan', VF_SCAN, '--dir', path.join(S, 'pf', name), '--tasks', 'r,c,g', '--tasks',
    'o,d1,d2,q,s,u,zz', ...more])
  const fileTasks = (j) => j.homes.flatMap((h) => JSON.parse(fs.readFileSync(h.file, 'utf8')).tasks.map((t) => t.slug))
  const plain = ok(sl('plain', []))
  assert.deepEqual(plain.homes.map((h) => [h.project, h.tasks]), [['Pf', ['c', 'd1', 'd2', 'g', 'o', 'r', 'u']]])
  assert.deepEqual(fileTasks(plain), ['c', 'd1', 'd2', 'g', 'o', 'r', 'u'])
  // Each named task the scan holds carries its note; one with no note at all is `not in the scan`, with none.
  assert.deepEqual(plain.notGradeable, [{ slug: 'q', why: 'in flight', note: 'Work/Tasks/q.md' },
    { slug: 's', why: 'in flight', note: 'Work/Tasks/s.md' }, { slug: 'zz', why: 'not in the scan' }])
  const sup = ok(sl('sup', ['--superseding', 'prior']))
  assert.deepEqual(fileTasks(sup), ['c', 'd1', 'd2', 'g', 'o', 'q', 'r', 'u'])
  assert.deepEqual(sup.notGradeable, [{ slug: 's', why: 'in flight', note: 'Work/Tasks/s.md' }, { slug: 'zz', why: 'not in the scan' }])
  // gradeable and skipped still count the whole scan: x, co and uo are gradeable and named nowhere; e and s are skipped.
  assert.deepEqual([plain.gradeable, plain.skipped, sup.gradeable, sup.skipped], [10, 3, 11, 2])
  assert.ok(!fileTasks(sup).includes('x'), 'x is in no file')
  // Without --tasks: no notGradeable key, every gradeable task sliced (orient-all § 2's call, unchanged).
  const all = ok(py(['slices', '--scan', VF_SCAN, '--dir', path.join(S, 'pf', 'all')]))
  assert.ok(!('notGradeable' in all))
  assert.ok(fileTasks(all).includes('x'))
  // Rerunning into the same dir is exit 2, nothing written.
  refusal(sl('sup', ['--superseding', 'prior']), /already holds/)
})

// ---- D18. preflight: the queue, what leaves, and the round ------------------------------------------------------------
test('D18. preflight: Ready and kept tasks queue, One calls and Grills wait on the round, Orient leaves with its Dependent closure, unasked', () => {
  const rk = pfRanked()
  assert.deepEqual(rk.skipped.map((x) => x.slug).sort(), ['e', 's'], 'q is graded under --superseding prior')
  const j = ok(PRE())
  assert.equal(j.schema, 1)
  assert.deepEqual(j.queue, ['r', 'q', 's'])
  assert.deepEqual(outOf(j), [['c', 'undecided', null], ['g', 'undecided', null], ['o', 'orient', null], ['d1', 'dependency', 'o'],
    ['d2', 'dependency', 'd1'], ['u', 'ungraded', null], ['co', 'dependency', 'o'], ['uo', 'dependency', 'o']])
  const o = j.out.find((x) => x.slug === 'o')
  assert.deepEqual([o.grade, o.home, o.note], ['Orient', 'Pf', 'Work/Tasks/o.md'])
  assert.equal(j.out.find((x) => x.slug === 'u').reason, 'no grade')
  assert.deepEqual(j.tasks.map((t) => [t.slug, t.in, t.why]), [['r', true, 'ready'], ['c', false, 'undecided'], ['g', false, 'undecided'],
    ['o', false, 'orient'], ['d1', false, 'dependency'], ['d2', false, 'dependency'], ['q', true, 'ready'], ['s', true, 'kept'],
    ['u', false, 'ungraded'], ['co', false, 'dependency'], ['uo', false, 'dependency']])
  assert.deepEqual(j.counts, { candidates: 11, graded: 8, ready: 4, oneCall: 2, grill: 1, orient: 1, drop: 0, ungraded: 2, kept: 1,
    decided: 0, in: 3, out: 8 })
  // co (a One call) and uo (ungraded) depend on o, so they leave whatever Lachy answers: out through o, never asked.
  assert.deepEqual(j.out.filter((x) => ['co', 'uo'].includes(x.slug)), [
    { slug: 'co', grade: 'One call', why: 'dependency', via: 'o', note: 'Work/Tasks/co.md' },
    { slug: 'uo', grade: null, why: 'dependency', via: 'o', reason: 'no grade', note: 'Work/Tasks/uo.md' }])
  // One question per call: the One call, the Grill's two decisions, then the ungraded task; the recommendation first.
  assert.ok(j.asks.every((call) => call.length === 1), 'one question per AskUserQuestion call')
  const qs = j.asks.map((call) => call[0])
  assert.deepEqual(qs.map((q) => [q.question, q.header, q.multiSelect]), [
    [`[[c]] Which way?`, 'One call', false],
    [`[[g]] (1/2) Schema?`, 'Grill', false],
    [`[[g]] (2/2) Cache?`, 'Grill', false],
    [`[[u]] could not be graded (no grade): leave it out of this rollout, or queue it as it stands?`, 'Ungraded', false]])
  assert.deepEqual(qs.map((q) => q.options.map((x) => x.label)), [['left (Recommended)', 'right'], ['flat (Recommended)', 'nested'],
    ['none (Recommended)', 'lru'], ['Leave it out (Recommended)', 'Queue it as it stands']])
  for (const q of qs) assert.ok(q.header.length <= 12 && q.options.every((x) => x.label.length <= 40))
  for (const name of ['r', 'q', 's', 'o', 'd1', 'd2', 'co', 'uo']) assert.ok(!qs.some((q) => q.question.includes(`[[${name}]]`)), `no question names ${name}`)
  assert.ok(!j.index.some((x) => ['co', 'uo'].includes(x.slug)), 'no index entry for co or uo')
  // The index: each question to its task, its decision, its labels' full texts and the recommendation.
  assert.deepEqual(j.index.map((x) => [x.kind, x.slug, x.k ?? null, x.n ?? null, x.recommended, x.decision.question]), [
    ['one-call', 'c', null, null, 'left', 'Which way?'], ['grill', 'g', 1, 2, 'flat', 'Schema?'], ['grill', 'g', 2, 2, 'none', 'Cache?'],
    ['ungraded', 'u', null, null, 'Leave it out', 'could not be graded (no grade): leave it out of this rollout, or queue it as it stands?']])
  assert.deepEqual(j.index.map((x) => x.question), qs.map((q) => q.question))
  assert.deepEqual(j.index[0].texts, ['left', 'right'])
  assert.deepEqual(j.index[3].texts, ['Leave it out', 'Queue it as it stands'])
  assert.equal(j.index[0].note, 'Work/Tasks/c.md')
  // A started carried task that depends on a task left out keeps its place and is named once.
  assert.equal(j.warnings.length, 1)
  assert.match(j.warnings[0], /^\[\[s\]\] .*\[\[o\]\]/)
  // Without --kept s, s is ungraded (the ranker skipped it in flight), and it depends on o: out through o, unasked.
  const noKept = ok(preflight(['--tasks', PF.join(',')]))
  assert.deepEqual(noKept.queue, ['r', 'q'])
  assert.deepEqual(noKept.out.find((x) => x.slug === 's'),
    { slug: 's', grade: null, why: 'dependency', via: 'o', reason: 'in flight', note: 'Work/Tasks/s.md' })
  assert.ok(!noKept.asks.some((call) => call[0].question.includes('[[s]]')), 'no question names s')
  assert.deepEqual(noKept.warnings, [])
  // With o no candidate, s waits on it (open, on no live rollout: nobody is building it), so it is out, never asked
  // (schedule § 3); kept, it keeps its place and is named.
  const alone = ok(preflight(['--tasks', 'r,s']))
  assert.deepEqual(outOf(alone), [['s', 'waits', 'o']])
  assert.deepEqual(alone.asks, [])
  assert.deepEqual(ok(preflight(['--tasks', 'r,s', '--kept', 's'])).warnings, ['[[s]] keeps its place (a carried task that has ' +
    'started) but waits on [[o]] (open, on no live rollout), which nobody is building'])
  // A carried task at an empty status: carry queues it, but the ranker skips it (in flight, as still_to_start reads
  // `open` alone). Its reason is its status, the real cause, never `in flight`.
  const empty = ok(preflight(['--tasks', 'r,e']))
  assert.deepEqual(empty.out, [{ slug: 'e', grade: null, why: 'ungraded', reason: 'status outside Active', note: 'Work/Tasks/e.md' }])
  assert.deepEqual(empty.asks.map((call) => call[0].question),
    [`[[e]] could not be graded (status outside Active): leave it out of this rollout, or queue it as it stands?`])
  // The answers in and recorded: c, g and u decided join the queue; o and its closure stay out; nothing is asked.
  const answered = recordedIn('d18', VF, VF_SCAN, [['c', 'Which way?', 'left'], ['g', 'Schema?', 'flat'], ['g', 'Cache?', 'none']])
  const decided = ok(preflight(['--tasks', PF.join(','), '--kept', 's', '--decided', 'c,g', '--decided', 'u'], VF_RANK, answered))
  assert.deepEqual(decided.queue, ['r', 'c', 'g', 'q', 's', 'u'])
  assert.deepEqual(outOf(decided), [['o', 'orient', null], ['d1', 'dependency', 'o'], ['d2', 'dependency', 'd1'],
    ['co', 'dependency', 'o'], ['uo', 'dependency', 'o']])
  assert.deepEqual([decided.asks, decided.index], [[], []])
  assert.equal(decided.tasks.find((t) => t.slug === 'u').why, 'queued as it stands')
  assert.equal(decided.counts.decided, 3)
  // co and uo decided anyway (an answer cannot bring them in): still out through o, and still never asked.
  const overruled = ok(PRE(['--decided', 'co,uo']))
  assert.deepEqual(overruled.queue, ['r', 'q', 's'])
  assert.deepEqual(outOf(overruled).filter((x) => ['co', 'uo'].includes(x[0])), [['co', 'dependency', 'o'], ['uo', 'dependency', 'o']])
  assert.deepEqual(overruled.index.map((x) => x.slug), ['c', 'g', 'g', 'u'])
  assert.deepEqual(overruled.tasks.filter((t) => t.decided).map((t) => [t.slug, t.in, t.why]),
    [['co', false, 'dependency'], ['uo', false, 'dependency']])
  // Orient stays out, decided or not; a --dep adds an edge (schedule § 3's confirmed body dependency).
  assert.ok(ok(PRE(['--decided', 'o'])).out.some((x) => x.slug === 'o' && x.why === 'orient'))
  const dep = ok(PRE(['--dep', 'r=o']))
  assert.deepEqual(dep.out.find((x) => x.slug === 'r'), { slug: 'r', grade: 'Ready', why: 'dependency', via: 'o', note: 'Work/Tasks/r.md' })
  assert.deepEqual(dep.queue, ['q', 's'])
  // Refusals: exit 2 with one line.
  refusal(PRE(['--decided', 'zz']), /--decided zz/)
  refusal(PRE(['--kept', 'zz']), /--kept zz/)
  refusal(PRE(['--dep', 'r']), /--dep r/)
  refusal(PRE(['--dep', 'r=zz']), /--dep r=zz/)
  refusal(preflight(['--tasks', ' , ']), /--tasks/)
  refusal(preflight(['--tasks', 'r'], keep('pf-not-json.json', 'nope\n')), /not JSON/)
  refusal(preflight(['--tasks', 'r'], VF_RANK, keep('pf-scan-2.json', JSON.stringify({ ...JSON.parse(vfScanRun.stdout), schema: 2 }))), /schema/)
  // Byte-deterministic, and it writes nothing.
  assert.equal(PRE(['--decided', 'c']).stdout, PRE(['--decided', 'c']).stdout)
  assert.deepEqual(snap(VF), VF_BEFORE, 'the vault is untouched')
})

// ---- D19. preflight under orient-all ------------------------------------------------------------------------------------
test('D19. preflight under orient-all: a One call the round never reached leaves with its dependants; --decided is cut to the candidates', () => {
  ranked()
  // act-call ranks below the Lab One calls, so a 30-minute round leaves it in later[], and orient-all's --decided omits it.
  assert.ok(ok(R30()).later.some((x) => x.slug === 'act-call'), 'act-call is left for a later round')
  const j = ok(py(['preflight', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--tasks', 'act-a,act-call,act-dep']))
  assert.deepEqual(j.queue, ['act-a'])
  assert.deepEqual(outOf(j), [['act-call', 'undecided', null], ['act-dep', 'dependency', 'act-call']])
  const p = ok(PLAN())
  assert.ok(!p.schedule.some((e) => e.members.includes('act-call')), 'plan schedules no undecided member')
  assert.ok(p.undecided.some((x) => x.slug === 'act-call'))
  // The fork passes its step 1's candidates as --tasks, and the line's decided slugs among them only (act-call's answer
  // and its fork's ruling recorded, D19b).
  const END = '\n## Notes\n\n- 2026-10-19T09:00:00Z orient end: fork for Lachy: Store choice\n'
  const answered = recordedIn('d19', V, SCAN_FILE, [['act-call', 'Which store?', 'sqlite', ['--fork', 'Store choice']]], { 'act-call': END })
  const cut = ok(py(['preflight', '--rank', RANK_FILE, '--scan', answered, '--tasks', 'act-a,act-call', '--decided', 'act-call']))
  assert.deepEqual(cut.queue, ['act-a', 'act-call'])
  for (const k of ['tasks', 'out']) assert.ok(!cut[k].some((x) => x.slug === 'lab-01'), k)
  assert.ok(!cut.queue.includes('lab-01'))
  refusal(py(['preflight', '--rank', RANK_FILE, '--scan', SCAN_FILE, '--tasks', 'act-a,act-call', '--decided', 'act-call,lab-01']),
    /--decided lab-01/)
})

// ---- D19b. a decided One call or Grill is queued only with its answers recorded (p51-4) -----------------------------
// Watch ae344381 (chorus-rollout-2026-10-29): a One call was scheduled with no record of his answer in its note, and its
// planner stopped on the question for 15 hours. Named --decided, a One call or Grill whose note lacks a decision's
// `## Decisions` bullet, or a fork's `orient ruling:` line in `## Notes` after the latest end line naming it, is out as
// `unrecorded` with that line, never asked, and its dependants leave through it.
test('D19b. preflight leaves a decided One call or Grill out as unrecorded until its note records every answer', () => {
  pfRanked()
  ranked()
  const END = '\n## Notes\n\n- 2026-10-19T09:00:00Z orient end: fork for Lachy: Store choice\n'
  const pf = (scanFile) => ok(preflight(['--tasks', 'r,c,g', '--decided', 'c,g'], VF_RANK, scanFile))
  const act = (scanFile) => ok(py(['preflight', '--rank', RANK_FILE, '--scan', scanFile, '--tasks', 'act-a,act-call,act-dep',
    '--decided', 'act-call']))
  const cases = [
    // [name, run, the leavers [slug, why, via, reason]]
    ['nothing recorded (the Watch)', () => pf(VF_SCAN), [['c', 'unrecorded', null, 'no recorded answer to: Which way?'],
      ['g', 'unrecorded', null, 'no recorded answer to: Schema?']]],
    ['a Grill half answered', () => pf(recordedIn('d19b-half', VF, VF_SCAN, [['c', 'Which way?', 'left'], ['g', 'Schema?', 'flat']])),
      [['g', 'unrecorded', null, 'no recorded answer to: Cache?']]],
    ['a bullet in a fence, or under another heading, is no record', () => pf(recordedIn('d19b-fence', VF, VF_SCAN, [], {
      c: '\n```\n## Decisions (asked ahead 2026-10-19)\n\n- Which way? → left\n```\n',
      g: '\n## Decided for you (2026-10-19)\n\n- Schema? → flat\n- Cache? → none\n' })),
    [['c', 'unrecorded', null, 'no recorded answer to: Which way?'], ['g', 'unrecorded', null, 'no recorded answer to: Schema?']]],
    ['a fork answered with no ruling line, its dependant out through it', () => act(recordedIn('d19b-fork', V, SCAN_FILE,
      [['act-call', 'Which store?', 'sqlite']])), [['act-call', 'unrecorded', null, 'no `orient ruling:` line for its fork: Store choice'],
      ['act-dep', 'dependency', 'act-call', null]]],
    ['a ruling before a later end line that reopens the fork rules nothing (orient § 2 Open forks)', () => act(recordedIn(
      'd19b-reopened', V, SCAN_FILE, [['act-call', 'Which store?', 'postgres']], { 'act-call': END +
        '- 2026-10-19T10:00:00Z orient ruling: Store choice → sqlite\n- 2026-10-20T09:00:00Z orient end: fork for Lachy: Store choice\n' })),
    [['act-call', 'unrecorded', null, 'no `orient ruling:` line for its fork: Store choice'], ['act-dep', 'dependency', 'act-call', null]]],
    ['the fork ruled too', () => act(recordedIn('d19b-ruled', V, SCAN_FILE, [['act-call', 'Which store?', 'sqlite',
      ['--fork', 'Store choice']]], { 'act-call': END })), []],
    ['a note gone since the scan', () => act(keep('scan-d19b-gone.json', JSON.stringify({ ...JSON.parse(fs.readFileSync(SCAN_FILE, 'utf8')),
      vault: path.join(S, 'no-vault') }))), [['act-call', 'unrecorded', null, 'its note cannot be read'],
      ['act-dep', 'dependency', 'act-call', null]]],
  ]
  for (const [name, run, leavers] of cases) {
    const j = run()
    assert.deepEqual(j.out.map((o) => [o.slug, o.why, o.via ?? null, o.reason ?? null]), leavers, name)
    assert.deepEqual([j.asks, j.index], [[], []], `${name}: an unrecorded task is never asked`)
  }
  assert.deepEqual(snap(VF), VF_BEFORE, 'the vault is untouched')
})

// ---- D20. record --by schedule and --superseding ---------------------------------------------------------------------
test('D20. record --by schedule names the Pre-flight; --superseding writes a carried queued task, never a started one', () => {
  pfRanked()
  const VR = path.join(S, 'pf', 'record-vault')
  fs.cpSync(VF, VR, { recursive: true })
  const file = (slug) => path.join(VR, 'Work', 'Tasks', `${slug}.md`)
  const read = (slug) => fs.readFileSync(file(slug), 'utf8')
  const rec = (slug, more = []) => py(['record', '--task', slug, '--question', '[[' + slug + ']] Which way?', '--answer', 'left',
    '--recommended', 'left', '--today', TODAY, '--vault', VR, '--by', 'schedule', ...more])
  const B = '- Which way? → left (asked at /thread:schedule; recommended: left)'
  const before = read('c')
  let w = rec('c')
  assert.deepEqual([w.status, w.stdout], [0, 'recorded Work/Tasks/c.md: Which way? → left\n'])
  assert.equal(read('c'), `${before}\n## Decisions (asked ahead ${TODAY})\n\n${B}\n`)
  // q, carried and still queued: in flight to orient-all, written at schedule's Pre-flight on the supersede.
  const q0 = read('q')
  refusal(rec('q'), /in flight/)
  assert.equal(read('q'), q0)
  refusal(rec('q', ['--superseding', 'other-rollout']), /in flight/)
  w = rec('q', ['--superseding', 'prior'])
  assert.equal(w.status, 0, w.stderr)
  assert.ok(read('q').endsWith(`\n## Decisions (asked ahead ${TODAY})\n\n${B}\n`))
  // s has started: refused even under --superseding. e sits at an empty status: outside Active.
  for (const [slug, re] of [['s', /in flight/], ['e', /not Active/]]) {
    const held = read(slug)
    refusal(rec(slug, ['--superseding', 'prior']), re)
    assert.equal(read(slug), held, slug)
  }
  refusal(py(['record', '--task', 'c', '--question', 'Q', '--answer', 'A', '--recommended', 'A', '--vault', VR, '--by', 'orient']),
    /--by/)
  assert.deepEqual(snap(VF), VF_BEFORE, 'only the copy was written')
})

// ---- D21. log over the Pre-flight's rank ------------------------------------------------------------------------------
test('D21. log over the Pre-flight rank: one grade line per graded candidate, the carried one linked to its prior, each with the graders\' model and effort', () => {
  const rk = pfRanked()
  const EV = path.join(S, 'pf', 'events')
  // p46-6 (ADR 0079 decision 5): the lead passes the model and effort its graders ran on; an empty --effort (an unset
  // $CLAUDE_EFFORT) records none.
  const empty = py(['log', '--rank', VF_RANK, '--scan', VF_SCAN, '--model', 'claude-opus-5-5', '--effort', '', '--dry-run'], { THREAD_EVENTS_DIR: EV })
  assert.equal(empty.status, 0, empty.stderr)
  assert.ok(empty.stdout.includes('"model": "claude-opus-5-5"') && !empty.stdout.includes('"effort"'), empty.stdout)
  const run = py(['log', '--rank', VF_RANK, '--scan', VF_SCAN, '--model', 'claude-fable-5-2', '--effort', 'high'], { THREAD_EVENTS_DIR: EV })
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.stdout, /^logged 8 grade\(s\), pass g-/)
  const lines = fs.readFileSync(path.join(EV, 'grades.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  assert.deepEqual(lines.map((l) => [l.model, l.effort]), lines.map(() => ['claude-fable-5-2', 'high']))
  assert.deepEqual(lines.map((l) => l.task), rk.tasks.map((t) => t.slug))
  assert.deepEqual([...lines.map((l) => l.task)].sort(), ['c', 'co', 'd1', 'd2', 'g', 'o', 'q', 'r'])
  assert.deepEqual(lines.filter((l) => 'linked' in l).map((l) => [l.task, l.linked]), [['q', 'prior']])
  for (const s of ['u', 'uo', 's', 'x', 'e']) assert.ok(!lines.some((l) => l.task === s), `${s} has no line`)
  assert.deepEqual(snap(VF), VF_BEFORE)
})

// ---- D22. The question gate: only his decisions asked, in the Framing; the rest written as Decided for you -------
// The Verify's dry-run grill (ADR 0054): a second grades file over VF labels each decision's Owner. g is a Grill with
// two technical decisions (Schema? high, Cache? medium) and one of his (Who reads it?, with its goal and stakes); r is
// Ready with a priorities call; q (carried, queued) Ready with a technical one; d1 Ready with a technical guess (low,
// so dropped: the executing session's); c a One call written before ADR 0054 (no owner, no goal, no stakes); x a One
// call of his with its goal and stakes.
const FR = (goal, stakes) => ({ owner: 'yours', goal, stakes })
const WHO = D('Who reads it?', 'you', ['you', 'the team'],
  FR('The export exists so you can audit a run.', ['Keeps it legible for you; costs a day of formatting.', 'Faster to ship; you read raw JSON.']))
const TONE = D('Which tone?', 'plain', ['plain', 'playful'],
  FR('The notes are what you scan each morning.', ['Quick to read; less personality.', 'More fun; slower to scan.']))
const VF_GRADES_GATE = path.join(S, 'pf', 'grades-gate.json')
write(VF_GRADES_GATE, JSON.stringify({ project: 'Pf', tasks: [
  G('g', 'Grill', 'serial', { decisions: [D('Schema?', 'flat', ['flat', 'nested'], { owner: 'technical' }),
    D('Cache?', 'none', ['none', 'lru'], { owner: 'technical', confidence: 'medium' }), WHO] }),
  R('r', 'serial', { decisions: [D('Log format?', 'jsonl', ['jsonl', 'text'], { owner: 'priorities' })] }),
  R('q', 'serial', { decisions: [D('Lock file?', 'none', ['none', 'flock'], { owner: 'technical' })] }),
  R('d1', 'serial', { decisions: [D('Retry?', 'twice', ['twice', 'never'], { owner: 'technical', confidence: 'low' })] }),
  G('c', 'One call', 'serial', { decisions: one() }), G('o', 'Orient', 'serial'), R('d2', 'serial'),
  G('x', 'One call', 'serial', { decisions: [TONE] })] }, null, 2) + '\n')
const GATE_RANK = path.join(S, 'pf', 'rank-gate.json')
const gateRankRun = vfScanRun.status === 0 ? spawnSync('python3', [RANK, 'rank', '--scan', VF_SCAN, '--today', TODAY, '--grades',
  VF_GRADES_GATE, '--superseding', 'prior'], { encoding: 'utf8', cwd: S, env, timeout: 60000 }) : null
if (gateRankRun?.status === 0) write(GATE_RANK, gateRankRun.stdout)
// A question in the Framing: the goal its last words, and every option described by its stakes line (the
// recommended one's ending " Recommended: <why>"), never by its bare label.
function framedRound(q, d) {
  if (!q.question.endsWith(` ${d.goal}`)) return false
  return q.options.length === d.stakes.length && q.options.every((o, i) => o.description !== o.label.replace(' (Recommended)', '') &&
    o.description.includes(d.stakes[i]) && (i > 0 || o.description.endsWith(` Recommended: ${d.why}`)))
}
test('D22. the question gate: preflight and rounds ask only his decisions, in the Framing; decided-for-you writes the rest', () => {
  pfRanked()
  assert.equal(gateRankRun?.status, 0, gateRankRun?.stderr)
  const rk = JSON.parse(gateRankRun.stdout)
  const row = (slug) => rk.tasks.find((t) => t.slug === slug)
  assert.deepEqual(row('g').decisions.map((d) => d.question), ['Who reads it?'])
  assert.deepEqual(row('g').decidedForYou.map((d) => [d.question, d.owner, d.confidence]), [['Cache?', 'technical', 'medium'],
    ['Schema?', 'technical', 'high']])
  assert.deepEqual([row('g').grade, row('r').grade, row('d1').grade, row('d1').decidedForYou], ['Grill', 'Ready', 'Ready', []])
  assert.ok(rk.warnings.some((w) => /^c decision 1: no owner, read as yours; asked without its goal and stakes$/.test(w)), rk.warnings.join('\n'))
  // (a) preflight asks c's and g's own decision, never a technical one; g's is in the Framing, c's (pre-ADR 0054) is not.
  const pre = ok(preflight(['--tasks', 'r,c,g,q,d1,s', '--kept', 's'], GATE_RANK))
  const qs = pre.asks.map((call) => call[0])
  assert.deepEqual(qs.map((q) => q.question), ['[[c]] Which way?', `[[g]] (1/1) Who reads it? ${WHO.goal}`])
  assert.ok(!qs.some((q) => /Schema\?|Cache\?|Log format\?|Lock file\?|Retry\?/.test(q.question)), 'no ruled decision is asked')
  assert.ok(framedRound(qs[1], WHO), JSON.stringify(qs[1]))
  assert.equal(framedRound(qs[0], { ...one()[0], goal: '', stakes: ['left', 'right'] }), false, 'control: c has no stakes, so a bare label')
  assert.equal(qs[0].options[1].description, 'right')
  assert.deepEqual(pre.index[1].decision.question, 'Who reads it?', 'the index keeps the bare question for record')
  // (b) decided-for-you, read-only: g's two (the less sure first), r's and q's, never d1's dropped guess.
  const dry = () => py(['decided-for-you', '--rank', GATE_RANK, '--tasks', 'g,r', '--tasks', 'q,d1,c,zz'])
  const listed = ok(dry())
  assert.deepEqual(listed.items.map((x) => [x.slug, x.question, x.answer, x.owner]), [['g', 'Cache?', 'none', 'technical'],
    ['g', 'Schema?', 'flat', 'technical'], ['r', 'Log format?', 'jsonl', 'priorities'], ['q', 'Lock file?', 'none', 'technical']])
  assert.deepEqual([listed.today, listed.skipped, listed.written, listed.unchanged, listed.refused],
    [TODAY, [{ slug: 'zz', why: 'not in the rank' }], [], [], []])
  assert.equal(dry().stdout, dry().stdout)
  assert.deepEqual(snap(VF), VF_BEFORE, 'the vault is untouched')
  // (c) --write on a copy: the heading, the preamble, then a bullet per call; a rerun changes nothing.
  const VD = path.join(S, 'pf', 'decided-vault')
  fs.cpSync(VF, VD, { recursive: true })
  const read = (slug, v = VD) => fs.readFileSync(path.join(v, 'Work', 'Tasks', `${slug}.md`), 'utf8')
  const before = { g: read('g'), r: read('r'), q: read('q') }
  const write1 = (v, more = []) => py(['decided-for-you', '--rank', GATE_RANK, '--tasks', 'g,r,q,d1', '--by', 'schedule',
    '--superseding', 'prior', '--write', '--vault', v, ...more])
  const w = ok(write1(VD))
  assert.deepEqual([w.written.length, w.unchanged, w.refused], [4, [], []])
  const PRE_LINE = 'Calls made for Lachy, never asked (ADR 0054): each stands unless the code shows it wrong, a plan that ' +
    'departs from one says why, and none signs a gated input (ADR 0008); he can overturn any here.'
  const B = (q, a, owner) => `- ${q} → ${a} (decided for you at /thread:schedule, ${owner}: fixture: src/x.py:12)`
  assert.equal(read('g'), `${before.g}\n## Decided for you (${TODAY})\n\n${PRE_LINE}\n\n${B('Cache?', 'none', 'technical')}\n${B('Schema?', 'flat', 'technical')}\n`)
  assert.equal(read('r'), `${before.r}\n## Decided for you (${TODAY})\n\n${PRE_LINE}\n\n${B('Log format?', 'jsonl', 'priorities')}\n`)
  assert.ok(read('q').endsWith(`\n${B('Lock file?', 'none', 'technical')}\n`), 'the carried queued task is written under --superseding')
  assert.ok(!read('g').includes('## Decisions'), 'never a ## Decisions heading')
  const again = ok(write1(VD))
  assert.deepEqual([again.written, again.unchanged.length, again.refused], [[], 4, []])
  // (d) a task that went in flight is refused; the rest are still written, exit 0.
  const VE = path.join(S, 'pf', 'decided-vault-2')
  fs.cpSync(VF, VE, { recursive: true })
  const rPath = path.join(VE, 'Work', 'Tasks', 'r.md')
  fs.writeFileSync(rPath, fs.readFileSync(rPath, 'utf8').replace('status: open', 'status: in_progress'))
  const part = ok(write1(VE))
  assert.deepEqual(part.refused.map((x) => [x.slug, x.question]), [['r', 'Log format?']])
  assert.match(part.refused[0].why, /in flight/)
  assert.equal(part.written.length, 3)
  // (e) record --owner writes one call; --fork and --recommended never go with it, and write nothing; --by orient only
  // with it.
  const rec = (more) => py(['record', '--task', 'c', '--question', 'Which way?', '--answer', 'left', '--today', TODAY, '--vault', VE, ...more])
  const c0 = read('c', VE)
  refusal(rec(['--owner', 'technical', '--recommended', 'left', '--why', 'x.py:3 reads it']), /--owner takes no --recommended/)
  assert.equal(read('c', VE), c0, 'a refused --owner --recommended writes nothing')
  const r1 = rec(['--owner', 'technical', '--why', 'x.py:3 reads it', '--by', 'orient'])
  assert.deepEqual([r1.status, r1.stdout, r1.stderr], [0, 'recorded Work/Tasks/c.md: Which way? → left\n', ''])
  assert.equal(read('c', VE),
    `${c0}\n## Decided for you (${TODAY})\n\n${PRE_LINE}\n\n- Which way? → left (decided for you at /thread:orient, technical: x.py:3 reads it)\n`)
  refusal(rec(['--owner', 'technical', '--fork', 'Keep v3 or v4']), /--fork/)
  refusal(rec(['--recommended', 'left', '--by', 'orient']), /--by orient/)
  // (f) usage: an unknown owner, no --rank, a schema-2 rank.
  refusal(rec(['--owner', 'bogus']), /--owner/)
  refusal(py(['decided-for-you', '--tasks', 'g']), /--rank/)
  refusal(py(['decided-for-you', '--rank', keep('rank-gate-2.json', JSON.stringify({ ...rk, schema: 2 })), '--tasks', 'g']), /schema/)
  refusal(py(['decided-for-you', '--rank', GATE_RANK, '--tasks', ' , ']), /--tasks/)
  // (g) the ungraded question says why its recommendation goes against his autonomy (Q46).
  const un = ok(PRE())
  const uq = un.asks.map((call) => call[0]).find((q) => q.header === 'Ungraded')
  assert.match(uq.options[0].description, /a decision of yours/)
  assert.match(uq.options[0].description, /costs you more than one schedule's wait/)
  assert.match(un.index[3].decision.why, /decision of yours/)
  // (h) rounds over the same rank: x's One call is in the Framing, c's ends on its own words, and the Grill holds g's own.
  const rd = ok(py(['rounds', '--rank', GATE_RANK, '--scan', VF_SCAN, '--budget', '60']))
  const rq = rd.asks.flat()
  const xq = rq[rd.index.findIndex((e) => e.slug === 'x')]
  assert.ok(xq && framedRound(xq, TONE), JSON.stringify(xq))
  assert.equal(rq[rd.index.findIndex((e) => e.slug === 'c')].question, '[[c]] Which way?')
  assert.deepEqual(rd.grill.map((x) => [x.slug, x.decisions.map((d) => [d.question, d.goal, d.stakes])]),
    [['g', [['Who reads it?', WHO.goal, WHO.stakes]]]])
  assert.deepEqual(snap(VF), VF_BEFORE, 'only the copies were written')
})

// ---- The big-project fixture (D23; ADR 0061) ----------------------------------------------------------------------
// Its own vault VB, scanned with --deadline 0 like V, its three rollout summaries injected into a copy, ranked for real.
// Big (orient: own) has serial big-ready (Ready), big-call (One call), big-grill (Grill, two decisions) and big-orient
// (Orient), and a live rollout whose big-gated sign-off is pending. BigDue is big by its design record (HOME/repos/bigrec
// holds CONTEXT.md and docs/adr/0001-x.md), with one Ready task due within DUE_SOON_DAYS and one Ready session-shaped
// task (big-session). BigPark is big by key and parked, with one Ready task. BigSo is big by key, with only a live
// rollout under the sign-off pause, its bigso-gate unsigned (status action 8); Items and Bits big by key, with only a
// clean live rollout that `--status =13` gives an execute item. Small holds small-a (Ready), small-call (One call),
// small-ask (One call, depends on big-ready), small-held (One call, depends on big-call), small-dep (Ready, depends on
// big-ready) and small-session (Ready, session-shaped); SmallOr one Orient task captured 2026-10-01; Odd an
// `orient: maybe` key.
const VB = path.join(S, 'vb')
const VB_TASKS = path.join(VB, 'Work', 'Tasks')
const PB = (name, status, rest = '') => write(path.join(VB, 'Work', 'Projects', `${name}.md`),
  fm(`tags:\n  - project\nstatus: ${status}${rest}`))
const TB = (slug, status, project, rest = '', body = '') => write(path.join(VB_TASKS, `${slug}.md`),
  fm(`tags:\n  - task\nstatus: ${status}${links('projects', [project])}${rest}`, `\n# Task ${slug}\n${body}`))
PB('Big', 'active', '\norient: own')
PB('BigDue', 'active', '\nrepos:\n  - ~/repos/bigrec')
PB('BigPark', 'parked', '\norient: own')
PB('BigSo', 'active', '\norient: own')
PB('Items and Bits', 'active', '\norient: own')
PB('Small', 'active')
PB('SmallOr', 'active')
PB('Odd', 'active', '\norient: maybe')
for (const f of ['CONTEXT.md', 'docs/adr/0001-x.md']) write(path.join(ROOT('bigrec'), f), '# x\n')
for (const s of ['big-ready', 'big-call', 'big-grill', 'big-orient']) TB(s, 'open', 'Big')
TB('bigdue-a', 'open', 'BigDue', '\ndue: 2026-10-25')
TB('big-session', 'open', 'BigDue')
TB('bigpark-a', 'open', 'BigPark')
TB('small-a', 'open', 'Small')
TB('small-call', 'open', 'Small')
TB('small-ask', 'open', 'Small', links('depends-on', ['big-ready']))
TB('small-held', 'open', 'Small', links('depends-on', ['big-call']))
TB('small-dep', 'open', 'Small', links('depends-on', ['big-ready']))
TB('small-session', 'open', 'Small')
TB('small-orient', 'open', 'SmallOr', '\ncaptured: 2026-10-01')
// A confident Drop in Big, due today and the oldest captured (ADR 0077): it counts nothing on the pick list.
TB('big-stale', 'open', 'Big', `\ndue: ${TODAY}\ncaptured: 2020-01-01`)
const BIG_RO = 'big-rollout-2026-10-19'
const SO_RO = 'bigso-rollout-2026-10-19'
const IB_RO = 'items-rollout-2026-10-19'
for (const [slug, project] of [[BIG_RO, 'Big'], [SO_RO, 'BigSo'], [IB_RO, 'Items and Bits']]) {
  write(path.join(VB_TASKS, `${slug}.md`), fm(`tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[${project}]]"`,
    `\n# Rollout ${slug}\n\nProject root: \`${path.join(S, `root-${slug.split('-')[0]}`)}\`\n`))
}
TB('big-gated', 'gate-pending', 'Big', `\nrollout: "[[${BIG_RO}]]"`, '\n## Gated inputs (awaiting sign-off)\n\n- spend: a big spend — cap 5 USD\n')
TB('bigso-gate', 'gate-pending', 'BigSo', `\nrollout: "[[${SO_RO}]]"`, '\n## Gated inputs (awaiting sign-off)\n\n- irreversible: publish it\n')
const vbScanRun = spawnSync('python3', [SCAN, '--vault', VB, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
const VB_SUMMARIES = { [BIG_RO]: SUM({ setAside: [aside('big-gated')], pendingSignOffs: ['big-gated'] }),
  [SO_RO]: SUM({ paused: PAUSE, pausedFor: 'sign-off', awaitingSignOff: true, setAside: [aside('bigso-gate')],
    pendingSignOffs: ['bigso-gate'] }), [IB_RO]: SUM() }
let VB_RAW = null
try { VB_RAW = JSON.parse(vbScanRun.stdout) } catch { /* D23 names it */ }
const vbInjected = (raw) => {
  const s = structuredClone(raw)
  for (const r of s.rollouts) if (r.slug in VB_SUMMARIES) { r.summary = VB_SUMMARIES[r.slug]; r.error = null }
  return s
}
const VB_SCAN = path.join(S, 'vb-run', 'scan.json')
if (VB_RAW) write(VB_SCAN, JSON.stringify(vbInjected(VB_RAW)))
const VB_GRADES = path.join(S, 'vb-run', 'grades-01.json')
write(VB_GRADES, JSON.stringify([
  { project: 'Big', tasks: [R('big-ready', 'serial'), G('big-call', 'One call', 'serial', { decisions: one('Big way?') }),
    G('big-grill', 'Grill', 'serial', { decisions: [D('Big schema?', 'flat', ['flat', 'nested']), D('Big cache?', 'none', ['none', 'lru'])] }),
    G('big-orient', 'Orient', 'serial'),
    G('big-stale', 'Drop', 'serial', { drop: { reason: 'stale', confidence: 'high', why: 'fixture: overtaken' } })] },
  { project: 'BigDue', tasks: [R('bigdue-a', 'serial'), R('big-session', 'session')] },
  { project: 'BigPark', tasks: [R('bigpark-a', 'serial')] },
  { project: 'Small', tasks: [R('small-a', 'serial'), G('small-call', 'One call', 'serial', { decisions: one('Small way?') }),
    G('small-ask', 'One call', 'serial', { decisions: one('Ask way?') }), G('small-held', 'One call', 'serial', { decisions: one('Held way?') }),
    R('small-dep', 'serial'), R('small-session', 'session')] },
  { project: 'SmallOr', tasks: [G('small-orient', 'Orient', 'serial')] },
], null, 2) + '\n')
const VB_RANK = path.join(S, 'vb-run', 'rank.json')
const vbRankRun = VB_RAW ? spawnSync('python3', [RANK, 'rank', '--scan', VB_SCAN, '--today', TODAY, '--grades', VB_GRADES],
  { encoding: 'utf8', cwd: S, env, timeout: 60000 }) : null
if (vbRankRun?.status === 0) write(VB_RANK, vbRankRun.stdout)
const VB_BEFORE = snap(VB)
// Twins (D23): vault VT holds two project notes named SEO in different folders, both big by key, each with a clean live
// rollout linking its own note by path, scanned with --deadline 0, summaries injected, ranked over no grades.
const VT = path.join(S, 'vt')
for (const rel of ['SEO', 'Web/SEO']) write(path.join(VT, 'Work', 'Projects', `${rel}.md`), fm('tags:\n  - project\nstatus: active\norient: own'))
const TWINS = { 'seo-rollout-2026-10-19': 'Work/Projects/SEO', 'webseo-rollout-2026-10-19': 'Work/Projects/Web/SEO' }
for (const [slug, link] of Object.entries(TWINS)) {
  write(path.join(VT, 'Work', 'Tasks', `${slug}.md`), fm(`tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[${link}]]"`,
    `\n# Rollout ${slug}\n\nProject root: \`${path.join(S, 'root-seo')}\`\n`))
}
const vtScanRun = spawnSync('python3', [SCAN, '--vault', VT, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
const VT_SCAN = path.join(S, 'vt-run', 'scan.json')
const VT_RANK = path.join(S, 'vt-run', 'rank.json')
let vtRankRun = null
try {
  const s = JSON.parse(vtScanRun.stdout)
  for (const r of s.rollouts) if (r.slug in TWINS) { r.summary = SUM(); r.error = null }
  write(VT_SCAN, JSON.stringify(s))
  write(path.join(S, 'vt-run', 'grades-01.json'), '[]\n')
  vtRankRun = spawnSync('python3', [RANK, 'rank', '--scan', VT_SCAN, '--today', TODAY, '--grades', path.join(S, 'vt-run', 'grades-01.json')],
    { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  if (vtRankRun.status === 0) write(VT_RANK, vtRankRun.stdout)
} catch { /* D23 names it */ }

// ---- D23. Big projects keep their own sessions; one pick list at the end ------------------------------------------
test('D23. big projects: nothing of theirs asked, scheduled or started; one pick list, ranked, ticks open them', () => {
  assert.equal(vbScanRun.status, 0, vbScanRun.stderr)
  assert.equal(vbRankRun?.status, 0, vbRankRun?.stderr)
  const sc = vbInjected(VB_RAW)
  const own = (name) => sc.projects.find((p) => p.name === name).ownSession
  assert.deepEqual([own('Big'), own('BigDue'), own('Small'), own('Odd')], [{ own: true, by: 'key', repo: null },
    { own: true, by: 'design record', repo: '~/repos/bigrec' }, { own: false, by: null, repo: null },
    { own: false, by: null, repo: null, invalid: 'maybe' }])
  const rk = JSON.parse(vbRankRun.stdout)
  assert.deepEqual(rk.tasks.find((t) => t.slug === 'small-held').blockedBy, [{ slug: 'big-call', why: 'One call' }])
  assert.deepEqual(rk.tasks.find((t) => t.slug === 'small-ask').blockedBy, [], 'a Ready big dependency holds nothing in the rank')
  const BIG = ['big-ready', 'big-call', 'big-grill', 'big-orient', 'bigdue-a', 'big-session', 'bigpark-a', 'big-stale']
  // The pins below (pk.Big's dueSoon, deadline and oldest; ownSession) hold only while waiting_on leaves a Drop out.
  assert.deepEqual([rk.tasks.find((t) => t.slug === 'big-stale')?.grade, rk.tasks.find((t) => t.slug === 'big-stale')?.dueSoon], ['Drop', true])
  const vbRounds = (budget) => py(['rounds', '--rank', VB_RANK, '--scan', VB_SCAN, '--budget', String(budget)])
  const vbPlan = (more = [], rankFile = VB_RANK, scanFile = VB_SCAN) => py(['plan', '--rank', rankFile, '--scan', scanFile, ...more])

  // rounds: only the small project's own One call is asked; a big project's sign-offs, One calls, Grills and Unpark offer
  // wait on its own session, uncharged; a small decision on a big project's task is skipped, naming it.
  const r = ok(vbRounds(60))
  const qs = r.asks.flat()
  assert.deepEqual(r.index.map((x) => [x.kind, x.slug]), [['one-call', 'small-call']])
  for (const q of qs) noClosing(q.question)
  assert.deepEqual(r.signOffs.map((x) => [x.slug, x.ask, x.why]), [['big-gated', false, 'own session'], ['bigso-gate', false, 'own session']])
  assert.deepEqual([r.minutes.signOffs, r.oneCalls.map((x) => x.slug), r.grill, r.unpark], [0, ['small-call'], [], []])
  assert.ok(!qs.some((q) => q.question.includes('[[BigPark]]')), 'no Unpark question for a big project')
  assert.deepEqual(r.skipped.map((x) => [x.kind, x.slug, x.ownSession]), [['one-call', 'small-ask', { project: 'Big', slug: 'big-ready' }],
    ['one-call', 'small-held', { project: 'Big', slug: 'big-call' }]])
  assert.deepEqual(r.ownSession, [
    { project: 'Big', note: 'Work/Projects/Big.md', by: 'key', repo: null, ready: 1, oneCalls: 1, grills: 1, decisions: 3, orient: 1, signOffs: 1, unpark: false },
    { project: 'BigDue', note: 'Work/Projects/BigDue.md', by: 'design record', repo: '~/repos/bigrec', ready: 2, oneCalls: 0, grills: 0, decisions: 0, orient: 0, signOffs: 0, unpark: false },
    { project: 'BigSo', note: 'Work/Projects/BigSo.md', by: 'key', repo: null, ready: 0, oneCalls: 0, grills: 0, decisions: 0, orient: 0, signOffs: 1, unpark: false },
    { project: 'BigPark', note: 'Work/Projects/BigPark.md', by: 'key', repo: null, ready: 1, oneCalls: 0, grills: 0, decisions: 0, orient: 0, signOffs: 0, unpark: true }])
  assert.deepEqual(r.warnings, ['[[Odd]] (Work/Projects/Odd.md): orient: "maybe" is neither own nor sweep, so its design record decides: small'])
  assert.ok(r.top.length > 0 && !r.top.some((t) => BIG.includes(t.slug)), JSON.stringify(r.top.map((t) => t.slug)))
  assert.deepEqual(r.live.map((x) => [x.slug, x.project, x.ownSession]), [[BIG_RO, 'Big', true], [SO_RO, 'BigSo', true], [IB_RO, 'Items and Bits', true]])
  // Budget 0 asks the same sign-offs (none) and still never asks a big one.
  assert.deepEqual(ok(vbRounds(0)).signOffs.filter((x) => x.ask), [])

  // plan: every big run waits `own session`, checked before parked; nothing big is held, undecided or session lane (the
  // small session-shaped task is, alone); a small dependant of a big task is held, its dependency not scheduled.
  const STATUS = ['--status', `${IB_RO}=13`, '--status', `${SO_RO}=8`]
  const pl = ok(vbPlan(STATUS))
  const waitBy = (project) => pl.waiting.find((w) => w.project === project)
  for (const project of ['Big', 'BigDue', 'BigPark']) assert.equal(waitBy(project)?.why.kind, 'own session', project)
  assert.deepEqual(waitBy('Big').members, rk.tasks.filter((t) => ['big-ready', 'big-call', 'big-grill'].includes(t.slug)).map((t) => t.slug),
    'every slug of the run, in rank order')
  assert.deepEqual(pl.held.find((x) => x.slug === 'small-dep')?.blockedBy, [{ slug: 'big-ready', why: 'dependency not scheduled' }])
  for (const k of ['held', 'undecided']) assert.ok(!pl[k].some((x) => BIG.includes(x.slug)), `${k}: ${JSON.stringify(pl[k])}`)
  assert.equal(rk.tasks.find((t) => t.slug === 'big-session')?.shape, 'session', 'a session-shaped big task is ranked')
  assert.deepEqual(pl.sessionLane, [{ slug: 'small-session', home: 'Small', grade: 'Ready' }])
  assert.ok(!pl.schedule.some((e) => e.members.some((m) => BIG.includes(m))))
  assert.deepEqual(pl.schedule.map((e) => [e.project, e.members]), [['Small', ['small-a']]])
  assert.deepEqual(pl.rollouts.map((x) => [x.slug, x.project, x.ownSession]), [[BIG_RO, 'Big', true], [SO_RO, 'BigSo', true], [IB_RO, 'Items and Bits', true]])
  // By hand, a big task decided or its gate signed still schedules nothing of it.
  const forced = ok(vbPlan(['--decided', 'big-call', '--signed', 'big-gated', '--unparked', 'BigPark']))
  assert.ok(!forced.schedule.some((e) => e.members.some((m) => BIG.includes(m))))
  assert.equal(forced.waiting.find((w) => w.project === 'BigPark').why.kind, 'own session')
  // The pick list: parked last, due soon first, then weight, the ready count, the oldest captured, then name. BigSo's
  // unsigned gate under the sign-off pause reads action 8, which the allow-list gives nothing, so its held item is the
  // repair that asks it (own_item): weight 2.
  assert.deepEqual(pl.pick.map((e) => e.name), ['BigDue', 'Big', 'BigSo', 'SmallOr', 'Items and Bits', 'BigPark'])
  const pk = Object.fromEntries(pl.pick.map((e) => [e.name, e]))
  assert.deepEqual(pk.Big, { name: 'Big', link: 'Big', note: 'Work/Projects/Big.md', own: true, by: 'key', parked: false, crowned: false,
    dueSoon: false, deadline: null, ready: 1, decisions: 3, orient: 1, signOffs: 1, heldItems: 0, weight: 6, oldest: null, rollouts: [BIG_RO],
    signOffRepairs: [] })
  assert.deepEqual([pk.BigDue.dueSoon, pk.BigDue.deadline, pk.BigDue.by, pk.BigDue.ready], [true, '2026-10-25', 'design record', 2])
  assert.deepEqual([pk.SmallOr.own, pk.SmallOr.orient, pk.SmallOr.weight, pk.SmallOr.oldest, pk.SmallOr.rollouts], [false, 1, 1, '2026-10-01', []])
  assert.deepEqual([pk['Items and Bits'].heldItems, pk['Items and Bits'].signOffRepairs, pk.BigPark.parked], [1, [], true])
  assert.deepEqual([pk.BigSo.signOffs, pk.BigSo.heldItems, pk.BigSo.weight, pk.BigSo.signOffRepairs], [1, 1, 2, [SO_RO]])
  assert.deepEqual(rolloutOf(pl, SO_RO).pendingSignOffs, ['bigso-gate'])
  const bare = ok(vbPlan())
  assert.equal(bare.pick.find((e) => e.name === 'Items and Bits'), undefined, 'with no --status, no held item: no candidate')
  assert.deepEqual([bare.pick.find((e) => e.name === 'BigSo')?.heldItems, bare.pick.find((e) => e.name === 'BigSo')?.signOffRepairs], [0, []],
    'with no --status, BigSo is a candidate by its sign-off alone')
  // pickAsk: one multiSelect question, the top three and `Not now`, its text ending on PICK_QUESTION's last words.
  assert.equal(pl.pickAsk.length, 1)
  const [pq] = pl.pickAsk
  assert.deepEqual([pq.multiSelect, pq.header], [true, 'Open'])
  assert.ok(pq.header.length <= 12)
  assert.ok(pq.question.endsWith('you can type any project on it.'), pq.question)
  assert.deepEqual(pq.options.map((o) => o.label), ['BigDue', 'Big', 'BigSo', 'Not now'])
  for (const o of pq.options) assert.ok(o.label.length <= 40 && o.description.length > 0, JSON.stringify(o))
  for (const [i, name] of ['BigDue', 'Big', 'BigSo'].entries()) assert.ok(pq.options[i].description.startsWith(`[[${name}]]`), pq.options[i].description)
  // Each option says where what it counts goes: the orient session asks One calls and Grills, never a sign-off; a
  // sign-off is asked only by the repair opening starts, and an option with none says nothing of one.
  for (const o of pq.options.slice(0, 3)) assert.ok(!/where these are asked/.test(o.description), o.description)
  assert.match(pq.options[1].description, /1 ready task, 3 waiting decisions, 1 Orient task, 1 pending sign-off\. Opening it starts its orient session, which asks its One calls and Grills and schedules its rollout\.$/)
  assert.match(pq.options[2].description, /^\[\[BigSo\]\]: 1 pending sign-off, 1 held rollout item\. .*and its 1 held rollout item\. Its pending sign-offs are asked by the repair it starts\.$/)
  assert.deepEqual(pl.pickIndex, { question: pq.question, labels: ['BigDue', 'Big', 'BigSo', 'Not now'], names: ['BigDue', 'Big', 'BigSo', null],
    notes: ['Work/Projects/BigDue.md', 'Work/Projects/Big.md', 'Work/Projects/BigSo.md', null] })
  // Every project small: only the Orient projects are candidates (Big by its big-orient), so three options; with only
  // SmallOr's left, one candidate and `Not now`; with no Orient task anywhere, nothing is asked.
  const allSmall = structuredClone(sc)
  for (const p of allSmall.projects) p.ownSession = { own: false, by: null, repo: null }
  const smallScan = keep('vb-scan-small.json', JSON.stringify(allSmall))
  const ps = ok(vbPlan([], VB_RANK, smallScan))
  assert.deepEqual(ps.pick.map((e) => e.name), ['SmallOr', 'Big'])
  assert.deepEqual(ps.pickAsk[0].options.map((o) => o.label), ['SmallOr', 'Big', 'Not now'])
  const rkOne = { ...rk, orient: rk.orient.filter((o) => o.project === 'SmallOr') }
  const p1 = ok(vbPlan([], keep('vb-rank-one.json', JSON.stringify(rkOne)), smallScan))
  assert.deepEqual(p1.pickAsk[0].options.map((o) => o.label), ['SmallOr', 'Not now'])
  const p0 = ok(vbPlan([], keep('vb-rank-none.json', JSON.stringify({ ...rk, orient: [] })), smallScan))
  assert.deepEqual([p0.pick, p0.pickAsk, p0.pickIndex], [[], [], null])

  // sessions: no tick, no orient and no big item; a tick opens its orient (last) and its held item; typed words match.
  const pf = keep('vb-plan.json', JSON.stringify(pl))
  const sesAt = (ib, more) => py(['sessions', '--plan', pf, '--status', `${IB_RO}=${ib}`, '--status', `${SO_RO}=8`, ...more])
  const ses = (more) => sesAt(13, more)
  const OWN_HELD = 'own session: open it from the pick list'
  const none = ok(ses([]))
  assert.deepEqual(none.items, [])
  assert.deepEqual(none.left.find((x) => x.rollout === IB_RO), { rollout: IB_RO, action: 13, holds: [], why: OWN_HELD, held: 'execute' })
  assert.deepEqual(none.left.find((x) => x.rollout === SO_RO), { rollout: SO_RO, action: 8, holds: ['paused'], why: OWN_HELD, held: 'repair' })
  assert.deepEqual(none.unmatched, [])
  // Ticking BigSo starts the repair that asks its unsigned gate (repair § 1's approve-gates), then its orient, whose
  // prompt names that repair and leaves the sign-off to it.
  const so = ok(ses(['--open', 'BigSo']))
  assert.deepEqual(so.items.map((x) => [x.kind, x.rollout ?? x.project]), [['repair', SO_RO], ['orient', 'BigSo']])
  const [soRepair, soOrient] = so.items
  assert.deepEqual([soRepair.prompt, soRepair.title, soRepair.manual], [`/thread:repair [[${SO_RO}]]`, `Repair: ${SO_RO}`, false])
  assert.match(soRepair.why, /^status action 8: 1 pending sign-off waiting on its own session, which repair asks$/)
  assert.ok(!soRepair.tldr.includes('/') && /sign-offs/.test(soRepair.tldr), soRepair.tldr)
  assert.deepEqual(soOrient.prompt.split('\n'), ['/thread:orient [[BigSo]]', ASKS(SO_RO, ['bigso-gate']),
    PICKED('1 pending sign-off, 1 held rollout item')])
  assert.ok(!so.left.some((x) => x.rollout === SO_RO))
  // The repair route of the own-session hold: Items and Bits at action 11 is held `repair` unticked, and repaired once
  // ticked (its own status: a repair line, no sign-off line, since it has none pending).
  const r11 = ok(sesAt(11, []))
  assert.deepEqual(r11.left.find((x) => x.rollout === IB_RO), { rollout: IB_RO, action: 11, holds: [], why: OWN_HELD, held: 'repair' })
  assert.deepEqual(r11.items, [])
  const r11o = ok(sesAt(11, ['--open', 'Items and Bits']))
  assert.deepEqual(r11o.items.map((x) => [x.kind, x.rollout ?? x.project]), [['repair', IB_RO], ['orient', 'Items and Bits']])
  assert.deepEqual([r11o.items[0].prompt, r11o.items[0].tldr], [`/thread:repair [[${IB_RO}]]`, 'Sorts out a live rollout that status says needs repair.'])
  assert.deepEqual(r11o.items[1].prompt.split('\n'), ['/thread:orient [[Items and Bits]]', REPAIRS(IB_RO), PICKED('1 held rollout item')])
  const ib = ok(ses(['--open', 'items and bits']))
  assert.deepEqual(ib.items.map((x) => [x.kind, x.rollout ?? x.project]), [['execute', IB_RO], ['orient', 'Items and Bits']])
  const ibo = ib.items[1]
  assert.deepEqual(ibo.prompt.split('\n'), ['/thread:orient [[Items and Bits]]', PICKED('1 held rollout item')])
  assert.deepEqual([ibo.why, ibo.title, ibo.note], ['ticked on the pick list', 'Orient: Items and Bits', 'Work/Projects/Items and Bits.md'])
  assert.ok(!ibo.tldr.includes('/'))
  assert.ok(!ib.left.some((x) => x.rollout === IB_RO))
  assert.deepEqual(ok(ses(['--open', 'bigdue'])).items.map((x) => x.project), ['BigDue'], 'case-blind')
  // A small project ticked for its Orient tasks: its line says only that, never the big project's own-session line.
  const sm = ok(ses(['--open', '[[Work/Projects/SmallOr.md]]', '--open', 'Not now']))
  assert.deepEqual(sm.items.map((x) => x.project), ['SmallOr'])
  assert.deepEqual(sm.items[0].prompt.split('\n'), ['/thread:orient [[SmallOr]]', PICKED_SMALL('1 Orient task')])
  const typed = ok(ses(['--typed', 'items and bits, bigdue and nope']))
  assert.deepEqual(typed.items.map((x) => [x.kind, x.rollout ?? x.project]), [['execute', IB_RO], ['orient', 'BigDue'], ['orient', 'Items and Bits']])
  assert.deepEqual(typed.unmatched, ['nope'])
  // p63-3: a piece that names a project after a lead-in opens it by the same rules; the lead-in alone opens nothing.
  const lead = ok(ses(['--typed', 'Also open BigDue', '--typed', 'and items and bits; open nope too.']))
  assert.deepEqual([lead.items, lead.unmatched], [typed.items, ['open nope too.']])
  assert.deepEqual(ok(ses(['--typed', 'open [[bigdue]] too'])).items.map((x) => x.project), ['BigDue'])
  const tNone = ok(ses(['--typed', 'none']))
  assert.deepEqual([tNone.items, tNone.unmatched], [[], []])
  refusal(ses(['--open', 'Nope']), /--open Nope/)
  // Twins: two projects named SEO. Every twin's label is numbered, the first included, its description and orient link
  // its note's path, and a ticked label opens its own project alone; typed, the bare name opens both.
  assert.equal(vtScanRun.status, 0, vtScanRun.stderr)
  assert.equal(vtRankRun?.status, 0, vtRankRun?.stderr)
  const [SEO_RO, WEB_RO] = Object.keys(TWINS)
  const tw = ok(py(['plan', '--rank', VT_RANK, '--scan', VT_SCAN, '--status', `${SEO_RO}=13`, '--status', `${WEB_RO}=13`]))
  assert.deepEqual(tw.pick.map((e) => [e.name, e.note, e.link, e.rollouts]), [['SEO', 'Work/Projects/SEO.md', 'Work/Projects/SEO', [SEO_RO]],
    ['SEO', 'Work/Projects/Web/SEO.md', 'Work/Projects/Web/SEO', [WEB_RO]]])
  assert.deepEqual(tw.pickIndex.labels, ['1. SEO', '2. SEO', 'Not now'])
  assert.deepEqual(tw.pickAsk[0].options.slice(0, 2).map((o) => o.description.split(':')[0]), ['[[Work/Projects/SEO]]', '[[Work/Projects/Web/SEO]]'])
  const twf = keep('vt-plan.json', JSON.stringify(tw))
  const twin = (more) => ok(py(['sessions', '--plan', twf, '--status', `${SEO_RO}=13`, '--status', `${WEB_RO}=13`, ...more]))
  const first = twin(['--open', '1. SEO'])
  assert.deepEqual(first.items.map((x) => [x.kind, x.rollout ?? x.note]), [['execute', SEO_RO], ['orient', 'Work/Projects/SEO.md']])
  assert.deepEqual([first.items[1].prompt.split('\n')[0], first.items[1].title], ['/thread:orient [[Work/Projects/SEO]]', 'Orient: Work/Projects/SEO'])
  assert.deepEqual(first.left.map((x) => [x.rollout, x.held]), [[WEB_RO, 'execute']])
  const second = twin(['--open', '2. SEO'])
  assert.deepEqual(second.items.map((x) => [x.kind, x.rollout ?? x.note]), [['execute', WEB_RO], ['orient', 'Work/Projects/Web/SEO.md']])
  // p66-1: each twin's folder is read from its own note: Web/SEO's area is its folder's.
  assert.ok(first.items[1].notStarted.includes('projects: no area'), first.items[1].notStarted)
  assert.ok(second.items[1].notStarted.includes('projects: ~/Projects/Web/SEO missing'), second.items[1].notStarted)
  assert.deepEqual(twin(['--typed', 'SEO']).items.map((x) => x.rollout ?? x.note),
    [SEO_RO, WEB_RO, 'Work/Projects/SEO.md', 'Work/Projects/Web/SEO.md'])
  // Reruns are byte-equal, and VB is untouched.
  for (const run of [() => vbRounds(30), () => vbPlan(STATUS), () => ses(['--typed', 'big, nope'])]) {
    const a = run()
    assert.equal(a.status, 0, a.stderr)
    assert.equal(run().stdout, a.stdout)
  }
  assert.deepEqual(snap(VB), VB_BEFORE, 'the vault is untouched')
})

// ---- D23b. --needs-you on the plan, and an orient's repair line (p71-5) ---------------------------------------------
test('D23b. plan --needs-you: pendingSignOffs are the list\'s; an unread rollout keeps the scan\'s; a small orient names its repair and the round\'s gates', () => {
  assert.equal(vbRankRun?.status, 0, vbRankRun?.stderr)
  const STATUS = ['--status', `${IB_RO}=13`, '--status', `${SO_RO}=8`]
  const vbPlan = (more) => py(['plan', '--rank', VB_RANK, '--scan', VB_SCAN, ...STATUS, ...more])
  const ses = (pf) => ok(py(['sessions', '--plan', pf, ...STATUS, '--open', 'BigSo']))
  // The list names SO_RO's gate and one more: both are pending, the repair asks both, and the orient names both.
  const two = ok(vbPlan(['--needs-you', needsYou('so-two', [[SO_RO, 'bigso-gate'], [SO_RO, 'bigso-two']])]))
  assert.deepEqual([rolloutOf(two, SO_RO).pendingSignOffs, two.pick.find((e) => e.name === 'BigSo').signOffRepairs], [['bigso-gate', 'bigso-two'], [SO_RO]])
  assert.deepEqual(rolloutOf(two, SO_RO).projectNote, 'Work/Projects/BigSo.md')
  const s2 = ses(keep('vb-plan-needs-two.json', JSON.stringify(two)))
  assert.deepEqual(s2.items.find((x) => x.kind === 'orient').prompt.split('\n')[1], ASKS(SO_RO, ['bigso-gate', 'bigso-two']))
  // The list names none of SO_RO's: nothing pending, so no repair, the reinstate, and status 8 gives its execute.
  const none = ok(vbPlan(['--needs-you', needsYou('so-none', [])]))
  const so = rolloutOf(none, SO_RO)
  assert.deepEqual([so.pendingSignOffs, so.reinstate, none.pick.find((e) => e.name === 'BigSo')?.signOffRepairs], [[], true, []])
  const s0 = ses(keep('vb-plan-needs-none.json', JSON.stringify(none)))
  assert.deepEqual(s0.items.map((x) => [x.kind, x.rollout ?? x.project]), [['execute', SO_RO], ['orient', 'BigSo']])
  assert.deepEqual(s0.items[1].prompt.split('\n').length, 2, 'no sign-off line and no repair line')
  // An unread rollout keeps the scan's; a WARN that names its Run record leaves the list's reading.
  const unread = ok(vbPlan(['--needs-you', needsYou('so-unread', [], [`WARN: ${SO_RO}: a note under the tasks dir cannot be read (x): its items are not listed`])]))
  assert.deepEqual(rolloutOf(unread, SO_RO).pendingSignOffs, ['bigso-gate'])
  const rec = ok(vbPlan(['--needs-you', needsYou('so-rec', [], [`WARN: ${SO_RO}: its Run record cannot be read: x`])]))
  assert.deepEqual(rolloutOf(rec, SO_RO).pendingSignOffs, [])
  refusal(vbPlan(['--needs-you', keep('needs-you-list.json', '[]')]), /--needs-you .*: not unfinished-rollout\.py needs-you's JSON/)
  // Every project small: Big, ticked for its Orient task, names the repair status 11 starts on its rollout (projectNote),
  // and the gate the pass's own round asks there (roundAsks, the rounds' signOffs[] it marks ask).
  const allSmall = structuredClone(vbInjected(VB_RAW))
  for (const p of allSmall.projects) p.ownSession = { own: false, by: null, repo: null }
  const smallScan = keep('vb-scan-small-2.json', JSON.stringify(allSmall))
  const ps = ok(py(['plan', '--rank', VB_RANK, '--scan', smallScan]))
  const asked = ok(py(['rounds', '--rank', VB_RANK, '--scan', smallScan, '--budget', '30'])).signOffs.filter((x) => x.ask)
  assert.deepEqual(asked.map((x) => [x.rollout, x.slug]), [[BIG_RO, 'big-gated'], [SO_RO, 'bigso-gate']])
  assert.deepEqual([rolloutOf(ps, BIG_RO).roundAsks, rolloutOf(ps, SO_RO).roundAsks, rolloutOf(ps, IB_RO).roundAsks],
    [['big-gated'], ['bigso-gate'], []], 'roundAsks are what the round asks')
  const sm = ok(py(['sessions', '--plan', keep('vb-plan-small.json', JSON.stringify(ps)), '--status', `${BIG_RO}=11`, '--open', 'Big']))
  assert.deepEqual(sm.items.map((x) => [x.kind, x.rollout ?? x.project]), [['repair', BIG_RO], ['orient', 'Big']])
  assert.deepEqual(sm.items[1].prompt.split('\n'),
    ['/thread:orient [[Big]]', REPAIRS(BIG_RO), ROUND_ASKS(['big-gated']), PICKED_SMALL('1 Orient task')])
  // Draining, the round asks none of Big's sign-offs, so no line leaves them: the orient puts them (one owner).
  const draining = structuredClone(allSmall)
  draining.rollouts.find((r) => r.slug === BIG_RO).summary.pause_requested = true
  const drainScan = keep('vb-scan-small-drain.json', JSON.stringify(draining))
  const pd = ok(py(['plan', '--rank', VB_RANK, '--scan', drainScan]))
  const drainAsked = ok(py(['rounds', '--rank', VB_RANK, '--scan', drainScan, '--budget', '30'])).signOffs.find((x) => x.slug === 'big-gated')
  assert.deepEqual([drainAsked.ask, drainAsked.why, rolloutOf(pd, BIG_RO).roundAsks], [false, 'draining', []])
  const sd = ok(py(['sessions', '--plan', keep('vb-plan-small-drain.json', JSON.stringify(pd)), '--status', `${BIG_RO}=13`, '--open', 'Big']))
  assert.deepEqual(sd.items.find((x) => x.kind === 'orient').prompt.split('\n'), ['/thread:orient [[Big]]', PICKED_SMALL('1 Orient task')])
})

// ---- D24. rank-stamp: orient-all § 7's estate rank (ADR 0067 d9) -----------------------------------------------------------
// Each case builds its own fixture vault under S: live rollout notes the plan lists (a begun one, never-begun ones by
// `captured:`, a superseded one, a done one) and the notes this pass's forks wrote, whose Queue members the rank grades.
const LEG_PY = path.join(root, 'skills', 'execute', 'scripts', 'leg.py')
const PASS = '2026-11-03T09:00:00+00:00'
const OLD = '2026-10-30T09:00:00+00:00'
function rankVault(name) {
  const VR = path.join(S, 'rank-vaults', name)
  fs.rmSync(VR, { recursive: true, force: true })
  const TR = path.join(VR, 'Work', 'Tasks')
  mkdir(path.join(VR, 'Work', 'Projects'))
  const ro = (slug, { captured = '2026-10-01', stamp = null, began = null, status = 'open', member = `${slug}-a` } = {}) => {
    const fmLines = ['tags:\n  - rollout', `status: ${status}`, 'protocol_version: 5', 'shape: serial', `captured: ${captured}`]
    if (stamp) fmLines.push(`estate_rank: ${stamp[0]}`, `estate_rank_at: "${stamp[1]}"`)
    const log = began ? `\n## Leg log\n\n- ${began} Leg 1 began: leg-1 session s in cc-x from /x\n` : ''
    write(path.join(TR, `${slug}.md`), fm(fmLines.join('\n'), `\n## Notes\n\nA chain.\n\n## Queue\n\n| # | Task | Launch | Surfaces |\n` +
      `|---|---|---|---|\n| 1 | [[${member}\\|a]] | \`cc-x\` from \`/x\` | \`ext:x\` |\n${log}`))
    return path.join(TR, `${slug}.md`)
  }
  return { VR, TR, ro }
}
const rankFile = (tasks) => keep(`rank-stamp-${tasks.map((t) => t.slug).join('-') || 'none'}.json`,
  JSON.stringify({ schema: 1, today: '2026-11-03', tasks, runs: [], decisions: [], orient: [], unpark: [] }))
const planFile2 = (VR, name, rollouts) => keep(`rank-stamp-plan-${name}.json`, JSON.stringify({ schema: 1, vault: VR, rollouts,
  schedule: [], orient: [], pick: [] }))
const row = (VR, p, holds = []) => ({ slug: path.basename(p, '.md'), note: path.relative(VR, p).split(path.sep).join('/'), holds })
const stampOf = (p) => { const t = fs.readFileSync(p, 'utf8'); const n = /^estate_rank: (.*)$/m.exec(t); const a = /^estate_rank_at: "(.*)"$/m.exec(t); return n && a ? [Number(n[1]), a[1]] : null }
const stamp = (args, extra = {}) => py(['rank-stamp', ...args], extra)
// The order_key order of some notes, read through leg.py itself (a python3 child).
function legOrder(paths) {
  const r = spawnSync('python3', ['-c', `
import importlib.util, json, sys
from pathlib import Path
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("leg", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.rr, m.sc = m._load("reconcile_rollout", m.RR_SRC), m._load("serial_chains", m.SC_SRC)
def key(p):
    n = m.rr.Note(Path(p)); began = next((e["stamp"] for e in m.parse_log(n) if e["kind"] == "began"), None)
    return m.order_key(Path(p).stem, began, m.sc.read_estate_rank(n, m.rr._parse_ts), n.get("captured"))
print(json.dumps([Path(p).stem for p in sorted(sys.argv[2:], key=key)]))`, LEG_PY, ...paths], { encoding: 'utf8', env, cwd: S })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

test('D24. rank-stamp: live runs keep their order ahead of this pass\'s, new ones by their best member rank; reruns, a dry run and refusals', () => {
  const { VR, TR, ro } = rankVault('order')
  const lb = ro('lb-rollout-2026-10-05', { captured: '2026-10-05', began: '2026-10-20T10:00+00:00' })
  const la = ro('la-rollout-2026-10-01', { captured: '2026-10-01' })
  const lc = ro('lc-rollout-2026-10-03', { captured: '2026-10-03' })
  const ls = ro('ls-rollout-2026-10-02', { captured: '2026-10-02' })
  const ld = ro('ld-rollout-2026-10-02', { status: 'done' })
  const w1 = ro('w1-rollout-2026-11-03', { captured: '2026-11-03' })
  const w2 = ro('w2-rollout-2026-11-03', { captured: '2026-11-03' })
  const w3 = ro('w3-rollout-2026-11-03', { captured: '2026-11-03' })
  const rank = rankFile([{ slug: 'w1-rollout-2026-11-03-a', rank: 5 }, { slug: 'w2-rollout-2026-11-03-a', rank: 2 },
    { slug: 'w3-rollout-2026-11-03-a', rank: null }])
  const plan = planFile2(VR, 'order', [row(VR, la), row(VR, lb), row(VR, lc), row(VR, ls, ['superseded', 'serial']), row(VR, ld)])
  const args = ['--rank', rank, '--plan', plan, '--wrote', w1, '--wrote', w2, '--wrote', w3, '--at', PASS]
  const before = snap(VR)
  const dry = ok(stamp([...args, '--dry-run']))
  assert.equal(dry.stamped.length, 6)
  assert.deepEqual(snap(VR), before, '--dry-run writes nothing')
  const j = ok(stamp(args))
  assert.equal(j.at, PASS)
  assert.deepEqual(j.stamped.map((x) => [path.basename(x.note, '.md'), x.rank, x.was]), [
    ['lb-rollout-2026-10-05', 1, null], ['la-rollout-2026-10-01', 2, null], ['lc-rollout-2026-10-03', 3, null],
    ['w2-rollout-2026-11-03', 4, null], ['w1-rollout-2026-11-03', 5, null], ['w3-rollout-2026-11-03', 6, null]],
    'live first in order_key order (begun, then the earlier captured:), then the new by their best member rank, nulls last')
  assert.deepEqual(j.excluded.map((x) => [path.basename(x.note, '.md'), x.why]), [['ls-rollout-2026-10-02', 'superseded'],
    ['ld-rollout-2026-10-02', 'done']])
  assert.deepEqual([j.failed, j.notReached], [null, []])
  assert.deepEqual([stampOf(lb), stampOf(w3), stampOf(ls)], [[1, PASS], [6, PASS], null])
  assert.match(fs.readFileSync(lb, 'utf8'), /^shape: serial\nestate_rank: 1\nestate_rank_at: "2026-11-03T09:00:00\+00:00"\n/m, 'stamped after shape:')
  const after = Object.fromEntries([lb, la, lc, w1, w2, w3].map((p) => [p, fs.readFileSync(p, 'utf8')]))
  const again = ok(stamp(args))
  assert.deepEqual([again.stamped, again.unchanged.length], [[], 6], 'an identical second run is unchanged')
  for (const [p, text] of Object.entries(after)) assert.equal(fs.readFileSync(p, 'utf8'), text, `${p}: the same bytes`)
  // Refusals: a plan that is not JSON, and an --at earlier than a live stamp; nothing written.
  const bad = keep('rank-stamp-bad.json', '{ not json')
  refusal(stamp(['--rank', rank, '--plan', bad]), /not JSON/)
  refusal(stamp(['--rank', rank, '--plan', plan, '--at', '2026-11-02T09:00:00+00:00']), /earlier than a live rollout's estate_rank_at/)
  refusal(stamp(['--rank', rank, '--plan', plan, '--at', 'yesterday']), /is not an ISO time/)
  for (const [p, text] of Object.entries(after)) assert.equal(fs.readFileSync(p, 'utf8'), text, `${p}: a refusal writes nothing`)
})

test('D24b. rank-stamp stops at the first note it cannot write, so the live order stands; a re-run finishes it', () => {
  const { VR, ro } = rankVault('partial')
  const live = [1, 2, 3, 4, 5].map((n) => ro(`l${n}-rollout-2026-10-0${n}`, { stamp: [n, OLD] }))
  const w1 = ro('w1-rollout-2026-11-03', { captured: '2026-11-03' })
  const rank = rankFile([{ slug: 'w1-rollout-2026-11-03-a', rank: 1 }])
  const plan = planFile2(VR, 'partial', live.map((p) => row(VR, p)))
  const order = legOrder(live)
  assert.deepEqual(order, live.map((p) => path.basename(p, '.md')))
  const bytes = Object.fromEntries([...live, w1].map((p) => [p, fs.readFileSync(p, 'utf8')]))
  fs.chmodSync(live[2], 0o444)
  let j
  try {
    const r = stamp(['--rank', rank, '--plan', plan, '--wrote', w1, '--at', PASS])
    assert.equal(r.status, 1, r.stderr)
    j = r.json
  } finally {
    fs.chmodSync(live[2], 0o644)
  }
  assert.deepEqual([path.basename(j.failed.note, '.md'), /PermissionError/.test(j.failed.why)], ['l3-rollout-2026-10-03', true])
  assert.deepEqual(j.notReached.map((x) => path.basename(x, '.md')), ['l4-rollout-2026-10-04', 'l5-rollout-2026-10-05', 'w1-rollout-2026-11-03'])
  assert.deepEqual(j.stamped.map((x) => [path.basename(x.note, '.md'), x.rank, x.was]), [['l1-rollout-2026-10-01', 1, { n: 1, at: OLD }],
    ['l2-rollout-2026-10-02', 2, { n: 2, at: OLD }]])
  for (const p of [live[2], live[3], live[4], w1]) assert.equal(fs.readFileSync(p, 'utf8'), bytes[p], `${p}: kept its bytes`)
  assert.deepEqual(legOrder(live), order, 'the live order stands: a stamped prefix and an untouched suffix')
  const re = ok(stamp(['--rank', rank, '--plan', plan, '--wrote', w1, '--at', PASS]))
  assert.deepEqual([re.unchanged.map((x) => path.basename(x, '.md')), re.stamped.map((x) => x.rank), re.failed],
    [['l1-rollout-2026-10-01', 'l2-rollout-2026-10-02'], [3, 4, 5, 6], null], 'the re-run stamps the rest')
  assert.deepEqual([...live, w1].map(stampOf), [1, 2, 3, 4, 5, 6].map((n) => [n, PASS]))
})

test('D24c. rank-stamp: without --at the pass is after every live stamp, and an edit made between the read and the save is kept', () => {
  const { VR, ro } = rankVault('clock')
  const ahead = new Date(Math.floor(Date.now() / 1000) * 1000 + 60000).toISOString().replace('.000Z', '+00:00')
  const l1 = ro('l1-rollout-2026-10-01', { stamp: [1, ahead] })
  const l2 = ro('l2-rollout-2026-10-02')
  const rank = rankFile([])
  const plan = planFile2(VR, 'clock', [row(VR, l1), row(VR, l2)])
  const j = ok(stamp(['--rank', rank, '--plan', plan]))
  assert.equal(Date.parse(j.at), Date.parse(ahead) + 1000, `the pass time ${j.at} is one second after the live stamp ${ahead}`)
  assert.deepEqual([stampOf(l1), stampOf(l2)], [[1, j.at], [2, j.at]])
  // Another writer edits the note after rank-stamp read it: Note.save re-applies the stamp to the fresh read. Its --at
  // is read off the pass above, never a fixed date: the live stamps sit a minute ahead of the real clock, and a pass
  // time earlier than one is refused (the fixed 2026-12-01T09:00 went red the moment the clock passed it).
  const later = new Date(Date.parse(j.at) + 60000).toISOString().replace('.000Z', '+00:00')
  const r = spawnSync('python3', ['-c', `
import importlib.util, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("ed", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
real = m.Mods
class Mods(real):
    def __init__(self, leg=False):
        super().__init__(leg)
        orig = self.RR.Note.save
        def save(note, dry_run=False):
            text = open(note.path).read()
            if "Edited by hand meanwhile." not in text:
                open(note.path, "w").write(text.replace("## Queue", "Edited by hand meanwhile.\\n\\n## Queue", 1))
            return orig(note, dry_run)
        self.RR.Note.save = save
m.Mods = Mods
sys.exit(m.main(sys.argv[2:]))`, DISPATCH, 'rank-stamp', '--rank', rank, '--plan', plan, '--at', later],
  { encoding: 'utf8', env, cwd: S })
  assert.equal(r.status, 0, r.stderr)
  for (const p of [l1, l2]) {
    const text = fs.readFileSync(p, 'utf8')
    assert.ok(text.includes('Edited by hand meanwhile.'), `${p}: the other writer's edit is kept`)
    assert.ok(text.split('\n').includes(`estate_rank_at: "${later}"`), `${p}: and the stamp lands`)
  }
})

// ---- D17b. a task the scan could not read is named for its cause ---------------------------------------------------
// Its own vault VU, planted for real: project Pf; ok (Ready); foo, whose next_action holds an unquoted `: ` on line 7
// (chorus-p95-2's break, 2026-11-04); cf, a One call that depends on foo; and Archive/foo.md, a dangling symlink, an
// unreadable namesake that must never shadow foo's why. The scan, the grades and the rank are the real ones.
test('D17b. slices, rank and preflight name a task whose frontmatter did not parse by the scan\'s why, and its dependants leave', () => {
  const VU = path.join(S, 'vu')
  const UT = path.join(VU, 'Work', 'Tasks')
  const task = (rest = '') => fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Pf]]"${rest}`)
  write(path.join(VU, 'Work', 'Projects', 'Pf.md'), fm('tags:\n  - project\nstatus: active'))
  write(path.join(UT, 'ok.md'), task())
  write(path.join(UT, 'foo.md'), task('\nnext_action: Build A2 from the board: the name first'))
  write(path.join(UT, 'cf.md'), task(links('depends-on', ['foo'])))
  mkdir(path.join(UT, 'Archive'))
  fs.symlinkSync(path.join(S, 'vu-gone.md'), path.join(UT, 'Archive', 'foo.md'))  // a moved file
  const scanRun = spawnSync('python3', [SCAN, '--vault', VU, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(scanRun.status, 0, scanRun.stderr)
  const scanFile = keep('vu-scan.json', scanRun.stdout)
  const WHY = 'frontmatter does not parse (line 7, next_action)'
  const FOO = 'Work/Tasks/foo.md'
  assert.deepEqual(JSON.parse(scanRun.stdout).unreadTasks, [{ slug: 'foo', note: FOO, why: WHY }])
  // slices: the scan's own why and the note, never `not in the scan`; that stays for a slug with no note at all.
  const sl = ok(py(['slices', '--scan', scanFile, '--dir', path.join(S, 'vu-out', 'named'), '--tasks', 'ok,foo,zz']))
  assert.deepEqual(sl.notGradeable, [{ slug: 'foo', why: WHY, note: FOO }, { slug: 'zz', why: 'not in the scan' }])
  // orient-all's pass (no --tasks) counts it among the skipped, never drops it silently.
  const all = ok(py(['slices', '--scan', scanFile, '--dir', path.join(S, 'vu-out', 'all')]))
  assert.deepEqual([all.gradeable, all.skipped], [2, 1])
  // rank: skipped `unreadable` with its reason and note, and the task that depends on it is held by it.
  const grades = keep('vu-grades.json', JSON.stringify({ project: 'Pf', tasks: [R('ok', 'serial'), G('cf', 'One call', 'serial', { decisions: one() })] }))
  const rankRun = spawnSync('python3', [RANK, 'rank', '--scan', scanFile, '--today', TODAY, '--grades', grades], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(rankRun.status, 0, rankRun.stderr)
  const rk = JSON.parse(rankRun.stdout)
  const rankFile = keep('vu-rank.json', rankRun.stdout)
  assert.deepEqual(rk.skipped, [{ slug: 'foo', why: 'unreadable', reason: WHY, note: FOO }])
  assert.deepEqual(rk.tasks.find((t) => t.slug === 'cf').blockedBy, [{ slug: 'foo', why: 'unreadable' }])
  // preflight: out as `unreadable`, decided or not; cf leaves through it whatever Lachy would answer, so nothing is asked.
  const OUT = [{ slug: 'foo', grade: null, why: 'unreadable', reason: WHY, note: FOO },
    { slug: 'cf', grade: 'One call', why: 'dependency', via: 'foo', note: 'Work/Tasks/cf.md' }]
  for (const more of [[], ['--decided', 'cf,foo']]) {
    const j = ok(preflight(['--tasks', 'ok,foo,cf', ...more], rankFile, scanFile))
    assert.deepEqual(j.queue, ['ok'], more.join(' '))
    assert.deepEqual(j.out, OUT, more.join(' '))
    assert.deepEqual([j.asks, j.index], [[], []], more.join(' '))
    assert.equal(j.counts.ungraded, 1)
  }
  // A --dep on it behaves the same; a kept task never leaves, and its warning names the unread dependency.
  const dep = ok(preflight(['--tasks', 'ok,foo', '--dep', 'ok=foo'], rankFile, scanFile))
  assert.deepEqual([dep.queue, dep.out.map((o) => [o.slug, o.why, o.via ?? null])], [[], [['ok', 'dependency', 'foo'], ['foo', 'unreadable', null]]])
  const kept = ok(preflight(['--tasks', 'ok,foo', '--kept', 'ok', '--dep', 'ok=foo'], rankFile, scanFile))
  assert.deepEqual([kept.queue, kept.warnings], [['ok'], ['[[ok]] keeps its place (a carried task that has started) but depends on ' +
    '[[foo]], which this rollout leaves out']])
})

// ---- D17c. a dependency nobody is building holds its task (schedule § 3, ADR 0078 d7, p51-1) ----------------------
// The three Watches replayed through the Pre-flight, each over its own shape: 0620581c (chorus-rollout-2026-10-23), a
// body-only `**Depends on:** [[x|alias]] (why).` another repo's open task; b45914c3 (smart-slider-rollout-2026-10-28),
// a body-only `Depends on [[x]].` an open task of a shared umbrella project; b61fa236 (thread-skill-rollout-2026-10-26),
// a `depends-on:` another repo's open task. Each is held as `waits` before the first Slot, with its dependants; a
// dependency that is done, or on a live rollout, holds nothing, and a fenced or later-sentence link is never read. A
// `## Depends on` heading's first paragraph is read too (15 open vault notes write it so), its clause running past an
// `e.g.`, and a paragraph that opens with "Nothing" names none.
test('D17c. preflight holds a task whose dependency outside the candidates nobody is building, with its dependants', () => {
  const VW = path.join(S, 'vw')
  const WT = path.join(VW, 'Work', 'Tasks')
  for (const p of ['Chorus', 'Thread Skill', 'Animately App', 'Animately', 'Agent Stable']) {
    write(path.join(VW, 'Work', 'Projects', `${p}.md`), fm('tags:\n  - project\nstatus: active'))
  }
  const task = (slug, status, projects, rest = '', body = '') => write(path.join(WT, `${slug}.md`),
    fm(`tags:\n  - task\nstatus: ${status}${links('projects', projects)}${rest}`, `\n# Task ${slug}\n\n## Notes\n\n${body}`))
  write(path.join(WT, 'ro-live.md'), fm('tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[Thread Skill]]"'))
  // 0620581c: the Watch's own line, its later sentence's link included.
  task('chorus-recovers', 'open', ['Chorus'], '', '**Depends on:** [[ts-p29-7|thread-skill p29-7]] (the verdict). The Login ' +
    'choice depends on [[chorus-spreads]] but can start with today\'s roomiest.\n')
  task('ts-p29-7', 'open', ['Thread Skill'])
  task('chorus-spreads', 'open', ['Chorus'])
  // b45914c3: the umbrella project is shared, and p8-2 depends on p8-1.
  task('slider-p8-1', 'open', ['Animately App', 'Animately'], '', 'Depends on [[animately-github-org-billing]].\n')
  task('animately-github-org-billing', 'open', ['Animately'])
  task('slider-p8-2', 'open', ['Animately App'], links('depends-on', ['slider-p8-1']))
  // b61fa236: frontmatter, another repo's open task; a One call is held too, and never asked.
  task('ts-p31-2', 'open', ['Thread Skill'], links('depends-on', ['agent-stable-p2-3']))
  task('agent-stable-p2-3', 'open', ['Agent Stable'])
  task('ts-call', 'open', ['Thread Skill'], links('depends-on', ['agent-stable-p2-3']))
  // Controls: a done dependency, one on a live rollout, one only in a fence, one after "Depends on nothing;".
  task('ts-done', 'open', ['Thread Skill'], links('depends-on', ['dep-done']))
  task('dep-done', 'done', ['Agent Stable'])
  task('ts-flight', 'open', ['Thread Skill'], '', 'Depends on [[dep-flight]].\n')
  task('dep-flight', 'open', ['Agent Stable'], '\nrollout: "[[ro-live]]"')
  task('ts-fence', 'open', ['Thread Skill'], '', '```\nDepends on [[chorus-spreads]]\n```\n')
  task('ts-nothing', 'open', ['Thread Skill'], '', 'Depends on nothing; build order puts [[chorus-spreads]] first.\n')
  // A heading's first paragraph, its links mirrored in no `depends-on:`, held; and one that names nothing.
  task('ts-heading', 'open', ['Thread Skill'], '', '## Depends on\n\n[[agent-stable-p2-3]] and [[dep-done]] (e.g. [[dep-flight]]).\n' +
    'Pairs with [[chorus-spreads]].\n\n## Done when\n\nSee [[ts-p29-7]].\n')
  task('ts-heading-none', 'open', ['Thread Skill'], '', '### Depends on\n\nNothing (if [[chorus-spreads]] lands first, reuse it).\n')
  // A carried task that has started keeps its place, and is named.
  task('ts-kept', 'in_progress', ['Thread Skill'], '\nrollout: "[[ro-live]]"' + links('depends-on', ['agent-stable-p2-3']))
  const scanRun = spawnSync('python3', [SCAN, '--vault', VW, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(scanRun.status, 0, scanRun.stderr)
  const scan = JSON.parse(scanRun.stdout)
  const row = (slug) => scan.tasks.find((t) => t.slug === slug)
  assert.deepEqual(row('chorus-recovers').bodyDependsOn, ['ts-p29-7'], 'the clause ends at its sentence: no later link')
  assert.deepEqual([row('slider-p8-1').bodyDependsOn, row('ts-fence').bodyDependsOn, row('ts-nothing').bodyDependsOn,
    row('ts-p31-2').bodyDependsOn, row('ts-heading-none').bodyDependsOn], [['animately-github-org-billing'], [], [], [], []])
  assert.deepEqual(row('ts-heading').bodyDependsOn, ['agent-stable-p2-3', 'dep-done', 'dep-flight'],
    'a heading\'s first paragraph, to its clause end, past an e.g.')
  const scanFile = keep('vw-scan.json', scanRun.stdout)
  const CANDS = ['chorus-recovers', 'slider-p8-1', 'slider-p8-2', 'ts-p31-2', 'ts-call', 'ts-done', 'ts-flight', 'ts-fence',
    'ts-nothing', 'ts-heading', 'ts-heading-none', 'ts-kept']
  const grades = keep('vw-grades.json', JSON.stringify([
    ...['Chorus', 'Animately App'].map((project) => ({ project, tasks: CANDS.filter((s) => (project === 'Chorus' ? s.startsWith('chorus') : s.startsWith('slider')))
      .map((s) => R(s, 'serial')) })),
    { project: 'Thread Skill', tasks: [...['ts-p31-2', 'ts-done', 'ts-flight', 'ts-fence', 'ts-nothing', 'ts-heading', 'ts-heading-none']
      .map((s) => R(s, 'serial')),
      G('ts-call', 'One call', 'serial', { decisions: one() })] }]))
  const rankRun = spawnSync('python3', [RANK, 'rank', '--scan', scanFile, '--today', TODAY, '--grades', grades], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(rankRun.status, 0, rankRun.stderr)
  const rankFile = keep('vw-rank.json', rankRun.stdout)
  const j = ok(preflight(['--tasks', CANDS.join(','), '--kept', 'ts-kept'], rankFile, scanFile))
  assert.deepEqual(j.queue, ['ts-done', 'ts-flight', 'ts-fence', 'ts-nothing', 'ts-heading-none', 'ts-kept'])
  assert.deepEqual(j.out, [
    { slug: 'chorus-recovers', grade: 'Ready', why: 'waits', via: 'ts-p29-7', reason: 'open, on no live rollout', project: 'Thread Skill',
      note: 'Work/Tasks/chorus-recovers.md' },
    { slug: 'slider-p8-1', grade: 'Ready', why: 'waits', via: 'animately-github-org-billing', reason: 'open, on no live rollout',
      project: 'Animately', note: 'Work/Tasks/slider-p8-1.md' },
    { slug: 'slider-p8-2', grade: 'Ready', why: 'dependency', via: 'slider-p8-1', note: 'Work/Tasks/slider-p8-2.md' },
    { slug: 'ts-p31-2', grade: 'Ready', why: 'waits', via: 'agent-stable-p2-3', reason: 'open, on no live rollout', project: 'Agent Stable',
      note: 'Work/Tasks/ts-p31-2.md' },
    { slug: 'ts-call', grade: 'One call', why: 'waits', via: 'agent-stable-p2-3', reason: 'open, on no live rollout', project: 'Agent Stable',
      note: 'Work/Tasks/ts-call.md' },
    { slug: 'ts-heading', grade: 'Ready', why: 'waits', via: 'agent-stable-p2-3', reason: 'open, on no live rollout', project: 'Agent Stable',
      note: 'Work/Tasks/ts-heading.md' }])
  assert.deepEqual([j.asks, j.index], [[], []], 'a held One call is never asked')
  assert.deepEqual(j.warnings, ['[[ts-kept]] keeps its place (a carried task that has started) but waits on [[agent-stable-p2-3]] ' +
    '(open, on no live rollout), which nobody is building'])
  // Decided or not, a held task stays out.
  assert.ok(ok(preflight(['--tasks', CANDS.join(','), '--kept', 'ts-kept', '--decided', 'ts-call'], rankFile, scanFile)).out
    .some((o) => o.slug === 'ts-call' && o.why === 'waits'))
})

// ---- D25. a gate the grade names and the sweep misses is asked ahead (p56-2, ADR 0034) -----------------------------
// Its own vault VG, scanned and ranked for real. pub, Ready, is graded irreversible on a note the sweep reads clean (the
// 16 Nov Animately live publish); dep depends on it. swept and tok are graded a kind their notes hit (a live publish, a
// `token`); key is a One call graded credential on a clean note; both is graded credential and irreversible on a clean
// note; spend is graded spend alone; plain has no gate; og is Orient, graded irreversible, and behind, graded
// irreversible on a clean note, depends on og. A signed gate is an `## Approved gates` bullet of its own kind (its
// leading `<kind>:`); the section's words are swept for no kind.
test('D25. preflight --ask-gates: a gate the grade names and the sweep misses is asked in the round; signed, its task queues; unsigned, it is left out with its line', () => {
  const VG = path.join(S, 'vg')
  const GT = path.join(VG, 'Work', 'Tasks')
  write(path.join(VG, 'Work', 'Projects', 'Pf.md'), fm('tags:\n  - project\nstatus: active'))
  const task = (slug, body = '', rest = '') => write(path.join(GT, `${slug}.md`),
    fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Pf]]"${rest}`, `\n# Task ${slug}\n\n## Notes\n\n${body}\n`))
  task('pub', 'Swap the hero copy in the Webflow Designer and republish the site.')
  task('dep', '', links('depends-on', ['pub']))
  task('swept', 'Publish animately.co live from the Designer.')
  task('tok', 'Trim the system prompt so a reply uses fewer tokens.')
  task('key', 'Rotate the deploy hook the build calls.')
  task('both', 'Swap the hero copy in the Webflow Designer and republish the site with the account owner signed in.')
  for (const s of ['spend', 'plain', 'og']) task(s)
  task('behind', 'Swap the footer copy in the Webflow Designer and republish the site.', links('depends-on', ['og']))
  const CANDS = ['pub', 'dep', 'swept', 'tok', 'key', 'both', 'spend', 'plain', 'og', 'behind']
  const scanRun = spawnSync('python3', [SCAN, '--vault', VG, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(scanRun.status, 0, scanRun.stderr)
  const scanFile = keep('vg-scan.json', scanRun.stdout)
  const PUB_WHY = 'the hero copy goes out on the public site'
  const irr = { gates: ['irreversible'] }
  const gradeRows = [R('pub', 'serial', { ...irr, why: PUB_WHY }), R('dep', 'serial'), R('swept', 'serial', irr),
    R('tok', 'serial', { gates: ['credential'] }), G('key', 'One call', 'serial', { decisions: one(), gates: ['credential'] }),
    R('both', 'serial', { gates: ['credential', 'irreversible'] }), R('spend', 'serial', { gates: ['spend'] }), R('plain', 'serial'),
    G('og', 'Orient', 'serial', irr), R('behind', 'serial', irr)]
  const grades = keep('vg-grades.json', JSON.stringify({ project: 'Pf', tasks: gradeRows }))
  const rankRun = spawnSync('python3', [RANK, 'rank', '--scan', scanFile, '--today', TODAY, '--grades', grades], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(rankRun.status, 0, rankRun.stderr)
  const rk = JSON.parse(rankRun.stdout)
  const rankFile = keep('vg-rank.json', rankRun.stdout)
  const VG_BEFORE = snap(VG)
  const pf = (more = [], scan = scanFile, rank = rankFile) => ok(preflight(['--tasks', CANDS.join(','), ...more], rank, scan))
  const flagged = (more = [], scan = scanFile, rank = rankFile) => pf(['--ask-gates', ...more], scan, rank)
  const row = (j, slug) => j.tasks.find((t) => t.slug === slug)
  const gateAsks = (j) => j.index.filter((x) => x.kind === 'gate').map((x) => [x.slug, x.gate])
  const UNSIGNED = (kinds) => `its grade names ${kinds} sign-off its note never words, and none is signed`
  const signed = (kind, act) => `\n## Approved gates\n\n- ${kind}: ${act} (approved ${TODAY}, asked ahead at schedule)\n`

  // (a) Without the flag (orient-all's fork and the chain): today's split, no gate read from a grade, no new key (no note
  // here declares a credential, which is read on every call: D32).
  const plainRun = pf()
  assert.deepEqual(plainRun.queue, ['pub', 'dep', 'swept', 'tok', 'both', 'spend', 'plain'])
  assert.deepEqual(outOf(plainRun), [['key', 'undecided', null], ['og', 'orient', null], ['behind', 'dependency', 'og']])
  assert.deepEqual(plainRun.index.map((x) => [x.kind, x.slug]), [['one-call', 'key']])
  for (const r of [...plainRun.tasks, ...plainRun.out]) {
    assert.ok(r.why !== 'unsigned' && !('gates' in r) && !('swept' in r), JSON.stringify(r))
  }

  // (b) With it: pub and both leave unsigned with dep through pub; key stays undecided; the gate questions follow the
  // One call, in the rank's order and ASK_GATE_KINDS order within a task.
  const j = flagged()
  assert.deepEqual(j.queue, ['swept', 'tok', 'spend', 'plain'])
  assert.deepEqual(j.out, [
    { slug: 'pub', grade: 'Ready', why: 'unsigned', reason: UNSIGNED('an irreversible'), gates: ['irreversible'], note: 'Work/Tasks/pub.md' },
    { slug: 'dep', grade: 'Ready', why: 'dependency', via: 'pub', note: 'Work/Tasks/dep.md' },
    { slug: 'key', grade: 'One call', why: 'undecided', note: 'Work/Tasks/key.md' },
    { slug: 'both', grade: 'Ready', why: 'unsigned', reason: UNSIGNED('a credential and an irreversible'),
      gates: ['credential', 'irreversible'], note: 'Work/Tasks/both.md' },
    { slug: 'og', grade: 'Orient', why: 'orient', home: 'Pf', note: 'Work/Tasks/og.md' },
    { slug: 'behind', grade: 'Ready', why: 'dependency', via: 'og', note: 'Work/Tasks/behind.md' }])
  assert.deepEqual(row(j, 'swept').swept, ['irreversible'])
  assert.deepEqual(row(j, 'tok').swept, ['credential'])
  for (const s of ['spend', 'plain', 'behind', 'og', 'dep', 'key']) assert.ok(!('swept' in row(j, s)) && !('gates' in row(j, s)), s)
  const order = rk.tasks.map((t) => t.slug).filter((s) => ['pub', 'key', 'both'].includes(s))
  const want = order.flatMap((s) => (s === 'both' ? [['both', 'credential'], ['both', 'irreversible']] : [[s, s === 'pub' ? 'irreversible' : 'credential']]))
  assert.equal(j.index[0].kind, 'one-call')
  assert.deepEqual(gateAsks(j), want)
  assert.deepEqual(j.index.map((x) => x.kind), ['one-call', 'gate', 'gate', 'gate', 'gate'])
  assert.equal(j.asks.length, j.index.length)
  j.index.forEach((x, i) => {
    const q = j.asks[i][0]
    assert.equal(q.question, x.question)
    if (x.kind !== 'gate') return
    assert.equal(q.header, 'Gate ahead')
    assert.deepEqual(q.options.map((o) => o.label), ['Sign it off now', 'Leave it out'])
    assert.deepEqual([x.labels, x.texts, x.recommended, 'decision' in x, x.note], [['Sign it off now', 'Leave it out'],
      ['Sign it off now', 'Leave it out'], null, false, `Work/Tasks/${x.slug}.md`])
    assert.ok(q.options.every((o) => !o.label.includes('(Recommended)') && o.description), JSON.stringify(q.options))
    assert.ok(x.question.startsWith(`[[${x.slug}]] its grade names a${x.gate === 'irreversible' ? 'n' : ''} ${x.gate} sign-off`), x.question)
    assert.ok(x.question.includes('The act is named above') && x.question.endsWith('leave this task out of this rollout?'), x.question)
  })
  assert.ok(j.index.find((x) => x.slug === 'pub').question.includes(`(the grade says: ${PUB_WHY})`))

  // (c) Signed: its `## Approved gates` bullet lets pub in, and dep with it; the bullet's hit is reported as swept.
  const signedScan = recordedIn('d25-signed', VG, scanFile, [], { pub: signed('irreversible', 'republish the site') })
  const c = flagged([], signedScan)
  assert.ok(c.queue.includes('pub') && c.queue.includes('dep'), JSON.stringify(c.queue))
  assert.deepEqual(row(c, 'pub').swept, ['irreversible'])
  assert.ok(!gateAsks(c).some(([s]) => s === 'pub'))

  // (d) --decided names no sign-off: a Ready task named decided with no bullet stays unsigned.
  assert.equal(row(flagged(['--decided', 'pub']), 'pub').why, 'unsigned')

  // (e) A One call answered and recorded with its gate unsigned is out as unsigned; with its bullet too, it is in.
  const keyAnswered = recordedIn('d25-key', VG, scanFile, [['key', 'Which way?', 'left']])
  const e1 = row(flagged(['--decided', 'key'], keyAnswered), 'key')
  assert.deepEqual([e1.in, e1.why, e1.gates, e1.reason], [false, 'unsigned', ['credential'], UNSIGNED('a credential')])
  const keySigned = recordedIn('d25-key-signed', VG, scanFile, [['key', 'Which way?', 'left']],
    { key: signed('credential', 'rotate the deploy hook') })
  assert.deepEqual(flagged(['--decided', 'key'], keySigned).queue.includes('key'), true)

  // (f) Two kinds: one bullet leaves it out on the kind still open, asked once; both bullets let it in, unasked.
  const half = flagged([], recordedIn('d25-half', VG, scanFile, [], { both: signed('credential', 'the account owner signs in') }))
  const f1 = row(half, 'both')
  assert.deepEqual([f1.why, f1.gates, f1.swept, f1.reason], ['unsigned', ['irreversible'], ['credential'], UNSIGNED('an irreversible')])
  assert.deepEqual(gateAsks(half).filter(([s]) => s === 'both'), [['both', 'irreversible']])
  const whole = flagged([], recordedIn('d25-whole', VG, scanFile, [], {
    both: signed('credential', 'the account owner signs in') + `- irreversible: republish the site (approved ${TODAY}, asked ahead at schedule)\n` }))
  assert.ok(whole.queue.includes('both'))
  assert.ok(!gateAsks(whole).some(([s]) => s === 'both'))
  // A bullet signs its own kind alone: its free words clear no other kind, whatever they hit (`Vercel` and `Supabase`
  // are credential hits, `publish the site live` and `to production` irreversible ones). key is graded credential alone.
  const answered = [['key', 'Which way?', 'left']]
  for (const [name, slug, bullet, open, swept, more, answers] of [
    ['irr-names-service', 'both', signed('irreversible', 'deploy the new hero to production on Vercel'), 'credential', ['irreversible'], [], []],
    ['cred-names-publish', 'both', signed('credential', 'sign in to Webflow as the owner to publish the site live'), 'irreversible',
      ['credential'], [], []],
    ['other-kind-alone', 'key', signed('irreversible', 'drop the old table in Supabase'), 'credential', undefined, ['--decided', 'key'], answered],
  ]) {
    const x = flagged(more, recordedIn(`d25-${name}`, VG, scanFile, answers, { [slug]: bullet }))
    const r = row(x, slug)
    assert.deepEqual([r.in, r.why, r.gates, r.swept], [false, 'unsigned', [open], swept], name)
    assert.deepEqual(gateAsks(x).filter(([s]) => s === slug), [[slug, open]], name)
  }

  // (g) A note gone since the scan: fail closed, unasked. A task that leaves whatever he answers is never read.
  const gone = keep('vg-gone-scan.json', JSON.stringify({ ...JSON.parse(scanRun.stdout), vault: path.join(S, 'vg-gone') }))
  const g = flagged([], gone)
  for (const [s, kinds] of [['pub', ['irreversible']], ['both', ['credential', 'irreversible']], ['swept', ['irreversible']], ['tok', ['credential']]]) {
    const r = row(g, s)
    assert.deepEqual([r.why, r.reason, r.gates], ['unsigned', 'its note cannot be read', kinds], s)
  }
  assert.deepEqual([row(g, 'behind').why, row(g, 'behind').via], ['dependency', 'og'])
  assert.deepEqual(g.queue, ['spend', 'plain'])
  assert.deepEqual(gateAsks(g), [])
  assert.deepEqual(g.index.map((x) => [x.kind, x.slug]), [['one-call', 'key']])

  // (h) A kept task is never read or asked.
  const h = flagged(['--kept', 'pub'])
  assert.deepEqual([row(h, 'pub').why, h.queue.includes('dep')], ['kept', true])
  assert.ok(!gateAsks(h).some(([s]) => s === 'pub'))

  // (i) A rank row whose gates is not a list names none.
  const rkStr = structuredClone(rk)
  rkStr.tasks.find((t) => t.slug === 'pub').gates = 'irreversible'
  const i = flagged([], scanFile, keep('vg-rank-str.json', JSON.stringify(rkStr)))
  assert.ok(i.queue.includes('pub') && i.queue.includes('dep'))

  // (k) A One call named decided with no recorded answer stays unrecorded, never read for its gate.
  const k = row(flagged(['--decided', 'key']), 'key')
  assert.deepEqual([k.why, k.reason, 'gates' in k], ['unrecorded', 'no recorded answer to: Which way?', false])
  assert.ok(!gateAsks(flagged(['--decided', 'key'])).some(([s]) => s === 'key'))

  // (j) Read-only: the flagged calls wrote nothing in the vault, and loading gated_inputs.py left no bytecode.
  assert.deepEqual(snap(VG), VG_BEFORE)
  assert.deepEqual(pycache(), PYCACHE_BEFORE, 'no bytecode written beside the scripts')
})

// ---- The Drop fixture (D26-D28; p50-3, ADR 0077 d4) ----------------------------------------------------------------
// Its own vault VDR, scanned and ranked for real: project Pd, Ready dp-keep, confident Drops dp-dup (a duplicate of
// dp-keep, graded with `of: [[dp-keep]]`, which the ranker cleans to the slug; its note never asked) and dp-stale
// (session-shaped); dp-meh, a duplicate graded medium, and dp-kept, whose
// note records `Drop this task? … → Keep it`, both doubted into One calls; dp-needed, which Ready dp-user depends on,
// doubted too. dp-done is done, wf-rollout a rollout note, and Sub/dp-sub a task note below Work/Tasks. Each case that
// writes runs on its own fresh copy, so no record crosses another.
const VDR = path.join(S, 'vdr')
const VDR_TASKS = path.join(VDR, 'Work', 'Tasks')
const KEPT = '\n## Decisions (asked ahead 2026-10-01)\n\n- Drop this task? It looks stale: old → Keep it (asked at /thread:orient-all; ' +
  'recommended: Drop it)\n'
const TDR = (slug, rest = '', body = '', dir = VDR_TASKS) => write(path.join(dir, `${slug}.md`),
  fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Pd]]"${rest}`, `\n# Task ${slug}\n${body}`))
write(path.join(VDR, 'Work', 'Projects', 'Pd.md'), fm('tags:\n  - project\nstatus: active'))
for (const s of ['dp-keep', 'dp-dup', 'dp-stale', 'dp-meh', 'dp-needed']) TDR(s)
TDR('dp-kept', '', KEPT)
TDR('dp-user', links('depends-on', ['dp-needed']))
TDR('dp-done', '', '', VDR_TASKS)
fs.writeFileSync(path.join(VDR_TASKS, 'dp-done.md'), fs.readFileSync(path.join(VDR_TASKS, 'dp-done.md'), 'utf8').replace('status: open', 'status: done'))
TDR('dp-sub', '', '', path.join(VDR_TASKS, 'Sub'))
write(path.join(VDR_TASKS, 'wf-rollout.md'), fm('tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[Pd]]"'))
const vdrScanRun = spawnSync('python3', [SCAN, '--vault', VDR, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
const VDR_SCAN = path.join(S, 'vdr-run', 'scan.json')
if (vdrScanRun.status === 0) write(VDR_SCAN, vdrScanRun.stdout)
const XD = (slug, drop, shape = 'serial') => G(slug, 'Drop', shape, { drop: { confidence: 'high', why: `fixture drop for ${slug}`, ...drop } })
const VDR_GRADES = path.join(S, 'vdr-run', 'grades-01.json')
write(VDR_GRADES, JSON.stringify({ project: 'Pd', tasks: [R('dp-keep', 'serial'), R('dp-user', 'serial'),
  XD('dp-dup', { reason: 'duplicate', of: '[[dp-keep]]' }), XD('dp-stale', { reason: 'stale' }, 'session'),
  XD('dp-meh', { reason: 'duplicate', of: 'dp-keep', confidence: 'medium' }), XD('dp-kept', { reason: 'stale' }),
  XD('dp-needed', { reason: 'stale' })] }, null, 2) + '\n')
const VDR_RANK = path.join(S, 'vdr-run', 'rank.json')
const vdrRankRun = vdrScanRun.status === 0 ? spawnSync('python3', [RANK, 'rank', '--scan', VDR_SCAN, '--today', TODAY, '--grades', VDR_GRADES],
  { encoding: 'utf8', cwd: S, env, timeout: 60000 }) : null
if (vdrRankRun?.status === 0) write(VDR_RANK, vdrRankRun.stdout)
const vdrRanked = () => {
  assert.equal(vdrScanRun.status, 0, vdrScanRun.stderr)
  assert.equal(vdrRankRun?.status, 0, vdrRankRun?.stderr)
  return JSON.parse(vdrRankRun.stdout)
}
const VDR_BEFORE = snap(VDR)
const vdrCopy = (name) => { const d = path.join(S, 'vdr-copies', name); fs.cpSync(VDR, d, { recursive: true }); return d }
const vdrNote = (dir, slug) => path.join(dir, 'Work', 'Tasks', `${slug}.md`)
const dropRun = (more) => py(['drop', '--today', TODAY, ...more])
const UNDO = '(reversible: set status back to open and move it out of Archive/)'
// What `drop` makes of a note: status dropped and completed, then one Notes line; every other byte kept.
const droppedText = (before, line) => `${before.replace('status: open', 'status: "dropped"').replace('\n---\n', `\ncompleted: "${TODAY}"\n---\n`)}\n## Notes\n\n${line}\n`
// estate-rank.py's drop_answer() on a note, from a python child (the shared-shape pin with `record`).
const dropAnswer = (file) => {
  const r = spawnSync('python3', ['-B', '-c', 'import importlib.util, json, sys\ns = importlib.util.spec_from_file_location("er", sys.argv[1])\n' +
    'm = importlib.util.module_from_spec(s); s.loader.exec_module(m)\nprint(json.dumps(m.drop_answer(open(sys.argv[2]).read())))', RANK, file],
  { encoding: 'utf8', env })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

// ---- D26. drop: the Drop grade's archive move --------------------------------------------------------------------
test('D26. drop: --rank writes each confident Drop (status, completed, one Notes line), reruns are no-change, a dry run writes nothing; refusals leave the file alone', () => {
  const rk = vdrRanked()
  assert.deepEqual(rk.drop.map((d) => d.slug), ['dp-dup', 'dp-stale'])
  const V1 = vdrCopy('d26')
  const before = Object.fromEntries(['dp-dup', 'dp-stale'].map((s) => [s, fs.readFileSync(vdrNote(V1, s), 'utf8')]))
  const w = dropRun(['--rank', VDR_RANK, '--vault', V1, '--by', 'orient-all'])
  assert.deepEqual([w.status, w.stderr, w.stdout], [0, '', 'dropped Work/Tasks/dp-dup.md (duplicates [[dp-keep]])\n' +
    'dropped Work/Tasks/dp-stale.md (stale)\n'])
  // dp-dup's note never recorded `Drop this task?`: no answer, so nothing keeps it.
  assert.equal(fs.readFileSync(vdrNote(V1, 'dp-dup'), 'utf8'), droppedText(before['dp-dup'],
    `- ${TODAY} dropped by /thread:orient-all: duplicates [[dp-keep]]: fixture drop for dp-dup ${UNDO}`))
  assert.equal(fs.readFileSync(vdrNote(V1, 'dp-stale'), 'utf8'), droppedText(before['dp-stale'],
    `- ${TODAY} dropped by /thread:orient-all: stale: fixture drop for dp-stale ${UNDO}`))
  const again = dropRun(['--rank', VDR_RANK, '--vault', V1])
  assert.deepEqual([again.status, again.stdout], [0, 'Work/Tasks/dp-dup.md: already dropped [no-change]\nWork/Tasks/dp-stale.md: already dropped [no-change]\n'])
  // Undone (status back to open), its own drop line keeps it: refused until his Drop it is recorded that day.
  const restored = fs.readFileSync(vdrNote(V1, 'dp-dup'), 'utf8').replace('status: "dropped"', 'status: open')
  fs.writeFileSync(vdrNote(V1, 'dp-dup'), restored)
  refusal(dropRun(['--task', 'dp-dup', '--why', 'w', '--vault', V1]), new RegExp(`you restored it after its drop on ${TODAY}`))
  const redo = py(['record', '--task', 'dp-dup', '--question', 'Drop this task? Again', '--answer', 'Drop it', '--recommended', 'Keep it',
    '--today', TODAY, '--vault', V1])
  assert.equal(redo.status, 0, redo.stderr)
  const restoredAsked = fs.readFileSync(vdrNote(V1, 'dp-dup'), 'utf8')
  refusal(py(['drop', '--today', '2026-10-21', '--task', 'dp-dup', '--why', 'w', '--vault', V1]), /you restored it/)
  assert.equal(fs.readFileSync(vdrNote(V1, 'dp-dup'), 'utf8'), restoredAsked)
  assert.equal(dropRun(['--task', 'dp-dup', '--why', 'w', '--vault', V1]).status, 0, 'his Drop it, recorded today, drops it again')
  // A dry run writes nothing.
  const V2 = vdrCopy('d26-dry')
  const held = snap(V2)
  const dry = dropRun(['--rank', VDR_RANK, '--vault', V2, '--dry-run'])
  assert.deepEqual([dry.status, dry.stdout], [0, 'would drop Work/Tasks/dp-dup.md (duplicates [[dp-keep]])\nwould drop Work/Tasks/dp-stale.md (stale)\n'])
  assert.deepEqual(snap(V2), held)
  // A rank whose drop[] names a rollout note, a done task and a note below Work/Tasks: one refusal each, exit 1, and the
  // confident Drops still written.
  const V3 = vdrCopy('d26-refuse')
  const odd = keep('vdr-rank-odd.json', JSON.stringify({ ...rk, drop: [...rk.drop,
    { slug: 'wf-rollout', note: 'Work/Tasks/wf-rollout.md', home: 'Pd', reason: 'stale', of: null, why: 'x' },
    { slug: 'dp-done', note: 'Work/Tasks/dp-done.md', home: 'Pd', reason: 'stale', of: null, why: 'x' },
    { slug: 'dp-sub', note: 'Work/Tasks/Sub/dp-sub.md', home: 'Pd', reason: 'stale', of: null, why: 'x' }] }))
  const oddHeld = ['wf-rollout', 'dp-done', 'Sub/dp-sub'].map((s) => fs.readFileSync(vdrNote(V3, s), 'utf8'))
  const r = dropRun(['--rank', odd, '--vault', V3])
  assert.equal(r.status, 1, r.stderr)
  const lines = r.stderr.split('\n').filter(Boolean)
  assert.deepEqual(lines.map((l) => l.split(':')[1].trim()), ['drop refused wf-rollout', 'drop refused dp-done', 'drop refused dp-sub'])
  assert.match(lines[0], /is not a task note/)
  assert.match(lines[1], /not Active/)
  assert.match(lines[2], /not directly under/)
  assert.equal(r.stdout.split('\n').filter(Boolean).length, 2, 'the confident Drops are still written')
  assert.deepEqual(['wf-rollout', 'dp-done', 'Sub/dp-sub'].map((s) => fs.readFileSync(vdrNote(V3, s), 'utf8')), oddHeld)
  // --task: a note whose recorded answer is Keep it is refused, exit 2, byte-identical.
  const V4 = vdrCopy('d26-task')
  const kept = fs.readFileSync(vdrNote(V4, 'dp-kept'), 'utf8')
  refusal(dropRun(['--task', 'dp-kept', '--why', 'w', '--vault', V4]), /you kept it \(Keep it on 2026-10-01\)/)
  assert.equal(fs.readFileSync(vdrNote(V4, 'dp-kept'), 'utf8'), kept)
  // His Drop it, recorded, then written at his answer; drop_answer reads record's bullet back as Drop it.
  const q = rk.tasks.find((t) => t.slug === 'dp-meh').decisions[0].question
  const rec = py(['record', '--task', 'dp-meh', '--question', `[[dp-meh]] ${q}`, '--answer', 'Drop it', '--recommended', 'Drop it',
    '--today', TODAY, '--vault', V4, '--by', 'schedule'])
  assert.equal(rec.status, 0, rec.stderr)
  assert.deepEqual(dropAnswer(vdrNote(V4, 'dp-meh')), ['Drop it', TODAY])
  const meh = dropRun(['--task', 'dp-meh', '--why', 'w', '--by', 'schedule', '--vault', V4])
  assert.deepEqual([meh.status, meh.stdout], [0, 'dropped Work/Tasks/dp-meh.md (at your answer)\n'])
  assert.ok(fs.readFileSync(vdrNote(V4, 'dp-meh'), 'utf8').endsWith(`\n## Notes\n\n- ${TODAY} dropped by /thread:schedule at your answer: w ${UNDO}\n`))
  // A carried task still queued (open, its `rollout:` a live rollout) is in flight, so refused, unless --superseding names
  // that rollout, as `record` excepts it (schedule § 1.5 on a supersede).
  TDR('dp-carried', '\nrollout: "[[wf-rollout]]"', '', path.join(V4, 'Work', 'Tasks'))
  refusal(dropRun(['--task', 'dp-carried', '--why', 'w', '--vault', V4]), /is in flight/)
  const car = dropRun(['--task', 'dp-carried', '--why', 'w', '--by', 'schedule', '--superseding', 'wf-rollout', '--vault', V4])
  assert.deepEqual([car.status, car.stdout], [0, 'dropped Work/Tasks/dp-carried.md (at your answer)\n'])
  refusal(dropRun(['--task', 'dp-meh', '--rank', VDR_RANK, '--vault', V4]), /not both/)
  refusal(dropRun(['--task', 'dp-meh', '--vault', V4]), /--why/)
  assert.deepEqual(snap(VDR), VDR_BEFORE, 'only copies were written')
})

// ---- D27. preflight: every Drop is asked; his answer queues it or leaves it dropped ---------------------------------
test('D27. preflight: a Drop or a doubt is out `drop` and asked, never left out unseen; decided, Keep it queues and Drop it leaves it `dropped`; unrecorded, it is out', () => {
  const rk = vdrRanked()
  const TASKS_D = ['--tasks', 'dp-keep,dp-dup,dp-meh,dp-needed,dp-user']
  const a = ok(preflight(TASKS_D, VDR_RANK, VDR_SCAN))
  assert.deepEqual(a.queue, ['dp-keep'])
  assert.deepEqual(outOf(a), [['dp-dup', 'drop', null], ['dp-meh', 'drop', null], ['dp-needed', 'drop', null],
    ['dp-user', 'dependency', 'dp-needed']])
  assert.equal(a.counts.drop, 1)
  assert.deepEqual(a.index.map((x) => [x.slug, x.kind, x.drop, x.recommended]), [['dp-dup', 'one-call', true, 'Drop it'],
    ['dp-meh', 'one-call', true, 'Drop it'], ['dp-needed', 'one-call', true, 'Keep it']])
  for (const call of a.asks) noClosing(call[0].question)
  assert.match(a.asks[0][0].question, /^\[\[dp-dup\]\] Drop this task\? It duplicates \[\[dp-keep\]\]: fixture drop for dp-dup /)
  // Recorded: Keep it queues dp-meh as decided; Drop it leaves dp-dup out, `dropped`, never asked again.
  const qOf = (slug) => a.index.find((x) => x.slug === slug).decision.question
  const answered = recordedIn('d27', VDR, VDR_SCAN, [['dp-meh', qOf('dp-meh'), 'Keep it'], ['dp-dup', qOf('dp-dup'), 'Drop it']])
  const b = ok(preflight([...TASKS_D, '--decided', 'dp-meh,dp-dup'], VDR_RANK, answered))
  assert.deepEqual(b.tasks.filter((t) => ['dp-meh', 'dp-dup'].includes(t.slug)).map((t) => [t.slug, t.in, t.why]),
    [['dp-dup', false, 'dropped'], ['dp-meh', true, 'decided']])
  assert.ok(!b.index.some((x) => ['dp-meh', 'dp-dup'].includes(x.slug)))
  // Named --decided with nothing recorded: out `unrecorded`, never queued on a guess.
  const c = ok(preflight([...TASKS_D, '--decided', 'dp-dup,dp-meh'], VDR_RANK, VDR_SCAN))
  assert.deepEqual(c.out.filter((o) => ['dp-dup', 'dp-meh'].includes(o.slug)).map((o) => [o.slug, o.why, o.reason]), [
    ['dp-dup', 'unrecorded', 'no recorded answer to: Drop this task?'],
    ['dp-meh', 'unrecorded', `no recorded answer to: ${rk.tasks.find((t) => t.slug === 'dp-meh').decisions[0].question}`]])
  assert.deepEqual(snap(VDR), VDR_BEFORE)
})

// ---- D28. rounds, plan and log over Drops ---------------------------------------------------------------------------
test('D28. rounds asks each doubt with drop: true and no confident Drop; plan schedules a kept doubt and drops one answered Drop it this pass, holding its dependant; log keeps Drop lines', () => {
  const rk = vdrRanked()
  const r = ok(py(['rounds', '--rank', VDR_RANK, '--scan', VDR_SCAN, '--budget', '60']))
  assert.deepEqual(r.index.map((x) => [x.slug, x.drop]), [['dp-kept', true], ['dp-meh', true], ['dp-needed', true]])
  assert.deepEqual(r.oneCalls.map((x) => [x.slug, x.drop]), [['dp-kept', true], ['dp-meh', true], ['dp-needed', true]])
  for (const s of ['dp-dup', 'dp-stale']) assert.ok(!JSON.stringify([r.index, r.oneCalls, r.grill, r.top]).includes(`"${s}"`), s)
  const pl = (more = [], scan = VDR_SCAN) => ok(py(['plan', '--rank', VDR_RANK, '--scan', scan, ...more]))
  // Keep it: decided like any One call, so it is scheduled.
  assert.ok(pl(['--decided', 'dp-meh']).schedule.some((e) => e.members.includes('dp-meh')))
  // Drop it, recorded: dropped, whatever --decided says; its dependant is held `dependency dropped`.
  const VP = vdrCopy('d28')
  const q = rk.tasks.find((t) => t.slug === 'dp-needed').decisions[0].question
  const w = py(['record', '--task', 'dp-needed', '--question', q, '--answer', 'Drop it', '--recommended', 'Keep it', '--today', TODAY, '--vault', VP])
  assert.equal(w.status, 0, w.stderr)
  const scanVP = keep('vdr-scan-d28.json', JSON.stringify({ ...JSON.parse(fs.readFileSync(VDR_SCAN, 'utf8')), vault: VP }))
  for (const more of [[], ['--decided', 'dp-needed']]) {
    const p = pl(more, scanVP)
    assert.deepEqual(p.dropped, [{ slug: 'dp-needed', run: 'Pd/serial/-' }], more.join(' '))
    for (const k of ['undecided', 'held']) assert.ok(!p[k].some((x) => x.slug === 'dp-needed'), `${k} ${more.join(' ')}`)
    assert.ok(!p.schedule.some((e) => e.members.includes('dp-needed')))
    assert.deepEqual(p.held.find((x) => x.slug === 'dp-user')?.blockedBy, [{ slug: 'dp-needed', why: 'dependency dropped' }])
  }
  // A Drop it a past pass recorded (dated before the rank's today) is not this pass's answer: nothing is dropped.
  const VO = vdrCopy('d28-old')
  const wo = py(['record', '--task', 'dp-needed', '--question', q, '--answer', 'Drop it', '--recommended', 'Keep it', '--today', '2026-10-01',
    '--vault', VO])
  assert.equal(wo.status, 0, wo.stderr)
  const old = pl([], keep('vdr-scan-d28-old.json', JSON.stringify({ ...JSON.parse(fs.readFileSync(VDR_SCAN, 'utf8')), vault: VO })))
  assert.deepEqual([old.dropped, old.undecided.some((x) => x.slug === 'dp-needed')], [[], true])
  // Control: never answered, it is undecided and nothing is dropped.
  const plain = pl()
  assert.deepEqual([plain.dropped, plain.undecided.some((x) => x.slug === 'dp-needed')], [[], true])
  assert.ok(!plain.sessionLane.some((x) => x.slug === 'dp-stale'), 'a session-shaped Drop is in no lane')
  // log: a confident Drop's line has no rank; a doubt's carries raised ["doubt"]; each passes run_record's check.
  const lg = py(['log', '--rank', VDR_RANK, '--scan', VDR_SCAN, '--dry-run'], { THREAD_EVENTS_DIR: path.join(S, 'vdr-events') })
  assert.equal(lg.status, 0, lg.stderr)
  const line = (task) => JSON.parse(lg.stdout.split('\n').find((l) => l.startsWith(`would log grade ${task}: `)).replace(/^[^{]*/, ''))
  assert.deepEqual([line('dp-dup').grade, 'rank' in line('dp-dup'), line('dp-meh').grade, line('dp-meh').raised], ['Drop', false, 'One call', ['doubt']])
  assert.deepEqual(snap(VDR), VDR_BEFORE)
})

// ---- D29. plan over a deferring answer ---------------------------------------------------------------------------------
test('D29. plan: a recorded answer that defers (wait, hold, not yet, after) leaves its task out of every run, in waits[] with its why', () => {
  ranked()
  const VW = copyVault('d29')
  // Deferring answers: an offered option, his own words, and wordings past orient-all passes recorded (Keep it waiting,
  // After the studio test), each an offered and recommended option to a "now, or wait until …?" question.
  const WAITS = [['act-call', 'Which store?', 'Wait for the verdict', 'sqlite'], ['lab-01', 'Firmware?', 'Wait', REC40],
    ['lab-02', 'lab-02?', 'not yet', 'left'], ['lab-03', 'lab-03?', 'Hold', 'left'], ['lab-06', 'lab-06?', 'Keep it waiting', 'left'],
    ['lab-07', 'lab-07?', 'Keep waiting for real work', 'left'], ['lab-08', 'lab-08?', 'After the 4 Feb review', 'left'],
    ['lab-09', 'lab-09?', 'After the studio test', 'left']]
  // Decided: a pick, words that only mention a wait, and a Wait that a later pass's pick follows (the latest answer reads).
  const PICKS = [['lab-04', 'lab-04?', 'left', 'left'], ['lab-05', 'lab-05?', 'right, but wait on the logs first', 'left'],
    ['lab-10', 'lab-10?', 'Wait', 'left'], ['lab-10', 'lab-10?', 'right', 'left', '2026-10-21']]
  for (const [slug, q, a, rec, day = TODAY] of [...WAITS, ...PICKS]) {
    const w = py(['record', '--task', slug, '--question', q, '--answer', a, '--recommended', rec, '--today', day, '--vault', VW])
    assert.equal(w.status, 0, w.stderr)
  }
  const decided = [...new Set([...WAITS, ...PICKS].map(([s]) => s))].flatMap((s) => ['--decided', s])
  const scanVW = keep('scan-d29.json', JSON.stringify({ ...scanned(), vault: VW }))
  const p = ok(py(['plan', '--rank', RANK_FILE, '--scan', scanVW, ...decided]))
  const WHY = (q, a) => `your answer defers it: ${q} → ${a}`
  assert.deepEqual(p.waits, WAITS.map(([slug, q, a]) => ({ slug, run: slug === 'act-call' ? runId('Act', 'parallel', 'shared')
    : 'Lab/serial/-', grade: 'One call', why: WHY(q, a) })))
  for (const [slug] of WAITS) {
    assert.ok(!p.schedule.some((e) => e.members.includes(slug)), `${slug} is in no run`)
    for (const k of ['undecided', 'held']) assert.ok(!p[k].some((x) => x.slug === slug), `${slug} is listed once, not in ${k}`)
  }
  assert.deepEqual(entryOf(p, 'Lab/serial/-').members, ['lab-04', 'lab-05', 'lab-10'], 'a picked or non-deferring answer is decided')
  assert.deepEqual(p.held.find((x) => x.slug === 'act-dep')?.blockedBy, [{ slug: 'act-call', why: 'One call' }])
  // Control: the same --decided over the unanswered vault reads no answer, so nothing waits.
  assert.deepEqual(ok(plan(decided)).waits, [])
})

// ---- D30. a hands-on step holds its task out of the Pre-flight, with its dependants (p67-2, ADR 0034) ---------------
// Its own vault VH, scanned and ranked for real: h1 Ready; h2 carried (open, linked to a live rollout, so the rank skips
// it as in flight and nobody else is building it); h4 Ready, depending on h2. schedule § 1.5 names h2's step.
test('D30. preflight --hands-on: a held task leaves as hands-on, never asked or counted ungraded, and its dependants leave with it', () => {
  const VH = path.join(S, 'vh')
  const HT = path.join(VH, 'Work', 'Tasks')
  write(path.join(VH, 'Work', 'Projects', 'Ph.md'), fm('tags:\n  - project\nstatus: active'))
  write(path.join(HT, 'ro-live.md'), fm('tags:\n  - rollout\nstatus: open\nprotocol_version: 5\nprojects:\n  - "[[Ph]]"'))
  const task = (slug, rest = '') => write(path.join(HT, `${slug}.md`),
    fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Ph]]"${rest}`, `\n# Task ${slug}\n`))
  task('h1')
  task('h2', '\nrollout: "[[ro-live]]"')
  task('h4', links('depends-on', ['h2']))
  const scanRun = spawnSync('python3', [SCAN, '--vault', VH, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(scanRun.status, 0, scanRun.stderr)
  const scanFile = keep('vh-scan.json', scanRun.stdout)
  const grades = keep('vh-grades.json', JSON.stringify({ project: 'Ph', tasks: [R('h1'), R('h4')] }))
  const rankRun = spawnSync('python3', [RANK, 'rank', '--scan', scanFile, '--today', TODAY, '--grades', grades], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(rankRun.status, 0, rankRun.stderr)
  const rankFile = keep('vh-rank.json', rankRun.stdout)
  const pf = (tasks, more = []) => preflight(['--tasks', tasks, ...more], rankFile, scanFile)
  const STEP = 'h2=create the crowd-service account and add your card'
  const j = ok(pf('h1,h2,h4', ['--hands-on', STEP, '--hands-on', 'h2=plug in the headset']))
  assert.deepEqual(j.queue, ['h1'])
  assert.deepEqual(j.out, [
    { slug: 'h2', grade: null, why: 'hands-on', reason: 'create the crowd-service account and add your card | plug in the headset',
      note: 'Work/Tasks/h2.md' },
    { slug: 'h4', grade: 'Ready', why: 'dependency', via: 'h2', note: 'Work/Tasks/h4.md' }])
  assert.deepEqual([j.asks, j.index], [[], []], 'a held task is never asked')
  assert.deepEqual([j.counts.ungraded, j.counts.out, j.counts.in], [0, 2, 1], 'it counts in out, never in ungraded')
  // Without the flag, h2 is today's ungraded row, asked; its dependant leaves through it as before.
  const bare = ok(pf('h1,h2,h4'))
  assert.deepEqual(bare.out.map((o) => [o.slug, o.why]), [['h2', 'ungraded'], ['h4', 'dependency']])
  assert.deepEqual([bare.counts.ungraded, bare.index.map((x) => x.kind)], [1, ['ungraded']])
  assert.ok(!JSON.stringify(bare).includes('hands-on'))
  // Control: h2 dropped from the candidates holds h4 nothing (h2 is in flight), so --hands-on must keep h2 a candidate.
  assert.deepEqual(ok(pf('h1,h4')).queue, ['h1', 'h4'])
  // Refusals, nothing printed.
  for (const [v, re] of [['h2', /give it as <slug>=<the step>/], ['h2=', /give it as/], ['h2=a | b', /no `\|` and no `;`/],
    ['h2=a; b', /no `\|` and no `;`/], ['zz=a', /zz is not one of --tasks/]]) refusal(pf('h1,h2,h4', ['--hands-on', v]), re)
  refusal(pf('h1,h2,h4', ['--kept', 'h2', '--hands-on', STEP]), /a carried task that has started is never held/)
})

// ---- D31. A fork that rests on a probe is asked once the probe has run (p68-1, ADR 0047's 2026-12-16 amendment) -------
// Its own vault VQ, scanned, graded and ranked for real. Pq (small) holds c133 (One call, marked probeFirst: its note in
// chorus-p133-5's words) with c133-dep (Ready) depending on it, and c133o (Orient, marked); probe (Ready) and build, cut
// from it by orient's `probe first:` line (One call, graded irreversible, its grade marking probeFirst again), with bdep
// (Ready) and bcall (One call) depending on build, and bnoedge (Ready) whose line alone names the probe. Pbig (`orient:
// own`) holds bigprobe (Ready), bigbuild cut from it and bigcall depending on bigbuild. Two copies, rescanned and ranked
// again: the probe in progress, and the probe landed in Archive/ with its result line.
test('D31. probe first: the Pre-flight asks nothing of a fork whose probe has not run and leaves it out with its line; the probe schedules alone; once it lands, its fork is asked with the result', () => {
  const VQ = path.join(S, 'vq')
  write(path.join(VQ, 'Work', 'Projects', 'Pq.md'), fm('tags:\n  - project\nstatus: active'))
  write(path.join(VQ, 'Work', 'Projects', 'Pbig.md'), fm('tags:\n  - project\nstatus: active\norient: own'))
  const task = (dir, slug, project, rest = '', body = '', status = 'open') => write(path.join(dir, 'Work', 'Tasks', `${slug}.md`),
    fm(`tags:\n  - task\nstatus: ${status}\nprojects:\n  - "[[${project}]]"${rest}`, `\n# Task ${slug}\n${body}`))
  const marker = (probe) => `\n## Notes\n\n- 2026-10-18T08:00:00Z probe first: [[${probe}]]; its fork, after it lands: mark only ` +
    'the relays at rest, or every relay\n'
  task(VQ, 'c133', 'Pq', '', '\nMeasure the file-checkpoint cost first; it can change what marking at-rest relays means.\n')
  task(VQ, 'c133-dep', 'Pq', links('depends-on', ['c133']))
  for (const s of ['c133o', 'probe']) task(VQ, s, 'Pq')
  task(VQ, 'build', 'Pq', links('depends-on', ['probe']), marker('probe'))
  for (const s of ['bdep', 'bcall']) task(VQ, s, 'Pq', links('depends-on', ['build']))
  task(VQ, 'bnoedge', 'Pq', '', marker('probe'))
  task(VQ, 'bigprobe', 'Pbig')
  task(VQ, 'bigbuild', 'Pbig', links('depends-on', ['bigprobe']), marker('bigprobe'))
  task(VQ, 'bigcall', 'Pbig', links('depends-on', ['bigbuild']))
  const Q = 'Mark only the relays at rest?'
  const GOAL = 'Keeps the Stage honest about what it marks.'
  const his = (q) => [D(q, 'Mark only at rest', ['Mark only at rest', 'Mark every relay'],
    { owner: 'yours', goal: GOAL, stakes: ['gains a; costs b', 'gains c; costs d'] })]
  const PROBE = 'measure the file-checkpoint cost'
  const grades = keep('vq-grades.json', JSON.stringify([
    { project: 'Pq', tasks: [G('c133', 'One call', 'serial', { decisions: his(Q), probeFirst: PROBE }), R('c133-dep', 'serial'),
      G('c133o', 'Orient', 'serial', { probeFirst: PROBE }), R('probe', 'serial'),
      G('build', 'One call', 'serial', { decisions: his(Q), gates: ['irreversible'], probeFirst: PROBE }), R('bdep', 'serial'),
      G('bcall', 'One call', 'serial', { decisions: one('Which side?') }), R('bnoedge', 'serial')] },
    { project: 'Pbig', tasks: [R('bigprobe', 'serial'), G('bigbuild', 'One call', 'serial', { decisions: his('Big relays?') }),
      G('bigcall', 'One call', 'serial', { decisions: one('Big side?') })] }]))
  const ranks = (dir, name) => {
    const sc = spawnSync('python3', [SCAN, '--vault', dir, '--today', TODAY, '--deadline', '0'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
    assert.equal(sc.status, 0, sc.stderr)
    const scanFile = keep(`${name}-scan.json`, sc.stdout)
    const rk = spawnSync('python3', [RANK, 'rank', '--scan', scanFile, '--today', TODAY, '--grades', grades], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
    assert.equal(rk.status, 0, rk.stderr)
    return { scanFile, rankFile: keep(`${name}-rank.json`, rk.stdout), rank: JSON.parse(rk.stdout) }
  }
  const pf = (r, tasks, more = []) => preflight(['--tasks', tasks, ...more], r.rankFile, r.scanFile)
  const note = (slug) => `Work/Tasks/${slug}.md`
  const FIRST = 'probe first: its fork is asked after the probe'
  const WAIT = 'probe first: its fork is asked after [[probe]] lands'
  const base = ranks(VQ, 'vq')

  // Uncut: Orient with its line, unasked, its dependant out with it; graded Orient by the grader, the same line.
  const u = ok(pf(base, 'c133,c133-dep'))
  assert.deepEqual([u.queue, u.asks, u.index], [[], [], []])
  assert.deepEqual(u.out, [{ slug: 'c133', grade: 'Orient', why: 'orient', reason: FIRST, home: 'Pq', note: note('c133') },
    { slug: 'c133-dep', grade: 'Ready', why: 'dependency', via: 'c133', note: note('c133-dep') }])
  assert.deepEqual(ok(pf(base, 'c133o')).out, [{ slug: 'c133o', grade: 'Orient', why: 'orient', reason: FIRST, home: 'Pq', note: note('c133o') }])

  // Cut, the probe a candidate: it schedules alone; the build leaves as `probe` with its dependants, its gate unasked.
  for (const more of [[], ['--decided', 'build']]) {
    const c = ok(pf(base, 'probe,build,bdep,bcall', ['--ask-gates', ...more]))
    assert.deepEqual([c.queue, c.asks, c.index], [['probe'], [], []], more.join(' '))
    assert.deepEqual(c.out, [{ slug: 'build', grade: 'One call', why: 'probe', via: 'probe', reason: WAIT, note: note('build') },
      { slug: 'bdep', grade: 'Ready', why: 'dependency', via: 'build', note: note('bdep') },
      { slug: 'bcall', grade: 'One call', why: 'dependency', via: 'build', note: note('bcall') }], more.join(' '))
  }
  // The probe outside the candidates on no rollout: `waits`, through `depends-on:` or the line alone.
  const WAITS = (slug) => ({ slug, grade: slug === 'build' ? 'One call' : 'Ready', why: 'waits', via: 'probe',
    reason: 'open, on no live rollout', project: 'Pq', note: note(slug) })
  const w = ok(pf(base, 'build,bnoedge'))
  assert.deepEqual([w.out, w.asks], [[WAITS('build'), WAITS('bnoedge')], []])
  // The probe in flight: `probe`, no Waits-on line.
  const VQF = path.join(S, 'vq-flight')
  fs.cpSync(VQ, VQF, { recursive: true })
  task(VQF, 'probe', 'Pq', '', '', 'in-progress')
  const fl = ranks(VQF, 'vq-flight')
  assert.deepEqual(ok(pf(fl, 'build,bnoedge')).out, ['build', 'bnoedge'].map((slug) =>
    ({ slug, grade: slug === 'build' ? 'One call' : 'Ready', why: 'probe', via: 'probe', reason: WAIT, note: note(slug) })))

  // rounds asks none of it, naming the probe on a skipped dependant; a big project's own session counts no probe-bound
  // decision.
  const r = ok(py(['rounds', '--rank', base.rankFile, '--scan', base.scanFile, '--budget', '30']))
  assert.deepEqual([r.index, r.oneCalls, r.grill], [[], [], []])
  assert.deepEqual(r.skipped, [{ kind: 'one-call', slug: 'bcall', blockedBy: [{ slug: 'build', why: 'held' }], probe: 'probe' }])
  assert.deepEqual(r.ownSession, [{ project: 'Pbig', note: 'Work/Projects/Pbig.md', by: 'key', repo: null, ready: 1, oneCalls: 0,
    grills: 0, decisions: 0, orient: 0, signOffs: 0, unpark: false }])
  // plan holds a probe-bound task, decided or not, naming its probe; it is never undecided. An Orient hold names none.
  const plan = (more = []) => ok(py(['plan', '--rank', base.rankFile, '--scan', base.scanFile, ...more]))
  const heldOf = (p, slug) => p.held.find((x) => x.slug === slug) ?? {}
  const pl = plan()
  assert.deepEqual([heldOf(pl, 'build').blockedBy, heldOf(pl, 'build').probe], [[{ slug: 'probe', why: 'probe' }], 'probe'])
  assert.deepEqual([heldOf(pl, 'bcall').blockedBy, heldOf(pl, 'bcall').probe], [[{ slug: 'build', why: 'held' }], 'probe'])
  // A Ready task held behind the build has no question, so it names no probe.
  assert.deepEqual([heldOf(pl, 'bdep').blockedBy, 'probe' in heldOf(pl, 'bdep')], [[{ slug: 'build', why: 'held' }], false])
  assert.ok(!pl.undecided.some((x) => ['build', 'bcall'].includes(x.slug)), JSON.stringify(pl.undecided))
  assert.deepEqual([heldOf(pl, 'c133-dep').blockedBy, 'probe' in heldOf(pl, 'c133-dep')], [[{ slug: 'c133', why: 'Orient' }], false])
  assert.deepEqual(heldOf(plan(['--decided', 'bcall']), 'bcall').blockedBy, [{ slug: 'build', why: 'held' }])
  // log keeps the raise.
  const lg = py(['log', '--rank', base.rankFile, '--scan', base.scanFile, '--dry-run'], { THREAD_EVENTS_DIR: path.join(S, 'vq-events') })
  assert.equal(lg.status, 0, lg.stderr)
  const line = JSON.parse(lg.stdout.split('\n').find((l) => l.startsWith('would log grade c133: ')).replace(/^[^{]*/, ''))
  assert.deepEqual([line.grade, line.raised], ['Orient', ['probe first']])

  // Landed: the fork is put with the probe's result, its sign-off in ADR 0008's shape; recorded, the build queues.
  const VQL = path.join(S, 'vq-landed')
  fs.cpSync(VQ, VQL, { recursive: true })
  fs.rmSync(path.join(VQL, 'Work', 'Tasks', 'probe.md'))
  write(path.join(VQL, 'Work', 'Tasks', 'Archive', 'probe.md'), fm('tags:\n  - task\nstatus: done\nprojects:\n  - "[[Pq]]"',
    '\n# Task probe\n\n## Notes\n\n- 2026-10-19T09:00:00Z probe result: a checkpoint costs 40 ms a turn.\n'))
  const ld = ranks(VQL, 'vq-landed')
  const TEXT = `[[build]] ${Q} The probe ([[probe]]) found: a checkpoint costs 40 ms a turn. ${GOAL}`
  const lp = ok(pf(ld, 'build,bdep', ['--ask-gates']))
  assert.deepEqual([lp.index.map((x) => x.kind), lp.index[0].question], [['one-call', 'gate'], TEXT])
  assert.equal(ok(py(['rounds', '--rank', ld.rankFile, '--scan', ld.scanFile, '--budget', '30'])).index
    .find((x) => x.slug === 'build')?.question, TEXT)
  const rec = recordedIn('d31', VQL, ld.scanFile, [['build', Q, 'Mark only at rest']])
  assert.deepEqual(ok(pf({ ...ld, scanFile: rec }, 'build,bdep', ['--decided', 'build'])).queue, ['build', 'bdep'])
})

// ---- D32. a credential the note declares is asked before the run (p79-1, ADR 0034's 2026-12-27 amendment) ------------
// Only what the CLI shows: what signs a gate and what a class records are open_credentials' tables in
// tests/gated-inputs.test.mjs. Its own vault VC, scanned and ranked for real, and a HOME of its own for each settings
// file. live holds the 16 Dec Animately live check's `### Gated inputs` lines verbatim, live-dep depends on it, and
// answered is live with his bullet; two's second gate is pending. nogate's grade names no gate and noted has no grade;
// every other row that declares one is graded `gates: [credential]`.
test('D32. preflight: a credential its note declares is asked, one question a gate, and holds its task until it is signed or its class records it, with or without --ask-gates', () => {
  const VC = path.join(S, 'vc')
  const CT = path.join(VC, 'Work', 'Tasks')
  write(path.join(VC, 'Work', 'Projects', 'Pc.md'), fm('tags:\n  - project\nstatus: active'))
  const act = 'credential: a production test account for the live check (an email and password, or a stored session), created for ' +
    "this purpose and holding no payment method. Where the command reads it from (the caller's environment, never the repo) is part of the plan."
  const INCIDENT = `### Gated inputs\n\n- ${act}\n- irreversible: a Money path change goes live unasked (ADR-0021) only if the leg ` +
    'needs a change under the listed paths; reading them does not.\n'
  const [CROWD, HOOK] = ["credential: the crowd-service account's API keys, in his name", 'credential: the deploy hook of the marketing site']
  const LOGIN = 'credential: the dummy Claude Login, for the probe'
  const METER = "credential: CARTESIA_API_KEY and ELEVENLABS_API_KEY, read from ~/.config/chorus/env into the probe's process only"
  const NOTES = {
    live: INCIDENT,
    'live-dep': '',
    answered: `${INCIDENT}\n## Approved gates\n\n- ${act} (approved ${TODAY}, asked ahead at schedule)\n`,
    two: `- ${CROWD}\n\n## Gated inputs (awaiting sign-off)\n\n- ${HOOK}\n`,
    nogate: `- ${CROWD}\n`,
    noted: `- ${CROWD}\n`,
    call: `- ${CROWD}\n`,
    'call-dep': '',
    login: `- ${LOGIN}\n`,
    meter: `- ${METER}\n`,
  }
  const DEPS = { 'live-dep': ['live'], 'call-dep': ['call'] }
  for (const [slug, body] of Object.entries(NOTES)) {
    write(path.join(CT, `${slug}.md`), fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Pc]]"${links('depends-on', DEPS[slug] ?? [])}`, `\n# Task ${slug}\n\n${body}`))
  }
  const run32 = (script, args) => {
    const r = spawnSync('python3', [script, ...args], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
    assert.equal(r.status, 0, r.stderr)
    return r.stdout
  }
  const scanFile = keep('vc-scan.json', run32(SCAN, ['--vault', VC, '--today', TODAY, '--deadline', '0']))
  const [cred, both] = [{ gates: ['credential'] }, { gates: ['credential', 'irreversible'] }]
  const GATES = { live: both, answered: both, 'live-dep': {}, 'call-dep': {}, nogate: {} }
  const gradeRows = Object.keys(NOTES).filter((s) => s !== 'noted').map((s) => (s === 'call'
    ? G(s, 'One call', 'serial', { decisions: one(), ...cred }) : R(s, 'serial', GATES[s] ?? cred)))
  const rankFile = keep('vc-rank.json', run32(RANK, ['rank', '--scan', scanFile, '--today', TODAY, '--grades',
    keep('vc-grades.json', JSON.stringify({ project: 'Pc', tasks: gradeRows }))]))
  const BEFORE32 = snap(VC)
  const homes = Object.fromEntries(Object.entries({ none: null,
    declared: 'schema = 9\n\n[defaults]\ntest_logins = ["dummy"]\n\n[repo."acme/widget"]\nmetered_keys = { file = "~/.config/chorus/env", ' +
      'keys = [{ name = "CARTESIA_API_KEY", service = "Cartesia" }, { name = "ELEVENLABS_API_KEY", service = "ElevenLabs" }] }\n',
    refused: 'schema = 4\n\n[defaults]\ntest_logins = ["dummy"]\n' }).map(([name, toml]) => {
    const h = path.join(S, `home32-${name}`)
    if (toml) write(path.join(h, '.config', 'thread', 'rollouts.toml'), toml)
    return [name, h]
  }))
  const repo = path.join(S, 'widget')
  for (const args of [['init', '-q', repo], ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/acme/widget.git']]) {
    assert.equal(spawnSync('git', args, { encoding: 'utf8', env }).status, 0, args.join(' '))
  }
  const pf = (slugs, { more = [], home = 'none', scan = scanFile } = {}) =>
    ok(py(['preflight', '--rank', rankFile, '--scan', scan, '--tasks', slugs, ...more], { HOME: homes[home] }))
  const gateAsks = (j) => j.index.filter((x) => x.kind === 'gate').map((x) => [x.slug, x.gate, x.act, x.pending])
  const REASON = (...gates) => `its note declares a credential sign-off nothing gives: ${gates.join(' | ')}`

  // The incident, with the flag and without it (the chain, orient-all and the Stops pass): the same row, its dependant
  // out with it, one question that quotes the act, and the line needs-you reads back. Its answered twin queues.
  const FRAME = '; /thread:schedule --tasks live asks you to approve it, and chains it once approved'
  const line = `live: unsigned gate: ${act}${FRAME}`
  for (const more of [['--ask-gates'], []]) {
    const j = pf('live,live-dep,answered', { more })
    assert.deepEqual([j.queue, j.out], [['answered'], [
      { slug: 'live', grade: 'Ready', why: 'unsigned', reason: REASON(act), gates: ['credential'], declared: [act],
        line, note: 'Work/Tasks/live.md' },
      { slug: 'live-dep', grade: 'Ready', why: 'dependency', via: 'live', note: 'Work/Tasks/live-dep.md' }]], more.join(' '))
    assert.deepEqual(j.tasks[0].swept, more.length ? ['irreversible'] : undefined, 'the credential is open, never swept')
    assert.deepEqual(gateAsks(j), [['live', 'credential', act, false]])
    const [q] = j.asks[0]
    assert.equal(q.question, `[[live]] its note declares a credential sign-off nothing gives: "${act}". Sign it off now, or leave this ` +
      'task out of this rollout?')
    assert.deepEqual([q.header, q.options.map((o) => o.label), j.index[0].recommended, 'decision' in j.index[0]],
      ['Gate ahead', ['Sign it off now', 'Leave it out'], null, false])
  }
  const listed = recordedIn('d32-line', VC, scanFile, [], { live: `\n## Left out at schedule\n\n- ${TODAY} ${line}\n` })
  const items = JSON.parse(run32(path.join(root, 'skills', '_shared', 'scripts', 'unfinished-rollout.py'),
    ['needs-you', '--tasks-dir', path.join(JSON.parse(fs.readFileSync(listed, 'utf8')).vault, 'Work', 'Tasks')])).items
  assert.ok(items.some((x) => JSON.stringify(x).includes('/thread:schedule --tasks live asks it')), JSON.stringify(items))

  // Every other route in one run: two gates are two questions, one of them pending; a grade that names no gate, an
  // ungraded task and a One call are read all the same; a started task (live, kept) never is.
  const all = pf('two,nogate,noted,call,call-dep,live', { more: ['--kept', 'live'] })
  assert.deepEqual([all.queue, all.out.map((o) => [o.slug, o.why, o.declared])], [['live'], [['two', 'unsigned', [CROWD, HOOK]],
    ['nogate', 'unsigned', [CROWD]], ['noted', 'ungraded', [CROWD]], ['call', 'undecided', [CROWD]], ['call-dep', 'dependency', undefined]]])
  assert.equal(all.out[0].reason, REASON(CROWD, HOOK))
  assert.deepEqual(gateAsks(all).sort(), [['call', 'credential', CROWD, false], ['nogate', 'credential', CROWD, false],
    ['noted', 'credential', CROWD, false], ['two', 'credential', CROWD, false], ['two', 'credential', HOOK, true]])
  assert.deepEqual(all.index.filter((x) => x.slug === 'two').map((x) => x.question.match(/ \((\d) of (\d)\): "/).slice(1).join('/')), ['1/2', '2/2'])
  assert.deepEqual([all.index[0].kind, all.index.at(-1).kind], ['one-call', 'ungraded'], 'the gates stand between the two')
  const answered = recordedIn('d32-call', VC, scanFile, [['call', 'Which way?', 'left']])
  assert.deepEqual(pf('noted,call', { more: ['--decided', 'noted', '--decided', 'call'], scan: answered }).out.map((o) => [o.slug, o.why]),
    [['noted', 'unsigned'], ['call', 'unsigned']])

  // A class records a gate: one of [defaults] on any run, one of the repo's own with --repo. A settings file that is refused records none
  // and is named once.
  for (const [slug, gate, cls, more] of [['login', LOGIN, 'test-login', []], ['meter', METER, 'metered-key', ['--repo', repo]]]) {
    const j = pf(slug, { home: 'declared', more })
    assert.deepEqual([j.queue, j.index, j.warnings, j.tasks[0].recorded], [[slug], [], [], [{ gate, class: cls }]])
  }
  const refused = pf('login,meter', { home: 'refused' })
  assert.deepEqual([refused.queue, refused.warnings.length], [[], 1])
  assert.match(refused.warnings[0], /rollouts\.toml:\d+: .*test_logins is a schema-5 key/)
  refusal(py(['preflight', '--rank', rankFile, '--scan', scanFile, '--tasks', 'nogate', '--repo', path.join(S, 'no-such-repo')]), /--repo .*not a directory/)

  // Read-only.
  assert.deepEqual(snap(VC), BEFORE32)
  assert.deepEqual(pycache(), PYCACHE_BEFORE, 'no bytecode written beside the scripts')
})

// ---- D33. a pick the brief hands him leaves with its line (p79-2, ADR 0047's 2026-12-28 amendment) --------------------
// What hands him a pick and what answers it are the ranker's (tests/estate-rank.test.mjs R13 and R14); here, what the
// Pre-flight does with its row. Its own vault VK, scanned and ranked for real: open hands him two, open-dep depends on it;
// answered has his answer; asked and none are settled by their grade, one entry a form; doubt (a doubted Drop, low
// confidence) and sure (a confident one) each hand him one, sure-dup hands him none.
test('D33. preflight: a task whose brief hands him an open pick is out `orient` with its line, a Drop he keeps included, never asked, its dependant with it; each pick a grade settled is one warning', () => {
  const VK = path.join(S, 'vk')
  write(path.join(VK, 'Work', 'Projects', 'Pk.md'), fm('tags:\n  - project\nstatus: active'))
  const CARD = 'The wording comes to him on a card.'
  const said = 'The wording comes to him on a card'
  const recorded = (q) => `\n\n## Decisions (asked ahead 2026-10-18)\n\n- ${q} → Made smaller`
  const NOTES = { open: `${CARD}\n\nBring him the options in the widget.`, 'open-dep': '', answered: CARD + recorded('Which wording ships?'),
    asked: CARD + recorded('What should the strip say?'), none: CARD, doubt: CARD, sure: CARD, 'sure-dup': '' }
  for (const [slug, body] of Object.entries(NOTES)) {
    write(path.join(VK, 'Work', 'Tasks', `${slug}.md`),
      fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Pk]]"${links('depends-on', slug === 'open-dep' ? ['open'] : [])}`, `\n# Task ${slug}\n\n${body}\n`))
  }
  const run33 = (script, args) => {
    const r = spawnSync('python3', [script, ...args], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
    assert.equal(r.status, 0, r.stderr)
    return r.stdout
  }
  const scanFile = keep('vk-scan.json', run33(SCAN, ['--vault', VK, '--today', TODAY, '--deadline', '0']))
  const settled = (entry) => ({ picksSettled: [{ line: CARD, ...entry }] })
  const rankFile = keep('vk-rank.json', run33(RANK, ['rank', '--scan', scanFile, '--today', TODAY, '--grades',
    keep('vk-grades.json', JSON.stringify({ project: 'Pk', tasks: [R('open', 'serial'), R('open-dep', 'serial'), R('answered', 'serial'),
      R('asked', 'serial', settled({ answered: 'What should the strip say?' })), R('none', 'serial', settled({ notAPick: 'he saw it at p11-4' })),
      XD('doubt', { reason: 'stale', confidence: 'low' }), XD('sure', { reason: 'stale' }), XD('sure-dup', { reason: 'stale' })] }))]))
  const TASKS33 = ['--tasks', 'open,open-dep,answered,asked,none,doubt,sure,sure-dup']
  const FIRST = `its brief hands you a pick not yet made: ${said}`
  const LEFT = [['open', 'Orient', 'orient', undefined, `${FIRST} (and 1 more)`, 'Pk'], ['open-dep', 'Ready', 'dependency', 'open', undefined, undefined]]
  const outs = (j) => j.out.map((o) => [o.slug, o.grade, o.why, o.via, o.reason, o.home])
  const before = ok(preflight(TASKS33, rankFile, scanFile))
  assert.deepEqual([before.queue, outs(before).slice(0, 2)], [['answered', 'asked', 'none'], LEFT])
  assert.deepEqual(before.index.map((x) => [x.slug, x.drop]), [['doubt', true], ['sure', true], ['sure-dup', true]], 'only the Drops are asked')
  assert.deepEqual(before.warnings, [`[[asked]]: the grade settled a pick its brief hands you: "${said}" (answered: What should the strip say?)`,
    `[[none]]: the grade settled a pick its brief hands you: "${said}" (not a pick: he saw it at p11-4)`])
  // He keeps all three Drops: the two that hand him a pick go to orient, the third queues.
  const kept = recordedIn('d33', VK, scanFile, before.index.map((x) => [x.slug, x.decision.question, 'Keep it']))
  const after33 = ok(preflight([...TASKS33, '--decided', 'doubt,sure,sure-dup'], rankFile, kept))
  assert.deepEqual([after33.queue, after33.index, outs(after33)], [['answered', 'asked', 'none', 'sure-dup'], [],
    [...LEFT, ['doubt', 'One call', 'orient', undefined, FIRST, 'Pk'], ['sure', 'Drop', 'orient', undefined, FIRST, 'Pk']]])
  const lg = py(['log', '--rank', rankFile, '--scan', scanFile, '--dry-run'], { THREAD_EVENTS_DIR: path.join(S, 'vk-events') })
  assert.equal(lg.status, 0, lg.stderr)
  assert.match(lg.stdout, /would log grade open: .*"raised": ?\["pick"\]/)
})

// ---- D34. the shapes estate-rank.py copies to read his answers (p79-2) -------------------------------------------------
test("D34. estate-rank.py's copies equal their sources: his Decisions headings and what they leave out (reconcile-rollout.py), and what defers (estate-dispatch.py)", () => {
  const r = spawnSync('python3', ['-B', '-c', `
import importlib.util, json, sys
def load(name, path):
    s = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
    return m
er, rr, ed = (load(n, p) for n, p in zip(("er", "rr", "ed"), sys.argv[1:]))
rx = lambda p: [p.pattern, p.flags]
print(json.dumps([[rx(er.HIS_HEADING), rx(er.HIS_LEFT_OUT_RE), er.HIS_LEFT_OUT_OPEN, rx(er.DEFER_RE)],
                  [rx(rr.PUBLISH_HEADING_RE), rx(rr.PUBLISH_LEFT_OUT_RE), rr.PUBLISH_LEFT_OUT_OPEN, rx(ed.DEFER_RE)]]))
`, RANK, RR, DISPATCH], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
  assert.equal(r.status, 0, r.stderr)
  const [copies, sources] = JSON.parse(r.stdout)
  assert.deepEqual(copies, sources)
  assert.deepEqual(pycache(), PYCACHE_BEFORE, 'no bytecode written beside the scripts')
})

// ---- D35, D36. a task he filed waits until he agrees to its place (p83-1, Chorus ADR 0129 rulings 27 to 30) -----------
// How each is graded is the ranker's (tests/estate-rank.test.mjs R15). VY: f-ready, f-undated (no captured date), f-grill
// and f-gone (a confident Drop) are his; f-probed is his too, its fork landed with its probe's result; plain is not, and
// f-dep needs f-ready, f-needs a task of his outside the candidates.
const VY = path.join(S, 'vy')
const TY = (slug, rest = '', body = '', dir = VY) => write(path.join(dir, 'Work', 'Tasks', `${slug}.md`),
  fm(`tags:\n  - task\nstatus: open\nprojects:\n  - "[[Py]]"${rest}`, `\n# Task ${slug}\n${body}`))
const HIS = '\nfiled_by: lachy\ncaptured: 2026-10-15'
const vyRanks = (dir, name) => {
  const run = (script, args) => {
    const r = spawnSync('python3', [script, ...args], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
    assert.equal(r.status, 0, r.stderr)
    return r.stdout
  }
  const scanFile = keep(`${name}-scan.json`, run(SCAN, ['--vault', dir, '--today', TODAY, '--deadline', '0']))
  const grades = keep('vy-grades.json', JSON.stringify({ project: 'Py', tasks: [...['f-ready', 'f-undated', 'plain', 'f-dep', 'f-needs', 'f-other', 'f-audit']
    .map((s) => R(s, 'serial')), G('f-grill', 'Grill', 'serial', { decisions: [...one('Schema?'), ...one('Cache?')] }),
  G('f-probed', 'One call', 'serial', { decisions: one('Which relays?') }), XD('f-gone', { reason: 'stale' })] }))
  const rankFile = keep(`${name}-rank.json`, run(RANK, ['rank', '--scan', scanFile, '--today', TODAY, '--grades', grades]))
  return { scanFile, rankFile, rank: JSON.parse(fs.readFileSync(rankFile, 'utf8')) }
}
const vyBase = once(() => {
  write(path.join(VY, 'Work', 'Projects', 'Py.md'), fm('tags:\n  - project\nstatus: active'))
  for (const s of ['f-ready', 'f-grill', 'f-gone', 'f-other']) TY(s, HIS)
  TY('f-undated', '\nfiled_by: "Lachy"')
  TY('f-audit', '\nfiled_by: seat-audit')
  TY('plain')
  TY('f-dep', links('depends-on', ['f-ready']))
  TY('f-needs', links('depends-on', ['f-other']))
  TY('f-probed', HIS, '\n## Notes\n\n- 2026-10-18T08:00:00Z probe first: [[relay-probe]]; its fork, after it lands: which relays\n')
  write(path.join(VY, 'Work', 'Tasks', 'Archive', 'relay-probe.md'), fm('tags:\n  - task\nstatus: done\nprojects:\n  - "[[Py]]"',
    '\n# Task relay-probe\n\n## Notes\n\n- 2026-10-19T09:00:00Z probe result: 40 ms a turn.\n'))
  return vyRanks(VY, 'vy')
})
const TAKE = 'Take this task up now?'
const NOT_NOW = "Not now: it stays in its project's list"

test('D35. a task he filed: preflight, rounds and plan never start it unasked, each question says he filed it, and his Not now holds it', () => {
  const base = vyBase()
  const pf = (tasks, more = [], scanFile = base.scanFile) => ok(preflight(['--tasks', tasks, ...more], base.rankFile, scanFile))
  const goal = base.rank.tasks.find((t) => t.slug === 'f-ready').decisions[0].goal
  const j = pf('f-ready,f-undated,plain,f-dep,f-needs,f-grill,f-probed')
  assert.deepEqual([j.queue, outOf(j)], [['plain'], [['f-ready', 'undecided', null], ['f-undated', 'undecided', null],
    ['f-dep', 'dependency', 'f-ready'], ['f-needs', 'waits', 'f-other'], ['f-grill', 'undecided', null], ['f-probed', 'undecided', null]]])
  assert.equal(j.out.find((o) => o.slug === 'f-needs').reason, 'open, on no live rollout, and you filed it: it waits for you')
  const SAID = { 'f-ready': `[[f-ready]] ${TAKE} You filed this task yourself on 2026-10-15. ${goal}`,
    'f-undated': `[[f-undated]] ${TAKE} You filed this task yourself. ${goal}`,
    'f-probed': '[[f-probed]] Which relays? You filed this task yourself on 2026-10-15. The probe ([[relay-probe]]) found: 40 ms a turn.' }
  const asked = (x) => Object.fromEntries(x.index.filter((q) => q.slug in SAID).map((q) => [q.slug, q.question]))
  assert.deepEqual(asked(j), SAID)
  assert.equal(j.index.find((x) => x.slug === 'f-grill').question, '[[f-grill]] (1/2) Schema? You filed this task yourself on 2026-10-15.')
  const r = ok(py(['rounds', '--rank', base.rankFile, '--scan', base.scanFile, '--budget', '30']))
  assert.deepEqual(asked(r), SAID)
  assert.deepEqual(r.grill.map((g) => [g.slug, g.decisions.map((d) => d.filed)]), [['f-grill', ['2026-10-15', '2026-10-15']]],
    'a Grill reaches orient-all § 5 with its raw decisions, which write the sentence there')

  // His two answers: Not now holds it in waits[] whatever --decided says; Take it up now queues it with its dependant.
  const plan35 = (scanFile, more = []) => ok(py(['plan', '--rank', base.rankFile, '--scan', scanFile, ...more]))
  assert.ok(plan35(base.scanFile).undecided.some((x) => x.slug === 'f-ready'))
  const no = plan35(recordedIn('d35-no', VY, base.scanFile, [['f-ready', TAKE, NOT_NOW]]), ['--decided', 'f-ready'])
  assert.deepEqual(no.waits.map((x) => [x.slug, x.why]), [['f-ready', `your answer defers it: ${TAKE} → ${NOT_NOW}`]])
  const yes = recordedIn('d35-yes', VY, base.scanFile, [['f-ready', TAKE, 'Take it up now']])
  assert.deepEqual(pf('f-ready,f-dep', ['--decided', 'f-ready'], yes).queue, ['f-ready', 'f-dep'])
})

test('D36. place takes the marker off once he agrees, with one Notes line, and nothing else does; an unseen drop of his task is refused, his recorded Drop it lands', () => {
  vyBase()
  const dir = path.join(S, 'vy-place')
  fs.cpSync(VY, dir, { recursive: true })
  const file = (slug) => path.join(dir, 'Work', 'Tasks', `${slug}.md`)
  const text = (slug) => fs.readFileSync(file(slug), 'utf8')
  const place = (task, by = 'orient', more = []) => py(['place', '--task', task, '--by', by, '--vault', dir, ...more])
  const LINE = /^- \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ placed by (orient|orient-all|schedule): he agreed to its place; filed_by removed$/
  // Each caller, on a note with no `## Notes` section and one that holds a line already: only the marker's line goes.
  for (const [slug, by] of [['f-ready', 'orient'], ['f-undated', 'schedule'], ['f-probed', 'orient-all']]) {
    const before = text(slug)
    const w = place(slug, by)
    assert.deepEqual([w.status, w.stdout], [0, `placed Work/Tasks/${slug}.md\n`], w.stderr)
    const kept = before.split('\n').filter((l) => !l.startsWith('filed_by:'))
    const added = text(slug).split('\n').filter((l) => !kept.includes(l))
    assert.deepEqual([added.filter((l) => LINE.test(l)).length, added.filter((l) => l && l !== '## Notes' && !LINE.test(l))], [1, []], slug)
    assert.ok(added.some((l) => l.includes(`placed by ${by}:`)) && text(slug).startsWith(kept.slice(0, kept.indexOf(`# Task ${slug}`) + 1).join('\n')), slug)
    const once36 = text(slug)
    const again = place(slug, by)
    assert.deepEqual([again.status, again.stdout, text(slug)], [0, `Work/Tasks/${slug}.md: no filed_by: lachy to remove [no-change]\n`, once36], again.stderr)
  }
  const audit = text('f-audit')
  assert.match(place('f-audit').stdout, /\[no-change\]/)
  assert.equal(text('f-audit'), audit, 'another filed_by value is never touched')
  // Placed, it grades like any other task.
  const after36 = vyRanks(dir, 'vy-placed').rank
  assert.deepEqual(['f-ready', 'f-other'].map((s) => after36.tasks.find((t) => t.slug === s)?.grade ?? 'ungraded'), ['Ready', 'One call'])

  TY('f-done', HIS, '', dir)
  fs.writeFileSync(file('f-done'), text('f-done').replace('status: open', 'status: done'))
  TY('f-broken', `${HIS}\nsummary: fix: the thing`, '', dir)
  write(file('f-note'), fm(`tags:\n  - ai\nstatus: open${HIS}`))
  // drop, over a rank older than the marker: refused unseen, one line, and taken at his answer.
  const old = keep('vy-old-rank.json', JSON.stringify({ ...vyBase().rank, drop: [{ slug: 'f-gone', note: 'Work/Tasks/f-gone.md', home: 'Py',
    reason: 'stale', of: null, why: 'old' }] }))
  const before = snap(dir)
  for (const [task, re] of [['f-done', /is done/], ['f-broken', /does not parse/], ['f-note', /is not a task note/], ['nope', /no task note/]]) refusal(place(task), re)
  refusal(place('f-gone', 'close'), /--by/)
  const unseen = py(['drop', '--rank', old, '--today', TODAY, '--vault', dir])
  assert.deepEqual([unseen.status, unseen.stdout], [1, ''])
  assert.match(unseen.stderr, /^estate-dispatch: drop refused f-gone: .*you filed it yourself.*\n$/)
  assert.deepEqual(snap(dir), before)
  const said = py(['drop', '--task', 'f-gone', '--why', 'old', '--today', TODAY, '--vault', dir])
  assert.deepEqual([said.status, said.stdout], [0, 'dropped Work/Tasks/f-gone.md (at your answer)\n'], said.stderr)
})
