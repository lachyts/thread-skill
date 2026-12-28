// The vault grammar is defined once (skills/_shared/vault-grammar.md): the phase/task filename pattern and
// the status sets. Its readers keep literal copies (reconcile-project.py's PHASE_N, LANDED and ACTIVE,
// reconcile-rollout.py's PHASED_STEM_RE and SHORT_ID_RE, next-action.py's DEAD_STATUSES and OPEN_STATUSES,
// repo-track.sh's `active` and its `-` as `_` read) because none of them imports a doc; this test pins each
// copy to the doc, so neither side drifts silently. Close's candidate statuses (SKILL.md's **Candidates.**)
// are Active and Review and cite the doc. The two scripts' phase-number helpers (reconcile-project.py's
// phase_key/phase_sort, reconcile-rollout.py's _phase_key/_phase_sort) are run on the doc's own examples
// (`p03` is `p3`, `p3.5` and `p3.50` distinct, the numeric order). The prose readers (orient § 2, reshuffle
// R1, reconcile-project.py's docstring) cite the doc instead of restating it, and § Readers lists every
// reader, with no Not yet adopted line left (a stale one fails). § Rollout start stamp (p23-6) states the stamp
// (`start: unattended`), its writers, its readers and its clearers; reconcile-rollout.py's START_KEY and
// START_UNATTENDED are pinned to it. estate-scan.py (p25-1) loads next-action.py's DEAD_STATUSES and OPEN_STATUSES
// rather than copying them, and keeps one literal, REVIEW_STATUSES, pinned to the doc's Review set; it counts a
// phase's members by the literal filename prefix with reconcile-project.py's PHASE_N loaded, never copied, and its
// § Readers bullet says so (tests/estate-scan.test.mjs case 14 holds the behaviour); its `inFlight` goes through its
// own in_flight helper. estate-dispatch.py (p25-3) loads Active, § In flight, the start stamp's reader and the
// dependency rule a rollout row waits on (NA.OPEN_STATUSES, ES.in_flight, ES.link_live, RR._start_unattended,
// RR._dep_status) and copies none of them. § Hold until (p30-3) states the PR hold (`hold_until:`), its two scopes, that
// it is parallel-only, its two forms, its writers, readers, clearer and supersede; reconcile-rollout.py's HOLD_KEY is
// pinned to it, and § Readers lists it. § Approved queue (p30-4) states `on_merge: regenerate` beside a rollout hold, its
// writer (approve-queue), its reader (next's verdict, its members and project filter), that a room stop is no run mark
// and one that stands makes the verdict wait (approved_unrun's readers: carry and unfinished-rollout.py), that it is never
// carried and fails closed only at the merge, the Integration wait and the chain's windows; reconcile-rollout.py's
// ON_MERGE_KEY and ON_MERGE_REGENERATE are pinned to it, § Rollout start stamp's Writers name approve-queue and
// stamp-start, and § Hold until's Clearer names the approved-queue exception. § When (p45-7) states the durable trigger
// (`when:`), its verbs and `triggers due` / `triggers fire`; reconcile-rollout.py's WHEN_KEY is pinned to it, its LOCAL_RE
// to serial-chains.py's literal, and every outcome a Primary refresh pass returns (primary-refresh.py's refresh() and
// the repair it hands off to, and _busy, the run lock's line, p61-3) to RESET_PRIMARY_RECORDED or RESET_PRIMARY_RETRIED,
// each of their literals to one, so a renamed or a new outcome fails here rather than quietly reading as not recorded;
// the section names the run lock (`primary-refresh.lock`) and its busy line, whose opening _busy returns. § Speed fix hold (p54-13) states the
// mark (`speed_fix`), the phase note's release (`speed_fix_release`), the two red-master keys (`master_red`, p54-7's
// fix, and `completion_red_of`) and the record's section (`## Speed fix holds`); reconcile-rollout.py's SPEED_FIX_KEY,
// SPEED_FIX_RELEASE_KEY, MASTER_RED_KEY, COMPLETION_RED_KEY and SPEED_HOLD_SECTION are pinned to it, its three evidence
// lines appear verbatim in task-writer § 4 and the reshuffle's R5 too, and § Readers lists the constants.
// Controls prove the checks are not vacuous. Reads files and imports the scripts (no __pycache__ written).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { collapse, read, root, section } from '../lib/contract-text.mjs'

const DOC = 'skills/_shared/vault-grammar.md'
const CITE = '_shared/vault-grammar.md'
const doc = read(DOC)
const estateScan = read('skills/_shared/scripts/estate-scan.py')
const estateDispatch = read('skills/_shared/scripts/estate-dispatch.py')
const orient = read('skills/orient/SKILL.md')
const reshuffle = read('skills/orient/reshuffle.md')
const taskWriter = read('skills/_shared/task-writer.md')
const close = read('skills/close/SKILL.md')
const repoTrack = read('skills/close/scripts/repo-track.sh')
const reconcileRollout = read('skills/execute/scripts/reconcile-rollout.py')
const serialChains = read('skills/_shared/scripts/serial-chains.py')
const primaryRefresh = read('skills/_shared/scripts/primary-refresh.py')

// ---- the doc's grammar --------------------------------------------------------------------------------

// The backticked tokens of the `- **<label>**` bullet under § Statuses, sorted; null when absent.
function statusSet(text, label) {
  const s = section(text, /^## Statuses\b/)
  const line = s?.split('\n').find((l) => l.startsWith(`- **${label}**`))
  return line ? [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]).sort() : null
}

// What the doc states: {landed, active, review, phaseN}, each null when the doc does not state it.
function grammarOf(text) {
  const names = section(text, /^## Phase and task filenames\b/)
  const m = names?.match(/`PHASE_N` = `([^`]+)`/)
  return { landed: statusSet(text, 'Landed'), active: statusSet(text, 'Active'), review: statusSet(text, 'Review'),
    phaseN: m ? m[1] : null }
}

// The scripts' copies, loaded by import (each script is `__main__`-guarded).
const PY = `
import importlib.util, json, sys
sys.dont_write_bytecode = True
def load(name, p):
    s = importlib.util.spec_from_file_location(name, p)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m
rp, rr, na = (load(n, p) for n, p in zip(("rp", "rr", "na"), sys.argv[1:4]))
print(json.dumps({"LANDED": sorted(rp.LANDED), "ACTIVE": sorted(rp.ACTIVE), "PHASE_N": rp.PHASE_N,
                  "PHASED_STEM_RE": rr.PHASED_STEM_RE.pattern, "SHORT_ID_RE": rr.SHORT_ID_RE.pattern,
                  "START_KEY": rr.START_KEY, "START_UNATTENDED": rr.START_UNATTENDED, "HOLD_KEY": rr.HOLD_KEY,
                  "ON_MERGE_KEY": rr.ON_MERGE_KEY, "ON_MERGE_REGENERATE": rr.ON_MERGE_REGENERATE,
                  "WHEN_KEY": rr.WHEN_KEY, "RESET_PRIMARY_RECORDED": list(rr.RESET_PRIMARY_RECORDED),
                  "SPEED_FIX_KEY": rr.SPEED_FIX_KEY, "SPEED_FIX_RELEASE_KEY": rr.SPEED_FIX_RELEASE_KEY,
                  "COMPLETION_RED_KEY": rr.COMPLETION_RED_KEY, "MASTER_RED_KEY": rr.MASTER_RED_KEY,
                  "SPEED_HOLD_SECTION": rr.SPEED_HOLD_SECTION,
                  "RESET_PRIMARY_RETRIED": list(rr.RESET_PRIMARY_RETRIED),
                  "PRIMARY_REFRESH_PY": str(rr.PRIMARY_REFRESH_PY),
                  "DEAD_STATUSES": sorted(na.DEAD_STATUSES),
                  "OPEN_STATUSES": sorted(na.OPEN_STATUSES), "doc": rp.__doc__}))
`
function scripts() {
  const r = spawnSync('python3', ['-c', PY, ...['skills/_shared/scripts/reconcile-project.py',
    'skills/execute/scripts/reconcile-rollout.py', 'skills/_shared/scripts/next-action.py'].map((p) => path.join(root, p))],
  { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

// The names of every script copy that disagrees with the doc's grammar `g`; [] when all agree.
function mismatches(g, s) {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const out = []
  if (!g.landed || !eq(s.LANDED, g.landed)) out.push('reconcile-project LANDED')
  if (!g.active || !eq(s.ACTIVE, g.active)) out.push('reconcile-project ACTIVE')
  if (!g.phaseN || s.PHASE_N !== g.phaseN) out.push('reconcile-project PHASE_N')
  if (!g.phaseN || !s.PHASED_STEM_RE.includes(`-p(?P<n>${g.phaseN})-`)) out.push('reconcile-rollout PHASED_STEM_RE')
  if (!g.phaseN || !s.SHORT_ID_RE.includes(`p(${g.phaseN})-(\\d+)`)) out.push('reconcile-rollout SHORT_ID_RE')
  if (!g.landed || !eq(s.DEAD_STATUSES, g.landed)) out.push('next-action DEAD_STATUSES')
  if (!g.active || !eq(s.OPEN_STATUSES, g.active)) out.push('next-action OPEN_STATUSES')
  return out
}

// ---- close's copies: repo-track.sh's literal and the candidate statuses --------------------------------

// The names of repo-track.sh's failed checks against the doc's grammar `g`; [] when its `active` literal equals
// Active and it reads a status lower-cased with `-` as `_`. A missing copy is a mismatch, never a crash.
function repoTrackChecks(g, text) {
  const out = []
  const m = text.match(/^active='([^']*)'/m)
  const set = m ? m[1].split(/\s+/).filter(Boolean).sort() : null
  if (!g.active || !set || JSON.stringify(set) !== JSON.stringify(g.active)) out.push('repo-track.sh active')
  if (!text.includes('tolower(') || !text.includes('gsub(/-/, "_"')) out.push('repo-track.sh dash read')
  return out
}

// The first sentence of close's **Candidates.** paragraph (§ A finished task closes itself), collapsed; null
// when absent. A sentence ends at `.`, `!` or `?` followed by whitespace, so `vault-grammar.md` never ends one.
function candidatesOf(text) {
  const s = section(text, /^## A finished task closes itself\b/)
  const para = s?.split(/\n\s*\n/).find((p) => p.startsWith('**Candidates.**'))
  return para ? collapse(para.slice('**Candidates.**'.length)).trim().split(/(?<=[.!?])\s/)[0] : null
}

// The names of the failed candidate-status checks; [] when the sentence's `at `status: …`` list is Active ∪
// Review and the sentence cites the doc.
function candidateChecks(g, text) {
  const first = candidatesOf(text)
  const list = first?.match(/ at `status: ([^`]+)`((?:, `[^`]+`)*)(?: or `([^`]+)`)?/)
  const set = list ? [list[1], ...[...(list[2] ?? '').matchAll(/`([^`]+)`/g)].map((x) => x[1]), list[3]]
    .filter(Boolean).sort() : null
  const want = g.active && g.review ? [...g.active, ...g.review].sort() : null
  return !want || !set || JSON.stringify(set) !== JSON.stringify(want) || !first.includes(CITE)
    ? ['close candidate statuses'] : []
}

// ---- estate-scan.py: the loaded sets and its one literal -------------------------------------------------

// The names of estate-scan.py's failed checks against the doc's grammar `g`; [] when its REVIEW_STATUSES literal
// equals Review, it reads Active and Landed through the loaded next-action module (`NA.OPEN_STATUSES`,
// `NA.DEAD_STATUSES`) and the phase number through the loaded reconcile-project module (`RP.PHASE_N`), and it holds
// no literal copy of the Active set or of PHASE_N. A missing literal is a mismatch, never a crash.
function estateScanChecks(g, text) {
  const out = []
  const m = text.match(/^REVIEW_STATUSES = frozenset\(\{([^}]*)\}\)/m)
  const set = m ? [...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]).sort() : null
  if (!g.review || !set || JSON.stringify(set) !== JSON.stringify(g.review)) out.push('estate-scan REVIEW_STATUSES')
  if (!/\bNA\.OPEN_STATUSES\b/.test(text)) out.push('estate-scan OPEN_STATUSES loaded')
  if (!/\bNA\.DEAD_STATUSES\b/.test(text)) out.push('estate-scan DEAD_STATUSES loaded')
  if (/\{\s*"open",\s*"in_progress"\s*\}|\{\s*"in_progress",\s*"open"\s*\}/.test(text)) out.push('estate-scan Active literal')
  if (!/\bRP\.PHASE_N\b/.test(text)) out.push('estate-scan PHASE_N loaded')
  if (!g.phaseN || text.includes(g.phaseN)) out.push('estate-scan PHASE_N literal')
  if (!/inFlight=in_flight\(/.test(text)) out.push('estate-scan inFlight through in_flight')
  return out
}

// The names of estate-dispatch.py's failed checks; [] when it reads Active, § In flight, the start stamp and a
// dependency's landing through the loaded modules and holds no literal of its own: no `"in_progress"`, no
// REVIEW_STATUSES, no Active set, no `"unattended"` and no `"dropped"`.
function estateDispatchChecks(text) {
  const out = []
  for (const name of ['NA.OPEN_STATUSES', 'ES.in_flight', 'ES.link_live', 'RR._start_unattended', 'RR._dep_status']) {
    if (!text.includes(name)) out.push(`estate-dispatch loads ${name}`)
  }
  if (text.includes('"in_progress"')) out.push('estate-dispatch in_progress literal')
  if (/REVIEW_STATUSES\s*=/.test(text)) out.push('estate-dispatch REVIEW_STATUSES literal')
  if (/\{\s*"open",\s*"in_progress"\s*\}|\{\s*"in_progress",\s*"open"\s*\}|\(\s*"open",\s*"in_progress"\s*\)/.test(text)) {
    out.push('estate-dispatch Active literal')
  }
  if (text.includes('"unattended"')) out.push('estate-dispatch unattended literal')
  if (text.includes('"dropped"')) out.push('estate-dispatch dropped literal')
  return out
}

// The names of the failed checks on § Readers' estate-scan.py bullet; [] when it states phase membership by the
// literal prefix `<slug>-p<N>-` (never the `phase:` key) with reconcile-project.py's PHASE_N loaded.
function estateScanReaderChecks(text) {
  const s = section(text, /^## Readers\b/) ?? ''
  const bullet = collapse(s.split(/\n(?=- )/).find((b) => b.startsWith('- `skills/_shared/scripts/estate-scan.py`')) ?? '')
  const out = []
  if (!bullet.includes('literal prefix `<slug>-p<N>-`')) out.push('estate-scan reader states the prefix')
  if (!bullet.includes("never by a task's `phase:` key")) out.push('estate-scan reader rules out the phase: key')
  if (!/`PHASE_N` loaded/.test(bullet)) out.push('estate-scan reader loads PHASE_N')
  return out
}

// ---- the phase-number helpers, on the doc's own examples ---------------------------------------------

// The examples the doc's Comparing and ordering bullet states: {same: [a, b]} (`p03` is `p3`), {distinct:
// [a, b]} (`p3.5` and `p3.50` are distinct), {order: [...]} (the numeric order); each null when absent.
function examplesOf(text) {
  const names = collapse(section(text, /^## Phase and task filenames\b/) ?? '')
  const same = names.match(/`p([\d.]+)` is `p([\d.]+)`/)
  const distinct = names.match(/`p([\d.]+)` and `p([\d.]+)` are distinct/)
  const order = names.match(/sort numerically: `([^`]+)`/)
  return { same: same && [same[1], same[2]], distinct: distinct && [distinct[1], distinct[2]],
    order: order && order[1].split(/,\s*/) }
}

// Each script's key and sort helper, as {key: {n: key(n)}, order: the doc's order reversed, then sorted}.
const HELPERS = { 'reconcile-project': ['phase_key', 'phase_sort'], 'reconcile-rollout': ['_phase_key', '_phase_sort'] }
const PY_HELPERS = `
import importlib.util, json, sys
sys.dont_write_bytecode = True
def load(name, p):
    s = importlib.util.spec_from_file_location(name, p)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m
helpers = json.loads(sys.argv[3])
mods = dict(zip(helpers, (load(n, p) for n, p in zip(("rp", "rr"), sys.argv[1:3]))))
ex = json.loads(sys.argv[4])
print(json.dumps({label: {"key": {n: getattr(m, helpers[label][0])(n) for n in ex["inputs"]},
                          "order": sorted(reversed(ex["order"]), key=getattr(m, helpers[label][1]))}
                  for label, m in mods.items()}))
`
function helperResults(ex) {
  const inputs = [...new Set([...(ex.same ?? []), ...(ex.distinct ?? [])])]
  const r = spawnSync('python3', ['-c', PY_HELPERS, ...['skills/_shared/scripts/reconcile-project.py',
    'skills/execute/scripts/reconcile-rollout.py'].map((p) => path.join(root, p)), JSON.stringify(HELPERS),
  JSON.stringify({ inputs, order: ex.order ?? [] })],
  { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

// The names of every helper that breaks a doc example; [] when all hold. `results` maps a label to
// {key, order}; a label outside HELPERS (a control) names its helpers `key` and `sort`.
function helperMismatches(ex, results) {
  const out = []
  for (const [label, { key, order }] of Object.entries(results)) {
    const [keyName, sortName] = HELPERS[label] ?? ['key', 'sort']
    const keyOk = ex.same && ex.distinct && key[ex.same[0]] === key[ex.same[1]] &&
      key[ex.distinct[0]] !== key[ex.distinct[1]]
    if (!keyOk) out.push(`${label} ${keyName}`)
    if (!ex.order || JSON.stringify(order) !== JSON.stringify(ex.order)) out.push(`${label} ${sortName}`)
  }
  return out
}

// A test-side helper pair run the way PY_HELPERS runs the scripts' (for the controls).
function control(ex, key, cmp) {
  return { key: Object.fromEntries([...ex.same, ...ex.distinct].map((n) => [n, key(n)])),
    order: [...ex.order].reverse().sort(cmp) }
}

// ---- § Readers: the conforming readers and the ones not yet adopted ------------------------------------

const NOT_YET = '**Not yet adopted**'
// {adopted, notYet}: § Readers collapsed, split at the Not yet adopted line (notYet null when it is absent).
function readersOf(text) {
  const s = collapse(section(text, /^## Readers\b/) ?? '')
  const at = s.indexOf(NOT_YET)
  return at < 0 ? { adopted: s, notYet: null } : { adopted: s.slice(0, at), notYet: s.slice(at) }
}
const CONFORMING = ['reconcile-project.py', 'reconcile-rollout.py', 'next-action.py', 'orient', 'R1',
  'tests/contracts/vault-grammar.test.mjs', 'reflect.py', 'repo-track.sh', 'candidate statuses', 'SHORT_ID_RE',
  'START_UNATTENDED', 'skills/status/SKILL.md', 'estate-scan.py', 'estate-dispatch.py', 'grades.py', 'HOLD_KEY', 'ON_MERGE_KEY',
  'WHEN_KEY', 'SPEED_FIX_KEY', 'SPEED_FIX_RELEASE_KEY', 'MASTER_RED_KEY', 'COMPLETION_RED_KEY', 'SPEED_HOLD_SECTION',
  'thread-placement.py']
const NOT_ADOPTED = []

// The names of the failed § Readers checks; [] when every conforming reader is listed as such and, with
// `notAdopted` empty, no Not yet adopted line is left; with it non-empty, those are named apart on that line,
// never among the conforming ones.
function readerChecks(text, notAdopted = NOT_ADOPTED) {
  const { adopted, notYet } = readersOf(text)
  const out = CONFORMING.filter((r) => !adopted.includes(r)).map((r) => `lists ${r}`)
  if (notAdopted.length === 0) return notYet ? [...out, 'stale not yet adopted line'] : out
  if (!notYet) return [...out, 'not yet adopted line']
  out.push(...notAdopted.filter((r) => !notYet.includes(r)).map((r) => `not yet adopted names ${r}`))
  out.push(...notAdopted.filter((r) => adopted.includes(r)).map((r) => `${r} listed as conforming`))
  return out
}

// ---- the Speed fix hold (p54-13) ---------------------------------------------------------------------------

// The three evidence forms, the one wording vault-grammar, task-writer § 4 and the reshuffle's R5 share.
export const SPEED_FIX_EVIDENCE = [
  "`docs/audits/<file>.md row <N>`: a suite audit's ranked change",
  "`docs/audits/<file>.md cause <words>` or `docs/audits/<file>.md#<anchor>`: a stall audit's cause",
  '`time-lost <id> [<class>]`: a Time-lost ledger line by its `id`',
]

// The names of the failed § Speed fix hold checks; [] when the section states the mark's key, the phase note's release
// key, the two red-master keys and the record's section, the script's five constants equal them, the three evidence
// lines appear verbatim in vault-grammar's section, task-writer § 4 and the reshuffle's R5, and the section names its
// write orders, its writers and the cross-version marker.
function speedFixChecks({ text, writer, resh }, s) {
  const sec = collapse(section(text, /^## Speed fix hold$/) ?? '')
  if (!sec) return ['states the hold']
  const out = []
  const mark = sec.match(/The mark is the task-note key `([a-z_]+)`/)
  const release = sec.match(/`([a-z_]+): "\[\[x\]\]"`/)
  const red = sec.match(/\*\*Red-master\.\*\* The key `([a-z_]+):` or `([a-z_]+):` alone exempts a task/)
  const record = sec.match(/The rollout note's `(## [A-Za-z ]+)` section, append-only/)
  if (!mark || s.SPEED_FIX_KEY !== mark[1]) out.push('mark constant')
  if (!release || s.SPEED_FIX_RELEASE_KEY !== release[1]) out.push('release constant')
  if (!red || s.MASTER_RED_KEY !== red[1]) out.push('master-red constant')
  if (!red || s.COMPLETION_RED_KEY !== red[2]) out.push('completion-red constant')
  if (!record || s.SPEED_HOLD_SECTION !== record[1]) out.push('section constant')
  const where = [['vault-grammar', sec], ['task-writer § 4', collapse(section(writer, /^## 4\. /) ?? '')],
    ['reshuffle R5', collapse(section(resh, /^## R5\. /) ?? '')]]
  for (const [name, body] of where) {
    SPEED_FIX_EVIDENCE.forEach((line, i) => { if (!body.includes(line)) out.push(`${name} evidence ${i + 1}`) })
  }
  for (const want of ['**The reach.**', '**Out of reach**', '**Write orders.**', '**Writers**', '**Readers**',
    '`speed-hold release`', '`speed-hold lift`', '`defer`', '`carry`', '`SPEED_HOLD_ENGINE`', 'never at `next`',
    '**The catch-up wait.**']) {
    if (!sec.includes(want)) out.push(`names ${want}`)
  }
  return out
}

// ---- the prose readers --------------------------------------------------------------------------------

const S2 = (t) => collapse(section(t, /^### 2\./) ?? '')
const R1 = (t) => collapse(section(t, /^## R1\./) ?? '')

// The names of the failed citation checks; [] when every reader cites the doc and none restates it.
function citations({ orientText, reshuffleText, docstring }) {
  const out = []
  if (!S2(orientText).includes(CITE)) out.push('orient § 2 cites')
  if (!R1(reshuffleText).includes(CITE)) out.push('R1 cites')
  if (!collapse(docstring ?? '').includes(CITE)) out.push('docstring cites')
  if (/whole-number/.test(R1(reshuffleText))) out.push('R1 whole-number caveat')
  if (S2(orientText).includes('`status: in-progress`')) out.push('orient § 2 restates in flight')
  if (R1(reshuffleText).includes('`status: in-progress`')) out.push('R1 restates in flight')
  return out
}

// ---- the rollout start stamp ----------------------------------------------------------------------------

// The names of the failed § Rollout start stamp checks; [] when the section states `start: unattended`, names its
// writers (orient § 9, schedule step 8, schedule § 0's Put back), its readers (the Chorus Stage and its
// `started_unattended:` record, and /thread:status) and its clearers (`next`, the Supersede prep), and the script's
// START_KEY / START_UNATTENDED equal the stamp's key and value.
function startStampChecks(text, s) {
  const sec = collapse(section(text, /^## Rollout start stamp$/) ?? '')
  const stamp = sec.match(/with `([a-z_]+): ([a-z]+)`/)
  const out = []
  if (!stamp) return ['states the stamp']
  if (s.START_KEY !== stamp[1] || s.START_UNATTENDED !== stamp[2]) out.push('script constants')
  for (const want of ["orient § 9's", 'schedule step 8', "schedule § 0's **Put back**", '`reconcile-rollout.py approve-queue`',
    'stamp-start`', 'Chorus Stage', '`started_unattended:',
    '`/thread:status`', 'reconcile-rollout.py next', '--dry-run', '**Supersede prep**',
    // P44-4 (ADR 0076 d4): the serial writers, all on the Chorus Stage, its reader and no clearer
    "orient-all § 7's Leg item", 'the Backlog orient B8', '`leg.py handed --listed`', '`leg.py restarted --listed`',
    'schedule § Serial path S7', 'Off the Stage nothing stamps a serial note', '`unfinished-rollout.py waiting`',
    'None on a serial note']) {
    if (!sec.includes(want)) out.push(`names ${want}`)
  }
  if (sec.includes('a serial note has none')) out.push('still bars a serial note')
  return out
}

// ---- the hold until (p30-3) ----------------------------------------------------------------------------

// The names of the failed § Hold until checks; [] when the section states the key in its flow form, both scopes, that
// it is parallel-only (next refuses a serial note first), both forms, that a hold is never a sentence, its writers
// (the template's commented line), readers (next and its gh read, status, /thread:status, the Chorus Stage), clearer
// (next off --dry-run on MERGED, a compare-and-swap) and supersede (carry), and the script's HOLD_KEY equals the key.
function holdUntilChecks(text, s) {
  const sec = collapse(section(text, /^## Hold until$/) ?? '')
  const key = sec.match(/written `([a-z_]+): \{pr: /)
  if (!key) return ['states the key']
  const out = []
  if (s.HOLD_KEY !== key[1]) out.push('script constant')
  for (const want of ['**Two scopes.**', 'rollout scope', 'task scope', '**Parallel-only.**', 'refuses a `shape: serial` note before it reads one',
    '**Two forms.**', 'the block form Obsidian re-serialises it to', 'never a sentence', '**Writers**', '`# hold_until:`',
    '**Readers**', '`reconcile-rollout.py next`', '`gh pr view <url|N> --json state,mergedAt,url`', '`reconcile-rollout.py status`',
    '`/thread:status`', 'Chorus Stage', '**Clearer**', '--dry-run', 'MERGED', 'compare-and-swap', '**Supersede**',
    '`reconcile-rollout.py carry`', 'fails closed', 'The one exception is an approved queue']) {
    if (!sec.includes(want)) out.push(`names ${want}`)
  }
  return out
}

// ---- the approved queue (p30-4) ---------------------------------------------------------------------------

// The names of the failed § Approved queue checks; [] when the section states the key and its value, its writer and
// reader (the verdict, the members, the project filter), that it is never carried and fails closed only at the merge,
// the Integration wait, the room-stop rule (no run mark; one that stands makes the verdict wait), approved_unrun's
// readers (carry, unfinished-rollout.py) and the chain's windows, and the script's ON_MERGE_KEY / ON_MERGE_REGENERATE
// equal the key and value.
function approvedQueueChecks(text, s) {
  const sec = collapse(section(text, /^## Approved queue$/) ?? '')
  const key = sec.match(/The key is `([a-z_]+): ([a-z]+)`/)
  if (!key) return ['states the key']
  const out = []
  if (s.ON_MERGE_KEY !== key[1] || s.ON_MERGE_REGENERATE !== key[2]) out.push('script constants')
  for (const want of ['rollout-scope `hold_until`', 'read by nothing', '**Writer**', '`reconcile-rollout.py approve-queue',
    '**Reader**', '`reconcile-rollout.py next`', '`halt: "regenerate"`', 'members', 'the project filter', '`stamp-start`',
    '**Never carried.**', '**Fails closed, only at the merge.**', 'a room stop is no run mark',
    'A room stop that stands makes the verdict wait', '`approved_unrun`', '`carry`', 'unfinished-rollout.py',
    'an Integration in flight', '`waits: integration`', 'the I8 window', '`chainStart`', 'Two crashes in a row lose only the start intent']) {
    if (!sec.includes(want)) out.push(`names ${want}`)
  }
  return out
}

// ---- the durable trigger (p45-7) ----------------------------------------------------------------------------

const LOCAL_LINE = (text) => (text.match(/^LOCAL_RE = re\.compile\(.*\)$/m) ?? [])[0]

// Every outcome a Primary refresh pass can print, as the literal it opens with: each return of refresh() in
// primary-refresh.py and of _busy (the run lock's line, which a pass prints in place of refresh()'s when another pass
// holds the lock, p61-3), and of every function a return there hands off to (repair, then _reset and _carry), a returned
// local read at its assignment (_reset's `line = f"repaired: …"`) and a leading `{name}` at name's (`{base}`,
// repair's `diverged (…)`). A return the pin cannot read is '', which no prefix classifies, so an outcome built
// another way fails too.
function passOutcomes(pr, start = ['refresh', '_busy']) {
  const body = (fn) => pr.split(new RegExp(`^def ${fn}\\(`, 'm'))[1]?.split(/^def /m)[0] ?? ''
  const str = (text) => text.match(/^\(?\s*(f?)"((?:[^"\\]|\\.)*)"/)
  const opens = (m) => {
    if (!m) return ''
    if (!m[1]) return m[2]
    const lead = m[2].replace(/^\{(\w+)\}/, (all, name) => {
      const a = pr.match(new RegExp(`^\\s+${name} = (f?"(?:[^"\\\\]|\\\\.)*")`, 'm'))
      return a ? str(a[1])[2] : all
    })
    return lead.startsWith('{') ? '' : lead.split('{')[0]
  }
  const out = []
  const seen = new Set()
  const todo = [...start]
  while (todo.length) {
    const fn = todo.shift()
    if (seen.has(fn)) continue
    seen.add(fn)
    const b = body(fn)
    for (const [, rest] of b.matchAll(/^\s+return\s+(.*)$/gm)) {
      const call = rest.match(/^(\w+)\(/)
      const local = rest.match(/^(\w+),/)
      if (call && body(call[1])) todo.push(call[1])
      else if (local) out.push(opens(str(b.match(new RegExp(`^\\s+${local[1]} = (.*)$`, 'm'))?.[1] ?? '')))
      else out.push(opens(str(rest)))
    }
  }
  return out
}

// The names of the failed § When checks; [] when the section states the key, names `triggers due`, `triggers fire` and
// every on and do verb, the attended-run rule, the never-carried rule, the run lock and its busy line; the script's
// WHEN_KEY equals the key, its LOCAL_RE is serial-chains.py's literal, PRIMARY_REFRESH_PY exists, every outcome a pass
// returns opens with a RESET_PRIMARY_RECORDED or RESET_PRIMARY_RETRIED literal, each of those literals opens an outcome,
// and _busy's return opens with the busy line the section names (BUSY), so the two cannot drift apart.
const BUSY = 'busy: another pass holds '
function whenChecks(text, s, rr = reconcileRollout, sc = serialChains, pr = primaryRefresh) {
  const sec = collapse(section(text, /^## When$/) ?? '')
  const key = sec.match(/the key is `([a-z_]+)`/)
  if (!key) return ['states the key']
  const out = []
  if (s.WHEN_KEY !== key[1]) out.push('script constant')
  for (const want of ['`reconcile-rollout.py triggers due`', '`reconcile-rollout.py triggers fire <id>`',
    '`merged <owner/repo#N | PR URL>`', '`paused`', '`landed [[task]]`',
    '`regenerate`', '`regenerate --tasks a,b`', '`schedule [[task]]`', '`reset-primary`',
    'a fired regenerate or schedule is an attended run that can wait on Lachy', '**Never carried.**', '**Fails closed.**',
    `\`${BUSY}<lock> (waited <N> s)\``, '`primary-refresh.lock`']) {
    if (!sec.includes(want)) out.push(`names ${want}`)
  }
  if (!LOCAL_LINE(rr) || LOCAL_LINE(rr) !== LOCAL_LINE(sc)) out.push('LOCAL_RE copy')
  if (!existsSync(s.PRIMARY_REFRESH_PY)) out.push('primary-refresh path')
  const outcomes = passOutcomes(pr)
  const known = [...s.RESET_PRIMARY_RECORDED, ...s.RESET_PRIMARY_RETRIED]
  for (const o of new Set(outcomes)) {
    if (!known.some((lit) => o.startsWith(lit))) out.push(`classifies ${o || 'a return it cannot read'}`)
  }
  for (const lit of known) {
    if (!outcomes.some((o) => o.startsWith(lit))) out.push(`refresh() returns ${lit}`)
  }
  if (!passOutcomes(pr, ['_busy']).includes(BUSY)) out.push(`_busy returns ${BUSY}`)
  return out
}

// ---- tests --------------------------------------------------------------------------------------------

test('the doc has the eight sections the readers cite', () => {
  for (const h of ['Phase and task filenames', 'Statuses', 'In flight', 'Rollout start stamp', 'Hold until', 'Approved queue', 'When', 'Readers']) {
    assert.ok(section(doc, new RegExp(`^## ${h}$`)), `${DOC} has no ## ${h}`)
  }
})

test('the doc states the phase number, the landed and the active sets', () => {
  const g = grammarOf(doc)
  assert.deepEqual(g.landed, ['done', 'dropped', 'merged'])
  assert.deepEqual(g.active, ['in_progress', 'open'])
  const re = new RegExp(`^(?:${g.phaseN})$`)
  for (const n of ['3', '03', '19', '3.5', '3.50']) assert.match(n, re, `${n} is a phase number`)
  for (const n of ['3.', '.5', '3.5.1', '-1', 'x', '']) assert.doesNotMatch(n, re, `${n} is not a phase number`)
  const st = collapse(section(doc, /^## Statuses\b/))
  assert.match(st, /`-` read as `_`/, '§ Statuses drops the dash normalisation')
  assert.match(st, /\*\*Hold\*\*/, '§ Statuses drops the hold set')
})

test('every script copy of the grammar equals the doc', () => {
  assert.deepEqual(mismatches(grammarOf(doc), scripts()), [])
})

test('the doc states its comparing and ordering examples', () => {
  assert.deepEqual(examplesOf(doc), { same: ['03', '3'], distinct: ['3.5', '3.50'], order: ['1', '2', '3', '3.5', '5', '10'] })
})

test("both scripts' phase-number helpers hold the doc's examples: 03 is 3, 3.5 and 3.50 distinct, the order", () => {
  const ex = examplesOf(doc)
  const results = helperResults(ex)
  assert.deepEqual(Object.keys(results), Object.keys(HELPERS))
  assert.deepEqual(helperMismatches(ex, results), [])
})

test("repo-track.sh's active set equals the doc's, read lower-cased with `-` as `_`", () => {
  assert.deepEqual(repoTrackChecks(grammarOf(doc), repoTrack), [])
})

test("estate-scan.py's Review literal equals the doc's, and it loads Active and Landed from next-action.py", () => {
  assert.deepEqual(estateScanChecks(grammarOf(doc), estateScan), [])
})

test('estate-dispatch.py reads Active, § In flight, the start stamp and a dependency\'s landing through the loaded modules, copying none', () => {
  assert.deepEqual(estateDispatchChecks(estateDispatch), [])
})

test('control: each estate-dispatch check rejects its own known-bad shape', () => {
  for (const name of ['NA.OPEN_STATUSES', 'ES.in_flight', 'ES.link_live', 'RR._start_unattended', 'RR._dep_status']) {
    assert.deepEqual(estateDispatchChecks(estateDispatch.replaceAll(name, 'LOCAL')), [`estate-dispatch loads ${name}`])
  }
  assert.deepEqual(estateDispatchChecks(`${estateDispatch}\nST = "in_progress"\n`), ['estate-dispatch in_progress literal'])
  assert.deepEqual(estateDispatchChecks(`${estateDispatch}\nREVIEW_STATUSES = frozenset()\n`), ['estate-dispatch REVIEW_STATUSES literal'])
  assert.deepEqual(estateDispatchChecks(`${estateDispatch}\nACTIVE = {"in_progress", "open"}\n`),
    ['estate-dispatch in_progress literal', 'estate-dispatch Active literal'])
  assert.deepEqual(estateDispatchChecks(`${estateDispatch}\nSTAMP = "unattended"\n`), ['estate-dispatch unattended literal'])
  assert.deepEqual(estateDispatchChecks(`${estateDispatch}\nGONE = {"dropped", "done"}\n`), ['estate-dispatch dropped literal'])
})

test("estate-scan.py counts a phase's members by the literal filename prefix, PHASE_N loaded, and § Readers says so", () => {
  assert.deepEqual(estateScanReaderChecks(doc), [])
})

test('control: a copied PHASE_N, an unloaded one or a § Readers bullet without the prefix rule fails', () => {
  const g = grammarOf(doc)
  assert.deepEqual(estateScanChecks(g, `${estateScan}\nPHASE_N = r"${g.phaseN}"\n`), ['estate-scan PHASE_N literal'])
  assert.deepEqual(estateScanChecks(g, estateScan.replaceAll('RP.PHASE_N', 'PHASE_N')), ['estate-scan PHASE_N loaded'])
  assert.deepEqual(estateScanReaderChecks(mutate(doc, 'literal prefix\n  `<slug>-p<N>-`', 'phase key')),
    ['estate-scan reader states the prefix'])
  assert.deepEqual(estateScanReaderChecks(mutate(doc, "never by a task's `phase:` key", "or by a task's `phase:` key")),
    ['estate-scan reader rules out the phase: key'])
  assert.deepEqual(estateScanReaderChecks(mutate(doc, "reconcile-project.py's `PHASE_N` loaded rather than copied",
    'its own copy of the phase number')), ['estate-scan reader loads PHASE_N'])
})

test('control: a drifted Review literal, a private Active set or an unloaded set fails the estate-scan check', () => {
  const g = grammarOf(doc)
  assert.deepEqual(estateScanChecks(g, mutate(estateScan, 'REVIEW_STATUSES = frozenset({"review"})',
    'REVIEW_STATUSES = frozenset({"reviewing"})')), ['estate-scan REVIEW_STATUSES'])
  assert.deepEqual(estateScanChecks(g, mutate(estateScan, /^REVIEW_STATUSES = .*$/m, '')), ['estate-scan REVIEW_STATUSES'])
  const review = doc.replace(/^(- \*\*Review\*\*.*)`review`/m, '$1`in_review`')
  assert.notEqual(review, doc, 'control is vacuous: no Review bullet with `review`')
  assert.deepEqual(estateScanChecks(grammarOf(review), estateScan), ['estate-scan REVIEW_STATUSES'])
  assert.deepEqual(estateScanChecks(g, `${estateScan}\nACTIVE = {"open", "in_progress"}\n`), ['estate-scan Active literal'])
  assert.deepEqual(estateScanChecks(g, estateScan.replaceAll('NA.OPEN_STATUSES', 'OPEN')), ['estate-scan OPEN_STATUSES loaded'])
  assert.deepEqual(estateScanChecks(g, estateScan.replaceAll('NA.DEAD_STATUSES', 'DEAD')), ['estate-scan DEAD_STATUSES loaded'])
  assert.deepEqual(estateScanChecks(g, mutate(estateScan, 'inFlight=in_flight(st, rollout_live)',
    'inFlight=rollout_live or st in ("in_progress",) or st in REVIEW_STATUSES')), ['estate-scan inFlight through in_flight'])
})

test("close's candidate statuses are Active and Review, and cite the doc", () => {
  assert.deepEqual(candidateChecks(grammarOf(doc), close), [])
})

test('orient § 2, reshuffle R1 and the reconcile-project docstring cite the doc and restate nothing', () => {
  assert.deepEqual(citations({ orientText: orient, reshuffleText: reshuffle, docstring: scripts().doc }), [])
})

test("§ Rollout start stamp states the stamp, its writers, readers and clearers, and pins next's constants", () => {
  assert.deepEqual(startStampChecks(doc, scripts()), [])
})

test('control: a drifted stamp or a dropped writer fails the start-stamp check', () => {
  const s = scripts()
  assert.deepEqual(startStampChecks(mutate(doc, 'with `start: unattended`', 'with `start: auto`'), s), ['script constants'])
  assert.deepEqual(startStampChecks(mutate(doc, "orient § 9's", "orient's"), s), ["names orient § 9's"])
  // P44-4: a serial writer off the Stage, or the old bar on a serial note, fails it
  assert.deepEqual(startStampChecks(mutate(doc, 'Off the Stage nothing stamps a serial note', 'Off the Stage they stamp it too'), s),
    ['names Off the Stage nothing stamps a serial note'])
  assert.deepEqual(startStampChecks(mutate(doc, 'whose\n  launch was never made', 'on a parallel note only (a serial note has none), whose\n  launch was never made'), s),
    ['still bars a serial note'])
  assert.deepEqual(startStampChecks(mutate(doc, "schedule § 0's **Put back**", 'schedule'), s),
    ["names schedule § 0's **Put back**"])
  assert.deepEqual(startStampChecks(mutate(doc, 'And `/thread:status`', 'And status'), s), ['names `/thread:status`'])
  assert.deepEqual(startStampChecks(mutate(doc, '## Rollout start stamp', '## Start stamp'), s), ['states the stamp'])
  assert.deepEqual(startStampChecks(mutate(doc, '`reconcile-rollout.py approve-queue`, on Lachy', 'the approval, on Lachy'), s),
    ['names `reconcile-rollout.py approve-queue`'])
  assert.deepEqual(startStampChecks(doc, { ...s, START_UNATTENDED: 'auto' }), ['script constants'])
})

test("§ Hold until states the hold, its scopes, forms, writers, readers, clearer and supersede, and pins HOLD_KEY", () => {
  assert.deepEqual(holdUntilChecks(doc, scripts()), [])
})

test('control: a drifted key, a dropped scope rule or a dropped reader fails the hold-until check', () => {
  const s = scripts()
  assert.deepEqual(holdUntilChecks(mutate(doc, 'written `hold_until: {pr: ', 'written `hold: {pr: '), s), ['script constant'])
  assert.deepEqual(holdUntilChecks(doc, { ...s, HOLD_KEY: 'hold' }), ['script constant'])
  assert.deepEqual(holdUntilChecks(mutate(doc, '- **Parallel-only.**', '- **Any shape.**'), s), ['names **Parallel-only.**'])
  assert.deepEqual(holdUntilChecks(mutate(doc, 'refuses a `shape: serial` note before it reads one', 'reads a serial note too'), s),
    ['names refuses a `shape: serial` note before it reads one'])
  assert.deepEqual(holdUntilChecks(mutate(mutate(doc, 'A hold is never a sentence in the note.', 'A sentence works too.'),
    'is frontmatter, never a sentence in the note', 'is frontmatter or a sentence'), s), ['names never a sentence'])
  assert.deepEqual(holdUntilChecks(mutate(doc, 'And the Chorus Stage,', 'And the Stage,'), s), ['names Chorus Stage'])
  assert.deepEqual(holdUntilChecks(mutate(doc, '`reconcile-rollout.py carry` (schedule step 6)', 'the supersede'), s),
    ['names `reconcile-rollout.py carry`'])
  assert.deepEqual(holdUntilChecks(mutate(doc, '## Hold until', '## Holds'), s), ['states the key'])
  assert.deepEqual(holdUntilChecks(mutate(doc, 'The one exception is an approved queue', 'An approved queue too'), s),
    ['names The one exception is an approved queue'])
})

test('§ Approved queue states the key, its writer, reader, room-stop rule, carry and windows, and pins its constants', () => {
  assert.deepEqual(approvedQueueChecks(doc, scripts()), [])
})

test('control: a drifted key, a dropped room-stop rule or a carried approval fails the approved-queue check', () => {
  const s = scripts()
  assert.deepEqual(approvedQueueChecks(mutate(doc, 'The key is `on_merge: regenerate`', 'The key is `on_merge: rebuild`'), s),
    ['script constants'])
  assert.deepEqual(approvedQueueChecks(doc, { ...s, ON_MERGE_KEY: 'merge' }), ['script constants'])
  assert.deepEqual(approvedQueueChecks(mutate(doc, 'a room stop is no run mark', 'a room stop is a run mark'), s),
    ['names a room stop is no run mark'])
  assert.deepEqual(approvedQueueChecks(mutate(doc, '- **Never carried.**', '- **Carried.**'), s), ['names **Never carried.**'])
  assert.deepEqual(approvedQueueChecks(mutate(doc, '## Approved queue', '## Approved queues'), s), ['states the key'])
})

test('§ When states the key, its verbs and the attended-run rule, and pins WHEN_KEY, LOCAL_RE and the recorded outcomes', () => {
  assert.deepEqual(whenChecks(doc, scripts()), [])
})

test('control: a drifted key, verb or LOCAL_RE, or a renamed, new or unclassified outcome fails the when check', () => {
  const s = scripts()
  assert.deepEqual(whenChecks(mutate(doc, 'the key is `when`', 'the key is `whence`'), s), ['script constant'])
  assert.deepEqual(whenChecks(doc, { ...s, WHEN_KEY: 'whence' }), ['script constant'])
  assert.deepEqual(whenChecks(mutate(doc, '`reconcile-rollout.py triggers due`', '`triggers list`'), s),
    ['names `reconcile-rollout.py triggers due`'])
  assert.deepEqual(whenChecks(mutate(doc, /is an\s+attended run that can wait on Lachy/, 'runs on its own'), s),
    ['names a fired regenerate or schedule is an attended run that can wait on Lachy'])
  assert.deepEqual(whenChecks(doc, s, mutate(reconcileRollout, /^LOCAL_RE = .*$/m, 'LOCAL_RE = re.compile(r"x")')), ['LOCAL_RE copy'])
  assert.deepEqual(whenChecks(doc, { ...s, PRIMARY_REFRESH_PY: '/no/such/file' }), ['primary-refresh path'])
  const pass = (from, to) => whenChecks(doc, s, reconcileRollout, serialChains, mutate(primaryRefresh, from, to))
  assert.deepEqual(pass('return f"held: {h}"', 'return f"blocked: {h}"'), ['classifies blocked: ', 'refresh() returns held: '])
  assert.deepEqual(pass('line = f"repaired: ', 'line = f"fixed: '), ['classifies fixed: ', 'refresh() returns repaired: '])
  assert.deepEqual(pass('base = f"diverged (', 'base = f"split ('), ['classifies split (ahead '])
  const novel = '    if form == "new":\n        return f"novel: {m.group(2)}", "novel", tip, branch\n    if form == "busy":\n'
  assert.deepEqual(pass('    if form == "busy":\n', novel), ['classifies novel: '])
  assert.deepEqual(pass('return line, None, tip, branch', 'return said(line), None, tip, branch'),
    ['classifies a return it cannot read', 'refresh() returns repaired: '])
  // The run lock's line (p61-3): a renamed _busy line is unclassified and drifts from the doc's; a doc that no longer
  // names the line fails too.
  assert.deepEqual(pass('return f"busy: another pass holds', 'return f"locked: another pass holds'),
    ['classifies locked: another pass holds ', `_busy returns ${BUSY}`])
  assert.deepEqual(whenChecks(mutate(doc, 'busy: another pass holds <lock>', 'busy: a pass holds <lock>'), s),
    [`names \`${BUSY}<lock> (waited <N> s)\``])
  const recorded = s.RESET_PRIMARY_RECORDED.filter((lit) => lit !== 'repaired: ')
  assert.deepEqual(whenChecks(doc, { ...s, RESET_PRIMARY_RECORDED: recorded }), ['classifies repaired: '])
  // The Green tip's two recorded outcomes (ADR 0084 d1, p54-6), each classified by its own literal alone.
  const noPast = s.RESET_PRIMARY_RECORDED.filter((lit) => lit !== 'past ')
  assert.deepEqual(whenChecks(doc, { ...s, RESET_PRIMARY_RECORDED: noPast }), ['classifies past the Green tip '])
  const noMove = s.RESET_PRIMARY_RECORDED.filter((lit) => lit !== 'no move: ')
  assert.deepEqual(whenChecks(doc, { ...s, RESET_PRIMARY_RECORDED: noMove }), ['classifies no move: '])
  assert.deepEqual(whenChecks(mutate(doc, '## When', '## Whence'), s), ['states the key'])
})

test('§ Speed fix hold states its keys and section, pins the constants, and its evidence lines read verbatim in three docs', () => {
  assert.deepEqual(speedFixChecks({ text: doc, writer: taskWriter, resh: reshuffle }, scripts()), [])
})

test('control: a drifted key, a reworded evidence line or a dropped writer fails the Speed fix check', () => {
  const s = scripts()
  const base = { text: doc, writer: taskWriter, resh: reshuffle }
  assert.deepEqual(speedFixChecks(base, { ...s, SPEED_FIX_KEY: 'speedfix' }), ['mark constant'])
  assert.deepEqual(speedFixChecks(base, { ...s, SPEED_FIX_RELEASE_KEY: 'release' }), ['release constant'])
  assert.deepEqual(speedFixChecks(base, { ...s, COMPLETION_RED_KEY: 'master_red_since' }), ['completion-red constant'])
  assert.deepEqual(speedFixChecks(base, { ...s, MASTER_RED_KEY: 'master_red_since' }), ['master-red constant'])
  assert.deepEqual(speedFixChecks(base, { ...s, SPEED_HOLD_SECTION: '## Holds' }), ['section constant'])
  assert.deepEqual(speedFixChecks({ ...base, writer: mutate(taskWriter, "a suite audit's ranked change", 'an audit row') }, s),
    ['task-writer § 4 evidence 1'])
  assert.deepEqual(speedFixChecks({ ...base, resh: mutate(reshuffle, "a stall audit's cause", 'a stall') }, s),
    ['reshuffle R5 evidence 2'])
  assert.deepEqual(speedFixChecks({ ...base, text: mutate(doc, 'a Time-lost ledger line by its `id` (', 'a ledger line (') }, s),
    ['vault-grammar evidence 3'])
  assert.deepEqual(speedFixChecks({ ...base, text: mutate(doc, '`speed-hold lift`', '`lift`') }, s), ['names `speed-hold lift`'])
  assert.deepEqual(speedFixChecks({ ...base, text: mutate(doc, '**The catch-up wait.**', '**The wait.**') }, s),
    ['names **The catch-up wait.**'])
  assert.deepEqual(speedFixChecks({ ...base, text: mutate(doc, '## Speed fix hold\n', '## Speed holds\n') }, s), ['states the hold'])
})

test('§ Readers lists every reader, and no Not yet adopted line is left', () => {
  assert.deepEqual(readerChecks(doc), [])
})

test('controls: a broken helper, or a doc example the scripts break, fails the helper check', () => {
  const ex = examplesOf(doc)
  // a lexical sort with no canonical form (the pre-grammar shape) breaks both examples
  assert.deepEqual(helperMismatches(ex, { lexical: control(ex, (n) => n) }), ['lexical key', 'lexical sort'])
  // a float key merges 3.5 with 3.50, the forms the grammar keeps distinct; its numeric sort still holds
  assert.deepEqual(helperMismatches(ex, { float: control(ex, (n) => String(Number(n)), (a, b) => Number(a) - Number(b)) }),
    ['float key'])
  const lexOrder = doc.replace(/(sort numerically: `)[^`]+`/, '$11, 10, 2, 3, 3.5, 5`')
  assert.notEqual(lexOrder, doc, 'control is vacuous: no order example')
  const lexEx = examplesOf(lexOrder)
  assert.deepEqual(helperMismatches(lexEx, helperResults(lexEx)), ['reconcile-project phase_sort', 'reconcile-rollout _phase_sort'])
  const unstated = doc.replace(/`p03` is `p3`/, '`p03` and `p3`')
  assert.notEqual(unstated, doc, 'control is vacuous: no `p03` is `p3` example')
  const noSame = examplesOf(unstated)
  assert.deepEqual(helperMismatches(noSame, helperResults(noSame)), ['reconcile-project phase_key', 'reconcile-rollout _phase_key'])
})

// A control's text: `text` with `from` replaced by `to`, asserting the replacement happened.
function mutate(text, from, to) {
  const out = text.replace(from, to)
  assert.notEqual(out, text, `control is vacuous: ${from} not found`)
  return out
}

test('controls: each § Readers check rejects its own known-bad shape', () => {
  assert.equal(readersOf(doc).notYet, null, 'control is vacuous: the doc still has a Not yet adopted line')
  const stale = `${doc.trimEnd()}\n\n${NOT_YET} (they keep their own grammar): \`X\`.\n`
  const cases = [
    ['stale not yet adopted line', stale],
    ['lists next-action.py', mutate(doc, /^- `skills\/_shared\/scripts\/next-action\.py`.*\n/m, '')],
    ['lists repo-track.sh', mutate(doc, /^- `skills\/close\/scripts\/repo-track\.sh`.*\n/m, '')],
  ]
  for (const [want, text] of cases) assert.deepEqual(readerChecks(text), [want], `control ${want}`)
  // the non-empty branch, for a later reader not yet adopted (`X`)
  assert.deepEqual(readerChecks(doc, ['X']), ['not yet adopted line'], 'control not yet adopted line')
  const named = mutate(doc, /^(- `skills\/_shared\/scripts\/next-action\.py`.*)$/m, '$1 Also `X`.')
  assert.deepEqual(readerChecks(`${named.trimEnd()}\n\n${NOT_YET}: \`X\`.\n`, ['X']), ['X listed as conforming'],
    'control X listed as conforming')
})

test('controls: a drifted set or a restored caveat fails its check', () => {
  const s = scripts()
  const drifted = doc.replace(/^(- \*\*Landed\*\*.*)`dropped`/m, '$1`abandoned`')
  assert.notEqual(drifted, doc, 'control is vacuous: no Landed bullet with `dropped`')
  assert.deepEqual(mismatches(grammarOf(drifted), s), ['reconcile-project LANDED', 'next-action DEAD_STATUSES'])
  const active = doc.replace(/^(- \*\*Active\*\*.*)`in_progress`/m, '$1`in-progress`')
  assert.notEqual(active, doc, 'control is vacuous: no Active bullet with `in_progress`')
  assert.deepEqual(mismatches(grammarOf(active), s), ['reconcile-project ACTIVE', 'next-action OPEN_STATUSES'])
  assert.deepEqual(repoTrackChecks(grammarOf(active), repoTrack), ['repo-track.sh active'])
  assert.deepEqual(candidateChecks(grammarOf(active), close), ['close candidate statuses'])
  const whole = doc.replace(/`PHASE_N` = `[^`]+`/, '`PHASE_N` = `\\d+`')
  assert.notEqual(whole, doc, 'control is vacuous: no PHASE_N')
  assert.deepEqual(mismatches(grammarOf(whole), s),
    ['reconcile-project PHASE_N', 'reconcile-rollout PHASED_STEM_RE', 'reconcile-rollout SHORT_ID_RE'])
  const uncited = mutate(close, /( or `review`) \(each read per `[^`]*vault-grammar\.md` § Statuses[^)]*\)/, '$1')
  assert.deepEqual(candidateChecks(grammarOf(doc), uncited), ['close candidate statuses'])
  const noDash = mutate(repoTrack, 'gsub(/-/, "_", v); ', '')
  assert.deepEqual(repoTrackChecks(grammarOf(doc), noDash), ['repo-track.sh dash read'])
  assert.deepEqual(repoTrackChecks(grammarOf(doc), ''), ['repo-track.sh active', 'repo-track.sh dash read'])

  const caveat = reshuffle.replace(/^(## R1\..*\n(?:.*\n)*?.*`-p<N>-`)/m, '$1, though that script only reads whole-number phases')
  assert.notEqual(caveat, reshuffle, 'control is vacuous: no `-p<N>-` in R1')
  assert.deepEqual(citations({ orientText: orient, reshuffleText: caveat, docstring: s.doc }), ['R1 whole-number caveat'])
  const restated = orient.replace(/^(### 2\..*)$/m, '$1\n\nIn flight: `status: in-progress`.')
  assert.deepEqual(citations({ orientText: restated, reshuffleText: reshuffle, docstring: s.doc }),
    ['orient § 2 restates in flight'])
  assert.deepEqual(citations({ orientText: orient, reshuffleText: reshuffle, docstring: 'no citation' }), ['docstring cites'])
})

// ---- § Proven (ADR 0078 d1): a fix is done only once Proven ---------------------------------------------
// The section states the grammar every reader of a carried fix keeps to; § Readers names the readers outside this repo.
function provenChecks(text) {
  const p = collapse(section(text, /^## Proven$/) ?? '')
  const r = collapse(section(text, /^## Readers\b/) ?? '')
  const out = []
  if (!p) return ['section']
  if (!p.includes('A carried fix is a task note at `status: review` with a valued `merged:`')) out.push('carried-test')
  if (!p.includes('both checks read it before any engine read: at landing, its task lands `done`; at carry-back, its task is never a candidate and never listed')) out.push('serial-first')
  if (!p.includes('and the rollout of each dependant still to start (a `depends-on:` or `blocked-by:` naming it, through a folded member too')) out.push('dependants')
  if (!p.includes('3. unstamped (no valued `engine_snapshot:`): the marker in the engine an unstamped note runs on, the Primary checkout\'s copy (found through `git_primary`') ||
    !p.includes('else the running plugin root, and never read as current by default')) out.push('unstamped')
  if (!p.includes('`{v: 1, carried, owed, carryBack}`, one split behind all three')) out.push('three-lists')
  if (!p.includes('`_valued` mirrored literally (`v.lower() not in ("", "null", "~")` after `_scalar`)')) out.push('hook-mirror')
  if (!p.includes('(`_reopen_phases`) writes it `status: open` with `completed:` removed, moving it back from `Work/Phases/Archive/` first')) out.push('phase-reopen')
  if (!p.includes("reconcile's read-only approval (no code, so never watched)")) out.push('read-only-landing')
  if (!r.includes('it is the only closer of a fix phase')) out.push('sweep')
  if (!r.includes("**Chorus's copy of `_queue_state`**") || !r.includes('it must read `review` with a valued `merged:` as `merged`, checked before its `pr:` branch')) out.push('chorus')
  return out
}

test('§ Proven states the carried-fix grammar, and § Readers names the sweep and Chorus', () => {
  assert.deepEqual(provenChecks(doc), [])
})

test('control: each § Proven rule, rewritten, fails its check', () => {
  // from matches across the doc's line breaks: each run of whitespace in it matches any run in the doc.
  const swap = (from, to, want) => {
    const re = new RegExp(from.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'))
    assert.ok(re.test(doc), `control setup: ${from.slice(0, 60)}`)
    assert.deepEqual(provenChecks(doc.replace(re, () => to)), [want], want)
  }
  swap('A carried fix is a task note at `status: review` with a valued `merged:`', 'A carried fix is a task note at `status: review`', 'carried-test')
  swap('both checks read it before any engine read', 'both checks read it after the finished check', 'serial-first')
  swap('and the rollout of each dependant still to start', 'and nothing else', 'dependants')
  swap("3. unstamped (no valued `engine_snapshot:`): the marker in the engine an unstamped note runs on, the Primary checkout's copy",
    '3. unstamped (no valued `engine_snapshot:`): unstamped reads True, the newest copy', 'unstamped')
  swap('`{v: 1, carried, owed, carryBack}`', '`{v: 1, carried}`', 'three-lists')
  swap('`v.lower() not in ("", "null", "~")`', '`bool(v)`', 'hook-mirror')
  swap('writes it `status: open` with `completed:` removed', 'leaves it done', 'phase-reopen')
  swap("reconcile's read-only approval (no code, so never watched)", 'reconcile writes a read-only task done', 'read-only-landing')
  swap('it is the only closer of a fix phase', 'prove closes the phase too', 'sweep')
  swap('it must read `review` with a valued `merged:` as `merged`', 'it reads `review` as awaiting Integration', 'chorus')
})

// ---- § Filed by him (p83-1): the marker, its one exact value, its one remover, and who reads it ---------
// Each reader keeps its own FILED_BY_HIM, as taken_out_next's do; the behaviour is each script's own suite.
const FILED_READERS = ['unfinished-rollout', 'backlog-orient', 'estate-rank'].map((n) => `skills/_shared/scripts/${n}.py`)
function filedChecks(text, scripts) {
  const f = collapse(section(text, /^## Filed by him$/) ?? '')
  const bullet = collapse((section(text, /^## Readers\b/) ?? '').split(/\n(?=- )/).find((b) => b.startsWith("- § Filed by him's readers")) ?? '')
  const out = []
  if (!f.startsWith('## Filed by him `filed_by: lachy` on a task note says Lachy asked for the task himself')) out.push('field')
  if (!f.includes('no pass starts, batches, parks, merges, makes obsolete or drops the open task')) out.push('hold')
  if (!f.includes('`estate-dispatch.py place` then removes the key, never a hand edit')) out.push('remover')
  if (!f.includes('stripped of quotes and spaces, case aside, and only `lachy` counts')) out.push('value')
  for (const [rel, src] of Object.entries(scripts)) {
    if (!bullet.includes(`\`${rel}\``)) out.push(`reader ${rel}`)
    if (!/^FILED_BY_HIM = "lachy"/m.test(src)) out.push(`value ${rel}`)
  }
  return out
}

test('§ Filed by him states the marker, and each script that reads it is listed and holds the same value (p83-1)', () => {
  const scripts = Object.fromEntries(FILED_READERS.map((rel) => [rel, read(rel)]))
  assert.deepEqual(filedChecks(doc, scripts), [])
  assert.deepEqual(filedChecks(mutate(doc, 'case aside, and only `lachy` counts', 'and any value counts'), scripts), ['value'], 'control: any value')
  assert.deepEqual(filedChecks(mutate(doc, 'never a hand edit', 'or a hand edit'), scripts), ['remover'], 'control: a hand edit')
  assert.deepEqual(filedChecks(mutate(doc, '`skills/_shared/scripts/backlog-orient.py` (its `filed by you`', '`a script` (its `filed by you`'), scripts),
    ['reader skills/_shared/scripts/backlog-orient.py'], 'control: an unlisted reader')
  const rel = FILED_READERS[0]
  assert.deepEqual(filedChecks(doc, { ...scripts, [rel]: scripts[rel].replace('FILED_BY_HIM = "lachy"', 'FILED_BY_HIM = "him"') }),
    [`value ${rel}`], 'control: a drifted value')
})
