// An orient puts its project's stops to him (p71-5, ADR 0090 § p71-5). Its script half is tests/orient-stops.test.sh;
// this file pins the prose to unfinished-rollout.py's stop cards and estate-dispatch.py's orient lines. Twelve rules:
//   s1  § 2's **His stops** bullet runs `stop-cards` once, read-only, on a project target only; § 3 opens with
//       **Cleared for you**, before the Headline, from `cleared[]`, `undo <n>` run by repair § 3's paragraph, a `none:`
//       undo never run, and Look only and a dry run running nothing.
//   s2  § 3.6 < § 3.7 His stops < § 4; § 3.7 runs on a default project run, a child orient included, and Look only,
//       Steer only, a dry run, an area or scoped target and `--backlog` put none and write no stamp.
//   s3  § 3.7's one AskUserQuestion unit holds the anchor, the asking.md § 3 cite and Owner *yours*, each `ask`
//       verbatim, ASK_MAX a call, and the words follow-up; each gate card's `gateText` is printed verbatim first: no
//       sign-off is ever asked unseen.
//   s4  a gate card has no pick and holds on a skip; a skipped card lands its `skip`, SKIP_LANDS as ADR 0090's Decided
//       for you 4 lists them; § 3.6's **With his stops.** names the two Boards and the Lead-in's skip sentence.
//   s5  the landing: resolve's root, the writers run from `<root>`, then `stops-seen` with the read's until, written on
//       every default project run once § 3's report is shown, with cards or without; only a stopped or unanswered call
//       withholds it, and lands nothing; each card put with `stop.once` true is recorded with `--put` (p72-6).
//   s6  one owner per stop: § 2's bullet adds `--left-to-repair <rollout>` on REPAIR_BESIDE's line and one
//       `--left-to-round <task>` per gate ROUND_CLAUSE's line names (estate-dispatch.py), and § 3.7's report names
//       REPAIR_BESIDE_WHY and orient-all's round.
//   s7  § 3.6's paragraph holds no AskUserQuestion; the Don't says § 3.7's answers land before the gate through their
//       own writers and are no lifecycle move; the Steps name `stop-cards`.
//   s8  the docs: ADR 0090 § p71-5 with d1-d7 and its Decided for you (ADR 0008, asking.md § 6); stops.md rule 5 lists,
//       for each source the Stops pass marks, exactly its STOP_CARDS labels less the words options; reshuffle R1's **His stop rulings** names every take-out ruling and R4,
//       R5.2 and R5.4 write them; ADR 0061 carries the amendment; CONTEXT.md's three entries. A hands-on step's row
//       (p67-2): stops.md S1 reads `freed[]`, never counted, and rule 5's sentence never marks the row and leaves a
//       freed one to its orient's § 6; CONTEXT.md's freed sentence counts it in `clearing`; none of those, nor orient
//       § 6's **Freed by his Done**, says it is scheduled "with no question" or "with nothing put to him".
//   s9  every land STOP_CARDS gives has its landing in § 3.7: a repair only on a live card, a reshuffle joins § 5, a
//       steer rides § 6 (whose left-out reasons name the stop card and a hands-on step), report and none write nothing;
//       `step-done` writes its bullet and frees the task and its dependants of a swept project into § 6's **Freed by
//       his Done**, which schedules them with no second ask about the step and takes exactly their step entries off.
//   s10 § 3.7's **A claimed act is checked** (p72-1, ADR 0090 § p72-1): a `Hand it back` that carries `claims` runs
//       schedule § Serial path S3.7's check first; the pair and fresh-shell line read the entry's `folder`; a
//       signed-out entry stops the land and nothing is written; the check never reads the Stage's other Logins.
//   s11 a needs-you ruling from the orient's prompt (p72-7, ADR 0090 § p72-7): estate-dispatch.py's BOARD_RULING and
//       unfinished-rollout.py's copy are equal; § 2 passes each such line as `--board-ruling` on a default run only;
//       § 3.7's **His rulings from the needs-you board** takes a ruling only when its option lands a BOARD_LANDS land,
//       lands a `taken` row in place of putting its card, puts a `put` row's card, lands at once when no card is left,
//       lands none on a stopped call, and names Look only, Steer only and a dry run; reshuffle R1 and R4 carry the
//       `taken` rows; ADR 0090 § p72-7 has d1-d6, its Decided for you and the BOARD_LANDS sentence, and § p71-5's d4
//       its amendment line.
//   s12 a parallel stop's Defer (p72-12, ADR 0090 § p72-12): `defer --closure` only on a card whose `stop.closure` is
//       true, the plain form on false or absent, never by the session's judgement; exits 3 and 1 write nothing, but for
//       a line that says `a re-run finishes` (reconcile-rollout.py's words, tests/stops-pass.test.sh T18), run once more;
//       no exit falls back to the plain defer; what it closes is said before the Board or the first call.
// One pure function, check(files, consts), returns the failing rules; every control mutates one place and fails exactly
// its rule. Reads files only (the python child imports the two scripts, which run nothing at import).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { collapse, readIf, root, section, slice, proseUnits } from '../lib/contract-text.mjs'

const ORIENT = 'skills/orient/SKILL.md'
const RESHUFFLE = 'skills/orient/reshuffle.md'
const STOPS = 'skills/repair/stops.md'
const CONTEXT = 'CONTEXT.md'
const ADR90 = 'docs/adr/0090-a-stuck-chain-starts-again-when-what-it-waited-on-clears.md'
const ADR61 = 'docs/adr/0061-orient-all-sweeps-low-thinking-work.md'
const UR = 'skills/_shared/scripts/unfinished-rollout.py'
const ED = 'skills/_shared/scripts/estate-dispatch.py'
const FILES = Object.fromEntries([ORIENT, RESHUFFLE, STOPS, CONTEXT, ADR90, ADR61].map((f) => [f, readIf(f)]))
const CITE = '${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md'

const PY = `
import importlib.util, json, sys
sys.dont_write_bytecode = True
def load(name, p):
    s = importlib.util.spec_from_file_location(name, p)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m
u = load("thread_unfinished_rollout", sys.argv[1])
e = load("thread_estate_dispatch", sys.argv[2])
cards = {(k if isinstance(k, str) else "/".join(k)): [[o[0], o[2]] for o in v] for k, v in u.STOP_CARDS.items()}
print(json.dumps({"cards": cards, "ASK_MAX": u.ASK_MAX, "SKIP_LANDS": list(u.SKIP_LANDS),
                  "WORDS_LABELS": list(u.WORDS_LABELS), "REPAIR_BESIDE_WHY": u.REPAIR_BESIDE_WHY, "ROUND_WHY": u.ROUND_WHY,
                  "REPAIR_BESIDE": e.REPAIR_BESIDE, "ROUND_CLAUSE": e.ROUND_CLAUSE, "BOARD_RULING": e.BOARD_RULING,
                  "BOARD_RULING_COPY": u.BOARD_RULING, "BOARD_LANDS": list(u.BOARD_LANDS)}))
`
function constants() {
  const r = spawnSync('python3', ['-c', PY, path.join(root, UR), path.join(root, ED)],
    { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
const CONSTS = constants()

const C = (s) => (s == null ? '' : collapse(s))
const sec = (text, re) => section(text ?? '', re) ?? ''
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six']
// The sources a Stops pass mark with a pick reaches (stops.md's table; its never-list leaves out a merge setting, an
// unclosed chain and an unrouted sign-in, and a gate's card recommends nothing; a Felt check routed `felt` is marked when
// no agent can check it, p72-1). A hands-on step's rows (`left-out/step` and
// `left-out/step-row`, p67-2) are never marked either: they are his (owner rule 1), and s9's land loop covers them.
const MARKED = ['set-aside', 'hold', 'hand-over', 'hold-cycle', 'take-out', 'left-out', 'felt-check']
// `a, b, c or d`: the list as the prose writes it.
const spoken = (xs) => `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`

// { fails: sorted rule names, details }; fails [] means every rule holds.
function check(files, consts) {
  const fails = new Set()
  const details = []
  const flag = (rule, why) => { fails.add(rule); details.push(`${rule}: ${why}`) }
  const need = (rule, name, text, patterns) => {
    if (!text) return flag(rule, `${name} is missing`)
    for (const p of patterns) if (!text.includes(p)) flag(rule, `${name} does not contain ${p}`)
  }
  const orient = files[ORIENT] ?? ''
  const lines = orient.split('\n')
  const s2 = sec(orient, /^### 2\. /)
  const hisStops = C(slice(s2, /^- \*\*His stops\*\*/, /^- |^$/))
  const s3raw = sec(orient, /^### 3\. /)
  const raw36 = sec(orient, /^### 3\.6\. /)
  const withStops = C(raw36.split(/\n\s*\n/).find((p) => p.startsWith('**With his stops.**')) ?? '')
  const raw37 = sec(orient, /^### 3\.7\. /)
  const s37 = C(raw37)
  const landing = C(slice(raw37, /^\*\*Landing his answers\*\*/, /^\*\*The seen stamp\*\*/))
  const lands = [...new Set(Object.values(consts.cards).flat().map(([, land]) => land))]

  // s1: § 2 reads the cards; § 3 opens with what the pass cleared.
  need('s1', "§ 2's **His stops**", hisStops, [
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stop-cards --project "<name>"',
    "§ 1's name first (its seen stamp opens the window)", "It is read-only, the needs-you list's one reading",
    'An area or scoped target runs none, nor does `--backlog`'])
  const bullets = s3raw.split('\n').filter((l) => /^- \*\*/.test(l))
  const cleared = C(slice(s3raw, /^- \*\*Cleared for you\*\*/, /^- /))
  if (!/^- \*\*Cleared for you\*\*/.test(bullets[0] ?? '') || !/^- \*\*Headline\*\*/.test(bullets[1] ?? '')) {
    flag('s1', "§ 3's first bullet is not **Cleared for you**, before the Headline")
  }
  need('s1', '**Cleared for you**', cleared, ["each `cleared[]` line, numbered as printed", 'His `undo <n>`',
    "`${CLAUDE_PLUGIN_ROOT}/skills/repair/SKILL.md` § 3's *Overturning a Cleared-for-you line*", 'a `none:` undo is never run',
    'On Look only and a dry run the lines are shown and nothing is run',
    'how many of his stops (`count` less each card whose `stop.once` is true, the system\'s: § 3.7) wait'])

  // s2: where § 3.7 sits, and when it runs.
  const at = (re) => lines.findIndex((l) => re.test(l))
  const [i36, i37, i4] = [/^### 3\.6\. The ideas Board$/, /^### 3\.7\. His stops$/, /^### 4\. /].map(at)
  if (!(i36 >= 0 && i36 < i37 && i37 < i4)) flag('s2', '§ 3.7 His stops does not sit between § 3.6 and § 4')
  need('s2', '§ 3.7', s37, ['On a default run on a project target, a child orient that orient-all starts included',
    'Look only, Steer only, a dry run, an area or scoped target and `--backlog` put none, so they land nothing and write no stamp'])

  // s3: one ask, cited, and nothing signed unseen.
  const asks = proseUnits(raw37).filter((u) => u.includes('AskUserQuestion'))
  if (asks.length !== 1) flag('s3', `§ 3.7 has ${asks.length} AskUserQuestion units`)
  need('s3', "§ 3.7's ask", asks[0] ?? '', ['the stop cards go as `stop-cards` prints them', `${CITE}\` § 3`, 'Owner *yours*',
    `each card's \`ask\` goes into AskUserQuestion's \`questions\` verbatim, ${NUM[consts.ASK_MAX] ?? consts.ASK_MAX} a call`,
    'takes one plain-text follow-up for his words'])
  need('s3', '§ 3.7', s37, ["**Seen before it is signed.** Before the Board or the first call, each gate card's `gateText` is printed verbatim",
    'no sign-off is ever asked unseen (ADR 0008)'])

  // s4: the pick and the skip.
  need('s4', '§ 3.7', s37, ['A gate card carries no pick, and one he skips holds', 'A card he skips lands its `skip`'])
  need('s4', "ADR 0090's Decided for you 4", C(files[ADR90]), [`A skip lands only ${spoken(consts.SKIP_LANDS)}.`])
  need('s4', '**With his stops.**', withStops, ['titled `Your stops and ideas`, still `choice`, one Send for both',
    'their own `review` Board titled `Your stops`', "each card's `action` its `skip`",
    'a sign-off, a Felt check and a merge setting never move on a skip'])

  // s5: the landing, then the stamp.
  need('s5', '§ 3.7 Landing', landing, ["resolve each rollout's root once",
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <rollout note>`',
    'then run from `<root>`: `python3 <root>/skills/execute/scripts/reconcile-rollout.py approve-gates --tasks <t> --rollout <rollout note>`'])
  const stamp = s37.indexOf("`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops-seen --project \"<name>\" --at <the read's until>`")
  if (!landing || stamp < 0 || stamp < s37.indexOf('**Landing his answers**')) flag('s5', '§ 3.7 does not run `stops-seen` after its landing')
  need('s5', '§ 3.7', s37, ['A stopped or unanswered call (a Board he does not send, or *Later*) lands nothing and writes no stamp',
    'An empty card list puts nothing new, and still writes the seen stamp below',
    "**The seen stamp** is written on every default project run once § 3's report is shown, with cards or without",
    'Only a stopped or unanswered call withholds it',
    'Each card put with `stop.once` true adds `--put <its stop.keys[0]>` to that command',
    'a stopped or unanswered call records none'])

  // s6: one owner per stop per pass.
  need('s6', "§ 2's **His stops**", hisStops, [
    `this session's prompt that opens \`${consts.REPAIR_BESIDE.replace('{rollout}', '<rollout>')}\` adds one \`--left-to-repair <rollout>\``,
    `a line that opens \`${consts.ROUND_CLAUSE}\` adds one \`--left-to-round <task>\` per \`[[<task>]]\` it names`,
    'a sign-off the round did not ask is still put here'])
  need('s6', '§ 3.7', s37, [consts.REPAIR_BESIDE_WHY, consts.ROUND_WHY.replace(/^left to /, 'or to ')])

  // s7: no ask on the ideas Board's paragraph; the Don't; the Steps.
  if (!withStops || withStops.includes('AskUserQuestion')) flag('s7', "§ 3.6's **With his stops.** is missing or holds AskUserQuestion")
  const dont = C(sec(orient, /^## Don't/))
  need('s7', "the Don't", dont, ["§ 3.7's answers land before the gate through their own writers, with the seen stamp",
    "§ 3.7's acts (a sign-off, a defer, a hand-back, a Felt check, a restore or dismiss, a repair on his words) are his answers landed through the needs-you writers, no lifecycle move"])
  need('s7', 'the Steps', C(sec(orient, /^## Steps that need no ask/)), ['`unfinished-rollout.py stop-cards`'])

  // s8: the docs.
  const adr = files[ADR90] ?? ''
  const p715 = C(sec(adr, /^## p71-5: an orient puts its project's stops to him$/))
  const ds = [...(sec(adr, /^## p71-5: /)).matchAll(/^\*\*d(\d)\. /gm)].map((m) => m[1]).join('')
  if (!p715 || ds !== '1234567') flag('s8', `ADR 0090 § p71-5's decisions are ${ds || 'missing'}`)
  need('s8', 'ADR 0090 § p71-5', p715, ['**Decided for you**',
    'a sign-off is his explicit act (ADR 0008), and asking.md § 6 gives a sign-off no pick'])
  const rule5raw = slice(files[STOPS] ?? '', /^5\. \*\*None of these\.\*\*/, /^$/) ?? ''
  need('s8', 'stops.md rule 5', C(rule5raw), ["`--pick` opens with the label of an option its stop's card offers, written whole",
    'a pick that opens with none is put as `As proposed`'])
  // Each `- \`<source>\`, …: \`<label>\`, …` line: the labels a pick on that source can open with, per source.
  const ticks = (t) => [...t.matchAll(/`([^`]+)`/g)].map((m) => m[1])
  const listed = {}
  for (const l of rule5raw.split('\n').filter((x) => /^\s+- `/.test(x))) {
    const at = l.indexOf('`: ')
    for (const src of ticks(l.slice(0, at + 1))) listed[src] = ticks(l.slice(at + 3)).sort()
  }
  for (const src of MARKED) {
    const want = (consts.cards[src] ?? []).map(([l]) => l).filter((l) => !consts.WORDS_LABELS.includes(l)).sort()
    if (!want.length || JSON.stringify(listed[src]) !== JSON.stringify(want)) {
      flag('s8', `stops.md rule 5 lists ${JSON.stringify(listed[src] ?? null)} for ${src}, not its STOP_CARDS labels ${JSON.stringify(want)}`)
    }
  }
  for (const src of Object.keys(listed)) if (!MARKED.includes(src)) flag('s8', `stops.md rule 5 lists ${src}, which the Stops pass never marks`)
  const r = files[RESHUFFLE] ?? ''
  const rulings = C(slice(sec(r, /^## R1\. /), /^- \*\*His stop rulings — open\.\*\*/, /^- \*\*|^$/))
  const takeOut = (consts.cards['take-out'] ?? []).filter(([l, land]) => land === 'reshuffle' && !consts.WORDS_LABELS.includes(l))
  if (!rulings || !takeOut.length || takeOut.some(([l]) => !rulings.includes(`\`${l}\``))) flag('s8', "reshuffle R1's **His stop rulings** misses a take-out ruling")
  need('s8', 'reshuffle R4', C(sec(r, /^## R4\. /)), ['ruled at your stop card: <his ruling>'])
  need('s8', 'reshuffle R5', C(sec(r, /^## R5\. /)), ['**A take-out he ruled `Run it again`**',
    'A task he ruled `Park it` at his stop card (R1) gets `status: parked`'])
  need('s8', 'ADR 0061', C(files[ADR61]), ['*(Amended by ADR 0090, 2026-12-16, p71-5: an orient now puts its project\'s stops (orient § 3.7)'])
  const ctx = files[CONTEXT] ?? ''
  const entry = (name) => C(slice(ctx, new RegExp(`^- \\*\\*${name}\\*\\* —`), /^- \*\*|^#/))
  need('s8', 'CONTEXT.md **Needs-you item**', entry('Needs-you item'), ['(orient § 3.7, ADR 0090 § p71-5,'])
  need('s8', 'CONTEXT.md **Cleared for you**', entry('Cleared for you'), ['(`stops-seen`\'s stamp, else seven days)'])
  need('s8', 'CONTEXT.md **Big project**', entry('Big project'), ["(the orient leaves that rollout's stops to it)"])
  // A hands-on step's row (p67-2): never marked, and freed rows only read.
  need('s8', 'stops.md S1', C(sec(files[STOPS], /^## S1\. /)), ['`freed[]`', 'is read-only and never counted'])
  const rule5 = C(rule5raw)
  const stepSentence = rule5.slice(rule5.indexOf('A `left-out` row a hands-on step holds'))
  need('s8', "stops.md rule 5's hands-on sentence", rule5.includes('A `left-out` row a hands-on step holds') ? stepSentence : '',
    ['is never marked', 'it is in `freed[]`, never counted or acted on', 'no second ask about the step', 'takes its step entries off'])
  const needsYou = entry('Needs-you item')
  const freedCtx = needsYou.includes('A freed row is') ? needsYou.slice(needsYou.indexOf('A freed row is'), needsYou.indexOf('read none.') + 10) : ''
  need('s8', "CONTEXT.md's freed row", freedCtx, ['counted in `clearing`', 'a child orient orient-all starts included',
    'Pre-flight still asks'])
  const freedRaw = slice(sec(orient, /^### 6\. /), /^\*\*Freed by his Done\*\*/, /^- \*\*Run the execution-fit test\*\*/) ?? ''
  for (const [name, text] of [["§ 6's **Freed by his Done**", C(freedRaw)], ["stops.md rule 5's hands-on sentence", stepSentence],
    ["CONTEXT.md's freed row", freedCtx]]) {
    for (const bad of ['with no question', 'with nothing put to him']) if (text.includes(bad)) flag('s8', `${name} says ${bad}`)
  }

  // s9: every land has its landing.
  for (const land of lands) if (!landing.includes(`\`${land}\``)) flag('s9', `§ 3.7 Landing never lands \`${land}\``)
  need('s9', '§ 3.7 Landing', landing, ['only on a card whose `stop.live` is true',
    '`reshuffle`: the task joins § 5 carrying his ruling (`reshuffle.md` R1, **His stop rulings**)',
    "`steer`: it rides § 6's steer", '`report` and `none`: nothing is written'])
  need('s9', '§ 6', C(sec(orient, /^### 6\. /)), ['`held at your stop card (§ 3.7)`',
    '`hands-on step: <the step> (on your needs-you list)`'])
  need('s9', '§ 3.7 Landing', landing, ['`- <step>[; <his Note>] (done <YYYY-MM-DD>, his word)`',
    "under the task's `## Hands-on steps done`", 'one bullet per `step:` line', 'each step verbatim',
    "each `stop.dependants[].slug` of a project this orient swept join § 6's **Freed by his Done**"])
  const freed = C(slice(sec(orient, /^### 6\. /), /^\*\*Freed by his Done\*\*/, /^- \*\*Run the execution-fit test\*\*/))
  need('s9', "§ 6's **Freed by his Done**", freed, ['On a default or Steer-only run on a project target', "stop-cards `freed[]`",
    'They are scheduled with no second ask about the step', 'the steer never names them',
    "Schedule's Pre-flight still asks any decision its grade names", '`--tasks <row>[,<its waiting dependants>]`',
    'never holds them', 'copies verbatim', 'removes exactly those entries', 'whatever schedule decided', 'a task no schedule read',
    'Look only and a dry run route and remove nothing'])

  // s10: a claimed sign-in is checked before its hand-back lands (p72-1).
  const claimed = C(slice(raw37, /^\*\*A claimed act is checked\*\*/, /^\*\*Landing his answers\*\*/))
  need('s10', '§ 3.7 **A claimed act is checked**', claimed, [
    "the session runs schedule § Serial path S3.7's check, as S3.7 words it, for each `probe` entry",
    "The pair and fresh-shell line read the entry's `folder`",
    'a signed-out entry stops the land and nothing is written',
    "The check never reads the Stage's other Logins"])

  // s11: a needs-you ruling from the orient's prompt (p72-7).
  const rulingsPara = C(slice(raw37, /^\*\*His rulings from the needs-you board\*\*/, /^\*\*A claimed act is checked\*\*/))
  const exact = `A ruling is taken only when its option lands ${spoken(consts.BOARD_LANDS.map((l) => `\`${l}\``))}`
  if (!consts.BOARD_RULING || consts.BOARD_RULING !== consts.BOARD_RULING_COPY) {
    flag('s11', `BOARD_RULING ${JSON.stringify(consts.BOARD_RULING)} is not unfinished-rollout.py's copy ${JSON.stringify(consts.BOARD_RULING_COPY)}`)
  }
  need('s11', "§ 2's **His stops**", hisStops, [
    `On a default run only, never Look only, Steer only or a dry run, each line of this session's prompt that opens \`${consts.BOARD_RULING}\` adds one \`--board-ruling '<that line, whole>'\``])
  need('s11', '§ 3.7 **His rulings from the needs-you board**', rulingsPara, [exact,
    'lands by its `land` in place of putting its card', 'is put as any other card, and the report names it',
    'when no stop card is left to put, they land at once', 'A stopped or unanswered call lands none of them and withholds the stamp',
    'On Look only, Steer only and a dry run, § 2 passes no `--board-ruling`', '`ruled[]`'])
  need('s11', "reshuffle R1's **His stop rulings**", rulings, ['`taken` ruling from the needs-you board'])
  need('s11', 'reshuffle R4', C(sec(r, /^## R4\. /)), ['`ruled at the needs-you board: <his ruling>`'])
  const p727 = C(sec(adr, /^## p72-7: an orient takes a needs-you ruling from its prompt$/))
  const ds727 = [...(sec(adr, /^## p72-7: /)).matchAll(/^\*\*d(\d)\. /gm)].map((m) => m[1]).join('')
  if (!p727 || ds727 !== '123456') flag('s11', `ADR 0090 § p72-7's decisions are ${ds727 || 'missing'}`)
  need('s11', 'ADR 0090 § p72-7', p727, ['**Decided for you**', exact])
  need('s11', 'ADR 0090 § p71-5', p715, ['by p72-7, § p72-7 below.)*'])

  // s12: a parallel stop's Defer lands with its closure (p72-12).
  need('s12', '§ 3.7 Landing', landing, [
    '`… defer --tasks <t>[,<each stop.dependants[].slug>] --rollout <rollout note>`',
    'On a card whose `stop.closure` is true (p72-12, ADR 0090 § p72-12), `defer` is `… defer --closure --tasks <t>[,<each stop.dependants[].slug>] --rollout <rollout note>`',
    'A card with `stop.closure` false (an engine from before p72-5) or absent (a chain) takes the plain form above; never add `--closure` by your own judgement',
    '3 is a member running, integrating, awaiting Integration or held by an undecided RACE or UNVERIFIED: nothing is written, the stop stands',
    "1 writes nothing, and the report gives its `ERROR:` line",
    'The one exception is a line that says `a re-run finishes`: run the same command once more',
    'No exit falls back to the plain defer'])
  need('s12', '§ 3.7', s37, ['Before the Board or the first call, name too each card whose `stop.closure` is true, and say that its Defer'])
  if (!sec(adr, /^## p72-12: an orient defers a parallel stop with its closure$/)) flag('s12', 'ADR 0090 § p72-12 is missing')

  return { fails: [...fails].sort(), details }
}

// Mutate one place: `from` must be present, so a control never passes vacuously. A space in `from` matches any run of
// whitespace, so a reflowed line still meets its control.
function swap(files, rel, from, to) {
  const re = new RegExp(from.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'))
  assert.ok(files[rel] != null && re.test(files[rel]), `${rel} no longer holds ${JSON.stringify(from)}: update this control`)
  return { ...files, [rel]: files[rel].replace(re, () => to) }
}
const only = (files, consts, rules, what) => {
  const res = check(files, consts)
  assert.deepEqual(res.fails, rules, `${what}: ${res.details.join('\n')}`)
}
// A whole `### ` section (heading to the next `##`/`###`), moved to just before `beforeHeading`.
function move(text, startRe, beforeHeading) {
  const s = section(text, startRe)
  assert.ok(s && text.includes(`\n${beforeHeading}`), `control: no ${startRe} or ${beforeHeading}`)
  return text.replace(`${s}\n`, '').replace(`\n${beforeHeading}`, `\n${s}\n${beforeHeading}`)
}

test('the orient, its stop cards, orient-all\'s lines and the docs agree (s1-s12)', () => {
  const res = check(FILES, CONSTS)
  assert.deepEqual(res.fails, [], res.details.join('\n'))
})

test('each control fails with exactly its rule', () => {
  const o = (from, to) => swap(FILES, ORIENT, from, to)
  const s3 = section(FILES[ORIENT], /^### 3\. /)
  const cleared = slice(s3, /^- \*\*Cleared for you\*\*/, /^- /)
  const headline = slice(s3, /^- \*\*Headline\*\*/, /^- /)
  only(o(`${cleared}\n${headline}\n`, `${headline}\n${cleared}\n`), CONSTS, ['s1'], 'cleared after the headline')
  only(o('a `none:` undo is never run', 'a `none:` undo is run too'), CONSTS, ['s1'], 'none undo')
  only(o('stop-cards --project "<name>"', 'stop-cards'), CONSTS, ['s1'], 'no project')
  only(o('(`count` less each card', '(`count`, each card'), CONSTS, ['s1'], "a system's stop counted as his")
  only({ ...FILES, [ORIENT]: move(FILES[ORIENT], /^### 3\.7\. /, '### 3.6. The ideas Board') }, CONSTS, ['s2'], 'order')
  only(o('Look only, Steer only, a dry run, an area', 'Look only, a dry run, an area'), CONSTS, ['s2'], 'steer only')
  only(o("Off the Stage each card's `ask` goes into AskUserQuestion's `questions` verbatim, four a call",
    "Off the Stage each card's `ask` goes into AskUserQuestion's `questions` verbatim, six a call"), CONSTS, ['s3'], 'ask max')
  only(o('no sign-off is ever asked unseen (ADR 0008)', 'a sign-off may be asked on its summary'), CONSTS, ['s3'], 'unseen')
  only(o('Owner *yours*: whether a stop', 'Owner *technical*: whether a stop'), CONSTS, ['s3'], 'owner')
  only(o('A gate card carries no pick, and one he skips holds.', 'A gate card recommends Sign off.'), CONSTS, ['s4'], 'gate pick')
  only(FILES, { ...CONSTS, SKIP_LANDS: [...CONSTS.SKIP_LANDS, 'repair'] }, ['s4'], 'skip repair')
  only(o('a sign-off, a Felt check and a merge setting never move on a skip', 'a sign-off moves on a skip'), CONSTS, ['s4'], 'lead-in')
  only(o('A stopped or unanswered call (a Board he does not send, or *Later*) lands nothing and writes no stamp.',
    'A stopped call writes the stamp.'), CONSTS, ['s5'], 'stopped call')
  only(o("once § 3's report is shown, with cards or without:", 'once his answers land:'), CONSTS, ['s5'], 'stamp with no cards')
  only(o('then run from `<root>`:', 'then run from the plugin root:'), CONSTS, ['s5'], 'root')
  only(o('adds `--put <its stop.keys[0]>` to that command', 'is put again'), CONSTS, ['s5'], 'a once-only card unrecorded')
  only(FILES, { ...CONSTS, REPAIR_BESIDE: 'orient-all started a repair on [[{rollout}]]' }, ['s6'], 'REPAIR_BESIDE')
  only(FILES, { ...CONSTS, ROUND_CLAUSE: 'the round signs them' }, ['s6'], 'ROUND_CLAUSE')
  only(o('Off the Stage the stop cards\' calls come first (§ 3.7).', 'Off the Stage they go to AskUserQuestion first (§ 3.7).'),
    CONSTS, ['s7'], 'ask in § 3.6')
  only(o(', no lifecycle move: the rollout\'s own lead still runs it', ': the rollout\'s own lead still runs it'), CONSTS, ['s7'], 'lifecycle')
  only(swap(FILES, ADR90, 'and asking.md § 6 gives a sign-off no pick', 'and the brief asked for it'), CONSTS, ['s8'], 'adr')
  only(swap(FILES, STOPS, '`set-aside`: `Leave it set aside`,', '`set-aside`: `Leave it`,'), CONSTS, ['s8'], 'another source\'s label')
  only(swap(FILES, STOPS, "   - `left-out`: `Leave it`, `Schedule it`;\n", ''), CONSTS, ['s8'], 'a source unlisted')
  only(swap(FILES, RESHUFFLE, "  - `Rewrite it`: R2's", "  - `Redo it`: R2's"), CONSTS, ['s8'], 'reshuffle ruling')
  only(swap(FILES, ADR61, '*(Amended by ADR 0090, 2026-12-16, p71-5:', '*(See ADR 0090:'), CONSTS, ['s8'], 'adr61')
  only(swap(FILES, CONTEXT, "(the orient leaves that rollout's stops to it)", '(orient has no sign-off step)'), CONSTS, ['s8'], 'context')
  only(o('only on a card whose `stop.live` is true', 'on any card'), CONSTS, ['s9'], 'live')
  only(FILES, { ...CONSTS, cards: { ...CONSTS.cards, 'merge-setting': [...CONSTS.cards['merge-setting'], ['Release it', 'release']] } },
    ['s9'], 'new land')
  only(o("`steer`: it rides § 6's steer.", '`steer`: it is reported.'), CONSTS, ['s9'], 'steer')
})

test('each claimed-act control (p72-1) fails with exactly its rule', () => {
  const o = (from, to) => swap(FILES, ORIENT, from, to)
  only(o("runs schedule § Serial path S3.7's check, as S3.7 words it,", 'runs its own check,'), CONSTS, ['s10'], 'S3.7 check')
  only(o("The pair and fresh-shell line read the entry's `folder`", "The pair and fresh-shell line read this session's folder"),
    CONSTS, ['s10'], 'folder')
  only(o('a signed-out entry stops the land and nothing is written', 'a signed-out entry is reported and the land runs'),
    CONSTS, ['s10'], 'miss stops')
  only(o("The check never reads the Stage's other Logins", "The check reads each of the Stage's Logins"), CONSTS, ['s10'],
    'other Logins')
})

test('each needs-you ruling control (p72-7) fails with exactly its rule', () => {
  const o = (from, to) => swap(FILES, ORIENT, from, to)
  only(FILES, { ...CONSTS, BOARD_RULING: 'The board took his ruling on' }, ['s11'], 'BOARD_RULING')
  only(FILES, { ...CONSTS, BOARD_LANDS: [...CONSTS.BOARD_LANDS, 'repair'] }, ['s11'], '+repair')
  only(FILES, { ...CONSTS, BOARD_LANDS: [...CONSTS.BOARD_LANDS, 'approve-gates'] }, ['s11'], '+approve-gates')
  only(o('On a default run only, never Look only, Steer only or a dry run, each line', 'Each line'), CONSTS, ['s11'], 'default run only')
  only(o('lands by its `land` in place of putting its card', 'lands by its `land` after its card is put'), CONSTS, ['s11'],
    'in place of the card')
  only(o('they land at once', 'they wait for the next orient'), CONSTS, ['s11'], 'at once')
  only(o('A stopped or unanswered call lands none of them', 'A stopped or unanswered call lands them all'), CONSTS, ['s11'],
    'stopped call')
  only(o('On Look only, Steer only and a dry run, § 2 passes no `--board-ruling`', 'On Look only, § 2 passes no `--board-ruling`'),
    CONSTS, ['s11'], 'run modes')
  only(swap(FILES, RESHUFFLE, '`taken` ruling from the needs-you board', '`taken` ruling'), CONSTS, ['s11'], 'R1')
  only(swap(FILES, RESHUFFLE, '`ruled at the needs-you board: <his ruling>`', '`ruled at the board`'), CONSTS, ['s11'], 'R4')
  only(swap(FILES, ADR90, '## p72-7: an orient takes a needs-you ruling from its prompt', '## p72-7: prompt rulings'), CONSTS, ['s11'],
    'adr section')
  only(swap(FILES, ADR90, 'by p72-7, § p72-7 below.)*', ')*'), CONSTS, ['s11'], 'adr amendment')
})

test('each closure defer control (p72-12) fails with exactly its rule', () => {
  const o = (from, to) => swap(FILES, ORIENT, from, to)
  only(o('defer --closure --tasks', 'defer --tasks'), CONSTS, ['s12'], 'no --closure')
  only(o('On a card whose `stop.closure` is true (p72-12, ADR 0090 § p72-12), `defer` is', '`defer` is'), CONSTS, ['s12'],
    'unconditional')
  only(o('No exit falls back to the plain defer', 'Exit 3 falls back to the plain defer'), CONSTS, ['s12'], 'fallback')
  only(o('The one exception is a line that says `a re-run finishes`: run the same command once more.', ''), CONSTS, ['s12'],
    'no re-run')
  only(o('name too each card whose `stop.closure` is true', 'name nothing more'), CONSTS, ['s12'], 'unsaid')
})

test('each hands-on step control (p67-2) fails with exactly its rule', () => {
  const o = (from, to) => swap(FILES, ORIENT, from, to)
  const st = (from, to) => swap(FILES, STOPS, from, to)
  const cx = (from, to) => swap(FILES, CONTEXT, from, to)
  // s9: the landing, the left-out reason and § 6's **Freed by his Done**.
  only(o('`- <step>[; <his Note>] (done <YYYY-MM-DD>, his word)`', '`- <step> (done)`'), CONSTS, ['s9'], 'bullet form')
  only(o('one bullet per `step:` line', 'one bullet for the card'), CONSTS, ['s9'], 'one per step')
  only(o('of a project this orient swept join', 'join'), CONSTS, ['s9'], 'swept project')
  only(o('`hands-on step: <the step> (on your needs-you list)`', '`hands-on`'), CONSTS, ['s9'], 'left-out reason')
  only(o('On a default or Steer-only run on a project target', 'On a default run on a project target'), CONSTS, ['s9'], 'steer only')
  only(o("stop-cards `freed[]`", 'stop-cards'), CONSTS, ['s9'], 'freed')
  only(o('the steer never names them', 'the steer asks them'), CONSTS, ['s9'], 'steer names')
  only(o("Schedule's Pre-flight still asks any decision its grade names", 'Schedule asks nothing'), CONSTS, ['s9'], 'pre-flight')
  only(o('`--tasks <row>[,<its waiting dependants>]`', '`--tasks <row>`'), CONSTS, ['s9'], 'dependants')
  only(o('never holds them', 'may hold them'), CONSTS, ['s9'], 'holds')
  only(o('copies verbatim', 'notes'), CONSTS, ['s9'], 'copies')
  only(o('removes exactly those entries', 'removes the section'), CONSTS, ['s9'], 'exactly')
  only(o('whatever schedule decided', 'once schedule queued it'), CONSTS, ['s9'], 'whatever')
  only(o('a task no schedule read', 'a task schedule left out'), CONSTS, ['s9'], 'no schedule read')
  // s8: stops.md, CONTEXT.md and the negative need.
  only(st('is read-only and never counted', 'is counted in `due`'), CONSTS, ['s8'], 'S1')
  only(st('holds is never marked', 'holds is marked'), CONSTS, ['s8'], 'never marked')
  only(st('it is in `freed[]`, never counted or acted on', 'it is a stop like any other'), CONSTS, ['s8'], 'rule 5 freed')
  only(st('schedules it with no second ask about the step', 'schedules it'), CONSTS, ['s8'], 'rule 5 no second ask')
  only(st('takes its step entries off the record', 'keeps its step entries'), CONSTS, ['s8'], 'rule 5 entries')
  only(cx('counted in `clearing`', 'counted in `his`'), CONSTS, ['s8'], 'clearing')
  only(cx('a child orient orient-all starts included', 'and no other'), CONSTS, ['s8'], 'child orient')
  only(cx('Pre-flight still asks', 'Pre-flight asks nothing of'), CONSTS, ['s8'], 'pre-flight still asks')
  only(o('and the steer never names them.', 'and the steer never names them, with no question.'), CONSTS, ['s8'], 'negative § 6')
  only(st('takes its step entries off the record.', 'takes its step entries off the record, with nothing put to him.'), CONSTS, ['s8'],
    'negative rule 5')
  only(cx('then takes its step entries off.', 'then takes its step entries off, with no question.'), CONSTS, ['s8'], 'negative context')
})
