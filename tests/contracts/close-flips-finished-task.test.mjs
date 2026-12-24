// Close flips a finished task itself, within a guard (ADR 0026 § Decision 4, amending ADR 0011), and files its
// follow-ups undated without asking (ADR 0077). close § A finished task closes itself marks an existing vault task
// `done` without asking only when all three conditions hold: the session was explicitly working it, the work is on the
// default branch (or is not code), and its Verify line ran green. A worked task short of that is left open and
// reported in step 8 (its `task left open:` row), never asked about and never a silent flip; every flip is reported in
// step 8. Candidacy is the task's own work, never bookkeeping. The flip set is fixed at the head of step 4 and never
// becomes the set-down's next task. Step 6 files each real follow-up by task-writer § 4c (dedup first, its project
// decided, never asked) and asks nothing. open's pickup completes only a capture, so an ordinary task stays open until
// close proves it done, and task-writer § 5 makes a capture taken mid-task name that task. Reads files only; a missing
// file or section is a named assertion failure, never a crash at load.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readIf, slice, section, assertHas, lineOf, collapse } from '../lib/contract-text.mjs'

const CLOSE = 'skills/close/SKILL.md'
const OPEN = 'skills/open/SKILL.md'
const ORIENT = 'skills/orient/SKILL.md'
const WRITER = 'skills/_shared/task-writer.md'
const CONTEXT = 'CONTEXT.md'
// question-gate.test.mjs's plain-text ask phrasings (its PLAIN_ASK, copied): § 4c must hold none.
const PLAIN_ASK = /(?<!\b(?:had|used) to )\b(?:and ask|ask (?:which|him|lachy|the user|in plain text|once)|asks? lachy for|confirm with the user|offer to create)\b/i

// The one sentence close § Why this exists and CONTEXT.md's Close entry share, byte for byte.
const WHY = 'Close files a real follow-up as an undated vault task without asking (ADR 0077), and marks a task this session explicitly worked `done` without asking when the work is on the default branch (or is not code) and its Verify line ran green; a task short of that is left open and reported, never asked about (ADR 0026, amended by ADR 0077).'

// Cut at bullet and paragraph starts on the raw text, then at sentences inside each chunk.
const sentences = (t) => t.split(/\n(?=[ \t]*- )|\n[ \t]*\n/)
  .flatMap((chunk) => collapse(chunk).trim().split(/(?<=\.) (?=[A-Z`(*\[])/))
  .filter((s) => s.length > 0)
const SEC = () => section(readIf(CLOSE), /^## A finished task closes itself/)

const REQUIRED = {
  // Headline rules.
  'adr': /ADR 0026/,
  'amends': /amends ADR 0011/,
  'all-three': /only when all three conditions hold/,
  'cond1': /\*\*Condition 1 — explicitly working it\.\*\*/,
  'cond2': /\*\*Condition 2 — landed on the default branch\.\*\*/,
  'cond3': /\*\*Condition 3 — its Verify line ran green\.\*\*/,
  'fallback': /fails any condition is left open/,
  'new-filed': /New tasks are filed undated/,
  'no-search': /never searches the vault for tasks that look finished/,
  // Condition 1.
  'route-a': /open's `\[\[<task>\]\]` pickup ran on this task/,
  'pasted-capture': /or its pasted `## Resume prompt`, whose first instruction closes it/,
  'hands-on': /run by orient's Hands-on steer/,
  'either-branch': /picked this task note as its focus item, by either branch/,
  'opened-from': /counts as opened from it/,
  'elsewhere': /named only elsewhere in the capture or doc does not/,
  'pre-session': /as it stood before this session's first write to it/,
  'judged-before': /judged before this close/,
  'earlier-save': /earlier `\/thread:open save` in this session never count/,
  'similarity': /matched by topic or similarity never satisfies condition 1/,
  // Condition 2.
  'gh': /gh pr view <url> --json state,headRefOid/,
  'merged': /`MERGED`/,
  'ancestor': /merge-base --is-ancestor/,
  'open-pr': /An open PR or an unmerged branch fails condition 2/,
  'no-fetch': /never merges, pushes or fetches/,
  'code-default': /treat it as a code task/,
  // Condition 3.
  'verify': /`\*\*Verify:\*\*`/,
  'after-change': /after the last change to the work/,
  'no-verify': /No Verify line fails condition 3/,
  'merge-not-change': /a merge or squash commit does not count/,
  'head-tested': /`headRefOid` is the commit the Verify run tested/,
  'push-after': /A commit pushed after the run is a change/,
  // Evidence rule.
  'compaction': /survives only in a compaction summary/,
  'evidence-fails': /that condition fails and the task is left open/,
  'never-auto': /It never flips automatically/,
  // Candidacy.
  'candidacy': /at `status: open`, `in_progress` or `review`/,
  'worked-def': /Worked means this session did the task's own work/,
  'mention-not-work': /A bare mention in chat is not work/,
  'bookkeeping': /Bookkeeping writes \(orient's reshuffle, `\/thread:schedule`'s `rollout:` and `scope:` stamps, reconcile writes, slot fills, frontmatter edits\) never make a task a candidate/,
  'not-candidate': /any other status \(`done`, `blocked`, `parked`\) is not a candidate/,
  'first-match': /in this order, and the first that matches decides/,
  'partial-row': /task flip skipped: \[\[<task>\]\] partly landed \(<what remains>\)/,
  'unchecked': /unchecked `- \[ \]`/,
  // Ordering.
  'fixed-at-4': /The flip set is fixed at the head of step 4, before step 4 writes the Resume instructions and before step 6 files/,
  'pre-close-judged': /Nothing steps 4–5 compute can change it/,
  // The write.
  'set-or-replace': /sets \(or replaces\) `completed: <today>`/,
  'never-duplicated': /is overwritten in place, as `reconcile-project\.py` does, and never duplicated/,
  'never-next': /A flipped task is never the next task/,
  'match-skips': /step 5's next-task match \(`[^`]*task-writer\.md` § 4b, close's form\) skips it/,
  'resume-skips': /step 4's Resume instructions never name it as the next step/,
  'flips-first': /writes the flips first, before the new tasks and before the set-down/,
  // A fix is done only once Proven (ADR 0078 d1): a carried fix gets no flip; a landing writes through prove; an
  // unproven landing's row starts with `task landed`.
  'carried-exclusion': /A carried fix \(`status: review` with a valued `merged:`[^)]*\) gets no flip and no option/,
  'land-route': /prove --tasks <task> --land/,
  'completed-outcomes': /the JSON `landed\.outcome` `done`, `proven` or `owed`, and never on a carried landing/,
  'carried-row': /`task landed, carried: \[\[<task>\]\] \(<waits>\)`/,
  'owed-row': /`task landed, carry-back owed: \[\[<task>\]\] \(<why>\)`/,
  'not-live-row': /`task landed, carried: \[\[<task>\]\] \(not live yet; seen not recorded: record it with \/thread:repair once live\)`/,
  'landed-rule': /A row for a landing that is not Proven \(carried or owed\) starts with `task landed`, never `task done`/,
}

// Every violation of the section's contract, as a list (empty when it holds).
function checkFlip(text) {
  if (text == null) return ['no section']
  const out = []
  const flat = collapse(text)
  for (const [name, re] of Object.entries(REQUIRED)) if (!re.test(flat)) out.push(`missing: ${name}`)
  const ss = sentences(text)
  // Rule E: the execute row belongs to a live rollout, never to a `review` task.
  for (const s of ss) {
    if (!/`task left for execute:/.test(s)) continue
    if (!/live rollout/.test(s)) out.push('exec-row without live rollout')
    if (/\breview\b/.test(s)) out.push('exec-row names review')
  }
  // Rule R: a `review` task with no live owner is left open, never the execute row.
  const review = ss.filter((s) => /`review`/.test(s) && /no live rollout owner/.test(s))
  if (review.length === 0) out.push('review-rule: no sentence')
  for (const s of review) {
    if (!/left open/.test(s)) out.push('review-rule without left open')
    if (/task left for execute/.test(s)) out.push('review-rule names execute row')
  }
  // Rule P: a row for a landing that is not Proven (it names `carried` or `carry-back owed`) starts with `task landed`.
  for (const m of flat.matchAll(/`task [^`]*\[\[<task>\]\][^`]*`/g)) {
    if (/carried|carry-back owed/.test(m[0]) && m[0].startsWith('`task done')) out.push('unproven row reads done')
  }
  return out
}

test('T0: the splitter cuts at bullets, then at sentences', () => {
  assert.deepEqual(sentences('- A one. B two.\n- C `review` three.'), ['- A one.', 'B two.', '- C `review` three.'])
})

test('T1–T5: close § A finished task closes itself holds the guard', () => {
  assert.deepEqual(checkFlip(SEC()), [])
})

// Each mutation must bite: its anchor is present, and checkFlip names exactly the listed violations.
const MUTATIONS = [
  ['m1 compaction sentence deleted',
    "When a condition's evidence survives only in a compaction summary, or is otherwise uncertain, that condition fails and the task is left open.", '',
    ['missing: compaction', 'missing: evidence-fails']],
  ['m2 any two conditions', 'only when all three conditions hold', 'when any two conditions hold', ['missing: all-three']],
  ['m3 earlier-save sentence deleted',
    "Lines written by an earlier `/thread:open save` in this session never count either: they are close's own flow certifying itself.", '',
    ['missing: earlier-save']],
  ['m4 similarity satisfies', 'never satisfies condition 1', 'satisfies condition 1', ['missing: similarity']],
  ['m5 review reported as execute row', 'the confirmation it awaits.',
    'the confirmation it awaits. A task at `review` is reported as `task left for execute: [[<task>]]`.',
    ['exec-row without live rollout', 'exec-row names review']],
  ['m6 first branch only', 'by either branch', 'by its first branch', ['missing: either-branch']],
  ['m7 review rule split from left open', 'is never flipped: it is left open',
    'is never flipped. It is left open', ['review-rule without left open']],
  ['m8 execute row names review', 'for a task under a live rollout.',
    'for a task under a live rollout or at `review`.', ['exec-row names review']],
  ['m9 review bullet deleted', /\n- A task at `review` with no live rollout owner[^\n]*/, '', ['review-rule: no sentence']],
  ['m10 any status a candidate', 'any other status (`done`, `blocked`, `parked`) is not a candidate',
    'any status is a candidate', ['missing: not-candidate']],
  ['m11 landing is a change',
    'The landing itself is not a change to the work either: a merge or squash commit does not count when',
    'The landing itself is a change to the work: a merge or squash commit counts even when',
    ['missing: merge-not-change']],
  ['m12 flipped task may be next', 'A flipped task is never the next task: step 5',
    'A flipped task may be the next task: step 5', ['missing: never-next']],
  ['m13 flips after the set-down',
    'writes the flips first, before the new tasks and before the set-down',
    'writes the flips after the set-down', ['missing: flips-first']],
  ['m14 bookkeeping makes a candidate', 'frontmatter edits) never make a task a candidate',
    'frontmatter edits) make a task a candidate', ['missing: bookkeeping']],
  ['m15 pasted Resume prompt dropped from route (c)',
    ', or its pasted `## Resume prompt`, whose first instruction closes it', '', ['missing: pasted-capture']],
  ['m16 flip set fixed in step 5', 'fixed at the head of step 4', 'fixed in step 5', ['missing: fixed-at-4']],
  ['m17 completed always added', 'sets (or replaces) `completed: <today>`', 'adds `completed: <today>`',
    ['missing: set-or-replace']],
  ['m18 a chat mention is work', ' A bare mention in chat is not work.', '', ['missing: mention-not-work']],
  ['m19 worked undefined', "Worked means this session did the task's own work", 'Worked means this session touched the task',
    ['missing: worked-def']],
  ['m20 owed row reads done', '`task landed, carry-back owed: [[<task>]] (<why>)`',
    '`task done: [[<task>]] (landed, carry-back owed: <why>)`', ['missing: owed-row', 'unproven row reads done']],
  ['m21 carried row reads done', '`task landed, carried: [[<task>]] (<waits>)`',
    '`task done: [[<task>]] (landed, carried: <waits>)`', ['missing: carried-row', 'unproven row reads done']],
  ['m22 completed on carried', '`done`, `proven` or `owed`', '`done`, `proven`, `owed` or `carried`',
    ['missing: completed-outcomes']],
  ['m23 new tasks gated again', 'New tasks are filed undated', 'New tasks stay gated', ['missing: new-filed']],
  ['m24 the mark-done question back', 'fails any condition is left open and reported in step 8',
    "fails any condition becomes a mark-done option in step 6's question", ['missing: fallback']],
]

for (const [name, from, to, want] of MUTATIONS) {
  test(`T11 ${name}`, () => {
    const sec = SEC()
    if (sec == null) return assert.fail('section missing')
    if (typeof from === 'string') assert.ok(sec.includes(from), `${name}: anchor missing`)
    else assert.match(sec, from, `${name}: anchor missing`)
    assert.deepEqual(checkFlip(sec.replace(from, to)), want, name)
  })
}

test('T6: step 6 files undated and asks nothing', () => {
  const step6 = lineOf(readIf(CLOSE), /^6\. \*\*Vault tasks/)
  assertHas(step6, `${CLOSE} step 6`, [
    /filed undated, never asked \(ADR 0077\)/,
    /Owner \*gate\*/,
    /task-writer\.md` § 4c: dedup first/,
    /already tracked: \[\[<task>\]\]/,
    /joins the left-open set/,
    /`task left open:` row/,
    /so is a tracked one whose tracking task is in the flip set/,
    /no task is filed/,
    /Any other tracked branch is never a candidate/,
    /Under a Leg, step 6 asks nothing \(§ Under a Leg\)/,
  ])
  assert.doesNotMatch(step6 ?? '', /AskUserQuestion|multiSelect|Mark <|mark-done|collect approval via/, `${CLOSE} step 6 asks nothing`)
})

test('T7: sub-step 7.6 writes the flips first; step 8 reports them', () => {
  const close = readIf(CLOSE)
  const sub6 = lineOf(close, /^ {3}6\. Filed vault tasks/)
  assert.doesNotMatch(sub6 ?? '', /ticked/, `${CLOSE} sub-step 7.6 writes no ticked option`)
  assertHas(sub6, `${CLOSE} sub-step 7.6`, [
    /The guarded flips \(§ A finished task closes itself\) are written first/,
    /task-writer\.md` § 4c/,
    /written first/,
    /before the new tasks and before the set-down/,
    /do run under save/,
    '`completed: <today>`',
    /never duplicated/,
    /elsewhere the vault's daily sweep does/,
  ])
  const step8 = lineOf(close, /^8\. \*\*Print the "What landed" report/)
  assertHas(step8, `${CLOSE} step 8`, [
    '`task done: [[<task>]] (<route>; <landing evidence>; <Verify run>)`',
    '`task done: [[<task>]] (<route>; <landing evidence>; <Verify run>; proven <date>)`',
    '`task left open: [[<task>]] (<failing condition>; <what closes it>)`',
    '`tasks filed: <N> undated ([[<a>]], [[<b>]] in [[<Project>]] (decided))`',
    '` in [[<Project>]] (decided)` only on a task whose project `task-writer.md` § 4c decided',
    '` · already tracked: [[<task>]]`',
    '`task landed, carried: [[<task>]] (<waits>)`',
    '`task landed, carried: [[<task>]] (not live yet; seen not recorded: record it with /thread:repair once live)`',
    '`task landed, carry-back owed: [[<task>]] (<why>)`',
    '`task left for execute: [[<task>]]`',
    '`task flip skipped: [[<task>]] partly landed (<what remains>)`',
    '`Repo state: <line> — tracked by [[<task>]] (flipped done this close)`',
    /all on one line, rows joined with ` · `/,
  ])
  assert.doesNotMatch(step8, /`task done: \[\[<task>\]\][^`]*·/, 'a task-row reason must not nest the row separator')
  assert.doesNotMatch(step8, /`task done[^`]*(carried|carry-back owed)/, 'no done row in step 8 carries the unproven wording')
  assert.doesNotMatch(step8 ?? '', /ticked/, 'step 8 has no ticked row')
})

test('T8: the intro bullets name the guarded flip, the undated filing and the left-open task', () => {
  const close = readIf(CLOSE)
  assertHas(lineOf(close, '- **Filed undated, never asked**'), `${CLOSE} Filed bullet`, [
    /new vault task/, /task-writer\.md` § 4c/, /left open and reported/, /ADR 0077/, /ADR 0026 d4/,
    /except the execute-owned and partly-landed tasks/, /Drop grade is the pruning/,
  ])
  assertHas(lineOf(close, '- **Auto-execute, no asking**'), `${CLOSE} Auto-execute bullet`, [/guarded flip/, 'step 7.1',
    /new undated vault tasks \(`task-writer\.md` § 4c, ADR 0077\)/])
})

test('T9: open completes only a capture at pickup; save runs the guarded flip', () => {
  const open = readIf(OPEN)
  const pickup = slice(open, /^### `\/thread:open \[\[<task>\]\]`/, /^### /)
  const step3 = slice(pickup, /^3\. \*\*Complete the capture\*\*/, /^4\. /)
  assertHas(step3, `${OPEN} pickup step 3`, [
    /`tags:` include `thread`/,
    /task-writer\.md` § 4\b/,
    /Any other task stays at its status/,
    /close\/SKILL\.md` § A finished task closes itself/,
    /marks it done when the work passes its guard and otherwise leaves it open and reports it/,
    /set \(or replace\) `completed: <today>`/,
  ])
  assert.doesNotMatch(step3, /once the work lands/, `${OPEN} pickup step 3 must not promise an unconditional flip`)
  assert.doesNotMatch(step3, /sweep/i, `${OPEN} pickup step 3 must not promise a sweep`)
  assert.doesNotMatch(step3, /\bclear/i, `${OPEN} pickup step 3 must not clear a next-action field`)
  assertHas(slice(pickup, /^4\. /, /^$/), `${OPEN} pickup step 4`, ['task left open until close'])
  const save = slice(open, /^### `\/thread:open save`/, /^## /)
  assertHas(save, `${OPEN} save`, [/guarded flip of a finished task runs as at close/,
    /Nothing in the flow is asked: step 6 files new vault tasks undated \(ADR 0077\)/])
  assert.doesNotMatch(save ?? '', /menu|mark-done/, `${OPEN} save names no menu and no mark-done option`)
})

test('T10: orient skips the slot write only for a capture; CONTEXT and Why share one sentence', () => {
  const write = slice(slice(readIf(ORIENT), /^### 6\./, /^### 7\./), /^- \*\*The slot write\*\*/, /^- /)
  assertHas(write, `${ORIENT} § 6 slot write`, [/Skip the write when Hands-on\s+picks the task up/, /and it is a capture/])
  const ctx = slice(readIf('CONTEXT.md'), /^- \*\*Close\*\*/, /^- \*\*/)
  assertHas(ctx == null ? null : collapse(ctx), 'CONTEXT.md Close entry', [WHY])
  const why = slice(readIf(CLOSE), /^## Why this exists/, /^## /)
  assertHas(why == null ? null : collapse(why), `${CLOSE} § Why this exists`, [WHY])
})

test('T12: § Destinations routes an existing finished task', () => {
  const dest = slice(readIf(CLOSE), /^## Destinations/, /^## (?!Destinations)/)
  assertHas(lineOf(dest, '| An existing vault task this session finished'), `${CLOSE} Destinations row`, [
    '§ A finished task closes itself', '`completed: <today>`', 'Auto within the guard, else left open and reported',
  ])
  assertHas(lineOf(dest, '| Concrete follow-up actions'), `${CLOSE} follow-up row`, ['Auto, undated (`task-writer.md` § 4c)'])
})

const EDGE_LABELS = [
  'Condition evidence only in a compaction summary',
  'A task named only in THREAD.md lines this session wrote',
  'A picked-up capture or handoff doc names the task',
  'Orient Hands-on on a task note',
  'A capture without the `thread` tag',
  'A task worked but never opened',
  'A squash-merged PR',
  'A touched task already done or on hold',
  "The finished task was the thread's next step",
  "A capture's Resume prompt pasted into a fresh session",
  'A task this session only did bookkeeping on',
  'A branch whose tracking task flips this close',
  'A task that already carries `completed:`',
  'A carried fix this session worked',
  'A flip that lands owed',
  "A serial chain's task",
  'A loose end already tracked',
  'A follow-up he asked to be dated',
  'A follow-up whose project is ambiguous',
]

test('T13: the flip set is never the next task; edge cases are named', () => {
  const close = readIf(CLOSE)
  assertHas(lineOf(close, /^5\. \*\*Compute the full save set silently\*\*/), `${CLOSE} step 5`, [
    /it skips the flip set/, /the flip set and the left-open set/,
  ])
  const step4 = slice(close, /^4\. \*\*Compute the thread-update diff/, /^5\. /)
  assertHas(step4, `${CLOSE} step 4`, [
    /never naming a task in the flip set as the next step/,
    /fix the flip set and the left-open set first/,
  ])
  assert.ok(step4 != null && step4.indexOf('fix the flip set') < step4.indexOf('Resume instructions:'), `${CLOSE} step 4 fixes the flip set before the Resume bullet`)
  assertHas(lineOf(close, /^5\. \*\*Compute the full save set silently\*\*/), `${CLOSE} step 5 (carry-over)`, [
    /the flip set and the left-open set as step 4 fixed them/,
  ])
  const form = slice(slice(readIf(WRITER), /^## 4b\./, /^## 5\./), /^\*\*Close's form\.\*\*/, /^$/)
  assertHas(form == null ? null : collapse(form), `${WRITER} § 4b Close's form`, [
    /A task this close marks done\s+\(`close\/SKILL\.md` § A finished task closes itself\) is never the match/,
  ])
  const edge = slice(close, /^## Edge cases/, /^## (?!Edge)/)
  assert.ok(edge != null, `${CLOSE} § Edge cases is missing`)
  const lines = edge.split('\n')
  for (const label of EDGE_LABELS) {
    assert.ok(lines.some((l) => l.startsWith(`- **${label}`)), `${CLOSE} § Edge cases has no "${label}" bullet`)
  }
  const next = lines.find((l) => l.startsWith("- **The finished task was the thread's next step"))
  assertHas(next, `${CLOSE} edge case "next step"`, [/before the set-down/, /never handed a done task/])
  const pasted = lines.find((l) => l.startsWith("- **A capture's Resume prompt pasted into a fresh session"))
  assertHas(pasted, `${CLOSE} edge case "pasted Resume prompt"`, [/`First:` line closes the capture/, /route \(c\)/])
  const mention = lines.find((l) => l.startsWith('- **A task worked but never opened'))
  assertHas(mention, `${CLOSE} edge case "worked but never opened"`, [/this session did its work/, /only mentioned in chat[^.]*is not a candidate/])
  assert.doesNotMatch(mention ?? '', /a bare chat mention[^.]*left open/, 'a bare chat mention must not leave a row')
  const branch = lines.find((l) => l.startsWith('- **A branch whose tracking task flips this close'))
  assertHas(branch, `${CLOSE} edge case "tracking task flips"`, [/`Merge or retire <branch>` candidate/, /\(flipped done this close\)/])
  assert.doesNotMatch(branch ?? '', /ticked/, `${CLOSE} edge case "tracking task flips" names no ticked tracker`)
  const project = lines.find((l) => l.startsWith('- **A follow-up whose project is ambiguous'))
  assertHas(project, `${CLOSE} edge case "ambiguous project"`, [/task-writer\.md` § 4c decides it/, /never a question/, /in \[\[<Project>\]\] \(decided\)/])
})

test('T14: task-writer § 5 makes a capture taken mid-task name the worked task', () => {
  const body = slice(readIf(WRITER), /^## 5\./, /^## 6\./)
  assertHas(body, `${WRITER} § 5 template`, [/^Read first: <the worked task's note path, if any;/m])
  assertHas(body == null ? null : collapse(body), `${WRITER} § 5 The worked task`, [
    /\*\*The worked task\.\*\*/,
    /the Resume prompt's `Read first:` line names that task by its absolute path/,
    /route \(c\)/,
    /A § 2 re-capture keeps the line/,
  ])
})

// ---- T15-T18 (p50-3, ADR 0077): the filing rule, its guardrail, the glossary and the retired wording ----------------
// Each a pure check over the files map, so its control mutates one place and must fail.
const FILES = () => ({ [CLOSE]: readIf(CLOSE), [WRITER]: readIf(WRITER), [CONTEXT]: readIf(CONTEXT) })

// T15: task-writer § 4c files undated without asking, dedups first and decides the project (never asks it); § 1 points
// at it, and its one ADR 0054 ask (item 4's question) stands for stash and defer. Item 1's ask is designed out (p75-2):
// task-home's rule takes the longest `repos:` entry, and a tie falls through to items 2 to 4.
function check4c(F) {
  const out = []
  const s4c = slice(F[WRITER] ?? '', /^## 4c\./, /^## 5\./)
  if (s4c == null) return ['no § 4c']
  const flat = collapse(s4c)
  for (const p of ['undated', 'without asking', '`scheduled:`', '`due:`', 'Dedup first', '`already tracked: [[<task>]]`',
    'only when Lachy asks', 'ADR 0077', "the session's own project", 'closest to the follow-up\'s subject',
    'named on the `tasks filed:` line', "§ 1.5's umbrella", "the chain's project", 'no marker']) {
    if (!flat.includes(p)) out.push(`§ 4c lacks ${p}`)
  }
  if (flat.includes('AskUserQuestion')) out.push('§ 4c names AskUserQuestion')
  if (PLAIN_ASK.test(flat)) out.push('§ 4c holds a plain ask')
  const s1 = collapse(slice(F[WRITER] ?? '', /^## 1\./, /^## 2\./) ?? '')
  if (!s1.includes("A follow-up filed under § 4c never stops on item 4's question")) out.push('§ 1 lacks its § 4c pointer')
  if (!s1.includes('`AskUserQuestion` offering the likely notes')) out.push('§ 1 lacks its ADR 0054 anchor')
  return out
}
test('T15: task-writer § 4c files undated without asking, dedups first and decides the project', () => {
  assert.deepEqual(check4c(FILES()), [])
})
test('T15 control: § 4c without its decided project fails', () => {
  const F = FILES()
  const cut = F[WRITER].replace(/- \*\*The project, decided\.\*\*[\s\S]*?(?=- \*\*Shape\.\*\*)/, '- **The project.** Resolve it by § 1.\n')
  assert.notEqual(cut, F[WRITER], 'the decided-project bullet is there to cut')
  assert.ok(check4c({ ...F, [WRITER]: cut }).some((x) => /the session's own project/.test(x)))
})
test("T15 control: § 1 without its § 4c pointer or item 4's ask fails", () => {
  const F = FILES()
  for (const [from, miss] of [[/never stops on\s+item 4's question/, '§ 4c pointer'], [/`AskUserQuestion`\s+offering the likely notes/, 'ADR 0054 anchor']]) {
    const cut = F[WRITER].replace(from, 'stops')
    assert.notEqual(cut, F[WRITER], `${from} is there to cut`)
    assert.ok(check4c({ ...F, [WRITER]: cut }).some((x) => x.endsWith(miss)), `${from} cut should miss ${miss}`)
  }
})

// T16: the Guardrails bullet and the description file follow-ups undated; the old gate's wording is gone.
function checkGuard(F) {
  const out = []
  const close = F[CLOSE] ?? ''
  const guard = lineOf(close, '- **File only real follow-ups, undated**') ?? ''
  for (const p of [/is filed without asking \(`task-writer\.md` § 4c, ADR 0077\)/, /a dated task only on his word \(ADR 0077 d2\)/,
    /\*\*Filing\*\*; ADR 0058\) is one such/, /a task short of the guard is left open and reported/]) {
    if (!p.test(guard)) out.push(`Guardrails bullet lacks ${p}`)
  }
  if (!(lineOf(close, 'description:') ?? '').includes('it files follow-up tasks undated without asking (ADR 0077)')) out.push('description')
  if (close.includes("Don't create tasks unsolicited")) out.push("close still says Don't create tasks unsolicited")
  return out
}
test('T16: the Guardrails bullet and the description file follow-ups undated', () => {
  assert.deepEqual(checkGuard(FILES()), [])
})
test('T16 control: the old guardrail back fails', () => {
  const F = FILES()
  assert.ok(checkGuard({ ...F, [CLOSE]: F[CLOSE].replace('- **File only real follow-ups, undated**', "- **Don't create tasks unsolicited**") }).length > 0)
})

// T17: CONTEXT.md's Continuation entry carries the held glossary edit (commit 54e1277): a loose end is filed undated.
function checkContinuation(F) {
  const entry = collapse(slice(F[CONTEXT] ?? '', /^- \*\*Continuation\*\*/, /^- \*\*/) ?? '')
  return ["which is filed as an undated task in its project's list without asking",
    'A task with a date is filed only when Lachy asks for it.'].filter((p) => !entry.includes(p)).map((p) => `Continuation lacks ${p}`)
}
test("T17: CONTEXT.md's Continuation entry files a loose end undated", () => {
  assert.deepEqual(checkContinuation(FILES()), [])
})
test('T17 control: the task menu back in the Continuation entry fails', () => {
  const F = FILES()
  const old = F[CONTEXT].replace("which is filed as an undated task in its project's list without\n  asking", 'which reaches the task menu as before')
  assert.notEqual(old, F[CONTEXT])
  assert.equal(checkContinuation({ ...F, [CONTEXT]: old }).length, 1)
})

// T18: the retired gate's wording is nowhere in close (every site round 1 listed).
const RETIRED = ['task menu', "step 6's menu", 'mark-done option', 'mark-done question', 'Propose first', 'proposed as a task',
  'suppress a task proposal', 'none proposed']
const stale = (F) => RETIRED.filter((p) => collapse(F[CLOSE] ?? '').includes(p))
test('T18: close holds none of the retired gate wording', () => {
  assert.deepEqual(stale(FILES()), [])
})
test('T18 control: a task menu put back fails', () => {
  const F = FILES()
  assert.deepEqual(stale({ ...F, [CLOSE]: `${F[CLOSE]}\nloose ends reach the task menu.\n` }), ['task menu'])
})
