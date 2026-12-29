// Orient-reshuffle contracts (ADR 0027): the reshape step orient runs, carrying the retired split and
// gather verbs' machinery, and the routing around it. The checks pin contract tokens (flags, statuses,
// file names, section order) rather than sentences, so a rewording that keeps the contract passes.
// Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertHas, collapse, fencedBlocks, read, section, slice, walk } from '../lib/contract-text.mjs'

const reshuffle = read('skills/orient/reshuffle.md')
const orient = read('skills/orient/SKILL.md')
const grammar = read('skills/_shared/vault-grammar.md')
const R = (n) => collapse(section(reshuffle, new RegExp(`^## R${n}\\.`)) ?? '')
const S = (n) => collapse(section(orient, new RegExp(`^### ${n}\\.`)) ?? '')
const donts = collapse(section(reshuffle, /^## Don'ts/) ?? '')

test('the reshape step carries no inline task template and defers to the writer specs', () => {
  const templated = fencedBlocks(reshuffle).filter((b) => /^status: open$/m.test(b.join('\n')))
  assert.equal(templated.length, 0, 'a fenced block in reshuffle.md spells out task frontmatter')
  assertHas(R(5), 'R5', ['add-task.md', 'Step 4', 'Launch context', 'add-phase.md', 'add-project.md',
    'phase: N', 'touches:', 'work_depth:', 'Phase N · Task M', '**Verify:**', 'Resume prompt',
    '`**Read before deciding:** <the decision>`',
    /Don't set `rollout:` or `scope:`/])
  assertHas(donts, "reshuffle Don'ts", ['add-task.md', 'add-phase.md', 'add-project.md'])
})

test('phases number from N_max + 1, never from phase 0, and ordinals are never reused', () => {
  const c = collapse(reshuffle)
  assert.doesNotMatch(c, /=\s*phase\s+0\b/i)
  assert.doesNotMatch(c, /phase-0\s+tasks/i)
  assertHas(c, 'reshuffle.md', ['N_max + 1', 'states phases', '`p3.5` → P4', /never reused/])
  assert.deepEqual([...c.matchAll(/continu\w*\s+from\s+`?N_max`?(?!\s*\+)/g)].map((m) => m[0]), [])
})

test('in flight is defined once, in the vault grammar, with TaskNotes spelling', () => {
  const inFlight = collapse(section(grammar, /^## In flight$/) ?? '')
  assertHas(inFlight, 'vault-grammar.md § In flight', ['`status: in-progress`', '`in_progress`', '`review`', '**Live rollout**'])
  // ADR 0040 retired orient's batches: a `dispatched:` stamp no longer puts a task in flight.
  assert.doesNotMatch(inFlight, /`dispatched:`/, 'vault-grammar.md § In flight still reads the retired stamp')
  assertHas(S(2), 'orient § 2', ['_shared/vault-grammar.md` § In flight', /never route it again/, /never reshuffle it/])
  assert.doesNotMatch(S(2), /`dispatched:` stamp/, 'orient § 2 restates the in-flight definition')
  assertHas(R(1), 'R1', [/vault grammar's definition/, /never change/, /AMBIGUOUS/, /`thread`-tagged/,
    /contains `task` but not `thread`/, '`-p<N>-`'])
  // What orient § 4's bound apply left open (landed since the review, or withheld) is frozen with AMBIGUOUS:
  // the § 2 sweep predates the apply, so without this R1 could re-phase, drop or schedule finished work.
  assertHas(R(1), 'R1', [/Possibly landed — frozen too\.[^-]*AMBIGUOUS[^-]*`New since review`[^-]*`Reviewed, not applied`[^-]*never moved, restamped, dropped or scheduled/])
  assertHas(S(4), 'orient § 4', [/`New since review`[^.]*`Reviewed, not applied`[^.]*\. [^.]*join the reshuffle's frozen possibly-landed tier/])
  assert.doesNotMatch(R(1), /`status: in-progress`/, 'R1 restates the in-flight definition')
})

test('the grill is invoked by name and can stop at any point', () => {
  assertHas(R(3), 'R3', ['`grill-with-docs`', '`grill-me`', /stop at any point/, /Clear items are not grilled/])
})

test('backlinks: one pass, alias and heading forms, cache dirs excluded, out-of-vault links reported', () => {
  assertHas(R(5), 'R5.3', ['/usr/bin/grep -rlF -f', '`.git`', '`.obsidian`', '`.smart-env`', '`.trash`',
    '`]]`, `|`, `\\|` or `#`', /vault only/, /listed in the report/])
})

test('orient runs drift dry, reports it, and applies it on a default or --steer run, never --look', () => {
  assertHas(S(2), 'orient § 2', ['reconcile-project.py --project <slug> --json', /dry run/, /mktemp -d/,
    '`<dir>/<slug>.json`', /§ 4 binds the apply to that file/])
  assertHas(S(3), 'orient § 3', ['**Drift**'])
  assertHas(S(4), 'orient § 4', [/--apply --only <that project's saved dry-run file>/, /New since review/,
    /Reviewed, not applied/, /now\s+ambiguous/, /no longer drift/,
    /Ambiguous items are listed for Lachy and never applied/,
    /A default run and Steer only authorise them/, /the § 3 Drift line is the notice/, /`--look` applies none/,
    /scoped target applies no drift fixes/])
})

// A scoped target applies no drift fixes (§ 4), so its Drift line is report-only: § 3 must not tell the model
// to announce fixes for it, and CONTEXT.md's Drift entry must not say every non-look run fixes drift.
test('the Drift line is the notice only when fixes follow; a scoped target is report-only', () => {
  const s3 = S(3)
  const drift = s3.slice(s3.indexOf('**Drift**'), s3.indexOf('**Shape**'))
  assertHas(drift, 'orient § 3 Drift bullet', [/unless `--look` or a scoped target \(report-only then\)/,
    /notice[^.]*only when fixes will follow/, /scoped target, say it is report-only/])
  const entry = collapse(slice(read('CONTEXT.md'), /^- \*\*Drift\*\* —/, /^- \*\*/) ?? '')
  assertHas(entry, 'CONTEXT.md Drift entry', [/never a look-only one or a scoped target/])
  assert.doesNotMatch(entry, /any run but a look-only one(?! or a scoped target)/,
    'CONTEXT.md says drift is fixed on any run but a look-only one, scoped targets included')
})

// Every ADR whose ADR 0027 amendment still describes the three-way question carries ADR 0036's amendment
// beside it, so no ADR header reads as if orient still asks.
test('every ADR amended for the three-way question also carries ADR 0036\'s amendment', () => {
  const asked = /Amended by ADR 0027[^)]*(Reshuffle, Steer only or Look only|a Reshuffle or Steer only answer)/
  const hits = walk('docs/adr').filter((f) => f.endsWith('.md'))
    .map((file) => ({ file, head: collapse(slice(read(file), /^# /, /^## /) ?? '') }))
    .filter(({ head }) => asked.test(head))
  assert.deepEqual(hits.map((h) => h.file).sort(),
    ['docs/adr/0003-orient-is-project-altitude-next.md', 'docs/adr/0026-finished-work-closes-itself.md'])
  for (const { file, head } of hits) assert.match(head, /Amended by ADR 0036, 2026-10-14/, `${file} lacks ADR 0036's amendment`)
})

// ADR 0036 d5: Reshuffle is the default, not a question. § 4 asks nothing; `--steer` and `--look` (or the
// words in the arguments) are the opt-outs, an empty shape goes straight to steering, and `--look` writes nothing.
test('orient reshuffles by default; --steer and --look opt out, and Look only writes nothing', () => {
  const s4 = S(4)
  assert.doesNotMatch(s4, /AskUserQuestion/, 'orient § 4 still asks Reshuffle / Steer only / Look only')
  assertHas(s4, 'orient § 4', [/no question/i, /straight into the reshuffle \(§ 5\)/,
    /\*\*Steer only\*\* \(`--steer`, or "steer only" in the arguments\)[^.]*§ 6/,
    /\*\*Look only\*\* \(`--look`, or "look only" in the arguments\)[^.]*stop after § 3[^.]*no writes of any kind/,
    /\*\*An empty shape\*\*[^.]*nothing loose, unclear or unphased[^.]*no pull-ins[^.]*§ 6's steering/])
  const forms = section(orient, /^## Invocation forms/) ?? ''
  assertHas(forms, 'orient § Invocation forms', [/--steer\s+# /, /--look\s+# /])
  assert.doesNotMatch(forms, /Reshuffle \/ Steer only \/ Look only/, 'the invocation forms still offer the three-way question')
  // § 1 strips the opt-outs before the resolver sees the argument; `--debrief` stops before it (§ 10, ADR 0040).
  assertHas(S(1), 'orient § 1', [/orient's own flags \(`--steer`, `--look`/])
})

// The three-way question is gone from every surface Lachy or the model reads; only the flag wording stays.
test('no surface still offers Reshuffle / Steer only / Look only as a question', () => {
  const surfaces = { 'skills/orient/SKILL.md': orient, 'skills/orient/reshuffle.md': reshuffle, 'README.md': read('README.md'),
    'CONTEXT.md': read('CONTEXT.md') }
  for (const [file, text] of Object.entries(surfaces)) {
    const c = collapse(text)
    assert.doesNotMatch(c, /Steer only or Look only/, `${file} still offers the three-way question`)
    assert.doesNotMatch(c, /Reshuffle \/ Steer only/, `${file} still offers the three-way question`)
    assert.doesNotMatch(c, /picks \*\*Reshuffle\*\*|a Reshuffle or Steer only answer|or \*\*Look only\*\*\./, `${file} still treats Reshuffle as an answer`)
  }
})

test('orient schedules only parallel-shaped members and never runs another rollout', () => {
  assertHas(S(6), 'orient § 6', ['--tasks', '--regenerate', /At most one unfinished rollout per repo/,
    'unfinished-rollout check', /scoped target routes only the tasks its own reshuffle wrote/,
    /schedule nothing and touch nothing/, 'repair', /Uncommitted grill docs/])
  assert.doesNotMatch(collapse(orient), /pause_requested/, 'orient pauses rollouts')
  assert.ok(S(6).indexOf('**The slot write**') > S(6).indexOf('**Hands-on**'), 'the slot write precedes the steering answer')
})

// The sentence of § 6 that names schedule's SKILL.md must pass `--regenerate` and `--tasks` in one backtick
// span: superseding is orient's policy, and a `--regenerate` elsewhere in § 6 would pass a bare token check
// while orient called schedule without it (schedule § 0's check then refuses every supersede).
function scheduleCall(s6) {
  const sentence = s6.split(/(?<=[.!?])\s+/).find((x) => x.includes('skills/schedule/SKILL.md'))
  if (!sentence) return false
  return [...sentence.matchAll(/`([^`]+)`/g)].some((m) => m[1].includes('--regenerate') && m[1].includes('--tasks'))
}

// Schedule § 0 names one exception to "stop before step 1, nothing written": a `file` move or an
// `interrupted` finish made before a later refusal stays (the finish re-points task notes and closes out
// the prior rollout). Orient's stop branch must mirror it, not claim nothing was written.
test('orient\'s § 0-stop branch mirrors schedule\'s file/interrupted exception', () => {
  const stop = S(6).slice(S(6).indexOf('**Schedule stopped at § 0**'), S(6).indexOf('**Uncommitted grill docs.**'))
  assertHas(stop, 'orient § 6 stop branch', [/`file` move or an `interrupted` finish/, /re-points task notes/,
    /reports any such finish/])
  assert.doesNotMatch(stop, /wrote no note\b/, 'orient § 6 says schedule wrote no note at all')
})

test('orient calls schedule with --regenerate --tasks in the same span', () => {
  assert.ok(scheduleCall(S(6)), 'orient § 6 does not call schedule with `--regenerate --tasks <members>`')
})

test('control: --regenerate only in a later sentence fails scheduleCall', () => {
  const s6 = 'Run `${CLAUDE_PLUGIN_ROOT}/skills/schedule/SKILL.md` with `--tasks <members>`, naming the members. ' +
    'Pass `--regenerate` when superseding.'
  assert.equal(scheduleCall(s6), false)
  assert.equal(scheduleCall(s6.replace('`--tasks <members>`', '`--regenerate --tasks <members>`')), true)
})

// The Start when ready answer of § 9 (p23-6), collapsed: from its bold label to the next answer or the end of the
// list; null when absent.
const startWhenReady = (s9) => s9.match(/- \*\*Start when ready\*\*(.*?)(?= - \*\*|Execute's own runtime gate|$)/)?.[1] ?? null

test('the execute handoff has four moves and never homes a commit on the target default branch', () => {
  assertHas(S(9), 'orient § 9', ['**Fresh session**', '**Here**', '**Not yet**', '**Start when ready**',
    /`start: unattended`/, /default-branch/])
})

test('the execute handoff starts the lead in the Project root, the rollout clone (ADR 0042), and § 2 skips clone threads', () => {
  const s9 = S(9)
  assertHas(s9, 'orient § 9', ['Project root', '**Rollout launch.**', '--launch-check', 'start in the Project root, then `/thread:execute [[<rollout>]]`',
    'handoff-home.sh reads a rollout clone as its in-place twin'])
  assert.ok(!s9.includes('start in the target repo'), 'orient § 9 no longer says start in the target repo')
  assert.ok(!s9.includes('launched in the target repo'), 'orient § 9 Here no longer keys on the target repo')
  const threads = collapse(slice(section(orient, /^### 2\./) ?? '', /^- \*\*Threads\*\*/, /^- /) ?? '')
  assertHas(threads, 'orient § 2 Threads', ['--in-place', "read its in-place twin's file instead", 'never a thread'])
})

test('Start when ready stamps the note and runs neither execute nor handoff', () => {
  const answer = startWhenReady(S(9))
  assertHas(answer, 'orient § 9 Start when ready', [/stamp `start: unattended`/, /nothing runs/, /no handoff/,
    /Chorus Stage/, /`\/thread:execute \[\[<rollout>\]\]`/])
  for (const run of ['execute/SKILL.md', 'handoff/SKILL.md']) {
    assert.ok(!answer.includes(run), `the Start when ready answer runs ${run}`)
  }
  // control: an answer that runs execute fails the check
  const ran = S(9).replace('then end: nothing runs here', 'then run `${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md`; nothing runs here')
  assert.notEqual(ran, S(9), 'control is vacuous: the answer text moved')
  assert.ok(startWhenReady(ran).includes('execute/SKILL.md'), 'control: the mutated answer names execute')
})

// ADR 0078 d1: reconcile-project's dry run names a fix's landing write as the task's action, and a phase that write
// leaves open as a skipped line; orient reports both as landed, never done, in the words the script prints.
function carriedReport(orientText, rpText) {
  const s3 = collapse(section(orientText, /^### 3\./) ?? '')
  const s4 = collapse(section(orientText, /^### 4\./) ?? '')
  const drift = s3.slice(s3.indexOf('**Drift**'), s3.indexOf('**Placement**'))
  const out = []
  for (const w of ['"carried": "landed, carried (status: review)"', '"owed": "landed, carry-back owed (status: done)"']) {
    if (!rpText.includes(w)) out.push(`script action ${w}`)
  }
  if (!rpText.includes('return f"phase {phase} left open: [[{task}]] lands carried (ADR 0078 d1)"')) out.push('script left open')
  if (!/`task <slug>: landed, carried \(status: review\)` is a fix at review until `prove` proves it/.test(s4)) out.push('§ 4 carried row')
  if (!/`task <slug>: landed, carry-back owed \(…\)` row a done that prove carries back later/.test(s4)) out.push('§ 4 owed row')
  if (!/`phase <slug> left open: \[\[<task>\]\] lands carried \(…\)` is a phase left open until that fix is proven/.test(s4)) out.push('§ 4 left open')
  if (!/`landed, carried \(status: review\)` and `landed, carry-back owed \(status: done\)` land a fix and never close it/.test(drift)) out.push('§ 3 Drift action')
  return out
}

test('orient reports a carried landing and a phase left open as reconcile-project prints them', () => {
  assert.deepEqual(carriedReport(orient, read('skills/_shared/scripts/reconcile-project.py')), [])
})

test('control: a dropped carried report, or a script that renames its words, fails its check', () => {
  const rp = read('skills/_shared/scripts/reconcile-project.py')
  const drop = (from) => { assert.ok(orient.includes(from), `control setup: ${from}`); return orient.replace(from, 'x') }
  assert.deepEqual(carriedReport(drop('is a fix at review until `prove` proves'), rp), ['§ 4 carried row'])
  assert.deepEqual(carriedReport(drop('row a done that prove carries back later'), rp), ['§ 4 owed row'])
  assert.deepEqual(carriedReport(drop('is a phase left open until'), rp), ['§ 4 left open'])
  assert.deepEqual(carriedReport(drop('land a fix and never close it'), rp), ['§ 3 Drift action'])
  assert.deepEqual(carriedReport(orient, rp.replace('lands carried (ADR 0078 d1)"', 'landed, carried"')), ['script left open'])
  assert.deepEqual(carriedReport(orient, rp.replace('"carried": "landed, carried (status: review)"', '"carried": "status: done"')),
    ['script action "carried": "landed, carried (status: review)"'])
})

// ADR 0074 d3: a row commits only to the checkout it launches from, and serial-chains.py plan refuses one that does
// not (tests/serial-chains.test.sh P5 runs that refusal, its split remedy and the alias resolution R2's `launch:
// claude` relies on). R2 cuts a unit that would commit in two checkouts into one task per checkout before R4's gate,
// R3's rewrites and R4's re-rendered rows keep to it, so the roadmap Lachy approves is the one schedule takes.
function oneCheckout(reshuffleText, adrText) {
  const sec = (n) => collapse(section(reshuffleText, new RegExp(`^## R${n}\\.`)) ?? '')
  const r2 = sec(2)
  const r4 = sec(4)
  const out = []
  if (!r2.includes('**One checkout per task** (ADR 0074 d3)')) out.push('pointer')
  if (!r2.includes('R3 rewrites, splits or specs')) out.push('rewrites')
  if (!['one task per checkout', '`depends-on:`', "R4's table"].every((s) => r2.includes(s))) out.push('split')
  if (!r2.includes('**Read...** item') || !r2.includes('never a `touches:` entry')) out.push('read')
  if (!['no `launch:`', '`launch: claude`', '`claude` from `<checkout>`'].every((s) => r2.includes(s))) out.push('alias-less')
  if (!/cannot tell which checkout[^.]*says so in its body/.test(r2)) out.push('unknown')
  if (!['**One checkout per task**', 'different checkouts', 'stays two rows'].every((s) => r4.includes(s))) out.push('gate')
  if (!adrText.includes('**d3. A row commits only to the checkout it launches from.**')) out.push('adr')
  return out
}

const adr0074 = read('docs/adr/0074-one-chain-per-project-and-sign-ins-at-schedule.md')

test('every row R4 puts to him commits in one checkout: R2 cuts it, R3 and R4 keep it (ADR 0074 d3)', () => {
  assert.deepEqual(oneCheckout(reshuffle, adr0074), [])
})

test('control: each dropped piece fails its own key', () => {
  // Every occurrence goes, so a piece the file repeats elsewhere cannot keep its key green.
  const drop = (text, from) => { assert.ok(text.includes(from), `control setup: ${from}`); return text.replaceAll(from, 'x') }
  assert.deepEqual(oneCheckout(drop(reshuffle, '**One checkout per task** (ADR 0074 d3)'), adr0074), ['pointer'])
  assert.deepEqual(oneCheckout(drop(reshuffle, 'R3 rewrites, splits or specs'), adr0074), ['rewrites'])
  assert.deepEqual(oneCheckout(drop(reshuffle, "R4's table"), adr0074), ['split'])
  assert.deepEqual(oneCheckout(drop(reshuffle, 'never a `touches:` entry'), adr0074), ['read'])
  assert.deepEqual(oneCheckout(drop(reshuffle, '`claude` from `<checkout>`'), adr0074), ['alias-less'])
  assert.deepEqual(oneCheckout(drop(reshuffle, 'says so in its body'), adr0074), ['unknown'])
  assert.deepEqual(oneCheckout(drop(reshuffle, 'stays two rows'), adr0074), ['gate'])
  assert.deepEqual(oneCheckout(reshuffle, drop(adr0074, '**d3. A row commits only to the checkout it launches from.**')), ['adr'])
})

// p68-1 (ADR 0047's 2026-12-16 amendment): a task that opens with a probe-first gate is cut in two by R2, the probe
// (its Verify writes its `probe result:` line) and the build (the old note, kept, carrying the `probe first:` line the
// scripts read); R3 never grills the build's fork while its probe is open, and opens with the probe's result once it
// has landed; R5.2 writes both pieces and removes the line in the save that writes the grilled ruling.
function probeCut(reshuffleText) {
  const sec = (n) => collapse(section(reshuffleText, new RegExp(`^## R${n}\\.`)) ?? '')
  const [r2, r3, r5] = [sec(2), sec(3), sec(5)]
  const out = []
  if (!r2.includes('**A task that opens with a probe-first gate**') || !r2.includes('shown in R4\'s table as an unbundle')) out.push('cut')
  if (!r2.includes('whose **Verify:** line writes `- <UTC ISO> probe result: <what it found>`')) out.push('verify')
  if (!r2.includes('The **build** is the old note, kept so its dependants keep their links') ||
    !r2.includes('`- <UTC ISO> probe first: [[<probe>]]; its fork, after it lands: <fork>`')) out.push('build')
  if (!/already carry a `probe first:` line is cut, and R2 never cuts it again[^.]*unless its `probeLine` is `lost`/.test(r2)) out.push('once')
  if (!/probe left no result to read[^.]*is \*\*unclear\*\*/.test(r2)) out.push('unclear')
  if (!r3.includes('is not grilled while its probe is an open task') ||
    !r3.includes('`The probe ([[<probe>]]) found: <result>.`')) out.push('grill')
  if (!r5.includes('**A probe-first cut**') ||
    !/`probe first:` line is removed in the same save that writes the grilled ruling/.test(r5)) out.push('removal')
  return out
}

test('a probe-first task is cut into the probe and the build, and its fork is grilled once the probe has landed (p68-1)', () => {
  assert.deepEqual(probeCut(reshuffle), [])
})

test('control: each dropped piece of the probe-first cut fails its own key', () => {
  const drop = (from) => { assert.ok(reshuffle.includes(from), `control setup: ${from}`); return reshuffle.replaceAll(from, 'x') }
  assert.deepEqual(probeCut(drop('**A task that opens with a probe-first gate**')), ['cut'])
  assert.deepEqual(probeCut(drop('`- <UTC ISO> probe result: <what it found>`')), ['verify'])
  assert.deepEqual(probeCut(drop('The **build** is the old note')), ['build'])
  assert.deepEqual(probeCut(drop('R2 never cuts it again')), ['once'])
  assert.deepEqual(probeCut(drop('is **unclear**: R3 reads what the probe left')), ['unclear'])
  assert.deepEqual(probeCut(drop('(R2) is not grilled while')), ['grill'])
  assert.deepEqual(probeCut(drop('is removed in the same save that writes the grilled ruling')), ['removal'])
})

// p79-1 (ADR 0034's 2026-12-27 amendment): a credential the note declares is not asked again at schedule only because
// R5.2 leaves its line in a form schedule's `preflight` reads: his sign-off restates the gate's words verbatim in the
// one form execute's claim compares (`credential:`, singular, not bold), and a line a class records is reworded to that
// class's template. R3 (c) says so, and asks when the note names no one declared key.
function declaredCredential(reshuffleText) {
  const sec = (n) => collapse(section(reshuffleText, new RegExp(`^## R${n}\\.`)) ?? '')
  const [r3, r5] = [sec(3), sec(5)]
  const out = []
  if (!r3.includes("Asked or recorded here, it is not asked again at schedule. This holds for a credential the note declares because R5.2 leaves its line in the form schedule's `preflight` reads") ||
    !r3.includes('a declared line its class reader refuses is asked at schedule § 1.5')) out.push('why')
  if (!r3.includes("do not say which declared key they mean, ask it here, never record it")) out.push('ask')
  if (!r5.includes("its bullet is `- credential: <the gate's words>[; <his Note>] (approved <date>, asked ahead at orient)`, one bullet per gate, on one line: " +
    "the note's own words verbatim, and the kind singular and not bold however the note writes it")) out.push('verbatim')
  if (!r5.includes("the line is reworded in the same save to its class's template form")) out.push('reword')
  if (!r5.includes('A line naming two credentials is split, one line each, and the one no class holds keeps its words and its question')) out.push('split')
  return out
}

test('a credential the note declares keeps a line schedule reads: signed verbatim, or reworded to its class template (p79-1)', () => {
  assert.deepEqual(declaredCredential(reshuffle), [])
  const drop = (from) => { assert.ok(reshuffle.includes(from), `control setup: ${from}`); return reshuffle.replace(from, 'x') }
  for (const [key, from] of [['why', 'This holds for a credential the note declares'], ['ask', 'which declared key they mean'],
    ['verbatim', 'the kind singular and not bold'], ['reword', 'the line is reworded in the same save'], ['split', 'two credentials is split']]) {
    assert.deepEqual(declaredCredential(drop(from)), [key], `control: ${from}`)
  }
})

// p79-2 (ADR 0047's 2026-12-28 amendment): schedule's Pre-flight sends a task whose brief hands him a pick here. R2 finds
// it unclear, R3 draws the choices onto its Board, and R5.2 records his answer where the ranker reads it, in a question
// that keeps the brief's noun; a cut made for a pick runs the task that draws the choices first.
function handedPick(reshuffleText) {
  const sec = (n) => collapse(section(reshuffleText, new RegExp(`^## R${n}\\.`)) ?? '')
  const [r2, r3, r5] = [sec(2), sec(3), sec(5)]
  const out = []
  if (!r2.includes('**A task whose brief hands him a pick nobody has made**') ||
    !r2.includes('`its brief hands you a pick not yet made: <clause>`')) out.push('unclear')
  if (!r3.includes('draws the choices first and puts them on its Board') || !r3.includes('with an image')) out.push('board')
  if (!r5.includes('gets `priority: high`')) out.push('first')
  if (!r5.includes('`- <question> → <answer>` under `## Decisions (<YYYY-MM-DD> grill)`') || !r5.includes("the brief's own noun")) out.push('answer')
  return out
}

test('a pick a brief hands him is drawn, put on the Board and recorded where the ranker reads it (p79-2)', () => {
  assert.deepEqual(handedPick(reshuffle), [])
  const drop = (from) => { assert.ok(reshuffle.includes(from), `control setup: ${from}`); return reshuffle.replace(from, 'x') }
  for (const [key, from] of [['unclear', '**A task whose brief hands him a pick nobody has made**'], ['board', 'puts them on its Board'],
    ['first', 'gets `priority: high`'], ['answer', '`## Decisions (<YYYY-MM-DD> grill)`, the question naming']]) {
    assert.deepEqual(handedPick(drop(from)), [key], `control: ${from}`)
  }
})

// p83-1 (Chorus ADR 0129, rulings 27 to 30): a task he filed himself starts only once he agrees to its place, so an
// attended orient has to list it, make it an item (or a clear, phased one never reaches the gate), show its row, take
// the marker off by `place` after any rename, and keep an unplaced one out of every `--tasks`.
function filedByHim(orientText, reshuffleText) {
  const s = (n) => collapse(section(orientText, new RegExp(`^### ${n}\\.`)) ?? '')
  const r = (n) => collapse(section(reshuffleText, new RegExp(`^## R${n}\\.`)) ?? '')
  const [s3, r5] = [s(3), r(5)]
  const out = []
  const list = s3.indexOf('- **You filed these** (p83-1')
  if (list < 0 || list > s3.indexOf('- **Shape**') || !s3.includes('it is printed in every mode, Look only included, whole, never a count')) out.push('list')
  if (!s3.includes('It names each task he filed that R1 takes as an item')) out.push('shape')
  if (!s(4).includes('A task he filed (reshuffle R1, **A task he filed**) is an item too, clear and phased or not, so a shape that holds one is never empty')) out.push('empty')
  if (!r(1).includes('- **A task he filed — open.**') || !r(1).includes('is an item even when it is clear and phased')) out.push('item')
  if (!r(4).includes('marked `you filed this <captured date>`') || !r(4).includes('a `keeps its place` one included') ||
    !r(4).includes('keep the marker, so nothing starts that task')) out.push('row')
  if (!/estate-dispatch\.py place --task <slug> --by orient`, after any rename and with the new slug/.test(r5) ||
    !r5.includes('A row he left waiting gets none')) out.push('place')
  if (!s(6).includes('**A task he filed and has not placed** (p83-1) goes into no `--tasks`')) out.push('route')
  return out
}

test('a task he filed is listed, made an item, shown at the gate, placed by the script and never routed before (p83-1)', () => {
  assert.deepEqual(filedByHim(orient, reshuffle), [])
  const drop = (text, from) => { assert.ok(text.includes(from), `control setup: ${from}`); return text.replace(from, 'x') }
  for (const [key, from] of [['list', '- **You filed these** (p83-1'], ['shape', 'It names each task he filed that R1'],
    ['empty', 'is an item too, clear and phased or not'], ['route', '**A task he filed and has not placed**']]) {
    assert.deepEqual(filedByHim(drop(orient, from), reshuffle), [key], `control: ${from}`)
  }
  for (const [key, from] of [['item', 'is an item even when it is clear and phased'], ['row', 'a `keeps its place` one included'],
    ['place', 'after any rename and with the new slug']]) {
    assert.deepEqual(filedByHim(orient, drop(reshuffle, from)), [key], `control: ${from}`)
  }
})
