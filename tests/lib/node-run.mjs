// tests/run.sh's node runner (p54-3, ADR 0084 d4): `node --test` over the files it is given, in the order given.
//
//     node tests/lib/node-run.mjs [--test-concurrency=<N>] [--test-timeout=<ms>] [--tally=<path>] <test file>...
//     node tests/lib/node-run.mjs --totals [<tally>...]
//
// Why not `node --test` itself: the CLI treats its arguments as globs and sorts what they match (node 22 and 23), so
// a file list passed longest-first still starts in path order. This runs the same runner through node:test's `run()`,
// whose `files` keep their order, with the CLI's own two flags. The reporter is pinned to spec on every node line and
// stream (p49-4), so a CI log and a Mac run read alike, and the execute engine's readers of failing ids
// (`_failing_ids` on a verify's output, `_job_suites` on a CI log) read one shape. The exit is the CLI's too: 1 when a
// `test:summary` is not a success (a failed or cancelled test, a file that fails to load or exits non-zero; a failing
// `todo` test is neither, so it passes), and 1 when the run ends with no summary for the whole run, so a runner that
// stops short is never a pass.
//
// Signals behave as the CLI's do: a SIGINT, SIGTERM or SIGHUP cancels the run (an AbortController's signal, handed to
// run()), which ends each running file's child and reports its tests cancelled, so the run exits 1 and leaves no orphan
// (without it a TERM ended this process at once and left the running file's child to init). A second of the same
// signal takes its default action and ends the process at once.
//
// Two modes. Without --tally (the default, which the reconcile-rollout suites and tests/fast-tier.test.sh call
// directly), after the reporter's last line, the whole run's footer included, it prints `== node seconds per file`,
// then one `<seconds>\t<file>` line per file, longest first (ties by path): the seconds of the file's top-level tests
// (their duration_ms summed, the file's whole time when it fails to load), the lines tests/shard-weights.tsv's node
// section is regenerated from (its header says how).
//
// The pool mode (p64-5). tests/run.sh spawns each node file as one entry of its one pool of slots, one file per call
// with `--tally=<path>`, and prints node's block once every entry has ended, so the block keeps one footer and one table.
// With --tally the reporter leaves the whole run's footer out (the `test:diagnostic` events with no file; a test's own
// `t.diagnostic` names its file and stays) and no table is printed: the tally gets both, one JSON object
// `{"seconds": {<file>: <seconds>}, "summary": {"tests", "suites", "pass", "fail", "cancelled", "skipped", "todo"}}`,
// summary null when the runner ended with no summary of the whole run (which still exits 1 and says so). The exit is
// the default mode's. `--totals <tally>...` reads them and prints one footer, `ℹ <name> <sum>` for those seven names in
// that order (no duration_ms: a sum of files' durations is no wall time, and run.sh's node line carries the seconds),
// then the table over every tally's files, longest first, ties by path; no tally prints nothing and exits 0, and an
// unreadable one exits 1 with one `node-run:` line.
import { run } from 'node:test'
import { spec } from 'node:test/reporters'
import { resolve } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'

const COUNTS = ['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo']
// test:summary's counts by the footer's names.
const FROM = { tests: 'tests', suites: 'suites', pass: 'passed', fail: 'failed', cancelled: 'cancelled', skipped: 'skipped', todo: 'todo' }
const table = (seconds) => {
  const rows = [...seconds].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  return `== node seconds per file\n${rows.map(([f, s]) => `${s.toFixed(1)}\t${f}`).join('\n')}\n`
}

const argv = process.argv.slice(2)
if (argv[0] === '--totals') {
  const sums = Object.fromEntries(COUNTS.map((c) => [c, 0]))
  const seconds = new Map()
  for (const p of argv.slice(1)) {
    let t
    try {
      t = JSON.parse(readFileSync(p, 'utf8'))
    } catch (e) {
      console.error(`node-run: ${p}: not a readable tally (${e.message.split('\n')[0]})`)
      process.exit(1)
    }
    for (const c of COUNTS) sums[c] += Number(t.summary?.[c] ?? 0)
    for (const [f, s] of Object.entries(t.seconds ?? {})) seconds.set(f, (seconds.get(f) ?? 0) + Number(s))
  }
  if (argv.length > 1) process.stdout.write(`${COUNTS.map((c) => `ℹ ${c} ${sums[c]}\n`).join('')}${table(seconds)}`)
  process.exit(0)
}

const files = []
let concurrency = 1
let timeout = Infinity
let tallyPath = null
for (const a of argv) {
  const m = /^--test-(concurrency|timeout)=([1-9][0-9]*)$/.exec(a)
  if (m) {
    if (m[1] === 'concurrency') concurrency = Number(m[2])
    else timeout = Number(m[2])
  } else if (a.startsWith('--tally=') && a.length > 8) {
    tallyPath = a.slice(8)
  } else if (a.startsWith('-')) {
    console.error(`node-run: unknown flag ${a}`)
    process.exit(2)
  } else {
    files.push(a)
  }
}
if (files.length === 0) {
  console.error('node-run: no test file given')
  process.exit(2)
}

const reporter = new spec()
const seconds = new Map(files.map((f) => [f, 0]))
// A top-level test's event names its file by its given path or its absolute path: resolved, either finds its row.
const rowOf = new Map(files.map((f) => [resolve(f), f]))
const tally = (data) => {
  if (data.nesting !== 0 || !data.file) return
  const f = rowOf.get(resolve(data.file))
  if (f !== undefined) seconds.set(f, seconds.get(f) + (data.details?.duration_ms ?? 0) / 1000)
}

const ac = new AbortController()
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(sig, () => ac.abort())
const stream = run({ files, concurrency, timeout, signal: ac.signal })
stream.on('test:pass', tally)
stream.on('test:fail', tally)
// One summary per file, then one for the whole run, the one with no file.
let whole = null
stream.on('test:summary', (data) => {
  if (!data.success) process.exitCode = 1
  if (data.file === undefined) whole = data
})
// The pool mode leaves the whole run's footer, its diagnostics with no file, to --totals.
const footless = async function* (source) {
  for await (const ev of source) if (!(ev.type === 'test:diagnostic' && ev.data.file === undefined)) yield ev
}
const out = (tallyPath === null ? stream : stream.compose(footless)).compose(reporter)
out.pipe(process.stdout, { end: false })
out.on('end', () => {
  if (tallyPath === null) process.stdout.write(table(seconds))
  else {
    const summary = whole && Object.fromEntries(COUNTS.map((c) => [c, whole.counts?.[FROM[c]] ?? 0]))
    writeFileSync(tallyPath, `${JSON.stringify({ seconds: Object.fromEntries(seconds), summary })}\n`)
  }
  if (!whole) {
    process.stdout.write('node-run: the runner ended with no summary of the whole run, so the run fails\n')
    process.exitCode = 1
  }
})
