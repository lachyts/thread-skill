// The lead's Run record calls (p15-2, ADR 0032). Every Slot and lane transition is recorded by the verb that
// makes it (reconcile-rollout.py, git-env-canary.py); the lead adds only the transitions that live in its own
// state, through four thin verbs. Pins the prose an LLM lead follows in skills/execute/SKILL.md § 4.5 *Run
// record*: each call and form, the end-before-launch and end-before-set-aside order, best-effort; that each new
// verb is documented in reconcile-rollout.py's docstring and wired in main(); and run_record.py's pairing rules,
// which every reader of the record (a Reflection, the record suite's checker) relies on. The behaviour is pinned by
// skills/execute/tests/reconcile-rollout-record.test.sh. p29-10 (ADR 0051) adds the lead's loop entry (record-entry,
// § 2's first write and the heartbeat's clause (2b)) and the verify lines' --rollout and --slug; its behaviour is
// skills/execute/tests/reconcile-rollout-stops.test.sh's. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, read, section } from '../lib/contract-text.mjs'

const skill = read('skills/execute/SKILL.md')
const rrs = read('skills/execute/scripts/reconcile-rollout.py')
const writer = read('skills/_shared/scripts/run_record.py')

// The bold-labelled paragraph `label` inside § 4.5: from its label line to the next bold label at column 0.
function labelled(text, label) {
  const lines = (section(text, /^### 4\.5\. /) ?? '').split('\n')
  const i = lines.findIndex((l) => l.startsWith(`**${label}`))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^\*\*[A-Z`]/.test(l))
  return collapse(lines.slice(i, j < 0 ? undefined : j).join('\n'))
}
// One numbered sub-step of § 4.5's loop (step 1's list): the line that starts `   <prefix>`, collapsed.
function loopStep(text, prefix) {
  const line = (section(text, /^### 4\.5\. /) ?? '').split('\n').find((l) => l.startsWith(`   ${prefix}`))
  return collapse(line ?? '')
}
const before = (hay, a, b) => hay.indexOf(a) >= 0 && hay.indexOf(b) >= 0 && hay.indexOf(a) < hay.indexOf(b)

// Every rule in one place, returning named failures, so the real text and the controls run through the same code.
function checkRunRecord(md) {
  const p = labelled(md, 'Run record.')
  const bad = []
  const need = (name, ok) => { if (!ok) bad.push(name) }
  need('paragraph', p.length > 0)
  need('names the record', p.includes('run_record.py') && p.includes('ADR 0032'))
  need('verbs record their own', /record their own transitions/.test(p) && /never writes an event by hand/.test(p))
  need('best-effort', p.includes('|| true') && /never route on its exit/.test(p))
  need('bind-run after every launch', p.includes('`bind-run` right after every Workflow launch returns its runId, as the command printed for that launch'))
  // p83-2 (ADR 0085 d7): each launch's bind-run is printed whole, by one of three printers; no template stays to type.
  need('bind-run sources', p.includes("is `mark-started`'s `<slug>: bind-run …` line") &&
    p.includes('is the `bindRun` that `lead-integrate.py call` prints beside its `args`') &&
    p.includes("A resume's is `mark-started --start resume`'s line") && p.includes('the `<slug>: bind-run on a resume …` line'))
  need('no bind-run template', !/bind-run --|--resumed-from/.test(md))
  need('journal dir source', p.includes('CLAUDE_CODE_SESSION_ID') && p.includes('--journal-dir <abs>'))
  need('journal dir is workflows/, never the Transcript dir', p.includes("`--journal-dir <abs>`: the session's `workflows/` dir, "
    + "never the Workflow tool's printed Transcript dir (`<session>/subagents/workflows/<runId>`), which `bind-run` refuses"))
  need('restart routing first', /\*Restart routing\* is resolved first/.test(p) && p.includes('`--start resume`') && p.includes('`--start revise`'))
  need('step 1.2 revise', /step 1\.2's seeded revise passes `--start revise`/.test(p))
  need('merge hold start', p.includes('`hold --tasks <slug> --hold merge --state start` on entering a *Merge hold*') && p.includes('exit 7'))
  need('merge hold end before launch and set-aside',
    p.includes("--state end` before each release's `merge-task.sh` launch and before a decline's set-aside row"))
  need('merge hold start before end', before(p, '--hold merge --state start', '--hold merge --state end'))
  need('race hold', p.includes("`hold --tasks <slug> --hold race --state start` right after the RACE procedure's `## Race log` line")
    && /`mark-done`, `resume` or `defer` ends it/.test(p))
  need('free-lane', p.includes('`free-lane --tasks <slug>` when the lane-free rule fires') && /§ 7 halt that leaves the lane held/.test(p))
  need('record-pause', p.includes('`record-pause --rollout <rollout-note>` right after hard-pause step 1'))
  need('next never knows a merge hold', /`next` never knows a merge hold/.test(p))
  // Steps 1.2 and 1.3 agree with the paragraph: the seeded revise passes --start revise, and a restart resolves
  // Restart routing before its mark-started, which passes the --start that routing chose (both arm the task window,
  // p26-3, and take no arm flag, p77-2).
  const step12 = loopStep(md, '2. **')  // sub-step 2: the Standing approval (ADR 0034), then the seeded revises
  need('step 1.2 passes --start revise', step12.includes('`mark-started --tasks <slug> --rollout <rollout-note> --start revise`'))
  const step13 = loopStep(md, '3. For each slug in `restart`')
  need('step 1.3 routes before mark-started',
    before(step13, 'resolve *Restart routing*', 'mark-started --tasks <slug>')
    && /mark-started --tasks <slug> --rollout <rollout-note>` with the `--start` that routing chose/.test(step13)
    && step13.includes('`--start resume` for a *Lost call* or § 3.7 signed-gate resume')
    && step13.includes('`--start revise` for a seeded revise'))
  const pause = collapse(section(md, /^## Pausing \+ reinstating a rollout/) ?? '')
  need('hard pause step 1 points to record-pause', /1\. Stamp the rollout note by hand FIRST:.*record-pause --rollout <rollout-note> \|\| true/.test(pause))
  return bad
}

test('execute § 4.5 Run record: the lead\'s calls, their forms and order, best-effort', () => {
  assert.deepEqual(checkRunRecord(skill), [])
})

test('each new verb is documented in the module docstring and wired in main()', () => {
  const doc = rrs.slice(0, rrs.indexOf('\nimport argparse'))
  for (const verb of ['bind-run', 'free-lane', 'hold', 'record-pause', 'lead-error']) {   // lead-error: p55-3, ADR 0085 d8
    assert.ok(new RegExp(`^  ${verb}\\s`, 'm').test(doc), `${verb} documented`)
    assert.ok(rrs.includes(`sub.add_parser("${verb}"`), `${verb} wired`)
  }
  assert.ok(/^Run record \(p15-2, ADR 0032\)/m.test(doc), 'the Run record section')
  for (const s of ['set-aside stage, first match', 'reasonClass, first match', 'idle-slots reason, first match', 'Departures from the p15-2 brief']) {
    assert.ok(collapse(doc).includes(s), `docstring: ${s}`)
  }
  assert.ok(rrs.includes('"leadSetAside"'), 'reconcile reads leadSetAside')
  assert.ok(read('skills/execute/scripts/lead-integrate.py').includes('"leadSetAside": args.kind'), 'lead-integrate writes it')
})

test("run_record.py's reader rules carry the pairing rules", () => {
  const r = collapse(writer.slice(writer.indexOf('Reading the record'), writer.indexOf('Mirror contract')))
  for (const s of [
    "A slot-taken while that task's Slot is open is the same Slot and keeps the first `start`",
    'A slot-freed or lane-freed with nothing open for that task is ignored',
    'A lane-taken while the same task holds the lane is the same holding; while another task holds it, that holding ends there, flagged as unrecorded',
    'A hold-started while that (hold, task) is open is the same hold',
    "A lane-freed also closes the task's open merge hold",
    'A paused while paused is the same pause; a resumed with no pause is ignored',
    "A `carried` line in the from-file (its `rollout` equals its `from`) closes that task's Slot, lane and holds there",
    "Anything still open at the record's last line ends there and is flagged",
    '`failed` is reserved',
    'setAsideAt is where it re-enters',
  ]) assert.ok(r.includes(s), `reader rule: ${s}`)
})

// ---- controls: each mutation of the real text must fail with exactly its rule ----

const controls = [
  ['best-effort', (t) => t.replace('and never route on its exit', 'and route on its exit')],
  ['bind-run sources', (t) => t.replace('is the `bindRun` that `lead-integrate.py call` prints beside its `args`', 'is built by the lead')],
  ['no bind-run template', (t) => t.replace('then the `bind-run` line that `mark-started` printed', 'then `bind-run --call task|revise --resumed-from <old runId>`')],
  ['journal dir is workflows/, never the Transcript dir', (t) => t.replace("the session's `workflows/` dir, never the Workflow tool's printed Transcript dir", "the Workflow tool's printed Transcript dir")],
  ['merge hold end before launch and set-aside', (t) => t.replace("before each release's `merge-task.sh` launch and before a decline's set-aside row", "after each release's `merge-task.sh` launch")],
  ['record-pause', (t) => t.replace('`record-pause --rollout <rollout-note>` right after hard-pause step 1', '`record-pause --rollout <rollout-note>` when convenient')],
  ['hard pause step 1 points to record-pause', (t) => t.replace('Then run `reconcile-rollout.py record-pause --rollout <rollout-note> || true` (§4.5 *Run record*).', '')],
  ['next never knows a merge hold', (t) => t.replace('`next` never knows a merge hold', '`next` records the merge hold')],
  ['step 1.2 passes --start revise', (t) => t.replace('`mark-started --tasks <slug> --rollout <rollout-note> --start revise` (*Run record*', '`mark-started --tasks <slug> --rollout <rollout-note>` (*Run record*')],
  ['step 1.3 routes before mark-started', (t) => t.replace('for a restart resolve *Restart routing* (it writes nothing), then, ', '')],
]
for (const [rule, mutate] of controls) {
  test(`control: ${rule}`, () => {
    const mutated = mutate(skill)
    assert.notEqual(mutated, skill, 'the mutation applied')
    assert.deepEqual(checkRunRecord(mutated), [rule])
  })
}

// ---- p54-7 (ADR 0084 Decided for you 3, 11, 13): master's full suite, read at four sites, never routed on --------------
// Each `mark-done` that lands a merge points at the pass (step 4's 0, a second 6, the RACE's green, both copies of the
// hold route's 0), and every site names the Bash tool's 600 s timeout: a pass may run about 130 s, past its default.
const MR = '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py master-runs --rollout <rollout-note> || true`'
const MR_HB = '(2c) Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py master-runs --rollout <the rollout note\'s path> || true` once'
const TO = "with the Bash tool's `timeout: 600000`"
const PASS = "*Master's full suite*'s `master-runs` pass"
function checkMasterRuns(md) {
  const bad = []
  const need = (name, ok) => { if (!ok) bad.push(name) }
  const p = labelled(md, "Master's full suite")
  need('master-paragraph', p.includes(MR) && p.includes('never blocks a merge and is never routed on, whatever its exit') &&
    p.includes('Merges go on while master is red, with no revert: a red-master fix holds nothing, it only starts first') &&
    p.includes("the Primary refresh's real pass does, twice promptly and then at most once an hour for the run's first day (green-tip.py's master run, p74-1)"))
  need('master-entry', p.includes("- once per loop entry, after the canary's `check-all` and the *Surface re-check*, before step 1.1's first `next`"))
  const race = (section(md, /^### 4\.5\. /) ?? '').split('\n').find((l) => l.includes('**RACE procedure**')) ?? ''
  need('master-merge', p.includes("- once after each `mark-done` that lands a merge: step 4's exit 0, a second exit 6, the RACE procedure's green re-verify, and the merge-result rule's hold route's 0") &&
    md.includes(`The lane frees; ${PASS}, then step 1 |`) &&
    md.includes(`| 6 | Re-run once. A second 6: \`mark-done\`, and report "merged and verified; local refresh failed: <message>"; then ${PASS}.`) &&
    race.includes(`then green → \`mark-done\` (the RACE line stays), then ${PASS};`) &&
    md.includes(`takes **the hold route**: 0 → \`mark-done\`, then ${PASS}; 5 →`) &&
    md.includes(`takes the hold route (0 → \`mark-done\`, then ${PASS}; 5 →`))
  const hb = md.split('\n').find((l) => l.startsWith('> ROLLOUT-HEARTBEAT')) ?? ''
  need('master-heartbeat', p.includes('- at each heartbeat tick, its clause (2c) (§ 5);') && hb.includes(MR_HB))
  need('master-ceremony', p.includes('- once in the completion ceremony (step 5)') &&
    collapse(md).includes("**Read master's full suite once more (p54-7).** Run " + MR))
  need('master-timeout', p.includes(`${MR}, ${TO} at every site below`) && hb.includes(`${MR_HB}, ${TO} (`) &&
    collapse(md).includes("**Read master's full suite once more (p54-7).** Run " + MR + ` ${TO} (*Master's full suite*), never routed on.`))
  need('master-donts', collapse(section(md, /^## Don'ts/) ?? '').includes("Never re-run, revert or file for master's full-suite runs by hand: `master-runs` makes the one re-run of the newest run and files the fix (§4.5 *Master's full suite*). merge-task's own `gh run rerun --failed` on a PR's required checks is unchanged.") &&
    collapse(section(md, /^## Don'ts/) ?? '').includes("Nor is the Primary refresh's re-run of a newest run whose jobs never got a runner (green-tip.py's master run, p74-1)"))
  return bad
}

test('execute (p54-7): master-runs at each loop entry, after each landing mark-done, each heartbeat tick and the ceremony; a Don\'ts line', () => {
  assert.deepEqual(checkMasterRuns(skill), [])
  const doc = rrs.slice(0, rrs.indexOf('\nimport argparse'))
  assert.ok(/^ {2}master-runs\s/m.test(doc), 'documented in the module docstring')
  assert.ok(rrs.includes('sub.add_parser("master-runs"'), 'wired')
  assert.ok(!/GUARD_EXEMPT = \([^)]*master-runs/.test(rrs), 'never exempt from the Engine snapshot guard')
})

const masterControls = [
  ['master-paragraph', (t) => t.replace('never blocks a merge and is never routed on, whatever its exit', 'blocks a merge while master is red')],
  ['master-entry', (t) => t.replace("- once per loop entry, after the canary's `check-all` and the *Surface re-check*, before step 1.1's first `next`", '- once per loop entry')],
  ['master-merge', (t) => t.replace(", the RACE procedure's green re-verify, and the merge-result rule's hold route's 0", '')],
  ['master-merge', (t) => t.replace("The lane frees; *Master's full suite*'s `master-runs` pass, then step 1 |", 'The lane frees; step 1 |')],
  ['master-merge', (t) => t.replace(`failed: <message>"; then ${PASS}. The re-run`, 'failed: <message>". The re-run')],
  ['master-merge', (t) => t.replace(`(the RACE line stays), then ${PASS};`, '(the RACE line stays);')],
  ['master-merge', (t) => t.replace(`**the hold route**: 0 → \`mark-done\`, then ${PASS};`, '**the hold route**: 0 → `mark-done`;')],
  ['master-merge', (t) => t.replace(`the hold route (0 → \`mark-done\`, then ${PASS};`, 'the hold route (0 → `mark-done`;')],
  ['master-heartbeat', (t) => t.replace(/ \(2c\) Run `[^`]*master-runs[^`]*` once, [^(]*\([^)]*\), then go on to the next clause\./, '')],
  ['master-timeout', (t) => t.replace(`, ${TO} at every site below`, ' at every site below')],
  ['master-timeout', (t) => t.replace(`<the rollout note's path> || true\` once, ${TO} (master`, "<the rollout note's path> || true` once (master")],
  ['master-timeout', (t) => t.replace(`<rollout-note> || true\` ${TO} (*Master's full suite*), never routed on.`, "<rollout-note> || true` (*Master's full suite*), never routed on.")],
  ['master-ceremony', (t) => t.replace("**Read master's full suite once more (p54-7).**", '**Read master once more.**')],
  ['master-donts', (t) => t.replace("- Never re-run, revert or file for master's full-suite runs by hand", '- Never re-run master by hand')],
  // p74-1: the Primary refresh's infra re-run, named beside master-runs' own
  ['master-paragraph', (t) => t.replace(/ A newest run whose only non-passing jobs never got a runner [^\n]*?until the next run confirms it\./, '')],
  ['master-donts', (t) => t.replace(/ Nor is the Primary refresh's re-run of a newest run [^\n]*?`master-runs`' to read\./, '')],
]
for (const [rule, mutate] of masterControls) {
  test(`control (p54-7): ${rule}`, () => {
    const mutated = mutate(skill)
    assert.notEqual(mutated, skill, 'the mutation applied')
    assert.ok(checkMasterRuns(mutated).includes(rule), JSON.stringify(checkMasterRuns(mutated)))
  })
}

// ---- p29-10 (ADR 0051): the lead's loop entry, the heartbeat's liveness line, and the suites' flags ----------------
// record-entry is every loop entry's first write: at a § 1 entry right after § 2's lineage, version and shape lines,
// before § 2.5 (so a write-nothing halt in a gate is a stop the Stop hook records and the next entry closes); its
// --by and --cause forms are tabled in § 4.5 *Run record*; every heartbeat tick with no pause or room stop runs it as
// clause (2b), the pinned clause (2) and (3) sentences kept verbatim; the verify and RACE lines carry --rollout and
// --slug so the lead's suites record themselves.
const UPKEEP = "a `Chorus: Upkeep repairs a halt` Prompt (its `/thread:repair`'s hand-off)"
function checkLedger(md) {
  const bad = []
  const need = (name, ok) => { if (!ok) bad.push(name) }
  const s2 = section(md, /^### 2\. Protocol-version gate/) ?? ''
  const ENTRY = '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py record-entry --rollout <rollout-note> --by <by> [--cause <cause>] || true`'
  const shape = s2.indexOf('Then the shape (`shape:`')
  const entry = s2.indexOf("**The Run record's entry (ADR 0051, p29-10).**")
  need('entry-placement', shape >= 0 && entry > shape && s2.includes(ENTRY) &&
    collapse(s2).includes("from the engine root (§ 1.5's hand-over): before § 2.5, § 2.6, § 2.7, § 2.8, § 3's `verify_timeout` check and `check-all`"))
  const p = labelled(md, 'Run record.')
  need('entry-bullet', p.includes('- `record-entry --rollout <rollout-note> --by <by> [--cause <cause>]` (ADR 0051, p29-10): every loop entry runs it once, as its first write.') &&
    p.includes("right after § 2's lineage, version and shape lines pass") && p.includes("It writes only the Run record and the lead's lease (`skills/execute/away.md` § The Trickle), never the vault or git") &&
    p.includes("The heartbeat's lapse re-entry (clause (2) exit 4) runs it as the entry's first act; its stall re-entry (clause (7)) does not"))
  need('by-forms', [['his own `/thread:execute` or resume', 'lachy'], ['a `Chorus: ` Prompt (a start, a room resume or a re-send)', 'stage'],
    ['a `Chorus: ` Prompt naming a Watchdog recovery', 'watchdog'], ['a heartbeat tick or its re-entry', 'heartbeat'],
    ["`/thread:repair`'s hand-off", 'repair'], [UPKEEP, 'repair'],
    ["the lead's own self-Reinstate at an Engine catch-up (step 5's `catch-up` halt)", 'catch-up']].every(([what, by]) => p.includes(`| ${what} | \`${by}\` |`)) &&
    p.includes(`| a \`Chorus: \` Prompt naming a Watchdog recovery | \`watchdog\` | | ${UPKEEP} |`))
  // p37-5: Upkeep's halt-repair Prompt is no entry by itself: it runs /thread:repair, whose § 4 hand-off writes the one
  // lead-entry (by: repair, after its launch-directory check), and a Watchdog recovery's repair stays watchdog.
  need('upkeep-entry', p.includes('a `Chorus: Upkeep repairs a halt` Prompt is no entry by itself: it runs `/thread:repair`, and repair\'s § 4 hand-off is the entry') &&
    p.includes('so the halt is closed by one `lead-entry` `by: repair` (its `stop: halt`), with no `--cause`') &&
    p.includes('A repair that stops before its hand-off records nothing, and the halt stays open.') &&
    p.includes('A Watchdog recovery that runs `/thread:repair` (its open-halt route) stays `watchdog`.') &&
    p.includes("(repair's hand-off runs it after its launch-directory check instead, repair § 4, not before § 2.8)"))
  need('cause-forms', [['a usage-limit re-send', 'usage-limit'], ['a signed-out re-send or a dead session', 'dead-lead'],
    ['the Watchdog stopped the lead', 'watchdog']].every(([what, c]) => p.includes(`| ${what} | \`${c}\` |`)))
  need('no-hand-writes', p.includes('The lead adds nothing for a halt or a room stop: the Stop hook records each halt (§ 8), and `step-boundary.py begin` each room stop'))
  const hb = md.split('\n').find((l) => l.startsWith('> ROLLOUT-HEARTBEAT')) ?? ''
  // p54-7: clause (2c), master's full suite, sits between (2b) and (3); p55-4: clause (2e), the compaction count's
  // backstop (ADR 0085 d3 and d4), is the last before (3)
  const B2 = "On any other exit no room stop stands: go on to the next clause. (2b) Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py record-entry --rollout <the rollout note's path> --by heartbeat || true` once (the tick's liveness line, execute § 4.5 *Run record*), then go on to the next clause. (2c) Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py master-runs --rollout <the rollout note's path> || true` once, with the Bash tool's `timeout: 600000` (master's full suite, execute § 4.5 *Master's full suite*: never routed on, never blocking), then go on to the next clause. (2d) Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py catch-up --rollout <the rollout note's path> || true` once, with the Bash tool's `timeout: 600000` (an Engine catch-up, execute § 4.5 *Engine catch-up*: never routed on), then go on to the next clause. (2e) Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py compactions --rollout <the rollout note's path> || true` once (the compaction count's backstop, execute § 1.5 *After a compaction*: it raises the count to the compaction marks this session's transcript holds from its time as this rollout's lead, and says whether a re-entry is owed); when its JSON reads `reenter: true`, the skill text was cut from context and not re-read: read `${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md` as a file and re-enter /thread:execute [[<rollout-slug>]] at § 1 of that text, running its commands from that same root and continuing this run with the flags it was started with (a `--gated` run stays gated; its entry `--by heartbeat`; no entry point: § 2.8 does not run, nor § 2.7 unless `land-chain.py owed --rollout <the rollout note's path>` exits other than 3, its **Owed landing**), building every command from that text, never from the summary, and run no later clause; otherwise go on to the next clause. (3) Lost calls (always run this clause, under a merge hold too):"
  need('heartbeat-2b', hb.includes(B2))
  need('entry-order', md.includes("**Validate `verify_timeout` once per loop entry, before anything the entry writes.** (The Run record's `record-entry` aside: § 2's first write.)") &&
    labelled(md, 'Landing-register re-check.').includes('re-runs § 2.5 before anything else it does, `record-entry` aside (*Run record*)') &&
    collapse(md).includes("**Cold resume.** Its first write is the Run record's `record-entry`, once per entry") &&
    md.includes("with § 2's `record-entry` already run (a standing pause makes its `lead-entry` read `stop: pause`)"))
  // The Integration verify is prepare's commands.verify (p70-5): its paragraph names the Run record's flags, and the
  // RACE re-verify, still typed, carries them between the slot flags and the bootstrap.
  const verifyP = labelled(md, 'The background verify command.')
  const race = (section(md, /^### 4\.5\. /) ?? '').split('\n').find((l) => l.includes('**RACE procedure**')) ?? ''
  const FLAGS = '--slot-wait <slot_wait> --rollout "<rollout-note>" --slug <slug> --bootstrap'
  need('verify-flags', verifyP.includes('`--rollout` and `--slug`') && race.includes(FLAGS))
  // A pause invocation is no loop entry: § 2 and *Pausing* both say it runs no record-entry (from another session it
  // would infer a dead lead, in the lead's own it would close an open halt as a resume), and the Run record bullet
  // says a heartbeat entry never infers a dead lead (reconcile-rollout-stops.test.sh E14 pins the code half).
  const pausing = collapse(section(md, /^## Pausing \+ reinstating a rollout/) ?? '')
  need('pause-exempt', collapse(s2).includes('**Pausing is exempt.** A pause invocation (*Pausing + reinstating a rollout* below) runs no `record-entry`: it is not a loop entry.') &&
    pausing.includes("Nor does a pause invocation run § 2's `record-entry`: it is not a loop entry") &&
    p.includes("A `--by heartbeat` entry never infers a dead lead from a session change: the tick runs in the live lead's own cron. A pause invocation runs none"))
  return bad
}

test('execute (p29-10): record-entry at every entry, its forms, the heartbeat\'s clause (2b), the suites\' flags', () => {
  assert.deepEqual(checkLedger(skill), [])
})

test('record-entry is documented in the module docstring and wired in main()', () => {
  const doc = rrs.slice(0, rrs.indexOf('\nimport argparse'))
  assert.ok(/^ {2}record-entry\s/m.test(doc), 'documented')
  assert.ok(rrs.includes('sub.add_parser("record-entry"'), 'wired')
  assert.ok(!/GUARD_EXEMPT = \([^)]*record-entry/.test(rrs), 'never exempt from the Engine snapshot guard')
  // p55-4: clause (2e)'s verb, the compaction count's backstop
  assert.ok(/^ {2}compactions\s/m.test(doc), 'compactions documented')
  assert.ok(rrs.includes('sub.add_parser("compactions"'), 'compactions wired')
  assert.ok(!/GUARD_EXEMPT = \([^)]*compactions/.test(rrs), 'compactions never exempt from the Engine snapshot guard')
})

const ledgerControls = [
  ['entry-placement', (t) => t.replace("**The Run record's entry (ADR 0051, p29-10).**", '**The Run record.**')],
  ['entry-placement', (t) => t.replace("before § 2.5, § 2.6, § 2.7, § 2.8, § 3's `verify_timeout` check and `check-all`, so a write-nothing halt in any of them", 'after § 2.8, so a halt')],
  ['entry-bullet', (t) => t.replace('every loop entry runs it once, as its first write.', 'every loop entry runs it when convenient.')],
  // p28-4: record-entry renews the lead's lease too, so the bullet names it beside the Run record.
  ['entry-bullet', (t) => t.replace("It writes only the Run record and the lead's lease (`skills/execute/away.md` § The Trickle), never the vault or git: the stops", 'It writes only the Run record, never the vault or git: the stops')],
  ['by-forms', (t) => t.replace('| a heartbeat tick or its re-entry | `heartbeat` |', '| a heartbeat tick or its re-entry | `stage` |')],
  ['cause-forms', (t) => t.replace('| a usage-limit re-send | `usage-limit` |', '| a usage-limit re-send | `dead-lead` |')],
  // p37-5: the Upkeep row, its place under the Watchdog row, and the sentence that says which entry it is.
  ['by-forms', (t) => t.replace(`| ${UPKEEP} | \`repair\` |`, `| ${UPKEEP} | \`stage\` |`)],
  ['by-forms', (t) => t.replace(`  | ${UPKEEP} | \`repair\` |\n`, '').replace("  | `/thread:repair`'s hand-off | `repair` |\n", `  | \`/thread:repair\`'s hand-off | \`repair\` |\n  | ${UPKEEP} | \`repair\` |\n`)],
  ['upkeep-entry', (t) => t.replace(/\n  An Upkeep repair writes one entry[^\n]*(\n  [^\n|][^\n]*)*\n/, '\n')],
  ['upkeep-entry', (t) => t.replace(' A Watchdog recovery that runs `/thread:repair` (its open-halt route) stays `watchdog`.', '')],
  ['upkeep-entry', (t) => t.replace(" (repair's hand-off runs it after its launch-directory check instead, repair § 4, not before § 2.8)", '')],
  ['no-hand-writes', (t) => t.replace('The lead adds nothing for a halt or a room stop', 'The lead writes a stop for each halt')],
  ['heartbeat-2b', (t) => t.replace(' (2b) Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py record-entry --rollout <the rollout note\'s path> --by heartbeat || true` once (the tick\'s liveness line, execute § 4.5 *Run record*), then go on to the next clause.', '')],
  ['entry-order', (t) => t.replace(", `record-entry` aside (*Run record*),", ',')],
  ['verify-flags', (t) => t.replace('--slot-wait <slot_wait> --rollout "<rollout-note>" --slug <slug> --bootstrap \'<env_bootstrap>\' --verifier \'<verifier>\' --diff-base \'<the merge commit>^1\'', '--slot-wait <slot_wait> --bootstrap \'<env_bootstrap>\' --verifier \'<verifier>\' --diff-base \'<the merge commit>^1\'')],
  ['verify-flags', (t) => t.replace('`--rollout` and `--slug`, `--bootstrap`', '`--bootstrap`')],
  ['pause-exempt', (t) => t.replace(' **Pausing is exempt.** A pause invocation (*Pausing + reinstating a rollout* below) runs no `record-entry`: it is not a loop entry.', '')],
  ['pause-exempt', (t) => t.replace("Nor does a pause invocation run § 2's `record-entry`: it is not a loop entry", 'A pause invocation runs § 2 as any entry')],
  ['pause-exempt', (t) => t.replace("A `--by heartbeat` entry never infers a dead lead from a session change: the tick runs in the live lead's own cron. ", '')],
]
for (const [rule, mutate] of ledgerControls) {
  test(`control (p29-10): ${rule}`, () => {
    const mutated = mutate(skill)
    assert.notEqual(mutated, skill, 'the mutation applied')
    assert.deepEqual(checkLedger(mutated), [rule])
  })
}
