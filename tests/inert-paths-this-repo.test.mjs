// skills/_shared/scripts/inert-paths.py on this repo's own tree: no skill file is ever proposed Inert, and skills globs
// fail their proof with a named reader. The one inert-paths test that reads this repo's SKILL.md files, kept apart from
// tests/inert-paths.test.mjs (whose cases all run on temp fixture repos) so a SKILL.md edit selects only this file
// (tests/fast-tier.map's `skills/*/SKILL.md` line, p64-2).
//
// Hermetic: a mkdtemp HOME, THREAD_EVENTS_DIR under it, and an env built from scratch; the CLI runs with -B so no
// bytecode lands, and reads the tree at HEAD only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { PYC_ENV } from './lib/pyc-env.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCRIPT = path.join(root, 'skills', '_shared', 'scripts', 'inert-paths.py')

function cli(home, args) {
  const env = {
    PATH: process.env.PATH, HOME: home, TMPDIR: process.env.TMPDIR || os.tmpdir(), PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV,
    THREAD_EVENTS_DIR: path.join(home, 'events'), GIT_CONFIG_GLOBAL: path.join(home, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1',
  }
  return spawnSync('python3', ['-B', SCRIPT, ...args], { encoding: 'utf8', cwd: home, env })
}

test('on this repo, nothing proposed matches SKILL.md or skills/**, and skills globs fail with a named reader', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'inert-paths-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const r = cli(home, ['propose', '--repo', root, '--tree', 'HEAD', '--verifier', 'make test'])
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  for (const g of out.proposed) assert.ok(!g.startsWith('skills/') && !g.endsWith('SKILL.md'), g)
  const p = cli(home, ['prove', '--repo', root, '--tree', 'HEAD', '--verifier', 'make test', '--glob', 'skills/**', '--glob', 'skills/*/SKILL.md'])
  assert.equal(p.status, 0, p.stderr)
  const res = JSON.parse(p.stdout).globs
  for (const g of ['skills/**', 'skills/*/SKILL.md']) {
    assert.equal(res[g].held, false, g)
    assert.ok(res[g].readers.some((x) => x.kind === 'name' || x.kind === 'walk'), `${g}: a named reader`)
  }
})
