// Lean capture and project multi-match (thread-skill-p2-5). task-writer § 5 carries the one Lean capture
// rule: a 10-non-empty-line ceiling on `## Notes`, no research-family section on the task note, and at
// most one research pointer. Unlanded research the route holds is saved, never offered (estate ADR 0026,
// thread-skill-p62-3): the route lands it per research-landing.md, marks a landed THREAD.md section with its
// `Landed:` line (§ 6's update for stash and defer, close's step 7 before its THREAD.md write), and prints the
// Save line in its own confirmation (task-writer § 7 for stash and defer, close's "What landed" report for
// close); no skill still words the retired offer. task-writer § 1 resolves the project by task-home's
// Linking rule (p75-2): its item 1 takes the longest `repos:` entry, so an experiment beats its umbrella, and a tie
// falls through to item 2; process-scan rung 2 narrows a multi-match silently. A lost clause, a restated
// ceiling or a dropped Save-line channel fails here. The file also pins the one project-note glob shared by
// the two `repos:` lookup sites that grep for themselves (process-scan rung 2, orient § 1), so a nested
// sub-project note is seen by both, rejects any shallower `Work/Projects/` glob under skills/, and
// pins orient's sweep of project-tagged notes at any depth and its area source (`area:` frontmatter
// first, as process-scan rung 3). Reads files only; a missing file or section is a named
// assertion failure, never a crash at load.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readIf, slice, assertHas, textFiles, lineOf, collapse } from '../lib/contract-text.mjs'


const WRITER = 'skills/_shared/task-writer.md'
const SCAN = 'skills/_shared/process-scan.md'
const CLOSE = 'skills/close/SKILL.md'
const STASH = 'skills/stash/SKILL.md'
const DEFER = 'skills/defer/SKILL.md'
const ORIENT = 'skills/orient/SKILL.md'
// The project-note set every `repos:` lookup that greps for itself reads: every depth, so nested sub-project notes are
// seen.
const PROJECT_GLOB = '~/repos/obsidian/Work/Projects/**'

// The backticked glob after "`repos:` frontmatter across" in `section`, or null.
function globOf(section) {
  const m = section == null ? null : section.match(/`repos:` frontmatter across\s+`([^`]+)`/)
  return m == null ? null : m[1]
}

test('task-writer § 5 carries the Lean capture rule', () => {
  // Sliced from the rule's own paragraph, so a clause elsewhere in § 5 cannot stand in for it.
  const lean = slice(readIf(WRITER), /^\*\*Lean capture\.\*\*/, /^## 6\./)
  assertHas(lean, `${WRITER} § 5 Lean capture`, [
    '10 non-empty lines',
    'add-writers/research-landing.md',
    /No research-family section goes on the task\s+note/,
    /no tables of results, no\s+logs, no transcripts/,
    /never blocks the exit/,
    /Superseded by handoff/,
    /What landed/,
    // The ceiling names the vault hook's scope without claiming it polices Notes.
    /the\s+hook does not police `## Notes`, this spec does/,
    // A re-capture never destroys a pre-existing research section; the route lands it instead.
    /leaves any pre-existing\s+research-family section untouched/,
    /never deleted, moved\s+or\s+condensed/,
    // Only research not yet landed is landed.
    /Only research not yet landed is\s+landed/,
    /never for an\s+already-landed digest/,
  ])
  // Research is saved, never offered (estate ADR 0026). Read collapsed, so a reflow can neither hide nor fake a phrase.
  assertHas(lean == null ? null : collapse(lean), `${WRITER} § 5 Lean capture`, [
    // the ruling and the rows
    'estate ADR 0026', 'saves without asking', 'Save line',
    '`research saved: <what> → [[<note>]] · digest [[<digest>]]`',
    '`research saved in part: <what> · digest [[<digest>]] · not written: <part> (<why>)`',
    '`research not saved: <pointer> (<why>)`',
    'never retried', 'the pointer still names the digest',
    // the scope: unlanded research a route that shapes a task holds
    'off the record', 'names no digest', 'A route that shapes no task lands nothing under this rule',
    // who lands: the exit routes, never another § 4c filer (a follow-up found mid-work, close's Filing task)
    'The exit routes only: stash, defer and close', 'is no route: it lands nothing under this rule and prints none of its rows',
    // the mark: positional, so findings added below it later are landed too
    '`Landed: <digest path>`', 'lines below it are unlanded research again',
    'never the part of a THREAD.md section above its `Landed:` line', "with § 6's THREAD.md update",
    // the fold's limit (estate ADR 0026: prose he wrote himself is left where it is)
    'A section he wrote himself stays where it is, and the landing copies it into the digest',
    // the item: never a note done before he would act from it
    'a stash or defer capture is never the item', 'neither is a task this close flips done',
    // the order
    'The digest and its index line first',
  ])
  assert.doesNotMatch(lean, /git history/, `${WRITER} § 5 Lean capture must not point research at vault git history`)
  assert.doesNotMatch(lean, /offers?,? (in one\s+line,\s+)?to\s+land/, `${WRITER} § 5 Lean capture must not offer to land research (estate ADR 0026)`)
})

test('the "10 non-empty lines" ceiling has one home under skills/', () => {
  const hits = textFiles('skills').filter(({ text }) => text.includes('10 non-empty lines')).map(({ file }) => file)
  assert.deepEqual(hits, [WRITER], `"10 non-empty lines" should occur only in ${WRITER}, found in: ${JSON.stringify(hits)}`)
})

// task-writer § 1 points at task-home's Linking bullet, the one rule, and words its item 1 as task-home does (p75-2):
// task-home's two globs (never quoted here, so the rule keeps one copy), Archive skipped, the current path or a folder
// above it, the longest entry first; a tie falls through to item 2. The misses, read collapsed, so a reflow is no miss.
function linkingMisses(writer) {
  const s1 = slice(writer, /^## 1\./, /^## 2\./)
  if (s1 == null) return ['no § 1']
  const item = (n) => collapse(slice(s1, new RegExp(`^${n}\\. `), new RegExp(`^${n + 1}\\. `)) ?? '')
  const want = [
    ['§ 1', collapse(s1), ['**Linking to a project**', '`~/.agents/knowledge/task-home.md`', "task-home's holds"]],
    ['§ 1 item 1', item(1), ['the current path or a folder above it', "task-home's two globs", '`Work/Projects/Archive/` skipped',
      'the longest entry wins', 'resolves to the experiment, not the umbrella']],
    ['§ 1 item 2', item(2), ['on no match, or a tie']],
  ]
  return want.flatMap(([name, text, phrases]) => phrases.filter((p) => !text.includes(p)).map((p) => `${name} lacks ${p}`))
}

test("task-writer § 1 resolves by task-home's rule, the longest repos: entry first", () => {
  assert.deepEqual(linkingMisses(readIf(WRITER)), [])
})

test('control: § 1 with its old exact-match grep, without the longest entry, or without the tie fails', () => {
  const w = readIf(WRITER) ?? ''
  for (const [from, to, miss] of [
    [/task-home's two globs/, '`~/repos/obsidian/Work/Projects/**`', "task-home's two globs"],
    [/the longest entry\s+wins/, 'the first entry wins', 'the longest entry wins'],
    [/on no match, or a tie \([^)]*\)/, 'on no match', 'on no match, or a tie'],
  ]) {
    const cut = w.replace(from, to)
    assert.notEqual(cut, w, `${from} is there to cut`)
    assert.ok(linkingMisses(cut).some((x) => x.endsWith(miss)), `${from} cut should miss ${miss}`)
  }
})

test('process-scan rung 2 narrows a multi-match silently', () => {
  const rung2 = slice(slice(readIf(SCAN), /^## Project directory resolution/, /^## (?!Project directory resolution)/),
    /^2\. /, /^3\. /)
  assertHas(rung2, `${SCAN} § Project directory resolution rung 2`, [
    /more than one match/i,
    /THREAD\.md/,
    /conversation/,
    /never ask/i,
    /no project directory/,
    /skips its project step/,
  ])
})

test('process-scan reads a rollout clone as its in-place twin at every rung (ADR 0042)', () => {
  const res = slice(readIf(SCAN), /^## Project directory resolution/, /^## (?!Project directory resolution)/)
  assertHas(res, `${SCAN} § Project directory resolution`, ['A CWD inside a rollout clone', '--in-place', 'reads as that twin directory at every rung',
    "a lead's ledger lands in the twin, never in the clone"])
  assertHas(slice(res, /^1\. /, /^2\. /), `${SCAN} rung 1`, ['`~/Projects/<Area>/<P>-rollout` reads as `<P>`'])
  assertHas(slice(res, /^2\. /, /^3\. /), `${SCAN} rung 2`, ['a rollout clone read as its in-place twin'])
  assertHas(slice(res, /^3\. /, /^Nothing else resolves/), `${SCAN} rung 3`, ["the twin's, never `<basename>-rollout`"])
})

test('every exit route carries the rule and the Save-line channel', () => {
  const close = readIf(CLOSE)
  // (a) close's follow-up task row obeys Lean capture.
  const dest = slice(close, /^## Destinations/, /^## (?!Destinations)/)
  const row = lineOf(dest, '| Concrete follow-up actions')
  assertHas(row, `${CLOSE} § Destinations "Concrete follow-up actions" row`, [
    'task-writer.md', /§§ 1 & 4/, /§ 5\b/, 'Lean capture',
  ])
  // (b) close step 8 scopes its research rows to unlanded research behind a task it files. The rows' own wording is
  // close-handoff-chorus-words.test.mjs's (its `close:save` list), so it is not pinned again here.
  const step8 = lineOf(close, /^8\. \*\*Print the "What landed" report/)
  assertHas(step8, `${CLOSE} step 8`, [
    'estate ADR 0026', 'a close that files no task lands no research under this rule',
    /`task-writer\.md` § 5/, 'unlanded', /never for an already-landed digest/,
  ])
  // (c) task-writer § 7 is the Save-line channel for stash and defer, for unlanded research only.
  const s7 = slice(readIf(WRITER), /^## 7\./, null)
  assertHas(s7, `${WRITER} § 7`, ['Save line', 'research saved:', 'research saved in part:', 'research not saved:',
    /§ 5/, /unlanded/, /never\s+for\s+an\s+already-landed digest/])
  // (d) stash and defer inherit the rule by citing task-writer § 5 (the body) and § 7 (the confirmation).
  for (const [file, body, confirm] of [
    [STASH, /^1\. \*\*Write the capture task\*\*/, /^3\. \*\*Confirm\*\* per § 7/],
    [DEFER, /^2\. \*\*Write the capture task\*\*/, /^4\. \*\*Confirm\*\* per § 7/],
  ]) {
    const text = readIf(file)
    const write = slice(text, body, /^\d+\. /)
    assertHas(write, `${file} "Write the capture task" step`, ['skills/_shared/task-writer.md', /§ 5\b/,
      '**Lean capture**, which lands unlanded research first (digest, then the task) and prints the Save line in § 7'])
    const conf = lineOf(text, confirm)
    assert.ok(conf != null, `${file} has no "Confirm per § 7" step`)
    // The landing writes vault files, so "no close triage" names it as an exception, beside the silent process scan.
    assertHas(lineOf(text, "- Don't run the full `thread:close` triage"), `${file} "Don't run the full close triage" bullet`,
      ['two deliberate exceptions', "task-writer § 5's research landing (estate ADR 0026)"])
  }
})

test("the landing sits in close's save set, before its THREAD.md write, and in § 6's update", () => {
  const writer = readIf(WRITER)
  const close = readIf(CLOSE)
  // (i) stash and defer write the `Landed:` line in § 6's THREAD.md update, so the mark costs no second write.
  const s6 = slice(writer, /^## 6\./, /^## 7\./)
  assertHas(s6 == null ? null : collapse(s6), `${WRITER} § 6`, ['`Landed: <digest path>`', /§ 5/])
  // (ii) close's step 7 opens with the landing, so sub-step 1's THREAD.md write and commit carry the mark.
  assertHas(lineOf(close, /^7\. \*\*Execute\.\*\*/), `${CLOSE} step 7 header`, [
    '`task-writer.md` § 5',
    'its digest and index line are written before sub-step 1',
    "sub-step 1's write carries the section's `Landed: <digest path>` line and its commit",
    'after sub-step 6 when a follow-up filed there is the item',
  ])
  // (iii) step 5's save set names the landing's writes.
  assertHas(lineOf(close, /^5\. \*\*Compute the full save set silently\*\*/), `${CLOSE} step 5`, [
    'the research landing for each follow-up', '`Library/Research/Research.md` index line',
  ])
})

// The retired ask-first wording (research-landing's Step 0 before estate ADR 0026): an offer to land research.
const RETIRED_OFFER = ['landing offer', 'research not landed:', 'say "land it"', 'Step 0 asks first', 'never land research themselves']

test('no skill still offers to land research', () => {
  const hits = textFiles('skills').flatMap(({ file, text }) => {
    const flat = collapse(text)
    return RETIRED_OFFER.filter((w) => flat.includes(w)).map((w) => `${file}: ${w}`)
  })
  assert.deepEqual(hits, [], `research saves without asking (estate ADR 0026), yet the retired offer is worded in: ${JSON.stringify(hits)}`)
})

// task-writer § 1.1 is no site here: it reads task-home's two globs (linkingMisses above pins the pointer).
test('the two repos: lookup sites that grep for themselves share one project-note glob', () => {
  const sites = [
    [`${SCAN} § Project directory resolution rung 2`,
      slice(slice(readIf(SCAN), /^## Project directory resolution/, /^## (?!Project directory resolution)/), /^2\. /, /^3\. /)],
    [`${ORIENT} § 1 "Bare invocation" bullet`,
      slice(slice(readIf(ORIENT), /^### 1\. Resolve the target/, /^### 2\./), /^- \*\*Bare invocation\*\*/, /^- /)],
  ]
  for (const [name, section] of sites) {
    assert.ok(section != null, `${name} is missing`)
    const glob = globOf(section)
    assert.equal(glob, PROJECT_GLOB, `${name} greps \`repos:\` across ${JSON.stringify(glob)}, expected ${PROJECT_GLOB}`)
  }
})

// Every `Work/Projects/…` path token in `text` that is a glob (has a `*`) but never descends (no `**`),
// e.g. `Work/Projects/*.md`, `Work/Projects/<Area>/*.md` or `Work/Projects/*/*.md`. A literal path such
// as the scoped reshuffle's new-project path (reshuffle.md R5.5) `Work/Projects/<Area>/<Project>.md` has no `*` and is not a hit.
// task-home's two fixed globs are such globs: task-writer § 1.1 names them only as task-home's (p75-2), so they stay
// in task-home, outside skills/.
function shallowGlobs(text) {
  return (text.match(/Work\/Projects\/[^\s`'")\]]*/g) ?? []).filter((t) => t.includes('*') && !t.includes('**'))
}

test('no skill greps a Work/Projects glob that stops short of every depth', () => {
  const hits = textFiles('skills')
    .flatMap(({ file, text }) => shallowGlobs(text).map((glob) => `${file}: ${glob}`))
  assert.deepEqual(hits, [], `depth-limited Work/Projects glob (a single-\`*\` segment, no \`**\`) found in: ${JSON.stringify(hits)}`)
})

test('the glob check rejects every shallow shape and passes literal paths', () => {
  for (const bad of ['Work/Projects/*.md', 'Work/Projects/<Area>/*.md', '`~/repos/obsidian/Work/Projects/*/*.md`']) {
    assert.equal(shallowGlobs(bad).length, 1, `${bad} should be flagged`)
  }
  for (const ok of ['`~/repos/obsidian/Work/Projects/**`', '`~/repos/obsidian/Work/Projects/<Area>/<Project>.md`']) {
    assert.deepEqual(shallowGlobs(ok), [], `${ok} should pass`)
  }
})

test('orient § 2 Vault sweeps project notes at any depth', () => {
  const s2 = slice(readIf(ORIENT), /^### 2\./, /^### 3\./)
  const vault = slice(s2, /^- \*\*Vault\*\*/, /^- /)
  assertHas(vault, `${ORIENT} § 2 "Vault" bullet`, [
    /at any\s+depth/,
    // A sub-project note is a project-tagged note, so the sweep skips reference and garden notes.
    /frontmatter `tags:` includes `project`/,
    'the vault folder',
  ])
  const threads = slice(s2, /^- \*\*Threads\*\*/, /^- /)
  assertHas(threads, `${ORIENT} § 2 "Threads" bullet`, ['`~/Projects/<Area>/*/THREAD.md`'])
})

test('orient § 1 and process-scan rung 3 agree on the area source', () => {
  const rung3 = slice(slice(readIf(SCAN), /^## Project directory resolution/, /^## (?!Project directory resolution)/),
    /^3\. /, /^\d+\. |^$/)
  assertHas(rung3, `${SCAN} § Project directory resolution rung 3`, [
    /its `area:` frontmatter, else the `Work\/Projects\/<Area>\/` folder it sits in/,
  ])
  const s1 = slice(readIf(ORIENT), /^### 1\. Resolve the target/, /^### 2\./)
  const rule = slice(s1, /^- \*\*Vault folder and area\*\*/, /^- /)
  assertHas(rule, `${ORIENT} § 1 "Vault folder and area" bullet`, [
    /for a note matched by either route/,
    /top-level `Work\/Projects\/<Folder>\/` the note sits in, at any\s+depth, never its parent folder/,
    /The area is the note's `area:` frontmatter,\s+else that folder/,
    /process-scan rung 3/,
  ])
  assert.doesNotMatch(s1, /never[^.]*`area:` frontmatter/, `${ORIENT} § 1 must not rule out the \`area:\` frontmatter`)
})
