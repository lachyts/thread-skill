// execute runs a serial rollout's Legs (ADR 0040, p24-3): the prose around skills/execute/legs.md and leg.py (their
// behaviour is pinned by tests/leg*.test.sh, and land.sh --route by tests/land.test.sh case 74). Eleven rules, one pure
// function, check(files), over { key: text }:
//   e1  routing: execute § 2's shape line sends a serial note to legs.md; § 1 and § Pausing say a serial note is never
//       paused; no product file still says Legs are not built yet;
//   e2  a Leg's order (preflight, smoke test, the inherited claim, fix tasks, new claims), up to five fresh claims, and
//       never closing mid-task;
//   e3  the review: the verbatim fresh-review ask (a session range, never a `...` range), § Session range and never §
//       Ranged scope, the resume point, no review-ledger.py and one round, the checker's verdicts taken and never the
//       Leg's own (ADR 0065), each kept reproduction committed with its fix or removed, a set-aside on
//       non-convergence, done --review; a report task (p70-4, ADR 0065's 2026-12-17 amendment): its `**Read before
//       deciding:**` line, every confirmed finding fixed with `Fixes-finding: #<n>`, the verbatim fixes-check ask (round
//       2), no third round;
//   e4  set-aside: --revert, the halt and clear-halt, gates before any write, the standing approval, the chain goes on;
//   e5  fix tasks: `verifies:` on every fix, `fixes:` names the culprit (own: the task; chain: the later chain task;
//       outside and drift: none), the task stays done, its dependants held through `verifies:`; every cause is anchored
//       on the commit t was done at (its `leg_head`), never on a review fix made later for a land (p36-19);
//   e6  the hand-over and status: on the Chorus Stage (Chorus's `list_sessions` answers) `leg.py handed --listed`, no
//       create_thread (P44-4, ADR 0076 d4); Codex Desktop's create_thread fields (no brief, report_back on); a report
//       per *closed* Leg, the § Report table verbatim (its listed and not-listed rows), never `running`, a `waiting`
//       line from `next --waiting`, a labelled and listed manual hand-over that keeps the chain off the Waiting list; a
//       Chain copy's launch line (ADR 0067 d2) in § Begin 4 and § Hand over, never the alias itself, and §
//       The task loop's commit in the copy, never in the primary; the land (ADR 0067 d3): § Begin 0's `landFirst` land
//       before the first claim, § The task loop's **Land** paragraph (never a rebase, --verified, --red, a null line,
//       `waits: true`) and the slotted Verify rule; Land's `review` bullet alone (p36-19: a hand-resolved merge's one
//       round): the ask, where it runs (p80-2: a Leg opened in the merge's copy, by `next`'s `review` and `handoff`), two
//       dots, what each harness's engine and checker get, one merge at a time, the turn end, the
//       open review and the way out, a null-task `verify` entry, the other sites that name the state; the rank (ADR 0067 d9): § The task loop's `wait` action, its six
//       steps in order (land, `leg.py wait`, the stalled close, landFirst's remedies and stopped close, cleared, next)
//       and its two Leg log forms; § Begin runs begin with the Bash tool's `timeout: 600000` (P41-3: its surface
//       re-check may retry for up to 240 s), and § Report's Begin wait row;
//   e7  the close order (leg.py close before any hand-over, the chain off the Waiting list until handed (P44-4) →
//       lists → /thread:close with the hand-over between 7 and 8 → handed → banner → ROLLOUT-STATUS), step 1's outcomes without a bare `complete` (it needs --reflection: §
//       Complete step 4), the lock and exit 5's retry-once, the repo land lock (never nested) and the in-place peer
//       stand, the rank lock (ADR 0067 d9), no question tool, no `--accept` without Lachy's word, and the push Don't as the landing route reads it (ADR
//       0028, ADR 0067 d3);
//   e8  the docs: CONTEXT's **Leg** and **Serial rollout** entries (the completion verify's detached verify tree
//       among its worktrees), execute § Scope's Legs sentence (that tree under `<state>/thread/completion-trees/`, not
//       a task worktree), ADR 0040's Decision line, its new bullet and its ADR 0055 amendment, the README row;
//   e9  close § Under a Leg: each rule (a follow-on after Complete filed with no pointer among them), placed after ##
//       Edge cases, no fence and no retired close:asks phrase, and the four appended pointers after their pinned
//       sentences; its **The land.** bullet (before the hand-over, a red that files no fix on a closed Leg, land
//       --retire never -D, a `review` state left to the next Leg) and the landing route's push wording;
//   e10 Complete: legs.md § Complete's five steps in order (phases, items, the score through close-score.py, close
//       with its --reflection, /thread:close) with the routed land follow-on, and the serial template's Post-rollout in
//       the same order (its seven steps); the completion verify before step 1 (ADR 0055): the read, `--run` and
//       `--wait` launches, the in-flight rule, the waiting line, its four halt reasons with the read's exit 1 or 2
//       mapped to `rollout note unreadable`, no origin read and no git-env canary; step 4's "not decided" refusal and
//       its summary line; line 7's `completion-verify --run` exception; the template's `completion_verifier:` preface;
//       execute § 3's row citing ADR 0055; and no product file still saying the serial chain does not run it; § Complete's
//       **Land first** (its `review` state run as **Land** says) before the completion verify, its `land waits:` stop and `land stood:` halt, and the template's
//       land sentence before its `completion_verifier:` sentence (ADR 0067 d3); and the release step (ADR 0089 d6) after the
//       completion verify and before step 1: the read's four rows (a `run` launches whatever the log's last line is), the
//       rows for this session's own `--run`'s end (`stopped` in that turn only), step 4's refusal and its live-gap lines,
//       line 7's `release --run`, the Report row and the template's sentence;
//   e11 a Webflow publish (p72-2, ADR 0090 § p72-2): **Gates, before any write.**'s mid-work sentence excepts it, and
//       **A Webflow publish (p72-2).** holds the widened gate's `sign-ruling --publish` with his ruling and where it is
//       written, the staged list just before the publish step, no open-ended rider, no re-claim, and exactly one
//       backticked `set-aside … --kind gate` span, which holds `--mid-work` and never `--revert` (a staged Webflow
//       change is no git commit, and the staged change stays staged).
// Each rule has a mutation control that must fail with exactly that rule. Phrase checks run on collapsed text. Reads
// files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { collapse, proseUnits, root, section, slice, read } from '../lib/contract-text.mjs'

const FILES = {
  legs: 'skills/execute/legs.md',
  execute: 'skills/execute/SKILL.md',
  close: 'skills/close/SKILL.md',
  context: 'CONTEXT.md',
  adr: 'docs/adr/0040-a-rollout-is-parallel-or-serial.md',
  readme: 'README.md',
  template: 'skills/schedule/serial-rollout-template.md',
}
const real = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, read(p)]))

// Every product text file (skills/** outside skills/*/tests/, hooks/**, README.md, CONTEXT.md), for e1's sweep.
const SKILL_TESTS = /^skills\/[^/]+\/tests\//
function productTree() {
  const out = {}
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (e.name === '__pycache__' || e.name === '.DS_Store') continue
      const rel = `${dir}/${e.name}`
      if (e.isDirectory()) { if (!SKILL_TESTS.test(`${rel}/`)) walk(rel) } else if (e.isFile()) {
        const buf = fs.readFileSync(path.join(root, rel))
        if (!buf.includes(0)) out[rel] = buf.toString('utf8')
      }
    }
  }
  for (const d of ['skills', 'hooks']) walk(d)
  for (const f of ['README.md', 'CONTEXT.md']) out[f] = read(f)
  return out
}
const tree = productTree()
const INTERIM = ['no Leg runner', 'until execute runs Legs', 'until Legs ship', '(p24-3)']
// The words of the serial chain that did not run its completion verifier (ADR 0055 retired them).
const NOT_YET = ['does not run it yet', "A parallel rollout's only"]

const C = (s) => (s == null ? '' : collapse(s))
// A legs.md `## ` section, up to the next `## ` heading.
const sec = (text, name) => slice(text, new RegExp(`^## ${name}$`), /^## /) ?? ''
// The numbered items (`1. `…) of `text`, each with its continuation lines.
const items = (text) => {
  const out = []
  for (const l of (text ?? '').split('\n')) {
    if (/^\d+\. /.test(l)) out.push(l)
    else if (out.length && /^\s+\S/.test(l)) out[out.length - 1] += ` ${l.trim()}`
    else if (out.length && !l.trim()) continue
  }
  return out.map(C)
}
const entry = (text, name) => C(slice(text, new RegExp(`^- \\*\\*${name}\\*\\* — `), /^- \*\*|^#/))

const ASK = 'args `code xhigh session range on <top> from base <leg_base sha40>, paths set by hand at the resume point: ' +
  '<p1> <p2> …; Leg review (skills/execute/legs.md § Review): one round, no review-ledger.py, no fix re-dispatch`'
// A report task's fixes-only check (p70-4): its round 2 ask.
const REPORT_ASK = 'args `code xhigh session range on <top> from base <round-1 head sha40>, paths set by hand at the resume ' +
  'point: <p1> <p2> …; Leg fixes check (skills/execute/legs.md § Review): round 2, the fixes of round 1\'s confirmed ' +
  'findings only, no review-ledger.py, no fix re-dispatch`'
// A hand-resolved land's round (p36-19): the ask, then what each harness's engine and checker get.
const LAND_REVIEW = [
  'args `code xhigh session range on <copy> from base <base>, two dots, paths set by hand at the resume point: ' +
    '<p1> <p2> …; Leg land review (skills/execute/legs.md § The task loop\'s Land): one round, no review-ledger.py, no fix re-dispatch`',
  'before any other commit in the copy', '`b` is the entry\'s `base` and `h` its `head`, never read from HEAD',
  'the engine\'s target takes `$b..$h`, two dots',
  '`xhigh <base>..<head> -- <each path, a quoted :(top,literal) pathspec>; do not read anything under docs/reviews/; this diff is ' +
    'the hand resolution of merge <merge> of <p1> and <p2>, its base their automatic merge with conflict markers ' +
    '(git show --remerge-diff <merge>); the base has no parent, so keep the two dots`',
  '`{SCOPE}` is `the diff git diff <base> <head> (two trees: the hand resolution of merge <merge> of <p1> and <p2>; <base> has ' +
    'no parent, so this is no base-branch or commit review: take no merge-base and list no commits)`',
  '`{PATH_SCOPE}` is ` scoped to <paths>`',
  '`{TARGET_FACTS}` gains the line `hand resolution: merge <merge> of <p1> and <p2>, base <base> their automatic merge`',
  '`{BASE}` is the base, its `{TREE}` the head',
  '`both sides\' edits on <paths> are kept as they are (git show --remerge-diff <merge>)`',
  '`leg.py next --waiting "review in flight: [[<t>]]"`, `<t>` the first of `tasks`, or the rollout\'s own slug when `tasks` is empty',
  'on the entry\'s own `base` and `head`', '`leg.py land --reviewed <abs doc>`',
  'take the next entry from that answer, never from an earlier one', '`Task: [[<fixTask>]]` (a plain commit when `fixTask` is null)',
  '`leg.py land --review-open <merge>="<why>"`, listed (§ Needs you)', '`leg.py land --accept <merge>="<his words>"`, on his word only',
  // p80-2: the round runs in a Leg opened in the copy that holds the merge, never in one opened elsewhere.
  '**Where it runs.**', 'Set (`alias`, `folder`, `cwd`, `launch`) → run no round: never point the engine at that copy, never ' +
    '`--review-open` the merge, and never halt on it', 'so run `leg.py next` and act on it',
  '`could not run: fresh-review in <copy>, Leg <N> on <harness>: <what it answered>`',
]
const TABLE = [
  '| Turn end | `state` and `reason` | Chorus Close | Stop hook |',
  '|---|---|---|---|',
  '| Mid-Leg, review in flight | `waiting reason="review in flight: [[t]]"` | *nothing yet* | allow |',
  '| Room stop | `waiting reason="room stop: …"` | *nothing yet* | allow |',
  '| Complete, completion verify running | `waiting reason="completion verify in flight"` | *nothing yet* | allow |',
  '| Complete, release running | `waiting reason="release in flight"` | *nothing yet* | allow |',   // ADR 0089
  '| Capacity or quota wait | `waiting reason="<why>"` | *nothing yet* | allow |',   // p36-7, ADR 0067 d8
  '| Begin wait (begin exit 3 with beginWait) | `waiting reason="begin wait: …"`, no /thread:close | *nothing yet* | allow |',   // P41-3
  '| handoff, successor started | `done reason="handed off to Leg <N+1>"` after the banner | *closed*: reports to the origin, archives | allow |',
  '| handoff, manual | `halted reason="manual handoff: Leg <N+1> in <alias> from <folder>"` | demand | allow |',
  '| handoff, listed | `done reason="listed Leg <N+1> on the Waiting list"` after the banner | *closed*: archives | allow |',   // P44-4
  '| handoff, not listed | `halted reason="hand-over not listed: <unlisted>"` | demand | allow |',   // P44-4
  '| complete | `done` after the banner | *closed*: the final report | allow |',
  '| stuck | `halted reason="awaiting you: <k> set aside"` | demand | allow |',
  '| stuck, only waiting on tasks | `done reason="waiting on <tasks>"` after the banner | *closed*: archives | allow |',   // p71-1, ADR 0090 d1
  '| idle | `done reason="idle until <date>"` after the banner | *closed*: archives | allow |',   // p60-5
  '| stopped | `halted reason="stopped: <reason>"` | demand | allow |',
  '| halt (incl. a second lock timeout) | `halted reason="halt: <reason>"` | demand | allow |',
  '| `begin` refused (exit 1, 3 but a begin wait, or 4) | `halted reason="<refusal>"`, no /thread:close | demand | allow |',
]
// ADR 0089 d6: the Leg's two steps, one phrase per row.
const RELEASE = '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py release --rollout <rollout note>'
const LEG_RELEASE = [
  `${RELEASE}\``, '`absent`, `green`, `red` or `held` → Phases (step 1 below)',
  'when a release `--run` this session launched is still running (its notification has not arrived), launch nothing. Otherwise launch `--run`, as for `run`: it joins the run',
  '`leg.py next --waiting "release in flight"`\'s `status_line`',
  `\`run\` → launch \`--run\` at once, **whatever the last \`## Release log\` line is, none and a \`stopped\` one included**: ${RELEASE} --run\` in the background with \`timeout: 7200000\``,
  "exit 2 → the completion verify's read above runs again first, then this read once more",
  "this session's own `--run` ended.** Its end is acted on once, **in that turn only**; every later entry, a new Leg's included, takes the read above",
  'exit 0 with any `result` but the two below → the read above',
  'no verdict) → launch nothing; § Close `--outcome stopped --reason "release stopped"`',
  '§ Close `--outcome stopped --reason "release: the note is paused"`',
  'exit 1 (the note could not be written) → run `--run` once more. A second exit 1 → go on with Phases, and pass its ERROR line to step 4 as `--release-error "<ERROR line>"`',
  "128+n under § Room stop → nothing until the re-send, whose `begin` leads back to the read above",
  'The Leg never halts on a release, and never runs a red again',
]
const RETIRED_ASKS = ['never as a question (the banner stays last)', 'Close never asks:', 'Close never calls the question tool',
  'never a question, never a fought hook']
const POINTERS = [
  "The `not on origin/<default>` line is report-only too: no search, no candidate, whatever its queued or stranded count. Under a Leg, step 6 asks nothing (§ Under a Leg).",
  "Under `/thread:open save`, set `mode='--commit-only'` for every call, 7.2's other repos included: save stays commit-only (ADR 0028, Decision 6). Under a Leg, set `mode='--commit-only'` for each top in `leg.py close`'s `commit_only` list (§ Under a Leg).",
  'Skipped under `/thread:open save`: a checkpoint lands nothing. Skipped under a Leg (§ Under a Leg).',
  "the Stage takes that machine line out before it reads the sentence. A Leg's `ROLLOUT-STATUS:` line is a rollout lead's line here (§ Under a Leg).",
  '- **Under a Leg** → § Under a Leg',
]

function check(f, product = tree) {
  const fails = new Set()
  const details = []
  const flag = (rule, why) => { fails.add(rule); details.push(`${rule}: ${why}`) }
  const need = (rule, name, text, patterns) => {
    for (const p of patterns) {
      const ok = typeof p === 'string' ? C(text).includes(p) : p.test(C(text))
      if (!ok) flag(rule, `${name} does not contain ${p}`)
    }
  }
  const legs = f.legs ?? ''

  // ---- e1: routing ----
  need('e1', 'execute § 2', section(f.execute, /^### 2\. /), [
    'Then the shape (`shape:`; no key reads as parallel): `shape: serial` → run `${CLAUDE_PLUGIN_ROOT}/skills/execute/legs.md` instead of §§ 2.5–8, and write nothing here.'])
  need('e1', 'execute § 1', section(f.execute, /^### 1\. /), [
    'A serial note (`shape: serial`) is never paused: a Leg stops through `leg.py close --outcome stopped`',
    "and \"pause the rollout\" in a Leg means that", 'is not a reinstate', 'whose `begin` refuses it with its remedy'])
  need('e1', 'execute § Pausing', section(f.execute, /^## Pausing \+ reinstating/), [
    'A serial rollout is never paused: its Leg stops through `leg.py close --outcome stopped`'])
  for (const [rel, text] of Object.entries({ ...product, [FILES.legs]: legs, [FILES.execute]: f.execute })) {
    for (const w of INTERIM) if (text.includes(w)) flag('e1', `${rel} still holds ${w}`)
  }

  // ---- e2: order ----
  const entry2 = items(sec(legs, 'Entry'))
  const at = (re) => entry2.findIndex((x) => re.test(x))
  const order = [/git-env check/, /`leg\.py begin`/, /The preflight/, /The smoke test/, /inherited claimed task/,
    /Work the fix tasks/, /Claim new tasks one at a time/].map(at)
  if (order.some((i) => i < 0) || order.some((i, k) => k > 0 && i <= order[k - 1])) flag('e2', `§ Entry's order is ${order}`)
  need('e2', 'legs.md § Entry', sec(legs, 'Entry'), ['up to five fresh claims per Leg, fix tasks included',
    'The inherited task never counts', 'never mid-task'])

  // ---- e3: review ----
  const loop = sec(legs, 'The task loop')
  need('e3', 'legs.md § Review', loop, [ASK, '§ Session range, never § Ranged scope', 'from its `resume point`',
    'no `review-ledger.py`', 'exactly one review round', 'there is no second round',
    "each task's round is a chain of its own, `round: 1`",
    '§ Step 3.5, its confirm step, runs as written', "the Leg takes the checker's verdicts and judges none itself (ADR 0065)",
    'until its reproduction passes', 'committed with its fix in a new `Task:` commit, or removed before `leg.py set-aside` runs',
    'never fixed in the Leg', 'its checker lost twice',
    'A review that does not converge sets the task aside', 'leg.py done --task <t> --verify pass --review <abs doc>'])
  need('e3', 'legs.md § Review (a report task, p70-4)', loop, ['a `**Read before deciding:** <the decision>` line',
    'a Leg never guesses it from a path', '`Blocking, fixed`, `Filed` and `Recurring`, is fixed in the Leg, blocking or not',
    '`Fixes-finding: #<n>`', REPORT_ASK, '`round: 2` and `base: <round-1 head sha40>`', 'There is no third round',
    '`--review <round 1> --review <fixes check>`'])
  for (const bad of ['judges each finding itself', 'annotates it as deliberate'])
    if (C(loop).includes(bad)) flag('e3', `legs.md § Review still has the Leg grade: ${bad}`)
  const ask = C(loop).match(/args `(code xhigh[^`]*)`/)?.[1] ?? ''
  if (!ask || ask.includes('...')) flag('e3', `the ask is a ranged scope or missing: ${ask}`)

  // ---- e4: set-aside ----
  need('e4', 'legs.md set-aside', loop, ['`--revert` reverts the task\'s trailered commits', '`--outcome halt`',
    '`leg.py clear-halt --reason <why>`', '**Gates, before any write.**', 'approve-gates --standing',
    'A gate never stops the chain', 'reverts nothing'])

  // ---- e5: fixes ----
  const fx = sec(legs, 'Fix tasks')
  need('e5', 'legs.md § Fix tasks', fx, ['Every fix task names t in `verifies:`', '`fixes:` names the culprit',
    't stays done', 'awaiting fix [[f]]', 'never stops the chain'])
  const row = (cause) => (fx.split('\n').find((l) => l.startsWith(`| \`${cause}`)) ?? '').split('|').map((c) => c.trim())
  if (!row('own')[3]?.startsWith('`[[t]]`')) flag('e5', `own's fixes: is ${row('own')[3]}`)
  if (!row('chain --culprit L')[3]?.startsWith('`[[L]]`')) flag('e5', `chain's fixes: is ${row('chain --culprit L')[3]}`)
  for (const c of ['outside', 'drift']) if (row(c)[3] !== 'none') flag('e5', `${c}'s fixes: is ${row(c)[3]}`)

  need('e5', 'legs.md § Fix tasks', fx, ['after the commit t was done at there (its `leg_head`;', "t's paths unchanged since that commit",
    "t's own commits end at its `leg_head`, so a review fix made later for a hand-resolved land (**Land**) never counts as t's work"])

  // ---- e6: hand-over and status ----
  const ho = sec(legs, 'Hand over')
  need('e6', 'legs.md § Hand over', ho, ['its own `create_thread`, per /thread:handoff § Success contract, with `close`\'s `handover`',
    '`title`', '`prompt`', '`tldr`', '`cwd`', 'Pass no `brief`',
    'leave `report_back` at its default (on)', 'labelled `manual handoff`, and lists it as a needs-you item', 'leg.py handed --started <id>',
    'leg.py handed --manual "<why>"'])
  // P44-4 (ADR 0076 d4): on the Chorus Stage a Leg lists its chain, never launches one; a manual hand-over stays off the list.
  need('e6', 'legs.md § Hand over', ho, ['**On the Chorus Stage** (Chorus\'s `list_sessions` answers ToolSearch), run `leg.py handed --listed`, with no `create_thread`',
    '**In Codex Desktop** (`create_thread` answers, Chorus\'s `list_sessions` does not)',
    'list it as a needs-you item with its `unlisted` and `/thread:repair [[<slug>]]`',
    'A manual hand-over keeps the chain off the Waiting list, stamped or not, so this prompt is its one start path; on the Stage `/thread:repair` lists it'])
  // ADR 0067 d2: a Chain copy's manual line never runs the alias (its `cd` opens the primary), and a task commits in its
  // copy only.
  const NEVER_ALIAS = 'never the alias itself, whose `cd` opens the primary'
  need('e6', 'legs.md § Begin 4', proseUnits(sec(legs, 'Begin')).find((u) => u.startsWith('- **4.**')) ?? '', [NEVER_ALIAS])
  need('e6', 'legs.md § Hand over', ho, [NEVER_ALIAS])
  need('e6', 'legs.md § The task loop', loop, ['commit only there, never in the primary', '`--revert`, which reverts it there'])
  // ADR 0067 d3: begin's landFirst runs a land before the first claim; the task loop's Land paragraph and its slotted Verify.
  // P41-3: begin may retry its surface re-check for up to 240 s, so the Bash tool must not cut it at its default 120 s.
  need('e6', 'legs.md § Begin', C(sec(legs, 'Begin')), ['Run `leg.py begin --cwd "$PWD"` with the Bash tool\'s `timeout: 600000`'])
  need('e6', 'legs.md § Begin 0', proseUnits(sec(legs, 'Begin')).find((u) => u.startsWith('- **0.**')) ?? '', [
    '`landFirst` is true', 'before the preflight, the smoke test and the first `claim`'])
  need('e6', 'legs.md § The task loop', loop, ['**Land (ADR 0067 d3).**', 'never a rebase', '`leg.py land --verified <head>`',
    '`leg.py land --red "<why>"`', 'whose `line` is null', 'its Acceptance criteria', 'verify-slot.py run -- bash -c',
    'verify-slot: no verdict', '`waits: true`'])
  // p36-19: Land's `review` bullet, read alone, so § Review's own words never stand in for it; then the sites that name it.
  const ll = loop.split('\n')
  const ri = ll.findIndex((l) => l.startsWith('- `review` '))
  const vi = ll.findIndex((l) => l.startsWith('- `verify` '))
  const landReview = ri >= 0 && vi > ri ? ll.slice(ri, vi).join('\n') : ''
  need('e6', 'legs.md **Land**\'s `review`', landReview, LAND_REVIEW)
  if (/`the commits on/.test(landReview)) flag('e6', "**Land**'s `review` hands Codex a commit scope, which lists the whole chain")
  // p80-2: `next`'s `review` opens "- `review`," so the slice above never starts at it.
  need('e6', 'legs.md § The task loop\'s `review`', ll.find((l) => l.startsWith('- `review`, ')) ?? '', ['run `leg.py land`, act on its entry'])
  need('e6', 'legs.md § The task loop\'s `handoff`', ll.find((l) => l.startsWith('- `handoff` ')) ?? '', ['a land review is owed in another copy'])
  need('e6', 'legs.md **Land**\'s `verify`', ll[vi] ?? '', ["An entry whose `task` is null is checked by the review's kept reproductions"])
  need('e6', 'legs.md **Land**\'s `stood`', ll.find((l) => l.startsWith('- `stood` ')) ?? '', ['which answers `review` (above)'])
  need('e6', 'legs.md § Report', sec(legs, 'Report'), ["`[[t]]` is the rollout itself for a hand-resolved land's review with no unlanded task"])
  // ADR 0067 d9: the rank's `wait` action and its six steps, in order.
  const wt = loop.split('\n')
  const wi = wt.findIndex((l) => l.startsWith('- `wait` (ADR 0067 d9'))
  const wj = wt.findIndex((l, k) => k > wi && /^- `/.test(l))
  const waitBlock = wi >= 0 ? wt.slice(wi, wj > wi ? wj : undefined).join('\n') : ''
  need('e6', 'legs.md § The task loop\'s `wait`', C(waitBlock), ['CONTEXT.md **Rank wait**', 'Nobody is stopped mid-task',
    '`leg.py wait --task <t>` in the foreground (`timeout: 600000`)', '`Leg <N> rank wait: [[t]] on [[X]] (<token>; ranks above it)`',
    '`Leg <N> rank retry: [[t]] on [[X]] (<token>; [[X]] ranks above)`',
    'On `stalled: true`: § Close `--outcome stopped --reason "rank wait: <why>"`, listed (§ Needs you)',
    'When `landFirst` is non-empty', '§ Close `--outcome stopped --reason "rank wait: own land stood: <why>"`, listed (§ Needs you)',
    'run a `review` or a `verify`', 'On `cleared: true`: run `leg.py land` again in a copy chain, then `next`'])
  const ws = [/^ {2}1\. In a copy chain, run `leg\.py land`/, /^ {2}2\. Run `leg\.py wait --task <t>`/, /^ {2}3\. On `stalled: true`/,
    /^ {2}4\. When `landFirst` is non-empty/, /^ {2}5\. On `cleared: true`/, /^ {2}6\. Otherwise: `next`/]
    .map((re) => waitBlock.split('\n').findIndex((l) => re.test(l)))
  if (ws.some((i, k) => i < 0 || (k > 0 && i <= ws[k - 1]))) flag('e6', `§ The task loop's \`wait\` steps are not the six, in order: ${ws}`)
  const rep = sec(legs, 'Report')
  need('e6', 'legs.md § Report', rep, ['it is never `running`', 'a `waiting` turn end takes `leg.py next --waiting "<reason>"`\'s',
    'Every Leg whose Close reads *closed* reports to the origin when it closes', 'A `halted` or `waiting` Leg never reports'])
  const table = rep.split('\n').filter((l) => l.startsWith('|'))
  if (JSON.stringify(table) !== JSON.stringify(TABLE)) flag('e6', 'legs.md § Report\'s table is not the pinned table')
  if (/state=running|`running reason/.test(rep)) flag('e6', 'legs.md § Report names a running line')

  // ---- e7: close order, concurrency, no question tool ----
  const cl = items(sec(legs, 'Close'))
  const ci = [/^1\. `leg\.py close .*before any hand-over/, /^2\. List each `needs_you` item in the report/,
    /^3\. `\/thread:close`.*runs between sub-step 7 and step 8/, /^4\. `leg\.py handed`/,
    /^5\. close's banner, then the `ROLLOUT-STATUS:` line/].map((re) => cl.findIndex((x) => re.test(x)))
  if (ci.some((i, k) => i !== k)) flag('e7', `§ Close's steps are out of order: ${ci}`)
  const close1 = cl[0] ?? ''
  const cmd1 = (close1.match(/^1\. `([^`]*)`/) ?? ['', ''])[1]
  if (/\bcomplete\b/.test(cmd1) && !cmd1.includes('--reflection')) flag('e7', `§ Close step 1 offers complete without --reflection: ${cmd1}`)
  if (!close1.includes('closes in § Complete step 4 instead, with `--outcome complete --reflection`')) {
    flag('e7', '§ Close step 1 does not send a completing Leg to § Complete step 4')
  }
  // P44-4: a handoff-closed Leg is its chain's session until its hand-over, so no successor opens mid-close.
  if (!close1.includes("Until step 4's `handed`, the chain stays off the Waiting list and this Leg counts as its session (`closing Leg N`)")) {
    flag('e7', '§ Close step 1 does not keep the chain off the Waiting list until handed')
  }
  need('e7', 'legs.md § Concurrency', sec(legs, 'Concurrency'), ['holds the rollout\'s lock', 'exit 5',
    'retry the verb once', '`halted reason="halt: rollout note locked"`'])
  need('e7', 'legs.md § Don\'ts', sec(legs, "Don'ts"), ['Never call the question tool in a Leg', 'Never make a Workflow call',
    'Never stamp `paused:` or `pause_requested:` on a serial note', "Never push a chain's own commits yourself",
    "Never pass `leg.py land --accept` without Lachy's word on that merge",
    "a swept repo's daily sweep pushes them", "a pushable repo's wait in Complete's land follow-on for Lachy, or for the next rollout they would stop"])
  need('e7', 'legs.md § Concurrency', sec(legs, 'Concurrency'), ['`<git common dir>/thread/chain-land.lock`', 'never nested',
    "never moves a checked-out `<d>` under another chain's live work"])
  need('e7', 'legs.md § Concurrency', sec(legs, 'Concurrency'), ['the machine-wide rank lock, `<leg lock dir>/rank-claim.lock`',
    "inside the rollout's lock and never nested with a land's repo lock", 'two chains never claim one code file at once (ADR 0067 d9)'])

  // ---- e8: docs ----
  need('e8', 'CONTEXT **Leg**', entry(f.context, 'Leg'), ['`leg.py begin`', 'the preflight', 'the smoke test',
    'up to five fresh claims', 'never closing mid-task', 'commit-only', 'reports to the origin',
    // P44-4 (ADR 0076 d4): legs.md § Hand over and § Report, repair § 7 (e)
    'lists the chain on the **Waiting list** (`leg.py handed --listed`)',
    "a Leg the Stage opens from the Waiting list is no card's and reports nowhere (a listed hand-over's Close archives)",
    'on the Stage it lists the chain (`leg.py restarted --listed`) for the Stage to open'])
  if (/every Leg whose Close reads \*closed\* reports to the origin/i.test(entry(f.context, 'Leg'))) {
    flag('e8', 'CONTEXT **Leg** still has every closed Leg report to the origin')
  }
  need('e8', 'CONTEXT **Serial rollout**', entry(f.context, 'Serial rollout'), ['No task worktrees', 'execute runs its Legs',
    'A serial note is never paused', "the completion verify's detached verify tree outside the checkout"])
  const scopeLegs = C(section(f.execute, /^## Scope$/) ?? '')
  need('e8', 'execute § Scope', scopeLegs, ["A serial rollout's Legs (`legs.md`) write its task notes",
    'for a detached verify tree under `<state>/thread/completion-trees/` (not a task worktree)'])
  need('e8', 'ADR 0040', f.adr, ["with no task worktrees (a Leg's scratch revert aside, § Build-grill rulings)", 'Amended by ADR 0055',
    '**How a Leg runs** (the p24-3 plan, 2026-10-19)', '`verifies:`', 'refines the ruling\'s "`fixes:` that task"',
    '`land.sh --route`', 'A serial note is never paused'])
  need('e8', 'README /thread:execute row', (f.readme ?? '').split('\n').find((l) => l.startsWith('| `/thread:execute`')) ?? '',
    ['A serial rollout runs as Legs: this session works its tasks and hands the rest to a fresh Leg',
      // P44-4 (ADR 0076 d4): on the Stage the Leg lists the chain, never opening its successor
      'it opens no successor but lists the chain on the Waiting list (`leg.py handed --listed`)'])

  // ---- e9: close § Under a Leg ----
  const close = f.close ?? ''
  const lines = close.split('\n')
  const iEdge = lines.indexOf('## Edge cases')
  const iLeg = lines.indexOf('## Under a Leg')
  const iWhy = lines.indexOf('## Why this exists')
  if (!(iEdge >= 0 && iLeg > iEdge && iWhy > iLeg)) flag('e9', `## Under a Leg is not between ## Edge cases and ## Why this exists`)
  const ul = sec(close, 'Under a Leg')
  need('e9', 'close § Under a Leg', ul, ["sets `mode='--commit-only'` for each top in `commit_only`", 'Sub-step 7.9 is skipped',
    '`leg.py file-followup --title <t> --why <w>`', 'its `task left open:` statement row', '`Left for Lachy: …` row',
    "Rule (3)'s question line never prints", 'runs after sub-step 7 and before step 8', "prints after step 8's landing rows",
    "a Leg's `ROLLOUT-STATUS:` line is a rollout lead's line for rule (2)",
    'After Complete, `leg.py close` has already moved the note to `Archive/Rollouts/`: file-followup reads it there and files the task with no pointer'])
  // ADR 0067 d3: the close-time land runs before the hand-over; its red files no fix on the closed Leg.
  need('e9', 'close § Under a Leg', ul, ['**The land.**', '`leg.py land --retire`', 'never `-D`', 'before the hand-over',
    '`leg.py land --red "<why>"` and a `Left for Lachy:` row', '`file-fix` refuses a closed Leg',
    "the next Leg's `land` asks again", "a closed Leg holds no review, so go on, and the next Leg's `landFirst` land asks for it",
    'a review left open among them, is a `Left for Lachy:` row'])
  need('e9', 'close', close, ["a swept repo's daily sweep pushes them"])
  if (/^\s*(```|~~~)/m.test(ul)) flag('e9', '§ Under a Leg holds a fenced block')
  for (const old of RETIRED_ASKS) if (C(ul).includes(old)) flag('e9', `§ Under a Leg holds ${old}`)
  for (const p of POINTERS) if (!C(close).includes(p)) flag('e9', `close does not hold: ${p}`)

  // ---- e10: Complete ----
  const cp = items(sec(legs, 'Complete'))
  const want = [/^1\. \*\*Phases\.\*\*/, /^2\. \*\*Post-rollout items\.\*\*/,
    /^3\. \*\*Score\.\*\* `python3 \$\{CLAUDE_PLUGIN_ROOT\}\/skills\/reflect\/scripts\/close-score\.py --rollout <rollout note> --close completion`/,
    /^4\. \*\*`leg\.py close --outcome complete .*--reflection "<step 3's line>"`/, /^5\. `\/thread:close`/]
  if (cp.length !== 5 || want.some((re, k) => !re.test(cp[k] ?? ''))) flag('e10', 'legs.md § Complete\'s steps are not phases, items, score, close, /thread:close')
  need('e10', 'legs.md § Complete step 4', cp[3] ?? '', ['`land.sh --route`', 'On `landable <d>`',
    "the chain's commits are only its `Task:`-trailered ones", 'On `not landed: <reason>` it files nothing'])
  // The completion verify (ADR 0055): the block before step 1, its launches, halts and exit mapping.
  const cpText = sec(legs, 'Complete')
  const pre = cpText.split('\n').slice(0, Math.max(0, cpText.split('\n').findIndex((l) => /^1\. /.test(l)))).join('\n')
  const RR = '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py completion-verify --rollout <rollout note>'
  need('e10', 'legs.md § Complete\'s completion verify', pre, ['**The completion verify (ADR 0055).**', `${RR}\``,
    `${RR} --run\``, `${RR} --wait\``, 'a `--run` or `--wait` this session launched is still running',
    '`leg.py next --waiting "completion verify in flight"`\'s `status_line`', 'no origin read and no git-env canary',
    '"completion verify: no verdict in three runs"', '"completion verify failed:', '"completion verify: rollout note unreadable"',
    '"completion verify: in flight past its deadline"', "the read's exit 1 or 2"])
  // ADR 0067 d3: Land first, before the completion verify, so its --run starts on the landed tip.
  need('e10', 'legs.md § Complete\'s Land first', pre, ['**Land first (ADR 0067 d3).**', '--outcome halt --reason "land stood:',
    '--outcome stopped --reason "land waits:', 'A `review` or `verify` state is run as **Land** says',
    'A `review` whose `reviewFrom` is set is no stand and no halt: `next` answers `handoff`'])
  const iLand = pre.indexOf('**Land first (ADR 0067 d3).**')
  const iCv = pre.indexOf('**The completion verify (ADR 0055).**')
  if (iLand < 0 || iCv < 0 || iLand > iCv) flag('e10', `§ Complete's Land first is not before the completion verify: ${iLand}, ${iCv}`)
  const iRel = pre.indexOf('**The release step (ADR 0089).**')
  if (iRel < 0 || iRel < iCv) flag('e10', `§ Complete's release step is not between the completion verify and step 1: ${iCv}, ${iRel}`)
  need('e10', "legs.md § Complete's release step", iRel < 0 ? '' : pre.slice(iRel), LEG_RELEASE)
  const pr = C(section(f.template, /^## Post-rollout/) ?? '')
  const tLand = pr.indexOf('`leg.py land`')
  const tCv = pr.indexOf('When this note declares `completion_verifier:`')
  if (tLand < 0 || tCv < 0 || tLand > tCv) flag('e10', `the template's land sentence is not before its completion_verifier: one: ${tLand}, ${tCv}`)
  const bullets = proseUnits(pre)
  const inflight = bullets.find((u) => u.startsWith('- `in-flight` →')) ?? ''
  if (!inflight.includes(`${RR} --wait\``)) flag('e10', 'the in-flight bullet does not launch --wait')
  const unreadable = bullets.find((u) => u.includes('"completion verify: rollout note unreadable"')) ?? ''
  if (!unreadable.includes("the read's exit 1 or 2")) flag('e10', "the read's exit 1 is not mapped to rollout note unreadable")
  for (const u of bullets) {
    if (u.includes('"completion verify failed:') && /the read's exit 1\b/.test(u)) flag('e10', "the read's exit 1 is mapped to failed")
  }
  need('e10', 'legs.md § Complete step 4', cp[3] ?? '', ['refuses a completion verify that is not decided ("not decided"',
    "a decided one's `summary` is a Completion log line", "a red's fix task goes in the vault commit",
    // ADR 0089: live-gap right before the close, the release's refusal and its one way past
    'reconcile-rollout.py live-gap --rollout <rollout note> --wait 540`', 'pass every `Live gap:` line it prints as a `--log-line`',
    'it refuses a release that is not decided the same way (the release step above runs first) unless `--release-error "<ERROR line>"`'])
  need('e10', 'legs.md line 7', legs.split('\n').find((l) => l.startsWith('Every vault and git write a Leg makes')) ?? '',
    ["except § Complete's own commands", '`reconcile-rollout.py completion-verify --run` writes the `## Completion verify log` line',
      'its read and `--wait` write nothing', '`reconcile-rollout.py release --run` writes the `## Release log` line',
      'its read and `live-gap` write nothing'])
  need('e10', 'the serial template § Post-rollout', section(f.template, /^## Post-rollout/) ?? '',
    ['When this note declares `completion_verifier:`, the Leg first runs it once on the chain checkout\'s HEAD',
      'When it declares `release:`, the Leg then runs the repo\'s release command once (ADR 0089)'])
  const cvRow = (f.execute ?? '').split('\n').find((l) => l.startsWith('| `completion_verifier` |')) ?? ''
  need('e10', 'execute § 3\'s completion_verifier row', cvRow, ['`skills/execute/legs.md` § Complete, ADR 0055',
    'with no origin read and no git-env canary'])
  for (const [rel, text] of Object.entries({ ...product, [FILES.legs]: legs, [FILES.execute]: f.execute })) {
    for (const w of NOT_YET) if (C(text).includes(w)) flag('e10', `${rel} still holds ${w}`)
  }
  const tp = items(section(f.template, /^## Post-rollout/))
  const tw = [/phases/, /follow-on.*land-chain follow-on/, /`close-score\.py --rollout <this note> --close completion`/, /`status: done`/,
    /`## Completion log`/, /Archive\/Rollouts\/.*commit it/, /`\/thread:close`/]
  if (tp.length !== tw.length || tw.some((re, k) => !re.test(tp[k] ?? ''))) flag('e10', `the template's Post-rollout steps are not in the Complete order: ${tp.length}`)

  // ---- e11: a Webflow publish (p72-2) ----
  const paraOf = (label) => (legs.split(/\n\s*\n/).find((p) => p.startsWith(label)) ?? '')
  need('e11', 'legs.md **Gates, before any write.**', paraOf('**Gates, before any write.**'), ['except a Webflow publish'])
  const pub = paraOf('**A Webflow publish (p72-2).**')
  need('e11', 'legs.md **A Webflow publish (p72-2).**', pub, ['sign-ruling --task <t> --publish',
    "--ruling 'Publish, and stop asking for these'", '--where ~/.agents/knowledge/how-lachy-decides.md',
    'Never write an open-ended rider', 'just before the publish step', 'mid-work at the publish step', 'with no re-claim',
    'never with `--revert`', 'a staged Webflow change is no git commit', 'the staged change stays staged'])
  const asides = [...pub.matchAll(/`([^`]*)`/g)].map((m) => m[1]).filter((x) => x.includes('set-aside') && x.includes('--kind gate'))
  if (asides.length !== 1) flag('e11', `**A Webflow publish (p72-2).** holds ${asides.length} set-aside --kind gate spans, not one`)
  else {
    if (!asides[0].includes('set-aside --task <t> --kind gate --gate')) flag('e11', `its set-aside span is not the gate form: ${asides[0]}`)
    if (!asides[0].includes('--mid-work')) flag('e11', 'its set-aside span has no --mid-work')
    if (asides[0].includes('--revert')) flag('e11', 'its set-aside span holds --revert')
  }

  return { fails: [...fails].sort(), details }
}

test('execute runs a serial rollout\'s Legs: routing, order, review, set-aside, fixes, hand-over, close, docs and Complete', () => {
  const { fails, details } = check(real)
  assert.deepEqual(fails, [], details.join('\n'))
})

test('the product sweep reads the files e1 needs', () => {
  for (const f of ['skills/execute/SKILL.md', 'skills/execute/legs.md', 'skills/orient/SKILL.md', 'skills/_shared/vault-grammar.md',
    'skills/schedule/serial-rollout-template.md', 'skills/_shared/scripts/unfinished-rollout.py', 'CONTEXT.md', 'README.md']) {
    assert.ok(f in tree, `${f} is not swept`)
  }
})

// ---- controls: each mutates one real file in memory and must fail with exactly its rule -------------------------------

const only = (key, from, to, rules, label) => {
  assert.ok(real[key].includes(from), `control setup: ${String(from).slice(0, 70)} not in ${key}`)
  const { fails, details } = check({ ...real, [key]: real[key].replace(from, to) })
  assert.deepEqual(fails, rules, `${label}\n${details.join('\n')}`)
}

test('control: execute § 2 back to its interim stop fails e1', () => {
  only('execute', '`shape: serial` → run `${CLAUDE_PLUGIN_ROOT}/skills/execute/legs.md` instead of §§ 2.5–8, and write nothing here.',
    '`shape: serial` → print `serial rollouts have no Leg runner yet: nothing runs` and stop.', ['e1'], 'interim')
})
test('control: a § 1 that reinstates a paused serial note fails e1', () => {
  only('execute', 'A `paused:` or `pause_requested:` stamp on one is not a reinstate', 'A `paused:` stamp on one is a reinstate',
    ['e1'], 'reinstate')
})
test('control: the interim words in a product file fail e1', () => {
  const { fails } = check(real, { ...tree, 'skills/orient/SKILL.md': `${tree['skills/orient/SKILL.md']}\nNothing runs it until Legs ship.\n` })
  assert.deepEqual(fails, ['e1'])
})
test('control: a smoke test after the claims fails e2', () => {
  only('legs', '4. The smoke test (§ Smoke test).', '4. Run the smoke test later.', ['e2'], 'order')
})
test('control: a Leg that may close mid-task fails e2', () => {
  only('legs', 'It closes only between tasks, never mid-task.', 'It closes when its context is heavy.', ['e2'], 'mid-task')
})
test('control: an ask holding a ...HEAD range fails e3', () => {
  only('legs', 'session range on <top> from base <leg_base sha40>', 'review <leg_base sha40>...HEAD on <top>', ['e3'], 'range')
})
test('control: a review that runs the ledger fails e3', () => {
  only('legs', '`round: 1`, and no `review-ledger.py` runs', '`round: 1`, and `review-ledger.py` runs', ['e3'], 'ledger')
})
test('control: a Leg that judges findings itself fails e3', () => {
  only('legs', "the Leg takes the checker's verdicts and judges none itself (ADR 0065)", 'the Leg judges each finding itself', ['e3'], 'grades')
})
test('control: a report task with a third round, or no fixes-only check, fails e3 (p70-4)', () => {
  for (const [from, to] of [['There is no third round', 'A third round follows'],
    ['round 2, the fixes of round 1\'s confirmed findings only', 'round 2, the whole change']]) only('legs', from, to, ['e3'], to)
})
test('control: a gate that stops the chain fails e4', () => {
  only('legs', 'A gate never stops the chain', 'A gate stops the chain', ['e4'], 'gate')
})
test('control: drift writing fixes: fails e5', () => {
  only('legs', '| `drift` | an external API, account or tool changed | none |', '| `drift` | an external API, account or tool changed | `[[t]]` |',
    ['e5'], 'drift')
})
test('control: a chain cause charging the failed task fails e5', () => {
  only('legs', '| `chain --culprit L` | a later chain task L broke t | `[[L]]`', '| `chain --culprit L` | a later chain task L broke t | `[[t]]`',
    ['e5'], 'chain')
})
test('control: a cause anchored on t\'s newest Task: commit, or a review fix counted as its work, fails e5 (p36-19)', () => {
  for (const [from, to] of [['the commit t was done at there (its `leg_head`;', "t's last `Task:` commit there ("],
    ["never counts as t's work", "counts as t's work"]]) only('legs', from, to, ['e5'], to)
})
// p36-19: one edit of Land's `review` bullet, or of a site that names its state, per row.
for (const [label, key, from, to, rule] of [
  ['a hand-resolved land reviewed over three dots', 'legs', 'xhigh <base>..<head> -- ', 'xhigh <base>...<head> -- ', 'e6'],
  ['a land review whose Codex scope lists commits', 'legs', '`{SCOPE}` is `the diff git diff <base> <head> (two trees: ',
    '`{SCOPE}` is `the commits on <base>..<head>`, not `the diff git diff <base> <head> (two trees: ', 'e6'],
  ['the next land review taken from the first list', 'legs', 'take the next entry from that answer, never from an earlier one',
    'take the next entry from the first list', 'e6'],
  ['a hand resolution landed with no review', 'legs', 'which answers `review` (above): no hand resolution lands unread', 'which lands it', 'e6'],
  ['a null-task verify entry with nothing to run', 'legs', "is checked by the review's kept reproductions", 'is passed', 'e6'],
  ['--accept with no word of his', 'legs', "- Never pass `leg.py land --accept` without Lachy's word on that merge", '- Pass `leg.py land --accept` when the round is stuck', 'e7'],
  ['a closed Leg that runs the round', 'close', "a closed Leg holds no review, so go on, and the next Leg's `landFirst` land asks for it", 'run its round', 'e9'],
  ['§ Complete passing a review by', 'legs', 'A `review` or `verify` state is run as **Land** says', 'A `verify` state is run as **Land** says', 'e10'],
]) test(`control: ${label} fails ${rule} (p36-19)`, () => only(key, from, to, [rule], label))
// p80-2: one edit per site of a land review owed in another checkout.
for (const [label, from, to, rule] of [
  ['a land review pointed at another checkout', 'run no round: never point the engine at that copy', 'point the engine at that copy', 'e6'],
  ['a review that could not run, with no route named', 'whose `<why>` then names the route it tried: `could not run: fresh-review in <copy>', 'whose `<why>` says so: `could not run', 'e6'],
  ['a task loop with no `review` act', '- `review`, a land review owed', '- a land review owed', 'e6'],
  ['a hand-over that leaves an owed land review out', 'or a land review is owed in another copy', 'or nothing is left', 'e6'],
  ['§ Complete halting on a review another Leg runs', 'is no stand and no halt: `next` answers `handoff`', 'is a stand', 'e10'],
]) test(`control: ${label} fails ${rule} (p80-2)`, () => only('legs', from, to, [rule], label))
test('control: a hand-over with a brief fails e6', () => {
  only('legs', 'Pass no `brief`', 'Pass a `brief`', ['e6'], 'brief')
})
test('control: a Chain copy hand-over that runs the alias fails e6', () => {
  const ho = sec(real.legs, 'Hand over')
  const line = ho.split('\n').find((l) => l.startsWith('- **A manual hand-over**')) ?? ''
  assert.ok(line.includes('never the alias itself'), 'control setup: § Hand over\'s manual hand-over bullet')
  const r = check({ ...real, legs: real.legs.replace(line, line.replace(', never the alias itself, whose `cd` opens the primary', '')) })
  assert.deepEqual(r.fails, ['e6'], r.details.join('\n'))
})

test('control: § Begin running begin with no Bash timeout fails e6 (P41-3)', () => {
  only('legs', 'Run `leg.py begin --cwd "$PWD"` with the Bash tool\'s `timeout: 600000`', 'Run `leg.py begin --cwd "$PWD"`', ['e6'], 'begin timeout')
})

test('control: § Begin 0 without the landFirst land fails e6', () => {
  only('legs', 'then run `leg.py land` (§ The task loop\'s **Land**) right after begin, before the preflight, the smoke test and the first `claim`.',
    'then go on.', ['e6'], 'landFirst')
})
test('control: a rank wait whose stall goes on waiting fails e6', () => {
  only('legs', 'On `stalled: true`: § Close `--outcome stopped --reason "rank wait: <why>"`, listed (§ Needs you).',
    'On `stalled: true`: wait again.', ['e6'], 'stalled')
})
test('control: the rank wait steps out of order fails e6', () => {
  const l5 = real.legs.split('\n').find((x) => x.startsWith('  5. On `cleared: true`'))
  const l6 = real.legs.split('\n').find((x) => x.startsWith('  6. Otherwise: `next`'))
  assert.ok(l5 && l6, 'control setup: the wait steps 5 and 6')
  only('legs', `${l5}\n${l6}`, `${l6}\n${l5}`, ['e6'], 'order')
})
test('control: § Concurrency without the rank lock fails e7', () => {
  only('legs', 'the machine-wide rank lock, `<leg lock dir>/rank-claim.lock`', 'a lock', ['e7'], 'rank lock')
})
test('control: the task loop without the slotted Verify rule fails e6', () => {
  only('legs', 'runs through the verify slot, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/verify-slot.py run -- bash -c \'<command>\'`,',
    'runs as it is,', ['e6'], 'slot rule')
})
test('control: a status table row that drifts fails e6', () => {
  only('legs', '| stuck | `halted reason="awaiting you: <k> set aside"` | demand | allow |',
    '| stuck | `done` | *closed* | allow |', ['e6'], 'table')
})
test('control: a hand-over before leg.py close fails e7', () => {
  only('legs', '--cwd "$PWD"`, before any hand-over, so', '--cwd "$PWD"`, after `create_thread`, so', ['e7'], 'order')
})
test('control: § Close step 1 listing the chain before handed fails e7 (P44-4)', () => {
  only('legs', " Until step 4's `handed`, the chain stays off the Waiting list and this Leg counts as its session (`closing Leg N`), so no successor opens while close-outs land in the Chain copy.",
    '', ['e7'], 'closing')
})
test('control: a Stage hand-over that launches the next Leg fails e6 (P44-4)', () => {
  only('legs', 'run `leg.py handed --listed`, with no `create_thread`', 'call `create_thread`', ['e6'], 'listed')
})
test('control: a manual hand-over left on the Waiting list fails e6 (P44-4)', () => {
  only('legs', ' A manual hand-over keeps the chain off the Waiting list, stamped or not, so this prompt is its one start path; on the Stage `/thread:repair` lists it.',
    ' The Stage opens it from the Waiting list too.', ['e6'], 'manual')
})
test('control: § Close step 1 offering a bare complete fails e7', () => {
  only('legs', '1. `leg.py close --outcome handoff|stuck|idle|stopped|halt [--reason <r>]', '1. `leg.py close --outcome handoff|complete|stuck|idle|stopped|halt [--reason <r>]',
    ['e7'], 'complete')
})
test('control: the old unattended-push Don\'t restored fails e7', () => {
  const l = real.legs.split('\n').find((x) => x.startsWith("- Never push a chain's own commits yourself"))
  assert.ok(l, 'control setup: the push Don\'t')
  only('legs', l, "- Never push a chain's own commits unattended: Complete's land follow-on is where they wait for Lachy (ADR 0028).", ['e7'], 'push')
})
test('control: § Concurrency without the in-place peer sentence fails e7', () => {
  only('legs', ' A land never moves a checked-out `<d>` under another chain\'s live work: on the in-place fast-forward it stands that copy (`waits: true`) while another serial chain works that checkout in place with a Leg open or a row in progress.',
    '', ['e7'], 'peer')
})
test('control: a Leg that may call the question tool fails e7', () => {
  only('legs', '- Never call the question tool in a Leg:', '- Call the question tool when unsure:', ['e7'], 'question')
})
test('control: a Serial rollout entry back on "No worktrees" fails e8', () => {
  only('context', 'No task worktrees (leg.py\'s transient scratch\n  revert, and', 'No worktrees (leg.py\'s transient scratch\n  revert, and', ['e8'], 'worktrees')
})
test('control: a README row without Legs fails e8', () => {
  only('readme', ' A serial rollout runs as Legs: this session works its tasks and hands the rest to a fresh Leg:', '', ['e8'], 'readme')
})
test('control: a CONTEXT Leg entry where every closed Leg reports to the origin fails e8', () => {
  only('context', "A Leg whose Close reads\n  *closed* reports to the origin (Leg 1, started by hand or from a card),",
    "Every Leg whose Close reads\n  *closed* reports to the origin (Leg 1, started by hand or from a card),", ['e8'], 'context report')
})
test('control: a README row whose Leg opens its successor on the Stage fails e8', () => {
  only('readme', 'it opens no successor but lists the chain on the Waiting list (`leg.py handed --listed`)',
    'it starts its successor as a new Session', ['e8'], 'readme listed')
})
test('control: § Under a Leg moved before ## Edge cases fails e9', () => {
  const ul = slice(real.close, /^## Under a Leg$/, /^## Why this exists$/)
  assert.ok(ul, 'control setup: no § Under a Leg')
  const moved = real.close.replace(`${ul}\n`, '').replace('## Edge cases\n', `${ul}\n## Edge cases\n`)
  const { fails } = check({ ...real, close: moved })
  assert.deepEqual(fails, ['e9'])
})
test('control: a waiting line built by hand fails e6', () => {
  only('legs', 'a `waiting` turn end takes `leg.py next --waiting "<reason>"`\'s, with', 'a `waiting` turn end is written by hand, with',
    ['e6'], 'waiting')
})
test('control: a pointer written into the archived note fails e9', () => {
  only('close', 'files the task with no pointer and no log line', 'files the task with a pointer in the archived note', ['e9'], 'archived')
})
test('control: a retired close:asks phrase in § Under a Leg fails e9', () => {
  only('close', 'and is listed as a needs-you item (execute § 6.5).', 'and is listed as a needs-you item (execute § 6.5). Close never asks: it pushes.', ['e9'], 'asks')
})
test('control: § Under a Leg without its land bullet fails e9', () => {
  const l = real.close.split('\n').find((x) => x.startsWith('- **The land.**'))
  assert.ok(l, 'control setup: the land bullet')
  only('close', `${l}\n`, '', ['e9'], 'land bullet')
})
test('control: a close-time red sent to § Fix tasks fails e9', () => {
  only('close', 'a red → `leg.py land --red "<why>"` and a `Left for Lachy:` row, then go on. The Leg is closed, so no fix is filed here (`file-fix` refuses a closed Leg)',
    'a red → `leg.py land --red "<why>"`, then § Fix tasks. The Leg is closed', ['e9'], 'red route')
})
test('control: a step 6 pointer that rewords its pinned sentence fails e9', () => {
  only('close', 'whatever its queued or stranded count. Under a Leg', 'whatever its count. Under a Leg', ['e9'], 'pinned')
})
test('control: a Complete without the routed land follow-on fails e10', () => {
  only('legs', 'It asks land.sh\'s own route for each chain checkout (`land.sh --route`, read-only).',
    'It pushes each chain checkout.', ['e10'], 'route')
})
test('control: § Complete\'s Land first after the completion verify fails e10', () => {
  const lines = real.legs.split('\n')
  const i = lines.findIndex((l) => l.startsWith('**Land first (ADR 0067 d3).**'))
  const j = lines.findIndex((l) => l.startsWith('1. **Phases.**'))
  assert.ok(i >= 0 && j > i, 'control setup: Land first and step 1')
  const moved = [...lines.slice(0, i), ...lines.slice(i + 2, j), lines[i], '', ...lines.slice(j)].join('\n')
  const { fails, details } = check({ ...real, legs: moved })
  assert.deepEqual(fails, ['e10'], details.join('\n'))
})
test('control: a land that waits closed as a halt fails e10', () => {
  only('legs', '--outcome stopped --reason "land waits: <its why>"', '--outcome halt --reason "land waits: <its why>"', ['e10'], 'waits')
})
test('control: a Complete without its score step fails e10', () => {
  const s = real.legs.split('\n').find((l) => l.startsWith('3. **Score.**'))
  assert.ok(s, 'control setup: legs.md § Complete step 3')
  only('legs', `${s}\n`, '', ['e10'], 'score')
})
test('control: a close without --reflection fails e10', () => {
  only('legs', ' --reflection "<step 3\'s line>"`.**', '`.**', ['e10'], 'reflection')
})
test('control: a template Post-rollout with its phases step last fails e10', () => {
  const lines = real.template.split('\n')
  const i = lines.findIndex((l) => l.startsWith('1. Close the phases this chain touched'))
  const j = lines.findIndex((l) => l.startsWith('7. Run `/thread:close`'))
  assert.ok(i >= 0 && j > i, 'control setup: the template\'s steps 1 and 6')
  const moved = [...lines.slice(0, i), ...lines.slice(i + 1, j + 1), lines[i], ...lines.slice(j + 1)].join('\n')
  const { fails } = check({ ...real, template: moved })
  assert.deepEqual(fails, ['e10'])
})

test('control: § Scope\'s Legs sentence without the completion verify\'s tree fails e8', () => {
  only('execute', ' for a detached verify tree under `<state>/thread/completion-trees/` (not a task worktree)', '', ['e8'], 'scope tree')
})
test('control: the read\'s exit 1 mapped to failed fails e10', () => {
  only('legs', '  - 1 → § Close `--outcome halt --reason "completion verify failed:', '  - 1, or the read\'s exit 1 → § Close `--outcome halt --reason "completion verify failed:',
    ['e10'], 'read exit 1')
})
test('control: a completion verify with no --run launch fails e10', () => {
  only('legs', '- `run` or `rerun` → launch `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py completion-verify --rollout <rollout note> --run` in the background',
    '- `run` or `rerun` → run the suite by hand', ['e10'], 'no --run')
})
test('control: the in-flight bullet without its --wait launch fails e10', () => {
  only('legs', 'launch `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py completion-verify --rollout <rollout note> --wait` in the background with `timeout: 7200000`. Either way, end',
    'launch nothing either. Either way, end', ['e10'], 'no --wait')
})
test('control: the in-flight-past-its-deadline halt removed fails e10', () => {
  only('legs', 'still `in-flight` → § Close `--outcome halt --reason "completion verify: in flight past its deadline"`',
    'still `in-flight` → launch the wait again', ['e10'], 'past its deadline')
})
test('control: each rule of the release step fails e10 alone', () => {
  only('legs', 'launch `--run` at once, **whatever the last `## Release log` line is, none and a `stopped` one included**',
    'launch `--run` at once, unless the last line is `stopped`', ['e10'], 'a stopped line holds the next entry')
  only('legs', 'Its end is acted on once, **in that turn only**; every later entry, a new Leg\'s included, takes the read above',
    'Its end is acted on at any entry', ['e10'], 'stopped acted on at any entry')
  only('legs', '  - exit 1 (the note could not be written) → run `--run` once more.', '  - exit 1 → § Close `--outcome halt`.', ['e10'], 'a halt on a release')
  only('legs', ' --wait 540`', ' --wait 0`', ['e10'], 'live-gap without its wait')
  const lines = real.legs.split('\n')
  const i = lines.findIndex((l) => l.startsWith('**The completion verify (ADR 0055).**'))
  const j = lines.findIndex((l) => l.startsWith('**The release step (ADR 0089).**'))
  const k = lines.findIndex((l) => l.startsWith('1. **Phases.**'))
  assert.ok(i >= 0 && j > i && k > j, 'control setup: the completion verify, the release step and step 1')
  const { fails } = check({ ...real, legs: [...lines.slice(0, i), ...lines.slice(j, k), ...lines.slice(i, j), ...lines.slice(k)].join('\n') })
  assert.deepEqual(fails, ['e10'], 'the release before the completion verify')
})
test('control: § Complete step 4 without the completion verify refusal fails e10', () => {
  only('legs', 'it also refuses a completion verify that is not decided ("not decided": run the block above first) and a value its reader refuses; ',
    'it also ', ['e10'], 'step 4 refusal')
})
test('control: line 7 without the completion-verify exception fails e10', () => {
  only('legs', ', except § Complete\'s own commands:', ', with no exception:', ['e10'], 'line 7')
})
test('control: "does not run it yet" re-added fails e10', () => {
  const { fails } = check(real, { ...tree, 'skills/orient/SKILL.md': `${tree['skills/orient/SKILL.md']}\nA serial chain's Complete does not run it yet.\n` })
  assert.deepEqual(fails, ['e10'])
})
test('control: each rule of a Webflow publish fails e11 alone (p72-2)', () => {
  only('legs', ", except a Webflow publish, which takes **A Webflow publish (p72-2).**'s path", '', ['e11'], 'the mid-work sentence')
  only('legs', `--reason "unsettled publish: <sign-ruling's error>"\``, `--reason "unsettled publish: <sign-ruling's error>" --revert\``,
    ['e11'], 'the span with --revert')
  only('legs', "--gate '<widened gate>' --mid-work --reason", "--gate '<widened gate>' --reason", ['e11'], 'the span without --mid-work')
})
