// A gate never holds an unattended rollout (ADR 0034, p18-2): the prose an LLM lead and planner follow.
//
// Pins, in skills/execute/SKILL.md: § 3.7's *Standing approval* (total exposure as the task's ceiling, never a target;
// irreversible gates never pass, a credential only as a declared test credential; a gate it cannot price asks); § 4.5 step 1.2's Standing approval
// sub-step (first in the step, skipped under a pause, judged once per session key, before the turn's needs-you items,
// counted as launched); the halt guard (awaiting-sign-off goes to step 5's sign-off form; only an UNVERIFIED stops a
// cool-down); step 5's sign-off form (await-sign-off, no `status: done`, no retire, no archive move, a `not landed`
// waiting bullet with the dependants counted, why reconcile-project never misreads it, a phase-close follow-on's
// re-run commands on the live note path that a later full ceremony re-points, and no question tool); § 6.5's
// halted-turn exception and (e) exclusion; § 7's designed awaiting-sign-off stop and a stuck bullet with no gate
// reason; *Reinstate* under a sign-off pause; the month line (p30-8, ADR 0034's 2026-10-27 amendment): § 3.7's
// calendar-month sum from the `signed under the standing approval:` lines, § 6.5's log sentence, step 1.2's `ASK:`
// reasons and the Don't. In skills/schedule/SKILL.md: § 3.6's sweep (the recall floor, never the verdict, every
// dismissal listed) and its spend rule (Chorus ADR 0108 d4: spend is recorded, never asked; a limit Lachy names is
// recorded), § 7's `## Decisions (asked ahead <date>)` section for a named limit, its `## Decisions (recorded <date>)`
// Planner line for every other spend hit, the sanctioned exceptions, and § 0's sign-off sentence. In orient's
// reshuffle.md: R3's gates ahead (a spend smell recorded, never grilled) and R5.2's records. Status recommendation
// 8's sign-off clause, README and CONTEXT.md. The test-credential rule (ADR 0063): § 3.7's *Test credentials* paragraph (its
// checks in order, the class its own switch, the refresh on a reused tree, the missing-key ASK, a Leg never signing one);
// schedule § 3.6's recorded-never-asked paragraph with its two re-sweep sentences (a hit inside the recorded Planner line
// is dismissed and listed; a task holding the line is recorded, never asked) and the serial-path sentence, and § 7's
// test-credential Planner line, and its Under the chain item 7 with orient-all's item 9 (the twin lists that give a
// credential hit § 3.6 records its Planner line with no ask-ahead); reshuffle R3's recorded clause with the same two
// sentences and R5.2's record; asking.md's bullet, execution-fit's ruling (a) qualifier, CONTEXT.md's entry, ADR 0008's amendment and the README.
// p37-4 (ADR 0034's 2026-11-05 amendment): § 3.7's *Cap-only pricing* sentence with what still asks, "cannot be priced
// even from its cap", ADR 0008's p37-4 line and CONTEXT.md's "even from its cap alone" (cap-only); the declared test
// Login: § 3.7's "or a declared test Login", *Test credentials*' first sentence, the *A declared test Login* paragraph,
// § 3's `test_logins` row, execution-fit's "and a declared test Login", engine-snapshot.md's schema-5 sentence,
// CONTEXT.md's **Test Login** entry and the README (test-login). p39-3: schedule § 3.6, reshuffle R3 (c) and R5.2,
// the Under the chain, orient-all and Backlog orient lists, and the docs record a declared test Login's hit, never asking
// it ahead; in § 3.6's and R3 (c)'s paragraphs each keeps-the-ask sentence follows its re-sweep sentence (b), so (b)
// never exempts a task's other credential hits (test-credential, test-login-sweep). p48-4 (ADR 0034's 2026-11-13
// amendment): § 3.7's *Widest pricing* sentence with its governed cap word and what still asks after it, "nor read at
// its widest", *The Cap's format*'s widest-amount sentence, ADR 0008's p48-4 line, CONTEXT.md's "read at its widest,
// is within the limit" and the README's widest clause (widest).
// p56-5 (ADR 0063's 2026-11-24 amendment, "Agents make any ruled edit"): a declaration Lachy has ruled on in words is
// written by an agent through `rollout-settings.py declare` and reported, never handed back as a hand edit, and one he
// has not ruled on stays his question. The two test-login pins that said operator-only now say declared on his ruling
// only (test-login); the rest is its own rule (ruled-declaration): § 3.7's two paragraphs and the Don't, § 3's two
// rows, schedule § 3.6's paragraph with its Scope clause, reshuffle R3 (c) and its Write surface, asking.md's bullet,
// the README's two paragraphs, CONTEXT.md's entry, the ADR's amendment with its Decided for him list, and three
// sentences of rollout-settings.py's header (the forms that write, the clock, the comment). The verbs' behaviour is
// pinned by tests/rollout-settings-declare.test.mjs D1-D9.
// p56-6 (ADR 0063's 2026-11-26 amendment, a metered API key on file signs with its spend): a declared metered key signs
// with the spend gate the standing approval signed on its task, reading no limit of its own (one sentence, pinned in
// execute § 3.7's *Metered keys* paragraph, § 3's `metered_keys` row, schedule § 2.8's bullet and the README), and is
// recorded, never asked ahead (metered-key): schedule § 3.6's paragraph with its sentences (a) and (b), its keeps-the-ask
// sentence after (b) and its serial residual, § 7's sanctioned exceptions, spend-bullet exclusion and Planner line,
// the Signed ahead sentence, step 1.2's and § 6.5 (a)'s ASK reasons, step 8's Settings clause, reshuffle R3 (c),
// orient-all and the Backlog orient's twin sentences, asking.md, execution-fit, engine-snapshot.md, CONTEXT.md's entry,
// ADR 0008's line and ADR 0063's amendment. Its first sentence of *Test credentials*, its Standing approval clause and
// its "metered key" in § 3.6's Ask ahead move the test-login and test-login-sweep pins that read those sentences.
// p59-2 (ADR 0013's 2026-12-03 amendment, a plan bullet naming no gate kind never pauses a task): § 3.7's first-paragraph
// sentence (a top-level bullet is a gate only when it starts with its kind) and *The signed-gate handle*'s `re-plan:`
// sentence; step 1.2's `re-plan:` line (no approval, drop the handle, forget the judged key, a repeat taken out, never an
// (a) item); § 6.5 (a)'s item that disappears at that pass, naming orient-all's sign-off rows and repair's gate row; and
// ADR 0013's amendment heading with its residual sentence and the same two namings (kindless-replan). The verb's
// behaviour is pinned by reconcile-rollout-standing.test.sh S15.

// p60-3 (ADR 0034's 2026-12-03 amendment, a month set to cross the spend line is asked before the run): schedule § 1.5's
// **The month line** paragraph (spend-ahead's command, the Sign-off Framing with no recommendation, the two labels and
// what the yes signs as literals, which S16a asserts from the script's running output, only the label being a yes, a
// typed answer writing nothing and no wider grant, the serial path's flags), the round's,
// S3.5's and orient § 6's and § 7's clauses, § Scope's and the git Don't's, § 3.6's rule that a stamp equal to its
// `- Month line:` bullet is that answer's record and never a limit he named, step 7's and S6's exclusions, step 7's
// bullet and Join, step 8's `signed ahead at the month line` (never `you named it`) and `not counted at the month line`
// (and S7's), § 4.5's hard block and combined note, execute § 3.7's sentence, asking.md's clause, ADR 0034's amendment,
// and the script's Note, equal to estate-dispatch.py's, a copy no running test compares (month-ahead). Its behaviour
// is pinned by reconcile-rollout-standing.test.sh S16 and tests/gated-inputs.test.mjs.
// p72-3 (ADR 0063's 2026-12-20 amendment, "Yes, never ask for read-only reads"): a credential gate that is a read-only
// read with one declared read key signs at the standing approval with no limit, each signing a Cleared for you line
// (one sentence, pinned in execute § 3.7's *Read keys* paragraph, § 3's `read_keys` row, schedule § 2.8's bullet and the
// README), and is recorded, never asked ahead (read-key): schedule § 3.6's paragraph with its sentences (a) and (b), its
// keeps-the-ask sentence after (b) and its serial sentence, the recall floor, Ask ahead and Signed ahead, § 7's bullet,
// spend-bullet exclusion, sanctioned exception and Planner line, step 8's Settings clause, Under the chain, S4 and S6,
// execute's Standing approval, *Test credentials*' first sentence, the Sign-off flow, step 1.2's and § 6.5 (a)'s ASK
// reasons and the stdout example, reshuffle R3 (c) and R5.2, orient-all and the Backlog orient's twin sentences,
// asking.md, execution-fit, engine-snapshot.md, CONTEXT.md's entry, ADR 0008's line and ADR 0063's amendment. It moves
// the test-login, test-login-sweep and metered-key pins that read those sentences. Its behaviour is pinned by
// reconcile-rollout-standing.test.sh S17 and tests/gated-inputs.test.mjs.
//
// Same shape as execute-signed-gate.test.mjs: every rule lives in one function, checkStanding(files), returning named
// failures, so the real text and the controls run through identical logic; each control mutates the real text in one
// place and must fail with exactly its rule. Reads files only. The scripts' behaviour is pinned by
// skills/execute/tests/reconcile-rollout-standing.test.sh and tests/gated-inputs.test.mjs (which also prices schedule's
// Planner example).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, read, section } from '../lib/contract-text.mjs'

const real = {
  execute: read('skills/execute/SKILL.md'),
  schedule: read('skills/schedule/SKILL.md'),
  reshuffle: read('skills/orient/reshuffle.md'),
  status: read('skills/status/SKILL.md'),
  readme: read('README.md'),
  context: read('CONTEXT.md'),
  execfit: read('skills/_shared/execution-fit.md'),
  asking: read('skills/_shared/asking.md'),
  orientAll: read('skills/orient-all/SKILL.md'),
  backlog: read('skills/orient/backlog.md'),
  adr0008: read('docs/adr/0008-a-declared-gate-always-pauses-for-a-human.md'),
  adr0063: read('docs/adr/0063-a-declared-test-credential-signs-itself.md'),
  adr0013: read('docs/adr/0013-only-list-items-declare-gates-prose-is-commentary.md'),
  snapshot: read('skills/_shared/engine-snapshot.md'),
  grade: read('skills/_shared/readiness-grade.md'),
  settings: read('skills/_shared/scripts/rollout-settings.py'),
  orient: read('skills/orient/SKILL.md'),
  adr0034: read('docs/adr/0034-a-gate-never-holds-an-unattended-rollout.md'),
  unfinished: read('skills/_shared/scripts/unfinished-rollout.py'),
  dispatch: read('skills/_shared/scripts/estate-dispatch.py'),
}

const S0 = /^### 0\. /
const S36 = /^### 3\.6\. /
const S37 = /^### 3\.7\. /
const S45 = /^### 4\.5\. /
const S65 = /^### 6\.5\. /
const S7 = /^### 7\. /
const SCH7 = /^### 7\. /
const S28 = /^### 2\.8\. /
const S8 = /^### 8\. /
const SCOPE = /^## Scope/
const R3 = /^## R3\. /
const R5 = /^## R5\. /
const DONTS = /^## Don'ts/
const before = (hay, a, b) => hay.indexOf(a) >= 0 && hay.indexOf(b) >= 0 && hay.indexOf(a) < hay.indexOf(b)
const lineOf = (text, prefix) => collapse(text.split('\n').find((l) => l.startsWith(prefix)) ?? '')

// A bold-labelled paragraph inside a section, to the next bold label at column 0, collapsed.
function labelled(text, sectionRe, label) {
  const lines = (section(text, sectionRe) ?? '').split('\n')
  const i = lines.findIndex((l) => l.startsWith(`**${label}`))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^\*\*[A-Z`]/.test(l))
  return collapse(lines.slice(i, j < 0 ? undefined : j).join('\n'))
}

function checkStanding(f) {
  const fails = []
  const s45raw = section(f.execute, S45) ?? ''
  const sub2 = collapse(s45raw.split('\n').find((l) => /^ {3}2\. \*\*/.test(l)) ?? '').trim()
  const guard = collapse(s45raw.split('\n').find((l) => /^ {3}5\. \*\*Halt guard/.test(l)) ?? '').trim()
  const step5 = collapse(s45raw.slice(Math.max(0, s45raw.indexOf('5. **Completion.**')), s45raw.indexOf('**Lost call.**')))
  const form = step5.slice(Math.max(0, step5.indexOf('**Completion awaiting sign-off (ADR 0034).**')))
  const ceremony = step5.slice(0, Math.max(0, step5.indexOf('**Completion awaiting sign-off (ADR 0034).**')))
  const standing = labelled(f.execute, S37, 'Standing approval (ADR 0034).')
  const reinstate = labelled(f.execute, S45, 'Reinstate (resuming a paused rollout).')
  const turn = labelled(f.execute, S65, 'The turn.')
  const items = labelled(f.execute, S65, 'Needs-you items.')
  const logLives = labelled(f.execute, S65, 'Where the log lives.')
  const donts = collapse(section(f.execute, DONTS) ?? '')
  const stuck7 = lineOf(section(f.execute, S7) ?? '', '- `next` reports `halt: stuck`')
  const signOff7 = lineOf(section(f.execute, S7) ?? '', '- `next` reports `halt: awaiting-sign-off`')
  const s36 = collapse(section(f.schedule, S36) ?? '')
  const sch7raw = section(f.schedule, SCH7) ?? ''
  const sch7 = collapse(sch7raw)
  const sch0 = collapse(section(f.schedule, S0) ?? '')
  const r3 = collapse(section(f.reshuffle, R3) ?? '')
  const r5 = collapse(section(f.reshuffle, R5) ?? '')

  // step12: the Standing approval opens step 1.2, before the seeded revises, skipped under a pause, judged once per
  // session key, run before the turn derives its needs-you items, and counted as "sub-step 2 launched".
  if (!sub2.startsWith('2. **Standing approval (ADR 0034), first.**') || !before(sub2, '**Standing approval', '**Seeded revises') ||
    !sub2.includes('Skip it when `paused` or `pauseRequested` is set. For each `setAside` entry with status `gate-pending`') ||
    !sub2.includes('whose key this session has not yet judged') || !sub2.includes("held for the session's life") ||
    !sub2.includes('`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py approve-gates --standing --tasks <slug> --rollout <rollout-note>`') ||
    !sub2.includes('it counts as "sub-step 2 launched"') ||
    !sub2.includes("Exit 3: the gates it left stay (a) items (§ 6.5), each with its `ASK:` reason as the item's `→` detail") ||
    !sub2.includes("It runs before this turn's needs-you items are derived from `next`, so a covered gate is never listed")) {
    fails.push('step12')
  }

  // halt-guard: awaiting-sign-off goes to step 5's form; nothing set aside stops a cool-down (ADR 0048); a gate never does.
  if (!guard.includes("`awaiting-sign-off` → step 5's *Completion awaiting sign-off* form") ||
    !guard.includes('(a quota or infra cool-down) ends the turn `waiting`') ||
    !guard.includes('A gate-pending task never stops a cool-down') || guard.includes('gated inputs await sign-off')) {
    fails.push('halt-guard')
  }

  // form: the sign-off form closes the run but leaves the rollout open and paused: await-sign-off, no done stamp, no
  // retire, no archive move; its waiting bullet carries `not landed`, the dependants are counted, not named, and its
  // rationale says why reconcile-project never misreads the log, now or once a later ceremony archives it. A phase-close
  // follow-on the form files points its re-run commands' `--rollout` at the live note (the form never moves it, so the
  // full ceremony's archive path would exit 1), and the full ceremony re-points them when it archives the note.
  if (!form.includes('`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py await-sign-off --rollout <rollout-note>`') ||
    !form.includes("It skips the `status: done` stamp, the Post-rollout follow-ons, the canary's `retire` and the archive move") ||
    !form.includes('`- [[<slug>]] not landed: awaiting your sign-off: <gate verbatim>`') ||
    !form.includes('`- and <n> queued task(s) that wait on them (named in ## Pause log): sign off, then /thread:execute [[<rollout>]]`') ||
    !form.includes('The dependants are counted, not named') || !form.includes('never reads this log') ||
    !form.includes('A later full ceremony archives the note') ||
    !form.includes('schedule picks up only `status: open` tasks, so an archived rollout would strand the gate-pending task') ||
    !form.includes("a follow-on filed or appended to here (*Failure*) points each re-run command's `--rollout` at the live `Work/Tasks/<rollout-slug>.md`, never the archive path, because this form never moves the note (a later full ceremony re-points it at the post-move path)") ||
    !ceremony.includes('The full ceremony (never the sign-off form below) also re-points at the post-move path every re-run command whose `--rollout` still names the live `Work/Tasks/<rollout-slug>.md`') ||
    !before(form, 'the phase close', 'await-sign-off --rollout') || !before(form, 'await-sign-off --rollout', '`/thread:close`')) {
    fails.push('form')
  }

  // question-tool: the form never calls it, live work or not; § 6.5's turn names the exception.
  if (!form.includes('**the sign-off form never calls the question tool**, live work or not') ||
    !form.includes('the turn ends on its `ROLLOUT-STATUS … state=halted reason="awaiting sign-off: [[<slug>]]"` line') ||
    !turn.includes("The sign-off form's halt is the one `halted` turn that never asks through the question tool (§ 4.5 step 5)") ||
    /may put the sign-off to Lachy through the question tool/.test(form)) {
    fails.push('question-tool')
  }

  // standing-37: § 3.7's paragraph: total exposure, the task's ceiling never a target, irreversible never passes and a
  // credential only as a declared test credential, a gate it cannot price asks, the month line summed from the log's standing lines, and spend never asked
  // ahead; the sign-off flow says a covered gate never reaches Lachy.
  if (!standing.includes('**total exposure**') || !standing.includes("it records the total exposure as the task's ceiling, never a target") ||
    !standing.includes('Irreversible gates never pass under it; a credential gate passes only as a declared test credential (ADR 0063') ||
    !standing.includes('a gate it cannot price asks') ||
    !standing.includes('`(approved <date> under the standing approval: …)`') ||
    !standing.includes("this calendar month's standing-approved spend") || !standing.includes('`signed under the standing approval:`') ||
    !standing.includes('Spend is never asked ahead (schedule § 3.6)') ||
    !collapse(section(f.execute, S37) ?? '').includes("A spend gate the standing approval covers never reaches you: step 1.2's *Standing approval* signs it before the turn derives its needs-you items (ADR 0034).")) {
    fails.push('standing-37')
  }

  // s7: § 7's awaiting-sign-off bullet is a designed stop with its reason, and the stuck bullet names no gate reason.
  if (!signOff7.includes('`reason="awaiting sign-off: [[task]]"` — a **designed** stop (ADR 0034), not a failure') ||
    !signOff7.includes("The halted turn lists each gate in the report's `Needs you:` block") ||
    !stuck7 || stuck7.includes('gated inputs await sign-off') || !stuck7.includes('the gate as an (a) item')) {
    fails.push('s7')
  }

  // reinstate: under `paused_for: sign-off`, the standing approval runs, then clear-pause; its exit 3 halts with both
  // stamps kept and no resume, loop, ceremony or heartbeat.
  if (!reinstate.includes('`paused_for: sign-off`') || !before(reinstate, 'approve-gates --standing', 'then `clear-pause`') ||
    !reinstate.includes('on its exit 3, print `[[<rollout>]] still awaiting sign-off:` with each `STILL-AWAITING` line') ||
    !reinstate.includes('leave both stamps, run no `resume`, loop, ceremony or heartbeat') ||
    !reinstate.includes('state=halted reason="awaiting sign-off: [[<slug>]]"')) {
    fails.push('reinstate')
  }

  // exclusion-e: (e) never doubles the sign-off halt's items, which are (a).
  if (!items.includes('not the awaiting-sign-off halt, whose items are (a)')) fails.push('exclusion-e')

  // schedule-sweep: § 3.6 runs the script; the output is the recall floor, never the verdict; a currency amount is never
  // dismissed; each dismissal is listed at step 8.
  if (!s36.includes('python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py sweep <note>...') ||
    !s36.includes('**The sweep is the recall floor, never the verdict**') ||
    !s36.includes('a currency amount, or a spend word about something the task buys or runs, is never dismissed') ||
    !s36.includes('step 8 lists each dismissal on one line (`swept, dismissed: [[task]] <word> (<why>)`)') ||
    !s36.includes('never a shell variable') || !collapse(f.schedule).includes('swept, dismissed: [[task-u]]')) {
    fails.push('schedule-sweep')
  }

  // spend-recorded (Chorus ADR 0108 d4): § 3.6 never asks spend; a spend hit is recorded (step 7's Planner line under
  // `(recorded <date>)`), a limit Lachy names is shown and honoured, and with the approval off every spend gate reaches
  // him mid-run. Step 7 keeps the `(asked ahead)` section for a named limit (its Spend and Planner lines: the Planner
  // line's example and its per-item rule), adds the `(recorded)` heading, and the sanctioned-exceptions sentence names
  // all three records.
  const planner = sch7raw.split('\n').find((l) => l.startsWith('- Planner:')) ?? ''
  if (!s36.includes('**Spend is recorded, never asked** (Chorus ADR 0108 d4).') ||
    !s36.includes('step 7 writes its Planner line under `## Decisions (recorded <YYYY-MM-DD>)`') ||
    !s36.includes('with the standing approval off (built-in 0), every spend gate reaches him mid-run') ||
    !s36.includes('is shown and honoured, never asked again') || s36.includes('up to what total exposure in USD') ||
    !sch7raw.includes('## Decisions (asked ahead <YYYY-MM-DD>)') ||
    !sch7raw.includes('- Spend: Lachy approved up to <N> USD total exposure for this task at /thread:schedule') ||
    !sch7raw.includes('## Decisions (recorded <YYYY-MM-DD>)') ||
    !planner.includes('`spend: <what> — cap 50 USD per Login per month across 3 Logins`') ||
    !planner.includes('(never "every push" or "each image")') ||
    !sch7.includes('the § 3.6 records: `spend_approval_usd: <N>` above the standing approval and the `## Decisions (asked ahead <date>)` section for a limit Lachy named, the `## Decisions (recorded <date>)` Planner line for every other spend hit, and a credential or irreversible sign-off\'s `## Approved gates` bullet')) {
    fails.push('spend-recorded')
  }

  // reshuffle: R3 records a spend smell, never grilled, and keeps § 3.6's ask-ahead for a credential or irreversible
  // gate; R5.2 writes the records as schedule step 7 does, the `(recorded)` section among them.
  if (!r3.includes('**(c) gates ahead** (ADR 0034)') || !r3.includes('a spend smell is recorded, never grilled') ||
    !r3.includes("§ 3.6's ask-ahead question") || r3.includes('up to what total exposure in USD') ||
    !r5.includes('exactly as schedule step 7 does') || !r5.includes('`## Decisions (recorded <date>)`')) {
    fails.push('reshuffle')
  }

  // month-line (p30-8; ADR 0075 d2): § 6.5 says the log's one writer is approve-gates --standing, whose lines are the
  // month line's ledger; step 1.2's left gates name the month line among their reasons; the Don't forbids writing the
  // log line by hand.
  if (!logLives.includes('Its one writer is `reconcile-rollout.py approve-gates --standing`, which appends') ||
    !logLives.includes("the month line's ledger (§ 3.7)") ||
    !sub2.includes('past the month line') ||
    !donts.includes('nor its `signed under the standing approval:` Needs-you log line')) {
    fails.push('month-line')
  }

  // one-unfinished: a sign-off pause is still the repo's one unfinished rollout, and schedule and status name the path.
  if (!sch0.includes('A rollout awaiting sign-off (`paused_for: sign-off`') ||
    !sch0.includes('sign off, then `/thread:execute`, or `/thread:repair` to defer them') ||
    !collapse(f.status).includes('With `pausedFor: sign-off` → "sign off each waiting gate (or /thread:repair to defer), then /thread:execute [[<rollout>]]; until then it is this project\'s one unfinished rollout on this repo"')) {
    fails.push('one-unfinished')
  }

  // docs: README and CONTEXT.md name the key; the Gated input entry sets the task aside, never the rollout.
  if (!collapse(f.readme).includes('sets `spend_approval_usd` (whole US dollars) under `[defaults]`') ||
    !collapse(f.readme).includes('pause the task for sign-off, never the rollout') ||
    !collapse(f.context).includes('Sets its task aside for sign-off, never the rollout (ADR 0008, ADR 0034).') ||
    !collapse(f.context).includes('the Rollout settings key `spend_approval_usd`')) {
    fails.push('docs')
  }
  // test-credential (ADR 0063): a declared test credential signs itself at the stop, recorded and never asked ahead.
  const tc = labelled(f.execute, S37, 'Test credentials (ADR 0063).')
  const SENT_A = 'A hit inside the recorded test-credential Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded test-credential Planner line)`.'
  const SENT_B = 'A task that already holds that line is recorded, never asked.'
  // review round 2: read in order, a keeps-the-ask sentence before (b) is overridden by it, so it comes after
  const R3_KEEP = 'A non-zero exit, or no class, keeps the ask, and so does a hit naming live or production use, a key the class does not hold, or no mode.'
  if (!tc.includes("the reading's class-independent steps") || !before(tc, "the reading's class-independent steps", 'the class is set') ||
    !before(tc, 'the class is set', 'the class-dependent steps') ||
    !before(tc, 'the class-dependent steps', "the rollout's `env_bootstrap` refreshes the declared file into the task tree with a plain, unconditional `cp`") ||
    !before(tc, 'with a plain, unconditional `cp`', 'each named key is set in that file') ||
    !tc.includes('The class is its own switch') ||
    !tc.includes('re-runs `env_bootstrap` in the task tree before it builds, on a reused tree too') ||
    !tc.includes('A key missing from the file is an `ASK:` naming it at the stop') ||
    !tc.includes('A Leg never signs one') ||
    !s36.includes('**A declared test credential is recorded, never asked** (ADR 0063).') || !s36.includes(SENT_A) || !s36.includes(SENT_B) ||
    !s36.includes('On § Serial path every class credential keeps the ask-ahead: a Leg resolves no class.') ||
    !sch7raw.split('\n').some((l) => l.startsWith('- Planner: word each test-credential gate')) ||
    !collapse(f.schedule).includes("a spend hit, or a credential hit § 3.6 records in the repo's test-credential class") ||
    !collapse(f.orientAll).includes("and a spend hit, or a credential hit § 3.6 records in the repo's test-credential class (ADR 0063)") ||
    !r3.includes("A credential hit whose context names only test-mode or staging use of keys the repo's declared class holds is recorded, never grilled (ADR 0063)") ||
    !r3.includes(SENT_A) || !r3.includes(SENT_B) || !before(r3, SENT_B, R3_KEEP) ||
    !r5.includes("the test-credential Planner line (schedule step 7's, ADR 0063)") ||
    !collapse(f.asking).includes("A credential in its repo's declared test-credential class is never asked ahead (ADR 0063)") ||
    !collapse(f.execfit).includes("a repo's declared test credential (ADR 0063)") ||
    !f.context.includes('**Test credential**') ||
    !f.adr0008.includes('Amended by ADR 0063') ||
    !collapse(f.readme).includes('The class is its own switch, independent of `spend_approval_usd`')) {
    fails.push('test-credential')
  }

  // cap-only (p37-4): a gate the full reading refuses is priced from its readable cap; what still asks is named; the
  // limit's ask is "cannot be priced even from its cap"; ADR 0008 and CONTEXT.md carry it.
  if (!standing.includes('**Cap-only pricing** (p37-4, ADR 0034\'s 2026-11-05 amendment: unpriceable never means asked)') ||
    !standing.includes("when the full reading refuses a gate whose cap reads, its exposure is the cap times the clause's count plus every other USD amount it names, and prose around the cap never asks") ||
    !standing.includes('Still asking: a non-USD amount, a rate, multiplier, `%` or widening word on the cap itself, a plural Logins/accounts/seats/users, or a per-Login, per-account, per-seat or per-user word anywhere.') ||
    !standing.includes('or when it cannot be priced even from its cap') || !standing.includes("`gated_inputs.py`'s standing reading") ||
    !f.adr0008.includes('*(Amended 2026-11-05 by p37-4') ||
    !collapse(f.context).includes('a shape it cannot price, even from its cap alone, asks')) {
    fails.push('cap-only')
  }

  // widest (p48-4, ADR 0034's 2026-11-13 amendment): a gate neither earlier reading prices is read at its widest, so
  // long as a cap word governs one of its amounts; what still asks after it is named; the limit's ask adds "nor read at
  // its widest"; *The Cap's format* says `exposure -` prints the widest amount; ADR 0008, CONTEXT.md and the README
  // carry it.
  const cap37 = labelled(f.execute, S37, "The Cap's format (ADR 0038).")
  if (!standing.includes("**Widest pricing** (p48-4, ADR 0034's 2026-11-13 amendment: a spend plainly under the limit never asks)") ||
    !standing.includes('so long as one amount comes straight after a cap word') ||
    !standing.includes('Still asking after it: a gate that names no amount, or none straight after a cap word, a negated or undecided cap') ||
    !standing.includes(', nor read at its widest.') ||
    !cap37.includes('Since p48-4 a gate neither of those readings prices prints its widest amount') ||
    !f.adr0008.includes('*(Amended 2026-11-13 by p48-4') ||
    !collapse(f.context).includes('read at its widest, is within the limit') ||
    !collapse(f.readme).includes('one whose cap cannot be read either is read at its widest')) {
    fails.push('widest')
  }

  // test-login (p37-4): a credential gate naming only a declared test Login signs itself; machine-wide, declared on his
  // ruling only (p56-5).
  const tl = labelled(f.execute, S37, "A declared test Login (p37-4, ADR 0034's 2026-11-05 amendment).")
  const row3 = collapse((section(f.execute, /^### 3\. /) ?? '').split('\n').find((l) => l.startsWith('| `test_logins` |')) ?? '')
  // § 4.5 step 1.2's Exit 3 and § 6.5 (a) list the same ASK reasons as § 3.7 (review round 1: sibling sites)
  const askReasons = 'unpriceable even at its widest, a bounce, a credential outside the declared test class, an `env_bootstrap` that may not refresh its file, a key missing from it, or a Login gate that names an undeclared Login or anything beside it'
  if (collapse(f.execute).split(askReasons).length !== 3 ||
    !tl.includes('nothing joined beside it (an `@` address, or a conjunction that joins a second thing') ||
    !standing.includes('or a declared test Login (*A declared test Login* below)') ||
    !tc.startsWith('**Test credentials (ADR 0063).** A credential gate passes the standing approval only as a declared test credential or a declared test Login (below), or as a declared metered key (*Metered keys* below)') ||
    !tc.includes('so no class resolves and every class credential there asks') ||
    !tl.includes('one of the machine\'s declared test Logins') || !tl.includes('`(approved <date> under the standing approval: test Login <name>, from <source>)`') ||
    !tl.includes('with no limit, no ledger, no month line and no Needs-you line') ||
    !tl.includes("It is machine-wide, so a Leg's serial note signs one too, and a bounced note signs none") ||
    !tl.includes("Declared on his ruling only (ADR 0063's 2026-11-24 amendment): `test_logins` is his hand edit, or, once he has ruled on that Login in words, an agent's") ||
    !row3.includes('one line under `[defaults]` of `~/.config/thread/rollouts.toml`') ||
    !collapse(f.execfit).includes("and a declared test Login (ADR 0034's 2026-11-05 amendment), a publish never uses") ||
    !collapse(f.snapshot).includes('`test_logins` (p37-4) is the first schema-5 key: an older snapshot ignores it, so its rollouts ask the Login gate as before.') ||
    !f.context.includes('- **Test Login** —') || !collapse(f.context).includes('a Leg never signs one (a Test Login is machine-wide)') ||
    !collapse(f.readme).includes('test_logins = ["dummy"]') || !collapse(f.readme).includes("It is declared on your ruling only: your hand edit, or an agent's once you have ruled on it in words")) {
    fails.push('test-login')
  }

  // test-login-sweep (p39-3): schedule and orient record a credential hit the sweep reads as a declared test Login,
  // never asking it ahead (on § Serial path too, a Leg signs one), and so do the Under the chain, orient-all and
  // Backlog orient lists, each to its Planner line; each keeps-the-ask sentence follows TL_B (review round 2), so a
  // task holding the line still has its other credential hits asked; the sweep's `login` field and its `test_logins`
  // stderr line are worded where it is read (§ 3.6, R3 (c), readiness-grade.md); § 7's test-Login Planner line sits
  // after the test-credential one, so spend-recorded's first `- Planner:` line stays the spend one.
  const tls = labelled(f.schedule, S36, 'A declared test Login is recorded, never asked')
  const sch7lines = sch7raw.split('\n')
  const tcAt = sch7lines.findIndex((l) => l.startsWith('- Planner: word each test-credential gate'))
  const tlAt = sch7lines.findIndex((l) => l.startsWith('- Planner: word each test-Login gate'))
  const s28 = collapse(section(f.schedule, S28) ?? '')
  const s8 = collapse(section(f.schedule, S8) ?? '')
  const scope = collapse(section(f.schedule, SCOPE) ?? '')
  const TL_A = 'A hit inside the recorded test-Login Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded test-Login Planner line)`.'
  const TL_B = 'A task that already holds the test-Login Planner line is recorded, never asked.'
  // review round 2: each keeps-the-ask sentence follows TL_B, so TL_B never exempts the task's other credential hits
  const TL_KEEP = 'A hit with no `login`, or with `login.names` null, keeps the ask-ahead above'
  const TL_KEEP_R3 = 'A hit with no `login`, or with `login.names` null, keeps the ask.'
  const TL_STDERR_R3 = 'A `gated_inputs: test_logins:` stderr line (exit 1) means the declared test Logins could not be read: those hits carry no `login` and keep the ask'
  if (!s36.includes('**A declared test Login is recorded, never asked** (p37-4).') ||
    !tls.includes('A credential hit whose `login.names` the sweep set') || !tls.includes(TL_A) || !tls.includes(TL_B) ||
    !before(tls, TL_B, TL_KEEP) ||
    !tls.includes('The test Logins are machine-wide, so on § Serial path a declared test Login is recorded too: a Leg signs one.') ||
    !s36.includes('A credential hit on a `credential:` gate line naming a Login also carries its `login` reading (`{names, why}`)') ||
    !s36.includes('A `gated_inputs: test_logins:` stderr line (exit 1) means they could not be read: those hits carry no `login` and keep the ask, and every note still printed.') ||
    !s36.includes('(not a test credential, test Login, metered key') ||
    !sch7.includes('For each credential hit § 3.6 recorded as a declared test Login, append the recorded section with the test-Login Planner line below') ||
    tlAt < 0 || tlAt < tcAt ||
    !s28.includes('**`test_logins`** resolves here too (p37-4') || !s28.includes("§ 3.6's sweep reads it itself") ||
    !s8.includes('; test Logins <name>, … (<source>), or none (built-in)') ||
    !s8.includes('[[task-l]] — smells of a credential ("the dummy Claude Login") → plan_approval: required; a declared test Login') ||
    !collapse(f.schedule).includes('or as a declared test Login, gets its Planner line as on every run') ||
    !collapse(f.schedule).includes("section for a member with a spend hit or a declared test Login's hit (the test-Login Planner line)") ||
    !scope.includes('§ 3.6 runs `gated_inputs.py sweep`, which reads task notes and, only when a `credential:` gate line naming a Login needs the declaration, `[defaults] test_logins`') ||
    !collapse(f.orientAll).includes('or as a declared test Login (p37-4), also gets its step 7 `## Decisions (recorded <date>)` Planner line.') ||
    !collapse(f.backlog).includes('A spend or a test-credential hit gets its Planner line, or a credential hit § 3.6 records as a declared test Login (p37-4), the test-Login Planner line.') ||
    !r3.includes('A credential hit the sweep reads as a declared test Login (its `login.names` set) is recorded, never grilled (p37-4)') ||
    !r3.includes(TL_STDERR_R3) ||
    !r3.includes(TL_A) || !r3.includes(TL_B) || !before(r3, TL_B, TL_KEEP_R3) || !before(r3, TL_B, TL_STDERR_R3) ||
    !r5.includes("for a credential recorded as a declared test Login, the test-Login Planner line (schedule step 7's, p37-4)") ||
    !collapse(f.reshuffle).includes("The sweep R3 (c) runs reads `[defaults] test_logins` from the same file through `rollout-settings.py`'s resolve(repo=None), in process") ||
    !collapse(f.asking).includes('A credential gate naming only a declared test Login (`[defaults] test_logins`) is never asked ahead (p37-4)') ||
    !collapse(f.grade).includes('The sweep reads only the notes, and `[defaults] test_logins` from `~/.config/thread/rollouts.toml` (read-only, no git) when a `credential:` gate line naming a Login needs it.') ||
    !collapse(f.grade).includes('means only that the declared test Logins could not be read: every note still printed, so the hits stand as read (fail closed), never a sweep failure.') ||
    !collapse(f.settings).includes("gated_inputs.py's `sweep` CLI (its part 1: schedule § 3.6, orient reshuffle R3 (c)) reads it too") ||
    !collapse(f.context).includes('Schedule and orient record such a gate, never ask it ahead, on a serial chain too.') ||
    !collapse(f.readme).includes('Schedule and orient record such a gate ahead and never ask it: the planner words it as the standing approval reads it.')) {
    fails.push('test-login-sweep')
  }

  // ruled-declaration (p56-5, ADR 0063's 2026-11-24 amendment): an agent writes a declaration Lachy has ruled on in
  // words, through the one writer, and reports it; with no such words it stays his question. A § 3 row that is there
  // says who writes it (a missing row is its own rule's failure).
  const rd = labelled(f.schedule, S36, 'A ruled declaration is written, never handed back')
  const rowU = collapse((section(f.execute, /^### 3\. /) ?? '').split('\n').find((l) => l.startsWith('| `unreachable_paths` |')) ?? '')
  const ROW_WHO = "declared on his ruling only: his hand edit, or an agent's `rollout-settings.py declare` quoting his words"
  const RD_R3 = "A ruled declaration is written, never handed back (ADR 0063's 2026-11-24 amendment): when his answer in the grill rules on the declaration itself, in words that name it"
  const decided = (f.adr0063.split('## Decided for him (overturnable)')[1] ?? '').split('\n').filter((l) => /^\d+\. \*\*/.test(l))
  if (!tl.includes("with no such words it stays his question, a needs-you item, never the lead's inference") ||
    !tc.includes("The class is declared on his ruling only, as a test Login is (below): his hand edit, or an agent's `rollout-settings.py declare` quoting his words") ||
    !donts.includes('Never edit `~/.config/thread/rollouts.toml` yourself: a declaration he has ruled on goes through `rollout-settings.py declare`, a Tuning through `tune.py`, an Inert path through `inert-paths.py`') ||
    (row3 && !row3.includes(ROW_WHO)) || (rowU && !rowU.includes(ROW_WHO)) ||
    !s36.includes("**A ruled declaration is written, never handed back** (ADR 0063's 2026-11-24 amendment).") ||
    !rd.includes('When his answer in the confirm batch rules on the declaration itself, in words that name it') ||
    !rd.includes('rollout-settings.py declare --key <key>') || !rd.includes("--words \"<his words, quoted exactly>\" --said <today's date>") ||
    !rd.includes("Name the `declared` line it prints, verbatim, in step 8's report") ||
    !rd.includes('A non-zero exit prints its line, keeps his sign-off as an ordinary ask-ahead bullet and never blocks the schedule') ||
    !rd.includes('A sign-off of one gate rules on nothing') ||
    !scope.includes("§ 3.6's `rollout-settings.py declare`, run only when his answer in the confirm batch rules on a declaration in words (ADR 0063's 2026-11-24 amendment), writes one line of that file and one line of `rollouts.declarations.jsonl` beside it") ||
    !r3.includes(RD_R3) || !before(r3, 'Asked or recorded here, it is not asked again at schedule.', RD_R3) ||
    !r3.includes('A sign-off of one gate rules on nothing, and a non-zero exit prints its line and keeps the ask.') ||
    !collapse(f.reshuffle).includes("A ruled declaration (R3 (c)) is the one write outside the vault that is not the grill's docs: `rollout-settings.py declare` writes one line of `~/.config/thread/rollouts.toml` and one line of `rollouts.declarations.jsonl` beside it") ||
    !collapse(f.asking).includes("A declaration he has ruled on in words is never handed back to him as a hand edit (ADR 0063's 2026-11-24 amendment): the agent writes it with `rollout-settings.py declare`") ||
    !collapse(f.asking).includes('One he has not ruled on is *yours*.') ||
    !collapse(f.readme).includes('It is declared on your ruling only: write it by hand, or rule on it in words and an agent writes it with `rollout-settings.py declare --repo <clone>`') ||
    !collapse(f.readme).includes("rollout-settings.py declare --key test_logins --value '[\"dummy\"]'") ||
    !collapse(f.readme).includes('records it in `~/.config/thread/rollouts.declarations.jsonl`') ||
    !collapse(f.readme).includes('a declaration you have not ruled on stays your question') ||
    !f.context.includes('- **Ruled declaration** —') || !collapse(f.context).includes('("Agents make any ruled edit", ADR 0063\'s 2026-11-24 amendment)') ||
    !collapse(f.context).includes('_Avoid_: auto-declare, self-approval.') ||
    !f.adr0063.includes('*(Amended 2026-11-24 by p56-5') ||
    !f.adr0063.includes('## Amendment (2026-11-24, p56-5: an agent writes a ruled declaration)') ||
    !f.adr0063.includes('**"Agents make any ruled edit"**') ||
    decided.length !== 9 || !decided[0].startsWith('1. **Ruled means his own words.**') || !decided[2].startsWith('3. **One writer.**') ||
    !decided[4].startsWith('5. **The reader check runs at every write, and there is no `--force`.**') ||
    !collapse(f.settings).includes('The first form, the resolver, writes nothing; `declare` and `undo` (Declaring, below) are the only forms that write.') ||
    !collapse(f.settings).includes("Today is the machine's local date (`_today()`, the one seam)") ||
    !collapse(f.settings).includes("The comment names the line's last declaration and nothing more: the log is the record.")) {
    fails.push('ruled-declaration')
  }

  // metered-key (p56-6, ADR 0063's 2026-11-26 amendment): a declared metered key signs with the spend gate the standing
  // approval signed on its task, reading no limit of its own (MK_S, in four places); schedule and orient record it and
  // its spend Planner line, never asking it ahead; each keeps-the-ask sentence follows its (b); a Leg never signs one.
  const MK_S = 'it signs only with a spend gate the standing approval signed on this task, earlier or in this pass, so with `spend_approval_usd` at 0 it signs only on an earlier signing'
  const mk = labelled(f.execute, S37, 'Metered keys (p56-6).')
  const rowM = collapse((section(f.execute, /^### 3\. /) ?? '').split('\n').find((l) => l.startsWith('| `metered_keys` |')) ?? '')
  const mks = labelled(f.schedule, S36, 'A declared metered key is recorded, never asked')
  const MK_A = 'A hit inside the recorded metered-key Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded metered-key Planner line)`.'
  const MK_B = 'A task that already holds the metered-key Planner line is recorded, never asked.'
  const MK_KEEP = 'A hit naming live or production use, or a key or service the class does not declare, keeps the ask-ahead above.'
  const MK_KEEP_R3 = 'A non-zero exit, no metered keys, a hit naming live or production use, or a key or service the metered keys do not declare keeps the ask.'
  const MK_SERIAL = "On § Serial path a metered key keeps the ask-ahead and holds its row (S4): a Leg resolves no repo class, a named residual of ADR 0063's 2026-11-26 amendment whose follow-up gives a serial note its repo's metered keys."
  const MK_REASONS = ", or a metered key no spend gate it signed carries, one beside an undeclared key or another service, or one missing from its file, § 3.7's *Metered keys*"
  const MK_TWIN = 'A credential hit § 3.6 records as a declared metered key (p56-6) gets the metered-key Planner line, and the spend one when its note holds none.'
  if (!mk.includes(MK_S) || !rowM.includes(MK_S) || !s28.includes(MK_S) || !collapse(f.readme).includes(MK_S) ||
    !standing.includes('or as a declared metered key with its spend gate (*Metered keys* below)') ||
    !sch7.includes('and the metered-key Planner line for a declared metered key it recorded, with the spend Planner line when the note holds none') ||
    !sch7.includes('other than a test-credential, test-Login, metered-key') ||
    !s36.includes('A hit inside a recorded test-credential, test-Login, metered-key') ||
    !s36.includes('and a declared test credential, test Login, metered key') ||
    collapse(f.execute).split(MK_REASONS).length !== 3 ||
    !s36.includes("**A declared metered key is recorded, never asked** (p56-6, ADR 0063's 2026-11-26 amendment).") ||
    !mks.includes(MK_A) || !mks.includes(MK_B) || !before(mks, MK_B, MK_KEEP) || !mks.includes(MK_SERIAL) ||
    !r3.includes(MK_A) || !r3.includes(MK_B) || !before(r3, MK_B, MK_KEEP_R3) ||
    !sch7raw.split('\n').some((l) => l.startsWith('- Planner: word each metered-key gate')) ||
    !s8.includes('; metered keys <NAME> (<service>), … in <file> (file:repo), or none (built-in)') ||
    !collapse(f.orientAll).includes(MK_TWIN) || !collapse(f.backlog).includes(MK_TWIN) ||
    !collapse(f.asking).includes("A credential gate naming only the repo's declared metered keys (`metered_keys`) is never asked ahead (p56-6)") ||
    !collapse(f.execfit).includes("Nor a declared metered key (ADR 0063's 2026-11-26 amendment).") ||
    !collapse(f.snapshot).includes('`metered_keys` (p56-6) is the first schema-9 key: an older snapshot ignores it, so its rollouts ask the metered-key gate as before.') ||
    !f.context.includes('- **Metered key** —') ||
    !f.adr0008.includes('*(Amended 2026-11-26 by p56-6') ||
    !f.adr0063.includes('*(Amended 2026-11-26 by p56-6') ||
    !f.adr0063.includes('## Amendment (2026-11-26, p56-6: a metered key signs with its spend)') ||
    !f.adr0063.includes('**"I shouldn\'t be asked about this."**')) {
    fails.push('metered-key')
  }

  // read-key (p72-3, ADR 0063's 2026-12-20 amendment): a credential gate that is a read-only read with one declared read
  // key signs at the standing approval with no limit, each signing a Cleared for you line (RK_S, in four places);
  // schedule and orient record it, never asking it ahead; each keeps-the-ask sentence follows its (b); a Leg signs only a
  // `[defaults]` one.
  const RK_S = 'It reads no limit: with nothing to price, it signs whatever `spend_approval_usd` is, and each signing is a Cleared for you line.'
  const rk = labelled(f.execute, S37, 'Read keys (p72-3).')
  const rowR = collapse((section(f.execute, /^### 3\. /) ?? '').split('\n').find((l) => l.startsWith('| `read_keys` |')) ?? '')
  const rks = labelled(f.schedule, S36, 'A declared read key is recorded, never asked')
  const RK_A = 'A hit inside the recorded read-key Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded read-key Planner line)`.'
  const RK_B = 'A task that already holds the read-key Planner line is recorded, never asked.'
  const RK_KEEP = 'A hit naming a second act, a spend, two keys, or a key or service the read keys do not declare keeps the ask-ahead above.'
  const RK_KEEP_R3 = 'A non-zero exit, no read keys, a hit naming a second act, a spend, two keys, or a key or service the read keys do not declare keeps the ask.'
  const RK_SERIAL = "On § Serial path a read key is recorded only when S4's call read `read_keys` from `file:defaults`: a Leg resolves `[defaults]` only, so a `file:repo` read key keeps the ask-ahead and holds its row (S4)."
  const RK_REASONS = ", or a read gate that names an undeclared key, a second key or act, or one missing from its file, § 3.7's *Read keys*"
  const RK_TWIN = 'A credential hit § 3.6 records as a declared read key (p72-3) gets the read-key Planner line.'
  if (!rk.includes(RK_S) || !rowR.includes(RK_S) || !s28.includes(RK_S) || !collapse(f.readme).includes(RK_S) ||
    !standing.includes(', or as a declared read key for a read-only read (*Read keys* below)') ||
    !tc.includes('(*Metered keys* below), or as a declared read key (*Read keys* below). A declared test credential is one of') ||
    !rk.includes('A Leg resolves `[defaults]` only, so a serial note signs a `[defaults]` read key and asks a repo one') ||
    !collapse(f.execute).includes('nor a declared read key on a read-only read (p72-3).') ||
    !collapse(f.execute).includes('"task-s: gate approved under the standing approval: <gate> (read key K present in <file>, read-only, <source>)" for a declared read key;') ||
    collapse(f.execute).split(RK_REASONS).length !== 3 ||
    !s36.includes('a declared metered key or a declared read key (below)') ||
    !s36.includes('metered key or read key recorded below)') ||
    !s36.includes('or read-key Planner line is still dismissed by that name') || !s36.includes('or read key is still recorded.') ||
    !sch7.includes('or read-key one under any') ||
    !sch7.includes(', and the read-key Planner line for a declared read key it recorded') ||
    !s8.includes('; read keys <NAME> (<service>), … in <file> (<source>), or none (built-in)') ||
    !s36.includes("**A declared read key is recorded, never asked** (p72-3, ADR 0063's 2026-12-20 amendment).") ||
    !rks.includes(RK_A) || !rks.includes(RK_B) || !before(rks, RK_B, RK_KEEP) || !rks.includes(RK_SERIAL) ||
    !sch7.includes('For each credential hit § 3.6 recorded as a declared read key, append the recorded section with the read-key Planner line below') ||
    !sch7raw.split('\n').some((l) => l.startsWith('- Planner: word each read-key gate')) ||
    !collapse(f.schedule).includes('or as a declared read key; a carried task that has started gets nothing') ||
    !collapse(f.schedule).includes("no declared test Login's or `[defaults]` read key's (§ 3.6 records those)") ||
    !collapse(f.schedule).includes("or a `[defaults]` read key's hit (the read-key Planner line)") ||
    !r3.includes(RK_A) || !r3.includes(RK_B) || !before(r3, RK_B, RK_KEEP_R3) ||
    !r5.includes("for a credential recorded as a declared read key, the read-key Planner line (schedule step 7's, p72-3)") ||
    !collapse(f.orientAll).includes(RK_TWIN) || !collapse(f.backlog).includes(RK_TWIN) ||
    !collapse(f.asking).includes('A credential gate that reads with one declared read key (`read_keys`) is never asked ahead (p72-3)') ||
    !collapse(f.execfit).includes("Nor a declared read key (ADR 0063's 2026-12-20 amendment): a publish is no read.") ||
    !collapse(f.snapshot).includes('`read_keys` (p72-3) is the first schema-11 key: an older snapshot ignores it, so its rollouts ask the read gate as before.') ||
    !f.context.includes('- **Read key** —') ||
    !f.adr0008.includes('*(Amended 2026-12-20 by p72-3') ||
    !f.adr0063.includes('*(Amended 2026-12-20 by p72-3') ||
    !f.adr0063.includes('## Amendment (2026-12-20, p72-3: a read-only read with a declared key is never a gate)') ||
    !f.adr0063.includes('**"Yes, never ask for read-only reads"**')) {
    fails.push('read-key')
  }

  // kindless-replan (p59-2, ADR 0013's 2026-12-03 amendment): a top-level bullet that names no gate kind is never a gate
  // (§ 3.7); the Standing approval's `re-plan:` line is no approval: the lead drops the handle and forgets the judged
  // key, and a repeat is taken out, never an (a) item (step 1.2, the handle paragraph); § 6.5 (a) says the item lasts
  // only until that pass and names the two places that ask him meanwhile; the ADR records the residual with both.
  const s37 = collapse(section(f.execute, S37) ?? '')
  const itemA = lineOf(section(f.execute, S65) ?? '', '- (a) **Gate-pending sign-off**')
  const a13 = collapse(f.adr0013)
  if (!s37.includes('A top-level bullet is a gate only when it starts with one of those three kinds: one that names none is never a gate, but commentary beside an exact `None` and otherwise a `plan-blocked` re-plan, never `gate-pending`') ||
    !s37.includes("A `re-plan:` line of the Standing approval (§ 4.5 step 1.2) drops it too: the task's next start is its own fresh call, never a resume of the stop that named no gate.") ||
    !sub2.includes('A `<slug>: re-plan: …` line on exit 0 is no approval') ||
    !sub2.includes("drop the task's signed-gate handle (§ 3.7)") ||
    !sub2.includes("forget this slug's judged key, so the same pending lines coming back are judged again") ||
    !sub2.includes('A repeat writes no new run, so its feedback fingerprint equals `auto_retry_sha` and *The Overtime and the take-out* takes the task out (same feedback): it is never an (a) item.') ||
    !itemA.includes('the item disappears at that pass') ||
    !itemA.includes("in orient-all § 3's sign-off rows and in repair § 2's gate row") ||
    !f.adr0013.includes('## Amendment (2026-12-03, p59-2: a list item that names no gate kind is never a gate)') ||
    !a13.includes("(2) A gate-pending note whose pending lines all name no kind is still listed for sign-off until the lead's next step 1.2 pass") ||
    !a13.includes("orient-all's sign-off rows (estate-dispatch.py's `signOffs[]` with `ask: true`) and repair's gate row")) {
    fails.push('kindless-replan')
  }

  // month-ahead (p60-3, ADR 0034's 2026-12-03 amendment): a month a run looks set to take past the standing approval's
  // month line is put once, as schedule § 1.5's round's last question, which unfinished-rollout.py spend-ahead builds;
  // his yes gives each counted task its own limit and month line, a stamp § 3.6 reads as that answer's record and never
  // as a limit he named; what the question did not count is named on step 8's line; the no-round forms owe a follow-up.
  const MA = labelled(f.schedule, /^### 1\.5\. /, 'The month line (p60-3')
  const round15 = labelled(f.schedule, /^### 1\.5\. /, 'The round.')
  const SERIAL = /^## Serial path/
  const s35 = labelled(f.schedule, SERIAL, 'S3.5. Pre-flight.')
  const s6 = labelled(f.schedule, SERIAL, 'S6. Stamp.')
  const s7s = labelled(f.schedule, SERIAL, 'S7. Summary.')
  const dontGit = collapse(f.schedule.split('\n').find((l) => l.startsWith("- Don't run `git`")) ?? '')
  const s45 = collapse(section(f.schedule, S45) ?? '')
  const after45 = labelled(f.schedule, S45, 'After the Pre-flight.')
  const taskM = lineOf(section(f.schedule, S8) ?? '', '  - [[task-m]] — smells')
  const ml8 = labelled(f.schedule, S8, 'Month line (§ 1.5, p60-3).')
  const o6 = collapse(section(f.orient, /^### 6\. /) ?? '')
  const o7 = collapse(section(f.orient, /^### 7\. /) ?? '')
  const ORIENT_MA = 'never a confirm), and last its month-line question when the run looks set to cross the spend line (schedule § 1.5, p60-3)'
  const a34 = collapse(section(f.adr0034, /^## Amendment \(2026-12-03, p60-3/) ?? '')
  const literal = (text, re) => (text.match(re) ?? [null, null])[1]
  const invite = (text) => literal(text, /^NOTE_INVITE = "([^"]*)"/m)
  if (!MA.includes('unfinished-rollout.py spend-ahead --rank "$S/rank.json" --tasks <queue[] less the kept> [--repo <§ 0\'s resolved path> | --rollout <rollout>]') ||
    !MA.includes('no recommendation') || !MA.includes('_shared/asking.md') || !MA.includes('Owner *yours*') ||
    !MA.includes('- `Go past the line for these tasks`: keep its `record[]` as built') || !MA.includes('- `Keep the line`: nothing is recorded.') ||
    !MA.includes('Only the label is a yes: the bullet quotes it as his answer, so the record never holds words he did not say.') ||
    !MA.includes('a spend it can price on its own month line') ||
    !MA.includes('Any other typed answer, a yes in his own words, a month total or a condition included, writes nothing') ||
    !MA.includes('never writes a wider grant than the question showed') ||
    !MA.includes('passes neither `--repo` nor `--rollout`') ||
    !round15.includes('and last the month line when the run looks set to cross it (**The month line**, below)') ||
    !s35.includes('never a confirm; then the month line, § 1.5, when the run looks set to cross it') ||
    !o6.includes(ORIENT_MA) || !o7.includes(ORIENT_MA) ||
    !scope.includes("§ 1.5's `unfinished-rollout.py spend-ahead` reads the rank file, the named task notes") ||
    !scope.includes('his month-line answer is written only at step 7, S6 or Join') ||
    !dontGit.includes("§ 1.5's `unfinished-rollout.py spend-ahead`, whose `rollout-settings.py` read runs that same read-only `git remote get-url origin` (listed under Scope)") ||
    !s36.includes("is that answer's record, never a limit Lachy named") || !s36.includes('no Spend line') ||
    !sch7.includes('; a month-line stamp (§ 3.6) is no named limit and gets no Spend line') ||
    !s6.includes("(never a month-line stamp's, § 3.6)") ||
    !taskM.includes('signed ahead at the month line (asked') || taskM.includes('you named it') ||
    !ml8.includes('already signed ahead at the month line: [[x]] (asked <date>)') ||
    !ml8.includes('not counted at the month line: [[x]], [[y]] (spend recorded at § 3.6, the grade named none)') ||
    !s7s.includes('not counted at the month line') ||
    !s45.includes('never merge two tasks that each hold a spend limit of their own') ||
    !after45.includes('takes the `spend_approval_usd:` of the one folded member that holds one') ||
    !sch7.includes("For each task in § 1.5's month-line `record[]`") || !sch7.includes("§ 1.5's month-line stamps") ||
    !standing.includes('A month a run looks set to take past the line is put once at schedule') ||
    !collapse(f.asking).includes('a month a run looks set to take past the line is *yours*, put once at schedule § 1.5 (p60-3)') ||
    !a34 || !a34.includes('Chorus ADR 0108 d4') ||
    !a34.includes('What the yes signs: each counted task its own US$600 a gate and its own US$600 month line, for a spend the standing approval can price, so n tasks is up to n × US$600') ||
    !a34.includes('A spend the grade did not name is not counted and signs on the shared line') || !a34.includes('a follow-up is owed') ||
    !invite(f.unfinished) || invite(f.unfinished) !== invite(f.dispatch)) {
    fails.push('month-ahead')
  }
  return fails
}

test('execute, schedule, reshuffle, status, README and CONTEXT.md hold every standing-approval rule', () => {
  assert.deepEqual(checkStanding(real), [])
})

// ---- controls: each mutates the real text in one place and must fail with exactly its rule ---------

const RULES = ['step12', 'halt-guard', 'form', 'question-tool', 'standing-37', 's7', 'reinstate', 'exclusion-e',
  'schedule-sweep', 'spend-recorded', 'reshuffle', 'month-line', 'one-unfinished', 'docs', 'test-credential', 'cap-only', 'test-login',
  'test-login-sweep', 'widest', 'ruled-declaration', 'metered-key', 'kindless-replan', 'month-ahead', 'read-key']
const CONTROLLED = new Set()

function edit(text, from, to) {
  assert.ok(text.includes(from), `control setup: ${from.slice(0, 80)} not found`)
  return text.replace(from, to)
}
const only = (file, from, to, rule, label) => {
  CONTROLLED.add(rule)
  assert.deepEqual(checkStanding({ ...real, [file]: edit(real[file], from, to) }), [rule], label)
}
// The raw span of `phrase` in `text`, each space in it matching any run of whitespace, so a control survives a reflow.
function span(text, phrase) {
  const re = new RegExp(phrase.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'))
  const m = text.match(re)
  assert.ok(m, `control setup: ${phrase.slice(0, 80)} not found`)
  return m[0]
}
// Move `phrase` (a sentence with its leading space) to just before `anchor` in `file`, raw spans found by span().
function movedBefore(file, phrase, anchor) {
  const p = span(real[file], phrase)
  const rest = real[file].replace(p, '')
  const a = span(rest, anchor)
  return { ...real, [file]: rest.replace(a, () => `${p.trimStart()} ${a}`) }
}

test('control: the Standing approval after the seeded revises fails step12', () => {
  const l = real.execute.split('\n').find((x) => /^ {3}2\. \*\*Standing approval/.test(x))
  const sa = l.slice(0, l.indexOf(' **Seeded revises'))
  const rest = l.slice(l.indexOf('**Seeded revises'))
  CONTROLLED.add('step12')
  assert.deepEqual(checkStanding({ ...real, execute: real.execute.replace(l, `   2. ${rest} ${sa.replace(/^ {3}2\. /, '')}`) }), ['step12'])
  only('execute', 'it counts as "sub-step 2 launched", so', 'so', 'step12', 'not counted as launched')
})

test('control: a halt guard that sends awaiting-sign-off to § 7 fails halt-guard', () => {
  only('execute', "`awaiting-sign-off` → step 5's *Completion awaiting sign-off* form; ", '', 'halt-guard', 'no form route')
})

test('control: a waiting bullet without `not landed` fails form', () => {
  only('execute', '`- [[<slug>]] not landed: awaiting your sign-off: <gate verbatim>`', '`- [[<slug>]] awaiting your sign-off: <gate verbatim>`',
    'form', 'landing evidence')
  only('execute', "It skips the `status: done` stamp, the Post-rollout follow-ons, the canary's `retire` and the archive move",
    "It also stamps `status: done` and archives the note", 'form', 'archived')
})

test("control: a sign-off form whose phase-close follow-on uses the archive path, or a ceremony that never re-points it, fails form", () => {
  only('execute', "points each re-run command's `--rollout` at the live `Work/Tasks/<rollout-slug>.md`, never the archive path",
    "points each re-run command's `--rollout` at `Work/Tasks/Archive/Rollouts/<rollout-slug>.md`", 'form', 'archive path in the form')
  only('execute', ' The full ceremony (never the sign-off form below) also re-points at the post-move path every re-run command whose `--rollout` still names the live `Work/Tasks/<rollout-slug>.md` (the sign-off form writes them so), since the move below archives the note.',
    '', 'form', 'no re-point in the full ceremony')
})

test('control: a form that asks through the question tool fails question-tool', () => {
  only('execute', '**the sign-off form never calls the question tool**, live work or not',
    'the sign-off form may put the sign-off to Lachy through the question tool', 'question-tool', 'asks')
})

test('control: an exposure read as a target fails standing-37', () => {
  only('execute', "it records the total exposure as the task's ceiling, never a target", 'it records the total exposure as the budget to spend',
    'standing-37', 'a target')
})

test('control: an awaiting-sign-off stop read as a failure fails s7', () => {
  only('execute', '— a **designed** stop (ADR 0034), not a failure', '— a failure', 's7', 'not designed')
})

test('control: a reinstate that clears the pause before the standing approval fails reinstate', () => {
  only('execute', 'first runs `reconcile-rollout.py approve-gates --standing --tasks <slug> --rollout <rollout-note>` for each gate-pending task (a limit raised meanwhile, or a task stamp, now applies), then `clear-pause`',
    'first runs `clear-pause`, then `reconcile-rollout.py approve-gates --standing --tasks <slug> --rollout <rollout-note>` for each gate-pending task', 'reinstate', 'order')
})

test('control: (e) that also lists the sign-off halt fails exclusion-e', () => {
  only('execute', ' not the awaiting-sign-off halt, whose items are (a), §4.5 step 5;', '', 'exclusion-e', 'doubled')
})

test('control: § 3.6 dropping the dismissal listing fails schedule-sweep', () => {
  only('schedule', '- step 8 lists each dismissal on one line (`swept, dismissed: [[task]] <word> (<why>)`), so nothing drops silently;\n', '',
    'schedule-sweep', 'silent dismissals')
})

test('control: § 3.6 asking the spend question again fails spend-recorded', () => {
  only('schedule', '**Spend is recorded, never asked** (Chorus ADR 0108 d4).',
    '**Spend is recorded, never asked** (Chorus ADR 0108 d4). Ask: "up to what total exposure in USD?"', 'spend-recorded', 'asks again')
})

test('control: § 7 dropping the Planner line fails spend-recorded', () => {
  const l = real.schedule.split('\n').find((x) => x.startsWith('- Planner:'))
  only('schedule', l + '\n', '', 'spend-recorded', 'no Planner line')
})

test('control: R3 grilling a spend smell, or R5.2 without the step-7 write, fails reshuffle', () => {
  only('reshuffle', 'a spend smell is recorded, never grilled', 'a spend smell gets the spend question', 'reshuffle', 'grilled')
  only('reshuffle', 'exactly as schedule step 7 does', 'as the task-writer prefers', 'reshuffle', 'no write')
})

test('control: § 6.5 without the standing lines, or step 1.2 without the month line, fails month-line', () => {
  const l = real.execute.split('\n').find((x) => x.startsWith('**Where the log lives.**')) ?? ''
  const END = "the month line's ledger (§ 3.7)."
  const from = l.slice(l.indexOf(' Its one writer is `reconcile-rollout.py approve-gates --standing`'))
  assert.ok(from.length > 1 && from.includes(END), 'control setup: the standing-lines sentence')
  const sentence = from.slice(0, from.indexOf(END) + END.length)
  only('execute', sentence, '', 'month-line', 'no standing lines')
  only('execute', "the item's `→` detail (over the limit, past the month line, unpriceable even at its widest,",
    "the item's `→` detail (over the limit, unpriceable even at its widest,", 'month-line', 'no month line in step 1.2')
})

test('control: schedule § 0 without the sign-off sentence fails one-unfinished', () => {
  only('schedule', 'A rollout awaiting sign-off (`paused_for: sign-off`', 'A rollout (`paused_for: sign-off`', 'one-unfinished', 'no § 0 sentence')
})

test('control: a README without the key fails docs', () => {
  only('readme', 'sets\n`spend_approval_usd` (whole US dollars) under `[defaults]`', 'sets it', 'docs', 'no README line')
})

test('control: each test-credential pin, removed in one place, fails test-credential alone', () => {
  const TC = 'test-credential'
  only('execute', ' The class is its own switch: it signs at', ' It signs at', TC, '§ 3.7: no own switch')
  only('execute', ', on a reused tree too, so the plain `cp` brings the key in', ', so the plain `cp` brings the key in', TC, '§ 3.7: no reused-tree refresh')
  only('execute', 'A key missing from the file is an `ASK:` naming it at the stop', 'A missing key is signed anyway at the stop', TC, '§ 3.7: no missing-key ask')
  only('execute', ' A Leg never signs one:', ' A Leg may sign one:', TC, '§ 3.7: a Leg signs one')
  only('execute', "the rollout's `env_bootstrap` refreshes the declared file into the task tree with a plain, unconditional `cp`; ", '', TC, '§ 3.7: no refresh check')
  only('schedule', '**A declared test credential is recorded, never asked** (ADR 0063).', '**A declared test credential is asked ahead** (ADR 0063).', TC, '§ 3.6: asked ahead')
  only('schedule', ' A hit inside the recorded test-credential Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded test-credential Planner line)`.', '', TC, '§ 3.6: no sentence (a)')
  only('schedule', ' A task that already holds that line is recorded, never asked.', '', TC, '§ 3.6: no sentence (b)')
  only('schedule', ' On § Serial path every class credential keeps the ask-ahead: a Leg resolves no class.', '', TC, '§ 3.6: no serial sentence')
  const l = real.schedule.split('\n').find((x) => x.startsWith('- Planner: word each test-credential gate'))
  only('schedule', l + '\n', '', TC, '§ 7: no test-credential Planner line')
  only('schedule', ", or a credential hit § 3.6 records in the repo's test-credential\n   class", '', TC, 'Under the chain 7: no class')
  only('orientAll', ", or a credential hit § 3.6 records in the repo's test-credential class (ADR 0063)", '', TC, 'orient-all 9: no class')
  only('reshuffle', 'is recorded, never grilled (ADR 0063)', 'is grilled ahead (ADR 0063)', TC, 'R3: grilled')
  only('reshuffle', span(real.reshuffle, 'A hit inside the recorded test-credential Planner line is dismissed'), 'A hit inside the recorded test-credential Planner line is asked', TC, 'R3: no sentence (a)')
  only('reshuffle', span(real.reshuffle, 'A task that already holds that line is recorded, never asked.'), 'A task that already holds that line is asked again.', TC, 'R3: no sentence (b)')
  CONTROLLED.add(TC)
  assert.deepEqual(checkStanding(movedBefore('reshuffle', ' A non-zero exit, or no class, keeps the ask, and so does a hit naming live or production use, a key the class does not hold, or no mode.',
    'A hit inside the recorded test-credential Planner line')), [TC], 'R3: the keeps-the-ask sentence before (b)')
  only('reshuffle', "the test-credential Planner line (schedule step 7's, ADR 0063)", 'nothing', TC, 'R5: no record')
  only('asking', "- A credential in its repo's declared test-credential class is never asked ahead (ADR 0063): the standing approval signs it at the stop, or asks then.\n", '', TC, 'asking.md: no bullet')
  only('execfit', "a repo's declared test credential (ADR 0063)", 'none', TC, 'execution-fit: no qualifier')
  only('context', '- **Test credential** —', '- **Safe key** —', TC, 'CONTEXT.md: no entry')
  only('adr0008', 'Amended by ADR 0063', 'Amended by a later ADR', TC, 'ADR 0008: no amendment')
  only('readme', 'The class is its own switch, independent of\n`spend_approval_usd`', 'The class needs\n`spend_approval_usd`', TC, 'README: no own switch')
})

test('control: each cap-only pin, removed in one place, fails cap-only alone', () => {
  const C = 'cap-only'
  only('execute', '**Cap-only pricing** (p37-4,', 'Pricing (p37-4,', C, '§ 3.7: no label')
  only('execute', ', and prose around the cap never asks (', ', and prose around the cap asks (', C, '§ 3.7: prose asks')
  only('execute', ' Still asking: a non-USD amount, a rate,', ' Still asking: a rate,', C, '§ 3.7: currency dropped from what asks')
  only('execute', 'or when it cannot be priced even from its cap, nor', 'or when it cannot be priced, nor', C, '§ 3.7: no cap in the limit sentence')
  only('execute', "with `gated_inputs.py`'s standing reading,", "with `gated_inputs.py`'s exposure reading,", C, '§ 3.7: the exposure reading')
  only('adr0008', '*(Amended 2026-11-05 by p37-4', '*(Amended 2026-11-05 by a later task', C, 'ADR 0008: no p37-4 line')
  only('context', 'a shape it cannot price, even from its cap alone,\n  asks', 'a shape it cannot price\n  asks', C, 'CONTEXT.md: no cap alone')
})

test('control: each widest pin, removed in one place, fails widest alone', () => {
  const W = 'widest'
  only('execute', '**Widest pricing** (p48-4,', 'Pricing (p48-4,', W, '§ 3.7: no label')
  only('execute', 'so long as one amount comes straight after a cap word', 'whatever its words', W, '§ 3.7: no governed cap word')
  only('execute', 'Still asking after it: a gate that names no amount, or none straight after a cap word, a negated or undecided cap',
    'Still asking after it: a gate that names no amount', W, '§ 3.7: what still asks')
  only('execute', ', nor read at its widest.', '.', W, '§ 3.7: no widest in the limit sentence')
  only('execute', 'Since p48-4 a gate neither of those readings prices prints its widest amount', 'Since p48-4 a gate neither of those readings prices prints null',
    W, "the Cap's format: no widest amount")
  only('adr0008', '*(Amended 2026-11-13 by p48-4', '*(Amended 2026-11-13 by a later task', W, 'ADR 0008: no p48-4 line')
  only('context', 'read at its widest, is within the limit', 'read at its cap, is within the limit', W, 'CONTEXT.md: no widest')
  only('readme', 'is read at its widest', 'asks', W, 'README: no widest')
})

test('control: each test-login pin, removed in one place, fails test-login alone', () => {
  const L = 'test-login'
  only('execute', ' or a declared test Login (*A declared test Login* below),', ',', L, '§ 3.7: standing names no test Login')
  only('execute', 'only as a declared test credential or a declared test Login (below), or as', 'only as a declared test credential, or as', L, 'Test credentials: old first sentence')
  only('execute', 'so no class resolves and every class credential there asks', 'so no class resolves and every credential there asks', L, 'Test credentials: every credential asks on a Leg')
  only('execute', ' It is machine-wide, so a Leg\'s serial note signs one too, and a bounced note signs none.', '', L, 'the paragraph: not machine-wide')
  only('execute', "Declared on his ruling only (ADR 0063's 2026-11-24 amendment): `test_logins` is his hand edit, or,", 'Any agent may write `test_logins`: it is his hand edit, or,', L, 'the paragraph: not on his ruling only')
  only('execute', ', with no limit, no ledger, no month line and no Needs-you line:', ', against the limit:', L, 'the paragraph: a limit')
  const row = real.execute.split('\n').find((x) => x.startsWith('| `test_logins` |'))
  only('execute', row + '\n', '', L, '§ 3: no test_logins row')
  only('execfit', 'and a\n  declared test Login', 'and no\n  test Login', L, 'execution-fit: no test Login')
  only('snapshot', '`test_logins` (p37-4) is the first schema-5 key', '`test_logins` (p37-4) is a key', L, 'engine-snapshot.md: no schema-5 sentence')
  only('context', '- **Test Login** —', '- **Dummy Login** —', L, 'CONTEXT.md: no entry')
  only('context', '(a Test Login is machine-wide)', '(none is)', L, 'CONTEXT.md: Test credential entry')
  only('readme', span(real.readme, "It is declared on your ruling only: your hand edit, or an agent's once you have ruled on it in words"), 'Any agent may write it', L, 'README: not on his ruling only')
  // review round 1: step 1.2's Exit 3 and § 6.5 (a) name the test-Login asks, and § 3.7 names step 5 (nothing joined)
  const MKR = ", or a metered key no spend gate it signed carries, one beside an undeclared key or another service, or one missing from its file, § 3.7's *Metered keys*"
  const RKR = ", or a read gate that names an undeclared key, a second key or act, or one missing from its file, § 3.7's *Read keys*"
  only('execute', `a key missing from it, or a Login gate that names an undeclared Login or anything beside it, § 3.7's *A declared test Login*${MKR}${RKR}). Exit 1:`,
    `or a key missing from it${MKR}${RKR}). Exit 1:`, L, 'step 1.2: no test-Login asks')
  only('execute', `a key missing from it, or a Login gate that names an undeclared Login or anything beside it, § 3.7's *A declared test Login*${MKR}${RKR}) carries`,
    `or a key missing from it${MKR}${RKR}) carries`, L, '§ 6.5 (a): no test-Login asks')
  only('execute', 'nothing joined beside it (an `@` address, or a conjunction that joins a second thing', 'nothing beside it (a second thing', L,
    'the paragraph: no step 5')
})

test('control: each test-login-sweep pin, removed in one place, fails test-login-sweep alone', () => {
  const TLS = 'test-login-sweep'
  only('schedule', '**A declared test Login is recorded, never asked** (p37-4).', '**A declared test Login is asked ahead** (p37-4).', TLS, '§ 3.6: asked ahead')
  only('schedule', 'A credential hit whose `login.names` the sweep set', 'A credential hit whose context names a Login', TLS, '§ 3.6: not the sweep field')
  only('schedule', ' A hit inside the recorded test-Login Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded test-Login Planner line)`.', '', TLS, '§ 3.6: no sentence (a)')
  only('schedule', ' A task that already holds the test-Login Planner line is recorded, never asked.', '', TLS, '§ 3.6: no sentence (b)')
  only('schedule', ' The test Logins are machine-wide, so on § Serial path a declared test Login is recorded too: a Leg signs one.', '', TLS, '§ 3.6: no serial sentence')
  only('schedule', ' A credential hit on a `credential:` gate line naming a Login also carries its `login` reading (`{names, why}`)', ' It', TLS, '§ 3.6: no login field')
  only('schedule', 'A `gated_inputs: test_logins:` stderr line (exit 1) means they could not be read: those hits carry no `login` and keep the ask, and every note still printed.',
    'A `gated_inputs: test_logins:` stderr line is a broken sweep.', TLS, '§ 3.6: the stderr line a failure')
  only('schedule', '(not a test credential, test Login, metered key', '(not a test credential, metered key', TLS, '§ 3.6: Ask ahead holds the Login')
  only('schedule', '- For each credential hit § 3.6 recorded as a declared test Login, append', '- For each credential hit § 3.6 recorded as a declared test Login, skip', TLS, '§ 7: no bullet')
  const tl = real.schedule.split('\n').find((x) => x.startsWith('- Planner: word each test-Login gate'))
  const tc = real.schedule.split('\n').find((x) => x.startsWith('- Planner: word each test-credential gate'))
  only('schedule', tl + '\n', '', TLS, '§ 7: no test-Login Planner line')
  CONTROLLED.add(TLS)
  const moved = real.schedule.replace(tl + '\n', '').replace(tc, `${tl}\n${tc}`)
  assert.deepEqual(checkStanding({ ...real, schedule: moved }), [TLS], '§ 7: the test-Login line before the test-credential one')
  only('schedule', "§ 3.6's sweep reads it itself", '§ 3.6 asks it', TLS, '§ 2.8: no test_logins bullet')
  only('schedule', '; test Logins <name>, … (<source>), or none (built-in)', '', TLS, 'step 8: no Settings clause')
  only('schedule', '  - [[task-l]] — smells of a credential', '  - [[task-q]] — smells of a credential', TLS, 'step 8: no [[task-l]] line')
  only('schedule', ' or as a declared test Login,', ',', TLS, 'Under the chain 7: no test Login')
  only('schedule', " or a declared test Login's hit (the test-Login Planner line)", '', TLS, 'S6: no test-Login Planner line')
  only('schedule', ", which reads task notes and, only when a `credential:` gate line naming a Login needs the declaration,", ' (it reads task notes only), and', TLS, '§ Scope: task notes only')
  only('orientAll', ' or as a declared test Login (p37-4),', ',', TLS, 'orient-all 9: no test Login')
  only('orientAll', ' also gets its step 7 `## Decisions (recorded <date>)` Planner line.', ' also gets its step 7 line.', TLS, 'orient-all 9: no recorded section')
  only('backlog', span(real.backlog, ', or a credential hit § 3.6 records as a declared test Login (p37-4), the test-Login Planner line.'), '.', TLS, 'backlog 16: no test Login')
  only('reshuffle', span(real.reshuffle, 'is recorded, never grilled (p37-4)'), 'is grilled ahead (p37-4)', TLS, 'R3: grilled')
  only('reshuffle', span(real.reshuffle, 'A `gated_inputs: test_logins:` stderr line (exit 1) means the declared test Logins could not be read'),
    'a `gated_inputs: test_logins:` stderr line is a broken sweep. It means the declared test Logins could not be read', TLS, 'R3: the stderr line a broken sweep')
  only('reshuffle', span(real.reshuffle, 'A hit inside the recorded test-Login Planner line is dismissed'), 'A hit inside the recorded test-Login Planner line is asked', TLS, 'R3: no sentence (a)')
  only('reshuffle', span(real.reshuffle, 'A task that already holds the test-Login Planner line is recorded, never asked.'), 'A task that already holds the test-Login Planner line is asked again.', TLS, 'R3: no sentence (b)')
  // review round 2: a keeps-the-ask sentence before (b) reads as overridden by it
  assert.deepEqual(checkStanding(movedBefore('schedule', ' A hit with no `login`, or with `login.names` null, keeps the ask-ahead above; its why (a deny word, an undeclared Login, none declared) may be named in the batch.',
    'A hit inside the recorded test-Login Planner line')), [TLS], '§ 3.6: the keeps-the-ask sentence before (b)')
  assert.deepEqual(checkStanding(movedBefore('reshuffle', ' A hit with no `login`, or with `login.names` null, keeps the ask.',
    'A hit inside the recorded test-Login Planner line')), [TLS], 'R3: the keeps-the-ask sentence before (b)')
  assert.deepEqual(checkStanding(movedBefore('reshuffle', ' A `gated_inputs: test_logins:` stderr line (exit 1) means the declared test Logins could not be read: those hits carry no `login` and keep the ask; every note still printed.',
    'A hit inside the recorded test-Login Planner line')), [TLS], 'R3: the stderr sentence before (b)')
  only('reshuffle', 'for a credential recorded as a declared test Login, the test-Login\n     Planner line', 'for a credential recorded as a declared test Login, nothing, not the test-Login\n     Planner line', TLS, 'R5.2: no record')
  only('reshuffle', ' The sweep R3 (c) runs reads `[defaults] test_logins`', ' The sweep R3 (c) runs reads task notes only, not `[defaults] test_logins`', TLS, 'write surface: no settings read')
  only('asking', '- A credential gate naming only a declared test Login (`[defaults] test_logins`) is never asked ahead (p37-4): the standing approval signs it at the stop, or asks then.\n', '', TLS, 'asking.md: no bullet')
  only('grade', 'The sweep reads only the notes, and', 'The sweep reads the notes, git and', TLS, 'readiness-grade: no read clause')
  only('grade', ', never a sweep failure.', '.', TLS, 'readiness-grade: exit 1 a sweep failure')
  const i = real.settings.indexOf("gated_inputs.py's `sweep` CLI")
  const j = real.settings.indexOf('exit 1). ', i) + 'exit 1). '.length
  assert.ok(i >= 0 && j > i, 'control setup: the settings sentence')
  only('settings', real.settings.slice(i, j), '', TLS, 'rollout-settings.py: one reader only')
  only('context', 'Schedule\n  and orient record such a gate, never ask it ahead, on a serial chain too.', '', TLS, 'CONTEXT.md: no record sentence')
  only('readme', 'Schedule and orient\nrecord such a gate ahead and never ask it', 'Schedule and orient\nask such a gate ahead', TLS, 'README: asked ahead')
})

test('control: each ruled-declaration pin, removed in one place, fails ruled-declaration alone', () => {
  const RD = 'ruled-declaration'
  only('execute', "would widen its own approval), and with no such words it stays his question, a needs-you item, never the lead's inference.",
    'would widen its own approval), and with no such words the lead infers it.', RD, 'the test-Login paragraph: inferred')
  only('execute', ' The class is declared on his ruling only, as a test Login is (below):', ' The class is declared by any agent, as a test Login is (below):', RD, 'Test credentials: any agent')
  only('execute', '- Never edit `~/.config/thread/rollouts.toml` yourself:', '- Edit `~/.config/thread/rollouts.toml` yourself when it helps:', RD, "Don'ts: no Don't")
  only('execute', "and declared on his ruling only: his hand edit, or an agent's `rollout-settings.py declare` quoting his words (§ 3.7's *A declared test Login*)", 'and only Lachy writes it', RD, '§ 3: the test_logins row')
  only('execute', "and declared on his ruling only: his hand edit, or an agent's `rollout-settings.py declare` quoting his words (ADR 0063's 2026-11-24 amendment)", 'and only Lachy writes it', RD, '§ 3: the unreachable_paths row')
  only('schedule', "**A ruled declaration is written, never handed back** (ADR 0063's 2026-11-24 amendment).", "**A ruled declaration is handed back** (ADR 0063's 2026-11-24 amendment).", RD, '§ 3.6: handed back')
  only('schedule', 'When his answer in the confirm batch rules on the declaration itself, in words that name it', 'When his answer in the confirm batch signs a gate', RD, '§ 3.6: a sign-off as a ruling')
  only('schedule', 'run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py declare --key <key>', 'edit the file: `--key <key>', RD, '§ 3.6: another writer')
  only('schedule', "--words \"<his words, quoted exactly>\" --said <today's date>", '--words "<a summary>"', RD, '§ 3.6: no quoted words')
  only('schedule', "Name the `declared` line it prints, verbatim, in step 8's report, then", 'Then', RD, '§ 3.6: not reported')
  only('schedule', ' A non-zero exit prints its line, keeps his sign-off as an ordinary ask-ahead bullet and never blocks the schedule.', '', RD, '§ 3.6: no exit rule')
  only('schedule', ' A sign-off of one gate rules on nothing:', ' A sign-off of one gate rules on its declaration:', RD, '§ 3.6: a sign-off rules')
  only('schedule', " § 3.6's `rollout-settings.py declare`, run only when his answer in the confirm batch rules on a declaration in words (ADR 0063's 2026-11-24 amendment), writes", " § 3.6 writes", RD, '§ Scope: no clause')
  only('reshuffle', span(real.reshuffle, 'A ruled declaration is written, never handed back (ADR 0063'), 'A ruled declaration is handed back (ADR 0063', RD, 'R3: handed back')
  only('reshuffle', span(real.reshuffle, 'A sign-off of one gate rules on nothing, and a non-zero exit prints its line and keeps the ask.'), 'A sign-off of one gate rules on its declaration.', RD, 'R3: a sign-off rules')
  CONTROLLED.add(RD)
  assert.deepEqual(checkStanding(movedBefore('reshuffle', " A ruled declaration is written, never handed back (ADR 0063's 2026-11-24 amendment): when his answer in the grill rules on the declaration itself, in words that name it",
    'Asked or recorded here, it is not asked again at schedule.')), [RD], 'R3: the rule before the asked-or-recorded sentence')
  only('reshuffle', span(real.reshuffle, "is the one write outside the vault that is not the grill's docs"), 'is no write at all', RD, 'write surface: no write named')
  only('asking', "- A declaration he has ruled on in words is never handed back to him as a hand edit (ADR 0063's 2026-11-24 amendment): the agent writes it with `rollout-settings.py declare`,", '- A declaration he has ruled on in words is handed back to him as a hand edit:', RD, 'asking.md: handed back')
  only('asking', ' One he has not ruled on is *yours*.', '', RD, 'asking.md: an unruled one')
  only('readme', span(real.readme, 'It is declared on your ruling only: write it by hand, or rule on it in words and an agent writes it with'), 'Write it by hand, with', RD, 'README: the class')
  only('readme', "rollout-settings.py declare --key test_logins --value '[\"dummy\"]'", 'rollout-settings.py', RD, 'README: no example')
  only('readme', span(real.readme, 'records it in `~/.config/thread/rollouts.declarations.jsonl`'), 'records nothing', RD, 'README: no log')
  only('readme', span(real.readme, 'a declaration you have not ruled on stays your question'), 'any declaration is its to write', RD, 'README: an unruled one')
  only('context', '- **Ruled declaration** —', '- **Auto-declare** —', RD, 'CONTEXT.md: no entry')
  only('context', span(real.context, '("Agents make any ruled edit", ADR 0063\'s 2026-11-24 amendment)'), '(a later ADR)', RD, 'CONTEXT.md: no ruling')
  only('context', '_Avoid_: auto-declare, self-approval.', '_Avoid_: nothing.', RD, 'CONTEXT.md: no avoid line')
  only('adr0063', '*(Amended 2026-11-24 by p56-5', '*(Amended 2026-11-24 by a later task', RD, 'ADR 0063: no head note')
  only('adr0063', '## Amendment (2026-11-24, p56-5: an agent writes a ruled declaration)', '## Amendment (2026-11-24)', RD, 'ADR 0063: no amendment heading')
  only('adr0063', '**"Agents make any ruled edit"**', 'the widest option', RD, 'ADR 0063: no ruling quoted')
  only('adr0063', '1. **Ruled means his own words.**', '1. **Ruled means anything.**', RD, 'ADR 0063: Decided for him 1')
  only('adr0063', '3. **One writer.**', '3. **Any writer.**', RD, 'ADR 0063: Decided for him 3')
  only('adr0063', '5. **The reader check runs at every write, and there is no `--force`.**', '5. **The reader check may be forced.**', RD, 'ADR 0063: Decided for him 5')
  const nine = real.adr0063.split('\n').find((l) => l.startsWith('9. **A line\'s comment'))
  only('adr0063', nine, nine.replace('9. **', 'Also: **'), RD, 'ADR 0063: eight decided items')
  only('settings', span(real.settings, 'The first form, the resolver, writes nothing; `declare` and `undo` (Declaring, below) are the only forms that write.'), 'It writes nothing.', RD, 'rollout-settings.py: it writes nothing')
  only('settings', span(real.settings, "Today is the machine's local date (`_today()`, the one seam)"), 'Today is the UTC date', RD, 'rollout-settings.py: no clock sentence')
  only('settings', span(real.settings, "The comment names the line's last declaration and nothing more: the log is the record."), 'The comment is the record.', RD, 'rollout-settings.py: no comment sentence')
})

test('control: each metered-key pin, removed in one place, fails metered-key alone', () => {
  const MK = 'metered-key'
  const MKR = ", or a metered key no spend gate it signed carries, one beside an undeclared key or another service, or one missing from its file, § 3.7's *Metered keys*"
  const RKR = ", or a read gate that names an undeclared key, a second key or act, or one missing from its file, § 3.7's *Read keys*"
  only('execute', '(`Eleven Labs` names `ElevenLabs`). It reads no limit of its own: it signs only with a spend gate the standing approval signed',
    '(`Eleven Labs` names `ElevenLabs`). It reads the limit, and signs only with a spend gate signed', MK, '§ 3.7 Metered keys: no sentence (S)')
  only('execute', '*Metered keys*. It reads no limit of its own: it signs only with a spend gate the standing approval signed',
    '*Metered keys*. It signs only with a spend gate signed', MK, '§ 3: the metered_keys row without (S)')
  only('execute', ' or as a declared metered key with its spend gate (*Metered keys* below)', '', MK, '§ 3.7: standing names no metered key')
  only('execute', `${MKR}${RKR}). Exit 1:`, `${RKR}). Exit 1:`, MK, 'step 1.2: no metered-key asks')
  only('execute', `${MKR}${RKR}) carries`, `${RKR}) carries`, MK, '§ 6.5 (a): no metered-key asks')
  only('schedule', 'instead of asking it ahead. It reads no limit of its own: it signs only with a spend gate the standing approval signed',
    'instead of asking it ahead. It signs with any spend gate', MK, '§ 2.8: no sentence (S)')
  only('readme', span(real.readme, 'it signs only with a spend gate the standing approval signed on this task, earlier or in this pass'),
    'it signs with any spend gate', MK, 'README: no sentence (S)')
  only('schedule', ', and the metered-key Planner line for a declared metered key it recorded, with the spend Planner line when the note holds none', '',
    MK, '§ 7: no sanctioned exception')
  only('schedule', 'test-Login, metered-key or read-key one', 'test-Login or read-key one', MK, '§ 7: the spend bullet excludes no metered-key line')
  only('schedule', 'test-Login, metered-key or read-key Planner line is still dismissed by that name, and a declared test credential, test Login, metered key or read key',
    'test-Login or read-key Planner line is still dismissed by that name, and a declared test credential, test Login or read key', MK, '§ 3.6: Signed ahead names no metered key')
  only('schedule', '**A declared metered key is recorded, never asked** (p56-6', '**A declared metered key is asked ahead** (p56-6', MK, '§ 3.6: asked ahead')
  only('schedule', ' A hit inside the recorded metered-key Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded metered-key Planner line)`.', '', MK, '§ 3.6: no sentence (a)')
  only('schedule', ' A task that already holds the metered-key Planner line is recorded, never asked.', '', MK, '§ 3.6: no sentence (b)')
  only('schedule', ' On § Serial path a metered key keeps the ask-ahead and holds its row (S4): a Leg resolves no repo class,', ' On § Serial path a metered key is recorded too: a Leg signs one,', MK, '§ 3.6: no serial residual')
  CONTROLLED.add(MK)
  assert.deepEqual(checkStanding(movedBefore('schedule', ' A hit naming live or production use, or a key or service the class does not declare, keeps the ask-ahead above.',
    'A hit inside the recorded metered-key Planner line')), [MK], '§ 3.6: the keeps-the-ask sentence before (b)')
  const pl = real.schedule.split('\n').find((x) => x.startsWith('- Planner: word each metered-key gate'))
  only('schedule', pl + '\n', '', MK, '§ 7: no metered-key Planner line')
  only('schedule', '; metered keys <NAME> (<service>), … in <file> (file:repo), or none (built-in)', '', MK, 'step 8: no Settings clause')
  only('reshuffle', span(real.reshuffle, 'A hit inside the recorded metered-key Planner line is dismissed'), 'A hit inside the recorded metered-key Planner line is asked', MK, 'R3: no sentence (a)')
  only('reshuffle', span(real.reshuffle, 'A task that already holds the metered-key Planner line is recorded, never asked.'), 'A task that already holds the metered-key Planner line is asked again.', MK, 'R3: no sentence (b)')
  assert.deepEqual(checkStanding(movedBefore('reshuffle', ' A non-zero exit, no metered keys, a hit naming live or production use, or a key or service the metered keys do not declare keeps the ask.',
    'A hit inside the recorded metered-key Planner line')), [MK], 'R3: the keeps-the-ask sentence before (b)')
  const twin = 'A credential hit § 3.6 records as a declared metered key (p56-6) gets the metered-key Planner line, and the spend one when its note holds none.'
  only('orientAll', span(real.orientAll, twin), '', MK, 'orient-all 9: no metered key')
  only('backlog', span(real.backlog, twin), '', MK, 'backlog 16: no metered key')
  only('asking', "- A credential gate naming only the repo's declared metered keys (`metered_keys`) is never asked ahead (p56-6): the standing approval signs it at the stop with its spend gate, or asks then.\n", '', MK, 'asking.md: no bullet')
  only('execfit', span(real.execfit, "Nor a declared metered key (ADR 0063's 2026-11-26 amendment)."), '', MK, 'execution-fit: no metered key')
  only('snapshot', '`metered_keys` (p56-6) is the first schema-9 key', '`metered_keys` (p56-6) is a key', MK, 'engine-snapshot.md: no schema-9 sentence')
  only('context', '- **Metered key** —', '- **Paid key** —', MK, 'CONTEXT.md: no entry')
  only('adr0008', '*(Amended 2026-11-26 by p56-6', '*(Amended 2026-11-26 by a later task', MK, 'ADR 0008: no p56-6 line')
  only('adr0063', '*(Amended 2026-11-26 by p56-6', '*(Amended 2026-11-26 by a later task', MK, 'ADR 0063: no head note')
  only('adr0063', '## Amendment (2026-11-26, p56-6: a metered key signs with its spend)', '## Amendment (2026-11-26)', MK, 'ADR 0063: no amendment heading')
  only('adr0063', '**"I shouldn\'t be asked about this."**', 'his ruling', MK, 'ADR 0063: no ruling quoted')
})

test('control: each kindless-replan pin, removed or reworded in one place, fails kindless-replan alone', () => {
  const K = 'kindless-replan'
  only('execute', 'one that names none is never a gate, but commentary beside', 'one that names none is a gate, or commentary beside', K, '§ 3.7: a kindless bullet is a gate')
  only('execute', " A `re-plan:` line of the Standing approval (§ 4.5 step 1.2) drops it too: the task's next start is its own fresh call, never a resume of the stop that named no gate.", '', K, '§ 3.7: the handle survives a re-plan')
  only('execute', 'line on exit 0 is no approval', 'line on exit 0 is an approval', K, 'step 1.2: a re-plan read as an approval')
  only('execute', "drop the task's signed-gate handle (§ 3.7) and forget", "keep the task's signed-gate handle (§ 3.7) and forget", K, 'step 1.2: the handle kept')
  only('execute', "and forget this slug's judged key, so", "and keep this slug's judged key, so", K, 'step 1.2: the judged key kept')
  only('execute', 'takes the task out (same feedback): it is never an (a) item.', 'asks him (same feedback): it is an (a) item.', K, 'step 1.2: a repeat asked')
  only('execute', 'the item disappears at that pass', 'the item stays after that pass', K, '§ 6.5 (a): the item stays')
  only('execute', "here, in orient-all § 3's sign-off rows and in repair § 2's gate row, the two places that put it to him for sign-off;", 'here;', K, '§ 6.5 (a): the two askers unnamed')
  only('adr0013', '## Amendment (2026-12-03, p59-2: a list item that names no gate kind is never a gate)', '## Amendment (2026-12-03)', K, 'ADR 0013: no amendment heading')
  only('adr0013', span(real.adr0013, 'is still listed for sign-off until the lead\'s next step 1.2 pass'), 'is never listed for sign-off', K, 'ADR 0013: no residual (2)')
  only('adr0013', span(real.adr0013, "orient-all's sign-off rows (estate-dispatch.py's `signOffs[]` with `ask: true`) and repair's gate row"), 'the needs-you readers', K, 'ADR 0013: the two askers unnamed')
})

test('control: each month-ahead pin, removed or reworded in one place, fails month-ahead alone', () => {
  const M = 'month-ahead'
  only('schedule', '--tasks <queue[] less the kept> [--repo <§ 0\'s resolved path> | --rollout <rollout>]', '--tasks <queue[]>', M, '§ 1.5: no command line')
  only('schedule', 'with no recommendation: how far past', 'with a recommendation: how far past', M, '§ 1.5: a recommendation')
  only('schedule', 'in the Sign-off Framing of\n`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 6,', 'in the Sign-off Framing,', M, '§ 1.5: no cite')
  only('schedule', '(Owner *yours*: how far past his line', '(how far past his line', M, '§ 1.5: no Owner')
  only('schedule', '- `Go past the line for these tasks`: keep', '- `Go past the line`: keep', M, "§ 1.5: the yes label off S16a's")
  only('schedule', '- `Keep the line`: nothing is recorded.', '- `Keep it`: nothing is recorded.', M, "§ 1.5: the no label off S16a's")
  only('schedule', span(real.schedule, 'Only the label is a yes: the bullet quotes it as his answer, so the record never holds words he did not say.'), 'Typed words that plainly give it are a yes too.', M, '§ 1.5: typed words taken as a yes')
  only('schedule', span(real.schedule, 'each counted task then signs a spend it can price on its own month line'), 'each counted task then signs any spend on its own month line', M, '§ 1.5: what the yes signs')
  only('schedule', span(real.schedule, '- Any other typed answer, a yes in his own words, a month total'), '- Any other typed answer, a month total', M, '§ 1.5: a typed yes not named')
  only('schedule', span(real.schedule, 'The session never writes a wider grant than the question showed.'), '', M, '§ 1.5: no grant bound')
  only('schedule', '- On § Serial path (S3.5) it passes neither `--repo` nor `--rollout`:', '- On § Serial path (S3.5) it passes `--repo`:', M, '§ 1.5: the serial flags')
  only('schedule', 'are asked (Owner *yours*), and last the month line when the run\nlooks set to cross it (**The month line**, below):', 'are asked (Owner *yours*):', M, 'the round: no clause')
  only('schedule', 'never a confirm; then the month line, § 1.5, when the run looks set\nto cross it)', 'never a confirm)', M, 'S3.5: no clause')
  only('orient', span(real.orient, 'never a confirm), and last its month-line question when the run looks set to cross the spend line (schedule § 1.5, p60-3), and leave Orient-graded, undecided or unsigned tasks'),
    'never a confirm) and leave Orient-graded, undecided or unsigned tasks', M, 'orient § 6: no clause')
  only('orient', span(real.orient, 'never a confirm), and last its month-line question when the run looks set to cross the spend line (schedule § 1.5, p60-3), and leave Orient-graded, undecided or unsigned members'),
    'never a confirm) and leave Orient-graded, undecided or unsigned members', M, 'orient § 7: no clause')
  only('schedule', "§ 1.5's `unfinished-rollout.py spend-ahead` reads the rank file, the named task notes", "§ 1.5's `unfinished-rollout.py spend-ahead` reads the task notes", M, '§ Scope: no reads')
  only('schedule', 'his month-line answer is written only at step 7, S6 or Join', 'his month-line answer is written at once', M, '§ Scope: written early')
  only('schedule', "§ 1.5's `unfinished-rollout.py spend-ahead`, whose `rollout-settings.py` read runs that same read-only `git remote get-url origin` (listed under Scope), ", '', M, "the git Don't: no spend-ahead")
  only('schedule', "is that answer's record, never a limit Lachy named", 'is a limit Lachy named', M, '§ 3.6: read as named')
  only('schedule', 'step 7 and S6 write it no Spend line and no second section', 'step 7 and S6 write its Spend line', M, '§ 3.6: a Spend line')
  only('schedule', '; a month-line stamp (§ 3.6) is no named limit and gets no Spend line\n', '\n', M, 'step 7: no exclusion')
  only('schedule', "for a limit Lachy named (never a month-line stamp's, § 3.6);", 'for a limit Lachy named;', M, 'S6: no exclusion')
  only('schedule', '→ plan_approval: required; signed ahead at the month line (asked 2026-12-03):', '→ plan_approval: required; approved up to 600 USD (you named it, asked ahead 2026-12-03):', M, "step 8: task-m read as task-w's")
  only('schedule', 'as `already signed ahead\nat the month line: [[x]] (asked <date>)`', 'as `already signed: [[x]]`', M, 'step 8: no carried form')
  only('schedule', 'not count: `not counted at the month line: [[x]], [[y]] (spend recorded', 'not count: `[[x]], [[y]] (spend recorded', M, 'step 8: no not-counted clause')
  only('schedule', 'line whole, its `not counted at the month line` clause included;', 'line whole;', M, 'S7: no not-counted clause')
  only('schedule', 'never merge two tasks that each hold a spend limit of their own', 'merge two tasks that each hold a spend limit of their own freely', M, '§ 4.5: no hard block')
  only('schedule', 'It takes the `spend_approval_usd:` of the one folded member that holds one', 'It takes no `spend_approval_usd:`', M, '§ 4.5: no combined stamp')
  only('schedule', "- For each task in § 1.5's month-line `record[]` (his yes)", "- For each task he named (his yes)", M, 'step 7: no record bullet')
  only('schedule', "§ 1.5's month-line stamps, the\n   `## Decisions` sections", 'the\n   `## Decisions` sections', M, 'Join: no month-line stamps')
  only('execute', ' A month a run looks set to take past the line is put once at schedule (§ 1.5\'s month line, p60-3)', ' A month past the line is asked mid-run (p60-3)', M, 'execute § 3.7: no sentence')
  only('asking', '; a month a run looks set to take past the line is *yours*, put once at schedule § 1.5 (p60-3).', '.', M, 'asking.md: no clause')
  only('adr0034', '## Amendment (2026-12-03, p60-3: a month set to cross the line is asked before the run)', '## Amendment (2026-12-03)', M, 'ADR 0034: no heading')
  only('adr0034', 'Chorus ADR 0108 d4 (Chorus repo) still holds', 'The Chorus ruling still holds', M, 'ADR 0034: d4 unnamed')
  only('adr0034', '- What the yes signs: each counted task its own US$600 a gate', '- What the yes signs: each counted task US$600', M, 'ADR 0034: no Decided for him line')
  only('adr0034', '- (iv) A spend the grade did not name is not counted and signs on the shared line', '- (iv) Every spend is counted', M, 'ADR 0034: no count residual')
  only('adr0034', 'line mid-run: a follow-up is owed, and is not built here.', 'line mid-run.', M, 'ADR 0034: no follow-up')
  only('unfinished', 'NOTE_INVITE = "What would make this wrong for you?"', 'NOTE_INVITE = "Any thoughts?"', M, "the script's Note is not estate-dispatch.py's")
})

test('control: each read-key pin, removed in one place, fails read-key alone', () => {
  const RK = 'read-key'
  const RKR = ", or a read gate that names an undeclared key, a second key or act, or one missing from its file, § 3.7's *Read keys*"
  only('execute', 'is not set in <file>`). It reads no limit: with nothing to price', 'is not set in <file>`). It reads the limit', RK, '§ 3.7 Read keys: no sentence (S)')
  only('execute', '*Read keys*. It reads no limit: with nothing to price', '*Read keys*. It reads the limit', RK, '§ 3: the read_keys row without (S)')
  only('execute', ', or as a declared read key for a read-only read (*Read keys* below)', '', RK, '§ 3.7: standing names no read key')
  only('execute', '(*Metered keys* below), or as a declared read key (*Read keys* below). A declared test credential', '(*Metered keys* below). A declared test credential', RK, 'Test credentials: no read key')
  only('execute', 'A Leg resolves `[defaults]` only, so a serial note signs a `[defaults]` read key and asks a repo one', 'A Leg never signs one', RK, 'Read keys: no Leg sentence')
  only('execute', ', nor a declared read key on a read-only read (p72-3).', '.', RK, 'Sign-off flow: no read key')
  only('execute', '"task-s: gate approved under the standing approval: <gate> (read key K present in <file>, read-only, <source>)" for a declared read key; ', '', RK, 'stdout: no read-key example')
  only('execute', `${RKR}). Exit 1:`, '). Exit 1:', RK, 'step 1.2: no read-key asks')
  only('execute', `${RKR}) carries`, ') carries', RK, '§ 6.5 (a): no read-key asks')
  only('schedule', 'instead of asking it ahead. It reads no limit: with nothing to price', 'instead of asking it ahead. It reads the limit', RK, '§ 2.8: no sentence (S)')
  only('readme', span(real.readme, 'It reads no limit: with nothing to price, it signs whatever `spend_approval_usd` is'), 'It reads the limit', RK, 'README: no sentence (S)')
  only('schedule', ', a declared metered key or a declared read key (below)', ' or a declared metered key (below)', RK, '§ 3.6: the recall floor names no read key')
  only('schedule', 'metered key or read key recorded below)', 'metered key recorded below)', RK, '§ 3.6: Ask ahead holds no read key')
  only('schedule', 'or read-key Planner line is still dismissed by that name', 'Planner line is still dismissed by that name', RK, '§ 3.6: Signed ahead dismisses no read-key hit')
  only('schedule', 'test Login, metered key or read key is still recorded.', 'test Login, metered key is still recorded.', RK, '§ 3.6: Signed ahead records no read key')
  only('schedule', 'metered-key or read-key one under any', 'metered-key one under any', RK, '§ 7: the spend bullet excludes no read-key line')
  only('schedule', ', and the read-key Planner line for a declared read key it recorded', '', RK, '§ 7: no sanctioned exception')
  only('schedule', '; read keys <NAME> (<service>), … in <file> (<source>), or none (built-in)', '', RK, 'step 8: no Settings clause')
  only('schedule', '**A declared read key is recorded, never asked** (p72-3', '**A declared read key is asked ahead** (p72-3', RK, '§ 3.6: asked ahead')
  only('schedule', ' A hit inside the recorded read-key Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded read-key Planner line)`.', '', RK, '§ 3.6: no sentence (a)')
  only('schedule', ' A task that already holds the read-key Planner line is recorded, never asked.', '', RK, '§ 3.6: no sentence (b)')
  only('schedule', " On § Serial path a read key is recorded only when S4's call read `read_keys` from `file:defaults`:", ' On § Serial path a read key is recorded too:', RK, '§ 3.6: no serial sentence')
  CONTROLLED.add(RK)
  assert.deepEqual(checkStanding(movedBefore('schedule', ' A hit naming a second act, a spend, two keys, or a key or service the read keys do not declare keeps the ask-ahead above.',
    'A hit inside the recorded read-key Planner line')), [RK], '§ 3.6: the keeps-the-ask sentence before (b)')
  only('schedule', '- For each credential hit § 3.6 recorded as a declared read key, append', '- For each credential hit § 3.6 recorded as a declared read key, skip', RK, '§ 7: no bullet')
  const pl = real.schedule.split('\n').find((x) => x.startsWith('- Planner: word each read-key gate'))
  only('schedule', pl + '\n', '', RK, '§ 7: no read-key Planner line')
  only('schedule', ' or as a declared read key; a carried', '; a carried', RK, 'Under the chain 7: no read key')
  only('schedule', " or\n`[defaults]` read key's (§ 3.6", ' (§ 3.6', RK, 'S4: no read key')
  only('schedule', " or a `[defaults]`\nread key's hit (the read-key Planner line)", '', RK, 'S6: no read key')
  only('reshuffle', span(real.reshuffle, 'A hit inside the recorded read-key Planner line is dismissed'), 'A hit inside the recorded read-key Planner line is asked', RK, 'R3: no sentence (a)')
  only('reshuffle', span(real.reshuffle, 'A task that already holds the read-key Planner line is recorded, never asked.'), 'A task that already holds the read-key Planner line is asked again.', RK, 'R3: no sentence (b)')
  assert.deepEqual(checkStanding(movedBefore('reshuffle', ' A non-zero exit, no read keys, a hit naming a second act, a spend, two keys, or a key or service the read keys do not declare keeps the ask.',
    'A hit inside the recorded read-key Planner line')), [RK], 'R3: the keeps-the-ask sentence before (b)')
  only('reshuffle', span(real.reshuffle, "for a credential recorded as a declared read key, the read-key Planner line (schedule step 7's, p72-3)"), 'for a credential recorded as a declared read key, nothing', RK, 'R5.2: no record')
  const twin = 'A credential hit § 3.6 records as a declared read key (p72-3) gets the read-key Planner line.'
  only('orientAll', span(real.orientAll, twin), '', RK, 'orient-all 9: no read key')
  only('backlog', span(real.backlog, twin), '', RK, 'backlog 16: no read key')
  only('asking', span(real.asking, 'A credential gate that reads with one declared read key (`read_keys`) is never asked ahead (p72-3)'), 'A credential gate that reads with one declared read key is asked ahead', RK, 'asking.md: no bullet')
  only('execfit', span(real.execfit, "Nor a declared read key (ADR 0063's 2026-12-20 amendment): a publish is no read."), '', RK, 'execution-fit: no read key')
  only('snapshot', '`read_keys` (p72-3) is the first schema-11 key', '`read_keys` (p72-3) is a key', RK, 'engine-snapshot.md: no schema-11 sentence')
  only('context', '- **Read key** —', '- **Analytics key** —', RK, 'CONTEXT.md: no entry')
  only('adr0008', '*(Amended 2026-12-20 by p72-3', '*(Amended 2026-12-20 by a later task', RK, 'ADR 0008: no p72-3 line')
  only('adr0063', '*(Amended 2026-12-20 by p72-3', '*(Amended 2026-12-20 by a later task', RK, 'ADR 0063: no p72-3 line')
  only('adr0063', '## Amendment (2026-12-20, p72-3: a read-only read with a declared key is never a gate)', '## Amendment (2026-12-20)', RK, 'ADR 0063: no heading')
  only('adr0063', '**"Yes, never ask for read-only reads"**', '**his ruling**', RK, 'ADR 0063: no ruling quote')
})

test('the rules are all named (24) and each has a control', () => {
  assert.equal(RULES.length, 24)
  assert.deepEqual(RULES.filter((r) => !CONTROLLED.has(r)), [])
})
