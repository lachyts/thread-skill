// Schedule writes serial rollouts (ADR 0040, p24-2): the prose and templates around serial-chains.py and the
// serial check (their behaviour is pinned by tests/serial-chains.test.sh and tests/unfinished-rollout.test.sh S1-S12).
// Thirteen rules, one pure function, check(files), over { relPath: text }:
//   t1  the templates: the parallel template says `shape: parallel`; the serial one says `shape: serial`,
//       `protocol_version: 5`, `incomplete: true` and `surfaces:` + `{{SURFACES}}`, holds none of the parallel
//       engine's keys (the completion verifier's three commented lines aside, ADR 0055, which it must hold), and its
//       `## Queue` holds `{{CHAIN_TABLE}}`, whose SKILL bullet names the four-column header,
//       a Task cell with step 6's `<short-alias>` (never the launch alias) and the Leg boundary
//       (schedule-queue.test.mjs and execution-fit-shapes.test.mjs keep the retired words out of it, as of every
//       schedule file);
//   t2  schedule's `## Serial path` comes after step 8 and holds no `###` heading (so step 8's section and the
//       contract helpers' section() read as before), and no product file still holds p24-1's interim stop;
//   t3  the Serial path's steps name serial-chains.py, the serial check with `--surface` and `--checkout`, ruling (c)'s
//       session lane, one note per chain from serial-rollout-template.md, rollout-settings.py with its one-checkout
//       `--repo` rule, the stamps S6 never writes, a report member's `**Read before deciding:**` line (p70-4), the
//       stamp it removes last, no execute handoff, S7's `stamp-start`
//       on a standalone run on the Chorus Stage and no stamp off it (P44-4, ADR 0076 d4), and body-read surfaces only
//       for members that declare none; the completion verifier (ADR 0055):
//       S4 stores it only for exactly one `checkouts` entry that is a git toplevel, by its `git -C <entry> rev-parse
//       --show-toplevel` (ADR 0067 d4: a chain's checkouts, never one `repo:` token, since a claim is a file), S5
//       stamps it and checks the note with `verify-timeout`, and Scope and the Don'ts' no-git line name S4's probe
//       (Scope S5's check too); S5 makes each note's Chain copies (ADR 0067 d2) with `leg.py copies`, for every note
//       unconditionally (ADR 0075 d4), a failure keeping `incomplete: true`, and Scope and the no-git line name its
//       git calls; and the Don'ts let S6's last write remove `incomplete: true` beside step 7's, a stamp left on a serial note ending only by `status: dropped`;
//   t4  § 0's first check span is the parallel one, with `--shape parallel` and `--regenerate`, and a supersede
//       never crosses shapes; § 0, S3 and ADR 0040 say a clone root never overlaps an in-place chain (ADR 0042);
//   t5  execute § 2's shape line, orient § 6's § 0 stop naming a live serial chain on the repo and its
//       `status: dropped` remedy, orient § 7's one note per chain, orient § 9's no-handoff sentence for a serial
//       note with its Stage and off-the-Stage branches, and the vault grammar's serial Writers clause (P44-4);
//   t6  CONTEXT.md's **Rollout**, **Shape**, **Serial rollout**, **Unfinished rollout**, **Surface** (the keyed
//       `repo:<toplevel>//<path in it>` token and a bare one covering its checkout, ADR 0067 d4; a `## Launch` path at
//       `/` or the home directory never claimed; a vault claim narrowed to its first project's place, ADR 0059) and
//       **Incomplete rollout** entries (a serial note's stamp ends only by `status: dropped`);
//   t7  § 0's mixed-set sentence gives the serial-shaped members their follow-up line;
//   t8  S3 checks every chain, stops the whole run before any write on any refusal, and reports every refusal
//       together;
//   t9  the schedule description names the parallel refusal and the serial notes;
//   t10 status (§ 1's **Incomplete** and § 4's item 5) and repair (its `incomplete` stop) give a `shape: serial`
//       note's incomplete stamp its own remedy, `status: dropped`, since `--regenerate` never ends it;
//   t11 the sign-ins (ADR 0074 d2): S3.7 sits between S3.5 and S4 and reads each member's `mcp` (`required_mcp`),
//       checks on the fresh shell's account (this session's tools only when its MCP config matches, else `claude mcp
//       list`, also when ToolSearch loads no tool), raises one `hands_steps` list and its question (the gate's cite),
//       never checks a `cx-*` launch or the browser extension (p72-9: no pair, under every caller), and leaves out with `--signed-out` keyed by alias or `claude` plus folder, each
//       row in `leftOut` with its line (only `✓ Connected` reads signed in), legs.md § Preflight its backstop; S2
//       names `mcp` and `leftOut` and carries every `--signed-out`, but a `--surface` or `--dep` only while its member
//       is in `--tasks`; S4 reads its chain-level values from the last S2 JSON and asks nothing again; S7's Sign-ins line;
//       Scope; orient § 7; orient-all § 6's **Sign-ins first** before batch 1 and answer 15's flags; the Backlog
//       orient's item 23, B5 and B9 (its list over signed-out pairs alone); and legs.md § Preflight names itself the
//       backstop;
//   t12 an unsigned gate holds its row (p56-3, ADR 0034): S2's `--unsigned` flag and its carry while its member is in
//       `--tasks`; S2.5 between S2 and S3 (every row of the first S2 JSON's `leftOut` but one already recorded, the
//       sign-off on a standalone run only with the gate's cite and no recommendation, its bullet written at once and
//       verbatim, a `pending: true` row's bullet removed by hand, only that one, an emptied section with it, a removal
//       signing nothing); S3.5's `--unsigned` per `declared[]` entry (p79-1), each `'` escaped there and in S4;
//       S4's paragraph worded by act, its sign-offs written at once, spend never held, a test Login
//       recorded, no chain when every row leaves, nothing asked under the parents; S3.7, S6, S7 and § Scope naming
//       S2.5's writes; § 3.6's record sentence worded by act; legs.md's declaration in a bullet's words; the Serial
//       regression bullet; ADR 0034's dated line; and the callers (Backlog item 23 and § B9, orient-all answer 15,
//       orient § 7, repair's gate bullet).
//   t13 a hands-on step holds its row (p67-2, ADR 0034): S2's `--hands-on` flag and its carry; S2.5's **A hands-on
//       step** paragraph names `gated_inputs.py hands-on`, the flag, `done[]`, a line written at once and no question,
//       and reads no `settled`; ADR 0034's dated line and its amendment, whose Decided for him lines keep the widened
//       rule, the split at orient, the new chain for want of a row-append verb, the turns by rank and no grading while
//       held.
// Each rule has a mutation control that must fail with exactly that rule. Phrase checks run on collapsed text.
// __pycache__, .DS_Store and any file holding a NUL byte are skipped. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { collapse, root, section, slice } from '../lib/contract-text.mjs'

const SCHEDULE = 'skills/schedule/SKILL.md'
const ADR40 = 'docs/adr/0040-a-rollout-is-parallel-or-serial.md'
const TEMPLATE = 'skills/schedule/rollout-template.md'
const SERIAL = 'skills/schedule/serial-rollout-template.md'
const EXECUTE = 'skills/execute/SKILL.md'
const ORIENT = 'skills/orient/SKILL.md'
const GRAMMAR = 'skills/_shared/vault-grammar.md'
const CONTEXT = 'CONTEXT.md'
const STATUS = 'skills/status/SKILL.md'
const REPAIR = 'skills/repair/SKILL.md'
const ORIENT_ALL = 'skills/orient-all/SKILL.md'
const BACKLOG = 'skills/orient/backlog.md'
const LEGS = 'skills/execute/legs.md'
const ADR34 = 'docs/adr/0034-a-gate-never-holds-an-unattended-rollout.md'
const INTERIM = 'no serial writer yet'

const SKILL_TESTS = /^skills\/[^/]+\/tests\//
const isProduct = (rel) => (rel.startsWith('skills/') && !SKILL_TESTS.test(rel)) || rel.startsWith('hooks/') ||
  rel === 'README.md' || rel === CONTEXT

// Every product text file, as { relPath: text }.
function readTree() {
  const files = {}
  const add = (rel) => {
    const buf = fs.readFileSync(path.join(root, rel))
    if (!buf.includes(0)) files[rel] = buf.toString('utf8')
  }
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (e.name === '__pycache__' || e.name === '.DS_Store') continue
      const rel = `${dir}/${e.name}`
      if (e.isDirectory()) walk(rel)
      else if (e.isFile() && isProduct(rel)) add(rel)
    }
  }
  for (const d of ['skills', 'hooks']) walk(d)
  for (const f of ['README.md', CONTEXT, ADR40, ADR34]) add(f)
  return files
}

const C = (s) => (s == null ? '' : collapse(s))
const frontmatter = (text) => (text ?? '').match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
const sentences = (text) => C(text).split(/(?<=[.!?])\s+/)
// The blank-line paragraph of `text` that starts with `label`, collapsed; '' when absent.
const para = (text, label) => C((text ?? '').split(/\n\s*\n/).find((p) => p.trimStart().startsWith(label)) ?? '')
// A CONTEXT.md entry: its `- **<name>**` line up to the next top-level entry.
const entry = (text, name) => C(slice(text, new RegExp(`^- \\*\\*${name}\\*\\* — `), /^- \*\*/))
const spans = (text) => [...(text ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1])

function check(files) {
  const fails = new Set()
  const details = []
  const flag = (rule, why) => { fails.add(rule); details.push(`${rule}: ${why}`) }
  const need = (rule, name, text, patterns) => {
    for (const p of patterns) {
      const ok = typeof p === 'string' ? (text ?? '').includes(p) : p.test(text ?? '')
      if (!ok) flag(rule, `${name} does not contain ${p}`)
    }
  }
  const schedule = files[SCHEDULE] ?? ''
  const serialPath = slice(schedule, /^## Serial path$/, /^## (?!Serial path$)/) ?? ''
  const sp = C(serialPath)

  // ---- t1: the templates ----
  if (!/^shape: parallel\b/m.test(frontmatter(files[TEMPLATE]))) flag('t1', `${TEMPLATE} frontmatter has no shape: parallel`)
  const sfm = frontmatter(files[SERIAL])
  for (const re of [/^shape: serial$/m, /^protocol_version: 5$/m, /^incomplete: true\b/m, /^surfaces:\n\{\{SURFACES\}\}$/m]) {
    if (!re.test(sfm)) flag('t1', `${SERIAL} frontmatter does not match ${re}`)
  }
  // The completion verifier's own lines (ADR 0055) are a serial chain's too: stripped first, then every parallel key banned.
  const serialKeys = (files[SERIAL] ?? '').replace(/completion[_ ]verifier/gi, '')
  for (const k of ['Project root:', 'verifier', 'parallel_ceiling', 'max_', 'plan_approval', 'start:']) {
    if (serialKeys.includes(k)) flag('t1', `${SERIAL} holds ${k}`)
  }
  for (const re of [/^# completion_verifier: .*ADR 0055/m, /^# env_bootstrap: /m, /^# completion_timeout: .*ADR 0052/m,
    /^# release: .*ADR 0089/m, /^# release_timeout: .*1 to 6000/m]) {
    if (!re.test(sfm)) flag('t1', `${SERIAL} frontmatter does not match ${re}`)
  }
  if (!(section(files[SERIAL], /^## Queue$/) ?? '').includes('{{CHAIN_TABLE}}')) flag('t1', `${SERIAL} ## Queue has no {{CHAIN_TABLE}}`)
  const chainBullet = schedule.split('\n').find((l) => l.startsWith('- `{{CHAIN_TABLE}}` — ')) ?? ''
  need('t1', `${SCHEDULE} {{CHAIN_TABLE}} bullet`, chainBullet, ['`| # | Task | Launch | Surfaces |`', 'Leg boundary',
    '`| <n> | [[<full-slug>\\|<short-alias>]] | <launch> | <tokens> |`'])

  // ---- t2: where the Serial path sits, and no interim stop left ----
  const lines = schedule.split('\n')
  const s8At = lines.findIndex((l) => /^### 8\. /.test(l))
  const spAt = lines.indexOf('## Serial path')
  if (s8At < 0 || spAt < s8At) flag('t2', `${SCHEDULE} has no ## Serial path after ### 8.`)
  if (serialPath.split('\n').some((l) => /^###\s/.test(l))) flag('t2', `${SCHEDULE} ## Serial path holds a ### heading`)
  for (const [rel, text] of Object.entries(files)) if (isProduct(rel) && text.includes(INTERIM)) flag('t2', `${rel} still holds ${INTERIM}`)

  // ---- t3: the Serial path's steps ----
  need('t3', `${SCHEDULE} § Serial path`, sp, [
    'serial-chains.py plan', "ruling (c)'s session lane", 'one **serial rollout** note per chain',
    '`${CLAUDE_PLUGIN_ROOT}/skills/schedule/serial-rollout-template.md`',
    'skills/_shared/scripts/rollout-settings.py`, with `--repo <entry>` exactly when the chain\'s `checkouts` hold one entry',
  ])
  const s2 = para(serialPath, '**S2. Plan.**')
  if (!sentences(s2).some((x) => x.includes('`--surface <slug>=<path>`') && x.includes('only for a member with no declared `surfaces:`'))) {
    flag('t3', 'S2 does not limit a body-read --surface to members that declare no surfaces:')
  }
  const s3 = para(serialPath, '**S3. Live chains.**')
  if (!spans(s3).some((x) => x.includes('unfinished-rollout.py check --shape serial') && x.includes('--surface') &&
      x.includes('--checkout'))) {
    flag('t3', 'S3 does not run unfinished-rollout.py check --shape serial --surface --checkout')
  }
  const s6 = para(serialPath, '**S6. Stamp.**')
  need('t3', 'S6', s6, ['no `scope:`, `plan_approval:`, `rung:` or `solo:`', 'never a derived or added `surfaces:`',
    // p70-4: a report member is marked from its goal, never a path
    '`**Read before deciding:** <the decision>`', 'judged from the goal, never from a path or a `scope:`'])
  if (!sentences(s6).some((x) => /\bremove\b/i.test(x) && x.includes('`incomplete: true`') && x.includes('last write'))) {
    flag('t3', 'S6 does not remove incomplete: true as its last write')
  }
  need('t3', 'S7', para(serialPath, '**S7. Summary.**'), ['no execute handoff, no `start: unattended` (off the Stage nothing lists it)',
    // P44-4 (ADR 0076 d4): S7 lists each note on the Chorus Stage, on a standalone run; off the Stage it stamps none.
    'On a standalone run on the Chorus Stage (Chorus\'s `list_sessions` answers ToolSearch), after S6\'s last write, run `python3 <snapshot>/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout <note>` per note',
    '"listed on the Waiting list: the Stage opens Leg 1 when there is room',
    'Off the Stage no note is stamped, and Leg 1\'s paste line is its one start path',
    'Under orient, orient-all and the Backlog orient, S7 writes nothing: the parent lists the note'])
  // The completion verifier (ADR 0055): S4's stamping rule and probe, S5's stamp and check, Scope and the no-git line.
  need('t3', 'S4', para(serialPath, '**S4. '), ["when the chain's `checkouts` (S2's JSON) hold exactly one entry and that entry is a git toplevel",
    '`git -C <entry> rev-parse --show-toplevel` prints the entry itself',
    'or one that is not a git toplevel stores nothing',
    // ADR 0089 d1: the release command by the same rule, so a chain over two checkouts releases nothing
    "the same one checkout's `Release:` line (step 2.5's, its contract printed with it) is stored for S5 the same way"])
  const s5 = C(slice(serialPath, /^\*\*S5\. /, /^\*\*S6\. /))
  need('t3', 'S5', s5, ['- The `# completion_verifier:` line — when S4 stored', '- The `# env_bootstrap:` line',
    "- The `# release:` line — when S4 stored the chain checkout's `Release:`", 'a note it stamped `completion_verifier:` or `release:` on gets',
    '`python3 <snapshot>/skills/execute/scripts/reconcile-rollout.py verify-timeout --rollout <the note>`',
    'Any non-zero exit stops the run with its stderr, and the note keeps `incomplete: true`',
    // ADR 0067 d2: the Chain copies, made at S5 after the adopt; a failure keeps the note incomplete.
    '`python3 <snapshot>/skills/execute/scripts/leg.py copies --rollout <the note>`',
    // ADR 0075 d4: no serial chain works in place, so S5 makes them for every note, a vault-only one's `[]` too.
    'It runs for every note written, unconditionally (ADR 0075 d4: no serial chain works in place), so a vault-only chain\'s note gets `chain_copies: []`',
    'Its non-zero exit stops the run with its stderr, and the note keeps `incomplete: true`'])
  const scope = C(section(schedule, /^## Scope$/) ?? '')
  need('t3', `${SCHEDULE} § Scope`, scope, ["a read-only `git -C <entry> rev-parse --show-toplevel` and a read of that checkout's `CLAUDE.md`",
    'its S5 runs `reconcile-rollout.py verify-timeout` on a note it stamped `completion_verifier:` or `release:` on',
    "S5's `leg.py copies` writes each chain's Chain copies (ADR 0067 d2): per checkout the chain writes, one `git worktree add`"])
  const noGit = schedule.split('\n').find((l) => l.startsWith("- Don't run `git` operations")) ?? ''
  need('t3', `${SCHEDULE} Don't on git`, C(noGit), ["§ Serial path S4's `git -C <entry> rev-parse --show-toplevel`, read-only (listed under Scope)",
    "§ Serial path S5's `leg.py copies`"])
  const dont = schedule.split('\n').find((l) => l.startsWith('- Never remove `incomplete: true`')) ?? ''
  need('t3', `${SCHEDULE} Don't on incomplete: true`, C(dont), ["except as step 7's (or § Serial path S6's) last write",
    'and one on a serial note, which a supersede never takes, ends only by `status: dropped`'])

  // ---- t4: § 0's parallel check, and no supersede across shapes ----
  const s0 = C(section(schedule, /^### 0\./))
  const first = spans(s0).find((x) => x.includes('unfinished-rollout.py check')) ?? ''
  if (!first.includes('--shape parallel') || !first.includes('--regenerate')) flag('t4', `§ 0's first check span is not the parallel one: ${first}`)
  if (!s0.includes('a supersede never crosses shapes')) flag('t4', '§ 0 does not say a supersede never crosses shapes')
  // ADR 0042: a clone root never overlaps an in-place chain. Said on purpose in § 0, S3 and ADR 0040's bullet, so the
  // guard is not silently vacuous for clone roots; it still fires for repo:<clone> and a pre-P26 root.
  need('t4', '§ 0 overlap prose', s0, ['A clone root never overlaps a chain on the in-place checkout, so the two coexist as peers (ADR 0042, intended)',
    'the refusal still fires for a chain that claims `repo:<clone>`, and for a rollout rooted in place before ADR 0042'])
  need('t4', 'S3 overlap prose', C(para(serialPath, '**S3. Live chains.**')), ['never overlaps a parallel rollout rooted in its rollout clone',
    'a chain that claims `repo:<clone>`, or a parallel rollout rooted in place before ADR 0042, still refuses'])
  need('t4', 'ADR 0040 cross-shape bullet', C(files[ADR40] ?? ''), ['Amended by ADR 0042', 'the two coexist as peers by design',
    'the refusal still fires for a chain that claims `repo:<clone>`'])

  // ---- t5: execute, orient and the vault grammar ----
  need('t5', `${EXECUTE} § 2`, section(files[EXECUTE], /^### 2\. /) ?? '', [
    'Then the shape (`shape:`; no key reads as parallel): `shape: serial` → run `${CLAUDE_PLUGIN_ROOT}/skills/execute/legs.md` instead of §§ 2.5–8, and write nothing here.',
  ])
  const stop = C(slice(files[ORIENT], /^ {2}- \*\*Schedule stopped at § 0\*\*/, /^ {2}- \*\*Uncommitted grill docs\.\*\*/))
  need('t5', `${ORIENT} § 6's § 0 stop`, stop, ['or a live serial chain working the repo in place, where this run would share its index and HEAD (ADR 0042)',
    '`status: dropped` on a never-started serial chain\'s note', 'or run that chain'])
  need('t5', `${ORIENT} § 7`, C(section(files[ORIENT], /^### 7\./)), ['one serial rollout note per chain'])
  need('t5', `${ORIENT} § 9`, C(section(files[ORIENT], /^### 9\./)), [
    'One handoff per parallel note written; a serial note (`shape: serial`) gets no handoff: name it, its chain and each row\'s launch, then list it or print its start line (ADR 0076 d4)', 'On the Chorus Stage (Chorus\'s `list_sessions` answers ToolSearch), list it: run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout <the note>`', '`Listed: [[<slug>]] waits on the Waiting list; the Stage opens Leg 1 when there is room (decided: you scheduled it to run; say "not yet" to take it off)`', 'Off the Stage, stamp nothing, and print Leg 1\'s start line (`leg.py status`\'s `restart.launch`) as its one start path',
  ])
  const writers = C(slice(files[GRAMMAR], /^- \*\*Writers\*\*/, /^- \*\*Readers\*\*/))
  need('t5', `${GRAMMAR} Writers`, writers, ['On a serial note (P44-4, ADR 0076 d4: the stamp is its chain\'s place on the Waiting list), the writers run only on the Chorus Stage',
    'Off the Stage nothing stamps a serial note'])

  // ---- t6: the glossary ----
  const ctx = files[CONTEXT] ?? ''
  need('t6', 'CONTEXT **Rollout**', entry(ctx, 'Rollout'), ['and none rooted in place in a checkout a live serial chain works', 'one chain per note'])
  need('t6', 'CONTEXT **Shape**', entry(ctx, 'Shape'), ['`shape:` key', 'reads as parallel', 'A supersede never crosses shapes'])
  need('t6', 'CONTEXT **Serial rollout**', entry(ctx, 'Serial rollout'), ['One chain per note', 'Leg boundary',
    'execute runs its Legs'])
  need('t6', 'CONTEXT **Unfinished rollout**', entry(ctx, 'Unfinished rollout'), ['both shapes meet in the same check'])
  need('t6', 'CONTEXT **Incomplete rollout**', entry(ctx, 'Incomplete rollout'), ['or S5 on § Serial path',
    "until step 7's last write (S6's) removes it",
    'the stamp on a serial note, which a supersede never takes, ends only by `status: dropped`'])
  need('t6', 'CONTEXT **Surface**', entry(ctx, 'Surface'), [
    '`repo:<absolute path>`', '`vault:<path>`', '`ext:<name>`', '`any`', '`repo:<toplevel>//<path in it>`',
    'a bare `repo:<toplevel>` covers every file under it',
    'declared or derived', 'Working roots', '_Avoid_: footprint, file-set',
    'A `## Launch` path that is `/` or the home directory is never claimed', "its first project's place",
  ])

  // ---- t7: the mixed set's follow-up line ----
  const mixed = sentences(section(schedule, /^### 0\./)).find((x) => x.startsWith('A mixed set is fine')) ?? ''
  if (!mixed.includes('`/thread:schedule --tasks <serial members>`')) flag('t7', `§ 0's mixed-set sentence has no follow-up line: ${mixed}`)

  // ---- t8: S3 checks every chain and stops on any refusal, reporting all of them ----
  need('t8', 'S3', s3, ['Every chain is checked', 'Any refusal', 'stops the whole run before anything is written',
    "every refusal's stderr goes in one report"])

  // ---- t9: the description ----
  const d = schedule.match(/^description: (.*)$/m)?.[1] ?? ''
  need('t9', `${SCHEDULE} description`, d, ['refuses a second unfinished parallel rollout', '`shape: serial` note per serial chain'])

  // ---- t10: status and repair on a serial note's incomplete stamp ----
  const serialRemedy = [/\bon a `shape: serial` note\b/i, '`status: dropped`', '`/thread:schedule --tasks <its tasks>`']
  need('t10', `${STATUS} § 1 **Incomplete**`, para(files[STATUS], '**Incomplete.**'),
    [...serialRemedy, '`--regenerate` never ends its stamp'])
  need('t10', `${STATUS} § 4 item 5`, C(slice(files[STATUS], /^5\. `incomplete` → /, /^6\. /)), serialRemedy)
  need('t10', `${REPAIR} incomplete stop`, C(slice(files[REPAIR], /^- `incomplete` → /, /^(?! {2})/)), serialRemedy)

  // ---- t11: the sign-ins (ADR 0074 d2): schedule S3.7, its readers, its callers and its backstop ----
  const iS35 = serialPath.indexOf('**S3.5. Pre-flight.**')
  const iS37 = serialPath.indexOf('**S3.7. Sign-ins.**')
  const iS4 = serialPath.indexOf('**S4. Gates.**')
  if (iS35 < 0 || iS37 < 0 || iS4 < 0 || !(iS35 < iS37 && iS37 < iS4)) flag('t11', `S3.7 is not between S3.5 and S4 (${iS35}, ${iS37}, ${iS4})`)
  need('t11', 'S3.7', C(slice(serialPath, /^\*\*S3\.7\. /, /^\*\*S4\. /)), ['ADR 0074 d2', '`required_mcp`', '`hands_steps`',
    '`claude mcp list`', 'env -u CLAUDECODE -u CLAUDE_ACCOUNT_PINNED', '--strict-mcp-config', 'loads no tool',
    '--signed-out <namespace>@<alias>', '<namespace>@claude:<folder>', '`cx-*`', 'not checked: Codex launch', '`leftOut`',
    '`sign in to <server>, then /thread:orient --steer`', '`skills/execute/legs.md` § Preflight', 'Chain copy', 'nothing is written',
    '_shared/asking.md', 'only `✓ Connected` reads signed in',
    'A namespace whose server is `claude-in-chrome` (the browser extension, which `claude mcp list` never names) gives no pair either, whatever its launch: it is not checked, never goes as `--signed-out`, and S7 names it `not checked: browser extension`',
    'Under all three a `cx-*` launch and the browser extension are no pair, so neither ever goes as `--signed-out`.'])
  need('t11', 'S2', s2, ['`mcp`', '`leftOut`', 'every `--signed-out` an earlier run passed',
    'whose member (the dependant, for `--dep`) is still in `--tasks`'])
  need('t11', 'S4', para(serialPath, '**S4. '), ['from the last S2 JSON', 'asks nothing again'])
  need('t11', 'S7', para(serialPath, '**S7. Summary.**'), ['Sign-ins', '`leftOut`', 'not checked: Codex launch',
    'not named signed in by the orient-all pass'])
  need('t11', `${SCHEDULE} § Scope`, scope, ['`claude mcp list`'])
  need('t11', `${ORIENT} § 7`, C(section(files[ORIENT], /^### 7\./)), ['S3.7', '`hands_steps`'])
  const oa6 = section(files[ORIENT_ALL], /^### 6\. /) ?? ''
  need('t11', `${ORIENT_ALL} § 6`, C(oa6), ['**Sign-ins first (ADR 0074 d2).**', 'Before batch 1', 'no route to the question tool',
    '; signed in <'])
  need('t11', `${ORIENT_ALL} answer 15`, C(slice(oa6, /^ {3}15\. /, /^ {3}16\. /)), ['--signed-out'])
  need('t11', `${BACKLOG} item 23`, C(slice(section(files[BACKLOG], /^## B6\. /), /^23\. /, null)), ['S3.7', '`signIns`', '--signed-out'])
  need('t11', `${BACKLOG} § B5`, C(section(files[BACKLOG], /^## B5\. /)), ['`signIns`'])
  need('t11', `${BACKLOG} § B9`, C(section(files[BACKLOG], /^## B9\. /)), ['`hands_steps`', '`signIns`', 'a pair that reads signed out',
    'a pair whose check could not run is in neither'])
  need('t11', `${LEGS} § Preflight`, C(section(files[LEGS], /^## Preflight$/)), ['backstop', 'S3.7', '`required_mcp`', 'Chain copy',
    'Login', '`cx-*`'])

  // ---- t12: an unsigned gate holds its row (p56-3, ADR 0034) ----
  need('t12', 'S2', s2, ['[--unsigned <slug>=<gate>]…', 'and each earlier `--unsigned` or `--hands-on` whose member is still in `--tasks`'])
  const iS2 = serialPath.indexOf('**S2. Plan.**')
  const iS25 = serialPath.indexOf('**S2.5. Held rows.**')
  const iS3 = serialPath.indexOf('**S3. Live chains.**')
  if (iS2 < 0 || iS25 < 0 || iS3 < 0 || !(iS2 < iS25 && iS25 < iS3)) flag('t12', `S2.5 is not between S2 and S3 (${iS2}, ${iS25}, ${iS3})`)
  need('t12', 'S2.5', para(serialPath, '**S2.5. Held rows.**'), ['reads the first S2 JSON, before any flag is passed',
    'of every row that `leftOut` names, dependants included, except a direct row whose every `unsigned` and `handsOn` row reads `from: left-out`',
    'On a standalone run only', 'Owner *yours*', '_shared/asking.md', 'no recommendation', 'at once, before the S2 re-run',
    '`- <gate>[; <his Note>] (approved <YYYY-MM-DD>, asked ahead at schedule)`', '`<gate>` verbatim from the JSON',
    'reads `pending: true`, whatever its `from`', '`approve-gates` refuses a note that is not `gate-pending`',
    'Only that bullet goes, a pending spend bullet stays', 'an emptied `## Gated inputs (awaiting sign-off)` section is removed',
    'signs nothing', 'What S2.5 wrote stays when a later step stops the run', 'it puts no question'])
  need('t12', "S4's unsigned-gate paragraph", para(serialPath, '**An unsigned gate holds its row'), ['credential or irreversible',
    'unless a bullet of its own kind signs that same act', 'never waits for S6', 'is written at once',
    'before any re-run and whether its row stays or leaves', 'no declared test Login', "`--unsigned '<slug>=<kind>: <the act>'`",
    '`<slug>: unsigned gate: <gate>…`', 'no chain is written', 'Spend is never left out',
    'Where nothing is asked (orient § 7, orient-all § 6, the Backlog orient, the Stops pass), every such hit goes as `--unsigned`'])
  need('t12', "S4's unsigned-gate paragraph", para(serialPath, '**An unsigned gate holds its row'), ["each `'` inside the act written `'\\''`"])
  need('t12', 'S3.5', para(serialPath, '**S3.5. Pre-flight.**'), ["stays in S2's `--tasks`",
    "one `--unsigned '<slug>=<gate>'` per `declared[]` entry", "each `'` inside it is written `'\\''`", 'that line is written at once'])
  need('t12', "S3.7's leave-out paragraph", para(serialPath, 'Two kinds of pair go as'), [
    'a direct row whose every `unsigned` row reads `from: left-out` gets no new line', 'keeps a § 3.6 sign-off, whose bullet S4 wrote at once',
    'and what S2.5 wrote on his answers'])
  need('t12', 'S6', s6, ['when S2.5, S3.7 or S4 wrote one, on this run or an earlier one', 'written by S4 at once'])
  need('t12', 'S7', para(serialPath, '**S7. Summary.**'), ["S2.5's answers with his words",
    'each sign-off S2.5 or S4 wrote on a row that stayed out', 'any § 3.5 answer or named spend limit dropped unstamped'])
  need('t12', `${SCHEDULE} § Scope`, scope, ['S2.5 (p56-3)', 'before any note is written',
    'S4 writes each sign-off of its batch into `## Approved gates` at once'])
  const record = sentences(section(schedule, /^### 3\.6\. /)).find((x) => x.includes('`## Left out at schedule` gate line')) ?? ''
  need('t12', "§ 3.6's record sentence", record, ['is listed as signed ahead only when a bullet of its own kind signs that same act',
    'else it is an unsigned hit like any other'])
  if (record.includes('would have left it out')) flag('t12', "§ 3.6's record sentence infers a signing from the plan")
  need('t12', `${LEGS} **Gates, before any write.**`, para(files[LEGS], '**Gates, before any write.**'), [
    "a gate one of its bullets already signs is declared in that bullet's words"])
  need('t12', 'Serial regression', C(section(schedule, /^### Serial regression/) ?? ''), [
    '- A one-task cluster with an unsigned irreversible gate writes no chain', 'a second schedule run writes none either',
    'once the gate is signed in `## Approved gates`, the chain is written (p56-3)'])
  need('t12', 'ADR 0034', C(files[ADR34] ?? ''), ['(Amended 2026-11-25 by p56-3:', 'Spend is never held',
    'The wait notifies nobody (ADR 0075)'])
  need('t12', `${BACKLOG} item 23`, C(slice(section(files[BACKLOG], /^## B6\. /), /^23\. /, null)), ['S2.5 and S4 put no question either'])
  need('t12', `${BACKLOG} § B9`, C(section(files[BACKLOG], /^## B9\. /)), [
    'its own S2 leaves out again a row its record still holds for an unsigned gate'])
  need('t12', `${ORIENT_ALL} answer 15`, C(slice(section(files[ORIENT_ALL], /^### 6\. /) ?? '', /^ {3}15\. /, /^ {3}16\. /)), [
    'S2.5 and S4 put no question either'])
  need('t12', `${ORIENT} § 7`, C(section(files[ORIENT], /^### 7\./)), ["Schedule's S2.5 and S4 put no question here",
    'schedule leaves the row out of the chain with its line instead'])
  need('t12', `${REPAIR} gate bullet`, C(files[REPAIR]), ['schedule chains it again only once that gate is signed'])

  // ---- t13: a hands-on step holds its row (p67-2, ADR 0034) ----
  need('t13', 'S2', s2, ['[--hands-on <slug>=<step>]…'])
  const hands = para(serialPath, '**A hands-on step (p67-2')
  need('t13', "S2.5's **A hands-on step**", hands, [
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py hands-on <note>…` over S1\'s members',
    "`--hands-on '<slug>=<the step>'`", 'a hit whose act a `done[]` bullet names is dismissed as done',
    'is written at once', 'It puts no question, on any run'])
  if (!hands || hands.includes('settled')) flag('t13', "S2.5's **A hands-on step** is missing or reads `settled`")
  const adr34 = files[ADR34] ?? ''
  need('t13', 'ADR 0034', C(adr34), ['*(Amended 2026-12-16 by p67-2, § Amendment (2026-12-16, p67-2) below:'])
  const amend = section(adr34, /^## Amendment \(2026-12-16, p67-2: /) ?? ''
  need('t13', "ADR 0034's p67-2 Decided for him", C(slice(amend, /^Decided for him \(overturnable\):$/, null)), [
    'not only when the step is its first move', 'a split at orient', 'no row-append verb', 'by rank',
    'never graded while held'])

  return { fails: [...fails].sort(), details }
}

const real = readTree()

test('schedule writes serial rollouts: templates, the Serial path, § 0, execute, orient, the grammar and the glossary', () => {
  const { fails, details } = check(real)
  assert.deepEqual(fails, [], details.join('\n'))
})

test('the scan reads every file the rules need', () => {
  for (const f of [SCHEDULE, TEMPLATE, SERIAL, EXECUTE, ORIENT, GRAMMAR, CONTEXT, STATUS, REPAIR, ORIENT_ALL, BACKLOG, LEGS, ADR34, 'README.md']) {
    assert.ok(f in real, `${f} is not scanned`)
  }
})

// ---- controls: each mutates the real files in memory and must fail with exactly its rule ----------------

const only = (mut, rules, label) => {
  const { fails, details } = check({ ...real, ...mut })
  assert.deepEqual(fails, rules, `${label}\n${details.join('\n')}`)
}
const swap = (rel, from, to) => {
  assert.ok(real[rel]?.includes(from), `control setup: ${String(from).slice(0, 60)} not in ${rel}`)
  return { [rel]: real[rel].replace(from, to) }
}

test('control: a parallel template without shape: parallel fails t1', () => {
  only(swap(TEMPLATE, '\nshape: parallel', '\n# shape: parallel'), ['t1'], 'no parallel shape')
})

test('control: a serial template carrying a Project root or a ceiling fails t1', () => {
  only(swap(SERIAL, '\nshape: serial\n', '\nshape: serial\nparallel_ceiling: 4\n'), ['t1'], 'ceiling')
  only(swap(SERIAL, '{{THREAD_LINE}}', 'Project root: `~/x`\n{{THREAD_LINE}}'), ['t1'], 'project root')
})

test('control: a serial template whose Queue lost {{CHAIN_TABLE}} fails t1', () => {
  only(swap(SERIAL, '\n{{CHAIN_TABLE}}\n', '\nsee below\n'), ['t1'], 'no chain table')
})

test('control: a {{CHAIN_TABLE}} bullet without the Leg boundary fails t1', () => {
  only(swap(SCHEDULE, 'A launch change between two rows is a Leg boundary: a Leg works only rows of the launch it opened in.', ''),
    ['t1'], 'no boundary')
})

test('control: a {{CHAIN_TABLE}} Task cell with a bare alias fails t1', () => {
  only(swap(SCHEDULE, '[[<full-slug>\\|<short-alias>]] | <launch>', '[[<full-slug>\\|<alias>]] | <launch>'), ['t1'], 'alias')
})

test('control: a ### heading inside the Serial path fails t2', () => {
  only(swap(SCHEDULE, '**S3. Live chains.**', '### S3. Live chains\n\n**S3. Live chains.**'), ['t2'], 'heading')
})

test('control: the interim stop line back in a product file fails t2', () => {
  only({ [ORIENT]: `${real[ORIENT]}\nReport \`${INTERIM}: nothing stamped\`.\n` }, ['t2'], 'interim')
})

test('control: an S6 that stamps scope: fails t3', () => {
  only(swap(SCHEDULE, 'no `scope:`, `plan_approval:`, `rung:` or `solo:`', 'no `plan_approval:`, `rung:` or `solo:`'), ['t3'], 'S6 scope')
})

test('control: an S2 that adds body paths for a declared member fails t3', () => {
  only(swap(SCHEDULE, 'only for a member with no\ndeclared `surfaces:`', 'for every member'), ['t3'], 'S2 surface')
})

test('control: an S4 that always passes --repo fails t3', () => {
  only(swap(SCHEDULE, "with `--repo <entry>` exactly when the\nchain's `checkouts` hold one entry", 'with `--repo <entry>` for any\nchain'),
    ['t3'], 'S4 repo')
})

test('control: an S3 that drops --checkout fails t3', () => {
  only(swap(SCHEDULE, ' --checkout <dir>… (--project <target>', ' (--project <target>'), ['t3'], 'S3 checkout')
})

test('control: an S7 that makes an execute handoff fails t3', () => {
  only(swap(SCHEDULE, 'no execute handoff, no `start: unattended`', 'then the execute handoff'), ['t3'], 'S7 handoff')
})

test('control: an S7 that stamps off the Chorus Stage fails t3 (P44-4)', () => {
  only(swap(SCHEDULE, 'Off the Stage no note is stamped, and Leg 1\'s paste line is', 'Off the Stage each note is stamped too, and Leg 1\'s paste line is'),
    ['t3'], 'S7 off the Stage')
})

test('control: a Don\'t that lets only step 7 remove incomplete: true fails t3', () => {
  only(swap(SCHEDULE, "except as step 7's (or § Serial path S6's) last write", "except as step 7's last write"), ['t3'], 'dont S6')
})

test('control: a Don\'t whose serial stamp waits on a supersede fails t3', () => {
  only(swap(SCHEDULE, 'and one on a serial note, which a supersede never takes, ends only by `status: dropped`',
    'and one on a serial note the same way'), ['t3'], 'dont dropped')
})

test('control: a § 0 check without --shape parallel fails t4', () => {
  only(swap(SCHEDULE, 'unfinished-rollout.py check --shape parallel --repo', 'unfinished-rollout.py check --repo'), ['t4'], 'no shape')
})

test('control: a § 0 that lets a supersede cross shapes fails t4', () => {
  only(swap(SCHEDULE, 'and a supersede never crosses shapes', 'and a supersede may take either shape'), ['t4'], 'cross')
})

test('control: § 0, S3 or ADR 0040 without the clone-root overlap prose fails t4', () => {
  only(swap(SCHEDULE, '(ADR 0042, intended)', '(ADR 0042)'), ['t4'], '§ 0 peers')
  only(swap(SCHEDULE, 'never overlaps a parallel rollout rooted in its rollout clone', 'may overlap a parallel rollout'), ['t4'], 'S3 peers')
  only(swap(ADR40, 'Amended by ADR 0042', 'Unchanged'), ['t4'], 'ADR 0040')
})

test('control: an execute § 2 without its shape line fails t5', () => {
  only(swap(EXECUTE, '`shape: serial` → run `${CLAUDE_PLUGIN_ROOT}/skills/execute/legs.md` instead of §§ 2.5–8',
    '`shape: serial` → proceed'), ['t5'], 'execute')
})

test('control: an orient § 0 stop that omits the live serial chain fails t5', () => {
  only(swap(ORIENT, ', or a live serial chain\n    working the repo in place, where this run would share its index and HEAD (ADR 0042), any\n    project\'s)', ')'), ['t5'], 'orient chain')
})

test('control: an orient § 0 stop without the dropped remedy fails t5', () => {
  only(swap(ORIENT, '\n    `status: dropped` on a never-started serial chain\'s note (dropping it frees its tasks) or run\n    that chain,', ''),
    ['t5'], 'orient dropped')
})

test('control: a vault grammar whose Writers stamp a serial note off the Stage fails t5 (P44-4)', () => {
  only(swap(GRAMMAR, 'Off the Stage nothing stamps a serial note', 'Off the Stage they stamp it too'), ['t5'], 'writers')
})

test('control: an orient § 9 that stamps a serial note off the Stage fails t5 (P44-4)', () => {
  only(swap(ORIENT, 'Off the Stage, stamp nothing, and print', 'Off the Stage, stamp it too, and print'), ['t5'], '§ 9 off the Stage')
})

test('control: a Surface entry without the bare token covering its checkout fails t6', () => {
  only(swap(CONTEXT, 'a bare `repo:<toplevel>` covers every file under it', 'a bare `repo:<toplevel>` covers nothing'), ['t6'], 'bare token')
})

test('control: a Surface entry without the keyed token fails t6', () => {
  only(swap(CONTEXT, 'Six kinds: `repo:<toplevel>//<path in it>`', 'Six kinds: `repo:<toplevel>`'), ['t6'], 'keyed token')
})

test('control: a Surface entry that claims Working roots fails t6', () => {
  only(swap(CONTEXT, "never\n  its launch profile's other Working roots", "and\n  its launch profile's other roots"), ['t6'], 'working roots')
})

test('control: an Incomplete rollout entry whose serial stamp waits on a supersede fails t6', () => {
  only(swap(CONTEXT, 'and the stamp on a serial note, which a supersede never takes, ends\n  only by `status: dropped`',
    'and so does the stamp on a serial note'), ['t6'], 'incomplete dropped')
})

test('control: an Incomplete rollout entry that forgets S6 fails t6', () => {
  only(swap(CONTEXT, "until step 7's last\n  write (S6's) removes it", "until step 7's last\n  write removes it"), ['t6'], 'incomplete S6')
})

test('control: a § 0 mixed-set sentence without the follow-up line fails t7', () => {
  only(swap(SCHEDULE, ", and end the gate with the serial-shaped members'\nfollow-up line, `/thread:schedule --tasks <serial members>`, which takes them down the serial path once\nthis run is done", ''),
    ['t7'], 'follow-up')
})

test('control: an S3 that stops at its first refused chain fails t8', () => {
  only(swap(SCHEDULE, 'Every chain is checked, even after one is refused.', 'The first refused chain ends the check.'), ['t8'], 'every chain')
})

test('control: an S3 that writes the other chains fails t8', () => {
  only(swap(SCHEDULE, 'stops the whole run before anything is written, and\nevery refusal', 'stops that chain, and\nevery refusal'), ['t8'], 'whole run')
})

test('control: a Surface entry without the narrowed vault claim fails t6', () => {
  only(swap(CONTEXT, "other claim, claims its first project's place (a folder note's folder, else",
    'other claim, claims the whole vault (a folder note\'s folder, else'), ['t6'], 'narrowed vault claim')
})

test('control: a Surface entry that claims the home directory fails t6', () => {
  only(swap(CONTEXT, 'A `## Launch` path that is `/` or the home directory is never\n  claimed', 'A `## Launch` path that is `/` or the home directory is\n  claimed'), ['t6'], 'home directory')
})

test('control: a status Incomplete paragraph with only --regenerate fails t10', () => {
  only(swap(STATUS, 'On\na `shape: serial` note', 'On\na `shape: parallel` note'), ['t10'], 'status § 1')
})

test('control: a status item 5 without the serial remedy fails t10', () => {
  only(swap(STATUS, '--regenerate`; on a `shape: serial` note, stamp it `status: dropped`,\n   then `/thread:schedule --tasks <its tasks>` (§ 1', '--regenerate` (§ 1'), ['t10'], 'status § 4')
})

test('control: a repair incomplete stop without the serial remedy fails t10', () => {
  only(swap(REPAIR, '; on a `shape: serial` note, which nothing supersedes,\n  stamp it `status: dropped`, run § 7\'s **A chain repair drops**, then `/thread:schedule --tasks <its tasks>`', ''), ['t10'], 'repair')
})

test('control: a description back on "a second unfinished rollout" fails t9', () => {
  only(swap(SCHEDULE, 'refuses a second unfinished parallel rollout', 'refuses a second unfinished rollout'), ['t9'], 'description')
})

test('control: a serial template carrying a bare verifier: fails t1', () => {
  only(swap(SERIAL, '\nshape: serial\n', '\nverifier: make test\nshape: serial\n'), ['t1'], 'verifier')
})

test('control: a serial template without its # completion_verifier: line fails t1', () => {
  const line = real[SERIAL].split('\n').find((l) => l.startsWith('# completion_verifier:'))
  assert.ok(line, 'control setup: the # completion_verifier: line')
  only(swap(SERIAL, `${line}\n`, ''), ['t1'], 'no completion_verifier line')
})

test('control: the release step\'s serial stamps (ADR 0089) each fail alone', () => {
  const line = real[SERIAL].split('\n').find((l) => l.startsWith('# release:'))
  assert.ok(line, 'control setup: the # release: line')
  only(swap(SERIAL, `${line}\n`, ''), ['t1'], 'no release line')
  only(swap(SCHEDULE, "The release command (ADR 0089): the same one checkout's `Release:` line", "The release command (ADR 0089): every checkout's `Release:` line"),
    ['t3'], 'S4 over several checkouts')
  const s5 = real[SCHEDULE].split('\n').find((l) => l.startsWith('- The `# release:` line — when S4 stored'))
  assert.ok(s5, 'control setup: S5\'s release bullet')
  only(swap(SCHEDULE, `${s5}\n`, ''), ['t3'], 'S5 without it')
})

test('control: an S4 that stamps any directory, not a git toplevel, fails t3', () => {
  only(swap(SCHEDULE, "when the chain's `checkouts` (S2's JSON) hold exactly one entry and that entry is a\ngit toplevel", "when the chain's `checkouts` (S2's JSON) hold exactly one entry and that entry is a\ndirectory"),
    ['t3'], 'S4 toplevel')
})

test('control: a Don\'ts no-git line without S4\'s probe fails t3', () => {
  only(swap(SCHEDULE, " § Serial path S4's `git -C <entry> rev-parse --show-toplevel`, read-only (listed under Scope),", ''), ['t3'], 'no-git S4')
})

test('control: an S5 that never makes the Chain copies fails t3', () => {
  const s5 = real[SCHEDULE].split('\n').find((l) => l.startsWith("Then each note's Chain copies (ADR 0067 d2):")) ?? ''
  assert.ok(s5, 'control setup: S5\'s Chain copies sentence')
  only(swap(SCHEDULE, `${s5}\n`, ''), ['t3'], 'S5 copies')
})

test('control: an S5 that makes the Chain copies only for some chains fails t3', () => {
  only(swap(SCHEDULE, 'It runs for every note written, unconditionally (ADR 0075 d4: no serial chain works in place)',
    'It runs for a note whose chain writes a git checkout'), ['t3'], 'S5 unconditional')
})

test('control: an S5 that never checks the stamped note fails t3', () => {
  only(swap(SCHEDULE, '`python3 <snapshot>/skills/execute/scripts/reconcile-rollout.py verify-timeout --rollout <the note>`', 'nothing'),
    ['t3'], 'S5 check')
})

test('control: an S3.7 that moved past S5 fails t11', () => {
  only(swap(SCHEDULE, '**S3.7. Sign-ins.**', '**S5.5. Sign-ins.**'), ['t11'], 'S3.7 renamed')
})

test('control: an S3.7 whose alias-less key carries no folder fails t11', () => {
  assert.ok(real[SCHEDULE].includes('<namespace>@claude:<folder>'), 'control setup: the alias-less key')
  only({ [SCHEDULE]: real[SCHEDULE].replaceAll('<namespace>@claude:<folder>', '<namespace>@claude') }, ['t11'], 'no folder')
})

test('control: an S3.7 that checks a Codex launch fails t11', () => {
  only(swap(SCHEDULE, 'S7 names it\n`not checked: Codex launch`', 'S7 names it'), ['t11'], 'codex')
})

test('control: an S3.7 that checks the browser extension, or whose callers send it as signed out, fails t11 (p72-9)', () => {
  only(swap(SCHEDULE, 'gives no pair either, whatever its\nlaunch: it is not checked, never goes', 'gives a pair, whatever its\nlaunch: it goes'), ['t11'], 'no pair')
  only(swap(SCHEDULE, ' Under all three a `cx-*` launch\nand the browser extension are no pair', ' Under all three a `cx-*` launch\nis no pair'), ['t11'], 'callers')
})

test('control: an S3.7 that never falls back when ToolSearch loads no tool fails t11', () => {
  only(swap(SCHEDULE, 'loads no tool', 'finds nothing'), ['t11'], 'loads no tool')
})

test('control: an S4 that keeps its first S2 reads after a re-run fails t11', () => {
  only(swap(SCHEDULE, 'from the last S2 JSON', 'from the first S2 JSON'), ['t11'], 'S4 reads')
})

test('control: a legs.md Preflight that is no longer the backstop fails t11', () => {
  only(swap(LEGS, 'This preflight is the backstop (ADR 0074 d2). ', ''), ['t11'], 'backstop')
})

test('control: an orient-all that raises the sign-ins after batch 1 fails t11', () => {
  only(swap(ORIENT_ALL, 'Before batch 1, this session', 'After batch 1, this session'), ['t11'], 'before batch 1')
})

test('control: a Backlog item 23 without S3.7 fails t11', () => {
  only(swap(BACKLOG, 'S3.7 checks each pair from its launch', 'The sign-in step checks each pair from its launch'), ['t11'], 'item 23')
})

test('control: a Backlog B9 without the hands_steps list fails t11', () => {
  only(swap(BACKLOG, '`hands_steps` list over every server such a pair names', 'list over every server such a pair names'), ['t11'], 'B9 list')
})

test('control: an S2 whose re-run carries every flag, a left member\'s --surface or --dep too, fails t11', () => {
  only(swap(SCHEDULE, 'plus each earlier `--surface`\nor `--dep` whose member (the dependant, for `--dep`) is still in `--tasks`',
    'plus every earlier `--surface`\nor `--dep`'), ['t11'], 'S2 carve-out')
})

test('control: an S3.7 that reads any Connected line as signed in fails t11', () => {
  only(swap(SCHEDULE, 'only\n`✓ Connected` reads signed in', '`Connected`\nreads signed in'), ['t11'], 'Connected')
})

test('control: a Backlog B9 whose list holds a pair whose check could not run fails t11', () => {
  only(swap(BACKLOG, 'a pair whose check could not run is in neither', 'a pair whose check could not run is in both'), ['t11'], 'B9 cannot run')
})

// t12 (p56-3): each control cuts one place and fails t12 alone.
const cut = (rel, from, to) => {   // the span from `from` up to and through `to`, removed
  const i = real[rel].indexOf(from)
  const j = real[rel].indexOf(to, i)
  assert.ok(i >= 0 && j > i, `control setup: ${from.slice(0, 60)} … ${to.slice(0, 40)} not in ${rel}`)
  return { [rel]: real[rel].slice(0, i) + real[rel].slice(j + to.length) }
}

test('control: an S4 rule read by kind, not by act, fails t12', () => {
  only(swap(SCHEDULE, 'unless a bullet of its own kind signs that same act; a bullet of the kind that signs another act signs\nnothing here',
    'unless a bullet of its own kind is in `## Approved gates`'), ['t12'], 'by kind')
})

test("control: an S4 whose sign-off waits for S6 fails t12", () => {
  only(cut(SCHEDULE, 'On this path a sign-off never waits for S6', 'whether its row stays or leaves. '), ['t12'], 'at once')
})

test('control: an S3.5 that drops a declared row unlisted, or an unsigned flag with a bare apostrophe, fails t12', () => {
  only(swap(SCHEDULE, "it stays in S2's `--tasks`", "it leaves S2's `--tasks`"), ['t12'], 'S3.5 drops the row')
  only(swap(SCHEDULE, "each `'` inside it is written `'\\''`", 'it is quoted'), ['t12'], 'S3.5 escaping')
  only(swap(SCHEDULE, "each `'` inside the act written\n`'\\''`", 'quoted'), ['t12'], 'S4 escaping')
})

test("control: a § Scope without S2.5's and S4's writes fails t12", () => {
  only(cut(SCHEDULE, " S2's `serial-chains.py` also reads each member's", 'into `## Approved gates` at once.'), ['t12'], 'scope')
})

test("control: a § 3.6 record sentence that reads a gate signed since fails t12", () => {
  only(swap(SCHEDULE, "is the record's: it is listed as signed ahead only when a bullet of its own kind signs that same act, else it is an unsigned hit like any other.",
    'is a gate signed since (`plan` would have left it out otherwise), listed as signed ahead.'), ['t12'], 'signed since')
})

test("control: a legs.md that never declares a gate in its bullet's words fails t12", () => {
  only(cut(LEGS, " Read `## Approved gates` first: a gate one of its bullets", 'and is a new gate.'), ['t12'], 'legs')
})

test('control: an S2.5 moved after S3 fails t12', () => {
  const text = real[SCHEDULE]
  const i = text.indexOf('**S2.5. Held rows.**')
  const j = text.indexOf('**S3. Live chains.**')
  const k = text.indexOf('**S3.5. Pre-flight.**')
  assert.ok(i >= 0 && j > i && k > j, 'control setup: S2.5, S3 and S3.5 in order')
  only({ [SCHEDULE]: text.slice(0, i) + text.slice(j, k) + text.slice(i, j) + text.slice(k) }, ['t12'], 'S2.5 moved')
})

// t13 (p67-2): each control changes one place and fails t13 alone.
test('control: an S2 with no --hands-on flag fails t13', () => {
  only(swap(SCHEDULE, ' [--hands-on <slug>=<step>]…`', '`'), ['t13'], 'S2 flag')
})

test("control: an S2.5 hands-on paragraph that asks, or reads `settled`, fails t13", () => {
  only(swap(SCHEDULE, 'It puts no question, on any run:', 'It asks him each step, on a standalone run:'), ['t13'], 'asks')
  only(swap(SCHEDULE, 'S2.5 runs\n`python3', 'S2.5 reads `settled` and runs\n`python3'), ['t13'], 'settled')
})

test("control: an ADR 0034 with no p67-2 line, or a Decided line cut, fails t13", () => {
  only(swap(ADR34, '*(Amended 2026-12-16 by p67-2,', '*(Amended by p67-2,'), ['t13'], 'header')
  only(swap(ADR34, 'The alternative, a split at orient (the step', 'The alternative, a later split (the step'), ['t13'], 'split')
  only(swap(ADR34, 'a held task is never graded\n  while held', 'a held task is graded'), ['t13'], 'graded')
})

test('control: a Backlog B9 that never leaves a gate row out again fails t12', () => {
  only(swap(BACKLOG, 'and its own S2 leaves out again a row its record\n  still holds for an unsigned gate, with its dependants (p56-3); a row',
    'and a row'), ['t12'], 'B9 gate')
})
