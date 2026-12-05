// Orient tends a project's ideas garden and offers its live ideas (p62-10, ADR 0087). § 1.5 runs garden.py's finder
// once on a project orient, spawns one idea-pass helper on `ready` and keeps its reply by prefix; § 3 shows its Garden
// line; § 3.6 puts one card per kept `live:` or `inbox:` line as a `choice` Board (off the Stage, AskUserQuestion); a
// `Build it now` pick is reshuffle work (R1 to R5, never dropped, written as a loose task when nothing else places it,
// or linked to the task that already covers it), so it keeps § 4's shape from being empty; § 6's garden record sends
// his picks back to the helper on every default-run path. The runtime claims name the helper, the glossary names the
// garden, the idea offer and the idea-to-build reach, and ADR 0087 holds the contract the idea pass builds against,
// with an example whose lines parse by its own grammar; ADR 0040 and ADR 0036 carry its amendments.
//
// One pure function, check(files), over the real files: the real text and the controls run through it, and each
// control mutates the real text in one place and must fail with exactly its rule. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readIf, collapse, section, slice, proseUnits, fencedBlocks, FENCE } from '../lib/contract-text.mjs'

const ORIENT = 'skills/orient/SKILL.md'
const RESHUFFLE = 'skills/orient/reshuffle.md'
const CONTEXT = 'CONTEXT.md'
const README = 'README.md'
const ADR87 = 'docs/adr/0087-orient-tends-the-garden-and-offers-its-ideas.md'
const ADR40 = 'docs/adr/0040-a-rollout-is-parallel-or-serial.md'
const ADR36 = 'docs/adr/0036-orient-resolves-its-target-then-reshuffles.md'
const FILES = [ORIENT, RESHUFFLE, CONTEXT, README, ADR87, ADR40, ADR36]
const real = Object.fromEntries(FILES.map((f) => [f, readIf(f)]))
const FINDER = 'python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/garden.py find "<note>"'
const CITE = '${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md'
const TITLES = ['When.', 'The garden.', 'A helper, in lines.', 'The helper contract.', 'The ideas Board.',
  'Build, link and record.', 'Opt-out.']

const C = (s) => collapse(s ?? '')
const sec = (text, re) => section(text ?? '', re) ?? ''
const has = (text, needles) => needles.every((n) => text.includes(n))
// The text with every fenced block dropped: the ADR's prose, which the `adr` rule reads.
const prose = (text) => {
  let fence = false
  return (text ?? '').split('\n').filter((l) => { if (FENCE.test(l)) { fence = !fence; return false } return !fence }).join('\n')
}
// Split on `sep` at most `n` times, so the last field keeps every later `sep` (ADR 0087's grammar).
function splitN(s, sep, n) {
  const out = []
  let rest = s
  for (let k = 0; k < n; k++) {
    const i = rest.indexOf(sep)
    if (i < 0) break
    out.push(rest.slice(0, i))
    rest = rest.slice(i + sep.length)
  }
  return [...out, rest]
}

function check(F) {
  const fails = []
  const orient = F[ORIENT] ?? ''
  const lines = orient.split('\n')
  const at = (re) => lines.findIndex((l) => re.test(l))

  // § 1 < § 1.5 < § 2, and § 3.5 < § 3.6 < § 4.
  const [i1, i15, i2, i35, i36, i4] = [/^### 1\. /, /^### 1\.5\. The garden$/, /^### 2\. /, /^### 3\.5\. /,
    /^### 3\.6\. The ideas Board$/, /^### 4\. /].map(at)
  if ([i1, i15, i2, i35, i36, i4].some((i) => i < 0) || !(i1 < i15 && i15 < i2 && i35 < i36 && i36 < i4)) fails.push('order')

  const s15 = C(sec(orient, /^### 1\.5\. /))
  if (!has(s15, [FINDER, "once, with § 1's `note`", '**`none`**', '**`opted-out`**', '**`no-helper`**', '**`ready`**',
    'the orient runs exactly as before', 'Look only, a dry run, an area target, a scoped target and `--backlog` run none of it',
    'a child orient that orient-all starts is a project orient and runs it'])) fails.push('finder')
  if (!has(s15, ['spawn one helper subagent', 'the pass never runs in this context', 'the first 8 `live:` lines',
    'a `live:` line splits on ` | ` at most three times',
    "§ 3 is presented only once the helper's reply is in, however long the pass takes",
    'A failed helper never blocks the orient']) || s15.includes('nothing here blocks the orient')) fails.push('pass')

  // § 3's Garden bullet, after Shape and before the one recommendation.
  const s3 = sec(orient, /^### 3\. /)
  const garden = C(slice(s3, /^- \*\*Garden\*\* \(§ 1\.5\)/, /^- /))
  const [iShape, iGarden, iOne] = [/^- \*\*Shape\*\*/, /^- \*\*Garden\*\*/, /^- \*\*ONE recommended/].map((re) => s3.split('\n').findIndex((l) => re.test(l)))
  if (!has(garden, ['`processed:`', '`/idea-pass <garden>`', 'Omitted when § 1.5 found no garden or did not run']) ||
    !(iShape >= 0 && iShape < iGarden && iGarden < iOne)) fails.push('present')

  // § 3.6: the cards, and one ask unit that cites the gate.
  const raw36 = sec(orient, /^### 3\.6\. /)
  const s36 = C(raw36)
  const asks = proseUnits(raw36).filter((u) => u.includes('AskUserQuestion'))
  if (!has(s36, ['`Build it now`', '`Ask again next time`', '`Keep as an idea only`', '`Split it as shown`', '`Not now`',
    '`show_board`', 'On a default run', 'a card he skips']) || asks.length !== 1 ||
    !has(asks[0] ?? '', ['one `choice` Board titled `Ideas to work`', `${CITE}\` § 3`, 'Owner *yours*', 'no recommended pick'])) fails.push('board')

  const s4 = C(sec(orient, /^### 4\. /))
  if (!has(s4, ['no pull-ins, and no idea he picked to build) — nothing to reshuffle, so go straight to § 6\'s steering',
    'so a shape that holds one is never empty and § 5 runs'])) fails.push('empty')

  // § 6's garden record: after the missing thread, before the execution-fit test, reached on every default-run path.
  const s6 = sec(orient, /^### 6\. /).split('\n')
  const [iMiss, iRec, iFit] = [/^\*\*The missing thread\*\*/, /^\*\*The garden's record\*\*/, /^- \*\*Run the execution-fit test\*\*/]
    .map((re) => s6.findIndex((l) => re.test(l)))
  const rec = C(iRec < 0 || iFit < 0 ? '' : s6.slice(iRec, iFit).join('\n'))
  if (!(iMiss >= 0 && iMiss < iRec && iRec < iFit) || !has(rec, ['When § 3.6 put a Board',
    "after R5's writes, after a declined gate or a stopped grill, or straight from § 4 on an empty shape; a run that ends before § 6 runs it first",
    "`task | <idea path> | <task slug>` for each pair R5's Report names: a task R5.2 wrote from that idea, or the task R2 found covering it",
    '`idea-only | <idea path>`', '`split | <_inbox file> | <its proposed split>`', 'record mode', 'sends nothing and is offered again',
    'never a blocker']) || rec.includes('**The missing thread**') || rec.includes("after § 4's fixes and § 5's writes")) fails.push('record')

  const r = F[RESHUFFLE] ?? ''
  const R = (n) => C(sec(r, new RegExp(`^## R${n}\\. `)))
  if (!C(r.slice(0, Math.max(0, r.indexOf('## Scoped targets')))).includes('Idea notes are never in it: the idea-pass helper alone ' +
    "writes a garden (orient § 1.5 and orient § 6), and R5.2 writes only a task's `ideas:` link to one.") ||
    !has(R(1), ['- **Ideas to build — open, never dropped.** Each `Build it now` pick', 'R2 never proposes it for a **Drop**',
      'Nothing here reads the idea note']) ||
    !has(R(2), ['an idea item is **unclear** whatever its gist says', '**Ideas to build**', 'any disposition loose work can take but **Drop**',
      'listed under Frozen context as `covered by [[<task>]]`', 'never offered again',
      'a misfit idea item is still written, as a loose task (R5.2): it has no note to stay loose in',
      "A task whose `## Notes` hold R5.2's line `- unspecced: written from an idea's gist` is **unclear** too, whatever its body says, at every later reshuffle"]) ||
    !R(3).includes("save an idea item he did not reach, which R5.2 writes as a loose task from its gist and R4's ideas footer shows") ||
    !has(R(4), ['**ideas footer**', '`<idea stem> → covered by [[<task>]]`', '`not written: offered again`']) ||
    !has(R(5), ['`ideas: ["[[<idea path less .md>|<idea stem>]]"]`',
      'An idea item is the exception: it is written by R5.2, never left untouched, unless R2 found it covered.',
      "a covered one's as `<idea path> → <task slug> (covered)`: orient § 6's garden record sends a `task` line for every pair",
      "carries the fixed `## Notes` line `- unspecced: written from an idea's gist`, which R2 sorts as **unclear** at every later reshuffle"]) ||
    R(5).includes('marked unclear') ||
    !C(sec(r, /^## Don'ts/)).includes("**Don't read an idea note**, an `_inbox/` dump or a trail: an idea item carries only its `live:` line (ADR 0087 d3).")) fails.push('reshuffle')

  const dont = C(sec(orient, /^## Don't/))
  if (!dont.includes("**Don't read an idea, inbox or trail note in this context**, and don't run the idea pass here") ||
    !dont.includes("(§ 3.5) aside. The gate is where Lachy sees the reshuffle before anything lands. The garden's idea pass (§ 1.5) is no " +
      "orient write: it is the idea pass's own run, inside its garden alone, and the garden's record (§ 6) runs after the gate.")) fails.push('dont')

  const readme = F[README] ?? ''
  const row = readme.split('\n').find((l) => l.startsWith('| `/thread:orient` |')) ?? ''
  const sites = [C(sec(orient, /^## Runtime boundary/)), C(sec(orient, /^### 8\. /)), C(sec(readme, /^## Runtime support/))]
  if (!sites.every((t) => has(t, ['save the garden helper', 'ADR 0087'])) || !row.includes('ADR 0087')) fails.push('runtime')

  const ctx = F[CONTEXT] ?? ''
  const entry = (name) => C(slice(ctx, new RegExp(`^- \\*\\*${name}\\*\\* —`), /^- \*\*|^#/))
  if (!has(entry('Garden'), ['`ideas/ideas.md`', '`garden-orient: off`', 'ADR 0087']) ||
    !has(entry('Idea offer'), ['`tasks:`', '`ideas:`', '`idea-only: <date>`']) ||
    !has(entry('Reach tiers'), ['**idea to build**', 'never proposed for a drop'])) fails.push('glossary')

  // ADR 0087's prose, outside its fenced examples (which the `grammar` rule reads).
  const adr = F[ADR87] ?? ''
  const p = C(prose(adr))
  const titles = [...sec(adr, /^## Decision$/).matchAll(/^(\d)\. \*\*([^*]+)\*\*/gm)].map((m) => m[2])
  if (JSON.stringify(titles) !== JSON.stringify(TITLES) || !/^## The helper contract$/m.test(adr) ||
    !/^## Decided for him \(overturnable\)$/m.test(adr) ||
    !has(p, ['`~/.agents/skills/idea-pass/references/orient-helper.md`', 'its one free-text field last', 'A path never holds `|`',
      '`processed: ', '`call: ', '`inbox: ', '`live: ', '`opted out`', '`recorded: ', '`refused: ',
      '`task | <idea path> | <task slug>`', '`idea-only | <idea path>`', '`split | <_inbox file> | <proposed split>`',
      '`idea-only: <YYYY-MM-DD>`', '`tasks:`', '`ideas:`', '`garden-orient: off`',
      '`_inbox/talk-*.md` as batch mode does', 'the `_inbox/_inbox.md` index excepted', 'never splits, moves or deletes a dump',
      'No `AGENTS.md`, or one with no frontmatter, takes part', "before § 3.5's card and the reshuffle's gate",
      "No idea, trail or dump is deleted (Pass B's Redundant disposition comes back as a `call:`)",
      'a talk capture leaves `_inbox/` only by § Talk captures step 5, once its words are in `ideas/`',
      'A proposed title never holds `; `', "`<task slug>` is the task note's file name less `.md`, as it stands",
      "Pass mode never renames an idea that carries `tasks:` or that a task's `ideas:` names; a rename it would make comes back as a `call:` line."]) ||
    /Nothing is deleted/i.test(p) || !C(F[ADR40]).includes('Amended by ADR 0087') ||
    !has(C(slice(F[ADR36] ?? '', /^# /, /^## /)), ['by p62-10', 'no orient write'])) fails.push('adr')

  // The example lines parse by the grammar they illustrate: split on ` | ` at most (fields − 1) times.
  const ex = fencedBlocks(adr).flat()
  const live = ex.filter((l) => l.startsWith('live: ')).map((l) => splitN(l.slice(6), ' | ', 3))
  const inbox = ex.filter((l) => l.startsWith('inbox: ')).map((l) => splitN(l.slice(7), ' | ', 2))
  const task = ex.filter((l) => l.startsWith('task | ')).map((l) => splitN(l, ' | ', 2))
  const liveOk = ([path, date, links, gist]) => path.endsWith('.md') && !path.includes('|') && /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') &&
    /^\d+ links?$/.test(links ?? '') && !!gist
  const inboxOk = ([, count, split]) => {
    const n = Number(/^(\d+) ideas?$/.exec(count ?? '')?.[1] ?? NaN)
    const titles = (split ?? '').split('; ')
    return titles.length === n && titles.every((t) => t.trim())
  }
  const taskOk = (f) => f.length === 3 && !!f[2] && !/\||\[\[/.test(f[2]) && !f[2].endsWith('.md')
  if (!live.length || !inbox.length || !task.length || !live.every(liveOk) || !inbox.every(inboxOk) || !task.every(taskOk) ||
    !live.some(([path, , , gist]) => path.includes(' ') && (gist ?? '').includes(' | ')) || !task.some((f) => (f[2] ?? '').includes(' ')) ||
    !ex.some((l) => l.startsWith('idea-only | ')) || !ex.some((l) => l.startsWith('split | '))) fails.push('grammar')
  return fails
}

// Replace the first `from` after `anchor` (the whole text when anchor is null); a space in `from` matches any run of
// whitespace, so a reflowed line still meets its control. `all` replaces every match after the anchor.
function edit(text, from, to, anchor = null, file = '', all = false) {
  const i = anchor == null ? 0 : (text ?? '').indexOf(anchor)
  assert.ok(text != null && i >= 0, `no ${anchor} in ${file}`)
  const re = new RegExp(from.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), all ? 'g' : '')
  assert.ok(re.test(text.slice(i)), `control: no ${JSON.stringify(from)} in ${file}`)
  re.lastIndex = 0
  return text.slice(0, i) + text.slice(i).replace(re, to)
}
const at = (file) => (from, to, anchor = null, all = false) => ({ ...real, [file]: edit(real[file], from, to, anchor, file, all) })
const o = at(ORIENT)
const r = at(RESHUFFLE)
const adr = (from, to) => at(ADR87)(from, to, null, true)

// A whole `### ` section (heading to the next `##`/`###`), moved to just before `beforeHeading`.
function move(text, startRe, beforeHeading) {
  const s = section(text, startRe)
  assert.ok(s && text.includes(`\n${beforeHeading}`), `control: no ${startRe} or ${beforeHeading}`)
  return text.replace(`${s}\n`, '').replace(`\n${beforeHeading}`, `\n${s}\n${beforeHeading}`)
}

test('orient tends the garden in a helper, offers its ideas on a Board and records his picks (ADR 0087)', () => {
  assert.deepEqual(check(real), [])
})

test('each control fails with exactly its rule', () => {
  const recordBlock = () => {
    const t = real[ORIENT]
    const from = t.indexOf("**The garden's record**")
    const to = t.indexOf('- **Run the execution-fit test**')
    assert.ok(from > 0 && to > from, 'control: no garden record before the execution-fit test')
    const block = t.slice(from, to)
    return t.replace(block, '').replace('\n### 6. Route', `\n${block}### 6. Route`)
  }
  const ex = fencedBlocks(real[ADR87] ?? '').flat()
  const liveLine = ex.find((l) => l.startsWith('live: ') && l.split(' | ').length > 4) ?? ''
  const [lp, ld, ll, lg] = splitN(liveLine.slice(6), ' | ', 3)
  const inboxLine = ex.find((l) => l.startsWith('inbox: ')) ?? ''
  const title = splitN(inboxLine, ' | ', 2)[2]?.split('; ')[1] ?? ''
  assert.ok(liveLine && inboxLine && title.includes(' '), 'control setup: the example lines')
  const controls = [
    ['order', { ...real, [ORIENT]: move(real[ORIENT], /^### 3\.6\. /, '### 5. Reshuffle') }],
    ['finder', o('the orient runs exactly as before', 'the orient runs as it can')],
    ['finder', o('a scoped target and `--backlog` run none of it', 'and a scoped target run none of it')],
    ['pass', o("only once the helper's reply is in", "without waiting for the helper's reply")],
    ['pass', o('A failed helper never blocks the orient', 'A failed helper never blocks the orient, and nothing here blocks the orient')],
    ['present', o('Omitted when § 1.5 found no garden or did not run', 'Always shown')],
    ['board', o('Owner *yours*: which of his ideas', 'Owner *technical*: which of his ideas')],
    ['board', o('with no recommended pick', 'with the recommended pick first')],
    ['empty', o('and no idea he picked to build)', ')')],
    ['record', o(', or straight from § 4 on an empty shape', '')],
    ['record', { ...real, [ORIENT]: recordBlock() }],
    ['record', o(', or the task R2 found covering it', '')],
    ['reshuffle', r('**Ideas to build — open, never dropped.**', '**Ideas to build — open.**')],
    ['reshuffle', r('`<idea stem> → covered by [[<task>]]`;', '', '## R4.')],
    ['reshuffle', r('save an idea item he did not reach,', 'and an idea item he did not reach stays loose,', '## R3.')],
    ['reshuffle', r("is **unclear** too, whatever its body says,", 'may be clear,', '## R2.')],
    ['reshuffle', r("carries the fixed `## Notes` line `- unspecced: written from an idea's gist`,", 'is marked unclear,', '## R5.')],
    ['dont', o(" The garden's idea pass (§ 1.5) is no orient write: it is the idea pass's own run, inside its garden alone, and the garden's record (§ 6) runs after the gate.", '', "## Don't")],
    ['runtime', o('save the garden helper (§ 1.5, ADR 0087)', 'save its helper', '### 8.')],
    ['glossary', at(CONTEXT)(", but never proposed for a drop, and", ', and')],
    ['adr', adr('its one free-text field last', 'its free text anywhere')],
    ['adr', adr('Pass mode never splits, moves or deletes a dump', 'Pass mode may split a dump')],
    ['adr', adr('No `AGENTS.md`, or one with no frontmatter, takes part:', 'An `AGENTS.md` takes part when its frontmatter reads:')],
    ['adr', adr(', once its words are in `ideas/`', '')],
    ['adr', adr('A proposed title never holds `; `: the helper rewords it, or names the dump in a `call:` line instead.', '')],
    ['adr', adr("Pass mode never renames an idea that carries `tasks:` or that a task's `ideas:` names;", "Renaming an idea rewrites each task's `ideas:` link;")],
    ['grammar', { ...real, [ADR87]: real[ADR87].replace(liveLine, `live: ${lp} | ${lg} | ${ld} | ${ll}`) }],
    ['grammar', { ...real, [ADR87]: real[ADR87].replace(inboxLine, inboxLine.replace(title, title.replace(' ', '; '))) }],
  ]
  for (const [rule, files] of controls) assert.deepEqual(check(files), [rule], rule)
})
