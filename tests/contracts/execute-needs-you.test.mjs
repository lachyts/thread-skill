// A rollout lead never holds a turn on a question while work is in flight (p16-1). An open question holds the
// turn, so every Workflow-completion and background-command notification queues behind it and neither the Stop
// driver nor the heartbeat can act: the 2026-10-05 overnight stall. Pins the prose an LLM lead follows in
// skills/execute/SKILL.md: § 6.5's rule (no question tool while a task call, an integrate call, a background
// Integration command or a merge hold is live: the bar is anything live, and in the loop that means a turn that
// ends `halted` or `done`), the needs-you items (a gate sign-off, an undecided RACE or UNVERIFIED, a set-aside
// only a person moves on, a merge hold's release, any other § 7 halt), a set-aside's act and label read from
// `inputs`' `humanFix` (ADR 0035: the script names the one fix, so the prose re-derives no cause and keeps no rule
// list), the answered set-asides (under a pause, `awaiting repair`, `left`), and
// a halt's fixed act (so two sessions word one item alike), the engine's needs-human question shown on the item's
// detail line, every item's act shown in the block (an act the item text lacks is its first `→` line), where the
// `## Needs-you log` lives in the rollout note and that it is the Standing approval's ledger alone, the turn
// ending `waiting`, the report's `Needs you:` block, the answers' existing routes, § 3.7's and § 7's sign-off,
// the § 8 guardrail and the Don't, CONTEXT.md's glossary entry, and no other ask site outside § 6.5, § 8 and the
// Don'ts but the exact exemptions below. p30-3 adds (f): a PR hold (`next`'s `holdUntil`) that waits on Lachy, an item
// on every turn whatever the halt, never also (e).
//
// ADR 0075 d2 (P41-5): no rollout notifies Lachy. A needs-you item is listed, never pushed: no PushNotification, no
// ntfy, no *Push once* dedupe, retry or not-sent rule, in execute, its Legs (legs.md) or close's Leg close; the
// `## Needs-you log`'s push lines an earlier engine wrote are inert history.
//
// A separate file from execute-queue.test.mjs (p12-9's rule count stays its own), the same shape as
// execute-signed-gate.test.mjs: every rule lives in one function, checkNeedsYou(skill, context), that returns
// named failures, so the real text and the controls run through identical logic; each control mutates the real
// text in one place and must fail with exactly its rule. Reads files only. Behaviour (a lead obeying it) is an
// eval.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, read, section, slice } from '../lib/contract-text.mjs'

const real = read('skills/execute/SKILL.md')
const realContext = read('CONTEXT.md')
const realLegs = read('skills/execute/legs.md')
const realClose = read('skills/close/SKILL.md')

const S1 = /^### 1\. /
const S37 = /^### 3\.7\. /
const S45 = /^### 4\.5\. /
const S6 = /^### 6\. /
const S65 = /^### 6\.5\. /
const S7 = /^### 7\. /
const S8 = /^### 8\. /
const DONTS = /^## Don'ts/
const COMPLETE = /^## Complete/

// A bold-labelled paragraph inside a section: from its label line to the next bold label at column 0 (its list
// items and fenced lines included), collapsed.
function labelled(text, sectionRe, label) {
  const lines = (section(text, sectionRe) ?? '').split('\n')
  const i = lines.findIndex((l) => l.startsWith(`**${label}`))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^\*\*[A-Z`]/.test(l))
  return collapse(lines.slice(i, j < 0 ? undefined : j).join('\n'))
}
const before = (hay, a, b) => hay.indexOf(a) >= 0 && hay.indexOf(b) >= 0 && hay.indexOf(a) < hay.indexOf(b)

// One kind of the collapsed *Needs-you items* list: from its `- (x) **…**` head to the next kind's head, or ''.
function kind(items, head) {
  const i = items.indexOf(head)
  if (i < 0) return ''
  const j = items.indexOf(' - (', i + head.length)
  return items.slice(i, j < 0 ? undefined : j)
}

// The ask sites allowed outside § 6.5, § 8 and the Don'ts, exactly: a hit must lie inside one of these.
const EXEMPT = [
  'list the matches and ask which** (the question tool only with nothing live in this session, § 6.5)', // § 1
  'fail with a message asking the user to provide one', // § 3's config table
  'never the question tool while anything is live', // § 3.7
  '`/thread:repair` asks Lachy', // § 4.5 step 1.2
  'the sign-off form never calls the question tool', // § 4.5 step 5 (ADR 0034)
  'Legacy in-conversation playbook', // Protocol versions
]
const ASKS = [/AskUserQuestion/g, /in-conversation/gi,
  /\bask(?:s|ed|ing)?\s+(?:the user|the human|lachy|him|for|which)\b/gi, /question tool/gi]

// The one span of the three files allowed to name a push channel or a push record: the inert history of the
// `## Needs-you log`, exactly. Lines an earlier engine wrote, read by nothing.
const INERT = 'Lines an earlier engine wrote (`pushed via push:`, `pushed via ntfy:`, `push failed:`, `pushed:`) stay as inert history that nothing reads.'
// The phrases that promise a needs-you push (ADR 0075 d2 removes every one).
const PUSH_PHRASES = [/PushNotification/, /ntfy/i, /\*Push once\*/, /\bpushed once\b/i, /\bpush it once\b/i, /\bone push\b/i,
  /\bpushes it once\b/i, /\bstill pushed\b/i, /\bpushed again\b/i, /needs-you push/i, /\bpushes its outcome\b/i, /\bprinted and pushed\b/i]
// legs § Complete's git-sense pushes, exactly: every `push`, `pushes` or `pushed` there lies inside one of these.
const COMPLETE_GIT_PUSHES = ['the chain never pushes', 'open a PR from them, or push them']

// Every promised push in `text` (collapsed), outside the exact inert-history sentence.
function pushPromises(text) {
  const flat = collapse(text).split(INERT).join(' ')
  return PUSH_PHRASES.filter((re) => re.test(flat)).map(String)
}

// Every push word in legs § Complete that lies in neither of its git-sense spans.
function strayCompletePushes(legs) {
  const complete = collapse(section(legs, COMPLETE) ?? '')
  const spans = COMPLETE_GIT_PUSHES.flatMap((e) => {
    const out = []
    for (let i = complete.indexOf(e); i >= 0; i = complete.indexOf(e, i + 1)) out.push([i, i + e.length])
    return out
  })
  const hits = []
  for (const m of complete.matchAll(/\bpush(?:es|ed)?\b/gi)) {
    const at = m.index
    const end = at + m[0].length
    if (!spans.some(([s, e]) => s <= at && end <= e)) hits.push(complete.slice(Math.max(0, at - 40), end + 40))
  }
  return hits
}

// Every ask outside § 6.5, § 8 and the Don'ts that no exemption covers.
function strayAsks(skill) {
  let rest = skill
  for (const re of [S65, S8, DONTS]) {
    const s = section(rest, re)
    if (s) rest = rest.replace(s, '')
  }
  rest = collapse(rest)
  const spans = EXEMPT.flatMap((e) => {
    const out = []
    for (let i = rest.indexOf(e); i >= 0; i = rest.indexOf(e, i + 1)) out.push([i, i + e.length])
    return out
  })
  const hits = []
  for (const re of ASKS) {
    for (const m of rest.matchAll(re)) {
      const a = m.index
      const b = a + m[0].length
      if (!spans.some(([s, e]) => s <= a && b <= e)) hits.push(rest.slice(Math.max(0, a - 40), b + 40))
    }
  }
  return hits
}

// Named failures for the needs-you prose; [] means every rule holds.
function checkNeedsYou(skill, context = realContext, legs = realLegs, close = realClose) {
  const fails = []
  const s65 = section(skill, S65) ?? ''
  const lead = collapse(s65.split('\n').slice(1).find((l) => l.trim()) ?? '')
  const rule = labelled(skill, S65, 'The rule.')
  const items = labelled(skill, S65, 'Needs-you items.')
  const log = labelled(skill, S65, 'Where the log lives.')
  const turn = labelled(skill, S65, 'The turn.')
  const answers = labelled(skill, S65, 'Answers.')
  const kindB = kind(items, '- (b) **An undecided RACE or UNVERIFIED**')
  const kindC = kind(items, '- (c) **A set-aside only a person moves on**')
  const kindD = kind(items, "- (d) **A merge hold's release**")
  const kindE = kind(items, '- (e) **Any other § 7 halt**')
  const kindG = kind(items, '- (g) **An unacked git-env trip**')
  const kindF = kind(items, '- (f) **A PR hold that waits on Lachy**')
  const s37 = collapse(section(skill, S37) ?? '')
  const s45raw = section(skill, S45) ?? ''
  const s6raw = section(skill, S6) ?? ''
  const s6 = collapse(s6raw)
  const s7raw = section(skill, S7) ?? ''
  const s8 = collapse(section(skill, S8) ?? '')
  const donts = collapse(section(skill, DONTS) ?? '')

  // no-ask-in-flight: the lead never calls the question tool (AskUserQuestion in Claude Code, the harness's own
  // ask tool elsewhere) while any of the four live kinds stands. The bar is anything live, never the turn's state:
  // before the loop's first launch nothing is live (§ 1's exemption), and in the loop it waits for a `halted` or
  // `done` turn with nothing live, in *The rule* and *The turn* alike.
  if (!rule.includes('never calls the question tool') || !rule.includes('`AskUserQuestion` in Claude Code') ||
    !rule.includes("elsewhere the harness's own ask-the-user tool") ||
    !['a task call', 'an integrate call', 'a background Integration command', 'a merge hold'].every((k) => rule.includes(k)) ||
    !rule.includes('The bar is anything live: the question tool waits until nothing is.') ||
    !rule.includes("Before the loop's first launch nothing is live yet, so § 1's which-rollout question may use it.") ||
    !rule.includes('In the loop it waits for a turn that ends `halted` or `done` with nothing live') ||
    !turn.includes('In the loop, only a turn ending `halted` or `done` with nothing live may put a question to Lachy')) {
    fails.push('no-ask-in-flight')
  }

  // no-push (ADR 0075 d2): § 6.5's lead-in lists each item and never pushes it; execute, legs.md and close hold no push
  // channel (PushNotification, ntfy), no *Push once* and no phrase that promises a needs-you push, outside the one
  // exact inert-history sentence; and every push word in legs § Complete is one of its two git-sense spans.
  if (!lead.includes("it is listed in the report's `Needs you:` block for a sitting Lachy, its state stays in the rollout and task notes, and it is never pushed (ADR 0075 d2); the queue runs on without his answer.") ||
    pushPromises(skill).length || pushPromises(legs).length || pushPromises(close).length ||
    strayCompletePushes(legs).length) {
    fails.push('no-push')
  }

  // ledger: the `## Needs-you log` is the Standing approval's ledger alone. Its one writer is approve-gates --standing,
  // which appends its `signed under the standing approval:` lines under the note lock (the month line's ledger); the
  // lead writes nothing there; the push lines an earlier engine wrote stay as inert history nothing reads.
  if (!log.includes("`## Needs-you log` is the Standing approval's ledger") ||
    !log.includes('Its one writer is `reconcile-rollout.py approve-gates --standing`') ||
    !log.includes('signed under the standing approval:') || !log.includes("the month line's ledger (§ 3.7)") ||
    !log.includes('The lead writes nothing there.') || !log.includes(INERT) ||
    /lead-written|append(?:s)? `- <now> \[\[<slug>\]\] pushed/.test(log)) {
    fails.push('ledger')
  }

  // kinds: (a) a gate sign-off from `## Gated inputs (awaiting sign-off)`; (b) an undecided RACE or UNVERIFIED from
  // `raceHold` (not one whose re-verify still runs here); (c) every set-aside at its run or at Integration whose
  // `inputs` reports a non-null `humanFix` (ADR 0035: the script names the cause's one fix), a gate (a), a RACE (b) and
  // an `autoRetryError` (e) placed, and a null `humanFix` named the lead's own re-entry; (d) a merge hold's release,
  // whose gated item names no act, so its act is its first `→` line; (e) any other § 7 halt. (c) keeps no list of the
  // causes it includes: `humanFix` is the membership. Every item names what Lachy does: an act the item text lacks is
  // its first `→` line.
  if (!items.includes('`## Gated inputs (awaiting sign-off)`') || !items.includes('`[[<slug>]] sign off gated input: <gate>`') ||
    !items.includes("(`next`'s `raceHold`, except a RACE whose re-verify this session still runs") ||
    !items.includes('`[[<slug>]] RACE undecided: decide with /thread:repair [[<rollout>]]`') ||
    !items.includes('`[[<slug>]] UNVERIFIED undecided: decide with /thread:repair [[<rollout>]]`') ||
    !kindC.includes('every `setAside` entry at its run or at Integration whose `lead-integrate.py inputs`') ||
    !kindC.includes('reports a non-null `humanFix`') ||
    !kindC.includes('A gate-pending entry is (a), an entry in `raceHold` is (b), and a non-empty `autoRetryError` is (c) too, through its `humanFix` H12 (ADR 0048: no halt).') ||
    !kindC.includes("A null `humanFix` is the lead's own re-entry") ||
    /It includes:|plan-blocked with `max_plan_rounds` spent|blocked at its run with `autoRevise/.test(kindC) ||
    !items.includes('`[[<slug>]] gated: awaiting merge approval for [[<slug>]] (PR #N)`') ||
    !items.includes('`[[<slug>]] review required: approve PR #N (<url>)`') || !items.includes('**Any other § 7 halt**') ||
    !kindD.includes('The gated item names no act, so its first `→` line is its act, `→ go ahead or decline the merge`; the review-required item names its own, `approve PR #N (<url>)`.') ||
    !items.includes("An act the item text lacks ((d)'s gated hold and every (f) item) is its first `→` line, above any other detail") ||
    /\bAct `[^`]*`; what\b/.test(items)) {
    fails.push('kinds')
  }

  // turn-waiting: while anything is live the turn ends `waiting`, a needs-you item never halts it, and the block
  // ends on no question; § 4.5 step 1.6 never ends a turn on an open question.
  const step16 = collapse(s45raw.split('\n').find((l) => /^\s+6\. End the turn `waiting`/.test(l)) ?? '')
  if (!turn.includes('While anything is live the turn ends `waiting`') ||
    !turn.includes('a needs-you item never turns a turn `halted`') || !turn.includes('never a closing question') ||
    !step16.includes('never on an open question (§ 6.5)')) {
    fails.push('turn-waiting')
  }

  // report-block: § 6's template lists `Needs you (listed until resolved; …)` before the approve-gates line, before
  // `Held:`; the old gate-pending heading is gone; the Integration set-aside ([[task-i]], merge-task's exit-4 text) has
  // its needs-you line inside the block, and [[task-h]]'s Set aside line says why it has none (a plain rejection,
  // autoRevise); a review-blocked needs-human stop ([[task-n]], round 1, below the cap) reads `humanFix`'s `answer the
  // question` with the engine's question on the `→` line under it, never a raise; the gated merge hold's item
  // ([[task-g]]) carries its act on the `→` line under it; a turn that adds an item prints the report; the block is
  // derived from the current state on every turn, never rebuilt from the log, and a resolved item drops out of it.
  const lines6 = s6raw.split('\n')
  const iNeeds = lines6.findIndex((l) => l.startsWith('Needs you ('))
  const iGate = lines6.findIndex((l) => l.includes('approve-gates --tasks task-k'))
  const iHeld = lines6.findIndex((l) => l.startsWith('Held:'))
  const iTaskI = lines6.indexOf('- [[task-i]] set aside at Integration (blocked, Blocker diagnosis run 1): hand back or defer with /thread:repair [[<rollout-slug>]]')
  const iTaskH = lines6.findIndex((l) => l.startsWith('- at its run: [[task-h]] — blocked (plain rejection, autoRevise'))
  const iTaskN = lines6.indexOf('- [[task-n]] set aside at its run (review-blocked, Review-blocked feedback run 1): answer the question with /thread:repair [[<rollout-slug>]]')
  const iAsideN = lines6.indexOf('- review-blocked: [[task-n]] — a needs-human question (see "## Needs you")')
  const iTaskG = lines6.indexOf('- [[task-g]] gated: awaiting merge approval for [[task-g]] (PR #9)')
  if (!(iNeeds >= 0 && iNeeds < iGate && iGate < iHeld) || s6raw.includes('Gate-pending (awaiting YOUR sign-off') ||
    lines6[iNeeds] !== 'Needs you (listed until resolved; the queue runs on without your answer — § 6.5):' ||
    !(iNeeds < iTaskI && iTaskI < iHeld) || !(iTaskH >= 0 && iTaskH < iNeeds) ||
    !(iNeeds < iTaskN && iTaskN < iHeld) || lines6[iTaskN + 1] !== '  → asks: <its needsHuman question, verbatim>' ||
    !(iNeeds < iTaskG && iTaskG < iHeld) || lines6[iTaskG + 1] !== '  → go ahead or decline the merge' ||
    !(iAsideN >= 0 && iAsideN < iNeeds) ||
    !s6.includes('(at a halt, a merge hold, completion, or a turn that adds a needs-you item, § 6.5)') ||
    !items.includes('from the current state, never from `## Needs-you log`') || !items.includes('drops out of the block')) {
    fails.push('report-block')
  }

  // sign-off: § 3.7 presents a gate as a needs-you item, never through the question tool while anything is live;
  // § 7's awaiting-sign-off stop (ADR 0034) lists each gate in the `Needs you:` block, and § 4.5 step 5's sign-off form
  // never calls the question tool: its turn ends `halted`, the session holds nothing, and Lachy answers in chat.
  const signOff7 = collapse(s7raw.split('\n').find((l) => l.startsWith('- `next` reports `halt: awaiting-sign-off`')) ?? '')
  const step5 = collapse(s45raw.slice(Math.max(0, s45raw.indexOf('5. **Completion.**')), s45raw.indexOf('**Lost call.**')))
  if (!s37.includes('Present each gate **verbatim** as a needs-you item (§ 6.5)') ||
    !s37.includes('never the question tool while anything is live') || !signOff7.includes('`Needs you:` block') ||
    !step5.includes('the sign-off form never calls the question tool')) {
    fails.push('sign-off')
  }

  // guardrails: the § 8 bullet and the Don't. The Don't bars every route to Lachy (a push, a message, a mail), naming
  // no tool, and the old dedupe Don't is gone.
  if (!s8.includes("- **No question tool while work is in flight** (§ 6.5): an open question holds the turn, so neither the Stop hook nor the heartbeat runs and every notification queues; needs-you items go in the report's `Needs you:` block.") ||
    !donts.includes("- Never call the question tool (`AskUserQuestion`, or the harness's own ask tool) while a task call, an integrate call, a background Integration command or a merge hold is live, and never send Lachy a push, a message or a mail about a rollout, by any route: a needs-you item is listed (§ 6.5, ADR 0075 d2).") ||
    /a `## Needs-you log` line already names/.test(donts)) {
    fails.push('guardrails')
  }

  // no-other-ask: outside § 6.5, § 8 and the Don'ts, every AskUserQuestion, in-conversation, "ask the user / for /
  // which / Lachy …" and "question tool" lies inside an exact exemption.
  if (strayAsks(skill).length) fails.push('no-other-ask')

  // log-placement: `## Needs-you log` is created at the note's end, below `## Queue`, and its lines are appended
  // inside it (a line under `## Race log`, `## Notes` or `## Git-env log` would be read as a hold, a decision or a
  // trip); `_schedule_positions` reads its links but the first link wins; no item carries a log mark.
  if (!log.includes("created on first use at the note's end, below `## Queue`") || !log.includes('appended inside that section') ||
    !['`## Race log`', '`## Notes`', '`## Git-env log`', '`_schedule_positions`', 'first link wins'].every((k) => log.includes(k)) ||
    !items.includes('ever carries the log marks `git-env trip`, `git-env ack`, `lane hold`, `lane ack` or `RACE decided:`')) {
    fails.push('log-placement')
  }

  // set-aside-fix: (c)'s question is read, never chosen, so two sessions word one block alike: <where> from
  // `setAsideAt`, then `humanFix`'s label and act verbatim (ADR 0035: lead-integrate.py's one fix per cause, so the
  // lead never re-derives a cause, never picks an act and keeps no numbered rule list), its `→` detail `humanFix.detail`,
  // and a new block (a new run, or `ask <k>` after a spent answer) a new item.
  if (!kindC.includes('`[[<slug>]] set aside <where> <humanFix.label>: <humanFix.act> with /thread:repair [[<rollout>]]`') ||
    !kindC.includes('never chosen, so two sessions word one block alike') ||
    !kindC.includes("`<where>` is `at Integration` when the entry's `setAsideAt` is `integration`, else `at its run`") ||
    !kindC.includes("the label and the act are `humanFix`'s, verbatim") ||
    !kindC.includes('so the lead never re-derives a cause or chooses a fix') ||
    !kindC.includes('Its `→` detail is `humanFix.detail`.') ||
    !kindC.includes('its `ask <k>` makes an identical re-block after a spent answer a new item too.') ||
    /the first of these that applies|<fix>|`raise <field>, hand back or defer`|writes nothing, so it changes no item text/.test(kindC) ||
    /^ {4}[1-4]\. /m.test(kind(s65, '- (c) **A set-aside only a person moves on**'))) {
    fails.push('set-aside-fix')
  }

  // needs-human-shown: the question the engine stopped on (p16-3's `needsHuman`, the task note's `## Needs you`)
  // reaches Lachy. It goes verbatim on a `→` line under the item whenever the entry carries one, never on the
  // item line (the item text stays fixed), because a review judge's stop opens its section with a feedback bullet;
  // (c) says so for such an entry, so the block carries the question the engine stopped on.
  if (!items.includes('never on the item line, so the item text stays fixed') ||
    !items.includes("an entry's `needsHuman` question, verbatim, on its own `→` line whenever the entry carries one") ||
    !items.includes("for a review judge's stop the section's first line is a feedback bullet, never the question") ||
    !kindC.includes('For an entry that carries `needsHuman`, that question shows verbatim on its own `→` line (below), so the block carries the question the engine stopped on.')) {
    fails.push('needs-human-shown')
  }

  // halt-act: (e)'s act is fixed per halt and stays in its item text, never taken from § 7's prose (whose remedies are
  // prose, not commands); a red RACE re-verify's halt is (b), never also (e), so it is one item.
  if (!kindE.includes('`[[<rollout>]] halted (<YYYY-MM-DD>): <reason>: <act>`') ||
    !kindE.includes("never taken from § 7's prose") ||
    !kindE.includes('`decide with /thread:repair [[<rollout>]]` for `git-env canary failed`') ||
    !kindE.includes("not a git-env trip's halt, which is (g)") ||
    !kindE.includes('`see /thread:status [[<rollout>]], fix it and re-invoke` for every other') ||
    !kindE.includes("the red re-verify's included, which is (b)") || kindE.includes('the command § 7 names') ||
    !kindB.includes("A RACE revert that did not land (`next`'s `mainRed`; `RACE: the revert of [[<slug>]] did not land: …`, § 7) is this item, never (e), with `→ main red: the whole rollout is held until you decide`: its `## Race log` line keeps the task in `raceHold`, so it is one item.")) {
    fails.push('halt-act')
  }

  // answers: an answer takes the route that already exists for it; a declined gate (§ 3.7), a declined `--gated`
  // merge (§ 4.5 *Merge hold*, the lead's own set-aside) and an answer repair recorded as `hand-back` (step 1.2's
  // *Recorded answer*, ADR 0035) are named before the `/thread:repair` catch-all, so § 6.5 never contradicts them.
  const rest = 'anything else goes through `/thread:repair`'
  if (!answers.includes('by the route that already exists for it') ||
    !before(answers, "is handed back by step 1.2's *Recorded answer* once nothing is paused", rest) ||
    !before(answers, 'a declined gate defers the task or leaves it set aside (§ 3.7)', rest) ||
    !before(answers, 'a declined `--gated` merge is set aside at Integration with `merge declined at the --gated hold` by the lead itself (§ 4.5 *Merge hold*)', rest)) {
    fails.push('answers')
  }

  // answered-items (ADR 0035): an answered set-aside is treated by its form. Under a pause step 1.2 is skipped, so an
  // entry whose way back is the lead's own (a null `humanFix`, a `hand-back` answer included) waits for the reinstate and
  // is never listed; an `awaiting repair` answer is an item (`finish the recorded answer`); a `left` one is listed like
  // any other, though its item text can change once answered (a `## Needs you` question's text becomes `set aside …`).
  if (!kindC.includes('under a pause step 1.2 is skipped, so such an entry waits for the reinstate and stays excluded, a `hand-back` answer included') ||
    !kindC.includes('An `awaiting repair` answer is an item whose act is `finish the recorded answer`;') ||
    !kindC.includes('an item whose `answerRecorded.form` is `left` is listed like any other: Lachy said leave it') ||
    !kindC.includes('its text is not always the item he answered')) {
    fails.push('answered-items')
  }

  // hold-until (p30-3; vault-grammar § Hold until): every `holdUntil` entry that holds and waits on Lachy (a CLOSED PR,
  // an unreadable hold) is an (f) item on every turn, whatever the halt, with fixed item text and its act as its first
  // `→` line; an approved queue released as a plain hold names its act the same way; § 6.5's lead-in derives it from
  // `next`'s `holdUntil`, step 1.1 names it, (e) excludes the hold_until halt (one item), and (c)'s null-humanFix
  // entries wait for the release under a PR hold, as for the reinstate under a pause.
  const step11 = collapse(s45raw.split('\n').find((l) => /^ {3}1\. Run `python3/.test(l)) ?? '')
  if (!kindF.includes('every `holdUntil` entry with `held: true` and `waits: you`, on every turn, whatever the halt') ||
    !kindF.includes('`[[<note>]] hold_until needs you: <pr> closed unmerged` for a CLOSED PR') ||
    !kindF.includes('`[[<note>]] hold_until needs you: unreadable` for an unreadable hold') ||
    !kindF.includes('A step 1.5 halt on it is this item, never (e), so it is one item.') ||
    !kindF.includes('Its first `→` line is its act, `→ remove or fix hold_until on [[<note>]]`, and the entry\'s `url` (CLOSED) or `error` (unreadable) is the `→` line under it') ||
    !kindF.includes('its first `→` line its act, `→ leave it, or pause [[<rollout>]] and run /thread:schedule <project> --regenerate` (it has run) or `→ run /thread:schedule <project> for the tasks filed since` (nothing of its own left)') ||
    !items.includes("this turn's `next` output (its `setAside` entries, `raceHold` and `holdUntil`;") ||
    !kindE.includes('not a hold_until halt, which is (f)') ||
    !kindC.includes('and under a PR hold (step 1.2) it waits for the release') ||
    !step11.includes('is an (f) needs-you item on this turn (§ 6.5), whatever the halt')) {
    fails.push('hold-until')
  }

  // git-env-item (ADR 0046): an unacked git-env trip is an item of its own on every turn, whatever the halt (a lane hold
  // need never halt), keyed by the stamp of the hold's first unacked trip line, so a trip after an ack is a new item; a
  // git-env trip's halt is this item, never (e), and no item carries the trip mark.
  if (!kindG.includes("while `gitEnvHold` is non-empty, on every turn, whatever the halt") ||
    !kindG.includes("`[[<rollout>]] the shared checkout changed (<the stamp of the hold's first unacked trip line>): decide with /thread:repair [[<rollout>]]`") ||
    !kindG.includes('The stamp keys it: a trip after an ack is a new item.') ||
    !kindG.includes("A git-env trip's halt (§ 7) is this item, never (e)")) {
    fails.push('git-env-item')
  }

  // glossary: CONTEXT.md defines the term, with its block, its log, § 6.5 and an Avoid list, so later tasks reuse it,
  // says the lead never pushes it (ADR 0075 d2), names the log as the Standing approval's ledger, and tells the rollout
  // note's `## Needs-you log` apart from the task note's `## Needs you` (p16-3, the engine's question), two near-identical
  // section names; no ntfy, no bounded retry and no interim P41-5 clause stand.
  const entry = collapse(slice(context, /^- \*\*Needs-you item\*\*/, /^(- \*\*|#)/) ?? '')
  if (!['`Needs you:` block', '`## Needs-you log`', 'execute § 6.5', '_Avoid_: pending question, ask item',
    'never pushes it (ADR 0075 d2)', 'signed under the standing approval:'].every((k) => entry.includes(k)) ||
    /ntfy|retried at most once more|Until P41-5/i.test(entry) ||
    !entry.includes("never the task note's `## Needs you` (p16-3), which holds the question the engine stopped on")) {
    fails.push('glossary')
  }
  // changed-for-you (ADR 0080 d5): (i) lists, on every turn, every open row `merge-settings.py rows` reads (a read), its
  // unconfirmed ones included, worded alike in every session, with its before, after and undo on `→` lines; `rows` reads
  // the root and all of Archive/, and needs-you gathers the same rows across every rollout (p47-16); it stays open until
  // the setting is restored or the row dismissed, and it is never pushed.
  const kindI = kind(items, '- (i) **A merge setting changed for you**')
  if (!kindI.includes('every row of `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/merge-settings.py rows --tasks-dir <dir> --rollout <rollout-note>` (a read)') ||
    !kindI.includes('its `unconfirmed` ones included') ||
    !kindI.includes('`[[<slug>]] merge setting changed for you: <change>: restore or dismiss with /thread:repair [[<rollout>]]`') ||
    !kindI.includes('`→ before: <its before>`, `→ after: <its after>` and `→ undo: <its undo>` lines under it') ||
    !kindI.includes("`rows` reads the tasks dir's root and all of `Archive/`, so an archived task note's row stays listed") ||
    !kindI.includes('`unfinished-rollout.py needs-you` gathers the same rows across every rollout, archived ones included, as `merge-setting` items') ||
    !kindI.includes('stays open until the setting is restored or the row dismissed') ||
    !kindI.includes('it is never pushed (ADR 0075 d2)')) {
    fails.push('changed-for-you')
  }
  // felt-check (p52-2, ADR 0081 d3): (j) lists, on every turn, every row `felt-check --list --rollout` reads (a read), an
  // open check and a carried fix's try-again, worded alike in every session; it never holds the merge and is never
  // pushed; the lead runs the verb only on his answer, and *Answers.* routes his words there. An open row on a task that
  // is not a carried fix is first the Stops pass's (p72-1), and the lead still lists it and never records its own reading;
  // one that pass left to an agent's open task (p72-9) is no item, and is his again once that task has ended.
  const kindJ = kind(items, '- (j) **A Felt check to try**')
  if (!kindJ.includes('every row of `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py felt-check --list --rollout <rollout-note>` (a read)') ||
    !kindJ.includes('`[[<slug>]] felt check open: <text>: try it by hand, then felt-check --task <slug> --passed|--failed "<what you saw>"`') ||
    !kindJ.includes('`[[<slug>]] felt check again: <text>: try it by hand, then felt-check --task <slug> --passed|--failed "<what you saw>"`') ||
    !kindJ.includes('is never pushed (ADR 0075 d2)') || !kindJ.includes('only on his answer, never on its own reading') ||
    !kindJ.includes('is first the Stops pass\'s (p72-1') || !kindJ.includes('still never records its own reading') ||
    !kindJ.includes('to a task F an agent makes it in (`tasked`, p72-9)') ||
    !kindJ.includes('(a read) but one that reads `waits on [[F]]`') ||
    !kindJ.includes('A row that reads `<slug>: felt check waits on [[F]]: <text>` (its `agentTask`: F is still open) is no item') ||
    !kindJ.includes('Once F has ended with the check still open, the row reads `open` and is his') ||
    !items.includes('the open Felt checks of its task notes (`felt-check --list`, for (j))') ||
    !answers.includes('his Felt check runs `felt-check --task <slug> --passed|--failed "<his words>"` ((j))')) {
    fails.push('felt-check')
  }
  return [...new Set(fails)]
}

test('execute § 1, § 3.7, § 4.5, § 6, § 6.5, § 7, § 8, the Don\'ts, legs.md, close and CONTEXT.md hold every needs-you rule', () => {
  assert.deepEqual(checkNeedsYou(real), [], `stray asks: ${JSON.stringify(strayAsks(real), null, 1)}; push promises: ${JSON.stringify([pushPromises(real), pushPromises(realLegs), pushPromises(realClose), strayCompletePushes(realLegs)])}`)
})

// lead-integrate.py's _raise_field (the Human fix's H9, ADR 0035) names each budget by what its source run is, so each
// opening it reads (NO_BUDGET_OPENINGS, PLAN_BUDGET_OPENINGS) must still be the text its writer writes: an engine or lead
// rewording fails here, never silently as a push naming the wrong fix. Its needs-human exclusion reads the note's
// `## Needs you`, so the engine's needs-human exits (the plan judge's plan-blocked, the review judge's review-blocked
// below the cap, the implementer's and investigator's first-pass block before any climb, the reviser's block) and
// `next`'s `needsHuman` key must still be there. H7 reads `inputs`' `prUrlError` and `resumeAt`, and step 1.2 and step 3
// must still launch nothing on a non-empty `prUrlError` (p17-1), or the item would ask for a `pr:` fix no launch waits on.
test('the openings _raise_field reads, the needs-human exits it excludes, and the prUrlError H7 reads are still written by the engine, its prompts and the lead', () => {
  const engine = read('skills/execute/task.workflow.js')
  const reconcile = read('skills/execute/scripts/reconcile-rollout.py')
  const leadIntegrate = read('skills/execute/scripts/lead-integrate.py')
  const firstAsk = engine.indexOf('if (askedFirst) return askedFirst')
  const climb = engine.indexOf('if (r.escalate || r.blocked) {')
  assert.ok(firstAsk >= 0 && climb > firstAsk, 'the implementer\'s needs-human stop no longer comes before the climb branch')
  const written = [
    [engine, "status: 'plan-blocked', planRoundsUsed: round, needsHuman: q,", 'the plan judge\'s needs-human exit'],
    [engine, "return { ...current, status: 'review-blocked', reviewRoundsUsed: round, reviewFeedback: verdict.feedback, reviewHistory: priorFeedback, needsHuman: q }",
      'the review judge\'s needs-human exit, below the cap'],
    [engine, 'const asks = (r) => (r.blocked && askOf(r) ? { ...r, blocked: true, needsHuman: askOf(r), ...(planExtra || {}) } : null)',
      'the implementer\'s needs-human exit'],
    [engine, 'if (r.blocked && askOf(r)) return { ...r, blocked: true, needsHuman: askOf(r) }', 'the investigator\'s needs-human exit'],
    [engine, "return { stop: { ...current, status: 'blocked', blockerDiagnosis: revised.blockerDiagnosis, needsHuman: askOf(revised) } }",
      'the reviser\'s needs-human exit'],
    [engine, "needsHuman: status === 'review' ? '' : askOf(norm),", 'the row\'s needsHuman'],
    [reconcile, 'entry["needsHuman"] = ask', '`next`\'s setAside entry key'],
    [reconcile, '"setAside": [_set_aside_entry(r, task_held.get(r["slug"].lower())) for r in by_state.get("set-aside", [])]', '`next`\'s setAside entries'],
    [engine, "'plan not approved after '", 'plan-loop budget run out'],
    [engine, '`plan round budget exhausted without a verdict', 'plan-loop guard'],
    [engine, "'transient infrastructure failure — ", 'TRANSIENT_DIAGNOSIS'],
    [engine, "'allowance refusal — ", 'ALLOWANCE_DIAGNOSIS'],
    // p46-3: the allowance block's mark and its rerun's label suffix, the engine's and reconcile's copies alike.
    [engine, "const ALLOWANCE_MARK = 'allowance refusal'", 'the engine\'s ALLOWANCE_MARK'],
    [reconcile, 'ALLOWANCE_MARK = "allowance refusal"', 'reconcile\'s ALLOWANCE_MARK (reasonClass allowance, retry class quota)'],
    [engine, "const FALLBACK_SUFFIX = ' on-rung'", 'the engine\'s FALLBACK_SUFFIX'],
    // p47-12: the classifier stop's mark, the engine's and reconcile's copies alike, and the opening classifierDiagnosis writes.
    [engine, "const CLASSIFIER_MARK = 'classifier stop'", 'the engine\'s CLASSIFIER_MARK'],
    [engine, 'return `${CLASSIFIER_MARK} at ${c.stage} (${c.label}) — ', 'classifierDiagnosis\'s opening'],
    [reconcile, 'CLASSIFIER_MARK = "classifier stop"', 'reconcile\'s CLASSIFIER_MARK (reasonClass classifier, no automatic retry)'],
    [reconcile, 'ON_RUNG_SUFFIX = " on-rung"', 'reconcile\'s ON_RUNG_SUFFIX (the fold\'s fell-back rerun)'],
    [engine, 'blockerDiagnosis="plan-divergence: <one line>"', 'the implementer\'s plan-divergence stop'],
    [engine, "'agent returned neither verified nor blocked'", 'implement()\'s fallback'],
    [engine, "blockerDiagnosis: 'workflow stage threw — see /workflows'", 'taskResult\'s fallback'],
    [reconcile, 'CALL_FAILED_PREFIX = "workflow call failed:"', 'the lead\'s dead-call row'],
    [real, 'reason `merge-task: <its output from its last ERROR: line to the end>`', 'the lead\'s exit-1 row'],
    [real, 'reason `merge-task: <its message>` (H10)', 'the lead\'s exit-2 row (its own arguments)'],
    [real, "reason `invalid round budget: <field> on [[<task>]] must be an integer >= 1, got '<raw>'`", 'the lead\'s task-level budget row (§ 3, ADR 0048)'],
    [leadIntegrate, '"prUrl": pr_url, "prUrlError": pr_url_error,', '`inputs`\' prUrlError'],
    [leadIntegrate, '"lastIntegration": last, "resumeAt": resume_at,', '`inputs`\' resumeAt'],
    [real, 'A non-empty `prUrlError` (the note\'s `pr:` gives no PR URL the engine takes, step 3) launches nothing', 'step 1.2\'s prUrlError hold'],
    [real, 'A non-empty `prUrlError` (the note\'s `pr:` gives no PR URL the engine takes) launches nothing: the lead\'s own *Set aside* row at Integration',
      'step 3\'s prUrlError set-aside'],
  ]
  for (const [src, text, what] of written) assert.ok(src.includes(text), `${what}: ${text} is no longer written`)
  // Each opening is _raise_field's: the nine own-run openings in NO_BUDGET_OPENINGS (p46-3 added the allowance block's,
  // p47-12 the classifier stop's), the plan budget's in PLAN_BUDGET_OPENINGS.
  const tuple = (name) => JSON.parse('[' + ((leadIntegrate.match(new RegExp(`^${name} = \\(([^)]*)\\)`, 'm')) ?? [])[1] ?? '').replace(/\s+/g, ' ').replace(/,\s*$/, '') + ']')
  assert.deepEqual(tuple('NO_BUDGET_OPENINGS'), ['workflow call failed:', 'merge-task:', 'transient infrastructure failure', 'allowance refusal',
    'classifier stop', 'plan-divergence:', 'agent returned neither verified nor blocked', 'workflow stage threw', 'invalid round budget:'],
  'NO_BUDGET_OPENINGS lists the nine own-run openings')
  assert.deepEqual(tuple('PLAN_BUDGET_OPENINGS'), ['plan not approved after', 'plan round budget exhausted'], 'PLAN_BUDGET_OPENINGS')
})

// ---- controls: each mutates the real text in one place and must fail with exactly its rule ---------

const RULES = ['no-ask-in-flight', 'no-push', 'ledger', 'kinds', 'turn-waiting', 'report-block', 'sign-off', 'guardrails',
  'no-other-ask', 'log-placement', 'set-aside-fix', 'needs-human-shown', 'halt-act', 'answers', 'answered-items', 'glossary',
  'hold-until', 'git-env-item', 'changed-for-you', 'felt-check']
const CONTROLLED = new Set()

// Replaces the one occurrence of `from`; a control whose target is missing or ambiguous fails its setup.
function edit(text, from, to) {
  assert.equal(text.split(from).length, 2, `control setup: ${from.slice(0, 80)} must occur exactly once`)
  return text.replace(from, () => to)
}
// The whole line of `text` that starts with `prefix` inside `sectionRe`'s section, newline included.
function lineIn(text, sectionRe, prefix) {
  const l = (section(text, sectionRe) ?? '').split('\n').find((x) => x.startsWith(prefix))
  assert.ok(l, `control setup: no line starting ${prefix}`)
  return `${l}\n`
}
const only = (skill, rule, label, context = realContext, legs = realLegs, close = realClose) => {
  CONTROLLED.add(rule)
  assert.deepEqual(checkNeedsYou(skill, context, legs, close), [rule], label)
}

test('control: the rule removed, narrowed, or barred by the turn\'s state fails no-ask-in-flight', () => {
  only(edit(real, lineIn(real, S65, '**The rule.**'), ''), 'no-ask-in-flight', 'rule removed')
  only(edit(real, '`merge-task.sh` or a backoff) or a merge hold.', '`merge-task.sh` or a backoff).'), 'no-ask-in-flight', 'no merge hold')
  only(edit(real, 'In the loop it waits for a turn that ends `halted` or `done` with nothing live', 'In the loop it may ask at a turn that ends `waiting`'),
    'no-ask-in-flight', 'allowed while waiting')
  only(edit(real, "; elsewhere the harness's own ask-the-user tool, a Codex session-driven `--gated` run's included", ''),
    'no-ask-in-flight', 'Claude Code only')
  only(edit(real, 'The bar is anything live: the question tool waits until nothing is.', 'The bar is the turn\'s state: the question tool waits for a halted turn.'),
    'no-ask-in-flight', 'the bar is the turn\'s state')
  only(edit(real, "Before the loop's first launch nothing is live yet, so § 1's which-rollout question may use it. ", ''),
    'no-ask-in-flight', '§ 1\'s exemption contradicted')
  only(edit(real, 'In the loop, only a turn ending `halted` or `done`', 'Only a turn ending `halted` or `done`'),
    'no-ask-in-flight', 'The turn drops the in-loop scope')
})

test('control: a push channel, a Push once bullet or a promised push back in execute, legs or close fails no-push', () => {
  only(edit(real, '**Where the log lives.**', '**Push once.** For each open item, the lead calls `PushNotification` once.\n\n**Where the log lives.**'),
    'no-push', 'a Push once bullet re-inserted')
  only(edit(real, 'a needs-you item is listed (§ 6.5, ADR 0075 d2).',
    'a needs-you item is listed (§ 6.5, ADR 0075 d2). A halt alone goes through `PushNotification`.'), 'no-push', 'PushNotification in the Don\'t')
  only(edit(real, 'a needs-you item is listed (§ 6.5, ADR 0075 d2).',
    'a needs-you item is listed (§ 6.5, ADR 0075 d2). Away, it goes through ntfy-push.py.'), 'no-push', 'ntfy in the Don\'t')
  only(edit(real, 'a cause with no fix reads `hand back or defer`).', 'a cause with no fix reads `hand back or defer`), and each is pushed once.'),
    'no-push', '(c) pushed once')
  only(edit(real, 'it is never pushed (ADR 0075 d2); the queue runs on', 'it is pushed once; the queue runs on'), 'no-push', 'the lead-in pushes')
  only(real, 'no-push', 'a legs push it once restored', realContext,
    edit(realLegs, 'Print its `error`, list it (§ Needs you)', 'Print its `error`, push it once (§ Needs you)'))
  only(real, 'no-push', 'legs :196 printed and pushed restored', realContext,
    edit(realLegs, 'its ERROR line printed and listed.', 'its ERROR line printed and pushed.'))
  only(real, 'no-push', 'close\'s Left for Lachy pushed once', realContext, realLegs,
    edit(realClose, 'and is listed as a needs-you item (execute § 6.5).', 'and is pushed once (execute § 6.5).'))
})

test('control: the inert-history sentence gone, or a lead-appended push line back, fails ledger', () => {
  only(edit(real, ` ${INERT}`, ''), 'ledger', 'the inert-history sentence dropped')
  only(edit(real, 'The lead writes nothing there.', 'The lead appends `- <now> [[<slug>]] pushed via push: <question>` there for each item it lists.'),
    'ledger', 'a lead-appended push line')
})

test('control: an item kind dropped, (c) re-deriving its causes, (d) without its act line, or an Act/what clause back fails kinds', () => {
  only(edit(real, ', or `[[<slug>]] UNVERIFIED undecided: decide with /thread:repair [[<rollout>]]`', ''), 'kinds', 'no UNVERIFIED item')
  only(edit(real, ", except a RACE whose re-verify this session still runs: a green one lands it with no decision)", ')'),
    'kinds', 'a RACE listed while its re-verify runs')
  only(edit(real, 'reports a non-null `humanFix`. The script', 'reports `autoRetry: false`. The script'), 'kinds', 'membership by autoRetry')
  only(edit(real, ' A gate-pending entry is (a), an entry in `raceHold` is (b), and a non-empty `autoRetryError` is (c) too, through its `humanFix` H12 (ADR 0048: no halt).', ''),
    'kinds', 'a, b and e unplaced')
  only(edit(real, "a cause with no fix reads `hand back or defer`).\n", "a cause with no fix reads `hand back or defer`). It includes:\n  - plan-blocked with `max_plan_rounds` spent;\n"),
    'kinds', 'the old includes list back')
  only(edit(real, ' The gated item names no act, so its first `→` line is its act, `→ go ahead or decline the merge`; the review-required item names its own, `approve PR #N (<url>)`.', ''),
    'kinds', '(d) without its act sentence')
  only(edit(real, " An act the item text lacks ((d)'s gated hold and every (f) item) is its first `→` line, above any other detail, so every item in the block names what Lachy does.", ''),
    'kinds', 'the detail paragraph without the act rule')
  only(edit(real, ' A changed cap is a new item.', ' A changed cap is a new item. Act `sign off gated input`; what `<gate>`.'), 'kinds', 'an Act/what clause back')
})

test('control: a needs-you turn that halts, or step 1.6 without its clause, fails turn-waiting', () => {
  only(edit(real, 'While anything is live the turn ends `waiting`', 'While anything is live the turn ends `halted`'), 'turn-waiting', 'ends halted')
  only(edit(real, ', never on an open question (§ 6.5).', '.'), 'turn-waiting', 'step 1.6 bare')
})

test('control: the old heading, a block rebuilt from the log, an item left out, or the gated act line dropped fails report-block', () => {
  only(edit(real, 'Needs you (listed until resolved; the queue runs on without your answer — § 6.5):',
    'Gate-pending (awaiting YOUR sign-off — a declared gate always pauses, ADR 0008):'), 'report-block', 'old heading')
  only(edit(real, 'Needs you (listed until resolved; the queue runs on without your answer — § 6.5):',
    'Needs you (the queue runs on without your answer — § 6.5):'), 'report-block', 'the header without listed until resolved')
  only(edit(real, 'derived from the current state, never from `## Needs-you log`', 'rebuilt from `## Needs-you log`'),
    'report-block', 'rebuilt from the log')
  only(edit(real, lineIn(real, S6, '- [[task-i]] set aside at Integration'), ''), 'report-block', 'no Integration item')
  only(edit(real, '- [[task-n]] set aside at its run (review-blocked, Review-blocked feedback run 1): answer the question with',
    '- [[task-n]] set aside at its run (review-blocked, Review-blocked feedback run 1): raise max_review_rounds, hand back or defer with'),
  'report-block', 'a needs-human stop raises the review budget')
  only(edit(real, lineIn(real, S6, '  → asks: <its needsHuman question'), ''), 'report-block', 'the needs-human question left off')
  only(edit(real, '- at its run: [[task-h]] — blocked (plain rejection, autoRevise: its seeded revise waits for a free slot)',
    '- at its run: [[task-h]] — blocked, see "## Blocker diagnosis"'), 'report-block', 'task-h unexplained')
  only(edit(real, lineIn(real, S6, '  → go ahead or decline the merge'), ''), 'report-block', 'the gated item without its act line')
})

test('control: § 3.7 or § 7 without the needs-you sign-off fails sign-off', () => {
  only(edit(real, 'Present each gate **verbatim** as a needs-you item (§ 6.5): its line in the report\'s `Needs you:` block, never the question tool while anything is live —',
    'Present each gate **verbatim** in the report —'), 'sign-off', '§ 3.7 reworded')
  only(edit(real, ' Unlike a § 7 halt, **the sign-off form never calls the question tool**, live work or not: the turn ends on', ' The turn ends on'),
    'sign-off', "the form's question-tool sentence removed")
})

test('control: the Don\'t or the § 8 bullet removed, or the old dedupe Don\'t restored, fails guardrails', () => {
  only(edit(real, lineIn(real, DONTS, '- Never call the question tool'), ''), 'guardrails', 'no Don\'t')
  only(edit(real, lineIn(real, S8, '- **No question tool while work is in flight**'), ''), 'guardrails', 'no § 8 bullet')
  only(edit(real, ', and never send Lachy a push, a message or a mail about a rollout, by any route: a needs-you item is listed (§ 6.5, ADR 0075 d2).',
    ', and never list a needs-you item a `## Needs-you log` line already names (§ 6.5).'), 'guardrails', 'the old dedupe Don\'t restored')
})

test('control: an ask outside § 6.5, or an inexact exemption, fails no-other-ask', () => {
  only(edit(real, 'else takes a fresh call behind the warning;', 'else takes a fresh call behind the warning; ask the user for sign-off;'),
    'no-other-ask', 'Set aside asks')
  only(edit(real, "**Release:** the user's go-ahead (`gated:`)", "**Release:** the user's go-ahead through `AskUserQuestion` (`gated:`)"),
    'no-other-ask', 'Merge hold release asks')
  only(edit(real, 'never the question tool while anything is live —', 'never the question tool while anything is live. Then ask for sign-off —'),
    'no-other-ask', '§ 3.7 asks again')
  only(edit(real, 'else a fresh call with the warning), or', 'else a fresh call with the warning; when the user IS present, ask for the sign-off in-conversation instead of halting), or'),
    'no-other-ask', '§ 7 asks in-conversation')
  only(edit(real, 'Legacy in-conversation playbook', 'Legacy in-conversation dispatch'), 'no-other-ask', 'inexact exemption')
})

test('control: a log at the note\'s top, or items carrying a log mark, fails log-placement', () => {
  only(edit(real, "created on first use at the note's end, below `## Queue`", "created on first use at the note's top, below `## Queue`"),
    'log-placement', 'at the top')
  only(edit(real, 'No item text ever carries the log marks `git-env trip`, `git-env ack`, `lane hold`, `lane ack` or `RACE decided:`, so the git-env trip halt\'s reason is written `the shared checkout changed`. ', ''),
    'log-placement', 'no marks sentence')
})

test('control: a (c) rule list reinstated, or an act the lead chooses, fails set-aside-fix', () => {
  only(edit(real, 'Its `→` detail is `humanFix.detail`.', 'Its `→` detail is `humanFix.detail`. Its `<fix>`, the first of these that applies:\n    1. a plan-block after an automatic descope: `decide scope or defer`;\n    4. every other source run spends no budget: `hand back or defer`.'),
    'set-aside-fix', 'a rule list reinstated')
  only(edit(real, "and the label and the act are `humanFix`'s, verbatim.", 'and the lead picks the act that fits the block.'), 'set-aside-fix', 'an act the lead chooses')
  only(edit(real, ' Its `→` detail is `humanFix.detail`.', ' Its `→` detail is `autoRetryWhy`.'), 'set-aside-fix', 'detail re-derived')
  only(edit(real, '`[[<slug>]] set aside <where> <humanFix.label>: <humanFix.act> with /thread:repair [[<rollout>]]`',
    '`[[<slug>]] set aside <where> (<status>, <section> run <n>): <fix> with /thread:repair [[<rollout>]]`'), 'set-aside-fix', 'the old template')
  only(edit(real, 'a spent answer a new item too.', 'a spent answer the same item.'), 'set-aside-fix', 'a re-block after a spent answer kept as the old item')
})

test('control: the needs-human question kept off the detail line or out of (c) fails needs-human-shown', () => {
  only(edit(real, "an entry's `needsHuman` question, verbatim, on its own `→` line whenever the entry carries one", "a stop's first line"),
    'needs-human-shown', 'the question left off the detail line')
  only(edit(real, ' For an entry that carries `needsHuman`, that question shows verbatim on its own `→` line (below), so the block carries the question the engine stopped on.', ''),
    'needs-human-shown', 'the question left out of (c)')
})

test('control: (e) naming § 7\'s prose, or a red RACE re-verify in both (b) and (e), fails halt-act', () => {
  only(edit(real, "`[[<rollout>]] halted (<YYYY-MM-DD>): <reason>: <act>`. `<reason>` is the halt's `reason=` text, and `<act>` is fixed by the halt, never taken from § 7's prose: `decide with /thread:repair [[<rollout>]]` for `git-env canary failed` (repair's step 3e shows the evidence), `/thread:execute [[<new>]]` for an approved queue's regenerate that stopped after step 7.5 (§ 4.5's **Approved queue** route, step 6: the new note is unstamped, and a re-invocation here ends `superseded`), and `see /thread:status [[<rollout>]], fix it and re-invoke` for every other.",
    '`[[<rollout>]] halted (<YYYY-MM-DD>): <the reason text>: <the command § 7 names for it>`.'), 'halt-act', 'the command § 7 names')
  only(edit(real, " A RACE revert that did not land (`next`'s `mainRed`; `RACE: the revert of [[<slug>]] did not land: …`, § 7) is this item, never (e), with `→ main red: the whole rollout is held until you decide`: its `## Race log` line keeps the task in `raceHold`, so it is one item.", ''),
    'halt-act', 'red re-verify unplaced')
})

test('control: an answer route that drops a decline, or the Recorded answer, fails answers', () => {
  only(edit(real, " an answer `/thread:repair` recorded as `hand-back`, with a null `humanFix`, is handed back by step 1.2's *Recorded answer* once nothing is paused;", ''),
    'answers', 'no Recorded answer route')
  only(edit(real, ', and a declined gate defers the task or leaves it set aside (§ 3.7)', ' (§ 3.7)'), 'answers', 'gate decline to repair')
  only(edit(real, ', and a declined `--gated` merge is set aside at Integration with `merge declined at the --gated hold` by the lead itself (§ 4.5 *Merge hold*)', ' (§ 4.5 *Merge hold*)'),
    'answers', 'merge decline to repair')
})

test('control: an answered set-aside listed under a pause, an awaiting-repair answer unlisted, or a left one unlisted fails answered-items', () => {
  only(edit(real, ', a `hand-back` answer included. An', '. An'), 'answered-items', 'a hand-back answer under a pause')
  only(edit(real, 'An `awaiting repair` answer is an item whose act is `finish the recorded answer`;', 'An `awaiting repair` answer is no item;'),
    'answered-items', 'awaiting repair unlisted')
  only(edit(real, 'an item whose `answerRecorded.form` is `left` is listed like any other: Lachy said leave it', 'a `left` answer is no item: Lachy said leave it'),
    'answered-items', 'left unlisted')
})

test('control: CONTEXT.md without the entry, its Avoid list or its ledger, or an interim clause back, fails glossary', () => {
  const entry = slice(realContext, /^- \*\*Needs-you item\*\*/, /^(- \*\*|#)/)
  assert.ok(entry, 'control setup: no Needs-you item entry')
  only(real, 'glossary', 'no entry', edit(realContext, `${entry}\n`, ''))
  only(real, 'glossary', 'no Avoid list', edit(realContext, '_Avoid_: pending question, ask item,', ''))
  only(real, 'glossary', 'the two sections not told apart', edit(realContext, "never the task note's `## Needs you` (p16-3)", "the task note's `## Needs you` (p16-3)"))
  only(real, 'glossary', 'an ntfy fallback back', edit(realContext, 'and never pushes it (ADR 0075 d2)', 'and never pushes it (ADR 0075 d2), falling back to ntfy'))
  only(real, 'glossary', 'the interim clause back', edit(realContext, 'and never pushes it (ADR 0075 d2)', 'and never pushes it (ADR 0075 d2). Until P41-5 it is retried at most once more'))
  only(real, 'glossary', 'the never-pushes clause dropped', edit(realContext, 'and never pushes it (ADR 0075 d2)', 'and pushes it'))
})

test('control: (g) keyed by no stamp, or its halt read as (e), fails git-env-item', () => {
  only(edit(real, "the shared checkout changed (<the stamp of the hold's first unacked trip line>): decide with", 'the shared checkout changed: decide with'),
    'git-env-item', 'no stamp')
  only(edit(real, " A git-env trip's halt (§ 7) is this item, never (e).", ''), 'git-env-item', 'the halt unplaced')
})

test('control: (f) without its item, its every-turn rule or its act line, or its sites without it, fails hold-until', () => {
  only(edit(real, '`[[<note>]] hold_until needs you: <pr> closed unmerged` for a CLOSED PR, or', 'a CLOSED PR, or'), 'hold-until', 'no CLOSED item text')
  only(edit(real, 'and `waits: you`, on every turn, whatever the halt:', 'and `waits: you`, at a halt:'), 'hold-until', 'only at a halt')
  only(edit(real, 'Its first `→` line is its act, `→ remove or fix hold_until on [[<note>]]`,', 'Its first `→` line is its act, `→ see /thread:status`,'), 'hold-until', 'another act')
  only(edit(real, ' A step 1.5 halt on it is this item, never (e), so it is one item.', ''), 'hold-until', 'also (e)')
  only(edit(real, ', its first `→` line its act, `→ leave it, or pause [[<rollout>]] and run /thread:schedule <project> --regenerate` (it has run) or `→ run /thread:schedule <project> for the tasks filed since` (nothing of its own left),', ','),
    'hold-until', 'the approved-queue acts dropped')
  only(edit(real, '(its `setAside` entries, `raceHold` and `holdUntil`;', '(its `setAside` entries and `raceHold`;'), 'hold-until', 'lead-in without holdUntil')
  only(edit(real, '; not a hold_until halt, which is (f)', ''), 'hold-until', '(e) without its exclusion')
  only(edit(real, ', and under a PR hold (step 1.2) it waits for the release', ''), 'hold-until', '(c) without the release')
  only(edit(real, 'is an (f) needs-you item on this turn (§ 6.5), whatever the halt', 'is reported'), 'hold-until', 'step 1.1 without (f)')
})

test('control: (i) without its rows read, its unconfirmed rows, its text, its undo line, its open rule or its no-push, fails changed-for-you', () => {
  only(edit(real, 'every row of `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/merge-settings.py rows --tasks-dir <dir> --rollout <rollout-note>` (a read)',
    'every changed setting the lead remembers'), 'changed-for-you', 'no rows read')
  only(edit(real, ', its `unconfirmed` ones included (a change whose write was never read back)', ''), 'changed-for-you', 'unconfirmed dropped')
  only(edit(real, '`[[<slug>]] merge setting changed for you: <change>: restore or dismiss with /thread:repair [[<rollout>]]`',
    '`[[<slug>]] a setting changed`'), 'changed-for-you', 'the item text')
  only(edit(real, ' and `→ undo: <its undo>` lines under it', ' lines under it'), 'changed-for-you', 'no undo line')
  only(edit(real, 'so it stays open until the setting is restored or the row dismissed', 'so it shows once'), 'changed-for-you', 'shown once')
  only(edit(real, "reads the tasks dir's root and all of `Archive/`", 'reads the tasks dir\'s root'), 'changed-for-you', 'archived task notes unread')
  only(edit(real, 'gathers the same rows across every rollout, archived ones included, as `merge-setting` items', 'lists nothing of them'),
    'changed-for-you', 'needs-you silent')
  only(edit(real, ', and it is never pushed (ADR 0075 d2).\n', '.\n'), 'changed-for-you', 'no-push dropped')
})

test('control: (j) without its rows read, its again row, its no-push, his answer, or Answers\' route, fails felt-check', () => {
  only(edit(real, 'every row of `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py felt-check --list --rollout <rollout-note>` (a read)',
    'every Felt check the lead remembers'), 'felt-check', 'no rows read')
  only(edit(real, '; and an `again` row, `[[<slug>]] felt check again: <text>: try it by hand, then felt-check --task <slug> --passed|--failed "<what you saw>"`, a carried fix whose check failed once the fix it filed landed, was dropped or is gone', ''),
    'felt-check', 'no again row')
  only(edit(real, 'It never holds the merge or the queue and is never pushed (ADR 0075 d2);', 'It never holds the merge or the queue;'),
    'felt-check', 'no-push dropped')
  only(edit(real, 'only on his answer, never on its own reading', 'once it has looked'), 'felt-check', 'the lead records its own')
  only(edit(real, ' his Felt check runs `felt-check --task <slug> --passed|--failed "<his words>"` ((j));', ''), 'felt-check', 'no Answers route')
  only(edit(real, " An `open` row on a task that is not a carried fix is first the Stops pass's (p72-1, `skills/repair/stops.md` § Routes): that pass tries a check an agent can make and records what it saw, leaves one an agent can make only in a browser or with a key to a task F an agent makes it in (`tasked`, p72-9), or marks it his; until then `needs-you` reads it the system's, and the lead lists it here all the same and still never records its own reading.", ''),
    'felt-check', 'no Stops pass route')
  only(edit(real, ' leaves one an agent can make only in a browser or with a key to a task F an agent makes it in (`tasked`, p72-9),', ''),
    'felt-check', 'no third outcome')
  only(edit(real, ' A row that reads `<slug>: felt check waits on [[F]]: <text>` (its `agentTask`: F is still open) is no item:', ' A row that waits on an agent is listed like any other:'),
    'felt-check', "a check an agent's open task makes put to him")
  only(edit(real, ' Once F has ended with the check still open, the row reads `open` and is his, an item as above.', ''),
    'felt-check', 'never his again')
})

test('the rules are all named (20) and each has a control', () => {
  assert.equal(RULES.length, 20)
  assert.deepEqual(RULES.filter((r) => !CONTROLLED.has(r)), [])
})
