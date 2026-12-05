// skills/reflect/scripts/reflect.py's weekly reading, part 2 of 4 (p49-3): watch, raised and the Watch reader,
// declines, the suite readings (the Suite budget and CI headroom on the week's median), the Slow tier's return (p54-18:
// span's slowTier over master-runs.jsonl, run against a temp checkout with a copy of the real selector, and the
// slow-return writer), bug, knobs, and knobs end to end (a real span's land[], held[] and revert[], through tune.py
// --auto). tests/lib/reflect-weekly-fixtures.mjs
// holds the fixtures the parts share, and says how each case stays hermetic and what each part pins.
// Reach (tests/fast-tier.map): each part names every script the unsplit file named, so each runs on the changes it
// did: arms.py attention.py gated_inputs.py grades.py land.sh lead-integrate.py ledger.py leg.py reflect.py
// rollout-settings.py run_record.py score.py serial-score.py tune.py vault-note-overlap.py.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { REFLECT, setup, git, reflect, ok, reflectionsFile, tuningsFile, parse, rlines, bytes, sha, listing, emitAll, ids,
  rolloutNote, taskNote, life, byTs, SINCE, UNTIL, W, span, fakeSpan, RID, RULE, SHAPE, watchArgs, bugArgs, KSINCE, KUNTIL,
  saturated, tune, pyOut, setStatus, mastersFile, master, selectorRepo } from './lib/reflect-weekly-fixtures.mjs'

// ---- watch, raised and the Watch reader -----------------------------------------------------------------------------

test('watch: one line naming both rollouts; a rollout outside the span is exit 2; the id is watch_id of the stripped rule and shape', (t) => {
  const h = setup(t)
  const [wid] = ids(h, [['w', RULE, SHAPE]])
  const sp = fakeSpan(h, RID(1), ['a', 'b'])
  const r = ok(h, watchArgs(sp, ['b', '[[a]]'], { rule: `  ${RULE} `, shape: ` ${SHAPE}` }))
  assert.equal(r.stdout, `watched ${wid} (a, b): ${RULE}\n`)
  const [l] = rlines(h)
  assert.deepEqual([l.kind, l.id, l.rule, l.shape, l.rollouts, l.count, l.reflection], ['watch', wid, RULE, SHAPE, ['a', 'b'], 2, RID(1)])
  const out = reflect(h, watchArgs(sp, ['zzz']))
  assert.equal(out.status, 2)
  assert.match(out.stderr, /^reflect: rollout zzz is not in the span \(a, b\)\n$/)
  assert.equal(rlines(h).length, 1)
})

// A grade miss is watched where it ran (p25-4): an in-window grade episode's rollouts are watch's to name, read in the
// span or not (a serial chain dispatched by link, a regraded task's earlier run); an out-of-window episode's are not,
// and bug, which a grade miss never becomes, takes the read rollouts alone.
test('watch: a rollout an in-window grade episode lists is accepted though the span did not read it; bug still refuses it', (t) => {
  const h = setup(t)
  const [wid] = ids(h, [['w', 'readiness-grade.md § The grade', 'a Ready serial chain bounced']])
  const ep = (task, rollouts, inWindow = true) => ({ task, grade: 'Ready', outcome: 'regraded', dispatchedBy: 'link', rollouts, inWindow })
  const sp = fakeSpan(h, RID(1), ['a'], { grades: { episodes: [ep('t1', ['chain-x']), ep('t2', ['old-y'], false)] } })
  const args = (rollouts) => watchArgs(sp, rollouts, { rule: 'readiness-grade.md § The grade', shape: 'a Ready serial chain bounced' })
  const r = ok(h, args(['a', '[[chain-x]]']))
  assert.equal(r.stdout, `watched ${wid} (a, chain-x): readiness-grade.md § The grade\n`)
  assert.deepEqual(rlines(h).map((l) => l.rollouts), [['a', 'chain-x']])
  const out = reflect(h, args(['old-y']))
  assert.equal(out.status, 2, 'an episode outside the window lists nothing watch takes')
  assert.equal(out.stderr, 'reflect: rollout old-y is not in the span (a, chain-x)\n')
  const bug = reflect(h, ['bug', '--span', sp, '--rule', 'readiness-grade.md § The grade', '--shape', 'x', '--slug', 'grade-miss',
    '--title', 'Thread Skill: x', '--why', 'w', '--rollout', 'chain-x', '--tasks-dir', h.tasks])
  assert.equal(bug.status, 2)
  assert.equal(bug.stderr, 'reflect: rollout chain-x is not in the span (a)\n')
  assert.equal(rlines(h).length, 1)
})

test('watch repeat calls: the same set exists; a dropped rollout is exit 2 naming the union; a superset writes one extending line', (t) => {
  const h = setup(t)
  const [wid] = ids(h, [['w', RULE, SHAPE]])
  const sp = fakeSpan(h, RID(1), ['a', 'b', 'c'])
  ok(h, watchArgs(sp, ['a']))
  const same = ok(h, watchArgs(sp, ['a'], { count: 5 }))
  assert.equal(same.stdout, `exists ${wid}\n`, '(i) the same set, another count: nothing written')
  const before = bytes(reflectionsFile(h))
  const drop = reflect(h, watchArgs(sp, ['b']))
  assert.equal(drop.status, 2, '(ii)')
  assert.equal(drop.stderr, `reflect: watch ${wid}: Reflection ${RID(1)}'s line names [a]; this call names [b]; one line per Watch names every rollout: re-run naming [a, b]\n`)
  assert.deepEqual(bytes(reflectionsFile(h)), before, 'byte-identical')
  const ext = ok(h, watchArgs(sp, ['a', 'b']))
  assert.equal(ext.stdout, `extended ${wid}: +b\n`, '(iii)')
  assert.equal(rlines(h).length, 2)
  const wide = reflect(h, watchArgs(sp, ['a', 'c']))
  assert.equal(wide.status, 2, '(iv)')
  assert.match(wide.stderr, /re-run naming \[a, b, c\]\n$/)
  // (iii) continued: the reader gives {a, b}, recurring; decide lists it; close counts one sighting, new
  ok(h, ['decide', '--span', sp, '--tasks-dir', h.tasks, '--now', '2026-09-10T09:00+10:00'])
  const rule = rlines(h).filter((l) => l.kind === 'proposal')
  assert.deepEqual(rule.map((l) => [l.altitude, l.id, l.rollouts]), [['rule', wid, ['a', 'b']]])
  ok(h, ['close', '--span', sp])
  const close = rlines(h).at(-1)
  assert.deepEqual([close.counts.sightings, close.counts.newWatches, close.counts.rules], [1, 1, 1])
})

test('the Watch reader: recurring needs two rollouts in the cycle, not one rollout read in two weeks; raised closes and a later sighting reopens; stale; torn lines', (t) => {
  const h = setup(t)
  const [wid] = ids(h, [['w', RULE, SHAPE]])
  ok(h, watchArgs(fakeSpan(h, RID(1), ['a']), ['a']))
  ok(h, ['close', '--span', fakeSpan(h, RID(1), ['a']), '--model', 'claude-fable-5-2', '--effort', 'high'])
  fs.appendFileSync(reflectionsFile(h), '{"kind": "watch", "id": "torn\n')
  const sp2 = fakeSpan(h, RID(2), ['a'])
  ok(h, watchArgs(sp2, ['a']))
  assert.equal(ok(h, ['decide', '--span', sp2, '--tasks-dir', h.tasks]).stdout, 'no rule proposal or held trade: no decision task\n', 'one rollout in two weeks')
  ok(h, ['close', '--span', sp2])
  // p46-6 (ADR 0079 decision 5): the reflection line records the model and effort it ran on, only when close is told
  assert.deepEqual(rlines(h).filter((l) => l.kind === 'reflection').map((l) => [l.model, l.effort]),
    [['claude-fable-5-2', 'high'], [undefined, undefined]])
  const sp3 = fakeSpan(h, RID(3), ['b'])
  ok(h, watchArgs(sp3, ['b']))
  const span3 = (() => { ok(h, ['decide', '--span', sp3, '--tasks-dir', h.tasks, '--now', '2026-09-10T09:00+10:00']); return rlines(h).filter((l) => l.kind === 'proposal') })()
  assert.deepEqual(span3.map((l) => [l.id, l.rollouts]), [[wid, ['a', 'b']]], 'a and b in one cycle: recurring')
  ok(h, ['raised', '--watch', wid, '--reflection', RID(3)])
  ok(h, ['close', '--span', sp3])
  const sp4 = fakeSpan(h, RID(4), ['c'], { until: '2026-11-30T00:00:00.000Z' })
  ok(h, watchArgs(sp4, ['c']))
  assert.equal(ok(h, ['decide', '--span', sp4, '--tasks-dir', h.tasks]).stdout, 'no rule proposal or held trade: no decision task\n', 'a new cycle starts empty')
  // stale: span's watches[] marks a Watch with no line for 28 days before until (lines written by hand, back-dated)
  const h2 = setup(t)
  const wl = (ts, rid, rollouts) => JSON.stringify({ v: 1, ts, host: 'h', rollout: null, task: null, kind: 'watch', id: wid, rule: RULE, shape: SHAPE, rollouts, count: 1, reflection: rid })
  fs.writeFileSync(reflectionsFile(h2), `${wl('2026-08-01T00:00:00.000Z', RID(1), ['old'])}\n{"torn\n`)
  emitAll(h2, 'demo', byTs(life('x', W(4, '00:00'), W(4, '01:00'), { lane: [W(4, '01:00'), W(4, '01:10')] })))
  rolloutNote(h2, 'demo')
  const s = span(h2)
  const w = s.watches.find((x) => x.id === wid)
  assert.deepEqual([w.open, w.rollouts, w.stale, w.new, w.recurring], [true, ['old'], true, false, false])
})

test('raised: --confirmed and --declined are exclusive; a plain raise of a one-rollout Watch is exit 2; --declined writes via declined', (t) => {
  const h = setup(t)
  const [wid] = ids(h, [['w', RULE, SHAPE]])
  ok(h, watchArgs(fakeSpan(h, RID(1), ['a']), ['a']))
  const both = reflect(h, ['raised', '--watch', wid, '--reflection', RID(1), '--confirmed', '--declined'])
  assert.equal(both.status, 2)
  const plain = reflect(h, ['raised', '--watch', wid, '--reflection', RID(1)])
  assert.equal(plain.status, 2)
  assert.match(plain.stderr, /a plain raise needs two; use --confirmed or --declined/)
  assert.equal(ok(h, ['raised', '--watch', wid, '--reflection', RID(1), '--declined']).stdout, `raised ${wid} (declined)\n`)
  assert.deepEqual(rlines(h).at(-1), { ...rlines(h).at(-1), kind: 'watch-raised', id: wid, reflection: RID(1), via: 'declined' })
  const unknown = reflect(h, ['raised', '--watch', 'deadbeef', '--reflection', RID(1)])
  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /no Watch deadbeef/)
})

// ---- declines (Lachy's no is recorded) -------------------------------------------------------------------------------

test('declines: a no closes the cycle; one later rollout is neither new nor offered nor a rule item; two new rollouts recur again', (t) => {
  const h = setup(t)
  const [wid, other] = ids(h, [['w', RULE, SHAPE], ['w', 'schedule § 3.5', 'a spend gate missed']])
  // R1: W in a and b, decided no
  const sp1 = fakeSpan(h, RID(1), ['a', 'b'])
  ok(h, watchArgs(sp1, ['a', 'b']))
  ok(h, ['decide', '--span', sp1, '--tasks-dir', h.tasks, '--now', '2026-09-10T09:00+10:00'])
  ok(h, ['close', '--span', sp1])
  assert.equal(ok(h, ['raised', '--watch', wid, '--reflection', RID(1), '--declined']).stdout, `raised ${wid} (declined)\n`)
  assert.equal(ok(h, ['raised', '--watch', wid, '--reflection', RID(1), '--declined']).stdout, `exists ${wid}\n`, 'a repeat')
  const yes = reflect(h, ['raised', '--watch', wid, '--reflection', RID(1)])
  assert.equal(yes.status, 2)
  assert.equal(yes.stderr, `reflect: Watch ${wid} was closed by Reflection ${RID(1)} (declined)\n`)
  // R2: W seen again in c only: not new, not a rule item, no task, a quiet week
  const sp2 = fakeSpan(h, RID(2), ['c'])
  ok(h, watchArgs(sp2, ['c']))
  emitAll(h, 'c', byTs(life('x', W(4, '00:00'), W(4, '01:00'), { lane: [W(4, '01:00'), W(4, '01:10')] })))
  rolloutNote(h, 'c')
  const files = listing(h.tasks)
  assert.equal(ok(h, ['decide', '--span', sp2, '--tasks-dir', h.tasks, '--now', '2026-09-17T09:00+10:00']).stdout, 'no rule proposal or held trade: no decision task\n')
  assert.deepEqual(listing(h.tasks), files, 'no file written')
  ok(h, ['close', '--span', sp2])
  const c2 = rlines(h).at(-1)
  assert.deepEqual([c2.counts.rules, c2.counts.newWatches, c2.counts.sightings, c2.quiet], [0, 0, 1, true])
  // R2': with another rule item, W is not a Watch to confirm
  const sp2b = fakeSpan(h, RID(5), ['c', 'd'])
  ok(h, watchArgs(sp2b, ['c']))
  ok(h, watchArgs(sp2b, ['c', 'd'], { rule: 'schedule § 3.5', shape: 'a spend gate missed' }))
  ok(h, ['decide', '--span', sp2b, '--tasks-dir', h.tasks, '--now', '2026-09-17T09:00+10:00'])
  const task = fs.readdirSync(h.tasks).find((f) => f.startsWith('thread-skill-decisions-'))
  const text = fs.readFileSync(path.join(h.tasks, task), 'utf8')
  const sec = text.slice(text.indexOf(`## Reflection ${RID(5)}`))
  assert.ok(sec.includes(`- ${other}: rule schedule § 3.5`), sec)
  assert.ok(!sec.includes(wid), 'a declined Watch is never a Watch to confirm')
  ok(h, ['close', '--span', sp2b])
  // R3: W in d too: the cycle {c, d} recurs, a rule item again
  const sp3 = fakeSpan(h, RID(3), ['d'])
  ok(h, watchArgs(sp3, ['d']))
  ok(h, ['decide', '--span', sp3, '--tasks-dir', h.tasks, '--now', '2026-09-24T09:00+10:00'])
  ok(h, ['close', '--span', sp3])
  const rules = rlines(h).filter((l) => l.kind === 'proposal' && l.reflection === RID(3))
  assert.deepEqual(rules.map((l) => [l.id, l.rollouts]), [[wid, ['c', 'd']]])
  const c3 = rlines(h).at(-1)
  assert.deepEqual([c3.counts.rules, c3.quiet], [1, false])
})

// ---- the suite readings (ADR 0073 d5): the Suite budget and CI headroom, on the week's median ------------------------

const TS_ORIGIN = 'https://github.com/lachyts/thread-skill.git'
let suiteN = 0
// One suite-ended line: a completion suite names no task.
const suiteEnded = (ts, by, seconds, outcome = 'green') => [ts, 'suite-ended', by === 'completion' ? null : 't1',
  { suite: `s-${(++suiteN).toString(16).padStart(16, '0')}`, by, runner: by === 'task' ? 'agent' : 'lead', outcome, seconds }]
// One ci-headroom line (lead-integrate.py ci-headroom's shape).
const ciRow = (ts, job, seconds, { limit = 60, conclusion = 'success', repo = 'lachyts/thread-skill' } = {}) =>
  [ts, 'ci-headroom', 't1', { repo, pr: 7, job, seconds, conclusion, timeoutMinutes: limit, limitSource: 'workflow', runId: 11 }]
const MAC = 'make test (macos-latest)'
const UBU = 'make test (ubuntu-latest)'
// A week of suites and CI jobs, each reader's row planted outside the window too (2026-08-20): absent from every group.
const suiteWeek = () => byTs([
  ...life('t1', W(4, '00:00'), W(4, '01:00'), { lane: [W(4, '01:00'), W(4, '01:10')] }),
  suiteEnded(W(4, '00:30'), 'task', 400), suiteEnded(W(4, '01:05'), 'integration', 200), suiteEnded(W(5, '00:00'), 'race', 260),
  suiteEnded(W(5, '01:00'), 'integration', 9000, 'stopped'),          // no verdict: no time
  suiteEnded(W(6, '00:00'), 'completion', 1500),
  suiteEnded('2026-08-20T00:00:00Z', 'integration', 5000),             // outside: the median would be 330, past 300
  ciRow(W(4, '01:08'), MAC, 2880), ciRow(W(5, '02:00'), MAC, 3000), ciRow(W(6, '02:00'), MAC, 2950),
  ciRow(W(4, '01:08'), UBU, 1800), ciRow(W(5, '02:00'), UBU, 1850), ciRow(W(6, '02:00'), UBU, 3600, { conclusion: 'cancelled' }),
  ciRow('2026-08-20T00:00:00Z', MAC, 10),                              // outside: the median would be 2915
])

test('span: suite reads local suites against the Suite budget and CI jobs against 80 % of their limit, the window\'s rows alone', (t) => {
  const h = setup(t, { origin: TS_ORIGIN })
  emitAll(h, 'suite-a', suiteWeek())
  rolloutNote(h, 'suite-a')
  const s = span(h)
  const at = (ts) => new Date(ts).toISOString()
  assert.deepEqual(s.suite.local.map((g) => [g.repo, g.tier, g.runs, g.medianSeconds, g.budgetSeconds, g.breach, g.first, g.last, g.rollouts]), [
    ['lachyts/thread-skill', 'full', 1, 1500, 1200, true, at(W(6, '00:00')), at(W(6, '00:00')), ['suite-a']],
    ['lachyts/thread-skill', 'integration', 3, 260, 300, false, at(W(4, '00:30')), at(W(5, '00:00')), ['suite-a']],
  ], JSON.stringify(s.suite.local))
  assert.deepEqual(s.suite.ci.map((g) => [g.job, g.runs, g.timed, g.medianSeconds, g.timeoutMinutes, g.share, g.breach, g.cancelled, g.first]), [
    [MAC, 3, 3, 2950, 60, 0.82, true, 0, at(W(4, '01:08'))],
    [UBU, 3, 3, 1850, 60, 0.51, false, 1, at(W(4, '01:08'))],
  ], JSON.stringify(s.suite.ci))
  assert.deepEqual(s.suite.breaches, [
    'lachyts/thread-skill: the full suite\'s week\'s median 1500 s is past its 1200 s Suite budget (1 run(s))',
    `lachyts/thread-skill: ${MAC}'s week's median 2950 s is 82 % of its 60 min limit, past 80 % (3 run(s))`,
  ])
  assert.deepEqual([s.suite.audit.repo, s.suite.audit.due, s.suite.audit.open], ['lachyts/thread-skill', true, null])
  assert.deepEqual(s.suite.budget, { integrationSeconds: 300, fullSeconds: 1200, ciShare: 0.8 })
})

test('span: a median at exactly 80 % of the limit, or within the budget, breaches nothing; another repo\'s breach is reported, never due', (t) => {
  const h = setup(t)   // origin o/r: not Thread Skill's
  emitAll(h, 'suite-o', byTs([...life('t1', W(4, '00:00'), W(4, '01:00')), ciRow(W(4, '01:08'), MAC, 2880, { repo: 'o/r' }),
    ciRow(W(4, '02:00'), UBU, 3500, { repo: 'o/r' }), suiteEnded(W(4, '00:30'), 'integration', 300)]))
  rolloutNote(h, 'suite-o')
  const s = span(h)
  assert.deepEqual(s.suite.ci.map((g) => [g.repo, g.job, g.share, g.breach]), [['o/r', MAC, 0.8, false], ['o/r', UBU, 0.97, true]])
  assert.deepEqual(s.suite.local.map((g) => [g.repo, g.tier, g.breach]), [['o/r', 'integration', false]])
  assert.equal(s.suite.audit.due, false, 'o/r is not Thread Skill\'s repo')
  assert.equal(ok(h, ['suite-audit', '--span', path.join(h.out, 'span.json'), '--tasks-dir', h.tasks]).stdout,
    'no suite budget breach on lachyts/thread-skill: no audit task\n')
  assert.deepEqual(listing(h.tasks).filter((f) => f.endsWith('.md')), ['suite-o.md'], 'no task filed')
})

test('suite-audit: a week whose median crosses 80 % files one audit task; the next week cites it, never filing twice', (t) => {
  const h = setup(t, { origin: TS_ORIGIN })
  emitAll(h, 'suite-a', suiteWeek())
  rolloutNote(h, 'suite-a')
  const s1 = span(h)
  const sp1 = path.join(h.out, 'span-week1.json')
  fs.copyFileSync(path.join(h.out, 'span.json'), sp1)
  const slug = 'thread-skill-suite-audit-2026-09-10'
  assert.equal(ok(h, ['suite-audit', '--span', sp1, '--tasks-dir', h.tasks]).stdout, `filed ${slug}\n`)
  const p = path.join(h.tasks, `${slug}.md`)
  const text = fs.readFileSync(p, 'utf8')
  assert.ok(text.includes(`\nbug_key: ${s1.suite.audit.key}\n`), text)
  assert.ok(text.includes(`${MAC}'s week's median 2950 s is 82 % of its 60 min limit`), 'its why names the breach')
  assert.equal(ok(h, ['suite-audit', '--span', sp1, '--tasks-dir', h.tasks]).stdout, `filed ${slug}\n`, 'a repeat prints the first outcome')
  // the next week: the macOS job is past 80 % again
  emitAll(h, 'suite-a', [ciRow('2026-09-11T00:00:00Z', MAC, 3100), ciRow('2026-09-12T00:00:00Z', MAC, 3050)])
  const s2 = span(h, [], { since: UNTIL, until: '2026-09-17T00:00+10:00' })
  assert.deepEqual(s2.suite.ci.map((g) => [g.job, g.runs, g.breach]), [[MAC, 2, true]], 'last week\'s rows are not this week\'s')
  assert.deepEqual(s2.suite.audit.open, { slug, status: 'open' })
  assert.equal(ok(h, ['suite-audit', '--span', path.join(h.out, 'span.json'), '--tasks-dir', h.tasks]).stdout, `cites ${slug}\n`)
  assert.deepEqual(listing(h.tasks).filter((f) => f.startsWith('thread-skill-suite-audit-')), [`${slug}.md`], 'one audit task')
  assert.equal(fs.readFileSync(p, 'utf8'), text, 'the open audit is untouched')
  const lines = rlines(h).filter((l) => l.kind === 'proposal' && l.id === s1.suite.audit.key)
  assert.deepEqual(lines.map((l) => [l.reflection, l.filed, l.vaultTask]), [[s1.reflection, true, slug], [s2.reflection, false, slug]])
})

// p54-2 (ADR 0084 d3): make test (macos-latest) left Thread Skill's required checks on 2026-11-16 (reflect.py's
// CI_RETIRED). The 2026-09 tests above are the control: a reading before that date still breaches on it and files.
test('span: CI headroom says once that make test (macos-latest) left the required checks, and never flags it from that week on', (t) => {
  const h = setup(t, { origin: TS_ORIGIN })
  const N = (d, hm) => `2026-11-${d}T${hm}:00+11:00`
  const NOW = ['--now', '2026-12-01T00:00+11:00']   // both readings are past: neither until is clamped
  emitAll(h, 'suite-r', byTs([
    ...life('t1', N(11, '09:00'), N(11, '10:00')),
    ciRow(N(11, '10:08'), MAC, 2950), ciRow(N(12, '10:00'), MAC, 2950), ciRow(N(13, '10:00'), MAC, 2950), // 82 %: breached before
    ciRow(N(11, '10:08'), UBU, 1850),
    ciRow(N(12, '11:00'), MAC, 3000, { repo: 'o/r' }),                       // another repo's job: never retired
    ciRow(N('01', '10:00'), MAC, 10),                                        // outside: the median would be 2950 still, runs 4
  ]))
  rolloutNote(h, 'suite-r')
  const a = span(h, NOW, { since: N(10, '00:00'), until: N(17, '00:00') })
  assert.deepEqual(a.suite.ci.map((g) => [g.repo, g.job, g.runs, g.breach, g.retired]), [
    ['lachyts/thread-skill', MAC, 3, false, '2026-11-16'],
    ['lachyts/thread-skill', UBU, 1, false, null],
    ['o/r', MAC, 1, true, null],
  ], JSON.stringify(a.suite.ci))
  assert.deepEqual(a.suite.breaches, [`o/r: ${MAC}'s week's median 3000 s is 83 % of its 60 min limit, past 80 % (1 run(s))`])
  assert.equal(a.suite.audit.due, false, 'a retired job files no audit')
  assert.deepEqual(a.suite.retired, [{ repo: 'lachyts/thread-skill', job: MAC, date: '2026-11-16',
    line: `lachyts/thread-skill: ${MAC} left the required checks on 2026-11-16 (ADR 0084 d3): CI headroom has no series for it from that day, and its rows never breach` }])
  assert.equal(ok(h, ['suite-audit', '--span', path.join(h.out, 'span.json'), '--tasks-dir', h.tasks]).stdout,
    'no suite budget breach on lachyts/thread-skill: no audit task\n')
  // the next week: a stray macOS row (a PR still on the old workflow) is retired and never breaches; nothing is said again
  emitAll(h, 'suite-r', byTs([...life('t2', N(18, '09:00'), N(18, '10:00')), ciRow(N(18, '10:08'), MAC, 3500)]))
  const b = span(h, NOW, { since: N(17, '00:00'), until: N(24, '00:00') })
  assert.deepEqual(b.suite.ci.map((g) => [g.repo, g.job, g.runs, g.breach, g.retired]), [['lachyts/thread-skill', MAC, 1, false, '2026-11-16']])
  assert.deepEqual([b.suite.breaches, b.suite.retired, b.suite.audit.due], [[], [], false])
})

// ---- the Slow tier's return (p54-18, ADR 0084 Decided for you 2): slowTier over master-runs.jsonl, then slow-return --

// The checkout slowTier reads: h.repo, a copy of the real selector, and a map that makes s and k SLOW (c only in a
// comment), a.txt reach s, d.txt reach f alone and e.txt FULL.
const SLOW_MAP = ['SLOW tests/s.test.sh tests/k.test.sh', '# SLOW tests/c.test.sh', 'a.txt tests/s.test.sh', 'd.txt tests/f.test.sh',
  'e.txt FULL', ''].join('\n')
const SLOW_FILES = { 'tests/fast-tier.map': SLOW_MAP, 'tests/s.test.sh': 'echo s\n', 'tests/k.test.sh': 'echo k\n',
  'tests/c.test.sh': 'echo c\n', 'tests/f.test.sh': 'echo f\n', 'a.txt': 'a\n', 'd.txt': 'd\n', 'e.txt': 'e\n' }
const putFiles = (h, files) => {
  for (const [p, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(h.repo, p)), { recursive: true })
    fs.writeFileSync(path.join(h.repo, p), text)
  }
}
// One commit of h.repo's files, then its sha.
function commit(h, files, msg) {
  putFiles(h, files)
  git(h, ['add', '-A'])
  git(h, ['commit', '-qm', msg])
  return git(h, ['rev-parse', 'HEAD'])
}
// G holds the map; each later commit is one break's head: R1 and R3 edit a.txt, R2 tests/k.test.sh, R4 e.txt, R5 d.txt.
function slowRepo(h) {
  selectorRepo(h, SLOW_FILES)
  const G = commit(h, {}, 'G')
  const R1 = commit(h, { 'a.txt': 'a1\n' }, 'R1')
  const R2 = commit(h, { 'tests/k.test.sh': 'echo k2\n' }, 'R2')
  const R3 = commit(h, { 'a.txt': 'a3\n' }, 'R3')
  const R4 = commit(h, { 'e.txt': 'e4\n' }, 'R4')
  const R5 = commit(h, { 'd.txt': 'd5\n' }, 'R5')
  return { G, R1, R2, R3, R4, R5 }
}
// One break: a red master-run line naming `suite` new since `since`, its head `sha`, placed by `at` (its ts in the week).
const brk = (suite, at, since, sha, { runId, r = 'ra', repo = 'o/r', extra = {} } = {}) => master([W(8, '00:00'), r, { repo, sha,
  outcome: 'red', at, runId, attempt: 1, suites: [suite], newSuites: [suite], since, retest: 'rerun', redKind: 'suites', merges: 1,
  prs: [runId], ...extra }])
const SLOW_S = 'tests/s.test.sh'
const SLOW_R = 'skills/execute/tests/reconcile-rollout-auto-retry.test.sh'

test('span: slowTier counts a SLOW suite\'s breaks the PR checks left out (SLOW then, not edited, selected), one per streak, over four weeks by `at`; a break outside them, or whose merges never reached the suite, adds nothing', (t) => {
  const h = setup(t)
  const { G, R1, R2, R3, R4, R5 } = slowRepo(h)
  const S = SLOW_S
  const b1 = brk(S, W(4, '01:00'), G, R1, { runId: 1 })                         // a.txt reaches s: FAST
  const b2 = brk(S, '2026-08-20T14:00:00.000Z', R3, R4, { runId: 2, r: 'rb' })   // 20 days before until; e.txt is FULL
  const b3 = brk(S, '2026-08-11T14:00:00.000Z', R2, R3, { runId: 3 })            // 29 days before until: outside
  const others = [
    brk(S, W(5, '01:00'), R4, R5, { runId: 4 }),                                 // d.txt reaches f alone: a reach escape
    brk('tests/k.test.sh', W(6, '01:00'), R1, R2, { runId: 5 }),                 // the streak edits k itself
    brk('tests/c.test.sh', W(6, '02:00'), G, R1, { runId: 6 }),                  // SLOW only in a comment
    brk(S, W(6, '03:00'), null, R1, { runId: 7 }),                               // no since: no break
    brk(S, W(6, '04:00'), G, R1, { runId: 8, repo: 'o/other' }),                 // another repo's
  ]
  emitAll(h, null, [b1, b2, b3, ...others])
  let s = span(h)
  const st = s.slowTier
  assert.deepEqual([st.since, st.until, st.repo, st.checkout, st.selectorAt, st.unread],
    ['2026-08-12T14:00:00.000Z', '2026-09-09T14:00:00.000Z', 'o/r', h.repo, R5, 0])
  assert.deepEqual(st.breaks.map((b) => [b.suite, b.runId, b.slowThen, b.edited, b.selected, b.selection, b.counts]), [
    [S, 2, true, false, true, 'FULL', true],
    [S, 1, true, false, true, 'FAST', true],
    [S, 4, true, false, false, 'FAST', false],   // without the selection's bound s would read 3
    ['tests/k.test.sh', 5, true, true, null, null, false],
    ['tests/c.test.sh', 6, false, false, null, null, false],
  ], JSON.stringify(st.breaks))
  assert.deepEqual(st.breaks[1], { suite: S, at: new Date(W(4, '01:00')).toISOString(), runId: 1, attempt: 1, sha: R1, since: G,
    prs: [1], prsTotal: null, followup: null, rollout: 'ra', slowThen: true, edited: false, selected: true, selection: 'FAST', counts: true })
  assert.deepEqual(st.suites, [{ suite: 'tests/k.test.sh', reds: 0, slowNow: true, returns: false }, { suite: S, reds: 2, slowNow: true, returns: true }])
  assert.deepEqual(st.returns, [S])
  assert.ok(s.cannotShow.some((c) => c.startsWith('slowTier: a streak in which one PR edited a SLOW suite and another')), JSON.stringify(s.cannotShow))
  assert.ok(s.cannotShow.some((c) => c.startsWith('slowTier: whether a streak\'s merges selected a suite is read with the checkout\'s')))
  assert.ok(!s.flags.some((f) => f.startsWith('slowTier')), JSON.stringify(s.flags))
  const rewrite = (lines) => { fs.rmSync(mastersFile(h)); emitAll(h, null, lines) }
  // without b2, the out-of-window b3 is all that would tip s: one streak
  rewrite([b1, b3, ...others])
  s = span(h)
  assert.deepEqual([s.slowTier.suites.find((g) => g.suite === S), s.slowTier.returns], [{ suite: S, reds: 1, slowNow: true, returns: false }, []])
  // b1 refiled (p54-7 refiles a suite whose fix merged while master stayed red): the same since, the same streak
  rewrite([b1, brk(S, W(7, '01:00'), G, R2, { runId: 9 })])
  s = span(h)
  assert.deepEqual(s.slowTier.breaks.map((b) => [b.runId, b.edited, b.selected, b.counts]), [[1, false, true, true], [9, false, true, true]])
  assert.deepEqual([s.slowTier.suites, s.slowTier.returns], [[{ suite: S, reds: 1, slowNow: true, returns: false }], []])
  // two streaks again, but s left SLOW in the checkout's working map: reported, never returned
  rewrite([b1, b2])
  fs.writeFileSync(path.join(h.repo, 'tests', 'fast-tier.map'), SLOW_MAP.replace('SLOW tests/s.test.sh ', 'SLOW '))
  s = span(h)
  assert.deepEqual([s.slowTier.suites, s.slowTier.returns], [[{ suite: S, reds: 2, slowNow: false, returns: false }], []])
})

test('span: slowTier\'s faults: missing commits or no selector are unread, a checkout that is no work tree or an unreadable file a null block, a cut list a flag; window_flags holds a break to its four weeks', (t) => {
  const h = setup(t)
  putFiles(h, SLOW_FILES)   // the map, and no selector yet
  const G = commit(h, {}, 'G')
  const R1 = commit(h, { 'a.txt': 'a1\n' }, 'R1')
  const S = SLOW_S
  emitAll(h, null, [brk(S, W(4, '01:00'), 'c'.repeat(40), 'b'.repeat(40), { runId: 1 }), brk(S, W(4, '02:00'), G, R1, { runId: 2 })])
  let s = span(h)
  assert.deepEqual([s.slowTier.unread, s.slowTier.breaks, s.slowTier.returns], [2, [], []])
  assert.ok(s.flags.includes(`slowTier: run 1's commits are not in ${h.repo} (fetch it): its break unread`), JSON.stringify(s.flags))
  assert.ok(s.flags.some((f) => f.startsWith('slowTier: run 2\'s selection cannot be read (')), JSON.stringify(s.flags))
  // the selector in place (untracked, as a worktree holds it): a cut newSuites list is flagged, and its break still counts
  selectorRepo(h)
  fs.rmSync(mastersFile(h))
  emitAll(h, null, [brk(S, W(4, '02:00'), G, R1, { runId: 2, extra: { newSuitesTotal: 3 } })])
  s = span(h)
  assert.deepEqual(s.slowTier.breaks.map((b) => [b.runId, b.counts]), [[2, true]])
  assert.ok(s.flags.includes('slowTier: run 2\'s newSuites were cut (1 of 3): read from the line alone'), JSON.stringify(s.flags))
  s = span(h, [], { checkout: h.out })
  assert.equal(s.slowTier, null, 'unread, never quiet')
  assert.ok(s.flags.some((f) => f.startsWith('slowTier: no checkout to read (')), JSON.stringify(s.flags))
  // a pseudo-suite is no candidate: no git read at all, so the same checkout raises nothing
  fs.rmSync(mastersFile(h))
  emitAll(h, null, [brk('publish the Green tip', W(4, '01:00'), G, R1, { runId: 3, extra: { redKind: 'publisher' } })])
  s = span(h, [], { checkout: h.out })
  assert.deepEqual([s.slowTier.repo, s.slowTier.breaks, s.slowTier.unread], [null, [], 0])
  assert.ok(!s.flags.some((f) => f.startsWith('slowTier')), JSON.stringify(s.flags))
  fs.rmSync(mastersFile(h))
  fs.mkdirSync(mastersFile(h))
  s = span(h)
  assert.equal(s.slowTier, null)
  assert.ok(s.flags.some((f) => f.startsWith('slowTier: master-runs.jsonl cannot be read (')), JSON.stringify(s.flags))
  // the window check reads slowTier's declared four weeks, never the span's week
  const U0 = '2026-09-09T14:00:00.000Z'
  const doc = (at) => ({ since: '2026-09-02T14:00:00.000Z', until: U0, rollouts: [], slowTier: { breaks: [{ suite: S, at }] }, cannotShow: [], flags: [] })
  const [far, near] = pyOut(h, 'print(json.dumps([m.window_flags(d, {}) for d in a]))', [REFLECT, [doc('2026-08-11T14:00:00.000Z'), doc('2026-08-13T14:00:00.000Z')]])
  assert.deepEqual(far, [`window: slowTier.breaks holds 1 row(s) outside [2026-08-12T14:00:00.000Z, ${U0}], the first at 2026-08-11T14:00:00.000Z: a reader read past its window`])
  assert.deepEqual(near, [])
})

// slow-return's spans, by hand: fakeSpan's shape plus a slowTier block (the span cases above pin how span reads it)
const slowRow = (suite, at, since, { runId, r = 'ra', counts = true, selection = 'FAST' } = {}) => ({ suite, at, runId, attempt: 1,
  sha: 'b'.repeat(40), since, prs: [runId], prsTotal: null, followup: null, rollout: r, slowThen: true, edited: false,
  selected: counts, selection, counts })
function slowSpan(h, rid, { returns = [], breaks = [], repo = 'lachyts/thread-skill', until = '2026-09-10T14:00:00.000Z', block } = {}) {
  const p = fakeSpan(h, rid, [], { until })
  const doc = JSON.parse(fs.readFileSync(p, 'utf8'))
  if (block === undefined) {
    doc.slowTier = { since: '2026-08-13T14:00:00.000Z', until, repo, checkout: '/x/thread-skill', selectorAt: 'f'.repeat(40), breaks,
      suites: returns.map((suite) => ({ suite, reds: 2, slowNow: true, returns: true })), returns, unread: 0 }
  } else if (block !== 'absent') doc.slowTier = block
  fs.writeFileSync(p, JSON.stringify(doc))
  return p
}
const slowArgs = (h, sp) => ['slow-return', '--span', sp, '--tasks-dir', h.tasks]

test('slow-return files one dated task per returning suite through bug\'s path; a repeat prints its first outcome; the next Reflection cites the open task', (t) => {
  const h = setup(t)
  const [rule, shape] = pyOut(h, 'print(json.dumps([m.SLOW_RETURN_RULE, m.SLOW_RETURN_SHAPE]))', [REFLECT, null])
  const [kS, kR] = ids(h, [['w', rule, shape.replace('%s', SLOW_S)], ['w', rule, shape.replace('%s', SLOW_R)]])
  const breaks = [slowRow(SLOW_S, W(4, '01:00'), 'a'.repeat(40), { runId: 1 }),
    slowRow(SLOW_S, W(5, '01:00'), 'c'.repeat(40), { runId: 2, r: 'rb', selection: 'FULL' }),
    slowRow(SLOW_S, W(6, '01:00'), 'd'.repeat(40), { runId: 3, r: 'rz', counts: false }),   // counts nothing: no rollout of its
    slowRow(SLOW_R, W(4, '02:00'), 'a'.repeat(40), { runId: 4 }), slowRow(SLOW_R, W(5, '02:00'), 'c'.repeat(40), { runId: 5 })]
  const sp1 = slowSpan(h, RID(1), { returns: [SLOW_S, SLOW_R], breaks })
  const sR = 'thread-skill-slow-return-reconcile-rollout-auto-retry-2026-09-11'
  const sS = 'thread-skill-slow-return-s-2026-09-11'
  const want = `filed ${sR}\nfiled ${sS}\n`
  assert.equal(ok(h, slowArgs(h, sp1)).stdout, want)
  const text = fs.readFileSync(path.join(h.tasks, `${sS}.md`), 'utf8')
  assert.ok(text.includes(`\nbug_key: ${kS}\n`), text)
  assert.ok(fs.readFileSync(path.join(h.tasks, `${sR}.md`), 'utf8').includes(`\nbug_key: ${kR}\n`))
  for (const words of ['`RETURNED tests/s.test.sh <the date it lands> <reason>`', 'drop tests/s.test.sh from its SLOW line',
    '`== slow tier: left out`', 'the selection was FULL', 'run 1 at '])
    assert.ok(text.includes(words), words)
  const props = () => rlines(h).filter((l) => l.kind === 'proposal').map((l) => [l.reflection, l.id, l.vaultTask, l.filed, l.rollouts])
  assert.deepEqual(props(), [[RID(1), kR, sR, true, ['ra']], [RID(1), kS, sS, true, ['ra', 'rb']]])
  assert.equal(ok(h, slowArgs(h, sp1)).stdout, want, 'a repeat prints the first outcome')
  assert.equal(props().length, 2, 'and writes no second line')
  const sp2 = slowSpan(h, RID(2), { returns: [SLOW_S, SLOW_R], breaks, until: '2026-09-17T14:00:00.000Z' })
  assert.equal(ok(h, slowArgs(h, sp2)).stdout, `cites ${sR}\ncites ${sS}\n`)
  assert.deepEqual(listing(h.tasks).filter((f) => f.startsWith('thread-skill-slow-return-')), [`${sR}.md`, `${sS}.md`], 'none filed twice')
})

test('slow-return: a return whose task was dropped, or landed and archived, stays quiet until a new break, then files a new dated task', (t) => {
  const h = setup(t)
  const breaks = [slowRow(SLOW_S, W(4, '01:00'), 'a'.repeat(40), { runId: 1 }), slowRow(SLOW_S, W(5, '01:00'), 'c'.repeat(40), { runId: 2 })]
  const slug = 'thread-skill-slow-return-s-2026-09-11'
  assert.equal(ok(h, slowArgs(h, slowSpan(h, RID(1), { returns: [SLOW_S], breaks }))).stdout, `filed ${slug}\n`)
  const U1 = '2026-09-10T14:00:00.000Z'   // R1's close line (written by hand, as close would)
  fs.appendFileSync(reflectionsFile(h), `${JSON.stringify({ v: 1, ts: U1, kind: 'reflection', id: RID(1), since: '2026-09-03T14:00:00.000Z', until: U1 })}\n`)
  const note = path.join(h.tasks, `${slug}.md`)
  setStatus(note, 'dropped')
  const quiet = `quiet ${SLOW_S}: [[${slug}]] (dropped) answered its breaks to ${U1}: nothing filed until a new break\n`
  const sp2 = slowSpan(h, RID(2), { returns: [SLOW_S], breaks, until: '2026-09-17T14:00:00.000Z' })
  const lines = rlines(h).length
  assert.equal(ok(h, slowArgs(h, sp2)).stdout, quiet)
  assert.equal(rlines(h).length, lines, 'no proposal line')
  assert.deepEqual(listing(h.tasks).filter((f) => f.includes('slow-return')), [`${slug}.md`], 'no note')
  const archived = path.join(h.tasks, 'Archive', '2026', `${slug}.md`)
  fs.renameSync(note, archived)
  setStatus(archived, 'done')
  assert.equal(ok(h, slowArgs(h, sp2)).stdout, quiet.replace('(dropped)', '(done)'), 'landed and archived: still quiet')
  // a break after R1's until is a new break: a new dated task
  const sp3 = slowSpan(h, RID(3), { returns: [SLOW_S], until: '2026-09-17T14:00:00.000Z',
    breaks: [...breaks, slowRow(SLOW_S, '2026-09-14T14:00:00.000Z', 'e'.repeat(40), { runId: 3 })] })
  const slug3 = 'thread-skill-slow-return-s-2026-09-18'
  assert.equal(ok(h, slowArgs(h, sp3)).stdout, `filed ${slug3}\n`)
  assert.deepEqual(rlines(h).filter((l) => l.kind === 'proposal').map((l) => [l.reflection, l.vaultTask, l.filed]),
    [[RID(1), slug, true], [RID(3), slug3, true]])
})

test('slow-return: no returns, another repo\'s returns, a missing or null slowTier, a return no break names a rollout for, a taken or shared slug: nothing written', (t) => {
  const h = setup(t)
  const run = (sp) => reflect(h, slowArgs(h, sp))
  const pair = (suite, n) => [slowRow(suite, W(4, '01:00'), 'a'.repeat(40), { runId: n }), slowRow(suite, W(5, '01:00'), 'c'.repeat(40), { runId: n + 1 })]
  const breaks = [...pair(SLOW_S, 1), ...pair(SLOW_R, 3)]
  assert.equal(ok(h, slowArgs(h, slowSpan(h, RID(1)))).stdout, 'no Slow suite returns on lachyts/thread-skill: nothing filed\n')
  assert.equal(ok(h, slowArgs(h, slowSpan(h, RID(1), { returns: [SLOW_S], breaks, repo: 'o/r' }))).stdout,
    'slowTier read o/r, not lachyts/thread-skill: 1 return(s) reported in step 17, nothing filed\n')
  for (const block of ['absent', null]) assert.equal(run(slowSpan(h, RID(1), { block })).status, 2, String(block))
  const none = run(slowSpan(h, RID(1), { returns: [SLOW_S], breaks: breaks.map((b) => ({ ...b, rollout: null })) }))
  assert.equal(none.status, 2)
  assert.match(none.stderr, /slow-return: tests\/s\.test\.sh returns \(reds 2\), but no break it counts names a rollout: report the return, file nothing/)
  // a hand-made archived note holds s's slug: refused before anything is written, the other suite's task included
  fs.writeFileSync(path.join(h.tasks, 'Archive', '2026', 'thread-skill-slow-return-s-2026-09-11.md'), '---\ntags: [task]\nstatus: done\n---\n')
  const taken = run(slowSpan(h, RID(1), { returns: [SLOW_S, SLOW_R], breaks }))
  assert.equal(taken.status, 2)
  assert.match(taken.stderr, /slow-return: tests\/s\.test\.sh: path exists: thread-skill-slow-return-s-2026-09-11 \(done\)\n/)
  assert.match(taken.stderr, /nothing written\n$/)
  // two suites of one basename plan one slug
  const X = ['tests/x.test.sh', 'skills/execute/tests/x.test.sh']
  const shared = run(slowSpan(h, RID(1), { returns: X, breaks: [...pair(X[0], 10), ...pair(X[1], 20)] }))
  assert.equal(shared.status, 2)
  assert.match(shared.stderr, /slow-return: tests\/x\.test\.sh: thread-skill-slow-return-x-2026-09-11 is also skills\/execute\/tests\/x\.test\.sh's slug/)
  assert.equal(bytes(reflectionsFile(h)), null, 'no line written')
  assert.deepEqual(listing(h.tasks).filter((f) => f.includes('slow-return')), ['Archive/2026/thread-skill-slow-return-s-2026-09-11.md'], 'no note filed')
})

// ---- the size re-read (p61-4): span's grades.sizes, then size-reread --------------------------------------------------

// The task's Verify, end to end: M's timed episodes sit past the margin in three readings (this window and two closed
// Reflections), one more lies past the 56 days, and a real span then size-reread file one task, once.
test('size-reread end to end: M over its estimate in three readings files one dated task citing their counts; an episode past the 56 days adds nothing; a repeat writes nothing', (t) => {
  const h = setup(t)
  const G = (task, ts) => [ts, 'grade', task, { pass: 'g-20260701T000000Z-000001', digest: '0123456789ab',
    project: 'P', grade: 'Ready', agentGrade: 'Ready', shape: 'parallel', size: 'M', decisions: 0, low: 0, held: false, gates: [] }, null]
  const DAY = 24 * 3600 * 1000
  const iso = (ms) => new Date(ms).toISOString()
  // this window [SINCE, UNTIL]; r3 and r2 the two weeks before it; r0 lies past until - 56 days
  const weeks = { now: Date.parse(SINCE), r3: Date.parse(SINCE) - 7 * DAY, r2: Date.parse(SINCE) - 14 * DAY, r0: Date.parse(SINCE) - 63 * DAY }
  const rows = { grades: [] }
  const ep = (r, k, minutes) => {
    const task = `${r}-${k}0`
    const from = weeks[r] + DAY + k * 3600000
    rows.grades.push(G(task, iso(from - 600000)))
    ;(rows[r] = rows[r] || []).push(...life(task, iso(from), iso(from + minutes * 60000), { lane: [iso(from + minutes * 60000), iso(from + (minutes + 5) * 60000)] }))
  }
  for (const r of ['now', 'r3', 'r2']) for (let k = 0; k < 10; k++) ep(r, k, 120)
  ep('r0', 1, 600)
  emitAll(h, null, byTs(rows.grades))
  for (const r of ['now', 'r3', 'r2', 'r0']) emitAll(h, `sz-${r}`, byTs(rows[r]))
  rolloutNote(h, 'sz-now')
  const close = (n, at) => JSON.stringify({ v: 1, ts: iso(at + 7 * DAY), kind: 'reflection', id: `r-2026070${n}T000000Z-00000${n}`,
    since: iso(at), until: iso(at + 7 * DAY) })
  fs.writeFileSync(reflectionsFile(h), [close(0, weeks.r0), close(2, weeks.r2), close(3, weeks.r3)].join('\n') + '\n')
  const s = span(h)
  const M = s.grades.sizes.bySize.M
  assert.deepEqual([M.readings.map((r) => r.timed), M.agreement, M.to, s.grades.sizes.rereads], [[10, 10, 10], 3, 120, ['M']])
  const sp = path.join(h.out, 'span.json')
  const slug = 'thread-skill-size-reread-m-2026-09-10'
  const thin = (x) => `thin ${x}: 0 timed in this reading, under 10; thin in 3 of 3 readings: not read\n`
  const want = `${thin('S')}filed ${slug}\n${thin('L')}`
  assert.equal(ok(h, ['size-reread', '--span', sp, '--tasks-dir', h.tasks]).stdout, want)
  const text = fs.readFileSync(path.join(h.tasks, `${slug}.md`), 'utf8')
  assert.ok(text.includes(`\nbug_key: ${M.key}\n`), text)
  for (const words of ['10 timed, median 120 min', 'pooled, 30 timed, median 120 min', 'never the number to copy',
    `\`python3 skills/reflect/scripts/grades.py --since ${M.pooled.since}\``, '`grades.window.bySize.M.slotHours.median`',
    'skills/_shared/scripts/estate-rank.py', 'skills/_shared/readiness-grade.md'])
    assert.ok(text.includes(words), words)
  assert.ok(!/\b(11|31) timed/.test(text), 'the episode past the 56 days is in no count')
  const props = () => rlines(h).filter((l) => l.kind === 'proposal')
  assert.deepEqual(props().map((l) => [l.id, l.vaultTask, l.filed, l.auto, l.rollouts]), [[M.key, slug, true, true, ['sz-now', 'sz-r2', 'sz-r3']]])
  assert.equal(ok(h, ['size-reread', '--span', sp, '--tasks-dir', h.tasks]).stdout, want, 'a repeat prints the first outcome')
  assert.equal(props().length, 1, 'and writes no second line')
  assert.deepEqual(listing(h.tasks).filter((f) => f.includes('size-reread')), [`${slug}.md`])
})

// size-reread's spans, by hand: fakeSpan's shape plus grades.sizes (the span case above and reflect-grades pin the reading)
const reading = (reads, timed = 12, medianHours = 2) => ({ reflection: null, since: '2026-09-03T14:00:00.000Z', until: '2026-09-10T14:00:00.000Z',
  timed, medianHours, reads, agrees: reads === 'over' || reads === 'under' })
const sized = (est, over = {}) => ({ estimateMinutes: est, key: 'k', horizon: null, readings: [reading('over')], thin: 0, agreement: 3,
  direction: 'over', ready: true, to: 120, pooled: { timed: 36, medianHours: 2, since: '2026-08-20T14:00:00.000Z', until: '2026-09-10T14:00:00.000Z' },
  rollouts: ['ra'], held: null, ...over })
const quietSize = (est, r) => sized(est, { readings: [r], agreement: r.reads === 'over' ? 1 : 0, direction: r.reads === 'over' ? 'over' : null,
  ready: false, to: null, pooled: null, rollouts: [] })
function sizeSpan(h, rid, bySize, { rereads = [], until, grades } = {}) {
  return fakeSpan(h, rid, [], { until, grades: grades ?? { episodes: [], sizes: { margin: 0.25, minTimed: 10, agree: 3, step: 10, days: 56, bySize, rereads } } })
}
const sizeArgs = (h, sp) => ['size-reread', '--span', sp, '--tasks-dir', h.tasks]

test('size-reread: two ready sizes file two tasks in one run and the next Reflection cites each; a held, a thin and a quiet size print their line; no Grade log prints the no-log line', (t) => {
  const h = setup(t)
  const both = { S: quietSize(30, reading('inside', 14, 0.517)), M: sized(80), L: sized(180, { direction: 'under', to: 130, rollouts: ['rb', 'ra'] }) }
  const [sM, sL] = ['m', 'l'].map((x) => `thread-skill-size-reread-${x}-2026-09-11`)
  const S = 'reads S: inside (median 31 min against 30), 0 of 3 agreeing\n'
  assert.equal(ok(h, sizeArgs(h, sizeSpan(h, RID(1), both, { rereads: ['L', 'M'] }))).stdout, `${S}filed ${sM}\nfiled ${sL}\n`)
  const [rule, shape] = pyOut(h, 'print(json.dumps([m.SIZE_RULE, m.SIZE_SHAPE]))', [path.join(path.dirname(REFLECT), 'grades.py'), null])
  const [kM, kL] = ids(h, [['w', rule, shape.replace('%s', 'M').replace('%d', '80')], ['w', rule, shape.replace('%s', 'L').replace('%d', '180')]])
  assert.ok(fs.readFileSync(path.join(h.tasks, `${sL}.md`), 'utf8').includes(`\nbug_key: ${kL}\n`))
  assert.deepEqual(rlines(h).map((l) => [l.reflection, l.id, l.vaultTask, l.filed, l.rollouts]), [[RID(1), kM, sM, true, ['ra']], [RID(1), kL, sL, true, ['ra', 'rb']]])
  assert.equal(ok(h, sizeArgs(h, sizeSpan(h, RID(2), both, { rereads: ['M', 'L'], until: '2026-09-17T14:00:00.000Z' }))).stdout, `${S}cites ${sM}\ncites ${sL}\n`)
  assert.deepEqual(listing(h.tasks).filter((f) => f.includes('size-reread')), [`${sL}.md`, `${sM}.md`], 'none filed twice')
  const lines = rlines(h).length
  const held = { S: quietSize(30, reading('thin', 4, 0.6)), M: quietSize(80, reading('over', 12, 2)),
    L: sized(180, { direction: 'under', to: 130, held: { reason: 'crossed', with: 'M', text: 'it re-reads 130 minutes and M re-reads 150' } }) }
  held.S.thin = 2
  held.S.readings.push(reading('thin', 3), reading('over'))
  assert.equal(ok(h, sizeArgs(h, sizeSpan(h, RID(3), held))).stdout, 'thin S: 4 timed in this reading, under 10; thin in 2 of 3 readings: not read\n' +
    'reads M: over (median 120 min against 80), 1 of 3 agreeing\nheld L: it re-reads 130 minutes and M re-reads 150\n')
  assert.equal(ok(h, sizeArgs(h, sizeSpan(h, RID(3), {}))).stdout, 'no size re-read: the Grade log was not read\n')
  assert.equal(rlines(h).length, lines, 'a held, thin, quiet or unread size writes nothing')
})

test('size-reread: no grades.sizes, a ready size naming no rollout, or a taken slug among two ready sizes: exit 2, nothing written', (t) => {
  const h = setup(t)
  const run = (sp) => reflect(h, sizeArgs(h, sp))
  for (const grades of [{ episodes: [] }, undefined]) {
    const r = run(grades ? sizeSpan(h, RID(1), {}, { grades }) : fakeSpan(h, RID(1), []))
    assert.equal(r.status, 2)
    assert.match(r.stderr, /has no grades\.sizes \(a span from before p61-4\): a new span is a new Reflection/)
  }
  const none = run(sizeSpan(h, RID(1), { M: sized(80, { rollouts: ['Not A Slug', 'reviews'] }) }, { rereads: ['M'] }))
  assert.equal(none.status, 2)
  assert.match(none.stderr, /size-reread: M: it is ready \(to 120\), but no episode it pools names a rollout: report it, file nothing\n/)
  // a hand-made archived note holds L's slug: refused before anything is written, M's task included
  fs.writeFileSync(path.join(h.tasks, 'Archive', '2026', 'thread-skill-size-reread-l-2026-09-11.md'), '---\ntags: [task]\nstatus: done\n---\n')
  const taken = run(sizeSpan(h, RID(1), { M: sized(80), L: sized(180, { direction: 'under', to: 130 }) }, { rereads: ['M', 'L'] }))
  assert.equal(taken.status, 2)
  assert.equal(taken.stdout, '')
  assert.match(taken.stderr, /size-reread: L: path exists: thread-skill-size-reread-l-2026-09-11 \(done\)\n/)
  assert.match(taken.stderr, /nothing written\n$/)
  assert.equal(bytes(reflectionsFile(h)), null, 'no line written')
  assert.deepEqual(listing(h.tasks).filter((f) => f.includes('size-reread')), ['Archive/2026/thread-skill-size-reread-l-2026-09-11.md'], 'no note filed')
})

// ---- bug ---------------------------------------------------------------------------------------------------------------

test('bug: files once in task-writer § 4\'s shape, dedupes against an open task, refuses reflect/call words, writes fixes:', (t) => {
  const h = setup(t)
  const [key] = ids(h, [['w', RULE, SHAPE]])
  const sp = fakeSpan(h, RID(1), ['a', 'b'])
  const bad = reflect(h, bugArgs(h, sp, { slug: 'reflection-loses-asks' }))
  assert.equal(bad.status, 2)
  assert.match(bad.stderr, /the words reflection are refused/)
  assert.equal(reflect(h, bugArgs(h, sp, { slug: 'callers-drop' })).status, 2)
  const long = reflect(h, bugArgs(h, sp, { slug: 'long-rule', rule: 'r'.repeat(121) }))
  assert.equal(long.status, 2, 'a line run_record refuses is refused before the file')
  assert.match(long.stderr, /nothing written/)
  assert.ok(!fs.existsSync(path.join(h.tasks, 'thread-skill-bug-long-rule.md')))
  const r = ok(h, bugArgs(h, sp, { fixes: '[[p1-1-landed]]' }))
  assert.equal(r.stdout, 'filed thread-skill-bug-grill-misses-gates\n')
  const p = path.join(h.tasks, 'thread-skill-bug-grill-misses-gates.md')
  const text = fs.readFileSync(p, 'utf8')
  const fm = text.split('---')[1]
  assert.match(fm, /^tags: \[task, ai\]$/m)
  assert.doesNotMatch(fm, /decisions/)
  for (const line of ['status: open', 'priority: normal', 'projects: ["[[Thread Skill]]", "[[AI]]"]', 'contexts: []', 'launch: cc-thread', `bug_key: ${key}`, 'fixes: ["[[p1-1-landed]]"]']) {
    assert.ok(fm.includes(`\n${line}\n`), line)
  }
  assert.doesNotMatch(fm, /^scheduled:/m)
  const heads = text.split('\n').filter((l) => l.startsWith('## '))
  assert.deepEqual(heads, ['## Notes', '## Launch', '## Resume prompt'])
  assert.ok(text.includes(`Found by Reflection ${RID(1)}`))
  assert.ok(text.includes('- **Launch:** `cc-thread`'))
  assert.doesNotMatch(text, /mark the capture done/)
  const [line] = rlines(h)
  assert.deepEqual([line.kind, line.altitude, line.id, line.vaultTask, line.filed, line.auto, line.fixes], ['proposal', 'bug', key, 'thread-skill-bug-grill-misses-gates', true, true, 'p1-1-landed'])
  assert.equal(ok(h, bugArgs(h, sp)).stdout, 'filed thread-skill-bug-grill-misses-gates\n', 'a repeat prints the first outcome')
  assert.equal(rlines(h).length, 1)
  // the next Reflection finds the open task by its bug_key: exists, filed false, no auto
  const sp2 = fakeSpan(h, RID(2), ['c'])
  assert.equal(ok(h, bugArgs(h, sp2, { rollouts: ['c'] })).stdout, 'exists thread-skill-bug-grill-misses-gates\n')
  const l2 = rlines(h).at(-1)
  assert.deepEqual([l2.filed, 'auto' in l2, l2.vaultTask], [false, false, 'thread-skill-bug-grill-misses-gates'])
  assert.equal(fs.readFileSync(p, 'utf8'), text, 'the open task is untouched')
})

test('bug: a re-run after a failed line write records filed from Found by Reflection; taken paths are refused byte-identical; other words file', { skip: process.getuid?.() === 0 && 'root ignores the mode' }, (t) => {
  const h = setup(t)
  const sp = fakeSpan(h, RID(1), ['a', 'b'])
  // a failed line write: the events dir cannot be written (reflections.jsonl reads as absent)
  fs.chmodSync(h.ev, 0o500)
  let first
  try { first = reflect(h, bugArgs(h, sp)) } finally { fs.chmodSync(h.ev, 0o755) }
  assert.equal(first.status, 1, first.stderr)
  assert.match(first.stderr, /run_record: warning: cannot write/)
  assert.ok(fs.existsSync(path.join(h.tasks, 'thread-skill-bug-grill-misses-gates.md')), 'the file went first')
  assert.equal(ok(h, bugArgs(h, sp)).stdout, 'filed thread-skill-bug-grill-misses-gates\n')
  assert.deepEqual(rlines(h).map((l) => [l.filed, l.auto]), [[true, true]])
  // a done task at the path, an archived namesake: refused, nothing written
  const h2 = setup(t)
  const sp2 = fakeSpan(h2, RID(1), ['a'])
  const done = taskNote(h2, 'thread-skill-bug-grill-misses-gates', { status: 'done', fm: ['bug_key: 0000000a'] })
  const before = fs.readFileSync(done)
  const r = reflect(h2, bugArgs(h2, sp2, { rollouts: ['a'] }))
  assert.equal(r.status, 2)
  assert.equal(r.stderr, 'reflect: path exists: thread-skill-bug-grill-misses-gates (done); choose other slug words\n')
  assert.deepEqual(fs.readFileSync(done), before)
  assert.deepEqual(rlines(h2), [])
  taskNote(h2, 'thread-skill-bug-other-words', { status: 'done', archived: true })
  assert.equal(reflect(h2, bugArgs(h2, sp2, { rollouts: ['a'], slug: 'other-words' })).status, 2, 'an archived namesake')
  assert.equal(ok(h2, bugArgs(h2, sp2, { rollouts: ['a'], slug: 'grill-skips-gates' })).stdout, 'filed thread-skill-bug-grill-skips-gates\n')
  assert.equal(rlines(h2).length, 1)
  // a done task at another slug with the same key: dedupe skips it, so the bug files anew
  const h3 = setup(t)
  const [key] = ids(h3, [['w', RULE, SHAPE]])
  taskNote(h3, 'thread-skill-bug-old-fix', { status: 'done', fm: [`bug_key: ${key}`] })
  assert.equal(ok(h3, bugArgs(h3, fakeSpan(h3, RID(1), ['a']), { rollouts: ['a'] })).stdout, 'filed thread-skill-bug-grill-misses-gates\n')
})

// ---- knobs ---------------------------------------------------------------------------------------------------------------

test('knobs: one line per knob_key, held with its reason; two proposers make ONE line with the newer values; landed only by a matching auto line; a revert line; re-runs write only what is missing', (t) => {
  const h = setup(t)
  const [kid, kidLower, kidRevert] = ids(h, [['k', 'o/r', 'parallel_ceiling', 'slot-bound-raise', 1], ['k', 'o/r', 'parallel_ceiling', 'quota-bound-lower', -1],
    ['k', 'o/r', 'max_review_rounds', 'revert:review-rounds-raise', -1]])
  const prop = (over) => ({ key: 'parallel_ceiling', rule: 'slot-bound-raise', direction: 1, from: 3, to: 4, ranAt: 3, knob_key: kid, ...over })
  const entries = {
    a: { window: { activeEnd: '2026-09-05T00:00:00.000Z' }, proposals: [prop({})] },
    b: { window: { activeEnd: '2026-09-07T00:00:00.000Z' }, proposals: [prop({ from: 4, to: 5, ranAt: 4 })] },
  }
  const knobs = { revert: [], land: [], held: [{ id: kid, rollout: 'b', reason: 'agreement 1 of 3' }, { id: kid, rollout: 'a', reason: 'not the repo\'s newest rollout ([[b]] is)' }] }
  const sp = fakeSpan(h, RID(1), ['a', 'b'], { entries, knobs })
  const r = ok(h, ['knobs', '--span', sp])
  assert.match(r.stdout, new RegExp(`^knob ${kid} parallel_ceiling 4 -> 5 held: agreement 1 of 3$`, 'm'))
  const [l] = rlines(h)
  assert.deepEqual([l.altitude, l.id, l.rollouts, l.from, l.to, l.ranAt, l.landed, l.held, 'auto' in l], ['knob', kid, ['a', 'b'], 4, 5, 4, false, 'agreement 1 of 3', false])
  assert.equal(ok(h, ['knobs', '--span', sp]).stdout, `exists ${kid} parallel_ceiling\n`, 'a re-run writes nothing new')
  // landed: an auto line of this Reflection on b with the same rule and direction; another rule, direction or rollout is not
  const h2 = setup(t)
  const tl = (id, over, entry = {}) => JSON.stringify({ v: 2, ts: '2026-09-08T00:00:00.000Z', host: 'h', rollout: 'b', task: null, kind: 'tuning', id, repo: 'O/R',
    window: { since: '2026-09-07T00:00:00.000Z', until: '2026-09-08T00:00:00.000Z' }, scores: {}, auto: true, reflection: RID(1),
    applied: [{ key: 'parallel_ceiling', from: 4, to: 5, ranAt: 4, rule: 'slot-bound-raise', evidence: 'e', agreeing: 0, agreed: 3, ...entry }], ...over })
  fs.writeFileSync(tuningsFile(h2), [tl('t-other-rule', {}, { rule: 'quota-bound-lower' }), tl('t-other-dir', {}, { from: 5, to: 4 }), tl('t-other-rollout', { rollout: 'zz' }),
    tl('t-land', {}), JSON.stringify({ v: 2, ts: '2026-09-08T01:00:00.000Z', host: 'h', rollout: 'b', task: null, kind: 'tuning', id: 't-rev', repo: 'o/r',
      window: { since: '2026-09-07T00:00:00.000Z', until: '2026-09-08T00:00:00.000Z' }, scores: {}, auto: true, reflection: RID(1), reverts: 't-old',
      applied: [{ key: 'max_review_rounds', from: 5, to: 4, ranAt: 5, rule: 'revert:review-rounds-raise', evidence: 'e', agreeing: 0 }] }), ''].join('\n'))
  const tbefore = sha(tuningsFile(h2))
  const sp2 = fakeSpan(h2, RID(1), ['a', 'b'], { entries, knobs: { revert: [], land: [{ id: kid, rollout: 'b', from: 4, to: 5, ranAt: 4 }], held: [] } })
  ok(h2, ['knobs', '--span', sp2])
  const [k, rev] = rlines(h2)
  assert.deepEqual([k.id, k.landed, k.auto, k.tuning, 'held' in k], [kid, true, true, 't-land', false])
  assert.deepEqual([rev.id, rev.landed, rev.auto, rev.reverts, rev.tuning, rev.key, rev.direction], [kidRevert, true, true, 't-old', 't-rev', 'max_review_rounds', -1])
  assert.equal(sha(tuningsFile(h2)), tbefore, 'knobs never writes tunings.jsonl')
  ok(h2, ['close', '--span', sp2])
  assert.deepEqual([rlines(h2).at(-1).counts.knobs, rlines(h2).at(-1).counts.landed, rlines(h2).at(-1).counts.reverted], [1, 1, 1])
  // a land candidate tune.py --auto never landed reads as eligible
  const h3 = setup(t)
  ok(h3, ['knobs', '--span', fakeSpan(h3, RID(1), ['a', 'b'], { entries, knobs: { revert: [], land: [{ id: kid, rollout: 'b', from: 4, to: 5, ranAt: 4 }], held: [] } })])
  assert.equal(rlines(h3)[0].held, 'eligible: tune.py --auto was not run')
  // p57-5: a land candidate on capacity_max that another repo's auto line of this Reflection moved (--auto run out of
  // land order) reads tune.py's check (4) words
  const h4 = setup(t)
  const [ckid] = ids(h4, [['k', 'o/r', 'capacity_max', 'budget-count-raise', 1]])
  fs.writeFileSync(tuningsFile(h4), `${tl('t-other', { repo: 'o/other', rollout: 'z' }, { key: 'capacity_max', from: 6, to: 7, ranAt: 6, rule: 'budget-count-raise' })}\n`)
  const capProp = prop({ key: 'capacity_max', rule: 'budget-count-raise', from: 6, to: 7, ranAt: 6, knob_key: ckid })
  ok(h4, ['knobs', '--span', fakeSpan(h4, RID(1), ['b'], { entries: { b: { proposals: [capProp] } }, knobs: { revert: [], land: [{ id: ckid, rollout: 'b', from: 6, to: 7, ranAt: 6 }], held: [] } })])
  assert.equal(rlines(h4)[0].held, `Reflection ${RID(1)} already moved capacity_max (t-other)`)
  assert.ok(kidLower)
})

test('knobs: a check() refusal writes nothing (exit 2)', (t) => {
  const h = setup(t)
  const [kid, kid2] = ids(h, [['k', 'o/r', 'parallel_ceiling', 'slot-bound-raise', 1], ['k', 'o/r', 'max_plan_rounds', 'plan-rejected-raise', 1]])
  const entries = { a: { proposals: [
    { key: 'max_plan_rounds', rule: 'plan-rejected-raise', direction: 1, from: 3, to: 4, ranAt: 3, knob_key: kid2 },
    { key: 'parallel_ceiling', rule: 'slot-bound-raise', direction: 1, from: 0, to: 1, ranAt: 0, knob_key: kid },
  ] } }
  const r = reflect(h, ['knobs', '--span', fakeSpan(h, RID(1), ['a'], { entries })])
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, new RegExp(`^reflect: the run record refused knob ${kid}: .*from must be an integer >= 1: nothing written\\n$`))
  assert.deepEqual(rlines(h), [])
})

// ---- knobs end to end: a real span's land[], held[] and revert[] ------------------------------------------------------------

// A closed earlier Reflection whose knob line names one other rollout (the Agreement rule counts each).
function agreeingReflection(h, rid, kid, rollout, ts, { key = 'parallel_ceiling', rule = 'slot-bound-raise', repo = 'o/r', held = 'agreement 1 of 3' } = {}) {
  const L = (o) => JSON.stringify({ v: 1, ts, host: 'h', rollout: null, task: null, ...o })
  fs.appendFileSync(reflectionsFile(h), `${L({ kind: 'proposal', id: kid, altitude: 'knob', reflection: rid, rollouts: [rollout], repo, key,
    rule, direction: 1, landed: false, held })}\n${L({ kind: 'reflection', id: rid })}\n`)
}

// p57-5: three tasks at ceiling 4 under cap.max 6, the fourth Slot held by the hard count with the held row's Weight
// fitting the budget (`fits: true`): budget-bound on the count, so score.py proposes capacity_max 6 -> 7 with no caution.
function countHeld(prefix, day) {
  const V = (hm) => `2026-10-${day}T${hm}:00Z`
  const cap = { away: false, n: 4, file: 'fresh', by: 'capacity', budget: { mem_gb: 12, cores: 8 }, weight: { mem_gb: 3, cores: 2 }, max: 6 }
  const settings = { parallel_ceiling: 4, max_review_rounds: 4, max_iterations: 3, max_plan_rounds: 3 }
  const out = []
  for (let i = 0; i < 3; i++) out.push(...life(`${prefix}${i + 1}`, V('00:00'), V(`01:${i}0`), { c: 4, lane: [V(`01:${i}0`), V(`01:${i}5`)] }))
  for (const hm of ['00:00', '00:20', '00:40']) out.push([V(hm), 'idle-slots', null, { reason: 'hold-trickle', free: 1, settings, bound: 'count', fits: true }])
  return byTs(out.map((e) => (e[1] === 'slot-taken' ? [e[0], e[1], e[2], { ...e[3], cap }] : e)))
}

test('knobs end to end: two agreeing earlier Reflections make the newest rollout\'s raise a land item, an older one held; tune.py --auto lands it, knobs records it, close counts it', (t) => {
  const h = setup(t)
  const config = path.join(h.home, 'rollouts.toml')
  fs.writeFileSync(config, '[defaults]\nparallel_ceiling = 3\n')
  const [kid] = ids(h, [['k', 'o/r', 'parallel_ceiling', 'slot-bound-raise', 1]])
  agreeingReflection(h, RID(1), kid, 'old-1', '2026-10-01T00:00:00.000Z')
  agreeingReflection(h, RID(2), kid, 'old-2', '2026-10-02T00:00:00.000Z')
  emitAll(h, 'week-a', saturated('a', 10, 3))
  emitAll(h, 'week-b', saturated('b', 12, 3))
  rolloutNote(h, 'week-a')
  rolloutNote(h, 'week-b')
  const s = span(h, [], { since: KSINCE, until: KUNTIL }) // span's --config is <home>/rollouts.toml
  assert.deepEqual(s.knobs.land.map((k) => [k.id, k.rollout, k.key, k.from, k.to, k.agreed]), [[kid, 'week-b', 'parallel_ceiling', 3, 4, 3]], JSON.stringify(s.knobs))
  assert.deepEqual(s.knobs.held.map((k) => [k.id, k.rollout, k.reason]), [[kid, 'week-a', 'not the repo\'s newest rollout ([[week-b]] is)']])
  assert.deepEqual(s.knobs.revert, [])
  const out = path.join(h.out, 'span.json')
  const early = reflect(h, ['close', '--span', out])
  assert.equal(early.status, 2)
  assert.match(early.stderr, new RegExp(`knob ${kid} has no knob proposal line: run knobs\\n$`))
  const scores = [...new Set(s.knobs.land.map((k) => k.scores))]
  assert.equal(scores.length, 1)
  ok(h, ['ledger', '--span', out]) // p29-11: tune.py --auto holds a ceiling raise until the ledger's line is in
  ok(h, ['attention', '--span', out]) // p30-7: step 13b, before decide and close
  const r = tune(h, ['--scores', scores[0], '--auto', '--repo', s.knobs.land[0].root, '--reflection', s.reflection, '--config', config])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^applied parallel_ceiling 3 → 4 for o\/r: /m)
  const [tl] = fs.readFileSync(tuningsFile(h), 'utf8').trim().split('\n').map(parse)
  assert.deepEqual([tl.auto, tl.reflection, tl.rollout, tl.applied[0].agreed], [true, s.reflection, 'week-b', 3])
  ok(h, ['knobs', '--span', out])
  const k = rlines(h).filter((l) => l.kind === 'proposal' && l.reflection === s.reflection)
  assert.deepEqual(k.map((l) => [l.id, l.rollouts, l.landed, l.auto, l.tuning]), [[kid, ['week-a', 'week-b'], true, true, tl.id]])
  ok(h, ['close', '--span', out])
  const c = rlines(h).at(-1)
  assert.deepEqual([c.kind, c.counts.knobs, c.counts.landed, c.counts.reverted], ['reflection', 1, 1, 0])
})

test('knobs end to end: an auto line a later finished run breaches at its to is a revert item, and the raise on its key is held behind it; --revert, knobs and close record it', (t) => {
  const h = setup(t)
  const config = path.join(h.home, 'rollouts.toml')
  fs.writeFileSync(config, '[defaults]\nparallel_ceiling = 4\n')
  const [kid] = ids(h, [['k', 'o/r', 'parallel_ceiling', 'slot-bound-raise', 1]])
  // RID(1)'s auto line moved the ceiling 3 -> 4; two later Reflections agree on raising it again
  fs.writeFileSync(tuningsFile(h), `${JSON.stringify({ v: 2, ts: '2026-10-08T00:00:00.000Z', host: 'h', rollout: 'old-1', task: null, kind: 'tuning', id: 't-auto', repo: 'o/r',
    window: { since: '2026-10-07T00:00:00.000Z', until: '2026-10-08T00:00:00.000Z' }, scores: {}, auto: true, reflection: RID(1),
    applied: [{ key: 'parallel_ceiling', from: 3, to: 4, ranAt: 3, rule: 'slot-bound-raise', evidence: 'e', agreeing: 0, agreed: 3 }] })}\n`)
  agreeingReflection(h, RID(2), kid, 'old-2', '2026-10-08T06:00:00.000Z')
  agreeingReflection(h, RID(3), kid, 'old-3', '2026-10-08T07:00:00.000Z')
  // rev-x ran at 4 and stalled on quota (a risk of slot-bound-raise); rev-y ran at 4, Slot-bound, clean
  emitAll(h, 'rev-x', byTs([...life('x1', '2026-10-10T00:00:00Z', '2026-10-10T01:00:00Z', { c: 4, lane: ['2026-10-10T01:00:00Z', '2026-10-10T01:10:00Z'] }),
    ['2026-10-10T00:30:00Z', 'quota-stall', null, { stage: 'implement' }]]))
  emitAll(h, 'rev-y', saturated('y', 12, 4))
  rolloutNote(h, 'rev-x')
  rolloutNote(h, 'rev-y')
  const s = span(h, [], { since: KSINCE, until: KUNTIL }) // span's --config is <home>/rollouts.toml
  assert.deepEqual(s.knobs.revert.map((k) => [k.tuning, k.key, k.rollout, k.breached]), [['t-auto', 'parallel_ceiling', 'rev-x', ['quotaStalls']]], JSON.stringify(s.knobs))
  assert.deepEqual(s.knobs.land, [])
  const held = s.knobs.held.find((k) => k.id === kid && k.rollout === 'rev-y')
  assert.equal(held.reason, 'a revert of parallel_ceiling comes first this Reflection')
  assert.equal(held.agreed, 3, 'the raise passed tune.py\'s own checks')
  const rv = s.knobs.revert[0]
  const out = path.join(h.out, 'span.json')
  ok(h, ['ledger', '--span', out]) // p29-11: the Time-lost ledger's line comes before tune.py and knobs
  ok(h, ['attention', '--span', out]) // p30-7: step 13b, before decide and close
  const r = tune(h, ['--scores', rv.scores, '--revert', rv.tuning, '--repo', rv.root, '--reflection', s.reflection, '--config', config])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^applied parallel_ceiling 4 → 3 for o\/r: /m)
  ok(h, ['knobs', '--span', out])
  const mine = rlines(h).filter((l) => l.kind === 'proposal' && l.reflection === s.reflection)
  assert.equal(mine.find((l) => l.id === kid).held, 'a revert of parallel_ceiling comes first this Reflection')
  assert.deepEqual(mine.filter((l) => l.reverts).map((l) => [l.reverts, l.key, l.direction, l.landed]), [['t-auto', 'parallel_ceiling', -1, true]])
  ok(h, ['close', '--span', out])
  assert.equal(rlines(h).at(-1).counts.reverted, 1)
})

test('knobs end to end: a capacity_max auto line is reverted on another repo\'s breach at its to, and only at its to (p61-2)', (t) => {
  const h = setup(t)
  const config = path.join(h.home, 'rollouts.toml')
  fs.writeFileSync(config, 'schema = 4\n\n[defaults]\ncapacity_max = 7\n')
  const other = path.join(h.home, 'other')
  fs.mkdirSync(other)
  git(h, ['init', '-q', '-b', 'main'], other)
  git(h, ['remote', 'add', 'origin', 'https://github.com/o/other.git'], other)
  // RID(1)'s auto line, landed for o/r, raised capacity_max 6 -> 7; o/r has no rollout this week
  fs.writeFileSync(tuningsFile(h), `${JSON.stringify({ v: 2, ts: '2026-10-08T00:00:00.000Z', host: 'h', rollout: 'old-1', task: null, kind: 'tuning', id: 't-auto', repo: 'o/r',
    window: { since: '2026-10-07T00:00:00.000Z', until: '2026-10-08T00:00:00.000Z' }, scores: {}, auto: true, reflection: RID(1),
    applied: [{ key: 'capacity_max', from: 6, to: 7, ranAt: 6, rule: 'budget-count-raise', evidence: 'e', agreeing: 3, agreed: 3 }] })}\n`)
  // an o/other rollout under cap.max `max`, stalled on quota (quotaStalls is a risk of budget-count-raise)
  const stalled = (slug, day, max) => {
    const V = (hm) => `2026-10-${day}T${hm}:00Z`
    const cap = { away: false, n: 4, file: 'fresh', by: 'capacity', budget: { mem_gb: 12, cores: 8 }, weight: { mem_gb: 3, cores: 2 }, max }
    emitAll(h, slug, byTs([...life(`${slug}-1`, V('00:00'), V('01:00'), { c: 4, lane: [V('01:00'), V('01:10')] })
      .map((e) => (e[1] === 'slot-taken' ? [e[0], e[1], e[2], { ...e[3], cap }] : e)), [V('00:30'), 'quota-stall', null, { stage: 'implement' }]]))
    rolloutNote(h, slug, { root: other })
  }
  // the walk is oldest first and stops at its first rollout that reverts something, so cap-b6 (day 10, at 6) is read
  // before cap-b7 (day 12, at 7): one item naming cap-b7 shows the run at 6 reverted nothing
  stalled('cap-b6', 10, 6)
  stalled('cap-b7', 12, 7)
  const s = span(h, [], { since: KSINCE, until: KUNTIL }) // span's --config is <home>/rollouts.toml
  assert.deepEqual(s.knobs.revert.map((k) => [k.tuning, k.key, k.rollout, k.repo, k.breached]), [['t-auto', 'capacity_max', 'cap-b7', 'o/other', ['quotaStalls']]], JSON.stringify(s.knobs))
  const rv = s.knobs.revert[0]
  assert.equal(rv.root, other)
  const r = tune(h, ['--scores', rv.scores, '--revert', rv.tuning, '--repo', rv.root, '--reflection', s.reflection, '--config', config])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^applied capacity_max 7 → 6 for o\/other: /m)
})

test('knobs end to end: capacity_max is machine-wide: two repos agreeing on its uncautioned raise land it once, the first in land order; only room weeks agree (p57-5)', (t) => {
  const h = setup(t)
  const config = path.join(h.home, 'rollouts.toml')
  fs.writeFileSync(config, 'schema = 4\n\n[defaults]\ncapacity_max = 6\n')
  const other = path.join(h.home, 'other')
  fs.mkdirSync(other)
  git(h, ['init', '-q', '-b', 'main'], other)
  git(h, ['remote', 'add', 'origin', 'https://github.com/o/other.git'], other)
  const [kidR, kidO] = ids(h, [['k', 'o/r', 'capacity_max', 'budget-count-raise', 1], ['k', 'o/other', 'capacity_max', 'budget-count-raise', 1]])
  const cap = (repo, held) => ({ key: 'capacity_max', rule: 'budget-count-raise', repo, held })
  // o/r: one earlier week held on the caution (reading (b): it never counts), two that showed room; o/other: two
  agreeingReflection(h, RID(1), kidR, 'old-1', '2026-10-01T00:00:00.000Z', cap('o/r', 'a caution: Lachy decides'))
  agreeingReflection(h, RID(2), kidR, 'old-2', '2026-10-02T00:00:00.000Z', cap('o/r', 'agreement 1 of 3'))
  agreeingReflection(h, RID(3), kidR, 'old-3', '2026-10-03T00:00:00.000Z', cap('o/r', 'agreement 2 of 3'))
  agreeingReflection(h, RID(4), kidO, 'old-4', '2026-10-04T00:00:00.000Z', cap('o/other', 'agreement 1 of 3'))
  agreeingReflection(h, RID(5), kidO, 'old-5', '2026-10-05T00:00:00.000Z', cap('o/other', 'agreement 2 of 3'))
  emitAll(h, 'cap-r', countHeld('r', 10))
  emitAll(h, 'cap-other', countHeld('o', 12))
  rolloutNote(h, 'cap-r')
  rolloutNote(h, 'cap-other', { root: other })
  const s = span(h, [], { since: KSINCE, until: KUNTIL }) // span's --config is <home>/rollouts.toml
  const MACHINE = 'capacity_max is machine-wide: [[cap-other]] (o/other) lands it this Reflection'
  assert.deepEqual(s.knobs.land.map((k) => [k.id, k.rollout, k.key, k.from, k.to, k.agreed]), [[kidO, 'cap-other', 'capacity_max', 6, 7, 3]], JSON.stringify(s.knobs))
  assert.deepEqual(s.knobs.held.map((k) => [k.id, k.rollout, k.reason, k.agreed]), [[kidR, 'cap-r', MACHINE, 3]], 'o/r agrees at 3, never 4: its cautioned week is passed over')
  const out = path.join(h.out, 'span.json')
  ok(h, ['ledger', '--span', out]) // p29-11: check (6) reads the ledger's line
  ok(h, ['attention', '--span', out]) // p30-7: step 13b, before decide and close
  const [land] = s.knobs.land
  const r = tune(h, ['--scores', land.scores, '--auto', '--repo', land.root, '--reflection', s.reflection, '--config', config])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^applied capacity_max 6 → 7 for o\/other: /m)
  const [tl, ...more] = fs.readFileSync(tuningsFile(h), 'utf8').trim().split('\n').map(parse)
  assert.deepEqual([more.length, tl.repo, tl.applied.map((a) => [a.key, a.agreed])], [0, 'o/other', [['capacity_max', 3]]])
  const [heldR] = s.knobs.held
  const r2 = tune(h, ['--scores', heldR.scores, '--auto', '--repo', heldR.root, '--reflection', s.reflection, '--config', config])
  assert.equal(r2.status, 0, r2.stderr)
  assert.match(r2.stdout, new RegExp(`^held capacity_max: Reflection ${s.reflection} already moved capacity_max \\(${tl.id}\\)$`, 'm'))
  assert.equal(fs.readFileSync(tuningsFile(h), 'utf8').trim().split('\n').length, 1, 'one capacity_max line this Reflection')
  ok(h, ['knobs', '--span', out])
  const k = rlines(h).filter((l) => l.kind === 'proposal' && l.reflection === s.reflection)
  assert.deepEqual(k.map((l) => [l.id, l.landed, l.held ?? null]).sort(), [[kidO, true, null], [kidR, false, MACHINE]].sort())
  ok(h, ['close', '--span', out])
  assert.deepEqual([rlines(h).at(-1).counts.knobs, rlines(h).at(-1).counts.landed], [2, 1])
})
