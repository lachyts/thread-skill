// The estate pass's lead (p25-3; ADR 0041): skills/orient-all/SKILL.md runs estate-scan.py, the grading and status
// agents, estate-rank.py and estate-dispatch.py, asks the decision round, forks the schedules and starts the sessions.
// Its script half is tests/estate-dispatch.test.mjs; this file pins the prose to the scripts, to the siblings it cites,
// and to the docs that name it. Twenty-one rules:
//   o1  the headings, in order, and none of the retired or forbidden words.
//   o2  § 2 runs estate-scan.py, `estate-dispatch.py slices` and `estate-rank.py rank`, cites readiness-grade.md
//       § The grading agents, and briefs the status agents to run /thread:status and return the number of the status
//       § 4 Recommended action rule that matched; no ranking rule is restated. Under the agent cap (p50-2) it starts
//       one grading agent per `slices` `agents[]` entry, waits on the grades files, never a completion notice, groups
//       the re-asked slices under `cap`, and repeats `--grades` once per file.
//   o3  § 1's budget options; § 2 step 6's **Terms first.** sits between the rank line and step 7, rewords only
//       `terms[]` rows in `rounds.oneCalls[]` or `rounds.grill[]`, and re-ranks before step 7 logs and step 8 drops
//       (p60-6); § 3 runs `rounds --budget` and ends with each asked sign-off's gateText and bounce verbatim; § 4
//       passes `asks` verbatim, prints a later sign-off's gates again before its call, maps a label to its full text
//       through texts[], and cites repair § 3's "presented verbatim"; § 5 is in conversation, "stop" ends it, and
//       record folds line breaks; §§ 4-5 put every question and Grill decision as one run on Chorus's shared sitting,
//       acted on once answered, a `choice` Board on the Stage with each card's Owner first, a Grill decision that hangs
//       on an earlier answer held to a second run (a moot one recorded as moot), the pick list the next run, and § 9
//       prints both runs (p62-5).
//   o4  §§ 4-5 record through estate-dispatch.py, each call spelled out from its decision (§ 4's from
//       `rounds.oneCalls[]`, the bare question): --question <decision.question>, --recommended
//       <decision.options[0]> and [--fork <decision.fork>], `--fork` exactly when the decision carries one; and
//       DECISIONS_HEADING and RULING_LINE are schedule step 7's heading and orient § 5's ruling line (a python child
//       loads them).
//   o5  § 4's Unpark and sign-off writes: estate-rank.py unpark, snooze --ready and kill, and approve-gates --tasks,
//       run from the task's rollout's engine root (`engine-snapshot.py resolve`, ADR 0043), never this session's.
//   o6  § 6 runs `plan`, forks `/thread:schedule <entry.args>` with the projectSlug line, one batch at a time, and
//       answers schedule's questions in exactly 16 items, § 0's clone question (ADR 0042) with the No, since no fork
//       holds Lachy's yes; schedule's **Under orient-all.** paragraph cites orient-all § 6 and routes nothing, S1 and S4
//       name orient-all, and nothing pairs orient-all with --regenerate.
//   o7  § 7 runs `sessions` with --wrote and --status and starts exactly items[]; its table's numbers; the Session
//       tools in order, state from the list only, identity-only reads; orient and repair candidates by the item's
//       exact `title` alone (sessions cuts it); row 8 needs plan.reinstate[] and canExecute; create_thread, the
//       paste-ready prompts, orients last with the note line; its cites; a Leg item listed on the Chorus Stage
//       through `stamp-start`, never started, never stamped off the Stage, and never a manual hand-over on the Stage
//       but with no launch (P44-4, ADR 0076 d4); and `start: unattended` only in the Don't, which names that
//       `stamp-start`; orient items' folder rung order, never started without a `cwd`, a misplaced same-titled Session
//       neither relayed nor started beside, § 8's not-started line (p66-1).
//   o8  § 9 asks nothing, writes only under $S, runs `plan --rounds --assume-answered` and `sessions` with no --wrote,
//       runs no `estate-dispatch.py log` and no `decided-for-you --write`, and names every command it never runs
//       (`stamp-start` among them).
//   o9  plugin-root.md, CONTEXT.md (**Decision round**, **Dispatch plan**, **Big project**, **Small project**, **Pick
//       list**), ADR 0041's p25-3 ruling and the README row name the skill.
//   o10 status parity: estate-dispatch.py's STATUS_ACTIONS opens each of status § 4's thirteen numbered
//       **Recommended action** rules, the set that starts something is exactly {6, 7, 8, 11, 13}, and § 7's table
//       names the same numbers.
//   o11 the Grade log (p25-4): § 2 step 7 runs `estate-dispatch.py log --rank` with `--scan`, guarded "Unless this is a
//       dry run"; § 9 runs §§ 2–3 without that step and names the verb among the commands it never runs; the Scope
//       lists it among the writes; and CONTEXT.md § Run record and tuning has **Grade log**, naming the writer.
//   o12 the roster (p34-7): an execute item's candidates are the Sessions whose `list_sessions` line carries
//       `leads the Rollout <rollout>` as one of its parts, wherever it stands, its slug equal to the item's rollout
//       exactly (case aside, never a prefix), whatever the Session's name; the names count only when no line names
//       the slug (`leads a Rollout` names none), after the roster; a roster candidate is relayed unread, and every
//       candidate relayed is named by its id, a lead's `<Project> rollout` being shared; a busy candidate is held and
//       named by its id; two or more roster leads start nothing, each named by id; a led rollout's execute item
//       never gets `create_thread` (a Leg item is listed, never started: P44-4), a bar held to those items, so a repair item beside its lead still gets its card;
//       and a raise is reported as raised, never counted as started (§ 7, § 8 and the Don't), with the `Demo rollout`
//       worked example, relayed into by its id with no card raised.
//   o13 the pick list (p35-1; ADR 0061): § 7 opens, before step 1, with **The pick list first.**, which passes
//       `plan.pickAsk` whatever the budget, offering the top PICK_MAX and PICK_NONE (a python child loads both); step 1
//       passes `--open` and `--typed`; § 6 passes `plan --status`; § 4 and the Don't hold a big project's own-session
//       hold, the Don't asking past the budget only for sign-offs and the pick list; § 8 reports `unmatched[]` and
//       names `/thread:repair [[<rollout>]]`; § 9 prints `pickAsk`, never asked, and its commands pass no `--open` or
//       `--typed`; and ADR 0061 exists and the skill cites it.
//   o14 the estate rank (ADR 0067 d9): § 7 runs `estate-dispatch.py rank-stamp` with --rank, --plan and --wrote before
//       step 1's `sessions`, guarded "Unless this is a dry run"; an exit 1 runs the line once more and a second goes to
//       § 8, which reports its `failed` and `notReached[]` as a caveat; the Scope lists it among the writes, and § 9
//       names it among the commands it never runs; its paragraph says `--wrote` takes absolute paths (p50-2).
//   o15 the children stay silent (Lachy's ruling, 2026-11-07): every `create_thread` § 7 spells out (`create_thread`
//       with ...) passes `report_back: false`, step 4.6's Codex Desktop starts pass it too, § 9 prints it on each call
//       it would make, nothing in the skill turns report-back on, and § 8 answers a report's or a relay's Close in
//       one line.
//   o16 the Drop grade (p50-3, ADR 0077 d4): § 2 step 8 runs `estate-dispatch.py drop --rank` with `--by orient-all`,
//       guarded "Unless this is a dry run"; § 4 runs `drop --task <slug> --why <decision.why> --by orient-all` once
//       `record` exits 0 on a `drop: true` entry's Drop it, never passing it in `--decided` (`plan.dropped[]`); § 6
//       step 1 never names it in `--decided`; § 8 names `plan.dropped[]` once and words the `drop` and `dropped` whys
//       and the refusal count; § 9 names the verb among those it never runs and prints `would drop:`; the Scope lists
//       it among the writes.
//   o17 the engine root is a key (p63-4): § 7 step 4's `<root>` is the `root` key of the JSON line `engine-snapshot.py
//       resolve` prints, never the line itself, as § 4's Sign-off reads the `root` and `note` keys; no `<root>` is
//       "what" resolve prints.
//   o18 the write before the stamp (p63-4): answer 16 puts a fork's `decided-for-you --write` before it stamps any
//       member's `rollout:` and never has this session run it after a fork returns; schedule's **The orient-all
//       form.** says the same and why (a stamped member is in flight, so it lands in `refused[]`).
//   o19 one command per item (p63-4): the `## Process` preamble says zsh never word-splits a parameter expansion and
//       gives the per-item forms (a `while IFS= read -r` file, an array `"${notes[@]}"`) for § 6 step 2 and § 7
//       step 4.
//   o20 one needs-you list (p71-5, ADR 0090 § p71-5 d5-d6): § 2 runs `unfinished-rollout.py needs-you` into
//       `"$S/needs-you.json"`, and its failure runs the lines with no flag; the `rounds` line (§ 3) and the `plan`
//       lines (§ 6 and § 9) pass `--needs-you "$S/needs-you.json"`; § 4's Sign-off names that list; § 7 leaves a
//       ticked big project's stops to the repair beside its orient and to § 4's round only the gates it asked of a
//       small project's rollouts, and "has no sign-off step" is gone; the Scope and the Steps name the read; and
//       SIGN_OFF_LINE and REPAIR_LINE open with REPAIR_BESIDE and ROUND_LINE with ROUND_CLAUSE, naming its gates, the
//       openings orient § 2 reads (a python child loads them).
//   o21 a task he filed (p83-1): § 5 puts FILED_SAID's sentence (a python child loads it) on its card as a `Filed` row
//       and in conversation after the question; §§ 4 and 5 run `estate-dispatch.py place --by orient-all` after
//       `record` and before § 6, never on a `Not now…`; § 2 step 8 never drops one unseen; and the Scope lists the
//       write (§ 9's never-run list is o8's).
// One pure function, check(files, consts), returns the failing rules; every control mutates one place and fails exactly
// its rule. Reads files only (the python child imports estate-dispatch.py, which runs nothing at import).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { collapse, readIf, root, section, slice, FENCE } from '../lib/contract-text.mjs'

const SKILL = 'skills/orient-all/SKILL.md'
const SCHEDULE = 'skills/schedule/SKILL.md'
const STATUS = 'skills/status/SKILL.md'
const ORIENT = 'skills/orient/SKILL.md'
const PLUGIN_ROOT = 'skills/_shared/plugin-root.md'
const CONTEXT = 'CONTEXT.md'
const ADR = 'docs/adr/0041-orient-all-runs-the-estate-pass.md'
const ADR61 = 'docs/adr/0061-orient-all-sweeps-low-thinking-work.md'
const README = 'README.md'
const SCRIPT = 'skills/_shared/scripts/estate-dispatch.py'

const HEADINGS = ['## Scope', '## Invocation forms', '## Process', '### 1. The budget', '### 2. Scan, status and grade',
  '### 3. The Ranked slate', '### 4. The One-call round', '### 5. Grill rounds', '### 6. Schedule', '### 7. Start',
  '### 8. Report', '### 9. Dry run', "## Don't", '## Steps that need no ask']
// Words the skill must not use, built from parts where the word itself is pinned elsewhere in tests/ (queue-only,
// rung-vocabulary and execution-fit-shapes count every hit).
const FORBIDDEN = [new RegExp(['wa', 've'].join(''), 'i'), new RegExp(['rollout', '-?\\s*', 'shaped'].join(''), 'i'),
  new RegExp(['max', 'tier'].join('_')), /\$\{?\d/, /native child/, /done, merged/]
const STARTS = [6, 7, 8, 11, 13]

const PY = `
import importlib.util, json, sys
sys.dont_write_bytecode = True
s = importlib.util.spec_from_file_location("thread_estate_dispatch", sys.argv[1])
m = importlib.util.module_from_spec(s)
s.loader.exec_module(m)
print(json.dumps({"STATUS_ACTIONS": {str(k): list(v) for k, v in m.STATUS_ACTIONS.items()},
                  "DECISIONS_HEADING": m.DECISIONS_HEADING, "RULING_LINE": m.RULING_LINE, "LABEL_MAX": m.LABEL_MAX,
                  "PICK_MAX": m.PICK_MAX, "PICK_NONE": m.PICK_NONE, "ROUND_CLAUSE": m.ROUND_CLAUSE,
                  "ROUND_LINE": m.ROUND_LINE, "REPAIR_BESIDE": m.REPAIR_BESIDE,
                  "SIGN_OFF_LINE": m.SIGN_OFF_LINE, "REPAIR_LINE": m.REPAIR_LINE, "FILED_SAID": m.FILED_SAID}))
`
function constants() {
  const r = spawnSync('python3', ['-c', PY, path.join(root, SCRIPT)], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

const C = (s) => (s == null ? '' : collapse(s))
const sec = (text, re) => section(text ?? '', re) ?? ''
// The `##`/`###` headings outside fences.
function headings(text) {
  const out = []
  let fence = false
  for (const l of (text ?? '').split('\n')) {
    if (FENCE.test(l)) { fence = !fence; continue }
    if (!fence && /^#{2,3} /.test(l)) out.push(l.trim())
  }
  return out
}
// status § 4's **Recommended action** rules: { n: text } from the numbered items after the label.
function statusRules(text) {
  const s4 = slice(sec(text, /^### 4\. Render the situational report/), /^\*\*Recommended action\*\*/, /^\*\*A refused ladder\.\*\*/) ?? ''
  const out = {}
  for (const l of s4.split('\n')) {
    const m = l.match(/^(\d+)\. (.*)$/)
    if (m) out[m[1]] = m[2]
  }
  return out
}
// § 7's allow-list table: [{ nums, item }] from each body row's first two cells.
function tableRows(s7) {
  return s7.split('\n').filter((l) => /^\s*\| *\d/.test(l)).map((l) => {
    const cells = l.split('|').slice(1, -1).map((c) => c.trim())
    const nums = []
    for (const part of cells[0].split(',')) {
      const r = part.trim().match(/^(\d+)(?:–(\d+))?/)
      if (!r) continue
      const a = Number(r[1])
      const b = r[2] ? Number(r[2]) : a
      for (let n = a; n <= b; n++) nums.push(n)
    }
    return { nums, item: cells[1] ?? '' }
  })
}

// { fails: sorted rule names, details }; fails [] means every rule holds.
function check(files, consts) {
  const fails = new Set()
  const details = []
  const flag = (rule, why) => { fails.add(rule); details.push(`${rule}: ${why}`) }
  const need = (rule, name, text, patterns) => {
    if (!text) return flag(rule, `${name} is missing`)
    for (const p of patterns) {
      const hit = typeof p === 'string' ? text.includes(p) : p.test(text)
      if (!hit) flag(rule, `${name} does not contain ${p}`)
    }
  }
  const skill = files[SKILL] ?? ''
  const all = C(skill)
  const S = (re) => C(sec(skill, re))
  const s1 = S(/^### 1\. /)
  const s2 = S(/^### 2\. /)
  const s3 = S(/^### 3\. /)
  const s4 = S(/^### 4\. /)
  const s5 = S(/^### 5\. /)
  const s6raw = sec(skill, /^### 6\. /)
  const s6 = C(s6raw)
  const s7raw = sec(skill, /^### 7\. /)
  const s7 = C(s7raw)
  const s8 = S(/^### 8\. /)
  const s9 = S(/^### 9\. /)
  const dont = S(/^## Don't/)

  // o1: the headings, and the words.
  const heads = headings(skill)
  if (JSON.stringify(heads) !== JSON.stringify(HEADINGS)) flag('o1', `headings are ${JSON.stringify(heads)}`)
  for (const re of FORBIDDEN) if (re.test(skill)) flag('o1', `${SKILL} holds ${re}`)

  // o2: § 2.
  need('o2', '§ 2', s2, ['estate-scan.py', 'estate-dispatch.py slices', 'estate-rank.py rank',
    'readiness-grade.md` § The grading agents', '/thread:status', 'the number (1–13) of the status § 4 **Recommended action** rule',
    'one grading agent per `agents[]` entry', 'never on a completion notice', '`--grades` repeats once per file',
    'The re-asked slices go to agents grouped under `cap`, less any status agents still running'])
  if (/Parked homes last/.test(all)) flag('o2', 'the skill restates the ranking key')

  // o3: the budget, the slate's sign-offs, the round, the grills.
  need('o3', '§ 1', s1, ['`15 minutes`', '`30 minutes (Recommended)`', '`60 minutes`', '`No decisions now`'])
  // A reword after step 8's drop would make each confident Drop a `Drop this task?` One call at the re-rank (p60-6).
  const s2raw = sec(skill, /^### 2\. /)
  const rankLineAt = s2raw.search(/^6\. `python3 [^`]*estate-rank\.py rank /m)
  const termsAt = s2raw.indexOf('**Terms first.**')
  const step7At = s2raw.search(/^7\. /m)
  if (!(rankLineAt >= 0 && rankLineAt < termsAt && termsAt < step7At)) {
    flag('o3', `§ 2's **Terms first.** (${termsAt}) is not between step 6's rank line (${rankLineAt}) and step 7 (${step7At})`)
  }
  need('o3', "§ 2's **Terms first.**", C(s2raw.split(/\n\s*\n/).find((p) => p.trimStart().startsWith('**Terms first.**')) ?? ''),
    ['`terms[]`', '`rounds.oneCalls[]` or `rounds.grill[]`', "run this step's rank line once more", 'before step 7 logs and step 8 drops'])
  need('o3', '§ 3', s3, ['estate-dispatch.py rounds', '--budget <N>', 'its `gateText` verbatim', 'its `bounce` verbatim',
    "immediately before § 4's first call"])
  need('o3', '§ 4', s4, ['`rounds.asks[i]` to AskUserQuestion\'s `questions` verbatim',
    /a sign-off whose `gateText` was not printed since the last call, print it \(and its bounce\) again/,
    'no sign-off is ever asked unseen', '`texts[]`', 'a gate is presented verbatim, repair § 3', 'Sign-offs are always asked'])
  need('o3', '§ 5', s5, ['in conversation', 'Lachy\'s "stop" ends the rounds', '`record` folds their line breaks',
    "join § 4's run after its last `rounds.asks[]` question", 'Once a run is answered, record each answer'])
  // p62-5: every question and Grill decision is one run on the shared sitting, nothing acted on between two cards,
  // a Board on the Stage, a Grill decision that hangs on an earlier answer held to a second run, and the dry run
  // prints both runs.
  need('o3', '§ 4 one run', s4, ['**One run (the shared sitting).**', '`~/repos/tools/chorus/skills/_sitting/SITTING.md`',
    'its part **Every sitting** alone', 'Nothing is recorded, signed or run between two cards', 'is the next run',
    '`select:mcp__chorus__show_board`', '`choice`', 'a skipped sign-off signs nothing',
    '`{label: "Owner", role: "kind", text: "Yours: <why>"}`', "Act on the answers once the run is answered"])
  need('o3', '§ 5 second run', s5, ['**Held to a second run.**', 'matters only under one answer of an earlier decision',
    '--answer "moot: <the earlier answer>"', 'answered or recorded moot'])
  need('o3', '§ 9 one run', s9, ['`first run: <n> cards (<a> questions, <g> Grill decisions)`',
    '`second run: <h> held Grill decisions`', 'the pick list, the next run'])

  // o4: the decision write, spelled out from the decision, and pinned to schedule step 7 and orient § 5.
  const RECORD = ['estate-dispatch.py record', '--question <decision.question>', '--recommended <decision.options[0]>',
    '[--fork <decision.fork>]', '`--fork` exactly when the decision carries one']
  need('o4', '§ 4', s4, [...RECORD, '`rounds.oneCalls[]`', '`decision.question` is the bare question'])
  need('o4', '§ 5', s5, [...RECORD, '--answer <his words>'])
  const heading = (consts.DECISIONS_HEADING ?? '').replace('{date}', '<YYYY-MM-DD>')
  const ruling = (consts.RULING_LINE ?? '').replace('{stamp}', '<UTC ISO>').replace('{fork}', '<fork>').replace('{answer}', '<ruling>')
  if (!heading || !sec(files[SCHEDULE], /^### 7\. Update each task's frontmatter/).includes(`\n${heading}\n`)) {
    flag('o4', `schedule step 7 does not hold DECISIONS_HEADING ${heading}`)
  }
  if (!ruling || !C(sec(files[ORIENT], /^### 5\. Reshuffle/)).includes(`\`${ruling}\``)) flag('o4', `orient § 5 does not hold RULING_LINE ${ruling}`)

  // o5: the Unpark and sign-off writes.
  need('o5', '§ 4', s4, ['estate-rank.py unpark <note>', 'estate-rank.py snooze <note> --ready', 'estate-rank.py kill <note>',
    'reconcile-rollout.py approve-gates --tasks <slug>', "engine-snapshot.py resolve --rollout <the index entry's rollout>",
    '`python3 <root>/skills/execute/scripts/reconcile-rollout.py approve-gates --tasks <slug> --rollout <rollout-note>`'])

  // o6: the schedule forks and their answers.
  need('o6', '§ 6', s6, ['estate-dispatch.py plan', '/thread:schedule <entry.args>', 'name the note with slug <entry.projectSlug>',
    'never two batches at once'])
  const answers = slice(s6raw, /^3\. \*\*Schedule's questions, answered\.\*\*/, /^4\. /) ?? ''
  const items = answers.split('\n').filter((l) => /^ {3}\d+\. /.test(l)).map((l) => Number(l.trim().split('.')[0]))
  if (JSON.stringify(items) !== JSON.stringify(Array.from({ length: 16 }, (_, i) => i + 1))) flag('o6', `the answers are numbered ${JSON.stringify(items)}`)
  need('o6', "§ 6's answers", C(answers), ['routes nothing', '`none`', 'Advance', 'kebab', '`projectSlug`', '`plan_approval: required`',
    "§ 0's clone question (exit 4)", 'the fork takes the No', 'a non-null `stop` stops the fork before writing'])
  const schedule = files[SCHEDULE] ?? ''
  const under = C(schedule.split(/\n\s*\n/).find((p) => p.startsWith('**Under orient-all.**')) ?? '')
  need('o6', "schedule's **Under orient-all.**", under, ['orient-all § 6', 'routes nothing', 'the slug its prompt gives'])
  if ((C(schedule).match(/under orient § 7 or orient-all § 6/gi) ?? []).length !== 2) flag('o6', 'S1 and S4 do not both name orient-all § 6')
  for (const t of [skill, schedule]) {
    for (const l of t.split('\n')) {
      if (l.includes('--regenerate') && /orient-all/.test(l)) flag('o6', `a line pairs orient-all with --regenerate: ${l.trim()}`)
    }
  }
  if (skill.split('\n').some((l) => l.includes('--regenerate') && !dont.includes(C(l).trim()))) flag('o6', '--regenerate outside the Don\'t')

  // o7: the sessions.
  need('o7', '§ 7', s7, ['estate-dispatch.py sessions', '--wrote', '--status', 'Start exactly `items[]`, never another',
    'never from a read', 'asking only whether it is that rollout\'s lead;',
    "An orient item's only candidates are Sessions named exactly the item's `title`",
    "a repair item's only Sessions named exactly its `title`", 'the name `create_thread` was given',
    'No other Session ever holds an orient or repair item', '`create_thread`', 'paste-ready prompt', 'then orient last',
    'Child orients start after every execute', "the orient prompt's second line names the note",
    '`skills/execute/legs.md` § Hand over', 'handoff § Success contract'])
  const order = ['list_sessions', 'read_session', 'relay_session'].map((t) => s7.indexOf(`\`${t}\``))
  if (order.some((i) => i < 0) || !(order[0] < order[1] && order[1] < order[2])) flag('o7', `the Session tools are out of order: ${order}`)
  need('o7', 'the skill', all, ['whatever the budget'])
  const rows = tableRows(s7raw)
  const starts = rows.filter((r) => !/^nothing/.test(r.item)).flatMap((r) => r.nums).sort((a, b) => a - b)
  const nothing = rows.filter((r) => /^nothing/.test(r.item)).flatMap((r) => r.nums).sort((a, b) => a - b)
  if (JSON.stringify(starts) !== JSON.stringify(STARTS)) flag('o7', `§ 7's table starts on ${JSON.stringify(starts)}`)
  if (JSON.stringify(nothing) !== JSON.stringify([1, 2, 3, 4, 5, 9, 10, 12])) flag('o7', `§ 7's nothing row is ${JSON.stringify(nothing)}`)
  const row8 = rows.find((r) => r.nums.includes(8))?.item ?? ''
  if (!/plan\.reinstate\[\]/.test(row8) || !row8.includes('`canExecute`')) flag('o7', 'row 8 does not name plan.reinstate[] and `canExecute`')
  const stamps = skill.split('\n').filter((l) => l.includes('start: unattended'))
  if (stamps.length !== 1 || !dont.includes(C(stamps[0]).replace(/^- /, '').trim())) flag('o7', '`start: unattended` outside the Don\'t')
  // P44-4 (ADR 0076 d4): the one stamp a pass writes is § 7 step 4's `stamp-start` on a Leg item on the Chorus Stage.
  if (!(stamps[0] ?? '').includes("other than through § 7 step 4's `stamp-start` on a Leg item on the Chorus Stage")) {
    flag('o7', "the Don't's `start: unattended` line does not name step 4's `stamp-start` on a Leg item")
  }
  need('o7', '§ 7 step 4', s7, ['A Leg item is listed, never started (ADR 0076 d4)',
    "With Chorus's `list_sessions` answering, each Leg item gets `python3 <root>/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout <vault>/<item.note>`",
    'whatever its `manual`', 'A Leg item gets no candidate search, relay, `create_thread` or raise, so steps 4.2–4.5 name execute items only',
    // 4.6: Codex Desktop keeps create_thread for the Leg items of notes this pass wrote, never stamped
    "A Leg item for a note this pass wrote is started with that host's `create_thread`, never stamped",
    // step 5: off the Stage a Leg item is never stamped; its block is its one start path
    'Off the Stage a Leg item is never stamped (ADR 0076 d4): its block is labelled `paste-ready prompt (not listed: off the Stage, this is how Leg 1 starts)`',
    // step 6: on the Stage a Leg item is never a manual hand-over, but one with no launch
    'On the Stage a Leg item is never a manual hand-over: it is listed whatever its `manual`',
    "one whose `why` names `chain_copies:` is stamped and reported unlisted, `blocked by chain_copies: <why>`, fix the note",
    'one with no `cwd` (row 1 names no launch) is never stamped, and stays a labelled manual hand-over'])
  need('o7', '§ 8', s8, ["the chains listed (§ 7 step 4: each Leg item's `stamp-start`), each with its undo line"])
  // p66-1: an orient item opens in its own project's folder, by the rungs `sessions` walks in order; with none it is
  // never started, and a Session of its title in another project is misplaced: no candidate, and nothing beside it.
  need('o7', '§ 7 steps 3 and 4', s7, ["`sessions` sets an orient item's `cwd`, the first of these that answers",
    'carries `cwd: null`, `manual: true` and `notStarted`', 'is never started, on the Stage or off it',
    'An orient item with no `cwd` has no candidates', 'A Session named so in another project is misplaced',
    'the item is neither relayed into it nor started beside it', 'No candidate, and no misplaced Session (step 4.2)'])
  const rungs = ['(`home`)', '(`projects`)', '(`launch`)', '(`repos`)'].map((r) => s7.indexOf(r))
  if (rungs.some((i, k) => i < 0 || (k > 0 && i <= rungs[k - 1]))) flag('o7', `§ 7 step 3's folder rungs are out of order: ${rungs}`)
  need('o7', '§ 8', s8, ['`[[<project>]] not started: <notStarted>`', '(a misplaced Session, § 7 step 4.2)'])

  // o8: the dry run.
  need('o8', '§ 9', s9, ['It asks nothing', 'writes only under `$S`', '--rank "$S/rank.json"', '--scan "$S/scan.json"',
    '--rounds "$S/rounds.json" --assume-answered', 'estate-dispatch.py sessions', 'with no `--wrote`'])
  const never = s9.slice(s9.indexOf('It never runs'))
  need('o8', '§ 9 never-runs', never, ['`record`', '`approve-gates`', '`estate-rank.py snooze`', '`unpark`', '`kill`',
    'schedule fork', '`list_sessions`', '`read_session`', '`relay_session`', '`create_thread`', '`decided-for-you --write`',
    '`stamp-start`', '`estate-dispatch.py place`'])
  const dryCmds = s9.slice(0, s9.indexOf('It never runs'))
  if (/--wrote </.test(dryCmds)) flag('o8', 'the dry run passes --wrote')
  if (/estate-dispatch\.py log\b/.test(dryCmds)) flag('o8', 'the dry run logs the grades')
  if (/decided-for-you[^`]*--write/.test(dryCmds)) flag('o8', 'the dry run writes the Decided for you calls')

  // o9: the docs that name the skill.
  need('o9', PLUGIN_ROOT, C(files[PLUGIN_ROOT]), ['orient-all → schedule (its forks), status, execute, repair or orient',
    '`readiness-grade.md` (orient-all)'])
  const context = files[CONTEXT] ?? ''
  for (const term of ['Decision round', 'Dispatch plan', 'Big project', 'Small project', 'Pick list']) {
    need('o9', `CONTEXT.md **${term}**`, C(slice(context, new RegExp(`^- \\*\\*${term}\\*\\*`), /^(- \*\*|#)/)), ['estate pass'])
  }
  need('o9', `${ADR} § Build rulings`, C(section(files[ADR], /^## Build rulings$/)), ['How the pass asks and starts work',
    '`skills/orient-all/SKILL.md` is canonical', "status's actions 6, 7, 8"])
  if (!(files[README] ?? '').split('\n').some((l) => l.startsWith('| `/thread:orient-all` |'))) flag('o9', 'README has no /thread:orient-all row')

  // o10: status parity.
  const rules = statusRules(files[STATUS])
  const actions = consts.STATUS_ACTIONS ?? {}
  if (Object.keys(rules).length !== 13) flag('o10', `status § 4 has ${Object.keys(rules).length} numbered rules, not 13`)
  for (let n = 1; n <= 13; n++) {
    const a = actions[String(n)]
    if (!a) { flag('o10', `STATUS_ACTIONS has no ${n}`); continue }
    if (!(rules[String(n)] ?? '').startsWith(a[1])) flag('o10', `rule ${n} does not open "${a[1]}": ${rules[String(n)]}`)
  }
  const started = Object.entries(actions).filter(([, a]) => a[0]).map(([n]) => Number(n)).sort((a, b) => a - b)
  if (JSON.stringify(started) !== JSON.stringify(STARTS)) flag('o10', `the started set is ${JSON.stringify(started)}`)
  if (JSON.stringify(starts) !== JSON.stringify(started)) flag('o10', `§ 7's table ${JSON.stringify(starts)} ≠ STATUS_ACTIONS ${JSON.stringify(started)}`)

  // o11: the Grade log.
  if (!/Unless this is a dry run, `[^`]*estate-dispatch\.py log --rank "\$S\/rank\.json" --scan "\$S\/scan\.json"[^`]*`/.test(s2)) {
    flag('o11', '§ 2 does not run `estate-dispatch.py log --rank ... --scan ...` guarded "Unless this is a dry run"')
  }
  need('o11', '§ 9', s9, ['Runs §§ 2–3 (not § 2 step 7)'])
  need('o11', '§ 9 never-runs', never, ['`estate-dispatch.py log`'])
  need('o11', 'the Scope', S(/^## Scope/), ['`estate-dispatch.py log`, the grades into the Grade log (never on a dry run)'])
  const runRecord = section(context, /^## Run record and tuning$/) ?? ''
  need('o11', 'CONTEXT.md **Grade log**', C(slice(runRecord, /^- \*\*Grade log\*\*/, /^(- \*\*|#)/)), ['`grades.jsonl`',
    '`estate-dispatch.py log`'])

  // o12: an execute item finds its lead by the roster's slug (p34-7; chorus-p89-1 names a lead `<Project>
  // rollout`, so its name no longer carries the slug).
  need('o12', '§ 7', s7, ['carries `leads the Rollout <rollout>` as one of its ` · `-separated parts', 'wherever it stands',
    'exactly, case aside, never as a prefix or a part', '`demo-rollout-2026-10-26-2` is no candidate', 'chorus-p89-1',
    "whatever the Session's name, a `Repair:` one included", 'Only when no line names the slug',
    'A `leads a Rollout` line names no slug', 'contains the rollout slug', 'a roster candidate needs no read',
    "gets `relay_session` with the item's prompt, the Session named by its id: a lead is named `<Project> rollout`, a name the project's other leads share",
    'name the Session by its id, with its state', 'Two or more Sessions whose lines name the slug', 'name every one by id',
    'An execute item for a rollout a Session on the Stage leads by the roster never gets `create_thread`',
    'a repair item beside its lead still does', 'is reported as raised, never counted as started', '`unstarted` line', '`Demo rollout`',
    '`leads the Rollout demo-rollout-2026-10-26`', "relays the item's prompt into `Demo rollout` by its id and raises no card",
    '`Execute: demo-rollout-2026-10-26`'])
  // Each anchor is a phrase only its own rule holds: the name rule also says `leads the Rollout`.
  const roster = s7.indexOf('carries `leads the Rollout <rollout>` as one of its')
  const names = s7.indexOf("is a candidate when its name is the item's title")
  if (!(roster >= 0 && names >= 0 && roster < names)) flag('o12', `the roster (${roster}) does not come before the names (${names})`)
  if (/line ends `?·? ?leads the Rollout/.test(s7)) flag('o12', 'the roster part is matched by where the line ends')
  if (/counts as started/.test(s7)) flag('o12', 'a raise counts as started')
  const namesCount = s7.indexOf('Only when no line names the slug')
  if (/other than `Repair:` ones/.test(namesCount < 0 ? s7 : s7.slice(0, namesCount))) {
    flag('o12', 'the `Repair:` exclusion reaches the roster rule')
  }
  need('o12', '§ 8', s8, ['raised (title → task id', 'its card says why it waits', "held (title → the Session's name, id and state",
    'for two or more roster leads, every one named by id'])
  need('o12', "the Don't", dont, ['no `create_thread` for an execute item for a rollout a Session on the Stage leads by the roster'])
  // The bar on a second lead is an execute item's alone (a Leg item is listed, never started: P44-4). A repair item's
  // only candidates are its `Repair: <rollout>` Sessions, and Chorus holds no repair card, so a bar that reached it
  // would drop the item unsaid.
  for (const [name, text] of [['§ 7', s7], ["the Don't", dont]]) {
    for (const clause of text.split(/(?<=[.;:])\s/)) {
      if (/\b(?:never gets|gets no|no) `create_thread`/i.test(clause) && !clause.includes('execute item')) {
        flag('o12', `${name} bars \`create_thread\` beyond an execute item: ${clause}`)
      }
    }
  }

  // o13: the pick list (ADR 0061).
  const pickPara = C((s7raw.split(/\n\s*\n/).find((p) => p.startsWith('**The pick list first.**')) ?? ''))
  const pickAt = s7raw.indexOf('**The pick list first.**')
  const step1At = s7raw.search(/^1\. Run /m)
  if (pickAt < 0 || step1At < 0 || pickAt > step1At) flag('o13', '§ 7 does not open with **The pick list first.** before step 1')
  need('o13', "§ 7's pick paragraph", pickPara, ['`plan.pickAsk`', 'whatever the budget', `\`${consts.PICK_NONE}\``,
    `the top ${consts.PICK_MAX} projects`, 'multiSelect'])
  need('o13', '§ 7 step 1', C(slice(s7raw, /^1\. Run /, /^2\. /) ?? ''), ['--open <label>', '--typed <his words>'])
  need('o13', '§ 6', s6, ['--status <rollout>=<N>', '`own session`'])
  need('o13', '§ 4', s4, ["A big project's One calls, Grills, sign-offs and Unpark offer never reach this round", '`own session`',
    "Sign-offs are always asked, whatever the budget, a big project's aside"])
  need('o13', "the Don't", dont, ["anything of a big project's (ADR 0061) unless it was ticked on the pick list",
    'Ask past the budget, sign-offs and the pick list aside'])
  need('o13', '§ 8', s8, ['`/thread:repair [[<rollout>]]`', '`sessions.unmatched[]`', "waits on [[<project>]]'s own session"])
  need('o13', '§ 9', s9, ['`plan.pickAsk`', 'never asked', 'It asks nothing, the pick list included'])
  const dry = s9.slice(0, s9.indexOf('It never runs'))
  if (/--(?:open|typed) </.test(dry)) flag('o13', 'the dry run passes --open or --typed')
  if (!files[ADR61]) flag('o13', `${ADR61} is missing`)
  if (!all.includes('ADR 0061')) flag('o13', 'the skill does not cite ADR 0061')

  // o14: the estate rank (ADR 0067 d9), stamped before the sessions start.
  const rankAt = s7raw.indexOf('estate-dispatch.py rank-stamp')
  if (rankAt < 0 || step1At < 0 || rankAt > step1At) flag('o14', '§ 7 does not run `rank-stamp` before step 1\'s `sessions`')
  const rankPara = C((s7raw.split(/\n\s*\n/).find((p) => p.includes('estate-dispatch.py rank-stamp')) ?? ''))
  if (!/unless this is a dry run, `[^`]*estate-dispatch\.py rank-stamp --rank "\$S\/rank\.json" --plan "\$S\/plan\.json" --wrote <each note a fork wrote, in plan order>/i.test(rankPara)) {
    flag('o14', '§ 7 does not run `rank-stamp --rank ... --plan ... --wrote ...` guarded "Unless this is a dry run"')
  }
  need('o14', "§ 7's rank paragraph", rankPara, ['Exit 1', 'run the same line once more', 'A second exit 1 goes to § 8',
    '`--wrote` takes absolute paths'])
  need('o14', '§ 8', s8, ['`rank-stamp`', '`failed`', '`notReached[]`', 'as a caveat', 'the order stands'])
  need('o14', 'the Scope', S(/^## Scope/), ['`estate-dispatch.py rank-stamp`', 'never on a dry run'])
  need('o14', '§ 9 never-runs', never, ['`estate-dispatch.py rank-stamp`'])

  // o15: report-back off, so no child's Close wakes the estate session after it has dispatched everything.
  const calls = [...all.matchAll(/`create_thread` with ([^.]*)\./g)]
  if (calls.length === 0) flag('o15', 'the skill spells out no `create_thread` call')
  for (const m of calls) if (!m[1].includes('`report_back: false`')) flag('o15', `a \`create_thread\` call without \`report_back: false\`: ${m[0]}`)
  need('o15', '§ 7 step 4.6', s7, ["Every item it starts with that host's `create_thread` passes `report_back: false`"])
  need('o15', '§ 9', s9, ['`report_back: false`'])
  if (/report_back(?:`? on\b|: true|` at its default)/.test(all)) flag('o15', 'the skill turns report-back on')
  need('o15', '§ 8', s8, ['`[Reported back by Chorus from …`', '`[Relayed back by Chorus from …`'])

  // o16: the Drop grade (p50-3, ADR 0077 d4).
  if (!/Unless this is a dry run, `[^`]*estate-dispatch\.py drop --rank "\$S\/rank\.json" --by orient-all`/.test(s2)) {
    flag('o16', '§ 2 does not run `estate-dispatch.py drop --rank "$S/rank.json" --by orient-all` guarded "Unless this is a dry run"')
  }
  need('o16', '§ 4', s4, ['`drop: true`', 'once `record` exits 0 his `Drop it` runs',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py drop --task <slug> --why <decision.why> --by orient-all`',
    'never passed in `--decided`', '(`plan.dropped[]`)', 'His `Keep it` decides it like any One call'])
  need('o16', '§ 6', s6, ['`--decided` never names a slug § 4 dropped'])
  need('o16', '§ 8', s8, ['`plan.dropped[]` named once, as "dropped at your answer"',
    '`drop` as "graded Drop, waiting on your answer: the next pass asks it or drops it"', '`dropped` as "dropped at your answer"',
    '`<k> drop(s) refused`'])
  need('o16', '§ 9 never-runs', never, ['`estate-dispatch.py drop`'])
  need('o16', '§ 9', s9, ['`would drop: <N> (see $S/rank.json drop[])`'])
  need('o16', 'the Scope', S(/^## Scope/), ["`estate-dispatch.py drop`, the Drop grade's reversible archive move", 'never on a dry run; ADR 0077 d4'])

  // o17: the engine root is the `root` key of resolve's JSON line (p63-4).
  need('o17', '§ 7 step 4', s7, ['`<root>` the `root` key of the JSON line `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <vault>/<item.note>` prints',
    'Never the line itself: a `<root>` that is the whole line names no file'])
  need('o17', '§ 4', s4, ['the `root` and `note` keys of the JSON line it prints'])
  if (/`<root>` what `python3/.test(all)) flag('o17', 'a `<root>` is "what" resolve prints, no key named')

  // o18: the ruled calls are written before the stamp, never after a fork returns (p63-4).
  need('o18', "§ 6's answer 16", C(answers), ["before the fork stamps any member's `rollout:`",
    'this session never runs `decided-for-you --write` itself once a fork has returned'])
  const form = C(schedule.split(/\n\s*\n/).find((p) => p.startsWith('**The orient-all form.**')) ?? '')
  need('o18', "schedule's **The orient-all form.**", form, ["before step 7 (or S6) stamps any member's `rollout:`", 'as in flight',
    '`refused[]`'])

  // o19: one command per item under zsh (p63-4).
  const preamble = C(slice(skill, /^## Process$/, /^### 1\. /) ?? '')
  need('o19', 'the `## Process` preamble', preamble, ['never word-splits a parameter expansion', '`while IFS= read -r',
    '"${notes[@]}"', '§ 6 step 2', '§ 7 step 4'])

  // o20: one needs-you list, and one owner per stop per pass (p71-5).
  const NY = '--needs-you "$S/needs-you.json"'
  need('o20', '§ 2', s2, ['`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py needs-you > "$S/needs-you.json"`',
    'the `rounds` and `plan` lines then run without `--needs-you`'])
  need('o20', '§ 3', s3, [`--budget <N> ${NY} > "$S/rounds.json"`, "a rollout the list could not read keeps the scan's"])
  need('o20', '§ 4', s4, ["The sign-offs asked here are § 2's needs-you list's gate items, his and the system's"])
  need('o20', '§ 6', s6, [`--status <rollout>=<N> ${NY} > "$S/plan.json"`])
  need('o20', '§ 9', s9, [`--assume-answered --status <rollout>=<N> ${NY} > "$S/plan.json"`])
  need('o20', '§ 7', s7, ["That repair owns the rollout's stops for this pass", "the orient's § 3.7 leaves them to it",
    "A small project's orient leaves to § 4's round only the sign-offs that round asked of its rollouts",
    'one the round left unasked (a paused or draining rollout, a Needs-you question) is put by the orient',
    "naming the sign-offs this pass's own round asked of its rollouts, when it asked any"])
  if (/has no sign-off step/.test(all)) flag('o20', 'the skill still says the orient has no sign-off step')
  need('o20', 'the Scope', S(/^## Scope/), ["`unfinished-rollout.py needs-you`, the one needs-you list"])
  need('o20', 'the Steps', S(/^## Steps that need no ask/), ['`unfinished-rollout.py needs-you`'])
  const beside = consts.REPAIR_BESIDE ?? ''
  if (!beside.includes('/thread:repair [[{rollout}]] beside this session') ||
    !String(consts.SIGN_OFF_LINE ?? '').startsWith(beside) || !String(consts.REPAIR_LINE ?? '').startsWith(beside)) {
    flag('o20', 'SIGN_OFF_LINE and REPAIR_LINE do not both open with REPAIR_BESIDE')
  }
  const roundLine = String(consts.ROUND_LINE ?? '')
  if (!consts.ROUND_CLAUSE || !roundLine.startsWith(consts.ROUND_CLAUSE) || !roundLine.includes('{gates}')) {
    flag('o20', 'ROUND_LINE does not open with ROUND_CLAUSE and name its {gates}')
  }

  // o21: a task he filed says so, and is placed once he agrees to it (p83-1).
  const said = String(consts.FILED_SAID ?? '').replace('{date}', '<decision.filed>')
  if (!said || !s5.includes(`\`${said}\``)) flag('o21', `§ 5 does not hold FILED_SAID ${said}`)
  need('o21', '§ 5', s5, ['goes straight after its question', '`{label: "Filed", text: <those words>}`', 'and in conversation after the question'])
  need('o21', "§ 4's **A task he filed**", s4.slice(Math.max(0, s4.indexOf('**A task he filed**'))), ['`Keep it` included',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py place --task <slug> --by orient-all` before § 6 forks anything',
    '`Not now…` defers it, so nothing is placed'])
  const placed = "with no answer that defers or drops it, § 4's `place` runs on it (**A task he filed**), before § 6"
  for (const [name, text, place] of [['§ 4', s4, 'estate-dispatch.py place'], ['§ 5', s5, placed]]) {
    const iRecord = text.indexOf('estate-dispatch.py record')
    if (iRecord < 0 || text.indexOf(place) < iRecord) flag('o21', `${name} does not place after record`)
  }
  need('o21', '§ 2', s2, ['it is never dropped unseen'])
  need('o21', 'the Scope', S(/^## Scope/), ['`estate-dispatch.py place`, the marker taken off a task he filed himself, once he agrees to its place'])

  return { fails: [...fails].sort(), details }
}

const FILES = Object.fromEntries([SKILL, SCHEDULE, STATUS, ORIENT, PLUGIN_ROOT, CONTEXT, ADR, ADR61, README].map((f) => [f, readIf(f)]))
const CONSTS = constants()

// Mutate one place: `from` must be present, so a control never passes vacuously.
function swap(files, rel, from, to) {
  assert.ok(files[rel]?.includes(from), `${rel} no longer holds ${JSON.stringify(from)}: update this control`)
  return { ...files, [rel]: files[rel].replace(from, to) }
}
const only = (files, consts, rules, what) => {
  const r = check(files, consts)
  assert.deepEqual(r.fails, rules, `${what}: ${r.details.join('\n')}`)
}

test('the skill, its scripts, schedule, status and the docs agree (o1-o21)', () => {
  const r = check(FILES, CONSTS)
  assert.deepEqual(r.fails, [], r.details.join('\n'))
})

test('control o1: a renamed heading, or a retired word, fails o1 alone', () => {
  only(swap(FILES, SKILL, '### 9. Dry run', '### 9. Rehearsal'), CONSTS, ['o1'], 'heading')
  only(swap(FILES, SKILL, 'It runs no git', 'It runs no git, and spawns no native children'), CONSTS, ['o1'], 'word')
})

test('control o2: a status brief without the rule number, or a restated ranking key, fails o2 alone', () => {
  only(swap(FILES, SKILL, 'the number (1–13) of the status § 4', 'the gist of the status § 4'), CONSTS, ['o2'], 'brief')
  only(swap(FILES, SKILL, 'one grading agent per `agents[]` entry', 'one grading agent per slice file'), CONSTS, ['o2'], 'cap')
  only(swap(FILES, SKILL, '- the warnings, and the ungraded', '- Parked homes last, then\n- the warnings, and the ungraded'), CONSTS, ['o2'], 'key')
})

test('control o3: the gates no longer verbatim in § 3, or the re-print before a later call dropped, fails o3 alone', () => {
  only(swap(FILES, SKILL, '- its `gateText` verbatim:', '- its `gateText`:'), CONSTS, ['o3'], 'verbatim')
  only(swap(FILES, SKILL, 'before any call that holds a sign-off whose `gateText` was not printed\nsince the last call, print it (and its bounce) again in that message: no sign-off is ever asked unseen',
    'Ask each call'), CONSTS, ['o3'], 're-print')
})

test('control o3: **Terms first.** moved after step 8\'s drop fails o3 alone', () => {
  const para = FILES[SKILL].split(/\n\s*\n/).find((p) => p.trimStart().startsWith('**Terms first.**'))
  assert.ok(para, 'control setup: § 2 step 6\'s **Terms first.**')
  only(swap(swap(FILES, SKILL, `\n\n${para}`, ''), SKILL, '\n\n### 3. The Ranked slate', `\n\n${para}\n\n### 3. The Ranked slate`),
    CONSTS, ['o3'], 'terms after drop')
})

test('control o4: a decision heading that drifts from schedule step 7, a Grill record without its fork, or the index text as the question fails o4 alone', () => {
  only(FILES, { ...CONSTS, DECISIONS_HEADING: '## Decisions ({date})' }, ['o4'], 'heading')
  only(FILES, { ...CONSTS, RULING_LINE: '- {stamp} ruling: {fork} → {answer}' }, ['o4'], 'ruling')
  only(swap(FILES, SKILL, '--answer <his words> --recommended <decision.options[0]> [--fork <decision.fork>]`',
    '--answer <his words> --recommended <decision.options[0]>`'), CONSTS, ['o4'], 'grill fork')
  only(swap(FILES, SKILL, '--question <decision.question> --answer <the full option text', '--question <q> --answer <the full option text'),
    CONSTS, ['o4'], 'one-call question')
})

test('control o5: the kill write gone, or a sign-off run from the session root, fails o5 alone', () => {
  only(swap(FILES, SKILL, 'estate-rank.py kill <note>', 'by hand'), CONSTS, ['o5'], 'kill')
  only(swap(FILES, SKILL, '`python3 <root>/skills/execute/scripts/reconcile-rollout.py approve-gates',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py approve-gates'), CONSTS, ['o5'], 'session root')
})

test('control o6: a seventeenth answer, a fork that makes the clone, or schedule routing for orient-all, fails o6 alone', () => {
  only(swap(FILES, SKILL, '   15. Serial S1 and S4', '   15. Nothing else.\n   16. Serial S1 and S4'), CONSTS, ['o6'], 'count')
  only(swap(FILES, SKILL, 'the fork takes the No', 'the fork takes the Yes'), CONSTS, ['o6'], 'clone')
  only(swap(FILES, SCHEDULE, 'It routes nothing: § 0\'s session-lane routing', 'It routes the misfits: § 0\'s session-lane routing'),
    CONSTS, ['o6'], 'schedule')
})

test('control o7: any Session in the project holding an orient, a repair matched on its uncut name, state read from a Session, or a reinstate past a hold fails o7 alone', () => {
  only(swap(FILES, SKILL, "An orient item's only candidates are Sessions named exactly the item's `title`",
    "An orient item's candidates are any Session in the project"), CONSTS, ['o7'], 'orient candidates')
  only(swap(FILES, SKILL, "a repair item's only Sessions named exactly its `title`",
    "a repair item's only Sessions named `Repair: <rollout>`"), CONSTS, ['o7'], 'repair by uncut name')
  only(swap(FILES, SKILL, 'never from a read', 'from a read when unsure'), CONSTS, ['o7'], 'read for state')
  only(swap(FILES, SKILL, ' and `plan` holds nothing else on it (`canExecute`)', ''), CONSTS, ['o7'], 'row 8 canExecute')
})

test('control o7: a Leg item stamped off the Stage, a manual Leg item on the Stage, a Leg item started on the Stage, or a bare stamp Don\'t fails o7 alone (P44-4)', () => {
  only(swap(FILES, SKILL, 'Off the Stage a Leg item\n   is never stamped (ADR 0076 d4): its block is labelled',
    'Off the Stage a Leg item\n   is stamped too (ADR 0076 d4): its block is labelled'), CONSTS, ['o7'], 'stamped off the Stage')
  only(swap(FILES, SKILL, ' On the Stage a Leg item is never a manual\n   hand-over: it is listed whatever its `manual` (a `cx-*` row 1 the Stage opens on `waiting`\'s harness);',
    ' On the Stage a `cx-*` Leg item is a manual hand-over too;'), CONSTS, ['o7'], 'manual on the Stage')
  only(swap(FILES, SKILL, '   A Leg item is listed, never started (ADR 0076 d4).', '   A Leg item is started as an execute item is.'),
    CONSTS, ['o7'], 'started on the Stage')
  only(swap(FILES, SKILL, "- Write `start: unattended` other than through § 7 step 4's `stamp-start` on a Leg item on the Chorus Stage.",
    '- Write `start: unattended`.'), CONSTS, ['o7'], 'bare Don\'t')
})

test('control o7: orient folder rungs out of order, a no-cwd orient started, a misplaced Session counted, or § 8\'s not-started line gone fails o7 alone', () => {
  const raw = FILES[SKILL]
  const from = raw.indexOf("else the folder its project note's")
  const span = raw.slice(from, raw.indexOf('(`repos`)') + '(`repos`)'.length)
  const parts = span.split('; else ')
  assert.ok(from >= 0 && parts.length === 2, 'control setup: § 7 step 3\'s launch and repos rungs')
  only(swap(FILES, SKILL, span, `else ${parts[1]}; ${parts[0]}`), CONSTS, ['o7'], 'rungs swapped')
  only(swap(FILES, SKILL, ', and is never started, on the Stage or off it', ''), CONSTS, ['o7'], 'no-cwd started')
  only(swap(FILES, SKILL, 'A Session named so in another project is misplaced', 'A Session named so in another project is a candidate too'),
    CONSTS, ['o7'], 'misplaced counted')
  const at = raw.indexOf('- each orient item not started')
  only(swap(FILES, SKILL, raw.slice(at, raw.indexOf('\n- ', at) + 1), ''), CONSTS, ['o7'], 'not-started line gone')
})

test('control o8: a dry run that relays, or one that logs the grades, fails o8 alone', () => {
  only(swap(FILES, SKILL, '`read_session`, `relay_session` or\n`create_thread`.', '`read_session` or\n`create_thread`.'), CONSTS, ['o8'], 'relay')
  only(swap(FILES, SKILL, 'with no `--wrote`. It assumes', 'with no `--wrote`, then `estate-dispatch.py log --rank "$S/rank.json"`. It assumes'),
    CONSTS, ['o8'], 'log')
  only(swap(FILES, SKILL, '`approve-gates`, `stamp-start`,', '`approve-gates`,'), CONSTS, ['o8'], 'stamp-start')
  only(swap(FILES, SKILL, '`estate-dispatch.py drop`, `estate-dispatch.py place`,', '`estate-dispatch.py drop`,'), CONSTS, ['o8'], 'place')
})

test('control o9: CONTEXT.md without **Dispatch plan** or **Pick list** fails o9 alone', () => {
  only(swap(FILES, CONTEXT, '- **Dispatch plan**', '- **Launch list**'), CONSTS, ['o9'], 'context')
  only(swap(FILES, CONTEXT, '- **Pick list**', '- **Shortlist**'), CONSTS, ['o9'], 'pick list term')
})

test('control o13: the pick list asked within the budget, a step 1 without --typed, the Don\'t letting it past the budget unnamed, a dry run that ticks, a drifted PICK_MAX or the ADR gone, fails o13 alone', () => {
  only(swap(FILES, SKILL, 'verbatim, whatever the budget (a budget of 0', 'verbatim, within the budget (a budget of 0'), CONSTS, ['o13'], 'budget')
  only(swap(FILES, SKILL, ' [--typed <his words>] > "$S/sessions.json"', ' > "$S/sessions.json"'), CONSTS, ['o13'], 'typed')
  only(swap(FILES, SKILL, '- Ask past the budget, sign-offs and the pick list aside.', '- Ask past the budget, sign-offs aside.'), CONSTS, ['o13'], 'dont')
  only(swap(FILES, SKILL, 'sessions --plan "$S/plan.json" --status <rollout>=<N>`,\nwith no `--wrote`.',
    'sessions --plan "$S/plan.json" --status <rollout>=<N> --open <label>`,\nwith no `--wrote`.'), CONSTS, ['o13'], 'dry run ticks')
  only(FILES, { ...CONSTS, PICK_MAX: 4 }, ['o13'], 'PICK_MAX')
  only({ ...FILES, [ADR61]: null }, CONSTS, ['o13'], 'adr')
  only(swap(FILES, SKILL, 'A big project\'s One calls, Grills, sign-offs and Unpark offer never reach this round',
    'A big project\'s One calls are asked here'), CONSTS, ['o13'], '§ 4 hold')
})

test('control o14: rank-stamp with no dry-run guard, run after the sessions, never re-run, unreported, or missing from the Scope or the never-runs list, fails o14 alone', () => {
  only(swap(FILES, SKILL, 'unless this is a dry run, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py rank-stamp',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py rank-stamp'), CONSTS, ['o14'], 'guard')
  const para = FILES[SKILL].split('\n\n').find((p) => p.startsWith('**The estate rank (ADR 0067 d9).**'))
  assert.ok(para, 'control setup: § 7\'s rank paragraph')
  const moved = FILES[SKILL].replace(`${para}\n\n`, '').replace('\n### 8. Report', `\n${para}\n\n### 8. Report`)
  only({ ...FILES, [SKILL]: moved }, CONSTS, ['o14'], 'after sessions')
  only(swap(FILES, SKILL, 'run the same line once more', 'stop'), CONSTS, ['o14'], 'no re-run')
  only(swap(FILES, SKILL, 'its `failed` note and `notReached[]` as a\n  caveat', 'nothing more'), CONSTS, ['o14'], 'unreported')
  only(swap(FILES, SKILL, '  - `estate-dispatch.py rank-stamp`, the pass', '  - the pass'), CONSTS, ['o14'], 'scope')
  only(swap(FILES, SKILL, '`estate-dispatch.py log`, `estate-dispatch.py rank-stamp`, `decided-for-you --write`',
    '`estate-dispatch.py log`, `decided-for-you --write`'), CONSTS, ['o14'], 'never-runs')
})

test('control o11: the log run with no dry-run guard, the dry run naming no log, or CONTEXT.md without **Grade log** fails o11 alone', () => {
  only(swap(FILES, SKILL, '7. Unless this is a dry run, `python3', '7. `python3'), CONSTS, ['o11'], 'guard')
  only(swap(FILES, SKILL, 'It never runs `record`, `estate-dispatch.py log`, ', 'It never runs `record`, '), CONSTS, ['o11'], 'never-runs')
  only(swap(FILES, CONTEXT, '- **Grade log**', '- **Grade history**'), CONSTS, ['o11'], 'context')
})

test('control o10: status rules 9 and 10 swapped, or a map that starts on 12, fails o10 alone', () => {
  const rules = statusRules(FILES[STATUS])
  const swapped = FILES[STATUS].replace(`\n9. ${rules[9]}`, '\n9. SWAP_NINE').replace(`\n10. ${rules[10]}`, `\n10. ${rules[9]}`)
    .replace('\n9. SWAP_NINE', `\n9. ${rules[10]}`)
  assert.notEqual(swapped, FILES[STATUS], 'control is vacuous: rules 9 and 10 not found')
  only({ ...FILES, [STATUS]: swapped }, CONSTS, ['o10'], 'swapped')
  only(FILES, { ...CONSTS, STATUS_ACTIONS: { ...CONSTS.STATUS_ACTIONS, 12: ['execute', CONSTS.STATUS_ACTIONS['12'][1]] } }, ['o10'], 'started set')
})

// § 7 step 4.2's worked example, as the file wraps it.
const EXAMPLE = 'For example, the item for `demo-rollout-2026-10-26` finds `Demo rollout`, whose line carries\n' +
  "      `leads the Rollout demo-rollout-2026-10-26`, and, that Session at rest, the pass relays the item's prompt into\n" +
  '      `Demo rollout` by its id and raises no card; with no such line it finds `Execute: demo-rollout-2026-10-26`.'
// § 7 step 4.2's name-rule sentences, as the file wraps them, and the roster sentence they follow.
const NAMES = 'Only when no line names the slug, the names count, for Sessions named before chorus-p89-1. A Session whose line\n' +
  "      carries no `leads the Rollout` part is a candidate when its name is the item's title or contains the rollout\n" +
  '      slug, other than `Repair:` ones. A `leads a Rollout` line names no slug, so its Session is one of these.\n      '
const ROSTER = "An execute item's candidates are the Sessions whose `list_sessions` line"
// § 7 step 5's bar on a second lead, as the file wraps it.
const BAR = 'An execute item for a rollout a Session on the Stage leads by the roster never gets `create_thread`;\n' +
  '      a repair item beside its lead still does. '
test('control o12: a lead found by name alone or by where its line ends, a loose slug match, the names beside or ahead of the roster, `leads a Rollout` unsaid, a roster Repair excluded, a busy or doubled lead unnamed by id, a lead relayed by its name, a led rollout raised, the bar widened past execute items, a raise counted as started, or the worked example gone fails o12 alone', () => {
  only(swap(FILES, SKILL, 'carries `leads the Rollout <rollout>` as one of its ` · `-separated parts', "name is the item's title"),
    CONSTS, ['o12'], 'by name')
  only(swap(FILES, SKILL, 'carries `leads the Rollout <rollout>` as one of its ` · `-separated parts, wherever it stands (a relay line may follow it)',
    'ends `· leads the Rollout <rollout>`'), CONSTS, ['o12'], 'line ends')
  only(swap(FILES, SKILL, 'exactly, case aside, never as a prefix or a part', 'case aside'), CONSTS, ['o12'], 'loose slug')
  only(swap(FILES, SKILL, 'Only when no line names the slug, the names count', 'Beside it, the names count'), CONSTS, ['o12'], 'names beside')
  only(swap(swap(FILES, SKILL, NAMES, ''), SKILL, ROSTER, NAMES.trimEnd() + ' ' + ROSTER), CONSTS, ['o12'], 'names ahead')
  only(swap(FILES, SKILL, 'A `leads a Rollout` line names no slug, so its Session is one of these.', ''), CONSTS, ['o12'], 'leads a Rollout')
  only(swap(FILES, SKILL, "whatever the Session's name, a `Repair:` one included", 'other than `Repair:` ones'), CONSTS, ['o12'], 'roster Repair')
  only(swap(FILES, SKILL, BAR, ''), CONSTS, ['o12'], 'led raised')
  only(swap(FILES, SKILL, 'An execute item for a rollout a Session on the Stage leads by the roster never gets',
    'A rollout a Session on the Stage leads by the roster never gets'), CONSTS, ['o12'], 'bar unscoped')
  only(swap(FILES, SKILL, 'no `create_thread` for an execute item for a rollout', 'no `create_thread` for a rollout'),
    CONSTS, ['o12'], "Don't unscoped")
  only(swap(FILES, SKILL, "(repair's\n      live-queue mode runs beside a lead).",
    "(repair's\n      live-queue mode runs beside a lead), and a repair item for a rollout a Session leads never gets `create_thread`."),
    CONSTS, ['o12'], 'bar on repair')
  only(swap(FILES, SKILL, "the Session named by its id: a lead is named `<Project> rollout`, a name the project's other\n      leads share.",
    'the Session named by its name.'), CONSTS, ['o12'], 'relay by name')
  only(swap(FILES, SKILL, 'is reported as raised, never counted as started', 'counts as started'), CONSTS, ['o12'], 'raise started')
  only(swap(FILES, SKILL, EXAMPLE, ''), CONSTS, ['o12'], 'example')
  only(swap(FILES, SKILL, 'name the Session by its id, with its state', 'name the Session and its state'), CONSTS, ['o12'], 'busy by name')
  only(swap(FILES, SKILL, 'Two or more Sessions whose lines name the slug: start nothing for the item, and name\n      every one by id',
    'Two Sessions whose lines name the slug: start nothing for the item, and name\n      both by id'), CONSTS, ['o12'], 'exactly two')
})

test('control o15: a create_thread call without `report_back: false`, a Codex Desktop start that drops it, a dry run that hides it, report-back turned on, or a relay Close § 8 leaves unanswered, each trips one part of o15 alone', () => {
  // One detail per mutation: no part of o15 passes on another part's catch.
  const alone = (files, what) => {
    const r = check(files, CONSTS)
    assert.deepEqual(r.fails, ['o15'], `${what}: ${r.details.join('\n')}`)
    assert.equal(r.details.length, 1, `${what} trips more than one part of o15: ${r.details.join('\n')}`)
  }
  alone(swap(FILES, SKILL, ", and `report_back: false`.\n      A child stays silent", '.\n      A child stays silent'), 'step 5')
  alone(swap(FILES, SKILL, "`create_thread` passes `report_back: false`, as step 5 does",
    "`create_thread` passes its `title`, `prompt`, `tldr` and `cwd`, as step 5 does"), 'step 6')
  alone(swap(FILES, SKILL, ', `tldr` and `report_back: false`)', ' and `tldr`)'), 'dry run')
  alone(swap(FILES, SKILL, ', and `report_back: false`.\n      A child stays silent',
    ', and `report_back: false`. A repair item passes `report_back: true`.\n      A child stays silent'), 'turned on')
  alone(swap(FILES, SKILL, ', or `[Relayed back by Chorus from …` (a', ' (a'), 'relay Close')
})

test('control o16: the drop write with no dry-run guard, or plan.dropped[] gone from § 8, fails o16 alone', () => {
  only(swap(FILES, SKILL, '8. Unless this is a dry run, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py drop',
    '8. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py drop'), CONSTS, ['o16'], 'guard')
  only(swap(FILES, SKILL, 'with `plan.dropped[]` named once, as "dropped at your answer",', 'with each one named'), CONSTS, ['o16'], 'report')
})

test('control o17: § 7 step 4\'s `<root>` back to "what" resolve prints, or § 4 naming no keys, fails o17 alone', () => {
  only(swap(FILES, SKILL, '`<root>`\n   the `root` key of the JSON line `python3', '`<root>`\n   what `python3'), CONSTS, ['o17'], 'step 4')
  only(swap(FILES, SKILL, 'the `root` and `note` keys of the JSON line it prints', 'the `root` and `note` it prints'), CONSTS, ['o17'], '§ 4')
})

test('control o18: answer 16 without the order, or schedule\'s orient-all form without it, fails o18 alone', () => {
  only(swap(FILES, SKILL, "That write comes before the fork stamps any member's `rollout:`", "That write may come after the fork stamps any member's `rollout:`"),
    CONSTS, ['o18'], 'answer 16')
  only(swap(FILES, SCHEDULE, "It runs here, before step 7 (or S6) stamps any member's `rollout:`", "It runs here, after step 7 (or S6) stamps each member's `rollout:`"),
    CONSTS, ['o18'], 'schedule')
})

test('control o19: the Process preamble without the zsh rule or its array form fails o19 alone', () => {
  only(swap(FILES, SKILL, 'never word-splits a parameter expansion', 'splits a parameter expansion'), CONSTS, ['o19'], 'zsh')
  only(swap(FILES, SKILL, '(`for n in "${notes[@]}"`)', '(a loop over it)'), CONSTS, ['o19'], 'array')
})

test('control o20: a line without the list, the read gone, the orient back to no sign-off step, or a line that no longer opens with what orient § 2 reads fails o20 alone', () => {
  const NY = ' --needs-you "$S/needs-you.json"'
  only(swap(FILES, SKILL, `--budget <N>${NY} > "$S/rounds.json"`, '--budget <N> > "$S/rounds.json"'), CONSTS, ['o20'], 'rounds')
  only(swap(FILES, SKILL, `--assume-answered --status <rollout>=<N>${NY}`, '--assume-answered --status <rollout>=<N>'), CONSTS, ['o20'], 'dry run')
  only(swap(FILES, SKILL, 'unfinished-rollout.py needs-you > "$S/needs-you.json"`', 'unfinished-rollout.py needs-you`'), CONSTS, ['o20'], 'read')
  only(swap(FILES, SKILL, "That repair owns the rollout's stops for this pass", '`/thread:orient` has no sign-off step'), CONSTS, ['o20'], 'owner')
  only(FILES, { ...CONSTS, REPAIR_LINE: 'Leave that rollout to the repair.' }, ['o20'], 'REPAIR_LINE')
  only(FILES, { ...CONSTS, ROUND_LINE: 'Leave its sign-offs to the round.' }, ['o20'], 'ROUND_LINE')
})

test('control o21: § 5 without the filed sentence or its card row, or an agreed task never placed, fails o21 alone (p83-1)', () => {
  only(FILES, { ...CONSTS, FILED_SAID: 'Yours, from {date}.' }, ['o21'], 'sentence')
  only(swap(FILES, SKILL, '`{label: "Filed", text: <those words>}`', 'no row'), CONSTS, ['o21'], 'row')
  only(swap(FILES, SKILL, 'estate-dispatch.py place --task <slug> --by orient-all', 'estate-dispatch.py log --rank'), CONSTS, ['o21'], '§ 4')
  only(swap(FILES, SKILL, "§ 4's `place` runs on it", 'nothing runs on it'), CONSTS, ['o21'], '§ 5')
})
