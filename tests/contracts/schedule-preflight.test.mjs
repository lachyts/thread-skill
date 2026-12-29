// Schedule runs a Pre-flight (ADR 0047, p29-5): skills/schedule/SKILL.md § 1.5 grades every task still to start and
// settles the decisions it hides with Lachy in one round, before anything writes a rollout note, and runs no plan gate.
// Its script half is tests/estate-dispatch.test.mjs (D17-D21), tests/estate-rank.test.mjs (R6),
// tests/estate-scan.test.mjs (18) and tests/engine-snapshot.test.sh (G4); this file pins the prose. Twenty rules:
//   p1  § 1.5 sits between steps 1 and 2 and names its commands: estate-scan.py with --deadline 0, `slices --tasks
//       <graded set>` with `--superseding <prior>`, estate-rank.py rank, readiness-grade.md § The grading agents,
//       `estate-dispatch.py preflight` and `record ... --by schedule`; step 5 rewords the rank's `terms[]` rows
//       before step 6 logs (p60-6).
//   p2  the sets: a carried task that has started is kept (never graded) and passed as --kept; a carried task still
//       queued is graded; every preflight call passes the same --rank, --scan, --tasks (every candidate) and --kept.
//   p3  the round: no question for a Ready, Orient or kept task, nor for a task already out through an Orient
//       dependency, nor for an `unreadable` one or a task out through one; one question per call, its recommendation first; each One call's and Grill's answer recorded
//       before step 6; a One call or Grill whose record refuses stays undecided; the ungraded question recommends
//       `Leave it out`, and its answer is never recorded (`Leave it out` decides nothing; the next schedule asks
//       again), as ADR 0047 § Build rulings says too.
//   p4  what leaves: Orient tasks with their Dependent closure; a task left out unstamped, or, carried and queued,
//       through step 6's `reconcile-rollout.py defer`; step 8's left-out block points an Orient one at /thread:orient
//       and names an `unreadable` one with its reason; a task named decided whose note records no answer leaves as
//       `unrecorded` (p51-4), and orient-all § 6 answer 16 says so.
//       Step 5's dependency-cycle leavers go the same way: a carried `queued` one through step 6's `defer`, whose
//       sentence names them (the carry takes every task still linked to the prior).
//   p5  under orient-all: no grading agent, no round, no log; --tasks is step 1's candidates and --decided
//       the prompt line's slugs among them, and the fork writes its queue's ruled calls (`decided-for-you`, ADR 0054); orient-all § 6 answers it in item 16 and its prompt carries the line (the
//       decided slugs among entry.members); orient-all § 8 lists each leaver by its why (waiting on your answer, its
//       /thread:orient pointer, depends on [[<via>]], could not be read for an `unreadable` one); no § 1.5 or S3.5 line
//       names --regenerate.
//   p6  § 1.5 runs no plan gate (ADR 0030) and names no Workflow and no task.workflow.js.
//   p7  the Grade log: § 1.5's log runs on every run that grades, all but an orient-all fork, and never says
//       "standalone"; CONTEXT.md **Grade log** names schedule's Pre-flight; run_record.py's Grade log paragraph names
//       schedule § 1.5.
//   p8  step 8's report blocks are `Checklist —`: no `Pre-flight —`, "step 8's pre-flight" or "gated pre-flight" is
//       left in schedule, and CONTEXT.md **Pre-flight**'s Avoid clause names `Checklist —`.
//   p9  readiness-grade.md and vault-grammar.md state the exception: a carried task still queued is gradeable at the
//       Pre-flight, and one that has started stays in flight.
//   p10 the serial path: S3.5 sits between S3 and S4, runs step 1.5, and a leaver re-runs S2 and S3; S7 lists the
//       Pre-flight line and its left-out tasks with /thread:orient.
//   p11 the empty queue stops before step 2, keeps the `## Decisions` bullets and the Grade log lines, and names
//       § 0's **Put back**.
//   p12 cross-version (ADR 0043; ADR 0047 § Build rulings): every span that runs a prior-root verb in schedule uses
//       only the flags every snapshot a live prior can name has (carry --from/--to/--dry-run, defer --tasks/--rollout,
//       resume --rollout, the canary's check-all and retire --rollout, close-score --rollout/--close, speed-hold
//       --rollout, p54-13), each verb seen with flags at least once; § 0's *The prior's root* says "twelve commands" and
//       names `defer`; step 6's defer runs
//       from "the same prior's root" "before the carry".
//   p13 § 1.5 step 3 mends a task whose note does not parse through `next-action.py mend <slug>`, the one writer of the
//       quoting rule, and holds no `as one Edit` (a hand copy of it).
//   p14 a gate the grade names and the sweep misses is asked ahead (p56-2, ADR 0034): § 1.5 step 7 passes
//       `--ask-gates`; § 1.5's intro, **The round.** and its **A gate the grade names** paragraph put the sign-off
//       (no recommendation, the act shown with the question, a typed answer that signs nothing writes nothing, spend
//       never read, an extra's skipped); **The final call.** and step 8 name `unsigned`; the orient-all form and Under
//       the chain item 4 pass no `--ask-gates`, so it is first seen mid-run there; § 3.6's **Signed ahead, or named by
//       the grade** stamps a signed task, lets a bullet sign its own kind alone and never dismisses a `swept` hit; S3.5
//       and orient §§ 6 and 7 name the sign-offs and the `unsigned` leavers; ADR 0034's dated line and
//       readiness-grade.md's `gates` say so.
//   p15 every Drop is asked at the Pre-flight (p50-3, ADR 0077 § Build rulings): **The round.** asks `Drop this task?`
//       and never leaves one out unseen; **Record each answer at once** runs `drop --task <slug> --why <decision.why>
//       --by schedule` on a Drop it; **The final call.** names `drop` and `dropped`; step 8's count line has `<d> Drop`;
//       and ADR 0077 § Build rulings says a Drop at schedule is asked.
//   p16 a hands-on step holds its task (p67-2, ADR 0034): § 1.5's **A hands-on step** sits after **The sets.** and
//       before **Grade.**, reads `gated_inputs.py hands-on` (`held[]`, `done[]`, a started carried task never read or
//       held), passes `--hands-on` on every `preflight` call (out as `hands-on`, its dependants as `dependency`, a
//       carried `queued` one through step 6's `defer`), writes its line and the step-dependant form at once, puts no
//       question and does not run on § Serial path; the empty graded set keeps the candidates less each held task;
//       S3.5, **The final call.**, step 7's line, the orient-all form, step 8 and orient-all § 8 name it.
//   p17 a fork that rests on a probe is asked once its probe has run (p68-1, ADR 0047's 2026-12-16 amendment): § 1.5's
//       **A fork that rests on a probe** sits after **A hands-on step** and before **Grade.**, puts no question, sends
//       an uncut probe-first task to orient's cut, routes a cut build out as `probe` (no `## Waits on` line; the next
//       schedule, ADR 0078 d6, or pass takes it) or as `waits` (its line at step 7), and puts the fork in the first
//       Pre-flight after the probe lands with its result; **The final call.**, step 8's two lines and orient-all § 8
//       (the `probe` leaver, and a probe-bound row never read as waiting on his answer) name it; ADR 0047's amendment
//       holds his pick and its Decided for him lines.
//   p18 a credential the note declares is asked before the run (p79-1, ADR 0034's 2026-12-27 amendment): § 1.5's
//       **A credential the note declares** sits after **A gate the grade names** and before **The final call.**, reads
//       with or without `--ask-gates`, writes one verbatim bullet per yes, removes the pending bullet it signs, sends a
//       ruling to § 3.6's **A ruled declaration** and writes each `line` where no round is put; a parallel `preflight`
//       passes `--repo`; **The final call.** puts a question the round did not; the chain, the Stops pass, the
//       orient-all form and orient-all § 6 answers 9 and 16 cite it, and orient-all § 8 and step 8 name the leaver;
//       § 3.6's paragraph of that name, after the four class paragraphs, gives its three outcomes (held, signed,
//       recorded by its class: still stamped, its Planner line still written); asking.md and ADRs 0034 and 0063 say so.
//   p19 a pick the brief hands him is asked before the run (p79-2, ADR 0047's 2026-12-28 amendment): § 1.5's **A pick the
//       brief hands him** sits after **A fork that rests on a probe** and before **Grade.**; step 5's and orient-all
//       § 2's rewords keep the brief's noun; **The final call.** names a Drop he kept with an open pick and sends the
//       picks a grade settled to step 8, whose block has a line for each and prints with nothing left out; the
//       orient-all form returns them, S7 lists them, orient-all § 8 names the leaver, and ADR 0047 holds the rule.
//   p20 a task he filed waits for his word (p83-1): § 1's **A task he filed** runs `estate-dispatch.py place --by
//       schedule` before the Pre-flight only on words of his own, never on a `--tasks` an agent composed; § 1.5 places
//       one he agreed to between its `record` and **The final call.**, never on a `Not now…`; step 7, its **Join** and
//       S6 never stamp a note that still carries the marker; and § 1.2's sweep never joins one.
// One pure function, check(files), returns the failing rules; every control mutates one place and fails exactly its
// rule. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, FENCE, readIf, section, slice } from '../lib/contract-text.mjs'

const SCHEDULE = 'skills/schedule/SKILL.md'
const ORIENT_ALL = 'skills/orient-all/SKILL.md'
const CONTEXT = 'CONTEXT.md'
const RUN_RECORD = 'skills/_shared/scripts/run_record.py'
const GRADE = 'skills/_shared/readiness-grade.md'
const GRAMMAR = 'skills/_shared/vault-grammar.md'
const ADR = 'docs/adr/0047-schedule-runs-a-pre-flight.md'
const ADR34 = 'docs/adr/0034-a-gate-never-holds-an-unattended-rollout.md'
const ADR63 = 'docs/adr/0063-a-declared-test-credential-signs-itself.md'
const ASKING = 'skills/_shared/asking.md'
const ORIENT = 'skills/orient/SKILL.md'
const ADR77 = 'docs/adr/0077-agents-file-undated-tasks-and-orient-all-drops-stale-ones.md'
const FILES = Object.fromEntries([SCHEDULE, ORIENT_ALL, CONTEXT, RUN_RECORD, GRADE, GRAMMAR, ADR, ADR34, ADR63, ASKING, ORIENT, ADR77]
  .map((f) => [f, readIf(f)]))

// The flags each prior-root command has had since the first Engine snapshot (ADR 0047 § Build rulings).
const PRIOR_VERBS = [
  { name: 'carry', re: /reconcile-rollout\.py carry\b/, flags: ['--from', '--to', '--dry-run'] },
  { name: 'defer', re: /reconcile-rollout\.py defer\b/, flags: ['--tasks', '--rollout'] },
  { name: 'resume', re: /reconcile-rollout\.py resume\b/, flags: ['--rollout'] },
  { name: 'check-all', re: /git-env-canary\.py check-all\b/, flags: ['--rollout'] },
  { name: 'retire', re: /git-env-canary\.py retire\b/, flags: ['--rollout'] },
  { name: 'close-score', re: /close-score\.py\b/, flags: ['--rollout', '--close'] },
  { name: 'speed-hold', re: /reconcile-rollout\.py speed-hold\b/, flags: ['--rollout'] },
]

const C = (s) => (s == null ? '' : collapse(s))
const sec = (text, re) => section(text ?? '', re) ?? ''
const lineIndex = (text, re) => (text ?? '').split('\n').findIndex((l) => re.test(l))
// Every command span: each inline code span outside a fence, and each fenced line whole.
function spans(text) {
  const out = []
  let fence = false
  for (const l of (text ?? '').split('\n')) {
    if (FENCE.test(l)) { fence = !fence; continue }
    if (fence) out.push(l)
    else for (const m of l.matchAll(/`([^`]+)`/g)) out.push(m[1])
  }
  return out
}

// { fails: sorted rule names, details }; fails [] means every rule holds.
function check(files) {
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
  const never = (rule, name, text, patterns) => {
    for (const p of patterns) {
      const hit = typeof p === 'string' ? (text ?? '').includes(p) : p.test(text ?? '')
      if (hit) flag(rule, `${name} contains ${p}`)
    }
  }
  const sch = files[SCHEDULE] ?? ''
  const pfRaw = sec(sch, /^### 1\.5\. Pre-flight/)
  const pf = C(pfRaw)
  const para = (label) => C(pfRaw.split(/\n\s*\n/).find((p) => p.startsWith(label)) ?? '')
  const round = para('**The round.**')
  const record = para('**Record each answer at once**')
  const final = para('**The final call.**')
  const empty = para('**An empty queue.**')
  const form = para('**The orient-all form.**')
  const s0 = C(sec(sch, /^### 0\. /))
  const s6 = C(sec(sch, /^### 6\. /))
  const s8 = C(sec(sch, /^### 8\. /))
  const serialRaw = sec(sch, /^## Serial path$/)
  const serial = C(serialRaw)
  const s35 = C(serialRaw.split(/\n\s*\n/).find((p) => p.startsWith('**S3.5. Pre-flight.**')) ?? '')
  const s7 = C(serialRaw.split(/\n\s*\n/).find((p) => p.startsWith('**S7. Summary.**')) ?? '')

  // p1: where it sits, and its commands.
  const i1 = lineIndex(sch, /^### 1\. /)
  const i15 = lineIndex(sch, /^### 1\.5\. Pre-flight \(ADR 0047\)$/)
  const i2 = lineIndex(sch, /^### 2\. /)
  if (i1 < 0 || i15 < 0 || i2 < 0 || !(i1 < i15 && i15 < i2)) flag('p1', `§ 1.5 is not between steps 1 and 2 (${i1}, ${i15}, ${i2})`)
  need('p1', '§ 1.5', pf, ['estate-scan.py --deadline 0', 'estate-dispatch.py slices', '--tasks <graded set>',
    '[--superseding <prior>]', 'estate-rank.py rank', 'readiness-grade.md` § The grading agents', 'estate-dispatch.py preflight',
    'estate-dispatch.py record', '--by schedule', '`terms[]`', 'before step 6 logs'])

  // p2: the sets, and the same four flags on every preflight call.
  need('p2', '§ 1.5', pf, ['line whose state is not `queued`', 'a carried task still queued is graded like any other',
    '--tasks <every candidate> [--kept <each kept slug>]',
    'Every later `preflight` call in this run passes the same `--rank`, `--scan`, `--tasks` and `--kept`'])

  // p3: the round and the records.
  need('p3', '§ 1.5 **The round.**', round, ['one question per call', 'its recommendation first',
    'A Ready, Orient or kept task gets no question',
    'a task already out through an Orient dependency (directly or through others) is never asked',
    'An `unreadable` task, and every task out through one, is never asked either'])
  need('p3', '§ 1.5 **Record each answer at once**', record, ["a One call's or a Grill's, before step 6 writes anything",
    'A One call or Grill whose `record` refuses stays undecided', "An ungraded task's answer is never recorded",
    '`Leave it out` (recommended) decides nothing, so the next schedule asks again'])
  const adrRulings = C(sec(files[ADR], /^## Build rulings$/))
  need('p3', 'ADR 0047 § Build rulings', adrRulings, ['**A task already out through an Orient dependency is never asked.**',
    'is asked `Leave it out` (recommended) or `Queue it as it stands`', 'The answer governs this run alone and is never recorded'])
  never('p3', 'ADR 0047 § Build rulings', adrRulings, ['the answer is recorded through `record --by schedule`'])

  // p4: what leaves, and how.
  need('p4', '§ 1.5', pf, ['Orient tasks stay out with their Dependent closure'])
  need('p4', '§ 1.5 **The final call.**', final, ['leaves now: no `rollout:` stamp, no `## Queue` row, no `## File-sets` line',
    "A carried `queued` task in `out[]` leaves through step 6's `defer`",
    'A task out as `unrecorded` (p51-4) was named decided, but its note holds no `## Decisions` bullet'])
  need('p4', 'step 6', s6, ['reconcile-rollout.py defer --tasks'])
  const s5 = C(sec(sch, /^### 5\. /))
  need('p4', 'step 5', s5, ["A dependency cycle's `queued` members and their dependants leave before step 6, unstamped and named in step 8, " +
    "a carried `queued` one through step 6's `defer`"])
  const deferAt4 = s6.indexOf('reconcile-rollout.py defer --tasks')
  need('p4', "step 6's defer sentence", deferAt4 < 0 ? '' : s6.slice(s6.lastIndexOf('. ', deferAt4), deferAt4),
    ["§ 1.5's final `out[]` (with § 3's re-runs) or step 5's cycle leavers hold a carried `queued` task"])
  const left = C(slice(sec(sch, /^### 8\. /), /^\*\*Pre-flight's left-out tasks\.\*\*/, /^\*\*Checklist — /) ?? '')
  need('p4', "step 8's **Pre-flight's left-out tasks.**", left, ['graded Orient: /thread:orient [[<home>]]', 'depends on [[x]]',
    'waiting on your answer', 'deferred out of it at step 6', 'unreadable (',
    '[[task-x]] — graded Drop (it duplicates [[task-y]]: <why>), waiting on your answer: the next schedule asks it again',
    '[[task-z]] — dropped at your answer (it looks stale: <why>): the nightly sweep archives it; set its status back to open to undo'])

  // p5: under orient-all.
  need('p5', '§ 1.5 **The orient-all form.**', form, ['no grading agent', 'no round', 'no `log`',
    '--tasks <step 1\'s candidates>', 'among them', 'Pre-flight: rank <R>, scan <S>, decided <slugs or none>',
    'estate-dispatch.py decided-for-you --rank <R> --tasks <its queue[]> --by orient-all --write'])
  const oa = files[ORIENT_ALL] ?? ''
  const answers = slice(sec(oa, /^### 6\. /), /^3\. \*\*Schedule's questions, answered\.\*\*/, /^4\. /) ?? ''
  const item16 = C(slice(answers, /^ {3}16\. /, /^ {3}\d+\. /) ?? '')
  need('p5', 'orient-all § 6 answer 16', item16, ["schedule's Pre-flight", 'no grading agent, no round and no Grade log line',
    'among them'])
  need('p4', 'orient-all § 6 answer 16', item16, ['named decided whose note holds no record of an answer (`unrecorded`'])
  need('p5', 'orient-all § 6', C(sec(oa, /^### 6\. /)), ['Pre-flight: rank $S/rank.json, scan $S/scan.json',
    'among entry.members'])
  need('p5', 'orient-all § 8', C(sec(oa, /^### 8\. /)), ['waiting on your answer', 'listed by the `why` the fork returns',
    '`/thread:orient [[<home>]]`', 'depends on [[<via>]]', '`unreadable` as "could not be read', '`unrecorded` as "answered, but',
    '`drop` as "graded Drop, waiting on', '`dropped` as "dropped at your answer"'])
  for (const [name, text] of [['§ 1.5', pfRaw], ['S3.5', s35]]) never('p5', name, text, ['--regenerate'])

  // p6: no plan gate.
  need('p6', '§ 1.5', pf, ['runs no plan gate', 'ADR 0030'])
  never('p6', '§ 1.5', pf, ['Workflow', 'task.workflow.js'])

  // p7: the Grade log.
  need('p7', '§ 1.5', pf, ['On every run that grades, all but an orient-all fork,'])
  never('p7', '§ 1.5', pf, [/standalone/i])
  const context = files[CONTEXT] ?? ''
  need('p7', 'CONTEXT.md **Grade log**', C(slice(context, /^- \*\*Grade log\*\*/, /^(- \*\*|#)/)), ['schedule Pre-flight',
    '`estate-dispatch.py log`'])
  const rr = C((files[RUN_RECORD] ?? '').split(/\n\s*\n/).find((p) => p.startsWith('grades.jsonl holds the Grade log')) ?? '')
  need('p7', 'run_record.py Grade log paragraph', rr, ['schedule § 1.5'])

  // p8: Checklist.
  never('p8', SCHEDULE, sch, ['Pre-flight —', "step 8's pre-flight", 'gated pre-flight'])
  need('p8', SCHEDULE, sch, ['**Checklist — gated tasks.**', '⚠️ Checklist — '])
  need('p8', 'CONTEXT.md **Pre-flight**', C(slice(context, /^- \*\*Pre-flight\*\*/, /^(- \*\*|#)/)), ['"Checklist —"'])

  // p9: the exception, stated where the grading and the grammar live.
  const gradeable = C(sec(files[GRADE], /^## Gradeable tasks$/))
  need('p9', 'readiness-grade.md § Gradeable tasks', gradeable, ["At schedule's Pre-flight on a supersede, a carried task still queued",
    '(`--superseding`, ADR 0047)', 'one that has started stays `in flight`'])
  const inFlight = C(sec(files[GRAMMAR], /^## In flight$/))
  need('p9', 'vault-grammar.md § In flight', inFlight, ['a carried task still queued', 'one that has started stays in flight',
    '`still_to_start`'])

  // p10: the serial path.
  const iS3 = serialRaw.indexOf('**S3. Live chains.**')
  const iS35 = serialRaw.indexOf('**S3.5. Pre-flight.**')
  const iS4 = serialRaw.indexOf('**S4. Gates.**')
  if (iS3 < 0 || iS35 < 0 || iS4 < 0 || !(iS3 < iS35 && iS35 < iS4)) flag('p10', `S3.5 is not between S3 and S4 (${iS3}, ${iS35}, ${iS4})`)
  need('p10', 'S3.5', s35, ['runs step 1.5', 're-runs S2 and S3', "§ 1.5's orient-all form"])
  need('p10', 'S7', s7, ['the Pre-flight line and its left-out tasks', '/thread:orient [[<project>]]'])
  if (!serial) flag('p10', '§ Serial path is missing')

  // p11: the empty queue.
  need('p11', '§ 1.5 **An empty queue.**', empty, ['stop before step 2', '`## Decisions (asked ahead <date>)` bullets',
    'the Grade log lines `log` wrote', "§ 0's **Put back**"])

  // p12: cross-version.
  const seen = Object.fromEntries(PRIOR_VERBS.map((v) => [v.name, 0]))
  for (const sp of spans(sch)) {
    for (const v of PRIOR_VERBS) {
      const m = sp.match(v.re)
      if (!m) continue
      const rest = sp.slice(m.index + m[0].length)
      const flags = [...rest.matchAll(/(?<![\w-])--[a-z][a-z-]*/g)].map((x) => x[0])
      if (flags.length) seen[v.name]++
      for (const f of flags) if (!v.flags.includes(f)) flag('p12', `${v.name} runs with ${f}, which a prior's snapshot may lack: ${sp}`)
    }
  }
  for (const v of PRIOR_VERBS) if (!seen[v.name]) flag('p12', `no span runs ${v.name} with its flags`)
  const root = C(sch.split(/\n\s*\n/).find((p) => p.startsWith("**The prior's root (ADR 0043).**")) ?? '')
  need('p12', "§ 0's *The prior's root*", root, ['the twelve commands that name it', "step 6's `check-all`, `defer`",
    'ADR 0047 § Build rulings'])
  const deferAt = s6.indexOf('reconcile-rollout.py defer --tasks')
  const deferSentence = deferAt < 0 ? '' : s6.slice(s6.lastIndexOf('. ', deferAt), s6.indexOf('`', s6.indexOf('`', deferAt) + 1))
  need('p12', "step 6's defer sentence", deferSentence, ["the same prior's root", 'before the carry'])
  if (!s0) flag('p12', '§ 0 is missing')

  // p13: the mend has one writer, the script; never a hand Edit copying its rule.
  const step3 = C(slice(pfRaw, /^3\. /, /^4\. /) ?? '')
  need('p13', '§ 1.5 step 3', step3, ['${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py mend <slug>'])
  never('p13', '§ 1.5 step 3', step3, ['as one Edit'])

  // p14: a gate the grade names and the sweep misses is asked ahead (p56-2).
  need('p14', '§ 1.5', pf, ['[--kept <each kept slug>] --ask-gates', 'but for one whose grade names a sign-off its note never words'])
  need('p14', '§ 1.5 **The round.**', round, ['then the gate sign-offs', 'Only his decisions and the sign-offs his grades name are asked',
    'for a `gate` row its `gate` kind and no `decision`', 'gets no question but, for a Ready one, a gate sign-off',
    "an extra's is skipped too, so it leaves unsigned the same way"])
  need('p14', '§ 1.5 **A gate the grade names**', para('**A gate the grade names'), ['`credential` or `irreversible`',
    '`## Approved gates`', 'asked ahead at schedule', '`unsigned`', 'carries no recommendation', 'shown with the question', 'ADR 0008',
    'Any other typed answer, "there is no such act here" included, writes nothing',
    'never writes an `## Approved gates` bullet he did not sign', 'Spend is never read here', 'skipped for an extra'])
  need('p14', '§ 1.5 **The final call.**', final, ['`unsigned`'])
  need('p14', "step 8's **Pre-flight's left-out tasks.**", left, ['[[task-i]] — its grade names an irreversible sign-off its note ' +
    'never words, and none is signed: the next schedule puts it again'])
  need('p14', 'step 8', s8, ['you said:', 'a pickup you did not name', "signed ahead in the Pre-flight's round"])
  const chain4 = C(slice(sec(sch, /^### 0\. /), /^4\. § 1\.5: /, /^5\. /) ?? '')
  for (const [name, text] of [['§ 1.5 **The orient-all form.**', form], ['Under the chain item 4', chain4]]) {
    need('p14', name, text, ['passes no `--ask-gates`', 'first seen mid-run'])
  }
  const signedAhead = C(sec(sch, /^### 3\.6\. /).split(/\n\s*\n/).find((p) => p.startsWith('**Signed ahead, or named by the grade')) ?? '')
  need('p14', "§ 3.6's **Signed ahead, or named by the grade**", signedAhead, ["A hit inside an `## Approved gates` bullet of the hit's own kind",
    'is a gate already signed', 'A hit of another kind inside a bullet signs nothing and keeps its handling',
    'its task is stamped `plan_approval: required` and listed as signed ahead', 'lists under `swept` is never dismissed for naming nothing'])
  const SIGN_OFFS = 'decisions and the sign-offs its grades name, never a confirm'
  const o6 = C(sec(files[ORIENT], /^### 6\. /))
  const o7 = C(sec(files[ORIENT], /^### 7\. /))
  need('p14', 'S3.5', s35, [SIGN_OFFS, 'before S4, which asks nothing there'])
  need('p14', 'orient § 6', o6, [SIGN_OFFS, 'Orient-graded, undecided or unsigned tasks'])
  need('p14', 'orient § 7', o7, [SIGN_OFFS, 'Orient-graded, undecided or unsigned members'])
  for (const [name, text] of [['S3.5', s35], ['orient § 6', o6], ['orient § 7', o7]]) never('p14', name, text, ['(decisions, never a confirm)'])
  need('p14', 'ADR 0034', C(files[ADR34]), ['by p56-2', "asked ahead in schedule's Pre-flight round", 'pass no `--ask-gates` and put no question',
    'Decision round (orient-all § 4) does not put this gate either', 'first seen mid-run'])
  need('p14', 'readiness-grade.md', C(files[GRADE]), ['is listed even when the note never words the act'])

  // p15: every Drop is asked at the Pre-flight (ADR 0077).
  need('p15', '§ 1.5 **The round.**', round, ['is asked `Drop this task?` (its index entry carries `drop: true`), never left out unseen',
    "an extra's `Drop this task?` is skipped the same way"])
  need('p15', '§ 1.5 **Record each answer at once**', record, ['On a `drop: true` entry, once `record` exits 0',
    'estate-dispatch.py drop --task <slug> --why <decision.why> --by schedule', 'The task is decided either way'])
  need('p15', '§ 1.5 **The final call.**', final, ['A task out as `drop`', 'One out as `dropped`'])
  need('p15', 'step 8', s8, ['<o> Orient, <d> Drop)', 'so it was not asked'])
  need('p15', 'ADR 0077 § Build rulings', C(sec(files[ADR77], /^## Build rulings$/)), ["At schedule's Pre-flight every Drop is asked",
    'drop --task --by schedule'])

  // p16: a hands-on step holds its task (p67-2).
  const pfLines = pfRaw.split('\n')
  const at = (re) => pfLines.findIndex((l) => re.test(l))
  const [iSets, iHands, iGrade] = [/^\*\*The sets\.\*\*/, /^\*\*A hands-on step \(p67-2/, /^\*\*Grade\.\*\*/].map(at)
  if (iSets < 0 || iHands < 0 || iGrade < 0 || !(iSets < iHands && iHands < iGrade)) {
    flag('p16', `**A hands-on step** is not between **The sets.** and **Grade.** (${iSets}, ${iHands}, ${iGrade})`)
  }
  need('p16', '§ 1.5 **A hands-on step**', para('**A hands-on step (p67-2'), [
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py hands-on <note>…` over the candidates less the kept',
    'a carried task that has started is never read or held', '`held[]`', '`done[]`',
    "Every `preflight` call of the run passes `--hands-on '<slug>=<the step>'`",
    "`preflight` puts it out as `hands-on`, and its dependants as `dependency`, unasked",
    "leaves through step 6's `defer`", 'Its line is written at once',
    "`- <YYYY-MM-DD> <slug>: depends on [[<via>]], left out: do [[<row>]]'s hands-on step, then /thread:orient --steer`",
    'It puts no question', 'On § Serial path it does not run'])
  need('p16', '§ 1.5 **The sets.**', para('**The sets.**'), ['and `queue[]` is then the candidates less each held task'])
  need('p16', 'S3.5', s35, ['It runs step 1.5 without its **A hands-on step** paragraph',
    'its `preflight` calls pass no `--hands-on`'])
  need('p16', '§ 1.5 **The final call.**', final, ['its `--hands-on`', 'A task out as `hands-on`'])
  const HELD = "[--hands-on '<each held slug>=<the step>']..."
  need('p16', "§ 1.5 step 7's line", pfLines.find((l) => l.includes('preflight --rank "$S/rank.json"')) ?? '', [HELD])
  need('p16', '§ 1.5', pf, ['and the same `--hands-on`'])
  need('p16', '§ 1.5 **The orient-all form.**', form, [HELD, 'after **A hands-on step** above, which puts no question'])
  need('p16', 'step 8', s8, ['hands-on step: <reason> (on your needs-you list)', 'with no second ask about the step'])
  need('p16', 'orient-all § 8', C(sec(oa, /^### 8\. /)), ['`hands-on` (p67-2) as "waits for a step only your hands can do',
    'scheduled with no second ask about the step'])

  // p17: a fork that rests on a probe is asked once its probe has run (p68-1, ADR 0047's 2026-12-16 amendment).
  const iProbe = at(/^\*\*A fork that rests on a probe \(p68-1/)
  if (iProbe < 0 || iGrade < 0 || iProbe > iGrade || (iHands >= 0 && iProbe < iHands)) {
    flag('p17', `**A fork that rests on a probe** is not between **A hands-on step** and **Grade.** (${iHands}, ${iProbe}, ${iGrade})`)
  }
  need('p17', '§ 1.5 **A fork that rests on a probe**', para('**A fork that rests on a probe (p68-1'), [
    'nothing here is a question', 'is graded Orient', 'cuts it into the probe and the build', 'is out as `probe`, via the probe',
    'No `## Waits on` line is written', 'the next schedule after it lands (a join while that rollout runs, ADR 0078 d6)',
    'is out as `waits` via the probe', 'its `## Waits on` line written at step 7 as any other',
    'the fork is put in the first Pre-flight that grades the build', '`The probe ([[<probe>]]) found: <result>.`'])
  need('p17', '§ 1.5 **The final call.**', final, ['A task out as `probe` (p68-1', 'with no `## Waits on` line',
    'the next schedule after the probe lands puts its fork'])
  need('p17', 'step 8', s8, [
    '— graded Orient (probe first: its fork is asked after the probe): /thread:orient [[<home>]] cuts it into the probe and the build',
    "— waits on its probe [[x]] (probe first: its fork is asked after [[x]] lands): the next schedule after it lands puts its fork, with the probe's result"])
  need('p17', 'orient-all § 8', C(sec(oa, /^### 8\. /)), ['`probe` (p68-1) as "probe first: its fork waits on [[<via>]]',
    'row that carries `probe` (p68-1', 'the first pass after it lands asks it, with its result", never "waiting on your answer"'])
  need('p17', 'ADR 0047', C(files[ADR]),
    ['## Amendment (2026-12-16, p68-1: a fork that rests on a probe is asked once its probe has run)',
      '"After the probe, at the next schedule"', '**Decided for him (overturnable):**'])

  // p18: a credential the note declares is asked before the run, or its task left out (p79-1).
  const CITE = "§ 1.5's **A credential the note declares**"
  const REPO = "[--repo <§ 0's resolved path>]"
  const [iGate, iDeclared, iFinal] = [/^\*\*A gate the grade names/, /^\*\*A credential the note declares \(p79-1/, /^\*\*The final call\.\*\*/].map(at)
  if (iGate < 0 || iDeclared < iGate || iFinal < iDeclared) {
    flag('p18', `**A credential the note declares** is not between **A gate the grade names** and **The final call.** (${iGate}, ${iDeclared}, ${iFinal})`)
  }
  need('p18', '§ 1.5 **A credential the note declares**', para('**A credential the note declares (p79-1'), [
    'On every run, with `--ask-gates` or without it', 'whether or not its grade names one', 'is open, and its task leaves as `unsigned` with its Dependent closure',
    'A `- Planner:` line alone clears none', 'it carries no recommendation (ADR 0008)', 'He can sign one and leave another',
    '`- <act>[; <his Note>] (approved <YYYY-MM-DD>, asked ahead at schedule)`', "One bullet per yes, for that row's act alone",
    'verbatim from the index row', 'On a row that reads `pending: true`, that yes also removes the bullet', 'and that section once this empties it',
    'Any other pending bullet stays', "never meets the standing approval's check that its keys are in the class's file",
    "go through § 3.6's **A ruled declaration**, and `preflight` then runs again", '`Leave it out`, or any other typed words, writes nothing',
    "writes each `out[]` row's `line` at once", 'unless its record already holds those gates'])
  need('p18', "§ 1.5 step 7's line", pfLines.find((l) => l.includes('preflight --rank "$S/rank.json"')) ?? '', [REPO])
  need('p18', '§ 1.5 step 7', pf, ['and the same `--hands-on` and `--repo`', "§ Serial path's S3.5 passes none, since a Leg resolves no repo class"])
  need('p18', '§ 1.5 **The final call.**', final, ['holds a `gate` question the round did not put', 'put it then',
    'a credential its note declares that nothing signs or records'])
  need('p18', '§ 1.5 **The orient-all form.**', form, [REPO, 'A credential the note declares is not: its task leaves as `unsigned`, and the fork writes its `line`'])
  const chain = slice(sec(sch, /^### 0\. /), /^\*\*Under the chain\.\*\*/, /^\*\*Under the Backlog orient\.\*\*/) ?? ''
  const stops = slice(sec(sch, /^### 0\. /), /^\*\*Under the Stops pass\.\*\*/, null) ?? ''
  const answer = (text, n) => C(slice(text, new RegExp(`^${n}\\. `), new RegExp(`^${n + 1}\\. `)) ?? '')
  need('p18', 'Under the chain item 4', answer(chain, 4), [CITE, 'its line written at once'])
  need('p18', 'Under the chain item 7', answer(chain, 7), ['was settled at § 1.5: held, signed or recorded by its class'])
  need('p18', 'Under the Stops pass item 7', answer(stops, 7), [CITE, 'its line written'])
  need('p18', 'Under the Stops pass item 15', answer(stops, 15), ['was held, signed or recorded at § 1.5'])
  const s36 = sec(sch, /^### 3\.6\. /)
  const places = ['**A declared test credential is recorded', '**A declared test Login is recorded', '**A declared metered key is recorded',
    '**A declared read key is recorded', '**A credential the note declares was settled', '**A ruled declaration is written'].map((p) => s36.indexOf(`\n${p}`))
  if (places.some((i, k) => i < 0 || (k && i < places[k - 1]))) flag('p18', `§ 3.6's paragraphs are out of order: ${JSON.stringify(places)}`)
  need('p18', "§ 3.6's **A credential the note declares was settled**", C(slice(s36, /^\*\*A credential the note declares was settled/, /^\*\*A ruled declaration/) ?? ''), [
    'governs, over the four above', '*held*: its task left the candidate set', '*signed*: it is handled as **Signed ahead** says',
    'lists it under `recorded`', 'Nobody signed it, so this step still stamps `plan_approval: required`', "still writes that class's Planner line",
    "with the spend Planner line beside a metered key's", 'whether or not the task already holds that class\'s Planner line',
    'A credential in a form `preflight` does not read is still this step\'s'])
  need('p18', "step 8's **Pre-flight's left-out tasks.**", left, ['— its note declares a credential sign-off nothing gives: credential: '])
  const oa6 = slice(sec(oa, /^### 6\. /), /^3\. \*\*Schedule's questions, answered/, /^4\. /) ?? ''
  const oaAnswer = (n) => C(slice(oa6, new RegExp(`^ {3}${n}\\. `), new RegExp(`^ {3}${n + 1}\\. `)) ?? '')
  need('p18', 'orient-all § 6 answer 9', oaAnswer(9), ['A credential the note declares was settled at answer 16', 'still gets its stamp'])
  need('p18', 'orient-all § 6 answer 16', oaAnswer(16), [CITE.replace('§ 1.5', 'schedule § 1.5'), '`unsigned`', 'never mid-run'])
  need('p18', 'orient-all § 8', C(sec(oa, /^### 8\. /)), ['`unsigned` (p79-1) as "waiting on your sign-off (<reason>)'])
  need('p18', 'asking.md', C(files[ASKING]), ["Those four hold for a gate line the class's own reader passes", 'quoted verbatim in the question, one question per gate'])
  need('p18', 'ADR 0034', C(files[ADR34]), ['*(Amended 2026-12-27 by p79-1,',
    '## Amendment (2026-12-27, p79-1: a credential a note declares is asked before the run)', 'on every call, with no flag to forget',
    'their scopes are equal sets', 'A `- Planner:` line alone clears nothing', '**The departure.** ADR 0063 decision 6 (b)',
    'No repo declares `test_credentials` today', 'A declared `irreversible:` gate is out of scope'])
  need('p18', 'ADR 0063', C(files[ADR63]), ["*(Amended 2026-12-27 by p79-1, ADR 0034's amendment of that date: decision 6's rule (b)"])

  // p19: a pick the brief hands him is made, or its choices shown to him, before the run (p79-2).
  const iPick = at(/^\*\*A pick the brief hands him \(p79-2/)
  if (iPick < 0 || iPick < iProbe || iPick > iGrade) {
    flag('p19', `**A pick the brief hands him** is not between **A fork that rests on a probe** and **Grade.** (${iProbe}, ${iPick}, ${iGrade})`)
  }
  need('p19', '§ 1.5 **A pick the brief hands him**', para('**A pick the brief hands him (p79-2'), ['asked in **The round.**',
    '`its brief hands you a pick not yet made: <clause>`', '`warnings[]`'])
  const NOUN = "a question that covers a pick the brief hands him keeps the brief's own noun"
  need('p19', '§ 1.5 step 5', pf, [NOUN])
  need('p19', 'orient-all § 2 step 6', C(sec(oa, /^### 2\. /)), [NOUN])
  need('p19', '§ 1.5 **The final call.**', final, ['A Drop he kept whose brief hands him a pick not yet made', 'a pick a grade settled by itself'])
  need('p19', '§ 1.5 **The orient-all form.**', form, ['its `warnings[]` returned with them'])
  need('p19', "step 8's **Pre-flight's left-out tasks.**", left, ['The block prints whenever one of these holds a line, with nothing left out too',
    '— graded Orient (its brief hands you a pick not yet made: <clause>): /thread:orient [[<home>]] draws the choices and puts them on its Board',
    'the grade settled a pick its brief hands you: "<clause>" ('])
  need('p19', 'S7', s7, ['and its `warnings[]`'])
  need('p19', 'orient-all § 8', C(sec(oa, /^### 8\. /)), ['a pick its brief hands you, p79-2', 'each `warnings[]` line the fork returned'])
  need('p19', 'ADR 0047', C(files[ADR]), ['*(Amended 2026-12-28 by p79-2:',
    '## Amendment (2026-12-28, p79-2: a pick the brief hands him is asked before the run)', '**Decided for him (p79-2, overturnable):**'])

  // p20: a task he filed starts only on his own word (p83-1).
  const PLACE = '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py place --task <slug> --by schedule`'
  need('p20', '§ 1 **A task he filed**', C(sec(sch, /^### 1\. /).split(/\n\s*\n/).find((p) => p.startsWith('**A task he filed (p83-1')) ?? ''),
    ["before § 1.5's Pre-flight", PLACE, 'A `--tasks` an agent composed is not his words', 'When you are unsure whose words they are, do not place it'])
  const [oRec, oFiled, oFinal] = ['**Record each answer at once**', '\n- **A task he filed** (§ 1, p83-1)', '\n**The final call.**'].map((x) => pfRaw.indexOf(x))
  if (oRec < 0 || oFiled < oRec || oFinal < oFiled) flag('p20', `§ 1.5 does not place between record and the final call (${oRec}, ${oFiled}, ${oFinal})`)
  need('p20', "§ 1.5's **A task he filed**", C(pfRaw.slice(oFiled, oFinal)), [PLACE, 'so before any `rollout:` stamp', '`Not now…` defers it', 'keeps its marker'])
  const s7stamp = sec(sch, /^### 7\. /)
  need('p20', "step 7's `rollout:` bullet", C(slice(s7stamp, /^- Add `rollout: /, /^- /) ?? ''), ['never to a note that still reads `filed_by: lachy`'])
  need('p20', "step 7's **Join**", C(s7stamp), ["A task whose note still reads `filed_by: lachy` is never in item 2's `--tasks`"])
  need('p20', 'S6', C(slice(sch, /^\*\*S6\. Stamp\.\*\*/, /^\*\*S7\./) ?? ''), ['never one whose note still reads `filed_by: lachy`'])
  need('p20', '§ 1.2', C(sec(sch, /^### 1\.2\. /)), ['never joins, `needed` or `extra`'])

  return { fails: [...fails].sort(), details }
}

// Mutate one place: `from` must be present (inside `within`'s section when given), so a control never passes vacuously.
// The replacement is a function: § 3.6 holds `US$` in backticks, which a replacement string would expand as "$`".
function swap(files, rel, from, to, within) {
  const text = files[rel] ?? ''
  if (!within) {
    assert.ok(text.includes(from), `${rel} no longer holds ${JSON.stringify(from)}: update this control`)
    return { ...files, [rel]: text.replace(from, to) }
  }
  const s = section(text, within)
  assert.ok(s?.includes(from), `${rel} ${within} no longer holds ${JSON.stringify(from)}: update this control`)
  return { ...files, [rel]: text.replace(s, () => s.replace(from, () => to)) }
}
const only = (files, rules, what) => {
  const r = check(files)
  assert.deepEqual(r.fails, rules, `${what}: ${r.details.join('\n')}`)
}
const PF = /^### 1\.5\. Pre-flight/
const S6 = /^### 6\. /

test('schedule runs a Pre-flight, and orient-all, the grammar, the brief and the glossary agree (p1-p20)', () => {
  const r = check(FILES)
  assert.deepEqual(r.fails, [], r.details.join('\n'))
})

test('control p1: § 1.5 without the ranker fails p1 alone', () => {
  only(swap(FILES, SCHEDULE, 'estate-rank.py rank --scan', 'estate-rank.py --scan', PF), ['p1'], 'ranker')
})

test('control p2: a started carried task graded fails p2 alone', () => {
  only(swap(FILES, SCHEDULE, 'line whose state is not `queued`', 'line, whatever its state', PF), ['p2'], 'kept')
})

test('control p3: a batched round, an asked closure task or a recorded ungraded answer fails p3 alone', () => {
  only(swap(FILES, SCHEDULE, 'one question per call', 'up to four questions per call', PF), ['p3'], 'batched')
  only(swap(FILES, SCHEDULE, 'is never asked, whatever its grade', 'is asked like any other', PF), ['p3'], 'closure asked')
  only(swap(FILES, SCHEDULE, 'every task out through one, is never asked either', 'every task out through one, is asked', PF), ['p3'],
    'unreadable asked')
  only(swap(FILES, SCHEDULE, "An ungraded task's answer is never recorded", "An ungraded task's answer is recorded", PF), ['p3'],
    'ungraded recorded')
  only(swap(FILES, ADR, 'The answer governs this run alone and is never recorded', 'the answer is recorded through `record --by schedule`'),
    ['p3'], 'ADR records it')
})

test('control p4: a left-out Orient task with no pointer to its orient fails p4 alone', () => {
  only(swap(FILES, SCHEDULE, '/thread:orient [[<home>]]', 'orient it later', /^### 8\. /), ['p4'], 'pointer')
})

test('control p4: a carried cycle leaver left to the carry, or a defer that misses it, fails p4 alone', () => {
  only(swap(FILES, SCHEDULE, ", a carried `queued` one through step 6's `defer` (the carry takes", ' (the carry takes', /^### 5\. /), ['p4'], 'step 5')
  only(swap(FILES, SCHEDULE, " or step 5's cycle leavers hold a carried `queued` task", ' holds a carried `queued` task', S6), ['p4'], 'step 6')
})

test('control p5: the orient-all form passing every decided slug fails p5 alone', () => {
  only(swap(FILES, SCHEDULE, ' that is among them', '', PF), ['p5'], 'among them')
})

test('control p5: orient-all § 8 listing every leaver as waiting on your answer fails p5 alone', () => {
  only(swap(FILES, ORIENT_ALL, '`dependency` as "depends on [[<via>]], which is left out"; ', '', /^### 8\. /), ['p5'], 'dependency why')
  only(swap(FILES, ORIENT_ALL, '; `unreadable` as "could not be read (<reason>): fix its\n  frontmatter, and the next pass grades it"', '',
    /^### 8\. /), ['p5'], 'unreadable why')
})

test('control p4: a decided task queued with no recorded answer fails p4 alone', () => {
  only(swap(FILES, SCHEDULE, 'A task out as `unrecorded` (p51-4) was named decided, but', 'A task named decided is queued, even when', PF),
    ['p4'], 'unrecorded at schedule')
  only(swap(FILES, ORIENT_ALL, 'named decided whose note holds no record of an answer (`unrecorded`', 'named decided', S6), ['p4'],
    'unrecorded under orient-all')
})

test('control p4: a left-out block that no longer names an unreadable task fails p4 alone', () => {
  only(swap(FILES, SCHEDULE, '  - [[task-n]] — unreadable (frontmatter does not parse (line 9, due)): fix its frontmatter; the next schedule grades it\n',
    '', /^### 8\. /), ['p4'], 'unreadable leaver')
})

test('control p13: step 3 mending by hand, or without the script, fails p13 alone', () => {
  only(swap(FILES, SCHEDULE, 'next-action.py mend <slug>', 'a quoting Edit', PF), ['p13'], 'no script')
  only(swap(FILES, SCHEDULE, 'never a hand Edit', 'as one Edit to its note', PF), ['p13'], 'hand edit')
})

test('control p6: a plan gate at schedule fails p6 alone', () => {
  only(swap(FILES, SCHEDULE, 'runs no plan gate', 'runs the plan gate through `task.workflow.js`', PF), ['p6'], 'plan gate')
})

test('control p7: the Grade log on a standalone run only fails p7 alone', () => {
  only(swap(FILES, SCHEDULE, 'On every run that grades, all but an orient-all fork,', 'On a standalone run only,', PF), ['p7'], 'standalone')
})

test('control p8: a report block named Pre-flight again fails p8 alone', () => {
  only(swap(FILES, SCHEDULE, '**Checklist — ladder refused.**', '**Pre-flight — ladder refused.**'), ['p8'], 'renamed back')
})

test('control p9: the brief without the exception fails p9 alone', () => {
  only(swap(FILES, GRADE, "At schedule's Pre-flight on a supersede, a carried task still queued", 'A carried task'), ['p9'], 'brief')
})

test('control p10: S7 without the Pre-flight line fails p10 alone', () => {
  only(swap(FILES, SCHEDULE, 'the Pre-flight line and its left-out tasks', 'the queue'), ['p10'], 'S7')
})

test('control p11: an empty queue that drops the Grade log lines fails p11 alone', () => {
  only(swap(FILES, SCHEDULE, 'the Grade log lines `log` wrote', 'nothing else', PF), ['p11'], 'grade log')
})

test('control p14: a gate the grade names left unasked, signed by a typed answer, dismissed or unstamped fails p14 alone', () => {
  only(swap(FILES, SCHEDULE, '[--kept <each kept slug>] --ask-gates', '[--kept <each kept slug>]', PF), ['p14'], 'no flag')
  only(swap(FILES, SCHEDULE, '  - [[task-i]] — its grade names an irreversible sign-off its note never words, and none is signed: the next ' +
    'schedule puts it again\n', '', /^### 8\. /), ['p14'], 'left-out line')
  only(swap(FILES, SCHEDULE, 'The fork passes no `--ask-gates`', 'The fork passes `--ask-gates`', PF), ['p14'], 'orient-all fork')
  only(swap(FILES, SCHEDULE, 'Any other typed answer, "there is no such act here" included, writes nothing',
    'Any other typed answer is taken as a sign-off', PF), ['p14'], 'typed answer')
  only(swap(FILES, SCHEDULE, 'lists under `swept` is never dismissed for naming nothing', 'lists under `swept` is dismissed as any other',
    /^### 3\.6\. /), ['p14'], 'swept dismissed')
  only(swap(FILES, SCHEDULE, 'decisions and the sign-offs its grades name, never a confirm', 'decisions, never a confirm'), ['p14'], 'S3.5')
  only(swap(FILES, ORIENT, 'Orient-graded, undecided or unsigned tasks', 'Orient-graded or undecided tasks'), ['p14'], 'orient § 6')
  only(swap(FILES, ORIENT, 'Orient-graded, undecided or unsigned members', 'Orient-graded or undecided members'), ['p14'], 'orient § 7')
  only(swap(FILES, ADR34, "is asked ahead in schedule's Pre-flight round (ADR 0047)", 'is noted'), ['p14'], 'ADR asked ahead')
  only(swap(FILES, ADR34, 'does not put this gate either', 'puts it'), ['p14'], 'ADR estate pass')
  only(swap(FILES, GRADE, 'is listed even when the note never words the act', 'is listed only when the note words the act'), ['p14'], 'grade')
  only(swap(FILES, SCHEDULE, 'gets no question but, for a Ready one, a gate sign-off', 'gets no question', PF), ['p14'], 'Ready unasked')
  only(swap(FILES, SCHEDULE, 'Only his decisions and the sign-offs his grades name are asked', 'Only his decisions are asked', PF), ['p14'],
    'decisions only')
  only(swap(FILES, SCHEDULE, ', but for one whose grade names a\nsign-off its note never words, which queues once he signs it ' +
    '(**A gate the grade names**, below)', '', PF), ['p14'], 'intro')
  only(swap(FILES, SCHEDULE, 'its task is stamped `plan_approval: required` and listed as signed ahead', 'its task is not stamped',
    /^### 3\.6\. /), ['p14'], 'not stamped')
  only(swap(FILES, SCHEDULE, "an extra's is skipped too, so it leaves unsigned the same way", "an extra's is put too", PF), ['p14'], 'extra put')
  only(swap(FILES, SCHEDULE, "signed ahead in the Pre-flight's round: irreversible: republish the site", 'queued', /^### 8\. /), ['p14'],
    'step 8 signed ahead')
  only(swap(FILES, SCHEDULE, 'A hit of another kind inside a bullet signs nothing and keeps its handling',
    'A hit of another kind inside a bullet is signed with it', /^### 3\.6\. /), ['p14'], 'cross-kind bullet')
})

test('control p12: a new flag on the prior\'s carry, eleven commands, or the defer after the carry fails p12 alone', () => {
  only(swap(FILES, SCHEDULE, '--to ~/repos/obsidian/Work/Tasks/<this-slug>.md', '--to ~/repos/obsidian/Work/Tasks/<this-slug>.md --leave <slug>', S6),
    ['p12'], 'new flag')
  only(swap(FILES, SCHEDULE, 'the twelve commands that name it', 'the eleven commands that name it'), ['p12'], 'eleven')
  only(swap(FILES, SCHEDULE, 'before the carry, `python3', 'after the carry, `python3', S6), ['p12'], 'after the carry')
})

test('control p15: a Drop left out unseen at the round, or the count line without Drop, fails p15 alone', () => {
  only(swap(FILES, SCHEDULE, '(its index entry carries `drop: true`), never left out unseen', '(its index entry carries `drop: true`), or left out', PF),
    ['p15'], 'round')
  only(swap(FILES, SCHEDULE, '<o> Orient, <d> Drop)', '<o> Orient)', /^### 8\. /), ['p15'], 'count line')
})

test('control p4 and p5: a drop line gone from step 8, or a dropped why gone from orient-all § 8, fails its rule alone', () => {
  only(swap(FILES, SCHEDULE, '  - [[task-z]] — dropped at your answer', '  - [[task-z]] — dropped', /^### 8\. /), ['p4'], 'drop line')
  only(swap(FILES, ORIENT_ALL, '`dropped` as "dropped at your answer"', '`dropped` named'), ['p5'], 'orient-all why')
})

test('control p16: a hands-on step out of place, unrun on the empty graded set, or unnamed where it reaches fails p16 alone', () => {
  only(swap(FILES, SCHEDULE, "**A hands-on step (p67-2, ADR 0034's 2026-12-16 amendment).** A task", '**Held for a step.** A task', PF),
    ['p16'], 'paragraph')
  only(swap(FILES, SCHEDULE, 'a carried task that has started is never read or held', 'a carried task is read too', PF), ['p16'], 'started')
  only(swap(FILES, SCHEDULE, 'It puts no question:', 'It asks him the step:', PF), ['p16'], 'asks')
  only(swap(FILES, SCHEDULE, 'On § Serial path it does not run', 'On § Serial path it runs too', PF), ['p16'], 'serial')
  only(swap(FILES, SCHEDULE, "and `queue[]` is then the candidates less each held task (every one left is kept); a kept task\n" +
    "  that depends on a held one gets step 8's warnings line, and a carried `queued` held task still leaves through step\n" +
    "  6's `defer`.", 'and `queue[]` is then the candidates.', PF), ['p16'], 'empty graded set')
  only(swap(FILES, SCHEDULE, 'so its `preflight` calls pass no `--hands-on`', 'so it passes its steps on'), ['p16'], 'S3.5')
  only(swap(FILES, SCHEDULE, '- A task out as `hands-on` (p67-2', '- A task out as held (p67-2', PF), ['p16'], 'final call')
  only(swap(FILES, SCHEDULE, " --ask-gates [--hands-on '<each held slug>=<the step>']...", ' --ask-gates', PF), ['p16'], 'step 7')
  only(swap(FILES, SCHEDULE, " [--hands-on '<each held slug>=<the step>']...`\nonce", '`\nonce', PF), ['p16'], 'orient-all form')
  only(swap(FILES, SCHEDULE, 'hands-on step: <reason> (on your needs-you list)', 'held: <reason>', /^### 8\. /), ['p16'], 'step 8')
  only(swap(FILES, ORIENT_ALL, '`hands-on` (p67-2) as "waits for a step', '`hands-on` as "waits on a step', /^### 8\. /), ['p16'],
    'orient-all § 8')
})

test('control p17: a probe paragraph out of place or asking, a probe leaver with a Waits-on line, or one unnamed where it reaches fails p17 alone', () => {
  only(swap(FILES, SCHEDULE, "**A fork that rests on a probe (p68-1, ADR 0047's 2026-12-16 amendment).** A fork",
    '**Probe forks.** A fork', PF), ['p17'], 'paragraph')
  only(swap(FILES, SCHEDULE, 'nothing here is a question', 'each fork is put to him ahead', PF), ['p17'], 'asks')
  only(swap(FILES, SCHEDULE, 'No `## Waits on` line is written:', 'Its `## Waits on` line is written:', PF), ['p17'], 'waits line')
  only(swap(FILES, SCHEDULE, '(a join while that rollout runs, ADR 0078 d6)', '(mid-run)', PF), ['p17'], 'join')
  only(swap(FILES, SCHEDULE, 'the fork is put in the first Pre-flight that grades the', 'the fork is put in a later Pre-flight that grades the', PF),
    ['p17'], 'first pre-flight')
  only(swap(FILES, SCHEDULE, '- A task out as `probe` (p68-1:', '- A task held for its probe (p68-1:', PF), ['p17'], 'final call')
  only(swap(FILES, SCHEDULE, '/thread:orient [[<home>]] cuts it into the probe and the build', '/thread:orient [[<home>]]', /^### 8\. /),
    ['p17'], 'step 8 orient')
  only(swap(FILES, SCHEDULE, 'the next schedule after it lands puts its fork, with the probe\'s result', 'waiting on your answer', /^### 8\. /),
    ['p17'], 'step 8 probe')
  only(swap(FILES, ORIENT_ALL, '`probe` (p68-1)\n  as "probe first: its fork waits on', '`probe` (p68-1)\n  as "waits on', /^### 8\. /),
    ['p17'], 'orient-all leaver')
  only(swap(FILES, ORIENT_ALL, 'with its result", never\n  "waiting on your answer"', 'with its result"', /^### 8\. /), ['p17'],
    'orient-all carve-out')
  only(swap(FILES, ADR, '"After the probe, at the next schedule"', '"After the probe"'), ['p17'], 'his pick')
  only(swap(FILES, ADR, '**Decided for him (overturnable):**', '**Decided:**'), ['p17'], 'decided for him')
})

test('control p18: a declared credential read behind a flag, signed loosely, left unlisted, or recorded with no stamp or Planner line fails p18 alone', () => {
  const p18 = (rel, from, to, what, within) => only(swap(FILES, rel, from, to, within), ['p18'], what)
  p18(SCHEDULE, 'On every run, with `--ask-gates` or\nwithout it,', 'With `--ask-gates`,', 'flag', PF)
  p18(SCHEDULE, "One bullet per yes, for that row's act alone", 'One bullet for the task', 'one bullet', PF)
  p18(SCHEDULE, 'that yes also removes the bullet', 'that yes leaves the bullet', 'pending kept', PF)
  p18(SCHEDULE, "go through § 3.6's **A ruled declaration**", 'write nothing', 'ruling', PF)
  p18(SCHEDULE, "never meets the standing approval's check", "still meets the standing approval's check", 'key check', PF)
  p18(SCHEDULE, "writes each `out[]` row's `line` at once", 'writes nothing', 'unlisted', PF)
  p18(SCHEDULE, "... [--repo <§ 0's resolved path>] >", '... >', 'step 7 --repo', PF)
  p18(SCHEDULE, " [--repo <§ 0's resolved path>] [--hands-on", ' [--hands-on', 'orient-all form --repo', PF)
  p18(SCHEDULE, 'holds a `gate` question the round did not put', 'holds a `gate` question', 'final call', PF)
  p18(SCHEDULE, 'was settled at § 1.5: held, signed or recorded by\n   its class', 'is stamped', 'chain item 7')
  p18(SCHEDULE, 'was held, signed or recorded at § 1.5', 'is stamped', 'Stops pass item 15')
  p18(SCHEDULE, 'Nobody signed it, so this step still stamps `plan_approval: required`', 'Nothing is stamped', 'no stamp', /^### 3\.6\. /)
  p18(SCHEDULE, "still writes that class's Planner line", 'writes no Planner line', 'no Planner line', /^### 3\.6\. /)
  p18(ORIENT_ALL, '`unsigned` (p79-1) as "waiting on your sign-off', '`unsigned` as "waiting', 'orient-all leaver', /^### 8\. /)
  p18(ASKING, "Those four hold for a gate line the class's own reader passes", 'Those four always hold', 'asking.md')
  p18(ADR34, '**The departure.** ADR 0063 decision 6 (b)', '**The departure.** A rule', 'ADR 0034 departure')
  p18(ADR63, '*(Amended 2026-12-27 by p79-1,', '*(Amended by p79-1,', 'ADR 0063 header')
  // § 3.6's paragraph read before the class paragraphs would govern nothing.
  const text = FILES[SCHEDULE]
  const [a, b, c] = ['\n**A declared read key is recorded', '\n**A credential the note declares was settled', '\n**A ruled declaration is written'].map((p) => text.indexOf(p))
  assert.ok(a > 0 && b > a && c > b, "control setup: § 3.6's paragraphs in order")
  only({ ...FILES, [SCHEDULE]: text.slice(0, a) + text.slice(b, c) + text.slice(a, b) + text.slice(c) }, ['p18'], 'order')
})

test('control p19: a pick asked mid-run, a reword that loses its noun, or a settled pick he is never shown fails p19 alone', () => {
  const p19 = (rel, from, to, what, within) => only(swap(FILES, rel, from, to, within), ['p19'], what)
  p19(SCHEDULE, '**A pick the brief hands him (p79-2', '**A pick (p79-2', 'paragraph', PF)
  p19(SCHEDULE, "hands him keeps the brief's own noun", 'hands him is reworded like any other', 'step 5', PF)
  p19(ORIENT_ALL, "hands him keeps the brief's own noun", 'hands him is reworded like any other', 'orient-all step 6', /^### 2\. /)
  p19(SCHEDULE, 'A Drop he kept whose brief hands him a pick not yet made', 'A Drop he kept', 'final call', PF)
  p19(SCHEDULE, 'with nothing left out too', 'when a task is left out', 'step 8 silent', /^### 8\. /)
  p19(SCHEDULE, 'draws the choices and puts them on its Board', 'takes it', 'step 8 orient', /^### 8\. /)
  p19(SCHEDULE, 'the grade settled a pick its brief hands you: "<clause>"', 'settled', 'step 8 settled', /^### 8\. /)
})

test('control p20: a filed task placed on an agent\'s words, placed late, or stamped with its marker on fails p20 alone', () => {
  const p20 = (from, to, what, within) => only(swap(FILES, SCHEDULE, from, to, within), ['p20'], what)
  p20('A `--tasks` an agent composed is not his words', 'A `--tasks` an agent composed is his words too', 'agent words', /^### 1\. /)
  p20('`Not now…` defers it', '`Not now…` places it', 'not now', PF)
  p20('never to a note that still reads `filed_by: lachy`', 'to every note', 'stamp', /^### 7\. /)
  const text = FILES[SCHEDULE]
  const a = text.indexOf('- **A task he filed** (§ 1, p83-1)')
  const bullet = text.slice(a, text.indexOf('\n- ', a) + 1)
  assert.ok(a > 0 && bullet.length > 200, 'control setup: the § 1.5 bullet')
  only({ ...FILES, [SCHEDULE]: text.replace(bullet, () => '').replace('\n### 2. ', () => `\n${bullet}\n### 2. `) }, ['p20'], 'after the final call')
})
