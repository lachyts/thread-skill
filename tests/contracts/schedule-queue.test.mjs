// Schedule orders a queue (ADR 0030 decision 1, p12-10): no colouring and no wave anywhere in the
// schedule skill or its template, protocol 5, the queue's stamps (`solo: true`, `depends-on:`), and the
// one-unfinished-rollout-per-repo rule wired into § 0 (the check, the supersede's `resume`, the `file`
// and `interrupted` finishes, the `incomplete: true` stamp and the pinned "is incomplete" report), § 0's
// rollout-clone order (ADR 0042: the remote, gh and register checks, then `--resolve`, the ask, `--ensure`, whose
// output is the Project root, then pushed-base and unfinished-rollout) with step 1's Re-root guard, the
// carry preview in step 1, a release gate's drop decided before step 6 (or, at step 8, taken out with its
// row), Solo and dependency proposals for queued tasks only (step 5), step 6's advance-only naming (p30-4: a taken name advances, never asked),
// a note born `incomplete: true` (the template) that only step 7's last write clears, and orient leaving
// the rule to schedule. Schedule speaks rungs, never tiers (ADR 0029, p13-3): § 4.7 offers a starting rung read
// from ladder.py and never lowers one, step 1's carry preview stops on a refusal and keeps one paragraph for an older
// prior's carry (its `restamp` lines and ladder refusal, printed verbatim; p58-10), step 7 stamps `rung:` and leaves
// a top-mapping legacy stamp under a refused
// ladder for step 8 to list (and an unrecognised legacy value for step 8's own block), and the template's budget
// prices a top-rung start. § 3.5's gate sweep catches sign-off in any wording, named or not, and a decision a
// note leaves to a human ("raise, not decide"), the p2-6 wording the fixed phrases missed (p17-5), while
// matching no plain sentence, and a note that only quotes such wording is no gate for step 8's block; step 8
// flags a capture-shaped note (task-writer § 5's close-the-capture template line, or a `## Launch` repo naming
// another checkout of the same repo), skips only a note already cleared for this rollout, and sends a task from
// another repository back to § 0's misfit drop, since engine agents read a note in full.
//
// Every rule lives in one pure function, checkSchedule, that returns named failures, so the real files
// and the control cases run through identical logic and the matcher can't pass vacuously. Each control
// mutates the real text in one place and must fail with exactly the rule(s) it names. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, fencedBlocks, read, section, walk } from '../lib/contract-text.mjs'

const real = {
  schedule: read('skills/schedule/SKILL.md'),
  template: read('skills/schedule/rollout-template.md'),
  orient: read('skills/orient/SKILL.md'),
  taskWriter: read('skills/_shared/task-writer.md'),
  manifests: [read('.claude-plugin/plugin.json'), read('.claude-plugin/marketplace.json'),
    read('README.md').split('\n').find((l) => l.startsWith('| `/thread:schedule`')) ?? ''],
}
const others = walk('skills/schedule').filter((f) => !/\/(SKILL|rollout-template)\.md$/.test(f)).map(read)

const s = (text, re) => collapse(section(text, re) ?? '')
const S0 = /^### 0\./
const S47 = /^### 4\.7\. /
const S28 = /^### 2\.8\. /
const S29 = /^### 2\.9\. /
const S1 = /^### 1\. /
const S3 = /^### 3\. /
const S35 = /^### 3\.5\. /
const S5 = /^### 5\. /
const S6 = /^### 6\. /
const S7 = /^### 7\. /
const S8 = /^### 8\. /
// Sentences of a collapsed text: split after `.`/`!`/`?` (and a closing quote) before whitespace.
const sentences = (text) => text.split(/(?<=[.!?]["”]?)\s+/)
const spans = (text) => [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1])
// The text with backticked legacy `wave:` mentions stripped (the ADR 0030 migration strip): what is left
// must name no wave.
const waveLines = (text) => text.replace(/`wave:`/g, '').split('\n')
  .filter((l) => /wave/i.test(l))
const TIER_WORDS = [['max', 'tier'].join('_'), ['tier', 'capped'].join('_'), ['Opus', '4.8'].join(' '), ['err toward', 'fable'].join(' ')]   // the tier vocabulary (ADR 0029), built from parts so this file stays out of the Verify grep
const description = (text) => (text.match(/^description: (.*)$/m) ?? [])[1] ?? ''
const frontmatter = (text) => (text.match(/^---\n([\s\S]*?)\n---\n/) ?? [])[1] ?? ''

// Gate wording § 3.5's sweep must catch: each sample needs at least one of the sweep's phrases. The first is
// the p2-6 line the fixed phrases missed in the 2.7 rollout; the "signs off" and "signing off" lines are the
// forms a sign-off/sign off/signoff/signed off list missed.
const GATE_SAMPLES = [
  'Open question for the planner to raise, not decide: would need Lachy\'s sign-off',
  'This would need Lachy\'s sign-off before it ships',
  'A call for the planner to raise, not decide',
  'Deliberately not decided yet',
  'Hold for sign-off from Sarah',
  'Needs Patrick to sign off on the copy',
  "Don't merge until Lachy signs off",
  'Needs Lachy signing off first',
  "Don't action until the v0.5 release ships",
]
// Plain task sentences the sweep must leave alone, so a phrase broad enough to match anything fails. The
// first holds "threshold for", which `hold for` matches unless a phrase is matched where a word starts.
const NON_GATE_SAMPLES = [
  'Raise the size threshold for animated exports',
  'Fix the sign-in redirect and add a contract test',
  'Decide the queue order from file overlap, then run make test',
]
// § 3.5's one "Scan each task body" sentence, and its phrases (the sentence's backticked spans).
const scanSentence = (s35) => sentences(s35).find((x) => x.startsWith('Scan each task body')) ?? ''
// Whether `line` matches one of the scan sentence's phrases, case-insensitively, and only where a word starts
// when the sentence says so (as § 3.5 does): the matcher reads the sentence, so dropping either fails a sample.
function sweepHits(scan, line) {
  const start = /where a word starts/.test(scan) ? '\\b' : ''
  const flags = /case-insensitive/i.test(scan) ? 'i' : ''
  return spans(scan).some((p) => new RegExp(start + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags).test(line))
}
// task-writer § 5's close-the-capture line: the `First: you now own this work` line of the resume-prompt
// template, inside the fenced block and after its `## Resume prompt` heading. Prose about the line (the
// cross-reference to schedule step 8, say) is outside it, so it can't stand in for the line itself.
function closeTemplateLine(taskWriter) {
  const block = fencedBlocks(section(taskWriter, /^## 5\. /) ?? '').find((b) => b.includes('## Resume prompt')) ?? []
  return block.slice(block.indexOf('## Resume prompt')).find((l) => l.startsWith('First: you now own this work')) ?? ''
}

// Named failures for the schedule skill, its template and orient; [] means every rule holds.
function checkSchedule({ schedule, template, orient, taskWriter = '', manifests = [], extra = [] }) {
  const fails = []
  const s0 = s(schedule, S0)

  if (/conflict graph|core invariant|compute waves/i.test(schedule)) fails.push('no-colouring')

  if ([schedule, template, ...extra].some((t) => waveLines(t).length > 0)) fails.push('no-wave')

  const s7 = s(schedule, S7)
  if (!s7.includes('`solo: true`') || !s7.includes('`depends-on:`') || /Add `wave:/.test(s7)) fails.push('step7-stamps')

  if (!template.includes('protocol_version: 5') || !schedule.includes('protocol_version: 5') ||
    /protocol_version: 3\b/.test(template + schedule)) fails.push('protocol-5')

  // § 0 runs the check (with --regenerate in the same call) and then the supersede's resume.
  const check = spans(s0).find((x) => x.includes('unfinished-rollout.py check'))
  const at = (needle) => s0.indexOf(needle)
  // The supersede's resume holds an undecided RACE or UNVERIFIED on the prior (exit 3): § 0 stops there, before
  // step 1, prints its HOLD lines and names repair; any other non-zero exit is still no stop.
  const prep = sentences(s0).find((x) => x.includes('Exit 3 (an undecided RACE or UNVERIFIED on the prior)')) ?? ''
  if (!check || !check.includes('--regenerate') || at('reconcile-rollout.py resume --rollout') < 0 ||
    at('reconcile-rollout.py resume --rollout') < at('unfinished-rollout.py check') ||
    !['is a stop: before step 1', '`HOLD:` lines', '`/thread:repair [[<prior>]]`'].every((k) => prep.includes(k)) ||
    !s0.includes('Any other non-zero exit (a gh failure) is no stop') || s0.includes('no § 0 stop follows it')) fails.push('s0-check')

  if (!s0.includes('`file <slug> <path>`') || !s0.includes('`interrupted <prior> <new>`') ||
    !/reconcile-rollout\.py carry --from/.test(s0)) fails.push('s0-outcomes')

  // s0-self-rollout (ADR 0042): every parallel rollout runs from its rollout clone. § 0 reads `Local:`, runs the
  // remote check, gh and the landing register check on it (a repo they refuse is never cloned), then
  // execution-fit.md's self-rollout snippet with `--resolve` (read-only), asks one question before cloning on exit
  // 4, runs `--ensure` on that yes and on exit 0, and only then the pushed-base check, against `--ensure`'s output,
  // which step 6 writes as {{REPO_PATH}}; the Thread line and <localPath> keep the `Local:` path; exits 3, 5 and 2
  // are a stop, and a clone this run made is named as staying. The rule itself is tested on the script
  // (tests/self-rollout-check.test.sh); this pins only the wiring. Positions are checked found first, so a missing
  // phrase (at() = -1) can't pass the ordering vacuously.
  const rcAt = at('Run the remote check')
  const lrAt = at('run the landing register check')
  const srAt = at('Then run the self-rollout check')
  const enAt = at('`<mode>` set to `--ensure`')
  const pbAt = at('Then run the pushed-base check')
  const s0S = sentences(s0)
  if (rcAt < 0 || lrAt < 0 || srAt < 0 || enAt < 0 || pbAt < 0 || rcAt > lrAt || lrAt > srAt || srAt > enAt ||
    enAt > pbAt || !s0.includes('with `<mode>` set to `--resolve`') ||
    !s0S.some((x) => x.includes('**Exit 4**') && x.includes('ask one AskUserQuestion') && x.includes('Create the rollout clone')) ||
    !s0S.some((x) => x.includes('Its one stdout line is the resolved path') && x.includes('step 6 writes it as `{{REPO_PATH}}`')) ||
    !s0S.some((x) => x.startsWith('Only the Project root moves') && x.includes('`<localPath>`') &&
      x.includes("step 6's Thread line keep the `Local:` path")) ||
    !s0S.some((x) => x.startsWith('Exit 3 (no usable clone') && x.includes('exit 5 (no GitHub origin)') &&
      x.includes('is a stop') && x.includes('from `--ensure` alone, a sub-path the clone still lacks')) ||
    // A stale clone (a sub-path pushed since it was made) is `--resolve`'s exit 0 with a note, never a stop: only
    // `--ensure`, after its fast-forward, refuses.
    !s0S.some((x) => x.startsWith('**Exit 0** (the clone exists)') && x.includes('`--ensure` directly, even when') &&
      x.includes('the clone has no `<sub>` yet') && x.includes('a stale clone is no stop')) ||
    !s0.includes('`rollout clone <C> was created by this run and stays: the next /thread:schedule reuses it`')) fails.push('s0-self-rollout')

  // reroot-guard: on a supersede, step 1's Re-root guard exists and names repair § 5's clean defer as its remedy.
  const s1g = section(schedule, S1) ?? ''
  const gAt = s1g.indexOf('**Re-root guard.**')
  const gEnd = gAt < 0 ? -1 : s1g.indexOf('\n\n', gAt)
  const guard = gAt < 0 ? '' : collapse(s1g.slice(gAt, gEnd < 0 ? undefined : gEnd))
  if (gAt < 0 || !guard.includes("`/thread:repair` § 5's clean defer")) fails.push('reroot-guard')

  // The pinned report: one § 0 sentence says the new note is incomplete because its run died before
  // closing out the prior rollout (a crash after step 7 leaves it fully stamped), names --regenerate and
  // forbids executing it as written.
  if (!sentences(s0).some((x) => x.includes('is incomplete') && x.includes('--regenerate') &&
    x.includes('died before closing out') && !/before step 7 stamped/.test(x) &&
    /never `\/thread:execute`d as written/.test(x))) fails.push('interrupted-incomplete')

  // The interrupted finish stamps `incomplete: true` on the new note before its carry and close-out, so a
  // cancel after the finish leaves a note `next` refuses (p12-10 round 2).
  const mark = s0.indexOf('Stamp `incomplete: true` in `<new>`')
  if (mark < 0 || mark > s0.indexOf('reconcile-rollout.py carry --from')) fails.push('interrupted-marker')

  if (!spans(s(schedule, S1)).some((x) => x.includes('carry --from') && x.includes('--dry-run'))) {
    fails.push('step1-carry-preview')
  }

  // Every rollout note is born incomplete: the template's frontmatter carries `incomplete: true`, and
  // step 7's last write (after every task stamp, before step 7.5) removes it. A run that stops anywhere
  // in between leaves a note `next` refuses (p12-10 round 3: the stamp replaces the link-back rule).
  if (!/^incomplete: true\b/m.test(frontmatter(template))) fails.push('born-incomplete')
  if (!sentences(s(schedule, S7)).some((x) => /\bremove\b/i.test(x) && x.includes('`incomplete: true`') &&
    x.includes('last write'))) fails.push('step7-clears-stamp')

  // A release gate's drop is decided before step 6, so a dropped task never gets a row; a drop at step 8
  // takes the task out whole (its `rollout:`, its `## Queue` row and its `## File-sets` line).
  if (!sentences(s(schedule, S35)).some((x) => /drop/i.test(x) && x.includes('before step 6') &&
    x.includes('no `## Queue` row'))) fails.push('gate-drop-before-write')
  if (!sentences(s(schedule, S8)).some((x) => /drop/i.test(x) && x.includes('`rollout:`') &&
    x.includes('`## Queue` row') && x.includes('`## File-sets` line'))) fails.push('gate-drop-whole')

  // gate-sweep-wide (p17-5): § 3.5 sweeps case-insensitively, each phrase where a word starts, for sign-off in any
  // wording and for a decision left to a human, so every GATE_SAMPLES line matches one of its phrases and no
  // NON_GATE_SAMPLES line matches any; it says why (a planner can declare such a line as a gated input, which
  // `ignore_gate` does not override, and an unattended lead never signs one off).
  const s35 = s(schedule, S35)
  const scan = scanSentence(s35)
  if (!/case-insensitive/i.test(scan) || !GATE_SAMPLES.every((g) => sweepHits(scan, g)) ||
    NON_GATE_SAMPLES.some((g) => sweepHits(scan, g)) ||
    !sentences(s35).some((x) => x.includes('gated input') && x.includes('`ignore_gate`') && /unattended lead/.test(x))) {
    fails.push('gate-sweep-wide')
  }

  // gate-quote-only (p17-5): a match on a note that only quotes or describes gate wording is no gate, so it never
  // reaches step 8's gated-tasks block as one to clear.
  if (!sentences(s35).some((x) => x.includes('only quotes or describes') && x.includes('carries no gate') &&
    x.includes("never reaches step 8's gated-tasks block"))) fails.push('gate-quote-only')

  // capture-preflight (p17-5): step 8 flags a capture-shaped note: a resume prompt carrying task-writer § 5's
  // close-the-capture line (read from the template line itself, so a reword there can't silently blind this), or
  // a `## Launch` repo naming another checkout of the same repo (same origin) than § 0's. It gives the "Rollout run"
  // line that clears it, and skips a note only when its Rollout run line names this rollout, flagging one that names
  // another (a carried task's line for the superseded rollout) so it is rewritten. A `## Launch` repo of another
  // repository is no capture shape: it goes back to § 0's misfit rule, dropped and never cleared. The block is read
  // up to the next checklist block, so another block's wording can't stand in for its own.
  const s8c = section(schedule, S8) ?? ''
  const capAt = s8c.indexOf('**Checklist — capture-shaped notes.**')
  const capEnd = s8c.indexOf('**Checklist — ', capAt + 1)
  const cap = capAt < 0 ? '' : collapse(s8c.slice(capAt, capEnd < 0 ? undefined : capEnd))
  const capS = sentences(cap)
  if (capAt < 0 || !closeTemplateLine(taskWriter).includes('mark the capture done') ||
    !cap.includes('`mark the capture done`') || !cap.includes('`## Launch`') || !cap.includes("§ 0's resolved repo path") ||
    !capS.some((x) => x.includes('names another checkout of the same repo') && x.includes('same `origin` URL')) ||
    !cap.includes('The `## Launch` repo names another checkout of this repo, so edit the same repo-relative files') ||
    !capS.some((x) => x.includes('different repository') && x.includes("misfit under § 0's rule") && x.includes('never to clear')) ||
    !cap.includes('Skip a note only when its **Rollout run** line names this rollout, `[[{{ROLLOUT_SLUG}}]]`') ||
    !capS.some((x) => x.includes('**Rollout run** line that names another rollout') && x.includes('is stale, so flag the note')) ||
    !cap.includes('**Rollout run (lead') || !cap.includes("Skip the resume prompt's") || !cap.includes("the engine owns this note's `status`")) {
    fails.push('capture-preflight')
  }

  // Step 6 advances, every time (p30-4: no Advance/Cancel prompt): each **Overwrite** it names is a "never".
  const s6 = s(schedule, S6)
  if (!/When today's name is taken, advance: write the next free ordinal, never \*\*Overwrite\*\*/.test(s6) ||
    [...s6.matchAll(/\*\*Overwrite\*\*/g)].some((m) => !/never $/.test(s6.slice(Math.max(0, m.index - 6), m.index)))) {
    fails.push('step6-advance')
  }

  // Step 5: Solo and dependency proposals are for queued tasks only (step 7 writes nothing to a started one).
  if (!sentences(s(schedule, S5)).some((x) => /Solo and dependency proposals apply only to tasks in the `queued` state/.test(x))) {
    fails.push('step5-queued-only')
  }

  const d = description(schedule)
  if (!d.includes('queue') || !d.includes('`protocol_version: 5`') || /stamps wave/i.test(d)) fails.push('description')

  // The plugin manifests and README's schedule row describe schedule as ordering a queue, not
  // clustering or computing waves.
  if (manifests.some((m) => /parallel-safe waves|clusters tasks into|wave structure/i.test(m)) ||
    !(manifests[2] ?? '').includes('`protocol_version: 5`')) fails.push('manifests')

  // starting-rung: § 4.7 reads the rung names from ladder.py and offers none (p30-4): a hard task starts on the bottom
  // rung, named; step 7 stamps a `rung:` Lachy named and has no bullet adding a `model: fable` or an `effort:`.
  const s47 = s(schedule, S47)
  if (!s47.includes('`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/ladder.py --live`') || !s47.includes('No rung is offered and none is stamped by default') ||
    !s47.includes('starts on the bottom rung all the same') || !s7.includes('add `rung: <name>`') ||
    /add `model: fable`|add `effort:/.test(s7)) fails.push('starting-rung')

  // rung-no-lower: no offer for a task with a `rung:` or legacy stamps that map to the top rung (no carry writes a
  // rung since p58-10, so no `restamp` line is read); it shows as kept and changes only on Lachy's explicit naming.
  const noLower = sentences(s47).find((x) => x.includes('It stamps nothing over a task that already has a non-empty `rung:`')) ?? ''
  if (!s47.includes('**§ 4.7 never lowers a rung.**') || !noLower.includes('or a candidate whose legacy stamps map to the top rung (step 7)') ||
    noLower.includes('restamp') ||
    !s47.includes('`<slug>: rung <name> (kept)`') || !s47.includes('Only Lachy explicitly naming a different listed rung changes it') ||
    !s47.includes('no default ever writes a lower rung over it')) fails.push('rung-no-lower')

  // ladder-refused-preflight: under a refused ladder, step 7 still drops the drop-only keys but leaves a top-mapping
  // legacy stamp for execute's compat read; step 8's block shows ladder.py's stderr and the left-in-place tasks.
  const s8 = section(schedule, S8) ?? ''
  const pre = s8.slice(s8.indexOf('**Checklist — ladder refused.**'))
  if (!s7.includes('When `ladder.py` refused at schedule time, still remove the drop-only keys') ||
    !s7.includes('leave a top-mapping legacy stamp in place, unmapped') || !s7.includes("execute's compat read") ||
    s8.indexOf('**Checklist — ladder refused.**') < 0 || !collapse(pre).includes('show its stderr line verbatim') ||
    !pre.includes("— model: fable left for execute's compat read")) fails.push('ladder-refused-preflight')

  // legacy-left-preflight: an unrecognised legacy value step 7 leaves on a task is listed in step 8's own block, one
  // line per value.
  const left = s8.slice(s8.indexOf('**Checklist — legacy values left in place.**'))
  if (!s7.includes('leave an unrecognised value in place, listing it in step 8\'s "Checklist — legacy values left in place" block') ||
    s8.indexOf('**Checklist — legacy values left in place.**') < 0 ||
    !left.includes('WARN: schedule: task-w: effort: banana unrecognised, left in place')) fails.push('legacy-left-preflight')

  // no-tier: the skill and the template speak no tier: none of the tier words, no "step-up", no `model:` in the
  // template's frontmatter.
  if ([schedule, template].some((x) => TIER_WORDS.some((w) => x.toLowerCase().includes(w.toLowerCase()))) ||
    /step-ups?\b/i.test(schedule + template) || /^model:/m.test(frontmatter(template))) fails.push('no-tier')

  // step1-carry-refusal: a non-zero preview exit stops the run with its stderr, for one of two causes; one paragraph,
  // **An older prior's carry.**, holds what an older snapshot's carry still prints (its `restamp` and WARN lines, its
  // refused-ladder exit 2 and remedy), printed verbatim (p58-10), and nothing else in § 1 names a `restamp` or a ladder.
  const s1raw = section(schedule, S1) ?? ''
  const s1 = collapse(s1raw)
  const older = collapse(s1raw.split('\n\n').find((p) => p.startsWith("**An older prior's carry.**")) ?? '')
  const s1rest = older ? s1.replace(older, '') : s1
  if (!s1.includes('A non-zero preview exit stops the run before this run writes a rollout note or a task stamp: print its stderr verbatim') ||
    !s1.includes('for one of two causes') || !older.includes('`restamp <slug> rung=<name|kept|-> drop=<keys|->`') ||
    !older.includes('`ERROR: carry: ladder file refused: <path>:<line>: <reason>`') ||
    !older.includes('`~/.config/thread/ladder.toml` at the line named') || !older.includes('Print each such line verbatim') ||
    /restamp|ladder/.test(s1rest)) fails.push('step1-carry-refusal')

  // rung-budget: the template prices a task whose implement stage starts on the top rung at max_iterations + 2,
  // one that climbs there during implement at 1 + max_iterations, with the review-loop caveat.
  const tb = collapse(template)
  if (!tb.includes("A task whose implement stage starts on the ladder's top rung costs more there") ||
    !tb.includes('spends `max_iterations + 2` on implement, against `1 + max_iterations` for a task that climbs to the top during implement') ||
    !tb.includes('`max_iterations + 2 + (max_review_rounds − 1) × max_iterations`')) fails.push('rung-budget')

  // rollout-settings (p15-4): step 2.8 runs rollout-settings.py for § 0's repo before step 4.5's first vault write;
  // a non-zero exit stops the run before any write, with its stderr verbatim; the confirm names each value and its
  // source; step 6 fills the template's four settings placeholders from it, and the template hardcodes none of them;
  // step 8's summary prints them with their sources.
  const s28 = s(schedule, S28)
  const s6set = s(schedule, S6)
  const fmT = frontmatter(template)
  const SETTINGS = [['MAX_ITERATIONS', 'max_iterations'], ['MAX_REVIEW_ROUNDS', 'max_review_rounds'], ['MAX_PLAN_ROUNDS', 'max_plan_rounds'], ['PARALLEL_CEILING', 'parallel_ceiling']]
  if (!s28.includes("python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py --repo <§ 0's resolved repo path>") ||
    !s28.includes("Resolve them once, here, before step 4.5's first vault write") ||
    !s28.includes('**A non-zero exit stops the run before this run writes a rollout note or a task stamp**: print its stderr line verbatim') ||
    !s28.includes('**On success**, name each value and its source in the confirm batch') ||
    !s28.includes("store them for step 6's four settings substitutions") ||
    !SETTINGS.every(([ph, key]) => s6set.includes(`\`{{${ph}}}\` — \`${key}\` as step 2.8 resolved it`) && new RegExp(`^${key}: \\{\\{${ph}\\}\\}`, 'm').test(fmT)) ||
    SETTINGS.some(([, key]) => new RegExp(`^${key}: \\d`, 'm').test(fmT)) ||
    !s(schedule, S8).includes('Settings: parallel_ceiling <n> (<source>), max_review_rounds <n> (<source>)')) fails.push('rollout-settings')

  // order-hints (p17-2): an order the prior rollout kept only in prose reaches the confirm batch. Step 1's preview
  // describes carry's `order <slug-a>,<slug-b>[,…]: <clause>` lines and its report lists them; step 3 reads each
  // clause into a `depends-on:` proposal for a `queued` dependant; step 7 writes the confirmed ones.
  const s7dep = s7.split(/ - /).find((x) => x.includes('append `depends-on:` entries')) ?? ''
  if (!s1.includes('`order <slug-a>,<slug-b>') ||
    !sentences(s1).some((x) => x.includes('The report lists') && x.includes('`order` lines')) ||
    !sentences(s(schedule, S3)).some((x) => x.includes('`order`') && x.includes('`depends-on:`') && x.includes('`queued`')) ||
    !s7dep.includes('`order` lines')) fails.push('order-hints')

  // interrupted-order (p17-2): § 0's interrupted finish runs the only real carry that reads <prior>'s prose (the
  // re-check previews from <new>), so its `order` lines are kept for step 1's report and step 3.
  const finishCarry = s0.indexOf('reconcile-rollout.py carry --from')
  const kept = sentences(s0).find((x) => x.includes('`order` lines') && x.includes("step 1's report")) ?? ''
  if (finishCarry < 0 || !kept || s0.indexOf(kept) < finishCarry) fails.push('interrupted-order')

  // solo-rank (p17-2): a queued Solo task whose dependencies are met holds every task whose row is below it,
  // whatever their `priority:` (step 5 and the template say so): its row, never its `priority:`, places it.
  if (!sentences(s(schedule, S5)).some((x) => x.includes('Solo task') && x.includes('holds every task whose row is below it') &&
    x.includes('whatever their `priority:`')) ||
    !collapse(template).includes('holds every task whose row is below it, whatever its `priority:`')) fails.push('solo-rank')

  // inert-paths (ADR 0045, p29-3): § 2.9 proposes Inert paths with inert-paths.py propose (the verifier and bootstrap
  // single-quoted), drops what the drop rule names (an `error` line neutral), records only on Lachy's yes, prints and goes
  // on at record's exit 1 (the reader check never blocks), never passes --force, and the serial path skips it. propose
  // and record run with the Bash tool's 600000 ms timeout, past the proof's own deadline (PROOF_BUDGET_S, 180 s; p34-2).
  const s29 = s(schedule, S29)
  const recordAt = s29.indexOf('inert-paths.py record --repo')
  if (!s29.includes("inert-paths.py propose --repo <§ 0's resolved repo path> --tree origin/<default> --verifier '<verifier>' --bootstrap '<env_bootstrap>'") ||
    !s29.includes("run it, and `record` below, with the Bash tool's `timeout: 600000`") ||
    recordAt < 0 || s29.lastIndexOf('On yes:', recordAt) < 0 || !s29.includes('On no, nothing') ||
    !s29.includes('inert-paths.py drop --repo') || !s29.includes('a line with an `error` (the check itself failed) is neither a failure nor a pass') ||
    !s29.includes('It never blocks the schedule') || !s29.includes('never passes `--force`') ||
    !s29.includes('name the refusing rollout in the confirm batch') ||
    !collapse(schedule).includes('Steps 2, 2.5–2.9, 4, 4.5, 4.7 and Solo are skipped on this path')) fails.push('inert-paths')

  // chain-only (p80-1): a pushed-base exit 3 on only finished chains' commits stops no run that writes a note, whose
  // lead lands them at execute § 2.7, and only such a run; § 0 step 5 holds the exit until step 6 says which run this
  // is, step 2 drops no pickup for it, and schedule lands nothing itself.
  // chain-only-join: a join's lead is past its § 2.7, so there the exit stops the run and step 2's pickup drop stands,
  // with the command that lands them. chain-only-late-join: a join found at step 6's second read re-runs the check
  // before the hand-over, and only exit 0 joins.
  const chainP = collapse((section(schedule, S0) ?? '').split("\n\n**A finished chain's commits.**")[1]?.split('\n\n**The prior')[0] ?? '')
  const [chainNote, chainJoin = ''] = chainP.split('- **A run that joins**')
  const s2chain = s(schedule, /^### 2\. /).split('A chain-only exit 3 is neither ')[1] ?? ''
  if (!chainNote.includes('- **A run that will write a note** (§ 0\'s check printed `none` or `supersede <prior>`): it is no stop, and it drops no pickup') ||
    !chainNote.includes('its § 2.7 lands those commits before any task starts') || !chainP.includes('Schedule itself lands nothing') ||
    !s0.includes('is held, not yet a stop: go on to 6., whose final line decides') ||
    !s2chain.startsWith("when this run will write a note (§ 0's **A finished chain's commits.**): it drops no pickup and stops nothing")) fails.push('chain-only')
  if (!chainJoin.startsWith(' (`join <rollout>`): no exception.') || !chainJoin.includes("so the exit is a stop, and step 2's pickup drop applies") ||
    !chainJoin.includes('land-chain.py land --repo <c> --branch <b> (again while it exits 4), then re-run this /thread:schedule`') ||
    !s0.includes("on `join <rollout>` it stops there, with the join's stop line") || !s2chain.includes('On a join both stand.')) fails.push('chain-only-join')
  const readAgain = s(schedule, S6).split('- `join <X>` →')[1]?.split('- Any other line')[0] ?? ''
  const lateAt = readAgain.indexOf("**First, when this run's last pushed-base result was a chain-only exit 3**, run step 2's re-run once more")
  if (lateAt < 0 || lateAt > readAgain.indexOf("goes to step 7's **Join** onto") ||
    !readAgain.includes('Only exit 0 goes on to the hand-over') ||
    !readAgain.includes('Any other exit stops the run there, before any stamp or `join` call')) fails.push('chain-only-late-join')

  // Orient leaves the one-per-repo rule to schedule § 0: it reads no rollout state itself.
  const o6 = s(orient, /^### 6\./)
  if (o6.includes('reconcile-rollout.py status') || !o6.includes('unfinished-rollout check')) fails.push('orient-defers')
  return fails
}

test('schedule, its template and orient hold every queue rule', () => {
  assert.deepEqual(checkSchedule({ ...real, extra: others }), [])
})

test('the § 0 report text is the one pinned sentence (not split across sentences)', () => {
  const hit = sentences(s(real.schedule, S0)).filter((x) => x.includes('is incomplete'))
  assert.equal(hit.length, 1, `expected one § 0 sentence saying "is incomplete", got ${hit.length}`)
})

// ---- controls: each mutates the real text in one place and must fail with exactly its rule(s) -----

// Replace `from` with `to` once, inside the section starting at `re` (or the whole text when re is null).
function edit(text, re, from, to) {
  if (re == null) {
    assert.ok(text.includes(from), `control setup: ${from} not found`)
    return text.replace(from, to)
  }
  const sec = section(text, re)
  assert.ok(sec != null && sec.includes(from), `control setup: ${from} not in ${re}`)
  return text.replace(sec, sec.replace(from, to))
}
const only = (mut, rules, label) => assert.deepEqual(checkSchedule({ ...real, ...mut }), rules, label)

test('control: a conflict graph is colouring', () => {
  only({ schedule: `${real.schedule}\nBuild a conflict graph over every editing task.\n` }, ['no-colouring'], 'colouring')
})

test('control: a wave anywhere in the template fails, a legacy `wave:` does not', () => {
  only({ template: `${real.template}\nEach wave fans out across subagents.\n` }, ['no-wave'], 'template wave')
  only({ template: `${real.template}\nA **wave-shaped** cluster rolls out.\n` }, ['no-wave'], 'the retired term')
  only({ template: `${real.template}\nStep 7 clears any legacy \`wave:\`.\n` }, [], 'a legacy wave: strip')
})

test('control: step 7 without solo: true, or stamping wave:, fails', () => {
  only({ schedule: edit(real.schedule, S7, 'add `solo: true`', 'add `solo`') }, ['step7-stamps'], 'no solo')
  only({ schedule: edit(real.schedule, S7, 'For each task in the rollout:\n', 'For each task in the rollout:\n\n- Add `wave: <N>`\n') },
    ['no-wave', 'step7-stamps'], 'wave stamp')
})

test('control: a protocol 3 template fails', () => {
  only({ template: real.template.replace('protocol_version: 5', 'protocol_version: 3') }, ['protocol-5'], 'protocol 3')
})

test('control: a supersede prep that goes on past an undecided RACE fails s0-check', () => {
  only({ schedule: edit(real.schedule, S0, 'is a stop: before step 1 and\nbefore this run writes anything,', 'is no stop either:') }, ['s0-check'], 'RACE not a stop')
})

test('control: § 0 without --regenerate on the check, or without resume, fails', () => {
  only({ schedule: edit(real.schedule, S0, ' [--regenerate]`', '`') }, ['s0-check'], 'no --regenerate')
  only({ schedule: edit(real.schedule, S0, 'reconcile-rollout.py resume --rollout', 'reconcile-rollout.py status --rollout') },
    ['s0-check'], 'no resume')
})

test('control: § 0 that resolves before the register check, without --resolve or the ask, ignores its output, moves the Thread line, goes on at exit 3 or loses the stays line fails s0-self-rollout', () => {
  only({ schedule: edit(real.schedule, S0, '2. Run the remote check', '2. Then run the self-rollout check first. Run the remote check') },
    ['s0-self-rollout'], 'resolved before the register check')
  only({ schedule: edit(real.schedule, S0, 'with `<mode>` set to `--resolve`', 'with `<mode>` left empty') },
    ['s0-self-rollout'], 'no --resolve')
  only({ schedule: edit(real.schedule, S0, 'ask one AskUserQuestion,', 'run `--ensure` at once,') },
    ['s0-self-rollout'], 'cloning without the ask')
  only({ schedule: edit(real.schedule, S0, 'step 6 writes it as `{{REPO_PATH}}`', 'step 6 writes the `Local:` path as `{{REPO_PATH}}`') },
    ['s0-self-rollout'], '{{REPO_PATH}} not its output')
  only({ schedule: edit(real.schedule, S0, "step 6's Thread line keep the", "step 6's Thread line follow it, not the") },
    ['s0-self-rollout'], 'the Thread line moved to the clone')
  only({ schedule: edit(real.schedule, S0, 'non-zero exit of either mode is a stop, below.', 'non-zero exit of either mode is reported, and § 0 goes on.') },
    ['s0-self-rollout'], 'exit 3 no stop')
  only({ schedule: edit(real.schedule, S0, 'was created by this run and stays', 'was created by this run and is removed') },
    ['s0-self-rollout'], 'no stays line')
  only({ schedule: edit(real.schedule, S0, 'so a stale clone is no\n   stop,', 'so a stale clone is a stop,') },
    ['s0-self-rollout'], "a stale clone's note a stop")
  only({ schedule: edit(real.schedule, S0, 'a parent that would track it, or, from `--ensure` alone, a\n   sub-path the clone still lacks after its fast-forward)',
    'a parent that would track it, a sub-path the clone lacks)') }, ['s0-self-rollout'], "--resolve's missing sub-path a stop")
})

test('control: a Re-root guard that is gone, or names another remedy, fails reroot-guard', () => {
  only({ schedule: edit(real.schedule, S1, '**Re-root guard.**', '**Carry roots.**') }, ['reroot-guard'], 'no guard')
  only({ schedule: edit(real.schedule, S1, "(`/thread:repair` § 5's clean defer)", '(a hand edit of each task)') },
    ['reroot-guard'], 'a remedy that is not repair § 5')
})

test('control: § 0 that drops the file outcome fails', () => {
  only({ schedule: edit(real.schedule, S0, '`file <slug> <path>`', '`moved <slug>`') }, ['s0-outcomes'], 'no file')
})

test('control: the pinned report blaming step 7 (the old wording) fails', () => {
  only({ schedule: edit(real.schedule, S0, 'died before closing out [[<prior>]], so its tasks may be unstamped and',
    'died before step 7 stamped its tasks, so') }, ['interrupted-incomplete'], 'old wording')
})

test('control: an interrupted finish without the incomplete stamp, or stamping after the carry, fails', () => {
  const s0 = section(real.schedule, S0)
  const step = s0.split('\n').find((l) => l.includes('Stamp `incomplete: true` in `<new>`'))
  only({ schedule: edit(real.schedule, S0, step, '  1. Note the new rollout.') }, ['interrupted-marker'], 'no stamp')
  const carry = s0.split('\n').find((l) => l.includes('reconcile-rollout.py carry --from'))
  only({ schedule: edit(edit(real.schedule, S0, step, '  1. Note the new rollout.'), S0, carry, `${carry}\n${step}`) },
    ['interrupted-marker'], 'stamp after the carry')
})

test('control: step 5 without the queued-only rule fails', () => {
  only({ schedule: edit(real.schedule, S5, 'Solo and dependency proposals apply only to tasks in the `queued` state',
    'Solo and dependency proposals apply to every candidate') }, ['step5-queued-only'], 'any candidate')
})

test('control: the pinned report without "never", without "is incomplete", or moved to step 8 fails', () => {
  only({ schedule: edit(real.schedule, S0, 'never `/thread:execute`d as written', '`/thread:execute`d as written') },
    ['interrupted-incomplete'], 'no never')
  only({ schedule: edit(real.schedule, S0, '**[[<new>]] is incomplete**', '**[[<new>]] was written**') },
    ['interrupted-incomplete'], 'no is incomplete')
  const s0 = section(real.schedule, S0)
  const line = s0.split('\n').find((l) => l.includes('is incomplete'))
  const moved = edit(real.schedule.replace(line, '  3. Print the pinned report.'), S8, '### 8. Print summary\n',
    `### 8. Print summary\n\n${line.trim()}\n`)
  only({ schedule: moved }, ['interrupted-incomplete'], 'moved to step 8')
})

test('control: a template not born incomplete fails', () => {
  only({ template: real.template.replace(/^incomplete: true/m, '# incomplete: true') }, ['born-incomplete'], 'commented out')
})

test('control: step 7 that never clears the stamp, or clears it in step 7.5, fails', () => {
  const s7 = section(real.schedule, S7)
  const para = s7.split('\n').find((l) => l.includes('`incomplete: true`') && l.includes('last write'))
  assert.ok(para, 'control setup: the step-7 clear paragraph')
  only({ schedule: real.schedule.replace(para, '') }, ['step7-clears-stamp'], 'never cleared')
  const moved = edit(real.schedule.replace(para, ''), /^### 7\.5\. /, '### 7.5. Close out a superseded rollout\n',
    `### 7.5. Close out a superseded rollout\n\n${para}\n`)
  only({ schedule: moved }, ['step7-clears-stamp'], 'moved to step 7.5')
})

test('control: a gate dropped only at step 8, or dropped without its row, fails', () => {
  only({ schedule: edit(real.schedule, S35, 'leaves the candidate set before step 6', 'is dropped at step 8') },
    ['gate-drop-before-write'], 'dropped at step 8')
  only({ schedule: edit(real.schedule, S8, 'delete its `## Queue` row and its `## File-sets` line', 'leave the rest') },
    ['gate-drop-whole'], 'row left behind')
})

test('control: § 3.5 back on its fixed phrases, or case-sensitive, or without its why, fails gate-sweep-wide', () => {
  const scan = sentences(s(real.schedule, S35)).find((x) => x.startsWith('Scan each task body'))
  assert.ok(scan, 'control setup: the scan sentence')
  const sec = section(real.schedule, S35)
  const raw = sec.split(/(?<=[.!?]["”]?)\s+/).find((x) => collapse(x) === scan)
  assert.ok(raw, 'control setup: the raw scan sentence')
  only({ schedule: real.schedule.replace(raw, 'Scan each task body, case-insensitively, for gate language (`don\'t action until`, ' +
    '`do not action until`, `hold for`, `until a release`, `until the next release`, `gated on a release`, `human sign-off`, `wait for sign-off`).') },
  ['gate-sweep-wide'], 'the old fixed phrases')
  only({ schedule: real.schedule.replace(raw, raw.replace(/case-insensitive\w*,?\s*/i, '')) }, ['gate-sweep-wide'], 'case-sensitive')
  const why = sec.split(/(?<=[.!?]["”]?)\s+/).find((x) => /unattended lead/.test(x))
  assert.ok(why, 'control setup: the why sentence')
  only({ schedule: real.schedule.replace(why, '') }, ['gate-sweep-wide'], 'no why')
  // The sweep stays narrow: a phrase that matches anything, or phrases matched mid-word ("threshold for"), fail.
  only({ schedule: edit(real.schedule, S35, '`hold for`, ', '`hold for`, `the`, ') }, ['gate-sweep-wide'], 'a phrase matching anything')
  only({ schedule: edit(real.schedule, S35, ' and with each phrase matched where a word starts (so `hold for` skips "threshold for")', '') },
    ['gate-sweep-wide'], 'matched mid-word')
  // "until Lachy signs off" is caught by `signs off` alone, so dropping it reopens the gap.
  only({ schedule: edit(real.schedule, S35, '`signs off`, ', '') }, ['gate-sweep-wide'], 'no signs off')
})

test('control: § 3.5 keeping a quote-only match as a gate fails gate-quote-only', () => {
  const quote = section(real.schedule, S35).split(/(?<=[.!?]["”]?)\s+/).find((x) => x.includes('only quotes or describes'))
  assert.ok(quote, 'control setup: the quote-only sentence')
  only({ schedule: real.schedule.replace(quote, 'A note that only quotes or describes such wording is kept.') }, ['gate-quote-only'], 'kept as a gate')
})

test('control: step 8 without the capture block, or task-writer rewording its close line, fails capture-preflight', () => {
  only({ schedule: edit(real.schedule, S8, '**Checklist — capture-shaped notes.**', '**Checklist — other notes.**') },
    ['capture-preflight'], 'no block')
  // Only the template line changes: § 5's prose still names the phrase, so a § 5-wide match would pass this.
  const reworded = edit(real.taskWriter, null, 'First: you now own this work — mark the capture done:', 'First: you now own this work — close the capture:')
  assert.ok(section(reworded, /^## 5\. /).includes('mark the capture done'), 'control setup: the prose still names the phrase')
  only({ taskWriter: reworded }, ['capture-preflight'], 'task-writer reworded its template line')
  only({ schedule: edit(real.schedule, S8, "§ 0's resolved repo path", 'the repo') }, ['capture-preflight'], 'no repo comparison')
})

test('control: step 8 skipping any Rollout run line, or not flagging a stale one, fails capture-preflight', () => {
  only({ schedule: edit(real.schedule, S8, 'Skip a note only when its **Rollout run** line names this rollout, `[[{{ROLLOUT_SLUG}}]]`: that note is already cleared.',
    'A note that already carries a **Rollout run** line is cleared, so skip it.') }, ['capture-preflight'], 'any Rollout run line skipped')
  const stale = section(real.schedule, S8).split(/(?<=[.!?]["”]?)\s+/).find((x) => x.includes('line that names another rollout'))
  assert.ok(stale, 'control setup: the stale-line sentence')
  only({ schedule: real.schedule.replace(` ${stale}`, '') }, ['capture-preflight'], 'a stale line not flagged')
})

test('control: step 8 clearing a task from another repository fails capture-preflight', () => {
  only({ schedule: edit(real.schedule, S8, 'names another checkout of the same repo: a path other than § 0\'s resolved repo path with the same `origin` URL (`git -C <path> remote get-url origin`)',
    'names a checkout other than § 0\'s resolved repo path') }, ['capture-preflight'], 'any other path, any origin')
  const misfit = section(real.schedule, S8).split(/(?<=[.!?]["”]?)\s+/).find((x) => x.includes('different repository'))
  assert.ok(misfit, 'control setup: the misfit sentence')
  only({ schedule: real.schedule.replace(` ${misfit}`, '') }, ['capture-preflight'], 'no misfit route')
  only({ schedule: edit(real.schedule, S8, 'names another checkout of this repo, so edit', 'names another checkout, so edit') },
    ['capture-preflight'], 'the clearing line for any checkout')
})

test('control: step 1 without the carry preview fails', () => {
  only({ schedule: edit(real.schedule, S1, '<prior>.md --dry-run`', '<prior>.md`') }, ['step1-carry-preview'], 'no dry run')
})

test('control: step 6 that offers Overwrite, or asks again, fails step6-advance', () => {
  only({ schedule: edit(real.schedule, S6, 'advance: write the next free ordinal, never **Overwrite**',
    'offer **Overwrite**, **Advance** or **Cancel**') }, ['step6-advance'], 'overwrite offered')
  only({ schedule: edit(real.schedule, S6, 'When today\'s name is taken, advance',
    'To replace a note you just wrote in error, offer **Overwrite** (replace the same-day note). When today\'s name is taken, advance') },
  ['step6-advance'], 'the old same-day Overwrite branch')
  only({ schedule: edit(real.schedule, S6, 'When today\'s name is taken, advance: write the next free ordinal, never **Overwrite**.',
    'When today\'s name is taken, offer only **Advance** or **Cancel**, never **Overwrite**: Advance writes the next free ordinal.') },
  ['step6-advance'], 'the old Advance/Cancel prompt')
})

test('control: a description that drops the queue fails', () => {
  const d = description(real.schedule)
  only({ schedule: real.schedule.replace(d, d.replaceAll('queue', 'plan')) }, ['description'], 'no queue')
})

test('control: a manifest or README row that still has schedule build waves fails', () => {
  only({ manifests: [real.manifests[0].replace('orders tasks into a queue', 'clusters tasks into parallel-safe waves'),
    ...real.manifests.slice(1)] }, ['manifests'], 'plugin.json')
  only({ manifests: [real.manifests[0], real.manifests[1].replace('a queue of tasks', 'parallel-safe waves'),
    real.manifests[2]] }, ['manifests'], 'marketplace.json')
  only({ manifests: [real.manifests[0], real.manifests[1], real.manifests[2].replace('Orders the backlog into a queue',
    'Computes wave structure from file-overlap')] }, ['manifests'], 'README wave structure')
  only({ manifests: [...real.manifests.slice(0, 2), real.manifests[2].replace('`protocol_version: 5`', '`protocol_version: 3`')] },
    ['manifests'], 'README protocol 3')
})

test('control: step 7 that stamps model: fable again fails starting-rung', () => {
  only({ schedule: edit(real.schedule, S7, 'For each task in the rollout:\n',
    'For each task in the rollout:\n\n- For tasks the user confirmed as hard in step 4.7, add `model: fable`\n') }, ['starting-rung'], 'model: fable bullet')
})

test('control: § 4.7 without its never-lower sentence fails rung-no-lower', () => {
  only({ schedule: edit(real.schedule, S47, 'It stamps nothing over a task that already has a non-empty `rung:`, or a candidate whose legacy stamps ' +
    'map to the top rung (step 7). ', '') }, ['rung-no-lower'], 'no sentence')
})

test('control: step 8 without the ladder-refused block fails ladder-refused-preflight', () => {
  only({ schedule: edit(real.schedule, S8, '**Checklist — ladder refused.**', '**Checklist — other.**') }, ['ladder-refused-preflight'], 'no block')
})

test('control: step 7 naming no block for an unrecognised value fails legacy-left-preflight', () => {
  only({ schedule: edit(real.schedule, S7, 'listing it in step 8\'s "Checklist — legacy values left in place" block', "naming it in step 8's summary") },
    ['legacy-left-preflight'], 'dangling reference')
  only({ schedule: edit(real.schedule, S8, '**Checklist — legacy values left in place.**', '**Checklist — other values.**') },
    ['legacy-left-preflight'], 'no block')
})

test('control: a tier word in § 4.7 fails no-tier', () => {
  only({ schedule: edit(real.schedule, S47, 'Every task starts on', `${TIER_WORDS[2]} runs by default. Every task starts on`) }, ['no-tier'], 'tier word')
})

test('control: step 1 without its refusal sentence fails step1-carry-refusal', () => {
  only({ schedule: edit(real.schedule, S1, 'A non-zero preview exit stops the run before this run writes a rollout note or a task stamp: print its stderr verbatim.', '') },
    ['step1-carry-refusal'], 'no refusal')
})

test("control: step 1 losing its older prior's carry paragraph, or naming `restamp` outside it, fails step1-carry-refusal", () => {
  for (const [label, from, to] of [
    ['no paragraph label', "**An older prior's carry.**", '**A prior.**'],
    ['restamp in the preview', 'It writes nothing and prints one line per task linked to the prior rollout.',
      'It writes nothing and prints one line per task linked to the prior rollout. It prints `restamp` lines.'],
  ]) only({ schedule: edit(real.schedule, S1, from, to) }, ['step1-carry-refusal'], label)
})

test("control: the template's round-2 budget wording fails rung-budget", () => {
  only({ template: real.template.replace("A task whose implement stage starts on the ladder's top rung costs more there, not less",
    'A task on the top rung (stamped there, or climbed there) costs more there, not less') }, ['rung-budget'], 'round 2 wording')
})

test('control: a step 2.8 refusal that goes on to write fails rollout-settings', () => {
  only({ schedule: edit(real.schedule, S28, '**A non-zero exit stops the run before this run writes a rollout note or a task stamp**', '**A non-zero exit is a warning: carry on with the built-ins**') },
    ['rollout-settings'], 'refusal writes')
})

test('control: a confirm that names no sources fails rollout-settings', () => {
  only({ schedule: edit(real.schedule, S28, 'name each value and its source in the confirm batch', 'name each value in the confirm batch') },
    ['rollout-settings'], 'no sources')
})

test('control: step 6 without the {{PARALLEL_CEILING}} substitution fails rollout-settings', () => {
  only({ schedule: edit(real.schedule, S6, '- `{{PARALLEL_CEILING}}` — `parallel_ceiling` as step 2.8 resolved it\n', '') }, ['rollout-settings'], 'no substitution')
})

test('control: a template with a hardcoded max_review_rounds fails rollout-settings', () => {
  only({ template: real.template.replace('max_review_rounds: {{MAX_REVIEW_ROUNDS}}', 'max_review_rounds: 4') }, ['rollout-settings'], 'hardcoded')
})

test('control: orient reading rollout state itself fails', () => {
  only({ orient: edit(real.orient, /^### 6\./, 'unfinished-rollout check', 'reconcile-rollout.py status read') },
    ['orient-defers'], 'orient reads status')
})

test('control: step 3 without its order-line bullet fails order-hints', () => {
  const s3 = section(real.schedule, S3)
  const bullet = s3.split('\n').find((l) => l.startsWith('- ') && l.includes('`order`'))
  assert.ok(bullet, 'control setup: the step 3 order-line bullet')
  only({ schedule: edit(real.schedule, S3, `${bullet}\n`, '') }, ['order-hints'], 'no step 3 bullet')
})

test("control: § 0's interrupted finish dropping its order lines fails interrupted-order", () => {
  only({ schedule: edit(real.schedule, S0, "keep them for step 1's report and step 3", 'ignore them') }, ['interrupted-order'], 'dropped')
})

test('control: a template that lets priority jump a Solo task fails solo-rank', () => {
  only({ template: real.template.replace('holds every task whose row is below it, whatever its `priority:`',
    'holds every task whose row is below it and whose `priority:` is no higher') }, ['solo-rank'], 'template')
})

// inert-paths (ADR 0045, p29-3)
test('control: § 2.9 recording with no yes, blocking on record, counting an error line, or run on the serial path fails inert-paths', () => {
  only({ schedule: edit(real.schedule, S29, 'On yes: `python3', 'Then `python3') }, ['inert-paths'], 'record with no yes')
  only({ schedule: edit(real.schedule, S29, 'It never blocks the schedule, and this skill', 'It halts the schedule, and this skill') }, ['inert-paths'], 'record blocks')
  only({ schedule: edit(real.schedule, S29, '; a line with an `error` (the check itself failed) is neither a failure nor a pass', '') }, ['inert-paths'], 'error lines counted')
  only({ schedule: edit(real.schedule, null, 'Steps 2, 2.5–2.9, 4', 'Steps 2, 2.5–2.8, 4') }, ['inert-paths'], 'serial runs § 2.9')
  only({ schedule: edit(real.schedule, S29, ", name the refusing rollout in the confirm batch,", ',') }, ['inert-paths'], 'no refusing rollout named')
  only({ schedule: edit(real.schedule, S29, "; run it, and `record` below, with the Bash tool's `timeout: 600000`: the proof's own deadline (PROOF_BUDGET_S, 180 s) ends it first", '') },
    ['inert-paths'], 'propose and record with the default Bash timeout')
})

// p80-1: a finished chain's commits ahead of origin.
test("control: a chain-only exit that stops a run writing a note, or lets any run past, fails chain-only", () => {
  only({ schedule: edit(real.schedule, S0, 'it is no stop, and it drops no\n  pickup.', 'it is a stop.') }, ['chain-only'], 'no-stop sentence removed')
  only({ schedule: edit(real.schedule, S0, "- **A run that will write a note** (§ 0's check printed `none` or `supersede <prior>`): it", '- **Any run**: it') },
    ['chain-only'], 'not limited to a run that writes a note')
})

test('control: a join past a finished chain\'s commits, one that keeps its pickup, or a stop with no remedy fails chain-only-join', () => {
  only({ schedule: edit(real.schedule, S0, "so the exit is a stop, and step 2's pickup drop applies", "so step 2's pickup drop applies") }, ['chain-only-join'], 'no stop')
  only({ schedule: edit(real.schedule, S0, "so the exit is a stop, and step 2's pickup drop applies", 'so the exit is a stop') }, ['chain-only-join'], 'no pickup drop')
  only({ schedule: edit(real.schedule, S0, ': run python3 <this run\'s root>/skills/execute/scripts/land-chain.py land --repo <c> --branch <b> (again while it exits 4), then re-run', ': re-run') },
    ['chain-only-join'], 'no remedy')
})

test('control: a late join that never re-reads the check, reads it after the hand-over, or joins on another exit fails chain-only-late-join', () => {
  const LATE = section(real.schedule, S6).match(/     \*\*First, when this run's last pushed-base[\s\S]*?the join's stop line\. /)[0]
  const DONE = "as on § 0's join.\n"
  only({ schedule: edit(real.schedule, S6, LATE, '') }, ['chain-only-late-join'], 'removed')
  only({ schedule: edit(edit(real.schedule, S6, LATE, ''), S6, DONE, `${DONE}${LATE}\n`) }, ['chain-only-late-join'], 'after the hand-over')
  only({ schedule: edit(real.schedule, S6, 'Only exit 0 goes on to the hand-over', 'Exit 0 or 3 goes on to the hand-over') }, ['chain-only-late-join'], 'only exit 0 loosened')
})
