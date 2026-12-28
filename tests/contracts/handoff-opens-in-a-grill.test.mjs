// A handoff can open its consumer in a grill (thread-skill-p81-2, ADR 0017 § Status's 2026-12-29 amendment). Lachy often
// wants both at once, and his pick of 2026-12-27 is "Hand off, then grill there": this session hands off and is free,
// and the next one's first act is the grill. It is a mode of handoff, never a second skill:
//
//   - `--grill`, or his words asking for both in one request, turn it on; a Rollout launch drops it;
//   - the doc's § What remains opens with what a grill needs, since the next session knows only what is written;
//   - every fork of his goes on the grill's list, with no `Gates:` line (grill-fit.md step 4);
//   - the prompt says "grill" in its first sentence and runs the grill skill by its slash name before anything is
//     built. Chorus's approach reader takes a brief for a build unless the opening says so;
//   - a plain handoff's prompt is unchanged, and its closing line is still § Build the handoff prompt's second fence.
//
// One pure check(files) returns the sorted names of the failed rules: the real tree gives [], and each control swaps
// one string in memory and must fail exactly its rule. The last test holds every rule to a control. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, fencedBlocks, lineOf, readIf, section, slice } from '../lib/contract-text.mjs'

const PATHS = {
  handoff: 'skills/handoff/SKILL.md',
  fit: 'skills/_shared/grill-fit.md',
  next: 'skills/next/SKILL.md',
  context: 'CONTEXT.md',
  readme: 'README.md',
  adr: 'docs/adr/0017-a-pending-handoff-owns-the-continuation.md',
}
const RULES = ['closing', 'doc', 'docs', 'fit', 'launch', 'next', 'plain', 'prompt', 'skill', 'trigger']

const OPENING = `You're continuing "<task title>" mid-stream — a live handoff that opens in a grill, not a cold pickup.`
const NEXT_MOVE = "Next move: run /<grill-with-docs | grill-me> before anything else, on the open forks in the doc's § What " +
  'remains: <fork>; <fork>. Nothing is built until Lachy has settled them. Then: <what After the grill. names>. If the ' +
  'host refuses the consumed mark while you grill, set it when the grill ends.'
// The plain template, line by line: a line whose wording another contract holds is matched by its prefix, the three
// this mode replaces or leaves out are matched whole.
const PLAIN = [
  /^You're continuing "<task title>" mid-stream — a live handoff, not a cold pickup\.$/,
  /^Run from: /, /^Model: /, /^Read first: /, /^Context: /, /^Also read: /, /^Suggested skills: /,
  /^Gates: <fork> returns to Lachy via grill-me — report the fork and its evidence, do not resolve it downstream$/,
  /^Next move: <the single concrete next step>$/,
]

const C = (s) => (s == null ? '' : collapse(s))
// Is each phrase in the text, in this order?
const inOrder = (text, phrases) => {
  let at = 0
  for (const p of phrases) {
    const i = text.indexOf(p, at)
    if (i < 0) return false
    at = i + p.length
  }
  return true
}

function check(F) {
  const out = new Set()
  const need = (rule, text, phrases) => {
    for (const p of phrases) if (!C(text).includes(p)) out.add(rule)
  }
  const mode = section(F.handoff, /^## Opens in a grill$/)
  const part = (name) => lineOf(mode, `**${name}**`)

  need('trigger', part('Trigger.'), [
    '`--grill`', '"hand this off and grill me on it"', 'the rest of the arguments stays the focus',
    'A handoff with no grill asked for is the plain one', "a grill with no handoff asked for is the grill skill's",
    'is grilled here first, then handed off plain',
  ])
  need('trigger', lineOf(F.handoff, 'description:'), ['"hand this off (and grill me on it)"'])
  need('trigger', lineOf(F.handoff, 'argument-hint:'), ['[--grill]'])
  need('launch', part('Trigger.'), ['Under **Rollout launch.** the flag is dropped', '`grill: skipped — rollout launch`'])

  if (!inOrder(C(slice(mode, /^\*\*The doc\.\*\*/, /^\*\*Fit\.\*\*/)),
    ['§ What remains opens with', '- **Goal.**', '- **Forks open.**', '- **Already settled.**', '- **Evidence.**',
      '**After the grill.**'])) out.add('doc')
  need('doc', mode, ['since the new session knows only what is written', 'what is known about each option'])
  need('doc', lineOf(F.handoff, '2. **What remains**'), ['§ Opens in a grill'])

  need('fit', part('Fit.'), [
    'goes under **Forks open.** and gets no `Gates:` line', 'word for word', 'is still "decide X from Y"',
    'the grill still runs, because he asked for it', 'No fork is put to him in this session',
  ])
  need('fit', slice(F.fit, /^4\. /, /^\*\*Example/), [
    'opens in a grill', "each 2(b) fork goes on the grill's list, with no gate line", '2(a) is unchanged',
    'with no fork found it still grills',
  ])
  need('fit', slice(F.fit, /^- \*\*Handoff:\*\*/, /^$/), ['one that opens in a grill starts on its forks'])
  need('fit', lineOf(F.handoff, 'The `Gates:` line comes from'), ['A handoff that opens in a grill has no `Gates:` line'])

  need('skill', part('Which skill.'), [
    '`Run from:` directory', '`grill-with-docs` when it holds a `CONTEXT.md` or a `CONTEXT-MAP.md`',
    '`git -C <dir> rev-parse --show-toplevel` succeeds', 'else `grill-me`', 'With neither installed',
    '/skills/_shared/asking.md` § 5',
  ])

  const lines = mode == null ? [] : fencedBlocks(mode)[0] ?? []
  if (lines.length !== 2 || lines[0] !== OPENING || lines[1] !== NEXT_MOVE) out.add('prompt')
  need('prompt', part('The prompt.'), ['first in `Suggested skills:`'])

  const build = section(F.handoff, /^## Build the handoff prompt/)
  const [tpl = [], closing = []] = build == null ? [] : fencedBlocks(build)
  if (tpl.length !== PLAIN.length || PLAIN.some((re, i) => !re.test(tpl[i])) || tpl.some((l) => l.includes('/grill'))) out.add('plain')
  if (!closing[0]?.startsWith('**Handed off. ')) out.add('closing')

  need('next', lineOf(F.next, /^\s*- \*\*`handoff`\*\*/), [
    'dispatch it as `--grill`', 'says it opens in a grill', 'stays a `Gates:` line',
  ])
  need('next', F.next, ["`Gates:` line carries it too (a handoff that opens in a grill puts it among the grill's forks instead)"])

  if (!inOrder(C(slice(F.adr, /^Status:/, /^## Context/)), ['by thread-skill-p81-1', 'by thread-skill-p81-2',
    '"Hand off, then grill there"', '[[chorus-a-handoff-that-opens-in-a-grill-lands-on-the-grill-step]]'])) out.add('docs')
  if (!inOrder(C(slice(F.context, /^- \*\*Handoff doc\*\*/, /^- \*\*/)), ['open its consumer in a grill', '_Avoid_'])) out.add('docs')
  need('docs', lineOf(F.readme, '| `/thread:handoff`'), ['`--grill`'])
  need('docs', F.readme, ['`handoff-opens-in-a-grill.test.mjs`'])

  return [...out].sort()
}

const real = Object.fromEntries(Object.entries(PATHS).map(([k, p]) => [k, readIf(p)]))

// A copy of the real files with the first `from` in file `k` swapped for `to`.
function swap(k, from, to) {
  assert.ok(real[k].includes(from), `control setup: ${from.slice(0, 60)} not in ${PATHS[k]}`)
  return { ...real, [k]: real[k].replace(from, () => to) }
}

// [rule, name, files]: each control fails exactly its rule.
const controls = () => [
  ['trigger', 'words', swap('handoff', '"hand this off and grill me on it"', '"grill me"')],
  ['trigger', 'grill-first', swap('handoff', 'is grilled here first, then handed off plain', 'is the same request')],
  ['launch', 'kept', swap('handoff', 'Under **Rollout launch.** the flag is dropped', 'Under **Rollout launch.** the flag stays')],
  ['doc', 'order', swap('handoff', '- **Already settled.**', '- **Settled.**')],
  ['doc', 'pointer', swap('handoff', '§ Opens in a grill', 'a grill')],
  ['fit', 'gate', swap('handoff', 'and gets no `Gates:` line', 'and gets a `Gates:` line')],
  ['fit', 'fragment', swap('fit', 'no gate line; 2(a) is unchanged', 'its gate line; 2(a) is unchanged')],
  ['skill', 'repo', swap('handoff', '`git -C <dir> rev-parse --show-toplevel` succeeds', 'he says so')],
  ['prompt', 'opening', swap('handoff', OPENING, OPENING.replace(' that opens in a grill', ''))],
  ['prompt', 'built', swap('handoff', ' Nothing is built until Lachy has settled them.', '')],
  ['prompt', 'slash', swap('handoff', 'run /<grill-with-docs | grill-me>', 'run <grill-with-docs | grill-me>')],
  ['plain', 'grilled', swap('handoff', 'Next move: <the single concrete next step>', 'Next move: run /grill-me, then <the single concrete next step>')],
  ['closing', 'moved', swap('handoff', '```\n**Handed off. ', '```\n```\n\n```\n**Handed off. ')],
  ['next', 'flag', swap('next', 'dispatch it as `--grill`', 'dispatch it')],
  ['next', 'confirm', swap('next', " (a handoff that opens in a grill puts it among the grill's forks instead)", '')],
  ['docs', 'adr', swap('adr', 'by thread-skill-p81-2', 'by thread-skill-p81-9')],
  ['docs', 'context', swap('context', 'open its consumer in a grill', 'open its consumer')],
  ['docs', 'readme', swap('readme', 'handoff-opens-in-a-grill.test.mjs', 'handoff-grill.test.mjs')],
]

test('the real tree passes every rule', () => {
  assert.deepEqual(check(real), [])
})

test('each control fails exactly its rule', () => {
  for (const [rule, name, files] of controls()) assert.deepEqual(check(files), [rule], `${rule}:${name}`)
})

test('every rule has a control', () => {
  assert.deepEqual([...new Set(controls().map(([rule]) => rule))].sort(), RULES)
})
