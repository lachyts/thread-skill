// Schedule supersede contract: when `--regenerate` replaces an earlier rollout, schedule step 7.5 stamps
// the prior note (`status: done` + `superseded_by:`) and then moves it into Work/Tasks/Archive/Rollouts/
// itself. Left in the Work/Tasks/ root at `status: done`, the daily sweep's archiver files it into
// Work/Tasks/Archive/ (TaskNotes auto-archives only `merged`, never `done`), the wrong folder for a
// rollout. The planner runs no git (its Don'ts), so the plain `mv` is committed by the daily sweep.
//
// Every paragraph rule lives in one pure function, checkSupersede, that returns named failures, so the
// real paragraph and the control cases run through identical logic and the matcher can't pass
// vacuously. Phrase checks run on whitespace-collapsed text; the paragraph is sliced fence-aware.
// Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')

const schedule = read('skills/schedule/SKILL.md')
const execute = read('skills/execute/SKILL.md')
const template = read('skills/schedule/rollout-template.md')

const collapse = (s) => s.replace(/\s+/g, ' ').trim()
// The fence rule refs.test uses: a line opening with ``` or ~~~ (after whitespace) toggles.
const FENCE = /^\s*(```|~~~)/

const LABEL = '**Superseding a prior rollout.**'
const ROLLOUTS = 'Work/Tasks/Archive/Rollouts/'

// From the line containing `label` up to (not including) the next blank line or `##`/`###` heading
// outside a fence.
function paragraph(text, label) {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => l.includes(label))
  assert.ok(start >= 0, `no line contains ${label}`)
  const out = [lines[start]]
  let inFence = false
  for (const l of lines.slice(start + 1)) {
    if (FENCE.test(l)) inFence = !inFence
    else if (!inFence && (/^\s*$/.test(l) || /^#{2,3} /.test(l))) break
    out.push(l)
  }
  return out.join('\n')
}

// Clauses of a collapsed paragraph: split on `;` and on sentence ends (`. ` before a capital, a
// backtick or `*`). Each clause keeps its start offset in the paragraph.
function clauses(para) {
  const out = []
  const SPLIT = /;\s*|\.\s+(?=[A-Z`*])/g
  let from = 0
  let m
  while ((m = SPLIT.exec(para)) !== null) {
    out.push({ text: para.slice(from, m.index), at: from })
    from = m.index + m[0].length
  }
  out.push({ text: para.slice(from), at: from })
  return out
}

const BARE = /Work\/Tasks\/Archive\/(?!Rollouts)/g
const MOVE = /\bmv\b|\bmove\b/i

// Named failures for a supersede paragraph; [] means it holds every rule.
function checkSupersede(raw) {
  const para = collapse(raw)
  const cs = clauses(para)
  const fails = []

  // stamps: the new note's back-pointer and the prior note's close-out stamps.
  if (!['supersedes:', 'status: done', 'superseded_by:'].every((k) => para.includes(k))) fails.push('stamps')

  // move-dest: one clause both moves the note and names Archive/Rollouts/ as where it goes.
  const moveDest = cs.find((c) => MOVE.test(c.text) && c.text.includes(ROLLOUTS))
  if (!moveDest) fails.push('move-dest')

  // no-wrong-dest: bare Work/Tasks/Archive/ appears only as the daily sweep's filing target or as a move
  // source ("from `Work/Tasks/Archive/…`"), never as the move's destination.
  const wrong = cs.some((c) => [...c.text.matchAll(BARE)].some((m) => {
    if (/daily sweep/i.test(c.text)) return false
    return !/\bfrom\b/.test(c.text.slice(Math.max(0, m.index - 12), m.index))
  }))
  if (wrong) fails.push('no-wrong-dest')

  // order: stamps before the move, so a half-done step leaves a stamped note the reconciler can see.
  const stampAt = para.indexOf('superseded_by:')
  if (!moveDest || stampAt < 0 || stampAt >= moveDest.at) fails.push('order')

  // mechanism: the daily sweep is named, and no auto-archive claim (TaskNotes' or anyone's) remains.
  if (!/daily sweep/i.test(para) || /auto-archiv/i.test(para)) fails.push('mechanism')

  // no-git: the planner's Don'ts forbid git, so the move is a plain `mv` the daily sweep commits. Every
  // commit instruction in the paragraph is attributed to the daily sweep in its own clause, and some
  // clause names the daily sweep as the committer ("Then commit the vault." is the copy-paste risk).
  const commits = cs.filter((c) => /\bcommit/i.test(c.text))
  if (/\bgit\s+(mv|add|commit|push)\b/.test(para) || commits.length === 0 ||
    !commits.every((c) => /daily sweep/i.test(c.text))) fails.push('no-git')

  // mkdir: the destination folder is created in the move's own clause when absent.
  if (!cs.some((c) => c.text.includes('`mkdir -p`') && c.text.includes('Archive/Rollouts/'))) fails.push('mkdir')

  // pickup: a prior note the daily sweep already filed into bare Archive/ is moved on from there (the
  // chorus-rollout-2026-09-21 incident).
  if (!cs.some((c) => c.text.includes('Work/Tasks/Archive/<prior-slug>.md') && MOVE.test(c.text) &&
    /\bfrom there\b/.test(c.text))) fails.push('pickup')

  // leave-in-place: a prior note already in Archive/Rollouts/ is left where it is.
  if (!cs.some((c) => /already in `[^`]*Archive\/Rollouts\/`/.test(c.text) && /\bleave it\b/i.test(c.text))) {
    fails.push('leave-in-place')
  }

  // no-overwrite: a same-named file already archived is never clobbered; the negation sits in the same
  // clause as the Rollouts folder or "same-named", so inverted wording fails.
  if (!cs.some((c) => /\b(never|don't|do not)\s+overwrite\b/i.test(c.text) &&
    (c.text.includes('Archive/Rollouts/') || /same-named/i.test(c.text)))) fails.push('no-overwrite')

  // collision: a collision skips only the move and the run continues (step 7 must still re-stamp the
  // tasks); no clause about the collision halts the run.
  const coll = cs.filter((c) => /collision/i.test(c.text))
  if (!coll.some((c) => /\bskip\b/i.test(c.text) && /\bcontinue\b/i.test(c.text)) ||
    coll.some((c) => /\b(stop|halt|abort)\b/i.test(c.text))) fails.push('collision')

  // no-overwrite-path: step 6 never offers **Overwrite** (an unfinished same-day note is § 0's to supersede
  // or refuse, and a finished one's slug is never reused), so no clause may describe an Overwrite path: a
  // clause naming **Overwrite** must say it never happens.
  if (cs.some((c) => c.text.includes('**Overwrite**') && !/\bnever\b/i.test(c.text))) fails.push('no-overwrite-path')
  return fails
}

const real = paragraph(schedule, LABEL)

test('schedule step 7.5: the supersede paragraph stamps, then moves the prior note into Archive/Rollouts/', () => {
  assert.deepEqual(checkSupersede(real), [])
})

test('schedule Don\'ts still forbid git from the planner (the supersede move relies on it)', () => {
  assert.ok(collapse(schedule).includes("Don't run `git` operations"),
    'schedule lost its no-git Don\'t; the supersede paragraph and the Don\'ts must change together')
})

test('schedule, execute and the rollout template agree on the rollout archive folder', () => {
  for (const [name, text] of [['schedule supersede paragraph', real], ['execute SKILL.md', execute],
    ['rollout-template.md', template]]) {
    assert.ok(collapse(text).includes(ROLLOUTS), `${name} no longer names ${ROLLOUTS}`)
  }
})

// ---- controls: the matcher must reject each known-bad shape ------------------------------------

// A synthetic paragraph that holds every rule; each control below breaks exactly one clause of it and
// must fail with exactly the rule that clause pins.
const GOOD = [
  `${LABEL} When \`--regenerate\` replaces an earlier rollout, stamp \`supersedes: "[[<prior>]]"\` in this note's ` +
    'frontmatter, and close out the prior rollout, stamps first and then the move.',
  'This note is always a new file (step 6 never offers **Overwrite**), so the prior note is never the note this ' +
    'run wrote.',
  'Set `status: done` + `superseded_by: "[[<this>]]"` on the prior note.',
  'Then move it with a plain `mv` into `~/repos/obsidian/Work/Tasks/Archive/Rollouts/`, running `mkdir -p` on ' +
    'that folder first if it is absent.',
  'Left in `Work/Tasks/` the daily sweep would file it into `Work/Tasks/Archive/`, the wrong folder.',
  'Find the prior note wherever it sits: `Work/Tasks/<prior-slug>.md` is the normal case; at ' +
    '`Work/Tasks/Archive/<prior-slug>.md` the daily sweep already filed it, so move it on from there; already in ' +
    '`Work/Tasks/Archive/Rollouts/`, leave it where it is.',
  'Never overwrite a same-named file already in `Archive/Rollouts/`: on a collision skip only the move, report the ' +
    'collision and continue the run.',
  'Schedule leaves the commit to the daily sweep (the planner runs no git).',
]
const para = (...parts) => parts.join(' ')
const swap = (i, text) => para(...GOOD.map((p, j) => (j === i ? text : p)))
const drop = (i) => para(...GOOD.filter((_, j) => j !== i))

test('control baseline: the synthetic paragraph holds every rule', () => {
  assert.deepEqual(checkSupersede(para(...GOOD)), [])
})

const onlyFails = (text, rules, label) => assert.deepEqual(checkSupersede(text), rules, `${label}`)

test('control A: the old wording (auto-archive claim, no move) fails', () => {
  const text = `${LABEL} When \`--regenerate\` replaces an earlier rollout, stamp \`supersedes: "[[<prior>]]"\` in ` +
    `this note's frontmatter, and close out the prior rollout: set \`status: done\` (TaskNotes only knows \`open\` / ` +
    `\`in-progress\` / \`done\`, and \`done\` auto-archives it out of the open list) + \`superseded_by: "[[<this>]]"\` ` +
    'to record *why* it closed. Its already-landed tasks stay `done`; its still-open tasks are re-planned into this rollout.'
  const fails = checkSupersede(text)
  for (const f of ['move-dest', 'mechanism', 'no-overwrite', 'pickup', 'leave-in-place']) {
    assert.ok(fails.includes(f), `control A missed ${f}: ${fails}`)
  }
})

test('control B: moving into bare Work/Tasks/Archive/ fails', () => {
  onlyFails(swap(3, 'Then move it with a plain `mv` into `Work/Tasks/Archive/`, running `mkdir -p` on ' +
    '`Archive/Rollouts/` first if it is absent.'), ['move-dest', 'no-wrong-dest', 'order'], 'control B')
})

test('control C: the right folder via git fails', () => {
  onlyFails(swap(7, 'Then `git commit` the move; the daily sweep does the rest.'), ['no-git'], 'control C')
})

test('control D: an unattributed "Then commit the vault." fails no-git', () => {
  onlyFails(swap(7, 'Then commit the vault.'), ['no-git'], 'control D')
})

test('control E: a valid Rollouts move placed before the superseded_by: stamp fails order', () => {
  const text = para(GOOD[0], GOOD[1], GOOD[3], GOOD[2], ...GOOD.slice(4))
  onlyFails(text, ['order'], 'control E')
})

test('control F: inverted overwrite wording fails no-overwrite', () => {
  onlyFails(swap(6, 'Overwrite any same-named file already in `Archive/Rollouts/`: on a collision skip only the ' +
    'move, report the collision and continue the run.'), ['no-overwrite'], 'control F')
})

test('control G: no pickup from bare Archive/ fails pickup', () => {
  onlyFails(swap(5, 'Find the prior note wherever it sits: `Work/Tasks/<prior-slug>.md` is the normal case; ' +
    'already in `Work/Tasks/Archive/Rollouts/`, leave it where it is.'), ['pickup'], 'control G')
})

test('control H: no leave-in-place for a note already in Archive/Rollouts/ fails leave-in-place', () => {
  onlyFails(swap(5, 'Find the prior note wherever it sits: `Work/Tasks/<prior-slug>.md` is the normal case; at ' +
    '`Work/Tasks/Archive/<prior-slug>.md` the daily sweep already filed it, so move it on from there.'),
  ['leave-in-place'], 'control H')
})

test('control I: no mkdir -p for the destination fails mkdir', () => {
  onlyFails(swap(3, 'Then move it with a plain `mv` into `~/repos/obsidian/Work/Tasks/Archive/Rollouts/`.'),
    ['mkdir'], 'control I')
})

test('control J: a collision that halts the run fails collision', () => {
  onlyFails(swap(6, 'Never overwrite a same-named file already in `Archive/Rollouts/`: stop and report the ' +
    'collision instead.'), ['collision'], 'control J')
})

test('control K: an Overwrite path in the close-out paragraph fails no-overwrite-path', () => {
  onlyFails(swap(1, 'None of this applies on the same-day **Overwrite** path: when the prior rollout is the note ' +
    'being overwritten (same slug), stamp nothing and move nothing.'), ['no-overwrite-path'], 'control K')
  onlyFails(drop(1), [], 'control K: a paragraph that never names Overwrite holds')
})

// ---- order: write, carry, stamp, then close out (p12-10) -----------------------------------------
// A supersede writes the new note in step 6 and only then carries the prior note's unlanded tasks
// into it (`reconcile-rollout.py carry`), so no task ever points at a missing rollout; step 7 stamps the
// tasks; the prior note closes out last (step 7.5, the LABEL paragraph), so an interrupted run always
// leaves it open for § 0's unfinished-rollout check to pair with the new one. Pure, like checkSupersede.

// The lines of the `###`-headed section whose heading line matches `re`, up to the next `##`/`###`
// heading outside a fence ('' when absent).
function sectionOf(text, re) {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => re.test(l))
  if (start < 0) return ''
  const out = [lines[start]]
  let inFence = false
  for (const l of lines.slice(start + 1)) {
    if (FENCE.test(l)) inFence = !inFence
    else if (!inFence && /^#{2,3} /.test(l)) break
    out.push(l)
  }
  return out.join('\n')
}

function checkSupersedeOrder(text) {
  const fails = []
  // carry-in-6: one step-6 sentence runs the carry (not the --dry-run preview) once the note is written.
  const six = collapse(sectionOf(text, /^### 6\. /))
  if (!six.split(/(?<=[.!?])\s+/).some((x) => /reconcile-rollout\.py carry --from/.test(x) && !/--dry-run/.test(x) &&
    /\bwritten\b/.test(x))) fails.push('carry-in-6')
  // close-out-last: the LABEL paragraph sits after the step-7 heading and says it runs after step 7.
  const lines = text.split('\n')
  const seven = lines.findIndex((l) => /^### 7\. /.test(l))
  const label = lines.findIndex((l) => l.includes(LABEL))
  if (seven < 0 || label < seven || !/after step 7\b/.test(collapse(paragraph(text, LABEL)))) fails.push('close-out-last')
  return fails
}

test('schedule writes the new note, carries into it, stamps, then closes out the prior rollout last', () => {
  assert.deepEqual(checkSupersedeOrder(schedule), [])
})

const ORDER_GOOD = [
  '### 6. Write the rollout note', '',
  'Once this note is written, run `python3 x/reconcile-rollout.py carry --from <prior>.md --to <this>.md`. It re-points the tasks.', '',
  '### 7. Update each task\'s frontmatter', '', 'Stamp every task.', '',
  '### 7.5. Close out a superseded rollout', '',
  `${LABEL} Close out the prior rollout last, after step 7 has stamped this rollout's tasks.`, '',
  '### 8. Print summary', '',
].join('\n')

test('control baseline: the synthetic order holds every rule', () => {
  assert.deepEqual(checkSupersedeOrder(ORDER_GOOD), [])
})

test('control: no carry in step 6 fails carry-in-6', () => {
  assert.deepEqual(checkSupersedeOrder(ORDER_GOOD.replace(/Once this note is written, run `[^`]*`\./, 'Write it.')), ['carry-in-6'])
})

test('control: a carry that does not wait for the written note fails carry-in-6', () => {
  assert.deepEqual(checkSupersedeOrder(ORDER_GOOD.replace('Once this note is written, run', 'Run')), ['carry-in-6'])
})

test('control: the close-out paragraph inside step 6 fails close-out-last', () => {
  const para = `${LABEL} Close out the prior rollout last, after step 7 has stamped this rollout's tasks.`
  const moved = ORDER_GOOD.replace(`${para}\n`, '').replace('It re-points the tasks.\n', `It re-points the tasks.\n\n${para}\n`)
  assert.deepEqual(checkSupersedeOrder(moved), ['close-out-last'])
})

test('control: a close-out paragraph that does not say "after step 7" fails close-out-last', () => {
  assert.deepEqual(checkSupersedeOrder(ORDER_GOOD.replace(', after step 7 has stamped this rollout\'s tasks', '')), ['close-out-last'])
})

// ---- hold-carry: a rollout-scope hold_until survives a supersede (p30-3; vault-grammar § Hold until) ----------
// A hold kept only as prose was lost in the 10-21 → 10-26 regenerate (Q50). Step 1's carry preview names the prior's
// `hold_until` line and the confirm lists it (the new rollout starts held), and step 6's carry copies it verbatim into
// the new note. Pure, like checkSupersede.
function checkHoldCarry(text) {
  const one = collapse(sectionOf(text, /^### 1\. /))
  const six = collapse(sectionOf(text, /^### 6\. /))
  if (!one.includes('the preview prints one `hold_until pr=<pr> merged=<value>` line') ||
    !one.includes('the `hold_until` line when the preview printed one (the new rollout starts held until that PR merges; to drop it, remove the line from the new note after the run)') ||
    !six.includes('It also copies a standing rollout-scope `hold_until` from the prior verbatim into this note') ||
    !six.includes('(Q50)')) return ['hold-carry']
  return []
}

test("schedule step 1's preview and confirm name the prior's hold_until, and step 6's carry copies it", () => {
  assert.deepEqual(checkHoldCarry(schedule), [])
})

test('control: a confirm that drops the hold_until line fails hold-carry', () => {
  const cut = schedule.replace(', the `hold_until` line when the preview printed one (the new rollout starts held until that PR merges; to drop it, remove the line from the new note after the run)', '')
  assert.notEqual(cut, schedule, 'control is vacuous')
  assert.deepEqual(checkHoldCarry(cut), ['hold-carry'])
})

test('control: a step 6 that never copies the hold fails hold-carry', () => {
  const cut = schedule.replace('It also copies a standing rollout-scope `hold_until` from the prior verbatim into this note', 'It leaves the prior\'s `hold_until` behind')
  assert.notEqual(cut, schedule, 'control is vacuous')
  assert.deepEqual(checkHoldCarry(cut), ['hold-carry'])
})

// ---- never-on-merge (p30-4; vault-grammar § Approved queue): carry copies an approved queue's hold, never its
// `on_merge:`, so the new note keeps a plain hold its first `next` releases; step 6 and the template's line say so.
function checkNeverOnMerge(text, tpl) {
  const six = collapse(sectionOf(text, /^### 6\. /))
  const line = tpl.split('\n').find((l) => l.startsWith('# on_merge:')) ?? ''
  if (!six.includes("It never copies an approved queue's `on_merge:`") || !six.includes('the new note keeps a plain hold') ||
    !line.includes('carry never copies it')) return ['never-on-merge']
  return []
}

test("schedule step 6's carry never copies on_merge, and the template's line says so", () => {
  assert.deepEqual(checkNeverOnMerge(schedule, template), [])
})

test('control: a step 6 or a template line that carries on_merge fails never-on-merge', () => {
  const cut = schedule.replace("It never copies an approved queue's `on_merge:`", "It copies an approved queue's `on_merge:` too")
  assert.notEqual(cut, schedule, 'control is vacuous')
  assert.deepEqual(checkNeverOnMerge(cut, template), ['never-on-merge'])
  const tcut = template.replace('carry never copies it', 'carry copies it')
  assert.notEqual(tcut, template, 'control is vacuous')
  assert.deepEqual(checkNeverOnMerge(schedule, tcut), ['never-on-merge'])
})

// ---- join (ADR 0078 d6): this project's running rollout takes a later schedule's tasks in place --------------------
// § 0 prints `join <rollout>`; step 7's **Join** stamps every other field first, then runs `reconcile-rollout.py join`
// from this run's root (guard-exempt, since a running rollout's snapshot predates the verb), then the Cross-project
// waits; step 8 reports the Joined line, the holds and an unapplied --regenerate. Its callers and the snapshot doc name
// it, and the forms it writes are a cross-version contract. Pure, like checkSupersede: one control per rule.
const JOIN_TEXTS = {
  schedule,
  template,
  fit: read('skills/_shared/execution-fit.md'),
  orient: read('skills/orient/SKILL.md'),
  backlog: read('skills/orient/backlog.md'),
  orientAll: read('skills/orient-all/SKILL.md'),
  snapshot: read('skills/_shared/engine-snapshot.md'),
  rr: read('skills/execute/scripts/reconcile-rollout.py'),
}
const sectionUpTo = (text, startRe, stopRe) => {
  const lines = text.split('\n')
  const i = lines.findIndex((l) => startRe.test(l))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && stopRe.test(l))
  return lines.slice(i, j < 0 ? undefined : j).join('\n')
}

function checkJoin(t) {
  const fails = []
  const zero = collapse(sectionUpTo(t.schedule, /^### 0\. /, /^### 1\. /))
  if (!zero.includes('- `join <rollout>` (ADR 0078 d6) → this project\'s rollout is running')) fails.push('outcome')
  const prior = collapse(paragraph(t.schedule, "**The prior's root (ADR 0043).**"))
  if (!prior.includes("`join` (step 7's **Join**) names no prior") || !prior.includes('guard-exempt')) fails.push('prior-root')
  const seven = collapse(sectionOf(t.schedule, /^### 7\. /))
  const stamps = seven.indexOf('Preserve all other frontmatter fields verbatim')
  const join = seven.indexOf('reconcile-rollout.py join --rollout')
  const waits = seven.indexOf('python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/waits-on.py write')
  if (stamps < 0 || join < stamps || waits < join || !seven.includes("Every bullet above except `rollout:` first")) fails.push('order')
  const eight = collapse(sectionOf(t.schedule, /^### 8\. /))
  if (!eight.includes('Joined [[<rollout>]] (running): <N> tasks ranked first') || !eight.includes('each `hold` line `join` printed') ||
    !eight.includes('never instantly')) fails.push('report')
  if (!eight.includes('--regenerate not applied: [[<rollout>]] is running, so this run joined it')) fails.push('regenerate-note')
  const orient6 = collapse(sectionUpTo(t.orient, /^### 6\. /, /^### 7\. /))
  const b6 = collapse(sectionUpTo(t.backlog, /^## B6\. /, /^## B7\. /))
  const oa6 = collapse(sectionUpTo(t.orientAll, /^### 6\. /, /^### 7\. /))
  if (!collapse(t.fit).includes('`interrupted`, `join`, `refuse`') || !orient6.includes('**Schedule joined a running rollout** (`join`') ||
    !b6.includes('At `join <X>`') || !oa6.includes("at a join, its `Joined [[<X>]]` line")) fails.push('callers')
  const refusal = collapse(sectionUpTo(t.snapshot, /^## The refusal rule/, /^## Schedule's cut/))
  const cross = collapse(sectionUpTo(t.snapshot, /^## Cross-version state/, /^## (?!Cross)/))
  if (!refusal.includes('every verb but `status`, `fold-journals`, `moving`, `join`, `prove` and `felt-check`') || !refusal.includes('`join` (ADR 0078 d6) is run by a newer') ||
    !cross.includes("Schedule's `join` (ADR 0078 d6)") || !cross.includes('joined <YYYY-MM-DD>')) fails.push('snapshot-doc')
  const exempt = (t.rr.match(/^GUARD_EXEMPT = \(([^)]*)\)/m) ?? [])[1] ?? ''
  const comment = collapse(t.rr.slice(Math.max(0, t.rr.indexOf('# The eight verbs any root runs')), t.rr.indexOf('GUARD_EXEMPT = (')))
  if (!exempt.includes('"join"') || !comment.includes('change only by migration')) fails.push('guard')
  if (!t.template.includes('`joined <YYYY-MM-DD>` (`joined <YYYY-MM-DD>, solo` for a Solo task)')) fails.push('mode')
  return fails
}

test('schedule joins a running rollout: § 0, the prior-root carve-out, step 7, step 8, the callers, the snapshot doc, the guard', () => {
  assert.deepEqual(checkJoin(JOIN_TEXTS), [])
})

const JOIN_CONTROLS = [
  ['outcome', 'schedule', '- `join <rollout>` (ADR 0078 d6)', '- `join` (ADR 0078 d6)'],
  ['prior-root', 'schedule', "`join` (step 7's **Join**) names no prior", '`join` runs from the prior'],
  ['order', 'schedule', 'Every bullet above except `rollout:` first', 'The bullets above, in any order'],
  ['report', 'schedule', 'Joined [[<rollout>]] (running): <N> tasks ranked first', 'Queue for [[<rollout>]]'],
  ['regenerate-note', 'schedule', '--regenerate not applied: [[<rollout>]] is running, so this run joined it', 'the flag was ignored'],
  ['callers', 'backlog', 'At `join <X>`', 'At a running rollout'],
  ['snapshot-doc', 'snapshot', 'every verb but `status`, `fold-journals`, `moving`, `join`, `prove` and `felt-check`', 'every verb but `status`, `fold-journals`, `moving`, `prove` and `felt-check`'],
  ['guard', 'rr', 'GUARD_EXEMPT = ("status", "fold-journals", "moving", "join", "prove", "felt-check", "stops-record", "sign-ruling")', 'GUARD_EXEMPT = ("status", "fold-journals", "moving", "prove", "felt-check", "stops-record", "sign-ruling")'],
  ['mode', 'template', '`joined <YYYY-MM-DD>` (`joined <YYYY-MM-DD>, solo` for a Solo task)', '`added`'],
]
for (const [rule, key, from, to] of JOIN_CONTROLS) {
  test(`control: ${key} without its join wording fails ${rule}`, () => {
    const cut = JOIN_TEXTS[key].replace(from, to)
    assert.notEqual(cut, JOIN_TEXTS[key], 'control is vacuous')
    assert.deepEqual(checkJoin({ ...JOIN_TEXTS, [key]: cut }), [rule])
  })
}

test('control: step 7 running the join after the Cross-project waits fails order', () => {
  const seven = sectionOf(schedule, /^### 7\. /)
  const join = seven.slice(seven.indexOf('2. Then, from this run\'s root'), seven.indexOf('3. Then the Cross-project waits'))
  const moved = schedule.replace(join, '').replace('**Then clear this note\'s stamp.**', `${join}\n**Then clear this note's stamp.**`)
  assert.notEqual(moved, schedule, 'control is vacuous')
  assert.deepEqual(checkJoin({ ...JOIN_TEXTS, schedule: moved }), ['order'])
})

// ---- after-none (p65-3): schedule step 6 reads § 0's check again as its last act before the Write -----------------
// § 0's rule holds only at the moment it reads, and the Pre-flight, the confirm batch and the baseline's wait can take an
// hour (the 2026-12-10 Chorus orient, which would have written a second note beside chorus-rollout-2026-12-10). Step 6's
// **Before the Write** waits for step 2.6's capture first, then, when § 0 read `none`, runs the check again with
// `--after-none`, above the Location and the adopt; its `join <X>` goes to step 7's **Join** and writes no note, and any
// other line stops the run. A supersede reads nothing again. Step 7's Join takes a task another rollout took since § 0
// out with its dependants, and step 8 says the run joined. Pure, like checkSupersede: one control per rule, and two
// that move the read.
function checkAfterNone(t) {
  const fails = []
  const zero = collapse(sectionUpTo(t.schedule, /^### 0\. /, /^### 1\. /))
  if (!zero.includes('- `none` → go on. Step 6 reads this check again just before it writes the note')) fails.push('none-bullet')
  const six = collapse(sectionOf(t.schedule, /^### 6\. /))
  const span = (six.match(/`[^`]*`/g) ?? []).find((x) => x.includes('unfinished-rollout.py check') && x.includes('--after-none'))
  const readAt = span ? six.indexOf(span) : -1
  const waitAt = six.indexOf("Wait for step 2.6's capture")
  if (waitAt < 0 || !six.includes('a non-null `stop` ends the run here') || readAt < 0 || waitAt > readAt) fails.push('after-wait')
  const locationAt = six.indexOf('Location:')
  const adoptAt = six.indexOf('engine-snapshot.py adopt')
  if (readAt < 0 || locationAt < 0 || adoptAt < 0 || readAt > locationAt || readAt > adoptAt ||
    !six.includes('the last act before the Write')) fails.push('step6-read')
  if (!six.includes("goes to step 7's **Join** onto `<X>`") || !six.includes('this run writes no note')) fails.push('step6-join')
  if (!six.includes('is a stop before the note is written')) fails.push('step6-stop')
  if (!six.includes('On `supersede <prior>` no second read runs')) fails.push('supersede-kept')
  const seven = collapse(sectionOf(t.schedule, /^### 7\. /))
  if (!seven.includes("or step 6's second read's `join <X>` (p65-3;") || !seven.includes('taken by [[<R>]] since § 0') ||
    !seven.includes('leaves the join list with its dependants')) fails.push('step7-join')
  const eight = collapse(sectionOf(t.schedule, /^### 8\. /))
  if (!eight.includes('was written since § 0 read none, so this run joined it and wrote no note of its own')) fails.push('join-report')
  if (!collapse(t.fit).includes('`--after-none`')) fails.push('fit')
  return fails
}

const AFTER_NONE_TEXTS = { schedule, fit: JOIN_TEXTS.fit }

test("schedule step 6 reads § 0's check again after the baseline's wait and before the Write, and joins what it finds", () => {
  assert.deepEqual(checkAfterNone(AFTER_NONE_TEXTS), [])
})

const AFTER_NONE_CONTROLS = [
  ['none-bullet', 'schedule', 'Step 6 reads this check again just before it writes the note', 'Step 6 writes the note'],
  ['after-wait', 'schedule', "Wait for step 2.6's capture", "Read step 2.6's capture"],
  ['step6-read', 'schedule', 'the last act before the Write', 'a read before the Write'],
  ['step6-join', 'schedule', "goes to step 7's **Join** onto `<X>`", 'goes on'],
  ['step6-stop', 'schedule', 'is a stop before the note is written', 'is reported'],
  ['supersede-kept', 'schedule', 'On `supersede <prior>` no second read runs', 'On `supersede <prior>` the read runs too'],
  ['step7-join', 'schedule', "or step 6's second read's `join <X>` (p65-3;", 'or a later read ('],
  ['join-report', 'schedule', 'was written since § 0 read none, so this run joined it and wrote no note of its own', 'was joined'],
  ['fit', 'fit', '`--after-none`', 'a second read'],
]
for (const [rule, key, from, to] of AFTER_NONE_CONTROLS) {
  test(`control: ${key} without its after-none wording fails ${rule}`, () => {
    const cut = AFTER_NONE_TEXTS[key].replace(from, to)
    assert.notEqual(cut, AFTER_NONE_TEXTS[key], 'control is vacuous')
    assert.deepEqual(checkAfterNone({ ...AFTER_NONE_TEXTS, [key]: cut }), [rule])
  })
}

// Item 2 of step 6's **Before the Write**, from its label up to item 3's.
const READ_ITEM = (() => {
  const from = schedule.indexOf('2. **Read again.**')
  const to = schedule.indexOf('3. **Then write.**')
  return from < 0 || to < from ? '' : schedule.slice(from, to)
})()

test('control: the second read ahead of the baseline wait fails after-wait', () => {
  assert.notEqual(READ_ITEM, '', 'control is vacuous')
  const wait = schedule.indexOf('1. **The baseline.**')
  const moved = schedule.replace(READ_ITEM, '').replace('1. **The baseline.**', `${READ_ITEM}1. **The baseline.**`)
  assert.ok(wait >= 0 && moved !== schedule, 'control is vacuous')
  assert.deepEqual(checkAfterNone({ ...AFTER_NONE_TEXTS, schedule: moved }), ['after-wait'])
})

test('control: the second read after the adopt fails step6-read', () => {
  assert.notEqual(READ_ITEM, '', 'control is vacuous')
  const stamp = paragraph(schedule, '**Stamp the Engine snapshot (ADR 0043).**')
  const moved = schedule.replace(READ_ITEM, '').replace(stamp, `${stamp}\n\n${READ_ITEM}`)
  assert.notEqual(moved, schedule, 'control is vacuous')
  assert.deepEqual(checkAfterNone({ ...AFTER_NONE_TEXTS, schedule: moved }), ['step6-read'])
})
