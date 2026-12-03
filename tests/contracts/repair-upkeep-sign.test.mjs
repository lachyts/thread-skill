// Repair takes Upkeep's signature on a reversible sign-off (thread-skill-p60-2, ADR 0034's 2026-12-04 amendment; Chorus
// ADR 0052 § Amended 2026-11-24). Chorus's Upkeep answers repair's sign-off question `Sign off` for Lachy at its door,
// and only once repair's SKILL.md carries the contract mark and the question comes in its fixed shape: Chorus reads
// the mark as a substring of the file (signoffs.accepts) and passes to Lachy any Ask with one question off the shape
// (signoffs.match). The constants are Chorus's own, copied by value from src/stage/signoffs.py and src/stage/halts.py
// at ab99ba63, so a drift on either side is read here:
//   u1  the mark: exactly one line of repair's SKILL.md is SIGN_MARK, alone in a fence of its own;
//   u2  **The sign-off question.**: one AskUserQuestion question per gate-pending task, header SIGN_HEADER and no
//       many-pick, its words the Owner tag and SIGN_QUESTION, then each pending gate on a `- ` line and nothing else,
//       SIGN_LABEL first and no other so labelled, the Framing in the options, and an Ask holding sign-off questions
//       alone (at most four, across several Asks; a block, dependants or needs-you question in an Ask of its own);
//   u3  **On its answer.**: approve-gates on `Sign off`, with `--upkeep-note` on a note that starts with SIGN_NOTE's
//       head, never under a pause but the sign-off pause, a declined gate deferred or left;
//   u4  **Under Upkeep's sign Prompt.**: a Prompt led by SIGN_HEAD signs nothing, approve-gates only on a task's own
//       `Sign off`, never from the Prompt's words, and the reinstate in the same Turn under the sign-off pause alone;
//   u5  repair's other sign-off sites point at *The sign-off question*: § 1's sign-off pause and § 7 (b)'s gate (both
//       with `--upkeep-note`), the Live queue, § 2's gate row and the needs-you step 4;
//   u6  asking.md's gated-input rule cites the question by its label and names Chorus's Upkeep;
//   u7  the Don't: never `approve-gates --upkeep-note` without its own answer;
//   u8  ADR 0008 and ADR 0034 carry the amendment line, and ADR 0034 its section.
// One pure check(files) returns the sorted failed rules: the real tree gives [], and each control mutates one string in
// memory and must fail exactly its rule. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, fencedBlocks, proseUnits, read } from '../lib/contract-text.mjs'

const PATHS = {
  repair: 'skills/repair/SKILL.md',
  asking: 'skills/_shared/asking.md',
  adr0008: 'docs/adr/0008-a-declared-gate-always-pauses-for-a-human.md',
  adr0034: 'docs/adr/0034-a-gate-never-holds-an-unattended-rollout.md',
}

// Chorus's contract (src/stage/signoffs.py, src/stage/halts.py at ab99ba63), by value.
const SIGN_MARK = 'sign-off-contract: upkeep-1'
const SIGN_HEADER = 'Sign-off'
const SIGN_LABEL = 'Sign off'
const SIGN_QUESTION = 'Sign off [[{task}]]?'
const SIGN_NOTE_HEAD = 'Signed by Chorus (Upkeep) for Lachy'   // SIGN_NOTE's first words
const SIGN_HEAD = 'Chorus: Upkeep repairs a halt awaiting a sign-off'

const RULES = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8']
const QUESTION = '**The sign-off question.**'

function check(F) {
  const out = new Set()
  const unit = (text, head) => proseUnits(text ?? '').find((u) => u.startsWith(head)) ?? null
  const need = (rule, text, phrases) => {
    if (text == null) { out.add(rule); return }
    for (const p of phrases) if (!collapse(text).includes(p)) out.add(rule)
  }
  const lines = (F.repair ?? '').split('\n')

  if (lines.filter((l) => l === SIGN_MARK).length !== 1 ||
    fencedBlocks(F.repair ?? '').filter((b) => b.length === 1 && b[0] === SIGN_MARK).length !== 1) out.add('u1')

  need('u2', unit(F.repair, QUESTION), [
    'one `AskUserQuestion` question per gate-pending task', `header \`${SIGN_HEADER}\`, not a many-pick`,
    `\`[yours] ${SIGN_QUESTION.replace('{task}', '<task-slug>')}\``, 'each pending gate verbatim on its own `- ` line',
    'and nothing else', `its first option \`${SIGN_LABEL}\`, and no other option so labelled`,
    "the Framing's gains and costs in each option's description", 'never in the words', 'holds only sign-off questions',
    'at most four', 'across several such Asks', 'a § 3 block question, a dependants question or a `## Needs you` question',
    'goes in an Ask of its own',
  ])
  need('u3', unit(F.repair, '**On its answer.**'), [
    'approve-gates --tasks <slug> --rollout <rollout-note>', '(execute § 3.7)', '`--upkeep-note "<the answer\'s note, verbatim>"`',
    `when that note starts \`${SIGN_NOTE_HEAD}\``, "never under a pause but § 1's sign-off pause", 'the next `next` restarts it',
    'A declined gate', 'is deferred (§ 5) or left set aside',
  ])
  need('u4', unit(F.repair, "**Under Upkeep's sign Prompt.**"), [
    `A Prompt that starts \`${SIGN_HEAD}\` signs nothing`, 'only for a task whose own question came back `Sign off`',
    "never from the Prompt's words", '`paused_for: sign-off`', '`/thread:execute [[<rollout>]]` in this same Turn',
    'reinstate nothing',
  ])
  const pointer = '*The sign-off question*'
  need('u5', unit(F.repair, '- One exception, the sign-off pause (ADR 0034)'), [pointer, '--upkeep-note'])
  need('u5', unit(F.repair, '- Beyond the every-mode writes, repair may hand back a set-aside task'), [pointer])
  need('u5', unit(F.repair, '| **gate** |'), [pointer])
  need('u5', unit(F.repair, '4. Then, where hand-back may run (§ 1)'), [pointer])
  need('u5', unit(F.repair, '- **A gate** (`setAside.status` gate-pending)'), [pointer, '--upkeep-note'])

  need('u6', unit(F.asking, '- A gated input (ADR 0008) is never a *gate*'), ['(repair § The sign-off question)', "Chorus's Upkeep"])
  need('u7', unit(F.repair, "- **Don't sign for Upkeep without its answer.**"), ['`approve-gates --upkeep-note`', "never from a Prompt's words"])

  const starts = (text, head) => (text ?? '').split('\n').some((l) => l.startsWith(head))
  if (!starts(F.adr0008, '*(Amended 2026-12-04 by p60-2') || !starts(F.adr0034, '*(Amended 2026-12-04 by p60-2') ||
    !starts(F.adr0034, '## Amendment (2026-12-04, p60-2')) out.add('u8')
  return [...out].sort()
}

const REAL = Object.fromEntries(Object.entries(PATHS).map(([k, p]) => [k, read(p)]))

// A copy of the real files with `from` swapped for `to` in file `k`; the swap must change something.
function swap(k, from, to) {
  assert.ok(REAL[k].includes(from), `control setup: ${k} holds no ${from.slice(0, 60)}`)
  return { ...REAL, [k]: REAL[k].replace(from, to) }
}
const only = (files, rules, why) => assert.deepEqual(check(files), rules, why)

test('the real tree keeps every rule (u1-u8)', () => {
  assert.deepEqual(check(REAL), [])
})

test('controls: each mutation fails exactly its rule, and every rule has one', () => {
  const controls = [
    ['u1', 'the mark out of its fence', swap('repair', '```\n' + SIGN_MARK + '\n```', SIGN_MARK)],
    ['u2', 'an Ask beside other questions', swap('repair', 'holds only sign-off questions', 'holds sign-off questions')],
    ['u3', 'the pause exception dropped', swap('repair', "never under a pause but § 1's sign-off pause", 'never under a pause')],
    ['u4', "signed from the Prompt's words", swap('repair', "and never from the Prompt's words", 'or from its words')],
    ['u5', "§ 2's pointer dropped", swap('repair', "then § 3b's *The sign-off question*, and on", 'then on')],
    ['u6', 'a bare section cite', swap('asking', '(repair § The sign-off question)', '(repair § 3)')],
    ['u7', 'the Don\'t renamed', swap('repair', "**Don't sign for Upkeep without its answer.**", "**Don't sign without an answer.**")],
    ['u8', "ADR 0008's task", swap('adr0008', '*(Amended 2026-12-04 by p60-2', '*(Amended 2026-12-04 by p60-9')],
    ['u8', "ADR 0034's section date", swap('adr0034', '## Amendment (2026-12-04, p60-2', '## Amendment (2026-12-05, p60-2')],
  ]
  for (const [rule, why, files] of controls) only(files, [rule], `${rule}: ${why}`)
  assert.deepEqual([...new Set(controls.map(([r]) => r))].sort(), RULES, 'every rule has a control')
})
