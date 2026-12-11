// The Away state file is a cross-repo contract (p28-1, Chorus ADR 0104 d6): Chorus writes ~/.config/thread/away.json
// and reconcile-rollout.py `next` reads it, so skills/execute/away.md (the spec a writer's builder reads) must say what
// the code does. This guards the drift between the two, and the prose that says what holds a queued task back:
//   keys        away.md's key table lists exactly AWAY_KEYS, in order, then the optional AWAY_CAP_KEY (p29-8) and
//               AWAY_EXPECTED_KEY (p65-4), the last row
//   path        away.md names `~/.config/thread/away.json`, the code's AWAY_FILE_REL under the home dir
//   staleness   away.md's stale tests say 24 h and 5 minutes, the code's AWAY_STALE_AFTER and AWAY_FUTURE_SKEW,
//               and its size limit 64 KiB, AWAY_MAX_BYTES
//   default     away.md's default is Trickle <DEFAULT_TRICKLE>, in its readings and its no-writer default, and
//               score.py's DEFAULT_TRICKLE copy (p28-7, the nights) is the same
//   refresh     the writer rewrites the file at least once every 24 h while a state holds
//   until       the `until` row says what it means in both states (it names not Away)
//   morning     the `morning` row is local wall-clock time
//   serial      serial rollouts are outside the count, said with its reason
//   warn        away.md's WARN line is the code's: AWAY_WARN, then `<stale|unreadable>: <why>`, then the reading
//   hold-back   every "only … holds one back" claim names the Trickle, the Away cap in its place while Away (ADR
//               0049) and (p28-2) the last starts, toward the Morning or (p65-4) an expected return: the rollout
//               template's, schedule § 5's and CONTEXT.md's **Queue**
//   glossary    CONTEXT.md has **Trickle**, **Away** and (p28-2) **Last starts** entries, each citing its Chorus ADR 0104
//               decision (d2, d3, d4)
//   restart     § The Trickle says a restart waits on the ceiling alone, never `slotLimit`, and that a new start counts
//               every in_progress task of this rollout, live or stalled (the round-1 respawn deadlock)
//   no-lead     (p28-4) § The Trickle's **A lead's lease.** says how a rollout with no lead stops holding the Trickle for
//               nobody: the lease at the code's LEASE_DIR_REL, the one lapse phrase with the code's LEASE_LAPSE minutes
//               (CONTEXT.md's **Lease** says the same), a standing room stop keeping it, a rollout with no lease file
//               still counting with Lachy's `paused:` remedy, and the Codex `--gated` residual
//   sample      § Without a writer's hand-written `until` is the next 09:00 strictly after now, never tomorrow's always
//   away-cap    § Away (p29-8, ADR 0049) states the code's AWAY_CAP_DEFAULT and its lift above the Trickle, the
//               AWAY_CAP_PREFIX hold line, that it never halts, the meant wait and a dead lead's room (held until its
//               lease lapses, p28-4); run_record.py's idle-slots enum holds hold-away-cap
//   older-reader  an engine snapshot from before p29-8 (ADR 0043) ignores `away_cap`: the live AWAY_KEYS equals the
//               frozen p28-1 reader's (tests/fixtures/away-state/p28-1-reader.py), AWAY_CAP_KEY is never one of them,
//               and away.md says an older snapshot ignores the key; likewise (p65-4) AWAY_EXPECTED_KEY, which a
//               snapshot from before p65-4 ignores as an extra key
//   last-starts (p28-2) § The last starts states the code's numbers (LAST_START_FALLBACK, LAST_START_MIN_RUNS,
//               LAST_START_HISTORY, LAST_START_HORIZON) and its reason prefix, that `until` must be the Morning, that
//               restarts and revises are exempt and that the hold never halts; score.py's LAST_START_FALLBACK_MS and
//               LAST_START_MIN_RUNS copies (p28-7, the nights' classification) equal the code's; (p65-4) toward an
//               expected return, the code's LAST_START_FALLBACK_RETURN, both its hold forms, that a null or past
//               `expected` holds nothing toward it, that the reader adds no grace, and the `expected` target bullet
//   night-record (p28-2) § The night record names the code's NIGHT_KINDS, run_record.py's KINDS holds each, and
//               reflect's score.py skips the same NIGHT_KINDS (a night line is never a task's call activity); (p65-4)
//               a hold toward an expected return off the Morning's hour writes no night line
//   heat        § Heat (p31-4, estate ADR 0009 d5) names the `heat: the Mac is hot (<name>)` reason the code builds from its
//               HEAT_PREFIX, `slotLimit` 0 Away too, that it never halts, and the THREAD_HEAT_LEVEL pin; CONTEXT.md's
//               **Stalled rollout** names the Heat hold among the meant waits, so a hot spell never reads as a stall
//   claim       § The Trickle's *Trickle claims* (p28-3) states the code's TRICKLE_CLAIM_TTL, names its TRICKLE_LOCK and
//               TRICKLE_CLAIMS files and quotes its TRICKLE_WARN prefix, says the § 4 stamp consumes a claim, that a
//               claim whose rollout note is missing from the walk still counts (it fails safe), and (p28-8) that `next`
//               claims each seeded revise step 1.2 launches, with the code's TRICKLE_CLAIM_REVISE as its `kind`, and
//               that a lasting disagreement re-claims it with a fresh `at`; the old "a claim under a lock is a later
//               task's" and the old "but is not itself claimed" residual are gone
//   fair-share  (p28-5) § The Trickle's *A fair share* states the code's TRICKLE_WAIT_TTL and the allocation order
//               (fewest held, then served least recently), *The limit* names the places kept and *The hold* their
//               `kept for` suffix (the code builds `kept for [[<rollout>]]`); the old "A fair share or a first start is
//               a later task's" is gone
//   wake        (p28-9) § The Trickle's *A waiting lead re-checks sooner* states the code's TRICKLE_WOKEN_KEYS, the
//               trickle wait's TRICKLE_WAKE_POLL, TRICKLE_WAKE_TIMEOUT, TRICKLE_WAKE_EXIT and TRICKLE_WAKE_NONE, its
//               baseline (a `next`'s lease, never a `record-entry`'s), that it takes no lock and writes nothing, that
//               the file stays at version 1 and *Trickle claims* names its `woken` list; *Why not a shorter heartbeat*
//               counts the wait's own idle turns (about two per 20 minutes, against four for `*/5`); *What does not
//               wake it* names a heat-held waiter (step 1.6 launches no wait on a `heat:` turn) and *The bound* and *A
//               morning launch* give the 20-second wake only while the trickle wait runs; CONTEXT.md's Fair share entry
//               bolds **trickle wait** with its verb and says the Heat hold runs none; the old "a sooner re-check while
//               waiting is [[…p28-9…]]'s" is gone
// One function (checkAway) returns named failures, so the real files and each control (one mutation, exactly its
// rule) run through identical logic. Reads files only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collapse, read } from '../lib/contract-text.mjs'

const real = {
  away: read('skills/execute/away.md'),
  code: read('skills/execute/scripts/reconcile-rollout.py'),
  runRecord: read('skills/_shared/scripts/run_record.py'),
  score: read('skills/reflect/scripts/score.py'),
  template: read('skills/schedule/rollout-template.md'),
  schedule: read('skills/schedule/SKILL.md'),
  context: read('CONTEXT.md'),
  older: read('tests/fixtures/away-state/p28-1-reader.py'),
}

const grab = (text, re) => (text.match(re) ?? [])[1]
// The `## Name` section of a markdown text, to the next `## ` heading.
function h2(text, name) {
  const lines = text.split('\n')
  const i = lines.findIndex((l) => l === `## ${name}`)
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^## /.test(l))
  return lines.slice(i, j < 0 ? undefined : j).join('\n')
}
// A CONTEXT.md glossary entry: its `- **Name** —` line through the line before the next `- **` entry.
function entry(text, name) {
  const lines = text.split('\n')
  const i = lines.findIndex((l) => l.startsWith(`- **${name}** —`))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^- \*\*|^#/.test(l))
  return collapse(lines.slice(i, j < 0 ? undefined : j).join('\n'))
}

const keysOf = (text) => (grab(text, /^AWAY_KEYS = \(([^)]*)\)/m) ?? '').match(/"[^"]*"/g)?.map((s) => s.slice(1, -1)) ?? []

function checkAway({ away, code, runRecord, score, template, schedule, context, older }) {
  const fails = []
  const keys = keysOf(code)
  const capKey = grab(code, /^AWAY_CAP_KEY = "([^"]*)"/m)
  const expectedKey = grab(code, /^AWAY_EXPECTED_KEY = "([^"]*)"/m)
  const capDefault = grab(code, /^AWAY_CAP_DEFAULT = (\d+)/m)
  const capPrefix = grab(code, /^AWAY_CAP_PREFIX = "([^"]*)"/m)
  const fileRel = grab(code, /^AWAY_FILE_REL = "([^"]*)"/m)
  const staleH = grab(code, /^AWAY_STALE_AFTER = timedelta\(hours=(\d+)\)/m)
  const skewM = grab(code, /^AWAY_FUTURE_SKEW = timedelta\(minutes=(\d+)\)/m)
  const maxKiB = grab(code, /^AWAY_MAX_BYTES = (\d+) \* 1024$/m)
  const trickle = grab(code, /^DEFAULT_TRICKLE = (\d+)/m)
  const warn = grab(code, /^AWAY_WARN = "([^"]*)"/m)
  const warnPrint = code.split('\n').find((l) => l.includes('print(f"{AWAY_WARN} ')) ?? ''
  const file = h2(away, 'The state file')
  const reading = collapse(h2(away, 'Reading it'))
  const trickleS = collapse(h2(away, 'The Trickle'))
  const rows = file.split('\n').filter((l) => /^\| `[^`]+` \|/.test(l))
  const row = (k) => collapse(rows.find((l) => l.startsWith(`| \`${k}\` |`)) ?? '')

  if (!keys.length || !capKey || !expectedKey ||
    JSON.stringify(rows.map((l) => l.match(/^\| `([^`]+)`/)[1])) !== JSON.stringify([...new Set([...keys, capKey, expectedKey])])) fails.push('keys')

  if (fileRel !== '.config/thread/away.json' || !collapse(file).includes('The file is `~/.config/thread/away.json`, under the home dir')) {
    fails.push('path')
  }

  if (!staleH || !skewM || !maxKiB || !reading.includes(`\`written_at\` is more than ${staleH} h before now`) ||
    !reading.includes(`\`written_at\` is more than ${skewM} minutes after now`) || !reading.includes('`until` is at or before now') ||
    !collapse(file).includes(`read as at most ${maxKiB} KiB of UTF-8`)) fails.push('staleness')

  // score.py's DEFAULT_TRICKLE (p28-7: the nights' day Trickle with no slot-taken cap) is the code's too.
  if (!trickle || !reading.includes(`Not Away, Trickle ${trickle}.`) ||
    !collapse(h2(away, 'Without a writer')).includes(`a combined Trickle of ${trickle}, nights included`) ||
    grab(score ?? '', /^DEFAULT_TRICKLE = (\d+)$/m) !== trickle) fails.push('default')

  if (!collapse(file).includes('rewrite it at least once every 24 h while a state holds')) fails.push('refresh')

  if (!/Not Away: /.test(row('until')) || !/\. Away: /.test(row('until')) || !row('until').includes('a passed `until` reads stale')) {
    fails.push('until')
  }

  if (!row('morning').includes('local wall-clock time')) fails.push('morning')

  if (!trickleS.includes('**Serial rollouts are outside the count.** A Leg') || !trickleS.includes('`next` never runs for a serial rollout')) {
    fails.push('serial')
  }

  const warnLine = away.split('\n').find((l) => l.startsWith('`WARN: ')) ?? ''
  // The number is the default rule's; this one pins the line's shape, so each control fails exactly one rule.
  if (!warn || !/^`.* — read as not Away, Trickle \d+`$/.test(warnLine) ||
    !warnLine.startsWith(`\`${warn} <stale|unreadable>: <why> — read as not Away, Trickle `) ||
    !warnPrint.includes('— read as not Away, Trickle {DEFAULT_TRICKLE}')) fails.push('warn')

  const tmplQueue = collapse(template.split('\n').find((l) => l.startsWith('Tasks run in parallel up to `parallel_ceiling`')) ?? '')
  const sched5 = collapse(schedule.split('\n').find((l) => l.startsWith('The rollout is a queue (ADR 0030 decision 1)')) ?? '')
  const awayClause = "holds one back (while Lachy is Away, the Away cap does in the Trickle's place, ADR 0049"
  const LAST_BACK = 'toward the Morning or an expected return while Away, the last starts too)'
  if (!/a Solo task or, by day, the Trickle \(.*Chorus ADR 0104; execute `away\.md`\) holds one back/.test(tmplQueue) ||
    !sched5.includes('only a dependency, a Solo task or, by day, the Trickle (Chorus ADR 0104; execute `away.md`) holds one back') ||
    !entry(context, 'Queue').includes('**Solo** task and, by day, the **Trickle**') ||
    !tmplQueue.includes(awayClause) || !sched5.includes(awayClause) ||
    !entry(context, 'Queue').includes('Away, by the **Away cap** instead of the Trickle (ADR 0049)') ||
    !tmplQueue.includes(LAST_BACK) || !sched5.includes(LAST_BACK) ||
    !entry(context, 'Queue').includes('and, toward the Morning or an expected return, the **Last starts**')) fails.push('hold-back')

  if (!entry(context, 'Trickle').includes('(Chorus ADR 0104 d2)') || !entry(context, 'Away').includes('(Chorus ADR 0104 d3)') ||
    !entry(context, 'Last starts').includes('(Chorus ADR 0104 d4)') || !entry(context, 'Night record').includes('_Avoid_: night log')) {
    fails.push('glossary')
  }

  if (!trickleS.includes('**A restart waits on the ceiling alone.**') || !trickleS.includes('never by `slotLimit`') ||
    !trickleS.includes('counting every `in_progress` task of this rollout, live or stalled')) fails.push('restart')

  // no-lead (p28-4): the lease's path and its lapse are the code's, read from it, and the lapse is said in one phrase in
  // § The Trickle and in CONTEXT.md's **Lease**, so a change on any side fails.
  const leaseDir = grab(code, /^LEASE_DIR_REL = "([^"]*)"/m)
  const lapseM = grab(code, /^LEASE_LAPSE = timedelta\(minutes=(\d+)\)/m)
  const lapseIn = (s) => grab(s, /lapses (\d+) minutes after its last write, or after the Mac's latest boot or wake if later/)
  if (!trickleS.includes("**A lead's lease.**") || !leaseDir || !trickleS.includes(`\`~/${leaseDir}/<rollout>.json\``) ||
    !lapseM || lapseIn(trickleS) !== lapseM || lapseIn(entry(context, 'Lease')) !== lapseM ||
    !trickleS.includes('A standing room stop keeps it') || !trickleS.includes('A rollout with no lease file still counts') ||
    !trickleS.includes('stamping it `paused:`') || !trickleS.includes('takes it out of the count at once') ||
    !trickleS.includes('a Codex session-driven `--gated` run')) fails.push('no-lead')

  const heatS = collapse(h2(away, 'Heat'))
  if (grab(code, /^HEAT_PREFIX = "([^"]*)"/m) !== 'heat:' || !code.includes('f"{HEAT_PREFIX} the Mac is hot ({heat[\'name\']})"') ||
    !heatS.includes('`heat: the Mac is hot (<name>)`') || !heatS.includes('At heavy or worse `slotLimit` is 0') ||
    !heatS.includes('It holds Away too') || !heatS.includes('**It never halts.** A row the heat holds could start once the Mac cools') || !heatS.includes('`THREAD_HEAT_LEVEL`') ||
    !entry(context, 'Stalled rollout').includes('the Heat hold')) fails.push('heat')

  const writer = h2(away, 'Without a writer')
  if (!writer.includes('until = now.replace(hour=9, minute=0, second=0, microsecond=0)') ||
    !writer.includes('if until <= now:\n    until += datetime.timedelta(days=1)') ||
    /now \+ datetime\.timedelta\(days=1\)/.test(writer)) fails.push('sample')

  const awayS = collapse(h2(away, 'Away'))
  const idleEnum = ((runRecord ?? '').match(/"idle-slots": \(False, \{"reason": _enum\(([^)]*)\)/) ?? [])[1] ?? ''
  if (!capDefault || !capPrefix || !awayS.includes(`With the key absent the built-in is ${capDefault}:`) ||
    !awayS.includes('lifts the built-in to `trickle` + 1, so the Away cap is always above the Trickle') ||
    !awayS.includes(`\`${capPrefix} <running>/<A> tasks running on this Mac\`, and it never halts`) ||
    !awayS.includes('a rollout the Away cap alone holds is a meant wait, never Stalled (ADR 0048)') ||
    !awayS.includes("the Run record's `idle-slots` reads `hold-away-cap`") ||
    !awayS.includes('holds its Away-cap room until its lease lapses, the Watchdog recovers it (ADR 0048) or Lachy pauses it') ||
    !awayS.includes('the Companion has no pause') ||
    !/"hold-away-cap"/.test(idleEnum)) fails.push('away-cap')

  const frozen = keysOf(older)
  if (!frozen.length || JSON.stringify(frozen) !== JSON.stringify(keys) || keys.includes(capKey) || keys.includes(expectedKey) ||
    !collapse(file).includes('An engine snapshot from before it ignores it as an extra key and runs Away to each rollout\'s own ceiling (ADR 0043)') ||
    !collapse(file).includes('An engine snapshot from before p65-4 ignores `expected` as an extra key') ||
    !collapse(file).includes('The first five keys are required, and `away_cap` and `expected` are optional. Extra keys are ignored')) fails.push('older-reader')

  // last-starts: the numbers and the prefix are the code's, read from it, so a change on either side fails; score.py's
  // copies (p28-7: the nights' classification, LAST_START_FALLBACK_MS and LAST_START_MIN_RUNS) equal them.
  const fallbackH = grab(code, /^LAST_START_FALLBACK = timedelta\(hours=(\d+)\)/m)
  const retM = grab(code, /^LAST_START_FALLBACK_RETURN = timedelta\(minutes=(\d+)\)/m)   // p65-4: toward an expected return
  const minRuns = grab(code, /^LAST_START_MIN_RUNS = (\d+)/m)
  const historyD = grab(code, /^LAST_START_HISTORY = timedelta\(days=(\d+)\)/m)
  const horizonH = grab(code, /^LAST_START_HORIZON = timedelta\(hours=(\d+)\)/m)
  const prefix = grab(code, /^LAST_START_PREFIX = "([^"]*)"/m)
  const lastS = collapse(h2(away, 'The last starts'))
  if (!fallbackH || !retM || !minRuns || !historyD || !horizonH || !prefix ||
    grab(score ?? '', /^LAST_START_FALLBACK_MS = (\d+) \* HOUR$/m) !== fallbackH ||
    grab(score ?? '', /^LAST_START_MIN_RUNS = (\d+)$/m) !== minRuns ||
    !lastS.includes(`With no history its length is ${fallbackH} h: it starts until exactly ${fallbackH} h before M.`) ||
    !lastS.includes(`with at least ${minRuns} past runs. Fewer than ${minRuns} is no history.`) ||
    !lastS.includes(`falls in the last ${historyD} days`) ||
    !lastS.includes(`at most ${horizonH} h ahead (now < M <= now + ${horizonH} h)`) ||
    !lastS.includes(`\`${prefix} <kind> usually takes <N> min (median of <k> past runs), past the Morning at <HH:MM>\``) ||
    !lastS.includes(`\`${prefix} no history for <kind> (<k> past runs, ${minRuns} needed), none starts in the ${fallbackH} h before the Morning at <HH:MM>\``) ||
    !lastS.includes('its `until` is the Morning: read in local wall-clock time') ||
    // p65-4: toward an expected return (Chorus ADR 0128), its fallback, its two hold forms, a null or past one, the grace
    !lastS.includes(`Toward an expected return off the Morning's hour, with no history its length is ${retM} min: it starts until exactly ${retM} min before M.`) ||
    !lastS.includes(`\`${prefix} <kind> usually takes <N> min (median of <k> past runs), past the expected return at <HH:MM>\``) ||
    !lastS.includes(`\`${prefix} no history for <kind> (<k> past runs, ${minRuns} needed), none starts in the ${retM} min before the expected return at <HH:MM>\``) ||
    !lastS.includes('A null `expected`, or one at or before now, holds nothing toward it') ||
    !lastS.includes('This reader adds no grace of its own') ||
    !lastS.includes('its `expected` is a stamp, not null') ||
    !lastS.includes('Restarts are exempt: a stalled `in_progress` task, a set-aside task handed back and a seeded revise') ||
    !lastS.includes('**It never halts.** While any row reads `last start:`')) fails.push('last-starts')

  // night-record: NIGHT_KINDS are the three, each named in § The night record and each one of run_record.py's KINDS,
  // and score.py's NIGHT_KINDS (the lines its pair() skips) are the same three.
  const kindsOf = (text) => (grab(text ?? '', /^NIGHT_KINDS = \(([^)]*)\)/m) ?? '').match(/"[^"]*"/g)?.map((s) => s.slice(1, -1)) ?? []
  const nightKinds = kindsOf(code)
  const nightS = h2(away, 'The night record')
  if (JSON.stringify(nightKinds) !== JSON.stringify(['away-night', 'last-start-held', 'ran-past-morning']) ||
    JSON.stringify(kindsOf(score)) !== JSON.stringify(nightKinds) ||
    nightKinds.some((k) => !nightS.includes(`- \`${k}\` `) || !(runRecord ?? '').includes(`    "${k}": (`)) ||
    !collapse(nightS).includes("A hold toward an expected return off the Morning's hour writes no night line")) fails.push('night-record')

  // mac-holds (p28-6): score.py's MAC_HOLDS keys (the Mac-wide holds it scores as their own excluded kinds) hold the
  // Trickle, the Away cap, the Heat hold and the last starts (p28-7), and each is a reason of run_record.py's idle-slots enum (hold-away-cap's
  // place in the enum is the away-cap rule's, so each control fails one rule).
  const macHolds = [...(grab(score ?? '', /^MAC_HOLDS = \{([\s\S]*?)^\}/m) ?? '').matchAll(/^ {4}"([^"]+)":/gm)].map((m) => m[1])
  if (!['hold-trickle', 'hold-away-cap', 'hold-heat', 'hold-last-start'].every((k) => macHolds.includes(k)) ||
    macHolds.some((k) => k !== 'hold-away-cap' && !idleEnum.includes(`"${k}"`))) fails.push('mac-holds')

  // claim (p28-3): the TTL, the two file names and the WARN prefix are the code's, read from it, so a change on either
  // side fails.
  const ttlM = grab(code, /^TRICKLE_CLAIM_TTL = timedelta\(minutes=(\d+)\)/m)
  const lockFile = grab(code, /^TRICKLE_LOCK = "([^"]*)"/m)
  const claimsFile = grab(code, /^TRICKLE_CLAIMS = "([^"]*)"/m)
  const claimWarn = grab(code, /^TRICKLE_WARN = "([^"]*)"/m)
  const reviseKind = grab(code, /^TRICKLE_CLAIM_REVISE = "([^"]*)"/m)
  if (!ttlM || !lockFile || !claimsFile || !claimWarn || !reviseKind ||
    !trickleS.includes(`A claim lives ${ttlM} minutes from its \`at\``) ||
    !trickleS.includes(`\`${lockFile}\``) || !trickleS.includes(`\`${claimsFile}\``) ||
    !trickleS.includes(`\`${claimWarn} `) ||
    !trickleS.includes("A claim is consumed by its task's § 4 stamp") ||
    !trickleS.includes('and so does one whose rollout note is missing from the walk') ||
    // p28-8: a seeded revise is claimed, `kind: <TRICKLE_CLAIM_REVISE>`, and a lasting disagreement re-claims it
    !trickleS.includes(`\`kind: ${reviseKind}\``) ||
    !trickleS.includes('and one per seeded revise step 1.2 launches') ||
    !trickleS.includes('is claimed again, with a fresh `at`') ||
    trickleS.includes('but is not itself claimed') ||
    trickleS.includes("A claim under a lock is a later task's.")) fails.push('claim')

  // fair-share (p28-5): the record's TTL is the code's, read from it, so a change on either side fails; the allocation
  // order and the limit's and the hold's wording are the doc's.
  const waitM = grab(code, /^TRICKLE_WAIT_TTL = timedelta\(minutes=(\d+)\)/m)
  const keptFor = 'kept for " + ", ".join(f"[[{n}]]" for n in kept)'   // the builder of the hold's suffix
  if (!waitM || !code.includes(keptFor) ||
    !trickleS.includes(`A waiting record lives ${waitM} minutes from its \`at\``) ||
    !trickleS.includes('fewest, then was served least recently') ||
    !trickleS.includes('less the places kept for waiting rollouts') ||
    !trickleS.includes('`, <k> kept for [[<rollout>]]') ||
    trickleS.includes("A fair share or a first start is a later task's.")) fails.push('fair-share')

  // wake (p28-9): the wake's keys and the trickle wait's poll, timeout and exit codes are the code's, read from it, so a
  // change on either side fails; the baseline, the lock-free read and the file's version are the doc's.
  const wokenKeys = (grab(code, /^TRICKLE_WOKEN_KEYS = \(([^)]*)\)/m) ?? '').match(/"[^"]*"/g)?.map((x) => x.slice(1, -1)) ?? []
  const pollS = grab(code, /^TRICKLE_WAKE_POLL = (\d+)\.0 /m)
  const timeoutS = grab(code, /^TRICKLE_WAKE_TIMEOUT = (\d+)\.0 /m)
  const wakeExit = grab(code, /^TRICKLE_WAKE_EXIT = (\d+) /m)
  const wakeNone = grab(code, /^TRICKLE_WAKE_NONE = (\d+) /m)
  if (!wokenKeys.length || !pollS || !timeoutS || !wakeExit || !wakeNone ||
    !trickleS.includes(`\`{${wokenKeys.join(', ')}}\``) ||
    !trickleS.includes(`reads \`trickle-claims.json\` every ${pollS} seconds`) ||
    !trickleS.includes(`after ${timeoutS} seconds`) || !trickleS.includes(`${wakeExit} after`) ||
    !trickleS.includes(`${wakeNone} with nothing to wait for`) ||
    !trickleS.includes("its last `next`'s lease (`by: next`)") || !trickleS.includes("never a `record-entry`'s") ||
    !trickleS.includes('takes no lock and writes nothing') ||
    !trickleS.includes('The file stays at `version: 1`') ||
    !trickleS.includes('"woken": […]') ||
    !trickleS.includes('takes about two such turns per 20 minutes, twice the tick alone\'s, against four times for `*/5`') ||
    !trickleS.includes("A heat-held waiter misses even a giver's wake: step 1.6 launches no trickle wait on a `heat:` row") ||
    !trickleS.includes("once a lead on this engine keeps the place while W's trickle wait runs") ||
    !trickleS.includes('of the place kept for it while its trickle wait runs') ||
    !entry(context, 'Fair share').includes('**trickle wait** (`trickle-wait`, read-only)') ||
    !entry(context, 'Fair share').includes('one the **Heat hold** holds runs none') ||
    trickleS.includes('a sooner re-check while waiting is')) fails.push('wake')

  return fails
}

test('away.md, the code that reads the file and the hold-back prose agree', () => {
  assert.deepEqual(checkAway(real), [])
})

// ---- controls: each mutates one place and must fail with exactly its rule ---------------------------------------

const RULES = ['keys', 'path', 'staleness', 'default', 'refresh', 'until', 'morning', 'serial', 'warn', 'hold-back', 'glossary',
  'restart', 'no-lead', 'sample', 'away-cap', 'older-reader', 'last-starts', 'night-record', 'heat', 'mac-holds', 'claim',
  'fair-share', 'wake']
const CONTROLLED = new Set()
function edit(text, from, to) {
  assert.ok(text.includes(from), `control setup: ${from.slice(0, 80)} not found`)
  return text.replace(from, to)
}
const only = (key, from, to, rule, label) => {
  CONTROLLED.add(rule)
  assert.deepEqual(checkAway({ ...real, [key]: edit(real[key], from, to) }), [rule], label)
}

test('control: a key the code reads that the table lacks, or a reordered table, fails keys', () => {
  // A sixth required key in both readers (the frozen one too, so older-reader still holds): only the table lags.
  const six = ['AWAY_KEYS = ("away", "until", "morning", "trickle", "written_at")',
    'AWAY_KEYS = ("away", "until", "morning", "trickle", "written_at", "evening")']
  CONTROLLED.add('keys')
  assert.deepEqual(checkAway({ ...real, code: edit(real.code, ...six), older: edit(real.older, ...six) }), ['keys'], 'a sixth key')
  only('code', 'AWAY_CAP_KEY = "away_cap"', 'AWAY_CAP_KEY = "night_cap"', 'keys', 'another optional key')
  const t = real.away.split('\n').find((l) => l.startsWith('| `trickle` |'))
  const m = real.away.split('\n').find((l) => l.startsWith('| `morning` |'))
  only('away', `${m}\n${t}`, `${t}\n${m}`, 'keys', 'reordered')
  const c = real.away.split('\n').find((l) => l.startsWith('| `away_cap` |'))
  only('away', `${c}\n`, '', 'keys', 'no away_cap row')
  const w = real.away.split('\n').find((l) => l.startsWith('| `written_at` |'))
  only('away', `${w}\n${c}`, `${c}\n${w}`, 'keys', 'away_cap not after the five')
  // p65-4: the optional `expected`, the table's last row
  only('code', 'AWAY_EXPECTED_KEY = "expected"', 'AWAY_EXPECTED_KEY = "returning"', 'keys', 'another expected key name')
  const e = real.away.split('\n').find((l) => l.startsWith('| `expected` |'))
  only('away', `${e}\n`, '', 'keys', 'no expected row')
  only('away', `${c}\n${e}`, `${e}\n${c}`, 'keys', 'expected not last')
})
test('control: another path fails path', () => {
  only('code', 'AWAY_FILE_REL = ".config/thread/away.json"', 'AWAY_FILE_REL = ".config/chorus/away.json"', 'path', 'code path')
  only('away', 'The file is `~/.config/thread/away.json`', 'The file is `~/.config/chorus/away.json`', 'path', 'doc path')
})
test('control: a stale window the doc does not state fails staleness', () => {
  only('code', 'AWAY_STALE_AFTER = timedelta(hours=24)', 'AWAY_STALE_AFTER = timedelta(hours=36)', 'staleness', '36 h')
  only('code', 'AWAY_FUTURE_SKEW = timedelta(minutes=5)', 'AWAY_FUTURE_SKEW = timedelta(minutes=10)', 'staleness', '10 minutes')
  only('away', '3. `written_at` is more than 5 minutes after now.', '3. `written_at` is after now.', 'staleness', 'no 5 minutes')
  only('code', 'AWAY_MAX_BYTES = 64 * 1024', 'AWAY_MAX_BYTES = 128 * 1024', 'staleness', '128 KiB')
})
test('control: another default fails default', () => {
  only('code', 'DEFAULT_TRICKLE = 2 ', 'DEFAULT_TRICKLE = 3 ', 'default', 'default 3')
  only('score', 'DEFAULT_TRICKLE = 2\n', 'DEFAULT_TRICKLE = 3\n', 'default', 'score.py\'s copy 3')
})
test('control: no 24 h refresh duty fails refresh', () => {
  only('away', 'and rewrite it at least once every 24 h while a state holds', 'and whenever it likes', 'refresh', 'no refresh')
})
test('control: an until row for one state only fails until', () => {
  only('away', ' Not Away: the next Evening\'s hour, or the start of the next Away block.', '', 'until', 'Away only')
})
test('control: a morning in UTC fails morning', () => {
  only('away', 'in local wall-clock time (the Mac\'s system time zone)', 'in UTC', 'morning', 'UTC')
})
test('control: serial rollouts in the count fails serial', () => {
  only('away', '**Serial rollouts are outside the count.**', '**Serial rollouts count too.**', 'serial', 'counted')
})
test('control: a WARN line the code does not print fails warn', () => {
  only('code', 'AWAY_WARN = "WARN: ~/.config/thread/away.json"', 'AWAY_WARN = "WARN: away.json"', 'warn', 'code prefix')
  only('away', '`WARN: ~/.config/thread/away.json <stale|unreadable>: <why> — read as not Away, Trickle 2`',
    '`WARN: ~/.config/thread/away.json <stale|unreadable>: <why>`', 'warn', 'doc tail')
})
test('control: a hold-back claim without the Trickle fails hold-back', () => {
  only('template', ', a Solo task or, by day, the Trickle (the machine-wide count of running Rollout tasks while Lachy is not Away, Chorus ADR 0104; execute `away.md`) holds one back',
    ' or a Solo task holds one back', 'hold-back', 'template')
  only('schedule', 'only a dependency, a Solo task or, by day, the Trickle (Chorus ADR 0104; execute `away.md`) holds one back',
    'only a dependency or a Solo task holds one back', 'hold-back', 'schedule § 5')
  only('context', '**Solo** task and, by day, the **Trickle**, never a shared file', '**Solo** task, never a shared file', 'hold-back', 'CONTEXT Queue')
  only('template', '; toward the Morning or an expected return while Away, the last starts too), never', '), never', 'hold-back', 'template, last starts')
  only('schedule', '; toward the Morning or an expected return while Away, the last starts too).', ').', 'hold-back', 'schedule § 5, last starts')
  only('context', ',\n  and, toward the Morning or an expected return, the **Last starts**;', ';', 'hold-back', 'CONTEXT Queue, last starts')
  only('template', 'toward the Morning or an expected return while Away', 'toward the Morning while Away', 'hold-back', 'template, Morning only')
})
test('control: a hold-back claim without the Away cap fails hold-back', () => {
  const clause = "while Lachy is Away, the Away cap does in the Trickle's place, ADR 0049; "
  only('template', `holds one back (${clause}toward`, 'holds one back (toward', 'hold-back', 'template')
  only('schedule', `holds one back (${clause}toward`, 'holds one back (toward', 'hold-back', 'schedule § 5')
  only('context', '; Away, by the **Away cap** instead of the Trickle (ADR 0049)', '', 'hold-back', 'CONTEXT Queue')
})
test('control: a glossary entry without its ADR fails glossary', () => {
  only('context', 'Chorus sets another (Chorus ADR 0104 d2)', 'Chorus sets another', 'glossary', 'Trickle')
  only('context', '**Parallel ceiling** (Chorus ADR 0104 d3)', '**Parallel ceiling**', 'glossary', 'Away')
  only('context', ' (Chorus\n  ADR 0104 d4). They apply', '. They apply', 'glossary', 'Last starts')
  only('context', '- **Night record** —', '- **Night log** —', 'glossary', 'no Night record entry')
})

test('control: a restart bounded by slotLimit, or starts that skip stalled tasks, fail restart', () => {
  only('away', '**A restart waits on the ceiling alone.**', '**A restart waits on the Trickle too.**', 'restart', 'no heading')
  only('away', 'never by `slotLimit`', 'and by `slotLimit`', 'restart', 'bounded by slotLimit')
  only('away', 'counting every `in_progress` task of this rollout, live or stalled, as every other lead counts them',
    'counting its live tasks only', 'restart', 'stalled tasks uncounted')
})
test('control: no lease, another lapse or path, or no remedy for a lead-less rollout fails no-lead', () => {
  only('away', "**A lead's lease.**", '**Every lead is live.**', 'no-lead', 'no paragraph')
  only('away', '`~/.config/thread/leases/<rollout>.json` under the home dir', '`~/.config/thread/lease.json` under the home dir', 'no-lead', 'another path in the doc')
  only('code', 'LEASE_DIR_REL = ".config/thread/leases"', 'LEASE_DIR_REL = ".local/state/thread/leases"', 'no-lead', 'another path in the code')
  only('away', "A lease lapses 45 minutes after its last write, or after the Mac's latest boot or wake if later:", 'A lease lapses 45 minutes after its last write:', 'no-lead', 'no wake in the doc')
  only('code', 'LEASE_LAPSE = timedelta(minutes=45)', 'LEASE_LAPSE = timedelta(minutes=30)', 'no-lead', 'a 30-minute lapse in the code alone')
  only('context', "it lapses 45 minutes after its last write, or after\n  the Mac's latest boot or wake if later", 'it lapses after 45 minutes of the Mac awake', 'no-lead', 'another lapse phrase in CONTEXT.md')
  only('away', 'A standing room stop keeps it', 'A room stop changes nothing', 'no-lead', 'no room stop')
  only('away', 'A rollout with no lease file still counts', 'A rollout with no lease file leaves the count', 'no-lead', 'no lease file leaves the count')
  only('away', 'stamping it `paused:` (execute', 'leaving it (execute', 'no-lead', 'no paused: remedy')
  only('away', 'takes it out of the count at once', 'takes it out of the count at its lapse', 'no-lead', 'not at once')
  only('away', 'a Codex session-driven `--gated` run', 'a Codex run', 'no-lead', 'no Codex residual')
})
test("control: a hand-written until that is always tomorrow's 09:00 fails sample", () => {
  const w = h2(real.away, 'Without a writer')
  const from = w.slice(w.indexOf('until = now.replace('), w.indexOf('path = os.path.expanduser'))
  only('away', from, 'until = (now + datetime.timedelta(days=1)).replace(hour=9, minute=0, second=0, microsecond=0)\n', 'sample', 'always tomorrow')
})

test('control: § Away without its default, lift, hold, meant wait or dead-lead room fails away-cap', () => {
  only('code', 'AWAY_CAP_DEFAULT = 4 ', 'AWAY_CAP_DEFAULT = 6 ', 'away-cap', 'default 6 in the code')
  only('away', 'With the key absent the built-in is 4:', 'With the key absent the built-in is 6:', 'away-cap', 'default 6 in the doc')
  only('away', 'lifts the built-in to `trickle` + 1, so the Away cap is always above the Trickle', 'keeps the built-in', 'away-cap', 'no lift')
  only('code', 'AWAY_CAP_PREFIX = "away cap:"', 'AWAY_CAP_PREFIX = "night cap:"', 'away-cap', 'another hold prefix')
  only('away', ', and it never halts: a rollout', ', and it halts: a rollout', 'away-cap', 'it halts')
  only('away', 'a meant wait, never Stalled (ADR 0048)', 'Stalled (ADR 0048)', 'away-cap', 'Stalled')
  only('away', "and the Run record's `idle-slots` reads `hold-away-cap`", "and the Run record's `idle-slots` reads `hold-trickle`", 'away-cap', 'hold-trickle in the doc')
  only('away', 'until its lease lapses, the Watchdog recovers it (ADR 0048) or Lachy pauses it', 'until its lead returns', 'away-cap', 'no dead-lead remedy')
  only('away', '; the Companion has no pause', '', 'away-cap', 'no word on the Companion')
  only('runRecord', '"hold-trickle",\n                                           "hold-away-cap", "hold-last-start", "hold-quota"),',
    '"hold-trickle",\n                                           "hold-last-start", "hold-quota"),', 'away-cap', 'the enum without hold-away-cap')
})
test('control: an older snapshot that would refuse the key fails older-reader', () => {
  only('code', 'AWAY_KEYS = ("away", "until", "morning", "trickle", "written_at")',
    'AWAY_KEYS = ("away", "until", "morning", "trickle", "written_at", "away_cap")', 'older-reader', 'away_cap required')
  only('older', 'AWAY_KEYS = ("away", "until", "morning", "trickle", "written_at")',
    'AWAY_KEYS = ("away", "until", "morning", "trickle")', 'older-reader', 'the frozen keys drift')
  only('away', 'An engine snapshot from before it ignores it as an extra key', 'An engine snapshot from before it refuses it', 'older-reader', 'refused')
  only('away', 'The first five keys are required, and `away_cap` and `expected` are optional.', 'All seven keys are required.', 'older-reader', 'required')
  only('away', 'An engine snapshot from before p65-4 ignores `expected` as an extra key', 'An engine snapshot from before p65-4 refuses `expected`',
    'older-reader', 'expected refused by an older snapshot')
})

test('control: a fallback, a run count or a rule the code and § The last starts disagree on fails last-starts', () => {
  only('code', 'LAST_START_FALLBACK = timedelta(hours=2)', 'LAST_START_FALLBACK = timedelta(hours=3)', 'last-starts', 'a 3 h fallback')
  only('away', 'with at least 3 past runs. Fewer than 3 is no history.', 'with at least 4 past runs. Fewer than 4 is no history.', 'last-starts', '4 past runs')
  only('code', 'LAST_START_HISTORY = timedelta(days=30)', 'LAST_START_HISTORY = timedelta(days=60)', 'last-starts', '60 days')
  only('code', 'LAST_START_HORIZON = timedelta(hours=24)', 'LAST_START_HORIZON = timedelta(hours=36)', 'last-starts', 'a 36 h horizon')
  only('code', 'LAST_START_PREFIX = "last start:"', 'LAST_START_PREFIX = "morning:"', 'last-starts', 'another prefix')
  only('score', 'LAST_START_FALLBACK_MS = 2 * HOUR', 'LAST_START_FALLBACK_MS = 3 * HOUR', 'last-starts', 'score.py\'s fallback copy')
  only('score', 'LAST_START_MIN_RUNS = 3', 'LAST_START_MIN_RUNS = 4', 'last-starts', 'score.py\'s run-count copy')
  const l = real.away.split('\n').find((x) => x.startsWith('- its `until` is the Morning:'))
  only('away', l + '\n', '', 'last-starts', 'the until rule dropped')
  only('away', 'Restarts are exempt: a stalled `in_progress` task, a set-aside task handed back and a seeded revise each re-enter a task already begun, and running tasks finish.',
    'Restarts are held too.', 'last-starts', 'no exemption')
  only('away', '**It never halts.** While any row reads `last start:`', '**It halts stuck.** While any row reads `last start:`', 'last-starts', 'it halts')
  // p65-4: toward an expected return
  only('code', 'LAST_START_FALLBACK_RETURN = timedelta(minutes=30)', 'LAST_START_FALLBACK_RETURN = timedelta(minutes=45)', 'last-starts',
    'a 45-minute return fallback in the code')
  only('away', " Toward an expected return off the Morning's hour, with no history its length is 30 min: it starts until exactly 30 min before M.", '',
    'last-starts', 'the return fallback dropped')
  only('away', '`last start: <kind> usually takes <N> min (median of <k> past runs), past the expected return at <HH:MM>`',
    '`last start: <kind> usually takes <N> min (median of <k> past runs), past Lunch at <HH:MM>`', 'last-starts', 'the return hold with history altered')
  only('away', 'A null `expected`, or one at or before now, holds nothing toward it', 'A null `expected` holds everything',
    'last-starts', 'the null sentence dropped')
  only('away', 'This reader adds no grace of its own', 'This reader adds an hour of grace', 'last-starts', 'the grace sentence dropped')
})
test('control: a night kind the doc, the writer or score.py lacks fails night-record', () => {
  only('away', '- `ran-past-morning` `{morning,', '- `ran-past` `{morning,', 'night-record', 'dropped from the doc')
  only('runRecord', '    "ran-past-morning": (', '    "ran-past": (', 'night-record', 'dropped from KINDS')
  only('code', 'NIGHT_KINDS = ("away-night", "last-start-held", "ran-past-morning")', 'NIGHT_KINDS = ("away-night", "last-start-held")',
    'night-record', 'dropped from NIGHT_KINDS')
  only('score', 'NIGHT_KINDS = ("away-night", "last-start-held", "ran-past-morning")', 'NIGHT_KINDS = ("away-night", "last-start-held")',
    'night-record', 'dropped from score.py\'s NIGHT_KINDS')
  only('away', "A hold toward an expected return off the Morning's hour writes no night line", "A hold toward an expected return writes a night line",
    'night-record', 'an expected return writes night lines')
})

test('control: a Heat hold the doc or the code says another way fails heat', () => {
  only('code', 'HEAT_PREFIX = "heat:"', 'HEAT_PREFIX = "hot:"', 'heat', 'another prefix')
  only('away', '`heat: the Mac is hot (<name>)`', '`heat: <name>`', 'heat', 'another reason')
  only('away', 'At heavy or worse `slotLimit` is 0', 'At heavy or worse `slotLimit` is halved', 'heat', 'no slotLimit 0')
  only('away', 'It holds Away too', 'Away lifts it', 'heat', 'Away lifts the hold')
  only('away', '**It never halts.** A row the heat holds', '**It halts.** A row the heat holds', 'heat', 'a Heat hold halts')
  only('away', '`THREAD_HEAT_LEVEL`, an integer from 0 to 4', 'An env var, an integer from 0 to 4', 'heat', 'no pin named')
  only('context', 'the Trickle or the Away cap, the Heat hold, a cool-down.', 'the Trickle or the Away cap, a cool-down.', 'heat', 'a hot spell reads as a stall')
})

test('control: a Mac-wide hold score.py lacks, or one the idle-slots enum lacks, fails mac-holds', () => {
  only('score', '    "hold-trickle": ("hold-trickle",', '    "hold-trickled": ("hold-trickle",', 'mac-holds', 'dropped from MAC_HOLDS')
  only('runRecord', '"hold-trickle",\n', '"hold-trickles",\n', 'mac-holds', 'dropped from the idle-slots enum')
  only('score', '    "hold-last-start": ("hold-last-start",', '    "hold-last-starts": ("hold-last-start",', 'mac-holds',
    'the last starts dropped from MAC_HOLDS')
})

test('control: a Trickle claim the doc or the code says another way fails claim', () => {
  only('code', 'TRICKLE_CLAIM_TTL = timedelta(minutes=20)', 'TRICKLE_CLAIM_TTL = timedelta(minutes=30)', 'claim', 'a 30-minute TTL in the code')
  only('away', 'A claim lives 20 minutes from its `at`', 'A claim lives a while', 'claim', 'no TTL in the doc')
  only('code', 'TRICKLE_LOCK = "trickle.lock"', 'TRICKLE_LOCK = "claims.lock"', 'claim', 'another lock file')
  only('code', 'TRICKLE_CLAIMS = "trickle-claims.json"', 'TRICKLE_CLAIMS = "claims.json"', 'claim', 'another claims file')
  only('code', 'TRICKLE_WARN = "WARN: trickle claims"', 'TRICKLE_WARN = "WARN: claims"', 'claim', 'another WARN prefix')
  only('away', "A claim is consumed by its task's § 4 stamp", 'A claim is consumed by mark-started', 'claim', 'no stamp consumes it')
  only('away', 'and so does one whose rollout note is missing from the walk', 'but one whose rollout note is missing from the walk does not',
    'claim', 'a missing rollout note drops its claims')
  // p28-8: the seeded revise's claim
  only('code', 'TRICKLE_CLAIM_REVISE = "revise"', 'TRICKLE_CLAIM_REVISE = "seeded"', 'claim', 'another revise kind in the code')
  only('away', 'and one per seeded revise step 1.2 launches', 'and none per seeded revise', 'claim', 'no seeded revise claimed')
  only('away', 'is claimed again, with a fresh `at`', 'is claimed once', 'claim', 'no re-claim cost')
  const p = real.away.split('\n').find((l) => l.startsWith('**Trickle claims.**'))
  only('away', p, `${p} A claim under a lock is a later task's.`, 'claim', 'the old sentence back')
  only('away', p, `${p} A seeded revise is bounded by \`slotLimit\`, claims included, but is not itself claimed.`, 'claim',
    'the old residual back')
})

test('control: a fair share the doc or the code says another way fails fair-share', () => {
  only('code', 'TRICKLE_WAIT_TTL = timedelta(minutes=30)', 'TRICKLE_WAIT_TTL = timedelta(minutes=20)', 'fair-share', 'a 20-minute TTL in the code')
  only('away', 'A waiting record lives 30 minutes from its `at`', 'A waiting record lives a while', 'fair-share', 'no TTL in the doc')
  only('away', 'fewest, then was served least recently', 'fewest', 'fair-share', 'no allocation order')
  only('away', 'less the count elsewhere, less the places kept for waiting rollouts, less this rollout',
    'less the count elsewhere, less this rollout', 'fair-share', 'the old room sentence back in The limit')
  only('away', 'either reads on with `, <k> kept for [[<rollout>]], …`', 'either reads on as before', 'fair-share', 'no suffix in The hold')
  only('code', 'kept for " + ", ".join(f"[[{n}]]" for n in kept)', 'kept for " + ", ".join(kept)', 'fair-share', 'no suffix in the code')
  const p = real.away.split('\n').find((l) => l.startsWith('**A morning launch still starts**'))
  only('away', p, `${p} A fair share or a first start is a later task's.`, 'fair-share', 'the old sentence back')
})

test('control: a wake the doc or the code says another way fails wake', () => {
  only('code', 'TRICKLE_WOKEN_KEYS = ("tasksDir", "rollout", "at", "by")', 'TRICKLE_WOKEN_KEYS = ("tasksDir", "rollout", "at", "by", "want")',
    'wake', 'another key in the code')
  only('code', 'TRICKLE_WAKE_POLL = 20.0 ', 'TRICKLE_WAKE_POLL = 30.0 ', 'wake', 'a 30-second poll in the code')
  only('code', 'TRICKLE_WAKE_TIMEOUT = 1200.0 ', 'TRICKLE_WAKE_TIMEOUT = 1700.0 ', 'wake', 'a 1700-second timeout in the code')
  only('code', 'TRICKLE_WAKE_EXIT = 75 ', 'TRICKLE_WAKE_EXIT = 76 ', 'wake', 'another timeout exit in the code')
  only('code', 'TRICKLE_WAKE_NONE = 3 ', 'TRICKLE_WAKE_NONE = 4 ', 'wake', 'another nothing-to-wait-for exit in the code')
  only('away', '`{tasksDir, rollout, at, by}`', '`{tasksDir, rollout, at}`', 'wake', 'another key in the doc')
  only('away', 'reads `trickle-claims.json` every 20 seconds', 'reads `trickle-claims.json` often', 'wake', 'no poll in the doc')
  only('away', '75 after 1200 seconds', '75 after a while', 'wake', 'no timeout in the doc')
  only('away', '75 after 1200 seconds', '76 after 1200 seconds', 'wake', 'another timeout exit in the doc')
  only('away', '3 with nothing to wait for', '0 with nothing to wait for', 'wake', 'another nothing-to-wait-for exit in the doc')
  only('away', "or its last `next`'s lease (`by: next`) if later", 'or its lease if later', 'wake', 'any lease is a baseline')
  only('away', "never a `record-entry`'s", "a `record-entry`'s too", 'wake', "a record-entry's lease is a baseline")
  only('away', 'takes no lock and writes nothing', 'takes the trickle claim lock', 'wake', 'the wait takes the lock')
  only('away', 'The file stays at `version: 1`', 'The file moves to `version: 2`', 'wake', 'a version bump')
  only('away', ', "woken": […]}`', '}`', 'wake', 'the file shape without woken')
  only('away', 'or until its record lapses (30 minutes) if that lead is gone.',
    "or until its record lapses (30 minutes) if that lead is gone; a sooner re-check while waiting is [[thread-skill-p28-9-trickle-a-waiting-lead-re-checks-sooner]]'s.",
    'wake', 'the old clause back')
  only('away', 'takes about two such turns per 20 minutes, twice the tick alone\'s, against four times for `*/5`',
    'takes one such turn per 20 minutes, against four times for `*/5`', 'wake', 'the wait\'s own idle turns left out')
  only('away', " A heat-held waiter misses even a giver's wake: step 1.6 launches no trickle wait on a `heat:` row", ' A heat-held waiter: step 1.6',
    'wake', 'What does not wake it without the heat-held waiter')
  only('away', "once a lead on this engine keeps the place while W's trickle wait runs", 'once a lead on this engine keeps the place',
    'wake', 'The bound promises every waiter the 20-second wake')
  only('away', 'of the place kept for it while its trickle wait runs', 'of the place kept for it',
    'wake', 'A morning launch promises every waiter the 20-second wake')
  only('context', '**trickle wait** (`trickle-wait`, read-only)', 'trickle wait', 'wake', 'CONTEXT.md leaves trickle wait plain')
  only('context', "; one the **Heat hold**\n  holds runs none, so it re-checks only at its heartbeat's tick or a call's\n  return.", '.',
    'wake', 'CONTEXT.md promises a heat-held lead the 20-second wake')
})

test('the rules are all named (23) and each has a control', () => {
  assert.equal(RULES.length, 23)
  assert.deepEqual(RULES.filter((r) => !CONTROLLED.has(r)), [])
})
