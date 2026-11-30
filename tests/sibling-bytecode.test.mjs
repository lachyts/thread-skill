// A script that loads a sibling by path writes no __pycache__ beside it, whoever runs it (p58-2, the Flake
// thread-skill-p58-2-followup-flake-1f91bea90e). The suite's own runs never show it: tests/run.sh exports
// PYTHONDONTWRITEBYTECODE and a scratch PYTHONPYCACHEPREFIX. An agent's or a lead's bare `python3` in a checkout has
// neither, so a loader that leaves the bytecode to the interpreter drops skills/_shared/scripts/__pycache__ into that
// checkout, and every no-bytecode check reading the real tree then fails at once: estate-dispatch D14, estate-scan 9,
// estate-rank 15, thread-placement 21, reflect-attention-watch L8. Each row runs one load path in a copy of the
// scripts' layout, with an env built from scratch (no bytecode variable, no prefix), and asserts no __pycache__ in it:
// reconcile-rollout.py `status` (rollout-settings.py, ladder.py, capacity.py), rollout-settings.py's resolver
// (ladder.py) and reflect-due.py (run_record.py).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { root } from './lib/contract-text.mjs'

const DIRS = [['skills', '_shared', 'scripts'], ['skills', 'execute', 'scripts'], ['skills', 'reflect', 'scripts']]

// A copy of the three scripts dirs' .py files, each at its own path under a temp plugin root, and a HOME and a tasks
// dir beside it.
function layout(t) {
  const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sibling-bytecode-')))
  t.after(() => fs.rmSync(T, { recursive: true, force: true }))
  for (const d of DIRS) {
    fs.mkdirSync(path.join(T, ...d), { recursive: true })
    for (const f of fs.readdirSync(path.join(root, ...d)).filter((f) => f.endsWith('.py'))) {
      fs.copyFileSync(path.join(root, ...d, f), path.join(T, ...d, f))
    }
  }
  for (const d of ['home', 'tasks', 'events']) fs.mkdirSync(path.join(T, d))
  fs.writeFileSync(path.join(T, 'tasks', 'ro.md'), '---\ntags: [task, rollout]\nstatus: open\nprotocol_version: 5\n---\n\n## Queue\n')
  return T
}

const ROWS = [
  ['reconcile-rollout.py status', (T) => [path.join(T, 'skills', 'execute', 'scripts', 'reconcile-rollout.py'), 'status',
    '--rollout', path.join(T, 'tasks', 'ro.md'), '--tasks-dir', path.join(T, 'tasks')]],
  ["rollout-settings.py's resolver", (T) => [path.join(T, 'skills', '_shared', 'scripts', 'rollout-settings.py')]],
  ['reflect-due.py', (T) => [path.join(T, 'skills', 'reflect', 'scripts', 'reflect-due.py'), '--now', '2026-09-10T06:00+10:00']],
]

test('a sibling load writes no __pycache__ beside the scripts, with no bytecode variable and no prefix', (t) => {
  const T = layout(t)
  const env = { PATH: process.env.PATH, HOME: path.join(T, 'home'), TZ: 'Australia/Melbourne',
    THREAD_EVENTS_DIR: path.join(T, 'events') }
  for (const [name, argv] of ROWS) {
    const r = spawnSync('python3', argv(T), { encoding: 'utf8', cwd: T, env })
    assert.equal(r.status, 0, `${name}: ${r.stderr}`)
    const caches = DIRS.map((d) => path.join(...d, '__pycache__')).filter((d) => fs.existsSync(path.join(T, d)))
    assert.deepEqual(caches, [], `${name} wrote bytecode beside the scripts`)
  }
})
