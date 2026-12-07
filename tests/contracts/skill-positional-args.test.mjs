// No SKILL.md body may hold a positional parameter: a dollar sign followed by a digit, braced or not.
// When a skill is invoked with arguments, Claude Code substitutes them (whitespace-split, 0-based) into
// every `$0`, `$1`, … across the whole SKILL.md body — shell and awk variables, prose and code fences
// alike — so `print $2` in a snippet renders as an argument word and the model runs a corrupted command
// (2026-09-25, `/thread:close <sentence>`). `make test` extracts snippets from the source files, where
// nothing is substituted, so only this contract sees it. The fix is structural: logic that needs `$N` lives
// in a script under skills/**/scripts/ and the SKILL.md calls it (p5-2); prose writes "30 USD", not a
// dollar-digit amount. Whole body, not code fences only, because the substitution is whole-body too.
// Probed on CLI 2.1.283 (2026-09-26, `/argprobe alpha beta gamma`): `$0` `$1` `$2` → the words, `$$1` →
// `$beta`, `\$1` → `$1` (the escape is eaten), `${1}` untouched, `$30` untouched (index 30, out of range).
// The braced form and the escape are banned anyway: neither behaviour is documented, and a script never
// needs them in a SKILL.md.
//
// The second rule (p63-4): no `for` loop in any skill file iterates a bare unquoted variable. The Bash tool's shell on
// macOS is zsh, which never word-splits a parameter expansion, so a loop whose list is `$VAR` (or `${VAR}`) holding
// "a b c" runs its body once with all three words; the safe forms are quoted words, an array (`"${arr[@]}"`), a
// `while IFS= read -r` over a file, or zsh's own `${=VAR}` where the text names zsh. Whole body, fences and prose
// alike, as an agent copies either. It reads files, and spawns bash and zsh once each to show the premise.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { skillCount } from '../lib/contract-text.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
  .sort()

const POSITIONAL = /\$\{?[0-9]/g

// findViolations <text> → ['<line>:<col> <line text>', …]; shared by the real scan and the control case.
function findViolations(text) {
  const out = []
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(POSITIONAL)) out.push(`${i + 1}:${m.index + 1} ${line.trim().slice(0, 120)}`)
  })
  return out
}

const skills = walk('skills').filter((p) => path.basename(p) === 'SKILL.md')

test('the scan finds the skills', () => {
  assert.equal(skills.length, skillCount(), `expected every skill's SKILL.md, found ${skills.length}`)
})

test('control: the matcher catches shell, awk, braced and prose positionals, and passes the rest', () => {
  const bad = [
    'thr() { awk \'{ print $2 }\' "$1"; }',
    'awk \'NR==1 && $0!="---"{exit}\'',
    'echo "${1}"',
    'needs ~$30 of credits',
  ]
  for (const l of bad) assert.equal(findViolations(l).length > 0, true, `missed: ${l}`)
  const good = [
    'hs="${CLAUDE_PLUGIN_ROOT}/skills/close/scripts/handoff-scan.sh"',
    'slug="${slug:-}" bash "$hs"',
    'awk \'{ print $NF }\'; echo "$@ $# $? $$ $!"',
    'needs 30 USD of credits',
  ]
  for (const l of good) assert.deepEqual(findViolations(l), [], `false positive: ${l}`)
})

for (const p of skills) {
  test(`${p} holds no positional $N (Claude Code substitutes skill arguments into them)`, () => {
    const v = findViolations(fs.readFileSync(path.join(root, p), 'utf8'))
    assert.deepEqual(v, [], `${p}: move the logic into a script under skills/**/scripts/ and call it; ` +
      `in prose write the amount without a dollar-digit pair.\n  ${v.join('\n  ')}`)
  })
}

// ---- The zsh loop rule (p63-4) ---------------------------------------------------------------------------------
const FOR = /(?:^|[^A-Za-z0-9_-])for\s+[A-Za-z_][A-Za-z0-9_]*\s+in\s+/g
const BARE = /^\$(?:[A-Za-z_][A-Za-z0-9_]*|\{[A-Za-z_][A-Za-z0-9_]*\})$/
const ZSH_SPLIT = /^\$\{=[A-Za-z_][A-Za-z0-9_]*\}$/

// The shell words of a loop's list, from `s` up to an unquoted `;`, `&`, `|`, `)`, a backtick or the end: quotes,
// `$(…)` and `${…}` nest, so a space or `;` inside them never ends a word.
function listWords(s) {
  const words = []
  const stack = []
  let w = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    const top = stack[stack.length - 1]
    if (top === "'") { if (c === "'") stack.pop(); w += c; continue }
    if (c === '\\') { w += c + (s[i + 1] ?? ''); i++; continue }
    if (c === '$' && (s[i + 1] === '(' || s[i + 1] === '{') && top !== "'") {
      stack.push(s[i + 1] === '(' ? ')' : '}'); w += c + s[i + 1]; i++; continue
    }
    if (top === '"') { if (c === '"') stack.pop(); w += c; continue }
    if (top) {
      if (c === top) stack.pop()
      else if (c === "'" || c === '"') stack.push(c)
      w += c
      continue
    }
    if (c === "'" || c === '"') { stack.push(c); w += c; continue }
    if (/\s/.test(c)) { if (w) words.push(w); w = ''; continue }
    if (/[;&|)`]/.test(c)) break
    w += c
  }
  if (w) words.push(w)
  return words
}

// Every `for NAME in LIST` in `text`: { line (1-based), text, bad: the words zsh would not split as meant }.
function loops(text) {
  const lines = text.split('\n')
  const out = []
  lines.forEach((line, i) => {
    for (const m of line.matchAll(FOR)) {
      const words = listWords(line.slice(m.index + m[0].length))
      const zshNamed = lines.slice(Math.max(0, i - 2), i + 1).some((l) => /zsh/i.test(l))
      const bad = words.filter((w) => BARE.test(w) || (ZSH_SPLIT.test(w) && !zshNamed))
      out.push({ line: i + 1, text: line.trim().slice(0, 120), bad })
    }
  })
  return out
}

// loopViolations <text> → ['<line> <word>: <line text>', …]; shared by the real scan and the control case.
const loopViolations = (text) => loops(text).flatMap((l) => l.bad.map((w) => `${l.line} ${w}: ${l.text}`))

test('control: the loop matcher flags a bare unquoted variable list, and passes the safe forms', () => {
  const bad = [
    'for d in $DIRS; do ls "$d"; done',
    'for n in ${NOTES}; do echo "$n"; done',
    'hits=$(for v in $vars; do printenv "$v"; done)',
    'for x in "$a" $b; do :; done',
    'for f in $one $two; do :; done',
    'for d in ${=DIRS}; do :; done',
  ]
  for (const l of bad) assert.ok(loopViolations(l).length > 0, `missed: ${l}`)
  assert.equal(loopViolations('for f in $one $two; do :; done').length, 2, 'each unquoted variable is named')
  const good = [
    'for f in "$db" "$pb"; do [ -f "$f" ] || { echo "pushed-base: $f not found: is CLAUDE_PLUGIN_ROOT set?" >&2; exit 2; }; done',
    "hits=$(for v in $(git rev-parse --local-env-vars); do printenv \"$v\" >/dev/null && printf '%s ' \"$v\"; done)",
    '`for f in "$S"/slices/*.json; do n=$(basename "$f"); done`',
    'for n in "${notes[@]}"; do echo "$n"; done',
    'for n in ${notes[@]+"${notes[@]}"}; do :; done',
    'while IFS= read -r n; do echo "$n"; done < "$S/notes.txt"',
    'for d in ${=DIRS}; do :; done  # zsh only',
    'for a in "$@"; do :; done',
    "for x in $(echo 'a; b' \"c d\"); do :; done",
    '| `for f in "$x"` | a table row |',
    "- A pickup's gate question follows the round's pickup rule: put for one in step 1.2's `needed[]`",
  ]
  for (const l of good) assert.deepEqual(loopViolations(l), [], `false positive: ${l}`)
  assert.deepEqual(loopViolations('# zsh splits only with ${=}\n\nfor d in ${=DIRS}; do :; done'), [], 'zsh named two lines before')
})

const skillTexts = walk('skills').filter((p) => p.endsWith('.md'))

test('no skill file loops over a bare unquoted variable (zsh runs it once)', () => {
  assert.ok(skillTexts.includes('skills/_shared/execution-fit.md'), 'the scan reaches skills/_shared')
  const text = (p) => fs.readFileSync(path.join(root, p), 'utf8')
  assert.ok(loops(text('skills/execute/SKILL.md')).length > 0, 'the scan finds execute\'s git-env loop')
  const v = skillTexts.flatMap((p) => loopViolations(text(p)).map((x) => `${p}:${x}`))
  assert.deepEqual(v, [], 'quote each word, loop over an array ("${arr[@]}") or `while IFS= read -r` a file:\n  ' + v.join('\n  '))
})

// The premise, run: zsh never splits an unquoted variable in a loop's list, bash does; the safe forms run per item in
// both. One spawn per shell.
const PREMISE = [
  'V="a b c"',
  'n=0; for x in $V; do n=$((n+1)); done; echo "bare=$n"',
  'arr=(a b c); n=0; for x in "${arr[@]}"; do n=$((n+1)); done; echo "array=$n"',
  'n=0; while IFS= read -r x; do n=$((n+1)); done <<EOF',
  'a', 'b', 'c', 'EOF',
  'echo "read=$n"',
].join('\n') + '\n'
test('the premise: a loop over an unquoted variable runs once in zsh and per word in bash; the safe forms run per item in both', (t) => {
  const run = (sh, args) => spawnSync(sh, [...args, '-c', PREMISE], { encoding: 'utf8', timeout: 30000 })
  const b = run('bash', [])
  assert.equal(b.status, 0, b.stderr)
  assert.equal(b.stdout, 'bare=3\narray=3\nread=3\n')
  const z = run('zsh', ['-f'])
  if (z.error?.code === 'ENOENT') {
    assert.notEqual(os.platform(), 'darwin', 'zsh is missing on macOS, where it is the Bash tool\'s shell')
    t.skip(`zsh not installed on this ${os.platform()} runner`)
    return
  }
  assert.equal(z.status, 0, z.stderr)
  assert.equal(z.stdout, 'bare=1\narray=3\nread=3\n')
})
