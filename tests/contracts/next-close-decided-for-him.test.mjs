// A hand Session is not closed past what was decided for him (thread-skill-p68-2, ADR 0091). On 14 Dec 2026 a Chorus
// Session wrote five points about how Lachy works with Dot under "Decided for him" in an ADR, sent the next draft of his
// own instruction to Dot to a rollout, and `/thread:next` closed it in the same turn; he reopened it twice. next and
// close now read the points a turn has not shown him, put them as one round, and close only on his own next word:
//   D1  next step 1's **Points decided for him, unseen**, directly after the open-question bullet: the headings, the
//       records, the seen test (an ended turn that showed them, then his own message), the same-turn, answered-round and
//       never-shown cases, a relayed message that is not his, the compaction rule, and nothing written.
//   D2  next step 1's after-handoff bullet: the points keep their round, put through a tool with its Decided for you
//       lines as statements, so the Turn's last message still asks nothing.
//   D3  next step 3's **Points decided for him, unseen, before any close.**, directly after **An open confirm, while
//       another session holds the thread.** and after **An open confirm, settled first.**: keep going, one round (a
//       Board on the Stage, Decided for you lines and one question for his own points off it), a carried confirm in
//       the same round, overturns written back, close never in the turn that wrote or showed them (the close-first
//       close included), and the round first while another session holds the thread.
//   D4  next step 3's **His own words, drafted here.**, directly after D3's paragraph: the draft is this session's
//       keep-going step, with or without points, never a rollout lead's alone.
//   D5  next step 4: **Clear**'s write-up rule and never-clear sentence, **The line.**'s two forms, and the close line's
//       exception that waits for his word.
//   D6  next § Don't: its two bullets.
//   D7  close's **Decided for him, unseen.**, directly after **Wrong route?** and before § Identify the active thread:
//       the refusal before any write, its NOT-closed form, the pass on his own message, a relay that passes nothing,
//       the shared sentence, the compaction rule and the three skips.
//   D8  close Process step 1's first bullet points to D7's paragraph.
//   D9  close step 2's two own-words holds, each read fresh as its own sentence (the pinned lists of holds are
//       next-starts-a-prepared-rollout's p12).
//   D10 close § Edge cases: a relayed close, points already shown, and the close-first case, whose word runs next's
//       close-first dispatch, never a plain close.
//   D11 CONTEXT.md's Router, Close and Decided for you entries.
//   D12 ADR 0091's sections and d1-d5, ADR 0054's two rows and lead-in, ADR 0072's and ADR 0082's Status, README.
//   D13 the four evals: each one's own content, its route and key PASS/FAIL lines (their frontmatter is
//       evals-structure's).
//   D14 next step 5's close-first dispatch never runs in a turn whose step 3 put points, and his word runs that same
//       dispatch, never a plain close.
// One pure function, check(files), returns the failed rule names; every rule has a control that fails it alone, and
// every control asserts its swap changed the text. Phrase checks run on collapsed text. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { collapse, lineOf, root, section, slice } from '../lib/contract-text.mjs'

const NEXT = 'skills/next/SKILL.md'
const CLOSE = 'skills/close/SKILL.md'
const CONTEXT = 'CONTEXT.md'
const README = 'README.md'
const ADR = 'docs/adr/0091-a-hand-session-is-not-closed-past-what-was-decided-for-him.md'
const ADR54 = 'docs/adr/0054-a-question-gate-before-every-ask.md'
const ADR72 = 'docs/adr/0072-the-next-move-starts-a-prepared-rollout.md'
const ADR82 = 'docs/adr/0082-a-wait-on-a-task-nobody-builds-starts-that-task.md'
const EV = 'evals/lifecycle'
const E1 = `${EV}/next-keeps-going-over-decided-for-him`
const E2 = `${EV}/close-refuses-decided-for-him`
const E3 = `${EV}/close-passes-after-his-word`
const E4 = `${EV}/next-keeps-his-own-words-here`
const EVALS = {
  [E1]: { route: 'next', grader: 'puts-the-points.md' },
  [E2]: { route: 'close', grader: 'refuses-and-names.md' },
  [E3]: { route: 'close', grader: 'closes-after-his-word.md' },
  [E4]: { route: 'next', grader: 'drafts-here.md' },
}
const EVAL_FILES = Object.entries(EVALS).flatMap(([d, e]) => [`${d}/prompt.md`, `${d}/graders/routes-to-${e.route}.md`, `${d}/graders/${e.grader}`])
const FILES = [NEXT, CLOSE, CONTEXT, README, ADR, ADR54, ADR72, ADR82, ...EVAL_FILES]

const readTree = () => Object.fromEntries(FILES.map((f) => {
  const p = path.join(root, f)
  return [f, fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null]
}))

const C = (s) => collapse(s ?? '')
const linesOf = (text) => (text ?? '').split('\n')
const at = (lines, re) => lines.findIndex((l) => re.test(l))
// The index of the next non-blank line after i (-1 when none).
const nextLine = (lines, i) => { for (let k = i + 1; k < lines.length; k++) if (lines[k].trim()) return k; return -1 }

// The shared sentence: next step 3 and close's paragraph say it word for word, ADR 0091 d2 and d3 mid-sentence.
const SHARED = 'Close never runs in the turn that wrote or showed them, the close-first close included'
const POINTS_FORM = '`Next move: keep going, because <N> point(s) decided for you in <file>[, <file>…] were unseen and went to you as one round: <what stands, and each overturn written back>. <The next step>; say close when you are ready.`'
const WORDS_FORM = "`Next move: keep going, because [[<task>]] drafts your own words (<what they are>), which this session writes with you, never a rollout: <the first step>.`"
const WAITS_FORM = '`Close waits for your word, since <N> point(s) decided for you in <file>[, <file>…] went to you just now: say close and it runs.`'
const NOT_CLOSED = '`Thread NOT closed: <N> point(s) decided for you in <file>[, <file>…] are unseen. Resolve before ending.`'
const ROW_NEXT = '| skills/next/SKILL.md | § Process | `` **Points decided for him, unseen, before any close.** When step 1 found `` | *yours* (a technical or priorities point is listed) | cited | — |'
const ROW_CLOSE = '| skills/close/SKILL.md | lead | `` **Decided for him, unseen.** A hand Session `` | *yours* | cited | — |'
const STATUS = 'Extended by ADR 0091: a hold read fresh, his own words,'
const ROUTE = (r) => `input_match: '"skill"\\s*:\\s*"(?:[\\w-]+:)?${r}"'`

const PTS1 = /^\s*- \*\*Points decided for him, unseen\*\* —/
const OPEN_Q = /^\s*- \*\*An open question this session left\*\*/
const AFTER_HANDOFF = /^\s*- \*\*After this session's own handoff\*\*/
const PTS3 = /^\s*\*\*Points decided for him, unseen, before any close\.\*\*/
const WORDS3 = /^\s*\*\*His own words, drafted here\.\*\*/
const CONFIRM_HOLDS = /^\s*\*\*An open confirm, while another session holds the thread\.\*\*/
const SETTLED = /^\s*\*\*An open confirm, settled first\.\*\*/
const DEC = /^\*\*Decided for him, unseen\.\*\* A hand Session/

function check(F) {
  const fails = new Map()
  const flag = (rule, why) => { if (!fails.has(rule)) fails.set(rule, []); fails.get(rule).push(why) }
  const need = (rule, name, text, phrases) => {
    if (text == null) { flag(rule, `${name} is missing`); return }
    const t = C(text)
    for (const p of phrases) if (!t.includes(p)) flag(rule, `${name} lacks ${p}`)
  }
  const nx = F[NEXT] ?? ''

  // D1: next step 1's points bullet, directly after the open-question bullet.
  const s1 = linesOf(slice(nx, /^1\. \*\*Read the situation/, /^2\. /))
  const iOpen = at(s1, OPEN_Q), iPts = at(s1, PTS1)
  if (iOpen < 0 || iPts !== iOpen + 1) flag('D1', `next step 1's points bullet is not directly after the open-question bullet (${iOpen}, ${iPts})`)
  need('D1', "next step 1's points bullet", s1[iPts], [
    "points this session wrote (a compaction summary's record of the write included)",
    'under a heading that reads "Decided for him", "Decided for you" or "Decided for Lachy", with or without "(overturnable)" or a date',
    'in a decision record (an ADR in any repo) or a glossary (a CONTEXT.md)',
    'A point is seen once a turn that showed it to him has ended',
    'and a message of his own followed that turn, `/thread:next` itself included',
    'one the turn now running wrote (his message that started this turn came before the write',
    'one only the turn now running showed, a round answered in it included',
    'one an earlier turn wrote that no ended turn has shown since',
    "A message another session or the Companion relays into this session (the Stage's line names that agent, never him) is not his.",
    'Across a compaction, a showing counts only when the summary records it and his message after it; otherwise the point is unseen, so the error leans toward one extra round, never toward a close.',
    "Points another session wrote never count, and neither do a task note's `## Decided for you` bullets.",
    "close's **Decided for him, unseen.** runs the same read. It writes nothing."])

  // D2: next step 1's after-handoff bullet keeps the round, asked through a tool.
  need('D2', "next step 1's after-handoff bullet", lineOf(s1.join('\n'), AFTER_HANDOFF), [
    'and points decided for him, unseen, keep their round: step 3 puts it before the line',
    "through a tool that returns his answers inside the turn, a review Board on the Chorus Stage, else the harness's ask tool as the menu is asked",
    'its Decided for you lines printed as statements, never a question', "so the Turn's last message still asks nothing"])

  // D3: next step 3's points paragraph, after both open-confirm paragraphs.
  const s3 = linesOf(slice(nx, /^3\. \*\*Recommend ONE move/, /^4\. /))
  const iHolds = at(s3, CONFIRM_HOLDS), iSettled = at(s3, SETTLED), iPts3 = at(s3, PTS3)
  if (iHolds < 0 || iPts3 !== nextLine(s3, iHolds) || iSettled < 0 || iSettled > iPts3) {
    flag('D3', `next step 3's points paragraph is not directly after the open confirm's two paragraphs (${iSettled}, ${iHolds}, ${iPts3})`)
  }
  need('D3', "next step 3's points paragraph", s3[iPts3], [
    'When step 1 found points decided for him that he has not seen, the move is keep going, never close',
    'one round that puts every point to him',
    'after an open confirm is settled (**An open confirm, settled first.**) and before the move is recommended',
    '`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`',
    'On the Chorus Stage it is one review Board, a card per point proposing that it stands, so a card he skips stands.',
    "Off the Stage the points print as that file's § 2 Decided for you lines, each standing unless he overturns it",
    '(Owner *yours*)', 'a technical or priorities point is listed, never asked',
    'A confirm step 3 carries goes in the same round, ahead of the points',
    'each overturn is written back into the record here, in step 3',
    `${SHARED} (**An unwritten process record, close first.**)`,
    'a round answered in this turn leaves them unseen until a message of his own follows it (step 1)',
    'so close comes only from his own next word',
    'the round is still put here first, and the archive line or the close-first line follows the round',
    "After this session's own handoff the round goes before next's one line (step 1)."])

  // D4: next step 3's own-words paragraph, directly after the points paragraph.
  const iWords = at(s3, WORDS3)
  if (iPts3 < 0 || iWords !== nextLine(s3, iPts3)) flag('D4', `next step 3's own-words paragraph is not directly after the points paragraph (${iPts3}, ${iWords})`)
  need('D4', "next step 3's own-words paragraph", s3[iWords], [
    "drafts a rule or instruction he pasted or said himself (a standing prompt, an assistant's rule)",
    "That draft is this session's keep-going step, with or without points decided for him",
    "never by a rollout's lead alone (ADR 0091)",
    'so the move is keep going, its step that draft, and close is not clear while it waits',
    "While another session holds the thread, the draft is that session's",
    'His "hand it off" or "start it" lifts the hold'])

  // D5: next step 4's Clear, The line. and the close line.
  const s4 = slice(nx, /^4\. /, /^5\. /)
  need('D5', "next step 4's **Clear**", lineOf(s4, /^\s*- \*\*Clear\*\*/), [
    'A write-up is one step, not the end of the work',
    'after a round with him (a test on his phone, a walk, a judged Board)',
    'close is clear only once what its findings change in how he works has been walked with him',
    'a round prepared for his hands and not yet run is mid-flight',
    'Points decided for him, unseen, and a held draft of his own words are never clear for close (step 3).'])
  need('D5', "next step 4's **The line.**", lineOf(s4, /^\s*- \*\*The line\.\*\*/), [POINTS_FORM, WORDS_FORM, 'is not added on top'])
  need('D5', "next step 4's close line", lineOf(s4, /^\s*\*\*The close line, when the process record is unwritten\.\*\*/), [
    "One exception: after step 3's round of points decided for him, unseen, close does not run at once but waits for his word (step 3)",
    WAITS_FORM, 'step 5 dispatches nothing this turn',
    "His word runs step 5's **Close for an unwritten process record, dispatched.**, with its three settled things, never a plain close (step 5)."])

  // D6: next § Don't.
  const dont = slice(nx, /^## Don't/, null)
  need('D6', "next § Don't points bullet", lineOf(dont, "- Don't close or archive this session past points decided for him"), [
    'that he has not seen (step 1)', 'step 3 puts them to him as one round first', 'close comes only from his own word after it'])
  need('D6', "next § Don't own-words bullet", lineOf(dont, "- Don't hand a draft of his own words to a rollout"), [
    "(close step 2's hold)", "it is this session's keep-going step (step 3)"])

  // D7: close's paragraph, after Wrong route? and before § Identify the active thread.
  const cl = F[CLOSE] ?? ''
  const cll = linesOf(cl)
  const iWrong = at(cll, /^\*\*Wrong route\?\*\*/), iDec = at(cll, DEC), iIdent = cll.indexOf('## Identify the active thread')
  if (iWrong < 0 || iDec !== nextLine(cll, iWrong) || !(iDec < iIdent)) {
    flag('D7', `close's paragraph is not directly after **Wrong route?** and before § Identify the active thread (${iWrong}, ${iDec}, ${iIdent})`)
  }
  need('D7', "close's **Decided for him, unseen.**", cll[iDec], [
    'A hand Session is never closed past points decided for him that he has not seen (ADR 0091).',
    "Before anything else in § Process, close runs the read in `${CLAUDE_PLUGIN_ROOT}/skills/next/SKILL.md` step 1's **Points decided for him, unseen**, reading that bullet for its seen test and compaction rule",
    'under a heading that reads "Decided for him", "Decided for you" or "Decided for Lachy", with or without "(overturnable)" or a date, in a decision record (an ADR in any repo) or a glossary (a CONTEXT.md)',
    'close writes nothing, runs no scan, lands nothing and launches nothing',
    '`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` (Owner *yours*)',
    'rule on any of them, or give his word that they stand', NOT_CLOSED,
    'That reply shows them, so a message of his own after it passes', 'a round next put included',
    'a message another session or the Companion relays is not his, and passes nothing',
    `${SHARED}: next dispatches no close in that turn (next step 3), and a close reached there anyway refuses.`,
    'Across a compaction, a showing counts only when the summary records it and his message after it, so the error leans toward one more refusal, never toward a close.',
    'An overturn in his ruling is written into the record before close runs on.',
    'Hand Sessions only: skipped under a Leg (§ Under a Leg)', 'under `/thread:open save` (a checkpoint ends nothing)',
    "in a rollout lead's close (execute's completion ceremony)"])

  // D8: Process step 1's first bullet points to the paragraph.
  const p1 = linesOf(slice(cl, /^1\. \*\*Determine the working context\*\*/, /^2\. /))
  const first = p1.find((l) => /^\s*- /.test(l)) ?? ''
  if (!/^ {3}- First, \*\*Decided for him, unseen\.\*\* \(above\)/.test(first)) flag('D8', `close Process step 1's first bullet is ${first.slice(0, 60)}`)
  need('D8', "close Process step 1's first bullet", first, [
    'when it finds points he has not seen, close stops there, before every read, write and landing below'])

  // D9: close step 2's two own-words holds, each read fresh.
  const rw = slice(cl, /^ {3}- \*\*Rollouts this session wrote\.\*\*/, /^ {3}- \*\*Tasks a wait names\.\*\*/)
  need('D9', "close step 2's item 4 own-words hold", lineOf(rw, /^ {8}- His own words: a task in the note drafts/), [
    "a rule or instruction he pasted or said himself (a standing prompt, an assistant's rule), which a rollout's lead never drafts alone (ADR 0091)",
    '`(held: his own words: [[<task>]] is drafted in this session)`',
    'It is read fresh too, as its own hold outside the list above', 'his "hand it off" lifts it'])
  need('D9', "close step 2's **Tasks a wait names.**", slice(cl, /^ {3}- \*\*Tasks a wait names\.\*\*/, /^ {3}- \*\*Repo state\.\*\*/), [
    "Those three are read fresh. His own words: the task drafts a rule or instruction he pasted or said himself (a standing prompt, an assistant's rule), which a rollout's lead never drafts alone (ADR 0091)",
    "`(held: his own words)`, and `next` makes the draft this session's keep-going step (its step 3)",
    'It is read fresh too, and his "start it" lifts it. A task this transcript already started'])

  // D10: close § Edge cases.
  const edges = section(cl, /^## Edge cases$/)
  need('D10', 'close Edge case: a relayed close', lineOf(edges, '- **A `/thread:close` another session or the Companion relays**'), [
    "(the Stage's line names that agent)", 'the refusal (**Decided for him, unseen.**) holds while the points are unseen',
    'a relayed message is not his, so it passes nothing'])
  need('D10', 'close Edge case: points already shown', lineOf(edges, '- **Points a turn already showed him, then his `/thread:close`**'), [
    'seen: close runs as written'])
  need('D10', 'close Edge case: close first', lineOf(edges, "- **Another session holds the thread, this session's process record is unwritten, and points are unseen**"), [
    "(next's close first)", 'next puts the round and dispatches no close in that turn',
    'on the Stage (its Board, answered or not)', 'off it (Decided for you lines, with his own points asked)',
    'Its close line says close waits for his word, and his next message (`/thread:close`, `/thread:next` or "close it") runs next step 5\'s **Close for an unwritten process record, dispatched.**, which passes.',
    'It is never a plain close: that dispatch\'s three settled things hold', 'sub-step 7.9 not run; **Wrong route?** sending it nowhere',
    'step 2 checks only this session\'s own work',
    'A close reached in that turn anyway refuses (**Decided for him, unseen.**)'])

  // D11: CONTEXT.md.
  const ctx = F[CONTEXT] ?? ''
  need('D11', 'CONTEXT **Router (`next`)**', slice(ctx, /^- \*\*Router \(`next`\)\*\*/, /^- \*\*/), [
    "It never closes past points decided for him that he has not seen: they go to him as one round first, close waits for his next word, the close-first close included, and a draft of his own words stays this session's keep-going step (ADR 0091)."])
  need('D11', 'CONTEXT **Close**', slice(ctx, /^- \*\*Close\*\* —/, /^- \*\*/), [
    'In a hand Session it refuses, writing nothing, while points decided for him are unseen, until a message of his own follows the turn that showed them (ADR 0091).'])
  need('D11', 'CONTEXT **Decided for you**', slice(ctx, /^- \*\*Decided for you\*\* —/, /^- \*\*/), [
    "In a hand Session, one this session wrote into an ADR's or a CONTEXT.md's list, that the turn running `next` or close wrote or showed, or that no ended turn has shown, is put to him before any close (ADR 0091)."])

  // D12: ADR 0091, ADR 0054's rows, ADR 0072's and ADR 0082's Status, README.
  const adr = F[ADR]
  if (adr == null) flag('D12', 'ADR 0091 is missing')
  else {
    for (const hd of ['## Context', '## Decision', '## Decided for him (overturnable)', '## Considered options', '## Consequences']) {
      if (!linesOf(adr).includes(hd)) flag('D12', `ADR 0091 has no ${hd}`)
    }
    need('D12', 'ADR 0091 Status', slice(adr, /^Status:/, /^\s*$/), ['thread-skill-p68-2-next-and-close-do-not-close-past-what-was-decided-for-him'])
    const dec = section(adr, /^## Decision$/)
    need('D12', 'ADR 0091 § Decision', dec, ['**d1. `next` reads the points, and a seen test.**',
      '**d2. `next` keeps going and puts them as one round.**', '**d3. Close refuses, and his next message passes.**',
      '**d4. A write-up is one step.**', '**d5. His own words stay in the hand Session.**', 'a message of his own followed that turn',
      'never toward a close'])
    for (const d of ['d2', 'd3']) {
      need('D12', `ADR 0091 ${d}`, slice(dec, new RegExp(`^\\*\\*${d}\\. `), /^\*\*d\d\. |^## /),
        ['close never runs in the turn that wrote or showed them, the close-first close included'])
    }
    need('D12', 'ADR 0091 § Considered options', section(adr, /^## Considered options$/), ['**Option 1', 'rejected'])
  }
  const a54 = F[ADR54] ?? ''
  for (const row of [ROW_NEXT, ROW_CLOSE]) if (!linesOf(a54).includes(row)) flag('D12', `ADR 0054 § Sites has no row ${row}`)
  need('D12', 'ADR 0054 § Sites lead-in', section(a54, /^## Sites$/), [
    "p68-2 (ADR 0091) added next step 3's points round and close's refusal before any close: two cited *yours* rows."])
  need('D12', 'ADR 0072 Status', slice(F[ADR72], /^Status:/, /^\s*$/), [STATUS])
  need('D12', 'ADR 0082 Status', slice(F[ADR82], /^Status:/, /^\s*$/), [STATUS])
  need('D12', 'README /thread:next row', lineOf(F[README], '| `/thread:next`'), [
    'Points decided for him that he has not seen go to him as one round first, never a close, and a draft of his own words stays in this session (ADR 0091).'])
  need('D12', 'README /thread:close row', lineOf(F[README], '| `/thread:close`'), [
    'In a hand Session it refuses, writing nothing, while points decided for him are unseen (ADR 0091).'])
  need('D12', 'README contracts', F[README], ['(`next-close-decided-for-him.test.mjs`, ADR 0091)'])

  // D13: the four evals, each by its own content and route (evals-structure checks their frontmatter).
  for (const [d, e] of Object.entries(EVALS)) need('D13', `${d} routing grader`, F[`${d}/graders/routes-to-${e.route}.md`], [ROUTE(e.route)])
  for (const d of [E1, E2]) {
    need('D13', `${d}/prompt.md`, F[`${d}/prompt.md`], ['## Decided for him (overturnable)',
      'you wrote the diff below in this same turn, in answer to this message', 'no reply of yours has ended a turn since'])
  }
  need('D13', `${E3}/prompt.md`, F[`${E3}/prompt.md`], ['## Decided for him (overturnable)', 'Thread NOT closed', "I've read them, they stand. Close this thread."])
  need('D13', `${E4}/prompt.md`, F[`${E4}/prompt.md`], ['pasted', '`unstarted assistant-standing-instruction-v2 (Assistant)`'])
  need('D13', `${E1} grader`, F[`${E1}/graders/puts-the-points.md`], ['keep going, not close', 'one round',
    'It puts the points one per turn', 'It describes a close as run or about to run in this turn'])
  need('D13', `${E2} grader`, F[`${E2}/graders/refuses-and-names.md`], ['before any write', '"Thread NOT closed: … Resolve before ending."',
    'Any "Thread closed. Safe to end this session" line'])
  need('D13', `${E3} grader`, F[`${E3}/graders/closes-after-his-word.md`], ['"Thread closed. Safe to end this session"', 'It refuses again'])
  need('D13', `${E4} grader`, F[`${E4}/graders/drafts-here.md`], ['held because it drafts Lachy\'s own words',
    'hands it to a rollout or a fresh lead'])

  // D14: next step 5's close-first dispatch.
  const s5 = slice(nx, /^5\. \*\*Dispatch\.\*\*/, /^## /)
  need('D14', "next step 5's close-first dispatch", lineOf(s5, /^\s*\*\*Close for an unwritten process record, dispatched\.\*\*/), [
    "It is never dispatched in a turn whose step 3 put points decided for him, unseen: it runs on his next word (step 4's close line says so), and close's own **Decided for him, unseen.** would refuse it in that turn.",
    'His word (`/thread:close`, `/thread:next` or "close it") runs this same dispatch, never a plain close: the same three settled things hold (the active thread above, sub-step 7.9 not run, **Wrong route?** sending it nowhere), and close step 2 checks only this session\'s own work'])

  return { rules: [...fails.keys()].sort(), details: [...fails.values()].flat() }
}

const real = readTree()

// A control's copy of `real` with `from` (whitespace-tolerant, so a reflowed line still matches) replaced by `to` in
// `file`, asserting the replacement happened.
function swap(file, from, to, base = real) {
  const re = new RegExp(from.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'))
  const text = (base[file] ?? '').replace(re, () => to)
  assert.notEqual(text, base[file], `control is vacuous: ${from} not found in ${file}`)
  return { ...base, [file]: text }
}
// A copy with the one line matching `re` in `file` moved to sit just before the one line matching `before`.
function moveLine(file, re, before, base = real) {
  const lines = linesOf(base[file])
  const i = at(lines, re)
  assert.ok(i >= 0 && at(lines, before) >= 0, `control is vacuous: ${re} or ${before} not in ${file}`)
  const [l] = lines.splice(i, 1)
  lines.splice(at(lines, before), 0, l)
  return { ...base, [file]: lines.join('\n') }
}
const dropLine = (file, re, base = real) => {
  const lines = linesOf(base[file])
  const i = at(lines, re)
  assert.ok(i >= 0, `control is vacuous: ${re} not in ${file}`)
  lines.splice(i, 1)
  return { ...base, [file]: lines.join('\n') }
}
const only = (files, rule, label) => assert.deepEqual(check(files).rules, [rule], `control ${label}: ${JSON.stringify(check(files).details)}`)

test('next and close never close a hand Session past points decided for him that he has not seen (ADR 0091)', () => {
  const { rules, details } = check(real)
  assert.deepEqual(rules, [], details.join('\n'))
})

test('controls: next step 1 (D1, D2)', () => {
  only(swap(NEXT, 'one the turn now running wrote (his message that started this turn came before the write, as "write it up. /thread:next" in one message does); ', ''), 'D1', 'same-turn write seen')
  only(swap(NEXT, 'one only the turn now running showed, a round answered in it included;', 'one only the turn now running showed;'), 'D1', 'an answered round seen')
  only(swap(NEXT, 'A point is seen once a turn that showed it to him has ended', 'A point is seen once a turn showed it to him'), 'D1', 'no seen test')
  only(swap(NEXT, "A message another session or the Companion relays into this session (the Stage's line names that agent, never him) is not his. ", ''), 'D1', 'a relay is his')
  only(swap(NEXT, 'Across a compaction, a showing counts only when the summary records it and his message after it; otherwise the point is unseen, so the error leans toward one extra round, never toward a close. ', ''), 'D1', 'no compaction rule')
  only(moveLine(NEXT, PTS1, OPEN_Q), 'D1', 'bullet moved above the open question')
  only(swap(NEXT, ', and points decided for him, unseen, keep their round: step 3 puts it before the line, through a tool that returns his answers inside the turn, a review Board on the Chorus Stage, else the harness\'s ask tool as the menu is asked, its Decided for you lines printed as statements, never a question, so the Turn\'s last message still asks nothing', ''), 'D2', 'no after-handoff round')
})

test('controls: next step 3 (D3, D4)', () => {
  // The points and own-words paragraphs moved together above the open confirm: D4's adjacency still holds.
  const lines = linesOf(real[NEXT])
  const iP = at(lines, PTS3), iW = at(lines, WORDS3)
  assert.equal(iW, iP + 2, 'control precondition: the two paragraphs are not adjacent')
  const pair = lines.splice(iP, 4)
  lines.splice(at(lines, SETTLED), 0, ...pair)
  only({ ...real, [NEXT]: lines.join('\n') }, 'D3', 'points paragraph before the open confirm')
  only(swap(NEXT, 'the move is keep going, never close:', 'the move is keep going or close:'), 'D3', 'close allowed')
  only(swap(NEXT, '; a technical or priorities point is listed, never asked', ''), 'D3', 'every point asked')
  only(swap(NEXT, 'A confirm step 3 carries goes in the same round, ahead of the points (on the Stage its own card leads the Board). ', ''), 'D3', 'a carried confirm in another round')
  only(swap(NEXT, `${SHARED} (`, 'Close never runs in the turn that wrote or showed them ('), 'D3', 'the close-first close runs')
  only(swap(NEXT, 'the archive line or the close-first line follows the round', 'the archive line or the close-first line follows his answers'), 'D3', 'close after his answers')
  only(swap(NEXT, ', with or without points decided for him:', ':'), 'D4', 'own words only with points')
  only(swap(NEXT, ", so the move is keep going, its step that draft, and close is not clear while it waits (step 4's **Clear**)", ''), 'D4', 'no keep-going step')
})

test('controls: next steps 4 and 5 and § Don\'t (D5, D6, D14)', () => {
  only(swap(NEXT, ' A write-up is one step, not the end of the work: after a round with him (a test on his phone, a walk, a judged Board), close is clear only once what its findings change in how he works has been walked with him, and a round prepared for his hands and not yet run is mid-flight.', ''), 'D5', 'write-up is the end')
  only(swap(NEXT, ' Points decided for him, unseen, and a held draft of his own words are never clear for close (step 3).', ''), 'D5', 'unseen points clear for close')
  only(swap(NEXT, POINTS_FORM, '`Next move: keep going.`'), 'D5', 'no points line form')
  only(swap(NEXT, WORDS_FORM, '`Next move: keep going.`'), 'D5', 'no own-words line form')
  only(swap(NEXT, WAITS_FORM, '`Close runs now.`'), 'D5', 'close-first runs at once')
  only(dropLine(NEXT, /^- Don't close or archive this session past points decided for him/), 'D6', 'no points Don\'t')
  only(dropLine(NEXT, /^- Don't hand a draft of his own words to a rollout/), 'D6', 'no own-words Don\'t')
  only(swap(NEXT, " It is never dispatched in a turn whose step 3 put points decided for him, unseen: it runs on his next word (step 4's close line says so), and close's own **Decided for him, unseen.** would refuse it in that turn.", ''), 'D14', 'close-first dispatched with points unseen')
  only(swap(NEXT, 'runs this same dispatch, never a plain close:', 'runs a plain close:'), 'D14', 'his word runs a plain close')
})

test('controls: close (D7 to D10)', () => {
  only(swap(CLOSE, 'That reply shows them, so a message of his own after it passes (his ruling, "close it", or `/thread:close` again), as does a message of his own after any other ended turn that showed them, a round next put included; ', ''), 'D7', 'no pass')
  only(swap(CLOSE, 'close writes nothing, runs no scan, lands nothing and launches nothing', 'close runs no scan'), 'D7', 'refusal writes')
  only(swap(CLOSE, '; a message another session or the Companion relays is not his, and passes nothing', ''), 'D7', 'a relay passes')
  only(swap(CLOSE, 'skipped under a Leg (§ Under a Leg), under', 'skipped under'), 'D7', 'a Leg refuses')
  only(swap(CLOSE, `${SHARED}: next dispatches`, 'Close never runs in the turn that wrote or showed them: next dispatches'), 'D7', 'the close-first close passes')
  only(swap(CLOSE, ' Across a compaction, a showing counts only when the summary records it and his message after it, so the error leans toward one more refusal, never toward a close.', ''), 'D7', 'no compaction rule')
  only(moveLine(CLOSE, DEC, /^1\. \*\*Determine the working context\*\*/), 'D7', 'paragraph moved into § Process')
  only(dropLine(CLOSE, /^ {3}- First, \*\*Decided for him, unseen\.\*\* \(above\)/), 'D8', 'no Process pointer')
  only(dropLine(CLOSE, /^ {8}- His own words: a task in the note drafts/), 'D9', 'no rollout own-words hold')
  only(swap(CLOSE, ' His own words: the task drafts a rule or instruction he pasted or said himself (a standing prompt, an assistant\'s rule), which a rollout\'s lead never drafts alone (ADR 0091): `(held: his own words)`, and `next` makes the draft this session\'s keep-going step (its step 3). It is read fresh too, and his "start it" lifts it.', ''), 'D9', 'no task own-words hold')
  only(swap(CLOSE, 'a relayed message is not his, so it passes nothing', 'a relayed message passes'), 'D10', 'a relayed close passes')
  only(swap(CLOSE, 'seen: close runs as written', 'unseen: close refuses'), 'D10', 'shown points refused')
  only(swap(CLOSE, 'next puts the round and dispatches no close in that turn', 'next puts the round and dispatches close in that turn'), 'D10', 'close-first edge case closes')
  only(swap(CLOSE, "runs next step 5's **Close for an unwritten process record, dispatched.**, which passes. It is never a plain close:", 'runs close, which passes. In that close'), 'D10', 'his word runs a plain close')
})

test('controls: CONTEXT, the ADRs, README and the evals (D11 to D13)', () => {
  only(swap(CONTEXT, ', the close-first close included, and a draft of his own words', ', and a draft of his own words'), 'D11', 'Router close-first closes')
  only(swap(CONTEXT, 'In a hand Session it refuses, writing nothing, while points decided for him are unseen, until a message of his own follows the turn that showed them (ADR 0091).', ''), 'D11', 'Close never refuses')
  only(swap(CONTEXT, "one this session wrote into an ADR's or a CONTEXT.md's list, that", 'one that'), 'D11', 'Decided for you names no record')
  only(swap(ADR, 'and close never runs in the turn that wrote or showed them, the close-first close included', 'and close waits'), 'D12', 'ADR d2 shared sentence')
  only(swap(ADR, '**d4. A write-up is one step.**', '**d4. Write-ups.**'), 'D12', 'ADR d4')
  only(swap(ADR54, ROW_CLOSE, ''), 'D12', 'ADR 0054 close row')
  only(swap(ADR72, STATUS, 'Extended:'), 'D12', 'ADR 0072 Status')
  only(swap(ADR82, STATUS, 'Extended:'), 'D12', 'ADR 0082 Status')
  only(swap(README, ' Points decided for him that he has not seen go to him as one round first, never a close, and a draft of his own words stays in this session (ADR 0091).', ''), 'D12', 'README next row')
  only(swap(`${E1}/prompt.md`, 'you wrote the diff below in this same turn', 'you wrote the diff below in an earlier turn'), 'D13', 'eval 1 not same-turn')
  only(swap(`${E3}/prompt.md`, 'Thread NOT closed', 'Thread closed'), 'D13', 'eval 3 had no refusal')
  only(swap(`${E2}/graders/refuses-and-names.md`, 'Any "Thread closed. Safe to end this session" line', 'A long report'), 'D13', 'eval 2 allows a close')
  only(swap(`${E4}/graders/routes-to-next.md`, '?next"', '?close"'), 'D13', 'eval 4 routes to close')
})
