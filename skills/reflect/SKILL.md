---
name: reflect
description: 'Use to score a rollout and tune the operator''s rollout settings: a Reflection over its Run record, by hand or weekly. Triggers on "reflect on [[rollout]]", "how did [[rollout]] run", "how did the rollout run", "score this rollout", "what bound the rollout", "should I raise the parallel ceiling", "run the weekly Reflection", "reflect on this week''s rollouts", or /thread:reflect. Scores the Run record (Hands-off rate, Quality, Guardrails) and proposes Tunings; by hand it applies only the ones Lachy picks, and the weekly reading files bugs and lands agreed knobs, never a rule. Not for Chorus''s Companion record: "reflect on the Companion" is Chorus''s /reflect.'
---

# /thread:reflect — score a rollout, propose Tunings, apply the picked ones

`/thread:reflect [[rollout]]` is the **Reflection** (`CONTEXT.md` § Run record and tuning; ADR 0032): it reads a
rollout's Run record, scores it on its two headlines (ADR 0037 d1), **Hands-off rate** (the share of landed tasks
with no act from Lachy once the run started) and **Quality** (how few Escapes its landed tasks produced), then on
the Guardrails (Throughput, bounded so an overnight run still finishes by morning, and Review churn among them),
names what bound it, and proposes **Tunings** to the operator's rollout settings (`~/.config/thread/rollouts.toml`).
By hand (steps 1–8) it changes nothing itself: Lachy picks. The **weekly reading** (steps 9–17, ADR 0037 d3–d5)
reads every rollout since the last one, traces each cost to the rule that produced it, and lands only what ADR 0037
d5 lets it land unasked (a bug task, a knob three Reflections agree on, the revert of one that breaches); a rule
always waits for Lachy. Every number comes from scripts, and the model only runs them, reads what they print and
passes Lachy's answer on:

- `skills/reflect/scripts/score.py` computes the scores and the proposals. It reads only, but for the blame
  store `escapes.py` keeps; its header is the one copy of every rule (running time, the binding constraint, the baseline, the proposal rules), and
  `skills/reflect/scripts/escapes.py` beside it, which it loads, holds the rules for the Escapes and Quality.
- `skills/reflect/scripts/tune.py` is the **only writer** of `rollouts.toml` and of `tunings.jsonl` (the
  Reflection's line beside the record) in a Reflection: no other step here writes either. Outside it `rollouts.toml`
  has two more writers: `inert-paths.py` writes only `inert_paths` (a repo's Inert paths), and `rollout-settings.py
  declare` writes any other key he has ruled on (ADR 0063's 2026-11-24 amendment), Tuning keys included: `tune.py` then
  reads that value as a hand edit (its `--revert` reason prints `a hand edit, left alone`). Never edit
  either file by hand from this skill, and never compute a score or write a Tuning in the conversation.
- tune.py is also the one script writer of each drawn role's **Fable ceiling** (ADR 0079 d6 and d9, p46-10): its home
  is `rollouts.toml`'s `[defaults] fable_ceiling_<role>`, in percent, seeded by `~/.config/thread/ladder.toml`'s
  `[share]` for a role `rollouts.toml` does not set. arms.py proposes a move; tune.py `--ceilings` lands an agreed one
  at step 14, `--ceiling-revert` reverts one on its declared risk, and `--ceiling-yes` applies Lachy's yes to a
  decision-task item (§ Deciding the decision task). Every move writes one `ceiling` line in `tunings.jsonl`, its
  record. While the Fable switch reads off for a role (Chorus ADR 0137, `ladder.py`'s `fable_on()`), its ceiling reads
  as none and none of the three moves it. Nothing in this skill writes `ladder.toml`.
- `skills/reflect/scripts/reflect.py` is the **only writer** of `reflections.jsonl` (the weekly reading's Watches,
  proposals, Time-lost ledger lines, attention lines, arms lines and close), and of the bug and decision tasks it files. Its header
  is the one copy of its rules.
- `skills/reflect/scripts/ledger.py` prices the **Time-lost ledger** (ADR 0051): the hours each cause class cost,
  summed from the Run record across every rollout. reflect.py loads it; it reads only, and its header is the one copy
  of the model (the classes, the precedence, the waits on Lachy, the baseline and the Monthly audit's month rule).
- `skills/reflect/scripts/arms.py` reads the **arms** (ADR 0079 d9): each drawn role's Opus and Fable arms side by
  side, the plans' before and after, and the Fable calls by kind, and proposes a role's Fable ceiling once three
  Reflections agree. reflect.py loads it; it reads only, and its header is the one copy of its rules.
- `skills/reflect/scripts/attention.py` reads the **attention ledger** (ADR 0056): the questions put to Lachy, from the
  session transcripts, each PR's /fresh-review trail, each rollout's wait to start, and the work items and rollouts that
  circle without merging. reflect.py loads it; it reads only, and its header is the one copy of its rules.
- `skills/reflect/scripts/reflect-due.py` says whether the weekly reading is due (ADR 0037 d4 and d6, ADR 0051). It
  reads `reflections.jsonl` only and writes nothing; its header is the one copy of its rule.

**Plugin root.** A command taken from text read as a file (a plugin file this skill sends you to, or this SKILL.md itself when a router or `sed` reads it instead of the Skill tool rendering it) runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

The Reflection takes Chorus's word and shape (ADR 0037 d2): record → proposals → Lachy picks → the tune script, and
for the weekly reading, Chorus's span → Watches → close. It reads rollouts' Run records, never the Companion's:
"reflect on the Companion" is Chorus's `/reflect`.

**The contract.** The loops share one contract: `~/.agents/knowledge/reflection-loops.md` (the estate copy, canonical;
Chorus's `/reflect` cites it too): the words, the ledger line, the cadence and what lands alone. Read it, when it is
there, before a `--weekly` or a `--decide` run; the scripts never read it. Each loop keeps its own engine and its own
records (ADR 0037 "Considered" declined one shared Reflect skill), so the script headers stay the one copy of what
Thread does, in the contract's words:

- **Reflection**: a reading of a span after the fact that traces what cost Lachy to the rule that produced it, and
  proposes Tunings. Never *review* (code review's word) or *retro*. The by-hand form scores and proposes; the
  weekly reading also traces.
- **Watch**: a pattern seen once, carried to the next reading. Thread's sighting is per rollout, so it becomes a rule
  proposal when another rollout shows it again, or at once when Lachy confirms it (step 12) (the Time-lost ledger's and
  the circling detector's Watches count readings instead: steps 13a and 13b).
- **Tuning**: one change at one of three altitudes: a **knob** (a number: cheap, reversible, and it may land on its
  own), a **rule** (a grill and an ADR before a build; never lands unasked) and a **bug** (filed as a task, never
  picked, never filed twice). Chorus's word and map altitudes are not Thread's. A knob that lands is its own `applied`
  entry on tune.py's one `tuning` line, which carries every pick of a by-hand Reflection (step 7) and every knob one
  `--auto` call lands (step 14); in the weekly reading each Tuning is its own `proposal` line in `reflections.jsonl`
  (one per knob_key, bug and rule item: steps 13–15).
- **A quiet reading** has no new Watch, no rule proposal, no bug and no Guardrail breach; a knob proposal step 14
  holds while it gathers agreement (`held <key>: agreement <n> of 3`), and a knob that landed on its own, keep it
  quiet. Its flag is `close`'s `quiet` (step 16).
- **The cadence** is weekly, fortnightly after three quiet readings in a row, and weekly again after any reading that
  is not quiet: derived from the `quiet` flags, never kept as a written value (a line's `cadence` says what it was
  then). Thread counts it in Melbourne dates: the reading falls due on the Thursday Reflection Routine's morning, the
  Thursday after the last one, or the one after that on the fortnightly cadence (`reflect-due.py`), where Chorus counts
  sittings.

## Scope

Reads the rollout note (`~/repos/obsidian/Work/Tasks/`, then `Work/Tasks/Archive/Rollouts/`), the Run record and
`tunings.jsonl` under the events directory (`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/run_record.py dir`
prints it), and `~/.config/thread/rollouts.toml` through `rollout-settings.py`. `land.sh --origin-slug` runs one
local `git remote get-url origin` in the Project root: no network. For the Escapes the score also reads, read-only:
every note under `~/repos/obsidian/Work/Tasks/`, Archive included, for `fixes:` and `merged_into:`; and the Project
root's git (commit messages, `docs/reviews/` and `git blame`), never fetched; the blames it finds are kept between
runs in `~/.local/state/thread/blames.jsonl` (`escapes.py`'s header). By hand it writes `fold-journals`'
`call-journal` lines, and tune.py's one line and its picked keys; scratch files go under
`/tmp/thread-reflect-<rollout-slug>/`, and it makes no vault write. A serial note's reading (§ 1) runs
`serial-score.py` alone, which reads the note's Leg log through `leg.py status`, the Run record and the task notes,
and writes nothing. The weekly reading reads every rollout record,
`reflections.jsonl`, `grades.jsonl` (the Grade log, read-only) and the contract (above) too, and writes: `reflections.jsonl` through reflect.py; a bug task and
the decision task under `~/repos/obsidian/Work/Tasks/`; `tunings.jsonl` lines only through tune.py's `--auto` and `--revert`; and `call-journal` lines through
`span --fold`. Its scratch dir is `/tmp/thread-reflect-week-<YYYY-MM-DD>/`. The Monthly audit (step 10a) also reads,
read-only, the lead sessions' transcripts, the suite logs, the rollout notes' pause logs and the Mac's own history, and
writes only `audit.json` in that scratch dir. The attention ledger (steps 10, 11 and 13b) also reads, read-only, the
main chain of the session transcripts (Claude's own and each profile's), `reviews.jsonl` and each /fresh-review
checkout's git, never fetched; it writes the `attention` line and the circling Watches through reflect.py, and
`owners.json`, the reading's Owner labels, in that scratch dir. Step 17's carried read runs `reconcile-rollout.py prove` with
`--all --dry-run --no-gh`, a point-in-time read at until with no window that writes nothing and calls no gh (ADR 0078
d1). `--decide` writes `watch-raised` lines
through `reflect.py raised` and a `moot` line in the decision task through `reflect.py moot`, and marks the task done.
Neither form makes a git write or a PR.

## Invocation forms

```
/thread:reflect [[thread-skill-rollout-2026-10-04]]        # the whole run, up to now
reflect on [[chorus-rollout-2026-10-01]] since Tue 9am until Wed 6pm   # one span (a before/after split)
/thread:reflect --weekly [--since TS] [--until TS]         # the weekly reading, since the last one (steps 9-17)
/thread:reflect --decide [[thread-skill-decisions-<date>]]  # Lachy decides the weekly decision task
```

Every completion ceremony and every supersede (schedule step 7.5, § 0's `file` finish, repair's close-out) records
the script half on its own through `close-score.py` (ADR 0037 d4): fold, settings, score, and one `close` line in
`tunings.jsonl` that tune.py writes, one per rollout, with no model reading and no picks. A dropped rollout has no
close path: the weekly reading reads its record in the week it ran, like every rollout with a line in its window, and
names a closed rollout with no close line, but writes no `tunings.jsonl` line for it, so it leaves no baseline. A
by-hand Reflection still runs at completion on Lachy's word,
mid-run (the slow tail shows, because running time ends at the Reflection, not at the last merge), or on a
superseded or dropped rollout (its record alone is enough). It writes its own line through tune.py, which the close
line never blocks.

## Skill flow

### 1. Resolve the rollout note

`[[<slug>]]` → `~/repos/obsidian/Work/Tasks/<slug>.md`, else `~/repos/obsidian/Work/Tasks/Archive/Rollouts/<slug>.md`.
Several matches for a loose name: list them and ask which (Owner *yours*: which rollout he means,
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`). Read its body's ``Project root: `<repoPath>` `` line.
A note that cannot be found stops the Reflection: say so, and offer a record-only score by slug (step 4 without
`--note`) only on Lachy's word.

**A serial note** (`shape: serial`, ADR 0040) is a chain of Legs, with no Workflow journals, Slots, lane or Project
root, so steps 2–8 do not apply to it. Its reading is one read-only script, whose header holds the rules (the Leg
spans, the merges, the Hands-off rate from the record's acts and halt clears, and Quality from `fixes:` only):

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/serial-score.py --rollout <rollout note path>
```

Present its headline, its window and its flags, as step 5 presents a score: Throughput, the Hands-off rate and a
Quality that is always partial. It makes no proposals, so nothing is picked, and the reading stops here: it never
reaches step 4's score, so step 7 does not apply. A serial score is recorded only as its chain's close line, which
close-score.py writes at the chain's Complete (`skills/execute/legs.md` § Complete).

### 2. Fold the Workflow journals (idempotent)

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py fold-journals --rollout <rollout note path>
```

Show its summary line and every `WARN:` line, and a `no resumed segment for …` line when the fold prints one (that
call's resumed Slot is scored as before p57-4 until its rollout's engine reads one line per segment). A non-zero exit
is surfaced and the Reflection **goes on**: the score
flags what the missing journals cost (tokens unknown, a Slot ended at its slot-freed).

### 3. The settings and the repo identity

```
mkdir -p /tmp/thread-reflect-<rollout-slug>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py --repo <Project root> > /tmp/thread-reflect-<rollout-slug>/settings.json
bash ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/land.sh --origin-slug <Project root>
```

- A rollout-settings refusal (exit 2 or 3) **stops the Reflection**: quote its stderr line verbatim, with its remedy
  (fix `~/.config/thread/rollouts.toml` at the named line; exit 3 needs python ≥ 3.11).
- `land.sh` exit 0 prints `owner/name`: pass it as `--repo-slug`. This is the repo identity, never
  rollout-settings' `repo`, which is null whenever no repo table applies yet.
- `land.sh` exit 4 (no GitHub origin): score the run with no `--repo-slug`. It proposes nothing and keeps no
  baseline (flagged).
- Any other `land.sh` failure **stops the Reflection**: quote it.

### 4. Score

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/score.py --rollout <slug> --note <rollout note path> \
  --settings /tmp/thread-reflect-<rollout-slug>/settings.json --repo-slug <owner/name> --repo <Project root> \
  --out /tmp/thread-reflect-<rollout-slug>/score.json
```

`--repo <Project root>` lets the score read the Escapes git holds (reverts of this rollout's merges, later review
findings against its lines); the task notes' `fixes:` come from the vault's `Work/Tasks/` (`--tasks-dir <dir>` only to
point it elsewhere). With `land.sh` exit 4 (no `--repo-slug`), still pass `--repo`.

The whole run by default (`--since` the first Slot taken, `--until` now). On Lachy's word add `--since <TS>` and
`--until <TS>`, each with `Z` or an offset (`2026-10-02T09:00+11:00`), to score one span: a before/after split
around a change, or the half of a run a mid-run ceiling change flags. Exit 1 (the record, the events directory,
the settings or the note cannot be read) or 2 (usage, a bad slug or TS) stops the Reflection: quote its stderr line.
Exit 0 with the flag `no record` is a real answer (nothing was recorded), shown as such.

### 5. Present

From `score.json`, verbatim numbers only (the record is UTC; local times may be shown beside them), the two
headlines first (ADR 0037 d1), then the Guardrails:

- **Hands-off rate** (`handsOff`), the first headline: the rate, landed tasks and how many landed with no act from
  Lachy, then each task's acts (`tasks[].acts`: a Recorded answer, a sign-off, a retry hand-back, a merge hold, a RACE
  decision), the tally by kind, and what was not counted (`notCounted`: Standing approvals, automatic hand-backs, green
  RACE re-verifies, automatic closes: a task the engine closed because landed work replaces it whole, ADR 0086, an
  undone one included; a closed task is no landed task; and Upkeep's signatures, `upkeepSignOff`: a sign-off Chorus's
  Upkeep gave for him on his standing word, ADR 0034's 2026-12-04 amendment; and a Stops pass's acts, `stopsPass`: a gate it
  signed or an answer it recorded on a ruling of his it quoted, ADR 0090 § p71-4). Show the baseline's rate (`handsOff.baseline`), or "none (a v1 line)" when the flags say the
  baseline is a v1 line.
- **Quality**, the second headline: `escapes.count` Escapes of `escapes.landed` landed tasks, `headline.quality`, and
  `escapes.bySource` (fixes, reverts, reviews), with each escaped task's evidence verbatim (the `fixes:` note, the
  revert commit, or the review doc and row). When `escapes.partial` is true, say what Quality misses, which can hold
  even with all three sources read: each unread source (`escapes.sources`), each `escapes.excluded.unresolved` task
  with its why (a landed task whose git evidence is unresolved), and the count of review findings whose blame failed
  (`escapes.excluded.unresolvedRows`); say Quality can only read too high. An Escape found later counts against this
  rollout, so a later re-score can lower Quality.
- **Guardrails**: **Throughput** first, against its bound: merges per running hour, the running hours against the
  allowance (`allowanceHours` for its `tasks`, `bound`), and whether it is breached; then every excluded span by kind
  (`paused`, `hold-merge` / `hold-race` / `hold-git-env` waits on Lachy, `hold-trickle` / `hold-away-cap` /
  `hold-heat` / `hold-last-start` / `hold-quota` meant Mac-wide waits, never Lachy's (p28-6: the Trickle, the Away cap,
  the Heat hold; p28-7, p65-4: the last starts, holding a start that would run past the Morning or an expected return;
  p36-7: the quota hold, a lead whose Login is inside its line while the Capacity is in force), `lead-absent`,
  `never-finished`, `lane-only-over-cap`, `idle`) with its why. Say when the window is `partial` (a Slot still running at the
  Reflection). Then tokens per merge, set-aside rate, conflict rate (and the integrator-path share) and quota
  stalls, each against its bound and the baseline, and whether it is breached. With no baseline, say so. Last,
  **Review churn** (`reviewChurn`, p21-3): its value, or "unknown" when no review round was recorded or no
  finding could be classified (never 0; say which, from its flag, and any "low coverage" flag), rounds per landed
  task, the engine and /fresh-review split (`engine`, `freshReview`), the `unclassified` count (findings no
  `path:line` blame could place), its bound (`review_churn_pct`, absolute: it breaches with no baseline) and
  whether it is breached. Integration re-review rejections are not counted: rounds per landed task is
  master-review rounds only.
- **Slots and lane**: the ceiling it ran at (and any mid-window change), the share of running time the Slots were
  full, utilisation, idle Slot time by reason; the lane's busy share, Integrations and the ready-to-lane waits; and,
  when a lane-only stretch ran past the cap under a live lead (p57-3), the stuck hours (`lane.stuckHours`) and the
  lane's share with them counted (`lane.stuckShare`).
- **Load**: the overlapping rollouts on this machine, their span and the Slots each held open (`slotsOpen`). A
  rollout counts through this run while a Slot it took has no slot-freed, even when its long calls wrote nothing
  meanwhile; say so when its `load:` flag reads it live past its last line (a lost slot-freed overcounts it).
- **The binding constraint** and its why. A lane-bound run proposes no key: say "no key moves this"; when its why
  names a stuck lane, say the Integration that stood and the check it waited on (`lane.stuck`). Nor does a
  trickle-bound one (p28-6: the Mac-wide cap, the Trickle or the Away cap, kept Slots free for at least half the
  time, its no-Slot-open spans counted in, and held as much Slot time as any other idle reason): say "the Trickle
  moves it, not a rollout key", and read Throughput as under the cap, not at the ceiling. Nor does a last-start-bound
  one (p28-7: the same reading over `hold-last-start`, the last starts holding starts toward the Morning or an expected
  return, p65-4): say "the last starts move it, not a rollout key", read Throughput as under the last starts, and turn
  to the nights below, which hold only the Morning's holds (a hold toward an expected return writes no night line). A
  budget-bound one (p53-5: the trickle-bound share, held mostly while the budget admitted, its idle-slots markers
  carrying a `bound`) is read from `budget`: say which part was short (`short`: the count, memory, cores, or memory and
  cores, with each part's held hours in `heldHours`; `unboundHeldHours` is the time C or the Trickle held, no part of
  the budget) and read Throughput as under the budget. Memory and cores are Chorus's budget (capacity.json), not a
  rollout key: say "no rollout key moves this". A count-bound one proposes a capacity_max raise (ADR 0083 DfL 13).
  `budget.countHeldHours` splits the count's held hours by whether the held row's Weight fit the budget (p57-5:
  `fits`, `full`, and `unknown` for a marker that records none, as every one from before p57-5): when it fit for
  more than half of them the record shows room behind the count and the raise carries no caution; otherwise it carries
  the caution `no green-Mac evidence: ...: Lachy decides`, the split in its text, Lachy's call. An uncautioned raise
  lands at step 14 only once three Reflections' records show room (an earlier week held on the caution or a partial
  window never counts toward the three).
- **The nights** (`nights`, p28-7; `skills/execute/away.md` § The night record), for each Morning this rollout
  marked: the night (its rollouts, `marked`), the starts the last starts held (`held`, split `heldBy` fallback / history) and the
  tasks still running at the Morning (`ranPast`, split `ranPastBy`: a `fallback` overrun, fewer than 3 past runs and
  started at least 2 h before; an `underestimate`, its kind's usual length let it start and it still ran past; or
  `unchecked`, begun before the last starts applied or too close to tell), each with `ranAtLeastMinutes`, and the
  `totals` (nights, zero-hold nights). Show each `nights.suggest` entry as Lachy's to act on by hand, never as a
  proposal and never through tune.py: a `last-start-fallback-raise` is a code change to `LAST_START_FALLBACK` (file a
  Thread Skill task), a `trickle-raise` is Chorus's companion.json `trickle`, a trade he decides (Chorus ADR 0104 d2).
  Its N is the Trickle's cap only, never a Capacity's (a slot-taken `cap` with `by: capacity`, ADR 0067 d8): a window
  whose by-day caps were all the Capacity's suggests no trickle-raise and says so in `nights.flags`.
  Show `nights.flags` beside them.
- **The Weights** (`weights`, p53-5; `skills/execute/away.md` § Capacity, *A task's Weight*): the repo's estimate
  (`estimate`, each part with its source) beside the measure (`measured`, the pooled upper quartile of the window's
  per-task peaks once 3 tasks have one), then each kind's (`kinds`: its tasks, its own measure or none yet, and the
  Weight its tasks started with), and the tasks with no note (`noNote`). A Weight proposal steps the estimate one whole
  unit toward its measure; show `weights:` flags beside them.
- **Each proposal**: `id`, `key from → to`, its evidence, `agreeing` (earlier applied Tunings with the same rule),
  and its `ranAtCause` in plain words when present, e.g. "ran at 5 by a rollout-note override; rollouts.toml says
  3", so a jump such as 3 → 6 reads as one step past what the run proved. Then what it `serves` and `risks`. A
  `trade` reads "buys <gains> at the risk of <costs>: Lachy decides, no tie-breaker (ADR 0037 d1)". A `caution` is
  shown verbatim, as Lachy's call.
- **Each withheld entry** with its reason, and every flag.

Then ask which proposals to apply, by id, or none (Owner *yours*: which Tunings land is his, ADR 0037 d1), in the
Framing of `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`: each proposal's `serves` and `risks` are its gains and
costs.

### 6. Lachy answers

Only Lachy picks. A "yes" names ids (`p1`, `p1 and p3`); anything else, or no answer, applies nothing.

### 7. Apply through the tune script, exactly once

Every by-hand Reflection that reached its scores runs tune.py **exactly once**: it writes exactly one `tunings.jsonl`
line (none only for a null repo, below). The weekly reading (step 14) runs it zero or more times per repo, never with
`--pick`, `--record-only` or `--close`. Before a `--pick` run, check every picked id against `score.json`'s
`proposals` (not `withheld`): an id that is not there goes back to Lachy (step 6) before tune.py runs.

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/tune.py --scores /tmp/thread-reflect-<rollout-slug>/score.json --pick <p1,p2> --repo <Project root>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/tune.py --scores /tmp/thread-reflect-<rollout-slug>/score.json --record-only
```

The first with Lachy's yes answers; the second when he picked nothing, said no, or ended the Reflection without
answering. `--record-only` still matters: its line is the next Reflection's baseline. With a null repo, tune.py prints
`tune: not recorded: ...` and exits 0: report that line as it is. Exit 1 (a write failed: nothing applied, or the
line voided; or the reader check refused, nothing written: a capacity_max or Weight Tuning raises the file's `schema`,
and a live rollout's engine cannot read it) and exit 2 (refused: a stale `from` because rollouts.toml changed since
the score, an unknown or withheld id, a dotted or inline key, another repo) are reported verbatim; a stale `from` is
fixed by a fresh Reflection. Never edit `rollouts.toml` to work around a refusal.

A `--pick` run that wrote no line does not use up the one run: an exit-2 refusal writes nothing (no line, no key),
and neither does an exit 1 that says `nothing applied: the Reflection's line could not be written`, `cannot write
next to` or `nothing written: a live rollout's engine cannot read the raised `schema` line`. Report it, then either
re-ask Lachy once and run the corrected `--pick` (a withheld or mistyped id; Owner *yours*, step 5's question,
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`), or, when he picks nothing more or the refusal cannot be fixed in
this Reflection (a stale `from`, another repo, the reader check: that rollout finishes, or its checkout is updated,
first), run `--record-only`, so the Reflection still leaves its line as the next one's baseline. A run that wrote its
line (exit 0, or the exit-1 `rollouts.toml was not written` failure, which records the line and voids it) is the one
run: never run tune.py again for this Reflection.

### 8. Report, then tidy

Report the `tunings.jsonl` line tune.py named (its id), the applied set (or none), and the `applied ...` lines it
printed. Then `rm -rf /tmp/thread-reflect-<rollout-slug>`.

**When a Tuning takes effect.** A picked Tuning takes effect at the next `/thread:schedule` (or its
`--regenerate`, which stamps freshly resolved values). A rollout note already stamped, running, paused or not yet
started, keeps its own frontmatter values: execute reads task frontmatter, then rollout frontmatter, then
rollouts.toml, and only a legacy note missing a key reads rollouts.toml, at its next loop entry (execute § 3). To
change a live rollout, Lachy edits its note. Two keys take effect sooner, since nothing stamps them: a capacity_max
Tuning at every rollout's next `next` call on this Mac, whatever its repo, and a Weight Tuning at its repo's next `next`
call or start, running rollouts included (both read live; ADR 0083).

## The weekly reading (ADR 0037 d3–d5)

`/thread:reflect --weekly` reads every rollout since the last weekly Reflection, on its own, once a week (ADR 0037
d4), or once a fortnight on a quiet streak (d6): the scripts score and sweep, the model traces each cost to its rule,
and the writers record the outcome. It lands a bug task, an agreed knob or a knob's revert, and an agreed Fable ceiling
or its revert (ADR 0079 d9, p46-10), unasked (ADR 0037 d5); a rule proposal (with any Watch to confirm beside it), a
held trade (a knob ADR 0037 d1 leaves to Lachy), a role's Fable ceiling that is a trade or a caution, or a Monthly
audit's gap goes into one decision task for Chorus's Thursday Reflection Routine. It
also reads each drawn role's two **arms**, Opus and Fable, side by side (ADR 0079 d9). It also keeps the **Time-lost ledger** (ADR 0051):
the hours each cause class cost across every rollout, ranked by cause and trended week on week, with a Monthly audit
on the month's first reading. And it keeps the **attention ledger** (ADR 0056): the questions put to Lachy by Owner, each
PR's review trail, each rollout's wait to start, and the work items and rollouts that circle without merging. Every
write goes through `reflect.py` or tune.py, each idempotent, so a reading that dies part-way is finished by running the
remaining steps against the same `span.json`.

What starts it is Chorus's weekly Runner first: on the Thursday Reflection Routine's morning it makes this reading
beside the Companion's, so both are fresh when the Routine walks them with Lachy. The daily sweep is the fallback, and
starts it only when Chorus has not. Both ask:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect-due.py
```

Exit 0 is due, 4 is not yet; any other exit starts nothing. It falls due on a Thursday, from 00:00 Melbourne time:
the first Thursday after the last Reflection's `until` (by its Melbourne date), or the Thursday after that once three
readings in a row were quiet, and at once when there is none. A reading the Runner closed on Thursday reads not due
until the next, so the sweep never makes it twice. Its JSON names the cadence, the quiet streak and the day it falls
due.

### 9. Preflight

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py rung
mkdir -p /tmp/thread-reflect-week-<YYYY-MM-DD>
```

`rung` prints the ladder's highest Opus rung with its own efforts, and the top rung's name and model, as a reference
only. The Reflection runs on the model and effort the lock gives reflections (the Model tier section of
`~/.agents/AGENTS.md`; ADR 0037 d4, as ADR 0079 decision 5 amends it), never on a ladder rung, with no token cap. So
`rung` notes nothing on stderr, and its exit 2 on a ladder with no Opus rung stops nothing: say so and go on. A skill
cannot set its own model: if this session is not on the lock's model and effort, say so and go on. `<YYYY-MM-DD>` is
today's Melbourne date.

### 10. Span

Run it once, through the Bash tool with `timeout: 600000`:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py span --fold --out /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json
```

It folds each read rollout's journals and scores it, reads its friction and close line, sweeps the Escapes over
every record (ADR 0037 d4) and the dated `repair:` lines over every record's rollout note, joins the Grade log to what
followed each grade (`skills/reflect/scripts/grades.py`, loaded by span, whose header holds the join's rules), and lists
the open Watches and the knob candidates; its header holds every rule. A serial chain (`shape: serial`, ADR 0040) is
read when its Run record or its Leg log has a line in the window (a hands-off chain writes no Run-record line): span
scores it through `serial-score.py`, as § 1 does, never with fold-journals, the settings or score.py, and never makes
it a knob candidate (its entry's `shape` is `serial`, with the chain state in `chain`). Add `--since <TS>` and
`--until <TS>` only on Lachy's word: by default it starts where the last Reflection ended. Read the whole
`span.json`. Exit 1 or 2 stops the reading: quote its stderr line. Never re-run it after a write (step 12 on): a new
span is a new Reflection, with a new id. A run cut off before it wrote `span.json` left no reading: run the same
command again, once, and it goes on from the blames the first one kept.

Its `ledger` block is the **Time-lost ledger** (ADR 0051; `skills/reflect/scripts/ledger.py`'s header holds the model):
`row`, the hours each cause class cost this week across every rollout but a serial chain (its Legs record no Slots or
stops, so the ledger leaves it out, flagged) (stalls by cause, usage limits as `quota-bound`,
machine load, the Integration lane as `lane-bound`, Integration rework, plan blocks as `plan-rejected`, and the Mac-wide
holds by design as `held-by-design`: the Away cap, the Trickle, a `--gated` run's merge holds and a Stage quiet's
pause, ranked apart, never the top), its `top`, `byCause`, each class's top contributing `rollouts`, the unranked
`other` (Lachy's own pause among them) and the `events`; `ranking`; `questions`, each question a rollout stood on (its rollout, task, when asked and
answered, and its hours inside the window, the largest first); `previous` and `delta` against the last week's row;
`weeks`, the trend, the Monthly audits' rows among them;
the `streak`; `watch`, whether this reading sights a Watch on the top class; the `baseline` (the 2026-10-21 audit); the
`holds` (a ceiling raise the ledger holds, step 14); and `audit`, whether the Monthly audit is due (step 10a). Waits on
Lachy are priced as stalls (`gate`, `question`, `hand-back`), read from the record's own evidence; the engine's own
moves as stalls too (`take-out`, and `auto-close`: a wait an automatic close ended, ADR 0086); only his own pause is
unranked. A Stage quiet's pause is no wait on him and no fault (p69-4: the Stage drained the rollout for a restart or
Lunch, `paused_for: quiet`): its pause, its drain and the lead's wait under it are `held-by-design/quiet`, ranked apart
as the Away cap is, and its pause is priced after the stops, so a Login refused inside it stays
`stalls/login-refused`. A Lead hand-over is unranked `other` too, but for its leaderless part (p69-4): handed over and
listed, its pause past the 45-minute grace with no fresh lead's entry (a manual one from its handed line) is
`stalls/lead-absent`, a lead for the Monthly audit.

Its `attention` block is the **attention ledger** (ADR 0056; `skills/reflect/scripts/attention.py`'s header holds every
rule), read past the Run record: `questions`, each question put to Lachy in the window, from the session transcripts'
main chain (its `items`, each with an `id`, its outcome, its recommended option and whether he picked it, his own words
or note, and the hours it held work; its `counts`, the totals); `trails`, the /fresh-review rounds of each PR, keyed by
its landing merge, its branch, or a run of rounds in one checkout (rounds, code rounds, findings, and whether the PR
changed docs alone); `waits`, each rollout's wait to start, from his ask (the earliest `captured:` of its
queue's tasks, a carried or joined row's aside) and from its scheduling; `circling`, `W1` (a work item three or more Sessions touched with nothing merged
while no rollout held it, each with its `heldBy`, or the `why` its `rollout:` link did not hold it; a `scope: hands-on`
sitting of his and a task on a supervised rehearsal's queue are left out), `needsYou` (such an item an
unsigned gate holds, each with its gates, or a hands-on step holds, its own or the row it waits on, each with its steps:
a needs-you row, never circling), `dispatch` (such an item never queued, its
note carrying no `rollout:` or `pr:`: never circling; the `attention` line carries it, and the Backlog orient's sweep
marks its row for the orient to batch), `W2` (a rollout open 48 hours with nothing merged, a supervised rehearsal left
out), `readings` (the reading Sessions it left out: a Session that runs the reading's own scripts is never a touch) and `estatePasses` (the
estate pass's Sessions it left out: a `/thread:orient-all` Session names every note it grades, so it is never a touch
either); `watches`, each circling
rule's Watch as step 13b would write it (`fresh`, and `held`, the items a closed cycle named); and `trend`.

Its `arms` block is the **arms** reading (ADR 0079 d9; `skills/reflect/scripts/arms.py`'s header holds every rule), each
row placed by its own time and every wider read declared there: `roles`, the master review's, the builder's and the
investigator's `opus` and `fable` arms with their counts (a rollout's lead is in no arm since p134-1), `excluded` (the
tasks out of both arms), the `verdict`, and the Fable ceiling it proposes (`from`, `to`, `agreement`, `held`, `item`,
`ready`) from the resolved ceiling (`rollouts.toml`'s `fable_ceiling_<role>`, else `ladder.toml`'s `[share]` seed), with
its `revertGuard`; a role the Fable switch reads off for has no `from`, and its `held` names the switch;
`plans`, the rejected plans per 100 tasks before and after planning moved to Fable; `fableCalls` and `fellBack`; and the
rows the window check reads (`tasks`, `calls`, `reviews`, `escapes`, `planTasks`, `rejections`). Its flags and
`cannotShow` lines join span's only when it holds a row.

Its `ceilings` block is what step 14's Fable ceiling calls will do (p46-10; `reflect.py`'s header holds the rules):
`now`, each role's ceiling in percent, null too while the Fable switch reads off for it; `revert`, each landed ceiling a
revert undoes on its declared risk (`tuning`, `role`, `from`, `to`, `breached`); `land`, each ready role tune.py `--ceilings` lands (`role`, `from`, `to`, `kid`,
`signal`, `agreement`); and `held`, each ready role it holds, with its reason.

Its `suite` block is the **Suite budget** and **CI headroom** (ADR 0073 d5; `reflect.py`'s header holds the rules),
each on the week's median over the window's rows: `local`, each repo's suites by tier (`integration`, a rollout's
verifier, against 5 minutes; `full`, the completion verifier, against 20) from the `suite-ended` lines; `ci`, each
required GitHub job's time against its `timeout-minutes` from the `ci-headroom` lines merge-task writes at each merge
(`share`, its median over its limit; `cancelled`, the runs GitHub cut at the limit; `retired`, the date a job left the
required checks, from `reflect.py`'s `CI_RETIRED`, after which its group never breaches); `breaches`; `retired`, one
line per job that left the required checks inside this window, said once (`make test (macos-latest)` on 2026-11-16,
ADR 0084 d3); and `audit`, whether a breach on Thread Skill's repo makes step 13's suite audit due, and the open audit
if one is.

A flag starting `window: ` is the reading checking itself (`reflect.py`'s header, *The window check*): a reported
block holds a row outside its window, so a reader read past it. It is a Thread Skill bug, never friction: read that
block's numbers as unreliable this week. When the flag names `rollouts[<slug>]`, file it in step 13 with `bug` and
`--rollout <slug>`; otherwise report it alone. Either way, report it first in step 17, quoting the flag.

### 10a. The Monthly audit

Only when `span.json`'s `ledger.audit.due` is true: the first reading of each Melbourne month, whatever the cadence (a
fortnightly cadence never skips it; ADR 0051), before step 13a's ledger. Its window runs from the last audit's end
(`ledger.audit.since`, the baseline's on 21 October before any audit) to this reading's `until`, never cut at a month
boundary, so a month with no reading is still read; `ledger.audit.month` is the reading's month. Start it as a
read-only subagent right after step 10, beside steps 11 to 13, and join it before step 13a; run it inline when the
harness offers no subagent. It reads what the Run record cannot hold, in the audit window:

- the transcripts of the lead sessions `ledger.audit.sessions` lists, under `~/.claude*/projects/*/<session>.jsonl`;
- the suite logs at `<Project root>/.claude/integration/*.log` and each task note's `## Integration log` lines;
- the pause logs of each rollout note (`## Pause log`, `## Needs-you log`, `## Git-env log`, `## Race log`), where a
  stale `paused:` stamp shows;
- the Mac's own history: the Mac's sleep log, `<events dir>/machine.jsonl` (p57-4: its `machine-sleep` lines, kept by
  record-entry and `next` past pmset's week), and

```
pmset -g log
last reboot
sysctl -n kern.boottime
```

It reconciles them against `ledger.audit.intervalsFile` (every interval the record priced, and the audit's leads), starting
with its `unexplained` and `lead-absent` leads, and writes `/tmp/thread-reflect-week-<YYYY-MM-DD>/audit.json`: `month`;
`sources`, each of `transcripts`, `suite-logs`, `pause-logs` and `mac-history` with `read` (and `why` when unread);
`entries`, each a cost the record missed, `{class, cause, rollout, from, to, what, evidence}` (at most 16; the hours come
from `from` .. `to`, never typed); and `gaps`, each a thing the Run record should have carried, `{what, evidence}` (at
most 8). Each `what` and `why` is cut at 160 characters and each `evidence` at 200, and the whole audit is one Run-record
line of at most 16 KiB: plain ASCII text fits at every cap, but a non-ASCII character takes 6 bytes or more, so step 13a
refuses a line over the limit (`trim entries or their text`). An entry never re-prices a stretch the record already
priced in its class (step 13a refuses one that overlaps): name that as a gap. The audit adds no question of its own; its
gaps reach Lachy through the decision task (step 15).

### 11. The reading

For each rollout, read its `friction` items, of ten kinds (`ask`, `set-aside`, `retry`, `takeout`, `lead-error`, `descope`, `repair`,
`escape`, `churn`, and a serial chain's `restart`), and trace each to the skill rule or ADR that produced it:

- An `ask` (a Recorded answer, a sign-off, a retry hand-back, a merge hold, a RACE decision, a git-env hold) is a
  mid-run ask. A mid-run ask is traced to the grill that should have asked it before the run: orient § 5
  (Reshuffle), where `${CLAUDE_PLUGIN_ROOT}/skills/orient/reshuffle.md` § R2 (Sort and propose) sorted the task
  clear, or where `${CLAUDE_PLUGIN_ROOT}/skills/orient/reshuffle.md` § R3 (Grill the unclear) never put the fork
  to Lachy; `${CLAUDE_PLUGIN_ROOT}/skills/_shared/grill-fit.md` § How a fork comes back, where a cold prompt
  routed no gate; orient § 7 (Autonomous), where a conversation-gated task entered a serial rollout; and, only for
  spend, a credential or an irreversible action, schedule § 3.5 (Detect human/release gates) or schedule § 3.6 (Sweep for
  gated-input smell), or `${CLAUDE_PLUGIN_ROOT}/skills/orient/reshuffle.md` § R3 (Grill the unclear), item (c),
  asked ahead. An ask whose `askedAhead` is true was asked at the top and still came back: trace why the answer
  did not hold. A signOff whose `sweepMiss` names a kind (credential or irreversible, p51-3) is a gate the sweep
  could have seen and nobody asked ahead: a miss of schedule § 3.6 or `${CLAUDE_PLUGIN_ROOT}/skills/orient/reshuffle.md`
  § R3 (Grill the unclear), item (c), counted in span.json's `gateMisses` and traced there, never to the word lists. A
  signOff on a credential or irreversible gate with `sweepMiss` empty is read in this order. A credential on a note
  holding a recorded `- Planner: word each test-credential gate`, `- Planner: word each test-Login gate`,
  `- Planner: word each metered-key gate` or `- Planner: word each read-key gate` line was recorded ahead on purpose and reached Lachy mid-run only because the
  standing approval turned it down: trace it to that refusal (execute § 3.7, *Test credentials*, *A declared test
  Login*, *Metered keys* or *Read keys*), never to the word lists. A sign-off
  whose task note span could not read is named in `cannotShow` (its `sweepMiss` cannot be read): report it, never
  trace it. Only otherwise is it a gate its note never named: trace it to the sweep's word lists
  (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py`'s header, part 1). span reads each ask from the
  record in the week it happened, on a landed task or one still waiting (the Hands-off rate counts landed tasks only).
- A `set-aside` is traced by its stage and `reasonClass` to the rule that stopped it: execute § 3.5 (the plan
  gate), execute § 3.7 (gated inputs, ADR 0034), execute § 4.5 (the queue, ADR 0030) or execute § 6.5 (Needs
  you), and by its `movedBy` to what moved it on. `integration-conflict` traces to execute § 4.5 step 3
  (Integration's merge of the latest main, ADR 0030 decision 3), and `integration-red` to the integrate call's
  verifier. `merge-gate` (a red required check that stopped merge-task after the verifier passed, ADR 0068) traces to
  schedule § 2.5 (its merge gate), a schedule-time miss, when the failed check runs a job class the rollout's
  `verifier:` never runs; otherwise to drift between CI and the local run. A repeat on one repo is a rule-altitude
  Watch (giflab ADR 0012's revisit trigger).
- A `retry` is execute § 4.5's automatic retry (ADR 0033): trace why the first attempt failed a block an agent
  could fix. One carrying `overtime` is an Overtime run past the spent budget (ADR 0070): the budget was too small for
  the task, or the task too big for one run.
- A `takeout` is execute § 4.5's take-out (ADR 0070 d5): a task that could not land in its Overtime, or came back on
  the same feedback, left the rollout with its dependants (`with` names the task a dependant left with). Listed, never
  alerted (decision 7): trace why the task could not land, which is the next orient's rewrite evidence (decision 6).
  Its wait is priced as the stalls `take-out` cause.
- A `lead-error` is execute § 4.5's Lead error (ADR 0085 d8): a stop the lead's own launch caused, which it redid with
  no set-aside and no retry spent (`site` names which: `args-refusal`, `pre-check`, `merge-step` or `command`). Listed,
  never alerted, as a `takeout` is: trace it to the step whose command the lead typed wrong, which is that step's
  wording or a command a script could build instead (ADR 0085 d7). One with `over` true reached the bound and took
  its site's old route (a halt, a set-aside or the exit's route): read it beside that route's own item.
- A `descope` is repair § 2–§ 5's descope and its hand-back (ADR 0035): trace why the task's scope could not land
  whole.
- A `repair` item is traced by its shape: `race-decided` is read with its `raceDecided` ask, never twice;
  `escalated` and `flipped` are drift the run should have closed itself (repair § 3); `git-env` is execute § 4.5's
  canary; `raise` is a round cap (weigh it beside score.py's own knob); `deferred` is repair § 5. A rollout with no
  line in the window still brings its in-window repair lines, read `repairs-only` (or with its Escapes,
  `escapes-only`). A `repair: ran on <model id> …` line is repair § 6's *What ran* (ADR 0079 decision 5), the model
  the run ran on: metadata, never friction, so span lists no item for it and it never makes a rollout `repairs-only`.
- An `escape` is traced to the review that should have caught it (execute § 5, ADR 0037 d7): an Escape counts in the
  week it surfaced, against the rollout that landed the work; one dated outside the window is never an item. Its
  `cannotShow` line is reported, never traced: on a parallel rollout it names only the Escapes no week counts (§ What
  the record cannot show), on a chain every Escape dated outside the window, most of them another week's.
- A `churn` item is a review round that only answered the last round's fix (execute § 5): trace what the fix broke.
- A serial chain's (`shape: serial`) items come from its record's acts and its Leg log (`leg.py status`), read by the
  chain's rules (`skills/execute/legs.md`, ADR 0040), never as a queue's: it has no Slots, lane, retry, descope, churn
  or breach. A `haltCleared` ask is Lachy clearing a Leg's halt, which stands until his `leg.py clear-halt`
  (`skills/execute/legs.md` § Begin, repair § 7): trace what halted the Leg from its `halted` (the reason its
  `closed: halted:` line gives), such as a `--revert` that could not run (`skills/execute/legs.md` § The task loop). A
  `set-aside` (its `leg`, its leg.py `status`) is traced to `skills/execute/legs.md` § The task loop (a gate under
  *Gates, before any write*, else *Done or set aside*) or to `skills/execute/legs.md` § Preflight (an MCP namespace
  that did not answer), and by its `movedBy` to what moved it on: a record act (`gate-signed (upkeep)` is Chorus's
  Upkeep signing for him, and `gate-signed (stops-pass)` and `answer-recorded (stops-pass)` a Stops pass acting on a
  ruling of his, Cleared for you's line, ADR 0090 § p71-4, and `handed-back (stops-pass)` its hand-back of a sign-in
  row, § p72-1: no act of his), or `unrecorded` when a later Leg
  picked it up (`mover`) with none, read as a parallel unrecorded set-aside is (below). A `set-aside` whose `stage` is
  `wait` is a named wait (`leg.py set-aside --waits-on`, ADR 0090 d1): `wait-landed` is the design, what it waited on
  landed and the chain took it again, and no finding; `movedBy` null means it still waits, so trace whether anything
  is building what its `waitsOn` names. A `restart` is repair § 7
  starting a Leg that no hand-over started, one item per restart, not per line: its step 2 `pending` line and the
  step 3 `started` or step 4 `manual` line after it read as one, at the `pending` line's stamp, and its `how` is the
  latest line's (a `--replace` re-mark is a second restart). Trace why the last Leg did not hand over. A `how:
  pending` with `began` null is different: step 2 ran with no step 3 or 4 after it, so trace why the start never
  happened (its `session` is the repair that marked it), not the hand-over; with `began` set the Leg did start, by a
  route that wrote no line. An `escape` is a fix task naming
  a chain task in `fixes:` (`skills/execute/legs.md` § Fix tasks), traced to the smoke Verify or review that should
  have caught it.

For each `set-aside` item whose `movedBy` is `unrecorded`, read what its `explainedIn` names: its `taskNote`'s
`## Needs you` and `## Integration log`, a gate set-aside's `## Approved gates`, and the rollout note's `## Notes`
lines that name the task; then its lines in the Run record (`mover` is the line that moved it on: a `slot-taken`
`start` of `resume` is a signed-gate or Lost-call resume, one of `hand-back` a restart after a hand-back or a sign-off).

- An `## Approved gates: standing approval` entry (a line ending `(approved <date> under the standing approval: …)`)
  is a gate the Standing approval signed (ADR 0034), not Lachy: report it as what moved the task, never trace it as
  his ask.
- An `## Approved gates: sign-off` entry (a bare `(approved <date>)`) is Lachy's sign-off with no `gate-signed` line:
  trace it as a sign-off `ask`.
- A Human fix (ADR 0035) in `## Needs you`, `## Integration log` or the rollout note's `## Notes` is traced like a
  mid-run ask.
- When none of them says what moved it, name it as unexplained.

Each item becomes a sighting (step 12), a bug (step 13), a knob (score.py's only: never invent one) or nothing,
named with why. Read `cannotShow` as reported, not traced. A `closed with no close line` flag is
reported, not traced: that rollout leaves no baseline (ADRs 0030, 0033, 0034, 0035 and 0037 bound what each
trace may conclude). The Watch, its id and its recurring rule are Chorus's Reflection's, borrowed and never imported;
recording Lachy's no (step 15's decision task, § Deciding the decision task) is this skill's own.

**/fresh-review landings.** Read `span.json`'s `freshReview` (ADR 0058 d5) as reported, not traced: one entry per
landing (a repo identity and branch, so a loop continued in a worktree is one landing) with a round reviewed in the
window, only those rounds counted: a landing reviewed across two weeks shows in each, and the default branch's entry
never grows with the record. For each, its `rounds` (`codeRounds` of them code, `gradedRounds` of those graded: the
ones carrying both `blocking` and `findings`, which `blockingRate` reads; `checkedRounds` of those judged by
fresh-review's checker: the ones carrying `unconfirmed` and reviewed at or after the checker went live,
2026-11-02T08:19:18Z (reflect.py's `CHECKER_LIVE`), which `confirmRate` reads; an older round swept late carries
`unconfirmed: 0` with no checker behind it, and a round whose checker was lost twice files its findings `Unchecked:`,
a label that writes no counts), `findings` and `blocking` per code round in order, `filed`, `unconfirmed` (the candidates the checker could not reproduce), `rejected` (the ones the code
disproves), `open` at its last code round, `recurring`, `reversal` and `regression`, its size (`lines`, `files`),
`blockingRate`, `candidates` (its checked rounds' candidates, reproduced or not) and `confirmRate` (the share of them
the checker reproduced). A null is
unknown, never 0: a round recorded before ADR 0058, one whose doc held no `## Disposition` yet, an `unconfirmed` no
line carries (a round recorded before the checker), or a `regression` no line carries. `codeRounds` counts every
review round on the branch, dev-time chains before the landing loop included, so it is review cost, never the
landing's budget count (three code rounds, ADR 0065): never name a landing as at its budget from it. Name each landing
with many code rounds as review cost, each whose last code round left `open` above 0, each whose `regression` is above
0 (it keeps re-reviewing its own fixes), and each whose `rejected` outnumbers its `filed` (findings set aside rather
than filed). The confirm-rate check (ADR 0065: the checker grades every finding, so the risk is a checker that
reproduces nothing, a rubber stamp) reads the week's landing entries (`branch` not null) together, never one landing
alone, off one field each: when their `candidates` sum to two or more and none was reproduced (`confirmRate` 0 on
every landing with a candidate), name the week as the confirm-rate risk, with its landings. `candidates` counts the
checked rounds alone, so a landing's older rounds, graded before the checker, and its `unconfirmed` from other modes
never enter it. One unreproduced candidate in the week is too little to name; two, in one landing or across two, are
named. The entry with
`branch` null holds the repo's branchless rounds in the window: no landing. Report `span.json`'s `freshReviewLevels`
beside them as precision per level, reported only, never traced: one entry per `mode` and `effort` over the week's
review rounds that carry disposition counts, every branch and the branchless ones included, with its sums and
`precision` (the share of its `findings` not `rejected`, both summed over the rounds that carry `findings`, so a line
with `rejected` and no `findings` never lowers it); its `unconfirmed` is null where every round predates the checker,
and its `precision` null where it has no findings. A `cannotShow` line `/fresh-review: <k> round(s) first
recorded in this window but reviewed before it` counts rounds land.sh swept after their own week closed: they count in
no week, so report the count and never re-window them.

**The Time-lost ledger** (`span.json`'s `ledger`) is reported, never traced as friction: a script sums its hours, so
no part of it becomes a sighting, a bug or a knob of yours. Read its `row` top class first, then the other classes in
`ranking` order with their `byCause` (`held-by-design` last: holds by design, never time lost), the `delta` against
last week, the `weeks` trend (an audit row shows its `missed` share per class; a rising `held-by-design` line is a cap
set too tight), its `questions` (where the `question` hours fell: each question's rollout, task, asked, answered and
hours), its `holds` and its `flags` (a wait classed by the first one moved, an unrecorded mover, a wait still open, an
open stop). It ranks causes, never rollouts: a class's `rollouts` say where its hours fell, not who to blame.

**Grade accuracy.** Read `span.json`'s `grades`: the Grade log (p25-4, ADR 0041) joined to what followed each grade,
scored over its own episode, which runs to the task's next grade or its close. Read the Ready headline
(`window.readyHandsOff`) first, then each grade's `rate` in `window` and in `all`, with its counts: `handsOff`,
`bounced`, `regraded` and `dropped` make the rate, and `byHand`, `undispatched`, `closed` (a task the engine closed
because landed work replaces it whole, ADR 0086), `unknown` and `pending` sit beside it, as counts alone. `episodes` lists the window's rated episodes (hands-off, bounced, regraded or dropped), each with its
acts and its `rollouts`: the rollouts whose Run-record lines fall in its span, and its `endLink` when it was dispatched
by link. Trace each miss to `${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md`, the grading rules:

- A `bounced` or `regraded` episode, by its acts: an `answer` to readiness-grade.md § The grade (a decision the grader
  missed), an unforeseen `signOff` (one on a grade that named no `gates`) to readiness-grade.md § Size, deadlines and
  review, and a `retry` or a set-aside to readiness-grade.md § The grade. A sign-off on a grade that named its gates is
  foreseen Review load (`foreseenSignOffs`), no miss.
- A task raised for confidence (`byAgentGrade`, its `raised`) that still went hands-off to readiness-grade.md § The
  raise.
- A size `held` from its re-read (`grades.sizes`, below) for `order` or `crossed` to readiness-grade.md § Size,
  deadlines and review: its measure met or crossed a neighbour's, so what is graded that size is in question, never its
  number. A `same` hold is reported alone.
- A `mergeHoldOnly` bounce is read as the merge hold it is: a `--gated` run's hold cannot be told from an ask.

Each becomes a sighting (step 12) or, once it recurs, a rule proposal (step 15), never a knob: the grading constants are
no operator setting. A grade trace's Watch names its episodes' `rollouts` (a held size's, those of that size's timed
`episodes` in this window), which `watch` takes whether or not the span read them: a serial chain dispatched by link, or
a regraded or dropped task whose rollout had no line this week. A trace whose episodes list no rollout is reported,
never made a Watch. An `ask` item's `grade` says what grade its task carried when it asked.

**Size re-reads.** `grades.sizes` (p61-4) is reported, never traced but for a held size's `order` or `crossed` (above).
Read each size's `readings` (this window first, then each closed Reflection inside 56 days, with its `timed`,
`medianHours` and `reads`), its `thin` count, its `agreement` and, once `ready`, its `to` and `held`. A size off its
estimate is never a sighting, a Watch or a rule proposal of yours: step 13's `size-reread` files its re-read as a task.
Never open or extend a Watch whose rule names `SIZE_MINUTES`: one opened before p61-4 gets no new line, goes stale under
the Watch rule (28 days) and is never raised. The record held none open when p61-4 landed: `ce8a0313` (L) was raised on
2026-11-04 and `283f320b` (M) on 2026-11-26.

**Integration lane time.** Read each read rollout's `laneTime` (p29-13): its Integrations started in the window, from
its tasks' `## Integration log` lines. The lane's time is `minutes`, each line's active figure (`active=`: the wall less
the stalls the Run record logged inside it, a usage limit, a dead lead, a Mac restart or sleep, a Watchdog recovery),
never `wallMinutes`, the lines' `duration=`. Price the Integration lane by `minutes` alone: `stalledMinutes` is stall
time, never lane work, and belongs with the stalls by cause. A non-zero `wallOnly` counts lines read by their wall,
which can hold a stall (written before p29-13, or `active=-`: a resumed integrate call whose journal placed no live
agent, say): say so beside the figure. Never read lane time off a `duration=` by hand.

**Note overlaps.** Read `span.json`'s `noteOverlaps` (ADR 0067 d6) as reported, never traced: each overlap is a vault
note that one run's task edited while a live task of another rollout had written it, which the plugin's PreToolUse hook
(`hooks/vault-note-overlap.py`) let through with a warning to re-read it. Name the week's `warnings`, each overlap's
`note` and its two `runs`, and the `rollouts`; name `none` when the block reads `none` true. An overlap never changes
`quiet`, a score or a knob, and it is no sighting. When this window's `warnings` and its `previous` window's are both
above 0, name it as ADR 0067 d6's trigger for vault copies (overlaps in two weeks running; at a fortnightly cadence, two
readings running), and name any overlap whose note the week shows was left wrong, the other trigger, which the record
cannot show. A null `noteOverlaps` is unread (its flag says why), never `none`.

**Master's full suite.** Read `span.json`'s `masterRuns` (p54-7, ADR 0084 Decided for you 3 and 11) as reported, never
traced: `reconcile-rollout.py master-runs` decided each line, not a run of this week's, so it is no friction and no
sighting. Per repo, name `redRuns` (how often master went red), its `breaks` with `filed` and `healed` apart,
`publisherReds`, `unconfirmed`, `rerunPasses` and `blips`, `greens`, `unproven`, and `trailMinutes` (median and max: how
long the Green tip trailed a red). A trail of hours is Decided for you 3's cue to propose revert-first, as a rule item
for Lachy, never a knob. A null `masterRuns` is unread (its flag says why), never quiet.

**Slow tier returns.** Read `span.json`'s `slowTier` (p54-18, ADR 0084 Decided for you 2) as reported, never traced: it
reads the same master-run lines four weeks wide by design, not this week's friction. Name each suite's `reds` (the
streaks whose break its PR checks left out: SLOW at the break's head, edited by no merge of the streak, and selected by
their diff), its `returns`, plus `unread` and each `slowTier: ` flag. `selected` is read with the checkout's selector as
it is now (`selectorAt`), never as each PR ran it, so a return is evidence to confirm on the PRs' `== slow tier: left
out` lines, never proof. A null `slowTier` is unread (its flag says why), never quiet. Never edit the map here: step 13
files the return.

**Smoke escapes.** Read `span.json`'s `smokeEscapes` (p64-8, ADR 0088 d6) as reported, never traced: each escape is a
required PR check red this week on a sha whose Mac verify was green with reach `mac` or `direct`, joined through the
record's `check-red` and `suite-ended` lines, not a run's friction. Name `byReach`, each hub in `hubs` with its
`escapes` and `tests`, the `widen` hubs, `unattributed`, `walkers` (the escapes of walkers, which the Mac runs only on
a diff that adds or deletes a file: what ADR 0088 d3 costs) and `unmatched`, and each `smokeEscapes: ` flag. A test is
attributed through the checkout's map as it is now, so a widen is evidence to confirm on the PRs' Mac `== selection`
runs, never proof. A null `smokeEscapes` is unread (its flag says why), never quiet. Never edit the map here: step 13
files the widen.

**The attention ledger** (`span.json`'s `attention`). Label each question's Owner by
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1 (with `~/.agents/knowledge/how-lachy-decides.md` when it is there)
into `/tmp/thread-reflect-week-<YYYY-MM-DD>/owners.json`, `{"<id>": "<owner>"}`, the owner one of `yours`, `priorities`,
`technical`, `gate` and `unknown`, one entry per `attention.questions.items` id whose `outcome` is not `failed`. Label
in batches of at most 100 questions per subagent call, side by side when the harness offers subagents, and merge the
labels by id; step 13b records the model and effort they ran on. Judge each question as it stood when it was put to him,
never by his answer, and use `unknown` only when its text cannot tell. When labelling cannot finish, step 13b runs with
`--rest-unknown`, step 17 names how many went unlabelled, and close never waits on labels. Read `trails` and `waits` as
reported, never traced. Trace each `circling` item to what held it: a set-aside item starts at its `heldBy` (the stage
and reasonClass that stopped it), the others at their `why` when they carry one and at the
Sessions that touched them. Name the rule the trace reaches: step 15's `amends` cites it.

**The arms** (`span.json`'s `arms`, ADR 0079 d9) are reported, never traced as friction: a script counts them, so no part
becomes a sighting, a bug or a knob of yours. For the master review, the builder and the investigator, put the two arms
side by side, `opus` beside `fable`, each figure with its count: `landed`; the Hands-off rate (`handsOff`, with
`handsOffUnknown` outside it); the first review's verdict (`firstApprove`, `firstChanges`); `reviewRounds` over
`reviewedTasks`; `escapes` and `escapesPerLanded`; `climbs` and `calls`; and `tokensPerMerge` over `tokenTasks`, with
`tokensLeftOut`. Name the tasks left out of both arms on a line of their own (`excluded`: `fellBack`, `fableRung`,
`unreachable` and `none`; a doubled master review on an Unreachable surface, ADR 0081 d2, leaves its task out of the
master review's comparison as `unreachable`), then the role's `verdict` with its `held` reason (its `caution` beside it), and its `from` and `to`. Read `plans`
as a before and after, not a comparison: planning has no Opus arm, so name its `split` (the first Fable planner call off
the Fable rung, or none yet), each side's rejected plans per 100 tasks for the week and to date, and the tasks each side
leaves out (`leftOut` and `onFable` before, `fellBack` and `onOpus` after). Report `fableCalls` by kind (`fableRung`,
`plans`, each drawn role, `other` and `firstReviewer`: `firstReviewer` counts a doubled master review's first
reviewers that asked Fable, outside the draw, and a fell-back one counts in `fellBack.byKind.firstReviewer`), and quote
`fellBack.line` verbatim
when it is there. The reading never edits `ladder.toml`: a Fable ceiling moves only through tune.py, an agreed move at
step 14 and a trade or a caution on Lachy's yes (§ Deciding the decision task).

**fresh-review's arms** (`span.json`'s `freshReviewArms`, p46-9, workspaces ADR 0014 d3: fresh-review's Opus and Fable
comparison is read here, one reading) are reported, never traced as friction; `skills/reflect/scripts/arms.py`'s header
holds every rule. Each code round reviewed in the window is a row by its `reviewedAt`, never grouped by landing. Put
`opus` beside `fable`, each figure with its count: the headline, `roundsPerClean` (`graded` over `clean`: a clean round
has no confirmed blocking finding) and `regressionShare` (`regression` over `findings`, over the `classified` rounds:
the share of findings that are bugs in earlier fixes); beside it the Guardrail, `blockingPerRound` (`blocking` over
`graded`, which must not fall); and `models`, the model ids that ran. Name the rounds left out of both arms on a line of
their own (`excluded`: `fallback`, a drawn Fable round run on Opus, and `none`, a round with no arm). Then the
`verdict` with its `held` reason (its `caution` beside it). fresh-review draws no Fable share yet (fresh-review p2-2),
so nothing moves and no decision task lists it: name every `Lachy decides` hold (a trade, a caution, an agreed move)
to him in step 17's report.

**The nights** (`span.json`'s `nights`, p28-7) read as step 5's do, over every record this week: per night, keyed by
host and Morning, its held starts and its ran-past tasks split fallback / underestimate / unchecked, the `totals`, its
`flags` and its `suggest` entries. Report them, never traced as friction: a `suggest` entry is Lachy's to act on by
hand (a longer `LAST_START_FALLBACK` is a Thread Skill task, a higher Trickle is Chorus's companion.json), never a knob,
never landed by step 14.

### 12. Sightings

After the whole reading, make ONE `reflect.py watch` call per Watch, naming every rollout where you saw it. Reuse an
open Watch's rule and shape verbatim, a declined one's included. On exit 2, re-run naming the union the refusal
prints. A rollout is one the span read or one an in-window grade episode lists (step 11); any other is exit 2.

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py watch --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json --rollout <slug> [--rollout <slug> ...] --rule "<rule>" --shape "<shape>" --count <n>
```

The rule is the citation the trace reached (at most 120 characters); the shape says what happened, in a few words.
A Watch seen in two rollouts, or confirmed by Lachy, becomes a rule proposal (step 15). Never make a Watch on a
Time-lost ledger class by hand: a class that tops the ledger two readings running opens its own Watch at step 13a,
counted in readings, not rollouts, and `watch` refuses the ledger's rule. Never make a Watch on a circling rule by hand
either: step 13b writes both rules' Watches, counted in readings, and `watch` refuses them.

### 13. Bugs

A bug is a skill or the engine not doing what its own rule says. File each once:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py bug --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json --rule "<rule>" --shape "<shape>" --slug <one-to-five-words> --title "Thread Skill: <title>" --why "<why>" --rollout <slug> [--rollout <slug> ...] [--fixes <landed task>]
```

Pass `--fixes <landed task>` when the bug fixes work that already landed, so the task carries its `fixes:` key
(task-writer § 4). An open bug task with the same rule and shape prints `exists <slug>` and files nothing. On `path
exists`, call again with other slug words; never edit, move or remove the existing note.

Then, once, the suite audit (ADR 0073 d5), whatever span's `suite` block holds:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py suite-audit --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json
```

It files Thread Skill's suite audit when the block breaches on Thread Skill's own repo (a local suite's week's median
past the **Suite budget**, or a required CI job's past 80 % of its time limit: **CI headroom**), and only then. One is
open at a time: an open audit prints `cites <slug>` and files nothing. A breach on another repo is reported in step 17,
never filed here.

Then, once, the Slow tier returns (ADR 0084 Decided for you 2), whatever span's `slowTier` block holds:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py slow-return --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json
```

It files one dated task per suite `slowTier` returns on Thread Skill's own repo (`filed <slug>`), cites an open one
(`cites <slug>`), and stays `quiet <suite>` when a closed Reflection's task for it was dropped or landed and no break has
come since; a return on another repo prints its line and is reported in step 17. Exit 2 (no `slowTier`, a null one, a
return no break names a rollout for, a taken or shared slug) writes nothing: report it in step 17, and never file it by
hand with `bug`.

Then, once, the smoke escapes (ADR 0088 d6), whatever span's `smokeEscapes` block holds:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py smoke-widen --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json
```

It files one dated task per hub `smokeEscapes` widens on Thread Skill's own repo (two escaping shas this week
attributed to it: `filed <slug>`), cites an open one (`cites <slug>`), and stays `quiet <hub>` when a closed
Reflection's task for it was dropped or landed and no escape has come since; a widen on another repo prints its line
and is reported in step 17. Exit 2 (no `smokeEscapes`, a null one, a widen no escape names a rollout for, a taken or
shared slug) writes nothing: report it in step 17, and never file it by hand with `bug`.

Then, once, the size re-reads (p61-4), whatever span's `grades.sizes` holds:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py size-reread --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json
```

It prints one line per size, S, M, L: `filed <slug>` (a size a quarter off its estimate three readings running, its
dated task re-reading `SIZE_MINUTES` on build day, and changing it only when the build-day median is still a quarter
off), `cites <slug>` (its task is still open and three readings since its filing or its last cite agree again),
`held <size>: <why>` (its re-read meets or crosses a neighbour's, or rounds to its estimate: step 11), `thin <size>:
...` (under 10 timed episodes this week: not read) or `reads <size>: ...` (its direction and how many readings agree).
A filing's line and a cite's are each the size's horizon once their Reflection closes, so a size whose task stays open
prints `reads <size>: ..., 1 of 3 agreeing`, then 2 of 3, then `cites` again: a `reads` line under 3 never means its
task was closed. With no Grade log it prints `no size re-read: the Grade log was not read`. Exit 2 (no `grades.sizes`,
a ready size naming no rollout, a taken slug, a refused proposal line, a closed Reflection) writes nothing: report the
refusal and each size's `reads` and `agreement` from `grades.sizes` in step 17, and never file it by hand with `bug`.

### 13a. The Time-lost ledger

Once, before step 14 (tune.py's load hold reads the line it writes), with `--audit` exactly when step 10a ran:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py ledger --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json [--audit /tmp/thread-reflect-week-<YYYY-MM-DD>/audit.json --model <model id> --effort "${CLAUDE_EFFORT:-}"]
```

With `--audit`, `--model` and `--effort` name what the audit's reader ran on (ADR 0079 decision 5). A reader step 10a
ran inline, or started as a subagent with no model or effort of its own, ran on this session's: its model id, as the
harness names it, and its effort. One step 10a started on another model or effort names that instead (an effort not
known is passed empty), so this session's own is never recorded as the reader's. An empty `--effort`, from an unset
`$CLAUDE_EFFORT` too, records none.

It writes, each once and in this order: the baseline (the 2026-10-21 audit, on the first reading only), the Monthly
audit's row, this reading's row, and, when this reading's top class also topped last week's row (or its Watch is
already open), the ledger's Watch on that class (ADR 0051 through ADR 0037: counted in readings, so seen again it
becomes a rule proposal at step 15, and Lachy's no closes it until two later readings show it again). It prints
`ledger <id>: top <class> (<h> h) of <total> h; <what> written`, or `exists ledger <id>` on a re-run. Exit 2 names what
to fix and writes nothing: the audit is due and `--audit` was not given (run step 10a), `--audit` was given and none is
due, or the audit is refused (another month, an unknown class or cause, an entry outside the window or one that
overlaps an interval the record already priced in its class: name that as a gap instead; more than 16 entries or 8
gaps; or a line over the Run record's 16 KiB: trim entries or their text, then run it again).

### 13b. The attention ledger

Once, after step 13a and before step 14, with the labels step 11 wrote:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py attention --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json --owners /tmp/thread-reflect-week-<YYYY-MM-DD>/owners.json --model <model id> --effort "${CLAUDE_EFFORT:-}"
```

`--model` and `--effort` name what labelled the owners (step 11; ADR 0079 decision 5), by step 13a's rule: this
session's own when it labelled them itself or started its subagents with no model or effort of their own, else the
subagents' (an effort not known is passed empty). A re-run compares only the labels: what ran is no change of them.

It writes this reading's `attention` line (the questions by Owner, the trails, the waits and the circling items), then,
for each circling rule with fresh items, that rule's Watch: counted in readings, so seen in a second reading it becomes a
rule proposal at step 15, and a decided item (a yes or a no) never returns on its rule. When labelling could not finish,
add `--rest-unknown` (with `--owners` for the labels there are, or alone): the rest are written as `unknown`, and it
prints `flag: <n> of <asked> questions unlabelled, written as unknown`. A rule whose every item a closed cycle named
prints `held <id>: every item was in a closed cycle`; an item whose name is no rollout slug is dropped, `flag: dropped
<slug> from <rule>: not a rollout slug`. A re-run prints `exists attention <id>` (and `exists <id>` per Watch), or
appends one line when the labels changed. Exit 2 names what to fix and writes nothing: an owners file that is no JSON
object, names an id the span lacks or an Owner outside the five, or leaves a question out without `--rest-unknown`; no
`--owners` while questions were put to him, without `--rest-unknown`; a closed Reflection; a span with no `attention`
block.

### 14. Knobs

From `span.json`'s `knobs`: each revert first, then each landing; then, from its `ceilings`, each Fable ceiling revert,
then the ceilings' landing; then one `knobs` call.

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/tune.py --scores /tmp/thread-reflect-week-<YYYY-MM-DD>/<slug>.score.json --revert <tuning id> --repo <Project root> --reflection <reflection id>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/tune.py --scores /tmp/thread-reflect-week-<YYYY-MM-DD>/<slug>.score.json --auto --repo <Project root> --reflection <reflection id>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/tune.py --ceiling-revert <tuning id> --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json --reflection <reflection id>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/tune.py --ceilings --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json --reflection <reflection id>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py knobs --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json
```

`--revert` runs once per `knobs.revert[]` item (its `scores`, `tuning` and `root`); a capacity_max item may name
another repo's rollout than the one that landed it (p61-2: capacity_max is one value for the Mac), run with that item's
own `scores` and `root` like any other, and its revert line names that repo. `--auto` runs once per distinct
`scores` file among `knobs.land[]` (with its items' `root`), in `knobs.land[]` order: one call lands every eligible
proposal in that file as one line, and a repo's land items all come from its newest rollout's file. capacity_max is
one value for the Mac, so `knobs.land[]` lists it for one repo only (p57-5: the first in land order; another repo's is
held `capacity_max is machine-wide: ...`), and a second repo's `--auto` call that reaches it prints `held capacity_max:
Reflection <id> already moved capacity_max (<tuning>)`. `knobs` runs once, after them. Report every exit
verbatim: an `applied` line, a `held <key>: <reason>` line (`agreement 1 of 3`, say; a key this Reflection's revert
moved is held `Reflection <id> already moved <key>`), a refusal (exit 2) or a write failure or refused reader check
(exit 1, nothing written: a live rollout's engine cannot read the `schema` line the landing raises). Never `--pick`,
`--record-only` or `--close`, and never edit `rollouts.toml`. A `held <key>: a trade (...): Lachy decides` or
`held <key>: a caution: Lachy decides` line is a held trade (ADR 0037 d1): the weekly reading never lands it, and
step 15's `decide` puts it in the decision task. A `held parallel_ceiling: machine load tops the Time-lost ledger (<h> h
of <total> h): a Parallel ceiling raise waits (ADR 0051)` line is the load hold: a Parallel ceiling raise waits while
machine load tops this reading's ledger (ADR 0051's "a load-topped ledger"; `span.json`'s `ledger.holds` lists it
ahead). Lowers and round caps are never held by load, apart from a Weight lower, which admits more work as a raise
does: `held capacity_max: … a capacity_max raise waits (ADR 0051, ADR 0083)` and `held weight_mem_gb: … a weight_mem_gb
lower waits (ADR 0051, ADR 0083)` are the load hold too. A revert is never held, and an audit's hours never move it. `no Time-lost ledger line
for Reflection <id>: run reflect.py ledger first` means step 13a was skipped: run it, then `--auto` again; `knobs`
refuses (`run ledger`) for the same reason.

`--ceiling-revert` runs once per `ceilings.revert[]` item (its `tuning`; a line that moved two roles is reverted one
role per call), and `--ceilings` once when `ceilings.land[]` is non-empty: one call lands every eligible role as one
`ceiling` line (ADR 0037 d5: three Reflections agreed, no Guardrail breached). Report every exit verbatim: an `applied
ceiling <role> <from> → <to>: …` line, a `held ceiling <role>: <reason>` line (a `stale from` means a hand edit or a
declaration moved the ceiling since span, so the next reading's agreement starts again; `the Fable switch is off for
<role>` means it went off since span, and nothing lands until it is on), a refusal (exit 2) or a write
failure or refused reader check (exit 1, nothing written: a live rollout's engine cannot read the `schema` line the
landing raises; the next reading retries it at agreement 4). A trade or a caution is never landed here: step 15 lists
it. Never edit `rollouts.toml` or `ladder.toml` for a ceiling.

### 15. Decide

Write `/tmp/thread-reflect-week-<YYYY-MM-DD>/decisions.json`, `{"<watch id>": {"why": "...", "amends": "..."}}`,
one entry per recurring Watch: why it matters, and the rule it would amend; with no recurring Watch, write `{}`. For a
recurring circling Watch (step 13b's), `why` names its items, each with its Sessions (or, on a rollout, its hours) and
what held it, and `amends` names the hand-over rule step 11's trace reached for most of them, cited by section; with no
rule in common, `amends` is `ADR 0056 d5`. Then:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py decide --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json --decisions /tmp/thread-reflect-week-<YYYY-MM-DD>/decisions.json
```

It refuses (`run ledger`, exit 2, nothing written) while step 13a's `ledger` has not written this reading's row: the
ledger's Watch and the audit's gaps reach the task only through its lines, and the task's section is written once. It
refuses (`run attention`) for the same reason while step 13b has not written this reading's `attention` line: the
circling Watches reach the task only through it.
A Fable ceiling whose move is a trade or a caution (an `arms` role whose `item` is `ceiling`; a caution includes a
move to 0, which is his) is held for Lachy as a trade is: it follows the trades under its own lead, one `- ceiling
<kid> at <from>: ...` line per (ceiling id, `from`), listed once, kept open on a `## Still open` line (`ceiling <kid> at
<from> still open ...`), and decided or moot as a trade is. Only a trade or a caution reaches the task: an agreed move
has no item, since step 14 landed it.
It writes a decision task only with a rule proposal or a held trade, or a Monthly audit that names a gap: a week with
Watches to confirm alone writes none, and they wait (a task a held trade alone writes lists none). An audit's gaps come
after the trades, in an audit part of their own: the hours it found and the record's by class, the sources read and
unread, and one `- gap <n> <YYYY-MM>: <what>; evidence <...>` line per gap. A held trade is listed once per (knob id, `from`): one an
open decision task already lists gets a `## Still open` line; one a done decision task lists was decided there, and
`decide` prints `trade <kid> at <from>: decided in [[<slug>]]` and never offers it at that `from` again; one only a
dropped task lists, or one recorded moot, is offered again. A trade on a key this Reflection's revert moved waits for
the next reading (`a revert of <key> comes first this Reflection`). The task is written with no `scheduled:` date
and is conversation-gated: Chorus's Reflection Routine asks it at the Thursday sitting after Lunch (`reflect.py loops`,
Chorus ADR 0095 d5) and answers it through `--decide` (§ Deciding the decision task), and orient's audit lists it
(orient § 2). Put no line on any day page. When `decide` printed `scheduled <date> dropped`, remove the task's
unchecked line from that day's page: the task was written before this rule (ADR 0037 d5, amended 2026-11-03).

### 16. Close

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py close --span /tmp/thread-reflect-week-<YYYY-MM-DD>/span.json --model <model id> --effort "${CLAUDE_EFFORT:-}"
```

The `reflection` line records the model this Reflection ran on (ADR 0079 decision 5): `--model` is this session's own
model id, as the harness names it, and `--effort` its effort, which an unset `$CLAUDE_EFFORT` leaves unrecorded. It
records what ran; the lock, not this step, says what should (step 9).

When `span.json`'s `arms` block holds a row, `close` first writes its `arms` line, once (a re-run writes none): the next
reading's agreement walk reads it back. An empty week, an all-`none` week and a plans-only week before the split write
none. The same rule writes fresh-review's `review-arms` line when `freshReviewArms` holds a row (an opus, fable or
fallback round), after the `arms` line, and its outcome line ends `; review arms written`.

Exactly once, quiet weeks included: its line is the Reflection's record, and its `quiet` feeds the cadence (ADR
0037 d6). Three quiet readings in a row move the reading to fortnightly (`cadence` 14), and any that is not quiet
moves it back to weekly (7). The cadence is derived from the `quiet` flags: `close` writes it on its line for the
record (what it was then), and its outcome line ends `cadence <old> -> <new>` when it changes. A quiet week writes
only record lines, and no vault task but the decision task a held trade needs (step 15): a held trade is no rule
proposal, so it leaves the week quiet. An audit's gaps never count against `quiet`: the audit runs at either cadence,
and like a held trade a gap leaves the week quiet. Every writer refuses a closed Reflection, so `close` refuses first
(exit 2, nothing written) while step 13a's `ledger` has not written this reading's row (`run ledger`), or step 13b's
`attention` its line (`run attention`), or step 14's
`knobs` or step 15's `decide` has a line to write (a knob line, a rule line, a held trade, or an audit gap no decision
task lists for this Reflection): run the step its stderr line names, then close. A circling Watch counts like any other
Watch: its first-ever line makes the week not quiet, its second reading is a rule proposal, and a later cycle's first
reading leaves the week quiet.

### 17. Report, then tidy

**The carried read** (ADR 0078 d1): once, from the session root, as every reflect command runs (it resolves no engine
root: prove is exempt from the engine guard and works across versions), run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py prove --all --dry-run --no-gh --json`.
It reads every rollout's notes, whatever their engine, so it is one of the three surfaces, with the Stage line and
close's rows, that show an old-snapshot rollout's carried, owed and waiting notes. It is a point-in-time read at
until with no window (CLAUDE.md's window rule does not apply). Report its three lists with status's Carried-line
wording: each `carried` entry as `[[t]] landed, carried (<waits>)`, each `owed` entry as
`[[t]] landed, carry-back owed (<why>)`, each `carryBack` entry as `[[t]] landed, carry-back waits[, archived] (<waits>)`,
or `carried: none` when all three are empty; never as done. A non-zero exit reports `carried: not read (<its last stderr line>)`.

Report first each `window: ` flag `span.json` holds (step 10), quoted whole: that block's numbers are unreliable this
week, so say so before any of them. Then report the rollouts read (and the escapes-only and repairs-only ones), each
trace and what it became, the grade
accuracy (the Ready headline, each grade's rate in `window` and `all`, the `bySize` readout and each grade trace), the
size re-reads (each `size-reread` line quoted whole, a `thin` size said as not read this week, never left out), each
/fresh-review landing (`freshReview`: its repo and branch, rounds, findings and blocking per round, filed,
unconfirmed, rejected, open at the end, reversals, regression, its size, its confirm rate, and what step 11 named, the
confirm-rate risk included), the precision per level (`freshReviewLevels`), the late /fresh-review rounds' count, the
Note overlaps (`noteOverlaps`: the warnings, notes and runs, or `none`, ADR 0067 d6's trigger when step 11 named it, and
unread when the block is null), the gate misses (`gateMisses`: the count and each item's rollout, task and kinds, with
the rule step 11 traced it to, or none), the Watches written (and any `extended` line), the bugs filed or found, the
suite block's breaches (each repo's, with the suite audit filed, cited or not due) and its retired line when one is,
the Slow tier returns (each suite's `reds`, each return filed, cited, quiet or not filed with why, and unread when
`slowTier` is null), the smoke escapes (`byReach`, each hub's escapes and tests, each widen filed, cited, quiet or not
filed with why, `unattributed`, `walkers` and `unmatched`, and unread when `smokeEscapes` is null), the Time-lost
ledger (its top class and hours, each class against last week, the trend, any Watch it opened, any ceiling raise it
held), the Monthly audit's row when one ran (its hours found against the record's, the sources it could not read) and each gap it named, each knob landed,
reverted or held with its reason, the decision task (or none), with each held trade and gap it lists, found decided or
skipped behind a revert, the attention ledger (the questions put to Lachy, *yours* beside `unlabelled`, a lower bound
while that is above 0, the recommended-pick rate and the hours questions held work; the trails, their rounds and the
docs-only PRs; the waits to start; each circling item and any Watch it opened; each `needsYou` row with its gate
kind; each `dispatch` row), the arms (each role's two arms with
their counts, its left-out tasks, its verdict and held reason, a widening held behind a breached Guardrail with the
Guardrail it names, each ceiling step 14 landed, reverted or held with its reason, each ceiling the decision task
lists, the plans' before and after, the Fable calls by kind and the fell-back line), fresh-review's arms (each arm's
rounds per clean, regression share and blocking per round with their counts and models, the excluded rounds, the
verdict and held reason, and each `Lachy decides` hold named to him), the carried read's three lists (above), the close line's counts and `quiet`, the `cannotShow` list and every other flag. Then `rm -rf /tmp/thread-reflect-week-<YYYY-MM-DD>`.

## Deciding the decision task

`/thread:reflect --decide [[<slug>]]`, with Lachy, at Chorus's Reflection Routine (its Thread ask's *Decide it now*),
or by hand; never during a run. Read every `## Reflection <id>` section and `## Still open`. The items reach him on
one `choice` Board (`show_board`), prepared whole before the first card, so he answers them all in one Send with no
thinking between cards: things that do not depend on each other come as one prepared run (2026-11-25, the event-scanner
sitting grill), anything that asks him to act on many things is a Board (2026-12-04), and a ruling he has made is never
put to him again (2026-11-29), all in `~/.agents/knowledge/how-lachy-decides.md`. Each question on it is his, framed by
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3 and § 4. Prepare it in this order:

1. **Check each item first**, against the vault and the record: has a task built what it names since the reading (a
   done task under `Work/Tasks/` that lands its rule), and has he answered the same rule before (an earlier
   `watch-raised` line in `reflections.jsonl`, or a grill task that cites the Watch id or the same rule)? Such an item
   is decided for him: it gets no card of its own. An item a `raised` line already answered at an earlier sitting of
   this task gets no card at all: that line is its answer.
2. **Read each trade afresh**: steps 1–4 of the item's by-hand Reflection (they apply nothing: tune.py runs only at
   step 7) show whether the score still proposes the item's key and rule, so a yes on the Board cannot come back moot.
   One it no longer proposes gets no card of its own: it goes on the Decided for you card as moot.
3. **Lay out the cards**, kind `choice`, never `review`: a card he skips stays open, never going ahead as proposed.
   Every card says what its item is in plain words, never a bare Watch id, knob id or slug (a decision card that
   reached him as a bare slug and two options at the sitting of 2026-12-10 was a Misstep: "I need more information
   about what's going on here"), and carries a why row: what the item cost and what a yes changes.
   - **Decided for you**: one card holding every item step 1 found and every trade step 2 found moot, a tick each that
     arrives ticked (`chosen: true`), the tick saying what built it (the task), when he ruled (the line's date, the
     grill task) or that the fresh score no longer proposes it, and the card's why row saying a kept tick closes the
     item with no new grill. An untick leaves its item open: it gets its own card on a second Board after his Send.
   - **A rule item or a Watch to confirm**: one card each, the rule it would amend and the pattern behind it, and the
     recommended option first, marked, with its why.
   - **Trades on one key**: one card, its why row what the trade buys and what it risks, a tick per repo whose fresh
     score still proposes it, each arriving ticked, and a yes and a no, the recommended first; a yes applies the trade
     in each repo still ticked, and a repo he unticks is a no for that repo.
   - **A Monthly audit's gaps**: one card, a tick per gap, each arriving ticked; a yes files one task for every gap
     still ticked, as November's did, and a gap he unticks is a no for that gap.
   - **A Fable ceiling**: one card each, its role, `from` and `to` and its held reason, in the task's order.

Only his Send answers an item: a skipped card decides nothing, and its items stay open (*Not now* below).
`reflect.py raised` writes one line per Watch id, and that one line ends the Watch's cycle: an item two readings list
(under an earlier `## Reflection` section and again under a newer one, or on a `## Still open` line that names the
newer Reflection) is answered once, with the newer Reflection's id. A second `raised` for it with another Reflection or
answer is refused (`Watch <id> was closed by Reflection <rid> (<via>)`); the same one prints `exists <id>`. Then, for
each item:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py raised --watch <id> --reflection <the section's id> [--confirmed | --declined]
```

- **A yes to a rule item**: `raised` plain, then file the rule's grill task (task-writer § 4: a grill and an ADR
  before any build).
- **A yes to a Watch to confirm**: the same with `--confirmed`, then the grill task.
- **A no to a rule item or a Watch to confirm**: the same with `--declined`. It records his no and
  closes the Watch's cycle, so the pattern is proposed again only when two later rollouts show it afresh, never next
  week from the same evidence. A circling Watch's items, once decided, are never listed again: it returns only when
  two later readings find fresh items.
- **A kept tick on the Decided for you card**: the same with `--declined`, since his answer is no new grill. An item
  already built returns only when two later rollouts (a ledger or circling Watch: two later readings) show it afresh.
  A trade, gap or ceiling step 1 found needs nothing run: its kept tick is a no, and its line is the record once the
  task is done. A trade step 2 found moot is answered moot by its kept tick: record it with the `moot` command below,
  its why `the fresh score no longer proposes it`, so the next weekly reading that holds the trade offers it again.
- **A yes to a trade** (a `- trade` item): run `/thread:reflect [[<rollout>]]`, the item's by-hand Reflection (steps
  1–8). At step 6 his yes is the score's proposal with the item's key and rule, and step 7's `--pick` applies it;
  tune.py's line is the record.
- **A yes that cannot apply**: the fresh score no longer proposes that key and rule, or tune.py refuses a stale
  `from` (step 7 then runs `--record-only`). The item is answered, moot: record why with the `moot` command below. A
  moot trade is not decided: the next weekly reading that holds it offers it again, at its new `from` when the value
  moved, or at the same one.
- **A no to a trade**: nothing to run. Its `- trade` line is the record once the task is done, and `decide` never
  offers that trade at that `from` again.
- **A yes to a gap** (a `- gap` item from a Monthly audit): file one task (task-writer § 4) for every gap ticked on
  its card, that makes the Run record carry what each gap names, citing ADR 0051 d4 (the record carries what the
  ledger needs), so the weekly reading needs the audit less each month.
- **A no to a gap**: nothing to run. Its `- gap` line is the record once the task is done.
- **A yes to a Fable ceiling** (a `- ceiling` item, whatever its held reason, a ready one an older task lists
  included): run tune.py `--ceiling-yes` with the item's role, `from`, `to` and kid, and the task's slug (below). It
  checks the item's line in the task and the ceiling now, writes `rollouts.toml`'s `fable_ceiling_<role>` and one
  `ceiling` line, and prints `applied ceiling …`. A `stale from` refusal (exit 2: the ceiling moved since the reading)
  means the yes cannot apply: record it with `moot --trade <kid> --from <from>` (below). A `the Fable switch is off for
  <role>` refusal is recorded the same way (Chorus ADR 0137: written now, the yes would do nothing until the switch went
  on, then land unannounced), and a later reading that holds the ceiling offers it again. Report any other refusal or a
  refused reader check verbatim, and leave the item open. Apply the items on one role in the task's order: a later one
  whose `from` the earlier yes moved is moot.
- **A no to a Fable ceiling**: nothing to run. Its `- ceiling` line is the record once the task is done, and `decide`
  never offers that ceiling at that `from` again.
- **Not now, or not reached**: nothing. The Watch stays open, and the next weekly reading lists it under `## Still
  open`; a held trade stays listed, and the next weekly reading that holds it adds a `## Still open` line.

A Fable ceiling's yes:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/tune.py --ceiling-yes --role <role> --from <from> --to <to> --kid <kid> --task <slug>
```

A yes that cannot apply, recorded under the item's own `## Reflection <id>` section:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/reflect.py moot --task <slug> --trade <knob id> --from <from> --why "<the tune script's refusal, or: the fresh score no longer proposes it>"
```

Then mark the task done (`status: done` and `completed: <Melbourne today>`) only once every item it lists has had a
yes or a no (each `raised` printed `raised` or `exists`; each trade's yes went through tune.py or `moot` printed `moot`
or `exists`; each ceiling's yes printed `applied ceiling`, or `moot` printed `moot` or `exists`). An item left open
keeps the task open.

## What the record cannot show

- A merge hold carries no reason, so a `--gated` hold cannot be told from an exit-7 hold: both read as a wait on
  Lachy, and both count as an act in the Hands-off rate, though a heartbeat tick can release an exit-7 `review
  required:` hold with no act from him (someone else approved the PR).
- A RACE hold is no act. Only a `RACE decided:` line that `resume`, `hand-back` or `auto-retry` acts on is counted
  (`race-decided`). A decision that arrives while a green re-verify lands the task, or that a defer applies, is not
  counted.
- A repair run that records no answer, sign-off, retry hand-back or RACE decision is not counted: one that only
  descopes and hands back, runs a `resume` that lands no decided RACE, defers, or reconciles drift. The Hands-off rate
  is a floor on Lachy's involvement, not a full count.
- Acts from before p21-2's events (a lead's own hand-back then included) are not in the record: such a hand-back is
  flagged "no recorded cause: not counted".
- A descope's hand-back reads as automatic, whichever session ran it.
- A hand edit to a note is no event.
- A RACE re-verify with no Slot open reads as a wait (`hold-race`), not as running time.
- The cause of a gap between the value the run ran at and rollouts.toml (`ranAtCause`) is **inferred**: the
  record stamps effective values with no source, and rollouts.toml's mtime moves on any save. A label changes
  the wording only, never whether a proposal is made.
- The thresholds (the 30-min grace, the 2-h lane-only cap, the 50 / 80 / 60 % shares) are heuristics, named in
  `score.json`'s `thresholds`.
- A fix written without `fixes:` is not counted as an Escape (task-writer § 4 sets the key).
- A review finding is attributed by `git blame`, after the checker's origin in its round's `## Confirm` table (ADR
  0065): one the checker marks introduced or worsened by the reviewed change, or whose origin says that change left
  or made the line stale (`pre-existing text left stale by <sha>`), is no Escape (`escapes.excluded.introducedRows`).
  A finding with no origin to read is read by blame alone: its round has no Confirm row for it (a round before ADR
  0065, or an `Unchecked:` round; its evidence's `origin` is null), or its origin cell names neither case (`—`; the
  evidence carries the cell verbatim). A flag names each such doc and row. A landed later PR's sibling-site finding
  there (a line it should have changed alongside its own change) still counts against the task that last wrote the
  line, so Quality can read too low.
- Only a review of landed work counts: a review whose head the Project root's ref does not reach (a closed PR's
  rounds, or a branch that landed only by squash) is skipped and listed in `escapes.excluded.unlandedDocs`, so a
  squash-landed later PR's findings are missed too.
- Reverts and review findings are read from the Project root's local ref, never fetched: `escapes.ref.tipDate`
  shows how old it is, and anything pushed since the last fetch is missed.
- A repair run that writes no dated `repair:` line in the rollout note's `## Notes` but its `ran on` line (repair § 6's
  *What ran*, metadata) and records no event is not seen by the weekly reading, nor is a `repair:` line on a rollout
  with no Run record (one that never ran): the repair lines are swept from the notes of the rollouts the record holds.
- A Human fix (ADR 0035) has no event of its own, nor does a gate signed on the note with no `gate-signed` line (one
  signed before p21-2's events, by Lachy or the Standing approval, or written by hand): the weekly reading sees
  either only as a set-aside whose `movedBy` is `unrecorded`, and then its task note's `## Needs you`,
  `## Integration log` and `## Approved gates`, the rollout note's `## Notes` and its Run record lines (`mover`) say
  what moved it, or nothing does.
- /fresh-review churn names no rollout (`reviews.jsonl` carries none): the weekly reading reports each landing
  (`freshReview`, one entry per repo identity and branch) and traces none of it. A round land.sh records after its
  own week closed counts in no week: `cannotShow` counts it in the week it was recorded. A branch name reused for a later landing, or
  a chain run on the default branch, reads as one landing; a round with no branch (one recorded before ADR 0058) reads
  as no landing, and only in the window its line falls in. A round reaches `reviews.jsonl` only when fresh-review or
  land.sh's own-branch `--queue` and `--hold` recorded it.
- The Escapes sweep misses a record with no rollout note or Project root and a repo with no GitHub origin (both in
  `cannotShow`), and dates an undated fixer by its mtime. It reaches a task only once the task has landed, so a fixer
  dated in a week before the one its task landed in (or one with no date at all) is in no week's friction: the
  reading of the week the task lands names it in `cannotShow`, once. An Escape dated in an earlier week on a task
  landed by then was that week's friction, and one dated after the window is a later week's: neither is named.
- A serial chain's Escapes come from `fixes:` alone and are read only in a week span reads the chain (a line in its
  Run record or its Leg log in the window): the Escapes sweep reads `merged` lines, which a chain never records. Each
  reading of the chain names in `cannotShow` every Escape of the chain dated outside the window, so one line repeats
  week after week, and most of what it names was counted in another week's friction; one dated in a week span did not
  read the chain is in no week's friction, and that line is the only place it shows.
- An escapes-only rollout's breaches are not counted, nor a repairs-only one's: a Guardrail breach counts in the week
  its run ends.
- A closed rollout with no close line (a dropped one, one archived unscored, or a close that was not scored) is read
  in the week its record has lines but leaves no baseline, and one whose lines all predate a window is never re-read.
- A date-only piece of evidence (a `repair:` line, a fixer's `captured:`) carries no time: it is read by the
  Reflection whose window holds that Melbourne date, from every rollout with a Run record whether or not it has a line
  that week, so one dated the day a reading ends is read once, by the next reading. A `--since` other than the last
  Reflection's end skips or re-reads the dates between.
- A single-rollout Watch is offered only beside a rule proposal, but still makes the week not quiet when it is new.
- A declined Watch seen again in one rollout is neither new nor offered: it returns only when two later rollouts show
  it.
- Lachy's no to a held trade is recorded only by a done decision task's `- trade` line, never in `reflections.jsonl`:
  a decision task dropped unanswered decides nothing, so its trades are offered again while they are held; a task
  marked done with a trade unanswered reads as his no; and a hand edit that removes a `- trade` line forgets the no. A
  no holds for that (knob id, `from`) whatever later rollouts show, unlike a declined Watch, which returns when two
  later rollouts show it afresh: the trade is offered again only once its value moves to a new `from`. His no is to
  the trade as held: a capacity_max raise he declined while it carried its caution lands at step 14 at the same from
  once three Reflections' records show room (p57-5), since a proposal with no caution is not his call.
- A held trade on a partial window is held `partial window`, so it reaches the decision task only in a later week
  that reads the rollout whole; one on a rollout with no repo, note or settings is never a knob candidate, so it is
  never offered.
- A knob's revert does not by itself make a reading not quiet: the contract's quiet reading also has no revert, but
  `close`'s `quiet` counts new Watches, rule proposals, bugs and Guardrail breaches only, and the breach behind a
  revert counts only on a rollout whose run ended in the window (reflect.py's header).
- Lachy's minutes per decision and per review item (`DECISION_MINUTES`, `REVIEW_MINUTES`) and the fortnight constants
  (`DUE_SOON_DAYS`, `SNOOZE_DAYS`) have no measure in the record: the Grade log measures the grades and, through Slot
  hours per size, `SIZE_MINUTES` alone. Slot hours include the lead's set-up and in-Slot waits, so they read high, and a
  size with under 10 timed episodes in a reading is not read that week.
- In grade accuracy a serial task is seen as dispatched only through its `rollout:` link or an act line: it has no Slot
  hours, and a halt clear is no act there. A task scheduled into a rollout that closed before it ran reads as
  `regraded` by its link (`dispatchedBy: link`), and a `--gated` rollout's merge holds count as bounces
  (`mergeHoldOnly` counts them).
- Fit disagreements (the grader's shape against schedule's outcome, orient-all § 8) are not logged, a renamed task's
  grades read `unknown`, and grades from before the first logged estate pass do not exist.
- The Time-lost ledger does not price a suite slowed by load (that needs an unloaded baseline per repo), so machine
  load reads low and the load hold fires late; the Monthly audit reads the suite logs for it.
- The ledger's classes overlap across resources: a stop holds the whole rollout while a hold holds the lane and a
  suite a verify slot, so the classes' hours are not one clock's, and a Mac-wide stop counts once per rollout.
- A serial chain is left out of the Time-lost ledger, and flagged: its Legs record no Slots or stops (only Lachy's acts
  and a Leg's suites), and its note stays open until its Leg's Complete, so its record cannot say when it ran or waited.
  A chain's lost time shows only in its friction and its Leg log.
- A rollout's time before its first engine line (a Slot, a hold, an idle-slots marker, a stop, a lead-entry or a suite)
  is priced nowhere: a superseding rollout's carry and Lachy's acts before it ran start no live span.
- An open stop on a closed rollout (archived, done or with no note) ends at its record's last line; on a live one it
  runs to the reading's end. Either way it is flagged.
- The baseline (the 2026-10-21 audit) gives coarse ranges and a handful of named stalls, not a week-by-week row.
- A `paused:` stamp left by mistake reads as Lachy's own pause, unranked: the record cannot tell the two apart, and
  the Monthly audit finds it in the pause logs.
- A hard pause held until another task lands reads `other/dependency` (p57-4) only when its `## Pause log` entry puts
  a wait phrase before the link (`hold until [[x]] lands`); a PR the entry names is not recorded, and the wait merges
  with the queue's own dependency waits.
- A lead's own wait reads `stalls/question` (p57-4, the Stop hook's `lead-wait`) only when its `waiting running=0` line
  carries a reason none of the engine's, with the lane free and no hold open: a lead that asks with no `reason=` is
  unrecorded and still reads unexplained, and a free-form reason that is no question reads as one, flagged with it.
  p69-4: the reason is classed by a keyword table (run_record.py's `lead_wait_class`), so a Stage quiet's wait (a
  restart or Lunch) reads `held-by-design/quiet` with no question row, and one in the engine's words (a hand-over's or
  a release's drain, a limit, a Login) is no own wait; a reason that names him (`needs you`, `Lachy`) is a question
  even beside a drain, and one the table does not know still reads as a question.
- A refused Login (p57-4) or a spent limit (p69-4) is inferred only from the lead's own transcript, found as exactly
  one file under the config dir, once its last entry is 30 minutes old (a Login refusal after the latest live line,
  beside a Stage's `--cause usage-limit` or `dead-lead`, at any age); only statuses 401, 402, 403 and 429 and the
  errors authentication_failed, oauth_org_not_allowed and rate_limit are read, so a refusal worded any other way reads
  as the stop the Stage named, and a transcript cleaned up before the entry infers nothing.
- The Mac's sleep log (p57-4, `machine.jsonl`) holds only the sleeps a lead's entry or `next` read within pmset's week:
  a sleep inside another stop or a pause is never a stop line of its own, an inferred sleep is written at the lead's
  next entry, and older Engine snapshots do not know `machine` is reserved.
- A resumed call's segment its gate holds back (an older Engine snapshot) is lost if its journal is cleaned up before
  the rollout moves or finishes, and a re-score of a finished rollout whose resumed segment folded later differs from
  its close line.
- A halt over several set-asides is classed by the first one moved, and flagged.
- A halt whose reason matches no prefix the ledger knows (an older Engine snapshot's wording, an engine or settings
  halt) reads as `halt`: still a stall, but unsplit.
- An audit's found hours show in its trend row and its gaps, but never move the ledger's top, its Watch or the load
  hold: those rest on hours a script sums from the record.
- An audit's gaps never make a reading not quiet, so the cadence can relax while audits keep naming gaps; the audit
  still runs on the month's first reading.
- The Question ledger reads the question tool's questions alone: a question put in plain text, a grill's spoken
  question or one the Stage put for him is not in it.
- Only Claude's session transcripts are read (Claude's own and each profile's): another harness's are not, and a
  transcript cleaned up or past its retention is gone.
- The Owner is the reading's label (asking.md § 1), never his: *yours* is a lower bound while `unlabelled` is above 0.
- An answer the Stage gave in his place reads as his.
- A trail counts rounds and findings, never a stop: fresh-review's ADR 0001 retired the ledger's stop rule and its
  simplify round, so a question put after a round reads in the Question ledger alone, never as a handed stop.
- A PR reviewed in a checkout whose heads reach no branch and no landing merge reads as a trail of its own (#211's
  rounds read as two trails).
- A trail reaches back at most 28 days before the window: a PR reviewed over longer reads as its later rounds alone.
- A `captured:` no calendar holds (2026-02-30) reads as none, named in cannotShow: a wait or a note-only rollout that
  dates from it has none.
- Docs-only is unknown after a landing with no merge commit (a fast-forward, or a squash whose branch is gone).
- A touch means the note was named in a prompt or a tool call, not that work was done on it.
- A work item needs `phase:`, `pr:` or `rollout:`: a task with none (chorus-the-companion-recovers-a-stalled-rollout)
  is never W1's.
- A `scope: hands-on` item (his own sitting) is never W1's, nor a needs-you or dispatch row.
- A supervised rehearsal (a rollout note with no `protocol_version:` whose `## Notes` opens with the words `supervised
  rehearsal only`) is never W2's, nor a task its queue names W1's or a dispatch row until a rollout's record names it: it
  cannot merge. Both are named in cannotShow. One worded another way still counts.
- A serial chain's Legs take no Slot, so a row of an open chain reads as W1 whether or not a Leg works it: its `why`
  says so.
- The hands-on, gate and step (needsYou) and never-queued (dispatch) tests read the note's `scope:`, its gate and step
  sections and its `rollout:` and `pr:` as they stand now, never as they stood at until: a replay of an older reading
  sees gates signed since then, so the 22 November reading's three Webflow items, whose notes now carry `## Approved gates`, read as W1
  again.
- A work item a rollout holds at until is never W1's that week; it counts again once set aside, so an item circling
  inside one live run shows only through W2 and the Time-lost ledger.
- A note tagged `rollout` that is not a rollout note (a name that is no slug, neither `protocol_version:` nor `## Queue`,
  or the Rollouts hub) is never W2's.
- A Session that runs the reading (its span verb, a verb on its span file, or a score) is never a touch, even where it
  also worked on an item, so a by-hand test of those verbs hides that Session's touches; and a reading run through a
  shell variable is not recognised, so it keeps its own.
- A Session that runs the estate pass (`/thread:orient-all`, or any `estate-dispatch.py` verb) is never a touch, even
  where it also worked on an item by hand; a `/thread:schedule` Pre-flight or an orient `record`, which run
  `estate-dispatch.py` too, hides its Session's touches the same way. A Session the pass opens to work one item counts.
- A rollout note with no record is judged by its status now, so one closed after until is never W2's for that week.
- The ask behind a wait to start is known only to the day: a `captured:` date.
- A decided circling item never returns on its rule, and a later cycle's first reading leaves the week quiet.
- Whether another Login had Fable room is in no Run record line: the fell-back line counts the Fable calls that fell
  back to Opus, never the Login that would have carried them.
- A task whose first Slot came before the first Fable planner call sits on the plans' before side, so the task that
  placed the split counts there as `onFable`: the split dates the change only to its first planner call.
- A `tunings.jsonl` line can carry several Tunings: the contract's ledger has one line per Tuning, but tune.py writes
  a run's Tunings on ONE `tuning` line, an `applied` entry per knob, for a by-hand `--pick` of several (step 7) and
  for an `--auto` call that lands several (step 14). Only the weekly reading's `proposal` lines in
  `reflections.jsonl` give one line per knob; a by-hand Reflection's picks have none.
- A smoke escape (ADR 0088 d6) is read only where a PR's required check went red at merge on a sha a clean Mac verify
  passed: a red the lead fixed before merge-task ran, or a Mac verify on a tree whose sha the PR never ran, is none.
  Its attribution reads today's map, and cannot tell a red on ubuntu alone, or a test only a carrier two deep or the
  direct tier's cut left out, from a SMOKE list too narrow (`smokeEscapes`' cannotShow lines). A walker's escape is
  counted in `walkers`, which cannot tell a walker the Mac skipped from one it ran green.

## Don'ts

- Don't compute, round or restate a number the script did not print, and don't propose a Tuning score.py did not
  emit: score.py holds the one copy of every rule, so a number made by hand is one nothing checks.
- Don't run tune.py again once it has written this Reflection's line, or before Lachy has answered (or ended the
  Reflection): the run that wrote its line is the Reflection's one run (step 7), and a run before his answer would
  write that one line without his pick, which is his alone (step 6). An exit-2 `--pick` refusal wrote nothing: it allows one corrected `--pick` or falls back to
  `--record-only` (step 7), and never ends the Reflection without a line.
- By hand, don't pick for Lachy or treat a proposal's `agreeing` count as a pick; the weekly reading lands a knob only
  through `tune.py --auto`, and a Fable ceiling only through `tune.py --ceilings` (ADR 0037 d5), never a rule.
- Don't write a decision task for Watches to confirm alone: they wait for a rule proposal, and a task a held trade
  alone writes lists none.
- Don't re-run step 10 after a write: a new span is a new Reflection.
- Don't type an hour into the ledger or the audit: ledger.py sums the record, and an audit entry's hours come from its
  `from` .. `to`.
- Never overwrite or edit a done task: reflect.py creates a note by exclusive create and refuses a taken path.
- Never write a close line from the weekly reading: `--close` is close-score.py's alone (ADR 0037 d4).
- Never decide a rule item or a held trade during a run (the weekly reading never `--pick`s), and never schedule
  or reshuffle the decision task: they are Lachy's, decided with him at the Reflection Routine (ADR 0037 d5).

## Steps that need no ask

The reads and read-only commands this skill runs (`score.py` and `serial-score.py`, which read only, and
`land.sh --origin-slug`), and a re-run of one that died on a network error, are taken on your own: none of them
writes a setting or a note. Only the *yours* questions this skill names reach Lachy
(`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1).
