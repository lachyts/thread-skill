// p32-1 (execute § 4.5 *Args refusal*): every refusal the engine makes before any dispatch carries one sentinel,
// `thread:args-refused`, at the head of its message, so the lead tells it from a *Lost call* by a *contains* match even
// when the notification wraps or cuts the text. Such a call dispatched nothing and the same args are refused again, so
// the lead never resumes it: it redoes the launch as a Lead error (p55-3, ADR 0085 d8), a halt only at its bound.
//
// Three parts:
// - the constant and the message shape (loadEngine);
// - a table of refused args, run through the whole script (runTask): each is refused with the sentinel and its own kind
//   head right after it, with no agent() call and no log line, in a line under 400 characters: a refused value is
//   echoed bounded (refusedEcho), so double-encoded args, one string of the whole args JSON, never flood the line the
//   lead prints, and a bad round budget is shown cut the same way (cutEcho) (a control puts each whole echo back);
// - a source check on the entry (from the orchestration marker to the integrate branch's first log line): every refusal
//   head is in it, it holds no plain `throw new Error(` and exactly 17 `throw argsRefused(` (A4: args.securityCheck added
//   one, its shape; p39-8 dropped its refusal on mode 'integrate', where Integration now scans; p46-2 added
//   args.task.arms, its shape, in both modes; p52-1 added args.unreachablePaths, its shape, in both modes; p52-2 added
//   args.task.unreachable, its shape, in both modes; p65-2 added args.task.planSeed: its shape, a seed with no plan gate
//   or with task.resume, and any seed in mode 'integrate'). Its controls swap a late
//   throw back to a plain Error (each must fail both the sentinel and the source check) and cut the end anchor (the
//   source check must fail, never pass on an empty slice).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { runTask, loadEngine, enginePath, VERIFY_SLOT } from '../../../tests/lib/engine.mjs'

const SENTINEL = 'thread:args-refused'
const PREFIX = SENTINEL + ': '
const sha = (c) => c.repeat(40)
const SLUG = 'proj-fix-a'
const PR = 'https://github.com/o/r/pull/7'
const BR = 'audit-fix/fix-a'
const WT = '/repo/.claude/worktrees/proj-fix-a'
const LADDER = { source: 'built-in', rungs: [{ name: 'opus-high', model: 'opus', effort: 'high', judge: 'high', review: 'xhigh' }] }

const mkTask = (over = {}) => ({
  slug: SLUG, taskPath: `/vault/Tasks/${SLUG}.md`, scope: 'cross-cutting', planGate: false,
  maxIterations: 3, maxReviewRounds: 3, maxPlanRounds: 3, ...over,
})
const mkI = (over = {}) => ({
  prUrl: PR, branch: BR, worktreePath: WT, headSha: sha('a'), taskBase: sha('b'), mainSha: sha('c'),
  prepared: { anchor: sha('a'), taskBase: sha('b') }, trouble: [], landed: [],
  reviewHistory: [], reviewRoundsUsed: 1, rung: { startRung: '', rung: '', climbs: [] }, startedAt: '2026-10-01T10:00:00Z', ...over,
})
const mkResume = (over = {}) => ({
  stage: 'revise', prUrl: PR, branch: BR, worktreePath: WT, reviewHistory: [{ round: 1, feedback: ['fix it'] }], reviewRoundsUsed: 1, plan: '', ...over,
})
const taskArgs = (over = {}, taskOver = {}) => ({
  rolloutSlug: 'proj-rollout-2026-10-01', repoPath: '/repo', verifier: 'make test', date: '2026-10-01', ladder: LADDER,
  verifySlot: VERIFY_SLOT, task: mkTask(taskOver), ...over,
})
const integrateArgs = (over = {}, iOver = {}, taskOver = {}) => taskArgs({ mode: 'integrate', integration: mkI(iOver), ...over }, taskOver)
const omit = (o, k) => { const { [k]: _drop, ...rest } = o; return rest }
const LONG_BUDGET = 'r'.repeat(5000)
// args.task.planSeed (p65-2): plan-seed.py's `seed`, as a plan-gated task call's resume carries it.
const SEED = { plan: 'Planned on: abc\n### Gated inputs\nNone', planRoundsUsed: 1, climbed: false, bounces: [], unreachable: { plan: false, judge: false }, from: 'wf_ab12-3' }
const seeded = (over = {}, taskOver = {}) => taskArgs({}, { planGate: true, planSeed: { ...SEED, ...over }, ...taskOver })
// args.securityCheck (execute § 3 `security_checks`): this entry's verify-timeout securityCheck; the path is never run.
const SECURITY = { script: '/plugins/thread/x/skills/execute/scripts/security-check.py' }

// [what, args, the kind head right after the prefix]
const CASES = [
  ['unparsable string args', '{"task": ', 'args: not JSON: '],
  ['undefined args', undefined, 'args must be one object, got undefined'],
  ['null args', null, 'args must be one object, got null'],
  ['a number', 5, 'args must be one object, got number 5'],
  ['an array', [], 'args must be one object, got array []'],
  ["the string 'null'", 'null', 'args must be one object, got null'],
  // Args stringified twice (the lead stringified them, then the tool did): they parse to one string, echoed bounded.
  ['double-encoded args', JSON.stringify(JSON.stringify(taskArgs())), 'args must be one object, got string "{\\"rolloutSlug\\":'],
  ['a bad defaultBranch', taskArgs({ defaultBranch: '-x' }), 'defaultBranch: refusing "-x"'],
  ['the pre-p12-5 waves shape', taskArgs({ waves: [{ wave: 1, tasks: [mkTask()] }] }), 'task.workflow.js takes one args.task, not args.waves'],
  ['an array task', taskArgs({ task: [mkTask()] }), 'args.task must be one task object'],
  ["mode 'merge'", taskArgs({ mode: 'merge' }), 'args.mode: refusing "merge"'],
  ['a malformed ladder', taskArgs({ ladder: 'built-in' }), 'args.ladder: '],
  ...[undefined, 'integrate'].flatMap((mode) => {
    const base = mode ? integrateArgs() : taskArgs()
    const m = mode || 'task'
    return [
      [`verifySlot absent (${m} mode)`, omit(base, 'verifySlot'), 'args.verifySlot: is required'],
      [`verifySlot absent, stringified args (${m} mode)`, JSON.stringify(omit(base, 'verifySlot')), 'args.verifySlot: is required'],
      [`verifySlot null (${m} mode)`, { ...base, verifySlot: null }, 'args.verifySlot: is required'],
      [`verifySlot a bad shape (${m} mode)`, { ...base, verifySlot: { ...VERIFY_SLOT, priority: true } }, 'args.verifySlot: must hold exactly script and slots'],
    ]
  }),
  ['a bad integration', integrateArgs({}, { headSha: 'x' }), 'args.integration: headSha must be a 40-hex commit sha'],
  // p47-11: the anchor is passed by the script, never by the lead. An integration with no `prepared` pair (built by
  // hand) and one whose headSha or taskBase was retyped away from prepare's pair are refused, each naming both shas.
  // Each head stops before the remedy, which names the script: tests/lead-integrate.test.sh C58 reads the whole line.
  ['an integration with no prepared pair', integrateArgs({}, { prepared: undefined }),
    'args.integration: prepared must be { anchor, taskBase } (40-hex), as '],
  ['a prepared pair with a bad anchor', integrateArgs({}, { prepared: { anchor: 'x', taskBase: sha('b') } }), 'args.integration: prepared must be'],
  ['a headSha retyped from the prepared anchor', integrateArgs({}, { headSha: sha('d') }),
    `args.integration: headSha ${sha('d')} is not prepare's anchor ${sha('a')} — pass `],
  ['a taskBase retyped from the prepared taskBase', integrateArgs({}, { taskBase: sha('e') }),
    `args.integration: taskBase ${sha('e')} is not prepare's taskBase ${sha('b')}`],
  // A long string round budget: roundBudgetDiagnosis shows it cut (cutEcho), as refusedEcho cuts, never whole.
  ['a long string maxReviewRounds (integrate mode)', integrateArgs({}, {}, { maxReviewRounds: LONG_BUDGET }),
    "args.integration: invalid round budget: max_review_rounds = 'rrrr"],
  ['integration without integrate mode', taskArgs({ integration: mkI() }), "args.integration: only with args.mode 'integrate'"],
  ['task.resume in integrate mode', integrateArgs({}, {}, { resume: mkResume() }), "args.task.resume: a seeded revise is its own call, never mode 'integrate'"],
  ['a bad task.resume in task mode', taskArgs({}, { resume: mkResume({ stage: 'implement' }) }), "args.task.resume: stage must be 'revise'"],
  // A1: every malformed args.securityCheck, before any dispatch, in both modes (A2, its refusal on mode 'integrate', went with p39-8).
  ['securityCheck a string (A1)', taskArgs({ securityCheck: SECURITY.script }), 'args.securityCheck: must be one object { script }'],
  ['securityCheck an array (A1)', taskArgs({ securityCheck: [SECURITY] }), 'args.securityCheck: must be one object { script }'],
  ['securityCheck with another key (A1)', taskArgs({ securityCheck: { ...SECURITY, slots: 2 } }), 'args.securityCheck: must hold exactly script'],
  ['securityCheck a relative path (A1)', taskArgs({ securityCheck: { script: 'skills/execute/scripts/security-check.py' } }), 'args.securityCheck: script must be the absolute, single-line path of security-check.py'],
  ['securityCheck the wrong basename (A1)', taskArgs({ securityCheck: { script: '/plugins/thread/x/skills/execute/scripts/verify-slot.py' } }), 'args.securityCheck: script must be the absolute, single-line path of security-check.py'],
  ['securityCheck under a bare /skills/ (A1)', taskArgs({ securityCheck: { script: '/skills/execute/scripts/security-check.py' } }), 'args.securityCheck: script "/skills/execute/scripts/security-check.py" sits under a bare /skills/'],
  ['securityCheck on a seeded revise, malformed (A1)', taskArgs({ securityCheck: {} }, { resume: mkResume() }), 'args.securityCheck: must hold exactly script'],
  // p46-2: a malformed args.task.arms, before any dispatch, in both modes. The planner and the lead are never in it.
  ...[undefined, 'integrate'].flatMap((mode) => {
    const at = (arms) => (mode ? integrateArgs({}, {}, { arms }) : taskArgs({}, { arms }))
    const m = mode || 'task'
    return [
      [`task.arms names the planner (${m} mode)`, at({ planner: 'fable' }), 'args.task.arms: unknown role "planner"'],
      [`task.arms names the lead (${m} mode)`, at({ lead: 'fable' }), 'args.task.arms: unknown role "lead"'],
      [`task.arms names an unknown model (${m} mode)`, at({ builder: 'gpt' }), 'args.task.arms: builder: "gpt" is not one of opus, fable, none'],
      [`task.arms an array (${m} mode)`, at(['fable']), 'args.task.arms: must be one object'],
      [`task.arms a string (${m} mode)`, at('maybe'), 'args.task.arms: must be one object'],
    ]
  }),
  // p52-2 (ADR 0081 d2): args.task.unreachable is true, false or left out; anything else, null included, is refused
  // before any dispatch, in both modes.
  ...[undefined, 'integrate'].flatMap((mode) => {
    const at = (unreachable) => (mode ? integrateArgs({}, {}, { unreachable }) : taskArgs({}, { unreachable }))
    const m = mode || 'task'
    return [
      [`task.unreachable a string (${m} mode)`, at('yes'), 'args.task.unreachable: must be true or false, or left out, got "yes"'],
      [`task.unreachable a number (${m} mode)`, at(1), 'args.task.unreachable: must be true or false, or left out, got 1'],
      [`task.unreachable null (${m} mode)`, at(null), 'args.task.unreachable: must be true or false, or left out, got null'],
    ]
  }),
  // p52-1 (ADR 0081 d1): a malformed args.unreachablePaths, before any dispatch, in both modes: a value the operator's
  // unreachable_paths would refuse, and a class no regex can read. A backstop is never read as absent.
  ...[undefined, 'integrate'].flatMap((mode) => {
    const at = (unreachablePaths) => (mode ? integrateArgs({ unreachablePaths }) : taskArgs({ unreachablePaths }))
    const m = mode || 'task'
    return [
      [`unreachablePaths a string (${m} mode)`, at('skills/**'), 'args.unreachablePaths: must be an array of git pathspec globs'],
      [`unreachablePaths over 64 globs (${m} mode)`, at(Array.from({ length: 65 }, (_, i) => `d${i}/**`)), 'args.unreachablePaths: holds 65 globs (at most 64)'],
      [`unreachablePaths an absolute glob (${m} mode)`, at(['/abs']), 'args.unreachablePaths: the glob "/abs" starts with "/"'],
      [`unreachablePaths a directory glob (${m} mode)`, at(['dir/']), 'args.unreachablePaths: the glob "dir/" ends in /'],
      [`unreachablePaths a glob twice (${m} mode)`, at(['a/**', 'a/**']), 'args.unreachablePaths: the glob "a/**" is listed twice'],
      [`unreachablePaths a range out of order (${m} mode)`, at(['[z-a]']), 'args.unreachablePaths: the glob "[z-a]" cannot be read as a glob'],
    ]
  }),
  // p65-2: a malformed args.task.planSeed, a seed on a call that is not plan-gated or on a seeded revise, and any seed in
  // mode 'integrate', before any dispatch. No refusal echoes the plan: a 20,000-character one keeps the line short.
  ['task.planSeed a string', taskArgs({}, { planGate: true, planSeed: 'seed' }), 'args.task.planSeed: must be one object { plan, planRoundsUsed, climbed, bounces, unreachable, from }, got "seed"'],
  ['task.planSeed an array', taskArgs({}, { planGate: true, planSeed: [SEED] }), 'args.task.planSeed: must be one object'],
  ['task.planSeed null', taskArgs({}, { planGate: true, planSeed: null }), 'args.task.planSeed: must be one object { plan, planRoundsUsed, climbed, bounces, unreachable, from }, got null'],
  ['task.planSeed with an empty plan', seeded({ plan: '' }), 'args.task.planSeed: plan must be a non-empty string, got a blank string'],
  ['task.planSeed with a numeric plan', seeded({ plan: 5 }), 'args.task.planSeed: plan must be a non-empty string, got number'],
  ...[0, '1', 1.5].map((v) => [`task.planSeed with planRoundsUsed ${JSON.stringify(v)}`, seeded({ planRoundsUsed: v }), `args.task.planSeed: planRoundsUsed must be an integer >= 1, got ${JSON.stringify(v)}`]),
  ["task.planSeed with climbed 'no'", seeded({ climbed: 'no' }), 'args.task.planSeed: climbed must be true or false, got "no"'],
  ['task.planSeed with bounces not an array', seeded({ bounces: {} }), 'args.task.planSeed: bounces must be an array of at most 8 { gateBounce'],
  ['task.planSeed with a number in a gateBounce', seeded({ bounces: [{ gateBounce: [5], judged: 'p' }] }), 'args.task.planSeed: bounces must be an array of at most 8'],
  ['task.planSeed with unreachable missing judge', seeded({ unreachable: { plan: false } }), 'args.task.planSeed: unreachable must be exactly { plan: true|false, judge: true|false }, got {"plan":false}'],
  ["task.planSeed from 'x'", seeded({ from: 'x' }), 'args.task.planSeed: from must be the Workflow runId the seed was read from'],
  ["task.planSeed from 'wf_../x'", seeded({ from: 'wf_../x' }), 'args.task.planSeed: from must be the Workflow runId the seed was read from'],
  ['task.planSeed with an unknown key', seeded({ prUrl: PR }), 'args.task.planSeed: unknown key "prUrl"'],
  ['task.planSeed on a call with planGate false', taskArgs({}, { planGate: false, planSeed: SEED }), 'args.task.planSeed: only on a plan-gated task call (task.planGate true)'],
  ['task.planSeed with task.resume', seeded({}, { resume: mkResume() }), 'args.task.planSeed: never with task.resume (a seeded revise takes no plan)'],
  ["a valid task.planSeed in mode 'integrate'", integrateArgs({}, {}, { planGate: true, planSeed: SEED }), "args.task.planSeed: only in a task call, never mode 'integrate'"],
  ['task.planSeed with a 20,000-character plan and a bad planRoundsUsed', seeded({ plan: 'p'.repeat(20000), planRoundsUsed: -1 }), 'args.task.planSeed: planRoundsUsed must be an integer >= 1, got -1'],
]

const never = async () => { throw new Error('agent() must not run') }
// [] when a run refused with the sentinel and its head, before any agent() call and any log line; else what failed.
function refusalFails(r, head) {
  const out = []
  const msg = r.error && typeof r.error.message === 'string' ? r.error.message : null
  if (msg === null) out.push('no error')
  else {
    if (!msg.startsWith(PREFIX)) out.push('sentinel')
    else if (!msg.slice(PREFIX.length).startsWith(head)) out.push('head')
  }
  if (r.calls.length !== 0) out.push('dispatched')
  if (r.logs.length !== 0) out.push('logged')
  return out
}

test('the sentinel: ARGS_REFUSED and argsRefused(why)', () => {
  const E = loadEngine(['ARGS_REFUSED', 'argsRefused'])
  assert.equal(E.ARGS_REFUSED, SENTINEL)
  const e = E.argsRefused('args.mode: x')
  assert.equal(e.message, 'thread:args-refused: args.mode: x')
  assert.equal(e.name, 'Error')
})

test('every pre-dispatch refusal carries the sentinel and its head, with no dispatch and no log, in one short line', async () => {
  for (const [what, args, head] of CASES) {
    const r = await runTask(args, never)
    assert.deepEqual(refusalFails(r, head), [], `${what}: ${r.error && String(r.error.message).slice(0, 400)}`)
    assert.ok(r.error.message.length < 400, `${what}: message length ${r.error.message.length}`)
  }
})

const longDoubleEncoded = () => {
  const resume = mkResume({ plan: 'p'.repeat(20000), reviewHistory: [{ round: 1, feedback: ['f'.repeat(20000)] }] })
  return JSON.stringify(JSON.stringify(taskArgs({}, { resume })))
}

// The refused value is echoed bounded (refusedEcho): a double-encoded seeded revise, whose plan and history make the
// args JSON long (one measured run: 50,658 characters), keeps the sentinel, its head and the stringified-twice hint in
// one short line, with no dispatch and no log; a malformed ladder passed as its JSON string is cut the same way.
test('a long refused value is echoed bounded: double-encoded args and a stringified ladder', async () => {
  const long = longDoubleEncoded()
  assert.ok(long.length > 40000, `the fixture is long (${long.length})`)
  const r = await runTask(long, never)
  assert.deepEqual(refusalFails(r, 'args must be one object, got string "{'), [], String(r.error && r.error.message).slice(0, 400))
  assert.ok(r.error.message.length < 400, `message length ${r.error.message.length}`)
  assert.ok(r.error.message.includes('… ('), 'the cut is marked')
  assert.ok(r.error.message.endsWith(' — args JSON-stringified twice: pass one object'), r.error.message.slice(-80))
  const ladder = JSON.stringify({ ...LADDER, rungs: Array.from({ length: 40 }, (_, i) => ({ ...LADDER.rungs[0], name: `rung-${i}` })) })
  const l = await runTask(taskArgs({ ladder }), never)
  assert.deepEqual(refusalFails(l, 'args.ladder: must be one object { source, rungs }, got "'), [], String(l.error && l.error.message).slice(0, 400))
  assert.ok(l.error.message.length < 400, `ladder message length ${l.error.message.length}`)
})

test('refusedEcho: JSON.stringify up to 200 characters, a longer value cut and marked, undefined as its type', () => {
  const { refusedEcho } = loadEngine(['refusedEcho'])
  for (const v of [5, 'merge', null, [], { a: 1 }, 'x'.repeat(198)]) assert.equal(refusedEcho(v), JSON.stringify(v))
  assert.equal(refusedEcho(undefined), 'undefined')
  const s = 'x'.repeat(199)
  assert.equal(refusedEcho(s), `${JSON.stringify(s).slice(0, 200)}… (201 characters)`)
})

test('the valid args of both modes are not refused (the table is not vacuous; A3: securityCheck absent, null or valid, on mode integrate too)', async () => {
  for (const args of [taskArgs(), integrateArgs(), JSON.stringify(taskArgs()), taskArgs({ securityCheck: SECURITY }),
    taskArgs({ securityCheck: null }), integrateArgs({ securityCheck: null }), taskArgs({ securityCheck: SECURITY }, { resume: mkResume() }),
    integrateArgs({ securityCheck: SECURITY }), taskArgs({}, { arms: { 'master-review': 'fable', builder: 'none' } }),
    taskArgs({}, { arms: null }), integrateArgs({}, {}, { arms: { investigator: 'opus' } }),
    taskArgs({ unreachablePaths: ['skills/codex/**'] }), taskArgs({ unreachablePaths: null }), integrateArgs({ unreachablePaths: [] }),
    taskArgs({}, { unreachable: true }), taskArgs({}, { unreachable: false }), integrateArgs({}, {}, { unreachable: true }),
    taskArgs({}, { planGate: true, planSeed: SEED })]) {
    const r = await runTask(args, async () => null)
    assert.ok(!(r.error && String(r.error.message).includes(SENTINEL)), String(r.error && r.error.message))
    assert.ok(r.calls.length > 0 || (r.error === undefined && r.logs.length > 0), 'reached the dispatch')
  }
})

// ---- the source check ------------------------------------------------------------------------------------------

const START = '// ---- Orchestration'
const END = "\nif (mode === 'integrate') {\n  log(`integrate: "
// [needle, how many times the entry's code (full-line comments dropped) must hold it]
const HEADS = [
  ["'args: not JSON: '", 1], ["'args must be one object, got '", 1], ['defaultBranch(a)', 1], ['not args.waves', 1],
  ['args.task must be one task object', 1], ['args.mode: ', 1], ["'args.ladder: '", 1], ["'args.verifySlot: '", 1],
  ['args.integration: ', 2], ['args.task.resume: ', 2], ['args.securityCheck: ', 1], ["'args.task.arms: '", 1],
  ["'args.unreachablePaths: '", 1], ["'args.task.unreachable: '", 1], ["'args.task.planSeed: '", 1],
]
const src = fs.readFileSync(enginePath, 'utf8')

// [] when the entry holds every refusal head, no plain throw and exactly 17 argsRefused throws; else what failed.
function sourceFails(text) {
  const from = text.indexOf(START)
  const to = text.indexOf(END)
  if (from < 0 || to < 0 || from >= to) return [`anchors (from ${from}, to ${to})`]
  const entry = text.slice(from, to).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')
  const out = []
  for (const [needle, n] of HEADS) if (entry.split(needle).length - 1 < n) out.push(`head ${needle}`)
  if (entry.includes('throw new Error(')) out.push('a plain throw')
  const k = entry.split('throw argsRefused(').length - 1
  if (k !== 17) out.push(`${k} argsRefused throws`)
  return out
}

test('source: the entry refuses only through argsRefused, 17 sites, every head inside it (A4)', () => {
  assert.deepEqual(sourceFails(src), [])
})

function swap(text, from, to) {
  assert.ok(text.includes(from), `control setup: ${from} not found`)
  return text.replace(from, to)
}
const caseOf = (what) => CASES.find(([w]) => w === what)

test('control: a late throw (args.task.resume) back on a plain Error fails the sentinel and the source check', async () => {
  const v = swap(src, "throw argsRefused('args.task.resume: ' + bad)", "throw new Error('args.task.resume: ' + bad)")
  const [, args, head] = caseOf('a bad task.resume in task mode')
  const r = await runTask(args, never, { source: v })
  assert.deepEqual(refusalFails(r, head), ['sentinel'])
  assert.deepEqual(sourceFails(v), ['a plain throw', '16 argsRefused throws'])
})

test("control: the else-branch args.integration throw back on a plain Error fails the sentinel and the source check", async () => {
  const v = swap(src, "throw argsRefused(\"args.integration: only with args.mode 'integrate'\")", "throw new Error(\"args.integration: only with args.mode 'integrate'\")")
  const [, args, head] = caseOf('integration without integrate mode')
  const r = await runTask(args, never, { source: v })
  assert.deepEqual(refusalFails(r, head), ['sentinel'])
  assert.deepEqual(sourceFails(v), ['a plain throw', '16 argsRefused throws'])
})

test('control: the top-level refusal echoing the whole value again fails the length bound', async () => {
  const v = swap(src, "' ' + refusedEcho(a)", "' ' + JSON.stringify(a)")
  const r = await runTask(longDoubleEncoded(), never, { source: v })
  assert.deepEqual(refusalFails(r, 'args must be one object, got string "{'), [])
  assert.ok(r.error.message.length > 40000, `unbounded message length ${r.error.message.length}`)
})

test('a long string round budget is cut and marked; control: its whole echo back fails the length bound', async () => {
  const [what, args, head] = caseOf('a long string maxReviewRounds (integrate mode)')
  const r = await runTask(args, never)
  assert.ok(r.error.message.includes(`… (${LONG_BUDGET.length} characters)' (a string)`), `${what}: ${String(r.error.message).slice(0, 400)}`)
  assert.ok(!r.error.message.includes('"'), `${what}: the diagnosis stays quote-free`)
  const v = swap(src, "cutEcho(String(v).replace(/\"/g, ''), ROUND_BUDGET_ECHO)", "String(v).replace(/\"/g, '')")
  const w = await runTask(args, never, { source: v })
  assert.deepEqual(refusalFails(w, head), [])
  assert.ok(w.error.message.length > LONG_BUDGET.length, `unbounded message length ${w.error.message.length}`)
})

test('control: the end anchor cut fails the source check, never an empty slice that passes', () => {
  const v = swap(src, END, "\nif (mode === 'integrate') {\n  log(`integrating: ")
  const f = sourceFails(v)
  assert.equal(f.length, 1)
  assert.match(f[0], /^anchors /)
})
