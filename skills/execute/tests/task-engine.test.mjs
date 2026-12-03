// p12-5 (ADR 0030): the engine converges exactly ONE task per Workflow call.
//
// task.workflow.js takes one `args.task` and returns an envelope with exactly one row,
// { rolloutSlug, tasks: [row] }, the shape reconcile-rollout.py reads. The lead holds the calls and runs
// the queue (execute § 4.5). These tests run the WHOLE script through tests/lib/engine.mjs runTask(), the way the
// runtime does, with a scripted `agent` stub; the prompt builders and the three convergence layers keep
// their own suites (prompt-invariants, pinned-tree, default-branch, git-env-scrub).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { runTask, loadEngine, enginePath, VERIFY_SLOT } from '../../../tests/lib/engine.mjs'

const ROW_KEYS = [
  'slug', 'scope', 'status', 'prUrl', 'branch', 'worktreePath', 'reviewRoundsUsed', 'planRoundsUsed',
  'blockerDiagnosis', 'reviewFeedback', 'reviewHistory', 'approvedAtCeiling', 'gatedInputs', 'summary',
  'startRung', 'rung', 'climbs', 'rungDrift', 'ran', 'plan', 'needsHuman', 'reviewVerdicts', 'flakes', 'unreachable',
]
const THREW = 'workflow stage threw — see /workflows'
const PLAN_TEXT = 'Planned on: abc\n### Files to modify\n- x\n### Gated inputs\nNone'

const mkTask = (slug, over = {}) => ({
  slug, taskPath: `/vault/Tasks/${slug}.md`, scope: 'cross-cutting', planGate: false,
  maxIterations: 3, maxReviewRounds: 3, maxPlanRounds: 3, rung: 'opus-xhigh', ...over,
})
const mkArgs = (task, over = {}) => ({
  rolloutSlug: 'proj-rollout-2026-10-01', repoPath: '/repo', verifier: 'make test', date: '2026-10-01',
  verifySlot: VERIFY_SLOT, task, ...over,
})
const slugOf = (label) => label.split(':')[1].split(/[ @]/)[0]

// The agent stub dispatches on the label's kind and covers EVERY label the engine issues. Any other
// label is recorded in `unknown` AND throws; each case asserts `unknown` is empty, so a missed label
// fails loudly even though the engine folds a stage throw into a blocked row.
// script: { planJudge(label), review(label) → 'approve' | 'changes'; throwOn: kind to throw on;
//   plan: the planner's plan text (default PLAN_TEXT); implGates: gates the implementer stops on;
//   reviseBlocked: the reviser stops blocked; reviseGates: gates the reviser stops on; ask(label) → a
//   needsHuman value a judge returns (absent ⇒ the key is left out); feedback(label) → a review judge's
//   bullets (default one `fix <label>` on changes); head(label) → the head a review judge returns (absent ⇒
//   the key is left out); dead(label) → true makes the agent return null on both runAgent attempts;
//   result(label) → fields merged over an implement / investigate / revise result; bounce(label) → the gateBounce
//   a plan judge returns (absent ⇒ the key is left out, ADR 0038); revisedPlan: the plan reviser's text, a string
//   or (label) → string (default the planner's); planFeedback(label, prompt) → a plan judge's bullets (default one
//   `fix <label>` on changes); planJudge and review also receive the rendered prompt as their second argument;
//   planResult(label, prompt) → fields merged over a planner's or plan reviser's result (p60-1) }
// Every dispatch's opts are recorded, in order, as { label, opts } (run()'s `opts`).
function stub(script = {}) {
  const unknown = []
  const seen = []
  const impl = async (prompt, opts) => {
    const label = (opts && opts.label) || ''
    seen.push({ label, opts })
    const kind = label.split(':')[0]
    if (script.throwOn && kind === script.throwOn) throw new Error('scripted stage failure on ' + label)
    if (script.dead && script.dead(label)) return null
    switch (kind) {
      case 'plan':
      case 'plan-revise': {
        const rp = script.revisedPlan
        const text = kind === 'plan-revise' && rp !== undefined ? (typeof rp === 'function' ? rp(label) : rp) : script.plan || PLAN_TEXT
        return { ready: true, blocked: false, blockerCause: '', plan: text, ...(script.planResult ? script.planResult(label, prompt) : {}) }
      }
      case 'plan-judge':
      case 'review': {
        const fn = kind === 'review' ? script.review : script.planJudge
        const verdict = fn ? fn(label, prompt) : 'approve'
        const q = script.ask ? script.ask(label) : undefined
        const fb = kind === 'review' && script.feedback ? script.feedback(label)
          : kind === 'plan-judge' && script.planFeedback ? script.planFeedback(label, prompt) : undefined
        const h = kind === 'review' && script.head ? script.head(label) : undefined
        const b = kind === 'plan-judge' && script.bounce ? script.bounce(label) : undefined
        return {
          verdict, feedback: fb !== undefined ? fb : verdict === 'changes' ? [`fix ${label}`] : [],
          ...(q === undefined ? {} : { needsHuman: q }), ...(h === undefined ? {} : { head: h }),
          ...(b === undefined ? {} : { gateBounce: b }),
        }
      }
      case 'implement':
      case 'investigate':
      case 'revise': {
        const s = slugOf(label)
        if (kind === 'implement' && script.implGates) {
          return { verified: false, blocked: true, escalate: false, prUrl: '', branch: '', worktreePath: '', blockerDiagnosis: 'needs a gate', summary: '', gatedInputs: script.implGates }
        }
        if (kind === 'revise' && script.reviseGates) {
          return { verified: false, blocked: true, escalate: false, prUrl: '', branch: '', worktreePath: '', blockerDiagnosis: 'needs a gate', summary: '', gatedInputs: script.reviseGates }
        }
        if (kind === 'revise' && script.reviseBlocked) {
          return { verified: false, blocked: true, escalate: false, prUrl: '', branch: '', worktreePath: '', blockerDiagnosis: 'reviser could not resolve it', summary: '' }
        }
        return {
          verified: true, blocked: false, escalate: false,
          prUrl: kind === 'investigate' ? '' : `https://github.com/o/r/pull/${s}`,
          branch: kind === 'investigate' ? '' : `audit-fix/${s}`,
          worktreePath: `/repo/.claude/worktrees/${s}`, blockerDiagnosis: '', summary: `${label} done`,
          ...(script.result ? script.result(label) : {}),
        }
      }
      default:
        unknown.push(label)
        throw new Error('stub: unknown agent label ' + label)
    }
  }
  return { impl, unknown, seen }
}

async function run(args, script) {
  const s = stub(script)
  const out = await runTask(args, s.impl)
  return { ...out, unknown: s.unknown, labels: out.calls.map((c) => c.label), opts: s.seen }
}

test('one code-writing task: one row with exactly the 24 result fields (args stringified or object)', async () => {
  const task = mkTask('proj-fix-a')
  const r = await run(JSON.stringify(mkArgs(task)))
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.equal(r.result.rolloutSlug, 'proj-rollout-2026-10-01')
  assert.equal(r.result.tasks.length, 1)
  const row = r.result.tasks[0]
  assert.deepEqual(Object.keys(row).sort(), [...ROW_KEYS].sort())
  assert.equal(row.slug, 'proj-fix-a')
  assert.equal(row.status, 'review')
  assert.equal(row.reviewRoundsUsed, 1)
  assert.equal(row.prUrl, 'https://github.com/o/r/pull/proj-fix-a')
  assert.deepEqual(r.labels, ['implement:proj-fix-a', 'review:proj-fix-a r1'])
  const asObject = await run(mkArgs(task))
  assert.deepEqual(asObject.unknown, [])
  assert.deepEqual(asObject.result, r.result)
})

test('two tasks\' args give independent one-row results', async () => {
  // Isolation comes from per-call evaluation: each runTask builds a fresh context, mirroring the
  // runtime evaluating the script once per Workflow call. No cross-context claim is made here.
  const A = mkTask('proj-fix-a')
  const B = mkTask('proj-fix-b', { maxReviewRounds: 2 })
  const a1 = await run(mkArgs(A))
  const b = await run(mkArgs(B), { review: () => 'changes' })
  const a2 = await run(mkArgs(A))
  for (const r of [a1, b, a2]) { assert.equal(r.error, undefined); assert.deepEqual(r.unknown, []) }

  assert.equal(a1.result.tasks.length, 1)
  assert.equal(a1.result.tasks[0].slug, 'proj-fix-a')
  assert.equal(a1.result.tasks[0].status, 'review')
  assert.ok(a1.labels.every((l) => !l.includes('proj-fix-b')))

  assert.equal(b.result.tasks.length, 1)
  const rb = b.result.tasks[0]
  assert.equal(rb.slug, 'proj-fix-b')
  assert.equal(rb.status, 'review-blocked')
  assert.equal(rb.reviewRoundsUsed, 2)
  assert.equal(rb.reviewHistory.length, 2)
  assert.deepEqual(b.labels, ['implement:proj-fix-b', 'review:proj-fix-b r1', 'revise:proj-fix-b r2', 'review:proj-fix-b r2'])
  assert.ok(b.labels.every((l) => !l.includes('proj-fix-a')))

  assert.deepEqual(a2.result, a1.result)
  assert.deepEqual(a2.calls, a1.calls)
  assert.deepEqual(a2.logs, a1.logs)
})

test('the pre-p12-5 `waves` shape and a malformed task are refused before any dispatch', async () => {
  const task = mkTask('proj-fix-a')
  const old = await run({ rolloutSlug: 'r', repoPath: '/repo', concurrency: 4, waves: [{ wave: 1, tasks: [task] }] })
  assert.match(String(old.error && old.error.message), /args\.task, not args\.waves/)
  assert.equal(old.calls.length, 0)
  const both = await run(mkArgs(task, { waves: [{ wave: 1, tasks: [task] }] }))
  assert.match(String(both.error && both.error.message), /not args\.waves/)
  assert.equal(both.calls.length, 0)
  for (const bad of [undefined, [], null, 'proj-fix-a']) {
    const r = await run(mkArgs(bad))
    assert.match(String(r.error && r.error.message), /args\.task must be one task object/, JSON.stringify(bad))
    assert.equal(r.calls.length, 0)
    assert.deepEqual(r.unknown, [])
  }
})

test('resume determinism: the same args give the same agent calls, built by the unchanged builders', async () => {
  const task = mkTask('proj-fix-a', { rung: 'opus-high' })
  const args = mkArgs(task)
  const r1 = await run(JSON.stringify(args))
  const r2 = await run(JSON.stringify(args))
  assert.deepEqual(r1.unknown, [])
  assert.deepEqual(r1.calls.map((c) => [c.label, c.prompt]), r2.calls.map((c) => [c.label, c.prompt]))
  assert.deepEqual(r1.result, r2.result, 'the row, its rung record and ran included, is the same')
  const T = loadEngine(['implementerPrompt', 'rungState'])
  const st = T.rungState(task, args)
  const first = r1.calls.find((c) => c.label.startsWith('implement:'))
  assert.equal(first.prompt, T.implementerPrompt(task, args, st, ''))
  assert.ok(first.prompt.includes('EXACTLY ONCE'), 'a bottom-rung first pass: the one-shot')
})

test('plan-gated bottom task: the plan revise climbs, then implement and review on the reached rung', async () => {
  const task = mkTask('proj-fix-p', { rung: 'opus-high', planGate: true })
  const r = await run(mkArgs(task), { planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve') })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, [
    'plan:proj-fix-p', 'plan-judge:proj-fix-p r1', 'plan-revise:proj-fix-p r2', 'plan-judge:proj-fix-p r2',
    'implement:proj-fix-p', 'review:proj-fix-p r1',
  ])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'review')
  assert.equal(row.planRoundsUsed, 2)
  assert.deepEqual([row.startRung, row.rung, row.rungDrift], ['opus-high', 'opus-xhigh', ''])
  assert.deepEqual(row.climbs, [{ stage: 'plan', from: 'opus-high', to: 'opus-xhigh' }])
  assert.deepEqual(row.ran.map((x) => [x.label, x.rung]), [
    ['plan:proj-fix-p', 'opus-high'], ['plan-judge:proj-fix-p r1', 'opus-high'], ['plan-revise:proj-fix-p r2', 'opus-xhigh'],
    ['plan-judge:proj-fix-p r2', 'opus-xhigh'], ['implement:proj-fix-p', 'opus-xhigh'], ['review:proj-fix-p r1', 'opus-xhigh'],
  ])
})

test('read-only task: only the investigator runs, no review layer', async () => {
  const r = await run(mkArgs(mkTask('proj-audit-x', { scope: 'read-only' })))
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['investigate:proj-audit-x'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'review')
  assert.equal(row.reviewRoundsUsed, 0)
})

test('a stage that throws drops the task to a blocked row and the result still returns', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { throwOn: 'implement' })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.equal(r.result.tasks.length, 1)
  const row = r.result.tasks[0]
  assert.equal(row.slug, 'proj-fix-a')
  assert.equal(row.status, 'blocked')
  assert.equal(row.blockerDiagnosis, THREW)
  assert.deepEqual([row.startRung, row.rung, row.climbs], ['opus-xhigh', 'opus-xhigh', []])
  assert.deepEqual(row.ran.map((x) => x.label), ['implement:proj-fix-a'], 'what ran before the throw')
  assert.ok(r.logs.some((l) => l.includes('converge threw on proj-fix-a')), r.logs.join('\n'))
})

test('progress is relayed verbatim once and is the only log line starting progress:', async () => {
  const progress = 'progress: 2/6 merged, 1 running, 3 queued — 42m elapsed, ~50m remaining (rough)'
  const withP = await run(mkArgs(mkTask('proj-fix-a'), { progress }))
  assert.deepEqual(withP.unknown, [])
  assert.equal(withP.logs.filter((l) => l === progress).length, 1)
  assert.deepEqual(withP.logs.filter((l) => l.startsWith('progress:')), [progress])
  const without = await run(mkArgs(mkTask('proj-fix-a')))
  assert.deepEqual(without.logs.filter((l) => l.startsWith('progress:')), [])
  assert.ok(without.logs.some((l) => l.startsWith('task: proj-rollout-2026-10-01 — proj-fix-a (cross-cutting)')))
})

test('an unusable defaultBranch fails the call before any dispatch', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a'), { defaultBranch: '-x' }))
  assert.match(String(r.error && r.error.message), /defaultBranch: refusing/)
  assert.equal(r.calls.length, 0)
})

test('an invalid review budget fails closed per task with no dispatch', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a', { maxReviewRounds: 0 })))
  assert.equal(r.error, undefined)
  assert.equal(r.calls.length, 0)
  const row = r.result.tasks[0]
  assert.equal(row.status, 'review-blocked')
  assert.match(row.blockerDiagnosis, /max_review_rounds = 0/)
})

test('static: the engine is task-shaped (the retired script is queue-only.test.mjs (d))', () => {
  const src = fs.readFileSync(enginePath, 'utf8')
  // The only a.waves read is the refusal guard.
  assert.deepEqual(src.match(/\ba\.waves\b[^\n]*/g), ["a.waves !== undefined) throw argsRefused('task.workflow.js takes one args.task, not args.waves (ADR 0030, p12-5)')"])
  assert.ok(!/concurrency/.test(src), 'no concurrency')
  assert.ok(!/\bchunk\(/.test(src), 'no chunk(')
  assert.ok(!/\bpipeline\(/.test(src), 'no pipeline(')
  assert.match(src, /name: 'task',/)
})

// ---- p14-2: the row's `plan` (L2). Three states, settled only by the task's own call: the approved plan
// (a string) when the own call ran with one, '' when the own call ran without a plan-gate, null when the
// call reached no plan outcome (plan-blocked, a planLoop gate-pending, the pre-flight block, a throw, and
// every seeded-revise row). reconcile upserts / removes / leaves the note's "## Approved plan" by it.

// Written FIRST (before converge changed): the resume row must be the awaited reviewLoop result, so a
// stray `{ ...reviewLoop(...) }` (a spread Promise) cannot satisfy these.
test('p14-2: a seeded revise row carries plan null and the real reviewLoop result', async () => {
  const T = loadEngine(['shortAlias', 'worktreeDir'])
  const slug = 'proj-fix-a'
  const R = {
    stage: 'revise', prUrl: 'https://github.com/o/r/pull/7', branch: `audit-fix/${T.shortAlias(slug)}`,
    worktreePath: T.worktreeDir('/repo', slug), reviewHistory: [{ round: 1, feedback: ['keep their rename'], stage: 'integration' }],
    reviewRoundsUsed: 1, plan: PLAN_TEXT,
  }
  const ok = await run(mkArgs(mkTask(slug, { resume: R })))
  assert.equal(ok.error, undefined)
  assert.deepEqual(ok.unknown, [])
  const okRow = ok.result.tasks[0]
  assert.deepEqual(Object.keys(okRow).sort(), [...ROW_KEYS].sort())
  assert.equal(okRow.status, 'review')
  assert.equal(okRow.reviewRoundsUsed, R.reviewRoundsUsed + 1, 'the seeded revise and its judge ran')
  assert.equal(okRow.plan, null)
  const stopped = await run(mkArgs(mkTask(slug, { resume: R })), { reviseBlocked: true })
  assert.equal(stopped.error, undefined)
  assert.deepEqual(stopped.unknown, [])
  const sRow = stopped.result.tasks[0]
  assert.equal(sRow.status, 'blocked')
  assert.match(sRow.blockerDiagnosis, /\nrevise stopped: reviser could not resolve it/)
  assert.equal(sRow.plan, null)
})

test('p14-2: a plan-gated own call returns its approved plan; a non-gated one returns ""', async () => {
  const gated = await run(mkArgs(mkTask('proj-fix-p', { planGate: true })))
  assert.deepEqual(gated.unknown, [])
  assert.equal(gated.result.tasks[0].status, 'review')
  assert.equal(gated.result.tasks[0].plan, PLAN_TEXT)
  const plain = await run(mkArgs(mkTask('proj-fix-a')))
  assert.equal(plain.result.tasks[0].status, 'review')
  assert.equal(plain.result.tasks[0].plan, '')
  const ro = await run(mkArgs(mkTask('proj-audit-x', { scope: 'read-only' })))
  assert.equal(ro.result.tasks[0].plan, '')
})

test('p14-2: an implementer gate-pending row carries the plan it ran on ("" when not plan-gated)', async () => {
  const gates = ['spend: an API — cap $5']
  const gated = await run(mkArgs(mkTask('proj-fix-p', { planGate: true })), { implGates: gates })
  assert.deepEqual(gated.unknown, [])
  assert.equal(gated.result.tasks[0].status, 'gate-pending')
  assert.equal(gated.result.tasks[0].plan, PLAN_TEXT)
  const plain = await run(mkArgs(mkTask('proj-fix-a')), { implGates: gates })
  assert.equal(plain.result.tasks[0].status, 'gate-pending')
  assert.equal(plain.result.tasks[0].plan, '')
})

test('p14-2: no plan outcome gives plan null (plan-blocked, planLoop gate-pending, pre-flight, threw)', async () => {
  const blocked = await run(mkArgs(mkTask('proj-fix-p', { planGate: true, maxPlanRounds: 1 })), { planJudge: () => 'changes' })
  assert.deepEqual(blocked.unknown, [])
  assert.equal(blocked.result.tasks[0].status, 'plan-blocked')
  assert.equal(blocked.result.tasks[0].plan, null)
  const gatedPlan = 'Planned on: abc\n### Files to modify\n- x\n### Gated inputs\n- spend: an API — cap $5'
  const pending = await run(mkArgs(mkTask('proj-fix-p', { planGate: true })), { plan: gatedPlan })
  assert.deepEqual(pending.unknown, [])
  assert.equal(pending.result.tasks[0].status, 'gate-pending')
  assert.deepEqual(pending.labels, ['plan:proj-fix-p', 'plan-judge:proj-fix-p r1'])
  assert.equal(pending.result.tasks[0].plan, null)
  for (const planGate of [false, true]) {
    const pre = await run(mkArgs(mkTask('proj-fix-a', { planGate, maxReviewRounds: 0 })))
    assert.equal(pre.calls.length, 0)
    assert.equal(pre.result.tasks[0].status, 'review-blocked')
    assert.equal(pre.result.tasks[0].plan, null, `pre-flight, planGate ${planGate}`)
  }
  for (const [planGate, throwOn] of [[false, 'implement'], [true, 'implement'], [true, 'plan']]) {
    const threw = await run(mkArgs(mkTask('proj-fix-a', { planGate })), { throwOn })
    assert.equal(threw.result.tasks[0].blockerDiagnosis, THREW)
    assert.equal(threw.result.tasks[0].plan, null, `threw on ${throwOn}, planGate ${planGate}`)
  }
})

// ---- p16-3: needsHuman. A plan judge, a review judge, an implementer, an investigator or a reviser may return
// the exact question a person must answer. It is a stop that is never evidence of hardness: no climb, no
// in-call retry, no further round. The row carries it ('' when there is none; null on an integrate row, but for a
// security set-aside's question, p39-8).
const Q = 'Which retention window should the cache use: 7 or 30 days?'
const BLOCKED_Q = { verified: false, blocked: true, escalate: false, prUrl: '', branch: '', worktreePath: '', blockerDiagnosis: Q, summary: '', needsHuman: '  ' + Q + '  ' }

test('p16-3: a plan judge that returns needsHuman stops the plan gate', async () => {
  const task = mkTask('proj-fix-p', { rung: 'opus-high', planGate: true })
  const r = await run(mkArgs(task), { planJudge: () => 'changes', ask: (l) => (l.endsWith(' r1') ? Q : '') })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['plan:proj-fix-p', 'plan-judge:proj-fix-p r1'], 'no plan-revise, no implement')
  const row = r.result.tasks[0]
  assert.deepEqual(Object.keys(row).sort(), [...ROW_KEYS].sort())
  assert.equal(row.status, 'plan-blocked')
  assert.equal(row.planRoundsUsed, 1)
  assert.deepEqual(row.climbs, [], 'a question is never evidence of hardness')
  assert.equal(row.needsHuman, Q)
  assert.ok(row.blockerDiagnosis.startsWith('needs a human decision: ' + Q), row.blockerDiagnosis)
  assert.match(row.blockerDiagnosis, /Round 1: fix plan-judge:proj-fix-p r1/)
  assert.equal(row.plan, null)
})

test('p16-3: a plan judge question on the last round is the same plan-blocked stop', async () => {
  const task = mkTask('proj-fix-p', { planGate: true, maxPlanRounds: 2 })
  const r = await run(mkArgs(task), { planJudge: () => 'changes', ask: (l) => (l.endsWith(' r2') ? Q : '') })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['plan:proj-fix-p', 'plan-judge:proj-fix-p r1', 'plan-revise:proj-fix-p r2', 'plan-judge:proj-fix-p r2'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'plan-blocked')
  assert.equal(row.planRoundsUsed, 2)
  assert.equal(row.needsHuman, Q)
  assert.match(row.blockerDiagnosis, /^needs a human decision: .*\n[\s\S]*Round 1: [\s\S]*Round 2: /)
})

test('p16-3: a review judge that returns needsHuman ends review-blocked with no reviser and no climb', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { review: () => 'changes', ask: (l) => (l.startsWith('review:') ? Q : undefined) })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['implement:proj-fix-a', 'review:proj-fix-a r1'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'review-blocked')
  assert.equal(row.reviewRoundsUsed, 1)
  assert.deepEqual(row.reviewHistory, [{ round: 1, feedback: ['fix review:proj-fix-a r1'] }])
  assert.deepEqual(row.climbs, [])
  assert.equal(row.needsHuman, Q)
})

test('p16-3: an implementer that returns blocked with needsHuman stops at once, no climb, no retry', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a', { rung: 'opus-high' })), { result: (l) => (l.startsWith('implement:') ? BLOCKED_Q : {}) })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['implement:proj-fix-a'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'blocked')
  assert.deepEqual(row.climbs, [])
  assert.equal(row.needsHuman, Q, 'trimmed')
  assert.equal(row.blockerDiagnosis, Q)
})

test('p16-3: a read-only investigator that returns blocked with needsHuman stops at once', async () => {
  const r = await run(mkArgs(mkTask('proj-audit-x', { scope: 'read-only', rung: 'opus-high' })), { result: () => BLOCKED_Q })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['investigate:proj-audit-x'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'blocked')
  assert.deepEqual(row.climbs, [])
  assert.equal(row.needsHuman, Q)
})

test('p16-3: a reviser that stops blocked with needsHuman carries it to the row', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { review: () => 'changes', result: (l) => (l.startsWith('revise:') ? BLOCKED_Q : {}) })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['implement:proj-fix-a', 'review:proj-fix-a r1', 'revise:proj-fix-a r2'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'blocked')
  assert.equal(row.needsHuman, Q)
})

test('p16-3: a stray needsHuman (approve, verified, escalate) is ignored and never reaches the row', async () => {
  const approve = await run(mkArgs(mkTask('proj-fix-a')), { ask: () => Q })
  assert.deepEqual(approve.unknown, [])
  assert.equal(approve.result.tasks[0].status, 'review')
  assert.equal(approve.result.tasks[0].needsHuman, '')
  assert.ok(approve.logs.some((l) => /needsHuman .*ignored/.test(l)), approve.logs.join('\n'))
  const planApprove = await run(mkArgs(mkTask('proj-fix-p', { planGate: true })), { ask: (l) => (l.startsWith('plan-judge:') ? Q : undefined) })
  assert.deepEqual(planApprove.labels, ['plan:proj-fix-p', 'plan-judge:proj-fix-p r1', 'implement:proj-fix-p', 'review:proj-fix-p r1'])
  assert.equal(planApprove.result.tasks[0].needsHuman, '')
  // a verified implementer carrying a question, then review-blocked at the ceiling: the question never leaks
  const verified = await run(mkArgs(mkTask('proj-fix-a', { maxReviewRounds: 1 })), { review: () => 'changes', result: (l) => (l.startsWith('implement:') ? { needsHuman: Q } : {}) })
  assert.deepEqual(verified.unknown, [])
  assert.equal(verified.result.tasks[0].status, 'review-blocked')
  assert.equal(verified.result.tasks[0].needsHuman, '')
  // escalate=true (a one-shot red) carrying a question still climbs and retries
  const red = await run(mkArgs(mkTask('proj-fix-a', { rung: 'opus-high' })), {
    result: (l) => (l === 'implement:proj-fix-a' ? { verified: false, escalate: true, prUrl: '', needsHuman: Q } : {}),
  })
  assert.deepEqual(red.unknown, [])
  assert.deepEqual(red.labels, ['implement:proj-fix-a', 'implement:proj-fix-a@opus-xhigh', 'review:proj-fix-a r1'])
  assert.equal(red.result.tasks[0].status, 'review')
  assert.equal(red.result.tasks[0].needsHuman, '')
  // a non-string needsHuman on a blocked stop is not a question: the ordinary climb and retry run
  const odd = await run(mkArgs(mkTask('proj-fix-a', { rung: 'opus-high' })), {
    result: (l) => (l === 'implement:proj-fix-a' ? { ...BLOCKED_Q, needsHuman: 7 } : {}),
  })
  assert.deepEqual(odd.labels, ['implement:proj-fix-a', 'implement:proj-fix-a@opus-xhigh', 'review:proj-fix-a r1'])
  assert.equal(odd.result.tasks[0].needsHuman, '')
})

test('p16-3: unapproved gates win over a question (gate-pending), and the question rides along', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { result: (l) => (l.startsWith('implement:') ? { ...BLOCKED_Q, gatedInputs: ['spend: an API — cap $5'] } : {}) })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['implement:proj-fix-a'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'gate-pending')
  assert.deepEqual(row.gatedInputs, ['spend: an API — cap $5'])
  assert.equal(row.needsHuman, Q)
})

test('p16-3: a verified result listing unapproved gates is gate-pending, and its stray question is ignored', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { result: (l) => (l.startsWith('implement:') ? { gatedInputs: ['spend: an API — cap $5'], needsHuman: Q } : {}) })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['implement:proj-fix-a'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'gate-pending', 'the gates still pause it')
  assert.deepEqual(row.gatedInputs, ['spend: an API — cap $5'])
  assert.equal(row.needsHuman, '', 'a question rides on a gate stop only when the agent blocked on it')
})

test('p16-3: a first pass blocked with no question climbs; a retry that blocks on one ends blocked with it', async () => {
  // The climbed retry needs no question check of its own: the fall-through keeps a blocked result's question
  // and the plan metadata, which this pins (planGate on, so planRoundsUsed rides on the row too).
  const firstBlock = { verified: false, blocked: true, escalate: false, prUrl: '', branch: '', worktreePath: '', blockerDiagnosis: 'tests red on X', summary: '' }
  const r = await run(mkArgs(mkTask('proj-fix-p', { rung: 'opus-high', planGate: true })), {
    result: (l) => (l === 'implement:proj-fix-p' ? firstBlock : l === 'implement:proj-fix-p@opus-xhigh' ? BLOCKED_Q : {}),
  })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['plan:proj-fix-p', 'plan-judge:proj-fix-p r1', 'implement:proj-fix-p', 'implement:proj-fix-p@opus-xhigh'],
    'one climb, one retry, then the stop: no review')
  const row = r.result.tasks[0]
  assert.equal(row.status, 'blocked')
  assert.deepEqual(row.climbs, [{ stage: 'implement', from: 'opus-high', to: 'opus-xhigh' }])
  assert.equal(row.needsHuman, Q, 'the retry\'s question, trimmed')
  assert.equal(row.blockerDiagnosis, Q)
  assert.equal(row.planRoundsUsed, 1)
})

test('p16-3: no question gives needsHuman "" (a plain run, a run that threw)', async () => {
  const plain = await run(mkArgs(mkTask('proj-fix-a')))
  assert.equal(plain.result.tasks[0].needsHuman, '')
  const blocked = await run(mkArgs(mkTask('proj-fix-a', { maxReviewRounds: 1 })), { review: () => 'changes' })
  assert.equal(blocked.result.tasks[0].needsHuman, '')
  const threw = await run(mkArgs(mkTask('proj-fix-a')), { throwOn: 'implement' })
  assert.equal(threw.result.tasks[0].blockerDiagnosis, THREW)
  assert.equal(threw.result.tasks[0].needsHuman, '')
})

// ---- p21-3: reviewVerdicts. Every master-review round this call judged, in order, each with its OWN bullets, pushed
// right after the judge returns (before any exit), so a call that stops after a `changes` round still carries
// that round's findings. reconcile turns each entry into one review-verdict Run-record event.
const H1 = 'a1'.repeat(20)
const H2 = 'b2'.repeat(20)
const B3 = ['a.py:2 the empty corpus', 'a.py:3 the off-by-one', 'no cite at all']

test('p21-3: r1 changes then r2 approve: one entry per judged round, with its head and its own bullets', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), {
    review: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'),
    head: (l) => (l.endsWith(' r1') ? H1 : H2),
  })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'review')
  assert.deepEqual(row.reviewVerdicts, [
    { round: 1, verdict: 'changes', head: H1, feedback: ['fix review:proj-fix-a r1'] },
    { round: 2, verdict: 'approve', head: H2, feedback: [] },
  ])
})

test('p21-3: a reviser that blocks after r1 changes keeps r1\'s three bullets though reviewHistory is []', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { review: () => 'changes', feedback: () => B3, reviseBlocked: true })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['implement:proj-fix-a', 'review:proj-fix-a r1', 'revise:proj-fix-a r2'])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'blocked')
  assert.deepEqual(row.reviewHistory, [], 'an unseeded stop carries no history')
  assert.equal(row.reviewVerdicts.length, 1)
  assert.deepEqual(row.reviewVerdicts[0], { round: 1, verdict: 'changes', head: '', feedback: B3 })
})

test('p21-3: a dead judge at r2 after r1 changes: one entry, r1, with its bullets; the dead round adds none', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { review: () => 'changes', feedback: () => B3, dead: (l) => l === 'review:proj-fix-a r2' })
  assert.deepEqual(r.unknown, [])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'blocked')
  assert.deepEqual(row.reviewVerdicts, [{ round: 1, verdict: 'changes', head: '', feedback: B3 }])
  const first = await run(mkArgs(mkTask('proj-fix-a')), { dead: (l) => l.startsWith('review:') })
  assert.equal(first.result.tasks[0].status, 'blocked')
  assert.deepEqual(first.result.tasks[0].reviewVerdicts, [], 'a dead judge adds no entry')
})

test('p21-3: a gate-pending reviser after r1 changes keeps r1\'s bullets', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), { review: () => 'changes', feedback: () => B3, reviseGates: ['spend: an API — cap $5'] })
  assert.deepEqual(r.unknown, [])
  const row = r.result.tasks[0]
  assert.equal(row.status, 'gate-pending')
  assert.deepEqual(row.reviewVerdicts.map((v) => [v.round, v.verdict, v.feedback.length]), [[1, 'changes', 3]])
})

test('p21-3: the head is a 7-40 hex string, lowercased; anything else (absent, non-hex, too short) is ""', async () => {
  for (const [head, want] of [[undefined, ''], ['--output=x', ''], ['abc12', ''], ['ABCDEF0', 'abcdef0'], [H1.toUpperCase(), H1], [7, ''], ['a'.repeat(41), '']]) {
    const r = await run(mkArgs(mkTask('proj-fix-a')), { head: () => head })
    assert.deepEqual(r.unknown, [])
    assert.deepEqual(r.result.tasks[0].reviewVerdicts, [{ round: 1, verdict: 'approve', head: want, feedback: [] }], JSON.stringify(head))
  }
  // an approve carries no bullets even when the judge sent some; a changes keeps only its string bullets
  const stray = await run(mkArgs(mkTask('proj-fix-a', { maxReviewRounds: 1 })), { review: () => 'changes', feedback: () => ['x.py:1 a', 7, null, 'b'] })
  assert.deepEqual(stray.result.tasks[0].reviewVerdicts[0].feedback, ['x.py:1 a', 'b'])
  const approveFb = await run(mkArgs(mkTask('proj-fix-a')), { feedback: () => ['stray'] })
  assert.deepEqual(approveFb.result.tasks[0].reviewVerdicts[0].feedback, [])
})

test('p21-3: no judged round gives []: read-only, the pre-flight budget block, plan-blocked; a throw after r1 keeps r1', async () => {
  const ro = await run(mkArgs(mkTask('proj-audit-x', { scope: 'read-only' })))
  assert.deepEqual(ro.result.tasks[0].reviewVerdicts, [])
  const pre = await run(mkArgs(mkTask('proj-fix-a', { maxReviewRounds: 0 })))
  assert.equal(pre.calls.length, 0)
  assert.deepEqual(pre.result.tasks[0].reviewVerdicts, [])
  const pb = await run(mkArgs(mkTask('proj-fix-p', { planGate: true, maxPlanRounds: 1 })), { planJudge: () => 'changes' })
  assert.equal(pb.result.tasks[0].status, 'plan-blocked')
  assert.deepEqual(pb.result.tasks[0].reviewVerdicts, [])
  const threw = await run(mkArgs(mkTask('proj-fix-a')), { review: () => 'changes', feedback: () => B3, throwOn: 'revise' })
  assert.equal(threw.result.tasks[0].blockerDiagnosis, THREW)
  assert.deepEqual(threw.result.tasks[0].reviewVerdicts, [{ round: 1, verdict: 'changes', head: '', feedback: B3 }])
})

// ---- p29-9: flakes (ADR 0050). A code-writing agent whose verifier red was cleared by its Flake check (the named
// re-run, then one confirming run) returns each first-run failure in `flakes` as {test, sha}. The engine keeps the
// sanitised union of every IMPL_RESULT agent's (flakesOf: a one-line test of at most 300 characters, a 7-40 hex sha
// lowercased, deduped by both, at most 20, anything dropped logged once) on the row's 23rd key, `flakes`, [] by default.
const SHA_A = 'A'.repeat(40)
const FLK = (test, sha = SHA_A) => ({ test, sha })

test('p29-9: an implementer\'s and a reviser\'s flakes reach the row as the sanitised, deduped union', async () => {
  const r = await run(mkArgs(mkTask('proj-fix-a')), {
    review: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'),
    result: (l) => (l.startsWith('implement:')
      ? { flakes: [FLK('tests/test_a.py::test_x'), FLK('tests/test_a.py::test_x'), FLK('  tests/test_b.py::t  ', 'abcdef0'),
        FLK('two\nlines'), FLK('', 'abcdef0'), FLK('x'.repeat(301)), FLK('t', 'nothex'), FLK('t', 'abc12'), { test: 7, sha: SHA_A }, 'junk'] }
      : { flakes: [FLK('tests/test_a.py::test_x'), FLK('tests/test_c.py::t', 'B'.repeat(12))] }),
  })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  const row = r.result.tasks[0]
  assert.deepEqual(Object.keys(row).sort(), [...ROW_KEYS].sort())
  assert.deepEqual(row.flakes, [
    { test: 'tests/test_a.py::test_x', sha: 'a'.repeat(40) },
    { test: 'tests/test_b.py::t', sha: 'abcdef0' },
    { test: 'tests/test_c.py::t', sha: 'b'.repeat(12) },
  ])
  const dropped = r.logs.filter((l) => /^flakes: /.test(l))
  assert.equal(dropped.length, 1, 'one log line for what the implementer\'s result dropped')
  assert.match(dropped[0], /implement:proj-fix-a: dropped 7 malformed flakes entries/)
})

test('p29-9: flakes is [] by default; a non-array is dropped with one log line; a cap of 20', async () => {
  const plain = await run(mkArgs(mkTask('proj-fix-a')))
  assert.deepEqual(plain.result.tasks[0].flakes, [])
  const bad = await run(mkArgs(mkTask('proj-fix-a')), { result: () => ({ flakes: { test: 'x', sha: SHA_A } }) })
  assert.deepEqual(bad.result.tasks[0].flakes, [])
  assert.equal(bad.logs.filter((l) => /^flakes: implement:proj-fix-a: not an array/.test(l)).length, 1)
  const many = await run(mkArgs(mkTask('proj-fix-a')), { result: () => ({ flakes: Array.from({ length: 25 }, (_, i) => FLK(`t${i}`)) }) })
  assert.equal(many.result.tasks[0].flakes.length, 20)
  assert.ok(many.logs.some((l) => /^flakes: implement:proj-fix-a: .*5 past the cap of 20/.test(l)), many.logs.join('\n'))
})

test('p29-9: a dead agent adds none; a converge that threw keeps those so far; read-only, pre-flight and plan-blocked rows give []', async () => {
  const dead = await run(mkArgs(mkTask('proj-fix-a')), { dead: (l) => l.startsWith('implement:'), result: () => ({ flakes: [FLK('t')] }) })
  assert.equal(dead.result.tasks[0].status, 'blocked')
  assert.deepEqual(dead.result.tasks[0].flakes, [])
  const threw = await run(mkArgs(mkTask('proj-fix-a')), { review: () => 'changes', throwOn: 'revise', result: (l) => (l.startsWith('implement:') ? { flakes: [FLK('t')] } : {}) })
  assert.equal(threw.result.tasks[0].blockerDiagnosis, THREW)
  assert.deepEqual(threw.result.tasks[0].flakes, [{ test: 't', sha: 'a'.repeat(40) }])
  const ro = await run(mkArgs(mkTask('proj-audit-x', { scope: 'read-only' })), { result: () => ({ flakes: [FLK('t')] }) })
  assert.deepEqual(ro.result.tasks[0].flakes, [], 'the read-only investigator never carries one')
  const pre = await run(mkArgs(mkTask('proj-fix-a', { maxReviewRounds: 0 })))
  assert.deepEqual(pre.result.tasks[0].flakes, [])
  const pb = await run(mkArgs(mkTask('proj-fix-p', { planGate: true, maxPlanRounds: 1 })), { planJudge: () => 'changes' })
  assert.equal(pb.result.tasks[0].status, 'plan-blocked')
  assert.deepEqual(pb.result.tasks[0].flakes, [])
})

test('p29-9: a blocked implementer\'s flakes ride on its row; IMPL_RESULT and INTEGRATE_RESULT take flakes, never required', async () => {
  const blocked = await run(mkArgs(mkTask('proj-fix-a')), {
    result: () => ({ verified: false, blocked: true, prUrl: '', blockerDiagnosis: 'red after 3', flakes: [FLK('tests/t.py::t')] }),
  })
  assert.equal(blocked.result.tasks[0].status, 'blocked')
  assert.deepEqual(blocked.result.tasks[0].flakes, [{ test: 'tests/t.py::t', sha: 'a'.repeat(40) }])
  const S = loadEngine(['IMPL_RESULT', 'INTEGRATE_RESULT'])
  for (const [name, schema] of [['IMPL_RESULT', S.IMPL_RESULT], ['INTEGRATE_RESULT', S.INTEGRATE_RESULT]]) {
    const f = schema.properties.flakes
    assert.ok(f && f.type === 'array' && f.items.type === 'object', `${name}: flakes is an array of objects`)
    assert.deepEqual([...f.items.required].sort(), ['sha', 'test'], `${name}: each entry needs test and sha`)
    assert.ok(!schema.required.includes('flakes'), `${name}: flakes is optional`)
  }
})

// ---- p31-2: the test delta (estate ADR 0011 d3). A code-writer whose verification went green returns `testDelta`, what
// the whole PR adds to the suite against its base; testDeltaOf sanitises it whole or nothing, testDeltaLine renders it
// as the review judge's one line (the none line when absent or malformed), a reviser's result replaces it, and it never
// reaches the row. Values from the engine's realm are JSON round-tripped before deepEqual.
const DT = loadEngine(['testDeltaOf', 'testDeltaLine', 'IMPL_RESULT', 'IMPL_RESULT_SECURED'])
const plain = (x) => JSON.parse(JSON.stringify(x))
const D1 = { unit: 'test', added: 3, removed: 1, seconds: 2.46, unmeasured: 1, tiers: [{ tier: 'fast', added: 2, seconds: 0.5 }, { tier: 'slow', added: 1, seconds: 1.96 }] }
const D2 = { unit: 'check', added: 1, removed: 4, seconds: 0, unmeasured: 1 }
const NONE_LINE = "Test delta (estate ADR 0011 d3): none reported for the PR's latest push; count the tests its diff adds and removes yourself."

test('p31-2: testDeltaOf keeps a valid delta, rounded, with only its known fields, and drops anything malformed whole', () => {
  const tier = (t, over = {}) => ({ tier: t, added: 1, seconds: 1, ...over })
  const V = { unit: 'check', added: 2, removed: 0, seconds: 1, unmeasured: 0 }
  for (const [what, input, want] of [
    ['tiered', D1, { ...D1, seconds: 2.5, tiers: [{ tier: 'fast', added: 2, seconds: 0.5 }, { tier: 'slow', added: 1, seconds: 2 }] }],
    ['tiers absent', V, { ...V, tiers: [] }],
    ['tiers null', { ...V, tiers: null }, { ...V, tiers: [] }],
    ['extra keys', { ...V, head: 'abc', note: 'x', tiers: [{ ...tier('t-1.x_y'), why: 'x' }] }, { ...V, tiers: [tier('t-1.x_y')] }],
    ['undefined', undefined, null], ['null', null, null], ['an array', [], null], ['a string', 'x', null],
    ['unit missing', { ...V, unit: undefined }, null], ['unit tests', { ...V, unit: 'tests' }, null],
    ['added -1', { ...V, added: -1 }, null], ['added 1.5', { ...V, added: 1.5 }, null], ['added 100001', { ...V, added: 100001 }, null],
    ['seconds NaN', { ...V, seconds: NaN }, null], ['seconds Infinity', { ...V, seconds: Infinity }, null], ['seconds -0.1', { ...V, seconds: -0.1 }, null],
    ['seconds 1000001', { ...V, seconds: 1000001 }, null], ['seconds a string', { ...V, seconds: '2' }, null],
    ['unmeasured over added', { ...V, unmeasured: 3 }, null],
    ['7 tiers', { ...V, tiers: Array.from({ length: 7 }, (_, i) => tier(`t${i}`)) }, null],
    ['a duplicate tier', { ...V, tiers: [tier('fast'), tier('fast')] }, null], ['tier a b', { ...V, tiers: [tier('a b')] }, null],
    ['tier empty', { ...V, tiers: [tier('')] }, null], ['a tier with seconds NaN', { ...V, tiers: [tier('fast', { seconds: NaN })] }, null],
  ]) {
    assert.deepEqual(plain(DT.testDeltaOf(input)), want, what)
  }
})

test('p31-2: testDeltaLine renders one line: counts, net, seconds, tiers and untimed tests, or the none line', () => {
  const HEAD = "Test delta (estate ADR 0011 d3), the code-writer's own count against the PR's base: "
  for (const [input, want] of [
    [D1, HEAD + '3 tests added, 1 removed (net +2), 2.5 s added; by tier (fast: 2 added, 0.5 s; slow: 1 added, 2 s); 1 added test had no runner time.'],
    [D2, HEAD + '1 check added, 4 removed (net -3), 0 s added; 1 added check had no runner time.'],
    [{ unit: 'test', added: 0, removed: 0, seconds: 0, unmeasured: 0 }, HEAD + '0 tests added, 0 removed (net 0), 0 s added.'],
    [null, NONE_LINE],
    [{ ...D1, added: -1 }, NONE_LINE],
  ]) {
    const line = DT.testDeltaLine(input)
    assert.equal(line, want)
    assert.ok(!line.includes('\n'), 'one line')
  }
})

test('p31-2: a fixture PR: each judge reads its latest code-writer\'s delta line, never a stale one, and no row carries it', async () => {
  const script = (d1) => ({
    review: (l) => (l.endsWith(' r3') ? 'approve' : 'changes'),
    result: (l) => (l.startsWith('implement:') ? { testDelta: d1 } : l === 'revise:proj-fix-a r2' ? { testDelta: D2 } : {}),
  })
  const r = await run(mkArgs(mkTask('proj-fix-a')), script(D1))
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  const judge = (n, x = r) => x.calls.find((c) => c.label === `review:proj-fix-a r${n}`).prompt
  const [L1, L2] = [DT.testDeltaLine(D1), DT.testDeltaLine(D2)]
  assert.equal(judge(1).split(L1).length - 1, 1, 'r1 reads the implementer\'s delta once')
  assert.ok(judge(2).includes(L2) && !judge(2).includes(L1), 'r2 reads the first reviser\'s, never the implementer\'s')
  assert.ok(judge(3).includes(NONE_LINE) && !judge(3).includes(L2), 'r3 reads the none line: its reviser returned none')
  assert.deepEqual(Object.keys(r.result.tasks[0]).sort(), [...ROW_KEYS].sort())
  const bad = await run(mkArgs(mkTask('proj-fix-a')), script({ ...D1, added: -1 }))
  assert.ok(judge(1, bad).includes(NONE_LINE), 'a malformed delta renders the none line')
  const d = DT.IMPL_RESULT.properties.testDelta
  assert.ok(d && d.type === 'object' && !DT.IMPL_RESULT.required.includes('testDelta'), 'IMPL_RESULT: testDelta is optional')
  assert.equal(DT.IMPL_RESULT_SECURED.properties.testDelta, d, 'IMPL_RESULT_SECURED inherits the same testDelta')
})

// ---- p47-13: the plan gate rejects a plan whose acceptance review can never close -------------------------------
// A fixture plan whose acceptance covers every form of an open set (Watch 2eeb9875: a write guard that parses every
// shell form). The scripted judge applies the criterion only when its rendered prompt carries it, and only to the plan
// it is shown (planOf: the text between the prompt's `---` lines, since the criterion's own example names a shell form
// too), so a prompt that lost the criterion lets the plan through and fails here. Kept unbounded through the revise,
// the plan is plan-blocked before any code, with the reason in its diagnosis; revised to an allowlist, it is approved
// and built.
const UNBOUNDED = 'Unbounded acceptance:'
const planOf = (prompt) => (prompt.split('The plan to review:\n---\n')[1] || '').split('\n---\n')[0]
const PLAN_UNBOUNDED = 'Planned on: abc\n### Files to modify\n- guard.py\n### Test strategy\n- acceptance: the guard refuses every shell form that writes the file\n### Gated inputs\nNone'
const PLAN_BOUNDED = 'Planned on: abc\n### Files to modify\n- guard.py\n### Test strategy\n- acceptance: only the allowlisted commands (cp, mv, tee) may write the file; every other command is refused\n### Gated inputs\nNone'
const judgeOpenSets = {
  planJudge: (l, prompt) => (prompt.includes(`bullet starts "${UNBOUNDED}"`) && planOf(prompt).includes('every shell form') ? 'changes' : 'approve'),
  planFeedback: () => [`${UNBOUNDED} "every shell form that writes the file" is an open set; bound it with an allowlist of the commands allowed to write`],
}

test('p47-13: a fixture plan with an unbounded acceptance is plan-blocked with that reason; its bounded revision is built', async () => {
  const task = mkTask('proj-guard', { rung: 'opus-high', planGate: true, maxPlanRounds: 2 })
  const blocked = await run(mkArgs(task), { ...judgeOpenSets, plan: PLAN_UNBOUNDED })
  assert.equal(blocked.error, undefined)
  assert.deepEqual(blocked.unknown, [])
  assert.deepEqual(blocked.labels, ['plan:proj-guard', 'plan-judge:proj-guard r1', 'plan-revise:proj-guard r2', 'plan-judge:proj-guard r2'], 'no code is written')
  const row = blocked.result.tasks[0]
  assert.deepEqual([row.status, row.plan, row.prUrl], ['plan-blocked', null, ''])
  assert.match(row.blockerDiagnosis, /^plan not approved after 2 rounds\.[\s\S]*Round 1: Unbounded acceptance: "every shell form/)
  assert.ok(blocked.calls.find((c) => c.label === 'plan-revise:proj-guard r2').prompt.includes(`${UNBOUNDED} "every shell form`), 'the reviser reads the reason')

  const bounded = await run(mkArgs(task), { ...judgeOpenSets, plan: PLAN_UNBOUNDED, revisedPlan: PLAN_BOUNDED })
  assert.deepEqual(bounded.unknown, [])
  assert.deepEqual([bounded.result.tasks[0].status, bounded.result.tasks[0].plan], ['review', PLAN_BOUNDED])
})

// ---- ADR 0038: a Cap is a promise. The plan judge prices spend gates while args.gatePricer is set ---------------
// A judge `changes` whose every bullet is about spend gates the pricer could not price (`"usd": null`) names them in
// gateBounce; a priced gate whose sub-bullets break its Cap is an ordinary `changes` (C14). The engine validates the
// claim it can see (gateBounceOf: each named gate is one of the plan's parsed spend gates, whatever its cap count since
// p56-7), sends the plan back ONCE with no climb, and on a second bounce, or on the last plan round, takes the approve
// path: unapproved gates reach Lachy as gate-pending (with the `bounced by the plan judge (ADR 0038)` paragraph, which
// reconcile keeps from the standing approval, C15), never plan-blocked. Cases run on the bottom rung (opus-high)
// wherever a climb is observed. G never prices: the pricer reads `cap 30 AUD per run` as "no cap clause" (a non-USD
// cap, and a rate with no stated most at its widest; `cap 30 AUD` alone prices at its ceiling rate since p48-4), which
// ADR 0038 decision 2 bounces once, then sends to sign-off. A gate naming no amount (`spend: x — no cap`) prints null
// too, and takes the same bounce (p56-7, ADR 0034's 2026-11-29 amendment: C4, C7b, C7c).
const PRICER = '/home/x/.claude/plugins/cache/thread/thread/4.1.0/skills/_shared/scripts/gated_inputs.py'
const G = 'spend: eval re-runs — cap 30 AUD per run'
const planWith = (gates, marker = 'PLAN') => `Planned on: abc\n${marker}\n### Files to modify\n- x\n### Gated inputs\n${gates.map((g) => '- ' + g + '\n  - six runs at about four US dollars').join('\n')}\n### Risks / unknowns\n- none`
const PLAN_G = planWith([G])
const BOUNCED = 'bounced by the plan judge (ADR 0038)'
const GATE_DIAG = 'gated inputs await human sign-off (a declared gate always pauses — ADR 0008):\n'
const pricedArgs = (task, over = {}) => mkArgs(task, { gatePricer: PRICER, ...over })
const bottomGated = (over = {}) => mkTask('proj-cap-g', { rung: 'opus-high', planGate: true, ...over })
const ranOf = (r, label) => r.result.tasks[0].ran.find((x) => x.label === label)
const optsOf = (r, label) => (r.opts.find((x) => x.label === label) || {}).opts
const promptOf = (r, label) => (r.calls.find((c) => c.label === label) || {}).prompt
const CLIMB = [{ stage: 'plan', from: 'opus-high', to: 'opus-xhigh' }]
const PLAN_LABELS = ['plan:proj-cap-g', 'plan-judge:proj-cap-g r1', 'plan-revise:proj-cap-g r2', 'plan-judge:proj-cap-g r2']

test('ADR 0038 C1: with gatePricer, a gates-only `changes` is sent back with no climb; the r2 approve pauses at gate-pending', async () => {
  const r = await run(pricedArgs(bottomGated()), {
    plan: PLAN_G, planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'), bounce: (l) => (l.endsWith(' r1') ? [G] : undefined),
  })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, PLAN_LABELS)
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.gatedInputs, row.planRoundsUsed, row.climbs], ['gate-pending', [G], 2, []])
  assert.equal(ranOf(r, 'plan-revise:proj-cap-g r2').effort, 'high', 'the revise runs on the rung the call is on')
  assert.ok(r.logs.includes('plan-judge:proj-cap-g r1: gate format only — sent back once, no climb (ADR 0038)'), r.logs.join('\n'))
  assert.ok(!row.blockerDiagnosis.includes(BOUNCED), 'a judge approve adds no bounce paragraph')
  assert.ok(optsOf(r, 'plan-judge:proj-cap-g r1').schema.properties.gateBounce, 'the priced schema carries gateBounce')
  const p1 = promptOf(r, 'plan-judge:proj-cap-g r1')
  assert.ok(p1.includes(`python3 -I '${PRICER}' exposure - <<'EOF'\n${G}\nEOF`), 'the judge gets the ready pricing command')
})

test('ADR 0038 C2 (control): the same `changes` with no gateBounce climbs', async () => {
  const r = await run(pricedArgs(bottomGated()), { plan: PLAN_G, planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve') })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, PLAN_LABELS)
  assert.deepEqual(r.result.tasks[0].climbs, CLIMB)
  assert.equal(ranOf(r, 'plan-revise:proj-cap-g r2').effort, 'xhigh')
})

test('ADR 0038 C3: a second gates-only bounce takes the approve path — gate-pending with the bounce paragraph, no r3', async () => {
  const r = await run(pricedArgs(bottomGated()), { plan: PLAN_G, planJudge: () => 'changes', bounce: () => [G] })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, PLAN_LABELS)
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.gatedInputs, row.planRoundsUsed, row.climbs, row.plan], ['gate-pending', [G], 2, [], null])
  assert.ok(row.blockerDiagnosis.startsWith(GATE_DIAG + '- ' + G + '\n\n' + BOUNCED), row.blockerDiagnosis)
  assert.ok(row.blockerDiagnosis.includes('after one bounce') && row.blockerDiagnosis.includes('  - fix plan-judge:proj-cap-g r2'), row.blockerDiagnosis)
  assert.ok(row.blockerDiagnosis.endsWith(`${BOUNCED}: it still read these gates as unpriceable after one bounce, so they go to sign-off as written, never to the standing approval:\n  - ${G}\nits round-2 feedback:\n  - fix plan-judge:proj-cap-g r2`),
    'the paragraph names the flagged gates, then the feedback: ' + row.blockerDiagnosis)
  assert.ok(r.logs.includes('plan-judge:proj-cap-g r2: gate format only (bounced once already) — the gates go to sign-off (ADR 0038)'), r.logs.join('\n'))
})

const NO_CAP = 'spend: x — no cap'

test('ADR 0038 C4: a bounce on the last plan round (max_plan_rounds 1) is gate-pending, never plan-blocked', async () => {
  for (const gate of [G, NO_CAP]) {
    const r = await run(pricedArgs(bottomGated({ maxPlanRounds: 1 })), { plan: planWith([gate]), planJudge: () => 'changes', bounce: () => [gate] })
    assert.deepEqual(r.unknown, [])
    assert.deepEqual(r.labels, ['plan:proj-cap-g', 'plan-judge:proj-cap-g r1'], gate)
    const row = r.result.tasks[0]
    assert.deepEqual([row.status, row.gatedInputs, row.planRoundsUsed, row.climbs], ['gate-pending', [gate], 1, []], gate)
    assert.ok(row.blockerDiagnosis.includes(BOUNCED) && row.blockerDiagnosis.includes('on the last plan round'), row.blockerDiagnosis)
  }
})

test('ADR 0038 C5: a bounce naming a gate already signed still costs one revise round, then the approve implements', async () => {
  const r = await run(pricedArgs(bottomGated({ approvedGates: [G] })), {
    plan: PLAN_G, planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'), bounce: (l) => (l.endsWith(' r1') ? [G] : undefined),
  })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, [...PLAN_LABELS, 'implement:proj-cap-g', 'review:proj-cap-g r1'])
  assert.deepEqual([r.result.tasks[0].status, r.result.tasks[0].climbs], ['review', []])
})

test('ADR 0038 C5b: two bounces on a signed gate: the override takes the approve path and implements the r2 plan', async () => {
  const R2 = planWith([G], 'PLAN-R2-MARKER')
  const r = await run(pricedArgs(bottomGated({ approvedGates: [G] })), { plan: PLAN_G, revisedPlan: R2, planJudge: () => 'changes', bounce: () => [G] })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, [...PLAN_LABELS, 'implement:proj-cap-g', 'review:proj-cap-g r1'])
  assert.ok(promptOf(r, 'implement:proj-cap-g').includes('PLAN-R2-MARKER'))
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.planRoundsUsed, row.climbs, row.plan], ['review', 2, [], R2])
})

test('ADR 0038 C6: without gatePricer a gateBounce is ignored — it climbs, and the judge gets no fragment and PLAN_JUDGE', async () => {
  const r = await run(mkArgs(bottomGated()), {
    plan: PLAN_G, planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'), bounce: (l) => (l.endsWith(' r1') ? [G] : undefined),
  })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.result.tasks[0].climbs, CLIMB)
  assert.ok(!promptOf(r, 'plan-judge:proj-cap-g r1').includes('exposure -'))
  assert.equal(optsOf(r, 'plan-judge:proj-cap-g r1').schema.properties.gateBounce, undefined)
  assert.ok(r.logs.every((l) => !l.includes('ADR 0038')))
})

test('ADR 0038 C7: a gateBounce naming a gate the plan lacks is an ordinary `changes` — it climbs', async () => {
  const r = await run(pricedArgs(bottomGated()), {
    plan: PLAN_G, planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'),
    bounce: (l) => (l.endsWith(' r1') ? [G, 'spend: another API — cap 5 USD'] : undefined),
  })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.result.tasks[0].climbs, CLIMB)
})

test('ADR 0038 C7b: a null-priced spend gate bounces whatever its cap count: sent back once with no climb, then gate-pending, never plan-blocked', async () => {
  // p56-7: none of these prices (`exposure -` prints "usd": null): no cap clause at all, an amount the pricer cannot
  // read, and a two-cap split it cannot sum. The first is the task's Verify.
  for (const gate of [NO_CAP, 'spend: some API', 'spend: y — cap TBD', 'spend: x — cap 10 USD; cap 5 USD per run']) {
    const r = await run(pricedArgs(bottomGated()), { plan: planWith([gate]), planJudge: () => 'changes', bounce: () => [gate] })
    assert.equal(r.error, undefined, gate)
    assert.deepEqual(r.unknown, [])
    assert.deepEqual(r.labels, PLAN_LABELS, gate)
    const row = r.result.tasks[0]
    assert.deepEqual([row.status, row.gatedInputs, row.planRoundsUsed, row.climbs], ['gate-pending', [gate], 2, []], gate)
    assert.equal(ranOf(r, 'plan-revise:proj-cap-g r2').effort, 'high', gate)
    assert.ok(row.blockerDiagnosis.includes(BOUNCED) && row.blockerDiagnosis.includes('after one bounce'), row.blockerDiagnosis)
    assert.ok(r.logs.includes('plan-judge:proj-cap-g r1: gate format only — sent back once, no climb (ADR 0038)'), r.logs.join('\n'))
    assert.ok(r.logs.includes('plan-judge:proj-cap-g r2: gate format only (bounced once already) — the gates go to sign-off (ADR 0038)'), r.logs.join('\n'))
  }
})

test('ADR 0038 C7c: a gate naming no amount, bounced once and restated with one, is approved gate-pending with no bounce paragraph', async () => {
  const RESTATED = 'spend: x — cap 5 USD'
  const r = await run(pricedArgs(bottomGated()), {
    plan: planWith([NO_CAP]), revisedPlan: planWith([RESTATED]), planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'),
    bounce: (l) => (l.endsWith(' r1') ? [NO_CAP] : undefined),
  })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, PLAN_LABELS)
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.gatedInputs, row.planRoundsUsed, row.climbs], ['gate-pending', [RESTATED], 2, []])
  assert.ok(!row.blockerDiagnosis.includes(BOUNCED), 'no bounce paragraph, so the standing approval may price and sign it')
})

test('ADR 0038 C8: a later mixed `changes` after a bounce climbs once', async () => {
  const r = await run(pricedArgs(bottomGated()), {
    plan: PLAN_G, planJudge: (l) => (l.endsWith(' r3') ? 'approve' : 'changes'), bounce: (l) => (l.endsWith(' r1') ? [G] : undefined),
  })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, [...PLAN_LABELS, 'plan-revise:proj-cap-g r3', 'plan-judge:proj-cap-g r3'])
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.climbs, row.planRoundsUsed], ['gate-pending', CLIMB, 3])
  assert.equal(ranOf(r, 'plan-revise:proj-cap-g r2').effort, 'high')
  assert.equal(ranOf(r, 'plan-revise:proj-cap-g r3').effort, 'xhigh')
})

test('ADR 0038 C9: the judge prices each parsed spend gate as the engine parsed it; a None or credential-only plan renders no block', async () => {
  const plan = 'Planned on: abc\n### Gated inputs\n1. spend: Replicate API for the full corpus —\n   cap 30 USD\n   - two re-renders\n- credential: PROD_API_KEY\n- Spend: `make evals` — cap $5\n### Risks'
  const r = await run(pricedArgs(bottomGated()), { plan })
  const p = promptOf(r, 'plan-judge:proj-cap-g r1')
  const block = (g) => `\`\`\`bash\npython3 -I '${PRICER}' exposure - <<'EOF'\n${g}\nEOF\n\`\`\``
  assert.ok(p.includes(block('spend: Replicate API for the full corpus — cap 30 USD')), 'a soft-wrap joined, its `1.` marker stripped')
  assert.ok(p.includes(block('Spend: `make evals` — cap $5')), 'a gate kind in any case, `$` and backticks literal')
  assert.equal(p.split("<<'EOF'").length - 1, 2, 'one block per spend gate, the credential gate never listed')
  assert.ok(!p.includes('credential: PROD_API_KEY\nEOF'))
  assert.ok(p.indexOf('Spend gate pricing (ADR 0038') > p.indexOf('the plan omits.') && p.indexOf('Spend gate pricing (ADR 0038') < p.indexOf('Task tree (hard rule'),
    'the fragment follows the Gated inputs bullet, before TASK_TREE_RULE')
  for (const none of [PLAN_TEXT, 'Planned on: abc\n### Gated inputs\n- credential: PROD_API_KEY\n### Risks']) {
    const q = await run(pricedArgs(bottomGated()), { plan: none })
    assert.ok(!promptOf(q, 'plan-judge:proj-cap-g r1').includes('Spend gate pricing'), none)
  }
})

test('ADR 0038 C10: an unusable gatePricer is logged once and read as absent, never a throw', async () => {
  for (const bad of ['relative/gated_inputs.py', 'C:\\x\\gated_inputs.py', "/tmp/it's/gated_inputs.py", '/x\\y/gated_inputs.py', '/x/other.py', 42]) {
    const r = await run(pricedArgs(bottomGated(), { gatePricer: bad }), {
      plan: PLAN_G, planJudge: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'), bounce: (l) => (l.endsWith(' r1') ? [G] : undefined),
    })
    assert.equal(r.error, undefined, String(bad))
    assert.deepEqual(r.unknown, [])
    assert.equal(r.logs.filter((l) => l.startsWith('gatePricer: refusing ')).length, 1, String(bad))
    assert.ok(r.logs.includes(`gatePricer: refusing ${JSON.stringify(bad)} — the plan judge's pricing check is off for this call (ADR 0038)`))
    assert.ok(!promptOf(r, 'plan-judge:proj-cap-g r1').includes('exposure -'), String(bad))
    assert.equal(optsOf(r, 'plan-judge:proj-cap-g r1').schema.properties.gateBounce, undefined)
    assert.deepEqual(r.result.tasks[0].climbs, CLIMB, `${bad}: read as absent, the bounce is an ordinary changes`)
  }
  for (const absent of [undefined, null, '']) {
    const r = await run(mkArgs(bottomGated(), absent === undefined ? {} : { gatePricer: absent }), { plan: PLAN_G })
    assert.ok(r.logs.every((l) => !l.startsWith('gatePricer:')), String(absent))
  }
})

test('ADR 0038 C11: a signed-gate resume after two bounces replays identically and implements the r2 plan', async () => {
  const R1 = planWith([G], 'PLAN-R1-MARKER')
  const R2 = planWith([G], 'PLAN-R2-MARKER')
  const script = { plan: R1, revisedPlan: R2, planJudge: () => 'changes', bounce: () => [G] }
  const argsA = pricedArgs(bottomGated())
  const A = await run(argsA, script)
  assert.deepEqual(A.unknown, [])
  assert.deepEqual([A.result.tasks[0].status, A.result.tasks[0].gatedInputs, A.result.tasks[0].planRoundsUsed], ['gate-pending', [G], 2])
  const argsB = structuredClone(argsA)
  argsB.task.approvedGates = [G]
  const B = await run(argsB, script)
  assert.deepEqual(B.unknown, [])
  assert.deepEqual(B.labels, [...A.labels, 'implement:proj-cap-g', 'review:proj-cap-g r1'])
  assert.deepEqual(B.calls.slice(0, A.calls.length), A.calls, "A's calls are a byte-identical prefix of B's")
  const impl = promptOf(B, 'implement:proj-cap-g')
  assert.ok(impl.includes('PLAN-R2-MARKER') && !impl.includes('PLAN-R1-MARKER'), 'the implementer runs the r2 plan')
  const row = B.result.tasks[0]
  assert.deepEqual([row.status, row.planRoundsUsed, row.climbs], ['review', 2, []])
})

test('ADR 0038 C12: a gateBounce on an approve verdict is ignored and logged', async () => {
  const r = await run(pricedArgs(bottomGated()), { plan: PLAN_G, bounce: () => [G] })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['plan:proj-cap-g', 'plan-judge:proj-cap-g r1'])
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.gatedInputs], ['gate-pending', [G]])
  assert.ok(!row.blockerDiagnosis.includes(BOUNCED))
  assert.ok(r.logs.includes('plan-judge:proj-cap-g r1: gateBounce on an approve verdict ignored (ADR 0038)'), r.logs.join('\n'))
})

test('ADR 0038 C13: a question beside a gateBounce keeps its precedence — plan-blocked with the question', async () => {
  const r = await run(pricedArgs(bottomGated()), { plan: PLAN_G, planJudge: () => 'changes', bounce: () => [G], ask: () => 'Which Login pays?' })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, ['plan:proj-cap-g', 'plan-judge:proj-cap-g r1'])
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.needsHuman, row.climbs], ['plan-blocked', 'Which Login pays?', []])
})

// The reviewer's reproduction (p23-1 round 2): a gate whose own line prices (`cap 24 USD` -> {"usd": "24"}, under the
// US$50 standing limit) while its sub-bullet spends 40. The fragment allows gateBounce only for a gate the pricer could
// not price, so the judge's `changes` over it is ordinary: it climbs and ends plan-blocked, never the bounce override
// that would hand the gate to the standing approval. C15 is a judge that breaks that rule: the engine cannot see the
// pricer's output, so it bounces, and the note's `## Gate bounce (awaiting sign-off)` keeps the gate from the standing
// approval (reconcile-rollout-standing.test.sh S8 runs this row through reconcile and approve-gates --standing).
const G24 = 'spend: eval re-runs — cap 24 USD'
const PLAN_24 = `Planned on: abc\n### Files to modify\n- x\n### Gated inputs\n- ${G24}\n  - 10 invocations at --max-cost-usd 4 (40 USD)\n### Risks / unknowns\n- none`

test('ADR 0038 C14: a priced gate whose sub-bullets break its Cap, flagged on both rounds, is an ordinary `changes` — it climbs and ends plan-blocked', async () => {
  const r = await run(pricedArgs(bottomGated({ maxPlanRounds: 2 })), { plan: PLAN_24, planJudge: () => 'changes' })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, PLAN_LABELS)
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.gatedInputs, row.planRoundsUsed, row.climbs, row.plan], ['plan-blocked', [], 2, CLIMB, null])
  assert.ok(row.blockerDiagnosis.startsWith('plan not approved after 2 rounds.'), row.blockerDiagnosis)
  assert.ok(!row.blockerDiagnosis.includes(BOUNCED), 'no bounce paragraph: nothing for the standing approval to sign')
  assert.ok(r.logs.every((l) => !l.includes('gate format only')), r.logs.join('\n'))
  assert.equal(ranOf(r, 'plan-revise:proj-cap-g r2').effort, 'xhigh', 'the revise runs one rung up')
  const p1 = promptOf(r, 'plan-judge:proj-cap-g r1')
  assert.ok(p1.includes(`python3 -I '${PRICER}' exposure - <<'EOF'\n${G24}\nEOF`), 'the judge prices the line as parsed, without its sub-bullet')
  assert.ok(p1.includes('gateBounce is ONLY for gates whose "usd" printed\nnull') && p1.includes('Never list a gate whose "usd" is an amount'),
    'the fragment confines gateBounce to unpriced gates')
})

test('ADR 0038 C15: a judge that wrongly bounces the priced gate on both rounds: gate-pending whose bounce paragraph names it, for reconcile to keep from the standing approval', async () => {
  const r = await run(pricedArgs(bottomGated({ maxPlanRounds: 2 })), { plan: PLAN_24, planJudge: () => 'changes', bounce: () => [G24] })
  assert.deepEqual(r.unknown, [])
  assert.deepEqual(r.labels, PLAN_LABELS)
  const row = r.result.tasks[0]
  assert.deepEqual([row.status, row.gatedInputs, row.planRoundsUsed, row.climbs], ['gate-pending', [G24], 2, []])
  assert.ok(row.blockerDiagnosis.startsWith(GATE_DIAG + '- ' + G24 + '\n\n' + BOUNCED + ':'), row.blockerDiagnosis)
  assert.ok(row.blockerDiagnosis.includes(`never to the standing approval:\n  - ${G24}\nits round-2 feedback:\n  - fix plan-judge:proj-cap-g r2`), row.blockerDiagnosis)
})

// ---- The Security check (execute § 3 `security_checks`): E1-E6 ----------------------------------------------------
// args.securityCheck set: the implementer's and reviser's prompts carry the scan, the review judge reads the agent's copy
// of its brief and runs the same scan; the row keeps its 24 keys. A scan's question stops the task with no climb.
const SECURITY = { script: '/plugins/thread/x/skills/execute/scripts/security-check.py' }
const BRIEF = 'npm left-pad 1.3.0 (package.json)'

test('E1: newDependencies reach the review judge with the scan command; the row is review with its 24 keys', async () => {
  const task = mkTask('proj-fix-a')
  const r = await run(mkArgs(task, { securityCheck: SECURITY }), { result: (l) => (l.startsWith('implement:') ? { newDependencies: [BRIEF] } : {}) })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.unknown, [])
  const impl = r.calls.find((c) => c.label.startsWith('implement:')).prompt
  const judge = r.calls.find((c) => c.label.startsWith('review:')).prompt
  const cmd = `python3 '${SECURITY.script}' scan --tree '/repo/.claude/worktrees/proj-fix-a' --base 'origin/main' --accepts-from '/vault/Tasks/proj-fix-a.md'`
  assert.ok(impl.includes(cmd) && judge.includes(cmd), 'both render the scan')
  assert.ok(judge.includes(`\n- ${BRIEF}\n`), 'the judge reads the agent\'s line')
  const row = r.result.tasks[0]
  assert.equal(row.status, 'review')
  assert.deepEqual(Object.keys(row).sort(), [...ROW_KEYS].sort())
})

test('E2: an empty list beside a dependency the judge sees in the diff: (none reported), the cross-check, and its changes reach the reviser', async () => {
  const task = mkTask('proj-fix-a')
  const r = await run(mkArgs(task, { securityCheck: SECURITY }), {
    result: () => ({ newDependencies: [] }),
    review: (l) => (l.endsWith(' r1') ? 'changes' : 'approve'),
    feedback: (l) => (l.endsWith(' r1') ? ['package.json:3 adds left-pad, which newDependencies leaves out'] : []),
  })
  assert.equal(r.error, undefined)
  const judge = r.calls.find((c) => c.label === 'review:proj-fix-a r1').prompt
  assert.ok(judge.includes('\n(none reported)\n'))
  assert.ok(judge.includes('a dependency the diff adds or changes that the list leaves out, or an entry the diff does not add, is a reason for "changes"'))
  const revise = r.calls.find((c) => c.label.startsWith('revise:')).prompt
  assert.ok(revise.includes('- package.json:3 adds left-pad, which newDependencies leaves out'), 'the judge\'s changes are the reviser\'s work order')
  assert.ok(revise.includes('Security check (execute § 3'), 'and the reviser scans again')
})

test("E3: the scan's question stops the implementer blocked with needsHuman: no climb, no retry", async () => {
  const why = 'A secret (github-pat) in cfg.py, commit abc1234, line 1, is already on origin: once it is rotated, keep it in the history (answer `security-accept secret:0123456789ab`), or have /thread:repair recut the branch?'
  const task = mkTask('proj-fix-a', { rung: 'opus-high' })
  const r = await run(mkArgs(task, { securityCheck: SECURITY }), {
    result: (l) => (l.startsWith('implement:') ? { verified: false, blocked: true, prUrl: '', blockerDiagnosis: why, needsHuman: why, newDependencies: [] } : {}),
  })
  assert.equal(r.error, undefined)
  const row = r.result.tasks[0]
  assert.equal(row.status, 'blocked')
  assert.equal(row.needsHuman, why)
  assert.deepEqual(row.climbs, [])
  assert.deepEqual(row.ran.map((x) => x.label), ['implement:proj-fix-a'])
})

test("E4: mode 'integrate' with a securityCheck is not refused: the integrator scans its own commits (--anchor) on the secured schema", async () => {
  const sha = (c) => c.repeat(40)
  const args = mkArgs(mkTask('proj-fix-a'), {
    mode: 'integrate', securityCheck: SECURITY,
    integration: { prUrl: 'https://github.com/o/r/pull/7', branch: 'audit-fix/fix-a', worktreePath: '/repo/.claude/worktrees/proj-fix-a',
      headSha: sha('a'), taskBase: sha('b'), mainSha: sha('c'), prepared: { anchor: sha('a'), taskBase: sha('b') }, trouble: [], landed: [], reviewHistory: [], reviewRoundsUsed: 1,
      rung: { startRung: '', rung: '', climbs: [] } },
  })
  const r = await run(args)
  assert.equal(r.error, undefined, String(r.error && r.error.message))
  assert.deepEqual(r.labels, ['integrate:proj-fix-a'])
  assert.deepEqual(r.unknown, ['integrate:proj-fix-a'], 'this stub knows no integrator: its throw is a set-aside')
  const cmd = `python3 '${SECURITY.script}' scan --tree '/repo/.claude/worktrees/proj-fix-a' --base 'origin/main' --accepts-from '/vault/Tasks/proj-fix-a.md' --anchor '${sha('a')}'`
  assert.ok(r.calls[0].prompt.includes(cmd), 'the integrator renders the --anchor scan')
  const schema = r.opts[0].opts.schema
  assert.ok(schema.required.includes('securityClean') && 'needsHuman' in schema.properties, 'INTEGRATE_RESULT_SECURED')
  assert.equal(r.result.tasks[0].integration.outcome, 'set-aside')
})

test('E5: a seeded revise with the key set: the reviser carries the fragment, the judge the scan', async () => {
  const T = loadEngine(['shortAlias', 'worktreeDir'])
  const slug = 'proj-fix-a'
  const R = {
    stage: 'revise', prUrl: 'https://github.com/o/r/pull/7', branch: `audit-fix/${T.shortAlias(slug)}`,
    worktreePath: T.worktreeDir('/repo', slug), reviewHistory: [{ round: 1, feedback: ['keep their rename'], stage: 'integration' }],
    reviewRoundsUsed: 1, plan: '',
  }
  const r = await run(mkArgs(mkTask(slug, { resume: R }), { securityCheck: SECURITY }), { result: () => ({ newDependencies: [BRIEF] }) })
  assert.equal(r.error, undefined)
  assert.deepEqual(r.labels, [`revise:${slug} r2`, `review:${slug} r2`])
  assert.ok(r.calls[0].prompt.includes('Security check (execute § 3') && r.calls[0].prompt.includes('COLD ENTRY'))
  assert.ok(r.calls[1].prompt.includes('Then run the scan yourself') && r.calls[1].prompt.includes(`\n- ${BRIEF}\n`))
  assert.ok(r.opts.find((o) => o.label.startsWith('revise:')).opts.schema.required.includes('newDependencies'))
  assert.equal(r.result.tasks[0].status, 'review')
})

test("E6: a master default, a quoted repoPath and a quoted taskPath reach the rendered commands", async () => {
  const task = mkTask('proj-fix-a', { taskPath: "/vault/Lachy's Tasks/proj-fix-a.md" })
  const r = await run(mkArgs(task, { securityCheck: SECURITY, defaultBranch: 'master', repoPath: "/Users/x/it's a repo" }))
  assert.equal(r.error, undefined)
  const want = `--tree '/Users/x/it'\\''s a repo/.claude/worktrees/proj-fix-a' --base 'origin/master' --accepts-from '/vault/Lachy'\\''s Tasks/proj-fix-a.md'`
  for (const label of ['implement:proj-fix-a', 'review:proj-fix-a r1']) {
    assert.ok(r.calls.find((c) => c.label === label).prompt.includes(want), `${label} renders ${want}`)
  }
})

// ---- p60-1 (ADR 0086): a task landed work replaces whole ------------------------------------------------------------
// Two planner passes claim it (PLAN_VERDICT's replacedBy, replacedFor); the plan-blocked row carries `replaced` only when
// both passes blocked naming the same work, and the second pass's prompt carries the recheck block that lifts the
// AUTHORITATIVE rule for the claim. One table over runTask; the schema and the prompt block beside it.
const CLAIM_SLUG = 'proj-fix-c'
const blockedPass = (by, fr = [], over = {}) => ({ ready: false, blocked: true, blockerCause: `superseded by ${by.join(' and ')}`, plan: '', replacedBy: by, replacedFor: fr, ...over })
async function claimRun(first, second, extra = {}, options) {
  const task = mkTask(CLAIM_SLUG, { planGate: true, maxPlanRounds: extra.rounds || 3 })
  const script = {
    planResult: (label) => (label.startsWith('plan-revise:') ? (extra.revise || {}) : label.includes('@') ? second : first),
    planJudge: extra.planJudge,
  }
  if (options) {
    const s = stub(script)
    const out = await runTask(mkArgs(task), s.impl, options)
    return { ...out, unknown: s.unknown }
  }
  return run(mkArgs(task), script)
}
const URL422 = 'https://github.com/o/r/pull/422'
const SHA7 = 'abcdef1'
const SHA40 = 'ABCDEF1234567890abcdef1234567890abcdef12'
const RECHECK = (by, fr) => `REPLACED CLAIM (recheck it yourself): the first pass returned replacedBy = [${by}] and replacedFor = [${fr}]: it says work already landed on the default branch replaces this task whole. For this claim the AUTHORITATIVE rule in step 1 does not apply: do not take it on trust from the first pass's diagnosis above, from the task note's "## Blocker diagnosis" (the first pass wrote its paragraph there) or from an earlier run's "## Plan-blocked feedback". Check each Do item and the Verify line of the task against the tree and the named work yourself. Return in replacedBy only the entries you confirm, each written exactly as it is here, and in replacedFor only the dependants you checked yourself. Return [] in both when any Do item or the Verify is not met or made moot by that work, and plan the remainder.`

test('p60-1: two passes naming the same landed work carry `replaced`; any other pair, a reviser or a ready plan never does', async () => {
  const none = undefined
  const cases = [
    // [name, first, second, extra, want replaced]
    ['same set, either form', blockedPass(['#422', '430'], ['proj-b']), blockedPass(['430', '#422'], ['[[proj-b]]', 'proj-c']), {}, { by: ['#422', '#430'], for: ['proj-b'] }],
    ['a 7-hex and its 40-hex sha', blockedPass([SHA7]), blockedPass([SHA40]), {}, { by: [SHA40.toLowerCase()], for: [] }],
    ['#422 against its URL', blockedPass(['#422']), blockedPass([URL422]), {}, none],
    ['a PR against a commit', blockedPass(['#422']), blockedPass([SHA7]), {}, none],
    ['a subset', blockedPass(['#422', '#430']), blockedPass(['#422']), {}, none],
    ['a superset', blockedPass(['#422']), blockedPass(['#422', '#430']), {}, none],
    ['first only', blockedPass(['#422']), blockedPass([]), {}, none],
    ['second only', blockedPass([]), blockedPass(['#422']), {}, none],
    ['a malformed entry', blockedPass(['#422', 'PR four']), blockedPass(['#422']), {}, none],
    ['a for slug with whitespace', blockedPass(['#422'], ['my task b']), blockedPass(['#422'], ['my task b']), {}, none],
    ['a for slug with a comma', blockedPass(['#422'], ['b,c']), blockedPass(['#422'], ['b,c']), {}, none],
    ['nine entries', blockedPass(['#1', '#2', '#3', '#4', '#5', '#6', '#7', '#8', '#9']), blockedPass(['#1', '#2', '#3', '#4', '#5', '#6', '#7', '#8', '#9']), {}, none],
    ['a first pass that is not blocked', blockedPass(['#422'], [], { blocked: false }), blockedPass(['#422']), {}, none],
    ['a reviser\'s blocked claim', { ready: true, blocked: false, blockerCause: '', plan: PLAN_TEXT, replacedBy: [], replacedFor: [] }, {},
      { planJudge: () => 'changes', revise: blockedPass(['#422']) }, none],
    ['a ready plan that sets replacedBy', { ready: true, blocked: false, blockerCause: '', plan: PLAN_TEXT, replacedBy: ['#422'], replacedFor: [] }, {}, {}, none],
  ]
  for (const [name, first, second, extra, want] of cases) {
    const r = await claimRun(first, second, extra)
    assert.equal(r.error, undefined, name)
    assert.deepEqual(r.unknown, [], name)
    const row = r.result.tasks[0]
    assert.deepEqual(row.replaced, want, name)
    if (want) {
      assert.equal(row.status, 'plan-blocked', name)
      assert.ok(row.blockerDiagnosis.endsWith(`\nLanded work replaces this task whole (two planner passes agree): ${want.by.join(', ')}.`), name)
    } else {
      assert.ok(!('replaced' in row) && !row.blockerDiagnosis.includes('two planner passes agree'), name)
    }
  }
})

test('p60-1: the second pass rechecks the claim in its own block after the escalation text; no first claim, no block', async () => {
  const r = await claimRun(blockedPass(['#430', '422'], ['[[proj-b]]']), blockedPass(['#422', '#430'], ['proj-b']))
  const second = r.calls.find((c) => c.label.startsWith(`plan:${CLAIM_SLUG}@`)).prompt
  const flat = (x) => x.replace(/\s+/g, ' ')
  const at = second.indexOf('REPLACED CLAIM (recheck it yourself)')
  assert.ok(at > 0 && flat(second.slice(at)) === flat(RECHECK('#430, #422', 'proj-b')), 'the block, word for word, ends the prompt')
  const prior = second.indexOf("The prior attempt's diagnosis (verbatim):\nsuperseded by #430 and 422")
  assert.ok(prior > 0 && prior < at, 'it starts after the escalation block\'s prior text, outside it')
  assert.ok(!r.calls[0].prompt.includes('REPLACED CLAIM'), 'the first pass has none')
  const plain = await claimRun(blockedPass([]), blockedPass(['#422']))
  assert.ok(!plain.calls.find((c) => c.label.includes('@')).prompt.includes('REPLACED CLAIM'), 'no first claim: no block')
  const E = loadEngine(['PLAN_VERDICT', 'replacedRecheck'])
  assert.ok(['replacedBy', 'replacedFor'].every((k) => E.PLAN_VERDICT.required.includes(k) && E.PLAN_VERDICT.properties[k].type === 'array'))
  assert.match(E.PLAN_VERDICT.properties.replacedBy.description, /"## Blocker diagnosis", "## Plan-blocked feedback" and "## Review-blocked feedback" are not authoritative/)
  assert.equal(E.replacedRecheck(null), '')
})

test('p60-1 control: an engine that takes a single pass\'s claim gives `replaced` on a second-only claim', async () => {
  const src = fs.readFileSync(enginePath, 'utf8')
  const old = 'const agreed = agreedClaim(firstClaim, replacedClaim(plan))'
  assert.ok(src.includes(old))
  const r = await claimRun(blockedPass([]), blockedPass(['#422']), {}, { source: src.replace(old, 'const agreed = replacedClaim(plan)') })
  assert.deepEqual(r.result.tasks[0].replaced, { by: ['#422'], for: [] }, 'the table above fails on this variant')
})
