// p65-2: a resume after a usage limit keeps the plan it had already passed (execute § 4.5 *Lost call*, § 3.7).
//
// The Workflow cache is positional: on a resume the longest unchanged prefix of agent() calls returns cached results,
// and the first edited, new, failed or never-started call and everything after it runs live. A planner that died on
// Fable and was redone on Opus (runAgent's fallback) is a failed call at the head of the run, so a plain resume plans
// the whole task again. The lead reads the approved plan out of the run's journal (skills/execute/scripts/plan-seed.py)
// and passes it as args.task.planSeed; the engine settles that plan as the approval did and goes on at implement
// (seededPlan).
//
// (1) the Verify: a run whose Fable planner dead-ends, whose fallback plans and whose plan judge approves, cut at its
//     implementer; a plain resume re-plans (the control), a seeded one starts at the build with byte-identical prompts;
// (2) plan-seed.py's rules over hand-built journals, its usage refusals, its journal root and its bytecode;
// (3) the engine's planSeed: the plan stage's climb replayed, and the seeded plan settled as an approval is.
// The seed's malformed shapes are refused before any dispatch: skills/execute/tests/args-refusal.test.mjs.
//
// Hermetic: every journal lives under an mkdtemp dir, removed in t.after; each python3 spawn passes THREAD_EVENTS_DIR
// and drops the session's own CLAUDE_CODE_SESSION_ID / CLAUDE_CONFIG_DIR, but in the root case, which sets its own.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { runTask, VERIFY_SLOT } from '../../../tests/lib/engine.mjs'
import { PYC_ENV } from '../../../tests/lib/pyc-env.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const SCRIPTS = path.join(here, '..', 'scripts')
const SEED_PY = path.join(SCRIPTS, 'plan-seed.py')
const RECONCILE_PY = path.join(SCRIPTS, 'reconcile-rollout.py')

function tmp(t, name) {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `plan-seed-${name}-`)))
  t.after(() => fs.rmSync(d, { recursive: true, force: true }))
  return d
}
const pyEnv = (T, over = {}) => {
  const e = { ...process.env, THREAD_EVENTS_DIR: path.join(T, 'events'), PYTHONDONTWRITEBYTECODE: '1', ...PYC_ENV, ...over }
  for (const k of ['CLAUDE_CODE_SESSION_ID', 'CLAUDE_CONFIG_DIR']) if (!(k in over)) delete e[k]
  return e
}
// plan-seed.py: { rc, out (its JSON line parsed, else null), raw, err }
function seed(T, argv, over = {}) {
  const r = spawnSync('python3', ['-B', SEED_PY, ...argv], { encoding: 'utf8', env: pyEnv(T, over) })
  let out = null
  try { out = JSON.parse(r.stdout) } catch { out = null }
  return { rc: r.status, out, raw: r.stdout, err: r.stderr }
}

// ---- plans, verdicts and seeds -------------------------------------------------------------------------------------

const S = 'proj-seed'
const NONE = '### Gated inputs\nNone'
const P1 = `Planned on: abc\n### Files to modify\n- a.py\n${NONE}`
const P2 = `Planned on: abc\n### Files to modify\n- a.py\n- b.py\n${NONE}`
const P3T = `Planned on: abc\n### Files to modify\n- c.py\n${NONE}`
const GATE = 'spend: X — cap USD 5'
const PG = `Planned on: abc\n### Files to modify\n- a.py\n### Gated inputs\n- ${GATE}`
const planR = (text, over = {}) => ({ ready: true, blocked: false, blockerCause: '', unreachable: false, plan: text, ...over })
const noPlan = { ready: false, blocked: true, blockerCause: 'no plan', unreachable: false, plan: '' }
const approveR = (over = {}) => ({ verdict: 'approve', feedback: [], unreachable: false, ...over })
const changesR = (over = {}) => ({ verdict: 'changes', feedback: ['tighten it'], unreachable: false, ...over })
const seedOf = (run, over = {}) => ({ plan: P1, planRoundsUsed: 1, climbed: false, bounces: [], unreachable: { plan: false, judge: false }, from: run, ...over })

// Two Opus rungs that plan on Fable, then an all-Fable rung (tests/engine-ladder.test.mjs's P3).
const P3 = [
  { name: 'opus-high', model: 'opus', effort: 'high', judge: 'medium', review: 'high', plan: 'fable' },
  { name: 'opus-xhigh', model: 'opus', effort: 'xhigh', judge: 'high', review: 'xhigh', plan: 'fable' },
  { name: 'fable-high', model: 'fable', effort: 'high', judge: 'high', review: 'high' },
]
const mkTask = (over = {}) => ({
  slug: S, taskPath: `/vault/Tasks/${S}.md`, scope: 'cross-cutting', planGate: true,
  maxIterations: 3, maxReviewRounds: 3, maxPlanRounds: 3, ...over,
})
const mkArgs = (taskOver = {}, over = {}) => ({
  rolloutSlug: 'proj-rollout-2026-12-11', repoPath: '/repo', verifier: 'make test', date: '2026-12-11',
  ladder: { source: '/x/ladder.toml', rungs: P3 }, verifySlot: VERIFY_SLOT, task: mkTask(taskOver), ...over,
})
const green = {
  verified: true, blocked: false, escalate: false, prUrl: 'https://github.com/o/r/pull/9', branch: `audit-fix/${S}`,
  worktreePath: `/repo/.claude/worktrees/${S}`, blockerDiagnosis: '', summary: 'done',
}

// ---- the harness journal -------------------------------------------------------------------------------------------

// One Workflow run's agent(), journaled as the harness journals it: `launched` once per file, then per call a `started`
// line {key, agentId, label, phase}, its key 'v2:' + sha256 of [prompt, opts, occurrence] (occurrence: the earlier
// calls with the same [prompt, opts]), then `result` {key, agentId, result}, or `failed` {key, agentId} for a null.
// prev (an earlier run's calls) models the Workflow tool's documented resume rule: "the longest unchanged prefix of
// agent() calls returns cached results instantly; the first edited, new, failed or never-started call and everything
// after it runs live". Call i returns prev[i]'s result with no journal line only while every call 0..i matched prev
// key for key and each was saved. calls: [{ key, label, opts, prompt, result, saved, cached }] in call order.
function harness(file, impl, prev = null) {
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) fs.appendFileSync(file, JSON.stringify({ type: 'launched' }) + '\n')
  const seen = new Map()
  const calls = []
  let replaying = !!prev
  let ids = 0
  const write = (o) => fs.appendFileSync(file, JSON.stringify(o) + '\n')
  const agent = async (prompt, opts) => {
    const base = JSON.stringify([prompt, opts])
    const occurrence = seen.get(base) || 0
    seen.set(base, occurrence + 1)
    const key = 'v2:' + crypto.createHash('sha256').update(JSON.stringify([prompt, opts, occurrence])).digest('hex')
    const i = calls.length
    if (replaying && i < prev.length && prev[i].key === key && prev[i].saved) {
      calls.push({ ...prev[i], cached: true })
      return structuredClone(prev[i].result)
    }
    replaying = false
    const agentId = `a${calls.length}-${++ids}`
    write({ type: 'started', key, agentId, label: opts.label, phase: opts.phase })
    const result = await impl(prompt, opts)
    write(result == null ? { type: 'failed', key, agentId } : { type: 'result', key, agentId, result })
    calls.push({ key, label: opts.label, opts: JSON.parse(JSON.stringify(opts)), prompt, result, saved: result != null, cached: false })
    return result == null ? result : structuredClone(result)
  }
  return { agent, calls }
}

// ---- (1) the Verify ------------------------------------------------------------------------------------------------

test('the Verify: the first planner dead-ends, its fallback and the plan judge pass, and a seeded resume starts at the build', async (t) => {
  const T = tmp(t, 'verify')
  const root = path.join(T, 'journals')
  const run = 'wf_verify-1'
  const file = path.join(root, run, 'journal.jsonl')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const args = mkArgs()
  const unknown = []
  const by = (script) => async (prompt, o) => {
    if (o.label in script) return script[o.label]
    unknown.push(o.label)
    return null
  }

  // Run 1: the Fable planner dies twice (the allowance case), its Opus rerun plans, the plan judge approves on Opus
  // under its own label, and the implementer is cut (a usage limit): the transient block.
  const one = harness(file, by({ [`plan:${S}`]: null, [`plan:${S} on-rung`]: planR(P1), [`plan-judge:${S} r1`]: approveR(), [`implement:${S}`]: null }))
  const r1 = await runTask(args, one.agent)
  assert.equal(r1.error, undefined, String(r1.error && r1.error.stack))
  assert.deepEqual(unknown, [])
  assert.deepEqual(one.calls.map((c) => [c.label, c.opts.model]), [
    [`plan:${S}`, 'fable'], [`plan:${S}`, 'fable'], [`plan:${S} on-rung`, 'opus'], [`plan-judge:${S} r1`, 'opus'],
    [`implement:${S}`, 'opus'], [`implement:${S}`, 'opus'],
  ])
  assert.equal(r1.result.tasks[0].status, 'blocked')
  assert.ok(r1.result.tasks[0].blockerDiagnosis.startsWith('transient infrastructure failure'), r1.result.tasks[0].blockerDiagnosis)

  // The control: a plain resume (the same args) re-plans: its first live dispatch is the dead planner's.
  const ctl = harness(path.join(T, 'control.jsonl'), async () => null, one.calls)
  await runTask(args, ctl.agent)
  assert.equal(ctl.calls.filter((c) => c.cached).length, 0)
  assert.equal(ctl.calls[0].label, `plan:${S}`)

  // The seed, read from run 1's journal.
  const p = seed(T, ['--run-id', run, '--slug', S, '--journals-root', root])
  assert.equal(p.rc, 0, p.err)
  assert.deepEqual(p.out.seed, seedOf(run))

  // The seeded resume: exactly the build and its review run, live; nothing plans and nothing is served from cache.
  const two = harness(file, by({ [`implement:${S}`]: green, [`review:${S} r1`]: approveR() }), one.calls)
  const r2 = await runTask({ ...args, task: { ...args.task, planSeed: p.out.seed } }, two.agent)
  assert.equal(r2.error, undefined, String(r2.error && r2.error.stack))
  assert.deepEqual(unknown, [])
  assert.deepEqual(two.calls.map((c) => [c.label, c.cached]), [[`implement:${S}`, false], [`review:${S} r1`, false]])
  assert.equal(two.calls[0].prompt, one.calls[4].prompt, "the implementer reads run 1's prompt byte for byte")
  // Both prompts and opts are a clean unseeded run's that approves the same plan on the same rung.
  const clean = harness(path.join(T, 'clean.jsonl'), by({ [`plan:${S}`]: planR(P1), [`plan-judge:${S} r1`]: approveR(), [`implement:${S}`]: green, [`review:${S} r1`]: approveR() }))
  await runTask(args, clean.agent)
  assert.deepEqual(unknown, [])
  for (const label of [`implement:${S}`, `review:${S} r1`]) {
    const a = two.calls.find((c) => c.label === label)
    const b = clean.calls.find((c) => c.label === label)
    assert.deepEqual([a.prompt, a.opts], [b.prompt, b.opts], label)
  }
  const row = r2.result.tasks[0]
  assert.deepEqual([row.status, row.plan, row.planRoundsUsed], ['review', P1, 1])
  assert.ok(r2.logs.includes(`plan seed: ${S} — the plan approved at round 1 in run ${run}, read from its journal; no planner or plan judge runs again (p65-2)`), r2.logs.join('\n'))
})

// ---- (2) plan-seed.py ----------------------------------------------------------------------------------------------

const K = (n) => 'v2:' + crypto.createHash('sha256').update(String(n)).digest('hex')
const st = (n, label) => ({ type: 'started', key: K(n), agentId: `a${n}`, label, phase: 'Plan-gate' })
const ok = (n, result) => ({ type: 'result', key: K(n), agentId: `a${n}`, result })
const died = (n) => ({ type: 'failed', key: K(n), agentId: `a${n}` })
const LAUNCHED = { type: 'launched' }
function writeJournal(root, run, lines) {
  fs.mkdirSync(path.join(root, run), { recursive: true })
  fs.writeFileSync(path.join(root, run, 'journal.jsonl'), lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l)) + '\n').join(''))
}

// A judge's dispatch dies twice, and its rerun on Opus (` on-rung`) approves.
const ON_RUNG_JUDGE = [
  LAUNCHED, st(1, `plan:${S}`), ok(1, planR(P1)),
  st(2, `plan-judge:${S} r1`), died(2), st(3, `plan-judge:${S} r1`), died(3),
  st(4, `plan-judge:${S} r1 on-rung`), ok(4, approveR()), st(5, `implement:${S}`),
]
// The first pass blocked after its Fable dispatch died, the retry one rung up, a gateless `changes`, an r2 approval.
const CLIMB_TAIL = [
  st(4, `plan:${S}@opus-xhigh`), ok(4, planR(P1)),
  st(5, `plan-judge:${S} r1`), ok(5, changesR()),
  st(6, `plan-revise:${S} r2`), ok(6, planR(P2)),
  st(7, `plan-judge:${S} r2`), ok(7, approveR()), st(8, `implement:${S}`),
]
const CLIMB = [LAUNCHED, st(1, `plan:${S}`), died(1), st(2, `plan:${S}`), died(2), st(3, `plan:${S} on-rung`), ok(3, noPlan), ...CLIMB_TAIL]
// The incident's lines 1-6: each `started` line before the `failed` lines of the dispatches before it.
const CLIMB_INTERLEAVED = [LAUNCHED, st(1, `plan:${S}`), st(2, `plan:${S}`), st(3, `plan:${S} on-rung`), died(1), died(2), ok(3, noPlan), ...CLIMB_TAIL]
// The incident's journal (wf_4a21fa60-078): segment 1 approved at r3 after two `changes`, then was cut at its
// implementer; segment 2 re-started the first planner's key and ran the whole plan stage again.
const SEG1 = [
  LAUNCHED, st(1, `plan:${S}`), st(2, `plan:${S}`), st(3, `plan:${S} on-rung`), died(1), died(2), ok(3, planR(P1)),
  st(4, `plan-judge:${S} r1`), ok(4, changesR()), st(5, `plan-revise:${S} r2`), ok(5, planR(P2)),
  st(6, `plan-judge:${S} r2`), ok(6, changesR()), st(7, `plan-revise:${S} r3`), ok(7, planR(P3T)),
  st(8, `plan-judge:${S} r3`), ok(8, approveR()), st(9, `implement:${S}`), st(10, `implement:${S}`),
]
const SEG2 = [
  st(1, `plan:${S}`), ok(1, planR(P1)),
  st(11, `plan-judge:${S} r1`), ok(11, changesR({ gateBounce: [] })), st(12, `plan-revise:${S} r2`), ok(12, planR(P2)),
  st(13, `plan-judge:${S} r2`), ok(13, changesR({ gateBounce: [] })), st(14, `plan-revise:${S} r3`), ok(14, planR(P3T)),
  st(15, `plan-judge:${S} r3`), ok(15, approveR({ gateBounce: [] })), st(16, `implement:${S}`), ok(16, green),
  st(17, `review:${S} r1`), ok(17, approveR()),
]

// [what, journal lines, --slug, the seed (a function of the runId) or null, a part of the why]
const RULES = [
  ['no dispatch died before the approval: a plain resume replays it',
    [LAUNCHED, st(1, `plan:${S}`), ok(1, planR(P1)), st(2, `plan-judge:${S} r1`), ok(2, approveR()), st(3, `implement:${S}`), died(3)],
    S, null, 'a plain resume replays the plan'],
  ['no plan judge approved',
    [LAUNCHED, st(1, `plan:${S}`), died(1), st(2, `plan:${S}`), died(2), st(3, `plan:${S} on-rung`), ok(3, planR(P1)), st(4, `plan-judge:${S} r1`), ok(4, changesR())],
    S, null, 'no plan judge approved'],
  ["an on-rung judge's approval after its dead dispatches", ON_RUNG_JUDGE, S, (run) => seedOf(run), 'round 1'],
  ['a first-pass retry and a gateless changes climb; the r2 plan is seeded', CLIMB, S,
    (run) => seedOf(run, { plan: P2, planRoundsUsed: 2, climbed: true }), 'round 2'],
  ['started lines before their failed lines read the same', CLIMB_INTERLEAVED, S,
    (run) => seedOf(run, { plan: P2, planRoundsUsed: 2, climbed: true }), 'round 2'],
  ['a gates-only bounce: no climb, its non-empty gate strings and the plan it judged are carried',
    [LAUNCHED, st(1, `plan:${S}`), died(1), st(2, `plan:${S}`), died(2), st(3, `plan:${S} on-rung`), ok(3, planR(PG)),
      st(4, `plan-judge:${S} r1`), ok(4, changesR({ gateBounce: [GATE, ' ', 7] })), st(5, `plan-revise:${S} r2`), ok(5, planR(P2)),
      st(6, `plan-judge:${S} r2`), ok(6, approveR())],
    S, (run) => seedOf(run, { plan: P2, planRoundsUsed: 2, bounces: [{ gateBounce: [GATE], judged: PG }] }), 'round 2'],
  ["the incident's two segments: the second re-ran the plan stage and its approval replays", [...SEG1, ...SEG2], S, null,
    'a plain resume replays the plan'],
  ['the incident cut after its first segment: the r3 plan, climbed by the r1 changes', SEG1, S,
    (run) => seedOf(run, { plan: P3T, planRoundsUsed: 3, climbed: true }), 'round 3'],
  ["the unreachable marks of the plan and of its approval are carried",
    ON_RUNG_JUDGE.map((l) => (l.result && l.result.plan === P1 ? ok(1, planR(P1, { unreachable: true })) : l.result && l.result.verdict === 'approve' ? ok(4, approveR({ unreachable: true })) : l)),
    S, (run) => seedOf(run, { unreachable: { plan: true, judge: true } }), 'round 1'],
  ["another task's journal (the slug matched whole, never as a prefix)", ON_RUNG_JUDGE, 'proj-see', null, "another task's journal"],
  ['a line that is not one JSON object', [...ON_RUNG_JUDGE.slice(0, 3), 'not json', ...ON_RUNG_JUDGE.slice(3)], S, null, 'not one JSON object'],
  ['a JSON line that is not an object', [...ON_RUNG_JUDGE.slice(0, 3), '[1]', ...ON_RUNG_JUDGE.slice(3)], S, null, 'not one JSON object'],
]

test("plan-seed.py: the journal's rules, one line of JSON and exit 0 every time", (t) => {
  const T = tmp(t, 'rules')
  RULES.forEach(([what, lines, slug, want, why], i) => {
    const run = `wf_rule-${i}`
    writeJournal(T, run, lines)
    const r = seed(T, ['--run-id', run, '--slug', slug, '--journals-root', T])
    assert.equal(r.rc, 0, `${what}: ${r.err}`)
    assert.ok(r.raw.endsWith('\n') && r.raw.indexOf('\n') === r.raw.length - 1, `${what}: one line: ${r.raw}`)
    assert.deepEqual(r.out.seed, want ? want(run) : null, what)
    assert.ok(r.out.why.includes(why), `${what}: ${r.out.why}`)
  })
  const none = seed(T, ['--run-id', 'wf_none', '--slug', S, '--journals-root', T])
  assert.deepEqual([none.rc, none.out.seed], [0, null], none.err)
  assert.ok(none.out.why.includes('no journal at'), none.out.why)
})

test('plan-seed.py: a bad runId, a relative --journals-root or an empty or multi-line slug is usage, exit 2', (t) => {
  const T = tmp(t, 'usage')
  for (const argv of [
    ['--run-id', 'x', '--slug', S, '--journals-root', T],
    ['--run-id', 'wf_../a', '--slug', S, '--journals-root', T],
    ['--run-id', 'wf_a', '--slug', S, '--journals-root', 'journals'],
    ['--run-id', 'wf_a', '--slug', '', '--journals-root', T],
    ['--run-id', 'wf_a', '--slug', 'a\nb', '--journals-root', T],
  ]) {
    const r = seed(T, argv)
    assert.deepEqual([r.rc, r.raw], [2, ''], `${argv.join(' ')}: ${r.err}`)
    assert.ok(r.err.startsWith('ERROR: plan-seed: usage: '), r.err)
  }
})

test("plan-seed.py: the session's journal root is <sid>/subagents/workflows, never _journal_dir's leaf", (t) => {
  const T = tmp(t, 'root')
  const cfg = path.join(T, 'cfg')
  const sid = 'sess-1'
  const proj = path.join(cfg, 'projects', 'p')
  fs.mkdirSync(proj, { recursive: true })
  fs.writeFileSync(path.join(proj, `${sid}.jsonl`), '')
  writeJournal(path.join(proj, sid, 'subagents', 'workflows'), 'wf_root', ON_RUNG_JUDGE)
  writeJournal(path.join(proj, sid, 'workflows'), 'wf_leaf', ON_RUNG_JUDGE)
  const session = { CLAUDE_CONFIG_DIR: cfg, CLAUDE_CODE_SESSION_ID: sid }
  const hit = seed(T, ['--run-id', 'wf_root', '--slug', S], session)
  assert.equal(hit.rc, 0, hit.err)
  assert.deepEqual(hit.out.seed, seedOf('wf_root'))
  const leaf = seed(T, ['--run-id', 'wf_leaf', '--slug', S], session)
  assert.deepEqual([leaf.rc, leaf.out.seed], [0, null])
  assert.ok(leaf.out.why.includes('no journal at') && leaf.out.why.includes(path.join(sid, 'subagents', 'workflows', 'wf_leaf')), leaf.out.why)
  const noSession = seed(T, ['--run-id', 'wf_root', '--slug', S])
  assert.deepEqual([noSession.rc, noSession.out.seed], [0, null])
  assert.ok(noSession.out.why.startsWith('no journals root: '), noSession.out.why)
})

test('plan-seed.py loads reconcile-rollout.py and writes no bytecode beside it, with no bytecode variable', (t) => {
  const D = tmp(t, 'pyc')
  for (const f of [SEED_PY, RECONCILE_PY]) fs.copyFileSync(f, path.join(D, path.basename(f)))
  const bare = { ...process.env, THREAD_EVENTS_DIR: path.join(D, 'events') }
  for (const k of ['PYTHONDONTWRITEBYTECODE', 'PYTHONPYCACHEPREFIX', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CONFIG_DIR']) delete bare[k]
  const r = spawnSync('python3', [path.join(D, 'plan-seed.py'), '--run-id', 'wf_none', '--slug', S, '--journals-root', D], { encoding: 'utf8', env: bare })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(JSON.parse(r.stdout).seed, null)
  assert.ok(!fs.existsSync(path.join(D, '__pycache__')), 'no __pycache__ beside the scripts')
})

// ---- (3) the engine's planSeed -------------------------------------------------------------------------------------

// The call after a seed: implement builds green and review r1 approves; any other label (a plan-stage one above all)
// is recorded as unknown.
async function build(args) {
  const calls = []
  const unknown = []
  const r = await runTask(args, async (prompt, o) => {
    calls.push({ label: o.label, model: o.model, effort: o.effort })
    if (o.label === `implement:${S}`) return green
    if (o.label === `review:${S} r1`) return approveR()
    unknown.push(o.label)
    return null
  })
  assert.equal(r.error, undefined, String(r.error && r.error.stack))
  assert.deepEqual(unknown, [])
  return { ...r, calls, labels: calls.map((c) => c.label), row: r.result.tasks[0] }
}
const RUN = 'wf_seeded-1'
const PRICER = '/x/skills/_shared/scripts/gated_inputs.py'
const CLIMBED = [{ stage: 'plan', from: 'opus-high', to: 'opus-xhigh' }]
const BUILD = [`implement:${S}`, `review:${S} r1`]

test("engine: a seed replays the plan stage's climb, deciding each bounce with gateBounceOf as planLoop did", async () => {
  const bounce = (g) => [{ gateBounce: [g], judged: PG }]
  // [what, the seed, args over, the row's climbs, the implementer's effort]
  for (const [what, s, over, climbs, effort] of [
    ['no climb and no bounce', seedOf(RUN), {}, [], 'high'],
    ['climbed: true', seedOf(RUN, { climbed: true }), {}, CLIMBED, 'xhigh'],
    ['a bounce for a gate in the plan it judged, with a gatePricer: no climb', seedOf(RUN, { bounces: bounce(GATE) }), { gatePricer: PRICER }, [], 'high'],
    ['the same bounce with no gatePricer: a climb', seedOf(RUN, { bounces: bounce(GATE) }), {}, CLIMBED, 'xhigh'],
    ['a bounce naming a gate the plan it judged lacks: a climb', seedOf(RUN, { bounces: bounce('spend: Y — cap USD 9') }), { gatePricer: PRICER }, CLIMBED, 'xhigh'],
  ]) {
    const r = await build(mkArgs({ planSeed: s }, over))
    assert.deepEqual(r.labels, BUILD, what)
    assert.deepEqual(r.row.climbs, climbs, what)
    assert.equal(r.calls[0].effort, effort, what)
    assert.deepEqual([r.row.status, r.row.plan, r.row.planRoundsUsed], ['review', P1, 1], what)
  }
})

test('engine: the seeded plan is settled as an approval is: its gates, its section and the round budget', async () => {
  const NO_SECTION = 'Planned on: abc\n### Files to modify\n- a.py'
  // [what, task over, the row's status, the dispatches, a part of the diagnosis]
  for (const [what, over, status, labels, diag] of [
    ['an unapproved spend gate stops gate-pending with no dispatch', { planSeed: seedOf(RUN, { plan: PG }) }, 'gate-pending', [], GATE],
    ['the same gate approved goes on to the build', { planSeed: seedOf(RUN, { plan: PG }), approvedGates: [GATE] }, 'review', BUILD, ''],
    ['a plan with no ### Gated inputs is plan-blocked', { planSeed: seedOf(RUN, { plan: NO_SECTION }) }, 'plan-blocked', [], 'parseable "### Gated inputs"'],
    ["a bad maxPlanRounds is the entry guard's plan-blocked", { planSeed: seedOf(RUN), maxPlanRounds: 0 }, 'plan-blocked', [], 'max_plan_rounds = 0'],
  ]) {
    const r = await build(mkArgs(over))
    assert.deepEqual([r.row.status, r.labels], [status, labels], what)
    assert.ok(r.row.blockerDiagnosis.includes(diag), `${what}: ${r.row.blockerDiagnosis}`)
  }
})
