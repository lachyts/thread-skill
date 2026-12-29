---
name: status
description: 'Use to see the present situation of a rollout queue — a read-only situational report. Triggers on "rollout status of [[rollout]]", "where is [[rollout]] / this rollout", "what state is the rollout in", "what''s left on [[rollout]]", "is [[rollout]] done", or pointing at a rollout note and asking what''s happening. Reads the rollout note + every linked task note (merged, integrating, running, queued or set aside), cross-checks live GitHub PRs + git worktrees, flags drift, and recommends the next action. NEVER writes the vault or merges anything. Read-only sibling of /thread:repair. Scope: Obsidian + read-only gh/git.'
---

# /thread:status — the present situation of a rollout

`/thread:status [[rollout]]` answers one question: **where is this rollout's queue right now?** It reads the
rollout note and every task carrying `rollout: [[<slug>]]`, cross-checks them against live GitHub PR state +
git worktrees, flags any **drift**, and prints a single recommended next action.

It is **read-only**: it never stamps frontmatter, never merges, never starts or hands back a task. To *act* on
what it finds, that's `/thread:repair` (the conductor) or `/thread:execute` (the queue's lead). This skill is
the diagnosis; those are the treatment.

**Plugin root.** A command taken from text read as a file (a plugin file this skill sends you to, or this SKILL.md itself when a router or `sed` reads it instead of the Skill tool rendering it) runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## Scope

Reads `~/repos/obsidian/Work/Tasks/<slug>-rollout-<YYYY-MM-DD>.md` (older undated `<slug>-rollout` notes
still resolve, see step 1) + its linked task notes, and makes **read-only** `gh`/`git` calls against the
target repo (plus, for a RACE task, a plain read of its local verdict file, § 3). § 2's status read also
reads the operator's local ladder file (`~/.config/thread/ladder.toml`), and, for a rollout note with no
`parallel_ceiling:`, the operator's rollout settings (`~/.config/thread/rollouts.toml`), and the Away state file
(`~/.config/thread/away.json`, a read inside `reconcile-rollout.py status`, for § 4's Trickle line and the ETA's
width; never through `next`), with the leads' leases (`~/.config/thread/leases/*.json`, the same read, p28-4) and,
only when a lease would lapse, the Mac's kern.boottime and kern.waketime (a read-only `sysctl`). While the last starts
apply (Away to the Morning, or toward an expected return), the same read also reads the Run record's folded call
journals (every `<rollout>.jsonl` in its events dir) for the last starts' history (`skills/execute/away.md` § The last starts, p28-7: § 2's `lastStart` and `lastStarts`).
Status itself runs
`rollout-settings.py` for a task whose `max_review_rounds` is absent at both levels (§ 2), and
`lead-integrate.py inputs` resolves `auto_retries` the same way, inside its own read, for a set-aside task whose
notes lack it. Either read of the settings file runs land.sh's `--origin-slug` read, and so one local
`git remote get-url origin` in the Project root, when the file holds a repo table: no network. It also runs
execute's `step-boundary.py stands`, a read of the rollout note's `## Pause log` (§ 2's *Room stop*), and
`reconcile-rollout.py moving`, the Watchdog's reading (§ 2's *Moving*; § The Watchdog's reading), which runs `next`'s
dry run in-process and writes nothing. It also runs `primary-refresh.py stuck` for § 4's Primary refresh line, a read of `${XDG_STATE_HOME:-~/.local/state}/thread/primary-refresh.json` that writes nothing. That read also opens primary-green.json beside it, a checkout waiting on the Green tip. It also runs `land-carrier.py stuck` for § 4's Landings line, a read of `${XDG_STATE_HOME:-~/.local/state}/thread/landings.json` that writes nothing. It also runs `reconcile-rollout.py prove` with `--dry-run --no-gh` for § 4's Carried line, a read that writes nothing and calls no gh (ADR 0078 d1). On a
`shape: serial` note its one read is `leg.py status` (§ 5): the note's `## Leg log`, its Queue and its task notes,
read with no lock, no network and no `gh` or `git` call. § 1's `engine-snapshot.py resolve` reads the note's stamps and makes read-only git calls (rev-parse, status, rev-list) in its Engine snapshot and the Primary checkout (ADR 0043). Writes nothing. Obsidian + GitHub read access only.

## Invocation forms

```
/thread:status [[giflab-rollout]]            # full situational report (live cross-check, the default)
status of [[giflab-rollout]]               # natural language — same thing
/thread:status [[giflab-rollout]] --offline  # vault-only: skip the gh/git cross-check (instant)
```

## Skill flow

### 1. Resolve the rollout note

Resolve `[[<slug>]]` → `~/repos/obsidian/Work/Tasks/<slug>.md`, else `Work/Tasks/Archive/Rollouts/<slug>.md`: a
rollout whose completion ceremony already ran (a serial chain's Complete moves its note there itself). The path it
resolves is `<rollout-note>` in every read below. If several dated/ordinal notes match an ambiguous name (e.g.
"today's giflab rollout"), **list the matches and ask which**: don't assume (Owner *yours*: which rollout he means, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`). Read the body's `Project root: \`<repoPath>\`` line: it's the repo for the live checks (a serial
note has none: § 5).

**Engine snapshot first (ADR 0043).** Whichever session runs it, status takes its scripts and prose from the rollout's own engine root (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/engine-snapshot.md`). This text's prose id: `$Id$` (git `ident`, engine-snapshot.md): pass its hex as `--prose-id`; when it shows no hex, pass none. Before any other read, run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <rollout-note> --verb status --prose-id <id>`.
Its `root` is the engine root for every command below, and the hand-over is execute § 1.5's: when `prose.identical` is true keep following this text with `<root>` in place of the rendered root, else read `<root>/skills/status/SKILL.md` as a file and follow it from § 1 (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`). Status never moves anything: its `move` field is only reported. Exit 3 (the snapshot is gone, moved or edited) → report `ENGINE SNAPSHOT UNUSABLE: <why>` (its stderr line) in the headline and go on from the session root. Exit 2 (a usage error, such as a `--prose-id` given no value, or no note at that path), or any other exit but 0 and 3, prints no `root`: report `ENGINE SNAPSHOT RESOLVE FAILED: <its stderr line>` and stop, with nothing read from the rendered root. A reverse-lineage rollout's reads run from that rollout's own `resolve` root.

**Lineage first, then the version.** A supersede carries a rollout's unlanded tasks to its successor, and until
the migration retired (p58-10) it carried a legacy rollout's too, so a note below `protocol_version: 5` can still be
one a successor's `supersedes:` names: status reads the lineage before the version, and a lineage match decides the
recommendation (§ 4, actions 1 and 2) before any version check can. Under a `superseded_by:` or a reverse-lineage
match the report is the headline and § 2's `progress` line, whatever the version, and no queue: the successor holds
the unlanded tasks.

**Lineage.** Read `supersedes:` and `superseded_by:` from the rollout frontmatter. A `superseded_by:` means a
supersede carried this rollout's unlanded tasks to the successor: headline it and point at the successor's
status. A `supersedes:` goes in the headline.

**Reverse lineage.** With no `superseded_by:` here, look for a rollout whose `supersedes:` names this one, read
as `unfinished-rollout.py` reads the link (case-insensitive, an aliased `[[<slug>|…]]` included):
`grep -rliE '^supersedes: *"?\[\[<slug>([|][^]]*)?\]\]' ~/repos/obsidian/Work/Tasks/ --include='*.md'`. A
match `[[N]]` means a supersede carried this rollout's unlanded tasks to N and died before schedule step 7.5
closed this note out, so this rollout must never be reinstated or resumed: its tasks are N's. Read N's
`incomplete` from `reconcile-rollout.py status --rollout <N's path>` (the same pure read as § 2):

- non-null → N never ran: headline `superseded by [[N]], supersede interrupted`. Schedule's § 0 pairs the two
  as `interrupted`, and `/thread:schedule <project> --regenerate` finishes it. When this note is not at
  `protocol_version: 5`, that run refuses instead, and its line names the remedy (`status: dropped`). On an
  approved queue (this note carries `on_merge: regenerate` beside a rollout `hold_until`,
  `_shared/vault-grammar.md` § Approved queue) it is
  the chain's I8 window instead: `/thread:execute [[<this>]]` regenerates again (execute § 2 lets it go on), and
  its schedule run finishes the pair as `interrupted`.
- null → N has run: headline `superseded by [[N]], close-out interrupted`. This note, still open, is why
  schedule refuses the repo (`<this> is named by the supersedes: of <N>, which has since run`), and
  `/thread:repair [[<this>]]` finishes step 7.5's close-out on Lachy's confirmation. That holds for a legacy
  note too: the version's `status: dropped` would skip this close-out.

**Protocol version.** With no lineage match, read it from the note (the status JSON does not carry it):
`grep -m1 '^protocol_version:' <rollout-note>`, the path resolved above (`Work/Tasks/<slug>.md`, or its
`Archive/Rollouts/` copy: every completed serial chain is read there).

- `protocol_version: 5` → § 2.
- Absent, `2` or `3` → the rollout predates the queue (ADR 0030) and is no longer migrated. Report it with
  execute § 2's remedy: stamp the note `status: dropped`, which frees its open tasks for
  `/thread:schedule <project>`, and settle each task it started by hand. Render no queue.
- Any other value → report "unsupported protocol version <N>; the queue reads protocol_version: 5", render no
  queue, and recommend nothing runnable.

**Shape.** Then read `shape:` from the note as the version is read (`grep -m1 '^shape:' <rollout-note>`, the
same resolved path; no key reads as parallel). `shape: serial` → § 5 instead of §§ 2–4: a
serial rollout is a chain of Legs, not a queue, so the status JSON, the live cross-check and the queue report do not
apply to it. Any other value is parallel: § 2.

**Incomplete.** After § 2, read the JSON's `incomplete`: non-null means the rollout must not run as written
(`next` refuses it), so headline it with its reason and the remedy, `/thread:schedule <project> --regenerate`. On
a `shape: serial` note (read from the note, as the protocol version is) the remedy is instead `status: dropped`,
then `/thread:schedule --tasks <its tasks>`: a serial run supersedes nothing, so `--regenerate` never ends its stamp
(schedule § Serial path).

**Start stamp.** Read the rollout frontmatter's first top-level `start:` line straight from the note, as
Lineage reads `supersedes:`, by `_shared/vault-grammar.md` § Rollout start stamp (its scalar lower-cased, quotes
and an inline ` # comment` dropped): `unattended` is the stamp (*Start when ready*), any other value or none is
no stamp. Only § 4's action 13 reads it.

### 2. Gather the vault state (deterministic)

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py status --rollout <rollout-note>
```

A pure read, no network (a note with no `parallel_ceiling:` resolves its ceiling through
`rollout-settings.py`, whose only git call is a local `git remote get-url origin`): **every** task carrying `rollout: [[<slug>]]` (glob-by-backlink, so read-only tasks
are included), sorted by schedule order (each task's first wikilink on a list-item or table-row line of the
rollout body, i.e. the `## Queue` table; unlisted tasks after). Status reads these keys and no others:

- top level: `paused` (the pause stamp; null when not paused), `pause_requested` (a soft pause is draining:
  execute → *Pausing + reinstating a rollout*), `pausedFor` (`sign-off` under execute § 4.5 step 5's sign-off
  pause, ADR 0034: the run finished everything else and only gates wait on Lachy; `catch-up` under an Engine catch-up's
  drain or move, execute § 4.5 *Engine catch-up*, the engine's own pause; `hand-over` under a Lead hand-over's drain or
  its wait for a fresh lead, execute § 4.5 *Lead hand-over*, the engine's own pause too; `quiet` under a Stage quiet's
  drain or drained pause, p69-4, the Stage's own pause, never his; null otherwise), `incomplete` (§ 1), `counts` (`setAsideAtIntegration`
  included), `progress`, `timeline` and `ladder`, plus `gitEnvHold` (the unacked git-env trips, each
  `{slug, kind, line, scope}`, `scope` `rollout` for a bare checkout, else `lane`; § 3's Git-env trip flag), `laneLog`
  (the unacked Lane holds, each `{slug, cause, stamp, line}`, execute § 4.5 *Lane hold*; § 3's Lane hold flag), `mainRed`
  (`{slug, why, stamp}` per RACE whose revert did not land and that no `RACE decided:` line lifts; § 3's Main red), `holdUntil` (the rollout's own PR hold, its `hold_until:`
  as parsed, `{pr, url, error}`, null when it has none: `_shared/vault-grammar.md` § Hold until; § 3's Hold
  until flag), `onMerge` (an approved queue's `on_merge:` as read, `{value, error}`, null on a note with no rollout
  hold or none: `_shared/vault-grammar.md` § Approved queue; § 3's Hold until flag), `chainStart` (`{prior, pr}`
  when this note is a chain's new note whose start was never stamped, else null; § 3's **Approved queue,
  unstamped:** flag), `speedHolds` (the Speed fix holds the note records, `[]` when none: one `{release, phase, by,
  held, standing, ended, released, missing, outOfReach, lettingGo, moved}` per hold, `_shared/vault-grammar.md`
  § Speed fix hold; § 4's Speed fix line), `trickle` (the Mac-wide cap, § 4's Trickle line; below), `lastStarts` (the last starts as `next`
  reads them, `{morning, kinds}`: `morning` M, the Morning or the expected return they look toward, ISO 8601 at the
  local offset, or null when they do not apply, and `kinds` each kind the rows' checks read, `{usualMinutes, history}`;
  `skills/execute/away.md` § The last starts; § 4's Trickle line and the Queued row), `ceilingError` (why `ceiling` is null: an invalid
  `parallel_ceiling`, or an absent one `rollout-settings.py` could not resolve; null otherwise) and
  `ceilingCause` (what that error needs: `stamp`, `file`, `root` or `resolver`; null otherwise), both for § 3's
  Ceiling unresolved flag;
- per task: `slug`, `status`, `queueState`, `setAsideAt`, `pr`, `solo`, `started`, `merged`, `integrating`,
  `waitingOn`, `blockerSummary`, `rung` and `rungDrift`. Each also carries `holdUntil`: the task's own PR hold,
  the same shape as the rollout's, or null, reported whatever the task's state. A set-aside task whose note holds a `## Needs you`
  question (a gate included) also carries `needsHuman`: that question, normalised; the key is absent otherwise.
  Each also carries `lastStart` (p28-7): on a `queued` row with no `waitingOn`, the `last start: …` reason `next`
  would hold its start on (its kind's usual length, or with no history the fallback, two hours toward the Morning and
  30 minutes toward an expected return off the Morning's hour, would run it past M), else null. It is null on every row
  while the rollout is paused, a pause is requested, `mainRed` stands or a `gitEnvHold` of scope `rollout` stands
  (those hold every row themselves), and while the last starts do not apply. It reads the row once a Slot frees: a
  row whose ceiling or Away cap is also full, or one the Heat hold holds (a hot Mac's `slotLimit` is 0), still shows
  it, though `next` names `ceiling:`, `away cap:` or `heat:`
  first. An older engine's output has no `lastStart` or `lastStarts` key: the row then reads as a plain queued row.
  Each also carries `weight` (p53-3): on a `queued` row, the task's Weight, `{mem_gb, cores, source, history}`, the
  two numbers from its project and kind's measured peaks once 3 tasks have one, else the repo's `weight_mem_gb` and
  `weight_cores` in rollouts.toml, else the built-in 3 GB and 2 cores; `source` names where each part came from
  (`{mem_gb, cores}`, each `measured`, `file:repo` or `built-in`) and `history` how many tasks were measured
  (`skills/execute/away.md` § Capacity, *A task's Weight*). It is null on every other row, and shown on a paused or
  held rollout too: it is information, never a hold. An older engine's output has no `weight` key.
  A task set aside at Integration whose latest run opens a named marker also carries `integrationBlock`:
  `conflict` (an **Integration conflict**, `integration: conflict unresolved in …`, its resolution brief beneath)
  or `red` (a verifier red at Integration, `integration: verifier red: …`); the key is absent otherwise. An
  `integrating` task whose Run record's last lane line for it is `lane-freed release=origin` (its lead yielded the
  origin lane to another project's Integration on the same origin, ADR 0064) also carries `originWait`: `{origin,
  since}`; the key is absent otherwise, and with an unreadable record. An unlanded task (one of the carried states:
  queued, running, awaiting Integration, integrating or set aside) whose note carries `fell_back:` (p46-3, ADR 0079 d7:
  a call of it read an allowance refusal and ran Fable's dispatches on Opus) carries `fellBack`, that stamp; the key is
  absent otherwise. Its line adds `fell back to Opus <stamp>`: information, never a hold or a needs-you item.

Each task's `queueState` is one of the six in the count (`merged`, `running`, `integrating`,
`awaiting-integration`, `queued`, `set-aside`) or one of two outside it: `folded` (an affine tombstone) and
`other` (dropped, parked). **Integrating is a durable stamp**: execute's lead writes `integrating:` on a
`review` note with a `pr:` when its Integration begins, so a separate status session reads it too; a `review`
+ `pr:` note without it awaits Integration. A carried fix (`review` with a valued `merged:`: landed, awaiting proof,
ADR 0078 d1) reads `merged`: its PR merged, so it never awaits Integration. A set-aside task's `setAsideAt` is `integration` (its latest
`## Blocker diagnosis` run starts `integration:`), `gate` (gate-pending) or `run`. `waitingOn` lists a queued
task's unmet dependencies, else its Speed fix hold's catch-up wait (`catch-up wait: …`, p54-19: its phase's release
landed, and the rollout's Engine snapshot lacks it and one of the phase's engine fixes); `blockerSummary` is the latest run of the feedback section matching the note's
status.

**Rungs (ADR 0029).** `ladder` is `{source, rungs, error}`: the operator's ladder as the status read found it,
`source` the file's path or `built-in`, `rungs` its rung names bottom first. A refused file gives `rungs: []`,
`source` the path it read and `error` the reason (`<path>:<line>: <reason>`), and status still exits 0. Each
task's `rung` is its `rung:` stamp (null when it has none). Its `rungDrift` is that stamp when a readable ladder
lacks it and the task is unlanded (`queueState` queued, running, awaiting-integration, integrating or
set-aside), else empty: a merged, folded or other task keeps the rung it reached as a record, so a ladder edit
since is no drift, and under a refused file no task drifts.

`timeline` is the progress/ETA block, computed from the per-task `started:` / `merged:` stamps: per-task
`{ slug, started, merged, durationMinutes }` sorted by start, plus `elapsedLabel`, `avgTaskMinutes`,
`remainingLabel` (always a `~… (rough)` figure: the mean task duration × the chunks of running + queued tasks at
the rollout's limit: its ceiling, or the Trickle's (the Away cap's) room left on this Mac, at least 1: `etaWidth`,
`etaBy` `ceiling`, `trickle` or `away cap`, or `memory` or `cores` when a Capacity budget's Weight binds it, p53-4) and `complete`. The stamps are durable frontmatter, so it renders **without any workflow run
being alive**. `null` when no task has a `started:` stamp. `progress` is the one-line summary the lead
relays, e.g. `progress: 2/6 merged, 1 running, 1 awaiting integration, 1 queued, 1 set aside — 2h elapsed,
~45m remaining (rough)`.

`trickle` is the Mac-wide cap read from the notes only (`skills/execute/away.md` § The ETA), read silently (no
WARN: only `next` prints it): `{away, file, why, limit, awayCap, until, morning, expected, elsewhere, lapsed, here,
running, lease}`. `file` is `fresh`, `missing`, `stale` or `unreadable` (`why` says how, null only when fresh; anything
but fresh reads not Away at Trickle 2), `limit` the Trickle N, `awayCap` the Away cap, `until` the file's (fresh only),
`expected` the file's expected return (fresh only, null with none: p65-4),
`elsewhere` `{<rollout>: n}` the other open, started, parallel rollouts' running tasks whose lead's lease has not
lapsed, `lapsed` the same shape for those whose lease has (left out of the count, `skills/execute/away.md` § The
Trickle), `here` this rollout's own as they count it (0 when paused, closed, never started, not directly in the
tasks dir, or its own lease lapsed), `running` elsewhere plus here, and `lease` this rollout's own lead's lease
(p28-4): `{state, writtenAt, lapsesAt}`, `state` `fresh`, `lapsed`, `room-stop` (lapsed, but a room stop stands
under its 6 h bound, so it counts; a held one past it reads `lapsed`), `none` (no lease file: an older snapshot,
still counted) or `unreadable` (still counted), `writtenAt` its last write and `lapsesAt` when it lapses (or
lapsed), both UTC and null where they do not apply. Status writes no lease. `elsewhere` and `running` count notes
only, never `next`'s Trickle claims (`skills/execute/away.md` § The Trickle, *Trickle claims*), so they can trail
`next`'s count by up to 20 minutes of unstamped claims (a claim's life): while another lead's starts or seeded
revises are claimed but not yet stamped, `status` shows room on the Mac that `next` still holds as `trickle: N/N`.
Nor do they read the fair share (`skills/execute/away.md` § The Trickle, *A fair share*): `status` counts notes
only, so a place `next` keeps for a waiting rollout shows as room.

**Room stop.** One more read-only, local call, once per report: whether a Chorus room stop stands on the
rollout (execute § Room stop), read from the note's `## Pause log`, the one durable record of it:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/step-boundary.py stands --rollout <rollout-note>
```

It writes nothing. Exit 0: a room stop stands, and stdout names its stamp (`room stop stands since <stamp>`, plus
`, held by the Stage` for a held one, execute § Room stop item 11); exit 4: it has lapsed (`room stop since <stamp>
has lapsed: …`, at or past its 6 h bound, or a held one once the Stage reads down or its hold's ceiling has passed);
exit 5: none stands.
Exit 1 or 2 renders `room stop unreadable: <its stderr line>` under the headline and reads as none. § 4's
*Room stop* renders it.

**Moving.** One more read-only call, once per report: the Watchdog's reading (§ The Watchdog's reading):

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py moving --rollout <rollout-note>
```

It writes nothing (no note, no event, no lock, no claims file), and runs `next --dry-run` in-process, so its PR-hold
reads are `gh pr view` calls (§ 3's budget). Under `--offline` it runs only when no `hold_until` stands (§ 2's
`holdUntil` null and no task row's); otherwise it prints `Moving: not read offline (a PR hold stands)`. Its exit 1 (a
lost look: the note, the Run record or `next` unreadable) renders `Moving: not read: <its ERROR line>`, never a stall.
§ 4's *Moving line* renders it.

**Re-entry inputs.** One read-only, local call per task whose `queueState` is `running`, `integrating`,
`awaiting-integration` or `set-aside`, plus any other unmerged task that has `started` and no `pr`:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/lead-integrate.py inputs --note <task note> --max-review-rounds <K> --repo <repoPath>
```

K is the task's `max_review_rounds`, resolved task → rollout → rollouts.toml / built-in, as in execute § 3. For
a key absent at both levels, status runs `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py
--repo <Project root>` (a local file read, no network) and reads `settings.max_review_rounds.value`; on its exit 2
or 3, omit the flag and flag "rollout settings refused: <its stderr line>" on the task (§ 3's Rollout settings
refused flag). When K is not an integer
≥ 1, omit the flag (so `autoRevise` reads false) and flag "invalid round budget" on the task. The call writes
nothing (`--repo` only computes a path). Status reads `branch`, `worktreePath`, `readyAt`, `resumeAt`,
`autoRevise`, `lastRound` and `lastIntegration` from it, and the automatic retry's verdict (ADR 0033): `autoRetry`,
`autoRetryWhy`, `autoRetryAfter`, `autoRetryError`, `autoRetryClass`, `autoRetryBudget`, `autoRetriesUsed`,
`quotaRetriesUsed` and `fingerprint`, plus `prUrlError`, `humanFix` and `answerRecorded` (ADR 0035), and
`settingsBlock` (ADR 0080: a settings block's {kind, contexts, fingerprint, state, due, freeNow, why}, or null). `humanFix` is the
one act that moves a block only Lachy may move ({act, detail, handBack, label, raise}), named by the script, so status
never re-derives a cause; it ignores K. `answerRecorded` is the live answer to the task's current block ({stamp, kind,
form, line}), the one read status shares with execute and repair. `autoRetryWhy` is read only by § 4's count rule
(`auto_retries unresolved`), never as Lachy's reason. A non-empty `autoRetryError` flags
"invalid round budget: <it>" on the task (H12: a set-aside only Lachy moves, execute § 6.5 (c)). `lastIntegration` is the `## Integration log`'s LAST
line as fields, never a search or a count: null when the note has no log, and a field is null where the line
has `-`. If `inputs` exits 2 (an unreadable note), render "inputs failed: <stderr>" for that task and carry
on.

### 3. Live cross-check (default; `--offline` skips)

The vault is the source of truth, but status is exactly the moment you suspect it's stale. The budget, and
nothing more:

- one `git -C <repoPath> worktree list --porcelain`;
- one local `git -C <repoPath> remote get-url origin` (for its `<owner/name>`);
- one `gh pr view <pr> --json state,mergedAt,mergeCommit,baseRefName,reviewDecision,statusCheckRollup` per
  PR'd task that has not landed;
- at most one default-branch read, and only when one of those PRs reads MERGED: execute § 4's resolver,
  `bash ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/default-branch.sh <repoPath>` (a read-only
  `ls-remote` of origin's HEAD; when it exits non-zero, render "default branch unresolved" and flag each
  MERGED PR as merged, never marked with "base unchecked": `resume` checks the base itself);
- at most one `gh pr list --repo <owner/name> --state merged --limit 200 --json number,url,headRefName,baseRefName,mergedAt`,
  and only when a task with `started` has no `pr`;
- one `gh pr view <url|N> --json state,mergedAt,url` per PR hold whose `error` is null, carried by the rollout
  (§ 2's top-level `holdUntil`) or by a queued, running or set-aside (at its run or at a gate) task (its row's
  `holdUntil`), the holds `next` reads: its `url` as written, or a bare `N` run in the Project root;
- and one more `gh pr view` per readable PR hold: § 2's *Moving* reads `next`'s own, in-process.

**A RACE has six states.** Merge-task's exit 5 means the PR merged, but as a combination nobody
verified. Execute's RACE procedure (execute § 4.5) appends the `## Race log` line first, then re-verifies the
merge commit in the background for up to two hours, a verify-slot wait included, with the lane held: green →
`mark-done`; red, rc 124 or a missing rc → the RACE revert (execute § 4.5 *The RACE revert*, ADR 0046: a revert PR
merged through merge-task, its `revert started:`, `revert opened:`, `reverted on main:` or `revert did not land:`
lines in the `## Race log`, the task then set aside for Lachy), its red
the one the re-verify's Flake check left (ADR 0050: an out-of-diff red its named re-run and confirming run clear
reads green, its Flakes logged by `record-verify`). Its
verdict file is `<repoPath>/.claude/integration/race-<slug>.rc`, written last, so an absent one means unfinished. A
`noslot` verdict file reads like an absent one: the re-verify has not run (no verify slot came in time), and the
lead re-runs it with the lane held. A `heat` verdict file reads the same way: the Mac was too hot to run it (the Heat
hold, `skills/execute/away.md` § Heat), no verdict, never red. A task that a
`## Race log` line names and that has not landed (done, or a carried fix) is in the first of these states that matches:

- **Decided:** a dated `## Notes` line on the rollout note records `repair: [[<slug>]] RACE decided: …`. If
  the merge stands, the task reads as merged, never marked; if it does not, repair defers it.
- **In flight:** it still reads `integrating` with an `owner:` whose session is not known to have ended, no
  `paused:` stamp stands (a hard pause stops the re-verify), and its verdict file is absent or reads `0`. That
  is the lead's own procedure, not drift (no `revert started:` line names it yet). Render `RACE re-verify in flight` on its Integrating line, flag
  nothing, and treat it as the live queue (§ 4's actions 9 and 10: wait, and check the owner session). It
  turns undecided once that session shows the `RACE: …` halt or no run, or has ended. From any other session,
  status cannot tell which, so say so. It turns undecided too once a `## Race log` line naming it carries
  `git-env halt` (readable from any session), or once that session shows a git-env halt (`git-env trip: the
  shared checkout changed` or `git-env canary failed`, execute § 4.5 *Git-env canary*): the lead never acts on
  a re-verify after a git-env halt, so a `0` verdict there was never acted on.
- **Revert in flight:** a `revert started:` line names it, no `revert did not land:` line does, and it still
  reads `integrating`: the lead's RACE revert (its revert PR opening, merging through merge-task, or its landing
  tail), which step 1.4 of any entry resumes. Render `RACE revert in flight (PR #R)` on its Integrating line (#R
  from its `revert opened:` line; `PR #?` before one), flag nothing, and treat it as the live queue, as for a
  re-verify in flight.
- **Main red:** a `revert did not land:` line names it (§ 2's `mainRed`). Render `RACE: revert did not land (main
  red)` with the line's reason, flag it (RACE / UNVERIFIED, below), and say that the whole rollout is held:
  nothing starts, restarts or retries, and execute halts at once on every entry until Lachy's `RACE decided:`
  line, since `main` is red and every new start would branch from it.
- **Reverted:** a `reverted on main:` line names it and it no longer reads `integrating` (the landing tail's
  set-aside row ran): its merge is undone on `main` and the task is set aside for Lachy. Render `RACE reverted on
  main (<sha12>)` with the line's `main back at …`, `… but for Inert paths` or `main not re-verified (lane held)`,
  and flag it: the decision is about the task alone (re-land it through a new `pr:`, or defer it), and a `main not
  re-verified` one still holds the Integration lane.
- **Undecided:** anything else. That is an open escalation, the flag below.

Flag **drift**, one line each in the Drift block. The first three flags are first-match, in this order: a RACE
or UNVERIFIED task's PR is MERGED too, so it is never also flagged merged, never marked, and a RACE in flight
takes none of them, nor does a RACE revert in flight.

- **RACE / UNVERIFIED:** a RACE that is undecided (above), main red or reverted, or a set-aside task whose reason
  (`blockerSummary`) carries `UNVERIFIED:` and has no `repair: [[<slug>]] RACE decided: …` line (a
  set-aside is never in flight). Main's state is Lachy's call, and until it is recorded the task cannot land:
  `resume` skips it (a `HOLD:` line, exit 3), `hand-back` refuses it (exit 2), and an undecided RACE holds the
  Integration lane, never a start (ADR 0046), until it is reverted with `main` restored: execute halts `race`
  once nothing else moves. A main-red one holds the whole rollout: execute halts at once on every entry. An
  UNVERIFIED task is held set aside (execute § 4.5). A reverted RACE's PR never re-enters: `resume`, `hand-back`
  and the automatic retry leave it until a new `pr:` re-lands it. The flag reads only the vault
  and that local verdict file, so it holds offline too.
- **Merged into another base:** a MERGED PR whose `baseRefName` is not the default branch (the resolver's
  answer). That is the test `resume` applies: it leaves such a task alone, so it is escalated, never flipped:
  `/thread:repair` shows the evidence and leaves the call to Lachy.
- **Merged, never marked:** a note that has not landed (neither done nor a carried fix) whose PR is MERGED into the
  default branch. `resume` is the sanctioned path: it checks the state and the default base and lands the note (done,
  or a carried fix, ADR 0078), and execute's *Cold resume* runs it first. `/thread:repair` runs it when no lead is live.
- **PR CLOSED:** an awaiting-Integration, integrating or set-aside-at-Integration task whose PR is CLOSED
  unmerged. `prepare` never reads the PR state, so the loop would integrate it only for merge-task to set it
  aside at its own run. Input-gated: repair offers restore, recut, defer or leave.
- **Review required:** the integrating task's PR reads `reviewDecision: REVIEW_REQUIRED` or
  `CHANGES_REQUESTED`. That is merge-task's exit-7 merge hold: Lachy approves PR #N, and the lead merges on
  its next tick.
- **Possible PR-less merge:** a merged PR from that list whose `headRefName` equals the task's
  `inputs.branch` and whose `mergedAt` is after its `started:`, on a task with no `pr:`. The work may have
  landed while the note never learnt its PR (p12-8's R1 gap); only Lachy can confirm the PR is this task's.
- **Two `integrating:` stamps:** more than one task reads `integrating`, but the lane holds one.
- **A missing tree:** a running task with an `owner:` whose `inputs.worktreePath` is not in the worktree list.
  (A set-aside task's reaped tree is not drift: its re-entry recreates the tree from its branch.)
- **Rung drift:** only for a task whose `queueState` is queued, running, awaiting-integration, integrating or
  set-aside, with a non-empty `rungDrift`: "`rung: <x>` is not on the ladder (<ladder.source>): its next call
  starts on the top rung <top>, and reconcile overwrites the stamp". It needs no write: the engine reads it as the
  top rung. A re-stamp to a listed rung, or restoring that rung in `~/.config/thread/ladder.toml`, clears it; a
  re-stamp or a ladder edit is Lachy's choice, and no route sends it to repair (repair § 2). A merged, folded or
  other task is never flagged. The flag reads only the
  vault and a local file, so it holds offline too.
- **Ladder refused:** `ladder.error` is set. Execute halts `ladder file refused` at each call's start until the
  file reads, and the fix is Lachy's edit to `<ladder.source>` (<ladder.error>). The flag reads only the vault
  and a local file, so it holds offline too.
- **Ceiling unresolved:** `ceilingError` is set. Render it verbatim: it ends with its own remedy. Until it
  resolves `next` exits 1, so nothing starts. The fix follows `ceilingCause`, and each is Lachy's:
  - `stamp`: the rollout note's own `parallel_ceiling:` is invalid (`0`, a word, a fraction): fix that stamp
    to an integer >= 1. No settings file is involved.
  - `file`: `~/.config/thread/rollouts.toml` was refused: fix it at the line `ceilingError` names, or stamp
    `parallel_ceiling:` on the rollout note.
  - `root`: the note's Project root is gone (or its origin cannot be read), whether or not a rollouts.toml
    exists: stamp `parallel_ceiling:` on the rollout note (or correct its Project root line).
  - `resolver`: `rollout-settings.py` would not run: stamp `parallel_ceiling:` on the rollout note.

  The flag reads only the vault and local files, so it holds offline too.
- **Rollout settings refused:** a task carries § 2's "rollout settings refused" re-entry flag: its K is
  unknown, so its re-entry is not automatic. Render the stderr line verbatim. When it names
  `~/.config/thread/rollouts.toml` (`rollout-settings: <path>:<line>: …`), the fix is Lachy's edit at that
  line, or a `max_review_rounds:` stamp on the task or rollout note; when it names `--repo` (the Project root
  is gone or its origin unreadable), the fix is that stamp. The flag reads only the vault and local files, so
  it holds offline too.
- **Git-env trip:** `gitEnvHold` is non-empty: execute's git-env canary (execute § 4.5 *Git-env canary*) saw
  the shared checkout's `refs/heads/<default>` or its bareness change during a window, or a Bookkeeping miss's
  state check fail, and logged one `git-env trip` line per tripped window on the
  rollout note's `## Git-env log` that no later `git-env ack` line names (a `git-env miss` line holds
  nothing). Render each line verbatim. It holds what it threatens (ADR 0046), by each entry's `scope`: a bare checkout (`rollout`) holds the whole rollout:
  `next` reports `halt: "git-env"` at once, every canary verb exits 3 and nothing new starts; any other trip
  (`lane`) holds the Integration lane only (`next`'s `laneHold`, the canary's exit 9), while task calls go on.
  `carry` refuses the rollout under either until `/thread:repair` (its git-env step, 3e) shows the evidence and records
  Lachy's ack. It reads only the vault, so it holds offline too.
- **Lane hold:** `laneLog` is non-empty: a cause that reaches every merge (execute § 4.5 *Lane hold*, ADR 0048:
  merge-task's abort or its environment exit 2, a `lead-integrate.py` exit 2 on the task holding the lane, the
  Integration verify's third `noslot`) holds the Integration lane only, never the whole rollout, until Lachy's ack. Render
  each line verbatim. While it stands nothing in the lane runs, a pending RACE revert included, and task calls go on;
  `next` reports `halt: "lane"` once nothing else moves. `carry` refuses the rollout while it stands (the carry strips
  `integrating:` and never copies the `## Lane log`, so the held task would integrate unacked). Route it to
  `/thread:repair [[<rollout>]]` (its lane-hold step, 3g, shows the evidence and records his ack, `lane-ack`). It reads
  only the vault, so it holds offline too.
- **Hold until:** a non-null `holdUntil`, the rollout's or a task's (`_shared/vault-grammar.md` § Hold until),
  read with the `gh pr view` above. Render `HELD until <pr> merges (<state>)` while the PR reads OPEN (or the
  read fails: `(state unread: <its line>)`), `HELD until <pr> merges (CLOSED): remove or fix hold_until on [[<note>]]`
  once it reads CLOSED, `hold released: <pr> merged` once it reads MERGED (the lead's next `next` clears it),
  and `HOLD_UNTIL UNREADABLE: <why>` for a non-null `error`, with no gh call. Offline it renders `HELD until <pr>
  merges (state unchecked offline)`. A rollout hold holds every start; a task's holds that task. On an approved
  queue (a non-null `onMerge` with a null `error`) the OPEN line adds `; then regenerates and starts the new note`,
  and MERGED reads `merged: the lead regenerates [[<note>]]` (`/thread:execute [[<note>]]` when no lead is live),
  never `hold released`: its verdict keeps the hold standing. A non-null `onMerge.error` renders `ON_MERGE
  UNREADABLE: <why>`, waiting silently while the PR is open and holding on Lachy at the merge. A hold is never
  drift: the lead waits on its merge and `next` releases and clears it itself, and a CLOSED or unreadable one is
  Lachy's edit to the note, so status never routes a hold to `/thread:repair`.
- **Waits on a task nobody builds:** only while `paused` is set, run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py awaited --rollout <slug>`
  (read-only: notes only, no git, no gh). It reads the waits the rollout's `## Pause log` states (a link a wait
  phrase introduces: `until [[x]]`, `once [[x]]`, `waits on [[x]]`) and its unlanded tasks' `depends-on:` /
  `blocked-by:` entries, its own queue and the tasks its `## Notes` records as deferred out of it left out
  (ADR 0082). Render each `unstarted <task> (<Project>)` line as
  `WAITS ON [[<task>]]: nothing is building it (<Project>)`, each `scheduled <task> [[<r>]] (paused)` line as
  `WAITS ON [[<task>]]: its rollout [[<r>]] is paused too`, each `missing <task>` as `WAITS ON [[<task>]]: no note`,
  each `held <task> (you filed it, so it waits until you pick this project up)` line (p83-1) as
  `WAITS ON [[<task>]]: you filed it, so nothing starts it until you say so (/thread:schedule --tasks <task>)`,
  and a non-zero exit as `WAITS ON: check failed (<first stderr line>)`; every other line renders nothing. Like a hold
  it is never drift and status routes it to no repair: the start is `next`'s and close's (their **Tasks a wait
  names.**), or his `/thread:schedule --tasks <task>`, and his alone for a task he filed. It reads only the vault, so it
  holds offline too.
- **Approved queue, unstamped:** a non-null `chainStart`: an approved queue's regenerate wrote this note and
  closed `[[<prior>]]` out when `<pr>` merged, and its lead died, or its `stamp-start` stopped, before the start
  stamp, so the Chorus Stage will not start it. Render `APPROVED QUEUE, UNSTAMPED: superseded [[<prior>]] when <pr>
  merged; start it by hand` (§ 4, action 13). It reads only the vault, so it holds offline too.

**Offline.** `--offline` skips this step: say the report is vault-only, and every resume or reinstate
recommendation it makes carries the caveat "drift is invisible offline; re-run with the live check before
resuming". It skips the live reads only: the RACE / UNVERIFIED, Rung drift and Ladder refused flags still
render, from § 2's data and the local files. The Ceiling unresolved and Rollout settings refused flags render
offline too, from the same local reads. The Git-env trip and Lane hold flags read only the vault, so they render
offline too, and so does the Hold until flag, its state unchecked.

### 4. Render the situational report

**Headline.** `[[<rollout>]] — <progress>`, with `progress` verbatim, plus `PAUSED since <stamp>` (or, with
`pausedFor: sign-off`, `AWAITING SIGN-OFF since <stamp>: [[a]], [[b]]`, the tasks set aside at `gate`; with
`pausedFor: catch-up`, `CATCHING UP (draining | moving since <stamp>): [[R]] at <green12>`, draining under
`pause_requested` and moving under `paused:`, `[[R]]` and `<green12>` read off the `## Catch-up log`'s last line, a take
naming its first fix in R's place; with `pausedFor: hand-over`, `HANDING OVER (draining | waiting for a fresh lead since
<stamp>)`, draining under `pause_requested` and waiting under `paused:`; with `pausedFor: quiet`, `PAUSED FOR A STAGE
QUIET since <stamp>`),
`pause pending (draining)` (with `pausedFor: quiet`, `pause pending (draining for a Stage quiet)`), `ROOM STOP since <stamp>: awaiting the Stage's resume` or
`room stop since <stamp> lapsed: the owner's heartbeat re-enters` (§ 2's *Room stop*, exit 0 or 4),
`INCOMPLETE: <reason>`, `GIT-ENV HOLD: [[a]], [[b]]` (each slug `gitEnvHold`
names, once, then ` — lane only`, or ` — whole rollout` when an entry reads `scope: rollout`), `LANE HOLD: [[a]]
(<cause>)` (each `laneLog` entry, § 3's Lane hold flag; shown under a stamped pause too, since the ack is still owed),
`MAIN RED: [[x]]
(revert did not land)` (each `mainRed` slug: § 3's Main red), `HELD until <pr> merges (<state>)` or `HOLD_UNTIL UNREADABLE: <why>` (the rollout's own
`holdUntil`, § 3's Hold until flag: the lead waits on the merge and releases itself), `ENGINE SNAPSHOT UNUSABLE: <why>` (§ 1) or the lineage (`supersedes [[<prior>]]`,
`superseded by [[<successor>]]`, or § 1's reverse lineage: `superseded by [[N]], close-out interrupted` or
`superseded by [[N]], supersede interrupted`) when they apply.

**The engine line**, right under the headline, from § 1's resolve: `Engine: snapshot <sha12> (<a> ahead, <b> behind the Primary checkout at <head12>)` (its `sha`, `ahead`, `behind` and `primaryHead`: the counts are the snapshot's own, its commits the Primary's HEAD lacks and the Primary's commits it lacks, so a snapshot one commit behind a pulled Primary reads `0 ahead, 1 behind`), `Engine: Primary checkout (no snapshot)` for an unstamped note with a git Primary, or `Engine: plugin cache <root> (no snapshot)` with none (`primary` null).

**The Primary refresh line**, under the engine line (ADR 0075 d2: no rollout notifies Lachy, so a checkout the Primary
refresh cannot catch up is seen here, at a sitting). Run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/primary-refresh.py stuck` with `<root>` in place, as every command
here runs. Print its JSON's `line` verbatim when it is not null, on a line of its own. Print nothing when it is null
(no state file, no spell old enough and no checkout waiting on the Green tip past 2 h). A non-zero exit prints `Primary refresh: not read (<its last stderr line>)`.
The line is the Primary refresh job's last recorded state, a point-in-time read with no freshness check: a spell stands
as the job's last pass wrote it until a pass clears it, so with the job unloaded or dead it can be old. In plain words,
it names each stuck checkout (a spell a day old, or one whose fast-forward timed out, at once), its outcome, since when,
and for a checkout the git command that shows its state. It also names each checkout that has waited on the Green tip
for 2 hours or more (ADR 0084 d1: live code never runs past the Green tip, so a checkout stands behind origin while
the default branch is red); that is a wait, not a stuck checkout. A diverged Primary the job repaired or is carrying
shows here only once its repair has been blocked a day. This section never quotes the line, nor any part of it (an
outcome, its advice, the git command), in a code span or a fenced block, and shows no example line: status's read-only
rule reads every span as a command status runs.

**The Landings line**, under the engine line and the Primary refresh line when it prints (ADR 0028 as p11-7 amended
it: a landing the landing carrier cannot move is seen at a sitting, off the Stage too). Run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/land-carrier.py stuck` with `<root>` in place, as every command
here runs, and with no `--slug`: the line is estate-wide, like the Primary refresh line and the Stage's quiet line.
The JSON's `line` prints verbatim, on a line of its own, when it is not null, and nothing prints when it is null (no
landings.json, and no landing unmoved for a day). A non-zero exit prints `Landings: not read (<its last stderr line>)`.
The line is the carrier's last recorded state, a point-in-time read with no freshness check. In plain words, it names
each landing PR the carrier has not moved for a day (and a superseded one whose reopen failed, or a search failing for a
day), its last outcome and since when. A landing still moving is never shown. Nor is one whose open fix task still covers it: that task is ordinary backlog work. This section never quotes the line, nor
any part of it, in a code span or a fenced block, and shows no example line: status's read-only rule reads every span
as a command status runs.

**The Trickle line**, under the engine line (and the Primary refresh and Landings lines when they print), from `trickle` (execute away.md: one Mac-wide cap, its value by
Away state). Not Away: `Trickle: not Away · N <limit> · <running>/<limit> tasks running on this Mac (<here> here[,
<n> in [[<r>]]…]) · away.json <fresh until <until> | missing: the default | stale: <why>, read as not Away, Trickle
2 | unreadable: <why>, read as not Away, Trickle 2>`. Away: `Trickle: Away until <until> · the Away cap <awayCap>
holds (N <limit> by day) · <running>/<awayCap> tasks running on this Mac (…) · away.json fresh`, then ` · the last
starts hold toward the Morning at <trickle.morning>` when the HH:MM of `lastStarts.morning` is `trickle.morning`
(p28-7), or ` · the last starts hold toward the expected return at <HH:MM>` when it is set and its HH:MM is not
`trickle.morning` (p65-4).
When `running` reaches the cap in force (`limit` not Away, `awayCap` Away) the count adds `: full, new starts wait (a meant wait,
never stalled)`: a row held on `trickle:` or `away cap:` is the cap at work, never a blocker. The lease (p28-4)
appends, in this order: `· not counted (lease lapsed): <n> in [[<r>]]…` when `lapsed` is non-empty; `· this lead's
lease lapsed at <lapsesAt>: its in_progress tasks hold no room` when `lease.state` is `lapsed`; `· lease held by the
room stop` when it is `room-stop`. A fresh, absent or unreadable lease adds nothing. The Capacity (ADR 0067 d8;
`skills/execute/away.md` § Capacity), from `trickle.capacity`: while it is in force (`inForce`), `limit` and `awayCap`
are its C, so the line reads `Capacity <limit>` in place of `N <limit>` (and of `the Away cap <awayCap>` Away), its
count elsewhere naming each open serial chain too, its Leg claims behind its Leg lease, or 1 for its session behind a
fresh one (ADR 0076 d3: a Leg counts from its session's start, so a Leg between claims reads 1), and appends
`· capacity.json fresh (C <limit> of max <max>)`; a `stale` or `unreadable` reading, or a fresh one with `maxWhy`,
appends `· capacity.json <file>: <why>, read as the Trickle`; a missing one adds nothing. While a budget admits
(`trickle.capacity.weight` present, ADR 0083 d4, p53-4), `limit` and `awayCap` are capacity_max, the hard count, so the
line reads `Capacity <limit>` the same way, and appends `· budget <budget.mem_gb> GB, <budget.cores> cores (held
<running.mem_gb> GB, <running.cores> cores)` from `trickle.capacity.weight`. Status reads no quota (its
session is not the lead's). While `trickle.capacity.fault` is non-null (a Mac fault, ADR 0083 d2), one line follows
the Trickle line, before the Moving line: `Mac fault: <signals, comma-joined> (<holder.name>, <holder.mem_gb> GB) · read
from capacity.json, never waited on` (the parenthesis dropped when `holder` is null, and `, <mem_gb> GB` when `mem_gb`
is); it is said, never obeyed, so it is never a blocker or a recommendation.

**The Moving line**, right under the Trickle line, from § 2's *Moving*: `Moving: <verdict> <cause> (<ageMinutes>m since
the last life sign)` (no cause for `moving`; `no life sign` when `ageMinutes` is null), then ` · until <until>` when it
carries one, and its `reason` on an indented `→` line for `stalled` and `waiting you`. `Moving: not read: …` and
`Moving: not read offline (a PR hold stands)` render as they are. A `stalled` reading is a reason to look (§ The
Watchdog's reading), never by itself a recommendation to resume.

**The Hold line** (ADR 0060), right under the Moving line, only for a rollout awaiting sign-off or halted, or whose
`next` reports `surfaceWait` (a surface wait, P41-3: execute § 4.5 *Surface re-check*): run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py hold --rollout <rollout-slug>` (read-only;
its one JSON line `{rollout, shape, scope, why, held, released}`). Scope `released`: `Hold: released <released> to
serial chains (<why>)`: a chain may be scheduled on the root while it waits, and on resume execute's *Surface re-check*
makes it wait its turn for that chain; it is still its project's one unfinished parallel rollout on the repo (ADR 0064). Scope `whole`: `Hold:
holds <held> (<why>)`. Exit 2: `Hold: not read: <its line>`.

**The Carried line** (ADR 0078 d1), right under the Hold line: the fixes of this rollout that landed but are not yet
Proven. Run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py prove --rollout <rollout-note> --dry-run --no-gh --json`
with the session's own root in place, the root this session's rendered status text named before any hand-over, never
`<root>`: prove is exempt from the engine guard and works across versions, as Schedule's Pre-flight scripts are and do
(`_shared/engine-snapshot.md` § Another rollout's commands), so the newest prove available reads any rollout's notes,
whatever engine it is pinned to. Print one line per entry of its three lists: each `carried` entry as
`Carried: [[t]] landed, carried (<waits>)`, each `owed` entry as `Carried: [[t]] landed, carry-back owed (<why>)`,
each `carryBack` entry as `Carried: [[t]] landed, carry-back waits[, archived] (<waits>)`. Print nothing when all
three are empty. A non-zero exit prints `Carried: not read (<its last stderr line>)` (a session root without the verb
exits 2). An entry is never called done. The line appears only in status prose at this text's prose id or later:
status on an older-snapshot rollout hands over to that snapshot's own status text (§ 1), which has no Carried line, so
there these notes show on the Stage line (`carried-fixes.json`), in reflect § 17 and in close's rows.

**The Speed fix line** (p54-13, ADR 0084 d4), right under the Carried line, one per `speedHolds` entry (none when it
is empty; `_shared/vault-grammar.md` § Speed fix hold): a standing one as `Speed fix hold: [[<release>]] (<phase>)
standing, <K> recorded; releases when [[<release>]] lands` (K the length of `held`, every task a hold line named, some
since started, landed, deferred or out of reach, as carry's preview counts them), a released one as `Speed fix hold:
[[<release>]] (<phase>) released: <released.why>`, an ended one as `Speed fix hold: [[<release>]] (<phase>) ended:
[[<release>]] landed`. Under a standing one, each that applies: `lets go at the lead's next call: <lettingGo.why>`,
`the phase's release is now [[<moved>]]: the next join or apply moves the hold`, `<K> recorded tasks lack the entry:
speed-hold apply restores them` (K the length of `missing`) and `<K> entries out of reach: the lead's next call drops
them` (K the length of `outOfReach`). A hold is never drift and never routed to repair: it releases by itself. To end
one early, Lachy runs the engine's `speed-hold release` verb, naming the note and its release, from the rollout's root
(`_shared/vault-grammar.md` § Speed fix hold's Writers); status runs no write.

**The queue-state table.** One group per in-count `queueState`, in this order, each task on one line:

| `queueState` | Group | Each task shows |
|---|---|---|
| `merged` | **Merged** | its PR and `durationMinutes` from `timeline` |
| `integrating` | **Integrating** | the lane: its PR and live state, the time since `integrating:`, and the outcome of `lastIntegration`, or `RACE re-verify in flight` or `RACE revert in flight (PR #R)` (§ 3); with `originWait`: `waiting on the origin lane (<origin>) since <since>` in place of the time in the lane (another project's Integration holds the origin; ADR 0064) |
| `awaiting-integration` | **Awaiting Integration** | its PR and `ready:` (`inputs.readyAt`) |
| `running` | **Running** | the `owner:` tag; no `owner:` means it was handed back and restarts at the lead's next step; no `started` means it is starting; `auto-retry <autoRetriesUsed>` when above 0 (the verdict sets the counters before its first refusal, so `inputs` carries them for a running note too) |
| `queued` | **Queued** | `held until <pr> merges` while the rollout's `holdUntil` holds (§ 3), else `waitingOn`, else `held until <pr> merges` for its own held `holdUntil`, else "behind solo [[x]]" when a started task x carries `solo`, or when x is the first queued task in rank order that carries `solo` and has no `waitingOn` and ranks above this one (`next` holds every task below such a Solo task, whatever its `priority:`; a Solo task with a `waitingOn` holds nothing), else `lastStart` (`<reason>`: held toward the Morning or an expected return; it starts once that passes; a shorter row below may start meanwhile) when it is set, else "next free slot"; then `· Weight <mem_gb> GB, <cores> cores (<source>)` from `weight` when the row has one, the source named once when both parts share it, else per part (`(memory measured, cores built-in)`) |
| `set-aside` | **Set aside** | where it re-enters (below), the first line of `blockerSummary`, its automatic retry's count and cool-down (**Automatic retry first**, below), and `answered: …` for an answered one (**Needs you**, below); a task set aside at Integration names its `integrationBlock`: `Integration conflict → …` in place of `at Integration → …` for `conflict`, `at Integration, verifier red → …` for `red` |

**Rungs.** Every task line also shows `rung <name>` when its note has one (§ 2's `rung`).

**Outside the count.** `folded` (an affine tombstone) and `other` (dropped, parked) get no group and no row:
they render as one footer sentence below the groups, outside the count, e.g.
`Outside the count: 1 folded, 1 other.`

**Running: the owner.** The status JSON carries no `owner:`, so read it from the note:
`grep -m1 '^owner:' ~/repos/obsidian/Work/Tasks/<slug>.md`. Render the tag verbatim (it is free-form, never
parsed), and list every distinct tag.

**Automatic retry first (ADR 0033).** A set-aside task's line also shows its automatic retry, from its `inputs`.
A count shows only when `autoRetryBudget` is non-null (the verdict reached the budget), and the first matching form
wins: `auto-retry off` when `autoRetryBudget.autoRetries.value` is 0 (every retry off, quota included);
`overtime <overtime.used>/<overtime.budget>` when `overtime` is non-null (an Overtime run past the spent budget,
p39-14, ADR 0070); `quota <quotaRetriesUsed>/5` when `autoRetryClass` is `quota` (a quota block spends no budget; an
allowance block, its blocker summary opening `allowance refusal` (a seeded revise's on its `revise stopped:` line),
p46-3, is one);
otherwise `auto-retry <autoRetriesUsed>/<autoRetryBudget.autoRetries.value>`. A non-null `takeOut` adds its own state
after the count: `take-out failed <takeOut.failures>/3` once a try failed (at 3 its `humanFix` H10 is in the Needs you
block), else `take-out cools down until <autoRetryAfter>` while its cool-down runs, else `take-out waits on [[d]]` when
a member of its closure is running, integrating or awaiting Integration, else `take-out pending` (the lead's `defer
--take-out`, listed, never a needs-you item). A null counter (malformed: the verdict fails
closed) shows no count, and `autoRetryClass` alone never shows a count: it is set for every set-aside past the
verdict's first rule, a refused one included. `auto-retry <autoRetriesUsed>/?` shows only when `autoRetryBudget` is
null and `autoRetryWhy` starts `auto_retries unresolved`; any other null budget (a question, a human cause, a
plan-block after a descope, the seeded revise's own, a gate) shows no count, and its `humanFix` is in the Needs you
block (below). A cool-down adds `cooling until <autoRetryAfter>`. A settings block (ADR 0080, `settingsBlock`) shows
`settings repair pending (retries at <autoRetryAfter>)` while it reads `due` and `unfreed` with a null `humanFix`
(merge-settings.py `free`, the lead's step 1.2 *Settings repair* or repair's **settings block** row, changes the
setting), and `merge setting changed for you on <changedAt>` once it reads `changed` from a change, or `cleared on <changedAt>, no setting changed` from a `cleared` row (another change, or origin's branch, already freed it) (`settingsBlock.why` carries either). The route: the live lead (execute § 4.5 step 1.2's
*Automatic retry*) re-enters a set-aside task at its run or at Integration while `inputs` reads `autoRetry: true`,
or once its `autoRetryAfter` ends; an `autoRevise: true` row is the seeded revise's, and a gate is never retried. A
`plan-blocked` one is judged for a descope first (the lead's step 1.2, or repair § 3): a refused descope is
recorded: its verdict reads `autoRetry: false` and its `humanFix` reads `decide scope or defer`, and only repair asks
it. An answered block is never retried (`answerRecorded`). The Re-entry column below is the route once the task is
Lachy's.

**Set-aside re-entry.** Where a set-aside task goes back in, keyed on `setAsideAt` plus its `inputs`:

| `setAsideAt` | `resumeAt` | `autoRevise` | The note | Re-entry |
|---|---|---|---|---|
| `integration` | `integration` | `false` | `blocked`, its latest `## Blocker diagnosis` run starts `integration:` | after the automatic retry: Lachy's decision (repair § 3), then `hand-back` retries Integration only: its branch, plan and review stand; with no `pr:` `hand-back` refuses it: restore, recut or defer (repair § 4; a MERGED PR is § 3c's) |
| `run` | `revise` | `true` | `blocked`, a plain rejection: the revise marker, no `revise stopped:`, the last log line `rejected` | none: the lead launches the seeded revise itself (execute § 4.5); a non-empty `prUrlError` waits for Lachy's fix of the note's `pr:` (repair § 3) |
| `run` | `revise` | `false` | `blocked` with `revise stopped:` | after the automatic retry: Lachy's decision (repair § 3), then `hand-back`, then a seeded revise |
| `run` | `revise` | `false` | `review-blocked`, the last log line `rejected` | after the automatic retry (which raises one round itself): Lachy's decision (repair § 3), a one-round raise on his word, then `hand-back`, then a seeded revise |
| `run` | `own` | `false` | `blocked`, `review-blocked` with no `rejected` line, or a code-writing `review` with no `pr:` | after the automatic retry (never for a code-writing `review` with no `pr:`): Lachy's decision (repair § 3), then `hand-back`, then its own call |
| `run` | `own` | `false` | `plan-blocked`, no `## Scope decision (automatic)` (or one whose `descope_armed:` still stands) | when the notes settle it (an optional part, or work a later task owns), `descope` once (the live lead itself, or repair § 3), then `hand-back`, then its own call; a refused descope is recorded and is Lachy's (`decide scope or defer`; never while `descope_armed:` stands, whose armed descope is re-run and handed back); otherwise the automatic retry, then Lachy's decision (repair § 3), then `hand-back`, then its own call |
| `run` | `own` | `false` | `plan-blocked` with a `## Scope decision (automatic)` and no `descope_armed:` (blocked again after an automatic descope) | Lachy's decision (repair § 3), then `hand-back`, then its own call; never a silent hand-back, never a second descope |
| `gate` | `own` or `integration` | `false` | `gate-pending` | Lachy's sign-off (and the answer to its `needsHuman` question, if any), then `approve-gates` (execute § 3.7); never `hand-back` |

**Descoped.** A task whose note has a `## Scope decision (automatic)` section was descoped automatically (by the
live lead, execute § 4.5, or repair § 3). Its line also shows that section's first entry, read with
`grep -m1 '^- descoped (automatic)' ~/repos/obsidian/Work/Tasks/<slug>.md` (a read, so still no command that
writes), e.g. `descoped "a canary" → follow-up [[proj-followup-canary]]`, so Lachy sees every automatic descope,
and any wrong owner, without opening the note. Undoing one is repair's (its § 3), on his word, and removes every
record the verb wrote: on the task note, the `## Scope decision (automatic)` section (its entry and its
`<!-- descope run=… -->` marker), the brief pointer or pointer line, the `(automatic)` `## Repair input` line and
`descope_armed:` if it still stands; the follow-up note set to `status: dropped`; and the rollout's `## Notes`
`descope:` line removed (or rewritten as `descope undone:`). A marker left behind makes the next block read as a
second one; a `descope:` line left behind keeps the undone descope in every report and the Completion log.

**Closed.** A task the engine closed because landed work replaces it whole (p60-1, ADR 0086: execute § 4.5 step 1.2's
*Automatic close*, or repair § 3) reads `done` with `closed_replaced:`, and the rollout's `## Notes` holds its `close:`
line (`close undone:` once undone). Its line also shows its note's entry, read with
`grep -m1 '^- closed (automatic)' ~/repos/obsidian/Work/Tasks/<slug>.md` (a read, so still no command that writes): the
merged PRs or commits that replace it, the run and the dependants covered, so Lachy sees every automatic close without
opening the note. Undoing one is repair's (its § 1, "undo the close of [[task]]"), on his word, and works after the
rollout is archived.

**Needs you.** One line per decision that is Lachy's and that no Drift line already routes, read from the same
data (§ 2's per-task keys and each task's `inputs`), so it renders offline too. The block sits under a
`Needs you (<n>)` header between the footer and `Drift:`; with no items there is no block. Its items:

- each gate-pending gate, verbatim: `[[<slug>]] sign off gated input: <gate>`, with its `needsHuman` question,
  verbatim, on a `→ asks:` line beneath it when it carries one;
- each set-aside task at `run` or `integration` whose `inputs` reads a non-null `humanFix` and a null
  `answerRecorded` (ADR 0035: the script names the one act that moves it, so status never re-derives a cause), a
  code-writing `review` with no `pr:` included:
  `[[<slug>]] set aside <where> <humanFix.label>: <humanFix.act> → /thread:repair [[<rollout>]]`, `<where>`
  `at Integration` or `at its run` (a task with an `integrationBlock` names it:
  `at Integration (Integration conflict)` for `conflict`, `at Integration (verifier red)` for `red`), with
  `→ <humanFix.detail>` beneath it and its `needsHuman` question on a `→ asks:` line (for `answer the question` the
  detail is the question itself, so it shows once, as `→ asks:`). A null `humanFix` is the lead's own re-entry (its
  seeded revise, its automatic retry now or after a cool-down, its automatic descope, or a recorded `hand-back`
  answer it hands back), so it is no item;
- each answered set-aside, read from `answerRecorded` alone: an `awaiting repair` answer, or a `hand-back` one whose
  `humanFix` is non-null, reads `[[<slug>]] answered: awaiting /thread:repair` (repair still has work to do before
  the hand-back: its `humanFix` is `finish the recorded answer`); a `left` answer reads
  `[[<slug>]] answered: left set aside → /thread:repair [[<rollout>]]`. A `hand-back` answer whose `humanFix` is null is no item: its Set aside line reads `answered: the
  lead hands it back`, or `answered: at the reinstate` under `paused` or `pause_requested` (the lead's *Recorded
  answer* waits for it). An answer counts only while `answerRecorded` reads it: a re-entry since (a run, an automatic
  retry, an automatic descope, a new `started:`) or a hand-back, which spends it, makes the block a fresh ask, and its
  label's `ask <k>` tells it apart;
- each row `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/merge-settings.py rows --tasks-dir ~/repos/obsidian/Work/Tasks --rollout <slug>`
  reads (a read: a merge setting changed for you, ADR 0080 d5, its `unconfirmed` ones included), worded as execute
  § 6.5 (i): `[[<task>]] merge setting changed for you: <change>: restore or dismiss with /thread:repair [[<rollout>]]`,
  with `→ before:`, `→ after:` and `→ undo:` lines beneath it; it stays until the setting is restored or the row
  dismissed;
- each task whose `inputs` failed, with its failure line.

A set-aside task the RACE / UNVERIFIED, Merged into another base, Merged never marked, PR CLOSED or Possible
PR-less merge flag names is no item: its Drift line routes it to `/thread:repair` (action 7 or 11; under a live
queue, action 10 adds it). A Rung drift excludes nothing: it routes nothing. Offline, only the RACE / UNVERIFIED
flag renders, so only it excludes (the other four read the live check): a CLOSED-PR set-aside is an item there. A
merge hold is no item: the Review required flag routes it (action 10). A cooling task is no item, nor an
`autoRetry: true` one (a `plan-blocked` one included: action 11 routes it).

**Timing.** It comes from `timeline`, and the estimate is always rough: render it exactly as labelled
(`~50m remaining (rough)`), never as a precise figure. Its chunks are the rollout's limit (`etaWidth`, by
`etaBy`): by day under the Trickle that can be narrower than the ceiling, and under a Capacity budget `etaBy` may read
`memory` or `cores`, the part its Weight fills first. With no merged task yet (`avgTaskMinutes` null) show
elapsed only; `complete: true` → show the total instead ("completed in 2h 10m"); `timeline: null` → no timing
line at all.

**Pauses.** A paused rollout renders as paused, not stalled. `paused` → headline `PAUSED since <stamp>`, list
what's left as usual, and skip the stalled framing: the pause is intentional, so unlanded tasks are "waiting
for reinstate", not blockers. With `pausedFor: sign-off` the headline is `AWAITING SIGN-OFF since <stamp>` with
the waiting tasks (each gate-pending task, its pending gates verbatim; its queued dependants "waiting on it"):
the run finished everything else and closed, and the rest is Lachy's sign-off. `pause_requested` → `pause pending (draining)`: running task calls finish,
approved tasks integrate and merge, nothing new starts, and once nothing runs, awaits Integration or
integrates, the lead's next step stamps `paused:`. With `pausedFor: catch-up` either stamp is an Engine catch-up (execute
§ 4.5 *Engine catch-up*, ADR 0084 d5): the engine's own drain or move onto the Green tip, never a pause he made, so it
renders `CATCHING UP` and never `PAUSED` or `pause pending`. With `pausedFor: hand-over` either stamp is a Lead hand-over
(execute § 4.5 *Lead hand-over*, ADR 0085 d5): the lead drains at its second compaction and hands the queue to a fresh
lead, never a pause he made, so it renders `HANDING OVER` and never `PAUSED` or `pause pending`. With `pausedFor: quiet`
either stamp is a Stage quiet's pause (p69-4: the Chorus Stage drained it for a restart or Lunch, and reinstates it when
the quiet ends), never a pause he made: `PAUSED FOR A STAGE QUIET since <stamp>` under `paused:`, `pause pending
(draining for a Stage quiet)` under `pause_requested`.

**Room stop.** A standing room stop (§ 2's `stands`, exit 0) renders as a room stop, not a stall: headline
`ROOM STOP since <stamp>: awaiting the Stage's resume`, what's left listed as usual, and no stalled framing.
On the Chorus Stage the lead stopped each Workflow call at a step boundary for a Login at its line
(execute § Room stop), so its owner session (the lead that wrote it, which the tasks' `owner:` tags
name) shows no run in `/workflows` by design. Its tasks need not read running or integrating either: a call whose
row came in before its stop was reconciled, and the signal can come in a cool-down's `waiting` turn with nothing
in flight, so they may all await Integration, sit set aside or wait queued. While that session is alive (not
known to have ended) the room stop is a live queue whatever its tasks read and whatever `/workflows` shows:
action 10 matches it ahead of drift and every resume (11 to 13), and the Stage owes it the resume, so the
recommendation is to wait for it, never `/thread:execute` from here, because any loop entry, whoever opens it,
ends the room stop and resumes the stopped calls on a Login still at its line, and the Stage then sends nothing,
since its resume skips a lead that has launched work since. A lapsed one (exit 4) renders `room stop since
<stamp> lapsed: the owner's heartbeat re-enters`: it is a live queue the same way, and the owner session's
heartbeat re-enters *Cold resume* on its next tick, which ends it and resumes the stopped calls by handle, so
wait for that too. Under either, once the owner session has ended (the owner-session qualifier), nothing owes the
resume and the room stop is no live queue: action 10's or 12's resume applies as usual, and that *Cold resume*
ends it. A stamped pause comes first (action 8): the Stage's resume skips a paused lead, so the reinstate is
yours, and it ends the room stop as any loop entry does. A held one (§ 2's `stands` adds `held by the Stage`) stands
past 6 h while the Stage lives and is waited for like any standing one: its headline adds ` · held by the Stage`,
and once 6 h have passed its Moving line reads `stalled usage-limit`, because `moving` keeps that bound and Chorus's
Watchdog holds that stall while the Stage owes the resume, so that line is no stalled framing either. It lapses once
the Stage reads down or its hold's ceiling (a week) has passed.

**Owner-session qualifier.** It applies to a live queue: a running or integrating task with an `owner:`, or a
room stop, standing or lapsed, whatever its tasks read (*Room stop* above). A Workflow run is listed in
`/workflows` only in the session that launched it, and the `owner:` tag names that session. The lead's
background Integration commands (a verify, a RACE re-verify, the merge step, a backoff) are not Workflow runs,
so there a run means either. While one is in flight, that session's last `ROLLOUT-STATUS` line reads
`state=waiting`. "No run in `/workflows`" counts as evidence of a stall only when it was checked **in that owner
session**, or that session is known to have ended (every owner session, when there are several tags); under a
room stop only the session's end counts, since its run is gone by design. From any other session, status cannot
tell live from stalled: say so, and recommend checking the owner session first. A lapsed lease (`trickle.lease`,
§ 2) means no entry, tick or `next` for 45 minutes after its last write, or after the Mac's latest boot or wake if
later: evidence the lead stopped, never proof the session ended. While the owner session is alive, its heartbeat re-enters *Cold resume* on a
genuine stall (execute § 8); a closed terminal stops it, and another session resumes only once the owner
session has ended. **The RACE exception:** with a RACE re-verify in flight (§ 3), the owner session's answer
never leads to `/thread:execute`. If that session shows the `RACE: …` halt or no run, or has ended, the RACE
is undecided, and the next step is `/thread:repair [[<rollout>]]` (action 7), never `/thread:execute`:
`/thread:execute`'s *Cold resume* would only hold the lane on the RACE and halt `race` (`RACE undecided`) once
nothing else moves. A RACE revert in flight (§ 3) is the lead's own work too: the owner session finishes it, and
any entry's step 1.4 resumes it.

**Example report** (the live check on):

```
[[proj-rollout-2026-10-01]] — progress: 1/12 merged, 1 running, 1 integrating, 1 awaiting integration, 1 queued, 7 set aside (1 at Integration) — 5h 5m elapsed, ~32m remaining (rough)
Engine: snapshot 0123456789ab (0 ahead, 0 behind the Primary checkout at 0123456789ab)
Trickle: not Away · N 2 · 2/2 tasks running on this Mac (1 here, 1 in [[other-rollout-2026-10-01]]): full, new starts wait (a meant wait, never stalled) · away.json fresh until 2026-10-02T18:00:00Z

Merged (1)
  [[proj-merged]]           PR #1 (32m) · rung gone
Integrating (1)
  [[proj-integrating]]      PR #3 (open) · 15m in the lane · no Integration logged yet
Awaiting Integration (1)
  [[proj-awaiting]]         PR #4 · ready 2026-10-02T13:30+00:00 · rung opus-xhigh
Running (1)
  [[proj-running]]          owner execute-2026-10-02-ab12cd34
Queued (1)
  [[proj-queued]]           depends on [[proj-at-integration]] (blocked) · Weight 3 GB, 2 cores (built-in) · rung gone
Set aside (7)
  [[proj-at-integration]]   Integration conflict → the lead's automatic retry · integration: conflict unresolved in a.js · auto-retry 0/2
  [[proj-rejected]]         revise (automatic) → the lead launches it · revise: rejected at Integration re-review
  [[proj-revise-stopped]]   revise stopped → your decision, then hand-back, then a seeded revise · revise stopped: red after three iterations · auto-retry 2/2
  [[proj-review-blocked]]   review-blocked, rejected → the lead's automatic retry (one round raised) · Round 1: · auto-retry 1/2
  [[proj-plan-blocked]]     own run → your decision, then hand-back, then its own call · the plan judge wants the schema decided first
  [[proj-gate]]             gate → your sign-off, then approve-gates · spend: a paid API — cap USD 5
  [[proj-no-pr]]            own run (approved without a PR) → your decision, then hand-back, then its own call
Outside the count: 1 folded, 1 other.

Needs you (4)
  [[proj-gate]] sign off gated input: spend: a paid API — cap USD 5
  [[proj-revise-stopped]] set aside at its run (blocked, Blocker diagnosis run 1): hand back or defer → /thread:repair [[proj-rollout-2026-10-01]]
    → budget: 2/2 used
  [[proj-plan-blocked]] set aside at its run (plan-blocked, Plan-blocked feedback run 1): answer the question → /thread:repair [[proj-rollout-2026-10-01]]
    → asks: Which schema version does the export target?
  [[proj-no-pr]] set aside at its run (review, no PR): hand back or defer → /thread:repair [[proj-rollout-2026-10-01]]
    → approved without a PR: a code-writing review note with no pr: is repair's call

Drift:
  ⚠ [[proj-awaiting]] PR #4 is MERGED but the note says review → merged, never marked; /thread:repair runs resume
  ⚠ [[proj-running]] possible PR-less merge: PR #12 (head audit-fix/running) merged after its started: → /thread:repair escalates it
  ⚠ [[proj-queued]] rung drift: `rung: gone` is not on the ladder (built-in): its next call starts on the top rung opus-xhigh, and reconcile overwrites the stamp

Recommended next action: /thread:repair [[proj-rollout-2026-10-01]] (an open escalation, the possible PR-less merge, comes before waiting on the live queue)
```

A task whose lead yielded the origin lane (its `originWait`, ADR 0064) reads in the same group as
`[[proj-yielded]]          PR #5 (open) · waiting on the origin lane (o/r) since 2026-10-02T13:55:00.000Z · no Integration logged yet`.

Keep the whole report scannable: it's a glance, not a wall of text.

**Recommended action** — exactly one, the first that matches:

1. `superseded_by:` → `/thread:status [[<successor>]]`: the successor holds the unlanded tasks.
2. Named by another rollout's `supersedes:` (§ 1's reverse lineage) → never reinstate or resume it. The
   successor never ran: `/thread:schedule <project> --regenerate` finishes the supersede. It has run:
   `/thread:repair [[<rollout>]]`, which finishes schedule step 7.5's close-out on your confirmation. The
   close-out holds whatever this note's `protocol_version`; a note not at 5 whose successor never ran is refused
   by that schedule run, whose line names the remedy.
3. Predates the queue (`protocol_version` absent, `2` or `3`) → execute § 2's remedy: it is no longer migrated;
   stamp it `status: dropped`, which frees its open tasks, and settle each started task by hand.
4. Unsupported protocol version → report it; nothing runnable to recommend.
5. `incomplete` → `/thread:schedule <project> --regenerate`; on a `shape: serial` note, stamp it `status: dropped`,
   then `/thread:schedule --tasks <its tasks>` (§ 1's **Incomplete**).
6. Every task merged → "rollout complete: run the completion ceremony through `/thread:execute [[<rollout>]]`"
   (or "already archived"). When the note declares `completion_verifier:`, also print a `Completion verify:` line
   from the note's `## Completion verify log` (execute § 4.5 step 5): its last line, or `not run yet` with none.
   A `-> green`, `-> flake` or `-> red` line is decided; any other (`rerun` or a no-verdict one) is the ceremony
   waiting on the suite, which the lead's own `--run` owns while its turn reads `completion verify in flight`; a halt whose reason starts `completion verify` → `/thread:repair [[<rollout>]]`
   (its § 3f). When the note declares `release:`, also print a `Release:` line from the note's `## Release log` (execute § 4.5
   step 5, ADR 0089): its last line, or `not run yet` with none. A `-> green`, `-> red` or `-> held` line is decided
   (a red names its fix task); a `started` line with no end line is a release in flight, which goes on whatever its lead
   does, or one whose end nobody has recorded yet; any other is undecided, and the ceremony's next entry runs it again. No state of it needs repair by itself:
   a release no lead is waiting on → `/thread:execute [[<rollout>]]`.
7. An open escalation, an undecided RACE / UNVERIFIED or a possible PR-less merge →
   `/thread:repair [[<rollout>]]`, whatever the pause or the queue: repair records Lachy's decision in every
   mode (its § 1). Never reinstate or resume with `/thread:execute` until each RACE / UNVERIFIED task has its
   `RACE decided:` line: main holds a combination nobody verified, and the queue would only run around the
   held task. A possible PR-less merge gets a confirmed `pr:` only when no lead is live or under a
   stamped pause; while a lead is live repair records it only. A RACE re-verify in flight (§ 3) is not an
   open escalation: the lead decides it itself, so it waits under 9 or 10, and nobody asks Lachy mid-re-verify.
   Nor is a RACE revert in flight (§ 3): the lead finishes it, so it waits the same way.
   An unacked git-env trip (§ 3's Git-env trip flag) is an open escalation too → `/thread:repair [[<rollout>]]`,
   ahead of every reinstate or resume: only its § 3e ack, on Lachy's word, lifts the hold. So is an unacked Lane hold
   (§ 3's Lane hold flag) → `/thread:repair [[<rollout>]]`: only its lane-hold step's ack (3g, `lane-ack`), on Lachy's word, releases
   the lane; it holds only the lane, so it never blocks repair's hand-off.
8. `paused` → "reinstate with `/thread:execute [[<rollout>]]`". For drift independent of the pause, add
   `/thread:repair [[<rollout>]]`, which under a pause only records escalations and decisions and defers: it
   never hands back. With `pausedFor: sign-off` → "sign off each waiting gate (or /thread:repair to defer),
   then /thread:execute [[<rollout>]]; until then it is this project's one unfinished rollout on this repo" (execute's
   *Reinstate* runs the standing approval first, then `clear-pause`, which refuses while a gate is unsigned). With
   `pausedFor: catch-up` → "the lead is moving onto the Green tip; with no live lead, `/thread:execute [[<rollout>]]`
   finishes the move" (an Engine catch-up: its self-Reinstate cuts, adopts and clears it). With `pausedFor: hand-over`
   → "a fresh lead takes it: the Stage opens one from the Waiting list's `leads`, or start one in a new session with
   `/thread:execute [[<rollout>]]`" (a Lead hand-over: the fresh lead's entry is its Reinstate; the session that handed
   it over never reinstates it). With `pausedFor: quiet` → "the Stage reinstates it when its quiet ends; if the quiet is
   over and it still stands, `/thread:execute [[<rollout>]]`" (a Stage quiet's pause, p69-4: its Reinstate moves as his
   hard pause's does).
9. `pause_requested` → "the live lead drains it; nothing to do." With `pausedFor: catch-up` → "the live lead drains it
   for an Engine catch-up; nothing to do." With `pausedFor: hand-over` → "the live lead drains it for a Lead
   hand-over; nothing to do." With `pausedFor: quiet` → "the live lead drains it for a Stage quiet; nothing to do." Repair may only record escalations and
   decisions, or defer. Check `/workflows` in the owner session (`<owner tag>`): if no run shows there, that
   session has ended, or no task carries an `owner:`, nothing is draining it, and
   `/thread:execute [[<rollout>]]` resumes the drain (*Cold resume*: its `next` integrates what awaits,
   starts nothing and stamps `paused:`). Under a room stop, standing or lapsed (§ 4's *Room stop*), "no run" is
   no evidence while its owner session is alive: a standing one waits for the Stage's resume, which drains it, and
   a lapsed one for the owner's heartbeat, whose *Cold resume* drains it; never `/thread:execute`. The RACE
   exception (the owner-session qualifier): if a RACE
   re-verify was in flight, the same answer makes it undecided, so the next step is
   `/thread:repair [[<rollout>]]` (action 7), never `/thread:execute`.
10. A live queue → "wait for the run; don't resume from here." A room stop, standing or lapsed, is one while
    its owner session is alive, whatever its tasks read and whatever `/workflows` shows, even when no task reads
    running or integrating (§ 4's *Room stop*): a standing one → "wait for the Stage's resume", never `/thread:execute`,
    which would end the room stop on a Login still at its line; a lapsed one waits for the owner's heartbeat.
    Otherwise check `/workflows` in the owner session
    (`<owner tag>`): if no run shows there, or that session has ended, `/thread:execute [[<rollout>]]` resumes
    (*Cold resume*). Checked from any other session, "no run" proves nothing. A RACE re-verify in flight
    (§ 3) waits here too, as the lead's own procedure. The RACE exception (the owner-session qualifier)
    applies to it: once the owner session shows the `RACE: …` halt or no run, or has ended, the next step is
    `/thread:repair [[<rollout>]]` (action 7), never `/thread:execute`. A merge hold (the Review
    required flag) waits on you, not the run: "approve PR #N", and the lead merges on its next tick.
    Meanwhile, the live lead re-enters a set-aside task by itself only when `inputs` reads `autoRevise: true` (the
    seeded revise), `autoRetry: true` or a pending `autoRetryAfter` (its automatic retry, now or once the
    cool-down ends), when it descopes a `plan-blocked` task the notes settle, once, or when `answerRecorded` holds
    a `hand-back` answer and `humanFix` is null (its *Recorded answer*, execute § 4.5), and restarts it. Every other
    set-aside task is never re-entered by the live lead itself, except a recorded `hand-back` answer (`humanFix`
    null), which its *Recorded answer* hands back: it is a Needs you item, or a Drift line routes it. A `plan-blocked`
    one whose descope the verb refused (exit 3) is repair's too: the refusal is recorded, so its verdict reads
    `autoRetry: false` and its `humanFix` reads `decide scope or defer`. One plan-blocked again
    after an automatic descope (a `## Scope decision (automatic)`, no `descope_armed:`) is always Lachy's decision,
    never a silent hand-back. So, with a Needs you item, a set-aside task the Needs you block leaves to its Drift
    line, or a `plan-blocked` set-aside, add `/thread:repair [[<rollout>]]`: its live-queue mode asks you those
    and hands each back on your answer, records a gate sign-off and asks the descope the verb refused or the block
    after a descope, without touching the run.
11. Any drift flag but a Rung drift, a refused ladder, an unresolved ceiling or refused rollout settings, or a
    set-aside task that is a Needs you item (a non-null `humanFix`, an `awaiting repair` or `left` answer included)
    or a `plan-blocked` one (repair § 3 judges its descope first) → `/thread:repair [[<rollout>]]`.
12. Awaiting Integration, a handed-back running task (no `owner:`), an `autoRevise: true` set-aside, an
    `autoRetry: true` or cooling set-aside (the lead's automatic retry re-enters it; a `plan-blocked` one is
    action 11's), a recorded `hand-back` answer whose `humanFix` is null (`answerRecorded`: the lead's *Recorded
    answer* hands it back), a free slot, or a PR hold that waits on its merge (§ 3's Hold until: the lead waits and
    releases it itself), with no lead live → `/thread:execute [[<rollout>]]`. A CLOSED or unreadable hold is
    Lachy's edit to the note's `hold_until`, named ahead of this resume, never routed to `/thread:repair`. A room stop,
    standing or lapsed, whose owner session is alive is a live lead whatever its tasks read (§ 4's *Room stop*):
    action 10 matches it first, so this resume never runs under one; a standing one waits for the Stage's resume,
    a lapsed one for the owner's heartbeat.
13. Nothing started → `/thread:execute [[<rollout>]]` to start. Under § 1's **Start stamp** (the
    frontmatter's first top-level `start:` reads `unattended`) → "waiting for the Chorus Stage (Start when
    ready): it starts the lead in the Project root once the note is runnable", and name
    `/thread:execute [[<rollout>]]` only as the way to start it by hand now. Outside a Chorus Stage nothing
    acts on the stamp, so the note waits as Not yet does. A rollout `holdUntil` that holds does not stop the
    start: the lead it starts waits on the merge (`HELD until <pr> merges`) and releases itself. An approved
    queue (§ 3's Hold until, a non-null `onMerge`) is started the same way, and its lead regenerates it at the
    merge. Under § 3's **Approved queue, unstamped:** flag → `/thread:execute [[<rollout>]]`: the chain that
    wrote it died or stopped before its start stamp.

**A refused ladder.** The Ladder refused flag reorders nothing: whichever action matches, from 7 to 13, gets
the fix first: "fix `<ladder.source>` (<ladder.error>) first: execute halts `ladder file refused` at each call's
start until it reads". Status never routes a refused ladder to `/thread:repair` on its own account, because
repair never edits the file; another flag still sends the rollout there under action 11, carrying the fix.
An unresolved ceiling and refused rollout settings are handled the same way: they reorder nothing, add their
fix ahead (§ 3's fix for the flag's cause: the note's stamp, the file at its named line, or a stamp because the
Project root is gone), are never routed to `/thread:repair` on their own account, because repair edits neither
the rollout note's settings nor the file, and action 11 skips them.

**Precedence.** The order is the precedence, with no override on top of it. Lineage (1, 2) comes before the
version (3, 4): a legacy note that a successor's `supersedes:` names needs its close-out, which the version's
`status: dropped` would skip. An open escalation (7)
comes before every reinstate, wait and resume (8 to 13), so status never sends an undecided RACE to
`/thread:execute`. A RACE re-verify in flight is not yet undecided, so it waits (9, 10) instead of escalating.
The RACE exception routes it to repair, never to a resume, once it turns undecided. A room stop needs no
override either: while its owner session is alive it is a live queue (10) whatever its tasks read, so it waits
ahead of drift and every resume (11 to 13), a drain under it waits too (9), and only an open escalation (7) and
a stamped pause's reinstate (8) come before it. A refused ladder adds its
fix ahead of whichever action matches and moves none of them, and so do an unresolved ceiling and refused
rollout settings. Offline, every resume or reinstate
recommendation carries § 3's caveat.

### 5. A serial chain

A `shape: serial` note (§ 1's **Shape**) is a chain of **Legs** (CONTEXT.md, ADR 0040), not a queue: §§ 2–4 do not
apply, and nothing here is cross-checked live (a chain has no PRs, no worktrees and no lead). Its one read, a pure
read with no lock, no network and no git:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py status --rollout <rollout-note>
```

leg.py's header defines every key it prints: the chain states, the stall, the restart and its blocker, and the
dependants. Exit 1 means the note is gone or not serial: report its `error`. Render the report from that JSON alone:

- **Headline.** `[[<rollout>]] — serial chain <chain>: <progress.done>/<progress.total> done`, plus `Leg <openLeg>
  open`, `HALTED at Leg <halt.leg>: <halt.reason>`, `INCOMPLETE: <note.incomplete>`, `superseded by
  [[<note.supersededBy>]]` or `archived` (`note.archived`) when they apply.
- **Legs.** One line per `legs` entry: `Leg <n> <alias> from <folder>`, `<began>` to its `closedStamp` (or `open`),
  its `outcome`, its done and set-aside tasks, `took over from Leg <tookOver>` and its `handover` when set. A lost
  Leg shows its `lastAt`, its own last line.
- **Queue.** The `rows`, one line each, grouped: **Done** (`state` done, with its `leg`); **Claimed** (`state`
  running, with its `owner`; none means a hand-back's re-entry, which the next Leg claims); **Queued** (`state`
  queued, with `held` when set, else "next"); **Set aside** (`state` set-aside, with `setAside.status`,
  `setAside.summary`, where it re-enters (a gate: Lachy's sign-off; a block: a hand-back or a defer, both
  `/thread:repair`'s § 7 (b)) and its `dependants`, "[[b]], [[c]] wait on it"). A footer sentence lists the rows
  outside the count: each `deferred` row (deferred out of the chain, live or archived) and each `missing` one (its
  note not found, held), e.g. `Outside the count: [[x]] deferred, [[y]] missing.`
- **Smoke list.** The `smoke` entries: the next Leg re-runs each one's Verify, and `why` says why. With none, no
  block.
- **Needs you.** `needsYou`, verbatim, one per line under `Needs you (<n>)`; with none, no block.
- **Waiting list** (ADR 0076, P44-4), from `listed` and `unlisted`: `on the Waiting list: the Stage opens Leg
  <restart.leg> when there is room` when `listed` is true; else `not on the Waiting list: <unlisted>` (for a chain
  never stamped, `no start: unattended`, a plain line: off the Chorus Stage nothing lists a chain, and its Leg is
  pasted). No block for a terminal chain.
- **Stall.** When `stall` is set: each claimed task with its owner and its Leg's outcome, then `stall.why`.
- **Restart.** When `restart` is set: `Leg <restart.leg>` in `restart.launch` (or "any launch, from
  `restart.cwd`" when `restart.anyLaunch`), its `task` (null with no `anyLaunch`: its `tldr`, which names the land
  review that Leg opens for, p80-2), "take-over" when `restart.takeOver`, and "blocked by
  `<restart.blockedBy>`" when set. A `surface held by [[<B>]] (<token>)` blocker (ADR 0060) reads "waits its turn:
  [[<B>]] now holds <token>, which Leg <restart.leg> writes", and `surface re-check failed: <line>` is shown as it is.
  With `restart.cycle` set (ADR 0090 d3; CONTEXT.md **Hold cycle**), that blocker reads "a hold cycle: [[<a>]] and
  [[<b>]] wait on each other; no wait ends it: `/thread:repair [[<rollout>]]`" instead, naming each chain it lists.
  A `closing Leg <N> (session <id>)` blocker reads "Leg <N> is still closing (its /thread:close writes the hand-over
  last), or died there" (P44-4).
  `surface re-check unanswered: <why>` is status's own 60 s read, with no retry, on a busy Mac. begin retries longer
  (60 s, then 180 s) and writes nothing on a begin wait, so `/thread:execute [[<slug>]]` once the Mac is quieter is the
  remedy (or `/thread:repair [[<slug>]]`, whose § 7 (e) restarts it).
  A stand has five causes (ADR 0067 d4), each with its own remedy: [[<B>]] comes first (by rank: a chain that has
  begun before one that has not, then its estate rank, then the first to begin, else the earlier schedule or the slug
  order: ADR 0067 d9) and holds an unlanded row (in Chain copies, a done row it has not yet landed: ADR 0067 d3) on
  that place, where between two chains in Chain copies a code file counts only as a row in progress or a done row not
  yet landed, and only while [[<B>]] has no open Leg (with one open, they meet at claim by rank, so the blocker clears
  once [[<B>]]'s Leg opens: run [[<B>]]); or, when either
  chain works that checkout in place (no `chain_copies:`), [[<B>]] comes first and still has unlanded rows in a
  checkout this Leg works, even when the two share no file (the commonest: a never-begun lower-slug chain that nobody
  starts blocks a higher-slug one this way, so name "run [[<B>]] or stamp it `status: dropped`"); or [[<B>]]'s open
  Leg writes that place or (when either chain works it in place) works that checkout; or [[<B>]] was scheduled on a
  place this chain released while it was stuck (ADR 0060's yield); or [[<B>]]'s chain is unreadable, so it holds its
  whole claim (fail closed: `/thread:status [[<B>]]` names why; fix its note). Two chains in their own Chain copies
  (ADR 0067 d2) never stand at checkout level: they meet only file to file.
  A `chain copy missing: <C> (…)` blocker reads "its Chain copy <C> is gone: run the command the blocker names (it
  remakes the copy on its branch, its commits kept), then start Leg <restart.leg>"; a `chain_copies: <why>: fix the
  note` blocker is shown as it is. In a chain with `chain_copies:`, `restart.cwd` and
  `restart.launch` are already inside the copy: print the launch line as it is, never the alias itself.
  Its `prompt` is printed, fenced, only where an action below hands it to Lachy. A restart whose fresh Leg would
  only wait on another chain's code file (`restart.task` a row `next` reads as a `wait`, ADR 0067 d9) is still a
  restart: the Leg begins and waits at claim, inside its turn. A serial `next` of action `wait` with kind `capacity` or
  `quota` (ADR 0067 d8: Capacity is in force and the Mac has no room for one more task, or its Login is inside its
  line) renders "waits for room on the Mac: <why>" (or "waits on its Login's quota: <why>"): a meant wait, nothing to
  do; its Leg's turn ends `waiting` and its own background wait wakes it.
- **Rank** (ADR 0067 d9), from `rank`: `estate rank <stamp.n> (<stamp.at>)`, or `unstamped` (a WARN line when
  `rank.warn` is set), then, in a chain with `chain_copies:`, its place `pos` among the copied chains and `lifts`, each
  `standing` line as `<kind> on [[<task>]] since <at>`, and each `contention.held` row with its `why`. No block for a
  note with no `chain_copies:`.
- **Hold** (ADR 0060), from `hold`. Scope `stuck`: `Holds only <held>` with the `rows` that hold them (each `[[slug]]`
  with its `state`, and its `holds`: a row whose `holdsWhy` is set reads `holds <holds|nothing> (<holdsWhy>)`, a set-aside
  row holding only what of its work still stands, ADR 0090 § p71-2), then `Released <released>` when it is not empty,
  ending `, less the held files` when a `held` place lies inside a released one (`released` is the claim less `held`
  by exact token, so a narrowed row's folder is listed whole): other chains and parallel runs may use those places now. A code file a set-aside row holds binds a chain's smoke
  list, a parallel run and a new schedule, never a copied chain's own row, which meets it at claim by rank. On resume the
  chain reclaims them, and waits its turn for any that another rollout took meanwhile. Scope `whole`: `Holds its whole
  claim (<held>)`, plus `hold.why` when `hold.warn` is set (a stuck chain that failed closed).
  Then one line per `hold.waits` entry (ADR 0090 d1, d2: what each row not done waits on), by its `kind`:
  - `task` with `rollout` set: `[[<row>]] waits on [[<on>]] (<why>), which [[<rollout>]] is building`;
  - `task` with `rollout` null and `why` `open`: `[[<row>]] waits on [[<on>]]: nothing is building it:
    /thread:schedule --tasks <on>`;
  - `task` with `rollout` null and any other `why`: `[[<row>]] waits on [[<on>]] (<why>), which no live rollout holds`;
  - `fix`: `[[<row>]] waits on its fix [[<on>]]`;
  - `broken`: `[[<row>]] depends on [[<on>]] (<why>): a broken dependency, which never lands: fix the row's depends-on
    or defer it: /thread:repair [[<rollout>]]`.
  With `hold.onlyWaits` true and an entry whose `rollout` is another chain, one more line (this chain's JSON alone
  cannot see the other side of a cycle): `If [[<that rollout>]] is itself passed over as held by this chain, the two
  wait on each other and no wait ends it: /thread:status [[<that rollout>]] names the hold cycle and its remedy`.
  (A chain stamped with an engine from before p71-1 names it nowhere in its own status: the cycle's `hold-cycle` item
  on the needs-you list does, with the remedy by hand, ADR 0090 d3.)
  No block for a terminal chain.

A terminal chain (`complete`, `dropped`, `superseded` or `incomplete`: `begin` refuses each) has no Leg to act next,
so leg.py prints it no `restart`, no `next` and an empty `smoke`: its report has no Restart and no Smoke list.

**Recommended action** for a serial chain: exactly one, the first whose `chain` matches.

- S1 `complete` → "chain complete" (or "already archived"): nothing to run.
- S2 `dropped` or `superseded` → nothing runs it; a superseded one → `/thread:status [[<note.supersededBy>]]`.
- S3 `incomplete` → stamp it `status: dropped`, then `/thread:schedule --tasks <its tasks>` (§ 1's **Incomplete**).
- S4 `paused` → "a serial note is never paused: delete its `paused:` (and `pause_requested:`) line, then
  `/thread:execute [[<rollout>]]`". Report only.
- S5 `halted` → `/thread:repair [[<rollout>]]`: the halt's evidence, and its clearing on Lachy's word.
- S6 `restarting` → by `restarted.how`: `pending` → wait, a repair is starting Leg `<restarted.leg>`; `started` →
  wait for that Session (`restarted.started`); `listed` → "on the Waiting list: the Stage opens Leg
  `<restarted.leg>` when there is room" (P44-4; with `listed` false, its `unlisted`); `manual` →
  paste `restart.prompt` in `restart.launch`, or any launch
  from `restart.cwd` when `restart.anyLaunch`. From another session, check the Chorus Stage first, and only if that
  session is gone run `/thread:repair [[<rollout>]]`.
- S7 `live` → with `listed` true (its Leg lease lapsed: its session died without closing, P36-15), "on the Waiting
  list: the Stage takes Leg `<openLeg>` over as Leg `<restart.leg>`; nothing to start by hand"; else "Leg `<openLeg>`
  is live: check that session first; if it is gone, `/thread:repair [[<rollout>]]` takes it over" (with `listed`
  false, its `unlisted`: a room stop's parked Leg reads `open Leg <K>, room-stopped`, and the Stage's re-send resumes
  it).
- S8 `awaiting-successor` → by the last Leg's `handover`: `started <id>` → wait for that Session, or check it;
  `listed` → "on the Waiting list: the Stage opens Leg `<restart.leg>` when there is room" (P44-4; with `listed`
  false, its `unlisted` and `/thread:repair [[<rollout>]]`); `manual …` (a manual hand-over keeps the chain off the
  Waiting list, stamped or not) → paste `restart.prompt` in `restart.launch` (or any launch from `restart.cwd` when
  `restart.anyLaunch`), or `/thread:repair [[<rollout>]]`, which asks whether it was pasted; no hand-over line →
  "Leg N is still closing (its /thread:close writes the hand-over last), or died there: check that session first;
  only if it is gone, `/thread:repair [[<rollout>]]`".
- S9 `completable` → "`/thread:execute [[<rollout>]]` from `restart.cwd` (the last Leg's folder), or any folder but
  this plugin's own checkout (begin refuses it, ADR 0040): a Complete Leg works no row"; with `listed` true, "on the
  Waiting list; nothing to start by hand" (P44-4).
- S10 `stopped` → `/thread:execute [[<rollout>]]` as `restart.launch` when you want it to go on (with no `restart`,
  only set-aside rows are left: S12's repair). A `stall` here is the stopped Leg's claim: that Leg's `begin`
  inherits it, so its needs-you item's `/thread:repair` would start the same Leg. A Leg stopped by a stalled rank
  wait (`rank wait: …`) whose restart reads `surface held by [[<B>]]`, on a holder with no open Leg, starts once
  [[<B>]]'s Leg opens.
- S11 `stalled` → `/thread:repair [[<rollout>]]`.
- S12 `stuck` → `/thread:repair [[<rollout>]]`: sign each gate, hand back a block, or defer it with its dependants.
  Meanwhile it holds only the surfaces its Hold block lists (ADR 0060), so other rollouts carry on beside it. With
  `hold.onlyWaits` true (ADR 0090 d1: every row left only waits on tasks that can land), "waiting on <each
  `hold.waits` `on`>: nothing is yours; it is listed again by itself when they land" instead (a chain not stamped
  `start: unattended` is begun by `/thread:execute [[<rollout>]]` then), and the Hold block's hold-cycle pointer when
  it applies. A `broken` entry is a broken dependency: `/thread:repair [[<rollout>]]`.
- S13 `not-started` or `ready` → `/thread:execute [[<rollout>]]` as `restart.launch` (with `listed` true, "on the
  Waiting list; nothing to start by hand", P44-4); with `restart.cycle` set, `/thread:repair [[<rollout>]]` instead:
  a hold cycle, which no wait ends (ADR 0090 d3), so it never waits its turn; otherwise, with `restart.blockedBy`
  `surface held by [[<B>]] (<token>)`, the chain waits its turn (whichever cause, ADR 0067 d4): wait for [[<B>]] to
  land its rows there, or for its open Leg to close when the line names one (`/thread:status [[<B>]]`), then run it;
  on a code file between two chains in Chain copies held by a [[<B>]] with no open Leg, it clears once [[<B>]]'s Leg
  opens (ADR 0067 d9).
- S14 `idle` → "nothing to run until `next.until`" (p60-5: only rows their `scheduled:` date holds are left, and
  nothing is set aside): off the Waiting list until that date in Melbourne, from which it reads `ready` (S13) by
  itself. Nothing is yours.
- S15 `empty` → `/thread:repair [[<rollout>]]`: every row has left the chain (each deferred out of it, folded or
  dropped: ADR 0090 d4), so it holds nothing and no Leg will ever run it; repair's § 1 stamps it `status: dropped`.

The order is the precedence, as § 4's is: a lineage or an incomplete note stops everything, a halt comes before any
restart, and a Session that may still be live (a pending or started restart, an open Leg, a closing Leg, a started
hand-over) is checked before anything starts another, so two Legs never run one chain.

## The Watchdog's reading (ADR 0048)

A dead lead, a dead session, a Mac restart and a usage limit hold nothing: they simply stop. The Watchdog notices a
rollout with work it could do and nothing moving, from outside the rollout's session. It has two layers: this repo
ships the reading, and Chorus's Companion polls it and recovers (resuming the lead, a Login with headroom, a cold
resume, `/thread:repair`: Recoveries and Logins are Chorus's). The Watchdog is Chorus's Companion alone: with Chorus not
running nothing watches, and a stall is read when Lachy runs /thread:status (ADR 0075 d2, d5).

**The verb.** `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py moving --rollout <rollout-note>
[--tasks-dir D] [--now ISO] [--stall-after MIN] [--gh-bin gh]` prints one compact JSON line, `{rollout, verdict, cause,
reason, lastEvent, ageMinutes, stallAfter, until, work: {running, lane, start, halt, reentry, coolDown, capHeld}}`. It is
read-only and guard-exempt (any root reads any rollout), writes no bytecode, and exits 0 for any verdict, 1 for a lost
look (`ERROR: moving: <why> (a lost look, never a stall)`: the note, the Run record or `next` unreadable), 2 on usage
(`--stall-after` outside 1 to 1440). Its algorithm's one copy is reconcile-rollout.py's module docstring (`moving`).
- `moving`: work the lead could act on now (a running task, a start, a moving Integration lane, a re-entry step 1.2
  would take, `halt: complete`) and a life sign within `--stall-after`. The lane the lead holds for a RACE re-verify, or
  its landing tail, is work too (the Run record's open lane on the undecided RACE's task): a re-verify in flight never
  halts on its own task, so a live one reads `moving` and a dead lead's reads `stalled`. The third `noslot`'s
  `free-lane` closes it, and the RACE left to Lachy then reads `you`.
- `stalled`, its cause `silent` (no life sign within the bound), `mac-restart` (a boot came after the last life sign),
  `usage-limit` (a usage-limit stop is open: a room stop past its 6 h bound included) or `halt` (an open halt holds
  more than it threatens: work appeared beside a halt that is not on execute § 7's *Whole-rollout halts kept*).
- `waiting`, its cause the meant wait: `sign-off`, `paused`, `catch-up` (an Engine catch-up drained or moving, p54-14,
  or a Speed fix hold's catch-up wait, p54-19),
  `hand-over` (a Lead hand-over drained and unfinished, opened by a fresh lead, or listed and unopened, p55-5),
  `room-stop`, `not-started`, `merge-hold`,
  `regenerating`, `surface-wait` (P41-3), `leg-wait` (a serial note's waiting Leg, below), `cool-down`, `heat`, `quota`
  (ADR 0067 d8), `away-cap`, `trickle`, `last-start`, `scheduled` (p60-5: a task held until its `scheduled:` date,
  `until` that date's Melbourne midnight), `approved-queue`, `pr-hold`, or `you`
  (Lachy's: a kept whole halt, an end-of-run verdict, `next` refusing the rollout).
- `skip`: a superseded, done, dropped or archived rollout, and a serial one but for its waiting Leg (below).

**A serial note's waiting Leg** (ADR 0075 d5, P41-4). A serial note runs as Legs, which write no Run record, so
`moving` reads only one thing on it: an open Leg (the `## Leg log`'s latest began Leg with no `closed:` line) whose Leg
lease (`skills/execute/away.md` § Capacity; `leg.py` writes it) reads `waiting: true`. A Leg's turn end writes that
when it ends waiting (a review in flight, a Capacity or quota wait, a completion verify or a release in flight, a room stop), and
a Capacity wait writes it again at its own start and every 10 minutes. Its silence runs from the latest of the lease's write, the Mac's
wake and its boot: `waiting leg-wait` (`Leg <n> waiting since <write> (session <id>)`, `until` the instant it turns
`stalled`) while it is within `--stall-after`; `stalled` once it passes `--stall-after` (`silent`, or `mac-restart`
when a boot came after the write), or once the lease reads lapsed (its 180 minutes, `LEG_WAIT_LAPSE`: the Leg's session
is gone), whatever the bound. `lastEvent` is the lease's write, and `work` stays empty. Every other serial note stays
`skip`, its cause unchanged: no open Leg (a chain on the Waiting list, ADR 0076, which the Stage starts), no lease, an
unreadable one, or one with no `waiting` (a Leg mid-turn). So the Companion can recover a waiting Leg whose session
died (Chorus's Watchdog sends `/thread:execute [[<slug>]]`, whose begin resumes the Leg or begins the next).

`lastEvent` is the last life sign (every heartbeat tick's `lead-entry` and every verb the lead runs), `ageMinutes` the
minutes since it; the silence is measured from the latest of it, the Mac's last wake and its last boot. The default
`--stall-after` is **45** minutes: two missed 20-minute heartbeat ticks and some slack. It is a lead's lease's lapse
(`skills/execute/away.md` § The Trickle, *A lead's lease*; reconcile-rollout.py's STALL_AFTER_MIN reads LEASE_LAPSE),
and both count from the latest of the last sign, the Mac's wake and its boot. Under `halt: regenerate` the bound
is **120** minutes from the last life sign instead (the Approved-queue route's one foreground turn writes none).

***Which waits silence judges*:**
- judged by silence, because the lead's own heartbeat is what ends them:
  - every reading with work (`moving` turns `stalled` past the bound);
  - `merge-hold` (at `--stall-after`: heartbeat clause (6) or his go-ahead releases it, and `next` cannot see an
    approval, so a dead lead's merge hold is a stall);
  - `regenerating`: 120 min from the last life sign, judged in place of stall-after whatever else runs beside it, so a
    dead lead under a regenerate is caught at 120 min, never 45;
  - `surface-wait` (at `--stall-after`: the lead's heartbeat re-runs the Surface re-check at each tick, so a dead lead's surface wait is a stall);
  - `leg-wait` (at `--stall-after`, from its Leg lease's last write rather than the Run record, or at the lease's lapse:
    only the Leg's own session ends its wait, so a dead session's wait is a stall);
  - `catch-up` (at `--stall-after`: an Engine catch-up drained or moving; the lead's own turn makes the move, so a dead
    lead's catch-up is a stall), and a Speed fix hold's catch-up wait (`catch-up wait: …`, execute § 4.5 step 1.6: the
    lead's heartbeat runs the catch-up that ends it);
  - `hand-over` (at `--stall-after`: a Lead hand-over drained and not yet finished, or finished and opened by a fresh
    lead; a lead's own next turn is what ends it, so a dead lead's is a stall). A listed hand-over no fresh lead has
    opened is no lead's turn (the Stage owes it a fresh lead, and Chorus owes an ended lead no resume): `waiting
    hand-over` with `until` its `paused:` plus 45 minutes, then `waiting you`; a manual one is `waiting you` at once;
- judged by its own bound: `room-stop`, 6 h from its stamp, then by silence as `usage-limit`;
- judged by a condition `next` or the clock reads live, never by silence: `cool-down`, `heat`, `quota`, `away-cap`, `trickle` (a
  cap-held seeded revise included), `last-start`, `scheduled`, `approved-queue`, `pr-hold`. Once the condition clears, the work it
  held joins the reading and silence judges it. `quota` is the lead's Login, never the reader's: `moving` runs `next`'s
  dry run with the Login the lead's own lease names (`login`, `skills/execute/away.md` § Capacity), and only while that
  lease holds (fresh, or a room stop under its 6 h bound); a lapsed, missing or loginless lease reads no quota, so a
  dead lead's quota-held rows read as work and turn `stalled` past the bound, and the Companion recovers it;
- never judged by silence, because it is his act or no lead runs:
  - `paused`: a stamped pause, or a soft pause `next` reads as drained (`halt: paused`). A soft pause behind a lane
    verdict is not drained (the note keeps `integrating:`) and reads `you` with the lane's reason, so the ack owed is
    never hidden; under a stamped pause the `LANE HOLD` headline carries it. A Stage quiet's pause (p69-4) is `paused`
    too, its reason `paused for a Stage quiet` in place of `paused at user request`;
  - `sign-off`;
  - `not-started`;
  - `you` (after a halt the heartbeat is deleted).

**What `stalled` means, and what it never licenses.** A lead whose life signs come at most `--stall-after` apart never
reads `stalled` through silence: a Claude lead idling at `waiting`, a merge hold included, writes a `lead-entry` on
every 20-minute heartbeat tick. Under `halt: regenerate` it reads `regenerating` only while the Approved-queue route's
single foreground turn ends within 120 min of the last life sign; 120 min is one harness step, not a bound on the
route. What does not hold: the route past 120 min, a lead blocked on an open question, a Codex session-driven
`--gated` run (no heartbeat; its verify and merge-task run in the foreground), a waiting Leg whose review,
completion verify or release runs past `--stall-after` (its turn end writes the lease once, and nothing renews it until the
notification), and a Leg's room stop past `--stall-after` (it writes nothing to the note, so it reads `stalled silent`
while the Stage still owes its resume; the parallel reading holds a room stop to its 6 h bound, execute § Room stop):
each reads `stalled` against a live session. So `stalled` is a reason to look, never by itself a
reason to start a second lead. The Companion first
confirms that the Session has no running Turn and is not waiting on the listener (Chorus `list_sessions`); no rollout
notifies (ADR 0075 d2), and status starts nothing. A meant wait the verdict fails to name changes only `waiting`'s
cause, never `moving` or `stalled`.

**Reason → verdict.** Each `reason="…"` execute's halt guard and turn end write (execute § 4.5 steps 1.5 and 1.6, its
wait clauses included, *Merge hold*, *Lane hold*, *lead-integrate's exit 2* and § Room stop item 8), and what `moving`
reads beside it:

| Execute's reason | `moving` |
|---|---|
| `<autoRetryClass> cool-down: [[<slug>]] retries at <autoRetryAfter>` | `waiting cool-down`, `until` the earliest |
| `heat: the Mac is hot (<heat.name>)` | `waiting heat` |
| `quota: <login> is inside its line` (the quota hold, ADR 0067 d8: the lead's Login inside its line while Capacity is in force) | `waiting quota`, the Login the lead's lease names while it holds, never the reader's |
| `trickle: <trickle.running>/<trickle.limit> tasks running on this Mac` | `waiting trickle` |
| `away cap: <trickle.running>/<trickle.awayCap> tasks running on this Mac` | `waiting away-cap` |
| `last start: held until the Morning at <trickle.morning>` | `waiting last-start` |
| `last start: held until the expected return at <HH:MM>` (p65-4: toward an expected return off the Morning's hour) | `waiting last-start`, `until` that return |
| `scheduled: [[<slug>]] waits for <date>` (p60-5: a task held until its `scheduled:` date) | `waiting scheduled`, `until` that date |
| `held until <pr> merges` | `waiting pr-hold` |
| `origin lane: waiting on <owner/name> behind [[<rollout>]]` (another project's Integration on the origin, ADR 0064) | `moving`, judged by silence: its task awaits Integration, lane work |
| `approved queue waits: <onMerge.why>` | `waiting approved-queue` |
| `surface wait: <surfaceWait.why>` (§ 4.5's Surface re-check refused, `[[<x>]] writes <token>`, or went unanswered, `surface re-check unanswered after <n> s`; `next` launches nothing until a check passes) | `waiting surface-wait`, judged by silence |
| `catch-up wait: [[<release>]] (<phase>) landed; held for the Engine catch-up until <until>` (a Speed fix hold's held task waiting for the rollout's Engine catch-up) | `waiting catch-up`, judged by silence |
| `gated: awaiting merge approval for [[slug]] (PR #N)`, `review required: approve PR #N (<url>)` (*Merge hold*'s `<hold reason>`) | `waiting merge-hold`, judged by silence |
| `room stop: stopping calls at a step boundary`, `room stop: nothing mid-step, awaiting the Stage resume` | `waiting room-stop` |
| `lane held: the shared checkout changed`, `lane held: RACE undecided: [[slug]]`, `lane held: <cause> on [[<slug>]]` (other work moves, the lead's own RACE re-verify or its landing tail included) | `moving`, judged by silence |
| `release in flight`, `release: stopped` (execute § 4.5 step 5's release step, ADR 0089: the heartbeat's next tick re-enters) | `moving`, judged by silence |
| `paused at user request` | `waiting paused` |
| `lead hand-over: <n> still in flight` (execute § 4.5 step 5's `hand-over` arm waits on a call /workflows still lists) | `waiting hand-over`, judged by silence |
| `handed over: listed on the Waiting list for a fresh lead` (a `done` line: the session's part is done, the rollout's is not) | `waiting hand-over`, `until` its `paused:` plus 45 minutes, then `waiting you`; opened by a fresh lead, judged by silence |
| `lead hand-over: start a fresh lead with /thread:execute [[<slug>]]` (the manual finish) | `waiting you` |
| `superseded by [[<supersededBy>]]` | `skip` |
| `RACE undecided: [[<slug>]]`, `lane held: <cause> on [[<slug>]]`, `git-env trip: the shared checkout changed` (a lane trip), `hold_until needs you on [[<note>]]: <pr> closed unmerged`, `hold_until needs you on [[<note>]]: unreadable`, `the rollout links no task` (end-of-run verdicts) | `waiting you`; `stalled halt` once work appears beside it |
| lead-integrate.py failed on [[slug]], lane hold not written on [[<slug>]]: <its ERROR line> (kept whole) | `waiting you`, work or none |

**Polling.** The suggested Companion poll is every 5 minutes; the cadence is Chorus's. A poller may skip a rollout whose
Run record changed within the threshold: a silence stall is never held back by that, but a halt stall's notice (the Stop
hook's fresh halt line) can be delayed by up to the threshold.

## Loopable

Status is read-only, so it's safe to run under the built-in `/loop` as a rollout watchdog:
`/loop 45m /thread:status [[<rollout>]]` during a long rollout catches drift and merged-never-marked tasks
early instead of days later. When a looped status finds the rollout `done`/archived, say so and stop the loop
(a dynamic loop ends by not rescheduling; a fixed loop needs `/loop stop`): don't keep polling a finished
rollout. The loop watches and recommends; it never triggers `/thread:repair` or `/thread:execute` on its own.
See execute's §8 (*Unattended driving*) for the full pattern set. A watchdog that must catch a stall from outside the
session reads `reconcile-rollout.py moving` instead (§ The Watchdog's reading).

## Don'ts

- **Don't write anything.** No frontmatter edits, no merges, no task starts: that's `/thread:repair` /
  `/thread:execute`. If you find yourself wanting to fix something, stop and recommend the repair verb.
- **There is no cursor: the task notes are the progress.** Don't re-scan GitHub for progress; the live PR
  check is only for drift flags.
- **Never call a writer.** Not `reconcile-rollout.py next` (it stamps `paused:` on a drained pause, clears a merged
  `hold_until` and clears a
  `start: unattended` stamp), `resume`,
  `hand-back` or any other, and never `step-boundary.py begin` or `step-boundary.py end`;
  `reconcile-rollout.py status`, `step-boundary.py stands` (§ 2's *Room stop*), `reconcile-rollout.py moving` (§ 2's
  *Moving*, `next`'s dry run in-process: it writes nothing), `leg.py status` (§ 5, a serial
  note's one read), `engine-snapshot.py resolve` (§ 1, a read), `unfinished-rollout.py hold` (§ 4's Hold line, a
  read), `primary-refresh.py stuck` (§ 4's Primary refresh line, a read that writes nothing), `land-carrier.py stuck` (§ 4's
  Landings line, a read that writes nothing), `reconcile-rollout.py prove` with
  `--dry-run --no-gh` (§ 4's Carried line, a read that writes nothing and calls no gh; never without `--dry-run`, never
  with `--land` or `--seen`), `lead-integrate.py inputs`
  and `rollout-settings.py` (§ 2, a read) are the only Python scripts status runs, and `default-branch.sh` the only shell one (besides
  the `land.sh --origin-slug` that `rollout-settings.py` runs itself). Never `lead-integrate.py prepare`,
  `set-aside`, `push` or `undo`, `merge-task.sh`, a `gh pr close`, `merge` or `reopen`, a `git push`, `fetch`
  or `update-ref`: of `gh` and `git`, only § 3's reads.
- **Respect the § 3 budget.** One `worktree list`, one local `remote get-url` (plus the local one
  `rollout-settings.py` makes per resolve when rollouts.toml holds a repo table, § 2), one `gh pr view` per PR'd task
  that has not landed, one `gh pr view` per readable PR hold `next` would read (and one more for § 2's *Moving*),
  at most one guarded default-branch
  read and at most one guarded `gh pr list`. Status is
  a glance; keep it cheap.
- **Don't parse the `## Queue` table** for the task list: use the `status` subcommand's glob-by-backlink (it
  catches tasks the table omits). A serial chain's Queue is read by `leg.py status` alone (§ 5).
- **Don't run a serial chain's other `leg.py` verbs.** Not `begin`, `restarted` or `clear-halt` (`/thread:repair`'s
  § 7 runs the last two, on Lachy's word where it asks), and never a `## Leg log` edit: § 5 only reads, and
  recommends.
- **Don't recommend a resume against a live queue** unless its owner session, checked there, shows no run or
  has ended, and never under a room stop, standing or lapsed, while its owner session is alive, whatever
  `/workflows` shows and whatever its tasks read (§ 4's *Room stop*), a stamped pause's reinstate excepted
  (action 8). Offline, qualify any resume with § 3's caveat.
- **Don't send an undecided RACE / UNVERIFIED to `/thread:execute`.** No reinstate and no resume until its
  `RACE decided:` line is recorded: § 4's action 7 comes first, and repair records the decision in any mode.
  Don't escalate a RACE re-verify in flight either: it is the lead's own procedure until its owner session
  shows the `RACE: …` halt or no run, or has ended (§ 3).
