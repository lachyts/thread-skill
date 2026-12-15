// No event is written by a model (ADR 0032; p29-10, ADR 0051). The time-lost ledger's kinds (stopped, lead-entry,
// suite-started, suite-ended, base-moved; p57-4's lead-wait, the Stop hook's; ADR 0089's release) are each emitted by a script under skills/**/scripts or hooks/, never by
// prose: no skill or doc tells an agent to run `run_record.py emit`. And recording never delays a result a caller waits
// on: lead-integrate.py verify writes its suite-ended only after the rc and outcome files, and verify-slot.py run only
// after its slot is released, a heat-stopped run's (_heat_run_ended) too. Session-run work names the model that ran
// (p46-6). Pure matchers, so the real tree and the controls run through the same code. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { read, textFiles } from '../lib/contract-text.mjs'

export const LEDGER_KINDS = ['stopped', 'lead-entry', 'suite-started', 'suite-ended', 'base-moved', 'lead-wait', 'release']

// The scripts: every .py and .sh under skills/*/scripts and hooks/.
const scripts = () => [...textFiles('skills'), ...textFiles('hooks')]
  .filter(({ file }) => /^(skills\/[^/]+\/scripts|hooks)\/[^/]+\.(py|sh)$/.test(file))
// A kind is emitted when a script passes it to an emitter: reconcile-rollout.py's _event (directly, through its RR or rr
// alias, or through suite_started / suite_ended, which name it themselves).
export const emits = (text, kind) => new RegExp(`(?:_event|\\.emit)\\([^)\\n]*["']${kind}["']`).test(text)

// Prose: every .md file. A line that tells an agent to run the writer's CLI is a model write.
export const tellsEmit = (text) => /run_record\.py["']?\s+emit\b/.test(text)

// The body of a python def (to the next top-level def or class).
export function defBody(text, name) {
  const i = text.indexOf(`\ndef ${name}(`)
  if (i < 0) return ''
  const rest = text.slice(i + 1)
  const j = rest.slice(1).search(/\n(?:def |class )/)
  return j < 0 ? rest : rest.slice(0, j + 1)
}

export function checkOrder({ li, vs }) {
  const bad = []
  // cmd_verify writes <out>.pid and runs its body, _verify, inside a try whose finally drops it (p54-15).
  const verify = defBody(li, '_verify')
  const end = verify.lastIndexOf('_suite_end(')
  const rcWrite = verify.indexOf('_write_atomic(rc_path')
  const outcomeWrite = verify.lastIndexOf('_write_atomic(outcome_path')
  if (end < 0 || rcWrite < 0 || outcomeWrite < 0 || end < rcWrite || end < outcomeWrite) bad.push('verify')
  const run = defBody(vs, '_run_recorded')
  const ended = run.indexOf('suite_ended(')
  const release = run.indexOf('slot.release()')
  if (ended < 0 || release < 0 || ended < release || !vs.includes('return _run_recorded(')) bad.push('run')
  // The Heat hold's stop (contract item 7): the heat-stopped run's suite ends in _heat_run_ended, after its release.
  const heat = defBody(vs, '_heat_run_ended')
  const heatEnded = heat.indexOf('suite_ended(')
  const heatRelease = heat.indexOf('slot.release()')
  if (heatEnded < 0 || heatRelease < 0 || heatEnded < heatRelease || !run.includes('_heat_run_ended(')) bad.push('heat')
  return bad
}

test('each ledger kind is emitted by a script', () => {
  const files = scripts()
  for (const kind of LEDGER_KINDS) {
    const by = files.filter(({ text }) => emits(text, kind)).map(({ file }) => file)
    assert.ok(by.length > 0, `${kind}: emitted by a script under skills/*/scripts or hooks/`)
  }
})

// ADR 0067 d6: the Note overlap's kind has one writer, the PreToolUse hook, and no prose emits it.
test('note-overlap is emitted by the PreToolUse hook alone, never by prose', () => {
  const by = scripts().filter(({ text }) => emits(text, 'note-overlap')).map(({ file }) => file)
  assert.deepEqual(by, ['hooks/vault-note-overlap.py'])
  const md = [...textFiles('skills'), ...textFiles('docs'), ...textFiles('hooks')].filter(({ file }) => file.endsWith('.md'))
  assert.deepEqual(md.filter(({ text }) => /run_record\.py["']?\s+emit\b[^\n]*note-overlap/.test(text)).map(({ file }) => file), [])
})

// p46-2 (ADR 0079 decision 8): role-call is written after the fact, from a call's journal, by fold-journals alone.
test('role-call is emitted by reconcile-rollout.py alone, inside cmd_fold_journals, never by prose', () => {
  const by = scripts().filter(({ text }) => emits(text, 'role-call')).map(({ file }) => file)
  assert.deepEqual(by, ['skills/execute/scripts/reconcile-rollout.py'])
  const rr = read('skills/execute/scripts/reconcile-rollout.py')
  const fold = defBody(rr, 'cmd_fold_journals')
  assert.ok(emits(fold, 'role-call'), 'the emit sits inside cmd_fold_journals')
  assert.ok(!emits(rr.replace(fold, ''), 'role-call'), 'and nowhere else in the file')
  const md = [...textFiles('skills'), ...textFiles('docs'), ...textFiles('hooks')].filter(({ file }) => file.endsWith('.md'))
  assert.deepEqual(md.filter(({ text }) => /run_record\.py["']?\s+emit\b[^\n]*role-call/.test(text)).map(({ file }) => file), [])
})

// p46-3 (ADR 0079 decision 6): fable-share is written at each arms draw, by its one writer alone (mark-started's, from
// _start_arms' fields), only once the draw's stamp is saved, so a failed save records no draw for a task never stamped.
// p134-1 (ADR 0079 amended 2026-12-11): a rollout's lead is never drawn, so record-entry writes neither the rollout note
// nor a fable-share line, and _lead_arm is gone.
test('fable-share is emitted by reconcile-rollout.py alone, inside cmd_mark_started after the save, never by record-entry or prose', () => {
  const by = scripts().filter(({ text }) => emits(text, 'fable-share')).map(({ file }) => file)
  assert.deepEqual(by, ['skills/execute/scripts/reconcile-rollout.py'])
  const rr = read('skills/execute/scripts/reconcile-rollout.py')
  const writer = defBody(rr, 'cmd_mark_started')
  assert.ok(emits(writer, 'fable-share'), 'cmd_mark_started emits it')
  assert.ok(writer.indexOf('note.save(') >= 0 && writer.indexOf('note.save(') < writer.search(/_event\([^)\n]*"fable-share"/),
    'it emits it after its note.save')
  assert.ok(!emits(rr.replace(writer, ''), 'fable-share'), 'and nowhere else in the file')
  assert.equal(defBody(rr, '_lead_arm'), '', 'the file defines no _lead_arm')
  const entry = defBody(rr, 'cmd_record_entry')
  assert.ok(entry.length > 0, 'cmd_record_entry is found')
  assert.deepEqual(['note.set(', 'note.save(', 'fable-share'].filter((s) => entry.includes(s)), [],
    'record-entry writes no rollout note and no fable-share line')
  const md = [...textFiles('skills'), ...textFiles('docs'), ...textFiles('hooks')].filter(({ file }) => file.endsWith('.md'))
  assert.deepEqual(md.filter(({ text }) => /run_record\.py["']?\s+emit\b[^\n]*fable-share/.test(text)).map(({ file }) => file), [])
})

// p54-7 (ADR 0084 Decided for you 3): master-run has one writer, master-runs' locked write (_master_locked), on one line.
test('master-run is emitted by reconcile-rollout.py alone, inside _master_locked, never by prose', () => {
  const by = scripts().filter(({ text }) => emits(text, 'master-run')).map(({ file }) => file)
  assert.deepEqual(by, ['skills/execute/scripts/reconcile-rollout.py'])
  const rr = read('skills/execute/scripts/reconcile-rollout.py')
  const locked = defBody(rr, '_master_locked')
  assert.ok(/_event\(ro, "master-run", None, fields, args\)/.test(locked), 'the emit sits inside _master_locked, on one line')
  assert.ok(!emits(rr.replace(locked, ''), 'master-run'), 'and nowhere else in the file')
  const md = [...textFiles('skills'), ...textFiles('docs'), ...textFiles('hooks')].filter(({ file }) => file.endsWith('.md'))
  assert.deepEqual(md.filter(({ text }) => /run_record\.py["']?\s+emit\b[^\n]*master-run/.test(text)).map(({ file }) => file), [])
})

// p57-4: the Mac's sleep log has one writer, machine_times' _sleep_log_add (record-entry off --dry-run, and `next`).
test('machine-sleep is emitted by reconcile-rollout.py alone, inside _sleep_log_add, never by prose', () => {
  const by = scripts().filter(({ text }) => emits(text, 'machine-sleep')).map(({ file }) => file)
  assert.deepEqual(by, ['skills/execute/scripts/reconcile-rollout.py'])
  const rr = read('skills/execute/scripts/reconcile-rollout.py')
  const add = defBody(rr, '_sleep_log_add')
  assert.ok(emits(add, 'machine-sleep'), 'the emit sits inside _sleep_log_add')
  assert.ok(!emits(rr.replace(add, ''), 'machine-sleep'), 'and nowhere else in the file')
  const md = [...textFiles('skills'), ...textFiles('docs'), ...textFiles('hooks')].filter(({ file }) => file.endsWith('.md'))
  assert.deepEqual(md.filter(({ text }) => /run_record\.py["']?\s+emit\b[^\n]*machine-sleep/.test(text)).map(({ file }) => file), [])
})

// p71-4 (ADR 0090 § p71-4): Cleared for you has one writer, the Stops pass's _stops_emit, and no prose emits it.
test('cleared is emitted by reconcile-rollout.py alone, inside _stops_emit, never by prose', () => {
  const by = scripts().filter(({ text }) => emits(text, 'cleared')).map(({ file }) => file)
  assert.deepEqual(by, ['skills/execute/scripts/reconcile-rollout.py'])
  const rr = read('skills/execute/scripts/reconcile-rollout.py')
  const one = defBody(rr, '_stops_emit')
  assert.ok(emits(one, 'cleared'), 'the emit sits inside _stops_emit')
  assert.ok(!emits(rr.replace(one, ''), 'cleared'), 'and nowhere else in the file')
  const md = [...textFiles('skills'), ...textFiles('docs'), ...textFiles('hooks')].filter(({ file }) => file.endsWith('.md'))
  assert.deepEqual(md.filter(({ text }) => /run_record\.py["']?\s+emit\b[^\n]*cleared/.test(text)).map(({ file }) => file), [])
})

// p46-4 (ADR 0079 d9): the arms line is the Reflection's own, written once by reflect.py close before its reflection line.
export const armsWriters = (rx) => {
  const close = defBody(rx, 'cmd_close')
  const at = close.indexOf('write_line("arms"')
  return { inClose: at >= 0 && at < close.indexOf('write_line("reflection"'), elsewhere: rx.replace(close, '').includes('write_line("arms"') }
}

test('the arms line is written by reflect.py cmd_close alone, before its reflection line', () => {
  assert.deepEqual(armsWriters(read('skills/reflect/scripts/reflect.py')), { inClose: true, elsewhere: false })
})

test('control: an arms write outside cmd_close, or after the reflection line, fails', () => {
  const rx = read('skills/reflect/scripts/reflect.py')
  const close = defBody(rx, 'cmd_close')
  const at = close.indexOf('    if arms_fields is not None:\n        write_line("arms", arms_fields, a.dry_run)\n')
  assert.ok(at >= 0, 'the arms write is where the mutation expects it')
  const write = '    if arms_fields is not None:\n        write_line("arms", arms_fields, a.dry_run)\n'
  const late = close.replace(write, '').replace('    write_line("reflection", fields, a.dry_run)\n',
    `    write_line("reflection", fields, a.dry_run)\n${write}`)
  assert.notEqual(late, close, 'the mutation applied')
  assert.equal(armsWriters(rx.replace(close, late)).inClose, false)
  const decide = defBody(rx, 'cmd_decide')
  assert.equal(armsWriters(rx.replace(decide, `${decide}    write_line("arms", {}, False)\n`)).elsewhere, true)
})

// p46-9 (workspaces ADR 0014 d3): fresh-review's arms line is the Reflection's own too, written once by close before its
// reflection line.
export const reviewArmsWriters = (rx) => {
  const close = defBody(rx, 'cmd_close')
  const at = close.indexOf('write_line("review-arms"')
  return { inClose: at >= 0 && at < close.indexOf('write_line("reflection"'), elsewhere: rx.replace(close, '').includes('write_line("review-arms"') }
}

test('the review-arms line is written by reflect.py cmd_close alone, before its reflection line', () => {
  const rx = read('skills/reflect/scripts/reflect.py')
  assert.deepEqual(reviewArmsWriters(rx), { inClose: true, elsewhere: false })
  const decide = defBody(rx, 'cmd_decide')
  assert.equal(reviewArmsWriters(rx.replace(decide, `${decide}    write_line("review-arms", {}, False)\n`)).elsewhere, true, 'control')
})

// p46-6 (ADR 0079 decision 5): session-run work records the model and effort that ran beside the result it already
// writes, through the script that writes it (never an emit) or on its own vault note: the graders' grade lines
// (orient-all, schedule), the Monthly audit's line, the owner labels' attention line and the Reflection's own (reflect),
// each task orient shapes and each repair run's rollout note. The model is named by the session (a skill cannot read
// or set it), so the prose is the pin.
const EFFORT = '--effort "${CLAUDE_EFFORT:-}"'
const RAN_ON = [
  ['skills/orient-all/SKILL.md', `--scan "$S/scan.json" --model <model id> ${EFFORT}\``],
  ['skills/schedule/SKILL.md', `--scan "$S/scan.json" --model <model id> ${EFFORT}\``],
  ['skills/reflect/SKILL.md', `audit.json --model <model id> ${EFFORT}]`],
  ['skills/reflect/SKILL.md', `owners.json --model <model id> ${EFFORT}\n`],
  ['skills/reflect/SKILL.md', `span.json --model <model id> ${EFFORT}\n`],
  ['skills/orient/reshuffle.md', '`- <UTC ISO> orient ran on <model id> at <effort>`'],
  ['skills/repair/SKILL.md', '`- <YYYY-MM-DD> repair: ran on <model id> at <effort>`'],
]

test('session-run work names the model and effort that ran on the result it writes', () => {
  assert.deepEqual(RAN_ON.filter(([file, needle]) => !read(file).includes(needle)), [])
})

test('no skill or doc tells an agent to run run_record.py emit', () => {
  const md = [...textFiles('skills'), ...textFiles('docs'), ...textFiles('hooks')].filter(({ file }) => file.endsWith('.md'))
  for (const f of ['README.md', 'CONTEXT.md']) md.push({ file: f, text: read(f) })
  assert.deepEqual(md.filter(({ text }) => tellsEmit(text)).map(({ file }) => file), [])
})

test('recording never delays a result: verify ends its suite after the rc and outcome files, run after the release', () => {
  assert.deepEqual(checkOrder({ li: read('skills/execute/scripts/lead-integrate.py'), vs: read('skills/execute/scripts/verify-slot.py') }), [])
})

// ---- controls ------------------------------------------------------------------------------------------------

test('control: the matchers', () => {
  assert.ok(emits('    _event(rollout, "stopped", None, fields, args)\n', 'stopped'))
  assert.ok(emits('        RR._event(stem, "stopped", None, {"cause": "usage-limit"})\n', 'stopped'))
  assert.ok(emits('            return _event(rollout, "suite-ended", task, fields)\n', 'suite-ended'))
  assert.ok(emits('                RR.emit(editor["rollout"], "note-overlap", editor["task"], fields)\n', 'note-overlap'), 'the hook\'s one-line emit')
  assert.ok(!emits('# writes a "stopped" line\n', 'stopped'), 'a comment is not an emit')
  assert.ok(!emits('    if d.get("kind") == "stopped":\n', 'stopped'), 'a read is not an emit')
  assert.ok(tellsEmit('Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/run_record.py emit --kind stopped`.'))
  assert.ok(!tellsEmit('`run_record.py` is the one writer; every emitter goes through it.'))
})

test('control: an ended line written before the rc file, or before the slot is released (a heat stop too), fails the order', () => {
  const li = read('skills/execute/scripts/lead-integrate.py')
  const vs = read('skills/execute/scripts/verify-slot.py')
  const early = li.replace('    try:\n        for s in SIGNALS:   # inside the try', '    _suite_end(rec, rc, result, log_path, args)\n    try:\n        for s in SIGNALS:   # inside the try')
    .replace(/\n {8}if rec is not None:\n {12}_suite_end\(rec, rc, result, log_path, args\)/, '')
  assert.notEqual(early, li, 'the mutation applied')
  assert.deepEqual(checkOrder({ li: early, vs }), ['verify'])
  const held = vs.replace('    finally:\n        if slot is not None:\n            slot.release()\n    try:\n        if written.get("started")',
    '        rr.suite_ended(*common, "red", 0)\n    finally:\n        if slot is not None:\n            slot.release()\n    try:\n        if written.get("started")')
    .replace(/\n {16}rr\.suite_ended\(\*common, "stopped"[^\n]*/, '').replace(/\n {16}rr\.suite_ended\(\*common, outcome[^\n]*/, '')
  assert.notEqual(held, vs, 'the mutation applied')
  assert.deepEqual(checkOrder({ li, vs: held }), ['run'])
  const hot = vs.replace(/\n {4}slot\.release\(\)\n( {4}if written\.get\("started"\):\n {8}rr\.suite_ended\([^)]*\))/, '\n$1\n    slot.release()')
  assert.notEqual(hot, vs, 'the mutation applied')
  assert.deepEqual(checkOrder({ li, vs: hot }), ['heat'])
})
