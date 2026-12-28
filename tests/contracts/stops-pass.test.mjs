// The Stops pass clears what is not his (thread-skill-p71-4, ADR 0090 § p71-4): its rules live in one file,
// skills/repair/stops.md, its writers in reconcile-rollout.py and leg.py, and nothing here may drift apart.
//   s1  every runnable command stops.md names is one of its nine: unfinished-rollout.py `stops`, engine-snapshot.py
//       `resolve` and `move-held` (p72-13), reconcile-rollout.py's `stops-record`, `sign-ruling`, `defer`, `record-answer` and `hand-back`, and
//       leg.py `wait-on`; no other script, and no other verb of theirs in a code span;
//   s2  stops.md names none of the ways to reach him or to undo: PushNotification, ntfy, message_companion,
//       AskUserQuestion, show_board, create_thread, relay_session, hands_steps, --unsign, --withdraw, --overturn;
//   s3  STOPS_UNDO's keys are the `cleared` act enum less `began` (each undo's prefix and the two `signed` leaves are
//       read from the lines the acts write: tests/stops-pass.test.sh's closing sweep and T11);
//   s5  --unsign's checks, by source offset in _sign_unsign: the repeat read, the signature, the route, the held
//       reading, then gates_signed (the spent line);
//   s7  stops.md's inline Decided-for-you sentence, its parallel-cells sentence, S4's held-by-its-own-act sentence and
//       S2's `of: overturned` sentence;
//   s8  S4's five rules, in order, each with its writer, and rule 5's `felt-check` labels (p72-1);
//   s9  S0's never-list (a Felt check, a sign-in or a credential gate only by its named route, p72-1; no schedule run
//       but S6's, p72-4), its model line and the model's reason;
//   s10 repair's SKILL.md routes --stops to stops.md, and holds the overturn paragraph with its pause sentence;
//   s11 engine-snapshot.md's guard clause names the three exempt writers;
//   s12 ADR 0090's p71-4 section, its three Decided for you items and its three dated amendments;
//   s13 ADR 0075's and ADR 0071's dated lines;
//   s14 lockstep: the helper's refused sources equal OWNER_SOURCES, its refused kinds OWNER_KINDS plus spend;
//   s15 lockstep (p72-1): unfinished-rollout.py's ROUTES equal the keys of reconcile-rollout.py's STOPS_ROUTE_ACTS, and
//       stops.md's Routes block names each route;
//   s16 stops.md S1 says `due` also counts a handed-back row whose reading is unseen (p72-1);
//   s17 (p72-2) S0's never-list lifts a Webflow publish only when every change it names is settled on his record, and
//       rule 3's gate bullets say its refusal and the owner rule are one reading, which live publish it signs, and
//       what its Cleared for you line names (`settled`, `oldValue`).
//   s18 (p72-4) schedule's **Under the Stops pass.** paragraph asks nothing: the prompt line's form, the quoted place,
//       `stamp-start --stops` at `Stage: on`, S3's live-chain WARN and the serial drop; it names each question site,
//       numbers its answers 1 to 22 and pairs `--regenerate` only with never or without; § 1.2, the Don'ts start line,
//       the vault grammar's Writers and ADR 0076's dated line name it;
//   s19 (p72-4) stops.md's S6 sits between S5 and S7 and holds its rules (only what this pass wrote, never retried,
//       the `open` filter, a task he filed only reported (p83-1), no `no project` run, one run per project and place, one at a time, the pass's own model,
//       the serial drop); the opening paragraph, S0 Scope and S6 name S1a's moves (p72-13) as the one write Cleared
//       for you does not record; S6 records each item of a run, --begin before it, --finish or a refused left after it,
//       and S2 closes a cut run (p72-10); rule 1 takes a task once, past which only his words take it; ADR 0090 holds § p72-4 and a dated
//       amendment, and CLAUDE.md's window list names `rerouted`.
//   s20 (p72-5) a parallel cell takes rules 1, 2 and 4: stops.md's rules 1 and 4 name `defer --closure`, rule 2 names
//       a parallel rollout's set-aside and sends its only-waiting refusal straight to rule 5, the by-source table's
//       parallel rows hold those cells; ADR 0090 holds § p72-5 and its dated amendments; unfinished-rollout.py's
//       PARALLEL_DEFER_PROBE is the text of its own parallel_extras def (T18 of tests/stops-pass.test.sh runs the
//       probe's refusal).
//   s21 (p72-13) S1a sits between S1 and S2, in the order line too, and moves each `engines[]` row by `move-held`: one
//       at a time, a refusal printed and left for the next pass, a call its tool cut off read by `stops`; S1 names
//       `engines[]` and its share of `due`, S0's command 9 the verb, and S7's last line counts the moves and refusals.
//   s22 (p72-9) route `felt` leaves a check an agent can make only in a browser session, or with a key already on this
//       Mac, to a task: stops.md's Routes block names `--act tasked`, what is still his and which open task may be named,
//       and S6 takes the waits a `tasked` this pass wrote names (tests/stops-routes.test.sh's R5 runs the act itself).
// No s4 or s6: the fence classes sign-ruling refuses and the Decided-for-you refusals are run, one refusal per class,
// by tests/stops-pass.test.sh's T2. One pure check(files) returns the sorted failed rules: the real tree gives [], and each control mutates one string in
// memory and must fail exactly its rule. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, read } from '../lib/contract-text.mjs'

const PATHS = {
  stops: 'skills/repair/stops.md',
  repair: 'skills/repair/SKILL.md',
  snap: 'skills/_shared/engine-snapshot.md',
  rr: 'skills/execute/scripts/reconcile-rollout.py',
  leg: 'skills/execute/scripts/leg.py',
  ur: 'skills/_shared/scripts/unfinished-rollout.py',
  record: 'skills/_shared/scripts/run_record.py',
  adr0090: 'docs/adr/0090-a-stuck-chain-starts-again-when-what-it-waited-on-clears.md',
  adr0075: 'docs/adr/0075-a-rollout-waits-and-never-notifies.md',
  adr0071: 'docs/adr/0071-the-backlog-orient-runs-without-him.md',
  schedule: 'skills/schedule/SKILL.md',
  grammar: 'skills/_shared/vault-grammar.md',
  adr0076: 'docs/adr/0076-ready-chains-wait-on-one-waiting-list.md',
  claude: 'CLAUDE.md',
}
const RULES = ['s1', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18', 's19', 's2', 's20', 's21', 's22', 's3', 's5',
  's7', 's8', 's9']

const ALLOWED = new Set(['unfinished-rollout.py stops', 'engine-snapshot.py resolve', 'engine-snapshot.py move-held',
  'reconcile-rollout.py stops-record',
  'reconcile-rollout.py sign-ruling', 'reconcile-rollout.py defer', 'reconcile-rollout.py record-answer',
  'reconcile-rollout.py hand-back', 'leg.py wait-on'])
const FORBIDDEN = ['PushNotification', 'ntfy', 'message_companion', 'AskUserQuestion', 'show_board', 'create_thread',
  'relay_session', 'hands_steps', '--unsign', '--withdraw', '--overturn']
// tests/contracts/approved-queue.test.mjs's PLAIN_ASK, copied word for word: a plain-text ask.
const PLAIN_ASK = /(?<!\b(?:had|used) to )\b(?:and ask|ask (?:which|him|lachy|the user|in plain text|once)|asks? lachy for|confirm with the user|offer to create)\b/i
// p72-4: the question sites schedule's **Under the Stops pass.** answers, and its prompt line's form
const SITES = ["§ 0's clone question", "§ 0's misfits", "§ 0's unfinished-rollout check", '§ 1.2', '§ 1.5', 'Step 2.5',
  'Step 2.9', '§ 3.5', '§ 3.6', 'Step 5', 'Step 8', 'S3.7', 'S7']
const LINE_FORM = "`Under the Stops pass: owed [[<home>]] <key> place '<place>'; wait [[<on>]] for [[<row>]] of [[<rollout>]]; …; Stage: on`"

// A top-level Python def's body: from its `def name(` line to the next column-0 line that is not blank or a comment.
function body(src, name) {
  const lines = (src ?? '').split('\n')
  const i = lines.findIndex((l) => l.startsWith(`def ${name}(`))
  if (i < 0) return null
  let j = i + 1
  while (j < lines.length && (lines[j] === '' || /^[\s#]/.test(lines[j]) || /^\)/.test(lines[j]))) j++
  return lines.slice(i, j).join('\n')
}
// The paragraph (split on blank lines) that starts with `head`, or null.
const paraOf = (text, head) => (text ?? '').split(/\n\s*\n/).find((p) => p.startsWith(head)) ?? null
// The lines from the first one matching `start` to the next one matching `stop` (exclusive), or null.
function span(text, start, stop) {
  const lines = (text ?? '').split('\n')
  const i = lines.findIndex((l) => start.test(l))
  if (i < 0) return null
  const j = lines.findIndex((l, k) => k > i && stop.test(l))
  return lines.slice(i, j < 0 ? undefined : j).join('\n')
}
// A module-level tuple of string literals, e.g. NAME = ("a", "b"), or null.
function tuple(src, name) {
  const m = (src ?? '').match(new RegExp(`^${name} = \\(([^)]*)\\)`, 'm'))
  return m ? [...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]) : null
}
// A module-level dict's string keys, NAME = {"a": ..., "b": ...} over any number of lines, or null.
function dictKeys(src, name) {
  const m = (src ?? '').match(new RegExp(`^${name} = \\{([\\s\\S]*?)\\}\\n`, 'm'))
  return m ? [...m[1].matchAll(/"([a-z-]+)": \(/g)].map((x) => x[1]) : null
}
// STOPS_UNDO's acts: its top-level keys, read from the dict's source lines, or null.
function undoActs(src) {
  const lines = (src ?? '').split('\n')
  const i = lines.findIndex((l) => l.startsWith('STOPS_UNDO = {'))
  if (i < 0) return null
  const out = []
  for (const l of lines.slice(i + 1)) {
    if (l.startsWith('}')) break
    const m = l.match(/^ {4}"([a-z-]+)": /)
    if (m) out.push(m[1])
  }
  return out
}

function check(F) {
  const out = new Set()
  const has = (rule, text, phrases) => {
    if (text == null) { out.add(rule); return }
    for (const p of phrases) if (!collapse(text).includes(p)) out.add(rule)
  }
  const stops = F.stops ?? ''

  // s1: every `<script>.py <verb>` names an allowed pair, and no code span starts with another verb of those scripts
  for (const m of collapse(stops).matchAll(/([A-Za-z_][\w-]*)\.py\b(?: ([a-z][a-z-]*))?/g)) {
    if (!ALLOWED.has(`${m[1]}.py ${m[2] ?? ''}`)) out.add('s1')
  }
  const verbs = (src, re) => [...(src ?? '').matchAll(re)].map((x) => x[1])
  const own = [...verbs(F.rr, /add_parser\(\s*"([a-z][a-z-]*)"/g), ...verbs(F.ur, /add_parser\(\s*"([a-z][a-z-]*)"/g),
    ...verbs((F.leg ?? '').match(/^VERBS = \{[^}]*\}/m)?.[0], /"([a-z][a-z-]*)":/g)]
  const allowedVerbs = new Set([...ALLOWED].map((p) => p.split(' ')[1]))
  for (const m of collapse(stops).matchAll(/`([a-z][a-z-]*) --[a-z]/g)) {
    if (own.includes(m[1]) && !allowedVerbs.has(m[1])) out.add('s1')
  }

  // s2
  for (const w of FORBIDDEN) if (stops.includes(w)) out.add('s2')

  // s3
  const acts = tuple(F.record, 'CLEARED_ACTS')
  const undo = undoActs(F.rr)
  if (!acts || !undo ||
    JSON.stringify([...undo].sort()) !== JSON.stringify(acts.filter((a) => a !== 'began').sort())) out.add('s3')

  // s5
  const un = body(F.rr, '_sign_unsign')
  const at = ['_stops_repeat(', 'nothing the Stops pass signed on', 'was signed at Integration', 'U.held_of(',
    'signature is spent'].map((x) => (un ?? '').indexOf(x))
  if (at.some((x) => x < 0) || at.some((x, k) => k > 0 && x <= at[k - 1])) out.add('s5')

  // s7
  has('s7', stops, [
    '**Decided for you is never his ruling.** An inline Decided-for-you paragraph',
    'is a call an agent made for him, never his ruling: it is never quoted as one.',
    '**Parallel cells.** In a parallel rollout rules 1 to 4 reach a parallel cell too (p72-5',
    "After the pass signs a gate or hands back an answer in a parallel rollout, that rollout's other stops read `held: lead working` for the rest of this pass",
    'A row of `of: overturned` is his undo, cut between its note write and its line: `--finish` records it with his words from its `began`, and the pass never runs the undo itself.',
  ])

  // s8: the five rules in order, each with its writer
  const rules = [
    ['1. **Its work cannot run where it was put**', '--begin --act rerouted'],
    ['2. **It waits on other work.**', 'leg.py wait-on --rollout'],
    ['3. **A ruling of his already answers it.**', 'sign-ruling --task'],
    ['4. **It is obsolete**', 'stops-record --begin --act parked'],
    ['5. **None of these.**', 'stops-record --act his'],
  ]
  const flat = collapse(stops)
  const pos = rules.map(([head]) => flat.indexOf(head))
  if (pos.some((x) => x < 0) || pos.some((x, k) => k > 0 && x <= pos[k - 1])) out.add('s8')
  else {
    rules.forEach(([, writer], k) => {
      const part = flat.slice(pos[k], k + 1 < pos.length ? pos[k + 1] : flat.indexOf('| Source |'))
      if (!part.includes(writer)) out.add('s8')
      if (k === 4 && !part.includes('`felt-check`: `Leave it open`, `Passed`, `Failed` (p72-1)')) out.add('s8')
    })
  }

  // s9
  has('s9', stops, [
    '**Never.** The pass acts on a Felt check, a sign-in or a credential gate only by its named route',
    "it never acts on one that carries no `route`, a merge setting, a spend, an `unclosed` chain, a carried fix's Felt check or a check of feel or look",
    'It never writes a `## Launch`.',
    'a gate a rollback cannot undo (a `cannot_undo` class), a gate that Upkeep\'s fence or `live_publish_systems` refuses',
    "It never edits a note by hand, sends a notification, raises a Call, starts a schedule run but S6's (schedule's **Under the Stops pass.**), asks a question or runs an undo",
    '**The model.** The pass runs on Fable at `high` while `python3 ~/repos/tools/chorus/scripts/stage/fable-switch` prints `on` (Chorus ADR 0137), else on Opus at `high`, a failed command included; on a Login whose Fable allowance is spent it runs on Opus, logged, never a stop.',
    'It is not a scheduled scan that stays on Opus: each stop takes a judgement no script makes',
  ])

  // s10
  has('s10', F.repair, [
    '/thread:repair --stops # the Stops pass',
    '**Under `--stops`.** `/thread:repair --stops` names no rollout',
    '`${CLAUDE_PLUGIN_ROOT}/skills/repair/stops.md` holds its only copy of the rules',
    '**Overturning a Cleared-for-you line (p71-4).** On Lachy\'s word only',
    'A value that starts `none:` is never run',
    '`sign-ruling --unsign` runs under his own stamped pause or a sign-off pause',
    'it never runs under a drain, a catch-up or a hand-over, and refuses them with its own line',
  ])

  // s11
  has('s11', F.snap, [
    "and the Stops pass's `stops-record` and `sign-ruling`",
    '`leg.py` but `status` and `wait-on`',
    "The Stops pass's three writers (p71-4, ADR 0090 § p71-4; `skills/repair/stops.md`) run from the live root on every rollout",
  ])

  // s12
  const adr = F.adr0090 ?? ''
  const sec = adr.includes('\n## p71-4: the Stops pass clears what is not his\n')
    ? adr.slice(adr.indexOf('\n## p71-4: the Stops pass clears what is not his\n')) : null
  has('s12', sec, [
    '**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):',
    "1. The pass signs no gate that Upkeep's fence or `live_publish_systems` refuses",
    '2. In a parallel rollout `--unsign` waits until the lead is gone',
    '3. A signature made at Integration has no undo verb',
  ])
  if (adr.split('*Amended 2026-12-16 (p71-4):*').length !== 4) out.add('s12')

  // s13
  const line = (text, head) => (text ?? '').split('\n').some((l) => l.startsWith(head))
  if (!line(F.adr0075, '*(Amended by ADR 0090, 2026-12-16, p71-4: the Stops pass (`/thread:repair --stops`) never notifies') ||
    !(F.adr0071 ?? '').includes('*(Amended by ADR 0090, 2026-12-16, p71-4: a third origin, `parked-by: stops-pass <date>`')) {
    out.add('s13')
  }

  // s14
  const rs = tuple(F.rr, 'STOPS_REFUSED_SOURCES')
  const rk = tuple(F.rr, 'STOPS_REFUSED_KINDS')
  const os = tuple(F.ur, 'OWNER_SOURCES')
  const ok = tuple(F.ur, 'OWNER_KINDS')
  if (!rs || !rk || !os || !ok || JSON.stringify([...rs].sort()) !== JSON.stringify([...os].sort()) ||
    JSON.stringify([...rk].sort()) !== JSON.stringify([...ok, 'spend'].sort())) out.add('s14')

  // s15
  const routes = tuple(F.ur, 'ROUTES')
  const routeActs = dictKeys(F.rr, 'STOPS_ROUTE_ACTS')
  const block = flat.includes('**Routes** (p72-1') ? flat.slice(flat.indexOf('**Routes** (p72-1'), flat.indexOf('1. **Its work cannot run')) : null
  if (!routes || !routeActs || !block || JSON.stringify([...routes].sort()) !== JSON.stringify([...routeActs].sort()) ||
    routes.some((r) => !block.includes(`- **\`${r}\`**:`))) out.add('s15')

  // s16
  has('s16', stops, ['`due` also counts a handed-back row whose reading is unseen (its `unseen` true), so a pass runs to record it.'])

  // s17 (p72-2)
  has('s17', stops, [
    "a gate that Upkeep's fence or `live_publish_systems` refuses, unless every change the publish names is settled on his record (p72-2), or a stop on a paused rollout",
    'Its refusal and the owner rule are one reading (p72-2): a gate it refuses is his already, and so is every other gate of that task',
    'A Webflow publish of one publish verb, every change of which is settled on his record (p72-2), is the one live publish it signs',
    'quoting his ruling "Publish, and stop asking for these" from how-lachy-decides.md',
    "Its Cleared for you line names each change's record (`settled`) and its way back (`oldValue`",
  ])

  // s18 (p72-4): schedule's **Under the Stops pass.** asks nothing, and the lists that name the ask-nothing callers name it
  const usp = paraOf(F.schedule, '**Under the Stops pass.**')
  has('s18', usp, ['so the run asks nothing', LINE_FORM, "each `'` inside written `'\\''`",
    'a `;` inside the quotes belongs to the place', '`stamp-start --stops`', '`Stage: on`',
    "S3's `is this project's live chain` WARN: the run goes on", 'so most rerouted chain members leave here', ...SITES])
  const nums = (usp ?? '').split('\n').filter((l) => /^\d+\. /.test(l)).map((l) => Number(l.split('.')[0]))
  if (JSON.stringify(nums) !== JSON.stringify(Array.from({ length: 22 }, (_, k) => k + 1))) out.add('s18')
  if ((usp ?? '').includes('AskUserQuestion') || PLAIN_ASK.test(collapse(usp ?? ''))) out.add('s18')
  if ((usp ?? '').split('\n').some((l) => l.includes('--regenerate') && !/\bnever\b|\bwithout\b/.test(l))) out.add('s18')
  has('s18', span(F.schedule, /^### 1\.2\. /, /^#{1,3} /), ['under the chain, under the Stops pass, under the Backlog orient'])
  const donts = (F.schedule ?? '').split('\n').find((l) => l.startsWith('- Never write `start: unattended` except')) ?? null
  has('s18', donts, ["or as step 8's `stamp-start --stops` under the Stops pass (§ 0's **Under the Stops pass.**)",
    "or its `stamp-start --stops` under the Stops pass when its line reads `Stage: on`"])
  has('s18', span(span(F.grammar, /^## Rollout start stamp/, /^## /), /^- \*\*Writers\*\*/, /^- \*\*/),
    ['`reconcile-rollout.py stamp-start --stops`'])
  has('s18', paraOf(F.adr0076, '*(Amended by ADR 0090, 2026-12-20, p72-4:'), ['`reconcile-rollout.py stamp-start --stops`'])

  // s19 (p72-4): stops.md's S6, its one-write sentences and its record (p72-10), rule 1's once, ADR 0090 § p72-4 and CLAUDE.md's window list
  const heads = ['## S5. ', '## S6. Schedule what waits for schedule\n', '## S7. The last line\n'].map((h) => stops.indexOf(`\n${h}`))
  if (heads.some((x) => x < 0) || heads.some((x, k) => k > 0 && x <= heads[k - 1])) out.add('s19')
  has('s19', span(stops, /^## S6\. Schedule what waits for schedule$/, /^## /), ['`owed[]`', '`unbuilt[]`', '`project`',
    '`place`', "`'\\''`", 'a `;` inside the quotes belongs to the place', '`Under the Stops pass:', '`Stage: on`',
    'one run per project and place', 'one at a time', 'S6 takes only a wait whose `why` reads `open`',
    'and so is one on a task he filed himself, whose `why` reads `you filed it, so it waits until you pick this project up`',
    'An item whose `project` reads `no project` gets no run', "Each fork runs on the pass's own model",
    'S6 takes only what this pass wrote', 'An older item is never retried',
    'so most rerouted chain members are dropped before S5', "S1a's moves are the one write Cleared for you does not record.",
    '*Before the run*, for each of its items: `stops-record --begin --act scheduled --key <key> --home <home>',
    'for each of its items: `stops-record --finish --key <key> --home <home>`',
    '*An item nothing placed* (the run stopped, or the item left it), its `--finish` refused: `stops-record --act left --key <key> --home <home> --refused'])
  has('s19', stops, [   // S2's sentence
    'Its `stands` is false once a task of it was placed, even when the rollout it went into has since landed it, closed and been filed in Archive, so `--finish` closes it',
    'One whose `stands` is true placed nothing, and it is never left open: `stops-record --act left'])
  has('s19', paraOf(stops, 'Repair\'s mode that clears the stops'), ["S1a's engine moves are the one write it does not record there"])
  has('s19', span(stops, /^- \*\*Scope\.\*\*/, /^- \*\*/), ["nothing else of the pass's reaches a note but what S6's runs write, each run's items recorded as `scheduled` pairs (p72-10), and S1a's moves, the one write Cleared for you does not record"])
  const r1 = flat.includes('1. **Its work cannot run') ? flat.slice(flat.indexOf('1. **Its work cannot run'), flat.indexOf('2. **It waits on other work.**')) : null
  has('s19', r1, ['Rule 1 takes a task once (p72-4)', 'his words, never the reading, take it once more'])
  if (!(F.adr0090 ?? '').includes('\n## p72-4: schedule runs under the Stops pass\n')) out.add('s19')
  has('s19', F.adr0090, ['*Amended 2026-12-20 (p72-4):*'])
  has('s19', F.claude, ['`rerouted` (p72-4'])

  // s20 (p72-5): the parallel cells' writers, the table's parallel rows, ADR 0090 § p72-5 and the probe
  // (each rule's span, read only while s8 holds the five rules in order: s8 alone fails a swap of them)
  const part = (from, to) => (out.has('s8') ? '' : flat.includes(from) && flat.includes(to) ? flat.slice(flat.indexOf(from), flat.indexOf(to)) : null)
  const hasIn = (text, phrases) => { if (text !== '') has('s20', text, phrases) }
  hasIn(part('1. **Its work cannot run', '2. **It waits on other work.**'), ["A chain's or a parallel rollout's set-aside",
    'in a parallel rollout `defer --closure --tasks <its tasks> --rollout <its rollout>` (p72-5)',
    'A refused `defer --closure`', 'is recorded `left --refused` (S5)'])
  hasIn(part('2. **It waits on other work.**', '3. **A ruling of his already answers it.**'), [
    "or a parallel rollout's `blocked` task set aside at its run with no PR (p72-5)",
    '`wait-on` refuses a wait that would leave its rollout only waiting',
    'that refusal goes straight to rule 5, never `left`, its pick `Leave it set aside: …` naming f',
    'Its other refusals, a PR and Integration included, follow S5.'])
  hasIn(part('4. **It is obsolete**', '5. **None of these.**'), ["or a parallel rollout's set-aside or gate (p72-5), with no `dependants`",
    '(in a parallel rollout `defer --closure --tasks <t> --rollout <rollout>`'])
  const row = (head) => (stops.split('\n').find((l) => l.startsWith(head)) ?? null)
  has('s20', row('| a parallel `gate` |'), ['| — | — | `sign-ruling` | `--begin`, `defer --closure`, `--finish` (parks), no dependants |'])
  has('s20', row('| a parallel `set-aside` |'), ['| `--begin`, `defer --closure` the closure, `--finish` | `wait-on`, refused when it would leave its rollout only waiting | the answer path | `--begin`, `defer --closure`, `--finish` (parks), no dependants |'])
  const p725 = adr.includes('\n## p72-5: the Stops pass defers and waits in a parallel rollout\n')
    ? adr.slice(adr.indexOf('\n## p72-5: the Stops pass defers and waits in a parallel rollout\n')) : null
  has('s20', p725, ['**d1. The parallel defer.**', '**d4. The parallel wait.**', '**d5. Only waits.**',
    '6. A wait that would leave its rollout only waiting is refused (d5).'])
  if (adr.split('*Amended 2026-12-20 (p72-5):*').length !== 3) out.add('s20')
  if (!/^PARALLEL_DEFER_PROBE = "def parallel_extras\("/m.test(F.ur ?? '') || !/^def parallel_extras\(/m.test(F.ur ?? '')) {
    out.add('s20')
  }

  // s21 (p72-13): the held move's step, its list, its command and its count
  const at21 = ['## S1. Read the list\n', '## S1a. Move an old engine\n', '## S2. Close what a cut left open\n'].map((h) => stops.indexOf(`\n${h}`))
  if (at21.some((x) => x < 0) || at21.some((x, k) => k > 0 && x <= at21[k - 1])) out.add('s21')
  has('s21', paraOf(stops, '**The order.**'), ['S0 → S1 → S1a → S2 →'])
  has('s21', span(stops, /^- \*\*The nine commands\.\*\*/, /^- \*\*The model\.\*\*/), [
    '9. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py move-held --rollout <note>` (S1a).',
    'Commands 1 to 5 and 9 run from this plugin root'])
  has('s21', span(stops, /^## S1\. Read the list$/, /^## /), ['`engines[]` (p72-13: each serial chain still read by an older engine\'s rule',
    'It counts every `engines[]` row too, so a pass runs to move it.'])
  has('s21', span(stops, /^## S1a\. Move an old engine$/, /^## /), ['For each `engines[]` row, one at a time:',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py move-held --rollout <its rollout note>`',
    '`timeout: 600000`', 'The row is left for the next pass: never marked his, never tried twice in one pass',
    'A chain gone from `engines[]` moved; one still in it is counted refused.', 'Then run `stops` again: S2 to S5 read that list.'])
  has('s21', span(stops, /^## S7\. The last line$/, /^## /), ['<l> left; <e> engines: <m> moved, <r> refused; <s> schedule runs:',
    'one that printed `changed: false` included'])

  // s22 (p72-9): a check only an agent's browser or key can make waits on its task, and S6 schedules that task
  has('s22', block, ['*An agent can make it, but only in a browser session or with a key already on this Mac* (p72-9). `stops-record --act tasked',
    'it is the system\'s while the task is open, and his once the task has ended with the check still open',
    'Name only an open task an agent can finish unattended that already makes this check, never a sitting or a conversation-gated task; otherwise file its own.',
    '*Anything else is his*, rule 5 on this pass: a reading that fails it (no fix is filed), a key that is not on this Mac or a read that needs his sign-in, and a check any part of which is how something feels or looks.'])
  has('s22', span(stops, /^- \*\*What it takes\.\*\*/, /^- \*\*/), [
    'each `unbuilt[]` wait whose `row` and `on` are a `tasked` this pass wrote, or one S2 finished (p72-9)'])

  return [...out].sort()
}

const REAL = Object.fromEntries(Object.entries(PATHS).map(([k, p]) => [k, read(p)]))

// A copy of the real files with `from` swapped for `to` in file `k`; the swap must change something.
function swap(k, from, to) {
  assert.ok(REAL[k].includes(from), `control setup: ${k} holds no ${from.slice(0, 60)}`)
  return { ...REAL, [k]: REAL[k].replace(from, to) }
}
// A copy with two marked spans of `k` swapped in place (the first occurrence of each).
function exchange(k, a, b) {
  const s = REAL[k]
  const i = s.indexOf(a); const j = s.indexOf(b)
  assert.ok(i >= 0 && j > i, `control setup: ${k} holds ${a.slice(0, 40)} before ${b.slice(0, 40)}`)
  return { ...REAL, [k]: s.slice(0, i) + b + s.slice(i + a.length, j) + a + s.slice(j + b.length) }
}
// A copy with `from` swapped for `to` in file `k`, at its first occurrence after `anchor` (the paragraph it belongs to).
function swapIn(k, anchor, from, to) {
  const s = REAL[k]
  const a = s.indexOf(anchor)
  const i = a < 0 ? -1 : s.indexOf(from, a)
  assert.ok(i >= 0, `control setup: ${k} holds no ${from.slice(0, 60)} after ${anchor.slice(0, 40)}`)
  return { ...REAL, [k]: s.slice(0, i) + to + s.slice(i + from.length) }
}
const only = (files, rules, why) => assert.deepEqual(check(files), rules, why)

test('the real tree keeps every rule', () => {
  assert.deepEqual(check(REAL), [])
})

const USP = '\n**Under the Stops pass.** A run'   // the paragraph itself: § Scope names it first
const S6 = '## S6. Schedule what waits for schedule'

test('controls: each mutation fails exactly its rule, and every rule has one', () => {
  const unsign = body(REAL.rr, '_sign_unsign')
  const route = unsign.slice(unsign.indexOf('    # (2) the route'), unsign.indexOf('    # (3) the held reading'))
  const held = unsign.slice(unsign.indexOf('    # (3) the held reading'), unsign.indexOf('    # (4) the key'))
  const spent = unsign.slice(unsign.indexOf('    # (4) the key'), unsign.indexOf('    acts = '))
  const controls = [
    ['s1', 'another verb run', swap('stops', '`stops-record --act left --key <key> --home <home> --held`',
      '`approve-gates --tasks <home>` then `stops-record --act left --key <key> --home <home> --held`')],
    ['s1', 'another script', swap('stops', 'engine-snapshot.py resolve --rollout <the stop', 'engine-snapshot.py guard --rollout <the stop')],
    ['s2', 'a notification', swap('stops', 'asks nothing. Chorus', 'asks nothing, and sends a PushNotification. Chorus')],
    ['s3', 'an act with no undo', swap('rr', '    "left": "none: nothing was changed",\n', '')],
    ['s5', 'route and held swapped', { ...REAL, rr: REAL.rr.replace(route + held, held + route) }],
    ['s5', 'held and gates_signed swapped', { ...REAL, rr: REAL.rr.replace(held + spent, spent + held) }],
    ['s7', 'the parallel cells sentence', swap('stops', '**Parallel cells.** In a parallel rollout rules 1 to 4 reach a parallel cell too (p72-5', '**Parallel cells.** In a parallel rollout the pass clears only by rule 3 (p72-5')],
    ['s7', "S2's overturned sentence", swap('stops', 'and the pass never runs the undo', 'and the pass may run the undo')],
    ['s8', 'rules 2 and 3 swapped', exchange('stops', '2. **It waits on other work.**', '3. **A ruling of his already answers it.**')],
    ['s8', "rule 5's felt-check labels", swap('stops', '`Leave it open`, `Passed`, `Failed` (p72-1);', '`Leave it open`, `Passed` (p72-1);')],
    ['s9', 'the model reason', swap('stops', 'scheduled scan that stays on Opus', 'scheduled scan')],
    ['s9', 'the old never-sentence put back', swap('stops', "starts a\n  schedule run but S6's (schedule's **Under the Stops pass.**), asks", 'starts a\n  schedule run, asks')],
    ['s9', 'a Felt check by any route', swap('stops', 'a credential gate only by its named route', 'a credential gate by any means')],
    ['s10', 'the routing', swap('repair', '**Under `--stops`.**', '**Under stops.**')],
    ['s10', 'the pause sentence', swap('repair', 'under a drain, a catch-up or a hand-over, and refuses them', 'under a drain, and refuses it')],
    ['s11', 'the clause', swap('snap', "Stops pass's `stops-record` and `sign-ruling` (and", "Stops pass's `stops-record` (and")],
    ['s12', 'a Decided for you item', swap('adr0090', '3. A signature made at Integration has no undo verb', '3. A signature made at Integration is undone')],
    ['s12', 'an amendment', swap('adr0090', '*Amended 2026-12-16 (p71-4):* the Stops pass schedules nothing', '*Amended (p71-4):* the Stops pass schedules nothing')],
    ['s13', "ADR 0075's line", swap('adr0075', '*(Amended by ADR 0090, 2026-12-16, p71-4: the Stops pass', '*(Amended by ADR 0090, p71-4: the Stops pass')],
    ['s13', "ADR 0071's line", swap('adr0071', 'a third origin, `parked-by: stops-pass <date>`', 'a third origin')],
    ['s14', 'spend dropped', swap('rr', 'STOPS_REFUSED_KINDS = ("sign-in", "credential", "spend")', 'STOPS_REFUSED_KINDS = ("sign-in", "credential")')],
    ['s14', 'an owner source added', swap('ur', 'OWNER_SOURCES = ("felt-check", "merge-setting", "unclosed")', 'OWNER_SOURCES = ("felt-check", "merge-setting", "unclosed", "hold")')],
    ['s15', 'a route with no acts', swap('ur', 'ROUTES = ("sign-in", "precedent", "read-only", "felt")', 'ROUTES = ("sign-in", "precedent", "read-only", "felt", "upkeep")')],
    ['s15', 'a route stops.md never names', swap('stops', '- **`precedent`**:', '- **precedent**:')],
    ['s16', "S1's unseen sentence", swap('stops', '`due` also counts a handed-back row whose reading is unseen', '`due` counts a handed-back row')],
    ['s17', 'a live publish lifted with no settled clause', swap('stops', ', unless every change the publish names is settled on his record (p72-2)', '')],
    ['s17', 'two readings', swap('stops', 'Its refusal and the owner rule are one reading', 'Its refusal and the owner rule are two readings')],
    ['s18', 'a plain ask', swapIn('schedule', USP, 'so the run asks nothing.', 'so the run asks nothing, and ask him which place.')],
    ['s18', 'an answer number skipped', swapIn('schedule', USP, '\n13. ', '\n14. ')],
    ['s18', 'the quoted place', swapIn('schedule', USP, 'a `;` inside the quotes belongs to the', 'a `;` inside the quotes ends the item of the')],
    ['s18', "S3's live-chain WARN", swapIn('schedule', USP, "S3's `is this project's live chain` WARN: the run goes on", "S3's `is this project's live chain` WARN: the run stops")],
    ['s18', 'the serial drop', swapIn('schedule', USP, 'so most rerouted chain members leave here', 'so each member is placed')],
    ['s19', 'S5 and S6 exchanged', exchange('stops', '## S5. Held, refused, overturned', '## S6. Schedule what waits for schedule')],
    ['s19', 'the opening one-write sentence', swap('stops', 'are the one\nwrite it does not record there', 'are one\nwrite it records there')],
    ['s19', "Scope's one write", swap('stops', "each run's items recorded as `scheduled` pairs (p72-10), and S1a's moves, the one write", "and S1a's moves, the two writes")],
    ['s19', "S6's one write", swapIn('stops', S6, "S1a's moves are the one write", "S6's runs and S1a's moves are the two writes")],
    ['s19', 'a run begun with no record', swapIn('stops', S6, '--begin --act scheduled --key', '--act scheduled --key')],
    ['s19', 'a run never closed', swapIn('stops', S6, '`stops-record\n    --finish --key', '`stops-record\n    --begin --key')],
    ['s19', 'an item nothing placed left open', swapIn('stops', S6, '`stops-record --act left\n    --key', '`stops-record --act his\n    --key')],
    ['s19', "S2's cut run left open", swapIn('stops', '## S2. Close what a cut left open', 'and it is never left open', 'and it is left open')],
    ['s19', "S2's cut run that landed read as nothing placed", swapIn('stops', '## S2. Close what a cut left open', 'is false once a task of it was placed', 'is false while its rollout is live')],
    ['s19', 'rule 1 any number of times', swapIn('stops', '1. **Its work cannot run', 'Rule 1 takes a task once', 'Rule 1 takes a task again')],
    ['s19', 'the reading takes it again', swapIn('stops', '1. **Its work cannot run', 'never the reading, take it once more', 'and the reading, take it once more')],
    ['s19', 'every wait', swapIn('stops', S6, 'S6 takes only a wait whose `why` reads `open`', 'S6 takes every wait')],
    ['s19', 'a wait on a task he filed', swapIn('stops', S6, 'and so is one on a task he filed himself', 'save one on a task he filed himself')],
    ['s19', 'a no-project run', swapIn('stops', S6, 'An item whose `project` reads `no project` gets no run', 'An item whose `project` reads `no project` gets a run')],
    ['s19', 'every item, every pass', swapIn('stops', S6, 'S6 takes only what this pass wrote', 'S6 takes every item')],
    ['s19', 'the serial drop', swapIn('stops', S6, 'so most rerouted chain members are dropped before S5', 'so rerouted chain members are placed')],
    ["s19", "CLAUDE.md's rerouted", swap('claude', '`rerouted` (p72-4', '`rerouted` (p72-x')],
    ['s20', "rule 1's chain-only defer", swapIn('stops', '1. **Its work cannot run', 'in a parallel rollout `defer --closure --tasks <its tasks>', 'in a parallel rollout `defer --tasks <its tasks>')],
    ['s20', "rule 2's refusal left", swapIn('stops', '2. **It waits on other work.**', 'goes straight to rule 5, never `left`', 'is recorded `left`')],
    ['s20', 'the parallel gate row', swap('stops', '| a parallel `gate` | — | — | `sign-ruling` | `--begin`, `defer --closure`, `--finish` (parks), no dependants |', '| a parallel `gate` | — | — | `sign-ruling` | — |')],
    ['s20', 'an amendment dropped', swap('adr0090', '*Amended 2026-12-20 (p72-5):* they are', 'They are')],
    ['s20', 'the probe off its def', swap('ur', 'PARALLEL_DEFER_PROBE = "def parallel_extras("', 'PARALLEL_DEFER_PROBE = "def parallel_extra("')],
    ['s21', 'S1a after S2', exchange('stops', '## S1a. Move an old engine\n', '## S2. Close what a cut left open\n')],
    ['s21', 'the order line', swap('stops', 'S1 → S1a → S2', 'S1 → S2')],
    ['s21', 'command 9 from the old root', swap('stops', 'Commands 1 to 5 and 9 run from this', 'Commands 1 to 5 run from this')],
    ['s21', "S1's list", swap('stops', '`engines[]` (p72-13: each serial chain', '`engines[]` (each chain')],
    ['s21', "S1's due", swap('stops', 'It counts every `engines[]` row too', 'It counts no `engines[]` row')],
    ['s21', 'a refused move marked his', swap('stops', 'never marked his, never tried twice in', 'marked his, never tried twice in')],
    ['s21', "S7's moves uncounted", swap('stops', '; <e> engines:\n<m> moved, <r> refused', '')],
    ['s22', 'a sitting may be named', swap('stops', ', never a sitting or a\n    conversation-gated task', '')],
    ['s22', 'S6 leaves the check tasks', swapIn('stops', S6, '; and each `unbuilt[]` wait whose `row` and `on` are a\n  `tasked` this pass wrote, or one S2 finished (p72-9): its `--home`, and the task it printed after `->`', '')],
    ['s22', 'a browser check his again', swap('stops', '*Anything else is his*, rule 5 on this pass: a reading', '*Anything else is his*, rule 5 on this pass: a check that needs a browser session, a reading')],
  ]
  for (const [rule, why, files] of controls) only(files, [rule], `${rule}: ${why}`)
  assert.deepEqual([...new Set(controls.map(([r]) => r))].sort(), RULES, 'every rule has a control')
})
