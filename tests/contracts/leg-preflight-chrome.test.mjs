// A Leg's Chrome preflight retries once and takes the Stage's reason (thread-skill-p63-2; Chorus p126-14, ADR 0088
// § Amended 2026-12-06). Chorus tells a hosted Session, after a Claude in Chrome call that did not connect, to retry once
// or to stop with one reason line naming the Login and the Chrome profile, "in place of any fixed reason your
// instructions give"; legs.md § Preflight takes that rule as its own. Four rules, one pure function, check(legs):
//   c1  the retry: a `claude-in-chrome` call whose result carries the Stage's note (`(The Stage: `) is made once more,
//       after a few seconds, before the namespace counts as not answering, and the retry comes before the set-aside;
//   c2  the reason: the note's « » line, word for word without its « », is the `--reason` when the note gave one, else
//       the fixed `preflight: <namespace> did not answer` (tests/unfinished-rollout.test.sh NY6 pins that line's form);
//       never the generic "no connected browser";
//   c3  the declaration: ``- **MCP:** required `mcp__claude-in-chrome__*` `` in the line's first clause is how a task
//       declares the browser, and `optional`, `none`, a later clause or a bare `claude-in-chrome` word declares nothing
//       (required_mcp's reading, pinned by tests/serial-chains.test.sh P10);
//   c4  the only check (thread-skill-p72-9): schedule's S3.7 never checks the browser extension, so a browser that does
//       not connect is this preflight's to catch.
// Each rule has a mutation control that fails with exactly that rule. Phrase checks run on collapsed text. Reads files
// only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, read, slice } from '../lib/contract-text.mjs'

const LEGS = read('skills/execute/legs.md')
const preflight = (text) => collapse(slice(text, /^## Preflight$/, /^## /) ?? '')

const RETRY = "A `claude-in-chrome` call whose result carries the Stage's note (it starts `(The Stage: `) is not yet a miss: " +
  'wait a few seconds and make the same call once more before the namespace counts as not answering'
const FIXED = '`leg.py set-aside --task <t> --reason "preflight: <namespace> did not answer"`'
const REASON = "When the Stage's note quoted a reason line in « », that line is the `--reason` instead, word for word " +
  'without its « »'
const DECLARE = 'A task declares that it needs the browser with ``- **MCP:** required `mcp__claude-in-chrome__*` `` in ' +
  "its `## Launch`, the namespace in the line's first clause."
const NOTHING = 'A line that opens `optional` or `none`, the namespace in a later `;` clause, or a bare ' +
  '`claude-in-chrome` word with no `mcp__` token declares nothing, as `required_mcp` reads it'

const UNCHECKED = 'it never checks a `cx-*` launch or the browser extension. So this catches a sign-in that lapsed since, a Leg the ' +
  "Stage opened on another Login, a Codex Leg's servers, a browser extension that does not connect, and"

function check(legs) {
  const fails = new Set()
  const details = []
  const pf = preflight(legs)
  const need = (rule, phrase) => { if (!pf.includes(phrase)) { fails.add(rule); details.push(`${rule}: § Preflight lacks ${phrase}`) } }
  need('c1', RETRY)
  if (pf.indexOf(RETRY) > pf.indexOf(FIXED)) { fails.add('c1'); details.push('c1: the retry comes after the set-aside') }
  need('c2', FIXED)
  need('c2', REASON)
  if (/no connected browser/i.test(legs)) { fails.add('c2'); details.push('c2: legs.md names a generic "no connected browser"') }
  need('c3', DECLARE)
  need('c3', NOTHING)
  need('c4', UNCHECKED)
  return { fails: [...fails].sort(), details }
}

test('legs.md § Preflight holds the Chrome retry, the Stage\'s reason and the browser declaration', () => {
  const { fails, details } = check(LEGS)
  assert.deepEqual(fails, [], details.join('\n'))
})

test('controls: each mutation fails exactly its rule', () => {
  const swap = (from, to) => (t) => {
    assert.ok(t.includes(from), `control setup: legs.md holds ${from}`)
    return t.replace(from, to)
  }
  // The retry sentence moved after the set-aside's.
  const retryLast = (t) => {
    const s = t.match(/A `claude-in-chrome` call whose result[^\n]*?\(Chorus ADR 0088 § Amended 2026-12-06\)\. /)?.[0]
    assert.ok(s, 'control setup: the retry sentence')
    return t.replace(s, '').replace('and the chain goes on. ', `and the chain goes on. ${s}`)
  }
  const rows = [
    ['c1', 'no retry', swap(RETRY, 'A `claude-in-chrome` call that does not connect is a miss')],
    ['c1', 'the retry after the set-aside', retryLast],
    ['c2', "the Stage's line dropped", swap(REASON, 'The reason stays the fixed one')],
    ['c2', 'a generic reason', swap('(`leg.py set-aside', 'with no connected browser (`leg.py set-aside')],
    ['c3', 'an optional declaration', swap('with ``- **MCP:** required `mcp__claude-in-chrome__*` ``',
      'with ``- **MCP:** optional `mcp__claude-in-chrome__*` ``')],
    ['c3', 'a bare word that declares', swap(', or a bare `claude-in-chrome` word with no `mcp__` token declares nothing', ' declares nothing')],
    ['c4', 'the browser extension as checked at schedule', swap('launch or the browser extension. So', 'launch. So')],
  ]
  for (const [rule, why, mutate] of rows) {
    const { fails, details } = check(mutate(LEGS))
    assert.deepEqual(fails, [rule], `${why}: ${details.join('\n')}`)
  }
})
