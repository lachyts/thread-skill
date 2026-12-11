// Close lands the session's own branch (ADR 0028 §§ 1–3, 5, 7; task p11-4). close SKILL.md judges the own
// branch by exact name (§ The own branch, ADR 0026 condition 1's test), then sub-step 7.9 runs § Land the own
// branch: land.sh's own-branch mode through the `# thread:land-own` snippet (tests/land.test.sh cases 42–70
// run it), an inline /fresh-review loop at the xhigh floor with a budget of three code rounds, its checker's verdicts
// taken and never graded by close, and the merge queued only after a clean round, one with no blocking finding, or
// after the budget round's fixes, each committed with its reproduction (ADR 0058, ADR 0065). The loop stops only on its
// three conditions and then holds the PR open with the diagnosis; nothing waits for the merge; CI waits are bounded, and the banner waits for the review loop only. Reads files
// only; a missing file or section is a named assertion failure, never a crash at load.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readIf, slice, section, assertHas, lineOf, fencedBlocks, collapse } from '../lib/contract-text.mjs'

const CLOSE = 'skills/close/SKILL.md'
const ADR = 'docs/adr/0028-agents-land-their-own-work.md'
const ADR58 = 'docs/adr/0058-a-landing-blocks-only-on-serious-findings.md'
const ADR65 = 'docs/adr/0065-a-landing-takes-the-checkers-verdicts.md'
const text = () => readIf(CLOSE)
const OWN = () => section(text(), /^## The own branch$/)
const SEC = () => section(text(), /^### Land the own branch$/)
const STOP = () => slice(SEC(), /^#### The stop rule$/, /^\*\*Rules\.\*\*$/)
const STEP2 = () => slice(text(), /^2\. \*\*Check git state/, /^3\. /)
const STEP6 = () => lineOf(text(), /^6\. \*\*Vault tasks/)
const STEP8 = () => slice(text(), /^8\. \*\*Print the "What landed" report/, /^9\. \*\*End with the closing banner/)
const STEP9 = () => slice(text(), /^9\. \*\*End with the closing banner/, /^## Edge cases/)
const EDGES = () => section(text(), /^## Edge cases/)
const GUARD = () => section(text(), /^## Guardrails/)
const FENCE = () => fencedBlocks(SEC() ?? '').find((b) => b.some((l) => l.startsWith('# thread:land-own')))

const CALL = 'bash "$ld" --own-branch --branch "$br" ${act:+"$act"} ${rev:+--reviewed} ${rev:+"$rev"} ${budget:+--fixed-at-budget} ${note:+-F} ${note:+"$note"} -- "$top"'
const QUEUE_READS = 'land.sh reads failures from the clean round\'s `head:` (`--reviewed`), whose CI ran while the round reviewed it, and from the pushed HEAD; HEAD\'s own result for a check supersedes; the merge decision reads HEAD alone, and no checks on HEAD in a repo with CI is pending, never green'
const ADR_STOP = 'the review ledger\'s regression stop, the same check failing the same way twice after effort has risen to `max`, or a finding that needs Lachy\'s decision'
// The two routes out of a red Verify loop (loop step 7): a same-key red at max reaches the stop, and a red
// whose cause is not in <B> is an Overtime re-run on the same tree (ADR 0070 d3), never a fix commit or a hold.
const VERIFY_MAX = 'Once a key has raised effort to `max` and § The stop rule\'s `max` precondition has passed, each later red run with that key counts as a failure at `max`, so two more same-key red runs are the stop (`verify <command> failed twice at max`).'
const VERIFY_HOLD = 'A red run whose failure also happens on `origin/<default>`, or whose output shows no cause in `<B>` (a pre-existing or environment failure), gets no fix commit: it is an Overtime re-run at any round (ADR 0070 d3), in this order: the gate (#### Overtime), `record --kind verify-re-run --key \'verify <command>: <first failing line>\' --then <next|queue|budget|review:<k>>`, its plain call (its result line alone, step 2), then this step again, on the same tree.'
const STOP_VERIFY_MAX = 'A red Verify run re-runs inside its round (loop step 7), so it cannot wait for a `max` round: once its key has raised effort to `max` and the `max` precondition has passed, each later red Verify run with that key counts at `max`, and two of them are the stop.'
const DIRTY_FIX = 'commit them, ignore them (.gitignore, or .git/info/exclude for local scratch), or remove them'
const BANNERS = {
  A: '**Thread closed. Safe to end this session — nothing valuable left in conversation state.**',
  B: '**Thread closed. Safe to end this session — pushed where the landing rows say; any own-branch review ran clean here; queued PRs are not merged yet, and nothing here waits for CI.**',
  C: '**Thread closed. Safe to end this session, but work is NOT queued to land in <repo>[, <repo>…]: see its landing row.**',
  D: '**Thread closed. Safe to end this session, but the review loop stopped on <branch>[, <branch>…]: its PR stays open with the diagnosis, see its landing row.**',
}
// pos <text> <re>: the offset of the first line matching <re>, or -1.
const pos = (t, re) => { const l = lineOf(t, re); return l == null ? -1 : t.indexOf(l) }
const count = (t, s) => t.split(s).length - 1

test('§ The own branch: detection by exact name, evidence in context, report-only for another session', () => {
  const o = OWN()
  assertHas(o, '§ The own branch', [
    'ADR 0028, Decision 1', 'ADR 0026 condition 1',
    "step 2's repo-state check names, on its `on <branch>, <N> commit(s) unmerged to <default>` line",
    '- (a) this session created it', '`git checkout -b <branch>`', '`git switch -c <branch>`', '`git worktree add -b <branch>`', 'EnterWorktree',
    '- (b) this session picked up a capture, a handoff doc or a task', 'this session committed on `<branch>`',
    '- (c) the active THREAD.md, as it stood before this session\'s first write to it, names `<branch>`',
    'by its exact name',
    '**Evidence, not memory.**', 'only in a compaction summary fails',
    "Close's own close-out commit never makes a branch its own",
    'A branch matched by topic or similarity never counts',
    '`/thread:execute`', 'is never own',
    'every task branch `/thread:execute` makes is `audit-fix/<alias>`', 'an `audit-fix/…` branch is never own',
    'known by its name, never by where it is checked out', 'The checkout path decides nothing',
    'EnterWorktree also puts its worktrees under `.claude/worktrees/`, and a branch this session made there is own by route (a)',
    "Another session's branch keeps today's report-only handling",
    '`not landed: not the cwd checkout`',
  ])
  // Route (a) accepts EnterWorktree, whose worktrees live under .claude/worktrees/, so that path never rules a branch out.
  assert.ok(!(o ?? '').includes('`.claude/worktrees/` checkouts'), '§ The own branch rules out `.claude/worktrees/` checkouts, which contradicts route (a)')
  const t = text()
  const a = t.indexOf('\n## A finished task closes itself'), b = t.indexOf('\n## The own branch\n'), c = t.indexOf('\n## Memory scope discipline')
  assert.ok(a > 0 && a < b && b < c, '§ The own branch is not between § A finished task closes itself and § Memory scope discipline')
})

test('step 2 judges the own branch; step 6 never proposes it; repo-state phrases hold', () => {
  const s2 = STEP2()
  assertHas(s2, 'step 2', [
    'first gets the own-branch judgement (§ The own branch)', 'recorded for sub-step 7.9', 'runs no search',
    'it gets the same own-branch judgement',
    'check failed', 'never read as "no feature branch"', 'tracking unknown', 'command grep -rlF', 'report-only',
  ])
  assertHas(STEP6(), 'step 6', ['the own branch is never a `Merge or retire` candidate', 'Merge or retire'])
})

test('§ Land the own branch sits after § Land the close-outs and before step 8', () => {
  const t = text()
  const lc = t.indexOf('\n### Land the close-outs\n'), lo = t.indexOf('\n### Land the own branch\n')
  const s8 = t.indexOf('\n8. **Print the "What landed" report')
  assert.ok(lc > 0 && lo > lc && s8 > lo, '§ Land the own branch is not between § Land the close-outs and step 8')
})

test('§ Land the own branch exists and orders push → review → queue', () => {
  const sec = SEC()
  assert.ok(sec != null, '§ Land the own branch is missing')
  const fence = pos(sec, /^# thread:land-own/)
  const review = pos(sec, /\/fresh-review/)
  const clean = pos(sec, /^\*\*A clean round\*\*/)
  const queue = pos(sec, /act='--queue'/)
  assert.ok(fence >= 0 && review >= 0 && clean >= 0 && queue >= 0, `an anchor is missing (${fence}, ${review}, ${clean}, ${queue})`)
  assert.ok(fence < review, 'the first /fresh-review mention comes before the push snippet')
  assert.ok(review < clean, 'the clean-round definition comes before the review')
  assert.ok(clean < queue, "act='--queue' comes before the clean-round definition")
  assert.equal(count(text(), "act='--queue'"), 1, "act='--queue' must occur exactly once in close")
  assert.ok(!FENCE().join('\n').includes('--queue'), 'the snippet carries --queue')
  assert.ok(!STOP().includes('--queue'), 'the stop rule mentions --queue')
  assertHas(collapse(sec), '§ Land the own branch', [
    'the merge is queued only after a clean round', "`--reviewed` is the clean round's `head:`",
    'This is the one inline review', 'close waits for each round\'s findings',
    '`/fresh-review code <level>`', 'with no target', '`@{upstream}...HEAD`',
    'points `<B>`\'s upstream at `origin/<default>`', 'point it back at `origin/<B>`',
    'one new commit, by pathspec, never an amend',
  ])
})

test('loop steps 5 and 6: the checker\'s verdicts are taken, never graded; each fix carries its reproduction', () => {
  const sec = SEC() ?? ''
  const c = collapse(sec)
  assertHas(c, 'loop steps 5 and 6', [
    "5. **Confirm.** fresh-review's Step 3.5 dispatches its checker on the committed doc and appends the checker's `## Confirm` table to it",
    '`blocking` (reproduced, introduced or worsened by the change, and meeting a clause of fresh-review\'s blocking test, its § Rounds), `unconfirmed`, `filed` or `rejected`',
    'Close takes those verdicts and grades nothing itself (ADR 0065)',
    'a verdict close believes wrong is said in `## Known deliberate` and stands',
    'a `blocking` reproduction close believes shows intended behaviour is a decision for Lachy',
    "The task's `**Verify:**` line, when there is a task, is the checker's named test",
    'Each `blocking` finding is fixed until its reproduction passes',
    'then committed with its reproduction in one new commit',
    'each `filed` and `unconfirmed` finding goes to the landing\'s follow-up task (**Filing**)',
    "On the budget's round (its doc says `round: 3`) the fixes are committed only once their reproductions and step 7 both pass",
    "each fix commit's message ends with a `Fixes-finding: #<n>` trailer naming the blocking findings it fixes",
    "land.sh's `--fixed-at-budget` accepts a code commit after that round only when its trailer names blocking rows of that round's `## Confirm` table",
    'The doc\'s `## Disposition` is then written from the verdicts',
    "Read its `head:`, `diff_digest:`, `mode:`, `effort:`, `round:` and findings",
  ])
  for (const bad of ['**Grade.**', 'Grade every finding', 'The session grades', 'graded filed'])
    assert.ok(!c.includes(bad), `§ Land the own branch still has close grade findings: ${bad}`)
  const conf = pos(sec, /^5\. \*\*Confirm\.\*\*/), fix = pos(sec, /^6\. \*\*Fix\.\*\*/)
  assert.ok(conf >= 0 && conf < fix, 'the loop is not Confirm → Fix')
})

test('never clean: the clean-round conditions, and what can never count', () => {
  const sec = collapse(SEC() ?? '')
  assertHas(sec, 'the clean round', [
    'A round that says "nothing in scope", fails, is lost, is unconfirmed, or leaves no review doc is never a clean round and never leads to `--queue`',
    '`mode: code`', '`effort:` equal to the current level', '`head:` equal to HEAD at dispatch',
    '`diff_digest:` equal to `land: digest` and not `da39a3`', 'no blocking finding (loop step 5)',
    'a `simplify` round never counts as clean',
    'a `## Confirm` table (a doc that holds no findings has none, and needs none)', 'is unconfirmed, or leaves no review doc',
    "The budget's round (`round: 3`) with no blocking finding is clean at any count",
    'a full-cap round (one at or over its cap)',
    'every dispatch follows a plain call that printed `land: digest`',
    'The loop runs no `simplify` round: a cleanup is never blocking, so in a landing it could only be filed',
    'the whole branch, every round (ADR 0058, Decision 4)',
  ])
})

test('the tree rule: a dirty tree is never reviewed, never touched, and holds with its fix', () => {
  const sec = collapse(SEC() ?? '')
  assertHas(sec, 'the tree rule', [
    '`land: tree dirty` means no dispatch',
    'close never stages, stashes or deletes files outside `docs/reviews/`',
    `uncommitted changes outside <B>: <paths> — ${DIRTY_FIX}; ignored files never block a landing`,
    '`Needs your call: <B> PR <url> — uncommitted changes outside <B>: <paths>`',
    'the files are left untouched',
  ])
})

test('the review docs: consumed, deleted in one docs/reviews/-only commit before --queue or --hold', () => {
  const sec = SEC() ?? ''
  const c = collapse(sec)
  assertHas(c, 'the review docs', [
    'marked `status: consumed` in a `docs/reviews/`-only commit',
    'every doc this loop wrote is deleted in one `docs/reviews/`-only commit before `--queue` or `--hold`',
    'The ledger still reads deleted docs from git history',
    "stands in for fresh-review's close-out-commit deletion, because 7.2 runs before the loop",
    'A session ended mid-loop leaves its docs pending on `<B>`',
    '`--queue` and `--hold` record every review doc on `<B>` in the Run record at the end of the call, whatever its result',
    '`land: recorded review rounds`, `land: review rounds not all recorded (…)`, `land: review rounds: none on <B>` or `land: review rounds not recorded (…)`',
    "A loop that ends on a later plain call's `stuck:` or `not landed:`, or a session that ends mid-loop, has only fresh-review's own arrival and consume emits until the next `--queue` or `--hold` on `<B>`.",
  ])
  // p34-5 F4: the sweep runs only on --queue and --hold, so no landing is promised a full record
  for (const bad of ['never ends unrecorded', 'cannot end unrecorded']) assert.ok(!text().includes(bad), `close says "${bad}"`)
  const del = pos(sec, /every doc this loop wrote is deleted in one/)
  assert.ok(del >= 0 && del < pos(sec, /act='--queue'/), "the deletion rule does not come before act='--queue'")
})

test('what --queue reads: one snapshot of the reviewed commit and HEAD, never green on no checks', () => {
  const c = collapse(SEC() ?? '')
  assertHas(c, 'what --queue reads', [
    QUEUE_READS,
    'no checks on HEAD in a repo with CI is pending, never green',
    "land.sh reads one snapshot and never polls; close's only waits are the H wait and an Overtime re-run's wait, each bounded (**Waits**)",
    'A `ci failed` with no cause in `<B>` is an Overtime re-run (#### Overtime), which runs the check again on the same tree.',
    'every commit after it touches `docs/reviews/` only',
    "after the budget's fixes it does not, so under `--fixed-at-budget` HEAD's run of a check still pending also supersedes the reviewed commit's failure of it, and a check HEAD never re-runs keeps that failure",
  ])
})

test('the loop re-runs Verify after fixes, before the next dispatch; ci failed goes through it to the next round', () => {
  const sec = SEC() ?? ''
  const c = collapse(sec)
  assertHas(c, 'loop step 7', [
    "7. **Verify.** After the round's fix commits and before the next dispatch, re-run the task's `**Verify:**` line",
    "the repo's own test command",
    'Every commit outside `docs/reviews/` since the last green run needs it, a `ci failed` fix included, and so do the session\'s own commits before the first `--queue` (**Queue**)',
    'A red run is handled like `ci failed`: count its key (§ The stop rule), fix the cause in a new commit, and run this step again, until it is green or § The stop rule stops the loop.',
    VERIFY_MAX, VERIFY_HOLD,
    'Only a green run goes on to step 8.',
    'in a repo with no CI, `--queue` merges on no checks',
    "8. **Next.** After a green step 7 the next round runs, from step 1, unless the round just fixed was the budget's",
    "fresh-review dispatches no fourth but an Overtime round (its Step 2, check 3), so those fixes go to the queue step with `budget='1'` (**Queue**), its H wait included",
    'the root fix turns every earlier reproduction green',
    "then loop steps 7 and 8 (Verify, Next), as after any round's fixes, which lead to the next round.",
    // ADR 0070: past the budget a CI fix is an Overtime run, its review round inside it
    "Past the budget it is an Overtime fix, in this order: the gate; `record --kind fix`; its plain call (its result line alone); the fix commit; loop step 7; then the fix's review round, which takes no gate and no record of its own",
  ])
  for (const bad of ['a `ci failed` there is a decision for Lachy', 'it is a decision for Lachy, `--hold` with the diagnosis'])
    assert.ok(!c.includes(bad), `§ Land the own branch still holds a past-budget CI or no-cause Verify run for Lachy: ${bad}`)
  const fix = pos(sec, /^6\. \*\*Fix\.\*\*/), ver = pos(sec, /^7\. \*\*Verify\.\*\*/), nxt = pos(sec, /^8\. \*\*Next\.\*\*/)
  assert.ok(fix >= 0 && fix < ver && ver < nxt, 'the loop is not Fix → Verify → Next')
  // ADR 0065: the ledger is fresh-review's churn report, never a loop step or a hold.
  for (const bad of ['**Ledger.**', 'review ledger failed', 'a ledger failure', 'exit 0 or 1 is the next round'])
    assert.ok(!c.includes(bad), `§ Land the own branch still runs the ledger: ${bad}`)
  assert.ok(!c.includes('Then the next round, from step 1'), 'ci failed skips the Verify and Ledger steps')
  // A red Verify re-runs inside its round, so "run this step again" must always carry its route to the stop.
  const step7 = collapse(lineOf(sec, /^7\. \*\*Verify\.\*\*/) ?? '')
  const again = step7.split('run this step again').length - 1
  const routed = step7.split('run this step again, until it is green or § The stop rule stops the loop').length - 1
  assert.ok(again >= 1 && again === routed, 'step 7 says "run this step again" with no route to the stop')
  // The first --queue needs a green Verify run over the session's own commits, even after a clean first round.
  assertHas(c, 'the queue step', [
    'When a commit outside `docs/reviews/` has had no green Verify run yet (a clean first round leaves the session\'s own commits unrun), run loop step 7 first',
    'its fix commits then through step 8 to the next round, never to `--queue`; a red run with no cause in `<B>` there is a `verify-re-run` with `--then queue`, and with the budget spent a red run with its cause in `<B>` is a fix past the budget',
    "plus `budget='1'` once the landing's three rounds are spent (§ The stop rule, **Budget**)",
    "Every queue once the landing's three rounds are spent sets `budget='1'`, fixes or none",
    "the merge is queued only after a clean round or the budget's fixes",
  ])
  const qv = pos(sec, /^\*\*Queue\.\*\*/)
  assert.ok(qv >= 0 && qv === pos(sec, /run loop step 7 first/), 'the queue-time Verify is not in the Queue paragraph')
})

test('#### The stop rule: three rounds, fix until green at the budget, keys, infra, max, and the hold', () => {
  const stop = STOP()
  const c = collapse(stop ?? '')
  assertHas(c, '#### The stop rule', [
    'It stops only on a decision for Lachy or a take-out (#### Overtime)',
    'The loop has a budget of three code rounds, then up to `overtime_runs` Overtime runs (ADR 0070), and a blocking finding still open on the third is fixed until its reproduction passes, with no further review (ADR 0065',
    'it supersedes the four-round budget and the ledger stop of ADR 0058, Decision 4',
    'The key is the `ci failed:` line without its URL: check name, conclusion and title.',
    'Only `failure` conclusions reach the key: `cancelled`, `timed_out`, `startup_failure`, `action_required`, `stale` and a status `error` are infrastructure, which never count and never raise effort.',
    'The second failure with one key raises effort to `max`, and effort never lowers.',
    'Two failures with one key, both counted at `max`, are a take-out at once',
    'Re-runs are exempt: a failure with no cause in `<B>` counts no key',
    'A `ci failed` counts at `max` only on a round that really ran at `max`, and failures from rounds below `max` never count towards it.',
    STOP_VERIFY_MAX,
    'Before a `max` dispatch, and when a red Verify run raises effort to `max`, run `printenv CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`.',
    '**A decision for Lachy.** A blocking finding whose fix needs a product or design call or an ADR change, or whose reproduction close believes shows intended behaviour (a non-blocking one is filed, its question with it); a blocking finding whose fix lies outside the task (work outside `<B>`), which neither widens `<B>` nor waits for the budget; `max unavailable`; a dirty tree; `allowance unresolved`',
    // p34-5 F1: a stop after a confirmed round leaves that round dispositioned and consumed, so its open findings are recorded
    "A stop after a confirmed round (a take-out, or a decision for Lachy) first writes that round's `## Disposition`, its unfixed blocking findings under `Blocking, open:` and the rest from the verdicts, and consumes its doc `held` (`landing-loop.py consume --outcome held`, a `docs/reviews/`-only commit), before the deletion commit and `--hold`.",
    // ADR 0065: the budget is the landing's, numbered in fresh-review's `round:` and read back from the landing's own
    // docs, so a resumed loop never starts again at round 1 and a dev-time chain never spends it
    "**Counting.** The three are the landing's code rounds, numbered in the `round:` each doc carries",
    "The landing's chain is its own: its first round names no round before, so its doc says `round: 1`",
    'whatever a dev-time `/fresh-review` chain on `<B>` reached',
    // p39-13: the count is read from `Landing-round:` trailers, from the landing's `open` marker on
    'Close reads the count with `landing-loop.py count`, from the `Landing-round:` trailers its consumes write, never from dates',
    '`landing-loop.py open --pr <url>` marks the landing with a `Landing-round: 0 open <createdAt>` trailer that names its PR\'s createdAt',
    'The count carries across a hold: a resumed loop whose landing has had its three rounds dispatches none but an Overtime review round.',
    "**Budget.** The round whose doc says `round: 3` is the budget's last; only an Overtime review round follows it",
    "the loop queues with `budget='1'`: land.sh's `--fixed-at-budget` accepts the code commits after the reviewed `head:` only when each adds or modifies a path and carries a `Fixes-finding:` trailer naming blocking rows of that round's `## Confirm` table",
    'A hold after a confirmed round leaves that round\'s unfixed reproductions uncommitted in the tree, for the resumed loop (§ Edge cases).',
    'A fix that cannot be made to pass becomes Overtime fix attempts (record `fix-attempt`), one per run, and with them spent the landing is taken out at stage `serious finding open after <N> rounds`',
    'with its reproduction and what was tried',
    'Rounds after a `ci failed` count towards the three, and a re-run makes no round.',
    '**Unconfirmed.** A round whose checker was lost twice (fresh-review Step 3.5) is unconfirmed',
    'its findings are filed under `Unchecked:` and its doc is consumed `next`',
    'A `ci failed` belongs to the round whose clean `head:` it read, and a red Verify run to the round whose fixes it ran.',
    'A check with no title prints `(failure)`, so its key is the name and conclusion alone.',
    'A red Verify run (loop step 7) counts the same way, keyed `verify <command>: <first failing test or error line>`.',
    'A round counts as `max` only when its doc says `effort: max` and the wrapper reports a finder fan-out.',
    '`printenv CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`',
    /`max unavailable`[^.]*is a decision for Lachy: `--hold`/,
    "Every stop calls `--hold` with the diagnosis before step 8's report and the banner",
    'leaves the PR open with auto-merge off',
    'A stop never calls the question tool: the question goes on a `Needs your call:` row',
    'xhigh floor', 'Opus lock',
    'the diagnosis as its comment',
  ])
  // ADR 0065 retired close's own round count and the ledger hold.
  for (const bad of ['four code rounds', 'from the fourth on', 'review-ledger.py` exit', 'a ledger failure', 'is the same chain', '`gh pr view', '--since', 'the hold names the round'])
    assert.ok(!c.includes(bad), `#### The stop rule still has: ${bad}`)
  assert.ok(!collapse(text()).includes('budget of four code rounds'), 'close still has a budget of four code rounds')
  const adr = collapse(readIf(ADR) ?? '')
  assert.ok(adr.includes(ADR_STOP), 'the ADR 0028 § 3 wording has changed')
  assert.ok(adr.includes('Amended 2026-10-27 by ADR 0058'), 'ADR 0028 does not point at its ADR 0058 amendment')
  const adr58 = collapse(readIf(ADR58) ?? '')
  for (const s of ['A budget of four code rounds', "The ledger's regression stop no longer ends a landing", 'A clean round is a code round with no blocking finding'])
    assert.ok(adr58.includes(s), `ADR 0058 lacks: ${s}`)
  assert.ok(adr58.includes('Superseded in part by ADR 0065'), 'ADR 0058 does not point at ADR 0065')
  const adr65 = collapse(readIf(ADR65) ?? '')
  for (const s of ['Status: accepted', 'three code rounds', "The landing's chain is its own", '`Fixes-finding: #<n>`', 'fixed until its reproduction passes', '`--fixed-at-budget`',
                   'The session grades nothing', '`max_review_rounds`', 'a separate loop'])
    assert.ok(adr65.includes(s), `ADR 0065 lacks: ${s}`)
})

test('mid-loop auto-merge is off, and every CI wait is bounded', () => {
  const sec = SEC() ?? ''
  const c = collapse(sec)
  assertHas(c, '§ Land the own branch', [
    'every call but `--queue` switches it off',
    "A PR left behind master after close ends is the landing carrier's",
    "a real CI failure is the next close's",
    "It never waits for the merge, and waits on CI only in the loop's bounded waits (**Waits**).",
    // the Waits paragraph: each wait is one Bash call that its bound always ends inside
    'Each `landing-loop.py wait …` is its own Bash tool call, with timeout 600000 (on Codex, a 600 s shell timeout), and nothing else goes in that call',
    'its `--bound` stays at 540, never above 560',
    '`open`, `count`, `consume`, `sweep`, `record`, `takeout` and `rerun` are short plain calls',
  ])
  for (const bad of ['--watch', 'sleep', 'gh pr checks']) assert.ok(!sec.includes(bad), `§ Land the own branch holds ${bad}`)
  // (l) the one bounded watcher stands in for gh's own watchers, which close never names
  for (const bad of ['--watch', 'gh pr checks', 'gh run watch']) assert.ok(!text().includes(bad), `close holds ${bad}`)
  assertHas(c, 'the read-only CI log', ['`gh run view <run id> --log-failed`'])
})

test('the # thread:land-own fence: one land.sh call, last, and no push, gh, force or positional', () => {
  const fence = FENCE()
  assert.ok(fence, 'no # thread:land-own fence in § Land the own branch')
  assert.equal(fence.filter((l) => l.startsWith('bash "$ld"')).length, 1, 'exactly one bash "$ld" line')
  assert.equal(fence.at(-2), CALL)
  assert.equal(fence.at(-1), '# end thread:land-own')
  assert.ok(fence.includes("top='<top>' br='<branch>' act='' rev='' budget='' note=''"), 'the placeholders line has changed')
  assert.ok(!fence.join('\n').includes('slug'), 'the own snippet carries a slug land.sh does not read')
  assertHas(collapse(SEC() ?? ''), '§ Land the own branch', ['land.sh reads the GitHub slug from `origin` itself, so there is no `slug` to fill'])
  assert.ok(fence.join('\n').includes("<<'DIAG'"), 'the diagnosis is not a quoted heredoc')
  const body = fence.join('\n')
  for (const bad of ['git push', '--force', '-f ', '-f"', '-f\'']) assert.ok(!body.includes(bad), `the fence holds ${bad}`)
  assert.ok(!/(^|[^\w-])gh\b/.test(body), 'the fence calls gh')
  assert.ok(!/\$\{?[0-9]/.test(body), 'the fence holds a positional parameter')
})

test('step 8: the own-branch rows, verbatim', () => {
  assert.ok(!(STEP8() ?? '').includes('the held row carries the same size'), 'step 8 still points the held row at the clean round\'s size')
  assertHas(STEP8(), 'step 8', [
    '`landing <top> <branch>: <result line> · review: <N> round(s) at <level>, clean · <L> lines/<F> files[ · filed: [[<task>]] (<M>)][ · ci: <K> red run(s) fixed]`',
    "and the same with `fixed at the budget` in place of `clean` after the budget's fixes",
    '`landing <top> <branch>: held <url> · review: <N> round(s) at <level>, stopped (<stop>)[ · <L> lines/<F> files][ · filed: [[<task>]] (<M>)]`',
    "its size taken the same way at the last reviewed round's `head:`, and omitted when no round was reviewed (a dirty-tree stop)",
    '`serious finding open after <N> rounds`', '`ci <name> (failure: <title>) failed twice at max`', '`needs your call`', '`max unavailable`',
    // ADR 0070: a take-out's row, and the row of a re-run wait that ended without --queue
    '`landing <top> <branch>: held <url> · review: <N> round(s) at <level>, taken out after <k> Overtime run(s) (<stage>)[ · <L> lines/<F> files][ · filed: [[<task>]] (<M>)]`',
    '`no run to make: <check>`', '`Overtime spent (<kind>)`',
    '`landing <top> <branch>: not queued: <check> still running <url> · review: <N> round(s) at <level>, unfinished`, or `checks unreadable` in place of `<check> still running`',
    '`uncommitted changes outside <branch>`',
    '`Needs your call: <branch> PR <url> — <finding or precondition>`',
    '`landing <top> <branch>: <not landed:|landed|stuck:> …` when the first call ends 7.9 before any review, with no review suffix',
    "` · rides <B>'s PR`",
    '`ci failed:` is never a final row',
    "`Repo state: <line> — own branch, see its landing row (7.9)` for an own branch (§ The own branch), whatever 7.9's outcome",
    '`verify <command> failed twice at max`',
  ])
})

test('step 9: four banners byte for byte, chosen C, D, B, A, after the loop and every wait', () => {
  const s = STEP9()
  assertHas(s, 'step 9', [
    ...Object.values(BANNERS), 'C beats D, D beats B, and B beats A',
    "The banner is printed only after § Land the own branch's loop ends", 'it is printed after every wait has ended; nothing waits for the merge',
    '**(C)** Any landing row is `stuck:` or `not queued:`',
    'Any landing row is `held`, and none is stuck', 'and none is held or stuck', 'and none is held (no landing call',
  ])
  const at = (k) => s.indexOf(BANNERS[k])
  assert.ok(at('A') < at('B') && at('B') < at('C') && at('C') < at('D'), 'banners out of order')
})

test('placement, guardrails, edges and the Auto-execute line', () => {
  const t = text()
  const s78 = t.indexOf('\n   8. **Auto-commit vault repo**'), s79 = t.indexOf('\n   9. **Land the own branch**')
  assert.ok(s78 > 0 && s79 > s78, 'sub-step 7.9 does not follow 7.8')
  assertHas(lineOf(t, /^ {3}9\. \*\*Land the own branch\*\*/), 'sub-step 7.9', ['§ Land the own branch', 'Skipped under `/thread:open save`', "before step 8's report"])
  assertHas(GUARD(), '§ Guardrails', [
    'The one exception is the own branch (§ The own branch), also through land.sh: it pushes without force, moves `<B>` only forward, makes every fix a new commit, never deletes `<B>`, and never touches uncommitted files outside `docs/reviews/`.',
    'never force-pushes, rewrites a local merge, deletes a branch, or fetches into or moves a branch other than the default',
  ])
  assertHas(EDGES(), '§ Edge cases', [
    '`git branch --set-upstream-to origin/<B> <B>`', '**A session ended mid-loop',
    "§ The stop rule's **Counting**",
    '**A held landing resumed at the budget**', "and **Queue** with `budget='1'`",
    'commits the fix with its reproduction before its first plain call, so the tree is clean',
    '**A held landing resumed before the budget**', 'or removes it when Lachy\'s call drops the finding, before its first plain call',
    'the close-out landing pushes nothing', 'never fetched into or fast-forwarded',
    "When that branch is the own branch, § Land the own branch pushes it, the close-out commit included",
    '**A dirty tree on the own branch**', '**A `ci failed` with no cause in `<B>`**', '`not landed: not the cwd checkout`',
    "`not landed: PR <url> belongs to <login>`", 'closed unmerged is `stuck:`',
    'its condition 2 fails at step 4',
  ])
  const desc = lineOf(t, 'description:')
  assertHas(desc, 'the description', ["lands the session''s own branch: `/fresh-review` inline, fixes, merge queued only after a clean round (§ Land the own branch)",
    'it files follow-up tasks undated without asking (ADR 0077)'])
  assert.ok(!desc.includes('vault tasks are the only proposal'), 'the description says vault tasks are the only proposal')
  assertHas(lineOf(t, '- **Auto-execute, no asking**'), 'the Auto-execute line', [
    "lands the session's own branch: `/fresh-review` inline, fixes, merge queued only after a clean round", 'step 7.1',
    "the landing's follow-up task for its filed findings (**Filing**, ADR 0058)",
  ])
  assertHas(collapse(slice(t, /^## Why this exists/, /^## /) ?? ''), '§ Why this exists', ['land its close-out and its own branch'])
})

test('ADR 0028 Consequences: the upstream side effect and its restore command', () => {
  const cons = collapse(section(readIf(ADR), /^## Consequences/) ?? '')
  assertHas(cons, 'ADR 0028 § Consequences', [
    "points `<B>`'s upstream at `origin/<default>`", 'restores `origin/<B>` when it queues or holds',
    '`git branch --set-upstream-to origin/<B> <B>`',
  ])
})

// ---- ADR 0070's Overtime, built in close (p39-13) ----------------------------------------------------------------------
// landing-loop.py keeps the landing's count in git; these pin the prose that drives it. (n) is the push → review → queue
// test's two assertions: `act='--queue'` once in close, and none in the stop rule.
const OT = () => slice(SEC(), /^#### Overtime$/, /^8\. \*\*Print the "What landed" report/)
const ROW = (r) => lineOf(OT(), new RegExp(`^  - \\*\\*${r}\\. `)) ?? ''
const QUEUE = () => lineOf(SEC(), /^\*\*Queue\.\*\*/) ?? ''
const CI_ROUTE = () => lineOf(SEC(), /^- `ci failed: <name> \(failure: <title>\) <url>` goes back into the loop/) ?? ''
const ordered = (t, parts, name) => {
  const at = parts.map((p) => t.indexOf(p))
  assert.ok(at.every((i, k) => i >= 0 && (k === 0 || i > at[k - 1])), `${name} is not in order: ${parts.map((p, k) => `${p}@${at[k]}`).join(', ')}`)
}

test('the review docs: each round consumed once, by landing-loop.py, at five points; records are .txt (a)', () => {
  assertHas(collapse(SEC() ?? ''), 'the review docs', [
    "Every round's doc is consumed exactly once, by `landing-loop.py consume`, whose commit carries its `Landing-round:` trailer, at one of five points: loop step 6; **Queue**'s clean round (`queue`); a stop's or a take-out's Disposition (`held`); an unconfirmed round (`next`); a `lost: 2` round (`next`).",
    'by `landing-loop.py sweep`',
    'Overtime and take-out records are `.txt`, force-added, and deleted in the push that carries them (ADR 0070 d2)',
    'Counting survives the deletion too, because the trailers and the records live in history.',
    '`--outcome queue` on the budget\'s round and on every Overtime review round',
  ])
})

test('Queue runs in order, reads a done consume and sweep as done, and waits on H after fixes past R (d)', () => {
  const q = collapse(QUEUE())
  // a clean round is consumed `queue`, so a session that ends before --queue resumes by R7, never into another round
  assertHas(q, '**Queue.**', ['consume its doc, `landing-loop.py consume --doc <doc> --outcome queue`', '`consume: already consumed` reads as done', '`sweep: nothing to delete` reads as done',
    'the H wait: its plain call (its result line alone), then `wait --reviewed <R>` with no `--check`', 'whatever the wait printed',
    'every other route says **Queue**'])
  ordered(q, ['consume its doc', 'run loop step 7 first', 'Then `sweep`', 'the H wait', "act='--queue'"], '**Queue.**')
})

test('Overtime: the gate, its kinds, its review rounds and which k each spends (k, m)', () => {
  const ot = collapse(OT() ?? '')
  assertHas(ot, '#### Overtime', [
    'when they are equal (`overtime_runs = 0` included), the stop is a take-out at once', 'a `record: above the allowance` refusal reads the same way',
    '`re-run`', '`verify-re-run`', '`fix`', '`fix-attempt`', '`review`',
    'Each Overtime review round runs from loop step 1: a plain call, step 2\'s tree check, then step 3 dispatches `/fresh-review code <level> --overtime <k>`.',
    'A standalone review run is its own Overtime run: the gate, then `record --kind review`, whose push is its loop step 1',
    'The review round of a fix takes no gate and no record of its own',
  ])
  for (const [name, line] of [['Queue\'s past-budget route', CI_ROUTE()], ['R4', ROW('R4')], ['R2', ROW('R2')]])
    assert.ok(line.includes('takes no gate and no record of its own'), `${name} spends a second Overtime run on a fix's review round`)
  assertHas(lineOf(SEC(), /^\*\*A clean round\*\*/), '§ A clean round', ['An Overtime review round (`round:` 4 or more, with `overtime:`) with no blocking finding is clean at any count'])
})

test('the re-run sequence keeps ADR 0070\'s order, and Verify re-runs on the same tree (e, h)', () => {
  const rr = lineOf(OT(), /^- \*\*The re-run sequence\*\*/) ?? ''
  ordered(rr, ['the gate, then `record --kind re-run', '`rerun --reviewed <R>`', '`wait --reviewed <R> --check <name>`', 'on `wait: done`', 'on `wait: cut`', '`rerun: cannot <name>` is a take-out at once'], 'the re-run sequence')
  assertHas(rr, 'the re-run sequence', ['every `pending` among the `check` lines is H\'s and R\'s newest run is no failure', 'with auto-merge left off',
    '`wait: unreadable` gives the not-queued row `checks unreadable`'])
  const step7 = lineOf(SEC(), /^7\. \*\*Verify\.\*\*/) ?? ''
  assertHas(step7, 'loop step 7', ["`record --kind verify-re-run --key 'verify <command>: <first failing line>' --then <next|queue|budget|review:<k>>`", 'then this step again, on the same tree', 'It is never a decision for Lachy.'])
  assertHas(ROW('R2'), 'R2', ['loop step 7 again, on the same tree', '`next`, step 8', '`queue`, **Queue**',
    "`budget`, `pending:`'s fixes are committed with their trailers, its doc is consumed `queue`, then **Queue** with `budget='1'`",
    '`review:<k>`, the fix\'s review round'])
  assertHas(lineOf(SEC(), /^2\. \*\*Tree check\.\*\*/), 'loop step 2', ["A plain call's tree line is read only when a dispatch follows it, and by **Resume**'s R5",
    'So a record push whose tree line says `land: tree dirty` (its fixes wait uncommitted) is never read as the dirty-tree hold.'])
})

test('a take-out: its order, banner (D) with nothing asked, and a resumed take-out held again (b, g)', () => {
  const to = lineOf(OT(), /^- \*\*Take-out\.\*\*/) ?? ''
  ordered(to, ['`takeout --stage <stage> --why <first line>`', 'consume `held` on `pending:`\'s doc', '`sweep`', "the snippet with `act='--hold'`", 'the evidence line', 'the take-out row (step 8)'], 'the take-out')
  assertHas(to, 'the take-out', ['`Taken out (ADR 0070 d5) after <k> Overtime run(s): <stage>. <last diagnosis>`',
    'with no `Needs your call:` row and no question line, then banner (D)'])
  assertHas(ROW('R1'), 'R1', ["it always runs the snippet with `act='--hold'`", "Re-opening it is Lachy's call."])
})

test('A decision for Lachy keeps only what no agent can decide; a record no rule routes holds (f, i)', () => {
  const d = lineOf(STOP(), /^- \*\*A decision for Lachy\.\*\*/) ?? ''
  for (const bad of ['unconfirmed round', 'once the budget is spent', 'shows no cause']) assert.ok(!d.includes(bad), `A decision for Lachy still holds ${bad}`)
  assertHas(d, 'A decision for Lachy', ['the landing record unreadable', 'Each spends nothing (ADR 0070 d4).'])
  assertHas(collapse(lineOf(OT(), /^- \*\*Refusals\.\*\*/) ?? ''), 'Refusals', [
    '`open` or `count` exit 3, or a `consume`, `record` or `takeout` refusal no rule here routes, is a hold: its diagnosis is `landing record unreadable: <line>`, it gets a `Needs your call:` row, and the round\'s doc is left as it is.',
    '`consume: lost round` is routed: it keeps its re-dispatch (R5).'])
})

test('Resume runs always after open and count, and its rows read only count\'s lines (c, j)', () => {
  assertHas(lineOf(SEC(), /^1\. \*\*Push\.\*\*/), 'loop step 1', ['`landing-loop.py open', 'whose printed `since:` is the `--since` of every later landing-loop.py call',
    "step 1's plain call runs again, which pushes the marker", 'and then the **Resume** table, always', "R10 is a fresh landing's row", 'No dispatch comes before it.'])
  assert.ok(!(SEC() ?? '').includes('go to **Resume** when'), 'Resume runs only on a condition')
  assertHas(ROW('R5'), 'R5', ['the plain call before **Resume**'])
  assertHas(ROW('R6'), 'R6', ['`wait` with each `last-check:` name and no new record'])
  assertHas(ROW('R10'), 'R10', ['`last: none` or `last: round 0 open`', 'round 1'])
  assertHas(lineOf(STOP(), /^- \*\*Counting\.\*\*/), 'Counting', ['`Own-branch landing for`', '`2027-01-01T00:00:00Z`'])
  assert.ok((readIf(ADR65) ?? '').includes('2027-01-01T00:00:00Z'), 'ADR 0065 lacks the legacy reading\'s bound')
})

test('R5 resumes a pending round: its checker dispatched once by close, its dirty tree never the hold (o)', () => {
  const r5 = ROW('R5')
  assertHas(r5, 'R5', ['close dispatches the checker itself, once', 'checker-prompt.md', '{SCOPE_PATHS}', "':!docs/reviews'",
    "The ended session's checker counts as the first loss", 'unconfirmed', '`land: tree dirty', 'never the dirty-tree hold', 'a dirty tree does not stop it'])
  ordered(r5, ['from loop step 4', 'close dispatches the checker itself'], 'R5')
  assert.ok(!r5.includes('re-dispatch the checker'), 'R5 re-dispatches a lost checker')
  assertHas(lineOf(SEC(), /^5\. \*\*Confirm\.\*\*/), 'loop step 5', ["**Resume**'s R5 does, once", 'An unconfirmed round never holds.'])
})

// ---- A decision record's single round (ADR 0065 d9, p66-3) ------------------------------------------------------------
// land.sh holds the path test and tests/land.test.sh case 82 runs close's command for it; these pin the prose around it.
test('a decision record\'s round: one round, read as the budget\'s while land.sh\'s path test holds', () => {
  const rule = lineOf(STOP(), /^- \*\*A decision record's round\.\*\*/)
  assertHas(rule, "A decision record's round", [
    'whatever its `round:`', 'close asks it and never judges a path itself',
    'Only the one line `decision-record` qualifies the round; any other output, or none, leaves it an ordinary round, read by its `round:`.',
    // recorded `next`, a resume would reach Queue with the corrections still uncommitted, and land.sh queues that
    'in loop steps 6, 7 (a Verify re-run over its uncommitted corrections is recorded `--then budget`, never `next`) and 8,',
    "**Resume**'s R2 (that record's `budget` route), R6, R7 and R9",
    // a CI fix on such a branch is no correction, and fresh-review refuses an Overtime round before round 3
    'So an unconfirmed one is followed by the next round, and so is a `ci failed`, or a red Verify run once the corrections are committed, with its cause in `<B>`: that fix is no correction, and never an Overtime review round',
    // a committed reproduction file would fail the path test and end the landing stuck (land.test.sh case 82 b1)
    'One the checker wrote as a file is never committed',
    // the exception to the bullet below it, both halves
    'Correcting a claim the code contradicts is not the ADR change **A decision for Lachy** holds on',
    'a fix that changes what the record decides is, and still goes to Lachy',
  ])
  assert.equal(count(text(), '--decision-record --'), 1, "close's command for the path test must occur exactly once")
  assertHas(lineOf(SEC(), /^4\. \*\*Read the doc\.\*\*/), 'loop step 4', ['A doc that also says `chain: decision-record` is put to the path test now'])
  assertHas(lineOf(SEC(), /^6\. \*\*Fix\.\*\*/), 'loop step 6', [
    "On a decision record's round that qualifies, this step runs as on the budget's round: the corrections are committed only once their reproductions and step 7 both pass, each with its `Fixes-finding:` trailer and no reproduction file, and the doc is consumed `--outcome queue`, never `next`",
    'When the path test no longer passes just before the consume, the outcome is `next`.'])
  assertHas(lineOf(SEC(), /^7\. \*\*Verify\.\*\*/), 'loop step 7', ["`budget` (the uncommitted fixes of the budget's, a qualifying decision record's or an Overtime round, then committed)"])
  // the `ci failed` route and R7 reach step 8 for the next round, and land.sh takes no CI fix as a correction
  assertHas(lineOf(SEC(), /^8\. \*\*Next\.\*\*/), 'loop step 8', [
    "A decision record's round that qualifies ends here as the budget's does: its corrections go to **Queue** with `budget='1'`, and no next round runs. That holds for its corrections alone: a `ci failed` fix, or a Verify fix made with no correction left uncommitted, still goes to the next round, from step 1 (§ The stop rule, **A decision record's round**)."])
  assertHas(lineOf(SEC(), /^\*\*A clean round\*\*/), '§ A clean round', ["A decision record's round that qualifies, with no blocking finding, is clean at any count, as the budget's round is."])
  assertHas(QUEUE(), '**Queue.**', ["Every queue after a decision record's round that qualifies sets `budget='1'` too, corrections or none, with `--reviewed` at that round's `head:`."])
  // land.sh reads no open finding, so R9 must never reach Queue with the claim still wrong
  assertHas(lineOf(OT(), /^- \*\*Resume\.\*\*/), 'the Resume lead line', [
    "After a decision record's round that qualifies (the mark read in `before:`'s doc), R6 and R7 go to **Queue** with `budget='1'` while M is 0, and read as before the budget once M is above 0.",
    "R9 never goes straight to **Queue**, since its finding is still uncorrected: it takes § Edge cases' **A held landing resumed at the budget**."])
  assertHas(lineOf(EDGES(), /^- \*\*A held landing resumed at the budget\*\*/), 'A held landing resumed at the budget', [
    "A held decision record's round resumes here too, whatever its `round:`, while `<B>` still passes the path test: the claim is corrected until its reproduction passes and loop step 7 is green, the correction is committed with its `Fixes-finding:` trailer and no reproduction file, then the plain call, then **Queue** with `budget='1'`."])
  const d9 = lineOf(readIf(ADR65), /^9\. /)
  assertHas(d9, 'ADR 0065 d9', ['`chain: decision-record`', '`--no-renames`'])
})
