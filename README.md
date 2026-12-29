# thread — one system that drives work through time

Claude Code plugin, twelve skills, two lanes. The **continuity verbs** solve
"too many live agent threads, and shutting one down feels like losing context"
— every route out of a thread captures its state somewhere durable. The
**rollout verbs** run large multi-PR changes as a queue of tasks on a
convergence engine, each integrated with the latest main before it merges. One
rule connects them: the **execution-fit test** (`skills/_shared/execution-fit.md`)
decides which lane owns a cluster — hard, never as a preference. Parallel-shaped
work (one repo, PR-per-task, machine-verifiable in-run, no external publish, no
tool the lead lacks) rolls out as a parallel rollout; serial-shaped work an agent
can still finish unattended (vault notes, several repos, no machine check in the
run, an external publish, a tool or profile the lead lacks) as a serial rollout
(ADR 0040); work that needs Lachy present or waits on a date runs as scoped
sessions.

> Until v2.0.0 the rollout verbs shipped as the separate `wave` plugin
> (`lachyts/wave-skill`, now archived). The namespace is `/thread:*`
> throughout, and since ADR 0030 a rollout is a queue.

> **Built for one setup.** This is a working reference implementation, published as-is, not a
> general-purpose plugin. The skills assume the author's machine: an Obsidian vault at
> `~/repos/obsidian` (TaskNotes tasks under `Work/Tasks/`, phases under `Work/Phases/`), a
> workspaces repo at `~/repos/workspaces` whose `_shared/` holds the note-writer specs, shared threads
> and the native-workflow exchange, and a Melbourne clock. Read it for the ideas (the execution-fit
> test, the convergence engine, the handoff lifecycle); expect to adapt paths before running it
> anywhere else. `make test` is hermetic and runs on any machine with bash, `python3` (with PyYAML, which
> the next-action script reads frontmatter with: `python3 -m pip install pyyaml`) and `node`.

## Continuity verbs

| Member | Moment | What it does |
|---|---|---|
| `/thread:open` | resume/start | Open or create a durable `THREAD.md`; also picks up a stashed/deferred task (`/thread:open [[task]]`) and auto-completes it. |
| `/thread:next` | "what's my move?" | Router/advisor: summarise where we are, recommend a move, dispatch to a sibling route. A rollout note written and waiting with no lead is handed to a fresh lead first, decided and never asked, then this session's own move runs in the same turn; his "not yet" holds it (ADR 0072). Points decided for him that he has not seen go to him as one round first, never a close, and a draft of his own words stays in this session (ADR 0091). |
| `/thread:orient` | back on a project, balls in the air | The one shaping verb (ADR 0027): resolves its target (a project, area or note) from the argument or the session directory, asking only on a close call, then audits it and recommends the best use of time, asks a project's Priorities card once when its note has none (how robust, who it is for, what matters most, where Lachy steers), then reshuffles without asking (ADR 0036: re-sort bugs, brain dumps, loose tasks and unstarted phases; grill what is unclear; write phases and `pN-M` tasks at one gate); `--steer` routes the work as it stands and `--look` stops at the audit, writing nothing; `--backlog` (ADR 0071) runs an area's whole Backlog with nobody present: it parks, re-homes and batches tasks, schedules and starts the rollouts, and puts its questions to Lachy only after the start. Schedules parallel-shaped phases itself, steers the rest (a serial rollout for serial-shaped work, ADR 0040, or a focus item via `open`), and ends with the execute handoff. Pointed at one plan, design note or brain dump it runs a scoped reshuffle that turns it into phased tasks. On a project whose folder keeps an ideas garden, it first has the idea pass tend it in a helper, then offers his live ideas with no task on a Board (ADR 0087). |
| `/thread:orient-all` | where is my attention best placed? | The estate pass (ADR 0041, ADR 0061): orient across every project at once, sweeping up the work that needs little of Lachy's thinking. Scans the vault, grades and ranks all open work by agent work per minute of Lachy's attention, asks a small project's sign-offs, One calls, Unpark offers and Grills that fit his stated time budget, writes each answer into its task, schedules the small projects' runs that are ready (forked `/thread:schedule` calls, batched so no two can name one note), then starts every execute and repair as a visible Chorus session and lists each new serial chain on the Waiting list (its Leg item's `stamp-start`, ADR 0076 d4), or prints paste-ready prompts off the Stage, Leg 1's among them. A big project keeps its own session: it reaches him only through one pick list at the end, and only the projects he ticks start their orient. Never reshapes a project; `--dry-run` writes nothing. |
| `/thread:stash` | out of time, not my focus | Self-contained vault task, **no date**. Locked in, safely dormant. |
| `/thread:defer [day]` | tomorrow's problem | Self-contained vault task **scheduled** for `[day]` (default tomorrow). Surfaces on that day's page. |
| `/thread:handoff` | fork now | Write a durable `docs/handoffs/` doc and land it (committed, then pushed or its merge queued, never waited on — ADR 0028) + paste-ready prompt (never OS temp; the consumer marks it consumed, its close deletes it — ADR 0017). The doc and the prompt name the model the next session starts on, `fable` or `opus` (estate ADR 0016; `opus` while Chorus's Fable switch is off, Chorus ADR 0137), and on the Stage `create_thread` carries it. With `--grill`, or "hand this off and grill me on it", the next session opens by grilling you on the open forks before anything is built (ADR 0017). In Codex Desktop or a Chorus Session also create a fresh visible task seeded with it (a sidebar task in Codex Desktop); elsewhere label it a manual handoff. Then it runs `/thread:next` once for this session, unless `next` or a Rollout launch dispatched it. |
| `/thread:close` | done | Persist to THREAD.md + auto-commit; end-of-thread ritual; lands its close-out and its own branch (ADR 0028): the own branch is reviewed by `/fresh-review` before its merge is queued. It ends with the same launch (sub-step 7.10) for a rollout note written and waiting with no lead, after its commits; his "not yet", or another hold, leaves its `rollout not started:` row instead (ADR 0072). In a hand Session it refuses, writing nothing, while points decided for him are unseen (ADR 0091). |

Stash, defer and close are the **set-downs** (estate ADR 0008, `~/repos/workspaces/_shared/docs/adr/0008-next-action-slot.md`): each writes the task's `next_action:` and points the `next_task:` of every project note the task links (area notes skipped) at it, most recent winning — close only when the thread has a concrete next task. Close also refreshes the `## Now` of each project note it targets whose Now names its thread, through the same script. `orient` reads that slot first and fills it only when blank. Both go through `skills/_shared/scripts/next-action.py` (`skills/_shared/task-writer.md` § 4b).

## Rollout verbs

| Member | Role | What it does |
|---|---|---|
| `/thread:schedule` | planner | Orders the backlog into a queue (dependencies recorded in frontmatter, Solo for sweeping changes, affine same-file clusters folded into one unit) and refuses a second unfinished parallel rollout of one project on a repo (this project's running one, or one a lead holds before its start, is joined in place, ADR 0078 d6; `--regenerate` supersedes a paused one, or an unstarted one no lead holds, carrying its unlanded tasks), while another project's rollout runs beside it from its own rollout clone, the two landing one merge at a time per origin (ADR 0064); writes a thin, always-dated `<slug>-rollout-<YYYY-MM-DD>.md` (data only, `protocol_version: 5`). An all-serial set gets one `shape: serial` note per chain, and each chain works each repo in its own Chain copy; a chain sharing a live chain's surface takes turns with it, and only an unfinished parallel rollout's root refuses one (ADR 0067). No minimum size — shape decides, not count. A standalone `--tasks` run first sweeps the same repo's other open tasks for pickups, and every standalone parallel run that writes a note ends by handing it to a fresh session that runs `execute` (ADR 0057). |
| `/thread:execute` | executor | Runs the rollout's queue on a dynamic **Workflow**: per-task plan-gate → Ralph-style verifier retry → master review, one task per Workflow call up to `parallel_ceiling`; the lead integrates each approved task with the latest main and auto-merges it (`--gated` = a merge hold before each merge). A serial rollout runs as Legs: this session works its tasks and hands the rest to a fresh Leg: on the Chorus Stage it opens no successor but lists the chain on the Waiting list (`leg.py handed --listed`), and the Stage opens the next Leg when there is room; in Codex Desktop it starts that Leg as a task, and elsewhere prints a paste-ready manual hand-over (ADR 0076 d4). |
| `/thread:status` | situational report | Read-only: where the rollout is, what's blocked, what drifted from GitHub reality, one recommended next action. A serial chain reads as its Legs, its chain state and any stall (`leg.py status`). |
| `/thread:repair` | conductor | Diagnose a stuck rollout, reconcile drift, ask only the decisions no agent can make, resume via execute — the engine keeps sole merge authority. A stalled serial chain gets its set-asides answered or deferred with their dependants; then, on the Chorus Stage, repair lists the chain on the Waiting list (`leg.py restarted --listed`) and the Stage opens its next Leg. Only a take-over, Codex Desktop, a run off the Stage, or an engine snapshot from before `--listed` still starts that Leg as a new Session (a paste-ready manual hand-over where no host tool answers; ADR 0076 d4, d6). `/thread:repair --stops` is the Stops pass: across every rollout it clears the stops that are not his (rerouted, a named wait, a gate signed on a ruling of his it quotes, parked), marks the rest his with a proposal, asks nothing, and records each act with its undo in Cleared for you (`unfinished-rollout.py cleared --since`; ADR 0090 § p71-4). |
| `/thread:reflect` | tuner | The Reflection (ADR 0032, renamed by ADR 0037): fold the journals, score the Run record on its two headlines (Hands-off rate, and Quality from the Escapes traced to its landed tasks), the Guardrails (Throughput among them, bounded in running hours per task, and Review churn) against their bounds and the last Reflection, Slot and lane use, load and the binding constraint, and propose Tunings to `rollouts.toml`, each weighed for what it serves and risks; by hand only the ones Lachy picks are applied, by the tune script, which records each by-hand Reflection in `tunings.jsonl`. The weekly reading (`--weekly`, ADR 0037 d3–d5) reads every rollout since the last one, traces the friction to its rules, keeps Watches in `reflections.jsonl`, files bugs and lands a knob three Reflections agree on, never a rule: a rule proposal, or a held trade (a knob that trades one headline against the other), waits in one decision task for Lachy. It keeps the Time-lost ledger (ADR 0051) and the attention ledger (ADR 0056): the questions put to Lachy by Owner, each PR's /fresh-review trail, each rollout's wait to start, and a Watch on work that circles without merging. A serial chain is scored from its Leg log (`serial-score.py`) into one close line at its Complete, and the weekly reading scores it the same way, never as a knob candidate. |

## Runtime support

Orient's audit, reshuffle and steering are portable, and orient spawns no child
agents outside `--backlog`, save the garden helper (ADR 0040 retired the ADR 0023 batches); under `--backlog` it forks
one `/thread:schedule` run per batch (`skills/orient/backlog.md` § B5), as the estate pass does. On a project with an
ideas garden it spawns one idea-pass helper to tend it and one to record his picks (ADR 0087), never a batch. The
rollout executor still requires its canonical Workflow runtime; shared source and skill discovery do not
provide that runtime. The estate pass (`/thread:orient-all`) grades through read-only agents and schedules through
forked subagents, and starts its sessions as visible Chorus sessions on the Stage; anywhere else it ends with
paste-ready prompts.

Four hooks ship with the plugin (`hooks/hooks.json`). The Stop hook (`hooks/rollout-stop-driver.py`) keeps a queued
rollout moving. The SessionStart hook on a compaction (`hooks/rollout-compaction.py`, ADR 0085 d3 and d4) counts each
compaction of a session that leads a parallel rollout and sends that lead back to execute § 1, since a compaction cuts
the skill text from its context; for any other session it does nothing. The PreToolUse hook on Edit, Write and MultiEdit (`hooks/vault-note-overlap.py`, ADR 0067 d6) records
which live run's task wrote each vault note and, when another rollout's task edits it, lets the edit through and tells
that agent to re-read the note; each warning lands in the Run record's `overlaps.jsonl`, and the weekly Reflection
reports them. It keeps a debug line per vault-path call in its state dir (`~/.local/state/thread/note-writers/debug.jsonl` by default, capped at
512 KB, one rotated copy): `THREAD_NOTE_OVERLAP_DEBUG=off` turns it off, and an absolute file logs every call there.
The PreToolUse hook on Bash (`hooks/primary-commit-guard.py`, ADR 0078 d3) refuses a command that would make a commit
on the Primary checkout's default branch and names the remedy: a branch or a worktree, or `land.sh`.

## The convergence engine

`skills/execute/task.workflow.js` runs **three layers per task**,
**one task per Workflow call**; the lead fills slots up to `parallel_ceiling`,
integrates each approved task and merges it:

1. **Plan-gate** — an autonomous judge approves the implementation plan before
   code is written (skippable per rollout; a plan's declared gated inputs
   pause the task for sign-off, never the rollout; a spend gate within the
   standing approval, and its month line, passes — ADR 0008, ADR 0034).
2. **Ralph-style verifier retry** — the implementer re-runs its touched tests
   and self-corrects until they are green, then runs the rollout's verifier
   once, as its last check before the PR (a Checkpoint, estate ADR 0009), or
   stops when the iteration budget is spent.
3. **Master review-and-revise** — a master-side reviewer accepts or sends the
   task back with feedback, up to `max_review_rounds`.

The standing approval is off until `~/.config/thread/rollouts.toml` sets
`spend_approval_usd` (whole US dollars) under `[defaults]`; set it only after
installing a version that knows the key, because an older `rollout-settings.py`
refuses it, and every rollout's settings with it. The same limit is also a
calendar-month line: a gate it covers still reaches you once this month's
standing approvals under the same limit, summed per limit from every rollout
note's `## Needs-you log`, would pass it with that gate. Spend is never asked ahead of a run, but once at
schedule when the month looks set to cross the line (p60-3). A gate whose
wording the full exposure reading cannot price is priced from its stated cap
alone (the cap times its count, plus every other USD amount it names); one
whose cap cannot be read either is read at its widest (every amount its line
names: a range at its top, a rate times its stated most count, a split
summed, another currency at its ceiling rate), so only a gate with no amount
and cap it can read at its widest, or one over the line, reaches you; at its
plan gate one with no amount it can read first goes back to its planner once to
restate it with an amount.
`skills/_shared/scripts/gated_inputs.py` holds the exposure reading it applies
and schedule's gated-input sweep.

A credential gate for a repo's test-mode or staging keys signs itself too, once
the repo declares them (ADR 0063). The class is ONE line in the repo's
table, with `schema = 3` at the top of the file:

```toml
[repo."Animately/optimizer"]
test_credentials = { file = "~/repos/animately/optimizer/.env.local", keys = [{ name = "STRIPE_SECRET", prefix = "sk_test_" }, { name = "SUPABASE_SERVICE_ROLE_KEY", supabase_project = "geyyptxqiovujgbiecsp" }] }
```

It is declared on your ruling only: write it by hand, or rule on it in words
and an agent writes it with `rollout-settings.py declare --repo <clone>`,
quoting your words and their date (ADR 0063's 2026-11-24 amendment; the test
Login below has an example). No other skill or script writes it. Either way it
is written only after installing a release that knows the key: an older snapshot
(schema 2) ignores it, and a pre-P29 reader refuses any `schema` line. After a
hand edit, run `python3 skills/_shared/scripts/rollout-settings.py --repo <clone>` to
check it reads. Any other form (a `[repo."o/r".test_credentials]` sub-table, a
dotted key, a value over several lines) refuses the whole file, which halts every
schema-3 rollout at its next entry. The rollout's `env_bootstrap` must copy that
file into the task tree with a plain `cp` (no `[ -f … ] ||`, no `-n`, no quoted
`~` or single-quoted `$HOME`, which the shell never expands), so a key you add
later reaches the next build. The gate is signed only when each key it
names is in the file with its declared prefix or project; a missing key reaches
you at the stop, by name. The class is its own switch, independent of
`spend_approval_usd`: it signs at the built-in 0 too.

A credential gate naming only a declared test Login, such as a dummy Claude
Login kept for probes, signs itself too. It is ONE line under
`[defaults]`, with `schema = 5` at the top of the file, written only after
installing a release that knows the key (an older snapshot ignores it; a
pre-P29 reader refuses the `schema` line, so each live rollout's engine
root must read the new file first):

```toml
schema = 5

[defaults]
test_logins = ["dummy"]
```

It is declared on your ruling only: your hand edit, or an agent's once you
have ruled on it in words (ADR 0063's 2026-11-24 amendment). The agent runs the
file's one writer for a declaration, quoting you:

```
python3 skills/_shared/scripts/rollout-settings.py declare --key test_logins --value '["dummy"]' \
    --words "the dummy Login is a test Login" --said 2026-11-24
```

It asks each live rollout's engine root to read the edited file first, writes
the one line, records it in `~/.config/thread/rollouts.declarations.jsonl`
(your words, their date and the line it replaced, so `rollout-settings.py undo
--id <id>` takes it back) and prints one `declared` line, which the agent
reports to you. No other skill or script writes it, and a declaration you have
not ruled on stays your question. After a hand edit, run
`python3 skills/_shared/scripts/rollout-settings.py` to check it reads: it
prints `"test_logins": {"value": ["dummy"], "source": "file:defaults"}`. The gate still asks when, beside
the Login, it holds a deny word (such as token, access, secret or a live
account), an env name, another credential word (account, key, credential,
API, PAT or `.env`), an `@` address, or a conjunction that joins a second
thing (and, or, plus, as well as, along with, together with, `&`, `+`, `;`).
It cannot see a second thing named in plain prose with none of these ("the
dummy Login, to push to the npm registry"): that signs, the approval names
only the Login, and any other use is a review failure. Schedule and orient
record such a gate ahead and never ask it: the planner words it as the
standing approval reads it.

A credential gate naming only a repo's declared metered keys, keys whose only
risk is metered spend (a paid voice API with no test mode), signs with its
spend gate (p56-6). It is ONE line in the repo's table, each key with the
service its spend gate names, with `schema = 9` at the top of the file:

```toml
[repo."owner/chorus"]
metered_keys = { file = "~/.config/chorus/env", keys = [{ name = "CARTESIA_API_KEY", service = "Cartesia" }, { name = "ELEVENLABS_API_KEY", service = "ElevenLabs" }] }
```

It is declared on your ruling only, as the class is: write it by hand, or
rule on it in words and an agent writes it with `rollout-settings.py declare
--repo <clone> --key metered_keys`, quoting your words and their date. The
gate is signed only when each key it names is in the file and nothing else is
beside them (no live or production word, no other credential or listed
service), and a spend gate on the same task names each key's service. It
reads no limit of its own: it signs only with a spend gate the standing
approval signed on this task, earlier or in this pass, so with
`spend_approval_usd` at 0 it signs only on an earlier signing. Schedule and
orient write its Planner line ahead, never asking it; a Leg never signs one.

A credential gate that is a read-only read with one declared read key signs
itself with no stop (p72-3, your ruling "Yes, never ask for read-only
reads"). It is ONE line, in `[defaults]` for every repo or in a repo's table
(which then replaces `[defaults]` for that repo), each key with its service,
with `schema = 11` at the top of the file:

```toml
[defaults]
read_keys = { file = "~/.config/thread/read.env", keys = [{ name = "POSTHOG_PERSONAL_API_KEY", service = "PostHog" }] }
```

It is declared on your ruling only: write it by hand, or rule on it in words
and an agent writes it with `rollout-settings.py declare --key read_keys
--value '…'` (no `--repo` for `[defaults]`), quoting your words and their
date. The gate is signed only when it opens with `read`, says read-only,
names one act and one key with that key's service (no write, no second act,
no spend, no other credential) and the key is in the file. It reads no
limit: with nothing to price, it signs whatever `spend_approval_usd` is, and
each signing is a Cleared for you line. Schedule and orient write its
Planner line ahead, never asking it; a Leg signs only a `[defaults]` one.

Needs-you items are listed, never pushed (ADR 0075 d2): each stays in the
report's `Needs you:` block and in the rollout and task notes, for
`/thread:status`, `/thread:repair` and orient-all to read when you sit down to
fix rollouts (execute § 6.5). No rollout sends a push, a message or a mail. A
`[notify]` table left in `~/.config/thread/rollouts.toml` (the old push
fallback's topic, ADR 0038 d3) is ignored, with one
`WARN: [notify] is retired (ADR 0075)` line from `rollout-settings.py`, and
never refused.

By day the whole Mac runs at most a few rollout tasks at once, the Trickle
(Chorus ADR 0104): `reconcile-rollout.py next` counts the tasks every open
rollout is running and starts nothing past it while you are not Away. Away,
the Away cap holds the whole Mac instead (ADR 0049): larger than the Trickle
(the file's `away_cap`, else 4), sized so suites do not contend, and each
rollout still runs within its own `parallel_ceiling`. Chorus says which by
writing `~/.config/thread/away.json` (`skills/execute/away.md` specifies it).
With no file, every rollout on the Mac runs at a combined Trickle of 2, nights
included. To run a night at the Away cap without a writer, write the file by
hand (`skills/execute/away.md` § Without a writer shows how); a hand-written
file goes stale 24 h after its `written_at` (or at its `until`), and from then
on each lead prints a `WARN: ~/.config/thread/away.json stale: …` line and the
Mac is back at 2. Each lead also keeps a lease, `~/.config/thread/leases/<rollout>.json`,
rewritten at its every `next` and loop entry; a rollout whose lease has lapsed (45
minutes after its last write, or after the Mac's latest boot or wake if later,
unless a room stop stands under its 6 h bound) stops holding room in the count.

Worktree isolation is explicit: each task runs in
`<repoPath>/.claude/worktrees/<slug>`. Merges go **only** through
`skills/execute/scripts/merge-task.sh` — gated on *required* status checks,
never `--admin`, never force. `skills/execute/scripts/reconcile-rollout.py`
writes all per-task vault frontmatter transitions deterministically and drives
per-task resume; `skills/execute/scripts/lead-integrate.py` is the lead's side
of Integration (the clean-path merge and its bounded verify, the trouble-path
inputs and the lead's own set-aside rows).
`skills/execute/scripts/verify-slot.py` holds the machine's verify slots (p23-4):
at most `verify_slots` verifier suites run at once across every rollout on the
machine (the lead's Integration and RACE verifies, and every agent's
engine-rendered verifier), a further one waits (the lead's first, the rest in
arrival order), and each runs under a guard
that ends a killed holder's suite before its verify slot frees (a command in a
verify slot sees `VERIFY_SLOT_HELD=1`);
`verify-slot.py status` shows who holds each verify slot and who waits. With no
`--slots`, `run` and `status` read `verify_slots` from `rollouts.toml`
themselves.
`skills/execute/scripts/git-env-canary.py` is the lead's git-env canary: it
watches the shared checkout's default branch and bareness around every launch
(a task call's window is armed by `reconcile-rollout.py mark-started` itself),
logs a window it could not read with the checkout's state instead of tripping (a
Bookkeeping miss), and holds what a change that is not a close-out threatens: the
Integration lane, or the whole rollout for a bare checkout (execute § 4.5, ADR 0046).
A RACE whose re-verify stays red after the Flake check is reverted on main through a
revert PR that merges only through merge-task (`lead-integrate.py revert`; execute
§ 4.5 *The RACE revert*).
`skills/execute/scripts/step-boundary.py` is the lead's side of a Chorus room
stop: it reads the Workflow journals to stop each call at a step boundary and
records the stop on the rollout note (execute § Room stop), and in the Run record
as a stop, as the Stop hook records each halt (ADR 0051).
`reconcile-rollout.py moving` is the Watchdog's reading (ADR 0048; status
§ The Watchdog's reading): one read-only JSON line saying whether a rollout is
moving, stalled, or in a meant wait and which, from its Run record and notes. No
single cause holds the whole queue: a cause that reaches every merge holds only
the Integration lane (`reconcile-rollout.py lane-hold`, released by Lachy's ack,
`lane-ack`, through `/thread:repair`). Chorus's Companion polls `moving` and
recovers a stalled rollout: it is the Watchdog, alone (ADR 0075 d5). Nothing
runs outside Chorus: with Chorus not running nothing watches, and a stall is
read when you run `/thread:status`.
The **Primary refresh** (ADR 0066) keeps the Primary checkout current: a launchd
job that fast-forwards it to origin every 5 minutes whenever no rollout without
an Engine snapshot runs on it, and keeps `~/.agents` (/fresh-review and the
shared skills) current the same way. It runs an installed bundle in
`~/.local/state/thread/bin` (`skills/_shared/scripts/primary-refresh.py` and the
helpers it runs), which updates itself after a smoke run. Installing it is a
one-time step, with python 3.11 or newer:
`python3 skills/_shared/scripts/primary-refresh.py install --primary ~/repos/tools/thread-skill --also ~/.agents`,
then the one line it prints (a `launchctl bootout`, a wait, then the
`launchctl bootstrap`). Install also drops the state file's spells for
checkouts the job no longer watches. A checkout the job cannot catch up for a
day (or at once, when its fast-forward timed out) shows on `/thread:status`'s
Primary refresh line (`primary-refresh.py stuck`, a read that writes nothing)
and never notifies (ADR 0075 d2). After an update whose Primary refresh line or
the job's log says the job predates the copy (ADR 0066's 2026-11-05
amendment), re-run install and its line: the self-update never rewrites the
plist. Its log is `~/Library/Logs/thread-primary-refresh.log`.
`skills/_shared/scripts/run_record.py` is the Run record's one writer (ADR 0032):
every emitter appends its events through it, and its header is the schema. Its
writers include the suites' (`verify-slot.py run`, `lead-integrate.py verify`),
the lead's loop entries (`reconcile-rollout.py record-entry`) and why main moved
(`lead-integrate.py base-moved`, which `merge-task.sh` calls at each exit 3).
`skills/reflect/scripts/score.py` reads a record into a Reflection's scores and
proposals (writing nothing but the blame store below), and `skills/reflect/scripts/escapes.py`, which it loads,
reads the landed tasks' Escapes and Quality from the task notes' `fixes:` and the
Project root's git (reverts, later review findings), writing only the blames it finds,
kept between runs in `~/.local/state/thread/blames.jsonl` (its header holds the rules).
`skills/reflect/scripts/tune.py` is the Reflection's only writer of `rollouts.toml` and the only writer of
`tunings.jsonl` (the settings file has two other writers: `inert-paths.py` writes only `inert_paths`, a repo's Inert
paths, and `rollout-settings.py declare` writes any other key you have ruled on, a Tuning key included, a value
`tune.py` then reads as a hand edit and leaves alone): it applies the Tunings Lachy picks and the knobs the weekly
reading lands or reverts (ADR 0037 d5), and records one line per by-hand Reflection.
`skills/reflect/scripts/close-score.py` runs the script
half of a Reflection at each rollout's close (fold, settings, score,
`tune.py --record-only --close`) and records one line per rollout through it
(ADR 0037 d4). `skills/reflect/scripts/reflect.py` runs the weekly reading's
script half and is the only writer of `reflections.jsonl` and of the bug and
decision tasks, and keeps the Time-lost ledger (`skills/reflect/scripts/ledger.py`,
ADR 0051: the hours each cause class cost across rollouts, and a Monthly audit) and
the attention ledger (`skills/reflect/scripts/attention.py`, ADR 0056: the questions
put to Lachy, read from the session transcripts and labelled by Owner, each PR's
/fresh-review trail, each rollout's wait to start, and the circling detector's
Watches). It also reads each drawn role's two arms (`skills/reflect/scripts/arms.py`,
ADR 0079 d9: Opus beside Fable per role, the plans' before and after, the Fable
calls by kind, and a role's Fable ceiling once three Reflections agree).
`skills/reflect/scripts/reflect-due.py` tells Chorus's weekly Runner, and the
daily sweep as its fallback, when the weekly reading is due: the Thursday after
the last one, or the Thursday after that once three Reflections in a row were
quiet (ADR 0037 d4, d6; ADR 0051). The Grade log (`grades.jsonl` beside the
Run record, ADR 0041) has one writer, `estate-dispatch.py log`, which keeps each
estate pass's grades (a titled note, with spaces or capitals, is keyed by its
name made a slug and keeps its exact name beside it; only a name with no key,
with no ASCII letter or digit or with a key another graded task holds, is
skipped and reported in its outcome line), and one reader,
`skills/reflect/scripts/grades.py`, which the weekly reading loads to join each
grade to what followed it.

## Design

- `CONTEXT.md` — the domain glossary (lane, parallel-shaped, Task floor, Router,
  rollout, cursor, conductor, drift, tier, …).
- `skills/_shared/execution-fit.md` — the canonical lane rule.
- `skills/_shared/task-writer.md` — the single spec for writing + routing the
  vault task (dedup, day parsing, resume prompt, pickup auto-complete).
- `skills/_shared/plugin-root.md` — the one rule for running a
  `${CLAUDE_PLUGIN_ROOT}` command from text read as a file rather than rendered
  (a sibling SKILL.md a router follows, a `_shared` spec); every skill cites it.
- `docs/adr/` — the decision record; read the directory for the current set.
  Each ADR's Status line is the one place its state is recorded: a
  back-reference in another ADR reads `*(Amended by ADR NNNN, <date>: <what
  changed>.)*` and never copies the target's status. This list says what each
  decided; read an ADR's own Status line for where it stands.
  `0001`–`0003` are the continuity decisions (task floor; next is a sibling;
  orient is project-altitude next — 0003's packaging and launch conclusions
  since superseded by 0009 and 0010, and 0010's in turn by 0023). `0004`–`0008`
  are the engine decisions (repair is a conductor; a phase is a plan; one-shot
  first pass, then iteration escalates, to Fable as first decided and up the
  operator's ladder since 0029; a tier is a model+effort bundle; a declared
  gate always pauses). `0009` — thread absorbs wave: one plugin, one prefix, two lanes.
  `0010` — orient launches its own batches (superseded by `0023`). `0011` —
  close saves autonomously; vault tasks stay gated. `0012` — process candidates flow to
  the project's METHOD.md (cross-repo interface with the `method` skill).
  `0013` — only list items declare gates. `0014` — stash and defer run the
  silent process scan. `0015` — process candidates route by altitude
  (project / seat / estate; amends 0012 and 0014; canonical design record is
  workspaces ADR 0003). `0016` — a tier ceiling caps escalation when quota is
  gone (amends 0006). `0017` — a pending handoff owns the thread's
  continuation: handoff docs are durable and self-cleaning, and close refreshes
  a pending one instead of proposing vault tasks that restate it (amends 0011).
  `0023` — orient dispatches native children of its own session: one launch
  model, collect-and-accept, a batch lands once (supersedes 0010; amends
  0003). `0024` — the operator's top tier sets every rollout's ceiling
  (amends 0016; superseded by 0029 before it was built). `0025` — master moves only by green
  PR, owner included. (0018–0022 are reserved: they are on the protocol 4
  branch.) `0026` — finished work closes itself (amends 0011). `0027` — orient is the one shaping
  verb (amends 0003, 0009, 0010 and 0026; retires `split` and `gather`).
  `0028` — agents land their own work (amends 0011). `0029` — escalation
  climbs the operator's ladder (supersedes 0024; amends 0006, 0007 and 0016).
  `0030` — a rollout is a queue that integrates at merge (one engine, no
  alias; amends 0009). `0031` — the primary checkout holds while a rollout
  runs (amends 0030). `0032` — rollouts keep a Run record and tune by Retro.
  `0033` — execute retries agent-fixable set-asides itself (amends 0004 and
  0030). `0034` — a gate never holds an unattended rollout (amends 0008;
  amended by 0075). `0035` — one human fix per refusal (amends 0033).
  `0036` — orient resolves its target before it reads, then reshuffles
  without asking (amends 0026 and 0027). `0037` — Reflections run on their
  own and tune for hands-off quality (amends 0032). `0038` — a Cap is a
  promise: a spend gate is one line, its split in sub-bullets, and an
  undelivered push falls back to ntfy (amends 0034; d3 superseded by 0075).
  `0039` — a code project's thread lives in its repo; one live THREAD.md per
  project; the placement check (amends 0017). `0040` — a rollout is parallel or
  serial: a three-way execution-fit test, and orient's child-agent batches
  retire (amends 0023). (0041–0074 are not yet listed here: read the
  directory.) `0075` — a rollout waits instead of stopping, and never
  notifies: the Begin wait, no push of any kind, the Companion's lead the only
  signal, every chain in its Chain copies, and `moving` watching waiting Legs
  (supersedes 0038 d3, 0048's launchd fallback and 0066's notices; amends
  0034, 0048's *The Companion recovers first* and 0067).
- `docs/wave-THREAD-archive.md` — wave's full build history, verbatim.
- `docs/build-plan.md` — the approved 2026-07-14 build plan, historical.

## Upgrading to 5.0.0

5.0.0 breaks anyone running rollouts:

- **Orient's batches retire for the three-way execution-fit test (ADR 0040).**
  Parallel-shaped work rolls out as a parallel rollout, serial-shaped work an
  agent can still finish unattended as a serial rollout that runs as Legs, and
  work that needs Lachy present or waits on a date as scoped sessions. Orient
  spawns no child agents (orient § 8): under Autonomous or Mixed steering it
  schedules serial-shaped work as `shape: serial` rollout notes (orient § 7)
  and makes no execute handoff for them (orient § 9), so start each note's
  Leg 1 by hand. `/thread:orient <target> --debrief` now only prints a
  retirement line and stops (orient § 10): drop `--debrief` from any saved
  prompt or macro. `dispatched:` stamps already in task notes are inert
  history.
- **Every parallel rollout runs from its rollout clone (#188, ADR 0042).**
  Schedule § 0 resolves every repo to `<toplevel>-rollout`, a second full
  clone beside its toplevel, and makes it on the first rollout after Lachy's
  yes (`self-rollout-check.sh --ensure`), so peer sessions committing in the
  in-place checkout never trip a rollout's windows. The lead launches in the
  clone (execute § 2.8), merge-task fast-forwards the in-place checkout after
  each merge, and a clone's THREAD.md copy is never a thread. A rollout
  scheduled before then keeps its root; `--regenerate` re-roots it.
- **The engine refuses a call without `args.verifySlot` (estate ADR 0009 d4).**
  The lead copies it verbatim from the `verifySlot` object (`script` and
  `slots`) that `verify-timeout` prints at each loop entry (execute § 3), so
  every agent's verifier waits for a machine-wide verify slot. A Workflow call
  launched before 5.0.0 carries no `verifySlot`: resuming it on the 5.0.0
  engine is an *Args refusal*, and the task takes a fresh call instead
  (execute's *Can no longer resume*). A running lead keeps the engine it
  loaded, so restart it after the plugin update. `verify_slots` (built-in 2)
  is machine-wide: set it under `[defaults]` only (a `[repo."owner/name"]`
  table that sets it is refused); it is never stamped, and execute's
  `verify-timeout` reads it, validating the whole file, at each loop entry. So
  install first: write a new key only once the installed plugin knows it,
  because a refused file now halts every rollout on the machine at its next
  entry, stamped or not. Stamping a key on the rollout note does not clear
  that halt; only fixing the file at the line its stderr names does.

## Upgrading to 4.0.0

4.0.0 renames one verb and changes one record:

- **The scoring verb is `/thread:reflect` (ADR 0037).** It was renamed in
  4.0.0 with no alias, so a saved prompt, macro or task resume prompt that
  calls the previous name gets an unknown-skill error: point it at
  `/thread:reflect`. Completion logs written before 4.0.0 offer the previous
  name; read them as `/thread:reflect`.
- **Tuning records are schema v2.** `tunings.jsonl` lines written by 4.0.0
  carry the new fields; older lines still read.

## Upgrading to 3.0.0

3.0.0 breaks anyone running rollouts:

- **A rollout is a queue (ADR 0030).** Execute runs only
  `protocol_version: 5` rollout notes and refuses older ones. An older
  rollout is no longer migrated: stamp its note `status: dropped`, which
  frees its open tasks for `/thread:schedule <project>`, and settle each task
  it had started by hand (`done` once its PR has landed, `open` otherwise).
- **Escalation no longer climbs to Fable by default (ADR 0029).** It climbs
  the operator's ladder, `~/.config/thread/ladder.toml`. With no file,
  the built-in ladder has two Opus rungs, so a machine without the file never
  leaves Opus. To keep a Fable step, name it as a rung in that file. The
  rollout's `max_tier:` key is retired: execute ignores it with a warning. If
  an operator instruction (an AGENTS.md "model tier" section, say) tells
  schedule to stamp `max_tier:`, drop that line and set the ceiling as the
  ladder's top rung instead.
- **Rollout defaults are the operator's (ADR 0032).** `parallel_ceiling`,
  `max_iterations`, `max_review_rounds` and `max_plan_rounds` come from
  `~/.config/thread/rollouts.toml` (built-ins when it sets none), and
  `/thread:reflect` proposes changes to that file from a run's record. Schedule
  stamps the values it resolves into each rollout note's frontmatter, and
  execute reads the note first, so an edit to the file reaches the next
  scheduled (or `--regenerate`d) rollout, not one already written. A task's
  own frontmatter still overrides `max_iterations`, `max_review_rounds` and
  `max_plan_rounds`.
- **Schedule picks the rollout root (#108).** When the Project root is the
  live directory-source plugin checkout, schedule uses the separate
  `<repoPath>-rollout` clone, or refuses with the fix.

## Install

**Stable channel** (loads every session):

```sh
claude plugin marketplace add https://github.com/lachyts/thread-skill
claude plugin install thread@thread
```

**Dev / heavy iteration** — load the working tree directly, no reinstall loop:

```sh
claude --plugin-dir ~/repos/tools/thread-skill
```

A release bumps `plugin.json` and `marketplace.json` together (BOTH, always). `master` is protected
(ADR 0025): the bump, like every other change, lands through a pull request with a green `make test`
check, and nobody pushes to `master` directly, the owner included. **Tag after the merge, on master's
merged commit**: `git fetch origin && git switch --detach origin/master`, then `claude plugin tag --push`
(detached, so it works even while local `master` holds unpushed commits). Tagging the branch before a
squash merge tags a commit that never reaches master.

## Tests

```sh
make test            # = bash tests/run.sh — the full suite, and the self-rollout's completion verifier
make test-fast       # = bash tests/run.sh --fast — the fast tier
THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast  # the self-rollout's verifier: the Mac reach, the Slow tier left out
bash tests/run.sh --shard K/N    # shard K of the full suite split N ways (CI's full-suite.yml on master)
bash tests/run.sh --shard-plan N # the dry run: prints every test file's shard, runs nothing
bash tests/run.sh --fast --shard K/N    # shard K of the fast tier's selection split N ways
bash tests/run.sh --fast --shard-plan N # its dry run: prints the selection's split, runs nothing
make evals           # behaviour evals: real model calls, a human step, never part of make test
```

**The fast tier** (ADR 0073 d1). `make test-fast` runs the always-run checks, then only the test files the diff
from `THREAD_VERIFY_BASE` (ADR 0062's verify base; else `origin/HEAD`) reaches. The reach is declared in
`tests/fast-tier.map`, and `tests/lib/fast-tier.py`'s header holds its rules: a script reaches the tests that name
it and, one carrier deep, the tests of every script that names it, and the walkers (tests that read the whole tree)
run on every diff. Only tracked files outside `docs/` carry a name, so a scratch script or a docs spike reaches
nothing. A skill's `SKILL.md` (a `READERS` name) selects the tests its map lines declare as its readers, never every
test that names the word, and check (k) keeps those lines true. A changed path the map cannot place, or one that
reaches a path marked FULL, runs the full suite. An untracked path no map line places is left out, named in a note
(CI never sees it; `--paths` leaves none out; the header's Changed paths). The five hubs (`reconcile-rollout.py`,
`lead-integrate.py`, `run_record.py`, `verify-slot.py`, `rollout-settings.py`), which most suites name, sit on HUB
lines instead of FULL: a diff that reaches one runs the suites listed on its line and the reach ends there, and
check (i) keeps each list holding every suite that names the hub (a tests/lib helper's included). The reach also
ends one carrier deep: a suite, or a path marked FULL, two scripts away from the changed one neither runs nor turns
the result FULL. So a suite that drives a hub only through another script, or a script only through two others,
runs at completion and on master rather than at the merge, ADR 0073 d1's accepted risk (the selector header's rule
(3)). Every run, `make test` included, checks
the map first (`fast-tier.py check`) and names what is missing: a script under `skills/*/scripts/` or `hooks/`
that no test names (`skills/**` and `hooks/**` already place it, so a test that names it is all it needs; a map
line only when it should be FULL or no test names it), a `tests/fixtures/<d>/` without its `tests/fixtures/<d>/**`
consumers line, or a test that lists a directory but sits on neither the walkers' `** ALSO` line nor OWN-LISTINGS.
The map is itself FULL, so a diff that edits it runs the full suite: edit it only when the check names a missing
line. `bash tests/run.sh --only <test file>...` runs named files in the same hermetic harness. In CI (ADR 0073
d3), a PR's one required check (`make test (ubuntu-latest)`, ADR 0025; macOS left it by ADR 0084 d3 and runs in
master's shards) is a roll-up over three `fast tier (shard K/3)` jobs (p54-12): each runs
`bash tests/run.sh --fast --shard K/3` against the PR's base, shard K of the fast tier's selection, and the roll-up
passes only when all three did. Every push to master runs the full suite as 4 shards per OS
(`.github/workflows/full-suite.yml`: `bash tests/run.sh --shard K/N`, split by `tests/lib/shard.py`, every test file
in exactly one shard; `--shard-plan N` is the dry run). Those runs coalesce in one concurrency group, and the last job
fast-forwards `refs/thread/green` (the Green tip, ADR 0084) to the run's commit once every shard has passed. A test
that holds a FOREIGN name (`THREAD.md`, `CONTEXT.md` and the other root prose) only as a fixture repo's file sits on
a `FOREIGN-ONLY` line, so a change to the real file does not select it; the over-selection still left (message
strings, broad walkers, rule (1)'s namers) is measured in `thread-skill-followup-fast-tier-over-selection`. The
**Slow tier** (ADR 0084 d3), the suites on the map's `SLOW` lines, is left out of the PR check: each shard's
`bash tests/run.sh --fast --shard K/3` step sets `THREAD_SKIP_SLOW=1`, which drops every SLOW suite the diff does
not edit itself, a full-suite fallback included. The Mac's verify leaves them out too: `CLAUDE.md`'s `Verifier:` is
`THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast` (ADR 0084's Decided for you 1), while `make test`, the
completion verifier, and master's shards still run them. Check (j) holds the SLOW lines to `tests/ci-seconds.tsv`, each suite's macOS CI
median: a suite joins at 180 s and leaves only under 150 s, unless a `RETURNED` line returned it to the Fast tier:
a SLOW suite red on master twice in four weeks for breaks the PR checks left out (ADR 0084 Decided for you 2), which
the weekly Reflection files.

**The Mac reach** (ADR 0088). The Mac's verify (both Checkpoints and the lead's Integration) runs less than the PR
check: the `Verifier:`'s `THREAD_MAC_REACH=1` makes `--fast` select with `fast-tier.py select --mac`. A diff that
reaches a hub runs the hub's `SMOKE` line (`<hub> SMOKE <test>...`, a few suites from its HUB lists, none SLOW; check
(l) asks one of every hub) instead of its HUB list; the walkers run only when the diff adds or deletes a file (they
read file contents too, so a content-only diff leaves their check to the PR check: ADR 0088 d3's trade-off); and a
selection predicted over 240 s (the suite audit's fit, `55 + 0.274 × shell s + 0.086 × node s`, over
`tests/shard-weights.tsv`) runs the **direct tier** instead: each changed path's own reach, no carrier pushed, the
walkers still on adds. FULL stays FULL. The PR check, master's shards and `make test` keep the full reach, so a break
only the wider reach catches is found one CI round later. Modes fast, full and only print one
`== selection: <mac|direct|wide|full|only>, <K> test files, predicted <S>s[, hubs ...]` line, which the verify records
on its `suite-ended` line; the weekly Reflection counts escapes (a PR check red on a sha whose Mac verify was green)
and files a task to widen a hub's SMOKE list once two shas in a week point at it (`reflect.py smoke-widen`), and
counts the walkers' escapes on their own (`walkers`, what d3 costs).
`python3 tests/lib/fast-tier.py replay --count 70` replays the selector over master's last 70 commits.

`tests/run.sh` runs everything hermetically (temp `HOME` and global git config, a temp verify-slot
pool, no bytecode, and a final check that the run wrote nothing into the tree). It runs at most two thirds
of the cores' worth of background suites at once, shared with the other runs that hold a slot in the Mac's verify-slot
pool (at least 2; on 12 cores 8 alone, 4 beside one other run), in one pool of slots shell suites and node files
share, longest first by measured seconds; `THREAD_TEST_JOBS=<n> make test` sets the cap (CI pins 4). A hung suite fails in minutes,
not at CI's job limit: each shell suite runs under a liveness bound (12x its measured seconds in
`tests/shard-weights.tsv`, at least 300 s, 1200 s for an unmeasured suite; `THREAD_SUITE_BOUND=<s>` sets one for
every suite), counted in the suite's awake seconds so a Mac asleep through the run never trips it, past which its
process group is killed and it reports `FAILED` with a `timed out` line, and node bounds each test file at 1200 s. What
it runs:

- **Syntax** — `bash -n` on every shell script, `ast.parse` on every Python script, and a real parse
  of every `*.workflow.js` (`tests/lib/check-workflow-parse.sh`: the body wrapped the way the Workflow
  runtime wraps it; `node --check` silently passes broken ESM on Node 23, so it is not used).
- **Engine** — `skills/execute/tests/`: `prompt-invariants.test.mjs` guards the **resume-cache
  invariant** (optional engine features must render byte-identical Workflow `agent()` prompts when
  unset, or in-flight rollouts can't resume); `reconcile-rollout.test.sh`, `reconcile-rollout-queue.test.sh`
  (the queue verbs), `reconcile-rollout-runs.test.sh` (accumulated feedback runs), `reconcile-rollout-lead.test.sh`
  (`hand-back`, `log-integration`), `reconcile-rollout-descope.test.sh` (the automatic-descope verb and its recorded
  refusal) and `reconcile-rollout-human-fix.test.sh` (`inputs`' one Human fix per refusal, the recorded answer,
  `record-answer` and `hand-back --answer`, ADR 0035); `rollout-stop-driver.test.sh`; `tests/vault-note-overlap.test.sh` (the
  Note overlap hook on a fixture vault and real-shaped transcripts: identity, the writer record, liveness, the warning,
  the Run-record line, the XDG rule, the debug log, the sweep, robustness and the time limit) and
  `tests/contracts/note-overlap-opener.test.mjs` (every task-agent prompt opens with its task link and then its rollout
  link inside the hook's opener window); `tests/lead-integrate.test.sh` (the lead's
  Integration against a fake `gh` and real repos) and `tests/contracts/execute-queue.test.mjs` (the queue loop's prose);
  `merge-task.sh --self-test-classify` / `--self-test-base`, and `tests/merge-task-base.test.sh` /
  `tests/merge-task-integrated.test.sh` (one integrated PR per call, against a fake `gh` and a real bare repo).
- **Contracts** — `tests/contracts/*.test.mjs`: manifests agree, skill names and description budgets,
  `${CLAUDE_PLUGIN_ROOT}` references resolve, hooks target real files, no SKILL.md body holds a
  positional `$N` (Claude Code substitutes skill arguments into them; logic that needs one lives in a
  script), the next-action set-down write and orient's slot read (`next-action.test.mjs`), orient's
  target resolution before it reads and its one learned `repos:` write (`orient-target.test.mjs`),
  orient's declared check, its gate and digest-bound advance (`orient-declared-check.test.mjs`),
  orient's Priorities card, asked once when a project note has none and read by every later ask
  (`orient-priorities-card.test.mjs`, Chorus ADR 0110 d5), orient's ideas garden, tended in a helper, its live ideas
  offered on a Board and his picks recorded (`orient-garden.test.mjs`, ADR 0087),
  the Backlog orient's one file, its pointers, its start, its questions and its write-back (`orient-backlog.test.mjs`,
  ADR 0071), orient's launch-model history (`orient-launch-model.test.mjs`), the three-way execution-fit test and
  orient's retired batches (`execution-fit-shapes.test.mjs`, ADR 0040), and
  `thread:handoff` as the handoff doc's one writer plus `next`'s compact recommendation
  (`handoff-one-writer.test.mjs`), `next`'s archive-this-session move and its session/thread wording in the line and the menu
  (`next-archive-session.test.mjs`), `next` deciding a clear move in one line and settling or carrying an
  open confirm (`next-decides-housekeeping.test.mjs`), `next` and close never closing a hand Session past points decided
  for him that he has not seen, and keeping a draft of his own words in it
  (`next-close-decided-for-him.test.mjs`, ADR 0091), handoff ending by running `next` once for this session, skipped
  on a dispatch (`handoff-ends-with-next.test.mjs`), the model a handoff names, its three places and a Rollout launch's
  none (`handoff-names-its-model.test.mjs`), a handoff that opens in a grill, its doc's brief and its prompt, beside an
  unchanged plain one (`handoff-opens-in-a-grill.test.mjs`), and the queue as the only rollout
  (`queue-only.test.mjs`: retired names and files stay gone, and every surviving mention is a listed
  refusal, migration strip or history line).
- **Reflection** — `tests/reflect-score.test.mjs` (`score.py` on synthetic records: running time and its
  exclusions, the Hands-off rate and its acts, Throughput's bound, the Slot-bound and lane-bound fixtures, each
  proposal's direction, cause and weighing, the baseline (a v1 line included), load),
  `tests/reflect-escapes.test.mjs` (`escapes.py` through `score.py` against throwaway repos and vaults: `fixes:` in
  every form, reverts, later review findings of landed work bounded by blame, and the unread, unresolved and
  partial readings), `tests/reflect-tune.test.mjs` (`tune.py` edits only the picked keys, records one line, and
  writes nothing on a refusal or a failed write), `tests/reflect-close-score.test.mjs` (`close-score.py` end to end:
  one close line per rollout, the re-run, nothing ran, failures, step timeouts and the overall deadline, signals and
  the GIT_* scrub), `tests/reflect-weekly.test.mjs` with `-watch`, `-decide` and `-verify` beside it, one suite in four
  files sharing `tests/lib/reflect-weekly-fixtures.mjs` (`reflect.py`'s weekly reading against throwaway records,
  vaults and repos: the span and its friction, close lines and the Escapes sweep, one line per Watch and per Tuning,
  the bug and decision tasks never written over, Lachy's recorded no, the close and the rung),
  `tests/reflect-due.test.mjs` (`reflect-due.py` on fixture records: due from Thursday 00:00 and not the Wednesday
  before, after a Friday, Thursday or Wednesday close, three quiet Reflections to the fortnightly cadence and a non-quiet
  one back, and the cadence `close` writes), `tests/reflect-ledger.test.mjs` and `-audit` (the Time-lost ledger:
  fixture records summed by class and cause, the waits on Lachy as stalls, the trend from persisted rows, the baseline,
  the ledger's Watch counted in readings, the load hold, the Monthly audit's month rule and window, its gaps in the
  decision task and never against `quiet`), `tests/reflect-attention.test.mjs` and `-watch` (the attention ledger:
  fixture transcripts read once per question with each outcome and the hours held, `tally`, the owners file's refusals
  and its `unknown` remainder, Review trails keyed by landing, branch or path run with their rounds and docs-only
  diffs, waits to start, both circling rules with a reading's own Sessions left out, and their Watches counted in
  readings through decide, close and the cadence),
  `tests/reflect-grades.test.mjs` (`grades.py` on fixture grade lines, records and notes: each grade's episode to the
  next grade or the close, dispatch by record or by link, foreseen sign-offs, every outcome and the hands-off rate's
  denominator, window against all, and Slot hours per size),
  `tests/contracts/reflect.test.mjs` (the verb's wiring, every close scoring its rollout, its
  SKILL's order and triggers, and the retired name staying gone) and `tests/contracts/escapes-fixes-key.test.mjs` (every
  writer of a fix of landed work adds `fixes:`, and the Reflection presents Quality).
- **Next-action script** — `tests/next-action.test.mjs`: `next-action.py`'s set-down, fill, now, read and
  captures against throwaway vaults — byte-level one-line edits, YAML-safe quoting, both tag forms, the
  shared dead-link rule, and refusals that write nothing.
- **Backlog orient script** — `tests/backlog-orient.test.mjs`: `backlog-orient.py` against a fixture vault — `sweep`
  equal to an oracle of the Pulse's line rules, the byte-exact park, reopen, obsolete, re-home and wait writes and
  their refusals, the record, and the trigger write-back's format, guards and fold, through every disposition.
- **Target resolver** — `tests/resolve-target.test.mjs`: `resolve-target.py` against a fixture vault of real
  names, aliases and `area:`/`repos:` shapes and a fake HOME with umbrella repos — each rung and outcome,
  the clear winner and the close call, a shared directory, `--learn`'s one-line append and every refusal
  that writes nothing.
- **Placement check** — `tests/thread-placement.test.mjs`: `thread-placement.py` against a fixture vault and a fake
  HOME of repos, linked worktrees, a submodule, a clone, origins and seat subfolders — each kind and its owners, the
  folder-to-note attribution (declared entry, exact name, repo name; never an ancestor or a fuzzy hit), one finding
  per thread identity, `home`, the scopes, parity with open's lookup, and read-only runs;
  `tests/contracts/thread-placement-wiring.test.mjs` pins its callers in open, close, handoff, orient and the docs.
- **Estate scan** — `tests/estate-scan.test.mjs`: `estate-scan.py` against fixture vaults, fixture repos and a fake
  ssh remote — done and parked projects, open tasks homed under every live project and the unhomed with their
  reasons, each dispatch blocker (self-rollout, GitHub origin, landing register, unpushed default branch, unfinished
  rollout, verifier), the verifier's section reading (a `## Verifier`, `### Tests` or `## Testing` heading, an
  `@AGENTS.md` import, a `Tests:` line) and a live rollout's `verifier:` (given only to the repo whose toplevel its
  Project root is, never to a parent repo), phase members by filename prefix, content already on origin, live
  rollouts' status with pending sign-offs, BatchMode, `--offline`, the group-killing timeout and absolute deadline
  (and SIGTERM), an unreadable Tasks note, the env scrub when its probe fails, read-only runs, byte-equal reruns,
  parity with `pushed-base.sh` on copies of the fixtures, and each project row's `ownSession` (ADR 0061: the `orient:`
  key wins, else a declared repo holding its own design record, `CONTEXT.md` and an ADR; an unreadable key named in
  `invalid`; plain reads, so a `--deadline 0` run gives the same rows).
- **Estate rank** — `tests/estate-rank.test.mjs`: `estate-rank.py` over the real scan of a fixture vault and
  hand-written grades files — every graded task's grade, shape and recommended answers, validation that lists every
  error and never guesses (a grader deadline already past dropped), the raise, the ranking key (a due-soon task above a
  higher-leverage undated one, crowned meaning `status: crowned` only, parked last), exact leverage, candidate runs
  with their Review load, shared roots and verbatim blockers, the decision rounds, `orient[]` (parked projects left
  out), dependency holds (each why, transitive holds, cycles), the Unpark offers and the snooze writer's round trip,
  its `--clear` and refusals and parity with the scan's standing, the `unpark` and `kill` writes (one save each, the
  snooze cleared with the status, an umbrella with a live sub-project refused, parity with the scan's parked set), a
  decision's `fork` passed through, each decision's Owner (his decisions asked, counted and charged; technical and
  priorities calls ruled into `decidedForYou`, a technical guess dropped, `gate`, an unknown owner, a fork and a
  credential named on a credential-gated task read as his) with its `goal` and `stakes` (required with an explicit
  `owner: yours`, reordered with the options), a credential gate naming only a declared test Login charged no sign-off
  (any other credential hit, no declaration or a refused file still charged, and the file read only when a note needs
  it), usage exits, byte-equal reruns and read-only runs;
  `tests/contracts/readiness-grade.test.mjs` pins `skills/_shared/readiness-grade.md` to the script's constants (the
  Owners included) and its `--clear`, its hold reasons, gated_inputs.py's gate kinds, the thread homes, the three kinds
  of fork, CONTEXT.md's terms and ADR 0041's ruling.
- **Estate dispatch** — `tests/estate-dispatch.test.mjs`: `estate-dispatch.py` over the real scan and rank of a
  fixture vault, with injected rollout summaries — `slices` (one file per home, never overwriting), `rounds` (the
  sign-offs asked only under no pause or the sign-off pause, their gates raw and as `approve-gates` signs them, the
  cut to the budget, held decisions skipped, AskUserQuestion payloads with short labels and unique texts, each
  option of his decisions described by its `stakes`), `plan`
  (decided, unheld members only, each with every dependency it needs scheduled and every why read against the final
  schedule, blockers, shared roots and parked runs waiting, batches that keep names that may meet apart, each live
  rollout's holds and the signed reinstate), `sessions` (written notes, the status allow-list
  behind the holds, orients last), the big projects (ADR 0061: `rounds` asks none of their decisions, sign-offs or
  Unpark offers and lists them in `ownSession[]`, with `warnings[]` for an unreadable `orient:` key; `plan` waits their
  runs `own session` and keeps their tasks out of `sessionLane[]`, and ranks `pick[]`, asked as `pickAsk`, two
  projects of one name numbered and linked by path; `sessions` holds their items until `--open` or `--typed` ticks
  them, unmatched words in `unmatched[]`, an opened one's repair asking its pending sign-offs, and a small project's
  orient line naming only its Orient tasks), `record` (the answer folded to one line into `## Decisions (asked ahead
  <date>)`, the fork's ruling, every refusal byte-identical; `record --owner` a call made for Lachy into
  `## Decided for you (<date>)`), `decided-for-you` (the ruled calls of the queued tasks, the owner split, read-only
  without `--write`, a task gone in flight refused while the rest are written) and `log` (one grade line per graded
  task under one pass, a rerun `exists`, a half-written pass completed, refusals that write nothing), usage exits,
  byte-equal reruns and read-only runs;
  `tests/contracts/orient-all.test.mjs` pins `skills/orient-all/SKILL.md` to the script, to schedule's answered
  questions and to status § 4's numbered actions.
- **Question gate** — `tests/contracts/question-gate.test.mjs`: `skills/_shared/asking.md` (the Owners, Decided for
  you, the Framing), its cite in every prose unit that names AskUserQuestion, ADR 0054 § Sites holding one row per ask
  unit (each anchor in exactly one unit, every ask that stands citing the gate, each `Owner` label its row's, every
  follow-up row owned by a task in § Follow-ups, the counts), the grill skills' pinned `args`, the readers of
  `## Decided for you`, the Framing of the script-built rounds, and no closing line that asks for his Note.
- **Declared check** — `tests/declared-check.test.mjs`: `declared-check.py` against a fixture vault and repos
  with a fixture check — undeclared, whole untruncated output and its digest, the advance on a matching digest
  and the hold on a changed one or a failed re-run, the group-killing time limit (and on a signal, even one that
  lands while the check starts), the stderr tail, the one-simple-command guard through both verbs (read with sh's
  quoting rules), the scrubbed git env, and every refusal.
- **Garden** — `tests/garden.test.mjs`: `garden.py find` against a temp vault and a temp helper marker — no garden,
  a folder note beside `ideas/ideas.md` (`ready`, and `no-helper` without the marker), a note in the folder that is
  not its folder note, the `AGENTS.md` opt-out (a bare `off`, an unknown value, frontmatter that will not parse, and
  none at all, which takes part), a missing note and a missing vault; and no idea note is read.
- **Default branch** — `tests/default-branch.test.{mjs,sh}`: `defaultBranch` keeps pre-fix bytes when
  unset, refuses unsafe names, and the resolver in `execute/SKILL.md` § 4 works against fixture remotes.
- **Release check** — `tests/release-check.test.sh`: the real `make release-check` recipe against a temp
  tree and a fake config dir: matching, stray, noise-only, differing, missing and mismatched caches; a tree
  sub-dir missing from the working copy, failed by the cache diff itself; symlinked dirs (identical, copied
  as a real dir, drifted through the link, and a cache-only file inside a copied one); dangling links; dir
  loops within and across skills/ and hooks/, and a link-only loop; a named pipe; a name holding `"`, `\`
  and `\c`; a CDPATH the caller exports; an unreadable cache dir; a non-empty evals/results/. Every run
  has a `diff` first on PATH that records a call, and the suite asserts release-check never made one.
- **Evals structure** — `tests/contracts/evals-structure.test.mjs` checks the `evals/` suite's shape for
  free and never runs it (case discovery, frontmatter keys and types, read-only tool grants, graders, and
  `make evals` kept out of `make test` and off the default goal). The suite itself is scored by
  `claude plugin eval` via `make evals`, a human step outside `make test`; its baseline is recorded in
  `docs/evals/`.

New suites join by filename: `tests/*.test.mjs`, `tests/contracts/*.test.mjs` and
`skills/execute/tests/*.test.mjs` run under node's test runner (`tests/lib/node-run.mjs`, one file per call);
`tests/*.test.sh` and `skills/execute/tests/*.test.sh` run beside them in the same pool, longest first by measured
seconds, output grouped per suite and node's block last. `skills/execute/diagnostics/` holds paid live
diagnostics (Workflow runtime + real agents) — parse-checked, never run by `make test`.

After a release, `make release-check` confirms both manifests agree and the version-keyed plugin
cache (what `${CLAUDE_PLUGIN_ROOT}` — the engine, scripts and hook — runs from on a marketplace install)
matches the tree. It also fails on cache files the tree doesn't track (`.DS_Store` and `__pycache__/` exempt), so run it
on the released commit, right after the plugin update. It refuses first while `evals/results/` holds
`make evals` output: record what you need in `docs/evals/`, then clear it before the plugin update,
since the `./` source would copy it into the cache. If a copy already reached the cache, the refusal
names the `evals/results` dir to delete there. A `make evals` run also leaves its kept sandboxes outside
the tree (each result's `tracePath`), which neither the refusal nor the cache sees: once the record has
read them, remove them by their literal paths, as the Makefile's evals note says. A directory-source install (or `--plugin-dir`) runs live from its
checkout instead, the **primary checkout**, which never moves while a rollout runs on it (ADR 0031).

## Coexistence with Orca

The rollout lane (autonomy) and **Orca** (https://www.onorca.dev/ — a GUI ADE
for supervised parallel agents) run in separate lanes: thread owns autonomous
batch rollouts; Orca owns supervised/exploratory work. They share repos and
the `.git/worktrees/` registry without colliding — Orca auto-discovers the
engine's worktrees as `external` and doubles as a **read-only window** onto a
running rollout. Rules of the road: observe, don't hand-edit mid-rollout
(repair with `/thread:repair`); the engine owns `audit-fix/*` branch names;
the 11am `daily-git-sweep` reaper only removes clean AND merged worktrees. If
you do hand-edit in Orca, commit on the existing `audit-fix/<alias>` branch,
push but never merge — the engine still merges.

## Lineage

The continuity verbs absorb three previously flat skills: `/thread`
(→ `thread:open`), `/close` (→ `thread:close`), and `/handoff`
(→ `thread:handoff`; originally from
[mattpocock/skills](https://github.com/mattpocock/skills), MIT — attribution
retained in the skill). The rollout verbs were the `wave` plugin (v1.0.0 →
v1.4.1, merged in at thread 2.0.0 with full git history; born from a
2026-06-02 end-to-end giflab rollout — 8 waves, 14 PRs).
