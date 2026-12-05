// skills/_shared/scripts/garden.py — orient's garden finder (ADR 0087 d2 and d7; orient § 1.5). Each case runs the
// shipped script against one temp vault, passing --vault and --helper every time, so nothing reads the real vault or
// the real idea-pass helper: a case that wants the helper passes <T>/helper.md, which the setup writes, and the
// no-helper case passes <T>/absent.md, which is never created.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { root } from './lib/contract-text.mjs'

const SCRIPT = path.join(root, 'skills', '_shared', 'scripts', 'garden.py')
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'garden-'))
const IDEAS = path.join(T, 'vault', 'Work/Projects/B/Lab One/ideas')
after(() => {
  fs.chmodSync(IDEAS, 0o755)
  fs.rmSync(T, { recursive: true, force: true })
})
const HELPER = path.join(T, 'helper.md')
const ABSENT = path.join(T, 'absent.md')

function put(rel, text = '') {
  const p = path.join(T, 'vault', rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text)
  return p
}
fs.writeFileSync(HELPER, '# helper\n')
put('Work/Projects/A/Plain/Plain.md', '---\ntags: [project]\n---\n')
put('Work/Projects/B/Lab One/Lab One.md', '---\ntags: [project]\n---\n')
put('Work/Projects/B/Lab One/Show.md', '# a note in the garden folder\n')
put('Work/Projects/B/Lab One/ideas/ideas.md', '')
// Off root, no read of the garden's ideas/ can succeed: the folder is search-only (0o111), so a stat of ideas/ideas.md
// works and any listing of it raises, and its one idea note is mode 000, so any open of it raises.
fs.chmodSync(put('Work/Projects/B/Lab One/ideas/secret.md', 'secret\n'), 0o000)
fs.chmodSync(IDEAS, 0o111)
const OPT = {
  'Bare off': ['---\ngarden-orient: off\n---\n', 'opted-out'],
  'Bare on': ['---\ngarden-orient: on\n---\n', 'ready'],
  Maybe: ['---\ngarden-orient: maybe\n---\n', 'opted-out'],
  Broken: ['---\ngarden-orient: [\n---\n', 'opted-out'],
  Plain: ['# Agent guide\n\nDeltas only.\n', 'ready'],
  'No key': ['---\ntags: [agents]\n---\n', 'ready'],
}
for (const [name, [agents]] of Object.entries(OPT)) {
  put(`Work/Projects/C/${name}/${name}.md`, '---\ntags: [project]\n---\n')
  put(`Work/Projects/C/${name}/ideas/ideas.md`, '')
  put(`Work/Projects/C/${name}/AGENTS.md`, agents)
}

function find(note, { helper = HELPER, vault = path.join(T, 'vault') } = {}) {
  const r = spawnSync('python3', [SCRIPT, 'find', note, '--vault', vault, '--helper', helper], { encoding: 'utf8' })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json: r.status === 0 ? JSON.parse(r.stdout) : null }
}

test('a project with no ideas/ideas.md has no garden', () => {
  const r = find('Work/Projects/A/Plain/Plain.md')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.json.state, 'none')
  assert.equal(r.json.garden, null)
})

test('a folder note beside ideas/ideas.md is a garden, ready once the helper exists, and no idea note is read', () => {
  const r = find('Work/Projects/B/Lab One/Lab One.md')
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual([r.json.state, r.json.garden, r.json.name, r.json.helper], ['ready', 'Work/Projects/B/Lab One', 'Lab One', HELPER])
  assert.ok(path.isAbsolute(r.json.path) && r.json.path.endsWith(path.join('B', 'Lab One')), r.json.path)
  assert.equal(find('Work/Projects/B/Lab One/Lab One.md', { helper: ABSENT }).json.state, 'no-helper')
  // A note in the garden's folder that is not its folder note names no garden.
  assert.equal(find('Work/Projects/B/Lab One/Show.md').json.state, 'none')
})

test('the garden\'s AGENTS.md opts out only by its key or by frontmatter that cannot be read', () => {
  for (const [name, [, want]] of Object.entries(OPT)) {
    const r = find(`Work/Projects/C/${name}/${name}.md`)
    assert.equal(r.status, 0, `${name}: ${r.stderr}`)
    assert.equal(r.json.state, want, `${name}: ${JSON.stringify(r.json)}`)
    if (name === 'Broken') assert.match(r.json.reason, /^AGENTS\.md: frontmatter does not parse/)
  }
})

test('a missing note exits 2 with one line, a missing vault exits 3', () => {
  const r = find('Work/Projects/A/Gone/Gone.md')
  assert.equal(r.status, 2)
  assert.match(r.stderr, /^garden: [^\n]*\n$/)
  assert.equal(find('Work/Projects/A/Plain/Plain.md', { vault: path.join(T, 'no-vault') }).status, 3)
})
