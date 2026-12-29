// status and repair read a serial rollout (ADR 0040, p24-4): the prose around `leg.py status` and `leg.py restarted`
// (their behaviour is pinned by tests/leg.test.sh L13), close-score.py's serial path and serial-score.py (pinned by
// tests/reflect-close-score.test.mjs and tests/reflect-serial-score.test.mjs). One pure function, check(files), over
// { key: text }; each rule has a mutation control that fails exactly that rule. Phrase checks run on collapsed text.
//   s-route      status § 1's **Shape** sends `shape: serial` to § 5 instead of §§ 2–4, and its version and shape greps
//                read the note § 1 resolved (`<rollout-note>`, an `Archive/Rollouts/` copy included), never a fixed
//                `Work/Tasks/<slug>.md`;
//   s-read       § 5's one read is `leg.py status`, fenced, and § 5 names no other `.py` verb in a code span;
//   s-report     § 5's report: the headline, the Legs, the Queue groups (a set-aside with its `dependants`), the
//                footer of deferred and missing rows, the smoke list, Needs you, the Stall and the Restart, and a
//                terminal chain with no Restart and no Smoke list;
//   s-order      § 5's recommended actions S1–S14 in order, one chain state each; S9 runs a Complete Leg from
//                `restart.cwd` or any folder but this plugin's own checkout; S6's and S8's paste names any launch
//                from `restart.cwd` for a Complete restart (`restart.anyLaunch`, whose `launch` is null); S6 and S8
//                read a `listed` restart or hand-over as on the Waiting list, S8 a manual hand-over as off it and a
//                missing hand-over line as a Leg still closing, checked first (P44-4);
//   r-route      repair § 1 scans a serial note through status § 5 and, after the Stops, sends it to § 7;
//   r-halt       § 7 (c): the halt's evidence, then `leg.py clear-halt` only on Lachy's word;
//   r-takeover   § 7 (d), run whenever `restart.takeOver` (whatever blocks first): `list_sessions` present stops, gone
//                (or his word) takes over, else ask; (e)'s open-Leg clause needs (d)'s evidence and the take-over
//                prompt;
//   r-restart    § 7 (e) step 1: every `restart.blockedBy` value in order with its evidence (a closing Leg's session
//                gone, P44-4; a missing Chain copy remade by `leg.py copies`, then the restart goes on; a never-begun
//                note's missing `chain_copies:` stamped by `leg.py copies`, one whose Legs ran in place dropped by
//                Lachy, a malformed one stops, ADR 0075 d4; a held chain listed on the Chorus Stage and stopped off it,
//                ADR 0076 d2, d6; a failed re-check stops; a surface re-check status left unanswered restarts, P41-3,
//                since begin retries and writes nothing), (d)'s evidence whenever `restart.takeOver` (the restart
//                clause included: a standing restart outranks an open Leg), the "checks only" sentence, and the steps
//                re-read → on the Stage `restarted --listed` (P44-4), else `restarted --pending` → `create_thread` →
//                `--started`, or the manual handoff → `--manual`; never `leg.py begin`;
//   r-restarting § 7 (e) step 2's outcomes: a standing restart stops, `recorded: false` by `began` (a begun Leg
//                stops; a standing identical line parts by form: the `--pending` form's goes on to step 3, the
//                `--listed` form's reads its listed and stops, never reaching step 3), no session id stops;
//   r-setaside   § 7 (b): `approve-gates` on sign-off, a declined gate deferred, a hand-back recorded first;
//   r-defer      § 7 (b)'s Defer: the `dependants`, the chain-or-fix ask, one `defer` of the closure, a held
//                dependant never written, and no retire block or `## Notes` line;
//   r-scope      the description, `## Scope` and `## Native runtime binding` name the serial chain's verbs and host;
//   r-allow      every `.py` verb in § 7 is on the serial Don't's allow-list, and the Don't forbids the Leg verbs;
//   r-notes      § 7 writes no `## Notes` line by hand;
//   l-score      legs.md § Complete scores the chain through close-score.py and closes with its line, and the serial
//                template scores in the same place;
//   l-cleanup    legs.md § Complete's Clean-up archive (Chorus ADR 0117 d8, p36-14), between steps 4 and 5: only on the
//                Chorus Stage, the rows `list_sessions` shows leading `leads the Rollout <rollout>` exactly, named by
//                their `id` in one `message_companion` with `want: archive`, never by the Leg log's CLI session id, and
//                sent once; § The Companion's reply answers its reply on the Complete turn's banner, asking nothing;
//                the serial template's step 6 names it;
//   r-cleanup    repair § 7's **A chain repair drops** runs that Clean-up archive when § 1's `incomplete` Stop drops a
//                chain (a defer sends none), § 1 runs it between its stamp and its schedule run, and § Scope and the
//                serial Don't's allow-list name `message_companion` (`want: archive` only).
//   s-wait       p71-1 (ADR 0090): status § 5's **Hold** renders each `hold.waits` entry by kind (one nothing is
//                building, a broken dependency) and the stuck member's pointer to a hold cycle; the Restart reads
//                `restart.cycle` as a hold cycle; S12 reads `hold.onlyWaits` as nothing of his; S13 sends a cycle to
//                repair before it waits its turn;
//   r-empty      repair § 1's Stop drops an `empty` chain (S15) through § 7's **A chain repair drops**, which names it;
//   r-wait       repair § 7 (b)'s **A wait**: a wait on another chain hops to **A hold cycle** on its `restart.cycle`,
//                only an `open` task nothing builds is scheduled, once `unfinished-rollout.py awaited` prints it
//                `unstarted` (p83-1: a task he filed is `held`, so it is reported), and a broken one never is;
//   r-cycle      repair § 7 (a) goes to **A hold cycle** on `restart.cycle`, whose remedy defers each row and what it
//                depends on and schedules them as one chain, so the dependency is a row order.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, read, section, FENCE } from '../lib/contract-text.mjs'

const FILES = {
  status: 'skills/status/SKILL.md',
  repair: 'skills/repair/SKILL.md',
  legs: 'skills/execute/legs.md',
  template: 'skills/schedule/serial-rollout-template.md',
}
const real = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, read(p)]))
const C = (s) => collapse(s ?? '')

// `name.py verb` in a code span or a fenced line (status-repair-queue's invocations(), the .py part).
function pyVerbs(text) {
  const fenced = []
  const prose = []
  let inFence = false
  for (const l of (text ?? '').split('\n')) {
    if (FENCE.test(l)) { inFence = !inFence; continue }
    if (inFence) fenced.push(l)
    else prose.push(l)
  }
  const spans = [...fenced, ...[...prose.join('\n').matchAll(/`([^`]+)`/g)].map((m) => m[1])]
  const out = []
  for (const s of spans) for (const m of s.matchAll(/([\w-]+\.py)\s+([a-z][\w-]*)/g)) out.push(`${m[1]} ${m[2]}`)
  return out
}
// The lines from the first one matching `start` to the first later one matching `stop` (exclusive).
function between(text, start, stop) {
  const lines = (text ?? '').split('\n')
  const i = lines.findIndex((l) => start.test(l))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && stop.test(l))
  return lines.slice(i, j < 0 ? undefined : j).join('\n')
}
// A list item (its first line matching `start`) with its deeper-indented continuation lines.
function item(text, start) {
  const lines = (text ?? '').split('\n')
  const i = lines.findIndex((l) => start.test(l))
  if (i < 0) return ''
  const indent = lines[i].match(/^\s*/)[0].length
  let j = i + 1
  while (j < lines.length && lines[j].trim() && lines[j].match(/^\s*/)[0].length > indent) j++
  return lines.slice(i, j).join('\n')
}
const S_STATES = [['complete'], ['dropped', 'superseded'], ['incomplete'], ['paused'], ['halted'], ['restarting'], ['live'],
  ['awaiting-successor'], ['completable'], ['stopped'], ['stalled'], ['stuck'], ['not-started', 'ready'], ['idle'], ['empty']]
const BLOCKERS = [/^`halt` → never: \(c\) first\.$/, /^`open Leg K \(session <id>\)` → /, /^`handover started <X>` → /,
  /^`closing Leg N \(session <id>\)` → /, /^`restart Leg N \(<how>\)` → /,
  /^`chain_copies: <why>: fix the note` → report it, and stop/, /^`chain copy missing: <C> \(leg\.py copies --rollout <note> remakes it\)` → /,
  /^`surface held by \[\[B\]\] \(<token>\)` → on the Chorus Stage \(Chorus's `list_sessions` answers ToolSearch\), list it/,
  /^`surface re-check failed: <line>` → report the line, and stop/,
  /^`surface re-check unanswered: <why>` → restart it: no hold is known/,
  /^null → by `chain`: /, /^Anything else → report it, and stop\.$/]
const LEG_VERBS = ['begin', 'claim', 'done', 'close', 'set-aside', 'smoke', 'file-fix', 'handed', 'file-followup', 'land']

function check(f) {
  const fails = new Set()
  const details = []
  const flag = (rule, why) => { fails.add(rule); details.push(`${rule}: ${why}`) }
  const need = (rule, name, text, patterns) => {
    for (const p of patterns) {
      const ok = typeof p === 'string' ? C(text).includes(p) : p.test(C(text))
      if (!ok) flag(rule, `${name} does not contain ${p}`)
    }
  }

  // ---- status ----
  const s1 = section(f.status, /^### 1\. /) ?? ''
  need('s-route', 'status § 1', s1, ['**Shape.**', '`shape: serial` → § 5 instead of §§ 2–4', 'The path it resolves is `<rollout-note>`',
    "`grep -m1 '^protocol_version:' <rollout-note>`", "`grep -m1 '^shape:' <rollout-note>`"])
  if (/grep -m1 '\^(protocol_version|shape):' ~\/repos\/obsidian\/Work\/Tasks\/<slug>\.md/.test(C(s1))) {
    flag('s-route', "status § 1 greps the rollout's version or shape at a fixed Work/Tasks/<slug>.md")
  }
  const s5 = section(f.status, /^### 5\. A serial chain$/) ?? ''
  if (!s5) flag('s-read', 'status has no § 5')
  if (!s5.split('\n').some((l) => l.trim() === 'python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py status --rollout <rollout-note>')) {
    flag('s-read', '§ 5 does not run leg.py status, fenced')
  }
  const verbs = pyVerbs(s5)
  if (!verbs.length || verbs.some((v) => v !== 'leg.py status')) flag('s-read', `§ 5 names ${verbs.join(', ')}`)
  need('s-report', 'status § 5', s5, ['**Headline.**', '**Legs.**', '**Queue.**', '**Done**', '**Claimed**', '**Queued**', '**Set aside**',
    'and its `dependants`', 'Outside the count', 'each `deferred` row', "each `missing` one", '**Smoke list.**', '**Needs you.**',
    '`needsYou`, verbatim', '**Stall.**', '`stall.why`', '**Restart.**', '"blocked by `<restart.blockedBy>`"',
    'A terminal chain (`complete`, `dropped`, `superseded` or `incomplete`: `begin` refuses each)',
    'its report has no Restart and no Smoke list'])
  const acts = s5.split('\n').filter((l) => /^- S\d+ /.test(l)).map((l) => item(s5, new RegExp(`^${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)))
  const nums = acts.map((a) => Number(a.match(/^- S(\d+) /)[1]))
  if (JSON.stringify(nums) !== JSON.stringify(S_STATES.map((_s, i) => i + 1))) flag('s-order', `§ 5's actions are S${nums.join(', S')}`)
  acts.forEach((a, i) => {
    const head = a.split('→')[0]
    const named = [...head.matchAll(/`([a-z-]+)`/g)].map((m) => m[1])
    if (JSON.stringify(named) !== JSON.stringify(S_STATES[i] ?? [])) flag('s-order', `S${i + 1} names ${named.join(', ')}`)
  })
  const s9 = C(acts[8])
  if (!s9.includes('`restart.cwd` (the last Leg\'s folder)') || !s9.includes('any folder but this plugin\'s own checkout') ||
    !s9.includes('a Complete Leg works no row')) flag('s-order', `S9 is ${s9}`)
  for (const k of [4, 10, 11, 14]) if (!C(acts[k]).includes('`/thread:repair [[<rollout>]]`')) flag('s-order', `S${k + 1} does not route to repair`)
  if (!C(acts[6]).includes('check that session first')) flag('s-order', 'S7 does not check the session first')
  // P36-15: a live chain whose Leg lease lapsed is listed, and the Stage takes its open Leg over by itself.
  if (!C(acts[6]).includes('with `listed` true') || !C(acts[6]).includes('"on the Waiting list: the Stage takes Leg `<openLeg>` over')) {
    flag('s-order', 'S7 has no listed clause')
  }
  for (const k of [5, 7]) {
    if (!C(acts[k]).replace(/[()]/g, '').includes('any launch from `restart.cwd` when `restart.anyLaunch`')) {
      flag('s-order', `S${k + 1}'s paste names only restart.launch`)
    }
    // P44-4: a listed restart (S6) or a listed hand-over (S8) waits on the Waiting list, nothing to start by hand.
    if (!C(acts[k]).includes('`listed` → "on the Waiting list: the Stage opens Leg')) flag('s-order', `S${k + 1} has no listed clause`)
  }
  const s8 = C(acts[7])
  for (const p of ['`manual …` (a manual hand-over keeps the chain off the Waiting list, stamped or not)',
    'no hand-over line → "Leg N is still closing (its /thread:close writes the hand-over last), or died there: check that session first; only if it is gone, `/thread:repair [[<rollout>]]`"']) {
    if (!s8.includes(p)) flag('s-order', `S8 lacks ${p}`)
  }
  if (!C(s5).includes('a Session that may still be live (a pending or started restart, an open Leg, a closing Leg, a started hand-over)')) {
    flag('s-order', "§ 5's precedence does not check a closing Leg first")
  }
  // p71-1 (ADR 0090 d1-d3): a wait is rendered by kind, a hold cycle named, and a chain that only waits needs nothing.
  const hold = item(s5, /^- \*\*Hold\*\* \(ADR 0060\), from `hold`\./)
  need('s-wait', 'status § 5 **Hold**', hold, ['one line per `hold.waits` entry', '`[[<row>]] waits on [[<on>]]: nothing is building it: /thread:schedule --tasks <on>`',
    'which no live rollout holds', '`[[<row>]] waits on its fix [[<on>]]`', 'a broken dependency, which never lands',
    'With `hold.onlyWaits` true and an entry whose `rollout` is another chain', 'the two wait on each other and no wait ends it',
    '/thread:status [[<that rollout>]] names the hold cycle and its remedy'])
  need('s-wait', 'status § 5 **Restart**', item(s5, /^- \*\*Restart\.\*\*/), ['With `restart.cycle` set',
    '"a hold cycle: [[<a>]] and [[<b>]] wait on each other; no wait ends it: `/thread:repair [[<rollout>]]`" instead'])
  need('s-wait', 'S12', acts[11] ?? '', ['With `hold.onlyWaits` true', 'nothing is yours; it is listed again by itself when they land',
    "the Hold block's hold-cycle pointer", 'A `broken` entry is a broken dependency: `/thread:repair [[<rollout>]]`'])
  const s13 = C(acts[12] ?? '')
  const iCycle = s13.indexOf('with `restart.cycle` set, `/thread:repair [[<rollout>]]` instead')
  if (iCycle < 0 || iCycle > s13.indexOf('the chain waits its turn')) flag('s-wait', 'S13 does not send a hold cycle to repair before it waits its turn')

  // ---- repair ----
  const r1 = section(f.repair, /^### 1\. /) ?? ''
  need('r-route', 'repair § 1', r1, ["On a `shape: serial` note the scan is status § 5's `leg.py status` instead, with no live cross-check"])
  const lines = r1.split('\n')
  const iStops = lines.findIndex((l) => l.startsWith('**Stops**'))
  const iSerial = lines.findIndex((l) => l.startsWith('**A serial chain.**'))
  const iModes = lines.findIndex((l) => l.startsWith('Then one of three modes holds'))
  if (!(iStops >= 0 && iSerial > iStops && iModes > iSerial)) flag('r-route', `the serial paragraph is not between the Stops and the modes: ${iStops}, ${iSerial}, ${iModes}`)
  need('r-route', 'repair § 1 **A serial chain.**', between(r1, /^\*\*A serial chain\.\*\*/, /^$/), ['After the Stops',
    'goes to § 7, instead of the modes below and §§ 2–6'])

  const r7 = section(f.repair, /^### 7\. A serial chain$/) ?? ''
  const part = (label, stop) => between(r7, new RegExp(`^\\*\\*\\(${label}\\)`), stop)
  const b = part('b', /^\*\*\(c\)/)
  const c = part('c', /^\*\*\(d\)/)
  const d = part('d', /^\*\*\(e\)/)
  const e = part('e', /^§ 7 writes no/)
  need('r-halt', '§ 7 (c)', c, ['`closed: halted:`', '`## Blocker diagnosis`', '`git -C <top> status --porcelain`', 'Ask. Only on his word:',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py clear-halt --rollout <rollout-note> --reason "<his words>"`'])

  need('r-takeover', '§ 7 (d)', d, ['**(d) An open Leg** (`restart.takeOver` true:', 'whatever `restart.blockedBy` names first',
    'a standing restart outranks an open Leg there', 'Read `listed` first', '`listed` true (Leg K\'s lease lapsed', 'with `list_sessions`', 'the session is present → "Leg K is live', 'and stop',
    'it is gone from `list_sessions`, or Lachy says Leg K is dead → (e), with the take-over', '→ ask Lachy'])
  const step1 = item(e, /^1\. \*\*Restartable\?\*\*/)
  const bullets = step1.split('\n').filter((l) => /^\s+- /.test(l)).map((l) => item(step1, new RegExp(`^${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)))
    .map((x) => C(x).replace(/^\s*- /, ''))
  const openLeg = bullets.find((x) => x.startsWith('`open Leg K (session <id>)`')) ?? ''
  need('r-takeover', "(e)'s open-Leg clause", openLeg, ['only after (d) found `<id>` gone from `list_sessions`', 'or Lachy said Leg K is dead',
    'the take-over form (`restart.takeOver`)'])

  if (bullets.length !== BLOCKERS.length || BLOCKERS.some((re, k) => !re.test(bullets[k] ?? ''))) {
    flag('r-restart', `(e) step 1's blockers are not halt, open Leg, handover, closing, restart, chain_copies, chain copy missing, surface held, failed, unanswered, null, else: ${bullets.map((x) => x.slice(0, 30)).join(' | ')}`)
  }
  // P44-4: a closing Leg (handoff-closed, no hand-over line) acts only on its session's evidence.
  const closingLeg = bullets.find((x) => x.startsWith('`closing Leg N (session <id>)`')) ?? ''
  if (!closingLeg.includes('act only after `list_sessions` shows `<id>` gone, or Lachy says Leg N died before its hand-over')) {
    flag('r-restart', `the closing clause: ${closingLeg}`)
  }
  // ADR 0076 d2, d6: a held chain on the Chorus Stage is listed (it keeps its place); off the Stage it waits, as before.
  const held = bullets.find((x) => x.startsWith('`surface held by [[B]]')) ?? ''
  for (const p of ["step 2's `--listed` puts the chain back on the Waiting list",
    '"listed, held by [[B]] (<token>): `waiting` passes it over and keeps its place, and the Stage opens Leg N once [[B]] lands its rows there or its Leg closes (ADR 0076 d2, d6)"',
    'Off the Stage, never restart (ADR 0060): the chain waits its turn']) {
    if (!held.includes(p)) flag('r-restart', `the held clause lacks ${p}`)
  }
  // ADR 0067 d2: a missing Chain copy is agent-fixable (leg.py copies remakes it, then the restart goes on).
  const cm = bullets.find((x) => x.startsWith('`chain copy missing: <C>')) ?? ''
  if (!cm.includes('`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py copies --rollout <rollout-note>`') ||
    !cm.includes('re-read `leg.py status` and go on to the restart')) flag('r-restart', `the chain copy missing clause: ${cm}`)
  // ADR 0075 d4: a never-begun note's missing key is agent-fixable (leg.py copies stamps it); a begun one's (its Legs ran
  // in place) is Lachy's: drop the note.
  const cc = bullets.find((x) => x.startsWith('`chain_copies: <why>: fix the note`')) ?? ''
  for (const p of ['`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py copies --rollout <rollout-note>`', '`ran in place`',
    'drop the note']) {
    if (!cc.includes(p)) flag('r-restart', `the chain_copies clause lacks ${p}`)
  }
  const ho = bullets.find((x) => x.startsWith('`handover started <X>`')) ?? ''
  const rs = bullets.find((x) => x.startsWith('`restart Leg N (<how>)`')) ?? ''
  const nul = bullets.find((x) => x.startsWith('null →')) ?? ''
  if (!ho.includes('only after `list_sessions` shows X gone, or Lachy says X never ran')) flag('r-restart', `handover clause: ${ho}`)
  if (!rs.includes('only with `--replace` in step 2, after its own check') || !rs.includes('`list_sessions` shows that id gone') ||
    !rs.includes('Lachy says it never started')) flag('r-restart', `restart clause: ${rs}`)
  if (!rs.includes("With `restart.takeOver`, (d)'s evidence for Leg K too")) flag('r-restart', `the restart clause skips (d) on a take-over: ${rs}`)
  need('r-restart', '§ 7 (e)', e, ["Whenever `restart.takeOver` is true, whatever the blocker, the restart needs (d)'s evidence",
    "A previous repair's check never stands in for it"])
  for (const w of ['stalled', 'awaiting-successor after a manual hand-over Lachy says he has not pasted', 'stopped, on his word',
    'completable, not-started or ready, on his ask']) {
    if (!nul.includes(w)) flag('r-restart', `the null clause lacks ${w}`)
  }
  if (nul.includes('no hand-over line')) flag('r-restart', 'the null clause restarts a Leg with no hand-over line (it is a closing Leg)')
  need('r-restart', '§ 7 (e)', e, ['`leg.py restarted` checks only the halt, the numbering (Leg N not begun, N = last_n + 1) and a standing restart',
    'It never checks the open Leg or the hand-over, so that evidence is this step\'s'])
  const ce = C(e)
  const order = ['Re-read `leg.py status`', 'leg.py restarted --rollout <rollout-note> --leg <restart.leg> --pending', "the host's `create_thread`",
    '`title`, `prompt`, `tldr` and `cwd` from `restart`', 'leg.py restarted --rollout <rollout-note> --leg <N> --started <its id>',
    'labelled `manual handoff`', 'leg.py restarted --rollout <rollout-note> --leg <N> --manual "<why>"'].map((p) => ce.indexOf(p))
  if (order.some((i) => i < 0) || order.some((i, k) => k > 0 && i <= order[k - 1])) flag('r-restart', `(e)'s steps are out of order: ${order}`)
  if (pyVerbs(e).includes('leg.py begin')) flag('r-restart', '(e) runs leg.py begin')

  const step2 = C(item(e, /^2\. \*\*Mark it\.\*\*/))
  // P44-4 (ADR 0076 d4, d6): on the Chorus Stage, no take-over, repair lists the chain and starts nothing.
  for (const p of ['On the Chorus Stage (Chorus\'s `list_sessions` answers ToolSearch), with `restart.takeOver` false, list it',
    '`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py restarted --rollout <rollout-note> --leg <restart.leg> --listed`',
    'steps 3 and 4 never run', '`listed` true → report "listed: the Stage opens Leg N when there is room"', '`listed` false → report its `unlisted`, and stop',
    'Exit 2 (an engine snapshot from before `--listed`) → the `--pending` form below',
    'Otherwise (a take-over, that exit 2, off the Stage, or on Codex Desktop)']) {
    if (!step2.includes(p)) flag('r-restart', `step 2 lacks ${p}`)
  }
  if (!(step2.indexOf('--leg <restart.leg> --listed') >= 0 && step2.indexOf('--leg <restart.leg> --listed') < step2.indexOf('--leg <restart.leg> --pending'))) {
    flag('r-restart', 'step 2 does not list before its --pending form')
  }
  for (const p of ['with `--replace` only on the `restart Leg N` branch', 'Exit 3 → report the standing restart, and stop',
    '`recorded: false` with `began: true` → Leg N began meanwhile: stop',
    '`recorded: false` with `began: false` is the identical line already standing', 'and the forms part there',
    "The `--pending` form's is this session's own line: go on to step 3",
    "The `--listed` form's (`restart: Leg N listed`, whichever session logged it) reads its `listed` and `unlisted`",
    'and stops: steps 3 and 4 never run for it, since a `create_thread` would double-start a listed chain',
    'Exit 1 naming `--session` → this session has no id: report it, and stop; never invent one']) {
    if (!step2.includes(p)) flag('r-restarting', `step 2 lacks ${p}`)
  }

  const gate = C(item(b, /^- \*\*A gate\*\*/))
  if (!gate.includes('On his sign-off, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py approve-gates --tasks <t> --rollout <rollout-note>`') ||
    !gate.includes('If he declines it, Defer (below)')) flag('r-setaside', `the gate bullet: ${gate}`)
  const block = C(item(b, /^- \*\*A block\*\*/))
  const iRec = block.indexOf('reconcile-rollout.py record-answer --tasks <t> --rollout <rollout-note> --kind decision')
  const iHb = block.indexOf('reconcile-rollout.py hand-back --tasks <t> --answer <the stamp record-answer printed>')
  if (iRec < 0 || iHb < iRec || !block.includes('--fingerprint <row.setAside.fingerprint> --form hand-back') ||
    !block.includes('`AskUserQuestion` quoting `setAside.summary`')) flag('r-setaside', `the block bullet: ${block}`)

  const defer = C(item(b, /^- \*\*Defer, dependency-aware\*\*/))
  for (const p of ["read the row's `dependants` from `leg.py status`", 'transitive, through `merged_into:` tombstones',
    'None → `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py defer --tasks <t> --rollout <rollout-note>`',
    'defer the whole chain, or keep and fix [[A]]?', '`reconcile-rollout.py defer --tasks <t>,<each dependant> --rollout <rollout-note>`',
    'A dependant a Leg holds', 'never write it or defer A alone']) {
    if (!defer.includes(p)) flag('r-defer', `the Defer bullet lacks ${p}`)
  }
  for (const w of ['worktree remove', 'gh pr close', 'update-ref', '## Notes']) if (defer.includes(w)) flag('r-defer', `the Defer bullet holds ${w}`)

  const fm = (f.repair.match(/^---\n([\s\S]*?)\n---\n/) ?? ['', ''])[1]
  const desc = (fm.match(/^description: (.*)$/m) ?? ['', ''])[1]
  if (!desc.includes('the Chorus Stage') || !desc.includes("starts a serial chain''s next Leg")) flag('r-scope', 'the description')
  need('r-scope', 'repair ## Scope', section(f.repair, /^## Scope$/), ['`leg.py status` (read-only), `leg.py restarted` and, on Lachy\'s word, `leg.py clear-halt`',
    'These are the only Leg-log writes it makes, under leg.py\'s lock', '`list_sessions`', '`create_thread`, which starts a new Session',
    'It makes no `gh` call and no task call there'])
  need('r-scope', 'repair ## Native runtime binding', section(f.repair, /^## Native runtime binding$/), ['A serial chain (§ 7) makes no task call',
    'as `skills/execute/legs.md` § Hand over does', 'the new Leg\'s `begin` takes the chain under leg.py\'s lock',
    'The host tool is the one `skills/execute/legs.md` § Hand over picks',
    'On the Chorus Stage (Chorus\'s `list_sessions` answers ToolSearch) it starts no Session: `leg.py restarted --listed` puts the chain on the Waiting list'])
  need('r-scope', 'repair ## Scope', section(f.repair, /^## Scope$/), ['On the Chorus Stage its restart is `leg.py restarted --listed`, which lists the chain on the Waiting list'])

  const donts = section(f.repair, /^## Don'ts$/) ?? ''
  const dont = C(item(donts, /^- \*\*Don't run a serial chain's Legs\.\*\*/))
  const allow = dont.slice(0, Math.max(0, dont.indexOf(' Never ')))
  const forbid = dont.slice(Math.max(0, dont.indexOf(' Never ')))
  if (!allow.includes('§ 7 runs only')) flag('r-allow', 'the serial Don\'t has no allow-list')
  if (!allow.includes('`leg.py restarted` (its `--listed` form on the Chorus Stage)')) flag('r-allow', 'the allow-list does not name restarted --listed')
  for (const v of pyVerbs(r7)) {
    const [script, verb] = v.split(' ')
    const ok = script === 'reconcile-rollout.py' ? allow.includes(`\`${verb}\``) : allow.includes(`\`${v}\``)
    if (!ok) flag('r-allow', `§ 7 runs ${v}, which the allow-list lacks`)
  }
  if (!forbid.includes('`leg.py begin`') || LEG_VERBS.slice(1).some((v) => !forbid.includes(`\`${v}\``))) flag('r-allow', `the forbidden list: ${forbid}`)

  if (!C(r7).includes('§ 7 writes no `## Notes` line by hand')) flag('r-notes', '§ 7 does not say it writes no ## Notes line')
  if (/repair: \[\[/.test(r7)) flag('r-notes', '§ 7 holds a dated repair: line')

  // ---- p71-1 (ADR 0090): an empty chain, a wait and a hold cycle ----
  need('r-empty', "repair § 1's `empty` Stop", item(r1, /^- `chain` `empty` on a `shape: serial` note/), ["status § 5's S15",
    "stamp it `status: dropped`, run § 7's **A chain repair drops**. Stop. Decided, never asked"])
  need('r-empty', "repair § 7's **A chain repair drops**", between(r7, /^\*\*A chain repair drops\.\*\*/, /^$/),
    ["(§ 1's `incomplete` or `empty` Stop)", "§ 1's `empty` Stop drops it"])
  const wait = C(item(b, /^- \*\*A wait\*\*/))
  for (const p of ['is no set-aside, and nothing is asked for it', 'For each `hold.waits` entry, by its `kind`',
    "`task` whose `rollout` is another serial chain → read that chain's `leg.py status`",
    'When its `restart.cycle` lists this rollout, go to **A hold cycle** below with that chain as the listed one',
    '`task` with `rollout` null and `why` `open` → nothing is building it: `/thread:schedule --tasks <on>`',
    'First read whether it may start, read-only: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py awaited --task <on>`',
    'Only an `unstarted` line schedules', 'A `held` line, a task he filed himself included',
    'is reported as printed and nothing is scheduled, and so is any other line',
    '`task` with `rollout` null and any other `why` → report it; nothing is scheduled', 'broken dependency, which never lands',
    'Never `/thread:schedule` for it']) {
    if (!wait.includes(p)) flag('r-wait', `the A wait bullet lacks ${p}`)
  }
  if ((wait.match(/\/thread:schedule --tasks/g) ?? []).length !== 1) flag('r-wait', 'the A wait bullet schedules more than the open task')
  need('r-cycle', "repair § 7 (a)", between(r7, /^\*\*\(a\) Diagnose\.\*\*/, /^$/), ['With `restart.cycle` set',
    'go to **A hold cycle** below first, before (b) to (e)'])
  need('r-cycle', "repair § 7's **A hold cycle**", between(r7, /^\*\*A hold cycle\.\*\*/, /^$/), ['`restart.cycle`',
    'reconcile-rollout.py defer --tasks <t>,<each dependant> --rollout <that chain\'s note>', 'defer each `row` and each `on`',
    'each from its own chain\'s engine root', '`/thread:schedule --tasks <all of them>` to schedule them as one chain',
    'so the dependency is a row order', 'Decided, never asked'])

  // ---- legs.md § Complete and the serial template ----
  const complete = section(f.legs, /^## Complete$/) ?? ''
  const step = (n) => C(item(complete, new RegExp(`^${n}\\. `)))
  if (!step(1).includes('The canary and fold-journals stay parallel-only.') || /p24-4|not scored \(serial/.test(f.legs)) flag('l-score', 'step 1, or a leftover stub')
  for (const p of ['`python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/close-score.py --rollout <rollout note> --close completion`',
    "with the Bash tool's `timeout: 600000`", 'Its one stdout line, verbatim, or `not scored: close-score printed nothing`, is the reflection',
    'A non-zero exit never stops the ceremony']) {
    if (!step(3).includes(p)) flag('l-score', `step 3 lacks ${p}`)
  }
  if (!step(4).includes('--reflection "<step 3\'s line>"') || !step(4).includes('`Reflection: <step 3\'s line>`')) flag('l-score', 'step 4')
  const tpl = C(item(section(f.template, /^## Post-rollout/) ?? '', /^3\. /))
  if (!tpl.includes('`close-score.py --rollout <this note> --close completion`') || !tpl.includes('a failed score never stops the ceremony')) {
    flag('l-score', `the template's step 3: ${tpl}`)
  }

  // ---- p36-14: a finished chain archives its other Sessions (Chorus ADR 0117 d8) ----
  const cLines = complete.split('\n')
  const i4 = cLines.findIndex((l) => /^4\. /.test(l))
  const i5 = cLines.findIndex((l) => /^5\. /.test(l))
  const iCu = cLines.findIndex((l) => l.startsWith('**The Clean-up archive (Chorus ADR 0117 d8).**'))
  if (!(i4 >= 0 && iCu > i4 && i5 > iCu)) flag('l-cleanup', `the Clean-up archive is not between § Complete's steps 4 and 5: ${i4}, ${iCu}, ${i5}`)
  need('l-cleanup', "§ Complete's Clean-up archive", between(complete, /^\*\*The Clean-up archive \(Chorus ADR 0117 d8\)\.\*\*/, /^$/), [
    "Chorus's `list_sessions` answers ToolSearch", 'off the Stage nothing is sent', '`leads the Rollout <rollout>`', 'exactly',
    'never as a prefix', '`message_companion`', '`want: archive`', '`sessions` each row\'s `id`', '`message` `chain <rollout> complete`',
    '`list_sessions` never lists the asker', "never by the Leg log's `session`, a CLI session id the archive door never resolves",
    'the Message is never sent again'])
  need('l-cleanup', "legs.md § The Companion's reply", section(f.legs, /^## The Companion's reply$/), [
    '`[From the Companion, about your Message`', 'one statement line', 'no question mark', 'the banner its Complete turn ended on',
    'copied exactly', 'runs no tool', 'never sends the Message again'])
  if (!C(item(section(f.template, /^## Post-rollout/) ?? '', /^6\. /)).includes('Clean-up archive')) flag('l-cleanup', "the template's step 6 names no Clean-up archive")

  const drops = between(r7, /^\*\*A chain repair drops\.\*\*/, /^$/)
  need('r-cleanup', "repair § 7's **A chain repair drops**", drops, ['`status: dropped`',
    "`skills/execute/legs.md` § Complete's **Clean-up archive**", '`chain <rollout> dropped`', 'A defer ((b)) sends none',
    'the chain then reads `completable`'])
  if (!C(item(r1, /^- `incomplete` → /)).includes("stamp it `status: dropped`, run § 7's **A chain repair drops**, then `/thread:schedule --tasks <its tasks>`")) {
    flag('r-cleanup', "§ 1's incomplete Stop does not run § 7's drop between its stamp and its schedule run")
  }
  need('r-cleanup', 'repair ## Scope', section(f.repair, /^## Scope$/), ['`message_companion` with `want: archive`'])
  if (!allow.includes('`message_companion` (`want: archive` only')) flag('r-cleanup', "the serial Don't's allow-list lacks message_companion")
  return { fails: [...fails].sort(), details }
}

test('status and repair read a serial chain: § 5, § 7, the Don\'ts, the Scope and the Complete score', () => {
  const { fails, details } = check(real)
  assert.deepEqual(fails, [], details.join('\n'))
})

// ---- controls: each mutates one real file in memory and must fail with exactly its rule ---------------------------

const only = (key, from, to, rules, label) => {
  assert.ok(real[key].includes(from), `control setup (${label}): ${String(from).slice(0, 80)} not in ${key}`)
  const { fails, details } = check({ ...real, [key]: real[key].replace(from, to) })
  assert.deepEqual(fails, rules, `${label}\n${details.join('\n')}`)
}
const lineOf = (key, start) => {
  const l = real[key].split('\n').find((x) => x.startsWith(start))
  assert.ok(l, `control setup: no line starting ${start} in ${key}`)
  return l
}

test('control: status § 1 sending a serial note to § 2 fails s-route', () => {
  only('status', '`shape: serial` → § 5 instead of §§ 2–4', '`shape: serial` → § 2', ['s-route'], 'route')
})
test('control: status § 1 grepping the shape at a fixed Work/Tasks path fails s-route only', () => {
  only('status', "`grep -m1 '^shape:' <rollout-note>`", "`grep -m1 '^shape:'\n~/repos/obsidian/Work/Tasks/<slug>.md`", ['s-route'], 'shape grep')
})
test('control: status § 1 grepping the version at a fixed Work/Tasks path fails s-route only', () => {
  only('status', "`grep -m1 '^protocol_version:' <rollout-note>`", "`grep -m1 '^protocol_version:' ~/repos/obsidian/Work/Tasks/<slug>.md`",
    ['s-route'], 'version grep')
})
test('control: a terminal chain still rendering a Restart fails s-report', () => {
  only('status', ': its report has no Restart and no Smoke list.', ': it renders them as usual.', ['s-report'], 'terminal')
})
test('control: S6 pasting in restart.launch alone fails s-order', () => {
  only('status', "paste `restart.prompt` in `restart.launch`, or any launch\n  from `restart.cwd` when `restart.anyLaunch`.",
    'paste `restart.prompt` in `restart.launch`.', ['s-order'], 's6')
})
test('control: S8 pasting in restart.launch alone fails s-order', () => {
  only('status', "paste `restart.prompt` in `restart.launch` (or any launch from `restart.cwd` when\n  `restart.anyLaunch`), or",
    'paste `restart.prompt` in `restart.launch`, or', ['s-order'], 's8')
})
test('control: a second leg.py verb in status § 5 fails s-read', () => {
  only('status', '- **Smoke list.** The `smoke` entries:', '- **Smoke list.** `leg.py restarted` lists the `smoke` entries:', ['s-read'], 'verb')
})
test('control: a Set aside group without its dependants fails s-report', () => {
  only('status', ' and its `dependants`, "[[b]], [[c]] wait on it"', '', ['s-report'], 'dependants')
})
test('control: S9 from any folder fails s-order only', () => {
  const s9 = lineOf('status', '- S9 ')
  const cont = real.status.split('\n')[real.status.split('\n').indexOf(s9) + 1]
  only('status', `${s9}\n${cont}\n`, '- S9 `completable` → "`/thread:execute [[<rollout>]]` from any folder"\n', ['s-order'], 's9')
})
test('control: S5 and S6 swapped fails s-order', () => {
  only('status', '- S5 `halted`', '- S5 `restarting`', ['s-order'], 'swap')
})
test('control: repair § 1\'s serial paragraph before the Stops fails r-route', () => {
  const p = real.repair.split('\n').find((l) => l.startsWith('**A serial chain.**'))
  const next = real.repair.split('\n')[real.repair.split('\n').indexOf(p) + 1]
  const para = `${p}\n${next}\n\n`
  const moved = real.repair.replace(para, '').replace('**Stops**, first match', `${para}**Stops**, first match`)
  const { fails } = check({ ...real, repair: moved })
  assert.deepEqual(fails, ['r-route'])
})
test('control: clear-halt without his word fails r-halt', () => {
  only('repair', 'Ask. Only on his word:', 'Then:', ['r-halt'], 'word')
})
test('control: an open-Leg clause without list_sessions fails r-takeover', () => {
  only('repair', 'only after (d) found `<id>` gone from `list_sessions`, or Lachy said', 'only after (d), or Lachy said', ['r-takeover'], 'list_sessions')
})
test('control: an open-Leg clause that just restarts fails r-takeover', () => {
  const l = lineOf('repair', '   - `open Leg K (session <id>)` → ')
  const next = real.repair.split('\n')[real.repair.split('\n').indexOf(l) + 1]
  only('repair', `${l}\n${next}\n`, '   - `open Leg K (session <id>)` → restart.\n', ['r-takeover'], 'restart')
})
test('control: (e) without the halt clause fails r-restart', () => {
  only('repair', '   - `halt` → never: (c) first.\n', '', ['r-restart'], 'halt')
})
test('control: (e) without the chain copy missing clause fails r-restart', () => {
  const l = lineOf('repair', '   - `chain copy missing: <C> (leg.py copies --rollout <note> remakes it)` → ')
  const lines = real.repair.split('\n')
  const i = lines.indexOf(l)
  let j = i + 1
  while (lines[j].startsWith('     ')) j++
  only('repair', `${lines.slice(i, j).join('\n')}\n`, '', ['r-restart'], 'chain copy missing')
})
test('control: a chain copy missing clause that only reports fails r-restart', () => {
  only('repair', 'Exit 0 → re-read\n     `leg.py status` and go on to the restart', 'Exit 0 → report it, and stop', ['r-restart'], 'copies then stop')
})
test('control: (e) without the chain_copies clause fails r-restart', () => {
  const l = lineOf('repair', '   - `chain_copies: <why>: fix the note` → ')
  const lines = real.repair.split('\n')
  const i = lines.indexOf(l)
  let j = i + 1
  while (lines[j].startsWith('     ')) j++
  only('repair', `${lines.slice(i, j).join('\n')}\n`, '', ['r-restart'], 'chain_copies')
})
test('control: a chain_copies clause that only reports a never-begun note fails r-restart', () => {
  only('repair', '     Then run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py copies --rollout <rollout-note>`, which\n',
    '     Then report it, which\n', ['r-restart'], 'copies')
})
test('control: (e) without the "checks only" sentence fails r-restart', () => {
  only('repair', '   `leg.py restarted` checks only the halt, the numbering (Leg N not begun, N = last_n + 1) and a standing restart.\n', '',
    ['r-restart'], 'checks only')
})
test('control: create_thread before --pending fails r-restart', () => {
  const lines = real.repair.split('\n')
  const i2 = lines.findIndex((l) => l.startsWith('2. **Mark it.**'))
  const i3 = lines.findIndex((l) => l.startsWith('3. **Start it**'))
  const i4 = lines.findIndex((l) => l.startsWith('4. **Otherwise**'))
  assert.ok(i2 > 0 && i3 > i2 && i4 > i3, 'control setup: steps 2–4')
  const swapped = [...lines.slice(0, i2), ...lines.slice(i3, i4), ...lines.slice(i2, i3), ...lines.slice(i4)].join('\n')
  const { fails } = check({ ...real, repair: swapped })
  assert.deepEqual(fails, ['r-restart'])
})
test('control: a held clause that stops even on the Chorus Stage fails r-restart only (P44-4)', () => {
  const l = lineOf('repair', '   - `surface held by [[B]] (<token>)` → on the Chorus Stage')
  const lines = real.repair.split('\n')
  const i = lines.indexOf(l)
  const j = lines.findIndex((x, k) => k > i && x.includes('Off the Stage, never restart (ADR 0060): the chain waits its turn.'))
  assert.ok(j > i, 'control setup: the held clause\'s Stage half')
  const head = lines.slice(i, j + 1).join('\n')
  const tail = lines[j].slice(lines[j].indexOf('Off the Stage, never restart (ADR 0060): the chain waits its turn.') + 'Off the Stage, never restart (ADR 0060): the chain waits its turn.'.length)
  only('repair', head, `   - \`surface held by [[B]] (<token>)\` → never restart (ADR 0060): the chain waits its turn.${tail}`, ['r-restart'], 'held on the Stage')
})
test('control: (e) without the closing Leg clause fails r-restart only (P44-4)', () => {
  const l = lineOf('repair', '   - `closing Leg N (session <id>)` → ')
  const lines = real.repair.split('\n')
  const i = lines.indexOf(l)
  let j = i + 1
  while (lines[j].startsWith('     ')) j++
  only('repair', `${lines.slice(i, j).join('\n')}\n`, '', ['r-restart'], 'closing')
})
test('control: a step 2 that starts a Session on the Chorus Stage fails r-restart only (P44-4)', () => {
  only('repair', '--leg <restart.leg> --listed`', '--leg <restart.leg> --pending`', ['r-restart'], 'listed')
})
test('control: S8 reading a manual hand-over as listed fails s-order only (P44-4)', () => {
  only('status', ' (a manual hand-over keeps the chain off the\n  Waiting list, stamped or not)', '', ['s-order'], 'manual')
})
test('control: S8 restarting a Leg with no hand-over line at once fails s-order only (P44-4)', () => {
  only('status', '"Leg N is still closing (its /thread:close writes the hand-over last), or died there: check that session first;\n  only if it is gone, `/thread:repair [[<rollout>]]`"',
    '`/thread:repair [[<rollout>]]`', ['s-order'], 'closing')
})
test('control: a handover clause without its evidence fails r-restart', () => {
  only('repair', 'only after `list_sessions` shows X gone, or Lachy says X never ran.', 'restart it.', ['r-restart'], 'handover')
})
test('control: a step 2 that invents a session id fails r-restarting', () => {
  only('repair', 'report it, and stop; never invent one.', 'pass a made-up one.', ['r-restarting'], 'invent')
})
test('control: a step 2 that stops on its own standing line fails r-restarting', () => {
  only('repair', "The `--pending` form's is this\n   session's own line: go on to step 3.", "The `--pending` form's is this\n   session's own line: stop.",
    ['r-restarting'], 'began')
})
test('control: a step 2 whose re-run --listed goes on to step 3 fails r-restarting', () => {
  only('repair', 'and stops: steps 3 and 4 never run for it, since a `create_thread` would\n   double-start a listed chain.',
    'and goes on to step 3.', ['r-restarting'], 'listed re-run')
})
test('control: a step 2 whose recorded: false clause is scoped to either form fails r-restarting', () => {
  only('repair', 'standing (a re-run of this step, after a compaction say), and the forms part there.',
    'standing (a re-run of this step, after a compaction say): go on to step 3.', ['r-restarting'], 'either form')
})
test('control: (e) without the take-over evidence rule fails r-restart only', () => {
  only('repair', "   Whenever `restart.takeOver` is true, whatever the blocker, the restart needs (d)'s evidence: Leg K's session gone\n" +
    "   from `list_sessions`, or Lachy's word that Leg K is dead. A previous repair's check never stands in for it.\n\n", '', ['r-restart'], 'takeover rule')
})
test('control: a restart clause that skips (d) on a take-over fails r-restart only', () => {
  only('repair', "\n     With `restart.takeOver`, (d)'s evidence for Leg K too, and the prompt is the take-over form.", '', ['r-restart'], 'restart clause')
})
test('control: a (d) keyed on blockedBy alone fails r-takeover only', () => {
  only('repair', "**(d) An open Leg** (`restart.takeOver` true: Leg K, the `openLeg`, is open, and `<id>` is the `session` of its\n" +
    "`legs` entry), whatever `restart.blockedBy` names first: a standing restart outranks an open Leg there, so a chain\n" +
    "`restarting` over an open Leg still needs this check.", '**(d) An open Leg** (`restart.blockedBy` reads `open Leg K (session <id>)`).',
    ['r-takeover'], 'd trigger')
})
test('control: a hand-back before its record-answer fails r-setaside', () => {
  only('repair', '  - Hand back: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py record-answer',
    '  - Hand back: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py hand-back --tasks <t> --answer <the stamp record-answer printed>` first, then `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py record-answer',
    ['r-setaside'], 'order')
})
test('control: a declined gate left set aside fails r-setaside', () => {
  only('repair', 'If he declines it, Defer (below).', 'If he declines it, leave it.', ['r-setaside'], 'declined')
})
test('control: a defer of the set-aside alone fails r-defer only', () => {
  only('repair', '`reconcile-rollout.py defer --tasks <t>,<each dependant> --rollout <rollout-note>`',
    '`reconcile-rollout.py defer --tasks <t> --rollout <rollout-note>`', ['r-defer'], 'closure')
})
test('control: § 5\'s retire block pasted into the serial Defer fails r-defer only', () => {
  only('repair', '  - A dependant a Leg holds (its `state` running, with an `owner`) → ask, and never write it or defer A alone.',
    '  - A dependant a Leg holds (its `state` running, with an `owner`) → ask, and never write it or defer A alone.\n' +
    '  - Then retire it: `git -C <repoPath> worktree remove -f -f <repoPath>/.claude/worktrees/<slug>`, `gh pr close <pr> --delete-branch`, ' +
    '`git -C <repoPath> update-ref -d refs/integration-anchor/<inputs.branch> <X>`.', ['r-defer'], 'retire')
})
test('control: a description without the Chorus Stage fails r-scope', () => {
  only('repair', ' + the execute engine + the Chorus Stage.\'', ' + the execute engine.\'', ['r-scope'], 'description')
})
test('control: a Scope without create_thread fails r-scope', () => {
  only('repair', 'and the Chorus Stage\'s `list_sessions` and\n`create_thread`, which starts a new Session.', 'and the Chorus Stage\'s `list_sessions`.',
    ['r-scope'], 'scope')
})
test('control: a binding that makes a task call fails r-scope', () => {
  only('repair', 'A serial chain (§ 7) makes no task call.', 'A serial chain (§ 7) makes a task call.', ['r-scope'], 'binding')
})
test('control: leg.py begin in § 7 fails r-allow only', () => {
  only('repair', '**(a) Diagnose.** Show status § 5\'s report:', '**(a) Diagnose.** Run `leg.py begin`, then show status § 5\'s report:', ['r-allow'], 'begin')
})
test('control: a Notes line written by § 7 fails r-notes', () => {
  only('repair', 'its rows leave (ready, completable or stuck), and (e) restarts it.',
    'its rows leave (ready, completable or stuck), and (e) restarts it. Record it as `- <YYYY-MM-DD> repair: [[<rollout>]] halt cleared`.',
    ['r-notes'], 'notes')
})
test('control: a Complete whose failed score stops the ceremony fails l-score', () => {
  only('legs', 'A non-zero exit never stops the ceremony.', 'A non-zero exit stops the ceremony.', ['l-score'], 'score')
})
test('control: a Clean-up archive with no roster source fails l-cleanup only', () => {
  only('legs', '`leads the Rollout <rollout>`', '`legs[].session`', ['l-cleanup'], 'source')
})
test('control: a Clean-up archive after step 5 fails l-cleanup only', () => {
  const lines = real.legs.split('\n')
  const i = lines.findIndex((l) => l.startsWith('**The Clean-up archive (Chorus ADR 0117 d8).**'))
  const i5 = lines.findIndex((l) => l.startsWith('5. `/thread:close`'))
  assert.ok(i > 0 && i5 > i, 'control setup: the Clean-up paragraph before step 5')
  const moved = [...lines.slice(0, i), ...lines.slice(i + 2, i5 + 1), '', lines[i], ...lines.slice(i5 + 1)].join('\n')
  const { fails, details } = check({ ...real, legs: moved })
  assert.deepEqual(fails, ['l-cleanup'], details.join('\n'))
})
test('control: a reply turn ending on its own line fails l-cleanup only', () => {
  only('legs', 'the banner its Complete turn ended on', 'its own closing line', ['l-cleanup'], 'reply')
})
test('control: repair § 1\'s incomplete Stop that drops after its schedule run fails r-cleanup only', () => {
  only('repair', "run § 7's **A chain repair drops**, then `/thread:schedule --tasks <its tasks>`.",
    "then `/thread:schedule --tasks <its tasks>`; then § 7's **A chain repair drops**.", ['r-cleanup'], 'pointer')
})
test('control: an allow-list without message_companion fails r-cleanup only', () => {
  only('repair', ', `create_thread` and `message_companion` (`want: archive` only, § 7\'s **A chain repair drops**).', ' and `create_thread`.',
    ['r-cleanup'], 'allow')
})
test('control: a template that scores nowhere fails l-score', () => {
  only('template', '3. Score the chain: run `close-score.py --rollout <this note> --close completion`', '3. Score the chain by hand', ['l-score'], 'template')
})

// p71-1 (ADR 0090): each new rule's control, one row per broken text: [what it does, file, from, to, the one rule that fails].
const P71_CONTROLS = [
  ['S15 naming another state', 'status', '- S15 `empty` →', '- S15 `stuck` →', 's-order'],
  ['a Hold block that schedules no unbuilt wait', 'status', ': nothing is building it:\n    /thread:schedule --tasks <on>`', '`', 's-wait'],
  ['a Hold block with no cycle pointer', 'status', 'the two\n  wait on each other and no wait ends it', 'the two wait', 's-wait'],
  ['a Restart that reads a hold cycle as a wait', 'status',
    '  With `restart.cycle` set (ADR 0090 d3; CONTEXT.md **Hold cycle**), that blocker reads "a hold cycle: [[<a>]] and\n  [[<b>]] wait on each other; no wait ends it: `/thread:repair [[<rollout>]]`" instead, naming each chain it lists.\n',
    '', 's-wait'],
  ['S12 asking him about a chain that only waits', 'status', 'nothing is yours; it is listed again by itself when they land', 'repair it', 's-wait'],
  ['S13 waiting its turn on a hold cycle', 'status', 'with `restart.cycle` set, `/thread:repair [[<rollout>]]` instead:', 'with a cycle, wait:', 's-wait'],
  ['repair § 1 without the empty Stop', 'repair', '- `chain` `empty` on a `shape: serial` note', '- `chain` `stuck` on a `shape: serial` note', 'r-empty'],
  ['A wait scheduling a broken dependency', 'repair', 'Never `/thread:schedule` for it.', 'Then `/thread:schedule --tasks <on>`.', 'r-wait'],
  ['A wait scheduling a task he filed (p83-1)', 'repair', 'Only an\n    `unstarted` line schedules.', 'Any line schedules.', 'r-wait'],
  ['A wait whose read the allow-list lacks (p83-1)', 'repair', '`leg.py status`, `unfinished-rollout.py awaited` (read-only, **A', '`leg.py status` (read-only, **A', 'r-allow'],
  ['A wait with no hop to the hold cycle', 'repair',
    'When its `restart.cycle` lists this rollout, go to **A hold cycle** below with that chain as the listed one.\n    ', '', 'r-wait'],
  ['(a) without the hold-cycle hop', 'repair',
    ' With `restart.cycle` set (a hold cycle through this chain, ADR 0090 d3), go to\n**A hold cycle** below first, before (b) to (e).', '', 'r-cycle'],
  ['a hold cycle scheduled again as two chains', 'repair', 'to schedule\nthem as one chain, so the dependency is a row order.', 'for each.', 'r-cycle'],
]
test('controls: each broken p71-1 text fails its own rule only', () => {
  for (const [label, key, from, to, rule] of P71_CONTROLS) only(key, from, to, [rule], label)
})
