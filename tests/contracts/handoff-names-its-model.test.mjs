// A handoff names the model its consumer starts on (thread-skill-p62-1, estate ADR 0016). On 16 Nov a handoff whose
// design was done but whose build had not started opened its consumer on Opus: nothing in the doc said the work was
// still first of its kind. Now:
//
//   - handoff **Model.** decides one word, `fable` or `opus`, by the first-of-its-kind test, never as a question to
//     Lachy: unfinished first-of-its-kind work stays `fable` until built and verified, a plan is no recipe, and every
//     `opus` names the recipe, the earlier instance or what remains (a bare `opus` is no outcome);
//   - the word goes in three places: the doc's front matter (`model:`, alone on its line), the prompt's `Model:` line,
//     and `create_thread`'s `model`, only where the tool's own schema limits that field to the two words;
//   - (p81-1, Chorus ADR 0137) the Fable switch is asked first: unless `fable-switch handoff` prints `on` the word is `opus`,
//     with its own row and prompt line, and the consumer gives the approach to a Fable planner only while it does;
//   - another model Lachy names goes in the prompt's line only; a Rollout launch names none (the Stage
//     chooses its lead, Chorus ADR 0137), in the Model block, its own paragraph and the call;
//   - the consumer's half: a session on the other model says so in its first line and never carries on silently
//     (handoff-lifecycle.md § Pickup, the prompt's line, open's handoff-doc pickup step 2 and its `<slug>` step 2);
//   - CONTEXT's Handoff doc entry, README's handoff row and Contracts bullet, and ADR 0017's Status say so.
//
// One pure check(files) over { handoff, lifecycle, open, context, readme, adr } returns the sorted names of the
// failed rules: the real tree gives [], and each control swaps one string in memory and must fail exactly its rule.
// The last test holds every rule to at least one control. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, fencedBlocks, lineOf, readIf, section, slice } from '../lib/contract-text.mjs'

const PATHS = {
  handoff: 'skills/handoff/SKILL.md',
  lifecycle: 'skills/_shared/handoff-lifecycle.md',
  open: 'skills/open/SKILL.md',
  context: 'CONTEXT.md',
  readme: 'README.md',
  adr: 'docs/adr/0017-a-pending-handoff-owns-the-continuation.md',
}

const RULES = [
  'life-front', 'life-pickup',
  'ho-model', 'ho-unbuilt', 'ho-named', 'ho-row', 'ho-places', 'ho-other',
  'ho-launch-model', 'ho-launch-para', 'ho-shape', 'ho-call', 'ho-call-enum', 'ho-call-launch',
  'ho-prompt', 'ho-prompt-note', 'ho-switch', 'planner-switch', 'open-doc', 'open-slug', 'ctx', 'readme', 'adr17',
].sort()

const SWITCH = '`python3 ~/repos/tools/chorus/scripts/stage/fable-switch handoff`'
const C = (s) => (s == null ? '' : collapse(s))
// Is each phrase in the collapsed text, in this order (a later phrase found after the earlier one)?
const inOrder = (text, phrases) => {
  let at = 0
  for (const p of phrases) {
    const i = text.indexOf(p, at)
    if (i < 0) return false
    at = i + p.length
  }
  return true
}

// The places each rule reads.
function places(F) {
  const h = F.handoff
  const build = section(h, /^## Build the handoff prompt/)
  const front = section(F.lifecycle, /^## Front matter/)
  return {
    MODEL: slice(h, /^\*\*Model\.\*\*/, /^\*\*Commit it\*\*/),
    SHAPE: lineOf(h, '**Shape.** Front matter'),
    LAUNCH: lineOf(h, '**Rollout launch.**'),
    CALL: lineOf(section(h, /^## Success contract/), '`create_thread` also gets'),
    TPL: build == null ? null : fencedBlocks(build)[0] ?? null,
    NOTE: lineOf(build, 'The `Model:` line carries'),
    FRONT: front,
    YAML: front == null ? null : fencedBlocks(front)[0] ?? null,
    PICKUP: section(F.lifecycle, /^## Pickup/),
    ODOC: lineOf(section(F.open, /^### `\/thread:open <path-to-handoff-doc>`/), '2. **Check `Run from:`.**'),
    OSLUG: lineOf(section(F.open, /^### `\/thread:open <slug>`/), '2. If found'),
    CTX: slice(F.context, /^- \*\*Handoff doc\*\*/, /^- \*\*/),
    ROW: lineOf(F.readme, '| `/thread:handoff`'),
    STATUS: slice(F.adr, /^Status:/, /^## Context/),
  }
}

function check(F) {
  const out = new Set()
  const P = places(F)
  const need = (rule, text, phrases) => {
    if (text == null) { out.add(rule); return }
    for (const p of phrases) if (!C(text).includes(p)) out.add(rule)
  }

  // life-front: the yaml line between `status:` and `launches:`, its comment, and the paragraph under the block.
  const yaml = P.YAML ?? []
  const iStatus = yaml.findIndex((l) => l.startsWith('status:'))
  const iModel = yaml.findIndex((l) => l.startsWith('model: <fable | opus>'))
  const iLaunch = yaml.findIndex((l) => l.startsWith('launches:'))
  if (!(iStatus >= 0 && iStatus < iModel && iModel < iLaunch) ||
    !yaml[iModel].includes("a Rollout launch's doc has none")) out.add('life-front')
  need('life-front', P.FRONT, ['alone on its line with no comment', "a close's refresh leaves it as written"])

  need('life-pickup', P.PICKUP, [
    'says so in the first line of its first message', 'and never carries on silently',
    'it also gives the approach to a Fable planner before the first build',
    'a doc with no `model:` is checked for nothing', "the prompt's `Model:` line", 'estate ADR 0016',
  ])

  // ho-model: the block exists after **Shape.** and before **Commit it**, and decides by the test, never by asking.
  const hl = (F.handoff ?? '').split('\n')
  const iShape = hl.findIndex((l) => l.startsWith('**Shape.** Front matter'))
  const iBlock = hl.findIndex((l) => /^\*\*Model\.\*\*/.test(l))
  const iCommit = hl.findIndex((l) => /^\*\*Commit it\*\*/.test(l))
  if (!(iShape >= 0 && iShape < iBlock && iBlock < iCommit)) out.add('ho-model')
  need('ho-model', P.MODEL, [
    'estate ADR 0016', '`fable` or `opus`', '`METHOD.md`', 'never put to Lachy as a question',
    'Three outcomes, the first that fits', 'A model Lachy names for the next session wins over the switch and the test',
  ])
  // ho-switch: the switch comes before the test, and off has its word, its row and its prompt line.
  if (!inOrder(C(P.MODEL), [`Run ${SWITCH} first`, 'Unless it prints `on`, a failed command included, the word is `opus`',
    'its row is `model: opus — the Fable switch is off`', 'On `on`, read § What remains', 'Three outcomes'])) out.add('ho-switch')
  need('ho-switch', P.NOTE, ['`Model: opus — the Fable switch is off. Not on Opus: say so in your first line.`'])
  // planner-switch: each of the three places that sends the approach to a Fable planner asks the switch again.
  for (const text of [P.PICKUP, P.ODOC, (P.TPL ?? []).find((l) => l.startsWith('Model: '))]) {
    if (!inOrder(C(text), ['give', 'the approach to a Fable planner before the first build', `while ${SWITCH} prints \`on\``])) out.add('planner-switch')
  }
  need('ho-unbuilt', P.MODEL, [
    'Unfinished first-of-its-kind work stays `fable` until the new thing is built and verified',
    'no recipe exists until it works once', 'a plan, spec or design for this same thing is no recipe',
    'no design or build step of the new thing remains, only landing, review fixes, docs or a sweep',
  ])
  need('ho-named', P.MODEL, [
    'named by its path', 'the earlier instance (a doc path, a PR or a commit)',
    'the word is `fable`: a bare `opus` is never an outcome',
    "`model: opus — repeats <the recipe's path, or the earlier instance>`",
    '`model: opus — nothing new: <what remains>`',
  ])
  need('ho-row', P.MODEL, [
    'The handoff output prints one row', '`model: fable — <what is new, and has no recipe>`',
    '`model: <his words> — Lachy named it`',
  ])
  need('ho-places', P.MODEL, [
    'The word goes in three places, the same word in each', '`model: <fable | opus>`, the word alone on its line',
    "the prompt's `Model:` line (§ Build the handoff prompt)", "`create_thread`'s `model` (§ Success contract)",
  ])
  need('ho-other', P.MODEL, [
    'Only those two words are ever written to the front matter or passed', 'a model Lachy names that is neither',
    "goes in the prompt's `Model:` line in his words, with no `model:` key and no `model` argument",
  ])
  need('ho-launch-model', P.MODEL, [
    'Under **Rollout launch.** the doc names no model: no `model:` key, no `Model:` line, no `model` argument and no row',
    "the Stage chooses every rollout's lead (Chorus ADR 0137)",
  ])
  if (!inOrder(C(P.LAUNCH), ['Its front matter adds `launches: <rollout slug>`', 'It names no model (**Model.**)'])) out.add('ho-launch-para')
  need('ho-launch-para', P.LAUNCH, ["the Stage chooses every rollout's lead (Chorus ADR 0137)"])
  need('ho-shape', P.SHAPE, ['and the `model:` that **Model.** decides (none under **Rollout launch.**)'])

  need('ho-call', P.CALL, [
    "`create_thread` also gets `model: <the doc's model:>`", 'Chorus ADR 0089 § Amended 2026-11-26',
    'its result says where it opens',
  ])
  need('ho-call-enum', P.CALL, [
    "only when the tool's own schema limits its `model` field to the two words `fable` and `opus`",
    "Any other `model` field (a free string, or one that lists the host's own models) gets no `model` argument",
    'as does a tool with no such field',
  ])
  need('ho-call-launch', P.CALL, ['Never under **Rollout launch.**, whose doc names no model'])

  // ho-prompt: the template's one Model: line, directly between Run from: and Read first:.
  const tpl = P.TPL ?? []
  const models = tpl.flatMap((l, i) => (l.startsWith('Model: <fable | opus> — ') ? [i] : []))
  const iM = models[0]
  if (models.length !== 1 || !tpl[iM - 1]?.startsWith('Run from:') || !tpl[iM + 1]?.startsWith('Read first:')) out.add('ho-prompt')
  else need('ho-prompt', tpl[iM], [
    'Named fable and you are not on Fable, or named opus and you are on Fable: say so in your first line',
    'also give the approach to a Fable planner before the first build',
  ])
  need('ho-prompt-note', P.NOTE, [
    "The `Model:` line carries **Model.**'s word and the reason its output row gives",
    'a prompt-carried pickup reads nothing else first',
    '`Model: <his words> — Lachy named it. Not on that model: say so in your first line.`',
    'It is omitted under **Rollout launch.**',
  ])

  if (!inOrder(C(P.ODOC), ['**Check `Run from:`.**', '**Check `model:`.**'])) out.add('open-doc')
  need('open-doc', P.ODOC, [
    'say so in the first line of the first message', '`Handoff names <word>; this session runs on <model>.`',
    'and never carry on silently', 'also give the approach to a Fable planner before the first build',
    'estate ADR 0016',
    "a doc with no `model:` (a Rollout launch's, or one written before the key existed) is checked for nothing",
  ])
  need('open-slug', P.OSLUG, ["apply the `Run from:` and `model:` checks below (the handoff-doc pickup's step 2)"])

  // ctx: each phrase in the entry before its _Avoid_ line.
  const ctx = C(P.CTX)
  const iAvoid = ctx.indexOf('_Avoid_')
  for (const p of ['It names the model its consumer starts on', '`model:` in its front matter', 'estate ADR 0016',
    "a Rollout launch's doc names none"]) {
    const i = ctx.indexOf(p)
    if (i < 0 || iAvoid < 0 || i > iAvoid) out.add('ctx')
  }

  need('readme', P.ROW, ['The doc and the prompt name the model the next session starts on', 'estate ADR 0016'])
  need('readme', F.readme, ['`handoff-names-its-model.test.mjs`'])

  if (!inOrder(C(P.STATUS), ['Amended by ADR 0077', 'by thread-skill-p62-1, estate ADR 0016:'])) out.add('adr17')
  need('adr17', P.STATUS, ['Chorus ADR 0089 § Amended 2026-11-26', "a Rollout launch's doc names none (ADR 0079)"])

  return [...out].sort()
}

const real = Object.fromEntries(Object.entries(PATHS).map(([k, p]) => [k, readIf(p)]))

// A copy of the real files with `from` swapped for `to` in file `k`, inside the text `within` picks when given.
function swap(k, from, to, within) {
  const text = real[k]
  assert.ok(text != null, `control setup: ${PATHS[k]} is missing`)
  const part = within ? within(text) : text
  assert.ok(part?.includes(from), `control setup: ${from.slice(0, 60)} not in ${PATHS[k]}`)
  const next = text.replace(part, part.replace(from, to))
  assert.notEqual(next, text, `control setup: the swap of ${from.slice(0, 60)} changed nothing`)
  return { ...real, [k]: next }
}
const callLine = (t) => lineOf(section(t, /^## Success contract/), '`create_thread` also gets')
const ctxEntry = (t) => slice(t, /^- \*\*Handoff doc\*\*/, /^- \*\*/)
const tplModel = () => fencedBlocks(section(real.handoff, /^## Build the handoff prompt/) ?? '')[0]
  ?.find((l) => l.startsWith('Model: <fable | opus> — '))

// [rule, name, files] — each control fails exactly its rule.
function controls() {
  const model = tplModel()
  assert.ok(model, "control setup: no Model: line in § Build the handoff prompt's template")
  const read = lineOf(real.handoff, 'Read first: ')
  return [
    ['life-front', 'alone', swap('lifecycle', 'alone on its line with no comment', 'on its line')],
    ['life-pickup', 'silently', swap('lifecycle', ', and never carries on silently', '')],
    ['ho-model', 'question', swap('handoff', ' and never put to Lachy as a question', '')],
    ['ho-switch', 'unasked', swap('handoff', `Run ${SWITCH} first.`, '')],
    ['ho-switch', 'failed', swap('handoff', ', a failed command included,', '')],
    ['ho-switch', 'prompt', swap('handoff', 'Model: opus — the Fable switch is off. Not on Opus', 'Model: opus. Not on Opus')],
    ['planner-switch', 'pickup', swap('lifecycle', `while ${SWITCH} prints`, 'when the doc says')],
    ['planner-switch', 'open', swap('open', `while ${SWITCH} prints`, 'when the doc says')],
    ['planner-switch', 'prompt', swap('handoff', `, while ${SWITCH} prints \`on\`.`, '.')],
    ['ho-unbuilt', 'design-done', swap('handoff', 'stays `fable` until the new thing is built and verified', 'is `opus` once its design is done')],
    ['ho-unbuilt', 'plan-recipe', swap('handoff', 'a plan, spec or design for this same thing is no recipe', 'a plan for it is a recipe')],
    ['ho-named', 'bare', swap('handoff', ': a bare `opus` is never an outcome', '')],
    ['ho-named', 'remains', swap('handoff', '`model: opus — nothing new: <what remains>`', '`model: opus`')],
    ['ho-row', 'fable', swap('handoff', '`model: fable — <what is new, and has no recipe>`', '`model: fable`')],
    ['ho-places', 'call', swap('handoff', "`create_thread`'s `model` (§ Success contract)", 'the task')],
    ['ho-other', 'key', swap('handoff', 'with no `model:` key and no `model` argument', 'and in the front matter')],
    ['ho-launch-model', 'opus', swap('handoff', 'Under **Rollout launch.** the doc names no model', 'Under **Rollout launch.** the doc names `opus`')],
    ['ho-launch-para', 'gone', swap('handoff', " It names no model (**Model.**): the Stage chooses every rollout's lead (Chorus ADR 0137), and a name on the card would open the lead on that model instead.", '')],
    ['ho-shape', 'gone', swap('handoff', ' and the `model:` that **Model.** decides (none under **Rollout launch.**)', '')],
    ['ho-call', 'adr', swap('handoff', 'Chorus ADR 0089 § Amended 2026-11-26', 'Chorus', callLine)],
    // round 1's wording: a `model` argument whenever the field exists, whatever words it takes
    ['ho-call-enum', 'exists', swap('handoff', "only when the tool's own schema limits its `model` field to the two words `fable` and `opus`", 'when its schema has that field')],
    ['ho-call-launch', 'gone', swap('handoff', ' Never under **Rollout launch.**, whose doc names no model.', '')],
    ['ho-prompt', 'check', swap('handoff', 'Named fable and you are not on Fable, or named opus and you are on Fable: say so in your first line', 'Named fable or opus')],
    ['ho-prompt', 'moved', swap('handoff', `${model}\n${read}\n`, `${read}\n${model}\n`)],
    ['ho-prompt-note', 'launch', swap('handoff', ' It is omitted under **Rollout launch.**', '')],
    ['open-doc', 'silently', swap('open', ', and never carry on silently', '')],
    ['open-slug', 'run-from', swap('open', 'apply the `Run from:` and `model:` checks below', 'apply the `Run from:` check below')],
    ['ctx', 'key', swap('context', '`model:`', '`status:`', ctxEntry)],
    ['readme', 'row', swap('readme', ' The doc and the prompt name the model the next session starts on, `fable` or `opus` (estate ADR 0016; `opus` while Chorus\'s Fable switch is off, Chorus ADR 0137), and on the Stage `create_thread` carries it.', '')],
    ['readme', 'contracts', swap('readme', 'handoff-names-its-model.test.mjs', 'handoff-model.test.mjs')],
    ['adr17', 'task', swap('adr', 'thread-skill-p62-1', 'thread-skill-p62-9')],
  ]
}

test('the real tree passes every rule', () => {
  for (const [k, p] of Object.entries(PATHS)) assert.ok(real[k] != null, `${p} is missing`)
  assert.deepEqual(check(real), [])
})

test('each control fails exactly its rule', () => {
  for (const [rule, name, files] of controls()) assert.deepEqual(check(files), [rule], `${rule}:${name}`)
})

test('every rule has a control', () => {
  assert.deepEqual([...new Set(controls().map(([rule]) => rule))].sort(), RULES)
})
