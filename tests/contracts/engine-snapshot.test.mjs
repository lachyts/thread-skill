// A rollout runs on its Engine snapshot (ADR 0043, p29-1). Pins the prose an LLM lead follows: the four rollout
// verbs hand over to the rollout's engine root by a git `ident` prose id (never a disk hash), schedule cuts first
// and runs a prior's commands from the prior's own root, execute § 1.5 moves a rollout only by `move.due` (an unstamped
// note's first stamp included; a sign-off pause never moves), the completion ceremonies retire snapshots after the commit, a Leg's close re-resolves when its
// snapshot was retired, and the glossary and ADR say the same. The Engine catch-up (ADR 0084 d5, p54-14): § 1.5's due
// rows, its resolve from `<root>`, the self-Reinstate as a § 1 entry of its own, a parallel failed move that aborts and
// goes on while a Reinstate's still halts, the serial bullet, § 4.5 step 5's arm, the heartbeat's exception and (2d), and
// § Pausing's abort before his stamp; tests/engine-catch-up.test.sh pins the mechanics. The mechanics are pinned by tests/engine-snapshot.test.sh.
// A compaction (ADR 0085 d3 and d4, p55-4): § 1.5's *After a compaction* bullet (the gate rule, the three stops that defer,
// what `told` keeps owed, the `--gated` sentence), clause (2e)'s place in the heartbeat (execute-run-record.test.mjs's B2
// pins its text), § 2.7, § 2.8, *Cold resume* and Room stop item 9 naming the re-entry, the Codex residual, the `--by`
// row, engine-snapshot.md's count-file paragraph and the hook's entry in hooks/hooks.json;
// skills/execute/tests/reconcile-rollout-compactions.test.sh pins the mechanics.
// The Lead hand-over (ADR 0085 d3, d5, d6, d9, p55-5): § 4.5's paragraph and its constant equal to reconcile-rollout.py's,
// step 1.1's `--running` from /workflows, step 5's arm (its /workflows gate and the bound's stop), D17's order, the
// heartbeat's clause (2) branch before "under any other pause", § Pausing's abort before his stamp, the Don'ts line,
// *Lead error*'s four site rules, CONTEXT.md's entry and ADR 0085's Status with its Chorus block;
// skills/execute/tests/reconcile-rollout-hand-over.test.sh pins the mechanics.
// The held move (ADR 0090 § p72-13): engine-snapshot.md's section (its one rule, read twice, forward only, the live root),
// § 1.5's one sentence that names it and gives it to nobody else, and the glossary's and ADR 0043's exception;
// tests/engine-snapshot.test.sh's M2 pins the mechanics.
//
// Same shape as tests/contracts/execute-signed-gate.test.mjs: every rule lives in one function, check(texts), which
// returns named failures, so the real tree and the controls run through identical logic; each control swaps one
// text in one place and must fail with exactly its rule. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, FENCE, read, section } from '../lib/contract-text.mjs'

const VERBS = ['schedule', 'execute', 'status', 'repair']
const real = {
  attrs: read('.gitattributes'),
  doc: read('skills/_shared/engine-snapshot.md'),
  schedule: read('skills/schedule/SKILL.md'),
  execute: read('skills/execute/SKILL.md'),
  status: read('skills/status/SKILL.md'),
  repair: read('skills/repair/SKILL.md'),
  legs: read('skills/execute/legs.md'),
  close: read('skills/close/SKILL.md'),
  pluginRoot: read('skills/_shared/plugin-root.md'),
  context: read('CONTEXT.md'),
  adr: read('docs/adr/0043-a-rollout-runs-on-its-engine-snapshot.md'),
  tpl: read('skills/schedule/rollout-template.md'),
  serialTpl: read('skills/schedule/serial-rollout-template.md'),
  hooks: read('hooks/hooks.json'),
  rr: read('skills/execute/scripts/reconcile-rollout.py'),
  adr85: read('docs/adr/0085-a-rollouts-lead-hands-over-at-its-second-compaction.md'),
}

// The prose-id marker: bare in a tree checked out before the attribute, expanded in every later checkout.
const MARKER = /\$Id(?:: [0-9a-f]{40,64} )?\$/
const MARKERS = new RegExp(MARKER.source, 'g')
const unfenced = (text) => {
  let fence = false
  return text.split('\n').filter((l) => { if (FENCE.test(l)) { fence = !fence; return false } return !fence })
}
const before = (hay, a, b) => hay.indexOf(a) >= 0 && hay.indexOf(b) >= 0 && hay.indexOf(a) < hay.indexOf(b)
const lineIndex = (text, re) => text.split('\n').findIndex((l) => re.test(l))
const entry = (context, term) => collapse(context.split('\n- **').find((p) => p.startsWith(`${term}**`)) ?? '')

function check(t) {
  const fails = []
  const fail = (rule) => { if (!fails.includes(rule)) fails.push(rule) }

  // ident: the four verbs carry git's ident attribute; the existing *.sh line is kept.
  for (const v of VERBS) if (!t.attrs.split('\n').includes(`skills/${v}/SKILL.md ident`)) fail('ident')
  if (!t.attrs.split('\n').includes('*.sh text eol=lf')) fail('ident')

  // prose-id: one marker per file, outside any fence, on its prose-id line; its hand-over command passes
  // --prose-id; the doc says a bare marker is no id and only the followed text's id counts; nothing compares a hash.
  for (const v of VERBS) {
    const text = t[v]
    const hits = text.match(MARKERS) ?? []
    const lines = unfenced(text).filter((l) => MARKER.test(l))
    if (hits.length !== 1 || lines.length !== 1 || !lines[0].includes("This text's prose id: `") ||
      !lines[0].includes('pass its hex as `--prose-id`; when it shows no hex, pass none')) fail('prose-id')
    const handOver = v === 'schedule' ? 'engine-snapshot.py cut --verb schedule --prose-id <id>'
      : `engine-snapshot.py resolve --rollout <rollout-note> --verb ${v} --prose-id <id>`
    if (!text.includes(handOver)) fail('prose-id')
  }
  const doc = collapse(t.doc)
  if (!doc.includes('a bare `$Id$` (no hex) is no id') ||
    !doc.includes('Only the id carried by the text being followed counts, never a hash of a file on disk')) fail('prose-id')
  for (const text of [t.doc, ...VERBS.map((v) => t[v])]) {
    if (/compar\w*[^.\n]*SKILL\.md[^.\n]*hash/i.test(text) || /hash[^.\n]*session root[^.\n]*SKILL\.md/i.test(text)) fail('prose-id')
  }

  // schedule: the cut block comes before § 0 and stops on any exit but 0 and 4; the prior's root rule names the
  // Primary for an unstamped prior; step 6 and S5 adopt each note they write.
  const sch = t.schedule
  const iCut = lineIndex(sch, /^### Cut the Engine snapshot, first/)
  const i0 = lineIndex(sch, /^### 0\. /)
  const cut = collapse(section(sch, /^### Cut the Engine snapshot, first/) ?? '')
  if (iCut < 0 || i0 < 0 || iCut > i0 || !cut.includes('**Exit 4**') || !cut.includes('**Any other exit** stops the run before anything is written') ||
    !cut.includes('`timeout: 600000`')) fail('schedule')
  const s0 = collapse(section(sch, /^### 0\. /) ?? '')
  if (!s0.includes("**The prior's root (ADR 0043).**") || !s0.includes('the Primary for an unstamped prior') ||
    !s0.includes('engine-snapshot.py resolve --rollout <the prior note where it sits>')) fail('schedule')
  const s6 = collapse(section(sch, /^### 6\. /) ?? '')
  const serial = collapse(section(sch, /^## Serial path/) ?? '')
  if (!s6.includes('engine-snapshot.py adopt --rollout') || !serial.includes('engine-snapshot.py adopt --rollout')) fail('schedule')

  // execute: § 1.5 before § 2; move.due for both shapes; nothing else cuts; the handle drop at a moved Reinstate;
  // retire after the ceremony's commit, before its /thread:close; § 5's scriptPath from the engine root.
  const ex = t.execute
  const i15 = lineIndex(ex, /^### 1\.5\. Engine snapshot \(ADR 0043\)/)
  const i2 = lineIndex(ex, /^### 2\. /)
  const s15 = collapse(section(ex, /^### 1\.5\. /) ?? '')
  if (i15 < 0 || i2 < 0 || i15 > i2) fail('execute')
  if (!s15.includes('`move.due`') || !s15.includes('a hard-paused parallel note') || !s15.includes('a Leg closed `stopped`') ||
    !s15.includes('A launch, a heartbeat, a cold resume, a Stage re-send or a repair hand-off cuts no snapshot')) fail('execute')
  // an unstamped note's first stamp: § 1.5 stamps it at its moment, the cut a Leg's own; § 4.5 drops handles on it too
  if (!s15.includes('which the cut and adopt below stamp') ||
    !s15.includes("that cut is the Leg's, never the launch's or the hand-off's")) fail('execute')
  if (!s15.includes('**Exit 2** (a usage error') || !s15.includes('reason="engine snapshot resolve failed"') ||
    !s15.includes('a lead never goes on to § 2 from the rendered root')) fail('execute')
  const s45 = collapse(section(ex, /^### 4\.5\. /) ?? '')
  if (!s45.includes("drop this session's runIds and signed-gate handles from the old snapshot's calls") ||
    !s45.includes("§ 1.5's adopt printed `changed: true`")) fail('execute')
  if (!before(s45, '**Retire unneeded snapshots**', '**Close out the associated thread, last:**') ||
    !before(s45, 'commit -m <msg> --', '**Retire unneeded snapshots**')) fail('execute')
  const s5 = collapse(section(ex, /^### 5\. /) ?? '')
  if (!s5.includes("`${CLAUDE_PLUGIN_ROOT}` here is the rollout's engine root") || !s5.includes('the heartbeat prompt\'s command text')) {
    fail('execute')
  }

  // execute-pointers: every exit-2 route a guard can take points at the re-run rule.
  const s7 = collapse(section(ex, /^### 7\. /) ?? '')
  const PTR = 'starts `engine-snapshot:`'
  if (!s45.includes(`except an exit 2 whose stderr line ${PTR}`) || !s45.includes(`| 2 | When its stderr line ${PTR}`) ||
    !s45.includes(`Any \`lead-integrate.py\` exit 2 whose stderr line ${PTR} is re-run once from the root it names`) ||
    !s7.includes('an exit 2 whose stderr line starts `engine-snapshot:` is no halt') ||
    !s7.includes('exits 2 with neither an `engine-snapshot:` nor a `task note unreadable:` line')) {
    fail('execute-pointers')
  }

  // sign-off: § 1.5, the § 4.5 Reinstate's sign-off sentence and § Pausing's sign-off paragraph each say it never moves.
  const pausing = collapse(section(ex, /^## Pausing \+ reinstating a rollout/) ?? '')
  const reinstate = collapse(ex.split('\n').find((l) => l.includes('A note that also carries `paused_for: sign-off` (step 5')) ?? '')
  const signOffPara = collapse(ex.split('\n').find((l) => l.startsWith('**A sign-off pause** (§ 4.5 step 5')) ?? '')
  if (!s15.includes('**A sign-off pause** (`paused_for: sign-off`) never moves') ||
    !reinstate.includes('(step 5\'s sign-off form; it never moves the Engine snapshot, § 1.5)') ||
    !signOffPara.includes('It never moves the Engine snapshot (§ 1.5)') || !pausing.includes('It never moves the Engine snapshot')) fail('sign-off')

  // doc: engine-snapshot.md cites plugin-root.md, states the toplevel test, the sign-off rule, the archived grace and
  // the Leg close's re-resolve.
  const refusal = collapse(section(t.doc, /^## The refusal rule/) ?? '')
  const another = collapse(section(t.doc, /^## Another rollout's commands/) ?? '')
  if (!refusal.includes('`reconcile-rollout.py`, every verb but `status`, `fold-journals`, `moving`, `join`, `prove` and `felt-check`') ||
    !refusal.includes('a task-keyed verb with `--rollout` left off') || !another.includes("orient-all's Sign-off") ||
    !another.includes("status's Carried line") || !another.includes("the session's own root") ||
    // p83-1: schedule's Pre-flight runs `place` from the session's own root, so the unguarded list names it.
    !/`decided-for-you`, `place` and `log`, `estate-rank\.py rank`\) run from the session's own root: they are unguarded/.test(another)) fail('doc')
  if (!t.doc.includes('`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`') ||
    !doc.includes('The plugin root counts only when it is the toplevel of its own work tree') ||
    !doc.includes('A sign-off pause never moves') || !doc.includes('its reinstate keeps the signed-gate handles') ||
    !doc.includes('archived [[<slug>]] within 24h') ||
    !doc.includes('A Leg\'s close re-resolves when its root no longer holds `skills/execute/scripts/leg.py`')) fail('doc')

  // legs: the header's engine root; § Complete step 4 retires, step 5 is still /thread:close; both templates' step 6.
  const legs = collapse(t.legs)
  const complete = (section(t.legs, /^## Complete/) ?? '').split('\n')
  const step4 = collapse(complete.find((l) => l.startsWith('4. ')) ?? '')
  const step5 = collapse(complete.find((l) => l.startsWith('5. ')) ?? '')
  if (!legs.includes("It is read from the chain's engine root") || !step4.includes('engine-snapshot.py retire') ||
    !step5.startsWith('5. `/thread:close`')) fail('legs')
  for (const tpl of [t.tpl, t.serialTpl]) {
    const s6l = tpl.split('\n').find((l) => l.startsWith('6. ')) ?? ''
    if (!s6l.includes('Then run `engine-snapshot.py retire` (engine-snapshot.md § Retirement).')) fail('legs')
  }

  // close: § Under a Leg runs leg.py from the engine root and re-resolves when that root no longer holds leg.py.
  const ul = collapse(section(t.close, /^## Under a Leg/) ?? '')
  if (!ul.includes('`${CLAUDE_PLUGIN_ROOT}/skills/_shared/engine-snapshot.md`') ||
    !ul.includes("runs from the rollout's engine root")) fail('close')
  if (!ul.includes('When that root no longer holds `skills/execute/scripts/leg.py`') ||
    !ul.includes('engine-snapshot.py resolve --rollout <note>` again and use the `root` it prints')) fail('close')

  // status: § 1 resolves first, reports an unusable snapshot and goes on; § 4's three Engine forms.
  const st1 = collapse(section(t.status, /^### 1\. /) ?? '')
  const st4 = collapse(section(t.status, /^### 4\. /) ?? '')
  if (!st1.includes('**Engine snapshot first (ADR 0043).**') || !st1.includes('`ENGINE SNAPSHOT UNUSABLE: <why>`') ||
    !st1.includes('go on from the session root')) fail('status')
  if (!st1.includes('`ENGINE SNAPSHOT RESOLVE FAILED: <its stderr line>` and stop, with nothing read from the rendered root')) fail('status')
  for (const form of ['`Engine: snapshot <sha12> (<a> ahead, <b> behind the Primary checkout at <head12>)`', '`Engine: Primary checkout (no snapshot)`',
    '`Engine: plugin cache <root> (no snapshot)`']) if (!st4.includes(form)) fail('status')

  // repair: § 1 resolves first; exit 3 stops the run with the remedy; a hand-off cuts nothing.
  const rp1 = collapse(section(t.repair, /^### 1\. /) ?? '')
  if (!rp1.includes('**Engine snapshot first (ADR 0043).**') || !rp1.includes('Exit 3 (the snapshot is gone, moved or edited) stops the run') ||
    !rp1.includes('a hand-off cuts nothing')) fail('repair')
  if (!rp1.includes('or any other exit but 0 and 3, stops it the same way') || !rp1.includes('nothing runs from the rendered root')) fail('repair')

  // plugin-root: the When-it-applies bullet and rule 1's engine-root sentence.
  const pr = collapse(t.pluginRoot)
  if (!pr.includes("read from that rollout's Engine snapshot after its hand-over") ||
    !pr.includes("A rollout's commands take their root from `${CLAUDE_PLUGIN_ROOT}/skills/_shared/engine-snapshot.md`")) fail('plugin-root')

  // context: Engine root; Reinstate's serial and sign-off sentences; Sign-off pause never moves; the Primary's toplevel.
  if (!entry(t.context, 'Engine root').includes('its **Engine snapshot**; for a note that names none, the **Primary checkout**') ||
    !entry(t.context, 'Reinstate').includes('the first Leg begun after a Leg closed `stopped`') ||
    !entry(t.context, 'Reinstate').includes("never a **Sign-off pause**'s reinstate") ||
    !entry(t.context, 'Reinstate').includes('An unstamped note is stamped at it') ||
    !entry(t.context, 'Sign-off pause').includes('never moves the Engine snapshot') ||
    !entry(t.context, 'Primary checkout').includes("The plugin root counts only as its own work tree's toplevel")) fail('context')

  // adr: the serial, sign-off and grace consequences, the prose id as the only evidence, and § Decision's unstamped stamp.
  // catch-up (p54-14): § 1.5 names it due and reads its move from <root>; a parallel failed move aborts and goes on, while
  // a Reinstate's failed cut still halts; the serial bullet; nothing else cuts but its own move; step 5's arm; the
  // heartbeat's clause (2) exception and (2d); § Pausing aborts first; CONTEXT's entry is built; ADR 0043 is amended.
  const hb = collapse(ex.split('\n').find((l) => l.startsWith('> ROLLOUT-HEARTBEAT')) ?? '')
  const ce = entry(t.context, 'Engine catch-up')
  if (!s15.includes("and an Engine catch-up's own move (ADR 0084 d5): a parallel note under `paused_for: catch-up` with an open drain or take line in its `## Catch-up log`, or a serial chain's open take with no Leg open") ||
    !s15.includes("**An Engine catch-up's move is read from `<root>`.** When the note carries `paused_for: catch-up` and the resolve above printed `same: false`, run resolve once more from the root it printed, `python3 <root>/skills/_shared/scripts/engine-snapshot.py resolve` with the same flags") ||
    !s15.includes("The lead's self-Reinstate (§ 4.5 step 5's `catch-up` arm) is a § 1 entry of its own, so its once-per-invocation move is its own.") ||
    !s15.includes("is no halt: run `python3 <root>/skills/execute/scripts/reconcile-rollout.py catch-up --rollout <rollout-note> --abort --why \"<its first stderr line>\"` (Bash tool `timeout: 600000`), then carry on from the old `<root>`") ||
    !s15.includes('Any other cut exit, or a failed adopt, is a write-nothing halt') ||
    !s15.includes('**An Engine catch-up (serial).** With `move.due` false and no Leg open') ||
    !s15.includes('only `move.due` moves a rollout, an Engine catch-up\'s own move, its `move.due`, included.') ||
    !s45.includes("`catch-up` → an Engine catch-up drained (*Engine catch-up*): `CronDelete` this rollout's heartbeat if one is registered") ||
    !s45.includes("re-enter § 1 in this same turn as a self-Reinstate, no ROLLOUT-STATUS halted line: § 1.5's resolve, cut and adopt from `<root>` (its catch-up paragraph), then § 2's `record-entry --by catch-up`, then the Reinstate's `clear-pause`") ||
    !hb.includes('when it also carries `paused_for: catch-up` (an Engine catch-up\'s move, the lead\'s own, execute § 4.5 *Engine catch-up*), CronDelete this cron and re-enter /thread:execute [[<rollout-slug>]] at § 1') ||
    !hb.includes('(2d) Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py catch-up --rollout <the rollout note\'s path> || true`') ||
    !before(pausing, '**His pause over an Engine catch-up.**', '**Soft pause (default).**') ||
    !pausing.includes('before the soft pause\'s stamp, and before hard-pause step 1, run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py catch-up --rollout <rollout-note> --abort --why "his pause"`') ||
    !ce.includes('built by p54-14') || ce.includes('not yet built') ||
    !collapse(t.adr.split('\n').find((l) => l.startsWith('Status:')) ?? '').includes('*(Amended by ADR 0084 d5, 2026-11-18, p54-14: the one mid-run move, an Engine catch-up')) fail('catch-up')

  // compaction (ADR 0085 d3 and d4, p55-4): § 1.5's bullet says what the hook does, the gate rule, the stops that defer
  // and what stays owed; clause (2e) sits between (2d) and (3) (its text is execute-run-record.test.mjs's B2); § 2.7,
  // § 2.8, Cold resume and Room stop item 9 name the re-entry; the Codex residual; the --by row; the doc's count-file
  // paragraph (told, the unit); hooks.json's one SessionStart entry.
  const after = collapse(ex.split('\n').find((l) => l.startsWith('- **After a compaction.** (ADR 0085 d3 and d4)')) ?? '')
  const i2d = hb.indexOf('(2d) Run')
  const i2e = hb.indexOf('(2e) Run')
  const i3 = hb.indexOf('(3) Lost calls')
  const COMPACTION = [
    [after, 'The plugin\'s SessionStart hook (`hooks/rollout-compaction.py`, matcher `compact`) counts each compaction of the session the Run record\'s latest `lead-entry` names'],
    [after, 'read `<root>/skills/execute/SKILL.md` as a file, whatever `prose.identical` said'],
    [after, 'The re-entry continues this run with the flags it was started with: a `--gated` run stays gated.'],
    [after, "**The gate rule:** a compaction's re-entry, ordered by the hook's line or by heartbeat clause (2e), is no entry point. It runs this section's `resolve`, § 2's lines and `record-entry --by heartbeat`, § 2.5 and § 2.6; it does not run § 2.7 or § 2.8."],
    [after, '**Under a stop the re-entry is owed, never dropped.** While his pause stands (a `paused:` stamp, or an open `paused` line in the Run record), a room stop stands (§ Room stop) or a halt is open, the compaction is still counted, the line says to start nothing now'],
    [after, "The count file's `told` records how many counted compactions have had their re-entry ordered with no stop standing, or taken at the entry that ended the stop, so what is owed survives the stop"],
    [collapse(section(ex, /^### 2\.7\. /) ?? ''), "A compaction's re-entry (§ 1.5 *After a compaction*) is no entry point either, so § 2.7 does not run on it; an entry someone else opens after a compaction keeps its own rule here."],
    [collapse(section(ex, /^### 2\.8\. /) ?? ''), 'never on a heartbeat, driver, compaction re-entry (§ 1.5 *After a compaction*), completion notification'],
    [s45, "(§ 2.7's entry rule; the heartbeat re-entry and a compaction's re-entry do not)"],
    [s45, "| a compaction's re-entry (§ 1.5 *After a compaction*) | `heartbeat` |"],
    [collapse(ex.split('\n').find((l) => l.startsWith('9. **The resume.**')) ?? ''), 'When a compaction came while the room stop stood (§ 1.5 *After a compaction*), the lead reads `<root>/skills/execute/SKILL.md` as a file before this entry and takes it from § 1 of that text, whoever opens it'],
    [collapse(section(ex, /^## Native runtime binding/) ?? ''), "a session-driven Codex lead's compactions are neither counted nor ordered back to § 1"],
    [doc, 'a missing or invalid `told` reads 0'],
    [doc, 'only when its time falls in a span that opens at a `lead-entry` of the session and closes at the next `lead-entry` of anything else'],
    [doc, 'a file of another `version` is never overwritten and nothing is ordered from it'],
  ]
  let starts = null
  try { starts = JSON.parse(t.hooks).hooks.SessionStart } catch { starts = null }
  const hook = Array.isArray(starts) && starts.length === 1 ? starts[0] : null
  if (COMPACTION.some(([hay, needle]) => !hay.includes(needle)) || !(i2d >= 0 && i2d < i2e && i2e < i3) ||
    hook?.matcher !== 'compact' || hook.hooks?.length !== 1 ||
    hook.hooks[0].command !== 'python3 "${CLAUDE_PLUGIN_ROOT}/hooks/rollout-compaction.py"') fail('compaction')

  // hand-over (ADR 0085 d3, d5, d6, d9, p55-5): § 4.5's paragraph names the engine's own constant; D4's three sentences
  // (step 1.1's --running from /workflows, the arm's gate, the bound's stop); D17's order; the heartbeat branch, before
  // "under any other pause"; § Pausing's abort first; the Don'ts line; Lead error's four site rules; CONTEXT; ADR 0085.
  const exLine = (head) => collapse(ex.split('\n').find((l) => l.startsWith(head)) ?? '')
  const lho = exLine('**Lead hand-over (ADR 0085 d3, d5, d6, d9).**')
  const k = (t.rr.match(/^LEAD_HANDOVER_COMPACTIONS = (\d+)$/m) ?? [])[1]
  const step11 = exLine('   1. Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py next')
  const guard5 = exLine('   5. **Halt guard (last).**')
  const leRead = exLine('**A Lead error is read first**')
  const donts = collapse(section(ex, /^## Don'ts/) ?? '')
  const branch = 'when it carries `paused_for: hand-over` (a Lead hand-over, execute § 4.5 *Lead hand-over*), re-enter /thread:execute [[<rollout-slug>]] §4.5 step 1 with `--running` the slugs /workflows lists in flight for this rollout and take its `hand-over` halt to step 5\'s `hand-over` arm, never CronDelete this cron before that arm does, and never clear the pause'
  const RUNNING = '`--running` is the slug of every task call and seeded revise of this rollout that /workflows lists in flight, whether or not this session kept its handle (heartbeat clause (3)\'s source)'
  const HANDOVER = [
    [lho, k ? `The line is \`LEAD_HANDOVER_COMPACTIONS\` (${k}) compactions of this session as this rollout's lead` : '\0'],
    [step11, RUNNING],
    [lho, RUNNING],
    [guard5, 'finish nothing: end the turn `ROLLOUT-STATUS: <slug> merged=<K>/<N> running=<R> state=waiting reason="lead hand-over: <n> still in flight"`'],
    [guard5, 'stop, by hard-pause step 2 (TaskStop), every Workflow call of this rollout /workflows lists and every background Integration command this session launched (the verify, `merge-task.sh`, a backoff, a RACE re-verify), whatever `stop` names, the lane holder included'],
    [guard5, '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout <rollout-note> --hand-over [--gated]`'],
    [guard5, '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py hand-over --rollout <rollout-note> --manual [--gated]`'],
    [lho, '`halt` is `hand-over` right after the whole git-env and main-red verdicts and ahead of `regenerate` and every other verdict, so a spent lead never runs an Approved queue\'s regenerate'],
    [lho, 'The bound never lifts the drain.'],
    [hb, branch],
    [pausing, 'run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py hand-over --rollout <rollout-note> --abort --why "his pause"`'],
    [donts, '- Never stamp or clear `paused_for: hand-over` (a Lead hand-over\'s `pause_requested:`, `paused:`, its `start: unattended` or its `## Pause log` lines) by hand: `next`, `stamp-start --hand-over`, `hand-over` and `clear-pause` are its only writers'],
    [leRead, '(a) *Args refusal* step (3) has already run `free-lane`: the note keeps `integrating:`, the lane is free, no runId'],
    [leRead, '(b) the pre-check\'s own writes stand (no stamp, no call) and `free-lane --tasks <slug> || true` leaves the same state'],
    [leRead, '(c) `reconcile` takes the row as below the bound: `integrating:` removed, the note `review`, `lane-freed release=halt`, no set-aside'],
    [leRead, '(d) when the task holds the lane and nothing of its Integration is in flight, `free-lane --tasks <slug> || true`, the same state as (a)'],
    [entry(t.context, 'Lead hand-over'), 'The hand-over is built by p55-5'],
    [collapse(t.adr85), 'Built so far: items 3\'s line, 5, 6 and 9, and the hand-over at a Lead error\'s bound, by p55-5'],
    [collapse(t.adr85), '**For the Chorus task** (`chorus-the-stage-opens-a-handed-over-rollouts-fresh-lead`, item 11). The interface is `waiting`\'s `leads`'],
  ]
  if (!k || HANDOVER.some(([hay, needle]) => !hay.includes(needle)) || entry(t.context, 'Lead hand-over').includes('not yet built') ||
    !before(hb, branch, 'under any other pause CronDelete this cron and stop') ||
    !before(pausing, '**His pause over a Lead hand-over.**', '**Soft pause (default).**')) fail('hand-over')

  // held-move (p72-13): the doc's section; its two sites that say what moves a rollout name it; § 1.5 never runs it; the
  // glossary's entry and ADR 0043's Status and Decision hold the exception.
  const hm = collapse(section(t.doc, /^## The held move/) ?? '')
  const HELD_MOVE = [
    [hm, '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py move-held --rollout <note>`'],
    [hm, '**The rule** is `held_move` in unfinished-rollout.py, its one copy'],
    [hm, "`move-held` reads the rule before it fetches or cuts anything, then runs the ordinary `cut`, then the new snapshot's own `adopt --held`, which reads it again under the chain's Leg lock"],
    [hm, '**Forward only.**'],
    [hm, '`engine-snapshot.py` is unguarded, so the verb runs from the live root on a chain of any engine.'],
    [hm, 'execute, a Leg and a repair hand-off never run the verb'],
    [doc, 'Nothing else moves a rollout but the two moves below: no launch, heartbeat, cold resume, Stage re-send or repair hand-off'],
    [s15, "The one move outside this section is the Stops pass's held move of a serial chain no Leg can begin by itself, or one all done with its Complete never run (`engine-snapshot.py move-held`"],
    [s15, "repair's `--stops` runs it, a lead and a Leg never do."],
    [entry(t.context, 'Engine snapshot'), 'for a serial chain no Leg can begin by itself or one all done with its Complete never run, by a held move the **Stops pass** makes'],
    [collapse(t.adr.split('\n').find((l) => l.startsWith('Status:')) ?? ''), '*(Amended by ADR 0090 § p72-13, 2026-12-24: a serial chain no Leg can begin by itself'],
    [collapse(section(t.adr, /^## Decision/) ?? ''), "and a held chain's move, ADR 0090 § p72-13.)*"],
  ]
  if (HELD_MOVE.some(([hay, needle]) => !hay.includes(needle))) fail('held-move')

  const adr = collapse(t.adr)
  if (!collapse(section(t.adr, /^## Decision/) ?? '').includes('an unstamped note is stamped at its next Reinstate or Leg begin')) fail('adr')
  if (!adr.includes('its Reinstate is the first Leg begun after a Leg closed `stopped`') ||
    !adr.includes('A sign-off pause (ADR 0034) is the engine\'s own pause') || !adr.includes('its signed-gate handles keep their cache replay') ||
    !adr.includes('Retirement waits a grace (24 h) after the archive') || !adr.includes('a disk hash is never that evidence')) fail('adr')
  return fails
}

const RULES = ['ident', 'prose-id', 'schedule', 'execute', 'execute-pointers', 'sign-off', 'doc', 'legs', 'close', 'status', 'repair',
  'plugin-root', 'context', 'adr', 'catch-up', 'compaction', 'hand-over', 'held-move']
const CONTROLLED = new Set()

// edit(key, from, to): the real texts with one swap in one file; asserts the swap applies.
function edit(key, from, to) {
  assert.ok(real[key].includes(from), `the control's text is in ${key}: ${from.slice(0, 80)}`)
  return { ...real, [key]: real[key].replace(from, () => to) }   // a function: `$` in the texts is never a pattern
}
function only(texts, rule, why) {
  CONTROLLED.add(rule)
  assert.deepEqual(check(texts), [rule], why)
}

test('the real tree holds every rule', () => {
  assert.deepEqual(check(real), [])
})

test('control: a dropped ident line fails ident', () => {
  only(edit('attrs', 'skills/status/SKILL.md ident\n', ''), 'ident', 'status loses ident')
})

test('control: a deleted marker, and a disk-hash sentence, fail prose-id', () => {
  for (const v of VERBS) {
    const m = real[v].match(MARKER)[0]
    only(edit(v, `This text's prose id: \`${m}\``, "This text's prose id: `none`"), 'prose-id', `${v} loses its marker`)
  }
  only(edit('doc', '## When resolve runs', "Compare the session root's SKILL.md hash with the snapshot's to decide.\n\n## When resolve runs"),
    'prose-id', 'a disk-hash rule in the doc')
  only(edit('execute', '--verb execute --prose-id <id>', '--verb execute'), 'prose-id', 'resolve passes no id')
})

test('control: a cut after § 0, and a prior run from this snapshot, fail schedule', () => {
  const sch = real.schedule
  const block = section(sch, /^### Cut the Engine snapshot, first/)
  const moved = sch.replace(block + '\n', () => '').replace('### 1. Discover tasks', () => `${block}\n### 1. Discover tasks`)
  only({ ...real, schedule: moved }, 'schedule', 'cut block after § 0')
  only(edit('schedule', 'the Primary for an unstamped prior', "this run's snapshot"), 'schedule', 'the prior runs from the new snapshot')
})

test('control: a heartbeat that cuts, and a retire after /thread:close, fail execute', () => {
  only(edit('execute', 'A launch, a heartbeat, a cold resume, a Stage re-send or a repair hand-off cuts no snapshot',
    'A launch or a cold resume cuts no snapshot'), 'execute', 'heartbeat not named')
  const ex = real.execute
  const i = ex.indexOf('   - **Retire unneeded snapshots**')
  const j = ex.indexOf('\n', i)
  const line = ex.slice(i, j + 1)
  const moved = ex.replace(line, () => '').replace('\n\n   A done rollout left sitting in `Work/Tasks/`', () => `\n${line}\n   A done rollout left sitting in \`Work/Tasks/\``)
  only({ ...real, execute: moved }, 'execute', 'retire after the close')
})

test('control: § 1.5 without its resolve exit-2 halt fails execute', () => {
  const ex = real.execute
  const i = ex.indexOf('- **Exit 2** (a usage error')
  const line = ex.slice(i, ex.indexOf('\n', i) + 1)
  only(edit('execute', line, ''), 'execute', 'no exit-2 halt')
})

test('control: the refusal rule naming only --rollout verbs fails doc', () => {
  only(edit('doc', 'so a task-keyed verb with `--rollout` left off', 'so a verb with no `--rollout`'), 'doc', 'task-keyed verbs dropped')
})

test('control: a merge-task exit 2 that always halts fails execute-pointers', () => {
  only(edit('execute', '| 2 | When its stderr line starts `engine-snapshot:` (a wrong root, § 1.5): re-run the same call once from the root it names.',
    '| 2 | Halt.'), 'execute-pointers', 'step 4 table')
})

test('control: § 1.5 without the sign-off sentence fails sign-off', () => {
  only(edit('execute', '- **A sign-off pause** (`paused_for: sign-off`) never moves: `move.due` is false, and its reinstate runs on the note\'s snapshot with this session\'s signed-gate handles (engine-snapshot.md), which keep their cache replay.\n', ''),
    'sign-off', '§ 1.5 drops it')
})

test('control: the doc without its sign-off sentence fails doc', () => {
  only(edit('doc', '`decided-for-you`, `place` and `log`', '`decided-for-you` and `log`'), 'doc', "place dropped from the Pre-flight's unguarded list")
  only(edit('doc', 'A sign-off pause\nnever moves:', 'A sign-off pause\nmoves too:'), 'doc', 'sign-off dropped from the doc')
})

test('control: § Complete step 4 without retire fails legs', () => {
  only(edit('legs', ' Then `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py retire`, best-effort', ' Then nothing'),
    'legs', 'no retire at Complete')
})

test('control: close § Under a Leg without its re-resolve fails close', () => {
  only(edit('close', 'When that root no longer holds `skills/execute/scripts/leg.py` (a snapshot retired after its grace), run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <note>` again and use the `root` it prints: an archived note whose snapshot is gone resolves to the unstamped root, where the guard passes.', ''),
    'close', 're-resolve dropped')
})

test('control: status halting on an unusable snapshot fails status', () => {
  only(edit('status', 'and go on from the session root', 'and stop'), 'status', 'status stops')
})

test('control: repair cutting on its hand-off fails repair', () => {
  only(edit('repair', 'a hand-off cuts nothing', 'a hand-off cuts a fresh snapshot'), 'repair', 'repair cuts')
})

test('control: plugin-root.md without the engine-root sentence fails plugin-root', () => {
  only(edit('pluginRoot', "A rollout's commands take\n   their root from", 'Commands take\n   their root from'), 'plugin-root', 'rule 1 sentence')
})

test('control: CONTEXT.md\'s Reinstate moving a sign-off pause fails context', () => {
  only(edit('context', "never\n  a **Sign-off pause**'s reinstate.", "a\n  **Sign-off pause**'s reinstate too."), 'context', 'Reinstate')
})

test('control: ADR 0043 without the grace bullet fails adr', () => {
  only(edit('adr', '- Retirement waits a grace (24 h) after the archive', '- Retirement is immediate after the archive'), 'adr', 'grace bullet')
})

test('control: ADR 0043 § Decision without the unstamped stamp fails adr', () => {
  // the Status line's amendment marker says the same words first, so the swap names text only § Decision holds
  only(edit('adr', 'an unstamped note is stamped at its next Reinstate or Leg begin (a hard-paused',
    'an unstamped note keeps the Primary (a hard-paused'), 'adr', '§ Decision drops the stamp')
})

test('control: the handle drop keyed on `from` alone fails execute', () => {
  only(edit('execute', "§ 1.5's adopt printed `changed: true`", "§ 1.5's adopt printed a non-null `from`"), 'execute',
    'a first stamp (from null) drops no handle')
})

test('control: a catch-up whose failed move halts, a Reinstate that aborts, a cut the catch-up is not named in, or a resolve from the rendered root, fails catch-up', () => {
  const ex = real.execute
  const i = ex.indexOf("- **An Engine catch-up's failed move (parallel).**")
  only(edit('execute', ex.slice(i, ex.indexOf('\n', i) + 1), ''), 'catch-up', '(i) the abort branch dropped')
  only(edit('execute', 'Any other cut exit, or a failed adopt, is a write-nothing halt',
    'Any other cut exit, or a failed adopt, runs `catch-up --abort` and carries on'), 'catch-up', '(ii) a Reinstate\'s failed cut no longer halts')
  only(edit('execute', 'only `move.due` moves a rollout, an Engine catch-up\'s own move, its `move.due`, included.', 'only `move.due` moves a rollout.'),
    'catch-up', '(iii) nothing else cuts, with no catch-up')
  only(edit('execute', '`python3 <root>/skills/_shared/scripts/engine-snapshot.py resolve` with the same flags',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve` with the same flags'), 'catch-up',
  '(iv) the self-Reinstate\'s resolve from the rendered root')
})

test('control: each pinned sentence of a compaction\'s re-entry, removed in turn, fails compaction', () => {
  const swaps = [
    ['execute', '- **After a compaction.** (ADR 0085 d3 and d4)', '- **A compaction.**', 'the bullet loses its label'],
    ['execute', 'counts each compaction of the session the Run record\'s latest `lead-entry` names', 'counts each compaction', 'whose compaction'],
    ['execute', 'as a file, whatever `prose.identical` said', 'as a file when `prose.identical` is false', 'the re-read depends on the prose id'],
    ['execute', 'The re-entry continues this run with the flags it was started with: a `--gated` run stays gated. ', '', 'the --gated sentence'],
    ['execute', 'is no entry point. It runs this section\'s `resolve`', 'is an entry point. It runs this section\'s `resolve`', 'the gate rule'],
    ['execute', '**Under a stop the re-entry is owed, never dropped.**', '**Under a stop the re-entry is dropped.**', 'the deferral'],
    ['execute', 'The count file\'s `told` records how many', 'The count file records how many', 'what is owed'],
    ['execute', 'either, so § 2.7 does not run on it;', 'either;', '§ 2.7'],
    ['execute', 'compaction re-entry (§ 1.5 *After a compaction*), completion', 'completion', '§ 2.8'],
    ['execute', 'the heartbeat re-entry and a compaction\'s re-entry do not', 'the heartbeat re-entry does not', 'Cold resume'],
    ['execute', '  | a compaction\'s re-entry (§ 1.5 *After a compaction*) | `heartbeat` |\n', '', 'the --by row'],
    ['execute', 'When a compaction came while the room stop stood', 'When a compaction came', 'Room stop item 9'],
    ['execute', 'compactions are neither counted nor ordered', 'compactions are counted', 'the Codex residual'],
    ['doc', 'a missing or invalid `told` reads 0', 'a missing `told` is an error', 'told'],
    ['doc', 'falls in a span that opens at a `lead-entry` of the session', 'is in the transcript', 'the unit'],
    ['doc', 'another `version` is never overwritten', 'another `version` is replaced', 'the widening rule'],
    ['hooks', '"matcher": "compact"', '"matcher": "startup"', 'the hook on another source'],
    ['hooks', 'hooks/rollout-compaction.py', 'hooks/rollout-stop-driver.py', 'another command'],
  ]
  for (const [key, from, to, why] of swaps) only(edit(key, from, to), 'compaction', why)
  // clause (2e) sits after (2d): moved ahead of it, the tick would order a re-entry before its liveness line's siblings
  const hbLine = real.execute.split('\n').find((l) => l.startsWith('> ROLLOUT-HEARTBEAT'))
  const a = hbLine.indexOf('(2d) Run'); const b = hbLine.indexOf('(2e) Run'); const c = hbLine.indexOf('(3) Lost calls')
  const moved = hbLine.slice(0, a) + hbLine.slice(b, c) + hbLine.slice(a, b) + hbLine.slice(c)
  only(edit('execute', hbLine, moved), 'compaction', '(2e) ahead of (2d)')
})

test('control: each pinned sentence of the Lead hand-over, removed or moved in turn, fails hand-over', () => {
  const swaps = [
    ['rr', 'LEAD_HANDOVER_COMPACTIONS = 2', 'LEAD_HANDOVER_COMPACTIONS = 3', 'the engine\'s constant differs from the one named'],
    ['execute', 'The line is `LEAD_HANDOVER_COMPACTIONS` (2) compactions', 'The line is two compactions', 'the constant unnamed'],
    ['execute', '`next`\'s `handOver` routes on it (*Lead hand-over*): from the first `next` whose `handOver.state` is non-null, and at every later `next` of that hand-over (the drain\'s, the heartbeat\'s, the arm\'s), `--running` is the slug of every task call and seeded revise of this rollout that /workflows lists in flight, whether or not this session kept its handle (heartbeat clause (3)\'s source)',
      '`next`\'s `handOver` routes on it (*Lead hand-over*)', 'step 1.1 without --running from /workflows'],
    ['execute', 'finish nothing: end the turn `ROLLOUT-STATUS: <slug> merged=<K>/<N> running=<R> state=waiting reason="lead hand-over: <n> still in flight"`', 'finish', 'the arm without its /workflows gate'],
    ['execute', ', whatever `stop` names, the lane holder included, then finish.', ', then finish.', 'the bound stopping only what it recalls'],
    ['execute', 'ahead of `regenerate` and every other verdict, so a spent lead never runs an Approved queue\'s regenerate', 'after `regenerate`', 'D17\'s order'],
    ['execute', 'when it carries `paused_for: hand-over` (a Lead hand-over, execute § 4.5 *Lead hand-over*), re-enter', 'when it carries `paused_for: hand-over`, CronDelete this cron and re-enter', 'the heartbeat branch'],
    ['execute', '**His pause over a Lead hand-over.**', '**His pause over the hand-over.**', '§ Pausing\'s paragraph'],
    ['execute', '- Never stamp or clear `paused_for: hand-over`', '- Never stamp `paused_for: hand-over`', 'the Don\'ts line'],
    ['execute', '(a) *Args refusal* step (3) has already run `free-lane`: the note keeps `integrating:`, the lane is free, no runId', '(a) the lane is free', 'site (a)\'s lane rule'],
    ['execute', '(c) `reconcile` takes the row as below the bound: `integrating:` removed, the note `review`, `lane-freed release=halt`, no set-aside', '(c) the row is set aside', 'site (c)\'s lane rule'],
    ['context', 'The hand-over is built by p55-5', 'The hand-over itself is not yet built (p55-5)', 'CONTEXT\'s entry'],
    ['adr85', '**For the Chorus task**', '**The Chorus task**', 'ADR 0085 without its Chorus block'],
  ]
  for (const [key, from, to, why] of swaps) only(edit(key, from, to), 'hand-over', why)
  // the heartbeat branch sits before "under any other pause": moved after it, the tick would CronDelete first
  const hbLine = real.execute.split('\n').find((l) => l.startsWith('> ROLLOUT-HEARTBEAT'))
  const br = hbLine.indexOf('when it carries `paused_for: hand-over`')
  const other = hbLine.indexOf('under any other pause CronDelete this cron and stop;')
  const brText = hbLine.slice(br, other)
  const moved = hbLine.slice(0, br) + hbLine.slice(other, other + 'under any other pause CronDelete this cron and stop;'.length) + ' ' + brText + hbLine.slice(other + 'under any other pause CronDelete this cron and stop;'.length)
  only(edit('execute', hbLine, moved), 'hand-over', 'the branch after "under any other pause"')
})

test('control: each site that names the held move, dropped or widened in turn, fails held-move', () => {
  const swaps = [
    ['doc', "`adopt --held`, which reads it again under the chain's Leg lock", '`adopt`', 'the rule read once'],
    ['doc', '**Forward only.**', '**Either way.**', 'a move backwards'],
    ['doc', 'execute, a Leg and a repair hand-off never run the verb', 'a Leg may run the verb', 'whose move it is, in the doc'],
    ['doc', 'Nothing else moves a rollout but the\ntwo moves below:', 'Nothing else moves a rollout:', 'the doc denies its own section'],
    ['execute', "repair's `--stops` runs it, a lead and a Leg never do.", 'a lead may run it.', '§ 1.5 gives it to a lead'],
    ['context', 'by a held move the\n  **Stops pass** makes', 'by hand', "the glossary's exception"],
    ['adr', '*(Amended by ADR 0090 § p72-13, 2026-12-24:', '*(Amended 2026-12-24:', "ADR 0043's Status"],
    ['adr', "and a held chain's move, ADR 0090 § p72-13.)*", 'and no other.)*', "ADR 0043's Decision"],
  ]
  for (const [key, from, to, why] of swaps) only(edit(key, from, to), 'held-move', why)
})

test('the rules are all named (18) and each has a control', () => {
  assert.equal(RULES.length, 18)
  assert.deepEqual(RULES.filter((r) => !CONTROLLED.has(r)), [])
})
