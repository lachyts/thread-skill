// skills/_shared/scripts/ladder.py — the loader for the operator's ladder file (ADR 0029 decisions 1 and 2).
//
// The file is `~/.config/thread/ladder.toml`: named rungs, bottom first, each a model (a tier alias) plus the
// efforts of the code-writing roles, the plan judge and the master review. No file gives the built-in ladder,
// two Opus rungs and nothing above Opus. A present file that does not validate is refused with one
// `ladder: <path>:<line>: <reason>` line, never a silent fall back to the built-in ladder.
//
// Hermetic: each case gets its own HOME under mkdtemp, so the script's `~` resolves there. python3 runs with
// -B and PYTHONDONTWRITEBYTECODE so no __pycache__ lands next to the script, even outside tests/run.sh.
// Fixtures are built line by line, so each asserted line number is the line the fixture puts the bad key on.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { loadEngine } from './lib/engine.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCRIPT = path.join(root, 'skills', '_shared', 'scripts', 'ladder.py')
const FIELDS = ['name', 'model', 'effort', 'judge', 'review']
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']

const BUILT_IN = [
  { name: 'opus-high', model: 'opus', effort: 'high', judge: 'high', review: 'xhigh' },
  { name: 'opus-xhigh', model: 'opus', effort: 'xhigh', judge: 'high', review: 'xhigh' },
]

// ---- helpers ------------------------------------------------------------------------------------------

// beforeRemove(home) runs first in the same after-hook, so a case that locks a directory can unlock it.
function tmpHome(t, beforeRemove = () => {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ladder-'))
  t.after(() => {
    beforeRemove(home)
    fs.rmSync(home, { recursive: true, force: true })
  })
  return home
}

const ladderPath = (home) => path.join(home, '.config', 'thread', 'ladder.toml')

function writeLadder(home, content) {
  const p = ladderPath(home)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, content)
  return p
}

// argv after `python3`; the default runs the script itself with no arguments.
function run(home, argv = ['-B', SCRIPT]) {
  const r = spawnSync('python3', argv, {
    encoding: 'utf8',
    env: { ...process.env, HOME: home, PYTHONDONTWRITEBYTECODE: '1', THREAD_EVENTS_DIR: process.env.THREAD_TEST_EVENTS_DIR || path.join(home, 'events') },
  })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr }
}

function loads(home) {
  const r = run(home)
  assert.equal(r.stderr, '', 'nothing on stderr on success')
  assert.equal(r.status, 0)
  assert.match(r.stdout, /^\{.*\}\n$/, 'exactly one JSON line on stdout')
  return JSON.parse(r.stdout)
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Refused: exit `code`, nothing on stdout, one `ladder: <path>[:<line>]: <reason>` line on stderr.
function refused(home, { line = null, reason, code = 2, argv } = {}) {
  const r = run(home, argv)
  const p = escapeRe(ladderPath(home))
  assert.equal(r.status, code, `exit ${code}; stderr: ${r.stderr}`)
  assert.equal(r.stdout, '', 'nothing on stdout on failure')
  assert.doesNotMatch(r.stderr, /Traceback/)
  const where = line === null ? p : `${p}:${line}`
  assert.match(r.stderr, new RegExp(`^ladder: ${where}: .+\\n$`), `one line naming ${line === null ? 'no line' : `line ${line}`}`)
  if (reason) assert.match(r.stderr, reason)
  return r.stderr
}

// A rung as written, in key order. A string value is written as a TOML string; raw(...) is written verbatim.
const R = (name, model = 'opus', effort = 'high', judge = 'high', review = 'xhigh') => ({ name, model, effort, judge, review })
const raw = (text) => ({ raw: text })

// One comment line, then each rung as a [[rung]] table, a blank line between rungs. With that one-line head:
// rung 1's header is line 2 and its keys lines 3-7 (name, model, effort, judge, review in R's order);
// rung 2's header is line 9 and its keys lines 10-14; rung 3's header is line 16. A rung that also names `plan`
// writes it on the line after its review. `roles` (ADR 0079 decision 3), when given, follows the last rung as a
// blank line, then a `[role]` table, then its keys in order: after two five-key rungs, `[role]` is line 16 and its
// first key line 17.
function render(rungs, head = ['# the ladder, bottom first'], roles) {
  const lines = [...head]
  const kv = ([k, v]) => `${k} = ${typeof v === 'string' ? JSON.stringify(v) : v.raw}`
  rungs.forEach((r, i) => {
    if (i) lines.push('')
    lines.push('[[rung]]')
    for (const e of Object.entries(r)) lines.push(kv(e))
  })
  if (roles) lines.push('', '[role]', ...Object.entries(roles).map(kv))
  return lines.join('\n') + '\n'
}

const withKey = (rung, key, value) => ({ ...rung, [key]: value })
const without = (rung, key) => Object.fromEntries(Object.entries(rung).filter(([k]) => k !== key))
const renamed = (rung, from, to) => Object.fromEntries(Object.entries(rung).map(([k, v]) => [k === from ? to : k, v]))

// ---- L1: absent file ----------------------------------------------------------------------------------

function assertBuiltIn(ladder) {
  assert.deepEqual(ladder, { source: 'built-in', rungs: BUILT_IN })
  // ADR 0029 decision 2: the built-in ladder names no model above Opus and no `max`.
  for (const r of ladder.rungs) {
    assert.notEqual(r.model, 'fable', `${r.name} names Fable`)
    for (const k of ['effort', 'judge', 'review']) assert.notEqual(r[k], 'max', `${r.name}.${k} is max`)
  }
}

test('L1 absent file: no ~/.config gives the built-in ladder', (t) => {
  assertBuiltIn(loads(tmpHome(t)))
})

test('L1 absent file: ~/.config/thread/ without ladder.toml gives the built-in ladder', (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(path.join(home, '.config', 'thread'), { recursive: true })
  assertBuiltIn(loads(home))
})

test('L1 absent file: ~/.config/thread as a plain file (a step on the way is no directory) gives the built-in ladder', (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(path.join(home, '.config'))
  fs.writeFileSync(path.join(home, '.config', 'thread'), 'not a directory\n')
  assertBuiltIn(loads(home))
})

// ---- L2-L4: files that load ---------------------------------------------------------------------------

test('L2 a three-rung file naming Fable loads as written, bottom first, from its path', (t) => {
  const home = tmpHome(t)
  const rungs = [R('opus-high'), R('opus-xhigh', 'opus', 'xhigh'), R('fable-high', 'fable')]
  writeLadder(home, render(rungs))
  const ladder = loads(home)
  assert.equal(ladder.source, path.join(home, '.config/thread/ladder.toml'))
  assert.deepEqual(ladder.rungs, rungs)
})

test('L2 rung keys come out in name, model, effort, judge, review order whatever order they were written in', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render([{ review: 'xhigh', judge: 'high', effort: 'high', model: 'opus', name: 'opus-high' }]))
  const ladder = loads(home)
  assert.deepEqual(ladder.rungs, [R('opus-high')])
  assert.deepEqual(Object.keys(ladder), ['source', 'rungs'])
  assert.deepEqual(Object.keys(ladder.rungs[0]), FIELDS)
})

test('L3 one rung is a ladder', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render([R('opus-xhigh', 'opus', 'xhigh')]))
  assert.deepEqual(loads(home).rungs, [R('opus-xhigh', 'opus', 'xhigh')])
})

test('L3 the order is the operator\'s: a non-monotone ladder and `max` load unclamped', (t) => {
  const home = tmpHome(t)
  const rungs = [R('opus-max', 'opus', 'max', 'max', 'max'), R('opus-low', 'opus', 'low', 'low', 'low'), R('same-as-low', 'opus', 'low', 'low', 'low')]
  writeLadder(home, render(rungs))
  assert.deepEqual(loads(home).rungs, rungs)
})

test('L3 CRLF line endings load', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render(BUILT_IN).replace(/\n/g, '\r\n'))
  assert.deepEqual(loads(home).rungs, BUILT_IN)
})

// The inline form: the head lines, then `rung = [`, then one inline table per line, then `]`. With the
// default one-line head, `rung = [` is line 2 and rung N is line 2 + N; with no head, rung N is line 1 + N.
const inlineTable = (r) => `{ ${Object.entries(r).map(([k, v]) => `${k} = ${typeof v === 'string' ? JSON.stringify(v) : v.raw}`).join(', ')} }`
const inline = (rungs, head = ['# the ladder, bottom first']) =>
  [...head, 'rung = [', ...rungs.map((r) => `  ${inlineTable(r)},`), ']', ''].join('\n')

test('L4 the inline-array form loads the same as [[rung]] tables', (t) => {
  const a = tmpHome(t)
  const b = tmpHome(t)
  writeLadder(a, inline(BUILT_IN))
  writeLadder(b, render(BUILT_IN))
  assert.deepEqual(loads(a).rungs, loads(b).rungs)
  assert.deepEqual(loads(a).rungs, BUILT_IN)
})

test('L4 an inline-array error names the bad rung\'s own line, not the `rung =` line', (t) => {
  const home = tmpHome(t)
  writeLadder(home, inline([R('opus-high'), R('opus-xhigh', 'gpt-5', 'xhigh')], []))
  refused(home, { line: 3, reason: /rung 2 \("opus-xhigh"\): unknown model "gpt-5"/ })
})

test('L4 an inline table on the `rung = [` line is rung 1\'s line, the next table rung 2\'s', (t) => {
  const home = tmpHome(t)
  writeLadder(home, `rung = [${inlineTable(R('opus-high'))},\n  ${inlineTable(R('opus-xhigh', 'opus', 'extreme'))}]\n`)
  refused(home, { line: 2, reason: /rung 2 \("opus-xhigh"\): effort "extreme"/ })
})

test('L4 an inline-array missing key names the rung\'s own line, and a duplicate names the first one\'s', (t) => {
  const a = tmpHome(t)
  writeLadder(a, inline([R('opus-high'), without(R('opus-xhigh', 'opus', 'xhigh'), 'judge')]))
  refused(a, { line: 4, reason: /rung 2 \("opus-xhigh"\): missing "judge"/ })
  const b = tmpHome(t)
  writeLadder(b, inline([R('opus-high'), R('opus-high', 'opus', 'xhigh')]))
  refused(b, { line: 4, reason: /rung 2 \("opus-high"\): duplicate name "opus-high" \(first at line 3\)/ })
})

test('L4 brackets, braces and quotes inside the array\'s comments and strings are not rungs', (t) => {
  const home = tmpHome(t)
  writeLadder(home, ['rung = [ # [ { """ \'\'\'', '  # { not a rung }', `  ${inlineTable(R('opus-high'))}, # } ]`,
    `  ${inlineTable(R('opus-xhigh', 'gpt-5', 'xhigh'))},`, ']', ''].join('\n'))
  refused(home, { line: 4, reason: /rung 2 \("opus-xhigh"\): unknown model "gpt-5"/ })
})

// ---- L5: invalid files --------------------------------------------------------------------------------

const TWO = [R('opus-high'), R('opus-xhigh', 'opus', 'xhigh')]

// [label, file content, line, reason]
const INVALID = [
  ['(a) a duplicate rung name names the second and the first',
    render([R('opus-high'), R('opus-high', 'opus', 'xhigh')]), 10, /rung 2 \("opus-high"\): duplicate name "opus-high" \(first at line 3\)/],
  ['(b) an unknown model lists the known ones',
    render([TWO[0], withKey(TWO[1], 'model', 'gpt-5')]), 11, /rung 2 \("opus-xhigh"\): unknown model "gpt-5".*opus, fable/],
  ['(b) a model is matched exactly: "Opus"',
    render([withKey(TWO[0], 'model', 'Opus'), TWO[1]]), 4, /unknown model "Opus"/],
  ['(b) a model is matched exactly: " opus"',
    render([withKey(TWO[0], 'model', ' opus'), TWO[1]]), 4, /unknown model " opus"/],
  ['(c) a model version is refused: a tier alias, never a version',
    render([withKey(TWO[0], 'model', 'claude-opus-5-5'), TWO[1]]), 4, /unknown model "claude-opus-5-5".*never a version/],
  ['(d) a bad effort',
    render([TWO[0], withKey(TWO[1], 'effort', 'extreme')]), 12, /rung 2 \("opus-xhigh"\): effort "extreme" .*low, medium, high, xhigh, max/],
  ['(d) a bad judge',
    render([TWO[0], withKey(TWO[1], 'judge', 'maximum')]), 13, /rung 2 \("opus-xhigh"\): judge "maximum" .*low, medium, high, xhigh, max/],
  ['(d) a bad review',
    render([TWO[0], withKey(TWO[1], 'review', 'ultra')]), 14, /rung 2 \("opus-xhigh"\): review "ultra" .*low, medium, high, xhigh, max/],
  ['(e) a missing review names the rung\'s [[rung]] line',
    render([TWO[0], without(TWO[1], 'review')]), 9, /rung 2 \("opus-xhigh"\): missing "review"/],
  ['(f) an unknown rung key is reported before the missing key it implies',
    render([TWO[0], renamed(TWO[1], 'review', 'reveiw')]), 14, /rung 2 \("opus-xhigh"\): unknown key "reveiw"/],
  ['(g) a [[rungs]] typo is an unknown top-level key at its header',
    render(TWO).replace(/\n\n\[\[rung\]\]\n/, '\n\n[[rungs]]\n'), 9, /unknown top-level key "rungs"/],
  ['(h) a TOML syntax error names tomllib\'s line',
    render([withKey(TWO[0], 'model', raw('opus')), TWO[1]]), 4, /invalid TOML/],
  ['(i) an array value is not a string',
    render([withKey(TWO[0], 'model', raw('["opus"]')), TWO[1]]), 4, /rung 1 \("opus-high"\): model must be a string, not an array/],
  ['(i) an integer value is not a string',
    render([TWO[0], withKey(TWO[1], 'effort', raw('3'))]), 12, /rung 2 \("opus-xhigh"\): effort must be a string, not an integer/],
  ['(i) a boolean name is not a string',
    render([withKey(TWO[0], 'name', raw('true')), TWO[1]]), 3, /rung 1: name must be a string, not a boolean/],
  ['(j) an uppercase name', render([withKey(TWO[0], 'name', 'Opus-High'), TWO[1]]), 3, /rung 1: name "Opus-High" /],
  ['(j) an empty name', render([withKey(TWO[0], 'name', ''), TWO[1]]), 3, /rung 1: name "" /],
  ['(j) a name starting with a digit', render([withKey(TWO[0], 'name', '1'), TWO[1]]), 3, /rung 1: name "1" /],
  ['(j) a name holding ": "', render([withKey(TWO[0], 'name', 'opus: high'), TWO[1]]), 3, /rung 1: name "opus: high" /],
  ['(j) a YAML boolean word as a name', render([withKey(TWO[0], 'name', 'true'), TWO[1]]), 3, /rung 1: name "true" .*YAML/],
  ['(j) a YAML boolean word as a name: yes', render([TWO[0], withKey(TWO[1], 'name', 'yes')]), 10, /rung 2: name "yes" .*YAML/],
  ['(k) a single [rung] table is not an array of tables',
    render([TWO[0]]).replace('[[rung]]', '[rung]'), 2, /array of tables/],
  ['(m) a key written twice in one rung names tomllib\'s line',
    ['# the ladder, bottom first', '[[rung]]', 'name = "opus-high"', 'model = "opus"', 'model = "fable"',
      'effort = "high"', 'judge = "high"', 'review = "xhigh"', ''].join('\n'), 5, /invalid TOML/],
  ['an unknown top-level key before the first rung',
    ['version = 1', ...render(TWO).split('\n')].join('\n'), 1, /unknown top-level key "version"/],
  ['a key after a rung\'s keys belongs to that rung',
    render(TWO) + 'top = "x"\n', 15, /rung 2 \("opus-xhigh"\): unknown key "top"/],
  // The order errors are found in, which is not always file order. With no head line, rung 1's header is
  // line 1 and its keys lines 2-6, so the bad model is line 3.
  ['(n) order: an unknown top-level table (line 8) is reported ahead of an earlier rung\'s bad model (line 3)',
    render([withKey(TWO[0], 'model', 'gpt')], []) + '\n[other]\nx = 1\n', 8, /unknown top-level key "other"/],
  ['(n) order: a rung\'s unknown key (line 7) is reported ahead of its earlier bad model (line 3)',
    render([{ ...withKey(TWO[0], 'model', 'gpt'), extra: 'x' }], []), 7, /rung 1 \("opus-high"\): unknown key "extra"/],
  ['(o) TOML that ends inside an open array names the last line, at end of document',
    render([withKey(TWO[0], 'review', raw('['))]), 7, /invalid TOML: .*end of document/],
  // The line scan skips comments and strings, and carries multi-line strings and arrays over line ends.
  ['(p) a triple quote in a comment opens no string: the bad line after it is still named',
    render([withKey(withKey(TWO[0], 'name', raw('"opus-high"  # don\'t use \'\'\' here')), 'effort', 'bad'), TWO[1]], []), 4,
    /rung 1 \("opus-high"\): effort "bad"/],
  ['(p) a triple quote in a comment after a multi-line string\'s close reopens nothing',
    render([withKey(withKey(TWO[0], 'model', raw('"""\nopus""" # not """ a new string')), 'effort', 'bad'), TWO[1]]), 6,
    /rung 1 \("opus-high"\): effort "bad"/],
  ['(p) a multi-line array\'s `[...]` line is no table header: the rung\'s keys after it are still placed',
    render([withKey(TWO[0], 'model', raw('[\n  ["opus"]\n]')), TWO[1]]).replace('review = "xhigh"\n', 'review = "xhigh"\nextra = 1\n'), 10,
    /rung 1 \("opus-high"\): unknown key "extra"/],
]

for (const [label, content, line, reason] of INVALID) {
  test(`L5 refused, exit 2: ${label}`, (t) => {
    const home = tmpHome(t)
    writeLadder(home, content)
    refused(home, { line, reason })
  })
}

test('L5 (f) the unknown key is reported, not the missing one', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render([TWO[0], renamed(TWO[1], 'review', 'reveiw')]))
  assert.doesNotMatch(refused(home, { line: 14 }), /missing/)
})

test('L5 (l) non-UTF-8 bytes name the line they are on', (t) => {
  const home = tmpHome(t)
  const lines = render(TWO).split('\n')
  const [before, after] = [lines.slice(0, 2).join('\n') + '\nname = "opus-', '"\n' + lines.slice(3).join('\n')]
  writeLadder(home, Buffer.concat([Buffer.from(before), Buffer.from([0xff]), Buffer.from(after)]))
  refused(home, { line: 3, reason: /UTF-8/ })
})

test('L5 CRLF line endings keep the line numbers', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render([withKey(TWO[0], 'model', 'gpt-5'), TWO[1]]).replace(/\n/g, '\r\n'))
  refused(home, { line: 4, reason: /unknown model "gpt-5"/ })
})

// ---- L6: no rungs -------------------------------------------------------------------------------------

test('L6 an empty file is refused: the operator wrote it, so it is never the built-in ladder', (t) => {
  const home = tmpHome(t)
  writeLadder(home, '')
  refused(home, { reason: /at least one rung/ })
})

test('L6 a comment-only file is refused', (t) => {
  const home = tmpHome(t)
  writeLadder(home, '# rungs go here, bottom first\n')
  refused(home, { reason: /at least one rung/ })
})

test('L6 `rung = []` is refused at its line', (t) => {
  const home = tmpHome(t)
  writeLadder(home, '# the ladder, bottom first\nrung = []\n')
  refused(home, { line: 2, reason: /at least one rung/ })
})

// ---- L7: a present path that cannot be read -----------------------------------------------------------

test('L7 ladder.toml as a directory is refused', (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(ladderPath(home), { recursive: true })
  refused(home, { reason: /: cannot read it: Is a directory\n$/ })
})

test('L7 a dangling ladder.toml symlink is refused, never read as absent', (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(path.dirname(ladderPath(home)), { recursive: true })
  fs.symlinkSync(path.join(home, 'nowhere.toml'), ladderPath(home))
  refused(home, { reason: new RegExp(`: cannot read it: a symlink to a missing file \\(${escapeRe(path.join(home, 'nowhere.toml'))}\\)\\n$`) })
})

test('L7 a dangling symlink on the way (~/.config/thread) is refused, never read as absent', (t) => {
  const home = tmpHome(t)
  fs.mkdirSync(path.join(home, '.config'))
  const link = path.join(home, '.config', 'thread')
  fs.symlinkSync(path.join(home, 'dotfiles', 'thread'), link)
  refused(home, { reason: new RegExp(`: cannot read it: ${escapeRe(link)} is a symlink to a missing directory \\(`) })
})

// lstat fails with EACCES, not ENOENT, under a directory that cannot be searched: present, unreadable. Root
// searches any directory, so the case cannot arise for it.
test('L7 a valid ladder.toml under a directory that cannot be searched is refused, never read as absent',
  { skip: process.getuid?.() === 0 && 'root can search any directory' }, (t) => {
    const config = (home) => path.join(home, '.config')
    const home = tmpHome(t, (h) => { if (fs.existsSync(config(h))) fs.chmodSync(config(h), 0o755) })
    writeLadder(home, render(TWO))
    fs.chmodSync(config(home), 0o000)
    refused(home, { reason: /: cannot read it: Permission denied\n$/ })
  })

// ---- L8: python without tomllib (< 3.11) --------------------------------------------------------------

// tomllib arrived in python 3.11; a None entry in sys.modules makes `import tomllib` raise ImportError.
const NO_TOMLLIB = ['-B', '-c',
  "import sys, runpy; s = sys.argv[1]; sys.modules['tomllib'] = None; sys.argv = ['ladder.py']; runpy.run_path(s, run_name='__main__')",
  SCRIPT]

test('L8 without tomllib an absent file still gives the built-in ladder', (t) => {
  const r = run(tmpHome(t), NO_TOMLLIB)
  assert.equal(r.stderr, '')
  assert.equal(r.status, 0)
  assertBuiltIn(JSON.parse(r.stdout))
})

test('L8 without tomllib a present file exits 3', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render(TWO))
  refused(home, { code: 3, reason: /python >= 3\.11/, argv: NO_TOMLLIB })
})

// ---- L9: the loader and the engine agree on the model set ---------------------------------------------

// Pins ladder.py's MODELS to the engine's LADDER_MODELS (p13-2: the engine climbs rungs and validates
// args.ladder against that set), and its EFFORTS and built-in rungs to the engine's LADDER_EFFORTS and
// BUILT_IN_LADDER, so a machine with no ladder file runs the same ladder whether or not the lead passed one.
test('L9 MODELS equals the engine\'s LADDER_MODELS', (t) => {
  const r = run(tmpHome(t), ['-B', '-c',
    "import json, runpy, sys; g = runpy.run_path(sys.argv[1]); print(json.dumps(list(g['MODELS'])))", SCRIPT])
  assert.equal(r.stderr, '')
  assert.equal(r.status, 0)
  const engine = JSON.parse(JSON.stringify(loadEngine(['LADDER_MODELS']).LADDER_MODELS))
  assert.deepEqual(JSON.parse(r.stdout), engine)
  for (const model of engine) {
    const home = tmpHome(t)
    writeLadder(home, render([R(`${model}-high`, model)]))
    assert.deepEqual(loads(home).rungs, [R(`${model}-high`, model)])
  }
})

test('L9 the importable EFFORTS, FIELDS and BUILT_IN are the ones these tests pin', (t) => {
  const r = run(tmpHome(t), ['-B', '-c',
    "import json, runpy, sys; g = runpy.run_path(sys.argv[1]); print(json.dumps([list(g['EFFORTS']), list(g['FIELDS']), g['BUILT_IN']]))", SCRIPT])
  assert.equal(r.status, 0, r.stderr)
  const [efforts, fields, builtIn] = JSON.parse(r.stdout)
  assert.deepEqual(efforts, EFFORTS)
  assert.deepEqual(fields, FIELDS)
  assert.deepEqual(builtIn, BUILT_IN)
})

test('L9 the engine\'s LADDER_EFFORTS and BUILT_IN_LADDER equal ladder.py\'s, and the engine accepts its output', (t) => {
  const E = loadEngine(['LADDER_EFFORTS', 'BUILT_IN_LADDER', 'ladderArgsError'])
  assert.deepEqual(JSON.parse(JSON.stringify(E.LADDER_EFFORTS)), EFFORTS)
  assert.deepEqual(JSON.parse(JSON.stringify(E.BUILT_IN_LADDER)), loads(tmpHome(t)), 'the built-in ladder, source and rungs')
  const home = tmpHome(t)
  writeLadder(home, render([R('opus-high', 'opus'), R('fable-max', 'fable')]))
  assert.equal(E.ladderArgsError(loads(home)), '', "the engine accepts ladder.py's output for a file")
})

// The rung-name rule is written three times: ladder.py's NAME_RE and YAML_WORDS (the loader), the engine's
// LADDER_NAME and LADDER_YAML_WORDS (args.ladder's check, before any dispatch) and reconcile-rollout.py's
// is_rung_name (the `rung:` stamp, and lead-integrate.py inputs' rung record). If the loader ever accepted a
// name the engine refuses, every Workflow call would throw before dispatch, an *Args refusal* that halts at a Lead
// error's bound; if reconcile refused one, a climb would never be stamped. So the same names go to all three, through their
// real entry points: ladder.py's load() on a one-rung file, the engine's ladderArgsError() on a one-rung
// args.ladder, and reconcile's is_rung_name().
const RECONCILE = path.join(root, 'skills', 'execute', 'scripts', 'reconcile-rollout.py')
const NAME_CASES = {
  valid: ['opus-high', 'opus-xhigh', 'fable-max', 'a', 'z9', 'r.1_b-c', 'x.', 'opus--', 'yes-please', 'nope', 'nulls', 'tru', 'o', 'ny'],
  uppercase: ['Opus', 'OPUS-HIGH', 'opus-High', 'TRUE', 'Yes', 'NULL', 'Off'],
  'a YAML word': ['true', 'false', 'yes', 'no', 'on', 'off', 'y', 'n', 'null'],
  'a leading digit': ['1', '1opus', '9-high', '0.5'],
  'a leading mark': ['-opus', '.opus', '_opus', '~'],
  'a space': ['opus high', ' opus', 'opus ', 'opus\t', ' '],
  'a line end': ['opus\n', 'opus\r\n', '\nopus'],
  other: ['', 'opus/high', 'opus:high', 'opus#x', 'opüs', 'ópus', 'opus"x', 'opus\\x'],
}
const NAME_PROBE = `
import importlib.util, json, os, runpy, sys
ladder_py, reconcile_py, d, names = sys.argv[1], sys.argv[2], sys.argv[3], json.loads(sys.argv[4])
g = runpy.run_path(ladder_py)
spec = importlib.util.spec_from_file_location("reconcile_rollout", reconcile_py)
rr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rr)
out = []
for i, n in enumerate(names):
    p = os.path.join(d, "%d.toml" % i)
    with open(p, "w", encoding="utf-8") as f:
        f.write('[[rung]]\\nname = %s\\nmodel = "opus"\\neffort = "high"\\njudge = "high"\\nreview = "xhigh"\\n' % json.dumps(n))
    try:
        loaded = g["load"](p)["rungs"][0]["name"] == n
    except g["LadderError"]:
        loaded = False
    out.append([loaded, rr.is_rung_name(n)])
print(json.dumps(out))
`

test('L9 ladder.py, the engine and reconcile agree on every rung name', (t) => {
  const names = Object.values(NAME_CASES).flat()
  const r = run(tmpHome(t), ['-B', '-c', NAME_PROBE, SCRIPT, RECONCILE, tmpHome(t), JSON.stringify(names)])
  assert.equal(r.status, 0, r.stderr)
  const py = JSON.parse(r.stdout)
  assert.equal(py.length, names.length)
  const E = loadEngine(['ladderArgsError', 'rungName'])
  const one = (name) => ({ source: 'x', rungs: [{ name, model: 'opus', effort: 'high', judge: 'high', review: 'xhigh' }] })
  names.forEach((name, i) => {
    const [ladderPy, reconcile] = py[i]
    const engine = E.ladderArgsError(one(name)) === ''
    const show = JSON.stringify(name)
    assert.equal(E.rungName(name), engine, `${show}: the engine's rungName and its args check agree`)
    assert.equal(ladderPy, engine, `${show}: ladder.py ${ladderPy ? 'accepts' : 'refuses'} it, the engine ${engine ? 'accepts' : 'refuses'} it`)
    assert.equal(reconcile, engine, `${show}: reconcile ${reconcile ? 'accepts' : 'refuses'} it, the engine ${engine ? 'accepts' : 'refuses'} it`)
  })
  // Agreement alone would pass if all three accepted (or refused) everything: pin the expected verdicts too.
  for (const [kind, list] of Object.entries(NAME_CASES)) {
    for (const name of list) {
      assert.equal(E.rungName(name), kind === 'valid', `${JSON.stringify(name)} (${kind}) is ${kind === 'valid' ? 'a' : 'not a'} rung name`)
    }
  }
})

// ---- L10: CLI usage -----------------------------------------------------------------------------------

test('L10 an extra argument is a one-line usage error, exit 2', (t) => {
  const r = run(tmpHome(t), ['-B', SCRIPT, '--file', 'x.toml'])
  assert.equal(r.status, 2)
  assert.equal(r.stdout, '')
  assert.match(r.stderr, /^ladder: .+\n$/)
})

// ---- L11: a rung's plan model and the ladder's role models (ADR 0079 decisions 1 to 3 and 10) -----------------

const ROLES = ['master-review', 'builder', 'investigator']
const BUILT_IN_BYTES = '{"source": "built-in", "rungs": [' +
  '{"name": "opus-high", "model": "opus", "effort": "high", "judge": "high", "review": "xhigh"}, ' +
  '{"name": "opus-xhigh", "model": "opus", "effort": "xhigh", "judge": "high", "review": "xhigh"}]}\n'
const P = (rung, plan) => ({ ...rung, plan })
// The plan-model ladder: two Opus rungs that plan on Fable, then an all-Fable rung.
const P3 = [P(R('opus-high'), 'fable'), P(R('opus-xhigh', 'opus', 'xhigh'), 'fable'), R('fable-high', 'fable', 'high', 'high', 'high')]

test('L11 (a) no file prints the built-in ladder byte for byte, and a five-key file prints no plan and no roles', (t) => {
  const r = run(tmpHome(t))
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, BUILT_IN_BYTES, 'the exact bytes, not only the same object')
  const home = tmpHome(t)
  writeLadder(home, render(TWO))
  const ladder = loads(home)
  assert.deepEqual(Object.keys(ladder), ['source', 'rungs'])
  for (const rung of ladder.rungs) assert.deepEqual(Object.keys(rung), FIELDS)
})

test('L11 (b) a rung names its plan model: it comes out only on the rungs that name it, after review', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render(P3))
  const ladder = loads(home)
  assert.deepEqual(ladder.rungs, P3)
  assert.deepEqual(Object.keys(ladder.rungs[0]), [...FIELDS, 'plan'])
  assert.deepEqual(Object.keys(ladder.rungs[1]), [...FIELDS, 'plan'])
  assert.deepEqual(Object.keys(ladder.rungs[2]), FIELDS, 'the all-Fable rung names no plan model')
  assert.deepEqual(Object.keys(ladder), ['source', 'rungs'])
  const written = tmpHome(t)
  writeLadder(written, render([{ plan: 'fable', review: 'xhigh', judge: 'high', effort: 'high', model: 'opus', name: 'opus-high' }]))
  assert.deepEqual(Object.keys(loads(written).rungs[0]), [...FIELDS, 'plan'], 'whatever order it was written in')
})

test('L11 (c) a [role] table loads as roles, in ROLES order, after the rungs', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render(TWO, undefined, { investigator: 'fable', 'master-review': 'fable', builder: 'opus' }))
  const ladder = loads(home)
  assert.deepEqual(Object.keys(ladder), ['source', 'rungs', 'roles'])
  assert.deepEqual(ladder.roles, { 'master-review': 'fable', builder: 'opus', investigator: 'fable' })
  assert.deepEqual(Object.keys(ladder.roles), ROLES)
  assert.deepEqual(ladder.rungs, TWO)
  const empty = tmpHome(t)
  writeLadder(empty, render(TWO, undefined, {}))
  assert.deepEqual(Object.keys(loads(empty)), ['source', 'rungs'], 'an empty [role] names no role')
  const inl = tmpHome(t)
  writeLadder(inl, render(TWO, ['# the ladder', 'role = { builder = "fable" }']))
  assert.deepEqual(loads(inl).roles, { builder: 'fable' }, 'the inline form, before the first rung')
  const dotted = tmpHome(t)
  writeLadder(dotted, render(TWO, ['role.investigator = "fable"', 'role.builder = "opus"']))
  assert.deepEqual(loads(dotted).roles, { builder: 'opus', investigator: 'fable' }, 'the dotted-key form, before the first rung')
})

// [label, file content, line, reason]. With render's one-line head, TWO's keys end at line 14, [role] is line 16.
const ROLE_INVALID = [
  ['an unknown role "lead" lists the known ones', render(TWO, undefined, { lead: 'fable' }), 17,
    /unknown role "lead" \(known: master-review, builder, investigator\)/],
  ['an unknown role "reviewer" at its own line', render(TWO, undefined, { builder: 'fable', reviewer: 'fable' }), 18, /unknown role "reviewer"/],
  ['an unknown role is reported ahead of an earlier bad value', render(TWO, undefined, { builder: raw('3'), lead: 'fable' }), 18, /unknown role "lead"/],
  ['a role value that is no model', render(TWO, undefined, { 'master-review': 'gpt-5' }), 17,
    /role master-review: unknown model "gpt-5": a model is a tier alias, never a version \(known: opus, fable\)/],
  ['a role value that is not a string', render(TWO, undefined, { builder: raw('3') }), 17, /role builder must be a string, not an integer/],
  ['a plan model that is no model', render([TWO[0], P(TWO[1], 'haiku')]), 15, /rung 2 \("opus-xhigh"\): unknown plan model "haiku".*known: opus, fable/],
  ['a plan model that is not a string', render([P(TWO[0], raw('1')), TWO[1]]), 8, /rung 1 \("opus-high"\): plan must be a string, not an integer/],
  ['[[role]] is not a table', render(TWO) + '\n[[role]]\nbuilder = "fable"\n', 16, /role must be a table: write \[role\]/],
  ['a [roles] typo is an unknown top-level key', render(TWO) + '\n[roles]\nbuilder = "fable"\n', 16, /unknown top-level key "roles"/],
  ['a [role.builder] table is not a string, at its header', render(TWO) + '\n[role.builder]\nx = 1\n', 16, /role builder must be a string, not a table/],
  ['an inline role table names the `role =` line', render(TWO, ['# the ladder', 'role = { lead = "fable" }']), 2, /unknown role "lead"/],
  ['a dotted role key names its own line, not the first `role.` line', render(TWO, ['role.builder = "fable"', 'role.lead = "opus"']), 2,
    /unknown role "lead"/],
  ['a dotted role key\'s bad value names its own line', render(TWO, ['role.builder = "fable"', 'role . "investigator" = 3']), 2,
    /role investigator must be a string, not an integer/],
  ['a string role is told its type', render(TWO, ['role = "fable"']), 1, /role must be a table \(\[role\]\), not a string$/m],
  ['a [role] between rungs: its keys are its own', render([TWO[0]]) + '\n[role]\nbuilder = "fable"\nlead = "fable"\n\n' + render([TWO[1]], []), 11,
    /unknown role "lead"/],
  ['a [role] between rungs: the next rung\'s keys are the rung\'s, and its errors come first',
    render([TWO[0]]) + '\n[role]\nlead = "fable"\n\n' + render([withKey(TWO[1], 'model', 'gpt-5')], []), 14, /rung 2 \("opus-xhigh"\): unknown model "gpt-5"/],
]

for (const [label, content, line, reason] of ROLE_INVALID) {
  test(`L11 (d) refused, exit 2: ${label}`, (t) => {
    const home = tmpHome(t)
    writeLadder(home, content)
    refused(home, { line, reason })
  })
}

test('L11 (e) the inline-array form carries a plan model', (t) => {
  const home = tmpHome(t)
  writeLadder(home, inline(P3))
  assert.deepEqual(loads(home).rungs, P3)
})

test('L11 (f) ROLES equals the engine\'s LADDER_ROLES, OPTIONAL_FIELDS is plan, and the engine accepts the output', (t) => {
  const r = run(tmpHome(t), ['-B', '-c',
    "import json, runpy, sys; g = runpy.run_path(sys.argv[1]); print(json.dumps([list(g['ROLES']), list(g['OPTIONAL_FIELDS'])]))", SCRIPT])
  assert.equal(r.status, 0, r.stderr)
  const [roles, optional] = JSON.parse(r.stdout)
  const E = loadEngine(['LADDER_ROLES', 'ladderArgsError'])
  assert.deepEqual(roles, JSON.parse(JSON.stringify(E.LADDER_ROLES)))
  assert.deepEqual(roles, ROLES)
  assert.deepEqual(optional, ['plan'])
  const home = tmpHome(t)
  writeLadder(home, render(P3, undefined, { 'master-review': 'fable', builder: 'fable', investigator: 'opus' }))
  assert.equal(E.ladderArgsError(loads(home)), '', "the engine accepts ladder.py's output for a file using plan and [role]")
})

// ---- L12: the [share] table, each drawn role's Fable share (ADR 0079 decision 3, task p46-2) ----------------

const SHARE_ROLES = ROLES
// TWO, then `[role]` (when given), then a `[share]` table: with no roles, [share] is line 16 and its first key 17.
function renderShare(share, roles) {
  const lines = render(TWO, undefined, roles).replace(/\n$/, '').split('\n')
  const kv = ([k, v]) => `${k} = ${typeof v === 'object' ? v.raw : JSON.stringify(v)}`
  lines.push('', '[share]', ...Object.entries(share).map(kv))
  return lines.join('\n') + '\n'
}

test('L12 (a) a [share] table loads as share, in SHARE_ROLES order, after roles, each value as written', (t) => {
  const home = tmpHome(t)
  writeLadder(home, renderShare({ investigator: 1, builder: 0, 'master-review': 0.5 }))
  const ladder = loads(home)
  assert.deepEqual(Object.keys(ladder), ['source', 'rungs', 'share'])
  assert.deepEqual(Object.keys(ladder.share), SHARE_ROLES)
  assert.deepEqual(ladder.share, { 'master-review': 0.5, builder: 0, investigator: 1 })
  const both = tmpHome(t)
  writeLadder(both, renderShare({ 'master-review': 0.5 }, { investigator: 'fable' }))
  assert.deepEqual(Object.keys(loads(both)), ['source', 'rungs', 'roles', 'share'], 'share comes after roles')
  const inl = tmpHome(t)
  writeLadder(inl, render(TWO, ['share = { investigator = 1 }']))
  assert.deepEqual(loads(inl).share, { investigator: 1 }, 'the inline form, before the first rung')
  const dotted = tmpHome(t)
  writeLadder(dotted, render(TWO, ['share.builder = 0.5', 'share.investigator = 0']))
  assert.deepEqual(loads(dotted).share, { builder: 0.5, investigator: 0 }, 'the dotted-key form, before the first rung')
  const empty = tmpHome(t)
  writeLadder(empty, renderShare({}))
  assert.deepEqual(Object.keys(loads(empty)), ['source', 'rungs'], 'an empty [share] names no share')
})

// `lead` is a retired key (p77-1): refused at its own line whatever its value, the reason saying to delete the entry.
const LEAD_RETIRED = /share "lead" is a retired key, no rollout lead is drawn \(ADR 0079\): delete the `lead = …` entry on this line \(known: master-review, builder, investigator\)$/m
// [label, file content, line, reason]. With no [role], [share] is line 16 and its first key line 17.
const SHARE_INVALID = [
  ['an unknown role', renderShare({ reviewer: 0.5 }), 17, /unknown share role "reviewer" \(known: master-review, builder, investigator\)/],
  ['the planner is never drawn', renderShare({ builder: 0.5, planner: 0.5 }), 18, /share "planner": planning is never drawn/],
  ['the plan judge is never drawn', renderShare({ 'plan-judge': 0.5 }), 17, /share "plan-judge": planning is never drawn/],
  ['a boolean', renderShare({ builder: raw('true') }), 17, /share builder must be a number in \[0, 1\], not a boolean/],
  ['a string', renderShare({ investigator: '0.5' }), 17, /share investigator must be a number in \[0, 1\], not a string/],
  ['below 0', renderShare({ investigator: raw('-0.1') }), 17, /share investigator: -0\.1 is outside \[0, 1\]/],
  ['above 1', renderShare({ 'master-review': raw('1.5') }), 17, /share master-review: 1\.5 is outside \[0, 1\]/],
  ['the earliest bad value wins', renderShare({ investigator: raw('2'), builder: raw('true') }), 17, /share investigator: 2 is outside/],
  ['[[share]] is not a table', render(TWO) + '\n[[share]]\nbuilder = 0.5\n', 16, /share must be a table: write \[share\], not \[\[share\]\]/],
  ['a number is told its type', render(TWO, ['share = 0.5']), 1, /share must be a table \(\[share\]\), not a float$/m],
  ['a role in both [role] and [share], at its [share] line', renderShare({ 'master-review': 0.5, builder: 0.5 }, { builder: 'fable' }), 21,
    /share builder: \[role\] gives it its own model \(fable\), so it is never drawn/],
  ['the retired lead, in the shape of the ladder file kept for a Fable trial',
    renderShare({ 'master-review': 0.5, builder: 0.5, investigator: 0.5, lead: 0.5 }), 20, LEAD_RETIRED],
  ['the retired lead, inline', render(TWO, ['share = { lead = 1 }']), 1, LEAD_RETIRED],
  ['the retired lead, dotted', render(TWO, ['share.builder = 0.5', 'share.lead = 0']), 2, LEAD_RETIRED],
]

for (const [label, content, line, reason] of SHARE_INVALID) {
  test(`L12 (b) refused, exit 2: ${label}`, (t) => {
    const home = tmpHome(t)
    writeLadder(home, content)
    refused(home, { line, reason })
  })
}

test('L12 (c) SHARE_ROLES equals the engine\'s LADDER_SHARE_ROLES, and the engine accepts the output with share', (t) => {
  const r = run(tmpHome(t), ['-B', '-c', "import json, runpy, sys; print(json.dumps(list(runpy.run_path(sys.argv[1])['SHARE_ROLES'])))", SCRIPT])
  assert.equal(r.status, 0, r.stderr)
  const E = loadEngine(['LADDER_SHARE_ROLES', 'ladderArgsError'])
  assert.deepEqual(JSON.parse(r.stdout), JSON.parse(JSON.stringify(E.LADDER_SHARE_ROLES)))
  assert.deepEqual(JSON.parse(r.stdout), SHARE_ROLES)
  const home = tmpHome(t)
  writeLadder(home, renderShare({ 'master-review': 0.5, builder: 1, investigator: 0 }))
  assert.equal(E.ladderArgsError(loads(home)), '', "the engine accepts ladder.py's output for a file using [share]")
  for (const [bad, why] of [[{ planner: 0.5 }, /share: unknown role "planner"/],
    [{ lead: 0.5 }, /share: unknown role "lead" \(known: master-review, builder, investigator\)/], [{ builder: 1.5 }, /share: builder: 1\.5 is not a number in \[0, 1\]/],
    [{ builder: true }, /share: builder: true is not a number/], [[0.5], /share must be one object/]]) {
    assert.match(E.ladderArgsError({ source: 'x', rungs: TWO, share: bad }), why)
  }
})

// ---- L13: the engine view, each role's resolved Fable ceiling (p46-10, ADR 0079 decision 6) ---------------------------
// The CLI's `share` is each drawn role's resolved ceiling: rollouts.toml's fable_ceiling_<role> / 100, else [share], the
// seed, as written; a [role] role is left out. A rollouts.toml that will not resolve leaves share out with one WARN, exit
// 0. The importable load() still returns the file as written.
const settingsFile = (home, lines) => {
  const p = path.join(home, '.config', 'thread', 'rollouts.toml')
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, lines.join('\n') + '\n')
}

test('L13 the CLI prints the engine view: rollouts.toml\'s ceiling over the [share] seed; load() keeps the seed', (t) => {
  const plain = tmpHome(t)
  writeLadder(plain, renderShare({ 'master-review': 0.5, investigator: 0.55 }))
  const seed = loads(plain)
  assert.deepEqual(seed.share, { 'master-review': 0.5, investigator: 0.55 }, 'no rollouts.toml: the seed as written, the same bytes')
  const home = tmpHome(t)
  writeLadder(home, renderShare({ 'master-review': 0.5, investigator: 0.55 }))
  settingsFile(home, ['schema = 10', '[defaults]', 'fable_ceiling_master_review = 0', 'fable_ceiling_builder = 60'])
  assert.deepEqual(loads(home).share, { 'master-review': 0, builder: 0.6, investigator: 0.55 }, 'a tuned 0 over 0.5, 60 over no seed')
  const own = tmpHome(t)
  writeLadder(own, render(TWO, undefined, { builder: 'fable' }))
  settingsFile(own, ['schema = 10', '[defaults]', 'fable_ceiling_builder = 60'])
  assert.ok(!('share' in loads(own)), 'a [role] role is never drawn: no share')
  const lib = run(home, ['-B', '-c', 'import json, runpy, sys; print(json.dumps(runpy.run_path(sys.argv[1])["load"]()["share"]))', SCRIPT])
  assert.equal(lib.status, 0, lib.stderr)
  assert.deepEqual(JSON.parse(lib.stdout), { 'master-review': 0.5, investigator: 0.55 }, 'load() is the file as written')
  const bad = tmpHome(t)
  writeLadder(bad, renderShare({ 'master-review': 0.5 }))
  settingsFile(bad, ['[defaults]', 'parallel_ceiling = 0'])
  const r = run(bad)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stderr, /^WARN: ladder: no Fable ceiling is read: rollouts\.toml .*parallel_ceiling must be an integer >= 1, got 0\n$/)
  assert.ok(!('share' in JSON.parse(r.stdout)), 'a refused rollouts.toml: no share')
})

// ---- L14: the Fable switch (p81-1, Chorus ADR 0137 decision 7) ---------------------------------------------------------
// `--live` is the ladder with every choice of Fable the one switch does not allow left out: a rung's model and its plan
// ask the bare word, a [role], a [share] entry and a rollouts.toml ceiling their role. The switch here is the stub
// tests/lib/fable-switch.py. Bare prints what the files say and asks nothing: Chorus's trial checks a candidate file
// with it while the switch still reads off.
const STUB = path.join(root, 'tests', 'lib', 'fable-switch.py')
const EVERY_FABLE = render([{ ...R('opus-high'), plan: 'fable' }, R('opus-xhigh', 'opus', 'xhigh'), R('fable-high', 'fable')],
  undefined, { builder: 'fable' }) + '\n[share]\nmaster-review = 0.5\n'

function everyFable(t) {
  const home = tmpHome(t)
  writeLadder(home, EVERY_FABLE)
  settingsFile(home, ['schema = 10', '[defaults]', 'fable_ceiling_investigator = 40'])
  return home
}

// The CLI with the switch reading `stub`: its stdout, and the words it asked, sorted.
function asked(home, stub, args = ['--live']) {
  const log = path.join(home, 'asked')
  fs.rmSync(log, { force: true })
  const r = spawnSync('python3', ['-B', SCRIPT, ...args], {
    encoding: 'utf8', env: { ...process.env, HOME: home, THREAD_FABLE_SWITCH: STUB, FABLE_STUB: stub, FABLE_STUB_LOG: log },
  })
  assert.equal(r.stderr, '')
  assert.equal(r.status, 0)
  return { out: r.stdout, words: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').sort() : [] }
}

test('L14 --live leaves out every Fable choice the switch does not allow, asking each word once; bare asks nothing', (t) => {
  const home = everyFable(t)
  const bare = asked(home, 'off', [])
  assert.deepEqual(bare.words, [], 'bare never asks')
  assert.deepEqual(JSON.parse(bare.out), {
    source: ladderPath(home), rungs: [{ ...R('opus-high'), plan: 'fable' }, R('opus-xhigh', 'opus', 'xhigh'), R('fable-high', 'fable')],
    roles: { builder: 'fable' }, share: { 'master-review': 0.5, investigator: 0.4 },
  }, 'bare with the switch off is the files as written')
  const words = ['bare', 'builder', 'investigator', 'master-review']
  const opus = [R('opus-high'), R('opus-xhigh', 'opus', 'xhigh')]
  const off = asked(home, 'off')
  assert.deepEqual(JSON.parse(off.out), { source: ladderPath(home), rungs: opus })
  assert.doesNotMatch(off.out, /fable/)
  assert.deepEqual(off.words, words)
  assert.deepEqual(asked(home, 'on'), { out: bare.out, words }, 'all on: the same bytes as bare')
  assert.deepEqual(JSON.parse(asked(home, 'builder').out), { source: ladderPath(home), rungs: opus, roles: { builder: 'fable' } },
    'one place on, the switch itself off: that place alone keeps Fable')
})

test('L14 --live on a ladder with only Fable rungs is the built-in rungs, and one that names no Fable asks nothing', (t) => {
  const home = tmpHome(t)
  writeLadder(home, render([R('fable-high', 'fable'), R('fable-xhigh', 'fable', 'xhigh')]))
  assertBuiltIn(JSON.parse(asked(home, 'off').out))
  writeLadder(home, render([R('opus-high'), R('opus-xhigh', 'opus', 'xhigh')], undefined, { builder: 'opus' }))
  assert.deepEqual(asked(home, 'off').words, [])
})

test('L14 only the word `on` with exit 0 is on: anything else the switch does is off', (t) => {
  const home = tmpHome(t)
  const at = (name, body) => {
    const p = path.join(home, name)
    fs.writeFileSync(p, body)
    return p
  }
  const rows = [
    ['on', at('on.py', 'print("on")'), true],
    ['a missing script', path.join(home, 'none.py'), false],
    ['exit 1 after on', at('exit.py', 'print("on"); raise SystemExit(1)'), false],
    ['ON', at('caps.py', 'print("ON")'), false],
    ['on now', at('more.py', 'print("on now")'), false],
    ['nothing', at('empty.py', ''), false],
    ['bytes that are no text', at('bytes.py', 'import sys; sys.stdout.buffer.write(b"on\\xff")'), false],
    ['a hang', at('hang.py', 'import time; print("on", flush=True); time.sleep(600)'), false, 1],
  ]
  const code = `import importlib.util, json, os, sys
spec = importlib.util.spec_from_file_location("ladder", sys.argv[1])
lad = importlib.util.module_from_spec(spec); spec.loader.exec_module(lad)
for _name, script, _want, *timeout in json.loads(sys.argv[2]):
    os.environ["THREAD_FABLE_SWITCH"] = script
    lad.SWITCH_TIMEOUT = timeout[0] if timeout else 60
    print(json.dumps(lad.fable_on()))`
  const r = run(home, ['-B', '-c', code, SCRIPT, JSON.stringify(rows)])
  assert.equal(r.status, 0, r.stderr)
  const got = r.stdout.trim().split('\n').map((x) => JSON.parse(x))
  assert.deepEqual(rows.map(([name], i) => [name, got[i]]), rows.map(([name, , want]) => [name, want]))
})
