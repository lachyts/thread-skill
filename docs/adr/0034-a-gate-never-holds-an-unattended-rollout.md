# 0034 — a gate never holds an unattended rollout

Date: 2026-10-13
Status: accepted, shipped in 3.1.0 (implemented by p18-2, #121; amends ADR 0008, where a gated input always
paused the rollout until sign-off; from the 2026-10-13 orient grill of
`thread-skill-p18-2-a-gate-never-holds-the-rollout`)
*(Amended by ADR 0038, 2026-10-18: a spend Gated input is one line, `spend: <what> — cap N USD`, with the split
in sub-bullets; the planner is taught it and the plan judge enforces it; the pricer is unchanged; an undelivered
needs-you push falls back to ntfy.)*
*(Amended 2026-10-27 by p30-8, § Amendment below: spend is never asked ahead; the standing approval's limit is also a
calendar-month line.)*
*(Amended 2026-11-01 by ADR 0063: decisions 1 and 2 no longer hold for a credential gate that reads as its repo's
declared test credential, proved present in its declared file: the standing approval signs it, at any spend limit, and
schedule and orient record it instead of asking it ahead. Irreversible gates, and every other credential, are
unchanged.)*
*(Amended 2026-11-05 by p37-4, § Amendment (2026-11-05) below: unpriceable never means asked. A spend gate the
exposure reading cannot price is priced from its readable cap and signed within the limit and the month line, and
`per`/`each` is a rate only before a unit. A credential gate naming only a declared test Login (`[defaults]
test_logins`) passes the standing approval too, so the 2026-11-01 line's "every other credential, are unchanged" no
longer holds for a declared test Login.)*
*(Amended by ADR 0075, 2026-11-07: decision 3's gate found mid-run is set aside and listed, never pushed; no
rollout ever pushes, and the ntfy fallback ADR 0038 added is superseded.)*
*(Amended 2026-11-12 by p51-3, § Amendment (2026-11-12, p51-3) below: decision 2's ask ahead reads every gate kind
the same way, by its name and by the thing itself, and a gate signed mid-run that the sweep could have seen is a miss
the weekly Reflection counts.)*
*(Amended 2026-11-12 by p48-2, § Amendment (2026-11-12, p48-2) below: each limit keeps its own month line; a signing
under a task's or rollout's own limit never counts toward `[defaults]`'s.)*
*(Amended 2026-11-13 by p48-4, § Amendment (2026-11-13) below: a spend plainly under the limit never asks. A gate
neither earlier reading prices is read at its widest and signed within the limit and the month line; a gate that names
no amount it can read, or none a cap word governs, still asks.)*
*(Amended 2026-11-25 by p56-1: the sweep's irreversible things read a live publish, a publish, deploy or push that
goes `live`, so a Webflow publish of animately.co is asked ahead when its note names the publish as live; a note that
names no live publish is still first seen at the plan gate (the accepted residual), and a publish to staging, a preview
or a draft is no hit.)*
*(Amended 2026-12-19 by p72-2, ADR 0090 § p72-2: a Webflow publish whose gate names one publish verb and every change
of which is settled on his record is signed without him, by the Stops pass or by the task's own Leg at its publish
step, on his ruling "Publish, and stop asking for these"; any other live publish still waits for his yes.)*
*(Amended 2026-12-28 by p79-3: the sweep's irreversible things read a write to his real Contacts, which syncs to his
accounts, so it is asked ahead; a read of them, a test address book and the vault's Contact notes are no hit. Upkeep's
fence reads the same list, so `--upkeep-note` refuses such a gate too.)*
*(Amended 2026-11-25 by p56-2: a `credential` or `irreversible` gate a task's Readiness grade names and the sweep reads
no hit for is asked ahead in schedule's Pre-flight round (ADR 0047): signed, it is an `## Approved gates` bullet as a
swept one is, and its task is stamped; unsigned, its task is left out with its line; where the sweep does hit that
kind, the hit is never dismissed for naming nothing. Under the Backlog orient the question follows the start
(`skills/orient/backlog.md` § B9) and the task waits. Spend is still recorded, never asked. An orient-all schedule fork
and the chain pass no `--ask-gates` and put no question, and the estate pass's Decision round (orient-all § 4)
does not put this gate either, so there it is still first seen mid-run: at its plan gate when its task has one, else
when its builder stops on it.)*
*(Amended 2026-11-25 by p56-3: a serial chain is never written, or written again, on a row whose `credential` or
`irreversible` gate he has not signed. schedule § Serial path leaves such a row out of the chain with its dependants,
unstamped, each with its `## Left out at schedule` line, and a later schedule leaves it out again from that record
until an `## Approved gates` bullet signs it (`serial-chains.py`'s Unsigned gates); a standalone run asks the sign-off
ahead (S2.5, S4), and its answer is written at once. Spend is never held, by flag or by a pending bullet: it is never
asked ahead (Chorus ADR 0108 d4), the Leg's `approve-gates --standing` reads it at its claim, and p56-6 and p56-7 own
the spend side. The wait notifies nobody (ADR 0075): it is one needs-you line.)*
*(Amended 2026-11-29 by p56-7, § Amendment (2026-11-29, p56-7) below: the 2026-11-13 ruling's second half. While the
standing approval is on, the plan judge bounces a spend gate whose `exposure -` prints `"usd": null` whatever its cap
count, one naming no amount included: it goes back to its planner once, and only one still unpriced reaches him, as
gate-pending, never plan-blocked. A split that prices is not sent back for its format.)*
*(Amended 2026-12-03 by p60-3, § Amendment (2026-12-03, p60-3) below: a month a run looks set to take past the
standing approval's month line is put to Lachy once, before the run, as the last question of schedule's Pre-flight
round, and his yes gives each counted task its own limit and month line (a `spend_approval_usd:` stamp and a
`- Month line:` bullet). Spend under the line is still never asked; amends Chorus ADR 0108 d4's "never asked ahead"
for the month line alone.)*
*(Amended 2026-12-04 by p60-2, § Amendment (2026-12-04, p60-2) below: a sign-off whose effect can be undone may be
Chorus's Upkeep's to give for Lachy, answering repair's fixed sign-off question; never a spend, irreversible, kind-less,
bounced or needs-you note.)*
*(Amended 2026-12-11 by p65-1, ADR 0089's *The gate reading*: the standing approval is unchanged and still never covers
a release to production in a task's plan. The completion ceremony's release step never reaches it: the repo's `Release:`
line, its own ruling, is that step's authority, so `gated_inputs.py` and `approve-gates` never read it.)*
*(Amended 2026-12-16 by p67-2, § Amendment (2026-12-16, p67-2) below: a task that needs a step only his hands can do
(create an account, add his card, wear a headset) before an agent can finish it is held out of the schedule with its
dependants, wherever in its work the step falls, and the step reaches him that day as a needs-you row, never mid-run.
A hands-on step is a hold of its own, never a gate kind, and his Done on its card is the step's only ask.)*
*(Amended 2026-12-27 by p79-1, § Amendment (2026-12-27, p79-1) below: a credential gate a task's own note declares is
read on every schedule Pre-flight, with `--ask-gates` or without it. One that nothing signs and no declared class
records leaves its task out: it is asked in the round where he is there, and listed on his needs-you list where he is
not. The 2026-11-25 p56-2 line still holds for a gate only the grade names.)*

## Context

`[[chorus-rollout-2026-10-10]]` ran 44 h 28 m. One task, `chorus-p18-7-fast-while-held`, declared two spend
gates (a US$5 probe; fast mode at US$50 per Login per month) in the run's first hour. The push never reached
Lachy, the rest of the queue merged, and the rollout went `stuck` on the gate and waited overnight: about 42 h
from the gate being known to his answer. An approval matches the planner's exact gate text (execute § 3.7), so
nothing can be signed before a plan words its gate; some gates will always first appear mid-run.

## Decision

1. **A standing approval.** Lachy signs, once, every spend gate whose total exposure is at most US$50: the cap
   summed across Logins, a recurring cap counted per month, US$50 itself included. Such a gate passes without
   him and is written to `## Approved gates` as auto-approved under the standing rule. Credential and
   irreversible gates never pass under it. The threshold lives in the operator settings (`rollouts.toml`), not
   in the skills. Under this measure p18-7's US$5 probe passes and its fast-mode gate (about US$150 a month)
   asks.
2. **Ask ahead.** A gate the standing approval does not cover is asked before dispatch wherever the work is
   shaped (the grill, orient, schedule's confirm batch), and his answer is recorded on the task.
3. **A gate found mid-run is set aside, never held.** The task is set aside and pushed once; the queue runs
   everything else and the completion ceremony runs with that task listed as waiting on him. His later
   sign-off resumes it in a new run. A rollout never sits `stuck` on a gate alone.

## Considered options

- *Set aside but hold the rollout open* until sign-off: keeps today's `stuck`, minus the blocking.
- *Front-load gate-smelling tasks* so gates fire while he is at the Mac: a heuristic, not a guarantee; it may
  still be used as an ordering hint but is not the rule.
- *Cap read literally, per Login*: would let three Logins at US$49 a month pass as "under US$50".

## Consequences

- **The key and its built-in.** The limit is the Rollout settings key `spend_approval_usd` (whole US dollars,
  `[defaults]` or a `[repo."o/r"]` table of `~/.config/thread/rollouts.toml`; an integer >= 0). It is no Tuning key:
  schedule shows it but never stamps it on a rollout, and `reconcile-rollout.py approve-gates --standing` resolves
  it itself, task frontmatter (an ask-ahead answer), then rollout frontmatter, then the file, then the built-in.
  The built-in is 0, which is off: the plugin is public, so spend fails closed until the operator's file says
  otherwise. Decision 1's US$50 is written there, never into the skills.
- **The annotation.** A covered gate is written to `## Approved gates` as
  `(approved <date> under the standing approval: total exposure US$<x>, limit US$<t> from <source>)`. It begins
  `(approved `, holds no `)` and goes last, so the engine's `normalizeGate` and `GATE_ANNOT_RE` strip it unchanged
  and the engine's prompts stay byte-identical (no resume cache is invalidated). It records the approval as the
  task's **total exposure**, which the engine's gated-input rule makes a ceiling, never a target: blowing it is a
  verifier or review failure, never an approved spend.
- **A fail-closed reading.** `skills/_shared/scripts/gated_inputs.py`'s `exposure()` prices a gate as its cap times
  the clause's per-unit count (a recurring cap counted per month), plus every other USD amount the gate names, so
  p18-7's probe reads 9 (its US$5 cap plus its US$4 stop line) and passes, and its fast-mode gate (US$50 per Login
  with no Login count) asks. Anything it cannot price asks: a non-USD or ambiguous currency, a range, a magnitude,
  a multiplier or period outside the cap clause, a bare number, more than one cap, a count of a unit other than
  the cap's per-unit one (a Login can hold several users), or a word that says the cap is not the ceiling (`plus`
  tax, fees or overage, `soft`, `to start`, `for now`), inside the cap clause or out. Two residuals are accepted and
  pinned by its tests: a number word outside the clause with no Login/account/seat/user noun is not counted, and
  `every`/`a`/`an` before a noun that is not a listed unit (`every push`) reads x1. The second stays because a
  blanket `every` would make the probe ("every signed-in Claude Login") ask, and it is safe because the cap is the
  task's total ceiling and the annotation says so.
- **The sweep.** Schedule § 3.6 runs `gated_inputs.py sweep` over every candidate instead of reading word lists by
  eye: the new words (`credit`, `usage credits`, `extra usage`, `fast mode`, `per month`, `AUD`, `max_budget`) plus
  a currency amount marker in place of the old literal `$` (`US$`, or `A$`/`AU$`/`NZ$`/`C$`/`CA$` before an amount,
  or a bare `$` before an amount in prose), so shell variables never flag and AUD amounts do. Its output is the
  recall floor, never the verdict: a hit whose context names nothing the task pays for is dismissed, and listed.
- **Ask ahead.** The answer is recorded on the task: `spend_approval_usd: <N>` above the standing approval, a
  `## Decisions (asked ahead <date>)` section whose Planner line asks for one priceable total (so an answer above
  the standing approval can actually match the gate the planner words), and a credential or irreversible sign-off
  as an `## Approved gates` bullet the planner restates verbatim.
- **The engine is unchanged.** Its per-call stop stays unconditional; the lead applies the standing approval after
  the stop (execute § 4.5 step 1.2, and again at Reinstate), and the signed-gate resume works as before.
- **The sign-off pause.** When only gate-pending tasks and their queued dependants remain, `next` reports
  `halt: awaiting-sign-off` instead of `stuck`, and execute's sign-off form folds the journals, closes what it can,
  runs `await-sign-off` (`paused:` with `paused_for: sign-off`), writes the Completion log with the waiting gates
  and closes the thread, without calling the question tool. The rollout stays open, paused, rather than archived,
  because schedule picks up only `status: open` tasks: under an archived rollout the gate-pending task would never
  be scheduled again. While it waits its note is live, so reconcile-project never reads its log; the log's waiting
  bullet carries `not landed`, so once a later full ceremony archives the note it is never landing evidence.
  `clear-pause` refuses a sign-off pause while a gate is unsigned (`STILL-AWAITING`, exit 3), so a reinstate never
  re-runs the form. A sign-off pause keeps the repo's one unfinished rollout until each gate is signed or deferred:
  schedule's refusal names that one-step path (sign off, then `/thread:execute`, or `/thread:repair` to defer).
- **Install before write.** An installed `rollout-settings.py` older than this change refuses the unknown key, which
  would refuse every rollout's settings (and `auto_retries` with them), so `[defaults] spend_approval_usd` is written
  only after the plugin that knows it is installed.

## Amendment (2026-10-27, p30-8: spend is never asked)

From Chorus ADR 0108 d4 (`docs/adr/0108-upkeep-the-companion-does-the-machinery-and-learns-his-choices.md` in the
Chorus repo), grilled at Chorus's seventeenth orient, 2026-10-23. Lachy's words: "I have never denied a spend ever …
my time is far more important than you asking me about $5 here or $10 there … just go ahead and do it."

- **Decision 2 no longer covers spend.** Schedule § 3.6 and orient's R3 (c) record a spend smell and never ask it:
  the task keeps its `plan_approval: required` stamp, and step 7 (or orient's R5.2) writes ADR 0038 d2's Planner line
  alone under `## Decisions (recorded <YYYY-MM-DD>)`, a heading reflect.py's `ASKED_AHEAD_RE` never reads as asked.
  A limit Lachy names unprompted is still recorded exactly as before (`spend_approval_usd: <N>` above the standing
  approval, and the `## Decisions (asked ahead <date>)` section at any amount) and never asked again. Credential
  and irreversible gates are unchanged: still asked ahead, signed into `## Approved gates`.
- **The limit.** Lachy set `[defaults] spend_approval_usd = 200` in his `~/.config/thread/rollouts.toml` by hand on
  2026-10-23. The built-in stays 0 (off), because the plugin is public: for anyone else "never asked" means a spend
  gate reaches them mid-run, and schedule step 8 says so. No skill hard-codes 200 except as an example.
- **The month line.** A gate the per-gate limit covers is signed only while this calendar month's standing-approved
  spend, with it, stays within the same resolved limit (task, rollout, file, built-in; inclusive, as `covered()` is).
  The ledger is the rollout notes' `## Needs-you log`: `approve-gates --standing` appends one
  `- <stamp> [[<slug>]] signed under the standing approval: US$<x> (month to date US$<m> of US$<t>, <source>): <gate>`
  line per gate it signs, and sums this month's such lines (the mark right after the line's first wikilink, inside
  the section) over the `--rollout` note and every note directly in the tasks dir, `Archive/` and
  `Archive/Rollouts/` whose name is a dated rollout note's (`-rollout-<YYYY-MM-DD>[-N].md`), each once by real path,
  plus the call's own earlier signings. The month and the stamp are local time. A gate already in
  `## Approved gates`, or listed twice, is counted and logged at most once. A gate past the line is an `ASK:` naming
  it, and reaches Lachy as an ordinary (a) item.
- **The lock and the write order.** The read takes a machine-wide `standing-spend.lock` beside the note locks (never
  on `--dry-run`), held to the call's last save; note locks are taken inside it, never it inside one. A lock not
  taken in time is exit 1, and nothing written for any slug that needed the month read (taken lazily, it is never
  needed by a gate already approved, over the limit or bounced). Per slug the log line is saved first, then the task
  note, so a failure between the two over-counts: it fails closed.
- **Fail-closed reads.** A dated rollout note that cannot be read, or a directory that exists but cannot be listed,
  is an `ASK:` naming it, never a blind signing; a missing `Archive/` is skipped.
- **ADR 0038 d2.** Its Planner line, once written only with an ask-ahead answer, is now written on every spend-smell
  task, recorded, never asked.

Accepted residuals:

- (i) The line is each task's resolved limit, so a `[repo."o/r"]` table or a task stamp gives that task another line
  over the one machine-wide sum.
- (ii) A recurring per-month cap counts once, in the month it was signed.
- (iii) A gate re-signed (a changed cap, a re-gated task) counts again: an over-count.
- (iv) Lachy's own bare sign-offs are not counted: d4 counts Upkeep spend, what went ahead without him.
- (v) Caps are summed, not actual spend: an over-count.
- (vi) Engine snapshots (ADR 0043). A rollout cut before this change runs its snapshot's older `approve-gates
  --standing` until it moves (a hard pause's Reinstate, or a serial chain's first Leg after a `stopped` close) or
  finishes, so its signings, up to the per-gate limit, take no month check, no lock and no log line, and stay
  outside the month sum; a sign-off pause never moves, so its Reinstate signs the old way too. The window closes when
  the last pre-change snapshot retires, and nothing can be migrated, since no old line exists. Summing the old
  engine's `## Approved gates` standing annotations from task notes was considered and rejected: the task names the
  Needs-you logs as the ledger, and that sum would read every task note on each call.
- (vii) Chorus's own Upkeep spend (Chorus ADR 0099's Spill) is not in these logs.
- (viii) A hand-edited or deleted log line under-counts, and a legacy undated `<slug>-rollout.md` note (none live
  today) counts only as `--rollout`.
- (ix) orient-all's Sign-off round is unchanged. Its `rounds` never asks a hard-paused rollout's gate, and a pending
  spend gate on a running or sign-off-paused rollout has already been through the standing approval (step 1.2, or
  before `await-sign-off`), so it is over the limit, past the month line, unpriceable or bounced: an ask d4 keeps. The
  remainder, a gate left under an older, lower limit or last month's line on a sign-off-paused rollout, reaches
  Lachy there before the Reinstate's standing approval would sign it; signing it there is his own act.
- (x) orient-all's Leverage is unchanged too: `estate-rank.py` charges a sign-off (`REVIEW_MINUTES`' `signOff`) for a
  gate of any kind, `spend` included, so a spend-only task the standing approval would sign ranks as if it cost Lachy
  a sign-off. The ranker reads a gate's kind from the grade, never its price, and cannot see the operator's limit or
  the month line, so it cannot tell a spend gate that will be signed from one that will ask; with the built-in 0 (off)
  every spend gate asks and the charge is right. The over-charge only lowers that task's leverage, never hides an
  ask. readiness-grade.md § Leverage says so, and estate-rank's test 6 pins it (`que-call`, spend only, `signOff: 1`).
  *(narrowed 2026-11-20, p48-3: a gate naming only declared test Logins on a task gated `credential` alone is not
  charged; see that amendment)*
- (xi) A month-line `ASK:` on a running rollout is re-judged only under a new step-1.2 key, a new lead session or a
  Reinstate, never at the turn of the month mid-session; until then it reaches Lachy. A timezone change shifts a
  boundary line by hours.

## Amendment (2026-11-05, p37-4: unpriceable never means asked)

`[[chorus-rollout-2026-11-02]]` stopped for Lachy's sign-off on a US$1 probe: `spend: live probe of a tag-led Steer
into a running Turn (Haiku 4.5, CLI 2.1.314 and the day's pin, per the task note's 'Measure first') — cap 1 USD`. The
exposure reading refused it on `per/each outside the cap clause: per`, the word "per" in prose read as a rate. Lachy,
2026-11-03: "I can't believe that I am still giving permission for small amounts of money on these rollouts … How can
we prevent it from having any gates on spends in rollouts?" He first answered **Never ask**, then kept the US$200
line: "you're asking me about $1 and stopping a whole rollout for it". The limit is right; the failure was that a gate
the pricer could not price asked however small it was. The same day: rollouts may use the dummy Claude Login for
probes without asking, always.

- **Cap-only pricing.** `approve-gates --standing`, and the `exposure -` CLI the plan judge runs, apply
  `gated_inputs.py`'s standing reading: the full reading (decision 1's, unchanged) when it prices; else the cap-only
  reading. That runs the full reading's rules 1-4 and 6 as ever (no cap, two caps, a malformed, magnitude or range
  amount anywhere, a non-USD or ambiguous currency anywhere still ask), reads the clause with a cap-only reject list
  (any `per`, `each` or `every`, a multiplier, `%`, any `plus` or `+`, widening word, currency or per-unit noun on the
  cap still asks; a digit, number word or bare unit noun beside it does not), and outside the clause asks only on a
  plural Logins/accounts/seats/users (7(ii)) or a per-unit word (7(ix)). Its value is the full reading's sum, the cap
  times the clause's count plus every other USD amount the gate names, so it never reads below what the full reading
  would: `US$500 per run — cap 1 USD` reads 501 and asks over the line. Only a gate with no readable cap, or one over
  the line or past the month line, reaches him. A gate signed so is annotated and logged exactly as a fully priced
  one, and its approval line names the full reading's why.
- **The per/each reading.** Outside the cap clause (rule 7(i)), `per` or `each` is a rate only before a unit (a
  RATE_UNITS noun or a digit, joined by whitespace, `-` or `/`), `each` also before `of`, punctuation or the gate's
  end, or straight after a digit: never in prose (`per the task note`). On the cap itself (rule 5), any `per`, `each`
  or `every` still asks in both readings, whatever follows it, as before: a rate on the cap never prices as a bare
  total (`cap US$0.10 per GB`, `cap US$5 per developer`, `cap US$5 each for the images`; review round 1 of p37-4's PR,
  which found the relaxed in-clause reading pricing those at the cap). A new last rule 7(ix) asks on a per-unit word
  outside the clause (`per the dummy Login`, `each new Login`, `every Login`, `/Login`), so relaxing per/each never
  lets a per-Login reading through. `every signed-in Claude Login` (p18-7) still passes.
- **The plan judge.** The CLI prints only the standing reading's {usd, why}, so a gate whose cap reads prints its
  amount, and the judge, which bounces only a null "usd", never bounces it on wording alone. task.workflow.js is
  unchanged, so no prompt bytes change. ADR 0038's bounce stands for a gate neither reading prices, and a bounced
  note still signs nothing.
- **The test Login.** A credential gate whose text names a Claude Login and no env name passes when every Login it
  names is one of the machine's declared test Logins: `[defaults] test_logins` in `~/.config/thread/rollouts.toml`
  (rollout-settings.py, schema 5), one line, operator-only (ADR 0063 d1's rule: no agent or script writes it, since an
  agent could otherwise widen its own approval; tune.py refuses an edit that changes it). *(2026-11-24, p56-5: an
  agent now writes it on his quoted ruling, through `rollout-settings.py declare`: ADR 0063's amendment of that
  date.)* It fails closed: a deny word
  (a `live` before a probe, run or test excepted), an env name, another credential word beside it, an `@` address, a
  conjunction that joins a second thing (`and`, `or`, `plus`, `as well as`, `along with`, `together with`, `&`, `+`,
  `;`), a plural `Logins`, a Login it cannot name or one not declared asks. It reads no limit, ledger or month line,
  is machine-wide (a Leg signs one), and is annotated `(approved <date> under the standing approval: test Login
  <name>, from <source>)`. Schedule and orient record it ahead, never ask it (p39-3): the sweep's `login` field reads
  each `credential:` gate line naming a Login with the declared test Logins, read from rollouts.toml only when a
  reading needs them.
  The built-in is [] (off): the plugin is public, so a hard-coded `dummy` was rejected. Lachy adds `test_logins =
  ["dummy"]` (with `schema = 5`) by hand, after installing the release that knows the key and running the reader
  check rollout-settings.py's header names; until then the Login gate asks as before.

Accepted residuals, each safe because the cap is the implementer's ceiling (the engine's GATED_INPUTS_CHECK: blowing
it is a verifier or review failure) and the annotation records the total exposure:

- (i) In the cap-only reading, outside the clause, widening words, `%`, multipliers, periods, rates that are no
  per-unit word and bare numbers are waived (`soft probe`, `3 runs`, `plus 20%`, `×3`, `each night`).
- (ii) Inside the clause, digits, number words and bare unit nouns that are no per-unit noun are waived: `cap 1 USD
  for 3 runs`, `10k tokens` and `for both probes` read as the cap, a total.
- (iii) Outside the clause, a `per` rate whose unit is not straight after it, or not on RATE_UNITS (`per generated
  image`), reads x1 in the full reading, the value the cap-only reading gives anyway, as `an image` does. On the cap
  itself it asks in both readings.
- (iv) Outside the clause, an `each such call`-style rate reads x1 in the full reading, the value the cap-only reading
  gives anyway; on the cap itself it asks.
- (v) A judge-less mid-run gate (ADR 0038's second reason) now signs at its cap plus its amounts; the per-Login gate
  behind a comma (its first) still asks, on 7(ix).
- (vi) The test-Login reading asks falsely, fail closed, on `access` or `token` beside the Login (`access to the dummy
  Claude Login`, `the dummy Claude Login's session token`), on an account, key, API, PAT or `.env` anywhere on the
  gate's line, on any conjunction or `+` (two declared Logins joined by `and` ask: a comma or `then` lists them), and
  on a `live` before anything but a probe, run or test. Schedule and orient's Planner line (p39-3: schedule step 7's
  and orient R5.2's test-Login Planner line) words the gate to avoid them. Its deny list and other-credential, `@`
  and conjunction steps are a reject list, not a whitelist, as ADR 0063 residual (i) is for the class: a second thing
  named in plain prose with none of them (`the dummy Login, to push to the npm registry`, `the dummy Login, then
  Lachy's Gmail`) passes, and the annotation names only the Login, so any other use is a review failure.

## Amendment (2026-11-12, p51-3: every gate kind is asked ahead)

Three gates decision 2 should have asked ahead were signed mid-run (Watches `4fe713ab`, twice, and `c8bd9cd4`):
`[[chorus-rollout-2026-10-18]]`'s p84-7 (credentials `CARTESIA_API_KEY` and `ELEVENLABS_API_KEY`, signed after two
days; the rollout closed short), `[[smart-slider-rollout-2026-10-28]]`'s p8-1 (Stripe test-mode keys and the staging
Supabase service-role key; its four dependants then stopped on credential gates of their own) and
`[[thread-skill-rollout-2026-10-31]]`'s p33-4 (irreversible: create, merge into and delete a scratch GitHub repo, signed
after a day). Swept as they stood before the first Slot, the three notes hit no credential or irreversible word.
p84-7's note named "Cartesia and ElevenLabs", p8-1's "Stripe test mode … no live keys", p33-4's "a scratch GitHub repo":
each named the thing, never the kind. Spend's list already read the thing (a currency amount); the credential and
irreversible lists read only the kind's own names.

- **Every kind is read the same way.** The sweep (`gated_inputs.py`, part 1) reads each kind by its name and by the
  thing itself. A credential's thing is the account a run signs in to: an env key name, a key prefix, a mode (`test
  mode`, `live mode`, `live keys`, `service role`), `.env`, or an outside service by name (the header's SERVICES).
  An irreversible act's thing is an act on a live thing the run cannot take back: a scratch repo, `gh repo create` or
  `delete`, a force-push, `drop table`, a deploy to production, a deleted repo, user, account, bucket or database.
  Swept again, the three notes flag p84-7's and p8-1's credentials and p33-4's irreversible act, and the old lists,
  kept as `OLD_CREDENTIAL` and `OLD_IRREVERSIBLE`, still flag none (tests/gated-inputs.test.mjs). The credential and
  test-Login readings' deny list stays the old irreversible words: the standing approval's readings do not move.
- **The sweep stays the recall floor.** The wider lists hit more notes that name a service in passing; schedule
  § 3.6's dismissal rule (a hit whose context names nothing the task authorises, listed on one line) is the filter, as
  it is for spend. Every caller of the sweep (schedule § 3.6, orient R3 (c), the pickup sweep and estate-rank's
  sign-off backstop) reads the wider lists.
- **A miss is counted.** reflect.py's `ask` friction item for a sign-off carries `sweepMiss`: the credential and
  irreversible gates Lachy signed that day whose kind the sweep hits in the note's brief (its body less the sections
  the run and the schedule wrote). span.json's `gateMisses` counts them over the window, and the weekly reading
  traces each to schedule § 3.6 or orient R3 (c). A gate on a note that names neither the kind nor the thing
  (smart-slider p8-2's staging key, reached only through its dependency's hook) is still first seen at the plan gate:
  its sign-off carries an empty `sweepMiss`, traced to the word lists instead.

Accepted residuals: `sweepMiss` reads the note as it stands at span, so an edit since the schedule reads; a gate Lachy
declined ahead and signed mid-run counts as a miss, since no decline is recorded (`askedAhead` beside it says so); and
the services list names the services Lachy's repos use, so a new service is a word-list miss until it is added.

## Amendment (2026-11-12, p48-2: each limit keeps its own month line)

The 2026-10-27 month line said "within the same resolved limit", and execute § 3.7 said a `spend_approval_usd:` stamp
sets the month line "for that task alone", but `approve-gates --standing` summed every logged standing line of the
month into one number, whatever its source. In giflab-rollout-2026-11-10, GifLab p16-1's US$200 crowd pilot was signed
under its task's own US$1,500 limit; two US$1 Animately gates under the `[defaults]` US$200 line then read "would reach
US$264" (200 + the 63 already signed under defaults + 1) and asked, stopping their chain. Lachy's rule (2026-11-04): a
spend under US$200 is never a stop.

- **The keying.** Each logged line already carries its limit's source, `(month to date US$<m> of US$<t>, <source>)`.
  `approve-gates --standing` now reads that tag and counts the line only toward its own limit's month line, and checks
  a gate only against the line of the limit it resolved: a `task` stamp's line is that task's own task-tagged lines
  (by the line's `[[slug]]`), so two stamped tasks never share one; a `rollout` stamp's line is the rollout-tagged
  lines logged in that rollout note (by real path); `file:repo`, `file:defaults` and `built-in` each keep one line per
  tag. The window, the section rule and the log-line format are unchanged; the logged `month to date` is that line's
  own total.
- **Fail closed.** A standing line whose tag cannot be read, or names no known source (hand-edited, or a pre-tag
  form; no live or archived note held one when this landed), counts toward every line.
- **Residual: one `file:repo` line.** A log line carries no repo, so `file:repo` signings in different repos share one
  line. That over-counts (fails closed) and can still ask on a small gate when two repos both carry repo limits.
  Adding the repo would change a line format older engine snapshots read (engine-snapshot.md), so it is left out.
- **Loosening, on purpose.** A task's or rollout's stamped spend no longer counts toward `[defaults]`, so a month's
  total machine spend can pass the defaults line by the stamped amounts: those are limits Lachy named. An older engine
  snapshot reads the same lines with one shared sum, the old, stricter behaviour.

## Amendment (2026-11-13, p48-4: a spend plainly under the limit never asks)

The ruling, decided for Lachy at the `/thread:orient Thread Skill` grill of 2026-11-12 on his standing word (spend is
never asked below US$200, for a single spend or the month: Chorus ADR 0108 d4, kept 2026-11-03; "a variation or
nuance of a spend under that line must never stop a rollout, whatever its wording"): "A spend gate the pricer cannot
read, but which is plainly under the cap, signs under the Standing approval. *Plainly under* means every amount the
gate's line names, read at its widest (the top of a range, a rate times its stated most calls, a split summed), is
under the cap. A gate that names no amount at all goes back to its planner once to restate it with one; only a gate
that still names none asks him."

The corpus: every spend gate under US$200 of `[[thread-skill-rollout-2026-10-26]]` and the 2026-11-03 smart-slider
rollout already signs (p27-5's two from their caps, at US$20 and US$3; smart-slider's two in full, at US$5 and US$10),
so the Verify is a regression pin. Of the vault's 35 distinct spend gates only three read null, and still do: the
Cartesia free-tier gate (a `+` with no amount after it), `spend: none authorised. …` (no amount) and p18-7's
fast-mode gate (a per-Login cap with no count). The wordings the pricer refused were the ruling's: a split (`2 cap
clauses`), `plus US$5`, a range, a non-USD cap (`no cap clause`), a counted rate (`unrecognised clause: per call`),
`US$1k`, `x 3` and `three times`, and a bound word other than `cap` (`up to US$5`, `max A$30`, `budget of €20`).

- **The widest reading.** `gated_inputs.py`'s standing reading gains a third step, `widest_exposure()`, run only when
  the full and cap-only readings both refuse (module docstring, 2, holds its one copy, W1-W7): only a spend gate; no
  per-unit word, `%`, widening word, amount in words, minor units, unknown currency or approximate amount anywhere
  (W2); every amount with a currency at one end or both, a range at its top, a magnitude read, a malformed one asking
  (W3); at least one amount straight after a cap word (W4); each amount's qualifier (a month x1, a rate, a multiplier,
  else a total; `before` asks) and no rate left beyond the amounts (W5, W5d); on a rate line every count's unit a
  rate's, no stray number and each rate times the sum of its unit's counts, each at its top (W5c); on a line with no
  rate the unattached multipliers multiply every amount (W6); a multiplier's count a range read at its top, as a noun
  count's is, and a multiplier the grammar reads only in part asking (W5e); the sum rounded up to the cent (W7). A
  gate priced so is signed or asked against the limit and the
  month line exactly as a fully priced one, annotated and logged the same, and its approval line ends `; widest
  pricing, the cap-only reading refused: <why>`.
- **W4, a governed cap word.** At least one amount must start exactly where a cap word ends: `cap`, `capped`, `max`,
  `maximum`, `at most`, `up to`, `no more than`, `limit`, `limited`, `ceiling` or `budget`, at a strict word start (so
  `rate-limit`, `--max-cost-usd` and `hard-cap` never count), then at most two of `:`, `at`, `of`, `to`. It mirrors
  decision 1's rule 3 (a `cap` word straight before its amount), widened only to the bound synonyms, so a line that
  states no cap (`US$10 so far`, `rate-limit probe — US$10`) still asks.
- **WIDENING gains `±` and the uncapped words** (round 2 of the plan's review). Before p48-4 the full reading signed
  `cap US$10 (no limit on retries)` and `cap US$10 (unlimited retries)` at 10, and the cap-only reading `cap US$10 ±
  2`. WIDENING, the one list rules 5 and 7 share, now holds `±` and UNCAPPED: `uncapped`, `unlimited`, `unbounded`,
  `no hard limit|cap`, `no cap|limit|max(imum)|budget|ceiling(s)`, `without a cap|limit|budget`, `not
  capped|limited`, and a `cap|limit|max|budget|ceiling` then TBD, TBC, unknown, unset, none or `to be`. Inside the cap
  clause every reading now asks on them; the widest reading asks on them anywhere. Outside the clause the cap-only
  reading still waives them: the 2026-11-05 amendment's residual (i), a readable cap stays the implementer's ceiling
  (`cap US$50; soft, no hard cap` is still covered at 50). A replay of 5,687 gates (every gate literal in the touched
  tests and fixtures, and the vault's spend lines) flipped no real pin or vault gate.
- **The ceiling table.** Another currency reads at its ceiling rate, at least 5% above its highest daily USD value
  since 2000, rounded up: USD 1; AUD 1.17 (high 1.1081, 27 Jul 2011); NZD 0.93 (0.8843, 1 Aug 2011); CAD 1.16 (1.1042,
  USD/CAD 0.9056, 7 Nov 2007); EUR 1.69 (1.6038, 15 Jul 2008); GBP 2.23 (2.1162, 9 Nov 2007); JPY 0.0140 (0.013277,
  USD/JPY 75.32, 31 Oct 2011). The currency words name only the table's currencies: `dollars`/`bucks` the four listed
  dollars, at the widest of them (1.17); `euros` 1.69; `pounds` 2.23; `yen` 0.0140; `cents` a cent of the four
  dollars or the euro (0.0169); `pence` 0.0223. `cap 30 AUD` reads US$35.10.
- **What still asks.** A gate that names no amount, or none straight after a cap word; a negated or undecided cap
  (`no cap`, `cap TBD`, `unlimited`); a rate with no stated most (`cap US$0.10 per GB`); a count in another unit, a
  count in words or a further rate beside it; a widening word, `%`, an approximate amount or an amount in words
  anywhere; an unknown currency (`¥`, `HK$`, or an ISO 4217 code off the table beside a number: `50 KWD`, `CHF 500`);
  two multipliers on a rate line (they may compound); a multiplier the reading cannot place (W5e: `3x-4`, `x 1.5`,
  `3 × 4 runs`, `several times`); a per-unit word (a per-unit gate is the full reading's alone); and a gate over the
  limit or past the month line, as before.
- **The PR review's four under-reads** (2026-11-13, PR #392's review). Each read a gate below its widest, so a line
  naming more than the limit could sign:
  - W5c(iv) took the largest count of a rate's unit, so `cap US$1 per call, at most 150 calls; and 150 calls for the
    retry pass` read 150 (it names 300). A rate now takes the sum of its unit's count phrases, each range at its top,
    since each counts its own share; a restated count is summed twice, a named over-ask. Two or more multiplier
    phrases on one rate ask instead ("more than one multiplier on a rate"), since they may compound, and a sum would
    under-read their product.
  - A multiplier had no range form, and a digit after `-` started no count, so `max US$60, run 3-4 times` read 60
    (it names 240), `2-3x` read its amount once and `x3-4` its bottom. Every multiplier form (`x N`, `× N`, `N x`,
    `N ×`, `N times`), straight after its amount or unattached, now reads a range at its top; round 3 below names
    the joiners and the forms it reads, and the backstop for the rest.
  - W3's suffix read `€` and `£` but no dollar marker, so `max US$10 and 500$ for the retries` read 10. The suffix
    now holds `$` (USD, r5) and the known letters-`$` markers, each at its ceiling rate (`500 A$` reads 585); a
    marker followed by a letter, digit, `_`, `{`, `(` or a space and a digit is none (`3 $5 runs`, `5 $HOME`).
  - An ISO 4217 code off the table read as no currency, so `max US$10 and 50 KWD` (about US$163) read 10. Codes are a
    closed list, unlike currency words, so W2(f) asks on a number beside one (upper case only, as ISO writes them:
    `try 3 times` is a word; `GPT 4` is no code). An upper-case word that is a code, beside a number in another sense
    (`PHP 8`), asks: a named over-ask.
  The last two were also under-reads of the cap-only reading, which reads rule 2's USD tokens alone and waives a bare
  number outside the clause: `cap US$10 and 500$` and `cap US$10 and 50 KWD` signed at 10 before the widest reading
  ran. Rule 6 (currency, whole gate, both earlier readings) now asks on a dollar marker after its number and on a
  code off the table beside one, so the first reaches the widest reading (510) and the second asks. A replay of the
  gate literals in the tests and fixtures and the vault's spend lines (354 gates) changed no reading.
- **Round 3: the multiplier's separators, and its backstop** (2026-11-13, PR #392's second review, a step back after
  two rounds). Round 2's range fix still under-read three shapes: a range whose far end repeats its marker read at
  its bottom (`max US$60, 3x-4x` read 180, covered at 200; with an en dash `3x–4x` read as two multipliers, 12x); a
  multiplier's N had no thousands separator (`max US$0.25 x 1,000` read `x 1` and signed at 0.25); and an unspaced
  `—` joined an amount's range but not a count's (`max US$60, x3—4` read 180). They share one root cause: on a line
  with no rate, a digit run the multiplier grammar could not place was dropped without a word. So the grammar is made
  one, and a backstop asks on what it still cannot read:
  - One range joiner (RANGE_TO) for an amount and a count alike: a `-` or `–` with optional spaces, an unspaced `—`,
    a spaced `to` or `or`. A spaced `—` is the clause separator, never a range.
  - One N (_COUNT_N) for a multiplier and a noun count: digits >= 1, their thousands grouped by commas or not
    (`1,000`), or one to twelve in words.
  - A marked multiplier's far end may repeat its marker (`x3-x4`, `3x-4x`, `3×–4×`), read at its top.
  - `thrice` (3) and `quadruple` (4) read as `twice`, `double` and `triple` do. MULTIPLIER, the list rules 5 and
    7(vi) share, gains them and an `N-fold` (`3-fold`, `tenfold`), which every reading read as x1 before
    (`cap US$1 thrice` signed at 1), so the earlier readings now ask on them.
  - W5e, the backstop, runs on every line once the multiplier phrases are read, and asks ("a multiplier the reading
    cannot place: <m>") on a multiplier marker left on the line (one the cap-only reading's rule 5 asks on: `×`, an
    `x` beside a digit, `times`, an `N-fold`, a `*` beside a digit; or an `x` beside a number word, a number with a
    magnitude or a bracketed number: `x thirteen`, `2kx`, `x(3-4)`) and on a number, a digit run or a number word,
    touching a read multiplier across a range joiner, a `,` or `.`, or whitespace (`3x-4`, `3x or 4`, `x 1.5`,
    `x 1,0000`, `3 × 4 runs`, `x three hundred`, `4 x3`). The cap-only reading's rule 5 gains the `*`, so
    `cap US$1 * 3`, which it signed at 1, asks.
  So `max US$60, 3x-4x` reads 240 (not covered at 200), `max US$10, 3x–4x` 40, `max US$0.25 x 1,000` 250 and
  `max US$60, x3—4` 240, and no multiplier the grammar knows reads at its bottom: it reads whole or asks. The shapes
  left to ask are named over-asks, never silent under-reads: a decimal multiplier (`x 1.5`, `1.5x`), a number beside
  a multiplier in another sense (`3 × 4 runs`, `x3 2 models`), a `×` or an `x` beside a digit that is no multiplier,
  a `times` in prose (`response times`), a `*` beside a digit (`US$0.25 * 1000`, a cron line's `0 5 * * *`), an
  `N-fold` and `x 0`. A multiplier word off the lists (`quintuple`) reads x1 in every reading, r3's class below.
  Rule 6 also asks now, in both earlier readings, on a letters-`$` marker that is none of the known dollars beside a
  number (`cap US$10 and S$500 for the retries`, `HK$500`, `500 HK$`): each signed at its cap before p48-4, though
  `S$500` is about US$370; the widest reading's W2(f) already asked on it.
  A replay of the gate literals in the tests and fixtures and the vault's spend lines (472 gates) changed no reading.
  Of 7,548 splices of their short literals into three gate shapes, 9 changed, each now asking on arithmetic written
  with an `x` (`15 x 3 = 45`) or on a lone `×`.
- **The plan judge.** `exposure -` prints the standing reading's {usd, why}, so a gate neither earlier reading prices
  now prints its widest amount, and the judge, which bounces only a null "usd", never bounces a one-cap gate in
  another currency, a range or a counted rate. Its fragment (task.workflow.js gatePricingBlock) said `cap 30 AUD`
  reads "no cap clause", which a judge could take as leave to bounce a priced gate (the engine trusts its usd-null
  claim); it now says a cap in another currency counts as one cap amount and prices at its ceiling rate, and that one
  the pricer still cannot read (`cap 30 AUD per run`, "no cap clause") may be listed, both examples pinned against
  the pricer in tests/gated-inputs.test.mjs. ADR 0038's bounce rule is unchanged, so a two-cap gate is still sent
  back for its format at plan time by ADR 0008's automatic `changes` (the follow-up below names it), and a bounced
  note still signs nothing. (Since the 2026-11-29 amendment, p56-7, below, the fragment lists a null-priced gate
  whatever its cap count and a priced split is not sent back.)
- **The open half.** The ruling's second sentence, a gate that names no amount goes back to its planner once and only
  then asks, is not built here: the engine's bounce still climbs a gates-only `changes` over a capless gate. It is
  filed as `[[thread-skill-a-spend-gate-naming-no-amount-goes-back-once]]`. (Built by p56-7: the 2026-11-29
  amendment below.)
- **The line-up with chorus-p96-23.** Chorus's sign-off suite (`[[chorus-p96-23-upkeep-repairs-a-rollouts-infra-halt]]`:
  Upkeep signs every sign-off whose effect can be undone) reads the halts the standing approval leaves. The widest
  reading shrinks the spend ones to a gate with no amount or cap word it can read, a rate with no stated most, or one
  over the line, so a variation of a spend under US$200 is signed here, by thread-skill's own reading, before any halt
  reaches Upkeep or him.

Accepted residuals, each safe because the gate's total is the implementer's ceiling (GATED_INPUTS_CHECK) and the
annotation records the total exposure, each pinned in tests/gated-inputs.test.mjs:

- (r1) A count beside a total amount, on a line with no rate, reads once: `cap 30 AUD for 3 runs` reads 35.10.
- (r2) An unknown currency word on a line with no rate is not read (`1000 rupees`), nor an ISO 4217 code written in
  lower case (`50 kwd`), which is a word; on a rate line either is a count in another unit, and asks. An upper-case
  code off the table asks in every reading (W2(f) and rule 6).
- (r3) A rate idiom off the lists, and not straight after its amount, reads x1, as does a multiplier word off the
  lists (`quintuple`), in every reading.
- (r4) The ceilings under-read a currency that rises more than 5% past its post-2000 high, or a currency word meant as
  a currency off the table worth more than its word's ceiling: today only a `dollars` or `bucks` meant as the Cayman
  Islands dollar (pegged at US$1.20).
- (r5) A bare `$` is USD, before its number or after it (`500$`).

Named over-asks, fail closed and pinned: prose `per`/`each`/`every`; a widening or uncapped word in the description
(`soft launch`); stray numbers on a rate line; `¥`; a count noun not adjacent to its number; a bound word with any
other word, or a parenthesis, between it and its amount (`the cap is US$10`, `cap (US$10)`); a hyphenated bound word
(`hard-cap US$10`); a line whose only bound word bounds a count (`US$0.50 per call, at most 40 calls`); an upper-case
word that is an ISO 4217 code, beside a number in another sense (`PHP 8`, `ALL 3`); a count restated on a rate line,
summed twice (`at most 40 calls (40 calls in all)` reads 80 calls); two multipliers on a rate line; and, from W5e, a
decimal multiplier (`x 1.5`, `1.5x`), a number beside a multiplier in another sense (`3 × 4 runs`), a `×` or an `x`
beside a digit that is no multiplier, a `times` in prose (`response times`), a `*` beside a digit (a cron line's
`0 5 * * *` too), an `N-fold` and `x 0`.

## Amendment (2026-11-20, p48-3: a recorded test-Login gate costs no sign-off)

After p39-3, schedule § 3.6 and orient's reshuffle R3 (c) record a `credential:` gate line that names only a declared
test Login (the sweep's `login.names` set under `[defaults] test_logins`): the task gets `plan_approval: required` and
the test-Login Planner line, never an ask ahead, and execute's standing approval signs the gate at the stop with no
question (the 2026-11-05 amendment). orient-all did not know this. readiness-grade.md § The grade keeps such a hit a
`credential` gate, since the sweep is the recall floor for `gates`, and `estate-rank.py` `figures()` charged
`signOff` (`REVIEW_MINUTES`) for any gate, so the estate pass ranked the task as if it cost Lachy a sign-off minute
it never costs.

- **The decision: charge no sign-off.** `estate-rank.py`'s `review.signOff` is 0 for a task whose `gates` is
  `credential` alone and whose note shows the gate is a recorded test-Login gate under the machine's declaration of
  now. `recorded_login()`'s docstring holds the one copy of the rule (fail closed, the first failure charges): the
  scan row's note is a vault-relative path; the note is readable; its body is read by next-action's Note span (a
  CRLF fence does not fool it), with every recorded test-Login Planner line blanked, since that line's own words name
  credentials; the sweep finds at least one credential hit; every hit carries a `login` field (it sits on a
  `credential:` gate line naming a Login); every reading under `[]` stops at step 7 (`NO_LOGINS_WHY`); and under the
  declared Logins every hit's reading names its Logins. Any other credential hit (a service name, an env key, a deny
  word, an undeclared Login, a conjunction), an unreadable note, no declaration or a refused file charges it, as
  before. A task that also holds `spend` or `irreversible` is charged: the other kind asks, or is residual (x).
- **Why the ranker, not the grade.** The grade could drop or mark the hit, but a mark written by the grading agent
  cannot be checked against the declaration, and `gates` feeds the sign-off backstop (ADR 0054 d2) and the Grade log.
  So `gates` keeps `credential`, readiness-grade.md's "a hit's `login` field changes nothing in `gates`" stands, and
  the ranker reads the note itself, deterministically, so the task note's Verify (`test_logins = ["dummy"]` gives
  `signOff: 0`; none declared gives 1) holds by the file, not by a model.
- **The I/O it adds.** `rank` now reads the note of each graded task gated `credential` alone, and, once per run and
  only when one such note's Login reading reaches step 7, rollouts.toml's `[defaults] test_logins` through
  gated_inputs.py's `declared_logins()` (renamed from the sweep CLI's private `_declared_logins()`): resolve(repo=None),
  in process, no git, no subprocess, no bytecode. A file that will not resolve charges every such gate, with one
  `test_logins:` line in the rank's `warnings[]`. The built-in `[]` (no file, no key) charges with no warning; an
  explicit `test_logins = []` is refused by rollout-settings.py, so it lands in the refused case. rollout-settings.py's
  header, estate-rank.py's header and orient-all's Scope **Reads** name the read.
- **Pinned.** tests/estate-rank.test.mjs R9 ranks a vault of its own under temp HOMEs: a dummy-Login gate with the
  recorded Planner line and a CRLF one go free under `["dummy"]`; a prose service, a deny word, an undeclared Login, a
  mixed gate and a note with no hit are charged; no file and a refused file charge all seven, the refused one warning
  once per run; and a run whose notes never reach step 7 reads no file.

Accepted residuals:

- (i) An under-charge: the ranker trusts the sweep, never the grader's reasons. A task the grader marked `credential`
  for a reason the sweep cannot see (a credential named with no list word), whose only swept hit is a dummy-Login gate
  line, gets `signOff: 0`; and a hand-written line that starts with the Planner prefix is blanked whole. Either costs
  one minute of Leverage, never an ask: the gate is still declared at the plan gate and asked at the stop if it must
  be.
- (ii) Over-charges kept: a prose credential word the grader would dismiss still charges (the ranker cannot dismiss);
  a test-credential class gate (ADR 0063) still charges, since resolving the class needs `rollout-settings.py --repo`
  (git) and signing it needs its keys' presence in the env file (ADR 0063 residual (viii)); and a spend gate the
  standing approval would sign still charges (residual (x)).
- (iii) The Planner prefix has a third literal copy: schedule § 7 holds the line, reflect.py's
  `RECORDED_CREDENTIAL_RE` and estate-rank.py's `TEST_LOGIN_PLANNER_RE` key on its prefix. R9 copies the line
  verbatim and two contract tests find it by the same prefix, so a reworded line is caught.

## Amendment (2026-11-29, p56-7: a spend gate that names no amount goes back once)

The 2026-11-13 amendment built the first half of the ruling of the 2026-11-12 orient grill. This builds its second
sentence: "A gate that names no amount at all goes back to its planner once to restate it with one; only a gate that
still names none asks him." It rests on Lachy's standing word that no variation of a spend under US$200 stops a
rollout (Chorus ADR 0108 d4).

What stood: ADR 0038 decision 2's gates-only bounce was held back by a cap-count backstop in the engine.
task.workflow.js `gateBounceOf` returned null (an ordinary `changes`) for any named gate whose own line held no cap
amount, or more than one (`capAmounts`), and the plan judge's fragment told it never to list such a gate. So a spend
gate naming no amount (`spend: some API`, `spend: x — no cap`, `spend: y — cap TBD`), or a split the pricer cannot
sum, took ADR 0008's automatic `changes`, which climbed a rung each round until the task was plan-blocked, never
gate-pending.

- **Bounce whatever the cap count.** `gateBounceOf` keeps one check: each gate the judge names is one of the plan's
  parsed spend gates (`normalizeGate`). The backstop and its helpers (`CAP_AMOUNT_RE`, `capAmounts`) are gone. A
  gates-only `changes` over null-priced gates, whether they hold no cap, one the pricer cannot read or several it
  cannot sum, goes back to its planner once with no climb; after that bounce, or on the last plan round, its gates go
  to sign-off as gate-pending with the bounce paragraph, never plan-blocked. A planner that restates the gate with an
  amount gets an ordinary approve, and the standing approval prices and signs it.
- **A priced split passes.** Since p48-4 the widest reading sums a split (`spend: x — cap 10 USD; cap 5 USD` prints
  15), so sending it back for one Cap would cost a round over a gate the standing approval signs anyway, against the
  standing word above (decided for him at /thread:schedule, 2026-11-24). The fragment tells the judge never to return
  `changes` over a gate whose "usd" is an amount for its format alone. The planner and reviser are still taught one Cap
  per gate (teach the strict form, accept what prices); a split whose sub-bullets break its sum is still an ordinary,
  climbing `changes`.
- **The fragment's wording** (gatePricingBlock and PLAN_JUDGE_PRICED's gateBounce description): list a gate whose
  "usd" is null whatever its own line holds, with its examples; with pricing on, the checklist's automatic `changes`
  for a gate without a cap is this bounce; a priced gate is never sent back for its format; and the other-currency
  sentence loses "counts as one cap amount", which only made sense under the backstop. tests/gated-inputs.test.mjs
  prices every example the fragment names, and tests/contracts/cap-promise.test.mjs pins the sentences
  (`judge-cap-count`).

Scope: all of this holds only while `args.gatePricer` is set, that is while the task's standing approval is on. With
it off there is no fragment and no gateBounce in the schema, and a capless gate is ADR 0008's climbing `changes` as
before; the pricer-less prompt and schema bytes are identical (prompt-invariants' hash pins are unmoved). The plan
judge's checklist bullet ("a spend gate without a cap … is an automatic "changes"") renders in both and is unchanged.

Trust: the engine cannot run the pricer, so whether a listed gate printed null stays the judge's claim. The backstop
was the engine's only independent check, and it covered only lines with no or several cap amounts. A judge that
wrongly lists a priced gate now bounces it whatever its cap count: an over-ask, never a signature, since the bounce
section keeps the note from the standing approval (task-engine C15, reconcile-rollout-standing S8).

Engine snapshots (skills/_shared/engine-snapshot.md): no Run record line, note line, section form or row key changes.
`BOUNCE_MARK`, `## Gate bounce (awaiting sign-off)` and the row's keys are as before, and an older snapshot's
reconcile reads a bounced note carrying a capless gate as it reads any other (its gate text is opaque to it), so no
migration. The priced plan judge's prompt and schema bytes change, a deliberate resume-cache break for calls that pass
a `gatePricer`: a call launched before this change resumes on its own `scriptPath` (ADR 0043) and replays the old
fragment. No version marker tracks prompt bytes (p48-4 bumped none either). A sign-off pause never moves a rollout,
so a signed-gate resume replays on the snapshot that bounced it (task-engine C11).

Pinned: task-engine C7b (four null-priced gates, none, one unreadable and a two-cap split, each bounced once and
then gate-pending with no climb), C4 (a capless bounce on the last round), C7c (a gate naming no amount, restated
with one, approved with no bounce paragraph); reconcile-rollout-standing S14 (the Verify, `spend: x — no cap`, end to
end: gate-pending, the bounce section, the standing approval's ASK with the pricer's "no cap clause", his sign-off).

Accepted residuals:

- (i) A judge that flags a capless gate but leaves gateBounce empty, or mixes it with other feedback, still gets an
  ordinary `changes`, which climbs (task-engine C2, C8).
- (ii) The priced-split rule lives in prompt wording only: a judge that still sends a priced split back for its format
  costs a round and a climb, never a stop.
- (iii) The implementer of a signed capless gate works under an approved gate with no amount, as it already does for
  a capless gate found mid-run and signed by hand.

## Amendment (2026-12-03, p60-3: a month set to cross the line is asked before the run)

Lachy's words on the spend card of the 2026-11-26 Thursday sitting: "I reckon we can go with a $600/month line spend. I
wasn't aware that this was $200/month. I thought this was just $200 in one rollout. We can definitely increase this but
also it should be asked of me if it looks like it's going to go over it." The sitting raised `[defaults]
spend_approval_usd` from 200 to 600 on his word; the orient of 2026-12-03 kept one number for a single spend and for
the month, and left the asking to this task.

Chorus ADR 0108 d4 (Chorus repo) still holds: spend under the line is never asked, and a spend the standing approval
signs never reaches him. This amends d4's "never asked ahead" for the month line alone: a month this run looks set to
take past the line is put once, before the run, never mid-run.

- **Where.** Schedule § 1.5's Pre-flight round, as its last question (**The month line**), once **The final call.**
  has fixed the queue and before any note is written: on the parallel path, on the serial path (S3.5 runs § 1.5) and
  under orient § 6 and § 7, whose schedule puts the round.
- **The sum** is a script's, `unfinished-rollout.py spend-ahead` (its header is the one copy), never the session's
  arithmetic. It resolves the one limit the run's unstamped tasks will sign against, as `approve-gates --standing` will
  (a join's rollout stamp, else the Project root's settings; a serial set `[defaults]`, since a serial note has no
  `Project root:`), reads that month line's signings from the same ledger the engine sums (every untagged line
  included, fail closed), and adds what the queue's spend tasks could add.
- **The count rule.** A queued task with no stamp of its own counts when its grade names `spend`, its note holds a
  pending `spend:` bullet, or it holds his named ceiling (step 7's Spend line). Its amount is gated_inputs.py's
  `spend_ahead()`: his named ceiling first; else its spend gate lines, each priced by the standing reading or at its own
  widest amounts, a gate naming no amount counted at the line; else the amounts its prose names, line by line, each
  value once. A note that only talks about money, with no grade naming spend, adds nothing.
- **The question.** Only when at least one task counts and the month's signings plus what the run could add are above
  the line (strict; the line is inclusive, as `covered()` is). A run that counts no task is asked nothing, a month
  whose signings are already past the line included (an untagged line, a limit lowered mid-month, a join on a lower
  stamp): its yes would record nothing. It names the month, the line and its source, what is signed, each task with its
  amount and how it was read, the total, and the signings on other lines, then the Note; two options, `Go past the
  line for these tasks` and `Keep the line`, with no recommendation (asking.md § 6's Sign-off Framing).
- **The record.** On his yes, step 7 (or S6, or Join) writes on each counted task `spend_approval_usd:` (the line, or a
  priced gate's own amount above it) and a `- Month line:` bullet under `## Decisions (asked ahead <date>)`, which
  names the answer, the month's figures, the task's counted amount and how it was read, and says the stamp is a
  sign-off ceiling, never the task's budget. A task stamp was picked because every engine snapshot since p48-2 already
  reads it: it gives the task its own limit and its own month line, so its priced gates sign off the shared line and
  the engine's signing is unchanged. `Keep the line`, or any other typed answer, writes nothing.
- **A later schedule.** A `spend_approval_usd:` stamp equal to the amount its note's `- Month line:` bullet names is
  that answer's record, never a limit he named (schedule § 3.6): it is shown as signed ahead at the month line, it gets
  no Spend line, and `spend-ahead` skips it as the answer's. A stamp above that amount is a limit he named since.
- **The window.** The calendar month of the run's clock, local time, each ledger line placed by its own stamp's month,
  as `_standing_month_spend` places it; the signings on other lines (`otherLines`) read the same window. The task
  amounts, the stamps and the grade are read as they are now.

Decided for him (overturnable):

- The month line is the round's last question, on both paths.
- Which tasks count: the grade's `spend`, a pending spend bullet, his named ceiling. A spend only § 3.6's sweep finds
  is named on step 8's `Month line:` line (`not counted at the month line`), never counted.
- The reading order: his named ceiling, then the gate lines, then the prose, read line by line.
- What the yes signs: each counted task its own US$600 a gate and its own US$600 month line, for a spend the standing
  approval can price, so n tasks is up to n × US$600. The question's yes description says so with the total.
- The stamp is a sign-off ceiling, never a budget, and his named ceiling still caps its task.
- An amount above the limit for one task: a priced gate line is stamped at the gate's amount, so the yes covers it; any
  other reading keeps the stamp at the limit and the question flags the task. The setting itself stays one number, so
  the 2026-12-03 ruling that one number stays holds.
- A typed answer writes nothing, a yes in his own words included: only the label is a yes, so the record's quoted
  answer is always his. The session never writes a wider grant than the question showed.
- The crossing is strict: exactly at the line asks nothing.
- A serial set resolves `[defaults]`, the line its Legs sign on.
- Signings on other lines are shown apart, those under a named limit and those on another shared settings line.
- Two limit-holders are never folded at schedule § 4.5, and a combined note takes its one member's limit.
- A month-line stamp is never read as a limit he named.
- A read that fails is a `WARN:` on step 8's line, never a question.

Accepted residuals:

- (i) The grant is wider than the sum shown: the question shows what the run could add, and the yes gives each counted
  task its own line up to the limit.
- (ii) Signings after a yes leave the shared line: a later run in the same month sees the same `signed` figure, with
  the stamped tasks' signings shown apart as `otherLines`, and is asked only when the shared line itself would cross
  (residual (i) of the 2026-10-27 amendment, and p48-2).
- (iii) The stamp outlives the run: a stamped task that is deferred keeps its limit and is never asked again; § 3.6
  says how a later schedule reads it.
- (iv) A spend the grade did not name is not counted and signs on the shared line: step 8's and S7's `Month line:`
  line names each such task, so its mid-run stop is expected. Counting the sweep's hits would over-count every note
  that only talks about money.
- (v) A gate the standing approval cannot price still reaches him mid-run, as the yes description says.
- (vi) The prose reading is an estimate: an over-count costs one extra question near the line, an under-count the
  mid-run stop of before.
- (vii) The stamp is written by hand at step 7, S6 or Join, as every named limit is; a missed stamp means that task's
  gate asks mid-run.
- (viii) S4's display `<t>` can differ from the line a serial chain's Legs sign on, an older mismatch; the month line
  reads what the Legs resolve.
- (ix) The forms that put no round (the orient-all fork, the chain, the Backlog orient) still first meet the month
  line mid-run: a follow-up is owed, and is not built here.

## Amendment (2026-12-04, p60-2: Upkeep's signature on a reversible sign-off)

At the twenty-seventh Chorus orient (2026-11-09) Lachy picked *all but the irreversible*: a rollout's sign-off whose
effect can be undone (a merge, a publish to his own tools, a config change, a test-mode credential) is Upkeep's to give
for him. Chorus ADR 0052, as amended 2026-11-24 (chorus-p96-23), built Chorus's half: for a halt `awaiting sign-off:`
whose every gate its classifier reads reversible, Upkeep sends the lead one Prompt (`Chorus: Upkeep repairs a halt
awaiting a sign-off: …`, which signs nothing) and answers repair's sign-off question `Sign off` at its door, with a
note that starts `Signed by Chorus (Upkeep) for Lachy`. That branch stayed dormant, logged `held`, until repair carried
a contract mark, since repair's sign-off question had no fixed shape and `approve-gates`' caller contract allowed only
Lachy's own word. This amendment is thread-skill's half.

- **The fixed question.** Repair asks each gate-pending task's sign-off as one question in a fixed shape (repair § 3b,
  *The sign-off question*): header `Sign-off`, not a many-pick; its words `[yours] Sign off [[<task>]]?` and then each
  pending gate verbatim on its own `- ` line, nothing else; its first option `Sign off` and no other so labelled. An Ask
  that holds one holds only sign-off questions, at most four, across several Asks when more tasks wait: Upkeep's door
  reads a whole Ask and passes any Ask with one question off the shape to Lachy, so a block, dependants or needs-you
  question goes in an Ask of its own.
- **His standing word.** A `Sign off` whose note starts `Signed by Chorus (Upkeep) for Lachy` is taken as his
  sign-off, given on his standing word of 2026-11-09: repair runs `approve-gates --upkeep-note "<the note, verbatim>"`
  for that task alone. Under Upkeep's sign Prompt it runs the verb only for a task whose own question came back
  `Sign off`, never from the Prompt's words.
- **Three marks.** The signing is marked Upkeep's in three places, so the Hands-off rate and Chorus's restart settle
  can tell it from his: each `## Approved gates` line reads `(approved <date>, signed by Upkeep for Lachy)`, with no
  inner parenthesis, so every suffix reader on both sides still strips it and reads its date; one `## Notes` line on
  the task note says so in the same save; and the `gate-signed` event carries `by: upkeep`. score.py counts it in
  `notCounted.upkeepSignOff`, never as a `signOff`, and a chain's set-aside it moves reads `gate-signed (upkeep)`.
- **The fences.** `--upkeep-note` refuses a task whole, nothing written, when a pending line is a spend (spent money
  cannot be undone, and this ADR's standing approval stays the one unattended spend path), hits an
  `IRREVERSIBLE_THINGS` word, names no gate kind, or the note carries a plan judge's bounce or an open `## Needs you`.
  It never goes with `--standing`. These sit behind Chorus's own classifier, which holds each such gate first.
- **The reinstate.** Under a sign-off pause and Upkeep's Prompt, once every gate-pending task reads signed, repair
  reinstates with `/thread:execute [[<rollout>]]` in the same Turn; while one stays unsigned, or under any other pause,
  it reinstates nothing. A hand-run repair leaves the reinstate to Lachy, as before.
- **The contract mark.** repair's SKILL.md carries the one line `sign-off-contract: upkeep-1`, alone in a fence, added
  with the question and the verb in one commit, so a rollout's engine snapshot carries all three or none. A rollout on
  an older snapshot stays dormant: Chorus reads no mark there and the sign-off reaches Lachy, logged `held`.
  tests/contracts/repair-upkeep-sign.test.mjs holds the mark, the shape and Chorus's constants by value.

ADR 0008's "a declared gate always pauses for a human" now reads: for a gate whose effect can be undone, Upkeep may
sign for him on his standing word, and the record says it did. His own `Sign off` is unchanged and still counts as
his act.

Decided for him (overturnable):

- Upkeep's signature is no act of his in the Hands-off rate: he gave the standing word, so a signing he never made
  spends no attention.
- The suffix is `(approved <date>, signed by Upkeep for Lachy)`, with no inner parenthesis, so Chorus's and
  thread-skill's suffix readers both read it.
- A spend gate under `--upkeep-note` is refused: Chorus holds every spend, and the standing approval is the one
  unattended spend path.
- The reinstate runs only under Upkeep's Prompt: a hand-run repair leaves it to him, as today.
- One flag, `--upkeep-note`, not `--by` beside a note: one caller, one signer.
- asking.md cites the question by its label, `repair § The sign-off question`, so the reference check holds the cite
  to the exact label.
- The kind-less, bounce and needs-you fences mirror Chorus's own; a credential gate is left to Chorus's classifier,
  which holds every credential but a test-mode one.

Accepted residuals:

- (i) The Framing's Note sits in an option's description, since the shape forbids extra lines in the question's
  words. A lead may drift from the shape; Chorus then fails closed and the question reaches Lachy.
- (ii) Chorus logs a signing made without the question (`given`, `asked: false`) but cannot prevent one; the Don't
  in repair, the Prompt's own words and the verb's fences are this side's guard.

## Amendment (2026-12-16, p67-2: a hands-on step reaches him the day a chain is scheduled)

**The reproduction.** GifLab's `giflab-p16-1-rater-panel-spike` says that Lachy creates the crowd-service account and
adds his card before the panel can run, and its `## Approved gates` signs its spend and its API key. `serial-chains.py
plan --tasks giflab-p16-1-rater-panel-spike` wrote it a chain with `leftOut` empty: the hold readers read only gate
kinds, and a signed credential is no done step, so the chain's Leg would have stopped mid-run on a step only his hands
can do. The sweep's hits on the note were spend and credential words alone; none named the account or the card.

**The rule, on both paths.** A task that needs a step only his hands can do before an agent can finish it, wherever in
its work the step falls, is held out of that schedule with its dependants, and its line is written at once under its
`## Left out at schedule`: `<slug>: hands-on step: <step>; say when it is done, and it is scheduled again with what
waits on it`. `unfinished-rollout.py needs-you` lists it that day as his, and a dependant's line reads `do [[<row>]]'s
hands-on step`. Nothing is asked at schedule: the step is his hands' to do.

- **Parallel.** Schedule § 1.5's **A hands-on step** reads `gated_inputs.py hands-on` over the candidates less the
  kept, judges each hit as § 3.6 judges one, and passes each step as `preflight --hands-on`, which puts the task out as
  `hands-on` and its dependants as `dependency`, unasked. A carried task that has started is never read or held. A
  carried `queued` held task, and each carried dependant out through it, leaves through step 6's `defer`. An empty
  graded set's `queue[]` is the candidates less each held task.
- **Serial.** S2.5 reads the same verb over S1's members and passes each kept hit as `serial-chains.py --hands-on` on
  the S2 re-run; a later plan reads the row's own record and holds it with no flag.

**Why no gate kind.** A gate is signed; a step is done. A signature is a word he can give from anywhere, which the
engine reads as a go-ahead, and a done step is a fact about the world that no `## Approved gates` bullet asserts.
p16-1's shape is exactly that gap: its credential is signed and its account is not made. A gate kind would have let a
signature clear a step and widened every gate reader, so a step is a hold of its own (`gated_inputs.py`'s part 11),
read only by the hold readers.

**The done record.** His Done on the step's card at orient § 3.7 writes `- <step>[; <his Note>] (done <YYYY-MM-DD>,
his word)` under the task's `## Hands-on steps done`. `step_done` binds a bullet to a step by its text (equal after
case and whitespace, or the step then `;`), with no date rule: a bullet carries no link to any other act, so a date
rule would let an old or same-day bullet clear a new step.

**The freed schedule and its exit.** A row whose steps are all done reads freed: a `system` item, counted in
`clearing`, never in the Stops pass's `stops[]`. Its project's next default or Steer-only orient, a child orient
orient-all starts included, schedules it in § 6's **Freed by his Done** with no second ask about the step, its waiting
dependants with it; schedule's Pre-flight still asks any decision its grade names. That § 6 copies the freed task's
step entries verbatim before routing, and removes exactly those once it is done with the task, whatever schedule
decided; a task no schedule read keeps them, and the next orient takes it as freed again.

**Where a freed row waits.** On the needs-you list, `system`, in stop-cards' `freed[]` and the Stops pass's `freed[]`,
never on a card and never acted on by the pass. Look only, a dry run, an area or scoped target and `--backlog` read
none of it.

Accepted residuals:

- (i) A step reworded between its line and his Done holds once more: the text rule misses it, and he says Done again.
- (ii) An over-hold costs one row and a Done: a hit kept wrongly leaves its task out of one schedule.
- (iii) The Chorus Stage's own needs-you board offers no Done yet, so his Done lands only at orient § 3.7: a Chorus
  follow-up is owed.

Decided for him (overturnable):

- A hands-on step is no gate kind: a signed gate is no done step.
- A task is held whenever it needs the step before an agent can finish it, not only when the step is its first move.
  The alternative, a split at orient (the step's part one task, the rest another), was weighed and left to the
  reshuffle.
- The done record is text-bound, with no date rule.
- His Done is the step's only ask. Schedule's Pre-flight still asks what the grade names: a held task is never graded
  while held, and grading on the day it is held was weighed and not taken, since an ungraded answer is never recorded
  and a later grade may name a new decision.
- Freed serial rows are written as a new chain, since there is no row-append verb; `dep_holds` and the turns live
  chains take by rank keep the order (ADR 0067 d4, d9).
- A dependant in another project gets a card with no schedule option (`Not yet`, `In my words`): its row's own card
  takes his Done.
- A freed row stays a `system` item until its project's next orient, whose § 6 takes its step entries off once it is
  done with the row.

## Amendment (2026-12-27, p79-1: a credential a note declares is asked before the run)

**The reproduction.** The Stripe checkout leg of `animately-app-rollout-2026-12-16` declared its production test
account in its note (`- credential: a production test account …`) and was graded with a credential gate. Its schedule
still queued it unasked, and it stood about 36 hours at its plan gate until he signed it by hand. No rule was skipped:
two rules left a gap. `preflight --ask-gates` opened a gate only when the grade named a kind and the sweep found no
word for it (p56-2). The note's line was a sweep hit, so the kind read `swept` and passed to schedule § 3.6, which
asks only in a standalone run's confirm batch: under the Backlog orient, the chain, the Stops pass and orient-all it
stamps the task and asks nothing. So the better a note declared its credential, the less likely it was to be asked.
The serial path already held such a row (p56-3); the parallel path did not.

**The rule.** `estate-dispatch.py preflight` reads the credential gates each candidate's note declares on every call,
with no flag to forget, whatever the task's grade. Each gate is signed, recorded or open. An open one leaves its task
out as `unsigned` with its Dependent closure. A run he is at puts one question per gate in § 1.5's round, and each yes
writes that gate's own bullet, verbatim. A run he is not at writes the task's `## Left out at schedule` line, which
`unfinished-rollout.py needs-you` already lists. `gated_inputs.py`'s part 15 is the one copy of the reading.

**What counts as declared** is a closed allowlist, so prose about a credential is never read as a gate:

- a top-level list item that opens `credential:` or `credentials:`;
- a `credential:` part of a line that opens with a bold gate label (`**Gated inputs:** …`,
  `**Gates to approve** (…): … · …`).

A plain negative (`none`, `not needed`, `n/a`, `no`, a dash alone) declares nothing.

**What signs one** is a ladder that fails closed, each `credential:` line of `## Approved gates` signing at most one
gate. A line there is read as a declaration is, so an older bold or plural bullet counts; R5.2 and § 1.5 write only
`- credential: …`, the one form the claim compares:

1. equal text, whoever signed it, which is the claim's own compare, and the only rung for a gate under
   `## Gated inputs (awaiting sign-off)`;
2. `<gate>; <his Note>` with his signature;
3. a paraphrase with his signature, only when one gate and one such bullet are left, they open with the same four
   words, and their scopes are equal sets: the keys, services, Logins, key prefixes, projects, addresses, mode words
   and credential nouns each names, and what each does with them, its read and write verbs and its `to …` clauses. One
   function reads both sides, so a bullet that names more than the gate signs no more than a bullet that names less,
   and a sign-off to read never signs a delete.

**What records one.** The class's own reader must pass the line, by the route `approve-gates --standing` takes,
against the live declarations: `[defaults]` on every run, and the repo's table on a parallel one (`preflight --repo`).
§ 3.6 still stamps such a task and writes its class's Planner line, since nobody signed it. A `- Planner:` line alone
clears nothing: the standing approval signs from the plan's declaration and the live class, never from that line, so a
gate its reader refuses would still stop the task mid-run.

**The departure.** ADR 0063 decision 6 (b), and its twins for test Logins, metered keys and read keys, say a task that
holds its class's Planner line is recorded, never asked. For a line the note declares, that now holds only when the
class reader passes the line; one it refuses is asked once, at § 1.5. Every declared gate in the vault that stood
beside a class Planner line on 2026-12-27 passes its reader, and orient's R5.2 now rewords a line it records to its
class's template form, so new ones pass too.

Accepted residuals:

- (i) A second credential named only inside a parenthesis, in no recognised word, reads as signed by a paraphrase: the
  incident's own gate describes its one account that way ("an email and password, or a stored session"), so no word
  rule can tell the two apart. So does another act that neither a listed verb nor a `to …` clause names. A paraphrase
  that words the same `to …` clause another way is asked once more, the side to fail on.
- (ii) His yes on a loosely worded test credential is an ordinary sign-off, so the standing approval's check that its
  keys are in the class's file never runs, which is how p8-1 failed (ADR 0063). No repo declares `test_credentials`
  today, and a line R5.2 worded is recorded, not asked. Rewording the line and running `preflight` again was not
  taken: a session that rewords a gate until it clears unasked is the judgement this amendment removes.
- (iii) Forms not read are still first met mid-run on a run he is not at: prose under a gate label, a bare
  `credential:` paragraph, and nested, quoted, fenced or backticked lines.
- (iv) `needs-you` can clear early: `unsigned_hold`'s date rule reads any later credential bullet of his as signing
  every left-out gate, so after he signs one of two the other may leave the list. `preflight` still holds the row and
  asks at the next schedule.
- (v) A `## Left out at schedule` line keeps its serial frame ("and chains it once approved") on a parallel task: its
  reader parses that frame, and notes already hold it.

Decided for him (overturnable):

- A task with an open declared credential is left out and listed where nobody is there to ask, never queued to stop
  mid-run.
- A declared `irreversible:` gate is out of scope: such lines are often conditional (the incident's own reads "only if
  the leg needs a change"), so a hold on each would raise false asks. The grade's reading (p56-2) still covers the
  kind.
- The estate pass's own Decision round (orient-all § 4) does not put the question: the task reaches him through
  `needs-you` and orient-all § 8. Adding it to that round is a possible follow-up.
