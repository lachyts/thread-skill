// The Run record stays out of the real ~/.local/state under test (ADR 0032, p15-1; PR #87 review finding 9).
//
// Once p15-2 wires run_record.py into the engine scripts, every suite that drives them would append to the
// default events directory unless it points THREAD_EVENTS_DIR at temp. So the exports land now, ahead of the
// emitters, and this guard keeps them:
// - a shell suite (or tests/lib helper, or tests/run.sh) that invokes reconcile-rollout.py, merge-task.sh or
//   lead-integrate.py, by a variable holding its path or by `python3`/`bash` on it, exports THREAD_EVENTS_DIR
//   itself or sources tests/lib/merge-task-env.sh, which exports it;
// - a node test or tests/lib/*.mjs helper that binds one of those scripts' paths with path.join and spawns or execFiles
//   python3 passes THREAD_EVENTS_DIR as an env key. A suite split into parts keeps its binds, the spawners that run
//   them and their env together in its tests/lib helper (p49-3), so the helper is read as one file.
// A heuristic (a prose mention never counts as an invocation); tests/run.sh's own export is the backstop for
// `make test`. p15-2 wired the emitters in (git-env-canary.py records its hold too, so it joins the names), and
// added one knob: each export may read `${THREAD_TEST_EVENTS_DIR:-<its temp>/events}` (node:
// `process.env.THREAD_TEST_EVENTS_DIR || <tmp>`), so `THREAD_TEST_EVENTS_DIR=<a file>/events make test` runs every
// such suite against an unwritable record. p15-5's tune.py writes the record too (tunings.jsonl), so it joins the
// names, and so does p21-6's close-score.py, which folds into the record and writes tunings.jsonl through tune.py, and
// p21-7's reflect.py, which writes reflections.jsonl (and folds through `span --fold`), and p25-4's estate-dispatch.py,
// whose `log` writes grades.jsonl. p29-10's ledger adds verify-slot.py (an agent suite's lines), step-boundary.py (a room
// stop's) and the Stop hook, hooks/rollout-stop-driver.py (a halt's). ADR 0067 d6 adds the PreToolUse hook,
// hooks/vault-note-overlap.py, which writes overlaps.jsonl's note-overlap lines. ADR 0080 adds merge-settings.py, whose
// setting-changed and setting-left lines land in the rollout's record.
//
// p64-1: a node test that builds a python's env from scratch keeps the warmed bytecode cache. tests/run.sh exports
// PYTHONPYCACHEPREFIX at a prefix it warms before the suites run, so each python start reads compiled bytecode instead
// of compiling the scripts and the stdlib again (about 0.8 s a start). An env built from scratch (it restates
// `PATH: process.env.PATH`, or sets PYTHONDONTWRITEBYTECODE without spreading a base first) drops that prefix unless it
// spreads ...PYC_ENV from tests/lib/pyc-env.mjs. So every such literal that sets PYTHONDONTWRITEBYTECODE spreads
// ...PYC_ENV, and every one that sets neither is declared in NO_CACHE, a count per file with why it starts no python
// (or leaves the cache out on purpose). A whole-line comment never counts.
// Pure matchers, so the real tree and the controls run through the same code. Reads files only, but for one python
// start (the helper's key is the one python reads).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { read, walk } from '../lib/contract-text.mjs'
import { pycEnv } from '../lib/pyc-env.mjs'

const SELF = `tests/contracts/${path.basename(fileURLToPath(import.meta.url))}`
// A contract test whose only path.join-and-spawn of an engine script is a control string (its own matcher's fixture),
// never a run: verify-slot-hermetic.test.mjs binds verify-slot.py and spawns python3 only inside quoted controls.
const CONTROL_ONLY = ['tests/contracts/verify-slot-hermetic.test.mjs']
const NAMES = '(?:reconcile-rollout\\.py|merge-task\\.sh|lead-integrate\\.py|git-env-canary\\.py|tune\\.py|close-score\\.py|reflect\\.py|estate-dispatch\\.py|verify-slot\\.py|step-boundary\\.py|rollout-stop-driver\\.py|vault-note-overlap\\.py|merge-settings\\.py)'
// p29-10: a script under skills/*/scripts, or a hook under hooks/ (the Stop hook records each halt, the PreToolUse hook
// each Note overlap).
const DIRS = '(?:scripts|hooks)'

// ---- shell ---------------------------------------------------------------------------------------------------

const SH_BINDS = new RegExp(`^\\s*(?:export\\s+)?[A-Za-z_][A-Za-z0-9_]*=["']?[^"'\\s]*${DIRS}/${NAMES}["']?\\s*(?:#.*)?$`, 'm')
const SH_RUNS = new RegExp(`(?:^|[\\s;&|(])(?:python3|bash|sh)\\s+(?:-\\S+\\s+)*["']?[^"'\\s]*${DIRS}/${NAMES}`, 'm')
const SH_EXPORTS = /^\s*export\s+(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)*THREAD_EVENTS_DIR=\S/m
const SH_SOURCES_ENV = /^\s*(?:\.|source)\s+["']?\S*tests\/lib\/merge-task-env\.sh/m

export const shellInvokes = (text) => SH_BINDS.test(text) || SH_RUNS.test(text)
export const shellHermetic = (text) => SH_EXPORTS.test(text) || SH_SOURCES_ENV.test(text)

// ---- node ----------------------------------------------------------------------------------------------------

const NODE_BINDS = new RegExp(`=\\s*path\\.join\\([^)]*['"\`][^'"\`]*${NAMES}['"\`]\\s*\\)`)
const NODE_SPAWNS = /\b(?:spawnSync|execFileSync|spawn|execFile)\(\s*['"]python3['"]/
const NODE_ENV = /\bTHREAD_EVENTS_DIR\s*:/

export const nodeSpawns = (text) => NODE_BINDS.test(text) && NODE_SPAWNS.test(text)
export const nodeHermetic = (text) => NODE_ENV.test(text)

// ---- the files -----------------------------------------------------------------------------------------------

const shellFiles = () => [
  ...walk('tests').filter((f) => /^tests\/[^/]+\.test\.sh$/.test(f) || /^tests\/lib\/[^/]+\.sh$/.test(f) || f === 'tests/run.sh'),
  ...walk('skills/execute/tests').filter((f) => f.endsWith('.test.sh')),
]
const nodeFiles = () => [
  ...walk('tests').filter((f) => /^tests\/(?:contracts\/)?[^/]+\.test\.mjs$/.test(f) || /^tests\/lib\/[^/]+\.mjs$/.test(f)),
  ...walk('skills/execute/tests').filter((f) => f.endsWith('.test.mjs')),
].filter((f) => f !== SELF && !CONTROL_ONLY.includes(f))

test('every shell suite that invokes an engine script points THREAD_EVENTS_DIR at temp', () => {
  const invoking = shellFiles().filter((f) => shellInvokes(read(f)))
  // Not vacuous: the known engine-driving suites are all seen as invoking.
  for (const f of ['tests/run.sh', 'tests/lib/merge-task-env.sh', 'tests/git-env-canary.test.sh', 'tests/lead-integrate.test.sh',
    'skills/execute/tests/reconcile-rollout.test.sh', 'skills/execute/tests/reconcile-rollout-runs.test.sh',
    'tests/verify-slot.test.sh', 'skills/execute/tests/rollout-stop-driver.test.sh', 'skills/execute/tests/reconcile-rollout-stops.test.sh',
    'tests/vault-note-overlap.test.sh']) {
    assert.ok(invoking.includes(f), `${f} is seen as invoking an engine script`)
  }
  const bad = invoking.filter((f) => !shellHermetic(read(f)))
  assert.deepEqual(bad, [], 'export THREAD_EVENTS_DIR="<suite temp>/events" (or source tests/lib/merge-task-env.sh)')
})

test('every node test that spawns an engine script passes THREAD_EVENTS_DIR in its env', () => {
  const spawning = nodeFiles().filter((f) => nodeSpawns(read(f)))
  for (const f of ['tests/integration-marker-roundtrip.test.mjs', 'tests/contracts/status-repair-queue.test.mjs', 'tests/ladder.test.mjs',
    'tests/reflect-tune.test.mjs', 'tests/reflect-close-score.test.mjs', 'tests/lib/reflect-weekly-fixtures.mjs',
    'tests/lib/reflect-attention-fixtures.mjs', 'tests/lib/reflect-ledger-fixtures.mjs', 'tests/estate-dispatch.test.mjs',
    'tests/contracts/note-overlap-opener.test.mjs']) {
    assert.ok(spawning.includes(f), `${f} is seen as spawning an engine script`)
  }
  const bad = spawning.filter((f) => !nodeHermetic(read(f)))
  assert.deepEqual(bad, [], 'pass THREAD_EVENTS_DIR: <an mkdtemp dir> in the spawn env')
})

// p57-4: record-entry reads the lead's transcript under ${CLAUDE_CONFIG_DIR:-$HOME/.claude} for a refused Login, and a
// lead's own session exports the variable, so run.sh unsets it: the backstop for every suite under make test.
const CONFIG_DIR_PIN = /^unset CLAUDE_CONFIG_DIR$/m
test('tests/run.sh unsets CLAUDE_CONFIG_DIR, one top-level line (p57-4)', () => {
  assert.match(read('tests/run.sh'), CONFIG_DIR_PIN)
  assert.equal(read('tests/run.sh').match(new RegExp(CONFIG_DIR_PIN.source, 'gm')).length, 1)
  // control: a run.sh text with the line gone, or only indented inside a block, fails the pin
  assert.doesNotMatch(read('tests/run.sh').replace(CONFIG_DIR_PIN, ''), CONFIG_DIR_PIN)
  assert.doesNotMatch('if x; then\n  unset CLAUDE_CONFIG_DIR\nfi\n', CONFIG_DIR_PIN)
})

// ---- the warmed bytecode cache (p64-1) ---------------------------------------------------------------------------

const SCRATCH_TRIGGER = /\bPATH:\s*process\.env\.PATH\b|\bPYTHONDONTWRITEBYTECODE\s*:/g
const VERBATIM_PATH = /\bPATH:\s*process\.env\.PATH\b/
const BYTECODE_FLAG = /\bPYTHONDONTWRITEBYTECODE\s*:/
const CACHE_SPREAD = /\.\.\.PYC_ENV\b/

// Each object literal in `text` built from scratch, once per literal: { line, flag, cached }. The literal is the
// innermost `{...}` around a trigger key (`PATH: process.env.PATH` or `PYTHONDONTWRITEBYTECODE:`), found by counting
// braces; it is built from scratch when it holds `PATH: process.env.PATH`, or holds the flag and its first element is
// not a spread. `line` is its opening brace's, `flag` that it sets PYTHONDONTWRITEBYTECODE, `cached` that it spreads
// ...PYC_ENV. Whole-line `//` comments are blanked first, keeping offsets.
export function scratchEnvs(text) {
  const code = text.replace(/^[ \t]*\/\/.*$/gm, (l) => ' '.repeat(l.length))
  const seen = new Set()
  const out = []
  for (const m of code.matchAll(SCRATCH_TRIGGER)) {
    let open = -1
    for (let i = m.index - 1, depth = 0; i >= 0; i--) {
      if (code[i] === '}') depth++
      else if (code[i] === '{') { if (depth === 0) { open = i; break } depth-- }
    }
    if (open < 0 || seen.has(open)) continue
    seen.add(open)
    let close = code.length
    for (let i = open + 1, depth = 0; i < code.length; i++) {
      if (code[i] === '{') depth++
      else if (code[i] === '}') { if (depth === 0) { close = i; break } depth-- }
    }
    const body = code.slice(open + 1, close)
    const flag = BYTECODE_FLAG.test(body)
    if (!(VERBATIM_PATH.test(body) || (flag && !body.trimStart().startsWith('...')))) continue
    out.push({ line: code.slice(0, open).split('\n').length, flag, cached: CACHE_SPREAD.test(body) })
  }
  return out
}

// The from-scratch envs that set neither the flag nor the cache, a count per file and why each starts no python or
// leaves the cache out on purpose. The count must be exact, so a stale entry fails too.
const NO_CACHE = {
  'tests/lib/reflect-attention-fixtures.mjs': [1, 'the git helper starts git, never python'],
  'tests/lib/reflect-ledger-fixtures.mjs': [1, 'the git helper starts git, never python'],
  'tests/lib/reflect-weekly-fixtures.mjs': [1, 'the git helper starts git, never python'],
  'tests/reflect-score.test.mjs': [1, 'gitOrigin starts git, never python'],
  'tests/reflect-tune.test.mjs': [1, 'genv is a git env, never a python one'],
  'tests/reflect-weekly.test.mjs': [1, 'the git clone starts git, never python'],
  'tests/rollout-settings-declare.test.mjs': [1, "pluginFixture's git env starts git, never python"],
  'tests/ci-workflows.test.mjs': [1, "the roll-up step's deployed script runs under bash, as CI runs it"],
  'tests/sibling-bytecode.test.mjs': [1, 'python on purpose with no bytecode variable and no prefix, per its header'],
}
const CACHED_SEEN = ['tests/reflect-grades.test.mjs', 'tests/reflect-score.test.mjs', 'tests/reflect-close-score.test.mjs',
  'tests/run-record.test.mjs', 'tests/inert-paths.test.mjs', 'tests/lib/reflect-weekly-fixtures.mjs',
  'tests/lib/reflect-attention-fixtures.mjs', 'tests/lib/reflect-ledger-fixtures.mjs']

test('every python env built from scratch carries the warmed bytecode cache (p64-1)', () => {
  const uncached = []
  const bare = {}
  const cachedIn = new Set()
  let cached = 0
  for (const f of nodeFiles()) {
    for (const e of scratchEnvs(read(f))) {
      if (e.cached) { cached++; cachedIn.add(f) } else if (e.flag) uncached.push(`${f}:${e.line}`)
      else bare[f] = (bare[f] ?? 0) + 1
    }
  }
  const hint = 'spread ...PYC_ENV (tests/lib/pyc-env.mjs) into the env, or declare it in NO_CACHE with why it starts no python'
  assert.deepEqual(uncached, [], hint)
  assert.deepEqual(bare, Object.fromEntries(Object.entries(NO_CACHE).map(([f, [n]]) => [f, n])), hint)
  // Not vacuous: the known builders are seen as cached, and the census is whole.
  for (const f of CACHED_SEEN) assert.ok(cachedIn.has(f), `${f} is seen with a cached env`)
  assert.ok(cached >= 22, `at least 22 cached envs are seen, got ${cached}`)
})

test('pycEnv carries the prefix only when it is set, and python reads it (p64-1)', (t) => {
  assert.deepEqual(pycEnv({ PYTHONPYCACHEPREFIX: '/x' }), { PYTHONPYCACHEPREFIX: '/x' })
  assert.deepEqual(pycEnv({}), {})
  assert.deepEqual(pycEnv({ PYTHONPYCACHEPREFIX: '' }), {})
  const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pyc-env-')))
  t.after(() => fs.rmSync(T, { recursive: true, force: true }))
  const r = spawnSync('python3', ['-B', '-c', 'import sys; print(sys.pycache_prefix or "")'],
    { encoding: 'utf8', env: { PATH: process.env.PATH, ...pycEnv({ PYTHONPYCACHEPREFIX: T }) } })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout.trim(), T)
})

test('control: the warmed-cache matcher', () => {
  const one = (s) => scratchEnvs(s).map(({ flag, cached }) => ({ flag, cached }))
  assert.deepEqual(one("const env = { PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV }\n"),
    [{ flag: true, cached: true }], 'a scratch env with the cache passes')
  assert.deepEqual(one("const env = { PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1' }\n"),
    [{ flag: true, cached: false }], 'the same without it is flagged')
  const builder = "const env = (home, extra = {}) => ({\n  PATH: process.env.PATH,\n  HOME: home,\n" +
    "  PYTHONDONTWRITEBYTECODE: '1',\n  ...PYC_ENV,\n  ...extra,\n})\n"
  assert.deepEqual(scratchEnvs('x\n' + builder), [{ line: 2, flag: true, cached: true }], 'a multi-line builder is one literal')
  assert.deepEqual(one("spawnSync('python3', a, { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })\n"), [],
    'a spread of the parent env is not scratch')
  assert.deepEqual(one("const e = { ...base, PYTHONDONTWRITEBYTECODE: '1' }\n"), [], 'a spread of a base is not scratch')
  assert.deepEqual(one('run(env(home, { PATH: `${bin}:${process.env.PATH}` }))\n'), [], 'an extra PATH is not scratch')
  assert.deepEqual(one("  // { PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1' }\n"), [], 'a comment line is no literal')
  assert.deepEqual(one('const g = { PATH: process.env.PATH, HOME: h.home }\n'), [{ flag: false, cached: false }],
    'a git-only env is scratch, with no flag and no cache')
  assert.equal(scratchEnvs("{ PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV }").length, 1,
    'two triggers in one literal count once')
})

// ---- controls ------------------------------------------------------------------------------------------------

test('control: the shell matchers', () => {
  assert.ok(shellInvokes('SCRIPT="$HERE/../scripts/reconcile-rollout.py"\n'))
  assert.ok(shellInvokes('x\n  bash skills/execute/scripts/merge-task.sh --self-test-base\n'))
  assert.ok(shellInvokes('out=$(python3 -B "$root/skills/execute/scripts/lead-integrate.py" inputs)\n'))
  assert.ok(!shellInvokes('ok "$(grep -c x skills/execute/scripts/merge-task.sh)" 0 "prose"\n'), 'a grep of the file is not a run')
  assert.ok(!shellInvokes('has "$s" "reconcile-rollout.py resume" "a prose check"\n'), 'a prose mention is not a run')
  assert.ok(shellHermetic('export THREAD_EVENTS_DIR="$TMP/events"\n'))
  assert.ok(shellHermetic('export HOME="$s/home" THREAD_EVENTS_DIR="$s/events"\n'))
  assert.ok(shellHermetic('. tests/lib/merge-task-env.sh\n'))
  assert.ok(shellHermetic('export THREAD_EVENTS_DIR="${THREAD_TEST_EVENTS_DIR:-$TMP/events}"  # x\n'), 'the knob form')
  assert.ok(shellInvokes('CAN="$root/skills/execute/scripts/git-env-canary.py"\n'), 'the canary is an engine script')
  assert.ok(shellInvokes('python3 -B skills/reflect/scripts/tune.py --record-only\n'), 'the tune script writes the record')
  assert.ok(shellInvokes('python3 -B skills/reflect/scripts/close-score.py --rollout x.md\n'), 'the close score writes the record')
  assert.ok(shellInvokes('python3 -B skills/reflect/scripts/reflect.py close --span s.json\n'), 'the weekly reading writes the record')
  assert.ok(shellInvokes('python3 -B skills/_shared/scripts/estate-dispatch.py log --rank r.json --scan s.json\n'), 'the estate pass writes the Grade log')
  assert.ok(!shellHermetic('THREAD_EVENTS_DIR="$TMP/events"\n'), 'an unexported assignment does not reach the child')
  assert.ok(!shellHermetic('# export THREAD_EVENTS_DIR=x\n'))
})

test('control: the node matchers', () => {
  const binds = "const RECONCILE = path.join(root, 'skills', 'execute', 'scripts', 'reconcile-rollout.py')\n"
  const runs = "spawnSync('python3', [RECONCILE], { env: { ...process.env } })\n"
  assert.ok(nodeSpawns(binds + runs))
  assert.ok(!nodeSpawns(binds), 'a path with no python spawn')
  assert.ok(!nodeSpawns("spawnSync('python3', ['-c', 'x'])\nconst s = 'reconcile-rollout.py next'\n"), 'a prose mention')
  assert.ok(nodeHermetic("{ ...process.env, THREAD_EVENTS_DIR: ev }"))
  assert.ok(nodeHermetic("{ ...process.env, THREAD_EVENTS_DIR: process.env.THREAD_TEST_EVENTS_DIR || ev }"), 'the knob form')
  assert.ok(!nodeHermetic('// THREAD_EVENTS_DIR is set by run.sh'))
})
