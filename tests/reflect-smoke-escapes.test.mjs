// skills/reflect/scripts/reflect.py's smoke escapes (p64-8, ADR 0088 d6): span's smokeEscapes block over the Run
// record's check-red lines (merge-task.sh's genuine-red path writes them) joined to the green Mac verifies of their
// shas (suite-ended's selection, run_record.py), attributed through a temp checkout's copy of the real tests/lib/fast-tier.py `hubs`, and
// the smoke-widen writer (filed, cited, quiet). tests/lib/reflect-weekly-fixtures.mjs holds the fixtures and says how
// each case stays hermetic.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { REFLECT, setup, ok, reflect, reflectionsFile, rlines, emitAll, ids, pyOut, setStatus, span, fakeSpan,
  selectorRepo, RID, W } from './lib/reflect-weekly-fixtures.mjs'

const REPO = 'lachyts/thread-skill'
const H = 'src/h.py'
// The checkout's map: h holds a, b and c, its SMOKE list a; g holds d and e, its SMOKE list d; w is a walker.
const FILES = {
  'tests/fast-tier.map': [`${H} HUB tests/a.test.sh tests/b.test.sh tests/c.test.sh`, `${H} SMOKE tests/a.test.sh`,
    'src/g.py HUB tests/d.test.sh tests/e.test.sh', 'src/g.py SMOKE tests/d.test.sh', '** ALSO tests/w.test.sh', ''].join('\n'),
  [H]: 'h\n', 'src/g.py': 'g\n', ...Object.fromEntries('abcdew'.split('').map((x) => [`tests/${x}.test.sh`, `echo ${x}\n`])),
}
const T = (x) => `tests/${x}.test.sh`
// A verify of sha `s` in a task tree: its suite-started and suite-ended pair, the selection run.sh printed.
let suiteN = 0
function verify(s, at, { reach = 'mac', hubs = [H], outcome = 'green', dirty = false } = {}) {
  const suite = `s-${(++suiteN).toString(16).padStart(16, '0')}`
  const selection = { reach, files: 3, predicted: 120, ...(hubs.length ? { hubs } : {}) }
  return [[at, 'suite-started', 't', { suite, by: 'task', runner: 'agent', sha: s, dirty }],
    [at, 'suite-ended', 't', { suite, by: 'task', runner: 'agent', outcome, seconds: 60, sha: s, selection }]]
}
const red = (s, at, failing, { repo = REPO, pr = 7 } = {}) => [at, 'check-red', 't', { repo, pr, sha: s, failing }]
const sha = (c) => c.repeat(40)
const widenArgs = (h, sp) => ['smoke-widen', '--span', sp, '--tasks-dir', h.tasks]
// a copy of span.json as another Reflection's, `over` merged in
function respan(h, from, rid, over = {}) {
  const p = path.join(h.out, `${rid}.json`)
  fs.writeFileSync(p, JSON.stringify({ ...JSON.parse(fs.readFileSync(from, 'utf8')), reflection: rid, ...over }))
  return p
}

test('span: smokeEscapes joins each in-window check-red to a green Mac verify of its sha and attributes a test to a hub its selection names, on that hub\'s HUB list and off its SMOKE list; smoke-widen files, cites, then stays quiet', (t) => {
  const h = setup(t, { origin: `https://github.com/${REPO}.git` })
  selectorRepo(h, FILES)
  const [A, B, C1, C2, D, E, F, G, O, X] = 'abc1def329'.split('').map(sha)
  emitAll(h, 'ra', [
    ...verify(A, W(3, '01:00')), red(A, W(4, '01:00'), [T('b'), T('w'), T('z')]), red(A, W(5, '03:00'), [T('b')]),   // a sha red twice
    ...verify(D, '2026-09-01T01:00:00Z'), red(D, '2026-09-01T02:00:00Z', [T('c')]),            // before since: absent
    red(X, W(4, '03:00'), [T('b')], { repo: 'o/other' }),                                      // another repo's: dropped
  ])
  emitAll(h, 'rb', [
    ...verify(B, W(3, '02:00'), { reach: 'direct' }), red(B, W(5, '02:00'), [T('c')]),
    // two direct escapes on g's HUB list, off its SMOKE list, with g in neither selection: never pinned on g
    ...verify(C1, W(3, '03:00'), { reach: 'direct', hubs: [] }), red(C1, W(6, '01:00'), [T('e')]),
    ...verify(C2, W(3, '04:00'), { reach: 'direct', hubs: [] }), red(C2, W(6, '02:00'), [T('e')]),
    ...verify(O, W(3, '05:00'), { hubs: ['src/old.py'] }), red(O, W(7, '01:00'), [T('b')]),   // a hub today's map lacks
    ...verify(E, W(3, '06:00'), { outcome: 'red' }), red(E, W(7, '02:00'), [T('b')]),          // unmatched: a red verify
    ...verify(F, W(3, '07:00'), { reach: 'wide' }), red(F, W(7, '03:00'), [T('b')]),           // unmatched: a wide one
    ...verify(G, W(3, '08:00'), { dirty: true }), red(G, W(7, '04:00'), [T('b')]),             // unmatched: a dirty tree
  ])
  const s = span(h)
  const se = s.smokeEscapes
  assert.deepEqual([se.repo, se.checkout, se.since, se.until], [REPO, h.repo, '2026-09-02T14:00:00.000Z', '2026-09-09T14:00:00.000Z'])
  assert.deepEqual(se.escapes.map((e) => [e.sha, e.rollout, e.pr, e.reach, e.failing, e.attributed]), [
    [A, 'ra', 7, 'mac', [T('b'), T('w'), T('z')], { [H]: [T('b')] }],
    [B, 'rb', 7, 'direct', [T('c')], { [H]: [T('c')] }],
    [C1, 'rb', 7, 'direct', [T('e')], {}], [C2, 'rb', 7, 'direct', [T('e')], {}],
    [O, 'rb', 7, 'mac', [T('b')], {}],
  ])
  assert.equal(se.escapes[0].at, W(4, '01:00').replace(':00Z', ':00.000Z'), 'a sha red twice is its first red')
  assert.deepEqual([se.byReach, se.hubs, se.widen, se.unattributed, se.walkers, se.unmatched],
    [{ mac: 2, direct: 3 }, [{ hub: H, escapes: 2, tests: [T('b'), T('c')], widen: true }], [H], 5, 1, 3],
    'the walker w is unattributed and counted in walkers')
  for (const c of ['smokeEscapes: attribution reads the checkout\'s tests/fast-tier.map as it is now',
    'smokeEscapes: src/old.py, a hub a verify\'s selection names, has no HUB line in today\'s map'])
    assert.ok(s.cannotShow.some((x) => x.startsWith(c)), c)
  assert.ok(!s.flags.some((f) => f.startsWith('smokeEscapes')), JSON.stringify(s.flags))

  // smoke-widen: h alone widens (never g); a repeat prints its first outcome, the next Reflection cites the open task
  const sp1 = path.join(h.out, 'span.json')
  const slug = 'thread-skill-smoke-widen-h-2026-09-10'
  assert.equal(ok(h, widenArgs(h, sp1)).stdout, `filed ${slug}\n`)
  const [rule, shape] = pyOut(h, 'print(json.dumps([m.SMOKE_WIDEN_RULE, m.SMOKE_WIDEN_SHAPE]))', [REFLECT, null])
  const [key] = ids(h, [['w', rule, shape.replace('%s', H)]])
  const text = fs.readFileSync(path.join(h.tasks, `${slug}.md`), 'utf8')
  for (const words of [`\nbug_key: ${key}\n`, `add ${T('b')}, ${T('c')} to the \`${H} SMOKE\` line`, 'reach direct): tests/c.test.sh'])
    assert.ok(text.includes(words), words)
  const props = () => rlines(h).filter((l) => l.kind === 'proposal').map((l) => [l.reflection, l.id, l.vaultTask, l.filed, l.rollouts])
  assert.deepEqual(props(), [[s.reflection, key, slug, true, ['ra', 'rb']]])
  assert.equal(ok(h, widenArgs(h, sp1)).stdout, `filed ${slug}\n`, 'a repeat prints the first outcome')
  const U2 = '2026-09-16T14:00:00.000Z'
  assert.equal(ok(h, widenArgs(h, respan(h, sp1, RID(2), { until: U2 }))).stdout, `cites ${slug}\n`)
  // both Reflections closed (their close lines by hand, as close would write them) and the task landed: quiet
  const closeLine = (id, until) => `${JSON.stringify({ v: 1, ts: until, kind: 'reflection', id, since: s.since, until })}\n`
  fs.appendFileSync(reflectionsFile(h), closeLine(s.reflection, s.until) + closeLine(RID(2), U2))
  setStatus(path.join(h.tasks, `${slug}.md`), 'done')
  const n = props().length
  assert.equal(ok(h, widenArgs(h, respan(h, sp1, RID(3), { until: '2026-09-23T14:00:00.000Z' }))).stdout,
    `quiet ${H}: [[${slug}]] (done) answered its escapes to ${U2}: nothing filed until a new escape\n`)
  assert.equal(props().length, n, 'no proposal line')
})

test('smoke-widen: no widen, another repo\'s, a missing or null block or a widen whose escapes name no rollout write nothing; window_flags holds an escape to the week', (t) => {
  const h = setup(t)
  const sp = (block) => {
    const p = fakeSpan(h, RID(1), [])
    const doc = JSON.parse(fs.readFileSync(p, 'utf8'))
    if (block !== 'absent') doc.smokeEscapes = block
    fs.writeFileSync(p, JSON.stringify(doc))
    return p
  }
  const escape = (rollout) => ({ sha: sha('a'), at: W(4, '01:00'), pr: 7, rollout, task: 't', reach: 'mac', failing: [T('b')], attributed: { [H]: [T('b')] } })
  const block = (repo, widen, rollout = 'ra') => ({ repo, checkout: '/x', since: '2026-09-02T14:00:00.000Z', until: '2026-09-09T14:00:00.000Z',
    escapes: [escape(rollout)], hubs: [{ hub: H, escapes: 2, tests: [T('b')], widen: true }], widen, unattributed: 0, unmatched: 0 })
  assert.equal(ok(h, widenArgs(h, sp(block(REPO, [])))).stdout, `no smoke list widens on ${REPO}: nothing filed\n`)
  assert.equal(ok(h, widenArgs(h, sp(block('o/r', [H])))).stdout,
    'smokeEscapes read o/r, not lachyts/thread-skill: 1 widen(s) reported in step 17, nothing filed\n')
  for (const b of ['absent', null]) assert.equal(reflect(h, widenArgs(h, sp(b))).status, 2, String(b))
  const none = reflect(h, widenArgs(h, sp(block(REPO, [H], null))))
  assert.equal(none.status, 2)
  assert.match(none.stderr, /smoke-widen: src\/h\.py widens \(escapes 2\), but no escape it counts names a rollout/)
  assert.deepEqual([fs.existsSync(path.join(h.tasks, 'thread-skill-smoke-widen-h-2026-09-11.md')), rlines(h)], [false, []],
    'nothing written')
  const doc = (at) => ({ since: '2026-09-02T14:00:00.000Z', until: '2026-09-09T14:00:00.000Z', rollouts: [],
    smokeEscapes: { escapes: [{ at }] }, cannotShow: [], flags: [] })
  const [out, inside] = pyOut(h, 'print(json.dumps([m.window_flags(d, {}) for d in a]))', [REFLECT, [doc('2026-09-01T14:00:00.000Z'), doc(W(4, '01:00'))]])
  assert.deepEqual(out, ['window: smokeEscapes.escapes holds 1 row(s) outside [2026-09-02T14:00:00.000Z, 2026-09-09T14:00:00.000Z], the first at 2026-09-01T14:00:00.000Z: a reader read past its window'])
  assert.deepEqual(inside, [])
})
