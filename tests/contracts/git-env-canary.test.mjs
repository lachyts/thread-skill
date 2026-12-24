// The git-env canary's prose (p14-6): execute § 4.5 *Git-env canary* and every site the lead runs it at, status's
// Git-env trip flag and its RACE in-flight sentence, repair's § 3e (the evidence, restore's drop guard, the ack and
// the RACE follow-on), schedule's supersede, the ADR 0030 bullet, CONTEXT's terms and the README line. The script
// is executed by tests/git-env-canary.test.sh; the queue's hold by skills/execute/tests/reconcile-rollout-queue.test.sh.
//
// Every rule lives in one function, check(texts), that returns named failures, so the real files and the controls
// run through identical logic: each control mutates the real text in one place and must fail with exactly its rule.
// The marker constants are read from reconcile-rollout.py through python, never retyped here. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { collapse, read, root, section } from '../lib/contract-text.mjs'

const real = {
  execute: read('skills/execute/SKILL.md'),
  status: read('skills/status/SKILL.md'),
  repair: read('skills/repair/SKILL.md'),
  schedule: read('skills/schedule/SKILL.md'),
  context: read('CONTEXT.md'),
  readme: read('README.md'),
  adr: read('docs/adr/0030-a-rollout-is-a-queue-that-integrates-at-merge.md'),
  canary: read('skills/execute/scripts/git-env-canary.py'),
  reconcile: read('skills/execute/scripts/reconcile-rollout.py'),
}

// The four markers, from the one source.
const consts = (() => {
  const py = 'import importlib.util, json, sys\n' +
    'spec = importlib.util.spec_from_file_location("r", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)\n' +
    'print(json.dumps([m.GIT_ENV_LOG_SECTION, m.GIT_ENV_TRIP_MARK, m.GIT_ENV_ACK_MARK, m.GIT_ENV_MISS_MARK]))\n'
  const r = spawnSync('python3', ['-c', py, path.join(root, 'skills/execute/scripts/reconcile-rollout.py')],
    { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
})()
const [LOG, TRIP, ACK, MISS] = consts

// § 3c item 5 as it stood before p14-6, plus p23-4's `noslot` reading: repair's § 3e carries the git-env reading, § 3c
// is never edited for it.
const C3_ITEM5 = "5. for a RACE only, the lead's re-verify verdict, so Lachy decides with it on screen: the owner session's halt\n" +
  "   reason (`RACE: origin/<default> fails the verifier`), and the verdict file\n" +
  "   `<repoPath>/.claude/integration/race-<slug>.rc` (`0` green; any other rc red, `124` a timeout; `noslot`\n" +
  "   never ran (no verify slot came in time); `heat` no verdict (the Mac was too hot, the Heat hold); absent: it\n" +
  "   never finished, which reads as red) with the tail of `race-<slug>.log` beside it. An UNVERIFIED task\n" +
  '   was never re-verified: say so.'
// Heartbeat clause (4), byte for byte: the merge-result rule reaches it through "act on it as §4.5 would".
const HB4 = '(4) If a background Integration command this session launched (the verifier, merge-task.sh, a backoff; never the completion verify\'s `--run` or the release\'s, which write no result file: the stall clause below re-enters them; nor the trickle wait, which holds nothing; nor the origin wait, which holds nothing) has not ' +
  'reported: when its result file exists (`<out>.rc`, or `.claude/merge-task.status`), act on it as §4.5 would; otherwise do nothing more.'

// mark-started's arm (p26-3): the three call sites that open a task window. They pass no arm flag (p77-2).
const MS12 = '`mark-started --tasks <slug> --rollout <rollout-note> --start revise`'
const MS13 = '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py mark-started --tasks <slug> --rollout <rollout-note>` with the `--start` that routing chose'
const MSRS = '`mark-started --tasks <slug> --rollout <rollout-note> --start resume`'

const before = (hay, a, b) => hay.indexOf(a) >= 0 && hay.indexOf(b) >= 0 && hay.indexOf(a) < hay.indexOf(b)
const S45 = /^### 4\.5\. /
// A bold-labelled block inside execute § 4.5, raw: from its label line to the next bold label at column 0.
function labelledRaw(text, label, sec = S45) {
  const lines = (section(text, sec) ?? '').split('\n')
  const i = lines.findIndex((l) => l.startsWith(`**${label}`))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^\*\*[A-Z0-9]/.test(l))
  return lines.slice(i, j < 0 ? undefined : j).join('\n')
}
const labelled = (text, label, sec) => collapse(labelledRaw(text, label, sec))
// A `- **<label>` bullet of a block with its indented continuation lines, collapsed.
function bullet(raw, label) {
  const lines = raw.split('\n')
  const i = lines.findIndex((l) => l.startsWith(`- **${label}`))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && !/^\s+\S/.test(l))
  return collapse(lines.slice(i, j < 0 ? undefined : j).join('\n'))
}
// § 4.5's numbered steps, raw.
function stepRaw(text, n) {
  const lines = (section(text, S45) ?? '').split('\n')
  const i = lines.findIndex((l) => new RegExp(`^${n}\\. \\*\\*`).test(l))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^(\d+\. \*\*|\*\*[A-Z])/.test(l))
  return lines.slice(i, j < 0 ? undefined : j).join('\n')
}
const step = (text, n) => collapse(stepRaw(text, n))
// Step 1's sub-steps, collapsed, in order.
function subSteps(text) {
  const out = []
  for (const l of stepRaw(text, 1).split('\n')) {
    const m = l.match(/^ {3}(\d)\. (.*)$/)
    if (m) out.push(m[2])
    else if (out.length && l.trim()) out[out.length - 1] += ' ' + l.trim()
  }
  return out
}
const snippet = (text, name) => (text.match(new RegExp(`^# thread:${name}[^\\n]*\\n([\\s\\S]*?)\\n# end thread:${name}`, 'm')) ?? [])[1] ?? ''

function check({ execute, status, repair, schedule, context, readme, adr, canary, reconcile }) {
  const fails = []
  const can = labelled(execute, 'Git-env canary.')
  const canRaw = labelledRaw(execute, 'Git-env canary.')
  const subs = subSteps(execute)
  const st2 = step(execute, 2)
  const st3 = step(execute, 3)
  const st4 = step(execute, 4)
  const st5 = step(execute, 5)
  const integ = st3.slice(st3.indexOf('**The integrate call**'), st3.indexOf('Otherwise, by `integration.outcome`'))
  const verifyB = st3.slice(st3.indexOf('**`verify`**'), st3.indexOf('green (rc 0) and no shared file'))
  const race = st4.slice(st4.indexOf('**RACE procedure**'))
  const sentinel = st4.slice(st4.indexOf('**The sentinel is authoritative'), st4.indexOf('| Exit |'))
  const lost = labelled(execute, 'Lost call.')
  const hold = labelled(execute, 'Merge hold')
  const backoff = labelled(execute, 'Backoff')
  const recheck = labelled(execute, 'Landing-register re-check.')
  const s27 = collapse(section(execute, /^### 2\.7\. /) ?? '')
  const s37 = collapse(section(execute, /^### 3\.7\. /) ?? '')
  const s5 = collapse(section(execute, /^### 5\. /) ?? '')
  const s7 = collapse(section(execute, /^### 7\. /) ?? '')
  const donts = collapse(section(execute, /^## Don'ts/) ?? '')
  const pz = collapse(section(execute, /^## Pausing \+ reinstating/) ?? '')
  const status3 = collapse(section(status, /^### 3\. /) ?? '')
  const status3raw = section(status, /^### 3\. /) ?? ''
  const inFlight = collapse((status3raw.split('\n- **').find((x) => x.startsWith('In flight:**')) ?? ''))
  const gflag = collapse((status3raw.split('\n- **').find((x) => x.startsWith('Git-env trip:**')) ?? ''))
  const status4 = collapse(section(status, /^### 4\. /) ?? '')
  const status2 = collapse(section(status, /^### 2\. /) ?? '')
  const r1 = collapse(section(repair, /^### 1\. /) ?? '')
  const r2raw = section(repair, /^### 2\. /) ?? ''
  const rifRow = r2raw.split('\n').find((l) => l.startsWith('| **RACE re-verify in flight** |')) ?? ''
  const r3raw = section(repair, /^### 3\. /) ?? ''
  const c3raw = labelledRaw(repair, '3c', /^### 3\. /)
  const d3raw = labelledRaw(repair, '3e', /^### 3\. /)
  const follow = labelled(repair, 'RACE follow-on.', /^### 3\. /)
  const d3 = collapse(d3raw)
  const r4 = collapse(section(repair, /^### 4\. /) ?? '')
  const r6 = collapse(section(repair, /^### 6\. /) ?? '')
  const rDonts = collapse(section(repair, /^## Don'ts/) ?? '')
  const sch1 = collapse(section(schedule, /^### 1\. /) ?? '')
  const sch6 = collapse(section(schedule, /^### 6\. /) ?? '')
  const adrB = collapse((adr.split('\n- ').find((b) => b.startsWith('**A git-env canary watches the shared checkout')) ?? ''))
  const hb = execute.split('\n').find((l) => l.startsWith('> ROLLOUT-HEARTBEAT')) ?? ''

  // marker-tie: the four markers (read from reconcile-rollout.py; the miss mark since ADR 0046) reach every consumer,
  // and the canary never carries a literal copy of any of them.
  if (![LOG, TRIP, ACK, MISS].every((k) => can.includes(k)) || ![LOG, TRIP, ACK, MISS].every((k) => gflag.includes(k)) ||
    !d3.includes(LOG) || !d3.includes(MISS) || !['ack --rollout', '--slugs', '--ref', 'restore --rollout', '--drop-local'].every((k) => d3.includes(k)) ||
    !sch1.includes(LOG) || [LOG, TRIP, ACK, MISS].some((k) => canary.includes(k))) fails.push('marker-tie')

  // arm-sites: an arm beside each launch (next to its shasum), in order where it matters. A fresh task call's arm is
  // its mark-started's (p26-3): step 1.2's seeded revise, step 1.3's start and restart and its room-stop resume each
  // run it before the shasum; a resume's own arm still follows it.
  const sub12 = subs.find((x) => x.includes('**Seeded revises')) ?? ''  // sub-step 2 opens with the Standing approval (ADR 0034)
  const sub13 = subs.find((x) => x.includes('`restart`, then each in `start`')) ?? ''
  const resume37 = s37.slice(s37.indexOf('**Signed-gate resume.**'))
  const s5resume = s5.slice(s5.indexOf('If a call dies'))
  const armB = bullet(canRaw, 'Arm sites')
  if (!before(sub12, MS12, '`shasum -a 256 <scriptPath>` (recorded') || !before(sub12, '`shasum -a 256 <scriptPath>` (recorded', 'then the Workflow call') ||
    !before(sub13, MS13, 'record it with the returned runId') || !before(sub13, 'record it with the returned runId', 'its own canary arm') ||
    !sub13.includes(MSRS) || !armB.includes('`mark-started`') ||
    !before(resume37, '`shasum -a 256 <scriptPath>` again', 'the canary arm') || !before(resume37, 'the canary arm', 'resumeFromRunId') ||
    !before(lost, "§ 4's git-env check", 'the canary arm') || !before(lost, 'the canary arm', '`resumeFromRunId` with the same') ||
    !before(s5resume, "§ 4's git-env check", 'the canary arm') || !before(s5resume, 'the canary arm', 'resume once') ||
    !integ.includes('The canary arm (*Git-env canary*: `--kind integrate`) runs right before its launch') ||
    !before(verifyB, '`--kind verify`', '*The background verify command*') ||
    // p54-15: the verify route pushes M before its arm, so the window opens on the pushed merge.
    !before(verifyB, 'then `commands.push`', '`--kind verify`') ||
    !before(race, "`## Race log`", '`--kind race-verify`') || !before(race, '`--kind race-verify`', 'lead-integrate.py verify')) fails.push('arm-sites')

  // check-sites: a check at each return and at the dead-call row.
  if (!before(st2, 'Run the canary `check` for its window first', 'Reconcile its row') || !st2.includes('whatever the exit') ||
    !before(integ, 'When it returns, run the canary `check`', 'reconcile the row') ||
    !before(verifyB, 'run the canary `check` first, before the verdict is written', 'Otherwise, while the verdict reads `pending`') ||
    !bullet(canRaw, 'Check sites:').includes('the verify rc, before the verdict is written (`mac --state green|red|stopped`), `log-integration` or any integrate call') ||
    !before(race, 'run the canary `check` first', 'green → `mark-done`') ||
    !before(lost, 'Run the canary `check` for that call\'s window first', 'workflow call failed:') ||
    // A Lost call resume that returns a row checks its own window (task or integrate) before the reconcile.
    !before(lost, 'When the resume returns a row, run the canary `check` for the resume\'s window first', 'Then reconcile the row it returns') ||
    !lost.includes('the row is still reconciled whatever the exit') || !lost.includes('act on no `integration.outcome`') ||
    !bullet(canRaw, 'Check sites:').includes('a *Lost call* resume that returns a row') ||
    !bullet(canRaw, 'Check sites:').includes('is the Bookkeeping miss `record not armed`') ||
    !bullet(canRaw, 'Check sites:').includes('it runs the state check and trips only when that fails') ||
    // p47-6: a launch refused before its arm (the 2026-11-02 space-named note) opens no window, so no check.
    !bullet(canRaw, 'Check sites:').includes('A launch refused before its arm opens no window: run no `check` for it')) fails.push('check-sites')

  // check-all-sites: every entry after verify_timeout; step 3 before mark-integrating; before every merge-task
  // launch (step 4, the hold release, the backoff, the two re-runs); completion before the sweep, retire before the move.
  const rows = Object.fromEntries(stepRaw(execute, 4).split('\n').map((l) => l.match(/^\s*\| ([^|]+?) \| (.*) \|\s*$/)).filter(Boolean).map((m) => [m[1].trim(), m[2]]))
  const bo = snippet(execute, 'git-env-backoff')
  const bulletsOf5 = stepRaw(execute, 5).split('\n').filter((l) => /^ {3}- /.test(l))
  const iCA = bulletsOf5.findIndex((l) => l.includes('check-all'))
  const iSweep = bulletsOf5.findIndex((l) => l.startsWith('   - Sweep the rollout'))
  const iRetire = bulletsOf5.findIndex((l) => l.includes('git-env-canary.py retire'))
  const iMove = bulletsOf5.findIndex((l) => l.startsWith('   - Move the rollout note'))
  if (!before(recheck, "§ 3's `verify_timeout` check once", "the canary's `check-all`") || !recheck.includes('before `resume`, `clear-pause`, `next` or any stamp') ||
    !before(st3, "the canary's `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/git-env-canary.py check-all", 'mark-integrating --tasks') ||
    !before(st4, "the canary's `check-all` (*Git-env canary*: before EVERY `merge-task.sh` launch", '`run_in_background`') ||
    !before(hold, "the canary's `check-all`", '`merge-task.sh` with the same pair') ||
    !before(bo, 'check-all', 'merge-task.sh <the same four args>') || !bo.includes("failed:git-env:%s") ||
    !(rows['6'] ?? '').includes("check-all") || !(rows['143 / 130 / 129, or a missing sentinel'] ?? '').includes('check-all') ||
    !(iCA >= 0 && iCA < iSweep) || !(iRetire >= 0 && iRetire < iMove) ||
    !bullet(canRaw, 'check-all sites:').includes('before EVERY `merge-task.sh` launch') ||
    !['step 4', "step 3's verify-route launch beside the verify", '*Merge hold* release', '*Backoff* chain', 'exit-6 re-run', 'exit-12 re-run',
      '143/130/129/missing-sentinel re-run'].every((k) => bullet(canRaw, 'check-all sites:').includes(k))) fails.push('check-all-sites')

  // integrate-check: the integrate return checks, then reconciles whatever the exit, and acts on no outcome.
  if (!integ.includes('run the canary `check` for its window first, then reconcile the row whatever the exit') ||
    !integ.includes('no step 4, no seeded revise, no stale-anchor-ref deletion') ||
    !integ.includes('with `--no-verdict` after any non-zero check')) fails.push('integrate-check')

  // prepare-cases: after the ack, prepare re-derives the case.
  const lane = bullet(canRaw, 'The lane-free rule.')
  if (!lane.includes("through step 3's `prepare`, which re-derives the case") ||
    // p54-15: a verify trip leaves M pushed, so it re-enters through case (iii), never case (i) after an `undo`.
    !/\*\*case \(iii\)\*\* when the verify route's pushed M has a verdict that reads `stopped` or `pending` \([^)]*verify-check trip/.test(lane) ||
    /\*\*case \(i\)\*\* when the PR head is still the anchor \([^)]*verify-(arm|check) trip/.test(lane) ||
    !/\*\*case \(ii\)\*\* when a pushed Integration was logged \([^)]*(`log-integration`|`integrated` row)/.test(lane) ||
    !lane.includes('**`trouble []`** after a pushed shared-file merge that has no log line') ||
    /an Integration log line makes it case \(ii\)/.test(execute)) fails.push('prepare-cases')

  // step11-halt: step 1.1 halts at once on a hold and names what it never launches; Lost call writes nothing under it.
  const s11 = subs[0] ?? ''
  if (!s11.includes('Its `gitEnvHold` comes first of all: while an entry reads `scope: rollout`') || !s11.includes('whatever the lane or live calls say') ||
    !s11.includes('no *Lost call* `resumeFromRunId`') || !s11.includes('no § 3.7 signed-gate resume') || !s11.includes('no merge-task') ||
    !lost.includes('*Lost call* writes nothing and resumes nothing; after the ack the next entry\'s *Restart routing* handles it')) fails.push('step11-halt')

  // lane-free: the lane frees at every lane-holding site; a verify trip writes the verdict stopped, its cause the canary
  // (p70-5), and undoes nothing (M is pushed, p54-15); the RACE path ends undecided.
  if (!lane.includes("*Lost call*'s `integrate` arm") || !lane.includes('`commands.mac.stoppedCanary` (step 3) and TaskStops its merge-task when it runs, with no `undo` (M is pushed') ||
    !lane.includes('`next` reports `halt: race`, `reason="RACE undecided: [[<slug>]]"` (step 1.5)') || !lane.includes('frees the lane') ||
    !lane.includes("the canary's exit 9 included, frees the lane")) fails.push('lane-free')

  // race-gitenv: the `git-env halt` phrase at every RACE site and every definition of the in-flight state.
  const exit5 = sentinel.slice(sentinel.indexOf('the hold route'))
  if (!race.includes('`- <now> [[<slug>]] re-verify not run: git-env halt`') ||
    !race.includes('but on its exit 9, a lane hold, free the lane instead of halting') ||
    !race.includes('`- <now> [[<slug>]] re-verify stopped: git-env halt (rc <rc|absent>)`') ||
    !exit5.includes("<the script's RACE line>; re-verify not run: git-env halt") ||
    !before(inFlight, 'status cannot tell which, so say so.', 'carries `git-env halt`') ||
    !before(r1, 'its owner session shows the `RACE: …` halt or no run, or has ended.', 'A git-env halt ends it too') || !r1.includes('carries `git-env halt`') ||
    !before(rifRow, 'it is **RACE**', 'carries a `git-env halt` line naming it')) fails.push('race-gitenv')

  // race-followon: § 3e carries the git-env reading of the verdict and hands the slug to § 3c; § 3c is unchanged.
  if (!follow.includes('go straight to § 3c') || !follow.includes('skipped or stopped by the git-env halt') ||
    !follow.includes('not `RACE: origin/<default> fails the verifier`') || !follow.includes('absent means the re-verify never ran') ||
    !follow.includes("replaces § 3c item 5's halt-reason reading for this slug only") ||
    !c3raw.includes(C3_ITEM5) || /git-env/.test(c3raw)) fails.push('race-followon')

  // drop-guard: § 3e's restore drops nothing unseen.
  const optA = bullet(d3raw, '(a) Restore and ack')
  const optB = bullet(d3raw, '(b) Keep the commit and ack')
  if (!optA.includes('--drop-local <the B sha shown>') || !optA.includes('close-out') || !optA.includes('`git-env-rescue`') ||
    // (b) clears a bare flip first (ack refuses while bare), and a refused restore never leaves R bare.
    !before(optB, 'Whenever evidence item 2 reads `true`, first run', 'Then `ack --rollout') || !optB.includes('--default B --bare-only') ||
    !d3.includes('restore clears core.bare before that guard, so a refused restore never leaves R bare') ||
    !optA.includes('only when no Workflow call or background Integration command of the rollout is in flight') ||
    !rDonts.includes('never pass `--drop-local` for commits Lachy was not shown')) fails.push('drop-guard')

  // merge-result (contract 7): check-all before routing ANY merge-task result, heartbeat clause (4) inherits it
  // with its bytes unchanged, the failed:git-env row and backoff, the hold route 0/5/2/70.
  const mr = bullet(canRaw, 'The merge-result rule.')
  if (!mr.includes('Before routing ANY merge-task result') || !mr.includes('run `check-all`') ||
    !mr.includes('§ 5 heartbeat clause (4)\'s "act on it as §4.5 would"') || !hb.includes(HB4) ||
    !sentinel.includes('Before routing ANY merge-task result, run the canary\'s `check-all`') ||
    !(rows['`failed:git-env:3`'] ?? '').includes('reason="git-env trip: the shared checkout changed"') ||
    !(rows['`failed:git-env:<any other rc>`'] ?? '').includes('reason="git-env canary failed"') ||
    /git-env trip/.test(rows['`failed:git-env:<any other rc>`'] ?? '') ||
    !backoff.includes('`# thread:git-env-backoff` snippet') ||
    !['0 → `mark-done`', '5 → the `## Race log` line only', '`failed:git-env:<rc>` → halt by the exit rule', 'anything else does nothing, 2 and 70 included'].every((k) => mr.includes(k)) ||
    mr.includes('2/70 → halt') ||
    !mr.includes("A revert PR's result (*The RACE revert*) takes its own hold route: 2 or 70 → halt, with no `## Race log` line; `failed:git-env:<rc>` → the exit rule; every other code, 0, 5 and 6 included, does nothing, and the revert stays pending") ||
    !donts.includes('never take a route under a git-env hold but 0 and 5 (a revert PR\'s: 2/70 only)') ||
    donts.includes('never take a route under a git-env hold but 0/5/2/70')) fails.push('merge-result')

  // exit-rule: any non-zero exit halts with one of two reasons, in the paragraph and in § 7; never ack from execute.
  const ex = bullet(canRaw, 'The exit rule.')
  if (!ex.includes('The canary\'s exit 9 is a lane hold, never a halt (the next bullet). Any other non-zero exit halts: exit 3 `reason="git-env trip: the shared checkout changed"`, anything else `reason="git-env canary failed"`') ||
    !s7.includes('`reason="git-env trip: the shared checkout changed"`') ||
    !s7.includes('`reason="git-env canary failed"` on anything else') ||
    !donts.includes('never ack from execute') || !pz.includes("TaskStop'd calls keep their open git-env records")) fails.push('exit-rule')

  // no-verdict (ADR 0053): a check's exit 4 never halts, and each window kind's route is stated.
  if (!ex.includes('**Exit 4 is the one exception:** `check` exits 4 when a trip inside its window was acked before the check (ADR 0053)') ||
    !ex.includes('It never halts, needs no ack and overrides the check site\'s non-zero route') ||
    !ex.includes('a task window checks 0 instead, naming the acked trip: a task call\'s work, PR or none, is taken as it stands') ||
    !ex.includes('an integrate call\'s row is reconciled with `--no-verdict`, so an `integrated` row\'s line reads `void` and is not acted on (no step 4)') ||
    !ex.includes('the lead\'s verify writes `commands.mac.stoppedNoVerdict` (step 3), TaskStops its merge-task when it runs') ||
    !ex.includes('re-verify gave no verdict: an acked git-env trip (rc <rc|absent>)` to the `## Race log` and re-runs the re-verify')) fails.push('no-verdict')

  // owner-closeout: the owner rule and the close-out rule, stricter than S9, everywhere they are stated.
  const ctxCanary = collapse((context.split('\n- **').find((x) => x.startsWith('Git-env canary**')) ?? ''))
  const ctxWindow = collapse((context.split('\n- **').find((x) => x.startsWith('Window**')) ?? ''))
  if (!bullet(canRaw, 'The owner rule.').includes('A window can only be open while its vault owner holds') ||
    !bullet(canRaw, 'The close-out rule.').includes("land.sh's `closeout_shaped` paths, stricter than S9: no merge commit and no empty commit") ||
    !ctxCanary.includes('stricter than land.sh S9') || !ctxWindow.includes('can only be open while its vault owner holds') ||
    !adrB.includes('**stricter than S9**') || !adrB.includes('open only while its vault owner holds') ||
    !s27.includes("land.sh's `closeout_shaped`; stricter than its S9, so no merge and no empty commit") ||
    !s27.includes('a close-out committed on the local default branch mid-rollout must not halt an unattended run. The git-env canary (§ 4.5) honours this')) fails.push('owner-closeout')

  // owner-refusal (p26-1): `arm` refuses a window whose owner does not hold, and an integrate, verify or RACE
  // window's owner is the Integration lane (`_holds_lane`), so a skipped stamp stops at the arm, never as a
  // `record not armed` trip; step 3 routes prepare's exit 1 (no `integrating:`) to mark-integrating; and step 4's
  // exit-3 row spells step 3 out from its start, the stamp included.
  const ownerB = bullet(canRaw, 'The owner rule.')
  const exit1 = st3.includes('**exit 1**') ? st3.slice(st3.indexOf('**exit 1**'), st3.indexOf('**exit 2**')) : ''
  const row3 = rows['3'] ?? ''
  if (!ownerB.includes('`arm` refuses a window whose owner does not hold') ||
    !(ownerB.includes('`_holds_lane`') || ownerB.includes('current `integrated` Integration-log line')) ||
    !exit1.includes('mark-integrating') || !exit1.includes('`prepare` again, once') ||
    !before(row3, '§ 2.5', 'check-all') || !before(row3, 'check-all', 'mark-integrating') || !before(row3, 'mark-integrating', 'prepare') ||
    !ctxWindow.includes('the Integration lane') || !ctxWindow.includes('`arm` refuses a window whose owner does not hold') ||
    !adr.includes('*(Amended 2026-10-19 by thread-skill-p26-1:')) fails.push('owner-refusal')

  // status: § 2 reads gitEnvHold, § 3 flags it (offline too), § 4's headline and action 7 route it to repair.
  if (!status2.includes('plus `gitEnvHold`') || !status2.includes('`mainRed`') || !gflag.includes('it holds offline too') ||
    !status4.includes('`GIT-ENV HOLD: [[a]], [[b]]`') || !status4.includes('` — lane only`, or ` — whole rollout`') ||
    !status4.includes('`MAIN RED: [[x]] (revert did not land)`') ||
    !status4.includes('An unacked git-env trip (§ 3\'s Git-env trip flag) is an open escalation too → `/thread:repair [[<rollout>]]`')) fails.push('status')

  // schedule: the supersede runs check-all on the prior before the preview and the carry, says the evidence write
  // is intended, and retires the prior after the carry.
  if (!before(sch1, 'git-env-canary.py check-all --rollout ~/repos/obsidian/Work/Tasks/<prior>.md', 'carry --from ~/repos/obsidian/Work/Tasks/<prior>.md --dry-run') ||
    !sch1.includes("This preview may append a trip line to the prior rollout note's `## Git-env log` before step 1 reports. That write is intended: it records evidence that a window changed. The decision to accept it stays with `/thread:repair`.") ||
    !sch6.includes('git-env-canary.py check-all --rollout ~/repos/obsidian/Work/Tasks/<prior-slug>.md') ||
    !sch6.includes('git-env-canary.py retire --rollout ~/repos/obsidian/Work/Tasks/<prior-slug>.md')) fails.push('schedule')

  // repair: the evidence list, the hand-off held, § 6's record, the every-mode ack.
  if (!d3.includes('git -C R rev-parse --is-bare-repository') || !d3.includes('git -C R config --show-origin --show-scope --get-all core.bare') ||
    !d3.includes('git -C R ls-remote origin refs/heads/<B>') || !d3.includes('If `ack` exits 3') ||
    !r4.includes('a `gitEnvHold` entry with `scope: rollout` (a bare checkout; § 3e: report it and stop there)') ||
    !r4.includes('a git-env trip with `scope: lane` (§ 3e) or an undecided RACE (§ 3c, its escalation shown) holds only the lane') ||
    !r6.includes('each git-env trip (§ 3e') ||
    !r1.includes('§ 3e: the git-env ack, on Lachy\'s word') || !rDonts.includes("Never ack trips or a ref Lachy was not shown") ||
    !rifRow.includes('(§ 3e hands it to § 3c)') ||
    // The git-env step is 3e: § 3 holds exactly one `**3d` label (p14-4's descope) and one `**3e`, and no file
    // names the git-env step 3d, so every `§ 3d` reads as the descope.
    r3raw.split('\n').filter((l) => l.startsWith('**3d')).length !== 1 || r3raw.split('\n').filter((l) => l.startsWith('**3e')).length !== 1 ||
    !d3raw.startsWith('**3e — a git-env trip') ||
    [execute, status, repair, context, adr].some((t) => /git-env step, 3d|§ 3d: the git-env|§ 3d ack|§ 3d hands|\(§ 3d; report it/.test(t))) fails.push('repair')

  // adr: the bullet records the decisions and the gaps.
  if (!['The close-out decision (option (a))', 'The read order.', 'reads B before O', 'The RACE path.', 'The integrate-call return.',
    "`restore`'s drop guard.", '`--drop-local`', 'a forged `refs/remotes/origin/<default>`', 'close-out-path contents are not inspected',
    'the upgrade path', 'Considered:', 'wrapping the verifier', 'prompt-only'].every((k) => adrB.includes(k))) fails.push('adr')

  // mark-started-arm (p26-3, p77-2): the bullet that says mark-started arms every start, what a failed arm leaves and
  // each case it refuses, the Window term, the ADR amendment and the script's own docstring. Neither text types an arm
  // flag, which mark-started no longer takes.
  const msArm = bullet(canRaw, "mark-started's arm (p26-3).")
  const rrDoc = reconcile.slice(0, reconcile.indexOf('\nimport argparse'))
  if (!msArm.includes('takes no arm flag') || !msArm.includes('never launches unarmed') ||
    !msArm.includes('When it cannot arm it refuses the note (exit 2, nothing written; its stderr names the cause)') ||
    !['no rollout note at the path it looks for', 'a rollout note it cannot read', 'no `Project root:` line in it',
      'a `Project root` that is not a directory or cannot be stat\'ed', '`--rollout` given for a task note with no `rollout:`'].every((k) => msArm.includes(k)) ||
    !msArm.includes('before any write') || !msArm.includes('no `slot-taken`') || !msArm.includes('`--dry-run` arms nothing') ||
    !msArm.includes('re-baselines') || !msArm.includes("*Lost call* and § 5's resume") ||
    !ctxWindow.includes('armed by `mark-started` itself') || !adr.includes('*(Amended 2026-10-20 by thread-skill-p26-3:') ||
    !collapse(rrDoc).includes('A start never launches unarmed, so mark-started refuses (exit 2') ||
    [execute, rrDoc].some((t) => /--arm-(?:repo|default)\b/.test(t))) fails.push('mark-started-arm')

  // miss (ADR 0046): a Bookkeeping miss never trips by itself; the state check reads the checkout (not bare, no tracked
  // changes, <B> an ancestor of origin's tip by ls-remote and by the tracking ref after a fetch, which equals a reading),
  // logs one miss line and holds nothing; only a failing state check trips. Execute, the canary's own docstring and
  // CONTEXT say so.
  const missB = bullet(canRaw, 'A Bookkeeping miss')
  const canDoc = canary.slice(0, canary.indexOf('\nimport argparse'))
  const ctxMiss = collapse((context.split('\n- **').find((x) => x.startsWith('Bookkeeping miss**')) ?? ''))
  if (!missB.includes('`record missing`, `record unreadable`, or `record not armed`') || !missB.includes('it never trips by itself') ||
    !missB.includes('read both by `git ls-remote` and as `origin/<B>` after a fetch, which must equal one of the readings') ||
    !missB.includes('untracked files such as `.claude/merge-task.status` are ignored') || !missB.includes('it holds nothing, and the window keeps its verify') ||
    !missB.includes('`<reason>, and the state check failed: <failure>`') || !missB.includes('only Lachy\'s ack clears it') ||
    !canDoc.includes('only a failing state check trips') || !canDoc.includes('T must equal L1') || !canDoc.includes('0.4 x the lock timeout in force') ||
    !ctxMiss.includes('it never trips') || !ctxMiss.includes(`a \`${MISS}\` line`)) fails.push('miss')

  // scope (ADR 0046): a bare checkout holds the whole rollout, any other trip the Integration lane only, while task
  // calls go on; next's scope reads the bare line (GIT_ENV_BARE_RE), status and repair render the scope.
  const tripB = bullet(canRaw, 'What a trip does.')
  if (!tripB.includes('holds the whole rollout, since linked worktrees share the root\'s config') ||
    !tripB.includes('Any other trip holds the lane: `next` lists it in `laneHold`, the canary exits 9 at every site but a task window\'s, and task calls go on') ||
    !gflag.includes("by each entry's `scope`") || !d3.includes('a bare checkout (an entry with `scope: rollout`) holds the whole rollout') ||
    !reconcile.includes('GIT_ENV_BARE_RE = re.compile(r"core\\.bare (?:false→)?true(?!→)")')) fails.push('scope')

  // no-auto-ack (ADR 0046): every trip is Lachy's; execute never acks and the Companion may gather evidence and notify,
  // never ack; the canary writes the ack mark only in cmd_ack.
  const ackUses = canary.split('\n').map((l, i) => [l, i]).filter(([l]) => l.includes('RR.GIT_ENV_ACK_MARK'))
  const ackFn = canary.indexOf('\ndef cmd_ack('), ackEnd = canary.indexOf('\ndef ', ackFn + 5)
  const inAck = (i) => { const at = canary.split('\n').slice(0, i).join('\n').length; return at > ackFn && at < ackEnd }
  if (!tripB.includes("Never ack from execute: every trip is Lachy's, and the Companion may gather its evidence and notify him (ADR 0048), never ack it") ||
    !d3.includes('A Companion (ADR 0048) may gather this evidence and notify Lachy, never ack: every trip is his') ||
    !ackUses.length || !ackUses.every(([, i]) => inAck(i))) fails.push('no-auto-ack')

  // lane-exit (ADR 0046): the canary's exit 9 is a lane hold, never a halt, at every site that reads a canary exit.
  const nine = bullet(canRaw, "The canary's exit 9 (a lane hold, ADR 0046).")
  const coldR = labelled(execute, 'Cold resume.')
  if (!nine.includes('It never halts') || !nine.includes('*The lane-free rule* frees the lane') || !nine.includes('A task window never sees 9') ||
    !(rows['`failed:git-env:9`'] ?? '').includes('The lane is held') ||
    !s7.includes('but for its exit 9 (a lane hold: no halt, the lane frees)') ||
    !coldR.includes('has exited 0, or 9 (the canary\'s lane hold)') || !recheck.includes('but its exit 9 (a lane hold, ADR 0046) goes on')) fails.push('lane-exit')

  // bare-restore (ADR 0046): a bare checkout's restore, `--bare-only` included, runs only once nothing of the rollout is
  // in flight (the canary cannot see sessions, so the wait lives in repair).
  if (!r1.includes('Its `--bare-only` form waits the same way') ||
    !optB.includes('it runs only once no Workflow call or background Integration command of the rollout is in flight') ||
    !rDonts.includes('never restore with anything in flight, `--bare-only` included') || /`--bare-only` aside/.test(rDonts) ||
    !tripB.includes('the restore runs once none is in flight')) fails.push('bare-restore')

  // canary-flags (p70-5): the canary resolves --repo and --default itself, so no canary call the lead runs types them:
  // the block holds one line per call, the paragraph names none, and a refused flag names the command to run instead.
  // Nor does a `prepare` or `revert` command (p77-2): read inside each command's own code span only, since `verify` and
  // the prose around them name flags of their own.
  const canPara = canRaw.split('\n')[0]
  const gcLines = snippet(execute, 'git-env-canary').split('\n').filter((l) => l.includes('"$gc" '))
  const leadCalls = execute.match(/`(?:[^`\n]*\s)?(?:\S*\/)?lead-integrate\.py (?:prepare|revert)\b[^`\n]*`/g) ?? []
  if (leadCalls.some((c) => /--(?:default|verifier|bootstrap)\b/.test(c)) || execute.includes('<its flags:') || /--repo <repoPath>|--default <B>/.test(canPara) || gcLines.some((l) => /--repo|--default/.test(l)) ||
    !['check-all --rollout <rollout-note>', 'arm --rollout <rollout-note> --slug <slug> --kind <kind>',
      'check --rollout <rollout-note> --slug <slug> --kind <kind>', 'retire --rollout <rollout-note>'].every((k) => gcLines.some((l) => l.endsWith(`"$gc" ${k}`))) ||
    !canPara.includes('The canary resolves `--repo` and `--default` itself') || !canPara.includes('`run instead:`')) fails.push('canary-flags')

  // context-readme: the four terms and the script's README line.
  if (!['- **Git-env canary** —', '- **Window** —', '- **Git-env hold** —', '- **Git-env ack** —'].every((k) => context.includes(k)) ||
    !collapse(readme).includes("`skills/execute/scripts/git-env-canary.py` is the lead's git-env canary")) fails.push('context-readme')
  return [...new Set(fails)]
}

test('the git-env canary holds at every site, consumer and record', () => {
  assert.deepEqual(check(real), [])
})

// ---- controls: each mutates the real text in one place and must fail with exactly its rule ---------------------

const RULES = ['marker-tie', 'arm-sites', 'check-sites', 'check-all-sites', 'integrate-check', 'prepare-cases', 'step11-halt',
  'lane-free', 'race-gitenv', 'race-followon', 'drop-guard', 'merge-result', 'exit-rule', 'no-verdict', 'owner-closeout', 'status', 'schedule',
  'repair', 'adr', 'context-readme', 'owner-refusal', 'mark-started-arm', 'miss', 'scope', 'no-auto-ack', 'lane-exit', 'bare-restore',
  'canary-flags']
const CONTROLLED = new Set()
function edit(text, from, to) {
  assert.ok(text.includes(from), `control setup: ${from.slice(0, 80)} not found`)
  return text.replace(from, to)
}
const only = (key, from, to, rule, label) => {
  CONTROLLED.add(rule)
  assert.deepEqual(check({ ...real, [key]: edit(real[key], from, to) }), [rule], label)
}

test('control: an exit 4 that halts, or a RACE that acts on it, fails no-verdict', () => {
  only('execute', 'It never halts, needs no ack', 'It halts, needs no ack', 'no-verdict', 'exit 4 halts')
  only('execute', 'and re-runs the re-verify with the lane held (the canary arm first); the completion', 'and runs `mark-done`; the completion', 'no-verdict', 'RACE acts on 4')
  only('execute', 'is reconciled with `--no-verdict`, so', 'is reconciled, so', 'no-verdict', 'integrate merges on 4')
})

test('control: status without the log section, or a literal marker in the canary, fails marker-tie', () => {
  only('status', `rollout note's \`${LOG}\` that no later`, "rollout note's log that no later", 'marker-tie', 'status')
  only('canary', 'KINDS = (', `X = "${TRIP}"\nKINDS = (`, 'marker-tie', 'literal copy')
})

test('control: each arm site without its arm fails arm-sites', () => {
  only('execute', `${MS12} (*Run record*`, 'the `started:` stamp (*Run record*', 'arm-sites', 'step 1.2')
  only('execute', MS13, 'the `started:` stamp with the `--start` that routing chose', 'arm-sites', 'step 1.3')
  only('execute', `then ${MSRS}, then`, 'then', 'arm-sites', 'room-stop resume')
  only('execute', ', then the canary arm (§ 4.5 *Git-env canary*, `--kind task`; a non-zero exit halts and resumes nothing), then, when', ', then, when', 'arm-sites', '§ 3.7')
  only('execute', ' then the canary arm (§ 4.5 *Git-env canary*: `--kind task`, or `integrate` for an integrate call, with `--resume`; a non-zero exit halts and resumes nothing), then resume once', ' then resume once', 'arm-sites', '§ 5')
  only('execute', 'then the canary arm (*Git-env canary*: `--kind race-verify`;', 'then (', 'arm-sites', 'RACE')
})

test('control: a Lost call resume reconciled with no check, or a lenient re-check, fails check-sites', () => {
  only('execute', ' When the resume returns a row, run the canary `check` for the resume\'s window first (*Git-env canary*: the kind it armed, `task` or `integrate`); a non-zero exit halts, but the row is still reconciled whatever the exit. Then reconcile the row it returns,',
    ' Reconcile the row it returns,', 'check-sites', 'lost call resume')
  only('execute', ' Check each window once: `check` on a closed window (a tombstone an earlier window of the same slug and kind left) is the Bookkeeping miss `record not armed`, because the owner holds at its own check, so that window was never armed: it runs the state check and trips only when that fails.', '', 'check-sites', 'record not armed')
})

test('control: step 2 reconciling before its check fails check-sites', () => {
  only('execute', '2. **A task call returns.** Run the canary `check` for its window first (*Git-env canary*: `--kind task`); a non-zero exit halts, but the row is still reconciled whatever the exit. Reconcile its row (§ 6),',
    '2. **A task call returns.** Reconcile its row (§ 6),', 'check-sites', 'step 2')
})

test('control: a revert PR routed like the task\'s under a hold fails merge-result', () => {
  only('execute', "A revert PR's result (*The RACE revert*) takes its own hold route: 2 or 70 → halt, with no `## Race log` line; `failed:git-env:<rc>` → the exit rule; every other code, 0, 5 and 6 included, does nothing, and the revert stays pending",
    "A revert PR's result takes the same hold route", 'merge-result', 'no revert-PR list')
})

test('control: a miss that trips by itself, or a state check with one reading, fails miss', () => {
  only('execute', 'It observed nothing, so it never trips by itself:', 'It observed nothing, yet it trips:', 'miss', 'trips by itself')
  only('execute', ', which must equal one of the readings (a forged', ' (a forged', 'miss', 'no T == L')
})

test('control: a lane trip that holds the whole rollout, or a scope the status flag ignores, fails scope', () => {
  only('execute', 'Any other trip holds the lane: `next` lists it in `laneHold`,', 'Any other trip holds the whole rollout too: `next` lists it in `laneHold`,', 'scope', 'lane as whole')
  only('status', "by each entry's `scope`", 'by the log', 'scope', 'status scope')
})

test('control: a Companion that acks, or an ack written outside cmd_ack, fails no-auto-ack', () => {
  only('execute', ", and the Companion may gather its evidence and notify him (ADR 0048), never ack it", ', and the Companion acks it once the evidence is clean', 'no-auto-ack', 'companion acks')
  only('canary', 'def cmd_retire(ctx, args):', 'def _auto(ctx):\n    return RR.GIT_ENV_ACK_MARK\n\n\ndef cmd_retire(ctx, args):', 'no-auto-ack', 'a second ack writer')
})

test('control: an exit 9 that halts, or no failed:git-env:9 row, fails lane-exit', () => {
  only('execute', "It never halts and needs no question: the loop goes back to step 1,", 'It halts:', 'lane-exit', '9 halts')
  const row = real.execute.split('\n').find((l) => l.startsWith('   | `failed:git-env:9` |'))
  only('execute', row + '\n', '', 'lane-exit', 'no 9 row')
})

test('control: a bare-only restore exempted from the in-flight wait fails bare-restore', () => {
  only('repair', 'never restore with anything in flight, `--bare-only` included,', 'never restore with anything in flight (`--bare-only` aside: it moves no ref),', 'bare-restore', 'the Don\'t exempts it')
  only('repair', '; it runs only once no Workflow call or background Integration command of the rollout is in flight (a bare\n  checkout reaches every linked worktree, so running calls finish first)', '', 'bare-restore', '(b) runs it at once')
})

test('control: a merge hold release without check-all fails check-all-sites', () => {
  only('execute', "re-runs § 2.5, then the canary's `check-all` (a non-zero exit halts and releases nothing), and then step 4's", "re-runs § 2.5 and then step 4's", 'check-all-sites', 'hold release')
})

test('control: an integrate return that drops "whatever the exit" fails integrate-check', () => {
  only('execute', 'then reconcile the row whatever the exit, exactly as at step 2', 'then reconcile the row, exactly as at step 2', 'integrate-check', 'integrate')
  only('execute', 'with `--no-verdict` after any non-zero check', 'after any non-zero check', 'integrate-check', 'integrate --no-verdict')
})

test('control: the old "an Integration log line makes it case (ii)" wording fails prepare-cases', () => {
  const lane = real.execute.split('\n').find((l) => l.startsWith('- **The lane-free rule.**'))
  const from = lane.slice(lane.indexOf('**case (ii)**'), lane.indexOf('; and **`trouble []`**'))
  only('execute', from, 'an Integration log line makes it case (ii)', 'prepare-cases', 'old wording')
})

test('control: Lost call without its under-hold sentence fails step11-halt', () => {
  const held = real.execute.split('\n').find((l) => l.startsWith('- Under a git-env hold (`gitEnvHold` non-empty, step 1.1), *Lost call*')) + '\n'
  only('execute', held, '',
    'step11-halt', 'lost call')
})

test('control: the verify route arming before its push, a verify trip back in case (i), or an undo after it fails its rule (p54-15)', () => {
  {   // the push moved after the arm: two edits, one rule
    const swapped = edit(edit(real.execute, 'then `commands.push`. Push refused', 'then the push. Push refused'), '`--kind verify`): a non-zero arm',
      '`--kind verify`), then `commands.push`: a non-zero arm')
    CONTROLLED.add('arm-sites')
    assert.deepEqual(check({ ...real, execute: swapped }), ['arm-sites'], 'arm before the push')
  }
  only('execute', '**case (i)** when the PR head is still the anchor (the integrate arm before any push;',
    '**case (i)** when the PR head is still the anchor (a verify-arm or verify-check trip after `undo`; the integrate arm before any push;', 'prepare-cases', 'verify trip in case (i)')
  only('execute', ', with no `undo` (M is pushed: `lead-integrate.py undo` runs only before the push).', ', then `lead-integrate.py undo`.', 'lane-free', 'undo after a verify trip')
  only('execute', ', the exit-12 re-run and the 143/130/129/missing-sentinel re-run)', ' and the 143/130/129/missing-sentinel re-run)', 'check-all-sites', 'no exit-12 re-run')
})

test("control: the lane-free rule without Lost call's integrate arm fails lane-free", () => {
  only('execute', "*Lost call*'s `integrate` arm, the verify arm", 'the verify arm', 'lane-free', 'lost call arm')
})

test('control: each RACE site or in-flight definition without its git-env halt fails race-gitenv', () => {
  only('execute', 'on a non-zero exit append `- <now> [[<slug>]] re-verify not run: git-env halt` to the `## Race log`, launch nothing and halt', 'on a non-zero exit launch nothing and halt', 'race-gitenv', 'race arm')
  only('execute', 'on a non-zero check append `- <now> [[<slug>]] re-verify stopped: git-env halt (rc <rc|absent>)` to the `## Race log`, never', 'on a non-zero check never', 'race-gitenv', 'race check')
  only('execute', "5 → the `## Race log` line only, `- <now> [[<slug>]] <the script's RACE line>; re-verify not run: git-env halt`;", '5 → the `## Race log` line only;', 'race-gitenv', 'exit 5')
  only('status', 'It turns undecided too once a `## Race log` line naming it carries\n  `git-env halt`', 'It turns undecided too once a `## Race log` line names it', 'race-gitenv', 'status in flight')
  only('repair', ' A git-env halt ends it too:', ' A halt ends it too:', 'race-gitenv', 'repair § 1')
  only('repair', '. So is one whose `## Race log` carries a `git-env halt` line naming it, or whose owner session shows a git-env halt (', '. So is one whose owner session shows a git-env halt (', 'race-gitenv', 'repair § 2 row')
})

test('control: the follow-on reading moved into § 3c fails race-followon', () => {
  const s = 'For this slug only, absent means the re-verify\n  never ran, or was skipped or stopped by the git-env halt, not a red result; `0` means it ran green but the\n  lead never acted on it.'
  const moved = edit(edit(real.repair, s, ''), 'was never re-verified: say so.\n', `was never re-verified: say so. ${s.replace(/\n {2}/g, ' ')}\n`)
  CONTROLLED.add('race-followon')
  assert.deepEqual(check({ ...real, repair: moved }), ['race-followon'], 'moved into § 3c')
})

test('control: § 3e option (a) without --drop-local, or (b) without --bare-only, fails drop-guard', () => {
  only('repair', '  `--drop-local <the B sha shown>` only when that range was shown non-empty.', '  nothing more.', 'drop-guard', 'no drop-local')
  only('repair', ' --default B --bare-only`:', ' --default B`:', 'drop-guard', '(b) a full restore')
})

test('control: no failed:git-env row, or heartbeat clause (4) reworded, fails merge-result', () => {
  const row = real.execute.split('\n').find((l) => l.startsWith('   | `failed:git-env:3` |'))
  only('execute', row + '\n', '', 'merge-result', 'no row')
  only('execute', '   | `failed:git-env:<any other rc>` | Halt with `reason="git-env canary failed"`', '   | `failed:git-env:<any other rc>` | Halt with `reason="git-env trip: the shared checkout changed"`', 'merge-result', 'a canary failure misreported as a trip')
  only('execute', "printf 'failed:git-env:%s\\n' \"$c\"", "printf 'failed:git-env\\n'", 'check-all-sites', 'the backoff dropping the exit')
  only('execute', 'act on it as §4.5 would; otherwise do nothing more.', 'act on it; otherwise do nothing more.', 'merge-result', 'heartbeat bytes')
})

test('control: § 7 without the canary-failed reason fails exit-rule', () => {
  only('execute', ', `reason="git-env canary failed"` on anything else — a **designed** stop', ' — a **designed** stop', 'exit-rule', '§ 7')
})

test('control: the close-out rule losing "stricter than S9" fails owner-closeout', () => {
  only('execute', "land.sh's `closeout_shaped` paths, stricter than S9: no merge commit and no empty commit", "land.sh's `closeout_shaped` paths", 'owner-closeout', 'stricter')
})

test("control: status's action 7 without the git-env trip fails status", () => {
  only('status', "   An unacked git-env trip (§ 3's Git-env trip flag) is an open escalation too → `/thread:repair [[<rollout>]]`,\n   ahead of every reinstate or resume: only its § 3e ack, on Lachy's word, lifts the hold.", '  ', 'status', 'action 7')
})

test('control: schedule without the intended-write sentence fails schedule', () => {
  only('schedule', ' That write is intended: it records evidence that a window changed.', '', 'schedule', 'intended')
})

test('control: a repair hand-off not held behind a bare git-env hold, or held behind a lane one, fails repair', () => {
  only('repair', '`gitEnvHold` entry with `scope: rollout` (a bare checkout; § 3e: report it and stop there), ', '', 'repair', 'hand-off')
  only('repair', 'a git-env trip with `scope: lane` (§ 3e) or an', 'an', 'repair', 'hand-off held by a lane trip')
  only('repair', '**3e — a git-env trip', '**3d — a git-env trip (old label).**\n\n**3e — a git-env trip', 'repair', 'a second 3d label')
  only('status', '(its git-env step, 3e)', '(its git-env step, 3d)', 'repair', 'status names the step 3d')
  only('repair', ' (§ 3e hands it to § 3c) |', ' |', 'repair', '§ 2 RACE row')
})

test('control: an ADR bullet without the upgrade gap fails adr', () => {
  only('adr', 'and the upgrade path:', 'and', 'adr', 'upgrade')
})

test('control: an exit-3 row without mark-integrating, no step-3 exit-1 route or an integrating:-only owner rule fails owner-refusal', () => {
  const row3 = real.execute.split('\n').find((l) => l.startsWith('   | 3 | '))
  only('execute', row3, row3.replace('`mark-integrating`, ', ''), 'owner-refusal', 'exit-3 row')
  const exit1 = real.execute.split('\n').find((l) => l.startsWith('   - **exit 1**'))
  only('execute', exit1 + '\n', '', 'owner-refusal', 'step-3 exit 1')
  const owner = real.execute.split('\n').find((l) => l.startsWith('- **The owner rule.**'))
  only('execute', owner, "- **The owner rule.** A window can only be open while its vault owner holds: a task call's note reads `in_progress`; an integrate call's, a verify's or a RACE re-verify's note carries `integrating:`. Once the owner no longer holds, any canary verb compares the window once and closes it, so a hard pause's TaskStop'd calls, a crash between `arm` and launch and a dead call's window all end.", 'owner-refusal', 'owner rule reverted')
})

test("control: mark-started's arm bullet without 'before any write' or its refusals, the Window term without mark-started, or an arm flag put back fails mark-started-arm", () => {
  const b = real.execute.split('\n').find((l) => l.startsWith("- **mark-started's arm (p26-3).**"))
  assert.ok(b && b.includes('before any write'), 'control setup: the bullet')
  only('execute', b, b.replace('before any write', 'after its writes'), 'mark-started-arm', 'bullet')
  only('execute', 'a `Project root` that is not a directory or cannot be stat\'ed, or', 'or', 'mark-started-arm', 'a missing root not refused')
  assert.deepEqual(check({ ...real, execute: edit(real.execute, MS13, MS13.replace('<rollout-note>`', '<rollout-note> --arm-repo <repoPath> --arm-default <B>`')) }),
    ['arm-sites', 'mark-started-arm'], 'step 1.3 with the flags')
  only('context', 'armed by `mark-started` itself', 'armed before its launch', 'mark-started-arm', 'Window term')
})

test('control: a canary line typing --repo or --default, the old template, no run-instead, or a prepare typing --default fails canary-flags (p70-5)', () => {
  only('execute', 'python3 "$gc" arm --rollout <rollout-note> --slug <slug> --kind <kind>', 'python3 "$gc" arm --rollout <rollout-note> --repo <repoPath> --default <B> --slug <slug> --kind <kind>', 'canary-flags', 'block line with flags')
  only('execute', '# one line per call\n', 'python3 "$gc" <verb> --rollout <rollout-note> <its flags: --repo <repoPath> --default <B>>\n', 'canary-flags', 'old template')
  only('execute', '`arm` and `check` add `--slug <slug>', '`arm` and `check` add `--repo <repoPath> --default <B> --slug <slug>', 'canary-flags', 'paragraph types them')
  only('execute', ' and, when the call without it means the same, `run instead:` the one command to run.', '.', 'canary-flags', 'no run instead')
  only('execute', 'lead-integrate.py prepare --repo <repoPath> --slug <slug> --note', 'lead-integrate.py prepare --repo <repoPath> --slug <slug> --default <B> --note', 'canary-flags', 'prepare with --default')
})

test('control: no README line fails context-readme', () => {
  only('readme', "`skills/execute/scripts/git-env-canary.py` is the lead's git-env canary", '`x` is something', 'context-readme', 'readme')
})

test(`the rules are all named (${RULES.length}) and each has a control`, () => {
  assert.deepEqual(RULES.filter((r) => !CONTROLLED.has(r)), [])
})
