// The Readiness grade's prose contract (p25-2; ADR 0041): skills/_shared/readiness-grade.md is the grading agents'
// brief and the ranking's prose, skills/_shared/scripts/estate-rank.py does the deterministic half, and CONTEXT.md
// words the terms. Fourteen rules pin them to each other:
//   c1  the doc's twelve `##` headings, in order (orient-all's SKILL.md and this test cite them).
//   c2  the grade names agree three ways: the doc's § The grade bullets, the script's GRADES and the bold names in
//       CONTEXT.md **Readiness grade**.
//   c3  § The ranking's `| Constant | Value |` table equals the script's constants, name for name and value for value
//       (a change the weekly Reflection's grade accuracy calls for lands in one place).
//   c4  § The Unpark offer names both SNOOZE_KEYS and SNOOZE_DAYS, the writer's `snooze <project> --clear` and its
//       sibling `unpark <project>` and `kill <project>` writes, which clear both keys in the same save as their status
//       write (a re-parked project must not come back snoozed), each accepted by the script's own parser; GATE_KINDS
//       equals the keys of gated_inputs.py's sweep (one gate vocabulary).
//   c5  § The ranking states the six-step key in order, crowned meaning standing crowned "never the `crowned:` date",
//       and ADR 0041 § Build rulings names the order and the doc.
//   c6  § Shape cites execution-fit.md read with every decision answered; § The raise states both steps; § Each decision
//       requires 2 to 4 options with the recommendation one of them; § The grade cites grill-fit.md steps 2(a) and 2(b)
//       and orient § 2 Open forks rather than restating either, and draws its three kinds of fork with their `owner`;
//       § Each decision's `owner` keeps `gate`, a credential, an irreversible step and any sign-off off the ruled kinds
//       (ADR 0008), spend alone `priorities` (Chorus ADR 0108 d4), with `goal` and `stakes`, and a fork the code or
//       research settles `technical` whatever the confidence (ADR 0061); § The grade makes a decision he could answer
//       only with the project's design in view Orient, never a One call, and a `parallel` or `serial` task whose live
//       check needs a child agent or a question its runner lacks (a workflow agent holds neither, a Leg neither by
//       rule) never Ready, a `session` task never raised by it (p51-4, Watch b6c4c33c);
//       § What the agent reads cites CONTEXT.md
//       **Thread home** with all three homes (the repo, the ~/Projects folder, _shared/threads) and open's
//       § Repo-thread lookup, so a project with no code repo still has its thread read.
//   c7  CONTEXT.md has **Ranked slate**, and **Readiness grade** says low confidence raises the grade (no scan-only
//       first pass).
//   c8  § Dependencies names every `blockedBy` why the script can emit, its HOLD_WHYS.
//   c9  the Grade log's enums (p25-4): run_record.py's GRADE_NAMES, GRADE_SHAPES, GRADE_SIZES, GRADE_GATES and
//       RAISE_WHYS equal the script's GRADES, SHAPES, SIZE_MINUTES keys, GATE_KINDS and RAISE_WHYS (run_record stays at
//       python 3.8 and loads no sibling, so it keeps its own copy).
//   c10 the Drop grade (p50-3, ADR 0077 d4): § The grade's **Drop's evidence.** names the script's DROP_QUESTION, both
//       DROP_OPTIONS, both DROP_REASONS, the `doubt` raise and the recorded-answer rule; § Output names `drop`.
//   c11 plain words (p60-6): § Each decision's **Plain words, whether before how.** says a term is said in full the
//       first time ("your Oura ring's morning read"), a Grill asks first the decision that could make the rest moot
//       (whether he wants it before how), and names the ranker's `terms[]` (tests/estate-rank.test.mjs R11 pins the
//       script side).
//   c12 saving research is no fork (p62-3): § The grade says filing research in the vault is never raised for the
//       save, which is no sign-off, since research saves without his yes (estate ADR 0026).
//   c13 a fork that rests on a probe (p68-1, ADR 0047's 2026-12-16 amendment): § The grade's **Probe first.** marks
//       `probeFirst` and keeps the fork's own grade, and names the `probe result:` line; § Each decision's `probeResult`
//       is never written by the grader; § The raise names `why: "probe first"`; § Dependencies holds on a probe in
//       flight or unread; § Output carries `probeFirst` and when to leave it off (tests/estate-rank.test.mjs R12 pins
//       the script side).
//   c14 a pick the brief hands him (p79-2, ADR 0047's 2026-12-28 amendment): § What the agent reads runs `estate-rank.py
//       picks`; § The grade's **A pick the brief hands him.** says such a task is not Ready and gives its three routes;
//       § Each decision keeps the brief's own noun in the question; § The raise names `why: "pick"`; § Output carries
//       both `picksSettled` forms and when to leave it off (tests/estate-rank.test.mjs R13 and R14 pin the script side).
//   c15 a task he filed himself (p83-1): § The raise names `filed`, the script's FILED_QUESTION and the `doubt` of a
//       Drop of one, which is never dropped unseen (tests/estate-rank.test.mjs R15 pins the script side).
// One pure function, check(files, consts), returns the failing rules; the script's constants come from a python child
// that loads estate-rank.py, gated_inputs.py and run_record.py by path (importing each runs no sibling and writes no
// bytecode).
// Each control mutates one place and must fail exactly its rule. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { collapse, readIf, root, section, slice } from '../lib/contract-text.mjs'

const DOC = 'skills/_shared/readiness-grade.md'
const SCRIPT = 'skills/_shared/scripts/estate-rank.py'
const GATED = 'skills/_shared/scripts/gated_inputs.py'
const RUN_RECORD = 'skills/_shared/scripts/run_record.py'
const CONTEXT = 'CONTEXT.md'
const ADR = 'docs/adr/0041-orient-all-runs-the-estate-pass.md'

const HEADINGS = ['Gradeable tasks', 'The grading agents', 'What the agent reads', 'The grade', 'Shape', 'Each decision',
  'The raise', 'Size, deadlines and review', 'Output', 'Dependencies', 'The ranking', 'The Unpark offer']
const CONSTANTS = ['GRADES', 'SHAPES', 'SIZE_MINUTES', 'DECISION_MINUTES', 'REVIEW_MINUTES', 'ATTENTION_FLOOR', 'OPTIONS_MIN',
  'OPTIONS_MAX', 'DUE_SOON_DAYS', 'SNOOZE_DAYS', 'SNOOZE_KEYS', 'GATE_KINDS', 'CONFIDENCE', 'OWNERS']
// The ranking key, in order: each numbered item's bold lead.
const KEY = [/^Parked homes last/, /^Due soon first/, /^Crowned homes first/, /^Leverage/, /^Home standing/, /^Home name, then slug/]

const PY = `
import importlib.util, json, sys
sys.dont_write_bytecode = True
def load(name, p):
    s = importlib.util.spec_from_file_location(name, p)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m
er, gi = load("thread_estate_rank", sys.argv[1]), load("thread_gated_inputs", sys.argv[2])
rr = load("thread_run_record", sys.argv[4])
out = {n: getattr(er, n) for n in json.loads(sys.argv[3])}
out["runRecord"] = {n: list(getattr(rr, n)) for n in ("GRADE_NAMES", "GRADE_SHAPES", "GRADE_SIZES", "GRADE_GATES")}
out["filedQuestion"] = er.FILED_QUESTION
out["raiseWhys"] = {"er": list(er.RAISE_WHYS), "rr": list(rr.RAISE_WHYS)}
out["HOLD_WHYS"] = er.HOLD_WHYS
for n in ("DROP_QUESTION", "DROP_OPTIONS", "DROP_REASONS"):
    out[n] = getattr(er, n)
out["sweepKeys"] = list(gi.sweep(""))
for key, argv, want in (("clears", ["snooze", "p", "--clear"], "snooze"), ("unparks", ["unpark", "p"], "unpark"),
                        ("kills", ["kill", "p"], "kill")):
    try:
        a = er.parse(argv)
        out[key] = a.verb == want and (key != "clears" or a.clear is True)
    except SystemExit:
        out[key] = False
print(json.dumps(out))
`
function constants() {
  const r = spawnSync('python3', ['-c', PY, path.join(root, SCRIPT), path.join(root, GATED), JSON.stringify(CONSTANTS), path.join(root, RUN_RECORD)],
    { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

const C = (s) => (s == null ? '' : collapse(s))
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A CONTEXT.md entry: its `- **<name>**` line up to the next top-level entry or heading.
const entry = (text, name) => slice(text, new RegExp(`^- \\*\\*${esc(name)}\\*\\*`), /^(- \*\*|#)/)
const sec = (text, name) => section(text, new RegExp(`^## ${esc(name)}$`))

// { fails: sorted rule names, details }; fails [] means every rule holds.
function check(files, consts) {
  const fails = new Set()
  const details = []
  const flag = (rule, why) => { fails.add(rule); details.push(`${rule}: ${why}`) }
  const need = (rule, name, text, patterns) => {
    if (!text) return flag(rule, `${name} is missing`)
    for (const p of patterns) {
      const hit = typeof p === 'string' ? text.includes(p) : p.test(text)
      if (!hit) flag(rule, `${name} does not contain ${p}`)
    }
  }
  const doc = files[DOC] ?? ''
  const context = files[CONTEXT] ?? ''
  const adr = files[ADR] ?? ''

  // c1: the twelve headings, in order.
  const heads = doc.split('\n').filter((l) => /^## /.test(l)).map((l) => l.slice(3).trim())
  if (JSON.stringify(heads) !== JSON.stringify(HEADINGS)) flag('c1', `${DOC} headings are ${JSON.stringify(heads)}`)

  // c2: the grade names, three ways.
  const docGrades = (sec(doc, 'The grade') ?? '').split('\n').map((l) => l.match(/^- \*\*(.+?)\*\*/)?.[1]).filter(Boolean)
  const ctxEntry = entry(context, 'Readiness grade') ?? ''
  const ctxGrades = [...C(ctxEntry).matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]).filter((n) => n !== 'Readiness grade')
  for (const [name, list] of [['the doc', docGrades], ['CONTEXT.md', ctxGrades]]) {
    if (JSON.stringify(list) !== JSON.stringify(consts.GRADES)) flag('c2', `${name} grades ${JSON.stringify(list)} ≠ GRADES ${JSON.stringify(consts.GRADES)}`)
  }

  // c3: the constants table.
  const ranking = sec(doc, 'The ranking') ?? ''
  const table = {}
  for (const l of ranking.split('\n')) {
    const m = l.match(/^\|\s*`([A-Z_]+)`\s*\|\s*`([^`]+)`\s*\|/)
    if (!m) continue
    try { table[m[1]] = JSON.parse(m[2]) } catch { table[m[1]] = `unparsed ${m[2]}` }
  }
  if (!/^\| Constant \| Value \|/m.test(ranking)) flag('c3', '§ The ranking has no | Constant | Value | table')
  if (JSON.stringify(Object.keys(table).sort()) !== JSON.stringify([...CONSTANTS].sort())) {
    flag('c3', `the table names ${JSON.stringify(Object.keys(table))}`)
  }
  for (const n of CONSTANTS) {
    if (n in table && JSON.stringify(table[n]) !== JSON.stringify(consts[n])) flag('c3', `${n}: doc ${JSON.stringify(table[n])} ≠ script ${JSON.stringify(consts[n])}`)
  }

  // c4: the snooze record and the gate vocabulary.
  const unpark = sec(doc, 'The Unpark offer')
  need('c4', '§ The Unpark offer', unpark, [...(consts.SNOOZE_KEYS ?? []).map((k) => `\`${k}\``), '`SNOOZE_DAYS`'])
  need('c4', '§ The Unpark offer', C(unpark), ['estate-rank.py snooze <project> --clear', 'estate-rank.py unpark <project>',
    'estate-rank.py kill <project>', 'The unpark and kill writes clear both keys in the same save as their status write'])
  if (consts.clears !== true) flag('c4', 'estate-rank.py snooze does not accept --clear')
  if (consts.unparks !== true) flag('c4', 'estate-rank.py has no unpark verb')
  if (consts.kills !== true) flag('c4', 'estate-rank.py has no kill verb')
  if (JSON.stringify(consts.GATE_KINDS) !== JSON.stringify(consts.sweepKeys)) {
    flag('c4', `GATE_KINDS ${JSON.stringify(consts.GATE_KINDS)} ≠ gated_inputs sweep keys ${JSON.stringify(consts.sweepKeys)}`)
  }

  // c5: the key, in order, and the ADR's ruling.
  const items = ranking.split('\n').map((l) => l.match(/^\d+\. \*\*(.+?)\*\*/)?.[1]).filter(Boolean)
  if (items.length !== KEY.length || !KEY.every((re, i) => re.test(items[i]))) flag('c5', `§ The ranking's key is ${JSON.stringify(items)}`)
  need('c5', '§ The ranking', C(ranking), ['never the `crowned:` date'])
  const rulings = C(section(adr, /^## Build rulings$/))
  need('c5', `${ADR} § Build rulings`, rulings, ['How the slate ranks', '`skills/_shared/readiness-grade.md` is canonical',
    /parked last[^.]*due within a fortnight[^.]*crowned[^.]*leverage/, '`status: crowned`'])

  // c6: the cited rules, never restated.
  need('c6', '§ Shape', C(sec(doc, 'Shape')), ['execution-fit.md', 'already answered', 'ruling (c)'])
  need('c6', '§ The raise', C(sec(doc, 'The raise')), ['0 is Ready, 1 is One call, 2 or more is Grill', /`low`[^.]*rises one step/,
    'Orient stays Orient'])
  need('c6', '§ Each decision', C(sec(doc, 'Each decision')), [/`options`[^.]*required[^.]*2 to 4/, /recommendation[^.]*one of the options/,
    "`gate` is never a task decision's owner", 'any sign-off (ADR 0008) is `yours`, never `technical` or `priorities`',
    'Chorus ADR 0108 d4', '- `goal`', '- `stakes`', '- `owner`',
    'research could settle is `technical` whatever the confidence, never `yours`'])
  const grade = C(sec(doc, 'The grade'))
  need('c6', '§ The grade', grade, ['grill-fit.md', 'step 2(a)', 'step 2(b)', 'orient § 2 Open forks', '*His*', '*Ruled now*',
    "*The session's*", '`owner`', "only with the project's design in view (its ADRs, CONTEXT.md, its thread) makes the task Orient, never a One call",
    "**The live check's tools.**", 'no native child-agent tool', 'no question tool',
    "it starts no subagent but each code-writing task's clean-room review (ADR 0040), and never calls the question tool (`skills/execute/legs.md` § Needs you)",
    'A `session` task runs in his own session, which holds both, so this rule never raises it',
    'A `parallel` or `serial` task whose check needs a child agent or a question, which the lead holds and its runner does not, is never Ready',
    'a decision of his (owner `yours`'])
  for (const own of ['**Resolvable**', 'bake a gate line', 'List the forks']) {
    if (grade.includes(own)) flag('c6', `§ The grade restates grill-fit.md ("${own}")`)
  }
  need('c6', '§ What the agent reads', C(sec(doc, 'What the agent reads')), ['**Thread home**', 'thread-placement.py home',
    '`~/Projects/<Area>/<Project>/THREAD.md`', '`_shared/threads/<slug>.md`', '§ Repo-thread lookup'])

  // c7: CONTEXT.md's terms.
  need('c7', 'CONTEXT.md **Ranked slate**', C(entry(context, 'Ranked slate')), ['Review load', 'Unpark offer', 'leverage'])
  need('c7', 'CONTEXT.md **Readiness grade**', C(ctxEntry), ['raises the grade one step'])
  if (/scan-only/.test(C(ctxEntry))) flag('c7', '**Readiness grade** still says scan-only')

  // c8: every hold why.
  const deps = sec(doc, 'Dependencies') ?? ''
  if (!(consts.HOLD_WHYS ?? []).length) flag('c8', 'HOLD_WHYS is empty')
  for (const why of consts.HOLD_WHYS ?? []) if (!deps.includes(`\`${why}\``)) flag('c8', `§ Dependencies does not name \`${why}\``)

  // c9: the Grade log's enums are the ranker's.
  const rr = consts.runRecord ?? {}
  for (const [mine, theirs] of [['GRADE_NAMES', consts.GRADES], ['GRADE_SHAPES', consts.SHAPES],
    ['GRADE_SIZES', Object.keys(consts.SIZE_MINUTES ?? {})], ['GRADE_GATES', consts.GATE_KINDS]]) {
    if (JSON.stringify(rr[mine]) !== JSON.stringify(theirs)) flag('c9', `run_record ${mine} ${JSON.stringify(rr[mine])} ≠ ${JSON.stringify(theirs)}`)
  }
  const raise = consts.raiseWhys ?? {}
  if (!(raise.er ?? []).length || JSON.stringify(raise.rr) !== JSON.stringify(raise.er)) {
    flag('c9', `run_record RAISE_WHYS ${JSON.stringify(raise.rr)} ≠ ${JSON.stringify(raise.er)}`)
  }

  // c10: the Drop grade's evidence, in the script's words.
  const evidence = slice(sec(doc, 'The grade') ?? '', /^\*\*Drop's evidence\.\*\*/, /^$/)
  need('c10', "§ The grade's **Drop's evidence.**", C(evidence), [consts.DROP_QUESTION ?? 'DROP_QUESTION',
    ...[...(consts.DROP_OPTIONS ?? ['DROP_OPTIONS']), ...(consts.DROP_REASONS ?? ['DROP_REASONS'])].map((x) => `\`${x}\``),
    'raised `doubt`', 'Rule (d) reads the recorded answer'])
  need('c10', '§ Output', sec(doc, 'Output'), ['"drop": {', 'Leave `drop` off every grade but Drop'])

  // c11: plain words, whether before how (p60-6).
  need('c11', '§ Each decision', C(sec(doc, 'Each decision')), ['said in full the first time', "your Oura ring's morning read",
    'could make the rest moot', 'whether he wants', '`terms[]`'])

  // c12: saving research is no fork (p62-3, estate ADR 0026).
  need('c12', '§ The grade', grade, ['Saving research is no fork', 'estate ADR 0026', 'never raised for the save',
    'the save is no sign-off'])

  // c13: a fork that rests on a probe is asked once the probe has run (p68-1, ADR 0047's 2026-12-16 amendment).
  need('c13', '§ The grade', grade, ['**Probe first.**', '`probeFirst`', "keep the fork's own grade", 'probe result:'])
  need('c13', '§ Each decision', C(sec(doc, 'Each decision')), ['`probeResult`', 'never written by the grader'])
  need('c13', '§ The raise', C(sec(doc, 'The raise')), ['`why: "probe first"`'])
  need('c13', '§ Dependencies', C(deps), ['in flight or unread included'])
  need('c13', '§ Output', sec(doc, 'Output'), ['"probeFirst":', 'Leave `probeFirst` off'])

  // c14: a pick the brief hands him is made, or its choices shown to him, before the run (p79-2).
  need('c14', '§ What the agent reads', C(sec(doc, 'What the agent reads')), ['estate-rank.py picks <note>...', 'the recall floor for a pick'])
  need('c14', '§ The grade', grade, ['**A pick the brief hands him.**', 'is not Ready', '*You can draw the choices now*',
    '*The choices need the build first*', '*You cannot draw them*', '`picksSettled`'])
  need('c14', '§ Each decision', C(sec(doc, 'Each decision')), ["keeps the brief's own noun", 'needs both nouns asked'])
  need('c14', '§ The raise', C(sec(doc, 'The raise')), ['`why: "pick"`', 'A Drop is recorded, never raised'])
  need('c14', '§ Output', C(sec(doc, 'Output')), ['"answered":', '"notAPick":', 'Leave `picksSettled` off'])

  // c15: a task he filed himself is asked, never started or dropped unseen (p83-1).
  need('c15', '§ The raise', C(sec(doc, 'The raise')), [`asks \`${consts.filedQuestion}\` (\`why: "filed"\`)`,
    'becomes the doubt\'s `Drop this task?` (`why: "doubt"`), so it is asked, never dropped unseen'])

  return { fails: [...fails].sort(), details }
}

const FILES = { [DOC]: readIf(DOC), [CONTEXT]: readIf(CONTEXT), [ADR]: readIf(ADR) }
const CONSTS = constants()

// Mutate one place: `from` must be present, so a control never passes vacuously.
function swap(files, rel, from, to) {
  assert.ok(files[rel]?.includes(from), `${rel} no longer holds ${JSON.stringify(from)}: update this control`)
  return { ...files, [rel]: files[rel].replace(from, to) }
}
// Every mention, where the doc names a thing more than once.
function swapAll(files, rel, from, to) {
  assert.ok(files[rel]?.includes(from), `${rel} no longer holds ${JSON.stringify(from)}: update this control`)
  return { ...files, [rel]: files[rel].replaceAll(from, to) }
}
const only = (files, consts, rules, what) => {
  const r = check(files, consts)
  assert.deepEqual(r.fails, rules, `${what}: ${r.details.join('\n')}`)
}

test('the doc, the script, CONTEXT.md and ADR 0041 agree (c1-c14)', () => {
  const r = check(FILES, CONSTS)
  assert.deepEqual(r.fails, [], r.details.join('\n'))
})

test('control c1: a renamed heading fails c1 alone', () => {
  only(swap(FILES, DOC, '## Gradeable tasks', '## Gradable tasks'), CONSTS, ['c1'], 'c1')
})

test('control c2: a grade CONTEXT.md names differently fails c2 alone', () => {
  only(swap(FILES, CONTEXT, '**Grill** (', '**Grills** ('), CONSTS, ['c2'], 'c2')
})

test('control c3: a table value that drifts from the script fails c3 alone', () => {
  only(swap(FILES, DOC, '`{"S": 30, "M": 80, "L": 180}`', '`{"S": 60, "M": 80, "L": 180}`'), CONSTS, ['c3'], 'c3')
})

test('control c4: a snooze key the doc no longer names, the clear step gone, a writer gone, or a gate kind the sweep lacks, fails c4 alone', () => {
  only(swapAll(FILES, DOC, '`snoozed_ready`', '`snoozed_count`'), CONSTS, ['c4'], 'c4 doc')
  only(swap(FILES, DOC, 'clear both keys in the same save as their status write', 'may clear both keys'), CONSTS, ['c4'], 'c4 clear doc')
  only(swap(FILES, DOC, 'estate-rank.py kill <project>', 'estate-rank.py kill'), CONSTS, ['c4'], 'c4 kill doc')
  only(FILES, { ...CONSTS, clears: false }, ['c4'], 'c4 clear script')
  only(FILES, { ...CONSTS, unparks: false }, ['c4'], 'c4 unpark script')
  only(FILES, { ...CONSTS, kills: false }, ['c4'], 'c4 kill script')
  only(FILES, { ...CONSTS, sweepKeys: ['spend', 'credential'] }, ['c4'], 'c4 sweep')
})

test('control c5: the crowned: date reading, or the ADR ruling gone, fails c5 alone', () => {
  only(swap(FILES, DOC, 'never the `crowned:` date', 'or the `crowned:` date'), CONSTS, ['c5'], 'c5 doc')
  only(swap(FILES, ADR, 'How the slate ranks', 'How it ranks'), CONSTS, ['c5'], 'c5 adr')
})

test('control c6: a dropped grill-fit citation, a thread home the reading list drops, a release ruled, `gate` an owner, a technical call kept by confidence, a design-in-view call left a One call, a live check its runner cannot run left Ready, or that rule unscoped from a session task, fails c6 alone', () => {
  only(swap(FILES, DOC, 'step 2(b)', 'its second half'), CONSTS, ['c6'], 'c6')
  only(swap(FILES, DOC, 'any sign-off (ADR 0008) is `yours`', 'a release (ADR 0008) is `yours`'), CONSTS, ['c6'], 'c6 sign-off')
  only(swap(FILES, DOC, "`gate` is never a task decision's owner: a process gate is no fork in the task's work, so a grade's\n  `gate` warns and reads as `yours`. ", ''),
    CONSTS, ['c6'], 'c6 gate')
  only(swap(FILES, DOC, '`~/Projects/<Area>/<Project>/THREAD.md`', 'its folder thread'), CONSTS, ['c6'], 'c6 thread home')
  only(swap(FILES, DOC, '`technical` whatever the confidence', '`technical` at high confidence'), CONSTS, ['c6'], 'c6 technical')
  only(swap(FILES, DOC, "design in view (its ADRs, CONTEXT.md, its thread) makes the task Orient", 'design in view is a One call'),
    CONSTS, ['c6'], 'c6 design in view')
  only(swap(FILES, DOC, 'does not, is never Ready', 'does not, may still be Ready'), CONSTS, ['c6'], 'c6 live-check tools')
  only(swap(FILES, DOC, 'A `session` task runs in his own session, which holds both, so this rule never raises it. ', ''),
    CONSTS, ['c6'], 'c6 live-check scope')
})

test('control c7: CONTEXT.md without **Ranked slate** fails c7 alone', () => {
  only(swap(FILES, CONTEXT, '- **Ranked slate**', '- **Slate**'), CONSTS, ['c7'], 'c7')
})

test('control c8: a hold why the doc no longer names fails c8 alone', () => {
  only(swap(FILES, DOC, '`cycle`', '`loop`'), CONSTS, ['c8'], 'c8')
})

test('control c9: a grade size run_record knows and the ranker does not, or a gate kind or raise why it lacks, fails c9 alone', () => {
  only(FILES, { ...CONSTS, runRecord: { ...CONSTS.runRecord, GRADE_SIZES: ['S', 'M', 'L', 'XL'] } }, ['c9'], 'c9 sizes')
  only(FILES, { ...CONSTS, runRecord: { ...CONSTS.runRecord, GRADE_GATES: ['spend', 'credential'] } }, ['c9'], 'c9 gates')
  only(FILES, { ...CONSTS, raiseWhys: { ...CONSTS.raiseWhys, rr: CONSTS.raiseWhys.rr.filter((w) => w !== 'probe first') } },
    ['c9'], 'c9 raise whys')
})

test('control c10: the recorded-answer rule dropped from the Drop evidence fails c10 alone', () => {
  only(swap(FILES, DOC, 'reads the recorded answer, so', 'reads the note, so'), CONSTS, ['c10'], 'c10')
})

test('control c11: a term merely explained, a Grill order without the moot rule, or the rows sent to warnings[], fails c11 alone', () => {
  only(swap(FILES, DOC, 'said in full the first time', 'explained'), CONSTS, ['c11'], 'c11 in full')
  only(swap(FILES, DOC, 'could make the rest moot', 'comes first'), CONSTS, ['c11'], 'c11 moot')
  only(swap(FILES, DOC, '`terms[]`', '`warnings[]`'), CONSTS, ['c11'], 'c11 rows')
})

test('control c12: a task raised for saving its research fails c12 alone', () => {
  only(swap(FILES, DOC, 'never raised for the save', 'raised to One call for the save'), CONSTS, ['c12'], 'c12')
})

test('control c13: a probe-first task graded Orient by hand, or a grader told to write the result, fails c13 alone', () => {
  only(swap(FILES, DOC, "keep the fork's own grade", 'grade it Orient yourself'), CONSTS, ['c13'], 'c13 grade')
  only(swap(FILES, DOC, '`probe` and `probeResult`: never written by the grader', '`probe` and `probeResult`: the grader writes them'),
    CONSTS, ['c13'], 'c13 result')
})

test('control c14: a handed-over pick left Ready, a question free to lose its noun, or a Drop raised for one fails c14 alone', () => {
  only(swap(FILES, DOC, 'nobody has made is not\nReady', 'nobody has made is\nReady'), CONSTS, ['c14'], 'c14 grade')
  only(swap(FILES, DOC, "keeps the brief's own noun", 'uses any words'), CONSTS, ['c14'], 'c14 noun')
  only(swap(FILES, DOC, 'is recorded, never raised', 'is raised too'), CONSTS, ['c14'], 'c14 drop')
})

test('control c15: a filed task dropped unseen, or a question the ranker does not ask, fails c15 alone', () => {
  only(swap(FILES, DOC, 'so it is asked,\nnever dropped unseen', 'so it is dropped'), CONSTS, ['c15'], 'c15 drop')
  only(FILES, { ...CONSTS, filedQuestion: 'Start it?' }, ['c15'], 'c15 question')
})
